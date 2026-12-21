import { formatProjectCopyText as formatRuntimeContextText } from '../../i18n/project-copy-value'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../i18n/project-copy'
import { formatProjectCopyText as formatTownText } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { motionModelTargetV1, prepareMotionGenerationLocaleV1, motionGenerationTextV1 } from '../../i18n/motion-generation'
import { prepareComicGenerationLocaleV1, comicGenerationTextV1 } from '../../i18n/comic-generation'
import { ScreenplayMessageErrorV1 } from '../../i18n/screenplay-diagnostics'
import { screenplayContextTranslatorV1 } from '../../i18n/screenplay-generation'
import { formatStoryTimelineContext, formatStoryTimelineTargetContext, formatCharacterRelationsContext, formatStoryArcsContext, formatRetrievedPassagesContext, formatCharacterPassagesContext } from '../narrative/context-text'
import { rethrowNarrativeIndexError } from '../retrieval/index-errors'
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { formatChapterOutlineContext, formatAdjacentOutlineContext, formatVolumeOutlinesContext, formatDetailedOutlineContext, formatOutlineAnalysisContext, formatWrittenAnalysisExcerpt, formatWrittenProgressEntry, formatWrittenProgressContext } from '../outline/planning-context-text'
import { registeredContextTranslator } from '../../i18n/registered-context-service'
import type { LangCode } from '../../i18n/catalog'
import { outlineRulesGenerationTranslator } from '../../i18n/outline-rules-generation-source'
import type { WorldOwnerScope } from '../types/world-ownership'
import { isInspirationPreparationMode, parseInspirationPreparationDraft } from '../inspiration/preparation'
import { isCanonFactV1 } from '../fact-ledger/canon-eligibility'
/**
 * CONTEXT_SOURCES · AI 上下文读取源的唯一注册表。
 *
 * 所有正式读取均由 assembleContext() 或 Context Gateway 解析这份注册；
 * 组件、Prompt 和产品适配器不得自行维护来源清单。
 */
import Dexie from 'dexie'
import { db } from '../db/schema'
import { isAdventureActionPlayerVisible } from '../adventure/player-experience'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { walkOutlineChaptersInCanonicalOrder } from '../outline/canonical-outline-walk'
import { formatCurrentFactsContext, formatCharacterFactsContext } from '../fact-ledger/facts-context-text'
import type { DossierPresentationV1 } from '../memory/consistency-dossier-text'
import { resolveProjectionBoundary } from '../consistency/projection-boundary'
import { retrieveChunks, embedQuery, readNarrativeSummaryContext, ensureChunkEmbeddings } from '../retrieval/retrieval'
import { isEmbeddingReady, embeddingModelTag } from '../ai/adapters/embedding-adapter'
import { useAIConfigStore } from '../../stores/ai-config'
import {CHAT_CONTEXT_SOURCE_TOKENS_V1, CHAT_COORDINATOR_SOURCE_TOKENS_V1} from '../character-interaction/source-budgets'
import {
  buildCreativeRulesContext,
  buildHistoricalContext,
  buildLocationContext,
  buildRefAnalysisContext,
  buildCharacterContext,
  buildTargetCharacterContext,
  formatPowerSystemBlock,
  formatStoryCoreBlock,
  formatWorldviewBlock,
  getContextMemo,
} from '../ai/context-builder'
import { buildCodexContext } from '../ai/codex-context'
import { buildCultivationContext } from '../ai/cultivation-context'
import { buildWorldRulesContext } from '../ai/world-rules-manifest'
import { getChapterDerivedMemoryStatus, normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import { readStateCardFields } from '../types/state-card'
import { parseBeats } from '../types/emotion-beat'
import { normalizeDetailedScenes } from '../types/detailed-outline'
import { buildForeshadowTaskContext } from '../foreshadow/context'
import { formatHeldItemsContext, readProjectHeldItems } from '../consistency/held-items'
import { formatCharacterKnowledgeContext, readProjectCharacterKnowledge } from '../knowledge-ledger/knowledge-ledger'
import {
  canonAssertionContextRows,
  formatCanonAssertionsContext,
  validateSettingAssertionSource,
  readCanonAssertions,
  readSettingAssertionScanContext,
} from '../fact-ledger/setting-assertions'
import { readNarrativeCanonContextV1 } from '../world-engine/narrative-domain-context'
import { readStorylineProgressContext } from '../storyline/storyline-progress'
import { readCodexExtractionBaselineContextV1 } from '../codex/extraction'
import { readHistoryAgentBaselineContextV1 } from '../history/agent-baseline'
import {
  buildLongTermConsistencyDossierV1,
  formatLongTermConsistencyDossierV1,
} from '../memory/consistency-dossier'
import {
  readCultivationProgressContext,
  readCultivationProgressExtractionBaselineContextV1,
} from '../cultivation/progress'
import { readForeshadowSuggestionBaselineContextV1 } from '../foreshadow/suggestions'
import { readStyleLearningBaselineContextV1 } from '../style/learning-agent'
import { CANON_RESOURCE_PROVIDER_V1 } from '../context-gateway/canon-provider'
import { WORK_AUTHORING_INTENT_PROVIDER_V1, readWorkAuthoringIntentV1 } from '../context-gateway/work-intent-provider'
import {
  WORLD_RELEASE_NORMALIZATION_VERSION_V1,
  WORLD_RELEASE_PROVIDER_ID_V1,
  WORLD_RELEASE_PROVIDER_VERSION_V1,
  WORLD_RELEASE_RESOURCE_KINDS_V1,
} from '../context-gateway/world-release-provider-contract'
import {
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_NORMALIZATION_VERSION_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_ID_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_VERSION_V1,
  TEXT_OPEN_WORLD_RUNTIME_CONTEXT_RESOURCE_KINDS_V1,
} from '../open-world/runtime-ai-context-provider-contract'
import type {
  Chapter,
  Character,
  Geography,
  ItemLedgerEntry,
  Location,
  NarrativeModule,
  NarrativeNode,
  OutlineNode,
  PowerSystem,
  ProductRuntimeSession,
  Worldview,
} from '../types'
import {
  parseCharacterDrivenPlanArcs,
  parseCharacterDrivenPlotVolumes,
} from '../types/character-driven-plan'
import type { ConsistencyAuditSourceReadV1, ContextResourceProviderV1 } from './types'
import type { ContextSource } from './types'
import { countWords, htmlToPlainText } from '../utils/html'
import {
  formatStyleCalibrationFeedback,
  formatStyleFewShotPairs,
  parseStyleCalibrationFeedback,
  parseStyleRevisionPairs,
} from '../style/style-learning'
import {
  buildInspirationFusionInput,
  latestInspirationVersion,
  parseInspirationFragments,
  parseInspirationVersions,
} from '../inspiration/workspace'
import {
  readAgentOutlineTree,
  readAgentWorkStatus,
  readAgentSearchResults,
  readAgentWorldGroups,
} from '../agent/read-sources'
import { readRagSelectionContext } from '../retrieval/rag-library'
import { parseProductRuntimeCanonSnapshot, verifyProductRuntimeCanonSnapshot } from '../product/runtime-canon'
import type { AssembleContextInput } from './types'
import { readOwnedRows, resolveScope, assertRecordInScope } from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'
import type { AdaptationProject } from '../types'

// 改编来源冻结会拉入完整选择、哈希和同步实现。普通首页/小说创作不需要这段代码；
// 只有真正装配改编上下文时再加载，保持统一 CONTEXT_SOURCES 入口而不污染首屏包。
async function loadAdaptationSourceReader() {
  return import('../adaptation/source-manifest')
}

// Runtime package validation imports every product parser. Keep it behind the
// runtime context boundary so ordinary writing routes do not eagerly load the
// complete upper-product runtime into the application entry chunk.
async function verifyPlayableRuntimeSession(
  input: Parameters<typeof import('../product-production/preview-source')['verifyProductRuntimeSessionSourceV1']>[0],
) {
  return (await import('../product-production/preview-source')).verifyProductRuntimeSessionSourceV1(input)
}

const WORLD_RELEASE_RESOURCE_PROVIDER_PROXY_V1: ContextResourceProviderV1 = {
  version: 'context-resource-provider-v1',
  providerId: WORLD_RELEASE_PROVIDER_ID_V1,
  providerVersion: WORLD_RELEASE_PROVIDER_VERSION_V1,
  normalizationVersion: WORLD_RELEASE_NORMALIZATION_VERSION_V1,
  kinds: WORLD_RELEASE_RESOURCE_KINDS_V1,
  listMetadata: async input => (await import('../context-gateway/world-release-provider'))
    .WORLD_RELEASE_RESOURCE_PROVIDER_V1.listMetadata(input),
  searchMetadata: async input => (await import('../context-gateway/world-release-provider'))
    .WORLD_RELEASE_RESOURCE_PROVIDER_V1.searchMetadata(input),
  read: async input => (await import('../context-gateway/world-release-provider'))
    .WORLD_RELEASE_RESOURCE_PROVIDER_V1.read(input),
  readOriginal: async input => (await import('../context-gateway/world-release-provider'))
    .WORLD_RELEASE_RESOURCE_PROVIDER_V1.readOriginal!(input),
  fingerprint: async scope => (await import('../context-gateway/world-release-provider'))
    .WORLD_RELEASE_RESOURCE_PROVIDER_V1.fingerprint(scope),
  worldQuery: {
    openAuthor: async input => (await import('../context-gateway/world-release-provider')).WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.openAuthor(input),
    openPreparation: async input => (await import('../context-gateway/world-release-provider')).WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.openPreparation(input),
    openProduction: async input => (await import('../context-gateway/world-release-provider')).WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.openProduction(input),
    describe: async access => (await import('../context-gateway/world-release-provider')).WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.describe(access),
    bind: async (access, narrowing) => (await import('../context-gateway/world-release-provider')).WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.bind(access, narrowing),
    query: async (access, query) => (await import('../context-gateway/world-release-provider')).WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.query(access, query),
    close: async access => (await import('../context-gateway/world-release-provider')).WORLD_RELEASE_RESOURCE_PROVIDER_V1.worldQuery!.close(access),
  },
}

const TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_PROXY_V1: ContextResourceProviderV1 = {
  version: 'context-resource-provider-v1',
  providerId: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_ID_V1,
  providerVersion: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_VERSION_V1,
  normalizationVersion: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_NORMALIZATION_VERSION_V1,
  kinds: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_RESOURCE_KINDS_V1,
  listMetadata: async input => (await import('../open-world/runtime-ai-context-provider'))
    .TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_V1.listMetadata(input),
  searchMetadata: async input => (await import('../open-world/runtime-ai-context-provider'))
    .TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_V1.searchMetadata(input),
  read: async input => (await import('../open-world/runtime-ai-context-provider'))
    .TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_V1.read(input),
  readOriginal: async input => (await import('../open-world/runtime-ai-context-provider'))
    .TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_V1.readOriginal(input),
  fingerprint: async scope => (await import('../open-world/runtime-ai-context-provider'))
    .TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_V1.fingerprint(scope),
}

function ttrpgCommonIdentityProvider(): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-common-identity-context')).createTtrpgOpenCommonIdentityProviderV1()
  return { version: 'context-resource-provider-v1', providerId: 'storyforge.ttrpgOpenCommonIdentities',
    providerVersion: 'ttrpg-open-common-identities-provider-v1', normalizationVersion: 'ttrpg-open-common-identities-json-v1', kinds: ['fact'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope), openReadSession: async scope => (await load()).openReadSession!(scope) }
}
function ttrpgLearnedIdentityProvider(): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-identity-knowledge-context')).createTtrpgOpenLearnedIdentityProviderV1()
  return { version: 'context-resource-provider-v1', providerId: 'storyforge.ttrpgOpenLearnedIdentities',
    providerVersion: 'ttrpg-open-learned-identities-provider-v1', normalizationVersion: 'ttrpg-open-learned-identities-json-v1', kinds: ['fact'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope), openReadSession: async scope => (await load()).openReadSession!(scope) }
}
function ttrpgOpenProvider(sourceKey: 'ttrpgOpenAuthority' | 'ttrpgOpenKnowledge' | 'ttrpgOpenOracleHistory' | 'ttrpgOpenFacts' | 'ttrpgOpenGmOracleInput' | 'ttrpgOpenKpInput'): ContextResourceProviderV1 {
  const load = async () => {
    const module = await import('../ttrpg/open-context-provider')
    if (sourceKey === 'ttrpgOpenKpInput') return module.TTRPG_OPEN_KP_INPUT_PROVIDER_V1
    return sourceKey === 'ttrpgOpenAuthority' ? module.TTRPG_OPEN_AUTHORITY_PROVIDER_V1
      : sourceKey === 'ttrpgOpenKnowledge' ? module.TTRPG_OPEN_KNOWLEDGE_PROVIDER_V1
        : sourceKey === 'ttrpgOpenOracleHistory' ? module.TTRPG_OPEN_ORACLE_HISTORY_PROVIDER_V1
          : sourceKey === 'ttrpgOpenFacts' ? module.TTRPG_OPEN_FACTS_PROVIDER_V1 : module.TTRPG_OPEN_GM_ORACLE_INPUT_PROVIDER_V1
  }
  return { version: 'context-resource-provider-v1', providerId: `storyforge.${sourceKey}`,
    providerVersion: sourceKey === 'ttrpgOpenKnowledge' ? 'ttrpg-open-knowledge-provider-v2' : sourceKey === 'ttrpgOpenAuthority' ? 'ttrpg-open-actor-provider-v3' : sourceKey === 'ttrpgOpenKpInput' ? 'ttrpg-open-kp-provider-v3' : 'ttrpg-open-actor-provider-v1', normalizationVersion: 'ttrpg-open-actor-json-v1', kinds: ['fact'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}

function ttrpgOpenGuidanceProvider(consumer: 'actor' | 'party-narrator' | 'gm-assistant', sourceKey: string): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-context-guidance-provider')).createTtrpgOpenGuidanceProviderV1(consumer)
  return { version: 'context-resource-provider-v1', providerId: `storyforge.${sourceKey}`,
    providerVersion: 'ttrpg-open-guidance-provider-v1', normalizationVersion: 'ttrpg-open-guidance-json-v1', kinds: ['fact', 'reference'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}

function ttrpgOpenMemoryProvider(consumer: 'actor' | 'party-narrator', sourceKey: string): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-memory-context-provider')).createTtrpgOpenMemoryContextProviderV1(consumer)
  return { version: 'context-resource-provider-v1', providerId: `storyforge.${sourceKey}`,
    providerVersion: 'ttrpg-open-memory-provider-v1', normalizationVersion: 'ttrpg-open-memory-json-v1', kinds: ['fact', 'reference'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}

function ttrpgOpenBriefProvider(): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-brief-context')).createTtrpgOpenBriefContextProviderV1()
  return { version: 'context-resource-provider-v1', providerId: 'storyforge.ttrpgOpenBriefInput',
    providerVersion: 'ttrpg-open-brief-provider-v1', normalizationVersion: 'ttrpg-open-brief-json-v1', kinds: ['fact', 'reference'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}

function ttrpgOpenSituationProvider(): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-generated-situation-context')).createTtrpgOpenSituationContextProviderV1()
  return { version: 'context-resource-provider-v1', providerId: 'storyforge.ttrpgOpenSituationInput',
    providerVersion: 'ttrpg-open-situation-provider-v1', normalizationVersion: 'ttrpg-open-situation-json-v1', kinds: ['fact', 'reference'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}
function ttrpgOpenPublicSituationProvider(): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-public-situation-context')).createTtrpgOpenPublicSituationContextProviderV1()
  return { version: 'context-resource-provider-v1', providerId: 'storyforge.ttrpgOpenPublicSituationInput',
    providerVersion: 'ttrpg-open-public-situation-provider-v1', normalizationVersion: 'ttrpg-open-public-situation-json-v1', kinds: ['fact', 'reference'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}
function ttrpgOpenCommonOracleProvider(): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-common-oracle-context')).createTtrpgOpenCommonOracleContextProviderV1()
  return { version: 'context-resource-provider-v1', providerId: 'storyforge.ttrpgOpenCommonOracleInput',
    providerVersion: 'ttrpg-open-common-oracle-provider-v1', normalizationVersion: 'ttrpg-open-common-oracle-json-v1', kinds: ['fact', 'reference'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}
function ttrpgOpenEntityProvider(): ContextResourceProviderV1 {
  const load = async () => (await import('../ttrpg/open-entity-context')).createTtrpgOpenEntityContextProviderV1()
  return { version: 'context-resource-provider-v1', providerId: 'storyforge.ttrpgOpenEntityInput',
    providerVersion: 'ttrpg-open-entity-provider-v1', normalizationVersion: 'ttrpg-open-entity-json-v1', kinds: ['fact', 'reference'],
    listMetadata: async input => (await load()).listMetadata(input), searchMetadata: async input => (await load()).searchMetadata(input),
    read: async input => (await load()).read(input), readOriginal: async input => (await load()).readOriginal(input),
    fingerprint: async scope => (await load()).fingerprint(scope),
    openReadSession: async scope => (await load()).openReadSession!(scope) }
}

// Upper-product readers are lazy for the same reason as adaptation readers:
// their production Harnesses import the Skill registry, so eager imports here
// would create CONTEXT_SOURCES -> product Harness -> Skill -> CONTEXT_SOURCES.
async function readProductProductionBriefContext(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readProductProductionBriefContext(input)
}
async function ttrpgOpenProductionTaskProjectionEnabledV3(input: AssembleContextInput): Promise<boolean> {
  if (!Number.isSafeInteger(input.productProductionId) || !Number.isSafeInteger(input.productBuildId)
    || !input.productProductionTaskKey?.startsWith('ttrpg.open.')) return false
  return (await import('../product-production/context')).canReadTtrpgOpenProductionTaskProjectionV3(input)
}
async function readTtrpgOpenProductionTaskBriefContextV3(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTtrpgOpenProductionTaskBriefContextV3(input)
}
async function readTtrpgOpenProductionMediaInputsV3(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTtrpgOpenProductionMediaInputsV3(input)
}
async function readProductProductionArtifactInputs(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readProductProductionArtifactInputs(input)
}
async function readTextAdventureSceneScriptInputsV1(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTextAdventureSceneScriptInputsV1(input)
}
async function readTextAdventureDialogueInputsV1(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTextAdventureDialogueInputsV1(input)
}
async function readTextAdventureVisualQualityInputsV1(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTextAdventureVisualQualityInputsV1(input)
}
async function readTextAdventureVisualDirectionInputsV1(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTextAdventureVisualDirectionInputsV1(input)
}
async function readTextAdventureQualityInputsV1(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTextAdventureQualityInputsV1(input)
}
async function readTextAdventurePlaytestInputsV1(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTextAdventurePlaytestInputsV1(input)
}
async function readTextAdventureRepairFeedbackV1(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readTextAdventureRepairFeedbackV1(input)
}
async function readProductProductionQualityFeedback(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readProductProductionQualityFeedback(input)
}

async function readProductProductionRepairFeedback(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readProductProductionRepairFeedback(input)
}
async function readProductProductionEvolutionBase(input: AssembleContextInput): Promise<string> {
  return (await import('../product-production/context')).readProductProductionEvolutionBase(input)
}
async function readShortNovelProductionContext(input: AssembleContextInput): Promise<string> {
  return (await import('../short-novel/context')).readShortNovelProductionContextV1(input)
}
async function readShortNovelManuscriptContext(input: AssembleContextInput): Promise<string> {
  return (await import('../short-novel/context')).readShortNovelManuscriptContextV1(input)
}
async function readTextOpenWorldSourcePinContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/source-curation')).readTextOpenWorldSourcePinContextV1(input)
}
async function readTextOpenWorldCreatorEditTargetContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/creator-artifact-edit-context'))
    .readTextOpenWorldCreatorEditTargetContextV1(input)
}
async function readTextOpenWorldExperienceInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/experience-design')).readTextOpenWorldExperienceInputContextV1(input)
}
async function readTextOpenWorldGameplayRulesetInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/gameplay-ruleset')).readTextOpenWorldGameplayRulesetInputContextV1(input)
}
async function readTextOpenWorldPlayerBuildInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/player-build')).readTextOpenWorldPlayerBuildInputContextV1(input)
}
async function readTextOpenWorldStoryArchitectureInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/story-architecture')).readTextOpenWorldStoryArchitectureInputContextV1(input)
}
async function readTextOpenWorldRegionSkeletonInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/region-skeleton')).readTextOpenWorldRegionSkeletonInputContextV1(input)
}
async function readTextOpenWorldMainlineInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/mainline-production')).readTextOpenWorldMainlineInputContextV1(input)
}
async function readTextOpenWorldSignificantThreadsInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/significant-threads-production')).readTextOpenWorldSignificantThreadsInputContextV1(input)
}
async function readTextOpenWorldRegionNarrativePacksInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/region-narrative-packs-production')).readTextOpenWorldRegionNarrativePacksInputContextV1(input)
}
async function readTextOpenWorldQuestSkeletonsInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/quest-skeletons-production')).readTextOpenWorldQuestSkeletonsInputContextV1(input)
}
async function readTextOpenWorldProgressionCatalogsInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/progression-catalogs-production')).readTextOpenWorldProgressionCatalogsInputContextV1(input)
}
async function readTextOpenWorldEncounterCatalogInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/encounter-catalog-production')).readTextOpenWorldEncounterCatalogInputContextV1(input)
}
async function readTextOpenWorldItemRewardCatalogInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/item-reward-catalog-production')).readTextOpenWorldItemRewardCatalogInputContextV1(input)
}
async function readTextOpenWorldCraftingEconomyInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/crafting-economy-catalog-production')).readTextOpenWorldCraftingEconomyInputContextV1(input)
}
async function readTextOpenWorldNpcRuntimeInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/npc-runtime-catalog-production')).readTextOpenWorldNpcRuntimeInputContextV1(input)
}
async function readTextOpenWorldMapInteractionInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/map-interaction-catalog-production')).readTextOpenWorldMapInteractionInputContextV1(input)
}
async function readTextOpenWorldQuestFinalizeInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/quest-finalize-production')).readTextOpenWorldQuestFinalizeInputContextV1(input)
}
async function readTextOpenWorldSceneScriptsInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/scene-scripts-production')).readTextOpenWorldSceneScriptsInputContextV1(input)
}
async function readTextOpenWorldPresentationProfileInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/presentation-profile')).readTextOpenWorldPresentationProfileInputContextV1(input)
}
async function readTextOpenWorldSystemFinalizeInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/system-finalize-production')).readTextOpenWorldSystemFinalizeInputContextV1(input)
}
async function readTextOpenWorldBalanceReviewInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/quality-review-production')).readTextOpenWorldBalanceReviewInputContextV1(input)
}
async function readTextOpenWorldSemanticReviewInputContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../open-world/quality-review-production')).readTextOpenWorldSemanticReviewInputContextV1(input)
}
async function readTtrpgGmRuntimeContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../ttrpg/gm-context')).readTtrpgGmRuntimeContextV1(input)
}
async function readTtrpgPlayerRuntimeContextV1(input: AssembleContextInput): Promise<string> {
  return (await import('../ttrpg/player-context')).readTtrpgPlayerRuntimeContextV1(input)
}
async function requireTargetAdaptation(input: AssembleContextInput): Promise<AdaptationProject> {
  if (input.adaptationProjectId == null || !input.scope) throw new ScreenplayMessageErrorV1('msg_e8ca207cbf')
  const root = await db.adaptationProjects.get(input.adaptationProjectId)
  if (!root
    || root.projectId !== input.scope.projectId
    || root.worldId !== input.scope.worldId
    || root.workId !== input.scope.workId) {
    throw new ScreenplayMessageErrorV1('msg_e41f34dfa7')
  }
  return root
}

async function readAdaptationSourceManifestContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  const { inspectAdaptationFreshness, listActiveSourceUnits } = await loadAdaptationSourceReader()
  const [units, freshness] = await Promise.all([
    listActiveSourceUnits(root.id!),
    inspectAdaptationFreshness(root.id!),
  ])
  return [
    native('msg_43491837bf'),
    native('msg_1496eaa412', { p0: String(root.medium) }),
    native('msg_fa28d6a931', { p0: String(root.activeSourceManifestVersion) }),
    native('msg_3bce4dec8e', { p0: String(root.activeSourceManifestHash) }),
    native('msg_f4569629ee', { p0: String(root.sourceCoverage) }),
    native('msg_802a3e62b2', { p0: String(freshness.status) }),
    ...units.map(unit => native('msg_b2575734d8', { p0: String(unit.sourceUnitKey), p1: String(unit.sourceKind), p2: String(unit.label), p3: String(unit.order), p4: String(unit.wordCount), p5: String(unit.contentHash), p6: String(unit.summary) })),
    ...(freshness.changes.length ? [native('msg_d0cb3195ab'), ...freshness.changes.map(change => `- ${change.kind}｜${change.sourceUnitKey}｜${change.label}`)] : []),
  ].join('\n')
}

async function readAdaptationSourceContentContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  const { readAdaptationSourceContent } = await loadAdaptationSourceReader()
  const slice = await readAdaptationSourceContent({
    locale: input.locale,
    targetScope: input.scope!,
    adaptationProjectId: root.id!,
    manifestVersion: input.adaptationSourceManifestVersion!,
    sourceUnitKeys: input.adaptationSourceUnitKeys!,
  })
  return [
    native('msg_2838259900', { p0: String(slice.manifestVersion), p1: String(slice.sourceManifestHash) }),
    ...slice.units.map(unit => [
      `--- ${unit.sourceUnitKey}｜${unit.sourceKind}｜${unit.label}｜hash ${unit.contentHash} ---`,
      unit.content,
    ].join('\n')),
  ].join('\n\n')
}

async function readAdaptationBriefContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  if (!root.brief || root.briefSourceManifestVersion !== root.activeSourceManifestVersion) return ''
  return native('msg_3fa542b4a3', { p0: String(root.briefSourceManifestVersion), p1: String(JSON.stringify(root.brief)) })
}

async function readAdaptationPlanContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  if (!root.plan || root.planSourceManifestVersion !== root.activeSourceManifestVersion) return ''
  return native('msg_8670a5b3b2', { p0: String(root.planSourceManifestVersion), p1: String(JSON.stringify(root.plan)) })
}

async function readAdaptationSourceFactsContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  const { listAdaptationAnalysisV1 } = await import('../adaptation/analysis')
  const analysis = await listAdaptationAnalysisV1({
    scope: input.scope!,
    adaptationProjectId: root.id!,
    manifestVersion: root.activeSourceManifestVersion,
  })
  const facts = analysis.facts.filter(item => item.authorStatus === 'confirmed')
  const edges = analysis.edges.filter(item => item.authorStatus === 'confirmed')
  if (!facts.length && !edges.length) return ''
  return [
    native('msg_5bb15c3c92', { p0: String(root.activeSourceManifestVersion) }),
    ...facts.map(fact => `FACT ${fact.stableKey}｜${fact.kind}｜${fact.statement}｜subjects ${fact.subjectKeys.join(', ') || '-'}｜sources ${fact.sourceUnitKeys.join(', ')}`),
    ...edges.map(edge => `EDGE ${edge.stableKey}｜${edge.fromFactKey} -${edge.relation}-> ${edge.toFactKey}｜${edge.rationale}｜sources ${edge.sourceUnitKeys.join(', ')}`),
  ].join('\n')
}

async function readAdaptationDecisionsContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  const { listAdaptationAnalysisV1 } = await import('../adaptation/analysis')
  const { decisions } = await listAdaptationAnalysisV1({
    scope: input.scope!,
    adaptationProjectId: root.id!,
    manifestVersion: root.activeSourceManifestVersion,
  })
  const confirmed = decisions.filter(item => item.authorStatus === 'confirmed')
  if (!confirmed.length) return ''
  return [
    native('msg_789a0661e6', { p0: String(root.activeSourceManifestVersion) }),
    ...confirmed.map(decision => native('msg_13637e7df1', { p0: String(decision.stableKey), p1: String(decision.action), p2: String(decision.sourceFactKeys.join(', ') || native('msg_f6680d4970')), p3: String(decision.targetKeys.join(', ') || '-'), p4: String(decision.rationale) })),
  ].join('\n')
}

async function readScreenplayCurrentScenesContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'screenplay' || !input.screenplaySceneIds?.length) return ''
  const scenes = await db.screenplayScenes.bulkGet(input.screenplaySceneIds)
  if (scenes.some(scene => !scene || scene.adaptationProjectId !== root.id || scene.workId !== root.workId)) throw new ScreenplayMessageErrorV1('msg_f096489bab')
  return [native('msg_50d5198ac1'), ...(scenes as NonNullable<typeof scenes[number]>[]).map(scene => [
    native('msg_1a2f990394', { p0: String(scene.stableKey), p1: String(scene.episodeNumber), p2: String(scene.sceneNumber), p3: String(scene.intExt), p4: String(scene.location), p5: String(scene.timeOfDay), p6: String(scene.status), p7: String(scene.estimatedSeconds) }),
    native('msg_f7a6be59ba', { p0: String(scene.summary) }),
    ...scene.blocks.map(block => block.type === 'character' ? `${block.type}｜${block.name}${block.extension ? ` (${block.extension})` : ''}` : `${block.type}｜${block.text}`),
  ].join('\n'))].join('\n\n')
}

