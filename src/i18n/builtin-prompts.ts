import type { PromptTemplate } from '../lib/types/prompt'
import type { PromptSeed } from '../lib/ai/prompt-seed-type'
import { builtinPromptContentSignature } from '../lib/ai/builtin-prompt-signature'
import { canonicalContentSignature } from './content-signature'
import { translate } from './core'
import { isLangCode, type LangCode } from './catalog'
import { assertPromptTranslation, parsePromptResource, type PromptTranslationResource } from './prompt-contract.mjs'
import catalog from './prompts/catalog.json'

interface Source { seed: PromptSeed; signature: string; legacySignature: string; hash: string }

/** Example curation, display metadata and model settings do not edit built-in
 * instructions. The instruction body and generation controls must still match
 * the registered asset source exactly; authored metadata is projected separately. */
function instructionSignature(row: Partial<PromptTemplate>): string {
  const { examples: _examples, name: _name, description: _description, modelOverride: _model, ...body } = row
  return builtinPromptContentSignature(body)
}
/** Rows without a registered asset identity still need the original metadata
 * witness. Do not infer ownership from an unknown author's copied body. */
function legacyInstructionSignature(row: Partial<PromptTemplate>): string {
  const { examples: _examples, ...body } = row
  return builtinPromptContentSignature(body)
}

function projectExamples(row: PromptTemplate, source: PromptSeed, native: Partial<PromptTemplate>) {
  if (row.examples === undefined) return undefined
  const examples = structuredClone(row.examples)
  for (const kind of ['good', 'bad'] as const) {
    if (!examples[kind]) continue
    examples[kind] = examples[kind].map(example => {
      const index = source.examples?.[kind]?.findIndex(original =>
        canonicalContentSignature(original) === canonicalContentSignature(example)) ?? -1
      // Only an exact shipped example is translated. Added/edited author
      // examples, including their notes, order and identity, remain verbatim.
      return index >= 0 && native.examples?.[kind]?.[index]
        ? structuredClone(native.examples[kind][index]) : example
    })
  }
  return examples
}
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
      result.set(seed.assetId, { seed, hash, signature: instructionSignature(seed), legacySignature: legacyInstructionSignature(seed) })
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
    const signature = instructionSignature(row)
    const candidates = row.assetId ? [sources.get(row.assetId)].filter((item): item is Source => !!item)
      : [...sources.values()].filter(item => item.legacySignature === legacyInstructionSignature(row))
    const source = candidates.length === 1 ? candidates[0] : undefined
    // Unknown prior rows and any authored edits remain their original content.
    if (!source || signature !== source.signature) return row
    const entry = resource.entries[source.seed.assetId]
    if (!entry) throw new PromptTranslationError(locale, source.seed.assetId)
    // Only source-compatible text is substituted; identity, timestamps, active
    // choice and parent lineage always come from the original row.
    const result = { ...row, ...structuredClone(entry.template), id: row.id, scope: row.scope, parentId: row.parentId,
      name: row.name === source.seed.name ? entry.template.name : row.name,
      description: row.description === source.seed.description ? entry.template.description : row.description,
      isActive: row.isActive, createdAt: row.createdAt, updatedAt: row.updatedAt }
    delete result.modelOverride
    if (row.modelOverride !== undefined) result.modelOverride = structuredClone(row.modelOverride)
    delete result.examples
    const examples = projectExamples(row, source.seed, entry.template)
    if (examples !== undefined) result.examples = examples
    return result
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
