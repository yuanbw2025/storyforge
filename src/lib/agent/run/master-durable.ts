import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { getLang } from '../../../i18n'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError, projectCopyParts } from '../../../i18n/project-copy-value'
import { parseStorylineInstructionLanguageV1 } from '../../../i18n/storyline-generation'
import { assertCurrentProseInstructionLanguageV1 } from '../../../i18n/prose-authoring'
import { parseProseInstructionLanguageV1, ProseInstructionErrorV1 } from '../../../i18n/prose-authoring-source'
import { MULTILINGUAL_PROSE_BOUNDARY_V1 } from '../information-boundary-language'
import { assertCurrentStoryArcInstructionLanguageV1 } from '../../../i18n/story-arc-generation'
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './owner-scope'
import { DetailGenerationChangedErrorV1, parseDetailInstructionLanguageV1 } from '../../../i18n/detail-generation-source'
import { parseHistoryKeywordRefineRequestV1, parseHistoryKeywordRefineSnapshotV1 } from '../../history/keyword-refine'
import { parseHistoryKeywordContentRequestV1, parseHistoryKeywordContentSnapshotV1 } from '../../history/keyword-content'
import { parseHistoryKeywordSuggestionRequestV1, parseHistoryKeywordSuggestionsSnapshotV1 } from '../../history/keyword-suggestions'
import { parseHistoryEventCreationRequestV1 } from '../../history/event-creation-contract'
import { parseHistoryEventCreationSnapshotV1 } from '../../history/event-creation-adoption'
import { parseHistoryTextRequestV1, parseHistoryTextSnapshotV1 } from '../history-text-copilot'
import { parsePowerAuthoringRequestV1, parsePowerAuthoringSnapshotV1 } from '../power-authoring-copilot'
import { readMasterCopilotStopFingerprintV1 } from '../master-copilot-session'
import { usePromptStore } from '../../../stores/prompt'
import { freezePromptExecutionOptionsV1 } from '../prompt-execution'
import { INSPIRATION_PREPARATION_MODULES, inspirationPreparationModeFromRequest, inspirationReverseModeFromRequest } from '../../inspiration/preparation'
import Dexie from 'dexie'
import type {
  AgentEvent,
  AgentRunEventTypeV1,
  AgentRunProjectionV1,
} from '../../types'
import {
  appendAgentEvent,
  readAgentEvents,
} from '../conversations'
import {
  DOMAIN_AGENT_IDS,
  masterTaskInstructionLocaleV1,
  collectMasterAgentAffectedTaskIdsV1,
  createMasterAgentReplanV1,
  executeMasterAgentPlan,
  type ExecutedMasterCandidate,
  type MasterAgentExecutionTrace,
  type MasterAgentReplanFailureV1,
  type MasterAgentPlan,
  type MasterAgentTask,
  type MasterCandidateDependencyBindingV1,
  type MasterCandidatePayload,
} from '../orchestrator'
import { parseCharacterSupplementTaskInputV1 } from '../character-supplement-copilot'
import { parseCharacterLifecycleTaskInputV1 } from '../character-lifecycle-copilot'
import type { AgentTeamBudgetEvidence } from '../team-budget'
import { parseCreativeArtifactV1 } from '../creative-reliability'
import {
  parseStructuredOutputRunEvidenceV1,
  structuredOutputFailureEvidenceV1,
} from '../structured-output-pipeline'
import { parseNarrativeBriefV1 } from '../narrative-brief'
import type { AgentContextEvidence } from '../context-policy'
import { parseInformationBoundaryManifestV1 } from '../information-boundary'
import {
  getAgentSkillV1,
  resolveAgentSkillV1,
  validateAgentSkillContextEvidenceV1,
  resolveAgentSkillContextSourceKeysV1,
  type AgentSkillId,
  type DomainAgentId,
} from '../skill-registry'
import {
  assertAgentSkillExecutionBindingV1,
  createAgentSkillExecutionBindingV1,
} from '../execution-binding'
import {
  assertMasterWorkflowTaskCompatibilityV1,
  getMasterWorkflowV1,
  isMasterAgentRunWorkflowKindV1,
  parseMasterWorkflowSelectionV1,
} from '../workflow-catalog'
import { acceptAgentRunContractV1 } from './contract'
import {
  appendAgentRunEventV1,
  appendPrivilegedAgentRunEventInTransactionV1,
  createAgentRunV1,
  readAgentRunV1,
  readVerifiedAgentRunInTransactionV1,
  withAgentRunMutationLockV1,
  type AgentRunSnapshotV1,
} from './event-store'
import {
  beginAgentRunRecoveryV1,
  createAgentRunCheckpointInTransactionV1,
  createAgentRunCheckpointV1,
  completeAgentRunRecoveryV1,
  readLatestVerifiedAgentRunCheckpointV1,
} from './checkpoint'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from './hash'
import {
  recordCreationModelRequestV1,
  recordCreationModelResponseV1,
  recordUnavailableCreationResponseV1,
} from './creation-response-evidence'
import { parseAgentRunEventV1 } from './event-schema'
import {
  classifyAgentRunFailureV1,
  matchingFailureCountV1,
} from './failure-policy'
import { maybeInjectHarnessFaultV1 } from '../dev-fault-injection'
import {
  MASTER_CANDIDATE_STEP_VERIFIER_SET_VERSION_V1,
  contextManifestHashForStepAttemptV1,
  createMasterCandidateStepReceiptV1,
  readFreshMasterCandidateStepReceiptV1,
  verifyHistoricalMasterCandidateStepReceiptV1,
} from './master-step-verification'
import {
  AgentTeamBudgetExceededError,
  AgentTeamBudgetTracker,
  AGENT_TEAM_BUDGET_PROFILES,
  resolveAgentTeamBudgetPolicy,
  type AgentTeamBudgetProfile,
} from '../team-budget'
import { db } from '../../db/schema'
import { keepIntegrityReadAlive } from '../../db/transaction-integrity'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import {
  MASTER_CANDIDATE_SEMANTIC_REVIEW_VERIFIER_SET_V1,
  MasterCandidateSemanticReviewBlockedError,
  masterCandidateReviewStepIdV1,
  parseMasterCandidateSemanticReviewArtifactV1,
  runMasterCandidateSemanticReviewWithClientV1,
  verifyMasterCandidateSemanticReviewArtifactV1,
} from '../master-candidate-semantic-review'
import { STORY_CORE_FIELDS, resolveStoryCoreFieldV1 } from '../story-core-copilot'
import { CREATIVE_RULES_FIELDS, resolveCreativeRulesFieldV1 } from '../creative-rules-copilot'
import {
  WORLDVIEW_AGENT_FIELDS,
  parseWorldviewFieldOutputBudgetV1,
  resolveWorldviewAgentFieldV1,
} from '../worldview-field-copilot'
import { parseCharacterRevisionTaskInputV1 } from '../character-revision-copilot'
import {
  parseStoryArcMutationRequestV1,
  type StoryArcMutationRequestV1,
} from '../story-arc-copilot'
import { parseWorkspaceContentRevisionV1 } from '../../authoring/content-revision'
import {
  assertPromptEvidenceMatchesOptionsV1,
  parsePromptExecutionEvidenceV1,
  parsePromptExecutionOptionsV1,
  type GovernedPromptModuleKeyV1,
} from '../prompt-execution'
import {
  computeMasterCandidateHashV1,
  isMasterCandidateContextGatewayRequiredV1,
} from './master-candidate-hash'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
  type ContextGatewayPreflightEvidenceV1,
} from '../../context-gateway/attempt-evidence'
import {
  createContextManifestFromAssemblyV1,
  createContextManifestV2FromV1,
} from './context-manifest'
import { isContextGatewayRequiredForWriteTargetV1 } from '../../context-gateway/skill-policy'
import type { ContextManifestV2 } from '../../types/agent-run'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'

export const MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1 = 'master-agent-plan'
export const MASTER_AGENT_PLAN_CHECKPOINT_VERSION_V1 = 1 as const
export const MAX_MASTER_AGENT_REPLANS_V1 = 1

const MAX_TASK_ID_CHARS = 80

export interface MasterAgentPlanCheckpointV1 {
  /** Power targets contain local record/scope IDs. Imported backups keep history, never resume it against remapped rows. */
  portable?: false
  version: typeof MASTER_AGENT_PLAN_CHECKPOINT_VERSION_V1
  kind: typeof MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1
  plan: MasterAgentPlan
  planHash: string
  budgetEvidence: AgentTeamBudgetEvidence
}

export interface MasterAgentDurableCandidateV1 {
  event: AgentEvent
  payload: MasterCandidatePayload
  draft: string
  runtime?: ExecutedMasterCandidate
}

export interface DurableMasterAgentResultV1 {
  runId: number
  resumed: boolean
  plan: MasterAgentPlan
  candidates: MasterAgentDurableCandidateV1[]
  budgetEvidence: AgentTeamBudgetEvidence
  projection: AgentRunProjectionV1
}

export interface RestoredMasterAgentCandidatesV1 {
  snapshot: AgentRunSnapshotV1
  plan: MasterAgentPlan
  candidates: MasterAgentDurableCandidateV1[]
  outputs: Record<string, string>
  budgetEvidence: AgentTeamBudgetEvidence
}

export interface MasterAgentDurableBoundaryV1 {
  type: AgentRunEventTypeV1
  runId: number
  sequence: number
}

export interface RunDurableMasterAgentInputV1 {
  scope: AgentRunOwnerScopeV1
  worldGroupId: number | null
  conversationId?: number
  plan?: MasterAgentPlan
  runId?: number
  budget?: AgentTeamBudgetTracker
  /** Explicit creation-time policy. The choice is frozen into the durable Run Contract. */
  candidateSemanticReview?: 'required' | 'disabled'
  signal?: AbortSignal
  authority?: {
    onRunPrepared?(runId: number): Promise<void>
    assertMayDispatch(): Promise<void>
  }
  storyCoreModelAuthority?: import('../story-core-copilot').StoryCoreCopilotInput['modelAuthority']
  storyArcModelAuthority?: import('../story-arc-copilot').StoryArcModelAuthorityV1
  characterLifecycleModelAuthority?: import('../character-lifecycle-copilot').CharacterLifecycleModelAuthorityV1
  onDurableBoundary?: (boundary: MasterAgentDurableBoundaryV1) => void | Promise<void>
  onTask?: (
    task: MasterAgentTask,
    status: 'running' | 'completed' | 'failed',
    error?: string,
  ) => void | Promise<void>
  now?: () => number
}

export interface MasterAgentDurableDependenciesV1 {
  execute?: typeof executeMasterAgentPlan
  replan?: typeof createMasterAgentReplanV1
  semanticReview?: typeof runMasterCandidateSemanticReviewWithClientV1
  /** Deterministic failure inspection only; production may never disable the current replan path. */
  disableAutomaticReplanForTest?: boolean
}

function fail(message: string | SfProjectCopyFragment): never {
  throw new ProjectCopyDiagnosticError(sfCopyParameter(message))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function readString(value: unknown, label: string | SfProjectCopyFragment, max: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP0} 无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  }
  return value
}

/** User/model task content has no application character quota. Keep exact bytes for frozen hashes. */
function readTaskContentText(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !value.trim()) fail(((sfDetailP02)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP02} 无效`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value
}

function readHash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_9c791030d2e9f9837cd5a034",`${sfDetailP03} 不是有效哈希`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

function dependencyBindings(
  value: unknown,
  label: string | SfProjectCopyFragment,
): MasterCandidateDependencyBindingV1[] {
  if (!Array.isArray(value)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_7ddd06a0498c2c116eab5d92",`${sfDetailP04} 必须是数组`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return value.map((item, index) => {
    if (!isRecord(item)) fail(((sfDetailP05,sfDetailP1)=>new SfProjectCopyText("/source_93851eb04fb4db3f5abfb69d",`${sfDetailP05}[${sfDetailP1}] 无效`,{p0:sfDetailP05,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(index)))
    assertKeysWithOptional(
      item,
      ['taskId', 'outputHash', 'candidateHash', 'generation'],
      ['verificationReceiptHash'],
      sfCopyPath(['', '[', ']'], [label, String(index)]),
    )
    const candidateHash = readHash(item.candidateHash, sfCopyPath(["","[","].candidateHash"],[sfCopyParameter(label),sfCopyParameter(index)]))
    const generation = readInteger(item.generation, sfCopyPath(["","[","].generation"],[sfCopyParameter(label),sfCopyParameter(index)]))
    if (generation < 1) fail(((sfDetailP06,sfDetailP12)=>new SfProjectCopyText("/source_dd7f4603ec7041b18c47ac2b",`${sfDetailP06}[${sfDetailP12}].generation 无效`,{p0:sfDetailP06,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(index)))
    const verificationReceiptHash = item.verificationReceiptHash === undefined
      ? undefined
      : readHash(item.verificationReceiptHash, sfCopyPath(["","[","].verificationReceiptHash"],[sfCopyParameter(label),sfCopyParameter(index)]))
    return {
      taskId: readString(item.taskId, sfCopyPath(["","[","].taskId"],[sfCopyParameter(label),sfCopyParameter(index)]), MAX_TASK_ID_CHARS),
      outputHash: readHash(item.outputHash, sfCopyPath(["","[","].outputHash"],[sfCopyParameter(label),sfCopyParameter(index)])),
      candidateHash,
      generation,
      ...(verificationReceiptHash ? { verificationReceiptHash } : {}),
    }
  })
}

function readInteger(value: unknown, label: string | SfProjectCopyFragment, max = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isInteger(value) || Number(value) < 0 || Number(value) > max) fail(((sfDetailP07)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP07} 无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return Number(value)
}

function assertExactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail(((sfDetailP08)=>new SfProjectCopyText("/source_e7dfc267dc43e926ed580037",`${sfDetailP08} 字段不符合严格契约`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  }
}

function assertKeysWithOptional(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const allowed = new Set([...required, ...optional])
  const actual = Object.keys(value)
  if (
    required.some(key => !Object.prototype.hasOwnProperty.call(value, key))
    || actual.some(key => !allowed.has(key))
  ) {
    fail(new SfProjectCopyText('/source_e7dfc267dc43e926ed580037', `${label} 字段不符合严格契约`, { p0: label }))
  }
}

function readOptionalPerspectiveCharacterId(
  value: Record<string, unknown>,
  label: string | SfProjectCopyFragment,
): number | null | undefined {
  if (!Object.prototype.hasOwnProperty.call(value, 'perspectiveCharacterId')) return undefined
  if (value.perspectiveCharacterId === null) return null
  if (!Number.isInteger(value.perspectiveCharacterId) || Number(value.perspectiveCharacterId) < 1) {
    fail(new SfProjectCopyText('/source_3117842fedeeccbab88eeaab', `${label}.perspectiveCharacterId 无效`, { p0: label }))
  }
  return Number(value.perspectiveCharacterId)
}

function readOptionalInspirationFragmentIds(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  label: string | SfProjectCopyFragment,
): string[] | undefined {
  if (!Object.prototype.hasOwnProperty.call(value, 'inspirationFragmentIds')) return undefined
  if (agentId !== 'inspiration' || !Array.isArray(value.inspirationFragmentIds)) {
    fail(new SfProjectCopyText('/source_60095e4fb157b8a1436cc482', `${label}.inspirationFragmentIds 无效`, { p0: label }))
  }
  const ids = [...new Set(value.inspirationFragmentIds)]
  if (
    ids.length < 1
    || ids.some(id => typeof id !== 'string' || !id.trim() || id.length > 120)
  ) {
    fail(new SfProjectCopyText('/source_60095e4fb157b8a1436cc482', `${label}.inspirationFragmentIds 无效`, { p0: label }))
  }
  return ids as string[]
}

function readOptionalCharacterDrivenPlanId(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  label: string | SfProjectCopyFragment,
): number | undefined {
  const present = Object.prototype.hasOwnProperty.call(value, 'characterDrivenPlanId')
  if (!present) {
    if (skillId === 'outline.character-driven') {
      fail(new SfProjectCopyText('/source_41dfc3ef2cb79ef76209fac7', `${label}.characterDrivenPlanId 缺失`, { p0: label }))
    }
    return undefined
  }
  if (
    agentId !== 'outline'
    || skillId !== 'outline.character-driven'
    || !Number.isInteger(value.characterDrivenPlanId)
    || Number(value.characterDrivenPlanId) < 1
  ) fail(new SfProjectCopyText('/source_e2e88e591221e8a12d1cfda3', `${label}.characterDrivenPlanId 无效`, { p0: label }))
  return Number(value.characterDrivenPlanId)
}

function readOptionalCharacterRevisionRequest(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  label: string | SfProjectCopyFragment,
) {
  const present = Object.prototype.hasOwnProperty.call(value, 'characterRevisionRequest')
  if (!present) {
    if (skillId === 'outline.character-revision') {
      fail(new SfProjectCopyText('/source_e2dcb2ba7c507230b72d6ca2', `${label}.characterRevisionRequest 缺失`, { p0: label }))
    }
    return undefined
  }
  if (agentId !== 'outline' || skillId !== 'outline.character-revision') {
    fail(new SfProjectCopyText('/source_c38bb3a5c9403b06fe980f1f', `${label}.characterRevisionRequest 无效`, { p0: label }))
  }
  try {
    return parseCharacterRevisionTaskInputV1(value.characterRevisionRequest)
  } catch (error) {
    fail(((sfDetailP09,sfDetailP13)=>new SfProjectCopyText("/source_bc332dda985c034ee44123e4",`${sfDetailP09}.characterRevisionRequest 无效：${sfDetailP13}`,{p0:sfDetailP09,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
  }
}

function readOptionalHistoryTextRequest(value: Record<string, unknown>, agentId: string, skillId: string, label: string | SfProjectCopyFragment) {
  const present = Object.prototype.hasOwnProperty.call(value, 'historyTextRequest')
  if (!present) { if (skillId === 'world-origin.history-text') fail(new SfProjectCopyText('/source_7d4c8d4afd88b31277b21a86', `${label}.historyTextRequest 缺失`, { p0: label })); return undefined }
  if (agentId !== 'world-origin' || skillId !== 'world-origin.history-text') fail(new SfProjectCopyText('/source_5898b6a34b943b275494736c', `${label}.historyTextRequest 无效`, { p0: label }))
  return parseHistoryTextRequestV1(value.historyTextRequest)
}

function readOptionalHistoryEventRequest(value: Record<string, unknown>, agentId: string, skillId: string, label: string | SfProjectCopyFragment) {
  const present = Object.prototype.hasOwnProperty.call(value, 'historyEventRequest')
  if (!present) { if (['world-origin.history-events', 'world-origin.history-event-refine'].includes(skillId)) fail(new SfProjectCopyText('/source_45db187823b6a0587ed20975', `${label}.historyEventRequest 缺失`, { p0: label })); return undefined }
  if (agentId !== 'world-origin' || !['world-origin.history-events', 'world-origin.history-event-refine'].includes(skillId)) fail(new SfProjectCopyText('/source_536b598c2127357d42c3f8e7', `${label}.historyEventRequest 无效`, { p0: label }))
  const request = parseHistoryEventCreationRequestV1(value.historyEventRequest)
  if ((skillId === 'world-origin.history-event-refine') !== (request.mode === 'refine')) fail(new SfProjectCopyText('/source_c06c3062b5d6dce1f8189f30', `${label}事件创建与原记录完善Skill不匹配`, { p0: label }))
  return request
}

function readOptionalHistoryKeywordContentRequest(value: Record<string, unknown>, agentId: string, skillId: string, label: string | SfProjectCopyFragment) {
  const present = Object.prototype.hasOwnProperty.call(value, 'historyKeywordContentRequest')
  if (!present) { if (skillId === 'world-origin.history-keyword-content') fail(new SfProjectCopyText('/source_372fe2c364cbec08cffd8b2a', `${label}.historyKeywordContentRequest 缺失`, { p0: label })); return undefined }
  if (agentId !== 'world-origin' || skillId !== 'world-origin.history-keyword-content') fail(new SfProjectCopyText('/source_464e3829636cd7107211758c', `${label}.historyKeywordContentRequest 无效`, { p0: label }))
  return parseHistoryKeywordContentRequestV1(value.historyKeywordContentRequest)
}
function readOptionalHistoryKeywordRefineRequest(value: Record<string, unknown>, agentId: string, skillId: string, label: string | SfProjectCopyFragment) {
  const present = Object.prototype.hasOwnProperty.call(value, 'historyKeywordRefineRequest')
  if (!present) { if (skillId === 'world-origin.history-keyword-refine') fail(new SfProjectCopyText('/source_09110b59aacb80c437c00331', `${label}.historyKeywordRefineRequest 缺失`, { p0: label })); return undefined }
  if (agentId !== 'world-origin' || skillId !== 'world-origin.history-keyword-refine') fail(new SfProjectCopyText('/source_b4b0021c146648db9d55f423', `${label}.historyKeywordRefineRequest 无效`, { p0: label }))
  return parseHistoryKeywordRefineRequestV1(value.historyKeywordRefineRequest)
}
function readOptionalHistoryKeywordSuggestionRequest(value: Record<string, unknown>, agentId: string, skillId: string, label: string | SfProjectCopyFragment) {
  const present = Object.prototype.hasOwnProperty.call(value, 'historyKeywordSuggestionRequest')
  if (!present) { if (skillId === 'world-origin.history-keyword-suggestions') fail(new SfProjectCopyText('/source_3457dc411d7375c69ccee2f3', `${label}.historyKeywordSuggestionRequest 缺失`, { p0: label })); return undefined }
  if (agentId !== 'world-origin' || skillId !== 'world-origin.history-keyword-suggestions') fail(new SfProjectCopyText('/source_25c090df44ecb98cbac423f6', `${label}.historyKeywordSuggestionRequest 无效`, { p0: label }))
  return parseHistoryKeywordSuggestionRequestV1(value.historyKeywordSuggestionRequest)
}

function readOptionalPowerAuthoringRequest(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  label: string | SfProjectCopyFragment,
) {
  const present = Object.prototype.hasOwnProperty.call(value, 'powerAuthoringRequest')
  if (!present) {
    if (skillId === 'world-origin.power-authoring') fail(new SfProjectCopyText('/source_30311ae9282b5751bcbb94df', `${label}.powerAuthoringRequest 缺失`, { p0: label }))
    return undefined
  }
  if (agentId !== 'world-origin' || skillId !== 'world-origin.power-authoring') {
    fail(new SfProjectCopyText('/source_7d56ee626619897e6fd04f43', `${label}.powerAuthoringRequest 无效`, { p0: label }))
  }
  try {
    return parsePowerAuthoringRequestV1(value.powerAuthoringRequest)
  } catch (error) {
    fail(((sfDetailP010,sfDetailP14)=>new SfProjectCopyText("/source_bae06656c4a443d5f79d856a",`${sfDetailP010}.powerAuthoringRequest 无效：${sfDetailP14}`,{p0:sfDetailP010,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
  }
}

function readOptionalCharacterSupplementRequest(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  label: string | SfProjectCopyFragment,
) {
  const present = Object.prototype.hasOwnProperty.call(value, 'characterSupplementRequest')
  if (!present) {
    if (skillId === 'character.supplement') fail(new SfProjectCopyText('/source_1039614c235cf62beab8e38c', `${label}.characterSupplementRequest 缺失`, { p0: label }))
    return undefined
  }
  if (agentId !== 'character' || skillId !== 'character.supplement') {
    fail(new SfProjectCopyText('/source_888230509308ba26b2bd1c62', `${label}.characterSupplementRequest 无效`, { p0: label }))
  }
  try {
    return parseCharacterSupplementTaskInputV1(value.characterSupplementRequest)
  } catch (error) {
    fail(((sfDetailP011,sfDetailP15)=>new SfProjectCopyText("/source_d327202e12eda0e71cc12c8c",`${sfDetailP011}.characterSupplementRequest 无效：${sfDetailP15}`,{p0:sfDetailP011,p1:sfDetailP15}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
  }
}

function readOptionalCharacterLifecycleRequest(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  label: string | SfProjectCopyFragment,
) {
  const present = Object.prototype.hasOwnProperty.call(value, 'characterLifecycleRequest')
  if (!present) {
    if (skillId === 'character.lifecycle') fail(new SfProjectCopyText('/source_1921ed77304d9d42836697eb', `${label}.characterLifecycleRequest 缺失`, { p0: label }))
    return undefined
  }
  if (agentId !== 'character' || skillId !== 'character.lifecycle') {
    fail(new SfProjectCopyText('/source_96054d8de72cf4ef1814e168', `${label}.characterLifecycleRequest 无效`, { p0: label }))
  }
  try {
    return parseCharacterLifecycleTaskInputV1(value.characterLifecycleRequest)
  } catch (error) {
    fail(((sfDetailP012,sfDetailP16)=>new SfProjectCopyText("/source_f6e7375a4a3ded2cc2505676",`${sfDetailP012}.characterLifecycleRequest 无效：${sfDetailP16}`,{p0:sfDetailP012,p1:sfDetailP16}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
  }
}

function readOptionalStorylineProgressChapterId(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  label: string | SfProjectCopyFragment,
): number | undefined {
  const present = Object.prototype.hasOwnProperty.call(value, 'storylineProgressChapterId')
  if (!present) {
    if (skillId === 'outline.storyline-progress') fail(new SfProjectCopyText('/source_df4dc01aabc73d690b2d5724', `${label}.storylineProgressChapterId 缺失`, { p0: label }))
    return undefined
  }
  if (agentId !== 'outline' || skillId !== 'outline.storyline-progress') {
    fail(new SfProjectCopyText('/source_1ac9cc8eca2e28f57312d0b8', `${label}.storylineProgressChapterId 无效`, { p0: label }))
  }
  const chapterId = readInteger(value.storylineProgressChapterId, sfCopyPath(['', '.storylineProgressChapterId'], [label]))
  if (chapterId < 1) fail(new SfProjectCopyText('/source_1ac9cc8eca2e28f57312d0b8', `${label}.storylineProgressChapterId 无效`, { p0: label }))
  return chapterId
}

function readOptionalStoryArcMutationRequest(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  label: string | SfProjectCopyFragment,
): StoryArcMutationRequestV1 | undefined {
  if (!Object.prototype.hasOwnProperty.call(value, 'storyArcMutationRequest')) return undefined
  if (agentId !== 'outline' || skillId !== 'outline.story-arcs') {
    fail(new SfProjectCopyText('/source_00768af4757e05b09474f3f8', `${label}.storyArcMutationRequest 无效`, { p0: label }))
  }
  try {
    return parseStoryArcMutationRequestV1(value.storyArcMutationRequest)
  } catch (error) {
    fail(((sfDetailP013,sfDetailP17)=>new SfProjectCopyText("/source_6d02acca9b7d44ddd9a39ac4",`${sfDetailP013}.storyArcMutationRequest 无效：${sfDetailP17}`,{p0:sfDetailP013,p1:sfDetailP17}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
  }
}

function readRequiredSkillId(
  value: Record<string, unknown>,
  agentId: DomainAgentId,
  label: string | SfProjectCopyFragment,
): AgentSkillId {
  if (!Object.prototype.hasOwnProperty.call(value, 'skillId')) fail(new SfProjectCopyText('/source_adf00d2db9bfa473561b80b8', `${label}.skillId 缺失`, { p0: label }))
  if (typeof value.skillId !== 'string') fail(new SfProjectCopyText('/source_bb710740d8689af9aa791482', `${label}.skillId 无效`, { p0: label }))
  const skill = getAgentSkillV1(value.skillId, agentId)
  const allowedModes: Record<DomainAgentId, ReadonlySet<string>> = {
    'world-origin': new Set(['worldview-field', 'story-core', 'creative-rules', 'power-authoring', 'history-text', 'history-events', 'history-keyword-suggestions', 'history-keyword-content', 'history-keyword-refine']),
    character: new Set(['create', 'supplement', 'lifecycle']),
    inspiration: new Set(['reverse']),
    outline: new Set(['auto', 'details', 'story-arcs', 'storyline-progress', 'character-driven', 'character-revision', 'volumes', 'chapters']),
    prose: new Set(['auto', 'generate', 'continue']),
  }
  if (!allowedModes[agentId].has(skill.executionMode)) {
    fail(((sfDetailP014)=>new SfProjectCopyText("/source_494e61e5137b654d4c6606f8",`${sfDetailP014}.skillId 不是主计划可直接执行的生成 Skill`,{p0:sfDetailP014}))(sfCopyParameter(label)))
  }
  return skill.id as AgentSkillId
}

function promptModuleForPlanTaskV1(
  agentId: DomainAgentId,
  skillId: AgentSkillId | undefined,
  instruction: string,
  historyTextRequest?: MasterAgentTask['historyTextRequest'],
  promptExecution?: unknown,
): GovernedPromptModuleKeyV1 | null {
  const skill = resolveAgentSkillV1(agentId, skillId)
  if (skill.id === 'inspiration.prepare') return INSPIRATION_PREPARATION_MODULES[inspirationPreparationModeFromRequest(instruction)]
  if (skill.id === 'inspiration.reverse') {
    const mode = inspirationReverseModeFromRequest(instruction)
    if (mode) return mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
  }
  if (skill.executionMode === 'history-keyword-refine') return 'history.keyword-refine'
  if (skill.executionMode === 'history-keyword-content') return 'history.keyword-content'
  if (skill.executionMode === 'history-keyword-suggestions') return 'history.keyword-suggestions'
  if (skill.id === 'world-origin.history-event-refine') return 'history.event-refine'
  if (skill.executionMode === 'history-events') return 'history.timeline'
  if (skill.executionMode === 'history-text') return historyTextRequest?.field === 'joint' ? 'history.overview-calendar' : historyTextRequest?.field === 'eraSystem' ? 'history.calendar' : 'history.overview'
  if (skill.executionMode === 'worldview-field') return 'worldview.dimension'
  if (skill.executionMode === 'story-core') return 'story.generate'
  if (skill.executionMode === 'character-driven') return 'plot.character-driven'
  if (skill.executionMode === 'character-revision') return 'plot.character-revision'
  if (skill.executionMode === 'creative-rules') return 'rules.generate'
  if (agentId === 'character' && skill.executionMode === 'create') return 'character.generate'
  if (agentId === 'character' && skill.executionMode === 'supplement') return 'character.dimension'
  if (agentId === 'outline' && skill.executionMode === 'volumes') return 'outline.volume'
  if (agentId === 'outline' && skill.executionMode === 'chapters') return 'outline.chapter'
  if (agentId === 'outline' && skill.executionMode === 'auto' && isRecord(promptExecution) && (promptExecution.moduleKey === 'outline.volume' || promptExecution.moduleKey === 'outline.chapter')) return promptExecution.moduleKey
  return null
}

function assertAcyclic(plan: MasterAgentPlan): void {
  const byId = new Map(plan.tasks.map(task => [task.id, task]))
  const remaining = new Map<string, number>()
  const dependents = new Map<string, string[]>()
  for (const task of plan.tasks) {
    remaining.set(task.id, task.dependsOn.length)
    for (const dependency of task.dependsOn) {
      if (!byId.has(dependency)) fail(((sfDetailP015)=>new SfProjectCopyText("/source_06d0581f999227e31700e4c6",`主 Agent 计划依赖不存在的任务 ${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(dependency)))
      const children = dependents.get(dependency) ?? []
      children.push(task.id)
      dependents.set(dependency, children)
    }
  }
  const queue = plan.tasks.filter(task => remaining.get(task.id) === 0).map(task => task.id)
  let visited = 0
  for (let cursor = 0; cursor < queue.length; cursor++) {
    visited++
    for (const child of dependents.get(queue[cursor]) ?? []) {
      const count = remaining.get(child)! - 1
      remaining.set(child, count)
      if (count === 0) queue.push(child)
    }
  }
  if (visited !== plan.tasks.length) fail(new SfProjectCopyText("/source_d6b42d926a2eb2ed8d18a279",'主 Agent 计划包含循环依赖'))
}

