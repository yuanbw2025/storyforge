import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import { nanoid } from 'nanoid'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useDetailedOutlineStore, type ChapterSummaryReview, type DetailedSceneEditV1 } from '../../stores/detailed-outline'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { DetailedOutline, DetailedScene, OutlineNode } from '../types'
import { detailedOutlineSummaryStatus, normalizeDetailedScenes } from '../types/detailed-outline'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import { readMcpCommittedTextEdit, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, assertMcpNarrativeWorkbenchOwner } from './chapters'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type WriteScene = McpToolArguments['storyforge_work_scene_outline_write']
type ReadScene = McpToolArguments['storyforge_work_scene_outline_read']
type AcknowledgeSummary = McpToolArguments['storyforge_work_scene_outline_acknowledge_summary']
type SceneValues = Partial<Omit<DetailedScene, 'sceneId'>>

export interface DetailedSceneReview {
  chapterTitle: string
  action: WriteScene['change']['type']
  sceneId?: string
  before?: SceneValues
  after?: SceneValues
}

function sceneHash(node: OutlineNode, detail: DetailedOutline | undefined) {
  return hashCanonicalValueInTransactionV1({ node, detail: detail ?? null })
}

export async function loadSceneOutline(owner: Owner, nodeId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const node = await db.outlineNodes.get(nodeId)
  if (node?.type !== 'chapter' || !await assertRecordInScope(owner.scope, 'outlineNodes', node, { owner: 'work' })) throw mcpUnavailable()
  const rows = await db.detailedOutlines.where('outlineNodeId').equals(nodeId).toArray()
  if (rows.length > 1) throw new McpActionError('conflict', new ProjectCopyText('/source_302b2a3f94f62da41ab9bb76', 'Verify duplicate native scene outlines in StoryForge before editing.'))
  const detail = rows[0]
  if (detail && !await assertRecordInScope(owner.scope, 'detailedOutlines', detail, { owner: 'work' })) throw mcpUnavailable()
  const scenes = detail ? normalizeDetailedScenes(detail.scenes) : []
  return { node, detail, meta: { nodeId, chapterTitle: node.title, detailId: detail?.id ?? null, sceneIds: scenes.map(scene => scene.sceneId),
    summaryStatus: detailedOutlineSummaryStatus(detail, node.summary || ''), expectedRevision: sceneHash(node, detail) } }
}

function sceneTransaction<T>(read: () => Promise<T>) {
  return db.transaction('r', scopeTransactionTables(db.outlineNodes, db.detailedOutlines, db.characters), read)
}

function checkRevision(expected: string, actual: string) {
  if (expected !== actual) throw new McpActionError('conflict', new ProjectCopyText('/source_385ada114dcf7d821ca13a32', 'The saved chapter or scene outline changed. Read its current revision.'))
}

export function getMcpSceneOutline(owner: Owner, nodeId: number) {
  return sceneTransaction(async () => (await loadSceneOutline(owner, nodeId)).meta)
}

export function readMcpSceneOutline(owner: Owner, args: ReadScene) {
  return sceneTransaction(async () => {
    const { detail, meta } = await loadSceneOutline(owner, args.nodeId)
    checkRevision(args.expectedRevision, meta.expectedRevision)
    if (!detail) return { meta, content: null }
    const { scenes, openingHook, endingCliffhanger, sceneLocation, appearingCharacterIds, foreshadowIds, emotionArc, prohibitions, lastUsedSummary } = detail
    return { meta, content: { scenes, openingHook, endingCliffhanger, sceneLocation, appearingCharacterIds, foreshadowIds, emotionArc, prohibitions, lastUsedSummary } }
  })
}

