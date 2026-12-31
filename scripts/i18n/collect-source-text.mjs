import { hostCatalogs } from './standalone-hosts.mjs'
import fs from 'node:fs'
import process from 'node:process'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import postcss from 'postcss'
import { parseDocument, isMap, isSeq, isScalar } from 'yaml'
import { decodeText, findHan, areaFor } from './inventory.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { LOCALES, SOURCE_COLLECTION_CATALOG, DESKTOP_ENTRY_SOURCE_KEYS, encodeDesktopEntryValue } from './translation-table.mjs'
import { isBundledGameFile, isExampleWorkFile, isExampleWorkValue, parseReviews } from './check-changed-source.mjs'
import { collectNativeText } from './collect-native-text.mjs'
import { createSourceCodeRoles } from './source-code-roles.mjs'
import { collectProjectCopyBindings, collectNativeProjectCopyBindings } from './project-copy-bindings.mjs'
import { projectResourceRows, registeredProjectCopies, registeredCopyForOccurrence } from './registered-project-copy.mjs'
import { reconcileDocumentSourceBindings, reconcileReadmeSourceBindings } from './project-document-source-bindings.mjs'
import { isNativeReferenceEdition, reconcileNativeReferenceSources } from './project-ai-manual-source.mjs'
import { reconcileNovelPromptSourceBindings } from './project-novel-prompt-source-bindings.mjs'
import { reconcileBuiltinPromptSourceBindings } from './project-builtin-prompt-source-bindings.mjs'
import { reconcileCanonicalSourceBindings } from './project-canonical-source-bindings.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const containerReader = path.join(root, 'scripts/i18n/read-source-containers.py')
const han = /\p{Script=Han}/u
/** @param {string | Buffer} text */
const sha = text => createHash('sha256').update(text).digest('hex')
/** @param {string} text */
const escape = text => text.replaceAll('{', '{{').replaceAll('}', '}}')
const pendingCatalog = SOURCE_COLLECTION_CATALOG
const reportDirectory = 'docs/roadmap/internationalization-source-index'
const protectedPaths = /(?:^|\/)(?:\.env[^/]*$|(?:credentials?|secrets?|private[-_]config)(?:\/|\.|$))/i
const historicalEvidence = /(?:^|\/)(?:release-evidence|acceptance-receipt|original-task-plan)\.json$/
const engineering = /^(?:tests\/|docs\/(?:audits|roadmap|products|research|architecture|decisions)\/|product-planning\/|\.claude\/)/
// Only build diagnostics, test orchestration and evaluation evidence. Keep the
// portable README generator, product servers, published guides, action labels
// and the manual generator in discovery, even when they share this directory.
const engineeringTools = new Set([
  'eslint.config.mjs',
  'eslint.tooling.config.mjs',
  'playwright.account.config.ts',
  'playwright.clients.config.ts',
  'playwright.config.ts',
  'playwright.showcase.config.ts',
  'vitest.config.ts',
  'vitest.shard.config.ts',
  // Isolated acceptance profiles, fixture builders and smoke assertions.
  'scripts/desktop/account-smoke.mjs',
  'scripts/desktop/build-upgrade-fixture.mjs',
  'scripts/desktop/diagnostic-smoke-evidence.mjs',
  'scripts/desktop/diagnostic-smoke.mjs',
  'scripts/desktop/diagnostic-write-probe.mjs',
  'scripts/desktop/file-system-permissions-smoke.mjs',
  'scripts/desktop/relay-smoke.mjs',
  'scripts/desktop/smoke.mjs',
  'scripts/desktop/upgrade-smoke.mjs',
  'scripts/local-account/browser-smoke.mjs',
  // Maintainer tools and offline evaluation only. Leave product workers,
  // shared voice resources and all three packaged implementation profiles in scope.
  'scripts/generate-project-metrics.mjs',
  'scripts/narrative-author-quality-review.mjs',
  'scripts/narrative-impact-contract.mjs',
  'scripts/narrative-reader-contract.mjs',
  'scripts/narrative-reader-judge-contract.mjs',
  'scripts/report-narrative-reader.mjs',
  'scripts/run-narrative-world-baseline.mjs',
  'scripts/avg-local-music/calibrate.py',
  'scripts/avg-local-music/calibration_worker.py',
  'scripts/ttrpg-local-tts/audit.mjs',
  'scripts/ttrpg-local-tts/evaluate.mjs',
  'scripts/ttrpg-local-tts/native-voice-evaluate.mjs',
  'scripts/ttrpg-local-tts/native-voice-worker.py',
  'scripts/ttrpg-local-tts/pin-product-profile.mjs',
  'scripts/ttrpg-local-tts/prepare.py',
  'scripts/ttrpg-local-tts/qwen-native-worker.py',
  'scripts/ttrpg-local-tts/timbre-evaluate.mjs',
  'scripts/ttrpg-local-tts/timbre-worker.py',
  'scripts/ai-manual-context-sources.mjs',
  'scripts/archive-release-downloads.py',
  'scripts/archive-traffic.py',
  'scripts/coverage-shards.mjs',
  'scripts/run-coverage-shard.mjs',
  'scripts/run-isolated-coverage.mjs',
  'scripts/deploy/publish-protected-docs.py',
  'scripts/narrative-author-quality-contract.mjs',
  'scripts/preparation-world-entry-evaluation.mjs',
  'scripts/preparation-worldview-contract.mjs',
  'scripts/reference-capacity-contract.mjs',
  'scripts/reference-quality-contract.mjs',
  'scripts/deploy/verify-docs-ssh-host-key.mjs',
  'scripts/deploy/verify-protected-docs.mjs',
  'scripts/distribution/android-build-source.mjs',
  'scripts/distribution/build-android.mjs',
  'scripts/distribution/desktop-runtime.cjs',
  'scripts/distribution/electron-runtime-notices.cjs',
  'scripts/distribution/local-tts-files.cjs',
  'scripts/distribution/native-nsis.cjs',
  'scripts/distribution/smoke-package.py',
  'scripts/distribution/verify-android-source.py',
  'scripts/narrative-candidate-story-contract.mjs',
  'scripts/narrative-reader-continuation.mjs',
  'scripts/narrative-reader-judge-continuation.mjs',
  'scripts/narrative-reader-judge-coverage.mjs',
  'scripts/narrative-reader-preflight.mjs',
  'scripts/narrative-reader-quarantine.mjs',
  'scripts/narrative-reader-report.mjs',
  'scripts/narrative-reader-storage.mjs',
  'scripts/narrative-world-baseline-contract.mjs',
])
// The repository's development authority and collaboration instructions are
// inventoried as engineering material. Public help and generated product copy
// keep their ordinary source classification.
const engineeringGovernanceDocuments = new Set([
  '.github/pull_request_template.md',
  'CONTRIBUTING.md',
  'docs/CONSISTENCY-COVERAGE-MAP.md',
  'docs/README.md',
  'docs/ROADMAP.md',
  'examples/ttrpg/fog-harbor/production-status.md',
  'examples/world-map-atlas/visual-study/README.md',
  'docs/PROJECT-MASTER-CHARTER.md',
  'docs/DOCUMENT-AUTHORITY.md',
  'docs/CONTEXT-ROUTING.md',
  'docs/ARCHITECTURE.md',
  'docs/DATA-GOVERNANCE.md',
  'docs/HARNESS-QUALITY-STANDARD.md',
  'docs/ENGINEERING-QUALITY-STANDARD.md',
  'docs/COLLAB-WORKFLOW.md',
  'docs/LOCAL-API-CONFIG.md',
])
const markup = /\.(?:md|html|vue|xml|svg|fountain|fdx|txt)$/i
const code = /\.[cm]?[jt]sx?$/i
const englishSource = /\.(?:[cm]?[jt]sx?|java|py|json|css|ya?ml|md|html|vue|xml|svg|fountain|fdx|txt|desktop)$/i
const sourceMap = /(?:\.(?:map|lock)|(?:^|\/)(?:package-lock|npm-shrinkwrap)\.json)$/i
/** @typedef {{purpose: string; context?: string; sourceAction?: string; binding?: string; argument?: number; retain?: never}} CandidatePurpose */
/** @typedef {{retain: string; rule?: string; purpose?: never} | CandidatePurpose} LiteralRole */
/** @typedef {{text: string; literal?: ts.Node; expression?: never} | {expression: ts.Node; text?: never; literal?: never}} MessagePart */
/** @typedef {{start: number; end: number; kind: string; binding?: string; decodedRange?: number[]}} SourceSpan */
/** @typedef {{retain?: string; contentLanguage?: string; sourceTranslations?: Record<string, string>;
 * sourceTranslationTexts?: Record<string, string>}} InlineLocaleMatch */
/** @typedef {SourceSpan & {line: number; text: string; params: string[]; purpose: string;
 * binding: string; context?: string; sourceAction?: string; sourceLanguage?: string; encodedText?: string; optionValue?: string; argument?: number;
 * sourceTranslations?: Record<string, string>; sourceTranslationTexts?: Record<string, string>;
 * paramKinds?: string[]; paramLocations?: SourceSpan[]}} CodeOccurrence */
/** @typedef {SourceSpan & {contentLanguage?: string; lookupKey?: string; params?: string[]; paramLocations?: SourceSpan[]}} RetainedCodeSpan */
/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {import('./translate-source-table.mjs').CollectedTranslationRow} CollectedTranslationRow */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {Pick<TranslationTable, 'rows'> & Partial<Pick<TranslationTable, 'version' | 'columns'>>} SourceTable */
/** @typedef {import('./project-documents.mjs').DocumentProjection} DocumentProjection */
/** @typedef {import('./inventory.mjs').Span} InventorySpan */
/** @typedef {import('./check-changed-source.mjs').Review} Review */
/** @typedef {Pick<Review, 'category' | 'contentHash' | 'literalHash' | 'count'> & Partial<Pick<Review, 'file' | 'reason' | 'evidence'>>} SourceReview */
/** @typedef {[catalog: string, key: string]} ResourceReference */
/** @typedef {{reference: ResourceReference; field: string; pair: ReturnType<typeof promptVariablePairs>[number]; ready: boolean}} PromptPairCandidate */
/** @typedef {{text: string; box?: unknown}} MediaCaption */
/** @typedef {{classification: string; fixedText?: MediaCaption[]}} SourceMediaReview */
/** @typedef {{method: string; status: string; recognizedLines: number;
 * hanLines: {textHash: string; confidence: number; box: unknown; existingTableReferences: ResourceReference[]}[]; error?: string}} MediaDiscovery */
/** @typedef {{path: string; sha256: string; error?: string; lines?: Array<{text: string; confidence: number; box: unknown}>}} MediaOcrInput */
/** @typedef {SourceMediaReview & {path: string; sha256: string; reason: string; method: string; evidence?: Review['evidence']}} AssetReviewInput */
/** @typedef {{path: string; sha256?: string; mediaDiscovery?: MediaDiscovery; mediaReview?: {classification: string;
 * fixedText?: Array<Partial<MediaCaption> & {textHash?: string; references?: ResourceReference[]}>}}} HistoricalMediaFile */
/** @typedef {{path: string; sha256: string; entries: Array<{name: string; bytes: number; sha256: string; text?: string}>}} SourceArchive */
/** @typedef {{path: string; status: string; area?: string; sha256?: string; han?: {line: number; spans?: InventorySpan[]}[];
 * pathHasHan?: boolean; container?: string; archiveMembers?: {name: string; sha256: string}[];
 * mediaDiscovery?: MediaDiscovery; mediaReview?: SourceMediaReview}} SourceInventoryItem */
/** @typedef {{kind: string; text: string; start?: number; end?: number; line?: number | null; binding: string; purpose?: string; params?: string[];
 * positionUnit?: string; sourceAction?: string; box?: unknown; pointer?: string; paramLocations?: SourceSpan[];
 * sourceLanguage?: string; encodedText?: string; sourceTranslations?: Record<string, string>;
 * sourceTranslationTexts?: Record<string, string>; projection?: DocumentProjection}} SourceDiscovery */
/** @typedef {{kind: string; start?: number; end?: number; line?: number | null; paramLocations?: SourceSpan[]; pointer?: string}} SourcePosition */
/** @typedef {SourceDiscovery & {start: number; end: number; contentLanguage?: string; translate?: string;
 * attribute?: string; attributePurpose?: string; tag?: string; tagPath?: string[]}} ContainerRecord */
/** @typedef {SourcePosition & {contentLanguage?: string; binding?: string}} ContainerRetention */
/** @typedef {{kind: string; start: number; end: number; text: string; contentLanguage?: string; lang?: string; encoded?: boolean}} MarkupSegment */
/** @typedef {{records: ContainerRecord[]; retained: ContainerRetention[]; parseErrors: number; unsupported?: unknown[]}} ContainerScan */
/** @typedef {{records: SourceDiscovery[]; retained?: ContainerRetention[]; parseErrors: number; bilingualHelpers?: string[]}} MarkupSectionScan */
/** @typedef {{kind: string; binding: string; key: string; parameterNames: string[]; start: number; end: number; line: number;
 * legacyText?: string; legacySource?: string; projectedLocale?: string; projectedText?: string}} SourceBinding */
/** @typedef {{records: SourceDiscovery[]; retained?: IndexedRetention[]; bindings?: SourceBinding[];
 * parseErrors: number; diagnostics?: unknown[]; unsupported?: unknown[]}} SourceScan */
/** @typedef {import('./source-coverage.mjs').CoverageOccurrence
 * & Omit<SourceDiscovery, 'text' | 'encodedText' | 'sourceTranslations' | 'sourceTranslationTexts'> & {
 * textHash?: string; sourceTranslationHashes?: Record<string, string>; reusedExistingTranslation: boolean; references: ResourceReference[];
 * resourceKind?: 'registered-table-alias'; diagnosticSourceHash?: string}} IndexedOccurrence */
