import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { usePromptStore } from '../../stores/prompt'
import { updateAgentEventCandidate } from '../agent/conversations'
import { assertCreativeRulesCandidateSourceV1, creativeRulesCandidateMatchesRowV1, formatCreativeRulesGenerationRequestV1,
  parseCreativeRulesCandidateDraftV1, resolveCreativeRulesFieldV1, type CreativeRulesCopilotSnapshotV1 } from '../agent/creative-rules-copilot'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { assertMasterCreativeArtifactAdoptableV1 } from '../agent/orchestrator'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1, type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { db } from '../db/schema'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpCreativeRulesOwner, creativeRulesMcpPath, readMcpCreativeRules, type McpCreativeRulesApproval } from './creative-rules'
import { hasMcpMasterAuthorDecision, readMcpMasterAuthoringRun, readMcpMasterAuthoringSource, startMcpPinnedMasterAuthoringRun } from './master-authoring'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_creative_rules_run_source']
type Start = McpToolArguments['storyforge_work_creative_rules_run_start']
type Read = McpToolArguments['storyforge_work_creative_rules_run_read']
type Change = McpToolArguments['storyforge_work_creative_rules_run_change']
const skillId = 'world-origin.creative-rules' as const
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_70711339d45b873f7bd7fdaa', 'The native creative rules source, selected group, prompt or candidate changed.'))
export const creativeRulesMcpModelCategory = AGENT_ROLE_CATEGORIES['world-origin'] + '.creative-rules'

export async function describeMcpCreativeRulesSource(owner: Owner, input: Source) {
  const [rules, source] = await Promise.all([readMcpCreativeRules(owner), readMcpMasterAuthoringSource(owner, skillId, input.worldGroupId)])
  return { ...source, expectedRevision: rules.expectedRevision, recordId: rules.record?.id ?? null }
}

export async function previewMcpCreativeRulesRun(owner: Owner, input: Start) {
  const [rules, source] = await Promise.all([readMcpCreativeRules(owner), readMcpMasterAuthoringSource(owner, skillId, input.worldGroupId)])
  if (source.requiresGroup) throw new McpActionError('invalid_input', new ProjectCopyText('/source_904e2fc1714cb8bd2da9ed65', 'Select the native World group for this Work model request.'))
  if (rules.expectedRevision !== input.expectedRevision || source.sourceHash !== input.sourceHash || source.pendingRunId || source.pendingOtherCandidate) throw changed()
  const worldGroupId = source.group?.id ?? null
  const prompts = usePromptStore.getState()
  if (!prompts.loaded) await prompts.init()
  const template = usePromptStore.getState().getActive('rules.generate')
  const instruction = [formatCreativeRulesGenerationRequestV1({ field: input.field }), input.authorInstruction?.trim()].filter(Boolean).join('\n')
  const review: McpCreativeRulesApproval = { title: owner.work.title, action: 'generate', recordId: rules.record?.id ?? null,
    before: { field: input.field, value: rules.record?.[input.field], worldGroup: source.group?.name, template: template.name }, proposedText: instruction }
  return { worldGroupId, instruction, review, approvalHash: hash({ template, instruction, worldGroupId, sourceHash: source.sourceHash, expectedRevision: rules.expectedRevision }) }
}

export async function getMcpCreativeRulesRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpCreativeRulesOwner(owner)
  const run = await readMcpMasterAuthoringRun(owner, skillId, runId, expectedLastSequence)
  const field = resolveCreativeRulesFieldV1(run.task.instruction)
  if (run.candidate && run.candidate.payload.creativeRulesField !== field) throw mcpUnavailable()
  return { ...run, summary: { ...run.summary, field, worldGroupId: run.snapshot.run.worldGroupId ?? null, path: creativeRulesMcpPath(owner) } }
}

export async function recoverMcpCreativeRulesRun(owner: Owner, runId: number) {
  const { candidate, step, summary } = await getMcpCreativeRulesRun(owner, runId)
  const state = candidate && step.status === 'awaiting_confirmation' ? 'candidate_ready' : summary.runState === 'cancelled' ? 'cancelled' : 'needs_verification'
  return { state, result: summary } as const
}

export async function startMcpCreativeRulesRun(owner: Owner, auth: McpAuthorization, input: Start, approved: string | undefined,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { instruction, worldGroupId } = await previewMcpCreativeRulesRun(owner, input)
  const { runId } = await startMcpPinnedMasterAuthoringRun({ owner, worldGroupId, instruction, signal: auth.signal, onRunPrepared,
    pinnedTask: { agentId: 'world-origin', skillId, instruction }, async assertMayDispatch() {
      const current = await readAuthorizedWorkspace(auth)
      if ((await previewMcpCreativeRulesRun(current, input)).approvalHash !== approved) throw changed()
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    } })
  return recoverMcpCreativeRulesRun(owner, runId)
}