async function buildSceneReview(owner: Owner, args: WriteScene) {
  const { node, detail, meta } = await loadSceneOutline(owner, args.nodeId)
  checkRevision(args.expectedRevision, meta.expectedRevision)
  const change = args.change
  const review: DetailedSceneReview = { chapterTitle: node.title, action: change.type }
  if (change.type === 'add') {
    review.after = { summary: '', characterIds: [], location: '', conflict: '', notes: '', pace: 'medium', estimatedWords: 0, ...change.scene }
  } else {
    const current = detail?.scenes.find(item => item.sceneId === change.sceneId)
    if (!current) throw mcpUnavailable()
    const { sceneId, ...before } = current
    review.sceneId = sceneId
    review.before = before
    if (change.type === 'edit') {
      review.after = { ...before, ...change.fields }
      if (canonicalStringify(review.after) === canonicalStringify(before)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_49105115c24fdc2d0bff374a', 'The scene already matches.'))
    }
  }
  for (const id of review.after?.characterIds ?? []) {
    const row = await db.characters.get(id)
    if (!row || !await assertRecordInScope(owner.scope, 'characters', row)) throw mcpUnavailable()
  }
  return { node, review }
}

export async function previewMcpSceneWrite(owner: Owner, args: WriteScene) {
  return (await sceneTransaction(() => buildSceneReview(owner, args))).review
}

export async function readMcpSceneOutlineRevision(owner: Owner, nodeId: number, expectedRevision: string) {
  return sceneTransaction(async () => {
    const current = await loadSceneOutline(owner, nodeId)
    checkRevision(expectedRevision, current.meta.expectedRevision)
    return current
  })
}

export async function prepareMcpSceneSummaryReview(owner: Owner, args: AcknowledgeSummary) {
  const { node, detail, meta } = await readMcpSceneOutlineRevision(owner, args.nodeId, args.expectedRevision)
  if (detail?.id == null || detail.lastUsedSummary === undefined || meta.summaryStatus !== 'outdated') {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_c08dc73be8039354da16cb14', 'There is no outdated chapter summary to review for this scene outline.'))
  }
  const review: ChapterSummaryReview = {
    detailId: detail.id, outlineNodeId: args.nodeId, previousSummary: detail.lastUsedSummary, summary: node.summary || '',
  }
  return { review, label: getProjectCopy().text('/source_78ef3fc424e3ad7171fb482e', { p0: node.title }) }
}

export type McpSceneSummaryReviewResult = {
  change: 'acknowledge-scene-summary'
  nodeId: number
  detailId: number
  expectedRevision: string
  summaryStatus: 'current'
  path: string
}

export function commitMcpSceneSummaryReview(owner: Owner, auth: McpAuthorization, args: AcknowledgeSummary,
  operation: { id: string; expiresAt: number }) {
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'acknowledge-scene-summary' ? result : undefined
  }, async () => {
    const { review } = await prepareMcpSceneSummaryReview(owner, args)
    await useDetailedOutlineStore.getState().acknowledgeSummary(owner.scope, review, {
      tables: [db.shortNovelProductions, db.workNoteOperationReceipts],
      async before(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertMcpEditableNovel(auth, owner, transaction)
        const { meta } = await loadSceneOutline(owner, args.nodeId)
        checkRevision(args.expectedRevision, meta.expectedRevision)
      },
      async record(saved, transaction) {
        const { meta } = await loadSceneOutline(owner, args.nodeId)
        if (meta.detailId !== saved.id || meta.summaryStatus !== 'current') throw new ProjectCopyError('/source_560d252d7ec47d3db53d3fcd', 'The native scene outline review could not be verified.')
        await recordMcpWorkEdit(auth, transaction, operation, {
          change: 'acknowledge-scene-summary', nodeId: args.nodeId, detailId: review.detailId,
          expectedRevision: meta.expectedRevision, summaryStatus: 'current',
          path: workPath(owner, 'detailed-outline') + '&chapter=' + args.nodeId,
        })
      },
    })
  })
}

export async function recoverMcpSceneWrite(owner: Owner, operationId: string) {
  const proof = await readMcpCommittedTextEdit(owner, operationId)
  if (!proof?.detailedSceneChange) return undefined
  return { ...proof, expectedRevision: proof.postStateHash, path: workPath(owner, 'detailed-outline') + '&chapter=' + proof.detailedSceneChange.outlineNodeId }
}

export async function writeMcpSceneOutline(owner: Owner, auth: McpAuthorization, operationId: string, args: WriteScene) {
  const { node, review } = await sceneTransaction(() => buildSceneReview(owner, args))
  const change = args.change
  const sceneId = change.type === 'add' ? nanoid() : change.sceneId
  const edit: DetailedSceneEditV1 = change.type === 'add'
    ? { kind: 'add', scene: { ...review.after, sceneId } as DetailedScene }
    : change.type === 'edit' ? { kind: 'patch', sceneId, patch: change.fields } : { kind: 'remove', sceneId }
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_5d194723fa7e77194cee3e90'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await useDetailedOutlineStore.getState().editScene(undefined, edit, owner.scope, node.summary, {
    outlineNodeId: args.nodeId,
    assertBefore: async () => {
      const transaction = Dexie.currentTransaction!
      guardMcpTransaction(auth, transaction)
      await assertMcpEditableNovel(auth, owner, transaction)
      const actual = await buildSceneReview(owner, args)
      if (canonicalStringify(actual.review) !== canonicalStringify(review)) throw new McpActionError('conflict', new ProjectCopyText('/source_2041edb5daaca89f0bf18315', 'Scene changes require new author review.'))
    },
    verifyAfter: async saved => {
      const actual = saved.scenes.find(scene => scene.sceneId === sceneId)
      const expected = review.after ? { ...review.after, sceneId } : undefined
      if (canonicalStringify(actual) !== canonicalStringify(expected)) throw new ProjectCopyError('/source_8491ae875d2141f5ddab1a9f', 'The exact reviewed scene was not saved.')
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: 1, changeCount: 1, postStateHash: sceneHash(node, saved),
        detailedSceneChange: { action: change.type, outlineNodeId: args.nodeId, detailId: saved.id!, sceneId },
      })
    },
  })
  const proof = await recoverMcpSceneWrite(owner, operationId)
  if (!proof || proof.snapshotId !== snapshotId) throw new ProjectCopyError('/source_124cfca44244472778495cf6', 'The native scene result could not be verified.')
  return proof
}
