import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import postcss from 'postcss'
import { parseDocument, isMap, isSeq, isScalar } from 'yaml'
import { decodeText, findHan, areaFor } from './inventory.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { SOURCE_COLLECTION_CATALOG } from './translation-table.mjs'
import { parseReviews } from './check-changed-source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const containerReader = path.join(root, 'scripts/i18n/read-source-containers.py')
const han = /\p{Script=Han}/u
const sha = text => createHash('sha256').update(text).digest('hex')
const escape = text => text.replaceAll('{', '{{').replaceAll('}', '}}')
const pendingCatalog = SOURCE_COLLECTION_CATALOG
const reportDirectory = 'docs/roadmap/internationalization-source-index'
const protectedPaths = /(?:^|\/)(?:\.env[^/]*$|(?:credentials?|secrets?|private[-_]config)(?:\/|\.|$))/i
const authoredWork = /^(?:showcase\/(?:short-novel|screenplay|comic)\/|src\/lib\/(?:aphelion|tidemark)\/story\/)/
const historicalEvidence = /(?:^|\/)(?:release-evidence|acceptance-receipt|original-task-plan)\.json$/
const engineering = /^(?:tests\/|docs\/(?:audits|roadmap|products|research|architecture|decisions)\/|product-planning\/|\.claude\/)/
const markup = /\.(?:md|html|vue|xml|svg|fountain|fdx|txt)$/i
const code = /\.[cm]?[jt]sx?$/i
const sourceMap = /\.(?:map|lock)$/i
const identityProperties = new Set(['id', 'key', 'schema', 'schemaId', 'assetId', 'sourceKey', 'resourceKey', 'field', 'fieldKey', 'table', 'tableName'])
const displayProperties = new Set(['type', 'kind', 'status', 'mode'])
const comparisons = new Set([ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.InKeyword])
const visibleProperties = new Set(['name', 'title', 'label', 'description', 'placeholder', 'defaultValue', 'message', 'error', 'helpText', 'tooltip', 'systemPrompt', 'userPrompt', 'instruction', 'text', 'content', 'aria-label', 'aria-description', 'alt'])
const technicalNames = new Set(['StoryForge', 'Codex', 'OpenAI', 'GitHub', 'JSON', 'WAV', 'MP3', 'MP4', 'PNG', 'JPEG', 'JPG', 'WebP', 'SVG', 'PDF', 'ZIP', 'CPU', 'GPU', 'RAM', 'Hz', 'kHz', 'MHz', 'KB', 'MB', 'GB', 'dB', 'BPM', 'FPS', 'HTTP', 'HTTPS', 'URL', 'URI', 'UTF-8', 'UUID', 'ID', 'UID', 'S1', 'S2', 'S3'])
const styleCalls = new Set(['cn', 'clsx', 'classNames', 'twMerge', 'cva'])

function projectEnglish(text, purpose, kind) {
  const value = text.replace(/\{p\d+\}/g, '').trim()
  if (!/\p{Letter}/u.test(value) || technicalNames.has(value) || /^\d+[KkMmGg]$/.test(value)) return false
  if (/^[A-Z][A-Z\d]*_[A-Z\d_]+$/.test(value)) return false
  if (/^[a-z]+(?:[A-Z][A-Za-z\d]*)+$/.test(value) || /^[\w$]+(?:[.:/][\w$.-]+)+$/.test(value)) return false
  const pathValue = text.replace(/\{p\d+\}/g, '0').trim()
  if (!['jsx-text', 'jsx-message'].includes(kind) && /^[A-Za-z\d_$]+(?:\[\d*\]|[.:/][\w$./:-]*)+$/.test(pathValue)) return false
  if (/^[a-z\d]+(?:[-_][a-z\d]+)+$/.test(value) && !['jsx-text', 'jsx-message'].includes(kind)) return false
  const sentence = /\p{Letter}{2,}[ ,;:!?]+\p{Letter}{2,}/u.test(value)
  return sentence || ['jsx-text', 'jsx-message'].includes(kind)
    || purpose.purpose === 'validation-or-error-message'
    || purpose.purpose === 'protocol-display-label'
    || ['project-fixed-metadata', 'ui-attribute'].includes(purpose.purpose) && visibleProperties.has(purpose.context)
    || purpose.purpose === 'ui-attribute' && purpose.context === 'value'
    || /^set(?:Error|Notice|Message|Status|Title|Label|Name|Description|Summary)$/.test(purpose.context ?? '')
    || /^[A-Z][a-z]+$/.test(value)
}
const inlineTags = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'button', 'cite', 'code', 'del', 'em', 'i', 'input', 'kbd', 'mark', 'meter', 'output', 'progress', 'q', 's', 'samp', 'select', 'small', 'span', 'strong', 'sub', 'sup', 'textarea', 'time', 'u', 'var', 'wbr'])

// JSX's first/last lines retain intentional edge spaces. Interior indentation
// is removed and surviving lines are joined with one space, as in TS emission.
function jsxWhitespace(text) {
  return text.split(/\r\n|[\n\r\u2028\u2029]/).map((line, i, lines) => {
    const start = i ? line.trimStart() : line
    return i < lines.length - 1 ? start.trimEnd() : start
  }).filter(Boolean).join(' ')
}

