"""Read source literals or ZIP members as data; never import or extract them."""
import ast
import hashlib
import io
import json
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
import re
import sys
import tokenize
import zipfile


def markup_text(source):
    lines = source.splitlines(keepends=True)
    offsets = [0]
    for line in lines:
        offsets.append(offsets[-1] + len(line.encode('utf-16-le')) // 2)
    records, retained, segments = [], [], []

    def offset(pos):
        line, column = pos
        return offsets[line - 1] + len(lines[line - 1][:column].encode('utf-16-le')) // 2

    class Parser(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=True)
            self.raw_tag = None

        def handle_starttag(self, tag, attrs):
            raw = self.get_starttag_text()
            start = offset(self.getpos())
            if tag in ('script', 'style'):
                self.raw_tag = (tag, dict(attrs).get('type', ''), dict(attrs).get('lang', ''))
            for name, value in attrs:
                if value is None:
                    continue
                match = re.search(r'(?<![\w:.-])' + re.escape(name) + r'\s*=\s*(?:([\"\x27])(.*?)\1|([^\s\"\x27>]+))', raw, re.S)
                if not match:
                    continue
                group = 2 if match.group(2) is not None else 3
                a = start + len(raw[:match.start(group)].encode('utf-16-le')) // 2
                b = start + len(raw[:match.end(group)].encode('utf-16-le')) // 2
                if name.startswith((':', '@', 'v-')):
                    segments.append({'start': a, 'end': b, 'text': value, 'kind': 'vue-expression',
                                     'encoded': match.group(group) != value})
                else:
                    records.append({'start': a, 'end': b, 'line': self.getpos()[0], 'kind': 'markup-attribute',
                                    'text': value, 'params': [], 'binding': 'requires-syntax-review'})

        def handle_endtag(self, tag):
            if self.raw_tag and self.raw_tag[0] == tag:
                self.raw_tag = None

        def handle_comment(self, data):
            start = offset(self.getpos())
            retained.append({'start': start, 'end': start + len(('<!--' + data + '-->').encode('utf-16-le')) // 2,
                             'kind': 'engineering-comment'})

        def handle_data(self, data):
            start = offset(self.getpos())
            line, column = self.getpos()
            character_start = sum(len(line) for line in lines[:line - 1]) + column
            character_end = source.find('<', character_start)
            if character_end < 0:
                character_end = len(source)
            original = source[character_start:character_end]
            end = start + len((data if self.raw_tag else original).encode('utf-16-le')) // 2
            if self.raw_tag:
                tag, kind, lang = self.raw_tag
                segments.append({'start': start, 'end': end, 'text': data,
                                 'kind': 'json-script' if 'json' in kind else tag, 'lang': lang})
            else:
                # Vue interpolation is code; retain its literal messages, not the expression as prose.
                cursor = 0
                for match in re.finditer(r'\{\{([\s\S]*?)\}\}', data):
                    if match.start() > cursor:
                        records.append({'start': start, 'end': end, 'line': self.getpos()[0], 'kind': 'markup-text',
                                        'text': data[cursor:match.start()].strip(), 'params': [], 'binding': 'requires-syntax-review'})
                    a = start + len(data[:match.start(1)].encode('utf-16-le')) // 2
                    segments.append({'start': start if original != data else a, 'end': end,
                                     'text': match[1], 'kind': 'vue-expression', 'encoded': original != data})
                    cursor = match.end()
                records.append({'start': start, 'end': end, 'line': self.getpos()[0], 'kind': 'markup-text',
                                'text': data[cursor:].strip(), 'params': [], 'binding': 'requires-syntax-review'})

    parser = Parser()
    parser.feed(source)
    parser.close()
    return {'records': records, 'retained': retained, 'segments': segments, 'parseErrors': 0}


def python_text(source):
    lines = source.splitlines(keepends=True)
    offsets = [0]
    for line in lines:
        offsets.append(offsets[-1] + len(line.encode('utf-16-le')) // 2)

    def position(line, column, byte_column=False):
        text = lines[line - 1]
        prefix = text.encode('utf8')[:column].decode('utf8') if byte_column else text[:column]
        return offsets[line - 1] + len(prefix.encode('utf-16-le')) // 2

    def span(node, kind):
        return {'start': position(node.lineno, node.col_offset, True),
                'end': position(node.end_lineno, node.end_col_offset, True),
                'line': node.lineno, 'kind': kind}

    records, retained = [], []
    try:
        tree = ast.parse(source)
    except SyntaxError:
        return {'records': [], 'retained': [], 'parseErrors': 1}
    parents = {id(child): node for node in ast.walk(tree) for child in ast.iter_child_nodes(node)}
    docstrings = set()
    for node in ast.walk(tree):
        body = getattr(node, 'body', None)
        if isinstance(body, list) and body and isinstance(body[0], ast.Expr):
            value = body[0].value
            if isinstance(value, ast.Constant) and isinstance(value.value, str):
                docstrings.add(id(value))
    def text_operand(node):
        return (isinstance(node, ast.Constant) and isinstance(node.value, str)
                or isinstance(node, ast.JoinedStr)
                or isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add)
                and (text_operand(node.left) or text_operand(node.right)))

    def message_parts(node, containers):
        if isinstance(node, ast.Constant) and isinstance(node.value, str):
            return [('text', node.value, node)]
        if isinstance(node, ast.JoinedStr):
            containers.add(id(node))
            return [('text', value.value, value) if isinstance(value, ast.Constant)
                    else ('expression', ast.unparse(value), value) for value in node.values]
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add) and text_operand(node):
            containers.add(id(node))
            return message_parts(node.left, containers) + message_parts(node.right, containers)
        return [('expression', ast.get_source_segment(source, node) or ast.unparse(node), node)]

    framed = set()
    for node in ast.walk(tree):
        if id(node) in framed:
            continue
        if isinstance(node, ast.JoinedStr) or isinstance(node, ast.BinOp) and text_operand(node):
            parent = parents.get(id(node))
            if isinstance(parent, ast.Dict) and any(node is key for key in parent.keys):
                retained.append(span(node, 'property-or-lookup-identity'))
                framed.update(id(child) for child in ast.walk(node))
                continue
            params, parts, encoded, locations, containers = [], [], [], [], set()
            for kind, value, child in message_parts(node, containers):
                if kind == 'text':
                    parts.append(value)
                    encoded.append(value.replace('{', '{{').replace('}', '}}'))
                    framed.add(id(child))
                else:
                    placeholder = '{p' + str(len(params)) + '}'
                    params.append(value); parts.append(placeholder); encoded.append(placeholder)
                    locations.append(span(child, type(child).__name__))
            # Only flattened nodes belong to this frame. Message expressions
            # inside a call argument still need their own source records.
            framed.update(containers)
            records.append({**span(node, 'template'), 'text': ''.join(parts), 'encodedText': ''.join(encoded),
                            'params': params, 'paramLocations': locations,
                            'language': 'python', 'binding': 'requires-syntax-review'})
        elif isinstance(node, ast.Constant) and isinstance(node.value, str):
            parent = parents.get(id(node))
            raw = ast.get_source_segment(source, node) or ''
            kind = None
            if isinstance(parent, ast.JoinedStr):
                continue
            if id(node) in docstrings:
                kind = 'engineering-comment'
            elif isinstance(parent, ast.Dict) and any(node is key for key in parent.keys):
                kind = 'property-or-lookup-identity'
            elif isinstance(parent, ast.Subscript) and parent.slice is node:
                kind = 'property-or-lookup-identity'
            elif re.match(r'(?i)^(?:r|rf|fr)[\"\x27]', raw):
                kind = 'matching-rule'
            if kind:
                retained.append(span(node, kind))
            else:
                records.append({**span(node, 'python-string'), 'text': node.value, 'params': [],
                                'binding': 'requires-owner-review'})
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT:
            retained.append({'start': position(*token.start), 'end': position(*token.end),
                             'kind': 'engineering-comment'})
    return {'records': records, 'retained': retained, 'parseErrors': 0}


