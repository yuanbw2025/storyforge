import fs from 'node:fs'
import { createHash } from 'node:crypto'
import ts from 'typescript'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const destination = 'src/i18n/registered-field-captions.ts'
const sourcePath = 'src/lib/registry/field-registry.ts'
const manifestPath = 'docs/roadmap/internationalization-registry-field-captions-manifest.json'
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {{target: string; field: string; labels?: readonly string[]}} RegisteredLabel */
/** @typedef {{target: string; field: string; sourceHash: string} & (
 * {key: string; reference: [string, string]; retained?: undefined} |
 * {key?: undefined; reference?: undefined; retained: 'machine-alias'})} RegistryCaption */
/** @typedef {{target: string; field: string; key: string; reference: [string,string];
 * origin: {start: number; end: number; line: number; textHash: string}}} CaptionOrigin */
/** @param {string | Buffer} value */
const hash = value => createHash('sha256').update(value).digest('hex')

/** Reviewed actual display readers; --write does not renew approval hashes. */
export const REGISTRY_FIELD_CAPTION_CONSUMERS = [
  {
    "path": "src/i18n/registered-field-captions.ts",
    "sha256": "e203bb8538e546a5a8cadb36bc8b2c6911aaa5ce5f9c6046aa4c1317996182e6"
  },
  {
    "path": "src/components/editor/RegisteredTextReplacePanel.tsx",
    "sha256": "eb23df04448f38b53ab127ff8b642a9b3db7630ec05be276f96b9bc486b714c3"
  },
  {
    "path": "src/lib/editor/registered-text-replacement.ts",
    "sha256": "33f2ba8460f8a41cc02a1ff5fe5a76530a06cf1c8397a881012a09a5ac328836"
  },
  {
    "path": "src/components/world-engine/WorldResourceBrowser.tsx",
    "sha256": "7a60074bce30399c5f1c028f6a60b5626f2f00d0e23ced65fa83ff7c143b251e"
  },
  {
    "path": "src/components/agent/LongformDraftPanel.tsx",
    "sha256": "ccfbacadf1b23a263fdb821365e6522a0ce10fcd73291967e39f83c56187e717"
  },
  {
    "path": "src/lib/home/search.ts",
    "sha256": "6192077fee02bcfdefd607a4dda6614f489ffc1d326d4e3baeea0c36501a35dc"
  }
]

/** Compiled registry metadata only.
 * @param {readonly RegisteredLabel[]} fields @param {TranslationTable} table @returns {RegistryCaption[]}
 */
export function registryCaptionPlan(fields, table) {
  const rows = projectResourceRows(table), ids = new Set()
  return fields.filter(field => field.labels?.length).map(field => {
    const id = field.target + '\0' + field.field, source = field.labels?.[0]
    if (ids.has(id)) throw Error('I18N_REGISTRY_CAPTION_DUPLICATE_ID')
    ids.add(id)
    if (typeof source !== 'string' || !source) throw Error('I18N_REGISTRY_CAPTION_SOURCE_INVALID')
    // This existing first alias is an accepted protocol identifier, not prose.
    if (field.target === 'creativeRules' && field.field === 'narrativePOV' && source === 'pov') {
      return { target: field.target, field: field.field, sourceHash: messageCatalogSourceHash(source), retained: 'machine-alias' }
    }
    const choices = rows.filter(row => {
      try { return messageParameters(row.source).length === 0 && formatMessage('zh-CN', row.key, row.source, {}) === source } catch { return false }
    })
    const preferred = [
      ['domain:canon-context', `/field_${field.target}_${field.field}`],
      ['domain:master-ui', `/field_${field.target}_${field.field}`],
      ...(field.target === 'worldviews' ? [['domain:world-field-generation', '/field_' + field.field]] : []),
      ...(field.target === 'storyCores' ? [['domain:master-ui', '/storyLabel_' + field.field]] : []),
    ]
    if (field.target === 'storyCores' && field.field === 'mainPlot') preferred.unshift(['domain:inspiration-ui', '/mainPlot'])
    const variants = new Set(choices.map(row => JSON.stringify(row.row.slice(2))))
    const row = preferred.map(ref => choices.find(row => row.reference?.join('\0') === ref.join('\0'))).find(Boolean)
      ?? (variants.size === 1 ? choices[0] : undefined)
    if (!row) throw Error('I18N_REGISTRY_CAPTION_CONTEXT_MISSING:' + field.target + '.' + field.field)
    const cells = row.row.slice(2)
    if (cells.length !== 6 || !cells.every(cell => typeof cell === 'string' && cell.trim().length > 0)) {
      throw Error('I18N_REGISTRY_CAPTION_TRANSLATION_MISSING:' + field.target + '.' + field.field)
    }
    if (cells.some(cell => typeof cell !== 'string' || messageParameters(cell).length !== 0)) throw Error('I18N_REGISTRY_CAPTION_PARAMETERS_CHANGED')
    return { target: field.target, field: field.field, key: row.key, sourceHash: messageCatalogSourceHash(source), reference: row.reference ?? ['domain:project-source', row.key] }
  })
}