async function readScreenplayBeatsContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'screenplay') return ''
  const beats = await db.screenplayBeats
    .where('[adaptationProjectId+manifestVersion]')
    .equals([root.id!, root.activeSourceManifestVersion])
    .sortBy('order')
  if (!beats.length) return ''
  return [
    native('msg_c295f1fba9', { p0: String(root.activeSourceManifestVersion) }),
    ...beats.map(beat => native('msg_93ba5cf788', { p0: String(beat.stableKey), p1: String(beat.scope), p2: String(beat.episodeNumber), p3: String(beat.sectionKey), p4: String(beat.objective), p5: String(beat.turn), p6: String(beat.outcome), p7: String(beat.conflict), p8: String(beat.estimatedSeconds), p9: String(beat.causalFactKeys.join(', ') || '-'), p10: String(beat.decisionKeys.join(', ')), p11: String(beat.sourceUnitKeys.join(', ')) })),
  ].join('\n')
}

async function readScreenplaySceneCardsContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'screenplay') return ''
  const cards = await db.screenplaySceneCards
    .where('[adaptationProjectId+manifestVersion]')
    .equals([root.id!, root.activeSourceManifestVersion])
    .sortBy('order')
  if (!cards.length) return ''
  return [
    native('msg_b636166fdf', { p0: String(root.activeSourceManifestVersion) }),
    ...cards.map(card => native('msg_5ffe6db516', { p0: String(card.stableKey), p1: String(card.beatKey), p2: String(card.episodeNumber), p3: String(card.sceneNumber), p4: String(card.purpose), p5: String(card.conflict), p6: String(card.entryState), p7: String(card.visibleAction), p8: String(card.informationReveal), p9: String(card.exitState), p10: String(card.estimatedSeconds), p11: String(card.sourceUnitKeys.join(', ')) })),
  ].join('\n')
}

async function readScreenplayReviewIssuesContext(input: AssembleContextInput): Promise<string> {
  const preparing = screenplayContextTranslatorV1(input.locale ?? 'zh-CN')
  const native = await (Dexie.currentTransaction ? Dexie.waitFor(preparing) : preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'screenplay') return ''
  const issues = await db.screenplayReviewIssues
    .where('[adaptationProjectId+manifestVersion]')
    .equals([root.id!, root.activeSourceManifestVersion])
    .toArray()
  const open = issues.filter(issue => issue.status === 'open')
  if (!open.length) return ''
  return [
    native('msg_5da823aed4', { p0: String(root.activeSourceManifestVersion) }),
    ...open.map(issue => native('msg_f49ebc0c77', { p0: String(issue.stableKey), p1: String(issue.category), p2: String(issue.severity), p3: String(issue.sceneKey), p4: String(issue.blockId ? ` block ${issue.blockId}` : ''), p5: String(issue.reviewedSceneRevision), p6: String(issue.evidence), p7: String(issue.problem), p8: String(issue.suggestion) })),
  ].join('\n')
}

async function readComicVisualBibleContext(input: AssembleContextInput): Promise<string> {
  const preparing=prepareComicGenerationLocaleV1(input.locale??'zh-CN')
  await (Dexie.currentTransaction?Dexie.waitFor(preparing):preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'comic' || !root.visualBible || root.visualBibleSourceManifestVersion !== root.activeSourceManifestVersion) return ''
  const [subjects, assets] = await Promise.all([
    db.comicVisualSubjects.where('adaptationProjectId').equals(root.id!).toArray(),
    db.comicMediaAssets.where('adaptationProjectId').equals(root.id!).toArray(),
  ])
  const availableKeys = new Set(assets.filter(asset => asset.disposition === 'available').map(asset => asset.stableKey))
  return [
    comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_df86a79c5b', { p0: String(root.visualBibleSourceManifestVersion) }),
    JSON.stringify(root.visualBible),
    comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_6f76fdef2f'),
    ...subjects.sort((left, right) => left.stableKey.localeCompare(right.stableKey)).map(subject => JSON.stringify({
      stableKey: subject.stableKey,
      kind: subject.kind,
      label: subject.label,
      design: subject.design,
      sourceUnitIds: subject.sourceUnitIds,
      referenceAssetKey: subject.selectedMediaAssetKey && availableKeys.has(subject.selectedMediaAssetKey) ? subject.selectedMediaAssetKey : null,
      status: subject.status,
    })),
  ].join('\n')
}

async function readComicScriptBeatsContext(input: AssembleContextInput): Promise<string> {
  const preparing=prepareComicGenerationLocaleV1(input.locale??'zh-CN')
  await (Dexie.currentTransaction?Dexie.waitFor(preparing):preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'comic') return ''
  const rows = await db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).sortBy('order')
  return rows.length ? [comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_fd8843dccb'), ...rows.map(row => comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_0f1c2fd45e', { p0: String(row.stableKey), p1: String(row.chapterNumber), p2: String(row.narrativeFunction), p3: String(row.visualAction), p4: String(row.dialogueIntent || '-'), p5: String(row.emotion), p6: String(row.causalFactKeys.join(',')), p7: String(row.decisionKeys.join(',')), p8: String(row.sourceUnitKeys.join(',')) }))].join('\n') : ''
}

async function readComicPagePlansContext(input: AssembleContextInput): Promise<string> {
  const preparing=prepareComicGenerationLocaleV1(input.locale??'zh-CN')
  await (Dexie.currentTransaction?Dexie.waitFor(preparing):preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'comic') return ''
  const rows = await db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).sortBy('order')
  return rows.length ? [comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_07efce9e1d'), ...rows.map(row => comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_7c780f6410', { p0: String(row.stableKey), p1: String(row.pageNumber), p2: String(row.chapterNumber), p3: String(row.goal), p4: String(row.beatKeys.join(',')), p5: String(row.endReveal || '-'), p6: String(row.pageTurn), p7: String(row.expectedPanelCount), p8: String(row.textBudget) }))].join('\n') : ''
}

async function readComicSelectedMediaContext(input: AssembleContextInput): Promise<string> {
  const preparing=prepareComicGenerationLocaleV1(input.locale??'zh-CN')
  await (Dexie.currentTransaction?Dexie.waitFor(preparing):preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'comic') return ''
  const [pages, assets, subjects] = await Promise.all([
    db.comicPages.where('adaptationProjectId').equals(root.id!).toArray(),
    db.comicMediaAssets.where('adaptationProjectId').equals(root.id!).toArray(),
    db.comicVisualSubjects.where('adaptationProjectId').equals(root.id!).toArray(),
  ])
  const pageIds = pages.flatMap(page => page.id == null ? [] : [page.id]); const panels = pageIds.length ? await db.comicPanels.where('pageId').anyOf(pageIds).toArray() : []
  const selected = new Set([...panels.flatMap(panel => panel.selectedMediaAssetKey ? [panel.selectedMediaAssetKey] : []), ...subjects.flatMap(subject => subject.selectedMediaAssetKey ? [subject.selectedMediaAssetKey] : [])])
  const rows = assets.filter(asset => selected.has(asset.stableKey) && asset.disposition === 'available')
  return rows.length ? [comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_ef8b0feb68'), ...rows.map(asset => JSON.stringify({ assetKey: asset.stableKey, role: asset.role, origin: asset.origin, panelKey: panels.find(panel => panel.id === asset.panelId)?.stableKey ?? null, subjectKey: asset.subjectKey, contentHashEvidence: asset.requestHash ?? null, referenceAssetKeys: asset.referenceAssetKeys, providerReceipt: asset.providerReceipt, rights: asset.rights, quality: asset.quality }))].join('\n') : ''
}

async function readComicReviewIssuesContext(input: AssembleContextInput): Promise<string> {
  const preparing=prepareComicGenerationLocaleV1(input.locale??'zh-CN')
  await (Dexie.currentTransaction?Dexie.waitFor(preparing):preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'comic') return ''
  const rows = await db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).filter(row => row.status === 'open').toArray()
  return rows.length ? [comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_4e5faf2042'), ...rows.map(row => comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_b660e64711', { p0: String(row.stableKey), p1: String(row.category), p2: String(row.severity), p3: String(row.pageKey), p4: String(row.panelKey ? ` panel ${row.panelKey}` : ''), p5: String(row.subjectKey ? ` subject ${row.subjectKey}` : ''), p6: String(row.assetKey ? ` asset ${row.assetKey}` : ''), p7: String(row.problem), p8: String(row.evidence), p9: String(row.suggestion) }))].join('\n') : ''
}

async function readComicCurrentPagesContext(input: AssembleContextInput): Promise<string> {
  const preparing=prepareComicGenerationLocaleV1(input.locale??'zh-CN')
  await (Dexie.currentTransaction?Dexie.waitFor(preparing):preparing)

  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'comic' || !input.comicPageIds?.length) return ''
  const pages = await db.comicPages.bulkGet(input.comicPageIds)
  if (pages.some(page => !page || page.adaptationProjectId !== root.id || page.workId !== root.workId)) throw new Error(comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_0338849bdb'))
  const pageIds = (pages as NonNullable<typeof pages[number]>[]).map(page => page.id!)
  const panels = await db.comicPanels.where('pageId').anyOf(pageIds).toArray()
  return [comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_74529ad67d'), ...(pages as NonNullable<typeof pages[number]>[]).map(page => [
    comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_f40f1cef95', { p0: String(page.stableKey), p1: String(page.chapterNumber), p2: String(page.order + 1), p3: String(page.status) }),
    comicGenerationTextV1(input.locale ?? 'zh-CN', 'msg_543a452a36', { p0: String(page.summary) }),
    ...panels.filter(panel => panel.pageId === page.id).sort((left, right) => left.order - right.order).map(panel => JSON.stringify({
      stableKey: panel.stableKey,
      order: panel.order,
      frame: panel.frame,
      shot: panel.shot,
      action: panel.action,
      visualPrompt: panel.visualPrompt,
      negativePrompt: panel.negativePrompt,
      continuityRefs: panel.continuityRefs,
      lettering: panel.lettering,
      selectedMediaAssetKey: panel.selectedMediaAssetKey,
      sourceUnitIds: panel.sourceUnitIds,
      status: panel.status,
    })),
  ].join('\n'))].join('\n\n')
}

async function readMotionDramaProductionContext(input: AssembleContextInput): Promise<string> {
  const locale=input.locale??'zh-CN'
  await prepareMotionGenerationLocaleV1(locale)
  const root = await requireTargetAdaptation(input)
  if (root.medium !== 'motion-drama') return ''
  const production = await db.motionDramaProductions.where('workId').equals(root.workId).first()
  if (!production || production.adaptationProjectId !== root.id) return ''
  const episodeNumber = production.currentEpisodeNumber
  const [bibles, episodes, scenes, subjects, versions, shots, references, issues] = await Promise.all([
    db.motionDramaSeriesBibles.where('adaptationProjectId').equals(root.id!).toArray(),
    db.motionDramaEpisodes.where('adaptationProjectId').equals(root.id!).toArray(),
    db.motionDramaScriptScenes.where('adaptationProjectId').equals(root.id!).filter(row => row.episodeNumber === episodeNumber).sortBy('order'),
    db.motionDramaAssetSubjects.where('adaptationProjectId').equals(root.id!).toArray(),
    db.motionDramaAssetVersions.where('adaptationProjectId').equals(root.id!).toArray(),
    db.motionDramaShots.where('adaptationProjectId').equals(root.id!).filter(row => row.episodeNumber === episodeNumber).sortBy('order'),
    db.motionDramaShotReferences.where('adaptationProjectId').equals(root.id!).filter(row => row.selected).toArray(),
    db.motionDramaReviewIssues.where('adaptationProjectId').equals(root.id!).filter(row => row.episodeNumber === episodeNumber && row.status === 'open').toArray(),
  ])
  const bible = production.activeSeriesBibleVersion == null
    ? null
    : bibles.find(row => row.version === production.activeSeriesBibleVersion) ?? null
  const episode = episodes.find(row => row.episodeNumber === episodeNumber) ?? null
  const selectedVersionKeys = new Set(subjects.flatMap(row => row.selectedVersionKey ? [row.selectedVersionKey] : []))
  const selectedVersions = versions.filter(row => selectedVersionKeys.has(row.stableKey))
  const shotKeys = new Set(shots.map(row => row.stableKey))
  return [
    motionGenerationTextV1(locale, 'msg_9c6041550a', { p0: episodeNumber, p1: root.activeSourceManifestVersion }),
    motionGenerationTextV1(locale, 'msg_605025b54e', { p0: JSON.stringify(motionModelTargetV1(root.targetSpec,locale)) }),
    motionGenerationTextV1(locale, 'msg_a09d721e04', { p0: production.phase, p1: production.revision }),
    bible ? motionGenerationTextV1(locale, 'msg_ca3152c913', { p0: bible.version, p1: JSON.stringify(bible.bible) }) : '',
    subjects.length ? motionGenerationTextV1(locale, 'msg_862d203a49', { p0: subjects.map(row => JSON.stringify({ stableKey: row.stableKey, kind: row.kind, label: row.label, identity: row.identity, appearance: row.appearance, palette: row.palette, materials: row.materials, continuityLocks: row.continuityLocks, prohibitedChanges: row.prohibitedChanges, basePrompt: row.basePrompt, negativePrompt: row.negativePrompt, referenceBrief: row.referenceBrief, sourceUnitKeys: row.sourceUnitKeys, selectedVersionKey: row.selectedVersionKey })).join('\n') }) : '',
    selectedVersions.length ? motionGenerationTextV1(locale, 'msg_e129cf3c20', { p0: selectedVersions.map(row => JSON.stringify({ subjectKey: row.subjectKey, stableKey: row.stableKey, origin: row.origin, provider: row.provider, model: row.model, blobObjectId: row.blobObjectId, contentHash: row.contentHash, rights: row.rights, referenceNotes: row.referenceNotes })).join('\n') }) : '',
    episode ? motionGenerationTextV1(locale, 'msg_d7ef297222', { p0: JSON.stringify({ stableKey: episode.stableKey, episodeNumber: episode.episodeNumber, title: episode.title, logline: episode.logline, synopsis: episode.synopsis, openingHook: episode.openingHook, beats: episode.beats, endHook: episode.endHook, continuityIn: episode.continuityIn, continuityOut: episode.continuityOut, sourceUnitKeys: episode.sourceUnitKeys, revision: episode.revision }) }) : '',
    scenes.length ? motionGenerationTextV1(locale, 'msg_2d2df4922d', { p0: scenes.map(row => JSON.stringify({ stableKey: row.stableKey, sceneNumber: row.sceneNumber, heading: row.heading, location: row.location, timeOfDay: row.timeOfDay, dramaticPurpose: row.dramaticPurpose, entryState: row.entryState, exitState: row.exitState, visibleAction: row.visibleAction, dialogue: row.dialogue, narration: row.narration, soundCues: row.soundCues, emotionalTurn: row.emotionalTurn, estimatedSeconds: row.estimatedSeconds, characterKeys: row.characterKeys, sourceUnitKeys: row.sourceUnitKeys, revision: row.revision })).join('\n') }) : '',
    shots.length ? motionGenerationTextV1(locale, 'msg_57dff66521', { p0: shots.map(row => JSON.stringify({ stableKey: row.stableKey, sceneKey: row.sceneKey, shotNumber: row.shotNumber, order: row.order, narrativeFunction: row.narrativeFunction, targetSeconds: row.targetSeconds, shotSize: row.shotSize, cameraAngle: row.cameraAngle, cameraMovement: row.cameraMovement, composition: row.composition, visibleAction: row.visibleAction, performance: row.performance, lighting: row.lighting, transitionIn: row.transitionIn, transitionOut: row.transitionOut, dialogue: row.dialogue, narration: row.narration, soundPlan: row.soundPlan, subjectKeys: row.subjectKeys, sourceUnitKeys: row.sourceUnitKeys, imagePrompt: row.imagePrompt, negativeImagePrompt: row.negativeImagePrompt, firstFramePrompt: row.firstFramePrompt, keyFramePrompt: row.keyFramePrompt, lastFramePrompt: row.lastFramePrompt, videoPrompt: row.videoPrompt, negativeVideoPrompt: row.negativeVideoPrompt, revision: row.revision })).join('\n') }) : '',
    references.length ? motionGenerationTextV1(locale, 'msg_41bba19296', { p0: references.filter(row => shotKeys.has(row.shotKey)).map(row => JSON.stringify({ shotKey: row.shotKey, role: row.role, subjectKey: row.subjectKey, assetVersionId: row.assetVersionId, blobObjectId: row.blobObjectId, timing: row.timing, note: row.note })).join('\n') }) : '',
    issues.length ? motionGenerationTextV1(locale, 'msg_d9f3f012cf', { p0: issues.map(row => motionGenerationTextV1(locale, 'msg_6895726921', {p0:row.stableKey,p1:row.category,p2:row.severity,p3:row.sceneKey??'-',p4:row.shotKey??'-',p5:row.problem,p6:row.evidence,p7:row.suggestion})).join('\n') }) : '',
  ].filter(Boolean).join('\n\n')
}

/** Check the caller's Work before any runtime source or event payload is opened. */
export async function assertRuntimeContextOwner(input: AssembleContextInput) {
  const { projectId, productRuntimeSessionId, scope: requestedScope } = input
  if (productRuntimeSessionId == null || !Number.isSafeInteger(productRuntimeSessionId) || productRuntimeSessionId < 1) {
    throw new SfProjectCopyError("/source_93e8a7009317a648cdd4c244", '[runtime-context] 运行实例标识无效')
  }
  const scope = await resolveScope({ projectId, scope: requestedScope && { ...requestedScope } })
  const session = await db.productRuntimeSessions.get(productRuntimeSessionId)
  if (!session || session.projectId !== scope.projectId || session.worldId !== scope.worldId || session.workId !== scope.workId) {
    throw new SfProjectCopyError("/source_4de1928c4e45f9d1d24ce7a3", '[runtime-context] 运行实例不属于当前 Project/World/Work')
  }
  return { scope, session }
}

async function readBoundRuntimeContextSession(
  input: AssembleContextInput,
  kinds?: readonly ProductRuntimeSession['kind'][],
) {
  if (input.productRuntimeSessionId == null) return null
  const worldGroupId = input.worldGroupId
  const binding = await assertRuntimeContextOwner(input)
  const matchesView = (session: ProductRuntimeSession) =>
    (!kinds || kinds.includes(session.kind))
    && (worldGroupId === undefined || (session.worldGroupId ?? null) === (worldGroupId ?? null))
  if (!matchesView(binding.session)) return null
  // Legacy Canon snapshots use their existing verified snapshot path below.
  const { session, scope } = binding
  if (!session.runtimeSourceHash && session.productReleaseId == null && session.productBuildId == null) return binding
  const { assertInstanceBinding } = await import('../product/runtime-instances')
  const verified = await assertInstanceBinding(session.id!, scope)
  return matchesView(verified) ? { session: verified, scope } : null
}

async function readProductRuntimeStateForContext(session: ProductRuntimeSession) {
  const { readVerifiedProductRuntimeHeadV1 } = await import('../product/runtime-core')
  return (await readVerifiedProductRuntimeHeadV1(session)).state
}

async function readActiveNarrativeBlueprint(input: AssembleContextInput): Promise<string> {
  const t = registeredContextTranslator(input.locale ?? 'zh-CN')
  const scope = input.scope ?? await resolveScope({ projectId: input.projectId })
  const work = await db.works.get(scope.workId)
  const moduleId = work?.activeNarrativeModuleId
  if (moduleId == null) return ''
  const module = await db.narrativeModules.get(moduleId) as NarrativeModule | undefined
  if (!module || !await assertRecordInScope(scope, 'narrativeModules', module)) return ''
  const nodes = (await db.narrativeNodes.where('moduleId').equals(moduleId).sortBy('order')) as NarrativeNode[]
  const nodeLines = nodes.map(node => {
    const successors = (() => {
      try {
        const parsed = JSON.parse(node.successorKeysJson)
        return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string') : []
      } catch { return [] }
    })()
    const condition = node.conditionJson !== '{}' ? t('stateBlueprintCondition', { text: String(node.conditionJson) }) : ''
    const effects = node.effectsJson !== '[]' ? t('stateBlueprintEffects', { text: String(node.effectsJson) }) : ''
    return `- [${node.key}] ${node.kind}｜${node.title}${node.summary ? `｜${node.summary}` : ''}${condition}${effects}${successors.length ? t('stateBlueprintSuccessors', { text: successors.join(t('stateListSeparator')) }) : ''}`
  })
  return [
    t('stateBlueprintHeading'),
    t('stateBlueprintKind', { text: String(module.kind) }),
    t('stateBlueprintName', { text: String(module.title) }),
    module.description ? t('stateBlueprintDescription', { text: String(module.description) }) : '',
    t('stateBlueprintEntry', { text: String(module.entryNodeKey ?? t('stateBlueprintUnset')) }),
    ...nodeLines,
    t('stateBlueprintRequirement'),
  ].filter(Boolean).join('\n')
}

