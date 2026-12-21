import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyText } from "../../i18n/project-copy-value"
import { isLangCode } from '../../i18n/catalog'
import type { LangCode } from '../../i18n/catalog'
import { LocalizedDomainError } from '../../i18n/domain-error'
import { prepareComicGenerationLocaleV1, comicGenerationTextV1, comicRoleLabelV1 } from '../../i18n/comic-generation'
import { ComicMessageErrorV1, comicValidatorLabelV1, comicDiagnosticLabelV1, comicDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import Dexie, { type Transaction } from 'dexie'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from '../agent/run/creation-response-evidence'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../ai/model-capacity'
import { useAIConfigStore } from '../../stores/ai-config'
import type {
  AdaptationBriefV1,
  AgentRunRecord,
  AgentEvent,
  AgentConversation,
  AIConfig,
  ChatMessage,
  ComicImageRequestCandidateV1,
  ComicPagePlanCandidateV1,
  ComicPanelPlanCandidateV1,
  ComicRepairRequestCandidateV1,
  ComicReviewIssueCandidateV1,
  ComicScriptBeatCandidateV1,
  ComicVisualBibleCandidateV1,
  WorkspaceScope,
} from '../types'
import type { AdaptationCausalEdgeCandidateV1, AdaptationDecisionCandidateV1, AdaptationSourceFactCandidateV1 } from '../adaptation/analysis'
import { adoptAdaptationCausalEdgesV1, adoptAdaptationDecisionsV1, adoptAdaptationSourceFactsV1 } from '../adaptation/analysis'
import { assertAdaptationBriefV1 } from '../adaptation/contracts'
import { adaptationBriefTransactionTablesV1, confirmAdaptationBrief, inspectAdaptationFreshness, saveAdaptationBriefDraft } from '../adaptation/source-manifest'
import { db } from '../db/schema'
import { assembleContext } from '../registry/assemble-context'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1, resumeVerifiedAgentRunCheckpointInTransactionV1,
  type AgentRunCheckpointAuthorityV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { appendAgentRunEventV1, createAgentRunV1, readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
import type { AgentRunEventTypeV1, AgentRunEventPayloadByTypeV1 } from '../types/agent-run'
import { agentRunScopeTransactionTablesV1, appendAgentRunEventWithSettlementInTransactionV1, appendPrivilegedAgentRunEventInTransactionV1,
  readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1 } from '../agent/run/event-store'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { readOwnedRows } from '../workspace/scope'
import { appendAgentEvent, getOrCreateAgentConversation } from '../agent/conversations'
import { assertExactRunArtifactBodySafeV1 } from '../memory/evidence-policy'
import {
  adoptComicImageRequestV1,
  adoptComicPagePlansV1,
  adoptComicPanelPlansV1,
  adoptComicRepairRequestV1,
  adoptComicReviewIssuesV1,
  adoptComicScriptBeatsV1,
  adoptComicVisualBibleV1,
  type ComicFormalCommitV1,
} from './production'
import {
  assertComicCandidateBatchV1,
  assertComicImageRequestCandidateV1,
  assertComicPagePlanCandidateV1,
  assertComicPanelPlanCandidateV1,
  assertComicRepairRequestCandidateV1,
  assertComicReviewIssueCandidateV1,
  assertComicScriptBeatCandidateV1,
  assertComicVisualBibleCandidateV1,
} from './production-contracts'

export const COMIC_PROFESSIONAL_STAGES_V1 = [
  'source-analysis', 'causal-graph', 'adaptation-brief', 'decision-pass', 'script-adaptation', 'page-rhythm',
  'panel-plan', 'visual-bible', 'image-request', 'visual-continuity-review', 'targeted-repair', 'page-review',
] as const
export type ComicProfessionalStageV1 = typeof COMIC_PROFESSIONAL_STAGES_V1[number]
export type ComicProfessionalPayloadV1 = AdaptationSourceFactCandidateV1[] | AdaptationCausalEdgeCandidateV1[] | AdaptationBriefV1
  | AdaptationDecisionCandidateV1[] | ComicScriptBeatCandidateV1[] | ComicPagePlanCandidateV1[] | ComicPanelPlanCandidateV1[]
  | ComicVisualBibleCandidateV1 | ComicImageRequestCandidateV1 | ComicReviewIssueCandidateV1[] | ComicRepairRequestCandidateV1

export interface ComicProfessionalCandidateV1 {
  /** Captured instruction locale; not a model-writable content-language setting. */
  locale?: LangCode
  version: 1
  kind: 'comic-professional-candidate'
  portable: false
  stage: ComicProfessionalStageV1
  projectId: number
  worldId: number
  workId: number
  adaptationProjectId: number
  adaptationRevision: number
  sourceManifestVersion: number
  sourceManifestHash: string
  sourceUnitKeys: string[]
  targetPageKeys: string[]
  targetPanelKeys: string[]
  targetIssueKeys: string[]
  targetPanelRevisions: Record<string, number>
  contextManifestHash: string
  promptHash: string
  modelOutputHash: string
  payload: ComicProfessionalPayloadV1
  payloadHash: string
  candidateHash: string
}

interface ComicProfessionalIntentV1 {
  operationId?: string
  allowReplaceDownstream?: boolean
  version: 1
  kind: 'comic-professional-intent'
  candidate: ComicProfessionalCandidateV1
  authorPayload: ComicProfessionalPayloadV1
  authorPayloadHash: string
  authorVisualInspectionConfirmed: boolean
  intentHash: string
}

const STAGES = {
  'source-analysis': { skillId: 'adaptation.source-analysis' },
  'causal-graph': { skillId: 'adaptation.causal-graph' },
  'adaptation-brief': { skillId: 'comic.adaptation-brief' },
  'decision-pass': { skillId: 'comic.decision-pass' },
  'script-adaptation': { skillId: 'comic.script-adaptation' },
  'page-rhythm': { skillId: 'comic.page-rhythm' },
  'panel-plan': { skillId: 'comic.panel-plan' },
  'visual-bible': { skillId: 'comic.visual-bible' },
  'image-request': { skillId: 'comic.image-request' },
  'visual-continuity-review': { skillId: 'comic.visual-continuity-review' },
  'targeted-repair': { skillId: 'comic.targeted-repair' },
  'page-review': { skillId: 'comic.page-review' },
} as const

const COMIC_MODEL_TIMEOUT_MS = 180_000

const FACT_KEYS = ['stableKey', 'kind', 'statement', 'subjectKeys', 'sourceUnitKeys', 'confidence'] as const
const EDGE_KEYS = ['stableKey', 'fromFactKey', 'toFactKey', 'relation', 'rationale', 'sourceUnitKeys'] as const
const DECISION_KEYS = ['stableKey', 'action', 'sourceFactKeys', 'targetKeys', 'rationale'] as const
const BRIEF_KEYS = ['version', 'coreTheme', 'dominantEmotion', 'mustKeep', 'mayCut', 'mayMerge', 'mayReorder', 'allowedAdditions', 'audience', 'rating', 'targetScale', 'narrativePerspective', 'timeBudget', 'costLimit', 'deviationNotes', 'unresolvedQuestions', 'assumptions'] as const

function exact(value: unknown, keys: readonly string[], label: string | ProjectCopyText): asserts value is Record<string, any> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ComicMessageErrorV1('msg_e0c6fb2617', { p0: comicValidatorLabelV1(label) })
  const actual = Object.keys(value)
  const unknown = actual.filter(key => !keys.includes(key)); const missing = keys.filter(key => !actual.includes(key))
  if (unknown.length || missing.length) throw new ComicMessageErrorV1('msg_769e0c2adc', { p0: comicValidatorLabelV1(label), p1: locale => unknown.length ? unknown.join(locale === 'zh-CN' ? '、' : ', ') : comicDiagnosticTextV1(locale, 'msg_484d556139'), p2: locale => missing.length ? missing.join(locale === 'zh-CN' ? '、' : ', ') : comicDiagnosticTextV1(locale, 'msg_484d556139') })
}
function stable(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(value)) throw new ComicMessageErrorV1('msg_a342fd2f57', { p0: comicDiagnosticLabelV1(label) })
}
function strings(value: unknown, label: string, empty = false): asserts value is string[] {
  if (!Array.isArray(value) || (!empty && !value.length) || new Set(value).size !== value.length || value.some(row => typeof row !== 'string' || !row.trim())) throw new ComicMessageErrorV1('msg_a342fd2f57', { p0: comicDiagnosticLabelV1(label) })
}
function stableStrings(value: unknown, label: string, empty = false): asserts value is string[] {
  strings(value, label, empty)
  value.forEach((row, index) => stable(row, `${label}[${index}]`))
}
function parseFact(value: unknown): asserts value is AdaptationSourceFactCandidateV1 {
  exact(value, FACT_KEYS, 'SourceFact'); stable(value.stableKey, 'SourceFact.stableKey'); stableStrings(value.subjectKeys, 'SourceFact.subjectKeys', true); stableStrings(value.sourceUnitKeys, 'SourceFact.sourceUnitKeys')
  if (!['event', 'character-state', 'relationship', 'location', 'object', 'motif'].includes(value.kind) || typeof value.statement !== 'string' || !value.statement.trim() || typeof value.confidence !== 'number' || value.confidence < 0 || value.confidence > 1) throw new ComicMessageErrorV1('msg_0e4cd1ec4b')
}
function parseEdge(value: unknown): asserts value is AdaptationCausalEdgeCandidateV1 {
  exact(value, EDGE_KEYS, 'CausalEdge'); stable(value.stableKey, 'CausalEdge.stableKey'); stable(value.fromFactKey, 'fromFactKey'); stable(value.toFactKey, 'toFactKey'); stableStrings(value.sourceUnitKeys, 'sourceUnitKeys')
  if (value.fromFactKey === value.toFactKey) throw new ComicMessageErrorV1('msg_7ca68340ab')
  if (!['cause', 'enables', 'motivates', 'reveals', 'prevents'].includes(value.relation)) throw new ComicMessageErrorV1('msg_65c220e2c9')
  if (typeof value.rationale !== 'string' || !value.rationale.trim()) throw new ComicMessageErrorV1('msg_4a3219ff9f')
}
function parseDecision(value: unknown): asserts value is AdaptationDecisionCandidateV1 {
  exact(value, DECISION_KEYS, new ProjectCopyText('/source_640ae4baf96061fee1798e91', 'Decision')); stable(value.stableKey, 'Decision.stableKey'); stableStrings(value.sourceFactKeys, 'sourceFactKeys', value.action === 'add'); stableStrings(value.targetKeys, 'targetKeys', true)
  if (!['keep', 'cut', 'merge', 'reorder', 'externalize', 'add'].includes(value.action) || typeof value.rationale !== 'string' || !value.rationale.trim()) throw new ComicMessageErrorV1('msg_c117f0db79')
}
function parseJson(raw: string): unknown {
  try { return JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()) }
  catch { throw new ComicMessageErrorV1('msg_4de4630ed8') }
}

export function parseComicProfessionalPayloadV1(stage: ComicProfessionalStageV1, value: unknown): ComicProfessionalPayloadV1 {
  if (stage === 'source-analysis') { assertComicCandidateBatchV1(value, parseFact, 'SourceFact', 500); return structuredClone(value) }
  if (stage === 'causal-graph') { assertComicCandidateBatchV1(value, parseEdge, 'CausalEdge', 1_000); return structuredClone(value) }
  if (stage === 'adaptation-brief') { exact(value, BRIEF_KEYS, 'Brief'); assertAdaptationBriefV1(value as AdaptationBriefV1); return structuredClone(value as AdaptationBriefV1) }
  if (stage === 'decision-pass') { assertComicCandidateBatchV1(value, parseDecision, new ProjectCopyText('/source_640ae4baf96061fee1798e91', 'Decision'), 1_000); return structuredClone(value) }
  if (stage === 'script-adaptation') { assertComicCandidateBatchV1(value, assertComicScriptBeatCandidateV1, new ProjectCopyText('/source_994751dbb7bf6179d361602d', 'script beat'), 1_000); return structuredClone(value) }
  if (stage === 'page-rhythm') { assertComicCandidateBatchV1(value, assertComicPagePlanCandidateV1, new ProjectCopyText('/source_e5c794048ee4d3a5e7814768', 'page plan'), 1_000); return structuredClone(value) }
  if (stage === 'panel-plan') { assertComicCandidateBatchV1(value, assertComicPanelPlanCandidateV1, new ProjectCopyText('/source_bcea1e5755492feb426cc50b', 'panel plan'), 20_000); return structuredClone(value) }
  if (stage === 'visual-bible') { assertComicVisualBibleCandidateV1(value); return structuredClone(value) }
  if (stage === 'image-request') { assertComicImageRequestCandidateV1(value); return structuredClone(value) }
  if (stage === 'targeted-repair') { assertComicRepairRequestCandidateV1(value); return structuredClone(value) }
  assertComicCandidateBatchV1(value, assertComicReviewIssueCandidateV1, new ProjectCopyText('/source_b4fdee9afa537defb92d5c37', 'review issue'), 2_000, true); return structuredClone(value)
}

