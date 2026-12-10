import { nanoid } from 'nanoid'
import Dexie, { type Table, type Transaction } from 'dexie'
import { canonicalStringify } from '../agent/run/hash'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { db } from '../db/schema'
import { finalizePendingMediaBlobDeletionV1, markUnreferencedMediaBlobForDeletionV1 } from '../media/blob-store'
import type {
  AdaptationProject,
  AdaptationSourceUnit,
  Character,
  ComicMediaAsset,
  ComicPage,
  ComicPageAuthorPatchV1,
  ComicPanel,
  ComicPanelAuthorPatchV1,
  ComicVisualSubject,
  ComicVisualSubjectDesignV1,
  Location,
  Work,
  WorkspaceScope,
  WorkCharacterBinding,
} from '../types'
import { assertRecordInScope, readOwnedRowsInTransactionV1, resolveScope, scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import { effectiveWorkKind } from '../workspace/work-kind'
import { comicMediaRemovalTransactionTablesV1, readComicRemovalPagesV1, removeComicMediaRowsInTransactionV1 } from './media-lifecycle'
import {
  assertComicPageV1,
  assertComicPanelV1,
  assertComicVisualSubjectV1,
  assertPagePanelLayoutV1,
} from './contracts'

export interface ComicPanelDraftV1 extends Pick<ComicPanel, 'frame' | 'shot' | 'action' | 'visualPrompt' | 'negativePrompt' | 'continuityRefs' | 'lettering' | 'sourceUnitIds'> {
  stableKey?: string
}

export interface ComicPageDraftV1 {
  stableKey?: string
  chapterNumber: number
  summary: string
  allowPanelOverlap?: boolean
  panels: ComicPanelDraftV1[]
}

export interface ComicEditorCommitV1 {
  commitTables?: Table[]
  assertBeforeChange?: (transaction: Transaction) => Promise<void>
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}

function commitComicEditorChange<T>(tables: Table[], commit: ComicEditorCommitV1 | undefined, edit: (transaction: Transaction) => Promise<T>) {
  if (!commit) return db.transaction('rw', tables, edit)
  return db.transaction('rw', scopeTransactionTables(...tables, ...commit.commitTables ?? []), async transaction => {
    await commit.assertBeforeChange?.(transaction)
    const result = await edit(transaction)
    await commit.assertCommitAuthority?.(transaction)
    return result
  })
}

async function requireComic(scopeInput: WorkspaceScope, requireEditable = false, transaction?: Transaction): Promise<{ scope: WorkspaceScope; adaptation: AdaptationProject & { id: number } }> {
  const scope = await resolveScope({ scope: scopeInput }, transaction)
  const works = transaction?.table<Work, number>(db.works.name) ?? db.works
  const adaptations = transaction?.table<AdaptationProject, number>(db.adaptationProjects.name) ?? db.adaptationProjects
  const [work, adaptation] = await Promise.all([
    works.get(scope.workId),
    adaptations.where('workId').equals(scope.workId).first(),
  ])
  if (!work || effectiveWorkKind(work) !== 'comic' || !adaptation?.id || adaptation.medium !== 'comic') throw new Error('[comic] 当前 Work 不是有效漫画改编')
  if (adaptation.projectId !== scope.projectId || adaptation.worldId !== scope.worldId) throw new Error('[comic] 改编根越过当前 scope')
  if (requireEditable && adaptation.status === 'complete') throw new Error('[comic] 漫画已正式完稿；请先重新打开审校')
  return { scope, adaptation: adaptation as AdaptationProject & { id: number } }
}

async function dependencies(adaptation: AdaptationProject & { id: number }, manifestVersion = adaptation.activeSourceManifestVersion) {
  const [units, bindings, subjects, geographies] = await Promise.all([
    db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals([adaptation.id, manifestVersion]).toArray(),
    db.workCharacterBindings.where('workId').equals(adaptation.workId).toArray(),
    db.comicVisualSubjects.where('adaptationProjectId').equals(adaptation.id).toArray(),
    db.geographies.where('projectId').equals(adaptation.projectId).toArray(),
  ])
  const locations = geographies.flatMap(row => {
    try {
      const parsed = JSON.parse(row.locations) as unknown
      return Array.isArray(parsed) ? parsed.filter((item): item is Location => !!item && typeof item === 'object' && typeof (item as Location).id === 'string') : []
    } catch { return [] }
  })
  return {
    sourceUnitIds: new Set(units.flatMap(unit => unit.id == null ? [] : [unit.id])),
    bindings,
    subjectKeys: new Set(subjects.map(subject => subject.stableKey)),
    locationRefKeys: new Set(locations.map(location => location.id)),
  }
}

export function comicPanelFramesV1(count: number): ComicPanel['frame'][] {
  if (!Number.isInteger(count) || count < 1 || count > 9) throw new Error('[comic] 每页格数必须为 1～9')
  if (count === 1) return [{ x: 0, y: 0, width: 1, height: 1 }]
  if (count === 2) return [{ x: 0, y: 0, width: 1, height: 0.49 }, { x: 0, y: 0.51, width: 1, height: 0.49 }]
  const columns = count <= 4 ? 2 : 3
  const rows = Math.ceil(count / columns)
  const gutter = 0.02
  const width = (1 - gutter * (columns - 1)) / columns
  const height = (1 - gutter * (rows - 1)) / rows
  return Array.from({ length: count }, (_, index) => ({
    x: (index % columns) * (width + gutter),
    y: Math.floor(index / columns) * (height + gutter),
    width,
    height,
  }))
}

export function createManualComicPageV1(scope: WorkspaceScope, input: { chapterNumber: number; summary: string; sourceUnitId: number; panelCount: number },
  commit?: ComicEditorCommitV1) {
  return createComicPage(scope, { chapterNumber: input.chapterNumber, summary: input.summary,
    panels: comicPanelFramesV1(input.panelCount).map((frame, index) => ({ frame,
      shot: { size: index === 0 ? 'wide' : 'medium', angle: 'eye-level', movement: 'static', composition: '' },
      action: `格 ${index + 1} 的可见动作。`, visualPrompt: '', negativePrompt: 'text, letters, speech bubbles, watermark',
      continuityRefs: [], lettering: [], sourceUnitIds: [input.sourceUnitId] })) }, commit)
}

export async function listComicPages(scopeInput: WorkspaceScope): Promise<Array<{ page: ComicPage; panels: ComicPanel[] }>> {
  const { scope, adaptation } = await requireComic(scopeInput)
  const pages = (await db.comicPages.where('adaptationProjectId').equals(adaptation.id).sortBy('order')).filter(page => page.projectId === scope.projectId && page.workId === scope.workId)
  const pageIds = pages.flatMap(page => page.id == null ? [] : [page.id])
  const panels = pageIds.length ? await db.comicPanels.where('pageId').anyOf(pageIds).toArray() : []
  return pages.map(page => ({ page, panels: panels.filter(panel => panel.pageId === page.id).sort((left, right) => left.order - right.order) }))
}

export async function createComicPage(scopeInput: WorkspaceScope, draft: ComicPageDraftV1, commit?: ComicEditorCommitV1): Promise<{ page: ComicPage; panels: ComicPanel[] }> {
  const { scope, adaptation } = await requireComic(scopeInput, true)
  if (!['producing', 'review'].includes(adaptation.status)) throw new Error('[comic] 请先确认 Brief、Plan、视觉圣经并进入生产')
  if ((await inspectAdaptationFreshness(adaptation.id)).status !== 'unchanged') throw new Error('[comic] 来源已变化或缺失；旧页面仍可编辑，但不能创建新页面')
  if (!draft.panels.length || draft.panels.length > 9) throw new Error('[comic] 每页必须包含 1～9 格')
  const deps = await dependencies(adaptation)
  const now = Date.now()
  return commitComicEditorChange(scopeTransactionTables(db.comicPages, db.comicPanels, db.adaptationProjects, db.adaptationSourceUnits, db.comicVisualSubjects, db.workCharacterBindings), commit, async () => {
    const current = await db.adaptationProjects.get(adaptation.id)
    if (!current || current.revision !== adaptation.revision || current.activeSourceManifestHash !== adaptation.activeSourceManifestHash) throw new Error('[comic] 改编根已变化，请刷新')
    const existing = await db.comicPages.where('adaptationProjectId').equals(adaptation.id).toArray()
    const page: ComicPage = stampNewRecord(scope, 'comicPages', {
      projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id,
      stableKey: draft.stableKey ?? `page_${nanoid(16)}`,
      chapterNumber: draft.chapterNumber, order: existing.length,
      allowPanelOverlap: draft.allowPanelOverlap === true, summary: draft.summary.trim(),
      status: 'storyboarded', revision: 1, createdAt: now, updatedAt: now,
    }, { owner: 'work' })
    assertComicPageV1(page, current)
    if (existing.some(row => row.stableKey === page.stableKey)) throw new Error('[comic] 页面 stableKey 重复')
    const pageId = await db.comicPages.add(page) as number
    const savedPage = { ...page, id: pageId }
    const panels = draft.panels.map((item, order): ComicPanel => stampNewRecord(scope, 'comicPanels', {
      projectId: scope.projectId, workId: scope.workId, pageId,
      stableKey: item.stableKey ?? `${page.stableKey}_panel_${order + 1}`,
      order, frame: structuredClone(item.frame), sourceUnitIds: [...item.sourceUnitIds],
      sourceReviewManifestVersion: current.activeSourceManifestVersion,
      shot: structuredClone(item.shot), action: item.action.trim(), visualPrompt: item.visualPrompt.trim(), negativePrompt: item.negativePrompt.trim(),
      continuityRefs: structuredClone(item.continuityRefs), lettering: structuredClone(item.lettering),
      selectedMediaAssetKey: null,
      imageTransform: { fit: 'cover', scale: 1, offsetX: 0, offsetY: 0, rotation: 0 },
      status: 'draft', revision: 1, createdAt: now, updatedAt: now,
    }, { owner: 'work' }))
    if (new Set(panels.map(panel => panel.stableKey)).size !== panels.length) throw new Error('[comic] 格 stableKey 重复')
    panels.forEach(panel => assertComicPanelV1({ panel, page: savedPage, adaptation: current, sourceUnitIds: deps.sourceUnitIds, subjectKeys: deps.subjectKeys }))
    assertPagePanelLayoutV1(savedPage, panels)
    const panelIds = await db.comicPanels.bulkAdd(panels, { allKeys: true }) as number[]
    return { page: savedPage, panels: panels.map((panel, index) => ({ ...panel, id: panelIds[index] })) }
  })
}

export async function updateComicPage(input: {
  scope: WorkspaceScope
  pageId: number
  expectedRevision: number
  patch: ComicPageAuthorPatchV1
}, commit?: ComicEditorCommitV1): Promise<ComicPage> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  return commitComicEditorChange([db.comicPages, db.comicPanels], commit, async () => {
    const page = await db.comicPages.get(input.pageId)
    if (!page || !await assertRecordInScope(scope, 'comicPages', page, { owner: 'work' }) || page.adaptationProjectId !== adaptation.id) throw new Error('[comic] 页面不存在或越界')
    if (page.revision !== input.expectedRevision) throw new Error('[comic] 页面已变化，请刷新')
    if (page.status === 'locked' && input.patch.status !== 'reviewed') throw new Error('[comic] 锁定页面必须先解锁')
    const next = { ...page, ...input.patch, summary: input.patch.summary?.trim() ?? page.summary, revision: page.revision + 1, updatedAt: Date.now() }
    assertComicPageV1(next, adaptation)
    assertPagePanelLayoutV1(next, await db.comicPanels.where('pageId').equals(page.id!).toArray())
    await db.comicPages.put(next)
    return next
  })
}

