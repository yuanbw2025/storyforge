import { getProjectCopy } from '../../i18n/project-copy-browser'
import { productionCommandReason } from '../../i18n/production-command'
import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import type { Table, Transaction } from 'dexie'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import { estimateTokens } from '../ai/context-budget'
import { TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_MESSAGE_V1, isTextOpenWorldCreatorEndingCountV1 } from './creator-ending-count'
import { resolveRequestConfig, type ChatResult } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { computeKnownCostUsd } from '../ai/usage-log'
import {
  appendAgentEvent,
  getOrCreateAgentConversation,
  readAgentEvents,
} from '../agent/conversations'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import {
  executeRegisteredAIEntryV1,
  freezeFormalAIEntryBindingV1,
} from '../agent/formal-ai-entry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from '../agent/run/creation-response-evidence'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { db } from '../db/schema'
import { assertTextOpenWorldCreatorBriefLifecycleV1 } from './creator-brief-lifecycle'
import { executeProductProductionCommand } from '../product-production/commands'
import { assembleContext } from '../registry/assemble-context'
import type {
  AgentConversation,
  AgentEvent,
  AIConfig,
  ChatMessage,
  TextOpenWorldCreatorBriefCandidateV1,
  TextOpenWorldCreatorBriefDraftV1,
  TextOpenWorldCreatorBriefModelEvidenceV1,
  TextOpenWorldCreatorBriefSynthesisV1,
  TextOpenWorldCreatorBriefV1,
  TextOpenWorldCreatorSourceBindingV1,
  TextOpenWorldCreatorSourceSelectionV1,
  TextOpenWorldCreatorSourceSummaryV1,
  ProductProductionRecordV1,
  WorkspaceScope,
} from '../types'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1 } from './product-config'
import { assertTextOpenWorldNewSourceV1 } from './source-admission'
import { assertTextOpenWorldCreatorProtagonistSelectionV1 } from './creator-source'
import {
  createTextOpenWorldCreatorSourceLocatorV1,
  inspectTextOpenWorldCreatorSourceLocatorV1,
  readTextOpenWorldCreatorProtagonistSourceKeyV1,
  TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_BRIEF_VERIFIER_V1,
  TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
  textOpenWorldCreatorLocatorFromProductionV1,
  textOpenWorldCreatorSourceBindingFromSelectionV1,
  textOpenWorldCreatorSourceSummaryFromSelectionV1,
  verifyTextOpenWorldCreatorBriefV1,
} from './creator-brief-persistence'

export {
  TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
  TEXT_OPEN_WORLD_CREATOR_BRIEF_VERIFIER_V1,
  TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
} from './creator-brief-persistence'

export const TEXT_OPEN_WORLD_CREATOR_BRIEF_PURPOSE_PREFIX_V1 = 'text-open-world.creator-brief.v1:'
export const TEXT_OPEN_WORLD_CREATOR_BRIEF_SKILL_ID_V1 = 'text-open-world.creator-brief-consult.v1'
export const TEXT_OPEN_WORLD_CREATOR_BRIEF_ENTRY_ID_V1 = 'text-open-world.creator-brief.consult'
export const TEXT_OPEN_WORLD_CREATOR_BRIEF_MODEL_CATEGORY_V1 = 'authoring.text-open-world-creator-brief'

const HASH = /^[a-f0-9]{64}$/
const MAX_LIST_ITEMS = 24
const MAX_TEXT = 8_000

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

interface CreatorBriefSessionStartEventV1 {
  schema: 'storyforge.text-open-world-creator-brief-session-start'
  version: 1
  productInstanceKey: string
  sourceBinding: TextOpenWorldCreatorSourceBindingV1
  sourceBindingHash: string
  sourceSummary: TextOpenWorldCreatorSourceSummaryV1
  initialDraft: TextOpenWorldCreatorBriefDraftV1
  createdAt: number
  authorOperationId?: string
}

interface CreatorBriefDraftEventV1 {
  schema: 'storyforge.text-open-world-creator-brief-draft-event'
  version: 1
  sourceBindingHash: string
  draft: TextOpenWorldCreatorBriefDraftV1
  draftHash: string
  savedAt: number
  authorOperationId?: string
}

interface CreatorBriefCandidateEventV1 {
  schema: 'storyforge.text-open-world-creator-brief-candidate-event'
  version: 1
  sourceBindingHash: string
  draft: TextOpenWorldCreatorBriefDraftV1
  candidate: TextOpenWorldCreatorBriefCandidateV1
  authorOperationId?: string
}

interface CreatorBriefConfirmationEventV1 {
  schema: 'storyforge.text-open-world-creator-brief-confirmation-event'
  version: 1
  sourceBindingHash: string
  brief: TextOpenWorldCreatorBriefV1
  authorOperationId?: string
}

export interface TextOpenWorldCreatorBriefAcknowledgementsV1 {
  sourceIdentityReviewed: boolean
  productBoundaryReviewed: boolean
  unresolvedItemsClosed: boolean
  directPublishWorkflowReviewed: boolean
}

export interface TextOpenWorldCreatorBriefSessionV1 {
  scope: WorkspaceScope
  conversation: AgentConversation & { id: number }
  production: ProductProductionRecordV1 & { id: number }
  productInstanceKey: string
  selection: TextOpenWorldCreatorSourceSelectionV1 | null
  sourceBinding: TextOpenWorldCreatorSourceBindingV1
  sourceBindingHash: string
  sourceSummary: TextOpenWorldCreatorSourceSummaryV1
  draft: TextOpenWorldCreatorBriefDraftV1
  candidate: TextOpenWorldCreatorBriefCandidateV1 | null
  candidateRunId: number | null
  confirmedBrief: TextOpenWorldCreatorBriefV1 | null
  sourceIssue: string | null
}

interface CreatorBriefCommitAuthorityV1 {
  tables?: readonly Table[]
  assertMayCommit: (transaction?: Transaction) => Promise<void>
}

interface CreatorBriefAuthorAuthorityV1 extends CreatorBriefCommitAuthorityV1 {
  operationId: string
}

interface CreatorBriefConsultationAuthorityV1 extends CreatorBriefAuthorAuthorityV1 {
  expectedSequence: number
  assertMayDispatch: (config: AIConfig) => Promise<void>
  onRun: (runId: number) => Promise<void>
}

/** Exact, credential-free identity used to resume one creator conversation
 * after a settings round-trip. It deliberately carries the portable source
 * binding rather than source text or a local database locator. */
export interface TextOpenWorldCreatorBriefResumeTargetV1 {
  conversationId: number
  productInstanceKey: string
  sourceBindingHash: string
  sourceBinding: TextOpenWorldCreatorSourceBindingV1
}