export function comicProfessionalInstructionV1(stage: ComicProfessionalStageV1, locale: LangCode = 'zh-CN'): string {
  const byStage: Record<ComicProfessionalStageV1, string> = {
    'source-analysis': comicGenerationTextV1(locale, 'msg_da09c2a8f7', { p0: String(FACT_KEYS.join(', ')) }),
    'causal-graph': comicGenerationTextV1(locale, 'msg_5f4f191ec1', { p0: String(EDGE_KEYS.join(', ')) }),
    'adaptation-brief': comicGenerationTextV1(locale, 'msg_31af9012f7', { p0: String(BRIEF_KEYS.join(', ')) }),
    'decision-pass': comicGenerationTextV1(locale, 'msg_91a1ce1979', { p0: String(DECISION_KEYS.join(', ')) }),
    'script-adaptation': comicGenerationTextV1(locale, 'msg_d358ee8812'),
    'page-rhythm': comicGenerationTextV1(locale, 'msg_9d0e12b350'),
    'panel-plan': comicGenerationTextV1(locale, 'msg_60126883f5'),
    'visual-bible': comicGenerationTextV1(locale, 'msg_c46995b1e7'),
    'image-request': comicGenerationTextV1(locale, 'msg_f78c0f2c36'),
    'visual-continuity-review': comicGenerationTextV1(locale, 'msg_9f0d7b624f'),
    'targeted-repair': comicGenerationTextV1(locale, 'msg_b3ae92a141'),
    'page-review': comicGenerationTextV1(locale, 'msg_92c7a047e4'),
  }
  return byStage[stage]
}

async function rootFor(scope: WorkspaceScope, adaptationProjectId: number) {
  const root = await db.adaptationProjects.get(adaptationProjectId)
  if (!root?.id || root.medium !== 'comic' || root.projectId !== scope.projectId || root.worldId !== scope.worldId || root.workId !== scope.workId) throw new ComicMessageErrorV1('msg_9e408bbdbc')
  return root
}
type ComicStageSelectionV1 = {
  locale?: LangCode
  scope: WorkspaceScope
  adaptationProjectId: number
  stage: ComicProfessionalStageV1
  sourceUnitKeys?: string[]
  targetPageKeys?: string[]
  targetPanelKeys?: string[]
  targetIssueKeys?: string[]
}

async function selectTargets(input: ComicStageSelectionV1) {
  const root = await rootFor(input.scope, input.adaptationProjectId)
  const units = await db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).sortBy('order')
  const unitKeys = new Set(units.map(row => row.sourceUnitKey)); const sourceUnitKeys = [...new Set(input.sourceUnitKeys?.length ? input.sourceUnitKeys : units.map(row => row.sourceUnitKey))]
  if (!sourceUnitKeys.length || sourceUnitKeys.some(key => !unitKeys.has(key))) throw new ComicMessageErrorV1('msg_07e0e54196')
  const pages = await db.comicPages.where('adaptationProjectId').equals(root.id!).toArray(); const pageKeys = [...new Set(input.targetPageKeys ?? [])]
  const targetPages = pages.filter(row => pageKeys.includes(row.stableKey)); if (targetPages.length !== pageKeys.length) throw new ComicMessageErrorV1('msg_8832f4c960')
  const pageIds = pages.flatMap(row => row.id == null ? [] : [row.id]); const panels = pageIds.length ? await db.comicPanels.where('pageId').anyOf(pageIds).toArray() : []
  const panelKeys = [...new Set(input.targetPanelKeys ?? [])]; const targetPanels = panels.filter(row => panelKeys.includes(row.stableKey)); if (targetPanels.length !== panelKeys.length) throw new ComicMessageErrorV1('msg_5467f632c6')
  const issues = await db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).toArray(); const issueKeys = [...new Set(input.targetIssueKeys ?? [])]
  const targetIssues = issues.filter(row => issueKeys.includes(row.stableKey) && row.status === 'open'); if (targetIssues.length !== issueKeys.length) throw new ComicMessageErrorV1('msg_de84bd850a')
  return { root, sourceUnitKeys, units, pages, panels, targetPages, targetPanels, targetIssues }
}

function requireStage(stage: ComicProfessionalStageV1, root: Awaited<ReturnType<typeof rootFor>>, counts: Record<string, number>, target: { pages: number; panels: number; issues: number }) {
  if (stage !== 'source-analysis' && !counts.facts) throw new ComicMessageErrorV1('msg_e049cc64a3')
  if (stage === 'adaptation-brief' && !counts.edges) throw new ComicMessageErrorV1('msg_19f9fb6296')
  if (!['source-analysis', 'causal-graph', 'adaptation-brief'].includes(stage) && root.briefSourceManifestVersion !== root.activeSourceManifestVersion) throw new ComicMessageErrorV1('msg_7a093ed14e')
  if (['script-adaptation', 'page-rhythm', 'panel-plan', 'visual-bible', 'image-request', 'visual-continuity-review', 'targeted-repair', 'page-review'].includes(stage) && !counts.decisions) throw new ComicMessageErrorV1('msg_76154c9795')
  if (['page-rhythm', 'panel-plan', 'visual-bible', 'image-request', 'visual-continuity-review', 'targeted-repair', 'page-review'].includes(stage) && !counts.beats) throw new ComicMessageErrorV1('msg_9515fd1b1b')
  if (['panel-plan', 'visual-bible', 'image-request', 'visual-continuity-review', 'targeted-repair', 'page-review'].includes(stage) && !counts.plans) throw new ComicMessageErrorV1('msg_9babb71566')
  if (['image-request', 'visual-continuity-review', 'targeted-repair', 'page-review'].includes(stage) && (!counts.pages || !counts.subjects)) throw new ComicMessageErrorV1('msg_bd5b1520ee')
  if (stage === 'image-request' && target.panels !== 1) throw new ComicMessageErrorV1('msg_6085cd0e90')
  if (stage === 'targeted-repair' && (target.panels !== 1 || !target.issues)) throw new ComicMessageErrorV1('msg_dc9ee84f0c')
  if (['visual-continuity-review', 'page-review'].includes(stage) && !target.pages) throw new ComicMessageErrorV1('msg_3a5cf3f395')
}

/** B31b：漫画改编阶段输入预算跟随已绑定连接的已证实容量（按本阶段输出预留），
 * 不再使用固定 48k 应用额度。容量未知时保留缺省下限，不放大作者显式上限；
 * 请求级装配/准入继续兜底。 */
const COMIC_STAGE_DEFAULT_INPUT_TOKENS_V1 = 48_000

export async function comicStageInputBudgetV1(input: {
  aiConfig?: import('../types').AIConfig
  projectId: number
  category: string
  outputReservation: number
}): Promise<number> {
  const resolved = input.aiConfig
    ?? resolveRequestConfig(useAIConfigStore.getState().config, { category: input.category, projectId: input.projectId }).config
  try {
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null) return Math.max(COMIC_STAGE_DEFAULT_INPUT_TOKENS_V1, value)
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省参考。
  }
  return COMIC_STAGE_DEFAULT_INPUT_TOKENS_V1
}

function runContract(scope: WorkspaceScope, stage: ComicProfessionalStageV1, inputBudgetTokens: number, locale: LangCode = 'zh-CN') {
  const config = STAGES[stage]; const skill = getAgentSkillV1(config.skillId); const stepId = `comic-professional:${stage}`
  return {
    version: 1 as const, objective: comicGenerationTextV1(locale, 'msg_dfce136f1e', { p0: String(comicRoleLabelV1(locale, stage)), p1: String(stage) }), workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: { contextSourceKeys: [...skill.contextSourceKeys], writeTargets: skill.writeTargets.map(row => ({ table: row.table, fields: [...row.fields], mode: 'author-confirmed' as const })) },
    executionBindings: [{ stepId, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: { maxModelCalls: 2, maxToolCalls: 0, maxInputTokens: inputBudgetTokens, maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens), maxAttemptsPerStep: 2, maxProtocolErrors: 1 },
    acceptance: [{ id: `${stepId}.candidate`, kind: 'output-present' as const, required: true }, { id: `${stepId}.author`, kind: 'author-confirmed' as const, required: true }, { id: `${stepId}.post-state`, kind: 'post-state-matches' as const, required: true }],
    verificationPlan: [{ id: `${stepId}.terminal`, kind: 'terminal' as const, verifier: `comic-${stage}-terminal-v1`, criterionIds: [`${stepId}.candidate`, `${stepId}.author`, `${stepId}.post-state`] }],
    failurePolicy: { onProtocolError: 'retry' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}
async function append<T extends AgentRunEventTypeV1>(
  scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T],
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence })
}

/** The caller owns the surrounding native transaction and Run lock. */
function appendComicEventInTransaction<T extends AgentRunEventTypeV1>(
  scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T],
) {
  const event = parseAgentRunEventV1({ version: 1, runId: snapshot.run.id,
    sequence: snapshot.projection.lastSequence + 1, generation: snapshot.projection.generation,
    projectId: snapshot.run.projectId, worldGroupId: snapshot.run.worldGroupId ?? null,
    contractHash: snapshot.run.contractHash, type, payload, createdAt: Date.now() })
  return Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({ snapshot, event, scope }))
}

class TaskStoppedWaitingError extends ComicMessageErrorV1 {
  constructor() { super('msg_f559a6225c'); this.name = 'TaskStoppedWaitingError' }
}
class TaskSourceChangedError extends ComicMessageErrorV1 {
  constructor() { super('msg_20e83eb88f'); this.name = 'TaskSourceChangedError' }
}
interface TaskWaitControlV1 {
  operationId?: string
  version: 1
  kind: 'comic-professional-task-control'
  action: 'stop-waiting'
  generation: number
  throughSequence: number
  stepId: string
}

function taskStage(snapshot: AgentRunSnapshotV1): ComicProfessionalStageV1 {
  const bindings = snapshot.contract.executionBindings ?? []
  if (bindings.length !== 1 || !bindings[0].stepId.startsWith('comic-professional:')) throw new ComicMessageErrorV1('msg_34f39e9d90')
  const stage = bindings[0].stepId.slice('comic-professional:'.length) as ComicProfessionalStageV1
  if (!Object.prototype.hasOwnProperty.call(STAGES, stage) || bindings[0].skillId !== STAGES[stage].skillId) throw new ComicMessageErrorV1('msg_ba481a8613')
  return stage
}

async function taskChannelEvents(scope: WorkspaceScope): Promise<AgentEvent[]> {
  const conversations = (await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' })).filter(row => row.purpose === 'comic-professional-tasks')
  const ids = new Set(conversations.map(row => row.id))
  return (await readOwnedRows<AgentEvent>(scope, 'agentEvents', { owner: 'work' })).filter(row => ids.has(row.conversationId))
}

function taskWaitControl(snapshot: AgentRunSnapshotV1, events: readonly AgentEvent[]): { event: AgentEvent; payload: TaskWaitControlV1 } | null {
  const stage = taskStage(snapshot)
  const expectedStepId = `comic-professional:${stage}`
  const controls: Array<{ event: AgentEvent; payload: TaskWaitControlV1 }> = []
  for (const event of events) {
    if (event.durableRunId !== snapshot.run.id || event.kind !== 'task') continue
    let value: unknown
    try { value = JSON.parse(event.payload) } catch { throw new ComicMessageErrorV1('msg_df5652704d') }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ComicMessageErrorV1('msg_3db0676745')
    const row = value as Record<string, unknown>
    const keys = ['version', 'kind', 'action', 'generation', 'throughSequence', 'stepId', ...(row.operationId === undefined ? [] : ['operationId'])]
    if (Object.keys(row).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(row, key))
      || event.role !== 'user' || row.version !== 1 || row.kind !== 'comic-professional-task-control' || row.action !== 'stop-waiting'
      || !Number.isSafeInteger(row.generation) || Number(row.generation) < 1 || Number(row.generation) > snapshot.projection.generation
      || !Number.isSafeInteger(row.throughSequence) || Number(row.throughSequence) < 1 || Number(row.throughSequence) > snapshot.projection.lastSequence
      || typeof row.stepId !== 'string' || !row.stepId.startsWith('comic-professional:')
      || (row.operationId !== undefined && !validComicAuthorOperation(row.operationId))) throw new ComicMessageErrorV1('msg_34f1abaeb7')
    const prefix = snapshot.events.find(item => item.sequence === row.throughSequence)
    if (!prefix || prefix.generation !== row.generation) throw new ComicMessageErrorV1('msg_31c4b2ff81')
    if (row.generation !== snapshot.projection.generation) continue
    if (row.stepId !== expectedStepId) throw new ComicMessageErrorV1('msg_1445998707')
    controls.push({ event, payload: row as unknown as TaskWaitControlV1 })
  }
  return controls.sort((a, b) => (a.event.id ?? 0) - (b.event.id ?? 0))[0] ?? null
}

async function assertTaskHasNoFrozenAdoption(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1): Promise<void> {
  if (snapshot.events.some(event => event.generation === snapshot.projection.generation && (
    event.type === 'adoption.started' || event.type === 'adoption.committed'
    || (event.type === 'confirmation.recorded' && event.payload.decision === 'adopt')
  ))) throw new ComicMessageErrorV1('msg_7dc0832289')
  if (snapshot.projection.lastCheckpointHash) {
    const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, snapshot.run.id)
    const payload = checkpoint?.resumePayload
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new ComicMessageErrorV1('msg_f4a6fc7b5c')
    const kind = (payload as { kind?: unknown }).kind
    if (kind === 'comic-professional-intent') throw new ComicMessageErrorV1('msg_f42421cad4')
    if (kind !== 'comic-professional-candidate') throw new ComicMessageErrorV1('msg_3f60e7efd1')
  }
}

