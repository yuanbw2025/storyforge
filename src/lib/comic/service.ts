import { comicUiTextV1 } from '../../i18n/comic-ui-text'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { ComicMessageErrorV1, comicDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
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
  if (!work || effectiveWorkKind(work) !== 'comic' || !adaptation?.id || adaptation.medium !== 'comic') throw new ComicMessageErrorV1('msg_3909d4ced5')
  if (adaptation.projectId !== scope.projectId || adaptation.worldId !== scope.worldId) throw new ComicMessageErrorV1('msg_52766c5e7b')
  if (requireEditable && adaptation.status === 'complete') throw new ComicMessageErrorV1('msg_4bb1f634bf')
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
  if (!Number.isInteger(count) || count < 1 || count > 9) throw new ComicMessageErrorV1('msg_c8e681c6ff')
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

export function createManualComicPageV1(scope: WorkspaceScope, input: { chapterNumber: number; summary: string; sourceUnitId: number; panelCount: number; locale?: LangCode },
  commit?: ComicEditorCommitV1) {
  return createComicPage(scope, { chapterNumber: input.chapterNumber, summary: input.summary,
    panels: comicPanelFramesV1(input.panelCount).map((frame, index) => ({ frame,
      shot: { size: index === 0 ? 'wide' : 'medium', angle: 'eye-level', movement: 'static', composition: '' },
      action: comicUiTextV1(input.locale ?? 'zh-CN', 'msg_0ebbc872ab', { p0: String(index + 1) }), visualPrompt: '',
      negativePrompt: formatProjectCopyText(input.locale, '/source_6c943fd4f176425deffb727e', 'text, letters, speech bubbles, watermark'),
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
  if (!['producing', 'review'].includes(adaptation.status)) throw new ComicMessageErrorV1('msg_95d33a26a3')
  if ((await inspectAdaptationFreshness(adaptation.id)).status !== 'unchanged') throw new ComicMessageErrorV1('msg_b99c2250b5')
  if (!draft.panels.length || draft.panels.length > 9) throw new ComicMessageErrorV1('msg_4666f51399')
  const deps = await dependencies(adaptation)
  const now = Date.now()
  return commitComicEditorChange(scopeTransactionTables(db.comicPages, db.comicPanels, db.adaptationProjects, db.adaptationSourceUnits, db.comicVisualSubjects, db.workCharacterBindings), commit, async () => {
    const current = await db.adaptationProjects.get(adaptation.id)
    if (!current || current.revision !== adaptation.revision || current.activeSourceManifestHash !== adaptation.activeSourceManifestHash) throw new ComicMessageErrorV1('msg_0459b15d9e')
    const existing = await db.comicPages.where('adaptationProjectId').equals(adaptation.id).toArray()
    const page: ComicPage = stampNewRecord(scope, 'comicPages', {
      projectId: scope.projectId, workId: scope.workId, adaptationProjectId: adaptation.id,
      stableKey: draft.stableKey ?? `page_${nanoid(16)}`,
      chapterNumber: draft.chapterNumber, order: existing.length,
      allowPanelOverlap: draft.allowPanelOverlap === true, summary: draft.summary.trim(),
      status: 'storyboarded', revision: 1, createdAt: now, updatedAt: now,
    }, { owner: 'work' })
    assertComicPageV1(page, current)
    if (existing.some(row => row.stableKey === page.stableKey)) throw new ComicMessageErrorV1('msg_110db78212')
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
    if (new Set(panels.map(panel => panel.stableKey)).size !== panels.length) throw new ComicMessageErrorV1('msg_cf111f64ce')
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
    if (!page || !await assertRecordInScope(scope, 'comicPages', page, { owner: 'work' }) || page.adaptationProjectId !== adaptation.id) throw new ComicMessageErrorV1('msg_5a1aebd83c')
    if (page.revision !== input.expectedRevision) throw new ComicMessageErrorV1('msg_2a82ed6269')
    if (page.status === 'locked' && input.patch.status !== 'reviewed') throw new ComicMessageErrorV1('msg_4add246b01')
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
    if (!panel || !page || !await assertRecordInScope(scope, 'comicPanels', panel, { owner: 'work' }) || page.adaptationProjectId !== adaptation.id) throw new ComicMessageErrorV1('msg_f16deecbec')
    if (panel.revision !== input.expectedRevision) throw new ComicMessageErrorV1('msg_bb8d32afb8')
    if (panel.status === 'locked' && input.patch.status !== 'reviewed') throw new ComicMessageErrorV1('msg_631779121c')
    const next: ComicPanel = { ...panel, ...structuredClone(input.patch), action: input.patch.action?.trim() ?? panel.action, visualPrompt: input.patch.visualPrompt?.trim() ?? panel.visualPrompt, negativePrompt: input.patch.negativePrompt?.trim() ?? panel.negativePrompt, narrativeReviewRevision: null, visualReviewRevision: null, visualReviewBasis: null, visualReviewedAt: null, revision: panel.revision + 1, updatedAt: Date.now() }
    if (next.selectedMediaAssetKey) {
      const asset = await db.comicMediaAssets.where('[workId+stableKey]').equals([scope.workId, next.selectedMediaAssetKey]).first()
      if (!asset || asset.disposition !== 'available' || asset.role !== 'panel-render' || asset.panelId !== panel.id) throw new ComicMessageErrorV1('msg_10d884a965')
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
  if (new Set(input.orderedPageIds).size !== input.orderedPageIds.length) throw new ComicMessageErrorV1('msg_0f9cf5fcb7')
  return commitComicEditorChange([db.comicPages], commit, async () => {
    const pages = await db.comicPages.where('adaptationProjectId').equals(adaptation.id).toArray()
    if (pages.length !== input.orderedPageIds.length || pages.some(page => !input.orderedPageIds.includes(page.id!))) throw new ComicMessageErrorV1('msg_efcd28497e')
    const byId = new Map(pages.map(page => [page.id!, page])); const now = Date.now()
    const next = input.orderedPageIds.map((id, order) => ({ ...byId.get(id)!, order, revision: byId.get(id)!.revision + 1, updatedAt: now }))
    await db.comicPages.bulkPut(pages.map((page, index) => ({ ...page, order: -(index + 1) })))
    await db.comicPages.bulkPut(next); return next
  })
}

export async function reorderComicPanels(input: { scope: WorkspaceScope; pageId: number; orderedPanelIds: number[] }, commit?: ComicEditorCommitV1): Promise<ComicPanel[]> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  if (new Set(input.orderedPanelIds).size !== input.orderedPanelIds.length) throw new ComicMessageErrorV1('msg_24ef612541')
  return commitComicEditorChange([db.comicPages, db.comicPanels], commit, async () => {
    const page = await db.comicPages.get(input.pageId)
    if (!page || page.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || page.status === 'locked') throw new ComicMessageErrorV1('msg_8b9902e1f4')
    const panels = await db.comicPanels.where('pageId').equals(page.id!).toArray()
    if (panels.length !== input.orderedPanelIds.length || panels.some(panel => !input.orderedPanelIds.includes(panel.id!)) || panels.some(panel => panel.status === 'locked')) throw new ComicMessageErrorV1('msg_13c17c53c4')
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
    if (!page || page.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || page.revision !== input.expectedPageRevision || page.status === 'locked') throw new ComicMessageErrorV1('msg_2082095888')
    const panels = await db.comicPanels.where('pageId').equals(page.id!).sortBy('order')
    if (!panels.length || panels.some(panel => panel.status === 'locked')) throw new ComicMessageErrorV1('msg_4bf6843f56')
    const frames = comicPanelFramesV1(panels.length); const now = Date.now()
    const next = panels.map((panel, index) => ({ ...panel, frame: frames[index], revision: panel.revision + 1, updatedAt: now }))
    assertPagePanelLayoutV1(page, next)
    await db.comicPanels.bulkPut(next); return next
  })
}

export async function splitComicPanelV1(input: { locale?: LangCode; scope: WorkspaceScope; panelId: number; expectedRevision: number; direction: 'horizontal' | 'vertical' }, commit?: ComicEditorCommitV1): Promise<ComicPanel[]> {
  const { scope, adaptation } = await requireComic(input.scope, true)
  const deps = await dependencies(adaptation)
  return commitComicEditorChange([db.comicPages, db.comicPanels], commit, async () => {
    const panel = await db.comicPanels.get(input.panelId); const page = panel ? await db.comicPages.get(panel.pageId) : null
    if (!panel || !page || panel.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || panel.revision !== input.expectedRevision || panel.status === 'locked' || page.status === 'locked') throw new ComicMessageErrorV1('msg_0132556d88')
    const siblings = await db.comicPanels.where('pageId').equals(page.id!).sortBy('order')
    if (siblings.length >= 9) throw new ComicMessageErrorV1('msg_5d5a519288')
    const gap = .01
    const firstFrame = { ...panel.frame }; const secondFrame = { ...panel.frame }
    if (input.direction === 'vertical') {
      if (panel.frame.width < .1) throw new ComicMessageErrorV1('msg_fd980d1f46')
      firstFrame.width = panel.frame.width / 2 - gap / 2; secondFrame.width = firstFrame.width; secondFrame.x = panel.frame.x + firstFrame.width + gap
    } else {
      if (panel.frame.height < .1) throw new ComicMessageErrorV1('msg_5a58839a8b')
      firstFrame.height = panel.frame.height / 2 - gap / 2; secondFrame.height = firstFrame.height; secondFrame.y = panel.frame.y + firstFrame.height + gap
    }
    const now = Date.now()
    const first = { ...panel, frame: firstFrame, revision: panel.revision + 1, updatedAt: now }
    const second: ComicPanel = stampNewRecord(scope, 'comicPanels', {
      ...panel, id: undefined, stableKey: `${panel.stableKey}_split_${nanoid(6)}`, order: panel.order + 1, frame: secondFrame,
      action: comicDiagnosticTextV1(input.locale ?? 'zh-CN', 'msg_635015d0ad', { p0: panel.action }), lettering: [], selectedMediaAssetKey: null,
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
    if (!first || !second || !page || first.pageId !== second.pageId || first.workId !== scope.workId || page.adaptationProjectId !== adaptation.id || first.revision !== input.expectedFirstRevision || second.revision !== input.expectedSecondRevision || first.status === 'locked' || second.status === 'locked' || page.status === 'locked') throw new ComicMessageErrorV1('msg_04af2f31e7')
    if (await db.comicMediaAssets.where('panelId').equals(second.id!).count()) throw new ComicMessageErrorV1('msg_effbe3e6fa')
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
    if (!panel || !sourcePage || !targetPage || panel.workId !== scope.workId || sourcePage.adaptationProjectId !== adaptation.id || targetPage.adaptationProjectId !== adaptation.id || panel.revision !== input.expectedRevision || panel.status === 'locked' || sourcePage.status === 'locked' || targetPage.status === 'locked') throw new ComicMessageErrorV1('msg_6345c37452')
    if (sourcePage.id === targetPage.id) throw new ComicMessageErrorV1('msg_18b6b26da4')
    const [sourceRows, targetRows] = await Promise.all([db.comicPanels.where('pageId').equals(sourcePage.id!).sortBy('order'), db.comicPanels.where('pageId').equals(targetPage.id!).sortBy('order')])
    if (sourceRows.length <= 1) throw new ComicMessageErrorV1('msg_a0e889882b')
    if (targetRows.length >= 9 || input.targetOrder < 0 || input.targetOrder > targetRows.length) throw new ComicMessageErrorV1('msg_4d0cd89d26')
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
  if (transaction?.db !== db || transaction.mode !== 'readwrite') throw new ComicMessageErrorV1('msg_cac0b251ae')
  if (!input.allPanels && !input.changedSubjectKeys.size) return
  const pages = await readComicRemovalPagesV1(input.scope, input.adaptationProjectId, transaction)
  const table = transaction.table<ComicPanel, number>(db.comicPanels.name)
  const panels = pages.size ? await table.where('pageId').anyOf([...pages.keys()]).filter(panel => input.allPanels === true
    || [...panel.continuityRefs, ...(panel.subjectStates ?? [])].some(ref => input.changedSubjectKeys.has(ref.subjectKey))).toArray() : []
  for (const panel of panels) {
    if (!await assertRecordInScope(input.scope, 'comicPanels', panel, { owner: 'work' })) throw new ComicMessageErrorV1('msg_5fc0f1de89')
    if (panel.status === 'locked' || pages.get(panel.pageId)?.status === 'locked') throw new ComicMessageErrorV1('msg_7060b28478')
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
  if ((await inspectAdaptationFreshness(adaptation.id)).status !== 'unchanged' && input.subjectId == null) throw new ComicMessageErrorV1('msg_74b590e656')
  const save = async (transaction: Transaction) => {
    const adaptations = transaction.table<AdaptationProject, number>(db.adaptationProjects.name)
    const subjects = transaction.table<ComicVisualSubject, number>(db.comicVisualSubjects.name)
    const media = transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name)
    const currentRoot = await adaptations.get(adaptation.id)
    if (!currentRoot || currentRoot.revision !== adaptation.revision || currentRoot.status === 'complete'
      || currentRoot.activeSourceManifestVersion !== adaptation.activeSourceManifestVersion
      || currentRoot.activeSourceManifestHash !== adaptation.activeSourceManifestHash) throw new ComicMessageErrorV1('msg_9665badfa8')
    const previous = input.subjectId == null ? null : await subjects.get(input.subjectId)
    if (input.subjectId != null && (!previous || previous.adaptationProjectId !== adaptation.id
      || !await assertRecordInScope(scope, 'comicVisualSubjects', previous, { owner: 'work' }))) throw new ComicMessageErrorV1('msg_f4f897ff40')
    if (previous && previous.revision !== input.expectedRevision) throw new ComicMessageErrorV1('msg_d2019e2a2a')
    if (previous && previous.stableKey !== input.draft.stableKey) throw new ComicMessageErrorV1('msg_b14ea06418')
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
    if (previous?.status === 'locked' && (subject.status !== 'reviewed' || visualChanged || subject.label !== previous.label)) throw new ComicMessageErrorV1('msg_92e8b73317')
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
        catch { throw new ComicMessageErrorV1('msg_8bc5ba44fa') }
        if (!Array.isArray(locations)) throw new ComicMessageErrorV1('msg_69150298bf')
        for (const location of locations) if (location && typeof location === 'object' && 'id' in location
          && typeof location.id === 'string') locationRefKeys.add(location.id)
      }
    }
    // Check the persisted references before a draft can clear them or change kind.
    // A reference already cleared by the governed deletion lifecycle stays nullable.
    if (previous?.characterId != null && !bindings.some(binding => binding.characterId === previous.characterId)) throw new ComicMessageErrorV1('msg_d7ed5cee2d')
    if (previous?.locationRefKey && !locationRefKeys.has(previous.locationRefKey)) throw new ComicMessageErrorV1('msg_23e0b5f31d')
    const allowMissingExternalRef = previous != null && previous.kind === subject.kind && (subject.kind === 'character'
      ? previous.characterId == null && subject.characterId == null
      : subject.kind === 'location' && !previous.locationRefKey && !subject.locationRefKey)
    assertComicVisualSubjectV1({ subject, adaptation, sourceUnitIds, bindings,
      locationRefKeys, allowMissingExternalRef })
    if (subject.selectedMediaAssetKey) {
      const asset = await media.where('[workId+stableKey]').equals([scope.workId, subject.selectedMediaAssetKey]).first()
      const role = { character: 'character-sheet', location: 'location-sheet', prop: 'prop-sheet', style: 'style-reference' }[subject.kind]
      if (!asset || asset.adaptationProjectId !== adaptation.id || asset.subjectKey !== subject.stableKey || asset.role !== role
        || asset.disposition !== 'available' || !await assertRecordInScope(scope, 'comicMediaAssets', asset, { owner: 'work' })) throw new ComicMessageErrorV1('msg_ac621fc46f')
    }
    const duplicate = await subjects.where('[workId+stableKey]').equals([scope.workId, subject.stableKey]).first()
    if (duplicate && duplicate.id !== previous?.id) throw new ComicMessageErrorV1('msg_da03a1af3f')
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
    if (current.adaptation.id !== adaptation.id) throw new ComicMessageErrorV1('msg_0459b15d9e')
    const subject = await subjectTable.get(command.subjectId)
    if (!subject || subject.adaptationProjectId !== adaptation.id
      || !await assertRecordInScope(scope, 'comicVisualSubjects', subject, { owner: 'work' })) throw new ComicMessageErrorV1('msg_f4f897ff40')
    if (subject.status === 'locked') throw new ComicMessageErrorV1('msg_3ae0a899f8')
    const pages = await readComicRemovalPagesV1(scope, adaptation.id, transaction)
    const [panels, assets] = await Promise.all([
      panelTable.where('workId').equals(scope.workId).filter(panel => pages.has(panel.pageId)
        && (panel.continuityRefs.some(ref => ref.subjectKey === subject.stableKey) || (panel.subjectStates ?? []).some(state => state.subjectKey === subject.stableKey))).toArray(),
      mediaTable.where('workId').equals(scope.workId).filter(asset => asset.adaptationProjectId === adaptation.id && asset.subjectKey === subject.stableKey).toArray(),
    ])
    if ((panels.length || assets.length || subject.selectedMediaAssetKey) && !command.clearReferences) throw new ComicMessageErrorV1('msg_58a97165a3')
    for (const panel of panels) {
      const page = pages.get(panel.pageId)
      if (!await assertRecordInScope(scope, 'comicPanels', panel, { owner: 'work' })
        || !page || page.adaptationProjectId !== adaptation.id
        || !await assertRecordInScope(scope, 'comicPages', page, { owner: 'work' })) throw new ComicMessageErrorV1('msg_943f195678')
      if (panel.status === 'locked' || page.status === 'locked') throw new ComicMessageErrorV1('msg_7060b28478')
    }
    const blobs = await removeComicMediaRowsInTransactionV1({ scope, adaptationProjectId: adaptation.id,
      assetKeys: assets.map(asset => asset.stableKey), clearReferences: command.clearReferences }, transaction)
    const now = Date.now()
    // Asset cleanup may also have cleared a selected image on these rows.
    const currentPanels = await panelTable.bulkGet(panels.map(panel => panel.id!))
    await panelTable.bulkPut(currentPanels.map(panel => {
      if (!panel) throw new ComicMessageErrorV1('msg_b6723e91c4')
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
    if (!page || page.workId !== scope.workId || page.adaptationProjectId !== adaptation.id) throw new ComicMessageErrorV1('msg_5a1aebd83c')
    if (page.status === 'locked') throw new ComicMessageErrorV1('msg_4add246b01')
    const panels = await db.comicPanels.where('pageId').equals(page.id!).toArray()
    if (panels.some(panel => panel.status === 'locked')) throw new ComicMessageErrorV1('msg_0d23e84af2')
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
