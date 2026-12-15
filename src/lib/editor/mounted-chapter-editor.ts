import type { Text } from '@codemirror/state'
import type { Node as ProseMirrorNode } from '@tiptap/pm/model'
import type { ProseGatewayAssemblyV1 } from '../prose/gateway-context'
import type { StateCategory } from '../types/state-card'
import type { AIConfig, WorkspaceScope } from '../types'
import type { LongformMarkdownEditorModeV1 } from './longform-markdown-session'
import type { ChapterEditorFormat, prepareRichEditorFormat } from './rich-editor-format'
import { utf16Boundary } from './utf16'

export type ChapterEditorHistoryAction = 'undo' | 'redo'
export type ChapterEditorModeChange = 'switched' | 'conflict' | 'save_failed'
export type ChapterContextPreviewOperation = 'generate' | 'continue' | 'review'
export type ReadChapterContextPreview = (operation: ChapterContextPreviewOperation, signal: AbortSignal) => Promise<ProseGatewayAssemblyV1>

export interface ChapterOrganizationControl {
  scope: WorkspaceScope
  signal: AbortSignal
  onRunPrepared(runId: number, kind: 'opened' | 'created'): Promise<void>
  beforeModelDispatch(config: AIConfig, content: string): Promise<void>
  assertMayPersist(): Promise<void>
}

export interface ChapterOrganizationFocusCard {
  id: number
  entityName: string
  category: StateCategory
  selection: 'manual' | 'matched' | 'available'
}

export interface MountedChapterOrganization {
  read(): { busy: boolean; ready: boolean; focusCardIds: readonly number[]; focusCards: readonly ChapterOrganizationFocusCard[] | null }
  setFocus(cardId: number, selected: boolean): boolean
  run(force: boolean, control: ChapterOrganizationControl): Promise<number | null>
}

export interface MountedChapterReplacement {
  html: string
  apply(): boolean
}

export interface MountedChapterInsertion {
  previewHtml?: string
  apply(): boolean
}

export type ChapterEditorPositionTarget =
  | { kind: 'quote'; text: string; occurrence?: number; placement: 'select' | 'before' | 'after' }
  | { kind: 'chapter'; placement: 'select' | 'start' | 'end' }

export interface MountedChapterPosition {
  anchor: number
  head: number
  quote?: { text: string; before: string; after: string }
  apply(): boolean
}

export const CHAPTER_CARET_CONTEXT_LENGTH = 48

export function chapterCaretContext(before: string, after: string) {
  if (!utf16Boundary(before + after, before.length)) return null
  return { before: before.replace(/^[\udc00-\udfff]/, ''), after: after.replace(/[\ud800-\udbff]$/, '') }
}

export function findChapterQuoteOffset(text: string, quote: string, occurrence?: number,
  accepts: (offset: number) => boolean = () => true): number | null {
  if (!quote) return null
  let count = 0
  let match: number | null = null
  for (let index = text.indexOf(quote); index >= 0; index = text.indexOf(quote, index + 1)) {
    if (!accepts(index)) continue
    if (occurrence !== undefined) {
      if (++count === occurrence) return index
    } else {
      if (match !== null) return null
      match = index
    }
  }
  return match
}

export function describeChapterQuote(text: string, offset: number, quote: string) {
  const end = offset + quote.length
  return { text: quote, before: text.slice(Math.max(0, offset - CHAPTER_CARET_CONTEXT_LENGTH), offset).replace(/^[\udc00-\udfff]/, ''),
    after: text.slice(end, end + CHAPTER_CARET_CONTEXT_LENGTH).replace(/[\ud800-\udbff]$/, '') }
}

export function chapterQuotePlacement({ from, to }: { from: number; to: number }, placement: 'select' | 'before' | 'after') {
  return { anchor: placement === 'after' ? to : from, head: placement === 'before' ? from : to }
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
  readContextPreview(operation: ChapterContextPreviewOperation, signal: AbortSignal): Promise<ProseGatewayAssemblyV1 | null>
  readOrganization(): ReturnType<MountedChapterOrganization['read']> | null
  setOrganizationFocus(cardId: number, selected: boolean): boolean
  runOrganization(force: boolean, control: ChapterOrganizationControl): Promise<number | null>
  applyHistory(action: ChapterEditorHistoryAction): boolean
  prepareReplacement(text: string, signal: AbortSignal): MountedChapterReplacement | null | Promise<MountedChapterReplacement | null>
  prepareInsertion(text: string, signal: AbortSignal): MountedChapterInsertion | null | Promise<MountedChapterInsertion | null>
  preparePosition(target: ChapterEditorPositionTarget, signal: AbortSignal): MountedChapterPosition | null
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
