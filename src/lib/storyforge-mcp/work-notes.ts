import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useChapterStore } from '../../stores/chapter'
import { sortWorkNotesV1, useNoteStore } from '../../stores/note'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import type { AuthorRecordTransactionV1 } from '../authoring/author-record-transaction'
import { acknowledgePendingEditFailureV1, capturePendingEditFailureV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { readShortNovelProductionV1 } from '../short-novel/service'
import type { Chapter, Note, Work, WorkspaceScope } from '../types'
import { NOTE_COLORS, type WorkNoteDetailV1, type WorkNoteOperationReceiptV1 } from '../types/note'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type NoteList = McpToolArguments['storyforge_work_note_list']
type NoteTarget = McpToolArguments['storyforge_work_note_get']['target']
type NoteRead = McpToolArguments['storyforge_work_note_read']
type NoteChange = McpToolArguments['storyforge_work_note_change']['change']

function assertNovel(owner: Owner) {
  if (owner.project.workspacePurpose !== 'independent-work' || effectiveWorkKind(owner.work) !== 'novel') throw mcpUnavailable()
}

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
    return { detail: chapterDetail(chapter), label: `${chapter.title} · 作者笔记`, text: chapter.notes ?? '' }
  }
  const note = await db.notes.get(target.noteId)
  if (!note || !await assertRecordInScope(owner.scope, 'notes', note, { owner: 'work' })) throw mcpUnavailable()
  const chapter = note.chapterId == null ? undefined : await requireWorkChapter(owner.scope, note.chapterId)
  return { detail: stickyDetail(note), label: chapter ? `${chapter.title} · 章节便签 #${note.id}` : `作品便签 #${note.id}`,
    binding: chapter && { id: chapter.id, title: chapter.title, createdAt: chapter.createdAt, uid: chapter.ragDocumentId }, text: note.content }
}

function changedNote() {
  return new McpActionError('conflict', 'The author note or its chapter changed. Inspect the current record and request a new review.')
}

export async function listMcpWorkNotes(auth: McpAuthorization, owner: Owner, { filter = { kind: 'all' }, cursor }: NoteList) {
  assertNovel(owner)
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
  assertNovel(owner)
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

async function assertEditable(auth: McpAuthorization, owner: Owner, transaction: Transaction) {
  if (auth.capability !== 'workspace-author') throw mcpUnavailable()
  await assertWorkspaceCommitAuthority(auth, transaction)
  const work = await transaction.table<Work, number>(db.works.name).get(owner.scope.workId)
  const profile = effectiveNovelProfile(owner.work)
  if (!work || work.projectId !== owner.scope.projectId || work.worldId !== owner.scope.worldId
    || effectiveWorkKind(work) !== 'novel' || effectiveNovelProfile(work) !== profile) throw changedNote()
  if (profile === 'short') {
    const production = await readShortNovelProductionV1(owner.scope)
    if (!production || production.phase === 'complete') throw new McpActionError('conflict', 'Reopen the short novel draft in StoryForge before editing its notes.')
  }
}

async function captureNoteChange(owner: Owner, change: NoteChange) {
  if (change.kind === 'create-sticky') {
    const chapter = change.chapterId === undefined ? undefined : await requireWorkChapter(owner.scope, change.chapterId)
    const revision = hash({ scope: owner.scope, chapter: chapter && { id: chapter.id, createdAt: chapter.createdAt,
      title: chapter.title, uid: chapter.ragDocumentId } })
    const color = NOTE_COLORS[change.color ?? 'yellow'].label
    return { revision, review: { label: `${chapter ? `${chapter.title} · 新建章节便签` : '新建作品便签'} · ${color}`, proposed: change.text } }
  }
  const target: NoteTarget = change.kind === 'save-chapter-author'
    ? { kind: 'chapter-author', chapterId: change.chapterId } : { kind: 'sticky', noteId: change.noteId }
  const note = await captureWorkNote(owner, target)
  if (note.detail.expectedRevision !== change.expectedRevision) throw changedNote()
  const revision = hash({ before: note.detail.expectedRevision, chapter: note.binding })
  if (change.kind === 'delete-sticky') {
    return { revision, review: { label: note.label, value: note.text, remove: true as const } }
  }
  const label = [note.label]
  if (change.kind === 'update-sticky') {
    if (change.text === undefined && change.color === undefined && change.pinned === undefined) {
      throw new McpActionError('invalid_input', 'Choose text, color or pin status to change.')
    }
    if (change.color !== undefined) label.push(NOTE_COLORS[change.color].label)
    if (change.pinned !== undefined) label.push(change.pinned ? '置顶' : '取消置顶')
  }
  return { revision, review: { label: label.join(' · '), value: note.text, proposed: change.text } }
}

export async function prepareMcpWorkNoteChange(auth: McpAuthorization, owner: Owner, change: NoteChange) {
  assertNovel(owner)
  return db.transaction('r', scopeTransactionTables(db.chapters, db.notes, db.shortNovelProductions), async transaction => {
    await assertEditable(auth, owner, transaction)
    return captureNoteChange(owner, change)
  })
}

export async function recoverMcpWorkNoteChange(auth: McpAuthorization, operationId: string) {
  assertMcpAuthorization(auth)
  const receipt = await db.workNoteOperationReceipts.get(operationId)
  assertMcpAuthorization(auth)
  return receipt?.scopeKey === auth.scopeKey && receipt.expiresAt > Date.now() ? receipt.result : undefined
}

export async function commitMcpWorkNoteChange(auth: McpAuthorization, owner: Owner, change: NoteChange,
  approvedRevision: string, operation: { id: string; expiresAt: number }) {
  assertNovel(owner)
  const previous = await recoverMcpWorkNoteChange(auth, operation.id)
  if (previous) return previous
  const scope = owner.scope
  const authority = <Row>(detail: (row: Row) => WorkNoteDetailV1): AuthorRecordTransactionV1<Row> => ({
    tables: [db.chapters, db.shortNovelProductions, db.workNoteOperationReceipts],
    async before(current, transaction) {
      guardMcpTransaction(auth, transaction)
      await assertEditable(auth, owner, transaction)
      if (change.kind !== 'create-sticky' && !current) throw changedNote()
      const actual = await captureNoteChange(owner, change).catch(error => {
        if (error instanceof McpActionError && error.state === 'not_available') throw changedNote()
        throw error
      })
      if (actual.revision !== approvedRevision) throw changedNote()
    },
    async record(row, transaction) {
      await assertWorkspaceCommitAuthority(auth, transaction)
      const receipts = transaction.table<WorkNoteOperationReceiptV1, string>(db.workNoteOperationReceipts.name)
      const now = Date.now()
      if (operation.expiresAt <= now) throw mcpUnavailable()
      await receipts.where('expiresAt').belowOrEqual(now).delete()
      await receipts.add({ operationId: operation.id, expiresAt: operation.expiresAt, scopeKey: auth.scopeKey,
        result: { change: change.kind, note: detail(row) } })
      assertMcpAuthorization(auth)
    },
  })
  let failure: unknown
  try {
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
  } catch (error) {
    // The MCP request retains its failure independently of any author input in the editor.
    const token = capturePendingEditFailureV1(error)
    if (token) {
      try { acknowledgePendingEditFailureV1({ token, decision: 'abandon-command' }) }
      catch { /* Leave a newer editor write or failure in the coordinator. */ }
    }
    failure = error
  }
  const committed = await recoverMcpWorkNoteChange(auth, operation.id)
  if (!committed && failure !== undefined) throw failure
  if (!committed) throw Error('The native author note change could not be verified.')
  return committed
}
