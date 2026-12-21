import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { adaptationBriefTransactionTablesV1, inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { comicPageSummaryDraftKeyV1, comicPanelDraftKeyV1, readComicAuthorDraft } from '../comic/authoring'
import { createComicPanelScaffoldFromConfirmedPlanV1 } from '../comic/production'
import {
  applyComicPageTemplateV1, comicPanelFramesV1, createManualComicPageV1, deleteComicPage, mergeComicPanelsV1, moveComicPanelV1,
  reorderComicPages, reorderComicPanels, splitComicPanelV1, updateComicPage, updateComicPanel,
  type ComicEditorCommitV1,
} from '../comic/service'
import { db } from '../db/schema'
import type {
  AdaptationProject, AdaptationSourceUnit, ComicEditorChangeV1, ComicMediaAsset, ComicPage, ComicPageEditorReferenceV1,
  ComicPagePlanV1, ComicPanel, ComicPanelEditorReferenceV1, ComicScriptBeatV1,
} from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Basis = { adaptationRevision: number; manifestHash: string }
type Read = Basis & ComicPageEditorReferenceV1
type Edit = Basis & { change: ComicEditorChangeV1 }
type Group = { page: ComicPage; panels: ComicPanel[] }
type Root = Extract<AdaptationProject, { medium: 'comic' }> & { id: number }

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function editorTables() {
  return scopeTransactionTables(...adaptationBriefTransactionTablesV1(), db.comicPages, db.comicPanels, db.comicMediaAssets,
    db.comicVisualSubjects, db.comicReviewIssues, db.comicPagePlans, db.comicScriptBeats, db.adaptationSourceFacts,
    db.workCharacterBindings, db.geographies, db.agentConversations, db.agentEvents, db.snapshots)
}

async function readRoot(owner: Owner, input: Basis, transaction: Transaction) {
  const root = await readMcpAdaptationRoot(owner, transaction)
  if (root.medium !== 'comic') throw mcpUnavailable()
  if (root.revision !== input.adaptationRevision || root.activeSourceManifestHash !== input.manifestHash) {
    throw conflict(new ProjectCopyText('/source_a7927959f271146d9bc150f6', 'Read the current comic status and frozen source before editing its pages.'))
  }
  return root
}

function requireOwner(owner: Owner, rows: readonly { id?: number; workId: number; projectId: number }[]) {
  if (rows.some(row => row.id == null || row.workId !== owner.scope.workId || row.projectId !== owner.scope.projectId)) throw mcpUnavailable()
}

async function listPages(owner: Owner, root: Root, transaction: Transaction, pageId?: number) {
  const pageTable = transaction.table<ComicPage, number>(db.comicPages.name)
  const pages = pageId === undefined ? await pageTable.where('adaptationProjectId').equals(root.id).sortBy('order')
    : (await pageTable.bulkGet([pageId])).filter((page): page is ComicPage => !!page && page.adaptationProjectId === root.id)
  requireOwner(owner, pages)
  const panels = pages.length ? await transaction.table<ComicPanel, number>(db.comicPanels.name).where('pageId')
    .anyOf(pages.map(page => page.id!)).sortBy('order') : []
  requireOwner(owner, panels)
  const byPage = new Map<number, ComicPanel[]>()
  for (const panel of panels) {
    const group = byPage.get(panel.pageId)
    if (group) group.push(panel)
    else byPage.set(panel.pageId, [panel])
  }
  return pages.map(page => ({ page, panels: byPage.get(page.id!) ?? [] }))
}

function requirePage(groups: readonly Group[], ref: ComicPageEditorReferenceV1) {
  const group = groups.find(row => row.page.id === ref.pageId)
  if (!group) throw mcpUnavailable()
  if (group.page.revision !== ref.revision) throw conflict(new ProjectCopyText('/source_884d003cb963ebf9e00a2e7d', 'The comic page changed. Read its current revision before continuing.'))
  return group
}

function requirePanel(groups: readonly Group[], ref: ComicPanelEditorReferenceV1) {
  for (const group of groups) {
    const panel = group.panels.find(row => row.id === ref.panelId)
    if (!panel) continue
    if (panel.revision !== ref.revision) throw conflict(new ProjectCopyText('/source_266703f56e54316cd363f265', 'The comic panel changed. Read its current revision before continuing.'))
    return { group, panel }
  }
  throw mcpUnavailable()
}

async function readAssets(owner: Owner, root: Root, groups: readonly Group[], transaction: Transaction) {
  const panelIds = groups.flatMap(group => group.panels.map(panel => panel.id!))
  if (!panelIds.length) return []
  const assets = await transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name).where('panelId').anyOf(panelIds).sortBy('id')
  requireOwner(owner, assets)
  if (assets.some(asset => asset.adaptationProjectId !== root.id)) throw mcpUnavailable()
  return assets
}

