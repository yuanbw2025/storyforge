import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useChapterStore } from '../../stores/chapter'
import { buildChapterStatusPatchV1 } from '../authoring/chapter-editor-save'
import { db } from '../db/schema'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { guardMcpTransaction, McpActionError, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, describeMcpChapter, readMcpChapter } from './chapters'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type StatusChange = McpToolArguments['storyforge_work_chapter_status_change']

function conflict() {
  return new McpActionError('conflict', new ProjectCopyText('/source_f8bd22800af15013434a55ee', 'The original chapter changed. Read its saved revision and request a new status review.'))
}

export async function prepareMcpChapterStatus(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: StatusChange) {
  return db.transaction('r', scopeTransactionTables(db.chapters, db.shortNovelProductions), async transaction => {
    await assertMcpEditableNovel(auth, owner, transaction)
    const { chapter } = await readMcpChapter(owner, input)
    if (chapter.status === input.status) throw new McpActionError('invalid_input', new ProjectCopyText('/source_58dd24605df26d80a21fd831', 'The chapter already has this status.'))
    return { label: ((p0) => new ProjectCopyText('/source_7f8d47ee8d5bf6d6b44b9af3', `${p0} · 章节状态`, { p0 }))(chapter.title), value: chapter.status, proposed: input.status }
  })
}

export async function commitMcpChapterStatus(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, input: StatusChange,
  operation: { id: string; expiresAt: number }) {
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'set-chapter-status' ? result : undefined
  }, async () => {
    const { chapter } = await readMcpChapter(owner, input)
    const patch = buildChapterStatusPatchV1(chapter.content, chapter.wordCount, input.status)
    await useChapterStore.getState().updateChapter(input.chapterId, patch, { scope: owner.scope, changeStatus: true,
      authority: {
        tables: [db.shortNovelProductions, db.workNoteOperationReceipts],
        async before(current, transaction) {
          guardMcpTransaction(auth, transaction)
          await assertMcpEditableNovel(auth, owner, transaction)
          if (!current || describeMcpChapter(current).expectedRevision !== input.expectedRevision) throw conflict()
        },
        record: (saved, transaction) => recordMcpWorkEdit(auth, transaction, operation, {
          change: 'set-chapter-status', previousStatus: chapter.status, chapter: describeMcpChapter(saved),
        }),
      },
    })
  })
}
