import { LocalizedMessageError } from './message-error'
import { isLangCode, SUPPORTED_LOCALES, type LangCode } from './catalog'
import { formatMessage, MessageContractError, validateMessageCatalogs } from './message-contract.mjs'
import { validateCatalogSourceHashes } from './catalog-source-contract.mjs'
import type { RegisteredContextTranslator } from './registered-context-source'
import source from './domains/registered-context/zh-CN.json'
import manifest from './catalog-source-hashes.json'

const DOMAIN = 'domain:registered-context'
export const REGISTERED_CONTEXT_SOURCE_HASH = manifest.catalogs[DOMAIN].sourceHash

/** Validate all six resources before publishing any foreign renderer. Callers
 * pass a captured locale; this boundary never reads a mutable UI preference. */
export function createRegisteredContextLocaleService(
  chinese: unknown,
  sourceManifest: unknown,
  load: () => Promise<Record<LangCode, unknown>>,
) {
  let catalogs: Record<LangCode, unknown> = { 'zh-CN': chinese, en: undefined, fr: undefined, de: undefined, it: undefined, es: undefined }
  let ready = false
  let loading: Promise<void> | undefined
  function check(locale: LangCode) {
    if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), DOMAIN)
  }
  return {
    async prepare(locale: LangCode): Promise<void> {
      check(locale)
      if (locale === 'zh-CN' || ready) return
      try {
        loading ??= load().then(resources => {
          validateCatalogSourceHashes(sourceManifest, { [DOMAIN]: resources }, SUPPORTED_LOCALES)
          const issues = validateMessageCatalogs(resources, SUPPORTED_LOCALES)
          if (issues.length) throw new MessageContractError(issues[0].code, issues[0].locale, issues[0].key)
          for (const code of SUPPORTED_LOCALES) {
            if (code !== 'zh-CN' && /\p{Script=Han}/u.test(JSON.stringify(resources[code]))) {
              throw new MessageContractError('I18N_UNTRANSLATED_RESOURCE', code, DOMAIN)
            }
          }
          catalogs = resources
          ready = true
        }).finally(() => { loading = undefined })
        await loading
      } catch (cause) {
        throw new LocalizedMessageError(locale, 'promptLibrary.translationLoadFailed', undefined, cause)
      }
    },
    translator(locale: LangCode): RegisteredContextTranslator {
      check(locale)
      if (locale !== 'zh-CN' && !ready) throw new LocalizedMessageError(locale, 'promptLibrary.translationLoadFailed')
      // Retain the exact validated resource, independent of later global choices.
      const resource = catalogs[locale] as Record<string, unknown>
      return (key, params) => formatMessage(locale, key, resource[key], params)
    },
  }
}

const service = createRegisteredContextLocaleService(source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./registered-context-catalogs')).REGISTERED_CONTEXT_CATALOGS)
export const prepareRegisteredContextLocale = service.prepare
export const registeredContextTranslator = service.translator

/** Only these readers are migrated so far; other labels stay in the work ledger. */
export function registeredContextSourceLabel(key: string, locale: LangCode, fallback: string): string {
  const t = registeredContextTranslator(locale)
  switch (key) {
    case 'currentFacts': return t('labelCurrentFacts')
    case 'characterFacts': return t('labelCharacterFacts')
    case 'consistencyDossier': return t('labelDossier')
    case 'outlineSummaries': return t('labelOutlineAnalysis')
    case 'writtenChapters': return t('labelWrittenAnalysis')
    case 'writtenChapterProgress': return t('labelWrittenProgress')
    case 'chapterOutline': return t('labelChapterOutline')
    case 'adjacentChapterOutlines': return t('labelAdjacentOutline')
    case 'existingVolumeOutlines': return t('labelVolumeOutline')
    case 'detailedOutline': return t('labelDetailedOutline')
    case 'previousChapterEnding': return t('labelPreviousEnding')
    case 'chapterContinuityHandoff': return t('labelContinuityHandoff')
    case 'previousPlanReconciliation': return t('labelPlanReconciliation')
    case 'recentChapterSummaries': return t('labelRecentSummaries')
    case 'canonAssertions': return t('labelCanon')
    case 'heldItems': return t('labelHeld')
    case 'itemLedger': return t('labelLedger')
    case 'characterKnowledge': return t('labelKnowledge')
    case 'retrievedPassages': return t('labelRetrieved')
    case 'characterPassages': return t('labelCharacterPassages')
    case 'storyTimeline': return t('labelStoryTimeline')
    case 'storyTimelineTarget': return t('labelTimelineTarget')
    case 'characterRelations': return t('labelRelations')
    case 'storyArcs': return t('labelStoryArcs')
    case 'storylineProgress': return t('labelStoryProgress')
    case 'foreshadows': return t('labelForeshadows')
    case 'ragSelection': return t('labelRagSelection')
    case 'workAuthoringIntent': return t('labelWorkIntent')
    default: return fallback
  }
}
