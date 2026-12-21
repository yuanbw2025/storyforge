import { ProjectCopyText } from '../../i18n/project-copy-value'

/**
 * 便签/笔记 — Phase H3
 */

export interface Note {
  id?: number
  projectId: number
  /** 关联章节 ID（可选） */
  chapterId?: number
  /** 笔记内容 */
  content: string
  /** 便签颜色 */
  color: NoteColor
  /** 是否置顶 */
  pinned: boolean
  createdAt: number
  updatedAt: number
}

export type NoteColor = 'yellow' | 'blue' | 'green' | 'pink' | 'purple' | 'orange'

export type WorkNoteDetailV1 =
  | { kind: 'chapter-author'; chapterId: number; title: string; hasText: boolean; expectedRevision: string }
  | { kind: 'sticky'; noteId: number; chapterId: number | null; color: NoteColor; pinned: boolean;
      updatedAt: number; hasText: boolean; expectedRevision: string }

export interface WorkNoteOperationResultV1 {
  change: 'save-chapter-author' | 'create-sticky' | 'update-sticky' | 'delete-sticky'
  note: WorkNoteDetailV1
}

export const NOTE_COLOR_COPY: Record<NoteColor, ProjectCopyText> = {
  yellow: new ProjectCopyText('/source_d451c07d739b33060e74dd87', '黄色'),
  blue: new ProjectCopyText('/source_67035e6b7f82acdb9ab43bb4', '蓝色'),
  green: new ProjectCopyText('/source_30c83dc25b12c32c466f0e53', '绿色'),
  pink: new ProjectCopyText('/source_dbd379b39f0d3537b35b86b8', '粉色'),
  purple: new ProjectCopyText('/source_2ed9c6fabac2013a5f225790', '紫色'),
  orange: new ProjectCopyText('/source_aa1e899dd35771b09b529c0c', '橙色'),
}

export const NOTE_COLORS: Record<NoteColor, { bg: string; text: string; label: string }> = {
  yellow: { bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-800 dark:text-yellow-200', label: NOTE_COLOR_COPY.yellow.original },
  blue:   { bg: 'bg-blue-100 dark:bg-blue-900/30',     text: 'text-blue-800 dark:text-blue-200',     label: NOTE_COLOR_COPY.blue.original },
  green:  { bg: 'bg-green-100 dark:bg-green-900/30',   text: 'text-green-800 dark:text-green-200',   label: NOTE_COLOR_COPY.green.original },
  pink:   { bg: 'bg-pink-100 dark:bg-pink-900/30',     text: 'text-pink-800 dark:text-pink-200',     label: NOTE_COLOR_COPY.pink.original },
  purple: { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-800 dark:text-purple-200', label: NOTE_COLOR_COPY.purple.original },
  orange: { bg: 'bg-orange-100 dark:bg-orange-900/30', text: 'text-orange-800 dark:text-orange-200', label: NOTE_COLOR_COPY.orange.original },
}