/** Product UI policy only. Does not claim remote cancellation or mutate the Run. */
export async function stopWaitingComicProfessionalTaskV1(
  scope: WorkspaceScope, runId: number, expected: { generation: number; lastSequence: number }, locale: LangCode = 'zh-CN', authority?: ComicAuthorAuthorityV1,
): Promise<AgentEvent> {
  const captured = { scope: { ...scope }, runId, generation: expected.generation, lastSequence: expected.lastSequence }
  if (!Number.isSafeInteger(captured.generation) || captured.generation < 1 || !Number.isSafeInteger(captured.lastSequence) || captured.lastSequence < 1) throw new ComicMessageErrorV1('msg_68b631c35c')
  const initial = await readAgentRunV1(captured.scope, captured.runId)
  taskStage(initial)
  const existing = taskWaitControl(initial, await taskChannelEvents(captured.scope))
  const readExisting = (record: NonNullable<typeof existing>) => {
    if (authority && record.payload.operationId !== authority.operationId) throw new SfProjectCopyError('/source_35474c1937c7ea865c67d4a3', '[comic-task] 当前任务已由另一项作者确认停止等待')
    return record.event
  }
  if (existing?.payload.generation === captured.generation) return readExisting(existing)
  await assertTaskHasNoFrozenAdoption(captured.scope, initial)
  return withAgentRunMutationLockV1(captured.runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(captured.runId,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.agentConversations, db.agentEvents,
  ), async () => {
    const current = await readVerifiedAgentRunInTransactionV1(captured.scope, captured.runId)
    const stage = taskStage(current)
    const prior = taskWaitControl(current, await taskChannelEvents(captured.scope))
    if (prior?.payload.generation === captured.generation) return readExisting(prior)
    if (current.projection.generation !== captured.generation || current.projection.lastSequence !== captured.lastSequence) throw new ComicMessageErrorV1('msg_b4c848393f')
    if (!['planned', 'running', 'paused', 'awaiting_confirmation'].includes(current.projection.state)) throw new ComicMessageErrorV1('msg_887ae70246')
    await assertTaskHasNoFrozenAdoption(captured.scope, current)
    await authority?.assertCommitAuthority()
    const payload: TaskWaitControlV1 = { version: 1, kind: 'comic-professional-task-control', action: 'stop-waiting', generation: current.projection.generation, throughSequence: current.projection.lastSequence, stepId: `comic-professional:${stage}`, ...(authority ? { operationId: authority.operationId } : {}) }
    const conversation = await getOrCreateAgentConversation({ projectId: captured.scope.projectId, scope: captured.scope, worldGroupId: null, purpose: 'comic-professional-tasks', title: comicDiagnosticTextV1(locale, 'msg_fd2297ee48') })
    const recorded = await appendAgentEvent({ projectId: captured.scope.projectId, scope: captured.scope, conversationId: conversation.id!, durableRunId: captured.runId, kind: 'task', role: 'user', content: comicDiagnosticTextV1(locale, 'msg_bf083f1fbd'), payload })
    await authority?.assertCommitAuthority()
    return recorded
  }))
}

async function authorizeComicModelRequest(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, stage: ComicProfessionalStageV1, attempt: number, contextManifestHash: string, expectedRoot: Awaited<ReturnType<typeof rootFor>>): Promise<AgentRunSnapshotV1> {

  const captured = {
    scope: { ...scope }, runId: snapshot.run.id, generation: snapshot.projection.generation,
    lastSequence: snapshot.projection.lastSequence, contractHash: snapshot.projection.contractHash,
    stage, stepId: `comic-professional:${stage}`, attempt, contextManifestHash,
    rootId: expectedRoot.id!, rootRevision: expectedRoot.revision,
    sourceVersion: expectedRoot.activeSourceManifestVersion, sourceHash: expectedRoot.activeSourceManifestHash,

  }
  const bindingHash = await hashCanonicalValue(snapshot.contract.executionBindings?.[0])
  return withAgentRunMutationLockV1(captured.runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(captured.runId,
    db.agentRuns, db.agentRunEvents, db.agentConversations, db.agentEvents,
    // This is the existing inspectAdaptationFreshness read closure, not a
    // second source resolver or a full workspace table inventory.
    db.adaptationProjects, db.adaptationSourceUnits, db.outlineNodes, db.chapters, db.storyCores,

  ), async () => {
    const current = await readVerifiedAgentRunInTransactionV1(captured.scope, captured.runId)
    if (current.projection.generation !== captured.generation || current.projection.lastSequence !== captured.lastSequence
      || current.projection.contractHash !== captured.contractHash || taskStage(current) !== captured.stage) throw new ComicMessageErrorV1('msg_739ab29507')
    if (taskWaitControl(current, await taskChannelEvents(captured.scope))) throw new TaskStoppedWaitingError()
    const root = await db.adaptationProjects.get(captured.rootId)
    if (!root || root.medium !== 'comic' || root.projectId !== captured.scope.projectId || root.worldId !== captured.scope.worldId
      || root.workId !== captured.scope.workId || root.revision !== captured.rootRevision
      || root.activeSourceManifestVersion !== captured.sourceVersion || root.activeSourceManifestHash !== captured.sourceHash) throw new TaskSourceChangedError()

    if ((await inspectAdaptationFreshness(captured.rootId)).status !== 'unchanged') throw new TaskSourceChangedError()
    // Authorize only the exact manifest already recorded for this step.
    if (!current.events.some(event => event.type === 'context.assembled' && event.payload.stepId === captured.stepId && event.payload.manifestHash === captured.contextManifestHash)) throw new ComicMessageErrorV1('msg_73c823dce1')
    const event = parseAgentRunEventV1({ version: 1, runId: captured.runId, sequence: current.projection.lastSequence + 1,
      generation: current.projection.generation, projectId: current.run.projectId, worldGroupId: current.run.worldGroupId ?? null,
      contractHash: current.run.contractHash, type: 'model.requested', createdAt: Date.now(), payload: { stepId: captured.stepId, attempt: captured.attempt, bindingHash } })
    return appendAgentRunEventWithSettlementInTransactionV1({ snapshot: current, event, scope: captured.scope, workspaceDirty: true })
  }))
}

async function recordComicGenerationFailure(scope: WorkspaceScope, runId: number, stage: ComicProfessionalStageV1, phase: string, error: unknown, responseObserved: boolean, expected: { generation: number; contractHash: string }, responseEvidence?: { observation: unknown; persistenceFailures: readonly unknown[] }, locale: LangCode = 'zh-CN'): Promise<unknown> {
  const failures: unknown[] = [...(responseEvidence?.persistenceFailures ?? [])]
  let message = error instanceof Error ? error.message : String(error)
  let name = error instanceof Error ? error.name : 'Error'
  let detailOmitted = false
  try {
    // Reuse the existing content-safety predicate only; this is an Agent error
    // event, not a tool invocation or a fabricated exact model artifact.
    assertExactRunArtifactBodySafeV1({ artifactKind: 'tool-result', body: { message } })
  } catch {
    message = comicDiagnosticTextV1(locale, 'msg_cd725891cf')
    detailOmitted = true
  }
  try { assertExactRunArtifactBodySafeV1({ artifactKind: 'tool-result', body: { name } }) }
  catch { name = 'Error'; detailOmitted = true }
  try {
    await withAgentRunMutationLockV1(runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(runId,
      db.agentRuns, db.agentRunEvents, db.agentConversations, db.agentEvents,
    ), async () => {
      const current = await readVerifiedAgentRunInTransactionV1(scope, runId)
      if (taskStage(current) !== stage || current.projection.generation !== expected.generation || current.projection.contractHash !== expected.contractHash) throw new ComicMessageErrorV1('msg_68bf56fc37')
      const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, purpose: 'comic-professional-tasks', title: comicDiagnosticTextV1(locale, 'msg_fd2297ee48') })
      await appendAgentEvent({ projectId: scope.projectId, scope, conversationId: conversation.id!, durableRunId: runId, kind: 'error', role: 'system', content: message, payload: { version: 1, kind: 'comic-professional-task-error', stage, phase, name, message, detailOmitted } })
    }))
  } catch (cause) { failures.push(cause) }
  try {
    const current = await readAgentRunV1(scope, runId)
    if (taskStage(current) !== stage || current.projection.generation !== expected.generation || current.projection.contractHash !== expected.contractHash) throw new ComicMessageErrorV1('msg_c28171d3fa')
    if (['planned', 'running'].includes(current.projection.state)) {
      let hasCandidate = false
      try { hasCandidate = Boolean((await latest(scope, runId)).candidate) } catch { /* A preparation failure has no candidate; damaged evidence remains inspectable. */ }
      const requests = current.events.filter(event => event.type === 'model.requested').length
      const responses = current.events.filter(event => event.type === 'model.responded').length
      if (error instanceof TaskStoppedWaitingError && requests === 0) {
        await append(scope, current, 'run.cancelled', { reason: 'author-stopped-before-model-dispatch' })
      } else if (hasCandidate || current.projection.lastCheckpointHash || error instanceof TaskStoppedWaitingError || error instanceof TaskSourceChangedError || (requests > responses && !responseObserved)) {
        await append(scope, current, 'run.paused', { reason: `comic-${stage}-${hasCandidate ? 'candidate-persistence-interrupted' : current.projection.lastCheckpointHash ? 'checkpoint-verification-unavailable' : error instanceof TaskStoppedWaitingError ? 'author-stopped-waiting' : error instanceof TaskSourceChangedError ? 'source-stale' : 'model-outcome-unknown'}`, recoverable: hasCandidate })
      } else {
        await append(scope, current, 'run.failed', { code: `comic-${stage}-${phase}-failed`, retryable: false })
      }
    }
  } catch (cause) { failures.push(cause) }
  if (failures.length) {
    throw Object.assign(new ComicMessageErrorV1('msg_55517347a7', { p0: String(message) }), { cause: error, persistenceFailures: failures, ...(responseEvidence ? { observation: responseEvidence.observation } : {}) })
  }
  // Classify and persist with the original error above. Only the UI-facing
  // wrapper is sanitized; its cause keeps the original type/status evidence.
  return detailOmitted ? Object.assign(new Error(message), { name, cause: error }) : error
}

async function prepareComicStage(input: ComicStageSelectionV1) {
  const selected = await selectTargets(input); if ((await inspectAdaptationFreshness(selected.root.id!)).status !== 'unchanged') throw new SfProjectCopyError("/source_a4768b73e7f82d4c5b2a9be3", '[comic-run] 来源已变化或缺失，请先同步')
  const key = [selected.root.id!, selected.root.activeSourceManifestVersion] as [number, number]
  const [factRows, edgeRows, decisionRows, beatRows, planRows, pageCount, subjectRows, assetRows] = await Promise.all([
    db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.authorStatus === 'confirmed').toArray(),
    db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.authorStatus === 'confirmed').toArray(),
    db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.authorStatus === 'confirmed').toArray(),
    db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
    db.comicPages.where('adaptationProjectId').equals(selected.root.id!).count(), db.comicVisualSubjects.where('adaptationProjectId').equals(selected.root.id!).toArray(),
    db.comicMediaAssets.where('adaptationProjectId').equals(selected.root.id!).toArray(),
  ])
  requireStage(input.stage, selected.root, { facts: factRows.length, edges: edgeRows.length, decisions: decisionRows.length, beats: beatRows.length, plans: planRows.length, pages: pageCount, subjects: subjectRows.length }, { pages: selected.targetPages.length, panels: selected.targetPanels.length, issues: selected.targetIssues.length })
  return { selected, factRows, edgeRows, decisionRows, beatRows, planRows, subjectRows, assetRows }
}

export async function previewComicProfessionalGenerationV1(input: ComicStageSelectionV1) {
  const { selected, ...prerequisites } = await prepareComicStage(input)
  const source = selected.units.filter(unit => selected.sourceUnitKeys.includes(unit.sourceUnitKey))
  const stamp = await hashCanonicalValue({
    stage: input.stage, source: source.map(unit => unit.sourceUnitKey), root: selected.root,
    pages: selected.pages, panels: selected.panels, targetIssues: selected.targetIssues, ...prerequisites,
  })
  return { root: selected.root, stamp, sourceUnitKeys: selected.sourceUnitKeys,
    targetPageKeys: selected.targetPages.map(row => row.stableKey),
    targetPanelKeys: selected.targetPanels.map(row => row.stableKey),
    targetIssueKeys: selected.targetIssues.map(row => row.stableKey),
  }
}