function plannedTaskLabel(id: string): SfProjectCopyText {
  return new SfProjectCopyText('/source_0674367eb8b55e9705c9c8e5', `主 Agent 计划任务 ${id}`, { p0: id })
}

/** Strictly validates the persisted plan instead of trusting a UI plan object. */
export function parseMasterAgentPlanV1(value: unknown): MasterAgentPlan {
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_92cc9e9277adbaeeb7e35a46",'主 Agent 计划必须是对象'))
  assertKeysWithOptional(value, ['summary', 'tasks', 'workflow'], [], new SfProjectCopyText('/source_192efb3ce5dbaf03d4771a14', '主 Agent 计划'))
  const summary = readTaskContentText(value.summary, new SfProjectCopyText("/source_485c48327be40456f40f1123",'主 Agent 计划 summary'))
  if (!Array.isArray(value.tasks) || value.tasks.length < 1) {
    fail(new SfProjectCopyText("/source_b86f562dcbd296a49230f394",'主 Agent 计划必须包含非空任务数组'))
  }
  const ids = new Set<string>()
  const tasks: MasterAgentTask[] = value.tasks.map((item, index) => {
    if (!isRecord(item)) fail(((sfDetailP016)=>new SfProjectCopyText("/source_120834d444fcc4bcb522d1b9",`主 Agent 计划任务 ${sfDetailP016} 无效`,{p0:sfDetailP016}))(sfCopyParameter(index + 1)))
    assertKeysWithOptional(
      item,
      ['id', 'agentId', 'skillId', 'instruction', 'dependsOn'],
      ['perspectiveCharacterId', 'inspirationFragmentIds', 'characterDrivenPlanId', 'characterRevisionRequest', 'characterSupplementRequest', 'powerAuthoringRequest', 'historyTextRequest', 'historyEventRequest', 'historyKeywordSuggestionRequest', 'historyKeywordContentRequest', 'historyKeywordRefineRequest', 'characterLifecycleRequest', 'storylineProgressChapterId', 'storyArcMutationRequest', 'promptExecution', 'requestContext', 'detailInstructionLanguage', 'proseInstructionLanguage', 'storylineInstructionLanguage'],
      plannedTaskLabel(String(index + 1)),
    )
    const id = readString(item.id, ((sfDetailP017)=>new SfProjectCopyText("/source_6bfc86537589b84f694312ac",`主 Agent 计划任务 ${sfDetailP017}.id`,{p0:sfDetailP017}))(sfCopyParameter(index + 1)), MAX_TASK_ID_CHARS)
    if (ids.has(id)) fail(((sfDetailP018)=>new SfProjectCopyText("/source_8aa898c442d3187d0c2a0795",`主 Agent 计划包含重复任务 ID ${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(id)))
    ids.add(id)
    if (!DOMAIN_AGENT_IDS.includes(item.agentId as DomainAgentId)) {
      fail(((sfDetailP019)=>new SfProjectCopyText("/source_cdd3acf026b6092ffb8c13e3",`主 Agent 计划包含未知领域 ${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(String(item.agentId))))
    }
    const agentId = item.agentId as DomainAgentId
    const instruction = readTaskContentText(item.instruction, ((sfDetailP020)=>new SfProjectCopyText("/source_ae17d74ce8f30ed4bcd298e9",`主 Agent 计划任务 ${sfDetailP020}.instruction`,{p0:sfDetailP020}))(sfCopyParameter(id)))
    if (!Array.isArray(item.dependsOn) || item.dependsOn.some(dep => typeof dep !== 'string')) {
      fail(((sfDetailP021)=>new SfProjectCopyText("/source_d781ff4648e3fc9581976e1b",`主 Agent 计划任务 ${sfDetailP021}.dependsOn 无效`,{p0:sfDetailP021}))(sfCopyParameter(id)))
    }
    const dependsOn = [...new Set(item.dependsOn as string[])]
    let requestContext: MasterAgentTask['requestContext']
    if (item.requestContext !== undefined) {
      if (!isRecord(item.requestContext)) fail(new SfProjectCopyText("/source_580d6cc821fe26c138737590",'任务 requestContext 必须是对象'))
      assertExactKeys(item.requestContext, ['originalRequest', 'plannerInstruction'], new SfProjectCopyText("/source_4da46070e19ff0907a774560",'任务 requestContext'))
      requestContext = {
        originalRequest: readTaskContentText(item.requestContext.originalRequest, new SfProjectCopyText("/source_b000aedc9630135009c5670c",'任务原始要求')),
        plannerInstruction: readTaskContentText(item.requestContext.plannerInstruction, new SfProjectCopyText("/source_61375b20c2ace735504477e4",'任务规划解读')),
      }
    }
    if (dependsOn.includes(id)) fail(((sfDetailP022)=>new SfProjectCopyText("/source_b9e49a4ed778fcd50beb9ce8",`主 Agent 计划任务 ${sfDetailP022} 不得依赖自身`,{p0:sfDetailP022}))(sfCopyParameter(id)))
    const taskLabel = plannedTaskLabel(id)
    const perspectiveCharacterId = readOptionalPerspectiveCharacterId(item, taskLabel)
    const skillId = readRequiredSkillId(item, agentId, taskLabel)
    if (item.detailInstructionLanguage !== undefined && (agentId !== 'outline' || skillId !== 'outline.details')) throw new DetailGenerationChangedErrorV1()
    const detailInstructionLanguage = item.detailInstructionLanguage === undefined ? undefined : parseDetailInstructionLanguageV1(item.detailInstructionLanguage)
    if (item.storylineInstructionLanguage !== undefined && (agentId !== 'outline' || skillId !== 'outline.storyline-progress')) throw new Error('I18N_STORYLINE_SKILL_MISMATCH')
    const storylineInstructionLanguage = item.storylineInstructionLanguage === undefined ? undefined : parseStorylineInstructionLanguageV1(item.storylineInstructionLanguage)
    if (item.proseInstructionLanguage !== undefined && (agentId !== 'prose' || !['prose.write', 'prose.generate', 'prose.continue'].includes(skillId))) throw new ProseInstructionErrorV1('errorInvalid')
    const proseInstructionLanguage = item.proseInstructionLanguage === undefined ? undefined : parseProseInstructionLanguageV1(item.proseInstructionLanguage)
    const inspirationFragmentIds = readOptionalInspirationFragmentIds(
      item,
      agentId,
      taskLabel,
    )
    const characterDrivenPlanId = readOptionalCharacterDrivenPlanId(
      item,
      agentId,
      skillId,
      taskLabel,
    )
    const characterRevisionRequest = readOptionalCharacterRevisionRequest(
      item,
      agentId,
      skillId,
      taskLabel,
    )
    const historyKeywordRefineRequest = readOptionalHistoryKeywordRefineRequest(item, agentId, skillId, taskLabel)
    const historyKeywordContentRequest = readOptionalHistoryKeywordContentRequest(item, agentId, skillId, taskLabel)
    const historyKeywordSuggestionRequest = readOptionalHistoryKeywordSuggestionRequest(item, agentId, skillId, taskLabel)
    const historyEventRequest = readOptionalHistoryEventRequest(item, agentId, skillId, taskLabel)
    const historyTextRequest = readOptionalHistoryTextRequest(item, agentId, skillId, taskLabel)
    const powerAuthoringRequest = readOptionalPowerAuthoringRequest(item, agentId, skillId, taskLabel)
    const characterSupplementRequest = readOptionalCharacterSupplementRequest(
      item,
      agentId,
      skillId,
      taskLabel,
    )
    const characterLifecycleRequest = readOptionalCharacterLifecycleRequest(
      item,
      agentId,
      skillId,
      taskLabel,
    )
    const storylineProgressChapterId = readOptionalStorylineProgressChapterId(
      item,
      agentId,
      skillId,
      taskLabel,
    )
    const storyArcMutationRequest = readOptionalStoryArcMutationRequest(
      item,
      agentId,
      skillId,
      taskLabel,
    )
    const expectedPromptModule = promptModuleForPlanTaskV1(agentId, skillId, instruction, historyTextRequest, item.promptExecution)
    const promptExecution = item.promptExecution === undefined
      ? undefined
      : expectedPromptModule
        ? parsePromptExecutionOptionsV1(item.promptExecution, expectedPromptModule)
        : fail(((sfDetailP023)=>new SfProjectCopyText("/source_18d90629c5db50c291b8db86",`主 Agent 计划任务 ${sfDetailP023} 的 Skill 不允许 Prompt 执行选项`,{p0:sfDetailP023}))(sfCopyParameter(id)))
    return {
      id,
      agentId,
      skillId,
      instruction,
      dependsOn,
      ...(requestContext ? { requestContext } : {}),
      ...(perspectiveCharacterId !== undefined ? { perspectiveCharacterId } : {}),
      ...(inspirationFragmentIds !== undefined ? { inspirationFragmentIds } : {}),
      ...(characterDrivenPlanId !== undefined ? { characterDrivenPlanId } : {}),
      ...(characterRevisionRequest !== undefined ? { characterRevisionRequest } : {}),
      ...(historyKeywordRefineRequest !== undefined ? { historyKeywordRefineRequest } : {}),
      ...(historyKeywordContentRequest !== undefined ? { historyKeywordContentRequest } : {}),
      ...(historyKeywordSuggestionRequest !== undefined ? { historyKeywordSuggestionRequest } : {}),
      ...(historyEventRequest !== undefined ? { historyEventRequest } : {}),
      ...(historyTextRequest !== undefined ? { historyTextRequest } : {}),
      ...(powerAuthoringRequest !== undefined ? { powerAuthoringRequest } : {}),
      ...(characterSupplementRequest !== undefined ? { characterSupplementRequest } : {}),
      ...(characterLifecycleRequest !== undefined ? { characterLifecycleRequest } : {}),
      ...(storylineProgressChapterId !== undefined ? { storylineProgressChapterId } : {}),
      ...(storyArcMutationRequest !== undefined ? { storyArcMutationRequest } : {}),
      ...(promptExecution !== undefined ? { promptExecution } : {}),
      ...(detailInstructionLanguage !== undefined ? { detailInstructionLanguage } : {}),
      ...(storylineInstructionLanguage !== undefined ? { storylineInstructionLanguage } : {}),
      ...(proseInstructionLanguage !== undefined ? { proseInstructionLanguage } : {}),
    }
  })
  const workflow = parseMasterWorkflowSelectionV1(value.workflow)
  const result: MasterAgentPlan = {
    summary,
    tasks,
    workflow,
  }
  const known = new Set(tasks.map(task => task.id))
  tasks.forEach(task => task.dependsOn.forEach(dep => {
    if (!known.has(dep)) fail(((sfDetailP024,sfDetailP18)=>new SfProjectCopyText("/source_f38cb404cf988500a3fcdc61",`主 Agent 计划任务 ${sfDetailP024} 依赖不存在的任务 ${sfDetailP18}`,{p0:sfDetailP024,p1:sfDetailP18}))(sfCopyParameter(task.id),sfCopyParameter(dep)))
  }))
  assertAcyclic(result)
  assertMasterWorkflowTaskCompatibilityV1(workflow, tasks)
  return result
}

export async function hashMasterAgentPlanV1(plan: MasterAgentPlan): Promise<string> {
  return hashCanonicalValue(parseMasterAgentPlanV1(plan))
}

function sourceKeysForPlan(plan: MasterAgentPlan): string[] {
  return [...new Set(plan.tasks.flatMap(task => {
    const skill = resolveAgentSkillV1(task.agentId, task.skillId)
    return resolveAgentSkillContextSourceKeysV1(skill, {
      includeOptional: (task.agentId === 'prose' && task.perspectiveCharacterId != null)
        || (task.skillId === 'character.supplement' && task.characterSupplementRequest?.useEvidence === true),
      includeGatewayProviders: true,
    })
  }))]
}

function writeTargetsForPlan(plan: MasterAgentPlan): Array<{
  table: string
  fields: string[]
  mode: 'author-confirmed'
  adoptionExtension?: string
}> {
  const byTable = new Map<string, { fields: Set<string>; adoptionExtension?: string }>()
  plan.tasks.forEach(task => {
    const skill = resolveAgentSkillV1(task.agentId, task.skillId)
    const writeTargets = skill.executionMode === 'history-keyword-refine'
      ? [{ table: 'historicalKeywords', fields: task.historyKeywordRefineRequest!.fields, adoptionExtension: 'history-keyword-refine-v1' }]
      : skill.id === 'world-origin.history-event-refine'
      ? [{ table: 'historicalTimelineEvents', fields: task.historyEventRequest!.fields! }]
      : skill.executionMode === 'history-text'
      ? [{ table: 'histories', fields: task.historyTextRequest!.field === 'joint' ? ['overview', 'eraSystem'] : [task.historyTextRequest!.field] }]
      : skill.executionMode === 'power-authoring'
      ? [{ table: task.powerAuthoringRequest!.target.table, fields: [task.powerAuthoringRequest!.target.field] }]
      : skill.executionMode === 'worldview-field'
      ? skill.writeTargets.map(target => target.table === 'worldviews'
          ? { ...target, fields: [resolveWorldviewAgentFieldV1(task.instruction)] }
          : target)
      : skill.executionMode === 'story-core'
        ? skill.writeTargets.map(target => target.table === 'storyCores'
            ? { ...target, fields: [resolveStoryCoreFieldV1(task.instruction)] }
            : target)
        : skill.executionMode === 'creative-rules'
          ? skill.writeTargets.map(target => target.table === 'creativeRules'
              ? { ...target, fields: [resolveCreativeRulesFieldV1(task.instruction)] }
              : target)
          : skill.writeTargets
    writeTargets.forEach(target => {
      const existing = byTable.get(target.table) ?? { fields: new Set<string>() }
      target.fields.forEach(field => existing.fields.add(field))
      if (target.adoptionExtension && existing.adoptionExtension && target.adoptionExtension !== existing.adoptionExtension) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_95d30f393f92dc288464f8ab", `主 Agent 计划对 ${sfErrorP02} 声明了冲突的采纳扩展。`, {p0: sfErrorP02}))(`${(target.table)}`)
      }
      if (target.adoptionExtension) existing.adoptionExtension = target.adoptionExtension
      byTable.set(target.table, existing)
    })
  })
  return [...byTable.entries()].map(([table, target]) => ({
    table,
    fields: [...target.fields],
    mode: 'author-confirmed' as const,
    ...(target.adoptionExtension ? { adoptionExtension: target.adoptionExtension } : {}),
  }))
}

function semanticReviewTaskIdsForPlan(plan: MasterAgentPlan): string[] {
  const workflow = plan.workflow ? getMasterWorkflowV1(plan.workflow) : null
  if (workflow?.strategy !== 'fan-out') return []
  return plan.tasks
    .filter(task => (
      task.dependsOn.length === 0
      && (task.agentId === 'world-origin' || task.agentId === 'inspiration')
    ))
    .map(task => task.id)
}

