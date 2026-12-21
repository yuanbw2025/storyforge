import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie from 'dexie'
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './owner-scope'
/** Existing Master entry point with one exact opt-in product branch. It owns
 * no data, client, budget tracker, Run format or adoption writer. */
import { runDurableMasterAgentPlanV1, findResumableMasterAgentRunV1 as findLegacyResumableMasterAgentRunV1 } from './master-durable'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1, recoverPendingMasterAgentAdoptionsV1,
  type MasterAgentCandidateAdoptionRefV1, type MasterAgentCandidateAuthorityV1 } from './master-adoption'
import { verifyMasterAgentRunV1 } from './master-verification'
import { readAgentRunV1 } from './event-store'
import type { WorkspaceScope } from '../../types'
import type { MasterAgentPlan } from '../orchestrator'
import { splitLongformPlanAtChapterV1, publishLongformContinuationV1 } from '../longform-stage-queue'
import { prepareMasterChapterPostAdoptionV1, recoverLongformPhaseHandoffV1 } from '../master-post-adoption'
import { readAgentEvents } from '../conversations'
import { parseMasterWorkflowSelectionV1 } from '../workflow-catalog'
import { parseWorldviewFieldTaskV2 } from '../worldview-field-v2-contract'
import { isWorldviewFieldPlanV2, isWorldviewFieldRunV2, runWorldviewFieldMasterV2,
  adoptWorldviewMasterCandidateV2, rejectWorldviewMasterCandidateV2, verifyWorldviewMasterV2,
  recoverWorldviewMasterAdoptionsV2, type WorldviewMasterInputV2 } from './worldview-field-v2-durable'

/** New closed product tasks must be validated by their own strict DTO before
 * the frozen V1 splitter, which deliberately knows none of these fields. */
export async function admitPreparedMasterPlanV2(plan: MasterAgentPlan): Promise<{ current: MasterAgentPlan; remaining: MasterAgentPlan | null }> {
  const frozen = structuredClone(plan)
  if (Array.isArray(frozen.tasks) && frozen.tasks.length === 1 && frozen.tasks[0]?.skillId === 'world-origin.worldview-field.v2') {
    if (!frozen || typeof frozen !== 'object' || Object.keys(frozen).some(key => !['summary','tasks','workflow'].includes(key))
      || typeof frozen.summary !== 'string' || !frozen.summary.trim()) throw new SfProjectCopyError("/source_c9705dbd1ecb086f02070fec", '世界基座新计划的外层身份无效。')
    const workflow = parseMasterWorkflowSelectionV1(frozen.workflow)
    if (workflow.workflowId !== 'single-domain-direct') throw new SfProjectCopyError("/source_7118a37655f356b5af615a72", '世界基座新计划必须是准确的单字段任务。')
    const task = await parseWorldviewFieldTaskV2(frozen.tasks[0])
    return { current: { summary: frozen.summary, tasks: [task], workflow }, remaining: null }
  }
  return splitLongformPlanAtChapterV1(frozen)
}

export async function runMasterWithWorldviewV2(input: Omit<WorldviewMasterInputV2, 'scope'> & { scope: AgentRunOwnerScopeV1 }) {
  if (!isWorkAgentRunScopeV1(input.scope)) return runDurableMasterAgentPlanV1(input)
  const exact = input.runId == null ? isWorldviewFieldPlanV2(input.plan) : isWorldviewFieldRunV2(await readAgentRunV1(input.scope,input.runId))
  return exact ? runWorldviewFieldMasterV2({ ...input, scope: input.scope }) : runDurableMasterAgentPlanV1(input)
}

export function worldviewCandidateAuthorityFromMasterV1(authority?: MasterAgentCandidateAuthorityV1) {
  return authority && { candidateHash: authority.candidateHash, expectedLastSequence: authority.expectedLastSequence,
    operationId: authority.operationFingerprint, async assertMayCommit() {
      const transaction = Dexie.currentTransaction
      if (!transaction?.active || transaction.mode !== 'readwrite') throw new SfProjectCopyError('/source_92b85ebe6f835feaf6b94370', '缺少世界基座的原生作者事务。')
      await authority.assertCommitAuthority(transaction)
    } }
}