export async function generateComicProfessionalCandidateV1(input: ComicStageSelectionV1 & { signal?: AbortSignal; assertMayDispatch?: () => Promise<void>; authorInstruction?: string; aiConfig?: AIConfig; runAI?: (messages: ChatMessage[]) => Promise<string>; onTaskCreated?: (task: Readonly<{ runId: number; generation: number; lastSequence: number }>) => void | Promise<void> }): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ComicProfessionalCandidateV1 }> {
  const locale = input.locale ?? 'zh-CN'
  const callbackReceiver = input
  const runAI = input.runAI
  const onTaskCreated = input.onTaskCreated
  input = { ...input, scope: { ...input.scope }, aiConfig: input.aiConfig ? { ...input.aiConfig } : undefined, sourceUnitKeys: input.sourceUnitKeys?.slice(), targetPageKeys: input.targetPageKeys?.slice(), targetPanelKeys: input.targetPanelKeys?.slice(), targetIssueKeys: input.targetIssueKeys?.slice() }
  await prepareComicGenerationLocaleV1(locale)
  if (!input.aiConfig && !input.runAI) throw new ComicMessageErrorV1('msg_205048dfe5')
  const { selected, factRows, decisionRows, beatRows, planRows, subjectRows, assetRows } = await prepareComicStage(input)
  const config = STAGES[input.stage]; const skill = getAgentSkillV1(config.skillId); const stepId = `comic-professional:${input.stage}`
  const inputBudgetTokens = await comicStageInputBudgetV1({
    aiConfig: input.aiConfig, projectId: input.scope.projectId, category: 'comic.professional',
    outputReservation: requireFixedBudgetValueV1(skill.maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({ scope: input.scope, worldGroupId: null, contract: runContract(input.scope, input.stage, inputBudgetTokens, locale) })
  let phase = 'preparation'
  let responseObserved = false
  let unavailableResponse: Awaited<ReturnType<typeof recordUnavailableCreationResponseV1>> | undefined
  try {
  await onTaskCreated?.call(callbackReceiver, Object.freeze({ runId: snapshot.run.id, generation: snapshot.projection.generation, lastSequence: snapshot.projection.lastSequence }))
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId }); snapshot = await append(input.scope, snapshot, 'step.started', { stepId, attempt: 1 })
  const inferredTargetPages = selected.targetPages.length ? selected.targetPages : selected.targetPanels.length ? selected.pages.filter(page => selected.targetPanels.some(panel => panel.pageId === page.id)) : ['visual-bible', 'image-request', 'visual-continuity-review', 'targeted-repair', 'page-review'].includes(input.stage) ? selected.pages : []
  const assembled = await assembleContext({ locale, projectId: input.scope.projectId, scope: input.scope, sourceKeys: [...skill.contextSourceKeys], adaptationProjectId: selected.root.id!, adaptationSourceManifestVersion: selected.root.activeSourceManifestVersion, adaptationSourceUnitKeys: selected.sourceUnitKeys, comicPageIds: inferredTargetPages.flatMap(row => row.id == null ? [] : [row.id]), modelConfig: input.aiConfig, provider: input.aiConfig?.provider, model: input.aiConfig?.model, inputBudgetMaxTokens: inputBudgetTokens })
  let activeContextManifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId, attempt: 1, projectId: input.scope.projectId, worldGroupId: null, declaredSourceKeys: [...skill.contextSourceKeys], assembled, readerVersion: `comic-${input.stage}-context-v1` })
  snapshot = await append(input.scope, snapshot, 'context.assembled', { stepId, attempt: 1, manifestHash: activeContextManifest.manifestHash })
  const targetKeys = [...selected.targetPages.map(row => row.stableKey), ...selected.targetPanels.map(row => row.stableKey), ...selected.targetIssues.map(row => row.stableKey)]
  const panelSubjectKeys = [...new Set(selected.panels.flatMap(panel => [...(panel.subjectStates ?? []), ...(panel.continuityRefs ?? [])].map(row => row.subjectKey)))]
  const referenceClosure = [
    ['causal-graph', 'decision-pass', 'script-adaptation'].includes(input.stage) ? comicGenerationTextV1(locale, 'msg_89cbbe5b31', { p0: String(factRows.map(row => row.stableKey).join(', ')) }) : '',
    input.stage === 'script-adaptation' ? comicGenerationTextV1(locale, 'msg_50526ac94e', { p0: String(decisionRows.map(row => row.stableKey).join(', ')) }) : '',
    input.stage === 'page-rhythm' ? comicGenerationTextV1(locale, 'msg_2c00a4a568', { p0: String(beatRows.map(row => row.stableKey).join(', ')) }) : '',
    input.stage === 'panel-plan' ? comicGenerationTextV1(locale, 'msg_1c518ec8df', { p0: String(planRows.map(row => `${row.stableKey}=${row.expectedPanelCount}`).join(', ')) }) : '',
    input.stage === 'visual-bible' ? comicGenerationTextV1(locale, 'msg_612ceecc1b', { p0: String(panelSubjectKeys.join(', ')) }) : '',
    ['image-request', 'targeted-repair'].includes(input.stage) ? comicGenerationTextV1(locale, 'msg_98416ee55b', { p0: String(subjectRows.map(row => row.stableKey).join(', ')) }) : '',
    ['image-request', 'targeted-repair'].includes(input.stage) && selected.targetPanels[0] ? comicGenerationTextV1(locale, 'msg_08946f8881', { p0: String(selected.targetPanels[0].revision), p1: String(JSON.stringify(selected.targetPanels[0].protectedAreas ?? [])), p2: String([...new Set([...(selected.targetPanels[0].subjectStates ?? []), ...(selected.targetPanels[0].continuityRefs ?? [])].map(row => row.subjectKey))].join(', ')) }) : '',
    ['visual-continuity-review', 'page-review'].includes(input.stage) ? comicGenerationTextV1(locale, 'msg_9c389af2bb', { p0: String(subjectRows.map(row => row.stableKey).join(', ') || comicGenerationTextV1(locale, 'msg_4340212967')), p1: String(assetRows.map(row => row.stableKey).join(', ') || comicGenerationTextV1(locale, 'msg_4340212967')) }) : '',
  ].filter(Boolean).join('\n')
  const system = [comicGenerationTextV1(locale, 'msg_6213c83fea', { p0: String(comicRoleLabelV1(locale, input.stage)) }), comicGenerationTextV1(locale, 'msg_44eb6e2f3a'), comicGenerationTextV1(locale, 'msg_f35c411405'), comicGenerationTextV1(locale, 'msg_6f69ae6172', { p0: String(JSON.stringify(selected.root.targetSpec)) }), input.stage === 'source-analysis' ? comicGenerationTextV1(locale, 'msg_e8e3bd4ec2', { p0: String(selected.sourceUnitKeys.join(', ')) }) : '', referenceClosure, targetKeys.length ? comicGenerationTextV1(locale, 'msg_9ac197865a', { p0: String(targetKeys.join(', ')) }) : '', input.authorInstruction?.trim() ? comicGenerationTextV1(locale, 'msg_14f0ae471c', { p0: String(input.authorInstruction.trim()) }) : '', comicGenerationTextV1(locale, 'msg_ac1775cc77', { p0: String(assembled.text) })].filter(Boolean).join('\n\n')
  const messages: ChatMessage[] = [{ role: 'system', content: system }, { role: 'user', content: comicProfessionalInstructionV1(input.stage, locale) }]
  const attemptedMessages: ChatMessage[][] = [messages]
  const invoke = async (attemptMessages: ChatMessage[], attempt: number): Promise<string> => {
    phase = 'request'; responseObserved = false
    input.signal?.throwIfAborted()
    await input.assertMayDispatch?.()
    const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot, stepId, attempt,
      contextManifestHash: activeContextManifest.manifestHash, messages: attemptMessages })
    snapshot = prepared.snapshot
    snapshot = await authorizeComicModelRequest(input.scope, snapshot, input.stage, attempt, activeContextManifest.manifestHash, selected.root)
    const result: ChatResult = {}
    let output: string
    const deadline = AbortSignal.timeout(COMIC_MODEL_TIMEOUT_MS)
    const signal = input.signal ? AbortSignal.any([deadline, input.signal]) : deadline
    try {
      output = await (runAI ? runAI.call(callbackReceiver, attemptMessages)
        : chat(attemptMessages, input.aiConfig!, { category: `comic.${input.stage}`, projectId: input.scope.projectId, configOverrides: { maxTokens: 0 }, contextOverflowPolicy: 'reject' }, signal, result))
    }
    catch (error) {
      const failed = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
      unavailableResponse = failed
      snapshot = failed.snapshot
      if (error instanceof DOMException && error.name === 'TimeoutError') throw Object.assign(new ComicMessageErrorV1('msg_30a49a15d7', { p0: String(COMIC_MODEL_TIMEOUT_MS / 1_000) }), { cause: failed.error })
      throw failed.error
    }
    responseObserved = true; phase = 'response-persistence'
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result })
    snapshot = await append(input.scope, snapshot, 'model.responded', { stepId, attempt, outputHash: await hashCanonicalValue({ raw: output }) })
    phase = 'protocol'
    return output
  }
  const parseForRun = (output: string): ComicProfessionalPayloadV1 => {
    let parsed = parseComicProfessionalPayloadV1(input.stage, parseJson(output))
    if (['image-request', 'targeted-repair'].includes(input.stage) && selected.targetPanels[0]) {
      parsed = { ...(parsed as ComicImageRequestCandidateV1 | ComicRepairRequestCandidateV1), panelKey: selected.targetPanels[0].stableKey, expectedPanelRevision: selected.targetPanels[0].revision, protectedAreas: structuredClone(selected.targetPanels[0].protectedAreas ?? []) }
    }
    if (['visual-continuity-review', 'page-review'].includes(input.stage) && selected.targetPages.length === 1) {
      parsed = (parsed as ComicReviewIssueCandidateV1[]).map(row => ({ ...row, pageKey: selected.targetPages[0].stableKey }))
    }
    const allowedSources = new Set(selected.sourceUnitKeys)
    const invalidSources = (rows: Array<{ sourceUnitKeys: string[] }>) => [...new Set(rows.flatMap(row => row.sourceUnitKeys.filter(key => !allowedSources.has(key))))]
    if (input.stage === 'source-analysis') {
      const invalid = invalidSources(parsed as AdaptationSourceFactCandidateV1[])
      if (invalid.length) throw new ComicMessageErrorV1('msg_7f01830745', { p0: String(invalid.join('、')) })
    }
    if (input.stage === 'causal-graph') {
      const allowedFacts = new Set(factRows.map(row => row.stableKey)); const rows = parsed as AdaptationCausalEdgeCandidateV1[]
      const invalid = [...new Set(rows.flatMap(row => [row.fromFactKey, row.toFactKey].filter(key => !allowedFacts.has(key))))]
      if (invalid.length) throw new ComicMessageErrorV1('msg_36cd0630b2', { p0: String(invalid.join('、')) })
      const invalidSourceKeys = invalidSources(rows); if (invalidSourceKeys.length) throw new ComicMessageErrorV1('msg_7a900fd4ae', { p0: String(invalidSourceKeys.join('、')) })
    }
    if (input.stage === 'script-adaptation') {
      const allowedFacts = new Set(factRows.map(row => row.stableKey)); const allowedDecisions = new Set(decisionRows.map(row => row.stableKey)); const rows = parsed as ComicScriptBeatCandidateV1[]
      const invalidFacts = [...new Set(rows.flatMap(row => row.causalFactKeys.filter(key => !allowedFacts.has(key))))]; const invalidDecisions = [...new Set(rows.flatMap(row => row.decisionKeys.filter(key => !allowedDecisions.has(key))))]
      if (invalidFacts.length || invalidDecisions.length) throw new ComicMessageErrorV1('msg_d05bab2971', { p0: String([...invalidFacts, ...invalidDecisions].join('、')) })
      const invalidSourceKeys = invalidSources(rows); if (invalidSourceKeys.length) throw new ComicMessageErrorV1('msg_0ea0ef9531', { p0: String(invalidSourceKeys.join('、')) })
    }
    if (input.stage === 'page-rhythm') {
      const allowedBeats = new Set(beatRows.map(row => row.stableKey)); const invalid = [...new Set((parsed as ComicPagePlanCandidateV1[]).flatMap(row => row.beatKeys.filter(key => !allowedBeats.has(key))))]
      if (invalid.length) throw new ComicMessageErrorV1('msg_624b2e153a', { p0: String(invalid.join('、')) })
    }
    if (input.stage === 'panel-plan') {
      const allowedPlans = new Set(planRows.map(row => row.stableKey)); const allowedSubjects = new Set(factRows.flatMap(row => row.subjectKeys)); const rows = parsed as ComicPanelPlanCandidateV1[]
      const invalidPlans = [...new Set(rows.map(row => row.pagePlanKey).filter(key => !allowedPlans.has(key)))]; const invalidSubjects = [...new Set(rows.flatMap(row => [...row.subjectStates, ...row.continuityRefs].map(ref => ref.subjectKey).filter(key => !allowedSubjects.has(key))))]
      if (invalidPlans.length || invalidSubjects.length) throw new ComicMessageErrorV1('msg_7ddc60d889', { p0: String([...invalidPlans, ...invalidSubjects].join('、')) })
      const invalidSourceKeys = invalidSources(rows); if (invalidSourceKeys.length) throw new ComicMessageErrorV1('msg_d03ab5c618', { p0: String(invalidSourceKeys.join('、')) })
    }
    if (input.stage === 'visual-bible') {
      const body = parsed as ComicVisualBibleCandidateV1; const actual = new Set(body.subjects.map(row => row.stableKey)); const missing = panelSubjectKeys.filter(key => !actual.has(key)); const invalidSourceKeys = invalidSources(body.subjects)
      if (missing.length) throw new ComicMessageErrorV1('msg_e0a9120472', { p0: String(missing.join('、')) })
      if (invalidSourceKeys.length) throw new ComicMessageErrorV1('msg_c1352d6223', { p0: String(invalidSourceKeys.join('、')) })
    }
    if (['image-request', 'targeted-repair'].includes(input.stage)) {
      const body = parsed as ComicImageRequestCandidateV1 | ComicRepairRequestCandidateV1; const panel = selected.targetPanels[0]; const allowedSubjects = new Set(subjectRows.map(row => row.stableKey)); const requiredSubjects = [...new Set([...(panel?.subjectStates ?? []), ...(panel?.continuityRefs ?? [])].map(row => row.subjectKey))]
      const invalidSubjects = body.referenceSubjectKeys.filter(key => !allowedSubjects.has(key)); const missingSubjects = requiredSubjects.filter(key => !body.referenceSubjectKeys.includes(key)); const expectedFrames = (panel?.protectedAreas ?? []).map(row => [row.x, row.y, row.width, row.height]); const actualFrames = body.protectedAreas.map(row => [row.x, row.y, row.width, row.height])
      if (!panel || body.panelKey !== panel.stableKey || body.expectedPanelRevision !== panel.revision) throw new ComicMessageErrorV1('msg_dab45d7f51')
      if (invalidSubjects.length || missingSubjects.length) throw new ComicMessageErrorV1('msg_3a54e42439', { p0: String([...invalidSubjects, ...missingSubjects].join('、')) })
      if (JSON.stringify(actualFrames) !== JSON.stringify(expectedFrames)) throw new ComicMessageErrorV1('msg_5b5a9f541e')
      if (input.stage === 'targeted-repair') { const issueKeys = (body as ComicRepairRequestCandidateV1).issueKeys; const expectedIssueKeys = selected.targetIssues.map(row => row.stableKey); if (issueKeys.length !== expectedIssueKeys.length || expectedIssueKeys.some(key => !issueKeys.includes(key))) throw new ComicMessageErrorV1('msg_9347cf3a11') }
    }
    if (['visual-continuity-review', 'page-review'].includes(input.stage)) {
      const rows = parsed as ComicReviewIssueCandidateV1[]; const allowedPages = new Set(selected.targetPages.map(row => row.stableKey)); const targetPageIds = new Set(selected.targetPages.flatMap(row => row.id == null ? [] : [row.id])); const allowedPanels = new Set(selected.panels.filter(row => targetPageIds.has(row.pageId)).map(row => row.stableKey)); const allowedSubjects = new Set(subjectRows.map(row => row.stableKey)); const allowedAssets = new Set(assetRows.map(row => row.stableKey))
      const invalidTargets = rows.flatMap(row => [!allowedPages.has(row.pageKey) ? row.pageKey : '', row.panelKey && !allowedPanels.has(row.panelKey) ? row.panelKey : '', row.subjectKey && !allowedSubjects.has(row.subjectKey) ? row.subjectKey : '', row.assetKey && !allowedAssets.has(row.assetKey) ? row.assetKey : ''].filter(Boolean)); const invalidSourceKeys = invalidSources(rows)
      if (invalidTargets.length) throw new ComicMessageErrorV1('msg_eefb8ff8a9', { p0: String([...new Set(invalidTargets)].join('、')) })
      if (invalidSourceKeys.length) throw new ComicMessageErrorV1('msg_6d50b351c2', { p0: String(invalidSourceKeys.join('、')) })
    }
    return parsed
  }
  let attempt = 1; let raw = await invoke(messages, attempt); let payload: ComicProfessionalPayloadV1
  try { payload = parseForRun(raw) }
  catch (firstError) {
    snapshot = await append(input.scope, snapshot, 'step.failed', { stepId, attempt, code: `comic-${input.stage}-protocol-failed`, retryable: true, category: 'protocol', action: 'retry' })
    attempt = 2; snapshot = await append(input.scope, snapshot, 'step.started', { stepId, attempt })
    activeContextManifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId, attempt, projectId: input.scope.projectId, worldGroupId: null, declaredSourceKeys: [...skill.contextSourceKeys], assembled, readerVersion: `comic-${input.stage}-context-v1` })
    snapshot = await append(input.scope, snapshot, 'context.assembled', { stepId, attempt, manifestHash: activeContextManifest.manifestHash })
    const repairMessages: ChatMessage[] = [
      { role: 'system', content: comicGenerationTextV1(locale, 'msg_c173530fab') },
      { role: 'user', content: comicGenerationTextV1(locale, 'msg_98d9431c32', { p0: String(input.stage), p1: String(comicProfessionalInstructionV1(input.stage, locale)), p2: String(input.locale !== undefined && firstError instanceof LocalizedDomainError ? firstError.formatNative(locale) : firstError instanceof Error ? firstError.message : String(firstError)), p3: String(raw) }) },
    ]
    attemptedMessages.push(repairMessages); raw = await invoke(repairMessages, attempt)
    try { payload = parseForRun(raw) }
    catch (error) { snapshot = await append(input.scope, snapshot, 'step.failed', { stepId, attempt, code: `comic-${input.stage}-protocol-failed`, retryable: false, category: 'protocol', action: 'fail' }); await append(input.scope, snapshot, 'run.failed', { code: `comic-${input.stage}-protocol-failed`, retryable: false }); throw error }
  }
  phase = 'candidate-persistence'
  const revisionTargets = ['visual-continuity-review', 'page-review'].includes(input.stage) ? selected.panels.filter(panel => selected.targetPages.some(page => page.id === panel.pageId)) : selected.targetPanels
  const body = { ...(input.locale === undefined ? {} : { locale }), version: 1 as const, kind: 'comic-professional-candidate' as const, portable: false as const, stage: input.stage, projectId: input.scope.projectId, worldId: input.scope.worldId, workId: input.scope.workId, adaptationProjectId: selected.root.id!, adaptationRevision: selected.root.revision, sourceManifestVersion: selected.root.activeSourceManifestVersion, sourceManifestHash: selected.root.activeSourceManifestHash, sourceUnitKeys: selected.sourceUnitKeys, targetPageKeys: selected.targetPages.map(row => row.stableKey), targetPanelKeys: revisionTargets.map(row => row.stableKey), targetIssueKeys: selected.targetIssues.map(row => row.stableKey), targetPanelRevisions: Object.fromEntries(revisionTargets.map(row => [row.stableKey, row.revision])), contextManifestHash: activeContextManifest.manifestHash, promptHash: await hashCanonicalValue(attemptedMessages), modelOutputHash: await hashCanonicalValue({ raw }), payload, payloadHash: await hashCanonicalValue(payload) }
  const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate }); snapshot = saved.snapshot
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId, attempt, candidateHash: candidate.candidateHash, requiresConfirmation: true })
  return { snapshot, candidate }
  } catch (error) {
    throw await recordComicGenerationFailure(input.scope, snapshot.run.id, input.stage, phase, error, responseObserved, { generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash }, unavailableResponse, locale)
  }
}

