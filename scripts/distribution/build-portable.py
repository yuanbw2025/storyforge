"""Package the production build with a checksum-verified official Node runtime."""
import argparse, hashlib, io, json, shutil, subprocess, tarfile, urllib.request, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NODE_VERSION = '24.16.0'
TARGETS = {'windows-x64': ('win-x64', 'zip'), 'macos-arm64': ('darwin-arm64', 'tar.gz'), 'macos-x64': ('darwin-x64', 'tar.gz'), 'linux-x64': ('linux-x64', 'tar.gz')}

def copy_local_tts_resources(staging):
    files = json.loads(subprocess.check_output(['node', str(ROOT / 'scripts/distribution/local-tts-files.cjs')], cwd=ROOT, text=True))
    for relative in files:
        destination = staging / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / relative, destination)

def build(target):
    platform, extension = TARGETS[target]
    version = json.loads((ROOT / 'package.json').read_text())['version']
    name = f'StoryForge-v{version}-{target}'
    staging = ROOT / 'release' / name
    if staging.exists():
        raise RuntimeError('Package staging already exists; use a fresh release directory.')
    if not (ROOT / 'dist/index.html').is_file():
        raise RuntimeError('Run npm run build first.')
    mcp_runtime = ROOT / 'dist' / 'storyforge-mcp-runtime'
    if not all((mcp_runtime / name).is_file() for name in ['browser-host.mjs', 'stdio.mjs', 'serve-remote.mjs']):
        raise RuntimeError('Run npm run build:portable to bundle the local MCP runtime.')
    filename = f'node-v{NODE_VERSION}-{platform}.{extension}'
    base = f'https://nodejs.org/dist/v{NODE_VERSION}/'
    checks = urllib.request.urlopen(base + 'SHASUMS256.txt', timeout=60).read().decode()
    expected = next(line.split()[0] for line in checks.splitlines() if line.split()[-1] == filename)
    archive = urllib.request.urlopen(base + filename, timeout=120).read()
    if hashlib.sha256(archive).hexdigest() != expected:
        raise RuntimeError('Node runtime checksum mismatch.')
    staging.mkdir(parents=True)
    shutil.copytree(ROOT / 'dist', staging / 'web', ignore=shutil.ignore_patterns('storyforge-mcp-runtime'))
    shutil.copytree(mcp_runtime, staging / 'scripts' / 'storyforge-mcp')
    (staging / 'runtime').mkdir()
    archive_root = f'node-v{NODE_VERSION}-{platform}'
    if extension == 'zip':
        with zipfile.ZipFile(io.BytesIO(archive)) as bundle:
            binary = bundle.read(f'{archive_root}/node.exe')
            license_text = bundle.read(f'{archive_root}/LICENSE')
    else:
        with tarfile.open(fileobj=io.BytesIO(archive), mode='r:gz') as bundle:
            binary = bundle.extractfile(f'{archive_root}/bin/node').read()
            license_text = bundle.extractfile(f'{archive_root}/LICENSE').read()
    node = staging / 'runtime' / ('node.exe' if target.startswith('windows') else 'node')
    node.write_bytes(binary); node.chmod(0o755)
    (staging / 'runtime/NODE-LICENSE.txt').write_bytes(license_text)
    for folder in ['distribution', 'local-codex', 'local-account']:
        destination = staging / 'scripts' / folder; destination.mkdir(parents=True)
        for path in (ROOT / 'scripts' / folder).glob('*.mjs'):
            if not path.name.endswith('.test.mjs'):
                shutil.copy2(path, destination / path.name)
    shutil.copy2(ROOT / 'scripts/local-codex/instructions.json', staging / 'scripts/local-codex/instructions.json')
    shutil.copy2(ROOT / 'scripts/distribution/project-copy.json', staging / 'scripts/distribution/project-copy.json')
    copy_local_tts_resources(staging)
    shutil.copy2(ROOT / 'LICENSE', staging / 'LICENSE')
    sha = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    (staging / 'release.json').write_text(json.dumps({'version': version, 'commit': sha, 'target': target, 'nodeVersion': NODE_VERSION, 'nodeArchiveSha256': expected}, indent=2) + '\n')
    subprocess.run(['node', str(ROOT / 'scripts/distribution/portable-readme.mjs'), str(staging), version], cwd=ROOT, check=True)
    if target.startswith('windows'):
        (staging / 'Start-StoryForge.cmd').write_bytes(b'@echo off\r\ncd /d "%~dp0"\r\n"%~dp0runtime\\node.exe" "%~dp0scripts\\distribution\\server.mjs"\r\nif errorlevel 1 pause\r\n')
    else:
        launcher = staging / ('Start-StoryForge.command' if target.startswith('macos') else 'Start-StoryForge.sh')
        launcher.write_text('#!/bin/sh\ncd "$(dirname "$0")" || exit 1\nexec ./runtime/node ./scripts/distribution/server.mjs\n'); launcher.chmod(0o755)
    output = ROOT / 'release' / f'{name}.zip'
    with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as bundle:
        for path in sorted(staging.rglob('*')):
            if path.is_file():
                bundle.write(path, path.relative_to(staging.parent))
    digest = hashlib.sha256(output.read_bytes()).hexdigest()
    output.with_suffix('.zip.sha256').write_text(f'{digest}  {output.name}\n')
    print(json.dumps({'package': str(output), 'sha256': digest, 'bytes': output.stat().st_size, 'commit': sha}))

if __name__ == '__main__':
    parser = argparse.ArgumentParser(); parser.add_argument('target', choices=TARGETS)
    build(parser.parse_args().target)