function describePage(page: ComicPage) {
  return { pageId: page.id!, key: page.stableKey, chapterNumber: page.chapterNumber, order: page.order,
    revision: page.revision, status: page.status }
}

function describePanel(panel: ComicPanel) {
  return { panelId: panel.id!, pageId: panel.pageId, key: panel.stableKey, revision: panel.revision,
    order: panel.order, status: panel.status, letteringCount: panel.lettering.length }
}

async function readComicPage(owner: Owner, input: Read, transaction: Transaction) {
  const root = await readRoot(owner, input, transaction)
  const group = requirePage(await listPages(owner, root, transaction, input.pageId), input)
  const [assets, authorPageSummary, panelDrafts, sourceUnits] = await Promise.all([
    readAssets(owner, root, [group], transaction),
    readComicAuthorDraft(owner.scope, comicPageSummaryDraftKeyV1(group.page), transaction),
    Promise.all(group.panels.map(async panel => ({ panelId: panel.id!,
      draft: await readComicAuthorDraft(owner.scope, comicPanelDraftKeyV1(panel), transaction) }))),
    transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name).where('[adaptationProjectId+manifestVersion]')
      .equals([root.id, root.activeSourceManifestVersion]).sortBy('order'),
  ])
  requireOwner(owner, sourceUnits)
  return { ...group, assets, authorPageSummary, panelDrafts: panelDrafts.filter(panel => panel.draft != null),
    sourceUnits: sourceUnits.map(unit => ({ sourceUnitId: unit.id, sourceUnitKey: unit.sourceUnitKey, label: unit.label })),
    adaptationId: root.id, adaptationRevision: root.revision, manifestHash: root.activeSourceManifestHash }
}

export async function prepareMcpComicPageRead(owner: Owner, input: Read) {
  await flushPendingEditsV1()
  const evidence = await db.transaction('r', editorTables(), transaction => Dexie.waitFor(readComicPage(owner, input, transaction)))
  return { evidence, reviewHash: hashCanonicalValueInTransactionV1(evidence) }
}

function assertOrder(current: number[], ordered: number[]) {
  if (ordered.length !== current.length || new Set(ordered).size !== current.length || ordered.some(id => !current.includes(id))
    || ordered.every((id, index) => id === current[index])) throw conflict(new ProjectCopyText('/source_a4b857298b9ce0fe642e1eba', 'Supply all of the currently ordered items exactly once in the new order.'))
}