async function parseCandidate(value: unknown): Promise<ComicProfessionalCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ComicMessageErrorV1('msg_708d045088')
  const row = value as ComicProfessionalCandidateV1
  if (row.version !== 1 || row.kind !== 'comic-professional-candidate' || row.portable !== false || !COMIC_PROFESSIONAL_STAGES_V1.includes(row.stage)) throw new ComicMessageErrorV1('msg_ae78c258c1')
  if (row.locale !== undefined && !isLangCode(row.locale)) throw new ComicMessageErrorV1('msg_ae78c258c1')
  parseComicProfessionalPayloadV1(row.stage, row.payload); if (await hashCanonicalValue(row.payload) !== row.payloadHash) throw new ComicMessageErrorV1('msg_db7bec47dc')
  const { candidateHash: _candidateHash, ...body } = row; if (await hashCanonicalValue(body) !== row.candidateHash) throw new ComicMessageErrorV1('msg_669b8d76b8')
  return row
}
async function latest(scope: WorkspaceScope, runId: number): Promise<{ candidate: ComicProfessionalCandidateV1; intent: ComicProfessionalIntentV1 | null }> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId); if (!checkpoint) throw new ComicMessageErrorV1('msg_addece56d3')
  return parseProfessionalCheckpointV1(checkpoint.resumePayload)
}

async function parseProfessionalCheckpointV1(payload: unknown): Promise<{ candidate: ComicProfessionalCandidateV1; intent: ComicProfessionalIntentV1 | null }> {
  const value = payload as any
  if (value?.kind === 'comic-professional-intent') { const candidate = await parseCandidate(value.candidate); const authorPayload = parseComicProfessionalPayloadV1(candidate.stage, value.authorPayload); if (await hashCanonicalValue(authorPayload) !== value.authorPayloadHash) throw new ComicMessageErrorV1('msg_bf64e2b6c5'); if (value.allowReplaceDownstream != null && typeof value.allowReplaceDownstream !== 'boolean') throw new ComicMessageErrorV1('msg_3145fd79c1'); if (value.operationId !== undefined && !validComicAuthorOperation(value.operationId)) throw new SfProjectCopyError('/source_3a4e52ca5af9d3e4da07b043', '[comic-run] 作者操作标识无效'); if (typeof value.authorVisualInspectionConfirmed !== 'boolean') throw new ComicMessageErrorV1('msg_0641de2108'); const { intentHash: _intentHash, ...body } = value; if (await hashCanonicalValue(body) !== value.intentHash) throw new ComicMessageErrorV1('msg_a7506f7fd8'); return { candidate, intent: value as ComicProfessionalIntentV1 } }
  return { candidate: await parseCandidate(value), intent: null }
}

export interface ComicProfessionalTaskV1 {
  id: number
  stage: ComicProfessionalStageV1 | null
  status: AgentRunSnapshotV1['projection']['state'] | 'unverified'
  verified: boolean
  generation: number
  lastSequence: number
  requestedAttempts: number
  respondedAttempts: number
  hasUnresolvedRequest: boolean
  candidateState: 'missing' | 'available' | 'intent' | 'unchecked' | 'unverified'
  stoppedWaiting: boolean
  controlVerified: boolean
  resuming: boolean
  canStopWaiting: boolean
  canRecoverCandidate: boolean
  diagnostics: string[]
  rawResponseReferences: string[]
}

interface ComicProfessionalTaskDetailV1 {
  task: ComicProfessionalTaskV1
  snapshot: AgentRunSnapshotV1
  candidate?: ComicProfessionalCandidateV1
  authorPayload?: ComicProfessionalPayloadV1
  decisionOperationId?: string
  stopWaitingOperationId?: string
}

async function inspectTask(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, channelEvents: readonly AgentEvent[], verifyCandidate = true): Promise<ComicProfessionalTaskDetailV1> {
  const stage = taskStage(snapshot)
  const requests = snapshot.events.filter(event => event.type === 'model.requested').length
  const responses = snapshot.events.filter(event => event.type === 'model.responded').length
  const task: ComicProfessionalTaskV1 = {
    id: snapshot.run.id, stage, status: snapshot.projection.state, verified: true,
    generation: snapshot.projection.generation, lastSequence: snapshot.projection.lastSequence,
    requestedAttempts: requests, respondedAttempts: responses, hasUnresolvedRequest: requests > responses,
    candidateState: snapshot.projection.lastCheckpointHash ? 'unchecked' : 'missing', stoppedWaiting: false, controlVerified: true,
    resuming: false, canStopWaiting: false, canRecoverCandidate: false, diagnostics: [],
    rawResponseReferences: snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : []),
  }
  let stopWaitingOperationId: string | undefined
  try {
    const control = taskWaitControl(snapshot, channelEvents)
    task.stoppedWaiting = Boolean(control)
    stopWaitingOperationId = control?.payload.operationId
  }
  catch (error) { task.controlVerified = false; task.diagnostics.push(error instanceof Error ? error.message : String(error)) }
  for (const event of channelEvents) {
    if (event.durableRunId !== snapshot.run.id || event.kind !== 'error') continue
    try {
      const payload = JSON.parse(event.payload) as Record<string, unknown>
      if (payload.version === 1 && payload.kind === 'comic-professional-task-error' && payload.stage === stage && typeof payload.message === 'string') task.diagnostics.push(payload.message)
    } catch { task.diagnostics.push('任务诊断记录损坏，原运行证据仍保留。') }
  }
  if (!task.diagnostics.length) {
    const failure = [...snapshot.events].reverse().find(event => event.type === 'run.failed' || event.type === 'run.paused' || event.type === 'step.failed')
    if (failure?.type === 'run.paused') task.diagnostics.push(failure.payload.reason)
    else if (failure?.type === 'run.failed' || failure?.type === 'step.failed') task.diagnostics.push(failure.payload.code)
  }
  const detail: ComicProfessionalTaskDetailV1 = { task, snapshot, stopWaitingOperationId }
  const hasAdoption = snapshot.events.some(event => event.generation === snapshot.projection.generation && (
    event.type === 'adoption.started' || event.type === 'adoption.committed' || (event.type === 'confirmation.recorded' && event.payload.decision === 'adopt')
  ))
  if (verifyCandidate && (snapshot.projection.lastCheckpointHash || Object.values(snapshot.projection.steps).some(step => step.candidateHash))) {
    try {
      const state = await latest(scope, snapshot.run.id)
      const candidate = state.candidate
      const current = await readAgentRunV1(scope, snapshot.run.id)
      if (current.projection.generation !== snapshot.projection.generation || current.projection.lastSequence !== snapshot.projection.lastSequence || current.projection.contractHash !== snapshot.projection.contractHash) throw new ComicMessageErrorV1('msg_c9abd0ee54')
      if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId || candidate.workId !== scope.workId || candidate.stage !== stage) throw new ComicMessageErrorV1('msg_ed4177b4f4')
      detail.candidate = candidate
      if (state.intent) {
        detail.authorPayload = state.intent.authorPayload
        detail.decisionOperationId = state.intent.operationId
      }
      task.candidateState = state.intent ? 'intent' : 'available'
      task.resuming = Boolean(state.intent) && ['running', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)
      const step = snapshot.projection.steps[`comic-professional:${stage}`]
      task.canRecoverCandidate = !state.intent && !step?.candidateHash && step?.status === 'running' && ['running', 'paused', 'recovering'].includes(snapshot.projection.state) && task.controlVerified
    } catch (error) {
      task.candidateState = 'unverified'
      task.diagnostics.push(error instanceof Error ? error.message : String(error))
    }
  }
  task.canStopWaiting = task.controlVerified && !task.stoppedWaiting && !hasAdoption && task.candidateState !== 'intent' && task.candidateState !== 'unverified'
    && ['planned', 'running', 'paused', 'awaiting_confirmation'].includes(snapshot.projection.state)
  return detail
}

