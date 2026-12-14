import { isLangCode, type LangCode } from './catalog'
import { LocalizedDomainError } from './domain-error'
import type { MessageParams } from './types'
import type { ProductMediaKind, AiTownResidentStateV1, ProductionProductKindV1, ProductProductionCommandTypeV1, ProductProductionTaskLaneV1, ProductProductionBriefV3, ProductProductionSourceOptionsV1, ProductProductionSourceSelectionV1 } from '../lib/types'
import { displayTranslation, resolveCatalogMessage } from './core'
import m0 from './domains/product-production/zh-CN.json'
import m1 from './domains/product-production/en.json'
import m2 from './domains/product-production/fr.json'
import m3 from './domains/product-production/de.json'
import m4 from './domains/product-production/it.json'
import m5 from './domains/product-production/es.json'

export const PRODUCT_PRODUCTION_MESSAGES = { 'zh-CN': m0, 'en': m1, 'fr': m2, 'de': m3, 'it': m4, 'es': m5 }
export type ProductProductionKey = keyof typeof m0
export function productProductionText(locale: LangCode, key: ProductProductionKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(PRODUCT_PRODUCTION_MESSAGES, locale, key, params), { strict: import.meta.env.DEV })
}
/** Built-in text for a new town. Previously supplied settings keep their own values. */
export function aiTownDefaultText(locale: LangCode) {
  return {
    playerName: productProductionText(locale, 'direction45'),
    homeConcept: productProductionText(locale, 'direction46'),
    sharedProjectConcept: productProductionText(locale, 'direction49'),
  }
}
const moodKeys = {
  calm: 'townMoodCalm', bright: 'townMoodBright', tired: 'townMoodTired',
  uneasy: 'townMoodUneasy', upset: 'townMoodUpset',
} as const satisfies Record<AiTownResidentStateV1['mood'], ProductProductionKey>
export function aiTownMoodLabel(locale: LangCode, mood: AiTownResidentStateV1['mood']) {
  return productProductionText(locale, moodKeys[mood])
}

const mediaKeys = {
  background: 'mediaBackground', cg: 'mediaCg', ui: 'mediaInterface',
  'character-pose': 'mediaPose', 'character-expression': 'mediaExpression',
  bgm: 'mediaMusicTrack', ambience: 'mediaAmbientTrack', sfx: 'mediaEffectTrack', voice: 'mediaVoiceTrack',
} as const satisfies Record<ProductMediaKind, ProductProductionKey>
export function productMediaKindLabel(locale: LangCode, kind: ProductMediaKind) {
  return productProductionText(locale, mediaKeys[kind])
}
const text = productProductionText

export function productProductionLabels(locale: LangCode): Record<ProductionProductKindV1, string> {
  return {
  ttrpg: text(locale, 'ttrpgCampaignpack0'),
  'character-interaction': text(locale, 'characterInteraction1'),
  'ai-town': text(locale, 'epilogueAiTown2'),
  'text-adventure': text(locale, 'textAdventure3'),
  avg: text(locale, 'avgIncludingMedia4'),
  'text-open-world': text(locale, 'textOpenWorld5'),
  }
}

export function productProductionSourceFacets(locale: LangCode) {
  return [
  ['storySources', 'storyResourceKeys', text(locale, 'storySources6')],
  ['characters', 'characterResourceKeys', text(locale, 'characters7')],
  ['importantLocations', 'importantLocationResourceKeys', text(locale, 'locations8')],
  ['artifacts', 'artifactResourceKeys', text(locale, 'props9')],
  ['codexEntries', 'codexEntryResourceKeys', text(locale, 'loreFactions10')],
  ['storyArcs', 'storyArcResourceKeys', text(locale, 'storyArcs11')],
] as const satisfies ReadonlyArray<[
  keyof ProductProductionSourceOptionsV1,
  keyof ProductProductionSourceSelectionV1,
  string,
]>
}

