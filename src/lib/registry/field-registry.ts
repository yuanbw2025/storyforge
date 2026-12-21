import { CHARACTER_NAME_INPUT_ALIAS, CHARACTER_PROFILE_RACE_INPUT_ALIAS } from './character-input-aliases'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** FIELD_REGISTRY · 当前 AI/结构化采纳允许写入字段的单一事实源。 */
import type { FieldSpec } from './types'
import {parseChatAuthoringSettings} from '../character-interaction/authoring-contract'
import {parseChatRoleProfileSetV1} from '../character-interaction/role-profile'
import {parseChatSourceUnitSetV1} from '../character-interaction/source-unit-authorization'
import { PROJECT_TABLES } from './project-tables'
import { parseNarrativeDomainFieldV1 } from '../narrative-domain/codec'
import { parseSystemFictionElementsV1 } from '../prose/system-fiction-contract'
import { normalizeDetailedScenes } from '../types/detailed-outline'
import { validateStateFields } from '../types/state-card'
import { parseLocationTagsV1, readLocationTagsV1 } from '../types/location'
import { assertChapterContentV1 } from '../types/outline'

const trimString = (val: unknown): unknown =>
  typeof val === 'string' ? val.trim() : val

function text(target: string, field: string, labels?: string[]): FieldSpec {
  return { target, field, type: 'string', labels, sanitize: trimString }
}

function longtext(target: string, field: string, labels?: string[]): FieldSpec {
  return { target, field, type: 'longtext', labels, sanitize: trimString }
}

function num(target: string, field: string, labels?: string[]): FieldSpec {
  return { target, field, type: 'number', labels }
}

function bool(target: string, field: string, labels?: string[]): FieldSpec {
  return { target, field, type: 'boolean', labels }
}

function json(target: string, field: string, labels?: string[]): FieldSpec {
  return { target, field, type: 'json', labels }
}

/** IndexedDB 原生对象字段（区别于以 JSON string 存储的 json 字段）。 */
function object(target: string, field: string, labels?: string[]): FieldSpec {
  return { target, field, type: 'object', labels }
}

function arr(target: string, field: string, labels?: string[]): FieldSpec {
  return { target, field, type: 'array', labels }
}

function enumeration(
  target: string,
  field: string,
  enums: string[],
  labels?: string[],
): FieldSpec {
  return { target, field, type: 'enum', enums, labels, sanitize: trimString }
}

const ALL_WORLDVIEW_FIELD_MODES = ['expand', 'rewrite', 'polish'] as const

/**
 * WE-1 single source for the generatable world-foundation surface. The entries
 * are FIELD_REGISTRY specs themselves, so adding or removing a capability also
 * changes Skill coverage, Gateway required targets and parameterized guards.
 */