async function collectSelection(owner: Owner, root: Root, groups: Group[], change: ComicEditorChangeV1, transaction: Transaction) {
  const stage = change.kind
  if (stage === 'create-page') {
    if (!['producing', 'review'].includes(root.status)) throw conflict(new ProjectCopyText('/source_6ec0a09bc804fb7b954fc514', 'Start the current comic production before creating a page.'))
    if (change.chapterNumber > root.targetSpec.chapterCount) throw new McpActionError('invalid_input', new ProjectCopyText('/source_8ed9c04b6d9b5a200907558c', 'The chapter exceeds the comic target settings.'))
    const unit = await transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name)
      .where('[adaptationProjectId+manifestVersion]').equals([root.id, root.activeSourceManifestVersion])
      .filter(row => row.sourceUnitKey === change.sourceUnitKey).first()
    if (!unit?.id) throw mcpUnavailable()
    requireOwner(owner, [unit])
    return { affected: [], sourceUnitId: unit.id, source: { sourceUnitId: unit.id, sourceUnitKey: unit.sourceUnitKey, label: unit.label } }
  }
  if (stage === 'create-scaffold') {
    if (groups.length) throw conflict(new ProjectCopyText('/source_c9ab6f77e70a90060f2ddfaa', 'The native scaffold can only be created before the first page exists.'))
    const lineage = [root.id, root.activeSourceManifestVersion]
    const plans = await transaction.table<ComicPagePlanV1, number>(db.comicPagePlans.name)
      .where('[adaptationProjectId+manifestVersion]').equals(lineage).sortBy('order')
    const beats = await transaction.table<ComicScriptBeatV1, number>(db.comicScriptBeats.name)
      .where('[adaptationProjectId+manifestVersion]').equals(lineage).sortBy('order')
    requireOwner(owner, [...plans, ...beats])
    if (plans.length !== root.targetSpec.chapterCount * root.targetSpec.targetPagesPerChapter) throw conflict(new ProjectCopyText('/source_e3a921d67e0e4fa906aea1a8', 'Confirm the complete page plan before creating the native scaffold.'))
    return { affected: [], source: { plans, beats } }
  }
  if (stage === 'reorder-pages') {
    const ordered = change.ordered.map(ref => requirePage(groups, ref).page.id!)
    assertOrder(groups.map(row => row.page.id!), ordered)
    return { affected: groups, pageOrderOnly: true }
  }
  if (stage === 'delete-page' || stage === 'apply-template' || stage === 'save-page' || stage === 'reorder-panels') {
    const group = requirePage(groups, change.page)
    if (group.page.status === 'locked' && !(stage === 'save-page' && change.patch.status === 'reviewed')) {
      throw conflict(new ProjectCopyText('/source_0ace503d648a8fc23c7b4182', 'Unlock this comic page in the native editor before making this change.'))
    }
    if (stage === 'reorder-panels') {
      const ordered = change.ordered.map(ref => requirePanel([group], ref).panel.id!)
      assertOrder(group.panels.map(panel => panel.id!), ordered)
    }
    return { affected: [group], pageFieldsOnly: stage === 'save-page' }
  }
  if (stage === 'merge-panels') {
    const first = requirePanel(groups, change.first)
    const second = requirePanel([first.group], change.second)
    if (second.panel.order !== first.panel.order + 1) throw conflict(new ProjectCopyText('/source_fc343aa57ac115e2174752cc', 'Merge a comic panel with the next panel on its page.'))
    return { affected: [first.group], selectedPanel: first.panel }
  }
  const selected = requirePanel(groups, change.panel)
  if (stage === 'move-panel') {
    const target = requirePage(groups, change.target)
    if (selected.group.page.id === target.page.id || selected.group.panels.length <= 1 || target.panels.length >= 9) {
      throw conflict(new ProjectCopyText('/source_ce56d07ed9caa5d8880f214d', 'Choose another page with room for the panel and leave at least one on the original page.'))
    }
    return { affected: [selected.group, target], selectedPanel: selected.panel, target }
  }
  return { affected: [selected.group], selectedPanel: selected.panel }
}