export async function updateComicPanel(input: {
  scope: WorkspaceScope
  panelId: number
  expectedRevision: number
  patch: ComicPanelAuthorPatchV1 & Partial<Pick<ComicPanel, 'selectedMediaAssetKey'>>
}, commit?: ComicEditorCommitV1): Promise<ComicPanel> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  const deps = await dependencies(adaptation)
  return commitComicEditorChange(scopeTransactionTables(db.comicPages, db.comicPanels, db.comicMediaAssets, db.adaptationSourceUnits, db.comicVisualSubjects, db.workCharacterBindings), commit, async () => {
    const panel = await db.comicPanels.get(input.panelId)
    const page = panel ? await db.comicPages.get(panel.pageId) : null
    if (!panel || !page || !await assertRecordInScope(scope, 'comicPanels', panel, { owner: 'work' }) || page.adaptationProjectId !== adaptation.id) throw new Error('[comic] 格不存在或越界')
    if (panel.revision !== input.expectedRevision) throw new Error('[comic] 格已变化，请刷新')
    if (panel.status === 'locked' && input.patch.status !== 'reviewed') throw new Error('[comic] 锁定格必须先解锁')
    const next: ComicPanel = { ...panel, ...structuredClone(input.patch), action: input.patch.action?.trim() ?? panel.action, visualPrompt: input.patch.visualPrompt?.trim() ?? panel.visualPrompt, negativePrompt: input.patch.negativePrompt?.trim() ?? panel.negativePrompt, narrativeReviewRevision: null, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, revision: panel.revision + 1, updatedAt: Date.now() }
    if (next.selectedMediaAssetKey) {
      const asset = await db.comicMediaAssets.where('[workId+stableKey]').equals([scope.workId, next.selectedMediaAssetKey]).first()
      if (!asset || asset.disposition !== 'available' || asset.role !== 'panel-render' || asset.panelId !== panel.id) throw new Error('[comic] 所选成图不存在或不属于当前格')
    }
    assertComicPanelV1({ panel: next, page, adaptation, sourceUnitIds: deps.sourceUnitIds, subjectKeys: deps.subjectKeys })
    const siblings = (await db.comicPanels.where('pageId').equals(page.id!).toArray()).map(row => row.id === panel.id ? next : row)
    assertPagePanelLayoutV1(page, siblings)
    await db.comicPanels.put(next)
    return next
  })
}