export function productProductionSourceSummary(
  draft: ProductProductionBriefV3,
  options: ProductProductionSourceOptionsV1 | null,
  locale: LangCode,
): string {
  if (!options) return text(locale, 'semanticResources12', { p0: String(draft.source.selection.resourceKeys.length) })
  const selected = new Set(draft.source.selection.resourceKeys)
  return productProductionSourceFacets(locale).map(([optionField, , label]) => (
    `${label} ${options[optionField].filter(option => selected.has(option.resourceKey)).length}`
  )).join(' · ')
}

export function productProductionStatusLabel(value: string, locale: LangCode): string {
  const key = ({
    'revision-required': 'needsRevision', 'human-review-required': 'needsHumanReview',
    consulting: 'inConsultation13', 'brief-ready': 'awaitingAuthorization14', producing: 'inProduction15', paused: 'paused16',
    'preview-ready': 'previewAvailable17', released: 'released18', stopped: 'stopped19', failed: 'failed20', archived: 'archived21',
    authorized: 'authorized22', planning: 'planning23', building: 'building24', integrating: 'assembling25', validating: 'qualityChecking26',
    'release-ready': 'readyToRelease27', 'recovery-required': 'actionRequired28', cancelled: 'cancelled29',
    draft: 'draft30', superseded: 'superseded31',
    waiting: 'waitingForDependencies32', ready: 'readyToRun33', running: 'running34', 'retry-ready': 'awaitingRetry35', completed: 'completed36',
    blocked: 'blocked37', stale: 'oldEpoch38', 'verification-required': 'awaitingVerification39',
  } as Record<string, ProductProductionKey>)[value]
  return key ? text(locale, key) : value
}

export function productProductionArtifactLabel(key: string, locale: LangCode): string {
  const questScriptPart = /^content\.quest-script\.main\.act-([1-3])\.(single|multi)$/.exec(key)
  if (questScriptPart) return text(locale, 'actObjectiveQuestScript40', { p0: String(questScriptPart[1]), p1: String(questScriptPart[2] === 'single' ? text(locale, 'singleSolution41') : text(locale, 'multipleSolution42')) })
  const sceneScriptPart = /^content\.scene-script\.act-([1-3])\.part-([1-2])$/.exec(key)
  if (sceneScriptPart) return text(locale, 'actSceneProsePart43', { p0: String(sceneScriptPart[1]), p1: String(sceneScriptPart[2]) })
  const visualReviewBatch = /^quality\.visual-review\.batch-([1-9]\d*)$/.exec(key)
  if (visualReviewBatch) return text(locale, 'independentMultimodalVisualQualityReviewBatch44', { p0: String(visualReviewBatch[1]) })
  const messageKey = ({
    'design.game': 'productAndCoreLoopDesign45',
    'content.source-sufficiency': 'sourceSufficiencyAndAdaptationAudit46',
    'content.source-decision': 'authorSourceDecisionReceipt47',
    'content.story-bible': 'storyBible48',
    'content.cast-bible': 'castBibleAndRelationshipArcs49',
    'content.adventure-architecture': 'worldSpaceAndNarrativeArchitecture50',
    'content.narrative-arc-scenes': 'threeActsAndSceneCards51',
    'content.narrative-decision-plan': 'playerDecisionsAndCrossSceneConsequences52',
    'content.narrative-arc-plan': 'actLevelNarrativeArcsAndChoiceConsequences53',
    'content.main-quest-plan': 'mainQuestStagesAndTaskPlan54',
    'content.quest-script.supplemental': 'sideQuestAndRegionalEventScripts55',
    'content.quest-script': 'questScriptsAndResolutionRules56',
    'content.scene-script.act-1': 'actISceneProse57',
    'content.scene-script.act-2': 'actIiSceneProse58',
    'content.scene-script.act-3': 'actIiiSceneProse59',
    'content.dialogue-pass.act-1': 'actIDialogueVoiceAndKnowledgeBoundary60',
    'content.dialogue-pass.act-2': 'actIiDialogueVoiceAndKnowledgeBoundary61',
    'content.dialogue-pass.act-3': 'actIiiDialogueVoiceAndKnowledgeBoundary62',
    'content.narrative': 'mainAndBranchingNarrative63',
    'content.product-module': 'characterAttributesResourcesAndEquipmentSystems64',
    'content.adventure-side-quests': 'sideQuestPack65',
    'content.adventure-ambient-events': 'regionalAndRandomEventPack66',
    'quality.adventure-review': 'deterministicNarrativeQualitySummary67',
    'media.requirements': 'artRequirements68',
    'media.visual-bible': 'frozenVisualBibleAndCharacterAnchors69',
    'media.vision-preflight': 'realImageInputCapabilityPreflight70',
    'media.anchor-decision': 'authorConfirmationReceiptForCharacterVisualAnchors71',
    'media.audit': 'artRequirementsAssetsAndRuntimeReferenceAudit72',
    'runtime.package': 'assembledPlayableRuntimePackage73',
    'quality.autoplay': 'deterministicAutomatedPlaythroughReport74',
    'quality.visual-review': 'independentMultimodalVisualQualityReview75',
    'media.repair-feedback': 'visualQaPerImageRepairEvidence76',
    'quality.report': 'staticChecksAndAutomatedQualityReport77',
    'quality.playtest-plan': 'humanPlaytestingAndReleaseVerificationPlan78',
  } as Record<string, ProductProductionKey>)[key]
  return messageKey ? text(locale, messageKey) : key
}