/** @typedef {import('./source-coverage.mjs').CoverageToken & {pointer?: string; contentLanguage?: string}} IndexedRetention */
/** @typedef {Omit<import('./source-coverage.mjs').CoverageFile, 'occurrences' | 'retainedTokens' | 'mediaReview' | 'uncollectedHanLines' | 'uncollectedHanSpans'> & {
 * disposition: string; occurrences: IndexedOccurrence[]; retainedTokens?: IndexedRetention[];
 * hanLines?: number[]; hanSpans?: [number, [number, number, ...string[]][]][]; hanLineCount?: number;
 * pathHasHan?: boolean; archiveMembers?: {name: string; sha256: string}[]; mediaDiscovery?: MediaDiscovery;
 * mediaReview?: {classification: string; fixedText?: {box: unknown; textHash?: string; references: ResourceReference[]}[]};
 * existingReviews?: SourceReview[]; diagnostics?: unknown[]; unsupported?: unknown[];
 * uncollectedHanLines: number[]; uncollectedHanSpans: {line: number; spans: InventorySpan[]}[]}} IndexedSource */
const identityProperties = new Set(['id', 'key', 'code', 'schema', 'schemaId', 'assetId', 'sourceKey', 'resourceKey', 'field', 'fieldKey', 'table', 'tableName'])
const displayProperties = new Set(['type', 'kind', 'status', 'mode'])
/** @type {Set<ts.SyntaxKind>} */
const comparisons = new Set([ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.InKeyword])
const visibleProperties = new Set(['name', 'title', 'label', 'description', 'placeholder', 'defaultValue', 'message', 'error', 'helpText', 'tooltip', 'systemPrompt', 'userPrompt', 'instruction', 'text', 'content', 'aria-label', 'aria-description', 'alt'])
const technicalNames = new Set(['StoryForge', 'Codex', 'OpenAI', 'GitHub', 'JSON', 'WAV', 'MP3', 'MP4', 'PNG', 'JPEG', 'JPG', 'WebP', 'SVG', 'PDF', 'ZIP', 'CPU', 'GPU', 'RAM', 'Hz', 'kHz', 'MHz', 'KB', 'MB', 'GB', 'dB', 'BPM', 'FPS', 'HTTP', 'HTTPS', 'URL', 'URI', 'UTF-8', 'UUID', 'ID', 'UID', 'S1', 'S2', 'S3'])
const styleCalls = new Set(['cn', 'clsx', 'classNames', 'twMerge', 'cva'])

/** @param {string} text @param {CandidatePurpose} purpose @param {string} kind */
function projectEnglish(text, purpose, kind) {
  const value = text.replace(/\{p\d+\}/g, '').trim()
  const contextField = purpose.context?.split('.').at(-1)?.replace(/^["']|["']$/g, '')
  if (!/\p{Letter}/u.test(value) || technicalNames.has(value) || /^\d+[KkMmGg]$/.test(value)) return false
  if (/^[A-Z][A-Z\d]*_[A-Z\d_]+$/.test(value)) return false
  if (/^[a-z]+(?:[A-Z][A-Za-z\d]*)+$/.test(value) || /^[A-Za-z]\w*_[A-Za-z\d_]+$/.test(value) || /^[\w$]+(?:[.:/][\w$.-]+)+$/.test(value)) return false
  const pathValue = text.replace(/\{p\d+\}/g, '0').trim()
  if (!['jsx-text', 'jsx-message'].includes(kind) && /^[A-Za-z\d_$]+(?:\[\d*\]|[.:/][\w$./:-]*)+$/.test(pathValue)) return false
  if (/^[a-z\d]+(?:[-_][a-z\d]+)+$/.test(value) && !['jsx-text', 'jsx-message'].includes(kind)) return false
  const sentence = /\p{Letter}{2,}[ ,;:!?]+\p{Letter}{2,}/u.test(value)
  return sentence || ['jsx-text', 'jsx-message'].includes(kind)
    || purpose.purpose === 'validation-or-error-message'
    || purpose.purpose === 'protocol-display-label'
    || ['project-fixed-metadata', 'ui-attribute'].includes(purpose.purpose) && contextField !== undefined && visibleProperties.has(contextField)
    || purpose.purpose === 'ui-attribute' && purpose.context === 'value'
    || /^set(?:Error|Notice|Message|Status|Title|Label|Name|Description|Summary)$/.test(purpose.context ?? '')
    || /^[A-Z][a-z]+$/.test(value)
}
const inlineTags = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'button', 'cite', 'code', 'del', 'em', 'i', 'input', 'kbd', 'mark', 'meter', 'output', 'progress', 'q', 's', 'samp', 'select', 'small', 'span', 'strong', 'sub', 'sup', 'textarea', 'time', 'u', 'var', 'wbr'])

// JSX's first/last lines retain intentional edge spaces. Interior indentation
// is removed and surviving lines are joined with one space, as in TS emission.
/** @param {string} text */
function jsxWhitespace(text) {
  return text.split(/\r\n|[\n\r\u2028\u2029]/).map(/** @param {string} line @param {number} i */ (line, i, lines) => {
    const start = i ? line.trimStart() : line
    return i < lines.length - 1 ? start.trimEnd() : start
  }).filter(Boolean).join(' ')
}

/** Decode only JSX literals using the installed compiler, without executing it.
 * @param {ts.SourceFile} tree */
function jsxValues(tree) {
  /** @type {(ts.JsxText | ts.StringLiteralLike)[]} */
  const nodes = []
  /** @type {WeakMap<ts.Node, string>} */
  const values = new WeakMap()
  /** @param {ts.Node} node */
  function visit(node) {
    if ((ts.isJsxText(node) || ts.isStringLiteralLike(node) && ts.isJsxAttribute(node.parent)) && /&(?:#\w+|\w+);/.test(node.text)) nodes.push(node)
    ts.forEachChild(node, visit)
  }
  visit(tree)
  if (!nodes.length) return values
  const elements = nodes.map(node => ts.isJsxText(node) ? '<span>' + node.text + '</span>' : '<span title=' + node.getText(tree) + ' />')
  const output = ts.transpileModule('const values=[' + elements.join(',') + '];', { compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ESNext } }).outputText
  const emitted = ts.createSourceFile('jsx-literals.js', output, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const statement = emitted.statements[0]
  const initializer = statement && ts.isVariableStatement(statement) ? statement.declarationList.declarations[0]?.initializer : undefined
  const calls = initializer && ts.isArrayLiteralExpression(initializer) ? initializer.elements : undefined
  if (!calls || calls.length !== nodes.length) throw new Error('Unable to collect decoded JSX literals')
  nodes.forEach((node, i) => {
    const call = calls[i]
    if (!ts.isCallExpression(call)) throw new Error('Unexpected JSX literal emission')
    const options = call.arguments[1]
    const property = options && ts.isObjectLiteralExpression(options) ? options.properties[0] : undefined
    const value = ts.isJsxText(node) ? call.arguments[2] : property && ts.isPropertyAssignment(property) ? property.initializer : undefined
    if (value && !ts.isStringLiteralLike(value)) throw new Error('Unexpected JSX literal emission')
    values.set(node, value?.text ?? '')
  })
  return values
}

/** @param {ts.Node} node @returns {boolean} */
function hasTextOperand(node) {
  if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) return true
  if (ts.isParenthesizedExpression(node)) return hasTextOperand(node.expression)
  return ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken
    && (hasTextOperand(node.left) || hasTextOperand(node.right))
}

/** @param {ts.Node} node @returns {MessagePart[]} */
function messageParts(node) {
  if (ts.isStringLiteralLike(node)) return [{ text: node.text, literal: node }]
  if (ts.isTemplateExpression(node)) return [{ text: node.head.text, literal: node.head }, ...node.templateSpans.flatMap(span => [{ expression: span.expression }, { text: span.literal.text, literal: span.literal }])]
  if (ts.isParenthesizedExpression(node) && hasTextOperand(node.expression)) return messageParts(node.expression)
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken && hasTextOperand(node)) {
    return [...messageParts(node.left), ...messageParts(node.right)]
  }
  return [{ expression: node }]
}

/** @param {readonly MessagePart[]} parts @param {ts.SourceFile} tree */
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

/** @param {ts.SourceFile} tree */
function bilingualHelperNames(tree) {
  const result = []
  for (const statement of tree.statements) {
    const definitions = ts.isVariableStatement(statement) ? statement.declarationList.declarations
      : ts.isFunctionDeclaration(statement) ? [statement] : []
    for (const definition of definitions) {
      const fn = ts.isVariableDeclaration(definition) ? definition.initializer : definition
      if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn) || ts.isFunctionDeclaration(fn)) || !fn.body || fn.parameters.length !== 2) continue
      const names = fn.parameters.map(parameter => parameter.name.getText(tree))
      if (!/^(?:zh|chinese)$/i.test(names[0]) || !/^(?:en|english)$/i.test(names[1])) continue
      const body = ts.isBlock(fn.body) ? fn.body.statements.find(ts.isReturnStatement)?.expression : fn.body
      if (!body || !ts.isConditionalExpression(body)) continue
      const branches = [body.whenTrue.getText(tree), body.whenFalse.getText(tree)].sort()
      if (branches.join('\0') === [...names].sort().join('\0') && definition.name && ts.isIdentifier(definition.name)) result.push(definition.name.text)
    }
  }
  return result
}