function requiredContextGatewayWriteTargetForTaskV1(task: MasterAgentTask): string | undefined {
  const skill = resolveAgentSkillV1(task.agentId, task.skillId)
  // The closed extension appends private author drafts; no canonical message field grant.
  const specializedWriteTarget = skill.executionMode === 'history-keyword-refine'
    ? `historicalKeywords.${task.historyKeywordRefineRequest!.fields[0]}`
    : ['history-keyword-suggestions', 'history-keyword-content'].includes(skill.executionMode)
    ? 'agentEvents'
    : skill.executionMode === 'history-events'
    ? `historicalTimelineEvents.${skill.id === 'world-origin.history-event-refine' ? task.historyEventRequest!.fields![0] : 'title'}`
    : skill.executionMode === 'history-text'
    ? `histories.${task.historyTextRequest!.field === 'joint' ? 'overview' : task.historyTextRequest!.field}`
    : skill.executionMode === 'power-authoring'
    ? `${task.powerAuthoringRequest!.target.table}.${task.powerAuthoringRequest!.target.field}`
    : skill.executionMode === 'worldview-field'
    ? `worldviews.${resolveWorldviewAgentFieldV1(task.instruction)}`
    : skill.executionMode === 'story-core'
      ? `storyCores.${resolveStoryCoreFieldV1(task.instruction)}`
      : skill.executionMode === 'story-arcs'
        ? 'storyArcs.name'
      : task.agentId === 'character' && skill.executionMode === 'create'
        ? 'characters.name'
      : task.agentId === 'character' && skill.executionMode === 'supplement'
        ? `characters.${task.characterSupplementRequest?.dimensions[0] ?? 'shortDescription'}`
      : task.agentId === 'character' && skill.executionMode === 'lifecycle'
        ? 'characters.narrativeStatus'
    : undefined
  if (specializedWriteTarget
    && isContextGatewayRequiredForWriteTargetV1(skill, specializedWriteTarget)) {
    return specializedWriteTarget
  }
  // Required Gateway rollout is a Skill contract, not a hard-coded list of
  // domains. Once outline/detail/prose Skills move to required, the Master
  // Agent must derive their canary target from the same frozen write registry
  // instead of introducing a hard-coded world/character allowlist.
  return skill.writeTargets
    .flatMap(target => target.fields.map(field => `${target.table}.${field}`))
    .find(target => isContextGatewayRequiredForWriteTargetV1(skill, target))
}

function registeredMasterContextManifest(runId: number, stepId: string, attempt: number, contextEvidence: AgentContextEvidence) {
  return { version: 1, runId, stepId, attempt, contextSources: contextEvidence.included, contextEvidence }
}

export function buildMasterAgentRunContractV1(input: {
  scope: AgentRunOwnerScopeV1
  worldGroupId: number | null
  plan: MasterAgentPlan
  budgetEvidence: AgentTeamBudgetEvidence
  includeDependencyReceiptPolicy?: boolean
  includeCandidateSemanticReviewPolicy?: boolean
}) {
  if (input.plan.phase === 'proposal') throw new SfProjectCopyError("/source_f60432eecdc560bd1fd555fd", '创作计划尚未获得作者确认。')
  const plan = parseMasterAgentPlanV1(input.plan)
  const policy = resolveAgentTeamBudgetPolicy(input.budgetEvidence.profile)
  const workflow = getMasterWorkflowV1(plan.workflow)
  const includeDependencyReceiptPolicy = input.includeDependencyReceiptPolicy
    ?? workflow?.strategy === 'fan-out'
  const semanticReviewTaskIds = input.includeCandidateSemanticReviewPolicy
    ? semanticReviewTaskIdsForPlan(plan)
    : []
  const semanticReviewTaskIdSet = new Set(semanticReviewTaskIds)
  const acceptance = plan.tasks.flatMap(task => [
    { id: `${task.id}.candidate`, kind: 'output-present' as const, required: true },
    ...(semanticReviewTaskIdSet.has(task.id)
      ? [{ id: `${task.id}.semantic-review`, kind: 'semantic-review' as const, required: true }]
      : []),
    { id: `${task.id}.confirmed`, kind: 'author-confirmed' as const, required: true },
    { id: `${task.id}.adopted`, kind: 'adoption-committed' as const, required: true },
  ])
  const verificationPlan = [
    ...plan.tasks.flatMap(task => [
      {
        id: `${task.id}.candidate-persistence`,
        kind: 'protocol' as const,
        verifier: 'master-candidate-persistence-v1',
        criterionIds: [`${task.id}.candidate`],
      },
      {
        id: `${task.id}.adoption`,
        kind: 'adoption' as const,
        verifier: 'master-author-adoption-v1',
        criterionIds: [`${task.id}.confirmed`, `${task.id}.adopted`],
      },
      ...(includeDependencyReceiptPolicy ? [{
        id: `${task.id}.candidate-step`,
        kind: 'deterministic' as const,
        verifier: semanticReviewTaskIdSet.has(task.id)
          ? MASTER_CANDIDATE_SEMANTIC_REVIEW_VERIFIER_SET_V1
          : MASTER_CANDIDATE_STEP_VERIFIER_SET_VERSION_V1,
        criterionIds: [
          `${task.id}.candidate`,
          ...(semanticReviewTaskIdSet.has(task.id) ? [`${task.id}.semantic-review`] : []),
        ],
      }] : []),
    ]),
    {
      id: 'master.terminal',
      kind: 'terminal' as const,
      verifier: 'master-terminal-verifier-v1',
      criterionIds: acceptance.map(item => item.id),
    },
  ]
  return {
    version: 1 as const,
    objective: plan.summary,
    workflowKind: workflow.runContractWorkflowKind,
    scope: {
      projectId: input.scope.projectId,
      ...(!isWorkAgentRunScopeV1(input.scope) ? { worldId: input.scope.worldId } : {}),
      worldGroupId: input.worldGroupId,
    },
    permissions: {
      contextSourceKeys: sourceKeysForPlan(plan),
      writeTargets: writeTargetsForPlan(plan),
    },
    executionBindings: [
        ...plan.tasks.map(task => ({
          stepId: taskStepId(task.id),
          ...createAgentSkillExecutionBindingV1(resolveAgentSkillV1(task.agentId, task.skillId)),
          ...((masterTaskInstructionLocaleV1(task)) === undefined ? {} : { instructionLocale: masterTaskInstructionLocaleV1(task) }),
          ...(task.promptExecution ? {
            promptExecution: {
              version: 1 as const,
              moduleKey: task.promptExecution.moduleKey,
              templateId: task.promptExecution.template.id,
              templateName: task.promptExecution.template.name,
              templateScope: task.promptExecution.template.scope,
              templateUpdatedAt: task.promptExecution.template.updatedAt,
              templateHash: task.promptExecution.templateHash,
              parameterValuesHash: task.promptExecution.parameterValuesHash,
              overridesHash: task.promptExecution.overridesHash,
            },
          } : {}),
        })),
        ...plan.tasks.flatMap(task => semanticReviewTaskIdSet.has(task.id)
          ? [1, 2].map(attempt => ({
              stepId: masterCandidateReviewStepIdV1(task.id, attempt),
              ...createAgentSkillExecutionBindingV1(getAgentSkillV1(
                task.agentId === 'world-origin' ? 'world-origin.review' : 'inspiration.review',
                task.agentId,
              )),
            }))
          : []),
      ],
    ...(includeDependencyReceiptPolicy ? {
      dependencyReceiptPolicy: {
        requiredForJoin: true as const,
        verifierSetVersion: MASTER_CANDIDATE_STEP_VERIFIER_SET_VERSION_V1,
      },
    } : {}),
    ...(semanticReviewTaskIds.length > 0 ? {
      candidateSemanticReviewPolicy: {
        requiredForJoin: true as const,
        verifierSetVersion: MASTER_CANDIDATE_SEMANTIC_REVIEW_VERIFIER_SET_V1,
        taskIds: semanticReviewTaskIds,
      },
    } : {}),
    budget: {
      ...(policy.profile === 'service-capacity' ? { serviceCapacityOnly: true as const } : {}),
      maxModelCalls: policy.maxCalls,
      maxToolCalls: 0,
      maxInputTokens: policy.maxTokens,
      maxOutputTokens: policy.maxTokens,
      maxAttemptsPerStep: 2,
      maxReplans: MAX_MASTER_AGENT_REPLANS_V1,
      maxProtocolErrors: policy.maxCanonRetries,
    },
    acceptance,
    verificationPlan,
    failurePolicy: {
      onProtocolError: 'retry' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function budgetEvidence(value: unknown, label: string | SfProjectCopyFragment): AgentTeamBudgetEvidence {
  if (!isRecord(value)) fail(((sfDetailP025)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP025} 无效`,{p0:sfDetailP025}))(sfCopyParameter(label)))
  assertExactKeys(value, ['profile', 'maxTokens', 'maxCalls', 'maxCanonRetries', 'usedTokens', 'calls', 'canonRetries'], label)
  if (!AGENT_TEAM_BUDGET_PROFILES.includes(value.profile as AgentTeamBudgetProfile)) {
    fail(((sfDetailP026)=>new SfProjectCopyText("/source_821db1b4cc4393dbc4524613",`${sfDetailP026}.profile 无效`,{p0:sfDetailP026}))(sfCopyParameter(label)))
  }
  const profile = value.profile as AgentTeamBudgetProfile
  const policy = resolveAgentTeamBudgetPolicy(profile)
  const evidence = {
    profile,
    maxTokens: readInteger(value.maxTokens, sfCopyPath(["",".maxTokens"],[sfCopyParameter(label)])),
    maxCalls: readInteger(value.maxCalls, sfCopyPath(["",".maxCalls"],[sfCopyParameter(label)])),
    maxCanonRetries: readInteger(value.maxCanonRetries, sfCopyPath(["",".maxCanonRetries"],[sfCopyParameter(label)])),
    usedTokens: readInteger(value.usedTokens, sfCopyPath(["",".usedTokens"],[sfCopyParameter(label)])),
    calls: readInteger(value.calls, sfCopyPath(["",".calls"],[sfCopyParameter(label)])),
    canonRetries: readInteger(value.canonRetries, sfCopyPath(["",".canonRetries"],[sfCopyParameter(label)])),
  }
  if (
    evidence.maxTokens !== policy.maxTokens
    || evidence.maxCalls !== policy.maxCalls
    || evidence.maxCanonRetries !== policy.maxCanonRetries
    || evidence.canonRetries > policy.maxCanonRetries
  ) fail(((sfDetailP027)=>new SfProjectCopyText("/source_27ad706a446a78a25c834989",`${sfDetailP027} 与团队预算策略不一致`,{p0:sfDetailP027}))(sfCopyParameter(label)))
  return evidence
}

function parsePlanCheckpoint(value: unknown): MasterAgentPlanCheckpointV1 {
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_48f0cae8a14c4e8cc03a3ce5",'主 Agent 计划检查点必须是对象'))
  assertKeysWithOptional(value, ['version', 'kind', 'plan', 'planHash', 'budgetEvidence'], ['portable'], new SfProjectCopyText('/source_31de03284d2d551ac7a3a0c2', '主 Agent 计划检查点'))
  if (value.portable !== undefined && value.portable !== false) fail(new SfProjectCopyText("/source_39a96b5c6c06592f1b6a5793",'主 Agent 计划检查点 portable 无效'))
  if (value.version !== MASTER_AGENT_PLAN_CHECKPOINT_VERSION_V1 || value.kind !== MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1) {
    fail(new SfProjectCopyText("/source_d0779a5f08e5ec941b292276",'主 Agent 计划检查点版本或类型不匹配'))
  }
  const plan = parseMasterAgentPlanV1(value.plan)
  const planHash = readHash(value.planHash, new SfProjectCopyText("/source_d2003dd5e67c70ffa324c3e4",'主 Agent 计划检查点 planHash'))
  const parsedBudget = budgetEvidence(value.budgetEvidence, new SfProjectCopyText("/source_c78c0e56d609bd6042806ec7",'主 Agent 计划检查点 budgetEvidence'))
  return { version: 1, kind: MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1, plan, planHash, budgetEvidence: parsedBudget, ...(value.portable === false ? { portable: false } : {}) }
}

function taskStepId(taskId: string): string {
  return `master:${taskId}`
}

function sameTaskIdentity(left: MasterAgentTask, right: MasterAgentTask): boolean {
  return left.id === right.id
    && JSON.stringify(left.requestContext ?? null) === JSON.stringify(right.requestContext ?? null)
    && left.agentId === right.agentId
    && (left.skillId ?? null) === (right.skillId ?? null)
    && (left.perspectiveCharacterId ?? null) === (right.perspectiveCharacterId ?? null)
    && JSON.stringify(left.inspirationFragmentIds ?? null)
      === JSON.stringify(right.inspirationFragmentIds ?? null)
    && (left.characterDrivenPlanId ?? null) === (right.characterDrivenPlanId ?? null)
    && JSON.stringify(left.characterRevisionRequest ?? null)
      === JSON.stringify(right.characterRevisionRequest ?? null)
    && JSON.stringify(left.historyKeywordRefineRequest ?? null) === JSON.stringify(right.historyKeywordRefineRequest ?? null)
    && JSON.stringify(left.historyKeywordContentRequest ?? null) === JSON.stringify(right.historyKeywordContentRequest ?? null)
    && JSON.stringify(left.historyKeywordSuggestionRequest ?? null) === JSON.stringify(right.historyKeywordSuggestionRequest ?? null)
    && JSON.stringify(left.historyEventRequest ?? null) === JSON.stringify(right.historyEventRequest ?? null)
    && JSON.stringify(left.historyTextRequest ?? null) === JSON.stringify(right.historyTextRequest ?? null)
    && JSON.stringify(left.powerAuthoringRequest ?? null) === JSON.stringify(right.powerAuthoringRequest ?? null)
    && JSON.stringify(left.detailInstructionLanguage ?? null) === JSON.stringify(right.detailInstructionLanguage ?? null)
    && JSON.stringify(left.storylineInstructionLanguage ?? null) === JSON.stringify(right.storylineInstructionLanguage ?? null)
    && JSON.stringify(left.proseInstructionLanguage ?? null) === JSON.stringify(right.proseInstructionLanguage ?? null)
    && JSON.stringify(left.characterSupplementRequest ?? null)
      === JSON.stringify(right.characterSupplementRequest ?? null)
    && JSON.stringify(left.characterLifecycleRequest ?? null)
      === JSON.stringify(right.characterLifecycleRequest ?? null)
    && (left.storylineProgressChapterId ?? null) === (right.storylineProgressChapterId ?? null)
    && JSON.stringify(left.storyArcMutationRequest ?? null)
      === JSON.stringify(right.storyArcMutationRequest ?? null)
}

function sameTaskDefinition(left: MasterAgentTask, right: MasterAgentTask): boolean {
  return sameTaskIdentity(left, right)
    && left.instruction === right.instruction
    && JSON.stringify(left.dependsOn) === JSON.stringify(right.dependsOn)
}

function assertBoundedMasterReplan(
  previousPlan: MasterAgentPlan,
  nextPlan: MasterAgentPlan,
  rootTaskIds: readonly string[],
): Set<string> {
  const previous = parseMasterAgentPlanV1(previousPlan)
  const next = parseMasterAgentPlanV1(nextPlan)
  if (
    previous.tasks.length !== next.tasks.length
    || JSON.stringify(previous.workflow ?? null) !== JSON.stringify(next.workflow ?? null)
  ) fail(new SfProjectCopyText("/source_ba6ccca3b50868e375f77960",'主 Agent 有限重规划不得改变任务数量或工作流'))
  const affected = collectMasterAgentAffectedTaskIdsV1(previous, rootTaskIds)
  const nextAffected = collectMasterAgentAffectedTaskIdsV1(next, rootTaskIds)
  nextAffected.forEach(taskId => affected.add(taskId))
  previous.tasks.forEach((task, index) => {
    const replacement = next.tasks[index]
    if (!replacement || !sameTaskIdentity(task, replacement)) {
      fail(new SfProjectCopyText("/source_93ea646ea955e66b94927181",'主 Agent 有限重规划不得改变任务身份、Skill、顺序或叙事视角'))
    }
    if (!affected.has(task.id) && !sameTaskDefinition(task, replacement)) {
      fail(((sfDetailP028)=>new SfProjectCopyText("/source_8e8972f5e1dce1ae720c6c7d",`主 Agent 有限重规划越界修改了未受影响任务 ${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(task.id)))
    }
  })
  if (!previous.tasks.some((task, index) => !sameTaskDefinition(task, next.tasks[index]))) {
    fail(new SfProjectCopyText("/source_8eaff0ca7d81e3b800b131e7",'主 Agent 有限重规划没有改变任何受影响任务'))
  }
  return affected
}

export interface ReplanDurableMasterAgentRunInputV1 {
  scope: AgentRunOwnerScopeV1
  runId: number
  nextPlan: MasterAgentPlan
  rootTaskIds: string[]
  failures: Array<MasterAgentReplanFailureV1>
  budgetEvidence: AgentTeamBudgetEvidence
  reasonCode?: string
  now?: number
}

/**
 * Atomically advances a paused master run to one new contract generation.
 * Unaffected pending candidates receive explicit carry-forward evidence;
 * candidates in the failed branch remain in history but are staled.
 */
export async function replanDurableMasterAgentRunV1(
  input: ReplanDurableMasterAgentRunInputV1,
): Promise<AgentRunSnapshotV1> {
  const before = await readAgentRunV1(input.scope, input.runId)
  if (before.projection.state !== 'paused') fail(new SfProjectCopyText("/source_e7abc2b0a8d38d0d215d2cae",'只有 paused 主 Agent run 可以有限重规划'))
  const maxReplans = before.contract.budget.maxReplans ?? 0
  if (maxReplans < 1) fail(new SfProjectCopyText("/source_ebfc83cc3ed1edf3e6794282",'当前主 Agent RunContract 未授权重规划'))
  if (before.events.filter(event => event.type === 'plan.replanned').length >= maxReplans) {
    fail(new SfProjectCopyText("/source_d7754c890e3f8c31a57ee5b8",'主 Agent run 的有限重规划次数已耗尽'))
  }
  if (Object.values(before.projection.steps).some(step => (
    (step.status === 'succeeded' && !step.stepId.includes(':semantic-review:'))
    || step.confirmation !== undefined
    || step.adoptionHash !== undefined
  ))) fail(new SfProjectCopyText("/source_6d9d8b9d5618d5c1ef4c11fe",'已经确认或采纳候选的主 Agent run 不允许原地重规划'))
  const latest = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!latest) fail(new SfProjectCopyText("/source_907b1e964a2fee1babf655e5",'主 Agent 有限重规划缺少当前代计划检查点'))
  const checkpoint = parsePlanCheckpoint(latest.resumePayload)
  const previousPlanHash = await hashMasterAgentPlanV1(checkpoint.plan)
  if (previousPlanHash !== checkpoint.planHash) fail(new SfProjectCopyText("/source_a959c7cf5087049a8200fe81",'主 Agent 有限重规划的原计划检查点已损坏'))
  const affected = assertBoundedMasterReplan(checkpoint.plan, input.nextPlan, input.rootTaskIds)
  const parsedBudget = budgetEvidence(input.budgetEvidence, new SfProjectCopyText("/source_804d0105e0a83ad293156bb5",'主 Agent 重规划 budgetEvidence'))
  const restored = await readPersistedCandidates({
    scope: input.scope,
    snapshot: before,
    plan: checkpoint.plan,
    checkpointBudget: checkpoint.budgetEvidence,
  })
  if (!budgetAtLeast(parsedBudget, restored.latestBudget)) {
    fail(new SfProjectCopyText("/source_55faf1d8a544dcac5caf0e9b",'主 Agent 重规划预算证据倒退'))
  }
  for (const taskId of before.contract.candidateSemanticReviewPolicy?.taskIds ?? []) {
    for (const affectedTaskId of collectMasterAgentAffectedTaskIdsV1(checkpoint.plan, [taskId])) {
      affected.add(affectedTaskId)
    }
  }
  const carried = restored.candidates.filter(candidate => !affected.has(candidate.payload.taskId))
  const staled = restored.candidates.filter(candidate => affected.has(candidate.payload.taskId))
  const nextPlan = parseMasterAgentPlanV1(input.nextPlan)
  const nextPlanHash = await hashMasterAgentPlanV1(nextPlan)
  const accepted = await acceptAgentRunContractV1(buildMasterAgentRunContractV1({
    scope: input.scope,
    worldGroupId: before.run.worldGroupId ?? null,
    plan: nextPlan,
    budgetEvidence: parsedBudget,
    includeDependencyReceiptPolicy: before.contract.dependencyReceiptPolicy !== undefined,
    includeCandidateSemanticReviewPolicy: before.contract.candidateSemanticReviewPolicy !== undefined,
  }))
  const now = input.now ?? Date.now()

  return withAgentRunMutationLockV1(input.runId, () => db.transaction(
    'rw',
    scopeTransactionTables(
      db.agentConversations,
      db.agentEvents,
      db.agentRuns,
      db.agentRunEvents,
      db.agentRunCheckpoints,
    ),
    async () => {
      let snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      if (
        snapshot.projection.lastSequence !== before.projection.lastSequence
        || snapshot.projection.generation !== before.projection.generation
      ) fail(new SfProjectCopyText("/source_80dadb339c35fe4f49b67e0c",'主 Agent run 已推进，重规划基线过期'))
      for (const candidate of staled) {
        const stepId = taskStepId(candidate.payload.taskId)
        const priorReceiptHash = snapshot.projection.steps[stepId]?.verificationReceiptHash
        if (priorReceiptHash) {
          snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
            version: 1,
            runId: input.runId,
            sequence: snapshot.projection.lastSequence + 1,
            generation: snapshot.projection.generation,
            projectId: snapshot.run.projectId,
            worldGroupId: snapshot.run.worldGroupId ?? null,
            contractHash: snapshot.run.contractHash,
            type: 'step.verification.staled',
            createdAt: now,
            payload: {
              stepId,
              previousReceiptHash: priorReceiptHash,
              reason: input.reasonCode ?? 'bounded_replan_affected_branch',
            },
          }))
        }
        snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
          version: 1,
          runId: input.runId,
          sequence: snapshot.projection.lastSequence + 1,
          generation: snapshot.projection.generation,
          projectId: snapshot.run.projectId,
          worldGroupId: snapshot.run.worldGroupId ?? null,
          contractHash: snapshot.run.contractHash,
          type: 'candidate.staled',
          createdAt: now,
          payload: {
            stepId,
            candidateHash: candidate.payload.candidateHash,
            reason: input.reasonCode ?? 'bounded_replan_affected_branch',
          },
        }))
      }
      snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
        version: 1,
        runId: input.runId,
        sequence: snapshot.projection.lastSequence + 1,
        generation: snapshot.projection.generation + 1,
        projectId: snapshot.run.projectId,
        worldGroupId: snapshot.run.worldGroupId ?? null,
        contractHash: accepted.contractHash,
        type: 'contract.revised',
        createdAt: now,
        payload: {
          previousContractHash: snapshot.run.contractHash,
          contractJson: canonicalStringify(accepted.contract),
        },
      }), accepted)
      snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
        version: 1,
        runId: input.runId,
        sequence: snapshot.projection.lastSequence + 1,
        generation: snapshot.projection.generation,
        projectId: snapshot.run.projectId,
        worldGroupId: snapshot.run.worldGroupId ?? null,
        contractHash: snapshot.run.contractHash,
        type: 'plan.replanned',
        createdAt: now,
        payload: {
          previousPlanHash,
          planHash: nextPlanHash,
          reasonCode: input.reasonCode ?? 'bounded_replan',
          affectedStepIds: [...affected].map(taskStepId),
          carriedStepIds: carried.map(candidate => taskStepId(candidate.payload.taskId)),
          failureFingerprints: [...new Set(input.failures.map(failure => failure.fingerprint))],
        },
      }))
      for (const task of nextPlan.tasks) {
        snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
          version: 1,
          runId: input.runId,
          sequence: snapshot.projection.lastSequence + 1,
          generation: snapshot.projection.generation,
          projectId: snapshot.run.projectId,
          worldGroupId: snapshot.run.worldGroupId ?? null,
          contractHash: snapshot.run.contractHash,
          type: 'step.scheduled',
          createdAt: now,
          payload: { stepId: taskStepId(task.id) },
        }))
      }
      for (const candidate of carried) {
        const oldStep = before.projection.steps[taskStepId(candidate.payload.taskId)]
        if (!oldStep || oldStep.status !== 'awaiting_confirmation' || oldStep.attempt < 1) {
          fail(((sfDetailP029)=>new SfProjectCopyText("/source_22cd68848c9955b348c80779",`主 Agent 候选 ${sfDetailP029} 不满足跨代保留条件`,{p0:sfDetailP029}))(sfCopyParameter(candidate.payload.taskId)))
        }
        snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
          version: 1,
          runId: input.runId,
          sequence: snapshot.projection.lastSequence + 1,
          generation: snapshot.projection.generation,
          projectId: snapshot.run.projectId,
          worldGroupId: snapshot.run.worldGroupId ?? null,
          contractHash: snapshot.run.contractHash,
          type: 'candidate.carried-forward',
          createdAt: now,
          payload: {
            stepId: taskStepId(candidate.payload.taskId),
            sourceGeneration: candidate.payload.runGeneration ?? before.projection.generation,
            sourceAttempt: oldStep.attempt,
            candidateHash: candidate.payload.candidateHash,
          },
        }))
        if (snapshot.contract.dependencyReceiptPolicy?.requiredForJoin) {
          const contextManifestHash = contextManifestHashForStepAttemptV1(
            before,
            taskStepId(candidate.payload.taskId),
            oldStep.attempt,
          )
          if (!contextManifestHash) {
            fail(((sfDetailP030)=>new SfProjectCopyText("/source_d578579f4f5e0c3b86fe7510",`主 Agent 候选 ${sfDetailP030} 缺少可跨代验证的 Context Manifest`,{p0:sfDetailP030}))(sfCopyParameter(candidate.payload.taskId)))
          }
          const receipt = await Dexie.waitFor(createMasterCandidateStepReceiptV1({
            payload: candidate.payload,
            draft: candidate.draft,
            attempt: snapshot.projection.steps[taskStepId(candidate.payload.taskId)].attempt,
            contextManifestHash,
            acceptedAt: now,
            verifierSetVersion: snapshot.contract.dependencyReceiptPolicy.verifierSetVersion,
          }))
          snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
            version: 1,
            runId: input.runId,
            sequence: snapshot.projection.lastSequence + 1,
            generation: snapshot.projection.generation,
            projectId: snapshot.run.projectId,
            worldGroupId: snapshot.run.worldGroupId ?? null,
            contractHash: snapshot.run.contractHash,
            type: 'step.verification.accepted',
            createdAt: now,
            payload: { receipt },
          }))
        }
      }
      const saved = await createAgentRunCheckpointInTransactionV1({
        snapshot,
        resumePayload: {
          version: 1,
          kind: MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1,
          ...(nextPlan.tasks.some(task => ['world-origin.power-authoring', 'world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine'].includes(task.skillId)) ? { portable: false as const } : {}),
          plan: nextPlan,
          planHash: nextPlanHash,
          budgetEvidence: parsedBudget,
        } satisfies MasterAgentPlanCheckpointV1,
        now,
      })
      const conversationId = snapshot.run.conversationId
      if (conversationId != null) {
        for (const candidate of staled) {
          await appendAgentEvent({
            projectId: input.scope.projectId,
            conversationId,
            kind: 'confirmation',
            role: 'system',
            content: getProjectCopy().text('/source_ee77b4c85bf2550923740b38'),
            payload: {
              version: 1,
              runId: input.runId,
              candidateEventId: candidate.event.id,
              decision: 'staled',
              reason: input.reasonCode ?? 'bounded_replan_affected_branch',
            },
            scope: input.scope,
          })
        }
      }
      return saved.snapshot
    },
  ))
}

