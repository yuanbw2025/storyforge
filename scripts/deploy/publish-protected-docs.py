#!/usr/bin/env python3
"""Publish VitePress content through the existing account gateway, never around it."""
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

TYPES = set('html js mjs css json svg png jpg jpeg webp gif ico woff woff2 ttf wasm txt xml pdf zip pagefind pf_meta pf_index pf_fragment'.split())
BASE = Path('/opt/storyforge-account-sites')
SOURCE = Path('/var/www/storyforge-docs')
SERVICE = 'storyforge-account-site@docs.service'


def build_content(source, target):
    """Match the platform's protected-static manifest; reject ambiguous paths."""
    routes, hashes = {}, {}
    for full in sorted(source.rglob('*')):
        relative = full.relative_to(source)
        if full.is_symlink():
            raise ValueError('Symlink in docs build')
        if any(part.startswith('.') for part in relative.parts):
            continue
        if not full.is_file() or full.name.endswith('.map'):
            continue
        name = relative.as_posix()
        if (re.search(r'[\\%?#\s\x00-\x1f\x7f]', name)
                or relative.parts[0] == 'account'
                or full.suffix[1:] not in TYPES):
            raise ValueError('Unclassified or ambiguous docs path')
        output = target / relative
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(full, output)
        output.chmod(0o644)
        digest = hashlib.sha256(full.read_bytes()).hexdigest()
        if hashlib.sha256(output.read_bytes()).hexdigest() != digest:
            raise ValueError('Docs copy mismatch')
        hashes[name] = digest
        aliases = ['/' + name]
        if name == 'index.html':
            aliases.append('/')
        elif name.endswith('/index.html'):
            aliases.append('/' + name[:-11])
        elif name.endswith('.html'):
            aliases.append('/' + name[:-5])
        for url in aliases:
            if url in routes and routes[url] != name:
                raise ValueError('Conflicting docs route')
            routes[url] = name
    for required in ('index.html', 'en/index.html'):
        if required not in hashes:
            raise ValueError('Missing bilingual docs entry')
    return routes, hashes


def switch(pointer, target):
    temporary = pointer.with_name(pointer.name + '.pending')
    # A lock serializes this dedicated pointer. Never remove the old release.
    if temporary.is_symlink():
        temporary.unlink()
    temporary.symlink_to(target)
    os.replace(temporary, pointer)


def current_release(base, pointer):
    """Accept only administrator-owned snapshots in the two managed layouts."""
    if base.is_symlink() or base.resolve(strict=True) != base or not pointer.is_symlink():
        raise ValueError('Unexpected docs deployment layout')
    target = pointer.resolve(strict=True)
    if target.parent not in (base, base / 'releases'):
        raise ValueError('Unexpected docs deployment layout')
    for directory in {base, target.parent, target}:
        info = directory.stat()
        if (directory.is_symlink() or not directory.is_dir()
                or info.st_uid != os.geteuid() or info.st_mode & 0o022):
            raise ValueError('Unsafe docs deployment directory')
    return target


def activate(pointer, candidate, restart, verify):
    previous = pointer.resolve(strict=True)
    try:
        switch(pointer, candidate)
        restart()
        verify(candidate)
    except BaseException:
        switch(pointer, previous)
        restart()
        verify(previous)
        raise


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def probe(path, browser=False):
    headers = {'Host': 'docs.storyforge-lab.com'}
    if browser:
        headers.update({'Accept': 'text/html', 'Sec-Fetch-Dest': 'document'})
    request = urllib.request.Request('http://127.0.0.1:4103' + path, headers=headers)
    try:
        response = urllib.request.build_opener(NoRedirect()).open(request, timeout=5)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        return response.status, response.headers, response.read()


def verify(candidate):
    # Check the running process, not just a successful restart of an older tree.
    pid = subprocess.check_output(['systemctl', 'show', SERVICE, '-p', 'MainPID', '--value'], text=True).strip()
    if not pid.isdigit() or pid == '0' or Path('/proc', pid, 'cwd').resolve() != candidate.resolve():
        raise RuntimeError('Docs gateway did not load the selected release')
    for path in ('/', '/en/', '/guides/tutorials.html', '/assets/not-a-public-file.js'):
        status, headers, body = probe(path)
        if status != 401 or json.loads(body) != {'error': 'ACCOUNT_REQUIRED'} or 'no-store' not in headers.get('Cache-Control', ''):
            raise RuntimeError('Docs account protection verification failed')
    status, headers, _ = probe('/', browser=True)
    if status != 303 or headers.get('Location') != '/account/start?return=%2F':
        raise RuntimeError('Docs login navigation verification failed')


def main():
    if len(sys.argv) != 2 or not re.fullmatch('[0-9a-f]{40}', sys.argv[1]):
        raise ValueError('A full deployment commit is required')
    sha = sys.argv[1]
    if os.geteuid() != 0:
        raise PermissionError('Protected docs publication requires the deployment administrator')
    pointer = BASE / 'docs-current'
    if SOURCE.is_symlink():
        raise ValueError('Unexpected docs deployment layout')
    current_release(BASE, pointer)
    with (BASE / '.docs-publish.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        previous = current_release(BASE, pointer)
        candidate = Path(tempfile.mkdtemp(prefix='docs-' + sha[:12] + '-', dir=BASE))
        candidate.chmod(0o755)
        # Reuse the exact installed gateway. Do not read/copy account configuration.
        for name in ('server.cjs', 'index.cjs', '.vc-config.json'):
            original = previous / name
            if original.is_symlink() or not original.is_file():
                raise ValueError('Missing regular gateway artifact')
            shutil.copyfile(original, candidate / name)
            (candidate / name).chmod(0o644)
        routes, hashes = build_content(SOURCE, candidate / 'content')
        (candidate / 'site-manifest.json').write_text(json.dumps(list(routes.items())))
        receipt = {'commit': sha, 'files': hashes, 'routes': len(routes),
                   'gatewaySha256': hashlib.sha256((candidate / 'server.cjs').read_bytes()).hexdigest()}
        (candidate / 'docs-deployment.json').write_text(json.dumps(receipt))
        for directory in (candidate / 'content').rglob('*'):
            if directory.is_dir():
                directory.chmod(0o755)
        for name in ('site-manifest.json', 'docs-deployment.json'):
            (candidate / name).chmod(0o644)
        def restart():
            subprocess.run(['systemctl', 'restart', SERVICE], check=True)
        def wait_verified(release):
            for attempt in range(15):
                try:
                    return verify(release)
                except (RuntimeError, OSError, ValueError, urllib.error.URLError):
                    if attempt == 14:
                        raise
                    time.sleep(1)
        if pointer.resolve(strict=True) != previous:
            raise RuntimeError('Gateway changed during docs preparation; leave it untouched')
        activate(pointer, candidate, restart, wait_verified)
        print(json.dumps({'commit': sha, 'files': len(hashes), 'routes': len(routes),
                          'gatewayUnchanged': receipt['gatewaySha256'] == hashlib.sha256((previous / 'server.cjs').read_bytes()).hexdigest(),
                          'accountProtection': 'verified'}))


if __name__ == '__main__':
    main()
