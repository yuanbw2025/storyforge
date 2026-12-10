import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { projectResourceRows } from './registered-project-copy.mjs'
import { formatMessage, messageParameters } from '../../src/i18n/message-contract.mjs'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const destination = 'src/i18n/registered-field-captions.ts'

/** Compiled registry metadata only. This never accepts authored records. */
export function registryCaptionPlan(fields, table) {
  const rows = projectResourceRows(table), ids = new Set()
  return fields.filter(field => field.labels?.length).map(field => {
    const id = field.target + '\0' + field.field, source = field.labels[0]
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
    if (row.row.slice(2).length !== 6 || row.row.slice(2).some(cell => typeof cell !== 'string' || !cell.trim())) {
      throw Error('I18N_REGISTRY_CAPTION_TRANSLATION_MISSING:' + field.target + '.' + field.field)
    }
    if (row.row.slice(2).some(cell => messageParameters(cell).length !== 0)) throw Error('I18N_REGISTRY_CAPTION_PARAMETERS_CHANGED')
    return { target: field.target, field: field.field, key: row.key, sourceHash: messageCatalogSourceHash(source), reference: row.reference }
  })
}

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

export async function generateRegistryFieldCaptions(projectRoot, write = false) {
  const originalFetch = globalThis.fetch
  let server
  try {
    globalThis.fetch = () => { throw Error('I18N_REGISTRY_CAPTION_UNEXPECTED_NETWORK') }
    server = await createServer({ configFile: false, root: projectRoot, appType: 'custom', logLevel: 'error',
      optimizeDeps: { noDiscovery: true, entries: [] }, ssr: { optimizeDeps: { noDiscovery: true, include: [] } },
      server: { middlewareMode: true, watch: null, hmr: false } })
    const { FIELD_REGISTRY } = await server.ssrLoadModule('/src/lib/registry/field-registry.ts')
    const table = JSON.parse(fs.readFileSync(path.join(projectRoot, 'i18n/translations.json'), 'utf8'))
    const plan = registryCaptionPlan(FIELD_REGISTRY, table), content = registryCaptionModule(plan), file = path.join(projectRoot, destination)
    const changed = !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content
    if (write && changed) fs.writeFileSync(file, content)
    return { fields: plan.length, readers: plan.filter(row => row.key).length, keys: new Set(plan.filter(row => row.key).map(row => row.key)).size, changed, plan }
  } finally {
    try { if (server) await server.close() } finally { globalThis.fetch = originalFetch }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mode = process.argv[2]
  if (!['--write', '--check'].includes(mode) || process.argv.length !== 3) throw Error('I18N_REGISTRY_CAPTION_MODE_INVALID')
  const { plan, ...report } = await generateRegistryFieldCaptions(root, mode === '--write')
  process.stdout.write(JSON.stringify(report) + '\n')
  if (mode === '--check' && report.changed) process.exitCode = 1
}