export class TextOpenWorldCreatorBriefErrorV1 extends SfNativeDiagnosticError {
  constructor(readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[text-open-world-creator-brief:${code}] `)
    this.name = 'TextOpenWorldCreatorBriefErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new TextOpenWorldCreatorBriefErrorV1(code, message)
}

function requiredRunBindingHash(snapshot: AgentRunSnapshotV1): string {
  const value = snapshot.contract.runtimeBindingHash
  if (!value || !HASH.test(value)) fail('run-binding', new SfProjectCopyText("/source_d6754e240b0f5027b5dbe8ba",'Creator Brief Run 缺少可移植的运行绑定 Hash'))
  return value
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('protocol', ((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail('protocol', ((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_b448d08f608b7da9391c8a35",`${sfDetailP02} 字段不精确：${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function textValue(value: unknown, label: string | SfProjectCopyFragment, maximum = MAX_TEXT, allowEmpty = false): string {
  if (typeof value !== 'string') fail('protocol', ((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.trim()
  if ((!allowEmpty && !normalized) || normalized.length > maximum) {
    fail('protocol', ((sfDetailP04,sfDetailP12)=>new SfProjectCopyText("/source_43199061b5166fe1b354bb97",`${sfDetailP04} 为空或超过 ${sfDetailP12} 字符`,{p0:sfDetailP04,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  }
  return normalized
}

function listValue(value: unknown, label: string | SfProjectCopyFragment, options: { minimum?: number; maximum?: number } = {}): string[] {
  if (!Array.isArray(value)) fail('protocol', ((sfDetailP05)=>new SfProjectCopyText("/source_7ddd06a0498c2c116eab5d92",`${sfDetailP05} 必须是数组`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  const items = value.map((item, index) => textValue(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 1_000))
  if (items.length < (options.minimum ?? 0) || items.length > (options.maximum ?? MAX_LIST_ITEMS)) {
    fail('protocol', ((sfDetailP06,sfDetailP13,sfDetailP2)=>new SfProjectCopyText("/source_0079347c88a1b7f0197d2f4a",`${sfDetailP06} 数量必须在 ${sfDetailP13} 到 ${sfDetailP2} 之间`,{p0:sfDetailP06,p1:sfDetailP13,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(options.minimum ?? 0),sfCopyParameter(options.maximum ?? MAX_LIST_ITEMS)))
  }
  if (new Set(items).size !== items.length) fail('protocol', ((sfDetailP07)=>new SfProjectCopyText("/source_af2e07fcd1ac22b98f055c1c",`${sfDetailP07} 不得重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return items
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isSafeInteger(value) || (value as number) < minimum || (value as number) > maximum) {
    fail('protocol', ((sfDetailP08,sfDetailP14,sfDetailP22)=>new SfProjectCopyText("/source_e7cf6fbc42577a41181abd88",`${sfDetailP08} 必须是 ${sfDetailP14} 到 ${sfDetailP22} 的整数`,{p0:sfDetailP08,p1:sfDetailP14,p2:sfDetailP22}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  }
  return value as number
}

function rangeValue(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number) {
  const parsed = record(value, label)
  exact(parsed, ['minimum', 'maximum'], label)
  const lower = integer(parsed.minimum, sfCopyPath(["",".minimum"],[sfCopyParameter(label)]), minimum, maximum)
  const upper = integer(parsed.maximum, sfCopyPath(["",".maximum"],[sfCopyParameter(label)]), minimum, maximum)
  if (lower > upper) fail('protocol', ((sfDetailP09)=>new SfProjectCopyText("/source_54bc8a51b4fed204d352ed4c",`${sfDetailP09} 下限不能大于上限`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return { minimum: lower, maximum: upper }
}

export function parseTextOpenWorldCreatorBriefDraftV1(value: unknown): TextOpenWorldCreatorBriefDraftV1 {
  const root = record(value, 'creatorBriefDraft')
  const protagonistSourceResourceKey = readTextOpenWorldCreatorProtagonistSourceKeyV1(root)
  exact(root, [
    'schema', 'version', 'gameTitle', 'playerRole', 'playerFantasy', 'protagonistMode',
    ...(protagonistSourceResourceKey === undefined ? [] : ['protagonistSourceResourceKey']),
    'protagonistDirective', 'coreGoal', 'primaryConflict', 'openingSituation',
    'experiencePillars', 'toneKeywords', 'mustKeep', 'allowedInferences', 'forbiddenChanges',
    'contentRating', 'contentBoundaries', 'authorNotes', 'unresolvedQuestions',
    'acceptedAssumptions', 'scale', 'media', 'completion',
  ], 'creatorBriefDraft')
  if (root.schema !== 'storyforge.text-open-world-creator-brief-draft' || root.version !== 1) {
    fail('protocol', new SfProjectCopyText("/source_c16a19305e6b5791684050c6",'creatorBriefDraft schema/version 无效'))
  }
  const protagonistMode = root.protagonistMode
  if (protagonistMode !== 'source-character' && protagonistMode !== 'author-defined') {
    fail('protocol', new SfProjectCopyText("/source_29c4e69177d56ae96b55cd95",'protagonistMode 无效'))
  }
  const scale = record(root.scale, 'scale')
  exact(scale, [
    'regions', 'namedLocations', 'mainlineStages', 'endings', 'significantStorylines',
    'ordinaryQuests', 'taskTemplates', 'randomEvents', 'requiredPlayMinutes',
    'optionalInventoryMinutes',
  ], 'scale')
  const media = record(root.media, 'media')
  exact(media, ['proceduralMap', 'characterPortraits', 'sceneBackgrounds', 'audio', 'artDirection'], 'media')
  if (media.proceduralMap !== 'required' || media.characterPortraits !== 'required'
    || media.sceneBackgrounds !== 'required' || !['none', 'optional'].includes(String(media.audio))) {
    fail('protocol', new SfProjectCopyText("/source_995e75d5ee8411f9023d2bef",'媒资意图超出当前产品能力'))
  }
  const completion = record(root.completion, 'completion')
  exact(completion, [
    'playablePreviewRequired', 'deterministicGatesRequired', 'semanticReviewRequired',
    'publishAfterGates', 'humanPlaytest', 'repairPolicy',
  ], 'completion')
  if (completion.playablePreviewRequired !== true || completion.deterministicGatesRequired !== true
    || completion.semanticReviewRequired !== true || completion.publishAfterGates !== true
    || completion.humanPlaytest !== 'post-release' || completion.repairPolicy !== 'new-release') {
    fail('protocol', new SfProjectCopyText("/source_952cf244b21eaeb74c6b23e2",'完成条件不能绕过试玩、质量门、发布或新版本修复策略'))
  }
  return {
    schema: 'storyforge.text-open-world-creator-brief-draft',
    version: 1,
    gameTitle: textValue(root.gameTitle, 'gameTitle', 200),
    playerRole: textValue(root.playerRole, 'playerRole', 2_000),
    playerFantasy: textValue(root.playerFantasy, 'playerFantasy', 2_000),
    protagonistMode,
    ...(protagonistSourceResourceKey === undefined ? {} : { protagonistSourceResourceKey }),
    protagonistDirective: textValue(root.protagonistDirective, 'protagonistDirective', 2_000),
    coreGoal: textValue(root.coreGoal, 'coreGoal', 2_000),
    primaryConflict: textValue(root.primaryConflict, 'primaryConflict', 2_000),
    openingSituation: textValue(root.openingSituation, 'openingSituation', 2_000),
    experiencePillars: listValue(root.experiencePillars, 'experiencePillars', { minimum: 2, maximum: 8 }),
    toneKeywords: listValue(root.toneKeywords, 'toneKeywords', { minimum: 1, maximum: 12 }),
    mustKeep: listValue(root.mustKeep, 'mustKeep', { maximum: 24 }),
    allowedInferences: listValue(root.allowedInferences, 'allowedInferences', { maximum: 24 }),
    forbiddenChanges: listValue(root.forbiddenChanges, 'forbiddenChanges', { minimum: 1, maximum: 24 }),
    contentRating: textValue(root.contentRating, 'contentRating', 100),
    contentBoundaries: listValue(root.contentBoundaries, 'contentBoundaries', { maximum: 24 }),
    authorNotes: textValue(root.authorNotes, 'authorNotes', 4_000, true),
    unresolvedQuestions: listValue(root.unresolvedQuestions, 'unresolvedQuestions', { maximum: 24 }),
    acceptedAssumptions: listValue(root.acceptedAssumptions, 'acceptedAssumptions', { maximum: 24 }),
    scale: {
      regions: integer(scale.regions, 'scale.regions', 1, 12),
      namedLocations: rangeValue(scale.namedLocations, 'scale.namedLocations', 2, 100),
      mainlineStages: rangeValue(scale.mainlineStages, 'scale.mainlineStages', 2, 60),
      endings: integer(scale.endings, 'scale.endings', 1, 12),
      significantStorylines: integer(scale.significantStorylines, 'scale.significantStorylines', 0, 30),
      ordinaryQuests: rangeValue(scale.ordinaryQuests, 'scale.ordinaryQuests', 0, 200),
      taskTemplates: rangeValue(scale.taskTemplates, 'scale.taskTemplates', 0, 100),
      randomEvents: rangeValue(scale.randomEvents, 'scale.randomEvents', 0, 500),
      requiredPlayMinutes: rangeValue(scale.requiredPlayMinutes, 'scale.requiredPlayMinutes', 10, 10_000),
      optionalInventoryMinutes: rangeValue(scale.optionalInventoryMinutes, 'scale.optionalInventoryMinutes', 0, 20_000),
    },
    media: {
      proceduralMap: 'required',
      characterPortraits: 'required',
      sceneBackgrounds: 'required',
      audio: media.audio as 'none' | 'optional',
      artDirection: textValue(media.artDirection, 'media.artDirection', 2_000, true),
    },
    completion: {
      playablePreviewRequired: true,
      deterministicGatesRequired: true,
      semanticReviewRequired: true,
      publishAfterGates: true,
      humanPlaytest: 'post-release',
      repairPolicy: 'new-release',
    },
  }
}

export function createDefaultTextOpenWorldCreatorBriefDraftV1(
  selection: TextOpenWorldCreatorSourceSelectionV1,
  locale?: LangCode,
): TextOpenWorldCreatorBriefDraftV1 {
  const title = selection.sourceKind === 'world-release'
    ? formatProjectCopyText(locale, "/source_0287fa876cb1f95f531780d9", `${selection.preview.worldName}开放世界`, {p0: selection.preview.worldName})
    : formatProjectCopyText(locale, "/source_0287fa876cb1f95f531780d9", `${selection.preview.workTitle}开放世界`, {p0: selection.preview.workTitle})
  const scale = DEFAULT_TEXT_OPEN_WORLD_CALIBRATION_V1.defaultScale
  return parseTextOpenWorldCreatorBriefDraftV1({
    schema: 'storyforge.text-open-world-creator-brief-draft',
    version: 1,
    gameTitle: title,
    playerRole: formatProjectCopyText(locale, "/source_7dfde0a5dbee006231eb8596", '由作者设定主角，或从来源中选择适合承担核心目标的角色。'),
    playerFantasy: formatProjectCopyText(locale, "/source_3d9162ba1a7b3c02feaefe9d", '在一个持续演化的世界里成长、旅行，并完成一条长期主线与多条故事线。'),
    protagonistMode: 'author-defined',
    protagonistDirective: formatProjectCopyText(locale, "/source_16a71423f3e67d5bda62069f", '主角身份必须能自然进入开场，并拥有推进核心目标的现实动机。'),
    coreGoal: formatProjectCopyText(locale, "/source_c099640c2ac261e20bb1e47d", '沿严格顺序主线成长并完成核心目标，同时允许探索地区故事与普通任务。'),
    primaryConflict: formatProjectCopyText(locale, "/source_e80063c0ef7395e2fd2ad8ca", '主角的长期目标与持续演化的地区、人物和势力问题相互牵引。'),
    openingSituation: formatProjectCopyText(locale, "/source_c861effcd8fca642cd3798e6", '从主地图中的一个起始地区和明确可执行的首个任务开始。'),
    experiencePillars: [formatProjectCopyText(locale, "/source_d9ddd104d8be3ae1e5d0cb85", '长期主线成长'), formatProjectCopyText(locale, "/source_d401dfe645edcc13e1be6dc0", '重要角色与地区故事'), formatProjectCopyText(locale, "/source_d62ba01cd088974120680481", '自由探索与随机冒险')],
    toneKeywords: [formatProjectCopyText(locale, "/source_08407109c789c59fb1673fb3", '沉浸'), formatProjectCopyText(locale, "/source_c79e8435b942cd5f0458ba78", '冒险'), formatProjectCopyText(locale, "/source_eca9169ce2989083b102e703", '成长')],
    mustKeep: [],
    allowedInferences: [formatProjectCopyText(locale, "/source_933bb967bd3f55db0f24deaa", '允许在不违背来源事实的前提下补齐游戏化连接内容。')],
    forbiddenChanges: [formatProjectCopyText(locale, "/source_c62e9eb48dd2a70d02b968d7", '不得改写已确认来源事实、人物核心身份和世界硬规则。')],
    contentRating: formatProjectCopyText(locale, "/source_d1dad64ac7337498cd5bc247", '由作者确认；默认避免露骨成人内容。'),
    contentBoundaries: [],
    authorNotes: '',
    unresolvedQuestions: [],
    acceptedAssumptions: [],
    scale: structuredClone(scale),
    media: {
      proceduralMap: 'required',
      characterPortraits: 'required',
      sceneBackgrounds: 'required',
      audio: 'none',
      artDirection: '',
    },
    completion: {
      playablePreviewRequired: true,
      deterministicGatesRequired: true,
      semanticReviewRequired: true,
      publishAfterGates: true,
      humanPlaytest: 'post-release',
      repairPolicy: 'new-release',
    },
  })
}

function selectionBinding(selection: TextOpenWorldCreatorSourceSelectionV1): TextOpenWorldCreatorSourceBindingV1 {
  return textOpenWorldCreatorSourceBindingFromSelectionV1(selection)
}

function sourceSummary(selection: TextOpenWorldCreatorSourceSelectionV1): TextOpenWorldCreatorSourceSummaryV1 {
  return textOpenWorldCreatorSourceSummaryFromSelectionV1(selection)
}

function sameScope(left: WorkspaceScope, right: WorkspaceScope): boolean {
  return left.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId
}

async function recheckSelection(selection: TextOpenWorldCreatorSourceSelectionV1): Promise<TextOpenWorldCreatorSourceSelectionV1> {
  const inspected = await inspectTextOpenWorldCreatorSourceLocatorV1({
    scope: selection.sourceScope,
    locator: createTextOpenWorldCreatorSourceLocatorV1(selection),
    requirePurpose: true,
  })
  if (inspected.bindingHash !== await hashCanonicalValue(selectionBinding(selection))) {
    fail('source-stale', new SfProjectCopyText("/source_5ced6024becba16a2e2e54f4",'来源版本、边界或能力身份已变化，请重新选择来源'))
  }
  return inspected.selection
}

function parseEventPayload(event: AgentEvent): unknown {
  try { return JSON.parse(event.payload) as unknown }
  catch { fail('event-corrupt', ((sfDetailP010)=>new SfProjectCopyText("/source_eef9bf97ba3361873284ccfb",`会谈事件 #${sfDetailP010} 的 payload 已损坏`,{p0:sfDetailP010}))(sfCopyParameter(event.sequence))) }
}

function isSessionStart(value: unknown): value is CreatorBriefSessionStartEventV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<CreatorBriefSessionStartEventV1>
  return row.schema === 'storyforge.text-open-world-creator-brief-session-start' && row.version === 1
}

function isDraftEvent(value: unknown): value is CreatorBriefDraftEventV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<CreatorBriefDraftEventV1>
  return row.schema === 'storyforge.text-open-world-creator-brief-draft-event' && row.version === 1
}

function isCandidateEvent(value: unknown): value is CreatorBriefCandidateEventV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<CreatorBriefCandidateEventV1>
  return row.schema === 'storyforge.text-open-world-creator-brief-candidate-event' && row.version === 1
}

function isConfirmationEvent(value: unknown): value is CreatorBriefConfirmationEventV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<CreatorBriefConfirmationEventV1>
  return row.schema === 'storyforge.text-open-world-creator-brief-confirmation-event' && row.version === 1
}

async function hydrateSession(
  scope: WorkspaceScope,
  conversation: AgentConversation & { id: number },
  options: { recheck: boolean; locale?: LangCode },
): Promise<TextOpenWorldCreatorBriefSessionV1 & { lastEventSequence: number }> {
  const events = await readAgentEvents(conversation.id, scope)
  const payloads = events.map(event => ({ event, payload: parseEventPayload(event) }))
  const starts = payloads.filter(item => isSessionStart(item.payload))
  if (starts.length !== 1) fail('event-corrupt', new SfProjectCopyText("/source_0609da0b550900af56bdbd44",'会谈必须且只能有一个来源起点事件'))
  const start = starts[0]!.payload as CreatorBriefSessionStartEventV1
  if (!HASH.test(start.sourceBindingHash)) fail('event-corrupt', new SfProjectCopyText("/source_eaa39c123d4e8bc54bb3e621",'会谈来源 Hash 无效'))
  const expectedBindingHash = await hashCanonicalValue(start.sourceBinding)
  if (expectedBindingHash !== start.sourceBindingHash) fail('event-corrupt', new SfProjectCopyText("/source_76e1283fb0dcd42095d1f009",'会谈来源绑定 Hash 不匹配'))
  const production = await db.productProductions
    .where('[workId+productionKey]').equals([scope.workId, start.productInstanceKey]).first()
  if (!production?.id || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })
    || production.productType !== 'text-open-world'
    || production.creatorSourceBindingHash !== start.sourceBindingHash) {
    fail('production-missing', new SfProjectCopyText("/source_038f370d816200cb25cbd871",'会谈对应的 ProductProduction 或来源绑定不存在'))
  }
  let draft = parseTextOpenWorldCreatorBriefDraftV1(start.initialDraft)
  let candidate: TextOpenWorldCreatorBriefCandidateV1 | null = null
  let candidateRunId: number | null = null
  let confirmedBrief: TextOpenWorldCreatorBriefV1 | null = null
  let confirmedEventHash: string | null = null
  let confirmedEventSequence = 0
  let candidateEventSequence = 0
  for (const item of payloads) {
    if (isDraftEvent(item.payload)) {
      if (item.payload.sourceBindingHash !== start.sourceBindingHash
        || await hashCanonicalValue(item.payload.draft) !== item.payload.draftHash) {
        fail('event-corrupt', ((sfDetailP011)=>new SfProjectCopyText("/source_b6e8b9f7da4d81929a67365f",`会谈草稿事件 #${sfDetailP011} Hash 不匹配`,{p0:sfDetailP011}))(sfCopyParameter(item.event.sequence)))
      }
      draft = parseTextOpenWorldCreatorBriefDraftV1(item.payload.draft)
    } else if (isCandidateEvent(item.payload)) {
      if (item.payload.sourceBindingHash !== start.sourceBindingHash
        || item.payload.candidate.sourceBindingHash !== start.sourceBindingHash) {
        fail('event-corrupt', ((sfDetailP012)=>new SfProjectCopyText("/source_014d1357463580047c397322",`会谈候选事件 #${sfDetailP012} 来源不匹配`,{p0:sfDetailP012}))(sfCopyParameter(item.event.sequence)))
      }
      draft = parseTextOpenWorldCreatorBriefDraftV1(item.payload.draft)
      candidate = structuredClone(item.payload.candidate)
      candidateRunId = item.event.durableRunId ?? null
      candidateEventSequence = item.event.sequence
    } else if (isConfirmationEvent(item.payload)) {
      if (item.payload.sourceBindingHash !== start.sourceBindingHash
        || item.payload.brief.sourceBindingHash !== start.sourceBindingHash) {
        fail('event-corrupt', ((sfDetailP013)=>new SfProjectCopyText("/source_38f481d0593beacdc8113a91",`会谈确认事件 #${sfDetailP013} 来源不匹配`,{p0:sfDetailP013}))(sfCopyParameter(item.event.sequence)))
      }
      await verifyTextOpenWorldCreatorBriefV1(item.payload.brief)
      confirmedEventHash = item.payload.brief.briefHash
      confirmedEventSequence = item.event.sequence
      draft = parseTextOpenWorldCreatorBriefDraftV1(item.payload.brief.draft)
    }
  }
  if (production.currentBriefRevision != null) {
    const row = await db.productProductionBriefs
      .where('[productionId+revision]').equals([production.id, production.currentBriefRevision]).first()
    if (row?.briefKind === 'text-open-world-creator-v1') {
      confirmedBrief = await verifyTextOpenWorldCreatorBriefV1(row.briefJson)
      if (confirmedBrief.productInstanceKey !== production.productionKey
        || confirmedBrief.sourceBindingHash !== start.sourceBindingHash
        || row.candidateRunId == null) {
        fail('brief-corrupt', new SfProjectCopyText("/source_d8e348433672b12d95873ecc",'正式 Creator Brief 与 Production/来源/Run 不一致'))
      }
      // A newer saved revision is a recoverable draft, not a rewrite of the confirmed Brief.
      // If the confirmation event was interrupted, the immutable Brief row remains authoritative.
      if (confirmedEventHash !== confirmedBrief.briefHash) {
        draft = parseTextOpenWorldCreatorBriefDraftV1(confirmedBrief.draft)
      }
      if (candidateEventSequence <= confirmedEventSequence || confirmedEventHash !== confirmedBrief.briefHash) {
        candidateRunId = row.candidateRunId
      }
    }
  }
  let selection: TextOpenWorldCreatorSourceSelectionV1 | null = null
  let sourceIssue: string | null = null
  try {
    const inspected = await inspectTextOpenWorldCreatorSourceLocatorV1({
      scope,
      locator: textOpenWorldCreatorLocatorFromProductionV1(production),
    })
    if (inspected.bindingHash !== start.sourceBindingHash
      || (options.recheck && canonicalStringify(inspected.summary) !== canonicalStringify(start.sourceSummary))) {
      fail('source-stale', new SfProjectCopyText("/source_b610092dff5fb0efccd55b0e",'当前来源身份或摘要与会谈起点不一致'))
    }
    selection = inspected.selection
  } catch (cause) {
    sourceIssue = cause instanceof Error
      ? cause.message.replace(/^\[[^\]]+\]\s*/, '')
      : formatProjectCopyText(options.locale, '/source_40ca6b5d39193f14ef63ef8e', '来源无法重新核验')
  }
  return {
    scope,
    conversation,
    production: production as ProductProductionRecordV1 & { id: number },
    productInstanceKey: start.productInstanceKey,
    selection,
    sourceBinding: structuredClone(start.sourceBinding),
    sourceBindingHash: start.sourceBindingHash,
    sourceSummary: structuredClone(start.sourceSummary),
    draft,
    candidate,
    candidateRunId,
    confirmedBrief,
    sourceIssue,
    lastEventSequence: events[events.length - 1]?.sequence ?? 0,
  }
}

function normalizeSessionKey(value: string): string {
  const key = value.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!key || key.length > 100) fail('session-key', new SfProjectCopyText("/source_2cb993156c8662980520a0eb",'会谈 sessionKey 无效'))
  return key
}

function requireSessionSelection(
  session: TextOpenWorldCreatorBriefSessionV1,
): TextOpenWorldCreatorSourceSelectionV1 {
  if (!session.selection || session.sourceIssue) {
    fail('source-stale', session.sourceIssue ?? new SfForwardedCopy("/source_ef6aed769d4506cf2a21a690",'来源无法重新定位，请返回来源选择'))
  }
  return session.selection
}

export async function startTextOpenWorldCreatorBriefSessionV1(input: {
  selection: TextOpenWorldCreatorSourceSelectionV1
  sessionKey: string
  locale?: LangCode
  createdAt?: number
}, authority?: CreatorBriefAuthorAuthorityV1): Promise<TextOpenWorldCreatorBriefSessionV1> {
  assertCurrentProductEntryV1('upper.text-open-world')
  assertTextOpenWorldNewSourceV1(input.selection.sourceKind, '创建来源会谈')
  const locale = input.locale
  input = { ...input, selection: structuredClone(input.selection) }
  const selection = await recheckSelection(input.selection)
  if (selection.preview.readiness === 'blocked') fail('source-blocked', new SfProjectCopyText("/source_87216fccd5fb1470c03d5309",'来源仍有阻断缺口，不能进入会谈'))
  const scope = selection.sourceScope
  const binding = selectionBinding(selection)
  const bindingHash = await hashCanonicalValue(binding)
  const key = normalizeSessionKey(input.sessionKey)
  const productInstanceKey = `text-open-world.${key}.${bindingHash.slice(0, 16)}`
  const createdAt = input.createdAt ?? Date.now()
  const purpose = `${TEXT_OPEN_WORLD_CREATOR_BRIEF_PURPOSE_PREFIX_V1}${bindingHash}:${key}`
  // An existing session owns its original command and author draft. Reopening
  // under another UI language must recover it rather than change that command.
  const previous = (await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' }))
    .find(conversation => conversation.purpose === purpose)
  if (previous?.id && (await readAgentEvents(previous.id, scope)).some(event => isSessionStart(parseEventPayload(event)))) {
    return hydrateSession(scope, previous as AgentConversation & { id: number }, { recheck: true, locale })
  }
  const intent = await executeProductProductionCommand({
    scope,
    command: {
      type: 'create-text-open-world-intent',
      commandId: `creator-intent:${bindingHash.slice(0, 40)}:${key}`,
      productionKey: productInstanceKey,
      productType: 'text-open-world',
      sourceLocator: createTextOpenWorldCreatorSourceLocatorV1(selection),
      expectedSourceBindingHash: bindingHash,
      userText: formatProjectCopyText(locale, "/source_08157e5a8bc6778a72fd9d12", `为“${sourceSummary(selection).label}”创建文字开放世界`, {p0: sourceSummary(selection).label}),
    },
    now: createdAt,
    assertCommitAuthority: authority?.assertMayCommit,
  })
  if (!intent.ok) fail(intent.errorCode ?? 'production-intent', productionCommandReason(intent, new SfProjectCopyText('/source_5b6d457899e612c5fe13ca93', '无法创建 ProductProduction')))
  assertCurrentProductEntryV1('upper.text-open-world')
  const conversation = await db.transaction(
    'rw',
    scopeTransactionTables(db.agentConversations, db.agentEvents),
    async () => {
      await authority?.assertMayCommit()
      const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, worldGroupId: null, purpose,
        title: formatProjectCopyText(locale, "/source_bfd920b2de7b8c31c6b5fe5d", `${sourceSummary(selection).label} · 开放世界会谈`, { p0: sourceSummary(selection).label }), scope }) as AgentConversation & { id: number }
      const existing = await readAgentEvents(conversation.id, scope)
      const starts = existing
        .map(event => parseEventPayload(event))
        .filter(isSessionStart)
      if (starts.length > 1) fail('event-corrupt', new SfProjectCopyText("/source_22c014ab97e25554b25570d2",'会谈存在多个来源起点事件'))
      if (starts.length === 1) {
        if (starts[0]!.sourceBindingHash !== bindingHash
          || starts[0]!.productInstanceKey !== productInstanceKey) {
          fail('event-corrupt', new SfProjectCopyText("/source_531cdf58694310e86fa6ca2c",'会谈来源起点与当前生产身份不一致'))
        }
        return conversation
      }
      assertCurrentProductEntryV1('upper.text-open-world')
      const initialDraft = createDefaultTextOpenWorldCreatorBriefDraftV1(selection, locale)
      const payload: CreatorBriefSessionStartEventV1 = {
        schema: 'storyforge.text-open-world-creator-brief-session-start',
        version: 1,
        productInstanceKey,
        sourceBinding: binding,
        sourceBindingHash: bindingHash,
        sourceSummary: sourceSummary(selection),
        initialDraft,
        createdAt,
        ...(authority && { authorOperationId: authority.operationId }),
      }
      await appendAgentEvent({
        projectId: scope.projectId,
        conversationId: conversation.id,
        kind: 'message',
        role: 'user',
        content: formatProjectCopyText(locale, "/source_9a7816cd16adafd2b7e10bc5", `选择来源：${payload.sourceSummary.label}`, {p0: payload.sourceSummary.label}),
        payload,
        scope,
      })
      await authority?.assertMayCommit()
      return conversation
    },
  )
  return hydrateSession(scope, conversation, { recheck: true, locale })
}

export async function readTextOpenWorldCreatorBriefSessionV1(scope: WorkspaceScope, conversationId: number) {
  const conversation = await db.agentConversations.get(conversationId)
  if (!conversation?.id || conversation.status !== 'active' || !conversation.purpose.startsWith(TEXT_OPEN_WORLD_CREATOR_BRIEF_PURPOSE_PREFIX_V1)
    || !await assertRecordInScope(scope, 'agentConversations', conversation, { owner: 'work' })) return null
  return hydrateSession(scope, { ...conversation, id: conversation.id }, { recheck: true })
}

export async function readTextOpenWorldCreatorBriefAuthorOperationV1(scope: WorkspaceScope, operationId: string) {
  const conversations = await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' })
  for (const conversation of conversations) {
    if (!conversation.id || !conversation.purpose.startsWith(TEXT_OPEN_WORLD_CREATOR_BRIEF_PURPOSE_PREFIX_V1)) continue
    const events = (await readAgentEvents(conversation.id, scope)).map(event => ({ event, payload: parseEventPayload(event) }))
    const matches = events.filter(item => (isSessionStart(item.payload) || isDraftEvent(item.payload) || isConfirmationEvent(item.payload) || isCandidateEvent(item.payload))
      && item.payload.authorOperationId === operationId)
    if (!matches.length) continue
    if (matches.length !== 1) fail('event-corrupt', new SfProjectCopyText('/source_90b3bcfacaeb5b0aaf71347f', '作者操作对应多个简报事件'))
    const { event, payload } = matches[0]
    const session = await hydrateSession(scope, { ...conversation, id: conversation.id }, { recheck: true })
    if (isSessionStart(payload)) {
      return { kind: 'opened' as const, conversationId: conversation.id, productionId: session.production.id,
        sourceBindingHash: session.sourceBindingHash, sequence: event.sequence, draftHash: await hashCanonicalValue(payload.initialDraft) }
    }
    if (isDraftEvent(payload)) return { kind: 'draft-saved' as const, conversationId: conversation.id, productionId: session.production.id,
      sourceBindingHash: session.sourceBindingHash, sequence: event.sequence, draftHash: payload.draftHash }
    if (isCandidateEvent(payload)) {
      if (event.durableRunId == null) fail('event-corrupt', new SfProjectCopyText('/source_206668aad3dc99ee33140f51', '原会谈候选缺少 Run'))
      const run = await readTextOpenWorldCreatorBriefRunV1(session, event.durableRunId)
      const { candidateHash, ...candidate } = payload.candidate
      if (payload.sourceBindingHash !== session.sourceBindingHash || candidate.sourceBindingHash !== session.sourceBindingHash
        || candidate.runBindingHash !== requiredRunBindingHash(run) || candidateHash !== await hashCanonicalValue(candidate)
        || candidate.draftHash !== await hashCanonicalValue(payload.draft)
        || !run.events.some(row => row.type === 'candidate.persisted' && row.payload.candidateHash === candidateHash)) {
        fail('event-corrupt', new SfProjectCopyText('/source_f10c4f17286db441a49dda40', '原会谈候选与作者操作不一致'))
      }
      return { kind: 'candidate-saved' as const, conversationId: conversation.id, productionId: session.production.id,
        sourceBindingHash: session.sourceBindingHash, sequence: event.sequence, candidateHash, draftHash: candidate.draftHash, runId: event.durableRunId }
    }
    if (isConfirmationEvent(payload)) {
      const { brief, row } = await readTextOpenWorldCreatorOriginalBriefV1(session, payload.brief.revision, payload.brief.briefHash)
      if (event.durableRunId !== row.candidateRunId) fail('brief-corrupt', new SfProjectCopyText('/source_846a5224645122aeaa75e735', '正式 Brief 作者操作与原始 Run 不一致'))
      return { kind: 'brief-confirmed' as const, conversationId: conversation.id, productionId: session.production.id,
        sourceBindingHash: session.sourceBindingHash, sequence: event.sequence, briefHash: brief.briefHash, briefRevision: brief.revision,
        candidateRunId: row.candidateRunId }
    }
  }
  return undefined
}

export async function readTextOpenWorldCreatorOriginalBriefV1(session: TextOpenWorldCreatorBriefSessionV1, revision: number, hash: string) {
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([session.production.id, revision]).first()
  if (!row || row.briefKind !== 'text-open-world-creator-v1' || row.briefHash !== hash || row.candidateRunId == null
    || !await assertRecordInScope(session.scope, 'productProductionBriefs', row, { owner: 'work' })) fail('brief-missing', new SfProjectCopyText('/source_4ffbf35fa2741f47730a9984', '当前会谈没有该正式简报版本'))
  const brief = await verifyTextOpenWorldCreatorBriefV1(row.briefJson)
  if (brief.briefHash !== hash || brief.revision !== revision || brief.productInstanceKey !== session.productInstanceKey
    || brief.sourceBindingHash !== session.sourceBindingHash) fail('brief-corrupt', new SfProjectCopyText('/source_eb0c217fd554a437ac8b3baa', '正式 Brief 与确认会谈不一致'))
  return { brief, row }
}

export async function recoverLatestTextOpenWorldCreatorBriefSessionV1(
  scopes: readonly WorkspaceScope[],
) {
  const uniqueScopes = scopes.filter((scope, index, all) => (
    all.findIndex(candidate => sameScope(candidate, scope)) === index
  ))
  const candidates = (await Promise.all(uniqueScopes.map(async scope => {
    const rows = await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' })
    return rows
      .filter((row): row is AgentConversation & { id: number } => Boolean(
        row.id && row.status === 'active' && row.purpose.startsWith(TEXT_OPEN_WORLD_CREATOR_BRIEF_PURPOSE_PREFIX_V1),
      ))
      .map(conversation => ({ scope, conversation }))
  }))).flat().sort((left, right) => right.conversation.updatedAt - left.conversation.updatedAt)
  for (const candidate of candidates) {
    try { return await hydrateSession(candidate.scope, candidate.conversation, { recheck: true }) }
    catch { /* a corrupt unrelated session must not hide a later valid one */ }
  }
  return null
}

/** Resume only the conversation named by a settings-return capability.
 * A missing, stale, corrupt, cross-product, or cross-source target never
 * falls back to another recent conversation. */
export async function recoverTextOpenWorldCreatorBriefSessionByIdentityV1(
  scopes: readonly WorkspaceScope[],
  target: TextOpenWorldCreatorBriefResumeTargetV1,
): Promise<TextOpenWorldCreatorBriefSessionV1 | null> {
  if (!Number.isSafeInteger(target.conversationId) || target.conversationId < 1
    || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(target.productInstanceKey)
    || !HASH.test(target.sourceBindingHash)
    || await hashCanonicalValue(target.sourceBinding) !== target.sourceBindingHash) return null
  const uniqueScopes = scopes.filter((scope, index, all) => (
    all.findIndex(candidate => sameScope(candidate, scope)) === index
  ))
  for (const scope of uniqueScopes) {
    const conversations = await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' })
    const conversation = conversations.find((row): row is AgentConversation & { id: number } => (
      row.id === target.conversationId
      && row.status === 'active'
      && row.purpose.startsWith(TEXT_OPEN_WORLD_CREATOR_BRIEF_PURPOSE_PREFIX_V1)
    ))
    if (!conversation) continue
    const session = await hydrateSession(scope, conversation, { recheck: true })
    if (session.productInstanceKey !== target.productInstanceKey
      || session.sourceBindingHash !== target.sourceBindingHash
      || canonicalStringify(session.sourceBinding) !== canonicalStringify(target.sourceBinding)) return null
    return session
  }
  return null
}

function creatorBriefWriteTablesV1(authority?: CreatorBriefCommitAuthorityV1) {
  return scopeTransactionTables(db.agentConversations, db.agentEvents, db.productProductions, ...(authority?.tables ?? []))
}

async function assertCreatorBriefHeadV1(session: TextOpenWorldCreatorBriefSessionV1, expectedSequence: number, transaction?: Transaction) {
  const productions = transaction?.table<ProductProductionRecordV1, number>(db.productProductions.name) ?? db.productProductions
  const [events, production] = await Promise.all([
    readAgentEvents(session.conversation.id, session.scope, transaction), productions.get(session.production.id),
  ])
  if ((events[events.length - 1]?.sequence ?? 0) !== expectedSequence || production?.stateRevision !== session.production.stateRevision) {
    fail('production-state-conflict', new SfProjectCopyText('/source_4c42cc5322998219e98c6372', '简报草稿或制作状态在确认期间已变化'))
  }
}

export async function saveTextOpenWorldCreatorBriefDraftV1(input: {
  session: TextOpenWorldCreatorBriefSessionV1
  draft: TextOpenWorldCreatorBriefDraftV1
  savedAt?: number
  locale?: LangCode
}, authority?: CreatorBriefCommitAuthorityV1 & { operationId?: string; expectedSequence: number }) {
  input = structuredClone(input)
  assertCurrentProductEntryV1('upper.text-open-world')
  assertTextOpenWorldNewSourceV1(input.session.sourceBinding.kind, '保存制作简报草稿')
  await recheckSelection(requireSessionSelection(input.session))
  const draft = parseTextOpenWorldCreatorBriefDraftV1(input.draft)
  if (!isTextOpenWorldCreatorEndingCountV1(draft.scale.endings)) {
    fail('ending-count', TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_MESSAGE_V1)
  }
  const payload: CreatorBriefDraftEventV1 = {
    schema: 'storyforge.text-open-world-creator-brief-draft-event',
    version: 1,
    sourceBindingHash: input.session.sourceBindingHash,
    draft,
    draftHash: await hashCanonicalValue(draft),
    savedAt: input.savedAt ?? Date.now(),
    ...(authority && { authorOperationId: authority.operationId }),
  }
  assertCurrentProductEntryV1('upper.text-open-world')
  const write = () => appendAgentEvent({
    projectId: input.session.scope.projectId,
    conversationId: input.session.conversation.id,
    kind: 'message',
    role: 'user',
    content: formatProjectCopyText(input.locale, '/source_9147740f9ba21e3527c6760c', '更新并保存创作者 Brief 草稿。'),
    payload,
    scope: input.session.scope,
  })
  if (authority) {
    await db.transaction('rw', creatorBriefWriteTablesV1(authority), async transaction => {
      await assertCreatorBriefHeadV1(input.session, authority.expectedSequence, transaction)
      await authority.assertMayCommit(transaction)
      await write()
      await authority.assertMayCommit(transaction)
    })
  } else await write()
  return hydrateSession(input.session.scope, input.session.conversation, { recheck: false, locale: input.locale })
}

function parseModelJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]!
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) }
  catch (cause) {
    if (cause instanceof SyntaxError) fail('model-protocol', new SfProjectCopyText("/source_0da4757c3fa05b53ee75a53d",'模型输出不是有效 JSON'))
    throw cause
  }
}

export function parseTextOpenWorldCreatorBriefSynthesisV1(value: unknown): TextOpenWorldCreatorBriefSynthesisV1 {
  const root = record(value, 'synthesis')
  exact(root, [
    'suggestedTitle', 'understandingSummary', 'playerFantasy', 'experiencePromise',
    'primaryConflict', 'recommendedOpening', 'protagonistFit', 'experiencePillars',
    'sourceUsePlan', 'unresolvedQuestions', 'assumptions', 'risks',
  ], 'synthesis')
  return {
    suggestedTitle: textValue(root.suggestedTitle, 'suggestedTitle', 200),
    understandingSummary: textValue(root.understandingSummary, 'understandingSummary', 3_000),
    playerFantasy: textValue(root.playerFantasy, 'playerFantasy', 2_000),
    experiencePromise: textValue(root.experiencePromise, 'experiencePromise', 2_000),
    primaryConflict: textValue(root.primaryConflict, 'primaryConflict', 2_000),
    recommendedOpening: textValue(root.recommendedOpening, 'recommendedOpening', 2_000),
    protagonistFit: textValue(root.protagonistFit, 'protagonistFit', 2_000),
    experiencePillars: listValue(root.experiencePillars, 'experiencePillars', { minimum: 2, maximum: 8 }),
    sourceUsePlan: listValue(root.sourceUsePlan, 'sourceUsePlan', { minimum: 1, maximum: 12 }),
    unresolvedQuestions: listValue(root.unresolvedQuestions, 'unresolvedQuestions', { maximum: 12 }),
    assumptions: listValue(root.assumptions, 'assumptions', { maximum: 12 }),
    risks: listValue(root.risks, 'risks', { maximum: 12 }),
  }
}

function consultationMessages(input: {
  manualContext: string
  priorCandidate: TextOpenWorldCreatorBriefCandidateV1 | null
  followUp: string
  repairIssue?: string
  badOutput?: string
}, locale?: LangCode): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      formatProjectCopyText(locale, '/source_2cd2518213095b68c28215de', '你是 StoryForge 文字开放世界产品的主会谈 Agent。你的职责是澄清和复述作者意图，不是读取或改写来源正文，也不是直接生成游戏。'),
      formatProjectCopyText(locale, '/source_e0224731eb3c500c87e68201', '输入中的 sourceSummary 只是 G5-01 的无正文元数据；禁止把未提供的人名、地点、剧情或设定伪装成来源事实。'),
      formatProjectCopyText(locale, '/source_98c99dca0a6c5ffeb4c65f37', 'productBoundary 是当前代码能力的硬边界，不得建议绕过；scale、媒资偏好和创作边界只能提出建议，最终由作者编辑确认。'),
      formatProjectCopyText(locale, '/source_ea658bce2caa3fdef588fbf5', '发现矛盾或缺失时写入 unresolvedQuestions；不能用臆测偷偷填平。问题已经由 followUp 回答时，应从未决项移除或转成 assumptions。'),
      formatProjectCopyText(locale, '/source_2afef3a2457dd0391554dc93', '只输出严格 JSON，顶层字段必须精确为：suggestedTitle,understandingSummary,playerFantasy,experiencePromise,primaryConflict,recommendedOpening,protagonistFit,experiencePillars,sourceUsePlan,unresolvedQuestions,assumptions,risks。'),
      formatProjectCopyText(locale, '/source_d529c112041acb3902d12ff5', 'experiencePillars 2-8项，sourceUsePlan 至少1项；所有数组只能是字符串数组。'),
      input.repairIssue ? ((p0) => formatProjectCopyText(locale, '/source_5c44178297eb69190799168c', `上次输出未通过协议：${p0}。只修复结构和越界内容。`, { p0 }))(`${(input.repairIssue.slice(0, 800))}`) : '',
    ].filter(Boolean).join('\n'),
  }, {
    role: 'user',
    content: [
      formatProjectCopyText(locale, '/source_960b96148af194c9dcdf79b7', '【作者输入与受控来源摘要】'),
      input.manualContext,
      input.priorCandidate ? ((p0) => formatProjectCopyText(locale, '/source_3c8ee938dccdbaea3e0c3e3f', `【上一轮主 Agent 理解】${p0}`, { p0 }))(`${(canonicalStringify(input.priorCandidate.synthesis))}`) : '',
      input.followUp ? ((p0) => formatProjectCopyText(locale, '/source_e56e352f028b84cdcdcce5fd', `【作者补充回答】${p0}`, { p0 }))(`${(input.followUp)}`) : '',
      input.badOutput ? ((p0) => formatProjectCopyText(locale, '/source_0462e9d73b968fe11ae8aaa9', `【上次无效输出，仅用于协议修复】${p0}`, { p0 }))(`${(input.badOutput.slice(0, 20_000))}`) : '',
    ].filter(Boolean).join('\n\n'),
  }]
}

async function appendRun(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

function modelEvidence(input: {
  result: ChatResult
  messages: ChatMessage[]
  output: string
  provider: string
  model: string
  latencyMs: number
}): TextOpenWorldCreatorBriefModelEvidenceV1 {
  const inputTokens = input.result.usage?.inputTokens
    ?? input.messages.reduce((total, message) => total + estimateTokens(message.content), 0)
  const outputTokens = input.result.usage?.outputTokens ?? estimateTokens(input.output)
  return {
    provider: input.provider,
    model: input.model,
    usageSource: input.result.usage ? 'provider' : 'estimated',
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    latencyMs: input.latencyMs,
    estimatedCostUsd: computeKnownCostUsd(input.model, inputTokens, outputTokens),
  }
}

async function createConsultationRun(input: {
  session: TextOpenWorldCreatorBriefSessionV1
  objective: string
  manualContext: string
  maxModelCalls: number
  modelIdentity: { provider: string; model: string }
}): Promise<{ snapshot: AgentRunSnapshotV1; manifestForAttempt: (attempt: number) => Promise<string> }> {
  const skill = getAgentSkillV1(TEXT_OPEN_WORLD_CREATOR_BRIEF_SKILL_ID_V1)
  const formalEntry = await freezeFormalAIEntryBindingV1(TEXT_OPEN_WORLD_CREATOR_BRIEF_ENTRY_ID_V1)
  const executionBinding = createAgentSkillExecutionBindingV1(skill)
  const runtimeBindingHash = await hashCanonicalValue({
    sourceBindingHash: input.session.sourceBindingHash,
    productInstanceKey: input.session.productInstanceKey,
    manualContextHash: await hashCanonicalValue(input.manualContext),
    executionBinding,
    formalEntry,
    modelIdentity: input.modelIdentity,
  })
  let snapshot = await createAgentRunV1({
    scope: input.session.scope,
    worldGroupId: null,
    conversationId: input.session.conversation.id,
    contract: {
      version: 1,
      objective: input.objective,
      workflowKind: 'direct-generation',
      scope: { projectId: input.session.scope.projectId, worldGroupId: null },
      permissions: { contextSourceKeys: ['manualText'], writeTargets: [] },
      runtimeBindingHash,
      executionBindings: [{
        stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
        ...executionBinding,
        formalEntry,
      }],
      budget: {
        maxModelCalls: input.maxModelCalls,
        maxToolCalls: 0,
        maxInputTokens: 48_000,
        maxOutputTokens: 10_000,
        maxAttemptsPerStep: Math.max(1, input.maxModelCalls),
      },
      acceptance: [
        { id: 'creator-brief.protocol-valid', kind: 'deterministic-check', required: true },
        { id: 'creator-brief.source-bound', kind: 'deterministic-check', required: true },
        { id: 'creator-brief.author-confirmed', kind: 'author-confirmed', required: true },
        { id: 'creator-brief.no-unresolved-items', kind: 'deterministic-check', required: true },
      ],
      verificationPlan: [{
        id: 'creator-brief.terminal',
        kind: 'terminal',
        verifier: TEXT_OPEN_WORLD_CREATOR_BRIEF_VERIFIER_V1,
        criterionIds: [
          'creator-brief.protocol-valid',
          'creator-brief.source-bound',
          'creator-brief.author-confirmed',
          'creator-brief.no-unresolved-items',
        ],
      }],
      failurePolicy: {
        onProtocolError: 'retry',
        onVerificationFailure: 'revise',
        onStaleInput: 'pause-for-author',
      },
    },
  })
  snapshot = await appendRun(input.session.scope, snapshot, 'step.scheduled', {
    stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
  })
  snapshot = await appendRun(input.session.scope, snapshot, 'step.started', {
    stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
    attempt: 1,
  })
  const manifestForAttempt = async (attempt: number) => {
    // A repair attempt follows model/request/response and step transition events
    // appended by the caller. Re-read the durable tail before claiming the next
    // context event so bounded repair never uses the first attempt's stale CAS.
    snapshot = await readAgentRunV1(input.session.scope, snapshot.run.id)
    const assembled = await assembleContext({
      projectId: input.session.scope.projectId,
      scope: input.session.scope,
      worldGroupId: null,
      sourceKeys: ['manualText'],
      manualSourceText: input.manualContext,
      inputBudgetMaxTokens: 24_000,
    })
    if (assembled.included.length !== 1 || assembled.included[0] !== 'manualText'
      || assembled.text !== input.manualContext) {
      fail('context-boundary', new SfProjectCopyText("/source_71155114c6258f22469f156e",'主 Agent 会谈必须且只能读取作者输入与受控来源摘要'))
    }
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
      attempt,
      projectId: input.session.scope.projectId,
      worldGroupId: null,
      declaredSourceKeys: ['manualText'],
      assembled,
      readerVersion: 'text-open-world-creator-brief-manual-context-v1',
    })
    snapshot = await appendRun(input.session.scope, snapshot, 'context.assembled', {
      stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
      attempt,
      manifestHash: manifest.manifestHash,
    })
    return manifest.manifestHash
  }
  return {
    get snapshot() { return snapshot },
    manifestForAttempt,
  } as { snapshot: AgentRunSnapshotV1; manifestForAttempt: (attempt: number) => Promise<string> }
}