/** Read-only inspection: never repairs events or dispatches a model. */
export async function readComicProfessionalTaskV1(scope: WorkspaceScope, runId: number): Promise<ComicProfessionalTaskDetailV1> {
  const capturedScope = { ...scope }
  const snapshot = await readAgentRunV1(capturedScope, runId)
  return inspectTask(capturedScope, snapshot, await taskChannelEvents(capturedScope))
}

async function assertFresh(scope: WorkspaceScope, candidate: ComicProfessionalCandidateV1) {
  const root = await rootFor(scope, candidate.adaptationProjectId); if (root.revision !== candidate.adaptationRevision || root.activeSourceManifestVersion !== candidate.sourceManifestVersion || root.activeSourceManifestHash !== candidate.sourceManifestHash || (await inspectAdaptationFreshness(root.id!)).status !== 'unchanged') throw new ComicMessageErrorV1('msg_8b773628bc')
  const pages = await db.comicPages.where('adaptationProjectId').equals(root.id!).toArray(); const pageIds = pages.flatMap(row => row.id == null ? [] : [row.id]); const panels = pageIds.length ? await db.comicPanels.where('pageId').anyOf(pageIds).filter(row => candidate.targetPanelKeys.includes(row.stableKey)).toArray() : []
  if (panels.length !== candidate.targetPanelKeys.length || panels.some(row => candidate.targetPanelRevisions[row.stableKey] !== row.revision)) throw new ComicMessageErrorV1('msg_6da19b8602')
  return root
}
async function writeFormal(scope: WorkspaceScope, intent: ComicProfessionalIntentV1, commit: ComicFormalCommitV1 = {}) {
  const candidate = intent.candidate; const root = await assertFresh(scope, candidate); const payload = intent.authorPayload
  if (candidate.stage === 'source-analysis') return adoptAdaptationSourceFactsV1({ ...commit, scope, adaptationProjectId: root.id!, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, items: (payload as AdaptationSourceFactCandidateV1[]).map(row => ({ candidate: row, authorStatus: 'confirmed' })), replaceExisting: false })
  if (candidate.stage === 'causal-graph') return adoptAdaptationCausalEdgesV1({ ...commit, scope, adaptationProjectId: root.id!, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, items: (payload as AdaptationCausalEdgeCandidateV1[]).map(row => ({ candidate: row, authorStatus: 'confirmed' })) })
  if (candidate.stage === 'adaptation-brief') { const saved = await saveAdaptationBriefDraft({ adaptationProjectId: root.id!, brief: payload as AdaptationBriefV1, expectedRevision: root.revision }); return confirmAdaptationBrief({ adaptationProjectId: root.id!, expectedRevision: saved.revision }) }
  if (candidate.stage === 'decision-pass') return adoptAdaptationDecisionsV1({ ...commit, scope, adaptationProjectId: root.id!, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, items: (payload as AdaptationDecisionCandidateV1[]).map(row => ({ candidate: row, authorStatus: 'confirmed' })) })
  if (candidate.stage === 'script-adaptation') return adoptComicScriptBeatsV1({ ...commit, scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, candidates: payload as ComicScriptBeatCandidateV1[], allowReplaceDownstream:intent.allowReplaceDownstream })
  if (candidate.stage === 'page-rhythm') return adoptComicPagePlansV1({ ...commit, locale: candidate.locale, scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, candidates: payload as ComicPagePlanCandidateV1[], allowReplaceDownstream:intent.allowReplaceDownstream })
  if (candidate.stage === 'panel-plan') return adoptComicPanelPlansV1({ ...commit, locale: candidate.locale, scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, candidates: payload as ComicPanelPlanCandidateV1[], allowReplaceExisting:intent.allowReplaceDownstream })
  if (candidate.stage === 'visual-bible') return adoptComicVisualBibleV1({ ...commit, scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, candidate: payload as ComicVisualBibleCandidateV1, allowReplaceExisting:intent.allowReplaceDownstream })
  if (candidate.stage === 'image-request') return adoptComicImageRequestV1({ ...commit, locale: candidate.locale, scope, expectedAdaptationRevision: root.revision, candidate: payload as ComicImageRequestCandidateV1 })
  if (candidate.stage === 'targeted-repair') return adoptComicRepairRequestV1({ ...commit, locale: candidate.locale, scope, expectedAdaptationRevision: root.revision, candidate: payload as ComicRepairRequestCandidateV1 })
  return adoptComicReviewIssuesV1({ ...commit, scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, reviewKind: candidate.stage === 'page-review' ? 'page' : 'visual', targetPageKeys: candidate.targetPageKeys, expectedPanelRevisions: candidate.targetPanelRevisions, candidates: payload as ComicReviewIssueCandidateV1[], visualInspectionConfirmed: intent.authorVisualInspectionConfirmed })
}
async function postStateHash(candidate: ComicProfessionalCandidateV1): Promise<string> {
  const hash = (value: unknown) => Dexie.waitFor(hashCanonicalValue(value))
  const key = [candidate.adaptationProjectId, candidate.sourceManifestVersion] as [number, number]
  if (candidate.stage === 'source-analysis') return hash(await db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'causal-graph') return hash(await db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'decision-pass') return hash(await db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'script-adaptation') return hash(await db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'page-rhythm') return hash(await db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'panel-plan' || candidate.stage === 'image-request' || candidate.stage === 'targeted-repair') return hash(await db.comicPanels.where('workId').equals(candidate.workId).toArray())
  if (candidate.stage === 'visual-bible') return hash({ root: await db.adaptationProjects.get(candidate.adaptationProjectId), subjects: await db.comicVisualSubjects.where('adaptationProjectId').equals(candidate.adaptationProjectId).toArray() })
  if (candidate.stage === 'adaptation-brief') return hash((await db.adaptationProjects.get(candidate.adaptationProjectId))?.brief)
  const pages = await db.comicPages.where('adaptationProjectId').equals(candidate.adaptationProjectId)
    .filter(page => candidate.targetPageKeys.includes(page.stableKey)).toArray()
  const panels = pages.length ? await db.comicPanels.where('pageId').anyOf(pages.map(page => page.id!)).toArray() : []
  const issues = await db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key)
    .filter(issue => candidate.targetPageKeys.includes(issue.pageKey)).toArray()
  return hash({ pages, panels, issues })
}

function fields(row: Record<string, any>, keys: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(keys.map(key => [key, structuredClone(row[key])]))
}
async function rowsMatch(rows: Array<Record<string, any>>, payload: Array<Record<string, any>>, keys: readonly string[]): Promise<boolean> {
  const byKey = new Map(rows.map(row => [row.stableKey, row])); const actual = payload.map(row => byKey.get(row.stableKey)).filter(Boolean) as Array<Record<string, any>>
  return actual.length === payload.length && await hashCanonicalValue(actual.map(row => fields(row, keys))) === await hashCanonicalValue(payload.map(row => fields(row, keys)))
}
/** Narrows the crash window where the domain transaction committed before the run event did. */
async function formalAlreadyApplied(candidate: ComicProfessionalCandidateV1, payload: ComicProfessionalPayloadV1): Promise<boolean> {
  const root = await db.adaptationProjects.get(candidate.adaptationProjectId); if (!root) return false
  const key = [candidate.adaptationProjectId, candidate.sourceManifestVersion] as [number, number]
  if (candidate.stage === 'source-analysis') return root.revision === candidate.adaptationRevision + 1 && rowsMatch(await db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload as any[], FACT_KEYS)
  if (candidate.stage === 'causal-graph') return root.revision === candidate.adaptationRevision + 1 && rowsMatch(await db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload as any[], EDGE_KEYS)
  if (candidate.stage === 'adaptation-brief') return root.revision === candidate.adaptationRevision + 2 && root.briefSourceManifestVersion === candidate.sourceManifestVersion && await hashCanonicalValue(root.brief) === await hashCanonicalValue(payload)
  if (candidate.stage === 'decision-pass') return root.revision === candidate.adaptationRevision + 1 && rowsMatch(await db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload as any[], DECISION_KEYS)
  if (candidate.stage === 'script-adaptation') return root.revision === candidate.adaptationRevision + 1 && rowsMatch(await db.comicScriptBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload as any[], ['stableKey', 'sectionKey', 'chapterNumber', 'order', 'narrativeFunction', 'visualAction', 'dialogueIntent', 'emotion', 'causalFactKeys', 'decisionKeys', 'sourceUnitKeys', 'estimatedPanels'])
  if (candidate.stage === 'page-rhythm') return root.revision === candidate.adaptationRevision + 1 && rowsMatch(await db.comicPagePlans.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload as any[], ['stableKey', 'chapterNumber', 'pageNumber', 'order', 'goal', 'beatKeys', 'endReveal', 'pageTurn', 'expectedPanelCount', 'textBudget'])
  if (candidate.stage === 'panel-plan') {
    if (root.revision !== candidate.adaptationRevision + 1) return false
    const pages = await db.comicPages.where('adaptationProjectId').equals(root.id!).toArray(); const panels = pages.length ? await db.comicPanels.where('pageId').anyOf(pages.map(row => row.id!)).toArray() : []
    return rowsMatch(panels, payload as any[], ['stableKey', 'order', 'nextPanelKey', 'frame', 'narrativeFunction', 'moment', 'shot', 'subjectStates', 'protectedAreas', 'continuityRefs', 'lettering'])
  }
  if (candidate.stage === 'visual-bible') {
    const body = payload as ComicVisualBibleCandidateV1; if (root.revision !== candidate.adaptationRevision + 1 || await hashCanonicalValue(root.visualBible) !== await hashCanonicalValue(body.global)) return false
    return rowsMatch(await db.comicVisualSubjects.where('adaptationProjectId').equals(root.id!).toArray(), body.subjects as any[], ['stableKey', 'kind', 'label', 'design'])
  }
  if (candidate.stage === 'image-request' || candidate.stage === 'targeted-repair') {
    if (root.revision !== candidate.adaptationRevision) return false
    const body = payload as ComicImageRequestCandidateV1; const panel = await db.comicPanels.where('[workId+stableKey]').equals([candidate.workId, body.panelKey]).first()
    return Boolean(panel && panel.revision === body.expectedPanelRevision + 1 && panel.visualPrompt === body.visualPrompt.trim() && panel.negativePrompt === body.negativePrompt.trim() && await hashCanonicalValue(panel.protectedAreas ?? []) === await hashCanonicalValue(body.protectedAreas))
  }
  if (root.revision !== candidate.adaptationRevision + 1) return false
  const pages = await db.comicPages.where('adaptationProjectId').equals(root.id!).filter(row => candidate.targetPageKeys.includes(row.stableKey)).toArray(); const panels = pages.length ? await db.comicPanels.where('pageId').anyOf(pages.map(row => row.id!)).toArray() : []
  const reviewField = candidate.stage === 'page-review' ? 'narrativeReviewRevision' : 'visualReviewRevision'
  if (panels.some(panel => panel[reviewField] !== panel.revision || (candidate.stage === 'visual-continuity-review' && (panel.visualReviewBasis !== 'author-visual' || !panel.visualReviewedAt)))) return false
  return rowsMatch(await db.comicReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload as any[], ['stableKey', 'category', 'severity', 'pageKey', 'panelKey', 'subjectKey', 'assetKey', 'evidence', 'problem', 'suggestion', 'sourceUnitKeys'])
}

/** Freeze authorization first; Brief content, confirmation and terminal evidence
 * then commit together. No current-value equality can manufacture an adoption. */
