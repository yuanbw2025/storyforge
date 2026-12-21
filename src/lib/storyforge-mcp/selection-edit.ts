import { ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useChapterStore } from '../../stores/chapter'
import { usePromptStore } from '../../stores/prompt'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  abandonSelectionEditRunV1, acknowledgeSelectionCheckReportV1, adoptSelectionEditCandidateV1,
  generateSelectionEditCandidateV1, promptSelectionEditEvidenceV1, readSelectionEditRunV1, rejectSelectionEditCandidateV1,
  restoreSelectionEditCandidateV1, validateSelectionEditTargetV1, type SelectionEditAuthorityV1,
} from '../agent/run/selection-edit-durable'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { previewSelectionEditReplacementV1, resolveSelectionEditTargetV1 } from '../editor/selection-edit-document'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { resolveCanonicalOutlineAncestry } from '../outline/canonical-outline-walk'
import type { AgentRunRecord, OutlineNode } from '../types'
import { readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, describeMcpChapter, readMcpChapter, readOwnedMcpNovelChapter } from './chapters'
import { readMcpApprovedEditorSelection } from './live-chapter-editor'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { outlineMcpAuthority } from './outline'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_work_prose_selection_start']
type Read = McpToolArguments['storyforge_work_prose_selection_read']
type Change = McpToolArguments['storyforge_work_prose_selection_change']
type Run = Awaited<ReturnType<typeof readSelectionEditRunV1>>
type Model = Awaited<ReturnType<typeof captureMcpModel>>
type ModelCategory = 'chapter.toolbar' | 'chapter.deai'

export type McpSelectionEditReview = {
  action: string
  title: string
  chapterId: number
  range?: { from: number; to: number; whole: boolean }
  source?: string
  proposed?: string
  instruction?: string
}

const conflict = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_a895e253ab45621ea6c88257', 'Review the current chapter and the original selection run before continuing.')) => new McpActionError('conflict', message)
const operationFingerprint = (operationId: string) => hashCanonicalValue({ selectionEditOperation: operationId })
const active = new Map<string, { runId?: number; controller: AbortController; done: Promise<void> }>()
const lockId = (owner: Owner, chapterId: number) => `storyforge:selection-edit:${owner.scope.workId}:${chapterId}`

function assertSelectionEditable(owner: Owner, auth: McpAuthorization) {
  return db.transaction('r', scopeTransactionTables(db.shortNovelProductions),
    transaction => assertMcpEditableNovel(auth, owner, transaction))
}

async function findRuns(owner: Owner, chapterId: number, pendingOnly = false) {
  const rows = await readOwnedRows<AgentRunRecord>(owner.scope, 'agentRuns', { owner: 'work' })
  return rows.filter(row => row.contractJson.includes('"prose.selection-') && row.id != null
    && (!pendingOnly || ['awaiting_confirmation', 'running', 'verifying', 'paused'].includes(row.status)))
    .sort((a, b) => b.id! - a.id!).filter(row => {
      try { return JSON.parse(row.contractJson).scope.chapterIds?.[0] === chapterId } catch { return false }
    })
}

async function requireRun(owner: Owner, chapterId: number, runId: number) {
  const chapter = await readOwnedMcpNovelChapter(owner, chapterId)
  const run = await readSelectionEditRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (run.snapshot.contract.scope.chapterIds?.[0] !== chapterId) throw mcpUnavailable()
  return { ...run, chapter }
}

function responses(run: Run) {
  return run.snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
}

function describe(run: Run) {
  const { snapshot, candidate } = run
  const step = snapshot.contract.executionBindings?.[0]?.stepId
  const projection = step ? snapshot.projection.steps[step] : undefined
  return { runId: snapshot.run.id, chapterId: snapshot.contract.scope.chapterIds?.[0], state: snapshot.projection.state,
    lastSequence: snapshot.projection.lastSequence, worldGroupId: snapshot.run.worldGroupId ?? null, mode: candidate?.mode ?? null,
    action: candidate?.action ?? null, range: candidate && { from: candidate.from, to: candidate.to, whole: candidate.action === 'deai-full' },
    candidateHash: candidate?.candidateHash ?? null, responses: responses(run), decision: projection?.confirmation ?? null,
    receiptHash: snapshot.projection.terminalReceiptHash ?? null, checkpointNeedsRecovery: Boolean(candidate && !projection?.candidateHash) }
}