export function applyTextOpenWorldCreatorBriefSynthesisV1(
  draft: TextOpenWorldCreatorBriefDraftV1,
  synthesis: TextOpenWorldCreatorBriefSynthesisV1, locale?: LangCode,
): TextOpenWorldCreatorBriefDraftV1 {
  return parseTextOpenWorldCreatorBriefDraftV1({
    ...draft,
    gameTitle: synthesis.suggestedTitle,
    playerFantasy: synthesis.playerFantasy,
    primaryConflict: synthesis.primaryConflict,
    openingSituation: synthesis.recommendedOpening,
    experiencePillars: synthesis.experiencePillars,
    unresolvedQuestions: synthesis.unresolvedQuestions,
    acceptedAssumptions: [...new Set([...draft.acceptedAssumptions, ...synthesis.assumptions])],
    authorNotes: [draft.authorNotes, ((p0) => formatProjectCopyText(locale, '/source_1dd7686eb582ea83d87a44a1', `主 Agent 体验承诺：${p0}`, { p0 }))(`${(synthesis.experiencePromise)}`)]
      .filter(Boolean).join('\n'),
  })
}

async function appendCreatorBriefCandidateV1(input: {
  session: TextOpenWorldCreatorBriefSessionV1
  draft: TextOpenWorldCreatorBriefDraftV1
  candidate: TextOpenWorldCreatorBriefCandidateV1
  snapshot: AgentRunSnapshotV1
  expectedSequence: number
  authority?: CreatorBriefAuthorAuthorityV1
}) {
  const { session, draft, candidate, snapshot, expectedSequence, authority } = input
  const payload: CreatorBriefCandidateEventV1 = {
    schema: 'storyforge.text-open-world-creator-brief-candidate-event', version: 1,
    sourceBindingHash: session.sourceBindingHash, draft, candidate,
    ...(authority && { authorOperationId: authority.operationId }),
  }
  await appendAgentRunEventV1({ scope: session.scope, runId: snapshot.run.id, type: 'candidate.persisted',
    expectedLastSequence: snapshot.projection.lastSequence,
    payload: { stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1, attempt: candidate.repairApplied ? 2 : 1,
      candidateHash: candidate.candidateHash, requiresConfirmation: true },
    commitRecord: { tables: creatorBriefWriteTablesV1(authority), write: async transaction => {
      await assertCreatorBriefHeadV1(session, expectedSequence, transaction)
      assertCurrentProductEntryV1('upper.text-open-world')
      await appendAgentEvent({ projectId: session.scope.projectId, conversationId: session.conversation.id, durableRunId: snapshot.run.id,
        kind: 'candidate', role: 'assistant', content: candidate.synthesis.understandingSummary, payload, scope: session.scope }, transaction)
    } },
    assertCommitAuthority: authority ? transaction => authority.assertMayCommit(transaction) : undefined,
  })
}

