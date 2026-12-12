import type { Text } from '@codemirror/state'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { WorkspaceScope } from '../types'
import type { LongformMarkdownEditorModeV1 } from './longform-markdown-session'
import type { ChapterEditorFormat, prepareRichEditorFormat } from './rich-editor-format'
import { utf16Boundary } from './utf16'

export type ChapterEditorHistoryAction = 'undo' | 'redo'
export type ChapterEditorModeChange = 'switched' | 'conflict' | 'save_failed'

export interface MountedChapterReplacement {
  html: string
  apply(): boolean
}

export interface MountedChapterInsertion {
  previewHtml?: string
  apply(): boolean
}

export const CHAPTER_CARET_CONTEXT_LENGTH = 48

export function chapterCaretContext(before: string, after: string) {
  if (!utf16Boundary(before + after, before.length)) return null
  return { before: before.replace(/^[\udc00-\udfff]/, ''), after: after.replace(/[\ud800-\udbff]$/, '') }
}

export type ChapterEditorSurfaceState = {
  instance: object
  html: string
  sourceRevision?: number
  baselineEpoch?: number
  ranges: readonly { anchor: number; head: number }[]
  selection: { from: number; to: number; text: string } | null
  caret: ReturnType<typeof chapterCaretContext>
  undoDepth: number
  redoDepth: number
} & ({ mode: 'richtext'; document: ProseMirrorNode } | { mode: 'source' | 'preview'; document: Text })

interface MountedChapterEditor {
  scope: WorkspaceScope
  chapterId: number
  read(): ChapterEditorSurfaceState | null
  applyHistory(action: ChapterEditorHistoryAction): boolean
  prepareReplacement(text: string, signal: AbortSignal): MountedChapterReplacement | null | Promise<MountedChapterReplacement | null>
  prepareInsertion(text: string, signal: AbortSignal): MountedChapterInsertion | null | Promise<MountedChapterInsertion | null>
  prepareFormat(format: ChapterEditorFormat, signal: AbortSignal): ReturnType<typeof prepareRichEditorFormat>
  switchMode?(mode: LongformMarkdownEditorModeV1, assertReady: () => Promise<void>): Promise<ChapterEditorModeChange>
  flushDrafts(): Promise<void>
}

const mountedChapterEditors = new Set<MountedChapterEditor>()

export function registerMountedChapterEditor(editor: MountedChapterEditor) {
  mountedChapterEditors.add(editor)
  return () => { mountedChapterEditors.delete(editor) }
}

export function findMountedChapterEditor(scope: WorkspaceScope) {
  const matches = [...mountedChapterEditors].filter(({ scope: current }) => current.projectId === scope.projectId
    && current.workId === scope.workId && current.worldId === scope.worldId)
  return matches.length === 1 ? matches[0] : undefined
}