export function productProductionTaskPresentation(taskKey: string, locale: LangCode): { label: string; owner: string } {
  const questScriptPart = /^content\.quest-script\.main\.act-([1-3])\.(single|multi)$/.exec(taskKey)
  if (questScriptPart) return {
    label: text(locale, 'actObjectiveScript79', { p0: String(questScriptPart[1]), p1: String(questScriptPart[2] === 'single' ? text(locale, 'singleSolution41') : text(locale, 'multipleSolution42')) }),
    owner: text(locale, 'questScriptEngineerActRun80', { p0: String(questScriptPart[1]), p1: String(questScriptPart[2] === 'single' ? text(locale, 'singleSolution41') : text(locale, 'multipleSolution42')) }),
  }
  const sceneScriptPart = /^content\.scene-script\.act-([1-3])\.part-([1-2])$/.exec(taskKey)
  if (sceneScriptPart) return {
    label: text(locale, 'actProse281', { p0: String(sceneScriptPart[1]), p1: String(sceneScriptPart[2]) }),
    owner: text(locale, 'sceneWriterActPartRun82', { p0: String(sceneScriptPart[1]), p1: String(sceneScriptPart[2]) }),
  }
  const narrativeReviewBatch = /^content\.adventure-quality-review\.(structure|act-([1-3]))$/.exec(taskKey)
  if (narrativeReviewBatch) return narrativeReviewBatch[1] === 'structure'
    ? {
        label: text(locale, 'professionalNarrativeStructureReview83'),
        owner: text(locale, 'continuityEditorCrossActStructureRun84'),
      }
    : {
        label: text(locale, 'actProfessionalNarrativeReview85', { p0: String(narrativeReviewBatch[2]) }),
        owner: text(locale, 'continuityEditorActRun86', { p0: String(narrativeReviewBatch[2]) }),
      }
  const visualReviewBatch = /^media\.visual-quality-review\.batch-([1-9]\d*)$/.exec(taskKey)
  if (visualReviewBatch) return {
    label: text(locale, 'visualQualityReviewBatch87', { p0: String(visualReviewBatch[1]) }),
    owner: text(locale, 'visualQaDirectorBatchRun88', { p0: String(visualReviewBatch[1]) }),
  }
  if (/^media\.visual\.\d{3}$/.test(taskKey)) return {
    label: text(locale, 'visualAsset89', { p0: String(Number(taskKey.slice(-3))) }),
    owner: text(locale, 'mediaProviderRecoverablePerItem90'),
  }
  if (/^media\.audio\.\d{3}$/.test(taskKey)) return {
    label: text(locale, 'audioAsset91', { p0: String(Number(taskKey.slice(-3))) }),
    owner: text(locale, 'mediaProviderRecoverablePerItem90'),
  }
  const exact = ({
    'content.source-sufficiency': ['sourceSufficiencyReview92', 'sourceAndAdaptationEditor93'],
    'source.author-gate': ['authorSourceDecisionGate94', 'deterministicGovernanceSystem95'],
    'content.design': ['productDesignAndProductionConstraints96', 'creativeDirector97'],
    'content.story-bible': ['storyBible48', 'storyArchitect98'],
    'content.cast-bible': ['castBibleAndRelationshipArcs49', 'castDirector99'],
    'content.adventure-architecture': ['spatialAndNarrativeArchitecture100', 'spatialDesigner101'],
    'content.product-module': ['attributesResourcesAndEquipmentSystems102', 'generalGameplayDesigner103'],
    'content.narrative-arc-scenes': ['threeActsAndSceneCards51', 'narrativeDesignerStructureRun104'],
    'content.narrative-decision-plan': ['playerDecisionsAndCrossSceneConsequences52', 'narrativeDesignerDecisionRun105'],
    'content.narrative-arc-plan': ['actLevelNarrativeArcsAndChoiceConsequences53', 'deterministicNarrativeArcAssembler106'],
    'content.main-quest-plan': ['mainQuestStagesAndObjectiveBreakdown107', 'mainQuestDesigner108'],
    'content.adventure-side-quests': ['sideQuestDesign109', 'sideQuestDesigner110'],
    'content.adventure-ambient-events': ['regionalAndRandomEventDesign111', 'storyletDesigner112'],
    'content.quest-script.supplemental': ['sideQuestAndEventScripts113', 'questScriptEngineerSupplementalContentRun114'],
    'content.quest-script': ['deterministicQuestScriptAssembly115', 'questScriptAssembler116'],
    'content.scene-script.act-1': ['sceneProse13117', 'actISceneWriter118'],
    'content.scene-script.act-2': ['sceneProse23119', 'actIiSceneWriter120'],
    'content.scene-script.act-3': ['sceneProse33121', 'actIiiSceneWriter122'],
    'content.dialogue-pass.act-1': ['dialogueReview13123', 'actIIndependentDialogueEditor124'],
    'content.dialogue-pass.act-2': ['dialogueReview23125', 'actIiIndependentDialogueEditor126'],
    'content.dialogue-pass.act-3': ['dialogueReview33127', 'actIiiIndependentDialogueEditor128'],
    'integration.narrative': ['deterministicThreeActNarrativeAssembly129', 'narrativeAssembler130'],
    'content.narrative': ['assembledMainAndBranchingNarrative131', 'narrativeAssembler130'],
    'content.adventure-quality-review': ['deterministicNarrativeQualitySummary67', 'deterministicQualityAggregator132'],
    'system.chat-config': ['dialogueMemoryAndInteractionRules133', 'productSystemConfiguration134'],
    'media.chat-context': ['characterAndSceneHandoffEvidence135', 'contentAndSystemHandoff136'],
    'media.chat-design': ['unifiedCharacterAndSceneDesign137', 'mediaDesign138'],
    'media.chat-review': ['verifyOriginalImagesAndNarrativePurpose139', 'mediaInspection140'],
    'media.chat-author-gate': ['confirmImagesAndUsageBindings141', 'authorConfirmation142'],
    'media.requirements': ['artRequirements68', 'artDirector143'],
    'media.visual-bible.compile': ['frozenVisualBibleAndCharacterAnchors69', 'deterministicVisualBibleCompiler144'],
    'media.vision-preflight': ['realImageInputCapabilityPreflight70', 'imageCapabilityAuditorIndependentRun145'],
    'media.anchor-author-gate': ['authorConfirmationOfCharacterVisualAnchors146', 'deterministicGovernanceSystem95'],
    'media.visual-quality-review': ['visualQualityReviewSummary147', 'deterministicVisualReviewAggregator148'],
    'media.visual': ['controlledImageGenerationAndAcceptance149', 'mediaProvider150'],
    'media.audio': ['controlledAudioGenerationAndAcceptance151', 'mediaProvider150'],
    'integration.package': ['deterministicGameAssembly152', 'runtimePackageCompiler153'],
    'qa.autoplay': ['deterministicRouteAndStatePlaythrough154', 'automatedPlaythroughRunner155'],
    'qa.release': ['staticChecksAndReleaseQualityGate156', 'deterministicQualitySystem157'],
    'qa.playtest-strategy': ['humanPlaytestingAndReleaseVerificationPlan78', 'independentPlaytestDirector158'],
  } as Record<string, [ProductProductionKey, ProductProductionKey]>)[taskKey]
  return exact ? { label: text(locale, exact[0]), owner: text(locale, exact[1]) } : { label: taskKey, owner: text(locale, 'registeredProductionRole159') }
}

