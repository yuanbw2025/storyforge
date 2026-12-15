"""Read source literals or ZIP members as data; never import or extract them."""
import ast
import hashlib
import io
import json
from html import unescape
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
import re
import sys
import textwrap
import tokenize
import zipfile


def markup_text(source):
    lines = source.splitlines(keepends=True)
    offsets = [0]
    for line in lines:
        offsets.append(offsets[-1] + len(line.encode('utf-16-le')) // 2)
    records, retained, segments, unsupported = [], [], [], []

    def offset(pos):
        line, column = pos
        return offsets[line - 1] + len(lines[line - 1][:column].encode('utf-16-le')) // 2

    class Parser(HTMLParser):
        CDATA_CONTENT_ELEMENTS = ()
        void_tags = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
                     'link', 'meta', 'param', 'source', 'track', 'wbr'}

        def __init__(self):
            super().__init__(convert_charrefs=True)
            self.raw_tag = None
            self.stack = []

        def metadata(self, frame=None):
            frame = frame or (self.stack[-1] if self.stack else {})
            result = {'language': 'markup', 'tag': frame.get('tag', ''),
                      'tagPath': [entry['tag'] for entry in self.stack]}
            if frame and (not self.stack or frame is not self.stack[-1]):
                result['tagPath'].append(frame['tag'])
            if frame.get('explicitLang') is not None:
                result['explicitLang'] = frame['explicitLang']
                declared = frame['explicitLang'].lower().replace('_', '-')
                code = declared.split('-')[0]
                if code:
                    result['contentLanguage'] = ('zh-CN' if declared in ('zh', 'zh-cn', 'zh-hans', 'zh-hans-cn')
                                                 else declared if code == 'zh' else code)
                result['languageOrigin'] = frame['languageOrigin']
            if frame.get('context'):
                result['context'] = frame['context']
            if frame.get('translate'):
                result['translate'] = frame['translate']
            return result

        def attribute_purpose(self, tag, attrs, name):
            if name in ('lang', 'xml:lang', 'hreflang', 'dir', 'translate'):
                return 'language-control-requires-locale-review'
            if name in ('alt', 'title', 'placeholder', 'label', 'summary', 'abbr',
                        'aria-label', 'aria-description', 'aria-roledescription',
                        'aria-valuetext', 'aria-placeholder', 'aria-braillelabel',
                        'aria-brailleroledescription'):
                return 'human-facing-attribute'
            if name == 'content' and tag == 'meta' and re.search(
                    r'^(?:description|keywords|application-name|author|(?:og|twitter):(?:title|description|image:alt))$',
                    attrs.get('name', attrs.get('property', '')), re.I):
                return 'document-metadata-message'
            if name == 'value':
                if tag == 'input' and attrs.get('type', '').lower() in ('button', 'submit', 'reset'):
                    return 'human-facing-attribute'
                return 'option-value-contract'
            if name.startswith('data-i18n') or name in ('id', 'class', 'name', 'type', 'role', 'for',
                    'rel', 'property', 'charset', 'http-equiv', 'xmlns', 'xmlns:xlink', 'xml:space',
                    'autocomplete', 'inputmode', 'loading', 'decoding', 'tabindex'):
                return 'markup-structural-identity'
            if name.startswith('aria-'):
                return 'markup-structural-identity'
            if name in ('href', 'src', 'srcset', 'action', 'poster', 'xlink:href'):
                return 'resource-identity'
            if name.startswith(('stroke-', 'fill-', 'font-')) or name in ('style', 'd', 'points', 'transform',
                    'fill', 'stroke', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'dx', 'dy',
                    'width', 'height', 'viewbox', 'preserveaspectratio', 'opacity', 'text-anchor',
                    'dominant-baseline', 'alignment-baseline', 'vector-effect', 'clip-path', 'filter'):
                return 'style-or-geometry'
            return 'markup-attribute-requires-owner-review'

        def handle_starttag(self, tag, attrs):
            raw = self.get_starttag_text()
            start = offset(self.getpos())
            values = dict(attrs)
            ancestor = self.stack[-1] if self.stack else {}
            # In script/style, lang names a parser, not the language of prose.
            lang_attribute = 'xml:lang' if 'xml:lang' in values else ('lang' if tag not in ('script', 'style') and 'lang' in values else None)
            explicit_lang = (values[lang_attribute] or '') if lang_attribute else ancestor.get('explicitLang')
            frame = {'tag': tag, 'explicitLang': explicit_lang,
                     'languageOrigin': 'self' if lang_attribute else 'ancestor',
                     'translate': values.get('translate', ancestor.get('translate')),
                     'context': {key: values[key] for key in ('id', 'name', 'type', 'property', 'role',
                                 'data-i18n', 'data-i18n-aria', 'data-i18n-placeholder') if key in values}}
            metadata = self.metadata(frame)
            # Android resource <style name=... parent=...> is an XML container,
            # not a CSS raw-text element.
            if tag == 'script' or tag == 'style' and not any(key in values for key in ('name', 'parent')):
                self.raw_tag = (tag, values.get('type', ''), values.get('lang', ''))
                self.set_cdata_mode(tag)
            # Parse raw attributes once, preserving case, entities and duplicate offsets.
            for match in re.finditer(r'([^\s\"\x27<>/=]+)\s*=\s*(?:([\"\x27])(.*?)\2|([^\s\"\x27>]+))', raw, re.S):
                name = match.group(1).lower()
                if name == tag and match.start() == 1:
                    continue
                group = 3 if match.group(3) is not None else 4
                value = unescape(match.group(group))
                a = start + len(raw[:match.start(group)].encode('utf-16-le')) // 2
                b = start + len(raw[:match.end(group)].encode('utf-16-le')) // 2
                if name.startswith((':', '@', 'v-')):
                    segments.append({**metadata, 'attribute': name,
                                     'start': a, 'end': b, 'text': value, 'kind': 'vue-expression',
                                     'encoded': match.group(group) != value})
                else:
                    purpose = self.attribute_purpose(tag, values, name)
                    records.append({**metadata, 'attribute': name, 'attributePurpose': purpose,
                                    'purpose': purpose, 'start': a, 'end': b, 'line': self.getpos()[0],
                                    'kind': 'markup-attribute', 'text': value, 'params': [],
                                    'encoded': match.group(group) != value,
                                    'binding': 'requires-syntax-review'})
            if tag not in self.void_tags:
                self.stack.append(frame)

        def handle_startendtag(self, tag, attrs):
            self.handle_starttag(tag, attrs)
            if tag not in self.void_tags:
                self.handle_endtag(tag)

        def handle_endtag(self, tag):
            if self.raw_tag and self.raw_tag[0] == tag:
                self.raw_tag = None
            for index in range(len(self.stack) - 1, -1, -1):
                if self.stack[index]['tag'] == tag:
                    del self.stack[index:]
                    break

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
            if unescape(original) != data and source[character_start:character_start + len(data)] == data:
                original = data
            end = start + len((data if self.raw_tag else original).encode('utf-16-le')) // 2
            metadata = self.metadata()
            if self.raw_tag:
                tag, kind, lang = self.raw_tag
                segments.append({**metadata, 'start': start, 'end': end, 'text': data,
                                 'kind': 'json-script' if 'json' in kind else tag, 'lang': lang})
            else:
                # Vue interpolation is code; retain its literal messages, not the expression as prose.
                def prose(a, b):
                    value = data[a:b]
                    if not value.strip():
                        return
                    left = a + len(value) - len(value.lstrip())
                    right = b - (len(value) - len(value.rstrip()))
                    encoded = original != data
                    records.append({**metadata, 'start': start if encoded else start + len(data[:left].encode('utf-16-le')) // 2,
                                    'end': end if encoded else start + len(data[:right].encode('utf-16-le')) // 2,
                                    'line': line + data[:left].count('\n'), 'kind': 'markup-text',
                                    'text': value.strip(), 'params': [],
                                    'purpose': 'markup-code-or-sample' if any(tag in ('pre', 'code', 'kbd', 'samp') for tag in metadata['tagPath']) else 'markup-human-text',
                                    'encoded': encoded, 'binding': 'requires-syntax-review'})
                cursor = 0
                for match in re.finditer(r'\{\{([\s\S]*?)\}\}', data):
                    if match.start() > cursor:
                        prose(cursor, match.start())
                    a = start + len(data[:match.start(1)].encode('utf-16-le')) // 2
                    b = start + len(data[:match.end(1)].encode('utf-16-le')) // 2
                    segments.append({**metadata, 'start': start if original != data else a,
                                     'end': end if original != data else b,
                                     'text': match[1], 'kind': 'vue-expression', 'encoded': original != data})
                    cursor = match.end()
                prose(cursor, len(data))

        def unknown_decl(self, data):
            # XML CDATA is not HTML text; keep its unsupported status explicit.
            start = offset(self.getpos())
            unsupported.append({**self.metadata(), 'start': start,
                                'end': start + len(('<![' + data + ']>').encode('utf-16-le')) // 2,
                                'kind': 'markup-declaration-requires-review'})

    parser = Parser()
    try:
        parser.feed(source)
        parser.close()
    except (AssertionError, ValueError):
        unsupported.append({'kind': 'markup-parser-error', 'start': offset(parser.getpos())})
        return {'records': records, 'retained': retained, 'segments': segments,
                'unsupported': unsupported, 'parseErrors': 1}
    return {'records': records, 'retained': retained, 'segments': segments,
            'unsupported': unsupported, 'parseErrors': 0}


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
    imported_names = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imported_names[alias.asname or alias.name.split('.')[0]] = alias.name if alias.asname else alias.name.split('.')[0]
        elif isinstance(node, ast.ImportFrom) and not node.level:
            for alias in node.names:
                imported_names[alias.asname or alias.name] = (node.module + '.' if node.module else '') + alias.name
    docstrings = set()
    for node in ast.walk(tree):
        body = getattr(node, 'body', None)
        if isinstance(body, list) and body and isinstance(body[0], ast.Expr):
            value = body[0].value
            if isinstance(value, ast.Constant) and isinstance(value.value, str):
                docstrings.add(id(value))

    def name_of(node):
        if isinstance(node, ast.Name):
            return node.id
        if isinstance(node, ast.Attribute):
            owner = name_of(node.value)
            return (owner + '.' if owner else '') + node.attr
        if isinstance(node, (ast.Tuple, ast.List)):
            return ','.join(name_of(child) for child in node.elts)
        return ''

    def identifier(value):
        return re.sub(r'[^a-z0-9]', '', value.lower())

    def resolved_call(value):
        first, separator, rest = value.partition('.')
        return imported_names.get(first, first) + (separator + rest if separator else '')

    def literal_text(node):
        if isinstance(node, ast.Constant) and isinstance(node.value, str):
            return node.value
        if isinstance(node, ast.JoinedStr):
            return ''.join(value.value for value in node.values if isinstance(value, ast.Constant) and isinstance(value.value, str))
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add):
            return literal_text(node.left) + literal_text(node.right)
        return ''

    # These are syntax/transport controls, not labels for those controls. Human
    # message fields are intentionally absent; the caller decides their owner.
    protocol_fields = {
        'schema', 'schemaid', 'schemaversion', 'version', 'id', 'uid', 'entryid',
        'profileid', 'runid', 'attemptid', 'requestid', 'caseid', 'reasoncode',
        'type', 'kind', 'status', 'code', 'role', 'provider', 'model', 'modelid',
        'modelrepo', 'modelrevision', 'revision', 'repository', 'commit',
        'format', 'responseformat', 'outputformat', 'mime', 'mimetype',
        'mediatype', 'contenttype', 'encoding', 'charset', 'protocolversion',
        'device', 'devicemap', 'dtype', 'attnimplementation', 'backend',
        'method', 'algorithm', 'hashalgorithm', 'sha256', 'sha1', 'gitblob',
        'mode', 'voicemode', 'speaker', 'voice', 'voices', 'license',
    }
    language_fields = {
        'lang', 'langs', 'language', 'languages', 'locale', 'locales',
        'sourcelanguage', 'targetlanguage', 'sourcelocale', 'targetlocale',
        'supportedlanguages', 'supportedlocales', 'allowedlanguages',
        'allowedlocales', 'outputlanguage', 'inputlanguage',
    }
    path_fields = {'path', 'filepath', 'filename', 'directory', 'cachedir', 'outputdir',
                   'runtimeDir', 'cwd', 'url', 'uri', 'endpoint', 'host', 'origin'}
    path_fields = {identifier(field) for field in path_fields}
    command_calls = {'os.system', 'os.popen', 'subprocess.run', 'subprocess.Popen',
                     'subprocess.call', 'subprocess.check_call', 'subprocess.check_output',
                     'subprocess.getoutput', 'subprocess.getstatusoutput',
                     'asyncio.create_subprocess_exec', 'asyncio.create_subprocess_shell'}
    regex_calls = {'compile', 'match', 'fullmatch', 'search', 'findall', 'finditer', 'split', 'sub', 'subn'}

    def metadata(node):
        context = {'parentType': type(parents.get(id(node))).__name__}
        current = node
        # Lists/sets carry the enclosing keyword or assignment purpose, while
        # nested calls retain their own argument semantics.
        while True:
            parent = parents.get(id(current))
            if isinstance(parent, ast.Dict):
                for key, value in zip(parent.keys, parent.values):
                    if current is value and isinstance(key, ast.Constant) and isinstance(key.value, str):
                        context['field'] = key.value
                    elif current is key:
                        context['dictionaryKey'] = True
                break
            if isinstance(parent, ast.keyword):
                context['keyword'] = parent.arg
                call = parents.get(id(parent))
                if isinstance(call, ast.Call):
                    context['call'] = name_of(call.func)
                break
            if isinstance(parent, ast.Call):
                context['call'] = name_of(parent.func)
                context['argument'] = next((index for index, arg in enumerate(parent.args) if arg is current), -1)
                if parent.func is current:
                    context['callReceiver'] = True
                break
            if isinstance(parent, ast.Subscript) and parent.slice is current:
                context['lookupKey'] = True
                break
            if isinstance(parent, ast.Compare):
                context['comparison'] = [name_of(parent.left)] + [name_of(child) for child in parent.comparators]
                break
            if isinstance(parent, (ast.List, ast.Tuple, ast.Set, ast.Starred)):
                current = parent
                continue
            if isinstance(parent, ast.Assign):
                context['binding'] = ','.join(name_of(target) for target in parent.targets)
            elif isinstance(parent, (ast.AnnAssign, ast.AugAssign)):
                context['binding'] = name_of(parent.target)
            elif isinstance(parent, ast.arg):
                context['parameter'] = parent.arg
            break
        owner = parents.get(id(node))
        while owner is not None:
            if isinstance(owner, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                context['scope'] = owner.name
                break
            owner = parents.get(id(owner))
        field = context.get('field', context.get('keyword', '')) or ''
        call = context.get('call', '')
        if call and resolved_call(call) != call:
            context['resolvedCall'] = resolved_call(call)
        leaf_call = call.rsplit('.', 1)[-1]
        normalized_field = identifier(field)
        purpose = 'python-literal-requires-owner-review'
        if leaf_call.endswith(('Error', 'Exception')):
            purpose = 'error-message'
        elif leaf_call in ('print', 'write', 'warning', 'warn', 'error', 'info', 'debug', 'exception', 'critical', 'log'):
            purpose = 'diagnostic-message'
        elif normalized_field in ('help', 'description', 'epilog', 'metavar') and leaf_call in ('ArgumentParser', 'add_argument', 'add_parser'):
            purpose = 'cli-help-message'
        elif normalized_field in ('message', 'error', 'detail', 'details', 'description', 'reason',
                                  'title', 'label', 'summary', 'caption', 'help', 'tooltip', 'prompt', 'instructions', 'instruct', 'text'):
            purpose = 'human-message-field'
        elif field:
            purpose = 'python-property-value-requires-owner-review'
        return {'language': 'python', 'purpose': purpose, 'context': context}

    def retained_kind(node, info):
        parent = parents.get(id(node))
        context = info['context']
        field = context.get('field', context.get('keyword', '')) or ''
        normalized_field = identifier(field)
        binding = identifier(context.get('binding', '').rsplit('.', 1)[-1])
        call = context.get('resolvedCall', context.get('call', ''))
        leaf_call = call.rsplit('.', 1)[-1]
        argument = context.get('argument')
        raw = ast.get_source_segment(source, node) or ''
        if id(node) in docstrings:
            return 'engineering-comment'
        if context.get('dictionaryKey') or context.get('lookupKey'):
            return 'property-or-lookup-identity'
        if leaf_call == 'send_header' and argument in (0, 1):
            return 'http-header-contract'
        # derive_source patches pinned upstream Python. These literals are
        # executable source witnesses, including embedded diagnostic strings.
        if context.get('scope') == 'derive_source' and (context.get('binding') in ('source', 'original')
                or call == 'source.replace' and argument == 1):
            try:
                patch = ast.parse(textwrap.dedent(literal_text(node)).strip())
                if any(not isinstance(statement, ast.Expr) or isinstance(statement.value, ast.Call) for statement in patch.body):
                    return 'engineering-code-payload'
            except (SyntaxError, ValueError):
                pass
        if normalized_field in language_fields or binding in language_fields:
            return 'language-control-requires-locale-review'
        if any(identifier(name.rsplit('.', 1)[-1]) in language_fields for name in context.get('comparison', [])):
            return 'language-control-requires-locale-review'
        # A sentence stored in status/role/etc. remains reviewable prose. The
        # same field containing a single transport token is an identity value.
        if (normalized_field in protocol_fields or binding in protocol_fields) and (
                not re.search(r'\s', literal_text(node)) or normalized_field in ('mime', 'mimetype', 'contenttype')):
            return 'protocol-identity-value'
        if normalized_field in path_fields:
            return 'path-or-resource-identity'
        if normalized_field in ('choices', 'dest', 'action') and leaf_call == 'add_argument':
            return 'cli-option-contract-requires-locale-review'
        if leaf_call in ('get', 'get_all', 'setdefault', 'pop', 'popitem', 'has_key') and argument == 0:
            return 'property-or-lookup-identity'
        if leaf_call in ('getattr', 'setattr', 'hasattr', 'delattr') and argument == 1:
            return 'property-or-lookup-identity'
        if call in command_calls and (argument == 0 or normalized_field in ('args', 'cmd', 'command')
                or call == 'asyncio.create_subprocess_exec' and argument is not None and argument >= 0):
            return 'command-identity'
        if normalized_field in ('command', 'cmd', 'executable') or binding in ('command', 'cmd', 'executable'):
            return 'command-identity'
        if call.startswith('re.') and leaf_call in regex_calls and argument == 0:
            return 'matching-rule-requires-locale-review'
        if normalized_field in ('pattern', 'regex', 'regexp') or binding in ('pattern', 'regex', 'regexp'):
            return 'matching-rule-requires-locale-review'
        if isinstance(node, ast.Constant) and re.match(r'(?i)^r[\"\x27]', raw):
            return 'matching-rule-requires-locale-review'
        if isinstance(parent, ast.FormattedValue) and parent.format_spec is node:
            return 'format-control-requires-locale-review'
        if leaf_call == 'add_argument' and argument is not None and argument >= 0:
            return 'cli-option-identity'
        if leaf_call in ('open', 'Path', 'PurePath', 'PurePosixPath', 'PureWindowsPath') and argument == 0:
            return 'path-or-resource-identity'
        if leaf_call in ('startswith', 'endswith', 'index', 'rindex', 'find', 'rfind', 'replace') and argument == 0:
            return 'matching-rule-requires-locale-review'
        if isinstance(parent, ast.Attribute) and parent.value is node:
            # Message format strings are a call receiver, not a lookup key.
            info['purpose'] = 'python-format-message' if parent.attr in ('format', 'format_map') else info['purpose']
        return None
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
            info = metadata(node)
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
            kind = retained_kind(node, info)
            if kind:
                retained.append({**span(node, kind), **info})
            else:
                records.append({**span(node, 'template'), **info, 'text': ''.join(parts), 'encodedText': ''.join(encoded),
                                'params': params, 'paramLocations': locations, 'binding': 'requires-syntax-review'})
        elif isinstance(node, ast.Constant) and isinstance(node.value, str):
            parent = parents.get(id(node))
            if isinstance(parent, ast.JoinedStr):
                continue
            info = metadata(node)
            kind = retained_kind(node, info)
            if kind:
                retained.append({**span(node, kind), **info})
            else:
                records.append({**span(node, 'python-string'), **info, 'text': node.value, 'params': [],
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
