import { hostCatalogs } from './standalone-hosts.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import console from 'node:console'
import { decodeText, findHan } from './inventory.mjs'

const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const reviewFile = 'scripts/i18n/source-reviews.json'
const code = /\.[cm]?[jt]sx?$/i
const han = /\p{Script=Han}/u
const naturalWords = /\p{Letter}{2,}[ ,;:!?]+\p{Letter}{2,}/u
const visibleNames = /^(?:name|title|label|description|placeholder|defaultValue|message|error|helpText|tooltip|systemPrompt|userPromptTemplate|aria-label|aria-description|aria-roledescription|aria-valuetext|alt)$/
const styleCalls = new Set(['cn', 'clsx', 'classNames', 'twMerge', 'cva'])
const styleAttributes = new Set(['className', 'class', 'style', 'data-testid', 'data-test-id', 'id'])
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')

/** Bundled titles own their pages and artwork. Shared authoring and player
 * components stay in the product translation checks.
 * @param {string} file */
export function isBundledGameFile(file) {
  return /^(?:src\/(?:content|lib)\/(?:aphelion|mist-harbor|salt-ridge|tidemark|tidemark-echo|builtin-adventure)|public\/(?:games|demo-assets\/mist-harbor))\//.test(file)
    || /^src\/pages\/(?:Aphelion|MistHarbor|Tidemark|TidemarkEcho)Page\.tsx$/.test(file)
    || /^src\/lib\/world-engine\/(?:aphelion|mist-harbor|salt-ridge|tidemark|tidemark-echo)-preset\.ts$/.test(file)
    || /^src\/(?:components\/text-game|pages)\/(?:BuiltinGameShelf\.tsx|builtin-game-[\w-]+\.svg|(?:builtin-games|aphelion|mist-harbor|salt-ridge|tidemark|tidemark-echo)\.css)$/.test(file)
}

/** Original works are not software messages. Reader controls remain in scope.
 * @param {string} file */
export function isExampleWorkFile(file) {
  return file === 'src/components/examples/originals.json'
    || file === 'examples/world-map-atlas/world.json'
    || file === 'examples/world-map-atlas/known-world.anchors.json'
    || file.startsWith('public/demo-assets/last-letter/')
    || (/^showcase\/(?:short-novel|screenplay|comic|motion-drama)\//.test(file)
      && !/\.(?:[cm]?[jt]sx?|html|vue|css)$/i.test(file))
}

const originalCollections = new Map([
  ['src/components/short-novel/ShortNovelShowcase.tsx', 'SHORT_NOVEL_SHOWCASES'],
  ['src/components/screenplay/ScreenplayShowcase.tsx', 'SCREENPLAY_SHOWCASES'],
  ['src/components/comic/ComicShowcase.tsx', 'COMIC_SHOWCASES'],
  ['src/components/motion-drama/MotionDramaShowcase.tsx', 'MOTION_DRAMA_SHOWCASE'],
])

/** Only the authored fields of the four original collections. All UI in the same files is checked.
 * @param {string} file @param {import('typescript').Node} node @param {typeof import('typescript')} ts */
export function isExampleWorkValue(file, node, ts) {
  const collection = originalCollections.get(file)
  if (!collection || !ts.isStringLiteralLike(node) || !ts.isPropertyAssignment(node.parent)) return false
  const field = node.parent
  if (field.initializer !== node || !/^(title|genre|length|format|scale|artDirection|promise)$/.test(field.name.getText())) return false
  const container = field.parent.parent
  const declaration = ts.isArrayLiteralExpression(container) || ts.isAsExpression(container) ? container.parent : container
  return ts.isVariableDeclaration(declaration) && declaration.name.getText() === collection
}

/** Every changed path receives a disposition. Internal material remains in the
 * exhaustive inventory; this gate does not pretend it is shipped product text.
 * @param {string} file */