export async function getMcpSelectionEdit(owner: Owner, { chapterId, runId }: McpToolArguments['storyforge_work_prose_selection_get']) {
  await readOwnedMcpNovelChapter(owner, chapterId)
  const id = runId ?? (await findRuns(owner, chapterId))[0]?.id
  return id ? describe(await requireRun(owner, chapterId, id)) : { run: null }
}

export async function prepareMcpSelectionStart(owner: Owner, auth: McpAuthorization, input: Start) {
  await flushPendingEditsV1()
  await assertSelectionEditable(owner, auth)
  const { chapter } = await readMcpChapter(owner, input)
  if (active.has(lockId(owner, input.chapterId)) || (await findRuns(owner, input.chapterId, true)).length) {
    throw conflict(new ProjectCopyText('/source_68a03d65c737052fedfe3229', 'Decide or recover the existing selection operation for this chapter.'))
  }
  if (input.target.kind === 'chapter' && input.action !== 'deai') throw new McpActionError('invalid_input', new ProjectCopyText('/source_b659671fb8c24869f2f956cf', 'Choose a saved excerpt for this action.'))
  if (input.instruction !== undefined && !['polish', 'expand'].includes(input.action)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_f64074d87089c3af1c1a34a5', 'Author guidance applies to polish and expand.'))
  const action = input.target.kind === 'chapter' ? 'deai-full' as const : input.action
  const instruction = input.instruction?.trim() || undefined
  let selection
  try {
    selection = input.target.kind === 'approved-editor-selection'
      ? await readMcpApprovedEditorSelection(auth, input.target.operationId, chapter, input.expectedRevision)
      : resolveSelectionEditTargetV1(chapter.content, input.target)
    validateSelectionEditTargetV1(selection, action)
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_b3c7ec0a3fdbd13b072fc335', 'Choose an exact saved excerpt.'))
  }
  const nodes = await readOwnedRows<OutlineNode>(owner.scope, 'outlineNodes', { owner: 'work' })
  const byId = new Map(nodes.flatMap(node => node.id ? [[node.id, node] as const] : []))
  const outline = byId.get(chapter.outlineNodeId)
  if (outline?.type !== 'chapter') throw conflict(new ProjectCopyText('/source_e692aad0cd7fd7a91ce635b3', 'The original editor requires its saved chapter outline.'))
  const worldGroupId = owner.project.enableMultiWorld ? resolveCanonicalOutlineAncestry(chapter.outlineNodeId, byId).worldGroupId : null
  const category: ModelCategory = input.action === 'deai' ? 'chapter.deai' : 'chapter.toolbar'
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(config, { category, projectId: owner.scope.projectId }).config)) throw conflict(new ProjectCopyText('/source_9c2c1f0e6993de1b575a4947', 'Configure a model for this selection operation in StoryForge.'))
  if (!usePromptStore.getState().loaded) await usePromptStore.getState().init()
  const prompt = await promptSelectionEditEvidenceV1(action, selection.text, instruction)
  const review: McpSelectionEditReview = { action, title: outline.title, chapterId: input.chapterId,
    range: { from: selection.from, to: selection.to, whole: action === 'deai-full' }, source: selection.text, instruction }
  return { review, action, selection, instruction, worldGroupId, category, prompt,
    hash: await hashCanonicalValue({ review, expectedRevision: input.expectedRevision, worldGroupId, promptHash: prompt.promptHash, template: prompt.promptTemplateHash }) }
}

function resultOf(run: Run): McpResult {
  const result = describe(run)
  const state = result.state === 'cancelled' ? 'cancelled' : result.state === 'failed' ? 'failed'
    : result.candidateHash && !result.checkpointNeedsRecovery ? 'candidate_ready' : 'needs_verification'
  return { state, result }
}