async function adoptComicBriefAtomically(
  input: Parameters<typeof adoptComicProfessionalCandidateV1>[0], loaded: AgentRunSnapshotV1,
  initial: Awaited<ReturnType<typeof latest>>,
): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ComicProfessionalCandidateV1; receiptHash: string }> {
  const candidate = initial.candidate
  const stepId = `comic-professional:${candidate.stage}`
  let intent = initial.intent
  if (intent) {
    if (input.authority && input.authority.operationId !== intent.operationId) throw new SfProjectCopyError('/source_f401469fb5bb15bd7eeefb52', '[comic-run] 恢复操作与冻结的作者意图不一致')
    if (input.authorPayload !== undefined
      && await hashCanonicalValue(parseComicProfessionalPayloadV1(candidate.stage, input.authorPayload)) !== intent.authorPayloadHash) {
      throw new ComicMessageErrorV1('msg_0bb811f374')
    }
    if (input.allowReplaceDownstream === true && !intent.allowReplaceDownstream) {
      throw new ComicMessageErrorV1('msg_6161143b17')
    }
  } else {
    if (loaded.projection.state !== 'awaiting_confirmation') throw new ComicMessageErrorV1('msg_8f12fc858f')
    await assertFresh(input.scope, candidate)
    const authorPayload = parseComicProfessionalPayloadV1(candidate.stage, input.authorPayload ?? candidate.payload)
    const body = { version: 1 as const, kind: 'comic-professional-intent' as const, allowReplaceDownstream: input.allowReplaceDownstream === true, authorVisualInspectionConfirmed: false,
      ...(input.authority ? { operationId: input.authority.operationId } : {}),
      candidate, authorPayload, authorPayloadHash: await hashCanonicalValue(authorPayload) }
    intent = { ...body, intentHash: await hashCanonicalValue(body) }
    loaded = (await createAgentRunCheckpointV1({ ...input.authority?.checkpoint, scope: input.scope, runId: loaded.run.id,
      expectedLastSequence: loaded.projection.lastSequence, resumePayload: intent })).snapshot
  }
  const frozen = intent
  const result = await withAgentRunMutationLockV1(input.runId, () => db.transaction('rw',
    agentRunScopeTransactionTablesV1(input.runId, ...adaptationBriefTransactionTablesV1(),
      db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.comicPages, db.comicPanels), async () => {
      let snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
      if (!checkpoint) throw new ComicMessageErrorV1('msg_818be813c8')
      // Await the native reader normally; keep only pure payload hashing alive.
      const current = await Dexie.waitFor(parseProfessionalCheckpointV1(checkpoint.resumePayload))
      if (current.candidate.candidateHash !== candidate.candidateHash || current.intent?.intentHash !== frozen.intentHash
        || snapshot.projection.generation !== loaded.projection.generation
        || snapshot.projection.contractHash !== loaded.projection.contractHash) {
        throw new ComicMessageErrorV1('msg_0b0177adc3')
      }
      if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) {
        return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
      }
      if (!['awaiting_confirmation', 'running', 'verifying'].includes(snapshot.projection.state)
        || snapshot.projection.lastSequence !== loaded.projection.lastSequence
        || snapshot.projection.steps[stepId]?.candidateHash !== candidate.candidateHash) {
        throw new ComicMessageErrorV1('msg_fbd7734b95')
      }
      await input.authority?.assertCommitAuthority()
      if (snapshot.projection.state === 'awaiting_confirmation') {
        await assertFresh(input.scope, candidate)
        snapshot = await appendComicEventInTransaction(input.scope, snapshot, 'confirmation.recorded',
          { stepId, candidateHash: candidate.candidateHash, decision: 'adopt' })
      }
      if (snapshot.projection.steps[stepId]?.confirmation !== 'adopt') throw new ComicMessageErrorV1('msg_01ee9f7565')
      const starts = snapshot.events.filter(event => event.type === 'adoption.started'
        && event.generation === snapshot.projection.generation && event.payload.stepId === stepId
        && event.payload.candidateHash === candidate.candidateHash)
      if (starts.some(event => event.type === 'adoption.started'
        && event.payload.intentHash != null && event.payload.intentHash !== frozen.intentHash)) {
        throw new ComicMessageErrorV1('msg_e333e97bc3')
      }
      if (!starts.length) {
        snapshot = await appendComicEventInTransaction(input.scope, snapshot, 'adoption.started',
          { stepId, candidateHash: candidate.candidateHash, intentHash: frozen.intentHash })
        await Dexie.waitFor(Promise.resolve(input.onDurableBoundary?.('adoption.started', structuredClone(snapshot))))
      }
      let adoptionHash = snapshot.projection.steps[stepId]?.adoptionHash
      if (!adoptionHash) {
        // Existing +1/+2 rows without adoption evidence remain stale: they may
        // belong to another author. New failures roll this entire write back.
        await writeFormal(input.scope, frozen)
        await Dexie.waitFor(Promise.resolve(input.onDurableBoundary?.('formal.written', structuredClone(snapshot))))
      }
      const root = await rootFor(input.scope, candidate.adaptationProjectId)
      if (root.revision !== candidate.adaptationRevision + 2
        || root.activeSourceManifestVersion !== candidate.sourceManifestVersion
        || root.activeSourceManifestHash !== candidate.sourceManifestHash
        || root.briefSourceManifestVersion !== candidate.sourceManifestVersion
        || (await inspectAdaptationFreshness(root.id!)).status !== 'unchanged'
        || await Dexie.waitFor(hashCanonicalValue(root.brief)) !== frozen.authorPayloadHash) {
        throw new ComicMessageErrorV1('msg_582c792314')
      }
      const stateHash = await Dexie.waitFor(hashCanonicalValue(root.brief))
      const expectedAdoption = await Dexie.waitFor(hashCanonicalValue({ intentHash: frozen.intentHash, stateHash }))
      if (adoptionHash && adoptionHash !== expectedAdoption) throw new ComicMessageErrorV1('msg_4a9ebf198b')
      if (!adoptionHash) {
        adoptionHash = expectedAdoption
        snapshot = await appendComicEventInTransaction(input.scope, snapshot, 'adoption.committed',
          { stepId, candidateHash: candidate.candidateHash, adoptionHash })
        await Dexie.waitFor(Promise.resolve(input.onDurableBoundary?.('adoption.committed', structuredClone(snapshot))))
      }
      if (snapshot.projection.steps[stepId]?.status === 'running') {
        snapshot = await appendComicEventInTransaction(input.scope, snapshot, 'step.succeeded',
          { stepId, attempt: snapshot.projection.steps[stepId]?.attempt ?? 1, outputHash: adoptionHash })
      }
      if (snapshot.projection.state === 'running') {
        snapshot = await appendComicEventInTransaction(input.scope, snapshot, 'verification.started',
          { verifierSetVersion: `comic-adaptation-brief-terminal-v1` })
      }
      const receipt = await Dexie.waitFor(createVerificationReceiptV1({
        version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash,
        contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash], adoptionEventIds: [],
        postStateHash: stateHash, verifierSetVersion: `comic-adaptation-brief-terminal-v1`, criteria: [
          { id: `${stepId}.candidate`, status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
          { id: `${stepId}.author`, status: 'passed', evidenceRefs: [`intent:${frozen.intentHash}`] },
          { id: `${stepId}.post-state`, status: 'passed', evidenceRefs: [`post-state:${stateHash}`] },
        ], acceptedAt: Date.now(),
      }))
      snapshot = await appendComicEventInTransaction(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
      await input.authority?.assertCommitAuthority()
      return { snapshot, candidate, receiptHash: receipt.receiptHash }
    }))
  // This callback observes a committed terminal, so a host failure here cannot
  // leave a successful Brief hidden behind an unfinished Run.
  await input.onDurableBoundary?.('verification.accepted', structuredClone(result.snapshot))
  return result
}

function validComicAuthorOperation(value: unknown): value is string {
  return typeof value === 'string' && /^op_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value)
}

interface ComicAuthorAuthorityV1 {
  operationId: string
  assertCommitAuthority: () => Promise<void>
  expectedLastSequence?: number
  checkpoint?: AgentRunCheckpointAuthorityV1
}

export async function adoptComicProfessionalCandidateV1(input: { scope: WorkspaceScope; runId: number; allowReplaceDownstream?: boolean; authorPayload?: ComicProfessionalPayloadV1; authorVisualInspectionConfirmed?: boolean; authority?: ComicAuthorAuthorityV1; onDurableBoundary?: (boundary: 'adoption.started' | 'formal.written' | 'adoption.committed' | 'verification.accepted', snapshot: AgentRunSnapshotV1) => void | Promise<void> }): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ComicProfessionalCandidateV1; receiptHash: string }> {
  input = { ...input, scope: { ...input.scope },
    authorPayload: input.authorPayload === undefined ? undefined : structuredClone(input.authorPayload) }
  const scope = { ...input.scope }; const runId = input.runId
  let snapshot = await readAgentRunV1(scope, runId); const state = await latest(scope, runId); const candidate = state.candidate; const stepId = `comic-professional:${candidate.stage}`; let intent = state.intent
  if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId || candidate.workId !== scope.workId) throw new ComicMessageErrorV1('msg_8e7a3342c8')
  const current = await readAgentRunV1(scope, runId)
  if (current.projection.generation !== snapshot.projection.generation || current.projection.lastSequence !== snapshot.projection.lastSequence || current.projection.contractHash !== snapshot.projection.contractHash) throw new ComicMessageErrorV1('msg_7bbe87b8f6')
  if (input.authority?.expectedLastSequence !== undefined && snapshot.projection.lastSequence !== input.authority.expectedLastSequence) {
    throw new SfProjectCopyError('/source_5dc1f453ee9e669cfc53521d', '[comic-run] 待确认运行已推进，请重新核对候选')
  }
  if (taskStage(snapshot) !== candidate.stage || snapshot.projection.steps[stepId]?.candidateHash !== candidate.candidateHash) throw new ComicMessageErrorV1('msg_d652a448d7')
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  // A nonportable imported intent is evidence, never fresh write authority.
  // This preflight does not make the existing domain/receipt crash window atomic.
  if (!['awaiting_confirmation', 'running', 'verifying'].includes(snapshot.projection.state)) throw new ComicMessageErrorV1('msg_3de81f8852')
  await rootFor(scope, candidate.adaptationProjectId)
  if (candidate.stage === 'adaptation-brief') return adoptComicBriefAtomically(input, snapshot, state)
  if (intent) {
    if (input.authority && input.authority.operationId !== intent.operationId) throw new SfProjectCopyError('/source_f401469fb5bb15bd7eeefb52', '[comic-run] 恢复操作与冻结的作者意图不一致')
    if (input.authorPayload !== undefined && await hashCanonicalValue(parseComicProfessionalPayloadV1(candidate.stage, input.authorPayload)) !== intent.authorPayloadHash) {
      throw new SfProjectCopyError('/source_24fce68454a5098fc2142d79', '[comic-run] 恢复不能改写已冻结的作者候选')
    }
  } else {
    if (snapshot.projection.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_27a6dd2a1a8e786817c4e70f", '[comic-run] 候选不在可采纳状态')
    await assertFresh(scope, candidate)
    if (candidate.stage === 'visual-continuity-review' && !input.authorVisualInspectionConfirmed) {
      throw new SfProjectCopyError("/source_00c0e1c7f82b3f24155017bc", '[comic-run] 请先查看目标页实际成图并明确确认视觉检查')
    }
    const authorPayload = parseComicProfessionalPayloadV1(candidate.stage, input.authorPayload ?? candidate.payload)
    const body = { version: 1 as const, kind: 'comic-professional-intent' as const,
      ...(input.authority ? { operationId: input.authority.operationId } : {}),
      allowReplaceDownstream: input.allowReplaceDownstream === true, candidate, authorPayload,
      authorPayloadHash: await hashCanonicalValue(authorPayload),
      authorVisualInspectionConfirmed: candidate.stage === 'visual-continuity-review' && input.authorVisualInspectionConfirmed === true,
    }
    intent = { ...body, intentHash: await hashCanonicalValue(body) }
    const saved = await createAgentRunCheckpointV1({
      ...input.authority?.checkpoint, scope, runId, expectedLastSequence: snapshot.projection.lastSequence, resumePayload: intent,
    })
    snapshot = saved.snapshot
  }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    await input.authority?.assertCommitAuthority()
    snapshot = await append(scope, snapshot, 'confirmation.recorded', { stepId, candidateHash: candidate.candidateHash, decision: 'adopt' })
  }
  if (snapshot.projection.steps[stepId]?.confirmation !== 'adopt') throw new SfProjectCopyError('/source_c4e3470a400492fc9c451c0e', '[comic-run] 缺少原作者确认')
  const start = snapshot.events.find(event => event.type === 'adoption.started' && event.generation === snapshot.projection.generation && event.payload.stepId === stepId)
  if (start?.type === 'adoption.started' && start.payload.intentHash && start.payload.intentHash !== intent.intentHash) throw new SfProjectCopyError('/source_9e34ccaeecee5244aee55d45', '[comic-run] 冻结的采纳意图已变化')
  if (!start) {
    snapshot = await append(scope, snapshot, 'adoption.started', { stepId, candidateHash: candidate.candidateHash, intentHash: intent.intentHash })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  }
  let adoptionHash = snapshot.projection.steps[stepId]?.adoptionHash
  if (!adoptionHash && intent.operationId) {
    const authority = input.authority
    const frozen = intent
    const expectedSequence = snapshot.projection.lastSequence
    let receiptHash: string | undefined
    await withAgentRunMutationLockV1(runId, () => writeFormal(scope, frozen, {
      commitTables: agentRunScopeTransactionTablesV1(runId, db.agentRuns, db.agentRunEvents),
      assertCommitAuthority: async () => {
        await authority?.assertCommitAuthority()
        const current = await readVerifiedAgentRunInTransactionV1(scope, runId)
        if (current.projection.lastSequence !== expectedSequence) throw new SfProjectCopyError('/source_4dca3fff6ec02bbf9523a2f1', '[comic-run] 采纳期间原任务已变化')
        const stateHash = await postStateHash(candidate)
        const outputHash = await Dexie.waitFor(hashCanonicalValue({ intentHash: frozen.intentHash, stateHash }))
        const committed = await appendComicEventInTransaction(scope, current, 'adoption.committed',
          { stepId, candidateHash: candidate.candidateHash, adoptionHash: outputHash })
        const verified = await finishComicAdoption(scope, committed, frozen, outputHash, stateHash, appendComicEventInTransaction)
        snapshot = verified.snapshot
        receiptHash = verified.receiptHash
        await authority?.assertCommitAuthority()
      },
    }))
    if (!receiptHash) throw new SfProjectCopyError('/source_e7a99657c9c32a6d6d34ea68', '[comic-run] 未保存正式采纳凭据')
    await input.onDurableBoundary?.('verification.accepted', snapshot)
    return { snapshot, candidate, receiptHash }
  } else if (!adoptionHash) {
    if (!await formalAlreadyApplied(candidate, intent.authorPayload)) {
      try { await writeFormal(scope, intent) }
      catch (error) {
        snapshot = await readAgentRunV1(scope, runId); const step = snapshot.projection.steps[stepId]
        if (step?.status === 'running') snapshot = await append(scope, snapshot, 'step.failed', { stepId, attempt: step.attempt, code: `comic-${candidate.stage}-adoption-validation-failed`, retryable: false, category: 'deterministic', action: 'fail' })
        if (snapshot.projection.state !== 'failed') await append(scope, snapshot, 'run.failed', { code: `comic-${candidate.stage}-adoption-validation-failed`, retryable: false })
        throw error
      }
    }
    await input.onDurableBoundary?.('formal.written', snapshot); const stateHash = await postStateHash(candidate); adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, stateHash }); snapshot = await append(scope, snapshot, 'adoption.committed', { stepId, candidateHash: candidate.candidateHash, adoptionHash }); await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  const stateHash = await postStateHash(candidate)
  if (input.authority && await hashCanonicalValue({ intentHash: intent.intentHash, stateHash }) !== adoptionHash) {
    throw new SfProjectCopyError('/source_87cf2e549a0a5c5ca990e6bb', '[comic-run] 正式采纳后态与原凭据不一致')
  }
  const result = await finishComicAdoption(scope, snapshot, intent, adoptionHash, stateHash, append)
  await input.onDurableBoundary?.('verification.accepted', result.snapshot)
  return { ...result, candidate }
}

