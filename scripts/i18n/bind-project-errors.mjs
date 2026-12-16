import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { collectCodeText, collectRepositorySource } from './collect-source-text.mjs'
import { createSourceSymbolChecker } from './project-copy-bindings.mjs'
import { findHan } from './inventory.mjs'
import { codeLiterals, parseReviews } from './check-changed-source.mjs'
import { matchPendingDiscoveries } from './merge-discoveries.mjs'
import { projectResourceRows, translatableSourceOccurrences } from './registered-project-copy.mjs'

const sha = value => createHash('sha256').update(value).digest('hex')

/** Only the unshadowed built-in Error's single literal/template argument.
 * Its original diagnostic and template coercion/evaluation order stay intact.
 * Other constructors, options, concatenations and dynamic messages stay queued. */
export function bindProjectErrors(file, source, occurrences) {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true)
  const nodes = new Map(), names = new Set()
  function inventory(node) {
    nodes.set(node.getStart(tree) + ':' + node.end, node)
    if (ts.isIdentifier(node)) names.add(node.text)
    ts.forEachChild(node, inventory)
  }
  inventory(tree)
  let checker
  const unique = base => {
    let name = base
    for (let n = 2; names.has(name); n++) name = base + n
    names.add(name)
    return name
  }
  const constructor = unique('SfProjectCopyError'), candidates = [], skipped = []
  for (const occurrence of occurrences) {
    const registered = occurrence.resourceKind === 'registered-table-alias' && occurrence.lookupKey
    if (!registered && (occurrence.references?.length !== 1 || occurrence.references[0][0] !== 'domain:project-source')) continue
    if (!['string', 'template'].includes(occurrence.kind)) continue
    const node = nodes.get(occurrence.start + ':' + occurrence.end)
    if (!node || !(ts.isStringLiteralLike(node) || ts.isTemplateExpression(node))) continue
    let argument = node
    while (ts.isParenthesizedExpression(argument.parent)) argument = argument.parent
    const call = argument.parent
    if (!(ts.isNewExpression(call) || ts.isCallExpression(call)) || !ts.isIdentifier(call.expression)
      || call.expression.text !== 'Error' || call.arguments?.[0] !== argument) continue
    checker ??= createSourceSymbolChecker(tree)
    if (checker.getSymbolAtLocation(call.expression)) { skipped.push({ line: occurrence.line, reason: 'shadowed-error-constructor' }); continue }
    if (call.arguments.length !== 1) { skipped.push({ line: occurrence.line, reason: 'error-options-contract' }); continue }
    if (occurrence.params.length && occurrence.paramLocations?.length !== occurrence.params.length) throw Error('I18N_ERROR_PARAMETER_LOCATIONS_MISSING')
    const comments = new Map([...(ts.getTrailingCommentRanges(source, call.expression.end) ?? []),
      ...(ts.getTrailingCommentRanges(source, call.expression.pos) ?? []),
      ...(ts.getLeadingCommentRanges(source, argument.pos) ?? []), ...(ts.getLeadingCommentRanges(source, node.pos) ?? []),
      ...(ts.getTrailingCommentRanges(source, argument.pos) ?? []), ...(ts.getTrailingCommentRanges(source, node.pos) ?? []),
      ...(ts.getTrailingCommentRanges(source, node.end) ?? [])]
      .filter(range => range.pos >= call.getStart(tree) && range.end <= call.end).map(range => [range.pos, range]))
    const trivia = [...comments.values()].sort((a, b) => a.pos - b.pos).map(range => source.slice(range.pos, range.end) + '\n').join('')
    candidates.push({ ...occurrence, key: registered || occurrence.references[0][1], start: call.getStart(tree), end: call.end,
      messageStart: node.getStart(tree), messageEnd: node.end, trivia })
  }
  if (!candidates.length) return { source, bindings: [], skipped }
  candidates.sort((a, b) => a.start - b.start || b.end - a.end)
  const used = new Set()
  function rewrite(start, end, excluded) {
    const selected = candidates.filter(item => item !== excluded && item.start >= start && item.end <= end)
      .filter((item, index, list) => !list.slice(0, index).some(parent => parent.start <= item.start && parent.end >= item.end))
    let value = source.slice(start, end)
    for (const item of selected.toReversed()) value = value.slice(0, item.start - start) + render(item) + value.slice(item.end - start)
    return value
  }
  function render(item) {
    used.add(item)
    if (!item.params.length) return 'new ' + constructor + '(' + JSON.stringify(item.key) + ', ' + item.trivia + source.slice(item.messageStart, item.messageEnd) + ')'
    const parameters = item.paramLocations.map((_, index) => unique('sfErrorP' + index))
    let legacy = source.slice(item.messageStart, item.messageEnd)
    for (let index = item.paramLocations.length - 1; index >= 0; index--) {
      const location = item.paramLocations[index]
      legacy = legacy.slice(0, location.start - item.messageStart) + parameters[index] + legacy.slice(location.end - item.messageStart)
    }
    const values = item.paramLocations.map(location => '`${(' + rewrite(location.start, location.end, item) + ')}`')
    const params = parameters.map((name, index) => 'p' + index + ': ' + name)
    return '((' + parameters.join(', ') + ') => new ' + constructor + '(' + JSON.stringify(item.key) + ', ' + item.trivia + legacy
      + ', {' + params.join(', ') + '}))(' + values.join(', ') + ')'
  }
  let output = rewrite(0, source.length)
  const module = path.posix.relative(path.posix.dirname(file), 'src/i18n/project-copy-value')
  const first = tree.statements.find(statement => !ts.isExpressionStatement(statement) || !ts.isStringLiteral(statement.expression))
  const at = first?.getFullStart() ?? 0
  const statement = 'import { ProjectCopyError as ' + constructor + ' } from ' + JSON.stringify(module.startsWith('.') ? module : './' + module) + '\n'
  output = output.slice(0, at) + statement + output.slice(at)
  if (ts.createSourceFile(file, output, ts.ScriptTarget.Latest, true).parseDiagnostics.length) throw Error('I18N_ERROR_GENERATED_SYNTAX_INVALID: ' + file)
  return { source: output, bindings: [...used].map(item => ({ key: item.key, line: item.line, kind: item.kind })), skipped }
}