export async function startMcpSelectionEdit(owner: Owner, auth: McpAuthorization, input: Start, expected: string, model: Model | undefined,
  recordRunId: (runId: number) => Promise<void>): Promise<McpResult> {
  const key = lockId(owner, input.chapterId)
  const execute = async () => {
    const plan = await prepareMcpSelectionStart(owner, auth, input)
    if (plan.hash !== expected) throw conflict(new ProjectCopyText('/source_74c3bd46c7276065dfe8de39', 'The saved selection or prompt changed during author review.'))
    const config = useAIConfigStore.getState().config
    const resolution = resolveRequestConfig(config, { category: plan.category, projectId: owner.scope.projectId })
    if (model?.category !== plan.category || await hashMcpModelConfig(resolution.config) !== model.hash) throw conflict(new ProjectCopyText('/source_1bd217a99c2f5b9956ed4f48', 'Confirm the current model for this selection.'))
    const authority = outlineMcpAuthority(auth)
    const beforeDispatch = async () => {
      await assertMcpModelUnchanged(model)
      const latest = await promptSelectionEditEvidenceV1(plan.action, plan.selection.text, plan.instruction)
      if (latest.promptHash !== plan.prompt.promptHash || latest.promptTemplateHash !== plan.prompt.promptTemplateHash) throw conflict(new ProjectCopyText('/source_f51d23dc84dcaedf046fd136', 'The selection prompt changed during author review.'))
      await assertSelectionEditable(owner, auth)
    }
    let finish!: () => void
    const done = new Promise<void>(resolve => { finish = resolve })
    const controller = new AbortController()
    const current: NonNullable<ReturnType<typeof active.get>> = { controller, done }
    active.set(key, current)
    try {
      const { snapshot } = await generateSelectionEditCandidateV1({ scope: owner.scope, worldGroupId: plan.worldGroupId, chapterId: input.chapterId,
        action: plan.action, selection: plan.selection, instruction: plan.instruction, aiConfig: config, resolution, authority, beforeDispatch,
        signal: AbortSignal.any([auth.signal, controller.signal]),
        onRunPrepared: async runId => { current.runId = runId; await recordRunId(runId) },
        previewReplacement: ({ selection, outputText }) => previewSelectionEditReplacementV1(selection, outputText, plan.action === 'deai-full'),
      })
      await authority.assertCommitAuthority()
      return resultOf(await requireRun(owner, input.chapterId, snapshot.run.id))
    } catch (error) {
      await authority.assertCommitAuthority()
      if (error instanceof McpActionError || !current.runId) throw error
      return resultOf(await requireRun(owner, input.chapterId, current.runId))
    } finally { active.delete(key); finish() }
  }
  return typeof navigator === 'undefined' || !navigator.locks ? execute() : navigator.locks.request(key, { ifAvailable: true }, lock => {
    if (!lock) throw conflict(new ProjectCopyText('/source_68a03d65c737052fedfe3229', 'Decide or recover the existing selection operation for this chapter.'))
    return execute()
  })
}

export async function readMcpSelectionPart(owner: Owner, input: Read) {
  const run = await requireRun(owner, input.chapterId, input.runId)
  if (run.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict()
  const { part } = input
  const review: McpSelectionEditReview = { action: part.kind, chapterId: input.chapterId, title: run.chapter.title }
  if (part.kind === 'response') {
    if (!responses(run).includes(part.artifactHash)) throw mcpUnavailable()
    return { review, content: await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: part.artifactHash }) }
  }
  if (run.candidate?.candidateHash !== part.candidateHash) throw conflict()
  return { review, content: part.kind === 'source' ? run.candidate.selectedText : run.candidate.outputText }
}