export function sourceArea(file) {
  if (isBundledGameFile(file)) return 'bundled-game'
  if (isExampleWorkFile(file)) return 'example-work'
  if (/^website-docs\/\.vitepress\/i18n-(?:source-manifest|legacy-anchors)\.json$/.test(file)) return 'engineering-evidence'
  if (/^(?:docs|tests)\//.test(file) || /^android\/app\/src\/(?:test|androidTest)\//.test(file)
    || /^website-docs\/\.vitepress\/check-[^/]+\.mjs$/.test(file)
    || /(?:^|\/)AGENTS\.md$/.test(file) || /\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file)) return 'engineering-evidence'
  if (/^src\/i18n\/(?:locales|domains\/[^/]+|preview|prompts|workflows)\/(?:zh-CN|en|fr|de|it|es|catalog)\.json$/.test(file)
    || file === 'src/i18n/emergency.json' || file === 'src/i18n/catalog.json' || file === 'src/i18n/shared-error-copy.json'
    || file === 'src/i18n/chat-runtime-objective-frames.json'
    || /^website-docs\/\.vitepress\/i18n\/(?:zh-CN|en|fr|de|it|es)\.json$/.test(file)
    || /^website-docs\/(?:en|fr|de|it|es)\/.+\.md$/.test(file)
    || /^(?:public\/workshop|website-docs\/public\/downloads\/workshop)\/(?:(?:zh-CN|en|fr|de|it|es)\/)?(?:storyforge-plugin-author\.zip|developer-prompt\.txt|developer-kit\.json)$/.test(file)
    || file === 'src/components/extensions/developer-prompt.generated.txt'
    || /^src\/i18n\/project-copy(?:-player)?\/(?:(?:zh-CN|en|fr|de|it|es)\/[a-f0-9]h?|catalog)\.json$/.test(file)
    || file === 'i18n/translations.json'
    || hostCatalogs.has(file)
    || file === 'scripts/desktop/locales.json' || file === 'android/app/src/main/assets/storyforge-native-locales.json') return 'validated-language-resource'
  if (/^(?:src|public|android|packaging|showcase|ui-preview|services|tools|examples|website-docs)\//.test(file)
    || /\.(?:html|svg|xml)$/.test(file) || /^scripts\/(?:desktop|distribution)\//.test(file)) return 'product-source'
  return 'engineering-tooling'
}

/** @typedef {{hash: string, line: number, kind: string}} Literal */
/** @typedef {{file: string, contentHash: string, literalHash: string, count: number, category: string, reason: string, evidence: {path: string, sha256: string}[]}} Review */

/** Uses the repository compiler, never evaluates source or runs an import.
 * @param {string} file @param {string} text @param {typeof import('typescript')} ts
 * @returns {Literal[]} */
