import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ComicMessageErrorV1 } from '../../i18n/comic-diagnostics'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { ComicPage, WorkspaceScope } from '../types'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'

export function comicMediaRemovalTransactionTablesV1() {
  return scopeTransactionTables(db.adaptationProjects, db.comicPages, db.comicPanels,
    db.comicVisualSubjects, db.comicMediaAssets, db.mediaBlobObjects)
}

export async function readComicRemovalPagesV1(scopeInput: WorkspaceScope, adaptationProjectId: number, transaction?: Transaction) {
  const scope = { ...scopeInput }
  const table = transaction?.table<ComicPage, number>(db.comicPages.name) ?? db.comicPages
  const pages = await table.where('adaptationProjectId').equals(adaptationProjectId).toArray()
  for (const page of pages) {
    if (!await assertRecordInScope(scope, 'comicPages', page, { owner: 'work' })) throw new ComicMessageErrorV1('msg_1a58d8ceb6')
  }
  return new Map(pages.map(page => [page.id!, page]))
}

interface ComicMediaRemovalInputV1 {
  scope: WorkspaceScope
  adaptationProjectId: number
  assetKeys: string[]
  clearReferences: boolean
}

export async function inspectComicMediaRemovalV1(input: Omit<ComicMediaRemovalInputV1, 'clearReferences'>, transaction: Transaction) {
  const scope = { ...input.scope }
  const adaptationProjectId = input.adaptationProjectId
  const keys = new Set(input.assetKeys)
  if (!keys.size) return { assets: [], originals: [], panels: [], subjects: [], references: [], locked: false }
  const table = <T>(store: Table<T, number>) => transaction.table<T, number>(store.name)
  const assets = await table(db.comicMediaAssets).where('workId').equals(scope.workId).filter(row => keys.has(row.stableKey)).toArray()
  if (assets.length !== keys.size) throw new ComicMessageErrorV1('msg_e4de0b599b')
  const originals: { assetKey: string; blobObjectId: number; contentHash: string; mimeType: string }[] = []
  for (const asset of assets) {
    const blob = await table(db.mediaBlobObjects).get(asset.blobObjectId)
    if (asset.adaptationProjectId !== adaptationProjectId
      || !await assertRecordInScope(scope, 'comicMediaAssets', asset, { owner: 'work' })
      || !blob || !await assertRecordInScope(scope, 'mediaBlobObjects', blob, { owner: 'work' })) {
      throw new ComicMessageErrorV1('msg_95f76bba73')
    }
    originals.push({ assetKey: asset.stableKey, blobObjectId: asset.blobObjectId, contentHash: blob.contentHash, mimeType: blob.mimeType })
  }
  const pages = await readComicRemovalPagesV1(scope, adaptationProjectId, transaction)
  const [panels, subjects, references] = await Promise.all([
    table(db.comicPanels).where('workId').equals(scope.workId).filter(row => pages.has(row.pageId) && keys.has(row.selectedMediaAssetKey ?? '')).toArray(),
    table(db.comicVisualSubjects).where('workId').equals(scope.workId).filter(row => row.adaptationProjectId === adaptationProjectId && keys.has(row.selectedMediaAssetKey ?? '')).toArray(),
    table(db.comicMediaAssets).where('workId').equals(scope.workId).filter(row => row.adaptationProjectId === adaptationProjectId && !keys.has(row.stableKey) && row.referenceAssetKeys.some(key => keys.has(key))).toArray(),
  ])
  for (const [table, rows] of [
    ['comicPanels', panels], ['comicVisualSubjects', subjects], ['comicMediaAssets', references],
  ] as const) {
    for (const row of rows) {
      if (!await assertRecordInScope(scope, table, row, { owner: 'work' })) throw new ComicMessageErrorV1('msg_07acb0297c')
    }
  }
  const locked = panels.some(row => row.status === 'locked' || pages.get(row.pageId)?.status === 'locked') || subjects.some(row => row.status === 'locked')
  return { assets, originals, panels, subjects, references, locked }
}

/** Draft references are cleared atomically; registered Blob GC runs after commit. */
export async function removeComicMediaRowsInTransactionV1(input: ComicMediaRemovalInputV1, transaction = Dexie.currentTransaction): Promise<number[]> {
  if (transaction?.db !== db || transaction.mode !== 'readwrite') {
    throw new SfProjectCopyError("/source_3f7fdbe1a995eb96f31032dc", '[media] 图片引用清理必须在同一写事务中执行')
  }
  const keys = new Set(input.assetKeys)
  const { assets, panels, subjects, references, locked } = await inspectComicMediaRemovalV1(input, transaction)
  if ((panels.length || subjects.length || references.length) && input.clearReferences !== true) {
    throw new SfProjectCopyError("/source_4a75c630d514e77683f1f811", '[media] asset 仍被选择或作为参考图使用，请显式清理引用')
  }
  if (locked) throw new SfProjectCopyError("/source_fa93f2eb5c9a9f6b7ed1955e", '[media] asset 被锁定格或视觉条目引用，请先解锁')
  const now = Date.now()
  const table = <T>(store: Table<T, number>) => transaction.table<T, number>(store.name)
  await table(db.comicPanels).bulkPut(panels.map(panel => {
    const revision = panel.revision + 1
    return { ...panel, selectedMediaAssetKey: null,
      narrativeReviewRevision: panel.narrativeReviewRevision === panel.revision ? revision : panel.narrativeReviewRevision,
      visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, revision, updatedAt: now }
  }))
  await table(db.comicVisualSubjects).bulkPut(subjects.map(subject => ({ ...subject, selectedMediaAssetKey: null, revision: subject.revision + 1, updatedAt: now })))
  const media = table(db.comicMediaAssets)
  await media.bulkPut(references.map(row => ({ ...row, referenceAssetKeys: row.referenceAssetKeys.filter(key => !keys.has(key)), updatedAt: now })))
  await media.bulkDelete(assets.map(row => row.id!))
  return [...new Set(assets.map(row => row.blobObjectId))]
}
