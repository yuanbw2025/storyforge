import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useEmotionBeatStore, type DBEmotionBeatCard, type EmotionBeatWriteAuthority } from '../../stores/emotion-beat'
import { hashExtractionValueV1 as hashRevision } from '../agent/run/extraction-adoption'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { readEmotionBeatChapterTargetV1 } from '../agent/run/emotion-beat-durable'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { prepareAuthoredEmotionBeats, stringifyBeats } from '../types/emotion-beat'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

type Owner = WorkspaceOwnershipResolution
type Read = Pick<McpToolArguments['storyforge_work_emotion_read'], 'chapterId' | 'expectedRevision'>
type Write = McpToolArguments['storyforge_work_emotion_write']
export type EmotionBeatReview = { title: string; action: 'read' | 'create' | 'edit' | 'remove' | 'generate' | 'adopt' | 'reject' | 'abandon';
  before?: object; after?: object; sources?: string[]; revision?: string }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_a485648a9eb94c8837d40a13', 'The saved chapter or native emotion beat card changed. Read its current revision.'))

async function chapterAndCard(owner: Owner, chapterId: number) {
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(owner.scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
  const { outline, worldGroupId } = await readEmotionBeatChapterTargetV1(owner.scope, chapterId)
  const cards = (await readOwnedRows<DBEmotionBeatCard>(owner.scope, 'emotionBeatCards', { owner: 'work' })).filter(row => row.chapterId === chapterId)
  if (cards.length > 1 || (cards.length === 1 && cards[0].id === undefined)) throw changed()
  const card = cards[0] ? { ...cards[0], id: cards[0].id! } : null
  const source = { id: chapterId, title: outline.title || chapter.title, outlineNodeId: chapter.outlineNodeId, worldGroupId }
  return { source, card }
}

export async function readMcpEmotionBeatStatus(owner: Owner, chapterId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const { source, card } = await chapterAndCard(owner, chapterId)
  return { source, card, summary: { chapterId, chapterTitle: source.title, outlineNodeId: source.outlineNodeId, worldGroupId: source.worldGroupId,
    cardId: card?.id ?? null, origin: card?.source ?? null, expectedRevision: hashCanonicalValueInTransactionV1({ source, card }),
    path: `${workPath(owner, 'chapters-list')}&chapter=${source.outlineNodeId}` } }
}

export async function readMcpEmotionBeat(owner: Owner, input: Read) {
  const result = await readMcpEmotionBeatStatus(owner, input.chapterId)
  if (result.summary.expectedRevision !== input.expectedRevision) throw changed()
  if (!result.card) throw mcpUnavailable()
  return { card: result.card, summary: result.summary,
    review: { title: result.source.title, action: 'read', before: result.card } satisfies EmotionBeatReview }
}

export async function previewMcpEmotionBeatChange(owner: Owner, input: Write) {
  const result = await readMcpEmotionBeatStatus(owner, input.chapterId)
  if (result.summary.expectedRevision !== input.expectedRevision) throw changed()
  const action: 'create' | 'edit' | 'remove' = input.change.action === 'remove' ? 'remove' : result.card ? 'edit' : 'create'
  if (action === 'remove' && !result.card) throw mcpUnavailable()
  const patch = input.change.action === 'save' ? {
    overallArc: input.change.overallArc, beats: prepareAuthoredEmotionBeats(input.change.beats),
  } : undefined
  return { ...result, action, patch, review: { title: result.source.title, action, before: result.card ?? undefined, after: patch } satisfies EmotionBeatReview }
}

export async function recoverMcpEmotionBeatChange(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.emotionBeatChange
  return change && proof ? { changed: true, ...change, snapshotId: proof.snapshotId, expectedRevision: proof.receipt.postStateHash,
    path: `${workPath(owner, 'chapters-list')}&chapter=${change.outlineNodeId}` } : undefined
}

export async function writeMcpEmotionBeat(owner: Owner, auth: McpAuthorization, input: Write, operationId: string) {
  const plan = await previewMcpEmotionBeatChange(owner, input)
  if (plan.card && plan.patch && plan.card.overallArc === plan.patch.overallArc && plan.card.beats === stringifyBeats(plan.patch.beats))
    return { changed: false, ...plan.summary }
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_f0500699f159fd4dac2ca6e7'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: EmotionBeatWriteAuthority = { scope: owner.scope, assertCurrent: async () => {
    await assertWorkspaceCommitAuthority(auth)
    await previewMcpEmotionBeatChange(owner, input)
  }, record: async row => {
    const current = await chapterAndCard(owner, row.chapterId)
    if (plan.action === 'remove' ? current.card !== null
      : !current.card || current.card.id !== row.id || current.source.id !== plan.source.id || !plan.patch ||
        current.card.overallArc !== plan.patch.overallArc || current.card.beats !== stringifyBeats(plan.patch.beats))
      throw new ProjectCopyError('/source_1295641d4e41441f2dddd971', 'The original emotion beat card could not be verified.')
    const postStateHash = await hashRevision(current)
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash,
      emotionBeatChange: { cardId: row.id, chapterId: plan.source.id, outlineNodeId: plan.source.outlineNodeId, action: plan.action } })
  } }
  const store = useEmotionBeatStore.getState()
  if (plan.action === 'remove') await store.deleteCard(plan.card!.id, authority)
  else if (plan.card) await store.updateCard(plan.card.id, plan.patch!, authority)
  else await store.saveCard({ projectId: owner.scope.projectId, chapterId: plan.source.id, chapterTitle: plan.source.title,
    overallArc: plan.patch!.overallArc, beats: plan.patch!.beats, source: 'manual' }, authority)
  const result = await recoverMcpEmotionBeatChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_48f18f709f0789924544bbfc', 'The original emotion beat receipt could not be verified.')
  return result
}