export async function reorderComicPages(input: { scope: WorkspaceScope; orderedPageIds: number[] }, commit?: ComicEditorCommitV1): Promise<ComicPage[]> {
  const { adaptation } = await requireComic(input.scope, true)
  if (new Set(input.orderedPageIds).size !== input.orderedPageIds.length) throw new Error('[comic] 页面排序包含重复 ID')
  return commitComicEditorChange([db.comicPages], commit, async () => {
    const pages = await db.comicPages.where('adaptationProjectId').equals(adaptation.id).toArray()
    if (pages.length !== input.orderedPageIds.length || pages.some(page => !input.orderedPageIds.includes(page.id!))) throw new Error('[comic] 页面排序必须覆盖全部页面')
    const byId = new Map(pages.map(page => [page.id!, page])); const now = Date.now()
    const next = input.orderedPageIds.map((id, order) => ({ ...byId.get(id)!, order, revision: byId.get(id)!.revision + 1, updatedAt: now }))
    await db.comicPages.bulkPut(pages.map((page, index) => ({ ...page, order: -(index + 1) })))
    await db.comicPages.bulkPut(next); return next
  })
}

export async function reorderComicPanels(input: { scope: WorkspaceScope; pageId: number; orderedPanelIds: number[] }, commit?: ComicEditorCommitV1): Promise<ComicPanel[]> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  if (new Set(input.orderedPanelIds).size !== input.orderedPanelIds.length) throw new Error('[comic] 格排序包含重复 ID')
  return commitComicEditorChange([db.comicPages, db.comicPanels], commit, async () => {
    const page = await db.comicPages.get(input.pageId)
    if (!page || page.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || page.status === 'locked') throw new Error('[comic] 页面不存在、越界或已锁定')
    const panels = await db.comicPanels.where('pageId').equals(page.id!).toArray()
    if (panels.length !== input.orderedPanelIds.length || panels.some(panel => !input.orderedPanelIds.includes(panel.id!)) || panels.some(panel => panel.status === 'locked')) throw new Error('[comic] 格排序必须覆盖全部未锁定格')
    const byId = new Map(panels.map(panel => [panel.id!, panel])); const now = Date.now()
    const next = input.orderedPanelIds.map((id, order) => ({ ...byId.get(id)!, order, revision: byId.get(id)!.revision + 1, updatedAt: now }))
    assertPagePanelLayoutV1(page, next)
    await db.comicPanels.bulkPut(panels.map((panel, index) => ({ ...panel, order: -(index + 1) })))
    await db.comicPanels.bulkPut(next); return next
  })
}

