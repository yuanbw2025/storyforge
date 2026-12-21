import { ProjectCopyText, joinProjectCopyMessages, projectCopyParts, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useChapterStore } from '../../stores/chapter'
import { sortWorkNotesV1, useNoteStore } from '../../stores/note'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import type { AuthorRecordTransactionV1 } from '../authoring/author-record-transaction'
import { db } from '../db/schema'
import type { Chapter, Note, WorkspaceScope } from '../types'
import { NOTE_COLOR_COPY, type WorkNoteDetailV1 } from '../types/note'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, assertMcpNovelOwner } from './chapters'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type NoteList = McpToolArguments['storyforge_work_note_list']
type NoteTarget = McpToolArguments['storyforge_work_note_get']['target']
type NoteRead = McpToolArguments['storyforge_work_note_read']
type NoteChange = McpToolArguments['storyforge_work_note_change']['change']

async function requireWorkChapter(scope: WorkspaceScope, chapterId: number) {
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
  return chapter
}

function chapterDetail(chapter: Chapter): Extract<WorkNoteDetailV1, { kind: 'chapter-author' }> {
  if (chapter.id == null) throw mcpUnavailable()
  const detail = { kind: 'chapter-author' as const, chapterId: chapter.id, title: chapter.title, hasText: Boolean(chapter.notes) }
  return { ...detail, expectedRevision: hash({ ...detail, createdAt: chapter.createdAt, resourceUid: chapter.ragDocumentId, text: chapter.notes }) }
}

function stickyDetail(note: Note): Extract<WorkNoteDetailV1, { kind: 'sticky' }> {
  if (note.id == null) throw mcpUnavailable()
  const detail = { kind: 'sticky' as const, noteId: note.id, chapterId: note.chapterId ?? null,
    pinned: note.pinned, color: note.color, updatedAt: note.updatedAt, hasText: Boolean(note.content) }
  return { ...detail, expectedRevision: hash({ ...detail, createdAt: note.createdAt, text: note.content }) }
}

async function captureWorkNote(owner: Owner, target: NoteTarget) {
  if (target.kind === 'chapter-author') {
    const chapter = await requireWorkChapter(owner.scope, target.chapterId)
    return { detail: chapterDetail(chapter), label: ((p0) => new ProjectCopyText('/source_0d2e4c26863987fd03a31e25', `${p0} · 作者笔记`, { p0 }))(chapter.title), text: chapter.notes ?? '' }
  }
  const note = await db.notes.get(target.noteId)
  if (!note || !await assertRecordInScope(owner.scope, 'notes', note, { owner: 'work' })) throw mcpUnavailable()
  const chapter = note.chapterId == null ? undefined : await requireWorkChapter(owner.scope, note.chapterId)
  const detail = stickyDetail(note)
  return { detail, label: chapter ? ((p0, p1) => new ProjectCopyText('/source_dba61b78bf55c6000dc58a9c', `${p0} · 章节便签 #${p1}`, { p0, p1 }))(chapter.title, detail.noteId) : ((p0) => new ProjectCopyText('/source_f8271c3de5bb32b7397f5c54', `作品便签 #${p0}`, { p0 }))(detail.noteId),
    binding: chapter && { id: chapter.id, title: chapter.title, createdAt: chapter.createdAt, uid: chapter.ragDocumentId }, text: note.content }
}

function changedNote() {
  return new McpActionError('conflict', new ProjectCopyText('/source_5df40f3f307f85a59bac5594', 'The author note or its chapter changed. Inspect the current record and request a new review.'))
}

export async function listMcpWorkNotes(auth: McpAuthorization, owner: Owner, { filter = { kind: 'all' }, cursor }: NoteList) {
  assertMcpNovelOwner(owner)
  return db.transaction('r', scopeTransactionTables(db.notes, db.chapters), async transaction => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    if (filter.kind === 'chapter') await requireWorkChapter(owner.scope, filter.chapterId)
    const rows = sortWorkNotesV1(await readOwnedRows<Note>(owner.scope, 'notes', { owner: 'work' }))
    const notes = rows.filter(note => filter.kind === 'all' || (filter.kind === 'chapter' ? note.chapterId === filter.chapterId : note.chapterId == null))
      .map(stickyDetail)
    const revision = hash({ scope: owner.scope, filter, notes })
    const after = cursor ? notes.findIndex(note => note.noteId === cursor.afterNoteId) : -1
    if (cursor && (cursor.expectedRevision !== revision || after < 0)) throw changedNote()
    await assertWorkspaceCommitAuthority(auth, transaction)
    const page = notes.slice(after + 1, after + 26)
    return { notes: page, nextCursor: after + 1 + page.length < notes.length
      ? { afterNoteId: page[page.length - 1].noteId, expectedRevision: revision } : null }
  })
}

async function inspectNote(auth: McpAuthorization, owner: Owner, target: NoteTarget) {
  assertMcpNovelOwner(owner)
  return db.transaction('r', scopeTransactionTables(db.notes, db.chapters), async transaction => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    const inspected = await captureWorkNote(owner, target)
    await assertWorkspaceCommitAuthority(auth, transaction)
    return inspected
  })
}

