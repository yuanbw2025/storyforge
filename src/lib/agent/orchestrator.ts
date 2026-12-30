import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError, formatProjectCopyText } from "../../i18n/project-copy-value"
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { assertCurrentStorylineInstructionLanguageV1, captureStorylineInstructionLanguageV1, parseStorylineInstructionLanguageV1, type StorylineInstructionLanguageV1 } from '../../i18n/storyline-generation'
import { captureProseInstructionLanguageV1, assertCurrentProseInstructionLanguageV1 } from '../../i18n/prose-authoring'
import { parseProseInstructionLanguageV1, ProseInstructionErrorV1, type ProseInstructionLanguageV1 } from '../../i18n/prose-authoring-source'
import { captureStoryArcInstructionLanguageV1, assertCurrentStoryArcInstructionLanguageV1 } from '../../i18n/story-arc-generation'
import { StoryArcInstructionErrorV1 } from '../../i18n/story-arc-generation-source'
import { OutlineCopilotTargetErrorV1 } from '../../i18n/outline-copilot-source'
import { captureEnhancedDetailInstructionLanguageV1, assertCurrentEnhancedDetailInstructionLanguageV1 } from '../../i18n/detail-generation'
import { detailGenerationTranslatorV1, parseDetailInstructionLanguageV1, type DetailInstructionLanguageV1 } from '../../i18n/detail-generation-source'
import { captureCharacterInstructionLanguageV1, assertCurrentCharacterInstructionLanguageV1, characterAuthoringTranslator } from '../../i18n/character-authoring'
import { captureOutlineRulesInstructionVersionV1, assertCurrentOutlineRulesInstructionVersionV1, outlineRulesGenerationTranslator } from '../../i18n/outline-rules-generation'
import { capturePowerInstructionLanguageV1, assertCurrentPowerInstructionLanguageV1, powerTranslator } from '../../i18n/power-authoring'
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import type { PromptTemplate } from '../types/prompt'
import { prepareHistoryGenerationLocale, historyGenerationTranslator } from '../../i18n/history-generation'
import { prepareMasterGenerationLocale, masterGenerationTranslator } from '../../i18n/master-generation'
import { worldFieldGenerationTranslator } from '../../i18n/world-field-generation'
import { masterUITranslator } from '../../i18n/master-ui'
import { buildMasterPlannerMessagesV1 } from '../../i18n/master-planner-messages'
import { isWorkAgentRunScopeV1, resolveAgentRunOwnerScopeV1, type AgentRunOwnerScopeV1 } from './run/owner-scope'
import { prepareHistoryKeywordRefineCopilotV1, adoptRestoredHistoryKeywordRefineCandidateV1 } from './history-keyword-refine-copilot'
import { parseHistoryKeywordRefineRequestV1, parseHistoryKeywordRefineCandidateV1, type HistoryKeywordRefineRequestV1, type HistoryKeywordRefineSnapshotV1 } from '../history/keyword-refine'
import { prepareHistoryKeywordContentCopilotV1, adoptRestoredHistoryKeywordContentCandidateV1 } from './history-keyword-content-copilot'
import { parseHistoryKeywordContentRequestV1, parseHistoryKeywordContentV1, type HistoryKeywordContentRequestV1, type HistoryKeywordContentSnapshotV1 } from '../history/keyword-content'
import { prepareHistoryKeywordSuggestionsCopilotV1, adoptRestoredHistoryKeywordSuggestionsCandidateV1 } from './history-keyword-suggestions-copilot'
import { parseHistoryKeywordSuggestionRequestV1, parseHistoryKeywordSuggestionsV1, type HistoryKeywordSuggestionRequestV1, type HistoryKeywordSuggestionsSnapshotV1 } from '../history/keyword-suggestions'
import { prepareHistoryEventsCopilotV1, adoptRestoredHistoryEventsCandidateV1 } from './history-events-copilot'
import { parseHistoryEventCreationRequestV1, parseHistoryEventCandidatesV1, type HistoryEventCreationRequestV1 } from '../history/event-creation-contract'
import type { HistoryEventCreationSnapshotV1 } from '../history/event-creation-adoption'
import { prepareHistoryTextCopilotV1, parseHistoryTextOutputV1, parseHistoryTextRequestV1, adoptRestoredHistoryTextCandidateV1, type HistoryTextRequestV1, type HistoryTextSnapshotV1 } from './history-text-copilot'
import { preparePowerAuthoringCopilotV1, parsePowerAuthoringCandidateV1, parsePowerAuthoringRequestV1, adoptRestoredPowerAuthoringCandidateV1, type PowerAuthoringRequestV1, type PowerAuthoringCopilotSnapshotV1 } from './power-authoring-copilot'
import { requireFixedBudgetValueV1 } from './finite-budget'
import { INSPIRATION_PREPARATION_MODULES, inspirationPreparationModeFromRequest, inspirationReverseModeFromRequest } from '../inspiration/preparation'
import { INSPIRATION_PREPARATION_LABELS, isInspirationPreparationMode } from '../inspiration/preparation'
import { CHARACTER_DIMENSIONS } from '../character/character-dimensions'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { prepareDetailedOutlineAuthoringV1, adoptDetailedOutlineAuthoringV1, type DetailedOutlineAuthoringSnapshotV1 } from './detailed-outline-authoring'
import { createDetailedOutlineCreativeArtifactV1 } from './detailed-outline-copilot'
import { buildLongformPlanningDialogueV1, buildPendingCandidateDiscussionV1, readAgentEvents as readPlanningConversationEvents } from './conversations'
import { affirmativeAuthorActionsV1 } from './author-intent'
import { prepareLongformStartProposalV1 } from './longform-start-plan'
import JSON5 from 'json5'
import { useAIConfigStore } from '../../stores/ai-config'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { useChapterStore } from '../../stores/chapter'
import { useCharacterStore } from '../../stores/character'
import { useOutlineStore } from '../../stores/outline'
import { useStoryArcStore } from '../../stores/story-arc'
import { useWorldviewStore } from '../../stores/worldview'
import { useCharacterDrivenPlanStore } from '../../stores/character-driven-plan'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { db } from '../db/schema'
import {
  adoptGenerationNodeOutput,
  type GenerationNode,
  type PreparedGenerationNode,
} from '../generation/generation-node'
import {
  parseInspirationFragments,
} from '../inspiration/workspace'
import {
  parseAgentEventPayload,
  type AgentEvent,
  type AIConfig,
  type ChatMessage,
  type InspirationResultMode,
  type WorkspaceScope,
} from '../types'
import {
  adoptCharacterCopilotCandidate,
  parseCharacterCandidateDraft,
  prepareCharacterCopilot,
  type CharacterRosterSnapshot,
} from './character-copilot'
import {
  parseInspirationCandidateDraft,
  prepareInspirationCopilot,
  adoptRestoredInspirationCandidateV1,
  type InspirationWorkspaceSnapshot,
} from './inspiration-copilot'
import {
  adoptRestoredOutlineCandidate,
  parseOutlineCandidateDraft,
  prepareOutlineCopilot,
  resolveOutlineCopilotModeV1,
  runOutlineCreativeReliabilityV1,
  type OutlineCopilotMode,
  type OutlineCopilotSnapshot,
} from './outline-copilot'
import {
  adoptRestoredProseCandidate,
  parseProseCandidateDraft,
  prepareProseCopilot,
  resolveProseChapterTargetV1,
  runProseCreativeReliabilityV1,
  type ProseCopilotOperation,
  type ProseCopilotSnapshot,
} from './prose-copilot'
import {
  adoptRestoredStoryCoreCandidate,
  parseStoryCoreCandidateDraft,
  prepareStoryCoreCopilot,
  type StoryCoreCopilotSnapshot,
  type StoryCoreField,
} from './story-core-copilot'
import {
  adoptRestoredCreativeRulesCandidateV1,
  parseCreativeRulesCandidateDraftV1,
  prepareCreativeRulesCopilotV1,
  type CreativeRulesCopilotSnapshotV1,
  type CreativeRulesField,
} from './creative-rules-copilot'
import {
  adoptRestoredWorldviewFieldCandidate,
  parseWorldviewFieldCandidateDraft,
  prepareWorldviewFieldCopilot,
  type WorldviewAgentField,
  type WorldviewFieldOperationV1,
  type WorldviewFieldOutputBudgetV1,
  type WorldviewFieldCopilotSnapshot,
} from './worldview-field-copilot'
import {
  adoptRestoredStoryArcCandidate,
  parseStoryArcMutationRequestV1,
  prepareStoryArcCopilot,
  runStoryArcCreativeReliabilityV1,
  type StoryArcCopilotSnapshot,
  type StoryArcRequestKind,
  type StoryArcMutationRequestV1,
} from './story-arc-copilot'
import {
  adoptRestoredCharacterDrivenCandidateV1,
  parseCharacterDrivenCandidateDraftV1,
  prepareCharacterDrivenCopilotV1,
  type CharacterDrivenCopilotSnapshotV1,
} from './character-driven-copilot'
import {
  adoptRestoredCharacterRevisionCandidateV1,
  parseCharacterRevisionCandidateDraftV1,
  parseCharacterRevisionModelReplyV1,
  parseCharacterRevisionTaskInputV1,
  prepareCharacterRevisionCopilotV1,
  serializeCharacterRevisionCandidateV1,
  type CharacterRevisionCopilotSnapshotV1,
  type CharacterRevisionTaskInputV1,
} from './character-revision-copilot'
import {
  adoptRestoredCharacterSupplementCandidateV1,
  parseCharacterSupplementCandidateDraftV1,
  parseCharacterSupplementTaskInputV1,
  prepareCharacterSupplementCopilotV1,
  serializeCharacterSupplementCandidateV1,
  type CharacterSupplementCopilotSnapshotV1,
  type CharacterSupplementTaskInputV1,
} from './character-supplement-copilot'
import {
  adoptRestoredCharacterLifecycleCandidateV1,
  parseCharacterLifecycleCandidateV1,
  parseCharacterLifecycleTaskInputV1,
  prepareCharacterLifecycleCopilotV1,
  serializeCharacterLifecycleCandidateV1,
  type CharacterLifecycleSnapshotV1,
  type CharacterLifecycleTaskInputV1,
} from './character-lifecycle-copilot'
import {
  adoptRestoredStorylineProgressCandidateV1,
  parseStorylineProgressCandidateDraftV1,
  prepareStorylineProgressCopilotV1,
  type StorylineProgressCopilotSnapshotV1,
} from './storyline-progress-copilot'
import type {
  AgentContextEvidence,
} from './context-policy'
import type { AssembleContextResult } from '../registry/types'
import type { ContextGatewayExecutionV1 } from '../context-gateway/execution'
import type { AgentSkillExecutionBindingV1 } from '../types/agent-run'
import { executeAgentTool } from './tool-registry'
import { validateDomainCandidateCanon } from './canon-validator'
import { runBudgetedGenerationNode } from './team-execution'
import { outlineRulesRepairIssueTextV1 } from '../../i18n/outline-rules-repair'
import {
  AgentTeamBudgetExceededError,
  AgentTeamBudgetTracker,
  type AgentTeamBudgetEvidence,
} from './team-budget'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveScope,
} from '../workspace/scope'
import {
  DOMAIN_AGENT_IDS,
  resolveAgentSkillV1,
  type AgentSkillId,
  type DomainAgentId,
} from './skill-registry'
import {
  classifyRequestedDomainIdsV1,
  getMasterWorkflowV1,
  hasMasterFanOutPairV1,
  isMasterFanOutEnabledV1,
  selectMasterFanOutBatchV1,
  selectAgentSkillIdV1,
  selectMasterWorkflowV1,
  type MasterWorkflowSelectionV1,
} from './workflow-catalog'
import { createAgentSkillExecutionBindingV1 } from './execution-binding'
import { hashCanonicalValue } from './run/hash'
import { readAgentRunV1 } from './run/event-store'
import {
  assertWorkspaceContentRevisionFreshV1,
  captureWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../authoring/content-revision'
import type {
  MasterCandidateModelIdentityV1,
  MasterCandidateSemanticReviewArtifactV1,
} from './master-candidate-semantic-review'
import {
  creativeArtifactCanAdoptV1,
  type CreativeAssumptionV1,
  type CreativeArtifactV1,
} from './creative-reliability'
import {
  mergeProvisionalAssumptionsV1,
  type NarrativeBriefV1,
} from './narrative-brief'
import type { InformationBoundaryManifestV1 } from './information-boundary'
import type { StructuredOutputRunEvidenceV1 } from './structured-output-pipeline'
import { usePromptStore } from '../../stores/prompt'
import {
  freezePromptExecutionOptionsV1,
  requiresPromptInstructionResourceV1,
  parsePromptExecutionOptionsV1,
  resolvePromptExecutionInstructionLocaleV1,
  promptExecutionRequestForModuleV1,
  verifyPromptExecutionOptionsV1,
  type GovernedPromptModuleKeyV1,
  type PromptExecutionEvidenceV1,
  type PromptExecutionOptionsV1,
  type PromptExecutionRequestV1,
} from './prompt-execution'

export { DOMAIN_AGENT_IDS }
export type { DomainAgentId }

import type { AuthorLengthIntentV1 } from '../types/agent-run'
import type { WorldviewFieldPromptV2, WorldviewFieldCandidateMetadataV2 } from './worldview-field-v2-contract'

export interface MasterAgentTask {
  targetField?: WorldviewAgentField
  authorLengthIntent?: AuthorLengthIntentV1 | null
  worldviewFieldPromptV2?: WorldviewFieldPromptV2
  id: string
  agentId: DomainAgentId
  /** Every durable task freezes one exact current Skill identity. */
  skillId: AgentSkillId
  instruction: string
  /** Frozen author wording and planner interpretation; never used as target selectors. */
  requestContext?: { originalRequest: string; plannerInstruction: string }
  dependsOn: string[]
  /** 正文领域的显式叙事视角；缺省时正文不注入角色认知。 */
  perspectiveCharacterId?: number | null
  /** 灵感领域的显式碎片选择；缺省时由主 Agent 使用受限默认选择。 */
  inspirationFragmentIds?: string[]
  /** 角色驱动规划面板明确选择的方案；只允许 outline.character-driven。 */
  characterDrivenPlanId?: number
  /** 中途重规划面板冻结的角色变更、保护区、锚点与方案选择。 */
  characterRevisionRequest?: CharacterRevisionTaskInputV1
  /** 已有角色补全面板冻结的目标角色、字段闭集与剧情证据开关。 */
  historyKeywordRefineRequest?: HistoryKeywordRefineRequestV1
  historyKeywordContentRequest?: HistoryKeywordContentRequestV1
  historyKeywordSuggestionRequest?: HistoryKeywordSuggestionRequestV1
  historyEventRequest?: HistoryEventCreationRequestV1
  historyTextRequest?: HistoryTextRequestV1
  powerAuthoringRequest?: PowerAuthoringRequestV1
  characterSupplementRequest?: CharacterSupplementTaskInputV1
  /** 角色状态变化/退场冻结的目标状态与触发证据。 */
  characterLifecycleRequest?: CharacterLifecycleTaskInputV1
  /** 故事线进度映射固定的已写章节。 */
  storylineProgressChapterId?: number
  /** ARC-1: existing-arc transformations freeze operation and stable target ID. */
  storyArcMutationRequest?: StoryArcMutationRequestV1
  /** New formal plans freeze the selected PromptTemplate and run options here. */
  promptExecution?: PromptExecutionOptionsV1
  /** Enhanced detail uses fixed instructions; freeze their language and exact version. */
  proseInstructionLanguage?: ProseInstructionLanguageV1
  detailInstructionLanguage?: DetailInstructionLanguageV1
  storylineInstructionLanguage?: StorylineInstructionLanguageV1
}
export interface MasterAgentPlan {
  /** A proposal never authorizes production until explicitly confirmed. */
  phase?: 'proposal'
  summary: string
  tasks: MasterAgentTask[]
  /** Frozen workflow selected before the durable run is authorized. */
  workflow: MasterWorkflowSelectionV1
}

export interface MasterCandidateDependencyBindingV1 {
  taskId: string
  outputHash: string
  /** Binds the exact upstream author-editable candidate. */
  candidateHash: string
  /** Prevents a revised contract generation from joining another generation's output. */
  generation: number
  /** Present when the RunContract requires a fresh deterministic upstream receipt. */
  verificationReceiptHash?: string
}

export interface MasterCandidatePayload {
  worldviewFieldV2?: WorldviewFieldCandidateMetadataV2
  version: 1
  taskId: string
  agentId: DomainAgentId
  skillId: AgentSkillId
  /** Frozen Skill/Prompt/Tool identity for this formal candidate. */
  executionBinding?: AgentSkillExecutionBindingV1
  label: string
  contextSources: string[]
  contextEvidence?: AgentContextEvidence
  /** Durable Context Manifest identity frozen before candidate persistence. */
  contextManifestHash?: string
  /** Source revision vector used for stale detection when the target has Canon state. */
  contentRevision?: WorkspaceContentRevisionVectorV1
  teamBudgetEvidence?: AgentTeamBudgetEvidence
  baseSnapshot: unknown
  mode?: InspirationResultMode
  selectedFragmentIds?: string[]
  characterDrivenPlanId?: number
  characterRevisionRequest?: CharacterRevisionTaskInputV1
  historyKeywordRefineRequest?: HistoryKeywordRefineRequestV1
  historyKeywordContentRequest?: HistoryKeywordContentRequestV1
  historyKeywordSuggestionRequest?: HistoryKeywordSuggestionRequestV1
  historyEventRequest?: HistoryEventCreationRequestV1
  historyTextRequest?: HistoryTextRequestV1
  powerAuthoringRequest?: PowerAuthoringRequestV1
  characterSupplementRequest?: CharacterSupplementTaskInputV1
  characterLifecycleRequest?: CharacterLifecycleTaskInputV1
  outlineMode?: OutlineCopilotMode
  outlineParentId?: number | null
  storyArcKind?: StoryArcRequestKind
  storyArcMutationRequest?: StoryArcMutationRequestV1
  storyCoreField?: StoryCoreField
  creativeRulesField?: CreativeRulesField
  worldviewField?: WorldviewAgentField
  worldviewFieldOperation?: WorldviewFieldOperationV1
  worldviewFieldOutputBudget?: WorldviewFieldOutputBudgetV1
  storylineProgressChapterId?: number
  proseOperation?: ProseCopilotOperation
  proseOutlineNodeId?: number
  dependsOnTaskIds?: string[]
  /** Exact upstream candidates and receipts consumed by this task. */
  dependencyBindings?: MasterCandidateDependencyBindingV1[]
  workspaceScope?: AgentRunOwnerScopeV1
  runId?: number
  /** Durable run generation that produced this candidate. */
  runGeneration?: number
  runStepId?: string
  candidateHash?: string
  perspectiveCharacterId?: number | null
  /** Present on candidates covered by independent semantic review. */
  generator?: MasterCandidateModelIdentityV1
  semanticReview?: MasterCandidateSemanticReviewArtifactV1
  /** Present on candidates governed by the bounded creative-reliability policy. */
  creativeArtifact?: CreativeArtifactV1
  /** Structured-output evidence for governed structured output paths. */
  structuredOutputEvidence?: StructuredOutputRunEvidenceV1
  /** Prompt evidence for tasks that freeze a governed prompt execution. */
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  /** Per-run narrative drive derived only from already assembled registered sources. */
  narrativeBrief?: NarrativeBriefV1
  /** Prose-only immutable knowledge boundary used for local author revalidation. */
  informationBoundary?: InformationBoundaryManifestV1
}

export interface ExecutedMasterCandidate {
  payload: MasterCandidatePayload
  draft: string
  runtimeNode: GenerationNode<any, any, any>
  runtimeOutput: unknown
  /** Ephemeral exact-evidence inputs; durable runner persists them before candidate storage. */
  contextGatewayRuntime?: MasterContextGatewayRuntimeV1
}

export interface MasterContextGatewayPreparedV1 {
  execution: ContextGatewayExecutionV1
  assembled: AssembleContextResult
  renderedRequest: unknown
}

export interface MasterContextGatewayRuntimeV1 extends MasterContextGatewayPreparedV1 {
  rawResponse: unknown
}

export interface MasterAgentExecutionTrace {
  assertMayDispatch?: () => Promise<void>
  taskStarted?: (task: MasterAgentTask) => Promise<void>
  contextGatewayPrepared?: (
    task: MasterAgentTask,
    prepared: MasterContextGatewayPreparedV1,
  ) => Promise<void>
  modelCallRequested?: (task: MasterAgentTask, call: { callIndex: number; messages: ChatMessage[]; registeredContextEvidence?: AgentContextEvidence }) => Promise<void>
  modelCallReturned?: (task: MasterAgentTask, call: { callIndex: number; raw: string; result: ChatResult }) => Promise<void>
  modelCallUnavailable?: (task: MasterAgentTask, call: { callIndex: number; result: ChatResult; error: unknown }) => Promise<void>
  candidateReady?: (task: MasterAgentTask, candidate: ExecutedMasterCandidate) => Promise<void>
  taskFailed?: (task: MasterAgentTask, error: unknown) => Promise<void>
}

/** The durable hooks run at the raw boundary, before parsing or source checks.
 * A repair may keep the first candidate after a provider error, but it must not
 * turn a failed evidence write into a durable candidate or another paid call. */
function observeMasterRawModelV1<T extends { output: string }>(
  task: MasterAgentTask,
  runRaw: (messages: ChatMessage[], result?: ChatResult) => Promise<T>,
  trace?: MasterAgentExecutionTrace,
  registeredContextEvidence?: AgentContextEvidence,
) {
  let callIndex = 0
  let evidenceFailure: { error: unknown } | null = null
  const observe = async (hook: () => Promise<void> | undefined) => {
    try { await hook() } catch (error) { evidenceFailure = { error }; throw error }
  }
  const assertSaved = () => { if (evidenceFailure) throw evidenceFailure.error }
  return {
    assertSaved,
    runRaw: async (messages: ChatMessage[], suppliedResult?: ChatResult): Promise<T> => {
      assertSaved()
      const index = ++callIndex
      await observe(() => trace?.modelCallRequested?.(task, { callIndex: index, messages, registeredContextEvidence }))
      const result = withModelDispatchCheckV1(suppliedResult, trace?.assertMayDispatch) ?? {}
      let returned: T
      try { returned = await runRaw(messages, result) } catch (error) {
        await observe(() => trace?.modelCallUnavailable?.(task, { callIndex: index, result, error }))
        throw error
      }
      await observe(() => trace?.modelCallReturned?.(task, { callIndex: index, raw: returned.output, result }))
      return returned
    },
  }
}

interface PlannerDependencies {
  complete?: (messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>) => Promise<string>
}

export interface PinnedMasterAgentTaskV1 {
  targetField?: WorldviewAgentField
  authorLengthIntent?: AuthorLengthIntentV1 | null
  agentId: DomainAgentId
  skillId?: AgentSkillId
  instruction: string
  dependsOn?: string[]
  perspectiveCharacterId?: number | null
  inspirationFragmentIds?: string[]
  characterDrivenPlanId?: number
  characterRevisionRequest?: CharacterRevisionTaskInputV1
  historyKeywordRefineRequest?: HistoryKeywordRefineRequestV1
  historyKeywordContentRequest?: HistoryKeywordContentRequestV1
  historyKeywordSuggestionRequest?: HistoryKeywordSuggestionRequestV1
  historyEventRequest?: HistoryEventCreationRequestV1
  historyTextRequest?: HistoryTextRequestV1
  powerAuthoringRequest?: PowerAuthoringRequestV1
  characterSupplementRequest?: CharacterSupplementTaskInputV1
  characterLifecycleRequest?: CharacterLifecycleTaskInputV1
  storylineProgressChapterId?: number
  storyArcMutationRequest?: StoryArcMutationRequestV1
  proseInstructionLanguage?: ProseInstructionLanguageV1
  promptExecution?: PromptExecutionRequestV1
  id?: string
}

export interface MasterAgentReplanFailureV1 {
  taskId: string
  code: string
  category: string
  fingerprint: string
}

function governedPromptModuleForTaskV1(
  task: Pick<MasterAgentTask, 'agentId' | 'skillId' | 'instruction' | 'historyTextRequest'> & { promptExecution?: Pick<PromptExecutionOptionsV1, 'moduleKey'> },
): GovernedPromptModuleKeyV1 | null {
  const skill = resolveAgentSkillV1(task.agentId, task.skillId)
  if (skill.id === 'inspiration.prepare') return INSPIRATION_PREPARATION_MODULES[inspirationPreparationModeFromRequest(task.instruction)]
  if (skill.id === 'inspiration.reverse') {
    const mode = inspirationReverseModeFromRequest(task.instruction)
    if (mode) return mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
  }
  if (skill.executionMode === 'history-keyword-refine') return 'history.keyword-refine'
  if (skill.executionMode === 'history-keyword-content') return 'history.keyword-content'
  if (skill.executionMode === 'history-keyword-suggestions') return 'history.keyword-suggestions'
  if (skill.id === 'world-origin.history-event-refine') return 'history.event-refine'
  if (skill.executionMode === 'history-events') return 'history.timeline'
  if (skill.executionMode === 'history-text') return task.historyTextRequest?.field === 'joint' ? 'history.overview-calendar' : task.historyTextRequest?.field === 'eraSystem' ? 'history.calendar' : 'history.overview'
  if (skill.executionMode === 'worldview-field') return 'worldview.dimension'
  if (skill.executionMode === 'story-core') return 'story.generate'
  if (skill.executionMode === 'character-driven') return 'plot.character-driven'
  if (skill.executionMode === 'character-revision') return 'plot.character-revision'
  if (skill.executionMode === 'creative-rules') return 'rules.generate'
  if (task.agentId === 'character' && skill.executionMode === 'create') return 'character.generate'
  if (task.agentId === 'character' && skill.executionMode === 'supplement') return 'character.dimension'
  if (task.agentId === 'outline' && skill.executionMode === 'volumes') return 'outline.volume'
  if (task.agentId === 'outline' && skill.executionMode === 'chapters') return 'outline.chapter'
  if (task.agentId === 'outline' && skill.executionMode === 'auto' && (task.promptExecution?.moduleKey === 'outline.volume' || task.promptExecution?.moduleKey === 'outline.chapter')) return task.promptExecution.moduleKey
  return null
}

export function masterTaskInstructionLocaleV1(task: Pick<MasterAgentTask, 'promptExecution' | 'powerAuthoringRequest' | 'characterSupplementRequest' | 'characterLifecycleRequest' | 'detailInstructionLanguage' | 'storylineInstructionLanguage' | 'storyArcMutationRequest' | 'proseInstructionLanguage'>): LangCode | undefined {
  return task.promptExecution?.instructionLocale ?? task.powerAuthoringRequest?.instructionLanguage?.locale
    ?? task.characterSupplementRequest?.instructionLanguage?.locale ?? task.characterLifecycleRequest?.instructionLanguage?.locale
    ?? task.detailInstructionLanguage?.locale ?? task.storylineInstructionLanguage?.locale ?? task.storyArcMutationRequest?.instructionLanguage?.locale ?? task.proseInstructionLanguage?.locale
}

async function freezeMasterAgentPlanPromptsV1(plan: MasterAgentPlan, projectId: number, instructionLocale: LangCode,
  target: { scope?: AgentRunOwnerScopeV1; worldGroupId: number | null },
  activeTemplate: (moduleKey: GovernedPromptModuleKeyV1) => PromptTemplate = moduleKey => usePromptStore.getState().getActive(moduleKey, instructionLocale),
): Promise<MasterAgentPlan> {
  const tasks = await Promise.all(plan.tasks.map(async originalTask => {
    let task = originalTask
    if (task.agentId === 'inspiration' && resolveAgentSkillV1(task.agentId, task.skillId).id === 'inspiration.reverse'
      && !inspirationReverseModeFromRequest(task.instruction)) {
      const project = await db.projects.get(projectId)
      if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
      task = { ...task, instruction: masterGenerationTranslator(instructionLocale)('inspirationModePrefix', {
        mode: project.enableMultiWorld ? 'multiworld' : 'single', instruction: task.instruction,
      }) }
    }
    let expectedModuleKey = governedPromptModuleForTaskV1(task)
    if (!expectedModuleKey && task.agentId === 'outline' && resolveAgentSkillV1(task.agentId, task.skillId).executionMode === 'auto') {
      if (target.scope && !isWorkAgentRunScopeV1(target.scope)) throw new OutlineCopilotTargetErrorV1('workRequired')
      const scope = await resolveScope({ projectId, scope: target.scope })
      const nodes = await readOwnedRows<import('../types').OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
      const project = await db.projects.get(projectId)
      const worldGroupId = project?.enableMultiWorld ? target.worldGroupId : null
      const volumes = nodes.filter(node => node.type === 'volume' && node.parentId === null && (node.worldGroupId ?? null) === worldGroupId)
      expectedModuleKey = resolveOutlineCopilotModeV1(task.instruction, volumes, 'auto', instructionLocale) === 'volumes' ? 'outline.volume' : 'outline.chapter'
    }
    // Freeze character instructions independently of the author's active template.
    for (const key of ['characterSupplementRequest', 'characterLifecycleRequest'] as const) {
      const request = task[key]
      if (!request) continue
      const original = request.instructionLanguage
      if (original && original.locale !== instructionLocale) throw new Error('I18N_CHARACTER_FROZEN_LOCALE_MISMATCH')
      if (original) await assertCurrentCharacterInstructionLanguageV1(original)
      task = { ...task, [key]: { ...request, instructionLanguage: original ?? await captureCharacterInstructionLanguageV1(instructionLocale) } }
    }
    if (!expectedModuleKey) {
      if (task.agentId === 'prose' && ['prose.write', 'prose.generate', 'prose.continue'].includes(resolveAgentSkillV1(task.agentId, task.skillId).id)) {
        const original = task.proseInstructionLanguage === undefined ? undefined : parseProseInstructionLanguageV1(task.proseInstructionLanguage)
        if (original && original.locale !== instructionLocale) throw new ProseInstructionErrorV1('errorInvalid')
        if (original) await assertCurrentProseInstructionLanguageV1(original)
        task = { ...task, proseInstructionLanguage: original ?? await captureProseInstructionLanguageV1(instructionLocale) }
      }
      if (task.agentId === 'outline' && resolveAgentSkillV1(task.agentId, task.skillId).executionMode === 'story-arcs') {
        const mutation = parseStoryArcMutationRequestV1(task.storyArcMutationRequest ?? { operation: 'create' }), original = mutation.instructionLanguage
        if (original && original.locale !== instructionLocale) throw new StoryArcInstructionErrorV1('errorInvalid')
        if (original) await assertCurrentStoryArcInstructionLanguageV1(original)
        task = { ...task, storyArcMutationRequest: { ...mutation, instructionLanguage: original ?? await captureStoryArcInstructionLanguageV1(instructionLocale) } }
      }
      if (task.agentId === 'outline' && resolveAgentSkillV1(task.agentId, task.skillId).executionMode === 'storyline-progress') {
        await prepareProjectCopyLocale(instructionLocale)
        const original = task.storylineInstructionLanguage === undefined ? undefined : parseStorylineInstructionLanguageV1(task.storylineInstructionLanguage)
        if (original && original.locale !== instructionLocale) throw new Error('I18N_STORYLINE_FROZEN_LOCALE_MISMATCH')
        if (original) await assertCurrentStorylineInstructionLanguageV1(original)
        task = { ...task, storylineInstructionLanguage: original ?? await captureStorylineInstructionLanguageV1(instructionLocale) }
      }
      if (task.agentId === 'outline' && resolveAgentSkillV1(task.agentId, task.skillId).executionMode === 'details') {
        const original = task.detailInstructionLanguage === undefined ? undefined : parseDetailInstructionLanguageV1(task.detailInstructionLanguage)
        if (original && original.locale !== instructionLocale) throw new Error('I18N_DETAIL_FROZEN_LOCALE_MISMATCH')
        if (original) await assertCurrentEnhancedDetailInstructionLanguageV1(original)
        task = { ...task, detailInstructionLanguage: original ?? await captureEnhancedDetailInstructionLanguageV1(instructionLocale) }
      }
      if (task.powerAuthoringRequest) {
        const original = task.powerAuthoringRequest.instructionLanguage
        if (original && original.locale !== instructionLocale) throw new Error('I18N_POWER_FROZEN_LOCALE_MISMATCH')
        if (original) await assertCurrentPowerInstructionLanguageV1(original)
        task = { ...task, powerAuthoringRequest: { ...task.powerAuthoringRequest,
          instructionLanguage: original ?? await capturePowerInstructionLanguageV1(instructionLocale) } }
      }
      if (task.promptExecution !== undefined) {
        throw ((sfErrorP014) => new SfProjectCopyError("/source_db3a40f69893be481ab80057", `主 Agent 任务 ${sfErrorP014} 的 Skill 不允许携带 Prompt 执行选项。`, {p0: sfErrorP014}))(`${(task.id)}`)
      }
      return task
    }
    if (task.promptExecution) {
      const frozen = parsePromptExecutionOptionsV1(task.promptExecution, expectedModuleKey)
      await verifyPromptExecutionOptionsV1(frozen)
      if (requiresPromptInstructionResourceV1(expectedModuleKey)) {
        resolvePromptExecutionInstructionLocaleV1(frozen, instructionLocale)
        await assertCurrentOutlineRulesInstructionVersionV1(expectedModuleKey, instructionLocale, frozen.instructionResourceVersion!)
      }
      return { ...task, promptExecution: frozen }
    }
    const request = promptExecutionRequestForModuleV1(expectedModuleKey)
    return {
      ...task,
      promptExecution: await freezePromptExecutionOptionsV1({
        request,
        template: activeTemplate(expectedModuleKey),
        instructionLocale,
        ...(requiresPromptInstructionResourceV1(expectedModuleKey) ? { instructionResourceVersion: await captureOutlineRulesInstructionVersionV1(expectedModuleKey, instructionLocale) } : {}),
      }),
    }
  }))
  return { ...plan, tasks }
}

function extractJsonObject(text: string): Record<string, unknown> {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text)?.[1] ?? text
  const start = fenced.indexOf('{')
  const end = fenced.lastIndexOf('}')
  if (start < 0 || end < start) throw new SfProjectCopyError("/source_bd6819acf8aba870b779efa0", '主 Agent 没有返回任务计划 JSON。')
  const parsed = JSON5.parse(fenced.slice(start, end + 1)) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_9fcadabfc69aee7544378e35", '主 Agent 任务计划必须是对象。')
  }
  return parsed as Record<string, unknown>
}

