import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readLatestConsistencyAgentRun } from '../agent/consistency-agent'
import { CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1, readDurableConsistencyAuditV1, resumeDurableConsistencyAuditV1,
  runDurableConsistencyAuditV1 } from '../agent/run/consistency-audit-durable'
import { consistencyAuditModelCategoryV1, prepareConsistencyAuditModelV1 } from '../agent/run/consistency-audit-model'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { hashChapterText, normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { resolveCanonicalOutlineAncestry } from '../outline/canonical-outline-walk'
import type { AIConfig, OutlineNode } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { chapterFor } from './prose'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_work_consistency_source']
type Start = McpToolArguments['storyforge_work_consistency_start']
type Get = McpToolArguments['storyforge_work_consistency_get']
type Read = McpToolArguments['storyforge_work_consistency_read']
type Resume = McpToolArguments['storyforge_work_consistency_resume']
const changed = () => new McpActionError('conflict', 'The original audit, selected chapter or its sources changed.')

export interface McpConsistencyAuditReview {
  chapterId: number
  title: string
  mode: Source['mode']
  action: 'start' | 'resume' | 'report' | 'response'
  runId?: number
  worldGroup?: string
  contentHash?: string
  current?: boolean
}

async function sourceFor(owner: Owner, input: Source) {
  const chapter = await chapterFor(owner, input.chapterId)
  const { scope } = owner
  const nodes = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
  const lookup = new Map(nodes.flatMap(row => row.id == null ? [] : [[row.id, row] as const]))
  let ancestry: ReturnType<typeof resolveCanonicalOutlineAncestry>
  try { ancestry = resolveCanonicalOutlineAncestry(chapter.outlineNodeId, lookup) }
  catch { throw mcpUnavailable() }
  if (ancestry.path[0]?.type !== 'chapter') throw mcpUnavailable()
  const worldGroupId = owner.project.enableMultiWorld ? ancestry.worldGroupId : null
  const group = worldGroupId == null ? undefined : await db.worldGroups.get(worldGroupId)
  if (worldGroupId != null && !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) throw mcpUnavailable()
  const [{ vectorHash }, sourceTextHash] = await Promise.all([
    captureWorkspaceContentRevisionV1({ scope, worldGroupId }), hashChapterText(chapter.content ?? ''),
  ])
  const expectedRevision = hash({ mode: input.mode, worldGroupId, outlineNodeId: chapter.outlineNodeId, chapter, vectorHash })
  return { chapter, worldGroupId, worldGroup: group?.name, sourceTextHash, expectedRevision }
}

export async function describeMcpConsistencyAuditSource(owner: Owner, input: Source) {
  const source = await sourceFor(owner, input)
  const latest = await readLatestConsistencyAgentRun({ scope: owner.scope, projectId: owner.scope.projectId, chapterId: input.chapterId,
    durableStepId: CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1, mode: input.mode })
  return { chapterId: input.chapterId, title: source.chapter.title, mode: input.mode, worldGroupId: source.worldGroupId,
    worldGroup: source.worldGroup, expectedRevision: source.expectedRevision, sourceTextHash: source.sourceTextHash,
    latest: latest?.candidate.durable?.stepId === CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1
      ? { runId: latest.candidate.durable.runId, mode: latest.candidate.mode } : null,
    path: workPath(owner, 'chapters-list') + '&chapter=' + source.chapter.outlineNodeId }
}

export async function previewMcpConsistencyAuditStart(owner: Owner, input: Start) {
  const source = await sourceFor(owner, input)
  if (!normalizeChapterText(source.chapter.content ?? '')) throw new McpActionError('invalid_input', 'Save chapter text before requesting its native consistency audit.')
  if (source.expectedRevision !== input.expectedRevision) throw changed()
  const review: McpConsistencyAuditReview = { chapterId: input.chapterId, title: source.chapter.title, mode: input.mode,
    action: 'start', worldGroup: source.worldGroup, contentHash: source.sourceTextHash }
  return { ...source, review, modelCategory: consistencyAuditModelCategoryV1(input.mode) }
}

export async function readMcpConsistencyAuditRun(owner: Owner, input: Get, expectedSequence?: number) {
  const chapter = await chapterFor(owner, input.chapterId)
  const native = await readDurableConsistencyAuditV1({ ...input, scope: owner.scope }).catch(() => { throw mcpUnavailable() })
  const { snapshot, candidate, mode } = native
  if (expectedSequence !== undefined && snapshot.projection.lastSequence !== expectedSequence) throw changed()
  const worldGroupId = snapshot.run.worldGroupId ?? null
  const current = candidate && await hashChapterText(chapter.content ?? '') === native.sourceTextHash
    && (!candidate.context.contentRevisionHash || (await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })).vectorHash === candidate.context.contentRevisionHash)
  const report = candidate && snapshot.projection.state === 'completed' ? await readLatestConsistencyAgentRun({
    projectId: owner.scope.projectId, scope: owner.scope, chapterId: input.chapterId, durableRunId: input.runId,
  }) : null
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    && event.payload.stepId === CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1 ? [{ responseHash: event.payload.contentHash, attempt: event.payload.attempt }] : [])
  const verified = [...snapshot.events].reverse().find(event => event.type === 'verification.accepted')
  const receiptHash = report ? snapshot.projection.terminalReceiptHash ?? verified?.payload.receiptHash ?? null : null
  const summary = { ...input, title: chapter.title, mode, worldGroupId, sourceTextHash: native.sourceTextHash, runState: snapshot.projection.state,
    stepState: native.step?.status, lastSequence: snapshot.projection.lastSequence, current: Boolean(current),
    candidateHash: candidate?.durable?.candidateHash ?? null, receiptHash,
    reportAvailable: report !== null, findingCount: candidate?.findings.length ?? null, originalResponses: responses,
    canResume: Boolean(current) && ['running', 'paused', 'verifying'].includes(snapshot.projection.state) && Boolean(candidate?.context.citationIndexHash),
    path: workPath(owner, 'chapters-list') + '&chapter=' + chapter.outlineNodeId }
  return { summary, report }
}

