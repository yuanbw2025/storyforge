import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { worldModulePath } from '../../components/world-engine/navigation'
import { useBackupStore } from '../../stores/backup'
import { readInspirationWorkspaceV1, useInspirationWorkspaceStore } from '../../stores/inspiration-workspace'
import { usePromptStore } from '../../stores/prompt'
import { parseReverseMultiWorldOutput, parseReverseOutput } from '../ai/inspiration-reverse'
import { updateAgentEventCandidate } from '../agent/conversations'
import { assertInspirationCandidateSourceV1, hasInspirationCandidateMaterialV1, parseInspirationCandidateDraft,
  type InspirationWorkspaceSnapshot } from '../agent/inspiration-copilot'
import { withSavedMasterCopilotV1 } from '../agent/master-copilot-session'
import { assertMasterCreativeArtifactAdoptableV1 } from '../agent/orchestrator'
import { createPromptExecutionRequestV1, freezePromptExecutionOptionsV1 } from '../agent/prompt-execution'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { commitMasterAgentCandidateAdoptionV1, rejectMasterAgentCandidateV1, type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { AGENT_ROLE_CATEGORIES } from '../ai/task-routing'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { buildInspirationMarkdownV1 } from '../inspiration/export-result'
import { buildInspirationUserRequestV1, INSPIRATION_PREPARATION_MODES, INSPIRATION_PREPARATION_MODULES,
  inspirationDirectionIndexFromRequest, inspirationPreparationModeFromRequest, isInspirationPreparationMode, parseInspirationPreparationDraft } from '../inspiration/preparation'
import { resolveInspirationPromptSelectionV1 } from '../inspiration/prompt-config'
import { inspirationDraftStorageKeyV1, readInspirationPromptTextDraftV1 } from '../inspiration/prompt-draft'
import { latestInspirationVersion, parseInspirationFragments, parseInspirationVersions } from '../inspiration/workspace'
import type { InspirationResultMode, InspirationWorkspace } from '../types/inspiration-workspace'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { hasMcpMasterAuthorDecision, readMcpMasterAuthoringRun, startMcpPinnedMasterAuthoringRun } from './master-authoring'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type FragmentChange = McpToolArguments['storyforge_work_inspiration_fragment_change']
type Item = McpToolArguments['storyforge_work_inspiration_read']['item']
type Start = McpToolArguments['storyforge_work_inspiration_start']
type List = McpToolArguments['storyforge_work_inspiration_list']
type Export = McpToolArguments['storyforge_work_inspiration_version_export']
type RunRead = McpToolArguments['storyforge_work_inspiration_run_read']
type RunChange = McpToolArguments['storyforge_work_inspiration_run_change']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_81c9479f708f589a467ec773', 'The original Work inspiration material, prompt or candidate changed. Read its latest revision.'))
const badInput = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const masterSkill = (mode: InspirationResultMode) => isInspirationPreparationMode(mode) ? 'inspiration.prepare' as const : 'inspiration.reverse' as const
const fullMode = (owner: Owner) => owner.project.enableMultiWorld ? 'multiworld' as const : 'single' as const
export const inspirationMcpModelCategory = AGENT_ROLE_CATEGORIES.inspiration
export const inspirationMcpPath = (owner: Owner) => owner.project.workspacePurpose === 'world-engine'
  ? worldModulePath(owner.scope.projectId, 'inspiration') : workPath(owner, 'inspiration')

export function assertMcpInspirationOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

export interface McpInspirationApproval {
  title: string
  action: 'add' | 'remove' | 'fragment' | 'version' | 'export' | 'apply' | 'generate' | 'response' | 'candidate' | 'revise' | 'adopt' | 'reject' | 'prompt-read' | 'prompt-change' | 'prompt-draft-change'
  mode?: InspirationResultMode
  template?: { name: string; hash: string }
  runId?: number
  originals?: { label: string; text: string }[]
  proposedText?: string
  originalText?: string
}

function workspaceRevision(owner: Owner, row: InspirationWorkspace | null) {
  return hash({ row, work: { title: owner.work.title, genres: owner.work.genres }, mode: fullMode(owner) })
}

async function readWorkspace(owner: Owner) {
  assertMcpInspirationOwner(owner)
  const row = await readInspirationWorkspaceV1(owner.scope)
  return { row, fragments: parseInspirationFragments(row?.fragments), versions: parseInspirationVersions(row?.versions), expectedRevision: workspaceRevision(owner, row) }
}

export async function listMcpInspiration(owner: Owner, input: List) {
  const { expectedRevision, fragments, versions } = await readWorkspace(owner)
  const fragmentOffset = input.fragmentOffset ?? 0, versionOffset = input.versionOffset ?? 0
  if ((input.expectedRevision !== undefined || fragmentOffset > 0 || versionOffset > 0) && input.expectedRevision !== expectedRevision) throw changed()
  const pageSize = 50
  return { expectedRevision, fragments: fragments.slice(fragmentOffset, fragmentOffset + pageSize).map(fragment => ({ id: fragment.id, label: fragment.label,
    sourceKind: fragment.sourceKind, contentHash: hash(fragment), createdAt: fragment.createdAt })),
    versions: versions.slice(versionOffset, versionOffset + pageSize).map(version => ({ id: version.id, mode: version.mode, parentVersionId: version.parentVersionId, fragmentIds: version.fragmentIds,
      contentHash: hash(version), createdAt: version.createdAt })),
    nextFragmentOffset: fragmentOffset + pageSize < fragments.length ? fragmentOffset + pageSize : null,
    nextVersionOffset: versionOffset + pageSize < versions.length ? versionOffset + pageSize : null,
    modes: [...INSPIRATION_PREPARATION_MODES, fullMode(owner)], path: inspirationMcpPath(owner) }
}

export async function readMcpInspirationItem(owner: Owner, { id, kind, contentHash }: Item) {
  const { row, fragments, versions } = await readWorkspace(owner)
  const item = (kind === 'fragment' ? fragments : versions).find(entry => entry.id === id)
  if (!item) throw mcpUnavailable()
  if (hash(item) !== contentHash) throw changed()
  const stored = JSON.parse((kind === 'fragment' ? row?.fragments : row?.versions) ?? '[]') as Record<string, unknown>[]
  const original = stored.find(entry => entry?.id === id)
  const content = original?.[kind === 'fragment' ? 'text' : 'resultJson']
  if (typeof content !== 'string') throw mcpUnavailable()
  const fragment = kind === 'fragment'
  const review: McpInspirationApproval = { title: owner.work.title, action: kind, originalText: content, ...('mode' in item && { mode: item.mode }) }
  return { review, content, type: fragment ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-inspiration-${kind}.${fragment ? 'txt' : 'json'}`, previewHash: hash({ id, kind, content }) }
}

export async function exportMcpInspirationVersion(owner: Owner, input: Export) {
  const { versions, fragments } = await readWorkspace(owner)
  const version = versions.find(record => record.id === input.versionId)
  if (!version) throw mcpUnavailable()
  if (hash(version) !== input.versionHash) throw changed()
  const fragment = input.sourceFragmentId == null ? undefined : fragments.find(item => item.id === input.sourceFragmentId)
  if (input.sourceFragmentId != null && (!fragment || !version.fragmentIds.includes(input.sourceFragmentId))) throw mcpUnavailable()
  const { mode, resultJson } = version
  const material = isInspirationPreparationMode(mode) ? { preparationResult: parseInspirationPreparationDraft(resultJson, mode) }
    : mode === 'multiworld' ? { multiWorldResult: parseReverseMultiWorldOutput(resultJson) } : { result: parseReverseOutput(resultJson) }
  if (!Object.values(material).some(Boolean)) throw mcpUnavailable()
  const exportFile = buildInspirationMarkdownV1({ workTitle: owner.work.title, mode, inspiration: fragment?.text, ...material })
  const review: McpInspirationApproval = { title: owner.work.title, action: 'export', mode, originalText: exportFile.content }
  return { ...exportFile, type: 'text/markdown;charset=utf-8', review, previewHash: hash(exportFile) }
}

export async function previewMcpInspirationFragment(owner: Owner, input: FragmentChange) {
  const source = await readWorkspace(owner)
  if (source.expectedRevision !== input.expectedRevision) throw changed()
  const { change } = input
  const review: McpInspirationApproval = { title: owner.work.title, action: change.kind }
  if (change.kind === 'remove') {
    const found = source.fragments.find(fragment => fragment.id === change.fragmentId)
    if (!found) throw mcpUnavailable()
    if (source.versions.some(version => version.fragmentIds.includes(found.id))) throw new McpActionError('conflict', new ProjectCopyText('/source_b3b0a3cbb100096766e1cf27', 'A confirmed version still references this author fragment.'))
    review.originals = [{ label: found.label || found.sourceKind, text: found.text }]
  } else {
    if (!change.text.trim()) throw badInput(new ProjectCopyText('/source_8f52078545482bbb71ba33ba', 'Enter a nonempty author fragment.'))
    review.originals = [{ label: change.label || change.sourceKind || 'author', text: change.text }]
  }
  return { review, source }
}

export async function recoverMcpInspirationFragment(owner: Owner, operationId: string) {
  assertMcpInspirationOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.inspirationFragmentChange
  return change && { ...change, path: inspirationMcpPath(owner) }
}

export async function changeMcpInspirationFragment(owner: Owner, auth: McpAuthorization, input: FragmentChange, operationId: string) {
  const { source } = await previewMcpInspirationFragment(owner, input)
  const { scope } = owner
  const { change } = input
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_74d2b306641df6ccb566983e'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const assertBeforeWrite = async (current: InspirationWorkspace | null, transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if (workspaceRevision(owner, current) !== input.expectedRevision) throw changed()
  }
  const record = async (fragmentId: string, workspace: InspirationWorkspace | null, transaction: Transaction) => {
    const expectedRevision = workspaceRevision(owner, workspace)
    const receipt = { action: change.kind, fragmentId, changed: expectedRevision !== source.expectedRevision, expectedRevision }
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: receipt.changed ? 1 : 0,
      changeCount: receipt.changed ? 1 : 0, postStateHash: expectedRevision, inspirationFragmentChange: receipt }, transaction)
  }
  if (change.kind === 'remove') await useInspirationWorkspaceStore.getState().removeFragment(scope, change.fragmentId, {
    tables: [db.snapshots], assertBeforeWrite, recordWrite: (_, workspace, transaction) => record(change.fragmentId, workspace, transaction),
  })
  else await useInspirationWorkspaceStore.getState().addFragment(scope, change, {
    tables: [db.snapshots], assertBeforeWrite, recordWrite: (fragment, workspace, transaction) => record(fragment.id, workspace, transaction),
  })
  const proof = await recoverMcpInspirationFragment(owner, operationId)
  if (!proof) throw new ProjectCopyError('/source_1eabbaacd89e1b6d14ee85ec', 'The native inspiration fragment change could not be verified.')
  return proof
}

async function preparePrompt(owner: Owner, input: Start, row: InspirationWorkspace | null) {
  const store = usePromptStore.getState()
  if (!store.loaded) await store.init()
  const mode = input.mode
  if (isInspirationPreparationMode(mode)) {
    const moduleKey = INSPIRATION_PREPARATION_MODULES[mode]
    const request = createPromptExecutionRequestV1({ moduleKey })
    const { template, templateHash } = await freezePromptExecutionOptionsV1({ request, template: usePromptStore.getState().getActive(moduleKey) })
    return createPromptExecutionRequestV1({ moduleKey, selection: { template, templateHash } })
  }
  const moduleKey = mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
  const { selection, parameters } = await resolveInspirationPromptSelectionV1(moduleKey, await db.promptTemplates.where('moduleKey').equals(moduleKey).toArray(), row?.promptConfig)
  const draft = readInspirationPromptTextDraftV1(inspirationDraftStorageKeyV1(owner.scope), moduleKey)
  if (draft && draft.baseTemplateHash !== selection.templateHash) throw changed()
  return createPromptExecutionRequestV1({ moduleKey, selection, parameterValues: parameters, systemOverride: draft?.system, userOverride: draft?.user })
}

export async function previewMcpInspirationStart(owner: Owner, input: Start) {
  const { row, versions, fragments, expectedRevision } = await readWorkspace(owner)
  if (input.expectedRevision !== expectedRevision) throw changed()
  if (!isInspirationPreparationMode(input.mode) && input.mode !== fullMode(owner)) throw badInput(new ProjectCopyText('/source_38653fa40ba4f7dae31c10ae', 'Use the reverse-generation mode of the active Work.'))
  const selectedIds = new Set(input.fragmentIds)
  const selected = fragments.filter(fragment => selectedIds.has(fragment.id))
  if (selected.length !== input.fragmentIds.length) throw mcpUnavailable()
  const instruction = buildInspirationUserRequestV1(input.mode, input.authorHint ?? '', input.directionIndex)
  const directionIndex = inspirationDirectionIndexFromRequest(instruction)
  if (directionIndex != null) {
    if (input.mode !== 'deepen' && input.mode !== 'position-defined') throw badInput(new ProjectCopyText('/source_0aeac5961a285b2e0022d42a', 'Choose a comparison direction for deepening or defined positioning.'))
    const comparisonMode = input.mode === 'deepen' ? 'compare' : 'position-open'
    const comparison = latestInspirationVersion(versions, comparisonMode)
    if (!comparison || !parseInspirationPreparationDraft(comparison.resultJson, comparisonMode).proposals[directionIndex - 1]) throw changed()
  }
  const prompt = await preparePrompt(owner, input, row)
  const review: McpInspirationApproval = { title: owner.work.title, action: 'generate', mode: input.mode, proposedText: instruction,
    template: { name: prompt.selection!.template.name, hash: prompt.selection!.templateHash },
    originals: selected.map(({ label, sourceKind, text }) => ({ label: label || sourceKind, text })),
    originalText: prompt.systemOverride != null || prompt.userOverride != null ? JSON.stringify({ system: prompt.systemOverride, user: prompt.userOverride }, null, 2) : undefined }
  return { instruction, review, prompt, approvalHash: hash({ expectedRevision, instruction, prompt }) }
}

export async function getMcpInspirationRun(owner: Owner, runId: number, expectedLastSequence?: number) {
  assertMcpInspirationOwner(owner)
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const skill = snapshot.contract.executionBindings?.[0]?.skillId
  if (skill !== 'inspiration.prepare' && skill !== 'inspiration.reverse') throw mcpUnavailable()
  const run = await readMcpMasterAuthoringRun(owner, skill, runId, expectedLastSequence)
  const mode = run.candidate?.payload.mode ?? (skill === 'inspiration.prepare'
    ? inspirationPreparationModeFromRequest(run.task.instruction) : run.task.instruction.includes('灵感反推模式=multiworld') ? 'multiworld' : 'single')
  return { ...run, summary: { ...run.summary, mode, fragmentIds: run.task.inspirationFragmentIds ?? [], path: inspirationMcpPath(owner) } }
}

export async function recoverMcpInspirationStart(owner: Owner, runId: number) {
  const { candidate, step, summary } = await getMcpInspirationRun(owner, runId)
  const state = candidate && step.status === 'awaiting_confirmation' ? 'candidate_ready' : summary.runState === 'cancelled' ? 'cancelled' : 'needs_verification'
  return { state, result: summary } as const
}

export async function startMcpInspiration(owner: Owner, auth: McpAuthorization, input: Start, approvalHash: string | undefined,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { instruction, prompt } = await previewMcpInspirationStart(owner, input)
  const { runId } = await startMcpPinnedMasterAuthoringRun({ owner, worldGroupId: null, instruction, signal: auth.signal, onRunPrepared,
    pinnedTask: { agentId: 'inspiration', skillId: masterSkill(input.mode), instruction, inspirationFragmentIds: input.fragmentIds, promptExecution: prompt },
    async assertMayDispatch() {
      const current = await readAuthorizedWorkspace(auth)
      if ((await previewMcpInspirationStart(current, input)).approvalHash !== approvalHash) throw changed()
      await assertMcpModelUnchanged(model)
      await readAuthorizedWorkspace(auth)
    } })
  return recoverMcpInspirationStart(owner, runId)
}

export async function readMcpInspirationRunArtifact(owner: Owner, input: RunRead) {
  const run = await getMcpInspirationRun(owner, input.runId, input.expectedLastSequence)
  const { kind, contentHash } = input.part
  const content = kind === 'response' ? run.responses.find(reply => reply.responseHash === contentHash)?.raw
    : run.summary.candidateHash === contentHash ? run.candidate?.draft : undefined
  if (content === undefined) throw mcpUnavailable()
  const review: McpInspirationApproval = { title: owner.work.title, action: kind, mode: run.summary.mode, runId: input.runId, originalText: content }
  return { review, content, type: kind === 'response' ? 'text/plain;charset=utf-8' : 'application/json',
    filename: `storyforge-inspiration-${kind}-${input.runId}.${kind === 'response' ? 'txt' : 'json'}` }
}

export async function previewMcpInspirationCandidate(owner: Owner, input: RunChange) {
  const run = await getMcpInspirationRun(owner, input.runId, input.expectedLastSequence)
  const { candidate, summary, step } = run
  const { change } = input
  if (candidate?.event.id == null || summary.candidateHash !== input.candidateHash
    || step.status !== 'awaiting_confirmation' && !(step.status === 'stale' && change.kind === 'reject')) throw changed()
  const base = candidate.payload.baseSnapshot as InspirationWorkspaceSnapshot
  if (change.kind !== 'reject') {
    await assertInspirationCandidateSourceV1(owner.scope, base).catch(() => { throw changed() })
    if (change.kind === 'adopt') assertMasterCreativeArtifactAdoptableV1(candidate.payload)
    try {
      const draft = change.kind === 'revise' ? change.draft : candidate.draft
      if (change.kind === 'revise' && draft === candidate.draft) throw new ProjectCopyError('/source_b68fb91412da31a01b28aa22', 'The revised draft matches the original candidate.')
      const parsed = parseInspirationCandidateDraft(draft, summary.mode)
      if (!hasInspirationCandidateMaterialV1(parsed, summary.mode)) throw new ProjectCopyError('/source_75ca46cacbc00451a9a0a575', 'The inspiration draft has no usable material.')
    } catch (error) { throw badInput(error instanceof Error ? error.message : new ProjectCopyText('/source_64752289eab624ca11fd9078', 'Verify the selected inspiration draft.')) }
  }
  const review: McpInspirationApproval = { title: owner.work.title, action: change.kind, runId: input.runId, mode: summary.mode,
    originalText: candidate.draft, proposedText: change.kind === 'revise' ? change.draft : undefined }
  return { ...run, base, candidate, candidateEventId: candidate.event.id, review }
}

export async function recoverMcpInspirationCandidate(owner: Owner, runId: number, operationId: string) {
  assertMcpInspirationOwner(owner)
  const edited = await readMcpSnapshotAuthorProof(owner, operationId)
  if (edited?.receipt.inspirationCandidateRevision?.runId === runId) {
    return { state: 'candidate_ready' as const, result: { ...edited.receipt.inspirationCandidateRevision, path: inspirationMcpPath(owner) } }
  }
  const { summary, snapshot, candidate, step } = await getMcpInspirationRun(owner, runId)
  if (candidate?.event.id == null || snapshot.run.conversationId == null || !await hasMcpMasterAuthorDecision(owner, {
    runId, conversationId: snapshot.run.conversationId, candidateEventId: candidate.event.id, operationId,
  })) return undefined
  if (summary.confirmation === 'reject' || summary.runState === 'cancelled') return { state: 'cancelled' as const, result: summary }
  if (!summary.adoptionHash || step.status !== 'succeeded') return undefined
  const { versions, expectedRevision } = await readWorkspace(owner)
  const base = parseInspirationVersions((candidate.payload.baseSnapshot as InspirationWorkspaceSnapshot).versions)
  const version = versions[base.length]
  const candidateJson = JSON.stringify(parseInspirationCandidateDraft(candidate.draft, summary.mode))
  if (!version || version.mode !== summary.mode || version.resultJson !== candidateJson
    || version.parentVersionId !== (latestInspirationVersion(base, summary.mode)?.id ?? null)
    || hash(version.fragmentIds) !== hash(candidate.payload.selectedFragmentIds ?? [])) return undefined
  return { state: 'committed' as const, result: { ...summary, versionId: version.id, versionHash: hash(version), expectedRevision } }
}

export async function decideMcpInspirationCandidate(owner: Owner, auth: McpAuthorization, input: RunChange, operationId: string) {
  const { scope } = owner
  return withSavedMasterCopilotV1(scope, null, async assertDraftSaved => {
    const current = await previewMcpInspirationCandidate(await readAuthorizedWorkspace(auth), input)
    const { candidateEventId, snapshot, base } = current
    assertDraftSaved(snapshot.run.conversationId!, candidateEventId)
    const external: MasterAgentCandidateAuthorityV1 = { candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
      operationFingerprint: hash({ operationId }), async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
      }, ...(input.change.kind === 'adopt' && { assertReviewedAdoption: transaction => assertInspirationCandidateSourceV1(scope, base, transaction) }) }
    const ref = { scope, worldGroupId: snapshot.run.worldGroupId ?? null, runId: input.runId, candidateEventId, external }
    if (input.change.kind === 'revise') {
      const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_5429d0cd3a5599c56531dcab'), 'manual', owner.project.workspaceUid,
        { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
      await updateAgentEventCandidate(candidateEventId, scope.projectId, input.change.draft, scope, { revisionProof: {
        tables: [db.inspirationWorkspaces],
        expectedLastSequence: input.expectedLastSequence, expectedCandidateHash: input.candidateHash,
        async assertCommitAuthority(transaction) { await external.assertCommitAuthority(transaction); await assertInspirationCandidateSourceV1(scope, base, transaction) },
        recordRevision: (candidateHash, transaction) => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId,
          changedRecords: 1, changeCount: 1, postStateHash: candidateHash,
          inspirationCandidateRevision: { runId: input.runId, previousCandidateHash: input.candidateHash, candidateHash },
        }, transaction),
      } })
    } else if (input.change.kind === 'adopt') await commitMasterAgentCandidateAdoptionV1(ref)
    else await rejectMasterAgentCandidateV1(ref)
    const result = await recoverMcpInspirationCandidate(owner, input.runId, operationId)
    if (!result) throw new ProjectCopyError('/source_5369fcdebd1c361ab01c85f4', 'The native inspiration candidate decision could not be verified.')
    return result
  })
}