function fallbackPlan(
  request: string,
  workflow = selectMasterWorkflowV1(request),
  locale: LangCode = 'zh-CN',
): MasterAgentPlan {
  const t = masterGenerationTranslator(locale)
  const tasks: MasterAgentTask[] = []
  const requested = classifyRequestedDomainIdsV1(request)
  const hasWorld = requested.has('world-origin')
  const hasCharacter = requested.has('character')
  const hasInspiration = requested.has('inspiration')
  const hasOutline = requested.has('outline')
  const hasProse = requested.has('prose')
  if (hasWorld) tasks.push({
    id: 'world-1',
    agentId: 'world-origin',
    skillId: selectAgentSkillIdV1('world-origin', request),
    instruction: request,
    dependsOn: [],
  })
  if (hasInspiration) tasks.push({
    id: 'inspiration-1',
    agentId: 'inspiration',
    skillId: selectAgentSkillIdV1('inspiration', request),
    instruction: request,
    dependsOn: [],
  })
  if (hasCharacter) tasks.push({
    id: 'character-1',
    agentId: 'character',
    skillId: selectAgentSkillIdV1('character', request),
    instruction: request,
    dependsOn: hasWorld ? ['world-1'] : [],
  })
  if (hasOutline) tasks.push({
    id: 'outline-1',
    agentId: 'outline',
    skillId: selectAgentSkillIdV1('outline', request),
    instruction: request,
    dependsOn: [
      ...(hasWorld ? ['world-1'] : []),
      ...(hasCharacter ? ['character-1'] : []),
    ],
  })
  if (hasProse) tasks.push({
    id: 'prose-1',
    agentId: 'prose',
    skillId: selectAgentSkillIdV1('prose', request),
    instruction: request,
    dependsOn: [
      ...(hasWorld ? ['world-1'] : []),
      ...(hasCharacter ? ['character-1'] : []),
      ...(hasOutline ? ['outline-1'] : []),
    ],
  })
  // Ambiguous or entirely negative requests never authorize a default write.
  return {
    summary: hasProse && hasOutline
      ? t('fallbackStaged')
      : tasks.length ? t('fallbackDispatch') : t('fallbackClarify'),
    tasks,
    workflow,
  }
}