function main() {
  const args = process.argv.slice(2), write = args.includes('--write')
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  const files = execFileSync('git', ['ls-files', '-z', 'src'], { cwd: root, encoding: 'utf8' }).split('\0')
    .filter(file => /\.[cm]?[jt]sx?$/.test(file) && !file.startsWith('src/i18n/'))
  const sources = new Map(files.map(file => [file, fs.readFileSync(path.join(root, file), 'utf8')]))
  const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))
  const master = new Map(projectResourceRows(table).map(row => [row.key, row]))
  const hashes = new Map([...sources].map(([file, text]) => [file, sha(text)])), reviews = new Map()
  for (const review of parseReviews(JSON.parse(fs.readFileSync(path.join(root, 'scripts/i18n/source-reviews.json'), 'utf8')))) {
    if (hashes.get(review.file) !== review.contentHash) continue
    if (!review.evidence.every(proof => {
      if (!hashes.has(proof.path)) hashes.set(proof.path, sha(fs.readFileSync(path.join(root, proof.path))))
      return hashes.get(proof.path) === proof.sha256
    })) continue
    if (!reviews.has(review.file)) reviews.set(review.file, [])
    reviews.get(review.file).push(review)
  }
  const result = collectRepositorySource({ table, includeEnglish: true, reviews,
    files: files.map(file => ({ path: file, area: 'application', status: 'text-scanned', sha256: hashes.get(file), han: findHan(sources.get(file)) })), readFile: file => sources.get(file) })
  const prepared = []
  for (const file of result.indexed) {
    const before = sources.get(file.path)
    const transformed = bindProjectErrors(file.path, before, translatableSourceOccurrences(file.occurrences, master))
    if (transformed.source === before && !transformed.skipped.length) continue
    prepared.push({ path: file.path, before: sha(before), after: sha(transformed.source), ...transformed })
  }
  // Verify all identities and unchanged legacy source frames before any write.
  const nextReviews = new Map()
  for (const file of prepared) {
    const previous = reviews.get(file.path)
    if (!previous?.length) continue
    const counts = records => records.reduce((map, record) => {
      const hash = sha(record.text.trim()); map.set(hash, (map.get(hash) ?? 0) + 1); return map
    }, new Map())
    const before = counts(collectCodeText(file.path, sources.get(file.path), { includeEnglish: true }).records)
    const after = counts(collectCodeText(file.path, file.source, { includeEnglish: true }).records)
    const literalCounts = text => codeLiterals(file.path, text, ts).reduce((map, token) => {
      map.set(token.hash, (map.get(token.hash) ?? 0) + 1); return map
    }, new Map())
    let beforeLiterals, afterLiterals
    nextReviews.set(file.path, previous.map(review => {
      if (!['author-original', 'machine-contract'].includes(review.category)) return review
      if (before.get(review.literalHash) !== review.count || after.get(review.literalHash) !== review.count) {
        beforeLiterals ??= literalCounts(sources.get(file.path)); afterLiterals ??= literalCounts(file.source)
        if (beforeLiterals.get(review.literalHash) !== review.count || afterLiterals.get(review.literalHash) !== review.count) throw Error('I18N_ERROR_RETAINED_WITNESS_CHANGED: ' + file.path)
      }
      return { ...review, contentHash: file.after }
    }))
  }
  const checked = collectRepositorySource({ table, includeEnglish: true, reviews: nextReviews,
    files: prepared.filter(file => file.before !== file.after).map(file => ({ path: file.path, area: 'application', status: 'text-scanned', sha256: file.after, han: findHan(file.source) })),
    readFile: file => prepared.find(item => item.path === file).source })
  const rows = new Map(table.rows.map(row => [row[0] + '\0' + row[1], row]))
  const previousProposals = new Map(result.rows.map(row => [row[0] + '\0' + row[1], row]))
  const pending = matchPendingDiscoveries(result.indexed, checked.indexed, new Set(master.keys()))
  /** @type {{path: string; occurrences: {references?: string[][]; line?: number; kind: string}[]}[]} */
  const checkedFiles = checked.indexed
  for (const row of checked.rows) {
    const identity = row[0] + '\0' + row[1]
    const existing = rows.get(identity)
    if (JSON.stringify(existing) === JSON.stringify(row)) continue
    const uses = checkedFiles.flatMap(file => file.occurrences
      .filter(item => item.references?.some(reference => reference[0] === row[0] && reference[1] === row[1]))
      .map(item => ({ file, item })))
    if (!existing && JSON.stringify(previousProposals.get(identity)) === JSON.stringify(row)
      && uses.length && uses.every(({ item }) => pending.has(item))) continue
    throw Error('I18N_ERROR_MASTER_IDENTITY_CHANGED: ' + JSON.stringify({
      key: row[1], source: row[2] ?? row[3], uses: uses.map(({ file, item }) => ({ path: file.path, line: item.line, kind: item.kind })),
    }))
  }
  const report = args.indexOf('--report')
  if (report >= 0) fs.writeFileSync(args[report + 1], JSON.stringify(prepared.map(({ path, before, after, bindings, skipped }) => ({ path, before, after, bindings, skipped })), null, 2) + '\n', { flag: 'wx' })
  if (write) for (const file of prepared) {
    if (sha(fs.readFileSync(path.join(root, file.path))) !== file.before) throw Error('I18N_ERROR_CONCURRENT_SOURCE_CHANGE')
    if (file.before !== file.after) fs.writeFileSync(path.join(root, file.path), file.source)
  }
  console.log(JSON.stringify({ changedFiles: prepared.filter(file => file.before !== file.after).length,
    bindings: prepared.reduce((n, file) => n + file.bindings.length, 0), skipped: prepared.reduce((n, file) => n + file.skipped.length, 0), write }))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
