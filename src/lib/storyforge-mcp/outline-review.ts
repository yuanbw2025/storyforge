import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { resolveRequestConfig } from '../ai/client'
import { assertWorkspaceContentRevisionFreshV1, captureWorkspaceContentRevisionV1, contentRevisionTableSpecsV1,
  type WorkspaceContentRevisionVectorV1 } from '../authoring/content-revision'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { applySelectedChapterReviewChanges, ChapterReviewError, reviewChapterOutlines, rewriteChapterOutline, toReviewChapters,
  type ChapterReviewResult, type RewriteResult } from '../outline/chapter-reviewer'
import { prepareOutlineGatewayAssemblyV1 } from '../outline/gateway-context'
import { adoptOutlineReview, freezeOutlineReviewTarget, type OutlineReviewTarget } from '../outline/review-adoption'
import { isTopLevelVolumeNode } from '../outline/selectors'
import { adoptionTransactionTablesV1 } from '../registry/adopt'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import type { McpAttachments } from './attachments'
import { writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readMcpOutlineTree, recoverMcpOutlineWrite } from './outline'

type Review = McpToolArguments['storyforge_work_outline_review']
type Owner = WorkspaceOwnershipResolution
type Revision = WorkspaceContentRevisionVectorV1
type Source = { volumeId: number; scopeKey: string; revision: Revision; expectedRevision: string }
type Draft = Source & ({ kind: 'diagnosis'; report: ChapterReviewResult; context: string }
  | { kind: 'rewrite'; proposal: RewriteResult; target: OutlineReviewTarget })

// The native review dialog is in-memory. Releasing the attachment, expiring it or
// closing the connection removes the only handle to its frozen authoring source.
const drafts = new WeakMap<Blob, Draft>()
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8f71b3227fccb9c6fccc02ff', 'The outline or its review sources changed. Inspect this volume again.'))

async function fresh(owner: Owner, worldGroupId: number | null, revision: Revision, transaction?: Transaction) {
  await assertWorkspaceContentRevisionFreshV1(revision, { scope: owner.scope, worldGroupId, transaction })
    .catch(() => { throw changed() })
}

export async function reviewMcpOutlineAction(owner: Owner, auth: McpAuthorization, files: McpAttachments, input: Review) {
  await flushPendingEditsV1()
  const { action, expectedRevision } = input
  const { rows, expectedRevision: current } = await readMcpOutlineTree(owner)
  if (expectedRevision !== current) throw changed()
  const prior = action.kind === 'diagnose' ? undefined : drafts.get(files.source(action.attachmentId))
  if (action.kind !== 'diagnose' && (!prior || prior.scopeKey !== auth.scopeKey || prior.expectedRevision !== current)) throw mcpUnavailable()
  const volumeId = action.kind === 'diagnose' ? action.volumeId : prior!.volumeId
  const volume = rows.find(row => row.id === volumeId && isTopLevelVolumeNode(row))
  if (!volume) throw mcpUnavailable()
  const chapters = rows.filter(row => row.parentId === volumeId && row.type === 'chapter').sort((a, b) => a.order - b.order)
  if (!chapters.length) throw new McpActionError('conflict', new ProjectCopyText('/source_b452aaf55c96ec6cff3a506e', 'This volume has no saved chapter outlines.'))
  const worldGroupId = volume.worldGroupId ?? null
  const revision = prior?.revision ?? await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
  if (prior) await fresh(owner, worldGroupId, revision)
  const source = { volumeId, scopeKey: auth.scopeKey, revision, expectedRevision }
  const approvalHash = await hashCanonicalValue({ input, vectorHash: revision.vectorHash })
  const common = { approvalHash, source, worldGroupId, chapters, title: volume.title }
  if (action.kind === 'diagnose') return { ...common, kind: 'diagnose' as const, action, category: 'outline.review',
    field: { label: new ProjectCopyText('/source_eded065eb1284482169db3b6', '诊断并分享本卷章纲报告及模型原答'), value: ((p0, p1) => new ProjectCopyText('/source_97d70dd0f165c04e3ccebefe', `${p0} · ${p1} 章`, { p0, p1 }))(volume.title, chapters.length),
      proposed: [action.instruction, action.question].filter(Boolean).join('\n') || new ProjectCopyText('/source_ddc10cba00cf980cef75c651', '检查设定与章纲的一致性') } }
  if (action.kind === 'rewrite') {
    if (prior?.kind !== 'diagnosis') throw mcpUnavailable()
    const issue = prior.report.issues.find(row => row.id === action.issueId)
    const chapter = issue && chapters[issue.affectedChapters[0]]
    if (!issue || !chapter) throw mcpUnavailable()
    return { ...common, kind: 'rewrite' as const, action, issue, context: prior.context, target: await freezeOutlineReviewTarget(chapter),
      category: 'outline.rewrite', field: { label: new ProjectCopyText('/source_f7097e7abf40019f9e611fc4', '生成并分享章纲改写候选及模型原答'), value: chapter.title + ' · ' + issue.description,
        proposed: action.suggestion ?? issue.suggestion } }
  }
  if (prior?.kind !== 'rewrite') throw mcpUnavailable()
  const selected = new Set(action.changeIds)
  if (selected.size !== action.changeIds.length || action.changeIds.some(id => !prior.proposal.changes.some(row => row.id === id))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_ebfa2078c9fd0e84dcc12127', 'Select distinct changes from this exact rewrite.'))
  }
  const summary = applySelectedChapterReviewChanges(prior.proposal, selected)
  const chapter = chapters.find(row => row.id === prior.target.id)
  if (!chapter || (await freezeOutlineReviewTarget(chapter)).hash !== prior.target.hash) throw changed()
  return { ...common, kind: 'apply' as const, target: prior.target, summary,
    field: { label: ((p0) => new ProjectCopyText('/source_23552f713bc569a07a9198d1', `只将选中修改写入章纲 · ${p0}`, { p0 }))(chapter.title), value: prior.target.sourceSummary, proposed: summary } }
}