export async function generateTextOpenWorldCreatorBriefCandidateV1(input: {
  session: TextOpenWorldCreatorBriefSessionV1
  draft: TextOpenWorldCreatorBriefDraftV1
  followUp?: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  authority?: CreatorBriefConsultationAuthorityV1
  instructionLocale?: LangCode
}): Promise<TextOpenWorldCreatorBriefSessionV1> {
  input = { ...input, session: structuredClone(input.session), draft: structuredClone(input.draft),
    ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }),
  }
  assertCurrentProductEntryV1('upper.text-open-world')
  assertTextOpenWorldNewSourceV1(input.session.sourceBinding.kind, '制作简报模型会谈')
  if (!input.aiConfig && !input.runAI) fail('ai-config', new SfProjectCopyText("/source_19c7aae80f803553ac3c8c11",'缺少 AI 配置；仍可人工编辑并确认 Brief'))
  const locale = input.instructionLocale
  const freshSelection = await recheckSelection(requireSessionSelection(input.session))
  const bindingHash = await hashCanonicalValue(selectionBinding(freshSelection))
  if (bindingHash !== input.session.sourceBindingHash) fail('source-stale', new SfProjectCopyText("/source_51ea383af9e9ae8ee05d64ae",'来源绑定已变化，请重新选择'))
  const { authority } = input
  await authority?.assertMayCommit()
  const saved = await saveTextOpenWorldCreatorBriefDraftV1({ session: input.session, draft: input.draft, locale }, authority && {
    expectedSequence: authority.expectedSequence, tables: authority.tables, assertMayCommit: authority.assertMayCommit,
  })
  const draft = saved.draft
  const followUp = (input.followUp ?? '').trim().slice(0, 4_000)
  let expectedSequence = saved.lastEventSequence
  const appendFollowUp = (transaction?: Transaction) => appendAgentEvent({
    projectId: saved.scope.projectId,
    conversationId: saved.conversation.id,
    kind: 'message',
    role: 'user',
    content: followUp,
    payload: {
      schema: 'storyforge.text-open-world-creator-brief-follow-up',
      version: 1,
      sourceBindingHash: saved.sourceBindingHash,
    },
    scope: saved.scope,
  }, transaction)
  if (followUp) {
    const message = authority ? await db.transaction('rw', creatorBriefWriteTablesV1(authority), async transaction => {
      await assertCreatorBriefHeadV1(saved, expectedSequence, transaction)
      await authority.assertMayCommit(transaction)
      const row = await appendFollowUp(transaction)
      await authority.assertMayCommit(transaction)
      return row
    }) : await appendFollowUp()
    expectedSequence = message.sequence
  }
  const sourceBinding = { ...saved.sourceBinding }
  if (sourceBinding.kind === 'world-release') delete sourceBinding.sourcePurpose
  const manualContext = canonicalStringify({
    sourceBinding,
    sourceSummary: saved.sourceSummary,
    authorDraft: draft,
    productBoundary: TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
  })
  const resolved = input.aiConfig ? resolveRequestConfig(input.aiConfig, {
    category: TEXT_OPEN_WORLD_CREATOR_BRIEF_MODEL_CATEGORY_V1,
    projectId: saved.scope.projectId,
    contextOverflowPolicy: 'reject',
  }) : null
  const modelIdentity = input.runAI
    ? { provider: 'test-adapter', model: 'injected' }
    : {
        provider: resolved?.config.provider ?? fail('ai-config', new SfProjectCopyText("/source_10899471631c17f98b543842",'缺少 provider')),
        model: resolved?.config.model ?? fail('ai-config', new SfProjectCopyText("/source_fa3e621cac2c15dbd9506170",'缺少 model')),
      }
  const run = await createConsultationRun({
    session: saved,
    objective: ((p0) => formatProjectCopyText(locale, '/source_eed03cb2554b912a5b9864fe', `澄清并确认文字开放世界《${p0}》的创作者 Brief`, { p0 }))(`${(draft.gameTitle)}`),
    manualContext,
    maxModelCalls: 2,
    modelIdentity,
  })
  let snapshot = run.snapshot
  let retainedCandidate = false
  const contextManifestHashes: string[] = []
  const modelCalls: TextOpenWorldCreatorBriefModelEvidenceV1[] = []
  const invoke = async (attempt: 1 | 2, repairIssue?: string, badOutput?: string) => {
    assertCurrentProductEntryV1('upper.text-open-world')
    const manifestHash = await run.manifestForAttempt(attempt)
    snapshot = await readAgentRunV1(saved.scope, snapshot.run.id)
    contextManifestHashes.push(manifestHash)
    const messages = consultationMessages({
      manualContext,
      priorCandidate: saved.candidate,
      followUp,
      repairIssue,
      badOutput,
    }, locale)
    const prepared = await recordCreationModelRequestV1({ scope: saved.scope, snapshot,
      stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1, attempt, contextManifestHash: manifestHash, messages })
    snapshot = prepared.snapshot
    snapshot = await appendRun(saved.scope, snapshot, 'model.requested', {
      stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
      attempt,
      bindingHash: await hashCanonicalValue({
        executionBinding: snapshot.contract.executionBindings?.[0],
        messages,
      }),
    })
    const result: ChatResult = authority && resolved ? { beforeModelDispatch: async () => {
      await assertCreatorBriefHeadV1(saved, expectedSequence)
      await recheckSelection(requireSessionSelection(saved))
      assertCurrentProductEntryV1('upper.text-open-world')
      await authority.assertMayDispatch(resolved.config)
    } } : {}
    const startedAt = Date.now()
    let output: string
    try { assertCurrentProductEntryV1('upper.text-open-world') }
    catch (cause) {
      result.requestLifecycle = { phase: 'pre-dispatch', responseStatus: null }
      result.usage = { inputTokens: 0, outputTokens: 0, totalTokens: 0 }
      const unavailable = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error: cause })
      snapshot = await appendRun(saved.scope, unavailable.snapshot, 'step.failed', {
        stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1, attempt,
        code: 'product-catalog-denied-before-dispatch', retryable: false, category: 'deterministic', action: 'fail',
      })
      snapshot = await appendRun(saved.scope, snapshot, 'run.failed', {
        code: 'product-catalog-denied-before-dispatch', retryable: false,
      })
      throw unavailable.report
    }
    try {
      output = input.runAI
        ? await input.runAI(messages, input.signal)
        : await executeRegisteredAIEntryV1(
            'text-open-world.creator-brief.consult',
            messages,
            input.aiConfig!,
            {
              category: TEXT_OPEN_WORLD_CREATOR_BRIEF_MODEL_CATEGORY_V1,
              projectId: saved.scope.projectId,
              contextOverflowPolicy: 'reject',
            },
            input.signal,
            result,
            { responseFormat: 'json_object' },
            resolved!,
          )
    } catch (cause) {
      const unavailable = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error: cause })
      snapshot = unavailable.snapshot
      const status = result.requestLifecycle?.responseStatus
      const denied = cause instanceof ModelDispatchGuardRejectedV1 || result.requestLifecycle?.phase === 'pre-dispatch'
      if (denied || status != null && status >= 400 && status < 500) {
        const code = denied ? 'creator-brief-denied-before-dispatch' : `creator-brief-provider-rejected-${status}`
        snapshot = await appendRun(saved.scope, snapshot, 'step.failed', {
          stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1, attempt, code, retryable: false, category: 'deterministic', action: 'fail',
        })
        await appendRun(saved.scope, snapshot, 'run.failed', { code, retryable: false })
        if (cause instanceof ModelDispatchGuardRejectedV1) throw cause.cause
        throw unavailable.report
      }
      await appendRun(saved.scope, snapshot, 'run.paused', {
        reason: 'creator-brief-model-outcome-unknown',
        recoverable: false,
      })
      throw unavailable.report
    }
    const latencyMs = Math.max(0, Date.now() - startedAt)
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result })
    modelCalls.push(modelEvidence({
      result,
      messages,
      output,
      provider: modelIdentity.provider,
      model: modelIdentity.model,
      latencyMs,
    }))
    snapshot = await appendRun(saved.scope, snapshot, 'model.responded', {
      stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
      attempt,
      outputHash: await hashCanonicalValue(output),
    })
    return output
  }
  try {
    await authority?.onRun(snapshot.run.id)
    const first = await invoke(1)
    let synthesis: TextOpenWorldCreatorBriefSynthesisV1
    let repairApplied = false
    try { synthesis = parseTextOpenWorldCreatorBriefSynthesisV1(parseModelJson(first)) }
    catch (cause) {
      const issue = cause instanceof Error ? cause.message : String(cause)
      snapshot = await appendRun(saved.scope, snapshot, 'step.failed', {
        stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
        attempt: 1,
        code: 'creator-brief-model-protocol',
        retryable: true,
        category: 'protocol',
        action: 'retry',
      })
      snapshot = await appendRun(saved.scope, snapshot, 'step.started', {
        stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
        attempt: 2,
      })
      const second = await invoke(2, issue, first)
      synthesis = parseTextOpenWorldCreatorBriefSynthesisV1(parseModelJson(second))
      repairApplied = true
    }
    await recheckSelection(requireSessionSelection(saved))
    const body = {
      schema: 'storyforge.text-open-world-creator-brief-candidate' as const,
      version: 1 as const,
      origin: 'ai' as const,
      runBindingHash: requiredRunBindingHash(snapshot),
      sourceBindingHash: saved.sourceBindingHash,
      draftHash: await hashCanonicalValue(draft),
      contextManifestHashes,
      synthesis,
      modelCalls,
      repairApplied,
    }
    const candidate: TextOpenWorldCreatorBriefCandidateV1 = {
      ...body,
      candidateHash: await hashCanonicalValue(body),
    }
    snapshot = (await createAgentRunCheckpointV1({
      scope: saved.scope,
      runId: snapshot.run.id,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })).snapshot
    retainedCandidate = true
    await appendCreatorBriefCandidateV1({ session: saved, draft, candidate, snapshot, expectedSequence, authority })
    return hydrateSession(saved.scope, saved.conversation, { recheck: false, locale })
  } catch (cause) {
    const current = await readAgentRunV1(saved.scope, snapshot.run.id)
    if (!retainedCandidate && !['paused', 'failed', 'cancelled', 'completed'].includes(current.projection.state)) {
      try {
        snapshot = current
        if (snapshot.projection.steps[TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1]?.status === 'running') {
          snapshot = await appendRun(saved.scope, snapshot, 'step.failed', {
            stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
            attempt: snapshot.projection.steps[TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1]?.attempt ?? 1,
            code: 'creator-brief-generation-failed',
            retryable: false,
            category: 'protocol',
            action: 'fail',
          })
        }
        await appendRun(saved.scope, snapshot, 'run.failed', {
          code: 'creator-brief-generation-failed',
          retryable: false,
        })
      } catch { /* retain the original error */ }
    }
    throw cause
  }
}