export function codeLiterals(file, text, ts) {
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const checkDisplay = /^src\/(?:pages|components)\/.+\.[jt]sx$/.test(file) && sourceArea(file) === 'product-source'
  /** @type {Literal[]} */
  const found = []
  /** @param {import('typescript').Node} node */
  function visit(node) {
    // Only displayed values. A formatter in an event handler or a data
    // attribute is not evidence of text a reader can see.
    if (checkDisplay && ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
      && /^toLocale(?:Date|Time)?String$/.test(node.expression.name.text)
      && (!node.arguments.length || ts.isIdentifier(node.arguments[0]) && node.arguments[0].text === 'undefined')) {
      const container = ts.findAncestor(node, parent => ts.isJsxExpression(parent) || ts.isFunctionLike(parent))
      if (container && ts.isJsxExpression(container)) {
        const owner = container.parent
        const shown = ts.isJsxElement(owner) || ts.isJsxFragment(owner)
          || ts.isJsxAttribute(owner) && (visibleNames.test(owner.name.getText(ast)) || /^(?:value|params)$/.test(owner.name.getText(ast)))
        if (shown) found.push({
          kind: 'implicit-display-locale',
          hash: sha('implicit-display-locale:' + node.getText(ast)),
          line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1,
        })
      }
    }
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
      if (isExampleWorkValue(file, node, ts)) return
      const value = node.text.trim(), parent = node.parent
      const key = parent && ts.isPropertyAssignment(parent) ? parent.name.getText(ast).replace(/^['"]|['"]$/g, '') : ''
      const attribute = parent && ts.isJsxAttribute(parent) ? parent.name.getText(ast) : ''
      const moduleSpecifier = parent && (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent) || ts.isExternalModuleReference(parent)
        || ts.isCallExpression(parent) && parent.expression.kind === ts.SyntaxKind.ImportKeyword)
      const propertyName = parent && ((ts.isPropertyAssignment(parent) || ts.isPropertySignature(parent) || ts.isMethodDeclaration(parent)) && parent.name === node)
      let ancestor = parent, style = styleAttributes.has(attribute)
      for (let depth = 0; ancestor && depth < 4; depth++, ancestor = ancestor.parent) {
        if (ts.isJsxAttribute(ancestor) && styleAttributes.has(ancestor.name.getText(ast)) || ts.isCallExpression(ancestor) && styleCalls.has(ancestor.expression.getText(ast))) style = true
      }
      const errorCall = parent && (ts.isCallExpression(parent) || ts.isNewExpression(parent))
        && /^(?:Error|TypeError|RangeError|alert|confirm|prompt|toast(?:\.(?:error|success|info|warning))?)$/.test(parent.expression.getText(ast)) && !/^[A-Z][A-Z0-9_]+$/.test(value)
      const domLabel = parent && (
        ts.isBinaryExpression(parent) && parent.right === node && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken
          && ts.isPropertyAccessExpression(parent.left)
          && /^(?:innerText|textContent|ariaLabel|placeholder|alt)$/.test(parent.left.name.text)
        || ts.isCallExpression(parent) && parent.arguments[1] === node && ts.isPropertyAccessExpression(parent.expression)
          && parent.expression.name.text === 'setAttribute' && ts.isStringLiteral(parent.arguments[0])
          && /^(?:aria-label|aria-description|aria-roledescription|aria-valuetext|title|placeholder|data-placeholder|alt)$/.test(parent.arguments[0].text)
      )
      const visible = domLabel || ts.isJsxText(node) || visibleNames.test(attribute) || parent && ts.isJsxExpression(parent) && (ts.isJsxElement(parent.parent) || ts.isJsxFragment(parent.parent)) || visibleNames.test(key) || errorCall
      const machineAtom = /^[A-Za-z_][\w-]*(?:[.:/][\w.-]+)+$/.test(value) || /^\/source_[a-f0-9]{24}$/.test(value)
      if (value && !moduleSpecifier && !propertyName && !style && (han.test(value) || !machineAtom && (naturalWords.test(value) || visible && /\p{Letter}/u.test(value)))) {
        found.push({ hash: sha(value), line: ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1, kind: han.test(value) ? 'han-literal' : 'natural-language-literal' })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  return found
}

/** @param {string} text @returns {Literal[]} */
export function textLiterals(text) {
  const lines = text.split('\n')
  // Full lines retain surrounding ASCII, punctuation and encoded spellings.
  // A changed Chinese sentence cannot pass just because its Han runs existed.
  return findHan(text).map(hit => ({ hash: sha(lines[hit.line - 1].trim()), line: hit.line, kind: 'han-text-or-escape' }))
}

/** @param {Literal[]} before @param {Literal[]} after @returns {Literal[]} */
export function addedLiterals(before, after) {
  /** @type {Map<string, number>} */
  const remaining = new Map()
  for (const item of before) remaining.set(item.hash, (remaining.get(item.hash) ?? 0) + 1)
  return after.filter(item => {
    const count = remaining.get(item.hash) ?? 0
    if (!count) return true
    remaining.set(item.hash, count - 1)
    return false
  })
}

/** @param {string} file */
function safePath(file) {
  if (!file || path.isAbsolute(file) || file.split(/[\\/]/).includes('..') || file.includes('\0')) throw new Error('I18N_SOURCE_UNSAFE_PATH')
  return file
}

/** @param {unknown} value @returns {Review[]} */
export function parseReviews(value) {
  if (!value || typeof value !== 'object' || !('schema' in value) || value.schema !== 'storyforge-i18n-source-reviews.v1'
    || !('entries' in value) || !Array.isArray(value.entries)) throw new Error('I18N_SOURCE_REVIEW_FORMAT')
  const seen = new Set()
  for (const entry of value.entries) {
    if (!entry || typeof entry !== 'object' || typeof entry.file !== 'string' || typeof entry.contentHash !== 'string'
      || !/^[a-f0-9]{64}$/.test(entry.contentHash) || typeof entry.literalHash !== 'string' || !/^[a-f0-9]{64}$/.test(entry.literalHash)
      || !Number.isSafeInteger(entry.count) || entry.count < 1 || typeof entry.reason !== 'string' || entry.reason.trim().length < 20
      || !['canonical-source', 'machine-contract', 'author-original', 'nonlinguistic-asset', 'localized-public-content', 'locale-rule'].includes(entry.category)
      || !Array.isArray(entry.evidence) || !entry.evidence.length) throw new Error('I18N_SOURCE_REVIEW_INVALID')
    safePath(entry.file)
    const id = entry.file + ':' + entry.literalHash
    if (seen.has(id)) throw new Error('I18N_SOURCE_REVIEW_DUPLICATE')
    seen.add(id)
    for (const proof of entry.evidence) if (!proof || typeof proof.path !== 'string' || typeof proof.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(proof.sha256)) throw new Error('I18N_SOURCE_REVIEW_EVIDENCE')
    else safePath(proof.path)
  }
  return value.entries
}

/** Git supplies path names and blobs; no shell or source code execution.
 * @param {string} root @param {string} base @param {{worktree?: boolean}} [options] */
export async function checkChangedSource(root, base, { worktree = false } = {}) {
  /** @param {string[]} args */
  const git = args => execFileSync('git', ['-C', root, ...args], { maxBuffer: 128 * 1024 * 1024 })
  const baseCommit = git(['rev-parse', '--verify', base + '^{commit}']).toString().trim()
  const headCommit = git(['rev-parse', 'HEAD']).toString().trim()
  const prior = new Set(git(['ls-tree', '-rz', '--name-only', baseCommit]).toString().split('\0').filter(Boolean))
  const current = new Map(git(['ls-tree', '-rz', headCommit]).toString().split('\0').filter(Boolean).map(row => {
    const split = row.indexOf('\t')
    return [row.slice(split + 1), row.slice(0, 6)]
  }))
  const changed = new Set(git(['diff', '--no-renames', '--name-only', '-z', baseCommit, ...(worktree ? [] : ['HEAD'])]).toString().split('\0').filter(Boolean))
  if (worktree) for (const file of git(['ls-files', '--others', '--exclude-standard', '-z']).toString().split('\0').filter(Boolean)) changed.add(file)
  /** @param {string} file @returns {Buffer | null} */
  const readCurrent = file => {
    safePath(file)
    if (!worktree) {
      if (!current.has(file)) return null
      if (!['100644', '100755'].includes(current.get(file) ?? '')) throw new Error('I18N_SOURCE_NON_FILE: ' + file)
      return git(['show', headCommit + ':' + file])
    }
    const target = path.join(root, file)
    let cursor = root
    for (const part of file.split('/')) {
      cursor = path.join(cursor, part)
      let stat
      try { stat = fs.lstatSync(cursor) } catch (error) {
        if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') return null
        throw error
      }
      if (stat.isSymbolicLink() || cursor === target && !stat.isFile()) throw new Error('I18N_SOURCE_NON_FILE: ' + file)
    }
    return fs.readFileSync(target)
  }
  const reviewBytes = readCurrent(reviewFile)
  const reviews = reviewBytes ? parseReviews(JSON.parse(reviewBytes.toString('utf8'))) : []
  const paths = [...changed].sort()
  // A standalone catalog is generated, never a free-form resource exemption.
  if (paths.some(file => hostCatalogs.has(file))) {
    const { projectStandaloneHosts } = await import('./project-standalone-hosts.mjs')
    const outputs = projectStandaloneHosts(file => {
      const blob = readCurrent(file)
      if (!blob) throw Error('I18N_HOST_INPUT_MISSING ' + file)
      return blob.toString('utf8')
    })
    for (const [file, bytes] of outputs) {
      if (readCurrent(file)?.toString('utf8') !== bytes) throw Error('I18N_HOST_PROJECTION_STALE ' + file)
    }
  }
  /** @type {{file: string, line: number, hash: string, kind: string}[]} */
  const issues = []
  /** @type {{file: string, area: string, added: number, reviewed: number}[]} */
  const files = []
  /** @type {typeof import('typescript') | undefined} */
  let ts
  for (const file of paths) {
    safePath(file)
    const area = sourceArea(file), row = { file, area, added: 0, reviewed: 0 }
    files.push(row)
    if (area !== 'product-source') continue
    const bytes = readCurrent(file)
    if (bytes === null) continue
    const previous = prior.has(file) ? git(['show', baseCommit + ':' + file]) : null
    if (previous?.equals(bytes)) continue
    const decoded = decodeText(bytes), old = previous ? decodeText(previous) : null
    if (code.test(file) && decoded) {
      ts ??= (await import('typescript')).default
      // Check the resulting consumer, including edits that only change the key
      // expression. Parsing the old binding would prevent fixing invalid code.
      if (decoded.text.includes('project-copy')) {
        const { collectProjectCopyBindings } = await import('./project-copy-bindings.mjs')
        try {
          collectProjectCopyBindings(ts.createSourceFile(file, decoded.text, ts.ScriptTarget.Latest, true))
        } catch (error) {
          throw new Error(file + ' ' + (error instanceof Error ? error.message : String(error)))
        }
      }
    }
    const extract = /** @param {string} text */ text => code.test(file) && ts ? codeLiterals(file, text, ts) : textLiterals(text)
    const added = decoded ? addedLiterals(old ? extract(old.text) : [], extract(decoded.text)) : [{ hash: sha(bytes), line: 1, kind: 'binary-or-encoding-review' }]
    row.added = added.length
    const allowances = new Map()
    for (const review of reviews.filter(entry => entry.category !== 'locale-rule' && entry.file === file && entry.contentHash === sha(bytes))) {
      for (const proof of review.evidence) {
        const evidence = readCurrent(proof.path)
        if (!evidence || sha(evidence) !== proof.sha256) throw new Error('I18N_SOURCE_STALE_EVIDENCE: ' + proof.path)
      }
      allowances.set(review.literalHash, review.count)
    }
    for (const item of added) {
      const allowance = allowances.get(item.hash) ?? 0
      if (allowance) { allowances.set(item.hash, allowance - 1); row.reviewed++ }
      else issues.push({ file, ...item })
    }
  }
  return { schema: 'storyforge-i18n-changed-source.v1', baseCommit, headCommit, source: worktree ? 'working-copy' : 'committed-tree', files, issues,
    limitations: ['Incremental regression gate, not acceptance of existing literals.', 'Han and common code UI/natural-language literals are detected; indirect/dynamic text and non-Han prose outside code still require the mandatory i18n impact review.', 'Known locale resources are checked separately by check-resources.mjs. Engineering evidence is inventoried, not treated as product copy.'] }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base, option] = process.argv.slice(2)
  if (!base || base.startsWith('-') || option && option !== '--worktree' || process.argv.length > 4) throw new Error('Usage: check-changed-source.mjs BASE [--worktree]')
  const result = await checkChangedSource(defaultRoot, base, { worktree: option === '--worktree' })
  for (const issue of result.issues) {
    if (issue.kind === 'implicit-display-locale') console.error(`${issue.file}:${issue.line} pass the selected application locale to the displayed date, time or number`)
    else console.error(`${issue.file}:${issue.line} ${issue.kind} ${issue.hash}; use locale resources or add an exact evidence-bound source review`)
  }
  console.log(`i18n changed-source: ${result.files.length} paths inspected, ${result.issues.length} unreviewed additions; existing-source and full-product acceptance remain separate.`)
  if (result.issues.length) process.exitCode = 1
}
