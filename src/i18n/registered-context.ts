import { createMessageDomainLocaleService } from './message-domain'
import type { LangCode } from './catalog'
import type { RegisteredContextTranslator } from './registered-context-source'
import source from './domains/registered-context/zh-CN.json'
import manifest from './catalog-source-hashes.json'
import { outlineRulesGenerationTranslator } from './outline-rules-generation-source'
import { prepareProjectCopyLocale, projectCopyTranslator } from './project-copy'
import { hasRegisteredSourceLabelV1, registeredSourceLabelTextV1 } from './registered-source-labels.generated'

const DOMAIN = 'domain:registered-context'
export const REGISTERED_CONTEXT_SOURCE_HASH = manifest.catalogs[DOMAIN].sourceHash

/** Existing API retained for source-contract regression fixtures. */
export function createRegisteredContextLocaleService(chinese: unknown, sourceManifest: unknown, load: () => Promise<Record<LangCode, unknown>>): { prepare(locale: LangCode): Promise<void>; translator(locale: LangCode): RegisteredContextTranslator } {
  return createMessageDomainLocaleService(DOMAIN, chinese, sourceManifest, load)
}

const service = createRegisteredContextLocaleService(source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./registered-context-catalogs')).REGISTERED_CONTEXT_CATALOGS)
export async function prepareRegisteredContextLocale(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProjectCopyLocale(locale)])
}
export const registeredContextTranslator: (locale: LangCode) => RegisteredContextTranslator = service.translator

/** Known registry labels use the master table; unknown extension labels remain caller-owned. */
export function registeredContextSourceLabel(key: string, locale: LangCode, fallback: string): string {
  if (!hasRegisteredSourceLabelV1(key)) return fallback
  const t = registeredContextTranslator(locale)
  switch (key) {
    case 'avg.authoring': return t('labelAvgAuthoring')
    case 'product-production.brief': return t('labelProductionBrief')
    case 'product-production.artifact-inputs': return t('labelProductionArtifacts')
    case 'product-production.repair-feedback': return t('labelProductionRepair')
    case 'characters': return outlineRulesGenerationTranslator(locale)('sourceLabelCharacters')
    case 'targetCharacter': return outlineRulesGenerationTranslator(locale)('sourceLabelTarget')
    case 'manualText': return outlineRulesGenerationTranslator(locale)('sourceLabelManual')
    case 'characterDrivenPlan': return outlineRulesGenerationTranslator(locale)('sourceLabelPlan')
    case 'creativeRules': return outlineRulesGenerationTranslator(locale)('sourceLabelRules')
    case 'inspirationWorkspace': return t('labelInspirationWorkspace')
    case 'workStatus': return t('labelWorkStatus')
    case 'worldGroups': return t('labelWorldGroups')
    case 'worldRules': return t('labelWorldRules')
    case 'worldview': return t('labelWorldview')
    case 'activeNarrativeBlueprint': return t('labelStateBlueprint')
    case 'powerSystem': return t('labelStatePower')
    case 'cultivationProgress': return t('labelStateProgress')
    case 'historical': return t('labelStateHistorical')
    case 'locations': return t('labelStateLocations')
    case 'historyAgentBaseline': return t('labelHistoryAgentBaseline')
    case 'storyCore': return t('labelStoryCore')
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
    case 'constitutionScanSources': return projectCopyTranslator(locale).text('/source_f38d1aaecc3609076a201ca0')
    case 'styleLearningBaseline': return projectCopyTranslator(locale).text('/source_50b3c0264262758b8f577cdf')
    case 'workAuthoringIntent': return t('labelWorkIntent')
    default: return registeredSourceLabelTextV1(locale, key)
  }
}
