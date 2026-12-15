import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { motionDiagnosticTextV1 } from '../../i18n/motion-diagnostics'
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

export function motionAuthorDraftChannelV1(key: string, locale: LangCode = 'zh-CN') {
  return { purpose: 'motion-author-draft:' + key, title: motionDiagnosticTextV1(locale, 'msg_c44ad78e86') }
}

export async function readMotionAuthorDraft(scope: WorkspaceScope, key: string, transactionOrLocale?: Transaction | LangCode): Promise<string | null> {
  const transaction = typeof transactionOrLocale === 'string' ? undefined : transactionOrLocale
  const rows = await readWorkAuthorDraftEventsV1(scope, motionAuthorDraftChannelV1(key).purpose, transaction)
  return rows[rows.length - 1]?.content ?? null
}

export async function readMotionPromptHistoryV1(scope: WorkspaceScope, key: string, transaction?: Transaction | LangCode): Promise<{ key: string; text: string }[]> {
  const history = JSON.parse(await readMotionAuthorDraft(scope, key, transaction) ?? '[]')
  if (!Array.isArray(history) || history.some(entry => typeof entry?.key !== 'string' || typeof entry.text !== 'string')) {
    throw new ProjectCopyError('/source_0f0b92be028a8acbb1c306d0', '漫剧提示词历史内容无法验证。')
  }
  return history
}

export async function writeMotionAuthorDraftV1(scope: WorkspaceScope, key: string, content: string, transaction?: Transaction, locale: LangCode = 'zh-CN') {
  await writeWorkAuthorDraftEventV1(scope, motionAuthorDraftChannelV1(key, locale), content, transaction)
}

export function saveMotionAuthorDraft(scope: WorkspaceScope, key: string, content: string, locale:LangCode='zh-CN') {
  return coordinatePendingEditV1({ key: `motion:${scope.projectId}:${scope.workId}:${key}`, persist: () => writeMotionAuthorDraftV1(scope, key, content, undefined, locale) })
}
