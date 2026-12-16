const han = /\p{Script=Han}/u
const identifierStart = /[$_\p{ID_Start}]/u
const identifierPart = /[$\p{ID_Continue}]/u
const matchingCalls = new Set(['equals', 'equalsIgnoreCase', 'matches', 'startsWith', 'endsWith', 'contains', 'containsKey', 'indexOf', 'lastIndexOf', 'split', 'replace', 'replaceAll', 'replaceFirst'])
const keyCalls = new Set(['get', 'getString', 'getObject', 'getJSONObject', 'getJSONArray', 'getBoolean', 'getInt', 'getLong', 'getDouble', 'opt', 'optString', 'optJSONObject', 'optJSONArray', 'optBoolean', 'optInt', 'optLong', 'optDouble', 'put', 'putString', 'putLong', 'putInt', 'putBoolean', 'has', 'remove', 'getQueryParameter'])
const identityCalls = new Set(['changed', 'failed', 'notifyListeners', 'getSharedPreferences', 'setRequestProperty', 'getHeaderField', 'setRequestMethod', 'getInstance', 'getTimeZone', 'forName'])
const displayCalls = /^(?:set(?:Title|Message|Text|Label|Hint|ContentDescription|PositiveButton|NegativeButton|NeutralButton)|reject|error|warn|showMessage)$/
const technicalNames = new Set(['StoryForge', 'JSON', 'UTF-8', 'UTF-16', 'SHA-256', 'UTC', 'HTTP', 'HTTPS', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'])
const formatPattern = /%(?:(\d+)\$)?[-#+ 0,(<]*(?:\d+)?(?:\.\d+)?(?:[tT][A-Za-z]|[bBhHsScCdoxXeEfgGaAn%])/g

/** @typedef {{start: number, end: number, line: number}} NativeLocation */
/** @typedef {NativeLocation & {kind: string, binding?: string}} NativeRetention */
/** @typedef {(start: number, end: number, kind: string) => void} NativeDiagnostic */
/** @typedef {{name?: string, callee?: string, argument: number, annotation?: boolean, constructorCall?: boolean}} CallContext */
/** @typedef {CallContext & {delimiter: string, start: number}} Frame */
/** @typedef {NativeLocation & {index: number, contexts: CallContext[], type: string, text: string, valid?: boolean}} JavaToken */
/** @typedef {{retain: string, purpose?: never, context?: string, argument?: number} | {retain?: never, purpose: string, context?: string, argument?: number}} LiteralPurpose */

/** Java Unicode escapes precede tokenization, including inside comments. Every
 * translated UTF-16 unit keeps its original raw source span.
 * @param {string} source @param {NativeDiagnostic} error */
function unicodeUnits(source, error) {
  const units = []; let slashes = 0, previousEscape = false
  for (let i = 0; i < source.length;) {
    const start = i, eligible = previousEscape || slashes % 2 === 0
    let value = source[i++], escaped = false
    if (value === '\\' && eligible && source[i] === 'u') {
      while (source[i] === 'u') i++
      const digits = source.slice(i, i + 4)
      if (/^[\da-fA-F]{4}$/.test(digits)) {
        value = String.fromCharCode(parseInt(digits, 16)); i += 4; escaped = true
      } else {
        error(start, i, 'invalid-java-unicode-escape')
        // Keep unrecognized syntax in the input instead of inventing a value.
        i = start + 1
      }
    }
    units.push({ value, start, end: i })
    slashes = value === '\\' ? slashes + 1 : 0
    previousEscape = escaped
  }
  return units
}

/** @param {string} source */
function lineLocator(source) {
  const starts = [0]
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '\r') { if (source[i + 1] === '\n') i++; starts.push(i + 1) }
    else if (source[i] === '\n') starts.push(i + 1)
  }
  return /** @param {number} offset */ offset => {
    let low = 0, high = starts.length
    while (low + 1 < high) { const middle = (low + high) >> 1; if (starts[middle] <= offset) low = middle; else high = middle }
    return low + 1
  }
}

/** @param {string} source @param {(offset: number) => number} lineAt @param {NativeDiagnostic} error */
function lex(source, lineAt, error) {
  const units = unicodeUnits(source, error), value = units.map(unit => unit.value).join('')
  /** @type {JavaToken[]} */
  const tokens = []
  /** @type {NativeRetention[]} */
  const retained = []
  /** @param {number} start @param {number} end */
  const span = (start, end) => ({ start: units[start]?.start ?? source.length, end: units[end - 1]?.end ?? source.length })
  /** @param {number} start @param {number} end @param {string} type @param {string} text
   * @param {Pick<JavaToken, 'valid'>} extra */
  const add = (start, end, type, text = value.slice(start, end), extra = {}) => {
    const location = span(start, end)
    const token = { ...location, line: lineAt(location.start), type, text, index: -1, contexts: [], ...extra }
    tokens.push(token); return token
  }
  /** @param {NativeLocation} token @param {string} kind @param {Pick<NativeRetention, 'binding'>} extra */
  const keep = (token, kind, extra = {}) => retained.push({ start: token.start, end: token.end, line: token.line, kind, ...extra })
  for (let i = 0; i < value.length;) {
    if (/\s/u.test(value[i])) { i++; continue }
    const start = i, character = value[i]
    if (value.startsWith('//', i) || value.startsWith('/*', i)) {
      const block = value[i + 1] === '*'
      i += 2
      if (block) {
        const end = value.indexOf('*/', i)
        if (end < 0) { i = value.length; error(units[start].start, source.length, 'unterminated-java-comment') }
        else i = end + 2
      } else while (i < value.length && !/[\r\n]/.test(value[i])) i++
      const location = span(start, i)
      retained.push({ ...location, line: lineAt(location.start), kind: 'engineering-comment' })
      continue
    }
    if (value.startsWith('"""', i)) {
      // None of the current native client files uses Java text blocks. Keep
      // their whole extent and a visible parse error until a decoder is added.
      i += 3
      let closed = false
      while (i < value.length) {
        if (value.startsWith('"""', i)) { i += 3; closed = true; break }
        if (value[i] === '\\') i += Math.min(2, value.length - i)
        else i++
      }
      const token = add(start, i, 'unsupported-text-block')
      keep(token, 'unsupported-java-text-block', { binding: 'requires-native-syntax-review' })
      error(token.start, token.end, closed ? 'unsupported-java-text-block' : 'unterminated-java-text-block')
      continue
    }
    if (character === '"' || character === "'") {
      const quote = character; let text = '', valid = true, closed = false
      i++
      while (i < value.length) {
        const current = value[i++]
        if (current === quote) { closed = true; break }
        if (/[\r\n]/.test(current)) { i--; valid = false; break }
        if (current !== '\\') { text += current; continue }
        const escaped = value[i++]
        /** @type {Record<string, string>} */
        const simple = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', s: ' ', '"': '"', "'": "'", '\\': '\\' }
        if (Object.hasOwn(simple, escaped)) text += simple[escaped]
        else if (/[0-7]/.test(escaped ?? '')) {
          let octal = escaped
          const maximum = /[0-3]/.test(escaped) ? 3 : 2
          while (octal.length < maximum && /[0-7]/.test(value[i] ?? '')) octal += value[i++]
          text += String.fromCharCode(parseInt(octal, 8))
        } else { valid = false; if (escaped !== undefined) text += escaped }
      }
      i = Math.min(i, value.length)
      const token = add(start, i, quote === '"' ? 'string' : 'character', text, { valid: valid && closed })
      if (quote === "'" && text.length !== 1) token.valid = false
      if (!token.valid) error(token.start, token.end, closed ? 'invalid-java-literal' : 'unterminated-java-literal')
      if (quote === "'") keep(token, 'java-character-literal-requires-review')
      else if (!token.valid) keep(token, 'invalid-java-literal-requires-review')
      continue
    }
    const point = String.fromCodePoint(value.codePointAt(i) ?? value.charCodeAt(i))
    if (identifierStart.test(point)) {
      i += point.length
      while (i < value.length) {
        const next = String.fromCodePoint(value.codePointAt(i) ?? value.charCodeAt(i))
        if (!identifierPart.test(next)) break
        i += next.length
      }
      const token = add(start, i, 'identifier')
      if (han.test(token.text)) keep(token, 'stable-identifier')
      continue
    }
    const operator = ['==', '!=', '->', '&&', '||', '+=', '++', '--', '::'].find(candidate => value.startsWith(candidate, i))
    i += operator?.length ?? 1
    add(start, i, 'symbol')
  }
  return { tokens, retained }
}

/** @param {JavaToken[]} tokens @param {NativeDiagnostic} error */
function annotate(tokens, error) {
  /** @type {Frame[]} */
  const frames = []
  for (const [index, token] of tokens.entries()) {
    token.contexts = frames.map(({ name, callee, argument, annotation, constructorCall }) => ({ name, callee, argument, annotation, constructorCall }))
    token.index = index
    if (['(', '[', '{'].includes(token.text) && token.type === 'symbol') {
      const previous = tokens[index - 1]
      /** @type {Frame} */
      const frame = { delimiter: token.text, start: token.start, argument: 0 }
      if (token.text === '(' && previous?.type === 'identifier') {
        let first = index - 1
        while (first >= 2 && tokens[first - 1].text === '.' && tokens[first - 2].type === 'identifier') first -= 2
        Object.assign(frame, { name: previous.text, callee: tokens.slice(first, index).map(part => part.text).join(''), annotation: tokens[first - 1]?.text === '@', constructorCall: tokens[first - 1]?.text === 'new' })
      }
      frames.push(frame)
    } else if ([')', ']', '}'].includes(token.text) && token.type === 'symbol') {
      /** @type {Record<string, string>} */
      const openings = { ')': '(', ']': '[', '}': '{' }
      const expected = openings[token.text]
      if (frames.at(-1)?.delimiter !== expected) error(token.start, token.end, 'unmatched-java-delimiter')
      else frames.pop()
    } else if (token.text === ',' && token.type === 'symbol') {
      const frame = frames.at(-1)
      if (frame?.delimiter === '(') frame.argument++
    }
  }
  for (const frame of frames) error(frame.start, frame.start + 1, 'unclosed-java-delimiter')
}

/** @param {JavaToken} token @param {JavaToken[]} tokens @returns {LiteralPurpose} */
function literalPurpose(token, tokens) {
  const before = tokens[token.index - 1], after = tokens[token.index + 1]
  const contexts = token.contexts.filter(context => context.name)
  const context = contexts.at(-1), name = context?.name ?? '', callee = context?.callee ?? ''
  /** @param {string} kind */
  const retain = kind => ({ retain: kind, ...(context ? { context: context.callee, argument: context.argument } : {}) })
  if (contexts.some(item => item.annotation)) return retain('native-annotation-identity')
  if (['==', '!='].includes(before?.text) || ['==', '!='].includes(after?.text) || before?.text === 'case') return retain('comparison-identity')
  if (after?.text === '.' && matchingCalls.has(tokens[token.index + 2]?.text)) return retain('lookup-or-matching-rule')
  if (name === 'compile' && /(?:^|\.)Pattern\.compile$/.test(callee) || matchingCalls.has(name)) return retain('lookup-or-matching-rule')
  if (name === 'text' && (callee === 'text' || /(?:^|\.)ClientLanguage\.text$/.test(callee))) return retain('registered-native-message-identity')
  if (keyCalls.has(name) && context?.argument === 0) return retain('protocol-identity-value')
  if (identityCalls.has(name)) return retain('native-protocol-identity')
  if (name === 'startActivityForResult' && context?.argument === 2) return retain('native-callback-identity')
  if (name === 'SimpleDateFormat' || name === 'DateTimeFormatter' || name === 'ofPattern') return retain('native-format-control')
  if (name === 'reject' && context && context.argument > 0) return retain('native-error-code-identity')
  const text = token.text.trim()
  if (!text || !/\p{Letter}/u.test(text) || !text.replace(formatPattern, '').trim()) return retain('native-format-control')
  if (technicalNames.has(text)) return retain('native-technical-identity')
  if (/^(?:[a-z][\w+.-]*:[^\s]+$|[./\\]|[\p{Letter}\p{Number}_.-]+\.(?:json|apk|part|tmp|xml|txt|png|jpe?g|webp|svg|zip)$)/iu.test(text)
    || /^[\w.+-]+\/[\w.+*;-]+(?:[;,][\w=;,.+*/-]+)*$/.test(text)
    || /^(?:[\w-]+\.)+[a-z]{2,}$/i.test(text)) return retain('native-resource-or-protocol-path')
  if (han.test(text)) return { purpose: displayCalls.test(name) || context?.constructorCall && /(?:Exception|Error)$/.test(name) ? 'validation-or-error-message' : 'native-project-fixed-text', context: context?.callee, argument: context?.argument }
  if (/^[A-Z][A-Z\d]*_[A-Z\d_]+$/.test(text) || /^[a-z\d]+(?:[-_][a-z\d]+)+$/.test(text)
    || /^[a-z]+(?:[A-Z][A-Za-z\d]*)+$/.test(text) || /^[A-Z][a-z]+(?:[A-Z][A-Za-z\d]*)+$/.test(text)) return retain('native-symbolic-identity')
  const prose = text.replace(formatPattern, ' ')
  if (/\p{Letter}{2,}[\s,;:!?]+\p{Letter}{2,}/u.test(prose) || displayCalls.test(name)
    || context?.constructorCall && /(?:Exception|Error)$/.test(name) || /^[A-Z][a-z]+$/.test(text)) {
    return { purpose: name === 'reject' || context?.constructorCall && /(?:Exception|Error)$/.test(name) ? 'validation-or-error-message' : 'native-project-fixed-text', context: context?.callee, argument: context?.argument }
  }
  return retain('native-non-prose-literal-requires-review')
}

/** Inventory only: Java literals use raw UTF-16 [start,end) offsets including
 * quotes, one-based physical source lines and decoded Java string values.
 * This bounded lexer is not a Java compiler or a binding rewriter. It reports
 * malformed literals/delimiters and unsupported text blocks explicitly; it does
 * not resolve constants, fold concatenations, infer types or read user content.
 * parseErrors counts these lexical/unsupported diagnostics, not Java grammar.
 * @param {string} file @param {string} source */
export function collectNativeText(file, source, { includeEnglish = false } = {}) {
  const lineAt = lineLocator(source)
  /** @type {(NativeLocation & {kind: string})[]} */
  const diagnostics = []
  /** @type {NativeDiagnostic} */
  const error = (start, end, kind) => { diagnostics.push({ start, end, line: lineAt(start), kind }) }
  if (!/\.java$/i.test(file)) {
    error(0, source.length, 'unsupported-native-source-language')
    return { records: [], retained: [], parseErrors: diagnostics.length, diagnostics }
  }
  const { tokens, retained } = lex(source, lineAt, error)
  annotate(tokens, error)
  const records = [], bindings = []
  for (const token of tokens) {
    if (token.type !== 'string' || !token.valid) continue
    const purpose = literalPurpose(token, tokens)
    const location = { start: token.start, end: token.end, line: token.line }
    const call = token.contexts.at(-1)
    const directReader = file === 'android/app/src/main/java/com/storyforge/client/StoryForgeHttpPlugin.java'
      && call?.callee === 'ClientLanguage.text' && call.argument === 1
    const localReader = file === 'android/app/src/main/java/com/storyforge/client/ClientUpdatePlugin.java'
      && source.includes('private String text(String key) { return ClientLanguage.text(getContext(), key); }')
      && (source.match(/\bString\s+text\s*\(/g)?.length ?? 0) === 1
      && call?.callee === 'text' && call.argument === 0
    if ((directReader || localReader) && /^\/source_[a-f0-9]{24}$/.test(token.text)) {
      if (tokens[token.index + 1]?.text !== ')') throw Error('I18N_NATIVE_BINDING_ARGUMENTS_INVALID')
      bindings.push({ ...location, key: token.text, parameterNames: [], kind: 'native-project-copy', binding: 'bound-table-lookup' })
      continue
    }
    if (purpose.retain) {
      retained.push({ ...location, kind: purpose.retain, ...((purpose.retain.endsWith('requires-review')) ? { binding: 'requires-native-owner-review' } : {}) })
      continue
    }
    const chinese = han.test(token.text)
    if (!chinese && !includeEnglish) {
      retained.push({ ...location, kind: 'native-english-message-not-requested', binding: 'requires-native-resource' })
      continue
    }
    const adjacent = [tokens[token.index - 1]?.text, tokens[token.index + 1]?.text].some(text => text === '+' || text === '+=')
    const formatControls = [...token.text.matchAll(formatPattern)].map(match => ({ value: match[0], index: match.index }))
    records.push({ ...location, kind: 'java-string', text: token.text, params: [],
      ...(!chinese ? { sourceLanguage: 'en' } : {}), ...purpose,
      binding: adjacent ? 'requires-native-message-composition' : formatControls.length ? 'requires-native-format-review' : 'requires-native-resource',
      sourceAction: 'inventory-only-preserve-native-source', ...(adjacent ? { composition: 'partial-concatenation' } : {}),
      ...(formatControls.length ? { formatControls } : {}) })
  }
  records.sort((a, b) => a.start - b.start)
  retained.sort((a, b) => a.start - b.start)
  return { records, retained, bindings, parseErrors: diagnostics.length, diagnostics }
}