export async function prepareMcpSelectionChange(owner: Owner, auth: McpAuthorization, input: Change) {
  await flushPendingEditsV1()
  const run = await requireRun(owner, input.chapterId, input.runId)
  if (run.snapshot.projection.lastSequence !== input.expectedLastSequence) throw conflict()
  const view = describe(run), { decision } = input, { candidate } = run
  if (decision.kind === 'adopt') await assertSelectionEditable(owner, auth)
  const current = active.get(lockId(owner, input.chapterId))
  const review: McpSelectionEditReview = { action: decision.kind, title: run.chapter.title, chapterId: input.chapterId, range: view.range ?? undefined }
  if (decision.kind === 'stop') {
    if (current?.runId !== input.runId || current.controller.signal.aborted) throw conflict(new ProjectCopyText('/source_bd59b5fade94fd678c73fafc', 'The original request is no longer active in this window.'))
    return { run, review }
  }
  if (current) throw conflict(new ProjectCopyText('/source_164723dbfa697bc189553b98', 'Stop or wait for the active native request first.'))
  if (decision.kind === 'abandon') {
    if (!['running', 'paused', 'awaiting_confirmation'].includes(view.state) || view.decision === 'adopt') throw conflict()
  } else if (decision.kind === 'recover') {
    if (!view.checkpointNeedsRecovery) throw conflict(new ProjectCopyText('/source_197c029f5e5c31dc6702fbed', 'The original run has no unpublished candidate checkpoint.'))
  } else {
    if (!('candidateHash' in decision) || candidate?.candidateHash !== decision.candidateHash) throw conflict()
    const recoveringDecision = ['adopt', 'acknowledge'].includes(decision.kind) && view.decision === 'adopt' && ['running', 'verifying'].includes(view.state)
    if (view.state !== 'awaiting_confirmation' && !recoveringDecision) throw conflict()
    if (candidate.mode === 'check' ? decision.kind !== 'acknowledge' : decision.kind === 'acknowledge') throw conflict()
    if (decision.kind !== 'reject') {
      const savedHash = await sha256Text(run.chapter.content)
      if (candidate.sourceContentHash !== savedHash && !(recoveringDecision && savedHash === candidate.expectedContentHash)) throw conflict(new ProjectCopyText('/source_718d6fd4b447912a1a6fced0', 'The saved manuscript changed since this selection was frozen.'))
    }
    review.source = candidate.selectedText
    review.proposed = candidate.outputText
  }
  return { run, review }
}

export async function recoverMcpSelectionEdit(owner: Owner, chapterId: number, runId: number, operationId?: string): Promise<McpResult | undefined> {
  const run = await requireRun(owner, chapterId, runId)
  if (!operationId) return resultOf(run)
  const key = await operationFingerprint(operationId)
  const result = describe(run)
  if (run.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === key)) return { state: 'completed', result }
  if (!run.snapshot.events.some(event => event.type === 'verification.accepted' && event.payload.operationFingerprint === key)) return undefined
  if (run.candidate?.mode === 'check') return { state: 'completed', result }
  if (!result.receiptHash || await sha256Text(run.chapter.content) !== run.candidate?.expectedContentHash) return { state: 'needs_verification', result }
  return { state: 'committed', result: { ...result, saved: await describeMcpChapter(run.chapter) } }
}

export async function changeMcpSelectionEdit(owner: Owner, auth: McpAuthorization, input: Change, operationId: string): Promise<McpResult> {
  await prepareMcpSelectionChange(owner, auth, input)
  const authority: SelectionEditAuthorityV1 = outlineMcpAuthority(auth, await operationFingerprint(operationId))
  await authority.assertCommitAuthority()
  const original = { scope: owner.scope, runId: input.runId, authority }
  switch (input.decision.kind) {
    case 'stop': {
      const running = active.get(lockId(owner, input.chapterId))
      if (running?.runId !== input.runId || running.controller.signal.aborted) throw conflict()
      running.controller.abort()
      await running.done
      const settled = await requireRun(owner, input.chapterId, input.runId)
      if (settled.candidate || ['completed', 'failed', 'cancelled'].includes(settled.snapshot.projection.state)) {
        throw conflict(new ProjectCopyText('/source_28f440b5b9bdd1521727e000', 'The original request had already settled. Review its saved result.'))
      }
      await abandonSelectionEditRunV1(original)
      break
    }
    case 'adopt':
      await adoptSelectionEditCandidateV1({ ...original, authority: { ...authority, adoptionGuard: {
        tables: [db.shortNovelProductions],
        async assertCurrent(transaction) {
          await authority.assertCommitAuthority(transaction)
          await assertMcpEditableNovel(auth, owner, transaction)
        },
      } } })
      await useChapterStore.getState().refreshChapter(input.chapterId).catch(() => undefined)
      break
    case 'reject': await rejectSelectionEditCandidateV1(original); break
    case 'acknowledge': await acknowledgeSelectionCheckReportV1(original); break
    case 'abandon': await abandonSelectionEditRunV1(original); break
    case 'recover': {
      await restoreSelectionEditCandidateV1(original.scope, original.runId, authority)
      return resultOf(await requireRun(owner, input.chapterId, input.runId))
    }
  }
  await authority.assertCommitAuthority()
  return await recoverMcpSelectionEdit(owner, input.chapterId, input.runId, operationId) ?? { state: 'needs_verification' }
}