async function readProductRuntimeContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  const bound = await readBoundRuntimeContextSession(input)
  if (!bound) return ''
  const { session, scope } = bound
  let sourceLabel: string
  let sourceWorldGroupId: number | null
  let sourceHash: string
  let sourceLines: string[]
  if (session.runtimeSourceHash) {
    if (session.worldId == null || session.workId == null) throw new SfProjectCopyError("/source_1727b510e558634b32fb5346", '正式产品实例缺少 Workspace 绑定。')
    const playable = await verifyPlayableRuntimeSession({
      scope,
      session,
    })
    if (playable.runtimeSourceHash !== session.runtimeSourceHash) throw new SfProjectCopyError("/source_91ac207ca51dbea4e05ca0d4", 'RuntimePackage 校验失败。')
    sourceLabel = playable.runtimePackage.definition.title
    sourceWorldGroupId = session.worldGroupId ?? null
    sourceHash = playable.runtimeSourceHash
    sourceLines = playable.runtimePackage.sourceWorld.selection.resourceKeys.slice(0, 120)
      .map(resourceKey => ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_98fb2d9858fe5f9b47687374", `- ${sfRuntimeP0}｜冻结产品来源`, {p0: sfRuntimeP0}))(`${(resourceKey)}`))
  } else {
    const snapshot = parseProductRuntimeCanonSnapshot(session.canonSnapshotJson)
    if (!snapshot || !(await verifyProductRuntimeCanonSnapshot(snapshot))) {
      throw new SfProjectCopyError("/source_b51de99cd82acc8a16ce4fef", '冻结运行时 Canon 快照校验失败。')
    }
    sourceLabel = snapshot.worldLabel
    sourceWorldGroupId = snapshot.worldGroupId ?? null
    sourceHash = snapshot.snapshotHash
    sourceLines = snapshot.sources.slice(0, 120).map(source => (
      `- ${source.sourceKey}｜${source.kind}｜${source.name}${source.summary ? `｜${source.summary}` : ''}`
    ))
  }
  const state = await readProductRuntimeStateForContext(session)
  const entityLines = Object.values(state.entities).slice(0, 120).map(entity => {
    const attributes = Object.entries(entity.attributes)
      .slice(0, 16)
      .map(([key, value]) => `${key}=${String(value)}`)
      .join(', ')
    return ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_4ceb03ffd069295f808b8479", `- ${sfRuntimeP0}｜${sfRuntimeP1}｜${sfRuntimeP2}｜地点=${sfRuntimeP3}｜生命周期=${sfRuntimeP4}${sfRuntimeP5}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5}))(`${(entity.entityKey)}`, `${(entity.kind)}`, `${(entity.name)}`, `${(entity.locationKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(entity.lifecycleStatus)}`, `${(attributes ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_30c3f72d8f5519dcb2ba6709", `｜属性=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(attributes)}`) : '')}`)
  })
  const memoryLines = state.memories.slice(-80).map(memory => (
    `- ${memory.subjectKey}｜${memory.status}｜${memory.content}`
  ))
  const narrativeLines = state.narratives.slice(-40).map(item => `- #${item.eventSequence} ${item.text}`)
  const ttrpg = state.ttrpg
  const ttrpgLines = ttrpg ? [
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_caf42c5dd85a73d5b63102ce", `- 场景=${sfRuntimeP0}｜状态=${sfRuntimeP1}｜地点=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(ttrpg.scene?.title ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6e0d6919f8e55ded60f6a37", '未开始'))}`, `${(ttrpg.scene?.status ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(ttrpg.scene?.locationKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_994c01232a67d799c44f195e", `- 回合=${sfRuntimeP0}｜当前行动者=${sfRuntimeP1}｜顺序=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(ttrpg.round)}`, `${(ttrpg.activeActorKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(ttrpg.turnOrder.join(' → ') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    ...ttrpg.actions.slice(-20).map(action => ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_71e86b8b726595a8d88cc94b", `- 动作 #${sfRuntimeP0}｜${sfRuntimeP1}｜${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(action.eventSequence)}`, `${(action.actorKey)}`, `${(action.text)}`)),
    ...ttrpg.checks.slice(-20).map(check => (
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string, sfRuntimeP6: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_3f66624e770de901dcf49164", `- 检定 #${sfRuntimeP0}｜${sfRuntimeP1}｜${sfRuntimeP2}｜${sfRuntimeP3}=${sfRuntimeP4} vs DC ${sfRuntimeP5}｜${sfRuntimeP6}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5, p6: sfRuntimeP6}))(`${(check.eventSequence)}`, `${(check.actorKey)}`, `${(check.skill)}`, `${(check.expression)}`, `${(check.total)}`, `${(check.dc)}`, `${(check.success ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_053461ce86d265729d98285c", '成功') : formatRuntimeContextText(sfRuntimeContextLocale, "/source_772d834db49ccda1adb7a8b4", '失败'))}`)
    )),
    ...(ttrpg.attacks ?? []).slice(-20).map(attack => (
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_1ebad04cd94482e9ea66fd1b", `- 攻击｜${sfRuntimeP0} → ${sfRuntimeP1}｜${sfRuntimeP2}=${sfRuntimeP3} vs AC ${sfRuntimeP4}｜${sfRuntimeP5}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5}))(`${(attack.actorKey)}`, `${(attack.targetKey)}`, `${(attack.attackExpression)}`, `${(attack.attackTotal)}`, `${(attack.armorClass)}`, `${(attack.hit ? ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_65d7ab7e300e01b646a41659", `命中，${sfRuntimeP0} ${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(attack.resourceKey)}`, `${(attack.damageTotal)}`) : formatRuntimeContextText(sfRuntimeContextLocale, "/source_f3a76d896853c1df27830b27", '未命中'))}`)
    )),
    ...(ttrpg.encounter ? [
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_124e75dee2b5c55fcfded1a0", `- 遭遇=${sfRuntimeP0}｜状态=${sfRuntimeP1}｜战斗回合=${sfRuntimeP2}｜当前=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(ttrpg.encounter.title)}`, `${(ttrpg.encounter.status)}`, `${(ttrpg.encounter.round)}`, `${(ttrpg.encounter.activeActorKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
      ...ttrpg.encounter.turnOrder.map(key => {
        const combatant = ttrpg.encounter?.combatants[key]
        if (!combatant) return ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_be1c9ebe8d4b5ec8c37cf44e", `- 参与者=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(key)}`)
        const resources = Object.entries(combatant.resources).map(([name, resource]) => `${name}=${resource.current}/${resource.maximum}`).join(', ')
        const conditions = combatant.conditions.map(condition => `${condition.name}${condition.stacks > 1 ? `×${condition.stacks}` : ''}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无')
        return ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_98bda9029f76de6ff0c2263e", `- 战斗参与者=${sfRuntimeP0}｜先攻=${sfRuntimeP1}｜AC=${sfRuntimeP2}｜资源=${sfRuntimeP3}｜状态=${sfRuntimeP4}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4}))(`${(key)}`, `${(combatant.initiative)}`, `${(combatant.armorClass)}`, `${(resources)}`, `${(conditions)}`)
      }),
    ] : []),
    ...(ttrpg.campaign ? [
      ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_f87d951763b68f4723ce5fc5", `- 长期战役摘要=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(ttrpg.campaign.summary || formatRuntimeContextText(sfRuntimeContextLocale, "/source_4727e6ddb141863b54ba9d3a", '暂无'))}`),
      ...ttrpg.campaign.quests.slice(-40).map(quest => (
        ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_53c0638d2c9d728b67f80a24", `- 任务=${sfRuntimeP0}｜${sfRuntimeP1}｜状态=${sfRuntimeP2}｜优先级=${sfRuntimeP3}${sfRuntimeP4}${sfRuntimeP5}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5}))(`${(quest.questId)}`, `${(quest.title)}`, `${(quest.status)}`, `${(quest.priority)}`, `${(quest.dueClock == null ? '' : ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_4bcf04ac4a1671c23f7203f0", `｜期限=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(quest.dueClock)}`))}`, `${(quest.description ? `｜${quest.description}` : '')}`)
      )),
      ...ttrpg.campaign.npcSchedules.slice(-40).map(schedule => (
        ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string, sfRuntimeP6: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_569f8ab03a63b2e07a83224c", `- NPC日程=${sfRuntimeP0}｜${sfRuntimeP1}｜${sfRuntimeP2}-${sfRuntimeP3}｜地点=${sfRuntimeP4}｜${sfRuntimeP5}｜重复=${sfRuntimeP6}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5, p6: sfRuntimeP6}))(`${(schedule.scheduleId)}`, `${(schedule.entityKey)}`, `${(schedule.startClock)}`, `${(schedule.endClock ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_1882ae19b6a20526ebd7e976", '持续'))}`, `${(schedule.locationKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(schedule.activity)}`, `${(schedule.recurrence)}`)
      )),
    ] : []),
  ] : []
  const interactionLines = state.interaction ? [
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_4c69b8879127c525236af28e", `- 场景=${sfRuntimeP0}｜玩家回合=${sfRuntimeP1}｜导演剩余预算=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(state.interaction.activeScene?.title ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6e0d6919f8e55ded60f6a37", '未开始'))}`, `${(state.interaction.totalPlayerTurns)}`, `${(state.interaction.remainingDirectorBudget)}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_6c3492332220ee0b65c6dee5", `- 当前参与者=${sfRuntimeP0}｜开放线索=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(state.interaction.activeScene?.activeParticipantKeys.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(state.interaction.threads.filter(item => item.status === 'open').map(item => item.threadKey).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
  ] : []
  return [
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_9bdcd8b0e8fd22117076c41d", `【冻结运行时会话】${sfRuntimeP0}｜类型=${sfRuntimeP1}｜逻辑时间=${sfRuntimeP2}｜事件序号=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(session.title)}`, `${(session.kind)}`, `${(state.clock)}`, `${(state.lastSequence)}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_541a82c72be64b5b68f15d87", `【冻结来源】${sfRuntimeP0}｜worldGroupId=${sfRuntimeP1}｜hash=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(sourceLabel)}`, `${(sourceWorldGroupId ?? 'null')}`, `${(sourceHash.slice(0, 16))}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_7fdb60e9f26ee0f351a0b02a", '【冻结 Canon 来源（只读）】'),
    ...(sourceLines.length ? sourceLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_19cc98b69f3ec96db14facdd", '- 暂无冻结来源')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_8fe2295d9440c1f15cc96d3c", '【运行时实体（只读）】'),
    ...(entityLines.length ? entityLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f77f1512faf538ba655528f2", '- 暂无运行时实体')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_4fd9ad937a8946d7c259f0db", '【运行时记忆（只读）】'),
    ...(memoryLines.length ? memoryLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_0c2dd233f6acae41195f8875", '- 暂无记忆')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_70f7897d0eaf7dcafa77d639", '【最近运行时叙事（只读）】'),
    ...(narrativeLines.length ? narrativeLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_3c1a1c9c70bdc1655409e231", '- 暂无叙事')]),
    ...(ttrpgLines.length ? [formatRuntimeContextText(sfRuntimeContextLocale, "/source_60f69463e3880dd926ef5e27", '【跑团场景与回合（只读）】'), ...ttrpgLines] : []),
    ...(interactionLines.length ? [formatRuntimeContextText(sfRuntimeContextLocale, "/source_397bb0290785ad42249d7c15", '【角色互动状态（逐角色知识边界，只读）】'), ...interactionLines] : []),
  ].join('\n')
}

async function readChatMemoryReviewContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  if (!input.scope || input.productRuntimeSessionId == null || input.chatMemoryCandidateRunId == null) return ''
  const {readChatMemoryReviewSourceV1} = await import('../character-interaction/memory-review-source')
  return ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_cb7b0d80ccb9b7a130fc72a7", `【待审查记忆及实际共同可见来源；尚未采用】\n${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(await readChatMemoryReviewSourceV1(input.scope, input.productRuntimeSessionId, input.chatMemoryCandidateRunId, input.worldGroupId ?? null))}`)
}

async function readChatSituationCandidateContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  if (!input.scope || input.productRuntimeSessionId == null || input.chatSituationCandidateRunId == null) return ''
  const bound = await readBoundRuntimeContextSession(input, ['character-interaction'])
  if (!bound) return ''
  const {readLatestVerifiedAgentRunCheckpointV1} = await import('../agent/run/checkpoint')
  const saved = await readLatestVerifiedAgentRunCheckpointV1(bound.scope, input.chatSituationCandidateRunId, {owner: 'instance'})
  if (!saved || saved.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId) return ''
  const candidate = saved.resumePayload as {kind?: string; draft?: unknown}
  if (candidate?.kind !== 'chat-situation-candidate') return ''
  const {parseChatSituationDraftV1} = await import('../character-interaction/narrative-situations')
  return ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_fd3ac1d4304cb5367215857f", `【本次持久化情境候选，仅供审查，尚未发生】\n${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(JSON.stringify(parseChatSituationDraftV1(candidate.draft)))}`)
}

async function readChatActionCandidateValue(input: AssembleContextInput) {
  if (!input.scope || input.productRuntimeSessionId == null || input.chatActionCandidateRunId == null) return null
  const bound = await readBoundRuntimeContextSession(input, ['character-interaction'])
  if (!bound) return null
  const {readLatestVerifiedAgentRunCheckpointV1} = await import('../agent/run/checkpoint')
  const saved = await readLatestVerifiedAgentRunCheckpointV1(bound.scope, input.chatActionCandidateRunId, {owner: 'instance'})
  if (!saved || saved.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId) return null
  const candidate = saved.resumePayload as {kind?: string; participantKey?: string; action?: unknown; options?: unknown; handoff?: unknown}
  if (!candidate?.participantKey) return null
  if (candidate.kind === 'chat-narrative-options-candidate') {
    const {parseChatNarrativeOptionsV1, CHAT_NARRATIVE_OPTION_KEYS_V1} = await import('../character-interaction/narrative-options')
    return {snapshot: saved.snapshot, value: {actorKey: candidate.participantKey,
      options: parseChatNarrativeOptionsV1(candidate.options).map((action, index) => ({optionKey: CHAT_NARRATIVE_OPTION_KEYS_V1[index], action}))}}
  }
  if (candidate.kind === 'chat-control-handoff-candidate') {
    const {parseChatControlHandoffV1, readChatControlHandoffBasisV1} = await import('../character-interaction/control-handoff-contract')
    const {assertChatControlHandoffBindingsV1} = await import('../character-interaction/control-handoff-wire')
    const {readChatActionChoiceEvidenceV1} = await import('../character-interaction/action-choice-evidence')
    assertChatControlHandoffBindingsV1(saved.snapshot.contract, parseChatControlHandoffV1(candidate.handoff))
    const {choice} = await readChatActionChoiceEvidenceV1({scope: bound.scope, snapshot: saved.snapshot, participantKey: candidate.participantKey})
    const handoff = parseChatControlHandoffV1(candidate.handoff)
    const state = await readProductRuntimeStateForContext(bound.session)
    if (!state.interaction) return null
    return {snapshot: saved.snapshot, value: {actorKey: candidate.participantKey, handoff, actionChoice: choice,
      basisMessages: readChatControlHandoffBasisV1(state.interaction, candidate.participantKey, handoff)}}
  }
  if (candidate.kind !== 'chat-narrative-action-candidate') return null
  const {parseChatNarrativeActionV1} = await import('../character-interaction/narrative-actions')
  return {snapshot: saved.snapshot, value: {actorKey: candidate.participantKey, action: parseChatNarrativeActionV1(candidate.action)}}
}

async function readChatActionRevisionContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  if (!input.scope || input.productRuntimeSessionId == null || !input.interactionParticipantKey || input.chatActionRevisionCurrentRunId == null) return ''
  const {readChatActionRevisionSourceV1} = await import('../character-interaction/action-revision')
  const source = await readChatActionRevisionSourceV1({scope: input.scope, sessionId: input.productRuntimeSessionId,
    actorKey: input.interactionParticipantKey, currentRunId: input.chatActionRevisionCurrentRunId})
  if (!source) return ''
  // Only a failed check code, never coordinator reasons or hidden facts.
  return ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_8e589179bd974cd8a248c90e", `【明确请求修订的未生效行动；不是已发生事实】\n${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(JSON.stringify({schema: 'storyforge.chat-action-revision-source', version: 1,
    candidateHash: source.candidateHash, reviewHash: source.reviewHash, failedChecks: ['consequences'], action: source.action}))}`)
}

async function readChatActionCandidateContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  const saved = await readChatActionCandidateValue(input)
  if (!saved) return ''
  const candidate = saved.value
  return `${'options' in candidate ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_fb2c884d8c58779cdc5e0df8", '【本次持久化行动候选组，仅供逐项审查，彼此互斥且均未发生】') : 'handoff' in candidate ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_f00eaf93d4e8eff3a2e8a720", '【本次持久化交还控制候选及完整对话依据，仅供审查，无新台词或后果】') : formatRuntimeContextText(sfRuntimeContextLocale, "/source_326121ed52ab1eb164c59215", '【本次持久化行动候选，仅供审查，尚未展示或提交】')}\n${'handoff' in candidate ? canonicalStringify(candidate) : JSON.stringify(candidate)}`
}

async function readChatSituationRuntimeProjection(input: AssembleContextInput) {
  const locale = input.locale === 'zh-CN' ? undefined : input.locale
  if (locale) await prepareProjectCopyLocale(locale)
  if (input.productRuntimeSessionId == null || !input.scope) return {text: ''}
  const bound = await readBoundRuntimeContextSession(input, ['character-interaction'])
  if (!bound) return {text: ''}
  const { session, scope } = bound
  input = { ...input, scope }
  const playable = await verifyPlayableRuntimeSession({scope, session})
  if (playable.runtimePackage.productType !== 'character-interaction' || !playable.runtimePackage.interaction?.chatNarrative) return {text: ''}
  const state = await readProductRuntimeStateForContext(session)
  if (!state.interaction) return {text: ''}
  const {projectChatCoordinatorContextV1} = await import('../character-interaction/coordinator-selection')
  const project = (candidate: NonNullable<Parameters<typeof projectChatCoordinatorContextV1>[1]>) => projectChatCoordinatorContextV1(state.interaction!, {...candidate, locale})
  const sourceUnits = playable.runtimePackage.interaction.chatSource?.version === 6 ? playable.runtimePackage.interaction.chatSource.sourceUnits : undefined
  const saved = await readChatActionCandidateValue(input)
  const {chatCoordinatorAudienceVersionV1} = await import('../character-interaction/coordinator-audience')
  const {readChatCandidateRetrievalVersion} = await import('../character-interaction/context-reader-version')
  if (!saved) {
    let discoveryEvidence = false
    let audienceVersion: 1 | 2 = 1
    let inquiryEvidence: 1 | 2 | 3 | 4 | 5 | undefined
    const {usesChatDiscoveryEvidenceContextV1} = await import('../character-interaction/discovery-evidence-context')
    const {chatInquiryEvidenceVersionForContractV1} = await import('../character-interaction/inquiry-evidence')
    if (input.chatSituationConstructionRunId != null) {
      const {readInstanceAgentRunV1} = await import('../agent/run/event-store')
      const producer = await readInstanceAgentRunV1(scope, input.chatSituationConstructionRunId)
      if (producer.run.productRuntimeSessionId !== session.id || producer.projection.state !== 'running'
        || !producer.contract.executionBindings?.some(b => b.stepId === 'interaction:runtime-candidate' && b.skillId === 'character.chat-situation-construction')) {
        throw new SfProjectCopyError("/source_20b588b132937d203d1adf08", '情境证据读取缺少当前实例的生成合同')
      }
      const {assertRuntimeHarnessFreshV1} = await import('../agent/run/runtime-scope')
      await assertRuntimeHarnessFreshV1({scope, contractScope: producer.contract.scope, participantKey: 'player', view: 'chat-situation'})
      audienceVersion = chatCoordinatorAudienceVersionV1(producer.contract)
      discoveryEvidence = usesChatDiscoveryEvidenceContextV1(producer)
      inquiryEvidence = chatInquiryEvidenceVersionForContractV1(producer.contract)
    }
    let retrievalVersion: import('../character-interaction/context-selection').ChatRetrievalVersion = 'chat-relevance-v9'
    if (input.chatSituationCandidateRunId != null) {
      const {readLatestVerifiedAgentRunCheckpointV1} = await import('../agent/run/checkpoint')
      const producer = await readLatestVerifiedAgentRunCheckpointV1(scope, input.chatSituationCandidateRunId, {owner: 'instance'})
      if (!producer || producer.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId) return {text: ''}
      retrievalVersion = await readChatCandidateRetrievalVersion(producer.snapshot, input.projectId, 'chatSituationRuntime')
      audienceVersion = chatCoordinatorAudienceVersionV1(producer.snapshot.contract)
      discoveryEvidence = usesChatDiscoveryEvidenceContextV1(producer.snapshot)
      inquiryEvidence = chatInquiryEvidenceVersionForContractV1(producer.snapshot.contract)
    }
    return project({text: await readChatSituationCandidateContext(input), retrievalVersion, discoveryEvidence, inquiryEvidence, audienceVersion, ...(sourceUnits ? {sourceUnits} : {})})
  }
  const retrievalVersion = await readChatCandidateRetrievalVersion(saved.snapshot, input.projectId, 'interactionRuntime', saved.value.actorKey, state.interaction)
  return project({text: JSON.stringify(saved.value), actorKey: saved.value.actorKey, retrievalVersion, audienceVersion: chatCoordinatorAudienceVersionV1(saved.snapshot.contract), ...(sourceUnits ? {sourceUnits} : {})})
}

async function readChatSituationRuntimeContext(input: AssembleContextInput): Promise<string> {
  return (await readChatSituationRuntimeProjection(input)).text
}

/** Replays the registered projection against the locked state. Audit identities
 * stay in the durable packet, outside the model budget. A mismatched assembly
 * is rejected rather than attaching evidence for a different request. */
export async function readChatCoordinatorSelectionEvidenceV1(input: AssembleContextInput, assembledText: string) {
  const projection = await readChatSituationRuntimeProjection(input)
  if (!('selection' in projection) || !projection.selection) return undefined
  if (!projection.text || !assembledText.includes(projection.text)) throw new SfProjectCopyError("/source_b3d3c25bd289396126fff984", '协调历史选择证据与实际输入不一致。')
  return projection.selection
}

async function readInteractionRuntimeContext(input: AssembleContextInput, townOnly = false): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  const participantKey = input.interactionParticipantKey?.trim()
  if (!participantKey) return ''
  const bound = await readBoundRuntimeContextSession(input,
    townOnly ? ['ai-town'] : ['character-interaction', 'ai-town', 'text-adventure', 'text-open-world'])
  if (!bound) return ''
  const { session, scope } = bound
  if (session.worldId == null || session.workId == null || !session.runtimeSourceHash) {
    throw new SfProjectCopyError("/source_dbbbdd5de50eb1e15f8db876", '正式角色互动实例缺少产品运行源。')
  }
  const playable = await verifyPlayableRuntimeSession({
    scope,
    session,
  })
  if (playable.runtimeSourceHash !== session.runtimeSourceHash) {
    throw new SfProjectCopyError("/source_893951fdbac9972721a4c744", '角色互动 RuntimePackage 校验失败。')
  }
  const state = await readProductRuntimeStateForContext(session)
  if (!state.interaction) return ''
  const profile = state.interaction.profiles.find(item => item.participantKey === participantKey)
  if (!profile) return ''
  const { buildInteractionContextWindow } = await import('../character-interaction/runtime')
  let retrievalVersion: import('../character-interaction/context-selection').ChatRetrievalVersion = 'chat-relevance-v10'
  if (input.chatActionContextRunId != null) {
    if (!input.scope || session.kind !== 'character-interaction') throw new SfProjectCopyError("/source_d11ebb20ea2f6ad0310760ac", '角色对话标识读取缺少实例作用域')
    const {readInstanceAgentRunV1} = await import('../agent/run/event-store')
    const producer = await readInstanceAgentRunV1(scope, input.chatActionContextRunId)
    const {chatActionContextVersionsV1, usesChatActionBoundContextV1} = await import('../character-interaction/context-selection')
    const binding = producer.contract.executionBindings?.find(b => b.stepId === 'interaction:runtime-candidate')
    if (producer.run.productRuntimeSessionId !== session.id || producer.projection.state !== 'running'
      || !binding || !usesChatActionBoundContextV1(binding)) {
      throw new SfProjectCopyError("/source_f6a55073cd788e4f8d2034d0", '角色对话标识读取缺少当前实例的生成合同')
    }
    const {assertRuntimeHarnessFreshV1} = await import('../agent/run/runtime-scope')
    await assertRuntimeHarnessFreshV1({scope, contractScope: producer.contract.scope, participantKey})
    retrievalVersion = chatActionContextVersionsV1(binding.promptVersion).retrievalVersion
  }
  const view = buildInteractionContextWindow(state.interaction, participantKey, {locale: sfRuntimeContextLocale,
    maxCharacters: 24_000,
    maxRecentMessages: 32,
    retrievalVersion,
  })
  const town = state.town
  const townResident = town?.content.residents.find(item => {
    const profileIndex = state.interaction?.profiles.findIndex(profile => profile.participantKey === participantKey) ?? -1
    return town.content.residents[profileIndex]?.residentKey === item.residentKey
  })
  const townResidentState = townResident ? town?.residents[townResident.residentKey] : null
  if (session.kind === 'ai-town' && townResidentState?.residencyStatus !== 'resident') return ''
  const townKnowledge = town && townResident ? Object.values(town.knowledge).filter(fact => (
    fact.visibility === 'public' || fact.holders[townResident.residentKey] != null
  )).slice(-40) : []
  const townMemories = town && townResident ? town.memories.filter(memory => (
    memory.ownerResidentKey === townResident.residentKey || memory.visibility === 'public'
  )).slice(-20) : []
  const townLines = town && townResident ? [
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_f4895117967dd2a838b262a6", `【小镇当下】第${sfRuntimeP0}日｜${sfRuntimeP1}｜你在${sfRuntimeP2}｜玩家在${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(town.day)}`, `${(town.slot)}`, `${(townResidentState?.locationKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_2e4e2c2dd17a1317b26753ea", '未知地点'))}`, `${(town.player.locationKey)}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_56691bbe9fb9fc25784a1d36", `【自己的日程与目标】${sfRuntimeP0}｜${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(townResidentState?.activity ?? '')}`, `${(townResidentState?.activeGoal ?? '')}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_125fd951081540abe1a7b0f8", '【自己可知的小镇事实】'),
    ...(townKnowledge.length ? townKnowledge.map(fact => `- ${fact.factKey}｜${fact.statement}`) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_e3d45f495c601b0fadb30dfa", '【自己的后日谈记忆】'),
    ...(townMemories.length ? townMemories.map(memory => ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_0104e80fcab6be45b659c465", `- ${sfRuntimeP0}｜证据=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(memory.summary)}`, `${(memory.sourceSequences.join(',') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_0d98ffa2cf7ba5d5975d2895", '初始'))}`)) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_7bfdaa6a91335f2414524406", '【小镇行为边界】你拥有自己的生活和立场；只能谈论自己知道的事实；不得替玩家决定行动；不得把私密想法当作玩家已知信息。'),
  ] : []
  const {formatInteractionRuntimeContextV1} = await import('../character-interaction/context-format')
  return formatInteractionRuntimeContextV1(profile, view, townLines, sfRuntimeContextLocale)
}

async function readAiTownRuntimeContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  const context = await readInteractionRuntimeContext(input, true)
  return context ? [
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_c543c96885ef3d5fdab7c10e", '【后日谈 AI 小镇专属运行上下文】以下内容来自冻结 ProductRelease 与当前小镇事件投影；原世界在运行期只读。'),
    context,
  ].join('\n') : ''
}

async function readAiTownDirectorRuntimeContext(input: AssembleContextInput): Promise<string> {
  const locale = input.locale
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  const bound = await readBoundRuntimeContextSession(input, ['ai-town'])
  if (!bound) return ''
  const { session, scope } = bound
  if (session.productReleaseId == null && session.productBuildId == null) return ''
  if (session.worldId == null || session.workId == null) throw new SfProjectCopyError("/source_a5da07c30bb3d2bed9ce8ef9", '正式 AI 小镇实例缺少工作区作用域。')
  const [playable, runtimeModule, state] = await Promise.all([
    verifyPlayableRuntimeSession({
      scope,
      session,
    }),
    import('../ai-town/runtime'),
    readProductRuntimeStateForContext(session),
  ])
  if (playable.runtimePackage.productType !== 'ai-town' || !playable.runtimePackage.town
    || playable.runtimeSourceHash !== session.runtimeSourceHash || !state.town) {
    throw new SfProjectCopyError("/source_d08142e260a5cc5b9c82c6fc", 'AI 小镇 RuntimePackage 校验失败。')
  }
  const town = state.town
  const residents = town.content.residents.map(definition => {
    const current = town.residents[definition.residentKey]
    const location = town.content.map.locations.find(item => item.key === current.locationKey)
    return ((sfTownP0: string, sfTownP1: string, sfTownP2: string, sfTownP3: string, sfTownP4: string, sfTownP5: string) => formatTownText(locale, "/source_af787e404bae3b593560cc2e", `- ${sfTownP0}｜${sfTownP1}｜${sfTownP2}｜地点=${sfTownP3}｜行动=${sfTownP4}｜情绪=${sfTownP5}`, {p0: sfTownP0, p1: sfTownP1, p2: sfTownP2, p3: sfTownP3, p4: sfTownP4, p5: sfTownP5}))(`${(definition.residentKey)}`, `${(definition.name)}`, `${(current.residencyStatus)}`, `${(location?.title ?? current.locationKey)}`, `${(current.activity)}`, `${(current.mood)}`)
  })
  const lifeThreads = town.content.lifeThreads.map(definition => {
    const current = town.lifeThreads[definition.key]
    return ((sfTownP0: string, sfTownP1: string, sfTownP2: string, sfTownP3: string) => formatTownText(locale, "/source_5d58cab9871235a95b4da67a", `- ${sfTownP0}｜${sfTownP1}｜${sfTownP2}｜进度=${sfTownP3}`, {p0: sfTownP0, p1: sfTownP1, p2: sfTownP2, p3: sfTownP3}))(`${(definition.key)}`, `${(definition.title)}`, `${(current.stage)}`, `${(current.progress)}`)
  })
  const events = runtimeModule.availableAiTownEventSeedsV1(town.content, town, locale).map(item => (
    ((sfTownP0: string, sfTownP1: string, sfTownP2: string, sfTownP3: string, sfTownP4: string, sfTownP5: string) => formatTownText(locale, "/source_1fc981abb9fa5e9095ffa3fe", `- ${sfTownP0}｜${sfTownP1}｜强度=${sfTownP2}｜${sfTownP3}｜当前可观察参与者=${sfTownP4}｜${sfTownP5}`, {p0: sfTownP0, p1: sfTownP1, p2: sfTownP2, p3: sfTownP3, p4: sfTownP4, p5: sfTownP5}))(`${(item.seed.key)}`, `${(item.seed.title)}`, `${(item.seed.intensity)}`, `${(item.available ? formatTownText(locale, "/source_4bbc003cc5d7ffe4fd51468a", '可触发') : ((sfTownP0: string) => formatTownText(locale, "/source_5c62030a76e7f59e6550833c", `不可触发:${sfTownP0}`, {p0: sfTownP0}))(`${(item.reason)}`))}`, `${(item.participantKeys.join('、') || formatTownText(locale, "/source_efa86a355b4287393093029c", '无'))}`, `${(item.seed.summary)}`)
  ))
  const relationships = Object.values(town.relationships)
    .filter(edge => edge.toResidentKey === 'player')
    .map(edge => `- ${edge.fromResidentKey}->player｜trust=${edge.trust}｜intimacy=${edge.intimacy}｜wariness=${edge.wariness}`)
  const majorChangeEligibility = runtimeModule.aiTownMajorChangeEligibilityV1(town, locale)
  return [
    ((sfTownP0: string, sfTownP1: string, sfTownP2: string, sfTownP3: string, sfTownP4: string) => formatTownText(locale, "/source_46e39287630b4758a0632084", `【后日谈 AI 小镇导演运行上下文】${sfTownP0}｜第${sfTownP1}日｜${sfTownP2}｜天气=${sfTownP3}｜事件序号=${sfTownP4}`, {p0: sfTownP0, p1: sfTownP1, p2: sfTownP2, p3: sfTownP3, p4: sfTownP4}))(`${(session.title)}`, `${(town.day)}`, `${(town.slot)}`, `${(town.weatherKey)}`, `${(state.lastSequence)}`),
    ((sfTownP0: string, sfTownP1: string, sfTownP2: string) => formatTownText(locale, "/source_d630771c3c1c97ba4934fff4", `【冻结运行源】${sfTownP0}｜玩家地点=${sfTownP1}｜今日事件强度余额=${sfTownP2}`, {p0: sfTownP0, p1: sfTownP1, p2: sfTownP2}))(`${(playable.packageHash.slice(0, 16))}`, `${(town.player.locationKey)}`, `${(town.cadence.remainingIntensity)}`),
    ((sfTownP0: string, sfTownP1: string, sfTownP2: string, sfTownP3: string, sfTownP4: string) => formatTownText(locale, "/source_28521691aca77355cdaf5290", `【共同建设】${sfTownP0}:${sfTownP1}｜${sfTownP2}/${sfTownP3}｜里程碑=${sfTownP4}`, {p0: sfTownP0, p1: sfTownP1, p2: sfTownP2, p3: sfTownP3, p4: sfTownP4}))(`${(town.sharedProject.key)}`, `${(town.sharedProject.title)}`, `${(town.sharedProject.progress)}`, `${(town.sharedProject.targetProgress)}`, `${(town.sharedProject.completed ? formatTownText(locale, "/source_e4cf2de9b47ffd6e8dac15c5", '已解锁') : formatTownText(locale, "/source_308d62ba2360e3484962e916", '未解锁'))}`),
    formatTownText(locale, "/source_709f588399d9d3bb0d652e21", '【居民公开运行状态】'), ...residents,
    formatTownText(locale, "/source_38ee74e0aa034c80cbc4617c", '【生活线进度】'), ...lifeThreads,
    formatTownText(locale, "/source_bee3ef8a6743defb4bc3863b", '【玩家可观察关系】'), ...relationships,
    formatTownText(locale, "/source_04d6db85744374b09f2c23de", '【事件闭集】'), ...events,
    formatTownText(locale, "/source_a0eb1e039fd79ca9d24a5f48", '【最近公开事件】'), ...(town.latestPublicEvents.slice(-12).map(item => `- ${item}`)),
    ((sfTownP0: string) => formatTownText(locale, "/source_dd80aabd995189df5edf4d31", `【重大变化提案门槛】${sfTownP0}`, {p0: sfTownP0}))(`${(majorChangeEligibility.eligible ? formatTownText(locale, "/source_a42029434c657221de200d74", '已满足') : ((sfTownP0: string) => formatTownText(locale, "/source_91bcdb7cbb0095ca9c7c280d", `未满足：${sfTownP0}`, {p0: sfTownP0}))(`${(majorChangeEligibility.reason)}`))}`),
    ((sfTownP0: string) => formatTownText(locale, "/source_6e6cf56d22f44009c76a738b", `【允许的重大变化类型】${sfTownP0}`, {p0: sfTownP0}))(`${(town.content.safety.majorChangeKinds.join('、') || formatTownText(locale, "/source_efa86a355b4287393093029c", '无'))}`),
    ((sfTownP0: string) => formatTownText(locale, "/source_8f126a3546d340a42cde42e7", `【边界】${sfTownP0}`, {p0: sfTownP0}))(`${(town.content.safety.boundaries.join('；'))}`),
    formatTownText(locale, "/source_76a96ea686207dc2e3b60126", '只能选择标记为“可触发”的事件 seed，或提出一个尚未生效的重大变化候选。不得直接改变世界、资源、关系、知识或居民去留，不得读取或泄露居民私密事实。'),
  ].join('\n')
}