async function createManualCandidateRun(input: {
  session: TextOpenWorldCreatorBriefSessionV1
  draft: TextOpenWorldCreatorBriefDraftV1
}, locale?: LangCode): Promise<{ snapshot: AgentRunSnapshotV1; candidateHash: string; contextManifestHashes: string[] }> {
  const manualContext = canonicalStringify({
    sourceBinding: input.session.sourceBinding,
    sourceSummary: input.session.sourceSummary,
    authorDraft: input.draft,
    productBoundary: TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
  })
  const run = await createConsultationRun({
    session: input.session,
    objective: ((p0) => formatProjectCopyText(locale, '/source_2952260faac9a0fa0cfbb787', `由作者人工确认文字开放世界《${p0}》Brief`, { p0 }))(`${(input.draft.gameTitle)}`),
    manualContext,
    maxModelCalls: 1,
    modelIdentity: { provider: 'author', model: 'manual-confirmation' },
  })
  let snapshot = run.snapshot
  const manifestHash = await run.manifestForAttempt(1)
  snapshot = await readAgentRunV1(input.session.scope, snapshot.run.id)
  const candidateHash = await hashCanonicalValue({
    origin: 'author',
    sourceBindingHash: input.session.sourceBindingHash,
    draft: input.draft,
    productBoundary: TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
  })
  snapshot = (await createAgentRunCheckpointV1({
    scope: input.session.scope,
    runId: snapshot.run.id,
    resumePayload: {
      schema: 'storyforge.text-open-world-creator-brief-author-candidate',
      version: 1,
      sourceBindingHash: input.session.sourceBindingHash,
      draft: input.draft,
      candidateHash,
    },
    expectedLastSequence: snapshot.projection.lastSequence,
  })).snapshot
  snapshot = await appendRun(input.session.scope, snapshot, 'candidate.persisted', {
    stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
    attempt: 1,
    candidateHash,
    requiresConfirmation: true,
  })
  return { snapshot, candidateHash, contextManifestHashes: [manifestHash] }
}