export async function adoptMasterWithWorldviewV2(input:MasterAgentCandidateAdoptionRefV1) {
  return isWorkAgentRunScopeV1(input.scope) && isWorldviewFieldRunV2(await readAgentRunV1(input.scope,input.runId))
    ? adoptWorldviewMasterCandidateV2({ ...input, scope: input.scope, authority: worldviewCandidateAuthorityFromMasterV1(input.external) })
    : commitMasterAgentCandidateAdoptionV1(input)
}
export async function rejectMasterWithWorldviewV2(input:MasterAgentCandidateAdoptionRefV1, reason?: string) {
  return isWorkAgentRunScopeV1(input.scope) && isWorldviewFieldRunV2(await readAgentRunV1(input.scope,input.runId))
    ? rejectWorldviewMasterCandidateV2({ ...input, scope: input.scope, authority: worldviewCandidateAuthorityFromMasterV1(input.external) }, reason)
    : rejectMasterAgentCandidateV1(input, reason)
}
export async function verifyMasterWithWorldviewV2(input:{scope:AgentRunOwnerScopeV1;runId:number;now?:number}) {
  return isWorkAgentRunScopeV1(input.scope) && isWorldviewFieldRunV2(await readAgentRunV1(input.scope,input.runId))
    ? verifyWorldviewMasterV2({ ...input, scope: input.scope }) : verifyMasterAgentRunV1(input)
}
export async function recoverMasterWithWorldviewV2(scope:AgentRunOwnerScopeV1) {
  if (!isWorkAgentRunScopeV1(scope)) return recoverPendingMasterAgentAdoptionsV1(scope)
  const native=await recoverWorldviewMasterAdoptionsV2(scope),legacy=await recoverPendingMasterAgentAdoptionsV1(scope)
  return {recoveredRunIds:[...native.recoveredRunIds,...legacy.recoveredRunIds],failed:[...native.failed,...legacy.failed]}
}
export async function findResumableMasterAgentRunV1(input:{scope:AgentRunOwnerScopeV1;conversationId:number}) {
  if (!isWorkAgentRunScopeV1(input.scope)) return findLegacyResumableMasterAgentRunV1(input)
  const {findPreparedWorldviewResumeV2}=await import('./worldview-field-v2-durable')
  return await findPreparedWorldviewResumeV2({ ...input, scope: input.scope }) ?? findLegacyResumableMasterAgentRunV1(input)
}

export {
  projectWorldviewImportedHistoryV2, findEndableWorldviewRunV2, endWorldviewMasterRunV2,
  findWorldviewReceivedRunV2, readWorldviewReceivedContentV2,
  type EndableWorldviewRunV2, type WorldviewReceivedRunV2, type WorldviewReceivedContentV2,
} from './worldview-field-v2-durable'

export function formatMasterBudgetSummaryV2(evidence:import('../team-budget').AgentTeamBudgetEvidence|import('./worldview-field-v2-durable').WorldviewTaskBudgetEvidenceV2):string {
  if ('usedTokens' in evidence) {
    const tokens = evidence.profile === 'service-capacity'
      ? getProjectCopy().text('/source_1af4fd5b95d81ebf36353847', { p0: `${(evidence.usedTokens.toLocaleString())}` })
      : getProjectCopy().text('/source_f1f620697deb3ec15bc575e8', { p0: `${(evidence.usedTokens.toLocaleString())}`, p1: `${(evidence.maxTokens.toLocaleString())}` })
    return getProjectCopy().text('/source_f640fe8c534a8f7efe8653b6', { p0: `${(tokens)}`, p1: `${(evidence.calls)}`, p2: `${(evidence.canonRetries)}` })
  }
  return getProjectCopy().text('/source_5229f1d08cf61562caee525c', { p0: `${(evidence.calls)}`, p1: `${(evidence.observedInputTokens ?? getProjectCopy().text('/source_380d972f8a5b1c782a73f5ce'))}`, p2: `${(evidence.observedOutputTokens ?? getProjectCopy().text('/source_380d972f8a5b1c782a73f5ce'))}` })
}


/** Chapter phase handoffs belong to the legacy longform protocol. The exact
 * worldview product has its own checkpoint and no chapter continuation. Read
 * the owned Run contract before choosing a parser; never infer from numeric IDs
 * or turn an unreadable record into a silently accepted checkpoint. */
export async function recoverMasterPhaseHandoffWithWorldviewV2(scope: WorkspaceScope, conversationId: number): Promise<void> {
  const events = await readAgentEvents(conversationId, scope)
  const last = [...events].reverse().find(event => event.kind === 'candidate' && event.durableRunId != null)
  if (last?.durableRunId != null && isWorldviewFieldRunV2(await readAgentRunV1(scope, last.durableRunId))) return
  return recoverLongformPhaseHandoffV1(scope, conversationId)
}
export async function publishMasterContinuationWithWorldviewV2(scope: WorkspaceScope, runId: number): Promise<boolean> {
  if (isWorldviewFieldRunV2(await readAgentRunV1(scope, runId))) return false
  return publishLongformContinuationV1(scope, runId)
}
export async function prepareMasterPostAdoptionWithWorldviewV2(input: Parameters<typeof prepareMasterChapterPostAdoptionV1>[0]): Promise<string[]> {
  if (isWorldviewFieldRunV2(await readAgentRunV1(input.scope, input.runId))) return []
  return prepareMasterChapterPostAdoptionV1(input)
}