function sanitizePlan(
  raw: Record<string, unknown>,
  request: string,
  workflow: MasterWorkflowSelectionV1,
  locale: LangCode = 'zh-CN',
): MasterAgentPlan {
  const t = masterGenerationTranslator(locale)
  const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : []
  const tasks: MasterAgentTask[] = []
  const ids = new Set<string>()
  const explicitlyRequested = classifyRequestedDomainIdsV1(request)
  let removedUnrequestedTask = false
  for (const item of rawTasks) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const source = item as Record<string, unknown>
    if (!DOMAIN_AGENT_IDS.includes(source.agentId as DomainAgentId)) continue
    const agentId = source.agentId as DomainAgentId
    // Model proposals cannot supply missing author intent. An unrecognized or
    // discussion-only request authorizes no domain, including in a language the
    // deterministic router does not yet support. Explicit pinned tasks use their
    // separate, validated author selection path.
    if (!explicitlyRequested.has(agentId)) {
      removedUnrequestedTask = true
      continue
    }
    const id = typeof source.id === 'string' && source.id.trim()
      ? source.id.trim().slice(0, 80)
      : `task-${tasks.length + 1}`
    if (ids.has(id)) continue
    ids.add(id)
    const instruction = typeof source.instruction === 'string' && source.instruction.trim()
      ? source.instruction.trim()
      : request
    const perspectiveCharacterId = source.perspectiveCharacterId === null
      ? null
      : Number.isInteger(source.perspectiveCharacterId) && Number(source.perspectiveCharacterId) > 0
        ? Number(source.perspectiveCharacterId)
        : undefined
    tasks.push({
      id,
      agentId,
      skillId: selectAgentSkillIdV1(agentId, instruction),
      instruction,
      requestContext: { originalRequest: request, plannerInstruction: instruction },
      dependsOn: Array.isArray(source.dependsOn)
        ? source.dependsOn.filter((value): value is string => typeof value === 'string')
        : [],
      ...(agentId === 'prose' && perspectiveCharacterId !== undefined ? { perspectiveCharacterId } : {}),
    })
  }
  if (!tasks.length) return fallbackPlan(request, workflow, locale)
  // A single task has no domain split to justify paraphrasing the author.
  // Preserve names, quantities, prohibitions and explicit targets verbatim:
  // the planner may have omitted them (or even selected another chapter).
  if (tasks.length === 1) {
    tasks[0].instruction = request
    tasks[0].skillId = selectAgentSkillIdV1(tasks[0].agentId, request)
  }
  const knownIds = new Set(tasks.map(task => task.id))
  tasks.forEach(task => {
    task.dependsOn = task.dependsOn.filter(id => id !== task.id && knownIds.has(id))
  })
  if (getMasterWorkflowV1(workflow).strategy === 'fan-out') {
    // Inspiration reverse only reads the author's saved fragments. A planner may
    // invent a semantic dependency on another generated candidate, but that
    // would destroy the independently verifiable leaf boundary.
    tasks.filter(task => task.agentId === 'inspiration').forEach(task => {
      task.dependsOn = []
    })
    if (!hasMasterFanOutPairV1(tasks)) return fallbackPlan(request, workflow, locale)
  }
  const outlineTaskIds = new Set(tasks
    .filter(task => task.agentId === 'outline')
    .map(task => task.id))
  const stagedProse = tasks.some(task => (
    task.agentId === 'prose'
    && (outlineTaskIds.size > 0 || task.dependsOn.some(id => outlineTaskIds.has(id)))
  ))
  let repeatedDomain = false
  const previousDomainTask = new Map<DomainAgentId, string>()
  for (const task of tasks) {
    const previous = previousDomainTask.get(task.agentId)
    if (previous) { task.dependsOn = [...new Set([...task.dependsOn, previous])]; repeatedDomain = true }
    previousDomainTask.set(task.agentId, task.id)
    if (stagedProse && task.agentId === 'prose') task.dependsOn = [...new Set([...task.dependsOn, ...outlineTaskIds])]
  }
  return {
    summary: stagedProse
      ? t('fallbackStaged')
      : removedUnrequestedTask
      ? t('sanitizedLimitedSummary')
      : typeof raw.summary === 'string' && raw.summary.trim()
      ? raw.summary.trim()
      : t('sanitizedDefaultSummary'),
    tasks,
    workflow: stagedProse || repeatedDomain ? { version: 1, workflowId: 'staged-author-confirmed', reasonCodes: ['multiple-explicit-domains'] } : workflow,
  }
}