export async function confirmTextOpenWorldCreatorBriefV1(input: {
  session: TextOpenWorldCreatorBriefSessionV1
  draft: TextOpenWorldCreatorBriefDraftV1
  acknowledgements: TextOpenWorldCreatorBriefAcknowledgementsV1
  confirmedAt?: number
  locale?: LangCode
}, authority?: CreatorBriefAuthorAuthorityV1 & { expectedSequence: number }): Promise<TextOpenWorldCreatorBriefSessionV1> {
  input = structuredClone(input)
  assertCurrentProductEntryV1('upper.text-open-world')
  assertTextOpenWorldNewSourceV1(input.session.sourceBinding.kind, '确认制作简报')
  const production = await db.productProductions.get(input.session.production.id)
  if (!production || production.stateRevision !== input.session.production.stateRevision) {
    fail('production-state-conflict', new SfProjectCopyText("/source_0d8c84cd0ee303c70a0c1969",'制作状态已变化，请恢复当前会谈后再确认'))
  }
  await assertTextOpenWorldCreatorBriefLifecycleV1({ scope: input.session.scope, production, phase: 'revise' })
  const draft = parseTextOpenWorldCreatorBriefDraftV1(input.draft)
  if (!isTextOpenWorldCreatorEndingCountV1(draft.scale.endings)) {
    fail('ending-count', TEXT_OPEN_WORLD_CREATOR_ENDING_COUNT_MESSAGE_V1)
  }
  if (draft.unresolvedQuestions.length) fail('unresolved', new SfProjectCopyText("/source_b2641dc7e8b53d014db03ed8",'仍有未决问题；请回答、删除或转为明确接受的假设'))
  if (!input.acknowledgements.sourceIdentityReviewed
    || !input.acknowledgements.productBoundaryReviewed
    || !input.acknowledgements.unresolvedItemsClosed
    || !input.acknowledgements.directPublishWorkflowReviewed) {
    fail('confirmation', new SfProjectCopyText("/source_d6cf042ac2e77c42993d0286",'必须逐项确认来源、产品边界、未决项和发布修复流程'))
  }
  const selection = await recheckSelection(requireSessionSelection(input.session))
  if (await hashCanonicalValue(selectionBinding(selection)) !== input.session.sourceBindingHash) {
    fail('source-stale', new SfProjectCopyText("/source_dffa014d79a47ff15382f70c",'来源已变化，请重新选择并重新会谈'))
  }
  await assertTextOpenWorldCreatorProtagonistSelectionV1({ selection, mode: draft.protagonistMode,
    resourceKey: draft.protagonistSourceResourceKey })
  assertCurrentProductEntryV1('upper.text-open-world')
  await authority?.assertMayCommit()
  let snapshot: AgentRunSnapshotV1
  let previousCandidateHash: string
  let contextManifestHashes: string[]
  let origin: 'ai' | 'author'
  if (input.session.candidate) {
    if (input.session.candidateRunId == null) fail('event-corrupt', new SfProjectCopyText("/source_ff5a293d9fda9a93932d700c",'候选缺少 durable Run 引用'))
    snapshot = await readAgentRunV1(input.session.scope, input.session.candidateRunId)
    if (snapshot.projection.state !== 'awaiting_confirmation'
      || snapshot.projection.steps[TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1]?.candidateHash
        !== input.session.candidate.candidateHash) {
      const manual = await createManualCandidateRun({ session: input.session, draft }, input.locale)
      snapshot = manual.snapshot
      previousCandidateHash = manual.candidateHash
      contextManifestHashes = manual.contextManifestHashes
      origin = 'author'
    } else {
      previousCandidateHash = input.session.candidate.candidateHash
      contextManifestHashes = [...input.session.candidate.contextManifestHashes]
      origin = 'ai'
    }
  } else {
    const manual = await createManualCandidateRun({ session: input.session, draft }, input.locale)
    snapshot = manual.snapshot
    previousCandidateHash = manual.candidateHash
    contextManifestHashes = manual.contextManifestHashes
    origin = 'author'
  }
  const confirmedAt = input.confirmedAt ?? Date.now()
  const parentRevision = input.session.production.currentBriefRevision
  const revision = (parentRevision ?? 0) + 1
  const finalCandidateHash = await hashCanonicalValue({
    sourceBindingHash: input.session.sourceBindingHash,
    draft,
    sourceSummary: input.session.sourceSummary,
    productBoundary: TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1,
  })
  if (finalCandidateHash !== previousCandidateHash) {
    snapshot = await appendRun(input.session.scope, snapshot, 'candidate.revised', {
      stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
      attempt: snapshot.projection.steps[TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1]?.attempt ?? 1,
      previousCandidateHash,
      candidateHash: finalCandidateHash,
    })
  }
  const body = {
    schema: 'storyforge.text-open-world-creator-brief' as const,
    version: 1 as const,
    productInstanceKey: input.session.productInstanceKey,
    revision,
    sourceBinding: structuredClone(input.session.sourceBinding),
    sourceBindingHash: input.session.sourceBindingHash,
    sourceSummary: structuredClone(input.session.sourceSummary),
    draft,
    productBoundary: structuredClone(TEXT_OPEN_WORLD_CREATOR_PRODUCT_BOUNDARY_V1),
    confirmation: {
      sourceIdentityReviewed: true as const,
      productBoundaryReviewed: true as const,
      unresolvedItemsClosed: true as const,
      directPublishWorkflowReviewed: true as const,
    },
    candidateEvidence: {
      candidateHash: finalCandidateHash,
      runBindingHash: requiredRunBindingHash(snapshot),
      origin,
      contextManifestHashes,
    },
    confirmedAt,
  }
  const brief: TextOpenWorldCreatorBriefV1 = {
    ...body,
    briefHash: await hashCanonicalValue(body),
  }
  snapshot = (await createAgentRunCheckpointV1({
    scope: input.session.scope,
    runId: snapshot.run.id,
    resumePayload: brief,
    expectedLastSequence: snapshot.projection.lastSequence,
  })).snapshot
  snapshot = await appendRun(input.session.scope, snapshot, 'confirmation.recorded', {
    stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
    candidateHash: finalCandidateHash,
    decision: 'adopt',
  })
  snapshot = await appendRun(input.session.scope, snapshot, 'step.succeeded', {
    stepId: TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1,
    attempt: snapshot.projection.steps[TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1]?.attempt ?? 1,
    outputHash: brief.briefHash,
  })
  snapshot = await appendRun(input.session.scope, snapshot, 'verification.started', {
    verifierSetVersion: TEXT_OPEN_WORLD_CREATOR_BRIEF_VERIFIER_V1,
  })
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.run.contractHash,
    contextManifestHashes,
    candidateHashes: [finalCandidateHash, brief.briefHash],
    adoptionEventIds: [],
    postStateHash: brief.briefHash,
    verifierSetVersion: TEXT_OPEN_WORLD_CREATOR_BRIEF_VERIFIER_V1,
    criteria: [
      { id: 'creator-brief.protocol-valid', status: 'passed', evidenceRefs: [`brief:${brief.briefHash}`] },
      { id: 'creator-brief.source-bound', status: 'passed', evidenceRefs: [`source:${brief.sourceBindingHash}`] },
      { id: 'creator-brief.author-confirmed', status: 'passed', evidenceRefs: [`candidate:${finalCandidateHash}`] },
      { id: 'creator-brief.no-unresolved-items', status: 'passed', evidenceRefs: ['unresolved:0'] },
    ],
    acceptedAt: confirmedAt,
  })
  snapshot = await appendRun(input.session.scope, snapshot, 'verification.accepted', {
    receiptHash: receipt.receiptHash,
  })
  const payload: CreatorBriefConfirmationEventV1 = {
    schema: 'storyforge.text-open-world-creator-brief-confirmation-event', version: 1,
    sourceBindingHash: input.session.sourceBindingHash, brief, ...(authority && { authorOperationId: authority.operationId }),
  }
  const writeConfirmation = () => appendAgentEvent({
    projectId: input.session.scope.projectId, conversationId: input.session.conversation.id, durableRunId: snapshot.run.id,
    kind: 'confirmation', role: 'user', content: ((p0) => formatProjectCopyText(input.locale, '/source_f5fe5aeafdf58dc3163cd6cb', `作者已确认 Brief v${p0}。`, { p0 }))(`${(brief.revision)}`), payload, scope: input.session.scope,
  })
  const saveReceipt = await executeProductProductionCommand({
    scope: input.session.scope,
    productionId: input.session.production.id,
    assertCommitAuthority: authority?.assertMayCommit,
    ...(authority && { briefCommit: { tables: [db.agentConversations, db.agentEvents], transactionOnly: true, finalize: async () => {
      const events = await readAgentEvents(input.session.conversation.id, input.session.scope)
      if (events[events.length - 1]?.sequence !== authority.expectedSequence) fail('production-state-conflict', new SfProjectCopyText('/source_8a71fb7f6c134cff241f2140', '简报在确认期间已变化'))
      await writeConfirmation()
      await authority.assertMayCommit()
    } } }),
    command: {
      type: 'save-text-open-world-creator-brief',
      commandId: `creator-brief:${input.session.conversation.id}:${revision}:${brief.briefHash.slice(0, 40)}`,
      expectedStateRevision: input.session.production.stateRevision,
      parentRevision,
      sourceLocator: createTextOpenWorldCreatorSourceLocatorV1(selection),
      candidateRunId: snapshot.run.id,
      brief,
    },
    now: confirmedAt,
  })
  if (!saveReceipt.ok) {
    fail(saveReceipt.errorCode ?? 'brief-save', productionCommandReason(saveReceipt, new SfProjectCopyText('/source_0e34b42780791921eaf104f2', 'Creator Brief 未能写入正式生命周期')))
  }
  if (!authority) await writeConfirmation()
  return hydrateSession(input.session.scope, input.session.conversation, { recheck: false, locale: input.locale })
}