/** Decode only JSX literals using the installed compiler, without executing it. */
function jsxValues(tree) {
  const nodes = [], values = new WeakMap()
  function visit(node) {
    if ((ts.isJsxText(node) || ts.isStringLiteralLike(node) && ts.isJsxAttribute(node.parent)) && /&(?:#\w+|\w+);/.test(node.text)) nodes.push(node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  if (!nodes.length) return values
  const elements = nodes.map(node => ts.isJsxText(node) ? '<span>' + node.text + '</span>' : '<span title=' + node.getText(tree) + ' />')
  const output = ts.transpileModule('const values=[' + elements.join(',') + '];', { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ESNext } }).outputText
  const emitted = ts.createSourceFile('jsx-literals.js', output, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const calls = emitted.statements[0]?.declarationList?.declarations[0]?.initializer?.elements
  if (!calls || calls.length !== nodes.length) throw new Error('Unable to collect decoded JSX literals')
  nodes.forEach((node, i) => {
    const value = ts.isJsxText(node) ? calls[i].arguments[2] : calls[i].arguments[1]?.properties[0]?.initializer
    if (value && !ts.isStringLiteralLike(value)) throw new Error('Unexpected JSX literal emission')
    values.set(node, value?.text ?? '')
  })
  return values
}

function hasTextOperand(node) {
  if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) return true
  if (ts.isParenthesizedExpression(node)) return hasTextOperand(node.expression)
  return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken
    && (hasTextOperand(node.left) || hasTextOperand(node.right))
}

function messageParts(node) {
  if (ts.isStringLiteralLike(node)) return [{ text: node.text, literal: node }]
  if (ts.isTemplateExpression(node)) return [{ text: node.head.text, literal: node.head }, ...node.templateSpans.flatMap(span => [{ expression: span.expression }, { text: span.literal.text, literal: span.literal }])]
  if (ts.isParenthesizedExpression(node) && hasTextOperand(node.expression)) return messageParts(node.expression)
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken && hasTextOperand(node)) {
    return [...messageParts(node.left), ...messageParts(node.right)]
  }
  return [{ expression: node }]
}

function messageFrame(parts, tree) {
  const params = [], paramLocations = [], text = [], encoded = []
  for (const part of parts) {
    if (part.text !== undefined) { text.push(part.text); encoded.push(escape(part.text)) }
    else {
      const parameter = '{p' + params.length + '}'
      params.push(part.expression.getText(tree)); text.push(parameter); encoded.push(parameter)
      paramLocations.push({ start: part.expression.getStart(tree), end: part.expression.end, kind: ts.SyntaxKind[part.expression.kind] })
    }
  }
  return { text: text.join(''), encodedText: encoded.join(''), params, paramLocations }
}

/** Syntactic identities are retained; this never inspects user input at runtime. */
function literalPurpose(node, tree) {
  for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
    if (ts.isJsxAttribute(ancestor) && ['className', 'class', 'style', 'data-testid', 'data-test-id'].includes(ancestor.name.getText(tree))) return { retain: 'style-or-test-identity' }
    if (ts.isCallExpression(ancestor) && styleCalls.has(ancestor.expression.getText(tree))) return { retain: 'style-or-test-identity' }
  }
  let value = node, parent = node.parent
  while (parent && (ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent)
    || ts.isSatisfiesExpression(parent) || ts.isNonNullExpression(parent))) { value = parent; parent = parent.parent }
  if (parent && ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)) { value = parent; parent = parent.parent }
  if (!parent) return { purpose: 'project-fixed-text' }
  if (ts.isBinaryExpression(parent) && comparisons.has(parent.operatorToken.kind)) return { retain: 'comparison-identity' }
  if (ts.isCaseClause(parent) && parent.expression === value) return { retain: 'enum-or-case-identity' }
  const displayLabel = context => ({ purpose: 'protocol-display-label', context, sourceAction: 'retain-machine-value', binding: 'requires-display-mapping' })
  if (ts.isEnumMember(parent)) return displayLabel('enum-initializer')
  if (ts.isPropertyAssignment(parent) && parent.initializer === value) {
    const name = parent.name.getText(tree).replace(/^["']|["']$/g, '')
    if (identityProperties.has(name)) return { retain: 'protocol-identity-value' }
    if (displayProperties.has(name)) {
      const original = node.getText(tree)
      if (!findHan(original).length && !/\s/.test(original.replace(/^['"`]|['"`]$/g, ''))) return { retain: 'protocol-identity-value' }
      return displayLabel(name)
    }
  }
  if (ts.isJsxAttribute(parent)) {
    const name = parent.name.getText(tree)
    const element = parent.parent?.parent
    if (name === 'value' && element?.tagName?.getText(tree) === 'option') {
      if (findHan(node.getText(tree)).length) return { purpose: 'option-value-contract', context: 'option-value',
        sourceAction: 'preserve-until-contract-confirmed', binding: 'requires-value-contract-review' }
      const children = ts.isJsxOpeningElement(element) ? element.parent.children : []
      if (children.some(child => !ts.isJsxText(child) || child.text.trim())) return { retain: 'jsx-identity-or-resource' }
      return displayLabel('option-value')
    }
    if (['id', 'name', 'key', 'className', 'href', 'src'].includes(name) || name.startsWith('data-')) return { retain: 'jsx-identity-or-resource' }
    if (!['title', 'alt', 'placeholder', 'value', 'defaultValue', 'label', 'children'].includes(name) && !name.startsWith('aria-')) return { retain: 'jsx-identity-or-resource' }
    return { purpose: 'ui-attribute', context: name }
  }
  const call = ts.isCallExpression(parent) || ts.isNewExpression(parent) ? parent : undefined
  if (call) {
    const expression = call.expression, name = expression.getText(tree), argument = call.arguments?.indexOf(value) ?? -1
    if (/^console\.(?:log|error|warn|debug|info|trace)$/.test(name)) return { retain: 'engineering-diagnostic' }
    if (ts.isPropertyAccessExpression(expression)) {
      const member = expression.name.text
      if (argument === 0 && ['get', 'has', 'delete', 'includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'match', 'matchAll', 'search', 'split', 'replace', 'replaceAll'].includes(member)) return { retain: 'lookup-or-matching-rule' }
    }
    if (/(?:^|\.)(?:Error|\w*Error|fail|\w*Fail\w*|reject|invalid|error)$/.test(name)) return { purpose: 'validation-or-error-message', context: name, argument }
    return { purpose: 'project-fixed-text', context: name, argument }
  }
  if (ts.isJsxText(node)) return { purpose: 'ui-text' }
  if (ts.isPropertyAssignment(parent)) {
    const name = parent.name.getText(tree)
    return { purpose: /prompt|instruction|userHint|systemPrompt/i.test(name) ? 'built-in-instruction' : 'project-fixed-metadata', context: name }
  }
  return { purpose: 'project-fixed-text', context: ts.SyntaxKind[parent.kind] }
}

export function sourceDisposition(file, status) {
  if (file.startsWith(reportDirectory + '/') || file === 'i18n/translations.json') return 'generated-index-or-master'
  if (file.startsWith('src/i18n/domains/project-source/')) return 'generated-pending-resource'
  if (protectedPaths.test(file)) return 'private-configuration-retained'
  if (file === 'examples/world-map-atlas/demo/project.json.gz') return 'authored-work-retained'
  if (file === 'android/gradle/wrapper/gradle-wrapper.jar') return 'third-party-build-artifact-retained'
  if (authoredWork.test(file) && !/\.(?:[cm]?[jt]sx?|html|vue|css)$/i.test(file)
    || /(?:\.storyforge-product\.json$|\/author-reviewed-module\.json$|^public\/games\/[^/]+\/game\.json$)/.test(file)) return 'authored-work-retained'
  if (historicalEvidence.test(file) || engineering.test(file)
    || /(?:\.(?:test|spec)\.[cm]?[jt]sx?$|\/(?:__tests__|__fixtures__)\/|(?:^|\/)test_[^/]+\.py$|\/src\/(?:androidTest|test)\/)/.test(file)
    || /^src\/lib\/evals\/.+\/fixtures\.[jt]s$/.test(file)) return 'engineering-evidence-retained'
  if (/^(?:AGENTS|CLAUDE|CHANGELOG)\.md$/.test(file) || file === 'i18n/README.md'
    || file === 'docs/guides/I18N.md' || /^\.(?:gitignore|gitattributes)$/.test(file)) return 'engineering-instructions-retained'
  if (/^README\.(?:ja|ko|pt)\.md$/.test(file)
    || /(?:^|\/)locales\/(?:en|fr|de|it|es)\//.test(file)) return 'existing-foreign-document-retained'
  if (file.startsWith('src/i18n/') && file.endsWith('.json')
    || file === 'scripts/desktop/locales.json' || file === 'android/app/src/main/assets/storyforge-native-locales.json'
    || file === 'public/demo-assets/last-letter/locales.json') return 'registered-language-resource'
  if (status === 'archive-indexed') return 'archive-indexed-requires-binding-review'
  if (status !== 'text-scanned') return /\.(?:woff2?|ttf|otf|ico|icns)$/i.test(file) ? 'font-or-icon-review' : 'binary-archive-or-media-review'
  if (sourceMap.test(file)) return 'generated-or-lock-retained'
  return 'project-source'
}

/** Source text is collected without evaluating an application module or rewriting a value. */
export function collectCodeText(file, source, { includeEnglish = false } = {}) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const records = [], retained = [], comments = new Set(), literalRanges = []
  const jsx = jsxValues(tree), groupedText = new WeakSet()
  const jsxText = node => jsx.get(node) ?? jsxWhitespace(node.text)
  function retain(node, kind) {
    if (findHan(node.getText(tree)).length) retained.push({ start: node.getStart(tree), end: node.end, kind })
  }
  function add(node, text, kind, params = [], extra = {}) {
    const purpose = literalPurpose(node, tree)
    const chinese = han.test(text)
    if (!chinese && (!includeEnglish || !projectEnglish(text, purpose, kind))) return false
    if (purpose.retain) { retain(node, purpose.retain); return false }
    const start = node.getStart(tree), end = node.end
    const line = tree.getLineAndCharacterOfPosition(start).line + 1
    records.push({ start, end, line, kind, text, params, binding: 'requires-review',
      ...(!chinese ? { sourceLanguage: 'en' } : {}), ...purpose, ...extra })
    return true
  }
  function jsxMessages(node) {
    const children = node.children
    if (!children) return
    const groups = []; let group = []
    for (const child of children) {
      const tag = ts.isJsxElement(child) ? child.openingElement.tagName : ts.isJsxSelfClosingElement(child) ? child.tagName : undefined
      const inline = ts.isJsxText(child) || ts.isJsxExpression(child) || ts.isJsxFragment(child)
        || tag && (inlineTags.has(tag.getText(tree)) || /^[A-Z]/.test(tag.getText(tree)))
      if (inline) group.push(child)
      else { groups.push(group); group = [] }
    }
    groups.push(group)
    for (const group of groups) {
      const parts = group.flatMap(child => ts.isJsxText(child) ? [{ text: jsxText(child) }]
        : ts.isJsxExpression(child) ? child.expression ? [{ expression: child.expression }] : [] : [{ expression: child }])
      if (!parts.some(part => part.expression) || !parts.some(part => part.text && (han.test(part.text)
        || includeEnglish && projectEnglish(part.text, { purpose: 'ui-text' }, 'jsx-text')))) continue
      const frame = messageFrame(parts, tree)
      if (add(node, frame.text, 'jsx-message', frame.params, { encodedText: frame.encodedText,
        start: group[0].pos, end: group.at(-1).end, line: tree.getLineAndCharacterOfPosition(group[0].pos).line + 1,
        purpose: 'ui-complete-message', binding: 'requires-react-node-message',
        sourceAction: 'replace-child-range-preserving-slots', paramKinds: frame.params.map(() => 'react-node'), paramLocations: frame.paramLocations })) {
        for (const child of group) if (ts.isJsxText(child)) groupedText.add(child)
      }
    }
  }
  function visit(node) {
    if (ts.isStringLiteralLike(node) || ts.isRegularExpressionLiteral(node) || ts.isJsxText(node)
      || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      literalRanges.push([node.getStart(tree), node.end])
    }
    for (const range of [...(ts.getLeadingCommentRanges(source, node.pos) ?? []), ...(ts.getTrailingCommentRanges(source, node.end) ?? [])]) {
      const id = range.pos + ':' + range.end
      if (!comments.has(id) && han.test(source.slice(range.pos, range.end))) {
        comments.add(id); retained.push({ start: range.pos, end: range.end, kind: 'engineering-comment' })
      }
    }
    if (ts.isIdentifier(node) && han.test(node.text)) retain(node, 'stable-identifier')
    if (ts.isRegularExpressionLiteral(node) && findHan(node.getText(tree)).length) { retain(node, 'matching-rule'); return }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) jsxMessages(node)
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken && hasTextOperand(node)) {
      const parts = messageParts(node), frame = messageFrame(parts, tree)
      for (const part of parts) if (part.literal) literalRanges.push([part.literal.getStart(tree), part.literal.end])
      const purpose = literalPurpose(node, tree)
      if (findHan(node.getText(tree)).length && purpose.retain) { retain(node, purpose.retain); return }
      if (add(node, frame.text, 'concatenation', frame.params, { encodedText: frame.encodedText, paramLocations: frame.paramLocations })) {
        for (const part of parts) if (part.expression) visit(part.expression)
        return
      }
    }
    if (ts.isTemplateExpression(node)) {
      for (const literal of [node.head, ...node.templateSpans.map(span => span.literal)]) literalRanges.push([literal.getStart(tree), literal.end])
      const frame = messageFrame(messageParts(node), tree)
      const purpose = literalPurpose(node, tree)
      if (findHan(node.getText(tree)).length && purpose.retain) { retain(node, purpose.retain); return }
      add(node, frame.text, 'template', frame.params, { encodedText: frame.encodedText, paramLocations: frame.paramLocations })
      for (const span of node.templateSpans) visit(span.expression)
      return
    }
    if (ts.isStringLiteralLike(node)) {
      const p = node.parent
      const modulePath = p && (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)
        || ts.isCallExpression(p) && p.expression.kind === ts.SyntaxKind.ImportKeyword)
      if (modulePath) { retain(node, 'module-path'); return }
      if (p && (ts.isLiteralTypeNode(p) || ts.isPropertySignature(p) && p.name === node)) { retain(node, 'type-or-field-contract'); return }
      if (p && (p.name === node || ts.isComputedPropertyName(p) || ts.isElementAccessExpression(p) && p.argumentExpression === node)) {
        retain(node, 'property-or-lookup-identity'); return
      }
      if (p && (ts.isNewExpression(p) || ts.isCallExpression(p)) && p.expression.getText(tree) === 'RegExp') {
        retain(node, 'matching-rule'); return
      }
      add(node, jsx.get(node) ?? node.text, ts.isJsxAttribute(p) ? 'jsx-attribute' : 'string')
      return
    }
    if (ts.isJsxText(node)) { if (!groupedText.has(node)) add(node, jsxText(node).trim(), 'jsx-text'); return }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  // Comments in JSX expressions and after literals are not always attached
  // to an AST node. Exclude actual literal ranges before finding their ends.
  for (let start = 0; start < source.length - 1; start++) {
    const prefix = source.slice(start, start + 2)
    if (prefix !== '//' && prefix !== '/*') continue
    if (literalRanges.some(([a, b]) => start >= a && start < b)) continue
    const stop = prefix === '//' ? source.indexOf('\n', start + 2) : source.indexOf('*/', start + 2)
    const end = stop < 0 ? source.length : stop + (prefix === '/*' ? 2 : 0)
    const id = start + ':' + end
    if (!comments.has(id) && findHan(source.slice(start, end)).length) {
      comments.add(id); retained.push({ start, end, kind: 'engineering-comment' })
    }
    start = end - 1
  }
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, tree.languageVariant, source)
  while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) {
    if ([ts.SyntaxKind.SingleLineCommentTrivia, ts.SyntaxKind.MultiLineCommentTrivia].includes(scanner.getToken())) {
      const start = scanner.getTokenPos(), end = scanner.getTextPos(), id = start + ':' + end
      if (literalRanges.some(([a, b]) => start >= a && start < b)) continue
      if (!comments.has(id) && findHan(source.slice(start, end)).length) {
        comments.add(id); retained.push({ start, end, kind: 'engineering-comment' })
      }
    }
  }
  return { records, retained, parseErrors: tree.parseDiagnostics.length }
}

function cssText(source) {
  const records = [], retained = []
  let tree
  try { tree = postcss.parse(source) } catch { return { records, retained, parseErrors: 1 } }
  const token = (node, kind) => ({ start: node.source.start.offset, end: node.source.end.offset + 1, kind })
  tree.walkComments(node => { if (findHan(node.text).length) retained.push(token(node, 'engineering-comment')) })
  tree.walkRules(node => { if (findHan(node.selector).length) {
    const start = node.source.start.offset
    retained.push({ start, end: start + node.selector.length, kind: 'selector-requires-locale-review' })
  } })
  tree.walkDecls(node => {
    if (!findHan(node.value).length) return
    if (node.prop !== 'content') { retained.push(token(node, 'style-value-requires-locale-review')); return }
    const quoted = node.value.match(/^(["'])([\s\S]*)\1$/)
    records.push({ ...token(node, 'css-content'), line: node.source.start.line, text: quoted ? quoted[2] : node.value,
      params: [], binding: 'requires-syntax-review' })
  })
  return { records, retained, parseErrors: 0 }
}

function yamlText(source) {
  const doc = parseDocument(source), records = [], retained = [], scalarRanges = []
  function visit(node, key = false) {
    if (isMap(node)) for (const pair of node.items) { visit(pair.key, true); visit(pair.value) }
    else if (isSeq(node)) for (const child of node.items) visit(child)
    else if (isScalar(node) && node.range) {
      const [start, end] = node.range
      scalarRanges.push([start, end])
      if (typeof node.value !== 'string' || !han.test(node.value)) return
      if (key) retained.push({ start, end, kind: 'yaml-field-identity' })
      else records.push({ start, end, line: source.slice(0, start).split('\n').length, kind: 'yaml-value',
        text: node.value, params: [], binding: 'requires-owner-review' })
    }
  }
  visit(doc.contents)
  let offset = 0
  for (const line of source.split('\n')) {
    const hash = line.indexOf('#'), start = offset + hash
    if (hash >= 0 && !scalarRanges.some(([a, b]) => start >= a && start < b) && findHan(line.slice(hash)).length) {
      retained.push({ start, end: offset + line.length, kind: 'engineering-comment' })
    }
    offset += line.length + 1
  }
  return { records, retained, parseErrors: doc.errors.length }
}

function pythonText(source) {
  const result = JSON.parse(execFileSync('python3', [containerReader, '--python'], {
    input: JSON.stringify({ source }), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  }))
  result.records = result.records.filter(row => han.test(row.text))
  result.retained = result.retained.filter(row => findHan(source.slice(row.start, row.end)).length)
  return result
}

function markupText(file, source) {
  const result = JSON.parse(execFileSync('python3', [containerReader, '--markup'], {
    input: JSON.stringify({ source }), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  }))
  result.records = result.records.filter(row => han.test(row.text))
  result.retained = result.retained.filter(row => findHan(source.slice(row.start, row.end)).length)
  for (const segment of result.segments) {
    if (!findHan(segment.text).length) continue
    const parsed = segment.kind === 'json-script' ? jsonText(file + '.json', segment.text)
      : segment.kind === 'style' ? cssText(segment.text)
        : collectCodeText(file + (segment.lang === 'ts' ? '.ts' : '.js'), segment.text)
    result.parseErrors += parsed.parseErrors
    const lineOffset = source.slice(0, segment.start).split('\n').length - 1
    for (const [rows, target] of [[parsed.records, result.records], [parsed.retained ?? [], result.retained]]) {
      for (const row of rows) target.push({ ...row,
        ...(row.start !== undefined && !segment.encoded ? { start: segment.start + row.start, end: segment.start + row.end }
          : { start: segment.start, end: segment.end }),
        ...(segment.encoded && row.start !== undefined ? { decodedRange: [row.start, row.end] } : {}),
        ...(row.line ? { line: lineOffset + row.line } : {}), segment: segment.kind })
    }
  }
  delete result.segments
  return result
}

function jsonText(file, source) {
  let value
  try { value = JSON.parse(source) } catch { return { records: [], parseErrors: 1 } }
  const records = [], retained = []
  function visit(item, pointer) {
    if (typeof item === 'string' && han.test(item)) {
      records.push({ pointer, line: null, kind: 'json-value', text: item, params: [], binding: 'requires-owner-review' })
    } else if (typeof item === 'string' && findHan(item).length) {
      retained.push({ pointer, kind: 'encoded-json-value-requires-locale-review' })
    } else if (Array.isArray(item)) item.forEach((child, i) => visit(child, pointer + '/' + i))
    else if (item && typeof item === 'object') for (const [key, child] of Object.entries(item)) {
      const next = pointer + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1')
      if (findHan(key).length) retained.push({ pointer: next, kind: 'json-identity-or-field-key' })
      visit(child, next)
    }
  }
  visit(value, '')
  return { records, retained, parseErrors: 0 }
}

function plainText(file, source) {
  if (file.endsWith('.md') || file.endsWith('.fountain') || file.endsWith('.fdx') || file.endsWith('.txt')) {
    // Complete paragraphs retain links, examples and prose context; no sentence fragments.
    const records = []; let cursor = 0
    for (const block of source.split(/(\r?\n\s*\r?\n)/)) {
      if (han.test(block)) records.push({ start: cursor, end: cursor + block.length,
        line: source.slice(0, cursor).split('\n').length, kind: 'text-block', text: block, params: [], binding: 'requires-owner-review' })
      cursor += block.length
    }
    return { records, parseErrors: 0 }
  }
  if (file.endsWith('.desktop')) {
    const records = [], retained = []; let offset = 0
    for (const [index, line] of source.split('\n').entries()) {
      const match = line.match(/^([^#;=]+)=([\s\S]*)$/)
      if (findHan(line).length) {
        if (match && /^(?:Name|GenericName|Comment|Keywords)(?:\[[\w@-]+\])?$/.test(match[1]) && han.test(match[2])) {
          records.push({ start: offset + match[1].length + 1, end: offset + line.length, line: index + 1,
            pointer: '/' + match[1], kind: 'desktop-localized-value', text: match[2], params: [],
            sourceAction: /\[/.test(match[1]) ? 'retain-explicit-locale-value' : 'localize-default-value', binding: 'requires-native-projection' })
        } else retained.push({ start: offset, end: offset + line.length, kind: /^\s*[#;]/.test(line) ? 'engineering-comment' : 'desktop-identity-requires-locale-review' })
      }
      offset += line.length + 1
    }
    return { records, retained, parseErrors: 0 }
  }
  // Non-JS languages and markup stay queued for exact syntax-aware binding.
  const records = [], retained = []
  let offset = 0
  for (const [index, line] of source.split('\n').entries()) {
    if (han.test(line)) records.push({ start: offset, end: offset + line.length, line: index + 1,
      kind: markup.test(file) ? 'markup-line' : 'source-line', text: line, params: [], binding: 'requires-syntax-review' })
    else if (findHan(line).length) retained.push({ start: offset, end: offset + line.length,
      kind: 'encoded-rule-requires-locale-review' })
    offset += line.length + 1
  }
  return { records, retained, parseErrors: 0 }
}

function messageText(row, locale = 'zh-CN') {
  const values = []
  function visit(value) {
    if (typeof value === 'string') {
      values.push(value)
      if (row[0].startsWith('domain:') || row[0] === 'core') {
        try {
          const params = Object.fromEntries(messageParameters(value).map(name => [name, `{${name}}`]))
          values.push(formatMessage(locale, row[1], value, params))
        } catch { /* Template/control resources are not UI messages. */ }
      }
    } else if (value && typeof value === 'object') for (const child of Object.values(value)) visit(child)
  }
  visit(row[locale === 'en' ? 3 : 2]); return [...new Set(values)]
}

function gitFiles() {
  const list = args => execFileSync('git', ['ls-files', '-z', ...args], { cwd: root, maxBuffer: 128 * 1024 * 1024 })
    .toString().split('\0').filter(Boolean)
  return [...new Set([...list(['--cached']), ...list(['--others', '--exclude-standard'])])].sort()
}

export function collectRepositorySource({ table, files, readFile, reviews = new Map(), includeEnglish = false }) {
  const known = new Map(), newRows = new Map(), indexed = []
  for (const row of table.rows) if (row[0] !== pendingCatalog) for (const locale of ['zh-CN', 'en']) for (const text of messageText(row, locale)) {
    const id = locale + '\0' + text
    if (!known.has(id)) known.set(id, [])
    known.get(id).push([row[0], row[1]])
  }
  const previous = new Map(table.rows.filter(row => row[0] === pendingCatalog).map(row => [row[1], row]))
  function register(file, record) {
    const { text, encodedText, ...position } = record, sourceLanguage = record.sourceLanguage ?? 'zh-CN'
    const matches = known.get(sourceLanguage + '\0' + text)
    const encoded = encodedText ?? (record.kind === 'template'
      ? text.split(/(\{p\d+\})/).map(part => /^\{p\d+\}$/.test(part) ? part : escape(part)).join('') : escape(text)
    )
    const key = '/source_' + sha(encoded).slice(0, 24)
    if (!matches) {
      const sourceColumn = sourceLanguage === 'en' ? 3 : 2
      const row = [pendingCatalog, key, null, null, null, null, null, null], old = previous.get(key)
      row[sourceColumn] = encoded
      if (old && old[sourceColumn] === encoded) row.splice(2, 6, ...old.slice(2))
      if (newRows.has(key) && newRows.get(key)[sourceColumn] !== encoded) throw new Error('Source key collision')
      newRows.set(key, row)
    }
    const occurrence = { ...position, textHash: sha(text),
      references: matches ?? [[pendingCatalog, key]], reusedExistingTranslation: Boolean(matches) }
    file.occurrences.push(occurrence)
    return occurrence
  }
  for (const entry of files) {
    const disposition = sourceDisposition(entry.path, entry.status)
    const file = { path: entry.path, sha256: entry.sha256, area: entry.area,
      disposition, hanLines: entry.han?.map(hit => hit.line) ?? [],
      hanSpans: entry.han?.map(hit => [hit.line, hit.spans?.map(span => [span.column, span.length, ...(span.form === 'literal' ? [] : [span.form])]) ?? []]) ?? [],
      pathHasHan: entry.pathHasHan,
      occurrences: [], uncollectedHanLines: [], uncollectedHanSpans: [] }
    if (entry.container) file.container = entry.container
    if (entry.archiveMembers) file.archiveMembers = entry.archiveMembers
    if (entry.mediaDiscovery) file.mediaDiscovery = entry.mediaDiscovery
    if (entry.mediaReview) {
      const { fixedText, ...review } = entry.mediaReview
      file.mediaReview = { ...review, ...(fixedText ? { fixedText: [] } : {}) }
    }
    for (const caption of entry.mediaReview?.fixedText ?? []) {
      if (!han.test(caption.text)) continue
      const occurrence = register(file, { ...caption, params: [], kind: 'asset-overlay', purpose: 'project-fixed-artwork-caption',
        positionUnit: 'normalized rectangle; bottom origin', binding: 'requires-localized-asset', sourceAction: 'localize-project-overlay-only' })
      file.mediaReview.fixedText.push({ box: caption.box, textHash: occurrence.textHash, references: occurrence.references })
    }
    indexed.push(file)
    if (disposition !== 'project-source') {
      file.hanLineCount = file.hanLines.length
      delete file.hanLines; delete file.hanSpans
      continue
    }
    if (!entry.han?.length && !(includeEnglish && code.test(entry.path))) continue
    const source = readFile(entry.path)
    const previousReviews = reviews.get(entry.path) ?? []
    if (previousReviews.length) file.existingReviews = previousReviews
    const machineLines = new Map()
    for (const review of previousReviews.filter(review => review.category === 'machine-contract')) {
      machineLines.set(review.literalHash, (machineLines.get(review.literalHash) ?? 0) + review.count)
    }
    const sourceLines = source.split('\n')
    // A complete exact-line review can identify immutable JSON witnesses. It
    // cannot exempt unrelated strings merely because the file has some review.
    if (entry.path.endsWith('.json') && entry.han?.length && entry.han.every(hit => {
      const key = sha(sourceLines[hit.line - 1].trim()), count = machineLines.get(key) ?? 0
      if (!count) return false
      machineLines.set(key, count - 1); return true
    })) {
      file.disposition = 'verified-machine-contract-retained'
      file.hanLineCount = file.hanLines.length
      continue
    }
    const result = code.test(entry.path) ? collectCodeText(entry.path, source, { includeEnglish })
      : entry.path.endsWith('.json') ? jsonText(entry.path, source)
        : entry.path.endsWith('.css') ? cssText(source)
          : /\.ya?ml$/.test(entry.path) ? yamlText(source)
            : entry.path.endsWith('.py') ? pythonText(source)
              : /\.(?:html|vue|xml|svg)$/i.test(entry.path) ? markupText(entry.path, source) : plainText(entry.path, source)
    file.parseErrors = result.parseErrors
    const covered = new Set(), ranges = []
    file.retainedTokens = result.retained ?? []
    for (const token of file.retainedTokens) if (token.start !== undefined) {
      ranges.push([token.start, token.end])
      const first = source.slice(0, token.start).split('\n').length
      const last = first + source.slice(token.start, token.end).split('\n').length - 1
      for (let line = first; line <= last; line++) covered.add(line)
    }
    for (const record of result.records) {
      register(file, record)
      if (record.start !== undefined) {
        ranges.push([record.start, record.end])
        const start = source.slice(0, record.start).split('\n').length
        const end = start + source.slice(record.start, record.end).split('\n').length - 1
        for (let line = start; line <= end; line++) covered.add(line)
      }
    }
    // Comments, regexes, identifiers, type contracts and encoded/unsupported
    // syntax are visible review items, never silently declared translated.
    file.uncollectedHanLines = file.hanLines.filter(line => !covered.has(line))
    const lineStarts = [0]
    for (let i = source.indexOf('\n'); i >= 0; i = source.indexOf('\n', i + 1)) lineStarts.push(i + 1)
    for (const hit of entry.han ?? []) {
      const spans = (hit.spans ?? []).filter(span => {
        const start = lineStarts[hit.line - 1] + span.column - 1, end = start + span.length
        return !ranges.some(([a, b]) => start >= a && end <= b)
      })
      if (spans.length) file.uncollectedHanSpans.push({ line: hit.line, spans })
    }
    // JSON is exhaustively walked by scalar value and key pointer, including
    // encoded identity values. These pointers replace raw character offsets.
    if (entry.path.endsWith('.json') && !result.parseErrors) { file.uncollectedHanLines = []; file.uncollectedHanSpans = [] }
  }
  return { indexed, rows: [...newRows.values()] }
}

function main() {
  const args = process.argv.slice(2)
  const write = args.includes('--write')
  const inventoryArg = args.indexOf('--inventory')
  if (inventoryArg < 0 || !args[inventoryArg + 1]) throw new Error('Usage: collect-source-text.mjs --inventory /absolute/inventory.json [--write]')
  const inventory = JSON.parse(fs.readFileSync(args[inventoryArg + 1], 'utf8'))
  const tableFile = path.join(root, 'i18n/translations.json'), table = JSON.parse(fs.readFileSync(tableFile, 'utf8'))
  const tableByIdentity = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  const entries = new Map(inventory.files.map(entry => [entry.path, entry]))
  // Generated reports and the unbound output scaffold are not source inputs;
  // excluding them prevents recursive inventories and self-hash drift.
  const current = gitFiles().filter(file => !file.startsWith(reportDirectory + '/')
    && !file.startsWith('src/i18n/domains/project-source/'))
  const files = current.map(file => {
    const absolute = path.join(root, file), old = entries.get(file)
    const stat = fs.lstatSync(absolute)
    if (!stat.isFile() || stat.isSymbolicLink()) return old ?? { path: file, area: areaFor(file),
      pathHasHan: han.test(file), status: stat.isSymbolicLink() ? 'symlink-review' : 'non-file-review', han: [] }
    const bytes = fs.readFileSync(absolute)
    const hash = sha(bytes)
    if (old?.sha256 === hash) return old
    const decoded = decodeText(bytes)
    return { path: file, area: areaFor(file), sha256: hash, pathHasHan: han.test(file),
      status: decoded ? 'text-scanned' : 'binary-or-encoding-review', han: decoded ? findHan(decoded.text) : [] }
  })
  const archiveSources = new Map()
  const archivePaths = files.filter(file => /\.(?:sfplugin|zip)$/.test(file.path)).map(file => file.path)
  if (archivePaths.length) {
    const archives = JSON.parse(execFileSync('python3', [containerReader, '--archives'], {
      cwd: root, input: JSON.stringify(archivePaths), encoding: 'utf8', maxBuffer: 128 * 1024 * 1024,
    }))
    const containers = new Map(files.map(file => [file.path, file]))
    for (const archive of archives) {
      const container = containers.get(archive.path)
      if (container.sha256 !== archive.sha256) throw new Error('Archive changed during collection: ' + archive.path)
      container.status = 'archive-indexed'
      container.archiveMembers = archive.entries.map(entry => ({ name: entry.name, bytes: entry.bytes, sha256: entry.sha256 }))
      for (const entry of archive.entries) {
        const virtual = archive.path + '!/' + entry.name
        files.push({ path: virtual, sha256: entry.sha256, area: container.area, container: archive.path,
          pathHasHan: han.test(entry.name), status: typeof entry.text === 'string' ? 'text-scanned' : 'binary-member-review',
          han: typeof entry.text === 'string' ? findHan(entry.text) : [] })
        if (typeof entry.text === 'string') archiveSources.set(virtual, entry.text)
      }
    }
  }
  // OCR evidence remains a discovery queue, never a translation of artwork or
  // author text. Preserve only hashes/positions and exact existing table links.
  const previousIndex = path.join(root, reportDirectory, 'index.json')
  const media = new Map()
  if (fs.existsSync(previousIndex)) for (const area of JSON.parse(fs.readFileSync(previousIndex, 'utf8')).areas) {
    for (const file of JSON.parse(fs.readFileSync(path.join(root, reportDirectory, area + '.json'), 'utf8')).files) {
      let review = file.mediaReview
      if (review?.fixedText) review = { ...review, fixedText: review.fixedText.map(caption => {
        if (typeof caption.text === 'string') return caption
        const text = (caption.references ?? []).flatMap(reference => {
          const row = tableByIdentity.get(reference.join('\0'))
          return row ? messageText(row) : []
        }).find(value => sha(value) === caption.textHash)
        if (text === undefined) throw new Error('Asset caption source is missing or changed in the master: ' + file.path)
        return { text, box: caption.box }
      }) }
      if (file.mediaDiscovery || review) media.set(file.path, { sha256: file.sha256, discovery: file.mediaDiscovery, review })
    }
  }
  const mediaArg = args.indexOf('--media')
  if (mediaArg >= 0) {
    if (!args[mediaArg + 1]) throw new Error('Missing --media JSON path')
    const known = new Map()
    for (const row of table.rows) if (row[0] !== pendingCatalog) for (const text of messageText(row)) {
      if (!known.has(text)) known.set(text, [])
      known.get(text).push([row[0], row[1]])
    }
    for (const image of JSON.parse(fs.readFileSync(args[mediaArg + 1], 'utf8'))) {
      const relative = path.isAbsolute(image.path) ? path.relative(root, image.path) : image.path
      if (relative.startsWith('../') || path.isAbsolute(relative)) throw new Error('Media evidence is outside source root')
      const previous = media.get(relative)
      media.set(relative, { sha256: image.sha256,
        ...(previous?.sha256 === image.sha256 && previous.review ? { review: previous.review } : {}), discovery: {
        method: 'Apple Vision accurate offline OCR; zh-Hans, zh-Hant, en-US; no language correction',
        status: image.error ? 'ocr-error-requires-review' : 'ocr-only-requires-visual-owner-review',
        recognizedLines: image.lines?.length ?? 0,
        hanLines: (image.lines ?? []).filter(line => han.test(line.text)).map(line => ({
          textHash: sha(line.text), confidence: line.confidence, box: line.box,
          existingTableReferences: known.get(line.text) ?? [],
        })),
        ...(image.error ? { error: image.error } : {}),
      } })
    }
  }
  const assetReviewArg = args.indexOf('--asset-reviews')
  if (assetReviewArg >= 0) {
    if (!args[assetReviewArg + 1]) throw new Error('Missing --asset-reviews JSON path')
    for (const review of JSON.parse(fs.readFileSync(args[assetReviewArg + 1], 'utf8'))) {
      if (!review.path || path.isAbsolute(review.path) || review.path.split('/').includes('..')
        || !/^[a-f0-9]{64}$/.test(review.sha256) || !review.classification || !review.reason || !review.method
        || (review.fixedText ?? []).some(row => typeof row.text !== 'string' || !row.text.trim()
          || !Array.isArray(row.box) || row.box.length !== 4 || row.box.some(n => !Number.isFinite(n) || n < 0 || n > 1))) throw new Error('Invalid asset review')
      for (const proof of review.evidence ?? []) {
        if (!proof.path || path.isAbsolute(proof.path) || proof.path.split('/').includes('..')
          || !/^[a-f0-9]{64}$/.test(proof.sha256) || sha(fs.readFileSync(path.join(root, proof.path))) !== proof.sha256) throw new Error('Stale asset source evidence: ' + proof.path)
      }
      const previous = media.get(review.path)
      media.set(review.path, { sha256: review.sha256, review: { ...review, path: undefined, sha256: undefined },
        ...(previous?.sha256 === review.sha256 && previous.discovery ? { discovery: previous.discovery } : {}) })
    }
  }
  for (const file of files) {
    const evidence = media.get(file.path)
    if (evidence?.sha256 === file.sha256) {
      if (evidence.discovery) file.mediaDiscovery = evidence.discovery
      if (evidence.review) file.mediaReview = evidence.review
    }
  }
  const sourceEntries = new Map(files.map(file => [file.path, file]))
  const validatedReviews = new Map()
  for (const review of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    if (sourceEntries.get(review.file)?.sha256 !== review.contentHash
      || !review.evidence.every(proof => sourceEntries.get(proof.path)?.sha256 === proof.sha256)) continue
    if (!validatedReviews.has(review.file)) validatedReviews.set(review.file, [])
    validatedReviews.get(review.file).push(review)
  }
  const result = collectRepositorySource({ table, files, reviews: validatedReviews, includeEnglish: true, readFile: file => {
    if (archiveSources.has(file)) return archiveSources.get(file)
    const bytes = fs.readFileSync(path.join(root, file))
    if (sha(bytes) !== sourceEntries.get(file).sha256) throw new Error('Source changed during collection: ' + file)
    const decoded = decodeText(bytes)
    if (!decoded) throw new Error('Source encoding requires review: ' + file)
    return decoded.text
  } })
  const summary = { files: result.indexed.length, chineseFiles: result.indexed.filter(file => (file.hanLines?.length ?? file.hanLineCount ?? 0)).length,
    projectFilesWithOccurrences: result.indexed.filter(file => file.occurrences.length).length,
    occurrences: result.indexed.reduce((n, file) => n + file.occurrences.length, 0),
    newTableRows: result.rows.length,
    reusedOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.reusedExistingTranslation).length, 0),
    parseErrorFiles: result.indexed.filter(file => file.parseErrors).length,
    bindingReviewOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => /requires-/.test(row.binding)).length, 0),
    englishSourceOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.sourceLanguage === 'en').length, 0),
    retainedCodeTokens: result.indexed.reduce((n, file) => n + (file.retainedTokens?.length ?? 0), 0),
    localeRuleReviewTokens: result.indexed.reduce((n, file) => n + (file.retainedTokens ?? []).filter(token => /matching-rule|requires-locale-review/.test(token.kind)).length, 0),
    uncollectedHanLines: result.indexed.reduce((n, file) => n + file.uncollectedHanLines.length, 0),
    uncollectedHanSpans: result.indexed.reduce((n, file) => n + file.uncollectedHanSpans.reduce((n, hit) => n + hit.spans.length, 0), 0),
    archiveMembers: files.filter(file => file.container).length,
    offlineOcrImages: result.indexed.filter(file => file.mediaDiscovery).length,
    offlineOcrImagesWithHan: result.indexed.filter(file => file.mediaDiscovery?.hanLines.length).length,
    classifiedMediaFiles: result.indexed.filter(file => file.mediaReview).length,
    mediaRequiringLocalizedResources: result.indexed.filter(file => /needs-localized|needs-localization/.test(file.mediaReview?.classification ?? '')).length,
    unclassifiedMediaFiles: result.indexed.filter(file => ['binary-archive-or-media-review', 'font-or-icon-review'].includes(file.disposition) && !file.mediaReview).length,
    reusedSourceReviewFiles: result.indexed.filter(file => file.existingReviews).length,
    mediaOrArchiveReviewFiles: result.indexed.filter(file => /review$/.test(file.disposition)).length }
  if (write) {
    const nextRows = [...table.rows.filter(row => row[0] !== pendingCatalog), ...result.rows]
    fs.writeFileSync(tableFile, JSON.stringify({ ...table, rows: nextRows }, null, 2) + '\n')
    const target = path.join(root, reportDirectory); fs.mkdirSync(target, { recursive: true })
    const groups = new Map()
    for (const file of result.indexed) { if (!groups.has(file.area)) groups.set(file.area, []); groups.get(file.area).push(file) }
    for (const [area, records] of groups) {
      const header = JSON.stringify({ schema: 'storyforge-i18n-source-area.v1', area })
      fs.writeFileSync(path.join(target, area + '.json'), header.slice(0, -1) + ',"files":[\n'
        + records.map(record => JSON.stringify(record)).join(',\n') + '\n]}\n')
    }
    fs.writeFileSync(path.join(target, 'index.json'), JSON.stringify({ schema: 'storyforge-i18n-source-index.v1',
      head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
      sourceState: 'working-copy-content-hashes', inventoryBaseHead: inventory.head,
      phase: 'collecting-not-yet-translating', table: 'i18n/translations.json',
      pendingCatalog, positionUnits: 'one-based UTF-16; hanSpans=[line,[[column,length,optional encoding]]]', summary, areas: [...groups.keys()].sort(),
      offsetUnits: 'start/end and parameter locations are zero-based UTF-16 [start,end); lines and columns are one-based; asset records declare their own rectangle units',
      boundaries: ['Project-owned fixed text only; author Works, evidence, private configuration and stable protocol identities are retained.',
        'Collected candidates require syntax/ownership binding review before integration; missing translations stay null.',
        'Uncollected Han lines and binary/media/archive items are outstanding, not translated or accepted.'] }, null, 2) + '\n')
  }
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n')
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