async function bindLongformPlanTargetsV1(plan: MasterAgentPlan, input: { projectId: number; scope?: WorkspaceScope; worldGroupId: number | null }): Promise<MasterAgentPlan> {
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  for (const task of plan.tasks) {
    if (task.agentId !== 'character' || task.skillId !== 'character.supplement') continue
    const characters = await readOwnedRows<import('../types').Character>(scope, 'characters', { owner: 'world' })
    const affirmative = affirmativeAuthorActionsV1(task.instruction)
    const matches = characters.filter(character => character.name.trim() && affirmative.includes(character.name)
      && (character.isCrossWorld || (character.homeWorldGroupId ?? null) === input.worldGroupId))
    if (matches.length !== 1 || !matches[0].id) throw new SfProjectCopyError("/source_dddb7db39efcf10599eb3eb8", '补全已有角色需要明确一个角色姓名；请在对话中指定，避免误建或改错角色。')
    const character = matches[0]
    const mentions = (label: string, text: string) => label.split(/[/·(]/).some(part => part.length >= 2 && text.includes(part))
    const allowed = CHARACTER_DIMENSIONS.filter(dimension => !mentions(dimension.label, task.instruction) || mentions(dimension.label, affirmative))
    const explicit = allowed.filter(dimension => mentions(dimension.label, affirmative))
    const dimensions = (explicit.length ? explicit : allowed.filter(dimension => !String(character[dimension.key] ?? '').trim())).map(dimension => dimension.key)
    if (!dimensions.length) throw ((sfErrorP013) => new SfProjectCopyError("/source_bf3e3e61fa94c371b0344737", `${sfErrorP013} 已有完整字段，请明确要调整的维度。`, {p0: sfErrorP013}))(`${(character.name)}`)
    task.characterSupplementRequest = { characterId: character.id!, dimensions, useEvidence: true }
  }
  return plan
}

export async function createMasterAgentPlan(input: {
  instructionLocale?: LangCode
  projectId: number
  scope?: AgentRunOwnerScopeV1
  worldGroupId: number | null
  request: string
  conversationId?: number
  planningOnly?: boolean
  freeDiscussion?: boolean
  discussionSource?: 'none' | 'worldview' | 'characters' | 'story-core'
  readOnlyDiscussion?: boolean
  budget?: AgentTeamBudgetTracker
  signal?: AbortSignal
  pinnedTask?: PinnedMasterAgentTaskV1
  beforeModelDispatch?: () => Promise<void>
}, dependencies: PlannerDependencies = {}): Promise<MasterAgentPlan> {
  const instructionLocale = resolvePromptExecutionInstructionLocaleV1(undefined, input.instructionLocale === undefined ? getLang() : input.instructionLocale)
  input = { ...input, ...(input.scope ? { scope: { ...input.scope } } : {}),
    ...(input.pinnedTask ? { pinnedTask: structuredClone(input.pinnedTask) } : {}) }
  let pinnedOutlineTemplates: Partial<Record<'outline.volume' | 'outline.chapter', PromptTemplate>> | undefined
  let pinnedTemplate: { moduleKey: GovernedPromptModuleKeyV1; template: PromptTemplate } | undefined
  let pinnedTemplateFailure: { cause: unknown } | undefined
  if (input.pinnedTask && input.pinnedTask.promptExecution?.selection === undefined) {
    try {
      const skillId = input.pinnedTask.skillId ?? selectAgentSkillIdV1(input.pinnedTask.agentId, input.request.trim())
      const moduleKey = input.pinnedTask.promptExecution?.moduleKey
        ?? (skillId === 'world-origin.worldview-field.v2' ? 'worldview.dimension' : governedPromptModuleForTaskV1({ ...input.pinnedTask, skillId }))
      if (input.pinnedTask.agentId === 'outline' && resolveAgentSkillV1('outline', skillId).executionMode === 'auto') {
        pinnedOutlineTemplates = { 'outline.volume': structuredClone(usePromptStore.getState().getActive('outline.volume', 'zh-CN')),
          'outline.chapter': structuredClone(usePromptStore.getState().getActive('outline.chapter', 'zh-CN')) }
      }
      // Freeze the active identity/body before resources yield. Builtins are
      // resolved into the captured language later; author templates stay literal.
      if (moduleKey) pinnedTemplate = { moduleKey, template: structuredClone(usePromptStore.getState().getActive(moduleKey, 'zh-CN')) }
    } catch (cause) { pinnedTemplateFailure = { cause } }
  }
  const pinnedTemplateFor = (moduleKey: GovernedPromptModuleKeyV1) => {
    if (pinnedTemplateFailure) throw pinnedTemplateFailure.cause
    if ((moduleKey === 'outline.volume' || moduleKey === 'outline.chapter') && pinnedOutlineTemplates?.[moduleKey]) return resolveBuiltinPrompt(pinnedOutlineTemplates[moduleKey]!, instructionLocale)
    return pinnedTemplate?.moduleKey === moduleKey ? resolveBuiltinPrompt(pinnedTemplate.template, instructionLocale)
      : usePromptStore.getState().getActive(moduleKey, instructionLocale)
  }
  await prepareBuiltinPromptLocale(instructionLocale)
  await prepareMasterGenerationLocale(instructionLocale)
  const mt = masterGenerationTranslator(instructionLocale)
  if (input.freeDiscussion && input.pinnedTask) throw new SfProjectCopyError("/source_090852f8b7ae56d08169ab19", '自由讨论不能同时绑定执行任务。')
  const request = input.request.trim()
  if (request.length < 2) throw new SfProjectCopyError("/source_4d3754a7ac4ab8987f2b2469", '请至少输入 2 个字符的创作要求。')
  const workflow = selectMasterWorkflowV1(request)
  if (input.pinnedTask) {
    const pinned = input.pinnedTask
    if (input.scope && !isWorkAgentRunScopeV1(input.scope) && (pinned.agentId !== 'world-origin' || !['world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine'].includes(pinned.skillId ?? ''))) throw new SfProjectCopyError("/source_8ce1b1db71fe71c99bfe24b6", 'World 作者入口只开放固定历史任务。')
    const pinnedSkillId = pinned.skillId ?? selectAgentSkillIdV1(pinned.agentId, request)
    if (pinnedSkillId === 'world-origin.worldview-field.v2') {
      const { parseWorldviewFieldTaskV2, freezeWorldviewFieldPromptV2 } = await import('./worldview-field-v2-contract')
      const allowed = ['id','agentId','skillId','instruction','dependsOn','targetField','authorLengthIntent','promptExecution']
      if (Object.keys(pinned).some(key => !allowed.includes(key)) || pinned.agentId !== 'world-origin'
        || !Object.prototype.hasOwnProperty.call(pinned,'authorLengthIntent') || !pinned.targetField
        || pinned.dependsOn?.length) throw new SfProjectCopyError("/source_b12cbf49a889f3ebfc1fefb1", '世界基座 V2 仅接受严格单字段固定任务和作者篇幅意图（自动为 null）。')
      const task = await parseWorldviewFieldTaskV2({ id:pinned.id ?? 'world-origin-targeted', agentId:'world-origin',
        skillId:pinnedSkillId, instruction:pinned.instruction.trim(), dependsOn:[], targetField:pinned.targetField,
        authorLengthIntent:pinned.authorLengthIntent,
        worldviewFieldPromptV2:await freezeWorldviewFieldPromptV2(pinnedTemplateFor('worldview.dimension'),
          pinned.promptExecution ?? {version:1,moduleKey:'worldview.dimension'},
          instructionLocale === 'zh-CN' ? undefined : instructionLocale) })
      return {summary:mt('pinnedWorldSummary'),tasks:[task],
        workflow:{version:1,workflowId:'single-domain-direct',reasonCodes:['single-explicit-domain']}}
    }
    if (pinned.authorLengthIntent !== undefined || pinned.targetField !== undefined) throw new SfProjectCopyError("/source_d7f88dd0808799a7a1c1590d", '旧 Skill 不能借用世界基座 V2 任务字段。')

    if (pinned.agentId !== 'inspiration' && pinned.inspirationFragmentIds !== undefined) {
      throw new SfProjectCopyError("/source_60328aa9b6b33486cd0059fb", '只有灵感领域任务可以固定灵感碎片。')
    }
    if (
      pinned.characterDrivenPlanId !== undefined
      && (
        pinned.agentId !== 'outline'
        || pinnedSkillId !== 'outline.character-driven'
        || !Number.isInteger(pinned.characterDrivenPlanId)
        || pinned.characterDrivenPlanId < 1
      )
    ) throw new SfProjectCopyError("/source_92683d5c0d4b99717d2cba0a", '只有角色驱动大纲 Skill 可以固定角色驱动方案。')
    if (pinnedSkillId === 'outline.character-driven' && pinned.characterDrivenPlanId === undefined) {
      throw new SfProjectCopyError("/source_e605293a37896f914cf0f7e8", '角色驱动大纲 Skill 必须固定角色驱动方案。')
    }
    if (
      pinned.characterRevisionRequest !== undefined
      && (pinned.agentId !== 'outline' || pinnedSkillId !== 'outline.character-revision')
    ) throw new SfProjectCopyError("/source_5c80c1587dacf28c248934ef", '只有角色中途重规划 Skill 可以固定角色变更请求。')
    if (pinnedSkillId === 'outline.character-revision' && pinned.characterRevisionRequest === undefined) {
      throw new SfProjectCopyError("/source_6e581d0b446ded289867c67e", '角色中途重规划 Skill 必须固定角色变更请求。')
    }
    if (
      pinned.characterSupplementRequest !== undefined
      && (pinned.agentId !== 'character' || pinnedSkillId !== 'character.supplement')
    ) throw new SfProjectCopyError("/source_42a60c97595b81cfe1fa517c", '只有角色补全 Skill 可以固定角色补全请求。')
    if (pinnedSkillId === 'character.supplement' && pinned.characterSupplementRequest === undefined) {
      throw new SfProjectCopyError("/source_6236e0c32321092003a4ddc5", '角色补全 Skill 必须固定角色补全请求。')
    }
    if (
      pinned.characterLifecycleRequest !== undefined
      && (pinned.agentId !== 'character' || pinnedSkillId !== 'character.lifecycle')
    ) throw new SfProjectCopyError("/source_4f7a85eb633d645a875f0918", '只有角色状态 Skill 可以固定生命周期请求。')
    if (pinnedSkillId === 'character.lifecycle' && pinned.characterLifecycleRequest === undefined) {
      throw new SfProjectCopyError("/source_fff6af4bdb6033068f25bc40", '角色状态 Skill 必须固定生命周期请求。')
    }
    if (
      pinned.storylineProgressChapterId !== undefined
      && (pinned.agentId !== 'outline' || pinnedSkillId !== 'outline.storyline-progress')
    ) throw new SfProjectCopyError("/source_8c1eed964c697c341f528e22", '只有故事线进度 Skill 可以固定映射章节。')
    if (pinnedSkillId === 'outline.storyline-progress') {
      const chapterId = pinned.storylineProgressChapterId
      if (typeof chapterId !== 'number' || !Number.isInteger(chapterId) || chapterId < 1) {
        throw new SfProjectCopyError("/source_80bbac5830d21fbeb24f3806", '故事线进度 Skill 必须固定已写章节 ID。')
      }
    }
    if (
      pinned.storyArcMutationRequest !== undefined
      && (pinned.agentId !== 'outline' || pinnedSkillId !== 'outline.story-arcs')
    ) throw new SfProjectCopyError("/source_8828cdddb03bc874e5dda0a2", '只有故事线 Skill 可以固定既有故事线变换请求。')
    if ((pinned.powerAuthoringRequest !== undefined) !== (pinned.agentId === 'world-origin' && pinnedSkillId === 'world-origin.power-authoring')) throw new SfProjectCopyError("/source_7287cfc2266c2922b64d0091", '力量 Skill 必须固定唯一力量目标，其他 Skill 不得携带力量请求。')
    if ((pinned.historyTextRequest !== undefined) !== (pinned.agentId === 'world-origin' && pinnedSkillId === 'world-origin.history-text')) throw new SfProjectCopyError("/source_cbcaeb06fb73779b2d8ab40b", '历史文本 Skill 必须固定字段，其他 Skill 不得携带历史请求。')
    if ((pinned.historyKeywordRefineRequest !== undefined) !== (pinned.agentId === 'world-origin' && pinnedSkillId === 'world-origin.history-keyword-refine')) throw new SfProjectCopyError("/source_ef6b40f219f45485faebd230", '关键词推荐 Skill 必须固定建议草稿身份。')
    if ((pinned.historyKeywordContentRequest !== undefined) !== (pinned.agentId === 'world-origin' && pinnedSkillId === 'world-origin.history-keyword-content')) throw new SfProjectCopyError("/source_ef6b40f219f45485faebd230", '关键词推荐 Skill 必须固定建议草稿身份。')
    if ((pinned.historyKeywordSuggestionRequest !== undefined) !== (pinned.agentId === 'world-origin' && pinnedSkillId === 'world-origin.history-keyword-suggestions')) throw new SfProjectCopyError("/source_ef6b40f219f45485faebd230", '关键词推荐 Skill 必须固定建议草稿身份。')
    const historyKeywordRefineRequest = pinned.historyKeywordRefineRequest === undefined ? undefined : parseHistoryKeywordRefineRequestV1(pinned.historyKeywordRefineRequest)
    const historyKeywordContentRequest = pinned.historyKeywordContentRequest === undefined ? undefined : parseHistoryKeywordContentRequestV1(pinned.historyKeywordContentRequest)
    const historyKeywordSuggestionRequest = pinned.historyKeywordSuggestionRequest === undefined ? undefined : parseHistoryKeywordSuggestionRequestV1(pinned.historyKeywordSuggestionRequest)
    if ((pinned.historyEventRequest !== undefined) !== (pinned.agentId === 'world-origin' && ['world-origin.history-events', 'world-origin.history-event-refine'].includes(pinnedSkillId))) throw new SfProjectCopyError("/source_f5d6c4bad552cef948616ccf", '事件 Skill 必须固定本次草稿身份，其他 Skill 不得携带事件请求。')
    const historyEventRequest = pinned.historyEventRequest === undefined ? undefined : parseHistoryEventCreationRequestV1(pinned.historyEventRequest)
    if (historyEventRequest && (pinnedSkillId === 'world-origin.history-event-refine') !== (historyEventRequest.mode === 'refine')) throw new SfProjectCopyError("/source_d8caec741a6fabce9228e74d", '事件创建与原记录完善须匹配本次固定Skill。')
    const historyTextRequest = pinned.historyTextRequest === undefined ? undefined : parseHistoryTextRequestV1(pinned.historyTextRequest)
    const powerAuthoringRequest = pinned.powerAuthoringRequest === undefined ? undefined : parsePowerAuthoringRequestV1(pinned.powerAuthoringRequest)
    const characterRevisionRequest = pinned.characterRevisionRequest === undefined
      ? undefined
      : parseCharacterRevisionTaskInputV1(pinned.characterRevisionRequest)
    const characterSupplementRequest = pinned.characterSupplementRequest === undefined
      ? undefined
      : parseCharacterSupplementTaskInputV1(pinned.characterSupplementRequest)
    const characterLifecycleRequest = pinned.characterLifecycleRequest === undefined
      ? undefined
      : parseCharacterLifecycleTaskInputV1(pinned.characterLifecycleRequest)
    if (pinned.proseInstructionLanguage !== undefined && (pinned.agentId !== 'prose' || !['prose.write', 'prose.generate', 'prose.continue'].includes(pinnedSkillId))) throw new ProseInstructionErrorV1('errorInvalid')
    const proseInstructionLanguage = pinned.proseInstructionLanguage === undefined ? undefined : parseProseInstructionLanguageV1(pinned.proseInstructionLanguage)
    const storyArcMutationRequest = pinned.storyArcMutationRequest === undefined
      ? undefined
      : parseStoryArcMutationRequestV1(pinned.storyArcMutationRequest)
    const instruction = pinned.instruction.trim()
    const task: MasterAgentTask = {
      id: pinned.id ?? `${pinned.agentId}-targeted`,
      agentId: pinned.agentId,
      skillId: pinnedSkillId,
      instruction,
      dependsOn: [...new Set(pinned.dependsOn ?? [])],
      ...(pinned.perspectiveCharacterId !== undefined
        ? { perspectiveCharacterId: pinned.perspectiveCharacterId }
        : {}),
      ...(pinned.inspirationFragmentIds !== undefined
        ? { inspirationFragmentIds: [...new Set(pinned.inspirationFragmentIds)].slice(0, 24) }
        : {}),
      ...(pinned.characterDrivenPlanId !== undefined
        ? { characterDrivenPlanId: pinned.characterDrivenPlanId }
        : {}),
      ...(historyKeywordRefineRequest !== undefined ? { historyKeywordRefineRequest } : {}),
      ...(historyKeywordContentRequest !== undefined ? { historyKeywordContentRequest } : {}),
      ...(historyKeywordSuggestionRequest !== undefined ? { historyKeywordSuggestionRequest } : {}),
      ...(historyEventRequest !== undefined ? { historyEventRequest } : {}),
      ...(historyTextRequest !== undefined ? { historyTextRequest } : {}),
      ...(powerAuthoringRequest !== undefined ? { powerAuthoringRequest } : {}),
      ...(characterRevisionRequest !== undefined
        ? { characterRevisionRequest }
        : {}),
      ...(characterSupplementRequest !== undefined
        ? { characterSupplementRequest }
        : {}),
      ...(characterLifecycleRequest !== undefined
        ? { characterLifecycleRequest }
        : {}),
      ...(pinned.storylineProgressChapterId !== undefined
        ? { storylineProgressChapterId: pinned.storylineProgressChapterId }
        : {}),
      ...(storyArcMutationRequest !== undefined ? { storyArcMutationRequest } : {}),
      ...(proseInstructionLanguage !== undefined ? { proseInstructionLanguage } : {}),
    }
    const expectedPromptModule = governedPromptModuleForTaskV1({ ...task, ...(pinned.promptExecution ? { promptExecution: pinned.promptExecution } : {}) })
    if (pinned.promptExecution !== undefined) {
      if (!expectedPromptModule || pinned.promptExecution.moduleKey !== expectedPromptModule) {
        throw new SfProjectCopyError("/source_c65c46ed4f5992ec7b6b7544", '固定任务的 Prompt 模块与 Agent Skill 不一致。')
      }
      task.promptExecution = await freezePromptExecutionOptionsV1({
        request: pinned.promptExecution,
        instructionLocale,
        ...(requiresPromptInstructionResourceV1(expectedPromptModule) ? { instructionResourceVersion: await captureOutlineRulesInstructionVersionV1(expectedPromptModule, instructionLocale) } : {}),
        ...(pinned.promptExecution.selection === undefined
          ? { template: pinnedTemplateFor(expectedPromptModule) }
          : {}),
      })
    }
    if (expectedPromptModule?.startsWith('history.')) await prepareHistoryGenerationLocale(instructionLocale)
    return freezeMasterAgentPlanPromptsV1({
      summary: expectedPromptModule?.startsWith('history.') ? historyGenerationTranslator(instructionLocale)('masterPinnedSummary') : pinned.agentId === 'inspiration'
        ? mt('pinnedInspirationSummary')
        : mt('pinnedGenericSummary'),
      tasks: [task],
      workflow,
    }, input.projectId, instructionLocale, { scope: input.scope, worldGroupId: input.worldGroupId }, pinnedTemplateFor)
  }
  if (input.scope && !isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError("/source_e3cd527b9a5bdae767076f64", 'World 历史入口必须绑定具体历史任务。')
  const planningOnly = input.freeDiscussion || input.planningOnly || /(?:先|只)(?:聊|讨论|梳理|确认)|(?:暂时|先)?(?:不要|别|不)(?:生成|创作|执行|开始)/.test(request)
  if (!planningOnly && getMasterWorkflowV1(workflow).planner === 'skip') {
    return freezeMasterAgentPlanPromptsV1(await bindLongformPlanTargetsV1(fallbackPlan(request, workflow, instructionLocale), { ...input, scope: input.scope }), input.projectId, instructionLocale, { scope: input.scope, worldGroupId: input.worldGroupId })
  }
  const config = resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: AGENT_ROLE_CATEGORIES.orchestrator },
  ).config
  const status = await executeAgentTool('read_work_status', {
    projectId: input.projectId,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    provider: config.provider,
    model: config.model,
    locale: instructionLocale,
  })
  const planningScope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const requestedDomains = classifyRequestedDomainIdsV1(request)
  if (planningOnly && !input.freeDiscussion && !input.readOnlyDiscussion && requestedDomains.size === 1
    && requestedDomains.has('prose') && !/讨论|聊聊|比较|分析|解释/.test(request)) {
    const [nodes, chapters] = await Promise.all([
      readOwnedRows<import('../types').OutlineNode>(planningScope, 'outlineNodes', { owner: 'work' }),
      readOwnedRows<import('../types').Chapter>(planningScope, 'chapters', { owner: 'work' }),
    ])
    try {
      resolveProseChapterTargetV1(request, nodes, chapters, input.worldGroupId,
        selectAgentSkillIdV1('prose', request) === 'prose.continue' ? 'continue' : 'generate')
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      // Empty works still use the author-confirmed minimal start plan below.
      if (!reason.startsWith('还没有正文的保存位置')) {
        return { phase: 'proposal', tasks: [], workflow, summary: ((p0) => formatProjectCopyText(instructionLocale, '/source_41dda729ff944b31bd2c2927', `${p0} 你可以从任意已有的空白章节开始，不必先写完前面的章节或补齐世界、角色、细纲。`, { p0 }))(`${(reason)}`) }
      }
    }
  }
  const history = input.conversationId == null ? [] : await readPlanningConversationEvents(input.conversationId, planningScope)
  const conversationText = buildLongformPlanningDialogueV1(history, instructionLocale)
  const toolName = input.freeDiscussion ? { worldview: 'read_worldview', characters: 'read_characters', 'story-core': 'read_story_core' }[input.discussionSource as 'worldview' | 'characters' | 'story-core'] : undefined
  const reference = toolName ? await executeAgentTool(toolName, {
    projectId: input.projectId, scope: planningScope, worldGroupId: input.worldGroupId,
    provider: config.provider, model: config.model, locale: instructionLocale,
  }) : null
  if (reference && !reference.ok) throw new Error(reference.error || mt('referenceFailed'))
  const messages = buildMasterPlannerMessagesV1(instructionLocale, {
    readOnlyDiscussion: Boolean(input.readOnlyDiscussion), planningOnly: Boolean(planningOnly), freeDiscussion: Boolean(input.freeDiscussion),
    request, conversationText, status,
    pendingCandidateText: input.readOnlyDiscussion || input.freeDiscussion ? buildPendingCandidateDiscussionV1(history, instructionLocale) : '',
    discussionSource: input.discussionSource, referenceContent: reference?.content,
  })
  const maxOutputTokens = input.freeDiscussion ? 8192 : 1800
  let reservation: ReturnType<AgentTeamBudgetTracker['reserveCall']> | null = null
  let settled = false
  try {
    reservation = input.budget?.reserveCall({
      label: mt(input.freeDiscussion ? 'freeCall' : 'plannerCall'),
      messages,
      maxOutputTokens,
    }) ?? null
    const output = dependencies.complete
      ? await dependencies.complete(messages)
      : await chat(messages, config, {
          category: 'agent.orchestrator',
          projectId: input.projectId,
          transportConversation: input.conversationId == null ? undefined : { kind: 'planner', id: input.conversationId },
          // B10d：整卷/全书计划可能要枚举大量逐章任务，任务规划调用的 wire 输出
          // 不再注入固定 1,800 配额（旧配额会在长计划上截断并退回确定性小计划，
          // 形成事实上的章数上限）；由已核实的模型服务容量安排输出，
          // 自由讨论同样不叠加内部应答上限。
          configOverrides: {
            ...(input.freeDiscussion ? { maxTokens: config.maxTokens } : {}),
            temperature: input.freeDiscussion ? config.temperature : 0.2,
          },
          contextOverflowPolicy: 'reject',
          ...(input.beforeModelDispatch && { transportRetryPolicy: 'none' as const }),
        }, input.signal, input.beforeModelDispatch ? { beforeModelDispatch: input.beforeModelDispatch } : undefined)
    if (reservation) {
      input.budget!.settleCall(reservation, output)
      settled = true
    }
    if (input.signal?.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_968c484484a241c3c427c0ac', '已停止本轮会谈'))
    if (input.freeDiscussion) {
      if (!output.trim()) throw new SfProjectCopyError("/source_4198a81d424ef7315d8f0aea", '模型未返回内容，请检查配置后重试。')
      return { phase: 'proposal', summary: output.trim(), tasks: [], workflow }
    }
    // Some compatible providers answer conversation turns in prose. Preserve
    // that answer as read-only; never infer executable tasks from free text.
    if (planningOnly && output.trim() && !/[{[]/.test(output) && !output.includes('```')) {
      return { phase: 'proposal', summary: output.trim(), tasks: [], workflow }
    }
    const raw = extractJsonObject(output)
    if (input.readOnlyDiscussion || !affirmativeAuthorActionsV1(request).trim()) {
      return { phase: 'proposal', summary: typeof raw.summary === 'string' && raw.summary.trim() ? raw.summary.trim() : mt('readOnlySummary'), tasks: [], workflow }
    }
    if (planningOnly && Array.isArray(raw.tasks) && raw.tasks.length === 0) {
      return { phase: 'proposal', summary: typeof raw.summary === 'string' && raw.summary.trim() ? raw.summary.trim() : mt('clarifySummary'), tasks: [], workflow }
    }
    const sanitized = sanitizePlan(raw, request, workflow, instructionLocale)
    const proposal = planningOnly ? await prepareLongformStartProposalV1(sanitized, planningScope, input.worldGroupId, instructionLocale) : sanitized
    const plan = await freezeMasterAgentPlanPromptsV1(await bindLongformPlanTargetsV1(proposal, { ...input, scope: input.scope }), input.projectId, instructionLocale, { scope: input.scope, worldGroupId: input.worldGroupId })
    return planningOnly ? { ...plan, phase: 'proposal' } : plan
  } catch (error) {
    if (reservation && !settled) input.budget!.settleFailedCall(reservation)
    if (error instanceof AgentTeamBudgetExceededError) throw error
    if (input.signal?.aborted) throw error
    if (planningOnly) throw error
    console.warn('[master-agent] 计划模型失败，使用确定性路由降级：', error)
    return freezeMasterAgentPlanPromptsV1(await bindLongformPlanTargetsV1(fallbackPlan(request, workflow, instructionLocale), { ...input, scope: input.scope }), input.projectId, instructionLocale, { scope: input.scope, worldGroupId: input.worldGroupId })
  }
}

export function collectMasterAgentAffectedTaskIdsV1(
  plan: MasterAgentPlan,
  rootTaskIds: readonly string[],
): Set<string> {
  const affected = new Set(rootTaskIds)
  let changed = true
  while (changed) {
    changed = false
    for (const task of plan.tasks) {
      if (!affected.has(task.id) && task.dependsOn.some(dependency => affected.has(dependency))) {
        affected.add(task.id)
        changed = true
      }
    }
  }
  return affected
}

/**
 * Produces a bounded plan patch. Task identity, Skill, perspective and workflow
 * stay code-owned; the model may only adjust instructions/dependencies inside
 * the failed branch selected by the durable runner.
 */
export async function createMasterAgentReplanV1(input: {
  projectId: number
  plan: MasterAgentPlan
  failures: readonly MasterAgentReplanFailureV1[]
  budget: AgentTeamBudgetTracker
  signal?: AbortSignal
}, dependencies: PlannerDependencies = {}): Promise<MasterAgentPlan> {
  input = { ...input, plan: structuredClone(input.plan), failures: structuredClone(input.failures) }
  if (!input.failures.length) throw new SfProjectCopyError("/source_95276d838a5a85e2eafc1f19", '主 Agent 重规划缺少失败证据。')
  const knownTaskIds = new Set(input.plan.tasks.map(task => task.id))
  if (input.failures.some(failure => !knownTaskIds.has(failure.taskId))) {
    throw new SfProjectCopyError("/source_a46fe6924f0e5705270bcc74", '主 Agent 重规划失败证据引用了未知任务。')
  }
  const affected = collectMasterAgentAffectedTaskIdsV1(
    input.plan,
    input.failures.map(failure => failure.taskId),
  )
  const locales = new Set(input.plan.tasks.filter(task => affected.has(task.id))
    .map(task => masterTaskInstructionLocaleV1(task) ?? 'zh-CN'))
  if (locales.size !== 1) throw new Error('I18N_MASTER_MIXED_FROZEN_LOCALES')
  const locale = [...locales][0]
  await prepareHistoryGenerationLocale(locale)
  const t = historyGenerationTranslator(locale)
  const config = resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: AGENT_ROLE_CATEGORIES.orchestrator },
  ).config
  const messages = [{
    role: 'system' as const,
    content: t('masterReplanSystem', { example: JSON.stringify({ summary: t('masterReplanReasonExample'), tasks: [{ id: t('masterReplanTaskExample'), instruction: t('masterReplanInstructionExample'), dependsOn: [] }] }) }),
  }, {
    role: 'user' as const,
    content: [
      t('masterReplanPlan', { plan: JSON.stringify(input.plan) }),
      t('masterReplanAllowed', { tasks: JSON.stringify([...affected]) }),
      t('masterReplanFailures', { failures: JSON.stringify(input.failures) }),
    ].join('\n\n'),
  }]
  const reservation = input.budget.reserveCall({
    label: t('masterReplanCall'),
    messages,
    maxOutputTokens: 1_200,
  })
  let settled = false
  try {
    const output = dependencies.complete
      ? await dependencies.complete(messages)
      : await chat(messages, config, {
          category: 'agent.orchestrator.replan',
          projectId: input.projectId,
          // B10d：整卷/全书运行失败时受影响下游任务可能很多，重规划补丁不再
          // 受固定 1,200 输出配额截断；按连接配置执行，预留仍是会计预测。
          configOverrides: { temperature: 0.1 },
          contextOverflowPolicy: 'reject',
        }, input.signal)
    input.budget.settleCall(reservation, output)
    settled = true
    const raw = extractJsonObject(output)
    const patches = Array.isArray(raw.tasks) ? raw.tasks : []
    const byId = new Map(input.plan.tasks.map(task => [task.id, task]))
    let changed = false
    for (const value of patches) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue
      const patch = value as Record<string, unknown>
      if (typeof patch.id !== 'string' || !affected.has(patch.id)) continue
      const task = byId.get(patch.id)!
      const instruction = typeof patch.instruction === 'string'
        ? patch.instruction.trim()
        : ''
      const dependsOn = Array.isArray(patch.dependsOn)
        ? [...new Set(patch.dependsOn.filter((item): item is string => (
            typeof item === 'string' && item !== task.id && knownTaskIds.has(item)
          )))]
        : task.dependsOn
      if (!instruction) continue
      if (instruction !== task.instruction || JSON.stringify(dependsOn) !== JSON.stringify(task.dependsOn)) {
        byId.set(task.id, { ...task, instruction, dependsOn })
        changed = true
      }
    }
    if (!changed) throw new SfProjectCopyError("/source_676f5c17dfec8109640a2999", '主 Agent 重规划没有产生受限范围内的有效变化。')
    const plan: MasterAgentPlan = {
      ...input.plan,
      summary: typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : `${input.plan.summary}（已根据失败证据有限重规划）`,
      tasks: input.plan.tasks.map(task => byId.get(task.id)!),
    }
    topologicalTasks(plan)
    return plan
  } catch (error) {
    if (!settled) input.budget.settleFailedCall(reservation)
    throw error
  }
}

function topologicalTasks(plan: MasterAgentPlan): MasterAgentTask[] {
  const byId = new Map(plan.tasks.map(task => [task.id, task]))
  const done = new Set<string>()
  const result: MasterAgentTask[] = []
  while (result.length < plan.tasks.length) {
    const available = plan.tasks.filter(task => (
      !done.has(task.id) && task.dependsOn.every(id => done.has(id) || !byId.has(id))
    ))
    if (!available.length) throw new SfProjectCopyError("/source_4c2bdf24e8339a4d6918e921", '主 Agent 任务计划包含循环依赖。')
    available.forEach(task => {
      result.push(task)
      done.add(task.id)
    })
  }
  return result
}

export interface ExecuteMasterAgentPlanInput {
  projectId: number
  scope?: AgentRunOwnerScopeV1
  worldGroupId: number | null
  plan: MasterAgentPlan
  budget?: AgentTeamBudgetTracker
  signal?: AbortSignal
  completedTaskOutputs?: Readonly<Record<string, string>>
  completedTaskAssumptions?: Readonly<Record<string, readonly CreativeAssumptionV1[]>>
  /**
   * Tasks whose candidates have crossed the author-confirmation boundary and
   * have been committed to Canon.  `staged-author-confirmed` uses this set as
   * an execution barrier; persisted candidate output alone is not authority.
   */
  authorConfirmedTaskIds?: readonly string[]
  /** Ephemeral, caller-authorized connection freeze; never persisted in the plan or RunContract. */
  taskConfigOverrides?: Readonly<Record<string, AIConfig>>
  storyCoreModelAuthority?: import('./story-core-copilot').StoryCoreCopilotInput['modelAuthority']
  storyArcModelAuthority?: import('./story-arc-copilot').StoryArcModelAuthorityV1
  characterLifecycleModelAuthority?: import('./character-lifecycle-copilot').CharacterLifecycleModelAuthorityV1
  executionTrace?: MasterAgentExecutionTrace
  onTask?: (
    task: MasterAgentTask,
    status: 'running' | 'completed' | 'failed',
    error?: string,
  ) => void | Promise<void>
}