async function verifyLocalDrafts(owner: Owner, input: Edit, affected: Group[], transaction: Transaction) {
  const change = input.change
  await Promise.all(affected.map(async ({ page, panels }) => {
    if (['delete-page', 'reorder-pages', 'save-page'].includes(change.kind)) {
      const summary = await readComicAuthorDraft(owner.scope, comicPageSummaryDraftKeyV1(page), transaction)
      if (summary != null && summary !== page.summary && !(change.kind === 'save-page' && summary === change.patch.summary)) {
        throw conflict(new ProjectCopyText('/source_db08ac2f15ea1a585215306c', 'Save the local page summary in StoryForge before changing this comic page.'))
      }
    }
    if (change.kind === 'save-page' || change.kind === 'reorder-pages') return
    const reviewed = change.kind === 'save-panel' ? panels.filter(panel => panel.id === change.panel.panelId) : panels
    await Promise.all(reviewed.map(async panel => {
      const saved = await readComicAuthorDraft(owner.scope, comicPanelDraftKeyV1(panel), transaction)
      if (saved == null) return
      let draft: unknown
      try { draft = JSON.parse(saved) } catch { throw conflict(new ProjectCopyText('/source_0fac1b4362c7d3fef39e7869', 'The current local comic panel draft needs review in StoryForge.')) }
      const proposal = change.kind === 'save-panel' ? { ...panel, ...change.patch } : panel
      if (canonicalStringify(panel) !== canonicalStringify(draft) && canonicalStringify(proposal) !== canonicalStringify(draft)) {
        throw conflict(new ProjectCopyText('/source_485bc9496eddde6ee08a6252', 'Save the local panel draft in StoryForge before changing its content or layout.'))
      }
    }))
  }))
}

async function readEditorReview(owner: Owner, input: Edit, transaction: Transaction) {
  const root = await readRoot(owner, input, transaction)
  if (root.status === 'complete') throw conflict(new ProjectCopyText('/source_2de9d0b2872b921686080d12', 'Reopen the comic review draft before editing its pages.'))
  const groups = await listPages(owner, root, transaction)
  const selection = await collectSelection(owner, root, groups, input.change, transaction)
  await verifyLocalDrafts(owner, input, selection.affected, transaction)
  const assets = selection.pageOrderOnly || selection.pageFieldsOnly ? [] : await readAssets(owner, root, selection.affected, transaction)
  const review = { order: groups.map(group => describePage(group.page)), selected: selection.pageOrderOnly ? []
    : selection.affected.map(group => selection.pageFieldsOnly ? { page: group.page } : group),
  source: selection.source, assets, proposed: input.change }
  return { root, groups, assets, selection, review,
    reviewHash: hashCanonicalValueInTransactionV1({ revision: root.revision, manifestHash: root.activeSourceManifestHash, review }) }
}

export async function prepareMcpComicEditorChange(owner: Owner, input: Edit) {
  await flushPendingEditsV1()
  return db.transaction('r', editorTables(), transaction => Dexie.waitFor(readEditorReview(owner, input, transaction)))
}

async function applyEditorChange(owner: Owner, input: Edit, reviewed: Awaited<ReturnType<typeof readEditorReview>>, commit: ComicEditorCommitV1) {
  const { scope } = owner
  const { root, selection } = reviewed
  const { change } = input
  switch (change.kind) {
    case 'create-page': return createManualComicPageV1(scope, { ...change, sourceUnitId: selection.sourceUnitId! }, commit)
    case 'create-scaffold': return createComicPanelScaffoldFromConfirmedPlanV1({ ...commit, scope,
      expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion })
    case 'save-page': return updateComicPage({ scope, pageId: change.page.pageId, expectedRevision: change.page.revision, patch: change.patch }, commit)
    case 'reorder-pages': return reorderComicPages({ scope, orderedPageIds: change.ordered.map(row => row.pageId) }, commit)
    case 'delete-page': return deleteComicPage({ scope, pageId: change.page.pageId }, commit)
    case 'apply-template': return applyComicPageTemplateV1({ scope, pageId: change.page.pageId, expectedPageRevision: change.page.revision }, commit)
    case 'save-panel': return updateComicPanel({ scope, panelId: change.panel.panelId, expectedRevision: change.panel.revision, patch: change.patch }, commit)
    case 'reorder-panels': return reorderComicPanels({ scope, pageId: change.page.pageId, orderedPanelIds: change.ordered.map(row => row.panelId) }, commit)
    case 'split-panel': return splitComicPanelV1({ scope, panelId: change.panel.panelId, expectedRevision: change.panel.revision, direction: change.direction }, commit)
    case 'merge-panels': return mergeComicPanelsV1({ scope, firstPanelId: change.first.panelId, secondPanelId: change.second.panelId,
      expectedFirstRevision: change.first.revision, expectedSecondRevision: change.second.revision }, commit)
    case 'move-panel': {
      const order = selection.target!.panels.length
      return moveComicPanelV1({ scope, panelId: change.panel.panelId, targetPageId: change.target.pageId, targetOrder: order,
        targetFrame: comicPanelFramesV1(order + 1)[order], expectedRevision: change.panel.revision }, commit)
    }
  }
}