export async function recoverMcpConsistencyAudit(owner: Owner, input: Get) {
  const { summary } = await readMcpConsistencyAuditRun(owner, input)
  return { state: summary.reportAvailable && summary.receiptHash ? 'completed' as const : 'needs_verification' as const, result: summary }
}

export async function startMcpConsistencyAudit(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>) {
  const { chapter, worldGroupId } = await previewMcpConsistencyAuditStart(owner, input)
  await assertMcpModelUnchanged(model)
  const assertBeforeDispatch = async (config: AIConfig) => {
    const current = await readAuthorizedWorkspace(auth)
    if ((await previewMcpConsistencyAuditStart(current, input)).worldGroupId !== worldGroupId || model?.hash !== await hashMcpModelConfig(config)) throw changed()
    await assertMcpModelUnchanged(model)
    await readAuthorizedWorkspace(auth)
  }
  const connection = await prepareConsistencyAuditModelV1({ projectId: owner.scope.projectId, mode: input.mode, signal: auth.signal, assertBeforeDispatch })
  const native = await runDurableConsistencyAuditV1({ ...connection, onRunPrepared, scope: owner.scope, chapterId: input.chapterId,
    chapterTitle: chapter.title, outlineNodeId: chapter.outlineNodeId, worldGroupId, chapterContent: chapter.content ?? '', mode: input.mode,
    assertMayPersist: () => assertWorkspaceCommitAuthority(auth),
  }).catch(error => { throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error })
  return recoverMcpConsistencyAudit(owner, { chapterId: input.chapterId, runId: native.snapshot.run.id })
}

export async function readMcpConsistencyAuditAttachment(owner: Owner, input: Read) {
  const { summary, report } = await readMcpConsistencyAuditRun(owner, { chapterId: input.chapterId, runId: input.runId }, input.expectedLastSequence)
  const { part, runId } = input
  let content: string
  if (part.kind === 'report') {
    if (!report || summary.candidateHash !== part.candidateHash) throw changed()
    content = JSON.stringify(report.candidate, null, 2)
  } else {
    if (!summary.originalResponses.some(response => response.responseHash === part.responseHash)) throw mcpUnavailable()
    const raw = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: part.responseHash })
    const envelope = JSON.parse(raw) as { version?: string; raw?: unknown }
    if (envelope.version !== 'consistency-audit-received-v1' || typeof envelope.raw !== 'string') throw mcpUnavailable()
    content = envelope.raw
  }
  const review: McpConsistencyAuditReview = { chapterId: input.chapterId, title: summary.title, mode: summary.mode, action: part.kind, runId,
    contentHash: part.kind === 'report' ? part.candidateHash : part.responseHash, current: summary.current }
  return { review, content, type: part.kind === 'report' ? 'application/json' : 'text/plain;charset=utf-8',
    filename: `storyforge-consistency-${part.kind}-${runId}.${part.kind === 'report' ? 'json' : 'txt'}` }
}

export async function previewMcpConsistencyAuditResume(owner: Owner, input: Resume) {
  const { summary } = await readMcpConsistencyAuditRun(owner, { chapterId: input.chapterId, runId: input.runId }, input.expectedLastSequence)
  if (!summary.canResume || summary.candidateHash !== input.candidateHash) throw changed()
  const review: McpConsistencyAuditReview = { chapterId: input.chapterId, title: summary.title, mode: summary.mode, action: 'resume', runId: input.runId,
    contentHash: input.candidateHash, current: true }
  return { review }
}

export async function resumeMcpConsistencyAudit(owner: Owner, auth: McpAuthorization, input: Resume) {
  await previewMcpConsistencyAuditResume(await readAuthorizedWorkspace(auth), input)
  await resumeDurableConsistencyAuditV1({ ...input, scope: owner.scope, assertMayPersist: () => assertWorkspaceCommitAuthority(auth) })
  return recoverMcpConsistencyAudit(owner, { chapterId: input.chapterId, runId: input.runId })
}