/** Transient display data. Never store this in a Brief, run, artifact or export. */
export type ProductProductionUiText = string | Error | ProductProductionUiMessage | ProductProductionUiText[]
type ProductProductionUiParam = ProductProductionUiText | number | boolean | null | undefined
export interface ProductProductionUiMessage {
  readonly key: ProductProductionKey
  readonly params?: Readonly<Record<string, ProductProductionUiParam>>
}
export function productProductionMessage(key: ProductProductionKey, params?: Record<string, ProductProductionUiParam>): ProductProductionUiMessage {
  return Object.freeze({ key, ...(params ? { params: Object.freeze({ ...params }) } : {}) })
}
export function productProductionUiDisplay(value: ProductProductionUiText, locale: LangCode): string {
  if (typeof value === 'string') return value
  if (value instanceof Error) return productProductionFailureDisplay(value, locale)
  if (Array.isArray(value)) return value.map(part => productProductionUiDisplay(part, locale)).join('')
  const params = value.params && Object.fromEntries(Object.entries(value.params).map(([key, part]) => [key,
    typeof part === 'number' || typeof part === 'string' ? part
      : part == null || typeof part === 'boolean' ? String(part) : productProductionUiDisplay(part, locale),
  ]))
  return productProductionText(locale, value.key, params)
}
export class ProductProductionUiError extends LocalizedDomainError {
  constructor(readonly content: ProductProductionUiText, diagnostic?: unknown) {
    super(productProductionUiDisplay(content, 'zh-CN'), diagnostic)
  }
  formatNative(locale: LangCode): string {
    return typeof this.content === 'string'
      ? productProductionFailureDisplay(this.content, locale) : productProductionUiDisplay(this.content, locale)
  }
}
export function productProductionFailureDisplay(value: ProductProductionUiText, locale: LangCode): string {
  if (value instanceof LocalizedDomainError) return value.formatNative(locale)
  if (typeof value !== 'string' && !(value instanceof Error)) return productProductionUiDisplay(value, locale)
  if (locale === 'zh-CN') return typeof value === 'string' ? value : value.message
  return productProductionText(locale, 'operationFailed')
}
export function productProductionOriginalDiagnostic(value: ProductProductionUiText, locale: LangCode): string {
  if (locale === 'zh-CN') return ''
  if (value instanceof LocalizedDomainError) {
    if (value.diagnostic instanceof Error) return value.diagnostic.message
    if (typeof value.diagnostic === 'string') return value.diagnostic
    return value instanceof ProductProductionUiError && typeof value.content === 'string' ? value.content : ''
  }
  return value instanceof Error ? value.message : typeof value === 'string' ? value : ''
}