function changedIds<T extends { id?: number }>(before: T[], after: T[]) {
  const written = new Map(after.map(row => [row.id!, row]))
  const previous = new Map(before.map(row => [row.id!, row]))
  return { written: after.filter(row => canonicalStringify(row) !== canonicalStringify(previous.get(row.id!))),
    removed: before.filter(row => !written.has(row.id!)).map(row => row.id!) }
}

export async function recoverMcpComicEditorChange(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.comicEditorChange
  if (!proof || root.medium !== 'comic' || saved?.adaptationId !== root.id) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function applyMcpComicEditorChange(owner: Owner, auth: McpAuthorization, input: Edit, reviewHash: string, operationId: string) {
  const stale = () => conflict(new ProjectCopyText('/source_44b24c487994d5618a411160', 'The reviewed comic pages, local drafts or media references changed during author approval.'))
  const before = await prepareMcpComicEditorChange(owner, input)
  if (before.reviewHash !== reviewHash) throw stale()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_fe2ff3a928ce0b32e7c48a3c'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const kind = input.change.kind
  let commitBasis: typeof before | undefined
  const check = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const current = await readEditorReview(owner, input, transaction)
    if (current.reviewHash !== reviewHash) throw stale()
    if ((kind === 'create-scaffold' || kind === 'create-page') && (await inspectAdaptationFreshness(before.root.id)).status !== 'unchanged') throw stale()
    commitBasis = current
  }
  const prove = async (transaction: Transaction) => {
    if (!commitBasis) throw stale()
    const root = await readMcpAdaptationRoot(owner, transaction)
    if (root.medium !== 'comic' || root.id !== before.root.id || root.activeSourceManifestHash !== input.manifestHash
      || root.revision !== before.root.revision + (kind === 'create-scaffold' ? 1 : 0)) throw stale()
    const after = await listPages(owner, root, transaction)
    const pages = changedIds(commitBasis.groups.map(group => group.page), after.map(group => group.page))
    const panels = changedIds(commitBasis.groups.flatMap(group => group.panels), after.flatMap(group => group.panels))
    const assetKeys = kind === 'delete-page' ? commitBasis.assets.map(asset => asset.stableKey) : []
    if (assetKeys.length && (await transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name)
      .where('[workId+stableKey]').anyOf(assetKeys.map(key => [owner.scope.workId, key])).count()) !== 0) throw new ProjectCopyError('/source_a79c2bbcf5c502d516f42ff9', 'The native media removal could not be verified.')
    const changedRecords = pages.written.length + pages.removed.length + panels.written.length + panels.removed.length + assetKeys.length
    if (!changedRecords) throw new ProjectCopyError('/source_a938f297ff38e0ee3028a1b9', 'The native comic editor did not save a verifiable change.')
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ root, pages, panels, assetKeys }),
      comicEditorChange: { adaptationId: root.id, adaptationRevision: root.revision, kind,
        pages: pages.written.map(describePage), panels: panels.written.map(describePanel),
        deletedPageIds: pages.removed, deletedPanelIds: panels.removed, deletedAssetKeys: assetKeys },
    }, transaction)
  }
  await applyEditorChange(owner, input, before, { commitTables: editorTables(),
    assertBeforeChange: transaction => Dexie.waitFor(check(transaction)), assertCommitAuthority: transaction => Dexie.waitFor(prove(transaction)) })
  const saved = await recoverMcpComicEditorChange(owner, operationId)
  if (!saved || saved.snapshotId !== snapshotId) throw new ProjectCopyError('/source_4c9a68772d53991817eefe7c', 'The native comic editor receipt could not be verified.')
  return saved
}
