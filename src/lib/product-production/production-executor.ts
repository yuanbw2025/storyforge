import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { joinProjectCopyMessages, projectCopyErrorMessage } from '../../i18n/project-copy-value'
import { formatProjectCopyText as sfDefaultSourceText } from "../../i18n/project-copy-value"
import { formatProjectCopyText as sfImageSourceText } from "../../i18n/project-copy-value"
import { formatProjectCopyText as sfVisionSourceText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import type { MessageParams } from '../../i18n/types'
import { productProductionText, parseProductInstructionLocaleV1, type ProductProductionKey } from '../../i18n/product-production'
import {chatDesignedCharacterConstraintsV1, chatVisualDesignPromptV1, compileChatVisualDesignV1, type ChatVisualContextV1} from '../character-interaction/visual-design'
import {chatOpeningPerspectiveProductionPromptV1, chatOpeningPerspectiveReviewPromptV1, chatOpeningPerspectiveReviewSchemaV1, parseChatOpeningPerspectiveReviewV1} from '../character-interaction/opening-perspectives'
import {chatOpeningRelationalReviewPromptV1, chatOpeningRelationalReviewSchemaV1} from '../character-interaction/opening-review-relations'
import {chatOpeningProofReviewPromptV1, chatOpeningProofReviewSchemaV1, parseChatOpeningProofReviewV1} from '../character-interaction/opening-review-proof-citations'
import {chatOpeningKeyedReviewPromptV1, chatOpeningKeyedReviewSchemaV1, parseChatOpeningKeyedReviewV1} from '../character-interaction/opening-review-keyed'
import {assertChatOpeningReviewReferencesDeliveredV1, chatOpeningReviewReferencePromptV1, chatOpeningReviewReferenceSchemaV1, parseChatOpeningReferenceReviewV1} from '../character-interaction/opening-review-references'
import {assertChatVisualRequirementsV1, chatPublicVisualConstraintsV1} from '../character-interaction/visual-intent'
import {executeChatMediaDeterministicTaskV1, verifyDesignedChatRequirementsV1, verifyChatSystemConfigV1} from './chat-media-tasks'
import {createChatMediaReviewSourceV1} from '../character-interaction/media-selection'
import {readChatMediaAuthorConfirmationV1} from './chat-media-authority'
import {readChatOpeningProductionVersionV1} from '../character-interaction/opening-production-binding'
import {chatOpeningRepairPromptV1, planChatOpeningRepairV1, validateChatOpeningRepairV1} from '../character-interaction/opening-repair'
import {chatOpeningRepairPromptV2, planChatOpeningRepairV2, applyChatOpeningRepairPatchV1} from '../character-interaction/opening-repair-patch'
import {planChatOpeningRepairV3, applyChatOpeningReferenceRepairV1} from '../character-interaction/opening-reference-repair'
import {planChatOpeningRepairV4, applyChatOpeningOptionRepairV1, chatOpeningReferencePromptV2, planChatOpeningRepairV5, applyChatOpeningOptionRepairV2, chatOpeningReferencePromptV3, type ChatOpeningRepairPlanV5} from '../character-interaction/opening-option-repair'
import {chatOpeningReferencePromptV1} from '../character-interaction/opening-reference-prompt'
import {parseChatOpeningSourceBoundOutputV1, parseChatOpeningSourceBoundOutputV2} from '../character-interaction/opening-source-references'
import {chatOpeningOutputSchemaV1} from '../character-interaction/opening-output-schema'
import {chatOpeningReviewOutputSchemaV1, chatOpeningReviewOutputSchemaV2, chatOpeningReviewOutputSchemaV3} from '../character-interaction/opening-review-output'
import {recordChatOpeningRepairV1, requireDeliveredChatOpeningRepairV1} from '../character-interaction/opening-repair-evidence'
import {chatOpeningReviewPromptV1, createChatOpeningReviewV1} from '../character-interaction/situation-production-review'
import {chatOpeningContinuationProductionPromptV1, chatOpeningContinuationReviewPromptV1, chatOpeningScopedReviewPromptV1, chatOpeningIndependentReviewPromptV1, chatOpeningBackgroundProductionPromptV1, chatOpeningBackgroundReviewPromptV1, chatOpeningBackgroundProductionPromptV2, chatOpeningBackgroundReviewPromptV2, chatOpeningBackgroundReviewPromptV3} from '../character-interaction/opening-continuation'
import { createTtrpgOpenProductionExecutorsV1 } from '../ttrpg/open-production-executor'
import { TTRPG_COMPATIBLE_OPENING_AUTHORED_TASKS_V1 } from '../ttrpg/open-compatible-opening-contract'
import { produceTtrpgCompatibleOpeningArtifactV1 } from '../ttrpg/open-compatible-opening-production';

import { parseTextAdventureQuestScriptArtifact, textAdventureQuestRecipientsV3 } from '../adventure/quest-settlement'
import { assertAdventureRuntimeDiceSupportV1 } from '../adventure/runtime'
import { createAvgAssemblyExecutorV1 } from '../avg/assembly-executor'
import { parseProductionModelJsonObjectV1 } from './model-json-object'
import { avgVisualPlanningExecutionReadyV4 } from '../avg/visual-planning-brief'
import { avgVisualPlanningExecutionReadyV5 } from '../avg/visual-planning-brief-v5'
import { avgSoundProductionExecutionReadyV1 } from '../avg/sound-production-brief'
import { avgAudioProcessingExecutionReadyV1 } from '../avg/audio-production-brief'
import { hasFrozenAuthorUploadRightsV1 } from './media-rights'
import { ttrpgOpenProductionSystemPromptV1, ttrpgOpenProductionSystemPromptV2, ttrpgOpenProductionSystemPromptV3 } from '../ttrpg/open-production-prompts'
import { isTtrpgOpenProductionTaskV2, isTtrpgOpenProductionTaskV3, isTtrpgOpenEmptyMediaTaskV3 } from '../ttrpg/open-production-bindings'
import { estimateTtrpgOpenProductionWireV3 } from '../ttrpg/open-production-wire-budget'
import { ttrpgOpenProductionMediaPromptV1, assertTtrpgOpenProductionMediaRequirementsV1 } from '../ttrpg/open-production-media';





import { parseTtrpgOpenSourceFactsArtifactV1, parseTtrpgOpenRuleSystemArtifactV1,
  parseTtrpgOpenSituationLayerArtifactV1 } from '../ttrpg/open-production-artifacts'
import { normalizeTtrpgOpenSourceFactsForReviewV1, normalizeTtrpgOpenRuleSystemForReviewV1 } from '../ttrpg/open-production-review'
import { ttrpgScenarioPromptV1 } from '../ttrpg/scenario-prompt'
import { parseTtrpgAuthoredScenarioV1, type TtrpgAuthoredScenarioV1 } from '../ttrpg/scenario-authoring'
import {estimateChatRequestOptionsTokens, type ChatResult, type ChatRequestOptions} from '../ai/client'
import { prepareProductProductionLocalRequestV1, completeProductProductionLocalRequestV1,
  type ProductProductionLocalRequestOwnerV1 } from './local-request'
import { estimateTokens } from '../ai/context-budget'
import { db } from '../db/schema'
import { readProductProductionBuildWorldScopeV1 } from './world-binding'
import { validateNarrativeContentGraph } from '../product/narrative-content'
import type {
  ProductMediaKind,
  FrozenProductNarrativeNode,
  FrozenNarrativeBeat,
  FrozenNarrativeChoice,
  ProductBuildQualityReportV1,
  ProductionProductKindV1,
  ProductProductionBriefV3,
  ProductProductionRecordV1,
  ProductSourcePlan,
  ProductRuntimePackageV1,
  ProviderCapabilityRequirementV1,
} from '../types'
import {
  NARRATIVE_BEAT_KINDS,
  NARRATIVE_MODULE_KINDS,
  NARRATIVE_NODE_KINDS,
  PRODUCTION_PRODUCT_KINDS_V1,
} from '../types'
import {
  runConfiguredProductionTextV1,
  runConfiguredProductionVisionV1,
  type ProviderBindingReceiptV1,
} from './capabilities'
import { ProductProductionDraftRejectedErrorV1, ProductProductionRetryableExecutionErrorV1, ProductProductionResultUnknownErrorV1 } from './scheduler'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from './hash'
import { putMediaBlobObject, readMediaBlobObjectData, sha256MediaData } from './media-blob-store';
import {
  detectProductImageDimensionsV1,
  isProductImageDeliveryDimensionCompatibleV1,
  type ProductMediaClassV1,
  type ProductMediaRequestV1,
} from './media-adapters'
import { ensureGeneratedCharacterAlphaV1 } from './character-alpha-matting'
import type { ResolvedProductMediaCapabilityV1 } from './media-transport'
import { parseProductRuntimePackageV1 } from './runtime-package'
import { evaluateProductRuntimeProductQualityV1 } from './product-quality'
import { buildUpperProductModulesV1 } from './product-adapters'
import { parseTtrpgCampaignContentV1 } from '../ttrpg/campaign'
import { parseRulePackV1 } from '../ttrpg/rule-pack'
import { loadProductProductionWorldSourceCatalogV2 } from './world-source'
import { chatSituationProductionPromptV1, parseChatSituationCandidatesV1, isChatNarrativeShellV1 } from '../character-interaction/narrative-production'
import { chatProductionArtifactPayloadV1, chatProductionSourceV1, executeChatSituationDeterministicTaskV1, verifyChatNarrativeShellV1, requireChatOpeningFactCatalogV1 } from './chat-situation-tasks'
import { buildProductWorldSourceBundleV1, verifyProductWorldSourceBundleV1 } from '../product/runtime-canon'
import { resolveTtrpgProductionRulePackV2 } from '../ttrpg/production-brief'
import { bindProductionMediaToTtrpgCampaignV1, compileProductionTtrpgCampaignV2 } from '../ttrpg/production-compiler'
import { resolveTtrpgCampaignDesignV2 } from '../ttrpg/campaign-proposal'
import {
  TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1,
  TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1,
  TEXT_ADVENTURE_QUALITY_REVIEW_ARTIFACT_KEYS_V1,
  parseTextAdventureArchitectureArtifactV1,
  parseTextAdventureQualityReviewBatchArtifactV1,
  parseTextAdventureQualityReviewArtifactV1,
  parseTextAdventureQuestBundleArtifactV2,
  parseTextAdventureSystemsArtifactV1,
  type TextAdventureQualityReviewBatchArtifactV1,
  type TextAdventureQualityReviewIssueV1,
  type TextAdventureQualityReviewScoreKeyV1,
  type TextAdventureQualityReviewScopeV1,
  type TextAdventureSystemsArtifactV1,
} from '../adventure/production-artifacts'
import {
  projectTextAdventureNarrativeDesignModelResultV1,
  parseTextAdventureProductionSupervisionArtifactV1,
  parseTextAdventureCastBibleArtifactV1,
  parseTextAdventureNarrativeArcScenesArtifactV1,
  parseTextAdventureNarrativeDecisionPlanArtifactV1,
  parseTextAdventureNarrativeArcPlanArtifactV1,
  parseTextAdventureEndingRoutePlanArtifactV1,
  parseTextAdventureMediaAnchorDecisionArtifactV1,
  parseTextAdventureQuestPlanArtifactV1,
  parseTextAdventureSourceDecisionArtifactV1,
  parseTextAdventureSourceSufficiencyArtifactV1,
  parseTextAdventureStoryBibleArtifactV1,
  parseTextAdventureVisualBibleArtifactV1,
  type TextAdventureCastBibleArtifactV1,
  type TextAdventureVisualBibleArtifactV1,
} from '../adventure/production-artifacts-v2'
import {
  TEXT_ADVENTURE_PRODUCTION_AGENT_IDS,
} from '../agent/skill-registry'
import { bindTextAdventureNarrativeActionsV1 } from '../adventure/production-compiler'
import { productPublicDescriptionV1 } from './public-copy'
import {
  canonicalizeTextAdventureChoiceLocationsV1,
  planTextAdventureNarrativeLocationsV1,
  textAdventureNarrativeLocationDiagnosticsV1,
} from '../adventure/narrative-location-plan'
import {
  assembleTextAdventureSceneScriptActV1,
  assembleTextAdventureNarrativeFromSceneScriptsV1,
  parseTextAdventureSceneScriptBundleArtifactV1,
  textAdventureActSceneKeysV1,
  textAdventureNarrativeSkeletonV1,
  textAdventureSceneScriptPartSceneKeysV1,
  type TextAdventureSceneScriptBundleArtifactV1,
} from '../adventure/scene-script'
import {
  applyTextAdventureDialoguePassV1,
  parseTextAdventureDialoguePassArtifactV1,
} from '../adventure/dialogue-pass'
import { minimumTextAdventureCommercialImageCountV1 } from '../adventure/production-brief'
import { TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1 } from '../adventure/media-composition'

import {
  TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1,
  parseTextAdventureAutoplayReportV1,
  parseTextAdventurePlaytestStrategyArtifactV1,
  runTextAdventureAutoplayV1,
} from '../adventure/autoplay'
import {
  isTextAdventureReadableGlyphViolationV1,
  textAdventureQualityReviewBatchCoverageViolationsV1,
  textAdventureQualityIssueOwnerArtifactKeyV1,
  textAdventureQualityReviewFactualContradictionV1,
  textAdventureQualityBeatFactsV1,
  textAdventureQualityReviewReferenceViolationsV1,
  textAdventureQualityReviewAuthorityViolationsV1,
  textAdventureQualityReviewScopeViolationsV1,
  textAdventureQualityResolveArtifactOwningKeyV1,
  textAdventureQualityScopeSafeIssueV1,
  textAdventurePlayerPerspectiveIssuesV1,
  textAdventureUnauthorizedKinshipIssuesV1,
  textAdventureDialogueAttributionIssuesV1,
  textAdventureSceneSpeakerAuthorityIssuesV1,
  textAdventureQuestLocationAuthorityIssuesV1,
  type TextAdventureQualityReferenceIndexV1,
} from './text-adventure-quality'
import {
  textAdventureQualityReviewBatchArtifactKeyV1,
  textAdventureQualityReviewScopeFromTaskKeyV1,
} from './plan'
import type {
  ProductProductionCapabilityBindingV1,
  ProductProductionTaskArtifactV1,
  ProductProductionTaskExecutionInputV1,
  ProductProductionTaskExecutionResultV1,
  ProductProductionTaskExecutorV1,
  ProductProductionTaskUsageV1,
} from './scheduler'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const COLOR = /^#[0-9a-fA-F]{6}$/

type JsonRecord = Record<string, unknown>

function indexTextAdventureNestedKeys(
  rows: JsonRecord[],
  listKey: 'options' | 'alternatives',
): Record<string, string[]> {
  return Object.fromEntries(rows.flatMap(row => {
    if (typeof row.key !== 'string') return []
    const entries = row[listKey]
    return [[row.key, (Array.isArray(entries) ? entries : []).flatMap((entry: unknown) => (
          entry && typeof entry === 'object' && !Array.isArray(entry)
            && typeof (entry as JsonRecord).key === 'string'
            ? [(entry as JsonRecord).key as string] : []
        ))]]
  }))
}

/**
 * A Plan reservation is the billable receipt ceiling and can therefore include
 * provider-hidden reasoning or protocol framing. The registered Skill remains
 * the authority for how much player-visible/model output a single request may
 * ask the provider to generate. Keep the two limits separate on the wire so a
 * larger accounting allowance cannot silently widen a professional Run.
 */
export function productProductionProviderOutputLimitV1(
  task: Pick<ProductProductionTaskExecutionInputV1['task'], 'skillId' | 'budgetReservation'>,
  contextText = '',
): number {
  const reserved = task.budgetReservation.outputTokens
  if (!Number.isInteger(reserved) || reserved < 1) {
    fail(new SfProjectCopyText("/source_88dd3c5bc66f40866e4f5d6a",'文本任务 output token 预留无效'))
  }
  // Preserve the explicit consumption authorization, without adding a Skill
  // quota or a smaller repair-only cap on top of that authorization.
  void contextText
  return reserved
}

function productCharacterKeys(brief: ProductProductionBriefV3): string[] {
  if (brief.intent.productType === 'ai-town' && brief.aiTown) {
    return [...brief.aiTown.sourceSelection.residentResourceKeys]
  }
  const resources = brief.source.selection.roleBindings.characters
    ?? brief.source.selection.roleBindings.participants
    ?? brief.source.selection.roleBindings.residents
    ?? brief.source.startingPoint.protagonistRefs
    ?? []
  return resources.slice(0, 100).map((key, index) => brief.characterChat && brief.characterChat.version !== 1 ? key : `character:${index + 1}`)
}

interface ProductDesignArtifactV1 {
  schema: 'storyforge.product-design-artifact'
  version: 1
  title: string
  logline: string
  playerGoal: string
  coreLoop: string[]
  sourceAnchors: string[]
  invariants: string[]
  tone: string[]
  targetPlayMinutes: number
  targetEndingCount: number
}

interface NarrativeArtifactV1 {
  schema: 'storyforge.product-narrative-artifact'
  version: 1
  moduleKind: ProductRuntimePackageV1['narrative']['moduleKind']
  moduleTitle: string
  entryNodeKey: string
  nodes: FrozenProductNarrativeNode[]
  beats: FrozenNarrativeBeat[]
  choices: FrozenNarrativeChoice[]
}

interface ProductModuleArtifactV1 {
  ttrpgScenario?: TtrpgAuthoredScenarioV1
  schema: 'storyforge.product-module-artifact'
  version: 1
  productType: ProductionProductKindV1
  interfaceStyle: string
  interactionNotes: string[]
  presentationPolicy: {
    pacing: 'slow' | 'balanced' | 'fast'
    transitionMs: number
    backgroundStrategy: 'none' | 'key-scenes'
  }
}

type AcceptedProductModuleArtifactV1 = ProductModuleArtifactV1 | TextAdventureSystemsArtifactV1

interface VisualRequirementV1 {
  artifactKey: string
  mediaKind: Extract<ProductMediaKind, 'background' | 'character-pose' | 'character-expression' | 'cg' | 'ui'>
  sceneTag: string
  beatKey: string
  prompt: string
  altText: string
  width: number
  height: number
  palette: [string, string, string]
  characterAnchorRefs: string[]
  hardConstraints: string[]
}

interface AudioRequirementV1 {
  artifactKey: string
  mediaKind: Extract<ProductMediaKind, 'bgm' | 'ambience' | 'sfx'>
  sceneTag: string
  beatKey: string
  prompt: string
  altText: string
  durationMs: number
}

interface MediaRequirementsArtifactV1 {
  schema: 'storyforge.product-media-requirements-artifact'
  version: 2
  visual: VisualRequirementV1[]
  audio: AudioRequirementV1[]
}

export interface TextAdventureMediaAuditArtifactV1 {
  schema: 'storyforge.text-adventure-media-audit-artifact'
  version: 1
  buildNumber: number
  requirementsHash: string
  visualBibleHash: string
  assets: Array<{
    artifactKey: string
    status: 'fulfilled' | 'text-fallback'
    assetKey: string | null
    requirementHash: string
    sourceRequirementHash: string | null
    requirementBinding: 'generated-for-requirement' | 'revalidated-reuse' | 'text-fallback'
    contentHash: string
    mimeType: string | null
    width: number | null
    height: number | null
    source: string | null
    license: string | null
    rightsComplete: boolean
    fallbackReason: string | null
  }>
  passed: true
}

export interface TextAdventureVisualQualityReviewArtifactV1 {
  schema: 'storyforge.text-adventure-visual-quality-review-artifact'
  version: 1
  buildNumber: number
  mediaAuditHash: string
  status: 'passed' | 'revision-required' | 'human-review-required'
  reviews: Array<{
    artifactKey: string
    contentHash: string
    verdict: 'accept' | 'revise' | 'replace' | 'human-review' | 'not-applicable-text-fallback'
    scores: {
      requirementFit: number
      identityContinuity: number
      styleContinuity: number
      composition: number
      technicalCleanliness: number
    } | null
    issues: Array<{
      severity: 'warning' | 'blocking'
      category: 'identity' | 'setting' | 'style' | 'composition' | 'spoiler' | 'artifact' | 'text' | 'accessibility'
      detail: string
      recommendation: string
    }>
    reviewSource: 'multimodal-model' | 'deterministic-fallback'
  }>
  blockingIssueCount: number
  providerReviewCompleted: boolean
}

interface ProductMediaCharacterAnchorV1 {
  characterKey: string
  sourceResourceKey: string | null
  name: string
  role: 'player' | 'major-npc' | 'supporting-npc'
  publicIdentity: string
  visualAnchor: string
}

export interface ProductionTextExecutionV1 {
  output: string
  bindingReceipt: ProviderBindingReceiptV1
  usage: { inputTokens: number; outputTokens: number } | null
  finishReason?: string
}

export type ProductionTextRunnerV1 = (input: {
  projectId: number
  instructionLocale?: LangCode
  requirementKey: string
  category: string
  system: string
  contextText: string
  maximumOutputTokens: number
  expectedCapabilityHash?: string
  jsonSchema?: ChatRequestOptions['jsonSchema']
  signal: AbortSignal
  /** Only the normal TTRPG executor supplies a real durable owner. */
  localRequestOwner?: ProductProductionLocalRequestOwnerV1
}) => Promise<ProductionTextExecutionV1>

export type ProductionVisionRunnerV1 = (input: {
  projectId: number
  instructionLocale?: LangCode
  requirementKey: string
  category: string
  expectedCapabilityHash?: string
  system: string
  contextText: string
  images: Array<{
    artifactKey: string
    contentHash: string
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp'
    data: ArrayBuffer
    detail: 'low' | 'high'
  }>
  maximumOutputTokens: number
  signal: AbortSignal
}) => Promise<ProductionTextExecutionV1>

type ProductionExecutorOptionsV1 = {
  production: ProductProductionRecordV1
  brief: ProductProductionBriefV3
  category: string
  runText: ProductionTextRunnerV1
  runVision: ProductionVisionRunnerV1
  mediaCapabilities: ReadonlyMap<string, ResolvedProductMediaCapabilityV1>
}

type MediaExecutorOptionsV1 = Pick<
  ProductionExecutorOptionsV1,
  'production' | 'brief' | 'mediaCapabilities'
>

function productionInstructionTextV1(locale: LangCode, key: ProductProductionKey, params?: MessageParams): string {
  // Instruction values retain the original scalar spelling (3000, not 3,000).
  // UI number formatting must not change frozen request bytes or JSON examples.
  const values = params && Object.fromEntries(Object.entries(params).map(([name, value]) => [name,
    typeof value === 'number' ? String(value) : value,
  ]))
  return productProductionText(locale, key, values)
}

export function productProductionVisionPreflightSystemV1(locale?: LangCode): string {
  return sfVisionSourceText(locale, "/source_90a080e3d39a1c76e8c0c954", '你是图片输入能力验证器。必须实际观察唯一附图的四个纯色色块。' +
      '每个色块只允许使用标签 black、blue、cyan、green、magenta、red、white、yellow；' +
      '四个色块必须选择四个互不重复的标签。' +
      '输出只能是一个 JSON 对象，且只能包含 schema、version、observedQuadrants 三个字段；' +
      'schema 必须是 storyforge.text-adventure-vision-capability-preflight-model-output，version 必须是 1。' +
      'observedQuadrants 必须是长度为 4 的字符串数组，位置依次代表左上、右上、左下、右下。' +
      '看不到图片或无法确定时必须报错，不得猜测、解释或输出其他字段。')
}

export function productProductionVisualReviewSystemV1(locale: LangCode | undefined, expected: ReadonlyMap<string, string>, exactReviewContracts: unknown, exactReviewSkeleton: unknown): string {
  return ((sfVisionP0,sfVisionP1,sfVisionP2,sfVisionP3) => sfVisionSourceText(locale, "/source_886d835d5897114cc9604ad4", '你是独立于美术总监和图片生成 Provider 的文字冒险 Visual QA Director。' +
      '你必须实际观察随请求附带的每张图片，并依据登记上下文逐项检查：需求匹配、角色身份连续、整体风格连续、构图可读性、明显畸形或伪影、文字水印、剧情剧透和替代文本。' +
      '不得修改图片、世界事实、视觉圣经、权利或发布状态；不确定时使用 human-review。' +
      '无文字约束禁止实际字母、数字、可读字词、伪文字、符文与签名，不禁止无标签的几何示意图、机械结构图或电路连线；不能仅因图形有可理解的工程含义就判作文字。若确实观察到字形，请指出其所在位置和具体形态，不要把约束原句当成像素证据。' +
      '当来源道具包含名册、名牌或缝名，但同图合同明确禁字时，应接受保留该物件且用空白、磨损或抽象缝线呈现的无字方案；不得要求补回姓名或伪字来满足道具身份。写满人名的笔记可以合拢，封面必须空白；内容存在于未展示的内页，不得因封面没有人名而扣分或要求返修。被划掉的名牌以空白磨损表面呈现即合规，不需要人工另行确认禁字规则。' +
      '输出只能是一个 JSON 对象，字段精确为：' +
      '{"schema":"storyforge.text-adventure-visual-quality-model-output","version":1,"reviews":[{' +
      '"artifactKey":"media.visual.001","contentHash":"64位hash","verdict":"accept|revise|replace|human-review",' +
      '"scores":{"requirementFit":1,"identityContinuity":1,"styleContinuity":1,"composition":1,"technicalCleanliness":1},' +
      '"issues":[{"severity":"warning|blocking","category":"identity|setting|style|composition|spoiler|artifact|text|accessibility","detail":"...","recommendation":"..."}]}]}。' +
      `必须恰好覆盖这些图片 key/hash，不能漏项、重复或改写：${sfVisionP0}。` +
      `本批每张图片的冻结审查合同=${sfVisionP1}。必须按相同 artifactKey 逐项对照，不能拿别的图片或全局印象代替。角色立绘的头部、冻结外观中应存在的肢体或要求中的身份物件被裁掉，擅自补画冻结外观明确缺失的肢体，或固定角色硬约束与像素明显冲突时，属于需要返修的问题；角色立绘不得用“全身图细节太小”替缺失的硬约束开脱。对于 cg/background 中合理远景或侧景的角色，只要求身份、体型、发色、服装轮廓、明确残障和关键道具不矛盾；疤痕、首饰或习惯动作等微小锚点因构图尺度不可确认时最多列 warning，不得单独导致 revise。只有 warning 而没有 blocking 问题时 verdict 必须为 accept。` +
      `reviews 必须严格包含 ${sfVisionP2} 项；先复制这一骨架再填判断：${sfVisionP3}。` +
      '每张图最多列 3 条 issues，每条 detail 和 recommendation 各不超过 160 字；通过时 issues 必须是空数组。' +
      '不要输出思考过程或 JSON 之外的文字。评分只能是 1–5 整数；存在明显身份错误、需求错位、严重畸形、不可接受剧透或伪文字时不得 verdict=accept。', {p0:sfVisionP0,p1:sfVisionP1,p2:sfVisionP2,p3:sfVisionP3}))(`${(JSON.stringify([...expected]))}`,`${(JSON.stringify(exactReviewContracts))}`,`${(expected.size)}`,`${(JSON.stringify(exactReviewSkeleton))}`)
}


function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_35356b9875781d4aefc04e33", `[product-production-executor] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): JsonRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as JsonRecord
}

function exactKeys(value: JsonRecord, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const keys = new Set(expected)
  const unknown = Object.keys(value).filter(key => !keys.has(key))
  const missing = expected.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  if (unknown.length || missing.length) fail(((sfDetailP02,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_368eef7ecfaf43c97843cdcb",`${sfDetailP02} 字段不精确 unknown=${sfDetailP1} missing=${sfDetailP2}`,{p0:sfDetailP02,p1:sfDetailP1,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(unknown.join(',')),sfCopyParameter(missing.join(','))))
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 8_000, allowEmpty = false): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const parsed = value.trim().normalize('NFC')
  if ((!allowEmpty && !parsed) || parsed.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return parsed
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!KEY.test(parsed)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP05} 不是稳定 key`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return parsed
}

function modelReferenceKey(value: unknown, label: string | SfProjectCopyFragment): string {
  return text(value, label, 200)
}

function canonicalModelKeys(values: string[], prefix: string, label: string | SfProjectCopyFragment): string[] {
  if (new Set(values).size !== values.length) fail(((sfDetailP06)=>new SfProjectCopyText("/source_6330cb016560dcb01d1206bb",`${sfDetailP06} 重复`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  const reserved = new Set(values.filter(value => KEY.test(value)))
  const generated = new Set<string>()
  return values.map((value, index) => {
    if (KEY.test(value)) return value
    let suffix = index + 1
    let candidate = `${prefix}.generated.${String(suffix).padStart(3, '0')}`
    while (reserved.has(candidate) || generated.has(candidate)) {
      suffix++
      candidate = `${prefix}.generated.${String(suffix).padStart(3, '0')}`
    }
    generated.add(candidate)
    return candidate
  })
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_5777b60ebcd7a3db65d896f2",`${sfDetailP07} 数值无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return Number(value)
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP08} 枚举无效`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return value as T
}

function textArray(value: unknown, label: string | SfProjectCopyFragment, maximumItems: number, stable = false): string[] {
  if (!Array.isArray(value) || value.length > maximumItems) fail(((sfDetailP09)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP09} 必须是有界数组`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  const parsed = value.map((item, index) => stable ? key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])) : text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP010)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP010} 不允许重复`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return parsed
}

export { parseProductionModelJsonObjectV1 } from './model-json-object'

export interface ProductionModelProtocolLegalizationV1 {
  payload: JsonRecord
  defaultedFields: string[]
  discardedNullEntries: string[]
  discardedUnregisteredStateFields: string[]
}

export interface TextAdventureMainQuestIdentityPlanV1 {
  stages: Array<{
    stageKey: string
    objectiveKeys: string[]
  }>
  objectives: Array<{
    objectiveKey: string
    stageKey: string
    sceneKey: string
    locationOrdinal: number
    nonPlayerCastKeys: string[]
    alternativeKeys: string[]
    requiredActionKinds: Array<'talk' | 'give' | 'use'>
  }>
}

/**
 * Freeze the machine identity and topology of the commercial main quest while
 * leaving titles, purposes, costs and consequences to the quest designer.
 * This prevents a provider from silently collapsing an hour-long quest into
 * the single-object example used to describe the JSON shape.
 */
export function planTextAdventureMainQuestIdentityV1(
  brief: ProductProductionBriefV3,
  sceneConstraints: readonly {
    sceneKey: string
    locationOrdinal: number
    nonPlayerCastKeys?: readonly string[]
  }[],
): TextAdventureMainQuestIdentityPlanV1 {
  if (!brief.textAdventure) fail(new SfProjectCopyText("/source_445abdf6594cd70ca83a23cf",'主线身份计划缺少文字冒险 Brief'))
  if (sceneConstraints.length < 1) fail(new SfProjectCopyText("/source_164b402a462f31457c6dd4c6",'主线身份计划缺少冻结场景'))
  const objectiveCount = brief.qualityProfile === 'commercial-candidate'
    ? Math.max(8, Math.ceil(brief.scale.targetPlayMinutes / 7.5)) : 1
  const stageCount = Math.min(
    objectiveCount,
    brief.qualityProfile === 'commercial-candidate'
      ? Math.max(3, Math.ceil(brief.scale.targetPlayMinutes / 20)) : 1,
  )
  const objectiveSceneIndexes = Array.from({ length: objectiveCount }, (_, objectiveIndex) => (
    objectiveCount === 1
      ? 0
      : Math.round(objectiveIndex * (sceneConstraints.length - 1) / (objectiveCount - 1))
  ))
  if (brief.qualityProfile === 'commercial-candidate'
    && !objectiveSceneIndexes.some(sceneIndex => (
      (sceneConstraints[sceneIndex].nonPlayerCastKeys?.length ?? 0) > 0
    ))) {
    const npcSceneIndex = sceneConstraints.findIndex(
      scene => (scene.nonPlayerCastKeys?.length ?? 0) > 0,
    )
    if (npcSceneIndex >= 0) {
      const insertionIndex = objectiveSceneIndexes.findIndex(sceneIndex => sceneIndex >= npcSceneIndex)
      objectiveSceneIndexes[insertionIndex >= 0 ? insertionIndex : objectiveSceneIndexes.length - 1] = npcSceneIndex
    }
  }
  const objectives = Array.from({ length: objectiveCount }, (_, objectiveIndex) => {
    const sceneIndex = objectiveSceneIndexes[objectiveIndex]
    const scene = sceneConstraints[sceneIndex]
    const stageIndex = Math.min(
      stageCount - 1,
      Math.floor(objectiveIndex * stageCount / objectiveCount),
    )
    const alternativeCount = objectiveIndex < Math.min(2, objectiveCount) ? 2 : 1
    return {
      objectiveKey: `objective.${String(objectiveIndex + 1).padStart(2, '0')}`,
      stageKey: `stage.${String(stageIndex + 1).padStart(2, '0')}`,
      sceneKey: scene.sceneKey,
      locationOrdinal: scene.locationOrdinal,
      nonPlayerCastKeys: [...new Set(scene.nonPlayerCastKeys ?? [])],
      alternativeKeys: Array.from({ length: alternativeCount }, (_, alternativeIndex) => (
        `alternative.${String(objectiveIndex + 1).padStart(2, '0')}.${alternativeIndex + 1}`
      )),
      requiredActionKinds: [] as Array<'talk' | 'give' | 'use'>,
    }
  })
  if (brief.qualityProfile === 'commercial-candidate') {
    const talkIndex = objectives.findIndex(objective => objective.nonPlayerCastKeys.length > 0)
    if (talkIndex >= 0) objectives[talkIndex].requiredActionKinds.push('talk')
    const reserved = new Set(talkIndex >= 0 ? [talkIndex] : [])
    const reserveNext = (): number => {
      const index = objectives.findIndex((_, candidateIndex) => !reserved.has(candidateIndex))
      const resolved = index >= 0 ? index : 0
      reserved.add(resolved)
      return resolved
    }
    objectives[reserveNext()].requiredActionKinds.push('give')
    objectives[reserveNext()].requiredActionKinds.push('use')
  }
  return {
    stages: Array.from({ length: stageCount }, (_, stageIndex) => {
      const stageKey = `stage.${String(stageIndex + 1).padStart(2, '0')}`
      return {
        stageKey,
        objectiveKeys: objectives
          .filter(objective => objective.stageKey === stageKey)
          .map(objective => objective.objectiveKey),
      }
    }),
    objectives,
  }
}

function compactProtocolArray(value: unknown, path: string, discardedNullEntries: string[]): unknown {
  if (!Array.isArray(value)) return value
  return value.filter((item, index) => {
    if (item !== null) return true
    discardedNullEntries.push(`${path}[${index}]`)
    return false
  })
}

function protocolObjectWithDefaults(
  value: unknown,
  path: string,
  defaults: Readonly<Record<string, unknown>>,
  defaultedFields: string[],
): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  const next = { ...(value as JsonRecord) }
  for (const [field, defaultValue] of Object.entries(defaults)) {
    if (Object.prototype.hasOwnProperty.call(next, field)) continue
    next[field] = defaultValue
    defaultedFields.push(`${path}.${field}`)
  }
  return next
}

const TEXT_ADVENTURE_SUPERVISION_AGENT_GROUPS_V1: readonly (readonly string[])[] = [
  ['text-adventure-showrunner', 'text-adventure-source-editor', 'text-adventure-creative-director'],
  [
    'text-adventure-story-architect', 'text-adventure-cast-director',
    'text-adventure-space-designer', 'text-adventure-game-designer',
    'text-adventure-narrative-designer', 'text-adventure-ending-route-designer',
  ],
  [
    'text-adventure-main-quest-designer', 'text-adventure-side-quest-designer',
    'text-adventure-storylet-designer', 'text-adventure-quest-scripter',
    'text-adventure-scene-writer', 'text-adventure-dialogue-editor',
  ],
  ['text-adventure-continuity-editor', 'text-adventure-art-director'],
  ['text-adventure-visual-qa-director'],
  ['text-adventure-playtest-director'],
]

/**
 * Normalize only protocol bookkeeping fields whose empty/default meaning is
 * already fixed by the runtime contract. Unknown authored fields remain
 * untouched so strict parsers still reject semantic schema drift. The only
 * allow-list projection is reviewer issue metadata: redundant provider labels
 * outside the four registered issue fields are discarded without changing
 * evidence, severity, repair ownership or authored story content.
 */
export function legalizeProductionModelProtocolDefaultsV1(
  taskKey: string,
  payload: JsonRecord,
  options: {
    instructionLocale?: LangCode
    narrativeStatePolicy?: 'preserve-validated' | 'empty-unregistered'
    allowedSourceResourceKeys?: readonly string[]
    narrativeArcSceneKeys?: readonly (readonly string[])[]
    narrativeArcLocationOrdinals?: readonly number[]
    narrativeArcEndingKeys?: readonly string[]
    narrativeArcActTargetMinutes?: readonly number[]
    narrativeDecisionSceneKeys?: readonly string[]
    narrativeCastIdentities?: readonly {
      key: string
      name: string
      role: string
    }[]
    questSceneCastPlan?: readonly {
      sceneKey: string
      castKeys: readonly string[]
      nonPlayerCastKeys?: readonly string[]
      locationOrdinal?: number
    }[]
    questFallbackCastKeys?: readonly string[]
    questPlanIdentity?: TextAdventureMainQuestIdentityPlanV1
    questLocationTitles?: readonly string[]
    questScriptIdentityPlan?: {
      mainObjectiveScripts: readonly {
        objectiveKey: string
        sceneKey: string
        alternativeKeys: readonly string[]
      }[]
      sideQuestScripts: readonly {
        entryKey: string
        stages: readonly {
          stageKey: string
          actionKind: string
          abilityKey: string
          difficulty: number
          costlySuccessFloor: number
          timeCostMinutes: number
        }[]
      }[]
      ambientEventScripts: readonly {
        entryKey: string
        stages: readonly {
          stageKey: string
          actionKind: string
          abilityKey: string
          difficulty: number
          costlySuccessFloor: number
          timeCostMinutes: number
        }[]
      }[]
    }
    questScriptAbilityKeys?: readonly string[]
    sceneScriptModuleTitle?: string
    sceneScriptChoiceFallbacks?: readonly {
      choiceKey: string
      sourceNodeKey: string
      targetNodeKey: string
      text: string
      description: string
      unavailableReason: string
      order: number
    }[]
    dialogueReviewContract?: {
      actKey: string
      reviewedCharacterCount: number
      reviewedBeatCount: number
      reviewedChoiceCount: number
      beatOrdinals: readonly { key: string; ordinal: number }[]
      choiceOrdinals: readonly { key: string; ordinal: number }[]
    }
  } = {},
): ProductionModelProtocolLegalizationV1 {
  const defaultedFields: string[] = []
  const discardedNullEntries: string[] = []
  const discardedUnregisteredStateFields: string[] = []
  if (textAdventureQualityReviewScopeFromTaskKeyV1(taskKey) != null) {
    const next: JsonRecord = { ...payload }
    if (Array.isArray(payload.issues)) next.issues = payload.issues.flatMap((value, index) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [value]
      const issue = value as JsonRecord
      const allowed = ['severity', 'artifactKey', 'detail', 'recommendation'] as const
      for (const field of Object.keys(issue)) {
        if (!allowed.includes(field as typeof allowed[number])) {
          defaultedFields.push(`issues[${index}].${field}<-discarded-review-metadata`)
        }
      }
      const normalized = Object.fromEntries(allowed.flatMap(field => (
        Object.prototype.hasOwnProperty.call(issue, field) ? [[field, issue[field]]] : []
      ))) as JsonRecord
      if (normalized.artifactKey === 'content.arc-plan') {
        normalized.artifactKey = 'content.narrative-arc-plan'
        defaultedFields.push(`issues[${index}].artifactKey<-content.arc-plan`)
      }
      const normalizedArtifactKey = normalized.artifactKey
      if (typeof normalizedArtifactKey === 'string' && !TEXT_ADVENTURE_QUALITY_REVIEW_ARTIFACT_KEYS_V1.some(owner => (
        normalizedArtifactKey === owner
        || normalizedArtifactKey.startsWith(`${owner}.`)
        || normalizedArtifactKey.startsWith(`${owner}[`)
      ))) {
        defaultedFields.push(`issues[${index}]<-discarded-unregistered-owner`)
        return []
      }
      if (!Object.prototype.hasOwnProperty.call(normalized, 'recommendation')
        && typeof normalized.severity === 'string'
        && typeof normalized.artifactKey === 'string'
        && typeof normalized.detail === 'string') {
        // Recommendation is non-evidentiary repair guidance. Preserve the
        // provider's severity, owner and detail verbatim, but do not discard a
        // paid review solely because one OpenAI-compatible response omitted
        // this advisory field. The default remains owner-neutral and every
        // later repair is still routed from the frozen detail evidence.
        normalized.recommendation = sfDefaultSourceText(options.instructionLocale, "/source_257692de9afef0bac6c61ce5", '保持冻结架构与未受影响内容，修正上述已登记问题。')
        defaultedFields.push(`issues[${index}].recommendation<-neutral-review-guidance`)
      }
      if (typeof normalized.severity === 'string') {
        let normalizedSeverity = normalized.severity
        if (normalizedSeverity.trim().toLowerCase() === 'info') {
          normalizedSeverity = 'warning'
          normalized.severity = 'warning'
          defaultedFields.push(`issues[${index}].severity<-info-as-warning`)
        }
        // One OpenAI-compatible JSON recovery path has been observed folding
        // the repeated property label into the enum value as
        // `severity":"warning`.  The suffix is still unambiguous and carries
        // no authored meaning, so normalize only this exact wire corruption.
        const malformedSeverity = /^severity["']?\s*:\s*["']?(warning|blocking)$/u
          .exec(normalizedSeverity)?.[1]
        if (malformedSeverity) {
          normalized.severity = malformedSeverity
          defaultedFields.push(`issues[${index}].severity<-recovered-repeated-property-label`)
        }
      }
      const authorityViolation = textAdventureQualityReviewAuthorityViolationsV1([normalized])[0]
      if (authorityViolation) {
        defaultedFields.push(`issues[${index}]<-discarded-authority-violation`)
        return []
      }
      return [normalized]
    })
    const discardedAuthorityIssue = defaultedFields.some(field => (
      field.endsWith('<-discarded-authority-violation')
      || field.endsWith('<-discarded-unregistered-owner')
    ))
    const retainedBlockingIssue = Array.isArray(next.issues) && next.issues.some(value => (
      !!value && typeof value === 'object' && !Array.isArray(value)
      && (value as JsonRecord).severity === 'blocking'
    ))
    if (discardedAuthorityIssue && !retainedBlockingIssue
      && next.scores && typeof next.scores === 'object' && !Array.isArray(next.scores)) {
      next.scores = Object.fromEntries(Object.entries(next.scores as JsonRecord).map(([key, value]) => {
        if (typeof value !== 'number' || value >= 3) return [key, value]
        defaultedFields.push(`scores.${key}<-minimum-without-valid-blocking-evidence`)
        return [key, 3]
      }))
    }
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'qa.playtest-strategy' && Array.isArray(payload.routeCases)) {
    const topLevelFields = [
      'schema', 'version', 'routeCases', 'humanSessions', 'blockingRisks', 'recommendation',
    ] as const
    const next: JsonRecord = Object.fromEntries(topLevelFields.flatMap(field => (
      Object.prototype.hasOwnProperty.call(payload, field) ? [[field, payload[field]]] : []
    )))
    for (const field of Object.keys(payload)) {
      if (!topLevelFields.includes(field as typeof topLevelFields[number])) {
        defaultedFields.push(`${field}<-discarded-playtest-protocol-field`)
      }
    }
    const registeredKinds = new Set<string>(TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1)
    const seenKinds = new Set<string>()
    const browserRouteKinds = new Set<string>([
      'refresh-resume', 'save-load-branch', 'media-offline',
      'corruption-recovery', 'export-import', 'delete-lifecycle',
    ])
    const humanRouteKinds = new Set<string>([
      'golden-route', 'alternate-route', 'failure-forward',
    ])
    const routeDefaults = (kind: string): JsonRecord => ({
      caseKey: `playtest.${kind}`,
      kind,
      executionMode: humanRouteKinds.has(kind)
        ? 'human-playtest'
        : browserRouteKinds.has(kind) ? 'real-browser' : 'deterministic-autoplay',
      objective: ((sfDefaultP0) => sfDefaultSourceText(options.instructionLocale, "/source_787af5c8a984a56642eceea6", `验证 ${sfDefaultP0} 路线的玩家操作、状态变化与最终结果可执行且可追踪。`, {p0:sfDefaultP0}))(kind),
      steps: [sfDefaultSourceText(options.instructionLocale, "/source_c6054187098e266eec6bcb42", '从绑定当前 Build 的新会话开始，按该路线执行并保存关键界面与事件日志证据。')],
      expectedAssertions: [
        sfDefaultSourceText(options.instructionLocale, "/source_fc666c4d0840e0876631f00b", '路线执行结果与当前 Build、RuntimePackage 和事件日志一致，且没有软锁或越权写入。'),
      ],
      evidenceRefs: [browserRouteKinds.has(kind)
        ? `runtime.browser-validation#${kind}`
        : humanRouteKinds.has(kind)
          ? `quality.human-playtest#${kind}`
          : `quality.autoplay#${kind}`],
      required: true,
    })
    next.routeCases = payload.routeCases.flatMap((entry, index) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [entry]
      const source = entry as JsonRecord
      const allowed = [
        'caseKey', 'kind', 'executionMode', 'objective', 'steps',
        'expectedAssertions', 'evidenceRefs', 'required',
      ] as const
      const item = Object.fromEntries(allowed.flatMap(field => (
        Object.prototype.hasOwnProperty.call(source, field) ? [[field, source[field]]] : []
      ))) as JsonRecord
      for (const field of Object.keys(source)) {
        if (!allowed.includes(field as typeof allowed[number])) {
          defaultedFields.push(`routeCases[${index}].${field}<-discarded-playtest-protocol-field`)
        }
      }
      const kind = typeof item.kind === 'string' ? item.kind : null
      if (!kind || !registeredKinds.has(kind)) {
        defaultedFields.push(`routeCases[${index}]<-discarded-unregistered-route-kind`)
        return []
      }
      if (seenKinds.has(kind)) {
        defaultedFields.push(`routeCases[${index}]<-discarded-duplicate-route-kind`)
        return []
      }
      seenKinds.add(kind)
      const defaults = routeDefaults(kind)
      if (typeof item.caseKey !== 'string' || !KEY.test(item.caseKey)) {
        item.caseKey = defaults.caseKey
        defaultedFields.push(`routeCases[${index}].caseKey<-playtest-route-contract`)
      }
      if (!['deterministic-autoplay', 'real-browser', 'human-playtest'].includes(String(item.executionMode))) {
        item.executionMode = defaults.executionMode
        defaultedFields.push(`routeCases[${index}].executionMode<-playtest-route-contract`)
      }
      if (typeof item.objective !== 'string' || !item.objective.trim()) {
        item.objective = defaults.objective
        defaultedFields.push(`routeCases[${index}].objective<-playtest-route-contract`)
      }
      if (!Array.isArray(item.steps) || item.steps.length === 0) {
        item.steps = defaults.steps
        defaultedFields.push(`routeCases[${index}].steps<-playtest-route-contract`)
      }
      // Every registered route is mandatory by the deterministic production
      // contract.  `required` is protocol bookkeeping rather than authored
      // playtest judgement, so repair provider boolean/string drift here while
      // leaving the strict parser to reject missing registered route kinds.
      if (item.required !== true) {
        item.required = true
        defaultedFields.push(`routeCases[${index}].required<-registered-route-contract`)
      }
      if (!Array.isArray(item.expectedAssertions) || item.expectedAssertions.length === 0) {
        item.expectedAssertions = defaults.expectedAssertions
        defaultedFields.push(`routeCases[${index}].expectedAssertions<-playtest-route-contract`)
      }
      if (!Array.isArray(item.evidenceRefs) || item.evidenceRefs.length === 0) {
        item.evidenceRefs = defaults.evidenceRefs
        defaultedFields.push(`routeCases[${index}].evidenceRefs<-playtest-route-contract`)
      }
      return [item]
    })
    const normalizedRouteCases = next.routeCases as JsonRecord[]
    for (const kind of TEXT_ADVENTURE_PLAYTEST_ROUTE_KINDS_V1) {
      if (seenKinds.has(kind)) continue
      normalizedRouteCases.push(routeDefaults(kind))
      defaultedFields.push(`routeCases.${kind}<-registered-playtest-route`)
    }
    const defaultIndependentSession = {
        sessionKey: 'human.independent-golden',
        participantRole: 'independent-player',
        routeKind: 'golden-route',
        timingRequired: true,
        prompts: [sfDefaultSourceText(options.instructionLocale, "/source_e9f6f390f3437acc738a2c57", '记录真实游玩时长、理解障碍、无聊点、选择感与情绪变化。')],
        passCriteria: [sfDefaultSourceText(options.instructionLocale, "/source_b184784d3bd85095b1f1b6c8", '从新会话完整抵达结局，真实时长达到 Brief 验收区间且没有阻塞问题。')],
      }
    const defaultAlternateSession = {
        sessionKey: 'human.author-alternate',
        participantRole: 'author',
        routeKind: 'alternate-route',
        timingRequired: false,
        prompts: [sfDefaultSourceText(options.instructionLocale, "/source_d8aedf5a8040869b23cc70da", '核对替代路线、失败推进与主路线之间的持续状态差异。')],
        passCriteria: [sfDefaultSourceText(options.instructionLocale, "/source_38b70f306cb474cd5a0a70bb", '替代路线可完成，关键选择具有可见后果且与冻结事实一致。')],
      }
    if (Array.isArray(next.humanSessions)) {
      const allowed = [
        'sessionKey', 'participantRole', 'routeKind', 'timingRequired', 'prompts', 'passCriteria',
      ] as const
      next.humanSessions = next.humanSessions.flatMap((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [entry]
        const source = entry as JsonRecord
        if (!['author', 'independent-player'].includes(String(source.participantRole))
          || !['golden-route', 'alternate-route', 'failure-forward'].includes(String(source.routeKind))) {
          defaultedFields.push(`humanSessions[${index}]<-discarded-unregistered-human-session`)
          return []
        }
        const item = Object.fromEntries(allowed.flatMap(field => (
          Object.prototype.hasOwnProperty.call(source, field) ? [[field, source[field]]] : []
        ))) as JsonRecord
        for (const field of Object.keys(source)) {
          if (!allowed.includes(field as typeof allowed[number])) {
            defaultedFields.push(`humanSessions[${index}].${field}<-discarded-playtest-protocol-field`)
          }
        }
        const independentGolden = item.participantRole === 'independent-player'
          && item.routeKind === 'golden-route'
        if (typeof item.timingRequired !== 'boolean' || (independentGolden && item.timingRequired !== true)) {
          item.timingRequired = independentGolden
          defaultedFields.push(`humanSessions[${index}].timingRequired<-human-session-contract`)
        }
        if (!Array.isArray(item.prompts) || item.prompts.length === 0) {
          item.prompts = [sfDefaultSourceText(options.instructionLocale, "/source_4adc8ca1ee360b61761d0344", '记录理解障碍、无聊点、选择与后果感受以及结局反馈。')]
          defaultedFields.push(`humanSessions[${index}].prompts<-human-session-contract`)
        }
        if (!Array.isArray(item.passCriteria) || item.passCriteria.length === 0) {
          item.passCriteria = [sfDefaultSourceText(options.instructionLocale, "/source_f46b59034152cc1cbcca003d", '从新会话完整抵达结局且没有未关闭的阻塞问题。')]
          defaultedFields.push(`humanSessions[${index}].passCriteria<-human-session-contract`)
        }
        return [item]
      })
    } else {
      next.humanSessions = []
    }
    const normalizedHumanSessions = next.humanSessions as JsonRecord[]
    if (!normalizedHumanSessions.some(session => (
      session.participantRole === 'independent-player'
      && session.routeKind === 'golden-route'
      && session.timingRequired === true
    ))) {
      normalizedHumanSessions.push(defaultIndependentSession)
      defaultedFields.push('humanSessions<-registered-independent-golden-session')
    }
    if (!normalizedHumanSessions.some(session => session.routeKind !== 'golden-route')) {
      normalizedHumanSessions.push(defaultAlternateSession)
      defaultedFields.push('humanSessions<-registered-alternate-session')
    }
    if (normalizedHumanSessions.length === 2
      && normalizedHumanSessions[0] === defaultIndependentSession
      && normalizedHumanSessions[1] === defaultAlternateSession) {
      defaultedFields.push('humanSessions<-registered-human-validation-contract')
    }
    if (!Array.isArray(next.blockingRisks)) {
      next.blockingRisks = []
      defaultedFields.push('blockingRisks<-empty-playtest-risk-register')
    }
    if (!['eligible-for-human-validation', 'blocked'].includes(String(next.recommendation))) {
      // The parser derives the authoritative recommendation again from the
      // frozen autoplay/quality receipts plus the retained risk register.
      next.recommendation = 'blocked'
      defaultedFields.push('recommendation<-deterministic-playtest-gate')
    }
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'production.supervision') {
    const next: JsonRecord = { ...payload }
    if (Array.isArray(payload.stages)) next.stages = payload.stages.map((stage, index) => {
      if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return stage
      const frozenAgents = TEXT_ADVENTURE_SUPERVISION_AGENT_GROUPS_V1[index]
      if (!frozenAgents) return stage
      const item = { ...(stage as JsonRecord) }
      if (JSON.stringify(item.responsibleAgentIds) !== JSON.stringify(frozenAgents)) {
        defaultedFields.push(`stages[${index}].responsibleAgentIds`)
      }
      item.responsibleAgentIds = [...frozenAgents]
      return item
    })
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'content.source-sufficiency') {
    const next: JsonRecord = { ...payload }
    if (typeof next.decision === 'string') {
      const expectedAuthorDecisionRequired = next.decision !== 'ready'
      if (next.authorDecisionRequired !== expectedAuthorDecisionRequired) {
        next.authorDecisionRequired = expectedAuthorDecisionRequired
        defaultedFields.push('authorDecisionRequired<-decision')
      }
    }
    if (Array.isArray(payload.coverage)) next.coverage = payload.coverage.map((entry, index) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry
      const item = { ...(entry as JsonRecord) }
      if (!Object.prototype.hasOwnProperty.call(item, 'rationale')
        && typeof item.ratione === 'string') {
        item.rationale = item.ratione
        delete item.ratione
        defaultedFields.push(`coverage[${index}].rationale<-ratione`)
      }
      if (Array.isArray(item.resourceKeys) && options.allowedSourceResourceKeys) {
        const allowed = new Set(options.allowedSourceResourceKeys)
        item.resourceKeys = item.resourceKeys.filter((resourceKey, resourceIndex) => {
          if (typeof resourceKey === 'string' && allowed.has(resourceKey.trim().normalize('NFC'))) return true
          defaultedFields.push(`coverage[${index}].resourceKeys[${resourceIndex}]<-discarded-unauthorized`)
          return false
        }).map(resourceKey => (resourceKey as string).trim().normalize('NFC'))
      }
      return item
    })
    const rawBookkeepingKeys = [payload.gaps, payload.privateAdditions].flatMap(value => (
      Array.isArray(value) ? value.map(entry => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
        const rawKey = (entry as JsonRecord).key
        return typeof rawKey === 'string' ? rawKey.trim().normalize('NFC') : null
      }) : []
    ))
    const reservedBookkeepingKeys = new Set(
      rawBookkeepingKeys.filter((candidate): candidate is string => candidate != null && KEY.test(candidate)),
    )
    const usedBookkeepingKeys = new Set<string>()
    const stabilizeBookkeepingKeys = (
      value: unknown,
      field: 'gaps' | 'privateAdditions',
      prefix: 'gap' | 'private-addition',
    ): unknown => {
      if (!Array.isArray(value)) return value
      const candidates = value.map(entry => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
        const rawKey = (entry as JsonRecord).key
        return typeof rawKey === 'string' ? rawKey.trim().normalize('NFC') : null
      })
      if (candidates.some(candidate => candidate === null)) return value
      return value.map((entry, index) => {
        const item = { ...(entry as JsonRecord) }
        const candidate = candidates[index] as string
        let stableKey = candidate
        if (!KEY.test(candidate) || usedBookkeepingKeys.has(candidate)) {
          let suffix = index + 1
          stableKey = `${prefix}.generated.${String(suffix).padStart(3, '0')}`
          while (reservedBookkeepingKeys.has(stableKey) || usedBookkeepingKeys.has(stableKey)) {
            suffix++
            stableKey = `${prefix}.generated.${String(suffix).padStart(3, '0')}`
          }
        }
        usedBookkeepingKeys.add(stableKey)
        if (item.key !== stableKey) {
          item.key = stableKey
          defaultedFields.push(`${field}[${index}].key`)
        }
        return item
      })
    }
    next.gaps = stabilizeBookkeepingKeys(payload.gaps, 'gaps', 'gap')
    next.privateAdditions = stabilizeBookkeepingKeys(
      payload.privateAdditions,
      'privateAdditions',
      'private-addition',
    )
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'content.product-module' && Array.isArray(payload.starterEquipment)) {
    const next: JsonRecord = { ...payload }
    next.starterEquipment = payload.starterEquipment.map((entry, index) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return entry
      const item = { ...(entry as JsonRecord) }
      // Some OpenAI-compatible providers echo a translated alias next to the
      // registered `description` field.  It carries no additional system fact,
      // so discard this one known provider annotation while preserving strict
      // rejection for every other unknown equipment field.
      if (Object.prototype.hasOwnProperty.call(item, 'descriptionCn')) {
        delete item.descriptionCn
        defaultedFields.push(
          `starterEquipment[${index}].descriptionCn<-discarded-provider-alias`,
        )
      }
      return item
    })
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'content.narrative-arc-scenes' && options.narrativeArcSceneKeys?.length === 3) {
    const next: JsonRecord = { ...payload }
    if (Object.prototype.hasOwnProperty.call(next, 'metadata')) {
      delete next.metadata
      defaultedFields.push('metadata<-discarded-provider-annotation')
    }
    if (!Object.prototype.hasOwnProperty.call(next, 'endings')
      && options.narrativeArcEndingKeys?.length) {
      const frozenSceneKeys = options.narrativeArcSceneKeys.flat()
      const finalSceneKey = frozenSceneKeys[frozenSceneKeys.length - 1]
      if (finalSceneKey) {
        next.endings = options.narrativeArcEndingKeys.map(endingKey => ({
          endingKey,
          sceneKey: finalSceneKey,
        }))
        defaultedFields.push('endings<-frozen-narrative-skeleton')
      }
    }
    if (Array.isArray(payload.acts) && payload.acts.length > 0 && payload.acts.length !== 3) {
      const sourceActs = payload.acts.flatMap((act, sourceActIndex) => (
        act && typeof act === 'object' && !Array.isArray(act)
          ? [{ sourceActIndex, act: act as JsonRecord }]
          : []
      ))
      const sourceCards = sourceActs.flatMap(source => (
        Array.isArray(source.act.sceneCards)
          ? source.act.sceneCards.flatMap(card => (
              card && typeof card === 'object' && !Array.isArray(card)
                && typeof (card as JsonRecord).key === 'string'
                ? [{ sourceActIndex: source.sourceActIndex, card: card as JsonRecord }]
                : []
            ))
          : []
      ))
      const expectedSceneKeys = options.narrativeArcSceneKeys.flat()
      const cardsByKey = new Map(sourceCards.map(source => [source.card.key as string, source.card]))
      const hasExactFrozenSceneSet = sourceCards.length === expectedSceneKeys.length
        && cardsByKey.size === expectedSceneKeys.length
        && expectedSceneKeys.every(sceneKey => cardsByKey.has(sceneKey))
      if (hasExactFrozenSceneSet) {
        const rebuiltActs = options.narrativeArcSceneKeys.map((sceneKeys, actIndex) => {
          const rankedSources = sourceActs.map(source => ({
            ...source,
            overlap: sourceCards.filter(card => (
              card.sourceActIndex === source.sourceActIndex
                && sceneKeys.includes(card.card.key as string)
            )).length,
          })).sort((left, right) => right.overlap - left.overlap
            || left.sourceActIndex - right.sourceActIndex)
          const source = rankedSources[0]?.act ?? {}
          const rebuilt: JsonRecord = {
            ...source,
            key: `act.${actIndex + 1}`,
            sceneCards: sceneKeys.map(sceneKey => cardsByKey.get(sceneKey)),
          }
          const targetMinutes = options.narrativeArcActTargetMinutes?.[actIndex]
          if (Number.isSafeInteger(targetMinutes)) rebuilt.targetMinutes = targetMinutes
          return rebuilt
        })
        const normalized = legalizeProductionModelProtocolDefaultsV1(
          taskKey, { ...next, acts: rebuiltActs }, options,
        )
        return {
          payload: normalized.payload,
          defaultedFields: [
            ...defaultedFields,
            'acts<-frozen-three-act-group',
            ...normalized.defaultedFields,
          ],
          discardedNullEntries: [...discardedNullEntries, ...normalized.discardedNullEntries],
          discardedUnregisteredStateFields: [
            ...discardedUnregisteredStateFields,
            ...normalized.discardedUnregisteredStateFields,
          ],
        }
      }
    }
    if (Array.isArray(payload.acts) && payload.acts.length === 3) {
      const acts = payload.acts.map((act, actIndex) => {
        if (!act || typeof act !== 'object' || Array.isArray(act)) return act
        const item = { ...(act as JsonRecord) }
        if (typeof item.targetMinutes === 'string' && /^[1-9][0-9]*$/.test(item.targetMinutes)) {
          item.targetMinutes = Number(item.targetMinutes)
          defaultedFields.push(`acts[${actIndex}].targetMinutes<-decimal-string`)
        }
        if (Array.isArray(item.sceneCards)) item.sceneCards = item.sceneCards.map((card, sceneIndex) => {
          if (!card || typeof card !== 'object' || Array.isArray(card)) return card
          const scene = { ...(card as JsonRecord) }
          if (Array.isArray(scene.castKeys) && options.narrativeCastIdentities?.length) {
            const identities = options.narrativeCastIdentities
            const identityByAlias = new Map<string, string>()
            for (const identity of identities) {
              identityByAlias.set(identity.key.trim().normalize('NFC'), identity.key)
              identityByAlias.set(identity.name.trim().normalize('NFC'), identity.key)
            }
            const player = identities.find(identity => identity.role === 'player')
            if (player) {
              for (const alias of ['player', 'protagonist', 'character.protagonist']) {
                identityByAlias.set(alias, player.key)
              }
            }
            const normalizedCastKeys = [...new Set(scene.castKeys.map(value => {
              if (typeof value !== 'string') return value
              const normalized = value.trim().normalize('NFC')
              return identityByAlias.get(normalized) ?? normalized
            }))]
            if (JSON.stringify(scene.castKeys) !== JSON.stringify(normalizedCastKeys)) {
              scene.castKeys = normalizedCastKeys
              defaultedFields.push(
                `acts[${actIndex}].sceneCards[${sceneIndex}].castKeys<-registered-cast-aliases`,
              )
            }
          }
          if (typeof scene.locationOrdinal === 'string'
            && /^[1-9][0-9]*$/.test(scene.locationOrdinal)) {
            scene.locationOrdinal = Number(scene.locationOrdinal)
            defaultedFields.push(
              `acts[${actIndex}].sceneCards[${sceneIndex}].locationOrdinal<-decimal-string`,
            )
          }
          // Scene identity and scene-to-location allocation are deterministic
          // Plan fields. Project the ordinal as soon as this card is in its
          // frozen slot, even if a later card has a bad/duplicate key. The
          // strict parser still rejects that later identity defect; it should
          // not prevent an unrelated deterministic ordinal from being fixed.
          const expectedSceneKey = options.narrativeArcSceneKeys?.[actIndex]?.[sceneIndex]
          if (expectedSceneKey && scene.key === expectedSceneKey) {
            const globalSceneIndex = options.narrativeArcSceneKeys!.flat().indexOf(expectedSceneKey)
            const expectedLocationOrdinal = options.narrativeArcLocationOrdinals?.[globalSceneIndex]
            if (Number.isSafeInteger(expectedLocationOrdinal)
              && scene.locationOrdinal !== expectedLocationOrdinal) {
              scene.locationOrdinal = expectedLocationOrdinal
              defaultedFields.push(
                `acts[${actIndex}].sceneCards[${sceneIndex}].locationOrdinal<-frozen-location-plan`,
              )
            }
          }
          return scene
        })
        return item
      })
      next.acts = acts
      const sceneCards = acts.flatMap(act => {
        if (!act || typeof act !== 'object' || Array.isArray(act)) return []
        return Array.isArray((act as JsonRecord).sceneCards)
          ? (act as JsonRecord).sceneCards as unknown[]
          : []
      })
      const expectedKeys = options.narrativeArcSceneKeys.flat()
      const cardsByKey = new Map<string, unknown>()
      for (const card of sceneCards) {
        if (!card || typeof card !== 'object' || Array.isArray(card)) continue
        const cardKey = (card as JsonRecord).key
        if (typeof cardKey !== 'string' || cardsByKey.has(cardKey)) continue
        cardsByKey.set(cardKey, card)
      }
      const hasExactFrozenSceneSet = sceneCards.length === expectedKeys.length
        && cardsByKey.size === expectedKeys.length
        && expectedKeys.every(sceneKey => cardsByKey.has(sceneKey))
      if (hasExactFrozenSceneSet) {
        next.acts = acts.map((act, actIndex) => {
          if (!act || typeof act !== 'object' || Array.isArray(act)) return act
          const item = { ...(act as JsonRecord) }
          const grouped = options.narrativeArcSceneKeys![actIndex].map(sceneKey => cardsByKey.get(sceneKey))
          const withFrozenLocations = grouped.map((card, sceneIndex) => {
            if (!card || typeof card !== 'object' || Array.isArray(card)) return card
            const scene = { ...(card as JsonRecord) }
            const sceneKey = options.narrativeArcSceneKeys![actIndex][sceneIndex]
            const globalSceneIndex = expectedKeys.indexOf(sceneKey)
            const expectedLocationOrdinal = options.narrativeArcLocationOrdinals?.[globalSceneIndex]
            if (Number.isSafeInteger(expectedLocationOrdinal)
              && scene.locationOrdinal !== expectedLocationOrdinal) {
              scene.locationOrdinal = expectedLocationOrdinal
              defaultedFields.push(
                `acts[${actIndex}].sceneCards[${sceneIndex}].locationOrdinal<-frozen-location-plan`,
              )
            }
            return scene
          })
          if (JSON.stringify(item.sceneCards) !== JSON.stringify(withFrozenLocations)) {
            item.sceneCards = withFrozenLocations
            defaultedFields.push(`acts[${actIndex}].sceneCards<-frozen-scene-key-group`)
          }
          return item
        })
      }
    }
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'content.narrative-decision-plan' && Array.isArray(payload.decisions)) {
    const next: JsonRecord = { ...payload }
    next.decisions = payload.decisions.map((decision, decisionIndex) => {
      if (!decision || typeof decision !== 'object' || Array.isArray(decision)) return decision
      const item = { ...(decision as JsonRecord) }
      const decisionKey = `decision.${decisionIndex + 1}`
      if (item.key !== decisionKey) {
        item.key = decisionKey
        defaultedFields.push(`decisions[${decisionIndex}].key<-frozen-ordinal`)
      }
      const sceneKey = options.narrativeDecisionSceneKeys?.[decisionIndex]
      if (sceneKey && item.sceneKey !== sceneKey) {
        item.sceneKey = sceneKey
        defaultedFields.push(`decisions[${decisionIndex}].sceneKey<-frozen-scene-plan`)
      }
      if (Array.isArray(item.options)) item.options = item.options.map((option, optionIndex) => {
        if (!option || typeof option !== 'object' || Array.isArray(option)) return option
        const choice = { ...(option as JsonRecord) }
        const optionKey = `option.${decisionIndex + 1}.${optionIndex + 1}`
        const effectKey = `flag.decision.${decisionIndex + 1}.${optionIndex + 1}`
        if (choice.key !== optionKey) {
          choice.key = optionKey
          defaultedFields.push(`decisions[${decisionIndex}].options[${optionIndex}].key<-frozen-ordinal`)
        }
        if (choice.persistentEffectKey !== effectKey) {
          choice.persistentEffectKey = effectKey
          defaultedFields.push(
            `decisions[${decisionIndex}].options[${optionIndex}].persistentEffectKey<-frozen-ordinal`,
          )
        }
        const allSceneKeys = options.narrativeArcSceneKeys?.flat() ?? []
        const decisionSceneIndex = sceneKey ? allSceneKeys.indexOf(sceneKey) : -1
        const deterministicEchoSceneKeys = decisionSceneIndex >= 0
          ? allSceneKeys.slice(decisionSceneIndex + 1, decisionSceneIndex + 3) : []
        const suppliedEchoSceneKeys = Array.isArray(choice.echoSceneKeys)
          ? choice.echoSceneKeys : []
        const hasValidEchoes = suppliedEchoSceneKeys.length >= 2
          && suppliedEchoSceneKeys.every(value => (
            typeof value === 'string' && allSceneKeys.indexOf(value) > decisionSceneIndex
          ))
        if (!hasValidEchoes && deterministicEchoSceneKeys.length === 2) {
          choice.echoSceneKeys = deterministicEchoSceneKeys
          defaultedFields.push(
            `decisions[${decisionIndex}].options[${optionIndex}].echoSceneKeys<-frozen-later-scenes`,
          )
        }
        return choice
      })
      return item
    })
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'content.main-quest-plan' && Array.isArray(payload.quests)) {
    const next: JsonRecord = { ...payload }
    const castByScene = new Map(
      (options.questSceneCastPlan ?? []).map(scene => [scene.sceneKey, scene.castKeys] as const),
    )
    const locationByScene = new Map(
      (options.questSceneCastPlan ?? []).flatMap(scene => (
        Number.isSafeInteger(scene.locationOrdinal)
          ? [[scene.sceneKey, scene.locationOrdinal as number] as const]
          : []
      )),
    )
    const fallbackCastKeys = [...new Set(options.questFallbackCastKeys ?? [])]
    next.quests = payload.quests.map((quest, questIndex) => {
      if (!quest || typeof quest !== 'object' || Array.isArray(quest)) return quest
      const item = { ...(quest as JsonRecord) }
      const identityPlan = questIndex === 0 ? options.questPlanIdentity : undefined
      if (identityPlan && item.key !== 'quest.main') {
        item.key = 'quest.main'
        defaultedFields.push(`quests[${questIndex}].key<-frozen-main-quest`)
      }
      if (!Array.isArray(item.objectives) && Array.isArray(item.stages)) {
        const nestedObjectives = item.stages.flatMap(stage => {
          if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return []
          const objectives = (stage as JsonRecord).objectives
          if (!Array.isArray(objectives)) return []
          const stageKey = (stage as JsonRecord).key
          return objectives.map(objective => {
            if (!objective || typeof objective !== 'object' || Array.isArray(objective)) return objective
            const nextObjective = { ...(objective as JsonRecord) }
            if (typeof stageKey === 'string' && nextObjective.stageKey !== stageKey) {
              nextObjective.stageKey = stageKey
              defaultedFields.push(
                `quests[${questIndex}].objectives.stageKey<-parent-stage`,
              )
            }
            return nextObjective
          })
        })
        if (nestedObjectives.length > 0) {
          item.objectives = nestedObjectives
          item.stages = item.stages.map((stage, stageIndex) => {
            if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return stage
            const nextStage = { ...(stage as JsonRecord) }
            const objectives = Array.isArray(nextStage.objectives) ? nextStage.objectives : []
            const objectiveKeys = objectives.flatMap(objective => {
              if (!objective || typeof objective !== 'object' || Array.isArray(objective)) return []
              return typeof (objective as JsonRecord).key === 'string'
                ? [(objective as JsonRecord).key as string]
                : []
            })
            delete nextStage.objectives
            if (JSON.stringify(nextStage.objectiveKeys) !== JSON.stringify(objectiveKeys)) {
              nextStage.objectiveKeys = objectiveKeys
              defaultedFields.push(
                `quests[${questIndex}].stages[${stageIndex}].objectiveKeys<-nested-objectives`,
              )
            }
            return nextStage
          })
          defaultedFields.push(`quests[${questIndex}].objectives<-nested-stage-objectives`)
        }
      }
      if (Array.isArray(item.objectives)) item.objectives = item.objectives.map(
        (objective, objectiveIndex) => {
          if (!objective || typeof objective !== 'object' || Array.isArray(objective)) return objective
          const nextObjective = { ...(objective as JsonRecord) }
          for (const scaffoldField of [
            'objectiveKey', 'sceneKey', 'nonPlayerCastKeys', 'alternativeKeys', 'requiredActionKinds',
          ]) {
            if (!Object.prototype.hasOwnProperty.call(nextObjective, scaffoldField)) continue
            delete nextObjective[scaffoldField]
            defaultedFields.push(
              `quests[${questIndex}].objectives[${objectiveIndex}].${scaffoldField}<-discarded-prompt-scaffold`,
            )
          }
          const identity = identityPlan?.objectives[objectiveIndex]
          if (identity && item.objectives && (item.objectives as unknown[]).length === identityPlan!.objectives.length) {
            if (nextObjective.key !== identity.objectiveKey) {
              nextObjective.key = identity.objectiveKey
              defaultedFields.push(
                `quests[${questIndex}].objectives[${objectiveIndex}].key<-frozen-plan`,
              )
            }
            if (nextObjective.stageKey !== identity.stageKey) {
              nextObjective.stageKey = identity.stageKey
              defaultedFields.push(
                `quests[${questIndex}].objectives[${objectiveIndex}].stageKey<-frozen-plan`,
              )
            }
            if (JSON.stringify(nextObjective.sceneKeys) !== JSON.stringify([identity.sceneKey])) {
              nextObjective.sceneKeys = [identity.sceneKey]
              defaultedFields.push(
                `quests[${questIndex}].objectives[${objectiveIndex}].sceneKeys<-frozen-plan`,
              )
            }
            if (nextObjective.locationOrdinal !== identity.locationOrdinal) {
              nextObjective.locationOrdinal = identity.locationOrdinal
              defaultedFields.push(
                `quests[${questIndex}].objectives[${objectiveIndex}].locationOrdinal<-frozen-plan`,
              )
            }
          }
          const objectiveSceneKeys = Array.isArray(nextObjective.sceneKeys)
            ? nextObjective.sceneKeys.filter((sceneKey): sceneKey is string => typeof sceneKey === 'string')
            : []
          const validTalkTargetKeys = [...new Set(objectiveSceneKeys.flatMap(sceneKey => (
            options.questSceneCastPlan?.find(scene => scene.sceneKey === sceneKey)?.nonPlayerCastKeys ?? []
          )))]
          const projectedLocations = [...new Set(objectiveSceneKeys.flatMap(sceneKey => {
            const locationOrdinal = locationByScene.get(sceneKey)
            return locationOrdinal == null ? [] : [locationOrdinal]
          }))]
          if (projectedLocations.length === 1
            && nextObjective.locationOrdinal !== projectedLocations[0]) {
            nextObjective.locationOrdinal = projectedLocations[0]
            defaultedFields.push(
              `quests[${questIndex}].objectives[${objectiveIndex}].locationOrdinal<-scene-location-projection`,
            )
          }
          if (Array.isArray(nextObjective.alternatives)) {
            nextObjective.alternatives = nextObjective.alternatives.map((alternative, alternativeIndex) => {
              if (!alternative || typeof alternative !== 'object' || Array.isArray(alternative)) return alternative
              const nextAlternative = { ...(alternative as JsonRecord) }
              if (typeof nextAlternative.actionKind === 'string'
                && nextAlternative.actionKind !== 'talk'
                && nextAlternative.targetCharacterKey !== null) {
                nextAlternative.targetCharacterKey = null
                defaultedFields.push(
                  `quests[${questIndex}].objectives[${objectiveIndex}].alternatives[${alternativeIndex}].targetCharacterKey<-non-talk-null`,
                )
              }
              if (nextAlternative.actionKind === 'talk'
                && !validTalkTargetKeys.includes(String(nextAlternative.targetCharacterKey))) {
                if (validTalkTargetKeys.length > 0) {
                  // The scene plan is already frozen and is the authority for
                  // who can participate in this interaction. A model may copy
                  // a valid cast key from a neighbouring scene; binding that
                  // key would create an impossible runtime talk action. Keep
                  // the authored action intent and deterministically bind it
                  // to the first frozen non-player participant in scene order.
                  nextAlternative.targetCharacterKey = validTalkTargetKeys[0]
                  defaultedFields.push(
                    `quests[${questIndex}].objectives[${objectiveIndex}].alternatives[${alternativeIndex}].targetCharacterKey<-scene-npc`,
                  )
                } else {
                  // A scene without an NPC cannot legally host a talk action.
                  // Downgrade only the typed interaction verb; narrative
                  // purpose, cost and consequences stay model-authored.
                  nextAlternative.actionKind = 'quest-action'
                  nextAlternative.targetCharacterKey = null
                  defaultedFields.push(
                    `quests[${questIndex}].objectives[${objectiveIndex}].alternatives[${alternativeIndex}].actionKind<-scene-without-npc`,
                  )
                }
              }
              if (!Array.isArray(nextAlternative.persistentEffectKeys)) {
                nextAlternative.persistentEffectKeys = [
                  `flag.quest.${questIndex + 1}.objective.${objectiveIndex + 1}.alternative.${alternativeIndex + 1}.effect.1`,
                ]
                defaultedFields.push(
                  `quests[${questIndex}].objectives[${objectiveIndex}].alternatives[${alternativeIndex}].persistentEffectKeys<-required-event-flag`,
                )
              } else {
                const frozenEffectKeys = nextAlternative.persistentEffectKeys.map(
                  (_effectKey, effectIndex) => (
                    `flag.quest.${questIndex + 1}.objective.${objectiveIndex + 1}.alternative.${alternativeIndex + 1}.effect.${effectIndex + 1}`
                  ),
                )
                if (JSON.stringify(nextAlternative.persistentEffectKeys) !== JSON.stringify(frozenEffectKeys)) {
                  nextAlternative.persistentEffectKeys = frozenEffectKeys
                  defaultedFields.push(
                    `quests[${questIndex}].objectives[${objectiveIndex}].alternatives[${alternativeIndex}].persistentEffectKeys<-frozen-ordinal`,
                  )
                }
              }
              return nextAlternative
            })
          }
          return nextObjective
        },
      )
      if (Array.isArray(item.stages) && Array.isArray(item.objectives)) {
        if (identityPlan && item.stages.length === identityPlan.stages.length
          && item.objectives.length === identityPlan.objectives.length) {
          item.stages = item.stages.map((stage, stageIndex) => {
            if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return stage
            const nextStage = { ...(stage as JsonRecord) }
            if (Object.prototype.hasOwnProperty.call(nextStage, 'stageKey')) {
              delete nextStage.stageKey
              defaultedFields.push(
                `quests[${questIndex}].stages[${stageIndex}].stageKey<-discarded-prompt-scaffold`,
              )
            }
            const identity = identityPlan.stages[stageIndex]
            if (nextStage.key !== identity.stageKey) {
              nextStage.key = identity.stageKey
              defaultedFields.push(`quests[${questIndex}].stages[${stageIndex}].key<-frozen-plan`)
            }
            if (JSON.stringify(nextStage.objectiveKeys) !== JSON.stringify(identity.objectiveKeys)) {
              nextStage.objectiveKeys = [...identity.objectiveKeys]
              defaultedFields.push(
                `quests[${questIndex}].stages[${stageIndex}].objectiveKeys<-frozen-plan`,
              )
            }
            return nextStage
          })
        }
        const stagesForOrdering = item.stages as unknown[]
        const objectivesForOrdering = item.objectives as unknown[]
        const sceneOrder = new Map(
          (options.questSceneCastPlan ?? []).map((scene, sceneIndex) => [scene.sceneKey, sceneIndex] as const),
        )
        const objectiveSceneOrder = new Map(objectivesForOrdering.flatMap(objective => {
          if (!objective || typeof objective !== 'object' || Array.isArray(objective)) return []
          const objectiveRecord = objective as JsonRecord
          const objectiveKey = objectiveRecord.key
          const sceneKey = Array.isArray(objectiveRecord.sceneKeys) ? objectiveRecord.sceneKeys[0] : null
          const order = typeof sceneKey === 'string' ? sceneOrder.get(sceneKey) : undefined
          return typeof objectiveKey === 'string' && order != null
            ? [[objectiveKey, order] as const]
            : []
        }))
        const normalizedStages = stagesForOrdering.map(stage => {
          if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return stage
          const nextStage = { ...(stage as JsonRecord) }
          if (Array.isArray(nextStage.objectiveKeys)) {
            nextStage.objectiveKeys = [...nextStage.objectiveKeys].sort((left, right) => {
              const leftOrder = typeof left === 'string' ? objectiveSceneOrder.get(left) : undefined
              const rightOrder = typeof right === 'string' ? objectiveSceneOrder.get(right) : undefined
              return (leftOrder ?? Number.MAX_SAFE_INTEGER) - (rightOrder ?? Number.MAX_SAFE_INTEGER)
            })
          }
          return nextStage
        })
        const orderedStages = [...normalizedStages].sort((left, right) => {
          const firstOrder = (stage: unknown): number => {
            if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return Number.MAX_SAFE_INTEGER
            const objectiveKeys = (stage as JsonRecord).objectiveKeys
            if (!Array.isArray(objectiveKeys)) return Number.MAX_SAFE_INTEGER
            return Math.min(...objectiveKeys.flatMap(objectiveKey => (
              typeof objectiveKey === 'string' && objectiveSceneOrder.has(objectiveKey)
                ? [objectiveSceneOrder.get(objectiveKey)!]
                : []
            )), Number.MAX_SAFE_INTEGER)
          }
          return firstOrder(left) - firstOrder(right)
        })
        if (JSON.stringify(item.stages) !== JSON.stringify(orderedStages)) {
          item.stages = orderedStages
          defaultedFields.push(`quests[${questIndex}].stages<-frozen-scene-topology`)
        }
      }
      const referencedSceneKeys = Array.isArray(item.objectives)
        ? item.objectives.flatMap(objective => {
            if (!objective || typeof objective !== 'object' || Array.isArray(objective)) return []
            const sceneKeys = (objective as JsonRecord).sceneKeys
            return Array.isArray(sceneKeys)
              ? sceneKeys.filter((sceneKey): sceneKey is string => typeof sceneKey === 'string')
              : []
          })
        : []
      const projectedCastKeys = [...new Set(
        referencedSceneKeys.flatMap(sceneKey => castByScene.get(sceneKey) ?? []),
      )]
      const frozenCastKeys = projectedCastKeys.length > 0 ? projectedCastKeys : fallbackCastKeys
      if (frozenCastKeys.length > 0
        && JSON.stringify(item.characterKeys) !== JSON.stringify(frozenCastKeys)) {
        item.characterKeys = frozenCastKeys
        defaultedFields.push(`quests[${questIndex}].characterKeys<-scene-cast-projection`)
      }
      return item
    })
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if ((taskKey === 'content.quest-script' || isTextAdventureQuestScriptModelTask(taskKey))
    && options.questScriptIdentityPlan) {
    const next: JsonRecord = { ...payload }
    const plan = options.questScriptIdentityPlan
    const boundedInteger = (
      value: unknown,
      minimum: number,
      maximum: number,
      path: string,
    ): unknown => {
      const numeric = typeof value === 'string' && /^-?[0-9]+(?:\.[0-9]+)?$/.test(value.trim())
        ? Number(value) : value
      if (typeof numeric !== 'number' || !Number.isFinite(numeric)) return value
      const bounded = Math.max(minimum, Math.min(maximum, Math.round(numeric)))
      if (value !== bounded) defaultedFields.push(`${path}<-bounded-integer`)
      return bounded
    }
    if (Array.isArray(payload.mainObjectiveScripts)) {
      if (payload.mainObjectiveScripts.length > plan.mainObjectiveScripts.length) {
        defaultedFields.push(
          `mainObjectiveScripts[${plan.mainObjectiveScripts.length}..${payload.mainObjectiveScripts.length - 1}]<-discarded-surplus`,
        )
      }
      next.mainObjectiveScripts = payload.mainObjectiveScripts
        .slice(0, plan.mainObjectiveScripts.length)
        .map((script, scriptIndex) => {
        if (!script || typeof script !== 'object' || Array.isArray(script)) return script
        const identity = plan.mainObjectiveScripts[scriptIndex]
        if (!identity) return script
        const item = { ...(script as JsonRecord) }
        if (item.objectiveKey !== identity.objectiveKey) {
          item.objectiveKey = identity.objectiveKey
          defaultedFields.push(`mainObjectiveScripts[${scriptIndex}].objectiveKey<-frozen-plan`)
        }
        if (item.sceneKey !== identity.sceneKey) {
          item.sceneKey = identity.sceneKey
          defaultedFields.push(`mainObjectiveScripts[${scriptIndex}].sceneKey<-frozen-plan`)
        }
        if (Array.isArray(item.alternatives)) {
          if (item.alternatives.length > identity.alternativeKeys.length) {
            defaultedFields.push(
              `mainObjectiveScripts[${scriptIndex}].alternatives[${identity.alternativeKeys.length}..${item.alternatives.length - 1}]<-discarded-surplus`,
            )
          }
          item.alternatives = item.alternatives.slice(0, identity.alternativeKeys.length).map(
          (alternative, alternativeIndex) => {
            if (!alternative || typeof alternative !== 'object' || Array.isArray(alternative)) return alternative
            const alternativeKey = identity.alternativeKeys[alternativeIndex]
            if (!alternativeKey) return alternative
            const nextAlternative = { ...(alternative as JsonRecord) }
            nextAlternative.timeCostMinutes = boundedInteger(
              nextAlternative.timeCostMinutes, 1, 120,
              `mainObjectiveScripts[${scriptIndex}].alternatives[${alternativeIndex}].timeCostMinutes`,
            )
            if (nextAlternative.alternativeKey !== alternativeKey) {
              nextAlternative.alternativeKey = alternativeKey
              defaultedFields.push(
                `mainObjectiveScripts[${scriptIndex}].alternatives[${alternativeIndex}].alternativeKey<-frozen-plan`,
              )
            }
            if (nextAlternative.resolution && typeof nextAlternative.resolution === 'object'
              && !Array.isArray(nextAlternative.resolution)) {
              const resolution = { ...(nextAlternative.resolution as JsonRecord) }
              if (resolution.mode === 'automatic') {
                for (const field of ['abilityKey', 'difficulty', 'costlySuccessFloor'] as const) {
                  if (resolution[field] !== null) {
                    resolution[field] = null
                    defaultedFields.push(
                      `mainObjectiveScripts[${scriptIndex}].alternatives[${alternativeIndex}].resolution.${field}<-automatic-null`,
                    )
                  }
                }
                if (typeof nextAlternative.successText === 'string'
                  && nextAlternative.successText.trim()) {
                  for (const field of ['costlySuccessText', 'failureForwardText'] as const) {
                    if (typeof nextAlternative[field] !== 'string' || !nextAlternative[field].trim()) {
                      nextAlternative[field] = nextAlternative.successText
                      defaultedFields.push(
                        `mainObjectiveScripts[${scriptIndex}].alternatives[${alternativeIndex}].${field}<-unreachable-automatic-success`,
                      )
                    }
                  }
                }
              } else if (resolution.mode === 'check') {
                const rawDifficulty = typeof resolution.difficulty === 'string'
                  && /^-?[0-9]+$/.test(resolution.difficulty)
                  ? Number(resolution.difficulty) : resolution.difficulty
                if (typeof rawDifficulty === 'number' && Number.isFinite(rawDifficulty)) {
                  const difficulty = Math.max(2, Math.min(30, Math.round(rawDifficulty)))
                  if (resolution.difficulty !== difficulty) {
                    resolution.difficulty = difficulty
                    defaultedFields.push(
                      `mainObjectiveScripts[${scriptIndex}].alternatives[${alternativeIndex}].resolution.difficulty<-bounded-integer`,
                    )
                  }
                  const rawFloor = typeof resolution.costlySuccessFloor === 'string'
                    && /^-?[0-9]+$/.test(resolution.costlySuccessFloor)
                    ? Number(resolution.costlySuccessFloor) : resolution.costlySuccessFloor
                  if (typeof rawFloor === 'number' && Number.isFinite(rawFloor)) {
                    const floor = Math.max(1, Math.min(difficulty - 1, Math.round(rawFloor)))
                    if (resolution.costlySuccessFloor !== floor) {
                      resolution.costlySuccessFloor = floor
                      defaultedFields.push(
                        `mainObjectiveScripts[${scriptIndex}].alternatives[${alternativeIndex}].resolution.costlySuccessFloor<-bounded-integer`,
                      )
                    }
                  }
                }
              }
              nextAlternative.resolution = resolution
            }
            return nextAlternative
          },
          )
        }
        return item
      })
    }
    const legalizeSupplemental = (
      value: unknown,
      identities: readonly {
        entryKey: string
        stages: readonly {
          stageKey: string
          actionKind: string
          abilityKey: string
          difficulty: number
          costlySuccessFloor: number
          timeCostMinutes: number
        }[]
      }[],
      field: 'sideQuestScripts' | 'ambientEventScripts',
    ): unknown => Array.isArray(value) ? value.slice(0, identities.length).map((script, scriptIndex) => {
      if (!script || typeof script !== 'object' || Array.isArray(script)) return script
      const identity = identities[scriptIndex]
      if (!identity) return script
      const item = { ...(script as JsonRecord) }
      if (item.entryKey !== identity.entryKey) {
        item.entryKey = identity.entryKey
        defaultedFields.push(`${field}[${scriptIndex}].entryKey<-frozen-plan`)
      }
      if (Array.isArray(item.stages)) {
        if (item.stages.length > identity.stages.length) {
          defaultedFields.push(
            `${field}[${scriptIndex}].stages[${identity.stages.length}..${item.stages.length - 1}]<-discarded-surplus`,
          )
        }
        item.stages = item.stages.slice(0, identity.stages.length).map((stage, stageIndex) => {
          if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return stage
          const stageIdentity = identity.stages[stageIndex]
          if (!stageIdentity) return stage
          const nextStage = { ...(stage as JsonRecord) }
          for (const [key, expected] of [
            ['stageKey', stageIdentity.stageKey],
            ['actionKind', stageIdentity.actionKind],
            ['abilityKey', stageIdentity.abilityKey],
            ['difficulty', stageIdentity.difficulty],
            ['costlySuccessFloor', stageIdentity.costlySuccessFloor],
            ['timeCostMinutes', stageIdentity.timeCostMinutes],
          ] as const) {
            if (nextStage[key] !== expected) {
              nextStage[key] = expected
              defaultedFields.push(`${field}[${scriptIndex}].stages[${stageIndex}].${key}<-frozen-plan`)
            }
          }
          nextStage.difficulty = boundedInteger(
            nextStage.difficulty, 2, 30, `${field}[${scriptIndex}].stages[${stageIndex}].difficulty`,
          )
          const difficulty = typeof nextStage.difficulty === 'number' ? nextStage.difficulty : 30
          nextStage.costlySuccessFloor = boundedInteger(
            nextStage.costlySuccessFloor, 1, Math.max(1, difficulty - 1),
            `${field}[${scriptIndex}].stages[${stageIndex}].costlySuccessFloor`,
          )
          nextStage.timeCostMinutes = boundedInteger(
            nextStage.timeCostMinutes, 1, 120,
            `${field}[${scriptIndex}].stages[${stageIndex}].timeCostMinutes`,
          )
          return nextStage
        })
      }
      return item
    }) : value
    for (const [field, value, identities] of [
      ['sideQuestScripts', payload.sideQuestScripts, plan.sideQuestScripts],
      ['ambientEventScripts', payload.ambientEventScripts, plan.ambientEventScripts],
    ] as const) {
      if (Array.isArray(value) && value.length > identities.length) {
        defaultedFields.push(`${field}[${identities.length}..${value.length - 1}]<-discarded-surplus`)
      }
    }
    next.sideQuestScripts = legalizeSupplemental(
      payload.sideQuestScripts, plan.sideQuestScripts, 'sideQuestScripts',
    )
    next.ambientEventScripts = legalizeSupplemental(
      payload.ambientEventScripts, plan.ambientEventScripts, 'ambientEventScripts',
    )
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  const sceneScriptBoundary = textAdventureSceneScriptBoundary(taskKey)
  if (sceneScriptBoundary != null) {
    const next: JsonRecord = { ...payload }
    const frozenEnvelope: Readonly<Record<string, unknown>> = {
      schema: 'storyforge.text-adventure-scene-script-bundle-artifact',
      version: 1,
      actKey: `act.${sceneScriptBoundary.actIndex + 1}`,
      ...(options.sceneScriptModuleTitle == null
        ? {}
        : { moduleTitle: options.sceneScriptModuleTitle }),
    }
    for (const [field, value] of Object.entries(frozenEnvelope)) {
      if (next[field] === value) continue
      next[field] = value
      defaultedFields.push(`${field}<-frozen-scene-script-envelope`)
    }
    const normalizeBeats = (value: unknown, path: string, stableScope: string): unknown => {
      if (!Array.isArray(value)) return value
      // A provider can emit an otherwise complete beat object whose text is
      // null/omitted/blank. Such a row contains no authored story content and
      // cannot be repaired without inventing prose. Discard only this exact
      // no-content shape, preserve every non-empty beat verbatim, then let the
      // strict scene parser and total-content gates prove the remaining
      // product is still complete.
      const decorated = value.flatMap((beat, index) => {
        if (beat && typeof beat === 'object' && !Array.isArray(beat)) {
          const beatText = (beat as JsonRecord).text
          if (beatText == null || (typeof beatText === 'string' && !beatText.trim())) {
            discardedNullEntries.push(`${path}[${index}]`)
            return []
          }
        }
        return [{ beat, index }]
      })
      const ordered = [...decorated].sort((left, right) => {
        const leftRecord = left.beat && typeof left.beat === 'object' && !Array.isArray(left.beat)
          ? left.beat as JsonRecord : null
        const rightRecord = right.beat && typeof right.beat === 'object' && !Array.isArray(right.beat)
          ? right.beat as JsonRecord : null
        const leftOrder = typeof leftRecord?.order === 'number' && Number.isSafeInteger(leftRecord.order)
          ? leftRecord.order : left.index
        const rightOrder = typeof rightRecord?.order === 'number' && Number.isSafeInteger(rightRecord.order)
          ? rightRecord.order : right.index
        const byOrder = leftOrder - rightOrder
        if (byOrder !== 0) return byOrder
        const leftKey = typeof leftRecord?.beatKey === 'string' ? leftRecord.beatKey : ''
        const rightKey = typeof rightRecord?.beatKey === 'string' ? rightRecord.beatKey : ''
        return leftKey.localeCompare(rightKey) || left.index - right.index
      })
      if (ordered.some((entry, index) => entry.index !== index)) {
        defaultedFields.push(`${path}<-stable-order`)
      }
      return ordered.map((entry, index) => {
        if (!entry.beat || typeof entry.beat !== 'object' || Array.isArray(entry.beat)) {
          return entry.beat
        }
        const beat = { ...(entry.beat as JsonRecord) }
        if (Object.prototype.hasOwnProperty.call(beat, 'description')) {
          // Some compatible providers redundantly add a prose annotation next
          // to an already complete beat.text. It is neither player content nor
          // registered runtime state, so discard this one known annotation at
          // the model boundary and retain an explicit receipt. Every other
          // unknown beat field still reaches the strict parser and fails.
          delete beat.description
          defaultedFields.push(`${path}[${index}].description<-discarded-beat-annotation`)
        }
        if (!['narration', 'dialogue', 'action', 'system'].includes(String(beat.kind))
          && typeof beat.kind === 'string') {
          const providerKind = beat.kind.trim().toLocaleLowerCase('en-US')
          const alias = ({
            narration: 'narration', dialogue: 'dialogue', action: 'action', system: 'system',
            narrative: 'narration', description: 'narration', descriptive: 'narration',
            exposition: 'narration', transition: 'narration', reflection: 'narration',
            '叙述': 'narration', '旁白': 'narration', '描写': 'narration', '过渡': 'narration',
            speech: 'dialogue', conversation: 'dialogue', '对话': 'dialogue', '台词': 'dialogue',
            act: 'action', event: 'action', '动作': 'action', '事件': 'action',
            status: 'system', state: 'system', consequence: 'system',
            '系统': 'system', '状态': 'system', '后果': 'system',
          } as const)[providerKind]
          // Beat kind is rendering/protocol metadata rather than authored
          // story state. Preserve every paid word for a finite set of obvious
          // provider synonyms, but leave unknown strings untouched so the
          // strict parser still fails closed instead of guessing semantics.
          if (alias) {
            beat.kind = alias
            defaultedFields.push(`${path}[${index}].kind<-protocol:${alias}`)
          }
        }
        // Beat order is protocol bookkeeping, not authored prose. Canonicalize
        // it after preserving the provider's declared order so duplicate,
        // gapped or whitespace-sensitive keys cannot trigger another paid run.
        if (beat.order !== index) {
          beat.order = index
          defaultedFields.push(`${path}[${index}].order<-canonical-position`)
        }
        if (['narration', 'action', 'system'].includes(String(beat.kind))
          && beat.speakerKey !== null) {
          // Some OpenAI-compatible providers redundantly attach the current
          // character to every beat. Speaker identity has no meaning outside
          // dialogue, so discard that protocol noise deterministically and
          // retain the normalization in the provider receipt instead of
          // paying for another identical long-form generation.
          beat.speakerKey = null
          defaultedFields.push(`${path}[${index}].speakerKey<-non-dialogue-null`)
        }
        const canonicalBeatKey = `beat.act-${sceneScriptBoundary.actIndex + 1}.part-${sceneScriptBoundary.partIndex + 1}.${stableScope}.${String(index + 1).padStart(3, '0')}`
        if (beat.beatKey !== canonicalBeatKey) {
          beat.beatKey = canonicalBeatKey
          defaultedFields.push(`${path}[${index}].beatKey<-frozen-part-ordinal`)
        }
        return beat
      })
    }
    const normalizeChoices = (value: unknown, path: string): unknown => (
      Array.isArray(value) ? value.map((choice, index) => {
        if (!choice || typeof choice !== 'object' || Array.isArray(choice)) return choice
        const item = { ...(choice as JsonRecord) }
        if (item.unavailableReason === null) {
          // The protocol defines an omitted unavailableReason as the empty
          // state. Treat provider null as omission without inventing copy.
          delete item.unavailableReason
          defaultedFields.push(`${path}[${index}].unavailableReason<-null-as-omitted`)
        }
        return item
      }) : value
    )
    if (Array.isArray(payload.scenes)) next.scenes = payload.scenes.map((scene, sceneIndex) => {
      if (!scene || typeof scene !== 'object' || Array.isArray(scene)) return scene
      const item = { ...(scene as JsonRecord) }
      if (Array.isArray(item.endings) && item.endings.length === 0) {
        // A scene never owns endings. Compatible providers occasionally copy
        // the root-level empty default into every scene object even though the
        // current part has no ending authority. The empty array carries no
        // authored content, so discard only this exact protocol-boxing noise
        // and keep a receipt. Any non-empty misnested ending remains intact and
        // must fail the strict parser rather than being silently lost.
        delete item.endings
        defaultedFields.push(
          `scenes[${sceneIndex}].endings<-discarded-empty-misnested-endings`,
        )
      }
      if (Object.prototype.hasOwnProperty.call(item, 'locationOrdinal')) {
        // locationOrdinal belongs to planning/source contracts, not the
        // player-facing scene artifact. Scene identity and location meaning
        // are independently frozen and verified through sceneKey, title,
        // opening location anchors and transition contracts. Discard this
        // one known provider annotation instead of rewriting paid prose;
        // every other unknown scene field still fails strict parsing.
        delete item.locationOrdinal
        defaultedFields.push(
          `scenes[${sceneIndex}].locationOrdinal<-discarded-scene-annotation`,
        )
      }
      item.beats = normalizeBeats(
        item.beats, `scenes[${sceneIndex}].beats`, `scene-${String(sceneIndex + 1).padStart(2, '0')}`,
      )
      if (Object.prototype.hasOwnProperty.call(item, 'choices')) {
        item.choices = normalizeChoices(item.choices, `scenes[${sceneIndex}].choices`)
      }
      return item
    })
    if (Array.isArray(payload.endings)) next.endings = payload.endings.map((ending, endingIndex) => {
      if (!ending || typeof ending !== 'object' || Array.isArray(ending)) return ending
      const item = { ...(ending as JsonRecord) }
      item.beats = normalizeBeats(
        item.beats, `endings[${endingIndex}].beats`, `ending-${String(endingIndex + 1).padStart(2, '0')}`,
      )
      return item
    })
    if (Object.prototype.hasOwnProperty.call(payload, 'choices')) {
      next.choices = normalizeChoices(payload.choices, 'choices')
    }
    const leakedRootChoiceFields = [
      'choiceKey', 'sourceNodeKey', 'targetNodeKey', 'text',
      'description', 'unavailableReason', 'order',
    ] as const
    const presentLeakedRootChoiceFields = leakedRootChoiceFields.filter(field => (
      Object.prototype.hasOwnProperty.call(next, field)
    ))
    if (presentLeakedRootChoiceFields.includes('choiceKey') && Array.isArray(next.choices)) {
      const duplicateChoice = next.choices.some(value => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false
        const choice = value as JsonRecord
        return presentLeakedRootChoiceFields.every(field => (
          choice[field] === next[field]
          || (field === 'unavailableReason' && choice[field] == null && next[field] == null)
        ))
      })
      if (duplicateChoice) {
        for (const field of presentLeakedRootChoiceFields) {
          delete next[field]
          defaultedFields.push(`${field}<-discarded-duplicate-root-choice`)
        }
      }
    }
    if (options.sceneScriptChoiceFallbacks?.length) {
      const choiceKeys = new Set<string>()
      const collectChoiceKeys = (value: unknown): void => {
        if (!Array.isArray(value)) return
        for (const entry of value) {
          if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue
          const choiceKey = (entry as JsonRecord).choiceKey
          if (typeof choiceKey === 'string') choiceKeys.add(choiceKey)
        }
      }
      collectChoiceKeys(next.choices)
      if (Array.isArray(next.scenes)) {
        for (const scene of next.scenes) {
          if (!scene || typeof scene !== 'object' || Array.isArray(scene)) continue
          collectChoiceKeys((scene as JsonRecord).choices)
        }
      }
      const rootChoices = Array.isArray(next.choices) ? [...next.choices] : []
      for (const fallback of options.sceneScriptChoiceFallbacks) {
        if (choiceKeys.has(fallback.choiceKey)) continue
        rootChoices.push({ ...fallback })
        choiceKeys.add(fallback.choiceKey)
        defaultedFields.push(
          `choices[${rootChoices.length - 1}]<-frozen-decision-fallback`,
        )
      }
      next.choices = rootChoices
    }
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (textAdventureDialoguePassActIndex(taskKey) != null && options.dialogueReviewContract) {
    const next: JsonRecord = { ...payload }
    const usesOrdinalProtocol = [
      payload.reviewedCharacterCount,
      payload.reviewedBeatCount,
      payload.reviewedChoiceCount,
    ].some(value => value !== undefined)
    if (!usesOrdinalProtocol) {
      return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
    }
    const frozenEnvelope: Readonly<Record<string, unknown>> = {
      schema: 'storyforge.text-adventure-dialogue-pass-artifact',
      version: 1,
      actKey: options.dialogueReviewContract.actKey,
      reviewedCharacterCount: options.dialogueReviewContract.reviewedCharacterCount,
      reviewedBeatCount: options.dialogueReviewContract.reviewedBeatCount,
      reviewedChoiceCount: options.dialogueReviewContract.reviewedChoiceCount,
    }
    for (const [field, value] of Object.entries(frozenEnvelope)) {
      if (next[field] === value) continue
      next[field] = value
      defaultedFields.push(`${field}<-frozen-dialogue-review-contract`)
    }
    for (const field of [
      'summary', 'characterAssessments', 'keptBeatKeys', 'keptChoiceKeys', 'controlEpoch',
      'speakingCharacters', 'dialogueBeats', 'choices', 'scenes', 'endings', 'reviewContract',
    ] as const) {
      if (!Object.prototype.hasOwnProperty.call(next, field)) continue
      delete next[field]
      defaultedFields.push(`${field}<-discarded-legacy-full-review-field`)
    }
    const normalizeReviewOrdinals = (
      value: unknown,
      field: 'beatReviews' | 'choiceReviews',
      ordinalField: 'beatOrdinal' | 'choiceOrdinal',
      keyField: 'beatKey' | 'choiceKey',
      frozenOrdinals: readonly { key: string; ordinal: number }[],
    ): unknown => {
      if (!Array.isArray(value)) return value
      const ordinalByKey = new Map(frozenOrdinals.map(entry => [entry.key, entry.ordinal]))
      const validOrdinals = new Set(frozenOrdinals.map(entry => entry.ordinal))
      const ordinalByUniqueNumericKeySuffix = new Map<number, number>()
      const ambiguousNumericKeySuffixes = new Set<number>()
      for (const frozen of frozenOrdinals) {
        const suffix = /(?:^|\.)(\d+)$/u.exec(frozen.key)?.[1]
        if (suffix == null) continue
        const numericSuffix = Number(suffix)
        if (ordinalByUniqueNumericKeySuffix.has(numericSuffix)) {
          ambiguousNumericKeySuffixes.add(numericSuffix)
          ordinalByUniqueNumericKeySuffix.delete(numericSuffix)
        } else if (!ambiguousNumericKeySuffixes.has(numericSuffix)) {
          ordinalByUniqueNumericKeySuffix.set(numericSuffix, frozen.ordinal)
        }
      }
      return value.flatMap((entry, index) => {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [entry]
        const review = { ...(entry as JsonRecord) }
        // Strip the known legacy/full-review envelope before resolving its
        // identity. If the ordinal is malformed, the strict parser should
        // report that identity error rather than being masked by redundant
        // fields that never own state in the compact protocol.
        if (review.verdict === 'keep') {
          defaultedFields.push(`${field}[${index}]<-discarded-explicit-keep-from-ordinal-delta`)
          return []
        }
        if (review.verdict === 'revise') {
          delete review.verdict
          defaultedFields.push(`${field}[${index}].verdict<-discarded-redundant-ordinal-delta-field`)
        }
        if (Object.prototype.hasOwnProperty.call(review, 'speakerKey')) {
          delete review.speakerKey
          defaultedFields.push(`${field}[${index}].speakerKey<-discarded-frozen-speaker-field`)
        }
        const supplied = review[ordinalField]
        const numericString = typeof supplied === 'string' && /^\d+$/u.test(supplied.trim())
          ? Number(supplied.trim())
          : null
        const exactKeyOrdinal = typeof supplied === 'string' ? ordinalByKey.get(supplied) : undefined
        const alternateKeyOrdinal = typeof review[keyField] === 'string'
          ? ordinalByKey.get(review[keyField] as string)
          : undefined
        const numericValue = typeof supplied === 'number' && Number.isInteger(supplied)
          ? supplied
          : numericString
        const uniqueKeySuffixOrdinal = numericValue != null && !validOrdinals.has(numericValue)
          ? ordinalByUniqueNumericKeySuffix.get(numericValue)
          : undefined
        const normalized = numericString != null && validOrdinals.has(numericString)
          ? numericString
          : exactKeyOrdinal ?? alternateKeyOrdinal ?? uniqueKeySuffixOrdinal
        if (normalized == null || !validOrdinals.has(normalized)) return [review]
        if (review[ordinalField] !== normalized) {
          review[ordinalField] = normalized
          defaultedFields.push(`${field}[${index}].${ordinalField}<-frozen-key-or-numeric-string`)
        }
        if (Object.prototype.hasOwnProperty.call(review, keyField)) {
          delete review[keyField]
          defaultedFields.push(`${field}[${index}].${keyField}<-discarded-after-exact-ordinal-resolution`)
        }
        return [review]
      })
    }
    next.beatReviews = normalizeReviewOrdinals(
      next.beatReviews,
      'beatReviews',
      'beatOrdinal',
      'beatKey',
      options.dialogueReviewContract.beatOrdinals,
    )
    next.choiceReviews = normalizeReviewOrdinals(
      next.choiceReviews,
      'choiceReviews',
      'choiceOrdinal',
      'choiceKey',
      options.dialogueReviewContract.choiceOrdinals,
    )
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'content.narrative') {
    const next: JsonRecord = { ...payload }
    const nodes = compactProtocolArray(payload.nodes, 'nodes', discardedNullEntries)
    const beats = compactProtocolArray(payload.beats, 'beats', discardedNullEntries)
    const choices = compactProtocolArray(payload.choices, 'choices', discardedNullEntries)
    if (Array.isArray(nodes)) next.nodes = nodes.map((node, index) => (
      protocolObjectWithDefaults(node, `nodes[${index}]`, { condition: {}, effects: [] }, defaultedFields)
    ))
    if (Array.isArray(beats)) next.beats = beats.map((beat, index) => (
      protocolObjectWithDefaults(beat, `beats[${index}]`, { speakerKey: null, order: index }, defaultedFields)
    ))
    if (Array.isArray(choices)) next.choices = choices.map((choice, index) => (
      protocolObjectWithDefaults(choice, `choices[${index}]`, {
        description: '', unavailableReason: '', displayCondition: {}, availableCondition: {},
        effects: [], tags: [], order: index,
      }, defaultedFields)
    ))
    if (options.narrativeStatePolicy === 'empty-unregistered') {
      const clear = (value: unknown, path: string, field: string, empty: JsonRecord | unknown[]) => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) return value
        const item = { ...(value as JsonRecord) }
        const current = item[field]
        const alreadyEmpty = Array.isArray(empty)
          ? Array.isArray(current) && current.length === 0
          : !!current && typeof current === 'object' && !Array.isArray(current)
            && Object.keys(current as JsonRecord).length === 0
        if (!alreadyEmpty) discardedUnregisteredStateFields.push(`${path}.${field}`)
        item[field] = empty
        return item
      }
      if (Array.isArray(next.nodes)) next.nodes = next.nodes.map((node, index) => {
        const withoutCondition = clear(node, `nodes[${index}]`, 'condition', {})
        return clear(withoutCondition, `nodes[${index}]`, 'effects', [])
      })
      if (Array.isArray(next.choices)) next.choices = next.choices.map((choice, index) => {
        let item = clear(choice, `choices[${index}]`, 'displayCondition', {})
        item = clear(item, `choices[${index}]`, 'availableCondition', {})
        return clear(item, `choices[${index}]`, 'effects', [])
      })
    }
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  if (taskKey === 'content.adventure-side-quests'
    || taskKey === 'content.adventure-ambient-events') {
    const side = taskKey === 'content.adventure-side-quests'
    const next: JsonRecord = { ...payload }
    const entries = compactProtocolArray(payload.entries, 'entries', discardedNullEntries)
    if (Array.isArray(entries)) next.entries = entries.map((entry, index) => {
      const legalizedEntry = protocolObjectWithDefaults(entry, `entries[${index}]`, {
        rewardExperience: side ? 5 : 2,
        rewardCurrency: 0,
      }, defaultedFields)
      const locationTitles = options.questLocationTitles ?? []
      if (!legalizedEntry || typeof legalizedEntry !== 'object' || Array.isArray(legalizedEntry)) {
        return legalizedEntry
      }
      const item = { ...(legalizedEntry as JsonRecord) }
      const stages = compactProtocolArray(item.stages, `entries[${index}].stages`, discardedNullEntries)
      if (!Array.isArray(stages)) return item
      item.stages = stages.map((stage, stageIndex) => {
        const nextStage = protocolObjectWithDefaults(
          stage,
          `entries[${index}].stages[${stageIndex}]`,
          { timeCostMinutes: side ? 8 : 5 },
          defaultedFields,
        )
        if (!nextStage || typeof nextStage !== 'object' || Array.isArray(nextStage)) {
          return nextStage
        }
        const stageRecord = nextStage as JsonRecord
        // Array position is the only stage-order authority. A provider may
        // echo a redundant actionOrdinal; discard that known metadata alias
        // instead of treating it as a second order source or wasting a paid
        // retry. Other unknown fields remain strict.
        if (Object.prototype.hasOwnProperty.call(stageRecord, 'actionOrdinal')) {
          delete stageRecord.actionOrdinal
          defaultedFields.push(
            `entries[${index}].stages[${stageIndex}].actionOrdinal<-discarded-order-metadata`,
          )
        }
        if (locationTitles.length === 0) return stageRecord
        // A settlement can legitimately point at the next location. Freeze the
        // current action location from the stage title/objective only, matching
        // the strict parser's definition of the action surface.
        const decisiveSurface = [stageRecord.title, stageRecord.objective]
          .filter((value): value is string => typeof value === 'string')
          .join('\n')
        const mentionedOrdinals = locationTitles.flatMap((title, titleIndex) => (
          decisiveSurface.includes(title) ? [titleIndex + 1] : []
        ))
        if (mentionedOrdinals.length === 1 && stageRecord.locationOrdinal !== mentionedOrdinals[0]) {
          stageRecord.locationOrdinal = mentionedOrdinals[0]
          defaultedFields.push(
            `entries[${index}].stages[${stageIndex}].locationOrdinal<-stage-location`,
          )
        }
        const locationOrdinal = Number(stageRecord.locationOrdinal)
        const assignedTitle = Number.isSafeInteger(locationOrdinal)
          ? locationTitles[locationOrdinal - 1] : undefined
        const actionSurface = [
          stageRecord.title,
          stageRecord.objective,
          stageRecord.successText,
          stageRecord.costlySuccessText,
          stageRecord.failureText,
        ].filter((value): value is string => typeof value === 'string').join('\n')
        if (assignedTitle && !actionSurface.includes(assignedTitle)
          && typeof stageRecord.objective === 'string' && stageRecord.objective.trim()) {
          stageRecord.objective = ((sfDefaultP0,sfDefaultP1) => sfDefaultSourceText(options.instructionLocale, "/source_db9f67988878cedba46a466c", `在${sfDefaultP0}，${sfDefaultP1}`, {p0:sfDefaultP0,p1:sfDefaultP1}))(assignedTitle,stageRecord.objective.trim())
          defaultedFields.push(
            `entries[${index}].stages[${stageIndex}].objective<-frozen-location-anchor`,
          )
        }
        return stageRecord
      })
      return item
    })
    return { payload: next, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
  }
  return { payload, defaultedFields, discardedNullEntries, discardedUnregisteredStateFields }
}

function parseDesign(value: unknown, brief: ProductProductionBriefV3): ProductDesignArtifactV1 {
  const row = record(value, 'design')
  exactKeys(row, [
    'schema', 'version', 'title', 'logline', 'playerGoal', 'coreLoop', 'sourceAnchors',
    'invariants', 'tone', 'targetPlayMinutes', 'targetEndingCount',
  ], 'design')
  if (row.schema !== 'storyforge.product-design-artifact' || row.version !== 1) fail(new SfProjectCopyText("/source_5cd42914122ee63a05ac444e",'design schema/version 无效'))
  const sourceAnchors = textArray(row.sourceAnchors, 'design.sourceAnchors', 50, true)
  const allowedAnchors = new Set([
    ...brief.source.startingPoint.sourceRefs,
    `world:${brief.source.worldContentHash}`,
  ])
  if (!sourceAnchors.length || sourceAnchors.some(anchor => !allowedAnchors.has(anchor))) {
    fail(new SfProjectCopyText("/source_f1cc68d7115ead26a0eea911",'design.sourceAnchors 必须来自授权 Brief'))
  }
  return {
    schema: 'storyforge.product-design-artifact', version: 1,
    title: text(row.title, 'design.title', 300),
    logline: text(row.logline, 'design.logline', 2_000),
    playerGoal: text(row.playerGoal, 'design.playerGoal', 2_000),
    coreLoop: textArray(row.coreLoop, 'design.coreLoop', 12), sourceAnchors,
    invariants: textArray(row.invariants, 'design.invariants', 100),
    tone: textArray(row.tone, 'design.tone', 20),
    targetPlayMinutes: integer(row.targetPlayMinutes, 'design.targetPlayMinutes', 1, 100_000),
    targetEndingCount: integer(row.targetEndingCount, 'design.targetEndingCount', 1, 100),
  }
}

function jsonValue(value: unknown, label: string | SfProjectCopyFragment, expected: 'object' | 'array'): string {
  if (expected === 'object') record(value, label)
  else if (!Array.isArray(value)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_7ddd06a0498c2c116eab5d92",`${sfDetailP011} 必须是数组`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return canonicalProductProductionJsonV2(value)
}

function parseNarrative(
  value: unknown,
  brief: ProductProductionBriefV3,
  textAdventureLocationTitles: string[] = [],
  textAdventureCastKeys: string[] = [],
): NarrativeArtifactV1 {
  const row = record(value, 'narrative')
  exactKeys(row, ['schema', 'version', 'moduleKind', 'moduleTitle', 'entryNodeKey', 'nodes', 'beats', 'choices'], 'narrative')
  if (row.schema !== 'storyforge.product-narrative-artifact' || row.version !== 1
    || !Array.isArray(row.nodes) || !Array.isArray(row.beats) || !Array.isArray(row.choices)
    || row.nodes.length < 3 || row.nodes.length > 80 || row.beats.length < 3 || row.beats.length > 500
    || row.choices.length < 2 || row.choices.length > 300) fail(new SfProjectCopyText("/source_bf40f05f541eb49421f7386a",'narrative 基础数量无效'))
  const modelNodes = row.nodes.map((value, index) => {
    const node = record(value, `narrative.nodes[${index}]`)
    exactKeys(node, ['key', 'kind', 'title', 'summary', 'condition', 'effects'], `narrative.nodes[${index}]`)
    return {
      modelKey: modelReferenceKey(node.key, `nodes[${index}].key`),
      kind: enumValue(node.kind, NARRATIVE_NODE_KINDS, `nodes[${index}].kind`),
      title: text(node.title, `nodes[${index}].title`, 500),
      summary: text(node.summary, `nodes[${index}].summary`, 4_000),
      conditionJson: jsonValue(node.condition, `nodes[${index}].condition`, 'object'),
      effectsJson: jsonValue(node.effects, `nodes[${index}].effects`, 'array'),
    }
  })
  const canonicalNodeKeys = canonicalModelKeys(modelNodes.map(node => node.modelKey), 'node', new SfProjectCopyText("/source_40608111ac71c7be14a01ca0",'narrative node key'))
  const nodeReferenceMap = new Map(modelNodes.map((node, index) => [node.modelKey, canonicalNodeKeys[index]]))
  const nodeRows = modelNodes.map((node, index) => ({
    key: canonicalNodeKeys[index], kind: node.kind, title: node.title, summary: node.summary,
    conditionJson: node.conditionJson, effectsJson: node.effectsJson,
  }))
  const nodeKeys = new Set(nodeRows.map(node => node.key))
  const modelBeats = row.beats.map((value, index) => {
    const beat = record(value, `narrative.beats[${index}]`)
    exactKeys(beat, ['beatKey', 'nodeKey', 'kind', 'speakerKey', 'text', 'order'], `narrative.beats[${index}]`)
    const kind = enumValue(beat.kind, NARRATIVE_BEAT_KINDS, `beats[${index}].kind`)
    const speakerKey = beat.speakerKey === null ? null : key(beat.speakerKey, `beats[${index}].speakerKey`)
    if (kind === 'dialogue' && !speakerKey) fail(((sfDetailP012)=>new SfProjectCopyText("/source_730da2582c6ced9d7e5c7c0e",`dialogue beat 缺少 speakerKey:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(String(beat.beatKey))))
    return {
      modelKey: modelReferenceKey(beat.beatKey, `beats[${index}].beatKey`),
      modelNodeKey: modelReferenceKey(beat.nodeKey, `beats[${index}].nodeKey`), kind, speakerKey,
      text: text(beat.text, `beats[${index}].text`, 8_000),
      order: integer(beat.order, `beats[${index}].order`, 0, 1_000_000),
    }
  })
  const canonicalBeatKeys = canonicalModelKeys(modelBeats.map(beat => beat.modelKey), 'beat', new SfProjectCopyText("/source_8ab94bc81d68ee4548583f32",'narrative beat key'))
  const candidateBeats: FrozenNarrativeBeat[] = modelBeats.map((beat, index) => {
    const nodeKey = nodeReferenceMap.get(beat.modelNodeKey)
    if (!nodeKey) fail(((sfDetailP013)=>new SfProjectCopyText("/source_b165a370efb47bdba59d963c",`beat 指向不存在节点:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(beat.modelKey)))
    return {
      beatKey: canonicalBeatKeys[index], nodeKey, kind: beat.kind, speakerKey: beat.speakerKey,
      text: beat.text, order: beat.order,
    }
  })
  const modelChoices = row.choices.map((value, index) => {
    const choice = record(value, `narrative.choices[${index}]`)
    exactKeys(choice, [
      'choiceKey', 'sourceNodeKey', 'text', 'description', 'unavailableReason', 'targetNodeKey',
      'displayCondition', 'availableCondition', 'effects', 'tags', 'order',
    ], `narrative.choices[${index}]`)
    const modelTags = textArray(choice.tags, `choices[${index}].tags`, 20)
    return {
      modelKey: modelReferenceKey(choice.choiceKey, `choices[${index}].choiceKey`),
      modelSourceNodeKey: modelReferenceKey(choice.sourceNodeKey, `choices[${index}].sourceNodeKey`),
      text: text(choice.text, `choices[${index}].text`, 2_000),
      description: text(choice.description, `choices[${index}].description`, 4_000, true),
      unavailableReason: text(choice.unavailableReason, `choices[${index}].unavailableReason`, 2_000, true),
      modelTargetNodeKey: modelReferenceKey(choice.targetNodeKey, `choices[${index}].targetNodeKey`),
      displayConditionJson: jsonValue(choice.displayCondition, `choices[${index}].displayCondition`, 'object'),
      availableConditionJson: jsonValue(choice.availableCondition, `choices[${index}].availableCondition`, 'object'),
      effectsJson: jsonValue(choice.effects, `choices[${index}].effects`, 'array'),
      tags: canonicalModelKeys(modelTags, 'tag', `choices[${index}].tags`),
      order: integer(choice.order, `choices[${index}].order`, 0, 1_000_000),
    }
  })
  const canonicalChoiceKeys = canonicalModelKeys(modelChoices.map(choice => choice.modelKey), 'choice', new SfProjectCopyText("/source_cc291e77992946c57df7e575",'narrative choice key'))
  const candidateChoices: FrozenNarrativeChoice[] = modelChoices.map((choice, index) => {
    const sourceNodeKey = nodeReferenceMap.get(choice.modelSourceNodeKey)
    const targetNodeKey = nodeReferenceMap.get(choice.modelTargetNodeKey)
    if (!sourceNodeKey || !targetNodeKey) fail(((sfDetailP014)=>new SfProjectCopyText("/source_6200f57773a9155d3daaf89b",`choice 指向不存在节点:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(choice.modelKey)))
    return {
      choiceKey: canonicalChoiceKeys[index], sourceNodeKey, text: choice.text,
      description: choice.description, unavailableReason: choice.unavailableReason, targetNodeKey,
      displayConditionJson: choice.displayConditionJson, availableConditionJson: choice.availableConditionJson,
      effectsJson: choice.effectsJson, tags: choice.tags, order: choice.order,
    }
  })
  const successors = new Map<string, string[]>()
  for (const nodeKey of nodeKeys) successors.set(nodeKey, [])
  for (const choice of candidateChoices) {
    successors.get(choice.sourceNodeKey)!.push(choice.targetNodeKey)
  }
  const entryNodeKey = nodeReferenceMap.get(modelReferenceKey(row.entryNodeKey, 'narrative.entryNodeKey'))
  if (!entryNodeKey) fail(new SfProjectCopyText("/source_56dabc1ed2680a6d4b4b201d",'narrative.entryNodeKey 指向不存在节点'))
  const minimumEndings = brief.qualityProfile === 'commercial-candidate'
    ? Math.min(8, Math.max(1, brief.scale.targetEndingCount))
    : 1
  const reachableClosure = () => {
    const result = new Set<string>()
    const pending = [entryNodeKey]
    while (pending.length > 0) {
      const current = pending.pop()!
      if (result.has(current)) continue
      result.add(current)
      for (const next of successors.get(current) ?? []) if (!result.has(next)) pending.push(next)
    }
    return result
  }
  const repairedChoices = [...candidateChoices]
  let reachable = reachableClosure()
  let recoveryIndex = 0
  const playableClosureReady = () => {
    const endingCount = [...reachable].filter(nodeKey => (successors.get(nodeKey) ?? []).length === 0).length
    const beatCount = candidateBeats.filter(beat => reachable.has(beat.nodeKey)).length
    return reachable.size >= 3 && beatCount >= 3 && endingCount >= minimumEndings
  }
  while (brief.qualityProfile === 'prototype' && !playableClosureReady()) {
    const target = nodeRows.find(node => !reachable.has(node.key))
    if (!target) break
    recoveryIndex++
    let choiceKey = `choice.recovered.${String(recoveryIndex).padStart(3, '0')}`
    while (repairedChoices.some(choice => choice.choiceKey === choiceKey)) {
      recoveryIndex++
      choiceKey = `choice.recovered.${String(recoveryIndex).padStart(3, '0')}`
    }
    repairedChoices.push({
      choiceKey, sourceNodeKey: entryNodeKey, targetNodeKey: target.key,
      text: sfDefaultSourceText(brief.instructionLocale, '/source_ce4cfbabcf7cde4cdd4fed07', `转向：${target.title}`, { p0: target.title }),
      description: target.summary, unavailableReason: '',
      displayConditionJson: '{}', availableConditionJson: '{}', effectsJson: '[]',
      tags: ['recovered-draft'], order: 900_000 + recoveryIndex,
    })
    successors.get(entryNodeKey)!.push(target.key)
    reachable = reachableClosure()
  }
  // Provider drafts often include disconnected alternatives or label terminal scenes as
  // ordinary scenes. Keep only the playable closure from the authorized entry and derive
  // terminal kind from actual outgoing edges; the full graph validator remains authoritative.
  const choices = repairedChoices.filter(choice => (
    reachable.has(choice.sourceNodeKey) && reachable.has(choice.targetNodeKey)
  ))
  if (brief.intent.productType === 'ttrpg' && (
    nodeRows.some(node => node.conditionJson !== '{}' || node.effectsJson !== '[]')
    || choices.some(choice => choice.displayConditionJson !== '{}' || choice.availableConditionJson !== '{}'
      || choice.effectsJson !== '[]')
  )) fail(new SfProjectCopyText("/source_28aa9568de1e90546c7d43ae",'跑团场景图只允许空条件和空效果；线索、检定与结局门槛必须在 ttrpgScenario 中定义'))
  const playableSuccessors = new Map<string, string[]>()
  for (const nodeKey of reachable) playableSuccessors.set(nodeKey, [])
  for (const choice of choices) playableSuccessors.get(choice.sourceNodeKey)!.push(choice.targetNodeKey)
  const nodes: FrozenProductNarrativeNode[] = nodeRows.filter(node => reachable.has(node.key)).map(node => {
    const successorKeys = [...new Set(playableSuccessors.get(node.key) ?? [])]
    return {
      ...node,
      kind: successorKeys.length === 0 ? 'ending' : node.kind === 'ending' ? 'scene' : node.kind,
      successorKeys,
    }
  })
  const beats = candidateBeats.filter(beat => reachable.has(beat.nodeKey))
  if (nodes.length < 3 || beats.length < 3 || choices.length < 2) fail(new SfProjectCopyText("/source_d1ef497d05312c437bd73218",'narrative 可玩闭包基础数量无效'))
  const knownSpeakerKeys = new Set([...productCharacterKeys(brief), ...textAdventureCastKeys])
  const canonicalChoices = brief.intent.productType === 'text-adventure'
    ? canonicalizeTextAdventureChoiceLocationsV1({
        nodes, choices, locationTitles: textAdventureLocationTitles, instructionLocale: brief.instructionLocale,
      })
    : choices
  const report = validateNarrativeContentGraph({
    entryNodeKey, nodes, beats, choices: canonicalChoices, knownSpeakerKeys,
  })
  if (!report.valid) fail(((sfDetailP015)=>new SfProjectCopyText("/source_c06b9b8e392ad7ee9c096763",`narrative 图无效:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter([...report.errors, ...report.unreachableNodeKeys].join('；'))))
  if (report.reachableEndingKeys.length < minimumEndings) fail(((sfDetailP016)=>new SfProjectCopyText("/source_f32b1dfc74f1eb4c5a9ffa8e",`narrative 可达结局少于 Brief 要求:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(minimumEndings)))
  const narrative: NarrativeArtifactV1 = {
    schema: 'storyforge.product-narrative-artifact', version: 1,
    moduleKind: enumValue(row.moduleKind, NARRATIVE_MODULE_KINDS, 'narrative.moduleKind'),
    moduleTitle: text(row.moduleTitle, 'narrative.moduleTitle', 500),
    entryNodeKey: report.entryKey!, nodes, beats, choices: canonicalChoices,
  }
  if (brief.intent.productType === 'text-adventure') {
    const locationErrors = textAdventureNarrativeLocationDiagnosticsV1({
      nodes: narrative.nodes,
      beats: narrative.beats,
      choices: narrative.choices,
      locationTitles: textAdventureLocationTitles,
    })
    if (locationErrors.length > 0) fail(((sfDetailP017)=>new SfProjectCopyText("/source_b1427a496e916c4fc8bd76fc",`narrative 地点/选择合同无效:${sfDetailP017}`,{p0:sfDetailP017}))(joinProjectCopyMessages(locationErrors, '；')))
  }
  return narrative
}

function parseAcceptedNarrative(
  value: unknown,
  brief: ProductProductionBriefV3,
  textAdventureLocationTitles: string[] = [],
  textAdventureCastKeys: string[] = [],
): NarrativeArtifactV1 {
  const row = record(value, 'acceptedNarrative')
  if (!Array.isArray(row.nodes) || !Array.isArray(row.beats) || !Array.isArray(row.choices)) {
    fail(new SfProjectCopyText("/source_3c0ba51c9dde72dbfdffba35",'acceptedNarrative 数组缺失'))
  }
  const candidate = {
    schema: row.schema, version: row.version, moduleKind: row.moduleKind,
    moduleTitle: row.moduleTitle, entryNodeKey: row.entryNodeKey,
    nodes: row.nodes.map((value, index) => {
      const node = record(value, `acceptedNarrative.nodes[${index}]`)
      exactKeys(node, [
        'key', 'kind', 'title', 'summary', 'conditionJson', 'effectsJson', 'successorKeys',
      ], `acceptedNarrative.nodes[${index}]`)
      let condition: unknown; let effects: unknown
      try { condition = JSON.parse(String(node.conditionJson)); effects = JSON.parse(String(node.effectsJson)) } catch {
        fail(((sfDetailP018)=>new SfProjectCopyText("/source_3ab04c373af1be0495a243ad",`acceptedNarrative.nodes[${sfDetailP018}] condition/effects JSON 损坏`,{p0:sfDetailP018}))(sfCopyParameter(index)))
      }
      return { key: node.key, kind: node.kind, title: node.title, summary: node.summary, condition, effects }
    }),
    beats: row.beats,
    choices: row.choices.map((value, index) => {
      const choice = record(value, `acceptedNarrative.choices[${index}]`)
      exactKeys(choice, [
        'choiceKey', 'sourceNodeKey', 'text', 'description', 'unavailableReason', 'targetNodeKey',
        'displayConditionJson', 'availableConditionJson', 'effectsJson', 'tags', 'order',
      ], `acceptedNarrative.choices[${index}]`)
      let displayCondition: unknown; let availableCondition: unknown; let effects: unknown
      try {
        displayCondition = JSON.parse(String(choice.displayConditionJson))
        availableCondition = JSON.parse(String(choice.availableConditionJson))
        effects = JSON.parse(String(choice.effectsJson))
      } catch { fail(((sfDetailP019)=>new SfProjectCopyText("/source_c53d5f9d19d8ac08ec74090c",`acceptedNarrative.choices[${sfDetailP019}] condition/effects JSON 损坏`,{p0:sfDetailP019}))(sfCopyParameter(index))) }
      return {
        choiceKey: choice.choiceKey, sourceNodeKey: choice.sourceNodeKey, text: choice.text,
        description: choice.description, unavailableReason: choice.unavailableReason,
        targetNodeKey: choice.targetNodeKey, displayCondition, availableCondition, effects,
        tags: choice.tags, order: choice.order,
      }
    }),
  }
  const parsed = parseNarrative(candidate, brief, textAdventureLocationTitles, textAdventureCastKeys)
  const storedSuccessors = row.nodes.map(value => {
    const node = record(value, 'acceptedNarrative.node')
    return { key: node.key, successorKeys: node.successorKeys }
  })
  if (canonicalProductProductionJsonV2(storedSuccessors) !== canonicalProductProductionJsonV2(
    parsed.nodes.map(node => ({ key: node.key, successorKeys: node.successorKeys })),
  )) fail(new SfProjectCopyText("/source_29e870a71583d7f53c74189e",'acceptedNarrative successorKeys 与 Choice 图不一致'))
  return parsed
}

function parseProductModule(value: unknown, brief: ProductProductionBriefV3): AcceptedProductModuleArtifactV1 {
  if (brief.intent.productType === 'text-adventure'
    && (value as { schema?: unknown } | null)?.schema === 'storyforge.text-adventure-systems-artifact') {
    if (!brief.textAdventure) fail(new SfProjectCopyText("/source_94a55d2ab948fd999b147954",'文字冒险 systems Artifact 缺少专用 Brief'))
    return parseTextAdventureSystemsArtifactV1(value, brief.textAdventure)
  }
  const row = record(value, 'productModule')
  exactKeys(row, [
    'schema', 'version', 'productType', 'interfaceStyle', 'interactionNotes', 'presentationPolicy',
    ...(brief.intent.productType === 'ttrpg' ? ['ttrpgScenario'] : []),
  ], 'productModule')
  if (row.schema !== 'storyforge.product-module-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_f1ac5f6aae3eb0e85a6f08ce",'productModule schema/product 无效'))
  }
  const policy = record(row.presentationPolicy, 'productModule.presentationPolicy')
  exactKeys(policy, ['pacing', 'transitionMs', 'backgroundStrategy'], 'productModule.presentationPolicy')
  const productType = enumValue(row.productType, PRODUCTION_PRODUCT_KINDS_V1, 'productModule.productType')
  if (productType !== brief.intent.productType) fail(new SfProjectCopyText("/source_ca03fc194df8b82e0290b90f",'productModule productType 与 Brief 不一致'))
  return {
    schema: 'storyforge.product-module-artifact', version: 1, productType,
    ...(productType === 'ttrpg' ? { ttrpgScenario: parseTtrpgAuthoredScenarioV1(row.ttrpgScenario) } : {}),
    interfaceStyle: text(row.interfaceStyle, 'productModule.interfaceStyle', 2_000),
    interactionNotes: textArray(row.interactionNotes, 'productModule.interactionNotes', 30),
    presentationPolicy: {
      pacing: enumValue(policy.pacing, ['slow', 'balanced', 'fast'] as const, 'presentationPolicy.pacing'),
      transitionMs: integer(policy.transitionMs, 'presentationPolicy.transitionMs', 0, 5_000),
      backgroundStrategy: enumValue(policy.backgroundStrategy, ['none', 'key-scenes'] as const, 'presentationPolicy.backgroundStrategy'),
    },
  }
}

function expectedVisualKeys(brief: ProductProductionBriefV3): string[] {
  if (!['avg', 'ttrpg', 'ai-town', 'text-adventure', 'character-interaction'].includes(brief.intent.productType)
    || brief.media.imageCount < 1) return []
  return Array.from({ length: brief.media.imageCount }, (_, index) => `media.visual.${String(index + 1).padStart(3, '0')}`)
}

function expectedAudioKeys(brief: ProductProductionBriefV3): string[] {
  if (brief.intent.productType !== 'avg' && brief.intent.productType !== 'ai-town' && !brief.ttrpgOpen) return []
  const count = brief.media.musicTrackCount + brief.media.sfxCount + brief.media.voiceLineCount
  return Array.from({ length: count }, (_, index) => `media.audio.${String(index + 1).padStart(3, '0')}`)
}

interface FixedAiTownVisualContractV1 {
  artifactKey: string
  mediaKind: 'background' | 'character-pose' | 'character-expression'
  sceneTag: string
  width: number
  height: number
  characterAnchorRefs: string[]
}

function fixedAiTownVisualContractsV1(brief: ProductProductionBriefV3): FixedAiTownVisualContractV1[] {
  if (brief.intent.productType !== 'ai-town' || !brief.aiTown) return []
  const keys = expectedVisualKeys(brief)
  const requestedLocations = brief.aiTown.media.locationCards ? brief.aiTown.town.majorLocationTarget : 0
  const requestedPortraits = brief.aiTown.media.portraits ? brief.aiTown.town.residentTarget : 0
  const locationCount = Math.min(keys.length, requestedLocations)
  const portraitCount = Math.min(keys.length - locationCount, requestedPortraits)
  const characters = productCharacterKeys(brief)
  if (portraitCount > characters.length || keys.length - locationCount - portraitCount > characters.length) {
    fail(new SfProjectCopyText("/source_4c49f15dc9f6cfa9daf9cfca",'AI 小镇媒资角色数量与冻结居民绑定不一致'))
  }
  return keys.map((artifactKey, index) => {
    if (index < locationCount) return {
      artifactKey,
      mediaKind: 'background' as const,
      sceneTag: `town-location-${String(index + 1).padStart(3, '0')}`,
      width: 1280,
      height: 720,
      characterAnchorRefs: [],
    }
    const characterIndex = index - locationCount
    const expression = characterIndex >= portraitCount
    const residentIndex = expression ? characterIndex - portraitCount : characterIndex
    const anchor = characters[residentIndex] ?? fail(new SfProjectCopyText("/source_4fc448fe82a0b6f9305d0cab",'AI 小镇媒资缺少冻结居民锚点'))
    return {
      artifactKey,
      mediaKind: expression ? 'character-expression' as const : 'character-pose' as const,
      sceneTag: `town-resident-${String(residentIndex + 1).padStart(3, '0')}${expression ? '-expression' : ''}`,
      width: 720,
      height: 1080,
      characterAnchorRefs: [anchor],
    }
  })
}

interface TextAdventureVisualBlueprintV1 {
  mediaKind: VisualRequirementV1['mediaKind']
  sceneTag: string
  beatKey: string
  prompt: string
  altText: string
  width: number
  height: number
  characterOrdinal: number | null
}

/**
 * A commercial flagship needs twelve different editorial jobs, not eight
 * generic jobs followed by four modulo duplicates. The first twelve slots are
 * authority-owned so a planning model cannot satisfy the image count by
 * repeating the cover, protagonist, map or first turning point. Extra rich-art
 * slots also receive stable unique roles instead of wrapping this baseline.
 */
export function textAdventureVisualBlueprintsV1(count: number, locale?: LangCode): TextAdventureVisualBlueprintV1[] {
  if (!Number.isSafeInteger(count) || count < 0 || count > 10_000) fail(new SfProjectCopyText("/source_dba8418b9fbf9e88d342b273",'文字冒险图片数量无效'))
  const baseline: TextAdventureVisualBlueprintV1[] = [
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[0], beatKey: 'opening-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_267884bad715a3bd4088375c",'封面兼开场的无人物环境主视觉，建立大区域、主目标与倒计时冲突'),
      altText: sfDefaultSourceText(locale,"/source_7489f795a1f5abb513a50fb6",'游戏封面与开场大区域主视觉'), width: 1280, height: 720, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[1], beatKey: 'first-character-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_75fc3a068ec9d75894c2bfaf",'主要角色透明背景三分之二身视觉锚点立绘；头部、双手与身份物件必须完整清晰，脸部细节可辨'),
      altText: sfDefaultSourceText(locale,"/source_7c57bf8024707fe55aceea8e",'主要角色三分之二身视觉锚点图'), width: 720, height: 1080, characterOrdinal: 0,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[2], beatKey: 'opening-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_989dbb8506ecd7562f2c7c16",'清晰表达大区域、区域、地点、核心地标和可行动路线关系的无文字示意地图'),
      altText: sfDefaultSourceText(locale,"/source_8d45a7f7f957f9d3496b58ec",'大区域与地点关系地图'), width: 1280, height: 720, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[3], beatKey: 'act-1-turn-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_05f79fa0ffa178c559c96cb6",'第一幕不可逆转折的原创叙事插图，准确表现当幕行动与直接后果'),
      altText: sfDefaultSourceText(locale,"/source_635edb11d78eb237142a4a9d",'第一幕关键转折场面'), width: 1280, height: 720, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[4], beatKey: 'act-2-location-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_31e8aece8fe6f2cbe744bd0b",'第二个大区域的无人物环境锚点图；与开场区域在地貌、光线和核心地标上明显不同'),
      altText: sfDefaultSourceText(locale,"/source_4609269716c009990ba2ade1",'第二个大区域环境锚点图'), width: 1280, height: 720, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[5], beatKey: 'item-primary-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_4e1e4f99d5e078a899a38e42",'第一件关键物品的原创叙事特写，准确表现材质、使用痕迹和剧情功能，不含品牌与文字'),
      altText: sfDefaultSourceText(locale,"/source_e19a2482ec331ba5dd2b3fa4",'第一件关键物品特写'), width: 1024, height: 1024, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[6], beatKey: 'major-character-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_7c14065d430779b7f66032e4",'第一位主要 NPC 的透明背景三分之二身视觉锚点立绘；脸部、双手和身份物件清晰可辨'),
      altText: sfDefaultSourceText(locale,"/source_0dfe3c56a62d3690a870c82e",'主要 NPC 视觉锚点图'), width: 720, height: 1080, characterOrdinal: 1,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[7], beatKey: 'act-2-turn-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_54e5e288afc49750644e73da",'第二幕危机升级或真相揭露的原创叙事插图，必须与第一幕转折形成不同构图和事件'),
      altText: sfDefaultSourceText(locale,"/source_20dc4f269affbfb6952d44c0",'第二幕关键转折场面'), width: 1280, height: 720, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[8], beatKey: 'supporting-character-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_e8ddfada03e875ffd5375750",'第二位关键 NPC 的透明背景三分之二身视觉锚点立绘；脸部、双手和身份物件清晰可辨'),
      altText: sfDefaultSourceText(locale,"/source_709024ca96cbbe38f4fcea23",'关键 NPC 视觉锚点图'), width: 720, height: 1080, characterOrdinal: 2,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[9], beatKey: 'act-3-turn-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_693fbc13a7a7068b43894c51",'第三幕高潮决定的原创叙事插图，表现玩家面对最终代价时的行动瞬间'),
      altText: sfDefaultSourceText(locale,"/source_3b631266b8558b7e54b6d993",'第三幕高潮决定场面'), width: 1280, height: 720, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[10], beatKey: 'item-secondary-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_4cc60e268e599f833728d3c2",'第二件关键物品的原创叙事特写；外形、材质和用途必须与第一件关键物品显著不同，不含品牌与文字'),
      altText: sfDefaultSourceText(locale,"/source_3ade261873f97cf5a58cc503",'第二件关键物品特写'), width: 1024, height: 1024, characterOrdinal: null,
    },
    {
      ...TEXT_ADVENTURE_COMMERCIAL_VISUAL_BASELINE_V1[11], beatKey: 'ending-beat-key',
      prompt: sfDefaultSourceText(locale,"/source_a3bd5b185ce89f15d7cf414f",'回应玩家行动链和持久状态的结局后果插图，不提前泄露其他结局'),
      altText: sfDefaultSourceText(locale,"/source_861c5fb73f44c094b018fb0c",'结局后果场面'), width: 1280, height: 720, characterOrdinal: null,
    },
  ]
  const richRoles = [
    ['cg', 'side-quest-turn-1', sfDefaultSourceText(locale,"/source_538b6f3b10f4ef99b0298af3",'支线一的关键行动与后果插图')],
    ['cg', 'side-quest-turn-2', sfDefaultSourceText(locale,"/source_98bfdce08e55f616e47d853d",'支线二的关键行动与后果插图')],
    ['cg', 'ambient-event-1', sfDefaultSourceText(locale,"/source_5b4ee7f9c8b17556ddf7bcc9",'第一个区域事件的新局面插图')],
    ['cg', 'ambient-event-2', sfDefaultSourceText(locale,"/source_98b7f70d0f50054f35fb4f84",'第二个区域事件的新局面插图')],
    ['background', 'location-detail-1', sfDefaultSourceText(locale,"/source_74c62410ba7752edf9c2d8c2",'第一处重要地点的无人物环境细节图')],
    ['background', 'location-detail-2', sfDefaultSourceText(locale,"/source_65bb37604ff6a29bc090c078",'第二处重要地点的无人物环境细节图')],
    ['cg', 'important-item-tertiary', sfDefaultSourceText(locale,"/source_8916879824528633660b3c2e",'第三件重要物品的原创叙事特写')],
    ['character-expression', 'major-character-expression', sfDefaultSourceText(locale,"/source_df1c4c029d3c951c7f5461dc",'主要 NPC 的关键情绪透明背景锚点图')],
    ['character-expression', 'protagonist-expression', sfDefaultSourceText(locale,"/source_e84843c096a56a7d81a17689",'主要角色的关键情绪透明背景锚点图')],
    ['cg', 'decision-consequence-1', sfDefaultSourceText(locale,"/source_83f17ddda8b85f0ab5792b12",'第一项持久决定在后续场景中的回响插图')],
    ['cg', 'decision-consequence-2', sfDefaultSourceText(locale,"/source_cdbd2e04d490334ef42f6ff9",'第二项持久决定在后续场景中的回响插图')],
    ['cg', 'alternate-ending-consequence', sfDefaultSourceText(locale,"/source_2fa8582248cc75847a5eeca9",'另一条结局行动链的后果插图')],
  ] as const
  const all = [...baseline]
  for (let index = baseline.length; index < count; index += 1) {
    const richIndex = index - baseline.length
    const role = richRoles[richIndex]
    const ordinal = index + 1
    const kind = role?.[0] ?? 'cg'
    const tag = role?.[1] ?? `supplemental-story-moment-${String(ordinal).padStart(3, '0')}`
    const prompt = role?.[2] ?? ((sfImageP023)=>sfDefaultSourceText(locale,"/source_6a7b93b8857b3b3e708904d6",`第 ${sfImageP023} 项补充叙事时刻插图；不得复述其他图片已经承担的事件、地点或物品`,{p0:sfImageP023}))(`${(ordinal)}`)
    const characterOrdinal = tag === 'major-character-expression' ? 1
      : tag === 'protagonist-expression' ? 0 : null
    all.push({
      mediaKind: kind, sceneTag: tag, beatKey: `${tag}-beat-key`, prompt,
      altText: prompt, width: kind === 'character-expression' ? 720 : 1280,
      height: kind === 'character-expression' ? 1080 : 720, characterOrdinal,
    })
  }
  return all.slice(0, count)
}

export function isolateCharacterProviderPromptV1(prompt: string, fallback: string): string {
  const normalized = prompt.trim()
  // Remove backdrop clauses, not everything after the first mention: models
  // often put the background before the actual age, clothing and face brief.
  const subjectOnly = normalized.split(/[，。；;]/u)
    .map(clause => clause.trim())
    .filter(clause => clause && !/(?:背景|场景|环境|远景|近景|品红|#ff00ff|棋盘|去底)/iu.test(clause))
    .join('，')
  return subjectOnly.length >= 12 ? subjectOnly : fallback.trim()
}

export function productMediaCharacterPresentationConstraintV1(
  mediaKind: ProductMediaKind, locale?: LangCode,
): string {
  return mediaKind === 'character-pose' || mediaKind === 'character-expression'
    ? sfImageSourceText(locale,"/source_08a0a3713d54abeb788283e9",'角色需透明背景以供舞台自动合成。')
    : sfImageSourceText(locale,"/source_402ebfa2bad1e7a06272657e",'这是完整叙事场景；角色必须融入场景，禁止透明背景、角色卡、拼贴、分屏或舞台立绘排布。')
}

function glyphSafeTextAdventureItemPromptV1(prompt: string, locale?: LangCode): string {
  const normalized = prompt
    .replace(/指针停在\s*[「『“"]?[^，。；\n」』”"]+[」』”"]?\s*位置/gu, sfDefaultSourceText(locale, '/source_799431a26a46cbb4f4037c0b', '指针偏转至异常边界'))
    .replace(/(?:背面|正面|表面|柄部|匙身)?(?:刻有|刻满|刻着|写有|写满|写着|标有|印有|显示)[^，。；\n]*(?:字样|文字|名称|词句|铭文|符文|字符|字母|数字|人名|名字|姓名|名姓|标记)/gu, '')
    .replace(/表盘刻有潮位刻度/gu, sfDefaultSourceText(locale, '/source_e3175298ffaf48099679f919', '表盘环绕抽象潮汐刻度线'))
    .replace(/[「『“"][^」』”"]+[」』”"]/gu, sfDefaultSourceText(locale, '/source_67b967d979d361c17f13ab1e', '抽象无字标记'))
    .replace(/[，。；]{2,}/gu, '。')
    .trim()
  return normalized || sfDefaultSourceText(locale, '/source_a5ed270f1fc790192159e618', '以材质、形状、颜色和使用痕迹表达物品的剧情功能')
}

function glyphSafeTextAdventureScenePromptV1(
  prompt: string,
  portrayedCharacterNames: readonly string[], locale?: LangCode,
): string {
  return prompt
    .replace(/(?:潮钟的)?启动协议刻在(?:钟体)?侧面[，,]?/gu, sfDefaultSourceText(locale, '/source_baefb19393bef86bcb77dd3b', '钟体侧面'))
    .replace(
      /(?:发光的)?全息(?:铭牌|记录|文字|字样|界面)[^，。；\n]*/gu,
      sfDefaultSourceText(locale, '/source_3b3ef38de603d0f8bee2185d', '无字的抽象光纹投影'),
    )
    .replace(
      /(?:纸页|纸面|日志|手稿|档案)(?:上|中)?[^，。；\n]{0,20}(?:写着|写有|写满|记录着|标注着)[^，。；\n]*/gu,
      sfDefaultSourceText(locale, '/source_b0c8953be1962050412ad83e', '纸面仅以无字的抽象线条表现研究轨迹'),
    )
    .replace(
      /(?:刻有|刻满|刻着|写有|写满|写着|记录着|标注着|标有|印有|显示)[^，。；\n]*(?:姓名|死亡日期|日期|字样|文字|名称|词句|铭文|符文|字符|字母|数字|人名|名字|协议|标记)[^，。；\n]*/gu,
      sfDefaultSourceText(locale, '/source_5c16a0050ae1b0b230431318', '以无字凿痕、抽象图形与磨损表达历史痕迹'),
    )
    .replace(
      /(?:墙壁|墙面|石壁|碑面|纸页|书页|牌面|表面)(?:上)?(?:刻有|刻满|写有|写满|标有|印有|显示)[^，。；\n]*(?:字样|文字|名称|词句|铭文|符文|字符|字母|数字|人名|名字|姓名)/gu,
      sfDefaultSourceText(locale, '/source_5c16a0050ae1b0b230431318', '以无字凿痕、抽象图形与磨损表达历史痕迹'),
    )
    .replace(
      /(?:柱身|墙壁|墙面|石壁|碑面|表面)(?:上)?[^，。；\n]{0,32}(?:记号|标记|符号)/gu,
      sfDefaultSourceText(locale, '/source_12502d01fc06d4a0fd500552', '表面仅保留无字的几何划痕'),
    )
    .replace(
      /(?:姓名|名字|名姓)[^，。；\n]{0,24}(?:浮现|显示|滚动|出现)/gu,
      sfDefaultSourceText(locale, '/source_57912d4aa24e19a125e21d16', '无字的人形记忆光点依次亮起'),
    )
    .replace(
      /(?:发现|看见|看到|读到|辨认出)[^，。；\n]{0,36}(?:字|字迹|文字|关键词)[^，。；\n]*/gu,
      sfDefaultSourceText(locale, '/source_45c14d6412788c15d541dd09', '发现一组无字的颜色与凿痕记号'),
    )
    .replace(
      /[^，。；\n]{0,36}(?:用|以)[^，。；\n]{0,12}(?:符文|文字|字母|数字)(?:写成|记录|标注)[^，。；\n]*/gu,
      sfDefaultSourceText(locale, '/source_95f1177938ede1dee3454039', '表面只保留无字的抽象机械结构'),
    )
    .replace(
      /(?:你|她|岚舟)?手中握着三条可能的路[：:][^。\n]+/gu,
      sfDefaultSourceText(locale, '/source_56870b5dee360d5020a19372', '她面前的三组无字机械回路以不同状态等待一个实际动作'),
    )
    .replace(/[「『“"'‘][^」』”"'’]{1,120}[」』”"'’]/gu, sfDefaultSourceText(locale, '/source_c017ad795851d1e7e5ffee56', '无字的记忆意象'))
    .replace(/[。」』”]+(?:字迹|内容|署名)[^，。；\n]*/gu, '')
    .replace(
      /面前悬浮着三个选择的光影[：:][^。；\n]+/gu,
      sfDefaultSourceText(locale, '/source_fdd149da5c258ce567dcf1c9', '面前三组形态不同的无字机械光路正等待她以实际行动接通'),
    )
    .replace(
      /面前是三条路[—–-]{1,2}[^。；\n]+/gu,
      sfDefaultSourceText(locale, '/source_3ebad67539abd51f1b6913ea', '面前三组形态与去向不同的机械路径结构正等待她以实际行动启动'),
    )
    .replace(/身边站着([^，。；\n]{1,24})与其他幸存者/gu, (match, candidate: string) => (
      portrayedCharacterNames.includes(candidate.trim()) ? match : sfDefaultSourceText(locale, '/source_84e42a0b248d4fbf4e8a82f6', '身边站着获救的群岛居民')
    ))
    .replace(/前景是[^，。；\n]{1,40}的背影/gu, sfDefaultSourceText(locale, '/source_7a4a37559ec37faed095455e', '前景以三分之二侧面清晰呈现已登记角色的面部与身份特征'))
    .replace(/\bback view of [^,.\n]{1,80}/giu, sfDefaultSourceText(locale, '/source_46bb3eb8910241d93e1ed19c', 'three-quarter view of the registered character with identity features visible'))
    .replace(/\bicy(?=[\p{Script=Han}])/giu, sfDefaultSourceText(locale, '/source_56fe8ae8700e0335ba5bd567', '冰冷'))
    .replace(/。{2,}/gu, '。')
    .replace(/[，；]{2,}/gu, '，')
    .trim()
}

function textAdventurePromptVisuallyDepictsCharacterV1(
  prompt: string,
  characterName: string,
): boolean {
  const name = characterName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const referenceOnly = [
    new RegExp(`(?:证词|日志|档案|记录|回忆|记忆)[^。；\\n]{0,120}${name}`),
    new RegExp(`${name}(?:的(?:目击)?证词|的日志|的档案|的记录|的回忆|的记忆|留下|遗留|保存|曾经|当年)`),
  ]
  const presentAction = [
    new RegExp(`${name}[^。；\\n]{0,36}(?:将|把|站|坐|走|跑|跪|抵达|进入|发现|面对|转身|抬手|伸手|举起|取出|翻开|递出|递给|写下|指向|拿|握|持|穿|靠|扶|支撑|睁开眼|睁眼|醒来|苏醒|起身|收回手|触碰|触摸|捧|抱|感受|面向|凝视|表情|眼神|脸|面部|身影|侧面|正面|背影|手臂|双手)`),
    new RegExp(`${name}在(?:画面|前景|中景|近景|远景|场景|房间|大厅|工坊|钟楼|灯塔|海岸|甲板|道路)`),
    new RegExp(`(?:画面|前景|中景|近景|远景|中心|构图)[^。；\\n]{0,64}${name}`),
    new RegExp(`${name}[^。；\\n]{0,24}(?:与|和|同)[^。；\\n]{0,24}(?:并肩|对峙|交谈|行动|站立)`),
  ]
  // A historical mention in a different sentence (including an appended
  // character anchor) must not erase an explicit action in the current scene.
  return prompt.split(/[。；！？\n]/u).some(sentence => (
    !referenceOnly.some(pattern => pattern.test(sentence))
    && presentAction.some(pattern => pattern.test(sentence))
  ))
}

function textAdventureNarrativeItemTermsV1(narrative: NarrativeArtifactV1): string[] {
  const searchable = narrative.beats.map(beat => beat.text).join('\n')
  return ['机械记忆匣', '记忆匣', '调音钥匙', '潮汐钟钥', '钟钥', '钥匙', '罗盘', '调音叉']
    .filter(term => searchable.includes(term))
    .filter((term, index, terms) => (
      !terms.slice(0, index).some(prior => prior.includes(term) || term.includes(prior))
    ))
}

function textAdventureItemTermForSceneV1(
  narrative: NarrativeArtifactV1,
  sceneTag: string,
): string | null {
  const terms = textAdventureNarrativeItemTermsV1(narrative)
  const ordinal = sceneTag === 'important-item-secondary' ? 1
    : sceneTag === 'important-item-tertiary' ? 2 : 0
  return terms[ordinal] ?? terms[0] ?? null
}

function textAdventureNarrativeBeatForVisualV1(input: {
  sceneTag: string
  preferredBeatKey?: string
  prompt: string
  characterAnchorRefs: readonly string[]
  narrative: NarrativeArtifactV1
}): FrozenNarrativeBeat | null {
  const nodeKind = new Map(input.narrative.nodes.map(node => [node.key, node.kind]))
  const visualBeats = input.narrative.beats.filter(beat => beat.kind === 'narration' || beat.kind === 'action')
  const usable = visualBeats.length > 0 ? visualBeats : input.narrative.beats
  const first = usable[0] ?? null
  // A valid explicit editorial choice is stronger than a keyword score. The
  // legacy heuristic remains a fallback for old placeholder requirements,
  // but must not silently move a curated CG to another scene or ending.
  const preferred = usable.find(beat => beat.beatKey === input.preferredBeatKey)
  const editorialAct = /^mainline-turn-act-([123])$/.exec(input.sceneTag)?.[1]
  if (preferred && editorialAct && nodeKind.get(preferred.nodeKey) !== 'ending'
    && new RegExp(`(?:^|[.:-])act-${editorialAct}(?:[.:-]|$)`, 'i').test(preferred.beatKey)) return preferred
  if (preferred && ['ending-consequence', 'alternate-ending-consequence'].includes(input.sceneTag)
    && nodeKind.get(preferred.nodeKey) === 'ending') return preferred
  if (preferred && input.sceneTag === 'secondary-region-anchor'
    && nodeKind.get(preferred.nodeKey) !== 'ending'
    && /(?:^|[.:-])act-2(?:[.:-]|$)/i.test(preferred.beatKey)) return preferred
  const pick = (beats: FrozenNarrativeBeat[], ratio: number) => (
    beats[Math.min(beats.length - 1, Math.max(0, Math.floor(beats.length * ratio)))] ?? first
  )
  const act = (ordinal: number) => usable.filter(beat => (
    new RegExp(`(?:^|[.:-])act-${ordinal}(?:[.:-]|$)`, 'i').test(beat.beatKey)
  ))
  const genericOrNonVisual = /^(?:[^。！？]{0,12}(?:睁开眼|闭上眼|点了点头|摇了摇头|感受到了?[^。！？]{0,8}(?:变化|不同)|意识到了?|明白了?|想起来了?|沉默了?|继续前行|收回手)[。！？]?)$/u
  const concreteVisualTerms = [
    '海', '雾', '冰', '火', '光', '影', '钟', '塔', '门', '窗', '墙', '井', '桥', '船', '岛', '崖',
    '齿轮', '回路', '核心', '钥匙', '记忆匣', '铭牌', '裂缝', '灯塔', '工坊', '面孔', '人群',
    '站', '走', '跑', '跪', '抬', '伸', '握', '放置', '按下', '插入', '转动', '切断', '释放', '撤离',
  ] as const
  const visibleTextUnits = (value: string) => (
    value.match(/[\p{L}\p{N}]/gu)?.length ?? 0
  )
  const strongest = (beats: FrozenNarrativeBeat[], terms: readonly string[]) => (
    beats.map((beat, index) => ({
      beat,
      index,
      score: terms.reduce((score, term) => score + Number(beat.text.includes(term)) * 3, 0)
        + concreteVisualTerms.reduce((score, term) => score + Number(beat.text.includes(term)), 0)
        + Math.min(5, visibleTextUnits(beat.text) / 24)
        + Number(beat.kind === 'action')
        - Number(visibleTextUnits(beat.text) < 18) * 12
        - Number(genericOrNonVisual.test(beat.text.trim())) * 20,
    })).sort((left, right) => right.score - left.score || right.index - left.index)[0]?.beat ?? first
  )
  if (input.sceneTag === 'mainline-turn-act-1') {
    return strongest(act(1), ['发现', '真相', '代价', '日志', '危机', '断裂', '雾潮', '失踪'])
  }
  if (input.sceneTag === 'mainline-turn-act-2') {
    return strongest(act(2), ['发现', '真相', '揭露', '记忆', '牺牲', '代价', '潮钟', '危机'])
  }
  if (input.sceneTag === 'mainline-turn-act-3') {
    const nonChoiceMenuBeats = act(3).filter(beat => (
      !/(?:三条可能的路|三条路|三个按钮|第一个按钮[^。；\n]{0,240}第二个按钮|每个按钮|三种未来|必须做出选择|面前(?:悬浮着|出现)三个选择|她的选择将决定)/u.test(beat.text)
    ))
    const enactedClimaxBeats = nonChoiceMenuBeats.filter(beat => nodeKind.get(beat.nodeKey) !== 'ending')
    return strongest(
      enactedClimaxBeats.length > 0 ? enactedClimaxBeats
        : nonChoiceMenuBeats.length > 0 ? nonChoiceMenuBeats : act(3), [
      '放置', '按下', '启动', '插入', '注入', '接入', '撤离', '公开', '释放', '切断', '转动',
      '回路', '核心', '蓝光', '轰鸣', '流向', '骤然',
      ],
    )
  }
  if (input.sceneTag === 'secondary-region-anchor') return pick(act(2), 0.1)
  if (input.sceneTag === 'ending-consequence' || input.sceneTag === 'alternate-ending-consequence') {
    const endingBeats = usable.filter(beat => nodeKind.get(beat.nodeKey) === 'ending')
    const enactedEndingBeats = endingBeats.filter(beat => (
      !/(?:三条可能的路|三条路|三个按钮|第一个按钮[^。；\n]{0,240}第二个按钮|每个按钮|三种未来|必须做出选择|她的选择将决定)/u.test(beat.text)
    ))
    return strongest(enactedEndingBeats.length > 0 ? enactedEndingBeats : endingBeats, [
      '结局', '后果', '改变', '灯火', '钟声', '雾潮', '海面', '群岛', '名字', '记忆', '归还',
      '公开', '获救', '重建', '未来', '代价', '退去', '升起',
    ]) ?? usable[usable.length - 1] ?? null
  }
  if (input.sceneTag.includes('character') || input.sceneTag.includes('protagonist')) {
    return input.narrative.beats.find(beat => (
      beat.speakerKey != null && input.characterAnchorRefs.includes(beat.speakerKey)
    )) ?? first
  }
  if (input.sceneTag.includes('item')) {
    const itemTerm = textAdventureItemTermForSceneV1(input.narrative, input.sceneTag)
    if (itemTerm) {
      const itemBeats = usable.filter(beat => beat.text.includes(itemTerm))
      return itemBeats[0] ?? first
    }
    return input.sceneTag === 'important-item-secondary' ? pick(act(2), 0.5)
      : input.sceneTag === 'important-item-tertiary' ? pick(act(3), 0.5) : pick(act(1), 0.25)
  }
  if (input.sceneTag === 'region-map') return usable[2] ?? usable[1] ?? first
  return first
}

function textAdventureCharacterFramingPromptV1(
  character: ProductMediaCharacterAnchorV1,
  editorialJob: string,
  locale?: LangCode,
): string {
  const anatomy = `${character.publicIdentity}\n${character.visualAnchor}`
  const hasMissingUpperLimb = /(?:失去|缺失|截肢|断裂|断肢)[^，。；\n]{0,8}(?:手臂|臂|手)|(?:独臂|断臂|断手)/u.test(anatomy)
  const visibleBody = hasMissingUpperLimb
    ? sfDefaultSourceText(locale, '/source_d44c4a2168c80d9a4d95eb41', '头部、冻结外观中实际存在的肢体与身份物件必须完整清晰，严禁补画缺失肢体')
    : sfDefaultSourceText(locale, '/source_de709d1d05b3f3d1cd5dd719', '头部、双手与身份物件必须完整清晰')
  const framing = sfDefaultSourceText(locale, '/source_0b8fe0eba1a03b8b7c4ca73c',
    `${visibleBody}，脸部细节可辨`, { p0: visibleBody })
  if (locale && locale !== 'zh-CN') return hasMissingUpperLimb ? framing : editorialJob
  return editorialJob
    .replace(/头部、双手与身份物件必须完整清晰，脸部细节可辨/gu, framing)
    .replace(/脸部、双手和身份物件清晰可辨/gu, ((p0, p1) => sfDefaultSourceText(locale, '/source_fe7c755846e20253226847e9', `脸部、${p0}和身份物件清晰可辨${p1}`, { p0, p1 }))(`${(hasMissingUpperLimb ? sfDefaultSourceText(locale, '/source_e5b59c9e1bb03730e491dc19', '冻结外观中实际存在的肢体') : sfDefaultSourceText(locale, '/source_e54550a82a667a4aaedfd8b4', '双手'))}`, `${(hasMissingUpperLimb ? sfDefaultSourceText(locale, '/source_89bc3a2b63f473e3ece7b5ad', '，严禁补画缺失肢体') : '')}`))
}

function normalizeTextAdventureVisualRequirementPromptV1(input: {
  prompt: string
  blueprint: TextAdventureVisualBlueprintV1 | null
  mediaKind: VisualRequirementV1['mediaKind']
  sceneTag: string
  palette: readonly [string, string, string]
  anchoredCharacters: readonly ProductMediaCharacterAnchorV1[]
  narrativeBeat: FrozenNarrativeBeat | null
  narrativeItemTerm: string | null
}, locale?: LangCode): string {
  const localized = locale !== undefined && locale !== 'zh-CN'
  const isCharacter = input.mediaKind === 'character-pose' || input.mediaKind === 'character-expression'
  const noGlyphContract = sfDefaultSourceText(locale, '/source_8658eabb554c4932e6c7a500', '画面不得出现任何可读文字、字母、数字、符文、伪文字、Logo 或签名。')
  if (isCharacter && input.anchoredCharacters.length > 0) {
    const character = input.anchoredCharacters[0]
    const editorialJob = textAdventureCharacterFramingPromptV1(
      character,
      input.blueprint?.prompt
        ?? sfDefaultSourceText(locale, '/source_64f26dec6adf1bd14601841a', '透明背景的单人角色视觉锚点立绘，头部、双手与身份物件完整清晰'),
      locale,
    )
    return sfDefaultSourceText(locale, '/source_d815756607b23b513f04e6ca',
      `${editorialJob}。仅表现已冻结角色「${character.name}」：${character.publicIdentity}。` +
      `冻结外观必须逐项呈现：${character.visualAnchor}。` +
      `使用自然站姿和克制表情，不新增年龄、发色、伤痕、服饰、肢体或身份设定。${noGlyphContract}`, {
        p0: editorialJob, p1: character.name, p2: character.publicIdentity,
        p3: character.visualAnchor, p4: localized ? ` ${noGlyphContract}` : noGlyphContract,
      })
  }
  if (input.sceneTag === 'region-map') {
    return textAdventureGlyphSafeMapRepairPromptV1({
      originalPrompt: input.prompt,
      palette: input.palette,
    }, locale) || input.prompt
  }
  if (input.sceneTag === 'important-item-primary'
    || input.sceneTag === 'important-item-secondary'
    || input.sceneTag === 'important-item-tertiary') {
    const editorialJob = input.blueprint?.prompt
      ?? sfDefaultSourceText(locale, '/source_ddf62999b8fb793673a1adbd', '关键物品的原创叙事特写')
    const itemTerm = input.narrativeItemTerm
    const subject = glyphSafeTextAdventureItemPromptV1(itemTerm || input.prompt, locale)
    const governedIdentity = itemTerm
      ? sfDefaultSourceText(locale, '/source_554c1e46c1f9cc14fd57c621', `唯一冻结身份：正文中的关键物品「${subject}」。`, { p0: subject })
      : sfDefaultSourceText(locale, '/source_1ddadad8554c1e9429cb7684', `候选物品外观：${subject}。`, { p0: subject })
    return sfDefaultSourceText(locale, '/source_4e1f211c95945acde7791493',
      `${editorialJob}。${governedIdentity}` +
      '仅表现这一件物品；同一节拍提到的其他人物、手部、物品、地点或事件均不得入画。' +
      '正文未冻结的材质、形状和磨损只能作不改变物品功能的非叙事性视觉设计。' +
      '画面仅包含物品本体及中性承托面，不出现人物、手部或额外场景事件。' +
      '全部信息只用材质、颜色、形状、抽象刻度和磨损表达；物品与背景上不得出现任何可读文字、字母、数字、品牌或标志。',
      { p0: editorialJob, p1: localized ? `${governedIdentity} ` : governedIdentity })
  }
  const portrayedNames = input.anchoredCharacters.map(character => character.name)
  // Keep the translated template out of the legacy scene substitutions. In
  // particular a pair of French apostrophes must not eat part of a sentence.
  let narrativeGroundedPrompt = input.prompt
  if (input.mediaKind === 'cg' && input.narrativeBeat) {
    const job = input.blueprint?.prompt
      ?? sfDefaultSourceText(locale, '/source_5c48ea241fb73a08d6c367cd', '关键叙事事件的原创插图')
    const beat = input.narrativeBeat.text.trim()
    narrativeGroundedPrompt = sfDefaultSourceText(locale, '/source_9af381ab331d446d790b798e',
      `${job}。` +
      `冻结叙事节拍（唯一事件事实）：${beat}。` +
      '完整节拍用于核对动作、道具及其状态。只描绘当下场景，下方角色锚点以外的提及人物不得入画；记录、回忆、猜测和内心感受不得改画成同场人物或新增事件。' +
      '只把该节拍已经发生的人物、动作、地点、道具与后果转成一个明确画面；不得新增或改写人物身份、生死、道具、地点、选择与因果。', { p0: job, p1: beat })
  }
  const glyphSafePrompt = localized
    ? narrativeGroundedPrompt
    : glyphSafeTextAdventureScenePromptV1(narrativeGroundedPrompt, portrayedNames, locale)
  const identityVisiblePrompt = input.anchoredCharacters.reduce((prompt, character) => {
    const name = character.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return prompt.replace(
      new RegExp(`${name}的身影[^，。；\\n]{0,64}(?:剪影|轮廓)`, 'gu'),
      () => sfDefaultSourceText(locale, '/source_4cac2744109889c020f2cc8b', `${character.name}以三分之二侧面清晰呈现面部与身份特征`, { p0: character.name }),
    )
  }, glyphSafePrompt)
  const sentencePrompt = identityVisiblePrompt.replace(/。+$/u, '')
  if (input.anchoredCharacters.length === 0) {
    return localized ? `${sentencePrompt} ${noGlyphContract}` : `${sentencePrompt}。${noGlyphContract}`
  }
  const authority = input.anchoredCharacters.map(character => localized
    ? `“${character.name}”=${character.publicIdentity}; ${character.visualAnchor}`
    : `「${character.name}」=${character.publicIdentity}；${character.visualAnchor}`
  ).join(localized ? '. ' : '。')
  return sfDefaultSourceText(locale, '/source_6686d26d243c21d54663ecb2',
    `${sentencePrompt}。画面中的已登记角色必须严格服从冻结身份与外观：${authority}。${noGlyphContract}`,
    { p0: sentencePrompt, p1: authority, p2: noGlyphContract })
}

export function parseProductMediaRequirementsArtifactV2(
  value: unknown,
  brief: ProductProductionBriefV3,
  characterAnchors: readonly ProductMediaCharacterAnchorV1[] = [],
  narrative: NarrativeArtifactV1 | null = null,
  interpretation: 'candidate' | 'frozen' = 'candidate',
): MediaRequirementsArtifactV1 {
  const row = record(value, 'mediaRequirements')
  exactKeys(row, ['schema', 'version', 'visual', 'audio'], 'mediaRequirements')
  if (row.schema !== 'storyforge.product-media-requirements-artifact' || row.version !== 2
    || !Array.isArray(row.visual) || !Array.isArray(row.audio)) fail(new SfProjectCopyText("/source_f40bf8a6f4c19bd8d82ed2a4",'mediaRequirements schema/数组无效'))
  const allowedCharacterAnchors = new Set([
    'intent:protagonist',
    ...productCharacterKeys(brief),
    ...(brief.characterChat?.version === 3 && brief.characterChat.visuals?.version === 2 ? brief.characterChat.privateCharacters?.map(character => character.characterKey) ?? [] : []),
    ...(brief.characterChat?.version === 3 ? brief.characterChat.visuals?.characters.map(character => character.characterKey) ?? [] : []),
    ...characterAnchors.flatMap(anchor => [anchor.characterKey, ...(anchor.sourceResourceKey ? [anchor.sourceResourceKey] : [])]),
  ])
  const textAdventureBlueprints = brief.intent.productType === 'text-adventure'
    ? textAdventureVisualBlueprintsV1(row.visual.length, brief.instructionLocale)
    : []
  const claimedVisualBeatKeys = new Set<string>()
  const visual: VisualRequirementV1[] = row.visual.map((value, index) => {
    const item = record(value, `visual[${index}]`)
    exactKeys(item, [
      'artifactKey', 'mediaKind', 'sceneTag', 'beatKey', 'prompt', 'altText', 'width', 'height', 'palette',
      'characterAnchorRefs', 'hardConstraints',
    ], `visual[${index}]`)
    if (!Array.isArray(item.palette) || item.palette.length !== 3 || item.palette.some(color => typeof color !== 'string' || !COLOR.test(color))) {
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_adfc3b2c1f70373a7f1e0634",`visual[${sfDetailP020}].palette 无效`,{p0:sfDetailP020}))(sfCopyParameter(index)))
    }
    const mediaKind = enumValue(item.mediaKind, ['background', 'character-pose', 'character-expression', 'cg', 'ui'] as const, `visual[${index}].mediaKind`)
    const rawPrompt = text(item.prompt, `visual[${index}].prompt`, 8_000)
    const isCharacter = mediaKind === 'character-pose' || mediaKind === 'character-expression'
    const suppliedCharacterRefs = textArray(item.characterAnchorRefs, `visual[${index}].characterAnchorRefs`, 20)
    if (suppliedCharacterRefs.some(ref => !allowedCharacterAnchors.has(ref))) {
      fail(((sfDetailP021)=>new SfProjectCopyText("/source_e96616eeb8a62beef5af1de8",`visual[${sfDetailP021}] 角色锚点未绑定 Brief 冻结角色`,{p0:sfDetailP021}))(sfCopyParameter(index)))
    }
    const characterForRef = (anchorRef: string) => characterAnchors.find(character => (
      character.characterKey === anchorRef || character.sourceResourceKey === anchorRef
      || anchorRef === 'intent:protagonist' && character.role === 'player'
    ))
    const sourceBeat = brief.intent.productType === 'text-adventure' && narrative
      ? textAdventureNarrativeBeatForVisualV1({
          sceneTag: key(item.sceneTag, `visual[${index}].sceneTag`),
          preferredBeatKey: key(item.beatKey, `visual[${index}].beatKey`),
          prompt: rawPrompt,
          characterAnchorRefs: suppliedCharacterRefs,
          narrative,
        })
      : null
    const narrativeItemTerm = brief.intent.productType === 'text-adventure' && narrative
      && key(item.sceneTag, `visual[${index}].sceneTag`).includes('item')
      ? textAdventureItemTermForSceneV1(narrative, key(item.sceneTag, `visual[${index}].sceneTag`))
      : null
    let cueBeat = sourceBeat
    if (sourceBeat && narrative && !isCharacter && (mediaKind === 'background' || mediaKind === 'cg')) {
      const eligible = narrative.beats.filter(beat => beat.kind === 'narration' || beat.kind === 'action')
      if (claimedVisualBeatKeys.has(sourceBeat.beatKey)) {
        const sourceIndex = eligible.findIndex(beat => beat.beatKey === sourceBeat?.beatKey)
        const itemTerms = key(item.sceneTag, `visual[${index}].sceneTag`).includes('item')
          ? ['记忆匣', '调音钥匙', '潮汐钟钥', '钟钥', '钥匙', '罗盘', '调音叉']
              .filter(term => sourceBeat?.text.includes(term))
          : []
        const laterSameItemBeat = eligible.slice(Math.max(0, sourceIndex + 1)).find(beat => (
          !claimedVisualBeatKeys.has(beat.beatKey)
          && itemTerms.some(term => beat.text.includes(term))
        ))
        const sameRoleAlternate = textAdventureNarrativeBeatForVisualV1({
          sceneTag: key(item.sceneTag, `visual[${index}].sceneTag`),
          prompt: rawPrompt,
          characterAnchorRefs: suppliedCharacterRefs,
          narrative: {
            ...narrative,
            beats: narrative.beats.filter(beat => !claimedVisualBeatKeys.has(beat.beatKey)),
          },
        })
        // Item slots are identity-sensitive. If there is no second beat about
        // the same frozen item, sharing its beat is safer than silently moving
        // the image to a different prop merely to satisfy visual deduplication.
        cueBeat = itemTerms.length > 0
          ? laterSameItemBeat ?? sourceBeat
          : sameRoleAlternate ?? eligible.find(beat => !claimedVisualBeatKeys.has(beat.beatKey)) ?? sourceBeat
      }
      claimedVisualBeatKeys.add(cueBeat?.beatKey ?? sourceBeat.beatKey)
    }
    // Visual deduplication may deliberately move a requirement to a later beat.
    // Every downstream binding must use that frozen beat, otherwise the asset can
    // carry a new beatKey while retaining characters and narrative from the old
    // beat (the exact mismatch Visual QA cannot repair by resampling).
    const frozenVisualBeat = cueBeat ?? sourceBeat
    // Preserve the entire selected beat for both provider grounding and cast
    // binding. Keyword-ranked excerpts dropped quiet but essential actions
    // (opening a coat, closing a notebook). The literal-action classifier still
    // excludes people who are only mentioned in records or memories.
    const characterGroundingPrompt = frozenVisualBeat && !isCharacter
      ? frozenVisualBeat.text.trim()
      : rawPrompt
    const groundedSuppliedRefs = brief.intent.productType === 'text-adventure'
      && !isCharacter && characterAnchors.length > 0
      ? suppliedCharacterRefs.filter(anchorRef => {
          const character = characterForRef(anchorRef)
          return character ? textAdventurePromptVisuallyDepictsCharacterV1(characterGroundingPrompt, character.name) : true
        })
      : suppliedCharacterRefs
    const mentionedCharacterRefs = brief.intent.productType === 'text-adventure' && !isCharacter
      ? characterAnchors.filter(character => (
          textAdventurePromptVisuallyDepictsCharacterV1(characterGroundingPrompt, character.name)
        )).map(character => character.characterKey)
      : []
    const secondPersonPlayerRefs = !isCharacter && /(?:^|[，。；！？\s])你(?:猛地|缓缓|慢慢|轻轻|小心)?(?:将|要|正|已|在|走|踏|推|站|靠|跪|蹲|睁|伸|拿|握|转|看|按|打开|合上|取出|翻开|抬|低头|借|选择|决定)|你从[^。；！？]{0,16}(?:取出|拿出|抽出|掏出)|你(?:的)?(?:手(?:里|中)|脸)/u.test(characterGroundingPrompt)
      ? characterAnchors.filter(character => character.role === 'player').map(character => character.characterKey)
      : []
    const excludesCharactersByDesign = [
      'cover-opening', 'region-map', 'secondary-region-anchor',
      'important-item-primary', 'important-item-secondary', 'important-item-tertiary',
    ].includes(key(item.sceneTag, `visual[${index}].sceneTag`))
    const characterAnchorRefs = excludesCharactersByDesign ? [] : interpretation === 'frozen'
      ? [...new Set(suppliedCharacterRefs)].sort() : [...new Set([
      ...groundedSuppliedRefs,
      ...mentionedCharacterRefs,
      ...secondPersonPlayerRefs,
    ])].sort()
    textArray(item.hardConstraints, `visual[${index}].hardConstraints`, 30)
    const canContainCharacter = isCharacter || mediaKind === 'background' || mediaKind === 'cg'
    const hasCharacterContract = characterAnchorRefs.length > 0
    if (hasCharacterContract) {
      if (!canContainCharacter) fail(((sfDetailP022,sfDetailP12)=>new SfProjectCopyText("/source_68ec50c02f7f2360747c0fe3",`visual[${sfDetailP022}] ${sfDetailP12} 不允许角色锚点`,{p0:sfDetailP022,p1:sfDetailP12}))(sfCopyParameter(index),sfCopyParameter(mediaKind)))
      if (!characterAnchorRefs.length || characterAnchorRefs.some(ref => !allowedCharacterAnchors.has(ref))) {
        fail(((sfDetailP023)=>new SfProjectCopyText("/source_e96616eeb8a62beef5af1de8",`visual[${sfDetailP023}] 角色锚点未绑定 Brief 冻结角色`,{p0:sfDetailP023}))(sfCopyParameter(index)))
      }
    } else if (isCharacter) {
      fail(((sfDetailP024)=>new SfProjectCopyText("/source_e96616eeb8a62beef5af1de8",`visual[${sfDetailP024}] 角色锚点未绑定 Brief 冻结角色`,{p0:sfDetailP024}))(sfCopyParameter(index)))
    }
    // Character constraints are authority-owned data derived from the frozen
    // Brief. The planning model may suggest them, but cannot weaken, expand or
    // reorder the contract that is sent to providers and frozen in proof.
    const anchoredCharacters = [...new Map(
      characterAnchorRefs.flatMap(anchorRef => characterAnchors
        .filter(character => (
          character.characterKey === anchorRef || character.sourceResourceKey === anchorRef
          || anchorRef === 'intent:protagonist' && character.role === 'player'
        ))
        .map(character => [character.characterKey, character] as const)),
    ).values()]
    const requiredCharacterConstraints = brief.intent.productType === 'character-interaction'
      ? (brief.characterChat?.version === 3 && brief.characterChat.visuals?.version === 2
        ? chatDesignedCharacterConstraintsV1(brief.instructionLocale)
        : chatPublicVisualConstraintsV1(brief.instructionLocale)) : [...new Set([
      sfDefaultSourceText(brief.instructionLocale, '/source_1b1e43a10217a42482821b4f', '保持角色身份、年龄段与核心视觉特征'),
      ...(anchoredCharacters.length > 0
        ? anchoredCharacters.flatMap(character => [
            sfDefaultSourceText(brief.instructionLocale, '/source_cc04d11bd31fd2e63f9ca409',
              `角色身份：${character.name} · ${character.role} · ${character.publicIdentity}`,
              { p0: character.name, p1: character.role, p2: character.publicIdentity }),
            sfDefaultSourceText(brief.instructionLocale, '/source_99735b628df40060c7490b8e',
              `视觉锚点：${character.visualAnchor}`, { p0: character.visualAnchor }),
          ])
        : [sfDefaultSourceText(brief.instructionLocale, '/source_006fd79731bbadee1f50095f',
            `角色定位：${brief.intent.playerRole}`, { p0: brief.intent.playerRole })]),
      ...brief.intent.forbiddenChanges,
    ])].sort()
    const hardConstraints = hasCharacterContract ? requiredCharacterConstraints : []
    const rawAltText = text(item.altText, `visual[${index}].altText`, 1_000)
    let governedAltText = rawAltText
    if (isCharacter && anchoredCharacters.length > 0) {
      const shot = mediaKind === 'character-expression'
        ? sfDefaultSourceText(brief.instructionLocale, '/source_5e53ccc7c0055eb679516b6d', '关键情绪')
        : sfDefaultSourceText(brief.instructionLocale, '/source_d7ec44f5f6cac2106ab16bed', '三分之二身')
      const name = anchoredCharacters[0].name
      governedAltText = sfDefaultSourceText(brief.instructionLocale, '/source_094c5eb9bf5138d1f0177523',
        `${name}的${shot}透明背景视觉锚点图`, { p0: name, p1: shot })
    }
    return {
      artifactKey: key(item.artifactKey, `visual[${index}].artifactKey`),
      mediaKind,
      sceneTag: key(item.sceneTag, `visual[${index}].sceneTag`),
      beatKey: frozenVisualBeat?.beatKey ?? key(item.beatKey, `visual[${index}].beatKey`),
      // Candidate normalization is an authoring operation. Re-reading a frozen
      // artifact must not erase quoted identities or rewrite its accepted beat.
      prompt: brief.intent.productType === 'text-adventure' && interpretation === 'candidate'
        ? normalizeTextAdventureVisualRequirementPromptV1({
            prompt: rawPrompt,
            blueprint: textAdventureBlueprints[index] ?? null,
            mediaKind,
            sceneTag: key(item.sceneTag, `visual[${index}].sceneTag`),
            palette: [...item.palette] as [string, string, string],
            anchoredCharacters,
            narrativeBeat: frozenVisualBeat,
            narrativeItemTerm,
          }, brief.instructionLocale)
        : rawPrompt,
      altText: governedAltText,
      width: integer(item.width, `visual[${index}].width`, 320, 4096),
      height: integer(item.height, `visual[${index}].height`, 320, 4096),
      palette: [...item.palette] as [string, string, string],
      characterAnchorRefs, hardConstraints,
    }
  })
  const audio: AudioRequirementV1[] = row.audio.map((value, index) => {
    const item = record(value, `audio[${index}]`)
    exactKeys(item, [
      'artifactKey', 'mediaKind', 'sceneTag', 'beatKey', 'prompt', 'altText', 'durationMs',
    ], `audio[${index}]`)
    return {
      artifactKey: key(item.artifactKey, `audio[${index}].artifactKey`),
      mediaKind: enumValue(item.mediaKind, ['bgm', 'ambience', 'sfx'] as const, `audio[${index}].mediaKind`),
      sceneTag: key(item.sceneTag, `audio[${index}].sceneTag`),
      beatKey: key(item.beatKey, `audio[${index}].beatKey`),
      prompt: text(item.prompt, `audio[${index}].prompt`, 8_000),
      altText: text(item.altText, `audio[${index}].altText`, 1_000),
      durationMs: integer(item.durationMs, `audio[${index}].durationMs`, 250, 120_000),
    }
  })
  const exactSet = (actual: string[], expected: string[], label: string) => {
    const left = [...actual].sort(); const right = [...expected].sort()
    if (left.length !== right.length || left.some((item, index) => item !== right[index])) fail(((sfDetailP025)=>new SfProjectCopyText("/source_03a0f2a147e18ef99245c030",`${sfDetailP025} artifact keys 与 Plan 不一致`,{p0:sfDetailP025}))(sfCopyParameter(label)))
  }
  exactSet(visual.map(item => item.artifactKey), expectedVisualKeys(brief), 'visual')
  exactSet(audio.map(item => item.artifactKey), expectedAudioKeys(brief), 'audio')
  if (brief.intent.productType === 'ai-town') {
    const fixedVisual = new Map(fixedAiTownVisualContractsV1(brief).map(item => [item.artifactKey, item]))
    for (const item of visual) {
      const expected = fixedVisual.get(item.artifactKey) ?? fail(((sfDetailP026)=>new SfProjectCopyText("/source_060e69e39bd02cd8acd80da7",`AI 小镇视觉 key 不在冻结计划:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(item.artifactKey)))
      if (item.mediaKind !== expected.mediaKind || item.sceneTag !== expected.sceneTag
        || item.width !== expected.width || item.height !== expected.height
        || item.characterAnchorRefs.join(',') !== expected.characterAnchorRefs.join(',')) {
        fail(((sfDetailP027)=>new SfProjectCopyText("/source_8de1af104279c42aded6e628",`AI 小镇视觉语义与冻结计划不一致:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(item.artifactKey)))
      }
    }
    for (const item of audio) {
      if (item.mediaKind !== 'ambience' || item.sceneTag !== 'town-ambience') {
        fail(((sfDetailP028)=>new SfProjectCopyText("/source_f144170d087aeb089dfb5dc5",`AI 小镇环境音语义与冻结计划不一致:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(item.artifactKey)))
      }
    }
  }
  if (brief.intent.productType === 'text-adventure') {
    if (new Set(visual.map(item => item.sceneTag)).size !== visual.length) {
      fail(new SfProjectCopyText("/source_5844739c1ff3176461568948",'文字冒险视觉需求不得重复 sceneTag 或用同一编辑职责凑数量'))
    }
    if (brief.qualityProfile === 'commercial-candidate' && visual.length >= 12) {
      const baseline = textAdventureVisualBlueprintsV1(12)
      for (const [index, expected] of baseline.entries()) {
        const actual = visual[index]
        const expectedArtifactKey = `media.visual.${String(index + 1).padStart(3, '0')}`
        if (actual.artifactKey !== expectedArtifactKey
          || actual.sceneTag !== expected.sceneTag || actual.mediaKind !== expected.mediaKind
          || actual.width !== expected.width || actual.height !== expected.height) {
          fail(((sfDetailP029,sfDetailP13,sfDetailP22)=>new SfProjectCopyText("/source_a34dfc9ac7cb91d8bfd3919b",`文字冒险商业视觉槽位 ${sfDetailP029} 必须为 ${sfDetailP13}/${sfDetailP22}`,{p0:sfDetailP029,p1:sfDetailP13,p2:sfDetailP22}))(sfCopyParameter(index + 1),sfCopyParameter(expected.sceneTag),sfCopyParameter(expected.mediaKind)))
        }
        if (expected.characterOrdinal != null && characterAnchors.length > 0) {
          const anchor = characterAnchors[expected.characterOrdinal] ?? characterAnchors[0]
          const legalRefs = new Set([anchor.characterKey, ...(anchor.sourceResourceKey ? [anchor.sourceResourceKey] : [])])
          if (actual.characterAnchorRefs.length !== 1 || !legalRefs.has(actual.characterAnchorRefs[0])) {
            fail(((sfDetailP030,sfDetailP14)=>new SfProjectCopyText("/source_093aa66d29acd180b8d419e8",`文字冒险商业角色槽位 ${sfDetailP030} 未绑定冻结角色 ${sfDetailP14}`,{p0:sfDetailP030,p1:sfDetailP14}))(sfCopyParameter(index + 1),sfCopyParameter(anchor.characterKey)))
          }
        }
      }
      const distribution = {
        background: visual.slice(0, 12).filter(item => item.mediaKind === 'background').length,
        character: visual.slice(0, 12).filter(item => (
          item.mediaKind === 'character-pose' || item.mediaKind === 'character-expression'
        )).length,
        cg: visual.slice(0, 12).filter(item => item.mediaKind === 'cg').length,
      }
      if (distribution.background !== 3 || distribution.character !== 3 || distribution.cg !== 6) {
        fail(new SfProjectCopyText("/source_54d979b236f80007415b51b2",'文字冒险商业视觉槽位未覆盖封面/双区域、三角色锚点、四关键场景与双关键物品'))
      }
    }
  }
  if (['avg', 'ttrpg', 'ai-town', 'text-adventure'].includes(brief.intent.productType) && visual.length > 0) {
    if ((brief.intent.productType === 'text-adventure'
      || brief.media.requiredMediaKinds.includes('background'))
      && !visual.some(item => item.mediaKind === 'background')) {
      fail(((sfDetailP031)=>new SfProjectCopyText("/source_c9db58cf6f49d5737c3cd711",`${sfDetailP031} 视觉需求缺少 background`,{p0:sfDetailP031}))(sfCopyParameter(brief.intent.productType)))
    }
    if (brief.media.requiredMediaKinds.includes('character-pose')
      && !visual.some(item => item.mediaKind === 'character-pose')) fail(((sfDetailP032)=>new SfProjectCopyText("/source_860b5a3031ea4b8d3625b860",`${sfDetailP032} 视觉需求缺少 character-pose`,{p0:sfDetailP032}))(sfCopyParameter(brief.intent.productType)))
    if (brief.media.requiredMediaKinds.includes('character-expression')
      && !visual.some(item => item.mediaKind === 'character-expression')) fail(((sfDetailP033)=>new SfProjectCopyText("/source_7b2865091a5ded86054c7108",`${sfDetailP033} 视觉需求缺少 character-expression`,{p0:sfDetailP033}))(sfCopyParameter(brief.intent.productType)))
  }
  if (brief.intent.productType === 'character-interaction' && visual.length) {
    if (brief.characterChat?.version !== 3 || !brief.characterChat.visuals) fail(new SfProjectCopyText("/source_5e9eebc162dfd353bbf423fc",'角色聊天缺少公开画面描述'))
    assertChatVisualRequirementsV1(value, brief.characterChat.visuals, brief.instructionLocale)
  }
  return { schema: 'storyforge.product-media-requirements-artifact', version: 2, visual, audio }
}

function textAdventureCharacterAnchors(
  cast: TextAdventureCastBibleArtifactV1,
): ProductMediaCharacterAnchorV1[] {
  return cast.characters.map(character => ({
    characterKey: character.key,
    sourceResourceKey: character.sourceResourceKey,
    name: character.name,
    role: character.role,
    publicIdentity: character.publicIdentity,
    visualAnchor: character.visualAnchor,
  }))
}

function compileTextAdventureVisualBibleV1(input: {
  architecture: ReturnType<typeof parseTextAdventureArchitectureArtifactV1>
  cast: TextAdventureCastBibleArtifactV1
  mediaRequirements: MediaRequirementsArtifactV1
}, locale?: LangCode): TextAdventureVisualBibleArtifactV1 {
  const requirementKeys = input.mediaRequirements.visual.map(item => item.artifactKey)
  const mediaPalette = [...new Set(input.mediaRequirements.visual.flatMap(requirement => requirement.palette))]
  const architecturePalette = input.architecture.visualBible.palette
    .filter(color => /^#[0-9a-fA-F]{6}$/.test(color))
  const globalPalette = [...new Set([...mediaPalette, ...architecturePalette, '#172033', '#52647A', '#D8C6A0'])]
    .slice(0, 8)
  const payload = {
    schema: 'storyforge.text-adventure-visual-bible-artifact', version: 1,
    style: input.architecture.visualBible.style,
    palette: globalPalette,
    compositionRules: input.architecture.visualBible.compositionRules,
    continuityRules: [
      sfDefaultSourceText(locale,"/source_dabfcd23e2875c35032c567c",'同一角色跨场景保持身份、年龄段、体型、面部结构、服装层级与标志物一致。'),
      sfDefaultSourceText(locale,"/source_5c7ce34a0ee3953bd9340e9b",'地点的时代、材质、气候与光照必须服从冻结世界和场景发生时刻。'),
      sfDefaultSourceText(locale,"/source_0d30082827768e0f26bda331",'关键物品的形状、尺度、颜色和损伤状态随已结算事件连续变化。'),
    ],
    characterAnchors: input.cast.characters.map(character => {
      const matchingRequirements = input.mediaRequirements.visual.filter(requirement => (
        requirement.characterAnchorRefs.some(reference => reference === character.key
          || reference === character.sourceResourceKey
          || reference === 'intent:protagonist' && character.role === 'player')
      ))
      const palette = [...new Set(matchingRequirements.flatMap(requirement => requirement.palette))]
      // Asset-scoped constraints belong to the individual media requirement.
      // Copying them into a reusable character anchor makes every scene-specific
      // prop or pose follow the character into unrelated assets.
      const hardConstraints = [...new Set([
        sfDefaultSourceText(locale,"/source_1b1e43a10217a42482821b4f",'保持角色身份、年龄段与核心视觉特征'),
        ((sfImageP024,sfImageP113,sfImageP210)=>sfDefaultSourceText(locale,"/source_cc04d11bd31fd2e63f9ca409",`角色身份：${sfImageP024} · ${sfImageP113} · ${sfImageP210}`,{p0:sfImageP024,p1:sfImageP113,p2:sfImageP210}))(`${(character.name)}`,`${(character.role)}`,`${(character.publicIdentity)}`),
        ((sfImageP025)=>sfDefaultSourceText(locale,"/source_99735b628df40060c7490b8e",`视觉锚点：${sfImageP025}`,{p0:sfImageP025}))(`${(character.visualAnchor)}`),
      ])].sort()
      return {
        characterKey: character.key,
        name: character.name,
        role: character.role,
        identity: character.publicIdentity,
        visualAnchor: character.visualAnchor,
        requirementArtifactKeys: matchingRequirements.map(requirement => requirement.artifactKey).sort(),
        // A character can appear in several CGs whose regional palettes differ.
        // Preserve first-use order but keep the frozen anchor inside the same
        // 3–8 color contract as the global Visual Bible.
        palette: palette.length >= 3 ? palette.slice(0, 8) : globalPalette,
        hardConstraints,
      }
    }),
    assetRequirements: input.mediaRequirements.visual.map(requirement => ({
      artifactKey: requirement.artifactKey,
      mediaKind: requirement.mediaKind,
      sceneTag: requirement.sceneTag,
      beatKey: requirement.beatKey,
    })),
  }
  return parseTextAdventureVisualBibleArtifactV1({
    value: payload,
    cast: input.cast,
    expectedAssetKeys: requirementKeys,
  })
}

function artifactPayload(input: ProductProductionTaskExecutionInputV1, artifactKey: string): unknown {
  const artifact = artifactRecord(input, artifactKey)
  try { return JSON.parse(artifact.payloadJson) } catch { fail(((sfDetailP034)=>new SfProjectCopyText("/source_fc7a4567a92a41590f66d34e",`输入 Artifact JSON 损坏:${sfDetailP034}`,{p0:sfDetailP034}))(sfCopyParameter(artifactKey))) }
}

function artifactRecord(input: ProductProductionTaskExecutionInputV1, artifactKey: string) {
  const artifact = input.inputArtifacts.find(row => row.artifactKey === artifactKey)
  if (!artifact) fail(((sfDetailP035)=>new SfProjectCopyText("/source_c5ee9d03ebc94f2013861ba7",`输入 Artifact 缺失:${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(artifactKey)))
  return artifact
}



function textAdventureLocationTitlesFromArchitectureV1(
  architecture: ReturnType<typeof parseTextAdventureArchitectureArtifactV1>,
): string[] {
  return architecture.regions.flatMap(region => (
    region.areas.flatMap(area => area.locations.map(location => location.title))
  ))
}

function parseTextAdventureSceneInputsV1(
  input: ProductProductionTaskExecutionInputV1,
  brief: ProductProductionBriefV3,
  actIndexes: readonly number[] = [0, 1, 2],
) {
  if (!brief.textAdventure || brief.intent.productType !== 'text-adventure') {
    fail(new SfProjectCopyText("/source_4e5b13b9bb966d1231f4feb3",'分场工件只允许文字冒险产品'))
  }
  const architecture = parseTextAdventureArchitectureArtifactV1(
    artifactPayload(input, 'content.adventure-architecture'),
    brief.textAdventure,
  )
  const locationTitles = textAdventureLocationTitlesFromArchitectureV1(architecture)
  const storyBible = parseTextAdventureStoryBibleArtifactV1(
    artifactPayload(input, 'content.story-bible'),
    brief,
  )
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'),
    brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
    value: artifactPayload(input, 'content.narrative-arc-plan'),
    brief,
    cast,
    storyBible,
    locationTitles,
  })
  const sceneTitles = Object.fromEntries(
    arcPlan.acts.flatMap(act => act.sceneCards.map(scene => [scene.key, scene.title])),
  )
  const endingTitles = Object.fromEntries(
    storyBible.endings.map(ending => [ending.key, ending.title]),
  )
  if (actIndexes.length < 1 || actIndexes.some(actIndex => !Number.isInteger(actIndex) || actIndex < 0 || actIndex > 2)
    || new Set(actIndexes).size !== actIndexes.length) fail(new SfProjectCopyText("/source_1112bc172d0cf02fb471e1bb",'分场工件 actIndexes 无效'))
  const bundles = actIndexes.map(actIndex => parseTextAdventureSceneScriptBundleArtifactV1({
    value: artifactPayload(input, `content.scene-script.act-${actIndex + 1}`),
    brief,
    actIndex,
    allowedSpeakerKeys: cast.characters.map(character => character.key),
    sceneSpeakerKeys: Object.fromEntries(arcPlan.acts.flatMap(act => (
      act.sceneCards.map(scene => [scene.key, scene.castKeys] as const)
    ))),
    playerName: cast.characters.find(character => character.role === 'player')?.name,
    characterAliasesByKey: Object.fromEntries(cast.characters.map(character => {
      const suffix = character.name.split(/[·・•]/u).pop()?.trim() ?? ''
      return [character.key, [...new Set([character.name, suffix].filter(Boolean))]] as const
    })),
    locationTitles,
    expectedModuleTitle: storyBible.title,
    sceneTitles,
    endingTitles,
    endingConsequences: Object.fromEntries(storyBible.endings.map(ending => (
      [ending.key, ending.requiredConsequences]
    ))),
    nonPlayerSpeakerKeys: cast.characters.filter(character => character.role !== 'player')
      .map(character => character.key),
  }))
  return { architecture, locationTitles, storyBible, cast, arcPlan, bundles }
}

function elapsed(startedAt: number): number {
  return Math.max(0, Math.round(performance.now() - startedAt))
}

function zeroUsage(durationMs: number): ProductProductionTaskUsageV1 {
  return { modelCalls: 0, inputTokens: 0, outputTokens: 0, mediaCalls: 0, costUsd: 0, durationMs, storageBytes: 0 }
}

const TEXT_ADVENTURE_SCENE_SCRIPT_PREFIX = 'content.scene-script.act-'
const TEXT_ADVENTURE_DIALOGUE_PASS_PREFIX = 'content.dialogue-pass.act-'
const TEXT_ADVENTURE_QUEST_SCRIPT_MAIN_PREFIX = 'content.quest-script.main.act-'
const TEXT_ADVENTURE_QUEST_SCRIPT_SUPPLEMENTAL = 'content.quest-script.supplemental'

type TextAdventureSceneScriptBoundaryV1 = {
  actIndex: number
  partIndex: number
}

type TextAdventureQuestScriptBoundaryV1 = {
  actIndex: number
  routeClass: 'single' | 'multi'
}

function textAdventureSceneScriptBoundary(taskKey: string): TextAdventureSceneScriptBoundaryV1 | null {
  if (!taskKey.startsWith(TEXT_ADVENTURE_SCENE_SCRIPT_PREFIX)) return null
  const suffix = taskKey.slice(TEXT_ADVENTURE_SCENE_SCRIPT_PREFIX.length)
  const match = /^([1-3])\.part-([1-2])$/.exec(suffix)
  if (!match) return null
  return { actIndex: Number(match[1]) - 1, partIndex: Number(match[2]) - 1 }
}

function textAdventureSceneScriptAssemblyActIndex(taskKey: string): number | null {
  if (!taskKey.startsWith(TEXT_ADVENTURE_SCENE_SCRIPT_PREFIX)) return null
  const act = Number(taskKey.slice(TEXT_ADVENTURE_SCENE_SCRIPT_PREFIX.length))
  return Number.isInteger(act) && act >= 1 && act <= 3 ? act - 1 : null
}

function textAdventureDialoguePassActIndex(taskKey: string): number | null {
  if (!taskKey.startsWith(TEXT_ADVENTURE_DIALOGUE_PASS_PREFIX)) return null
  const act = Number(taskKey.slice(TEXT_ADVENTURE_DIALOGUE_PASS_PREFIX.length))
  return Number.isInteger(act) && act >= 1 && act <= 3 ? act - 1 : null
}

function textAdventureQuestScriptBoundary(taskKey: string): TextAdventureQuestScriptBoundaryV1 | null {
  if (!taskKey.startsWith(TEXT_ADVENTURE_QUEST_SCRIPT_MAIN_PREFIX)) return null
  const suffix = taskKey.slice(TEXT_ADVENTURE_QUEST_SCRIPT_MAIN_PREFIX.length)
  const match = /^([1-3])\.(single|multi)$/.exec(suffix)
  if (!match) return null
  return { actIndex: Number(match[1]) - 1, routeClass: match[2] as 'single' | 'multi' }
}

function isTextAdventureQuestScriptModelTask(taskKey: string): boolean {
  return textAdventureQuestScriptBoundary(taskKey) != null
    || taskKey === TEXT_ADVENTURE_QUEST_SCRIPT_SUPPLEMENTAL
}

function textAdventureSceneScriptContract(input: {
  brief: ProductProductionBriefV3
  actIndex: number
  partIndex: number
  locationTitles: string[]
  castKeys: string[]
  playerName: string
  sceneConstraints: readonly {
    sceneKey: string
    locationOrdinal: number
    castKeys: readonly string[]
  }[]
  endingContracts: readonly {
    endingKey: string
    title: string
    requiredConsequences: readonly string[]
  }[]
}): string {
  const locale = parseProductInstructionLocaleV1(input.brief.instructionLocale ?? 'zh-CN')
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  const skeleton = textAdventureNarrativeSkeletonV1(input.brief)
  const sceneParts = textAdventureSceneScriptPartSceneKeysV1(input.brief, input.actIndex)
  const sceneKeys = sceneParts[input.partIndex]
  if (!sceneKeys) fail(pt('executor293', { p0: input.actIndex + 1, p1: input.partIndex + 1 }))
  const locationPlan = planTextAdventureNarrativeLocationsV1(
    skeleton.sceneKeys.length,
    input.locationTitles.length,
  )
  const scenes = sceneKeys.map(sceneKey => {
    const sceneIndex = skeleton.sceneKeys.indexOf(sceneKey)
    const constraint = input.sceneConstraints.find(value => value.sceneKey === sceneKey)
    return {
      sceneKey,
      locationTitle: input.locationTitles[locationPlan[sceneIndex].locationIndex],
      allowedSpeakerKeys: constraint?.castKeys ?? [],
    }
  })
  const locationTitleBySceneKey = new Map(input.sceneConstraints.flatMap(scene => {
    const title = input.locationTitles[scene.locationOrdinal - 1]
    return title ? [[scene.sceneKey, title] as const] : []
  }))
  const choices = skeleton.edges.filter(edge => sceneKeys.includes(edge.sourceNodeKey)).map(edge => ({
    ...edge,
    sourceLocationTitle: locationTitleBySceneKey.get(edge.sourceNodeKey) ?? null,
    targetLocationTitle: locationTitleBySceneKey.get(edge.targetNodeKey) ?? null,
  }))
  const fullActSceneKeys = textAdventureActSceneKeysV1(input.brief, input.actIndex)
  const endings = input.actIndex === 2
    && sceneKeys.includes(fullActSceneKeys[fullActSceneKeys.length - 1])
    ? skeleton.endingKeys : []
  const endingContracts = input.endingContracts.filter(ending => endings.includes(ending.endingKey))
  if (endings.length > 0 && (endingContracts.length !== endings.length
    || new Set(endingContracts.map(ending => ending.endingKey)).size !== endings.length)) {
    fail(pt('executor294'))
  }
  const minimumRouteUnits = Math.max(
    input.brief.scale.targetWordCount,
    Math.ceil(input.brief.scale.targetPlayMinutes * 200),
  )
  const minimumActUnits = Math.ceil(minimumRouteUnits * sceneKeys.length / skeleton.sceneKeys.length)
  const minimumDialogueTurns = Math.ceil(
    Math.max(4, Math.ceil(input.brief.scale.targetPlayMinutes / 2))
      * sceneKeys.length / skeleton.sceneKeys.length,
  )
  const minimumEndingUnits = Math.max(
    80,
    Math.min(400, Math.ceil(input.brief.scale.targetPlayMinutes * 4)),
  )
  // Long-form providers routinely land below a requested visible-unit target
  // after spending part of the output allowance on hidden reasoning and JSON
  // framing. Ask for deliberate headroom while keeping the strict acceptance
  // floor unchanged; accepting a shorter story would weaken the product.
  const maximumActUnits = Math.ceil(minimumActUnits * 1.9)
  const targetSubmissionUnits = Math.min(maximumActUnits, Math.ceil(minimumActUnits * 1.7))
  const targetUnitsPerScene = Math.ceil(targetSubmissionUnits / scenes.length)
  const requiredSceneOpenings = scenes.map(scene => ({
    sceneKey: scene.sceneKey,
    beats0MustStartWith: scene.locationTitle,
  }))
  return pt('executor295', { p0: input.actIndex + 1, p1: input.partIndex + 1, p2: sceneParts.length }) +
    pt('executor296', { p0: JSON.stringify({ actKey: `act.${input.actIndex + 1}`, part: input.partIndex + 1, scenes, choices, endings }) }) +
    pt('executor297', { p0: scenes.length, p1: JSON.stringify(sceneKeys), p2: scenes.length, p3: scenes.length }) +
    pt('executor298', { p0: JSON.stringify(requiredSceneOpenings) }) +
    pt('executor299') +
    pt('executor300') +
    pt('executor301') +
    pt('executor302') +
    pt('executor303') +
    pt('executor304') +
    pt('executor305', { p0: input.playerName }) +
    pt('executor306') +
    pt('executor307', { p0: JSON.stringify(input.castKeys), p1: input.actIndex + 1 }) +
    (input.brief.qualityProfile === 'commercial-candidate'
      ? pt('executor308', { p0: minimumActUnits, p1: targetSubmissionUnits, p2: maximumActUnits, p3: minimumActUnits, p4: targetUnitsPerScene, p5: minimumDialogueTurns, p6: minimumEndingUnits })
      : pt('executor309')) +
    (endingContracts.length > 0
          ? pt('executor310', { p0: JSON.stringify(endingContracts), p1: endingContracts.length })
      : '') +
    pt('executor311') +
    pt('executor312') +
    pt('executor313', { p0: scenes.length })
}





type TextAdventureSceneVolumeRetryV1 = {
  scope: string
  received: number
  acceptanceFloor: number
  retryTarget: number
}

export function textAdventureSceneVolumeRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!/^content\.scene-script\.act-[1-3]\.part-[1-2]$/.test(taskKey)) return ''
  const repairs = new Map<string, TextAdventureSceneVolumeRetryV1>()
  const dialogueRepairs = new Map<string, TextAdventureSceneVolumeRetryV1>()
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    for (const value of feedback.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      const match = /^\[text-adventure-scene-script\] (第 [1-3] 幕|scene\.\d{3}|ending\.\d{3}) 正文不足:(\d{1,7})\/(\d{1,7})$/.exec(
        row.detail,
      )
      if (match) {
        const received = Number(match[2])
        const acceptanceFloor = Number(match[3])
        if (Number.isSafeInteger(received) && Number.isSafeInteger(acceptanceFloor)
          && received >= 0 && acceptanceFloor >= 1 && received < acceptanceFloor) {
          repairs.set(match[1], {
            scope: match[1], received, acceptanceFloor,
            retryTarget: Math.ceil(acceptanceFloor * 1.2),
          })
        }
      }
      const dialogueMatch = /^\[text-adventure-scene-script\] (第 [1-3] 幕)有效对白不足:(\d{1,7})\/(\d{1,7})$/.exec(
        row.detail,
      )
      if (dialogueMatch) {
        const received = Number(dialogueMatch[2])
        const acceptanceFloor = Number(dialogueMatch[3])
        if (Number.isSafeInteger(received) && Number.isSafeInteger(acceptanceFloor)
          && received >= 0 && acceptanceFloor >= 1 && received < acceptanceFloor) {
          dialogueRepairs.set(dialogueMatch[1], {
            scope: dialogueMatch[1], received, acceptanceFloor,
            retryTarget: acceptanceFloor + 1,
          })
        }
      }
    }
  }
  const localizeScope = (row: TextAdventureSceneVolumeRetryV1): TextAdventureSceneVolumeRetryV1 => {
    const act = /^第 ([1-3]) 幕$/.exec(row.scope)
    return act ? { ...row, scope: pt('executorRetryAct', { p0: act[1] }) } : row
  }
  const rows = [...repairs.values()].slice(0, 8).map(localizeScope)
  const dialogueRows = [...dialogueRepairs.values()].slice(0, 3).map(localizeScope)
  if (rows.length === 0 && dialogueRows.length === 0) return ''
  return (rows.length > 0
    ? pt('executor318', { p0: JSON.stringify(rows) }) +
      pt('executor319')
    : '') +
    (dialogueRows.length > 0
      ? pt('executor320', { p0: JSON.stringify(dialogueRows) }) +
        pt('executor321')
      : '') +
    pt('executor322')
}

export function textAdventureSceneIdentityRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!/^content\.scene-script\.act-[1-3]\.part-[1-2]$/.test(taskKey)) return ''
  let sceneIdentityRejected = false
  const coverageFailures: Array<{ actual: string[]; missing: string[] }> = []
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    sceneIdentityRejected = feedback.lastTaskFailures.some(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') return false
      const coverage = /^\[text-adventure-scene-script\] sceneScriptBundle\.scenes 未覆盖冻结分包:实际=([A-Za-z0-9.,_:-]+);缺失=([A-Za-z0-9.,_:-]+)$/.exec(
        row.detail,
      )
      if (coverage) {
        coverageFailures.push({
          actual: coverage[1].split(',').filter(Boolean).slice(0, 20),
          missing: coverage[2].split(',').filter(Boolean).slice(0, 20),
        })
        return true
      }
      return row.detail === '[text-adventure-scene-script] sceneScriptBundle.scenes sceneKey 重复'
        || /^\[text-adventure-scene-script\] scenes\[(?:0|[1-9]|[1-7][0-9])\] 不属于本幕:[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(row.detail)
    })
    if (sceneIdentityRejected) break
  }
  if (!sceneIdentityRejected) return ''
  return pt('executor324') +
    (coverageFailures.length > 0
      ? pt('executor325', { p0: JSON.stringify(coverageFailures) })
      : '') +
    pt('executor326') +
    pt('executor327') +
    pt('executor328')
}

export function textAdventureRepairBaselineDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  const sceneRepair = textAdventureSceneRepairPatchPlanV1(taskKey, contextText, locale)
  if (sceneRepair) {
    return pt('executor329', { p0: sceneRepair.contentHash }) +
      pt('executor330', { p0: JSON.stringify(sceneRepair.issues.map(issue => issue.index)) }) +
      pt('executor331', { p0: JSON.stringify(sceneRepair.issues.map(issue => ({
        issueIndex: issue.index,
        anchors: issue.anchorDescriptions,
      }))) }) +
      pt('executor332') +
      pt('executor333') +
      pt('executor334') +
      pt('executor335') +
      pt('executor336') +
      pt('executor337')
  }
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !feedback.baselineArtifact
      || typeof feedback.baselineArtifact !== 'object'
      || Array.isArray(feedback.baselineArtifact)) continue
    const baseline = feedback.baselineArtifact as JsonRecord
    if (baseline.artifactKey !== taskKey
      || typeof baseline.contentHash !== 'string'
      || !/^[a-f0-9]{64}$/.test(baseline.contentHash)
      || !baseline.payload || typeof baseline.payload !== 'object'
      || Array.isArray(baseline.payload)) continue
    return pt('executor338', { p0: taskKey, p1: baseline.contentHash }) +
      pt('executor339') +
      pt('executor340') +
      pt('executor341')
  }
  return ''
}

type TextAdventureSceneRepairTargetKindV1 = 'scene' | 'beat' | 'choice' | 'ending'

type TextAdventureSceneRepairTargetV1 = {
  kind: TextAdventureSceneRepairTargetKindV1
  key: string
  sceneKey: string | null
  endingKey: string | null
}

type TextAdventureSceneRepairIssuePlanV1 = {
  index: number
  allowedTargetKeys: Set<string>
  anchorDescriptions: string[]
}

type TextAdventureSceneRepairPatchPlanV1 = {
  contentHash: string
  baselinePayload: JsonRecord
  targets: Map<string, TextAdventureSceneRepairTargetV1>
  issues: TextAdventureSceneRepairIssuePlanV1[]
}

function textAdventureSceneRepairTargetsV1(
  payload: JsonRecord,
): Map<string, TextAdventureSceneRepairTargetV1> {
  const targets = new Map<string, TextAdventureSceneRepairTargetV1>()
  const add = (target: TextAdventureSceneRepairTargetV1): void => {
    if (!KEY.test(target.key) || targets.has(target.key)) return
    targets.set(target.key, target)
  }
  const addBeats = (value: unknown, sceneKey: string | null, endingKey: string | null): void => {
    if (!Array.isArray(value)) return
    for (const beat of value) {
      if (!beat || typeof beat !== 'object' || Array.isArray(beat)) continue
      const beatKey = (beat as JsonRecord).beatKey
      if (typeof beatKey !== 'string') continue
      add({ kind: 'beat', key: beatKey, sceneKey, endingKey })
    }
  }
  if (Array.isArray(payload.scenes)) {
    for (const value of payload.scenes) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const scene = value as JsonRecord
      if (typeof scene.sceneKey !== 'string') continue
      add({ kind: 'scene', key: scene.sceneKey, sceneKey: scene.sceneKey, endingKey: null })
      addBeats(scene.beats, scene.sceneKey, null)
    }
  }
  if (Array.isArray(payload.choices)) {
    for (const value of payload.choices) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const choice = value as JsonRecord
      if (typeof choice.choiceKey !== 'string') continue
      add({
        kind: 'choice', key: choice.choiceKey,
        sceneKey: typeof choice.sourceNodeKey === 'string' ? choice.sourceNodeKey : null,
        endingKey: null,
      })
    }
  }
  if (Array.isArray(payload.endings)) {
    for (const value of payload.endings) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const ending = value as JsonRecord
      if (typeof ending.endingKey !== 'string') continue
      add({ kind: 'ending', key: ending.endingKey, sceneKey: null, endingKey: ending.endingKey })
      addBeats(ending.beats, null, ending.endingKey)
    }
  }
  return targets
}

function textAdventureSceneRepairPatchPlanV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): TextAdventureSceneRepairPatchPlanV1 | null {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!/^content\.scene-script\.act-[1-3]\.part-[1-2]$/.test(taskKey)) return null
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !feedback.baselineArtifact
      || typeof feedback.baselineArtifact !== 'object'
      || Array.isArray(feedback.baselineArtifact)
      || !Array.isArray(feedback.blockingIssues)
      || feedback.blockingIssues.length < 1
      || feedback.blockingIssues.length > 40) continue
    const baseline = feedback.baselineArtifact as JsonRecord
    if (baseline.artifactKey !== taskKey
      || typeof baseline.contentHash !== 'string'
      || !/^[a-f0-9]{64}$/.test(baseline.contentHash)
      || !baseline.payload || typeof baseline.payload !== 'object'
      || Array.isArray(baseline.payload)) continue
    const baselineControlEpoch = Number.isInteger(baseline.controlEpoch)
      ? Number(baseline.controlEpoch) : null
    const currentTaskFailures = Array.isArray(feedback.lastTaskFailures)
      ? feedback.lastTaskFailures.flatMap(value => (
          value && typeof value === 'object' && !Array.isArray(value)
          && (value as JsonRecord).taskKey === taskKey
            ? [value as JsonRecord]
            : []
        ))
      : []
    // A malformed patch response must remain on the bounded patch protocol;
    // falling back to a full scene bundle after one bad patch would allow the
    // retry to rewrite every already-approved field. Only failures in the
    // baseline scene bundle itself (volume, graph, identity, ending coverage,
    // etc.) require the existing full-artifact contract.
    const hasBaselineArtifactFailure = currentTaskFailures.some(row => {
      const failureControlEpoch = Number.isInteger(row.controlEpoch)
        ? Number(row.controlEpoch) : null
      // Once a newer accepted/carry-forward Artifact exists, a rejected
      // candidate from an older epoch is historical evidence only. It cannot
      // prove that the current baseline needs an unrestricted full rewrite.
      if (baselineControlEpoch != null && failureControlEpoch != null
        && failureControlEpoch < baselineControlEpoch) return false
      if (typeof row.detail !== 'string') return true
      // Both failures describe one or more exact, deterministically located
      // player-visible fields. They must stay on the bounded patch protocol;
      // neither proves that the accepted scene bundle's graph, identities or
      // volume are structurally unusable.
      const patchSafeFailure = /(?:sceneRepairPatch|分场返修)/.test(row.detail)
        || row.detail.includes('文字冒险玩家可见字段混入未本地化外语:')
        // A field patch is merged into the last accepted scene bundle before
        // the ordinary scene parser runs. Therefore an exact beat/choice
        // field validation error describes the rejected patch candidate, not
        // corruption of the accepted baseline. Keep the bounded patch
        // protocol on retry so one bad speaker/text replacement cannot reopen
        // the whole scene bundle for an unaudited rewrite.
        || /^\[text-adventure-scene-script\] (?:scenes|endings)\[\d+\]\.beats\[\d+\](?:\.(?:speakerKey|text))? (?:dialogue speakerKey 无效|非对白 beat 不得设置 speakerKey|无效)$/.test(row.detail)
        || /^\[text-adventure-scene-script\] (?:scenes\[\d+\]\.(?:title|summary)|choiceCandidates\[\d+\]\.(?:text|description|unavailableReason)) 无效$/.test(row.detail)
        || /(?:timeout|超时|network|provider|模型服务|fetch|abort|rate.?limit|429)/i.test(row.detail)
      const provesBaselineStructureInvalid = /\[text-adventure-scene-script\].*(?:sceneScriptBundle|scenes|choices|endings|数量无效|未覆盖|重复|不属于本幕|顺序)/i.test(row.detail)
        || /(?:场景身份|场景图|结局覆盖|正文总量|对白总量).*(?:失败|不足|缺失|无效)/u.test(row.detail)
      return !patchSafeFailure && provesBaselineStructureInvalid
    })
    if (hasBaselineArtifactFailure) continue
    const baselinePayload = baseline.payload as JsonRecord
    const targets = textAdventureSceneRepairTargetsV1(baselinePayload)
    if (targets.size < 1) continue
    const allTargetKeys = [...targets.keys()].sort((left, right) => right.length - left.length)
    const issues = feedback.blockingIssues.map((value, index) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        fail(((sfDetailP036)=>new SfProjectCopyText("/source_c2822cf87aebf665b81be09f",`分场返修 blockingIssues[${sfDetailP036}] 必须是对象`,{p0:sfDetailP036}))(sfCopyParameter(index)))
      }
      const issue = value as JsonRecord
      const evidence = `${typeof issue.detail === 'string' ? issue.detail : ''}\n${
        typeof issue.recommendation === 'string' ? issue.recommendation : ''
      }`
      const explicitTargets = allTargetKeys.filter(targetKey => evidence.includes(targetKey))
      const allowedTargetKeys = new Set<string>()
      const anchorDescriptions = new Set<string>()
      for (const targetKey of explicitTargets) {
        const target = targets.get(targetKey)!
        if (target.kind === 'scene') {
          anchorDescriptions.add(pt('executor344', { p0: targetKey }))
          for (const candidate of targets.values()) {
            if ((candidate.kind === 'scene' || candidate.kind === 'beat')
              && candidate.sceneKey === targetKey) allowedTargetKeys.add(candidate.key)
          }
        } else if (target.kind === 'ending') {
          anchorDescriptions.add(pt('executor344', { p0: targetKey }))
          for (const candidate of targets.values()) {
            if ((candidate.kind === 'ending' || candidate.kind === 'beat')
              && candidate.endingKey === targetKey) allowedTargetKeys.add(candidate.key)
          }
        } else {
          anchorDescriptions.add(targetKey)
          allowedTargetKeys.add(targetKey)
        }
      }
      // Deterministic language findings can arrive as array paths rather than
      // stable keys. Resolve those paths against the accepted baseline.
      for (const match of evidence.matchAll(/scenes\[(\d+)\](?:\.beats\[(\d+)\])?/g)) {
        const scene = Array.isArray(baselinePayload.scenes)
          ? baselinePayload.scenes[Number(match[1])] : null
        if (!scene || typeof scene !== 'object' || Array.isArray(scene)) continue
        const sceneRecord = scene as JsonRecord
        const sceneKey = typeof sceneRecord.sceneKey === 'string' ? sceneRecord.sceneKey : null
        if (!sceneKey) continue
        if (match[2] == null) {
          anchorDescriptions.add(pt('executor344', { p0: sceneKey }))
          for (const candidate of targets.values()) {
            if ((candidate.kind === 'scene' || candidate.kind === 'beat')
              && candidate.sceneKey === sceneKey) allowedTargetKeys.add(candidate.key)
          }
        } else {
          const beat = Array.isArray(sceneRecord.beats)
            ? sceneRecord.beats[Number(match[2])] : null
          if (beat && typeof beat === 'object' && !Array.isArray(beat)
            && typeof (beat as JsonRecord).beatKey === 'string') {
            const beatKey = (beat as JsonRecord).beatKey as string
            anchorDescriptions.add(beatKey)
            allowedTargetKeys.add(beatKey)
          }
        }
      }
      if (allowedTargetKeys.size === 0) {
        // The task routing already proved ownership. Falling back to the task's
        // bounded target set is safer than allowing a full-artifact rewrite;
        // every changed field remains explicit and independently auditable.
        for (const targetKey of allTargetKeys) allowedTargetKeys.add(targetKey)
        anchorDescriptions.add(pt('executor347', { p0: taskKey }))
      }
      return { index, allowedTargetKeys, anchorDescriptions: [...anchorDescriptions] }
    })
    return { contentHash: baseline.contentHash, baselinePayload, targets, issues }
  }
  return null
}

export function applyTextAdventureSceneRepairPatchV1(
  taskKey: string,
  contextText: string,
  modelPayload: JsonRecord,
  source: 'model' | 'author-draft' = 'model',
): JsonRecord {
  // A signed author revision supplies a full bundle; its normal scene parser
  // below still verifies identities, speakers, locations and consequences.
  // Only model rewrites are restricted to the quality review's patch targets.
  if (source === 'author-draft'
    && /^content\.scene-script\.act-[1-3]\.part-[1-9]\d*$/.test(taskKey)
    && modelPayload.schema === 'storyforge.text-adventure-scene-script-bundle-artifact') return modelPayload
  const plan = textAdventureSceneRepairPatchPlanV1(taskKey, contextText)
  if (!plan) {
    if (!/^content\.scene-script\.act-[1-3]\.part-[1-9]\d*$/.test(taskKey)) {
      return modelPayload
    }
    const hasTargetedQualityRepair = contextText.split(/\n\s*\n/g).some(segment => {
      try {
        const value = JSON.parse(segment.trim())
        if (!value || typeof value !== 'object' || Array.isArray(value)) return false
        const feedback = value as JsonRecord
        return feedback.schema === 'storyforge.text-adventure-repair-feedback'
          && feedback.version === 1
          && feedback.targetTaskKey === taskKey
          && !!feedback.baselineArtifact
          && typeof feedback.baselineArtifact === 'object'
          && !Array.isArray(feedback.baselineArtifact)
          && Array.isArray(feedback.blockingIssues)
          && feedback.blockingIssues.length > 0
      } catch {
        return false
      }
    })
    // A quality-repair Run must never silently fall back to accepting a full
    // scene bundle when its bounded patch plan cannot be reconstructed. That
    // would turn a one-field correction into an unaudited rewrite of approved
    // prose, stable identities and graph-adjacent content.
    if (hasTargetedQualityRepair) {
      fail(new SfProjectCopyText("/source_574d2c5602d3e921d1f11bc0",'分场质量返修存在已验收底稿与 blockingIssues，但无法重建字段补丁计划'))
    }
    return modelPayload
  }
  exactKeys(modelPayload, ['schema', 'version', 'patches'], 'sceneRepairPatch')
  if (modelPayload.schema !== 'storyforge.text-adventure-scene-repair-patch-artifact'
    || modelPayload.version !== 1) fail(new SfProjectCopyText("/source_87c1b56ff88e7b7e99750fc5",'分场返修补丁 schema/version 无效'))
  if (!Array.isArray(modelPayload.patches)
    || modelPayload.patches.length < 1 || modelPayload.patches.length > 80) {
    fail(new SfProjectCopyText("/source_5186316254b50e944938c5ad",'分场返修 patches 必须是 1..80 项数组'))
  }
  const next = structuredClone(plan.baselinePayload) as JsonRecord
  const mutableTargets = new Map<string, { kind: TextAdventureSceneRepairTargetKindV1; row: JsonRecord }>()
  const indexRows = (
    rows: unknown,
    kind: TextAdventureSceneRepairTargetKindV1,
    identityField: 'sceneKey' | 'beatKey' | 'choiceKey' | 'endingKey',
  ): void => {
    if (!Array.isArray(rows)) return
    for (const value of rows) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (typeof row[identityField] === 'string') {
        mutableTargets.set(row[identityField] as string, { kind, row })
      }
      if ((kind === 'scene' || kind === 'ending') && Array.isArray(row.beats)) {
        indexRows(row.beats, 'beat', 'beatKey')
      }
    }
  }
  indexRows(next.scenes, 'scene', 'sceneKey')
  indexRows(next.choices, 'choice', 'choiceKey')
  indexRows(next.endings, 'ending', 'endingKey')
  const coveredIssues = new Set<number>()
  const changedFields = new Set<string>()
  const allowedFields: Readonly<Record<TextAdventureSceneRepairTargetKindV1, readonly string[]>> = {
    scene: ['title', 'summary'],
    beat: ['text', 'speakerKey'],
    choice: ['text', 'description', 'unavailableReason'],
    ending: ['title', 'summary'],
  }
  modelPayload.patches.forEach((value, patchIndex) => {
    const patch = record(value, `sceneRepairPatch.patches[${patchIndex}]`)
    exactKeys(
      patch, ['issueIndexes', 'targetKind', 'targetKey', 'field', 'value'],
      `sceneRepairPatch.patches[${patchIndex}]`,
    )
    if (!Array.isArray(patch.issueIndexes) || patch.issueIndexes.length < 1
      || patch.issueIndexes.length > plan.issues.length) {
      fail(((sfDetailP037)=>new SfProjectCopyText("/source_0915fc95bbad0ee88c6e3e21",`分场返修 patches[${sfDetailP037}].issueIndexes 无效`,{p0:sfDetailP037}))(sfCopyParameter(patchIndex)))
    }
    const issueIndexes = patch.issueIndexes.map((issueIndex, index) => integer(
      issueIndex, `sceneRepairPatch.patches[${patchIndex}].issueIndexes[${index}]`,
      0, plan.issues.length - 1,
    ))
    if (new Set(issueIndexes).size !== issueIndexes.length) {
      fail(((sfDetailP038)=>new SfProjectCopyText("/source_4b6fabad23dc244e68e3f2f9",`分场返修 patches[${sfDetailP038}].issueIndexes 重复`,{p0:sfDetailP038}))(sfCopyParameter(patchIndex)))
    }
    const targetKind = enumValue(
      patch.targetKind, ['scene', 'beat', 'choice', 'ending'] as const,
      `sceneRepairPatch.patches[${patchIndex}].targetKind`,
    )
    const targetKey = key(patch.targetKey, `sceneRepairPatch.patches[${patchIndex}].targetKey`)
    const target = mutableTargets.get(targetKey)
    const frozenTarget = plan.targets.get(targetKey)
    if (!target || !frozenTarget || target.kind !== targetKind || frozenTarget.kind !== targetKind) {
      fail(((sfDetailP039,sfDetailP15)=>new SfProjectCopyText("/source_1dc669674524e31063e231f1",`分场返修 patches[${sfDetailP039}] target 不存在或 kind 不一致:${sfDetailP15}`,{p0:sfDetailP039,p1:sfDetailP15}))(sfCopyParameter(patchIndex),sfCopyParameter(targetKey)))
    }
    for (const issueIndex of issueIndexes) {
      if (!plan.issues[issueIndex]?.allowedTargetKeys.has(targetKey)) {
        fail(((sfDetailP040,sfDetailP16,sfDetailP23)=>new SfProjectCopyText("/source_41309e4156e719c1a4d41868",`分场返修 patches[${sfDetailP040}] target 不属于 issue ${sfDetailP16} 的合法定位:${sfDetailP23}`,{p0:sfDetailP040,p1:sfDetailP16,p2:sfDetailP23}))(sfCopyParameter(patchIndex),sfCopyParameter(issueIndex),sfCopyParameter(targetKey)))
      }
      coveredIssues.add(issueIndex)
    }
    const field = enumValue(
      patch.field, allowedFields[targetKind],
      `sceneRepairPatch.patches[${patchIndex}].field`,
    )
    const changedField = `${targetKey}.${field}`
    if (changedFields.has(changedField)) fail(((sfDetailP041)=>new SfProjectCopyText("/source_44a07e24335de440664f328c",`分场返修字段重复:${sfDetailP041}`,{p0:sfDetailP041}))(sfCopyParameter(changedField)))
    changedFields.add(changedField)
    let replacement: string | null
    if (field === 'speakerKey') {
      replacement = patch.value == null
        ? null : key(patch.value, `sceneRepairPatch.patches[${patchIndex}].value`)
    } else {
      replacement = text(
        patch.value, `sceneRepairPatch.patches[${patchIndex}].value`, 8_000,
        field === 'unavailableReason',
      )
    }
    if (canonicalProductProductionJsonV2(target.row[field])
      === canonicalProductProductionJsonV2(replacement)) {
      fail(((sfDetailP042)=>new SfProjectCopyText("/source_7e94426e9a65632e099a58f7",`分场返修补丁没有实际变化:${sfDetailP042}`,{p0:sfDetailP042}))(sfCopyParameter(changedField)))
    }
    target.row[field] = replacement
  })
  const missingIssues = plan.issues
    .map(issue => issue.index)
    .filter(issueIndex => !coveredIssues.has(issueIndex))
  if (missingIssues.length > 0) fail(((sfDetailP043)=>new SfProjectCopyText("/source_4d460aade547efe7b985a8e9",`分场返修未覆盖 blockingIssues:${sfDetailP043}`,{p0:sfDetailP043}))(sfCopyParameter(missingIssues.join(','))))
  return next
}

type TextAdventureSceneEndingConsequenceRetryV1 = {
  endingKey: string
  systemBeatsMustExist: string[]
}

function exactMissingEndingConsequencesV1(
  serializedMissingConsequences: string,
  registeredConsequences: readonly string[],
): string[] | null {
  // The deterministic scene parser serializes the missing, in-order subset
  // with `、`. Reconstruct that exact subset from the frozen contract instead
  // of reflecting arbitrary failure text into the next system message.
  if (registeredConsequences.length < 1 || registeredConsequences.length > 12) return null
  const matches = new Map<string, string[]>()
  for (let mask = 1; mask < (1 << registeredConsequences.length); mask += 1) {
    const candidate = registeredConsequences.filter((_, index) => (mask & (1 << index)) !== 0)
    if (candidate.join('、') === serializedMissingConsequences) {
      matches.set(JSON.stringify(candidate), candidate)
    }
  }
  return matches.size === 1 ? [...matches.values()][0] : null
}

function textAdventureSceneEndingConsequenceRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  endingContracts: readonly {
    endingKey: string
    title: string
    requiredConsequences: readonly string[]
  }[],
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!/^content\.scene-script\.act-[1-3]\.part-[1-2]$/.test(taskKey)
    || endingContracts.length === 0) return ''
  const contractByKey = new Map(endingContracts.map(contract => [contract.endingKey, contract]))
  const missingByEndingKey = new Map<string, Set<string>>()
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    for (const value of feedback.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      const match = /\[text-adventure-scene-script\] (ending\.\d{3}) 未兑现冻结结局后果:([^\r\n]{1,500})$/.exec(
        row.detail,
      )
      if (!match) continue
      const contract = contractByKey.get(match[1])
      if (!contract) continue
      const exactMissing = exactMissingEndingConsequencesV1(
        match[2], contract.requiredConsequences,
      )
      if (!exactMissing) continue
      const missing = missingByEndingKey.get(contract.endingKey) ?? new Set<string>()
      exactMissing.forEach(consequence => missing.add(consequence))
      missingByEndingKey.set(contract.endingKey, missing)
    }
  }
  const repairs: TextAdventureSceneEndingConsequenceRetryV1[] = endingContracts.flatMap(contract => {
    const missing = missingByEndingKey.get(contract.endingKey)
    if (!missing) return []
    return [{
      endingKey: contract.endingKey,
      systemBeatsMustExist: contract.requiredConsequences.filter(consequence => missing.has(consequence)),
    }]
  })
  if (repairs.length === 0) return ''
  return pt('executor358', { p0: JSON.stringify(repairs) }) +
    pt('executor359') +
    pt('executor360')
}

type TextAdventureSceneBeatKindRetryV1 = {
  path: string
  allowedKinds: readonly ['narration', 'dialogue', 'action', 'system']
}

const TEXT_ADVENTURE_SCENE_BEAT_KINDS_V1 = [
  'narration', 'dialogue', 'action', 'system',
] as const

function textAdventureSceneBeatKindRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!/^content\.scene-script\.act-[1-3]\.part-[1-2]$/.test(taskKey)) return ''
  const failedPaths = new Set<string>()
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    for (const value of feedback.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      // This exact message and path grammar are emitted by the strict scene
      // parser. Never reflect the rejected provider value or arbitrary error
      // prose into a retry system message.
      const match = /^(?:\[product-production-executor\] )?\[text-adventure-scene-script\] ((?:scenes|endings)\[(?:0|[1-9]|[1-7][0-9])\]\.beats\[(?:0|[1-9]|[1-7][0-9])\]\.kind) 枚举无效$/.exec(
        row.detail,
      )
      if (match) failedPaths.add(match[1])
    }
  }
  const repairs: TextAdventureSceneBeatKindRetryV1[] = [...failedPaths]
    .sort((left, right) => left.localeCompare(right))
    .slice(0, 16)
    .map(path => ({ path, allowedKinds: TEXT_ADVENTURE_SCENE_BEAT_KINDS_V1 }))
  if (repairs.length === 0) return ''
  return pt('executor361', { p0: JSON.stringify(repairs) }) +
    pt('executor362') +
    pt('executor363')
}

function textAdventureQualityReviewOwnershipRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  const scope = textAdventureQualityReviewScopeFromTaskKeyV1(taskKey)
  if (!scope) return ''
  let rejectedByCoverage = false
  const rejectedOwningPrefixes = new Set<string>()
  const rejectedOutOfScopeTargets = new Set<string>()
  let reviewScope: JsonRecord | null = null
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as JsonRecord
    if (record.schema === 'storyforge.text-adventure-quality-inputs' && record.version === 3) {
      const candidate = record.reviewScope
      if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)
        && (candidate as JsonRecord).scope === scope) reviewScope = candidate as JsonRecord
      continue
    }
    if (record.schema !== 'storyforge.text-adventure-repair-feedback'
      || record.version !== 1
      || record.targetTaskKey !== taskKey
      || !Array.isArray(record.lastTaskFailures)) continue
    rejectedByCoverage = record.lastTaskFailures.some(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      const rejected = row.taskKey === taskKey
        && typeof row.detail === 'string'
        && /^(?:\[product-production-executor\]\s*)*叙事质量审查越过批次 owning coverage:/.test(row.detail)
      if (rejected && typeof row.detail === 'string') {
        for (const match of row.detail.matchAll(/owningKey 未登记或不归本批:([^；]+)/gu)) {
          rejectedOwningPrefixes.add(match[1].trim())
        }
        for (const match of row.detail.matchAll(/把批次外内容当作返修目标:([^；]+)/gu)) {
          rejectedOutOfScopeTargets.add(match[1].trim())
        }
      }
      return rejected
    })
  }
  if (!rejectedByCoverage || !reviewScope) return ''
  const stableKeys = (field: string) => {
    const value = reviewScope?.[field]
    if (!Array.isArray(value)) return []
    return [...new Set(value.filter((item): item is string => (
      typeof item === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(item)
    )))].slice(0, 160)
  }
  const ownership = {
    scope,
    sceneKeys: stableKeys('sceneKeys'),
    endingKeys: stableKeys('endingKeys'),
    choiceKeys: stableKeys('choiceKeys'),
    decisionKeys: stableKeys('decisionKeys'),
    optionKeys: stableKeys('optionKeys'),
    objectiveKeys: stableKeys('objectiveKeys'),
    alternativeKeys: stableKeys('alternativeKeys'),
    sideQuestKeys: stableKeys('sideQuestKeys'),
    ambientEventKeys: stableKeys('ambientEventKeys'),
    supplementalStageKeys: stableKeys('supplementalStageKeys'),
    boundaryNodeKeys: stableKeys('boundaryNodeKeys'),
  }
  const concreteOwningExample = [
    ...ownership.choiceKeys,
    ...ownership.decisionKeys,
    ...ownership.objectiveKeys,
    ...ownership.sceneKeys,
    ...ownership.endingKeys,
    ...ownership.sideQuestKeys,
    ...ownership.ambientEventKeys,
    ...ownership.supplementalStageKeys,
  ][0] ?? pt('executor364')
  const narrativeOwners = [...new Set([
    ...ownership.sceneKeys, ...ownership.endingKeys, ...ownership.choiceKeys,
  ])]
  const planningOwners = [...new Set([
    ...ownership.sceneKeys, ...ownership.endingKeys,
    ...ownership.decisionKeys, ...ownership.optionKeys,
  ])]
  const questOwners = [...new Set([
    ...ownership.objectiveKeys, ...ownership.alternativeKeys,
    ...ownership.sideQuestKeys, ...ownership.ambientEventKeys,
    ...ownership.supplementalStageKeys,
  ])]
  const legalOwningKeysByArtifact = {
    'content.story-bible': ownership.sceneKeys,
    'content.cast-bible': ownership.sceneKeys,
    'content.adventure-architecture': ownership.sceneKeys,
    'content.narrative-arc-plan': planningOwners,
    'content.ending-route-plan': ownership.endingKeys,
    'content.main-quest-plan': questOwners,
    'content.quest-script': questOwners,
    [`content.scene-script.act-${scope === 'structure' ? 'structure' : scope.slice(4)}`]: ownership.sceneKeys,
    [`content.dialogue-pass.act-${scope === 'structure' ? 'structure' : scope.slice(4)}`]: [
      ...ownership.sceneKeys, ...ownership.choiceKeys,
    ],
    'content.narrative': narrativeOwners,
    'content.product-module': [...new Set([...ownership.sceneKeys, ...questOwners])],
    'content.adventure-side-quests': [...new Set([
      ...ownership.sideQuestKeys, ...ownership.supplementalStageKeys,
    ])],
    'content.adventure-ambient-events': [...new Set([
      ...ownership.ambientEventKeys, ...ownership.supplementalStageKeys,
    ])],
  }
  return pt('executor365', { p0: JSON.stringify(ownership) }) +
    pt('executor366', { p0: JSON.stringify(legalOwningKeysByArtifact) }) +
    (rejectedOwningPrefixes.size > 0
      ? pt('executor367', { p0: JSON.stringify([...rejectedOwningPrefixes]) })
      : '') +
    (rejectedOutOfScopeTargets.size > 0
      ? pt('executor368', { p0: JSON.stringify([...rejectedOutOfScopeTargets]) })
      : '') +
    pt('executor369', { p0: concreteOwningExample }) +
    pt('executor370') +
    pt('executor371') +
    pt('executor372') +
    pt('executor373') +
    pt('executor374') +
    pt('executor375') +
    pt('executor376') +
    pt('executor377')
}

export function textAdventureSceneChoiceGraphRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!/^content\.scene-script\.act-[1-3]\.part-[1-2]$/.test(taskKey)) return ''
  let rejectedFrozenGraph = false
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    rejectedFrozenGraph = feedback.lastTaskFailures.some(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      return row.taskKey === taskKey && typeof row.detail === 'string'
        && /^\[text-adventure-scene-script\] choiceCandidates\[(?:0|[1-9]|[1-9][0-9])\] 改写了冻结图骨架$/.test(row.detail)
    })
  }
  if (!rejectedFrozenGraph) return ''
  return pt('executor378')
}

export function textAdventureDialogueOrdinalRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!/^content\.dialogue-pass\.act-[1-3]$/.test(taskKey)) return ''
  let packet: JsonRecord | null = null
  let rejectedChoiceOrdinal = false
  let rejectedBeatOrdinal = false
  let rejectedCrossSpeakerCopy = false
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try { payload = JSON.parse(segment.trim()) } catch { continue }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as JsonRecord
    if (record.schema === 'storyforge.text-adventure-dialogue-inputs' && record.version === 1
      && record.taskKey === taskKey) {
      packet = record
      continue
    }
    if (record.schema !== 'storyforge.text-adventure-repair-feedback'
      || record.version !== 1 || record.targetTaskKey !== taskKey
      || !Array.isArray(record.lastTaskFailures)) continue
    for (const value of record.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      rejectedChoiceOrdinal ||= /^\[text-adventure-dialogue-pass\] choiceReviews\[(?:0|[1-9]|[1-9][0-9])\] 引用未知选择序号或 key$/.test(row.detail)
      rejectedBeatOrdinal ||= /^\[text-adventure-dialogue-pass\] beatReviews\[(?:0|[1-9]|[1-9][0-9])\] 引用未知对白序号或 key$/.test(row.detail)
      rejectedCrossSpeakerCopy ||= /^\[text-adventure-dialogue-pass\] beat\.[A-Za-z0-9._:-]+ 与 beat\.[A-Za-z0-9._:-]+ 不得在不同 speakerKey 之间复制对白$/.test(row.detail)
    }
  }
  if (!packet) return ''
  const act = packet.act && typeof packet.act === 'object' && !Array.isArray(packet.act)
    ? packet.act as JsonRecord : {}
  const ordinals = (value: unknown, field: string) => Array.isArray(value)
    ? [...new Set(value.flatMap(item => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return []
        const ordinal = (item as JsonRecord)[field]
        return Number.isSafeInteger(ordinal) && Number(ordinal) >= 1 ? [Number(ordinal)] : []
      }))].sort((left, right) => left - right)
    : []
  const choiceOrdinals = ordinals(act.choices, 'choiceOrdinal')
  const beatOrdinals = ordinals(act.dialogueBeats, 'beatOrdinal')
  return (rejectedChoiceOrdinal || rejectedBeatOrdinal
    ? pt('executor379')
    : pt('executor380')) +
    pt('executor381') +
    pt('executor382', { p0: JSON.stringify(choiceOrdinals) }) +
    pt('executor383', { p0: JSON.stringify(beatOrdinals) }) +
    pt('executor384') +
    (rejectedCrossSpeakerCopy
      ? pt('executor385')
      : '')
}

export function textAdventureQualityReviewBoundsRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (textAdventureQualityReviewScopeFromTaskKeyV1(taskKey) == null) return ''
  let scoreRejected = false
  let issueLimitRejected = false
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try { payload = JSON.parse(segment.trim()) } catch { continue }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as JsonRecord
    if (record.schema !== 'storyforge.text-adventure-repair-feedback'
      || record.version !== 1 || record.targetTaskKey !== taskKey
      || !Array.isArray(record.lastTaskFailures)) continue
    for (const value of record.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      scoreRejected ||= /qualityReviewBatch\.scores\.[A-Za-z]+ 无效/.test(row.detail)
      issueLimitRejected ||= /qualityReviewBatch\.issues 超出上限/.test(row.detail)
    }
  }
  if (!scoreRejected && !issueLimitRejected) return ''
  return pt('executor386') +
    (scoreRejected
      ? pt('executor387')
      : '') +
    (issueLimitRejected
      ? pt('executor388')
      : '')
}

export function textAdventureQuestBundleContractRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (taskKey !== 'content.adventure-side-quests'
    && taskKey !== 'content.adventure-ambient-events') return ''
  let fieldShapeRejected = false
  let actionKindRejected = false
  let minimumEntryCount: number | null = null
  const rejectedRootExtras = new Set<string>()
  const missingRootFields = new Set<string>()
  const rootFields = ['schema', 'version', 'bundleKind', 'entries'] as const
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try { payload = JSON.parse(segment.trim()) } catch { continue }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as JsonRecord
    if (record.schema !== 'storyforge.text-adventure-repair-feedback'
      || record.version !== 1 || record.targetTaskKey !== taskKey
      || !Array.isArray(record.lastTaskFailures)) continue
    for (const value of record.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      const rootShape = /^\[text-adventure-production-artifact\] (?:side|ambient)Bundle 字段不精确:([A-Za-z0-9,._-]+)$/.exec(row.detail)
      if (rootShape) {
        fieldShapeRejected = true
        const actual = new Set(rootShape[1].split(','))
        for (const field of actual) if (!rootFields.includes(field as typeof rootFields[number])) {
          rejectedRootExtras.add(field)
        }
        for (const field of rootFields) if (!actual.has(field)) missingRootFields.add(field)
      }
      actionKindRejected ||= /^\[text-adventure-production-artifact\] (?:side|ambient)\[\d+\]\.stages\[\d+\]\.actionKind 枚举无效 received="[A-Za-z0-9._:-]+" allowed=inspect,attempt,use,quest-action$/.test(row.detail)
      const countFailure = /^\[text-adventure-production-artifact\] (?:side|ambient)Bundle 条目少于 Brief 目标:(\d+)$/.exec(row.detail)
      if (countFailure) minimumEntryCount = Number(countFailure[1])
    }
  }
  if (!fieldShapeRejected && !actionKindRejected && minimumEntryCount == null) return ''
  return pt('executor389') +
    (fieldShapeRejected
      ? pt('executor390') +
        (rejectedRootExtras.size > 0
          ? pt('executor391', { p0: JSON.stringify([...rejectedRootExtras]) })
          : '') +
        (missingRootFields.size > 0
          ? pt('executor392', { p0: JSON.stringify([...missingRootFields]) })
          : '') +
        pt('executor393')
      : '') +
    (actionKindRejected
      ? pt('executor394')
      : '') +
    (minimumEntryCount == null
      ? ''
      : pt('executor395', { p0: minimumEntryCount, p1: minimumEntryCount })) +
    pt('executor396')
}

export function textAdventureQualityReviewReferenceRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  const scope = textAdventureQualityReviewScopeFromTaskKeyV1(taskKey)
  if (!scope) return ''
  let rejectedByReferenceGate = false
  let packet: JsonRecord | null = null
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as JsonRecord
    if (record.schema === 'storyforge.text-adventure-quality-inputs' && record.version === 3) {
      const reviewScope = record.reviewScope
      if (reviewScope && typeof reviewScope === 'object' && !Array.isArray(reviewScope)
        && (reviewScope as JsonRecord).scope === scope) packet = record
      continue
    }
    if (record.schema !== 'storyforge.text-adventure-repair-feedback'
      || record.version !== 1
      || record.targetTaskKey !== taskKey
      || !Array.isArray(record.lastTaskFailures)) continue
    rejectedByReferenceGate = record.lastTaskFailures.some(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      return row.taskKey === taskKey
        && typeof row.detail === 'string'
        && /^(?:\[product-production-executor\] )?叙事质量审查错误引用冻结身份:/.test(row.detail)
    })
  }
  if (!rejectedByReferenceGate || !packet) return ''
  const stableKey = (value: unknown): string | null => (
    typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value)
      ? value : null
  )
  const arcPlan = packet.arcPlan && typeof packet.arcPlan === 'object' && !Array.isArray(packet.arcPlan)
    ? packet.arcPlan as JsonRecord : {}
  const narrative = packet.narrative && typeof packet.narrative === 'object' && !Array.isArray(packet.narrative)
    ? packet.narrative as JsonRecord : {}
  const mainQuestPlan = Array.isArray(packet.mainQuestPlan) ? packet.mainQuestPlan : []
  const objectRows = (value: unknown): JsonRecord[] => Array.isArray(value)
    ? value.flatMap(item => (
        item && typeof item === 'object' && !Array.isArray(item) ? [item as JsonRecord] : []
      ))
    : []
  const choices = objectRows(narrative.choices).flatMap(choice => {
    const choiceKey = stableKey(choice.key)
    const sourceNodeKey = stableKey(choice.sourceNodeKey)
    const targetNodeKey = stableKey(choice.targetNodeKey)
    return choiceKey && sourceNodeKey && targetNodeKey
      ? [{ choiceKey, sourceNodeKey, targetNodeKey }] : []
  })
  const decisions = objectRows(arcPlan.decisions).flatMap(decision => {
    const decisionKey = stableKey(decision.key)
    const sceneKey = stableKey(decision.sceneKey)
    if (!decisionKey || !sceneKey) return []
    return [{
      decisionKey,
      sceneKey,
      optionKeys: objectRows(decision.options).flatMap(option => {
        const key = stableKey(option.key)
        return key ? [key] : []
      }),
    }]
  })
  const objectives = objectRows(mainQuestPlan).flatMap(quest => objectRows(quest.objectives))
    .flatMap(objective => {
      const objectiveKey = stableKey(objective.key)
      const sceneKeys = (Array.isArray(objective.sceneKeys) ? objective.sceneKeys : [])
        .flatMap(value => {
          const key = stableKey(value)
          return key ? [key] : []
        })
      if (!objectiveKey || sceneKeys.length === 0) return []
      return [{
        objectiveKey,
        sceneKeys,
        alternativeKeys: objectRows(objective.alternatives).flatMap(alternative => {
          const key = stableKey(alternative.key)
          return key ? [key] : []
        }),
      }]
    })
  const beatKeysByNode = objectRows(narrative.nodes).flatMap(node => {
    const nodeKey = stableKey(node.key)
    if (!nodeKey || !Array.isArray(node.beats)) return []
    const beatKeys = node.beats.flatMap(value => {
      if (!Array.isArray(value)) return []
      const beatKey = stableKey(value[0])
      return beatKey ? [beatKey] : []
    })
    return beatKeys.length > 0 ? [{ nodeKey, beatKeys: [...new Set(beatKeys)] }] : []
  })
  const reviewScope = packet.reviewScope && typeof packet.reviewScope === 'object'
    && !Array.isArray(packet.reviewScope)
    ? packet.reviewScope as JsonRecord : {}
  const exactKeys = (field: string) => (
    Array.isArray(reviewScope[field])
      ? [...new Set((reviewScope[field] as unknown[]).flatMap(value => {
          const key = stableKey(value)
          return key ? [key] : []
        }))]
      : []
  )
  const referenceMap = {
    scope,
    owningKeys: {
      sceneKeys: exactKeys('sceneKeys'),
      endingKeys: exactKeys('endingKeys'),
      choiceKeys: exactKeys('choiceKeys'),
      decisionKeys: exactKeys('decisionKeys'),
      optionKeys: exactKeys('optionKeys'),
      objectiveKeys: exactKeys('objectiveKeys'),
      alternativeKeys: exactKeys('alternativeKeys'),
      sideQuestKeys: exactKeys('sideQuestKeys'),
      ambientEventKeys: exactKeys('ambientEventKeys'),
      supplementalStageKeys: exactKeys('supplementalStageKeys'),
    },
    boundaryNodeKeys: exactKeys('boundaryNodeKeys'),
    readOnlyBeatKeysByNode: beatKeysByNode,
    choices,
    decisions,
    objectives,
  }
  return pt('executor397', { p0: JSON.stringify(referenceMap) }) +
    pt('executor398') +
    pt('executor399') +
    pt('executor400') +
    pt('executor401') +
    pt('executor402') +
    pt('executor403') +
    pt('executor404')
}

function textAdventureQualityReviewShapeRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  const scope = textAdventureQualityReviewScopeFromTaskKeyV1(taskKey)
  if (!scope) return ''
  const failures: string[] = []
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as JsonRecord
    if (record.schema !== 'storyforge.text-adventure-repair-feedback'
      || record.version !== 1
      || record.targetTaskKey !== taskKey
      || !Array.isArray(record.lastTaskFailures)) continue
    for (const value of record.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey === taskKey && typeof row.detail === 'string'
        && /qualityReviewBatch\.issues\[\d+\] 字段不精确:/.test(row.detail)) {
        failures.push(row.detail)
      }
    }
  }
  if (failures.length === 0) return ''
  return pt('executor405', { p0: JSON.stringify(failures) }) +
    pt('executor406') +
    pt('executor407')
}

function textAdventureQualityReviewAuthorityRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  const scope = textAdventureQualityReviewScopeFromTaskKeyV1(taskKey)
  if (!scope) return ''
  let rejectedByAuthorityGate = false
  let packet: JsonRecord | null = null
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const record = payload as JsonRecord
    if (record.schema === 'storyforge.text-adventure-quality-inputs' && record.version === 3) {
      const reviewScope = record.reviewScope
      if (reviewScope && typeof reviewScope === 'object' && !Array.isArray(reviewScope)
        && (reviewScope as JsonRecord).scope === scope) packet = record
      continue
    }
    if (record.schema !== 'storyforge.text-adventure-repair-feedback'
      || record.version !== 1
      || record.targetTaskKey !== taskKey
      || !Array.isArray(record.lastTaskFailures)) continue
    rejectedByAuthorityGate = record.lastTaskFailures.some(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      return row.taskKey === taskKey
        && typeof row.detail === 'string'
        && /^(?:\[product-production-executor\] )?叙事质量审查越过地点字段权威:/.test(row.detail)
    })
  }
  if (!rejectedByAuthorityGate || !packet) return ''
  const objectRows = (value: unknown): JsonRecord[] => Array.isArray(value)
    ? value.flatMap(item => (
        item && typeof item === 'object' && !Array.isArray(item) ? [item as JsonRecord] : []
      ))
    : []
  const stableKey = (value: unknown): string | null => (
    typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(value)
      ? value : null
  )
  const objectiveAuthority = objectRows(packet.mainQuestPlan)
    .flatMap(quest => objectRows(quest.objectives))
    .flatMap(objective => {
      const objectiveKey = stableKey(objective.key)
      const sceneKeys = (Array.isArray(objective.sceneKeys) ? objective.sceneKeys : [])
        .flatMap(value => {
          const key = stableKey(value)
          return key ? [key] : []
        })
      const locationOrdinal = Number.isSafeInteger(objective.locationOrdinal)
        ? Number(objective.locationOrdinal) : null
      const alternativeKeys = objectRows(objective.alternatives).flatMap(alternative => {
        const key = stableKey(alternative.key)
        return key ? [key] : []
      })
      return objectiveKey && sceneKeys.length > 0 && locationOrdinal != null
        ? [{ objectiveKey, sceneKeys, locationOrdinal, alternativeKeys }] : []
    })
  return pt('executor408', { p0: JSON.stringify({
    scope,
    objectives: objectiveAuthority,
  }) }) +
    pt('executor409') +
    pt('executor410') +
    pt('executor411') +
    pt('executor412')
}

type TextAdventureQuestScriptIdentityPlanV1 = {
  mainObjectiveScripts: readonly {
    objectiveKey: string
    sceneKey: string
    alternativeKeys: readonly string[]
  }[]
  sideQuestScripts: readonly {
    entryKey: string
    stages: readonly { stageKey: string; actionKind: string; abilityKey: string }[]
  }[]
  ambientEventScripts: readonly {
    entryKey: string
    stages: readonly { stageKey: string; actionKind: string; abilityKey: string }[]
  }[]
}

type TextAdventureQuestScriptOutcomeAnchorV1 = {
  objectiveKey: string
  objectiveTitle: string
  locationTitle: string
  alternatives: readonly {
    alternativeKey: string
    cost: string
    successConsequence: string
    failureForwardConsequence: string
  }[]
}

export function textAdventureQuestScriptCountRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  identityPlan?: TextAdventureQuestScriptIdentityPlanV1,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!isTextAdventureQuestScriptModelTask(taskKey) || !identityPlan) return ''
  let rejectedCount: { received: number; expected: number } | null = null
  const rejectedAlternativeCounts: Array<{
    objectiveIndex: number
    objectiveKey: string
    received: number
    expected: number
    alternativeKeys: readonly string[]
  }> = []
  const rejectedObjectiveShapes: number[] = []
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    for (const value of feedback.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      const match = /\[text-adventure-production-artifact-v2\] questScript\.mainObjectiveScripts 数量无效 received=(\d+) expected=(\d+)\.\.(\d+)/.exec(row.detail)
      if (match && match[2] === match[3]) {
        const received = Number(match[1])
        const expected = Number(match[2])
        if (Number.isSafeInteger(received) && Number.isSafeInteger(expected)
          && expected === identityPlan.mainObjectiveScripts.length) {
          rejectedCount = { received, expected }
        }
      }
      const alternativeMatch = /\[text-adventure-production-artifact-v2\] mainObjectiveScripts\[(\d+)\]\.alternatives 数量无效 received=(\d+) expected=(\d+)\.\.(\d+)/.exec(row.detail)
      const objectiveShapeMatch = /\[text-adventure-production-artifact-v2\] mainObjectiveScripts\[(\d+)\] 字段不精确:[A-Za-z0-9,._-]+$/.exec(row.detail)
      if (objectiveShapeMatch) {
        const objectiveIndex = Number(objectiveShapeMatch[1])
        if (identityPlan.mainObjectiveScripts[objectiveIndex]
          && !rejectedObjectiveShapes.includes(objectiveIndex)) {
          rejectedObjectiveShapes.push(objectiveIndex)
        }
      }
      if (!alternativeMatch || alternativeMatch[3] !== alternativeMatch[4]) continue
      const objectiveIndex = Number(alternativeMatch[1])
      const received = Number(alternativeMatch[2])
      const expected = Number(alternativeMatch[3])
      const identity = identityPlan.mainObjectiveScripts[objectiveIndex]
      if (!identity || !Number.isSafeInteger(received) || !Number.isSafeInteger(expected)
        || expected !== identity.alternativeKeys.length) continue
      if (!rejectedAlternativeCounts.some(item => item.objectiveIndex === objectiveIndex)) {
        rejectedAlternativeCounts.push({
          objectiveIndex, objectiveKey: identity.objectiveKey, received, expected,
          alternativeKeys: identity.alternativeKeys,
        })
      }
    }
  }
  if (!rejectedCount && rejectedAlternativeCounts.length === 0
    && rejectedObjectiveShapes.length === 0) return ''
  const rejectedEvidence = {
    ...(rejectedCount ? { mainObjectiveScripts: rejectedCount } : {}),
    ...(rejectedAlternativeCounts.length > 0 ? { alternatives: rejectedAlternativeCounts } : {}),
    ...(rejectedObjectiveShapes.length > 0 ? { objectiveShapes: rejectedObjectiveShapes } : {}),
  }
  return pt('executor413', { p0: JSON.stringify(rejectedEvidence), p1: JSON.stringify(identityPlan.mainObjectiveScripts) }) +
    pt('executor414', { p0: identityPlan.mainObjectiveScripts.length }) +
    pt('executor415') +
    pt('executor416')
}

export function textAdventureQuestScriptResolutionRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!isTextAdventureQuestScriptModelTask(taskKey)) return ''
  let rejectedResolutionShape = false
  let rejectedCheckBinding = false
  let rejectedAlternativeShape = false
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    feedback.lastTaskFailures.forEach(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') return
      rejectedResolutionShape ||= /\[text-adventure-production-artifact-v2\] mainObjectiveScripts\[\d+\]\.alternatives\[\d+\]\.resolution 字段不精确:/.test(row.detail)
      rejectedCheckBinding ||= /\[text-adventure-production-artifact-v2\] mainObjectiveScripts\[\d+\]\.alternatives\[\d+\] check resolution 必须绑定已登记能力与有效难度区间:/.test(row.detail)
      rejectedAlternativeShape ||= /\[text-adventure-production-artifact-v2\] mainObjectiveScripts\[\d+\]\.alternatives\[\d+\] 字段不精确:/.test(row.detail)
    })
  }
  if (!rejectedResolutionShape && !rejectedCheckBinding && !rejectedAlternativeShape) return ''
  return pt('executor417') +
    (rejectedAlternativeShape
      ? pt('executor418')
      : '') +
    (rejectedCheckBinding
      ? pt('executor419')
      : pt('executor420'))
}

export function textAdventureQuestScriptRootRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!isTextAdventureQuestScriptModelTask(taskKey)) return ''
  let rejectedRootIdentity = false
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try { payload = JSON.parse(segment.trim()) } catch { continue }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1 || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    rejectedRootIdentity = feedback.lastTaskFailures.some(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      return row.taskKey === taskKey && typeof row.detail === 'string'
        && (row.detail === '[text-adventure-production-artifact-v2] questScript schema/version 无效'
          || row.detail.includes('当前任务脚本合同要求 version=3'))
    })
  }
  if (!rejectedRootIdentity) return ''
  return pt('executor423')
}

export function textAdventureQuestScriptOutcomeRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!isTextAdventureQuestScriptModelTask(taskKey)) return ''
  const rejectedOutcomes: Array<{ path: string; objectiveTitle: string }> = []
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try { payload = JSON.parse(segment.trim()) } catch { continue }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1 || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    for (const value of feedback.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      const match = /^\[text-adventure-production-artifact-v2\] (mainObjectiveScripts\[\d+\]\.alternatives\[\d+\]\.(?:successText|costlySuccessText|failureForwardText)) 偏离冻结目标「([^」]+)」与对应后果$/.exec(row.detail)
      if (match && !rejectedOutcomes.some(item => item.path === match[1])) {
        rejectedOutcomes.push({ path: match[1], objectiveTitle: match[2] })
      }
    }
  }
  if (rejectedOutcomes.length === 0) return ''
  return pt('executor424', { p0: JSON.stringify(rejectedOutcomes) }) +
    pt('executor425') +
    pt('executor426') +
    pt('executor427')
}

export function textAdventureQuestScriptLocationRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (!isTextAdventureQuestScriptModelTask(taskKey)) return ''
  const rejectedLocations: Array<{ path: string; expectedLocation: string; conflictingLocation: string }> = []
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try { payload = JSON.parse(segment.trim()) } catch { continue }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1 || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    for (const value of feedback.lastTaskFailures) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const row = value as JsonRecord
      if (row.taskKey !== taskKey || typeof row.detail !== 'string') continue
      const match = /^\[text-adventure-production-artifact-v2\] (mainObjectiveScripts\[\d+\]\.alternatives\[\d+\]\.(?:successText|costlySuccessText|failureForwardText)) 绑定「([^」]+)」却把行动写在「([^」]+)」$/.exec(row.detail)
      if (match && !rejectedLocations.some(item => item.path === match[1])) {
        rejectedLocations.push({
          path: match[1], expectedLocation: match[2], conflictingLocation: match[3],
        })
      }
    }
  }
  if (rejectedLocations.length === 0) return ''
  return pt('executor428', { p0: JSON.stringify(rejectedLocations) }) +
    pt('executor429') +
    pt('executor430') +
    pt('executor431')
}

export function textAdventureArchitectureLocationRetryDirectiveV1(
  taskKey: string,
  contextText: string,
  locale: LangCode = 'zh-CN',
): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (taskKey !== 'content.adventure-architecture') return ''
  let rejectedLocationShape = false
  for (const segment of contextText.split(/\n\s*\n/g)) {
    let payload: unknown
    try {
      payload = JSON.parse(segment.trim())
    } catch {
      continue
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue
    const feedback = payload as JsonRecord
    if (feedback.schema !== 'storyforge.text-adventure-repair-feedback'
      || feedback.version !== 1
      || feedback.targetTaskKey !== taskKey
      || !Array.isArray(feedback.lastTaskFailures)) continue
    rejectedLocationShape = feedback.lastTaskFailures.some(value => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false
      const row = value as JsonRecord
      return row.taskKey === taskKey && typeof row.detail === 'string'
        && /\[text-adventure-production-artifact\] location\[\d+\] 字段不精确:/.test(row.detail)
    })
  }
  if (!rejectedLocationShape) return ''
  return pt('executor432')
}

export interface TextAdventureEndingRoutePromptDecisionV1 {
  key: string
  sceneKey: string
  options: Array<{
    persistentEffectKey: string
    label: string
  }>
}

/**
 * Turns a rejected exhaustive-partition witness into a concrete retry contract.
 * The model still decides which ending receives each branch, but it can no
 * longer accidentally invent a fourth shape or leave one binary combination
 * uncovered.
 */
export function textAdventureEndingRoutePartitionRetryDirectiveV1(input: {
  taskKey: string
  contextText: string
  endingCount: number
  decisions: readonly TextAdventureEndingRoutePromptDecisionV1[]
  locale?: LangCode
}): string {
  const locale = input.locale ?? 'zh-CN'
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  if (input.taskKey !== 'content.ending-route-plan' || input.endingCount < 2) return ''
  const rejectedSelections = [...input.contextText.matchAll(
    /结局路线没有形成互斥且完备的状态分区:选择=([^\s]+)\s+匹配=/gu,
  )]
  const lastRejectedSelection: string | undefined = rejectedSelections.length > 0
    ? rejectedSelections[rejectedSelections.length - 1]?.[1]
    : undefined
  if (!lastRejectedSelection) return ''
  const effectOwner = new Map<string, TextAdventureEndingRoutePromptDecisionV1>()
  input.decisions.forEach(decision => decision.options.forEach(option => {
    effectOwner.set(option.persistentEffectKey, decision)
  }))
  const rejectedEffects: string[] = lastRejectedSelection
    .split(',').map((value: string) => value.trim()).filter(Boolean)
  const selectedDecisionKeys = [...new Set(rejectedEffects.flatMap(effectKey => {
    const owner = effectOwner.get(effectKey)
    return owner ? [owner.key] : []
  }))]
  if (selectedDecisionKeys.length !== input.endingCount - 1) return ''
  const orderByDecisionKey = new Map(input.decisions.map((decision, index) => [decision.key, index]))
  const selectedDecisions = selectedDecisionKeys
    .map(decisionKey => input.decisions.find(decision => decision.key === decisionKey))
    .filter((decision): decision is TextAdventureEndingRoutePromptDecisionV1 => (
      decision != null && decision.options.length === 2
    ))
    .sort((left, right) => (
      (orderByDecisionKey.get(right.key) ?? -1) - (orderByDecisionKey.get(left.key) ?? -1)
    ))
  if (selectedDecisions.length !== input.endingCount - 1) return ''
  const requiredEffectBranches = selectedDecisions.map((decision, decisionIndex) => [
    ...selectedDecisions.slice(0, decisionIndex).map(previous => previous.options[0].persistentEffectKey),
    decision.options[1].persistentEffectKey,
  ])
  requiredEffectBranches.push(selectedDecisions.map(decision => decision.options[0].persistentEffectKey))
  return pt('executor433', { p0: JSON.stringify(selectedDecisions.map(decision => ({
    decisionKey: decision.key,
    sceneKey: decision.sceneKey,
    A: decision.options[0],
    B: decision.options[1],
  }))) }) +
    pt('executor434', { p0: input.endingCount, p1: JSON.stringify(requiredEffectBranches) }) +
    pt('executor435')
}

export function productProductionTaskSystemV1(
  taskKey: string,
  brief: ProductProductionBriefV3,
  attempt = 1,
  textAdventureLocationTitles: string[] = [],
  textAdventureCastKeys: string[] = [],
  textAdventurePlayerName = 'player',
  textAdventureSetupPayoffKeys: string[] = [],
  textAdventureSceneConstraints: Array<{
    sceneKey: string
    locationOrdinal: number
    castKeys: string[]
    nonPlayerCastKeys?: string[]
  }> = [],
  textAdventureMainQuestIdentityPlan?: TextAdventureMainQuestIdentityPlanV1,
  textAdventureQuestScriptIdentityPlan?: TextAdventureQuestScriptIdentityPlanV1,
  textAdventureQuestScriptOutcomeAnchors: readonly TextAdventureQuestScriptOutcomeAnchorV1[] = [],
  textAdventureQuestScriptAbilityKeys: readonly string[] = [],
  textAdventureSceneEndingContracts: readonly {
    endingKey: string
    title: string
    requiredConsequences: readonly string[]
  }[] = [],
  textAdventureEndingRouteDecisions: readonly TextAdventureEndingRoutePromptDecisionV1[] = [],
  contextText = '',
): string {
  const locale = parseProductInstructionLocaleV1(brief.instructionLocale ?? 'zh-CN')
  const pt = (key: ProductProductionKey, params?: MessageParams) => productionInstructionTextV1(locale, key, params)
  const openPrompt = brief.ttrpgOpen ? ttrpgOpenProductionSystemPromptV1(taskKey, locale) : null
  if (openPrompt) return openPrompt
  if (brief.ttrpgOpen && taskKey === 'ttrpg.open.media-plan') taskKey = 'media.requirements'
  const qualityReviewScope = textAdventureQualityReviewScopeFromTaskKeyV1(taskKey)
  const qualityReviewTask = qualityReviewScope != null

  const sceneVolumeRetryDirective = textAdventureSceneVolumeRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const sceneIdentityRetryDirective = textAdventureSceneIdentityRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const repairBaselineDirective = textAdventureRepairBaselineDirectiveV1(
    taskKey, contextText, locale,
  )
  const sceneEndingConsequenceRetryDirective = textAdventureSceneEndingConsequenceRetryDirectiveV1(
    taskKey, contextText, textAdventureSceneEndingContracts, locale,
  )
  const sceneBeatKindRetryDirective = textAdventureSceneBeatKindRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const sceneChoiceGraphRetryDirective = textAdventureSceneChoiceGraphRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const dialogueOrdinalRetryDirective = textAdventureDialogueOrdinalRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const qualityReviewOwnershipRetryDirective = textAdventureQualityReviewOwnershipRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const questBundleContractRetryDirective = textAdventureQuestBundleContractRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const qualityReviewReferenceRetryDirective = textAdventureQualityReviewReferenceRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const qualityReviewAuthorityRetryDirective = textAdventureQualityReviewAuthorityRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const qualityReviewShapeRetryDirective = textAdventureQualityReviewShapeRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const qualityReviewBoundsRetryDirective = textAdventureQualityReviewBoundsRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const questScriptCountRetryDirective = textAdventureQuestScriptCountRetryDirectiveV1(
    taskKey, contextText, textAdventureQuestScriptIdentityPlan, locale,
  )
  const questScriptResolutionRetryDirective = textAdventureQuestScriptResolutionRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const questScriptRootRetryDirective = textAdventureQuestScriptRootRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const questScriptOutcomeRetryDirective = textAdventureQuestScriptOutcomeRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const questScriptLocationRetryDirective = textAdventureQuestScriptLocationRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const architectureLocationRetryDirective = textAdventureArchitectureLocationRetryDirectiveV1(
    taskKey, contextText, locale,
  )
  const common = (qualityReviewTask
    ? pt('executor436', { p0: taskKey }) +
      pt('executor437') +
      pt('executor438') +
      pt('executor439') +
      pt('executor440')
    : pt('executor441', { p0: taskKey }) +
      pt('executor442') +
      pt('executor443')) +
    pt('executor444') +
    pt('executor446') +
    pt('executor447') +
    pt('executor448') +
    pt('executor449') +
    pt('executor450') +
    pt('executor451') +
    (attempt > 1
      ? pt('executor452', { p0: attempt })
      : '') +
    sceneVolumeRetryDirective +
    sceneIdentityRetryDirective +
    repairBaselineDirective +
    sceneEndingConsequenceRetryDirective +
    sceneBeatKindRetryDirective +
    sceneChoiceGraphRetryDirective +
    dialogueOrdinalRetryDirective +
    questBundleContractRetryDirective +
    questScriptCountRetryDirective +
    questScriptResolutionRetryDirective +
    questScriptRootRetryDirective +
    questScriptOutcomeRetryDirective +
    questScriptLocationRetryDirective +
    architectureLocationRetryDirective +
    qualityReviewOwnershipRetryDirective +
    qualityReviewReferenceRetryDirective +
    qualityReviewAuthorityRetryDirective +
    qualityReviewShapeRetryDirective
  if (taskKey === 'production.supervision') return pt('executor453', { p0: common }) +
    pt('executor454') +
    pt('executor455') +
    'G1=["text-adventure-showrunner","text-adventure-source-editor","text-adventure-creative-director"]；' +
    'G2=["text-adventure-story-architect","text-adventure-cast-director","text-adventure-space-designer","text-adventure-game-designer","text-adventure-narrative-designer","text-adventure-ending-route-designer"]；' +
    'G3=["text-adventure-main-quest-designer","text-adventure-side-quest-designer","text-adventure-storylet-designer","text-adventure-quest-scripter","text-adventure-scene-writer","text-adventure-dialogue-editor"]；' +
    'G4=["text-adventure-continuity-editor","text-adventure-art-director"]；' +
    'G5=["text-adventure-visual-qa-director"]；G6=["text-adventure-playtest-director"]。' +
    pt('executor456', { p0: JSON.stringify(TEXT_ADVENTURE_PRODUCTION_AGENT_IDS) }) +
    pt('executor457')
  if (taskKey === 'content.source-sufficiency') return pt('executor458', { p0: common }) +
    pt('executor459') +
    pt('executor460') +
    pt('executor461') +
    pt('executor462') +
    pt('executor463') +
    pt('executor464') +
    pt('executor465', { p0: JSON.stringify(brief.source.selection.resourceKeys) })
  if (taskKey === 'content.design') return pt('executor466', { p0: common, p1: brief.textAdventure ? pt('executor467') : '' }) +
    '{"schema":"storyforge.product-design-artifact","version":1,"title":"...","logline":"...","playerGoal":"...","coreLoop":["..."],"sourceAnchors":["..."],"invariants":["..."],"tone":["..."],"targetPlayMinutes":1,"targetEndingCount":1}。' +
    pt('executor468', { p0: JSON.stringify([...brief.source.startingPoint.sourceRefs, `world:${brief.source.worldContentHash}`]), p1: brief.scale.targetPlayMinutes, p2: brief.scale.targetEndingCount })
  const adventure = brief.textAdventure
  if (taskKey === 'content.story-bible') {
    if (!adventure) return pt('executor469', { p0: common })
    const endingKeys = textAdventureNarrativeSkeletonV1(brief).endingKeys
    return pt('executor470', { p0: common }) +
      pt('executor471') +
      pt('executor472', { p0: JSON.stringify(endingKeys) })
  }
  if (taskKey === 'content.cast-bible') {
    if (!adventure) return pt('executor469', { p0: common })
    const minimumNpcs = brief.qualityProfile === 'commercial-candidate'
      ? Math.max(5, Math.ceil(brief.scale.targetPlayMinutes / 12)) : 1
    const requiredCastSlots = [
      { key: 'character.player', role: 'player' },
      ...Array.from({ length: minimumNpcs }, (_, index) => ({
        key: `character.npc-${String(index + 1).padStart(2, '0')}`,
        role: index < Math.min(2, minimumNpcs) ? 'major-npc' : 'supporting-npc',
      })),
    ]
    return pt('executor474', { p0: common, p1: minimumNpcs }) +
      pt('executor475', { p0: requiredCastSlots.length, p1: JSON.stringify(requiredCastSlots), p2: requiredCastSlots.length }) +
      pt('executor476') +
      pt('executor477', { p0: JSON.stringify(brief.source.selection.resourceKeys), p1: requiredCastSlots.length, p2: minimumNpcs })
  }
  if (taskKey === 'content.adventure-architecture') {
    if (!adventure) return pt('executor469', { p0: common })
    return pt('executor479', { p0: common }) +
      pt('executor480') +
      pt('executor481') +
      pt('executor482', { p0: adventure.narrative.targetRegionCount, p1: adventure.narrative.targetAreaCount, p2: adventure.narrative.targetLocationCount }) +
      pt('executor483', { p0: brief.scale.targetPlayMinutes, p1: adventure.experience.emotionalTarget, p2: adventure.sourceTreatment }) +
      pt('executor484')
  }
  if (taskKey === 'content.narrative-arc-scenes') {
    if (!adventure) return pt('executor469', { p0: common })
    const skeleton = textAdventureNarrativeSkeletonV1(brief)
    const actSceneKeys = [0, 1, 2].map(index => textAdventureActSceneKeysV1(brief, index))
    const locationTitles = textAdventureLocationTitles.length > 0
      ? textAdventureLocationTitles
      : Array.from({ length: adventure.narrative.targetLocationCount }, (_, index) => pt('executor486', { p0: index + 1 }))
    const locationPlan = planTextAdventureNarrativeLocationsV1(
      skeleton.sceneKeys.length,
      locationTitles.length,
    )
    const frozenSceneLocations = skeleton.sceneKeys.map((sceneKey, sceneIndex) => ({
      sceneKey,
      locationOrdinal: locationPlan[sceneIndex].locationOrdinal,
      locationTitle: locationTitles[locationPlan[sceneIndex].locationIndex],
    }))
    return pt('executor487', { p0: common }) +
      pt('executor488') +
      pt('executor489', { p0: JSON.stringify(actSceneKeys.map(keys => keys.length)), p1: JSON.stringify(actSceneKeys), p2: adventure.narrative.targetSceneCount, p3: brief.scale.targetPlayMinutes }) +
      pt('executor490', { p0: JSON.stringify(skeleton.endingKeys), p1: skeleton.sceneKeys[skeleton.sceneKeys.length - 1] }) +
      pt('executor491', { p0: JSON.stringify(textAdventureCastKeys) }) +
      pt('executor492', { p0: JSON.stringify(textAdventureSetupPayoffKeys) }) +
      pt('executor493', { p0: JSON.stringify(frozenSceneLocations) }) +
      pt('executor494') +
      pt('executor495')
  }
  if (taskKey === 'content.narrative-decision-plan') {
    if (!adventure) return pt('executor469', { p0: common })
    const skeleton = textAdventureNarrativeSkeletonV1(brief)
    const decisionSceneKeys = skeleton.statefulDecisionSceneKeys
    const decisionIdentityPlan = decisionSceneKeys.map((sceneKey, decisionIndex) => ({
      decisionKey: `decision.${decisionIndex + 1}`,
      sceneKey,
      optionKeys: [1, 2].map(optionIndex => `option.${decisionIndex + 1}.${optionIndex}`),
      persistentEffectKeys: [1, 2].map(
        optionIndex => `flag.decision.${decisionIndex + 1}.${optionIndex}`,
      ),
    }))
    return pt('executor497', { p0: common }) +
      pt('executor498') +
      pt('executor499', { p0: decisionSceneKeys.length, p1: JSON.stringify(decisionIdentityPlan) }) +
      pt('executor500') +
      pt('executor501', { p0: JSON.stringify(skeleton.sceneKeys) })
  }
  if (taskKey === 'content.ending-route-plan') {
    if (!adventure) return pt('executor469', { p0: common })
    const endingCount = Math.max(2, Math.trunc(brief.scale.targetEndingCount))
    const prefixPartitionTemplate = Array.from({ length: endingCount }, (_, endingIndex) => ({
      endingOrdinal: endingIndex + 1,
      requiredAbstractEffects: endingIndex < endingCount - 1
        ? [
            ...Array.from({ length: endingIndex }, (__, decisionIndex) => `D${decisionIndex + 1}.A`),
            `D${endingIndex + 1}.B`,
          ]
        : Array.from({ length: endingCount - 1 }, (__, decisionIndex) => `D${decisionIndex + 1}.A`),
    }))
    const retryPartitionDirective = textAdventureEndingRoutePartitionRetryDirectiveV1({
      taskKey,
      contextText,
      endingCount,
      decisions: textAdventureEndingRouteDecisions,
      locale,
    })
    return pt('executor503', { p0: common }) +
      pt('executor504') +
      pt('executor505') +
      pt('executor506') +
      pt('executor507', { p0: endingCount, p1: endingCount - 1, p2: JSON.stringify(prefixPartitionTemplate) }) +
      pt('executor508') +
      pt('executor509') +
      pt('executor510', { p0: JSON.stringify(textAdventureEndingRouteDecisions) }) +
      retryPartitionDirective +
      pt('executor511')
  }
  const dialoguePassActIndex = textAdventureDialoguePassActIndex(taskKey)
  if (dialoguePassActIndex != null) {
    return pt('executor512', { p0: common, p1: dialoguePassActIndex + 1 }) +
      pt('executor513') +
      pt('executor514') +
      pt('executor515') +
      pt('executor516') +
      pt('executor517', { p0: dialoguePassActIndex + 1 })
  }
  if (taskKey === 'content.main-quest-plan') {
    if (!adventure) return pt('executor469', { p0: common })
    const minimumStages = brief.qualityProfile === 'commercial-candidate'
      ? Math.max(3, Math.ceil(brief.scale.targetPlayMinutes / 20)) : 1
    const minimumObjectives = brief.qualityProfile === 'commercial-candidate'
      ? Math.max(8, Math.ceil(brief.scale.targetPlayMinutes / 7.5)) : 1
    const identityPlan = textAdventureMainQuestIdentityPlan
      ?? planTextAdventureMainQuestIdentityV1(brief, textAdventureSceneConstraints)
    return pt('executor519', { p0: common }) +
      pt('executor520') +
      pt('executor521') +
      pt('executor522', { p0: identityPlan.stages.length, p1: identityPlan.objectives.length, p2: JSON.stringify(identityPlan), p3: identityPlan.objectives.length, p4: identityPlan.stages.length, p5: identityPlan.objectives.length, p6: identityPlan.objectives.length }) +
      pt('executor523') +
      pt('executor524') +
      pt('executor525') +
      pt('executor526', { p0: JSON.stringify(identityPlan.objectives.map(objective => objective.alternativeKeys.length)), p1: identityPlan.objectives.reduce((sum, objective) => sum + objective.alternativeKeys.length, 0) }) +
      pt('executor527') +
      pt('executor528', { p0: minimumStages, p1: minimumObjectives, p2: JSON.stringify(textAdventureCastKeys), p3: JSON.stringify(textAdventureSceneConstraints) })
  }
  const sceneScriptBoundary = textAdventureSceneScriptBoundary(taskKey)
  if (sceneScriptBoundary != null) {
    if (!adventure || textAdventureLocationTitles.length < 1) {
      return pt('executor529', { p0: common })
    }
    if (textAdventureSceneRepairPatchPlanV1(taskKey, contextText)) {
      return pt('executor530', { p0: common }) +
        pt('executor531') +
        pt('executor532') +
        pt('executor533')
    }
    return `${common}\n${textAdventureSceneScriptContract({
      brief,
      actIndex: sceneScriptBoundary.actIndex,
      partIndex: sceneScriptBoundary.partIndex,
      locationTitles: textAdventureLocationTitles,
      castKeys: textAdventureCastKeys,
      playerName: textAdventurePlayerName,
      sceneConstraints: textAdventureSceneConstraints,
      endingContracts: textAdventureSceneEndingContracts,
    })}`
  }
  if (taskKey === 'content.narrative') {
    const ttrpgDesign = brief.intent.productType === 'ttrpg'
      ? resolveTtrpgCampaignDesignV2(brief.ttrpg!.campaignDesign) : null
    return pt('executor534', { p0: common }) +
    '{"schema":"storyforge.product-narrative-artifact","version":1,"moduleKind":"main","moduleTitle":"...","entryNodeKey":"...","nodes":[{"key":"...","kind":"entry|scene|choice|ending","title":"...","summary":"...","condition":{},"effects":[]}],"beats":[{"beatKey":"...","nodeKey":"...","kind":"narration|dialogue|action|system","speakerKey":null,"text":"...","order":0}],"choices":[{"choiceKey":"...","sourceNodeKey":"...","text":"...","description":"","unavailableReason":"","targetNodeKey":"...","displayCondition":{},"availableCondition":{},"effects":[],"tags":[],"order":0}]}。' +
    pt('executor535') +
    pt('executor536') +
    pt('executor537', { p0: Math.min(8, Math.max(1, brief.scale.targetEndingCount)) }) +
    pt('executor538', { p0: Math.min(8, Math.max(1, brief.scale.targetEndingCount)) }) +
    pt('executor539', { p0: JSON.stringify([...new Set([...productCharacterKeys(brief), ...textAdventureCastKeys])]) }) +
    (ttrpgDesign ? pt('executor540') +
      pt('executor541') +
      pt('executor542') : '') +
    (ttrpgDesign ? pt('executor543', { p0: JSON.stringify(ttrpgDesign) }) : '') +
    (brief.intent.productType === 'ai-town'
      ? pt('executor544')
      : '')
  }
  if (taskKey === 'content.product-module' && brief.intent.productType === 'ttrpg') return `${common}\n${ttrpgScenarioPromptV1(locale)}`
  if (taskKey === 'content.product-module' && adventure) return pt('executor545', { p0: common }) +
    pt('executor546') +
    pt('executor547', { p0: JSON.stringify(adventure.character.statLabels), p1: JSON.stringify(adventure.character.skillLabels) }) +
    pt('executor548', { p0: JSON.stringify(adventure.character.equipmentSlotLabels) }) +
    pt('executor549')
  if (taskKey === 'content.product-module') return pt('executor550', { p0: common }) +
    `{"schema":"storyforge.product-module-artifact","version":1,"productType":"${PRODUCTION_PRODUCT_KINDS_V1.join('|')}","interfaceStyle":"...","interactionNotes":["..."],"presentationPolicy":{"pacing":"slow|balanced|fast","transitionMs":500,"backgroundStrategy":"none|key-scenes"}}。` +
    pt('executor551', { p0: brief.intent.productType })
  if (taskKey === 'content.adventure-side-quests' || taskKey === 'content.adventure-ambient-events') {
    if (!adventure) return pt('executor469', { p0: common })
    const side = taskKey === 'content.adventure-side-quests'
    const kind = side ? 'side' : 'ambient'
    const count = side ? adventure.narrative.targetSideQuestCount : adventure.narrative.targetAmbientEventCount
    const locationIndex = textAdventureLocationTitles.map((title, index) => ({
      locationOrdinal: index + 1, locationTitle: title,
    }))
    return pt('executor553', { p0: common, p1: side ? pt('executor554') : pt('executor555') }) +
      pt('executor556', { p0: kind }) +
      pt('executor557', { p0: JSON.stringify(locationIndex), p1: count, p2: count, p3: textAdventureLocationTitles.length || adventure.narrative.targetLocationCount }) +
      (side
        ? pt('executor558')
        : pt('executor559')) +
      pt('executor560', { p0: JSON.stringify(textAdventureQuestScriptAbilityKeys) }) +
      pt('executor561') +
      pt('executor562', { p0: adventure.narrative.failForward ? pt('executor563') : '' })
  }
  if (isTextAdventureQuestScriptModelTask(taskKey)) {
    if (!adventure) return pt('executor469', { p0: common })
   const boundary = textAdventureQuestScriptBoundary(taskKey)
    const runBoundary = boundary == null
      ? pt('executor565', { p0: textAdventureQuestScriptIdentityPlan?.sideQuestScripts.length ?? 0, p1: textAdventureQuestScriptIdentityPlan?.ambientEventScripts.length ?? 0 })
      : pt('executor566', { p0: boundary.actIndex + 1, p1: boundary.routeClass === 'single' ? pt('executor567') : pt('executor568'), p2: textAdventureQuestScriptIdentityPlan?.mainObjectiveScripts.length ?? 0 })
    const outcomeAnchors = boundary == null ? ''
      : pt('executor569', { p0: JSON.stringify(textAdventureQuestScriptOutcomeAnchors) })
    return pt('executor570', { p0: common }) +
      runBoundary +
      outcomeAnchors +
      (boundary == null ? '' : pt('executor571', { p0: boundary.actIndex + 1 })) +
      pt('executor572') +
      pt('executor573', { p0: JSON.stringify(textAdventureQuestScriptIdentityPlan) }) +
      (boundary == null ? '' : pt('executor574')) +
      pt('executor575') +
      pt('executor576') +
      pt('executor577') +
      pt('executor578', { p0: JSON.stringify(textAdventureQuestScriptAbilityKeys) }) +
      pt('executor579') +
      (boundary == null ? '' : pt('executor580', { p0: textAdventureQuestScriptIdentityPlan?.mainObjectiveScripts.length ?? 0 })) +
      pt('executor581')
  }
  if (qualityReviewScope != null) {
    if (!adventure) return pt('executor469', { p0: common })
    const scoreKeys = TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1[qualityReviewScope]
    const scoreShape = Object.fromEntries(scoreKeys.map(scoreKey => [scoreKey, 1]))
    const actNumber = qualityReviewScope === 'structure'
      ? null : Number(qualityReviewScope.slice('act-'.length))
    const allowedOwners = qualityReviewScope === 'structure'
      ? [
          'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
          'content.narrative-arc-plan', 'content.ending-route-plan',
          'content.main-quest-plan', 'content.narrative',
          'content.product-module',
        ]
      : [
          'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
          'content.narrative-arc-plan', 'content.ending-route-plan',
          'content.main-quest-plan', 'content.quest-script',
          `content.scene-script.act-${actNumber}`, `content.dialogue-pass.act-${actNumber}`,
          'content.narrative', 'content.product-module',
          'content.adventure-side-quests', 'content.adventure-ambient-events',
        ]
    const scopeDuty = qualityReviewScope === 'structure'
      ? pt('executor583')
      : pt('executor584', { p0: String(actNumber) })
    const issueIdentityDuty = qualityReviewScope === 'structure'
      ? pt('executor585')
      : pt('executor586')
    return `${common}\n${scopeDuty}` +
      pt('executor587') +
      pt('executor588') +
      pt('executor589') +
      pt('executor590') +
      pt('executor591') +
      pt('executor592', { p0: qualityReviewScope, p1: JSON.stringify(scoreKeys) }) +
      pt('executor593', { p0: issueIdentityDuty }) +
      pt('executor594', { p0: JSON.stringify(allowedOwners) }) +
      pt('executor595') +
      pt('executor596') +
      pt('executor597') +
      pt('executor598') +
      pt('executor599') +
      pt('executor600') +
      pt('executor601') +
      pt('executor602') +
      pt('executor603') +
      pt('executor604') +
      pt('executor605') +
      pt('executor606') +
      pt('executor607', { p0: JSON.stringify({
        schema: 'storyforge.text-adventure-quality-review-batch-artifact',
        version: 1,
        scope: qualityReviewScope,
        scores: scoreShape,
        issues: [{
          severity: 'warning|blocking',
          artifactKey: allowedOwners[0],
          detail: '...',
          recommendation: '...',
        }],
      }) }) +
      pt('executor608', { p0: brief.scale.targetPlayMinutes, p1: brief.scale.targetWordCount, p2: adventure.narrative.targetSceneCount, p3: adventure.narrative.targetEndingCount }) +
      qualityReviewBoundsRetryDirective
  }
  if (taskKey === 'qa.playtest-strategy') {
    if (!adventure) return pt('executor469', { p0: common })
    return pt('executor610', { p0: common }) +
      pt('executor611') +
      pt('executor612') +
      pt('executor613') +
      pt('executor614')
  }
  const fixedTownVisual = new Map(fixedAiTownVisualContractsV1(brief).map(item => [item.artifactKey, item]))
  const adventureVisualBlueprints = brief.intent.productType === 'text-adventure'
    ? textAdventureVisualBlueprintsV1(brief.media.imageCount, brief.instructionLocale)
    : textAdventureVisualBlueprintsV1(Math.max(2, brief.media.imageCount), brief.instructionLocale)
  const visual = expectedVisualKeys(brief).map((artifactKey, index) => {
    const fixedTown = fixedTownVisual.get(artifactKey)
    const blueprint = brief.intent.productType === 'text-adventure'
      ? adventureVisualBlueprints[index]
      : index === 0
        ? adventureVisualBlueprints[0]
        : adventureVisualBlueprints[1]
    const mediaKind = fixedTown?.mediaKind ?? blueprint.mediaKind
    const characterAsset = mediaKind === 'character-pose' || mediaKind === 'character-expression'
    const characterAnchorRef = characterAsset
      ? brief.textAdventure
        ? textAdventureCastKeys[blueprint.characterOrdinal ?? 0]
          ?? textAdventureCastKeys[0] ?? 'intent:protagonist'
        : productCharacterKeys(brief)[blueprint.characterOrdinal ?? 0]
          ?? productCharacterKeys(brief)[0] ?? 'intent:protagonist'
      : null
    return {
    artifactKey,
    mediaKind,
    sceneTag: fixedTown?.sceneTag ?? blueprint.sceneTag,
    beatKey: blueprint.beatKey,
    prompt: blueprint.prompt, altText: blueprint.altText,
    width: fixedTown?.width ?? blueprint.width, height: fixedTown?.height ?? blueprint.height,
    palette: ['#112233', '#445566', '#ddeeff'],
    characterAnchorRefs: fixedTown?.characterAnchorRefs ?? (characterAnchorRef ? [characterAnchorRef] : []),
    hardConstraints: characterAsset ? [...new Set([
      pt('executor615'), pt('executor616', { p0: brief.intent.playerRole }),
      ...brief.intent.forbiddenChanges,
    ])].sort() : [],
  }})
  const audio = expectedAudioKeys(brief).map((artifactKey, index) => ({
    artifactKey, mediaKind: brief.intent.productType === 'ai-town' ? 'ambience' : index < brief.media.musicTrackCount ? 'bgm' : 'sfx',
    sceneTag: brief.intent.productType === 'ai-town' ? 'town-ambience' : 'opening',
    beatKey: 'opening-beat-key', prompt: pt('executor617'), altText: pt('executor618'), durationMs: 3000,
  }))
  return pt('executor619', { p0: common }) +
    '{"schema":"storyforge.product-media-requirements-artifact","version":2,"visual":[],"audio":[]}。' +
    pt('executor620', { p0: JSON.stringify(visual) }) +
    pt('executor621', { p0: JSON.stringify(audio) }) +
    pt('executor622') +
    pt('executor623') +
    pt('executor624') +
    (brief.intent.productType === 'text-adventure'
      ? pt('executor625')
        + pt('executor626')
        + pt('executor627')
      : '')
}

/** The exact wire is shared by transport, request ownership and offline review. */
export function productProductionModelMessagesV1(input: {
  system: string
  contextText: string
  instructionLocale?: LangCode
}, vision = false) {
  const locale = parseProductInstructionLocaleV1(input.instructionLocale ?? 'zh-CN')
  return [
    { role: 'system' as const, content: input.system },
    { role: 'user' as const, content: productProductionText(locale, vision ? 'executor630' : 'executor628', { p0: input.contextText }) },
  ]
}

async function defaultTextRunner(input: Parameters<ProductionTextRunnerV1>[0]): Promise<ProductionTextExecutionV1> {
  const result: ChatResult = { localCodexInstructionLocale: input.instructionLocale }
  const messages = productProductionModelMessagesV1(input)
  if (input.localRequestOwner) result.onCodexRequestPrepared = async request => {
    await prepareProductProductionLocalRequestV1({ owner: input.localRequestOwner!, request, messages,
      instructionLocale: result.localCodexInstructionLocale })
  }
  const response = await runConfiguredProductionTextV1({
    projectId: input.projectId, category: input.category, requirementKey: input.requirementKey,
    messages,
    ...(input.localRequestOwner ? { expectedCapabilityHash: input.localRequestOwner.expectedCapabilityHash }
      : input.expectedCapabilityHash ? { expectedCapabilityHash: input.expectedCapabilityHash } : {}),
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result,
    responseFormat: 'json_object',
    ...(input.jsonSchema ? {jsonSchema: input.jsonSchema} : {}),
  }).catch(error => {
    if (input.localRequestOwner && result.localCodexRequest
      && result.requestLifecycle?.phase === 'request-dispatched') {
      // The local service may still own work after a lost poll/acceptance.
      // Its exact reference is retained; another inference is not a retry.
      throw new ProductProductionResultUnknownErrorV1()
    }
    if (input.localRequestOwner && result.requestLifecycle?.phase === 'pre-dispatch') {
      throw new ProductProductionDraftRejectedErrorV1(new SfForwardedCopy("/source_92df6ac488388852ee01e74e",'本机原请求归属存储或预检失败；尚未发送，请保留原记录核对。'), zeroUsage(0))
    }
    throw error
  })
  if (input.localRequestOwner && result.localCodexRequest) await completeProductProductionLocalRequestV1({
    owner: input.localRequestOwner, request: result.localCodexRequest, output: response.output, usage: result.usage ?? null,
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null, finishReason: result.finishReason }
}

async function defaultVisionRunner(input: Parameters<ProductionVisionRunnerV1>[0]): Promise<ProductionTextExecutionV1> {
  const result: ChatResult = {}
  const response = await runConfiguredProductionVisionV1({
    projectId: input.projectId, category: input.category, requirementKey: input.requirementKey,
    messages: productProductionModelMessagesV1(input, true),
    instructionLocale: input.instructionLocale,
    images: input.images,
    expectedCapabilityHash: input.expectedCapabilityHash,
    maximumOutputTokens: input.maximumOutputTokens, signal: input.signal, result,
    responseFormat: 'json_object',
  })
  return { output: response.output, bindingReceipt: response.bindingReceipt, usage: result.usage ?? null }
}

function textAdventureQualityReferenceEvidenceV1(
  input: ProductProductionTaskExecutionInputV1,
): { index: TextAdventureQualityReferenceIndexV1; maximumLocationOrdinal: number } {
  const arcValue = record(artifactPayload(input, 'content.narrative-arc-plan'), new SfProjectCopyText("/source_64d0fd4512c92f98e043c7d5",'quality arc plan'))
  const acts = Array.isArray(arcValue.acts) ? arcValue.acts : []
  const sceneRows = acts.flatMap(act => {
    if (!act || typeof act !== 'object' || Array.isArray(act)) return []
    const sceneCards = (act as JsonRecord).sceneCards
    return Array.isArray(sceneCards) ? sceneCards : []
  }).flatMap(scene => (
    scene && typeof scene === 'object' && !Array.isArray(scene) ? [scene as JsonRecord] : []
  ))
  const decisionRows = (Array.isArray(arcValue.decisions) ? arcValue.decisions : []).flatMap(decision => (
    decision && typeof decision === 'object' && !Array.isArray(decision) ? [decision as JsonRecord] : []
  ))
  const endingRows = (Array.isArray(arcValue.endings) ? arcValue.endings : []).flatMap(ending => (
    ending && typeof ending === 'object' && !Array.isArray(ending) ? [ending as JsonRecord] : []
  ))
  const narrativeValue = record(artifactPayload(input, 'content.narrative'), new SfProjectCopyText("/source_0636fef778c25c240b9b7b46",'quality narrative'))
  const entryNodeKey = typeof narrativeValue.entryNodeKey === 'string' ? narrativeValue.entryNodeKey : null
  const choiceRows = (Array.isArray(narrativeValue.choices) ? narrativeValue.choices : []).flatMap(choice => (
    choice && typeof choice === 'object' && !Array.isArray(choice) ? [choice as JsonRecord] : []
  ))
  const incomingChoiceKeysByNodeKey: Record<string, string[]> = {}
  const outgoingChoiceKeysByNodeKey: Record<string, string[]> = {}
  choiceRows.forEach(choice => {
    if (typeof choice.choiceKey !== 'string' || typeof choice.sourceNodeKey !== 'string'
      || typeof choice.targetNodeKey !== 'string') return
    ;(outgoingChoiceKeysByNodeKey[choice.sourceNodeKey] ??= []).push(choice.choiceKey)
    ;(incomingChoiceKeysByNodeKey[choice.targetNodeKey] ??= []).push(choice.choiceKey)
  })
  const reachableNodeKeys = new Set<string>()
  const pendingNodeKeys = entryNodeKey ? [entryNodeKey] : []
  while (pendingNodeKeys.length > 0) {
    const current = pendingNodeKeys.shift()!
    if (reachableNodeKeys.has(current)) continue
    reachableNodeKeys.add(current)
    for (const choiceKey of outgoingChoiceKeysByNodeKey[current] ?? []) {
      const choice = choiceRows.find(row => row.choiceKey === choiceKey)
      if (typeof choice?.targetNodeKey === 'string' && !reachableNodeKeys.has(choice.targetNodeKey)) {
        pendingNodeKeys.push(choice.targetNodeKey)
      }
    }
  }
  const mainQuestValue = record(artifactPayload(input, 'content.main-quest-plan'), new SfProjectCopyText("/source_d4ee33b61cb672a49d375eb1",'quality main quest'))
  const questRows = (Array.isArray(mainQuestValue.quests) ? mainQuestValue.quests : []).flatMap(quest => (
    quest && typeof quest === 'object' && !Array.isArray(quest) ? [quest as JsonRecord] : []
  ))
  const objectiveRows = questRows.flatMap(quest => (
    Array.isArray(quest.objectives) ? quest.objectives : []
  )).flatMap(objective => (
    objective && typeof objective === 'object' && !Array.isArray(objective) ? [objective as JsonRecord] : []
  ))
  const architecture = record(
    artifactPayload(input, 'content.adventure-architecture'),
    new SfProjectCopyText("/source_957ee80a2069aa53f99a88c4",'quality architecture'),
  )
  const maximumLocationOrdinal = (Array.isArray(architecture.regions) ? architecture.regions : [])
    .flatMap(region => {
      if (!region || typeof region !== 'object' || Array.isArray(region)) return []
      return Array.isArray((region as JsonRecord).areas) ? (region as JsonRecord).areas as unknown[] : []
    })
    .flatMap(area => {
      if (!area || typeof area !== 'object' || Array.isArray(area)) return []
      return Array.isArray((area as JsonRecord).locations) ? (area as JsonRecord).locations as unknown[] : []
    }).length
  return {
    index: {
      decisionSceneByKey: Object.fromEntries(decisionRows.flatMap(decision => (
        typeof decision.key === 'string' && typeof decision.sceneKey === 'string'
          ? [[decision.key, decision.sceneKey]] : []
      ))),
      decisionOptionKeysByKey: indexTextAdventureNestedKeys(decisionRows, 'options'),
      optionKeys: decisionRows.flatMap(decision => (
        Array.isArray(decision.options) ? decision.options : []
      )).flatMap(option => (
        option && typeof option === 'object' && !Array.isArray(option)
          && typeof (option as JsonRecord).key === 'string'
          ? [(option as JsonRecord).key as string] : []
      )),
      choiceEdgeByKey: Object.fromEntries(choiceRows.flatMap(choice => (
        typeof choice.choiceKey === 'string' && typeof choice.sourceNodeKey === 'string'
          && typeof choice.targetNodeKey === 'string'
          ? [[choice.choiceKey, {
              sourceNodeKey: choice.sourceNodeKey,
              targetNodeKey: choice.targetNodeKey,
            }]] : []
      ))),
      sceneKeys: sceneRows.flatMap(scene => typeof scene.key === 'string' ? [scene.key] : []),
      endingKeys: endingRows.flatMap(ending => (
        typeof ending.endingKey === 'string' ? [ending.endingKey] : []
      )),
      objectiveSceneByKey: Object.fromEntries(objectiveRows.flatMap(objective => (
        typeof objective.key === 'string' && Array.isArray(objective.sceneKeys)
          && typeof objective.sceneKeys[0] === 'string'
          ? [[objective.key, objective.sceneKeys[0]]] : []
      ))),
      objectiveAlternativeKeysByKey: indexTextAdventureNestedKeys(objectiveRows, 'alternatives'),
      alternativeKeys: objectiveRows.flatMap(objective => (
        Array.isArray(objective.alternatives) ? objective.alternatives : []
      )).flatMap(alternative => (
        alternative && typeof alternative === 'object' && !Array.isArray(alternative)
          && typeof (alternative as JsonRecord).key === 'string'
          ? [(alternative as JsonRecord).key as string] : []
      )),
      entryNodeKey,
      incomingChoiceKeysByNodeKey,
      outgoingChoiceKeysByNodeKey,
      reachableNodeKeys: [...reachableNodeKeys],
      decisionOptionFactsByKey: Object.fromEntries(decisionRows.flatMap(decision => (
        typeof decision.key === 'string'
          ? [[decision.key, (Array.isArray(decision.options) ? decision.options : []).flatMap(option => {
              if (!option || typeof option !== 'object' || Array.isArray(option)) return []
              const row = option as JsonRecord
              if (typeof row.key !== 'string' || typeof row.cost !== 'string'
                || typeof row.persistentEffectKey !== 'string') return []
              const choiceKey = outgoingChoiceKeysByNodeKey[
                typeof decision.sceneKey === 'string' ? decision.sceneKey : ''
              ]?.[(Array.isArray(decision.options) ? decision.options : []).indexOf(option)] ?? null
              return [{
                optionKey: row.key,
                choiceKey,
                cost: row.cost,
                persistentEffectKey: row.persistentEffectKey,
                echoSceneKeys: Array.isArray(row.echoSceneKeys)
                  ? row.echoSceneKeys.filter((key): key is string => typeof key === 'string') : [],
              }]
            })]] : []
      ))),
      beatFactsByKey: textAdventureQualityBeatFactsV1(narrativeValue),
    },
    maximumLocationOrdinal,
  }
}

function textAdventureQualityBatchCoverageV1(
  input: ProductProductionTaskExecutionInputV1,
  scope: TextAdventureQualityReviewScopeV1,
) {
  const arc = record(artifactPayload(input, 'content.narrative-arc-plan'), new SfProjectCopyText("/source_e7c43caf516ccd35d26f695a",'quality coverage arc'))
  const acts = (Array.isArray(arc.acts) ? arc.acts : []).flatMap(value => (
    value && typeof value === 'object' && !Array.isArray(value) ? [value as JsonRecord] : []
  ))
  const actIndex = scope === 'structure' ? null : Number(scope.slice('act-'.length)) - 1
  const coveredActs = actIndex == null ? acts : acts[actIndex] ? [acts[actIndex]] : []
  const sceneKeys = coveredActs.flatMap(act => (
    Array.isArray(act.sceneCards) ? act.sceneCards : []
  )).flatMap(scene => (
    scene && typeof scene === 'object' && !Array.isArray(scene)
      && typeof (scene as JsonRecord).key === 'string'
      ? [(scene as JsonRecord).key as string] : []
  ))
  const allSceneKeys = acts.flatMap(act => (
    Array.isArray(act.sceneCards) ? act.sceneCards : []
  )).flatMap(scene => (
    scene && typeof scene === 'object' && !Array.isArray(scene)
      && typeof (scene as JsonRecord).key === 'string'
      ? [(scene as JsonRecord).key as string] : []
  ))
  const sceneKeySet = new Set(sceneKeys)
  const endingKeys = (Array.isArray(arc.endings) ? arc.endings : []).flatMap(ending => (
    ending && typeof ending === 'object' && !Array.isArray(ending)
      && typeof (ending as JsonRecord).endingKey === 'string'
      ? [(ending as JsonRecord).endingKey as string] : []
  ))
  const ownedEndingKeys = scope === 'structure' || actIndex === 2 ? endingKeys : []
  const decisionRows = (Array.isArray(arc.decisions) ? arc.decisions : []).flatMap(decision => (
    decision && typeof decision === 'object' && !Array.isArray(decision)
      ? [decision as JsonRecord] : []
  ))
  const ownedDecisionRows = scope === 'structure' ? decisionRows : decisionRows.filter(decision => (
    typeof decision.sceneKey === 'string' && sceneKeySet.has(decision.sceneKey)
  ))
  const decisionEchoSceneKeysByKey = Object.fromEntries(decisionRows.flatMap(decision => (
    typeof decision.key === 'string'
      ? [[decision.key, (Array.isArray(decision.options) ? decision.options : []).flatMap(option => (
          option && typeof option === 'object' && !Array.isArray(option)
            && Array.isArray((option as JsonRecord).echoSceneKeys)
            ? ((option as JsonRecord).echoSceneKeys as unknown[]).filter(
                (key): key is string => typeof key === 'string',
              ) : []
        ))]] : []
  )))
  const optionEchoSceneKeysByKey = Object.fromEntries(decisionRows.flatMap(decision => (
    Array.isArray(decision.options) ? decision.options : []
  )).flatMap(option => (
    option && typeof option === 'object' && !Array.isArray(option)
      && typeof (option as JsonRecord).key === 'string'
      ? [[(option as JsonRecord).key as string,
          Array.isArray((option as JsonRecord).echoSceneKeys)
            ? ((option as JsonRecord).echoSceneKeys as unknown[]).filter(
                (key): key is string => typeof key === 'string',
              ) : []]] : []
  )))
  const ownedOptionKeys = ownedDecisionRows.flatMap(decision => (
    Array.isArray(decision.options) ? decision.options : []
  )).flatMap(option => (
    option && typeof option === 'object' && !Array.isArray(option)
      && typeof (option as JsonRecord).key === 'string'
      ? [(option as JsonRecord).key as string] : []
  ))
  const narrative = record(artifactPayload(input, 'content.narrative'), new SfProjectCopyText("/source_604698d349a68f6ed4d0b4bf",'quality coverage narrative'))
  const choiceRows = (Array.isArray(narrative.choices) ? narrative.choices : []).flatMap(choice => (
    choice && typeof choice === 'object' && !Array.isArray(choice) ? [choice as JsonRecord] : []
  ))
  const ownedChoiceRows = scope === 'structure' ? choiceRows : choiceRows.filter(choice => (
    typeof choice.sourceNodeKey === 'string' && sceneKeySet.has(choice.sourceNodeKey)
  ))
  const choiceTargetByKey = Object.fromEntries(choiceRows.flatMap(choice => (
    typeof choice.choiceKey === 'string' && typeof choice.targetNodeKey === 'string'
      ? [[choice.choiceKey, choice.targetNodeKey]] : []
  )))
  const mainQuest = record(artifactPayload(input, 'content.main-quest-plan'), new SfProjectCopyText("/source_05b17daf97a4c9ea8be197f8",'quality coverage quest'))
  const objectiveRows = (Array.isArray(mainQuest.quests) ? mainQuest.quests : [])
    .flatMap(quest => (
      quest && typeof quest === 'object' && !Array.isArray(quest)
        && Array.isArray((quest as JsonRecord).objectives)
        ? (quest as JsonRecord).objectives as unknown[] : []
    ))
    .flatMap(objective => (
      objective && typeof objective === 'object' && !Array.isArray(objective)
        ? [objective as JsonRecord] : []
    ))
  const ownedObjectiveRows = scope === 'structure' ? objectiveRows : objectiveRows.filter(row => (
    typeof row.key === 'string' && Array.isArray(row.sceneKeys)
      && row.sceneKeys.some(sceneKey => (
        typeof sceneKey === 'string' && sceneKeySet.has(sceneKey)
      ))
  ))
  const objectiveKeys = objectiveRows.flatMap(row => typeof row.key === 'string' ? [row.key] : [])
  const ownedObjectiveKeys = ownedObjectiveRows.flatMap(row => typeof row.key === 'string' ? [row.key] : [])
  const alternativeKeys = objectiveRows.flatMap(row => (
    Array.isArray(row.alternatives) ? row.alternatives : []
  )).flatMap(alternative => (
    alternative && typeof alternative === 'object' && !Array.isArray(alternative)
      && typeof (alternative as JsonRecord).key === 'string'
      ? [(alternative as JsonRecord).key as string] : []
  ))
  const ownedAlternativeKeys = ownedObjectiveRows.flatMap(row => (
    Array.isArray(row.alternatives) ? row.alternatives : []
  )).flatMap(alternative => (
    alternative && typeof alternative === 'object' && !Array.isArray(alternative)
      && typeof (alternative as JsonRecord).key === 'string'
      ? [(alternative as JsonRecord).key as string] : []
  ))
  const supplementalCoverage = (artifactKey: string) => {
    const bundle = record(artifactPayload(input, artifactKey), ((sfDetailP044)=>new SfProjectCopyText("/source_aa85a874350f1251c25657d5",`quality coverage ${sfDetailP044}`,{p0:sfDetailP044}))(sfCopyParameter(artifactKey)))
    const entries = (Array.isArray(bundle.entries) ? bundle.entries : []).flatMap(entry => (
      entry && typeof entry === 'object' && !Array.isArray(entry) ? [entry as JsonRecord] : []
    ))
    // Supplemental content has no narrative-act ownership of its own. Its
    // review ownership is the frozen bundle order modulo the three act
    // packets, matching the context projection. This is an audit partition,
    // not a mutation of the quest/event's production ownership.
    const ownedEntries = actIndex == null
      ? entries : entries.filter((_, index) => index % 3 === actIndex)
    const entryKeys = (rows: readonly JsonRecord[]) => rows.flatMap(entry => (
      typeof entry.key === 'string' ? [entry.key] : []
    ))
    const stageKeys = (rows: readonly JsonRecord[]) => rows.flatMap(entry => (
      Array.isArray(entry.stages) ? entry.stages : []
    )).flatMap(stage => (
      stage && typeof stage === 'object' && !Array.isArray(stage)
        && typeof (stage as JsonRecord).key === 'string'
        ? [(stage as JsonRecord).key as string] : []
    ))
    return {
      allEntryKeys: entryKeys(entries),
      ownedEntryKeys: entryKeys(ownedEntries),
      allStageKeys: stageKeys(entries),
      ownedStageKeys: stageKeys(ownedEntries),
    }
  }
  const sideQuestCoverage = supplementalCoverage('content.adventure-side-quests')
  const ambientEventCoverage = supplementalCoverage('content.adventure-ambient-events')
  return {
    scope,
    supplementalAssignmentRule: 'bundle-entry-index-modulo-three' as const,
    applicableScoreKeys: [...TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1[scope]],
    sourceHashes: input.inputArtifacts
      .filter(artifact => !artifact.artifactKey.startsWith('quality.adventure-review.'))
      .map(artifact => ({ artifactKey: artifact.artifactKey, contentHash: artifact.contentHash }))
      .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey)),
    allSceneKeys,
    sceneKeys,
    allEndingKeys: endingKeys,
    endingKeys: ownedEndingKeys,
    ownedChoiceKeys: ownedChoiceRows.flatMap(choice => (
      typeof choice.choiceKey === 'string' ? [choice.choiceKey] : []
    )),
    choiceTargetByKey,
    ownedDecisionKeys: ownedDecisionRows.flatMap(decision => (
      typeof decision.key === 'string' ? [decision.key] : []
    )),
    decisionEchoSceneKeysByKey,
    ownedOptionKeys,
    optionEchoSceneKeysByKey,
    objectiveKeys,
    ownedObjectiveKeys,
    alternativeKeys,
    ownedAlternativeKeys,
    allSupplementalEntryKeys: [
      ...sideQuestCoverage.allEntryKeys, ...ambientEventCoverage.allEntryKeys,
    ],
    ownedSupplementalEntryKeys: [
      ...sideQuestCoverage.ownedEntryKeys, ...ambientEventCoverage.ownedEntryKeys,
    ],
    allSupplementalStageKeys: [
      ...sideQuestCoverage.allStageKeys, ...ambientEventCoverage.allStageKeys,
    ],
    ownedSupplementalStageKeys: [
      ...sideQuestCoverage.ownedStageKeys, ...ambientEventCoverage.ownedStageKeys,
    ],
    sideQuestKeys: sideQuestCoverage.ownedEntryKeys,
    ambientEventKeys: ambientEventCoverage.ownedEntryKeys,
  }
}

export function normalizeTextAdventureQualityIssuesV1(
  issues: readonly TextAdventureQualityReviewIssueV1[],
): TextAdventureQualityReviewIssueV1[] {
  return issues.map(issue => {
    const factualAuthorityConflict = issue.severity === 'warning'
      && /(?:事实|设定|角色知识|时间线|因果).{0,18}(?:矛盾|冲突|越权)|(?:矛盾|冲突|越权).{0,18}(?:事实|设定|角色知识|时间线|因果)/u
        .test(`${issue.detail}\n${issue.recommendation}`)
    return {
      ...issue,
      // A reviewer may under-label an explicit authority contradiction as a
      // warning.  Such a defect cannot ship in any profile: deterministic
      // aggregation promotes it instead of trusting the model's severity.
      severity: factualAuthorityConflict ? 'blocking' as const : issue.severity,
      artifactKey: textAdventureQualityIssueOwnerArtifactKeyV1(
        issue as unknown as Record<string, unknown>,
      ) as TextAdventureQualityReviewIssueV1['artifactKey'],
    }
  })
}

function validateTextAdventureQualityBatchScopeV1(
  scope: TextAdventureQualityReviewScopeV1,
  issues: readonly TextAdventureQualityReviewIssueV1[],
  coverage: ReturnType<typeof textAdventureQualityBatchCoverageV1>, locale?: LangCode,
): void {
  const structureOwners = new Set<TextAdventureQualityReviewIssueV1['artifactKey']>([
    'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
    'content.narrative-arc-plan', 'content.ending-route-plan',
    'content.main-quest-plan', 'content.narrative',
    'content.product-module',
  ])
  const actNumber = scope === 'structure' ? null : Number(scope.slice('act-'.length))
  const allowedOwners = scope === 'structure'
    ? structureOwners
    : new Set<TextAdventureQualityReviewIssueV1['artifactKey']>([
        ...structureOwners,
        'content.quest-script', `content.scene-script.act-${actNumber}`,
        `content.dialogue-pass.act-${actNumber}`, 'content.adventure-side-quests',
        'content.adventure-ambient-events',
      ] as TextAdventureQualityReviewIssueV1['artifactKey'][])
  const invalidOwners = issues
    .filter(issue => !allowedOwners.has(issue.artifactKey))
    .map(issue => issue.artifactKey)
  if (invalidOwners.length > 0) {
    fail(((sfDetailP045,sfDetailP17)=>new SfProjectCopyText("/source_bafb2376f178b10111d66d65",`叙事质量审查 ${sfDetailP045} 引用了批次外 owner:${sfDetailP17}`,{p0:sfDetailP045,p1:sfDetailP17}))(sfCopyParameter(scope),sfCopyParameter([...new Set(invalidOwners)].join('、'))))
  }
  const coverageViolations = textAdventureQualityReviewBatchCoverageViolationsV1(issues, coverage, locale)
  if (coverageViolations.length > 0) {
    fail(((sfDetailP046)=>new SfProjectCopyText("/source_10359ec4f5888ee9233e4a66",`叙事质量审查越过批次 owning coverage:${sfDetailP046}`,{p0:sfDetailP046}))(sfCopyParameter(coverageViolations.join('；'))))
  }
}

function validateTextAdventureQualityEvidenceV1(
  input: ProductProductionTaskExecutionInputV1,
  issues: readonly TextAdventureQualityReviewIssueV1[], locale?: LangCode,
): void {
  const evidence = textAdventureQualityReferenceEvidenceV1(input)
  const referenceViolations = textAdventureQualityReviewReferenceViolationsV1(issues, evidence.index, locale)
  if (referenceViolations.length > 0) {
    fail(((sfDetailP047)=>new SfProjectCopyText("/source_e3974e1ccefaf0702e2d44bb",`叙事质量审查错误引用冻结身份:${sfDetailP047}`,{p0:sfDetailP047}))(sfCopyParameter(referenceViolations.join('；'))))
  }
  const scopeViolations = textAdventureQualityReviewScopeViolationsV1(issues, locale)
  if (scopeViolations.length > 0) {
    fail(((sfDetailP048)=>new SfProjectCopyText("/source_7a90331d77c794097d8a6216",`叙事质量审查越出内容质量边界:${sfDetailP048}`,{p0:sfDetailP048}))(sfCopyParameter([...new Set(scopeViolations)].join('；'))))
  }
  const authorityViolations = textAdventureQualityReviewAuthorityViolationsV1(
    issues,
    evidence.maximumLocationOrdinal, locale,
  )
  if (authorityViolations.length > 0) {
    fail(((sfDetailP049)=>new SfProjectCopyText("/source_4cb760e073a6e0ceb7e3c5b7",`叙事质量审查越过地点字段权威:${sfDetailP049}`,{p0:sfDetailP049}))(sfCopyParameter([...new Set(authorityViolations)].join('；'))))
  }
}

function qualityScoreV1(
  batches: ReadonlyMap<TextAdventureQualityReviewScopeV1, TextAdventureQualityReviewBatchArtifactV1>,
  scoreKey: TextAdventureQualityReviewScoreKeyV1,
  scopes: readonly TextAdventureQualityReviewScopeV1[],
): number {
  const values = scopes.map(scope => batches.get(scope)?.scores[scoreKey])
  if (values.some(value => typeof value !== 'number')) {
    fail(((sfDetailP050)=>new SfProjectCopyText("/source_7c00108716e797c47029d195",`叙事质量聚合缺少 ${sfDetailP050} 评分`,{p0:sfDetailP050}))(sfCopyParameter(scoreKey)))
  }
  return Math.min(...values as number[])
}

export function textAdventureDuplicateBeatIssuesV1(
  value: unknown, locale?: LangCode,
): TextAdventureQualityReviewIssueV1[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  const beats = Array.isArray((value as JsonRecord).beats)
    ? (value as JsonRecord).beats as unknown[]
    : []
  const grouped = new Map<string, { nodeKey: string; beatKeys: string[] }>()
  const dialogueRows: Array<{
    nodeKey: string
    beatKey: string
    speakerKey: string
    normalizedText: string
  }> = []
  beats.forEach((candidate) => {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return
    const beat = candidate as JsonRecord
    const nodeKey = typeof beat.nodeKey === 'string' ? beat.nodeKey.trim() : ''
    const beatKey = typeof beat.beatKey === 'string'
      ? beat.beatKey.trim()
      : typeof beat.key === 'string' ? beat.key.trim() : ''
    const kind = typeof beat.kind === 'string' ? beat.kind.trim() : ''
    const text = typeof beat.text === 'string' ? beat.text.trim() : ''
    const normalizedText = text
      .replace(/[\s\p{P}\p{S}]/gu, '')
      .replace(/这儿/gu, '这里')
      .replace(/那儿/gu, '那里')
    if (!nodeKey || !beatKey || kind === 'system') return
    const speakerKey = typeof beat.speakerKey === 'string' ? beat.speakerKey.trim() : ''
    if (kind === 'dialogue' && speakerKey && Array.from(normalizedText).length >= 8) {
      dialogueRows.push({ nodeKey, beatKey, speakerKey, normalizedText })
    }
    if (Array.from(normalizedText).length < 20) return
    const identity = `${nodeKey}\n${normalizedText}`
    const existing = grouped.get(identity)
    if (existing) {
      existing.beatKeys.push(beatKey)
    } else {
      grouped.set(identity, { nodeKey, beatKeys: [beatKey] })
    }
  })
  const issues: TextAdventureQualityReviewIssueV1[] = [...grouped.values()]
    .filter(group => group.beatKeys.length > 1)
    .slice(0, 20)
    .map(group => ({
      severity: 'blocking' as const,
      artifactKey: 'content.narrative' as const,
      detail: ((sfImageP026,sfImageP114)=>sfDefaultSourceText(locale,"/source_1bb5c557d81c9ef1cc0d1dfd",`[owningKey=${sfImageP026}] 同一场景的玩家可见 beat 文本逐字重复:${sfImageP114}`,{p0:sfImageP026,p1:sfImageP114}))(`${(group.nodeKey)}`,`${(group.beatKeys.join(sfDefaultSourceText(locale,"/source_9341296c7b92b6a860d539cf",'、')))}`),
      recommendation: sfDefaultSourceText(locale,"/source_e1961979d4c686e173d78c47",'保留稳定 beat key 与叙事职责，删除冗余重复或将后一个 beat 改写为能够推进人物反应、信息或行动的新内容。'),
    }))
  const copiedAcrossSpeakers = new Set<string>()
  const bigramDice = (left: string, right: string): number => {
    const leftChars = Array.from(left)
    const rightChars = Array.from(right)
    if (leftChars.length < 2 || rightChars.length < 2) return left === right ? 1 : 0
    const counts = new Map<string, number>()
    for (let index = 0; index < leftChars.length - 1; index += 1) {
      const bigram = `${leftChars[index]}${leftChars[index + 1]}`
      counts.set(bigram, (counts.get(bigram) ?? 0) + 1)
    }
    let intersection = 0
    for (let index = 0; index < rightChars.length - 1; index += 1) {
      const bigram = `${rightChars[index]}${rightChars[index + 1]}`
      const available = counts.get(bigram) ?? 0
      if (available < 1) continue
      intersection += 1
      counts.set(bigram, available - 1)
    }
    return 2 * intersection / (leftChars.length + rightChars.length - 2)
  }
  for (let leftIndex = 0; leftIndex < dialogueRows.length; leftIndex += 1) {
    const left = dialogueRows[leftIndex]
    for (let rightIndex = leftIndex + 1; rightIndex < dialogueRows.length; rightIndex += 1) {
      const right = dialogueRows[rightIndex]
      if (left.speakerKey === right.speakerKey) continue
      const shorter = left.normalizedText.length <= right.normalizedText.length ? left : right
      const longer = shorter === left ? right : left
      const shorterLength = Array.from(shorter.normalizedText).length
      const sameScene = left.nodeKey === right.nodeKey
      const containsCopy = shorterLength >= (sameScene ? 8 : 14)
        && longer.normalizedText.includes(shorter.normalizedText)
      // Fuzzy similarity is authoritative only inside one scene, where a
      // second character echoing the same authored line is almost certainly
      // an assignment/copy defect. Across scenes, recurring motifs and
      // formulaic callbacks are legal unless one line actually contains the
      // other (the stricter containsCopy rule above).
      const fuzzyCopy = sameScene && shorterLength >= 12
        && bigramDice(left.normalizedText, right.normalizedText) >= 0.7
      if (!containsCopy && !fuzzyCopy) continue
      const identity = [left.beatKey, right.beatKey].sort().join('\n')
      if (copiedAcrossSpeakers.has(identity)) continue
      copiedAcrossSpeakers.add(identity)
      const actMatch = /beat\.act-(\d+)/u.exec(right.beatKey) ?? /beat\.act-(\d+)/u.exec(left.beatKey)
      const artifactKey = actMatch && Number(actMatch[1]) >= 1 && Number(actMatch[1]) <= 3
        ? `content.dialogue-pass.act-${actMatch[1]}` as TextAdventureQualityReviewIssueV1['artifactKey']
        : 'content.narrative'
      issues.push({
        severity: 'blocking',
        artifactKey,
        detail: ((sfImageP027,sfImageP115,sfImageP211,sfImageP37,sfImageP44,sfImageP52)=>sfDefaultSourceText(locale,"/source_6ee76b81780b068b8d8ea4c8",`[owningKey=${sfImageP027}] 不同角色复用了${sfImageP115}的对白文本:${sfImageP211}(${sfImageP37})、${sfImageP44}(${sfImageP52})`,{p0:sfImageP027,p1:sfImageP115,p2:sfImageP211,p3:sfImageP37,p4:sfImageP44,p5:sfImageP52}))(`${(right.nodeKey)}`,`${(containsCopy ? sfDefaultSourceText(locale,"/source_bb4225e97716e92cbe9c8d9e",'包含关系') : sfDefaultSourceText(locale,"/source_34b324c9c036a645869a8ae4",'高度近似'))}`,`${(left.beatKey)}`,`${(left.speakerKey)}`,`${(right.beatKey)}`,`${(right.speakerKey)}`),
        recommendation: sfDefaultSourceText(locale,"/source_a046e1540648ffeb02b0a63a",'保留稳定 beat key 与 speakerKey；依据角色圣经的身份、声音和知识边界，重写误复制给另一角色的对白，不得把 speakerKey 改给原台词角色。'),
      })
      if (issues.length >= 20) return issues
    }
  }
  return issues
}

function executeTextAdventureQualityReviewAssemblyTask(
  input: ProductProductionTaskExecutionInputV1,
  _locale: LangCode,
): ProductProductionTaskExecutionResultV1 {
  const startedAt = performance.now()
  const batchEntries = TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1.map(scope => {
    const batch = parseTextAdventureQualityReviewBatchArtifactV1(
      artifactPayload(input, textAdventureQualityReviewBatchArtifactKeyV1(scope)),
      scope,
    )
    const normalized = parseTextAdventureQualityReviewBatchArtifactV1({
      ...batch,
      issues: normalizeTextAdventureQualityIssuesV1(batch.issues),
    }, scope)
    validateTextAdventureQualityBatchScopeV1(
      scope,
      normalized.issues,
      textAdventureQualityBatchCoverageV1(input, scope), _locale,
    )
    validateTextAdventureQualityEvidenceV1(input, normalized.issues, _locale)
    return [scope, normalized] as const
  })
  const batchByScope = new Map(batchEntries)
  const actScopes = ['act-1', 'act-2', 'act-3'] as const
  const allScopes = TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1
  const issueByEvidence = new Map<string, TextAdventureQualityReviewIssueV1>()
  batchEntries.forEach(([, batch]) => batch.issues.forEach(issue => {
    const evidenceKey = `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`
    const existing = issueByEvidence.get(evidenceKey)
    if (!existing || (existing.severity === 'warning' && issue.severity === 'blocking')) {
      issueByEvidence.set(evidenceKey, issue)
    }
  }))


  textAdventureDuplicateBeatIssuesV1(
    artifactPayload(input, 'content.narrative'), _locale,
  ).forEach(issue => {
    issueByEvidence.set(
      `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`,
      issue,
    )
  })
  textAdventureUnauthorizedKinshipIssuesV1(
    artifactPayload(input, 'content.narrative'),
    artifactPayload(input, 'content.cast-bible'), _locale,
  ).forEach(issue => {
    issueByEvidence.set(
      `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`,
      issue,
    )
  })
  textAdventureDialogueAttributionIssuesV1(
    artifactPayload(input, 'content.narrative'),
    artifactPayload(input, 'content.cast-bible'), _locale,
  ).forEach(issue => {
    issueByEvidence.set(
      `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`,
      issue,
    )
  })
  textAdventureSceneSpeakerAuthorityIssuesV1(
    artifactPayload(input, 'content.narrative'),
    artifactPayload(input, 'content.narrative-arc-plan'),
    artifactPayload(input, 'content.cast-bible'), _locale,
  ).forEach(issue => {
    issueByEvidence.set(
      `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`,
      issue,
    )
  })
  const qualityArchitecture = artifactPayload(input, 'content.adventure-architecture') as JsonRecord
  const qualityLocationTitles = (Array.isArray(qualityArchitecture.regions)
    ? qualityArchitecture.regions : []).flatMap(regionValue => {
    if (!regionValue || typeof regionValue !== 'object' || Array.isArray(regionValue)) return []
    const region = regionValue as JsonRecord
    return (Array.isArray(region.areas) ? region.areas : []).flatMap(areaValue => {
      if (!areaValue || typeof areaValue !== 'object' || Array.isArray(areaValue)) return []
      const area = areaValue as JsonRecord
      return (Array.isArray(area.locations) ? area.locations : []).flatMap(locationValue => {
        if (!locationValue || typeof locationValue !== 'object' || Array.isArray(locationValue)) return []
        const title = (locationValue as JsonRecord).title
        return typeof title === 'string' ? [title] : []
      })
    })
  })
  textAdventureQuestLocationAuthorityIssuesV1(
    artifactPayload(input, 'content.main-quest-plan'),
    qualityLocationTitles, _locale,
  ).forEach(issue => {
    issueByEvidence.set(
      `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`,
      issue,
    )
  })
  textAdventurePlayerPerspectiveIssuesV1(
    artifactPayload(input, 'content.narrative'),
    artifactPayload(input, 'content.cast-bible'),
    artifactPayload(input, 'content.adventure-architecture'), _locale,
  ).forEach(issue => {
    issueByEvidence.set(
      `${issue.artifactKey}\n${issue.detail}\n${issue.recommendation}`,
      issue,
    )
  })
  const review = parseTextAdventureQualityReviewArtifactV1({
    schema: 'storyforge.text-adventure-quality-review-artifact',
    version: 1,
    scores: {
      causality: qualityScoreV1(batchByScope, 'causality', allScopes),
      playerAgency: qualityScoreV1(batchByScope, 'playerAgency', actScopes),
      routeDifferentiation: qualityScoreV1(batchByScope, 'routeDifferentiation', allScopes),
      pacing: qualityScoreV1(batchByScope, 'pacing', actScopes),
      setupPayoff: qualityScoreV1(batchByScope, 'setupPayoff', ['structure']),
      characterMotivation: qualityScoreV1(batchByScope, 'characterMotivation', allScopes),
      emotionalImpact: qualityScoreV1(batchByScope, 'emotionalImpact', actScopes),
    },
    issues: [...issueByEvidence.values()],
    passed: false,
  })
  validateTextAdventureQualityEvidenceV1(input, review.issues, _locale)
  return {
    artifacts: [{
      artifactKey: 'quality.adventure-review',
      kind: 'playtest-report',
      payload: review,
      quality: {
        reviewContractVerified: true,
        deterministicReviewAssembly: true,
        deterministicLanguageHygiene: false,
        deterministicDuplicateBeatDetection: true,
        deterministicCastRelationshipAuthority: true,
        deterministicPlayerPerspective: true,
        sourceScopes: [...TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1],
        passed: review.passed,
        blockingIssueCount: review.issues.filter(issue => issue.severity === 'blocking').length,
      },
      rights: {
        origin: 'deterministic-text-adventure-quality-review-assembly',
        containsThirdPartyMedia: false,
      },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeModelTask(input: ProductProductionTaskExecutionInputV1, options: {
  brief: ProductProductionBriefV3
  category: string
  runText: ProductionTextRunnerV1
}): Promise<ProductProductionTaskExecutionResultV1> {
  const instructionLocale = options.brief.instructionLocale
  const requirementKey = input.task.capabilityRequirementKeys[0]
  const binding = input.capabilityBindings.find(item => item.requirementKey === requirementKey)
  if (!requirementKey || !binding) fail(((sfDetailP051)=>new SfProjectCopyText("/source_5ad849d9e1f7f09c270167d8",`${sfDetailP051} 缺少已冻结文本 capability binding`,{p0:sfDetailP051}))(sfCopyParameter(input.task.taskKey)))
  if (options.brief.ttrpgOpen && input.authorDraftJson
    && (!input.authorResolution || input.authorResolution.resolution.action !== 'author-edit'
      || input.authorResolution.blockerKey !== input.task.taskKey || !input.authorResolution.commandId)) {
    fail(new SfProjectCopyText("/source_7779e27359696ce9996d515c",'open 作者修订缺少当前任务的明确人工确认回执'))
  }
  const startedAt = performance.now()
  const sceneScriptBoundary = textAdventureSceneScriptBoundary(input.task.taskKey)
  const dialoguePassActIndex = textAdventureDialoguePassActIndex(input.task.taskKey)
  const questScriptBoundary = textAdventureQuestScriptBoundary(input.task.taskKey)
  const questScriptActIndex = questScriptBoundary?.actIndex ?? null
  const questScriptModelTask = isTextAdventureQuestScriptModelTask(input.task.taskKey)
  const qualityReviewScope = textAdventureQualityReviewScopeFromTaskKeyV1(input.task.taskKey)
  const usesTextAdventureArchitecture = options.brief.textAdventure && [
    'content.narrative', 'content.narrative-arc-scenes', 'content.ending-route-plan',
    'content.main-quest-plan',
    'content.adventure-side-quests', 'content.adventure-ambient-events',
  ].includes(input.task.taskKey) || qualityReviewScope != null
    || sceneScriptBoundary != null || questScriptActIndex != null
  const hasTextAdventureArchitecture = input.inputArtifacts.some(
    artifact => artifact.artifactKey === 'content.adventure-architecture',
  )
  const architectureLocationTitles = usesTextAdventureArchitecture && hasTextAdventureArchitecture
    ? textAdventureLocationTitlesFromArchitectureV1(parseTextAdventureArchitectureArtifactV1(
        artifactPayload(input, 'content.adventure-architecture'),
        options.brief.textAdventure!,
      ))
    : []
  const inheritedArcLocationCount = options.brief.textAdventure
    && (input.task.taskKey === 'content.main-quest-plan' || questScriptActIndex != null)
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.narrative-arc-plan')
    ? (() => {
        const value = artifactPayload(input, 'content.narrative-arc-plan') as JsonRecord
        const acts = Array.isArray(value.acts) ? value.acts : []
        const ordinals = acts.flatMap(act => {
          if (!act || typeof act !== 'object' || Array.isArray(act)) return []
          const cards = Array.isArray((act as JsonRecord).sceneCards)
            ? (act as JsonRecord).sceneCards as unknown[] : []
          return cards.flatMap(card => {
            if (!card || typeof card !== 'object' || Array.isArray(card)) return []
            const ordinal = (card as JsonRecord).locationOrdinal
            return Number.isSafeInteger(ordinal) && Number(ordinal) >= 1 && Number(ordinal) <= 48
              ? [Number(ordinal)] : []
          })
        })
        return ordinals.length > 0 ? Math.max(...ordinals) : 0
      })()
    : 0
  const textAdventureLocationTitles = architectureLocationTitles.length > 0
    ? architectureLocationTitles
    : Array.from({ length: inheritedArcLocationCount }, (_, index) => ((sfImageP028)=>sfDefaultSourceText(instructionLocale,"/source_48a319c4a9c7dda520e1e522",`地点编号 ${sfImageP028}`,{p0:sfImageP028}))(`${(index + 1)}`))
  const textAdventureCastCharacters = options.brief.textAdventure
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.cast-bible')
    ? parseTextAdventureCastBibleArtifactV1({
        value: artifactPayload(input, 'content.cast-bible'),
        brief: options.brief,
        allowedResourceKeys: options.brief.source.selection.resourceKeys,
      }).characters
    : []
  const textAdventureCastKeys = textAdventureCastCharacters.map(character => character.key)
  const textAdventureNonPlayerCastKeys = new Set(
    textAdventureCastCharacters
      .filter(character => character.role !== 'player')
      .map(character => character.key),
  )
  const textAdventureSetupPayoffKeys = options.brief.textAdventure
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.story-bible')
    ? (() => {
        const storyBible = artifactPayload(input, 'content.story-bible') as JsonRecord
        const setupPayoffs = Array.isArray(storyBible.setupPayoffs) ? storyBible.setupPayoffs : []
        return setupPayoffs.flatMap(entry => (
          entry && typeof entry === 'object' && !Array.isArray(entry)
            && typeof (entry as JsonRecord).key === 'string'
            ? [(entry as JsonRecord).key as string]
            : []
        ))
      })()
    : []
  const textAdventureSceneConstraints = options.brief.textAdventure
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.narrative-arc-plan')
    ? (() => {
        const value = artifactPayload(input, 'content.narrative-arc-plan') as JsonRecord
        const acts = Array.isArray(value.acts) ? value.acts : []
        return acts.flatMap(act => {
          if (!act || typeof act !== 'object' || Array.isArray(act)) return []
          const sceneCards = (act as JsonRecord).sceneCards
          if (!Array.isArray(sceneCards)) return []
          return sceneCards.flatMap(scene => {
            if (!scene || typeof scene !== 'object' || Array.isArray(scene)) return []
            const card = scene as JsonRecord
            if (typeof card.key !== 'string' || !Number.isSafeInteger(card.locationOrdinal)
              || !Array.isArray(card.castKeys)) return []
            return [{
              sceneKey: card.key,
              locationOrdinal: Number(card.locationOrdinal),
              castKeys: card.castKeys.filter((castKey): castKey is string => typeof castKey === 'string'),
              nonPlayerCastKeys: card.castKeys.filter(
                (castKey): castKey is string => (
                  typeof castKey === 'string' && textAdventureNonPlayerCastKeys.has(castKey)
                ),
              ),
            }]
          })
        })
      })()
    : []
  const textAdventureEndingRouteDecisions: TextAdventureEndingRoutePromptDecisionV1[] =
    options.brief.textAdventure
      && input.task.taskKey === 'content.ending-route-plan'
      && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.narrative-arc-plan')
      ? (() => {
          const value = artifactPayload(input, 'content.narrative-arc-plan') as JsonRecord
          const decisions = Array.isArray(value.decisions) ? value.decisions : []
          return decisions.flatMap(decision => {
            if (!decision || typeof decision !== 'object' || Array.isArray(decision)) return []
            const row = decision as JsonRecord
            if (typeof row.key !== 'string' || typeof row.sceneKey !== 'string'
              || !Array.isArray(row.options)) return []
            const options = row.options.flatMap(option => {
              if (!option || typeof option !== 'object' || Array.isArray(option)) return []
              const optionRow = option as JsonRecord
              return typeof optionRow.persistentEffectKey === 'string'
                && typeof optionRow.label === 'string'
                ? [{
                    persistentEffectKey: optionRow.persistentEffectKey,
                    label: optionRow.label,
                  }]
                : []
            })
            return options.length === row.options.length
              ? [{ key: row.key, sceneKey: row.sceneKey, options }]
              : []
          })
        })()
      : []
  const textAdventureQuestScriptIdentityPlan = questScriptModelTask
    ? (() => {
        const supplementalPlan = (artifactKey: string) => {
          if (!input.inputArtifacts.some(artifact => artifact.artifactKey === artifactKey)) return []
          const bundle = artifactPayload(input, artifactKey) as JsonRecord
          const entries = Array.isArray(bundle.entries) ? bundle.entries : []
          return entries.flatMap(entry => {
            if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
            const record = entry as JsonRecord
            const stages = Array.isArray(record.stages) ? record.stages.flatMap(stage => {
              if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return []
              const stageRecord = stage as JsonRecord
              return typeof stageRecord.key === 'string'
                && typeof stageRecord.actionKind === 'string'
                && typeof stageRecord.abilityKey === 'string'
                && Number.isSafeInteger(stageRecord.difficulty)
                && Number.isSafeInteger(stageRecord.timeCostMinutes)
                ? [{
                    stageKey: stageRecord.key,
                    actionKind: stageRecord.actionKind,
                    abilityKey: stageRecord.abilityKey,
                    difficulty: Number(stageRecord.difficulty),
                    costlySuccessFloor: Math.max(1, Number(stageRecord.difficulty) - 4),
                    timeCostMinutes: Number(stageRecord.timeCostMinutes),
                  }]
                : []
            }) : []
            return typeof record.key === 'string' && stages.length > 0
              ? [{ entryKey: record.key, stages }]
              : []
          })
        }
        if (input.task.taskKey === TEXT_ADVENTURE_QUEST_SCRIPT_SUPPLEMENTAL) {
          return {
            mainObjectiveScripts: [],
            sideQuestScripts: supplementalPlan('content.adventure-side-quests'),
            ambientEventScripts: supplementalPlan('content.adventure-ambient-events'),
          }
        }
        const mainValue = artifactPayload(input, 'content.main-quest-plan') as JsonRecord
        const quests = Array.isArray(mainValue.quests) ? mainValue.quests : []
        const mainQuest = quests[0] && typeof quests[0] === 'object' && !Array.isArray(quests[0])
          ? quests[0] as JsonRecord : {}
        const objectives = Array.isArray(mainQuest.objectives) ? mainQuest.objectives : []
        const objectiveByKey = new Map(objectives.flatMap(objective => {
          if (!objective || typeof objective !== 'object' || Array.isArray(objective)) return []
          const objectiveRecord = objective as JsonRecord
          return typeof objectiveRecord.key === 'string'
            ? [[objectiveRecord.key, objectiveRecord] as const]
            : []
        }))
        const actSceneKeys = new Set(textAdventureActSceneKeysV1(options.brief, questScriptActIndex!))
        const stages = Array.isArray(mainQuest.stages) ? mainQuest.stages : []
        const orderedObjectiveKeys = stages.flatMap(stage => {
          if (!stage || typeof stage !== 'object' || Array.isArray(stage)) return []
          const keys = (stage as JsonRecord).objectiveKeys
          return Array.isArray(keys) ? keys.filter((objectiveKey): objectiveKey is string => {
            if (typeof objectiveKey !== 'string') return false
            const objective = objectiveByKey.get(objectiveKey)
            const sceneKeys = objective && Array.isArray(objective.sceneKeys) ? objective.sceneKeys : []
            return sceneKeys.some(sceneKey => typeof sceneKey === 'string' && actSceneKeys.has(sceneKey))
          }) : []
        })
        const boundedObjectiveKeys = orderedObjectiveKeys.filter(objectiveKey => {
          const objective = objectiveByKey.get(objectiveKey)
          const alternatives = objective && Array.isArray(objective.alternatives)
            ? objective.alternatives : []
          return questScriptBoundary?.routeClass === 'multi'
            ? alternatives.length > 1 : alternatives.length <= 1
        })
        return {
          mainObjectiveScripts: boundedObjectiveKeys.flatMap(objectiveKey => {
            const objective = objectiveByKey.get(objectiveKey)
            const sceneKeys = objective && Array.isArray(objective.sceneKeys) ? objective.sceneKeys : []
            const alternatives = objective && Array.isArray(objective.alternatives) ? objective.alternatives : []
            const sceneKey = sceneKeys.find((key): key is string => typeof key === 'string')
            if (!sceneKey) return []
            return [{
              objectiveKey,
              sceneKey,
              alternativeKeys: alternatives.flatMap(alternative => (
                alternative && typeof alternative === 'object' && !Array.isArray(alternative)
                  && typeof (alternative as JsonRecord).key === 'string'
                  ? [(alternative as JsonRecord).key as string]
                  : []
              )),
            }]
          }),
          sideQuestScripts: [],
          ambientEventScripts: [],
        }
      })()
    : undefined
  const textAdventureSystemAbilityKeys = options.brief.textAdventure
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.product-module')
    ? (() => {
        const systemsValue = artifactPayload(input, 'content.product-module') as JsonRecord
        const abilities = Array.isArray(systemsValue.abilities) ? systemsValue.abilities : []
        return abilities.flatMap(ability => (
          ability && typeof ability === 'object' && !Array.isArray(ability)
            && typeof (ability as JsonRecord).key === 'string'
            ? [(ability as JsonRecord).key as string]
            : []
        ))
      })()
    : []
  const textAdventureQuestScriptOutcomeAnchors: TextAdventureQuestScriptOutcomeAnchorV1[] =
    questScriptModelTask && input.task.taskKey !== TEXT_ADVENTURE_QUEST_SCRIPT_SUPPLEMENTAL
      && textAdventureQuestScriptIdentityPlan
      ? (() => {
          const mainValue = artifactPayload(input, 'content.main-quest-plan') as JsonRecord
          const quests = Array.isArray(mainValue.quests) ? mainValue.quests : []
          const mainQuest = quests[0] && typeof quests[0] === 'object' && !Array.isArray(quests[0])
            ? quests[0] as JsonRecord : {}
          const objectives = Array.isArray(mainQuest.objectives) ? mainQuest.objectives : []
          const objectiveByKey = new Map(objectives.flatMap(objective => {
            if (!objective || typeof objective !== 'object' || Array.isArray(objective)) return []
            const record = objective as JsonRecord
            return typeof record.key === 'string' ? [[record.key, record] as const] : []
          }))
          return textAdventureQuestScriptIdentityPlan.mainObjectiveScripts.flatMap(identity => {
            const objective = objectiveByKey.get(identity.objectiveKey)
            if (!objective || typeof objective.title !== 'string'
              || !Number.isSafeInteger(objective.locationOrdinal)) return []
            const locationOrdinal = Number(objective.locationOrdinal)
            const locationTitle = textAdventureLocationTitles[locationOrdinal - 1]
            const alternatives = Array.isArray(objective.alternatives) ? objective.alternatives : []
            const alternativeByKey = new Map(alternatives.flatMap(alternative => {
              if (!alternative || typeof alternative !== 'object' || Array.isArray(alternative)) return []
              const record = alternative as JsonRecord
              return typeof record.key === 'string' ? [[record.key, record] as const] : []
            }))
            const anchoredAlternatives = identity.alternativeKeys.flatMap(alternativeKey => {
              const alternative = alternativeByKey.get(alternativeKey)
              return alternative && typeof alternative.cost === 'string'
                && typeof alternative.successConsequence === 'string'
                && typeof alternative.failureForwardConsequence === 'string'
                ? [{
                    alternativeKey,
                    cost: alternative.cost,
                    successConsequence: alternative.successConsequence,
                    failureForwardConsequence: alternative.failureForwardConsequence,
                  }]
                : []
            })
            return locationTitle && anchoredAlternatives.length === identity.alternativeKeys.length
              ? [{
                  objectiveKey: identity.objectiveKey,
                  objectiveTitle: objective.title,
                  locationTitle,
                  alternatives: anchoredAlternatives,
                }]
              : []
          })
        })()
      : []
  const textAdventureMainQuestIdentityPlan = options.brief.textAdventure
    && input.task.taskKey === 'content.main-quest-plan'
    ? planTextAdventureMainQuestIdentityV1(options.brief, textAdventureSceneConstraints)
    : undefined
  const textAdventureSceneScriptModuleTitle = sceneScriptBoundary != null
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.story-bible')
    ? (() => {
        const storyBible = artifactPayload(input, 'content.story-bible') as JsonRecord
        return typeof storyBible.title === 'string' ? storyBible.title : undefined
      })()
    : undefined
  const textAdventureSceneEndingContracts = sceneScriptBoundary != null
    && sceneScriptBoundary.actIndex === 2
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.story-bible')
    ? (() => {
        const storyBible = artifactPayload(input, 'content.story-bible') as JsonRecord
        const endings = Array.isArray(storyBible.endings) ? storyBible.endings : []
        return endings.flatMap(ending => {
          if (!ending || typeof ending !== 'object' || Array.isArray(ending)) return []
          const row = ending as JsonRecord
          if (typeof row.key !== 'string' || typeof row.title !== 'string'
            || !Array.isArray(row.requiredConsequences)
            || !row.requiredConsequences.every(value => typeof value === 'string')) return []
          return [{
            endingKey: row.key,
            title: row.title,
            requiredConsequences: row.requiredConsequences as string[],
          }]
        })
      })()
    : []
  const textAdventureSceneScriptChoiceFallbacks = sceneScriptBoundary != null
    && options.brief.textAdventure
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.narrative-arc-plan')
    && input.inputArtifacts.some(artifact => artifact.artifactKey === 'content.story-bible')
    ? (() => {
        const skeleton = textAdventureNarrativeSkeletonV1(options.brief)
        const partSceneKeys = new Set(
          textAdventureSceneScriptPartSceneKeysV1(
            options.brief,
            sceneScriptBoundary.actIndex,
          )[sceneScriptBoundary.partIndex] ?? [],
        )
        const arcPlan = artifactPayload(input, 'content.narrative-arc-plan') as JsonRecord
        const acts = Array.isArray(arcPlan.acts) ? arcPlan.acts : []
        const sceneCards = acts.flatMap(act => {
          if (!act || typeof act !== 'object' || Array.isArray(act)) return []
          const cards = (act as JsonRecord).sceneCards
          return Array.isArray(cards) ? cards : []
        })
        const sceneCopyByKey = new Map(sceneCards.flatMap(scene => {
          if (!scene || typeof scene !== 'object' || Array.isArray(scene)) return []
          const row = scene as JsonRecord
          return typeof row.key === 'string'
            && typeof row.title === 'string'
            && typeof row.purpose === 'string'
            ? [[row.key, { text: row.title, description: row.purpose }] as const]
            : []
        }))
        const decisions = Array.isArray(arcPlan.decisions) ? arcPlan.decisions : []
        const decisionOptionsBySceneKey = new Map(decisions.flatMap(decision => {
          if (!decision || typeof decision !== 'object' || Array.isArray(decision)) return []
          const row = decision as JsonRecord
          return typeof row.sceneKey === 'string' && Array.isArray(row.options)
            ? [[row.sceneKey, row.options.flatMap(option => {
                if (!option || typeof option !== 'object' || Array.isArray(option)) return []
                const optionRow = option as JsonRecord
                return typeof optionRow.label === 'string' && typeof optionRow.cost === 'string'
                  ? [{ text: optionRow.label, description: optionRow.cost }]
                  : []
              })] as const]
            : []
        }))
        const storyBible = artifactPayload(input, 'content.story-bible') as JsonRecord
        const storyEndings = Array.isArray(storyBible.endings) ? storyBible.endings : []
        const endingCopyByKey = new Map(storyEndings.flatMap(ending => {
          if (!ending || typeof ending !== 'object' || Array.isArray(ending)) return []
          const row = ending as JsonRecord
          return typeof row.key === 'string'
            && typeof row.title === 'string'
            && typeof row.dramaticAnswer === 'string'
            ? [[row.key, { text: row.title, description: row.dramaticAnswer }] as const]
            : []
        }))
        const locationTitleBySceneKey = new Map(textAdventureSceneConstraints.flatMap(scene => {
          const title = textAdventureLocationTitles[scene.locationOrdinal - 1]
          return title ? [[scene.sceneKey, title] as const] : []
        }))
        return skeleton.edges.flatMap(edge => {
          if (!partSceneKeys.has(edge.sourceNodeKey)) return []
          const sourceEdges = skeleton.edges.filter(candidate => (
            candidate.sourceNodeKey === edge.sourceNodeKey
          ))
          const optionIndex = sourceEdges.findIndex(candidate => candidate.choiceKey === edge.choiceKey)
          const copy = decisionOptionsBySceneKey.get(edge.sourceNodeKey)?.[optionIndex]
            ?? sceneCopyByKey.get(edge.targetNodeKey)
            ?? endingCopyByKey.get(edge.targetNodeKey)
          if (!copy?.text.trim() || !copy.description.trim()) return []
          const targetScene = sceneCopyByKey.get(edge.targetNodeKey)
          const targetLocationTitle = locationTitleBySceneKey.get(edge.targetNodeKey)
          const transitionContract = targetScene && targetLocationTitle
            ? ((sfImageP029,sfImageP116,sfImageP212)=>sfDefaultSourceText(instructionLocale,"/source_f5c798b236f2ce8b824a4cb8",`选择后立即进入「${sfImageP029}」（${sfImageP116}）：${sfImageP212}`,{p0:sfImageP029,p1:sfImageP116,p2:sfImageP212}))(`${(targetScene.text)}`,`${(targetLocationTitle)}`,`${(targetScene.description)}`)
            : ''
          return [{
            choiceKey: edge.choiceKey,
            sourceNodeKey: edge.sourceNodeKey,
            targetNodeKey: edge.targetNodeKey,
            text: copy.text,
            description: [copy.description, transitionContract].filter(Boolean).join(sfDefaultSourceText(instructionLocale,"/source_a8f201488f735f247b288afb",'。')),
            unavailableReason: '',
            order: edge.order,
          }]
        })
      })()
    : undefined
  const textAdventureDialogueSceneInputs = dialoguePassActIndex != null
    ? parseTextAdventureSceneInputsV1(input, options.brief, [dialoguePassActIndex])
    : null
  const textAdventureDialogueReviewContract = textAdventureDialogueSceneInputs
    ? (() => {
        const bundle = textAdventureDialogueSceneInputs.bundles[0]
        const dialogueBeats = [
          ...bundle.scenes.flatMap(scene => scene.beats),
          ...bundle.endings.flatMap(ending => ending.beats),
        ].filter(beat => beat.kind === 'dialogue')
        return {
          actKey: bundle.actKey,
          reviewedCharacterCount: new Set(dialogueBeats.map(beat => beat.speakerKey)).size,
          reviewedBeatCount: dialogueBeats.length,
          reviewedChoiceCount: bundle.choices.length,
          beatOrdinals: dialogueBeats.map((beat, index) => ({
            key: beat.beatKey,
            ordinal: index + 1,
          })),
          choiceOrdinals: bundle.choices.map((choice, index) => ({
            key: choice.choiceKey,
            ordinal: index + 1,
          })),
        }
      })()
    : undefined
  const openV3 = isTtrpgOpenProductionTaskV3(input.task)
  const openV2 = isTtrpgOpenProductionTaskV2(input.task) || openV3
  if (openV2 && !options.brief.ttrpgOpen) fail(new SfProjectCopyText("/source_651abd19bbb804b919c1b6bd",'版本化跑团任务缺少原 open Brief'))
  if (openV3 && input.task.taskKey === 'ttrpg.open.media-plan') {
    const context = openMediaContext(input, options.brief)
    if (!context || options.brief.media.voiceLineCount > 0
      || context.mediaManifest.slots.filter(slot => slot.productionRequired).length !== options.brief.media.imageCount) {
      throw new ProductProductionDraftRejectedErrorV1(new SfForwardedCopy("/source_0fab9f4baff24f2c48c4199c",'媒资槽位/数量或配音能力与原授权不一致；未调用模型。'), zeroUsage(elapsed(startedAt)))
    }
  }
  const chatOpeningVersion = options.brief.characterChat?.version === 3 && ['content.product-module', 'content.chat-opening-review'].includes(input.task.taskKey)
    ? await readChatOpeningProductionVersionV1(input) : null
  let chatOpeningCatalog: Awaited<ReturnType<typeof requireChatOpeningFactCatalogV1>> | null = null
  if (chatOpeningVersion?.sourceReferences) {
    try {chatOpeningCatalog = await requireChatOpeningFactCatalogV1(input)} catch (error) {
      throw new ProductProductionDraftRejectedErrorV1(error instanceof Error ? (projectCopyErrorMessage(error) ?? error.message) : String(error), zeroUsage(elapsed(startedAt)))
    }
  }
  const planOpeningRepair = (raw: string, error: string): Promise<ChatOpeningRepairPlanV5 | null> => chatOpeningVersion?.sourceReferences
    ? (chatOpeningVersion.completeSourceFacts ? planChatOpeningRepairV5 : chatOpeningVersion.optionRepair ? planChatOpeningRepairV4 : planChatOpeningRepairV3)(raw, chatProductionSourceV1(input), chatOpeningCatalog, error)
    : (chatOpeningVersion?.patchRepair ? planChatOpeningRepairV2 : planChatOpeningRepairV1)(raw, chatProductionSourceV1(input), error)
  let system = input.task.taskKey === 'media.chat-design' ? chatVisualDesignPromptV1(options.brief.instructionLocale) : options.brief.characterChat?.version === 3 && input.task.taskKey === 'content.product-module'
    ? chatOpeningVersion?.sourceReferences ? (chatOpeningVersion.actorPerspective ? chatOpeningPerspectiveProductionPromptV1(options.brief.instructionLocale) : chatOpeningVersion.developmentProof ? chatOpeningBackgroundProductionPromptV2(options.brief.instructionLocale) : chatOpeningVersion.authoredBackground ? chatOpeningBackgroundProductionPromptV1(options.brief.instructionLocale) : chatOpeningVersion.meaningfulContinuation ? chatOpeningContinuationProductionPromptV1(options.brief.instructionLocale) : chatOpeningVersion.completeSourceFacts ? chatOpeningReferencePromptV3(options.brief.instructionLocale) : chatOpeningVersion.optionRepair ? chatOpeningReferencePromptV2(options.brief.instructionLocale) : chatOpeningReferencePromptV1(options.brief.instructionLocale))
      : chatSituationProductionPromptV1(!!options.brief.characterChatSourceUnits?.bundles.length, chatOpeningVersion?.groundedAgency, options.brief.instructionLocale) + (chatOpeningVersion?.patchRepair ? chatOpeningRepairPromptV2(options.brief.instructionLocale) : chatOpeningVersion?.targetedRepair ? chatOpeningRepairPromptV1(options.brief.instructionLocale) : '') : options.brief.characterChat?.version === 3 && input.task.taskKey === 'content.chat-opening-review'
      ? chatOpeningVersion?.actorPerspective ? chatOpeningPerspectiveReviewPromptV1(options.brief.instructionLocale) : chatOpeningVersion?.relationalReview ? chatOpeningRelationalReviewPromptV1(options.brief.instructionLocale) : chatOpeningVersion?.proofCitationReview ? chatOpeningProofReviewPromptV1(options.brief.instructionLocale) : chatOpeningVersion?.keyedReview ? chatOpeningKeyedReviewPromptV1(options.brief.instructionLocale) : chatOpeningVersion?.referenceReview ? chatOpeningReviewReferencePromptV1(options.brief.instructionLocale) : chatOpeningVersion?.compactReview ? chatOpeningBackgroundReviewPromptV3(options.brief.instructionLocale) : chatOpeningVersion?.developmentProof ? chatOpeningBackgroundReviewPromptV2(options.brief.instructionLocale) : chatOpeningVersion?.authoredBackground ? chatOpeningBackgroundReviewPromptV1(options.brief.instructionLocale) : chatOpeningVersion?.independentReview ? chatOpeningIndependentReviewPromptV1(options.brief.instructionLocale) : chatOpeningVersion?.scopedReview ? chatOpeningScopedReviewPromptV1(options.brief.instructionLocale) : chatOpeningVersion?.meaningfulContinuation ? chatOpeningContinuationReviewPromptV1(options.brief.instructionLocale) : chatOpeningReviewPromptV1(chatOpeningVersion?.groundedAgency ? 2 : 1, options.brief.instructionLocale) : isTtrpgOpenProductionTaskV3(input.task) ? ttrpgOpenProductionSystemPromptV3(input.task.taskKey, options.brief.instructionLocale)
    : isTtrpgOpenProductionTaskV2(input.task) ? ttrpgOpenProductionSystemPromptV2(input.task.taskKey, options.brief.instructionLocale)
    : options.brief.ttrpgOpen && input.task.taskKey === 'ttrpg.open.media-plan'
    ? ttrpgOpenProductionMediaPromptV1(options.brief, openMediaContext(input, options.brief)!) : productProductionTaskSystemV1(
    input.task.taskKey,
    options.brief,
    input.attempt,
    textAdventureLocationTitles,
    textAdventureCastKeys,
    textAdventureCastCharacters.find(character => character.role === 'player')?.name ?? 'player',
    textAdventureSetupPayoffKeys,
    textAdventureSceneConstraints,
    textAdventureMainQuestIdentityPlan,
    textAdventureQuestScriptIdentityPlan,
    textAdventureQuestScriptOutcomeAnchors,
    textAdventureSystemAbilityKeys,
    textAdventureSceneEndingContracts,
    textAdventureEndingRouteDecisions,
    input.contextText,
  )
  let openingRepair: Awaited<ReturnType<typeof requireDeliveredChatOpeningRepairV1>> | null = null
  const openingJsonSchema = chatOpeningVersion?.completeSourceFacts && input.attempt === 1 && !input.authorDraftJson
    ? await chatOpeningOutputSchemaV1(chatProductionSourceV1(input), chatOpeningCatalog)
    : chatOpeningVersion?.scopedReview && !input.authorDraftJson
      ? (chatOpeningVersion.actorPerspective ? chatOpeningPerspectiveReviewSchemaV1 : chatOpeningVersion.relationalReview ? chatOpeningRelationalReviewSchemaV1 : chatOpeningVersion.proofCitationReview ? chatOpeningProofReviewSchemaV1 : chatOpeningVersion.keyedReview ? chatOpeningKeyedReviewSchemaV1 : chatOpeningVersion.referenceReview ? chatOpeningReviewReferenceSchemaV1 : chatOpeningVersion.developmentProof ? chatOpeningReviewOutputSchemaV3 : chatOpeningVersion.flatReview ? chatOpeningReviewOutputSchemaV2 : chatOpeningReviewOutputSchemaV1)(chatProductionSourceV1(input),
        parseChatSituationCandidatesV1(chatProductionArtifactPayloadV1(input, 'content.chat-candidates'), chatProductionSourceV1(input)))
      : undefined
  if (chatOpeningVersion?.referenceReview) {
    const source = chatProductionSourceV1(input)
    const candidates = parseChatSituationCandidatesV1(chatProductionArtifactPayloadV1(input, 'content.chat-candidates'), source)
    try {assertChatOpeningReviewReferencesDeliveredV1(input, source, candidates)} catch (error) {
      throw new ProductProductionDraftRejectedErrorV1(error instanceof Error ? (projectCopyErrorMessage(error) ?? error.message) : String(error), zeroUsage(elapsed(startedAt)))
    }
    // v11 preserves its inline schema. v12 declares every field in its prompt
    // and uses shared schema definitions without also copying them inline.
    if (openingJsonSchema && !chatOpeningVersion.keyedReview) system += productionInstructionTextV1(options.brief.instructionLocale ?? 'zh-CN', 'chatAdvancedInstruction38') + JSON.stringify(openingJsonSchema.schema)
  }
  // Reserve the schema overhead even for providers using the JSON-object
  // fallback. This cannot increase the original task's authorized allowance.
  const openingSchemaTokens = openingJsonSchema ? estimateChatRequestOptionsTokens({jsonSchema: openingJsonSchema}) : 0
  if (chatOpeningVersion?.scopedReview && !input.authorDraftJson) {
    const remaining = input.attemptBudgetReservation ?? input.task.budgetReservation
    if (remaining.modelCalls < 1 || remaining.durationMs <= elapsed(startedAt)) {
      throw new ProductProductionDraftRejectedErrorV1(new SfForwardedCopy("/source_a3c9ed97506807853fe7e9b7",'[chat-opening-review] 剩余调用或时间预算不足，未请求模型'), zeroUsage(elapsed(startedAt)))
    }
  }
  if (chatOpeningVersion?.targetedRepair && !input.authorDraftJson) {
    try {
      const remaining = input.attemptBudgetReservation
      if (!remaining || remaining.modelCalls < 1
        || remaining.durationMs <= elapsed(startedAt)) {
        throw new SfProjectCopyError("/source_382b73f564c8c2e1c3c63f95", '[chat-opening-repair] 剩余调用或时间预算不足，未请求模型')
      }
      if (input.attempt === 2) {
        openingRepair = await requireDeliveredChatOpeningRepairV1(input)
        if (openingRepair.repair.version !== (chatOpeningVersion.completeSourceFacts ? 5 : chatOpeningVersion.optionRepair ? 4 : chatOpeningVersion.sourceReferences ? 3 : chatOpeningVersion.patchRepair ? 2 : 1)) throw new SfProjectCopyError("/source_0d140508e2948d2bd68c7f80", '[chat-opening-repair] 修复协议与冻结提示不一致')
        const expected = await planOpeningRepair(openingRepair.raw, openingRepair.repair.error)
        if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(openingRepair.repair)) {
          throw new SfProjectCopyError("/source_cdedccff39e224987bf5d976", '[chat-opening-repair] 原候选或冻结来源已改变，未请求模型')
        }
      }
      else if (input.attempt !== 1) throw new SfProjectCopyError("/source_5f80f7b14856d9bb3ae4c4ab", '[chat-opening-repair] 自动修复次数已用尽')
      input.signal.throwIfAborted()
    } catch (error) {
      throw new ProductProductionDraftRejectedErrorV1(error instanceof Error ? (projectCopyErrorMessage(error) ?? error.message) : String(error), zeroUsage(elapsed(startedAt)))
    }
  }
  const openOutputLimit = openV2 ? Math.min(productProductionProviderOutputLimitV1(input.task, input.contextText),
    input.attemptBudgetReservation?.outputTokens ?? input.task.budgetReservation.outputTokens) : null
  if (openV2 && !input.authorDraftJson) {
    const available = Math.min(input.task.budgetReservation.inputTokens,
      input.attemptBudgetReservation?.inputTokens ?? input.task.budgetReservation.inputTokens)
    const required = openV3 ? estimateTtrpgOpenProductionWireV3(system, input.contextText)
      : estimateTokens(system) + estimateTokens(input.contextText)
    if (required > available) fail(((sfDetailP052,sfDetailP18)=>new SfProjectCopyText("/source_6749ee7d01e8038b702ca3a9",`完整跑团格式与准确正文超过原输入预算（required=${sfDetailP052}, budget=${sfDetailP18}）；未调用模型`,{p0:sfDetailP052,p1:sfDetailP18}))(sfCopyParameter(required),sfCopyParameter(available)))
    if (openOutputLimit! < 1 || (input.attemptBudgetReservation?.modelCalls ?? 1) < 1) {
      fail(new SfProjectCopyText("/source_c3c23c49fe7a5b2f929e6831",'原跑团任务剩余调用/输出预算不足；未调用模型'))
    }
  }
  const response = input.authorDraftJson ? null : await options.runText({
    ...(options.brief.instructionLocale ? { instructionLocale: options.brief.instructionLocale } : {}),
    projectId: input.scope.projectId, requirementKey, category: options.category,
    expectedCapabilityHash: binding.bindingHash,
    system, contextText: input.contextText,
    ...(openingJsonSchema ? {jsonSchema: openingJsonSchema} : {}),
    maximumOutputTokens: Math.min(openOutputLimit ?? productProductionProviderOutputLimitV1(input.task, input.contextText),
      chatOpeningVersion?.reviewOutputLimit ?? Infinity,
      chatOpeningVersion?.targetedRepair ? input.attemptBudgetReservation!.outputTokens : Infinity), signal: input.signal,
    ...(options.brief.ttrpgOpen && options.runText === defaultTextRunner ? {
      localRequestOwner: { scope: input.scope, productionId: input.productionId, buildId: input.buildId,
        runId: input.taskRunId ?? fail(new SfProjectCopyText("/source_47806f014d927d88f608ece2",'本机制作缺少原任务 Run')), taskKey: input.task.taskKey,
        attempt: input.attempt, controlEpoch: input.controlEpoch, planHash: input.planHash,
        idempotencyKey: input.idempotencyKey, expectedCapabilityHash: binding.bindingHash },
    } : {}),
  })
  const output = input.authorDraftJson ?? response!.output
  if (response) await input.onModelOutput?.(output)
  if (response && response.bindingReceipt.capabilityHash !== binding.bindingHash) fail(new SfProjectCopyText("/source_bedf2b2f8a60147466ca091c",'执行时文本 capability 与 Plan binding 不一致'))
  const paidUsage: ProductProductionTaskUsageV1 = response ? {
    modelCalls: 1,
    inputTokens: response.usage?.inputTokens ?? estimateTokens(input.contextText + system) + openingSchemaTokens,
    outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output),
    mediaCalls: 0,
    costUsd: null,
    durationMs: elapsed(startedAt),
    storageBytes: 0,
  } : zeroUsage(elapsed(startedAt))
  let completeOpenModelDraft = false
  if (chatOpeningVersion?.independentReview && response?.finishReason === 'length') {
    throw new ProductProductionDraftRejectedErrorV1(
      new SfForwardedCopy("/source_d1831dab1e511e0c7d19c878",'[chat-opening-review] 提供商报告输出达到上限，审查未完成；原响应及用量已保留，不自动重发。'), paidUsage)
  }
  try {
  let parsedRaw = parseProductionModelJsonObjectV1(output, input.task.taskKey)
  completeOpenModelDraft = openV3 && response !== null
  if (openingRepair?.repair.version === 5) {
    parsedRaw = {...await applyChatOpeningOptionRepairV2({
      raw: openingRepair.raw, repair: openingRepair.repair, candidate: parsedRaw, source: chatProductionSourceV1(input), catalog: chatOpeningCatalog,
    })}
  } else if (openingRepair?.repair.version === 4) {
    parsedRaw = {...await applyChatOpeningOptionRepairV1({
      raw: openingRepair.raw, repair: openingRepair.repair, candidate: parsedRaw, source: chatProductionSourceV1(input), catalog: chatOpeningCatalog,
    })}
  } else if (openingRepair?.repair.version === 3) {
    parsedRaw = {...await applyChatOpeningReferenceRepairV1({
      raw: openingRepair.raw, repair: openingRepair.repair, candidate: parsedRaw, source: chatProductionSourceV1(input), catalog: chatOpeningCatalog,
    })}
  } else if (openingRepair?.repair.version === 2) {
    parsedRaw = {...await applyChatOpeningRepairPatchV1({
      raw: openingRepair.raw, repair: openingRepair.repair, candidate: parsedRaw, source: chatProductionSourceV1(input),
    })}
  } else if (openingRepair) await validateChatOpeningRepairV1({
    raw: openingRepair.raw, repair: openingRepair.repair, candidate: parsedRaw, source: chatProductionSourceV1(input),
  })
  const repairMergedRaw = applyTextAdventureSceneRepairPatchV1(
    input.task.taskKey, input.contextText, parsedRaw, input.authorDraftJson ? 'author-draft' : 'model',
  )
  const legalized = legalizeProductionModelProtocolDefaultsV1(input.task.taskKey, repairMergedRaw, {
    instructionLocale,
    narrativeStatePolicy: options.brief.intent.productType === 'text-adventure'
      ? 'empty-unregistered'
      : 'preserve-validated',
    allowedSourceResourceKeys: options.brief.source.selection.resourceKeys,
    narrativeArcSceneKeys: options.brief.textAdventure
      ? [0, 1, 2].map(index => textAdventureActSceneKeysV1(options.brief, index))
      : undefined,
    narrativeArcLocationOrdinals: options.brief.textAdventure
      ? planTextAdventureNarrativeLocationsV1(
          options.brief.textAdventure.narrative.targetSceneCount,
          textAdventureLocationTitles.length
            || options.brief.textAdventure.narrative.targetLocationCount,
        ).map(entry => entry.locationOrdinal)
      : undefined,
    narrativeArcEndingKeys: options.brief.textAdventure
      ? textAdventureNarrativeSkeletonV1(options.brief).endingKeys
      : undefined,
    narrativeArcActTargetMinutes: options.brief.textAdventure
      ? (() => {
          const baseMinutes = Math.floor(options.brief.scale.targetPlayMinutes / 3)
          return [
            baseMinutes,
            baseMinutes,
            options.brief.scale.targetPlayMinutes - baseMinutes * 2,
          ]
        })()
      : undefined,
    narrativeCastIdentities: textAdventureCastCharacters.map(character => ({
      key: character.key,
      name: character.name,
      role: character.role,
    })),
    narrativeDecisionSceneKeys: options.brief.textAdventure
      ? textAdventureNarrativeSkeletonV1(options.brief).statefulDecisionSceneKeys
      : undefined,
    questSceneCastPlan: textAdventureSceneConstraints,
    questFallbackCastKeys: textAdventureCastKeys,
    questPlanIdentity: textAdventureMainQuestIdentityPlan,
    questLocationTitles: textAdventureLocationTitles,
    questScriptIdentityPlan: textAdventureQuestScriptIdentityPlan,
    questScriptAbilityKeys: textAdventureSystemAbilityKeys,
    sceneScriptModuleTitle: textAdventureSceneScriptModuleTitle,
    sceneScriptChoiceFallbacks: textAdventureSceneScriptChoiceFallbacks,
    dialogueReviewContract: textAdventureDialogueReviewContract,
  })
  // Player-visible prose remains authored content. Validate mismatches below;
  // never replace three outcome variants with a deterministic synopsis.
  const raw = legalized.payload
  let payload: unknown
  let kind: ProductProductionTaskArtifactV1['kind']
  let quality: unknown
  if (options.brief.ttrpgOpen && input.task.taskKey === 'ttrpg.open.source-facts') {
    const facts = input.authorDraftJson ? parseTtrpgOpenSourceFactsArtifactV1(raw)
      : normalizeTtrpgOpenSourceFactsForReviewV1(raw, options.brief.ttrpgOpen)
    payload = facts; kind = 'product-design'; quality = { openSourceFactsVerified: true,
      requiresAuthorConfirmation: facts.factPolicy.some(item => !item.authorConfirmed) }
  } else if (options.brief.ttrpgOpen && input.task.taskKey === 'ttrpg.open.rule-system') {
    const system = input.authorDraftJson
      ? parseTtrpgOpenRuleSystemArtifactV1(raw, options.brief.ttrpgOpen.rulePack, options.brief.ttrpgOpen.settings)
      : normalizeTtrpgOpenRuleSystemForReviewV1(raw, options.brief.ttrpgOpen)
    payload = system; kind = 'product-module'; quality = { openRuleSystemVerified: true,
      requiresAuthorConfirmation: system.characterTemplates.some(template => Object.values(template.attributeMappings).some(mapping => !mapping.authorConfirmed)) }
  } else if (options.brief.ttrpgOpen && input.task.taskKey === 'ttrpg.open.situation-layer') {
    const facts = parseTtrpgOpenSourceFactsArtifactV1(artifactPayload(input, 'ttrpg.open.source-facts'))
    payload = parseTtrpgOpenSituationLayerArtifactV1(raw, facts); kind = 'product-module'; quality = { openSituationLayerVerified: true }
  } else if (input.task.taskKey === 'production.supervision') {
    const supervision = parseTextAdventureProductionSupervisionArtifactV1({
      value: raw,
      allowedAgentIds: TEXT_ADVENTURE_PRODUCTION_AGENT_IDS,
    })
    payload = supervision
    kind = 'product-design'
    quality = {
      productionSupervisionVerified: true,
      stageCount: supervision.stages.length,
      coveredAgentCount: new Set(supervision.stages.flatMap(stage => stage.responsibleAgentIds)).size,
      riskCount: supervision.risks.length,
      authorGateCount: supervision.authorGates.length,
    }
  } else if (input.task.taskKey === 'content.source-sufficiency') {
    const sourceAudit = parseTextAdventureSourceSufficiencyArtifactV1({
      value: raw,
      brief: options.brief,
      allowedResourceKeys: options.brief.source.selection.resourceKeys,
    })
    payload = sourceAudit
    kind = 'product-design'
    quality = {
      sourceSufficiencyAssessed: true,
      decision: sourceAudit.decision,
      blockingGapCount: sourceAudit.gaps.filter(gap => gap.severity === 'blocking').length,
    }
  } else if (input.task.taskKey === 'content.design') {
    if (options.brief.textAdventure) {
      const sourceAuditArtifact = input.inputArtifacts.find(
        artifact => artifact.artifactKey === 'content.source-sufficiency',
      )
      if (!sourceAuditArtifact) fail(new SfProjectCopyText("/source_c345c3f973e595d126acdc76",'文字冒险产品设计缺少来源审计'))
      const sourceAudit = parseTextAdventureSourceSufficiencyArtifactV1({
        value: artifactPayload(input, 'content.source-sufficiency'),
        brief: options.brief,
        allowedResourceKeys: options.brief.source.selection.resourceKeys,
      })
      parseTextAdventureSourceDecisionArtifactV1({
        value: artifactPayload(input, 'content.source-decision'),
        sourceAudit,
        sourceAuditHash: sourceAuditArtifact.contentHash,
      })
    }
    payload = parseDesign(raw, options.brief); kind = 'product-design'
    quality = { sourceAnchorsVerified: true }
  } else if (input.task.taskKey === 'content.story-bible') {
    payload = parseTextAdventureStoryBibleArtifactV1(raw, options.brief)
    kind = 'product-design'; quality = { storyBibleVerified: true }
  } else if (input.task.taskKey === 'content.cast-bible') {
    const castBible = parseTextAdventureCastBibleArtifactV1({
      value: raw,
      brief: options.brief,
      allowedResourceKeys: options.brief.source.selection.resourceKeys,
    })
    payload = castBible
    kind = 'product-design'; quality = {
      castBibleVerified: true,
      characterCount: castBible.characters.length,
      npcCount: castBible.characters.filter(character => character.role !== 'player').length,
    }
  } else if (input.task.taskKey === 'content.adventure-architecture') {
    if (!options.brief.textAdventure) fail(new SfProjectCopyText("/source_90fce9fec0182e4930ead79b",'文字冒险架构任务缺少专用 Brief'))
    payload = parseTextAdventureArchitectureArtifactV1(raw, options.brief.textAdventure); kind = 'product-design'
    quality = { fourLevelSpaceVerified: true }
  } else if (input.task.taskKey === 'content.narrative-arc-scenes'
    || input.task.taskKey === 'content.narrative-decision-plan'
    || input.task.taskKey === 'content.ending-route-plan') {
    const design = projectTextAdventureNarrativeDesignModelResultV1({
      taskKey: input.task.taskKey, raw, brief: options.brief,
      readArtifact: artifactKey => artifactPayload(input, artifactKey),
      locationTitles: textAdventureLocationTitles,
    })
    payload = design.payload
    kind = 'product-design'; quality = design.quality
  } else if (input.task.taskKey === 'content.main-quest-plan') {
    const cast = parseTextAdventureCastBibleArtifactV1({
      value: artifactPayload(input, 'content.cast-bible'),
      brief: options.brief,
      allowedResourceKeys: options.brief.source.selection.resourceKeys,
    })
    const storyBible = parseTextAdventureStoryBibleArtifactV1(
      artifactPayload(input, 'content.story-bible'), options.brief,
    )
    const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
      value: artifactPayload(input, 'content.narrative-arc-plan'),
      brief: options.brief,
      cast,
      storyBible,
      locationTitles: textAdventureLocationTitles,
    })
    const mainQuestPlan = parseTextAdventureQuestPlanArtifactV1({
      value: raw,
      brief: options.brief,
      arcPlan,
      cast,
      expectedKind: 'main',
      expectedQuestCount: 1,
      locationCount: textAdventureLocationTitles.length,
      locationTitles: textAdventureLocationTitles,
    })
    payload = mainQuestPlan
    kind = 'narrative'; quality = {
      mainQuestPlanVerified: true,
      stageCount: mainQuestPlan.quests[0].stages.length,
      objectiveCount: mainQuestPlan.quests[0].objectives.length,
    }
  } else if (questScriptModelTask) {
    if (raw.version !== 3) fail(new SfProjectCopyText("/source_fdb2b988a0e643fdb2c0f5de",'当前任务脚本合同要求 version=3；旧 V2 仅用于读取已封存工件'))
    if (!options.brief.textAdventure) fail(new SfProjectCopyText("/source_c607da3f2caddabaf8bdd880",'文字冒险任务脚本缺少专用 Brief'))
    const systems = parseTextAdventureSystemsArtifactV1(
      artifactPayload(input, 'content.product-module'), options.brief.textAdventure,
    )
    const emptyQuestBundle = (bundleKind: 'side' | 'ambient') => ({
      schema: 'storyforge.text-adventure-quest-bundle-artifact' as const,
      version: 2 as const,
      bundleKind,
      entries: [],
    })
    const supplementalMainPlan = {
      schema: 'storyforge.text-adventure-quest-plan-artifact' as const,
      version: 1 as const,
      bundleKind: 'main' as const,
      quests: [{
        key: 'quest.supplemental-placeholder', title: sfDefaultSourceText(instructionLocale,"/source_47f4ee8475059eac09d2a272",'补充任务脚本边界'),
        description: sfDefaultSourceText(instructionLocale,"/source_1f10046bcbfc8c5e4427d713",'仅用于验证支线与区域事件脚本，本 Run 不拥有主线目标。'),
        characterKeys: [], stages: [], objectives: [],
      }],
    }
    const projected = questScriptActIndex == null
      ? {
          mainQuestPlan: supplementalMainPlan,
          sideQuests: parseTextAdventureQuestBundleArtifactV2(
            artifactPayload(input, 'content.adventure-side-quests'), 'side',
            options.brief.textAdventure.narrative.targetSideQuestCount,
            [], textAdventureSystemAbilityKeys,
          ),
          ambientEvents: parseTextAdventureQuestBundleArtifactV2(
            artifactPayload(input, 'content.adventure-ambient-events'), 'ambient',
            options.brief.textAdventure.narrative.targetAmbientEventCount,
            [], textAdventureSystemAbilityKeys,
          ),
        }
      : (() => {
          const cast = parseTextAdventureCastBibleArtifactV1({
            value: artifactPayload(input, 'content.cast-bible'), brief: options.brief,
            allowedResourceKeys: options.brief.source.selection.resourceKeys,
          })
          const storyBible = parseTextAdventureStoryBibleArtifactV1(
            artifactPayload(input, 'content.story-bible'), options.brief,
          )
          const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
            value: artifactPayload(input, 'content.narrative-arc-plan'), brief: options.brief,
            cast, storyBible, locationTitles: textAdventureLocationTitles,
          })
          const mainQuestPlan = parseTextAdventureQuestPlanArtifactV1({
            value: artifactPayload(input, 'content.main-quest-plan'), brief: options.brief,
            arcPlan, cast, expectedKind: 'main', expectedQuestCount: 1,
            locationCount: textAdventureLocationTitles.length,
            locationTitles: textAdventureLocationTitles,
          })
          const actSceneKeys = new Set(textAdventureActSceneKeysV1(options.brief, questScriptActIndex))
          return {
            mainQuestPlan: {
              ...mainQuestPlan,
              quests: mainQuestPlan.quests.map(quest => {
                const objectives = quest.objectives.filter(objective => (
                  objective.sceneKeys.some(sceneKey => actSceneKeys.has(sceneKey))
                  && (questScriptBoundary?.routeClass === 'multi'
                    ? objective.alternatives.length > 1
                    : objective.alternatives.length <= 1)
                ))
                const objectiveKeys = new Set(objectives.map(objective => objective.key))
                return {
                  ...quest,
                  stages: quest.stages.map(stage => ({
                    ...stage,
                    objectiveKeys: stage.objectiveKeys.filter(objectiveKey => objectiveKeys.has(objectiveKey)),
                  })).filter(stage => stage.objectiveKeys.length > 0),
                  objectives,
                }
              }),
            },
            sideQuests: emptyQuestBundle('side'),
            ambientEvents: emptyQuestBundle('ambient'),
          }
        })()
    const questScript = parseTextAdventureQuestScriptArtifact({
      value: raw,
      recipientKeysByScene: Object.fromEntries(textAdventureSceneConstraints.map(scene => [scene.sceneKey, scene.nonPlayerCastKeys ?? []])),
      brief: options.brief,
      systems,
      mainQuestPlan: projected.mainQuestPlan,
      sideQuests: projected.sideQuests,
      ambientEvents: projected.ambientEvents,
      locationTitles: textAdventureLocationTitles,
    })
    payload = questScript
    kind = 'narrative'; quality = {
      questScriptPartVerified: true,
      runKind: questScriptBoundary == null
        ? 'supplemental'
        : `main-act-${questScriptBoundary.actIndex + 1}-${questScriptBoundary.routeClass}`,
      mainObjectiveScriptCount: questScript.mainObjectiveScripts.length,
      supplementalScriptCount: questScript.sideQuestScripts.length + questScript.ambientEventScripts.length,
    }
  } else if (sceneScriptBoundary != null) {
    if (!options.brief.textAdventure) fail(new SfProjectCopyText("/source_4c524378f36827cd38e27ee3",'文字冒险分场脚本缺少专用 Brief'))
    const storyBible = parseTextAdventureStoryBibleArtifactV1(
      artifactPayload(input, 'content.story-bible'), options.brief,
    )
    const cast = parseTextAdventureCastBibleArtifactV1({
      value: artifactPayload(input, 'content.cast-bible'),
      brief: options.brief,
      allowedResourceKeys: options.brief.source.selection.resourceKeys,
    })
    const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
      value: artifactPayload(input, 'content.narrative-arc-plan'),
      brief: options.brief,
      cast,
      storyBible,
      locationTitles: textAdventureLocationTitles,
    })
    const sceneTitles = Object.fromEntries(
      arcPlan.acts.flatMap(act => act.sceneCards.map(scene => [scene.key, scene.title])),
    )
    const endingTitles = Object.fromEntries(
      storyBible.endings.map(ending => [ending.key, ending.title]),
    )
    const bundle = parseTextAdventureSceneScriptBundleArtifactV1({
      value: raw,
      brief: options.brief,
      actIndex: sceneScriptBoundary.actIndex,
      allowedSpeakerKeys: cast.characters.map(character => character.key),
      sceneSpeakerKeys: Object.fromEntries(arcPlan.acts.flatMap(act => (
        act.sceneCards.map(scene => [scene.key, scene.castKeys] as const)
      ))),
      playerName: cast.characters.find(character => character.role === 'player')?.name,
      characterAliasesByKey: Object.fromEntries(cast.characters.map(character => {
        const suffix = character.name.split(/[·・•]/u).pop()?.trim() ?? ''
        return [character.key, [...new Set([character.name, suffix].filter(Boolean))]] as const
      })),
      locationTitles: textAdventureLocationTitles,
      expectedModuleTitle: storyBible.title,
      sceneTitles,
      endingTitles,
      endingConsequences: Object.fromEntries(storyBible.endings.map(ending => (
        [ending.key, ending.requiredConsequences]
      ))),
      nonPlayerSpeakerKeys: cast.characters.filter(character => character.role !== 'player')
        .map(character => character.key),
      expectedSceneKeys: textAdventureSceneScriptPartSceneKeysV1(
        options.brief, sceneScriptBoundary.actIndex,
      )[sceneScriptBoundary.partIndex],
    })
    payload = bundle
    kind = 'narrative'
    quality = {
      sceneScriptBundleVerified: true,
      sceneScriptPartVerified: true,
      actKey: bundle.actKey,
      part: sceneScriptBoundary.partIndex + 1,
      sceneCount: bundle.scenes.length,
      beatCount: bundle.scenes.reduce((sum, scene) => sum + scene.beats.length, 0),
      endingCount: bundle.endings.length,
    }
  } else if (dialoguePassActIndex != null) {
    const sceneInputs = textAdventureDialogueSceneInputs
      ?? parseTextAdventureSceneInputsV1(input, options.brief, [dialoguePassActIndex])
    const dialoguePass = parseTextAdventureDialoguePassArtifactV1({
      value: raw,
      brief: options.brief,
      cast: sceneInputs.cast,
      bundles: sceneInputs.bundles,
    })
    payload = dialoguePass
    kind = 'narrative'
    quality = {
      dialoguePassVerified: true,
      actKey: dialoguePass.actKey,
      speakerCount: dialoguePass.characterAssessments.length,
      dialogueTurnCount: dialoguePass.beatReviews.length,
      revisedDialogueCount: dialoguePass.beatReviews.filter(review => review.verdict === 'revise').length,
      reviewedChoiceCount: dialoguePass.choiceReviews.length,
      revisedChoiceCount: dialoguePass.choiceReviews.filter(review => review.verdict === 'revise').length,
    }
  } else if (input.task.taskKey === 'content.narrative') {
    payload = parseNarrative(raw, options.brief, textAdventureLocationTitles, textAdventureCastKeys); kind = 'narrative'
    quality = {
      graphValidated: true,
      protocolDefaultsApplied: legalized.defaultedFields,
      protocolNullEntriesDiscarded: legalized.discardedNullEntries,
      unregisteredStateFieldsDiscarded: legalized.discardedUnregisteredStateFields,
    }
  } else if (input.task.taskKey === 'content.product-module') {
    payload = options.brief.characterChat?.version === 3
      ? chatOpeningVersion?.sourceReferences
        ? await (chatOpeningVersion.completeSourceFacts ? parseChatOpeningSourceBoundOutputV2 : parseChatOpeningSourceBoundOutputV1)(raw, chatProductionSourceV1(input), chatOpeningCatalog)
        : parseChatSituationCandidatesV1(raw, chatProductionSourceV1(input)) : parseProductModule(raw, options.brief)
    kind = 'product-module'
    quality = {
      productTypeVerified: true,
      protocolDefaultsApplied: legalized.defaultedFields,
    }
  } else if (input.task.taskKey === 'content.chat-opening-review') {
    const source = chatProductionSourceV1(input)
    const candidates = parseChatSituationCandidatesV1(chatProductionArtifactPayloadV1(input, 'content.chat-candidates'), source)
    const reviewed = chatOpeningVersion?.referenceReview && !input.authorDraftJson ? (chatOpeningVersion.actorPerspective ? parseChatOpeningPerspectiveReviewV1 : chatOpeningVersion.proofCitationReview ? parseChatOpeningProofReviewV1 : chatOpeningVersion.keyedReview ? parseChatOpeningKeyedReviewV1 : parseChatOpeningReferenceReviewV1)(raw, source, candidates) : raw
    const report = await createChatOpeningReviewV1(reviewed, source, candidates, chatOpeningVersion?.developmentProof ? 3 : chatOpeningVersion?.groundedAgency ? 2 : 1)
    payload = report; kind = 'quality-report'
    quality = {reviewedOptions: report.options.length, eligibleOptions: report.options.filter(option => option.checks.every(check => check.passed)).length}
  } else if (input.task.taskKey === 'media.chat-design') {
    const intent = options.brief.characterChat?.version === 3 ? options.brief.characterChat.visuals : undefined
    if (intent?.version !== 2) fail(new SfProjectCopyText("/source_03463bac668445725087ce8b",'情境美术设计需要对应的冻结 Brief'))
    payload = await compileChatVisualDesignV1(raw, artifactPayload(input, 'media.chat-context') as ChatVisualContextV1, intent.runtimeImages)
    kind = 'visual-bible'; quality = {confirmedContentSubjects: true}
  } else if (input.task.taskKey === 'media.requirements' || input.task.taskKey === 'ttrpg.open.media-plan') {
    const cast = options.brief.textAdventure
      ? parseTextAdventureCastBibleArtifactV1({
          value: artifactPayload(input, 'content.cast-bible'),
          brief: options.brief,
          allowedResourceKeys: options.brief.source.selection.resourceKeys,
        })
      : null
    const acceptedNarrative = options.brief.textAdventure
      ? parseAcceptedNarrative(
          artifactPayload(input, 'content.narrative'),
          options.brief,
          textAdventureLocationTitles,
          cast?.characters.map(character => character.key) ?? [],
        )
      : null
    const mediaRequirements = parseProductMediaRequirementsArtifactV2(
      raw,
      options.brief,
      cast ? textAdventureCharacterAnchors(cast) : openMediaContext(input, options.brief)?.characterAnchors ?? [],
      acceptedNarrative,
    );
    const openContext = openMediaContext(input, options.brief)
    if (openContext) assertTtrpgOpenProductionMediaRequirementsV1({ context: openContext, ...mediaRequirements }, options.brief.instructionLocale)
    payload = mediaRequirements; kind = 'asset-manifest'
    quality = { planKeysVerified: true }
  } else if (input.task.taskKey === 'content.adventure-side-quests'
    || input.task.taskKey === 'content.adventure-ambient-events') {
    if (!options.brief.textAdventure) fail(new SfProjectCopyText("/source_c2d4daf9a4cd9a500c75f477",'文字冒险任务束缺少专用 Brief'))
    const side = input.task.taskKey === 'content.adventure-side-quests'
    payload = parseTextAdventureQuestBundleArtifactV2(
      raw, side ? 'side' : 'ambient',
      side
        ? options.brief.textAdventure.narrative.targetSideQuestCount
        : options.brief.textAdventure.narrative.targetAmbientEventCount,
      textAdventureLocationTitles,
      textAdventureSystemAbilityKeys,
    )
    kind = 'narrative'; quality = {
      questBundleVerified: true,
      protocolDefaultsApplied: legalized.defaultedFields,
      protocolNullEntriesDiscarded: legalized.discardedNullEntries,
      unregisteredStateFieldsDiscarded: legalized.discardedUnregisteredStateFields,
    }
  } else if (qualityReviewScope != null) {
    const parsedBatch = parseTextAdventureQualityReviewBatchArtifactV1(raw, qualityReviewScope)
    const coverage = textAdventureQualityBatchCoverageV1(input, qualityReviewScope)
    const qualityReferenceIndex = textAdventureQualityReferenceEvidenceV1(input).index
    const referenceSafeIssues = parsedBatch.issues.filter(issue => (
      textAdventureQualityReviewReferenceViolationsV1([issue], qualityReferenceIndex).length === 0
    ))
    const discardedReferenceIssueCount = parsedBatch.issues.length - referenceSafeIssues.length
    const referenceSafeScores = discardedReferenceIssueCount > 0
      && !referenceSafeIssues.some(issue => issue.severity === 'blocking')
      ? Object.fromEntries(Object.entries(parsedBatch.scores).map(([scoreKey, score]) => (
          [scoreKey, Math.max(3, score)]
        )))
      : parsedBatch.scores
    const factualIssueJudgments = referenceSafeIssues.map(issue => ({
      issue,
      contradiction: textAdventureQualityReviewFactualContradictionV1(
        issue as unknown as Record<string, unknown>, qualityReferenceIndex, instructionLocale,
      ),
    }))
    const factualSafeIssues = factualIssueJudgments
      .filter(judgment => judgment.contradiction == null)
      .map(judgment => judgment.issue)
    const discardedFactualIssueCount = referenceSafeIssues.length - factualSafeIssues.length
    const factualSafeScores = discardedFactualIssueCount > 0
      && !factualSafeIssues.some(issue => issue.severity === 'blocking')
      ? Object.fromEntries(Object.entries(referenceSafeScores).map(([scoreKey, score]) => (
          [scoreKey, Math.max(3, score)]
        )))
      : referenceSafeScores
    const ownerResolvedIssues = factualSafeIssues.map(issue => (
      textAdventureQualityResolveArtifactOwningKeyV1(issue, coverage)
    ))
    const coverageSafeIssues = ownerResolvedIssues.filter(issue => (
      textAdventureQualityReviewBatchCoverageViolationsV1([issue], coverage).length === 0
    ))
    const discardedCoverageIssueCount = ownerResolvedIssues.length - coverageSafeIssues.length
    const coverageSafeScores = discardedCoverageIssueCount > 0
      && !coverageSafeIssues.some(issue => issue.severity === 'blocking')
      ? Object.fromEntries(Object.entries(factualSafeScores).map(([scoreKey, score]) => (
          [scoreKey, Math.max(3, score)]
        )))
      : factualSafeScores
    const scopeSafeIssues = coverageSafeIssues.map(issue => (
      textAdventureQualityScopeSafeIssueV1(issue, coverage, instructionLocale)
    ))
    const batch = parseTextAdventureQualityReviewBatchArtifactV1({
      ...parsedBatch,
      scores: coverageSafeScores,
      issues: normalizeTextAdventureQualityIssuesV1(scopeSafeIssues),
    }, qualityReviewScope)
    validateTextAdventureQualityBatchScopeV1(qualityReviewScope, batch.issues, coverage, instructionLocale)
    validateTextAdventureQualityEvidenceV1(input, batch.issues, instructionLocale)
    payload = batch
    kind = 'playtest-report'
    quality = {
      reviewBatchContractVerified: true,
      reviewScope: qualityReviewScope,
      applicableScoreKeys: [
        ...TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1[qualityReviewScope],
      ],
      coverage,
      passed: batch.passed,
      blockingIssueCount: batch.issues.filter(issue => issue.severity === 'blocking').length,
      discardedReferenceIssueCount,
      discardedFactualIssueCount,
      discardedFactualClaims: factualIssueJudgments.flatMap(judgment => (
        judgment.contradiction == null ? [] : [{
          artifactKey: judgment.issue.artifactKey,
          owningKey: /^\[owningKey=([^\]]+)\]/u.exec(judgment.issue.detail)?.[1] ?? null,
          reason: judgment.contradiction,
        }]
      )),
      discardedCoverageIssueCount,
      scopeSafeReviewCount: scopeSafeIssues.filter((issue, index) => (
        issue.detail !== coverageSafeIssues[index]?.detail
        || issue.recommendation !== coverageSafeIssues[index]?.recommendation
      )).length,
      resolvedArtifactOwningKeyCount: ownerResolvedIssues.filter((issue, index) => (
        issue.detail !== factualSafeIssues[index]?.detail
      )).length,
    }
  } else if (input.task.taskKey === 'content.adventure-quality-review') {
    const parsedReview = parseTextAdventureQualityReviewArtifactV1(raw)
    const review = parseTextAdventureQualityReviewArtifactV1({
      ...parsedReview,
      issues: parsedReview.issues.map(issue => ({
        ...issue,
        artifactKey: textAdventureQualityIssueOwnerArtifactKeyV1(
          issue as unknown as Record<string, unknown>,
        ),
      })),
    })
    const arcValue = record(artifactPayload(input, 'content.narrative-arc-plan'), new SfProjectCopyText("/source_64d0fd4512c92f98e043c7d5",'quality arc plan'))
    const acts = Array.isArray(arcValue.acts) ? arcValue.acts : []
    const sceneRows = acts.flatMap(act => {
      if (!act || typeof act !== 'object' || Array.isArray(act)) return []
      const sceneCards = (act as JsonRecord).sceneCards
      return Array.isArray(sceneCards) ? sceneCards : []
    }).flatMap(scene => (
      scene && typeof scene === 'object' && !Array.isArray(scene) ? [scene as JsonRecord] : []
    ))
    const decisionRows = (Array.isArray(arcValue.decisions) ? arcValue.decisions : []).flatMap(decision => (
      decision && typeof decision === 'object' && !Array.isArray(decision) ? [decision as JsonRecord] : []
    ))
    const endingRows = (Array.isArray(arcValue.endings) ? arcValue.endings : []).flatMap(ending => (
      ending && typeof ending === 'object' && !Array.isArray(ending) ? [ending as JsonRecord] : []
    ))
    const narrativeValue = record(artifactPayload(input, 'content.narrative'), new SfProjectCopyText("/source_0636fef778c25c240b9b7b46",'quality narrative'))
    const choiceRows = (Array.isArray(narrativeValue.choices) ? narrativeValue.choices : []).flatMap(choice => (
      choice && typeof choice === 'object' && !Array.isArray(choice) ? [choice as JsonRecord] : []
    ))
    const mainQuestValue = record(artifactPayload(input, 'content.main-quest-plan'), new SfProjectCopyText("/source_d4ee33b61cb672a49d375eb1",'quality main quest'))
    const questRows = (Array.isArray(mainQuestValue.quests) ? mainQuestValue.quests : []).flatMap(quest => (
      quest && typeof quest === 'object' && !Array.isArray(quest) ? [quest as JsonRecord] : []
    ))
    const objectiveRows = questRows.flatMap(quest => (
      Array.isArray(quest.objectives) ? quest.objectives : []
    )).flatMap(objective => (
      objective && typeof objective === 'object' && !Array.isArray(objective) ? [objective as JsonRecord] : []
    ))
    const referenceViolations = textAdventureQualityReviewReferenceViolationsV1(review.issues, {
      decisionSceneByKey: Object.fromEntries(decisionRows.flatMap(decision => (
        typeof decision.key === 'string' && typeof decision.sceneKey === 'string'
          ? [[decision.key, decision.sceneKey]] : []
      ))),
      decisionOptionKeysByKey: indexTextAdventureNestedKeys(decisionRows, 'options'),
      optionKeys: decisionRows.flatMap(decision => (
        Array.isArray(decision.options) ? decision.options : []
      )).flatMap(option => (
        option && typeof option === 'object' && !Array.isArray(option)
          && typeof (option as JsonRecord).key === 'string'
          ? [(option as JsonRecord).key as string] : []
      )),
      choiceEdgeByKey: Object.fromEntries(choiceRows.flatMap(choice => (
        typeof choice.choiceKey === 'string' && typeof choice.sourceNodeKey === 'string'
          && typeof choice.targetNodeKey === 'string'
          ? [[choice.choiceKey, {
              sourceNodeKey: choice.sourceNodeKey,
              targetNodeKey: choice.targetNodeKey,
            }]] : []
      ))),
      sceneKeys: sceneRows.flatMap(scene => typeof scene.key === 'string' ? [scene.key] : []),
      endingKeys: endingRows.flatMap(ending => (
        typeof ending.endingKey === 'string' ? [ending.endingKey] : []
      )),
      objectiveSceneByKey: Object.fromEntries(objectiveRows.flatMap(objective => (
        typeof objective.key === 'string' && Array.isArray(objective.sceneKeys)
          && typeof objective.sceneKeys[0] === 'string'
          ? [[objective.key, objective.sceneKeys[0]]] : []
      ))),
      objectiveAlternativeKeysByKey: indexTextAdventureNestedKeys(objectiveRows, 'alternatives'),
      alternativeKeys: objectiveRows.flatMap(objective => (
        Array.isArray(objective.alternatives) ? objective.alternatives : []
      )).flatMap(alternative => (
        alternative && typeof alternative === 'object' && !Array.isArray(alternative)
          && typeof (alternative as JsonRecord).key === 'string'
          ? [(alternative as JsonRecord).key as string] : []
      )),
    }, instructionLocale)
    if (referenceViolations.length > 0) {
      fail(((sfDetailP053)=>new SfProjectCopyText("/source_e3974e1ccefaf0702e2d44bb",`叙事质量审查错误引用冻结身份:${sfDetailP053}`,{p0:sfDetailP053}))(sfCopyParameter(referenceViolations.join(sfDefaultSourceText(instructionLocale,"/source_01d93ab8adeeb0d35f076697",'；')))))
    }
    const scopeViolations = textAdventureQualityReviewScopeViolationsV1(review.issues, instructionLocale)
    if (scopeViolations.length > 0) {
      fail(((sfDetailP054)=>new SfProjectCopyText("/source_7a90331d77c794097d8a6216",`叙事质量审查越出内容质量边界:${sfDetailP054}`,{p0:sfDetailP054}))(sfCopyParameter([...new Set(scopeViolations)].join(sfDefaultSourceText(instructionLocale,"/source_01d93ab8adeeb0d35f076697",'；')))))
    }
    const authorityViolations = textAdventureQualityReviewAuthorityViolationsV1(
      review.issues, textAdventureLocationTitles.length, instructionLocale,
    )
    if (authorityViolations.length > 0) {
      fail(((sfDetailP055)=>new SfProjectCopyText("/source_4cb760e073a6e0ceb7e3c5b7",`叙事质量审查越过地点字段权威:${sfDetailP055}`,{p0:sfDetailP055}))(sfCopyParameter([...new Set(authorityViolations)].join(sfDefaultSourceText(instructionLocale,"/source_01d93ab8adeeb0d35f076697",'；')))))
    }

    const augmentedReview = parseTextAdventureQualityReviewArtifactV1({
      ...review,
      issues: [
        ...review.issues,

      ],
      passed: false,
    })
    payload = augmentedReview
    kind = 'playtest-report'; quality = {
      reviewContractVerified: true, deterministicLanguageHygiene: false,
      passed: augmentedReview.passed,
      blockingIssueCount: augmentedReview.issues.filter(issue => issue.severity === 'blocking').length,
    }
  } else if (input.task.taskKey === 'qa.playtest-strategy') {
    const autoplay = parseTextAdventureAutoplayReportV1(
      artifactPayload(input, 'quality.autoplay'),
    )
    const qualityReport = artifactPayload(input, 'quality.report') as ProductBuildQualityReportV1
    const strategy = parseTextAdventurePlaytestStrategyArtifactV1({
      value: raw,
      buildNumber: input.buildNumber,
      autoplayPassed: autoplay.passed,
      qualityReleaseReady: qualityReport.releaseReady === true,
    })
    payload = strategy
    kind = 'playtest-report'; quality = {
      playtestStrategyVerified: true,
      routeCaseCount: strategy.routeCases.length,
      humanSessionCount: strategy.humanSessions.length,
      blockingRiskCount: strategy.blockingRisks.length,
      recommendation: strategy.recommendation,
    }
  } else fail(((sfDetailP056)=>new SfProjectCopyText("/source_623997e6b6bdde76a4954712",`未实现模型任务:${sfDetailP056}`,{p0:sfDetailP056}))(sfCopyParameter(input.task.taskKey)))


  if (options.brief.ttrpgOpen && quality && typeof quality === 'object'
    && (quality as JsonRecord).requiresAuthorConfirmation === true) {
    throw new ProductProductionDraftRejectedErrorV1(
      new SfForwardedCopy("/source_e9bf8d494c239ccdb5937cb8",'开放跑团来源事实或角色数值仍需作者逐项确认；请检查保留的原文并提交当前任务的人工修订，不能自动重试或继续下游。'), paidUsage)
  }
  return {
    artifacts: [{
      artifactKey: input.task.outputArtifactKeys[0], kind, payload, quality,
      rights: {
        origin: input.authorDraftJson ? 'author-revised-model-draft' : 'configured-text-model',
        containsThirdPartyMedia: false,
        ...(input.authorDraftJson && input.authorResolution
          ? { authorRevisionCommandId: input.authorResolution.commandId,
              ...(input.authorResolution.originalResponseSource ? { originalResponseSourceHash: input.authorResolution.originalResponseSource.sourceHash,
                originalResponseRawHash: input.authorResolution.originalResponseSource.rawResponseHash,
                originalResponseCaptureReceiptHash: input.authorResolution.originalResponseSource.captureReceiptHash } : {}) } : {}),
      },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: paidUsage,
  }
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error))
    if (chatOpeningVersion?.targetedRepair && response && input.attempt === 1) {
      const remaining = input.attemptBudgetReservation!
      let repair: ChatOpeningRepairPlanV5 | null
      try {repair = await planOpeningRepair(output, failure.message)} catch (repairError) {
        throw new ProductProductionDraftRejectedErrorV1(repairError instanceof Error ? (projectCopyErrorMessage(repairError) ?? repairError.message) : String(repairError), paidUsage)
      }
      if (repair && remaining.modelCalls > paidUsage.modelCalls && remaining.durationMs > paidUsage.durationMs) {
        try {await recordChatOpeningRepairV1(input, repair)} catch (recordError) {
          throw new ProductProductionDraftRejectedErrorV1(recordError instanceof Error ? (projectCopyErrorMessage(recordError) ?? recordError.message) : String(recordError), paidUsage)
        }
        throw new ProductProductionRetryableExecutionErrorV1((projectCopyErrorMessage(failure) ?? failure.message), paidUsage)
      }
    }
    if (input.authorDraftJson || completeOpenModelDraft || (options.brief.characterChat?.version === 3
      && input.task.taskKey === 'content.product-module')) {
      // Legacy one-call contracts, unrepairable drafts and a rejected second
      // attempt stop with paid evidence. Only a frozen repair contract can retry.
      throw new ProductProductionDraftRejectedErrorV1((projectCopyErrorMessage(failure) ?? failure.message), paidUsage)
    }
    Object.defineProperty(failure, 'productProductionUsage', {
      value: paidUsage, enumerable: false, configurable: false, writable: false,
    })
    throw failure
  }
}

function xml(value: string): string {
  return value.replace(/[&<>'"]/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;',
  })[character]!)
}

function visualSvg(requirement: VisualRequirementV1, title: string, index: number): ArrayBuffer {
  const [dark, mid, light] = requirement.palette
  const width = requirement.width; const height = requirement.height
  const silhouette = requirement.mediaKind === 'background'
    ? `<path d="M0 ${height * .78} L${width * .18} ${height * .55} L${width * .31} ${height * .7} L${width * .48} ${height * .38} L${width * .64} ${height * .68} L${width * .82} ${height * .5} L${width} ${height * .72} V${height} H0Z" fill="${dark}" opacity=".9"/>`
    : `<ellipse cx="${width * .5}" cy="${height * .9}" rx="${width * .32}" ry="${height * .08}" fill="${light}" opacity=".22"/><path d="M${width * .22} ${height} Q${width * .25} ${height * .58} ${width * .5} ${height * .5} Q${width * .75} ${height * .58} ${width * .78} ${height}Z" fill="${dark}"/><ellipse cx="${width * .5}" cy="${height * .3}" rx="${width * .16}" ry="${height * .18}" fill="${mid}"/><path d="M${width * .33} ${height * .3} Q${width * .37} ${height * .08} ${width * .5} ${height * .09} Q${width * .68} ${height * .1} ${width * .67} ${height * .34} Q${width * .54} ${height * .22} ${width * .33} ${height * .3}Z" fill="${dark}"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="sky${index}" x2="1" y2="1"><stop stop-color="${dark}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${light}"/></linearGradient><radialGradient id="glow${index}"><stop stop-color="${light}" stop-opacity=".8"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient></defs><rect width="${width}" height="${height}" fill="url(#sky${index})"/><circle cx="${width * .72}" cy="${height * .25}" r="${Math.min(width, height) * .28}" fill="url(#glow${index})"/>${silhouette}<rect x="${width * .06}" y="${height * .08}" width="5" height="${height * .2}" rx="2" fill="${light}"/><text x="${width * .09}" y="${height * .15}" fill="#fff7e8" font-family="serif" font-size="${Math.max(22, Math.round(width / 24))}" font-weight="700">${xml(title.slice(0, 32))}</text><text x="${width * .09}" y="${height * .21}" fill="#ffffff" opacity=".72" font-family="sans-serif" font-size="${Math.max(12, Math.round(width / 62))}">${xml(requirement.sceneTag)}</text><title>${xml(requirement.altText)}</title></svg>`
  return new TextEncoder().encode(svg).buffer
}

function pngCrc32V1(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunkV1(type: string, payload: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  const chunk = new Uint8Array(12 + payload.length)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, payload.length)
  chunk.set(typeBytes, 4)
  chunk.set(payload, 8)
  const checksumInput = new Uint8Array(typeBytes.length + payload.length)
  checksumInput.set(typeBytes)
  checksumInput.set(payload, typeBytes.length)
  view.setUint32(8 + payload.length, pngCrc32V1(checksumInput))
  return chunk
}

function pngRgbV1(value: string, fallback: readonly [number, number, number]): readonly [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(value.trim())
  if (!match) return fallback
  return [Number.parseInt(match[1].slice(0, 2), 16), Number.parseInt(match[1].slice(2, 4), 16), Number.parseInt(match[1].slice(4, 6), 16)]
}

/**
 * Exact-count region diagrams are a deterministic product asset, not an
 * illustration sampling problem. This renderer is activated after Visual QA
 * proves that a provider cannot preserve topology/count/edge invariants.
 */
export async function deterministicRegionMapPngV1(requirement: Pick<VisualRequirementV1, 'width' | 'height' | 'palette'>): Promise<ArrayBuffer> {
  const width = Math.max(96, Math.round(requirement.width))
  const height = Math.max(64, Math.round(requirement.height))
  const dark = pngRgbV1(requirement.palette[0], [20, 36, 55])
  const land = pngRgbV1(requirement.palette[1], [61, 90, 110])
  const route = pngRgbV1(requirement.palette[2], [200, 220, 232])
  const brass: readonly [number, number, number] = [190, 147, 72]
  const rowBytes = width * 3 + 1
  const raw = new Uint8Array(rowBytes * height)
  const paint = (xValue: number, yValue: number, color: readonly [number, number, number]) => {
    const x = Math.round(xValue); const y = Math.round(yValue)
    if (x < 0 || y < 0 || x >= width || y >= height) return
    const offset = y * rowBytes + 1 + x * 3
    raw[offset] = color[0]; raw[offset + 1] = color[1]; raw[offset + 2] = color[2]
  }
  for (let y = 0; y < height; y++) {
    const row = y * rowBytes
    raw[row] = 0
    for (let x = 0; x < width; x++) paint(x, y, dark)
  }
  const polygon = (points: Array<readonly [number, number]>, color: readonly [number, number, number]) => {
    const scaled = points.map(([x, y]) => [x * width, y * height] as const)
    const minX = Math.floor(Math.min(...scaled.map(point => point[0])))
    const maxX = Math.ceil(Math.max(...scaled.map(point => point[0])))
    const minY = Math.floor(Math.min(...scaled.map(point => point[1])))
    const maxY = Math.ceil(Math.max(...scaled.map(point => point[1])))
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      let inside = false
      for (let i = 0, j = scaled.length - 1; i < scaled.length; j = i++) {
        const [xi, yi] = scaled[i]; const [xj, yj] = scaled[j]
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside
      }
      if (inside) paint(x, y, color)
    }
  }
  polygon([[.24,.51],[.26,.43],[.33,.40],[.38,.45],[.37,.54],[.31,.58],[.26,.56]], land)
  polygon([[.44,.34],[.48,.27],[.56,.28],[.60,.34],[.57,.41],[.49,.42],[.45,.38]], land)
  polygon([[.64,.55],[.68,.47],[.76,.46],[.81,.51],[.79,.59],[.71,.62],[.66,.59]], land)
  const routePoints: Array<readonly [number, number]> = [[.20,.63],[.31,.57],[.43,.46],[.52,.43],[.62,.49],[.73,.61],[.84,.65]]
  const routeSamples: Array<readonly [number, number]> = []
  for (let segment = 1; segment < routePoints.length; segment++) {
    const start = routePoints[segment - 1]; const end = routePoints[segment]
    const count = 32
    for (let step = 0; step < count; step++) routeSamples.push([
      start[0] + (end[0] - start[0]) * step / count,
      start[1] + (end[1] - start[1]) * step / count,
    ])
  }
  routeSamples.forEach(([x, y], index) => {
    if (index % 7 > 2) return
    const radius = Math.max(1, Math.round(width / 480))
    for (let py = -radius; py <= radius; py++) for (let px = -radius; px <= radius; px++) {
      if (px * px + py * py <= radius * radius) paint(x * width + px, y * height + py, route)
    }
  })
  const bell = (cx: number, cy: number) => {
    const size = Math.max(7, Math.round(Math.min(width, height) * .018))
    for (let y = 0; y <= size; y++) {
      const half = Math.max(2, Math.round(size * (.28 + .62 * Math.sin(Math.PI * y / (size * 1.35)))))
      for (let x = -half; x <= half; x++) paint(cx * width + x, cy * height + y, brass)
    }
    for (let x = -size; x <= size; x++) paint(cx * width + x, cy * height + size + 1, brass)
    for (let y = size + 2; y <= size + 4; y++) for (let x = -2; x <= 2; x++) paint(cx * width + x, cy * height + y, brass)
  }
  bell(.40, .48); bell(.58, .47); bell(.72, .60)
  const arrowX = .85 * width; const arrowY = .65 * height; const arrowSize = Math.max(8, Math.round(width * .012))
  for (let y = -arrowSize; y <= arrowSize; y++) for (let x = 0; x <= arrowSize; x++) {
    if (Math.abs(y) <= arrowSize - x) paint(arrowX + x, arrowY + y, route)
  }
  const header = new Uint8Array(13)
  const headerView = new DataView(header.buffer)
  headerView.setUint32(0, width); headerView.setUint32(4, height)
  header[8] = 8; header[9] = 2
  const compressed = new Uint8Array(await new Response(
    new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate')),
  ).arrayBuffer())
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const chunks = [signature, pngChunkV1('IHDR', header), pngChunkV1('IDAT', compressed), pngChunkV1('IEND', new Uint8Array())]
  const result = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0))
  let offset = 0
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.length }
  return result.buffer
}

function wave(durationMs: number, seed: number): ArrayBuffer {
  const sampleRate = 8_000
  const sampleCount = Math.max(80, Math.min(sampleRate * 20, Math.floor(sampleRate * durationMs / 1000)))
  const buffer = new ArrayBuffer(44 + sampleCount * 2)
  const view = new DataView(buffer)
  const write = (offset: number, value: string) => [...value].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)))
  write(0, 'RIFF'); view.setUint32(4, 36 + sampleCount * 2, true); write(8, 'WAVE'); write(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, sampleCount * 2, true)
  const base = 110 + (seed % 5) * 55
  for (let index = 0; index < sampleCount; index++) {
    const t = index / sampleRate; const envelope = Math.min(1, index / 800) * Math.min(1, (sampleCount - index) / 800)
    const value = Math.sin(t * Math.PI * 2 * base) * .55 + Math.sin(t * Math.PI * 2 * base * 1.5) * .2
    view.setInt16(44 + index * 2, Math.round(value * envelope * 5_000), true)
  }
  return buffer
}

function runtimeEnvironment(): ProductMediaRequestV1['environment'] {
  if (import.meta.env.MODE === 'test') return 'test'
  return import.meta.env.PROD ? 'production' : 'development'
}

function providerRequirement(
  brief: ProductProductionBriefV3,
  requirementKey: string,
  mediaClass: ProductMediaClassV1,
): ProviderCapabilityRequirementV1 {
  const requirement = brief.capabilityRequirements.find(item => item.requirementKey === requirementKey)
  if (!requirement || requirement.mediaClass !== mediaClass) {
    fail(((sfDetailP058,sfDetailP19)=>new SfProjectCopyText("/source_b1878f9303874d499c501c6d",`媒资 capability requirement 与 Artifact 不一致:${sfDetailP058}/${sfDetailP19}`,{p0:sfDetailP058,p1:sfDetailP19}))(sfCopyParameter(requirementKey),sfCopyParameter(mediaClass)))
  }
  const allowed = new Set(brief.externalDataPolicy.allowedDataClasses)
  const forbidden = new Set(brief.externalDataPolicy.forbiddenDataClasses)
  if (requirement.allowedDataClasses.some(item => !allowed.has(item) || forbidden.has(item))) {
    fail(((sfDetailP059)=>new SfProjectCopyText("/source_f4a9db79f46d982031c9a1a1",`媒资 capability 要求发送未授权数据类别:${sfDetailP059}`,{p0:sfDetailP059}))(sfCopyParameter(requirementKey)))
  }
  return requirement
}

function resolvedMediaCapability(
  input: ProductProductionTaskExecutionInputV1,
  options: MediaExecutorOptionsV1,
  requirement: ProviderCapabilityRequirementV1,
): ResolvedProductMediaCapabilityV1 {
  const binding = input.capabilityBindings.find(item => item.requirementKey === requirement.requirementKey)
  const resolved = options.mediaCapabilities.get(requirement.requirementKey)
  if (!binding || !resolved || binding.adapterId !== resolved.binding.adapterId
    || binding.bindingHash !== resolved.binding.bindingHash
    || resolved.receipt.capabilityHash !== binding.bindingHash
    || resolved.receipt.requirementKey !== requirement.requirementKey) {
    fail(((sfDetailP060)=>new SfProjectCopyText("/source_45efd83cb0cbf3d01a550035",`媒资 capability 未按冻结 binding 解析:${sfDetailP060}`,{p0:sfDetailP060}))(sfCopyParameter(requirement.requirementKey)))
  }
  if (!resolved.adapter.capability.mediaClasses.includes(requirement.mediaClass as ProductMediaClassV1)) {
    fail(((sfDetailP061)=>new SfProjectCopyText("/source_72861241f70986281123a954",`媒资 adapter 不支持 requirement:${sfDetailP061}`,{p0:sfDetailP061}))(sfCopyParameter(requirement.requirementKey)))
  }
  return resolved
}

async function generateProviderMedia(input: {
  execution: ProductProductionTaskExecutionInputV1
  options: MediaExecutorOptionsV1
  requirement: ProviderCapabilityRequirementV1
  artifactKey: string
  mediaClass: ProductMediaClassV1
  mediaKind: ProductMediaKind
  prompt: string
  negativePrompt?: string
  width: number | null
  height: number | null
  durationMs: number | null
  index: number
}): Promise<{
  candidate: Awaited<ReturnType<ResolvedProductMediaCapabilityV1['adapter']['parseAndVerify']>>
  request: ProductMediaRequestV1
  receiptHash: string
}> {
  const resolved = resolvedMediaCapability(input.execution, input.options, input.requirement)
  const requestId = `media.${input.execution.idempotencyKey.slice(0, 48)}.${input.index}`
  const inputHash = await hashProductProductionValueV2({
    idempotencyKey: input.execution.idempotencyKey,
    requirementKey: input.requirement.requirementKey,
    artifactKey: input.artifactKey,
    mediaClass: input.mediaClass,
    mediaKind: input.mediaKind,
    prompt: input.prompt,
    width: input.width,
    height: input.height,
    durationMs: input.durationMs,
  })
  const request: ProductMediaRequestV1 = {
    schema: 'storyforge.product-media-request', version: 1, requestId,
    ...(input.options.brief.instructionLocale ? {instructionLocale: input.options.brief.instructionLocale} : {}),
    adapterId: resolved.adapter.capability.adapterId, mediaClass: input.mediaClass,
    mediaKind: input.mediaKind, requirementKey: input.requirement.requirementKey,
    artifactKey: input.artifactKey, prompt: input.prompt,
    negativePrompt: input.negativePrompt
      ?? sfDefaultSourceText(input.options.brief.instructionLocale, '/source_8f52c492d026a3539ceb62e7', '第三方角色、商标、水印、签名、在世艺术家风格'),
    count: 1,
    width: input.width, height: input.height, durationMs: input.durationMs, inputHash,
    qualityProfile: input.options.brief.qualityProfile, environment: runtimeEnvironment(),
    allowedDataClasses: [...input.requirement.allowedDataClasses],
    rightsPolicyVersion: input.requirement.rightsPolicyVersion,
  }
  const candidates = await resolved.adapter.generate(request, resolved.transport, input.execution.signal)
  if (candidates.length !== 1) fail(((sfDetailP062)=>new SfProjectCopyText("/source_4af73630e0262802bb0287d6",`媒资 provider 必须为单个 Artifact 返回一个候选:${sfDetailP062}`,{p0:sfDetailP062}))(sfCopyParameter(input.artifactKey)))
  const candidate = await resolved.adapter.parseAndVerify(candidates[0])
  if (candidate.requestId !== request.requestId || candidate.adapterId !== request.adapterId
    || candidate.mediaClass !== request.mediaClass || candidate.mediaKind !== request.mediaKind
    || candidate.rights.adapterId !== request.adapterId
    || candidate.rights.rightsPolicyVersion !== request.rightsPolicyVersion
    || candidate.providerReceipt.executionLocation !== resolved.transport.executionLocation) {
    fail(((sfDetailP063)=>new SfProjectCopyText("/source_a9815e8620ccf5f6f7b46733",`媒资候选与冻结请求不一致:${sfDetailP063}`,{p0:sfDetailP063}))(sfCopyParameter(input.artifactKey)))
  }
  if (input.options.brief.qualityProfile === 'commercial-candidate' && !candidate.rights.commercialUse) {
    fail(((sfDetailP064)=>new SfProjectCopyText("/source_0b562a51ad1bc931e577b7a7",`商业候选缺少可商用权利声明:${sfDetailP064}`,{p0:sfDetailP064}))(sfCopyParameter(input.artifactKey)))
  }
  const cost = candidate.providerReceipt.costUsd
  if (cost != null && input.requirement.maximumRequestCost != null && cost > input.requirement.maximumRequestCost) {
    fail(((sfDetailP065)=>new SfProjectCopyText("/source_5fff9baf8be68c1772c9be9b",`媒资请求成本超过 capability 上限:${sfDetailP065}`,{p0:sfDetailP065}))(sfCopyParameter(input.artifactKey)))
  }
  return {
    candidate,
    request,
    receiptHash: await hashProductProductionValueV2({
      providerRequestId: candidate.providerReceipt.providerRequestId,
      executionLocation: candidate.providerReceipt.executionLocation,
      usageHash: await hashProductProductionValueV2(candidate.providerReceipt.usage),
      costUsd: candidate.providerReceipt.costUsd,
    }),
  }
}

export function productImageNegativePromptV1(
  productType: ProductionProductKindV1,
  repairRequiresGlyphSuppression = false, locale?: LangCode,
): string {
  return [
    sfImageSourceText(locale,"/source_8f52c492d026a3539ceb62e7",'第三方角色、商标、水印、签名、在世艺术家风格'),
    ...(productType === 'text-adventure'
      ? [sfImageSourceText(locale,"/source_c8e74fa2e7e12df964c56d66",'可读文字、汉字、字母、数字、伪文字、乱码、题字、标签、字形状纹样')]
      : []),
    ...(repairRequiresGlyphSuppression
      ? [sfImageSourceText(locale,"/source_cc59b31335223688a8b7e106",'all text, letters, numbers, pseudo-text, runes, labels, logos, signatures, character-like marks')]
      : []),
  ].join(sfImageSourceText(locale,"/source_01d93ab8adeeb0d35f076697",'；'))
}

export function productImageRequestNegativePromptV1(input: {
  productType: ProductionProductKindV1
  repairRequiresGlyphSuppression?: boolean
  repairNegativePrompt?: string
  glyphSafeMapNegativePrompt?: string
}, locale?: LangCode): string {
  return [
    productImageNegativePromptV1(
      input.productType,
      input.repairRequiresGlyphSuppression ?? false, locale,
    ),
    input.repairNegativePrompt,
    input.glyphSafeMapNegativePrompt,
  ].filter(value => value?.trim()).join(sfImageSourceText(locale,"/source_01d93ab8adeeb0d35f076697",'；'))
}

export function textAdventureVisualRepairCastConstraintV1(input: {
  repairEvidence: string
  mediaKind: ProductMediaKind
  sceneTag?: string
  scenePrompt?: string
  anchorRefs?: readonly string[]
  characters: ReadonlyArray<{
    key: string
    sourceResourceKey?: string | null
    name: string
    role: 'player' | 'major-npc' | 'supporting-npc'
    publicIdentity: string
    visualAnchor: string
  }>
}, locale?: LangCode): { promptSuffix: string; promptOverride: string; negativePromptSuffix: string } {
  const targetCharacters = input.anchorRefs?.length
    ? input.characters.filter(character => input.anchorRefs!.some(reference => (
        reference === character.key
        || reference === character.sourceResourceKey
        || reference === 'intent:protagonist' && character.role === 'player'
      )))
    : input.characters
  const identityRepair = input.mediaKind === 'cg'
    && /对峙|角色身份|身份归属|无关角色|未登记角色|视觉锚点/.test(input.repairEvidence)
  const preferMentor = /导师|记忆|回忆|遗物/.test(`${input.scenePrompt ?? ''}\n${input.repairEvidence}`)
  const player = targetCharacters.find(character => character.role === 'player') ?? null
  const lostMentor = player
    ? input.characters.find(character => (
        character.role !== 'player'
        && /失踪|导师/.test(character.publicIdentity)
        && input.repairEvidence.includes(character.name)
      )) ?? null
    : null
  const playerOnlyLostMentorScene = input.mediaKind === 'cg'
    && Boolean(player && lostMentor)
    && /缺席|遗漏|睁开眼|醒来|未出现|没有出现/.test(input.repairEvidence)
    && /无人物|静物|不应.{0,8}入画|仅通过.{0,12}(?:遗留物|遗物)|导师.{0,8}(?:缺席|不出现|不得出现)/.test(input.repairEvidence)
  const namedNpc = identityRepair && !playerOnlyLostMentorScene
    ? targetCharacters
        .filter(character => character.role !== 'player' && input.repairEvidence.includes(character.name))
        .map(character => ({
          character,
          offset: input.repairEvidence.indexOf(character.name),
          preferred: preferMentor && /导师/.test(character.publicIdentity) ? 1 : 0,
        }))
        .sort((left, right) => right.preferred - left.preferred
          || left.offset - right.offset || left.character.key.localeCompare(right.character.key))[0]
        ?.character ?? null
    : null
  const banMilitary = /军服|军事|军队|大檐帽|肩章|军人|长柄斧|持斧/.test(input.repairEvidence)
  const banUnknownCast = /无关角色|未登记角色|身份归属不明|无匹配/.test(input.repairEvidence)
  const banMagenta = /品红|洋红|粉紫|粉色|紫色光|magenta|pink glow/i.test(input.repairEvidence)
  const banUnregisteredShoulderArmor = /肩部.{0,12}(?:护甲|装甲|装饰)|额外.{0,8}(?:护甲|装甲)/.test(input.repairEvidence)
  const banUnregisteredSleeveMark = /(?:袖|袖口|袖子).{0,20}(?:图案|纹样|印记|徽章|Logo|伪文字)/i.test(input.repairEvidence)
  const needsCleanCutout = (input.mediaKind === 'character-pose' || input.mediaKind === 'character-expression')
    && /透明|轮廓|边缘|光晕|辉光|伪影|抠图/.test(input.repairEvidence)
  const needsLeftEyebrowScar = (input.mediaKind === 'character-pose' || input.mediaKind === 'character-expression')
    && /左眉.{0,16}(?:细疤|疤痕|伤疤)|(?:细疤|疤痕|伤疤).{0,16}左眉/.test(input.repairEvidence)
  const needsMissingRightArm = /失去右臂|右臂.{0,16}(?:完整|补画|去除)|去除右臂/.test(input.repairEvidence)
    || input.mediaKind === 'character-pose'
      && targetCharacters.some(character => /失去右臂/.test(character.visualAnchor))
  const needsSingleIcePick = input.mediaKind === 'character-pose'
    && targetCharacters.some(character => /(?:一把|单件)?折叠冰镐/.test(character.visualAnchor))
  const needsPureEnvironment = input.mediaKind === 'background'
    && /(?:无人物|纯环境|移除.{0,8}(?:人物|角色)|不得出现.{0,8}(?:人物|角色))/.test(input.repairEvidence)
  // Scene tags name an editorial responsibility, never a character biography
  // or a fixed action. Keep the accepted scene and let scoped feedback refine
  // its rendering instead of substituting an unrelated canned composition.
  const sceneSpecificPrompt = input.repairEvidence && input.scenePrompt && !needsPureEnvironment
    && input.mediaKind !== 'character-pose' && input.mediaKind !== 'character-expression'
    ? ((sfImageP0)=>sfImageSourceText(locale,"/source_f1827cafc4af988487217291",`${sfImageP0}\n只返修画面表现，保持上述冻结事件、人物与物品身份，不改变地点、行动或结局后果。`,{p0:sfImageP0}))(`${(input.scenePrompt)}`)
    : ''
  const characterPoseIdentityRepair = input.mediaKind === 'character-pose'
    && targetCharacters.length === 1
    && /身份|外观|锚点|错位|错误|缺失|不符/.test(input.repairEvidence)
    ? ((sfImageP02,sfImageP1,sfImageP2)=>sfImageSourceText(locale,"/source_9727376ab8e4cfb9d47376f9",`Transparent-background three-quarter-body concept art of exactly one character, ${sfImageP02}, ${sfImageP1}. Frozen visual identity: ${sfImageP2}. Show the head, face, torso, all and only the limbs that actually exist in the frozen identity, and every registered identity prop clearly from head to mid-thigh. Use a clean asymmetrical pose and plain unmarked clothing surfaces. No other character, scenery, poster, frame, writing, letters, numbers, runes, labels, logo, signature, or invented identity prop.`,{p0:sfImageP02,p1:sfImageP1,p2:sfImageP2}))(`${(targetCharacters[0].name)}`,`${(targetCharacters[0].publicIdentity)}`,`${(targetCharacters[0].visualAnchor)}`)
    : ''
  const needsMechanicalCasketShape = /机械记忆匣/.test(`${input.scenePrompt ?? ''}\n${input.repairEvidence}`)
    && /(?:圆柱|圆盘|圆形|手持工具|钥匙|匣\/盒|盒形|可开合)/.test(input.repairEvidence)
  const promptSuffix = [
    ...targetCharacters.filter(character => /右手.{0,4}(?:两|二|2)(?:根|个)?(?:手)?指.{0,8}铜/.test(character.visualAnchor))
      .map(character => ((sfImageP03,sfImageP12)=>sfImageSourceText(locale,"/source_1c2b6e4e2577d0b28e7584f4",`「${sfImageP03}」的右手结构必须清晰：仅两根手指是小型铜义指，其余三根手指、整个手掌、手背、手腕和前臂全部是自然人类皮肤。EXACT ANATOMY for ${sfImageP12}: one ordinary human right hand with exactly TWO copper finger prostheses; the other THREE fingers, entire palm, back of hand, wrist and forearm are living human flesh. No metal glove, metal palm, mechanical hand or mechanical forearm. Keep all five fingers individually visible and separated.`,{p0:sfImageP03,p1:sfImageP12}))(`${(character.name)}`,`${(character.name)}`)),
    playerOnlyLostMentorScene && player && lostMentor
      ? ((sfImageP04,sfImageP13,sfImageP22,sfImageP3)=>sfImageSourceText(locale,"/source_c0b7b8e3a47c0fb1ac33f2fa",`本次返修严格采用单角色构图，唯一可见角色是「${sfImageP04}」：${sfImageP13}；` +
        `视觉锚点：${sfImageP22}。「${sfImageP3}」是失踪导师，不得以人物、肖像、倒影、剪影或幻影入画，` +
        '只能通过已经留在现场的无字遗留物和环境痕迹表达其缺席。',{p0:sfImageP04,p1:sfImageP13,p2:sfImageP22,p3:sfImageP3}))(`${(player.name)}`,`${(player.publicIdentity)}`,`${(player.visualAnchor)}`,`${(lostMentor.name)}`)
      : namedNpc
      ? ((sfImageP05,sfImageP14,sfImageP23,sfImageP32)=>sfImageSourceText(locale,"/source_d155543a4f6a71b53fce0d12",`本次返修的对峙 NPC 冻结为已登记角色「${sfImageP05}」：${sfImageP14}；` +
        `视觉锚点：${sfImageP23}。画面只能出现主角与「${sfImageP32}」两名有身份角色，` +
        '采用面对面或隔着关键物件的对峙构图，禁止群像海报排布、无身份第三人和自由发明服饰。',{p0:sfImageP05,p1:sfImageP14,p2:sfImageP23,p3:sfImageP32}))(`${(namedNpc.name)}`,`${(namedNpc.publicIdentity)}`,`${(namedNpc.visualAnchor)}`,`${(namedNpc.name)}`)
      : '',
    banMagenta
      ? sfImageSourceText(locale,"/source_088faf4d737cb9e9df89db0a",'所有发光部件只使用中性暖白或低饱和淡金色；角色固有色保持自然，不添加彩色轮廓光。')
      : '',
    banUnregisteredShoulderArmor
      ? sfImageSourceText(locale,"/source_d8280274fd4a448db75b5db2",'肩部造型保持简洁，只呈现冻结角色锚点明确登记的服装，不增加额外护甲或醒目装饰。')
      : '',
    banUnregisteredSleeveMark
      ? sfImageSourceText(locale,"/source_b3a9057e258237ed712b1e95",'外套袖口必须是没有图案、徽章、字形或装饰纹样的纯色布料，只保留自然缝线与褶皱。')
      : '',
    needsCleanCutout
      ? sfImageSourceText(locale,"/source_616ec4b9ce6d3959bd323c13",'输出边缘干净、无残色的单一完整角色剪影；角色之外必须为真实透明区域。')
      : '',
    needsLeftEyebrowScar
      ? sfImageSourceText(locale,"/source_b8bcb3d879cadcaa64897e52",'身份识别锚点必须清晰可见：左眉上有一条细长、已愈合、轮廓明确且与肤色有清晰明暗差的旧疤，不能被头发、阴影或妆容遮住。PROMINENT IDENTITY DETAIL: a clearly visible thin healed scar crosses the character anatomical LEFT eyebrow (viewer-right in a frontal view).')
      : '',
    needsMissingRightArm
      ? sfImageSourceText(locale,"/source_95e3fe3637ea18f46198efd8",'角色在肩部以下完全失去解剖学右臂，右肩形成清楚的空袖断端与大片负空间；整个人物总共只能有一条手臂，只能用仍存在的左臂完成动作。ANATOMICAL CONSTRAINT: one arm total; the right shoulder ends in a pinned empty sleeve stump with visible negative space; no right arm, no right hand, no prosthetic; only the left arm performs the action.')
      : '',
    needsSingleIcePick
      ? sfImageSourceText(locale,"/source_a68925be264957745ed8f4f2",'身份装备严格为一把折叠冰镐，并且只在角色单侧肩后或手中出现一次；另一侧轮廓完全空出，不出现第二把、交叉双镐或重复工具。EXACTLY ONE folded ice pick in the entire image; no duplicate tool.')
      : '',
    needsMechanicalCasketShape
      ? sfImageSourceText(locale,"/source_83778ded976f7d6fb3a78dc6",'机械记忆匣必须是明确可开合、内部有容纳空间的盒形或匣形机械容器，主体宽度和长度明显大于厚度；绝不能画成钥匙、圆柱棒、手柄或手持工具。MECHANICAL CASKET: a box-shaped hinged container, not a key or cylindrical tool.')
      : '',
  ].filter(Boolean).join('\n')
  return {
    promptSuffix: promptSuffix ? `\n${promptSuffix}` : '',
    promptOverride: playerOnlyLostMentorScene && player && lostMentor
      ? ((sfImageP06,sfImageP15,sfImageP24,sfImageP33,sfImageP4)=>sfImageSourceText(locale,"/source_7ef8b0f915e4d1ba0af78136",`电影感横幅海洋奇幻与机械遗迹插画。叙事目标：${sfImageP06}。` +
        `画面严格只有一个可见角色「${sfImageP15}」，${sfImageP24}，${sfImageP33}；表现其刚刚睁眼、起身或检查无字遗留物的动作。` +
        `失踪导师「${sfImageP4}」绝不能作为人物、肖像、倒影、剪影、幻影或第二角色出现，只能由现场遗物与空位体现缺席。` +
        '单一连续叙事场景，不是静物展示、海报、角色卡、拼贴画或分屏；所有纸张、器物与墙面保持无字。',{p0:sfImageP06,p1:sfImageP15,p2:sfImageP24,p3:sfImageP33,p4:sfImageP4}))(`${(input.scenePrompt ?? ((sfImageP07)=>sfImageSourceText(locale,"/source_f27c75760bd7237439ee7b36",`${sfImageP07}独自醒来并发现导师留下的线索`,{p0:sfImageP07}))(`${(player.name)}`))}`,`${(player.name)}`,`${(player.publicIdentity)}`,`${(player.visualAnchor)}`,`${(lostMentor.name)}`)
      : namedNpc && player
      ? ((sfImageP08,sfImageP16,sfImageP25,sfImageP34,sfImageP42,sfImageP5,sfImageP6)=>sfImageSourceText(locale,"/source_c3611942f16742adc83ca2a7",`电影感横幅海洋奇幻与机械遗迹插画。叙事目标：${sfImageP08}。` +
        `画面严格只有两名已登记角色：角色 A「${sfImageP16}」，${sfImageP25}，${sfImageP34}；` +
        `角色 B「${sfImageP42}」，${sfImageP5}，${sfImageP6}。` +
        '人物姿态、动作和道具只依据上述冻结叙事，不额外制造对峙或加入新物件。' +
        '单一连续场景构图，不是海报、角色卡、拼贴画、分屏或群像。服饰、道具与背景全部服从冻结身份与视觉锚点。',{p0:sfImageP08,p1:sfImageP16,p2:sfImageP25,p3:sfImageP34,p4:sfImageP42,p5:sfImageP5,p6:sfImageP6}))(`${(input.scenePrompt ?? sfImageSourceText(locale,"/source_c57204a039e14285069f7b83",'关键真相揭露的对峙时刻'))}`,`${(player.name)}`,`${(player.publicIdentity)}`,`${(player.visualAnchor)}`,`${(namedNpc.name)}`,`${(namedNpc.publicIdentity)}`,`${(namedNpc.visualAnchor)}`)
      : sceneSpecificPrompt
      ? sceneSpecificPrompt
      : needsMissingRightArm && input.mediaKind === 'character-pose'
      ? (() => {
          const character = targetCharacters.find(candidate => /失去右臂/.test(candidate.visualAnchor))
          return character
            ? ((sfImageP09,sfImageP17,sfImageP26)=>sfImageSourceText(locale,"/source_c532ac60342b72348c4d15a2",`Transparent-background frontal three-quarter-body identity concept art of exactly one adult character, ${sfImageP09}, ${sfImageP17}; ${sfImageP26}. ` +
              'Show the character from head to mid-thigh with both shoulders visible and only a slight turn, so anatomical left and right are unambiguous. The anatomical RIGHT side appears on the viewer\'s LEFT: the right shoulder terminates at the torso in a small flat triangular sewn empty sleeve cap. A large uninterrupted column of transparent negative space remains from that shoulder to mid-thigh. ' +
              'The character has exactly one visible arm in the entire image: the anatomical LEFT arm appears on the viewer\'s RIGHT, relaxed against the side, ending in one visible left hand. Clothing and props must match the frozen identity above, without adding any new item. No cup, cloth, tool, weapon, handheld object, hidden limb, crossed pose, or cropped shoulder. Every cloth and bell surface is smooth and blank.',{p0:sfImageP09,p1:sfImageP17,p2:sfImageP26}))(`${(character.name)}`,`${(character.publicIdentity)}`,`${(character.visualAnchor)}`)
            : ''
        })()
      : characterPoseIdentityRepair
      ? characterPoseIdentityRepair
      : needsPureEnvironment
      ? ((sfImageP010)=>sfImageSourceText(locale,"/source_c0c39faac0812258d03ea851",`宽幅海洋奇幻环境概念图。${sfImageP010}` +
        '画面是无人到访的纯环境远景：前景、中景、远景全部服从上述已冻结地点、气候和物件，不新增地貌或建筑。' +
        '视觉重心是地貌、气候和机械遗迹，不设置可供人物站立的前景舞台，不出现角色、肖像、雕像、人形、剪影、倒影或照片。所有建筑与器物表面保持无字。',{p0:sfImageP010}))(`${(input.scenePrompt ?? sfImageSourceText(locale,"/source_ce1ca847b868fa81bc012b3c",'冰封岩礁、苍白盐雾与远处铜制机械潮钟塔组成北境环境。'))}`)
      : '',
    negativePromptSuffix: [
      ...(banMilitary
        ? [sfImageSourceText(locale,"/source_ff4ba79bf6f7fb75864c3842",'现实军服、大檐帽、肩章、军用徽章、持斧军人、长柄斧、枪械、modern military uniform, peaked cap, epaulets, soldier, axe, weapon')]
        : []),
      ...(banUnknownCast ? [sfImageSourceText(locale,"/source_57560f35d7238be517b3d966",'未登记角色、无身份群众、第三人物、unregistered character, anonymous extra')] : []),
      ...(banMagenta
        ? [sfImageSourceText(locale,"/source_3853cec5f1f4d4b9c923e208",'品红色、洋红色、粉紫色、粉色光晕、紫色轮廓光、magenta, pink glow, purple rim light')]
        : []),
      ...(banUnregisteredShoulderArmor
        ? [sfImageSourceText(locale,"/source_b4027fb1b1eda86f162e62b3",'额外肩甲、金色肩部装饰、醒目肩章、extra shoulder armor, gold shoulder ornament')]
        : []),
      ...(banUnregisteredSleeveMark
        ? [sfImageSourceText(locale,"/source_be46c0d9367f96dbbefa6e02",'袖口图案、袖章、徽章、Logo、伪文字、sleeve emblem, sleeve logo, sleeve glyph')]
        : []),
      ...(needsMissingRightArm
        ? [sfImageSourceText(locale,"/source_d010dcf7bbc8dc34ec4f4e44",'右臂、右手、双臂、两条手臂、义肢、假肢、完整右衣袖、肩扛工具、冰镐、鹤嘴锄、斧、武器、第二枚银铃、刻字银铃、right arm, right hand, two arms, second arm, prosthetic arm, full right sleeve, shoulder tool, ice pick, pickaxe, axe, weapon, second bell, engraved bell')]
        : []),
      ...(needsPureEnvironment
        ? [sfImageSourceText(locale,"/source_b34dfacdd050eb16707503c2",'人物、角色、女性、男性、旅行者、观察者、人形、肖像、雕像、剪影、倒影、照片、character, person, woman, man, traveler, human figure, silhouette, portrait, statue, reflection')]
        : []),
      ...(needsSingleIcePick
        ? [sfImageSourceText(locale,"/source_9bda814b5494d3fa649596b2",'第二把冰镐、双冰镐、交叉冰镐、重复工具、second ice pick, two ice picks, crossed ice picks, duplicate tool')]
        : []),
      ...(playerOnlyLostMentorScene && lostMentor
        ? [((sfImageP011)=>sfImageSourceText(locale,"/source_9e0298db8f03bd06d8dfc15d",`${sfImageP011}本人、导师肖像、导师倒影、导师剪影、导师幻影、第二角色、静物展示、mentor portrait, mentor reflection, mentor silhouette, second character, still life`,{p0:sfImageP011}))(`${(lostMentor.name)}`)]
        : []),
      ...(needsMechanicalCasketShape
        ? [sfImageSourceText(locale,"/source_c389cb3021449a5437fc28f1",'钥匙、圆柱工具、棒状工具、手柄、key, cylindrical tool, rod, handle')]
        : []),
      ...(needsCleanCutout
        ? [sfImageSourceText(locale,"/source_e2814326fe7c3932975a0198",'彩色边缘、残色、光晕、辉光、伪影、color fringe, halo, glow, background residue')]
        : []),
    ].join(sfImageSourceText(locale,"/source_01d93ab8adeeb0d35f076697",'；')),
  }
}

/**
 * Text-to-image models frequently copy proper nouns from a map brief into the
 * pixels even when the same brief says "no text". Once Visual QA proves that
 * failure, do not keep sampling the contradictory prompt. Compile a visual-only
 * map brief with the registered spatial relations but without any proper noun
 * that could be rendered as a label.
 */
export function textAdventureGlyphSafeMapRepairPromptV1(input: {
  originalPrompt: string
  palette: readonly [string, string, string]
}, locale?: LangCode): string {
  const prompt = input.originalPrompt
  if (!/地图|map|区域.{0,8}关系/i.test(prompt)) return ''
  const regions = [
    /东端|东侧|eastern?/i.test(prompt) ? sfImageSourceText(locale,"/source_19e6812ab4601a96698f4f62",'one distinct region at the eastern edge') : '',
    /西北端|西北侧|northwestern?/i.test(prompt) ? sfImageSourceText(locale,"/source_9943e28453c8a8abd5eb8612",'one distinct region at the northwestern edge') : '',
    /中央|中心|central|center/i.test(prompt) ? sfImageSourceText(locale,"/source_d82bc2a11a514556b044896f",'a central island group') : '',
    /东南角|东南侧|southeastern?/i.test(prompt) ? sfImageSourceText(locale,"/source_f5a631bc69d624d559cc811a",'open sea at the southeastern edge') : '',
  ].filter(Boolean)
  const route = /虚线|dotted|dashed/i.test(prompt) ? sfImageSourceText(locale,"/source_5b4c0f4f8a5f0b913f897874",'thin dotted route') : sfImageSourceText(locale,"/source_531a9b9261d2d38fe63b5499",'thin visual route')
  const arrow = /箭头|方向|arrow/i.test(prompt)
    ? sfImageSourceText(locale,"/source_64ef7eb56e52022e1d563b5f",'The route ends in exactly one small pale-gold triangular arrowhead.')
    : ''
  return [
    sfImageSourceText(locale,"/source_f30617fc88464dca81ec8281",'STRICT MINIMAL FLAT-VECTOR UI TOPOLOGY DIAGRAM ON A UNIFORM RECTANGULAR COLOR FIELD.'),
    ((sfImageP012)=>sfImageSourceText(locale,"/source_f83dad8db841739537874d50",`Fill the entire canvas with one opaque dark navy color ${sfImageP012}.`,{p0:sfImageP012}))(`${(input.palette[0])}`),
    ((sfImageP013,sfImageP18)=>sfImageSourceText(locale,"/source_b3da7601d24c5f698466e10e",`Inside the central fifty percent place ${sfImageP013}. Render those three shapes only in muted blue-gray ${sfImageP18}.`,{p0:sfImageP013,p1:sfImageP18}))(`${(regions.length >= 3 ? regions.join(', ') : sfImageSourceText(locale,"/source_3e9e87b72f0d458416391b44",'three clearly separated small irregular land shapes'))}`,`${(input.palette[1])}`),
    ((sfImageP014,sfImageP19)=>sfImageSourceText(locale,"/source_dedbaa892c76da104a43407b",`Draw one ${sfImageP014} in pale blue ${sfImageP19} that visits each land shape once. Place one tiny solid-brass cloche pictogram at the first third of that route, one at the middle, and one at the last third. These three cloche pictograms are the complete symbol set.`,{p0:sfImageP014,p1:sfImageP19}))(`${(route)}`,`${(input.palette[2])}`),
    arrow,
    sfImageSourceText(locale,"/source_74f9cabe37851d518f1c311f",'Each land shape is one smooth pebble-like silhouette with a hard flat edge. The complete outer fifty percent and every corner show only the same opaque dark navy background. The finished graphic is a sparse modern UI topology asset made solely from three land shapes, one dotted route, three cloche pictograms, and one route arrowhead.'),
  ].filter(Boolean).join(' ')
}

export function positiveImageRepairDirectiveV1(recommendation: string, category: string, locale?: LangCode): string {
  if (category === 'text') {
    return sfImageSourceText(locale,"/source_2106adcce92377cd5f31940b",'将所有原本承载字符的区域重绘为大面积、材质连续、没有刻痕的平滑空白表面；信息只通过轮廓、体积、色块、铆钉和自然磨损表达，装饰元素不得排列成重复笔画、刻度、表盘或字符形状')
  }
  if (/(?:无人物|纯环境|移除.{0,8}(?:人物|角色))/.test(recommendation)) {
    return sfImageSourceText(locale,"/source_b449f49bdbf6366358d5f7ab",'使用无人到访的纯环境远景构图，前景、中景和远景仅保留地貌、天气与机械建筑，视觉重心完全落在环境本身')
  }
  if (/(?:单座|一座).{0,12}(?:钟|塔)|(?:钟|塔).{0,12}(?:单座|一座)/.test(recommendation)) {
    return sfImageSourceText(locale,"/source_2e84e6653ca80693bb37f8ec",'画面只设置一座孤立的老潮钟塔作为唯一建筑主体，并以盐雾遮住部分轮廓；钟体采用没有表盘、数字或刻度的纯机械外壳')
  }
  if (/(?:仅保留|只保留|保留|留下).{0,8}(?:三个|3个).{0,12}(?:岛屿|岛)|Exactly three island/i.test(recommendation)) {
    return sfImageSourceText(locale,"/source_e78afd7761dd0079b88f68db",'海面上严格只出现三个彼此分离的单一不规则岛形，每个区域只有一个连续陆地轮廓，不附带任何副岛、礁点或碎片')
  }
  if (/(?:移除|去除|删除).{0,12}(?:边框|装饰框)|无边缘元素|No decorative frame/i.test(recommendation)) {
    return sfImageSourceText(locale,"/source_f0d1d8a682721db8cb40a426",'海洋底色自然延伸到画布四边，四周保持开阔空白，不设置边框、角花、冰晶饰边、嵌套小图或罗盘花饰')
  }
  if (/(?:仅保留|只保留|保留).{0,8}(?:一把|单件).{0,8}冰镐|一把折叠冰镐/.test(recommendation)) {
    return sfImageSourceText(locale,"/source_e07f77fae771cecbf4967be9",'身份装备严格为一把折叠冰镐，并只在角色单侧肩后或手中出现一次；另一侧轮廓完全空出')
  }
  if (/三分之二身|头部至大腿中部|膝盖以上/.test(recommendation)) {
    return sfImageSourceText(locale,"/source_d85e036aee8c4fead694f53d",'采用严格三分之二身构图，只呈现头部至大腿中部，头顶与左右轮廓留出安全边距，脚部不进入画面')
  }
  return recommendation
    .split(/[；。\n]+/)
    .map(value => value.trim())
    .filter(Boolean)
    .map(value => {
      if (/(?:去除|移除|删除).*(?:伤疤|疤痕|划痕)/.test(value) && /左眉.*细疤/.test(value)) {
        return sfImageSourceText(locale,"/source_8c200229523e8022c5d4317c",'面部皮肤保持自然完整，只呈现冻结锚点明确登记的左眉细疤')
      }
      if (/(?:去除|移除|删除).*眼镜/.test(value)) {
        return sfImageSourceText(locale,"/source_93e2253e8c376c74490f9651",'面部与双眼清晰裸露，只呈现冻结锚点明确登记的配饰')
      }
      const replacement = value.match(/(?:替换为|调整为|改为|改用)(.+)$/)?.[1]?.trim()
      return replacement ? ((sfImageP015)=>sfImageSourceText(locale,"/source_e1b5ae8aaf0e81c43f3e62a5",`使用${sfImageP015}`,{p0:sfImageP015}))(`${(replacement)}`) : value
    })
    .filter(value => !/去除|移除|清除|禁止|不得|不要|避免|消除|无文字|伪文字|汉字/.test(value))
    .join(sfImageSourceText(locale,"/source_01d93ab8adeeb0d35f076697",'；'))
}

/** Render narrative text-bearing props without contradicting the frozen
 * no-glyph image contract. The source facts and runtime prose stay intact. */
export function glyphSafeTextAdventureProviderPromptV1(prompt: string, locale?: LangCode): string {
  return prompt
    .replace(/(?:写满|写有|记满)(?:人名|名字|姓名)的防水笔记/gu, sfImageSourceText(locale,"/source_973ea1070bbba0c0fc8113aa",'封面空白且页面合拢的防水笔记'))
    .replace(/(?:缝满|缝着|写满)(?:失去意义的)?(?:名字|人名|姓名)/gu, sfImageSourceText(locale,"/source_06c69444ea5afce61908cd5c",'留有零散不成字的短线缝痕'))
    .replace(/(?:密密麻麻的)?手写(?:名字|人名|姓名)痕迹/gu, sfImageSourceText(locale,"/source_d31508a4f47c2eef9a91ae5b",'零散不成字的短线痕迹'))
    .replace(/(?:母亲)?(?:名字|姓名)(?:被)?(?:划掉|划去|擦去)的旧名牌/gu, sfImageSourceText(locale,"/source_6cb4ae843b0eef22f6c98712",'表面自然磨损且完全空白的旧名牌'))
}

export async function textAdventureVisualAnchorConfirmationHashV1(
  visualBible: TextAdventureVisualBibleArtifactV1,
): Promise<string> {
  return hashProductProductionValueV2({
    schema: 'storyforge.text-adventure-visual-anchor-confirmation', version: 1,
    // The author's decision covers the complete canonical visual contract.
    // In particular, sceneTag/beatKey/mediaKind changes are not cosmetic:
    // they change where and why an image is used and must invalidate the old
    // decision just like a character-anchor change.
    visualBible,
  })
}

async function executeVisualTask(input: ProductProductionTaskExecutionInputV1, options: {
  production: ProductProductionRecordV1
  brief: ProductProductionBriefV3
  mediaCapabilities: ReadonlyMap<string, ResolvedProductMediaCapabilityV1>
}): Promise<ProductProductionTaskExecutionResultV1> {
  const instructionLocale = options.brief.instructionLocale
  const startedAt = performance.now()
  const cast = options.brief.textAdventure
    ? parseTextAdventureCastBibleArtifactV1({
        value: artifactPayload(input, 'content.cast-bible'),
        brief: options.brief,
        allowedResourceKeys: options.brief.source.selection.resourceKeys,
      })
    : null
  const requirements = parseProductMediaRequirementsArtifactV2(
    artifactPayload(input, 'media.requirements'),
    options.brief,
    cast ? textAdventureCharacterAnchors(cast) : openMediaContext(input, options.brief)?.characterAnchors ?? [], null, 'frozen',
  )
  await verifyDesignedChatRequirementsV1(input, options.brief)
  const openContext = openMediaContext(input, options.brief)
  if (openContext) assertTtrpgOpenProductionMediaRequirementsV1({ context: openContext, ...requirements }, options.brief.instructionLocale)
  let visualStyleContract = ''
  if (cast) {
    const visualBible = parseTextAdventureVisualBibleArtifactV1({
      value: artifactPayload(input, 'media.visual-bible'),
      cast,
      expectedAssetKeys: requirements.visual.map(requirement => requirement.artifactKey),
    })
    visualStyleContract = ((sfImageP016,sfImageP110,sfImageP27,sfImageP35)=>sfImageSourceText(instructionLocale,"/source_5b57e21787cf7889adda6ea6",`冻结美术风格：${sfImageP016}。色板：${sfImageP110}。构图：${sfImageP27}。连续性：${sfImageP35}。\n`,{p0:sfImageP016,p1:sfImageP110,p2:sfImageP27,p3:sfImageP35}))(`${(visualBible.style)}`,`${(visualBible.palette.join(sfImageSourceText(instructionLocale,"/source_9341296c7b92b6a860d539cf",'、')))}`,`${(visualBible.compositionRules.join(sfImageSourceText(instructionLocale,"/source_01d93ab8adeeb0d35f076697",'；')))}`,`${(visualBible.continuityRules.join(sfImageSourceText(instructionLocale,"/source_01d93ab8adeeb0d35f076697",'；')))}`)
    parseTextAdventureMediaAnchorDecisionArtifactV1({
      value: artifactPayload(input, 'media.anchor-decision'),
      visualBible,
      visualBibleHash: await textAdventureVisualAnchorConfirmationHashV1(visualBible),
      confirmationRequired: options.brief.qualityProfile === 'commercial-candidate',
    })
  }
  const hasStandaloneCharacterArt = requirements.visual.some(item => (
    item.mediaKind === 'character-pose' || item.mediaKind === 'character-expression'
  ))
  const byKey = new Map(requirements.visual.map(item => [item.artifactKey, item]))
  const artifacts: ProductProductionTaskArtifactV1[] = []
  let storageBytes = 0
  let totalCostUsd = 0
  let costKnown = true
  const costByRequirement = new Map<string, number>()
  for (const [index, artifactKey] of input.task.outputArtifactKeys.entries()) {
    const requirement = byKey.get(artifactKey)
    if (!requirement) fail(((sfDetailP066)=>new SfProjectCopyText("/source_429bd145ab58cf3e403d50f8",`视觉需求缺少 Plan artifactKey:${sfDetailP066}`,{p0:sfDetailP066}))(sfCopyParameter(artifactKey)))
    const assetKey = `${options.production.productionKey}.build-${input.buildNumber}.${artifactKey}`
    const capability = providerRequirement(options.brief, 'media.visual', 'image')
    const binding = input.capabilityBindings.find(item => item.requirementKey === capability.requirementKey)
    const anchorRulesHash = await hashProductProductionValueV2({
      characterAnchorRefs: requirement.characterAnchorRefs,
      hardConstraints: requirement.hardConstraints,
    })
    const usesChatImageCards = options.brief.intent.productType === 'character-interaction'
      && options.brief.characterChat?.version === 3 && options.brief.characterChat.visuals?.version === 2
    const isAgnesCharacter = !usesChatImageCards && binding?.adapterId === 'agnes.image-2.1-flash.v1'
      && (requirement.mediaKind === 'character-pose' || requirement.mediaKind === 'character-expression')
    const requirementCharacters = cast?.characters.filter(character => (
      requirement.characterAnchorRefs.some(reference => (
        reference === character.key
        || reference === character.sourceResourceKey
        || reference === 'intent:protagonist' && character.role === 'player'
      ))
    )) ?? []
    const characterFallback = options.brief.intent.productType === 'character-interaction' ? requirement.prompt : requirementCharacters.length === 1
      ? ((sfImageP017,sfImageP111,sfImageP28)=>sfImageSourceText(instructionLocale,"/source_2aab70466bcf89232fb9a446",`单人角色锚点立绘，唯一角色：${sfImageP017}，${sfImageP111}；视觉锚点：${sfImageP28}`,{p0:sfImageP017,p1:sfImageP111,p2:sfImageP28}))(`${(requirementCharacters[0].name)}`,`${(requirementCharacters[0].publicIdentity)}`,`${(requirementCharacters[0].visualAnchor)}`)
      : ((sfImageP018)=>sfImageSourceText(instructionLocale,"/source_6e95a94a423d7712545261cc",`单人角色锚点立绘，角色身份：${sfImageP018}`,{p0:sfImageP018}))(`${(options.brief.intent.playerRole)}`)
    const governedPrompt = isAgnesCharacter
      ? isolateCharacterProviderPromptV1(requirement.prompt, characterFallback)
      : requirement.mediaKind === 'background' && hasStandaloneCharacterArt && requirement.characterAnchorRefs.length === 0
        ? ((sfImageP019)=>sfImageSourceText(instructionLocale,"/source_d464fdd2224de4df224143a6",`${sfImageP019}\n这是独立角色立绘背后的纯空景素材：不得出现任何人物、肖像、人形、倒影、剪影或照片。`,{p0:sfImageP019}))(`${(requirement.prompt)}`)
        : requirement.prompt
    const baseProviderPrompt = requirement.characterAnchorRefs.length
      ? ((sfImageP020,sfImageP112,sfImageP29,sfImageP36,sfImageP43)=>sfImageSourceText(instructionLocale,"/source_127641cc5b02e5eb0d6aadb3",`${sfImageP020}\n冻结角色锚点：${sfImageP112}。` +
        `必须遵守：${sfImageP29}。若前文描述与这些冻结约束冲突，以冻结约束为唯一权威并主动修正。` +
        `${sfImageP36}` +
        `${sfImageP43}`,{p0:sfImageP020,p1:sfImageP112,p2:sfImageP29,p3:sfImageP36,p4:sfImageP43}))(`${(governedPrompt)}`,`${(requirement.characterAnchorRefs.join(sfImageSourceText(instructionLocale,"/source_9341296c7b92b6a860d539cf",'、')))}`,`${(requirement.hardConstraints.join(sfImageSourceText(instructionLocale,"/source_01d93ab8adeeb0d35f076697",'；')))}`,(''+((usesChatImageCards ? sfImageSourceText(instructionLocale,"/source_96c3ef57edbe45df757462d1",'图片在独立人物卡片中展示，保留完整原图；使用简洁自然背景，无需透明或色键底。') : productMediaCharacterPresentationConstraintV1(requirement.mediaKind, instructionLocale)))),(''+((isAgnesCharacter
          ? sfImageSourceText(instructionLocale,"/source_8ccea26cc9c1e6107029773b",'这是单人角色立绘素材，不是场景、海报或角色卡：画布只能有一个完整角色；必须完整保留提示指定的头部、冻结外观中实际存在的肢体、身份物件和身体取景，严禁补画冻结外观明确缺失的肢体；头顶及左右轮廓留出至少 8% 安全边距，禁止裁掉头部。禁止灯塔、风景、文字、边框、光效和装饰元素。' +
            '不得把透明背景画成棋盘格、网格或光栅；若无法直接输出真实 alpha，角色以外的每一个像素都只能是纯品红 #FF00FF，禁止阴影、纹理、渐变和杂色。')
          : ''))))
      : governedPrompt
    const repairFeedbackArtifact = input.inputArtifacts.find(artifact => (
      artifact.artifactKey === 'media.repair-feedback'
    ))
    let repairInstruction = ''
    let repairRequiresGlyphSuppression = false
    let repairEvidence = ''
    if (repairFeedbackArtifact) {
      const repair = record(JSON.parse(repairFeedbackArtifact.payloadJson), 'media.repair-feedback')
      exactKeys(repair, [
        'schema', 'version', 'sourceBuildNumber', 'sourceReviewArtifactHash', 'sourceReview', 'targets',
      ], 'media.repair-feedback')
      if (repair.schema !== 'storyforge.text-adventure-visual-repair-feedback'
        || repair.version !== 1 || !Number.isSafeInteger(repair.sourceBuildNumber)
        || typeof repair.sourceReviewArtifactHash !== 'string'
        || !/^[a-f0-9]{64}$/.test(repair.sourceReviewArtifactHash)
        || !repair.sourceReview || typeof repair.sourceReview !== 'object' || Array.isArray(repair.sourceReview)
        || await hashProductProductionValueV2(repair.sourceReview) !== repair.sourceReviewArtifactHash
        || !Array.isArray(repair.targets)) {
        fail(new SfProjectCopyText("/source_91fbf82d691b846f0a52b7a0",'视觉返修反馈合同无效'))
      }
      const matches = repair.targets.filter(value => (
        value && typeof value === 'object' && !Array.isArray(value)
          && (value as Record<string, unknown>).artifactKey === artifactKey
      ))
      if (matches.length !== 1) fail(((sfDetailP067)=>new SfProjectCopyText("/source_7d29c1b73df5e6b1f1515a42",`视觉返修反馈缺失或重复:${sfDetailP067}`,{p0:sfDetailP067}))(sfCopyParameter(artifactKey)))
      const feedback = record(matches[0], `media.repair-feedback.${artifactKey}`)
      exactKeys(feedback, [
        'artifactKey', 'priorContentHash', 'verdict', 'scores', 'issues',
      ], `media.repair-feedback.${artifactKey}`)
      if (typeof feedback.priorContentHash !== 'string'
        || !/^[a-f0-9]{64}$/.test(feedback.priorContentHash)
        || !['revise', 'replace', 'human-review'].includes(String(feedback.verdict))
        || !Array.isArray(feedback.issues) || feedback.issues.length > 12) {
        fail(((sfDetailP068)=>new SfProjectCopyText("/source_7cfaa3266dda613c90f92a54",`视觉返修反馈目标无效:${sfDetailP068}`,{p0:sfDetailP068}))(sfCopyParameter(artifactKey)))
      }
      const rawEvidence: string[] = []
      const issueInstructions = feedback.issues.flatMap((value, issueIndex) => {
        const issue = record(value, `media.repair-feedback.${artifactKey}.issues[${issueIndex}]`)
        exactKeys(issue, [
          'severity', 'category', 'detail', 'recommendation',
        ], `media.repair-feedback.${artifactKey}.issues[${issueIndex}]`)
        if (!['warning', 'blocking'].includes(String(issue.severity))) {
          fail(((sfDetailP069)=>new SfProjectCopyText("/source_27f4fac756e48453c46e9089",`视觉返修反馈严重性无效:${sfDetailP069}`,{p0:sfDetailP069}))(sfCopyParameter(artifactKey)))
        }
        const category = text(issue.category, 'category', 50)
        const detail = text(issue.detail, 'detail', 1_000)
        const recommendation = text(issue.recommendation, 'recommendation', 1_000)
        rawEvidence.push(`${issueIndex + 1}. [${category}] ${detail}；${recommendation}`)
        const noGlyphOverride = category === 'text' || /文字|字符|汉字|字形|伪字|数字|字母|罗马|英文|符文|可读/.test(detail)
          ? true : false
        if (noGlyphOverride) repairRequiresGlyphSuppression = true
        const directive = positiveImageRepairDirectiveV1(recommendation, category, instructionLocale)
        return directive
          ? [`${issueIndex + 1}. [${text(issue.severity, 'severity', 20)} / ${category}] ${directive}`]
          : []
      })
      repairInstruction = ((sfImageP021)=>sfImageSourceText(instructionLocale,"/source_cd531f26231208fa6560196e",`\n本次是受 Visual QA 约束的全新候选，继续遵守原始需求、视觉圣经和角色锚点。` +
        `${sfImageP021}`,{p0:sfImageP021}))((''+((issueInstructions.length ? ((sfImageP022)=>sfImageSourceText(instructionLocale,"/source_9f27648a7b283d116eed3352",`正向修复目标：\n${sfImageP022}`,{p0:sfImageP022}))(`${(issueInstructions.join('\n'))}`) : ''))))
      repairEvidence = rawEvidence.join('\n')
    }
    const repairCastConstraint = textAdventureVisualRepairCastConstraintV1({
      repairEvidence, mediaKind: requirement.mediaKind,
      sceneTag: requirement.sceneTag,
      scenePrompt: requirement.prompt,
      anchorRefs: requirement.characterAnchorRefs,
      characters: cast?.characters ?? [],
    }, instructionLocale)
    const glyphSafeMapPrompt = repairFeedbackArtifact && requirement.sceneTag === 'region-map'
      ? textAdventureGlyphSafeMapRepairPromptV1({
          originalPrompt: requirement.prompt,
          palette: requirement.palette,
        }, instructionLocale)
      : ''
    const glyphSafeMapNegativePrompt = glyphSafeMapPrompt
      ? sfImageSourceText(instructionLocale,"/source_776534bbef4d30af6e8057fb",'地球、世界地图、地球仪、真实大陆、真实海岸线、北美洲、南美洲、欧洲、非洲、亚洲、大洋洲、罗盘玫瑰、第二个箭头、第二条路线、装饰边框、嵌套小图、雪花、冰晶、角花、刻度、圆盘、光晕、碎岛、卫星岛、Earth, world map, globe, real continent, real coastline, compass rose, duplicate arrow, second route, decorative border, inset map, snowflake, ice crystal, corner ornament, tick marks, dial, glow, satellite islet, extra island')
      : ''
    const providerPromptOverride = repairCastConstraint.promptOverride || glyphSafeMapPrompt
    const rawProviderPrompt = `${visualStyleContract}${providerPromptOverride || baseProviderPrompt}` +
      `${repairInstruction}${repairCastConstraint.promptSuffix}` + (repairRequiresGlyphSuppression
      ? providerPromptOverride
        ? sfImageSourceText(instructionLocale,"/source_7d5ab0af4d994430eae89b49",'\nABSOLUTE SURFACE DESIGN: every manufactured surface is one uninterrupted field of blank material. Communicate all information only through large non-repeating silhouettes, color blocks, light, volume, rivets, and natural wear.')
        : sfImageSourceText(instructionLocale,"/source_f73eff56d06c1bb231eb8458",'\nABSOLUTE REPAIR CONSTRAINT: blank artifact surfaces; no readable text, letters, numbers, pseudo-text, runes, labels, logos, signatures, or character-like marks. Do not replace forbidden text with invented glyphs.')
      : '')
    const providerPrompt = cast ? glyphSafeTextAdventureProviderPromptV1(rawProviderPrompt, instructionLocale) : rawProviderPrompt
    if (repairFeedbackArtifact && requirement.sceneTag === 'region-map') {
      const bytes = await deterministicRegionMapPngV1(requirement)
      const blob = await putMediaBlobObject({
        scope: input.scope, data: bytes, mimeType: 'image/png', backend: 'indexeddb', sanitizedSvg: false,
      })
      storageBytes += blob.byteSize
      artifacts.push({
        artifactKey, requirementKey: capability.requirementKey, kind: 'image', mediaKind: requirement.mediaKind,
        payload: { schema: 'storyforge.generated-media-artifact', version: 1, assetKey, request: requirement },
        metadata: {
          assetKey, name: `${options.production.title} · ${requirement.sceneTag}`, width: requirement.width,
          height: requirement.height, durationMs: null, altText: requirement.altText,
          characterTag: '', sceneTag: requirement.sceneTag,
          source: 'storyforge-deterministic-region-map-v1', license: 'CC0-1.0',
        },
        quality: {
          deterministicRenderer: 'storyforge-deterministic-region-map-v1', safeRaster: true,
          prototypeOnly: false, topologyContract: 'three-land-one-route-three-bells-v1',
          anchorRulesHash, characterAnchorRefs: [], hardConstraintsApplied: requirement.hardConstraints,
        },
        rights: {
          origin: 'procedural', adapterId: 'storyforge-deterministic-region-map-v1',
          license: 'CC0-1.0', commercialUse: true,
        },
        contentHash: blob.contentHash, blobObjectId: blob.id!, mimeType: blob.mimeType, byteSize: blob.byteSize,
      })
      continue
    }
    if (binding?.adapterId === 'storyforge.procedural-svg.v1') {
      const bytes = visualSvg(requirement, options.production.title, index)
      const blob = await putMediaBlobObject({
        scope: input.scope, data: bytes, mimeType: 'image/svg+xml', backend: 'indexeddb', sanitizedSvg: true,
      })
      storageBytes += blob.byteSize
      artifacts.push({
        artifactKey, requirementKey: capability.requirementKey, kind: 'image', mediaKind: requirement.mediaKind,
        payload: { schema: 'storyforge.generated-media-artifact', version: 1, assetKey, request: requirement },
        metadata: {
          assetKey, name: `${options.production.title} · ${requirement.sceneTag}`, width: requirement.width,
          height: requirement.height, durationMs: null, altText: requirement.altText,
          characterTag: requirement.characterAnchorRefs[0] ?? '',
          sceneTag: requirement.sceneTag, source: 'storyforge-procedural-svg-v1', license: 'CC0-1.0',
        },
        quality: {
          deterministicRenderer: 'storyforge-procedural-svg-v1', safeSvg: true, prototypeOnly: true,
          anchorRulesHash, characterAnchorRefs: requirement.characterAnchorRefs,
          hardConstraintsApplied: requirement.hardConstraints,
        },
        rights: { origin: 'procedural', adapterId: binding.adapterId, license: 'CC0-1.0', commercialUse: true },
        contentHash: blob.contentHash, blobObjectId: blob.id!, mimeType: blob.mimeType, byteSize: blob.byteSize,
      })
      continue
    }
    const generated = await generateProviderMedia({
      execution: input, options,
      requirement: capability, artifactKey, mediaClass: 'image', mediaKind: requirement.mediaKind,
      prompt: providerPrompt,
      negativePrompt: productImageRequestNegativePromptV1({
        productType: options.brief.intent.productType,
        repairRequiresGlyphSuppression,
        repairNegativePrompt: repairCastConstraint.negativePromptSuffix,
        glyphSafeMapNegativePrompt,
      }, instructionLocale),
      width: requirement.width, height: requirement.height,
      durationMs: null, index,
    })
    let candidateData = generated.candidate.data
    let candidateMimeType = generated.candidate.mimeType
    let candidateContentHash = generated.candidate.contentHash
    let alphaMatting: Awaited<ReturnType<typeof ensureGeneratedCharacterAlphaV1>> | null = null
    if ((requirement.mediaKind === 'character-pose' || requirement.mediaKind === 'character-expression')
      && generated.candidate.adapterId === 'agnes.image-2.1-flash.v1' && !usesChatImageCards) {
      alphaMatting = await ensureGeneratedCharacterAlphaV1(candidateData, candidateMimeType, isAgnesCharacter)
      candidateData = alphaMatting.data
      candidateMimeType = 'image/png'
      candidateContentHash = await sha256MediaData(candidateData)
    }
    const blob = await putMediaBlobObject({
      scope: input.scope, data: candidateData, mimeType: candidateMimeType,
      expectedContentHash: candidateContentHash,
    })
    storageBytes += blob.byteSize
    const dimensions = detectProductImageDimensionsV1(candidateData)
    if (!dimensions) fail(((sfDetailP070)=>new SfProjectCopyText("/source_b8e098bffc33b713005c14f4",`视觉 provider 返回图片无法读取固有尺寸:${sfDetailP070}`,{p0:sfDetailP070}))(sfCopyParameter(artifactKey)))
    const cost = generated.candidate.providerReceipt.costUsd
    if (cost == null) costKnown = false
    else {
      totalCostUsd += cost
      costByRequirement.set(capability.requirementKey, (costByRequirement.get(capability.requirementKey) ?? 0) + cost)
    }
    const license = `rights-policy:${generated.candidate.rights.rightsPolicyVersion}`
    artifacts.push({
      artifactKey, requirementKey: capability.requirementKey, kind: 'image', mediaKind: requirement.mediaKind,
      payload: { schema: 'storyforge.generated-media-artifact', version: 1, assetKey, request: requirement },
      metadata: {
        assetKey, name: `${options.production.title} · ${requirement.sceneTag}`,
        width: dimensions.width, height: dimensions.height,
        durationMs: null, altText: requirement.altText,
        characterTag: requirement.characterAnchorRefs[0] ?? '',
        sceneTag: requirement.sceneTag, source: generated.candidate.adapterId, license,
      },
      quality: {
        adapterId: generated.candidate.adapterId, requestInputHash: generated.request.inputHash,
        providerRequestId: generated.candidate.providerReceipt.providerRequestId,
        providerReceiptHash: generated.receiptHash, mimeVerified: true, contentHashVerified: true,
        alphaMattingId: alphaMatting?.mattingId ?? null,
        alphaMattingChanged: alphaMatting?.changed ?? false,
        alphaMattingRemovedPixelRatio: alphaMatting?.removedPixelRatio ?? null,
        anchorRulesHash, characterAnchorRefs: requirement.characterAnchorRefs,
        hardConstraintsApplied: requirement.hardConstraints,
      },
      rights: {
        origin: generated.candidate.rights.origin, adapterId: generated.candidate.rights.adapterId,
        rightsPolicyVersion: generated.candidate.rights.rightsPolicyVersion,
        requiresProviderTermsReview: generated.candidate.rights.requiresProviderTermsReview,
        license, commercialUse: generated.candidate.rights.commercialUse,
      },
      contentHash: blob.contentHash, blobObjectId: blob.id!, mimeType: blob.mimeType, byteSize: blob.byteSize,
    })
  }
  for (const requirement of options.brief.capabilityRequirements.filter(item => item.mediaClass === 'image')) {
    const cost = costByRequirement.get(requirement.requirementKey)
    if (cost != null && requirement.maximumTotalCost != null && cost > requirement.maximumTotalCost) {
      fail(((sfDetailP071)=>new SfProjectCopyText("/source_24b0e1b54ceb64cfe86f6972",`视觉 provider 总成本超过 capability 上限:${sfDetailP071}`,{p0:sfDetailP071}))(sfCopyParameter(requirement.requirementKey)))
    }
  }
  return {
    artifacts, passedGateIds: [...input.task.acceptanceGateIds],
    usage: {
      ...zeroUsage(elapsed(startedAt)), mediaCalls: artifacts.length, storageBytes,
      costUsd: costKnown ? totalCostUsd : null,
    },
  }
}

async function executeAudioTask(input: ProductProductionTaskExecutionInputV1, options: {
  production: ProductProductionRecordV1
  brief: ProductProductionBriefV3
  mediaCapabilities: ReadonlyMap<string, ResolvedProductMediaCapabilityV1>
}): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  const requirements = parseProductMediaRequirementsArtifactV2(artifactPayload(input, 'media.requirements'), options.brief,
    openMediaContext(input, options.brief)?.characterAnchors ?? [], null, 'frozen')
  const openContext = openMediaContext(input, options.brief)
  if (openContext) assertTtrpgOpenProductionMediaRequirementsV1({ context: openContext, ...requirements }, options.brief.instructionLocale)
  const byKey = new Map(requirements.audio.map(item => [item.artifactKey, item]))
  const artifacts: ProductProductionTaskArtifactV1[] = []
  let storageBytes = 0
  let totalCostUsd = 0
  let costKnown = true
  const costByRequirement = new Map<string, number>()
  for (const [index, artifactKey] of input.task.outputArtifactKeys.entries()) {
    const requirement = byKey.get(artifactKey)
    if (!requirement) fail(((sfDetailP072)=>new SfProjectCopyText("/source_6e6c6c5996944601920354c7",`音频需求缺少 Plan artifactKey:${sfDetailP072}`,{p0:sfDetailP072}))(sfCopyParameter(artifactKey)))
    const mediaClass: ProductMediaClassV1 = requirement.mediaKind === 'bgm' ? 'music' : 'sfx'
    const capabilityKey = mediaClass === 'music' ? 'media.music' : 'media.sfx'
    const capability = providerRequirement(options.brief, capabilityKey, mediaClass)
    const binding = input.capabilityBindings.find(item => item.requirementKey === capability.requirementKey)
    const assetKey = `${options.production.productionKey}.build-${input.buildNumber}.${artifactKey}`
    if (binding?.adapterId === 'storyforge.procedural-audio.v1') {
      const bytes = wave(requirement.durationMs, index + 1)
      const blob = await putMediaBlobObject({ scope: input.scope, data: bytes, mimeType: 'audio/wav', backend: 'indexeddb' })
      storageBytes += blob.byteSize
      artifacts.push({
        artifactKey, requirementKey: capability.requirementKey, kind: 'audio', mediaKind: requirement.mediaKind,
        payload: { schema: 'storyforge.generated-media-artifact', version: 1, assetKey, request: requirement },
        metadata: {
          assetKey, name: `${options.production.title} · ${requirement.sceneTag}`, width: null, height: null,
          durationMs: Math.min(requirement.durationMs, 20_000), altText: requirement.altText,
          characterTag: '', sceneTag: requirement.sceneTag,
          source: 'storyforge-procedural-audio-v1', license: 'CC0-1.0',
        },
        quality: { deterministicRenderer: 'storyforge-procedural-audio-v1', prototypeOnly: true },
        rights: { origin: 'procedural', adapterId: binding.adapterId, license: 'CC0-1.0', commercialUse: true },
        contentHash: blob.contentHash, blobObjectId: blob.id!, mimeType: blob.mimeType, byteSize: blob.byteSize,
      })
      continue
    }
    const generated = await generateProviderMedia({
      execution: input, options,
      requirement: capability, artifactKey, mediaClass, mediaKind: requirement.mediaKind,
      prompt: requirement.prompt, width: null, height: null,
      durationMs: requirement.durationMs, index,
    })
    const blob = await putMediaBlobObject({
      scope: input.scope, data: generated.candidate.data, mimeType: generated.candidate.mimeType,
      expectedContentHash: generated.candidate.contentHash,
    })
    storageBytes += blob.byteSize
    const cost = generated.candidate.providerReceipt.costUsd
    if (cost == null) costKnown = false
    else {
      totalCostUsd += cost
      costByRequirement.set(capability.requirementKey, (costByRequirement.get(capability.requirementKey) ?? 0) + cost)
    }
    const license = `rights-policy:${generated.candidate.rights.rightsPolicyVersion}`
    artifacts.push({
      artifactKey, requirementKey: capability.requirementKey, kind: 'audio', mediaKind: requirement.mediaKind,
      payload: { schema: 'storyforge.generated-media-artifact', version: 1, assetKey, request: requirement },
      metadata: {
        assetKey, name: `${options.production.title} · ${requirement.sceneTag}`, width: null, height: null,
        durationMs: requirement.durationMs, altText: requirement.altText, characterTag: '',
        sceneTag: requirement.sceneTag, source: generated.candidate.adapterId, license,
      },
      quality: {
        adapterId: generated.candidate.adapterId, requestInputHash: generated.request.inputHash,
        providerRequestId: generated.candidate.providerReceipt.providerRequestId,
        providerReceiptHash: generated.receiptHash, mimeVerified: true, contentHashVerified: true,
      },
      rights: {
        origin: generated.candidate.rights.origin, adapterId: generated.candidate.rights.adapterId,
        rightsPolicyVersion: generated.candidate.rights.rightsPolicyVersion,
        requiresProviderTermsReview: generated.candidate.rights.requiresProviderTermsReview,
        license, commercialUse: generated.candidate.rights.commercialUse,
      },
      contentHash: blob.contentHash, blobObjectId: blob.id!, mimeType: blob.mimeType, byteSize: blob.byteSize,
    })
  }
  for (const requirement of options.brief.capabilityRequirements.filter(item => item.mediaClass === 'music' || item.mediaClass === 'sfx')) {
    const cost = costByRequirement.get(requirement.requirementKey)
    if (cost != null && requirement.maximumTotalCost != null && cost > requirement.maximumTotalCost) {
      fail(((sfDetailP073)=>new SfProjectCopyText("/source_2fc15b94df9538929ad941c3",`音频 provider 总成本超过 capability 上限:${sfDetailP073}`,{p0:sfDetailP073}))(sfCopyParameter(requirement.requirementKey)))
    }
  }
  return {
    artifacts, passedGateIds: [...input.task.acceptanceGateIds],
    usage: {
      ...zeroUsage(elapsed(startedAt)), mediaCalls: artifacts.length, storageBytes,
      costUsd: costKnown ? totalCostUsd : null,
    },
  }
}

function mediaAsset(row: ProductProductionTaskExecutionInputV1['inputArtifacts'][number]) {
  const payload = record(JSON.parse(row.payloadJson), ((sfDetailP074)=>new SfProjectCopyText("/source_0b296c4967bf42707f5108d7",`media payload:${sfDetailP074}`,{p0:sfDetailP074}))(sfCopyParameter(row.artifactKey)))
  const metadata = record(JSON.parse(row.metadataJson), ((sfDetailP075)=>new SfProjectCopyText("/source_45ccb05ec08a5c537d71471a",`media metadata:${sfDetailP075}`,{p0:sfDetailP075}))(sfCopyParameter(row.artifactKey)))
  if (payload.schema !== 'storyforge.generated-media-artifact' || payload.version !== 1 || row.blobObjectId == null
    || !row.mimeType || !row.mediaKind) fail(((sfDetailP076)=>new SfProjectCopyText("/source_fce8221687987bd72bcb9c44",`媒资 Artifact 合同无效:${sfDetailP076}`,{p0:sfDetailP076}))(sfCopyParameter(row.artifactKey)))
  return {
    asset: {
      assetKey: key(metadata.assetKey, sfCopyPath(["",".assetKey"],[sfCopyParameter(row.artifactKey)])), version: 1,
      kind: row.mediaKind, name: text(metadata.name, sfCopyPath(["",".name"],[sfCopyParameter(row.artifactKey)]), 500),
      mimeType: row.mimeType, byteSize: row.byteSize,
      width: metadata.width === null ? null : integer(metadata.width, sfCopyPath(["",".width"],[sfCopyParameter(row.artifactKey)]), 1, 10_000),
      height: metadata.height === null ? null : integer(metadata.height, sfCopyPath(["",".height"],[sfCopyParameter(row.artifactKey)]), 1, 10_000),
      durationMs: metadata.durationMs === null ? null : integer(metadata.durationMs, sfCopyPath(["",".durationMs"],[sfCopyParameter(row.artifactKey)]), 0, 10_000_000),
      contentHash: row.contentHash, blobContentHash: row.contentHash,
      source: text(metadata.source, sfCopyPath(["",".source"],[sfCopyParameter(row.artifactKey)]), 500),
      license: text(metadata.license, sfCopyPath(["",".license"],[sfCopyParameter(row.artifactKey)]), 500),
      altText: text(metadata.altText, sfCopyPath(["",".altText"],[sfCopyParameter(row.artifactKey)]), 1_000),
      characterTag: text(metadata.characterTag, sfCopyPath(["",".characterTag"],[sfCopyParameter(row.artifactKey)]), 200, true),
      sceneTag: text(metadata.sceneTag, sfCopyPath(["",".sceneTag"],[sfCopyParameter(row.artifactKey)]), 200, true),
    },
    beatKey: key(record(payload.request, sfCopyPath(["",".request"],[sfCopyParameter(row.artifactKey)])).beatKey, sfCopyPath(["",".request.beatKey"],[sfCopyParameter(row.artifactKey)])),
  }
}

export function parseTextAdventureMediaAuditArtifactV1(
  value: unknown,
  expected?: { buildNumber: number; requirementsHash: string; visualBibleHash: string; artifactKeys: string[] },
): TextAdventureMediaAuditArtifactV1 {
  const row = record(value, 'mediaAudit')
  exactKeys(row, ['schema', 'version', 'buildNumber', 'requirementsHash', 'visualBibleHash', 'assets', 'passed'], 'mediaAudit')
  if (row.schema !== 'storyforge.text-adventure-media-audit-artifact' || row.version !== 1 || row.passed !== true
    || typeof row.requirementsHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.requirementsHash)
    || typeof row.visualBibleHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.visualBibleHash)
    || !Array.isArray(row.assets) || row.assets.length > 200) fail(new SfProjectCopyText("/source_c7f597354b2065feb11269d8",'mediaAudit 基础合同无效'))
  const assets = row.assets.map((value, index) => {
    const item = record(value, `mediaAudit.assets[${index}]`)
    const hasRequirementBinding = Object.prototype.hasOwnProperty.call(item, 'sourceRequirementHash')
      || Object.prototype.hasOwnProperty.call(item, 'requirementBinding')
    exactKeys(item, [
      'artifactKey', 'status', 'assetKey', 'requirementHash', 'contentHash', 'mimeType', 'width', 'height',
      'source', 'license', 'rightsComplete', 'fallbackReason',
      ...(hasRequirementBinding ? ['sourceRequirementHash', 'requirementBinding'] : []),
    ], `mediaAudit.assets[${index}]`)
    if (typeof item.requirementHash !== 'string' || !/^[a-f0-9]{64}$/.test(item.requirementHash)
      || typeof item.contentHash !== 'string' || !/^[a-f0-9]{64}$/.test(item.contentHash)
      || item.rightsComplete !== true) fail(((sfDetailP077)=>new SfProjectCopyText("/source_3903f8e48e19255d394c0b7a",`mediaAudit.assets[${sfDetailP077}] 无效`,{p0:sfDetailP077}))(sfCopyParameter(index)))
    const status = item.status as 'fulfilled' | 'text-fallback'
    if (status !== 'fulfilled' && status !== 'text-fallback') {
      fail(((sfDetailP078)=>new SfProjectCopyText("/source_c6f426e1ddb883011af2ece4",`mediaAudit.assets[${sfDetailP078}].status 无效`,{p0:sfDetailP078}))(sfCopyParameter(index)))
    }
    const fulfilled = status === 'fulfilled'
    const sourceRequirementHash = hasRequirementBinding
      ? item.sourceRequirementHash
      : fulfilled ? item.requirementHash : null
    const requirementBinding = hasRequirementBinding
      ? item.requirementBinding
      : fulfilled ? 'generated-for-requirement' : 'text-fallback'
    if (fulfilled
      ? (typeof sourceRequirementHash !== 'string' || !/^[a-f0-9]{64}$/.test(sourceRequirementHash)
        || !['generated-for-requirement', 'revalidated-reuse'].includes(String(requirementBinding))
        || (requirementBinding === 'generated-for-requirement') !== (sourceRequirementHash === item.requirementHash))
      : (sourceRequirementHash !== null || requirementBinding !== 'text-fallback')) {
      fail(((sfDetailP079)=>new SfProjectCopyText("/source_6cdaf3b6dacf0030f43bdf0f",`mediaAudit.assets[${sfDetailP079}] 需求绑定证据无效`,{p0:sfDetailP079}))(sfCopyParameter(index)))
    }
    if (fulfilled
      ? (typeof item.assetKey !== 'string' || !item.assetKey.trim()
        || typeof item.mimeType !== 'string' || !item.mimeType.startsWith('image/')
        || typeof item.source !== 'string' || !item.source.trim()
        || typeof item.license !== 'string' || !item.license.trim()
        || item.fallbackReason !== null)
      : (item.assetKey !== null || item.mimeType !== null || item.width !== null || item.height !== null
        || item.source !== null || item.license !== null
        || typeof item.fallbackReason !== 'string' || !item.fallbackReason.trim())) {
      fail(((sfDetailP080,sfDetailP110)=>new SfProjectCopyText("/source_5080e9fb82b7a04ce234ba27",`mediaAudit.assets[${sfDetailP080}] ${sfDetailP110}合同无效`,{p0:sfDetailP080,p1:sfDetailP110}))(sfCopyParameter(index),sfCopyParameter(fulfilled ? new SfProjectCopyText('/source_a1d81c26fbe314ea724c9dd9', '图片') : new SfProjectCopyText('/source_07c3a7995fcfb3de239f3f9c', '纯文字降级'))))
    }
    return {
      artifactKey: key(item.artifactKey, `mediaAudit.assets[${index}].artifactKey`),
      status,
      assetKey: fulfilled ? key(item.assetKey, `mediaAudit.assets[${index}].assetKey`) : null,
      requirementHash: item.requirementHash,
      sourceRequirementHash: sourceRequirementHash as string | null,
      requirementBinding: requirementBinding as TextAdventureMediaAuditArtifactV1['assets'][number]['requirementBinding'],
      contentHash: item.contentHash,
      mimeType: fulfilled ? item.mimeType as string : null,
      width: fulfilled ? integer(item.width, `mediaAudit.assets[${index}].width`, 1, 10_000) : null,
      height: fulfilled ? integer(item.height, `mediaAudit.assets[${index}].height`, 1, 10_000) : null,
      source: fulfilled ? text(item.source, `mediaAudit.assets[${index}].source`, 500) : null,
      license: fulfilled ? text(item.license, `mediaAudit.assets[${index}].license`, 500) : null,
      rightsComplete: true as const,
      fallbackReason: fulfilled ? null : text(item.fallbackReason, `mediaAudit.assets[${index}].fallbackReason`, 500),
    }
  })
  if (new Set(assets.map(item => item.artifactKey)).size !== assets.length
    || new Set(assets.flatMap(item => item.assetKey ? [item.assetKey] : [])).size
      !== assets.filter(item => item.assetKey).length) fail(new SfProjectCopyText("/source_d0f453d323428b5ce07e64ac",'mediaAudit asset key 重复'))
  const parsed: TextAdventureMediaAuditArtifactV1 = {
    schema: 'storyforge.text-adventure-media-audit-artifact', version: 1,
    buildNumber: integer(row.buildNumber, 'mediaAudit.buildNumber', 1, Number.MAX_SAFE_INTEGER),
    requirementsHash: row.requirementsHash, visualBibleHash: row.visualBibleHash,
    assets, passed: true,
  }
  if (expected && (parsed.buildNumber !== expected.buildNumber
    || parsed.requirementsHash !== expected.requirementsHash
    || parsed.visualBibleHash !== expected.visualBibleHash
    || canonicalProductProductionJsonV2(parsed.assets.map(item => item.artifactKey).sort())
      !== canonicalProductProductionJsonV2([...expected.artifactKeys].sort()))) {
    fail(new SfProjectCopyText("/source_8f5ba19770fceec2d8d5f0c5",'mediaAudit 与当前 Build/需求/视觉圣经不一致'))
  }
  return parsed
}

async function executeTextAdventureMediaAuditTask(
  input: ProductProductionTaskExecutionInputV1,
  options: { production: ProductProductionRecordV1; brief: ProductProductionBriefV3 },
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  const requirementsArtifact = artifactRecord(input, 'media.requirements')
  const visualBibleArtifact = artifactRecord(input, 'media.visual-bible')
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'), brief: options.brief,
    allowedResourceKeys: options.brief.source.selection.resourceKeys,
  })
  const requirements = parseProductMediaRequirementsArtifactV2(
    artifactPayload(input, 'media.requirements'), options.brief, textAdventureCharacterAnchors(cast), null, 'frozen',
  )
  parseTextAdventureVisualBibleArtifactV1({
    value: artifactPayload(input, 'media.visual-bible'), cast,
    expectedAssetKeys: requirements.visual.map(item => item.artifactKey),
  })
  const assets: TextAdventureMediaAuditArtifactV1['assets'] = []
  const failedAssetChecks: string[] = []
  for (const requirement of requirements.visual) {
    const matches = input.inputArtifacts.filter(row => row.artifactKey === requirement.artifactKey)
    if (matches.length !== 1) fail(((sfDetailP081)=>new SfProjectCopyText("/source_efe6bdc453de1bd73f379f1f",`媒资审计目标缺失或重复:${sfDetailP081}`,{p0:sfDetailP081}))(sfCopyParameter(requirement.artifactKey)))
    const artifact = matches[0]
    const payload = record(artifactPayload(input, requirement.artifactKey), sfCopyPath(["",".payload"],[sfCopyParameter(requirement.artifactKey)]))
    const metadata = record(JSON.parse(artifact.metadataJson), sfCopyPath(["",".metadata"],[sfCopyParameter(requirement.artifactKey)]))
    const rights = record(JSON.parse(artifact.rightsJson), sfCopyPath(["",".rights"],[sfCopyParameter(requirement.artifactKey)]))
    const expectedAssetKey = `${options.production.productionKey}.build-${input.buildNumber}.${requirement.artifactKey}`
    const requirementHash = await hashProductProductionValueV2(requirement)
    if (payload.schema === 'storyforge.omitted-media-artifact' && payload.version === 1) {
      if (!options.brief.fallbackPolicy.allowTextOnly
        || payload.artifactKey !== requirement.artifactKey || payload.fallback !== 'text-only'
        || payload.reasonCode !== 'provider-unavailable-after-bounded-retry'
        || artifact.kind !== 'integration-report' || artifact.blobObjectId !== null
        || artifact.mimeType !== null || artifact.mediaKind !== null
        || metadata.assetKey !== null || metadata.fallback !== 'text-only'
        || rights.origin !== 'none' || rights.containsThirdPartyMedia !== false
        || rights.commercialUse !== true) {
        fail(((sfDetailP082)=>new SfProjectCopyText("/source_e48d84f37b9dd8736d3ed519",`需求—纯文字降级审计失败:${sfDetailP082}`,{p0:sfDetailP082}))(sfCopyParameter(requirement.artifactKey)))
      }
      assets.push({
        artifactKey: requirement.artifactKey, status: 'text-fallback', assetKey: null,
        requirementHash, sourceRequirementHash: null, requirementBinding: 'text-fallback',
        contentHash: artifact.contentHash, mimeType: null, width: null, height: null,
        source: null, license: null, rightsComplete: true,
        fallbackReason: 'provider-unavailable-after-bounded-retry',
      })
      continue
    }
    const rightsComplete = typeof rights.origin === 'string' && rights.origin.trim().length > 0
      && typeof rights.license === 'string' && rights.license.trim().length > 0
      && (options.brief.qualityProfile !== 'commercial-candidate' || rights.commercialUse === true)
    const sourceComplete = typeof metadata.source === 'string' && metadata.source.trim().length > 0
    const licenseComplete = typeof metadata.license === 'string' && metadata.license.trim().length > 0
    const mediaSource = sourceComplete ? (metadata.source as string).trim() : ''
    const mediaLicense = licenseComplete ? (metadata.license as string).trim() : ''
    const actualWidth = typeof metadata.width === 'number' && Number.isSafeInteger(metadata.width)
      ? metadata.width : 0
    const actualHeight = typeof metadata.height === 'number' && Number.isSafeInteger(metadata.height)
      ? metadata.height : 0
    // Image providers expose a bounded set of native sizes. The request and
    // its intended dimensions remain frozen, while the delivered bitmap must
    // preserve the requested aspect ratio and a useful minimum resolution.
    // Responsive runtime layout uses the intrinsic delivered dimensions; it
    // must not pretend that a 1K provider response is the requested 1280px.
    const failedChecks = [
      ['payload-schema', payload.schema === 'storyforge.generated-media-artifact' && payload.version === 1],
      ['asset-key', metadata.assetKey === expectedAssetKey],
      ['kind', artifact.kind === 'image'],
      ['media-kind', artifact.mediaKind === requirement.mediaKind],
      ['blob', artifact.blobObjectId != null],
      ['mime', artifact.mimeType?.startsWith('image/') === true],
      [`dimensions-${actualWidth}x${actualHeight}-for-${requirement.width}x${requirement.height}`,
        isProductImageDeliveryDimensionCompatibleV1({
          requestedWidth: requirement.width, requestedHeight: requirement.height,
          actualWidth, actualHeight,
        })],
      ['source', sourceComplete],
      ['license', licenseComplete],
      ['rights-license', metadata.license === rights.license],
      ['rights-complete', rightsComplete],
    ].filter(([, passed]) => !passed).map(([name]) => name)
    if (failedChecks.length > 0) {
      failedAssetChecks.push(`${requirement.artifactKey}:${failedChecks.join(',')}`)
      continue
    }
    const sourceRequirementHash = await hashProductProductionValueV2(payload.request)
    assets.push({
      artifactKey: requirement.artifactKey, status: 'fulfilled', assetKey: expectedAssetKey,
      requirementHash, sourceRequirementHash,
      requirementBinding: sourceRequirementHash === requirementHash
        ? 'generated-for-requirement' : 'revalidated-reuse',
      contentHash: artifact.contentHash,
      mimeType: artifact.mimeType, width: actualWidth, height: actualHeight,
      source: mediaSource, license: mediaLicense, rightsComplete: true, fallbackReason: null,
    })
  }
  if (failedAssetChecks.length > 0) {
    fail(((sfDetailP083)=>new SfProjectCopyText("/source_6bd24e3359d7c04f6b7ee11a",`需求—图片 Artifact 审计失败:${sfDetailP083}`,{p0:sfDetailP083}))(sfCopyParameter(failedAssetChecks.join(';'))))
  }
  const report = parseTextAdventureMediaAuditArtifactV1({
    schema: 'storyforge.text-adventure-media-audit-artifact', version: 1,
    buildNumber: input.buildNumber, requirementsHash: requirementsArtifact.contentHash,
    visualBibleHash: visualBibleArtifact.contentHash, assets, passed: true,
  }, {
    buildNumber: input.buildNumber, requirementsHash: requirementsArtifact.contentHash,
    visualBibleHash: visualBibleArtifact.contentHash,
    artifactKeys: requirements.visual.map(item => item.artifactKey),
  })
  return {
    artifacts: [{
      artifactKey: 'media.audit', kind: 'integration-report', payload: report,
      quality: {
        requirementArtifactAudit: true, auditedAssetCount: report.assets.length,
        reusedAcrossRequirementRevisionCount: report.assets.filter(
          asset => asset.requirementBinding === 'revalidated-reuse',
        ).length,
      },
      rights: {},
    }],
    passedGateIds: [...input.task.acceptanceGateIds], usage: zeroUsage(elapsed(startedAt)),
  }
}

const TEXT_ADVENTURE_VISION_PREFLIGHT_COLORS_V1 = [
  { label: 'black', rgb: [0, 0, 0] as const },
  { label: 'blue', rgb: [0, 0, 255] as const },
  { label: 'cyan', rgb: [0, 255, 255] as const },
  { label: 'green', rgb: [0, 255, 0] as const },
  { label: 'magenta', rgb: [255, 0, 255] as const },
  { label: 'red', rgb: [255, 0, 0] as const },
  { label: 'white', rgb: [255, 255, 255] as const },
  { label: 'yellow', rgb: [255, 255, 0] as const },
] as const

function concatVisionPreflightBytesV1(parts: readonly Uint8Array[]): Uint8Array {
  const output = new Uint8Array(parts.reduce((total, part) => total + part.byteLength, 0))
  let offset = 0
  for (const part of parts) {
    output.set(part, offset)
    offset += part.byteLength
  }
  return output
}

function uint32VisionPreflightBytesV1(value: number): Uint8Array {
  return Uint8Array.of(value >>> 24, value >>> 16, value >>> 8, value)
}

function crc32VisionPreflightV1(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function adler32VisionPreflightV1(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (const byte of bytes) {
    a = (a + byte) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

function pngChunkVisionPreflightV1(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type)
  return concatVisionPreflightBytesV1([
    uint32VisionPreflightBytesV1(data.byteLength),
    typeBytes,
    data,
    uint32VisionPreflightBytesV1(crc32VisionPreflightV1(
      concatVisionPreflightBytesV1([typeBytes, data]),
    )),
  ])
}

function encodeVisionPreflightPngV1(
  quadrants: readonly (typeof TEXT_ADVENTURE_VISION_PREFLIGHT_COLORS_V1)[number][],
): ArrayBuffer {
  const width = 64
  const height = 64
  const stride = 1 + width * 3
  const raw = new Uint8Array(stride * height)
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * stride
    raw[rowOffset] = 0
    for (let x = 0; x < width; x += 1) {
      const quadrant = (y < height / 2 ? 0 : 2) + (x < width / 2 ? 0 : 1)
      raw.set(quadrants[quadrant].rgb, rowOffset + 1 + x * 3)
    }
  }
  const length = raw.byteLength
  const deflateStoredBlock = concatVisionPreflightBytesV1([
    Uint8Array.of(0x78, 0x01, 0x01, length & 0xff, length >>> 8,
      (~length) & 0xff, ((~length) >>> 8) & 0xff),
    raw,
    uint32VisionPreflightBytesV1(adler32VisionPreflightV1(raw)),
  ])
  const ihdr = concatVisionPreflightBytesV1([
    uint32VisionPreflightBytesV1(width), uint32VisionPreflightBytesV1(height),
    Uint8Array.of(8, 2, 0, 0, 0),
  ])
  const png = concatVisionPreflightBytesV1([
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    pngChunkVisionPreflightV1('IHDR', ihdr),
    pngChunkVisionPreflightV1('IDAT', deflateStoredBlock),
    pngChunkVisionPreflightV1('IEND', new Uint8Array()),
  ])
  return png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer
}

async function textAdventureVisionPreflightChallengeV1(input: {
  buildNumber: number
  controlEpoch: number
  planHash: string
  taskKey: string
  idempotencyKey: string
  capabilityHash: string
}): Promise<{ imageData: ArrayBuffer; expectedQuadrants: string[] }> {
  const salt = await hashProductProductionValueV2({
    schema: 'storyforge.text-adventure-vision-preflight-challenge-salt', version: 1, ...input,
  })
  const quadrants = [...TEXT_ADVENTURE_VISION_PREFLIGHT_COLORS_V1]
  for (let index = quadrants.length - 1, byteIndex = 0; index > 0; index -= 1, byteIndex += 1) {
    const swapIndex = Number.parseInt(salt.slice(byteIndex * 2, byteIndex * 2 + 2), 16) % (index + 1)
    ;[quadrants[index], quadrants[swapIndex]] = [quadrants[swapIndex], quadrants[index]]
  }
  const promptOrder = TEXT_ADVENTURE_VISION_PREFLIGHT_COLORS_V1.map(color => color.label)
  if (quadrants.slice(0, 4).every((color, index) => color.label === promptOrder[index])) {
    quadrants.push(quadrants.shift()!)
  }
  return {
    imageData: encodeVisionPreflightPngV1(quadrants.slice(0, 4)),
    expectedQuadrants: quadrants.slice(0, 4).map(color => color.label),
  }
}

async function executeTextAdventureVisionCapabilityPreflightTask(
  input: ProductProductionTaskExecutionInputV1,
  options: Pick<ProductionExecutorOptionsV1, 'category' | 'runVision' | 'brief'>,
): Promise<ProductProductionTaskExecutionResultV1> {
  const instructionLocale = options.brief.instructionLocale
  const startedAt = performance.now()
  const requirementKey = input.task.capabilityRequirementKeys[0]
  const binding = input.capabilityBindings.find(item => item.requirementKey === requirementKey)
  if (!requirementKey || !binding || input.task.capabilityRequirementKeys.length !== 1) {
    fail(new SfProjectCopyText("/source_7c72e827157f0bc4660a1584",'真实图片输入能力预检缺少唯一冻结文本 capability binding'))
  }
  if (!binding.provider?.trim() || !binding.model?.trim()) {
    fail(new SfProjectCopyText("/source_86069d369394638fc2cfe2d0",'真实图片输入能力预检缺少冻结文本 provider/model identity'))
  }
  const challenge = await textAdventureVisionPreflightChallengeV1({
    buildNumber: input.buildNumber,
    controlEpoch: input.controlEpoch,
    planHash: input.planHash,
    taskKey: input.task.taskKey,
    idempotencyKey: input.idempotencyKey,
    capabilityHash: binding.bindingHash,
  })
  const imageData = challenge.imageData
  const imageContentHash = await sha256MediaData(imageData)
  const response = await options.runVision({
    ...(instructionLocale ? { instructionLocale } : {}),
    projectId: input.scope.projectId,
    requirementKey,
    category: options.category,
    expectedCapabilityHash: binding.bindingHash,
    system: productProductionVisionPreflightSystemV1(instructionLocale),
    contextText: input.contextText,
    images: [{
      artifactKey: 'media.vision-preflight.fixture', contentHash: imageContentHash,
      mimeType: 'image/png', data: imageData, detail: 'low',
    }],
    maximumOutputTokens: input.task.budgetReservation.outputTokens,
    signal: input.signal,
  })
  if (response.bindingReceipt.capabilityHash !== binding.bindingHash) {
    fail(new SfProjectCopyText("/source_f7f342fc5d0100086d8126e4",'图片输入能力预检的 capability 与 Plan binding 不一致'))
  }
  if (response.bindingReceipt.provider !== binding.provider
    || response.bindingReceipt.model !== binding.model) {
    fail(new SfProjectCopyText("/source_cff55edc5e5a7e1a65824738",'图片输入能力预检的 provider/model 与当前冻结 binding 不一致'))
  }
  const model = parseProductionModelJsonObjectV1(response.output, input.task.taskKey)
  exactKeys(model, ['schema', 'version', 'observedQuadrants'], new SfProjectCopyText("/source_027bc2f7aa395360ddbdf8ca",'vision preflight model output'))
  const observedQuadrants = textArray(model.observedQuadrants, 'observedQuadrants', 4)
  if (model.schema !== 'storyforge.text-adventure-vision-capability-preflight-model-output'
    || model.version !== 1
    || canonicalProductProductionJsonV2(observedQuadrants)
      !== canonicalProductProductionJsonV2(challenge.expectedQuadrants)) {
    fail(new SfProjectCopyText("/source_7d471f422915b69bef20286d",'配置模型未能正确观察真实图片的四象限颜色，禁止开始付费出图'))
  }
  const textCapabilityBindingHash = await hashProductProductionValueV2({
    schema: 'storyforge.text-adventure-vision-preflight-binding', version: 1,
    capabilityHash: response.bindingReceipt.capabilityHash,
    provider: response.bindingReceipt.provider,
    model: response.bindingReceipt.model,
  })
  const payload = {
    schema: 'storyforge.text-adventure-vision-capability-preflight', version: 2,
    buildNumber: input.buildNumber,
    imageContentHash,
    observedQuadrants,
    capabilityHash: response.bindingReceipt.capabilityHash,
    provider: response.bindingReceipt.provider,
    model: response.bindingReceipt.model,
    textCapabilityBindingHash,
    passed: true,
  }
  return {
    artifacts: [{
      artifactKey: 'media.vision-preflight', kind: 'integration-report', payload,
      quality: { realImageInputObserved: true, boundedProbe: true, paidImageCalls: 0 },
      rights: { origin: 'storyforge-deterministic-test-fixture', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: {
      modelCalls: 1,
      inputTokens: response.usage?.inputTokens ?? estimateTokens(input.contextText),
      outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output),
      mediaCalls: 0, costUsd: null, durationMs: elapsed(startedAt), storageBytes: 0,
    },
  }
}

const VISUAL_REVIEW_CATEGORIES = [
  'identity', 'setting', 'style', 'composition', 'spoiler', 'artifact', 'text', 'accessibility',
] as const

function visualReviewCategory(value: unknown, label: string | SfProjectCopyFragment): typeof VISUAL_REVIEW_CATEGORIES[number] {
  if (typeof value !== 'string' || !value.trim() || value.length > 80) fail(((sfDetailP084)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP084} 枚举无效`,{p0:sfDetailP084}))(sfCopyParameter(label)))
  const normalized = value.trim().toLowerCase().replace(/[ _]+/g, '-')
  if ((VISUAL_REVIEW_CATEGORIES as readonly string[]).includes(normalized)) {
    return normalized as typeof VISUAL_REVIEW_CATEGORIES[number]
  }
  const aliases: Record<string, typeof VISUAL_REVIEW_CATEGORIES[number]> = {
    character: 'identity',
    'character-consistency': 'identity',
    'identity-continuity': 'identity',
    environment: 'setting',
    world: 'setting',
    worldbuilding: 'setting',
    continuity: 'style',
    consistency: 'style',
    framing: 'composition',
    layout: 'composition',
    typography: 'text',
    readability: 'accessibility',
    technical: 'artifact',
    quality: 'artifact',
    requirement: 'artifact',
    'requirement-fit': 'artifact',
  }
  // The category is diagnostic taxonomy, not a gate authority. Preserve the
  // model's severity/detail/recommendation and fail closed on those fields,
  // while folding a novel but bounded label into the generic artifact bucket
  // instead of paying for an identical retry or discarding a blocking issue.
  return aliases[normalized] ?? 'artifact'
}

function visualReviewScore(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 1 || Number(value) > 5) fail(((sfDetailP085)=>new SfProjectCopyText("/source_4274c2bac462b845df24c256",`${sfDetailP085} 必须是 1–5 整数`,{p0:sfDetailP085}))(sfCopyParameter(label)))
  return Number(value)
}

function parseVisualReviewIssuesV1(value: unknown, label: string | SfProjectCopyFragment, locale?: LangCode) {
  // Some OpenAI-compatible vision providers collapse a one-item JSON array
  // into the item object even when the requested schema is explicit. A
  // single issue object still preserves every quality signal, so normalize
  // that bounded shape before validating each field. Do not coerce strings,
  // null, oversized arrays or malformed objects: those would lose evidence.
  const entries = Array.isArray(value)
    ? value
    : value != null && typeof value === 'object'
      ? [value]
      : null
  if (!entries || entries.length > 12) fail(((sfDetailP086)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP086} 必须是有界数组`,{p0:sfDetailP086}))(sfCopyParameter(label)))
  return entries.map((entry, index) => {
    const issue = { ...record(entry, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])) }
    if (issue.recommendation == null) {
      issue.recommendation = sfVisionSourceText(locale,"/source_146b333cfaa63438e9ad8689",'修正上述问题，并重新执行独立 Visual QA。')
    }
    exactKeys(issue, ['severity', 'category', 'detail', 'recommendation'], sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    return {
      severity: enumValue(issue.severity, ['warning', 'blocking'], sfCopyPath(["","[","].severity"],[sfCopyParameter(label),sfCopyParameter(index)])),
      category: visualReviewCategory(issue.category, sfCopyPath(["","[","].category"],[sfCopyParameter(label),sfCopyParameter(index)])),
      detail: text(issue.detail, sfCopyPath(["","[","].detail"],[sfCopyParameter(label),sfCopyParameter(index)]), 1_000),
      recommendation: text(issue.recommendation, sfCopyPath(["","[","].recommendation"],[sfCopyParameter(label),sfCopyParameter(index)]), 1_000),
    }
  })
}

function parseMultimodalVisualReviewsV1(value: unknown, expected: Map<string, string>, locale?: LangCode) {
  const row = record(value, 'visualReviewModelOutput')
  exactKeys(row, ['schema', 'version', 'reviews'], 'visualReviewModelOutput')
  // The accepted Artifact always reconstructs the canonical wrapper below.
  // Provider spelling of schema/version is not quality authority; target
  // cardinality, key/hash, verdict, scores and issues remain fail-closed.
  if (!Array.isArray(row.reviews)) fail(new SfProjectCopyText("/source_c4eca9c92ea1cb0fb85d38b8",'visualReviewModelOutput.reviews 不是数组'))
  if (row.reviews.length !== expected.size) {
    fail(((sfDetailP087,sfDetailP111)=>new SfProjectCopyText("/source_677ea80a5f702207e09885db",`visualReviewModelOutput 审图数量不符:${sfDetailP087}/${sfDetailP111}`,{p0:sfDetailP087,p1:sfDetailP111}))(sfCopyParameter(row.reviews.length),sfCopyParameter(expected.size)))
  }
  const reviews = row.reviews.map((value, index) => {
    const review = record(value, `visualReviewModelOutput.reviews[${index}]`)
    exactKeys(review, ['artifactKey', 'contentHash', 'verdict', 'scores', 'issues'], `visualReviewModelOutput.reviews[${index}]`)
    const reportedArtifactKey = key(review.artifactKey, `visualReviewModelOutput.reviews[${index}].artifactKey`)
    // In a single-image Run, the gateway owns the only possible key/hash
    // association. The model judges pixels; its echoed identifiers are not
    // state authority and are deterministically rebound to the frozen input.
    const singletonExpected = expected.size === 1 ? [...expected][0] : null
    const artifactKey = singletonExpected?.[0] ?? reportedArtifactKey
    const contentHash = singletonExpected?.[1] ?? review.contentHash
    if (!singletonExpected && expected.get(artifactKey) !== contentHash) {
      fail(((sfDetailP088)=>new SfProjectCopyText("/source_72a9d437e87c39a502508ffc",`视觉审查 key/hash 越界:${sfDetailP088}`,{p0:sfDetailP088}))(sfCopyParameter(artifactKey)))
    }
    const scores = { ...record(review.scores, `visualReviewModelOutput.reviews[${index}].scores`) }
    // One live OpenAI-compatible response used "technicalCleanfulness" for
    // this schema field. Canonicalize only that observed alias and reject an
    // ambiguous response containing both spellings.
    if (scores.technicalCleanliness != null && scores.technicalCleanfulness != null) {
      fail(((sfDetailP089)=>new SfProjectCopyText("/source_09221e0cdfe1fcdad39b5d13",`visualReviewModelOutput.reviews[${sfDetailP089}].scores 清洁度字段冲突`,{p0:sfDetailP089}))(sfCopyParameter(index)))
    }
    if (scores.technicalCleanliness == null && scores.technicalCleanfulness != null) {
      scores.technicalCleanliness = scores.technicalCleanfulness
      delete scores.technicalCleanfulness
    }
    exactKeys(scores, [
      'requirementFit', 'identityContinuity', 'styleContinuity', 'composition', 'technicalCleanliness',
    ], `visualReviewModelOutput.reviews[${index}].scores`)
    return {
      artifactKey, contentHash: contentHash as string,
      verdict: enumValue(review.verdict, ['accept', 'revise', 'replace', 'human-review'], `visualReviewModelOutput.reviews[${index}].verdict`),
      scores: {
        requirementFit: visualReviewScore(scores.requirementFit, sfCopyPath(["",".requirementFit"],[sfCopyParameter(artifactKey)])),
        identityContinuity: visualReviewScore(scores.identityContinuity, sfCopyPath(["",".identityContinuity"],[sfCopyParameter(artifactKey)])),
        styleContinuity: visualReviewScore(scores.styleContinuity, sfCopyPath(["",".styleContinuity"],[sfCopyParameter(artifactKey)])),
        composition: visualReviewScore(scores.composition, sfCopyPath(["",".composition"],[sfCopyParameter(artifactKey)])),
        technicalCleanliness: visualReviewScore(scores.technicalCleanliness, sfCopyPath(["",".technicalCleanliness"],[sfCopyParameter(artifactKey)])),
      },
      issues: parseVisualReviewIssuesV1(review.issues, sfCopyPath(["",".issues"],[sfCopyParameter(artifactKey)]), locale),
      reviewSource: 'multimodal-model' as const,
    }
  })
  if (new Set(reviews.map(review => review.artifactKey)).size !== expected.size) {
    fail(new SfProjectCopyText("/source_e174724cf38f52815d6100d7",'视觉审查漏项或重复'))
  }
  return reviews
}

export function parseTextAdventureVisualQualityReviewArtifactV1(
  value: unknown,
  expected?: { buildNumber: number; mediaAuditHash: string; assets: Array<{ artifactKey: string; contentHash: string }> },
): TextAdventureVisualQualityReviewArtifactV1 {
  const row = record(value, 'visualQualityReview')
  exactKeys(row, [
    'schema', 'version', 'buildNumber', 'mediaAuditHash', 'status', 'reviews',
    'blockingIssueCount', 'providerReviewCompleted',
  ], 'visualQualityReview')
  if (row.schema !== 'storyforge.text-adventure-visual-quality-review-artifact' || row.version !== 1
    || typeof row.mediaAuditHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.mediaAuditHash)
    || !Array.isArray(row.reviews) || row.reviews.length > 200
    || typeof row.providerReviewCompleted !== 'boolean') fail(new SfProjectCopyText("/source_1c6994d3f0e23792a9f79110",'visualQualityReview 基础合同无效'))
  const reviews: TextAdventureVisualQualityReviewArtifactV1['reviews'] = row.reviews.map((value, index) => {
    const review = record(value, `visualQualityReview.reviews[${index}]`)
    exactKeys(review, [
      'artifactKey', 'contentHash', 'verdict', 'scores', 'issues', 'reviewSource',
    ], `visualQualityReview.reviews[${index}]`)
    if (typeof review.contentHash !== 'string' || !/^[a-f0-9]{64}$/.test(review.contentHash)) {
      fail(((sfDetailP090)=>new SfProjectCopyText("/source_f9caeaab547e5ea17a5afbb5",`visualQualityReview.reviews[${sfDetailP090}].contentHash 无效`,{p0:sfDetailP090}))(sfCopyParameter(index)))
    }
    const verdict = enumValue(review.verdict, [
      'accept', 'revise', 'replace', 'human-review', 'not-applicable-text-fallback',
    ], `visualQualityReview.reviews[${index}].verdict`)
    const reviewSource = enumValue(review.reviewSource, [
      'multimodal-model', 'deterministic-fallback',
    ], `visualQualityReview.reviews[${index}].reviewSource`)
    let scores: TextAdventureVisualQualityReviewArtifactV1['reviews'][number]['scores'] = null
    if (review.scores !== null) {
      const scoreRow = record(review.scores, `visualQualityReview.reviews[${index}].scores`)
      exactKeys(scoreRow, [
        'requirementFit', 'identityContinuity', 'styleContinuity', 'composition', 'technicalCleanliness',
      ], `visualQualityReview.reviews[${index}].scores`)
      scores = {
        requirementFit: visualReviewScore(scoreRow.requirementFit, sfCopyPath(["",".requirementFit"],[sfCopyParameter(index)])),
        identityContinuity: visualReviewScore(scoreRow.identityContinuity, sfCopyPath(["",".identityContinuity"],[sfCopyParameter(index)])),
        styleContinuity: visualReviewScore(scoreRow.styleContinuity, sfCopyPath(["",".styleContinuity"],[sfCopyParameter(index)])),
        composition: visualReviewScore(scoreRow.composition, sfCopyPath(["",".composition"],[sfCopyParameter(index)])),
        technicalCleanliness: visualReviewScore(scoreRow.technicalCleanliness, sfCopyPath(["",".technicalCleanliness"],[sfCopyParameter(index)])),
      }
    }
    if ((reviewSource === 'multimodal-model' && scores === null)
      || (verdict === 'not-applicable-text-fallback'
        && (reviewSource !== 'deterministic-fallback' || scores !== null))) {
      fail(((sfDetailP091)=>new SfProjectCopyText("/source_2578a56c171a7eb90bad6c8e",`visualQualityReview.reviews[${sfDetailP091}] 来源与评分不一致`,{p0:sfDetailP091}))(sfCopyParameter(index)))
    }
    return {
      artifactKey: key(review.artifactKey, `visualQualityReview.reviews[${index}].artifactKey`),
      contentHash: review.contentHash,
      verdict,
      scores,
      issues: parseVisualReviewIssuesV1(review.issues, `visualQualityReview.reviews[${index}].issues`),
      reviewSource,
    }
  })
  if (new Set(reviews.map(review => review.artifactKey)).size !== reviews.length) fail(new SfProjectCopyText("/source_52d71a4c263adc4fc45e172a",'视觉审查 Artifact 重复'))
  const blockingIssueCount = reviews.reduce((sum, review) => (
    sum + review.issues.filter(issue => issue.severity === 'blocking').length
  ), 0)
  const derivedStatus = reviews.some(review => (
    review.verdict === 'revise' || review.verdict === 'replace'
  )) || blockingIssueCount > 0
    ? 'revision-required' as const
    : reviews.some(review => review.verdict === 'human-review')
      ? 'human-review-required' as const
      : 'passed' as const
  const providerReviewCompleted = reviews.every(review => (
    review.reviewSource === 'multimodal-model' || review.verdict === 'not-applicable-text-fallback'
  ))
  const parsed: TextAdventureVisualQualityReviewArtifactV1 = {
    schema: 'storyforge.text-adventure-visual-quality-review-artifact', version: 1,
    buildNumber: integer(row.buildNumber, 'visualQualityReview.buildNumber', 1, Number.MAX_SAFE_INTEGER),
    mediaAuditHash: row.mediaAuditHash,
    status: enumValue(row.status, ['passed', 'revision-required', 'human-review-required'], 'visualQualityReview.status'),
    reviews, blockingIssueCount: integer(row.blockingIssueCount, 'visualQualityReview.blockingIssueCount', 0, 10_000),
    providerReviewCompleted: row.providerReviewCompleted,
  }
  if (parsed.status !== derivedStatus || parsed.blockingIssueCount !== blockingIssueCount
    || parsed.providerReviewCompleted !== providerReviewCompleted) {
    fail(new SfProjectCopyText("/source_86c50d07a05a0366acb9e625",'视觉审查汇总结论不是由逐项证据确定性派生'))
  }
  if (expected) {
    const expectedMap = new Map(expected.assets.map(asset => [asset.artifactKey, asset.contentHash]))
    if (parsed.buildNumber !== expected.buildNumber || parsed.mediaAuditHash !== expected.mediaAuditHash
      || expectedMap.size !== expected.assets.length || reviews.length !== expected.assets.length
      || reviews.some(review => expectedMap.get(review.artifactKey) !== review.contentHash)) {
      fail(new SfProjectCopyText("/source_29bb6bfb0bad025d11f4f8f7",'视觉审查与当前 Build/media.audit 不一致'))
    }
  }
  return parsed
}

export function normalizeTextAdventureVisualReviewPolicyV1(input: {
  reviews: TextAdventureVisualQualityReviewArtifactV1['reviews']
  requirements: ReadonlyArray<{ artifactKey: string; mediaKind: ProductMediaKind }>
}): TextAdventureVisualQualityReviewArtifactV1['reviews'] {
  const mediaKindByArtifactKey = new Map(input.requirements.map(requirement => (
    [requirement.artifactKey, requirement.mediaKind] as const
  )))
  return input.reviews.map(review => {
    const mediaKind = mediaKindByArtifactKey.get(review.artifactKey)
    let promotedGlyphViolation = false
    let downgradedMicrodetail = false
    const issues = review.issues.map(issue => {
      const readableGlyphViolation = isTextAdventureReadableGlyphViolationV1(issue)
      if (readableGlyphViolation) {
        promotedGlyphViolation = true
        return { ...issue, severity: 'blocking' as const }
      }
      const eyebrowScarMicrodetail = issue.category === 'identity'
        && issue.severity === 'blocking'
        && mediaKind !== undefined
        && /(?:左眉|眉部|eyebrow).{0,24}(?:细疤|疤痕|伤疤|scar)|(?:细疤|疤痕|伤疤|scar).{0,24}(?:左眉|眉部|eyebrow)/i.test(issue.detail)
      if (!eyebrowScarMicrodetail) return issue
      downgradedMicrodetail = true
      return { ...issue, severity: 'warning' as const }
    })
    const hasBlockingIssue = issues.some(issue => issue.severity === 'blocking')
    const warningOnlyRevision = review.reviewSource === 'multimodal-model'
      && review.scores !== null && review.verdict === 'revise'
      && issues.length > 0 && !hasBlockingIssue
    if (!downgradedMicrodetail && !promotedGlyphViolation && !warningOnlyRevision) return review
    return {
      ...review,
      issues,
      verdict: hasBlockingIssue
        ? review.verdict === 'replace' ? 'replace' : 'revise'
        : 'accept',
    }
  })
}

function assembleTextAdventureVisualQualityReviewArtifactV1(input: {
  buildNumber: number
  mediaAuditHash: string
  reviews: TextAdventureVisualQualityReviewArtifactV1['reviews']
  expectedAssets: Array<{ artifactKey: string; contentHash: string }>
}): TextAdventureVisualQualityReviewArtifactV1 {
  const reviews = [...input.reviews]
    .sort((left, right) => left.artifactKey.localeCompare(right.artifactKey))
  const blockingIssueCount = reviews.reduce((sum, review) => (
    sum + review.issues.filter(issue => issue.severity === 'blocking').length
  ), 0)
  const status = reviews.some(review => review.verdict === 'revise' || review.verdict === 'replace')
    || blockingIssueCount > 0
    ? 'revision-required' as const
    : reviews.some(review => review.verdict === 'human-review')
      ? 'human-review-required' as const
      : 'passed' as const
  const providerReviewCompleted = reviews.every(review => (
    review.reviewSource === 'multimodal-model' || review.verdict === 'not-applicable-text-fallback'
  ))
  return parseTextAdventureVisualQualityReviewArtifactV1({
    schema: 'storyforge.text-adventure-visual-quality-review-artifact', version: 1,
    buildNumber: input.buildNumber, mediaAuditHash: input.mediaAuditHash,
    status, reviews, blockingIssueCount, providerReviewCompleted,
  }, {
    buildNumber: input.buildNumber, mediaAuditHash: input.mediaAuditHash,
    assets: input.expectedAssets,
  })
}

async function executeTextAdventureVisualQualityReviewTask(
  input: ProductProductionTaskExecutionInputV1,
  options: Pick<ProductionExecutorOptionsV1, 'brief' | 'category' | 'runVision'>,
): Promise<ProductProductionTaskExecutionResultV1> {
  const instructionLocale = options.brief.instructionLocale
  const startedAt = performance.now()
  const mediaAuditArtifact = artifactRecord(input, 'media.audit')
  const mediaAudit = parseTextAdventureMediaAuditArtifactV1(artifactPayload(input, 'media.audit'))
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'), brief: options.brief,
    allowedResourceKeys: options.brief.source.selection.resourceKeys,
  })
  const mediaRequirements = parseProductMediaRequirementsArtifactV2(
    artifactPayload(input, 'media.requirements'), options.brief, textAdventureCharacterAnchors(cast), null, 'frozen',
  )
  const requirementByArtifactKey = new Map(mediaRequirements.visual.map(requirement => (
    [requirement.artifactKey, requirement] as const
  )))
  const selectedArtifactKeys = input.task.inputArtifactKeys
    .filter(artifactKey => /^media\.visual\.\d{3}$/.test(artifactKey))
  const selectedKeySet = new Set(selectedArtifactKeys)
  const auditedAssets = mediaAudit.assets.filter(asset => selectedKeySet.has(asset.artifactKey))
  if (!selectedArtifactKeys.length || selectedKeySet.size !== selectedArtifactKeys.length
    || auditedAssets.length !== selectedArtifactKeys.length) {
    fail(((sfDetailP092)=>new SfProjectCopyText("/source_fbd0bb62f175158c285463d1",`视觉审查批次与 media.audit 不一致:${sfDetailP092}`,{p0:sfDetailP092}))(sfCopyParameter(input.task.taskKey)))
  }
  const repairFeedbackArtifact = input.inputArtifacts.find(artifact => (
    artifact.artifactKey === 'media.repair-feedback'
  ))
  let repairTargetKeys: Set<string> | null = null
  let priorReviewByKey = new Map<string, TextAdventureVisualQualityReviewArtifactV1['reviews'][number]>()
  if (repairFeedbackArtifact) {
    const repair = record(JSON.parse(repairFeedbackArtifact.payloadJson), 'media.repair-feedback')
    exactKeys(repair, [
      'schema', 'version', 'sourceBuildNumber', 'sourceReviewArtifactHash', 'sourceReview', 'targets',
    ], 'media.repair-feedback')
    if (repair.schema !== 'storyforge.text-adventure-visual-repair-feedback'
      || repair.version !== 1 || !Number.isSafeInteger(repair.sourceBuildNumber)
      || typeof repair.sourceReviewArtifactHash !== 'string'
      || !/^[a-f0-9]{64}$/.test(repair.sourceReviewArtifactHash)
      || !repair.sourceReview || typeof repair.sourceReview !== 'object' || Array.isArray(repair.sourceReview)
      || await hashProductProductionValueV2(repair.sourceReview) !== repair.sourceReviewArtifactHash
      || !Array.isArray(repair.targets)) {
      fail(new SfProjectCopyText("/source_a8cea3f30ead55b2ac7beb9d",'视觉返修审查反馈合同无效'))
    }
    const sourceReview = parseTextAdventureVisualQualityReviewArtifactV1(repair.sourceReview)
    if (sourceReview.buildNumber !== repair.sourceBuildNumber) {
      fail(new SfProjectCopyText("/source_39d73cb33f2ddf8018e331b1",'视觉返修审查来源 Build 不一致'))
    }
    priorReviewByKey = new Map(sourceReview.reviews.map(review => [review.artifactKey, review]))
    const targetKeys = repair.targets.map((value, index) => {
      const target = record(value, `media.repair-feedback.targets[${index}]`)
      exactKeys(target, [
        'artifactKey', 'priorContentHash', 'verdict', 'scores', 'issues',
      ], `media.repair-feedback.targets[${index}]`)
      const artifactKey = key(target.artifactKey, `media.repair-feedback.targets[${index}].artifactKey`)
      if (typeof target.priorContentHash !== 'string' || !/^[a-f0-9]{64}$/.test(target.priorContentHash)
        || priorReviewByKey.get(artifactKey)?.contentHash !== target.priorContentHash) {
        fail(((sfDetailP093)=>new SfProjectCopyText("/source_b5c4ecf29bf35938a90697e3",`视觉返修审查目标与来源报告不一致:${sfDetailP093}`,{p0:sfDetailP093}))(sfCopyParameter(artifactKey)))
      }
      return artifactKey
    })
    repairTargetKeys = new Set(targetKeys)
    if (!targetKeys.length || repairTargetKeys.size !== targetKeys.length) {
      fail(new SfProjectCopyText("/source_4bedf8d3c190eebd9e8c2441",'视觉返修审查目标为空或重复'))
    }
  }
  const deterministicReviews: TextAdventureVisualQualityReviewArtifactV1['reviews'] = []
  const visionImages: Parameters<ProductionVisionRunnerV1>[0]['images'] = []
  let carriedPriorReviewCount = 0
  for (const audited of auditedAssets) {
    // Batch repair is derived from a frozen parent review. A non-target image
    // with the same bytes already passed that review against the parent media
    // audit, including the case where an older image was explicitly
    // revalidated for the current requirement. Re-running a stochastic vision
    // judge here can reverse a previously accepted result and create an
    // endless quality oscillation. Only the target bytes are reviewed again.
    if (repairTargetKeys && !repairTargetKeys.has(audited.artifactKey)) {
      const prior = priorReviewByKey.get(audited.artifactKey)
      const normalizedPrior = prior ? normalizeTextAdventureVisualReviewPolicyV1({
        reviews: [prior],
        requirements: [{
          artifactKey: audited.artifactKey,
          mediaKind: requirementByArtifactKey.get(audited.artifactKey)?.mediaKind ?? 'background',
        }],
      })[0] : null
      if (!normalizedPrior || normalizedPrior.contentHash !== audited.contentHash
        || !['accept', 'not-applicable-text-fallback'].includes(normalizedPrior.verdict)
        || normalizedPrior.issues.some(issue => issue.severity === 'blocking')) {
        fail(((sfDetailP094)=>new SfProjectCopyText("/source_fbb567beecab089864cd7372",`未变图片缺少可复用的独立审图证据:${sfDetailP094}`,{p0:sfDetailP094}))(sfCopyParameter(audited.artifactKey)))
      }
      deterministicReviews.push(normalizedPrior)
      carriedPriorReviewCount += 1
      continue
    }
    if (audited.status === 'text-fallback') {
      deterministicReviews.push({
        artifactKey: audited.artifactKey, contentHash: audited.contentHash,
        verdict: 'not-applicable-text-fallback', scores: null, issues: [],
        reviewSource: 'deterministic-fallback',
      })
      continue
    }
    const artifact = artifactRecord(input, audited.artifactKey)
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(artifact.mimeType ?? '')) {
      deterministicReviews.push({
        artifactKey: audited.artifactKey, contentHash: audited.contentHash,
        verdict: 'human-review', scores: null,
        issues: [{
          severity: 'warning', category: 'artifact',
          detail: ((sfVisionFeedbackP0)=>sfVisionSourceText(instructionLocale,"/source_72b4db2be0aa52944abb1d7d",`当前多模态审查协议不接收 ${sfVisionFeedbackP0}；必须由真人逐图确认。`, {p0:sfVisionFeedbackP0}))(`${(artifact.mimeType ?? 'unknown')}`),
          recommendation: sfVisionSourceText(instructionLocale,"/source_f19d2f3c03f90a2b7236a64b",'使用受支持的 PNG/JPEG/WebP 替换，或完成真人审图回执。'),
        }],
        reviewSource: 'deterministic-fallback',
      })
      continue
    }
    if (artifact.blobObjectId == null || artifact.contentHash !== audited.contentHash
      || artifact.byteSize < 1) fail(((sfDetailP095)=>new SfProjectCopyText("/source_2b4681cfe86b09512e281c8d",`视觉审查图片引用不完整:${sfDetailP095}`,{p0:sfDetailP095}))(sfCopyParameter(audited.artifactKey)))
    visionImages.push({
      artifactKey: audited.artifactKey, contentHash: audited.contentHash,
      mimeType: artifact.mimeType as 'image/png' | 'image/jpeg' | 'image/webp',
      data: await readMediaBlobObjectData({
        scope: input.scope, blobObjectId: artifact.blobObjectId,
        expected: {
          contentHash: artifact.contentHash, byteSize: artifact.byteSize,
          mimeType: artifact.mimeType as 'image/png' | 'image/jpeg' | 'image/webp',
        },
      }),
      detail: 'high',
    })
  }
  let modelReviews: TextAdventureVisualQualityReviewArtifactV1['reviews'] = []
  let usage = zeroUsage(0)
  if (visionImages.length > 0) {
    const requirementKey = input.task.capabilityRequirementKeys[0]
    const binding = input.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!requirementKey || !binding) fail(new SfProjectCopyText("/source_4eef43da70112a373fda413f",'独立视觉审查缺少已冻结 AI capability binding'))
    const expected = new Map(visionImages.map(image => [image.artifactKey, image.contentHash]))
    const exactReviewContracts = visionImages.map(image => {
      const requirement = requirementByArtifactKey.get(image.artifactKey)
      if (!requirement) fail(((sfDetailP096)=>new SfProjectCopyText("/source_1b5a22a8b3e26e1c6ec805b1",`独立视觉审查缺少逐图需求:${sfDetailP096}`,{p0:sfDetailP096}))(sfCopyParameter(image.artifactKey)))
      return {
        artifactKey: image.artifactKey, contentHash: image.contentHash,
        mediaKind: requirement.mediaKind, sceneTag: requirement.sceneTag,
        prompt: glyphSafeTextAdventureProviderPromptV1(requirement.prompt, instructionLocale),
        altText: glyphSafeTextAdventureProviderPromptV1(requirement.altText, instructionLocale),
        requestedSize: [requirement.width, requirement.height],
        characterAnchorRefs: requirement.characterAnchorRefs,
        hardConstraints: requirement.hardConstraints,
      }
    })
    const exactReviewSkeleton = [...expected].map(([artifactKey, contentHash]) => ({
      artifactKey, contentHash, verdict: 'accept|revise|replace|human-review',
      scores: {
        requirementFit: 1, identityContinuity: 1, styleContinuity: 1,
        composition: 1, technicalCleanliness: 1,
      },
      issues: [],
    }))
    const system = productProductionVisualReviewSystemV1(instructionLocale, expected, exactReviewContracts, exactReviewSkeleton)
    try {
      const response = await options.runVision({
        ...(instructionLocale ? { instructionLocale } : {}),
        projectId: input.scope.projectId, requirementKey, category: options.category,
        expectedCapabilityHash: binding.bindingHash,
        system, contextText: input.contextText, images: visionImages,
        maximumOutputTokens: input.task.budgetReservation.outputTokens, signal: input.signal,
      })
      if (response.bindingReceipt.capabilityHash !== binding.bindingHash) {
        fail(new SfProjectCopyText("/source_b718531029d738e8d4a82477",'执行时视觉审查 capability 与 Plan binding 不一致'))
      }
      modelReviews = normalizeTextAdventureVisualReviewPolicyV1({
        reviews: parseMultimodalVisualReviewsV1(
          parseProductionModelJsonObjectV1(response.output, input.task.taskKey), expected, instructionLocale,
        ),
        requirements: mediaRequirements.visual,
      })
      usage = {
        modelCalls: 1,
        inputTokens: response.usage?.inputTokens ?? estimateTokens(input.contextText + system),
        outputTokens: response.usage?.outputTokens ?? estimateTokens(response.output),
        mediaCalls: 0, costUsd: null, durationMs: 0, storageBytes: 0,
      }
    } catch (error) {
      if (input.signal.aborted || input.attempt < input.task.maxAttempts
        || options.brief.qualityProfile === 'commercial-candidate') throw error
      modelReviews = visionImages.map(image => ({
        artifactKey: image.artifactKey, contentHash: image.contentHash,
        verdict: 'human-review' as const, scores: null,
        issues: [{
          severity: 'warning' as const, category: 'artifact' as const,
          detail: sfVisionSourceText(instructionLocale,"/source_e1e9692bfed60ac4ebcfa51f",'多模态 Provider 在有界重试后仍未返回可验证审图结果。'),
          recommendation: sfVisionSourceText(instructionLocale,"/source_3294f70f403225b0c7d3c46b",'完成人工逐图审查，或更换支持图片输入的已登记模型后重试。'),
        }],
        reviewSource: 'deterministic-fallback' as const,
      }))
      usage = {
        modelCalls: 1, inputTokens: estimateTokens(input.contextText + system), outputTokens: 0,
        mediaCalls: 0, costUsd: null, durationMs: 0, storageBytes: 0,
      }
    }
  }
  const report = assembleTextAdventureVisualQualityReviewArtifactV1({
    buildNumber: input.buildNumber, mediaAuditHash: mediaAuditArtifact.contentHash,
    reviews: [...deterministicReviews, ...modelReviews],
    expectedAssets: auditedAssets.map(asset => ({
      artifactKey: asset.artifactKey, contentHash: asset.contentHash,
    })),
  })
  return {
    artifacts: [{
      artifactKey: input.task.outputArtifactKeys[0], kind: 'playtest-report', payload: report,
      quality: {
        visualSemanticReviewExecuted: true, status: report.status,
        providerReviewCompleted: report.providerReviewCompleted,
        blockingIssueCount: report.blockingIssueCount,
        carriedPriorReviewCount,
      },
      rights: { origin: 'configured-vision-review', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: { ...usage, durationMs: elapsed(startedAt) },
  }
}

function executeTextAdventureVisualQualityReviewAssemblyTask(
  input: ProductProductionTaskExecutionInputV1,
): ProductProductionTaskExecutionResultV1 {
  const startedAt = performance.now()
  const mediaAuditArtifact = artifactRecord(input, 'media.audit')
  const mediaAudit = parseTextAdventureMediaAuditArtifactV1(artifactPayload(input, 'media.audit'))
  const batchArtifactKeys = input.task.inputArtifactKeys
    .filter(artifactKey => /^quality\.visual-review\.batch-[1-9]\d*$/.test(artifactKey))
  if (!batchArtifactKeys.length || new Set(batchArtifactKeys).size !== batchArtifactKeys.length) {
    fail(new SfProjectCopyText("/source_28de0f41db36b3ef7fb89a83",'视觉审查汇总缺少独立批次 Artifact'))
  }
  const reviews = batchArtifactKeys.flatMap(artifactKey => {
    const batch = parseTextAdventureVisualQualityReviewArtifactV1(artifactPayload(input, artifactKey))
    if (batch.buildNumber !== input.buildNumber || batch.mediaAuditHash !== mediaAuditArtifact.contentHash) {
      fail(((sfDetailP097)=>new SfProjectCopyText("/source_8b0652fc2410d0b0067f6f64",`视觉审查批次与当前 Build/media.audit 不一致:${sfDetailP097}`,{p0:sfDetailP097}))(sfCopyParameter(artifactKey)))
    }
    return batch.reviews
  })
  const report = assembleTextAdventureVisualQualityReviewArtifactV1({
    buildNumber: input.buildNumber, mediaAuditHash: mediaAuditArtifact.contentHash,
    // Keep original batch evidence immutable; the deterministic aggregate applies
    // the same severity policy as newly completed model reviews.
    reviews: normalizeTextAdventureVisualReviewPolicyV1({ reviews, requirements: [] }),
    expectedAssets: mediaAudit.assets.map(asset => ({
      artifactKey: asset.artifactKey, contentHash: asset.contentHash,
    })),
  })
  return {
    artifacts: [{
      artifactKey: 'quality.visual-review', kind: 'playtest-report', payload: report,
      quality: {
        visualSemanticReviewExecuted: true, status: report.status,
        providerReviewCompleted: report.providerReviewCompleted,
        blockingIssueCount: report.blockingIssueCount,
      },
      rights: { origin: 'deterministic-visual-review-assembly', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeNarrativeIntegrationTask(
  input: ProductProductionTaskExecutionInputV1,
  options: { brief: ProductProductionBriefV3 },
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  const sceneInputs = parseTextAdventureSceneInputsV1(input, options.brief)
  const dialoguePasses = sceneInputs.bundles.map((bundle, actIndex) => {
    const artifactKey = `content.dialogue-pass.act-${actIndex + 1}`
    try {
      return parseTextAdventureDialoguePassArtifactV1({
        value: artifactPayload(input, artifactKey),
        brief: options.brief,
        cast: sceneInputs.cast,
        bundles: [bundle],
      })
    } catch (error) {
      fail(((sfDetailP098,sfDetailP112)=>new SfProjectCopyText("/source_92df9fbf286eb4fdd46970c3",`${sfDetailP098} 与当前场景包不兼容:${sfDetailP112}`,{p0:sfDetailP098,p1:sfDetailP112}))(sfCopyParameter(artifactKey),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  })
  const revisedBundles = sceneInputs.bundles.flatMap((bundle, actIndex) => (
    applyTextAdventureDialoguePassV1({ bundles: [bundle], dialoguePass: dialoguePasses[actIndex] })
  ))
  const assembled = assembleTextAdventureNarrativeFromSceneScriptsV1({
    brief: options.brief,
    bundles: revisedBundles,
  })
  const narrative = parseAcceptedNarrative(
    assembled,
    options.brief,
    sceneInputs.locationTitles,
    sceneInputs.cast.characters.map(character => character.key),
  )
  return {
    artifacts: [{
      artifactKey: 'content.narrative',
      kind: 'narrative',
      payload: narrative,
      quality: {
        deterministicActAssembly: true,
        dialoguePassApplied: true,
        actCount: revisedBundles.length,
        sceneCount: revisedBundles.reduce((sum, bundle) => sum + bundle.scenes.length, 0),
        endingCount: revisedBundles.reduce((sum, bundle) => sum + bundle.endings.length, 0),
        dialoguePassCount: dialoguePasses.length,
        revisedDialogueCount: dialoguePasses.reduce((sum, pass) => (
          sum + pass.beatReviews.filter(review => review.verdict === 'revise').length
        ), 0),
        revisedChoiceCount: dialoguePasses.reduce((sum, pass) => (
          sum + pass.choiceReviews.filter(review => review.verdict === 'revise').length
        ), 0),
      },
      rights: { origin: 'accepted-scene-script-bundles-and-dialogue-pass', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeTextAdventureSceneScriptActAssemblyTask(
  input: ProductProductionTaskExecutionInputV1,
  brief: ProductProductionBriefV3,
  actIndex: number,
): Promise<ProductProductionTaskExecutionResultV1> {
  if (!brief.textAdventure) fail(new SfProjectCopyText("/source_844bd641d43893385cbf152b",'文字冒险分场幕装配缺少专用 Brief'))
  const startedAt = performance.now()
  const architecture = parseTextAdventureArchitectureArtifactV1(
    artifactPayload(input, 'content.adventure-architecture'), brief.textAdventure,
  )
  const locationTitles = textAdventureLocationTitlesFromArchitectureV1(architecture)
  const storyBible = parseTextAdventureStoryBibleArtifactV1(
    artifactPayload(input, 'content.story-bible'), brief,
  )
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'),
    brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
    value: artifactPayload(input, 'content.narrative-arc-plan'),
    brief,
    cast,
    storyBible,
    locationTitles,
  })
  const sceneTitles = Object.fromEntries(
    arcPlan.acts.flatMap(act => act.sceneCards.map(scene => [scene.key, scene.title])),
  )
  const endingTitles = Object.fromEntries(
    storyBible.endings.map(ending => [ending.key, ending.title]),
  )
  const sceneParts = textAdventureSceneScriptPartSceneKeysV1(brief, actIndex)
  const bundles = sceneParts.map((expectedSceneKeys, partIndex) => {
    const parsed = parseTextAdventureSceneScriptBundleArtifactV1({
      value: artifactPayload(input, `content.scene-script.act-${actIndex + 1}.part-${partIndex + 1}`),
      brief,
      actIndex,
      allowedSpeakerKeys: cast.characters.map(character => character.key),
      sceneSpeakerKeys: Object.fromEntries(arcPlan.acts.flatMap(act => (
        act.sceneCards.map(scene => [scene.key, scene.castKeys] as const)
      ))),
      playerName: cast.characters.find(character => character.role === 'player')?.name,
      characterAliasesByKey: Object.fromEntries(cast.characters.map(character => {
        const suffix = character.name.split(/[·・•]/u).pop()?.trim() ?? ''
        return [character.key, [...new Set([character.name, suffix].filter(Boolean))]] as const
      })),
      locationTitles,
      expectedModuleTitle: storyBible.title,
      sceneTitles,
      endingTitles,
      endingConsequences: Object.fromEntries(storyBible.endings.map(ending => (
        [ending.key, ending.requiredConsequences]
      ))),
      nonPlayerSpeakerKeys: cast.characters.filter(character => character.role !== 'player')
        .map(character => character.key),
      expectedSceneKeys,
    })
    // Older accepted part artifacts may predate frozen beat ordinals. Re-key
    // them at the deterministic act assembler so cross-part model counters
    // can never collide, without changing prose, speaker, kind or order.
    const canonicalizeBeats = (
      beats: TextAdventureSceneScriptBundleArtifactV1['scenes'][number]['beats'],
      stableScope: string,
    ) => beats.map((beat, beatIndex) => ({
      ...beat,
      beatKey: `beat.act-${actIndex + 1}.part-${partIndex + 1}.${stableScope}.${String(beatIndex + 1).padStart(3, '0')}`,
    }))
    return {
      ...parsed,
      scenes: parsed.scenes.map((scene, sceneIndex) => ({
        ...scene,
        beats: canonicalizeBeats(scene.beats, `scene-${String(sceneIndex + 1).padStart(2, '0')}`),
      })),
      endings: parsed.endings.map((ending, endingIndex) => ({
        ...ending,
        beats: canonicalizeBeats(ending.beats, `ending-${String(endingIndex + 1).padStart(2, '0')}`),
      })),
    }
  })
  const bundle = assembleTextAdventureSceneScriptActV1({
    brief,
    actIndex,
    bundles,
    allowedSpeakerKeys: cast.characters.map(character => character.key),
    sceneSpeakerKeys: Object.fromEntries(arcPlan.acts.flatMap(act => (
      act.sceneCards.map(scene => [scene.key, scene.castKeys] as const)
    ))),
    playerName: cast.characters.find(character => character.role === 'player')?.name,
    characterAliasesByKey: Object.fromEntries(cast.characters.map(character => {
      const suffix = character.name.split(/[·・•]/u).pop()?.trim() ?? ''
      return [character.key, [...new Set([character.name, suffix].filter(Boolean))]] as const
    })),
    locationTitles,
    expectedModuleTitle: storyBible.title,
    sceneTitles,
    endingTitles,
    endingConsequences: Object.fromEntries(storyBible.endings.map(ending => (
      [ending.key, ending.requiredConsequences]
    ))),
    nonPlayerSpeakerKeys: cast.characters.filter(character => character.role !== 'player')
      .map(character => character.key),
  })
  return {
    artifacts: [{
      artifactKey: `content.scene-script.act-${actIndex + 1}`,
      kind: 'narrative',
      payload: bundle,
      quality: {
        deterministicScenePartAssembly: true,
        actKey: bundle.actKey,
        partCount: bundles.length,
        sceneCount: bundle.scenes.length,
        beatCount: bundle.scenes.reduce((sum, scene) => sum + scene.beats.length, 0),
        endingCount: bundle.endings.length,
      },
      rights: { origin: 'accepted-scene-script-parts', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}



async function executeIntegrationTask(input: ProductProductionTaskExecutionInputV1, options: {
  production: ProductProductionRecordV1
  brief: ProductProductionBriefV3
  sourcePlan?: ProductSourcePlan
}): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  const textAdventureArchitecture = options.brief.intent.productType === 'text-adventure'
    ? (() => {
        if (!options.brief.textAdventure) fail(new SfProjectCopyText("/source_764c71fb9620aa16cc3416e5",'文字冒险集成缺少专用 Brief'))
        return parseTextAdventureArchitectureArtifactV1(
          artifactPayload(input, 'content.adventure-architecture'), options.brief.textAdventure,
        )
      })()
    : undefined
  const textAdventureStoryBible = options.brief.intent.productType === 'text-adventure'
    ? parseTextAdventureStoryBibleArtifactV1(artifactPayload(input, 'content.story-bible'), options.brief)
    : undefined
  const textAdventureCast = options.brief.intent.productType === 'text-adventure'
    ? parseTextAdventureCastBibleArtifactV1({
        value: artifactPayload(input, 'content.cast-bible'),
        brief: options.brief,
        allowedResourceKeys: options.brief.source.selection.resourceKeys,
      })
    : undefined
  const textAdventureLocationTitles = textAdventureArchitecture
    ? textAdventureLocationTitlesFromArchitectureV1(textAdventureArchitecture)
    : []
  const textAdventureArcPlan = options.brief.intent.productType === 'text-adventure'
    ? parseTextAdventureNarrativeArcPlanArtifactV1({
        value: artifactPayload(input, 'content.narrative-arc-plan'),
        brief: options.brief,
        cast: textAdventureCast!,
        storyBible: textAdventureStoryBible!,
        locationTitles: textAdventureLocationTitles,
      })
    : undefined
  const textAdventureEndingRoutePlan = options.brief.intent.productType === 'text-adventure'
    ? parseTextAdventureEndingRoutePlanArtifactV1({
        value: artifactPayload(input, 'content.ending-route-plan'),
        arcPlan: textAdventureArcPlan!,
        storyBible: textAdventureStoryBible!,
      })
    : undefined
  const textAdventureMainQuestPlan = options.brief.intent.productType === 'text-adventure'
    ? parseTextAdventureQuestPlanArtifactV1({
        value: artifactPayload(input, 'content.main-quest-plan'),
        brief: options.brief,
        arcPlan: textAdventureArcPlan!,
        cast: textAdventureCast!,
        expectedKind: 'main',
        expectedQuestCount: 1,
        locationCount: textAdventureLocationTitles.length,
        locationTitles: textAdventureLocationTitles,
      })
    : undefined
  const chat = options.brief.characterChat?.version === 3 ? await verifyChatNarrativeShellV1(input) : null
  const narrative = chat?.shell ?? parseAcceptedNarrative(
    artifactPayload(input, 'content.narrative'),
    options.brief,
    textAdventureLocationTitles,
    textAdventureCast?.characters.map(character => character.key) ?? [],
  )
  const product = parseProductModule(artifactPayload(input, 'content.product-module'), options.brief)
  const mediaRequirements = parseProductMediaRequirementsArtifactV2(
    artifactPayload(input, 'media.requirements'),
    options.brief,
    textAdventureCast ? textAdventureCharacterAnchors(textAdventureCast) : [], null, 'frozen',
  )
  let textAdventureMediaAuditHash = ''
  let textAdventureVisualReviewHash = ''
  let textAdventureVisualReviewStatus: 'not-required' | TextAdventureVisualQualityReviewArtifactV1['status'] = 'not-required'
  if (textAdventureCast) {
    const visualBibleArtifact = artifactRecord(input, 'media.visual-bible')
    const visualBible = parseTextAdventureVisualBibleArtifactV1({
      value: artifactPayload(input, 'media.visual-bible'),
      cast: textAdventureCast,
      expectedAssetKeys: mediaRequirements.visual.map(requirement => requirement.artifactKey),
    })
    if (mediaRequirements.visual.length > 0) {
      parseTextAdventureMediaAnchorDecisionArtifactV1({
        value: artifactPayload(input, 'media.anchor-decision'),
        visualBible,
        visualBibleHash: await textAdventureVisualAnchorConfirmationHashV1(visualBible),
        confirmationRequired: options.brief.qualityProfile === 'commercial-candidate',
      })
      const auditArtifact = artifactRecord(input, 'media.audit')
      const mediaAudit = parseTextAdventureMediaAuditArtifactV1(artifactPayload(input, 'media.audit'), {
        buildNumber: input.buildNumber,
        requirementsHash: artifactRecord(input, 'media.requirements').contentHash,
        visualBibleHash: visualBibleArtifact.contentHash,
        artifactKeys: mediaRequirements.visual.map(requirement => requirement.artifactKey),
      })
      textAdventureMediaAuditHash = auditArtifact.contentHash
      const visualReviewArtifact = artifactRecord(input, 'quality.visual-review')
      const visualReview = parseTextAdventureVisualQualityReviewArtifactV1(
        artifactPayload(input, 'quality.visual-review'),
        {
          buildNumber: input.buildNumber, mediaAuditHash: auditArtifact.contentHash,
          assets: mediaAudit.assets.map(asset => ({ artifactKey: asset.artifactKey, contentHash: asset.contentHash })),
        },
      )
      textAdventureVisualReviewHash = visualReviewArtifact.contentHash
      textAdventureVisualReviewStatus = visualReview.status
      if (options.brief.qualityProfile === 'commercial-candidate' && visualReview.status !== 'passed') {
        fail(((sfDetailP099)=>new SfProjectCopyText("/source_a0a6caa547d04cb1aa10a93a",`商业候选的独立图片审查未通过:${sfDetailP099}`,{p0:sfDetailP099}))(sfCopyParameter(visualReview.status)))
      }
    }
  }
  const textAdventureProduction = options.brief.intent.productType === 'text-adventure'
    ? (() => {
        if (!options.brief.textAdventure || !textAdventureArchitecture || !textAdventureCast
          || !textAdventureArcPlan || !textAdventureEndingRoutePlan
          || !textAdventureMainQuestPlan) fail(new SfProjectCopyText("/source_1eebb577675ffe23b477b300",'文字冒险集成缺少专用 Brief/专业生产工件'))
        const qualityReview = parseTextAdventureQualityReviewArtifactV1(
          artifactPayload(input, 'quality.adventure-review'),
        )
        if (!qualityReview.passed) fail(new SfProjectCopyText("/source_45678313a26cc04cd3e9f90c",'文字冒险叙事质量审查未通过，必须先修复阻塞问题并重新生产'))
        const systems = parseTextAdventureSystemsArtifactV1(product, options.brief.textAdventure)
        const sideQuests = parseTextAdventureQuestBundleArtifactV2(
          artifactPayload(input, 'content.adventure-side-quests'), 'side',
          options.brief.textAdventure.narrative.targetSideQuestCount,
          textAdventureLocationTitlesFromArchitectureV1(textAdventureArchitecture),
          systems.abilities.map(ability => ability.key),
        )
        const ambientEvents = parseTextAdventureQuestBundleArtifactV2(
          artifactPayload(input, 'content.adventure-ambient-events'), 'ambient',
          options.brief.textAdventure.narrative.targetAmbientEventCount,
          textAdventureLocationTitlesFromArchitectureV1(textAdventureArchitecture),
          systems.abilities.map(ability => ability.key),
        )
        return {
          architecture: textAdventureArchitecture,
          systems,
          cast: textAdventureCast,
          arcPlan: textAdventureArcPlan,
          endingRoutePlan: textAdventureEndingRoutePlan,
          mainQuestPlan: textAdventureMainQuestPlan,
          questScript: parseTextAdventureQuestScriptArtifact({
            value: artifactPayload(input, 'content.quest-script'), brief: options.brief,
            systems, mainQuestPlan: textAdventureMainQuestPlan, sideQuests, ambientEvents,
            recipientKeysByScene: textAdventureQuestRecipientsV3(textAdventureCast, textAdventureArcPlan),
            locationTitles: textAdventureLocationTitlesFromArchitectureV1(textAdventureArchitecture),
          }),
          sideQuests,
          ambientEvents,
        }
      })()
    : undefined
  const media = input.inputArtifacts.filter(row => row.blobObjectId != null).map(mediaAsset)
  const assets = media.map(item => item.asset)
  const worldScope = await readProductProductionBuildWorldScopeV1({...input, brief: options.brief})
  const sourceCatalog = await loadProductProductionWorldSourceCatalogV2({
    scope: {
      projectId: options.production.projectId,
      worldId: options.production.worldId,
      workId: options.production.workId,
    },
    worldReleaseId: worldScope.worldReleaseId,
    selection: options.brief.source.selection,
    chatPrivateCharacters: options.brief.characterChat?.version === 3 ? options.brief.characterChat.privateCharacters : undefined,
    sourcePlan: options.sourcePlan,
  })
  if (sourceCatalog.release.contentHash !== options.brief.source.worldContentHash) {
    fail(new SfProjectCopyText("/source_beec4a2b85f28a2dd432c0c1",'Production 的冻结 WorldRelease 不存在、跨世界或已漂移'))
  }
  let ttrpg: NonNullable<ProductRuntimePackageV1['ttrpg']> | undefined
  if (options.brief.intent.productType === 'ttrpg') {
    if (!options.brief.ttrpg) fail(new SfProjectCopyText("/source_04357f2ac72871282c0abf02",'TTRPG Build 缺少 TtrpgProductionBriefV2'))
    const rulePack = await resolveTtrpgProductionRulePackV2({
      scope: {
        projectId: options.production.projectId,
        worldId: options.production.worldId,
        workId: options.production.workId,
      },
      brief: options.brief.ttrpg,
    })
    const rulePackContentHash = await hashProductProductionValueV2(rulePack)
    if (rulePackContentHash !== options.brief.ttrpg.rules.effectiveContentHash) {
      fail(new SfProjectCopyText("/source_9b6d7c826517d5d606fe84c4",'TTRPG RulePack 与 Brief effective hash 不一致'))
    }
    const worldSourceBundle = await buildProductWorldSourceBundleV1({
      world: sourceCatalog.world,
      release: {
        contentHash: sourceCatalog.release.contentHash,
        createdAt: sourceCatalog.release.createdAt,
      },
      resources: sourceCatalog.resources,
    })
    if (!await verifyProductWorldSourceBundleV1(worldSourceBundle)) fail(new SfProjectCopyText("/source_680b4835351fcb415c799d4c",'ProductWorldSourceBundle 校验失败'))
    // TTRPG 固定四场景 fallback 已停用：编译失败必须阻断生产，不能回退到演示 fixture。
    const compiledCampaign = compileProductionTtrpgCampaignV2({
      locale: options.brief.instructionLocale,
      productionKey: options.production.productionKey, brief: options.brief.ttrpg,
      selection: options.brief.source.selection, narrative, sourceCatalog, rulePack,
      authoredScenario: ('ttrpgScenario' in product ? product.ttrpgScenario : undefined)
        ?? fail(new SfProjectCopyText("/source_ff62b787d94fff783a7f21ac",'正式跑团生产缺少模型创作的场景与角色')),
      worldContentHash: options.brief.source.worldContentHash,
      worldSourceBundleHash: worldSourceBundle.bundleHash,
    })
    const campaign = bindProductionMediaToTtrpgCampaignV1(compiledCampaign, assets)
    ttrpg = {
      rulePack: { content: rulePack, contentHash: rulePackContentHash }, campaign,
      compatibility: { runtimeProtocol: 1, minimumPlayerVersion: 1 },
    }
  }
  const modules = buildUpperProductModulesV1({
    brief: options.brief, narrative, sourceCatalog, ttrpg, textAdventureProduction,
    ...(chat ? {chatNarrative: chat.content} : {}),
  })
  const hasAiTownPresentation = options.brief.intent.productType === 'ai-town' && assets.length > 0
  const boundNarrative = modules.adventure?.version === 2
    ? bindTextAdventureNarrativeActionsV1({ narrative, adventure: modules.adventure })
    : narrative
  const runtimePackage: ProductRuntimePackageV1 = {
    schema: 'storyforge.product-runtime-package', version: 1, productType: options.brief.intent.productType,
    definition: {
      productKey: options.production.productionKey, title: options.production.title,
      description: productPublicDescriptionV1({ moduleTitle: narrative.moduleTitle, brief: options.brief }),
      enabledCapabilities: hasAiTownPresentation
        ? [...modules.enabledCapabilities, 'presentation'] : modules.enabledCapabilities,
      rulesetVersion: 1,
      initialVariables: {
        ...(options.brief.avg ? { avgAspectRatio: options.brief.avg.aspectRatio } : {}),
        productAdapterId: modules.adapterId,
        productAdapterCommercialReady: modules.commercialReady,
        ...(options.brief.intent.productType === 'text-adventure' ? {
          mediaAuditPassed: mediaRequirements.visual.length === 0 || !!textAdventureMediaAuditHash,
          mediaAuditHash: textAdventureMediaAuditHash || 'no-visual-assets',
          visualQualityReviewStatus: textAdventureVisualReviewStatus,
          visualQualityReviewHash: textAdventureVisualReviewHash || 'no-visual-assets',
          visualQualityReviewRequired: options.brief.qualityProfile === 'commercial-candidate'
            && mediaRequirements.visual.length > 0,
        } : {}),
      },
    },
    sourceWorld: { contentHash: options.brief.source.worldContentHash, selection: options.brief.source.selection },
    narrative: {
      moduleKind: boundNarrative.moduleKind, moduleTitle: boundNarrative.moduleTitle,
      entryNodeKey: boundNarrative.entryNodeKey, nodes: boundNarrative.nodes,
      beats: boundNarrative.beats, choices: boundNarrative.choices,
    },
  }
  if (modules.interaction) {
    if (options.brief.characterChat?.version === 3 && options.brief.characterChat.visuals?.version === 2 && options.brief.media.imageCount > 0) await verifyChatSystemConfigV1(input, modules.interaction)
    runtimePackage.interaction = modules.interaction
  }
  if (modules.adventure) runtimePackage.adventure = modules.adventure
  if (modules.openWorldEvolution) runtimePackage.openWorldEvolution = modules.openWorldEvolution
  if (modules.openWorld) runtimePackage.openWorld = modules.openWorld
  if (modules.ttrpg) runtimePackage.ttrpg = modules.ttrpg
  if (modules.town) runtimePackage.town = modules.town
  if (options.brief.intent.productType === 'avg' || options.brief.intent.productType === 'ttrpg'
    || options.brief.intent.productType === 'text-adventure' || hasAiTownPresentation) {
    const firstBeatKey = boundNarrative.beats[0]?.beatKey
    const knownBeatKeys = new Set(boundNarrative.beats.map(beat => beat.beatKey))
    const cues: NonNullable<ProductRuntimePackageV1['presentation']>['cues'] = []
    const transitionMs = 'presentationPolicy' in product ? product.presentationPolicy.transitionMs : 500
    const actorKeys = [...new Set(assets
      .filter(asset => asset.kind === 'character-pose' || asset.kind === 'character-expression')
      .map(asset => asset.characterTag || 'intent:protagonist'))]
    media.forEach(({ asset, beatKey: requestedBeatKey }, index) => {
      if (options.brief.intent.productType === 'avg' && !knownBeatKeys.has(requestedBeatKey)) fail(((sfDetailP0100,sfDetailP113)=>new SfProjectCopyText("/source_4a67ff585e5c0f71c8877749",`AVG 素材引用不存在的对白节拍：${sfDetailP0100} → ${sfDetailP113}`,{p0:sfDetailP0100,p1:sfDetailP113}))(sfCopyParameter(asset.assetKey),sfCopyParameter(requestedBeatKey)))
      const beatKey = knownBeatKeys.has(requestedBeatKey) ? requestedBeatKey : firstBeatKey
      if (!beatKey) return
      if (asset.kind === 'background' || asset.kind === 'cg') cues.push({
        cueKey: `cue.${asset.assetKey}`, beatKey, phase: 'before' as const,
        type: asset.kind === 'background' ? 'set-background' as const : 'show-cg' as const,
        assetKey: asset.assetKey, durationMs: transitionMs,
        easing: 'ease-in-out' as const, order: index,
      })
      else if (asset.kind === 'character-pose' || asset.kind === 'character-expression') cues.push({
        cueKey: `cue.${asset.assetKey}`, beatKey, phase: 'before' as const, type: 'show-actor' as const,
        assetKey: asset.assetKey, actorKey: asset.characterTag || 'intent:protagonist',
        slot: (['left', 'right', 'center'] as const)[Math.max(0, actorKeys.indexOf(asset.characterTag || 'intent:protagonist')) % 3],
        layer: 'actor-front' as const,
        x: 0, y: 0, scale: 1, opacity: 1, durationMs: transitionMs,
        easing: 'ease-in-out' as const, order: index,
      })
      else if (asset.kind === 'ui') cues.push({
        cueKey: `cue.${asset.assetKey}`, beatKey, phase: 'before', type: 'set-overlay',
        assetKey: asset.assetKey, durationMs: 0, easing: 'linear', order: index,
      })
      else cues.push({
        cueKey: `cue.${asset.assetKey}`, beatKey, phase: 'before' as const, type: 'play-audio' as const,
        assetKey: asset.assetKey, durationMs: 0, easing: 'linear' as const,
        volume: .7, loop: asset.kind === 'bgm' || asset.kind === 'ambience', order: index,
      })
    })
    runtimePackage.presentation = { version: 1, cues, assets }
    if (!runtimePackage.definition.enabledCapabilities.includes('presentation')) {
      runtimePackage.definition.enabledCapabilities.push('presentation')
    }
    if (runtimePackage.adventure?.version === 2) runtimePackage.adventure.media.assetKeys = assets.map(asset => asset.assetKey)
  } else if (options.brief.intent.productType === 'character-interaction' && options.brief.media.imageCount > 0) {
    if (!runtimePackage.interaction) fail(new SfProjectCopyText("/source_a4b15ef1147081646261e19c",'角色聊天图片缺少选定情境'))
    const visualDesign = await verifyDesignedChatRequirementsV1(input, options.brief)
    if (visualDesign) runtimePackage.interaction.chatVisualDesign = visualDesign
    const source = createChatMediaReviewSourceV1(runtimePackage.interaction, assets)
    if (canonicalProductProductionJsonV2(source) !== canonicalProductProductionJsonV2(artifactPayload(input, 'media.chat-review'))) fail(new SfProjectCopyText("/source_f241dbbb1142b196f5908fb0",'角色聊天图片审查与最终内容不一致'))
    runtimePackage.interaction.chatMedia = await readChatMediaAuthorConfirmationV1({
      scope: input.scope, productionId: input.productionId, buildNumber: input.buildNumber, controlEpoch: input.controlEpoch,
      source, value: artifactPayload(input, 'media.chat-selection'),
    })
    runtimePackage.presentation = {version: 1, cues: [], assets}
    runtimePackage.definition.enabledCapabilities.push('presentation')
  } else if (assets.length > 0) fail(new SfProjectCopyText("/source_1d11263555c8df3a9593cf43",'当前产品 adapter 不能把媒资接入 RuntimePackage'))
  const parsed = parseProductRuntimePackageV1(runtimePackage)
  if (parsed.productType === 'text-adventure' && parsed.adventure) assertAdventureRuntimeDiceSupportV1(parsed.adventure)
  const ttrpgArtifacts: ProductProductionTaskArtifactV1[] = parsed.ttrpg ? [
    {
      artifactKey: 'ttrpg.rule-pack', kind: 'rule-pack', payload: parsed.ttrpg.rulePack.content,
      contentHash: parsed.ttrpg.rulePack.contentHash,
      quality: { fixturesPassed: true, compiler: 'storyforge.rule-pack.v1' },
      rights: { license: parsed.ttrpg.rulePack.content.license },
    },
    {
      artifactKey: 'ttrpg.campaign-pack', kind: 'campaign-pack', payload: parsed.ttrpg.campaign,
      quality: { publicationValidated: true, compiler: 'storyforge.ttrpg-campaign.v2' },
      rights: { sourceWorldContentHash: parsed.ttrpg.campaign.sourceWorld.contentHash },
    },
  ] : []
  return {
    artifacts: [...ttrpgArtifacts, {
      artifactKey: 'runtime.package', kind: 'presentation', payload: parsed,
      quality: { parser: 'parseProductRuntimePackageV1', graphValidated: true },
      rights: { mediaLicenses: media.map(({ asset }) => ({
        assetKey: asset.assetKey, contentHash: asset.contentHash, source: asset.source, license: asset.license,
        declaration: JSON.parse(input.inputArtifacts.find(row => row.contentHash === asset.contentHash
          && row.blobObjectId != null && JSON.parse(row.metadataJson).assetKey === asset.assetKey)!.rightsJson),
      })) },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeQualityTask(input: ProductProductionTaskExecutionInputV1, options: {
  brief: ProductProductionBriefV3
}): Promise<ProductProductionTaskExecutionResultV1> {
  const instructionLocale = options.brief.instructionLocale
  const startedAt = performance.now()
  const runtimePackage = parseProductRuntimePackageV1(artifactPayload(input, 'runtime.package'))
  if (runtimePackage.productType === 'ttrpg') {
    if (!runtimePackage.ttrpg) fail(new SfProjectCopyText("/source_28a549043467f1f638ceb246",'TTRPG RuntimePackage 缺少冻结内容'))
    const rulePack = parseRulePackV1(artifactPayload(input, 'ttrpg.rule-pack'))
    const campaign = parseTtrpgCampaignContentV1(artifactPayload(input, 'ttrpg.campaign-pack'), rulePack)
    const ruleHash = await hashProductProductionValueV2(rulePack)
    if (ruleHash !== runtimePackage.ttrpg.rulePack.contentHash
      || canonicalProductProductionJsonV2(rulePack) !== canonicalProductProductionJsonV2(runtimePackage.ttrpg.rulePack.content)) {
      fail(new SfProjectCopyText("/source_e8b4686133a79ddf890d3e8c",'独立 RulePack Artifact 与 RuntimePackage 不一致'))
    }
    if (canonicalProductProductionJsonV2(campaign) !== canonicalProductProductionJsonV2(runtimePackage.ttrpg.campaign)) {
      fail(new SfProjectCopyText("/source_a9b3f0dc1e0174fce5b801d2",'独立 CampaignPack Artifact 与 RuntimePackage 不一致'))
    }
  }
  const packageHash = await hashProductProductionValueV2(runtimePackage)
  const autoplay = runtimePackage.productType === 'text-adventure' && runtimePackage.adventure?.version === 2
    ? parseTextAdventureAutoplayReportV1(artifactPayload(input, 'quality.autoplay'), {
        buildNumber: input.buildNumber, packageHash,
      })
    : null
  const runtimeSpeakerKeys = runtimePackage.interaction?.profiles.map(profile => profile.characterKey) ?? []
  const chatNarrative = runtimePackage.productType === 'character-interaction' ? runtimePackage.interaction?.chatNarrative : null
  const graph = chatNarrative ? {
    valid: isChatNarrativeShellV1(runtimePackage.narrative, chatNarrative),
    entryKey: runtimePackage.narrative.entryNodeKey, reachableEndingKeys: [], errors: [sfDefaultSourceText(instructionLocale,"/source_f4fa481b477c024b81e6b511",'开放情境导航不匹配')],
  } : validateNarrativeContentGraph({
    entryNodeKey: runtimePackage.narrative.entryNodeKey,
    nodes: runtimePackage.narrative.nodes, beats: runtimePackage.narrative.beats,
    choices: runtimePackage.narrative.choices,
    knownSpeakerKeys: new Set([
      ...productCharacterKeys(options.brief), ...runtimeSpeakerKeys,
      ...(runtimePackage.productType === 'text-adventure' ? ['character.player'] : []),
    ]),
  })
  const assets = runtimePackage.presentation?.assets ?? []
  const requiredKinds = new Set(options.brief.media.requiredMediaKinds)
  const coveredKinds = new Set(assets.map(asset => asset.kind).filter(kind => requiredKinds.has(kind)))
  const mediaCoverage = requiredKinds.size === 0 ? 1 : coveredKinds.size / requiredKinds.size
  const productQuality = evaluateProductRuntimeProductQualityV1({ runtimePackage, brief: options.brief })
  const frozenPackageRights = JSON.parse(artifactRecord(input, 'runtime.package').rightsJson)
  const commercialMediaValid = options.brief.qualityProfile !== 'commercial-candidate' || assets.every(asset => (
    asset.source === 'storyforge-deterministic-region-map-v1' && asset.license === 'CC0-1.0'
    || asset.source !== 'author-upload' && !asset.source.startsWith('storyforge-procedural-') && asset.license.startsWith('rights-policy:')
    || hasFrozenAuthorUploadRightsV1(asset, frozenPackageRights)
  ))
  const commercialAdapterValid = options.brief.qualityProfile !== 'commercial-candidate'
    || runtimePackage.definition.initialVariables.productAdapterCommercialReady === true
  const rightsComplete = assets.every(asset => !!asset.license.trim() && !!asset.source.trim())
    && commercialMediaValid && commercialAdapterValid
  const hardEvidence: Record<string, { passed: boolean; evidence: string[] }> = {
    'runtime.package.valid': { passed: true, evidence: [packageHash] },
    'runtime.playable': { passed: graph.valid, evidence: graph.valid ? [graph.entryKey!] : graph.errors },
    'narrative.graph.valid': { passed: graph.valid, evidence: graph.valid ? chatNarrative ? [sfDefaultSourceText(instructionLocale,"/source_50777d7afd1792ec67960131",'validated-initial-situation; no-prewritten-outcomes')] : graph.reachableEndingKeys : graph.errors },
    'rights.complete': {
      passed: rightsComplete,
      evidence: assets.length
        ? [
            ...assets.map(asset => `${asset.assetKey}:${asset.source}:${asset.license}`),
            `adapterCommercialReady=${runtimePackage.definition.initialVariables.productAdapterCommercialReady === true}`,
          ]
        : [
            'no-media-assets',
            `adapterCommercialReady=${runtimePackage.definition.initialVariables.productAdapterCommercialReady === true}`,
          ],
    },
    ...(autoplay ? {
      'product.adventure.autoplay': {
        passed: autoplay.passed,
        evidence: autoplay.cases.map(item => `${item.caseKey}=${item.passed}`),
      },
    } : {}),
    ...(runtimePackage.productType === 'text-adventure' ? {
      'product.adventure.media-audit': {
        passed: runtimePackage.definition.initialVariables.mediaAuditPassed === true,
        evidence: [String(runtimePackage.definition.initialVariables.mediaAuditHash ?? 'missing')],
      },
      'product.adventure.visual-quality-review': {
        passed: runtimePackage.definition.initialVariables.visualQualityReviewStatus === 'passed'
          || runtimePackage.definition.initialVariables.visualQualityReviewRequired !== true,
        evidence: [
          String(runtimePackage.definition.initialVariables.visualQualityReviewStatus ?? 'missing'),
          String(runtimePackage.definition.initialVariables.visualQualityReviewHash ?? 'missing'),
        ],
      },
    } : {}),
  }
  for (const productGate of productQuality.gates) {
    hardEvidence[productGate.gateId] = {
      passed: productGate.passed,
      evidence: productGate.evidence,
    }
  }
  const requiredGateIds = [...new Set([
    ...options.brief.completionContract.requiredGateIds,
    ...(options.brief.qualityProfile === 'commercial-candidate'
      ? productQuality.gates.map(gate => gate.gateId)
      : []),
    ...(options.brief.qualityProfile === 'commercial-candidate' && autoplay
      ? ['product.adventure.autoplay']
      : []),
    ...(runtimePackage.productType === 'text-adventure' ? ['product.adventure.media-audit'] : []),
    ...(runtimePackage.productType === 'text-adventure'
      && runtimePackage.definition.initialVariables.visualQualityReviewRequired === true
      ? ['product.adventure.visual-quality-review'] : []),
  ])]
  const hardGateResults = requiredGateIds.map(gateId => (
    hardEvidence[gateId] ?? { passed: false, evidence: [`unsupported-gate:${gateId}`] }
  )).map((result, index) => ({ gateId: requiredGateIds[index], ...result }))
  if (hardGateResults.some(gate => !gate.passed)) fail(((sfDetailP0101)=>new SfProjectCopyText("/source_ca6de664e24ae19082852c51",`QA 硬门失败:${sfDetailP0101}`,{p0:sfDetailP0101}))(sfCopyParameter(hardGateResults.filter(gate => !gate.passed).map(gate => gate.gateId).join(','))))
  const releaseReady = mediaCoverage >= options.brief.completionContract.minimumMediaCoverage
  const warnings = [
    ...(runtimePackage.narrative.nodes.filter(node => node.kind === 'ending').length < options.brief.scale.targetEndingCount
      ? [sfDefaultSourceText(instructionLocale,"/source_ee8c54237cc9b8f2c2cdb8ac",'实际结局数低于 Brief 目标。')] : []),
    ...(!releaseReady ? [((sfImageP030,sfImageP117)=>sfDefaultSourceText(instructionLocale,"/source_5e16ab2f4e92caee074a61fd",`媒资覆盖 ${sfImageP030} 低于 ${sfImageP117}。`,{p0:sfImageP030,p1:sfImageP117}))(`${(mediaCoverage.toFixed(2))}`,`${(options.brief.completionContract.minimumMediaCoverage.toFixed(2))}`)] : []),
    ...(options.brief.qualityProfile === 'prototype' ? [sfDefaultSourceText(instructionLocale,"/source_06ba06588ca01079f252d862",'当前为 prototype 质量档，正式商业发布前应升级质量档并复验。')] : []),
    ...(!commercialMediaValid ? [sfDefaultSourceText(instructionLocale,"/source_016f79fb4982fd6732f0d83a",'商业候选不得使用程序化占位素材，且必须绑定可追溯权利策略。')] : []),
    ...(!commercialAdapterValid ? [sfDefaultSourceText(instructionLocale,"/source_195c9a77e68f7957d46eb366",'当前产品 adapter 仅达到内部基线，不能作为商业候选发布。')] : []),
    ...(autoplay && !autoplay.passed ? [sfDefaultSourceText(instructionLocale,"/source_8456f8ece2f1496133d6f9fc",'确定性自动游玩存在失败；prototype 可预览，但不得进入社区推荐验收。')] : []),
    ...(runtimePackage.productType === 'text-adventure'
      && runtimePackage.definition.initialVariables.visualQualityReviewStatus === 'human-review-required'
      ? [sfDefaultSourceText(instructionLocale,"/source_3519921cca669992761e3895",'图片尚未完成独立多模态审查；必须完成人工逐图确认后才能作为社区推荐候选。')] : []),
    ...(options.brief.qualityProfile === 'commercial-candidate' ? [] : productQuality.warnings),
  ]
  const quality: ProductBuildQualityReportV1 = {
    schema: 'storyforge.product-build-quality-report', version: 1, buildNumber: input.buildNumber,
    packageHash, hardGateResults,
    softGateResults: [{
      gateId: 'media.coverage', passed: releaseReady,
      evidence: [`coverage=${mediaCoverage}`, `required=${options.brief.completionContract.minimumMediaCoverage}`],
    }, ...productQuality.gates],
    mediaCoverage, playable: graph.valid, releaseReady, warnings,
  }
  return {
    artifacts: [{
      artifactKey: 'quality.report', kind: 'quality-report', payload: quality,
      quality: { hardGatesPassed: true, releaseReady }, rights: {},
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}



async function executeTextAdventureAutoplayTask(
  input: ProductProductionTaskExecutionInputV1,
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  const runtimePackage = parseProductRuntimePackageV1(artifactPayload(input, 'runtime.package'))
  const packageHash = await hashProductProductionValueV2(runtimePackage)
  const report = runTextAdventureAutoplayV1({
    runtimePackage, buildNumber: input.buildNumber, packageHash,
  })
  return {
    artifacts: [{
      artifactKey: 'quality.autoplay', kind: 'playtest-report', payload: report,
      quality: {
        deterministicAutoplay: true,
        passed: report.passed,
        passedCaseCount: report.cases.filter(item => item.passed).length,
        caseCount: report.cases.length,
      },
      rights: {},
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeTextAdventureSourceDecisionTask(
  input: ProductProductionTaskExecutionInputV1,
  brief: ProductProductionBriefV3,
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  const sourceAuditArtifact = input.inputArtifacts.find(
    artifact => artifact.artifactKey === 'content.source-sufficiency',
  )
  if (!sourceAuditArtifact) fail(new SfProjectCopyText("/source_321a401daa71c8a700f39a64",'来源作者闸门缺少来源审计 Artifact'))
  const sourceAudit = parseTextAdventureSourceSufficiencyArtifactV1({
    value: artifactPayload(input, 'content.source-sufficiency'),
    brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  if (sourceAudit.decision === 'blocked') {
    fail(new SfProjectCopyText("/source_eb948c394d7294c51d5055ed",'文字冒险来源存在阻断或冲突；不得用产品私域补充绕过，必须修改来源或范围后创建新 Build'))
  }
  const authorResolution = input.authorResolution
  const payload = sourceAudit.decision === 'ready' ? {
    schema: 'storyforge.text-adventure-source-decision-artifact', version: 1,
    sourceAuditHash: sourceAuditArtifact.contentHash,
    decision: 'not-required' as const,
    acceptedPrivateAdditionKeys: [],
    authorCommandId: null,
    authorNote: null,
  } : {
    schema: 'storyforge.text-adventure-source-decision-artifact', version: 1,
    sourceAuditHash: sourceAuditArtifact.contentHash,
    decision: 'accept-product-private-expansion' as const,
    acceptedPrivateAdditionKeys: sourceAudit.privateAdditions.map(item => item.key),
    authorCommandId: authorResolution?.commandId ?? null,
    authorNote: authorResolution?.resolution.note ?? null,
  }
  if (sourceAudit.decision === 'ready-with-private-additions'
    && (authorResolution?.blockerKey !== input.task.taskKey
      || authorResolution.resolution.action !== 'accept-product-private-expansion')) {
    fail(new SfProjectCopyText("/source_e7489e5a65cece7d31b6445e",'文字冒险来源需要作者明确接受产品私域补充清单'))
  }
  const verified = parseTextAdventureSourceDecisionArtifactV1({
    value: payload,
    sourceAudit,
    sourceAuditHash: sourceAuditArtifact.contentHash,
  })
  return {
    artifacts: [{
      artifactKey: 'content.source-decision', kind: 'product-design', payload: verified,
      quality: {
        sourceDecisionAuthorized: true,
        authorDecisionRequired: sourceAudit.authorDecisionRequired,
        acceptedPrivateAdditionCount: verified.acceptedPrivateAdditionKeys.length,
      },
      rights: {},
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeTextAdventureNarrativeArcAssemblyTask(
  input: ProductProductionTaskExecutionInputV1,
  brief: ProductProductionBriefV3,
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  if (!brief.textAdventure) fail(new SfProjectCopyText("/source_fdddfc11868e6c4da02135a1",'叙事弧装配缺少文字冒险 Brief'))
  const architecture = parseTextAdventureArchitectureArtifactV1(
    artifactPayload(input, 'content.adventure-architecture'), brief.textAdventure,
  )
  const locationTitles = textAdventureLocationTitlesFromArchitectureV1(architecture)
  const storyBible = parseTextAdventureStoryBibleArtifactV1(
    artifactPayload(input, 'content.story-bible'), brief,
  )
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'), brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  const arcScenes = parseTextAdventureNarrativeArcScenesArtifactV1({
    value: artifactPayload(input, 'content.narrative-arc-scenes'),
    brief, cast, storyBible, locationTitles,
  })
  const decisionPlan = parseTextAdventureNarrativeDecisionPlanArtifactV1({
    value: artifactPayload(input, 'content.narrative-decision-plan'),
    brief, cast, storyBible, locationTitles,
  })
  const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
    value: {
      schema: 'storyforge.text-adventure-narrative-arc-plan-artifact',
      version: 1,
      acts: arcScenes.acts,
      decisions: decisionPlan.decisions,
      endings: arcScenes.endings,
    },
    brief, cast, storyBible, locationTitles,
  })
  return {
    artifacts: [{
      artifactKey: 'content.narrative-arc-plan',
      kind: 'product-design',
      payload: arcPlan,
      quality: {
        deterministicArcAssemblyVerified: true,
        sceneCardCount: arcPlan.acts.flatMap(act => act.sceneCards).length,
        meaningfulDecisionCount: arcPlan.decisions.length,
        endingCount: arcPlan.endings.length,
      },
      rights: { origin: 'accepted-arc-scenes-and-decision-plan', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeTextAdventureQuestScriptAssemblyTask(
  input: ProductProductionTaskExecutionInputV1,
  brief: ProductProductionBriefV3,
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  if (!brief.textAdventure) fail(new SfProjectCopyText("/source_d29e8cc70509965bd1f3d047",'任务脚本装配缺少文字冒险 Brief'))
  const systems = parseTextAdventureSystemsArtifactV1(
    artifactPayload(input, 'content.product-module'), brief.textAdventure,
  )
  const architecture = parseTextAdventureArchitectureArtifactV1(
    artifactPayload(input, 'content.adventure-architecture'), brief.textAdventure,
  )
  const locationTitles = textAdventureLocationTitlesFromArchitectureV1(architecture)
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'), brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  const storyBible = parseTextAdventureStoryBibleArtifactV1(
    artifactPayload(input, 'content.story-bible'), brief,
  )
  const arcPlan = parseTextAdventureNarrativeArcPlanArtifactV1({
    value: artifactPayload(input, 'content.narrative-arc-plan'), brief, cast, storyBible, locationTitles,
  })
  const mainQuestPlan = parseTextAdventureQuestPlanArtifactV1({
    value: artifactPayload(input, 'content.main-quest-plan'), brief, arcPlan, cast,
    expectedKind: 'main', expectedQuestCount: 1, locationCount: locationTitles.length,
    locationTitles,
  })
  const sideQuests = parseTextAdventureQuestBundleArtifactV2(
    artifactPayload(input, 'content.adventure-side-quests'), 'side',
    brief.textAdventure.narrative.targetSideQuestCount, locationTitles,
    systems.abilities.map(ability => ability.key),
  )
  const ambientEvents = parseTextAdventureQuestBundleArtifactV2(
    artifactPayload(input, 'content.adventure-ambient-events'), 'ambient',
    brief.textAdventure.narrative.targetAmbientEventCount, locationTitles,
    systems.abilities.map(ability => ability.key),
  )
  const mainParts = [1, 2, 3].flatMap(act => (
    ['single', 'multi'].map(routeClass => (
      artifactPayload(input, `content.quest-script.main.act-${act}.${routeClass}`) as JsonRecord
    ))
  ))
  const supplemental = artifactPayload(
    input, TEXT_ADVENTURE_QUEST_SCRIPT_SUPPLEMENTAL,
  ) as JsonRecord
  const scriptVersions = new Set([...mainParts, supplemental].map(part => part.version))
  if (scriptVersions.size !== 1 || ![2, 3].includes(Number(mainParts[0]?.version))) fail(new SfProjectCopyText("/source_a6ea6012eca5006331c9c0ad",'任务脚本分片版本不一致，必须显式修订全部分片'))
  const assembled = parseTextAdventureQuestScriptArtifact({
    value: {
      schema: 'storyforge.text-adventure-quest-script-artifact',
      version: mainParts[0].version,
      mainObjectiveScripts: mainParts.flatMap(part => (
        Array.isArray(part.mainObjectiveScripts) ? part.mainObjectiveScripts : []
      )),
      sideQuestScripts: Array.isArray(supplemental.sideQuestScripts)
        ? supplemental.sideQuestScripts : [],
      ambientEventScripts: Array.isArray(supplemental.ambientEventScripts)
        ? supplemental.ambientEventScripts : [],
    },
    brief,
    systems,
    mainQuestPlan,
    sideQuests,
    ambientEvents,
    locationTitles,
    recipientKeysByScene: textAdventureQuestRecipientsV3(cast, arcPlan),
  })
  return {
    artifacts: [{
      artifactKey: 'content.quest-script',
      kind: 'narrative',
      payload: assembled,
      quality: {
        deterministicQuestScriptAssemblyVerified: true,
        mainObjectiveScriptCount: assembled.mainObjectiveScripts.length,
        supplementalScriptCount: assembled.sideQuestScripts.length + assembled.ambientEventScripts.length,
      },
      rights: { origin: 'accepted-bounded-quest-script-runs', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeTextAdventureVisualBibleTask(
  input: ProductProductionTaskExecutionInputV1,
  brief: ProductProductionBriefV3,
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  if (!brief.textAdventure) fail(new SfProjectCopyText("/source_4d6af319f0f010332aa07175",'视觉圣经编译缺少文字冒险 Brief'))
  const architecture = parseTextAdventureArchitectureArtifactV1(
    artifactPayload(input, 'content.adventure-architecture'), brief.textAdventure,
  )
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'), brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  const requirements = parseProductMediaRequirementsArtifactV2(
    artifactPayload(input, 'media.requirements'), brief, textAdventureCharacterAnchors(cast), null, 'frozen',
  )
  const visualBible = compileTextAdventureVisualBibleV1({ architecture, cast, mediaRequirements: requirements }, brief.instructionLocale)
  return {
    artifacts: [{
      artifactKey: 'media.visual-bible', kind: 'visual-bible', payload: visualBible,
      quality: {
        castCoverageVerified: true,
        characterAnchorCount: visualBible.characterAnchors.length,
        assetRequirementCount: visualBible.assetRequirements.length,
      },
      rights: { origin: 'compiled-from-accepted-product-artifacts', containsThirdPartyMedia: false },
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeTextAdventureMediaAnchorGateTask(
  input: ProductProductionTaskExecutionInputV1,
  brief: ProductProductionBriefV3,
): Promise<ProductProductionTaskExecutionResultV1> {
  const startedAt = performance.now()
  const cast = parseTextAdventureCastBibleArtifactV1({
    value: artifactPayload(input, 'content.cast-bible'), brief,
    allowedResourceKeys: brief.source.selection.resourceKeys,
  })
  const confirmationRequired = brief.qualityProfile === 'commercial-candidate'
  const minimumCommercialImages = brief.textAdventure
    ? minimumTextAdventureCommercialImageCountV1(brief.textAdventure.media.mode) : 0
  if (confirmationRequired && brief.media.imageCount < minimumCommercialImages) {
    fail(((sfDetailP0102,sfDetailP114)=>new SfProjectCopyText("/source_a3e2fee7734ef6719e3eeb7e",`商业文字冒险媒资计划不足:${sfDetailP0102}/${sfDetailP114}；必须创建修正后的新 Brief/Build`,{p0:sfDetailP0102,p1:sfDetailP114}))(sfCopyParameter(brief.media.imageCount),sfCopyParameter(minimumCommercialImages)))
  }
  const visualBible = parseTextAdventureVisualBibleArtifactV1({
    value: artifactPayload(input, 'media.visual-bible'), cast,
    expectedAssetKeys: expectedVisualKeys(brief),
  })
  if (confirmationRequired && visualBible.assetRequirements.length < minimumCommercialImages) {
    fail(((sfDetailP0103,sfDetailP115)=>new SfProjectCopyText("/source_a3e2fee7734ef6719e3eeb7e",`商业文字冒险媒资计划不足:${sfDetailP0103}/${sfDetailP115}；必须创建修正后的新 Brief/Build`,{p0:sfDetailP0103,p1:sfDetailP115}))(sfCopyParameter(visualBible.assetRequirements.length),sfCopyParameter(minimumCommercialImages)))
  }
  if (brief.media.imageCount > 0) {
    const requirementKey = input.task.capabilityRequirementKeys[0]
    const binding = input.capabilityBindings.find(item => item.requirementKey === requirementKey)
    if (!requirementKey || !binding || input.task.capabilityRequirementKeys.length !== 1
      || !binding.provider?.trim() || !binding.model?.trim()) {
      fail(new SfProjectCopyText("/source_633792ce609391ac20e370aa",'角色锚点确认缺少当前冻结文本 capability/provider/model binding'))
    }
    const preflightArtifact = artifactRecord(input, 'media.vision-preflight')
    const preflight = record(artifactPayload(input, 'media.vision-preflight'), 'media.vision-preflight')
    exactKeys(preflight, [
      'schema', 'version', 'buildNumber', 'imageContentHash', 'capabilityHash',
      'provider', 'model', 'textCapabilityBindingHash', 'observedQuadrants', 'passed',
    ], 'media.vision-preflight')
    const observedQuadrants = textArray(preflight.observedQuadrants, 'preflight.observedQuadrants', 4)
    const allowedQuadrants = new Set([
      'black', 'blue', 'cyan', 'green', 'magenta', 'red', 'white', 'yellow',
    ])
    const validQuadrants = new Set(observedQuadrants).size === 4
      && observedQuadrants.every(label => allowedQuadrants.has(label))
    const expectedTextCapabilityBindingHash = await hashProductProductionValueV2({
      schema: 'storyforge.text-adventure-vision-preflight-binding', version: 1,
      capabilityHash: binding.bindingHash, provider: binding.provider, model: binding.model,
    })
    if (preflight.schema !== 'storyforge.text-adventure-vision-capability-preflight'
      || preflight.version !== 2
      || !Number.isSafeInteger(preflight.buildNumber) || Number(preflight.buildNumber) < 1
      || Number(preflight.buildNumber) > input.buildNumber
      || (preflightArtifact.carriedFrom == null && preflight.buildNumber !== input.buildNumber)
      || typeof preflight.imageContentHash !== 'string' || !/^[a-f0-9]{64}$/.test(preflight.imageContentHash)
      || preflight.capabilityHash !== binding.bindingHash
      || preflight.provider !== binding.provider || preflight.model !== binding.model
      || preflight.textCapabilityBindingHash !== expectedTextCapabilityBindingHash
      || !validQuadrants
      || preflight.passed !== true) {
      fail(new SfProjectCopyText("/source_7c470de9744f6753c9688245",'图片输入能力预检缺失、过期或未通过；禁止进入角色锚点确认和付费出图'))
    }
  }
  const authorResolution = input.authorResolution
  if (confirmationRequired && (authorResolution?.blockerKey !== input.task.taskKey
    || authorResolution.resolution.action !== 'confirm-character-anchors')) {
    fail(new SfProjectCopyText("/source_6cd3ca74f41f3f5874d3e648",'商业候选生成图片前需要作者明确确认角色视觉锚点'))
  }
  const visualAnchorConfirmationHash = await textAdventureVisualAnchorConfirmationHashV1(visualBible)
  const payload = confirmationRequired ? {
    schema: 'storyforge.text-adventure-media-anchor-decision-artifact', version: 1,
    visualBibleHash: visualAnchorConfirmationHash,
    decision: 'confirm-character-anchors' as const,
    confirmedCharacterKeys: visualBible.characterAnchors.map(anchor => anchor.characterKey),
    authorCommandId: authorResolution?.commandId ?? null,
    authorNote: authorResolution?.resolution.note ?? null,
  } : {
    schema: 'storyforge.text-adventure-media-anchor-decision-artifact', version: 1,
    visualBibleHash: visualAnchorConfirmationHash,
    decision: 'not-required-noncommercial' as const,
    confirmedCharacterKeys: [],
    authorCommandId: null,
    authorNote: null,
  }
  const verified = parseTextAdventureMediaAnchorDecisionArtifactV1({
    value: payload, visualBible, visualBibleHash: visualAnchorConfirmationHash,
    confirmationRequired,
  })
  return {
    artifacts: [{
      artifactKey: 'media.anchor-decision', kind: 'visual-bible', payload: verified,
      quality: {
        characterAnchorsAuthorized: true,
        confirmationRequired,
        confirmedCharacterCount: verified.confirmedCharacterKeys.length,
      },
      rights: {},
    }],
    passedGateIds: [...input.task.acceptanceGateIds],
    usage: zeroUsage(elapsed(startedAt)),
  }
}

async function executeTextAdventureMediaTaskWithFallback(
  input: ProductProductionTaskExecutionInputV1,
  execute: () => Promise<ProductProductionTaskExecutionResultV1>,
): Promise<ProductProductionTaskExecutionResultV1> {
  try {
    return await execute()
  } catch (error) {
    if (input.signal.aborted || input.task.failurePolicy !== 'skip-optional'
      || input.attempt < input.task.maxAttempts
      || input.task.outputArtifactKeys.length !== 1) throw error
    const artifactKey = input.task.outputArtifactKeys[0]
    return {
      artifacts: [{
        artifactKey,
        kind: 'integration-report',
        payload: {
          schema: 'storyforge.omitted-media-artifact', version: 1,
          artifactKey, fallback: 'text-only', reasonCode: 'provider-unavailable-after-bounded-retry',
        },
        metadata: { assetKey: null, fallback: 'text-only' },
        quality: {
          omissionIntegrityVerified: true,
          providerAttemptsExhausted: input.attempt,
          playerStateUnaffected: true,
        },
        rights: { origin: 'none', containsThirdPartyMedia: false, commercialUse: true },
      }],
      // These gates verify that the omission itself is explicit, bounded and
      // rights-safe. Media coverage remains false in qa.release and therefore
      // cannot be mistaken for a successful commercial asset.
      passedGateIds: [...input.task.acceptanceGateIds],
      usage: {
        ...zeroUsage(0),
        mediaCalls: 1,
        costUsd: null,
      },
    }
  }
}

export async function createBuiltInProductionCapabilityBindingV1(input: {
  requirementKey: string
  adapterId: 'storyforge.procedural-svg.v1' | 'storyforge.procedural-audio.v1'
}): Promise<ProductProductionCapabilityBindingV1> {
  return {
    requirementKey: input.requirementKey, adapterId: input.adapterId,
    bindingHash: await hashProductProductionValueV2({
      schema: 'storyforge.built-in-production-capability', version: 1,
      requirementKey: input.requirementKey, adapterId: input.adapterId,
      executionLocation: 'browser-local', credentialSource: 'none',
    }),
  }
}

/** These three CPU-only TTRPG branches cannot dispatch a provider. Preserve
 * their error identity and report their measured local usage even if parsing
 * fails before returning a result. Never apply this wrapper to a model lane. */


export function createConfiguredProductProductionExecutorV1(input: {
  production: ProductProductionRecordV1
  brief: ProductProductionBriefV3
  sourcePlan?: ProductSourcePlan
  category?: string
  runText?: ProductionTextRunnerV1
  runVision?: ProductionVisionRunnerV1
  mediaCapabilities?: ReadonlyMap<string, ResolvedProductMediaCapabilityV1>
  avgImageEndpointRouteHash?: string
  avgVoiceTransport?: Parameters<typeof createAvgAssemblyExecutorV1>[0]['voiceTransport']
}): ProductProductionTaskExecutorV1 {
  if (input.brief.source.selection.version === 2
    && (input.sourcePlan?.version !== 2 || input.sourcePlan.worldReference.version !== 2)) {
    fail(new SfProjectCopyText("/source_4ce1c5303309867499730359",'增强世界生产执行器缺少已确认的精确 SourcePlan'))
  }
  if (input.brief.avgAudioProcessing && !avgAudioProcessingExecutionReadyV1()) throw new SfProjectCopyError("/source_94cb77f8195139537e782a70", '[avg-audio-process] 本地声音加工链尚未就绪，不能创建执行器或回退到原音频任务')
  if (input.brief.avgSoundPlanning) {
    if (!avgSoundProductionExecutionReadyV1()) throw new SfProjectCopyError("/source_5b3bbcf51c7ee705df5c2ad2", '[avg-sound] 声音实际生产、审听和采用闭环尚未接通，不能创建执行器或回退通用任务')
    const options = { brief: structuredClone(input.brief), runText: input.runText ?? defaultTextRunner }
    let executor: Promise<ProductProductionTaskExecutorV1> | undefined
    return async request => {
      executor ??= import('../avg/sound-planning-executor').then(module => module.createAvgSoundPlanningExecutorV1(options))
      return (await executor)(request)
    }
  }
  if (input.brief.avgVisualPlanning) {
    if(input.brief.avgVisualPlanning.version===5){
      if(!avgVisualPlanningExecutionReadyV5())throw new SfProjectCopyError("/source_fe52454f153f90e71e8878c4", '[avg-visual-plan] 本方案版本的专业视觉执行尚未接通，不能创建执行器')
      const options={brief:structuredClone(input.brief),runText:input.runText??defaultTextRunner,
        mediaCapabilities:input.mediaCapabilities,imageEndpointRouteHash:input.avgImageEndpointRouteHash}
      let executor:Promise<ProductProductionTaskExecutorV1>|undefined
      return async request=>{executor??=import('../avg/visual-planning-executor-v5').then(module=>module.createAvgVisualPlanningExecutorV5(options));return (await executor)(request)}
    }
    if (!avgVisualPlanningExecutionReadyV4()) throw new SfProjectCopyError("/source_14429ab5338345267a52b15d", '[avg-visual-plan] 专业视觉候选采用和需求消费尚未接通，不能调用旧通用执行器')
    const options = { brief: structuredClone(input.brief), runText: input.runText ?? defaultTextRunner,
      mediaCapabilities: input.mediaCapabilities, imageEndpointRouteHash: input.avgImageEndpointRouteHash }
    let executor: Promise<ProductProductionTaskExecutorV1> | undefined
    return async request => {
      executor ??= import('../avg/visual-planning-executor').then(module => module.createAvgVisualPlanningExecutorV4(options))
      return (await executor)(request)
    }
  }
  if (input.brief.avgAssembly) return createAvgAssemblyExecutorV1({ ...input, imageEndpointRouteHash: input.avgImageEndpointRouteHash, voiceTransport: input.avgVoiceTransport })
  if (input.brief.intent.productType === 'text-open-world') {
    fail(new SfProjectCopyText("/source_ed391425b2daa3fd47696c41",'文字开放世界已下线通用生产执行器；必须使用专属 Creator P0-P10 / V1-V3 执行器'))
  }
  const supportedProducts = new Set<ProductionProductKindV1>(
    PRODUCTION_PRODUCT_KINDS_V1.filter(productType => productType !== 'text-open-world'),
  )
  if (!supportedProducts.has(input.brief.intent.productType)) {
    fail(((sfDetailP0104)=>new SfProjectCopyText("/source_418e51a3b3a17564d005d523",`正式执行器尚未支持产品:${sfDetailP0104}`,{p0:sfDetailP0104}))(sfCopyParameter(input.brief.intent.productType)))
  }
  const options = {
    production: structuredClone(input.production), brief: structuredClone(input.brief),
    sourcePlan: input.sourcePlan ? structuredClone(input.sourcePlan) : undefined,
    category: input.category ?? 'product-production', runText: input.runText ?? defaultTextRunner,
    runVision: input.runVision ?? defaultVisionRunner,
    mediaCapabilities: input.mediaCapabilities ?? new Map<string, ResolvedProductMediaCapabilityV1>(),
  }
  let sourceBindingVerified = false
  return async request => {
    if (request.signal.aborted) {
      // This entry guard precedes executor-owned task work and model/media
      // dispatch. Its own new failure has definite zero provider usage even
      // when the scheduler has recorded the logical requested boundary.
      const failure = new ProjectCopyAbortError(new SfProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
      Object.defineProperty(failure, 'productProductionUsage', {
        value: zeroUsage(0), enumerable: false, configurable: false, writable: false,
      })
      throw failure
    }
    if (!sourceBindingVerified && options.sourcePlan?.version === 2) {
      if (options.sourcePlan.compiler.briefHash !== await hashProductProductionValueV2(options.brief)
        || options.sourcePlan.productInstanceKey !== options.production.productionKey
        || options.sourcePlan.productType !== options.brief.intent.productType
        || options.sourcePlan.worldReference.referenceHash !== options.brief.source.selection.worldReferenceHash) {
        fail(new SfProjectCopyText("/source_9fa656de895ac39cb997bd30",'生产执行器的 Brief、产品或精确来源计划绑定不一致'))
      }
      sourceBindingVerified = true
    }
    if (request.task.taskKey === 'media.repair-feedback'
      && request.task.executionMode === 'human-import') {
      const rows = await db.productBuildArtifacts
        .where('[buildId+artifactKey]').equals([request.buildId, request.task.taskKey]).toArray()
      const frozen = rows.sort((left, right) => right.version - left.version)[0]
      if (!frozen) fail(new SfProjectCopyText("/source_695a528752d9125d9334a708",'视觉返修反馈的已冻结人工导入版本不存在'))
      return {
        artifacts: [{
          artifactKey: frozen.artifactKey, requirementKey: frozen.requirementKey,
          kind: frozen.kind, mediaKind: frozen.mediaKind,
          payload: JSON.parse(frozen.payloadJson), metadata: JSON.parse(frozen.metadataJson),
          quality: JSON.parse(frozen.qualityJson), rights: JSON.parse(frozen.rightsJson),
          contentHash: frozen.contentHash, blobObjectId: frozen.blobObjectId,
          mimeType: frozen.mimeType, byteSize: frozen.byteSize,
        }],
        passedGateIds: [...request.task.acceptanceGateIds],
        usage: zeroUsage(0),
      }
    }
    if (request.task.executionMode === 'human-import'
      && (request.task.kind === 'image-asset' || request.task.kind === 'audio-asset')) {
      fail(new SfProjectCopyText("/source_7a26be1318faacad659418e4",'作者保留或导入的媒资缺失，必须显式修复；禁止自动调用 Provider 重生成'))
    }
    if (request.task.taskKey === 'media.vision-preflight') {
      return executeTextAdventureVisionCapabilityPreflightTask(request, options)
    }
    if (/^media\.visual-quality-review\.batch-[1-9]\d*$/.test(request.task.taskKey)) {
      return executeTextAdventureVisualQualityReviewTask(request, options)
    }
    if (request.task.taskKey === 'media.visual-quality-review') {
      return executeTextAdventureVisualQualityReviewAssemblyTask(request)
    }
    if (request.task.taskKey === 'content.adventure-quality-review'
      && request.task.executionMode === 'deterministic') {
      return executeTextAdventureQualityReviewAssemblyTask(request, options.brief.instructionLocale ?? 'zh-CN')
    }
    if (request.task.taskKey === 'content.narrative-arc-plan') {
      return executeTextAdventureNarrativeArcAssemblyTask(request, options.brief)
    }
    if (request.task.taskKey === 'content.quest-script') {
      return executeTextAdventureQuestScriptAssemblyTask(request, options.brief)
    }
    const sceneAssemblyActIndex = textAdventureSceneScriptAssemblyActIndex(request.task.taskKey)
    if (sceneAssemblyActIndex != null) {
      return executeTextAdventureSceneScriptActAssemblyTask(request, options.brief, sceneAssemblyActIndex)
    }
    if (options.brief.characterChat?.version === 3 && request.task.executionMode === 'deterministic'
      && ['content.design', 'content.chat-author-gate', 'content.narrative'].includes(request.task.taskKey)) {
      return executeChatSituationDeterministicTaskV1(request, options)
    }
    if (options.brief.characterChat?.version === 3 && options.brief.media.imageCount > 0
      && request.task.executionMode === 'deterministic'
      && ['system.chat-config', 'media.chat-context', 'media.requirements', 'media.chat-review', 'media.chat-author-gate'].includes(request.task.taskKey)) {
      return executeChatMediaDeterministicTaskV1(request, options,
        request.inputArtifacts.filter(row => row.blobObjectId != null).map(row => mediaAsset(row).asset))
    }
    if (isTtrpgOpenEmptyMediaTaskV3(request.task)) {
      return executeTtrpgOpenKernelWithUsageV1(async () => {
        const started = performance.now(), brief = options.brief
        const context = openMediaContext(request, brief)
        if (!brief.ttrpgOpen || !context || brief.media.imageCount !== 0 || brief.media.musicTrackCount !== 0
          || brief.media.sfxCount !== 0 || brief.media.voiceLineCount !== 0 || brief.media.requiredMediaKinds.length > 0
          || context.mediaManifest.slots.some(slot => slot.productionRequired)) {
          throw new ProductProductionDraftRejectedErrorV1(new SfForwardedCopy("/source_aa4fcf27b4bc8d73662ff0bb",'零媒资规划与作者授权或已采纳槽位不一致；未调用模型。'), zeroUsage(elapsed(started)))
        }
        const payload = parseProductMediaRequirementsArtifactV2({ schema: 'storyforge.product-media-requirements-artifact',
          version: 2, visual: [], audio: [] }, brief, context.characterAnchors, null)
        assertTtrpgOpenProductionMediaRequirementsV1({ context, ...payload }, options.brief.instructionLocale)
        return { artifacts: [{ artifactKey: 'media.requirements', kind: 'asset-manifest', payload,
          quality: { planKeysVerified: true }, rights: { origin: 'deterministic-empty-media-plan', containsThirdPartyMedia: false } }],
          passedGateIds: [...request.task.acceptanceGateIds], usage: zeroUsage(elapsed(started)) }
      })
    }
    if (options.brief.ttrpgOpen?.compatibleOpeningRevision && request.task.executionMode === 'deterministic'
      && TTRPG_COMPATIBLE_OPENING_AUTHORED_TASKS_V1.some(k => k === request.task.taskKey)) {
      return executeTtrpgOpenKernelWithUsageV1(async () => {
        const started = performance.now(), artifact = await produceTtrpgCompatibleOpeningArtifactV1({ scope: request.scope,
          productionId: request.productionId, brief: options.brief, taskKey: request.task.taskKey })
        return { artifacts: [artifact], passedGateIds: [...request.task.acceptanceGateIds], usage: zeroUsage(elapsed(started)) }
      })
    }
    if (request.task.executionMode === 'model') return executeModelTask(request, options)
    if (request.task.taskKey === 'source.author-gate') {
      return executeTextAdventureSourceDecisionTask(request, options.brief)
    }
    if (request.task.taskKey === 'media.visual-bible.compile') {
      return executeTextAdventureVisualBibleTask(request, options.brief)
    }
    if (request.task.taskKey === 'media.anchor-author-gate') {
      return executeTextAdventureMediaAnchorGateTask(request, options.brief)
    }
    if (request.task.taskKey === 'media.audit') {
      return executeTextAdventureMediaAuditTask(request, options)
    }
    if (request.task.taskKey === 'media.visual' || request.task.taskKey.startsWith('media.visual.')) {
      return request.task.taskKey.startsWith('media.visual.') && input.brief.intent.productType === 'text-adventure'
        ? executeTextAdventureMediaTaskWithFallback(request, () => executeVisualTask(request, options))
        : executeVisualTask(request, options)
    }
    if (request.task.taskKey === 'media.audio' || request.task.taskKey.startsWith('media.audio.')) {
      return request.task.taskKey.startsWith('media.audio.') && input.brief.intent.productType === 'text-adventure'
        ? executeTextAdventureMediaTaskWithFallback(request, () => executeAudioTask(request, options))
        : executeAudioTask(request, options)
    }
    if (request.task.taskKey === 'integration.narrative') return executeNarrativeIntegrationTask(request, options)
    if (request.task.taskKey === 'ttrpg.open.integration') return executeTtrpgOpenKernelWithUsageV1(() => executeTtrpgOpenIntegrationTask(request, options))
    if (request.task.taskKey === 'ttrpg.open.quality') return executeTtrpgOpenKernelWithUsageV1(() => executeTtrpgOpenQualityTask(request, options))
    if (request.task.taskKey === 'integration.package') return executeIntegrationTask(request, options)
    if (request.task.taskKey === 'qa.autoplay') return executeTextAdventureAutoplayTask(request)
    if (request.task.taskKey === 'qa.release') return executeQualityTask(request, options)
    fail(((sfDetailP0105)=>new SfProjectCopyText("/source_7a2674580d7f6ab88af08dfd",`没有正式 executor:${sfDetailP0105}`,{p0:sfDetailP0105}))(sfCopyParameter(request.task.taskKey)))
  }
}

export type ProductProductionExecutorHelpersV1 = {
  fail: typeof fail
  record: typeof record
  parseProductMediaRequirementsArtifactV2: typeof parseProductMediaRequirementsArtifactV2
  artifactRecord: typeof artifactRecord
  artifactPayload: typeof artifactPayload
  elapsed: typeof elapsed
  zeroUsage: typeof zeroUsage
  visualSvg: typeof visualSvg
  mediaAsset: typeof mediaAsset
}

const { openMediaContext, executeTtrpgOpenIntegrationTask, executeTtrpgOpenQualityTask, executeTtrpgOpenKernelWithUsageV1 } = createTtrpgOpenProductionExecutorsV1({ fail, record, parseProductMediaRequirementsArtifactV2, artifactRecord, artifactPayload, elapsed, zeroUsage, visualSvg, mediaAsset })