const mediaActionKeys = {
  'upload-replacement': 'mediaActionUpload', regenerate: 'mediaActionRegenerate', lock: 'mediaActionLock', unlock: 'mediaActionUnlock',
} as const satisfies Record<string, ProductProductionKey>
export function productProductionMediaActionMessage(action: keyof typeof mediaActionKeys): ProductProductionUiMessage {
  return productProductionMessage(mediaActionKeys[action])
}
export function productProductionMediaModeLabel(mode: 'text-only' | 'key-illustrations' | 'rich-illustrations', locale: LangCode): string {
  const keys = { 'text-only': 'textOnly432', 'key-illustrations': 'keyIllustrations', 'rich-illustrations': 'richIllustrations435' } as const
  return productProductionText(locale, keys[mode])
}

const commandKeys = {
  "create-intent": "commandCreateIntent",
  "create-text-open-world-intent": "commandCreateTextOpenWorldIntent",
  "save-brief-revision": "commandSaveBriefRevision",
  "save-text-open-world-creator-brief": "commandSaveTextOpenWorldCreatorBrief",
  "authorize-start": "commandAuthorizeStart",
  "adopt-avg-artifact": "commandAdoptAvgArtifact",
  "authorize-text-open-world-creator-start": "commandAuthorizeTextOpenWorldCreatorStart",
  "authorize-text-open-world-creator-repair": "commandAuthorizeTextOpenWorldCreatorRepair",
  "authorize-text-open-world-creator-media": "commandAuthorizeTextOpenWorldCreatorMedia",
  "authorize-text-open-world-creator-budget-recovery": "commandAuthorizeTextOpenWorldCreatorBudgetRecovery",
  "pause": "commandPause",
  "resume": "commandResume",
  "stop": "commandStop",
  "resolve-blocker": "commandResolveBlocker",
  "book-original-response": "commandBookOriginalResponse",
  "book-local-no-dispatch": "commandBookLocalNoDispatch",
  "request-preview": "commandRequestPreview",
  "revise-media-asset": "commandReviseMediaAsset",
  "revise-media-assets": "commandReviseMediaAssets",
  "revise-text-content": "commandReviseTextContent",
  "publish": "commandPublish",
  "evolve": "commandEvolve",
  "archive": "commandArchive",
  "restore": "commandRestore"
} as const satisfies Record<ProductProductionCommandTypeV1, ProductProductionKey>