/** Associate only the first registered display alias. Remaining aliases and
 * generation labels have their own source roles.
 * @param {string} source @param {readonly RegistryCaption[]} plan
 */
export function registryCaptionOrigins(source, plan) {
  const tree = ts.createSourceFile(sourcePath, source, ts.ScriptTarget.Latest, true)
  const expected = new Map(plan.map(row => [row.target + '\0' + row.field, row]))
  /** @type {Map<string, CaptionOrigin>} */
  const found = new Map()
  /** @param {ts.Node | undefined} node */
  const literal = node => node && ts.isStringLiteralLike(node) ? node.text : undefined
  /** @param {string | undefined} target @param {string | undefined} field @param {ts.Node | undefined} labels */
  function add(target, field, labels) {
    if (target === undefined || field === undefined || !labels || !ts.isArrayLiteralExpression(labels)) return
    const row = expected.get(target + '\0' + field), first = labels.elements[0]
    if (!row || !row.key) return
    const text = literal(first)
    if (text === undefined || messageCatalogSourceHash(text) !== row.sourceHash || found.has(target + '\0' + field)) {
      throw Error('I18N_REGISTRY_CAPTION_ORIGIN_INVALID:' + target + '.' + field)
    }
    found.set(target + '\0' + field, {target, field, key: row.key, reference: row.reference,
      origin: {start: first.getStart(tree), end: first.end, line: tree.getLineAndCharacterOfPosition(first.getStart(tree)).line + 1, textHash: hash(text)}})
  }
  /** @param {ts.Node} node */
  function visit(node) {
    let declaration = node
    while (declaration && !ts.isVariableDeclaration(declaration)) declaration = declaration.parent
    const registered = declaration && ['FIELD_REGISTRY','WORLDVIEW_GENERATABLE_FIELD_SPECS','STORY_CORE_GENERATABLE_FIELD_SPECS'].includes(declaration.name.getText(tree))
    if (registered && ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text
      if (['text','longtext','num','bool','json','object','arr','enumeration'].includes(name)) {
        add(literal(node.arguments[0]), literal(node.arguments[1]), node.arguments[name === 'enumeration' ? 3 : 2])
      }
    }
    if (registered && ts.isObjectLiteralExpression(node)) {
      const props = new Map(node.properties.filter(ts.isPropertyAssignment).map(prop => [prop.name.getText(tree), prop.initializer]))
      add(literal(props.get('target')), literal(props.get('field')), props.get('labels'))
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  for (const row of plan) if (row.key && !found.has(row.target + '\0' + row.field)) {
    throw Error('I18N_REGISTRY_CAPTION_ORIGIN_MISSING:' + row.target + '.' + row.field)
  }
  return [...found.values()].sort((a,b) => a.origin.start - b.origin.start)
}

/** @param {readonly RegistryCaption[]} plan */
export function registryCaptionModule(plan) {
  return `// Generated from the actual FIELD_REGISTRY and i18n/translations.json. Do not edit.
import { FIELD_REGISTRY } from '../lib/registry/field-registry'
import type { FieldSpec } from '../lib/registry/types'
import type { LangCode } from './catalog'
import { ProjectCopyFragment, readPreparedProjectCopy } from './project-copy-value'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'

type Caption = { sourceHash: string; render?: (locale: LangCode) => string }
const captions = new Map<string, Caption>([
${plan.map(row => `  [${JSON.stringify(row.target + '\0' + row.field)}, { sourceHash: ${JSON.stringify(row.sourceHash)}${row.key ? `, render: locale => readPreparedProjectCopy(locale).text(${JSON.stringify(row.key)})` : ''} }],`).join('\n')}
])

class RegisteredFieldCaption extends ProjectCopyFragment {
  constructor(source: string, private readonly render: (locale: LangCode) => string) { super(source) }
  formatNative(locale: LangCode): string { return this.render(locale) }
}
const cache = new WeakMap<FieldSpec, { source: string; caption: string | ProjectCopyFragment }>()

/** Only real registry identities select software captions. Custom field IDs stay verbatim. */
export function registeredFieldFirstLabelCopy(target: string, field: string): string | ProjectCopyFragment {
  const spec = FIELD_REGISTRY.find(row => row.target === target && row.field === field)
  if (!spec?.labels?.length) return field
  const source = spec.labels[0], previous = cache.get(spec)
  if (previous?.source === source) return previous.caption
  const entry = captions.get(target + ${JSON.stringify(String.fromCharCode(0))} + field)
  if (!entry || messageCatalogSourceHash(source) !== entry.sourceHash) throw Error('I18N_REGISTRY_CAPTION_SOURCE_STALE')
  const caption = entry.render ? new RegisteredFieldCaption(source, entry.render) : source
  cache.set(spec, { source, caption })
  return caption
}
export function registeredFieldFirstLabelText(locale: LangCode, target: string, field: string): string {
  const caption = registeredFieldFirstLabelCopy(target, field)
  return typeof caption === 'string' ? caption : caption.formatNative(locale)
}
/** Preserve the original order and last-field-wins projection across registered targets. */
export function registeredFirstFieldLabels(locale: LangCode): Record<string, string> {
  return Object.fromEntries(FIELD_REGISTRY.filter(spec => spec.labels?.length)
    .map(spec => [spec.field, registeredFieldFirstLabelText(locale, spec.target, spec.field)]))
}
`
}

/** @param {string} projectRoot */
export async function generateRegistryFieldCaptions(projectRoot, write = false) {
  const originalFetch = globalThis.fetch
  let server
  try {
    globalThis.fetch = () => { throw Error('I18N_REGISTRY_CAPTION_UNEXPECTED_NETWORK') }
    for (const reader of REGISTRY_FIELD_CAPTION_CONSUMERS) if (hash(fs.readFileSync(path.join(projectRoot, reader.path))) !== reader.sha256) throw Error('I18N_REGISTRY_CAPTION_CONSUMER_REVIEW_REQUIRED:' + reader.path)
    server = await createServer({ configFile: false, root: projectRoot, appType: 'custom', logLevel: 'error',
      optimizeDeps: { noDiscovery: true, entries: [] }, ssr: { optimizeDeps: { noDiscovery: true, include: [] } },
      server: { middlewareMode: true, watch: null, hmr: false } })
    const { FIELD_REGISTRY } = await server.ssrLoadModule('/src/lib/registry/field-registry.ts')
    if (!Array.isArray(FIELD_REGISTRY)) throw Error('I18N_REGISTRY_CAPTION_SOURCE_INVALID')
    /** @type {readonly RegisteredLabel[]} */
    const fields = FIELD_REGISTRY
    const table = JSON.parse(fs.readFileSync(path.join(projectRoot, 'i18n/translations.json'), 'utf8'))
    const plan = registryCaptionPlan(fields, table), content = registryCaptionModule(plan), file = path.join(projectRoot, destination)
    const changed = !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content
    if (write && changed) fs.writeFileSync(file, content)
    const source = fs.readFileSync(path.join(projectRoot, sourcePath), 'utf8')
    const entries = registryCaptionOrigins(source, plan)
    const manifest = {schema: 'storyforge.i18n.registry-field-captions.v1',
      source: {path: sourcePath, sha256: hash(source)},
      runtime: {path: destination, sha256: hash(content)},
      generatorHash: hash(fs.readFileSync(fileURLToPath(import.meta.url))),
      locales: ['zh-CN','en','fr','de','it','es'], entries, consumers: REGISTRY_FIELD_CAPTION_CONSUMERS,
      retainedMachineAliases: plan.filter(row => row.retained), wholeProjectAccepted: false}
    const manifestContent = JSON.stringify(manifest, null, 2) + '\n', manifestFile = path.join(projectRoot, manifestPath)
    const manifestChanged = !fs.existsSync(manifestFile) || fs.readFileSync(manifestFile, 'utf8') !== manifestContent
    if (write && manifestChanged) fs.writeFileSync(manifestFile, manifestContent)
    return { fields: plan.length, readers: plan.filter(row => row.key).length, keys: new Set(plan.filter(row => row.key).map(row => row.key)).size, changed, manifestChanged, origins: entries.length, plan }
  } finally {
    try { if (server) await server.close() } finally { globalThis.fetch = originalFetch }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode) || process.argv.length !== 3) throw Error('I18N_REGISTRY_CAPTION_MODE_INVALID')
  const { fields, readers, keys, changed, manifestChanged, origins } = await generateRegistryFieldCaptions(root, mode === '--write')
  process.stdout.write(JSON.stringify({ fields, readers, keys, changed, manifestChanged, origins }) + '\n')
  if (mode === '--check' && (changed || manifestChanged)) process.exitCode = 1
}
