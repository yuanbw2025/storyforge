import { getProjectCopy } from '../../i18n/project-copy-browser'
import { EditorUiErrorV1 } from '../../i18n/editor-ui'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Chapter } from '../types'
import { db } from '../db/schema'
import { assertRecordInScope, resolveScope } from '../workspace/scope'
import { canonicalStringify } from '../agent/run/hash'
import { commitAuthorTextChangesV1, undoTextReplacementV1, type AuthorTextEditReceiptV1, type AuthorTextChangeV1 } from './registered-text-replacement'
import {
  findChapterMatches,
  replaceChapterContent,
  type ChapterSearchTarget,
  type FindReplaceOptions,
} from './find-replace'

export type ReplaceMode = 'one' | 'chapter' | 'book'

export interface FindReplaceUndoPatch {
  label: string
  receipt: AuthorTextEditReceiptV1
  chapters: Array<{
    id: number
    content: string
    wordCount: number
  }>
}

interface ExecuteReplaceArgs {
  mode: ReplaceMode
  targets: ChapterSearchTarget[]
  chapters: Chapter[]
  options: FindReplaceOptions & { replacement: string }
  projectId: number
  selected?: { chapterId: number; occurrenceIndex: number } | null
  createSnapshot: (projectId: number, label: string, type: 'auto' | 'manual') => Promise<number>
  label: string
}

export interface ExecuteReplaceResult {
  replaced: number
  affectedChapters: number
  snapshotId: number
  undoPatch: FindReplaceUndoPatch
}

export function countPlannedReplacements(
  targets: ChapterSearchTarget[],
  options: FindReplaceOptions,
  mode: ReplaceMode,
): { count: number; affectedChapters: number } {
  const previews = targets
    .map(target => findChapterMatches(target, options))
    .filter(preview => preview && preview.count > 0)

  if (mode === 'one') {
    return previews.length ? { count: 1, affectedChapters: 1 } : { count: 0, affectedChapters: 0 }
  }

  return {
    count: previews.reduce((sum, preview) => sum + (preview?.count ?? 0), 0),
    affectedChapters: previews.length,
  }
}

export async function planFindReplaceChangesV1(
  args: Pick<ExecuteReplaceArgs, 'mode' | 'targets' | 'options' | 'selected'>,
  readChapter: (id: number) => Chapter | undefined | Promise<Chapter | undefined>,
): Promise<AuthorTextChangeV1[]> {
  const changes: AuthorTextChangeV1[] = []
  for (const target of args.targets) {
    const onlyOccurrenceIndex = args.mode === 'one' && args.selected?.chapterId === target.id
      ? args.selected.occurrenceIndex
      : args.mode === 'one'
        ? 0
        : undefined
    const result = replaceChapterContent(target.content, args.options, args.mode === 'one' ? { onlyOccurrenceIndex } : undefined)
    if (!result.count) continue
    const chapter = await readChapter(target.id)
    if (!chapter || chapter.content !== target.content) {
      throw new SfProjectCopyError("/source_f590da1ef20d34f834dc4599", '正文已变化，请刷新查找结果后重试。')
    }
    changes.push({ target: 'chapters', id: target.id, label: target.title,
      before: { content: chapter.content, wordCount: chapter.wordCount },
      after: { content: result.html, wordCount: result.wordCount },
      baseline: canonicalStringify(chapter), fields: [getProjectCopy().text('/source_a77a84219ac1f8550683cf98')], count: result.count })
    if (args.mode === 'one') break
  }
  return changes
}

export async function executeFindReplace(args: ExecuteReplaceArgs): Promise<ExecuteReplaceResult> {
  const scope = await resolveScope({ projectId: args.projectId })
  const changes = await planFindReplaceChangesV1(args, async id => {
    const chapter = await db.chapters.get(id)
    return chapter && await assertRecordInScope(scope, 'chapters', chapter) ? chapter : undefined
  })
  if (!changes.length) throw new EditorUiErrorV1('FindReplacePanel_68a0270e')
  const receipt = await commitAuthorTextChangesV1({ scope, worldGroupId: null, changes,
    createSnapshot: args.createSnapshot, label: args.label })
  const undoPatch: FindReplaceUndoPatch = { label: `${args.label} · 快照 #${receipt.snapshotId}`, receipt,
    chapters: changes.map(change => ({ id: change.id, content: String(change.before.content), wordCount: Number(change.before.wordCount) })) }
  return { replaced: changes.reduce((count, change) => count + change.count, 0),
    affectedChapters: changes.length, snapshotId: receipt.snapshotId, undoPatch }
}

export async function undoFindReplace(undoPatch: FindReplaceUndoPatch): Promise<number> {
  await undoTextReplacementV1(undoPatch.receipt)
  return undoPatch.chapters.length
}