export function productProductionCommandLabel(code: string, locale: LangCode): string {
  const key = Object.prototype.hasOwnProperty.call(commandKeys, code) ? commandKeys[code as keyof typeof commandKeys] : undefined
  return key ? text(locale, key) : code
}

export function productProductionLaneLabel(code: string, locale: LangCode): string {
  const keys: Record<ProductProductionTaskLaneV1, ProductProductionKey> = { planning: 'planHeading', content: 'production763', visual: 'production765', audio: 'production766', integration: 'production767', qa: 'qualityHeading' }
  return Object.prototype.hasOwnProperty.call(keys, code) ? text(locale, keys[code as ProductProductionTaskLaneV1]) : code
}

const visualLabelKeys: Record<string, ProductProductionKey> = {
  accept: 'visualAccept', revise: 'visualRevise', replace: 'visualReplace',
  'human-review': 'visualHumanReview', 'not-applicable-text-fallback': 'visualTextFallback',
  requirementFit: 'visualRequirementFit', identityContinuity: 'visualIdentityContinuity',
  styleContinuity: 'visualStyleContinuity', composition: 'visualComposition',
  technicalCleanliness: 'visualTechnicalCleanliness', identity: 'visualIdentity', setting: 'visualSetting',
  style: 'visualStyle', spoiler: 'visualSpoiler', artifact: 'visualArtifact', text: 'visualText',
  accessibility: 'visualAccessibility', blocking: 'blockingIssue', warning: 'production726',
  background: 'mediaBackground', portrait: 'mediaPortrait', cg: 'mediaCg', cover: 'mediaCover',
  item: 'mediaItem', icon: 'mediaIcon',
}
export function productProductionVisualLabel(code: string, locale: LangCode): string {
  return Object.prototype.hasOwnProperty.call(visualLabelKeys, code) ? text(locale, visualLabelKeys[code]) : code
}

/** Closed technical metadata; never a separate user-facing language setting. */
export function parseProductInstructionLocaleV1(value: unknown): LangCode {
  if (!isLangCode(value)) throw new ProductProductionUiError(productProductionMessage('unsupportedInstructionLocale', { p0: String(value) }))
  return value
}