function scopeRuntimeAssumptionsV1(
  taskId: string,
  assumptions: readonly CreativeAssumptionV1[],
): CreativeAssumptionV1[] {
  return mergeProvisionalAssumptionsV1(assumptions).map(assumption => ({
    ...assumption,
    id: assumption.id.startsWith(`${taskId}:`) ? assumption.id : `${taskId}:${assumption.id}`,
    derivedFrom: [...new Set([`candidate:${taskId}`, ...assumption.derivedFrom])],
  }))
}

async function attachMasterTaskRequestContextV1(
  prepared: { prepared: PreparedGenerationNode; promptExecutionEvidence?: PromptExecutionEvidenceV1 },
  task: MasterAgentTask,
): Promise<void> {
  if (!task.requestContext) return
  const locale = masterTaskInstructionLocaleV1(task) ?? 'zh-CN'
  await prepareHistoryGenerationLocale(locale)
  const t = historyGenerationTranslator(locale)
  prepared.prepared.messages.push({
    role: 'user',
    content: [
      t('masterPlannerHeader'),
      task.requestContext.plannerInstruction,
      t('masterAuthorHeader'),
      task.requestContext.originalRequest,
      t('masterTaskHeader'),
      task.instruction,
      t('masterTaskBoundary'),
    ].join('\n'),
  })
  // The frozen template is unchanged. Evidence binds the actual request,
  // including the author context frozen in this task's plan hash.
  if (prepared.promptExecutionEvidence) {
    prepared.promptExecutionEvidence.renderedPromptHash = await hashCanonicalValue(prepared.prepared.messages)
  }
}