async function computeCandidateHash(payload: MasterCandidatePayload, draft: string): Promise<string> {
  return computeMasterCandidateHashV1(payload, draft)
}

function parseCandidatePayload(value: unknown, label: string | SfProjectCopyFragment): MasterCandidatePayload {
  if (!isRecord(value)) fail(((sfDetailP031)=>new SfProjectCopyText("/source_eef40e3ed01241f166b247f0",`${sfDetailP031} payload 无效`,{p0:sfDetailP031}))(sfCopyParameter(label)))
  const payload = value as unknown as MasterCandidatePayload
  if (payload.version !== 1) fail(((sfDetailP032)=>new SfProjectCopyText("/source_e7e2756b762dc4a534e53791",`${sfDetailP032} payload 版本不支持`,{p0:sfDetailP032}))(sfCopyParameter(label)))
  if (typeof payload.taskId !== 'string' || typeof payload.agentId !== 'string') fail(((sfDetailP033)=>new SfProjectCopyText("/source_8fd8e7da6fdbe35e5e6891ec",`${sfDetailP033} payload 缺少任务身份`,{p0:sfDetailP033}))(sfCopyParameter(label)))
  if (!DOMAIN_AGENT_IDS.includes(payload.agentId as DomainAgentId)) fail(((sfDetailP034)=>new SfProjectCopyText("/source_75e48fe33d6831cbac0f0f76",`${sfDetailP034} payload 领域无效`,{p0:sfDetailP034}))(sfCopyParameter(label)))
  if (typeof payload.skillId !== 'string') fail(((sfDetailP035)=>new SfProjectCopyText("/source_01c1657506dae74c3f115d5e",`${sfDetailP035} payload 缺少当前 skillId`,{p0:sfDetailP035}))(sfCopyParameter(label)))
  getAgentSkillV1(payload.skillId, payload.agentId)
  if (payload.executionBinding === undefined) fail(((sfDetailP036)=>new SfProjectCopyText("/source_6a82eb562768eac15bea0e74",`${sfDetailP036} 缺少当前 executionBinding`,{p0:sfDetailP036}))(sfCopyParameter(label)))
  assertAgentSkillExecutionBindingV1(
    payload.executionBinding,
    resolveAgentSkillV1(payload.agentId, payload.skillId),
    projectCopyParts([label, ' executionBinding']),
  )
  if (!Number.isInteger(payload.runGeneration) || payload.runGeneration! < 1) {
    fail(((sfDetailP037)=>new SfProjectCopyText("/source_87605ae4fbcce8ae1b335709",`${sfDetailP037} runGeneration 无效`,{p0:sfDetailP037}))(sfCopyParameter(label)))
  }
  if (!Array.isArray(payload.dependencyBindings)) {
    fail(((sfDetailP038)=>new SfProjectCopyText("/source_bb6b8003971cbd6ba045b9b2",`${sfDetailP038} dependencyBindings 无效`,{p0:sfDetailP038}))(sfCopyParameter(label)))
  }
  for (const [index, binding] of payload.dependencyBindings.entries()) {
    if (
      !isRecord(binding)
      || typeof binding.taskId !== 'string'
      || !binding.taskId.trim()
      || typeof binding.outputHash !== 'string'
      || !/^[a-f0-9]{64}$/u.test(binding.outputHash)
      || typeof binding.candidateHash !== 'string'
      || !/^[a-f0-9]{64}$/u.test(binding.candidateHash)
      || !Number.isInteger(binding.generation)
      || binding.generation! < 1
      || (binding.verificationReceiptHash !== undefined
        && (typeof binding.verificationReceiptHash !== 'string'
          || !/^[a-f0-9]{64}$/u.test(binding.verificationReceiptHash)))
    ) fail(((sfDetailP039,sfDetailP19)=>new SfProjectCopyText("/source_d3baf2843c01e011883bd669",`${sfDetailP039} dependencyBindings[${sfDetailP19}] 无效`,{p0:sfDetailP039,p1:sfDetailP19}))(sfCopyParameter(label),sfCopyParameter(index)))
  }
  if (payload.generator !== undefined) {
    if (
      !isRecord(payload.generator)
      || typeof payload.generator.provider !== 'string'
      || !payload.generator.provider.trim()
      || typeof payload.generator.model !== 'string'
      || !payload.generator.model.trim()
    ) fail(((sfDetailP040)=>new SfProjectCopyText("/source_aac79a70df3cfecc4eaa2908",`${sfDetailP040} payload generator 无效`,{p0:sfDetailP040}))(sfCopyParameter(label)))
    payload.generator = {
      provider: payload.generator.provider.trim(),
      model: payload.generator.model.trim(),
    }
  }
  if (payload.semanticReview !== undefined) {
    payload.semanticReview = parseMasterCandidateSemanticReviewArtifactV1(payload.semanticReview)
    if (
      payload.semanticReview.taskId !== payload.taskId
      || payload.semanticReview.domain !== payload.agentId
      || payload.semanticReview.candidateStepId !== payload.runStepId
    ) fail(((sfDetailP041)=>new SfProjectCopyText("/source_f8673250fcedd39e47cca640",`${sfDetailP041} payload semanticReview 与候选身份不一致`,{p0:sfDetailP041}))(sfCopyParameter(label)))
    if (!payload.generator) fail(((sfDetailP042)=>new SfProjectCopyText("/source_1264be4bb3a8646b776ee0a6",`${sfDetailP042} payload semanticReview 缺少 generator 身份`,{p0:sfDetailP042}))(sfCopyParameter(label)))
  }
  if (payload.creativeArtifact !== undefined) {
    payload.creativeArtifact = parseCreativeArtifactV1(payload.creativeArtifact)
  }
  if (payload.structuredOutputEvidence !== undefined) {
    payload.structuredOutputEvidence = parseStructuredOutputRunEvidenceV1(payload.structuredOutputEvidence)
  }
  if (payload.promptExecutionEvidence !== undefined) {
    payload.promptExecutionEvidence = parsePromptExecutionEvidenceV1(payload.promptExecutionEvidence)
  }
  if (payload.narrativeBrief !== undefined) {
    payload.narrativeBrief = parseNarrativeBriefV1(payload.narrativeBrief)
  }
  if (payload.agentId === 'prose' && isRecord(payload.baseSnapshot) && payload.baseSnapshot.instructionLanguage !== undefined) {
    payload.baseSnapshot.instructionLanguage = parseProseInstructionLanguageV1(payload.baseSnapshot.instructionLanguage)
    if (payload.informationBoundary?.analysisProtocol !== MULTILINGUAL_PROSE_BOUNDARY_V1) throw new ProseInstructionErrorV1('errorInvalid')
  }
  if (payload.agentId === 'prose' && payload.informationBoundary?.analysisProtocol !== undefined
    && (!isRecord(payload.baseSnapshot) || payload.baseSnapshot.instructionLanguage === undefined)) throw new ProseInstructionErrorV1('errorInvalid')
  if (payload.informationBoundary !== undefined) {
    payload.informationBoundary = parseInformationBoundaryManifestV1(payload.informationBoundary)
    if (
      payload.informationBoundary.projectId !== payload.workspaceScope?.projectId
      || payload.informationBoundary.outlineNodeId !== payload.proseOutlineNodeId
      || payload.informationBoundary.manifestHash
        !== (payload.baseSnapshot as { informationBoundaryHash?: string }).informationBoundaryHash
    ) fail(((sfDetailP043)=>new SfProjectCopyText("/source_e279d5cb4697924540b6017d",`${sfDetailP043} payload informationBoundary 与正文候选身份不一致`,{p0:sfDetailP043}))(sfCopyParameter(label)))
  }
  if (!Array.isArray(payload.contextSources) || payload.contextSources.some(source => typeof source !== 'string')) {
    fail(((sfDetailP044)=>new SfProjectCopyText("/source_b7233d0ae856e04c8029e48c",`${sfDetailP044} payload contextSources 无效`,{p0:sfDetailP044}))(sfCopyParameter(label)))
  }
  if (payload.contextEvidence) {
    const skill = resolveAgentSkillV1(payload.agentId, payload.skillId)
    validateAgentSkillContextEvidenceV1(skill, payload.contextEvidence)
    if (
      payload.contextSources.length !== payload.contextEvidence.included.length
      || payload.contextSources.some((source, index) => source !== payload.contextEvidence!.included[index])
    ) fail(((sfDetailP045)=>new SfProjectCopyText("/source_1efadf8d7458277049a0c8ca",`${sfDetailP045} payload contextSources 与上下文证据不一致`,{p0:sfDetailP045}))(sfCopyParameter(label)))
  }
  if (payload.contextManifestHash !== undefined) {
    readHash(payload.contextManifestHash, ((sfDetailP046)=>new SfProjectCopyText("/source_f79bc114727ceb7fc6da50cb",`${sfDetailP046} payload contextManifestHash`,{p0:sfDetailP046}))(sfCopyParameter(label)))
    if (!payload.contextEvidence) fail(((sfDetailP047)=>new SfProjectCopyText("/source_23df09e9f89cda2d8844c4ec",`${sfDetailP047} payload Context Manifest 缺少上下文证据`,{p0:sfDetailP047}))(sfCopyParameter(label)))
  }
  if (payload.contentRevision !== undefined) {
    try {
      payload.contentRevision = parseWorkspaceContentRevisionV1(payload.contentRevision)
    } catch (error) {
      fail(((sfDetailP048,sfDetailP110)=>new SfProjectCopyText("/source_b6c2e5f195f73aa9d557faca",`${sfDetailP048} payload contentRevision 无效：${sfDetailP110}`,{p0:sfDetailP048,p1:sfDetailP110}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  }
  if (typeof payload.runId !== 'number' || !Number.isInteger(payload.runId) || payload.runId < 1) fail(((sfDetailP049)=>new SfProjectCopyText("/source_20a4b34ae050833a8fbf6daf",`${sfDetailP049} payload runId 无效`,{p0:sfDetailP049}))(sfCopyParameter(label)))
  if (
    payload.runGeneration !== undefined
    && (!Number.isInteger(payload.runGeneration) || payload.runGeneration < 1)
  ) fail(((sfDetailP050)=>new SfProjectCopyText("/source_64564e3ff8202f6a42a3c410",`${sfDetailP050} payload runGeneration 无效`,{p0:sfDetailP050}))(sfCopyParameter(label)))
  if (payload.runStepId !== taskStepId(payload.taskId)) fail(((sfDetailP051)=>new SfProjectCopyText("/source_5ac4904134c89a147da66e03",`${sfDetailP051} payload runStepId 不匹配`,{p0:sfDetailP051}))(sfCopyParameter(label)))
  readHash(payload.candidateHash, ((sfDetailP052)=>new SfProjectCopyText("/source_1ce0cc0dfc58878312fb9f33",`${sfDetailP052} payload candidateHash`,{p0:sfDetailP052}))(sfCopyParameter(label)))
  if (payload.dependencyBindings !== undefined) {
    payload.dependencyBindings = dependencyBindings(
      payload.dependencyBindings,
      new SfProjectCopyText('/source_cbbe3e4f52dcafb87cbab65a', `${label} payload dependencyBindings`, { p0: label }),
    )
  }
  if ((payload.runGeneration === undefined) !== (payload.dependencyBindings === undefined)) {
    fail(((sfDetailP053)=>new SfProjectCopyText("/source_c2850e9744e80aba141fce9b",`${sfDetailP053} payload 必须同时携带 runGeneration 和 dependencyBindings`,{p0:sfDetailP053}))(sfCopyParameter(label)))
  }
  if (
    payload.perspectiveCharacterId !== undefined
    && payload.perspectiveCharacterId !== null
    && (!Number.isInteger(payload.perspectiveCharacterId) || payload.perspectiveCharacterId < 1)
  ) {
    fail(new SfProjectCopyText('/source_1bf8e9e45286e3bce0ccd9f1', `${label} perspectiveCharacterId 无效`, { p0: label }))
  }
  if (
    payload.storyCoreField !== undefined
    && !STORY_CORE_FIELDS.includes(payload.storyCoreField)
  ) fail(new SfProjectCopyText('/source_69bc57dfb43d89b41531eb71', `${label} storyCoreField 无效`, { p0: label }))
  if (
    payload.creativeRulesField !== undefined
    && !CREATIVE_RULES_FIELDS.includes(payload.creativeRulesField)
  ) fail(new SfProjectCopyText('/source_0f74318b0f6cab7d6da2776d', `${label} creativeRulesField 无效`, { p0: label }))
  if (
    payload.worldviewField !== undefined
    && !WORLDVIEW_AGENT_FIELDS.includes(payload.worldviewField)
  ) fail(new SfProjectCopyText('/source_9bd71552933969e99c08562a', `${label} worldviewField 无效`, { p0: label }))
  if (
    payload.worldviewFieldOperation !== undefined
    && !['create', 'expand', 'rewrite', 'polish'].includes(payload.worldviewFieldOperation)
  ) fail(new SfProjectCopyText('/source_45427cbd4b93e3403deb8240', `${label} worldviewFieldOperation 无效`, { p0: label }))
  if (payload.worldviewFieldOutputBudget !== undefined) {
    try {
      payload.worldviewFieldOutputBudget = parseWorldviewFieldOutputBudgetV1(
        payload.worldviewFieldOutputBudget,
      )
    } catch (error) {
      fail(((sfDetailP054,sfDetailP111)=>new SfProjectCopyText("/source_116dc346e2505bc3b5c6e10a",`${sfDetailP054} worldviewFieldOutputBudget 无效：${sfDetailP111}`,{p0:sfDetailP054,p1:sfDetailP111}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  }
  if ((payload.worldviewFieldOperation === undefined) !== (payload.worldviewFieldOutputBudget === undefined)) {
    fail(new SfProjectCopyText('/source_6cc30d8103beedef972c63ff', `${label} worldviewFieldOperation 与 worldviewFieldOutputBudget 必须同时存在`, { p0: label }))
  }
  if (
    payload.storylineProgressChapterId !== undefined
    && (!Number.isInteger(payload.storylineProgressChapterId) || payload.storylineProgressChapterId < 1)
  ) fail(new SfProjectCopyText('/source_fb43d8e3f9775dbd7a5ace50', `${label} storylineProgressChapterId 无效`, { p0: label }))
  if (payload.storyArcMutationRequest !== undefined) {
    try {
      payload.storyArcMutationRequest = parseStoryArcMutationRequestV1(payload.storyArcMutationRequest)
    } catch (error) {
      fail(((sfDetailP055,sfDetailP112)=>new SfProjectCopyText("/source_e65bb3ec3f71b15a95f062f0",`${sfDetailP055} storyArcMutationRequest 无效：${sfDetailP112}`,{p0:sfDetailP055,p1:sfDetailP112}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  }
  if (
    payload.characterDrivenPlanId !== undefined
    && (!Number.isInteger(payload.characterDrivenPlanId) || payload.characterDrivenPlanId < 1)
  ) fail(new SfProjectCopyText('/source_022e113eefd56a0aaa48422c', `${label} characterDrivenPlanId 无效`, { p0: label }))
  if (payload.characterRevisionRequest !== undefined) {
    try {
      payload.characterRevisionRequest = parseCharacterRevisionTaskInputV1(payload.characterRevisionRequest)
    } catch (error) {
      fail(((sfDetailP056,sfDetailP113)=>new SfProjectCopyText("/source_a003bb3d670386c267ee2fac",`${sfDetailP056} characterRevisionRequest 无效：${sfDetailP113}`,{p0:sfDetailP056,p1:sfDetailP113}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  }
  if (payload.historyKeywordContentRequest !== undefined) {
    payload.historyKeywordContentRequest = parseHistoryKeywordContentRequestV1(payload.historyKeywordContentRequest)
    const snapshot = parseHistoryKeywordContentSnapshotV1(payload.baseSnapshot)
    if (JSON.stringify(snapshot.request) !== JSON.stringify(payload.historyKeywordContentRequest)) fail(((sfDetailP057)=>new SfProjectCopyText("/source_a9e74b04fabeefdfbddf04b3",`${sfDetailP057}关键词建议快照与固定请求不匹配`,{p0:sfDetailP057}))(sfCopyParameter(label)))
  }
  if (payload.historyKeywordRefineRequest !== undefined) {
    payload.historyKeywordRefineRequest = parseHistoryKeywordRefineRequestV1(payload.historyKeywordRefineRequest)
    const snapshot = parseHistoryKeywordRefineSnapshotV1(payload.baseSnapshot)
    if (JSON.stringify(snapshot.request) !== JSON.stringify(payload.historyKeywordRefineRequest)) fail(((sfDetailP058)=>new SfProjectCopyText("/source_a9e74b04fabeefdfbddf04b3",`${sfDetailP058}关键词建议快照与固定请求不匹配`,{p0:sfDetailP058}))(sfCopyParameter(label)))
  }
  if (payload.historyKeywordSuggestionRequest !== undefined) {
    payload.historyKeywordSuggestionRequest = parseHistoryKeywordSuggestionRequestV1(payload.historyKeywordSuggestionRequest)
    const snapshot = parseHistoryKeywordSuggestionsSnapshotV1(payload.baseSnapshot)
    if (JSON.stringify(snapshot.request) !== JSON.stringify(payload.historyKeywordSuggestionRequest)) fail(((sfDetailP059)=>new SfProjectCopyText("/source_a9e74b04fabeefdfbddf04b3",`${sfDetailP059}关键词建议快照与固定请求不匹配`,{p0:sfDetailP059}))(sfCopyParameter(label)))
  }
  if (payload.historyEventRequest !== undefined) {
    payload.historyEventRequest = parseHistoryEventCreationRequestV1(payload.historyEventRequest)
    const history = parseHistoryEventCreationSnapshotV1(payload.baseSnapshot)
    if (JSON.stringify(history.request) !== JSON.stringify(payload.historyEventRequest)) fail(((sfDetailP060)=>new SfProjectCopyText("/source_60e542fd83a0a2d24a10d1ce",`${sfDetailP060}事件快照与固定请求不匹配`,{p0:sfDetailP060}))(sfCopyParameter(label)))
  }
  if (payload.historyTextRequest !== undefined) {
    payload.historyTextRequest = parseHistoryTextRequestV1(payload.historyTextRequest)
    const history = parseHistoryTextSnapshotV1(payload.baseSnapshot)
    if (JSON.stringify(history.request) !== JSON.stringify(payload.historyTextRequest)) fail(((sfDetailP061)=>new SfProjectCopyText("/source_f5f05669825f8d57e7de3d3d",`${sfDetailP061}历史快照与固定请求不匹配`,{p0:sfDetailP061}))(sfCopyParameter(label)))
  }
  if (payload.powerAuthoringRequest !== undefined) {
    payload.powerAuthoringRequest = parsePowerAuthoringRequestV1(payload.powerAuthoringRequest)
    const power = parsePowerAuthoringSnapshotV1(payload.baseSnapshot)
    if (JSON.stringify(power.request) !== JSON.stringify(payload.powerAuthoringRequest)) fail(((sfDetailP062)=>new SfProjectCopyText("/source_77b68e8df14844ef85cdcb08",`${sfDetailP062}力量快照与固定请求不匹配`,{p0:sfDetailP062}))(sfCopyParameter(label)))
  }
  if (payload.characterSupplementRequest !== undefined) {
    try {
      payload.characterSupplementRequest = parseCharacterSupplementTaskInputV1(payload.characterSupplementRequest)
    } catch (error) {
      fail(((sfDetailP063,sfDetailP114)=>new SfProjectCopyText("/source_ffbd20f330858f9e9baa00cf",`${sfDetailP063} characterSupplementRequest 无效：${sfDetailP114}`,{p0:sfDetailP063,p1:sfDetailP114}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  }
  if (payload.characterLifecycleRequest !== undefined) {
    try {
      payload.characterLifecycleRequest = parseCharacterLifecycleTaskInputV1(payload.characterLifecycleRequest)
    } catch (error) {
      fail(((sfDetailP064,sfDetailP115)=>new SfProjectCopyText("/source_fed9c78f1401a53829052c11",`${sfDetailP064} characterLifecycleRequest 无效：${sfDetailP115}`,{p0:sfDetailP064,p1:sfDetailP115}))(sfCopyParameter(label),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  }
  budgetEvidence(payload.teamBudgetEvidence, ((sfDetailP065)=>new SfProjectCopyText("/source_894ba1fa3af43ff82525db9d",`${sfDetailP065} payload teamBudgetEvidence`,{p0:sfDetailP065}))(sfCopyParameter(label)))
  return payload
}

function assertCandidateMatchesTaskSkill(
  task: MasterAgentTask,
  payload: MasterCandidatePayload,
  label: string | SfProjectCopyFragment,
): void {
  if (typeof payload.skillId !== 'string') fail(((sfDetailP066)=>new SfProjectCopyText("/source_68cdc27b1dbcc5b022296fe0",`${sfDetailP066} 缺少当前 skillId`,{p0:sfDetailP066}))(sfCopyParameter(label)))
  const taskSkill = resolveAgentSkillV1(task.agentId, task.skillId)
  const candidateSkill = getAgentSkillV1(payload.skillId, payload.agentId)
  if (candidateSkill.id !== taskSkill.id) fail(((sfDetailP067)=>new SfProjectCopyText("/source_bceb086ce2ba217a46dddb9a",`${sfDetailP067} 的 Skill 与计划不一致`,{p0:sfDetailP067}))(sfCopyParameter(label)))
  if (task.agentId === 'prose' && ['prose.write', 'prose.generate', 'prose.continue'].includes(taskSkill.id)) {
    const stored = isRecord(payload.baseSnapshot) ? payload.baseSnapshot.instructionLanguage : undefined
    if (JSON.stringify(stored) !== JSON.stringify(task.proseInstructionLanguage)) throw new ProseInstructionErrorV1('errorInvalid')
  }
  if (payload.executionBinding !== undefined) {
    assertAgentSkillExecutionBindingV1(payload.executionBinding, taskSkill, projectCopyParts([label, ' executionBinding']))
  }
  if (task.promptExecution !== undefined) {
    if (!payload.promptExecutionEvidence) fail(((sfDetailP068)=>new SfProjectCopyText("/source_2578d8a820dcb9ee23271a6f",`${sfDetailP068} 缺少冻结 Prompt 的实际运行证据`,{p0:sfDetailP068}))(sfCopyParameter(label)))
    assertPromptEvidenceMatchesOptionsV1(payload.promptExecutionEvidence, task.promptExecution)
  } else if (payload.promptExecutionEvidence !== undefined) {
    fail(((sfDetailP069)=>new SfProjectCopyText("/source_e76e070ada8882a74a3b11f7",`${sfDetailP069} 不得为历史或非治理任务伪造 Prompt 运行证据`,{p0:sfDetailP069}))(sfCopyParameter(label)))
  }
  if (
    taskSkill.executionMode === 'story-core'
    && (!payload.storyCoreField || !STORY_CORE_FIELDS.includes(payload.storyCoreField))
  ) fail(((sfDetailP070)=>new SfProjectCopyText("/source_4dd478371f799b6e0fa43dc3",`${sfDetailP070} 的故事核心字段与 Skill 不一致`,{p0:sfDetailP070}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'creative-rules'
    && (!payload.creativeRulesField || !CREATIVE_RULES_FIELDS.includes(payload.creativeRulesField))
  ) fail(((sfDetailP071)=>new SfProjectCopyText("/source_7e01c933af1b85dd9dad8ec0",`${sfDetailP071} 的创作规则字段与 Skill 不一致`,{p0:sfDetailP071}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'storyline-progress'
    && (
      payload.storylineProgressChapterId == null
      || payload.storylineProgressChapterId !== task.storylineProgressChapterId
    )
  ) fail(((sfDetailP072)=>new SfProjectCopyText("/source_7ff3d2f3e9f7e06e418acd15",`${sfDetailP072} 的故事线进度章节与 Skill 计划不一致`,{p0:sfDetailP072}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode !== 'storyline-progress'
    && payload.storylineProgressChapterId !== undefined
  ) fail(((sfDetailP073)=>new SfProjectCopyText("/source_698e205dbb7bc6d6f8f14afe",`${sfDetailP073} 不得携带故事线进度章节`,{p0:sfDetailP073}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'worldview-field'
    && (!payload.worldviewField || !WORLDVIEW_AGENT_FIELDS.includes(payload.worldviewField))
  ) fail(((sfDetailP074)=>new SfProjectCopyText("/source_ee7ee8b55f37454a2e380f78",`${sfDetailP074} 的世界基座字段与 Skill 不一致`,{p0:sfDetailP074}))(sfCopyParameter(label)))
  if (
    task.agentId === 'outline'
    && (taskSkill.executionMode === 'volumes' || taskSkill.executionMode === 'chapters')
    && payload.outlineMode !== taskSkill.executionMode
  ) fail(((sfDetailP075)=>new SfProjectCopyText("/source_56b76ddce7cddaab41dfcf41",`${sfDetailP075} 的大纲模式与 Skill 不一致`,{p0:sfDetailP075}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'story-arcs'
    && !['main', 'sub', 'mixed'].includes(payload.storyArcKind ?? '')
  ) fail(((sfDetailP076)=>new SfProjectCopyText("/source_4840aac78ad5c494c4f56303",`${sfDetailP076} 的故事线类型与 Skill 不一致`,{p0:sfDetailP076}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'story-arcs'
    && JSON.stringify(payload.storyArcMutationRequest ?? { operation: 'create' })
      !== JSON.stringify(task.storyArcMutationRequest ?? { operation: 'create' })
  ) fail(((sfDetailP077)=>new SfProjectCopyText("/source_668f24d68724f70a4a874589",`${sfDetailP077} 的故事线操作与 Skill 计划不一致`,{p0:sfDetailP077}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode !== 'story-arcs'
    && payload.storyArcMutationRequest !== undefined
  ) fail(((sfDetailP078)=>new SfProjectCopyText("/source_643a7d77606f84ce069af0d0",`${sfDetailP078} 不得携带故事线操作请求`,{p0:sfDetailP078}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'character-driven'
    && (
      payload.characterDrivenPlanId == null
      || payload.characterDrivenPlanId !== task.characterDrivenPlanId
    )
  ) fail(((sfDetailP079)=>new SfProjectCopyText("/source_8d3676340682d2822ae86ea7",`${sfDetailP079} 的角色驱动方案与 Skill 计划不一致`,{p0:sfDetailP079}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode !== 'character-driven'
    && payload.characterDrivenPlanId !== undefined
  ) fail(((sfDetailP080)=>new SfProjectCopyText("/source_b591ad0c2ace1270f72040a7",`${sfDetailP080} 不得携带角色驱动方案`,{p0:sfDetailP080}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'character-revision'
    && JSON.stringify(payload.characterRevisionRequest ?? null)
      !== JSON.stringify(task.characterRevisionRequest ?? null)
  ) fail(((sfDetailP081)=>new SfProjectCopyText("/source_c3e2edec2ff28af6a54fd4fd",`${sfDetailP081} 的角色变更请求与 Skill 计划不一致`,{p0:sfDetailP081}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode !== 'character-revision'
    && payload.characterRevisionRequest !== undefined
  ) fail(((sfDetailP082)=>new SfProjectCopyText("/source_ecf0ce6d391f79ef8a744feb",`${sfDetailP082} 不得携带角色变更请求`,{p0:sfDetailP082}))(sfCopyParameter(label)))
  if (taskSkill.executionMode === 'history-keyword-refine' ? JSON.stringify(payload.historyKeywordRefineRequest ?? null) !== JSON.stringify(task.historyKeywordRefineRequest ?? null) : payload.historyKeywordRefineRequest !== undefined) fail(((sfDetailP083)=>new SfProjectCopyText("/source_98f5ff6157020c43fb346459",`${sfDetailP083}关键词建议请求与 Skill 不匹配`,{p0:sfDetailP083}))(sfCopyParameter(label)))
  if (taskSkill.executionMode === 'history-keyword-content' ? JSON.stringify(payload.historyKeywordContentRequest ?? null) !== JSON.stringify(task.historyKeywordContentRequest ?? null) : payload.historyKeywordContentRequest !== undefined) fail(((sfDetailP084)=>new SfProjectCopyText("/source_98f5ff6157020c43fb346459",`${sfDetailP084}关键词建议请求与 Skill 不匹配`,{p0:sfDetailP084}))(sfCopyParameter(label)))
  if (taskSkill.executionMode === 'history-keyword-suggestions' ? JSON.stringify(payload.historyKeywordSuggestionRequest ?? null) !== JSON.stringify(task.historyKeywordSuggestionRequest ?? null) : payload.historyKeywordSuggestionRequest !== undefined) fail(((sfDetailP085)=>new SfProjectCopyText("/source_98f5ff6157020c43fb346459",`${sfDetailP085}关键词建议请求与 Skill 不匹配`,{p0:sfDetailP085}))(sfCopyParameter(label)))
  if (taskSkill.executionMode === 'history-events' ? JSON.stringify(payload.historyEventRequest ?? null) !== JSON.stringify(task.historyEventRequest ?? null) : payload.historyEventRequest !== undefined) fail(((sfDetailP086)=>new SfProjectCopyText("/source_24cde8e5dd80df269aa024df",`${sfDetailP086}事件请求与 Skill 不匹配`,{p0:sfDetailP086}))(sfCopyParameter(label)))
  if (taskSkill.executionMode === 'history-text' ? JSON.stringify(payload.historyTextRequest ?? null) !== JSON.stringify(task.historyTextRequest ?? null) : payload.historyTextRequest !== undefined) fail(((sfDetailP087)=>new SfProjectCopyText("/source_3bb59f54b811333ce0066854",`${sfDetailP087}历史请求与 Skill 不匹配`,{p0:sfDetailP087}))(sfCopyParameter(label)))
  if (taskSkill.executionMode === 'power-authoring' ? JSON.stringify(payload.powerAuthoringRequest ?? null) !== JSON.stringify(task.powerAuthoringRequest ?? null) : payload.powerAuthoringRequest !== undefined) fail(((sfDetailP088)=>new SfProjectCopyText("/source_6ab9fa32950a4a796c536088",`${sfDetailP088}力量请求与 Skill 不匹配`,{p0:sfDetailP088}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'supplement'
    && JSON.stringify(payload.characterSupplementRequest ?? null)
      !== JSON.stringify(task.characterSupplementRequest ?? null)
  ) fail(((sfDetailP089)=>new SfProjectCopyText("/source_b8f1349f4887143146d55d07",`${sfDetailP089} 的角色补全请求与 Skill 计划不一致`,{p0:sfDetailP089}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode !== 'supplement'
    && payload.characterSupplementRequest !== undefined
  ) fail(((sfDetailP090)=>new SfProjectCopyText("/source_cfd5c1e9a96c605218a6f3d5",`${sfDetailP090} 不得携带角色补全请求`,{p0:sfDetailP090}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode === 'lifecycle'
    && JSON.stringify(payload.characterLifecycleRequest ?? null)
      !== JSON.stringify(task.characterLifecycleRequest ?? null)
  ) fail(((sfDetailP091)=>new SfProjectCopyText("/source_58c2214b2acfaf380cb67545",`${sfDetailP091} 的角色状态请求与 Skill 计划不一致`,{p0:sfDetailP091}))(sfCopyParameter(label)))
  if (
    taskSkill.executionMode !== 'lifecycle'
    && payload.characterLifecycleRequest !== undefined
  ) fail(((sfDetailP092)=>new SfProjectCopyText("/source_b304c74cbcea27c766f9cbed",`${sfDetailP092} 不得携带角色状态请求`,{p0:sfDetailP092}))(sfCopyParameter(label)))
  if (
    task.agentId === 'prose'
    && (taskSkill.executionMode === 'generate' || taskSkill.executionMode === 'continue')
    && payload.proseOperation !== taskSkill.executionMode
  ) fail(((sfDetailP093)=>new SfProjectCopyText("/source_eaff911cd62f4254e2ebb9cd",`${sfDetailP093} 的正文操作与 Skill 不一致`,{p0:sfDetailP093}))(sfCopyParameter(label)))
  if (task.agentId === 'inspiration' && task.inspirationFragmentIds !== undefined) {
    const expected = [...new Set(task.inspirationFragmentIds)]
    const actual = payload.selectedFragmentIds ?? []
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      fail(new SfProjectCopyText('/source_f5f9965ed054ce489dd742ff', `${label} 的灵感碎片选择与计划不一致`, { p0: label }))
    }
  }
}

export function assertMasterAgentRunContractExecutionBindingsV1(
  contract: AgentRunSnapshotV1['contract'],
  plan: MasterAgentPlan,
): void {
  if (contract.executionBindings === undefined) {
    fail(new SfProjectCopyText("/source_87efe7e624c47c08053280c4",'主 Agent RunContract 缺少当前执行绑定'))
  }
  const expected = new Map<string, ReturnType<typeof resolveAgentSkillV1>>()
  for (const task of plan.tasks) {
    expected.set(taskStepId(task.id), resolveAgentSkillV1(task.agentId, task.skillId))
  }
  const semanticPolicy = contract.candidateSemanticReviewPolicy
  if (semanticPolicy) {
    const expectedTaskIds = semanticReviewTaskIdsForPlan(plan)
    if (
      semanticPolicy.verifierSetVersion !== MASTER_CANDIDATE_SEMANTIC_REVIEW_VERIFIER_SET_V1
      || semanticPolicy.taskIds.length !== expectedTaskIds.length
      || semanticPolicy.taskIds.some((taskId, index) => taskId !== expectedTaskIds[index])
    ) fail(new SfProjectCopyText("/source_8fee80a9e34eaa00dde5805d",'主 Agent RunContract 的候选语义终验策略与计划不一致'))
    for (const taskId of semanticPolicy.taskIds) {
      const task = plan.tasks.find(item => item.id === taskId)
      if (!task || (task.agentId !== 'world-origin' && task.agentId !== 'inspiration')) {
        fail(((sfDetailP094)=>new SfProjectCopyText("/source_ab219a312116412a51c30a65",`主 Agent RunContract 的语义终验任务 ${sfDetailP094} 无效`,{p0:sfDetailP094}))(sfCopyParameter(taskId)))
      }
      const skill = getAgentSkillV1(
        task.agentId === 'world-origin' ? 'world-origin.review' : 'inspiration.review',
        task.agentId,
      )
      for (const attempt of [1, 2]) expected.set(masterCandidateReviewStepIdV1(taskId, attempt), skill)
    }
  }
  if (contract.executionBindings.length !== expected.size) {
    fail(new SfProjectCopyText("/source_96b24704c95587f10f38bb34",'主 Agent RunContract executionBindings 数量与计划不一致'))
  }
  const byStep = new Map(contract.executionBindings.map(binding => [binding.stepId, binding]))
  for (const [stepId, skill] of expected) {
    const binding = byStep.get(stepId)
    if (!binding) fail(((sfDetailP095)=>new SfProjectCopyText("/source_95603d24b691637006ac9d69",`主 Agent RunContract 缺少 ${sfDetailP095} execution binding`,{p0:sfDetailP095}))(sfCopyParameter(stepId)))
    if (binding.version !== 1) fail(((sfDetailP096)=>new SfProjectCopyText("/source_73fee69d1dee990802b70723",`主 Agent RunContract ${sfDetailP096} 当前只接受 V1 Skill 执行绑定`,{p0:sfDetailP096}))(sfCopyParameter(stepId)))
    const { stepId: _stepId, instructionLocale, promptExecution, ...skillBinding } = binding
    const task = plan.tasks.find(item => taskStepId(item.id) === stepId)
    if (instructionLocale !== ((task ? masterTaskInstructionLocaleV1(task) : undefined))) {
      throw new Error('I18N_MASTER_FROZEN_LOCALE_BINDING_MISMATCH')
    }
    assertAgentSkillExecutionBindingV1(
      skillBinding,
      skill,
      new SfProjectCopyText('/source_e81410b091b9f253632e4478', `主 Agent RunContract ${stepId}`, { p0: stepId }),
    )
    if (task?.promptExecution) {
      const expectedPrompt = {
        version: 1 as const,
        moduleKey: task.promptExecution.moduleKey,
        templateId: task.promptExecution.template.id,
        templateName: task.promptExecution.template.name,
        templateScope: task.promptExecution.template.scope,
        templateUpdatedAt: task.promptExecution.template.updatedAt,
        templateHash: task.promptExecution.templateHash,
        parameterValuesHash: task.promptExecution.parameterValuesHash,
        overridesHash: task.promptExecution.overridesHash,
      }
      if (canonicalStringify(promptExecution) !== canonicalStringify(expectedPrompt)) {
        fail(((sfDetailP097)=>new SfProjectCopyText("/source_fb7d2270f340a35d82a582b4",`主 Agent RunContract ${sfDetailP097} 的 Prompt 绑定与冻结计划不一致`,{p0:sfDetailP097}))(sfCopyParameter(stepId)))
      }
    } else if (promptExecution !== undefined) {
      fail(((sfDetailP098)=>new SfProjectCopyText("/source_5f1afbd7d9ef1f384f30faf1",`主 Agent RunContract ${sfDetailP098} 不得携带 Prompt 绑定`,{p0:sfDetailP098}))(sfCopyParameter(stepId)))
    }
  }
}

function budgetAtLeast(next: AgentTeamBudgetEvidence, previous: AgentTeamBudgetEvidence): boolean {
  return next.profile === previous.profile
    && next.maxTokens === previous.maxTokens
    && next.maxCalls === previous.maxCalls
    && next.maxCanonRetries === previous.maxCanonRetries
    && next.usedTokens >= previous.usedTokens
    && next.calls >= previous.calls
    && next.canonRetries >= previous.canonRetries
}

async function readPersistedCandidates(input: {
  scope: AgentRunOwnerScopeV1
  snapshot: AgentRunSnapshotV1
  plan: MasterAgentPlan
  checkpointBudget: AgentTeamBudgetEvidence
}): Promise<{
  candidates: MasterAgentDurableCandidateV1[]
  outputs: Record<string, string>
  latestBudget: AgentTeamBudgetEvidence
}> {
  const conversationId = input.snapshot.run.conversationId
  if (conversationId == null) fail(new SfProjectCopyText("/source_36a61a12c8e79658df892669",'主 Agent durable run 缺少候选对话'))
  const allRows = await readAgentEvents(conversationId, input.scope)
  const rows = allRows.filter(event => event.kind === 'candidate' && event.id != null)
  const semanticArtifacts = allRows.flatMap(event => {
    if (
      event.kind !== 'task'
      || event.durableRunId !== input.snapshot.run.id
    ) return []
    let raw: unknown
    try {
      raw = JSON.parse(event.payload)
    } catch {
      fail(((sfDetailP099)=>new SfProjectCopyText("/source_0f2cde3bf63c3230e795f62d",`语义终验审计事件 ${sfDetailP099} payload JSON 已损坏`,{p0:sfDetailP099}))(sfCopyParameter(event.id)))
    }
    if (
      !isRecord(raw)
      || raw.version !== 1
      || raw.type !== 'master-candidate-semantic-review-evidence'
    ) return []
    try {
      return [parseMasterCandidateSemanticReviewArtifactV1(raw.artifact)]
    } catch (error) {
      fail(((sfDetailP0100,sfDetailP116)=>new SfProjectCopyText("/source_3d64726f5d1abefa5b7a7e72",`语义终验审计事件 ${sfDetailP0100} 无效：${sfDetailP116}`,{p0:sfDetailP0100,p1:sfDetailP116}))(sfCopyParameter(event.id),sfCopyParameter(error instanceof Error ? error.message : String(error))))
    }
  })
  const taskById = new Map(input.plan.tasks.map(task => [task.id, task]))
  const seen = new Set<string>()
  const candidates: MasterAgentDurableCandidateV1[] = []
  // Candidate evidence is ordered by conversation sequence. A later failure
  // checkpoint may legitimately be ahead of every candidate, so compare the
  // two monotonic streams only after validating each stream independently.
  let latestBudget: AgentTeamBudgetEvidence = {
    ...input.checkpointBudget,
    usedTokens: 0,
    calls: 0,
    canonRetries: 0,
  }
  for (const event of rows) {
    let raw: unknown
    try {
      raw = JSON.parse(event.payload)
    } catch {
      fail(((sfDetailP0101)=>new SfProjectCopyText("/source_e2823ca40e3dbdb6dd72433e",`候选事件 ${sfDetailP0101} payload JSON 已损坏`,{p0:sfDetailP0101}))(sfCopyParameter(event.id)))
    }
    if (!isRecord(raw)) continue
    const importedDurableCandidate = event.durableRunId === input.snapshot.run.id
      && raw.runId !== input.snapshot.run.id
    if (
      event.durableRunId != null
        ? event.durableRunId !== input.snapshot.run.id
        : raw.runId !== input.snapshot.run.id
    ) continue
    const eventLabel = new SfProjectCopyText('/source_653a397131631b8955b69720', `候选事件 ${event.id}`, { p0: String(event.id) })
    const payload = parseCandidatePayload(raw, eventLabel)
    const task = taskById.get(payload.taskId)
    if (!task || payload.agentId !== task.agentId) fail(((sfDetailP0102)=>new SfProjectCopyText("/source_a75e3496af15665188dbce85",`候选事件 ${sfDetailP0102} 不属于当前计划任务`,{p0:sfDetailP0102}))(sfCopyParameter(event.id)))
    if (
      !payload.workspaceScope
      || (!importedDurableCandidate && (
        payload.workspaceScope.projectId !== input.scope.projectId
        || payload.workspaceScope.worldId !== input.scope.worldId
        || payload.workspaceScope.workId !== input.scope.workId
      ))
    ) fail(((sfDetailP0103)=>new SfProjectCopyText("/source_7468e5e8c31eb6004defa4c4",`候选事件 ${sfDetailP0103} 的 AgentRunOwnerScopeV1 不一致`,{p0:sfDetailP0103}))(sfCopyParameter(event.id)))
    const allowedSources = new Set(input.snapshot.contract.permissions.contextSourceKeys)
    if (payload.contextSources.some(source => !allowedSources.has(source))) {
      fail(((sfDetailP0104)=>new SfProjectCopyText("/source_66d3aedac37f9b349425c1b5",`候选事件 ${sfDetailP0104} 使用了契约未授权的上下文源`,{p0:sfDetailP0104}))(sfCopyParameter(event.id)))
    }
    const expectedHash = await keepIntegrityReadAlive(computeCandidateHash(payload, event.content))
    if (expectedHash !== payload.candidateHash) fail(((sfDetailP0105)=>new SfProjectCopyText("/source_eac64dff47544c67d8f098ca",`候选事件 ${sfDetailP0105} candidateHash 校验失败`,{p0:sfDetailP0105}))(sfCopyParameter(event.id)))
    const semanticRequired = input.snapshot.contract.candidateSemanticReviewPolicy
      ?.taskIds.includes(payload.taskId) === true
    if (semanticRequired) {
      const authorRevisedWithoutReview = !payload.semanticReview
        && input.snapshot.projection.steps[taskStepId(payload.taskId)]?.verificationReceiptHash === undefined
        && input.snapshot.events.some(runEvent => (
          runEvent.generation === input.snapshot.projection.generation
          && runEvent.type === 'candidate.revised'
          && runEvent.payload.stepId === taskStepId(payload.taskId)
          && runEvent.payload.candidateHash === payload.candidateHash
        ))
      if (!authorRevisedWithoutReview && (
        !payload.semanticReview
          || !payload.generator
          || payload.semanticReview.verdict !== 'pass'
          || payload.semanticReview.runGeneration !== payload.runGeneration
          || !await keepIntegrityReadAlive(verifyMasterCandidateSemanticReviewArtifactV1({
            artifact: payload.semanticReview,
            candidateText: event.content,
            generator: payload.generator,
          }))
      )) fail(((sfDetailP0106)=>new SfProjectCopyText("/source_d6c7e56bd72296dcd02d8a1f",`候选事件 ${sfDetailP0106} 缺少 fresh 独立语义终验`,{p0:sfDetailP0106}))(sfCopyParameter(event.id)))
      if (payload.semanticReview) {
        const fresh = await keepIntegrityReadAlive(readFreshMasterCandidateStepReceiptV1({
          snapshot: input.snapshot,
          stepId: taskStepId(payload.taskId),
          candidateHash: payload.candidateHash!,
          outputHash: hashCanonicalValueInTransactionV1(event.content),
          semanticReview: payload.semanticReview,
          generator: payload.generator,
        }))
        if (!fresh) fail(((sfDetailP0107)=>new SfProjectCopyText("/source_f6fe17b8aaf18b4ce9255cc7",`候选事件 ${sfDetailP0107} 的独立语义终验 durable 证据无效或已过期`,{p0:sfDetailP0107}))(sfCopyParameter(event.id)))
      }
    }
    const evidence = budgetEvidence(payload.teamBudgetEvidence, ((sfDetailP0108)=>new SfProjectCopyText("/source_50eb75262c7d815c9b61b107",`候选事件 ${sfDetailP0108} teamBudgetEvidence`,{p0:sfDetailP0108}))(sfCopyParameter(event.id)))
    if (!budgetAtLeast(evidence, latestBudget)) fail(((sfDetailP0109)=>new SfProjectCopyText("/source_785f7f269b3fcc8d6f5ed22f",`候选事件 ${sfDetailP0109} 的团队预算证据倒退`,{p0:sfDetailP0109}))(sfCopyParameter(event.id)))
    latestBudget = evidence
    const step = input.snapshot.projection.steps[taskStepId(task.id)]
    // Replanning retains historical candidates for audit. Only the candidate
    // selected by the current generation projection is executable.
    if (!step || step.candidateHash !== payload.candidateHash) continue
    if (seen.has(payload.taskId)) fail(((sfDetailP0110)=>new SfProjectCopyText("/source_129c350698e5fcbf2cc1b548",`当前 durable run 存在重复活动候选任务 ${sfDetailP0110}`,{p0:sfDetailP0110}))(sfCopyParameter(payload.taskId)))
    assertCandidateMatchesTaskSkill(task, payload, eventLabel)
    if (
      !Array.isArray(payload.dependsOnTaskIds)
      || payload.dependsOnTaskIds.length !== task.dependsOn.length
      || payload.dependsOnTaskIds.some((dependency, index) => dependency !== task.dependsOn[index])
    ) fail(((sfDetailP0111)=>new SfProjectCopyText("/source_eebebb5fb7d9cbc77effd84c",`候选事件 ${sfDetailP0111} 的任务依赖与计划不一致`,{p0:sfDetailP0111}))(sfCopyParameter(event.id)))
    seen.add(payload.taskId)
    candidates.push({ event, payload, draft: event.content })
  }
  if (budgetAtLeast(input.checkpointBudget, latestBudget)) {
    latestBudget = input.checkpointBudget
  } else if (!budgetAtLeast(latestBudget, input.checkpointBudget)) {
    fail(new SfProjectCopyText("/source_bb418f2c2b7da61e99437023",'主 Agent 候选与检查点预算证据无法形成单调顺序'))
  }
  input.plan.tasks.forEach(task => {
    const step = input.snapshot.projection.steps[taskStepId(task.id)]
    if (step?.candidateHash && !seen.has(task.id)) {
      fail(((sfDetailP0112)=>new SfProjectCopyText("/source_6adcac699880dd22870d6089",`run ledger 中的任务 ${sfDetailP0112} 缺少对应候选事件`,{p0:sfDetailP0112}))(sfCopyParameter(task.id)))
    }
  })
  const candidateByTask = new Map(candidates.map(candidate => [candidate.payload.taskId, candidate]))
  for (const candidate of candidates) {
    const task = taskById.get(candidate.payload.taskId)!
    const bindings = candidate.payload.dependencyBindings!
    const candidateGeneration = candidate.payload.runGeneration!
    const candidateCarried = input.snapshot.events.some(event => (
      event.generation === input.snapshot.projection.generation
      && event.type === 'candidate.carried-forward'
      && event.payload.stepId === taskStepId(candidate.payload.taskId)
      && event.payload.candidateHash === candidate.payload.candidateHash
      && event.payload.sourceGeneration === candidateGeneration
    ))
    if (candidateGeneration !== input.snapshot.projection.generation && !candidateCarried) {
      fail(((sfDetailP0113)=>new SfProjectCopyText("/source_cb7da1d6984213b06f2b16ae",`候选事件 ${sfDetailP0113} 不属于当前 Run generation`,{p0:sfDetailP0113}))(sfCopyParameter(candidate.event.id)))
    }
    if (
      bindings.length !== task.dependsOn.length
      || bindings.some((binding, index) => binding.taskId !== task.dependsOn[index])
    ) fail(((sfDetailP0114)=>new SfProjectCopyText("/source_c2f37f8ffd41595a443a7955",`候选事件 ${sfDetailP0114} 的冻结依赖清单与计划不一致`,{p0:sfDetailP0114}))(sfCopyParameter(candidate.event.id)))
    const joinEvent = input.snapshot.events.find(event => (
      event.generation === candidateGeneration
      && event.type === 'candidate.persisted'
      && event.payload.stepId === taskStepId(task.id)
    ))
    if (bindings.length > 0 && !joinEvent) {
      fail(((sfDetailP0115)=>new SfProjectCopyText("/source_e65f68117f31ae840f6e3ca3",`候选事件 ${sfDetailP0115} 缺少生成时的 join 事件`,{p0:sfDetailP0115}))(sfCopyParameter(candidate.event.id)))
    }
    for (const binding of bindings) {
      const upstream = candidateByTask.get(binding.taskId)
      if (!upstream || (upstream.event.sequence ?? 0) >= (candidate.event.sequence ?? 0)) {
        fail(((sfDetailP0116,sfDetailP117)=>new SfProjectCopyText("/source_993c107e5554cdee816544b3",`候选事件 ${sfDetailP0116} 缺少先行依赖 ${sfDetailP117}`,{p0:sfDetailP0116,p1:sfDetailP117}))(sfCopyParameter(candidate.event.id),sfCopyParameter(binding.taskId)))
      }
      if (
        upstream.payload.runId !== candidate.payload.runId
      ) fail(((sfDetailP0117,sfDetailP118)=>new SfProjectCopyText("/source_21779770b074f58e629e94b4",`候选事件 ${sfDetailP0117} 的依赖 ${sfDetailP118} 跨 Run 或版本不匹配`,{p0:sfDetailP0117,p1:sfDetailP118}))(sfCopyParameter(candidate.event.id),sfCopyParameter(binding.taskId)))
      const upstreamStepId = taskStepId(binding.taskId)
      const upstreamGeneration = upstream.payload.runGeneration!
      const upstreamCarried = input.snapshot.events.some(event => (
        event.generation === binding.generation
        && event.type === 'candidate.carried-forward'
        && event.payload.stepId === upstreamStepId
        && event.payload.candidateHash === binding.candidateHash
        && event.payload.sourceGeneration === upstreamGeneration
      ))
      if (upstreamGeneration !== binding.generation && !upstreamCarried) {
        fail(((sfDetailP0118,sfDetailP119)=>new SfProjectCopyText("/source_60a8334e0a7a4f6167644a3a",`候选事件 ${sfDetailP0118} 的依赖 ${sfDetailP119} 跨代或版本不匹配`,{p0:sfDetailP0118,p1:sfDetailP119}))(sfCopyParameter(candidate.event.id),sfCopyParameter(binding.taskId)))
      }
      const historicalVersionExists = input.snapshot.events.some(event => (
        event.generation === binding.generation
        && (
          (event.type === 'candidate.persisted'
            && event.payload.stepId === upstreamStepId
            && event.payload.candidateHash === binding.candidateHash)
          || (event.type === 'candidate.revised'
            && event.payload.stepId === upstreamStepId
            && event.payload.candidateHash === binding.candidateHash)
          || (event.type === 'candidate.carried-forward'
            && event.payload.stepId === upstreamStepId
            && event.payload.candidateHash === binding.candidateHash)
        )
      ))
      if (!historicalVersionExists) {
        fail(((sfDetailP0119,sfDetailP120)=>new SfProjectCopyText("/source_396a98f4a383a08c454a2642",`候选事件 ${sfDetailP0119} 的依赖 ${sfDetailP120} 从未存在于当前 Run generation`,{p0:sfDetailP0119,p1:sfDetailP120}))(sfCopyParameter(candidate.event.id),sfCopyParameter(binding.taskId)))
      }
      if (
        input.snapshot.contract.dependencyReceiptPolicy?.requiredForJoin
        && !binding.verificationReceiptHash
      ) fail(((sfDetailP0120,sfDetailP121)=>new SfProjectCopyText("/source_a68473275554c9d5d9437fbb",`候选事件 ${sfDetailP0120} 的依赖 ${sfDetailP121} 缺少步骤回执绑定`,{p0:sfDetailP0120,p1:sfDetailP121}))(sfCopyParameter(candidate.event.id),sfCopyParameter(binding.taskId)))
      if (
        binding.verificationReceiptHash
        && !await verifyHistoricalMasterCandidateStepReceiptV1({
          snapshot: input.snapshot,
          stepId: upstreamStepId,
          candidateHash: binding.candidateHash ?? upstream.payload.candidateHash!,
          outputHash: binding.outputHash,
          receiptHash: binding.verificationReceiptHash,
          generation: binding.generation!,
          beforeSequence: joinEvent!.sequence,
          semanticReview: upstream.payload.semanticReview ?? semanticArtifacts.find(artifact => (
            artifact.taskId === binding.taskId
            && artifact.runGeneration === binding.generation
            && artifact.candidateTextHash === binding.outputHash
          )),
          generator: upstream.payload.generator,
        })
      ) fail(((sfDetailP0121,sfDetailP122)=>new SfProjectCopyText("/source_fc4b290147e5f5074f3bb166",`候选事件 ${sfDetailP0121} 的依赖 ${sfDetailP122} 步骤回执无效或在 join 前已过期`,{p0:sfDetailP0121,p1:sfDetailP122}))(sfCopyParameter(candidate.event.id),sfCopyParameter(binding.taskId)))
    }
  }
  candidates.sort((left, right) => (left.event.sequence ?? 0) - (right.event.sequence ?? 0))
  const outputs: Record<string, string> = {}
  candidates.forEach(candidate => { outputs[candidate.payload.taskId] = candidate.draft })
  return { candidates, outputs, latestBudget }
}

async function notify(
  callback: RunDurableMasterAgentInputV1['onDurableBoundary'],
  type: AgentRunEventTypeV1,
  snapshot: AgentRunSnapshotV1,
): Promise<void> {
  await callback?.({ type, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence })
}

function failureResource(error: unknown): 'model-calls' | 'input-tokens' | null {
  return error instanceof AgentTeamBudgetExceededError ? 'input-tokens' : null
}

async function assertConversationScope(input: RunDurableMasterAgentInputV1): Promise<void> {
  if (input.conversationId == null) return
  const conversation = await db.agentConversations.get(input.conversationId)
  if (!conversation || !(isWorkAgentRunScopeV1(input.scope) ? await assertRecordInScope(input.scope, 'agentConversations', conversation, { owner: 'work' }) : await assertRecordInScope(input.scope, 'agentConversations', conversation, { owner: 'world' }))) {
    fail(new SfProjectCopyText("/source_bcf293ccc8dcd1f72e2d3e6b",'主 Agent durable run 的对话不存在或越界'))
  }
  if ((conversation.worldGroupId ?? null) !== input.worldGroupId) fail(new SfProjectCopyText("/source_d9048e4958119df37827ae70",'主 Agent durable run 对话世界组不一致'))
}

const MASTER_SOURCE_REAUTHORIZATION_MESSAGE = new SfProjectCopyText(
  '/source_1f22f03f89bdf9e06590d84a', '创作来源已变化，原执行等待作者核对来源并重新授权。',
)

function masterRunAwaitsSourceAuthorizationV1(snapshot: AgentRunSnapshotV1): boolean {
  if (snapshot.contract.failurePolicy.onStaleInput !== 'pause-for-author') return false
  return snapshot.events.some(event => {
    if (event.generation !== snapshot.projection.generation) return false
    if (event.type === 'run.paused') return event.payload.reason === 'stale_input'
    if (event.type !== 'step.failed' || event.payload.category !== 'stale-input') return false
    const step = snapshot.projection.steps[event.payload.stepId]
    return step?.status === 'failed' && step.attempt === event.payload.attempt
  })
}

export async function runDurableMasterAgentPlanV1(
  input: RunDurableMasterAgentInputV1,
  dependencies: MasterAgentDurableDependenciesV1 = {},
): Promise<DurableMasterAgentResultV1> {
  const selectedLocale = getLang()
  if (input.plan?.phase === 'proposal') throw new SfProjectCopyError("/source_f60432eecdc560bd1fd555fd", '创作计划尚未获得作者确认。')
  const now = input.now ?? Date.now
  const execute = dependencies.execute ?? executeMasterAgentPlan
  if (dependencies.disableAutomaticReplanForTest && import.meta.env.MODE !== 'test') {
    fail(new SfProjectCopyText("/source_48a79e67963799300952c25a",'disableAutomaticReplanForTest 仅允许隔离测试环境'))
  }
  const automaticReplanEnabled = !dependencies.disableAutomaticReplanForTest && !input.authority && !input.storyCoreModelAuthority &&
    !input.storyArcModelAuthority && !input.characterLifecycleModelAuthority
  let snapshot: AgentRunSnapshotV1
  let plan: MasterAgentPlan
  let budget: AgentTeamBudgetTracker
  const resumed = input.runId != null

  if (input.runId == null) {
    if (!input.plan) fail(new SfProjectCopyText("/source_6aea51bb76b671ae194b38f4",'新建主 Agent durable run 必须提供计划'))
    if (input.conversationId == null) fail(new SfProjectCopyText("/source_eb961743e7cb6274a4066952",'新建主 Agent durable run 必须绑定候选对话'))
    plan = parseMasterAgentPlanV1(input.plan)
    for (const task of plan.tasks) if (task.proseInstructionLanguage !== undefined) await assertCurrentProseInstructionLanguageV1(task.proseInstructionLanguage)
    for (const task of plan.tasks) if (task.storyArcMutationRequest?.instructionLanguage) await assertCurrentStoryArcInstructionLanguageV1(task.storyArcMutationRequest.instructionLanguage)
    if (input.storyCoreModelAuthority && (plan.tasks.length !== 1 || plan.tasks[0].skillId !== 'world-origin.story-core')) {
      fail(new SfProjectCopyText('/source_b7107e40cbb3871580e7944a', '受作者授权的故事核心运行必须固定为单字段任务。'))
    }
    if (input.storyArcModelAuthority && (plan.tasks.length !== 1 || plan.tasks[0].skillId !== 'outline.story-arcs')) {
      fail(new SfProjectCopyText('/source_eca1b72c840db28defcb6df7', '受作者授权的故事线运行必须固定为单个故事线任务。'))
    }
    if (input.characterLifecycleModelAuthority && (plan.tasks.length !== 1 || plan.tasks[0].skillId !== 'character.lifecycle')) {
      throw new SfProjectCopyError('/source_af6dd4fe6ffeb43ea09a0469', '授权的角色状态模型只可用于此角色状态任务。')
    }
    if (plan.tasks.some(task => resolveAgentSkillV1(task.agentId, task.skillId).executionMode === 'story-core' && !task.promptExecution) && !usePromptStore.getState().loaded) await usePromptStore.getState().init()
    // Freeze defaults for newly started story-core tasks before creating the run.
    // Recovery keeps the historical plan and its original prompt evidence.
    plan = { ...plan, tasks: await Promise.all(plan.tasks.map(async task =>
      resolveAgentSkillV1(task.agentId, task.skillId).executionMode === 'story-core' && !task.promptExecution
        ? { ...task, promptExecution: await freezePromptExecutionOptionsV1({
          request: { version: 1, moduleKey: 'story.generate' },
          template: usePromptStore.getState().getActive('story.generate', selectedLocale),
          instructionLocale: selectedLocale,
        }) }
        : task)) }
    // The supplied tracker already accounts for planning; preserve its identity
    // and usage. Frozen recovery below retains the historical profile as-is.
    budget = input.budget ?? new AgentTeamBudgetTracker('service-capacity')
    const evidence = budget.snapshot()
    const contract = buildMasterAgentRunContractV1({
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      plan,
      budgetEvidence: evidence,
      includeCandidateSemanticReviewPolicy: input.candidateSemanticReview === 'required',
    })
    await assertConversationScope(input)
    await input.authority?.assertMayDispatch()
    snapshot = await createAgentRunV1({
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      conversationId: input.conversationId,
      contract,
      now: now(),
    })
    for (const task of plan.tasks) {
      snapshot = await appendAgentRunEventV1({
        scope: input.scope,
        runId: snapshot.run.id,
        type: 'step.scheduled',
        payload: { stepId: taskStepId(task.id) },
        expectedLastSequence: snapshot.projection.lastSequence,
        now: now(),
      })
      await notify(input.onDurableBoundary, 'step.scheduled', snapshot)
    }
    const checkpointPayload: MasterAgentPlanCheckpointV1 = {
      version: 1,
      kind: MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1,
      ...(plan.tasks.some(task => ['world-origin.power-authoring', 'world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine'].includes(task.skillId)) ? { portable: false as const } : {}),
      plan,
      planHash: await hashMasterAgentPlanV1(plan),
      budgetEvidence: evidence,
    }
    const saved = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      resumePayload: checkpointPayload,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
    snapshot = saved.snapshot
    await notify(input.onDurableBoundary, 'checkpoint.created', snapshot)
    await input.authority?.onRunPrepared?.(snapshot.run.id)
  } else {
    snapshot = await readAgentRunV1(input.scope, input.runId)
    const latest = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
    if (!latest) fail(new SfProjectCopyText("/source_ec45d89730e72b1a9d3e069b",'主 Agent durable run 缺少计划检查点'))
    const checkpointPayload = parsePlanCheckpoint(latest.resumePayload)
    const expectedPlanHash = await hashMasterAgentPlanV1(checkpointPayload.plan)
    if (expectedPlanHash !== checkpointPayload.planHash) fail(new SfProjectCopyText("/source_b15506296e27f6441aef456d",'主 Agent 计划检查点 planHash 校验失败'))
    if (input.plan && await hashMasterAgentPlanV1(input.plan) !== checkpointPayload.planHash) {
      fail(new SfProjectCopyText("/source_fa9d67f499344ad8c4417383",'恢复提供的主 Agent 计划与持久化计划不一致'))
    }
    plan = checkpointPayload.plan
    const contract = await acceptAgentRunContractV1(buildMasterAgentRunContractV1({
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      plan,
      budgetEvidence: checkpointPayload.budgetEvidence,
      includeDependencyReceiptPolicy: snapshot.contract.dependencyReceiptPolicy !== undefined,
      includeCandidateSemanticReviewPolicy: snapshot.contract.candidateSemanticReviewPolicy !== undefined,
    }))
    if (snapshot.run.contractHash !== contract.contractHash) fail(new SfProjectCopyText("/source_cdd7f99712f295062b489a7c",'主 Agent durable run 契约已变化'))
    budget = new AgentTeamBudgetTracker(checkpointPayload.budgetEvidence.profile, checkpointPayload.budgetEvidence)
  }

  assertMasterAgentRunContractExecutionBindingsV1(snapshot.contract, plan)

  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, snapshot.run.id)
  if (!checkpoint) fail(new SfProjectCopyText("/source_040daa596bdd93c7006b42e6",'主 Agent durable run 缺少可验证检查点'))
  const checkpointPayload = parsePlanCheckpoint(checkpoint.resumePayload)
  const restored = await readPersistedCandidates({
    scope: input.scope,
    snapshot,
    plan,
    checkpointBudget: checkpointPayload.budgetEvidence,
  })
  if (restored.latestBudget.profile !== budget.policy.profile) {
    fail(new SfProjectCopyText("/source_04b4f2932a60f42d4404a881",'恢复的团队预算证据与当前策略不一致'))
  }
  if (resumed) {
    budget = new AgentTeamBudgetTracker(restored.latestBudget.profile, restored.latestBudget)
  } else if (canonicalStringify(budget.snapshot()) !== canonicalStringify(restored.latestBudget)) {
    fail(new SfProjectCopyText("/source_769f2134e5e4c857a935a39c",'新运行团队用量与已冻结证据不一致'))
  }
  if (resumed && ['paused', 'running', 'recovering'].includes(snapshot.projection.state)
    && masterRunAwaitsSourceAuthorizationV1(snapshot)) {
    // A checkpoint proves what was already paid and saved. It does not
    // authorize a new request against a different source revision.
    fail(MASTER_SOURCE_REAUTHORIZATION_MESSAGE)
  }
  if (resumed) {
    for (const task of plan.tasks) {
      const status = snapshot.projection.steps[taskStepId(task.id)]?.status
      if (status !== 'succeeded' && status !== 'awaiting_confirmation' && task.proseInstructionLanguage !== undefined) await assertCurrentProseInstructionLanguageV1(task.proseInstructionLanguage)
      if (status !== 'succeeded' && status !== 'awaiting_confirmation' && task.storyArcMutationRequest?.instructionLanguage) {
        await assertCurrentStoryArcInstructionLanguageV1(task.storyArcMutationRequest.instructionLanguage)
      }
    }
  }
  if (resumed && snapshot.projection.state === 'paused') {
    const recovery = await beginAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
    snapshot = await completeAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      checkpointHash: recovery.checkpointHash,
      expectedLastSequence: recovery.snapshot.projection.lastSequence,
      now: now(),
    })
    await notify(input.onDurableBoundary, 'recovery.completed', snapshot)
  } else if (resumed && snapshot.projection.state === 'running') {
    snapshot = await appendAgentRunEventV1({
      scope: input.scope,
      runId: snapshot.run.id,
      type: 'run.paused',
      payload: { reason: 'host_interrupted', recoverable: true },
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
    await notify(input.onDurableBoundary, 'run.paused', snapshot)
    const recovery = await beginAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
    snapshot = await completeAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      checkpointHash: recovery.checkpointHash,
      expectedLastSequence: recovery.snapshot.projection.lastSequence,
      now: now(),
    })
    await notify(input.onDurableBoundary, 'recovery.completed', snapshot)
  } else if (resumed && snapshot.projection.state === 'recovering') {
    const recovery = await beginAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
    snapshot = await completeAgentRunRecoveryV1({
      scope: input.scope,
      runId: snapshot.run.id,
      checkpointHash: recovery.checkpointHash,
      expectedLastSequence: recovery.snapshot.projection.lastSequence,
      now: now(),
    })
    await notify(input.onDurableBoundary, 'recovery.completed', snapshot)
  } else if (snapshot.projection.state !== 'running') {
    fail(((sfDetailP0122)=>new SfProjectCopyText("/source_98a802b96f4f503000dd4aad",`主 Agent durable run 当前状态 ${sfDetailP0122} 不能继续执行`,{p0:sfDetailP0122}))(sfCopyParameter(snapshot.projection.state)))
  }

  if (restored.candidates.length === plan.tasks.length) {
    snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
    return {
      runId: snapshot.run.id,
      resumed,
      plan,
      candidates: restored.candidates,
      budgetEvidence: restored.latestBudget,
      projection: snapshot.projection,
    }
  }

  const liveCandidates = new Map<string, MasterAgentDurableCandidateV1>()
  const activeTasks = new Map<string, MasterAgentTask>()
  const gatewayAttempts = new Map<string, {
    preflight: ContextGatewayPreflightEvidenceV1
    baseManifest: ContextManifestV2
  }>()
  let gatewayPreflightQueue: Promise<void> = Promise.resolve()
  const modelCalls = new Map<string, {
    callIndex: number
    request: Awaited<ReturnType<typeof recordCreationModelRequestV1>>['request']
    completed: boolean
    lastReturnedHash: string | null
  }>()
  let modelEvidenceFailure: { error: unknown } | null = null
  const queueModelEvidence = async (action: () => Promise<void>) => {
    const queued = gatewayPreflightQueue.then(action)
    gatewayPreflightQueue = queued.catch(() => undefined)
    try { await queued } catch (error) { modelEvidenceFailure ??= { error }; throw error }
  }
  let previousBudget = restored.latestBudget
  const recordGatewayPrepared = async (
    task: MasterAgentTask,
    prepared: Parameters<NonNullable<MasterAgentExecutionTrace['contextGatewayPrepared']>>[1],
  ): Promise<void> => {
    const writeTarget = requiredContextGatewayWriteTargetForTaskV1(task)
    if (!writeTarget) fail(((sfDetailP0123)=>new SfProjectCopyText("/source_9d9355b5ad511dd476bdcdd6",`主 Agent 任务 ${sfDetailP0123} 未获 required Gateway canary 权限`,{p0:sfDetailP0123}))(sfCopyParameter(task.id)))
    if (!activeTasks.has(task.id)) fail(((sfDetailP0124)=>new SfProjectCopyText("/source_3a066a8b321a8340498cf489",`主 Agent Gateway preflight 收到未启动任务 ${sfDetailP0124}`,{p0:sfDetailP0124}))(sfCopyParameter(task.id)))
    const stepId = taskStepId(task.id)
    const step = snapshot.projection.steps[stepId]
    if (!step || step.status !== 'running') fail(((sfDetailP0125)=>new SfProjectCopyText("/source_eff7e0ad7609fee44e1d5b59",`主 Agent Gateway preflight 步骤 ${sfDetailP0125} 未运行`,{p0:sfDetailP0125}))(sfCopyParameter(stepId)))
    if (gatewayAttempts.has(task.id)) fail(((sfDetailP0126)=>new SfProjectCopyText("/source_d55493131623b0624e651967",`主 Agent Gateway preflight ${sfDetailP0126} 不得重复记录`,{p0:sfDetailP0126}))(sfCopyParameter(task.id)))
    const skill = resolveAgentSkillV1(task.agentId, task.skillId)
    const v1 = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id,
      stepId,
      attempt: step.attempt,
      projectId: input.scope.projectId,
      worldGroupId: input.worldGroupId,
      declaredSourceKeys: skill.contextGateway!.providerSourceKeys,
      assembled: prepared.assembled,
      readerVersion: 'context-gateway-execution-v1',
    })
    const baseManifest = await createContextManifestV2FromV1({ manifest: v1, scope: input.scope })
    const recorded = await recordContextGatewayPreflightEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId,
      attempt: step.attempt,
      contextPacket: prepared.execution.contextPacket,
      selector: prepared.execution.selector,
      renderedRequest: prepared.renderedRequest,
      sourceSnapshots: prepared.execution.sourceSnapshots,
      toolTranscript: prepared.execution.toolTranscript,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
    snapshot = recorded.snapshot
    snapshot = await appendAgentRunEventV1({
      scope: input.scope,
      runId: snapshot.run.id,
      type: 'model.requested',
      payload: {
        stepId,
        attempt: step.attempt,
        bindingHash: await hashCanonicalValue({
          plan,
          task,
          runId: snapshot.run.id,
          contractHash: snapshot.run.contractHash,
          writeTarget,
          preflightHash: recorded.evidence.preflightHash,
        }),
      },
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
    gatewayAttempts.set(task.id, { preflight: recorded.evidence, baseManifest })
    await notify(input.onDurableBoundary, 'model.requested', snapshot)
  }
  const trace: MasterAgentExecutionTrace = {
    assertMayDispatch: input.authority?.assertMayDispatch,
    async taskStarted(task) {
      await input.authority?.assertMayDispatch()
      const stepId = taskStepId(task.id)
      let step = snapshot.projection.steps[stepId]
      if (!step) fail(((sfDetailP0127)=>new SfProjectCopyText("/source_b00be3ef94edb9481f80ffbc",`主 Agent durable run 缺少步骤 ${sfDetailP0127}`,{p0:sfDetailP0127}))(sfCopyParameter(stepId)))
      if (plan.workflow.workflowId === 'staged-author-confirmed') {
        const unconfirmedDependencies = task.dependsOn.filter(taskId => (
          snapshot.projection.steps[taskStepId(taskId)]?.status !== 'succeeded'
        ))
        if (unconfirmedDependencies.length) {
          fail(
            ((sfDetailP0128,sfDetailP123)=>new SfProjectCopyText("/source_7f6088589281e387ecfc4431",`主 Agent 分阶段任务 ${sfDetailP0128} 的上游 ${sfDetailP123} 尚未完成作者采纳，已阻止下游模型调用`,{p0:sfDetailP0128,p1:sfDetailP123}))(sfCopyParameter(task.id),sfCopyParameter(unconfirmedDependencies.join('、'))),
          )
        }
      }
      activeTasks.set(task.id, task)
      if (step.status === 'awaiting_confirmation' || step.status === 'succeeded') {
        fail(((sfDetailP0129)=>new SfProjectCopyText("/source_89e1759075b2a21d268b3ee8",`主 Agent durable run 步骤 ${sfDetailP0129} 已有候选或已完成，不得重复调用`,{p0:sfDetailP0129}))(sfCopyParameter(stepId)))
      }
      const lastFailure = [...snapshot.events].reverse().find(event => (
        event.generation === snapshot.projection.generation
        && event.type === 'step.failed'
        && event.payload.stepId === stepId
        && event.payload.attempt === step.attempt
      ))
      if (
        step.status === 'failed'
        && lastFailure?.type === 'step.failed'
        && lastFailure.payload.action
        && lastFailure.payload.action !== 'retry'
      ) {
        fail(((sfDetailP0130,sfDetailP124)=>new SfProjectCopyText("/source_d4c5f783844ad863fb2bd825",`主 Agent durable run 步骤 ${sfDetailP0130} 的失败策略要求${
          sfDetailP124
        }，不得原样重试`,{p0:sfDetailP0130,p1:sfDetailP124}))(sfCopyParameter(stepId),lastFailure.payload.action === 'replan'
          ? new SfProjectCopyText('/source_a06620a5c69f92f923cdae40', '有限重规划')
          : new SfProjectCopyText('/source_8791ef62dabdd296dc24b591', '作者处理')))
      }
      if (step.status === 'running') {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'step.failed',
          payload: { stepId, attempt: step.attempt, code: 'host_interrupted', retryable: true },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        await notify(input.onDurableBoundary, 'step.failed', snapshot)
        step = snapshot.projection.steps[stepId]
      }
      const attempt = step.status === 'scheduled' ? 1 : step.attempt + 1
      if (attempt > snapshot.contract.budget.maxAttemptsPerStep) {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'budget.exhausted',
          payload: { resource: 'attempts' },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        await notify(input.onDurableBoundary, 'budget.exhausted', snapshot)
        fail(((sfDetailP0131)=>new SfProjectCopyText("/source_8eb159d74b4024649523f08d",`主 Agent durable run 步骤 ${sfDetailP0131} 的恢复次数已耗尽`,{p0:sfDetailP0131}))(sfCopyParameter(stepId)))
      }
      snapshot = await appendAgentRunEventV1({
        scope: input.scope,
        runId: snapshot.run.id,
        type: 'step.started',
        payload: { stepId, attempt },
        expectedLastSequence: snapshot.projection.lastSequence,
        now: now(),
      })
      await notify(input.onDurableBoundary, 'step.started', snapshot)
      if (snapshot.contract.dependencyReceiptPolicy?.requiredForJoin) {
        for (const dependencyTaskId of task.dependsOn) {
          const upstream = liveCandidates.get(dependencyTaskId)
            ?? restored.candidates.find(item => item.payload.taskId === dependencyTaskId)
          if (!upstream?.payload.candidateHash) {
            fail(((sfDetailP0132)=>new SfProjectCopyText("/source_b0d56ba11ec95c2ffeb19786",`主 Agent durable run 缺少依赖候选 ${sfDetailP0132}`,{p0:sfDetailP0132}))(sfCopyParameter(dependencyTaskId)))
          }
          const receipt = await readFreshMasterCandidateStepReceiptV1({
            snapshot,
            stepId: taskStepId(dependencyTaskId),
            candidateHash: upstream.payload.candidateHash,
            outputHash: await hashCanonicalValue(upstream.draft),
            semanticReview: upstream.payload.semanticReview,
            generator: upstream.payload.generator,
          })
          if (!receipt) {
            fail(((sfDetailP0133,sfDetailP125)=>new SfProjectCopyText("/source_632a13d5bb19dcc2dc986573",`主 Agent 任务 ${sfDetailP0133} 的上游 ${sfDetailP125} 缺少 fresh 步骤回执`,{p0:sfDetailP0133,p1:sfDetailP125}))(sfCopyParameter(task.id),sfCopyParameter(dependencyTaskId)))
          }
        }
      }
      if (!requiredContextGatewayWriteTargetForTaskV1(task)) {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'model.requested',
          payload: {
            stepId,
            attempt,
            bindingHash: await hashCanonicalValue({
              plan,
              task,
              runId: snapshot.run.id,
              contractHash: snapshot.run.contractHash,
            }),
          },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        await notify(input.onDurableBoundary, 'model.requested', snapshot)
      }
    },
    async contextGatewayPrepared(task, prepared) {
      const queued = gatewayPreflightQueue.then(() => recordGatewayPrepared(task, prepared))
      gatewayPreflightQueue = queued.catch(() => undefined)
      await queued
    },
    async modelCallRequested(task, call) {
      await input.authority?.assertMayDispatch()
      await queueModelEvidence(async () => {
        if (modelEvidenceFailure) throw modelEvidenceFailure.error
        const gateway = gatewayAttempts.get(task.id)
        const stepId = taskStepId(task.id)
        const step = snapshot.projection.steps[stepId]
        const previous = modelCalls.get(task.id)
        if (!activeTasks.has(task.id) || step?.status !== 'running'
          || call.callIndex !== (previous?.callIndex ?? 0) + 1
          || previous?.completed === false) fail(((sfDetailP0134)=>new SfProjectCopyText("/source_dac3db12febe0a2e675736e2",`主 Agent 模型调用 ${sfDetailP0134} 缺少原任务/attempt 或前次响应边界`,{p0:sfDetailP0134}))(sfCopyParameter(task.id)))
        let contextManifestHash = gateway?.baseManifest.manifestHash
        if (!contextManifestHash) {
          const skill = resolveAgentSkillV1(task.agentId, task.skillId)
          const readsRegisteredContext = ['character-driven', 'character-revision', 'creative-rules', 'storyline-progress'].includes(skill.executionMode)
            || skill.id === 'inspiration.prepare' || skill.id === 'inspiration.reverse'
          if (!readsRegisteredContext || !call.registeredContextEvidence || requiredContextGatewayWriteTargetForTaskV1(task)) {
            fail(((p0) => new SfProjectCopyText('/source_2ead7ed2f7881e68f87e16f3', `主 Agent 模型调用 ${p0} 缺少登记的上下文证据`, { p0 }))(task.id))
          }
          validateAgentSkillContextEvidenceV1(skill, call.registeredContextEvidence)
          const manifest = registeredMasterContextManifest(snapshot.run.id, stepId, step.attempt, call.registeredContextEvidence)
          contextManifestHash = await hashCanonicalValue(manifest)
          if (!previous) {
            const recorded = await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id, stepId,
              attempt: step.attempt, artifactKind: 'tool-result', content: JSON.stringify({ kind: 'master-registered-context-v1', contextManifestHash, manifest }),
              expectedLastSequence: snapshot.projection.lastSequence, now: now() })
            snapshot = recorded.snapshot
          }
        }
        const saved = await recordCreationModelRequestV1({
          scope: input.scope, snapshot, stepId, attempt: step.attempt,
          contextManifestHash, messages: call.messages,
        })
        snapshot = saved.snapshot
        modelCalls.set(task.id, { callIndex: call.callIndex, request: saved.request, completed: false,
          lastReturnedHash: previous?.lastReturnedHash ?? null })
      })
    },
    async modelCallReturned(task, call) {
      await queueModelEvidence(async () => {
        if (modelEvidenceFailure) snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
        const current = modelCalls.get(task.id)
        if (!current || current.callIndex !== call.callIndex || current.completed) fail(((sfDetailP0135)=>new SfProjectCopyText("/source_0fc3124c6c71c0b1d1a6385b",`主 Agent 响应 ${sfDetailP0135} 与实际请求不一致`,{p0:sfDetailP0135}))(sfCopyParameter(task.id)))
        snapshot = await recordCreationModelResponseV1({ snapshot, request: current.request, raw: call.raw, result: call.result })
        const rawEvent = snapshot.events[snapshot.events.length - 1]
        if (rawEvent?.type !== 'evidence.artifact.recorded' || rawEvent.payload.artifactKind !== 'raw-response') {
          fail(((sfDetailP0136)=>new SfProjectCopyText("/source_279ba31749d6616e5b25cc5a",`主 Agent 响应 ${sfDetailP0136} 未形成原始响应工件`,{p0:sfDetailP0136}))(sfCopyParameter(task.id)))
        }
        const outputHash = await hashCanonicalValue(call.raw)
        const saved = await recordAgentRunArtifactV1({
          scope: input.scope, runId: snapshot.run.id, stepId: current.request.stepId,
          attempt: current.request.attempt, artifactKind: 'tool-result',
          content: JSON.stringify({
            version: 'master-model-call-v1', taskId: task.id, callIndex: call.callIndex,
            purpose: call.callIndex === 1 ? 'generate' : 'repair', outcome: 'returned',
            requestArtifactHash: current.request.artifactHash,
            rawResponseArtifactHash: rawEvent.payload.contentHash,
            outputHash,
          }), expectedLastSequence: snapshot.projection.lastSequence, now: now(),
        })
        snapshot = saved.snapshot
        current.lastReturnedHash = outputHash
        current.completed = true
      })
    },
    async modelCallUnavailable(task, call) {
      await queueModelEvidence(async () => {
        if (modelEvidenceFailure) snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
        const current = modelCalls.get(task.id)
        if (!current || current.callIndex !== call.callIndex || current.completed) fail(((sfDetailP0137)=>new SfProjectCopyText("/source_c1bdc79811d70e1781183516",`主 Agent 未知响应 ${sfDetailP0137} 与实际请求不一致`,{p0:sfDetailP0137}))(sfCopyParameter(task.id)))
        const saved = await recordUnavailableCreationResponseV1({ snapshot, request: current.request, result: call.result, error: call.error })
        snapshot = saved.snapshot
        if (saved.persistenceFailures.length) throw saved.report
        const recorded = await recordAgentRunArtifactV1({
          scope: input.scope, runId: snapshot.run.id, stepId: current.request.stepId,
          attempt: current.request.attempt, artifactKind: 'tool-result',
          content: JSON.stringify({
            version: 'master-model-call-v1', taskId: task.id, callIndex: call.callIndex,
            purpose: call.callIndex === 1 ? 'generate' : 'repair', outcome: 'unavailable',
            requestArtifactHash: current.request.artifactHash, rawResponseArtifactHash: null,
          }), expectedLastSequence: snapshot.projection.lastSequence, now: now(),
        })
        snapshot = recorded.snapshot
        current.completed = true
      })
    },
    async taskFailed(task, error) {
      const modelCall = modelCalls.get(task.id)
      if (modelCall) {
        if (modelCall.lastReturnedHash && !modelEvidenceFailure) await queueModelEvidence(async () => {
          const step = snapshot.projection.steps[modelCall.request.stepId]
          if (step?.status !== 'running' || snapshot.events.some(event => event.type === 'model.responded'
            && event.payload.stepId === modelCall.request.stepId && event.payload.attempt === modelCall.request.attempt)) return
          // Successful candidates keep the original Gateway output hash. A
          // failure before candidateReady still acknowledges the actual saved
          // response; it does not finalize a manifest or grant candidate status.
          snapshot = await appendAgentRunEventV1({
            scope: input.scope, runId: snapshot.run.id, type: 'model.responded',
            payload: { stepId: modelCall.request.stepId, attempt: modelCall.request.attempt, outputHash: modelCall.lastReturnedHash! },
            expectedLastSequence: snapshot.projection.lastSequence, now: now(),
          })
          await notify(input.onDurableBoundary, 'model.responded', snapshot)
        })
        return
      }
      const failureEvidence = structuredOutputFailureEvidenceV1(error)
      if (!failureEvidence || !gatewayAttempts.has(task.id)) return
      const queued = gatewayPreflightQueue.then(async () => {
        const stepId = taskStepId(task.id)
        const step = snapshot.projection.steps[stepId]
        if (!step || step.status !== 'running') return
        const alreadyResponded = snapshot.events.some(event => (
          event.type === 'model.responded'
          && event.payload.stepId === stepId
          && event.payload.attempt === step.attempt
        ))
        if (!alreadyResponded) {
          snapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'model.responded',
            payload: {
              stepId,
              attempt: step.attempt,
              outputHash: await hashCanonicalValue(failureEvidence),
            },
            expectedLastSequence: snapshot.projection.lastSequence,
            now: now(),
          })
          await notify(input.onDurableBoundary, 'model.responded', snapshot)
        }
        const recorded = await recordAgentRunArtifactV1({
          scope: input.scope,
          runId: snapshot.run.id,
          artifactKind: 'raw-response',
          content: canonicalStringify(failureEvidence),
          stepId,
          attempt: step.attempt,
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        snapshot = recorded.snapshot
      })
      gatewayPreflightQueue = queued.catch(() => undefined)
      await queued
    },
    async candidateReady(task, candidate) {
      const stepId = taskStepId(task.id)
      if (!activeTasks.has(task.id)) fail(((sfDetailP0138)=>new SfProjectCopyText("/source_9f151cd242a0168be236d395",`主 Agent durable trace 收到未启动候选 ${sfDetailP0138}`,{p0:sfDetailP0138}))(sfCopyParameter(task.id)))
      if (candidate.payload.taskId !== task.id || candidate.payload.agentId !== task.agentId) {
        fail(((sfDetailP0139)=>new SfProjectCopyText("/source_4c460e05c9fe5a41674c6e37",`主 Agent durable trace 候选身份与当前任务 ${sfDetailP0139} 不一致`,{p0:sfDetailP0139}))(sfCopyParameter(task.id)))
      }
      assertCandidateMatchesTaskSkill(task, candidate.payload, new SfProjectCopyText('/source_c34514cf89a362c81d901e20', `主 Agent durable trace 候选 ${task.id}`, { p0: task.id }))
      const skill = resolveAgentSkillV1(task.agentId, task.skillId)
      if (candidate.payload.contextEvidence) {
        validateAgentSkillContextEvidenceV1(skill, candidate.payload.contextEvidence)
        if (
          candidate.payload.contextSources.length !== candidate.payload.contextEvidence.included.length
          || candidate.payload.contextSources.some((source, index) => (
            source !== candidate.payload.contextEvidence!.included[index]
          ))
        ) fail(((sfDetailP0140)=>new SfProjectCopyText("/source_ddc0cb963deff0bf58a5a9ca",`主 Agent durable trace 候选 ${sfDetailP0140} 的上下文来源与证据不一致`,{p0:sfDetailP0140}))(sfCopyParameter(task.id)))
      }
      const allowedSources = new Set(snapshot.contract.permissions.contextSourceKeys)
      if (candidate.payload.contextSources.some(source => !allowedSources.has(source))) {
        fail(((sfDetailP0141)=>new SfProjectCopyText("/source_cbf20c81066feef55e145b04",`主 Agent durable trace 候选 ${sfDetailP0141} 使用了契约未授权的上下文源`,{p0:sfDetailP0141}))(sfCopyParameter(task.id)))
      }
      if (
        task.agentId === 'prose'
        && (candidate.payload.perspectiveCharacterId ?? null) !== (task.perspectiveCharacterId ?? null)
      ) {
        fail(((sfDetailP0142)=>new SfProjectCopyText("/source_d62532912cdbd11ee7310efb",`主 Agent durable trace 候选视角与当前任务 ${sfDetailP0142} 不一致`,{p0:sfDetailP0142}))(sfCopyParameter(task.id)))
      }
      const {
        executionBinding: candidateExecutionBinding,
        dependencyBindings: _candidateDependencyBindings,
        runGeneration: _candidateRunGeneration,
        ...candidatePayload
      } = candidate.payload
      const frozenDependencies = await Promise.all(task.dependsOn.map(async dependencyTaskId => {
        const upstream = liveCandidates.get(dependencyTaskId)
          ?? restored.candidates.find(item => item.payload.taskId === dependencyTaskId)
        if (!upstream?.payload.candidateHash) {
          fail(((sfDetailP0143)=>new SfProjectCopyText("/source_d893c5053d4c8922c2cfc202",`主 Agent durable trace 缺少依赖候选 ${sfDetailP0143}`,{p0:sfDetailP0143}))(sfCopyParameter(dependencyTaskId)))
        }
        const outputHash = await hashCanonicalValue(upstream.draft)
        const receipt = snapshot.contract.dependencyReceiptPolicy?.requiredForJoin
          ? await readFreshMasterCandidateStepReceiptV1({
              snapshot,
              stepId: taskStepId(dependencyTaskId),
              candidateHash: upstream.payload.candidateHash,
              outputHash,
              semanticReview: upstream.payload.semanticReview,
              generator: upstream.payload.generator,
            })
          : null
        if (snapshot.contract.dependencyReceiptPolicy?.requiredForJoin && !receipt) {
          fail(((sfDetailP0144)=>new SfProjectCopyText("/source_51c62170875de821b14ddc86",`主 Agent durable trace 的依赖 ${sfDetailP0144} 缺少 fresh 步骤回执`,{p0:sfDetailP0144}))(sfCopyParameter(dependencyTaskId)))
        }
        return {
          taskId: dependencyTaskId,
          candidateHash: upstream.payload.candidateHash,
          outputHash,
          generation: snapshot.projection.generation,
          ...(receipt ? { verificationReceiptHash: receipt.receiptHash } : {}),
        }
      }))
      const payload: MasterCandidatePayload = {
        ...candidatePayload,
        taskId: task.id,
        agentId: task.agentId,
        skillId: skill.id as AgentSkillId,
        dependsOnTaskIds: [...task.dependsOn],
        workspaceScope: input.scope,
        runId: snapshot.run.id,
        runGeneration: snapshot.projection.generation,
        runStepId: stepId,
        dependencyBindings: frozenDependencies,
        teamBudgetEvidence: candidate.payload.teamBudgetEvidence ?? budget.snapshot(),
        executionBinding: candidateExecutionBinding
          ?? createAgentSkillExecutionBindingV1(resolveAgentSkillV1(task.agentId, task.skillId)),
        candidateHash: undefined,
      }
      const draft = candidate.draft
      if (!draft) fail(((sfDetailP0145)=>new SfProjectCopyText("/source_72c969b4e179420f5d5ef33d",`主 Agent 任务 ${sfDetailP0145} 候选长度无效`,{p0:sfDetailP0145}))(sfCopyParameter(task.id)))
      const outputHash = await hashCanonicalValue(candidate.runtimeOutput)
      const gatewayRequired = isMasterCandidateContextGatewayRequiredV1(payload)
      let contextManifestHash: string | null = null
      if (gatewayRequired) {
        const gatewayAttempt = gatewayAttempts.get(task.id)
        const runtime = candidate.contextGatewayRuntime
        if (!gatewayAttempt || !runtime) fail(((sfDetailP0146)=>new SfProjectCopyText("/source_ab695997d571d6afa0b804b4",`主 Agent 任务 ${sfDetailP0146} 缺少 required Gateway exact evidence`,{p0:sfDetailP0146}))(sfCopyParameter(task.id)))
        payload.candidateHash = await computeCandidateHash(payload, draft)
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'model.responded',
          payload: {
            stepId,
            attempt: snapshot.projection.steps[stepId].attempt,
            outputHash,
          },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        await notify(input.onDurableBoundary, 'model.responded', snapshot)
        const finalized = await finalizeContextGatewayAttemptEvidenceV1({
          scope: input.scope,
          runId: snapshot.run.id,
          stepId,
          attempt: snapshot.projection.steps[stepId].attempt,
          baseManifest: gatewayAttempt.baseManifest,
          preflight: gatewayAttempt.preflight,
          selector: runtime.execution.selector,
          sufficiency: runtime.execution.sufficiency,
          retrievalTrace: runtime.execution.retrievalTrace,
          gatewayVersionHash: runtime.execution.contextPacket.gatewayVersionHash,
          policyHash: runtime.execution.contextPacket.policyHash,
          rawResponse: runtime.rawResponse,
          candidateHash: payload.candidateHash,
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        snapshot = finalized.snapshot
        contextManifestHash = finalized.manifest.manifestHash
        payload.contextManifestHash = contextManifestHash
        if (await computeCandidateHash(payload, draft) !== payload.candidateHash) {
          fail(((sfDetailP0147)=>new SfProjectCopyText("/source_f3514c246b30650203859e49",`主 Agent 任务 ${sfDetailP0147} 的 Gateway 候选哈希形成循环或漂移`,{p0:sfDetailP0147}))(sfCopyParameter(task.id)))
        }
      } else {
        contextManifestHash = payload.contextEvidence
          ? await hashCanonicalValue(registeredMasterContextManifest(snapshot.run.id, stepId, snapshot.projection.steps[stepId].attempt, payload.contextEvidence))
          : null
        if (contextManifestHash) payload.contextManifestHash = contextManifestHash
      }
      const semanticRequired = snapshot.contract.candidateSemanticReviewPolicy
        ?.taskIds.includes(task.id) === true
      if (semanticRequired) {
        if (
          (task.agentId !== 'world-origin' && task.agentId !== 'inspiration')
          || !payload.generator
          || !contextManifestHash
        ) fail(((sfDetailP0148)=>new SfProjectCopyText("/source_93ed22eef05d3c0ec3220603",`主 Agent 任务 ${sfDetailP0148} 缺少语义终验所需的领域、生成器或 Context Manifest`,{p0:sfDetailP0148}))(sfCopyParameter(task.id)))
        const review = dependencies.semanticReview ?? runMasterCandidateSemanticReviewWithClientV1
        const reviewStepId = masterCandidateReviewStepIdV1(
          task.id,
          snapshot.projection.steps[stepId].attempt,
        )
        let reviewStarted = false
        let reviewSucceeded = false
        try {
          const result = await review({
            scope: input.scope,
            worldGroupId: input.worldGroupId,
            runId: snapshot.run.id,
            runGeneration: snapshot.projection.generation,
            taskId: task.id,
            candidateStepId: stepId,
            attempt: snapshot.projection.steps[stepId].attempt,
            domain: task.agentId,
            authorRequest: task.instruction,
            candidateText: draft,
            generationContextManifestHash: contextManifestHash,
            generator: payload.generator,
            selectedFragmentIds: payload.selectedFragmentIds,
            inspirationMode: payload.mode,
            budget,
            signal: input.signal,
            now,
            onCall: async event => {
              if (event.state === 'requested') {
                snapshot = await appendAgentRunEventV1({
                  scope: input.scope,
                  runId: snapshot.run.id,
                  type: 'step.scheduled',
                  payload: { stepId: reviewStepId },
                  expectedLastSequence: snapshot.projection.lastSequence,
                  now: now(),
                })
                snapshot = await appendAgentRunEventV1({
                  scope: input.scope,
                  runId: snapshot.run.id,
                  type: 'step.started',
                  payload: { stepId: reviewStepId, attempt: 1 },
                  expectedLastSequence: snapshot.projection.lastSequence,
                  now: now(),
                })
                reviewStarted = true
                snapshot = await appendAgentRunEventV1({
                  scope: input.scope,
                  runId: snapshot.run.id,
                  type: 'context.assembled',
                  payload: {
                    stepId: reviewStepId,
                    attempt: 1,
                    manifestHash: event.contextManifest.manifestHash,
                  },
                  expectedLastSequence: snapshot.projection.lastSequence,
                  now: now(),
                })
                snapshot = await appendAgentRunEventV1({
                  scope: input.scope,
                  runId: snapshot.run.id,
                  type: 'model.requested',
                  payload: {
                    stepId: reviewStepId,
                    attempt: 1,
                    bindingHash: await hashCanonicalValue({
                      candidateTextHash: await hashCanonicalValue(draft),
                      generationContextManifestHash: contextManifestHash,
                      reviewContextManifestHash: event.contextManifest.manifestHash,
                    }),
                  },
                  expectedLastSequence: snapshot.projection.lastSequence,
                  now: now(),
                })
                await notify(input.onDurableBoundary, 'model.requested', snapshot)
              } else {
                snapshot = await appendAgentRunEventV1({
                  scope: input.scope,
                  runId: snapshot.run.id,
                  type: 'model.responded',
                  payload: {
                    stepId: reviewStepId,
                    attempt: 1,
                    outputHash: await hashCanonicalValue(event.output ?? ''),
                  },
                  expectedLastSequence: snapshot.projection.lastSequence,
                  now: now(),
                })
                await notify(input.onDurableBoundary, 'model.responded', snapshot)
              }
            },
          })
          snapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'step.succeeded',
            payload: { stepId: reviewStepId, attempt: 1, outputHash: result.artifact.artifactHash },
            expectedLastSequence: snapshot.projection.lastSequence,
            now: now(),
          })
          reviewSucceeded = true
          payload.semanticReview = result.artifact
          payload.teamBudgetEvidence = budget.snapshot()
          await appendAgentEvent({
            projectId: input.scope.projectId,
            conversationId: snapshot.run.conversationId!,
            durableRunId: snapshot.run.id,
            kind: 'task',
            role: 'system',
            content: result.artifact.verdict === 'pass'
              ? getProjectCopy().text('/source_5289ec9b27cf3461fe846990')
              : getProjectCopy().text('/source_64bc53a5dbd0b9c762d422dc'),
            payload: {
              version: 1,
              type: 'master-candidate-semantic-review-evidence',
              artifact: result.artifact,
            },
            scope: input.scope,
          })
          await notify(input.onDurableBoundary, 'step.succeeded', snapshot)
          if (result.artifact.verdict !== 'pass') {
            throw new MasterCandidateSemanticReviewBlockedError(result.artifact)
          }
        } catch (error) {
          if (reviewStarted && !reviewSucceeded) {
            snapshot = await appendAgentRunEventV1({
              scope: input.scope,
              runId: snapshot.run.id,
              type: 'step.failed',
              payload: {
                stepId: reviewStepId,
                attempt: 1,
                code: 'semantic_review_failed',
                retryable: true,
              },
              expectedLastSequence: snapshot.projection.lastSequence,
              now: now(),
            })
          }
          throw error
        }
      }
      const evidence = budgetEvidence(payload.teamBudgetEvidence, ((sfDetailP0149)=>new SfProjectCopyText("/source_72c745476b82820ae68011fc",`主 Agent 任务 ${sfDetailP0149} teamBudgetEvidence`,{p0:sfDetailP0149}))(sfCopyParameter(task.id)))
      if (!budgetAtLeast(evidence, previousBudget)) fail(((sfDetailP0150)=>new SfProjectCopyText("/source_b74fe9373c8a0fbc0bb38d68",`主 Agent 任务 ${sfDetailP0150} 团队预算证据倒退`,{p0:sfDetailP0150}))(sfCopyParameter(task.id)))
      const finalCandidateHash = await computeCandidateHash(payload, draft)
      if (payload.candidateHash && payload.candidateHash !== finalCandidateHash) {
        fail(((sfDetailP0151)=>new SfProjectCopyText("/source_44f8cb31485cb5dcfea97cc1",`主 Agent 任务 ${sfDetailP0151} 的候选在证据冻结后发生变化`,{p0:sfDetailP0151}))(sfCopyParameter(task.id)))
      }
      payload.candidateHash = finalCandidateHash
      const stepReceipt = snapshot.contract.dependencyReceiptPolicy?.requiredForJoin
        ? await createMasterCandidateStepReceiptV1({
            payload,
            draft,
            attempt: snapshot.projection.steps[stepId].attempt,
            contextManifestHash: contextManifestHash
              ?? fail(((sfDetailP0152)=>new SfProjectCopyText("/source_5d6acbf2a5258cae2d3248d7",`主 Agent 任务 ${sfDetailP0152} 缺少可验证 Context Manifest`,{p0:sfDetailP0152}))(sfCopyParameter(task.id))),
            acceptedAt: now(),
            verifierSetVersion: semanticRequired
              ? snapshot.contract.candidateSemanticReviewPolicy!.verifierSetVersion
              : snapshot.contract.dependencyReceiptPolicy.verifierSetVersion,
            semanticReview: payload.semanticReview,
            generator: payload.generator,
          })
        : null
      maybeInjectHarnessFaultV1('candidate.before-persist')
      const persisted = await db.transaction(
        'rw',
        scopeTransactionTables(db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents, ...(isWorkAgentRunScopeV1(input.scope) ? [] : [db.worldGroups])),
        async () => {
          const event = await appendAgentEvent({
            projectId: input.scope.projectId,
            conversationId: snapshot.run.conversationId!,
            durableRunId: snapshot.run.id,
            kind: 'candidate',
            content: draft,
            payload,
            scope: input.scope,
          })
          let nextSnapshot = snapshot
          if (payload.contextEvidence && !gatewayRequired) {
            nextSnapshot = await appendAgentRunEventV1({
              scope: input.scope,
              runId: snapshot.run.id,
              type: 'context.assembled',
              payload: {
                stepId,
                attempt: snapshot.projection.steps[stepId].attempt,
                manifestHash: contextManifestHash!,
              },
              expectedLastSequence: nextSnapshot.projection.lastSequence,
              now: now(),
            })
          }
          if (!gatewayRequired) {
            nextSnapshot = await appendAgentRunEventV1({
              scope: input.scope,
              runId: snapshot.run.id,
              type: 'model.responded',
              payload: { stepId, attempt: nextSnapshot.projection.steps[stepId].attempt, outputHash },
              expectedLastSequence: nextSnapshot.projection.lastSequence,
              now: now(),
            })
          }
          const prior = previousBudget
          nextSnapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'budget.settled',
            payload: {
              stepId,
              modelCalls: evidence.calls - prior.calls,
              toolCalls: 0,
              tokens: evidence.usedTokens - prior.usedTokens,
            },
            expectedLastSequence: nextSnapshot.projection.lastSequence,
            now: now(),
          })
          nextSnapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'candidate.persisted',
            payload: {
              stepId,
              attempt: nextSnapshot.projection.steps[stepId].attempt,
              candidateHash: payload.candidateHash!,
              requiresConfirmation: true,
            },
            expectedLastSequence: nextSnapshot.projection.lastSequence,
            now: now(),
          })
          const candidateSnapshot = nextSnapshot
          if (stepReceipt) {
            nextSnapshot = await appendAgentRunEventV1({
              scope: input.scope,
              runId: snapshot.run.id,
              type: 'step.verification.accepted',
              payload: { receipt: stepReceipt },
              expectedLastSequence: nextSnapshot.projection.lastSequence,
              now: now(),
            })
          }
          return { event, candidateSnapshot, snapshot: nextSnapshot }
        },
      )
      snapshot = persisted.snapshot
      previousBudget = evidence
      maybeInjectHarnessFaultV1('candidate.after-persist')
      const durableCandidate: MasterAgentDurableCandidateV1 = {
        event: persisted.event,
        payload,
        draft,
        runtime: candidate,
      }
      liveCandidates.set(task.id, durableCandidate)
      activeTasks.delete(task.id)
      await notify(input.onDurableBoundary, 'candidate.persisted', persisted.candidateSnapshot)
      if (stepReceipt) await notify(input.onDurableBoundary, 'step.verification.accepted', snapshot)
    },
  }

  try {
    input.signal?.throwIfAborted()
    await input.authority?.assertMayDispatch()
    await execute({
      projectId: input.scope.projectId,
      scope: input.scope,
      worldGroupId: input.worldGroupId,
      plan,
      budget,
      signal: input.signal,
      storyCoreModelAuthority: input.storyCoreModelAuthority,
      storyArcModelAuthority: input.storyArcModelAuthority,
      characterLifecycleModelAuthority: input.characterLifecycleModelAuthority,
      completedTaskOutputs: restored.outputs,
      authorConfirmedTaskIds: plan.tasks
        .filter(task => snapshot.projection.steps[taskStepId(task.id)]?.status === 'succeeded')
        .map(task => task.id),
      completedTaskAssumptions: Object.fromEntries(restored.candidates.map(candidate => [
        candidate.payload.taskId,
        candidate.payload.creativeArtifact?.assumptions
          ?? candidate.payload.narrativeBrief?.assumptions
          ?? [],
      ])),
      executionTrace: trace,
      onTask: input.onTask,
    })
  } catch (error) {
    const latest = await readAgentRunV1(input.scope, snapshot.run.id)
    snapshot = latest
    const failedTasks = [...activeTasks.values()]
    let classified = await classifyAgentRunFailureV1(error)
    if (modelEvidenceFailure) {
      classified = { ...classified, code: 'model_evidence_persistence_failed', retryable: false,
        category: 'unknown', action: 'pause-for-author',
        fingerprint: await hashCanonicalValue({ version: 1, code: 'model_evidence_persistence_failed', originalFailureFingerprint: classified.fingerprint }) }
    }
    const waitsForStaleAuthor = !input.signal?.aborted && !modelEvidenceFailure
      && snapshot.contract.failurePolicy.onStaleInput === 'pause-for-author'
      && (classified.category === 'stale-input' || masterRunAwaitsSourceAuthorizationV1(snapshot))
    if (waitsForStaleAuthor) classified = { ...classified, action: 'pause-for-author', retryable: false }
    if (input.signal?.aborted && !modelEvidenceFailure) {
      for (const failedTask of failedTasks) {
        const stepId = taskStepId(failedTask.id)
        if (snapshot.projection.steps[stepId]?.status !== 'running') continue
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'step.failed',
          payload: {
            stepId,
            attempt: snapshot.projection.steps[stepId].attempt,
            code: 'host_interrupted',
            retryable: true,
            category: 'cancelled',
            action: 'retry',
            fingerprint: classified.fingerprint,
          },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
      }
      if (['running', 'awaiting_confirmation'].includes(snapshot.projection.state)) {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'run.cancelled',
          payload: { reason: 'master_agent_aborted', operationFingerprint: readMasterCopilotStopFingerprintV1(input.signal) },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
      }
    } else if (failureResource(error)) {
      if (['running', 'verifying'].includes(snapshot.projection.state)) {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'budget.exhausted',
          payload: { resource: failureResource(error)! },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
      }
    } else if (['running', 'awaiting_confirmation'].includes(snapshot.projection.state)) {
      const finalBudget = budget.snapshot()
      if (
        failedTasks.length > 0
        && budgetAtLeast(finalBudget, previousBudget)
        && (
          finalBudget.calls > previousBudget.calls
          || finalBudget.usedTokens > previousBudget.usedTokens
          || finalBudget.canonRetries > previousBudget.canonRetries
        )
      ) {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: snapshot.run.id,
          type: 'budget.settled',
          payload: {
            stepId: taskStepId(failedTasks[0].id),
            modelCalls: finalBudget.calls - previousBudget.calls,
            toolCalls: 0,
            tokens: finalBudget.usedTokens - previousBudget.usedTokens,
          },
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        previousBudget = finalBudget
      }
      const replanFailures: MasterAgentReplanFailureV1[] = []
      let requiresReplan = classified.action === 'replan'
      for (const failedTask of failedTasks) {
        const stepId = taskStepId(failedTask.id)
        const step = snapshot.projection.steps[stepId]
        if (!step) continue
        const existing = [...snapshot.events].reverse().find(event => (
          event.generation === snapshot.projection.generation
          && event.type === 'step.failed'
          && event.payload.stepId === stepId
          && event.payload.attempt === step.attempt
        ))
        if (step.status === 'running') {
          const repeated = matchingFailureCountV1(snapshot.events, {
            generation: snapshot.projection.generation,
            stepId,
            fingerprint: classified.fingerprint,
          }) > 0
          const action = repeated && classified.action === 'retry' ? 'replan' : classified.action
          const retryable = action === 'retry' && classified.retryable
          snapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'step.failed',
            payload: {
              stepId,
              attempt: step.attempt,
              code: classified.code,
              retryable,
              category: classified.category,
              action,
              fingerprint: classified.fingerprint,
            },
            expectedLastSequence: snapshot.projection.lastSequence,
            now: now(),
          })
          requiresReplan ||= action === 'replan'
          replanFailures.push({
            taskId: failedTask.id,
            code: classified.code,
            category: classified.category,
            fingerprint: classified.fingerprint,
          })
        } else if (existing?.type === 'step.failed') {
          requiresReplan ||= !waitsForStaleAuthor && existing.payload.action === 'replan'
          replanFailures.push({
            taskId: failedTask.id,
            code: existing.payload.code,
            category: existing.payload.category ?? 'unknown',
            fingerprint: existing.payload.fingerprint ?? classified.fingerprint,
          })
        }
      }
      const replanCount = snapshot.events.filter(event => event.type === 'plan.replanned').length
      const replanLimit = snapshot.contract.budget.maxReplans ?? 0
      const replanExhausted = requiresReplan
        && replanCount >= replanLimit
      if (['running', 'awaiting_confirmation'].includes(snapshot.projection.state)) {
        snapshot = replanExhausted
          ? await appendAgentRunEventV1({
              scope: input.scope,
              runId: snapshot.run.id,
              type: 'budget.exhausted',
              payload: { resource: 'replans' },
              expectedLastSequence: snapshot.projection.lastSequence,
              now: now(),
            })
          : await appendAgentRunEventV1({
              scope: input.scope,
              runId: snapshot.run.id,
              type: 'run.paused',
              payload: {
                reason: waitsForStaleAuthor ? 'stale_input' : requiresReplan ? 'master_agent_replan_required' : classified.code,
                recoverable: true,
              },
              expectedLastSequence: snapshot.projection.lastSequence,
              now: now(),
            })
      }
      if (snapshot.projection.state === 'paused') {
        const saved = await createAgentRunCheckpointV1({
          scope: input.scope,
          runId: snapshot.run.id,
          resumePayload: {
            version: 1,
            kind: MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1,
            ...(plan.tasks.some(task => ['world-origin.power-authoring', 'world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine'].includes(task.skillId)) ? { portable: false as const } : {}),
            plan,
            planHash: await hashMasterAgentPlanV1(plan),
            budgetEvidence: budget.snapshot(),
          } satisfies MasterAgentPlanCheckpointV1,
          expectedLastSequence: snapshot.projection.lastSequence,
          now: now(),
        })
        snapshot = saved.snapshot
        await notify(input.onDurableBoundary, 'checkpoint.created', snapshot)
      }
      if (
        requiresReplan
        && replanFailures.length > 0
        && !replanExhausted
        && automaticReplanEnabled
      ) {
        let replannedSnapshot: AgentRunSnapshotV1
        try {
          const replan = dependencies.replan ?? createMasterAgentReplanV1
          const nextPlan = await replan({
            projectId: input.scope.projectId,
            plan,
            failures: replanFailures,
            budget,
            signal: input.signal,
          })
          replannedSnapshot = await replanDurableMasterAgentRunV1({
            scope: input.scope,
            runId: snapshot.run.id,
            nextPlan,
            rootTaskIds: replanFailures.map(failure => failure.taskId),
            failures: replanFailures,
            budgetEvidence: budget.snapshot(),
            reasonCode: 'same_failure_loop_or_replan_policy',
            now: now(),
          })
        } catch (replanError) {
          const current = await readAgentRunV1(input.scope, snapshot.run.id)
          if (current.projection.state === 'paused') {
            await createAgentRunCheckpointV1({
              scope: input.scope,
              runId: current.run.id,
              resumePayload: {
                version: 1,
                kind: MASTER_AGENT_PLAN_CHECKPOINT_KIND_V1,
                ...(plan.tasks.some(task => ['world-origin.power-authoring', 'world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine'].includes(task.skillId)) ? { portable: false as const } : {}),
                plan,
                planHash: await hashMasterAgentPlanV1(plan),
                budgetEvidence: budget.snapshot(),
              } satisfies MasterAgentPlanCheckpointV1,
              expectedLastSequence: current.projection.lastSequence,
              now: now(),
            })
          }
          throw ((sfErrorP0) => new SfProjectCopyError("/source_c05ed302733a88869a095181", `主 Agent 有限重规划未完成：${sfErrorP0}`, {p0: sfErrorP0}))(`${(replanError instanceof Error ? replanError.message : String(replanError))}`)
        }
        await notify(input.onDurableBoundary, 'plan.replanned', replannedSnapshot)
        return runDurableMasterAgentPlanV1({
          ...input,
          plan: undefined,
          conversationId: undefined,
          budget: undefined,
          runId: replannedSnapshot.run.id,
        }, dependencies)
      }
    }
    if (waitsForStaleAuthor) fail(MASTER_SOURCE_REAUTHORIZATION_MESSAGE)
    throw error
  }

  snapshot = await readAgentRunV1(input.scope, snapshot.run.id)
  const latestCandidates = await readPersistedCandidates({
    scope: input.scope,
    snapshot,
    plan,
    checkpointBudget: (parsePlanCheckpoint((await readLatestVerifiedAgentRunCheckpointV1(input.scope, snapshot.run.id))!.resumePayload)).budgetEvidence,
  })
  const candidates = latestCandidates.candidates.map(candidate => ({
    ...candidate,
    runtime: liveCandidates.get(candidate.payload.taskId)?.runtime,
  }))
  return {
    runId: snapshot.run.id,
    resumed,
    plan,
    candidates,
    budgetEvidence: latestCandidates.latestBudget,
    projection: snapshot.projection,
  }
}

/** Reads a master run and its candidates without executing any remaining task. */
export async function restoreMasterAgentCandidatesV1(input: {
  scope: AgentRunOwnerScopeV1
  runId: number
}): Promise<RestoredMasterAgentCandidatesV1> {
  const snapshot = await readAgentRunV1(input.scope, input.runId)
  const latest = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!latest) fail(new SfProjectCopyText("/source_ec45d89730e72b1a9d3e069b",'主 Agent durable run 缺少计划检查点'))
  const checkpoint = parsePlanCheckpoint(latest.resumePayload)
  const expectedPlanHash = await keepIntegrityReadAlive(hashMasterAgentPlanV1(checkpoint.plan))
  if (expectedPlanHash !== checkpoint.planHash) fail(new SfProjectCopyText("/source_b15506296e27f6441aef456d",'主 Agent 计划检查点 planHash 校验失败'))
  const restored = await readPersistedCandidates({
    scope: input.scope,
    snapshot,
    plan: checkpoint.plan,
    checkpointBudget: checkpoint.budgetEvidence,
  })
  return {
    snapshot,
    plan: checkpoint.plan,
    candidates: restored.candidates,
    outputs: restored.outputs,
    budgetEvidence: restored.latestBudget,
  }
}

export async function findResumableMasterAgentRunV1(input: {
  scope: AgentRunOwnerScopeV1
  conversationId: number
}): Promise<number | null> {
  const runs = (await (isWorkAgentRunScopeV1(input.scope) ? readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }) : readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'world' })))
    .filter(run => run.id != null && run.conversationId === input.conversationId)
    .sort((left, right) => right.updatedAt - left.updatedAt)
  for (const run of runs) {
    try {
      const snapshot = await readAgentRunV1(input.scope, run.id)
      if (!isMasterAgentRunWorkflowKindV1(snapshot.contract.workflowKind)) continue
      // The conversation's newest stale execution needs a new author decision
      // even if an interrupted recovery already changed it to recovering.
      if (['paused', 'running', 'recovering'].includes(snapshot.projection.state)
        && masterRunAwaitsSourceAuthorizationV1(snapshot)) return null
      if (!['paused', 'running'].includes(snapshot.projection.state)) continue
      // Rejecting a candidate is an author decision, not an interrupted call.
      // Keep its ledger, but never offer a generic resume that can retry it.
      if (Object.values(snapshot.projection.steps).some(step => step.confirmation === 'reject')) continue
      if (Object.values(snapshot.projection.steps).some(step => (
        step.status === 'scheduled' || step.status === 'running' || step.status === 'failed'
      ))) return run.id
    } catch {
      // A corrupted run must remain visible to ledger diagnostics, never auto-run.
    }
  }
  return null
}