export const WORLDVIEW_GENERATABLE_FIELD_SPECS = [
  {
    target: 'worldviews', field: 'worldOrigin', type: 'longtext', labels: ['世界来源', '世界起源'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '世界来源', kind: 'text', directDependencies: [], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 12_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'powerHierarchy', type: 'longtext', labels: ['力量体系'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '力量体系', kind: 'text', directDependencies: ['worldOrigin'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'divineDesign', type: 'object', labels: ['神明设定'],
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '神明与信仰', kind: 'divine-design', directDependencies: ['worldOrigin', 'powerHierarchy'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.divine-design.v1', maxChars: 60_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'worldStructure', type: 'longtext', labels: ['世界结构'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '世界结构', kind: 'text', directDependencies: ['worldOrigin'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 20_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'worldDimensions', type: 'longtext', labels: ['世界尺寸'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '疆域尺寸', kind: 'text', directDependencies: ['worldStructure'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 12_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'continentLayout', type: 'longtext', labels: ['地貌分布', '大陆分布'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '地貌分布', kind: 'text', directDependencies: ['worldStructure', 'worldDimensions'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'regionDimensions', type: 'longtext', labels: ['区域面积'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '城池重镇', kind: 'text', directDependencies: ['continentLayout', 'worldDimensions'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'mountainsRivers', type: 'longtext', labels: ['山川河流'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '山川水系', kind: 'text', directDependencies: ['continentLayout', 'worldDimensions'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'climateByRegion', type: 'longtext', labels: ['气候'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '气候环境', kind: 'text', directDependencies: ['continentLayout', 'mountainsRivers'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'naturalResourceOverview', type: 'longtext', labels: ['自然资源概述', '自然资源全貌'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '自然资源概述', kind: 'text', directDependencies: ['continentLayout', 'mountainsRivers', 'climateByRegion'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'naturalResources', type: 'object', labels: ['自然资源'],
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '自然资源明细', kind: 'natural-resources', directDependencies: ['naturalResourceOverview', 'continentLayout', 'climateByRegion'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.natural-resources.v1', maxChars: 80_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'races', type: 'longtext', labels: ['种族'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '种族与民族', kind: 'text', directDependencies: ['worldOrigin', 'continentLayout', 'climateByRegion', 'naturalResourceOverview'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'factionLayout', type: 'longtext', labels: ['势力分布'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '势力分布', kind: 'text', directDependencies: ['races', 'regionDimensions', 'powerHierarchy'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'politicsOverview', type: 'longtext', labels: ['政治概述', '政治制度概述'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '政治制度', kind: 'text', directDependencies: ['factionLayout', 'races', 'regionDimensions'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'economyOverview', type: 'longtext', labels: ['经济概述', '经济制度概述'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '经济制度', kind: 'text', directDependencies: ['naturalResourceOverview', 'regionDimensions', 'factionLayout'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'cultureOverview', type: 'longtext', labels: ['文化概述', '文化制度概述'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '文化制度', kind: 'text', directDependencies: ['races', 'politicsOverview', 'economyOverview', 'divineDesign'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'internalConflicts', type: 'longtext', labels: ['内部矛盾'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '矛盾冲突', kind: 'text', directDependencies: ['races', 'factionLayout', 'politicsOverview', 'economyOverview', 'cultureOverview'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
  {
    target: 'worldviews', field: 'itemDesign', type: 'longtext', labels: ['道具设计'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'worldview-foundation', label: '道具与器物', kind: 'text', directDependencies: ['powerHierarchy', 'naturalResourceOverview', 'economyOverview', 'cultureOverview'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'worldview-field.text.v1', maxChars: 30_000, temporaryAssumptions: 'allowed' },
  },
] as const satisfies readonly FieldSpec[]

export type WorldviewGeneratableField = typeof WORLDVIEW_GENERATABLE_FIELD_SPECS[number]['field']

/** STORY-1 single source for the seven author intent fields. */
export const STORY_CORE_GENERATABLE_FIELD_SPECS = [
  {
    target: 'storyCores', field: 'logline', type: 'longtext', labels: ['一句话故事'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'story-intent', label: '一句话故事', kind: 'text', directDependencies: ['concept', 'centralConflict', 'mainPlot'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'story-core-field.text.v1', maxChars: Infinity, temporaryAssumptions: 'forbidden' },
  },
  {
    target: 'storyCores', field: 'concept', type: 'longtext', labels: ['故事概念'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'story-intent', label: '故事概念', kind: 'text', directDependencies: [], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'story-core-field.text.v1', maxChars: Infinity, temporaryAssumptions: 'forbidden' },
  },
  {
    target: 'storyCores', field: 'theme', type: 'longtext', labels: ['主题'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'story-intent', label: '故事主题', kind: 'text', directDependencies: ['concept'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'story-core-field.text.v1', maxChars: Infinity, temporaryAssumptions: 'forbidden' },
  },
  {
    target: 'storyCores', field: 'centralConflict', type: 'longtext', labels: ['核心冲突'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'story-intent', label: '核心冲突', kind: 'text', directDependencies: ['concept', 'theme'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'story-core-field.text.v1', maxChars: Infinity, temporaryAssumptions: 'forbidden' },
  },
  {
    target: 'storyCores', field: 'plotPattern', type: 'longtext', labels: ['情节模式'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'story-intent', label: '故事模式', kind: 'text', directDependencies: ['centralConflict'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'story-core-field.text.v1', maxChars: Infinity, temporaryAssumptions: 'forbidden' },
  },
  {
    target: 'storyCores', field: 'mainPlot', type: 'longtext', labels: ['主线', '故事主线'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'story-intent', label: '故事主线意图', kind: 'text', directDependencies: ['centralConflict', 'plotPattern'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'story-core-field.text.v1', maxChars: Infinity, temporaryAssumptions: 'forbidden' },
  },
  {
    target: 'storyCores', field: 'subPlots', type: 'longtext', labels: ['复线'], sanitize: trimString,
    aiGeneration: { version: 1, domain: 'story-intent', label: '故事复线意图', kind: 'text', directDependencies: ['mainPlot', 'centralConflict'], modes: ALL_WORLDVIEW_FIELD_MODES, outputSchemaId: 'story-core-field.text.v1', maxChars: Infinity, temporaryAssumptions: 'forbidden' },
  },
] as const satisfies readonly FieldSpec[]

export type StoryCoreGeneratableField = typeof STORY_CORE_GENERATABLE_FIELD_SPECS[number]['field']

export const FIELD_REGISTRY: FieldSpec[] = [
  // NW-1A: ragDocumentId, semanticSubKey, IR IDs/hashes/time context and alias
  // receipts stay system-owned. No IR projection field is an adoption target;
  // the exact field whitelist rejects model-supplied identity metadata.
  object('extensionRecords', 'payload'),
  // MEMORY-5: author-edited workspace roots. Stable identities, owner IDs,
  // active pointers and derived counters remain outside the editable surface.
  text('projects', 'name'),
  bool('projects', 'enableMultiWorld'),

  text('worlds', 'name'),
  longtext('worlds', 'description'),

  { target: 'works', field: 'coverImage', type: 'string', candidateId: 'work-cover.final-image.v1', adoptionPolicy: 'work-cover-v1' },
  text('works', 'title'),
  longtext('works', 'description'),
  arr('works', 'genres'),
  text('works', 'customGenre'),
  enumeration('works', 'status', ['drafting', 'ongoing', 'paused', 'completed']),
  num('works', 'targetWordCount'),
  text('works', 'writingStyleId'),
  text('works', 'methodologyId'),
  bool('works', 'includeCultivationProgressInAI'),

  // C-SHORT-01: AI only proposes structured short-form artifacts. Phase,
  // revisions, confirmation stamps, manuscript hashes and Release pointers
  // remain system-owned inside the dedicated lifecycle service.
  object('shortNovelProductions', 'brief'),
  object('shortNovelProductions', 'storyDesign'),
  object('shortNovelProductions', 'latestReview'),

  // ADAPT-CORE: only editable structured intent/plan fields are model-facing.
  // IDs, hashes, versions, status, revision and timestamps stay system-owned.
  object('adaptationProjects', 'brief'),
  object('adaptationProjects', 'plan'),
  object('adaptationProjects', 'visualBible'),

  // ADAPT-FOUNDATION-1: model-authored content is proposed as a CreativeArtifact;
  // owner, manifest, stable identity, author decision and timestamps are system-owned.
  enumeration('adaptationSourceFacts', 'kind', ['event', 'character-state', 'relationship', 'location', 'object', 'motif']),
  longtext('adaptationSourceFacts', 'statement'),
  arr('adaptationSourceFacts', 'subjectKeys'),
  arr('adaptationSourceFacts', 'sourceUnitKeys'),
  num('adaptationSourceFacts', 'confidence'),
  text('adaptationCausalEdges', 'fromFactKey'),
  text('adaptationCausalEdges', 'toFactKey'),
  enumeration('adaptationCausalEdges', 'relation', ['cause', 'enables', 'motivates', 'reveals', 'prevents']),
  longtext('adaptationCausalEdges', 'rationale'),
  arr('adaptationCausalEdges', 'sourceUnitKeys'),
  enumeration('adaptationDecisions', 'action', ['keep', 'cut', 'merge', 'reorder', 'externalize', 'add']),
  arr('adaptationDecisions', 'sourceFactKeys'),
  arr('adaptationDecisions', 'targetKeys'),
  longtext('adaptationDecisions', 'rationale'),

  // SCREEN-PRO-1: professional screenplay planning/review content. Stable
  // identity, owner, manifest, author status and revisions remain system-owned.
  text('screenplayBeats', 'sectionKey'),
  longtext('screenplayBeats', 'sectionTitle'),
  enumeration('screenplayBeats', 'scope', ['act', 'sequence', 'episode']),
  num('screenplayBeats', 'episodeNumber'),
  num('screenplayBeats', 'order'),
  longtext('screenplayBeats', 'objective'),
  longtext('screenplayBeats', 'conflict'),
  longtext('screenplayBeats', 'turn'),
  longtext('screenplayBeats', 'outcome'),
  arr('screenplayBeats', 'causalFactKeys'),
  arr('screenplayBeats', 'decisionKeys'),
  arr('screenplayBeats', 'sourceUnitKeys'),
  num('screenplayBeats', 'estimatedSeconds'),
  text('screenplaySceneCards', 'beatKey'),
  num('screenplaySceneCards', 'episodeNumber'),
  num('screenplaySceneCards', 'sceneNumber'),
  num('screenplaySceneCards', 'order'),
  longtext('screenplaySceneCards', 'purpose'),
  longtext('screenplaySceneCards', 'conflict'),
  longtext('screenplaySceneCards', 'entryState'),
  longtext('screenplaySceneCards', 'exitState'),
  longtext('screenplaySceneCards', 'visibleAction'),
  longtext('screenplaySceneCards', 'informationReveal'),
  arr('screenplaySceneCards', 'sourceUnitKeys'),
  num('screenplaySceneCards', 'estimatedSeconds'),
  enumeration('screenplayReviewIssues', 'category', ['grounding', 'continuity', 'dramaturgy', 'format']),
  enumeration('screenplayReviewIssues', 'severity', ['critical', 'major', 'minor']),
  text('screenplayReviewIssues', 'sceneKey'),
  text('screenplayReviewIssues', 'blockId'),
  longtext('screenplayReviewIssues', 'evidence'),
  longtext('screenplayReviewIssues', 'problem'),
  longtext('screenplayReviewIssues', 'suggestion'),
  arr('screenplayReviewIssues', 'sourceUnitKeys'),

  // SCREEN-1: model-facing scene content only. Stable identity, owner,
  // revision, status and source review version remain system-owned.
  text('screenplayScenes', 'planSectionKey'),
  enumeration('screenplayScenes', 'intExt', ['INT', 'EXT', 'INT_EXT']),
  text('screenplayScenes', 'location'),
  text('screenplayScenes', 'timeOfDay'),
  longtext('screenplayScenes', 'summary'),
  num('screenplayScenes', 'estimatedSeconds'),
  arr('screenplayScenes', 'sourceUnitIds'),
  arr('screenplayScenes', 'blocks'),

  // COMIC-1: only storyboard/visual content may be model-authored. Page overlap,
  // media selection, rights, hashes, revisions and owners stay system-owned.
  longtext('comicPages', 'summary'),
  text('comicPages', 'pagePlanKey'),
  object('comicPanels', 'frame'),
  text('comicPanels', 'nextPanelKey'),
  object('comicPanels', 'shot'),
  text('comicPanels', 'narrativeFunction'),
  longtext('comicPanels', 'moment'),
  longtext('comicPanels', 'action'),
  longtext('comicPanels', 'visualPrompt'),
  longtext('comicPanels', 'negativePrompt'),
  arr('comicPanels', 'continuityRefs'),
  arr('comicPanels', 'subjectStates'),
  arr('comicPanels', 'protectedAreas'),
  arr('comicPanels', 'lettering'),
  arr('comicPanels', 'sourceUnitIds'),
  text('comicVisualSubjects', 'label'),
  object('comicVisualSubjects', 'design'),
  arr('comicVisualSubjects', 'sourceUnitIds'),
  text('comicScriptBeats', 'sectionKey'),
  text('comicScriptBeats', 'narrativeFunction'),
  longtext('comicScriptBeats', 'visualAction'),
  longtext('comicScriptBeats', 'dialogueIntent'),
  text('comicScriptBeats', 'emotion'),
  arr('comicScriptBeats', 'causalFactKeys'),
  arr('comicScriptBeats', 'decisionKeys'),
  arr('comicScriptBeats', 'sourceUnitKeys'),
  longtext('comicPagePlans', 'goal'),
  arr('comicPagePlans', 'beatKeys'),
  longtext('comicPagePlans', 'endReveal'),
  text('comicPagePlans', 'pageTurn'),
  text('comicReviewIssues', 'category'),
  text('comicReviewIssues', 'severity'),
  text('comicReviewIssues', 'pageKey'),
  text('comicReviewIssues', 'panelKey'),
  text('comicReviewIssues', 'subjectKey'),
  text('comicReviewIssues', 'assetKey'),
  longtext('comicReviewIssues', 'evidence'),
  longtext('comicReviewIssues', 'problem'),
  longtext('comicReviewIssues', 'suggestion'),
  arr('comicReviewIssues', 'sourceUnitKeys'),

  // MOTION-DRAMA-1: model output is always a reviewed candidate. Stable
  // identity, owner, manifest, author status, revisions, provider receipts,
  // media selection and release state remain system-owned.
  object('motionDramaSeriesBibles', 'bible'),
  text('motionDramaEpisodes', 'title'),
  longtext('motionDramaEpisodes', 'logline'),
  longtext('motionDramaEpisodes', 'synopsis'),
  longtext('motionDramaEpisodes', 'openingHook'),
  arr('motionDramaEpisodes', 'beats'),
  longtext('motionDramaEpisodes', 'endHook'),
  arr('motionDramaEpisodes', 'continuityIn'),
  arr('motionDramaEpisodes', 'continuityOut'),
  arr('motionDramaEpisodes', 'sourceUnitKeys'),
  longtext('motionDramaScriptScenes', 'heading'),
  text('motionDramaScriptScenes', 'location'),
  text('motionDramaScriptScenes', 'timeOfDay'),
  longtext('motionDramaScriptScenes', 'dramaticPurpose'),
  longtext('motionDramaScriptScenes', 'entryState'),
  longtext('motionDramaScriptScenes', 'exitState'),
  longtext('motionDramaScriptScenes', 'visibleAction'),
  arr('motionDramaScriptScenes', 'dialogue'),
  longtext('motionDramaScriptScenes', 'narration'),
  arr('motionDramaScriptScenes', 'soundCues'),
  longtext('motionDramaScriptScenes', 'emotionalTurn'),
  num('motionDramaScriptScenes', 'estimatedSeconds'),
  arr('motionDramaScriptScenes', 'characterKeys'),
  arr('motionDramaScriptScenes', 'sourceUnitKeys'),
  enumeration('motionDramaAssetSubjects', 'kind', ['character', 'costume', 'location', 'prop', 'style', 'voice', 'sound']),
  text('motionDramaAssetSubjects', 'label'),
  longtext('motionDramaAssetSubjects', 'identity'),
  longtext('motionDramaAssetSubjects', 'appearance'),
  arr('motionDramaAssetSubjects', 'palette'),
  arr('motionDramaAssetSubjects', 'materials'),
  arr('motionDramaAssetSubjects', 'continuityLocks'),
  arr('motionDramaAssetSubjects', 'prohibitedChanges'),
  longtext('motionDramaAssetSubjects', 'basePrompt'),
  longtext('motionDramaAssetSubjects', 'negativePrompt'),
  longtext('motionDramaAssetSubjects', 'referenceBrief'),
  arr('motionDramaAssetSubjects', 'sourceUnitKeys'),
  longtext('motionDramaShots', 'narrativeFunction'),
  num('motionDramaShots', 'targetSeconds'),
  enumeration('motionDramaShots', 'shotSize', ['extreme-wide', 'wide', 'full', 'medium', 'close-up', 'extreme-close-up', 'insert']),
  enumeration('motionDramaShots', 'cameraAngle', ['eye-level', 'high', 'low', 'overhead', 'dutch', 'pov']),
  enumeration('motionDramaShots', 'cameraMovement', ['static', 'pan', 'tilt', 'track', 'dolly', 'orbit', 'zoom', 'handheld']),
  longtext('motionDramaShots', 'composition'),
  longtext('motionDramaShots', 'visibleAction'),
  longtext('motionDramaShots', 'performance'),
  longtext('motionDramaShots', 'lighting'),
  longtext('motionDramaShots', 'transitionIn'),
  longtext('motionDramaShots', 'transitionOut'),
  longtext('motionDramaShots', 'dialogue'),
  longtext('motionDramaShots', 'narration'),
  arr('motionDramaShots', 'soundPlan'),
  arr('motionDramaShots', 'subjectKeys'),
  arr('motionDramaShots', 'sourceUnitKeys'),
  longtext('motionDramaShots', 'imagePrompt'),
  longtext('motionDramaShots', 'negativeImagePrompt'),
  longtext('motionDramaShots', 'firstFramePrompt'),
  longtext('motionDramaShots', 'keyFramePrompt'),
  longtext('motionDramaShots', 'lastFramePrompt'),
  longtext('motionDramaShots', 'videoPrompt'),
  longtext('motionDramaShots', 'negativeVideoPrompt'),
  enumeration('motionDramaReviewIssues', 'category', ['story', 'continuity', 'visual', 'motion', 'prompt', 'sound', 'rights', 'provider-capability']),
  enumeration('motionDramaReviewIssues', 'severity', ['critical', 'major', 'minor']),
  text('motionDramaReviewIssues', 'sceneKey'),
  text('motionDramaReviewIssues', 'shotKey'),
  text('motionDramaReviewIssues', 'subjectKey'),
  longtext('motionDramaReviewIssues', 'evidence'),
  longtext('motionDramaReviewIssues', 'problem'),
  longtext('motionDramaReviewIssues', 'suggestion'),

  // HARNESS-68: AI may propose new World-owned worldGroups only through the
  // registered collection adoption boundary. Owner IDs and timestamps are stamped.
  text('worldGroups', 'name', ['世界名称']),
  enumeration('worldGroups', 'type', ['traversal', 'instance', 'parallel', 'ascension', 'custom']),
  longtext('worldGroups', 'description', ['世界描述']),
  text('worldGroups', 'icon', ['世界图标']),
  num('worldGroups', 'order', ['世界顺序']),
  longtext('worldGroups', 'entryCondition', ['进入条件']),
  longtext('worldGroups', 'exitCondition', ['离开条件']),
  longtext('worldGroups', 'powerRestriction', ['能力限制']),
  longtext('worldGroups', 'takeawayRules', ['带出规则']),
  num('worldGroups', 'plannedChapterCount', ['预计章节数']),

  // worldviews: 可生成字段及能力均由同一注册声明派生。
  ...WORLDVIEW_GENERATABLE_FIELD_SPECS,

  // 世界引擎人工/确定性初始化共用的正式世界基础字段。
  // 这些表已经由 PROJECT_TABLES 管理生命周期；登记后，演示安装器也必须经 adopt() 写入，
  // 不能为了预置内容另开直接写库旁路。
  object('worldRulesProfiles', 'entries', ['世界规则条目']),
  arr('worldRulesProfiles', 'customNodes', ['自定义世界规则节点']),
  longtext('worldRulesProfiles', 'globalNote', ['世界规则总则']),

  longtext('geographies', 'overview', ['地理总述']),
  json('geographies', 'locations', ['地理地点']),
  json('geographies', 'worldMapData', ['世界地图数据']),

  longtext('histories', 'overview', ['历史总述']),
  longtext('histories', 'eraSystem', ['纪年体系']),
  json('histories', 'events', ['历史事件']),

  text('powerSystems', 'name', ['力量体系名称']),
  longtext('powerSystems', 'description', ['力量体系描述']),
  json('powerSystems', 'levels', ['力量层级']),
  longtext('powerSystems', 'rules', ['力量体系规则']),

  // storyCores: 七个意图字段及生成能力共用同一注册声明。
  ...STORY_CORE_GENERATABLE_FIELD_SPECS,

  // characters
  text('characters', 'name', ['姓名', CHARACTER_NAME_INPUT_ALIAS]),
  enumeration(
    'characters',
    'roleWeight',
    ['main', 'secondary', 'npc', 'extra'],
    ['戏份', '戏份权重', '角色权重'],
  ),
  enumeration(
    'characters',
    'moralAxis',
    ['good', 'neutral', 'evil'],
    ['道德轴', '善恶轴'],
  ),
  enumeration(
    'characters',
    'orderAxis',
    ['lawful', 'neutral', 'chaotic'],
    ['秩序轴', '守序混乱轴'],
  ),
  longtext('characters', 'shortDescription', ['简介', '一句话简介']),
  longtext('characters', 'appearance', ['外貌']),
  longtext('characters', 'personality', ['性格']),
  longtext('characters', 'background', ['背景']),
  longtext('characters', 'motivation', ['动机']),
  longtext('characters', 'abilities', ['能力']),
  longtext('characters', 'relationships', ['关系']),
  longtext('characters', 'arc', ['角色弧光', '成长线']),
  // 扩展角色维度（CHARACTER_DIMENSIONS 描述符的写权威；AI 输出经 adopt() 写回）
  longtext('characters', 'identity', ['身份', '职业', '势力', '势力归属']),
  text('characters', 'profile', ['年龄性别', '基础信息', '年龄', '性别', CHARACTER_PROFILE_RACE_INPUT_ALIAS]),
  longtext('characters', 'values', ['价值观', '信念']),
  longtext('characters', 'strengths', ['优点', '长处']),
  longtext('characters', 'weaknesses', ['缺点', '弱点', '性格弱点']),
  longtext('characters', 'fears', ['恐惧', '软肋', '逆鳞']),
  longtext('characters', 'goals', ['目标', '短期目标', '长期目标']),
  longtext('characters', 'innerConflict', ['核心矛盾', '内心冲突']),
  longtext('characters', 'keyEvents', ['关键经历', '转折事件', '重要经历']),
  text('characters', 'powerLevel', ['实力定位', '境界', '等级', '战力']),
  longtext('characters', 'speechStyle', ['语言风格', '口头禅', '说话方式']),
  longtext('characters', 'habits', ['习惯', '小动作', '癖好']),
  text('characters', 'signatureItem', ['标志性物品', '形象符号', '标志物']),
  text('characters', 'location', ['常驻地点']),
  text('characters', 'firstAppearance', ['首次出场']),
  longtext('characters', 'storyRole', ['作用', '角色作用']),
  longtext('characters', 'ending', ['结局']),
  num('characters', 'firstAppearChapterId'),
  text('characters', 'activeChapterRange'),
  num('characters', 'exitChapterId'),
  enumeration('characters', 'narrativeStatus', ['planned', 'active', 'inactive', 'retired', 'deceased']),
  num('characters', 'statusEvidenceChapterId'),
  num('characters', 'statusEvidenceStoryArcId'),
  longtext('characters', 'statusReason'),
  text('characters', 'statusProducerContractHash'),
  text('characters', 'statusProducerCandidateHash'),
  num('characters', 'homeWorldGroupId', ['所属世界ID']),
  bool('characters', 'isCrossWorld'),
  num('characters', 'raceEntryId', ['种族词条ID']),
  num('characters', 'cultivationSystemId', ['修炼体系ID', '主修体系ID']),
  num('characters', 'powerSystemId', ['力量体系ID']),
  text('characters', 'cultivationStageId', ['境界ID', '当前境界ID']),
  num('characters', 'importantLocationId', ['重要地点ID', '常驻地点ID']),

  // characterRelations：AI 提取只能在作者确认后经 adopt() 写入。
  num('characterRelations', 'fromCharacterId', ['起点角色ID']),
  num('characterRelations', 'toCharacterId', ['终点角色ID']),
  enumeration(
    'characterRelations',
    'relationType',
    ['family', 'lover', 'friend', 'rival', 'enemy', 'master', 'student', 'ally', 'subordinate', 'other'],
  ),
  text('characterRelations', 'label', ['关系名']),
  longtext('characterRelations', 'description', ['关系描述']),
  bool('characterRelations', 'isBidirectional', ['双向关系']),

  // creativeRules
  longtext('creativeRules', 'writingStyle', ['文风']),
  enumeration(
    'creativeRules',
    'narrativePOV',
    ['first-person', 'third-limited', 'third-omniscient', 'multi-pov'],
    ['pov', '叙事视角'],
  ),
  longtext('creativeRules', 'atmosphere', ['氛围', '基调']),
  json('creativeRules', 'prohibitions', ['禁止事项']),
  json('creativeRules', 'consistencyRules', ['一致性规则']),
  longtext('creativeRules', 'specialRequirements', ['特殊要求']),
  { ...object('creativeRules', 'systemFictionElements', ['系统文元素']), sanitize: parseSystemFictionElementsV1,
    contextEnabled: value => parseSystemFictionElementsV1(value).enabled },
  json('creativeRules', 'citedReferenceIds'),
  json('creativeRules', 'citedInsightIds'),

  // outline / chapters / detailed outline
  text('outlineNodes', 'title', ['标题']),
  longtext('outlineNodes', 'summary', ['摘要']),
  enumeration('outlineNodes', 'type', ['volume', 'arc', 'storyBlock', 'chapter'], ['节点类型']),
  num('outlineNodes', 'parentId'),
  num('outlineNodes', 'order'),
  num('outlineNodes', 'worldGroupId'),

  text('chapters', 'title', ['标题']),
  { ...longtext('chapters', 'content', ['正文']), validate: assertChapterContentV1 },
  longtext('chapters', 'summary', ['章节摘要']),
  object('chapters', 'continuityHandoff', ['章节交接记忆', '连续性交接']),
  object('chapters', 'planReconciliation', ['计划正文对账', '实际进展约束']),
  text('chapters', 'summarySourceTextHash'),
  text('chapters', 'summaryTextNormalizationVersion'),
  num('chapters', 'outlineNodeId'),
  num('chapters', 'wordCount'),
  enumeration('chapters', 'status', ['outline', 'draft', 'revised', 'polished', 'final'], ['状态']),
  num('chapters', 'order'),
  num('chapters', 'perspectiveCharacterId', ['叙事视角角色']),
  longtext('chapters', 'notes', ['笔记']),

  num('detailedOutlines', 'outlineNodeId'),
  // scenes 必须是数组语义：`json` 会被 adopt() JSON.stringify 成字符串 → 渲染端 .map/.reduce 崩溃（CF-2）。
  { ...arr('detailedOutlines', 'scenes', ['场景']), sanitize: normalizeDetailedScenes },
  longtext('detailedOutlines', 'openingHook'),
  longtext('detailedOutlines', 'endingCliffhanger'),
  text('detailedOutlines', 'sceneLocation'),
  arr('detailedOutlines', 'appearingCharacterIds'),
  arr('detailedOutlines', 'foreshadowIds'),
  enumeration('detailedOutlines', 'emotionArc', ['rising', 'falling', 'flat', 'wave', 'climax']),
  arr('detailedOutlines', 'prohibitions'),
  longtext('detailedOutlines', 'lastUsedSummary'),

  // AI 情感节拍候选确认后经 adopt() 定点更新当前章节卡。
  num('emotionBeatCards', 'chapterId'),
  text('emotionBeatCards', 'chapterTitle'),
  longtext('emotionBeatCards', 'overallArc'),
  json('emotionBeatCards', 'beats'),
  enumeration('emotionBeatCards', 'source', ['ai', 'manual']),

  // foreshadows / story arcs
  text('foreshadows', 'name', ['伏笔名']),
  enumeration('foreshadows', 'type', ['chekhov', 'prophecy', 'symbol', 'character', 'dialogue', 'environment', 'timeline', 'red-herring', 'parallel', 'callback']),
  enumeration('foreshadows', 'status', ['planned', 'planted', 'echoed', 'resolved']),
  longtext('foreshadows', 'description', ['描述']),
  num('foreshadows', 'plantChapterId'),
  json('foreshadows', 'echoChapterIds'),
  num('foreshadows', 'resolveChapterId'),
  longtext('foreshadows', 'notes', ['备注']),
  num('foreshadows', 'timelinePosition'),
  num('foreshadows', 'expectedResolveChapterId'),
  num('foreshadows', 'importance'),
  enumeration('foreshadows', 'urgency', ['low', 'medium', 'high', 'critical']),

  text('storyArcs', 'name', ['故事线名']),
  enumeration('storyArcs', 'type', ['main', 'sub']),
  json('storyArcs', 'stages', ['阶段']),
  longtext('storyArcs', 'description', ['描述']),
  enumeration('storyArcs', 'origin', ['manual', 'ai', 'import']),
  enumeration('storyArcs', 'status', ['active', 'deprecated']),
  num('storyArcs', 'sourceStoryCoreId'),
  num('storyArcs', 'sourceStoryCoreRevision'),
  text('storyArcs', 'sourceStoryCoreHash'),
  text('storyArcs', 'lastAlignedHash'),
  num('storyArcs', 'producerRunId'),
  text('storyArcs', 'producerCandidateHash'),

  // Phase 39：作者确认的动态故事线投影与交汇
  num('storylineProgress', 'arcId', ['故事线ID']),
  text('storylineProgress', 'currentStageId', ['当前阶段ID']),
  enumeration('storylineProgress', 'status', ['dormant', 'active', 'climax', 'resolved', 'abandoned']),
  longtext('storylineProgress', 'progressNote', ['进度说明']),
  num('storylineProgress', 'lastActiveChapterId', ['最近活跃章节ID']),
  text('storylineProgress', 'lastActiveChapterTitle', ['最近活跃章节']),
  json('storylineProgress', 'involvedEntities', ['涉及实体']),
  longtext('storylineProgress', 'evidenceQuote', ['正文证据']),

  num('storylineCrossings', 'arcIdA', ['故事线A']),
  num('storylineCrossings', 'arcIdB', ['故事线B']),
  num('storylineCrossings', 'chapterId', ['章节ID']),
  text('storylineCrossings', 'chapterTitle', ['章节标题']),
  longtext('storylineCrossings', 'note', ['交汇说明']),
  longtext('storylineCrossings', 'evidenceQuote', ['正文证据']),

  // codex
  text('codexCategories', 'name', ['分类名']),
  enumeration('codexCategories', 'domain', ['natural', 'humanity', 'origin']),
  num('codexCategories', 'parentId'),
  text('codexCategories', 'icon'),
  text('codexCategories', 'builtInKey'),
  json('codexCategories', 'fieldSchema'),
  bool('codexCategories', 'hidden'),
  num('codexCategories', 'order'),

  text('codexEntries', 'name', ['词条名']),
  num('codexEntries', 'categoryId'),
  text('codexEntries', 'icon'),
  longtext('codexEntries', 'summary', ['简介']),
  longtext('codexEntries', 'description', ['描述']),
  json('codexEntries', 'fields', ['字段']),
  json('codexEntries', 'refs', ['引用']),
  json('codexEntries', 'tags', ['标签']),
  num('codexEntries', 'importance', ['重要度']),
  num('codexEntries', 'cultivationSystemId', ['修炼体系ID']),
  text('codexEntries', 'cultivationStageId', ['境界ID', '当前境界ID']),
  num('codexEntries', 'importantLocationId', ['重要地点ID', '空间地点ID']),
  enumeration('codexEntries', 'origin', ['manual', 'verbatim-extraction', 'ai-created-suggestion', 'import']),
  json('codexEntries', 'sourceEvidenceQuotes', ['来源逐字证据']),
  text('codexEntries', 'sourceContentHash', ['来源内容哈希']),
  num('codexEntries', 'producerRunId', ['来源运行ID']),
  text('codexEntries', 'producerCandidateHash', ['来源候选哈希']),
  num('codexEntries', 'order'),
  num('codexEntries', 'worldGroupId'),

  // WORLD-1 / Phase 37 cultivationSystems
  text('cultivationSystems', 'name', ['体系名', '修炼体系']),
  longtext('cultivationSystems', 'description', ['体系描述']),
  json('cultivationSystems', 'stages', ['境界阶梯', '境界图谱']),
  num('cultivationSystems', 'worldGroupId'),

  // WORLD-1 / Phase 34 cultivationProgress
  num('cultivationProgress', 'worldGroupId'),
  num('cultivationProgress', 'characterId', ['角色ID']),
  text('cultivationProgress', 'characterName', ['角色名']),
  num('cultivationProgress', 'cultivationSystemId', ['修炼体系ID']),
  text('cultivationProgress', 'cultivationSystemName', ['修炼体系名']),
  text('cultivationProgress', 'stageId', ['境界ID']),
  text('cultivationProgress', 'stageName', ['境界名']),
  enumeration('cultivationProgress', 'transition', ['enter', 'advance', 'regress', 'switch']),
  num('cultivationProgress', 'sourceChapterId', ['来源章节ID']),
  text('cultivationProgress', 'sourceChapterTitle', ['来源章节']),
  longtext('cultivationProgress', 'sourceQuote', ['正文证据', '逐字引文']),
  num('cultivationProgress', 'sourceOffset', ['正文位置']),
  longtext('cultivationProgress', 'trigger', ['突破触发', '变化原因']),
  enumeration('cultivationProgress', 'status', ['confirmed', 'stale', 'source-missing']),

  // importantLocations / downstream extraction products
  text('importantLocations', 'name', ['地点名']),
  { ...json('importantLocations', 'tags', ['地点标签']), validate: value => {
    if (typeof value === 'string') readLocationTagsV1(value)
    else parseLocationTagsV1(value)
  } },
  longtext('importantLocations', 'description', ['地点描述']),
  longtext('importantLocations', 'significance', ['剧情重要性']),
  num('importantLocations', 'parentId'),
  num('importantLocations', 'sortOrder'),

  // HARNESS-66: AI map configurations may update one existing world node only.
  json('worldNodes', 'mapConfigJSON', ['地图配置']),

  text('itemLedger', 'itemName', ['物品名']),
  enumeration('itemLedger', 'action', ['gain', 'consume']),
  num('itemLedger', 'quantity', ['数量']),
  text('itemLedger', 'heldByName', ['持有人', '归属', '持有者', '持有角色']),
  num('itemLedger', 'characterId', ['角色ID', '绑定角色']),
  num('itemLedger', 'chapterId'),
  text('itemLedger', 'chapterTitle', ['章节标题']),
  longtext('itemLedger', 'note', ['备注']),

  // CONSISTENCY-2 角色认知事件账本
  num('knowledgeLedger', 'worldGroupId'),
  num('knowledgeLedger', 'characterId', ['角色ID']),
  text('knowledgeLedger', 'characterName', ['角色名']),
  text('knowledgeLedger', 'knowledgeKey', ['知识Key', '知识键']),
  longtext('knowledgeLedger', 'statement', ['知识命题', '事实内容']),
  num('knowledgeLedger', 'factId', ['关联事实ID']),
  enumeration('knowledgeLedger', 'action', ['learn', 'mislearn', 'forget', 'correct']),
  longtext('knowledgeLedger', 'belief', ['错误认知', '相信内容']),
  enumeration('knowledgeLedger', 'sourceType', ['chapter', 'manual', 'import']),
  num('knowledgeLedger', 'sourceChapterId', ['来源章节ID']),
  longtext('knowledgeLedger', 'sourceQuote', ['来源引文', '证据']),
  enumeration('knowledgeLedger', 'status', ['candidate', 'confirmed', 'rejected', 'source-missing', 'invalid-range']),

  text('storyTimelineEvents', 'title', ['事件标题']),
  text('storyTimelineEvents', 'storyTime', ['故事时间']),
  num('storyTimelineEvents', 'importance', ['重要度']),
  longtext('storyTimelineEvents', 'description', ['事件描述']),
  num('storyTimelineEvents', 'chapterId'),
  text('storyTimelineEvents', 'chapterTitle', ['章节标题']),
  num('storyTimelineEvents', 'order'),

  // reference analysis (AI output must use adopt; child rows are scoped through referenceId)
  // Existing author note; no Skill gains a new write declaration.
  longtext('references', 'note'),
  text('references', 'genre'),
  num('references', 'totalChars'),
  text('references', 'fileHash'),
  num('references', 'importSessionId'),
  enumeration('references', 'analysisDepth', ['quick', 'deep']),
  enumeration('references', 'analysisStatus', ['none', 'pending', 'analyzing', 'done', 'failed']),
  num('references', 'analysisProgress'),
  longtext('references', 'analysisError'),
  longtext('references', 'analysisSummary'),
  longtext('references', 'mergedCharacters'),

  // IDEA-1 reference analysis versions. Source declaration is immutable per run;
  // AI-derived status/summary updates still pass through adopt().
  num('referenceAnalysisRuns', 'referenceId'),
  num('referenceAnalysisRuns', 'version'),
  enumeration('referenceAnalysisRuns', 'status', ['analyzing', 'ready', 'active', 'superseded', 'failed', 'cancelled']),
  enumeration('referenceAnalysisRuns', 'depth', ['quick', 'deep']),
  text('referenceAnalysisRuns', 'sourceFilename'),
  text('referenceAnalysisRuns', 'fileHash'),
  num('referenceAnalysisRuns', 'totalChars'),
  enumeration('referenceAnalysisRuns', 'sourceKind', ['own-work', 'authorized', 'public-domain', 'research', 'unknown']),
  enumeration('referenceAnalysisRuns', 'usageScope', ['analysis-only', 'creative-reference', 'continuation-authorized']),
  longtext('referenceAnalysisRuns', 'rightsNote'),
  bool('referenceAnalysisRuns', 'rightsConfirmed'),
  num('referenceAnalysisRuns', 'rightsDeclaredAt'),
  num('referenceAnalysisRuns', 'expectedChunks'),
  num('referenceAnalysisRuns', 'completedChunks'),
  num('referenceAnalysisRuns', 'progress'),
  longtext('referenceAnalysisRuns', 'error'),
  longtext('referenceAnalysisRuns', 'analysisSummary'),
  longtext('referenceAnalysisRuns', 'mergedCharacters'),
  num('referenceAnalysisRuns', 'completedAt'),
  num('referenceAnalysisRuns', 'activatedAt'),

  // CM-1 incremental inspiration workspace (bounded JSON strings)
  json('inspirationWorkspaces', 'fragments'),
  json('inspirationWorkspaces', 'versions'),

  // STORY-1: AI 只能定点更新既有角色驱动方案的候选结果，不能创建或改写方案输入。
  json('characterDrivenPlans', 'generatedVolumes'),
  enumeration('characterDrivenPlans', 'status', ['draft', 'generated', 'adopted']),

  num('referenceChunkAnalysis', 'referenceId'),
  num('referenceChunkAnalysis', 'analysisRunId'),
  num('referenceChunkAnalysis', 'chunkIndex'),
  text('referenceChunkAnalysis', 'label'),
  num('referenceChunkAnalysis', 'startOffset'),
  num('referenceChunkAnalysis', 'endOffset'),
  longtext('referenceChunkAnalysis', 'narrativeStyle'),
  longtext('referenceChunkAnalysis', 'openingTechnique'),
  longtext('referenceChunkAnalysis', 'plotStructure'),
  longtext('referenceChunkAnalysis', 'pacingControl'),
  longtext('referenceChunkAnalysis', 'climaxDesign'),
  longtext('referenceChunkAnalysis', 'conflictEscalation'),
  longtext('referenceChunkAnalysis', 'characterCraft'),
  longtext('referenceChunkAnalysis', 'dialogueTechnique'),
  longtext('referenceChunkAnalysis', 'proseStyle'),
  longtext('referenceChunkAnalysis', 'emotionalBeats'),
  longtext('referenceChunkAnalysis', 'foreshadowing'),
  longtext('referenceChunkAnalysis', 'worldBuilding'),
  longtext('referenceChunkAnalysis', 'otherTechniques'),
  longtext('referenceChunkAnalysis', 'historicalContext'),
  longtext('referenceChunkAnalysis', 'socialInstitutions'),
  longtext('referenceChunkAnalysis', 'dailyLife'),
  longtext('referenceChunkAnalysis', 'materialCulture'),
  longtext('referenceChunkAnalysis', 'languageCustoms'),
  longtext('referenceChunkAnalysis', 'rawExcerpt'),

  // Creation is admitted only through the closed history-event candidate contract.
  // Generic collection creation remains recordId-only; consult/storm keep their result-only grant.
  text('historicalTimelineEvents', 'title', ['历史事件名称']),
  text('historicalTimelineEvents', 'era', ['历史事件时期']),
  text('historicalTimelineEvents', 'date', ['历史事件时间表达']),
  longtext('historicalTimelineEvents', 'description', ['历史事件过程']),
  longtext('historicalTimelineEvents', 'impact', ['历史事件影响']),
  longtext('historicalTimelineEvents', 'aiConsult'),
  longtext('historicalTimelineEvents', 'aiBrainstorm'),
  longtext('historicalKeywords', 'aiConsult'),
  longtext('historicalKeywords', 'aiBrainstorm'),
  longtext('historicalKeywords', 'description'),
  longtext('historicalKeywords', 'conceptNote'),
  text('historicalKeywords', 'customTimeRange'),
  text('historicalKeywords', 'location'),

  // HARNESS-76: durable style learning may replace only the generated profile
  // and its deterministic sampling receipt. Revision pairs and calibration
  // feedback remain explicit author actions outside this AI write boundary.
  longtext('userStyleProfiles', 'profile'),
  bool('userStyleProfiles', 'enabled'),
  json('userStyleProfiles', 'sourceChapterIds'),
  num('userStyleProfiles', 'sampleCount'),
  num('userStyleProfiles', 'sampleWords'),

  // PRODUCTPROD-1: stable CreativeArtifact output ids. These fields are adopted
  // only by the production command/artifact/package extensions, never by a component.
  { ...json('chatAuthoringDrafts', 'settingsJson'), candidateId: 'chat.plan',
    sanitize: value => JSON.stringify(parseChatAuthoringSettings(typeof value === 'string' ? JSON.parse(value) : value)) },
  { ...json('chatAuthoringDrafts', 'roleProfilesJson'), candidateId: 'chat.roleProfiles',
    sanitize: value => JSON.stringify(parseChatRoleProfileSetV1(typeof value === 'string' ? JSON.parse(value) : value)) },
  { ...json('chatAuthoringDrafts', 'sourceUnitsJson'), candidateId: 'chat.sourceUnits',
    sanitize: value => JSON.stringify(parseChatSourceUnitSetV1(typeof value === 'string' ? JSON.parse(value) : value)) },
  { ...longtext('productProductionBriefs', 'userIntentSummary'), candidateId: 'productProduction.startingPointSuggestions' },
  { ...json('productProductionBriefs', 'briefJson'), candidateId: 'productProduction.briefCandidate' },
  { ...json('productBuilds', 'planJson'), candidateId: 'productProduction.planCandidate' },
  // AVG professional payloads reuse this field, with schema/key/role validation
  // at the adoption extension. Reserved roles do not gain write authority.
  { ...json('productBuildArtifacts', 'payloadJson'), candidateId: 'productProduction.contentArtifactCandidate' },
  { ...json('productBuildArtifacts', 'metadataJson'), candidateId: 'productProduction.mediaRequirementCandidate' },
  { ...json('productBuilds', 'compatibilityJson'), candidateId: 'productProduction.evolutionImpactCandidate' },
  json('productBuilds', 'manifestJson'),
  json('productBuilds', 'previewManifestJson'),
  json('productBuilds', 'qualityReportJson'),
  json('productBuildArtifacts', 'qualityJson'),
  json('productBuildArtifacts', 'rightsJson'),

  // TTRPG-2A: AI may propose inert rule/campaign JSON, but only the governed
  // authoring service may parse, hash, fixture-test and persist it.
  { ...text('ttrpgRulePacks', 'title'), candidateId: 'ttrpg.rulePackTitleCandidate' },
  // Exact requested-section composition; the domain writePolicy grants no generic JSON update.
  { ...json('ttrpgAuthoringDrafts', 'settingsJson'), candidateId: 'ttrpg.open.authoringDesignSettings' },
  text('ttrpgRulePacks', 'ruleSystemId'),
  text('ttrpgRulePacks', 'ruleSystemVersion'),
  { ...json('ttrpgRulePacks', 'rulePackJson'), candidateId: 'ttrpg.rulePackCandidate' },
  text('ttrpgRulePacks', 'contentHash'),
  enumeration('ttrpgRulePacks', 'status', ['draft', 'validated', 'archived']),

  enumeration('stateCards', 'category', ['character', 'location', 'item', 'faction', 'event']),
  text('stateCards', 'entityName', ['角色名', '实体名']),
  { ...json('stateCards', 'fields', ['状态字段']), validate: validateStateFields },
  num('stateCards', 'lastChapterId'),
]

// Proposals require the domain confirmation boundary; receipts are system-owned.
FIELD_REGISTRY.push(...PROJECT_TABLES.flatMap(spec => (spec.worldSemantic?.projector?.annotationFields ?? [])
  .filter(field => field !== 'narrativeAuthorityV1')
  .map((field): FieldSpec => ({
    target: spec.name, field, adoptionPolicy: 'narrative-annotation-v1',
    type: ['narrativeAliasesV1', 'narrativeEvidenceV1', 'narrativeDependenciesV1', 'narrativeDevelopmentsV1', 'narrativeDisclosuresV1'].includes(field)
      ? 'array' : field === 'narrativeModalityV1' ? 'enum' : 'object',
    ...(field === 'narrativeModalityV1' ? { enums: ['established', 'belief', 'intent'] } : {}),
    sanitize: value => parseNarrativeDomainFieldV1(field, value),
  }))))
/** Author editing capabilities live beside the writable fields, not in panels. */
const replacementFields: Record<string, Record<string, NonNullable<FieldSpec['textReplacement']>>> = {
  worldviews: {
    ...Object.fromEntries(WORLDVIEW_GENERATABLE_FIELD_SPECS.filter(spec => spec.type === 'longtext').map(spec => [spec.field, { codec: 'text' as const }])),
    divineDesign: { codec: 'object', paths: ['divineRank', 'divineNames', 'divineRules'] },
    naturalResources: { codec: 'object', paths: ['rareCreatures', 'herbs', 'minerals', 'others'] },
  },
  storyCores: Object.fromEntries(STORY_CORE_GENERATABLE_FIELD_SPECS.filter(spec => spec.type === 'longtext').map(spec => [spec.field, { codec: 'text' as const }])),
  powerSystems: { name: { codec: 'text' }, description: { codec: 'text' }, rules: { codec: 'text' }, levels: { codec: 'text-or-json', paths: ['*', '*.name', '*.description', '*.title', '*.requirements', '*.abilities', '*.limits'] } },
  characters: {
    name: { codec: 'text', identity: true }, identity: { codec: 'text' }, shortDescription: { codec: 'text' },
    personality: { codec: 'text' }, background: { codec: 'text' }, abilities: { codec: 'text' },
  },
  codexEntries: {
    name: { codec: 'text', identity: true }, summary: { codec: 'text' }, description: { codec: 'text' },
    fields: { codec: 'codex-text-fields' },
  },
  chapters: { title: { codec: 'text' }, summary: { codec: 'text' }, content: { codec: 'html' }, wordCount: { codec: 'derived-number' } },
  storyArcs: {
    name: { codec: 'text' }, description: { codec: 'text' },
    stages: { codec: 'json', paths: ['*.title', '*.description', '*.turningPoint', '*.keyEvents.*'] },
  },
  worldRulesProfiles: { entries: { codec: 'object', paths: ['*.historicalAnchors', '*.fictionalAdaptations'] }, globalNote: { codec: 'text' } },
}
for (const [target, fields] of Object.entries(replacementFields)) {
  for (const [field, capability] of Object.entries(fields)) {
    const spec = FIELD_REGISTRY.find(item => item.target === target && item.field === field)
    if (!spec) throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_770e455fd64bfc2ceedd6f77", `Unregistered replacement field: ${sfErrorP0}.${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(target)}`, `${(field)}`)
    spec.textReplacement = capability
  }
}

export const FIELD_BY_TARGET: ReadonlyMap<string, FieldSpec[]> = new Map(
  Array.from(new Set(FIELD_REGISTRY.map(f => f.target))).map(target => [
    target,
    FIELD_REGISTRY.filter(f => f.target === target),
  ]),
)