async function executeSequentialMasterAgentPlan(
  input: ExecuteMasterAgentPlanInput,
  runtime: { requiredFutureModelCalls?: number } = {},
): Promise<ExecutedMasterCandidate[]> {
  const scope = input.scope ? await resolveAgentRunOwnerScopeV1(input.scope) : await resolveScope({ projectId: input.projectId })
  const candidates: ExecutedMasterCandidate[] = []
  const outputs = new Map<string, string>()
  const runtimeAssumptions = new Map<string, CreativeAssumptionV1[]>()
  const contextProfiles = useAIConfigStore.getState().agentContextProfiles
  const budget = input.budget ?? new AgentTeamBudgetTracker('service-capacity')
  for (const [taskId, output] of Object.entries(input.completedTaskOutputs ?? {})) {
    if (output.trim()) outputs.set(taskId, output)
  }
  for (const [taskId, assumptions] of Object.entries(input.completedTaskAssumptions ?? {})) {
    runtimeAssumptions.set(taskId, scopeRuntimeAssumptionsV1(taskId, assumptions))
  }
  const orderedTasks = topologicalTasks(input.plan)
  const stagedAuthorConfirmed = input.plan.workflow.workflowId === 'staged-author-confirmed'
  const authorConfirmedTaskIds = new Set(input.authorConfirmedTaskIds ?? [])
  for (let taskIndex = 0; taskIndex < orderedTasks.length; taskIndex += 1) {
    const task = orderedTasks[taskIndex]
    const instructionLocale = masterTaskInstructionLocaleV1(task)
    const repairIssueMessage = instructionLocale === undefined ? undefined : (issue: Parameters<typeof outlineRulesRepairIssueTextV1>[1], error?: Parameters<typeof outlineRulesRepairIssueTextV1>[2]) => outlineRulesRepairIssueTextV1(instructionLocale, issue, error)
    if (outputs.has(task.id)) continue
    if (
      stagedAuthorConfirmed
      && task.dependsOn.some(taskId => !authorConfirmedTaskIds.has(taskId))
    ) continue
    if (input.signal?.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    await input.executionTrace?.taskStarted?.(task)
    await input.onTask?.(task, 'running')
    try {
      let assertModelEvidenceSaved = () => {}
      const contentRevision = await captureWorkspaceContentRevisionV1({
        scope,
        worldGroupId: input.worldGroupId,
      })
      for (const taskId of task.dependsOn) {
        if (!outputs.get(taskId)?.trim()) {
          throw ((sfErrorP012, sfErrorP1) => new SfProjectCopyError("/source_6324037ccc9fa6b458a11645", `主 Agent 任务 ${sfErrorP012} 缺少依赖输出 ${sfErrorP1}。`, {p0: sfErrorP012, p1: sfErrorP1}))(`${(task.id)}`, `${(taskId)}`)
        }
      }
      // A staged downstream task must re-read author-confirmed Canon through
      // its registered Context Gateway.  Candidate prose and provisional
      // assumptions remain lineage evidence, never downstream context.
      const upstream = stagedAuthorConfirmed
        ? ''
        : task.dependsOn
            .map(id => outputs.get(id))
            .filter((value): value is string => Boolean(value?.trim()))
            .join('\n\n')
      const inheritedAssumptions = stagedAuthorConfirmed
        ? []
        : mergeProvisionalAssumptionsV1(
            ...task.dependsOn.map(id => runtimeAssumptions.get(id) ?? []),
          )
      const skill = resolveAgentSkillV1(task.agentId, task.skillId)
      const executionBinding = createAgentSkillExecutionBindingV1(skill)
      const contextProfile = contextProfiles[skill.contextTaskKind]
      const budgetSnapshot = budget.snapshot()
      const pendingGenerationCalls = runtime.requiredFutureModelCalls
        ?? orderedTasks.slice(taskIndex).filter(item => (
          !outputs.has(item.id)
          && (
            !stagedAuthorConfirmed
            || item.dependsOn.every(taskId => authorConfirmedTaskIds.has(taskId))
          )
        )).length
      const contextCompressionRuntime = {
        budget,
        requiredFutureModelCalls: pendingGenerationCalls
          + Math.max(0, budgetSnapshot.maxCanonRetries - budgetSnapshot.canonRetries),
      }
      if (task.agentId === 'world-origin' && ['history-text', 'history-events', 'history-keyword-suggestions', 'history-keyword-content', 'history-keyword-refine'].includes(skill.executionMode)) {
        if (skill.executionMode === 'history-text') {
          if (!task.historyTextRequest) throw new SfProjectCopyError("/source_041d99b64e984be635dec981", '历史任务缺少固定字段。')
          const prepared = await prepareHistoryTextCopilotV1({ projectId: input.projectId, scope, worldGroupId: input.worldGroupId,
            request: task.historyTextRequest, authorRequest: task.instruction, promptExecution: task.promptExecution, contextProfile, configOverride: input.taskConfigOverrides?.[task.id], signal: input.signal })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, { execution: prepared.contextGatewayExecution, assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage, node: { ...prepared.node,
            run: async messages => parseHistoryTextOutputV1((await observed.runRaw(messages)).output, prepared.snapshot.request, false) },
            prepared: prepared.prepared, budget, callLabel: historyGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('masterTextCall'), maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({ payload: { version: 1, taskId: task.id, agentId: task.agentId, skillId: skill.id as AgentSkillId, executionBinding,
            label: prepared.label, contextSources: prepared.contextSources, contextEvidence: prepared.contextEvidence, baseSnapshot: prepared.snapshot,
            workspaceScope: scope, historyTextRequest: task.historyTextRequest, promptExecutionEvidence: prepared.promptExecutionEvidence, dependsOnTaskIds: task.dependsOn, generator: prepared.modelIdentity },
            draft, runtimeNode: prepared.node, runtimeOutput: result.output, contextGatewayRuntime: { execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages, rawResponse: result.output } })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'history-events') {
          if (!task.historyEventRequest) throw new SfProjectCopyError("/source_041d99b64e984be635dec981", '历史任务缺少固定字段。')
          const prepared = await prepareHistoryEventsCopilotV1({ projectId: input.projectId, scope, worldGroupId: input.worldGroupId,
            request: task.historyEventRequest, authorRequest: task.instruction, promptExecution: task.promptExecution, contextProfile, configOverride: input.taskConfigOverrides?.[task.id], signal: input.signal })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, { execution: prepared.contextGatewayExecution, assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage, node: { ...prepared.node,
            run: async messages => parseHistoryEventCandidatesV1((await observed.runRaw(messages)).output, prepared.snapshot.request, false) },
            prepared: prepared.prepared, budget, callLabel: historyGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('masterEventsCall'), maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({ payload: { version: 1, taskId: task.id, agentId: task.agentId, skillId: skill.id as AgentSkillId, executionBinding,
            label: prepared.label, contextSources: prepared.contextSources, contextEvidence: prepared.contextEvidence, baseSnapshot: prepared.snapshot,
            workspaceScope: scope, historyEventRequest: task.historyEventRequest, promptExecutionEvidence: prepared.promptExecutionEvidence, dependsOnTaskIds: task.dependsOn, generator: prepared.modelIdentity },
            draft, runtimeNode: prepared.node, runtimeOutput: result.output, contextGatewayRuntime: { execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages, rawResponse: result.output } })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'history-keyword-suggestions') {
          if (!task.historyKeywordSuggestionRequest) throw new SfProjectCopyError("/source_041d99b64e984be635dec981", '历史任务缺少固定字段。')
          const prepared = await prepareHistoryKeywordSuggestionsCopilotV1({ projectId: input.projectId, scope, worldGroupId: input.worldGroupId,
            request: task.historyKeywordSuggestionRequest, authorRequest: task.instruction, promptExecution: task.promptExecution, contextProfile, configOverride: input.taskConfigOverrides?.[task.id], signal: input.signal })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, { execution: prepared.contextGatewayExecution, assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage, node: { ...prepared.node,
            run: async messages => parseHistoryKeywordSuggestionsV1((await observed.runRaw(messages)).output, prepared.snapshot.request, false) },
            prepared: prepared.prepared, budget, callLabel: historyGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('masterSuggestionsCall'), maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({ payload: { version: 1, taskId: task.id, agentId: task.agentId, skillId: skill.id as AgentSkillId, executionBinding,
            label: prepared.label, contextSources: prepared.contextSources, contextEvidence: prepared.contextEvidence, baseSnapshot: prepared.snapshot,
            workspaceScope: scope, historyKeywordSuggestionRequest: task.historyKeywordSuggestionRequest, promptExecutionEvidence: prepared.promptExecutionEvidence, dependsOnTaskIds: task.dependsOn, generator: prepared.modelIdentity },
            draft, runtimeNode: prepared.node, runtimeOutput: result.output, contextGatewayRuntime: { execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages, rawResponse: result.output } })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'history-keyword-content') {
          if (!task.historyKeywordContentRequest) throw new SfProjectCopyError("/source_041d99b64e984be635dec981", '历史任务缺少固定字段。')
          const prepared = await prepareHistoryKeywordContentCopilotV1({ projectId: input.projectId, scope, worldGroupId: input.worldGroupId,
            request: task.historyKeywordContentRequest, authorRequest: task.instruction, promptExecution: task.promptExecution, contextProfile, configOverride: input.taskConfigOverrides?.[task.id], signal: input.signal })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, { execution: prepared.contextGatewayExecution, assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage, node: { ...prepared.node,
            run: async messages => parseHistoryKeywordContentV1((await observed.runRaw(messages)).output, prepared.snapshot.request, false) },
            prepared: prepared.prepared, budget, callLabel: historyGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('masterContentCall'), maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({ payload: { version: 1, taskId: task.id, agentId: task.agentId, skillId: skill.id as AgentSkillId, executionBinding,
            label: prepared.label, contextSources: prepared.contextSources, contextEvidence: prepared.contextEvidence, baseSnapshot: prepared.snapshot,
            workspaceScope: scope, historyKeywordContentRequest: task.historyKeywordContentRequest, promptExecutionEvidence: prepared.promptExecutionEvidence, dependsOnTaskIds: task.dependsOn, generator: prepared.modelIdentity },
            draft, runtimeNode: prepared.node, runtimeOutput: result.output, contextGatewayRuntime: { execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages, rawResponse: result.output } })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'history-keyword-refine') {
          if (!task.historyKeywordRefineRequest) throw new SfProjectCopyError("/source_041d99b64e984be635dec981", '历史任务缺少固定字段。')
          const prepared = await prepareHistoryKeywordRefineCopilotV1({ projectId: input.projectId, scope, worldGroupId: input.worldGroupId,
            request: task.historyKeywordRefineRequest, authorRequest: task.instruction, promptExecution: task.promptExecution, contextProfile, configOverride: input.taskConfigOverrides?.[task.id], signal: input.signal })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, { execution: prepared.contextGatewayExecution, assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage, node: { ...prepared.node,
            run: async messages => parseHistoryKeywordRefineCandidateV1((await observed.runRaw(messages)).output, prepared.snapshot.request, false) },
            prepared: prepared.prepared, budget, callLabel: historyGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('masterContentCall'), maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({ payload: { version: 1, taskId: task.id, agentId: task.agentId, skillId: skill.id as AgentSkillId, executionBinding,
            label: prepared.label, contextSources: prepared.contextSources, contextEvidence: prepared.contextEvidence, baseSnapshot: prepared.snapshot,
            workspaceScope: scope, historyKeywordRefineRequest: task.historyKeywordRefineRequest, promptExecutionEvidence: prepared.promptExecutionEvidence, dependsOnTaskIds: task.dependsOn, generator: prepared.modelIdentity },
            draft, runtimeNode: prepared.node, runtimeOutput: result.output, contextGatewayRuntime: { execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages, rawResponse: result.output } })
          outputs.set(task.id, draft)

        }
      } else {
        if (!isWorkAgentRunScopeV1(scope)) throw new SfProjectCopyError("/source_a269505e2a5ea89c563d6809", 'World 历史运行不能执行作品 Skill。')
      if (task.agentId === 'world-origin') {
        if (skill.executionMode === 'worldview-field') {
          const prepared = await prepareWorldviewFieldCopilot({
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            supplementalContext: upstream,
            routingCategory: `${AGENT_ROLE_CATEGORIES['world-origin']}.worldview-field`,
            contextProfile,
            contextCompressionRuntime,
            configOverride: input.taskConfigOverrides?.[task.id],
            promptExecution: task.promptExecution,
            signal: input.signal,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          if (prepared.contextGatewayExecution) {
            await input.executionTrace?.contextGatewayPrepared?.(task, {
              execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled,
              renderedRequest: prepared.prepared.messages,
            })
          }
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: prepared.node,
            prepared: prepared.prepared,
            budget,
            callLabel: worldFieldGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('call_label'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
          })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              worldviewField: prepared.targetField,
              worldviewFieldOperation: prepared.input.mode,
              worldviewFieldOutputBudget: prepared.input.outputBudget,
              workspaceScope: scope,
              dependsOnTaskIds: task.dependsOn,
              generator: prepared.modelIdentity,
              structuredOutputEvidence: result.structuredOutputEvidence,
              promptExecutionEvidence: prepared.promptExecutionEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
            ...(prepared.contextGatewayExecution ? {
              contextGatewayRuntime: {
                execution: prepared.contextGatewayExecution,
                assembled: prepared.input.assembled,
                renderedRequest: prepared.prepared.messages,
                rawResponse: result.structuredOutputEvidence ?? result.output,
              },
            } : {}),
          })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'power-authoring') {
          if (!task.powerAuthoringRequest) throw new SfProjectCopyError("/source_7b5d330217ca4c8d8bb069be", '力量任务缺少固定目标。')
          const prepared = await preparePowerAuthoringCopilotV1({ projectId: input.projectId, scope, worldGroupId: input.worldGroupId,
            request: task.powerAuthoringRequest, authorRequest: task.instruction, contextProfile, configOverride: input.taskConfigOverrides?.[task.id], signal: input.signal })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, { execution: prepared.contextGatewayExecution, assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage, node: { ...prepared.node,
            run: async messages => parsePowerAuthoringCandidateV1((await observed.runRaw(messages)).output, prepared.snapshot, false) },
            prepared: prepared.prepared, budget, callLabel: powerTranslator(task.powerAuthoringRequest.instructionLanguage?.locale ?? 'zh-CN')('generation_callLabel'), maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({ payload: { version: 1, taskId: task.id, agentId: task.agentId, skillId: skill.id as AgentSkillId, executionBinding,
            label: prepared.label, contextSources: prepared.contextSources, contextEvidence: prepared.contextEvidence, baseSnapshot: prepared.snapshot,
            workspaceScope: scope, powerAuthoringRequest: task.powerAuthoringRequest, dependsOnTaskIds: task.dependsOn, generator: prepared.modelIdentity },
            draft, runtimeNode: prepared.node, runtimeOutput: result.output, contextGatewayRuntime: { execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled, renderedRequest: prepared.prepared.messages, rawResponse: result.output } })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'story-core') {
          const modelAuthority = input.storyCoreModelAuthority
          await modelAuthority?.assertMayDispatch()
          const prepared = await prepareStoryCoreCopilot({
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            supplementalContext: upstream,
            routingCategory: `${AGENT_ROLE_CATEGORIES['world-origin']}.story-core`,
            contextProfile,
            contextCompressionRuntime,
            promptExecution: task.promptExecution,
            signal: input.signal,
            modelAuthority,
          }, {
            observeModel: input.executionTrace?.modelCallRequested ? (send, messages) => {
              const observed = observeMasterRawModelV1(task, async (rendered, result) => ({ output: await send(rendered, result!) }), input.executionTrace)
              assertModelEvidenceSaved = observed.assertSaved
              return observed.runRaw(messages).then(reply => reply.output)
            } : undefined,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          if (prepared.contextGatewayExecution) {
            await input.executionTrace?.contextGatewayPrepared?.(task, {
              execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled,
              renderedRequest: prepared.prepared.messages,
            })
          }
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: prepared.node,
            prepared: prepared.prepared,
            budget,
            callLabel: masterGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('storyCallLabel'),
            // Accounting forecast from the prepared copilot (author-explicit
            // limit or capacity-derived budget) — never a dispatch cap. The
            // old non-null generationOverrides read silently became undefined
            // (NaN reservation, bypassing the budget gate) once dispatch
            // stopped carrying the capacity projection as an explicit quota.
            maxOutputTokens: prepared.outputForecastTokens,
          })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              storyCoreField: prepared.targetField,
              workspaceScope: scope,
              dependsOnTaskIds: task.dependsOn,
              generator: prepared.modelIdentity,
              structuredOutputEvidence: result.structuredOutputEvidence,
              promptExecutionEvidence: prepared.promptExecutionEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
            ...(prepared.contextGatewayExecution ? {
              contextGatewayRuntime: {
                execution: prepared.contextGatewayExecution,
                assembled: prepared.input.assembled,
                renderedRequest: prepared.prepared.messages,
                rawResponse: result.structuredOutputEvidence ?? result.output,
              },
            } : {}),
          })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'creative-rules') {
          const prepared = await prepareCreativeRulesCopilotV1({
            ...(task.promptExecution ? { promptExecution: task.promptExecution } : {}),
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            supplementalContext: upstream,
            routingCategory: `${AGENT_ROLE_CATEGORIES['world-origin']}.creative-rules`,
            contextProfile,
            contextCompressionRuntime,
            signal: input.signal,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          const observed = observeMasterRawModelV1(task, async (messages, result) => ({ output: await prepared.runRaw(messages, result) }),
            input.executionTrace, prepared.contextEvidence)
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: { ...prepared.node, run: async messages => parseCreativeRulesCandidateDraftV1((await observed.runRaw(messages)).output) },
            prepared: prepared.prepared,
            budget,
            callLabel: outlineRulesGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('callRules'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
          })
          observed.assertSaved()
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              creativeRulesField: prepared.targetField,
              ...(prepared.promptExecutionEvidence ? { promptExecutionEvidence: prepared.promptExecutionEvidence } : {}),
              workspaceScope: scope,
              dependsOnTaskIds: task.dependsOn,
              generator: prepared.modelIdentity,
              structuredOutputEvidence: result.structuredOutputEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
          })
          outputs.set(task.id, draft)
        } else {
          throw ((sfErrorP011) => new SfProjectCopyError("/source_32a7245f3d81dc0dc216060f", `主 Agent 不支持世界领域 Skill ${sfErrorP011}；请使用已登记的字段、故事核心或创作规则入口。`, {p0: sfErrorP011}))(`${(skill.id)}`)
        }
      } else if (task.agentId === 'character') {
        if (skill.executionMode === 'lifecycle') {
          if (!task.characterLifecycleRequest) throw new SfProjectCopyError("/source_70b2be603da99748706825a5", '角色状态任务缺少冻结目标与证据。')
          const prepared = await prepareCharacterLifecycleCopilotV1({
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            request: task.characterLifecycleRequest,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            contextProfile,
            signal: input.signal,
            modelAuthority: input.characterLifecycleModelAuthority,
          }, {
            observeModel: input.executionTrace?.modelCallRequested ? (send, messages) => {
              const observed = observeMasterRawModelV1(task, async (rendered, result) => ({ output: await send(rendered, result!) }), input.executionTrace)
              assertModelEvidenceSaved = observed.assertSaved
              return observed.runRaw(messages).then(reply => reply.output)
            } : undefined,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, {
            execution: prepared.contextGatewayExecution,
            assembled: prepared.input.assembled,
            renderedRequest: prepared.prepared.messages,
          })
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: prepared.node,
            prepared: prepared.prepared,
            budget,
            callLabel: characterAuthoringTranslator(task.characterLifecycleRequest.instructionLanguage?.locale ?? 'zh-CN')('generation_callLifecycle'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
          })
          const draft = serializeCharacterLifecycleCandidateV1(result.output, prepared.snapshot)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              workspaceScope: scope,
              characterLifecycleRequest: task.characterLifecycleRequest,
              dependsOnTaskIds: task.dependsOn,
              generator: prepared.modelIdentity,
              structuredOutputEvidence: result.structuredOutputEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
            contextGatewayRuntime: {
              execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled,
              renderedRequest: prepared.prepared.messages,
              rawResponse: result.structuredOutputEvidence ?? result.output,
            },
          })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'supplement') {
          if (!task.characterSupplementRequest) throw new SfProjectCopyError("/source_e0ba1bb7a72979c23eb164fe", '角色补全任务缺少固定目标与字段。')
          const request = task.characterSupplementRequest
          const prepared = await prepareCharacterSupplementCopilotV1({
            promptExecution: task.promptExecution,
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            request,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            routingCategory: `${AGENT_ROLE_CATEGORIES.character}.supplement`,
            contextProfile,
            contextCompressionRuntime,
            signal: input.signal,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          if (prepared.contextGatewayExecution) {
            await input.executionTrace?.contextGatewayPrepared?.(task, {
              execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled,
              renderedRequest: prepared.prepared.messages,
            })
          }
          const observed = observeMasterRawModelV1(task, async (messages, result) => ({ output: await prepared.runRaw(messages, result) }), input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: { ...prepared.node, run: async messages => parseCharacterSupplementCandidateDraftV1((await observed.runRaw(messages)).output, request) },
            prepared: prepared.prepared,
            budget,
            callLabel: characterAuthoringTranslator(task.characterSupplementRequest.instructionLanguage?.locale ?? 'zh-CN')('generation_callSupplement'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
          })
          const draft = serializeCharacterSupplementCandidateV1(
            result.output,
            task.characterSupplementRequest,
          )
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              workspaceScope: scope,
              characterSupplementRequest: task.characterSupplementRequest,
              ...(prepared.promptExecutionEvidence ? { promptExecutionEvidence: prepared.promptExecutionEvidence } : {}),
              dependsOnTaskIds: task.dependsOn,
              generator: prepared.modelIdentity,
              structuredOutputEvidence: result.structuredOutputEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
            ...(prepared.contextGatewayExecution ? {
              contextGatewayRuntime: {
                execution: prepared.contextGatewayExecution,
                assembled: prepared.input.assembled,
                renderedRequest: prepared.prepared.messages,
                rawResponse: result.structuredOutputEvidence ?? result.output,
              },
            } : {}),
          })
          outputs.set(task.id, draft)
        } else {
          const prepared = await prepareCharacterCopilot({
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            supplementalContext: upstream,
            routingCategory: AGENT_ROLE_CATEGORIES.character,
            contextProfile,
            contextCompressionRuntime,
            promptExecution: task.promptExecution,
            signal: input.signal,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          if (prepared.contextGatewayExecution) {
            await input.executionTrace?.contextGatewayPrepared?.(task, {
              execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled,
              renderedRequest: prepared.prepared.messages,
            })
          }
          const observed = observeMasterRawModelV1(task, async (messages, result) => ({ output: await prepared.runRaw(messages, result) }), input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: { ...prepared.node, run: async messages => parseCharacterCandidateDraft((await observed.runRaw(messages)).output) },
            prepared: prepared.prepared,
            budget,
            callLabel: masterGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('characterCallLabel'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
          })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: masterUITranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('characterCandidateLabel'),
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              workspaceScope: scope,
              dependsOnTaskIds: task.dependsOn,
              generator: prepared.modelIdentity,
              structuredOutputEvidence: result.structuredOutputEvidence,
              promptExecutionEvidence: prepared.promptExecutionEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
            ...(prepared.contextGatewayExecution ? {
              contextGatewayRuntime: {
                execution: prepared.contextGatewayExecution,
                assembled: prepared.input.assembled,
                renderedRequest: prepared.prepared.messages,
                rawResponse: result.structuredOutputEvidence ?? result.output,
              },
            } : {}),
          })
          outputs.set(task.id, draft)
        }
      } else if (task.agentId === 'inspiration') {
        const workspace = (await readOwnedRows<any>(
          scope,
          'inspirationWorkspaces',
          { owner: 'work' },
        ))[0]
        const availableFragmentIds = new Set(
          parseInspirationFragments(workspace?.fragments).map(fragment => fragment.id),
        )
        const requestedFragmentIds = task.inspirationFragmentIds
        const selectedFragmentIds = (requestedFragmentIds?.length
          ? [...new Set(requestedFragmentIds)].filter(id => availableFragmentIds.has(id))
          : parseInspirationFragments(workspace?.fragments)
              .map(fragment => fragment.id))
        if (!selectedFragmentIds.length) throw new SfProjectCopyError("/source_51e9d309f1364a5c149b267a", '项目尚无已保存的灵感碎片。')
        if (requestedFragmentIds?.length && selectedFragmentIds.length !== requestedFragmentIds.length) {
          throw new SfProjectCopyError("/source_d99182fd66225c6a70c43af7", '固定的灵感碎片已变化，请重新选择后生成。')
        }
        const prepared = await prepareInspirationCopilot({
          projectId: input.projectId,
          scope,
          selectedFragmentIds,
          authorRequest: task.instruction,
          skillId: skill.id as AgentSkillId,
          routingCategory: AGENT_ROLE_CATEGORIES.inspiration,
          contextProfile,
          promptExecution: task.promptExecution,
          contextCompressionRuntime,
          signal: input.signal,
        })
        await attachMasterTaskRequestContextV1(prepared, task)
        const observed = observeMasterRawModelV1(task, async (messages, result) => ({ output: await prepared.runRaw(messages, result) }),
          input.executionTrace, prepared.contextEvidence)
        const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
          node: { ...prepared.node, run: async messages => parseInspirationCandidateDraft((await observed.runRaw(messages)).output, prepared.mode) },
          prepared: prepared.prepared,
          budget,
          callLabel: masterGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('inspirationCallLabel'),
          maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
        })
        observed.assertSaved()
        const draft = JSON.stringify(result.output, null, 2)
        candidates.push({
          payload: {
            version: 1,
            taskId: task.id,
            agentId: task.agentId,
            skillId: skill.id as AgentSkillId,
            executionBinding,
            label: masterUITranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')(skill.id === 'inspiration.prepare' ? 'inspirationPreparationCandidate' : 'inspirationReverseCandidate'),
            promptExecutionEvidence: task.promptExecution ? prepared.promptExecutionEvidence : undefined,
            contextSources: prepared.contextSources,
            contextEvidence: prepared.contextEvidence,
            baseSnapshot: prepared.snapshot,
            workspaceScope: scope,
            mode: prepared.mode,
            selectedFragmentIds,
            dependsOnTaskIds: task.dependsOn,
            generator: prepared.modelIdentity,
            structuredOutputEvidence: result.structuredOutputEvidence,
          },
          draft,
          runtimeNode: prepared.node,
          runtimeOutput: result.output,
        })
        outputs.set(task.id, draft)
      } else if (task.agentId === 'outline') {
        if (skill.executionMode === 'details') {
          const prepared = await prepareDetailedOutlineAuthoringV1({ projectId: input.projectId, scope, worldGroupId: input.worldGroupId, authorRequest: task.instruction, signal: input.signal, instructionLanguage: task.detailInstructionLanguage })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, { execution: prepared.assembled.contextGatewayExecution, assembled: prepared.assembled, renderedRequest: prepared.prepared.messages })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const startedAt = Date.now()
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage, node: { ...prepared.node, run: async messages => (await observed.runRaw(messages)).output }, prepared: prepared.prepared, budget, callLabel: detailGenerationTranslatorV1(instructionLocale ?? 'zh-CN')('callLabel'), maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) })
          const draft = result.output
          const creativeArtifact = await createDetailedOutlineCreativeArtifactV1({ raw: draft, operation: 'enhanced', narrativeBrief: prepared.narrativeBrief, qualityMode: useAIConfigStore.getState().creativeQualityMode, modelIdentity: prepared.modelIdentity, inputText: prepared.prepared.messages.map(message => message.content).join('\n'), durationMs: Date.now() - startedAt })
          candidates.push({ payload: { version: 1, taskId: task.id, agentId: task.agentId, skillId: skill.id as AgentSkillId, executionBinding, label: prepared.label, contextSources: prepared.contextSources, contextEvidence: prepared.contextEvidence, baseSnapshot: prepared.snapshot, workspaceScope: scope, dependsOnTaskIds: task.dependsOn, generator: prepared.modelIdentity, creativeArtifact, narrativeBrief: prepared.narrativeBrief }, draft, runtimeNode: prepared.node, runtimeOutput: result.output, contextGatewayRuntime: { execution: prepared.assembled.contextGatewayExecution, assembled: prepared.assembled, renderedRequest: prepared.prepared.messages, rawResponse: draft } })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'storyline-progress') {
          if (task.storylineProgressChapterId == null) {
            throw new SfProjectCopyError("/source_291996991e033ef3003a110c", '故事线进度任务缺少固定章节 ID。')
          }
          if (task.storylineInstructionLanguage) await prepareProjectCopyLocale(task.storylineInstructionLanguage.locale)
          const prepared = await prepareStorylineProgressCopilotV1({
            instructionLanguage: task.storylineInstructionLanguage,
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            chapterId: task.storylineProgressChapterId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            supplementalContext: upstream,
            routingCategory: `${AGENT_ROLE_CATEGORIES.outline}.storyline-progress`,
            contextProfile,
            contextCompressionRuntime,
            signal: input.signal,
          }, {
            observeModel(run, contextEvidence) {
              const observed = observeMasterRawModelV1(task, async (messages, result) => ({
                output: await run(messages, result),
              }), input.executionTrace, contextEvidence)
              assertModelEvidenceSaved = observed.assertSaved
              return async messages => (await observed.runRaw(messages)).output
            },
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: prepared.node,
            prepared: prepared.prepared,
            budget,
            callLabel: formatProjectCopyText(instructionLocale, '/source_0c6f1969b6421cbe25a80777', '故事线进度映射 Skill'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
          })
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              storylineProgressChapterId: prepared.chapterId,
              workspaceScope: scope,
              dependsOnTaskIds: task.dependsOn,
              generator: prepared.modelIdentity,
              structuredOutputEvidence: result.structuredOutputEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
          })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'character-revision') {
          if (!task.characterRevisionRequest) {
            throw new SfProjectCopyError("/source_5120dbe83d567592e9c01383", '角色中途重规划任务缺少固定变更请求。')
          }
          const prepared = await prepareCharacterRevisionCopilotV1({
            ...(task.promptExecution ? { promptExecution: task.promptExecution } : {}),
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            request: task.characterRevisionRequest,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            routingCategory: `${AGENT_ROLE_CATEGORIES.outline}.character-revision`,
            contextProfile,
            contextCompressionRuntime,
            signal: input.signal,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          const observed = observeMasterRawModelV1(task, async (messages, result) => ({ output: await prepared.runRaw(messages, result) }),
            input.executionTrace, prepared.contextEvidence)
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: { ...prepared.node, run: async messages => parseCharacterRevisionModelReplyV1((await observed.runRaw(messages)).output, prepared.snapshot, prepared.input.instructionLocale) },
            prepared: prepared.prepared,
            budget,
            callLabel: outlineRulesGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('callRevision'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
          })
          observed.assertSaved()
          const draft = serializeCharacterRevisionCandidateV1(result.output)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              workspaceScope: scope,
              characterRevisionRequest: task.characterRevisionRequest,
              ...(prepared.promptExecutionEvidence ? { promptExecutionEvidence: prepared.promptExecutionEvidence } : {}),
              dependsOnTaskIds: task.dependsOn,
              structuredOutputEvidence: result.structuredOutputEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
          })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'character-driven') {
          if (task.characterDrivenPlanId == null) {
            throw new SfProjectCopyError("/source_9d03a1edf8df08a254d609e2", '角色驱动规划任务缺少固定方案 ID。')
          }
          const prepared = await prepareCharacterDrivenCopilotV1({
            ...(task.promptExecution ? { promptExecution: task.promptExecution } : {}),
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            planId: task.characterDrivenPlanId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            routingCategory: `${AGENT_ROLE_CATEGORIES.outline}.character-driven`,
            contextProfile,
            contextCompressionRuntime,
            signal: input.signal,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          const observed = observeMasterRawModelV1(task, async (messages, result) => ({ output: await prepared.runRaw(messages, result) }),
            input.executionTrace, prepared.contextEvidence)
          const result = await runBudgetedGenerationNode({ instructionLocale, repairIssueMessage,
            node: { ...prepared.node, run: async messages => parseCharacterDrivenCandidateDraftV1((await observed.runRaw(messages)).output) },
            prepared: prepared.prepared,
            budget,
            callLabel: outlineRulesGenerationTranslator(task.promptExecution?.instructionLocale ?? 'zh-CN')('callDriven'),
            maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
            validate: output => validateDomainCandidateCanon({
              agentId: task.agentId,
              projectId: input.projectId,
              worldGroupId: input.worldGroupId,
              outputText: JSON.stringify(output),
            }),
          })
          observed.assertSaved()
          const draft = JSON.stringify(result.output, null, 2)
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              workspaceScope: scope,
              characterDrivenPlanId: prepared.snapshot.planId,
              ...(prepared.promptExecutionEvidence ? { promptExecutionEvidence: prepared.promptExecutionEvidence } : {}),
              dependsOnTaskIds: task.dependsOn,
              structuredOutputEvidence: result.structuredOutputEvidence,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
          })
          outputs.set(task.id, draft)
        } else if (skill.executionMode === 'story-arcs') {
          await input.storyArcModelAuthority?.assertMayDispatch()
          const prepared = await prepareStoryArcCopilot({
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            supplementalContext: upstream,
            routingCategory: `${AGENT_ROLE_CATEGORIES.outline}.story-arcs`,
            contextProfile,
            contextCompressionRuntime,
            inheritedAssumptions,
            mutationRequest: task.storyArcMutationRequest,
            signal: input.signal,
            modelAuthority: input.storyArcModelAuthority,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          if (prepared.contextGatewayExecution) {
            await input.executionTrace?.contextGatewayPrepared?.(task, {
              execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled,
              renderedRequest: prepared.prepared.messages,
            })
          }
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runStoryArcCreativeReliabilityV1({
            prepared: { ...prepared, runRaw: observed.runRaw },
            budget,
            qualityMode: useAIConfigStore.getState().creativeQualityMode,
            validate: output => validateDomainCandidateCanon({
              agentId: task.agentId,
              projectId: input.projectId,
              worldGroupId: input.worldGroupId,
              outputText: JSON.stringify(output),
            }),
          })
          const draft = result.draft
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              workspaceScope: scope,
              storyArcKind: prepared.kind,
              storyArcMutationRequest: prepared.mutation,
              dependsOnTaskIds: task.dependsOn,
              creativeArtifact: result.artifact,
              narrativeBrief: prepared.input.narrativeBrief,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
            ...(prepared.contextGatewayExecution ? {
              contextGatewayRuntime: {
                execution: prepared.contextGatewayExecution,
                assembled: prepared.input.assembled,
                renderedRequest: prepared.prepared.messages,
                rawResponse: result.artifact,
              },
            } : {}),
          })
          outputs.set(task.id, draft)
        } else {
          const prepared = await prepareOutlineCopilot({
            ...(task.promptExecution ? { promptExecution: task.promptExecution } : {}),
            ...(masterTaskInstructionLocaleV1(task) === undefined ? {} : { locale: masterTaskInstructionLocaleV1(task) }),
            projectId: input.projectId,
            scope,
            worldGroupId: input.worldGroupId,
            authorRequest: task.instruction,
            skillId: skill.id as AgentSkillId,
            supplementalContext: upstream,
            routingCategory: AGENT_ROLE_CATEGORIES.outline,
            contextProfile,
            contextCompressionRuntime,
            inheritedAssumptions,
            signal: input.signal,
          })
          await attachMasterTaskRequestContextV1(prepared, task)
          await input.executionTrace?.contextGatewayPrepared?.(task, {
            execution: prepared.contextGatewayExecution,
            assembled: prepared.input.assembled,
            renderedRequest: prepared.prepared.messages,
          })
          const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
          assertModelEvidenceSaved = observed.assertSaved
          const result = await runOutlineCreativeReliabilityV1({
            prepared: { ...prepared, runRaw: observed.runRaw },
            budget,
            qualityMode: useAIConfigStore.getState().creativeQualityMode,
            validate: output => validateDomainCandidateCanon({
              agentId: task.agentId,
              projectId: input.projectId,
              worldGroupId: input.worldGroupId,
              outlineNodeId: prepared.parentVolumeId,
              outputText: JSON.stringify(output),
            }),
          })
          const draft = result.draft
          candidates.push({
            payload: {
              version: 1,
              taskId: task.id,
              agentId: task.agentId,
              skillId: skill.id as AgentSkillId,
              executionBinding,
              label: prepared.label,
              contextSources: prepared.contextSources,
              contextEvidence: prepared.contextEvidence,
              baseSnapshot: prepared.snapshot,
              workspaceScope: scope,
              outlineMode: prepared.mode,
              outlineParentId: prepared.parentVolumeId,
              ...(prepared.promptExecutionEvidence ? { promptExecutionEvidence: prepared.promptExecutionEvidence } : {}),
              dependsOnTaskIds: task.dependsOn,
              creativeArtifact: result.artifact,
              narrativeBrief: prepared.input.narrativeBrief,
            },
            draft,
            runtimeNode: prepared.node,
            runtimeOutput: result.output,
            contextGatewayRuntime: {
              execution: prepared.contextGatewayExecution,
              assembled: prepared.input.assembled,
              renderedRequest: prepared.prepared.messages,
              rawResponse: result.artifact.originalText,
            },
          })
          outputs.set(task.id, draft)
        }
      } else {
        const prepared = await prepareProseCopilot({
          instructionLanguage: task.proseInstructionLanguage,
          projectId: input.projectId,
          scope,
          worldGroupId: input.worldGroupId,
          authorRequest: task.instruction,
          skillId: skill.id as AgentSkillId,
          supplementalContext: upstream,
          routingCategory: AGENT_ROLE_CATEGORIES.prose,
          contextProfile,
          contextCompressionRuntime,
          inheritedAssumptions,
          perspectiveCharacterId: task.perspectiveCharacterId ?? null,
          signal: input.signal,
        })
        await attachMasterTaskRequestContextV1(prepared, task)
        await input.executionTrace?.contextGatewayPrepared?.(task, {
          execution: prepared.contextGatewayExecution,
          assembled: prepared.input.assembled,
          renderedRequest: prepared.renderedRequest,
        })
        const observed = observeMasterRawModelV1(task, prepared.runRaw, input.executionTrace)
        assertModelEvidenceSaved = observed.assertSaved
        const result = await runProseCreativeReliabilityV1({
          prepared: { ...prepared, runRaw: observed.runRaw },
          budget,
          qualityMode: useAIConfigStore.getState().creativeQualityMode,
          validate: output => validateDomainCandidateCanon({
            agentId: task.agentId,
            projectId: input.projectId,
            worldGroupId: input.worldGroupId,
            outlineNodeId: prepared.outlineNodeId,
            outputText: output,
          }),
        })
        const draft = result.draft
        candidates.push({
          payload: {
            version: 1,
            taskId: task.id,
            agentId: task.agentId,
            skillId: skill.id as AgentSkillId,
            executionBinding,
            label: prepared.label,
            contextSources: prepared.contextSources,
            contextEvidence: prepared.contextEvidence,
            baseSnapshot: prepared.snapshot,
            workspaceScope: scope,
            proseOperation: prepared.operation,
            proseOutlineNodeId: prepared.outlineNodeId,
            perspectiveCharacterId: prepared.perspectiveCharacterId,
            dependsOnTaskIds: task.dependsOn,
            creativeArtifact: result.artifact,
            narrativeBrief: prepared.input.narrativeBrief,
            informationBoundary: prepared.informationBoundary,
          },
          draft,
          runtimeNode: prepared.node,
          runtimeOutput: result.output,
          contextGatewayRuntime: {
            execution: prepared.contextGatewayExecution,
            assembled: prepared.input.assembled,
            renderedRequest: prepared.renderedRequest,
            rawResponse: result.artifact,
          },
        })
        outputs.set(task.id, draft)
      }
      }
      assertModelEvidenceSaved()
      const candidate = candidates[candidates.length - 1]
      candidate.payload.contentRevision = contentRevision
      await assertWorkspaceContentRevisionFreshV1(contentRevision, {
        scope,
        worldGroupId: input.worldGroupId,
      })
      const candidateAssumptions = candidate.payload.creativeArtifact?.assumptions
        ?? candidate.payload.narrativeBrief?.assumptions
        ?? []
      runtimeAssumptions.set(
        task.id,
        scopeRuntimeAssumptionsV1(task.id, candidateAssumptions),
      )
      candidate.payload.teamBudgetEvidence = budget.snapshot()
      await input.executionTrace?.candidateReady?.(task, candidate)
      await input.onTask?.(task, 'completed')
    } catch (error) {
      await input.executionTrace?.taskFailed?.(task, error)
      const message = error instanceof Error ? error.message : String(error)
      await input.onTask?.(task, 'failed', message)
      throw error
    }
  }
  return candidates
}