/** @param {ts.Node} node @param {ts.SourceFile} tree @returns {InlineLocaleMatch | undefined} */
function inlineLocaleMessage(node, tree) {
  const languages = new Map([['zh', 'zh-CN'], ['zh-CN', 'zh-CN'], ['en', 'en'], ['fr', 'fr'], ['de', 'de'], ['it', 'it'], ['es', 'es']])
  /** @param {ts.ObjectLiteralElementLike} property */
  const name = property => property.name?.getText(tree).replace(/^["']|["']$/g, '') ?? ''
  // These are existing language-specific parser dictionaries, not messages.
  // The exact owning file/declaration plus explicit language is the witness;
  // a UI object merely named profiles must still be collected normally.
  if (tree.fileName === 'src/lib/consistency/acquisition-text.ts') {
    let language
    for (let current = node; current?.parent; current = current.parent) {
      if (ts.isObjectLiteralExpression(current)) {
        const field = current.properties.find(property => ts.isPropertyAssignment(property) && name(property) === 'language')
        if (field && ts.isPropertyAssignment(field) && ts.isStringLiteralLike(field.initializer)) language = languages.get(field.initializer.text)
      }
      if (ts.isVariableDeclaration(current) && ts.isIdentifier(current.name) && current.name.text === 'profiles' && language) {
        return { retain: 'existing-language-rule-data', contentLanguage: language }
      }
    }
  }
  const path = []
  for (let current = node; current?.parent; current = current.parent) {
    const parent = current.parent
    if (ts.isPropertyAssignment(parent) && parent.initializer === current) {
      const object = parent.parent
      if (ts.isObjectLiteralExpression(object) && languages.has(name(parent))
        && object.properties.filter(property => ts.isPropertyAssignment(property) && languages.has(name(property))).length >= 2) {
        const locale = languages.get(name(parent))
        if (!locale) return undefined
        if (locale !== 'zh-CN') return { retain: 'existing-inline-language-resource', contentLanguage: locale }
        /** @type {Record<string, string>} */
        const translated = {}
        if (ts.isStringLiteralLike(node)) for (const property of object.properties) {
          const language = languages.get(name(property))
          if (!language || language === 'zh-CN' || !ts.isPropertyAssignment(property)) continue
          /** @type {ts.Expression | undefined} */
          let value = property.initializer
          for (const field of [...path].reverse()) {
            /** @type {ts.ObjectLiteralElementLike | undefined} */
            const item = value && ts.isObjectLiteralExpression(value)
              ? value.properties.find(candidate => ts.isPropertyAssignment(candidate) && name(candidate) === field) : undefined
            value = item && ts.isPropertyAssignment(item) ? item.initializer : undefined
          }
          if (value && ts.isStringLiteralLike(value)) translated[language] = value.text
        }
        if (Object.keys(translated).length) return {
          sourceTranslations: Object.fromEntries(Object.entries(translated).map(([locale, text]) => [locale, escape(text)])), sourceTranslationTexts: translated,
        }
        return undefined
      }
      path.push(name(parent))
    } else if (ts.isArrayLiteralExpression(parent)) return undefined
  }
}

/** @param {ts.PropertyAssignment} property @param {ts.SourceFile} tree */
function propertyContext(property, tree) {
  const names = []
  for (let current = /** @type {ts.Node} */ (property); current; current = current.parent) {
    if (ts.isPropertyAssignment(current)) {
      if (!ts.isIdentifier(current.name)) return property.name.getText(tree)
      names.unshift(current.name.text)
    } else if (ts.isVariableDeclaration(current)) {
      if (ts.isIdentifier(current.name)) names.unshift(current.name.text)
      break
    }
  }
  const result = names.join('.')
  return result.length <= 80 ? result : property.name.getText(tree)
}

// The registration notes document data ownership and review policy. They
// are not descriptors or default values. Only direct fields of typed entries
// are eligible. Nested labels and independently rendered messages stay visible.
/** @param {ts.PropertyAssignment} property @param {ts.SourceFile} tree */
function registrationRole(property, tree) {
  const object = property.parent, field = property.name.getText(tree)
  if (!ts.isObjectLiteralExpression(object) || !ts.isStringLiteralLike(property.initializer)) return
  let list = object.parent
  const nestedReason = field === 'reason' && ts.isPropertyAssignment(list)
    && list.name.getText(tree) === 'memoryClassification' && ts.isObjectLiteralExpression(list.parent)
  if (nestedReason) list = list.parent.parent
  if (tree.fileName === 'src/lib/registry/project-tables.ts' && field === 'reason' && ts.isReturnStatement(list)
    && ts.isBlock(list.parent) && ts.isFunctionDeclaration(list.parent.parent)
    && list.parent.parent.name?.text === 'classifyWorkspaceMemory'
    && list.parent.parent.type?.getText(tree) === 'WorkspaceMemoryClassificationV1') return 'engineering-registry-rationale'
  const expression = ts.isParenthesizedExpression(list) ? list.parent : undefined
  if (tree.fileName === 'src/lib/registry/adoption-schema.ts' && expression && ts.isArrowFunction(expression)
    && expression.type?.getText(tree) === 'AdoptionExtensionSpec' && ts.isCallExpression(expression.parent)
    && ts.isPropertyAccessExpression(expression.parent.expression) && expression.parent.expression.name.text === 'map'
    && ts.isSpreadElement(expression.parent.parent)) list = expression.parent.parent.parent
  if (!ts.isArrayLiteralExpression(list)) return
  const source = list.parent
  const declaration = ts.isVariableDeclaration(source) ? source
    : ts.isCallExpression(source) && source.expression.getText(tree) === 'Object.freeze'
      && source.arguments.length === 1 && ts.isVariableDeclaration(source.parent) ? source.parent : undefined
  if (!declaration || declaration.initializer !== source && declaration.initializer !== list
    || !ts.isIdentifier(declaration.name) || !ts.isVariableDeclarationList(declaration.parent)
    || !ts.isVariableStatement(declaration.parent.parent) || declaration.parent.parent.parent !== tree) return
  const key = declaration.name.text
  if (tree.fileName === 'src/lib/registry/project-tables.ts' && key === 'PROJECT_TABLE_REGISTRATIONS'
    && declaration.type?.getText(tree) === 'ProjectTableRegistration[]' && source === declaration) {
    if (field === 'name' && /^[a-z][a-zA-Z0-9]*$/.test(property.initializer.text)) return 'database-schema-identity'
    if (field === 'note' || nestedReason) return 'engineering-registry-rationale'
  }
  if (tree.fileName === 'src/lib/registry/adoption-schema.ts'
    && declaration.type?.getText(tree) === 'readonly AdoptionExtensionSpec[]'
    && ((key === 'ADOPTION_EXTENSION_REGISTRATIONS' && source === declaration)
      || (key === 'ADOPTION_EXTENSIONS' && ts.isCallExpression(source)))) {
    if (field === 'reason') return 'engineering-registry-rationale'
    // The generated AI manual prints the literal policy reference as inline code.
    if (field === 'policyRegistry') return 'registry-policy-identity'
  }
}

/** Syntactic identities are retained; this never inspects user input at runtime.
 * @param {ts.Node} node @param {ts.SourceFile} tree @param {ReturnType<typeof createSourceCodeRoles>} [roles]
 * @returns {LiteralRole} */
function literalPurpose(node, tree, roles) {
  if (isExampleWorkValue(tree.fileName, node, ts)) return { retain: 'example-work-original' }
  for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
    if (ts.isVariableDeclaration(ancestor) && ts.isIdentifier(ancestor.name)
      && /^STORYFORGE_STORES_V\d+$/.test(ancestor.name.text)) return { retain: 'database-schema-identity' }
    if (ts.isJsxAttribute(ancestor) && ['className', 'class', 'style', 'data-testid', 'data-test-id'].includes(ancestor.name.getText(tree))) return { retain: 'style-or-test-identity' }
    if (ts.isCallExpression(ancestor) && styleCalls.has(ancestor.expression.getText(tree))) return { retain: 'style-or-test-identity' }
    if (ts.isCallExpression(ancestor) && ts.isPropertyAccessExpression(ancestor.expression)
      && ancestor.expression.name.text === 'stores' && ts.isCallExpression(ancestor.expression.expression)
      && ts.isPropertyAccessExpression(ancestor.expression.expression.expression)
      && ancestor.expression.expression.expression.name.text === 'version') return { retain: 'database-schema-identity' }
  }
  let value = node, parent = node.parent
  while (parent && (ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent)
    || ts.isSatisfiesExpression(parent) || ts.isNonNullExpression(parent))) { value = parent; parent = parent.parent }
  if (parent && ts.isJsxExpression(parent) && ts.isJsxAttribute(parent.parent)) { value = parent; parent = parent.parent }
  if (!parent) return { purpose: 'project-fixed-text' }
  const initializerRole = roles?.roleForInitializer(node)
  if (initializerRole) return { retain: initializerRole }
  if (ts.isBinaryExpression(parent) && comparisons.has(parent.operatorToken.kind)) return { retain: 'comparison-identity' }
  if (ts.isCaseClause(parent) && parent.expression === value) return { retain: 'enum-or-case-identity' }
  /** @param {string} context */
  const displayLabel = context => ({ purpose: 'protocol-display-label', context, sourceAction: 'retain-machine-value', binding: 'requires-display-mapping' })
  if (ts.isEnumMember(parent)) return displayLabel('enum-initializer')
  if (ts.isPropertyAssignment(parent) && parent.initializer === value) {
    const name = parent.name.getText(tree).replace(/^["']|["']$/g, '')
    if (tree.fileName === 'src/lib/editor/novel-markdown-codec.ts' && name === 'name') {
      const rule = parent.parent, rules = rule.parent, field = rules?.parent, object = field?.parent, declaration = object?.parent
      const declaredType = ts.isVariableDeclaration(declaration) && declaration.type
      const typeName = declaredType && ts.isTypeReferenceNode(declaredType) && ts.isIdentifier(declaredType.typeName) ? declaredType.typeName.text : undefined
      if (ts.isArrayLiteralExpression(rules) && ts.isPropertyAssignment(field) && field.name.getText(tree) === 'parseBlock'
        && ts.isVariableDeclaration(declaration) && declaration.initializer === object && declaration.name.getText(tree) === 'novelPhysicalParagraphs'
        && typeName && tree.statements.some(statement => ts.isImportDeclaration(statement)
          && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === '@lezer/markdown'
          && statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings)
          && statement.importClause.namedBindings.elements.some(binding =>
            (binding.propertyName ?? binding.name).text === 'MarkdownConfig' && binding.name.text === typeName))) return { retain: 'markdown-parser-rule-identity' }
    }
    if (name === 'stepId') return { retain: 'step-identity-value' }
    if (identityProperties.has(name)) return { retain: 'protocol-identity-value' }
    if (['fontFamily', 'font-family', 'stateLabelFont', 'burgLabelFont'].includes(name)) return { retain: 'font-family-identity' }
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
    if (!['title', 'alt', 'placeholder', 'value', 'defaultValue', 'label', 'children'].includes(name) && !name.startsWith('aria-')) {
      // An unfamiliar component prop may render a page heading or dialog copy.
      // Han alone does not establish a protocol identity; require caller review.
      if (findHan(node.getText(tree)).length) return { purpose: 'component-attribute-contract', context: name,
        sourceAction: 'preserve-until-contract-confirmed', binding: 'requires-component-contract-review' }
      return { retain: 'jsx-identity-or-resource' }
    }
    return { purpose: 'ui-attribute', context: name }
  }
  const call = ts.isCallExpression(parent) || ts.isNewExpression(parent) ? parent : undefined
  if (call) {
    const expression = call.expression, name = expression.getText(tree), argument = call.arguments?.findIndex(parameter => parameter === value) ?? -1
    if (name === 'RegExp' && argument === 0) return { retain: 'matching-rule' }
    const role = roles?.roleForArgument(call, argument)
    if (role) return { retain: role }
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
    if (parent.initializer === value) {
      const role = registrationRole(parent, tree)
      if (role) return { retain: role }
      if (name === 'accept' && tree.fileName === 'src/components/settings/mcp-approval/labels.ts'
        && ts.isStringLiteralLike(value) && value.text.split(',').every(part =>
          /^(?:\.[a-z0-9]+(?:[.-][a-z0-9]+)*|(?:application|image|audio|video|text)\/[a-z0-9.+*-]+)$/i.test(part.trim()))) {
        return { retain: 'file-picker-filter' }
      }
    }
    return { purpose: /prompt|instruction|userHint|systemPrompt/i.test(name) ? 'built-in-instruction' : 'project-fixed-metadata', context: propertyContext(parent, tree) }
  }
  if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
    if (tree.fileName === 'src/lib/registry/adoption-schema.ts' && parent.name.text === 'NARRATIVE_ADOPTION_POLICY'
      && ts.isStringLiteralLike(value) && value.text === 'PROJECT_TABLES.worldSemantic.projector + FIELD_REGISTRY + source hash CAS') {
      return { retain: 'registry-policy-identity' }
    }
    return { purpose: 'project-fixed-text', context: parent.name.text }
  }
  return { purpose: 'project-fixed-text', context: ts.SyntaxKind[parent.kind] }
}

/** @param {string} file @param {string} status */
export function sourceDisposition(file, status) {
  if (file.startsWith(reportDirectory + '/') || file === 'i18n/translations.json') return 'generated-index-or-master'
  if (file.startsWith('src/i18n/domains/project-source/')) return 'generated-pending-resource'
  if (protectedPaths.test(file)) return 'private-configuration-retained'
  if (isBundledGameFile(file) || isExampleWorkFile(file)) return 'authored-work-retained'
  if (file === 'examples/world-map-atlas/demo/project.json.gz') return 'authored-work-retained'
  if (file === 'android/gradle/wrapper/gradle-wrapper.jar') return 'third-party-build-artifact-retained'
  if (file === 'public/licenses/ttrpg-qwen-Apache-2.0.txt' || /^src\/assets\/fonts\/[^/]+-OFL\.txt$/.test(file)) return 'third-party-license-retained'
  if (/(?:\.storyforge-product\.json$|\/author-reviewed-module\.json$)/.test(file)) return 'authored-work-retained'
  if (historicalEvidence.test(file) || engineering.test(file) || engineeringTools.has(file)
    || /(?:\.(?:test|spec)\.[cm]?[jt]sx?$|\/(?:__tests__|__fixtures__)\/|(?:^|\/)test_[^/]+\.py$|\/src\/(?:androidTest|test)\/)/.test(file)
    || /^src\/lib\/evals\/.+\/fixtures\.[jt]s$/.test(file)
    || /^website-docs\/\.vitepress\/check-[^/]+\.mjs$/.test(file)
    || /^scripts\/(?:i18n\/|quality\/|quality-evals\/|(?:check-|evaluate-|benchmark-|probe-|audit-|measure-)[^/]+\.[cm]?[jt]s$)/.test(file)) return 'engineering-evidence-retained'
  if (engineeringGovernanceDocuments.has(file) || /^(?:AGENTS|CLAUDE|CHANGELOG)\.md$/.test(file) || file === 'website-docs/AGENTS.md' || file === 'i18n/README.md'
    || file === 'docs/guides/I18N.md' || /^\.(?:gitignore|gitattributes)$/.test(file)) return 'engineering-instructions-retained'
  if (/^README\.(?:en|fr|de|it|es)\.md$/.test(file) || isNativeReferenceEdition(file)) return 'generated-language-document'
  if (/^README\.(?:ja|ko|pt)\.md$/.test(file)
    || /^website-docs\/(?:en|fr|de|it|es)\//.test(file)
    || /(?:^|\/)locales\/(?:en|fr|de|it|es)(?:\/|\.(?:md|html|txt|fountain|fdx)$)/.test(file)) return 'existing-foreign-document-retained'
  if (file.startsWith('src/i18n/') && file.endsWith('.json')
    || /^(?:public\/workshop|website-docs\/public\/downloads\/workshop)\/(?:zh-CN|en|fr|de|it|es)\/(?:storyforge-plugin-author\.zip|developer-prompt\.txt|developer-kit\.json)(?:!\/.*)?$/.test(file)
    || /^(?:public\/workshop|website-docs\/public\/downloads\/workshop)\/storyforge-plugin-author\.zip!\/storyforge-plugin-author\/guides\/(?:en|fr|de|it|es)\//.test(file)
    || file === 'src/components/extensions/developer-prompt.generated.txt'
    || hostCatalogs.has(file)
    || file === 'scripts/desktop/locales.json' || file === 'android/app/src/main/assets/storyforge-native-locales.json'
    || /^website-docs\/\.vitepress\/i18n\/(?:zh-CN|en|fr|de|it|es)\.json$/.test(file)) return 'registered-language-resource'
  if (status === 'archive-indexed') return 'archive-indexed-requires-binding-review'
  if (status !== 'text-scanned') return /\.(?:woff2?|ttf|otf|ico|icns)$/i.test(file) ? 'font-or-icon-review' : 'binary-archive-or-media-review'
  if (sourceMap.test(file) || /^website-docs\/\.vitepress\/i18n-(?:source-manifest|legacy-anchors)\.json$/.test(file)) return 'generated-or-lock-retained'
  return 'project-source'
}

/** Source text is collected without evaluating an application module or rewriting a value.
 * @param {string} file @param {string} source
 * @param {{includeEnglish?: boolean; bilingualHelpers?: readonly string[]}} [options] */
