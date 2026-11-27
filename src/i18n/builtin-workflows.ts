import type { PromptWorkflow } from '../lib/types/workflow'
import type { WorkflowSeed } from '../lib/ai/workflow-seeds'
import { builtinWorkflowContentSignature } from '../lib/ai/builtin-workflow-signature'
import { LocalizedMessageError } from './message-error'
import { isLangCode, type LangCode } from './catalog'
import { assertWorkflowTranslation, parseWorkflowResource, type WorkflowTranslationResource } from './workflow-contract.mjs'
import manifest from '../lib/ai/builtin-workflow-identities.json'
import catalog from './workflows/catalog.json'

const loaders = {
  en: () => import('./workflows/en.json'), fr: () => import('./workflows/fr.json'),
  de: () => import('./workflows/de.json'), it: () => import('./workflows/it.json'), es: () => import('./workflows/es.json'),
}
interface Source { seed: WorkflowSeed; hash: string; signature: string }

export class WorkflowTranslationError extends LocalizedMessageError {
  constructor(locale: LangCode, assetId?: string, cause?: unknown) {
    super(locale, assetId ? 'workflowLibrary.translationUnavailable' : 'workflowLibrary.translationLoadFailed', assetId ? { id: assetId } : undefined, cause)
  }
}

export function createBuiltinWorkflowLocalizer(options: {
  loadSources: () => Promise<readonly { seed: WorkflowSeed; hash: string }[]>
  loadLocale: (locale: Exclude<LangCode, 'zh-CN'>) => Promise<unknown>
}) {
  let sources: Map<string, Source> | undefined
  let sourceWork: Promise<Map<string, Source>> | undefined
  const prepared = new Map<LangCode, WorkflowTranslationResource>()
  const loading = new Map<LangCode, Promise<void>>()
  const loadSources = () => sourceWork ??= options.loadSources().then(rows => {
    const result = new Map<string, Source>()
    for (const row of rows) {
      if (result.has(row.seed.assetId)) throw new Error('I18N_WORKFLOW_SOURCE_DUPLICATE')
      result.set(row.seed.assetId, { ...row, signature: builtinWorkflowContentSignature(row.seed) })
    }
    if ([...result.keys()].sort().join('|') !== Object.keys(catalog.entries).sort().join('|')) throw new Error('I18N_WORKFLOW_SOURCE_CATALOG')
    sources = result
    return result
  }).catch(error => { sourceWork = undefined; throw error })

  const prepare = (locale: LangCode): Promise<void> => {
    if (locale === 'zh-CN' || prepared.has(locale)) return Promise.resolve()
    if (!isLangCode(locale)) return Promise.reject(new Error('I18N_UNSUPPORTED_LOCALE'))
    const previous = loading.get(locale)
    if (previous) return previous
    const work = (async () => {
      const [originals, value] = await Promise.all([loadSources(), options.loadLocale(locale)])
      const resource = parseWorkflowResource(value, catalog, locale)
      for (const [id, entry] of Object.entries(resource.entries)) {
        const original = originals.get(id)
        if (!original) throw new Error('I18N_WORKFLOW_SOURCE_MISSING')
        assertWorkflowTranslation(original.seed, entry, original.hash)
      }
      prepared.set(locale, resource)
    })().catch(cause => { throw new WorkflowTranslationError(locale, undefined, cause) }).finally(() => { loading.delete(locale) })
    loading.set(locale, work)
    return work
  }

  const resolve = (row: PromptWorkflow, locale: LangCode): PromptWorkflow => {
    if (locale === 'zh-CN' || row.scope !== 'system') return row
    if (row.assetId && !Object.prototype.hasOwnProperty.call(manifest, row.assetId)) return row
    if (!row.assetId && !Object.values(manifest).some(entry => entry.legacyNames.includes(row.name))) return row
    if (!sources || !prepared.has(locale)) throw new WorkflowTranslationError(locale)
    let signature: string
    try { signature = builtinWorkflowContentSignature(row) } catch { return row } // Retain a legacy/author graph for explicit recovery.
    const original = row.assetId ? sources.get(row.assetId) : [...sources.values()].find(source => source.signature === signature)
    if (!original || original.signature !== signature) return row
    const entry = prepared.get(locale)!.entries[original.seed.assetId]
    if (!entry) throw new WorkflowTranslationError(locale, original.seed.assetId)
    const localized = structuredClone(row)
    localized.name = entry.name
    localized.description = entry.description
    localized.steps = localized.steps.map((step, index) => {
      const text = entry.steps[index]!
      return { ...step, label: text.label, ...(text.userHint === undefined ? {} : { userHint: text.userHint }) }
    })
    return localized
  }
  return { prepare, resolve }
}

const localizer = createBuiltinWorkflowLocalizer({
  loadSources: async () => {
    const [{ SYSTEM_WORKFLOW_SEEDS }, { builtinWorkflowContentHash }] = await Promise.all([
      import('../lib/ai/workflow-seeds'), import('../lib/ai/builtin-workflow-content'),
    ])
    return SYSTEM_WORKFLOW_SEEDS.map(seed => ({ seed, hash: builtinWorkflowContentHash(seed) }))
  },
  loadLocale: async locale => (await loaders[locale]()).default,
})
export const prepareBuiltinWorkflowLocale = localizer.prepare
export const resolveBuiltinWorkflow = localizer.resolve
export function builtinWorkflowView(row: PromptWorkflow, locale: LangCode) {
  try { return { workflow: resolveBuiltinWorkflow(row, locale), issue: null } }
  catch (error) {
    if (!(error instanceof WorkflowTranslationError)) throw error
    return { workflow: null, issue: error.message }
  }
}
