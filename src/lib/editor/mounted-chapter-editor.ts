import type { Text } from '@codemirror/state'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { WorkspaceScope } from '../types'
import type { LongformMarkdownEditorModeV1 } from './longform-markdown-session'
import type { ChapterEditorFormat, prepareRichEditorFormat } from './rich-editor-format'

export type ChapterEditorHistoryAction = 'undo' | 'redo'
export type ChapterEditorModeChange = 'switched' | 'conflict' | 'save_failed'

export interface MountedChapterReplacement {
  html: string
  apply(): boolean
}

export type ChapterEditorSurfaceState = {
  instance: object
  html: string
  sourceRevision?: number
  baselineEpoch?: number
  ranges: readonly { anchor: number; head: number }[]
  selection: { from: number; to: number; text: string } | null
  undoDepth: number
  redoDepth: number
} & ({ mode: 'richtext'; document: ProseMirrorNode } | { mode: 'source' | 'preview'; document: Text })

interface MountedChapterEditor {
  scope: WorkspaceScope
  chapterId: number
  read(): ChapterEditorSurfaceState | null
  applyHistory(action: ChapterEditorHistoryAction): boolean
  prepareReplacement(text: string, signal: AbortSignal): MountedChapterReplacement | null | Promise<MountedChapterReplacement | null>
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
