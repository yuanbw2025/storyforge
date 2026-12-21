import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { useEmotionBeatStore } from '../../stores/emotion-beat'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import { adaptBeatToOutline, adaptOutlineToBeat, detectOutlineBeatConflicts } from '../editor/outline-beat-conflict'
import type { DetailedScene, EmotionBeat } from '../types'
import { normalizeDetailedScenes } from '../types/detailed-outline'
import { parseBeats, stringifyBeats } from '../types/emotion-beat'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel } from './chapters'
import { readMcpEmotionBeatStatus } from './emotion-beats'
import { loadSceneOutline } from './scene-outline'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type Apply = McpToolArguments['storyforge_work_scene_outline_coordination_apply']
type Direction = { priority: 'outline'; before: EmotionBeat[]; after: EmotionBeat[] }
  | { priority: 'beats'; before: DetailedScene[]; after: DetailedScene[] }

const sources = [db.chapters, db.outlineNodes, db.worldGroups, db.detailedOutlines, db.emotionBeatCards]
const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_121f0cfbfbb5aa4acae5ce6d', 'The scene outline or emotion beat card changed. Review the current coordination.'))

async function readCoordination(owner: Owner, chapterId: number) {
  const emotion = await readMcpEmotionBeatStatus(owner, chapterId)
  const scene = await loadSceneOutline(owner, emotion.source.outlineNodeId)
  const detail = scene.detail && { ...scene.detail, scenes: normalizeDetailedScenes(scene.detail.scenes) }
  const card = emotion.card && { ...emotion.card, beats: parseBeats(emotion.card.beats) }
  if (card?.beats.some(beat => !beat || typeof beat.emotionTone !== 'string')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4d9393c390c47378280a422b', 'Review the saved emotion beat card in StoryForge before applying coordination.'))
  }
  const conflicts = detectOutlineBeatConflicts(detail, card ?? undefined, getLang())
  const detailRevision = scene.meta.expectedRevision
  const emotionRevision = emotion.summary.expectedRevision
  const summary = {
    chapterId, outlineNodeId: emotion.source.outlineNodeId, detailId: scene.meta.detailId, cardId: emotion.summary.cardId,
    sceneCount: scene.meta.sceneIds.length, beatCount: card?.beats.length ?? 0,
    conflicts: conflicts.map(({ type, severity }) => ({ type, severity })),
    priorities: conflicts.some(item => item.type !== 'location') ? ['outline', 'beats'] as const : [],
    detailRevision, emotionRevision,
    expectedRevision: hashCanonicalValueInTransactionV1({ detailRevision, emotionRevision }),
    path: emotion.summary.path,
  }
  return { card, detail, summary, title: emotion.source.title }
}

export function getMcpChapterCoordination(owner: Owner, chapterId: number) {
  return db.transaction('r', scopeTransactionTables(...sources), async () => (await readCoordination(owner, chapterId)).summary)
}

export async function prepareMcpChapterCoordination(owner: Owner, args: Apply) {
  const locale = getLang()
  const { card, detail, summary, title } = await db.transaction('r', scopeTransactionTables(...sources), async () => readCoordination(owner, args.chapterId))
  if (summary.expectedRevision !== args.expectedRevision) throw conflict()
  if (card?.id == null || detail?.id == null || !summary.priorities.length) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_939c2df38ec61c4a06fab91d', 'The native editor has no scene and beat adjustment available for this chapter.'))
  }
  const direction: Direction = args.priority === 'outline'
    ? { priority: args.priority, before: card.beats, after: adaptBeatToOutline(card, detail, locale).beats }
    : { priority: args.priority, before: detail.scenes, after: adaptOutlineToBeat(detail, card, locale).scenes }
  if (canonicalStringify(direction.before) === canonicalStringify(direction.after)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_c73cf0fb3458af1c5d4b7221', 'The target already matches this adjustment.'))
  }
  return { direction, detailId: detail.id, cardId: card.id, label: title + (args.priority === 'outline' ? getProjectCopy(locale).text('/source_951398f85311f1e8c42ac389') : getProjectCopy(locale).text('/source_a4c3e0d31e9fbee6cca04001')) }
}

export type McpChapterCoordinationResult = Awaited<ReturnType<typeof getMcpChapterCoordination>> & {
  change: 'align-outline-and-beats'
  priority: Apply['priority']
  snapshotId: number
}

export function applyMcpChapterCoordination(owner: Owner, auth: McpAuthorization, args: Apply,
  plan: Awaited<ReturnType<typeof prepareMcpChapterCoordination>>, operation: { id: string; expiresAt: number }) {
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'align-outline-and-beats' ? result : undefined
  }, async () => {
    const { direction, detailId, cardId } = plan
    const current = await getMcpChapterCoordination(owner, args.chapterId)
    if (current.expectedRevision !== args.expectedRevision || direction.priority !== args.priority) throw conflict()
    const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_d7d72661ef98231ffd2bd8f5'), 'manual',
      owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    const tables = [...sources, db.shortNovelProductions, db.workNoteOperationReceipts]
    const before = async (transaction: Transaction) => {
      guardMcpTransaction(auth, transaction)
      await assertMcpEditableNovel(auth, owner, transaction)
      const { summary } = await readCoordination(owner, args.chapterId)
      if (summary.expectedRevision !== args.expectedRevision || summary.detailId !== detailId || summary.cardId !== cardId) throw conflict()
    }
    const record = async (transaction: Transaction) => {
      const saved = await readCoordination(owner, args.chapterId)
      const actual = direction.priority === 'outline' ? saved.card?.beats : saved.detail?.scenes
      if (saved.summary.detailId !== detailId || saved.summary.cardId !== cardId
        || canonicalStringify(actual) !== canonicalStringify(direction.after)) {
        throw new ProjectCopyError('/source_77d07cdb2c0bc6dd3c071f17', 'The reviewed native coordination result could not be verified.')
      }
      await recordMcpWorkEdit(auth, transaction, operation, {
        ...saved.summary, change: 'align-outline-and-beats', priority: direction.priority, snapshotId,
      })
    }
    if (direction.priority === 'outline') {
      await useEmotionBeatStore.getState().updateCard(cardId, { beats: direction.after }, {
        scope: owner.scope, additionalUpdateTables: tables,
        assertCurrent: () => before(Dexie.currentTransaction!),
        record: row => {
          if (row.beats !== stringifyBeats(direction.after)) throw new ProjectCopyError('/source_c94b18a983dc4931b340a61a', 'The reviewed emotion beat card was not saved.')
          return record(Dexie.currentTransaction!)
        },
      })
    } else {
      await useDetailedOutlineStore.getState().save(detailId, { scenes: direction.after }, owner.scope, { scenes: direction.before }, {
        tables, before, record: (_saved, transaction) => record(transaction),
      })
    }
  })
}