export async function applyComicPageTemplateV1(input: { scope: WorkspaceScope; pageId: number; expectedPageRevision: number }, commit?: ComicEditorCommitV1): Promise<ComicPanel[]> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  return commitComicEditorChange([db.comicPages, db.comicPanels], commit, async () => {
    const page = await db.comicPages.get(input.pageId)
    if (!page || page.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || page.revision !== input.expectedPageRevision || page.status === 'locked') throw new Error('[comic] 页面不存在、越界、已变化或已锁定')
    const panels = await db.comicPanels.where('pageId').equals(page.id!).sortBy('order')
    if (!panels.length || panels.some(panel => panel.status === 'locked')) throw new Error('[comic] 页面没有可套用模板的未锁定格')
    const frames = comicPanelFramesV1(panels.length); const now = Date.now()
    const next = panels.map((panel, index) => ({ ...panel, frame: frames[index], revision: panel.revision + 1, updatedAt: now }))
    assertPagePanelLayoutV1(page, next)
    await db.comicPanels.bulkPut(next); return next
  })
}

export async function splitComicPanelV1(input: { scope: WorkspaceScope; panelId: number; expectedRevision: number; direction: 'horizontal' | 'vertical' }, commit?: ComicEditorCommitV1): Promise<ComicPanel[]> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  const deps = await dependencies(adaptation)
  return commitComicEditorChange([db.comicPages, db.comicPanels], commit, async () => {
    const panel = await db.comicPanels.get(input.panelId); const page = panel ? await db.comicPages.get(panel.pageId) : null
    if (!panel || !page || panel.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || panel.revision !== input.expectedRevision || panel.status === 'locked' || page.status === 'locked') throw new Error('[comic] 格不存在、越界、已变化或已锁定')
    const siblings = await db.comicPanels.where('pageId').equals(page.id!).sortBy('order')
    if (siblings.length >= 9) throw new Error('[comic] 每页最多 9 格')
    const gap = .01
    const firstFrame = { ...panel.frame }; const secondFrame = { ...panel.frame }
    if (input.direction === 'vertical') {
      if (panel.frame.width < .1) throw new Error('[comic] 格太窄，不能再纵向拆分')
      firstFrame.width = panel.frame.width / 2 - gap / 2; secondFrame.width = firstFrame.width; secondFrame.x = panel.frame.x + firstFrame.width + gap
    } else {
      if (panel.frame.height < .1) throw new Error('[comic] 格太矮，不能再横向拆分')
      firstFrame.height = panel.frame.height / 2 - gap / 2; secondFrame.height = firstFrame.height; secondFrame.y = panel.frame.y + firstFrame.height + gap
    }
    const now = Date.now()
    const first = { ...panel, frame: firstFrame, revision: panel.revision + 1, updatedAt: now }
    const second: ComicPanel = stampNewRecord(scope, 'comicPanels', {
      ...panel, id: undefined, stableKey: `${panel.stableKey}_split_${nanoid(6)}`, order: panel.order + 1, frame: secondFrame,
      action: `${panel.action}（拆分后的延续）`, lettering: [], selectedMediaAssetKey: null,
      status: 'draft', revision: 1, createdAt: now, updatedAt: now,
    }, { owner: 'work' })
    const next = siblings.flatMap(row => row.id === panel.id ? [first, second] : row.order > panel.order ? [{ ...row, order: row.order + 1, revision: row.revision + 1, updatedAt: now }] : [row])
    next.forEach(row => assertComicPanelV1({ panel: row, page, adaptation, sourceUnitIds: deps.sourceUnitIds, subjectKeys: deps.subjectKeys }))
    assertPagePanelLayoutV1(page, next)
    await db.comicPanels.bulkPut(siblings.map((row, index) => ({ ...row, order: -(index + 1) })))
    await db.comicPanels.put(first); const id = await db.comicPanels.add(second) as number
    await db.comicPanels.bulkPut(next.filter(row => row.id && row.id !== first.id))
    return next.map(row => row === second ? { ...second, id } : row)
  })
}