def archives(names):
    result = []
    for name in names:
        entries, total = [], 0
        with zipfile.ZipFile(name) as archive:
            if len(archive.infolist()) > 10000:
                raise ValueError('Archive member budget exceeded: ' + name)
            for info in archive.infolist():
                if info.is_dir():
                    continue
                member = PurePosixPath(info.filename)
                if member.is_absolute() or '..' in member.parts or '\\' in info.filename:
                    raise ValueError('Unsafe archive member: ' + name)
                total += info.file_size
                if info.file_size > 32 * 1024 * 1024 or total > 128 * 1024 * 1024:
                    raise ValueError('Archive byte budget exceeded: ' + name)
                data = archive.read(info)
                entry = {'name': info.filename, 'bytes': len(data),
                         'sha256': hashlib.sha256(data).hexdigest()}
                try:
                    text = data.decode('utf-8-sig')
                    if '\0' in text:
                        raise ValueError('Binary member')
                    entry['text'] = text
                except (UnicodeError, ValueError):
                    entry['status'] = 'binary-member-review'
                entries.append(entry)
        result.append({'path': name, 'sha256': hashlib.sha256(Path(name).read_bytes()).hexdigest(),
                       'entries': entries})
    return result


if __name__ == '__main__':
    payload = json.load(sys.stdin)
    if sys.argv[1:] == ['--python']:
        result = python_text(payload['source'])
    elif sys.argv[1:] == ['--markup']:
        result = markup_text(payload['source'])
    elif sys.argv[1:] == ['--archives']:
        result = archives(payload)
    else:
        raise ValueError('Use --python, --markup or --archives with JSON input')
    json.dump(result, sys.stdout, ensure_ascii=False)