export async function runMcpOutlineReview(owner: Owner, auth: McpAuthorization, files: McpAttachments, input: Review,
  operationId: string, approvedHash: string, model?: McpCapturedModel) {
  const reviewed = await reviewMcpOutlineAction(owner, auth, files, input)
  if (reviewed.approvalHash !== approvedHash) throw changed()
  const { scope } = owner
  const { source, worldGroupId } = reviewed
  const assertCurrent = async (transaction?: Transaction) => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    if (input.action.kind !== 'diagnose' && !files.has(input.action.attachmentId)) throw mcpUnavailable()
    if ((await readMcpOutlineTree(owner)).expectedRevision !== input.expectedRevision) throw changed()
    await fresh(owner, worldGroupId, source.revision, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
  }
  if (reviewed.kind === 'apply') {
    const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_a51e790c160bb0074a64d52d'), 'manual',
      owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await db.transaction('rw', scopeTransactionTables(db.snapshots, db.worldGroups,
      ...contentRevisionTableSpecsV1().map(spec => spec.table), ...adoptionTransactionTablesV1('outlineNodes')), async transaction => {
      guardMcpTransaction(auth, transaction)
      await Dexie.Promise.resolve(assertCurrent(transaction))
      await Dexie.Promise.resolve(adoptOutlineReview(reviewed.target, scope.projectId, reviewed.summary))
      const actual = await readMcpOutlineTree(owner)
      if (actual.rows.find(row => row.id === reviewed.target.id)?.summary !== reviewed.summary) throw changed()
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
        postStateHash: actual.expectedRevision, outlineChange: { changedNodeIds: [reviewed.target.id], removedNodeIds: [] } }, transaction)
    })
    const result = await recoverMcpOutlineWrite(await readAuthorizedWorkspace(auth), operationId)
    if (result?.snapshotId !== snapshotId) throw mcpUnavailable()
    return { state: 'committed' as const, result }
  }

  const { category } = reviewed
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_c1821c4a8f627a1ed4f7889b', 'Select the chapter outline review model first.'))
  const resolution = resolveRequestConfig(config, { category, projectId: scope.projectId })
  const dispatch = { projectId: scope.projectId, resolution, signal: auth.signal, result: { beforeModelDispatch: async () => {
    await assertCurrent()
    await assertMcpActualModel([model], resolution.config, category)
  } } }
  let invalidResponse = false
  const attachment = await files.add(async () => {
    const chapters = toReviewChapters(reviewed.chapters)
    try {
      let draft: Draft
      if (reviewed.kind === 'diagnose') {
        const { text } = await prepareOutlineGatewayAssemblyV1({ projectId: scope.projectId, scope, worldGroupId,
          request: { kind: 'chapters', volumeId: source.volumeId }, config: resolution.config, signal: auth.signal,
          authorRequest: reviewed.action.instruction ?? getProjectCopy().text('/source_7b1d80550fff885ad355fc2b') })
        const report = await reviewChapterOutlines(chapters, reviewed.action.question, text, dispatch)
        draft = { ...source, kind: 'diagnosis', context: text, report }
      } else {
        const proposal = await rewriteChapterOutline(chapters, reviewed.issue, reviewed.context, reviewed.action.suggestion, dispatch)
        draft = { ...source, kind: 'rewrite', proposal, target: reviewed.target }
      }
      const blob = new Blob([JSON.stringify(draft.kind === 'diagnosis' ? draft.report : draft.proposal)], { type: 'application/json' })
      drafts.set(blob, draft)
      return blob
    } catch (error) {
      if (!(error instanceof ChapterReviewError) || error.rawOutput === undefined) throw error
      invalidResponse = true
      return new Blob([JSON.stringify({ rawOutput: error.rawOutput })], { type: 'application/json' })
    }
  }, 'storyforge-outline-' + reviewed.kind + '.json', auth.signal, undefined, () => assertWorkspaceCommitAuthority(auth))
  return { state: invalidResponse ? 'failed' as const : reviewed.kind === 'diagnose' ? 'completed' as const : 'candidate_ready' as const,
    result: { volumeId: source.volumeId, expectedRevision: input.expectedRevision, kind: reviewed.kind, invalidResponse, attachment } }
}