/** Recover the last candidate checkpoint without repeating a paid model call. */
export async function recoverTextOpenWorldCreatorBriefCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
}): Promise<TextOpenWorldCreatorBriefCandidateV1 | null> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  if (!['awaiting_confirmation', 'running', 'verifying', 'completed'].includes(snapshot.projection.state)) return null
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!checkpoint) return null
  const value = checkpoint.resumePayload
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = value as Partial<TextOpenWorldCreatorBriefCandidateV1>
  if (candidate.schema !== 'storyforge.text-open-world-creator-brief-candidate'
    || candidate.version !== 1 || candidate.runBindingHash !== requiredRunBindingHash(snapshot)
    || !HASH.test(candidate.candidateHash ?? '')) return null
  const { candidateHash, ...body } = candidate as TextOpenWorldCreatorBriefCandidateV1
  if (await hashCanonicalValue(body) !== candidateHash) fail('event-corrupt', new SfProjectCopyText("/source_f9b8abd906c1936414453985",'恢复候选 Hash 不匹配'))
  return structuredClone(candidate as TextOpenWorldCreatorBriefCandidateV1)
}

export async function readTextOpenWorldCreatorBriefRunV1(session: TextOpenWorldCreatorBriefSessionV1, runId: number) {
  const snapshot = await readAgentRunV1(session.scope, runId)
  if (snapshot.run.conversationId !== session.conversation.id) fail('run-scope', new SfProjectCopyText('/source_6b7dd8b80112a4e6f5c5bff9', '原 Run 不属于此 Creator 会谈'))
  // The archived novel reader uses the original conversation membership for historical Runs.
  if (session.sourceBinding.kind === 'novel') return snapshot
  if (snapshot.run.productBuildId != null
    || snapshot.run.productRuntimeSessionId != null || !snapshot.contract.executionBindings?.some(binding => (
      binding.stepId === TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1 && binding.skillId === TEXT_OPEN_WORLD_CREATOR_BRIEF_SKILL_ID_V1
      && (!binding.formalEntry || binding.formalEntry.entryId === TEXT_OPEN_WORLD_CREATOR_BRIEF_ENTRY_ID_V1)
    ))) fail('run-scope', new SfProjectCopyText('/source_6b7dd8b80112a4e6f5c5bff9', '原 Run 不属于此 Creator 会谈'))
  return snapshot
}

type CreatorBriefRestoreV1 = {
  session: TextOpenWorldCreatorBriefSessionV1
  runId: number
  candidateHash: string
  expectedRunSequence: number
  expectedSequence: number
}

export async function prepareTextOpenWorldCreatorBriefCandidateRestoreV1(input: CreatorBriefRestoreV1) {
  const { session, runId, candidateHash, expectedRunSequence, expectedSequence } = structuredClone(input)
  assertCurrentProductEntryV1('upper.text-open-world')
  assertTextOpenWorldNewSourceV1(session.sourceBinding.kind, getProjectCopy().text('/source_607a0c293e38c8f177553694'))
  await recheckSelection(requireSessionSelection(session))
  await assertTextOpenWorldCreatorBriefLifecycleV1({ scope: session.scope, production: session.production, phase: 'revise' })
  const snapshot = await readTextOpenWorldCreatorBriefRunV1(session, runId)
  const candidate = await recoverTextOpenWorldCreatorBriefCandidateV1({ scope: session.scope, runId })
  const latest = (await listTextOpenWorldCreatorBriefRunsV1(session)).sort((left, right) => right.createdAt - left.createdAt || right.id! - left.id!)[0]
  if (!candidate || candidate.candidateHash !== candidateHash || candidate.sourceBindingHash !== session.sourceBindingHash
    || candidate.draftHash !== await hashCanonicalValue(session.draft) || snapshot.projection.lastSequence !== expectedRunSequence
    || snapshot.projection.state !== 'running' || latest?.id !== runId) fail('candidate-stale', new SfProjectCopyText('/source_e59624cbba1357cad5db9a3c', '只能恢复与当前草稿相符的最近留存候选'))
  await assertCreatorBriefHeadV1(session, expectedSequence)
  return { session, snapshot, candidate, expectedSequence }
}

/** An already retained candidate can finish its normal conversation write after an interruption. */
export async function restoreTextOpenWorldCreatorBriefCandidateV1(input: CreatorBriefRestoreV1, authority: CreatorBriefAuthorAuthorityV1) {
  const { session, snapshot, candidate, expectedSequence } = await prepareTextOpenWorldCreatorBriefCandidateRestoreV1(input)
  await appendCreatorBriefCandidateV1({ session, draft: session.draft, candidate, snapshot, expectedSequence, authority })
  return hydrateSession(session.scope, session.conversation, { recheck: false })
}

/** Historical evidence uses the original artifact bytes and checkpoint, including missing exact responses. */
export async function readTextOpenWorldCreatorBriefRunEvidenceV1(session: TextOpenWorldCreatorBriefSessionV1, runId: number) {
  const snapshot = await readTextOpenWorldCreatorBriefRunV1(session, runId)
  const [checkpoint, exactResponses] = await Promise.all([
    readLatestVerifiedAgentRunCheckpointV1(session.scope, runId)
      .then(value => ({ state: 'verified', resumePayload: value?.resumePayload ?? null }))
      .catch(cause => ({ state: 'invalid', diagnostic: cause instanceof Error ? cause.message : String(cause) })),
    Promise.all(snapshot.events.flatMap(event => {
      if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'raw-response') return []
      const { artifactKind, contentHash } = event.payload
      return [readAgentRunArtifactExactV1({ projectId: session.scope.projectId, artifactKind, contentHash })
        .then(content => ({ contentHash, content }))
        .catch(cause => ({ contentHash, diagnostic: cause instanceof Error ? cause.message : String(cause) }))]
    })),
  ])
  return { snapshot, checkpoint, exactResponses }
}

