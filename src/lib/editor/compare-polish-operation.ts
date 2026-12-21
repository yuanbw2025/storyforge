import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { HeldItemProjection } from '../consistency/held-items'
import { checkHeldItemAcquisition } from '../consistency/held-items'
import { countWords, htmlToPlainText } from '../utils/html'

type Rewrite = { content: string; wordCount: number }

export type ComparePolishSaveArgs = {
  projectId: number
  chapterId: number
  chapterTitle: string
  draftHtml: string
} & ({
  createSnapshot: (projectId: number, label: string, type: 'auto' | 'manual') => Promise<number>
  updateChapter: (chapterId: number, patch: Rewrite) => Promise<void>
} | { commit: (snapshotLabel: string, patch: Rewrite) => Promise<number> })

export interface ComparePolishSaveResult {
  snapshotId: number
  html: string
  plainText: string
  wordCount: number
}

export function evaluateCompareDraftConsistency(
  draftHtml: string,
  heldItems: HeldItemProjection[],
) {
  return checkHeldItemAcquisition(htmlToPlainText(draftHtml), heldItems)
}

/** Snapshot creation must finish before the chapter manuscript is overwritten. */
export async function saveComparePolishDraft(
  args: ComparePolishSaveArgs,
): Promise<ComparePolishSaveResult> {
  const plainText = htmlToPlainText(args.draftHtml)
  if (!plainText.trim()) throw new ProjectCopyError('/source_8b979457e404e8efc151b260', '对照润色稿不能为空。')
  const wordCount = countWords(plainText)
  const patch = { content: args.draftHtml, wordCount }
  const label = getProjectCopy().text('/source_1daa1ea1c1f131edc738839f', { p0: `${(args.chapterTitle)}` })
  const snapshotId = 'commit' in args ? await args.commit(label, patch) : await args.createSnapshot(args.projectId, label, 'manual')
  if ('updateChapter' in args) await args.updateChapter(args.chapterId, patch)
  return { snapshotId, html: args.draftHtml, plainText, wordCount }
}
