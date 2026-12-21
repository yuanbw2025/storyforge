import { ProjectCopyDiagnosticError } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { Chapter, OutlineNode, WorkspaceScope } from '../types'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1 } from '../workspace/scope'
import { pickBestChapterForOutline } from './selectors'

export class ChapterOpeningConflictV1 extends ProjectCopyDiagnosticError {}

export async function readChapterOpeningV1(scope: WorkspaceScope, outlineNodeId: number, transaction?: Transaction): Promise<{ outline: OutlineNode; chapter?: Chapter } | null> {
  const outlines = transaction?.table<OutlineNode, number>(db.outlineNodes.name) ?? db.outlineNodes
  const chapters = transaction?.table<Chapter, number>(db.chapters.name) ?? db.chapters
  const owns = (table: string, row: unknown) => transaction
    ? assertWorkContentRevisionRowInTransactionV1(transaction, scope, table, row, { owner: 'work' })
    : assertRecordInScope(scope, table, row, { owner: 'work' })
  const [outline, rows] = await Dexie.Promise.all([outlines.get(outlineNodeId), chapters.where('outlineNodeId').equals(outlineNodeId).toArray()])
  if (outline?.type !== 'chapter' || !await owns('outlineNodes', outline)) return null
  const belongs = await Dexie.Promise.all(rows.map(row => owns('chapters', row)))
  return { outline, chapter: pickBestChapterForOutline(rows.filter((_row, index) => belongs[index])) }
}