export async function getMcpWorkNote(auth: McpAuthorization, owner: Owner, target: NoteTarget) {
  return (await inspectNote(auth, owner, target)).detail
}

export async function readMcpWorkNote(auth: McpAuthorization, owner: Owner, input: NoteRead) {
  const note = await inspectNote(auth, owner, input.target)
  if (note.detail.expectedRevision !== input.expectedRevision) throw changedNote()
  return note
}

async function captureNoteChange(owner: Owner, change: NoteChange) {
  if (change.kind === 'create-sticky') {
    const chapter = change.chapterId === undefined ? undefined : await requireWorkChapter(owner.scope, change.chapterId)
    const revision = hash({ scope: owner.scope, chapter: chapter && { id: chapter.id, createdAt: chapter.createdAt,
      title: chapter.title, uid: chapter.ragDocumentId } })
    const color = NOTE_COLOR_COPY[change.color ?? 'yellow']
    return { revision, review: { label: projectCopyParts([chapter ? ((p0) => new ProjectCopyText('/source_8a6ca7a8145122de2eabcc59', `${p0} · 新建章节便签`, { p0 }))(chapter.title) : new ProjectCopyText('/source_b6a970d7be62bca3060f6eb0', '新建作品便签'), ' · ', color]), proposed: change.text } }
  }
  const target: NoteTarget = change.kind === 'save-chapter-author'
    ? { kind: 'chapter-author', chapterId: change.chapterId } : { kind: 'sticky', noteId: change.noteId }
  const note = await captureWorkNote(owner, target)
  if (note.detail.expectedRevision !== change.expectedRevision) throw changedNote()
  const revision = hash({ before: note.detail.expectedRevision, chapter: note.binding })
  if (change.kind === 'delete-sticky') {
    return { revision, review: { label: note.label, value: note.text, remove: true as const } }
  }
  const label: ProjectCopyFragment[] = [note.label]
  if (change.kind === 'update-sticky') {
    if (change.text === undefined && change.color === undefined && change.pinned === undefined) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_31abb4d3ad193e1b5511b873', 'Choose text, color or pin status to change.'))
    }
    if (change.color !== undefined) label.push(NOTE_COLOR_COPY[change.color])
    if (change.pinned !== undefined) label.push(change.pinned ? new ProjectCopyText('/source_671352062c8f71dfeb56f62a', '置顶') : new ProjectCopyText('/source_5de176e6cfa687b4ddb767a5', '取消置顶'))
  }
  return { revision, review: { label: joinProjectCopyMessages(label, ' · '), value: note.text, proposed: change.text } }
}

export async function prepareMcpWorkNoteChange(auth: McpAuthorization, owner: Owner, change: NoteChange) {
  return db.transaction('r', scopeTransactionTables(db.chapters, db.notes, db.shortNovelProductions), async transaction => {
    await assertMcpEditableNovel(auth, owner, transaction)
    return captureNoteChange(owner, change)
  })
}

export async function commitMcpWorkNoteChange(auth: McpAuthorization, owner: Owner, change: NoteChange,
  approvedRevision: string, operation: { id: string; expiresAt: number }) {
  assertMcpNovelOwner(owner)
  const scope = owner.scope
  const authority = <Row>(detail: (row: Row) => WorkNoteDetailV1): AuthorRecordTransactionV1<Row> => ({
    tables: [db.chapters, db.shortNovelProductions, db.workNoteOperationReceipts],
    async before(current, transaction) {
      guardMcpTransaction(auth, transaction)
      await assertMcpEditableNovel(auth, owner, transaction)
      if (change.kind !== 'create-sticky' && !current) throw changedNote()
      const actual = await captureNoteChange(owner, change).catch(error => {
        if (error instanceof McpActionError && error.state === 'not_available') throw changedNote()
        throw error
      })
      if (actual.revision !== approvedRevision) throw changedNote()
    },
    record: (row, transaction) => recordMcpWorkEdit(auth, transaction, operation, { change: change.kind, note: detail(row) }),
  })
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result && 'note' in result ? result : undefined
  }, async () => {
    if (change.kind === 'save-chapter-author') {
      await useChapterStore.getState().updateChapter(change.chapterId, { notes: change.text }, { scope, authority: authority(chapterDetail) })
    } else if (change.kind === 'create-sticky') {
      await useNoteStore.getState().addNote(scope.projectId, change.text, change.chapterId, change.color, scope, authority(stickyDetail))
    } else if (change.kind === 'delete-sticky') {
      await useNoteStore.getState().deleteNote(change.noteId, scope, authority(stickyDetail))
    } else {
      const { text, color, pinned } = change
      const patch = { ...(text !== undefined && { content: text }), ...(color !== undefined && { color }), ...(pinned !== undefined && { pinned }) }
      await useNoteStore.getState().updateNote(change.noteId, patch, { scope, authority: authority(stickyDetail) })
    }
  })
}