async function readAdventureRuntimeContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  const bound = await readBoundRuntimeContextSession(input, ['text-adventure', 'text-open-world'])
  if (!bound) return ''
  const { session, scope } = bound
  if (session.productReleaseId == null && session.productBuildId == null) return ''
  if (session.worldId == null || session.workId == null) throw new SfProjectCopyError("/source_a0ba0e086d49cdf4e3a62239", '正式文字冒险实例缺少工作区作用域。')
  const [playable, { adventureNarrativeActionContext, availableAdventureActions }] = await Promise.all([
    verifyPlayableRuntimeSession({
      scope,
      session,
    }),
    import('../adventure/runtime'),
  ])
  const runtimePackage = playable.runtimePackage
  // vNext owns one dedicated player-view context. Do not expose the legacy
  // adventure projection as a second, divergent view of the same session.
  if (runtimePackage.textOpenWorldVNext) return ''
  if ((runtimePackage.productType !== 'text-adventure' && runtimePackage.productType !== 'text-open-world')
    || !runtimePackage.adventure || playable.runtimeSourceHash !== session.runtimeSourceHash) {
    throw new SfProjectCopyError("/source_0a3e31cc361599744f42b6ce", '文字冒险 RuntimePackage 校验失败。')
  }
  const adventure = runtimePackage.adventure
  const state = await readProductRuntimeStateForContext(session)
  if (!state.adventure) return ''
  const location = adventure.locations.find(item => item.key === state.adventure!.currentLocationKey)
  if (!location) throw new SfProjectCopyError("/source_01df08d39476f7027c34d21a", '文字冒险当前位置不在冻结发布中。')
  const actions = availableAdventureActions(
    adventure, state.adventure, adventureNarrativeActionContext(state.narrative),
  ).filter(item => runtimePackage.productType !== 'text-adventure'
    || isAdventureActionPlayerVisible(runtimePackage, item.action))
  const inventory = state.adventure.inventory
    .filter(item => item.ownerKey === 'player' && item.state !== 'transferred')
    .map(item => `${item.itemKey}×${item.quantity}`)
  const quests = state.adventure.quests.map(quest => {
    const definition = adventure.quests.find(item => item.key === quest.questKey)
    const objectives = quest.objectives.map(objective => {
      const title = definition?.objectives.find(item => item.key === objective.objectiveKey)?.title ?? objective.objectiveKey
      return `${objective.completed ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_33d8af75535e9295398dd96d", '已完成') : formatRuntimeContextText(sfRuntimeContextLocale, "/source_f9a2dd40318078b2ad027717", '未完成')}:${title}`
    })
    return `- ${quest.questKey}｜${quest.status}｜${objectives.join('；') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_0622dcc441102854e73c7e47", '无目标')}`
  })
  const actionLines = actions.map(item => `- ${item.action.key}｜${item.action.kind}｜${item.action.label}｜${item.available ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_89da98c2041b2c4dc3fb6cd2", '可执行') : ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_404f760448ffe303200ff8cb", `不可执行:${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(item.reason)}`)}`)
  const recent = state.adventure.actionHistory.slice(-12).map(item => `- #${item.eventSequence} ${item.actionKey}｜${item.outcome}｜${item.narrative}`)
  const latestActionEvidence = state.adventure.actionHistory.slice(-1).map(item => item.eventSequence)
  return [
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_14bd844670adf34bc0d310d7", `【文字冒险运行时】${sfRuntimeP0}｜事件序号=${sfRuntimeP1}｜运行源=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(session.title)}`, `${(state.lastSequence)}`, `${(playable.packageHash.slice(0, 16))}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_34dac470450b6c6c12fb53cd", `【当前位置】${sfRuntimeP0}｜key=${sfRuntimeP1}｜${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(location.title)}`, `${(location.key)}`, `${(location.description)}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_849329f9807592fe526f21d1", `【在场交互物】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(adventure.objects.filter(item => item.locationKey === location.key).map(item => `${item.key}:${item.title}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_cf1bdfb22c4667b5fb863abb", `【背包】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(inventory.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_2f8267a89ad55e6b6ccc4831", '空'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_e3a28ba370ac57f18dfcccc8", `【资源】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(state.adventure.resources).map(([key, value]) => `${key}=${value}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_70a4ffe22d4b9bec31e0d0cf", `【能力】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(state.adventure.abilities).map(([key, value]) => `${key}=${value}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_dc08f32016bae046e5767de4", `【状态】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(state.adventure.conditions.map(item => `${item.conditionKey}${item.duration == null ? '' : `(${item.duration})`}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_611fa2f77163fdef9b60a037", '【任务】'), ...(quests.length ? quests : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_b9ac76611f4a856adc65f22d", '【当前位置行动闭集】'), ...(actionLines.length ? actionLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_b1a93a83d3670ce35bc6444c", `【允许输出的 actionKey JSON】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(JSON.stringify(actions.filter(item => item.available).map(item => item.action.key)))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_f452f82fa207e83fd0a76d52", `【允许引用的冒险事件序号 JSON】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(JSON.stringify(latestActionEvidence))}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_7e3c306ddf885c14637fcb51", `【Narrative】节点=${sfRuntimeP0}｜可用选择=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(state.narrative?.currentNodeKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(state.narrative?.availableChoiceKeys?.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_5d55f16f8cd8178ab3a08173", '【最近行动结果】'), ...(recent.length ? recent : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_a0b9c625d5df9839767e9a63", '自由输入只能映射到“可执行”的 action key；结果叙述只能引用允许序号；不得创造新地点、物品、任务、判定结果或状态变化。'),
  ].join('\n')
}

async function readTextOpenWorldEvolutionRuntimeContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  const bound = await readBoundRuntimeContextSession(input, ['text-open-world'])
  if (!bound) return ''
  const { session, scope } = bound
  if (session.productReleaseId == null && session.productBuildId == null) return ''
  if (session.worldId == null || session.workId == null) throw new SfProjectCopyError("/source_fb987e2353c932dd9c4d2abc", '文字开放世界内部状态演化实例缺少工作区作用域。')
  const [playable, runtimeModule] = await Promise.all([
    verifyPlayableRuntimeSession({
      scope,
      session,
    }),
    import('../open-world/evolution-runtime'),
  ])
  const runtimePackage = playable.runtimePackage
  // The vNext context below owns its complete player-visible projection.
  if (runtimePackage.textOpenWorldVNext) return ''
  if (runtimePackage.productType !== 'text-open-world'
    || !runtimePackage.openWorldEvolution || playable.runtimeSourceHash !== session.runtimeSourceHash) {
    throw new SfProjectCopyError("/source_00e3df0e47c626d87e3bfeda", '文字开放世界内部状态演化 RuntimePackage 校验失败。')
  }
  const state = await readProductRuntimeStateForContext(session)
  if (!state.openWorldEvolution) return ''
  const openWorldEvolution = state.openWorldEvolution
  const actions = runtimeModule.availableOpenWorldEvolutionActions(runtimePackage.openWorldEvolution, openWorldEvolution, sfRuntimeContextLocale)
  const reports = runtimeModule.visibleOpenWorldEvolutionReports(openWorldEvolution, 'player')
  const issueByKey = new Map(runtimePackage.openWorldEvolution.issues.map(issue => [issue.key, issue]))
  return [
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_22717a938b49cfc5218643f5", `【文字开放世界·内部状态演化玩家视角】${sfRuntimeP0}｜回合=${sfRuntimeP1}/${sfRuntimeP2}｜阶段=${sfRuntimeP3}｜事件序号=${sfRuntimeP4}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4}))(`${(session.title)}`, `${(openWorldEvolution.turn)}`, `${(openWorldEvolution.turnLimit)}`, `${(openWorldEvolution.phase)}`, `${(state.lastSequence)}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_af50c89141397acd82679184", `【冻结运行源】${sfRuntimeP0}｜行动预算=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(playable.packageHash.slice(0, 16))}`, `${(openWorldEvolution.actionBudget)}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_e3a28ba370ac57f18dfcccc8", `【资源】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(openWorldEvolution.resources).map(([key, value]) => `${key}=${value}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_0d863ad1ac67adfaac61743a", `【指标】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(openWorldEvolution.metrics).map(([key, value]) => `${key}=${value}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_e82b5a71570f59a2d8caafca", '【问题与危机】'),
    ...openWorldEvolution.issues.map(issue => {
      const definition = issueByKey.get(issue.issueKey)
      return ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_4298aedda2c22702f3fd0174", `- ${sfRuntimeP0}｜阶段=${sfRuntimeP1}｜压力=${sfRuntimeP2}｜${sfRuntimeP3}｜${sfRuntimeP4}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4}))(`${(issue.issueKey)}`, `${(issue.stageKey)}`, `${(issue.pressure)}`, `${(definition?.crisis ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_67a532217bd0252c5a846b45", '危机') : formatRuntimeContextText(sfRuntimeContextLocale, "/source_96166b052149b9b80bd27087", '问题'))}`, `${(issue.resolved ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_b7aae49b52a386dc3cf3e737", '已解决') : formatRuntimeContextText(sfRuntimeContextLocale, "/source_dc9591e56d502b436c29bdd2", '进行中'))}`)
    }),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_53c1b3ae6fbbfc32d714f726", '【当前行动闭集】'),
    ...actions.map(item => `- ${item.action.key}｜${item.action.category}｜${item.action.title}｜${item.available ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_89da98c2041b2c4dc3fb6cd2", '可执行') : ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_404f760448ffe303200ff8cb", `不可执行:${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(item.reason)}`)}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_0a14186abf0046d60b52901a", '【玩家可见报告】'),
    ...(reports.length ? reports.slice(-24).map(report => ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_187e12f2599d948f9a584c6a", `- ${sfRuntimeP0}｜回合=${sfRuntimeP1}｜置信度=${sfRuntimeP2}｜证据=${sfRuntimeP3}｜${sfRuntimeP4}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4}))(`${(report.reportId)}`, `${(report.turn)}`, `${(report.confidence)}`, `${(report.sourceEventSequences.join(',') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_bb2bf82b768b676e01a6366b", '父分支快照'))}`, `${(report.text)}`)) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_b319d4f8b5d2daecab20b31a", '- 暂无')]),
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_96a9976f1f0c294ae583b969", `【Narrative】节点=${sfRuntimeP0}｜可用选择=${sfRuntimeP1}｜演化结局=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(state.narrative?.currentNodeKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(state.narrative?.availableChoiceKeys?.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(openWorldEvolution.qualifiedEndingKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_898f3c720c277e3734591101", '未确定'))}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_f21e9ed8adc899767eb5fea5", '模型只能输出有事件证据的报告、建议或表演候选；不得改变资源、指标、问题、行动、回合或结局，也不得读取 actor/debug 私有报告。'),
  ].join('\n')
}