export async function mergeComicPanelsV1(input: { scope: WorkspaceScope; firstPanelId: number; secondPanelId: number; expectedFirstRevision: number; expectedSecondRevision: number }, commit?: ComicEditorCommitV1): Promise<ComicPanel> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  const deps = await dependencies(adaptation)
  return commitComicEditorChange([db.comicPages, db.comicPanels, db.comicMediaAssets], commit, async () => {
    const [first, second] = await Promise.all([db.comicPanels.get(input.firstPanelId), db.comicPanels.get(input.secondPanelId)])
    const page = first ? await db.comicPages.get(first.pageId) : null
    if (!first || !second || !page || first.pageId !== second.pageId || first.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || first.revision !== input.expectedFirstRevision || second.revision !== input.expectedSecondRevision || first.status === 'locked' || second.status === 'locked' || page.status === 'locked') throw new Error('[comic] 待合并格不存在、越界、已变化或已锁定')
    if (await db.comicMediaAssets.where('panelId').equals(second.id!).count()) throw new Error('[comic] 第二格已有图片候选，请先清理再合格')
    const x = Math.min(first.frame.x, second.frame.x); const y = Math.min(first.frame.y, second.frame.y)
    const frame = { x, y, width: Math.max(first.frame.x + first.frame.width, second.frame.x + second.frame.width) - x, height: Math.max(first.frame.y + first.frame.height, second.frame.y + second.frame.height) - y }
    const now = Date.now(); const letteringIds = new Set(first.lettering.map(item => item.id))
    const merged: ComicPanel = { ...first, frame, sourceUnitIds: [...new Set([...first.sourceUnitIds, ...second.sourceUnitIds])], action: `${first.action}\n${second.action}`.trim(), visualPrompt: `${first.visualPrompt}\n${second.visualPrompt}`.trim(), negativePrompt: `${first.negativePrompt}\n${second.negativePrompt}`.trim(), continuityRefs: [...new Map([...first.continuityRefs, ...second.continuityRefs].map(ref => [ref.subjectKey, ref])).values()], lettering: [...first.lettering, ...second.lettering.map(item => ({ ...item, id: letteringIds.has(item.id) ? `${item.id}_${nanoid(5)}` : item.id }))], revision: first.revision + 1, updatedAt: now }
    const siblings = (await db.comicPanels.where('pageId').equals(page.id!).sortBy('order')).filter(row => row.id !== second.id).map((row, order) => {
      const base = row.id === first.id ? merged : row
      return order === base.order ? base : { ...base, order, revision: base.revision + 1, updatedAt: now }
    })
    const saved = siblings.find(row => row.id === first.id)!
    siblings.forEach(row => assertComicPanelV1({ panel: row, page, adaptation, sourceUnitIds: deps.sourceUnitIds, subjectKeys: deps.subjectKeys }))
    assertPagePanelLayoutV1(page, siblings)
    await db.comicPanels.delete(second.id!)
    await db.comicPanels.bulkPut(siblings.map((row, index) => ({ ...row, order: -(index + 1) })))
    await db.comicPanels.bulkPut(siblings)
    return saved
  })
}

export async function moveComicPanelV1(input: { scope: WorkspaceScope; panelId: number; targetPageId: number; targetOrder: number; targetFrame: ComicPanel['frame']; expectedRevision: number }, commit?: ComicEditorCommitV1): Promise<ComicPanel> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  const deps = await dependencies(adaptation)
  return commitComicEditorChange([db.comicPages, db.comicPanels], commit, async () => {
    const panel = await db.comicPanels.get(input.panelId)
    const [sourcePage, targetPage] = await Promise.all([panel ? db.comicPages.get(panel.pageId) : null, db.comicPages.get(input.targetPageId)])
    if (!panel || !sourcePage || !targetPage || panel.workId !== scope.workId || sourcePage.adaptationProjectId !== adaptation.id || targetPage.adaptationProjectId !== adaptation.id || panel.revision !== input.expectedRevision || panel.status === 'locked' || sourcePage.status === 'locked' || targetPage.status === 'locked') throw new Error('[comic] 跨页移动目标不存在、越界、已变化或已锁定')
    if (sourcePage.id === targetPage.id) throw new Error('[comic] 同页移动请使用格排序或直接编辑 frame')
    const [sourceRows, targetRows] = await Promise.all([db.comicPanels.where('pageId').equals(sourcePage.id!).sortBy('order'), db.comicPanels.where('pageId').equals(targetPage.id!).sortBy('order')])
    if (sourceRows.length <= 1) throw new Error('[comic] 不能把源页最后一格移走')
    if (targetRows.length >= 9 || input.targetOrder < 0 || input.targetOrder > targetRows.length) throw new Error('[comic] 目标页格数或插入位置非法')
    const now = Date.now()
    const nextSource = sourceRows.filter(row => row.id !== panel.id).map((row, order) => order === row.order ? row : { ...row, order, revision: row.revision + 1, updatedAt: now })
    const moved: ComicPanel = { ...panel, pageId: targetPage.id!, order: input.targetOrder, frame: structuredClone(input.targetFrame), revision: panel.revision + 1, updatedAt: now }
    const nextTarget = [...targetRows]; nextTarget.splice(input.targetOrder, 0, moved)
    let normalizedTarget = nextTarget.map((row, order) => order === row.order && row.id !== panel.id ? row : { ...row, order, revision: row.id === panel.id ? row.revision : row.revision + 1, updatedAt: now })
    normalizedTarget.forEach(row => assertComicPanelV1({ panel: row, page: targetPage, adaptation, sourceUnitIds: deps.sourceUnitIds, subjectKeys: deps.subjectKeys }))
    assertPagePanelLayoutV1(sourcePage, nextSource)
    try { assertPagePanelLayoutV1(targetPage, normalizedTarget) } catch {
      const frames = comicPanelFramesV1(normalizedTarget.length)
      normalizedTarget = normalizedTarget.map((row, order) => ({ ...row, frame: frames[order], revision: row.id === panel.id ? row.revision : row.revision + 1, updatedAt: now }))
      normalizedTarget.forEach(row => assertComicPanelV1({ panel: row, page: targetPage, adaptation, sourceUnitIds: deps.sourceUnitIds, subjectKeys: deps.subjectKeys }))
      assertPagePanelLayoutV1(targetPage, normalizedTarget)
    }
    await db.comicPanels.bulkPut([...sourceRows.map((row, index) => ({ ...row, order: -(index + 1) })), ...targetRows.map((row, index) => ({ ...row, order: -(index + 1) }))])
    await db.comicPanels.bulkPut([...nextSource, ...normalizedTarget])
    return normalizedTarget.find(row => row.id === panel.id)!
  })
}