export function collectCodeText(file, source, { includeEnglish = false, bilingualHelpers = [] } = {}) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  /** @type {CodeOccurrence[]} */
  const records = []
  /** @type {RetainedCodeSpan[]} */
  const retained = []
  /** @type {[number, number][]} */
  const literalRanges = []
  const comments = new Set()
  const jsx = jsxValues(tree), groupedText = new WeakSet()
  const localBilingualHelpers = bilingualHelperNames(tree)
  const bilingual = new Set([...bilingualHelpers, ...localBilingualHelpers])
  const roles = createSourceCodeRoles(tree)
  const bindings = [...collectProjectCopyBindings(tree), ...collectNativeProjectCopyBindings(tree)]
  const bindingKeys = new Set(bindings.map(binding => binding.keyStart + ':' + binding.keyEnd))
  const legacyDiagnostics = new Map(bindings.filter(binding => ['project-copy-error', 'project-copy-value', 'project-copy-format'].includes(binding.kind))
    .map(binding => [binding.legacyStart + ':' + binding.legacyEnd, binding]))
  const englishRoles = ['markdown-parser-rule-identity', 'font-family-identity', 'local-matching-rule',
    'step-identity-value', 'project-field-selector-identity', 'mcp-action-state-identity', 'world-contract-error-code-identity']
  /** @param {ts.JsxText} node */
  const jsxText = node => jsx.get(node) ?? jsxWhitespace(node.text)
  /** @param {ts.Node} node @param {string} kind @param {Partial<RetainedCodeSpan>} [extra] */
  function retain(node, kind, extra = {}) {
    if (findHan(node.getText(tree)).length || includeEnglish && englishRoles.includes(kind)) {
      retained.push({ start: node.getStart(tree), end: node.end, kind, ...extra })
    }
  }
  /** @param {ts.Node} node @param {string} text @param {string} kind @param {string[]} [params]
   * @param {Partial<CodeOccurrence>} [extra] */
  function add(node, text, kind, params = [], extra = {}) {
    const existingLocale = inlineLocaleMessage(node, tree)
    if (existingLocale?.retain) {
      retained.push({ start: node.getStart(tree), end: node.end, kind: existingLocale.retain, contentLanguage: existingLocale.contentLanguage })
      return false
    }
    const purpose = literalPurpose(node, tree, roles)
    const chinese = han.test(text)
    if (purpose.purpose === undefined) { retain(node, purpose.retain); return false }
    if (!chinese && (!includeEnglish || !projectEnglish(text, purpose, kind))) return false
    const start = node.getStart(tree), end = node.end
    const line = tree.getLineAndCharacterOfPosition(start).line + 1
    records.push({ start, end, line, kind, text, params, binding: 'requires-review',
      ...(!chinese ? { sourceLanguage: 'en' } : {}), ...purpose, ...existingLocale, ...extra })
    return true
  }
  /** @param {ts.JsxElement | ts.JsxFragment} node */
  function jsxMessages(node) {
    const children = node.children
    if (!children) return
    /** @type {ts.JsxChild[][]} */
    const groups = []
    /** @type {ts.JsxChild[]} */
    let group = []
    for (const child of children) {
      const tag = ts.isJsxElement(child) ? child.openingElement.tagName : ts.isJsxSelfClosingElement(child) ? child.tagName : undefined
      const inline = ts.isJsxText(child) || ts.isJsxExpression(child) || ts.isJsxFragment(child)
        || tag && (inlineTags.has(tag.getText(tree)) || /^[A-Z]/.test(tag.getText(tree)))
      if (inline) group.push(child)
      else { groups.push(group); group = [] }
    }
    groups.push(group)
    for (const group of groups) {
      const parts = group.flatMap(/** @returns {MessagePart[]} */ child => ts.isJsxText(child) ? [{ text: jsxText(child) }]
        : ts.isJsxExpression(child) ? child.expression ? [{ expression: child.expression }] : [] : [{ expression: child }])
      if (!parts.some(part => part.expression) || !parts.some(part => part.text && (han.test(part.text)
        || includeEnglish && projectEnglish(part.text, { purpose: 'ui-text' }, 'jsx-text')))) continue
      const frame = messageFrame(parts, tree)
      if (add(node, frame.text, 'jsx-message', frame.params, { encodedText: frame.encodedText,
        start: group[0].pos, end: group[group.length - 1].end, line: tree.getLineAndCharacterOfPosition(group[0].pos).line + 1,
        purpose: 'ui-complete-message', binding: 'requires-react-node-message',
        sourceAction: 'replace-child-range-preserving-slots', paramKinds: frame.params.map(() => 'react-node'), paramLocations: frame.paramLocations })) {
        for (const child of group) if (ts.isJsxText(child)) groupedText.add(child)
      }
    }
  }
  /** @param {ts.Node} node */
  function visit(node) {
    if (bindingKeys.has(node.getStart(tree) + ':' + node.end)) {
      retained.push({ start: node.getStart(tree), end: node.end, kind: 'project-copy-key-identity' })
      literalRanges.push([node.getStart(tree), node.end])
      return
    }
    const diagnostic = legacyDiagnostics.get(node.getStart(tree) + ':' + node.end)
    if (diagnostic) {
      const frame = messageFrame(messageParts(node), tree)
      diagnostic.legacySource = frame.encodedText
      diagnostic.legacyText = frame.text
      retained.push({ start: node.getStart(tree), end: node.end,
        kind: diagnostic.kind === 'project-copy-error' ? 'legacy-diagnostic-original' : 'fixed-message-original', lookupKey: diagnostic.key })
      literalRanges.push([node.getStart(tree), node.end])
      return
    }
    if (ts.isStringLiteralLike(node) && /^\/source_[a-f0-9]{24}$/.test(node.text)) {
      // A declarative translation address is a machine identity, not another
      // English sentence to translate. This does not claim a bound consumer;
      // imported readers and host-specific projections validate its actual use.
      retained.push({ start: node.getStart(tree), end: node.end, kind: 'translation-key-reference', lookupKey: node.text })
      literalRanges.push([node.getStart(tree), node.end])
      return
    }
    if (ts.isStringLiteralLike(node) && /^#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(node.text)
      && ts.isPropertyAssignment(node.parent) && node.parent.name.getText(tree).replace(/^["']|["']$/g, '') === 'content') {
      const object = node.parent.parent, tuple = object.parent
      if (ts.isObjectLiteralExpression(object) && ts.isArrayLiteralExpression(tuple) && tuple.elements[1] === object
        && ts.isStringLiteralLike(tuple.elements[0]) && tuple.elements[0].text === 'meta'
        && object.properties.some(p => ts.isPropertyAssignment(p) && p.name.getText(tree).replace(/^["']|["']$/g, '') === 'name'
          && ts.isStringLiteralLike(p.initializer) && p.initializer.text === 'theme-color')) {
        retained.push({ start: node.getStart(tree), end: node.end, kind: 'html-theme-color-control' })
        literalRanges.push([node.getStart(tree), node.end])
        return
      }
    }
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
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && bilingual.has(node.expression.text)
      && node.arguments.length === 2 && node.arguments.every(hasTextOperand)) {
      const sourceParts = messageParts(node.arguments[0]), translatedParts = messageParts(node.arguments[1])
      const original = messageFrame(sourceParts, tree), english = messageFrame(translatedParts, tree)
      if (han.test(original.text) && JSON.stringify(original.params) === JSON.stringify(english.params)) {
        for (const part of [...sourceParts, ...translatedParts]) if (part.literal) literalRanges.push([part.literal.getStart(tree), part.literal.end])
        add(node, original.text, 'bilingual-call', original.params, { encodedText: original.encodedText,
          sourceTranslations: { en: english.encodedText }, sourceTranslationTexts: { en: english.text },
          purpose: 'project-existing-bilingual-message', binding: 'requires-bilingual-call-integration',
          sourceAction: 'replace-bilingual-project-lookup', paramLocations: original.paramLocations })
        for (const part of sourceParts) if (part.expression) visit(part.expression)
        return
      }
    }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) jsxMessages(node)
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken && hasTextOperand(node)) {
      const parts = messageParts(node), frame = messageFrame(parts, tree)
      for (const part of parts) if (part.literal) literalRanges.push([part.literal.getStart(tree), part.literal.end])
      const purpose = literalPurpose(node, tree, roles)
      if (findHan(node.getText(tree)).length && purpose.retain) {
        retain(node, purpose.retain, purpose.retain === 'matching-rule' ? { params: frame.params, paramLocations: frame.paramLocations } : {}); return
      }
      if (add(node, frame.text, 'concatenation', frame.params, { encodedText: frame.encodedText, paramLocations: frame.paramLocations })) {
        for (const part of parts) if (part.expression) visit(part.expression)
        return
      }
    }
    if (ts.isTemplateExpression(node)) {
      for (const literal of [node.head, ...node.templateSpans.map(span => span.literal)]) literalRanges.push([literal.getStart(tree), literal.end])
      const frame = messageFrame(messageParts(node), tree)
      const purpose = literalPurpose(node, tree, roles)
      if (findHan(node.getText(tree)).length && purpose.retain) {
        retain(node, purpose.retain, purpose.retain === 'matching-rule' ? { params: frame.params, paramLocations: frame.paramLocations } : {}); return
      }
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
      if (p && ('name' in p && p.name === node || ts.isComputedPropertyName(p) || ts.isElementAccessExpression(p) && p.argumentExpression === node)) {
        retain(node, 'property-or-lookup-identity'); return
      }
      if (p && (ts.isNewExpression(p) || ts.isCallExpression(p)) && p.expression.getText(tree) === 'RegExp') {
        retain(node, 'matching-rule'); return
      }
      add(node, jsx.get(node) ?? node.text, ts.isJsxAttribute(p) ? 'jsx-attribute' : 'string')
      return
    }
    if (ts.isJsxText(node)) {
      if (!groupedText.has(node)) add(node, jsxText(node).trim(), 'jsx-text', [],
        ts.isJsxElement(node.parent) && node.parent.openingElement.tagName.getText(tree) === 'option'
          ? { optionValue: jsxText(node).replace(/[\t\n\f\r ]+/g, ' ').trim() } : {})
      return
    }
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
  const diagnostics = 'parseDiagnostics' in tree ? tree.parseDiagnostics : undefined
  if (!Array.isArray(diagnostics)) throw new Error('The parser did not provide source diagnostics')
  return { records, retained, bindings, parseErrors: diagnostics.length, bilingualHelpers: localBilingualHelpers }
}

/** @param {string} source */
function cssText(source, { includeEnglish = false } = {}) {
  /** @type {SourceDiscovery[]} */
  const records = []
  /** @type {SourceSpan[]} */
  const retained = []
  let tree
  try { tree = postcss.parse(source) } catch { return { records, retained, parseErrors: 1 } }
  /** @param {import('postcss').Node} node @param {string} kind */
  const token = (node, kind) => {
    const start = node.source?.start, end = node.source?.end
    if (start?.offset === undefined || end?.offset === undefined) throw Error('I18N_CSS_SOURCE_POSITION_INVALID')
    return { start: start.offset, end: end.offset + 1, kind }
  }
  tree.walkComments(node => { if (findHan(node.text).length) retained.push(token(node, 'engineering-comment')) })
  tree.walkRules(node => { if (findHan(node.selector).length) {
    const {start} = token(node, 'selector-requires-locale-review')
    retained.push({ start, end: start + node.selector.length, kind: 'selector-requires-locale-review' })
  } })
  tree.walkDecls(node => {
    const chinese = findHan(node.value).length > 0
    if (!chinese && !includeEnglish) return
    if (node.prop !== 'content') { if (chinese) retained.push(token(node, 'style-value-requires-locale-review')); return }
    const quoted = node.value.match(/^(["'])([\s\S]*)\1$/)
    const text = quoted ? quoted[2] : node.value
    if (!chinese && (!quoted || !projectEnglish(text, { purpose: 'ui-text' }, 'jsx-text'))) return
    records.push({ ...token(node, 'css-content'), line: node.source?.start?.line, text,
      ...(!chinese ? { sourceLanguage: 'en' } : {}),
      params: [], binding: 'requires-syntax-review' })
  })
  return { records, retained, parseErrors: 0 }
}

/** @param {readonly unknown[]} parts */
function isWorkflowDispatchOption(parts) {
  return parts.length === 5 && parts[0] === 'on' && parts[1] === 'workflow_dispatch'
    && parts[2] === 'inputs' && parts[4] === 'options'
}

/** @param {string} source */
function yamlText(source, { includeEnglish = false, file = '' } = {}) {
  const doc = parseDocument(source)
  const workflow = /^\.github\/workflows\/[^/]+\.ya?ml$/.test(file)
  /** @type {(SourceDiscovery & {context: unknown})[]} */
  const records = []
  /** @type {SourceSpan[]} */
  const retained = []
  /** @type {[number, number][]} */
  const scalarRanges = []
  /** @param {unknown} node @param {boolean} [key] @param {unknown} [field] @param {unknown[]} [parts] */
  function visit(node, key = false, field = '', parts = []) {
    if (isMap(node)) for (const pair of node.items) {
      const name = isScalar(pair.key) ? pair.key.value : undefined
      visit(pair.key, true)
      visit(pair.value, false, name, [...parts, name])
    }
    else if (isSeq(node)) for (const child of node.items) visit(child, false, field, parts)
    else if (isScalar(node) && node.range) {
      const [start, end] = node.range
      scalarRanges.push([start, end])
      if (typeof node.value !== 'string') return
      if (!key && workflow && parts.length === 3 && parts[0] === 'jobs' && parts[2] === 'name') {
        retained.push({ start, end, kind: 'workflow-job-name-identity' }); return
      }
      if (!key && workflow && isWorkflowDispatchOption(parts) && doc.getIn([...parts.slice(0, -1), 'type']) === 'choice') {
        retained.push({ start, end, kind: 'workflow-dispatch-option-identity' }); return
      }
      const chinese = han.test(node.value)
      if (!chinese && (!includeEnglish || typeof field !== 'string' || !['name', 'title', 'description', 'label', 'placeholder', 'message', 'about', 'options'].includes(field)
        || !projectEnglish(node.value, { purpose: 'project-fixed-metadata', context: 'label' }, 'yaml-value'))) return
      if (key || typeof field === 'string' && identityProperties.has(field)) retained.push({ start, end, kind: 'yaml-field-identity' })
      else records.push({ start, end, line: source.slice(0, start).split('\n').length, kind: 'yaml-value',
        text: node.value, params: [], purpose: 'yaml-project-message', context: field,
        ...(!chinese ? { sourceLanguage: 'en' } : {}), binding: 'requires-owner-review' })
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

/** @param {ContainerRecord} row */
function containerEnglish(row) {
  const purpose = ['error-message', 'diagnostic-message', 'cli-help-message'].includes(row.purpose ?? '')
    ? { purpose: 'validation-or-error-message' }
    : row.purpose === 'human-message-field' ? { purpose: 'project-fixed-metadata', context: 'label' } : { purpose: row.purpose ?? '' }
  return projectEnglish(row.text, purpose, row.purpose === 'markup-human-text' ? 'jsx-text' : row.kind)
}

/** @param {string} source */
function pythonText(source, { includeEnglish = false } = {}) {
  /** @type {ContainerScan} */
  const result = JSON.parse(execFileSync('python3', [containerReader, '--python'], {
    input: JSON.stringify({ source }), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  }))
  result.records = result.records.filter(row => han.test(row.text) || includeEnglish && containerEnglish(row))
    .map(row => ({ ...row, ...(!han.test(row.text) ? { sourceLanguage: 'en' } : {}) }))
  result.retained = result.retained.filter(row => findHan(source.slice(row.start, row.end)).length || includeEnglish && /\p{Letter}/u.test(source.slice(row.start, row.end)))
  return result
}

/** @param {string} file @param {string} source @param {Parameters<typeof collectCodeText>[2]} options */
function expressionText(file, source, options) {
  // A Vue object expression is not a JavaScript statement block. Wrapping as
  // an expression disambiguates it, then offsets are restored to the source.
  const wrapped = collectCodeText(file, '(' + source + ')', options)
  if (wrapped.parseErrors) return collectCodeText(file, source, options)
  /** @template {SourceSpan & {paramLocations?: SourceSpan[]}} T
   * @param {T} row @returns {T} */
  const shift = row => ({ ...row, start: row.start - 1, end: row.end - 1,
    ...(row.paramLocations ? { paramLocations: row.paramLocations.map(shift) } : {}) })
  return { ...wrapped, records: wrapped.records.map(shift), retained: wrapped.retained.map(shift) }
}

/** @param {string} file @param {string} source */
function markupText(file, source, { includeEnglish = false } = {}) {
  /** @type {ContainerScan & {segments?: MarkupSegment[]}} */
  const result = JSON.parse(execFileSync('python3', [containerReader, '--markup'], {
    input: JSON.stringify({ source }), encoding: 'utf8', maxBuffer: 32 * 1024 * 1024,
  }))
  const retainedAttribute = /^(?:language-control|markup-structural|resource-identity|style-or-geometry)/
  result.records = result.records.filter(row => {
    if (row.contentLanguage && !['zh-CN', 'en'].includes(row.contentLanguage) || row.translate === 'no') {
      result.retained.push({ ...row, kind: 'explicit-source-language-retained', binding: 'requires-existing-language-association' })
      return false
    }
    if (row.attribute && row.attributePurpose && retainedAttribute.test(row.attributePurpose)) {
      result.retained.push({ ...row, kind: row.attributePurpose }); return false
    }
    if (row.tag === 'item' && row.tagPath?.includes('style')) {
      result.retained.push({ ...row, kind: 'native-style-identity' }); return false
    }
    return han.test(row.text) || includeEnglish && (row.attribute
      ? ['human-facing-attribute', 'document-metadata-message'].includes(row.attributePurpose ?? '') && projectEnglish(row.text, { purpose: 'ui-attribute', context: 'title' }, row.kind)
      : containerEnglish(row))
  }).map(row => ({ ...row, ...(!han.test(row.text) ? { sourceLanguage: 'en' } : {}) }))
  result.retained = result.retained.filter(row => row.kind === 'explicit-source-language-retained' || findHan(source.slice(row.start, row.end)).length)
  /** @type {string[]} */
  const helpers = []
  // Vue setup declarations apply to template expressions even if the template
  // precedes the script in the file. No project source is evaluated here.
  if (!Array.isArray(result.segments)) throw Error('Invalid markup segment inventory')
  const segments = [...result.segments].sort((a, b) => Number(b.kind === 'script') - Number(a.kind === 'script'))
  const scriptTypescript = segments.some(segment => segment.kind === 'script' && /^(?:ts|typescript)$/.test(segment.lang ?? ''))
  for (const segment of segments) {
    if (segment.contentLanguage && !['zh-CN', 'en'].includes(segment.contentLanguage)) {
      result.retained.push({ start: segment.start, end: segment.end, kind: 'explicit-source-language-retained', contentLanguage: segment.contentLanguage }); continue
    }
    if (!includeEnglish && !findHan(segment.text).length) continue
    /** @type {MarkupSectionScan} */
    const parsed = segment.kind === 'json-script' ? jsonText(file + '.json', segment.text, { includeEnglish })
      : segment.kind === 'style' ? cssText(segment.text, { includeEnglish })
        : (segment.kind === 'vue-expression' ? expressionText : collectCodeText)(file + (/^(?:ts|typescript)$/.test(segment.lang ?? '') || segment.kind === 'vue-expression' && scriptTypescript ? '.ts' : '.js'), segment.text, { includeEnglish, bilingualHelpers: helpers })
    if (segment.kind === 'script') helpers.push(...(parsed.bilingualHelpers ?? []))
    result.parseErrors += parsed.parseErrors
    const lineOffset = source.slice(0, segment.start).split('\n').length - 1
    /** @template {SourcePosition} T @param {T} row */
    const relocate = row => ({ ...row,
      ...(row.start !== undefined && row.end !== undefined && !segment.encoded ? { start: segment.start + row.start, end: segment.start + row.end }
        : { start: segment.start, end: segment.end }),
      ...(segment.encoded && row.start !== undefined ? { decodedRange: [row.start, row.end] } : {}),
      ...(row.paramLocations ? { paramLocations: row.paramLocations.map(parameter => ({ ...parameter,
        start: segment.encoded ? segment.start : segment.start + parameter.start,
        end: segment.encoded ? segment.end : segment.start + parameter.end,
        ...(segment.encoded ? { decodedRange: [parameter.start, parameter.end], binding: 'requires-entity-parameter-mapping' } : {}),
      })) } : {}),
      ...(row.line ? { line: lineOffset + row.line } : {}), segment: segment.kind })
    for (const row of parsed.records) result.records.push(relocate(row))
    for (const row of parsed.retained ?? []) result.retained.push(relocate(row))
  }
  delete result.segments
  return result
}

/** @param {string} file @param {string} source */
function jsonText(file, source, { includeEnglish = false } = {}) {
  /** @type {unknown} */
  let value
  try { value = JSON.parse(source) } catch { return { records: [], parseErrors: 1 } }
  /** @type {(SourceDiscovery & {pointer: string; context: string})[]} */
  const records = []
  /** @type {{pointer: string; kind: string; contentLanguage?: string; textHash?: string}[]} */
  const retained = []
  const schema = value && typeof value === 'object' && 'schema' in value ? value.schema : undefined
  const locales = new Set(['zh-CN', 'zh', 'en', 'fr', 'de', 'it', 'es'])
  /** @type {Record<string, string>} */
  const patchProfiles = {
    'scripts/ttrpg-local-tts/native-voice-eval-profile.json': 'storyforge.ttrpg-native-voice-fixture-eval',
    'scripts/ttrpg-local-tts/qwen-native-eval-profile.json': 'storyforge.ttrpg-qwen-native-fixture-eval',
    'scripts/ttrpg-local-tts/qwen-native-eval-profile-v1.json': 'storyforge.ttrpg-qwen-native-fixture-eval',
  }
  const patchProfileSchema = patchProfiles[file]
  /** @param {unknown} item @param {string} pointer @param {string} [field] @param {string} [contentLanguage]
   * @param {Record<string, unknown>} [originalTranslations] */
  function visit(item, pointer, field = '', contentLanguage, originalTranslations = {}) {
    if (typeof item === 'string' && file === 'scripts/ttrpg-local-tts/runtime-profile.json'
      && schema === 'storyforge.ttrpg-local-tts-runtime-profile' && /^\/pythonPackages\/\d+\/licenseMetadata$/.test(pointer)) {
      retained.push({ pointer, kind: 'package-license-metadata-identity', textHash: sha(item) }); return
    }
    if (typeof item === 'string' && patchProfileSchema && schema === patchProfileSchema
      && /^\/patches\/\d+\/edits\/\d+\/(?:old|new)$/.test(pointer)) {
      retained.push({ pointer, kind: 'engineering-source-patch-witness', textHash: sha(item) }); return
    }
    if (file === 'src/lib/agent/ai-entry-registry.json' && typeof item === 'string' && field === 'reason') {
      retained.push({ pointer, kind: 'engineering-entry-annotation' }); return
    }
    if (typeof item === 'string' && /(?:^|\/)package\.json$/.test(file)
      && (pointer === '/name' || pointer.startsWith('/scripts/'))) {
      retained.push({ pointer, kind: 'package-command-or-identity' }); return
    }
    if (contentLanguage && contentLanguage !== 'zh-CN' && contentLanguage !== 'en') {
      retained.push({ pointer, kind: 'existing-inline-language-resource', contentLanguage }); return
    }
    if (typeof item === 'string' && (han.test(item) || includeEnglish && projectEnglish(item, { purpose: 'project-fixed-metadata', context: field }, 'json-value'))) {
      if (identityProperties.has(field)) { retained.push({ pointer, kind: 'json-identity-value' }); return }
      const translations = Object.entries(originalTranslations).flatMap(([locale,text]) =>
        typeof text === 'string' ? [/** @type {[string, string]} */ ([locale,text])] : [])
      records.push({ pointer, line: null, kind: 'json-value', text: item, params: [],
        ...(han.test(item) && translations.length ? {
          sourceTranslations: Object.fromEntries(translations.map(([locale,text]) => [locale,escape(text)])),
          sourceTranslationTexts: Object.fromEntries(translations),
        } : {}),
        ...(!han.test(item) ? { sourceLanguage: 'en' } : {}), context: field, binding: 'requires-owner-review' })
    } else if (typeof item === 'string' && findHan(item).length) {
      retained.push({ pointer, kind: 'encoded-json-value-requires-locale-review' })
    } else if (Array.isArray(item)) item.forEach((child, i) => visit(child, pointer + '/' + i, field, contentLanguage,
      Object.fromEntries(Object.entries(originalTranslations).map(([locale,value]) => [locale, value == null ? undefined : Reflect.get(Object(value),i)]))))
    else if (item && typeof item === 'object') for (const [key, child] of Object.entries(item)) {
      const next = pointer + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1')
      if (findHan(key).length) retained.push({ pointer: next, kind: 'json-identity-or-field-key' })
      const languageTable = Object.keys(item).filter(key => locales.has(key)).length >= 2
      const locale = languageTable && locales.has(key) ? key === 'zh' ? 'zh-CN' : key : contentLanguage
      // In a bilingual inline table, the English counterpart belongs to the
      // same source row; it is not a second original needing retranslation.
      if (languageTable && key === 'en' && ('zh' in item || 'zh-CN' in item)) {
        retained.push({ pointer: next, kind: 'existing-inline-language-resource', contentLanguage: 'en' }); continue
      }
      visit(child, next, key, locale, languageTable && locale === 'zh-CN'
        ? Object.fromEntries(Object.entries(item).filter(([language]) => locales.has(language) && !['zh', 'zh-CN'].includes(language)))
        : Object.fromEntries(Object.entries(originalTranslations).map(([language,value]) => [language, value == null ? undefined : Reflect.get(Object(value),key)])))
    }
  }
  visit(value, '')
  return { records, retained, parseErrors: 0 }
}

/** @param {string} source */
function* paragraphBlocks(source, start = 0, end = source.length) {
  let cursor = start
  for (const block of source.slice(start, end).split(/(\r?\n\s*\r?\n)/)) {
    yield { start: cursor, end: cursor + block.length }; cursor += block.length
  }
}

// The repository's Markdown uses backtick fences. Keep each complete fence as
// one source span, including internal blank lines; this is not a Markdown parser.
/** @param {string} source */
function* markdownBlocks(source) {
  let cursor = 0, fence
  for (const match of source.matchAll(/[^\n]*(?:\n|$)/g)) {
    if (!match[0]) continue
    const line = match[0].replace(/\r?\n$/, '')
    if (!fence) {
      const opening = line.match(/^ {0,3}(`{3,})([^`]*)$/)
      if (opening) {
        yield* paragraphBlocks(source, cursor, match.index)
        fence = { start: match.index, length: opening[1].length }
      }
    } else {
      const closing = line.match(/^ {0,3}(`{3,})[ \t]*$/)
      if (closing && closing[1].length >= fence.length) {
        cursor = match.index + line.length
        yield { start: fence.start, end: cursor }; fence = undefined
      }
    }
  }
  if (fence) { yield { start: fence.start, end: source.length }; cursor = source.length }
  yield* paragraphBlocks(source, cursor)
}

/** This generated manual quotes registry identities. Keep those exact while
 * collecting independent captions and budget explanations as whole cells.
 * @param {string} file @param {string} source @param {number} start @param {number} end */
function generatedRegistryTableCells(file, source, start, end) {
  if (file !== 'docs/AI-FUNCTIONS-MANUAL.generated.md') return undefined
  const block = source.slice(start, end), lines = block.split('\n')
  const profiles = new Map([
    ['| key | 标签 | 作用域 | 层级 | 预算(token) |', { columns: 5, textColumns: [1, 4], registry: 'CONTEXT_SOURCES' }],
    ['| entryId | Skill | category | 边界 | 候选 | 采纳目标 | 调用方 |', { columns: 7, textColumns: [5], registry: 'FormalAIEntryBindingV1' }],
  ])
  const profile = profiles.get(lines[0])
  if (!profile || !/^\|(?:-+\|)+$/.test(lines[1] ?? '') || block.includes('\\|')) return undefined
  const rows = lines.slice(2).map(/** @param {string} line */ line => [...line.matchAll(/\|([^|]*)/g)].filter(match => match.index !== line.length - 1))
  if (rows.some(row => row.length !== profile.columns || row.some(/** @param {string[]} cell @param {number} i */ (cell, i) => !profile.textColumns.includes(i) && han.test(cell[1])))) return undefined
  const firstLine = source.slice(0, start).split('\n').length
  const records = [{ start, end: start + lines[0].length, line: firstLine, kind: 'text-block', text: lines[0], params: [],
    purpose: 'project-fixed-metadata', context: profile.registry + '.header', binding: 'requires-owner-review' }]
  const retained = []; let offset = lines[0].length + lines[1].length + 2
  for (const [rowIndex, row] of rows.entries()) {
    for (const [column, cell] of row.entries()) {
      const value = cell[1].trim(), at = start + offset + cell.index + 1 + cell[1].indexOf(value)
      const location = { start: at, end: at + value.length, line: firstLine + rowIndex + 2 }
      if (profile.textColumns.includes(column) && value && (han.test(value) || column === 1 && profile.registry === 'CONTEXT_SOURCES')) {
        records.push({ ...location, kind: 'text-block', text: value, params: [], purpose: 'project-fixed-metadata',
          context: profile.registry + '.column.' + column, ...(!han.test(value) ? { sourceLanguage: 'en' } : {}), binding: 'requires-owner-review' })
      } else if (value) retained.push({ ...location, kind: 'generated-registry-table-identity' })
    }
    offset += lines[rowIndex + 2].length + 1
  }
  return { records, retained }
}

// Exact terminal examples in the original guide and its packaged copies.
const developerKitShellGuides = new Set([
  'website-docs/workshop/develop.md',
  'public/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/guides/develop.md',
  'website-docs/public/downloads/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/guides/develop.md',
])
const developerKitShellFences = new Set([
  'a1beebe8f1f33088d649497680a1b1cbc21124d62faebf6beb3a1562e0e4b1e7', // Clone and install.
  'ef9e07cdf27f999726bf18e2dfa76043adf67bb5b0f40f68d5af9712eab1971f', // Create the example.
  'cfffb5ab0583e372adff1227ea23644cfc2ac036dd623998202852d6786516c6', // Check and package.
])

/** @param {string} file @param {string} source */
function plainText(file, source, { includeEnglish = false } = {}) {
  if (file.endsWith('.md') || file.endsWith('.fountain') || file.endsWith('.fdx') || file.endsWith('.txt')) {
    // Complete paragraphs retain links, examples and prose context; no sentence fragments.
    const records = [], retained = [], blocks = file.endsWith('.md') ? markdownBlocks(source) : paragraphBlocks(source)
    for (const { start, end } of blocks) {
      const block = source.slice(start, end)
      if (developerKitShellGuides.has(file) && developerKitShellFences.has(sha(block.trim()))) {
        retained.push({ start, end, kind: 'developer-kit-shell-example-identity' })
        continue
      }
      const registryCells = generatedRegistryTableCells(file, source, start, end)
      if (registryCells) { records.push(...registryCells.records); retained.push(...registryCells.retained); continue }
      const anchor = file.endsWith('.md') && block.trim().match(/^<(span|a)\s+(id|name)\s*=\s*(["'])[^"'\r\n]*\3\s*>\s*<\/\1\s*>$/i)
      if (anchor && (anchor[1].toLowerCase() === 'a' || anchor[2].toLowerCase() === 'id')) {
        retained.push({ start, end, kind: 'html-anchor-identity' }); continue
      }
      if (han.test(block) || includeEnglish && projectEnglish(block, { purpose: 'document-paragraph' }, 'text-block')) records.push({ start, end,
        line: source.slice(0, start).split('\n').length, kind: 'text-block', text: block, params: [],
        ...(!han.test(block) ? { sourceLanguage: 'en' } : {}), binding: 'requires-owner-review' })
    }
    return { records, retained, parseErrors: 0 }
  }
  if (file.endsWith('.desktop')) {
    const records = [], retained = [], bindings = []; let offset = 0
    for (const [index, line] of source.split('\n').entries()) {
      const match = line.match(/^([^#;=]+)=([\s\S]*)$/)
      const field = match?.[1].match(/^(Name|Comment)(?:\[(zh_CN|en|fr|de|it|es)\])?$/)
      if (file === 'scripts/distribution/arch/storyforge.desktop' && match && field && (field[1] === 'Name' || field[1] === 'Comment')) {
        const locale = field[2] === 'zh_CN' ? 'zh-CN' : field[2] ?? 'en'
        bindings.push({ start: offset + match[1].length + 1, end: offset + line.length, line: index + 1,
          key: DESKTOP_ENTRY_SOURCE_KEYS[field[1]], parameterNames: [], kind: 'native-desktop-projection', binding: 'bound-table-lookup',
          projectedLocale: locale, projectedText: match[2] })
        offset += line.length + 1
        continue
      }
      if (findHan(line).length || includeEnglish && match && projectEnglish(match[2], { purpose: 'ui-text' }, 'jsx-text')) {
        const locale = match?.[1].match(/\[([\w@-]+)\]$/)?.[1].replace('_', '-')
        if (locale && !/^zh(?:-|$)|^en(?:-|$)/i.test(locale)) {
          retained.push({ start: offset, end: offset + line.length, kind: 'explicit-source-language-retained', contentLanguage: locale })
        } else if (match && /^(?:Name|GenericName|Comment|Keywords)(?:\[[\w@-]+\])?$/.test(match[1]) && (han.test(match[2]) || includeEnglish && projectEnglish(match[2], { purpose: 'ui-text' }, 'jsx-text'))) {
          records.push({ start: offset + match[1].length + 1, end: offset + line.length, line: index + 1,
            pointer: '/' + match[1], kind: 'desktop-localized-value', text: match[2], params: [],
            ...(!han.test(match[2]) ? { sourceLanguage: 'en' } : {}),
            sourceAction: /\[/.test(match[1]) ? 'retain-explicit-locale-value' : 'localize-default-value', binding: 'requires-native-projection' })
        } else retained.push({ start: offset, end: offset + line.length, kind: /^\s*[#;]/.test(line) ? 'engineering-comment' : 'desktop-identity-requires-locale-review' })
      }
      offset += line.length + 1
    }
    return { records, retained, bindings, parseErrors: 0 }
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

/** @param {TranslationRow} row */
function messageText(row, locale = 'zh-CN') {
  /** @type {string[]} */
  const values = []
  /** @param {unknown} value */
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
  visit(row[LOCALES.indexOf(locale) + 2]); return [...new Set(values)]
}

const promptDocument = /^website-docs\/prompts\/(?:[\w-]+\/)*[\w.-]+\.md$/
const promptTemplateFields = ['systemPrompt', 'userPromptTemplate']

/** @param {string} text @param {string} value */
function literalCount(text, value) { return text.split(value).length - 1 }

/** @param {unknown} source @param {unknown} value @returns {boolean} */
function completePromptValue(source, value) {
  if (typeof source === 'string') return typeof value === 'string' && (!source.trim() || Boolean(value.trim()))
  if (Array.isArray(source)) return Array.isArray(value) && source.length === value.length
    && source.every((item, index) => completePromptValue(item, value[index]))
  if (source && typeof source === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(source).length === Object.keys(value).length
    && Object.keys(source).every(key => Object.hasOwn(value, key) && completePromptValue(Reflect.get(source,key), Reflect.get(value,key)))
  return source === value
}

/** @param {string} template */
function promptVariablePairs(template) {
  return [...template.matchAll(/<([^<>/{}="'\r\n]+)>(\s*)\{\{([A-Za-z_]\w*)\}\}(\s*)<\/\1>/gu)]
    .filter(match => match[1] === match[1].trim() && /^[\p{L}_][\p{L}\p{N}_ .:-]*$/u.test(match[1]))
    .map(match => ({ full: match[0], opening: '<' + match[1] + '>', closing: '</' + match[1] + '>',
      variable: match[3], slot: '{{' + match[3] + '}}' }))
}

/** @param {SourceTable} table */
function registeredPromptPairs(table) {
  /** @type {PromptPairCandidate[]} */
  const candidates = []
  for (const row of table.rows) {
    if (row[0] !== 'prompts' || !row[2] || typeof row[2] !== 'object' || Array.isArray(row[2])) continue
    for (const field of promptTemplateFields) {
      const source = Reflect.get(row[2],field)
      if (typeof source !== 'string') continue
      for (const pair of promptVariablePairs(source)) {
        // Incomplete or invalid alternatives still participate in ambiguity
        // detection; another ready row must not silently win over them.
        const ready = row.length === 8 && row.slice(2).every(/** @param {unknown} value */ value => {
          if (!value || typeof value !== 'object' || Array.isArray(value) || !completePromptValue(row[2], value)) return false
          const template = Reflect.get(value,field), variables = Reflect.get(value,'variables')
          if (typeof template !== 'string' || !template.trim() || !Array.isArray(variables)
            || variables.filter(variable => variable === pair.variable).length !== 1
            || literalCount(template, pair.slot) !== 1) return false
          const target = promptVariablePairs(template).filter(target => target.variable === pair.variable)
          return target.length === 1 && literalCount(template, target[0].opening) === 1
            && literalCount(template, target[0].closing) === 1
        })
        candidates.push({ reference: [row[0], row[1]], field, pair, ready })
      }
    }
  }
  return candidates
}

/** @param {string} raw */
function documentFragment(raw) {
  const match = raw.match(/^(\s*(?:\d+\.[ \t]+)?)(\S[\s\S]*?)(\s*)$/)
  if (!match) return undefined
  const [, prefix, content, suffix] = match
  const encoding = { angleBrackets: /\\[<>]/.test(content) ? 'markdown-escaped' : 'literal',
    braces: /&#(?:123|125);/.test(content) ? 'html-decimal' : 'literal' }
  let decoded = encoding.angleBrackets === 'markdown-escaped' ? content.replace(/\\([<>])/g, '$1') : content
  if (encoding.braces === 'html-decimal') decoded = decoded.replaceAll('&#123;', '{').replaceAll('&#125;', '}')
  let roundTrip = encoding.braces === 'html-decimal' ? decoded.replaceAll('{', '&#123;').replaceAll('}', '&#125;') : decoded
  if (encoding.angleBrackets === 'markdown-escaped') roundTrip = roundTrip.replace(/[<>]/g, /** @param {string} value */ value => '\\' + value)
  if (roundTrip !== content) return undefined
  return { prefix, suffix, encoding, decoded }
}

/** @param {string} file @param {string} source @param {PromptPairCandidate[]} candidates */
function promptDocumentProjection(file, source, candidates) {
  if (!promptDocument.test(file)) return () => undefined
  /** @type {Array<{start: number, fragment: ReturnType<typeof documentFragment>}>} */
  const lines = []
  for (const match of source.matchAll(/[^\n]*(?:\n|$)/g)) {
    if (!match[0]) continue
    const raw = match[0].replace(/\r?\n$/, '')
    if (/^\s*(?:\d+\.)?\s*$/.test(raw)) continue
    const fragment = documentFragment(raw)
    lines.push({ start: match.index + (fragment?.prefix.length ?? 0), fragment })
  }
  /** @type {Map<string, PromptPairCandidate[]>} */
  const proven = new Map()
  for (const candidate of candidates) for (let index = 0; index + 2 < lines.length; index++) {
    const parts = [candidate.pair.opening, candidate.pair.slot, candidate.pair.closing]
    if (!parts.every((part, offset) => lines[index + offset].fragment?.decoded === part)) continue
    for (const [offset, part] of /** @type {const} */ ([[0, 'opening-tag'], [2, 'closing-tag']])) {
      const key = lines[index + offset].start + '\0' + part
      const matches = proven.get(key) ?? []
      matches.push(candidate)
      proven.set(key, matches)
    }
  }
  return /** @param {SourceDiscovery} record */ record => {
    if (record.kind !== 'text-block' || record.start === undefined || !Number.isInteger(record.start)) return undefined
    const fragment = documentFragment(record.text)
    if (!fragment) return undefined
    const { decoded, prefix, suffix, encoding } = fragment, start = record.start + prefix.length
    /** @type {Array<{candidate: PromptPairCandidate, part: DocumentProjection['part']}>} */
    const matches = candidates.filter(candidate => candidate.pair.full === decoded)
      .map(candidate => ({ candidate, part: 'tag-pair' }))
    for (const part of /** @type {const} */ (['opening-tag', 'closing-tag'])) for (const candidate of proven.get(start + '\0' + part) ?? []) {
      if (decoded === candidate.pair[part === 'opening-tag' ? 'opening' : 'closing']) matches.push({ candidate, part })
    }
    if (matches.length !== 1 || !matches[0].candidate.ready) return undefined
    const { candidate, part } = matches[0]
    return { reference: candidate.reference, projection: { field: candidate.field, variable: candidate.pair.variable,
      part, prefix, suffix, encoding, sourceHash: sha(record.text) } }
  }
}

function gitFiles() {
  /** @param {string[]} args */
  const list = args => execFileSync('git', ['ls-files', '-z', ...args], { cwd: root, maxBuffer: 128 * 1024 * 1024 })
    .toString().split('\0').filter(Boolean)
  return [...new Set([...list(['--cached']), ...list(['--others', '--exclude-standard'])])].sort()
}

/** @template {SourceDiscovery} T
 * @param {T[]} records @param {string} source @param {SourceReview[]} reviews @param {string | undefined} contentHash */
function splitReviewedMarkdownTableHeaders(records, source, reviews, contentHash) {
  const machineReviews = new Map(reviews.filter(review => review.category === 'machine-contract'
    && review.contentHash === contentHash).map(review => [review.literalHash, review]))
  /** @type {Map<T, {header: string, body: string, newline: number, hash: string}>} */
  const candidates = new Map()
  const counts = new Map()
  for (const record of records) {
    if (record.kind !== 'text-block' || record.params?.length || source.slice(record.start, record.end) !== record.text) continue
    const newline = record.text.indexOf('\n')
    if (newline < 0) continue
    const header = record.text.slice(0, newline).replace(/\r$/, ''), body = record.text.slice(newline + 1)
    if (!/^\s*\|.+\|\s*$/.test(header) || !/^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(body.split('\n')[0]) || han.test(body)) continue
    const hash = sha(body.trim())
    if (!machineReviews.has(hash)) continue
    candidates.set(record, { header, body, newline, hash })
    counts.set(hash, (counts.get(hash) ?? 0) + 1)
  }
  return records.flatMap(record => {
    const candidate = candidates.get(record)
    if (!candidate || record.start === undefined || record.line == null || machineReviews.get(candidate.hash)?.count !== counts.get(candidate.hash)) return [record]
    return [{ ...record, text: candidate.header, end: record.start + candidate.header.length },
      { ...record, text: candidate.body, start: record.start + candidate.newline + 1, line: record.line + 1, sourceLanguage: 'en' }]
  })
}

/** Only already-classified rule tokens can carry an exact locale review.
 * Display records and neighboring literals never consume these allowances.
 * @template {IndexedRetention} T
 * @param {string} source @param {T[]} tokens @param {SourceReview[]} reviews @param {string | undefined} contentHash
 * @returns {Array<T & IndexedRetention>} */
export function applyLocaleRuleReviews(source, tokens, reviews, contentHash) {
  /** @param {T} token @returns {token is T & SourceSpan} */
  const eligible = token => /matching-rule|requires-locale-review/.test(token.kind)
    && token.start !== undefined && token.end !== undefined
    && Number.isSafeInteger(token.start) && Number.isSafeInteger(token.end) && token.start >= 0 && token.end > token.start && token.end <= source.length
  /** @param {SourceSpan} token */
  const signature = token => sha(source.slice(token.start, token.end))
  const counts = new Map()
  for (const token of tokens.filter(eligible)) { const key = signature(token); counts.set(key, (counts.get(key) ?? 0) + 1) }
  const checked = new Map(reviews.filter(review => review.category === 'locale-rule'
    && review.contentHash === contentHash && counts.get(review.literalHash) === review.count
    && review.evidence?.length).map(review => [review.literalHash, review]))
  return tokens.map(token => {
    if (!eligible(token)) return token
    const literalHash = signature(token), proof = checked.get(literalHash)?.evidence?.[0]
    return !proof ? token : {...token, kind: 'reviewed-locale-rule', literalHash,
      localeRuleReview: {sourceHash: contentHash, originalKind: token.kind,
        manifest: proof.path, manifestHash: proof.sha256}}
  })
}

// The source and every proof must come from the same snapshot. Resolve proofs
// lazily so a comparison with a Git tree only reads the relevant blobs.
/** @param {string} json @param {(file: string) => string | undefined} sourceHash
 * @param {(path: string) => string | undefined} evidenceHash */
export function verifiedSourceReviews(json, sourceHash, evidenceHash = sourceHash) {
  /** @type {Map<string, Review[]>} */
  const reviews = new Map()
  for (const review of parseReviews(JSON.parse(json))) {
    if (sourceHash(review.file) !== review.contentHash
      || !review.evidence.every(proof => evidenceHash(proof.path) === proof.sha256)) continue
    const matches = reviews.get(review.file) ?? []
    matches.push(review)
    reviews.set(review.file, matches)
  }
  return reviews
}

/** @param {{table: SourceTable; files: SourceInventoryItem[]; readFile: (file: string) => string | undefined;
 * reviews?: ReadonlyMap<string, SourceReview[]>; includeEnglish?: boolean}} input */
export function collectRepositorySource({ table, files, readFile, reviews = new Map(), includeEnglish = false }) {
  /** @type {Map<string, ResourceReference[]>} */
  const known = new Map()
  /** @type {Map<string, CollectedTranslationRow>} */
  const newRows = new Map()
  /** @type {IndexedSource[]} */
  const indexed = []
  const promptPairs = registeredPromptPairs(table)
  const registeredCopies = new Map(registeredProjectCopies(table).map(entry => [entry.reference.join('\0'), entry]))
  for (const row of table.rows) if (row[0] !== pendingCatalog) for (const locale of ['zh-CN', 'en']) for (const text of messageText(row, locale)) {
    const id = locale + '\0' + text
    const refs = known.get(id) ?? []
    refs.push([row[0], row[1]])
    known.set(id, refs)
  }
  const previous = new Map(table.rows.filter(row => row[0] === pendingCatalog).map(row => [row[1], row]))
  let sourceIdentities
  const tableById = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  /** @param {{path: string; occurrences: IndexedOccurrence[]}} file @param {SourceDiscovery} record @param {ResourceReference} [registeredReference] */
  function register(file, record, registeredReference) {
    const { text, encodedText, sourceTranslations, sourceTranslationTexts, ...position } = record, sourceLanguage = record.sourceLanguage ?? 'zh-CN'
    let matches = registeredReference ? [registeredReference] : known.get(sourceLanguage + '\0' + text)
    if (sourceTranslations?.en && matches) {
      const translated = sourceTranslationTexts?.en
      if (translated === undefined) throw Error('Missing inline translation witness: ' + file.path)
      matches = matches.filter(reference => {
        const row = tableById.get(reference.join('\0'))
        if (!row) throw Error('Missing source translation row: ' + file.path)
        return messageText(row, 'en').includes(translated)
      })
      if (!matches.length) matches = undefined
    }
    const encoded = encodedText ?? (record.kind === 'template'
      ? text.split(/(\{p\d+\})/).map(/** @param {string} part */ part => /^\{p\d+\}$/.test(part) ? part : escape(part)).join('') : escape(text)
    )
    const key = '/source_' + sha(encoded + (sourceTranslations?.en ? '\0' + sourceTranslations.en : '')).slice(0, 24)
    if (!matches) {
      const sourceColumn = sourceLanguage === 'en' ? 3 : 2
      /** @type {CollectedTranslationRow} */
      const row = [pendingCatalog, key, null, null, null, null, null, null]
      const old = previous.get(key)
      row[sourceColumn] = encoded
      if (old && old[sourceColumn] === encoded) {
        const translations = old.slice(2)
        if (!translations.every(cell => cell === null || typeof cell === 'string')) throw Error('Invalid collected source translation cells: ' + key)
        row.splice(2, 6, ...translations)
      }
      for (const [locale, text] of Object.entries(sourceTranslations ?? {})) {
        const column = LOCALES.indexOf(locale) + 2
        if (column < 2) throw Error('Unknown inline translation language')
        if (row[column] !== null && row[column] !== text) throw Error('Changed inline translation requires review: ' + file.path)
        row[column] = text
      }
      const existing = newRows.get(key)
      if (existing && existing[sourceColumn] !== encoded) throw new Error('Source key collision')
      if (existing) for (let column = 2; column < 8; column++) {
        const earlier = existing[column]
        if (earlier !== null && row[column] !== null && earlier !== row[column]) throw Error('Conflicting inline translations require context review: ' + file.path)
        if (row[column] === null) row[column] = earlier
      }
      newRows.set(key, row)
    }
    /** @type {IndexedOccurrence} */
    const occurrence = { ...position, textHash: sha(text),
      ...(sourceTranslations ? { sourceTranslationHashes: Object.fromEntries(Object.entries(sourceTranslations).map(([locale, value]) => [locale, sha(value)])) } : {}),
      references: matches ?? [[pendingCatalog, key]], reusedExistingTranslation: Boolean(matches) }
    const registeredCopy = registeredCopyForOccurrence(record, matches, registeredCopies)
    if (registeredCopy) {
      occurrence.lookupKey = registeredCopy.key
      occurrence.resourceKind = registeredCopy.resourceKind
    }
    file.occurrences.push(occurrence)
    return occurrence
  }
  for (const entry of files) {
    const disposition = sourceDisposition(entry.path, entry.status)
    const hanLines = entry.han?.map(hit => hit.line) ?? []
    /** @type {IndexedSource} */
    const file = { path: entry.path, sha256: entry.sha256, area: entry.area,
      disposition, hanLines,
      hanSpans: entry.han?.map(hit => [hit.line, hit.spans?.map(span => [span.column, span.length, ...(span.form === 'literal' ? [] : [span.form])]) ?? []]) ?? [],
      pathHasHan: entry.pathHasHan,
      occurrences: [], uncollectedHanLines: [], uncollectedHanSpans: [] }
    if (entry.container) file.container = entry.container
    if (entry.archiveMembers) file.archiveMembers = entry.archiveMembers
    if (entry.mediaDiscovery) file.mediaDiscovery = entry.mediaDiscovery
    const mediaReview = disposition === 'authored-work-retained' ? undefined : entry.mediaReview
    /** @type {NonNullable<IndexedSource['mediaReview']>['fixedText']} */
    let translatedCaptions
    if (mediaReview) {
      const { fixedText, ...review } = mediaReview
      translatedCaptions = fixedText ? [] : undefined
      file.mediaReview = { ...review, ...(translatedCaptions ? { fixedText: translatedCaptions } : {}) }
    }
    for (const caption of mediaReview?.fixedText ?? []) {
      if (!han.test(caption.text)) continue
      const occurrence = register(file, { ...caption, params: [], kind: 'asset-overlay', purpose: 'project-fixed-artwork-caption',
        positionUnit: 'normalized rectangle; bottom origin', binding: 'requires-localized-asset', sourceAction: 'localize-project-overlay-only' })
      if (!translatedCaptions) throw Error('Missing media review output: ' + file.path)
      translatedCaptions.push({ box: caption.box, textHash: occurrence.textHash, references: occurrence.references })
    }
    indexed.push(file)
    if (disposition !== 'project-source') {
      file.hanLineCount = hanLines.length
      delete file.hanLines; delete file.hanSpans
      continue
    }
    if (!entry.han?.length && !code.test(entry.path) && !(includeEnglish && englishSource.test(entry.path))) continue
    const source = readFile(entry.path)
    if (source === undefined) throw Error('Missing source scan input: ' + entry.path)
    const previousReviews = reviews.get(entry.path) ?? []
    if (previousReviews.length) file.existingReviews = previousReviews
    if (previousReviews.some(review => review.category === 'author-original' && review.count === 1
      && review.contentHash === entry.sha256 && review.literalHash === entry.sha256)) {
      file.disposition = 'reviewed-author-original-retained'
      file.hanLineCount = hanLines.length
      delete file.hanLines; delete file.hanSpans
      continue
    }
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
      file.hanLineCount = hanLines.length
      continue
    }
    /** @type {SourceScan} */
    const result = code.test(entry.path) ? collectCodeText(entry.path, source, { includeEnglish })
      : /\.java$/i.test(entry.path) ? collectNativeText(entry.path, source, { includeEnglish })
        : entry.path.endsWith('.json') ? jsonText(entry.path, source, { includeEnglish })
          : entry.path.endsWith('.css') ? cssText(source, { includeEnglish })
            : /\.ya?ml$/.test(entry.path) ? yamlText(source, { includeEnglish, file: entry.path })
              : entry.path.endsWith('.py') ? pythonText(source, { includeEnglish })
                : /\.(?:html|vue|xml|svg)$/i.test(entry.path) ? markupText(entry.path, source, { includeEnglish }) : plainText(entry.path, source, { includeEnglish })
    file.parseErrors = result.parseErrors
    if (result.bindings?.length) {
      if (sourceIdentities === undefined) {
        if (table.version === undefined || table.columns === undefined) throw Error('Invalid translation table header')
        sourceIdentities = new Map(projectResourceRows(/** @type {TranslationTable} */ (table)).map(row => [row.key, row]))
      }
      for (const binding of result.bindings) {
        const entry = sourceIdentities.get(binding.key)
        if (!entry) throw Error('I18N_PROJECT_BINDING_SOURCE_MISSING: ' + file.path + ':' + binding.key)
        if (JSON.stringify(messageParameters(entry.source).sort()) !== JSON.stringify(binding.parameterNames)) throw Error('I18N_PROJECT_BINDING_PARAMETERS_CHANGED: ' + file.path + ':' + binding.key)
        if (binding.kind === 'native-desktop-projection') {
          const value = entry.row[LOCALES.indexOf(binding.projectedLocale ?? '') + 2]
          if (typeof value !== 'string' || binding.projectedText !== encodeDesktopEntryValue(value)) {
            throw Error('I18N_NATIVE_PROJECTION_CHANGED: ' + file.path + ':' + binding.key)
          }
        }
        if (['project-copy-error', 'project-copy-value', 'project-copy-format'].includes(binding.kind)) {
          const slots = Object.fromEntries(binding.parameterNames.map(/** @param {string} name */ name => [name, '{' + name + '}']))
          if (entry.reference ? !['zh-CN', 'en'].some(locale => {
            const value = entry.row[LOCALES.indexOf(locale) + 2]
            return typeof value === 'string' && formatMessage(locale, entry.key, value, slots) === binding.legacyText
          })
            : entry.source !== binding.legacySource) throw Error('I18N_PROJECT_BINDING_DIAGNOSTIC_CHANGED: ' + file.path + ':' + binding.key)
        }
        if (!entry.reference) newRows.set(binding.key, [...entry.row])
        const { key, legacySource, ...position } = binding
        delete position.legacyText
        file.occurrences.push({ ...position, sourceHash: entry.sourceHash,
          ...(legacySource !== undefined ? { diagnosticSourceHash: sha(legacySource) } : {}),
          ...(entry.reference ? { lookupKey: key, resourceKind: entry.resourceKind } : {}),
          references: [entry.reference ?? [pendingCatalog, key]], reusedExistingTranslation: true })
      }
    }
    if (result.diagnostics?.length) file.diagnostics = result.diagnostics
    if (result.unsupported?.length) file.unsupported = result.unsupported
    // Only a checksum/count-bound machine-body review permits this split.
    // The visible header stays project copy; neither ASCII tables in general
    // nor changed bodies receive an exemption.
    const records = entry.path.endsWith('.md')
      ? splitReviewedMarkdownTableHeaders(result.records, source, previousReviews, entry.sha256) : result.records
    const covered = new Set()
    /** @type {Array<[number, number | undefined]>} */
    const ranges = []
    for (const binding of result.bindings ?? []) if (binding.kind === 'native-desktop-projection') {
      ranges.push([binding.start, binding.end])
      covered.add(binding.line)
    }
    const retained = applyLocaleRuleReviews(source, result.retained ?? [], previousReviews, entry.sha256)
      // Index pending rule text for merge comparison without classifying it as reviewed.
      .map(token => /matching-rule|requires-locale-review/.test(token.kind)
        && token.start !== undefined && token.end !== undefined
        ? {...token, literalHash: sha(source.slice(token.start, token.end))} : token)
    file.retainedTokens = retained
    for (const token of retained) if (token.start !== undefined) {
      ranges.push([token.start, token.end])
      const first = source.slice(0, token.start).split('\n').length
      const last = first + source.slice(token.start, token.end).split('\n').length - 1
      for (let line = first; line <= last; line++) covered.add(line)
    }
    const projectPrompt = promptDocumentProjection(file.path, source, promptPairs)
    const recordCounts = new Map()
    for (const record of records) {
      const hash = sha(record.text.trim())
      recordCounts.set(hash, (recordCounts.get(hash) ?? 0) + 1)
    }
    const reviewedRecords = new Map(previousReviews.filter(review => review.contentHash === entry.sha256
      && ['author-original', 'machine-contract'].includes(review.category)
      && recordCounts.get(review.literalHash) === review.count).map(review => [review.literalHash, review]))
    for (const record of records) {
      const review = reviewedRecords.get(sha(record.text.trim()))
      if (review) retained.push({ start: record.start, end: record.end,
        kind: 'reviewed-' + review.category, literalHash: review.literalHash })
      else {
        const projected = projectPrompt(record)
        register(file, projected ? { ...record, projection: projected.projection, binding: 'requires-document-projection' } : record,
          projected?.reference)
      }
      if (record.start !== undefined) {
        ranges.push([record.start, record.end])
        const start = source.slice(0, record.start).split('\n').length
        const end = start + source.slice(record.start, record.end).split('\n').length - 1
        for (let line = start; line <= end; line++) covered.add(line)
      }
    }
    // Comments, regexes, identifiers, type contracts and encoded/unsupported
    // syntax are visible review items, never silently declared translated.
    file.uncollectedHanLines = hanLines.filter(line => !covered.has(line))
    const lineStarts = [0]
    for (let i = source.indexOf('\n'); i >= 0; i = source.indexOf('\n', i + 1)) lineStarts.push(i + 1)
    for (const hit of entry.han ?? []) {
      const spans = (hit.spans ?? []).filter(span => {
        const start = lineStarts[hit.line - 1] + span.column - 1, end = start + span.length
        return !ranges.some(([a, b]) => start >= a && b !== undefined && end <= b)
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
  const writeIndex = args.includes('--write-index')
  const reconcileDocuments = args.includes('--reconcile-documents')
  const reconcileNovelPrompts = args.includes('--reconcile-novel-prompts')
  const reconcileBuiltinPrompts = args.includes('--reconcile-builtin-prompts')
  const reconcileCanonical = args.includes('--reconcile-canonical-presentations')
  const snapshotArg = args.indexOf('--snapshot'), snapshotFile = snapshotArg < 0 ? undefined : args[snapshotArg + 1]
  if (snapshotArg >= 0 && (!snapshotFile || !path.isAbsolute(snapshotFile)
    || path.relative(root,snapshotFile).split(path.sep)[0] !== '..')) throw new Error('I18N_SNAPSHOT_OUTSIDE_REPOSITORY_REQUIRED')
  if (snapshotFile && write) throw new Error('I18N_SOURCE_SNAPSHOT_MUST_NOT_REWRITE_TABLE')
  if (reconcileDocuments && !writeIndex && !snapshotFile) throw new Error('I18N_DOCUMENT_RECONCILIATION_REQUIRES_INDEX_ONLY')
  if (reconcileNovelPrompts && !writeIndex && !snapshotFile) throw new Error('I18N_NOVEL_PROMPT_RECONCILIATION_REQUIRES_INDEX_ONLY')
  if (reconcileBuiltinPrompts && !writeIndex && !snapshotFile) throw new Error('I18N_BUILTIN_PROMPT_RECONCILIATION_REQUIRES_INDEX_ONLY')
  if (reconcileCanonical && !writeIndex && !snapshotFile) throw new Error('I18N_CANONICAL_RECONCILIATION_REQUIRES_INDEX_ONLY')
  if (write && writeIndex) throw new Error('I18N_COLLECTION_WRITE_MODE_CONFLICT')
  const pendingReportArg = args.indexOf('--pending-report')
  const pendingReport = pendingReportArg < 0 ? undefined : args[pendingReportArg + 1]
  if (pendingReportArg >= 0 && (!pendingReport || !path.isAbsolute(pendingReport))) throw new Error('I18N_PENDING_REPORT_PATH_INVALID')
  const inventoryArg = args.indexOf('--inventory')
  if (inventoryArg < 0 || !args[inventoryArg + 1]) throw new Error('Usage: collect-source-text.mjs --inventory /absolute/inventory.json [--write | --write-index]')
  /** @type {{head: string; files: SourceInventoryItem[]}} */
  const inventory = JSON.parse(fs.readFileSync(args[inventoryArg + 1], 'utf8'))
  const tableFile = path.join(root, 'i18n/translations.json'), tableBytes = fs.readFileSync(tableFile)
  /** @type {TranslationTable} */
  const table = JSON.parse(tableBytes.toString('utf8'))
  const tableByIdentity = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  const entries = new Map(inventory.files.map(entry => [entry.path, entry]))
  // Generated reports and the unbound output scaffold are not source inputs;
  // excluding them prevents recursive inventories and self-hash drift.
  const current = gitFiles().filter(file => !file.startsWith(reportDirectory + '/')
    && !file.startsWith('src/i18n/domains/project-source/'))
  /** @type {SourceInventoryItem[]} */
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
  /** @type {Map<string, string>} */
  const archiveSources = new Map()
  const archivePaths = files.filter(file => /\.(?:sfplugin|zip)$/.test(file.path)).map(file => file.path)
  if (archivePaths.length) {
    /** @type {SourceArchive[]} */
    const archives = JSON.parse(execFileSync('python3', [containerReader, '--archives'], {
      cwd: root, input: JSON.stringify(archivePaths), encoding: 'utf8', maxBuffer: 128 * 1024 * 1024,
    }))
    const containers = new Map(files.map(file => [file.path, file]))
    for (const archive of archives) {
      const container = containers.get(archive.path)
      if (!container || container.sha256 !== archive.sha256) throw new Error('Archive changed during collection: ' + archive.path)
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
  /** @type {Map<string, {sha256?: string; discovery?: MediaDiscovery; review?: SourceMediaReview}>} */
  const media = new Map()
  if (fs.existsSync(previousIndex)) for (const area of JSON.parse(fs.readFileSync(previousIndex, 'utf8')).areas) {
    /** @type {{files: HistoricalMediaFile[]}} */
    const previous = JSON.parse(fs.readFileSync(path.join(root, reportDirectory, area + '.json'), 'utf8'))
    for (const file of previous.files) {
      const original = file.mediaReview
      const review = original && { ...original, ...(original.fixedText ? { fixedText: original.fixedText.map(caption => {
        if (typeof caption.text === 'string') return { ...caption, text: caption.text }
        const text = (caption.references ?? []).flatMap(reference => {
          const row = tableByIdentity.get(reference.join('\0'))
          return row ? messageText(row) : []
        }).find(value => sha(value) === caption.textHash)
        if (text === undefined) throw new Error('Asset caption source is missing or changed in the master: ' + file.path)
        return { text, box: caption.box }
      }) } : { fixedText: undefined }) }
      if (file.mediaDiscovery || review) media.set(file.path, { sha256: file.sha256, discovery: file.mediaDiscovery, review })
    }
  }
  const mediaArg = args.indexOf('--media')
  if (mediaArg >= 0) {
    if (!args[mediaArg + 1]) throw new Error('Missing --media JSON path')
    /** @type {Map<string, ResourceReference[]>} */
    const known = new Map()
    for (const row of table.rows) if (row[0] !== pendingCatalog) for (const text of messageText(row)) {
      const references = known.get(text) ?? []
      references.push([row[0], row[1]])
      known.set(text, references)
    }
    /** @type {MediaOcrInput[]} */
    const images = JSON.parse(fs.readFileSync(args[mediaArg + 1], 'utf8'))
    for (const image of images) {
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
    /** @type {AssetReviewInput[]} */
    const assetReviews = JSON.parse(fs.readFileSync(args[assetReviewArg + 1], 'utf8'))
    for (const review of assetReviews) {
      if (!review.path || path.isAbsolute(review.path) || review.path.split('/').includes('..')
        || !/^[a-f0-9]{64}$/.test(review.sha256) || !review.classification || !review.reason || !review.method
        || (review.fixedText ?? []).some(row => typeof row.text !== 'string' || !row.text.trim()
          || !Array.isArray(row.box) || row.box.length !== 4 || row.box.some(n => !Number.isFinite(n) || n < 0 || n > 1))) throw new Error('Invalid asset review')
      for (const proof of review.evidence ?? []) {
        if (!proof.path || path.isAbsolute(proof.path) || proof.path.split('/').includes('..')
          || !/^[a-f0-9]{64}$/.test(proof.sha256) || sha(fs.readFileSync(path.join(root, proof.path))) !== proof.sha256) throw new Error('Stale asset source evidence: ' + proof.path)
      }
      const { path: reviewPath, sha256: reviewHash, ...evidence } = review
      const previous = media.get(reviewPath)
      media.set(reviewPath, { sha256: reviewHash, review: evidence,
        ...(previous?.sha256 === reviewHash && previous.discovery ? { discovery: previous.discovery } : {}) })
    }
  }
  for (const file of files) {
    const evidence = media.get(file.path)
    if (evidence && evidence.sha256 === file.sha256) {
      if (evidence.discovery) file.mediaDiscovery = evidence.discovery
      if (evidence.review) file.mediaReview = evidence.review
    }
  }
  const sourceEntries = new Map(files.map(file => [file.path, file]))
  const validatedReviews = verifiedSourceReviews(
    fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8'),
    file => sourceEntries.get(file)?.sha256)
  const result = collectRepositorySource({ table, files, reviews: validatedReviews, includeEnglish: true, /** @param {string} file */ readFile: file => {
    const archived = archiveSources.get(file)
    if (archived !== undefined) return archived
    const bytes = fs.readFileSync(path.join(root, file))
    if (sha(bytes) !== sourceEntries.get(file)?.sha256) throw new Error('Source changed during collection: ' + file)
    const decoded = decodeText(bytes)
    if (!decoded) throw new Error('Source encoding requires review: ' + file)
    return decoded.text
  } })
  /** @type {Map<string, import('./source-coverage.mjs').ManifestProof>} */
  const localeRuleProofs = new Map()
  for (const file of result.indexed) for (const token of file.retainedTokens ?? []) {
    if (token.kind !== 'reviewed-locale-rule') continue
    if (!token.localeRuleReview) throw Error('Missing locale rule evidence: ' + file.path)
    const { manifest, manifestHash } = token.localeRuleReview
    localeRuleProofs.set(manifest + '\0' + manifestHash, {manifest, manifestHash})
  }
  const projectionProofs = {
    localeRules: [...localeRuleProofs.values()],
    ...(reconcileDocuments ? { documents: reconcileDocumentSourceBindings(root, result.indexed),
      publicReadmes: reconcileReadmeSourceBindings(root, result.indexed), referenceGuides: reconcileNativeReferenceSources(root, result.indexed) } : {}),
    ...(reconcileNovelPrompts ? { novelPrompts: reconcileNovelPromptSourceBindings(root, result.indexed) } : {}),
    ...(reconcileBuiltinPrompts ? { builtinPrompts: reconcileBuiltinPromptSourceBindings(root, result.indexed) } : {}),
    ...(reconcileCanonical ? { canonicalPresentations: reconcileCanonicalSourceBindings(root, result.indexed) } : {}),
  }
  const existingSourceKeys = new Set(table.rows.filter(row => row[0] === pendingCatalog).map(row => row[1]))
  const missingSourceRows = result.rows.filter(row => !existingSourceKeys.has(row[1]))
  if (pendingReport) {
    const candidates = missingSourceRows.map(row => ({ key: row[1], row, sourceLanguage: row[2] === null ? 'en' : 'zh-CN',
      source: row[2] ?? row[3], occurrences: result.indexed.flatMap(file => file.occurrences
        .filter(item => item.references.some(reference => reference[0] === pendingCatalog && reference[1] === row[1]))
        .map(item => ({ file: file.path, fileHash: file.sha256, ...item }))) }))
    fs.writeFileSync(pendingReport, JSON.stringify({ schema: 'storyforge.i18n.source-proposals.v1',
      head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), candidates }, null, 2) + '\n')
  }
  const summary = { files: result.indexed.length, chineseFiles: result.indexed.filter(file => (file.hanLines?.length ?? file.hanLineCount ?? 0)).length,
    projectFilesWithOccurrences: result.indexed.filter(file => file.occurrences.length).length,
    occurrences: result.indexed.reduce((n, file) => n + file.occurrences.length, 0),
    newTableRows: result.rows.length,
    reusedOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.reusedExistingTranslation).length, 0),
    parseErrorFiles: result.indexed.filter(file => file.parseErrors).length,
    bindingReviewOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => /requires-/.test(row.binding)).length, 0),
    boundTableLookupOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.binding === 'bound-table-lookup').length, 0),
    boundDocumentProjectionOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.binding === 'bound-document-projection').length, 0),
    boundNativePromptProjectionOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.binding === 'bound-native-prompt-projection').length, 0),
    boundCanonicalPresentationOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.binding === 'bound-native-metadata-projection').length, 0),
    retainedHistoricalOriginalOccurrences: result.indexed.reduce((n, file) => n + file.occurrences.filter(row => row.binding === 'retained-historical-original').length, 0),
    sourceRowsNotInMaster: missingSourceRows.length,
    sourceRowsMissingTranslationCells: result.rows.reduce((n, row) => n + row.slice(2).filter(value => value === null).length, 0),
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
  if (snapshotFile) {
    if (sha(fs.readFileSync(tableFile)) !== sha(tableBytes)) throw new Error('I18N_SOURCE_SNAPSHOT_TABLE_CHANGED')
    fs.writeFileSync(snapshotFile,JSON.stringify({schema:'storyforge.i18n.live-source-snapshot.v1',
      collectorHash:sha(fs.readFileSync(fileURLToPath(import.meta.url))),masterHash:sha(tableBytes),
      head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
      requested:{documents:reconcileDocuments,novelPrompts:reconcileNovelPrompts,builtinPrompts:reconcileBuiltinPrompts,canonicalPresentations:reconcileCanonical},
      inputs:files.filter(file=>!file.container).map(({path,sha256,status,archiveMembers})=>({path,sha256,status,...(archiveMembers?{archiveMembers}:{})})),
      summary,projectionProofs,indexed:result.indexed})+'\n',{flag:'wx'})
  }
  if (writeIndex && missingSourceRows.length) {
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n')
    throw new Error('I18N_INDEX_MASTER_ROWS_MISSING:' + missingSourceRows.length)
  }
  if (write || writeIndex) {
    if (write) {
      const nextRows = [...table.rows.filter(row => row[0] !== pendingCatalog), ...result.rows]
      fs.writeFileSync(tableFile, JSON.stringify({ ...table, rows: nextRows }, null, 2) + '\n')
    }
    const target = path.join(root, reportDirectory); fs.mkdirSync(target, { recursive: true })
    /** @type {Map<string, IndexedSource[]>} */
    const groups = new Map()
    for (const file of result.indexed) {
      const area = file.area
      if (!area) throw Error('Missing source area: ' + file.path)
      const records = groups.get(area) ?? []
      records.push(file)
      groups.set(area, records)
    }
    for (const [area, records] of groups) {
      const header = JSON.stringify({ schema: 'storyforge-i18n-source-area.v1', area })
      fs.writeFileSync(path.join(target, area + '.json'), header.slice(0, -1) + ',"files":[\n'
        + records.map(record => JSON.stringify(record)).join(',\n') + '\n]}\n')
    }
    fs.writeFileSync(path.join(target, 'index.json'), JSON.stringify({ schema: 'storyforge-i18n-source-index.v1',
      head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
      sourceState: 'working-copy-content-hashes', inventoryBaseHead: inventory.head,
      phase: result.rows.some(row => row.slice(2).some(value => value === null))
        ? 'translating-unbound-source-table' : 'binding-unbound-source-table', table: 'i18n/translations.json',
      pendingCatalog, positionUnits: 'one-based UTF-16; hanSpans=[line,[[column,length,optional encoding]]]', summary, projectionProofs, areas: [...groups.keys()].sort(),
      offsetUnits: 'start/end and parameter locations are zero-based UTF-16 [start,end); lines and columns are one-based; asset records declare their own rectangle units',
      boundaries: ['Project-owned fixed text only; author Works, evidence, private configuration and stable protocol identities are retained.',
        'Collected candidates require syntax/ownership binding review before integration; missing translations stay null.',
        'Uncollected Han lines and binary/media/archive items are outstanding, not translated or accepted.'] }, null, 2) + '\n')
  }
  process.stdout.write(JSON.stringify(summary, null, 2) + '\n')
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
