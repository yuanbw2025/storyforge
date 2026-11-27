import type { LangCode } from './catalog'
import { isLangCode, SUPPORTED_LOCALES } from './catalog'
import { MessageContractError, resolveCatalogMessage, validateMessageCatalogs } from './core'
import type { MessageParams } from './types'
import { LocalizedMessageError } from './message-error'
import { validateCatalogSourceHashes } from './catalog-source-contract.mjs'
import { parseTaskLengthPlanV1 } from '../lib/ai/author-length-intent'
import type { TaskLengthPlanV1 } from '../lib/types/agent-run'
import manifest from './catalog-source-hashes.json'
import zhCN from './domains/prose-generation/zh-CN.json'

export type ProseGenerationKey = keyof typeof zhCN
const DOMAIN = 'domain:prose-generation'

/** Source-language compatibility never depends on unfinished foreign resources.
 * Foreign instructions must match the current actual source before use. */
export function createProseGenerationTranslator(catalogs: Record<LangCode, unknown>, sourceManifest: unknown) {
  let prepared = false
  return (locale: LangCode, key: ProseGenerationKey, params?: MessageParams): string => {
    if (locale !== 'zh-CN' && !prepared) {
      try { validateCatalogSourceHashes(sourceManifest, { [DOMAIN]: catalogs }, SUPPORTED_LOCALES) }
      catch (cause) { throw new LocalizedMessageError(locale, 'promptLibrary.translationLoadFailed', undefined, cause) }
      prepared = true
    }
    return resolveCatalogMessage(catalogs, locale, key, params)
  }
}

/** Shared asynchronous preparation installs only a complete validated resource.
 * A failed load leaves the original Chinese source usable and can be retried. */
export function createProseGenerationLocaleService(source: unknown, sourceManifest: unknown, load: () => Promise<Record<LangCode, unknown>>) {
  const catalogs: Record<LangCode, unknown> = { 'zh-CN': source, en: undefined, fr: undefined, de: undefined, it: undefined, es: undefined }
  let loaded = false
  let loading: Promise<void> | undefined
  const prepare = async (locale: LangCode): Promise<void> => {
    if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), DOMAIN)
    if (locale === 'zh-CN' || loaded) return
    try {
      loading ??= load().then(resources => {
        validateCatalogSourceHashes(sourceManifest, { [DOMAIN]: resources }, SUPPORTED_LOCALES)
        const issues = validateMessageCatalogs(resources, SUPPORTED_LOCALES)
        if (issues.length) throw new MessageContractError(issues[0].code, issues[0].locale, issues[0].key)
        for (const code of SUPPORTED_LOCALES) {
          if (code !== 'zh-CN' && /\p{Script=Han}/u.test(JSON.stringify(resources[code]))) throw new MessageContractError('I18N_UNTRANSLATED_INSTRUCTION', code, DOMAIN)
        }
        // The source in the lazy module must be the same source already used by
        // legacy requests; a late load cannot replace it with another dictionary.
        validateCatalogSourceHashes(sourceManifest, { [DOMAIN]: { ...resources, 'zh-CN': source } }, SUPPORTED_LOCALES)
        Object.assign(catalogs, resources)
        loaded = true
      }).finally(() => { loading = undefined })
      await loading
    } catch (cause) { throw new LocalizedMessageError(locale, 'promptLibrary.translationLoadFailed', undefined, cause) }
  }
  return { prepare, translate: createProseGenerationTranslator(catalogs, sourceManifest) }
}

const service = createProseGenerationLocaleService(zhCN, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./prose-generation-catalogs')).PROSE_GENERATION_CATALOGS)
export const prepareProseGenerationLocale = service.prepare
export const translateProseGeneration = service.translate

export class ProseGenerationError extends Error {
  constructor(locale: LangCode, readonly key: 'planMismatch' | 'planInvalid', readonly cause?: unknown) {
    super(translateProseGeneration(locale, key))
  }
}

/** Render the existing verified counting contract; never create a new plan,
 * alter the UTF16 counter, reinterpret its numbers as words or rewrite history. */
export function describeProseLengthPlan(locale: LangCode, value: TaskLengthPlanV1): string {
  let plan: TaskLengthPlanV1
  try { plan = parseTaskLengthPlanV1(value) }
  catch (cause) { throw new ProseGenerationError(locale, 'planInvalid', cause) }
  const text = (key: ProseGenerationKey, params?: MessageParams) => translateProseGeneration(locale, key, params)
  const unit = text(plan.basis === 'additional-text' ? 'unitAdditional' : 'unitFinal')
  if (plan.mode === 'automatic') {
    const parts = plan.components.map(part => text('componentLine', { key: part.componentKey,
      description: part.referenceWords === null ? text('componentNatural') : text('componentReference', { count: String(part.referenceWords) }) }))
    return text('automaticDescription', {
      reference: plan.referenceWords === null ? '' : text('automaticReference', { unit, count: String(plan.referenceWords) }),
      components: parts.length ? text('components', { components: parts.join(text('componentJoin')) }) : '',
    })
  }
  const bounds = plan.intent.acceptance
  const range = plan.intent.quantifier === 'exact' ? text('lengthExact', { count: String(plan.intent.targetWords) })
    : bounds.minWords === null ? text('lengthMax', { count: String(bounds.maxWords) })
      : bounds.maxWords === null ? text('lengthMin', { count: String(bounds.minWords) })
        : text('lengthRange', { min: String(bounds.minWords), max: String(bounds.maxWords) })
  return text('explicitDescription', { unit, range })
}