export async function listComicVisualSubjects(scopeInput: WorkspaceScope): Promise<ComicVisualSubject[]> {
  const { scope, adaptation } = await requireComic(scopeInput)
  return (await db.comicVisualSubjects.where('adaptationProjectId').equals(adaptation.id).toArray()).filter(row => row.workId === scope.workId && row.projectId === scope.projectId)
}

/** Display labels do not change the subject's visual evidence. */
export function comicVisualSubjectReviewSignatureV1(subject: ComicVisualSubject): string {
  return canonicalStringify({ stableKey: subject.stableKey, kind: subject.kind,
    characterId: subject.characterId, locationRefKey: subject.locationRefKey, design: subject.design,
    sourceUnitIds: subject.sourceUnitIds, sourceReviewManifestVersion: subject.sourceReviewManifestVersion,
    selectedMediaAssetKey: subject.selectedMediaAssetKey, reviewed: subject.status !== 'draft' })
}

/** Called by both author editing and professional adoption in their root-CAS transaction. */
export async function invalidateComicVisualReviewsInTransactionV1(input: {
  scope: WorkspaceScope; adaptationProjectId: number; changedSubjectKeys: ReadonlySet<string>; allPanels?: boolean
}, transaction = Dexie.currentTransaction): Promise<void> {
  if (transaction?.db !== db || transaction.mode !== 'readwrite') throw new Error('[comic] 视觉审查失效必须在同一写事务内执行')
  if (!input.allPanels && !input.changedSubjectKeys.size) return
  const pages = await readComicRemovalPagesV1(input.scope, input.adaptationProjectId, transaction)
  const table = transaction.table<ComicPanel, number>(db.comicPanels.name)
  const panels = pages.size ? await table.where('pageId').anyOf([...pages.keys()]).filter(panel => input.allPanels === true
    || [...panel.continuityRefs, ...(panel.subjectStates ?? [])].some(ref => input.changedSubjectKeys.has(ref.subjectKey))).toArray() : []
  for (const panel of panels) {
    if (!await assertRecordInScope(input.scope, 'comicPanels', panel, { owner: 'work' })) throw new Error('[comic] 视觉审查引用越过当前作品作用域')
    if (panel.status === 'locked' || pages.get(panel.pageId)?.status === 'locked') throw new Error('[comic] 视觉条目被锁定页格引用，请先解锁')
  }
  const updatedAt = Date.now()
  await table.bulkPut(panels.map(panel => ({ ...panel,
    visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, updatedAt })))
}