function compareCandidateBudgetEvidence(
  left: ExecutedMasterCandidate,
  right: ExecutedMasterCandidate,
): number {
  const leftEvidence = left.payload.teamBudgetEvidence
  const rightEvidence = right.payload.teamBudgetEvidence
  if (!leftEvidence || !rightEvidence) return 0
  return leftEvidence.calls - rightEvidence.calls
    || leftEvidence.usedTokens - rightEvidence.usedTokens
    || leftEvidence.canonRetries - rightEvidence.canonRetries
}

async function executeFanOutMasterAgentPlan(
  input: ExecuteMasterAgentPlanInput,
): Promise<ExecutedMasterCandidate[]> {
  const budget = input.budget ?? new AgentTeamBudgetTracker('service-capacity')
  const outputs = new Map<string, string>()
  const runtimeAssumptions = new Map<string, CreativeAssumptionV1[]>()
  for (const [taskId, output] of Object.entries(input.completedTaskOutputs ?? {})) {
    if (output.trim()) outputs.set(taskId, output)
  }
  for (const [taskId, assumptions] of Object.entries(input.completedTaskAssumptions ?? {})) {
    runtimeAssumptions.set(taskId, scopeRuntimeAssumptionsV1(taskId, assumptions))
  }
  const completed = new Set(
    input.plan.tasks.filter(task => outputs.has(task.id)).map(task => task.id),
  )
  const candidates: ExecutedMasterCandidate[] = []

  while (completed.size < input.plan.tasks.length) {
    if (input.signal?.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_f88bf92acd09db4947fe5041', 'Aborted'))
    const batch = selectMasterFanOutBatchV1(input.plan.tasks, completed, 2)
    if (!batch.length) throw new SfProjectCopyError("/source_47593891e6d35f3313116f97", '主 Agent fan-out 计划没有可执行任务，依赖可能已损坏。')
    for (const task of batch) {
      await input.executionTrace?.taskStarted?.(task)
      await input.onTask?.(task, 'running')
    }

    const completedTaskOutputs = Object.fromEntries(outputs)
    const completedTaskAssumptions = Object.fromEntries(runtimeAssumptions)
    const requiredFutureModelCalls = input.plan.tasks.length - completed.size
    const settled = await Promise.all(batch.map(async task => {
      try {
        const generated = await executeSequentialMasterAgentPlan({
          ...input,
          plan: {
            summary: input.plan.summary,
            tasks: [task],
            workflow: {
              version: 1,
              workflowId: 'single-domain-direct',
              reasonCodes: ['single-explicit-domain'],
            },
          },
          budget,
          completedTaskOutputs,
          completedTaskAssumptions,
          executionTrace: input.executionTrace
            ? {
                assertMayDispatch: input.executionTrace.assertMayDispatch,
                contextGatewayPrepared: input.executionTrace.contextGatewayPrepared,
                modelCallRequested: input.executionTrace.modelCallRequested,
                modelCallReturned: input.executionTrace.modelCallReturned,
                modelCallUnavailable: input.executionTrace.modelCallUnavailable,
                ...(input.executionTrace.taskFailed
                  ? { taskFailed: input.executionTrace.taskFailed }
                  : {}),
              }
            : undefined,
          onTask: undefined,
        }, { requiredFutureModelCalls })
        const candidate = generated[0]
        if (!candidate) throw ((sfErrorP010) => new SfProjectCopyError("/source_ab0668011ce76b98876a744c", `主 Agent fan-out 任务 ${sfErrorP010} 没有生成候选。`, {p0: sfErrorP010}))(`${(task.id)}`)
        return { status: 'fulfilled' as const, task, candidate }
      } catch (error) {
        return { status: 'rejected' as const, task, error }
      }
    }))

    const fulfilled = settled
      .filter((item): item is Extract<typeof item, { status: 'fulfilled' }> => (
        item.status === 'fulfilled'
      ))
      .sort((left, right) => compareCandidateBudgetEvidence(left.candidate, right.candidate))
    for (const item of fulfilled) {
      outputs.set(item.task.id, item.candidate.draft)
      runtimeAssumptions.set(
        item.task.id,
        scopeRuntimeAssumptionsV1(
          item.task.id,
          item.candidate.payload.creativeArtifact?.assumptions
            ?? item.candidate.payload.narrativeBrief?.assumptions
            ?? [],
        ),
      )
      completed.add(item.task.id)
      candidates.push(item.candidate)
      await input.executionTrace?.candidateReady?.(item.task, item.candidate)
      await input.onTask?.(item.task, 'completed')
    }

    const failed = settled.filter(item => item.status === 'rejected')
    for (const item of failed) {
      const message = item.error instanceof Error ? item.error.message : String(item.error)
      await input.onTask?.(item.task, 'failed', message)
    }
    if (failed.length) throw failed[0].error
  }
  return candidates
}

export async function executeMasterAgentPlan(
  input: ExecuteMasterAgentPlanInput,
): Promise<ExecutedMasterCandidate[]> {
  input = { ...input, plan: structuredClone(input.plan), ...(input.scope ? { scope: { ...input.scope } } : {}) }
  if (input.plan.phase === 'proposal') throw new SfProjectCopyError("/source_f60432eecdc560bd1fd555fd", '创作计划尚未获得作者确认。')
  const workflow = getMasterWorkflowV1(input.plan.workflow)
  return workflow.strategy === 'fan-out' && isMasterFanOutEnabledV1()
    ? executeFanOutMasterAgentPlan(input)
    : executeSequentialMasterAgentPlan(input)
}

function sameWorkspaceScope(left: AgentRunOwnerScopeV1, right: AgentRunOwnerScopeV1): boolean {
  return left.projectId === right.projectId
    && left.worldId === right.worldId
    && left.workId === right.workId
}

async function resolveCandidateScope(input: {
  projectId: number
  scope?: AgentRunOwnerScopeV1
  event: AgentEvent
  payload: MasterCandidatePayload
}): Promise<AgentRunOwnerScopeV1> {
  if (input.event.projectId !== input.projectId) throw new SfProjectCopyError("/source_2cb1ec30cc3cab8cc8fd2e45", 'Agent 候选不属于当前项目。')
  let declared = input.scope ?? input.payload.workspaceScope
  if (!declared && input.event.workId != null) {
    const work = await db.works.get(input.event.workId)
    if (!work || work.projectId !== input.projectId) throw new SfProjectCopyError("/source_a309745ad3b39b5f75ac67ae", 'Agent 候选所属作品不存在。')
    declared = { projectId: input.projectId, worldId: work.worldId, workId: work.id! }
  }
  const scope = declared ? await resolveAgentRunOwnerScopeV1(declared) : await resolveScope({ projectId: input.projectId })
  const importedDurableCandidate = input.event.durableRunId != null
    && input.event.durableRunId !== input.payload.runId
  if (
    input.payload.workspaceScope
    && !sameWorkspaceScope(scope, input.payload.workspaceScope)
    && !importedDurableCandidate
  ) {
    throw new SfProjectCopyError("/source_135cb9366f77bdf8aad4ced5", 'Agent 候选的冻结作品作用域不一致。')
  }
  if (!(isWorkAgentRunScopeV1(scope) ? await assertRecordInScope(scope, 'agentEvents', input.event, { owner: 'work' }) : await assertRecordInScope(scope, 'agentEvents', input.event, { owner: 'world' }))) {
    throw new SfProjectCopyError("/source_f99e29c1db9e3945a475bd04", 'Agent 候选不属于当前作品。')
  }
  return scope
}

async function currentRosterSnapshot(scope: WorkspaceScope, worldGroupId: number | null): Promise<CharacterRosterSnapshot> {
  const rows = await readOwnedRows<any>(scope, 'characters', { owner: 'world' })
  return {
    serialized: JSON.stringify(rows.map(character => ({
      id: character.id ?? null,
      updatedAt: character.updatedAt,
      name: character.name,
      homeWorldGroupId: character.homeWorldGroupId ?? null,
      isCrossWorld: Boolean(character.isCrossWorld),
    })).sort((left, right) => (left.id ?? 0) - (right.id ?? 0))),
    visibleNames: rows
      .filter(character => character.isCrossWorld || (character.homeWorldGroupId ?? null) === worldGroupId)
      .map(character => character.name.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')),
  }
}

export async function assertMasterCandidateDependenciesAdoptedV1(
  event: AgentEvent,
  payload: MasterCandidatePayload,
  scope: AgentRunOwnerScopeV1,
): Promise<void> {
  const taskIds = payload.dependsOnTaskIds ?? []
  if (!taskIds.length) return
  const events = (await (isWorkAgentRunScopeV1(scope) ? readOwnedRows<AgentEvent>(scope, 'agentEvents', { owner: 'work' }) : readOwnedRows<AgentEvent>(scope, 'agentEvents', { owner: 'world' })))
    .filter(row => row.conversationId === event.conversationId)
  const candidates: Array<{
    event: AgentEvent
    payload: Partial<MasterCandidatePayload>
  }> = []
  for (const row of events) {
    if (row.kind === 'candidate' && row.id != null) {
      const candidate = parseAgentEventPayload<Partial<MasterCandidatePayload>>(row, {})
      candidates.push({ event: row, payload: candidate })
    }
  }

  const bindings = payload.dependencyBindings
  if (bindings === undefined) {
    throw new SfProjectCopyError("/source_28efd3b54cf4c4da33818647", '下游候选缺少当前 Run 冻结的依赖绑定，请重新生成。')
  }
  if (
    bindings.length !== taskIds.length
    || bindings.some((binding, index) => binding.taskId !== taskIds[index])
  ) throw new SfProjectCopyError("/source_f7fe31f6749f14869a7346f0", '下游候选的冻结依赖清单与计划不一致。')

  const durableRunId = event.durableRunId ?? payload.runId
  if (durableRunId == null) throw new SfProjectCopyError("/source_b590454ed5ba2b05d3b56aa3", '下游候选缺少 durable Run 绑定，请重新生成。')
  const durableSnapshot = await readAgentRunV1(scope, durableRunId)
  if (payload.runGeneration !== durableSnapshot.projection.generation) {
    throw new SfProjectCopyError("/source_fa3c69c3f5e5ae50af845552", '下游候选不属于当前 Run generation，请重新生成。')
  }
  for (const binding of bindings) {
    if (
      durableSnapshot.contract.dependencyReceiptPolicy?.requiredForJoin
      && !binding.verificationReceiptHash
    ) throw ((sfErrorP09) => new SfProjectCopyError("/source_c427f5374d0fb9c326447e56", `依赖 ${sfErrorP09} 缺少步骤验证回执，请重新生成下游候选。`, {p0: sfErrorP09}))(`${(binding.taskId)}`)
    const eligible = candidates.filter(candidate => (
      candidate.payload.taskId === binding.taskId
      && (payload.runId == null || candidate.payload.runId === payload.runId)
      && (binding.candidateHash == null || candidate.payload.candidateHash === binding.candidateHash)
    ))
    let upstream: typeof eligible[number] | undefined
    for (let index = eligible.length - 1; index >= 0; index -= 1) {
      if (await hashCanonicalValue(eligible[index].event.content) === binding.outputHash) {
        upstream = eligible[index]
        break
      }
    }
    if (!upstream?.event.id) {
      throw ((sfErrorP08) => new SfProjectCopyError("/source_93170e680b994907af1d7bcd", `依赖 ${sfErrorP08} 的冻结候选版本已经变化，请重新生成下游候选。`, {p0: sfErrorP08}))(`${(binding.taskId)}`)
    }
    if (
      binding.generation !== undefined
      && (upstream.payload.runGeneration ?? payload.runGeneration) !== binding.generation
    ) throw ((sfErrorP07) => new SfProjectCopyError("/source_f830852d3a35e03d28cb6cf0", `依赖 ${sfErrorP07} 来自不同 Run generation，请重新生成。`, {p0: sfErrorP07}))(`${(binding.taskId)}`)
    if (binding.candidateHash) {
      const step = durableSnapshot.projection.steps[`master:${binding.taskId}`]
      if (
        !step
        || step.status !== 'succeeded'
        || step.confirmation !== 'adopt'
        || !step.adoptionHash
        || step.candidateHash !== binding.candidateHash
        || (
          binding.verificationReceiptHash !== undefined
          && step.verificationReceiptHash !== binding.verificationReceiptHash
        )
      ) throw ((sfErrorP06) => new SfProjectCopyError("/source_2a80c4ab1f40a5b821e95e06", `请先完成采纳本候选依赖的上游结果：${sfErrorP06}。`, {p0: sfErrorP06}))(`${(binding.taskId)}`)
    } else throw ((sfErrorP05) => new SfProjectCopyError("/source_188e4e8fb074e72a432f5ed9", `依赖 ${sfErrorP05} 缺少当前候选哈希，请重新生成。`, {p0: sfErrorP05}))(`${(binding.taskId)}`)
  }
}

async function adoptHistoryMasterCandidateV1(input: { scope: AgentRunOwnerScopeV1; worldGroupId: number | null; payload: MasterCandidatePayload; draft: string }): Promise<string> {
  const scope = input.scope
  if (input.payload.skillId === 'world-origin.history-keyword-content') {
    await adoptRestoredHistoryKeywordContentCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot: input.payload.baseSnapshot as HistoryKeywordContentSnapshotV1, draft: input.draft })
  } else if (input.payload.skillId === 'world-origin.history-keyword-refine') {
    await adoptRestoredHistoryKeywordRefineCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot: input.payload.baseSnapshot as HistoryKeywordRefineSnapshotV1, draft: input.draft })
  } else if (input.payload.skillId === 'world-origin.history-keyword-suggestions') {
    await adoptRestoredHistoryKeywordSuggestionsCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot: input.payload.baseSnapshot as HistoryKeywordSuggestionsSnapshotV1, draft: input.draft })
  } else if (['world-origin.history-events', 'world-origin.history-event-refine'].includes(input.payload.skillId ?? '')) {
    await adoptRestoredHistoryEventsCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot: input.payload.baseSnapshot as HistoryEventCreationSnapshotV1, draft: input.draft })
  } else if (input.payload.skillId === 'world-origin.history-text') {
    await adoptRestoredHistoryTextCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot: input.payload.baseSnapshot as HistoryTextSnapshotV1, draft: input.draft })

  } else throw new SfProjectCopyError("/source_53f73ffe98cc8e280c22b4d5", 'World 历史候选 Skill 无效。')
  return getProjectCopy().text('/source_0895c19311f28678e87fa946', { p0: `${(input.payload.label)}` })
}