async function readOpenWorldRuntimeContext(input: AssembleContextInput): Promise<string> {
  const sfRuntimeContextLocale = input.locale
  if (sfRuntimeContextLocale !== undefined) await prepareProjectCopyLocale(sfRuntimeContextLocale)
  const bound = await readBoundRuntimeContextSession(input, ['text-open-world'])
  if (!bound) return ''
  const { session, scope } = bound
  if (session.productReleaseId == null && session.productBuildId == null) return ''
  if (session.worldId == null || session.workId == null) throw new SfProjectCopyError("/source_35369103b991255c3c2bd338", '正式开放世界实例缺少工作区作用域。')
  const playable = await verifyPlayableRuntimeSession({
    scope,
    session,
  })
  const manifest = playable.runtimePackage
  if (manifest.productType !== 'text-open-world'
    || playable.runtimeSourceHash !== session.runtimeSourceHash) {
    throw new SfProjectCopyError("/source_8ac53577fcc4c8e94266cfa7", '开放世界 RuntimePackage 校验失败。')
  }
  const state = await readProductRuntimeStateForContext(session)
  if (manifest.textOpenWorldVNext) {
    const [sessionProjection, modulesModule, actionModule, bindingModule, feedbackModule, skillsModule, lifeModule, inventoryModule, questModule, mapModule, mapViewModule, travelModule, weatherModule, actorsModule, directorContextModule] = await Promise.all([
      import('../open-world/session-projection'),
      import('../open-world/modules'),
      import('../open-world/action-registry'),
      import('../open-world/session-binding'),
      import('../open-world/feedback'),
      import('../open-world/skills'),
      import('../open-world/life-cycle'),
      import('../open-world/inventory'),
      import('../open-world/quests'),
      import('../open-world/map-topology'),
      import('../open-world/map-view'),
      import('../open-world/travel'),
      import('../open-world/weather'),
      import('../open-world/actors'),
      import('../open-world/director-context'),
    ])
    if (!state.textOpenWorld) return ''
    const binding = await bindingModule.verifyTextOpenWorldVNextSessionBindingV1(session)
    const runtimePackage = binding.runtimePackage
    const projection = sessionProjection.parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
    bindingModule.assertTextOpenWorldVNextProjectionBindingV1(projection, binding)
    const modules = modulesModule.parseTextOpenWorldModulesV1(runtimePackage)
    const derived = sessionProjection.deriveTextOpenWorldContextsV1(projection)
    const projectedActions = actionModule.createTextOpenWorldActionRegistryV1(runtimePackage).project(derived.action)
    const availableActions = projectedActions.filter(item => item.available)
    const runtime = projection.state
    const inventoryQuantities = inventoryModule.deriveTextOpenWorldInventoryQuantitiesV1(modules, runtime.inventory)
    const equippedItemKeys = inventoryModule.deriveTextOpenWorldEquippedItemKeysV1(modules, runtime.inventory)
    const location = modules.world.locations.find(item => item.key === runtime.map.currentLocationKey)
    if (!location) throw new SfProjectCopyError("/source_288f94e9d6f603981eb4a1bd", '文字开放世界当前位置不在冻结ProductRelease/Build中。')
    const region = modules.world.regions.find(item => item.key === location.regionKey)
    if (!region) throw new SfProjectCopyError("/source_8f51c6b77ecb99aa80485492", '文字开放世界当前区域不在冻结ProductRelease/Build中。')
    const itemByKey = new Map(modules.items.items.map(item => [item.key, item]))
    const clockWeather = weatherModule.projectTextOpenWorldClockWeatherV1({ runtimePackage, state: runtime, parsedModules: modules })
    const playerMap = mapViewModule.projectTextOpenWorldPlayerMapV1({ runtimePackage, state: runtime })
    const visibleRegions = playerMap.regions
    const visibleLocations = playerMap.locations
    const travelOptions = travelModule.projectTextOpenWorldTravelOptionsV1(projection)
    const fastTravelOptions = travelModule.projectTextOpenWorldFastTravelOptionsV1(projection)
    const visibleConnections = mapModule.projectTextOpenWorldMapConnectionsV1({
      runtimePackage,
      currentLocationKey: location.key,
      openEdgeKeys: runtime.map.openEdgeKeys,
    }).filter(connection => visibleLocations.some(location => location.locationKey === connection.destinationLocationKey))
    const visibleQuests = questModule.projectTextOpenWorldQuestInstancesV1(modules, runtime.quests)
      .filter(item => !['locked', 'available'].includes(item.instance.status))
    const questLines = visibleQuests.map(({ definition: quest, instance }) => {
      const status = instance.status
      const stageKey = instance.currentStageKey
      const stage = stageKey ? modules.quests.stages.find(item => item.key === stageKey) : null
      const objectives = stage
        ? stage.objectiveKeys.map(key => {
            const objective = modules.quests.objectives.find(item => item.key === key)
            return `${objective?.title ?? key}=${instance.objectiveStatusByKey[key] ?? 'inactive'}`
          })
        : []
      return ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string, sfRuntimeP6: string, sfRuntimeP7: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_b94de5a111754f2d3192f70d", `- ${sfRuntimeP0}｜定义=${sfRuntimeP1}｜${sfRuntimeP2}｜${sfRuntimeP3}｜${sfRuntimeP4}｜${sfRuntimeP5}${sfRuntimeP6}${sfRuntimeP7}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5, p6: sfRuntimeP6, p7: sfRuntimeP7}))(`${(instance.instanceKey)}`, `${(quest.key)}`, `${(quest.type)}`, `${(status)}`, `${(quest.title)}`, `${(quest.description)}`, `${(stage ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_74f3d28929f015ed343afead", `｜阶段=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(stage.title)}`) : '')}`, `${(objectives.length ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_71ac2ff5c0e957c157c9b5d3", `｜目标=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(objectives.join('；'))}`) : '')}`)
    })
    const presentActors = actorsModule.projectTextOpenWorldActorsV1({
      runtimePackage,
      state: runtime,
      attitudeByActorKey: derived.condition.relations.attitudeByActorKey,
    }).map(actor => {
      const faction = actor.factionKey ? modules.actors.factions.find(item => item.key === actor.factionKey)?.title ?? actor.factionKey : formatRuntimeContextText(sfRuntimeContextLocale, "/source_5ad8a6ce49fc5e3ca14713c8", '中立')
      const portrayal = actor.portrayal ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_561caee89a401c2528bd7d9d", `｜演绎=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(actor.portrayal)}`) : ''
      const services = actor.availableServices.length ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_b9d206c0ac69aa6727456875", `｜当前服务=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(actor.availableServices.map(service => `${service.key}:${service.title}`).join('、'))}`) : formatRuntimeContextText(sfRuntimeContextLocale, "/source_78bb042585a17a76096c952e", '｜当前服务=无')
      return ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string, sfRuntimeP6: string, sfRuntimeP7: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_6d61467b67e17e0c00cecf2f", `- ${sfRuntimeP0}:${sfRuntimeP1}｜层级=${sfRuntimeP2}｜阵营=${sfRuntimeP3}｜态度=${sfRuntimeP4}｜当前活动=${sfRuntimeP5}${sfRuntimeP6}${sfRuntimeP7}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5, p6: sfRuntimeP6, p7: sfRuntimeP7}))(`${(actor.key)}`, `${(actor.name)}`, `${(actor.tier)}`, `${(faction)}`, `${(actor.attitude)}`, `${(actor.activity)}`, `${(services)}`, `${(portrayal)}`)
    })
    const knowledgeLines = modules.knowledge.entries.flatMap(entry => {
      const visibility = runtime.knowledge.visibilityByKey[entry.key]
      if (visibility === 'known') return [((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_716167c5b09d161ebddd957d", `- ${sfRuntimeP0}｜已知｜${sfRuntimeP1}：${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(entry.key)}`, `${(entry.title)}`, `${(entry.content)}`)]
      if (visibility !== 'rumor') return []
      const readRumors = modules.knowledge.rumors.filter(rumor => rumor.knowledgeKey === entry.key && runtime.knowledge.readRumorKeys.includes(rumor.key))
      return readRumors.map(rumor => ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_221c45771981529d79fe034f", `- ${sfRuntimeP0}｜传闻｜${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(rumor.key)}`, `${(rumor.text)}`))
    })
    const directorContext = directorContextModule.projectTextOpenWorldDirectorContextV1({
      modules, state: runtime, regionKey: region.key, regionTitle: region.title, locale: sfRuntimeContextLocale,
    })
    const skillCatalog = skillsModule.createTextOpenWorldSkillCatalogV1(runtimePackage)
    const skillLines = skillCatalog.project({
      learnedSkillKeys: runtime.player.learnedSkillKeys,
      skillResource: runtime.player.skillResource,
      conditionResults: Object.fromEntries(Object.entries(derived.action.conditionResults).map(([key, result]) => [key, result.satisfied])),
    }).filter(item => item.learned).map(item => {
      const source = item.skill.unlockSources.map(value => value.kind === 'level' ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_fb92b2e5c9ddafbb749bcc9e", `等级${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(value.level)}`) : value.kind === 'quest' ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_62b6a05458266b8dbd816306", `任务${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(value.questKey)}`) : formatRuntimeContextText(sfRuntimeContextLocale, "/source_0d98ffa2cf7ba5d5975d2895", '初始')).join('、')
      return ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string, sfRuntimeP6: string, sfRuntimeP7: string, sfRuntimeP8: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_93b558d579138e58fdeb9c07", `- ${sfRuntimeP0}:${sfRuntimeP1}｜${sfRuntimeP2}/${sfRuntimeP3}｜目标=${sfRuntimeP4}｜消耗=${sfRuntimeP5}｜冷却=${sfRuntimeP6}回合｜来源=${sfRuntimeP7}｜${sfRuntimeP8}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5, p6: sfRuntimeP6, p7: sfRuntimeP7, p8: sfRuntimeP8}))(`${(item.skill.key)}`, `${(item.skill.title)}`, `${(item.skill.activation)}`, `${(item.skill.kind)}`, `${(item.skill.target)}`, `${(item.skill.resourceCost)}`, `${(item.skill.cooldownTurns)}`, `${(source)}`, `${(item.available ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_7badcaa8c6399f26d51a9869", '当前可用') : ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_1a075fb3c55fe0da60df0909", `不可用=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(item.unavailableReasons.join('、'))}`))}`)
    })
    const statusLines = skillCatalog.projectStatuses(runtime.player.statusKeys).filter(item => item.active)
      .map(item => `- ${item.status.key}:${item.status.title}｜${item.status.polarity}｜${item.status.description}`)
    const recentCommandIds = [...new Set((await db.productRuntimeEvents.where('sessionId').equals(session.id!).sortBy('sequence'))
      .filter(event => event.type === 'text-open-world.command.committed' && event.commandId)
      .map(event => event.commandId!))].slice(-8)
    const feedback = await Promise.all(recentCommandIds.map(commandId => feedbackModule.readFeedbackForContext({ sessionId: session.id!, commandId }, sfRuntimeContextLocale)))
    const life = lifeModule.deriveTextOpenWorldLifeProjectionV1({
      runtimePackage, state: runtime,
      checkpoints: await db.productRuntimeCheckpoints.where('sessionId').equals(session.id!).toArray(),
    })
    return [
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_3153f1c0682ade58d564f929", `【文字开放世界vNext玩家视角】${sfRuntimeP0}｜事件序号=${sfRuntimeP1}｜运行源=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(session.title)}`, `${(projection.lastEventSequence)}`, `${(playable.packageHash.slice(0, 16))}`),
      ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_1926299a03c315f10e4e0d5b", `【体验边界】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(runtimePackage.experienceContract.freedomBoundary)}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_168f2b57cd01b1f4dd843f4c", `【当前位置】${sfRuntimeP0}／${sfRuntimeP1}｜${sfRuntimeP2}｜存在目的=${sfRuntimeP3}｜提前到达=${sfRuntimeP4}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4}))(`${(region.title)}`, `${(location.title)}`, `${(location.description)}`, `${(location.purpose)}`, `${(location.earlyArrivalDescription)}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_3e840c61dc382697d9e32d2f", `【时间与天气】第${sfRuntimeP0}天｜${sfRuntimeP1}｜${sfRuntimeP2}｜${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(clockWeather.day)}`, `${(clockWeather.timePeriodLabel)}`, `${(clockWeather.weatherLabel)}`, `${(clockWeather.weatherDescription)}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string, sfRuntimeP6: string, sfRuntimeP7: string, sfRuntimeP8: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_d09e45ea311edb83d502492b", `【主角】${sfRuntimeP0}｜等级=${sfRuntimeP1}/${sfRuntimeP2}｜经验=${sfRuntimeP3}${sfRuntimeP4}｜生命=${sfRuntimeP5}/${sfRuntimeP6}｜技能资源=${sfRuntimeP7}/${sfRuntimeP8}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5, p6: sfRuntimeP6, p7: sfRuntimeP7, p8: sfRuntimeP8}))(`${(modules.actors.player.identity.name)}`, `${(runtime.player.level)}`, `${(derived.progression.maximumLevel)}`, `${(runtime.player.experience)}`, `${(derived.progression.nextLevelThreshold == null ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_0c27c435e4d81e781bd1796f", '（满级）') : `/${derived.progression.nextLevelThreshold}`)}`, `${(runtime.player.health)}`, `${(derived.playerStats.maximumHealth)}`, `${(runtime.player.skillResource)}`, `${(derived.playerStats.maximumSkillResource)}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_0f617d7375542e9be840ff2e", `【生命状态】${sfRuntimeP0}｜生命比例=${sfRuntimeP1}%｜休息=${sfRuntimeP2}｜复活点=${sfRuntimeP3}｜战前重试=${sfRuntimeP4}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4}))(`${(life.phase)}`, `${(Math.round(life.healthRatio * 100))}`, `${(life.rest.available ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_4d99c976beb8827ecac5f423", '可用') : life.rest.reason)}`, `${(life.respawnPoints.map(point => `${point.fastTravelPointKey}:${point.title}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(life.combatRetryCheckpointIds.length ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_4d99c976beb8827ecac5f423", '可用') : formatRuntimeContextText(sfRuntimeContextLocale, "/source_460b3574e4bdb8ca1d460510", '不可用'))}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_2b7d0581d8640ea14e791eb3", `【主角身份】称谓=${sfRuntimeP0}｜外观=${sfRuntimeP1}｜背景=${sfRuntimeP2}｜性格=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(modules.actors.player.identity.pronouns || formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6f4bfdefad86662e9fa5e0b", '未指定'))}`, `${(modules.actors.player.identity.appearance || formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6f4bfdefad86662e9fa5e0b", '未指定'))}`, `${(modules.actors.player.identity.background || formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6f4bfdefad86662e9fa5e0b", '未指定'))}`, `${(modules.actors.player.identity.personality || formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6f4bfdefad86662e9fa5e0b", '未指定'))}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_a5047b7e4c35eb8f7019b74b", `【主角目标】近期=${sfRuntimeP0}｜长期=${sfRuntimeP1}｜演绎=${sfRuntimeP2}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2}))(`${(modules.actors.player.identity.shortGoal || formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6f4bfdefad86662e9fa5e0b", '未指定'))}`, `${(modules.actors.player.identity.longGoal || formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6f4bfdefad86662e9fa5e0b", '未指定'))}`, `${(modules.actors.player.identity.portrayal || formatRuntimeContextText(sfRuntimeContextLocale, "/source_f6f4bfdefad86662e9fa5e0b", '未指定'))}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_6d96f9fe335a21761e2ac3fe", `【主角自有知识】公开=${sfRuntimeP0}｜私密=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(modules.actors.player.identity.publicKnowledge || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(modules.actors.player.identity.privateKnowledge || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_e58b53c1c42484658b384b4a", `【属性】力量=${sfRuntimeP0}｜体质=${sfRuntimeP1}｜敏捷=${sfRuntimeP2}｜道德=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(runtime.player.attributes.power)}`, `${(runtime.player.attributes.vitality)}`, `${(runtime.player.attributes.agility)}`, `${(runtime.relationships.morality)}`),
      ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_12b2b3b6910736150d3b3318", `【派生战斗值】攻击=${sfRuntimeP0}｜防御=${sfRuntimeP1}｜暴击=${sfRuntimeP2}%｜先手=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(derived.playerStats.attack)}`, `${(derived.playerStats.defense)}`, `${(Math.round(derived.playerStats.criticalChance * 10_000) / 100)}`, `${(derived.playerStats.initiative)}`),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_728cc0eab8a055ea80503a53", '【已学技能】'), ...(skillLines.length ? skillLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_c888b1f9855326558820b62f", '【当前状态】'), ...(statusLines.length ? statusLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_b6acafed22cabfbbdd39800d", `【背包】${sfRuntimeP0}｜货币=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(Object.entries(inventoryQuantities).filter(([, quantity]) => quantity > 0).map(([key, quantity]) => `${itemByKey.get(key)?.title ?? key}×${quantity}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_2f8267a89ad55e6b6ccc4831", '空'))}`, `${(runtime.inventory.currency)}`),
      ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_bbbd3487fd2b00d184c236d5", `【装备】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(equippedItemKeys).map(([slot, key]) => `${slot}=${key ? itemByKey.get(key)?.title ?? key : formatRuntimeContextText(sfRuntimeContextLocale, "/source_2f8267a89ad55e6b6ccc4831", '空')}`).join('、'))}`),
      ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_46e85aaffcfd77312e68a784", `【区域认知】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(visibleRegions.map(item => `${item.title}=${item.knowledge}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
      directorContext.regionStatus,
      ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_38ec55d28420db09faf01825", `【已发现地点】${sfRuntimeP0}｜布局=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(visibleLocations.map(item => `${item.locationKey}:${item.title}=${item.knowledge}`).join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(playerMap.layoutSource)}`),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_a8a120e4893fbbfe3c739ee1", '【玩家可知相邻道路】'), ...(visibleConnections.length ? visibleConnections.map(connection => {
        const destination = modules.world.locations.find(item => item.key === connection.destinationLocationKey)!
        const travel = travelOptions.find(option => option.edgeKey === connection.edgeKey && option.destinationLocationKey === connection.destinationLocationKey)
        return ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_8a1c5a1017e98e84b5402659", `- ${sfRuntimeP0}｜前往=${sfRuntimeP1}:${sfRuntimeP2}｜${sfRuntimeP3}分钟｜风险=${sfRuntimeP4}｜${sfRuntimeP5}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5}))(`${(connection.edgeKey)}`, `${(destination.key)}`, `${(destination.title)}`, `${(connection.travelMinutes)}`, `${(connection.riskProfile)}`, `${(travel?.available ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_631b11ba797f887c7d9169ba", `可执行=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(travel.actionKey)}`) : ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_d5a522b86fcb102b1c211fde", `不可执行=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(travel?.unavailableReasons[0]?.message ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_d82d79ae27071e050942c18d", '未开放'))}`))}`)
      }) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_3c36de4b337acee0dda0583b", '【已解锁快速旅行】'), ...(fastTravelOptions.length ? fastTravelOptions.map(option => ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_c21bf685ad1230051ea71b6d", `- ${sfRuntimeP0}｜目标=${sfRuntimeP1}:${sfRuntimeP2}｜${sfRuntimeP3}｜${sfRuntimeP4}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4}))(`${(option.fastTravelPointKey)}`, `${(option.destinationLocationKey)}`, `${(option.destinationTitle)}`, `${(option.travelMinutes == null ? formatRuntimeContextText(sfRuntimeContextLocale, "/source_df407503c54ef8bb593a36f4", '路线阻断') : ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_e235256e9729652257e7e4b7", `${sfRuntimeP0}分钟`, {p0: sfRuntimeP0}))(`${(option.travelMinutes)}`))}`, `${(option.available ? ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_631b11ba797f887c7d9169ba", `可执行=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(option.actionKey)}`) : ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_d5a522b86fcb102b1c211fde", `不可执行=${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(option.unavailableReasons[0]?.message ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_8d2c69445d32a5b45ab0a4d9", '当前不可用'))}`))}`)) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_985809877a54d0ab51514cd2", '- 无可前往目标')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_9986761549a83ed0426a06fe", '【当前位置人物】'), ...(presentActors.length ? presentActors : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_4ab202d41342103b2bd920b3", '【可见任务】'), ...(questLines.length ? questLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_51cead114bb56c2dea152ad4", '【玩家已知事实】'), ...(knowledgeLines.length ? knowledgeLines : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_e2740ceddfd42894e4f7aac5", '【近期区域内容】'), ...(directorContext.recentContent.length ? directorContext.recentContent : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_3effd602f4cc12ac2811ddc4", '- 暂无新发放或随机事件')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_8103cab0ace5df771006c4bb", '【已获成就】'), ...(directorContext.achievements.length ? directorContext.achievements : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_fd12900537432ef180898a69", '【当前可执行Action闭集】'), ...(availableActions.length ? availableActions.map(item => ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_cc1ee23741ba6735842ebaeb", `- ${sfRuntimeP0}｜${sfRuntimeP1}｜${sfRuntimeP2}｜目标=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(item.action.key)}`, `${(item.action.category)}`, `${(item.action.label)}`, `${(item.validTargetKeys.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`)) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_8512c1ba05adfe1fa832e664", '【最近正式结果】'), ...(feedback.length ? feedback.map(item => `- ${item.commandId}｜${item.status}｜${item.presentation.headline}${item.presentation.details.length ? `｜${item.presentation.details.join('；')}` : ''}`) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
      formatRuntimeContextText(sfRuntimeContextLocale, "/source_29f2f893bf13f25aac572503", '自由输入只能映射到当前可执行Action；模型只能叙述正式Feedback Receipt已经提交的结果。不得创造地点、任务、人物、物品、随机结果或状态变化，也不得透露未发现地点、锁定任务、隐藏知识、NPC小传、保护状态、完整日程表或未来行踪。'),
    ].join('\n')
  }
  if (!state.openWorld) return ''
  if (!manifest.openWorld) throw new SfProjectCopyError("/source_f62b09947e1253e483a874bb", '开放世界 RuntimePackage 缺少旧版运行模块。')
  const world = state.openWorld
  const region = manifest.openWorld.regions.find(item => item.key === world.currentRegionKey)
  const projection = world.regionalProjections.find(item => item.regionKey === world.currentRegionKey)
  if (!region || !projection) return ''
  const recentEvents = (await db.productRuntimeEvents.where('sessionId').equals(session.id!).toArray())
    .filter(event => event.type.startsWith('world.') || event.type.startsWith('adventure.quest.'))
    .sort((left, right) => left.sequence - right.sequence).slice(-32)
  const visibleQuests = world.questInstances.filter(item => ['revealed', 'active', 'resolved', 'failed'].includes(item.status))
  return [
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_799357291c24b875b658a06d", `【文字开放世界玩家视角】${sfRuntimeP0}｜tick=${sfRuntimeP1}/${sfRuntimeP2}｜事件序号=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(session.title)}`, `${(world.tick)}`, `${(world.tickLimit)}`, `${(state.lastSequence)}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_413b1ad391ae50ad5c2732c6", `【冻结运行源】${sfRuntimeP0}｜当前区域=${sfRuntimeP1}:${sfRuntimeP2}｜旅行=${sfRuntimeP3}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3}))(`${(playable.packageHash.slice(0, 16))}`, `${(region.key)}`, `${(region.title)}`, `${(world.travel ? `${world.travel.toRegionKey}(${world.travel.remainingTicks})` : formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_46e85aaffcfd77312e68a784", `【区域认知】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(world.regionKnowledge).map(([key, value]) => `${key}=${value}`).join('、'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_cac41b9474991919cc11c391", `【关注级别】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(world.attentionLevels).map(([key, value]) => `${key}=${value}`).join('、'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_c325f8ccc3fd08bb2332b0c4", `【当前区域资源】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(projection.resources).map(([key, value]) => `${key}=${value}`).join('、'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_b1dc33f81305fcdf41a6c174", `【当前区域指标】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(projection.metrics).map(([key, value]) => `${key}=${value}`).join('、'))}`),
    ((sfRuntimeP0: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_f49adf92c0e3e16fdc0f3206", `【当前区域问题】${sfRuntimeP0}`, {p0: sfRuntimeP0}))(`${(Object.entries(projection.issuePressures).map(([key, value]) => `${key}=${value}`).join('、'))}`),
    ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_58a973fa5f0e3af6bf5159d7", `【在地人物】${sfRuntimeP0}｜【组织】${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(region.residentParticipantKeys.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(region.organizationKeys.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_39fd44f44459d3b3c1c2eb17", '【已公开任务实例】'),
    ...(visibleQuests.length ? visibleQuests.map(quest => ((sfRuntimeP0: string, sfRuntimeP1: string, sfRuntimeP2: string, sfRuntimeP3: string, sfRuntimeP4: string, sfRuntimeP5: string, sfRuntimeP6: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_17095ea4fb8a7ac006397eaa", `- ${sfRuntimeP0}｜${sfRuntimeP1}｜${sfRuntimeP2}｜${sfRuntimeP3}｜区域=${sfRuntimeP4}｜渠道=${sfRuntimeP5}｜${sfRuntimeP6}`, {p0: sfRuntimeP0, p1: sfRuntimeP1, p2: sfRuntimeP2, p3: sfRuntimeP3, p4: sfRuntimeP4, p5: sfRuntimeP5, p6: sfRuntimeP6}))(`${(quest.instanceKey)}`, `${(quest.status)}`, `${(quest.questKey)}`, `${(quest.title)}`, `${(quest.regionKey)}`, `${(quest.channelKey)}`, `${(quest.description)}`)) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_3822b3aa35a81e55ade082da", '【可引用正式事件】'),
    ...(recentEvents.length ? recentEvents.map(event => `- #${event.sequence}｜${event.type}｜actor=${event.actorKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无')}｜target=${event.targetKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无')}`) : [formatRuntimeContextText(sfRuntimeContextLocale, "/source_f8f18b51b867601a5872587b", '- 无')]),
    ((sfRuntimeP0: string, sfRuntimeP1: string) => formatRuntimeContextText(sfRuntimeContextLocale, "/source_7e3c306ddf885c14637fcb51", `【Narrative】节点=${sfRuntimeP0}｜可用选择=${sfRuntimeP1}`, {p0: sfRuntimeP0, p1: sfRuntimeP1}))(`${(state.narrative?.currentNodeKey ?? formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`, `${(state.narrative?.availableChoiceKeys?.join('、') || formatRuntimeContextText(sfRuntimeContextLocale, "/source_efa86a355b4287393093029c", '无'))}`),
    formatRuntimeContextText(sfRuntimeContextLocale, "/source_109617f6f432ba1c51f4a3dc", '模型只能润色已公开任务或叙述有正式事件证据的场景；不得创造新任务、人物、组织、地点、资源变化、旅行结果或世界事实。'),
  ].join('\n')
}

async function readWorldview(projectId: number, worldGroupId?: number | null, scope?: WorldOwnerScope): Promise<Worldview | null> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<Worldview>(resolved, 'worldviews', { owner: 'world' })
  if (worldGroupId === undefined) return null
  return rows.find(w => (w.worldGroupId ?? null) === worldGroupId) ?? null
}

async function formatConceptMapWorldview(wv: Worldview | null, locale: LangCode) {
  if (!wv) return ''
  await prepareProjectCopyLocale(locale)
  const copy = projectCopyTranslator(locale)
  const parts = [
    wv.worldOrigin && copy.text('/source_959a558a6c4973a42eecdb8c', { p0: wv.worldOrigin }),
    wv.worldStructure && copy.text('/source_dcb7f5f5c049dddf809f91a9', { p0: wv.worldStructure }),
    wv.continentLayout && copy.text('/source_facdae44ccefa3f87c82cece', { p0: wv.continentLayout }),
    wv.mountainsRivers && copy.text('/source_f0ec7b17ad1f4c5e43a73c5b', { p0: wv.mountainsRivers }),
    wv.climateByRegion && copy.text('/source_aa44e8e1a3afb53bbd96f598', { p0: wv.climateByRegion }),
    wv.regionDimensions && copy.text('/source_132746b637ce57dd548262db', { p0: wv.regionDimensions }),
  ].filter(Boolean)
  return parts.length ? copy.text('/source_09fec0785cb89d84beb6b0f3', { p0: parts.join('\n') }) : ''
}

async function readGeographyContext(projectId: number, worldGroupId?: number | null, scope?: WorkspaceScope, locale?: LangCode): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<Geography>(resolved, 'geographies', { owner: 'world' })
  if (worldGroupId === undefined) return ''
  const geography = rows.find(row => (row.worldGroupId ?? null) === worldGroupId)
  if (!geography) return ''
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  const parts: string[] = []
  if (geography.overview?.trim()) parts.push(((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_fc86ab09c8671f27f33e19d7", `【地理总述】\n${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(geography.overview.trim())}`))
  try {
    const locations = JSON.parse(geography.locations || '[]') as Location[]
    if (Array.isArray(locations) && locations.length) {
      parts.push(((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_7e371aab2d513583d2d526e3", `【地理地点】\n${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(locations.slice(0, 100).map(location => (
        `- ${String(location.name ?? '').trim()}（${String(location.type ?? 'other')}）：${String(location.description ?? '').trim() || formatRuntimeContextText(locale, "/source_cb8266069d0c544590526d08", '无描述')}`
      )).join('\n'))}`))
    }
  } catch {
    // Invalid stored location JSON is omitted; the registered source never
    // guesses a replacement or exposes a component-level parsing bypass.
  }
  return parts.join('\n\n')
}

async function readPowerSystem(projectId: number, worldGroupId?: number | null, scope?: WorkspaceScope): Promise<PowerSystem[]> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<PowerSystem>(resolved, 'powerSystems', { owner: 'world' })
  if (worldGroupId === undefined) return []
  return rows.filter(p => (p.worldGroupId ?? null) === worldGroupId).sort((a, b) => a.id! - b.id!)
}

async function readCharacters(projectId: number, worldGroupId?: number | null, scope?: WorkspaceScope): Promise<Character[]> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<Character>(resolved, 'characters', { owner: 'world' })
  if (worldGroupId === undefined) return rows
  const wg = worldGroupId ?? null
  return rows.filter(c => c.isCrossWorld || (c.homeWorldGroupId ?? null) === wg)
}

async function readTargetCharacter(input: AssembleContextInput): Promise<string> {
  if (input.characterId == null) return ''
  const characters = await readCharacters(input.projectId, input.worldGroupId, input.scope)
  return buildTargetCharacterContext(characters.find(character => character.id === input.characterId) ?? null, input.locale)
}

async function readForeshadows(projectId: number, chapterId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const [rows, chapters, outlineNodes] = await Promise.all([
    readOwnedRows<any>(resolved, 'foreshadows', { owner: 'work' }),
    readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' }),
  ])
  return buildForeshadowTaskContext(rows, {
    currentChapterId: chapterId ?? null,
    chapters,
    outlineNodes,
    translate: t,
  })
}

/** FB-5:作者文风画像。仅当画像存在且 enabled 时返回,否则空串(不进上下文)。 */
async function readUserStyleProfile(projectId: number, scope?: WorkspaceScope, locale?: LangCode): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const profile = (await readOwnedRows<any>(resolved, 'userStyleProfiles', { owner: 'work' }))[0]
  if (!profile || !profile.enabled || !profile.profile.trim()) return ''
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  const pairExamples = formatStyleFewShotPairs(parseStyleRevisionPairs(profile.revisionPairs), undefined, locale)
  const feedback = formatStyleCalibrationFeedback(
    parseStyleCalibrationFeedback(profile.calibrationFeedback),
    undefined, locale,
  )
  return [
    formatRuntimeContextText(locale, "/source_fcec3474bdedfd2b8c997851", '【作者文风偏好】'),
    formatRuntimeContextText(locale, "/source_07230b99c6896860025e6a11", '请在本次写作中贴合作者一贯的表达习惯，但不要照搬样本中的剧情、人物名、地点名或专有名词。'),
    profile.profile.trim(),
    pairExamples ? ((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_f71e95f3a08c2436c594ed57", `【作者改稿对照（仅学习改写方向）】\n${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(pairExamples)}`) : '',
    feedback ? ((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_fd8ab3849fb53c1b66a19ea4", `【最近校准反馈】\n${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(feedback)}`) : '',
  ].filter(Boolean).join('\n\n')
}

async function readInspirationWorkspaceContext(
  projectId: number,
  selectedIds: string[] | undefined,
  mode: import('../types/inspiration-workspace').InspirationResultMode = 'single',
  scope?: WorkspaceScope,
  directionIndex?: number,
  locale?: import('../../i18n/catalog').LangCode,
): Promise<string> {
  if (!selectedIds?.length) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const workspace = (await readOwnedRows<any>(resolved, 'inspirationWorkspaces', { owner: 'work' }))[0]
  if (!workspace) return ''
  const fragments = parseInspirationFragments(workspace.fragments)
  const versions = parseInspirationVersions(workspace.versions)
  const comparisonMode = mode === 'position-defined' ? 'position-open' : 'compare'
  let comparison = mode === 'deepen' || (mode === 'position-defined' && directionIndex != null) ? latestInspirationVersion(versions, comparisonMode) : null
  if (directionIndex != null) {
    if (!comparison) throw new SfProjectCopyError("/source_b797b60b8c2c65279dfe78b4", '没有可引用的已确认方向比较，请先确认比较版本。')
    const parsed = parseInspirationPreparationDraft(comparison.resultJson, comparisonMode)
    const selected = parsed.proposals[directionIndex - 1]
    if (!selected) throw new SfProjectCopyError("/source_1ad7b16a1be3029f7717379f", '选择的方向已不存在，请重新选择。')
    comparison = { ...comparison, resultJson: JSON.stringify({ ...parsed, proposals: [selected] }) }
  }
  return buildInspirationFusionInput({
    locale,
    fragments,
    selectedIds: new Set(selectedIds),
    previousVersion: latestInspirationVersion(versions, mode),
    completeInput: isInspirationPreparationMode(mode),
    comparisonVersion: comparison,
  })
}

export async function readActiveCharacterDrivenPlanContext(
  projectId: number,
  scope?: WorkspaceScope,
  explicitPlanId?: number,
  locale: LangCode = 'zh-CN',
): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const work = resolved.workId > 0 ? await db.works.get(resolved.workId) : null
  const activeId = explicitPlanId ?? work?.activeCharacterDrivenPlanId
  if (activeId == null) return ''

  const plan = await db.characterDrivenPlans.get(activeId)
  if (!plan || !await assertRecordInScope(resolved, 'characterDrivenPlans', plan, { owner: 'work' })) return ''

  const [characters, arcs] = await Promise.all([
    readOwnedRows<Character>(resolved, 'characters', { owner: 'world' }),
    Promise.resolve(parseCharacterDrivenPlanArcs(plan.arcs)),
  ])
  const byId = new Map(characters.flatMap(character =>
    character.id == null ? [] : [[character.id, character] as const],
  ))
  const t = outlineRulesGenerationTranslator(locale)
  const lines = [t('planHeader', { selection: t(explicitPlanId == null ? 'planActive' : 'planSelected'), name: plan.name, version: String(plan.version), status: String(plan.status) })]
  if (plan.userHint.trim()) lines.push(t('planHint', { text: plan.userHint.trim() }))
  for (const arc of arcs) {
    const current = arc.characterId == null ? null : byId.get(arc.characterId)
    const identity = current
      ? `${current.name}${current.name !== arc.name ? t('planSnapshotAlias', { name: arc.name }) : ''}`
      : `${arc.name}${t('planDeleted')}`
    lines.push(
      t('planArc', { identity, role: arc.role || t('roleUnspecified'), initial: arc.initialState || t('unfilled'), target: arc.targetState || t('unfilled') }),
    )
  }
  // 显式 planId 用于重新生成：只读取作者输入，避免旧生成结果污染新候选。
  // 下游普通上下文没有显式 ID，继续读取 active 方案的完整已确认规划。
  if (explicitPlanId == null) {
    const volumes = parseCharacterDrivenPlotVolumes(plan.generatedVolumes)
    for (const volume of volumes) {
      lines.push(t('planVolume', { title: volume.volumeTitle, summary: volume.volumeSummary }))
      if (volume.characterArcs) lines.push('  ' + t('planArcs', { text: volume.characterArcs }))
      for (const chapter of volume.chapters) {
        lines.push('  ' + t('planChapter', { title: chapter.title, summary: chapter.summary, progress: chapter.arcProgress ? t('planProgress', { text: chapter.arcProgress }) : '' }))
      }
    }
  }
  return lines.join('\n')
}

async function readStoryArcs(projectId: number, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const arcs = await readOwnedRows<import('../types').StoryArc>(resolved, 'storyArcs', { owner: 'work' })
  return formatStoryArcsContext(arcs, t)
}

async function readEmotionBeats(projectId: number, chapterId?: number | null, scope?: WorkspaceScope, locale?: LangCode): Promise<string> {
  if (chapterId == null) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<any>(resolved, 'emotionBeatCards', { owner: 'work' })
  const card = rows.find(c => c.chapterId === chapterId)
  if (!card) return ''
  const beats = parseBeats(String(card.beats || '[]'))
  if (!beats.length) return ''
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  return [
    formatRuntimeContextText(locale, "/source_4e2d4a5e773fdd12cfd6f44a", '【本章情感节拍规划】'),
    card.overallArc ? ((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_40800b7fa116e855ff2d2d0f", `整体弧线:${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(card.overallArc)}`) : '',
    ...beats.map(b => `- ${b.label}${b.sceneGoal ? `: ${b.sceneGoal}` : ''}`),
  ].filter(Boolean).join('\n')
}

/** FLOW-3D：只读的一致性影响摘要，供节点图接线查看，不产生任何写回。 */
async function readConsistencyReport(
  projectId: number,
  chapterId?: number | null,
  scope?: WorkspaceScope,
  locale?: LangCode,
): Promise<string> {
  if (chapterId == null) return ''
  // The impact graph is only needed for this explicit source read. Keep its
  // analysis dependencies out of ordinary context-source initialization.
  const { buildEditImpactGraphV1 } = await import('../consistency/impact-analysis')
  const impact = await buildEditImpactGraphV1(scope ?? projectId, chapterId)
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  const staleFacts = impact.nodes.filter(node => node.kind === 'fact' && node.status && ['stale', 'source-missing', 'invalid-range'].includes(node.status))
  const lines = [
    ((sfAuthoringP0: string, sfAuthoringP1: string, sfAuthoringP2: string, sfAuthoringP3: string) => formatRuntimeContextText(locale, "/source_9c848b67aa8c4b5a22be5fa7", `【一致性影响图】${sfAuthoringP0} 个节点、${sfAuthoringP1} 条边；当前章节来源事实 ${sfAuthoringP2} 条；后续可能受影响章节 ${sfAuthoringP3} 个。`, {p0: sfAuthoringP0, p1: sfAuthoringP1, p2: sfAuthoringP2, p3: sfAuthoringP3}))(`${(impact.nodes.length)}`, `${(impact.edges.length)}`, `${(impact.nodes.filter(node => node.kind === 'fact').length)}`, `${(impact.downstreamChapterIds.length)}`),
    ((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_b3086e25e9f2a597ce00187e", `【影响图指纹】${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(impact.graphHash)}`),
    staleFacts.length ? ((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_3680647567c8986b532e09e3", `【待复核事实】${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(staleFacts.map(fact => fact.label ?? ((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_8573deb95473d4ad50655ad1", `事实#${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(fact.recordId ?? '?')}`)).join('；'))}`) : formatRuntimeContextText(locale, "/source_82144a30612493d7f0b787d6", '【待复核事实】暂无已标记失效事实。'),
  ]
  return lines.join('\n')
}

async function readStateCards(projectId: number, referenceText?: string, extraIds?: number[], scope?: WorkspaceScope, locale?: LangCode): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<any>(resolved, 'stateCards', { owner: 'work' })
  if (!rows.length) return ''
  const extra = new Set(extraIds ?? [])
  const text = referenceText || ''
  const selected = text
    ? rows.filter(c => extra.has(c.id!) || text.includes(c.entityName))
    : rows.slice(0, 40)
  if (!selected.length) return ''
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  const lines = selected.map(c => {
    const fields = readStateCardFields(c).slice(0, 8).map(f => `${f.key}:${f.value}`).join(' | ')
    return `- ${c.category}/${c.entityName}: ${fields}`
  })
  return ((sfAuthoringP0: string) => formatRuntimeContextText(locale, "/source_9a2e7f0bbc1951871668dc49", `【当前状态表】\n${sfAuthoringP0}`, {p0: sfAuthoringP0}))(`${(lines.join('\n'))}`)
}

async function readChapterOutline(projectId: number, outlineNodeId?: number | null, chapterId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  let nodeId = outlineNodeId ?? null
  if (nodeId == null && chapterId != null) {
    const chapter = await db.chapters.get(chapterId)
    if (scope && (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' }))) return ''
    nodeId = chapter?.outlineNodeId ?? null
  }
  if (nodeId == null) return ''
  const node = await db.outlineNodes.get(nodeId)
  if (scope && (!node || !await assertRecordInScope(scope, 'outlineNodes', node, { owner: 'work' }))) return ''
  if (!node || node.projectId !== projectId) return ''
  return formatChapterOutlineContext(node, t)
}

async function readAdjacentChapterOutlines(
  projectId: number,
  outlineNodeId?: number | null,
  scope?: WorkspaceScope,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  if (outlineNodeId == null) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' })
  const ordered = walkOutlineChaptersInCanonicalOrder(rows).chapters
  const currentIndex = ordered.findIndex(item => item.outlineNode.id === outlineNodeId)
  if (currentIndex < 0) return ''
  const worldGroupId = ordered[currentIndex].worldGroupId
  const previous = ordered.slice(0, currentIndex).reverse().find(item => item.worldGroupId === worldGroupId)
  const next = ordered.slice(currentIndex + 1).find(item => item.worldGroupId === worldGroupId)
  if (!previous && !next) return ''
  return formatAdjacentOutlineContext(previous?.outlineNode, next?.outlineNode, t)
}

async function readExistingVolumeOutlines(projectId: number, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = await readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' })
  const volumes = rows
    .filter(node => node.type === 'volume' && node.parentId == null)
    .sort((a, b) => a.order - b.order)
  return formatVolumeOutlinesContext(volumes, t)
}

async function readOutlineSummariesForAnalysis(
  projectId: number,
  worldGroupId: number | null,
  scope?: WorkspaceScope,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = (await readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' }))
    .filter(node => (node.worldGroupId ?? null) === worldGroupId)
    .filter(node => node.title || node.summary)
    .sort((left, right) => left.order - right.order || (left.id ?? 0) - (right.id ?? 0))
  return formatOutlineAnalysisContext(rows, t)
}

async function readWrittenChaptersForAnalysis(
  projectId: number,
  worldGroupId: number | null,
  scope?: WorkspaceScope,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const [allChapters, outlineNodes] = await Promise.all([
    readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' }),
  ])
  const visibleOutlineIds = new Set(outlineNodes
    .filter(node => (node.worldGroupId ?? null) === worldGroupId)
    .flatMap(node => node.id == null ? [] : [node.id]))
  const chapters = allChapters
    .filter(chapter => visibleOutlineIds.has(chapter.outlineNodeId))
    .filter(chapter => htmlToPlainText(chapter.content || '').trim())
    .sort((left, right) => left.order - right.order || (left.id ?? 0) - (right.id ?? 0))
  let remaining = 24_000
  const parts: string[] = []
  for (const chapter of chapters) {
    if (remaining <= 0) break
    const text = htmlToPlainText(chapter.content || '').trim()
    const excerpt = text.slice(0, Math.min(3_000, remaining))
    if (excerpt) parts.push(formatWrittenAnalysisExcerpt(chapter.title, excerpt, t))
    remaining -= excerpt.length
  }
  return parts.join('\n\n')
}

function findVolumeAncestor(nodeId: number, nodesById: Map<number, OutlineNode>): OutlineNode | null {
  let current = nodesById.get(nodeId) ?? null
  const visited = new Set<number>()
  while (current) {
    if (current.type === 'volume') return current
    if (current.parentId == null || visited.has(current.id ?? -1)) return null
    if (current.id != null) visited.add(current.id)
    current = nodesById.get(current.parentId) ?? null
  }
  return null
}

function excerptChapterText(chapter: Chapter, maxChars = 360): string {
  const text = normalizeChapterText(chapter.content || '')
  if (!text) return ''
  if (text.length <= maxChars) return text
  const edge = Math.max(100, Math.floor(maxChars / 2))
  return `${text.slice(0, edge)}\n...\n${text.slice(-edge)}`
}

async function summarizeWrittenChapterForOutline(entry: {
  ordinal: number
  chapter: Chapter
  outlineNode: OutlineNode | null
}, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const title = entry.outlineNode?.title ?? entry.chapter.title
  const plain = normalizeChapterText(entry.chapter.content || '')
  const words = Math.max(entry.chapter.wordCount || 0, countWords(htmlToPlainText(entry.chapter.content || '').trim()))
  const memory = await getChapterDerivedMemoryStatus(entry.chapter)
  return formatWrittenProgressEntry({
    ordinal: String(entry.ordinal), title, count: String(words),
    memorySummary: entry.chapter.summary?.trim() && memory.summary === 'verified' ? entry.chapter.summary.trim() : undefined,
    originalOutline: entry.outlineNode?.summary?.trim(),
    handoff: entry.chapter.continuityHandoff && memory.handoff === 'verified' ? entry.chapter.continuityHandoff : undefined,
    reconciliation: entry.chapter.planReconciliation,
    excerpt: plain && !entry.chapter.summary?.trim() ? excerptChapterText(entry.chapter) : undefined,
  }, t)
}

async function readWrittenChapterProgress(
  projectId: number,
  outlineNodeId?: number | null,
  worldGroupId?: number | null,
  scope?: WorkspaceScope,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  if (outlineNodeId == null) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const [outlineNodes, chapters] = await Promise.all([
    readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }),
  ])
  const nodesById = new Map(outlineNodes.filter(node => node.id != null).map(node => [node.id!, node]))
  const target = nodesById.get(outlineNodeId)
  if (!target) return ''
  const targetVolume = target.type === 'volume' ? target : findVolumeAncestor(outlineNodeId, nodesById)
  if (!targetVolume?.id) return ''

  const { sequence } = resolveCanonicalChapterSequence(outlineNodes, chapters)
  const written = sequence
    .filter(entry => entry.outlineNode && findVolumeAncestor(entry.outlineNode.id!, nodesById)?.id === targetVolume.id)
    .filter(entry => worldGroupId === undefined || entry.worldGroupId === (worldGroupId ?? null))
    .filter(entry => normalizeChapterText(entry.chapter.content || '').length > 0)
    .slice(0, 40)

  if (!written.length) return ''

  const lines = await Promise.all(written.map((entry, index) => summarizeWrittenChapterForOutline({
    ordinal: sequence.findIndex(item => item.chapter === entry.chapter) + 1 || index + 1,
    chapter: entry.chapter,
    outlineNode: entry.outlineNode,
  }, t)))

  return formatWrittenProgressContext(targetVolume.title, lines, t)
}

/**
 * FB-9 修复:读取本章「场景细纲」(detailedOutlines)。
 * 细纲此前只是 DB 表(写得进、删得掉),但从未登记成上下文源 → AI 生成读不到它。
 * 这里按当前章节节点读出场景拆解(开头衔接/逐场景:标题·概要·冲突·地点/结尾悬念),
 * 供正文等下游生成时注入,实现"用细纲指导正文",小上下文也能写出贴合的文字。
 */
async function readDetailedOutline(projectId: number, outlineNodeId?: number | null, chapterId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  let nodeId = outlineNodeId ?? null
  if (nodeId == null && chapterId != null) {
    const chapter = await db.chapters.get(chapterId)
    if (scope && (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' }))) return ''
    nodeId = chapter?.outlineNodeId ?? null
  }
  if (nodeId == null) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = (await readOwnedRows<any>(resolved, 'detailedOutlines', { owner: 'work' })).filter(d => d.outlineNodeId === nodeId)
  if (rows.length > 1) throw new Error(t('detailDuplicate'))
  const detail = rows[0]
  if (!detail) return ''
  const scenes = normalizeDetailedScenes(detail.scenes, t)
  return formatDetailedOutlineContext(detail, scenes, t)
}

function renderConsistencyAuditRows(
  type: 'canon' | 'observation',
  heading: string,
  rows: ReadonlyArray<{ id?: number; text: string }>,
): Pick<ConsistencyAuditSourceReadV1, 'content' | 'rows'> {
  let content = heading
  const positions: ConsistencyAuditSourceReadV1['rows'] = []
  for (const { id, text } of rows) {
    if (id == null || !Number.isSafeInteger(id) || id < 1) continue
    content += `\n[${type}#${id}] `
    const start = content.length
    content += text
    positions.push({ id, start, end: content.length })
  }
  return { content, rows: positions }
}

async function readItemLedger(input: AssembleContextInput): Promise<string> {
  const resolved = input.scope ?? await resolveScope({ projectId: input.projectId })
  const rows = await readOwnedRows<ItemLedgerEntry>(resolved, 'itemLedger', { owner: 'work' })
  const filtered = input.characterId != null
    ? rows.filter(row => (row.characterId ?? null) === input.characterId)
    : rows
  const t = registeredContextTranslator(input.locale ?? 'zh-CN')
  const heading = t('ledgerHeading')
  const line = (row: ItemLedgerEntry) => t('ledgerRow', {
    chapter: row.chapterTitle ?? t('chapterFallback', { id: String(row.chapterId ?? '?') }),
    action: t(row.action === 'gain' ? 'ledgerGain' : 'ledgerConsume'),
    item: row.itemName, quantity: String(row.quantity),
    holder: row.heldByName ? t('ledgerHolder', { holder: row.heldByName }) : '', note: row.note ? ` ${row.note}` : '',
  })
  if (!input.captureConsistencyAuditSource) {
    return filtered.length ? [heading, ...filtered.slice(-120).map(row => `#${row.id ?? 0} ${line(row)}`)].join('\n') : ''
  }
  const [chapters, outlineNodes] = await Promise.all([
    readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' }),
  ])
  const boundary = resolveProjectionBoundary({ chapters, outlineNodes, chapterId: input.chapterId })
  const scoped = filtered.filter(row => {
    const order = row.chapterId == null ? undefined : boundary.orderOfChapter.get(row.chapterId)
    if (order == null || boundary.targetOrder == null || order >= boundary.targetOrder || row.chapterId == null) return false
    const group = boundary.worldOfChapter.get(row.chapterId)
    return group === null || group === (input.worldGroupId ?? null)
  }).slice(-120)
  if (!scoped.length) return ''
  const rendered = renderConsistencyAuditRows('observation', heading, scoped.map(row => ({ id: row.id, text: line(row) })))
  input.captureConsistencyAuditSource({ key: 'itemLedger', ...rendered })
  return rendered.content
}

async function readHeldItems(
  projectId: number,
  chapterId?: number | null,
  worldGroupId?: number | null,
  characterId?: number | null,
  outlineNodeId?: number | null,
  scope?: WorkspaceScope,
  locale: LangCode = 'zh-CN',
): Promise<string> {
  if (chapterId == null && outlineNodeId == null) return ''
  return formatHeldItemsContext(await readProjectHeldItems(
    projectId,
    chapterId,
    worldGroupId,
    characterId,
    outlineNodeId,
    scope,
  ), registeredContextTranslator(locale))
}

async function readStoryTimeline(projectId: number, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const rows = (await readOwnedRows<any>(resolved, 'storyTimelineEvents', { owner: 'work' }))
    .sort((a, b) => a.order - b.order)
  return formatStoryTimelineContext(rows.slice(-120), t)
}

async function readStoryTimelineTarget(
  projectId: number,
  eventId?: number,
  scope?: WorkspaceScope,
  t: RegisteredContextTranslator = translateRegisteredContextSource,
): Promise<string> {
  if (!Number.isInteger(eventId) || (eventId ?? 0) < 1) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const row = await db.storyTimelineEvents.get(eventId!)
  if (!row || !await assertRecordInScope(resolved, 'storyTimelineEvents', row, { owner: 'work' })) return ''
  return formatStoryTimelineTargetContext(row, t)
}

async function readCharacterRelations(projectId: number, worldGroupId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const resolved = scope ?? await resolveScope({ projectId })
  const [rows, characters] = await Promise.all([
    readOwnedRows<any>(resolved, 'characterRelations', { owner: 'world' }),
    readOwnedRows<Character>(resolved, 'characters', { owner: 'world' }),
  ])
  const visibleCharacters = worldGroupId === undefined
    ? characters
    : characters.filter(character => (
        character.isCrossWorld || (character.homeWorldGroupId ?? null) === (worldGroupId ?? null)
      ))
  const names = new Map(visibleCharacters.filter(item => item.id != null).map(item => [item.id!, item.name]))
  const visibleRows = worldGroupId === undefined
    ? rows
    : rows.filter(row => names.has(row.fromCharacterId) && names.has(row.toCharacterId))
  return formatCharacterRelationsContext(visibleRows.slice(0, 160), names, t)
}

/**
 * NS-4 · 当前有效事实投影（事实账本 → 生成上下文）。
 * 注入当前有效的 confirmed，以及在目标时点仍有效的 superseded 历史 Canon。
 * 按【规范章序】实时解析 validFrom/To（绝不缓存 order）判定"截止本章是否有效"，
 * 并按当前世界（∪ 默认 null 世界）过滤。这是事实账本改善长期一致性的回报通道。
 */
async function readCurrentFacts(projectId: number, chapterId?: number | null, worldGroupId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  if (chapterId == null) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const [facts, outlineNodes, chapters] = await Promise.all([
    readOwnedRows<any>(resolved, 'temporalFacts', { owner: 'work' }).then(rows => rows.filter(isCanonFactV1)),
    readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }),
  ])
  if (!facts.length) return ''
  const { sequence } = resolveCanonicalChapterSequence(outlineNodes, chapters)
  const orderOf = new Map<number, number>()
  sequence.forEach((entry, i) => { if (entry.chapter.id != null) orderOf.set(entry.chapter.id, i) })
  const currentOrder = orderOf.get(chapterId)
  if (currentOrder == null) return ''

  const validNow = facts.filter(fact => {
    if (fact.worldGroupId != null && fact.worldGroupId !== (worldGroupId ?? null)) return false // 世界隔离
    const from = fact.validFromChapterId != null ? orderOf.get(fact.validFromChapterId) : -1
    if (from == null || from > currentOrder) return false   // 引用不存在的章 / 尚未生效
    if (fact.validToChapterId != null) {
      const to = orderOf.get(fact.validToChapterId)
      if (to == null || to <= currentOrder) return false     // 失效或章界未知
    }
    return true
  })
  if (!validNow.length) return ''
  return formatCurrentFactsContext(validNow.slice(0, 80), t)
}

/**
 * NS-5 · 相关前文召回（叙事感知混合检索的回报通道）。
 * 按本章涉及的实体召回历史块（关键词通道，未来章硬过滤、世界隔离、按时间重组），
 * 解决"几百章前的远距离细节/伏笔"被遗忘导致的矛盾。
 */
async function readRetrievedPassages(projectId: number, chapterId?: number | null, outlineNodeId?: number | null, worldGroupId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  if (chapterId == null) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const [characters, node] = await Promise.all([
    readOwnedRows<Character>(resolved, 'characters', { owner: 'world' }),
    outlineNodeId != null ? db.outlineNodes.get(outlineNodeId) : Promise.resolve(undefined),
  ])
  const charNames = characters.filter(character => character.isCrossWorld || (character.homeWorldGroupId ?? null) === (worldGroupId ?? null)).map(c => c.name).filter(n => n && n.length >= 2)
  const summary = node?.summary || ''
  const mentioned = charNames.filter(n => summary.includes(n))
  const queryTerms = mentioned.length ? mentioned : [...new Set(summary.split(/[\s，。！？；：、,.;:!?]+/u).filter(term => term.length >= 2 && term.length <= 40))].slice(0,8)
  if (!queryTerms.length) {
    return await readNarrativeSummaryContext({ projectId, currentChapterId: chapterId, worldGroupId, scope: resolved, translate: t })
  }

  // NS-5：若启用 embedding，按"章纲摘要 + 涉及角色"嵌一次查询向量 → 混合检索（失败自动退回关键词）
  const embCfg = useAIConfigStore.getState().embedding
  const queryEmbedding = isEmbeddingReady(embCfg)
    ? await embedQuery([summary, ...queryTerms].filter(Boolean).join(' ').slice(0, 1000), embCfg, projectId)
    : null

  let got
  try { got = await retrieveChunks({
    projectId, currentChapterId: chapterId, worldGroupId, queryTerms, queryEmbedding,
    queryEmbeddingModel: queryEmbedding ? embeddingModelTag(embCfg) : null, topK: 6, scope: resolved,
  }) } catch (error) { rethrowNarrativeIndexError(error, t) }
  if (queryEmbedding && isEmbeddingReady(embCfg) && got.length) {
    try {
      await ensureChunkEmbeddings({ projectId, scope: resolved, cfg: embCfg, chunkIds: got.flatMap(row => row.chunk.id == null ? [] : [row.chunk.id]) })
      got = await retrieveChunks({ projectId, currentChapterId: chapterId, worldGroupId, queryTerms, queryEmbedding, queryEmbeddingModel: embeddingModelTag(embCfg), topK: 6, scope: resolved })
    } catch { /* Optional vectors cannot block the existing verified local retrieval. */ }
  }
  const hierarchy = await readNarrativeSummaryContext({ projectId, currentChapterId: chapterId, worldGroupId, scope: resolved, translate: t })
  if (!got.length) return hierarchy
  const chapters = await readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' })
  const titleOf = new Map(chapters.filter(c => c.id != null).map(c => [c.id!, c.title]))
  return formatRetrievedPassagesContext(hierarchy, got.map(row => ({ title: titleOf.get(row.chunk.sourceChapterId), text: row.chunk.text })), t)
}

/**
 * C2 反向哺喂 · 某角色的「已确认事实」证据。
 * 取事实账本里 subjectName == 该角色名 的 confirmed 事实（按当前世界 ∪ null 过滤），
 * 不依赖章节——补全角色设定时要的是 TA 在全书已被确认的客观事实。
 */
async function readCharacterFacts(projectId: number, name?: string, worldGroupId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const subject = name?.trim()
  if (!subject) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const facts = (await readOwnedRows<any>(resolved, 'temporalFacts', { owner: 'work' }))
    .filter(f => f.status === 'confirmed' && f.subjectName === subject)
  const scoped = facts.filter(f => f.worldGroupId == null || f.worldGroupId === (worldGroupId ?? null))
  if (!scoped.length) return ''
  return formatCharacterFactsContext(subject, scoped.slice(0, 60), t)
}

/**
 * C2 反向哺喂 · 某角色的「正文表现」证据。
 * 关键词扫描全书 retrievalChunks（提到该角色名的块，当前世界 ∪ null），按章序取靠后的若干段，
 * 让补全贴合 TA 真正写出来的样子。不依赖 currentChapterId（要全书证据，不做未来章过滤）。
 */
async function readCharacterPassages(projectId: number, name?: string, worldGroupId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const subject = name?.trim()
  if (!subject || subject.length < 2) return ''
  const resolved = scope ?? await resolveScope({ projectId })
  const [chunks, chapters] = await Promise.all([
    readOwnedRows<any>(resolved, 'retrievalChunks', { owner: 'work' }),
    readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }),
  ])
  const hits = chunks
    .filter(c => (c.worldGroupId == null || c.worldGroupId === (worldGroupId ?? null)) && c.text.includes(subject))
    .sort((a, b) => (b.sourceChapterId ?? 0) - (a.sourceChapterId ?? 0))
    .slice(0, 6)
  if (!hits.length) return ''
  const titleOf = new Map(chapters.filter(c => c.id != null).map(c => [c.id!, c.title]))
  return formatCharacterPassagesContext(subject, hits.map(row => ({ title: titleOf.get(row.sourceChapterId), text: row.text })), t)
}

export const CONTEXT_SOURCES: ContextSource[] = [
  { key: 'workCoverMetadataV1', label: '封面作品元信息', scope: 'project', ownerFrom: 'work', layer: 'L0', budgetTokens: 4_000,
    atomic: true, protectedFromTrim: true,
    read: async input => { const loading = import('../work-cover/context'); const module = await (Dexie.currentTransaction ? Dexie.waitFor(loading) : loading); return module.readWorkCoverMetadataV1(input) } },
  { key: 'workCoverBriefV1', label: '封面提示词', scope: 'project', ownerFrom: 'work', layer: 'L0', budgetTokens: 12_000,
    atomic: true, protectedFromTrim: true,
    read: async input => { const loading = import('../work-cover/context'); const module = await (Dexie.currentTransaction ? Dexie.waitFor(loading) : loading); return module.readWorkCoverBriefV1(input) } },
  { key: 'workCoverSelectedTextV1', label: '作者选用的封面正文片段', scope: 'project', ownerFrom: 'work', layer: 'L0', budgetTokens: 12_000,
    atomic: true, protectedFromTrim: true,
    read: async input => { const loading = import('../work-cover/context'); const module = await (Dexie.currentTransaction ? Dexie.waitFor(loading) : loading); return module.readWorkCoverSelectedTextV1(input) } },
  { key: 'extensionRecords', label: '插件冻结任务与自有记录', scope: 'project', layer: 'L0', ownerFrom: 'work', budgetTokens: 24000, protectedFromTrim: true, atomic: true,
    enabled: input => Boolean(input.extensionSnapshot),
    read: async input => { const loading = import('../extensions/ai-registry'); const module = await (Dexie.currentTransaction ? Dexie.waitFor(loading) : loading); return module.readExtensionContext(input) } },
  {
    key: 'shortNovel.production',
    label: '短篇已确认生产合同',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 8_000,
    protectedFromTrim: true,
    read: readShortNovelProductionContext,
  },
  {
    key: 'shortNovel.manuscript',
    label: '短篇当前结构与正文',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 64_000,
    protectedFromTrim: true,
    read: readShortNovelManuscriptContext,
  },
  {
    // ARCH-05: immutable WorldReference resource provider. Ordinary
    // assembleContext readers never activate it implicitly; upper-product
    // adapters open a frozen Context Gateway session with release id + hash.
    key: 'worldRelease',
    label: '冻结世界版本资源',
    scope: 'manual',
    layer: 'L0',
    ownerFrom: 'world',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: () => false,
    resources: WORLD_RELEASE_RESOURCE_PROVIDER_PROXY_V1,
    read: async () => '',
  },
  {
    key: 'ttrpgRuntime',
    label: '正式 TTRPG 主持人运行视角',
    scope: 'runtime',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 10_000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: readTtrpgGmRuntimeContextV1,
  },
  {
    key: 'ttrpgOpenVoiceText', label: 'open 跑团原预留配音的准确朗读片段',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 8000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    enabled: input => !!input.ttrpgVoiceRequest,
    read: async input => (await import('../ttrpg/open-voice-context')).readTtrpgOpenVoiceTextSourceV1(input),
  },
  {
    key: 'ttrpgOpenAuthority', label: 'open 跑团角色权限与机械状态',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 10_000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenProvider('ttrpgOpenAuthority'),
    read: async () => { throw new SfProjectCopyError("/source_3f0a4c25747485aa7ead987a", '[ttrpg-open-context] 角色来源只经有明确 POV/allow-list 的 Context Gateway 渐进读取') },
  },
  {
    key: 'ttrpgOpenKnowledge', label: 'open 跑团当前角色知识',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 10_000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenProvider('ttrpgOpenKnowledge'),
    read: async () => { throw new SfProjectCopyError("/source_3f0a4c25747485aa7ead987a", '[ttrpg-open-context] 角色来源只经有明确 POV/allow-list 的 Context Gateway 渐进读取') },
  },
  {
    key: 'ttrpgOpenCommonIdentities', label: 'open 跑团全体当前队员共同身份与原可靠性',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 6000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgCommonIdentityProvider(),
    read: async () => { throw new SfProjectCopyError("/source_a71a5e32ef5ff023ca2fe57b", '[ttrpg-common-identities] 共同身份只经全体现队员交集与完整资源 allow-list 读取') },
  },
  {
    key: 'ttrpgOpenLearnedIdentities', label: 'open 跑团角色已识别身份与原可靠性',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 6000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgLearnedIdentityProvider(),
    read: async () => { throw new SfProjectCopyError("/source_c326e255d497f26c88ed424d", '[ttrpg-identities] 身份知识只经本人 POV 与完整资源 allow-list 读取') },
  },
  {
    key: 'ttrpgOpenOracleHistory', label: 'open 跑团角色可读 Oracle 历史',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 6000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenProvider('ttrpgOpenOracleHistory'),
    read: async () => { throw new SfProjectCopyError("/source_6d9cf6fe9540bd6dafcc05cd", '[ttrpg-open-context] Oracle 历史只经明确 POV/allow-list 的 Context Gateway 读取') },
  },
  {
    key: 'ttrpgOpenFacts', label: 'open 跑团角色可读会话叙事事实',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 10000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenProvider('ttrpgOpenFacts'),
    read: async () => { throw new SfProjectCopyError("/source_83ad21a41590434ffb0e8894", '[ttrpg-open-context] 会话事实只经明确 POV/allow-list 的 Context Gateway 读取') },
  },
  {
    key: 'ttrpgOpenKpInput', label: 'open 跑团共同可见结算叙述输入', scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true, requiresResourceKeyAllowList: true, resources: ttrpgOpenProvider('ttrpgOpenKpInput'),
    read: async () => { throw new SfProjectCopyError("/source_5538c000f5f17ecece9ae938", '[ttrpg-kp] KP 只经登记 Skill、实际叙述步骤与冻结共同可见 allow-list 读取') },
  },
  {
    key: 'ttrpgOpenGmOracleInput', label: 'open 跑团受限 GM Oracle 解释输入',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenProvider('ttrpgOpenGmOracleInput'),
    read: async () => { throw new SfProjectCopyError("/source_2156df633523aca00f150b3f", '[ttrpg-open-gm] 主持解释只经登记 Skill、明确 GM POV 和冻结单个 Oracle allow-list 读取') },
  },
  {
    key: 'ttrpgOpenActorContext', label: 'open 跑团角色情境指引与已保存叙述',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenGuidanceProvider('actor', 'ttrpgOpenActorContext'),
    read: async () => { throw new SfProjectCopyError("/source_c89ef2d6ee2481df91780b98", '[ttrpg-open-context] 情境只经准确消费角色、冻结 allow-list 与完整 JSON 渐进读取') },
  },
  {
    key: 'ttrpgOpenPartyContext', label: 'open 跑团共同叙述情境指引与已保存叙述',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenGuidanceProvider('party-narrator', 'ttrpgOpenPartyContext'),
    read: async () => { throw new SfProjectCopyError("/source_c89ef2d6ee2481df91780b98", '[ttrpg-open-context] 情境只经准确消费角色、冻结 allow-list 与完整 JSON 渐进读取') },
  },
  {
    key: 'ttrpgOpenGmContext', label: 'open 跑团GM 助手情境指引与已保存叙述',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenGuidanceProvider('gm-assistant', 'ttrpgOpenGmContext'),
    read: async () => { throw new SfProjectCopyError("/source_c89ef2d6ee2481df91780b98", '[ttrpg-open-context] 情境只经准确消费角色、冻结 allow-list 与完整 JSON 渐进读取') },
  },
  {
    key: 'ttrpgOpenMemory', label: 'open 跑团活动角色获准接收的记忆',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 8000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenMemoryProvider('actor', 'ttrpgOpenMemory'),
    read: async () => { throw new SfProjectCopyError("/source_6eaf69c02b330d086daa450b", '[ttrpg-memory] 记忆只经准确角色、冻结 allow-list 与完整 JSON 渐进读取') },
  },
  {
    key: 'ttrpgOpenPartyMemory', label: 'open 跑团全队共同可见的记忆',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 8000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenMemoryProvider('party-narrator', 'ttrpgOpenPartyMemory'),
    read: async () => { throw new SfProjectCopyError("/source_04d0690256bbc870f4320fad", '[ttrpg-memory] 共同记忆只经全队接收者交集、冻结 allow-list 与完整 JSON 渐进读取') },
  },
  {
    key: 'ttrpgOpenBriefInput', label: 'open 跑团阶段复盘的全队共同资料',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenBriefProvider(),
    read: async () => { throw new SfProjectCopyError("/source_e300ce3e7b7d7dfc838a497c", '[ttrpg-brief] 复盘只经准确本桌交集、冻结 allow-list 和实际交付来源读取') },
  },
  {
    key: 'ttrpgOpenSituationInput', label: 'open 跑团独立局势生成的模型 GM 资料',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenSituationProvider(),
    read: async () => { throw new SfProjectCopyError("/source_4ab316680a847f3862039b56", '[ttrpg-situation] 局势资料只经本桌独立生成窗口、模型 GM 权限与完整 JSON 资源读取') },
  },
  {
    key: 'ttrpgOpenPublicSituationInput', label: 'open 跑团共同局势的全体玩家资料交集',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenPublicSituationProvider(),
    read: async () => { throw new SfProjectCopyError("/source_1a79209275285d1230ad25dd", '[ttrpg-public-situation] 共同局势只经真实全体交集、冻结 allow-list 与完整来源读取') },
  },
  {
    key: 'ttrpgOpenEntityInput', label: 'open 跑团原咨询下的分范围实体提案资料',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenEntityProvider(),
    read: async () => { throw new SfProjectCopyError("/source_f2d54e7b897df9fd05b3cfa1", '[ttrpg-entity] 实体提案只经原咨询、单一接收者范围和完整模板/地点资源读取') },
  },
  {
    key: 'ttrpgOpenCommonOracleInput', label: 'open 跑团共同 Oracle 事实的全体玩家资料交集',
    scope: 'runtime', layer: 'L0', ownerFrom: 'instance', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true, requiresProductRuntimeSessionId: true,
    requiresResourceKeyAllowList: true, resources: ttrpgOpenCommonOracleProvider(),
    read: async () => { throw new SfProjectCopyError("/source_3370dc198c2e6c3d99a8031d", '[ttrpg-common-oracle] 共同事实只经真实全体交集、冻结单个 Oracle allow-list 与完整来源读取') },
  },
  {
    key: 'ttrpgPrivateGuidance', label: '正式 TTRPG 单角色私密指引', scope: 'runtime', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 8000, protectedFromTrim: true, requiresProductRuntimeSessionId: true,
    read: async input => (await import('../ttrpg/private-guidance')).readTtrpgPrivateGuidanceContextV1(input),
  },
  {
    key: 'ttrpgDirector',
    label: '正式 TTRPG AI KP 决策与冻结揭示条件',
    scope: 'runtime', layer: 'L0', ownerFrom: 'work', budgetTokens: 12000,
    protectedFromTrim: true, requiresProductRuntimeSessionId: true,
    read: async input => (await import('../ttrpg/director-context')).readTtrpgDirectorContextV1(input),
  },
  {
    key: 'ttrpgPublicNarration',
    label: '正式 TTRPG 已授权公开叙述素材',
    scope: 'runtime',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 10_000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: async input => (await import('../ttrpg/narrator-context')).readTtrpgPublicNarrationContextV1(input),
  },
  {
    key: 'ttrpgNpcRuntime',
    label: '正式 TTRPG NPC 独立知情视角',
    scope: 'runtime',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 10_000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: async input => (await import('../ttrpg/npc-context')).readTtrpgNpcRuntimeContextV1(input),
  },
  {
    key: 'ttrpgPlayerRuntime',
    label: '正式 TTRPG 单角色玩家运行视角',
    scope: 'runtime',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 10_000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    enabled: input => !!input.ttrpgPlayerActorKey?.trim(),
    read: readTtrpgPlayerRuntimeContextV1,
  },
  {
    key: 'ttrpg.open.authoring-design', label: '开放跑团作者设计的准确草稿与冻结来源', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 24000, protectedFromTrim: true, atomic: true,
    enabled: input => Number.isSafeInteger(input.ttrpgAuthoringDesignRevision),
    read: async input => (await import('../ttrpg/open-authoring-design-context')).readTtrpgOpenAuthoringDesignContextV1(input),
  },
  {
    key: 'ai-town.authoring', label: 'AI 小镇 作者方案与会谈', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 16000, protectedFromTrim: true,
    read: async input => {
      const scope = await resolveScope(input)
      const rows = await readOwnedRows<import('../ai-town/authoring-contract').AiTownAuthoringDraftV1>(scope, 'aiTownAuthoringDrafts', { owner: 'work' })
      const draft = rows[0]
      return draft ? JSON.stringify({ revision: draft.revision, settings: JSON.parse(draft.settingsJson), conversation: (JSON.parse(draft.conversationJson) as import('../ai-town/authoring-service').AiTownConversationTurnV1[]).filter(turn=>!turn.archived), worldSelected: draft.worldReleaseId != null }) : ''
    },
  },
  {
    key: 'avg.authoring', label: 'AVG 作者方案与会谈', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 16000, protectedFromTrim: true,
    read: async input => {
      const scope = await resolveScope(input)
      const rows = await readOwnedRows<import('../avg/authoring-contract').AvgAuthoringDraftV1>(scope, 'avgAuthoringDrafts', { owner: 'work' })
      const draft = rows[0]
      return draft ? JSON.stringify({ revision: draft.revision, settings: JSON.parse(draft.settingsJson), conversation: (JSON.parse(draft.conversationJson) as import('../avg/draft-service').AvgConversationTurnV1[]).filter(turn=>!turn.archived), worldSelected: draft.worldReleaseId != null }) : ''
    },
  },
  {
    key: 'chat.runtime-visuals', label: '角色聊天已提交事件的画面依据', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 12000, protectedFromTrim: true, atomic: true,
    enabled: input => Number.isInteger(input.productRuntimeSessionId),
    read: async input => {
      if (!input.productRuntimeSessionId) throw new SfProjectCopyError("/source_f11aa4859cb68464d3a3159f", '请选择当前聊天存档')
      const {readChatRuntimeVisualContextV1} = await import('../character-interaction/runtime-visual-context')
      return JSON.stringify(await readChatRuntimeVisualContextV1(await resolveScope(input), input.productRuntimeSessionId, input.locale))
    },
  },
  {
    key: 'chat.authoring', label: '角色聊天作者方案与会谈', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 16000, protectedFromTrim: true,
    read: async input => {
      const scope = await resolveScope(input)
      const rows = await readOwnedRows<import('../character-interaction/authoring-contract').ChatAuthoringDraftV1>(scope, 'chatAuthoringDrafts', { owner: 'work' })
      const draft = rows[0]
      if (!draft) return ''
      const settings = JSON.parse(draft.settingsJson) as import('../character-interaction/authoring-contract').ChatAuthoringSettings
      const {chatSettingsForAIContextV1} = await import('../character-interaction/experience-info')
      return JSON.stringify({ revision: draft.revision, settings: chatSettingsForAIContextV1(settings), conversation: (JSON.parse(draft.conversationJson) as import('../character-interaction/draft-service').ChatConversationTurnV1[]).filter(turn=>!turn.archived), worldSelected: draft.worldReleaseId != null })
    },
  },
  {
    key: 'chat.consultation', label: '角色聊天本轮方案与所选证据', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 20_000, protectedFromTrim: true, atomic: true,
    enabled: input => input.chatConsultationRequest !== undefined,
    read: async input => {
      if (!input.chatConsultationRequest) throw new SfProjectCopyError("/source_c735fcbb3db61048c379212b", '请指定本轮方案会谈')
      const {readChatConsultationContextV2} = await import('../character-interaction/consultation-context')
      return JSON.stringify(await readChatConsultationContextV2(await resolveScope(input), input.chatConsultationRequest))
    },
  },
  {
    key: 'chat.source-review', label: '角色聊天作者选中的原文资料', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 20_000, protectedFromTrim: true, atomic: true,
    enabled: input => input.chatSourceReviewRequest !== undefined,
    read: async input => {
      if (!input.chatSourceReviewRequest) throw new SfProjectCopyError("/source_a549fe86ef1aee31ea29164a", '请明确选择需要整理的原文片段')
      const request = structuredClone(input.chatSourceReviewRequest)
      const {readChatSourceReviewContextV1} = await import('../character-interaction/source-review-context')
      return JSON.stringify(await readChatSourceReviewContextV1(await resolveScope(input), request))
    },
  },
  {
    key: 'chat.source-units', label: '角色聊天待整理事实的完整原文', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 20_000, protectedFromTrim: true, atomic: true,
    enabled: input => input.chatSourceUnitsRequest !== undefined,
    read: async input => {
      if (!input.chatSourceUnitsRequest) throw new SfProjectCopyError("/source_551e99d37dcc4bf4df2a80b0", '请指定事实整理原文')
      const {readChatSourceUnitsContextV1} = await import('../character-interaction/source-units-context')
      return JSON.stringify(await readChatSourceUnitsContextV1(await resolveScope(input), input.chatSourceUnitsRequest))
    },
  },
  {
    key: 'chat.source-units-review', label: '角色聊天事实候选与完整原文复核', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 20_000, protectedFromTrim: true, atomic: true,
    enabled: input => input.chatSourceUnitsReviewRequest !== undefined,
    read: async input => {
      if (!input.chatSourceUnitsReviewRequest) throw new SfProjectCopyError("/source_16c1d3c5088a55feb2b982bc", '请指定事实复核候选')
      const {readChatSourceUnitsReviewContextV1} = await import('../character-interaction/source-units-context')
      return JSON.stringify(await readChatSourceUnitsReviewContextV1(await resolveScope(input), input.chatSourceUnitsReviewRequest))
    },
  },
  {
    key: 'chat.source-unit-confirmation', label: '角色聊天事实与权限确认复核', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 20_000, protectedFromTrim: true, atomic: true,
    enabled: input => input.chatSourceUnitConfirmationRequest !== undefined,
    read: async input => {
      if (!input.chatSourceUnitConfirmationRequest) throw new SfProjectCopyError("/source_21811ff079d1a74abb1f8062", '请指定待确认的事实与权限')
      const {readChatSourceUnitConfirmationContextV1} = await import('../character-interaction/source-unit-confirmation-context')
      return JSON.stringify(await readChatSourceUnitConfirmationContextV1(await resolveScope(input), input.chatSourceUnitConfirmationRequest))
    },
  },
  {
    key: 'product-production.brief',
    label: '已授权上层产品生产 Brief',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 8000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId),
    read: readProductProductionBriefContext,
  },
  {
    key: 'product-production.avg-task-inputs',
    label: 'AVG 准确任务需求与依赖凭证',
    scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 20_000, protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId) && !!input.productProductionTaskKey,
    read: async input => {
      // This reader is also used by sealed audio admission. Only module loading
      // is transaction-free; all context/producer reads keep the caller's RW
      // transaction and its exact scope/version fences.
      const load = () => import('../avg/task-context')
      const reader = await (Dexie.currentTransaction ? Dexie.waitFor(Dexie.ignoreTransaction(load)) : load())
      return reader.readAvgTaskExecutionContextV1(input)
    },
  },
  {
    key: 'product-production.avg-sound-planning-inputs',
    label: 'AVG 声音用途及冻结来源闭集',
    scope: 'project', layer: 'L0', ownerFrom: 'work', budgetTokens: 24_000, protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId) && !!input.productProductionTaskKey,
    read: async input => {
      const load = () => import('../avg/sound-planning-context')
      const reader = await (Dexie.currentTransaction ? Dexie.waitFor(Dexie.ignoreTransaction(load)) : load())
      return reader.readAvgSoundPlanningContextV1(input)
    },
  },
  {
    key: 'product-production.avg-visual-planning-inputs',
    label: 'AVG 专业视觉用途与已确认方向',
    scope: 'project', layer: 'L0', ownerFrom: 'work', budgetTokens: 24_000, protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId) && !!input.productProductionTaskKey,
    read: async input => {
      // A cached browser import can still yield beyond the current IDB turn.
      // Keep only module loading alive; the reader must use the same snapshot.
      const load = () => import('../avg/visual-planning-context')
      const reader = await (Dexie.currentTransaction ? Dexie.waitFor(Dexie.ignoreTransaction(load)) : load())
      return reader.readAvgVisualPlanningContextV4(input)
    },
  },
  {
    key: 'product-production.avg-visual-planning-inputs-v5',
    label: 'AVG 新参考策略、公开用途与已确认方向',
    scope: 'project', layer: 'L0', ownerFrom: 'work', budgetTokens: 24_000, protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId) && !!input.productProductionTaskKey,
    read: async input => {
      const load = () => import('../avg/visual-planning-context-v5')
      const reader = await (Dexie.currentTransaction ? Dexie.waitFor(Dexie.ignoreTransaction(load)) : load())
      return reader.readAvgVisualPlanningContextV5(input)
    },
  },
  {
    key: 'product-production.ttrpg-open-task-brief', label: '开放跑团 V3 原授权任务方案投影',
    // A complete frozen author policy must not hit an unrelated 8k atom cap.
    // The atomic source is still bounded by this ceiling AND the exact task input budget.
    scope: 'project', layer: 'L0', ownerFrom: 'work', budgetTokens: 100_000,
    protectedFromTrim: true, atomic: true,
    enabled: ttrpgOpenProductionTaskProjectionEnabledV3,
    read: readTtrpgOpenProductionTaskBriefContextV3,
  },
  {
    key: 'product-production.ttrpg-open-media-inputs', label: '开放跑团已采纳的媒资槽位与身份锚点',
    scope: 'project', layer: 'L0', ownerFrom: 'work', budgetTokens: 16000,
    protectedFromTrim: true, atomic: true,
    enabled: async input => input.productProductionTaskKey === 'ttrpg.open.media-plan' && await ttrpgOpenProductionTaskProjectionEnabledV3(input),
    read: readTtrpgOpenProductionMediaInputsV3,
  },
  {
    key: 'product-production.artifact-inputs',
    label: '上层产品生产任务依赖',
    scope: 'project',
    layer: 'L1',
    ownerFrom: 'work',
    budgetTokens: 24_000,
    enabled: input => Number.isInteger(input.productBuildId) && !!input.productArtifactKeys?.length,
    read: readProductProductionArtifactInputs,
  },
  {
    key: 'product-production.chat-opening-review-inputs',
    label: '角色聊天开场审查来源与引用目录',
    scope: 'project', layer: 'L1', ownerFrom: 'work', budgetTokens: 24_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId) && input.productProductionTaskKey === 'content.chat-opening-review',
    read: async input => (await import('../character-interaction/opening-review-references')).readChatOpeningReviewReferenceContextV1(input),
  },
  {
    key: 'product-production.adventure-scene-script-inputs',
    label: '文字冒险单幕分场写作投影',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 15_100,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId)
      && /^content\.scene-script\.act-[123]\.part-[12]$/.test(input.productProductionTaskKey ?? '')
      && !!input.productArtifactKeys?.length,
    read: readTextAdventureSceneScriptInputsV1,
  },
  {
    key: 'product-production.adventure-dialogue-inputs',
    label: '文字冒险独立对白审校投影',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 12_500,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId)
      && /^content\.dialogue-pass\.act-[123]$/.test(input.productProductionTaskKey ?? '')
      && !!input.productArtifactKeys?.length,
    read: readTextAdventureDialogueInputsV1,
  },
  {
    key: 'product-production.adventure-visual-direction-inputs',
    label: '文字冒险美术定向与完整正文投影',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 52_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId)
      && input.productProductionTaskKey === 'media.requirements'
      && !!input.productArtifactKeys?.length,
    read: readTextAdventureVisualDirectionInputsV1,
  },
  {
    key: 'product-production.adventure-visual-quality-inputs',
    label: '文字冒险独立图片审查投影',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 12_500,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId)
      && /^media\.visual-quality-review\.batch-[1-9]\d*$/.test(input.productProductionTaskKey ?? '')
      && !!input.productArtifactKeys?.length,
    read: readTextAdventureVisualQualityInputsV1,
  },
  {
    key: 'product-production.adventure-quality-inputs',
    label: '文字冒险分区叙事质量审查投影',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 40_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId)
      && /^content\.adventure-quality-review(?:\.(?:structure|act-[123]))?$/.test(
        input.productProductionTaskKey ?? '',
      )
      && !!input.productArtifactKeys?.length,
    read: readTextAdventureQualityInputsV1,
  },
  {
    key: 'product-production.adventure-playtest-inputs',
    label: '文字冒险试玩总监验收证据投影',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 8_500,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId)
      && input.productProductionTaskKey === 'qa.playtest-strategy'
      && !!input.productArtifactKeys?.length,
    read: readTextAdventurePlaytestInputsV1,
  },
  {
    key: 'product-production.adventure-repair-feedback',
    label: '文字冒险上一轮质量修复反馈',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 6_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId) && !!input.productArtifactKeys?.length,
    read: readTextAdventureRepairFeedbackV1,
  },
  {
    key: 'text-open-world.source-pin',
    label: '文字开放世界冻结来源与本批读取单元',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId),
    read: readTextOpenWorldSourcePinContextV1,
  },
  {
    key: 'text-open-world.creator-edit-target',
    label: '文字开放世界 Creator Artifact 编辑目标',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    atomic: true,
    enabled: input => Number.isSafeInteger(input.productProductionId)
      && Number(input.productProductionId) > 0
      && Number.isSafeInteger(input.productBuildId)
      && Number(input.productBuildId) > 0
      && typeof input.textOpenWorldCreatorEditArtifactKey === 'string'
      && !!input.textOpenWorldCreatorEditArtifactKey
      && input.textOpenWorldCreatorEditArtifactKey === input.textOpenWorldCreatorEditArtifactKey.trim()
      && Object.prototype.hasOwnProperty.call(input, 'textOpenWorldCreatorEditEntityIdentity')
      && (input.textOpenWorldCreatorEditEntityIdentity === null
        || (typeof input.textOpenWorldCreatorEditEntityIdentity === 'string'
          && !!input.textOpenWorldCreatorEditEntityIdentity
          && input.textOpenWorldCreatorEditEntityIdentity
            === input.textOpenWorldCreatorEditEntityIdentity.trim()))
      && typeof input.textOpenWorldCreatorEditExpectedSnapshotHash === 'string'
      && /^[a-f0-9]{64}$/.test(input.textOpenWorldCreatorEditExpectedSnapshotHash),
    read: readTextOpenWorldCreatorEditTargetContextV1,
  },
  {
    key: 'text-open-world.experience-input',
    label: '文字开放世界作者授权体验设计输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldExperienceInputContextV1,
  },
  {
    key: 'text-open-world.gameplay-ruleset-input',
    label: '文字开放世界已确认体验与玩法规则输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 40_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldGameplayRulesetInputContextV1,
  },
  {
    key: 'text-open-world.presentation-profile-input',
    label: '文字开放世界界面表现与文字降级输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 40_000,
    protectedFromTrim: true,
    atomic: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldPresentationProfileInputContextV1,
  },
  {
    key: 'text-open-world.player-build-input',
    label: '文字开放世界已确认主角与玩法构筑输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 40_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldPlayerBuildInputContextV1,
  },
  {
    key: 'text-open-world.story-architecture-input',
    label: '文字开放世界全局故事架构输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldStoryArchitectureInputContextV1,
  },
  {
    key: 'text-open-world.region-skeleton-input',
    label: '文字开放世界来源与故事空间骨架输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldRegionSkeletonInputContextV1,
  },
  {
    key: 'text-open-world.mainline-input',
    label: '文字开放世界严格顺序主线生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldMainlineInputContextV1,
  },
  {
    key: 'text-open-world.significant-threads-input',
    label: '文字开放世界重要故事线生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldSignificantThreadsInputContextV1,
  },
  {
    key: 'text-open-world.region-narrative-packs-input',
    label: '文字开放世界地区叙事生态生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldRegionNarrativePacksInputContextV1,
  },
  {
    key: 'text-open-world.quest-skeletons-input',
    label: '文字开放世界任务骨架与内容需求生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldQuestSkeletonsInputContextV1,
  },
  {
    key: 'text-open-world.progression-catalogs-input',
    label: '文字开放世界成长与技能目录生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 80_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldProgressionCatalogsInputContextV1,
  },
  {
    key: 'text-open-world.encounter-catalog-input',
    label: '文字开放世界敌人与遭遇目录生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldEncounterCatalogInputContextV1,
  },
  {
    key: 'text-open-world.item-reward-catalog-input',
    label: '文字开放世界物品与奖励目录生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldItemRewardCatalogInputContextV1,
  },
  {
    key: 'text-open-world.crafting-economy-input',
    label: '文字开放世界配方与经济目录生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldCraftingEconomyInputContextV1,
  },
  {
    key: 'text-open-world.npc-runtime-input',
    label: '文字开放世界NPC运行规则目录生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldNpcRuntimeInputContextV1,
  },
  {
    key: 'text-open-world.map-interaction-input',
    label: '文字开放世界地图交互目录生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 100_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldMapInteractionInputContextV1,
  },
  {
    key: 'text-open-world.quest-finalize-input',
    label: '文字开放世界任务最终化与地区导演生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 180_000,
    protectedFromTrim: true,
    atomic: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldQuestFinalizeInputContextV1,
  },
  {
    key: 'text-open-world.scene-scripts-input',
    label: '文字开放世界场景脚本与三类交互绑定生产输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 220_000,
    protectedFromTrim: true,
    atomic: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldSceneScriptsInputContextV1,
  },
  {
    key: 'text-open-world.system-finalize-input',
    label: '文字开放世界系统配置、媒资槽与内容预算收口输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 180_000,
    protectedFromTrim: true,
    atomic: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldSystemFinalizeInputContextV1,
  },
  {
    key: 'text-open-world.balance-review-input',
    label: '文字开放世界平衡评审输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 120_000,
    protectedFromTrim: true,
    atomic: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldBalanceReviewInputContextV1,
  },
  {
    key: 'text-open-world.semantic-review-input',
    label: '文字开放世界叙事语义评审输入',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 220_000,
    protectedFromTrim: true,
    atomic: true,
    enabled: input => Number.isInteger(input.productProductionId)
      && Number.isInteger(input.productBuildId),
    read: readTextOpenWorldSemanticReviewInputContextV1,
  },
  {
    key: 'product-production.quality-feedback',
    label: '上层产品生产质量反馈',
    scope: 'project',
    layer: 'L1',
    ownerFrom: 'work',
    budgetTokens: 6000,
    enabled: input => Number.isInteger(input.productBuildId),
    read: readProductProductionQualityFeedback,
  },
  {
    key: 'product-production.repair-feedback',
    label: '当前制作任务的失败草稿与校验意见',
    scope: 'project', layer: 'L1', ownerFrom: 'work', budgetTokens: 12_000,
    enabled: input => Number.isInteger(input.productBuildId) && !!input.productProductionTaskKey,
    read: readProductProductionRepairFeedback,
  },
  {
    key: 'product-production.evolution-base',
    label: '游戏持续演化基线',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 12_000,
    protectedFromTrim: true,
    enabled: input => Number.isInteger(input.productBuildId),
    read: readProductProductionEvolutionBase,
  },
  {
    key: 'adaptation.sourceManifest',
    label: '改编来源清单',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 6000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readAdaptationSourceManifestContext,
  },
  {
    key: 'adaptation.sourceContent',
    label: '改编来源正文',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 24_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    requiresAdaptationSourceUnits: true,
    read: readAdaptationSourceContentContext,
  },
  {
    key: 'adaptation.currentBrief',
    label: '已确认改编 Brief',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 4000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readAdaptationBriefContext,
  },
  {
    key: 'adaptation.currentPlan',
    label: '已确认改编计划',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 6000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readAdaptationPlanContext,
  },
  {
    key: 'adaptation.sourceFacts',
    label: '已确认改编来源事实与因果图',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 10_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readAdaptationSourceFactsContext,
  },
  {
    key: 'adaptation.decisions',
    label: '已确认改编决策',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 8_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readAdaptationDecisionsContext,
  },
  {
    key: 'screenplay.currentScenes',
    label: '当前剧本场景',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 16_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    requiresScreenplayScenes: true,
    read: readScreenplayCurrentScenesContext,
  },
  {
    key: 'screenplay.beats',
    label: '已确认剧本 Beat Sheet',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 12_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readScreenplayBeatsContext,
  },
  {
    key: 'screenplay.sceneCards',
    label: '已确认剧本 Scene Cards',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 16_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readScreenplaySceneCardsContext,
  },
  {
    key: 'screenplay.reviewIssues',
    label: '开放剧本审查问题',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 10_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readScreenplayReviewIssuesContext,
  },
  {
    key: 'comic.visualBible',
    label: '漫画视觉圣经与视觉条目',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 12_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readComicVisualBibleContext,
  },
  {
    key: 'comic.scriptBeats', label: '已确认漫画脚本节拍', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 12_000, protectedFromTrim: true, requiresAdaptationProjectId: true, read: readComicScriptBeatsContext,
  },
  {
    key: 'comic.pagePlans', label: '已确认漫画分页与页节奏', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 14_000, protectedFromTrim: true, requiresAdaptationProjectId: true, read: readComicPagePlansContext,
  },
  {
    key: 'comic.selectedMedia', label: '漫画已选媒资证据', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 12_000, protectedFromTrim: true, requiresAdaptationProjectId: true, read: readComicSelectedMediaContext,
  },
  {
    key: 'comic.reviewIssues', label: '开放漫画审查问题', scope: 'project', layer: 'L0', ownerFrom: 'work',
    budgetTokens: 10_000, protectedFromTrim: true, requiresAdaptationProjectId: true, read: readComicReviewIssuesContext,
  },
  {
    key: 'comic.currentPages',
    label: '当前漫画页格',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 20_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    requiresComicPages: true,
    read: readComicCurrentPagesContext,
  },
  {
    key: 'motionDrama.production',
    label: '漫剧系列物料与当前分集生产状态',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: 32_000,
    protectedFromTrim: true,
    requiresAdaptationProjectId: true,
    read: readMotionDramaProductionContext,
  },
  {
    key: 'adventureRuntime',
    label: '文字冒险玩家视角',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: 8000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: readAdventureRuntimeContext,
  },
  {
    key: 'textOpenWorldEvolutionRuntime',
    label: '文字开放世界·内部状态演化玩家视角',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: 8000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: readTextOpenWorldEvolutionRuntimeContext,
  },
  {
    key: 'openWorldRuntime',
    label: '文字开放世界玩家视角',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: 8000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    resources: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_PROVIDER_PROXY_V1,
    read: readOpenWorldRuntimeContext,
  },
  {
    key: 'chatActionRevision', label: '未通过回复的受限修订来源',
    scope: 'runtime', ownerFrom: 'instance', layer: 'L0', budgetTokens: 6000,
    atomic: true, protectedFromTrim: true, requiresProductRuntimeSessionId: true,
    enabled: input => input.chatActionRevisionCurrentRunId != null, read: readChatActionRevisionContext,
  },
  {
    key: 'chatMemoryReview', label: '记忆正文与实际共同来源', atomic: true,
    scope: 'runtime', ownerFrom: 'instance', layer: 'L0', budgetTokens: 20000,
    protectedFromTrim: true, requiresProductRuntimeSessionId: true,
    enabled: input => input.chatMemoryCandidateRunId != null, read: readChatMemoryReviewContext,
  },
  {
    key: 'chatActionCandidate', label: '待审查的持久化行动候选',
    scope: 'runtime', ownerFrom: 'instance', layer: 'L0', budgetTokens: 8000,
    protectedFromTrim: true, requiresProductRuntimeSessionId: true,
    enabled: input => input.chatActionCandidateRunId != null, read: readChatActionCandidateContext,
  },
  {
    key: 'chatSituationCandidate',
    label: '待审查的持久化情境候选',
    scope: 'runtime', ownerFrom: 'instance', layer: 'L0', budgetTokens: 8000,
    protectedFromTrim: true, requiresProductRuntimeSessionId: true,
    enabled: input => input.chatSituationCandidateRunId != null,
    read: readChatSituationCandidateContext,
  },
  {
    key: 'chatSituationRuntime',
    label: '角色聊天情境协调视角',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: CHAT_COORDINATOR_SOURCE_TOKENS_V1,
    atomic: true,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: readChatSituationRuntimeContext,
  },
  {
    key: 'interactionRuntime',
    label: '角色互动单一视角',
    atomic: true,
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: CHAT_CONTEXT_SOURCE_TOKENS_V1,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    enabled: input => !!input.interactionParticipantKey?.trim(),
    read: readInteractionRuntimeContext,
  },
  {
    key: 'aiTownRuntime',
    label: '后日谈 AI 小镇居民单一视角',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: 8000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    enabled: input => !!input.interactionParticipantKey?.trim(),
    read: readAiTownRuntimeContext,
  },
  {
    key: 'aiTownDirectorRuntime',
    label: '后日谈 AI 小镇导演公开运行视角',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: 10_000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: readAiTownDirectorRuntimeContext,
  },
  {
    // ProductRuntime 只读不可变产品来源、当前事件投影，不读取可变世界草稿。
    key: 'productRuntime',
    label: '冻结运行时状态',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L0',
    budgetTokens: 8000,
    protectedFromTrim: true,
    requiresProductRuntimeSessionId: true,
    read: readProductRuntimeContext,
  },
  {
    // AGENT-1: 对话副驾只读工具使用的紧凑作品摘要，不返回整表原始数据。
    key: 'workStatus',
    label: '作品概况',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 1200,
    read: readAgentWorkStatus,
  },
  {
    // AGENT-1: 世界组与连接关系的有界目录。
    key: 'worldGroups',
    label: '世界组目录',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 1500,
    read: readAgentWorldGroups,
  },
  {
    // AGENT-1: 按当前执行世界过滤的有界大纲树。
    key: 'outlineTree',
    label: '大纲树',
    scope: 'world',
    ownerFrom: 'world',
    layer: 'L2',
    budgetTokens: 6000,
    requiresWorldGroupId: true,
    read: readAgentOutlineTree,
  },
  {
    // AGENT-1: 零网络、零 embedding 的本地包含匹配，仅返回短摘。
    key: 'searchResults',
    label: '项目内搜索结果',
    scope: 'world',
    ownerFrom: 'world',
    layer: 'L2',
    budgetTokens: 2200,
    requiresWorldGroupId: true,
    enabled: input => !!input.searchQuery?.trim(),
    read: readAgentSearchResults,
  },
  {
    key: 'workAuthoringIntent',
    label: '作者确认的作品意图与文风',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L0',
    budgetTokens: 6000,
    protectedFromTrim: true,
    resources: WORK_AUTHORING_INTENT_PROVIDER_V1,
    read: async input => readWorkAuthoringIntentV1({
      ...await resolveScope({ projectId: input.projectId, scope: input.scope }),
      worldGroupId: input.worldGroupId ?? null,
    }, input.locale),
  },
  {
    // RAG-1: 作者在可见资料库/节点中精确选择的记录字段。正文仍实时读取 Canon，
    // 稳定选择键和实际纳入证据分别由源记录元数据与节点运行快照保存。
    key: 'ragSelection',
    label: '作者选择的资料字段',
    scope: 'manual',
    layer: 'L0',
    budgetTokens: 100_000,
    enabled: input => !!input.ragEntryKeys?.length || !!input.ragAnnotationTarget,
    resources: CANON_RESOURCE_PROVIDER_V1,
    read: input => {
      if (input.ragAnnotationTarget && input.productRuntimeSessionId != null) throw new SfProjectCopyError("/source_400e4d6dbd115f15995b0251", '产品运行只能读取冻结世界，不能读取作者草稿注释')
      return readRagSelectionContext({
      locale: input.locale,
      projectId: input.projectId,
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      entryKeys: input.ragEntryKeys,
      originalEvidence: input.ragReadMode === 'original-evidence-v1',
      annotationTarget: input.ragAnnotationTarget,
      inputBudgetTokens: input.inputBudgetTokens,
      trace: input.ragSelectionTrace,
      })
    },
  },
  {
    key: 'manualText',
    fullCapture: { version: 'registered-host-full-v2', sourceVersion: 'manualText-full-v2' },
    label: '用户指定内容',
    scope: 'manual',
    layer: 'L0',
    // B21a/B20b: 该来源不再携带固定 100k 应用额度。它按本次任务的请求预算
    // （调用方的 inputBudgetTokens/模型已证实容量）参与装配，仍受请求级准入
    // 与总窗口约束；固定额度不得成为永久原文上限。
    budgetTokens: null,
    read: async input => input.manualSourceText || '',
  },
  {
    key: 'longformDraftPredecessors',
    label: '本轮长篇初稿的章纲与前一章',
    scope: 'manual',
    layer: 'L0',
    budgetTokens: null,
    protectedFromTrim: true,
    enabled: input => input.sourceKeys?.includes('longformDraftPredecessors') === true && Boolean(input.longformDraftPredecessors),
    read: async input => input.longformDraftPredecessors ?? '',
  },
  {
    key: 'documentImportCodexCategories',
    label: '文档导入已登记词条类别目录',
    scope: 'world',
    ownerFrom: 'world',
    layer: 'L0',
    budgetTokens: 8_000,
    protectedFromTrim: true,
    requiresWorldGroupId: true,
    enabled: input => Number.isSafeInteger(input.documentImportSessionId),
    read: async input => {
      const { readImportSessionAuthorityV1 } = await import('../../stores/import-session')
      const { loadCodexImportCategoryOptions } = await import('../import/codex-classification')
      const session = await readImportSessionAuthorityV1(input.documentImportSessionId!, input.projectId)
      const original = session.targetScope
      if (session.importTarget !== 'project' || session.status === 'cancelled' || session.status === 'done' ||
        input.scope?.projectId !== original.projectId || input.scope?.worldId !== original.worldId ||
        input.scope?.workId !== original.workId || (input.worldGroupId ?? null) !== (session.targetWorldGroupId ?? null))
        throw new SfProjectCopyError("/source_6b3287e6611986aa4356d851", '词条类别目录不属于原导入目标。')
      const categories = await loadCodexImportCategoryOptions(original, { initialize: false, locale: input.locale })
      await readImportSessionAuthorityV1(input.documentImportSessionId!, input.projectId, session)
      // No local ID, existing Codex entries or other Work material enters the prompt.
      return JSON.stringify(categories.map(({ ref, label, domain, fields }) => ({ ref, label, domain, fields })))
    },
  },
  {
    key: 'codexExtractionProgressV2',
    label: '同一提取Run已验证草稿进度（非Canon）',
    scope: 'project', ownerFrom: 'work', layer: 'L0', budgetTokens: 8_000,
    protectedFromTrim: true, requiresWorldGroupId: true,
    fullCapture: { version: 'registered-host-full-v2', sourceVersion: 'codexExtractionProgressV2-full-v2' },
    enabled: input => input.codexExtractionProgressV2 !== undefined,
    read: readRegisteredCodexProgressV2,
  },
  {
    key: 'codexExtractionBaseline',
    fullCapture: { version: 'registered-host-full-v2', sourceVersion: 'codexExtractionBaseline-full-v2' },
    label: 'Codex 目标分类与既有词条闭集',
    scope: 'world',
    layer: 'L0',
    budgetTokens: 8_000,
    protectedFromTrim: true,
    ownerFrom: 'world',
    requiresWorldGroupId: true,
    enabled: input => Number.isInteger(input.codexCategoryId),
    read: input => readCodexExtractionBaselineContextV1({
      scope: input.scope!,
      categoryId: input.codexCategoryId!,
      worldGroupId: input.worldGroupId ?? null,
      locale: input.locale,
    }),
  },
  {
    key: 'historyAgentBaseline',
    worldAuthoring: 'history-analysis-v1',
    label: '历史 Agent 正式输入基线',
    scope: 'world',
    layer: 'L0',
    budgetTokens: 12_000,
    protectedFromTrim: true,
    ownerFrom: 'world',
    requiresWorldGroupId: true,
    enabled: input => (
      (input.historyAgentMode === 'consult' || input.historyAgentMode === 'storm')
      && (input.historyAgentTargetKind === 'event' || input.historyAgentTargetKind === 'keyword')
      && Number.isInteger(input.historyAgentTargetId)
    ),
    read: input => readHistoryAgentBaselineContextV1({
      scope: input.worldHistoryScope ?? input.scope!,
      worldGroupId: input.worldGroupId ?? null,
      mode: input.historyAgentMode!,
      targetKind: input.historyAgentTargetKind!,
      targetId: input.historyAgentTargetId!,
      locale: input.locale,
    }),
  },
  {
    key: 'referenceAnalysisPrivateChunk',
    label: '已确认的本机参考分析原文块',
    scope: 'project',
    layer: 'L0',
    ownerFrom: 'work',
    budgetTokens: null,
    protectedFromTrim: true,
    enabled: input => Number.isSafeInteger(input.referenceAnalysisRunId)
      && Number.isSafeInteger(input.referenceAnalysisChunkIndex),
    read: async input => {
      const { readReferenceChunkAuthorityV1 } = await import('../reference-analysis/lifecycle')
      const { run, chunk } = await readReferenceChunkAuthorityV1(input.scope!, input.referenceAnalysisRunId!, input.referenceAnalysisChunkIndex!)
      if (run.status !== 'analyzing') throw new SfProjectCopyError("/source_9f893a4bbe149724dde143f1", '参考分析来源未确认或已失效。')
      return chunk.text
    },
  },
  {
    key: 'referenceDerivedBaseline',
    atomic: true,
    label: '参考分析派生 Agent 正式输入基线',
    scope: 'project',
    layer: 'L0',
    budgetTokens: null,
    protectedFromTrim: true,
    ownerFrom: 'work',
    enabled: input => (
      (input.referenceDerivedMode === 'summary' || input.referenceDerivedMode === 'characters')
      && Number.isInteger(input.referenceAnalysisRunId)
    ),
    read: async input => {
      const loading = import('../reference-analysis/derived-agent-baseline')
      const { readReferenceDerivedBaselineContextV1 } = await (Dexie.currentTransaction ? Dexie.waitFor(loading) : loading)
      return readReferenceDerivedBaselineContextV1({
        locale: input.locale,
        scope: input.scope!,
        mode: input.referenceDerivedMode!,
        runId: input.referenceAnalysisRunId!,
      })
    },
  },
  {
    key: 'styleLearningBaseline',
    label: '文风学习正式输入基线',
    scope: 'project',
    layer: 'L0',
    budgetTokens: 28_000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    enabled: input => Array.isArray(input.styleLearningChapterIds),
    read: input => readStyleLearningBaselineContextV1({
      scope: input.scope!,
      chapterIds: input.styleLearningChapterIds!,
      locale: input.locale,
    }),
  },
  {
    key: 'priorOutlineCandidate',
    label: '同批次上一卷章纲候选',
    scope: 'runtime',
    ownerFrom: 'instance',
    layer: 'L1',
    budgetTokens: 2400,
    protectedFromTrim: true,
    enabled: input => !!input.priorOutlineCandidateText?.trim(),
    read: async input => input.priorOutlineCandidateText || '',
  },
  {
    key: 'chapterContent',
    label: '章节正文',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L0',
    budgetTokens: 100_000,
    requiresChapterId: true,
    read: async input => {
      const chapter = await db.chapters.get(input.chapterId!)
      if (!chapter || !input.scope || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) return ''
      return htmlToPlainText(chapter.content || '')
    },
  },
  {
    key: 'cultivationProgressExtractionBaseline',
    label: '修炼进度角色、体系 DAG 与既有事件闭集',
    scope: 'chapter',
    layer: 'L0',
    budgetTokens: 30_000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    requiresChapterId: true,
    requiresWorldGroupId: true,
    read: input => readCultivationProgressExtractionBaselineContextV1({
      locale: input.locale,
      scope: input.scope!,
      chapterId: input.chapterId!,
      worldGroupId: input.worldGroupId ?? null,
    }),
  },
  {
    key: 'contextMemo',
    label: '上下文快照',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L3',
    budgetTokens: 1500,
    read: async input => getContextMemo(input.projectId, input.locale),
  },
  {
    key: 'chapterOutline',
    label: '当前章节大纲',
    scope: 'node',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 800,
    protectedFromTrim: true,
    requiresOutlineNodeId: true,
    read: input => readChapterOutline(input.projectId, input.outlineNodeId, input.chapterId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'adjacentChapterOutlines',
    label: '相邻章纲',
    scope: 'node',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1000,
    protectedFromTrim: true,
    requiresOutlineNodeId: true,
    read: input => readAdjacentChapterOutlines(input.projectId, input.outlineNodeId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'existingVolumeOutlines',
    label: '已有卷大纲',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 2400,
    read: input => readExistingVolumeOutlines(input.projectId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'outlineSummaries',
    label: '大纲标题与摘要（分析）',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 6_000,
    requiresWorldGroupId: true,
    read: input => readOutlineSummariesForAnalysis(input.projectId, input.worldGroupId ?? null, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'writtenChapters',
    label: '已写章节正文（分析摘录）',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 8_000,
    requiresWorldGroupId: true,
    read: input => readWrittenChaptersForAnalysis(input.projectId, input.worldGroupId ?? null, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'writtenChapterProgress',
    label: '本卷已写正文进度',
    scope: 'node',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 3000,
    protectedFromTrim: true,
    requiresOutlineNodeId: true,
    read: input => readWrittenChapterProgress(input.projectId, input.outlineNodeId, input.worldGroupId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'currentFacts',
    label: '当前有效事实(事实账本投影)',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 2000,
    requiresChapterId: true,
    read: input => readCurrentFacts(input.projectId, input.chapterId, input.worldGroupId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'canonAssertions',
    label: '世界宪法(已确认设定断言)',
    scope: 'world',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 8_000,
    protectedFromTrim: true,
    requiresWorldGroupId: true,
    read: async input => {
      const t = registeredContextTranslator(input.locale ?? 'zh-CN')
      if (input.productRuntimeSessionId != null) throw new Error(t('canonRuntimeForbidden'))
      const facts = await readCanonAssertions(input.projectId, input.worldGroupId, input.scope)
      const narrative = await readNarrativeCanonContextV1({ scope: input.scope!, worldGroupId: input.worldGroupId, translate: t })
      if (!input.captureConsistencyAuditSource) {
        return [formatCanonAssertionsContext(facts, t), narrative].filter(Boolean).join('\n\n')
      }
      const { heading, rows } = canonAssertionContextRows(facts, t)
      const checked = await Promise.all(rows.map(async ({ fact, text }) => ({
        id: fact.id, text, current: await validateSettingAssertionSource(fact, input.scope) === 'current',
      })))
      const current = checked.filter(row => row.current)
      if (!current.length) return narrative
      const rendered = renderConsistencyAuditRows('canon', heading, current)
      const content = [rendered.content, narrative].filter(Boolean).join('\n\n')
      input.captureConsistencyAuditSource({ key: 'canonAssertions', content, rows: rendered.rows })
      return content
    },
  },
  {
    key: 'constitutionScanSources',
    label: '世界宪法扫描来源闭集',
    scope: 'project',
    layer: 'L0',
    budgetTokens: 30_000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    read: input => readSettingAssertionScanContext(input.scope!, input.locale),
  },
  {
    key: 'characterKnowledge',
    label: '角色认知边界(认知账本投影)',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1600,
    protectedFromTrim: true,
    requiresChapterId: true,
    acceptsOutlineNodeAsChapterBoundary: true,
    read: async input => formatCharacterKnowledgeContext(await readProjectCharacterKnowledge(
      input.projectId,
      input.chapterId,
      input.worldGroupId,
      input.characterId,
      input.outlineNodeId,
      input.scope,
    ), registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'retrievedPassages',
    label: '相关前文召回(NS-5 混合检索)',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 2500,
    requiresChapterId: true,
    read: input => readRetrievedPassages(input.projectId, input.chapterId, input.outlineNodeId, input.worldGroupId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'consistencyReport',
    label: '一致性报告',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1800,
    protectedFromTrim: true,
    requiresChapterId: true,
    acceptsOutlineNodeAsChapterBoundary: true,
    read: input => readConsistencyReport(input.projectId, input.chapterId, input.scope, input.locale),
  },
  {
    // MEMORY-9: authoritative rows are read exactly; local keyword evidence is
    // supplementary. Embeddings are deliberately disabled in this product.
    key: 'consistencyDossier',
    label: '长期一致性档案',
    scope: 'chapter',
    layer: 'L1',
    budgetTokens: 6_000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    requiresChapterId: true,
    read: async input => {
      const locale = input.locale ?? 'zh-CN', t = registeredContextTranslator(locale)
      let presentation: DossierPresentationV1 | undefined
      const dossier = await buildLongTermConsistencyDossierV1({
        scope: input.scope!,
        boundaryChapterId: input.chapterId!,
        perspectiveCharacterId: input.characterId,
        query: input.stateReferenceText,
        maxTokens: 5_500,
        translate: t,
        capturePresentation: value => { presentation = value },
      })
      return formatLongTermConsistencyDossierV1(dossier, { locale, translate: t, presentation })
    },
  },
  {
    key: 'detailedOutline',
    label: '本章细纲(场景拆解)',
    scope: 'node',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1500,
    requiresOutlineNodeId: true,
    read: input => readDetailedOutline(input.projectId, input.outlineNodeId, input.chapterId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'previousChapterEnding',
    label: '全局直接前驱原文尾部',
    scope: 'manual',
    layer: 'L1',
    budgetTokens: 1800,
    protectedFromTrim: true,
    acceptsDetachedContinuitySnapshot: true,
    enabled: input => !!(input.continuitySnapshot?.previousTailText || input.previousChapterEnding),
    read: async input => input.continuitySnapshot?.previousTailText
      || (input.previousChapterEnding ? `${registeredContextTranslator(input.locale ?? 'zh-CN')('previousEndingHeading')}\n${input.previousChapterEnding}` : ''),
  },
  {
    key: 'chapterContinuityHandoff',
    label: '全局直接前驱连续性交接',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1600,
    protectedFromTrim: true,
    requiresChapterId: true,
    acceptsDetachedContinuitySnapshot: true,
    read: async input => input.continuitySnapshot?.handoffText || '',
  },
  {
    key: 'previousPlanReconciliation',
    label: '前章计划正文对账',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1400,
    protectedFromTrim: true,
    requiresChapterId: true,
    acceptsDetachedContinuitySnapshot: true,
    read: async input => input.continuitySnapshot?.planReconciliationText || '',
  },
  {
    key: 'recentChapterSummaries',
    label: '当前世界最近已验证摘要',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 2200,
    requiresChapterId: true,
    acceptsDetachedContinuitySnapshot: true,
    read: async input => input.continuitySnapshot?.recentSummariesText || '',
  },
  {
    key: 'worldviewFieldBaselineV2', label: '单字段完整世界基线 V2', scope: 'world', ownerFrom: 'world',
    layer: 'L0', budgetTokens: null, protectedFromTrim: true, atomic: true, requiresWorldGroupId: true,
    explicitSelectionOnly: true,
    fullCapture: { version: 'registered-host-full-v2', sourceVersion: 'worldview-field-baseline-full-v2' },
    read: async input => {
      if (!worldviewFullSnapshotReaderV2 || !worldviewFullFieldsV2) await preloadWorldviewFullReadersV2()
      const { serialized: _serialized, ...body } = await worldviewFullSnapshotReaderV2!(input.projectId, input.worldGroupId ?? null, input.scope!)
      return JSON.stringify(body)
    },
  },
  {
    key: 'worldviewFieldContextV2', label: '单字段正式约束完整来源 V2', scope: 'project', ownerFrom: 'work',
    layer: 'L0', budgetTokens: null, protectedFromTrim: true, atomic: true, requiresWorldGroupId: true,
    explicitSelectionOnly: true,
    fullCapture: { version: 'registered-host-full-v2', sourceVersion: 'worldview-field-constraints-full-v2' },
    read: readWorldviewFieldFullConstraintsV2,
  },
  {
    key: 'worldview',
    worldAuthoring: 'history-analysis-v1',
    label: '世界观',
    scope: 'world',
    layer: 'L2',
    budgetTokens: 8000, // 放宽:容下完整世界观设定,超大才软截断(并配合总窗口软裁)
    requiresWorldGroupId: true,
    ownerFrom: 'world',
    read: async input => {
      const locale = input.locale ?? 'zh-CN'
      const worldview = await readWorldview(input.projectId, input.worldGroupId, input.worldHistoryScope ?? input.scope)
      return input.worldviewProjection === 'geography-concept-map'
        ? formatConceptMapWorldview(worldview, locale)
        : formatWorldviewBlock(worldview, registeredContextTranslator(locale))
    },
  },
  {
    key: 'geography',
    label: '地理环境',
    scope: 'world',
    layer: 'L2',
    budgetTokens: 3_000,
    requiresWorldGroupId: true,
    ownerFrom: 'world',
    read: input => readGeographyContext(input.projectId, input.worldGroupId, input.scope, input.locale),
  },
  {
    key: 'storyCore',
    label: '故事核心',
    scope: 'project',
    layer: 'L1',
    budgetTokens: 4000, // 放宽:容下完整故事核心(主线/复线)
    ownerFrom: 'work',
    read: async input => {
      const t = registeredContextTranslator(input.locale ?? 'zh-CN')
      return formatStoryCoreBlock((await readOwnedRows<any>(input.scope!, 'storyCores', { owner: 'work' }))[0] ?? null, t)
    },
  },
  {
    key: 'activeNarrativeBlueprint',
    label: '当前选定叙事蓝图',
    scope: 'project',
    layer: 'L1',
    budgetTokens: 5000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    read: readActiveNarrativeBlueprint,
  },
  {
    key: 'characterDrivenPlan',
    label: '角色驱动方案',
    scope: 'project',
    layer: 'L1',
    budgetTokens: 5000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    read: input => readActiveCharacterDrivenPlanContext(
      input.projectId,
      input.scope,
      input.characterDrivenPlanId,
      input.locale,
    ),
  },
  {
    key: 'powerSystem',
    label: '力量规则与修炼路径',
    scope: 'world',
    ownerFrom: 'world',
    layer: 'L2',
    budgetTokens: 4000, // 放宽:容下完整力量体系(描述/等级/规则)
    requiresWorldGroupId: true,
    read: async input => {
      const t = registeredContextTranslator(input.locale ?? 'zh-CN')
      const [foundation, cultivation] = await Promise.all([
        readPowerSystem(input.projectId, input.worldGroupId, input.scope)
          .then(rows => rows.map(row => formatPowerSystemBlock(row, t)).filter(Boolean).join('\n\n')),
        buildCultivationContext(input.projectId, input.worldGroupId, input.scope, t),
      ])
      return [foundation, cultivation].filter(Boolean).join('\n')
    },
  },
  {
    key: 'codex',
    label: '设定词条',
    scope: 'world',
    ownerFrom: 'world',
    layer: 'L2',
    budgetTokens: 6000, // 放宽:容下更多设定词条
    requiresWorldGroupId: true,
    read: input => buildCodexContext(input.projectId, input.worldGroupId, { locale: input.locale }, input.scope),
  },
  {
    key: 'characters',
    label: '角色档案',
    scope: 'world',
    layer: 'L2',
    budgetTokens: 8000, // 放宽:容下完整角色档案(核心角色不再被砍残)
    requiresWorldGroupId: true,
    ownerFrom: 'world',
    read: async input => buildCharacterContext(await readCharacters(input.projectId, input.worldGroupId, input.scope), input.locale),
  },
  {
    key: 'targetCharacter',
    label: '本次目标角色完整设定',
    scope: 'world',
    layer: 'L0',
    budgetTokens: 8_000,
    protectedFromTrim: true,
    requiresWorldGroupId: true,
    ownerFrom: 'world',
    enabled: input => input.characterId != null,
    read: readTargetCharacter,
  },
  {
    key: 'creativeRules',
    label: '创作规则',
    scope: 'project',
    layer: 'L1',
    budgetTokens: 1000,
    ownerFrom: 'work',
    read: async input => buildCreativeRulesContext((await readOwnedRows<any>(input.scope!, 'creativeRules', { owner: 'work' }))[0] ?? null, input.locale),
  },
  {
    key: 'worldRules',
    label: '真实与幻想规则',
    scope: 'world',
    ownerFrom: 'world',
    layer: 'L1',
    budgetTokens: 1200,
    requiresWorldGroupId: true,
    read: input => {
      const t = registeredContextTranslator(input.locale ?? 'zh-CN')
      return buildWorldRulesContext(input.projectId, input.worldGroupId, input.scope, t)
    },
  },
  {
    key: 'historical',
    label: '历史时间线',
    scope: 'world',
    ownerFrom: 'world',
    layer: 'L2',
    budgetTokens: 1800,
    requiresWorldGroupId: true,
    read: input => buildHistoricalContext(input.projectId, input.worldGroupId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'locations',
    label: '重要地点',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 1200,
    read: input => buildLocationContext(input.projectId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'foreshadows',
    label: '伏笔状态',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 1200,
    read: input => readForeshadows(input.projectId, input.chapterId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'foreshadowSuggestionBaseline',
    label: '伏笔建议正式基线',
    scope: 'project',
    layer: 'L0',
    budgetTokens: 8_000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    read: input => readForeshadowSuggestionBaselineContextV1({
      locale: input.locale,
      scope: input.scope!,
      worldGroupId: input.worldGroupId,
    }),
  },
  {
    key: 'storyArcs',
    label: '故事线',
    scope: 'project',
    layer: 'L2',
    budgetTokens: 1500,
    ownerFrom: 'work',
    read: input => readStoryArcs(input.projectId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'storylineProgress',
    label: '作者确认的故事线进度与交汇',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1400,
    protectedFromTrim: true,
    read: input => readStorylineProgressContext(input.projectId, input.chapterId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'cultivationProgress',
    label: '作者确认的正文修炼进度',
    scope: 'world',
    layer: 'L1',
    budgetTokens: 1000,
    protectedFromTrim: true,
    ownerFrom: 'work',
    requiresWorldGroupId: true,
    read: input => readCultivationProgressContext(
      input.projectId,
      input.worldGroupId,
      input.chapterId,
      input.outlineNodeId,
      input.scope,
      registeredContextTranslator(input.locale ?? 'zh-CN'),
    ),
  },
  {
    key: 'emotionBeats',
    label: '情感节拍',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1000,
    requiresChapterId: true,
    read: input => readEmotionBeats(input.projectId, input.chapterId, input.scope, input.locale),
  },
  {
    key: 'stateCards',
    label: '状态卡',
    scope: 'project',
    layer: 'L2',
    budgetTokens: 1800,
    ownerFrom: 'work',
    read: input => readStateCards(input.projectId, input.stateReferenceText, input.extraStateIds, input.scope, input.locale),
  },
  {
    key: 'itemLedger',
    label: '物品流水',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 2400,
    read: readItemLedger,
  },
  {
    key: 'heldItems',
    label: '当前已持有物品',
    scope: 'chapter',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1000,
    protectedFromTrim: true,
    requiresChapterId: true,
    acceptsOutlineNodeAsChapterBoundary: true,
    read: input => readHeldItems(
      input.projectId,
      input.chapterId,
      input.worldGroupId,
      input.characterId,
      input.outlineNodeId,
      input.scope,
      input.locale,
    ),
  },
  {
    key: 'storyTimeline',
    label: '故事年表',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 2600,
    read: input => readStoryTimeline(input.projectId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'storyTimelineTarget',
    label: '目标故事年表事件',
    scope: 'project',
    layer: 'L1',
    budgetTokens: 600,
    protectedFromTrim: true,
    ownerFrom: 'work',
    enabled: input => Number.isInteger(input.storyTimelineEventId) && (input.storyTimelineEventId ?? 0) > 0,
    read: input => readStoryTimelineTarget(input.projectId, input.storyTimelineEventId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'characterRelations',
    label: '角色关系',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 2200,
    read: input => readCharacterRelations(input.projectId, input.worldGroupId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    key: 'references',
    atomic: true,
    label: '引用手法',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L3',
    budgetTokens: null,
    enabled: input => !!input.citedReferenceIds?.length,
    read: input => buildRefAnalysisContext(input.citedReferenceIds ?? [], input.locale),
  },
  {
    // FB-5 自适应文风学习:作者文风画像(enabled=true 才注入)。
    key: 'userStyleProfile',
    label: '我的文风',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L2',
    budgetTokens: 1800,
    read: input => readUserStyleProfile(input.projectId, input.scope, input.locale),
  },
  {
    // CM-1:只读取作者本次明确勾选的短灵感和同模式最近确认版本。
    key: 'inspirationWorkspace',
    label: '增量灵感工作区',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L0',
    budgetTokens: 11_000,
    enabled: input => !!input.inspirationFragmentIds?.length,
    read: input => readInspirationWorkspaceContext(
      input.projectId,
      input.inspirationFragmentIds,
      input.inspirationMode,
      input.scope,
      input.inspirationDirectionIndex,
      input.locale,
    ),
  },
  {
    // C2 反向哺喂：某角色在剧情里已确认的事实（需 subjectCharacterName）。
    key: 'characterFacts',
    label: '该角色的剧情事实',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 1500,
    enabled: input => !!input.subjectCharacterName?.trim(),
    read: input => readCharacterFacts(input.projectId, input.subjectCharacterName, input.worldGroupId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
  {
    // C2 反向哺喂：某角色在正文里的真实表现（需 subjectCharacterName）。
    key: 'characterPassages',
    label: '该角色的正文表现',
    scope: 'project',
    ownerFrom: 'work',
    layer: 'L1',
    budgetTokens: 2500,
    enabled: input => !!input.subjectCharacterName?.trim(),
    read: input => readCharacterPassages(input.projectId, input.subjectCharacterName, input.worldGroupId, input.scope, registeredContextTranslator(input.locale ?? 'zh-CN')),
  },
]

export const CONTEXT_SOURCE_BY_KEY: ReadonlyMap<string, ContextSource> = new Map(
  CONTEXT_SOURCES.map(source => [source.key, source] as const),
)
import {canonicalStringify, hashCanonicalValue} from '../agent/run/hash'

/** Host selector is untrusted. This registered reader alone resolves exact
 * same-Run draft predecessors, including their original range and response. */
async function readRegisteredCodexProgressV2(input: import('./types').AssembleContextInput): Promise<string> {
  const selector = input.codexExtractionProgressV2 && structuredClone(input.codexExtractionProgressV2)
  const scope = input.scope && { ...input.scope }
  if (!scope || !selector || Object.keys(selector).sort().join('|') !== ['runId','rootHash','verifiedResultHashes'].sort().join('|')
    || !Array.isArray(selector.verifiedResultHashes) || !Number.isSafeInteger(selector.runId) || selector.runId < 1
    || !/^[a-f0-9]{64}$/.test(selector.rootHash) || !selector.verifiedResultHashes.length
    || new Set(selector.verifiedResultHashes).size !== selector.verifiedResultHashes.length
    || selector.verifiedResultHashes.some(hash => !/^[a-f0-9]{64}$/.test(hash))) throw new SfProjectCopyError("/source_32adc78555dd966935596b6f", '提取草稿来源定位无效。')
  // Dynamic imports resolve already initialized primitives, never the product
  // runtime. This avoids a registry -> runtime -> registry initialization cycle.
  const { readAgentRunV1 } = await import('../agent/run/event-store')
  const { readAgentRunArtifactExactV1 } = await import('../memory/artifact-store')
  const { parseCodexEntriesStrictV2 } = await import('../ai/adapters/structured-extract-adapter')
  const { readCodexExtractionBaselineV1 } = await import('../codex/extraction')
  const { sha256Text } = await import('../ai/chapter-memory/text-normalization')
  const { assertCodexProductionPolicyV1, readSentCodexProgressNamesV1 } = await import('../agent/run/codex-extraction-v2-source-units')
  const snapshot = await readAgentRunV1(scope, selector.runId)
  if (snapshot.run.workId !== scope.workId || snapshot.run.productRuntimeSessionId != null
    || snapshot.contract.version !== 3 || snapshot.contract.budget.allocation?.mode !== 'adaptive-plan'
    || !snapshot.contract.executionBindings.some(binding => binding.skillId === 'world-origin.codex-extract.v2'
      && binding.taskRequest?.planHash === snapshot.contract.budget.allocation?.planHash)
    || ['cancelled','failed','completed'].includes(snapshot.projection.state)) throw new SfProjectCopyError("/source_d35c51106dd8e7e8b8c74814", '提取草稿不属于当前真实Work或准确执行profile。')
  const skillBinding = snapshot.contract.executionBindings.find(binding => binding.skillId === 'world-origin.codex-extract.v2')!
  const frozenSkill = JSON.parse(skillBinding.skillDefinitionJson) as Record<string, unknown>
  if (!Array.isArray(frozenSkill.optionalContextSourceKeys) || !frozenSkill.optionalContextSourceKeys.includes('codexExtractionProgressV2')) throw new SfProjectCopyError("/source_b75c4fbbc87c6a34d0ba9e7b", '冻结Skill没有声明该可选草稿来源。')
  const read = async (artifactKind: import('../types/memory-engineering').ExactRunArtifactKindV1, hash: string) => {
    const event = snapshot.events.find(event => event.type === 'evidence.artifact.recorded'
      && event.payload.artifactKind === artifactKind && event.payload.contentHash === hash)
    if (!event || event.type !== 'evidence.artifact.recorded') throw new SfProjectCopyError("/source_496ecb8f4498486c5bff8507", '草稿引用未在同一Run提交。')
    const text = await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind, contentHash: hash })
    if (await sha256Text(text) !== hash || new TextEncoder().encode(text).byteLength !== event.payload.byteLength) throw new SfProjectCopyError("/source_713b2696602b493301a0390d", '草稿准确工件已变化。')
    return { body: JSON.parse(text) as Record<string, unknown>, event }
  }
  const root = (await read('source-snapshot', selector.rootHash)).body
  if (root.version !== 'codex-extraction-root-v2' || root.portable !== false || root.lengthPlan !== null
    || canonicalStringify(root.scope) !== canonicalStringify(scope) || root.worldGroupId !== (input.worldGroupId ?? null)
    || root.categoryId !== input.codexCategoryId) throw new SfProjectCopyError("/source_2e7c70a0ecbd07635650c965", '提取草稿root/分类/世界目标不匹配。')
  const planHash = snapshot.contract.budget.allocation!.planHash
  const plan = (await read('tool-result', planHash)).body
  if (plan.version !== 'codex-extraction-plan-v2' || plan.rootHash !== selector.rootHash
    || !Array.isArray(plan.frames) || !Array.isArray(plan.predecessorResultHashes)) throw new SfProjectCopyError("/source_b08561ac8b7484ff53c4d4c0", '当前计划不接纳该草稿root。')
  const source = (await read('source-snapshot', String(root.sourceCaptureHash))).body
  if (source.sourceKey !== 'manualText' || typeof source.rawText !== 'string'
    || canonicalStringify(source.scope) !== canonicalStringify(scope)) throw new SfProjectCopyError("/source_4c18da82e96a0943ed96d7f3", '缺少原作品的准确来源。')
  const baseline = await readCodexExtractionBaselineV1({ scope, categoryId: input.codexCategoryId!, worldGroupId: input.worldGroupId ?? null })
  if (await hashCanonicalValue(baseline) !== root.baselineStateHash) throw new SfProjectCopyError("/source_62cd8e2fbc2b9cf4c6fc10a3", '登记分类或既有词条已变化，草稿进度不能继续读取。')
  if (root.productionPolicy) assertCodexProductionPolicyV1(root.productionPolicy as import('../agent/run/codex-extraction-v2-source-units').CodexProductionPolicyV1, source.rawText)
  const previous = new Map<string, readonly import('../ai/adapters/structured-extract-adapter').ExtractedCodexEntry[]>()
  const names: string[] = [], results: Array<Record<string, unknown>> = []
  let previousSequence = 0
  for (const hash of selector.verifiedResultHashes) {
    const { body: result, event } = await read('tool-result', hash)
    if (event.sequence <= previousSequence || result.version !== 'codex-extraction-verified-result-v2'
      || result.runId !== selector.runId || result.rootHash !== selector.rootHash
      || result.generation !== event.generation || result.contractHash !== event.contractHash
      || (result.planHash !== planHash && !plan.predecessorResultHashes.includes(hash))
      || typeof result.frameHash !== 'string' || !Array.isArray(result.entries)
      || !result.responseRef || typeof result.responseRef !== 'object') throw new SfProjectCopyError("/source_647fbc0e4368ed5f28ab36f6", '草稿结果的顺序、代际、合同或前缀不一致。')
    const frame = (await read('rendered-request', result.frameHash)).body
    if (frame.version !== 'codex-extraction-frame-v2' || frame.rootHash !== selector.rootHash
      || !Number.isSafeInteger(frame.startChar) || !Number.isSafeInteger(frame.endChar)
      || Number(frame.startChar) < 0 || Number(frame.endChar) > source.rawText.length || Number(frame.endChar) <= Number(frame.startChar)) throw new SfProjectCopyError("/source_8d968daa1a058e8f8f782107", '草稿原始来源范围无效。')
    const actualSource = source.rawText.slice(Number(frame.startChar), Number(frame.endChar))
    if (await hashCanonicalValue(actualSource) !== frame.sourceRangeHash) throw new SfProjectCopyError("/source_85e397c7853ce43790aca870", '草稿实际发送原文范围已变化。')
    const responseRef = result.responseRef as Record<string, unknown>
    if (responseRef.artifactKind !== 'raw-response' || typeof responseRef.contentHash !== 'string') throw new SfProjectCopyError("/source_0966b0e41ff22ea4578c65b7", '草稿缺少准确原答引用。')
    const raw = (await read('raw-response', responseRef.contentHash)).body
    if (raw.version !== 'codex-extraction-response-v2' || raw.runId !== selector.runId || raw.rootHash !== selector.rootHash
      || raw.frameHash !== result.frameHash || raw.callId !== result.callId || raw.generation !== result.generation
      || raw.contractHash !== result.contractHash
      || !snapshot.events.some(event => event.type === 'model.requested' && event.payload.bindingHash === result.callId
        && event.generation === result.generation && event.contractHash === result.contractHash)
      || !raw.response || typeof raw.response !== 'object') throw new SfProjectCopyError("/source_22e1c27424c099d2e094d885", '草稿与原答身份不一致。')
    const response = raw.response as Record<string, unknown>
    if (response.completion !== 'complete' || typeof response.text !== 'string' || await sha256Text(response.text) !== raw.rawTextHash) throw new SfProjectCopyError("/source_21cfa0aeba2da1c38db0d65e", '草稿原答并未可靠完成。')
    const verifiedProgressNames = root.productionPolicy ? await readSentCodexProgressNamesV1({
      runId: selector.runId, rootHash: selector.rootHash, scope, sourceText: source.rawText,
      frame: frame as unknown as Parameters<typeof readSentCodexProgressNamesV1>[0]['frame'], previous,
      read: async (kind, hash) => (await read(kind, hash)).body,
    }) : undefined
    const entries = parseCodexEntriesStrictV2(response.text, baseline.category.fields,
      { operation: 'extract', sourceText: actualSource, supplementTags: root.supplementTags === true,
        ...(verifiedProgressNames ? { verifiedProgressNames } : {}) })
    if (canonicalStringify(entries) !== canonicalStringify(result.entries)) throw new SfProjectCopyError("/source_a7fd3fe207cd706cf2e93a45", '草稿不是准确原答的已验证结果。')
    previous.set(hash, entries)
    names.push(...entries.map(entry => entry.name))
    results.push({ contentHash: hash, sequence: event.sequence, generation: event.generation, contractHash: event.contractHash,
      frameHash: result.frameHash, callId: result.callId, responseRef: result.responseRef,
      startChar: frame.startChar, endChar: frame.endChar, sourceRangeHash: frame.sourceRangeHash,
      ...(root.productionPolicy ? { entries } : {}) })
    previousSequence = event.sequence
  }
  const current = await readAgentRunV1(scope, selector.runId)
  if (current.projection.lastSequence !== snapshot.projection.lastSequence || current.projection.contractHash !== snapshot.projection.contractHash) throw new SfProjectCopyError("/source_a65d122ebaefe62513912f67", '读取草稿期间Run已变化。')
  return canonicalStringify({ version: 'codex-extraction-progress-context-v2', scope, runId: selector.runId,
    generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash, rootHash: selector.rootHash,
    results, names, authority: 'draft-not-canon' })
}

/** Exact product recipe. Full rows are read through registered ownership; only
 * confirmed Canon assertions enter. No L2/8000, .slice or formatted summary.
 * Current worldview is delivered once by baseline, not repeated in this recipe. */
async function readWorldviewFieldFullConstraintsV2(input: AssembleContextInput): Promise<string> {
  if (!input.scope) throw new SfProjectCopyError("/source_a0f0bb457500256b3f8cd5b2", '完整世界约束需要真实作品作用域。')
  const scope = input.scope, worldGroupId = input.worldGroupId ?? null
  if (!worldviewFullFieldsV2 || !worldviewFullSnapshotReaderV2) await preloadWorldviewFullReadersV2()
  const { FIELD_BY_TARGET, WORLDVIEW_GENERATABLE_FIELD_SPECS } = worldviewFullFieldsV2!
  const fields = (target: string, rows: readonly Record<string, unknown>[]) => rows.map(row => Object.fromEntries(
    (FIELD_BY_TARGET.get(target) ?? []).filter(field => Object.prototype.hasOwnProperty.call(row, field.field))
      .map(field => [field.field, row[field.field]])))
  const group = (row: Record<string, unknown>) => (row.worldGroupId ?? null) === worldGroupId
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new SfProjectCopyError("/source_8479a3ca519eacb00d1adb8a", '原作品不属于冻结世界。')
  const storyCores = await readOwnedRows<Record<string, unknown>>(scope, 'storyCores', { owner: 'work' })
  const creativeRules = await readOwnedRows<Record<string, unknown>>(scope, 'creativeRules', { owner: 'work' })
  const powerSystems = (await readOwnedRows<Record<string, unknown>>(scope, 'powerSystems', { owner: 'world' })).filter(group)
  const worldRulesProfiles = (await readOwnedRows<Record<string, unknown>>(scope, 'worldRulesProfiles', { owner: 'world' })).filter(group)
  const assertions = await readCanonAssertions(scope.projectId, worldGroupId, scope)
  const worldviewFields = new Set<string>(WORLDVIEW_GENERATABLE_FIELD_SPECS.map(spec => spec.field))
  const worldviewRows = (await readOwnedRows<Record<string, unknown>>(scope, 'worldviews', { owner: 'world' })).filter(group)
  const worldviewOtherFields = fields('worldviews', worldviewRows).map(row => Object.fromEntries(Object.entries(row).filter(([key]) => !worldviewFields.has(key))))
  return JSON.stringify({ version: 'worldview-field-constraints-full-v2',
    authority: 'confirmed-upstream-only', work: { title: work.title, genres: work.genres },
    worldviewOtherFields, storyCores: fields('storyCores', storyCores), creativeRules: fields('creativeRules', creativeRules),
    powerSystems: fields('powerSystems', powerSystems), worldRulesProfiles: fields('worldRulesProfiles', worldRulesProfiles),
    canonAssertions: assertions })
}

/** These are the actual registered full recipe's read dependencies, consumed
 * by the original atomic adopter; no product service keeps another table list. */
export function worldviewFieldCaptureTransactionTablesV2() {
  return [db.worldviews,db.storyCores,db.creativeRules,db.powerSystems,db.worldRulesProfiles,db.temporalFacts]
}

// Avoid a new registry→Copilot→Skill registry startup cycle. The ordinary
// preflight/freshness read loads these pure readers outside any write txn;
// the native adopter then uses cached functions, not dynamic imports in IDB.
let worldviewFullSnapshotReaderV2: typeof import('../agent/worldview-field-copilot').readWorldviewFieldSnapshotV2 | undefined
let worldviewFullFieldsV2: Pick<typeof import('./field-registry'),'FIELD_BY_TARGET'|'WORLDVIEW_GENERATABLE_FIELD_SPECS'> | undefined
async function preloadWorldviewFullReadersV2():Promise<void> {
  if(Dexie.currentTransaction)throw new SfProjectCopyError("/source_869621df92896f32955f5e2a", '完整来源读者尚未准备；请先沿普通预检完整捕获，不在原生事务内冷加载模块。')
  const [copilot,fields]=await Promise.all([import('../agent/worldview-field-copilot'),import('./field-registry')])
  worldviewFullSnapshotReaderV2=copilot.readWorldviewFieldSnapshotV2
  worldviewFullFieldsV2=fields
}