export async function saveComicVisualSubject(input: {
  scope: WorkspaceScope
  subjectId?: number
  expectedRevision?: number
  draft: Pick<ComicVisualSubject, 'stableKey' | 'kind' | 'characterId' | 'locationRefKey' | 'label' | 'sourceUnitIds'> & { design: ComicVisualSubjectDesignV1; status?: ComicVisualSubject['status'] }
}, commit?: ComicEditorCommitV1): Promise<ComicVisualSubject> {
  input = structuredClone(input)
  const { scope, adaptation } = await requireComic(input.scope, true)
  if ((await inspectAdaptationFreshness(adaptation.id)).status !== 'unchanged' && input.subjectId == null) throw new Error('[comic] 来源 stale 时不能新增视觉条目')
  const save = async (transaction: Transaction) => {
    const adaptations = transaction.table<AdaptationProject, number>(db.adaptationProjects.name)
    const subjects = transaction.table<ComicVisualSubject, number>(db.comicVisualSubjects.name)
    const media = transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name)
    const currentRoot = await adaptations.get(adaptation.id)
    if (!currentRoot || currentRoot.revision !== adaptation.revision || currentRoot.status === 'complete'
      || currentRoot.activeSourceManifestVersion !== adaptation.activeSourceManifestVersion
      || currentRoot.activeSourceManifestHash !== adaptation.activeSourceManifestHash) throw new Error('[comic] 改编根或来源已变化，请刷新')
    const previous = input.subjectId == null ? null : await subjects.get(input.subjectId)
    if (input.subjectId != null && (!previous || previous.adaptationProjectId !== adaptation.id
      || !await assertRecordInScope(scope, 'comicVisualSubjects', previous, { owner: 'work' }))) throw new Error('[comic] 视觉条目不存在或越界')
    if (previous && previous.revision !== input.expectedRevision) throw new Error('[comic] 视觉条目已变化，请刷新')
    if (previous && previous.stableKey !== input.draft.stableKey) throw new Error('[comic] 已有视觉主体的稳定 key 不可修改；显示名称可编辑')
    const now = Date.now()
    const subject: ComicVisualSubject = stampNewRecord(scope, 'comicVisualSubjects', {
      ...(previous ?? {}), projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id,
      stableKey: input.draft.stableKey, kind: input.draft.kind, characterId: input.draft.characterId, locationRefKey: input.draft.locationRefKey,
      label: input.draft.label.trim(), design: structuredClone(input.draft.design), sourceUnitIds: [...input.draft.sourceUnitIds],
      sourceReviewManifestVersion: adaptation.activeSourceManifestVersion, selectedMediaAssetKey: previous?.selectedMediaAssetKey ?? null,
      status: input.draft.status ?? previous?.status ?? 'draft', revision: (previous?.revision ?? 0) + 1,
      createdAt: previous?.createdAt ?? now, updatedAt: now,
    }, { owner: 'work' })
    const visualChanged = !previous || comicVisualSubjectReviewSignatureV1(previous) !== comicVisualSubjectReviewSignatureV1(subject)
    if (previous?.status === 'locked' && (subject.status !== 'reviewed' || visualChanged || subject.label !== previous.label)) throw new Error('[comic] 锁定视觉条目必须先单独解锁，再编辑设定')
    const [characters, workBindings, units] = await Promise.all([
      readOwnedRowsInTransactionV1<Character>(transaction, scope, 'characters', { owner: 'world' }),
      readOwnedRowsInTransactionV1<WorkCharacterBinding>(transaction, scope, 'workCharacterBindings', { owner: 'work' }),
      transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name).where('[adaptationProjectId+manifestVersion]')
        .equals([adaptation.id, adaptation.activeSourceManifestVersion]).toArray(),
    ])
    const bindings = workBindings.filter(binding => characters.some(character => character.id === binding.characterId))
    const sourceUnitIds = new Set(units.flatMap(unit => unit.id == null ? [] : [unit.id]))
    const locationRefKeys = new Set<string>()
    if (subject.locationRefKey || previous?.locationRefKey) {
      const geographies = await readOwnedRowsInTransactionV1<{ locations: string }>(transaction, scope, 'geographies', { owner: 'world' })
      for (const geography of geographies) {
        let locations: unknown
        try { locations = JSON.parse(geography.locations) }
        catch { throw new Error('[comic] 地点来源无法解析') }
        if (!Array.isArray(locations)) throw new Error('[comic] 地点来源不是有效列表')
        for (const location of locations) if (location && typeof location === 'object' && 'id' in location
          && typeof location.id === 'string') locationRefKeys.add(location.id)
      }
    }
    // Check the persisted references before a draft can clear them or change kind.
    // A reference already cleared by the governed deletion lifecycle stays nullable.
    if (previous?.characterId != null && !bindings.some(binding => binding.characterId === previous.characterId)) throw new Error('[comic] 已有角色绑定已失效或越过目标 Work/World')
    if (previous?.locationRefKey && !locationRefKeys.has(previous.locationRefKey)) throw new Error('[comic] 已有地点绑定已失效或越过目标 World')
    const allowMissingExternalRef = previous != null && previous.kind === subject.kind && (subject.kind === 'character'
      ? previous.characterId == null && subject.characterId == null
      : subject.kind === 'location' && !previous.locationRefKey && !subject.locationRefKey)
    assertComicVisualSubjectV1({ subject, adaptation, sourceUnitIds, bindings,
      locationRefKeys, allowMissingExternalRef })
    if (subject.selectedMediaAssetKey) {
      const asset = await media.where('[workId+stableKey]').equals([scope.workId, subject.selectedMediaAssetKey]).first()
      const role = { character: 'character-sheet', location: 'location-sheet', prop: 'prop-sheet', style: 'style-reference' }[subject.kind]
      if (!asset || asset.adaptationProjectId !== adaptation.id || asset.subjectKey !== subject.stableKey || asset.role !== role
        || asset.disposition !== 'available' || !await assertRecordInScope(scope, 'comicMediaAssets', asset, { owner: 'work' })) throw new Error('[comic] 已选参考图已失效或不属于当前主体类型')
    }
    const duplicate = await subjects.where('[workId+stableKey]').equals([scope.workId, subject.stableKey]).first()
    if (duplicate && duplicate.id !== previous?.id) throw new Error('[comic] 视觉条目 stableKey 重复')
    const id = await subjects.put(subject) as number
    await invalidateComicVisualReviewsInTransactionV1({ scope, adaptationProjectId: adaptation.id,
      changedSubjectKeys: new Set(visualChanged ? [subject.stableKey] : []) }, transaction)
    // Every author save changes the draft generation, including label-only saves,
    // so a review or release begun before this transaction cannot acknowledge it.
    await adaptations.update(adaptation.id, { revision: adaptation.revision + 1, updatedAt: now })
    return { ...subject, id: previous?.id ?? id }
  }
  return commitComicEditorChange(scopeTransactionTables(db.adaptationProjects, db.comicVisualSubjects, db.comicPages, db.comicPanels,
    db.comicMediaAssets, db.workCharacterBindings, db.adaptationSourceUnits, db.characters, db.geographies), commit,
  transaction => Dexie.waitFor(save(transaction)))
}