export async function adoptMasterCandidate(input: {
  /** Keep the canonical receipt string separate from the host's presentation. */
  onResultText?: (notice: ProjectCopyText) => void
  projectId: number
  scope?: AgentRunOwnerScopeV1
  worldGroupId: number | null
  event: AgentEvent
  payload: MasterCandidatePayload
  draft: string
  runtime?: ExecutedMasterCandidate
  assertStoryCoreCommitAuthority?: () => Promise<void>
  assertStoryArcCommitAuthority?: () => Promise<void>
  scopedCandidateTransaction?: import('dexie').Transaction
  refreshStores?: boolean
}): Promise<string> {
  assertMasterCreativeArtifactAdoptableV1(input.payload)
  const scope = await resolveCandidateScope(input)
  await assertMasterCandidateDependenciesAdoptedV1(input.event, input.payload, scope)
  if (!isWorkAgentRunScopeV1(scope) || ['world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-content', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-refine'].includes(input.payload.skillId ?? '')) return adoptHistoryMasterCandidateV1({ ...input, scope })
  if (input.payload.skillId === 'character.lifecycle') {
    if (!input.payload.characterLifecycleRequest) {
      throw new SfProjectCopyError("/source_fd09005fddfb5643b35cb8e7", '角色状态候选缺少冻结目标与证据，请重新生成。')
    }
    await adoptRestoredCharacterLifecycleCandidateV1({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      snapshot: input.payload.baseSnapshot as CharacterLifecycleSnapshotV1,
      draft: input.draft,
      producerRunContractHash: input.payload.runId == null
        ? null
        : (await db.agentRuns.get(input.payload.runId))?.contractHash ?? null,
      producerCandidateHash: input.payload.candidateHash ?? null,
    })
  } else if (input.payload.skillId === 'outline.story-arcs') {
    await adoptRestoredStoryArcCandidate({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      snapshot: input.payload.baseSnapshot as StoryArcCopilotSnapshot,
      draft: input.draft,
      producerRunId: input.payload.runId,
      producerCandidateHash: input.payload.candidateHash,
      mutation: input.payload.storyArcMutationRequest,
      assertCommitAuthority: input.assertStoryArcCommitAuthority,
    })
  } else if (input.payload.skillId === 'world-origin.power-authoring') {
    await adoptRestoredPowerAuthoringCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot: input.payload.baseSnapshot as PowerAuthoringCopilotSnapshotV1, draft: input.draft })
  } else if (input.runtime) {
    const output = input.payload.skillId === 'outline.details'
      ? input.draft
      : input.payload.skillId === 'world-origin.worldview-field'
      ? parseWorldviewFieldCandidateDraft(input.draft)
      : input.payload.skillId === 'world-origin.story-core'
      ? parseStoryCoreCandidateDraft(input.draft)
      : input.payload.skillId === 'world-origin.creative-rules'
      ? parseCreativeRulesCandidateDraftV1(input.draft)
      : input.payload.skillId === 'outline.storyline-progress'
      ? parseStorylineProgressCandidateDraftV1(input.draft)
      : input.payload.skillId === 'outline.character-driven'
      ? parseCharacterDrivenCandidateDraftV1(input.draft)
      : input.payload.skillId === 'outline.character-revision'
      ? parseCharacterRevisionCandidateDraftV1(
          input.draft,
          input.payload.baseSnapshot as CharacterRevisionCopilotSnapshotV1,
        )
      : input.payload.agentId === 'world-origin'
      ? (() => { throw ((sfErrorP04) => new SfProjectCopyError("/source_ffef49144b517dcd4342969e", `世界领域候选使用了未登记的当前 Skill：${sfErrorP04}`, {p0: sfErrorP04}))(`${(input.payload.skillId ?? 'missing')}`) })()
      : input.payload.agentId === 'character'
        ? input.payload.skillId === 'character.supplement'
          ? parseCharacterSupplementCandidateDraftV1(
              input.draft,
              input.payload.characterSupplementRequest!,
            )
          : parseCharacterCandidateDraft(input.draft)
        : input.payload.agentId === 'inspiration'
          ? parseInspirationCandidateDraft(input.draft, input.payload.mode ?? 'single')
          : input.payload.agentId === 'outline'
            ? parseOutlineCandidateDraft(input.draft)
            : parseProseCandidateDraft(input.draft)
    const result = await adoptGenerationNodeOutput(input.runtime.runtimeNode, output)
    if (!result.adopted) {
      throw new ProjectCopyDiagnosticError(result.gate?.issues.map(issue => issue.message).join('；') || new ProjectCopyText('/source_96f694b849eb6cc075654bac', '候选没有通过确认闸门。'))
    }
  } else if (input.payload.agentId === 'world-origin') {
    if (input.payload.skillId === 'world-origin.worldview-field') {
      if (!input.payload.worldviewField) throw new SfProjectCopyError("/source_ed703811ff72cc6526c39532", '世界基座候选缺少目标字段，请重新生成。')
      await adoptRestoredWorldviewFieldCandidate({
        projectId: input.projectId,
        scope,
        worldGroupId: input.worldGroupId,
        snapshot: input.payload.baseSnapshot as WorldviewFieldCopilotSnapshot,
        targetField: input.payload.worldviewField,
        draft: input.draft,
      })
    } else if (input.payload.skillId === 'world-origin.story-core') {
      if (!input.payload.storyCoreField) throw new SfProjectCopyError("/source_85a7458570566662082fdbc1", '故事核心候选缺少目标字段，请重新生成。')
      await adoptRestoredStoryCoreCandidate({
        projectId: input.projectId,
        scope,
        snapshot: input.payload.baseSnapshot as StoryCoreCopilotSnapshot,
        targetField: input.payload.storyCoreField,
        draft: input.draft,
        assertCommitAuthority: input.assertStoryCoreCommitAuthority,
      })
    } else if (input.payload.skillId === 'world-origin.creative-rules') {
      if (!input.payload.creativeRulesField) throw new SfProjectCopyError("/source_598cf8dce6828804c3ea8dcf", '创作规则候选缺少目标字段，请重新生成。')
      await adoptRestoredCreativeRulesCandidateV1({
        projectId: input.projectId,
        scope,
        snapshot: input.payload.baseSnapshot as CreativeRulesCopilotSnapshotV1,
        targetField: input.payload.creativeRulesField,
        draft: input.draft,
        transaction: input.scopedCandidateTransaction,
      })
    } else throw ((sfErrorP03) => new SfProjectCopyError("/source_ffef49144b517dcd4342969e", `世界领域候选使用了未登记的当前 Skill：${sfErrorP03}`, {p0: sfErrorP03}))(`${(input.payload.skillId ?? 'missing')}`)
  } else if (input.payload.agentId === 'character') {
    if (input.payload.skillId === 'character.supplement') {
      if (!input.payload.characterSupplementRequest) {
        throw new SfProjectCopyError("/source_330eeec80235b21b041df0e2", '角色补全候选缺少固定目标与字段，请重新生成。')
      }
      await adoptRestoredCharacterSupplementCandidateV1({
        projectId: input.projectId,
        scope,
        worldGroupId: input.worldGroupId,
        snapshot: input.payload.baseSnapshot as CharacterSupplementCopilotSnapshotV1,
        draft: input.draft,
      })
    } else {
      const base = input.payload.baseSnapshot as CharacterRosterSnapshot
      const current = await currentRosterSnapshot(scope, input.worldGroupId)
      if (base.serialized !== current.serialized) throw new SfProjectCopyError("/source_abb8b99f644af480c6c1d503", '角色主档已变化，请重新生成。')
      const candidate = parseCharacterCandidateDraft(input.draft)
      const normalized = candidate.name.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')
      if (current.visibleNames.includes(normalized)) throw ((sfErrorP02) => new SfProjectCopyError("/source_7e2c199e83267244ea263304", `当前世界已存在角色“${sfErrorP02}”。`, {p0: sfErrorP02}))(`${(candidate.name)}`)
      await adoptCharacterCopilotCandidate({
        projectId: input.projectId,
        scope,
        worldGroupId: input.worldGroupId,
        snapshot: base,
        candidate,
      })
    }
  } else if (input.payload.agentId === 'inspiration') {
    await adoptRestoredInspirationCandidateV1({ scope, snapshot: input.payload.baseSnapshot as InspirationWorkspaceSnapshot,
      mode: input.payload.mode ?? 'single', selectedFragmentIds: input.payload.selectedFragmentIds ?? [], draft: input.draft,
      transaction: input.scopedCandidateTransaction })
  } else if (input.payload.agentId === 'outline') {
    if (input.payload.skillId === 'outline.details') {
      await adoptDetailedOutlineAuthoringV1(scope, input.worldGroupId, input.payload.baseSnapshot as DetailedOutlineAuthoringSnapshotV1, input.draft)
    } else
    if (input.payload.skillId === 'outline.character-revision') {
      if (!input.payload.characterRevisionRequest) {
        throw new SfProjectCopyError("/source_65d73e5086b249a07e1b3029", '角色中途重规划候选缺少固定变更请求，请重新生成。')
      }
      await adoptRestoredCharacterRevisionCandidateV1({
        projectId: input.projectId,
        scope,
        snapshot: input.payload.baseSnapshot as CharacterRevisionCopilotSnapshotV1,
        draft: input.draft,
      })
    } else if (input.payload.skillId === 'outline.character-driven') {
      if (input.payload.characterDrivenPlanId == null) {
        throw new SfProjectCopyError("/source_92337ab6daeaf90a3496549d", '角色驱动候选缺少目标方案，请重新生成。')
      }
      await adoptRestoredCharacterDrivenCandidateV1({
        projectId: input.projectId,
        scope,
        planId: input.payload.characterDrivenPlanId,
        snapshot: input.payload.baseSnapshot as CharacterDrivenCopilotSnapshotV1,
        draft: input.draft,
      })
    } else if (input.payload.skillId === 'outline.storyline-progress') {
      if (input.payload.storylineProgressChapterId == null) {
        throw new SfProjectCopyError("/source_394fb0b8d4a8144cbb4bba35", '故事线进度候选缺少目标章节，请重新生成。')
      }
      await adoptRestoredStorylineProgressCandidateV1({
        projectId: input.projectId,
        scope,
        chapterId: input.payload.storylineProgressChapterId,
        snapshot: input.payload.baseSnapshot as StorylineProgressCopilotSnapshotV1,
        draft: input.draft,
      }, input.scopedCandidateTransaction)
    } else {
      const mode = input.payload.outlineMode
      if (!mode) throw new SfProjectCopyError("/source_8c8628284b0a1c871b2ef363", '大纲候选缺少写回模式，请重新生成。')
      await adoptRestoredOutlineCandidate({
        projectId: input.projectId,
        scope,
        worldGroupId: input.worldGroupId,
        mode,
        parentVolumeId: input.payload.outlineParentId ?? null,
        snapshot: input.payload.baseSnapshot as OutlineCopilotSnapshot,
        draft: input.draft,
      })
    }
  } else {
    if (!input.payload.proseOperation || input.payload.proseOutlineNodeId == null) {
      throw new SfProjectCopyError("/source_b7b0d205f66553f327d41206", '正文候选缺少目标章节或写回模式，请重新生成。')
    }
    await adoptRestoredProseCandidate({
      projectId: input.projectId,
      scope,
      worldGroupId: input.worldGroupId,
      operation: input.payload.proseOperation,
      outlineNodeId: input.payload.proseOutlineNodeId,
      snapshot: input.payload.baseSnapshot as ProseCopilotSnapshot,
      draft: input.draft,
    })
  }

  if (input.refreshStores !== false) await refreshMasterCandidateStoresV1(scope, input.worldGroupId)
  const { payload, draft } = input
  const label = payload.label
  const report = (notice: ProjectCopyText) => {
    input.onResultText?.(notice)
    return notice.original
  }
  if (payload.agentId === 'world-origin') {
    switch (payload.skillId) {
      case 'world-origin.history-keyword-refine': return report(new ProjectCopyText('/source_b5faa4096752d13d86f31e08', '原历史关键词所选字段已保存。'))
      case 'world-origin.history-keyword-content': return report(new ProjectCopyText('/source_3f70c48b92af379492bb9a30', '所选字段已采纳到关键词草稿，尚未自动新建正式词条。'))
      case 'world-origin.history-keyword-suggestions': return report(new ProjectCopyText('/source_ad0172013f0275934b04aa6e', '所选关键词建议已转入独立草稿，尚未成为正式设定。'))
      case 'world-origin.history-event-refine': return report(new ProjectCopyText('/source_f454e49f039201a99b134669', '原事件所选字段已保存。'))
      case 'world-origin.history-events': return report(new ProjectCopyText('/source_090af7ab41104f1e9d53d9f5', '所选历史事件已加入时间轴。'))
      case 'world-origin.history-text': return report(new ProjectCopyText('/source_196b33d795f6120ddb3b4011', `历史设定“${label}”已写入当前世界。`, { p0: label }))
      case 'world-origin.power-authoring': return report(new ProjectCopyText('/source_4b8326f2791b5837bbc8db18', `力量设定“${label}”已按本次目标写入。`, { p0: label }))
      case 'world-origin.worldview-field': return report(new ProjectCopyText('/source_1020261502b74ee5009fe490', `世界基座“${label}”已写入当前世界。`, { p0: payload.worldviewField ?? label }))
      case 'world-origin.story-core': return report(new ProjectCopyText('/source_47090d1fdfb06b0f08a38b20', `故事核心“${label}”已写入项目。`, { p0: payload.storyCoreField ?? label }))
      case 'world-origin.creative-rules': return report(new ProjectCopyText('/source_2bb2d5d51dfd1869441ecee9', `创作规则“${label}”已写入项目。`, { p0: label }))
      default: {
        const skill = payload.skillId ?? 'missing'
        throw new SfProjectCopyError('/source_ffef49144b517dcd4342969e', `世界领域候选使用了未登记的当前 Skill：${skill}`, { p0: skill })
      }
    }
  }
  if (payload.agentId === 'character') {
    if (payload.skillId === 'character.lifecycle') {
      const status = parseCharacterLifecycleCandidateV1(draft, payload.baseSnapshot as CharacterLifecycleSnapshotV1).targetStatus
      return report(new ProjectCopyText('/source_110be666f01c37767f475b0e', `角色状态已更新为 ${status}。`, { p0: status }))
    }
    if (payload.skillId === 'character.supplement') {
      const count = payload.characterSupplementRequest?.dimensions.length ?? 0
      return report(new ProjectCopyText('/source_a5532d7d6aa6551483d5f0d7', `角色设定已补全 ${count} 个字段。`, { p0: count }))
    }
    const name = parseCharacterCandidateDraft(draft).name
    return report(new ProjectCopyText('/source_00847e2cf0b111759f400d27', `角色“${name}”已加入项目。`, { p0: name }))
  }
  if (payload.agentId === 'inspiration') {
    const mode = isInspirationPreparationMode(payload.mode) ? payload.mode : payload.mode === 'multiworld' ? 'multiworld' : 'single'
    const oldLabel = isInspirationPreparationMode(mode) ? INSPIRATION_PREPARATION_LABELS[mode] : mode === 'multiworld' ? '多世界灵感' : '单世界灵感'
    return report(new ProjectCopyText('/source_5961c40e912187b30ce016b6', `已保存新的${oldLabel}版本。`, { p0: mode }))
  }
  if (payload.agentId === 'outline') {
    switch (payload.skillId) {
      case 'outline.details': return report(new ProjectCopyText('/source_c0154731658f6ead1937a50b', '场景细纲已写入当前章节，可在分步骤的场景细纲中继续编辑。'))
      case 'outline.character-revision': return report(new ProjectCopyText('/source_b5e0b44f8f7e0ea6e2482d74', '选中的未来大纲 patch 已写入项目；已写正文、故事主线和只读影响建议均未修改。'))
      case 'outline.character-driven': return report(new ProjectCopyText('/source_e78bb0d134f4ca22bda8135e', '角色驱动卷章方案已保存到当前版本。'))
      case 'outline.story-arcs': return report(new ProjectCopyText('/source_2f29551192631a6e204cab7c', '故事线已写入项目。'))
      case 'outline.storyline-progress': return report(new ProjectCopyText('/source_8795a6f8db215bcbc6138cdc', '本章故事线进度、交汇和疑似新线候选已按作者确认写入项目。'))
      default: return report(payload.outlineMode === 'volumes'
        ? new ProjectCopyText('/source_5a8bf7cd52cf562dd922cd91', '卷级大纲已写入项目。')
        : new ProjectCopyText('/source_3fe1812d0e2256b35c04b50f', '章节大纲已写入目标卷。'))
    }
  }
  return report(payload.proseOperation === 'continue'
    ? new ProjectCopyText('/source_00ee353704ea5f46aa32fc16', '续写内容已追加到目标章节。')
    : new ProjectCopyText('/source_b246bed9db1769f62067e243', '正文已写入目标章节。'))
}

export async function refreshMasterCandidateStoresV1(scope: WorkspaceScope, worldGroupId: number | null) {
  await Promise.all([
    useWorldviewStore.getState().loadAll(scope, worldGroupId),
    useCharacterStore.getState().loadAll(scope),
    useOutlineStore.getState().loadAll(scope),
    useDetailedOutlineStore.getState().loadAll(scope),
    useStoryArcStore.getState().loadAll(scope),
    useChapterStore.getState().loadAll(scope),
    useCharacterDrivenPlanStore.getState().loadAll(scope),
  ])
}

export function assertMasterCreativeArtifactAdoptableV1(payload: MasterCandidatePayload): void {
  const artifact = payload.creativeArtifact
  if (!artifact || creativeArtifactCanAdoptV1(artifact)) return
  const summary = artifact.issues.slice(0, 3).map(issue => issue.message).join('；')
  throw artifact.status === 'blocked'
    ? new SfProjectCopyError('/source_2bfe72d2710c9e1f37e69af1', `该候选存在阻断问题，不能采纳。${summary}`, { p0: summary })
    : new SfProjectCopyError('/source_44daa11478ba82d6fcc9608a', `该候选需要手动修复并通过本地校验后才能采纳。${summary}`, { p0: summary })
}