/** Diagnostic helper used by tests and G5-04 promotion. */
export async function listTextOpenWorldCreatorBriefRunsV1(session: TextOpenWorldCreatorBriefSessionV1) {
  const rows = await db.agentRuns.where('conversationId').equals(session.conversation.id).toArray()
  return rows.filter(row => row.workId === session.scope.workId && row.projectId === session.scope.projectId)
}

export interface TextOpenWorldCreatorConsultationUsageV1 {
  calls: Array<{
    runId: number
    generation: number
    attempt: number
    provider: string | null
    model: string | null
    usageSource: 'provider' | 'estimated' | null
    inputTokens: number | null
    outputTokens: number | null
    latencyMs: number | null
    estimatedCostUsd: number | null
  }>
  unresolvedRequests: number
  confirmedOrigin: 'ai' | 'author' | null
  confirmedCalls: number | null
}

type CreatorUsageEvent<T> = Extract<AgentRunSnapshotV1['events'][number], { type: T }>
type CreatorUsageRequest = CreatorUsageEvent<'model.requested'>

function creatorUsageAttemptKey(value: { generation: number; payload: { attempt: number } }): string {
  return `${value.generation}:${value.payload.attempt}`
}

function knownCreatorUsageNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null
}

async function creatorUsageObservation(snapshot: AgentRunSnapshotV1, request: CreatorUsageRequest) {
  const sameAttempt = (event: { generation: number; payload: { stepId?: string; attempt?: number } }) => (
    event.generation === request.generation && event.payload.stepId === request.payload.stepId
    && event.payload.attempt === request.payload.attempt
  )
  const requestArtifacts = snapshot.events.filter((event): event is CreatorUsageEvent<'evidence.artifact.recorded'> => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'rendered-request' && event.sequence < request.sequence && sameAttempt(event))
  const contexts = snapshot.events.filter((event): event is CreatorUsageEvent<'context.assembled'> => event.type === 'context.assembled'
    && event.sequence < request.sequence && sameAttempt(event))
  if (requestArtifacts.length !== 1 || contexts.length !== 1) return null
  const artifacts = snapshot.events.filter((event): event is CreatorUsageEvent<'evidence.artifact.recorded'> => event.type === 'evidence.artifact.recorded'
    && ['raw-response', 'tool-result'].includes(event.payload.artifactKind) && event.sequence > request.sequence && sameAttempt(event))
  const observations = new Map<string, Record<string, unknown>>()
  for (const artifact of artifacts) {
    try {
      const body = record(JSON.parse(await readAgentRunArtifactExactV1({
        projectId: snapshot.run.projectId, artifactKind: artifact.payload.artifactKind, contentHash: artifact.payload.contentHash,
      })), new SfProjectCopyText("/source_10fb031cb5767296e56475d5",'会谈原始响应证据'))
      if (body.version !== (artifact.payload.artifactKind === 'raw-response'
        ? 'creation-model-response-v1' : 'creation-model-observation-v1')
        || body.requestArtifactHash !== requestArtifacts[0]!.payload.contentHash
        || body.contextManifestHash !== contexts[0]!.payload.manifestHash) continue
      const observation = record(body.observation, new SfProjectCopyText("/source_9434b9d8b9a24ff7f977b2fa",'会谈响应观测'))
      observations.set(canonicalStringify(observation), observation)
    } catch { /* Unavailable exact bodies do not prove dispatch or tokens. */ }
  }
  if (observations.size !== 1) return null
  const observation = [...observations.values()][0]!
  const lifecycle = observation.requestLifecycle as { phase?: unknown } | null | undefined
  const usage = observation.usage as { inputTokens?: unknown; outputTokens?: unknown } | null | undefined
  return {
    observed: observation.outcome === 'returned' || lifecycle?.phase === 'request-dispatched' || lifecycle?.phase === 'response-observed',
    preDispatch: observation.outcome === 'unavailable' && lifecycle?.phase === 'pre-dispatch',
    inputTokens: knownCreatorUsageNumber(usage?.inputTokens),
    outputTokens: knownCreatorUsageNumber(usage?.outputTokens),
  }
}

/** Read the original conversation's durable attempts independently of the
 * draft/candidate ultimately chosen for formal confirmation. */
export async function readTextOpenWorldCreatorConsultationUsageV1(
  session: TextOpenWorldCreatorBriefSessionV1,
): Promise<TextOpenWorldCreatorConsultationUsageV1> {
  // Capture all locators before any DB work. Neither a caller switch nor a
  // late Brief read may change the identity used for the Run query.
  const scope = { ...session.scope }
  const productionId = session.production.id
  const conversationId = session.conversation.id
  const productInstanceKey = session.productInstanceKey
  const sourceBindingHash = session.sourceBindingHash
  const sessionBrief = session.confirmedBrief
    ? { revision: session.confirmedBrief.revision, briefHash: session.confirmedBrief.briefHash } : null

  const production = await db.productProductions.get(productionId)
  if (!production?.id || production.productType !== 'text-open-world'
    || production.productionKey !== productInstanceKey
    || production.creatorSourceBindingHash !== sourceBindingHash
    || !await assertRecordInScope(scope, 'productProductions', production, { owner: 'work' })) {
    fail('production-missing', new SfProjectCopyText("/source_3cb9d4b746493819fcb83719",'会谈用量不属于当前制作'))
  }
  const conversation = (await readAgentEvents(conversationId, scope))
    .map(event => ({ event, payload: parseEventPayload(event) }))
  const starts = conversation.map(item => item.payload).filter(isSessionStart)
  if (starts.length !== 1 || starts[0]!.productInstanceKey !== production.productionKey
    || starts[0]!.sourceBindingHash !== sourceBindingHash
    || await hashCanonicalValue(starts[0]!.sourceBinding) !== sourceBindingHash) {
    fail('event-corrupt', new SfProjectCopyText("/source_8a784c5bf0ce45e394c9ff47",'会谈用量与当前制作的来源绑定不一致'))
  }
  const confirmedRow = sessionBrief && await db.productProductionBriefs
    .where('[productionId+revision]').equals([production.id, sessionBrief.revision]).first()
  const brief = confirmedRow?.briefKind === 'text-open-world-creator-v1'
    && confirmedRow.briefHash === sessionBrief?.briefHash
    && await assertRecordInScope(scope, 'productProductionBriefs', confirmedRow, { owner: 'work' })
    ? await verifyTextOpenWorldCreatorBriefV1(confirmedRow.briefJson) : null
  if (brief && (brief.briefHash !== confirmedRow?.briefHash || brief.productInstanceKey !== production.productionKey
    || brief.sourceBindingHash !== sourceBindingHash)) {
    fail('brief-corrupt', new SfProjectCopyText("/source_28073ab94cab6fda33f9a6b5",'会谈用量不能关联到不一致的正式确认'))
  }
  const confirmedRunId = brief ? confirmedRow?.candidateRunId : null
  const usage: TextOpenWorldCreatorConsultationUsageV1 = {
    calls: [], unresolvedRequests: 0, confirmedOrigin: brief?.candidateEvidence.origin ?? null, confirmedCalls: null,
  }
  const runs = (await db.agentRuns.where('conversationId').equals(conversationId).toArray())
    .filter(row => row.workId === scope.workId && row.projectId === scope.projectId)
  for (const run of runs) {
    if (run.id == null) continue
    const snapshot = await readAgentRunV1(scope, run.id)
    if (snapshot.run.conversationId !== conversationId || !snapshot.contract.executionBindings?.some(binding => (
      binding.stepId === TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1 && binding.skillId === TEXT_OPEN_WORLD_CREATOR_BRIEF_SKILL_ID_V1
      && binding.formalEntry?.entryId === TEXT_OPEN_WORLD_CREATOR_BRIEF_ENTRY_ID_V1
    ))) continue
    const requested = snapshot.events.filter((event): event is CreatorUsageRequest => event.type === 'model.requested'
      && event.payload.stepId === TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1)
    const responseByAttempt = new Map<string, CreatorUsageEvent<'model.responded'>>()
    for (const event of snapshot.events) {
      if (event.type !== 'model.responded' || event.payload.stepId !== TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1) continue
      const key = creatorUsageAttemptKey(event)
      const existing = responseByAttempt.get(key)
      if (existing && existing.payload.outputHash !== event.payload.outputHash) {
        fail('event-corrupt', new SfProjectCopyText("/source_2f65ab380e2de5a2c6cacc45",'同一会谈 attempt 的响应证据不一致'))
      }
      if (!existing) responseByAttempt.set(key, event)
    }
    const responded = [...responseByAttempt.values()]
    const candidates = conversation.flatMap(({ event, payload }) => isCandidateEvent(payload) && event.durableRunId === run.id ? [payload] : [])
    const known = new Map<string, TextOpenWorldCreatorBriefModelEvidenceV1>()
    for (const { candidate, sourceBindingHash: eventSourceHash } of candidates) {
      const { candidateHash, ...body } = candidate
      const persisted = snapshot.events.find(event => event.type === 'candidate.persisted'
        && event.payload.stepId === TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1 && event.payload.candidateHash === candidateHash)
      if (!persisted || eventSourceHash !== sourceBindingHash || candidate.sourceBindingHash !== eventSourceHash
        || candidate.runBindingHash !== requiredRunBindingHash(snapshot) || await hashCanonicalValue(body) !== candidateHash) {
        fail('event-corrupt', new SfProjectCopyText("/source_1898f8e67169149531985e43",'会谈用量的原始候选证据不一致'))
      }
      const answers = responded.filter(event => event.generation === persisted.generation && event.sequence < persisted.sequence)
      if (answers.length !== candidate.modelCalls.length || candidate.contextManifestHashes.length !== answers.length) {
        fail('event-corrupt', new SfProjectCopyText("/source_e27a313f409fc377158c0bfd",'会谈候选用量与已响应次数不一致'))
      }
      for (const [index, answer] of answers.entries()) {
        const manifest = snapshot.events.find((event): event is CreatorUsageEvent<'context.assembled'> => event.type === 'context.assembled'
          && event.generation === answer.generation && event.payload.stepId === answer.payload.stepId
          && event.payload.attempt === answer.payload.attempt && event.sequence < answer.sequence)
        if (manifest?.payload.manifestHash !== candidate.contextManifestHashes[index]) {
          fail('event-corrupt', new SfProjectCopyText("/source_dae96004f0ad09135a8f119a",'会谈候选用量与 attempt 上下文不一致'))
        }
        known.set(creatorUsageAttemptKey(answer), candidate.modelCalls[index]!)
      }
    }
    const seen = new Set<string>()
    for (const request of requested) {
      const key = creatorUsageAttemptKey(request)
      if (seen.has(key)) continue
      seen.add(key)
      const metered = known.get(key)
      const observation = !metered ? await creatorUsageObservation(snapshot, request) : null
      if (!responseByAttempt.has(key) && !observation?.observed) {
        if (!observation?.preDispatch) usage.unresolvedRequests += 1
        continue
      }
      const inputTokens = knownCreatorUsageNumber(metered?.inputTokens) ?? observation?.inputTokens ?? null
      const outputTokens = knownCreatorUsageNumber(metered?.outputTokens) ?? observation?.outputTokens ?? null
      usage.calls.push({
        runId: snapshot.run.id, generation: request.generation, attempt: request.payload.attempt,
        provider: metered?.provider ?? null, model: metered?.model ?? null,
        usageSource: metered?.usageSource ?? (inputTokens != null && outputTokens != null ? 'provider' : null),
        inputTokens, outputTokens, latencyMs: knownCreatorUsageNumber(metered?.latencyMs),
        estimatedCostUsd: typeof metered?.estimatedCostUsd === 'number'
          && Number.isFinite(metered.estimatedCostUsd) && metered.estimatedCostUsd >= 0 ? metered.estimatedCostUsd : null,
      })
    }
    if (brief && run.id === confirmedRunId && snapshot.contract.runtimeBindingHash === brief.candidateEvidence.runBindingHash) {
      const confirmation = snapshot.events.find(event => event.type === 'confirmation.recorded'
        && event.payload.stepId === TEXT_OPEN_WORLD_CREATOR_BRIEF_STEP_ID_V1
        && event.payload.candidateHash === brief.candidateEvidence.candidateHash)
      if (confirmation) {
        usage.confirmedCalls = usage.calls.filter(call => call.runId === run.id && call.generation === confirmation.generation).length
      }
    }
  }
  return usage
}