export async function deleteComicVisualSubject(input: { scope: WorkspaceScope; subjectId: number; clearReferences?: boolean }, commit?: ComicEditorCommitV1): Promise<void> {
  const command = { scope: { ...input.scope }, subjectId: input.subjectId, clearReferences: input.clearReferences === true }
  const { scope, adaptation } = await requireComic(command.scope, true)
  const remove = async (transaction: Transaction) => {
    const current = await requireComic(scope, true, transaction)
    const subjectTable = transaction.table<ComicVisualSubject, number>(db.comicVisualSubjects.name)
    const panelTable = transaction.table<ComicPanel, number>(db.comicPanels.name)
    const mediaTable = transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name)
    if (current.adaptation.id !== adaptation.id) throw new Error('[comic] 改编根已变化，请刷新')
    const subject = await subjectTable.get(command.subjectId)
    if (!subject || subject.adaptationProjectId !== adaptation.id
      || !await assertRecordInScope(scope, 'comicVisualSubjects', subject, { owner: 'work' })) throw new Error('[comic] 视觉条目不存在或越界')
    if (subject.status === 'locked') throw new Error('[comic] 锁定视觉条目必须先解锁')
    const pages = await readComicRemovalPagesV1(scope, adaptation.id, transaction)
    const [panels, assets] = await Promise.all([
      panelTable.where('workId').equals(scope.workId).filter(panel => pages.has(panel.pageId)
        && (panel.continuityRefs.some(ref => ref.subjectKey === subject.stableKey) || (panel.subjectStates ?? []).some(state => state.subjectKey === subject.stableKey))).toArray(),
      mediaTable.where('workId').equals(scope.workId).filter(asset => asset.adaptationProjectId === adaptation.id && asset.subjectKey === subject.stableKey).toArray(),
    ])
    if ((panels.length || assets.length || subject.selectedMediaAssetKey) && !command.clearReferences) throw new Error('[comic] 视觉条目仍被格或媒体引用，请显式清理引用')
    for (const panel of panels) {
      const page = pages.get(panel.pageId)
      if (!await assertRecordInScope(scope, 'comicPanels', panel, { owner: 'work' })
        || !page || page.adaptationProjectId !== adaptation.id
        || !await assertRecordInScope(scope, 'comicPages', page, { owner: 'work' })) throw new Error('[comic] 连续性引用越过当前漫画作用域')
      if (panel.status === 'locked' || page.status === 'locked') throw new Error('[comic] 视觉条目被锁定页格引用，请先解锁')
    }
    const blobs = await removeComicMediaRowsInTransactionV1({ scope, adaptationProjectId: adaptation.id,
      assetKeys: assets.map(asset => asset.stableKey), clearReferences: command.clearReferences }, transaction)
    const now = Date.now()
    // Asset cleanup may also have cleared a selected image on these rows.
    const currentPanels = await panelTable.bulkGet(panels.map(panel => panel.id!))
    await panelTable.bulkPut(currentPanels.map(panel => {
      if (!panel) throw new Error('[comic] 连续性引用已失效')
      return { ...panel, continuityRefs: panel.continuityRefs.filter(ref => ref.subjectKey !== subject.stableKey),
        subjectStates: (panel.subjectStates ?? []).filter(state => state.subjectKey !== subject.stableKey),
        narrativeReviewRevision: null, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null,
        revision: panel.revision + 1, updatedAt: now }
    }))
    await subjectTable.delete(subject.id!)
    return blobs
  }
  const blobObjectIds = await commitComicEditorChange(comicMediaRemovalTransactionTablesV1(), commit,
    transaction => Dexie.waitFor(remove(transaction)))
  for (const blobObjectId of blobObjectIds) {
    const pending = await markUnreferencedMediaBlobForDeletionV1({ scope, blobObjectId })
    if (pending?.deleteReceiptHash) await finalizePendingMediaBlobDeletionV1({ scope, blobObjectId, receiptHash: pending.deleteReceiptHash })
  }
}

export async function deleteComicPage(input: { scope: WorkspaceScope; pageId: number }, commit?: ComicEditorCommitV1): Promise<void> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  const blobObjectIds = await commitComicEditorChange([db.comicPages, db.comicPanels, db.comicMediaAssets], commit, async () => {
    const page = await db.comicPages.get(input.pageId)
    if (!page || page.workId !== scope.workId || page.adaptationProjectId !== adaptation.id) throw new Error('[comic] 页面不存在或越界')
    if (page.status === 'locked') throw new Error('[comic] 锁定页面必须先解锁')
    const panels = await db.comicPanels.where('pageId').equals(page.id!).toArray()
    if (panels.some(panel => panel.status === 'locked')) throw new Error('[comic] 页面包含锁定格，必须先解锁')
    const panelIds = panels.map(panel => panel.id!)
    const assets = panelIds.length ? await db.comicMediaAssets.where('panelId').anyOf(panelIds).toArray() : []
    if (panelIds.length) {
      if (assets.length) await db.comicMediaAssets.bulkDelete(assets.map(asset => asset.id!))
      await db.comicPanels.bulkDelete(panelIds)
    }
    await db.comicPages.delete(page.id!)
    const remaining = await db.comicPages.where('adaptationProjectId').equals(adaptation.id).sortBy('order')
    await db.comicPages.bulkPut(remaining.map((row, order) => ({ ...row, order, revision: row.revision + 1, updatedAt: Date.now() })))
    return [...new Set(assets.map(asset => asset.blobObjectId))]
  })
  for (const blobObjectId of blobObjectIds) {
    const pending = await markUnreferencedMediaBlobForDeletionV1({ scope, blobObjectId })
    if (pending?.deleteReceiptHash) await finalizePendingMediaBlobDeletionV1({ scope, blobObjectId, receiptHash: pending.deleteReceiptHash })
  }
}
