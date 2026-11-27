import type { PromptTemplate } from '../lib/types/prompt'
import type { PromptSeed } from '../lib/ai/prompt-seed-type'
import { builtinPromptContentSignature } from '../lib/ai/builtin-prompt-signature'
import { translate } from './core'
import { isLangCode, type LangCode } from './catalog'
import { assertPromptTranslation, parsePromptResource, type PromptTranslationResource } from './prompt-contract.mjs'
import catalog from './prompts/catalog.json'

interface Source { seed: PromptSeed; signature: string; hash: string }
const loaders = {
  en: () => import('./prompts/en.json'), fr: () => import('./prompts/fr.json'),
  de: () => import('./prompts/de.json'), it: () => import('./prompts/it.json'), es: () => import('./prompts/es.json'),
}

/** A resource failure never authorizes a Chinese seed or a different template. */
export class PromptTranslationError extends Error {
  constructor(readonly locale: LangCode, readonly assetId?: string) {
    super(assetId ? translate(locale, 'promptLibrary.translationUnavailable', { id: assetId })
      : translate(locale, 'promptLibrary.translationLoadFailed'))
  }
}

export function createBuiltinPromptLocalizer(options: {
  loadSources: () => Promise<readonly { seed: PromptSeed; hash: string }[]>
  loadLocale: (locale: Exclude<LangCode, 'zh-CN'>) => Promise<unknown>
}) {
  let sources: Map<string, Source> | undefined
  let sourceWork: Promise<Map<string, Source>> | undefined
  const prepared = new Map<LangCode, PromptTranslationResource>()
  const loading = new Map<LangCode, Promise<void>>()

  const loadSources = () => sourceWork ??= options.loadSources().then(rows => {
    const result = new Map<string, Source>()
    for (const { seed, hash } of rows) {
      if (result.has(seed.assetId)) throw new Error('I18N_PROMPT_SOURCE_DUPLICATE')
      result.set(seed.assetId, { seed, hash, signature: builtinPromptContentSignature(seed) })
    }
    sources = result
    return result
  }).catch(error => { sourceWork = undefined; throw error })

  const prepare = (locale: LangCode): Promise<void> => {
    if (locale === 'zh-CN' || prepared.has(locale)) return Promise.resolve()
    if (!isLangCode(locale)) return Promise.reject(new Error('I18N_UNSUPPORTED_LOCALE'))
    const existing = loading.get(locale)
    if (existing) return existing
    const work = (async () => {
      const [source, data] = await Promise.all([loadSources(), options.loadLocale(locale)])
      const resource = parsePromptResource(data, catalog, locale)
      for (const [id, entry] of Object.entries(resource.entries)) {
        const original = source.get(id)
        if (!original) throw new Error('I18N_PROMPT_SOURCE_MISSING')
        assertPromptTranslation(original.seed, entry, original.hash)
      }
      // Install only after every entry validates. An unsuccessful retry cannot
      // replace an already prepared dictionary with a partial resource.
      prepared.set(locale, resource)
    })().catch(() => { throw new PromptTranslationError(locale) }).finally(() => { loading.delete(locale) })
    loading.set(locale, work)
    return work
  }

  const resolve = (row: PromptTemplate, locale: LangCode): PromptTemplate => {
    if (locale === 'zh-CN' || row.scope === 'user') return row
    const resource = prepared.get(locale)
    if (!sources || !resource) throw new PromptTranslationError(locale)
    const signature = builtinPromptContentSignature(row)
    const source = row.assetId ? sources.get(row.assetId) : [...sources.values()].find(item => item.signature === signature)
    // Unknown prior rows and any authored edits remain their original content.
    if (!source || signature !== source.signature) return row
    const entry = resource.entries[source.seed.assetId]
    if (!entry) throw new PromptTranslationError(locale, source.seed.assetId)
    // Only source-compatible text is substituted; identity, timestamps, active
    // choice and parent lineage always come from the original row.
    return { ...row, ...structuredClone(entry.template), id: row.id, scope: row.scope, parentId: row.parentId,
      isActive: row.isActive, createdAt: row.createdAt, updatedAt: row.updatedAt }
  }
  return { prepare, resolve }
}

const localizer = createBuiltinPromptLocalizer({
  loadSources: async () => {
    const [{ SYSTEM_PROMPT_SEEDS }, { NOVEL_CONTENT_PROMPT_SEEDS }, { CRAFT_PROMPT_SEEDS }, { builtinPromptContentHash }] = await Promise.all([
      import('../lib/ai/prompt-seeds'), import('../lib/ai/prompt-seeds-novel'),
      import('../lib/ai/prompt-seeds-craft'), import('../lib/ai/builtin-prompt-content'),
    ])
    return Promise.all([...SYSTEM_PROMPT_SEEDS, ...NOVEL_CONTENT_PROMPT_SEEDS, ...CRAFT_PROMPT_SEEDS]
      .map(async seed => ({ seed, hash: await builtinPromptContentHash(seed) })))
  },
  loadLocale: async locale => (await loaders[locale]()).default,
})

export const prepareBuiltinPromptLocale = localizer.prepare
export const resolveBuiltinPrompt = localizer.resolve

/** The original is never replaced with a display-only unavailable placeholder. */
export function builtinPromptView(row: PromptTemplate, locale: LangCode) {
  try { return { template: resolveBuiltinPrompt(row, locale), issue: null } }
  catch (error) {
    if (!(error instanceof PromptTranslationError)) throw error
    return { template: null, issue: error.message }
  }
}
