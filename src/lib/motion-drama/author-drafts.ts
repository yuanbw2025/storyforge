import type { Transaction } from 'dexie'
import { coordinatePendingEditV1 } from '../authoring/pending-edit-coordinator'
import { readWorkAuthorDraftEventsV1, writeWorkAuthorDraftEventV1 } from '../authoring/work-author-drafts'
import type { MotionDramaPromptStageV1, WorkspaceScope } from '../types'

export function motionManualDraftKeyV1(stage: MotionDramaPromptStageV1, episodeNumber: number, productionRevision: number) {
  return `manual:${stage}:${episodeNumber}:${productionRevision}`
}

export function motionCandidateDraftKeyV1(runId: number) {
  return `candidate:${runId}`
}

export function motionInstructionDraftKeyV1(stage: MotionDramaPromptStageV1, episodeNumber: number) {
  return `instruction:${stage}:${episodeNumber}`
}

export function motionPromptHistoryKeyV1(stage: MotionDramaPromptStageV1, overrideScope: 'work' | 'episode', episodeNumber: number) {
  return `prompt-history:${stage}:${overrideScope}:${episodeNumber}`
}

export function motionAuthorDraftChannelV1(key: string) {
  return { purpose: 'motion-author-draft:' + key, title: '漫剧素材编辑草稿' }
}

export async function readMotionAuthorDraft(scope: WorkspaceScope, key: string, transaction?: Transaction): Promise<string | null> {
  const rows = await readWorkAuthorDraftEventsV1(scope, motionAuthorDraftChannelV1(key).purpose, transaction)
  return rows[rows.length - 1]?.content ?? null
}

export async function readMotionPromptHistoryV1(scope: WorkspaceScope, key: string, transaction?: Transaction): Promise<{ key: string; text: string }[]> {
  const history = JSON.parse(await readMotionAuthorDraft(scope, key, transaction) ?? '[]')
  if (!Array.isArray(history) || history.some(entry => typeof entry?.key !== 'string' || typeof entry.text !== 'string')) {
    throw Error('漫剧提示词历史内容无法验证。')
  }
  return history
}

export async function writeMotionAuthorDraftV1(scope: WorkspaceScope, key: string, content: string, transaction?: Transaction) {
  await writeWorkAuthorDraftEventV1(scope, motionAuthorDraftChannelV1(key), content, transaction)
}

export function saveMotionAuthorDraft(scope: WorkspaceScope, key: string, content: string) {
  return coordinatePendingEditV1({ key: `motion:${scope.projectId}:${scope.workId}:${key}`, persist: () => writeMotionAuthorDraftV1(scope, key, content) })
}