async function finishComicAdoption(
  scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, intent: ComicProfessionalIntentV1, adoptionHash: string,
  stateHash: string, record: typeof append,
) {
  const { candidate } = intent
  const stepId = `comic-professional:${candidate.stage}`
  if (snapshot.projection.steps[stepId]?.status === 'running') {
    snapshot = await record(scope, snapshot, 'step.succeeded', { stepId, attempt: snapshot.projection.steps[stepId].attempt, outputHash: adoptionHash })
  }
  const verifierSetVersion = `comic-${candidate.stage}-terminal-v1`
  if (snapshot.projection.state === 'running') snapshot = await record(scope, snapshot, 'verification.started', { verifierSetVersion })
  const receipt = await Dexie.waitFor(createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash], adoptionEventIds: [],
    postStateHash: stateHash, verifierSetVersion, criteria: [
      { id: `${stepId}.candidate`, status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: `${stepId}.author`, status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: `${stepId}.post-state`, status: 'passed', evidenceRefs: [`post-state:${stateHash}`] },
    ], acceptedAt: Date.now(),
  }))
  snapshot = await record(scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  return { snapshot, receiptHash: receipt.receiptHash }
}

export async function readPendingComicProfessionalCandidateV1(scope: WorkspaceScope): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ComicProfessionalCandidateV1; recovering?: boolean; authorPayload?: ComicProfessionalPayloadV1 } | null> {
  const capturedScope = { ...scope }
  const tasks = (await listComicProfessionalTasksV1(capturedScope)).sort((a, b) => Number(b.resuming) - Number(a.resuming) || b.id - a.id)
  for (const task of tasks) {
    if (!task.verified || (!task.resuming && (!task.controlVerified || task.stoppedWaiting || task.status !== 'awaiting_confirmation'))) continue
    try {
      const detail = await readComicProfessionalTaskV1(capturedScope, task.id)
      if (!detail.candidate) continue
      // A waiting policy may not hide an already-frozen adoption intent.
      if (detail.task.resuming) return { snapshot: detail.snapshot, candidate: detail.candidate, recovering: true, authorPayload: detail.authorPayload }
      if (detail.task.controlVerified && !detail.task.stoppedWaiting && detail.task.status === 'awaiting_confirmation') return { snapshot: detail.snapshot, candidate: detail.candidate }
    } catch { /* Task history separately exposes unavailable evidence. */ }
  }
  return null
}

export async function rejectComicProfessionalCandidateV1(
  scope: WorkspaceScope, runId: number, authority?: ComicAuthorAuthorityV1 & { candidateHash: string },
): Promise<void> {
  let snapshot = await readAgentRunV1(scope, runId)
  const state = await latest(scope, runId)
  if (state.intent || snapshot.projection.state !== 'awaiting_confirmation') throw new ComicMessageErrorV1('msg_bcea1bf8fd')
  const stepId = `comic-professional:${state.candidate.stage}`
  if (authority) {
    await withAgentRunMutationLockV1(runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(runId, db.agentRuns, db.agentRunEvents), async () => {
      const current = await readVerifiedAgentRunInTransactionV1(scope, runId)
      if (taskStage(current) !== state.candidate.stage || current.projection.steps[stepId]?.candidateHash !== authority.candidateHash
        || current.projection.lastSequence !== (authority.expectedLastSequence ?? snapshot.projection.lastSequence)
        || current.projection.state !== 'awaiting_confirmation') {
        throw new SfProjectCopyError('/source_4ca1bdfe5bd2c3785c34bcd6', '[comic-run] 当前候选已变化')
      }
      await authority.assertCommitAuthority()
      const confirmed = await appendComicEventInTransaction(scope, current, 'confirmation.recorded', { stepId, candidateHash: authority.candidateHash, decision: 'reject' })
      await appendComicEventInTransaction(scope, confirmed, 'run.cancelled', { reason: 'author-rejected-comic:' + authority.operationId })
      await authority.assertCommitAuthority()
    }))
    return
  }
  snapshot = await append(scope, snapshot, 'confirmation.recorded', { stepId, candidateHash: state.candidate.candidateHash, decision: 'reject' })
  await append(scope, snapshot, 'run.cancelled', { reason: `author-rejected-comic-${state.candidate.stage}` })
}

/** Task history does not depend on the existence or validity of a candidate. */
export async function listComicProfessionalTasksV1(scope: WorkspaceScope): Promise<ComicProfessionalTaskV1[]> {
  const capturedScope = { ...scope }
  const rows = (await readOwnedRows<AgentRunRecord>(capturedScope, 'agentRuns', { owner: 'work' })).filter(row => row.contractJson.includes('comic-professional:'))
  const channelEvents = await taskChannelEvents(capturedScope)
  const tasks: ComicProfessionalTaskV1[] = []
  for (const row of rows) {
    if (!row.id) continue
    try {
      const snapshot = await readAgentRunV1(capturedScope, row.id)
      const terminal = ['completed', 'cancelled', 'failed'].includes(snapshot.projection.state)
      tasks.push((await inspectTask(capturedScope, snapshot, channelEvents, !terminal)).task)
    } catch (error) {
      tasks.push({ id: row.id, stage: null, status: 'unverified', verified: false,
        generation: row.generation, lastSequence: row.lastSequence, requestedAttempts: 0, respondedAttempts: 0,
        hasUnresolvedRequest: false, candidateState: 'unverified', stoppedWaiting: false, controlVerified: false,
        resuming: false, canStopWaiting: false, canRecoverCandidate: false,
        diagnostics: [error instanceof Error ? error.message : String(error)], rawResponseReferences: [] })
    }
  }
  return tasks.sort((a, b) => b.id - a.id)
}

interface ComicCandidateRecoveryV1 {
  version: 1
  kind: 'comic-professional-candidate-recovery'
  operationId: string
  runId: number
  generation: number
  recoveredSequence: number
  checkpointHash: string
  candidateHash: string
  stage: ComicProfessionalStageV1
}

export async function readComicCandidateRecoveryV1(scope: WorkspaceScope, runId: number, operationId: string) {
  const snapshot = await readAgentRunV1(scope, runId)
  const stage = taskStage(snapshot)
  const events = await taskChannelEvents(scope)
  for (const event of events) {
    if (event.durableRunId !== runId || event.kind !== 'message' || event.role !== 'user') continue
    let value: ComicCandidateRecoveryV1
    try { value = JSON.parse(event.payload) } catch { continue }
    if (value?.version !== 1 || value.kind !== 'comic-professional-candidate-recovery' || value.operationId !== operationId
      || value.stage !== stage || value.runId !== runId) continue
    const recovered = snapshot.events.find(row => row.sequence === value.recoveredSequence)
    if (recovered?.type === 'candidate.persisted' && recovered.generation === value.generation
      && recovered.payload.candidateHash === value.candidateHash && recovered.payload.stepId === `comic-professional:${stage}`
      && snapshot.events.some(row => row.type === 'checkpoint.created' && row.generation === value.generation
        && row.sequence < value.recoveredSequence && row.payload.checkpointHash === value.checkpointHash)) return value
  }
}

/** Explicit, zero-model recovery of an already verified candidate checkpoint. */
export async function recoverComicProfessionalCandidateV1(scope: WorkspaceScope, runId: number,
  expected: { generation: number; lastSequence: number; candidateHash: string },
  authority?: { operationId: string; assertCommitAuthority: (transaction: Transaction) => Promise<void> },
): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ComicProfessionalCandidateV1 }> {
  const captured = { scope: { ...scope }, runId, generation: expected.generation, lastSequence: expected.lastSequence, candidateHash: expected.candidateHash }
  if (!/^[a-f0-9]{64}$/.test(captured.candidateHash)) throw new ComicMessageErrorV1('msg_bf5db8d3e0')
  if (authority && !validComicAuthorOperation(authority.operationId)) throw new SfProjectCopyError('/source_13d934c2527c0b57305c5797', '[comic-task] 恢复操作标识无效')
  const verified = await readLatestVerifiedAgentRunCheckpointV1(captured.scope, captured.runId)
  if (!verified) throw new ComicMessageErrorV1('msg_34f27186d6')
  const candidate = await parseCandidate(verified.resumePayload)
  const snapshot = verified.snapshot
  const stage = taskStage(snapshot)
  const step = `comic-professional:${stage}`
  if (candidate.projectId !== captured.scope.projectId || candidate.worldId !== captured.scope.worldId || candidate.workId !== captured.scope.workId
    || candidate.stage !== stage || candidate.candidateHash !== captured.candidateHash || snapshot.projection.generation !== captured.generation) throw new ComicMessageErrorV1('msg_79bb252d7c')
  if (!authority && snapshot.projection.state === 'awaiting_confirmation' && snapshot.projection.steps[step]?.candidateHash === captured.candidateHash) return { snapshot, candidate }
  if (snapshot.projection.lastSequence !== captured.lastSequence || !['running', 'paused', 'recovering'].includes(snapshot.projection.state)) throw new ComicMessageErrorV1('msg_05c2c6adec')
  await assertTaskHasNoFrozenAdoption(captured.scope, snapshot)
  await assertFresh(captured.scope, candidate)
  const checkpointHash = verified.checkpoint.checkpointHash
  return withAgentRunMutationLockV1(captured.runId, () => db.transaction('rw', agentRunScopeTransactionTablesV1(captured.runId,
    db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.agentRunArtifacts, db.agentConversations, db.agentEvents,
    db.adaptationProjects, db.adaptationSourceUnits, db.outlineNodes, db.chapters, db.storyCores,
    db.comicPages, db.comicPanels,
  ), async transaction => {
    const latestCheckpoint = await readLatestVerifiedAgentRunCheckpointV1(captured.scope, captured.runId)
    if (!latestCheckpoint || latestCheckpoint.checkpoint.checkpointHash !== checkpointHash) throw new SfProjectCopyError("/source_e1eadb8847b7795ef992d69e", '[comic-task] 恢复依据已变化')
    let current = latestCheckpoint.snapshot
    if (taskStage(current) !== stage || current.projection.generation !== captured.generation) throw new ComicMessageErrorV1('msg_8dbbfe074f')
    taskWaitControl(current, await taskChannelEvents(captured.scope))
    if (!authority && current.projection.state === 'awaiting_confirmation' && current.projection.steps[step]?.candidateHash === candidate.candidateHash) return { snapshot: current, candidate }
    if (current.projection.lastSequence !== captured.lastSequence || !['running', 'paused', 'recovering'].includes(current.projection.state)) {
      throw new ComicMessageErrorV1('msg_c79a3d3b17')
    }
    await assertTaskHasNoFrozenAdoption(captured.scope, current)
    await assertFresh(captured.scope, candidate)
    return Dexie.waitFor((async () => {
      if (authority) await authority.assertCommitAuthority(transaction)
      if (current.projection.state !== 'running') current = await resumeVerifiedAgentRunCheckpointInTransactionV1(latestCheckpoint, transaction)
      const activeStep = current.projection.steps[step]
      if (!activeStep || activeStep.status !== 'running' || activeStep.candidateHash) throw new ComicMessageErrorV1('msg_11056d796e')
      const event = parseAgentRunEventV1({ version: 1, runId: captured.runId, sequence: current.projection.lastSequence + 1,
        generation: current.projection.generation, projectId: current.run.projectId, worldGroupId: current.run.worldGroupId ?? null,
        contractHash: current.run.contractHash, type: 'candidate.persisted', createdAt: Date.now(), payload: { stepId: step, attempt: activeStep.attempt,
          candidateHash: candidate.candidateHash, requiresConfirmation: true } })
      const recovered = await appendPrivilegedAgentRunEventInTransactionV1(current, event, undefined, transaction)
      if (authority) {
        const conversation = await getOrCreateAgentConversation({ projectId: captured.scope.projectId, scope: captured.scope,
          worldGroupId: null, purpose: 'comic-professional-tasks', title: getProjectCopy().text('/source_a9b4c111ec347742396290d7') }, transaction)
        const payload: ComicCandidateRecoveryV1 = { version: 1, kind: 'comic-professional-candidate-recovery', operationId: authority.operationId,
          runId: captured.runId, generation: captured.generation, recoveredSequence: event.sequence, checkpointHash, candidateHash: candidate.candidateHash, stage }
        await appendAgentEvent({ projectId: captured.scope.projectId, conversationId: conversation.id!, scope: captured.scope, durableRunId: captured.runId,
          kind: 'message', role: 'user', content: getProjectCopy().text('/source_cfb59c17c1833fcfda45225e'), payload }, transaction)
        await authority.assertCommitAuthority(transaction)
      }
      return { snapshot: recovered, candidate }
    })())
  }))
}