export async function readMcpCreativeRulesRunArtifact(owner: Owner, input: Read) {
  const run = await getMcpCreativeRulesRun(owner, input.runId, input.expectedLastSequence)
  const { kind, contentHash } = input.part
  const content = kind === 'response' ? run.responses.find(response => response.responseHash === contentHash)?.raw
    : run.summary.candidateHash === contentHash ? run.candidate?.draft : undefined
  if (content === undefined) throw mcpUnavailable()
  const review: McpCreativeRulesApproval = { title: owner.work.title, action: kind, recordId: null, originalText: content }
  return { review, content, type: kind === 'response' ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-creative-rules-${kind}-${input.runId}.${kind === 'response' ? 'txt' : 'json'}` }
}

export async function previewMcpCreativeRulesCandidate(owner: Owner, input: Change) {
  const run = await getMcpCreativeRulesRun(owner, input.runId, input.expectedLastSequence)
  const { candidate, summary, step } = run
  if (candidate?.event.id == null || summary.candidateHash !== input.candidateHash
    || step.status !== 'awaiting_confirmation' && !(step.status === 'stale' && input.change.kind === 'reject')) throw changed()
  const base = candidate.payload.baseSnapshot as CreativeRulesCopilotSnapshotV1
  if (input.change.kind !== 'reject') {
    await assertCreativeRulesCandidateSourceV1(owner.scope, base).catch(() => { throw changed() })
    if (input.change.kind === 'adopt') assertMasterCreativeArtifactAdoptableV1(candidate.payload)
    const draft = input.change.kind === 'revise' ? input.change.draft : candidate.draft
    try {
      if (parseCreativeRulesCandidateDraftV1(draft).field !== summary.field || (input.change.kind === 'revise' && draft === candidate.draft)) throw changed()
    } catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_dc91144694bfac296eda99bc', 'Revise only the original creative rules field using its registered shape.')) }
  }
  const review: McpCreativeRulesApproval = { title: owner.work.title, action: input.change.kind, recordId: base.id,
    before: { field: summary.field, value: base.values[summary.field] }, originalText: candidate.draft,
    proposedText: input.change.kind === 'revise' ? input.change.draft : undefined }
  return { ...run, base, review, candidate, candidateEventId: candidate.event.id }
}

export async function recoverMcpCreativeRulesDecision(owner: Owner, runId: number, operationId: string) {
  assertMcpCreativeRulesOwner(owner)
  const edited = await readMcpSnapshotAuthorProof(owner, operationId)
  if (edited?.receipt.creativeRulesCandidateRevision?.runId === runId) return { state: 'candidate_ready' as const,
    result: { ...edited.receipt.creativeRulesCandidateRevision, path: creativeRulesMcpPath(owner) } }
  const { snapshot, summary, step, candidate } = await getMcpCreativeRulesRun(owner, runId)
  if (candidate?.event.id == null || snapshot.run.conversationId == null || !await hasMcpMasterAuthorDecision(owner, {
    runId, conversationId: snapshot.run.conversationId, candidateEventId: candidate.event.id, operationId,
  })) return undefined
  if (summary.confirmation === 'reject' || summary.runState === 'cancelled') return { state: 'cancelled' as const, result: summary }
  if (!summary.adoptionHash || step.status !== 'succeeded') return undefined
  const { record, expectedRevision } = await readMcpCreativeRules(owner)
  if (!record || !creativeRulesCandidateMatchesRowV1(parseCreativeRulesCandidateDraftV1(candidate.draft), record)) return undefined
  return { state: 'committed' as const, result: { ...summary, recordId: record.id, expectedRevision } }
}

export async function decideMcpCreativeRulesRun(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const { scope } = owner
  const worldGroupId = (await getMcpCreativeRulesRun(owner, input.runId)).summary.worldGroupId
  return withSavedMasterCopilotV1(scope, worldGroupId, async assertDraftSaved => {
    const current = await previewMcpCreativeRulesCandidate(await readAuthorizedWorkspace(auth), input)
    const { candidateEventId, snapshot, base } = current
    assertDraftSaved(snapshot.run.conversationId!, candidateEventId)
    const external: MasterAgentCandidateAuthorityV1 = { candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
      operationFingerprint: hash({ operationId }), async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
      }, ...(input.change.kind === 'adopt' && { assertReviewedAdoption: transaction => assertCreativeRulesCandidateSourceV1(scope, base, transaction) }) }
    const ref = { scope, worldGroupId, runId: input.runId, candidateEventId, external }
    if (input.change.kind === 'revise') {
      const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_ac36d706cc03374a48b38dec'), 'manual', owner.project.workspaceUid,
        { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
      await updateAgentEventCandidate(candidateEventId, scope.projectId, input.change.draft, scope, { revisionProof: {
        tables: [db.creativeRules], expectedLastSequence: input.expectedLastSequence, expectedCandidateHash: input.candidateHash,
        async assertCommitAuthority(transaction) { await external.assertCommitAuthority(transaction); await assertCreativeRulesCandidateSourceV1(scope, base, transaction) },
        recordRevision: (candidateHash, transaction) => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId,
          changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
          creativeRulesCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
        }, transaction),
      } })
    } else if (input.change.kind === 'adopt') await commitMasterAgentCandidateAdoptionV1(ref)
    else await rejectMasterAgentCandidateV1(ref)
    const result = await recoverMcpCreativeRulesDecision(owner, input.runId, operationId)
    if (!result) throw new ProjectCopyError('/source_acfccfdaf5d3a2b7ddb32b7d', 'The native creative rules decision could not be verified.')
    return result
  })
}
