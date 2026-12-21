import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { adaptationBriefTransactionTablesV1, inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { comicPanelDraftKeyV1, comicVisualSubjectDraftKeyV1, comicVisualSubjectDraftV1, readComicAuthorDraft } from '../comic/authoring'
import { comicMediaRemovalTransactionTablesV1, inspectComicMediaRemovalV1, readComicRemovalPagesV1 } from '../comic/media-lifecycle'
import { deleteComicVisualSubject, saveComicVisualSubject } from '../comic/service'
import { db } from '../db/schema'
import type { AdaptationSourceUnit, Character, ComicMediaAsset, ComicPanel, ComicVisualSubject, ComicVisualSubjectReferenceV1,
  Geography, WorkCharacterBinding } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRowsInTransactionV1, scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_comic_visual_subject_read']
type Edit = McpToolArguments['storyforge_comic_visual_subject_change']
type Root = Awaited<ReturnType<typeof requireRoot>>

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function subjectTables() {
  return scopeTransactionTables(...adaptationBriefTransactionTablesV1(), ...comicMediaRemovalTransactionTablesV1(),
    db.workCharacterBindings, db.characters, db.geographies, db.agentConversations, db.agentEvents, db.snapshots)
}

async function requireRoot(owner: Owner, args: Pick<Read, 'adaptationRevision' | 'manifestHash'>, transaction: Transaction) {
  const root = await readMcpAdaptationRoot(owner, transaction)
  if (root.medium !== 'comic') throw mcpUnavailable()
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash) {
    throw conflict(new ProjectCopyText('/source_09e123df81ec37acc377e1ca', 'Read the current comic revision and frozen source before reviewing its visual subjects.'))
  }
  return root
}

function checkOwned(owner: Owner, rows: readonly { id?: number; workId: number; projectId: number }[]) {
  if (rows.some(row => row.id == null || row.workId !== owner.scope.workId || row.projectId !== owner.scope.projectId)) throw mcpUnavailable()
}

async function listSubjectOptions(owner: Owner, root: Root, transaction: Transaction) {
  const { scope } = owner
  const [characters, bindings, geographies, sourceUnits] = await Promise.all([
    readOwnedRowsInTransactionV1<Character>(transaction, scope, 'characters', { owner: 'world' }),
    readOwnedRowsInTransactionV1<WorkCharacterBinding>(transaction, scope, 'workCharacterBindings', { owner: 'work' }),
    readOwnedRowsInTransactionV1<Geography>(transaction, scope, 'geographies', { owner: 'world' }),
    transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name).where('[adaptationProjectId+manifestVersion]')
      .equals([root.id, root.activeSourceManifestVersion]).sortBy('order'),
  ])
  checkOwned(owner, sourceUnits)
  const characterIds = new Set(bindings.map(row => row.characterId))
  const locations = new Map<string, string>()
  for (const geography of geographies) {
    let parsed: unknown
    try { parsed = JSON.parse(geography.locations) } catch { throw conflict(new ProjectCopyText('/source_4c2413c7c17f6d8fda4b97a7', 'Review the current world location records in StoryForge first.')) }
    if (!Array.isArray(parsed)) throw conflict(new ProjectCopyText('/source_4c2413c7c17f6d8fda4b97a7', 'Review the current world location records in StoryForge first.'))
    for (const location of parsed) {
      if (location && typeof location.id === 'string' && typeof location.name === 'string') locations.set(location.id, location.name)
    }
  }
  return { characters: characters.filter(row => row.id != null && characterIds.has(row.id)).map(row => ({ characterId: row.id!, name: row.name })),
    locations: Array.from(locations, ([locationRefKey, name]) => ({ locationRefKey, name })),
    sourceUnits: sourceUnits.map(unit => ({ sourceUnitId: unit.id!, sourceUnitKey: unit.sourceUnitKey, label: unit.label })) }
}

async function findSubject(owner: Owner, root: Root, ref: ComicVisualSubjectReferenceV1, transaction: Transaction) {
  const subject = await transaction.table<ComicVisualSubject, number>(db.comicVisualSubjects.name).get(ref.subjectId)
  if (!subject || subject.adaptationProjectId !== root.id) throw mcpUnavailable()
  checkOwned(owner, [subject])
  if (subject.revision !== ref.revision) throw conflict(new ProjectCopyText('/source_4a9cc73d1729b17dc67f8b76', 'Read the current native revision of this visual subject.'))
  return subject
}

async function listSubjectAssets(owner: Owner, root: Root, subject: ComicVisualSubject, transaction: Transaction) {
  const assets = await transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name).where('workId').equals(owner.scope.workId)
    .filter(row => row.adaptationProjectId === root.id && row.subjectKey === subject.stableKey).sortBy('id')
  checkOwned(owner, assets)
  return assets
}

async function readSubjects(owner: Owner, args: Read, transaction: Transaction) {
  const root = await requireRoot(owner, args, transaction)
  const subjects = await transaction.table<ComicVisualSubject, number>(db.comicVisualSubjects.name)
    .where('adaptationProjectId').equals(root.id).sortBy('id')
  checkOwned(owner, subjects)
  const selected = args.subject ? await findSubject(owner, root, args.subject, transaction) : null
  const [options, authorDraft, referenceImages] = await Promise.all([listSubjectOptions(owner, root, transaction),
    selected ? readComicAuthorDraft(owner.scope, comicVisualSubjectDraftKeyV1(selected), transaction) : null,
    selected ? listSubjectAssets(owner, root, selected, transaction) : []])
  return { adaptationId: root.id, adaptationRevision: root.revision, manifestHash: root.activeSourceManifestHash,
    subjects: subjects.map(row => ({ subjectId: row.id, revision: row.revision, key: row.stableKey, label: row.label, kind: row.kind, status: row.status })),
    selected, authorDraft, referenceImages, options }
}

export async function prepareMcpComicVisualSubjectRead(owner: Owner, args: Read) {
  await flushPendingEditsV1()
  const evidence = await db.transaction('r', subjectTables(), transaction => Dexie.waitFor(readSubjects(owner, args, transaction)))
  return { evidence, reviewHash: hashCanonicalValueInTransactionV1(evidence) }
}

function checkLocalDraft(saved: string | null, approved: unknown, current: unknown) {
  if (saved == null) return
  try {
    const json = canonicalStringify(JSON.parse(saved))
    if (json === canonicalStringify(current) || json === canonicalStringify(approved)) return
  } catch { /* Leave the original local draft available for the author. */ }
  throw conflict(new ProjectCopyText('/source_90a08eedbb64b100c3842355', 'Save the existing local author draft before changing this visual subject or its references.'))
}

async function readChange(owner: Owner, args: Edit, transaction: Transaction) {
  const root = await requireRoot(owner, args, transaction)
  if (root.status === 'complete') throw conflict(new ProjectCopyText('/source_fed401d90503c2aac9bd73b9', 'Reopen the comic before changing its visual subjects.'))
  const { change } = args
  const { scope } = owner
  const selected = change.subject ? await findSubject(owner, root, change.subject, transaction) : null
  const source = change.kind === 'save' ? await listSubjectOptions(owner, root, transaction) : undefined
  let draft: Parameters<typeof saveComicVisualSubject>[0]['draft'] | undefined
  if (change.kind === 'save') {
    const { sourceUnitKeys, ...fields } = change.draft
    if (selected && selected.stableKey !== fields.stableKey) throw conflict(new ProjectCopyText('/source_66d145cb299199538962f7a3', 'Keep the existing native subject key when editing its design.'))
    const sources = new Map(source!.sourceUnits.map(row => [row.sourceUnitKey, row.sourceUnitId]))
    if (new Set(sourceUnitKeys).size !== sourceUnitKeys.length || sourceUnitKeys.some(key => !sources.has(key))) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_2e1f53ecf90e1d8452675de2', 'Choose distinct source units from the current frozen comic source.'))
    }
    draft = { ...fields, sourceUnitIds: sourceUnitKeys.map(key => sources.get(key)!) }
  }
  const pages = selected ? await readComicRemovalPagesV1(scope, root.id, transaction) : new Map()
  const panels = selected ? await transaction.table<ComicPanel, number>(db.comicPanels.name).where('workId').equals(scope.workId)
    .filter(panel => pages.has(panel.pageId) && [...panel.continuityRefs, ...panel.subjectStates ?? []].some(ref => ref.subjectKey === selected.stableKey)).sortBy('id') : []
  const assets = selected ? await listSubjectAssets(owner, root, selected, transaction) : []
  const images = change.kind === 'delete' && assets.length ? await inspectComicMediaRemovalV1({ scope, adaptationProjectId: root.id,
    assetKeys: assets.map(asset => asset.stableKey) }, transaction) : null
  checkOwned(owner, panels)
  if (selected) {
    checkLocalDraft(await readComicAuthorDraft(scope, comicVisualSubjectDraftKeyV1(selected), transaction), draft, comicVisualSubjectDraftV1(selected))
  }
  if (change.kind === 'delete') {
    if ((panels.length || assets.length || selected?.selectedMediaAssetKey) && !change.clearReferences) {
      throw conflict(new ProjectCopyText('/source_1ae479fb6ba43899d03a621f', 'Explicitly allow clearing the bound comic panels and reference images before deleting this visual subject.'))
    }
    const affectedPanels = new Map([...panels, ...images?.panels ?? []].map(panel => [panel.id, panel]))
    for (const panel of affectedPanels.values()) {
      checkLocalDraft(await readComicAuthorDraft(scope, comicPanelDraftKeyV1(panel), transaction), panel, panel)
    }
  }
  const review = { selected, draft, panels, assets, images, source, clearReferences: change.kind === 'delete' && change.clearReferences === true }
  return { root, review, reviewHash: hashCanonicalValueInTransactionV1({ revision: root.revision, manifestHash: root.activeSourceManifestHash, review }) }
}

export async function prepareMcpComicVisualSubjectChange(owner: Owner, args: Edit) {
  await flushPendingEditsV1()
  return db.transaction('r', subjectTables(), transaction => Dexie.waitFor(readChange(owner, args, transaction)))
}

export async function recoverMcpComicVisualSubjectChange(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.comicVisualSubjectChange
  if (!proof || root.medium !== 'comic' || saved?.adaptationId !== root.id) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function changeMcpComicVisualSubject(owner: Owner, auth: McpAuthorization, args: Edit, approvalHash: string, operationId: string) {
  const stale = () => conflict(new ProjectCopyText('/source_ca647a2bab93ebc6d920b7dc', 'The visual subject or its comic references changed during author review.'))
  const before = await prepareMcpComicVisualSubjectChange(owner, args)
  if (before.reviewHash !== approvalHash) throw stale()
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_0646715f3c32dbcc7f99f9a7'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const { change } = args
  const approvalCheck = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await readChange(owner, args, transaction)).reviewHash !== approvalHash) throw stale()
    if (change.kind === 'save' && !change.subject && (await inspectAdaptationFreshness(before.root.id)).status !== 'unchanged') throw stale()
  }
  const writeProof = async (transaction: Transaction) => {
    const root = await readMcpAdaptationRoot(owner, transaction)
    const { selected, draft, panels, images, assets } = before.review
    if (root.id !== before.root.id || root.medium !== 'comic' || root.activeSourceManifestHash !== args.manifestHash
      || root.revision !== before.root.revision + (change.kind === 'save' ? 1 : 0)) throw stale()
    const key = draft?.stableKey ?? selected!.stableKey
    const actual = await transaction.table<ComicVisualSubject, number>(db.comicVisualSubjects.name)
      .where('[workId+stableKey]').equals([scope.workId, key]).first()
    if (change.kind === 'save' ? !actual?.id || actual.adaptationProjectId !== root.id || actual.projectId !== scope.projectId
      || (selected && actual.id !== selected.id) || actual.revision !== (selected?.revision ?? 0) + 1 : !!actual) {
      throw new ProjectCopyError('/source_9ba619d127a4e6661eb4f026', 'The native visual subject change could not be verified.')
    }
    const scopePanels = new Map([...panels, ...images?.panels ?? []].map(panel => [panel.id!, panel]))
    const savedPanels = await transaction.table<ComicPanel, number>(db.comicPanels.name).bulkGet(Array.from(scopePanels.keys()))
    const changedPanelIds = savedPanels.flatMap(row => row?.id && canonicalStringify(row) !== canonicalStringify(scopePanels.get(row.id)) ? [row.id] : [])
    const removedAssetKeys = change.kind === 'delete' ? assets.map(asset => asset.stableKey) : []
    const changedReferences = change.kind === 'delete' ? images?.references ?? [] : []
    const media = transaction.table<ComicMediaAsset, number>(db.comicMediaAssets.name)
    const remaining = await media.bulkGet(changedReferences.map(asset => asset.id!))
    const removedKeys = new Set(removedAssetKeys)
    if (change.kind === 'delete' && ((await media.bulkGet(assets.map(asset => asset.id!))).some(Boolean)
      || remaining.some(asset => !asset || asset.referenceAssetKeys.some(reference => removedKeys.has(reference)))
      || savedPanels.some(panel => !panel || [...panel.continuityRefs, ...panel.subjectStates ?? []].some(ref => ref.subjectKey === key)))) {
      throw new ProjectCopyError('/source_e056062806d77cee5d0a2034', 'The original comic subject references could not be verified.')
    }
    const clearedReferenceKeys = changedReferences.map(row => row.stableKey)
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changeCount: 1,
      changedRecords: 1 + changedPanelIds.length + removedAssetKeys.length + clearedReferenceKeys.length,
      postStateHash: hashCanonicalValueInTransactionV1({ root, actual, savedPanels, removedAssetKeys, remaining }),
      comicVisualSubjectChange: { adaptationId: root.id, adaptationRevision: root.revision, kind: change.kind, subjectKey: key,
        subjectId: actual?.id ?? selected!.id!, subjectRevision: actual?.revision ?? null, changedPanelIds, removedAssetKeys, clearedReferenceKeys },
    }, transaction)
  }
  const commit = { commitTables: subjectTables(), assertBeforeChange: (transaction: Transaction) => Dexie.waitFor(approvalCheck(transaction)),
    assertCommitAuthority: (transaction: Transaction) => Dexie.waitFor(writeProof(transaction)) }
  if (change.kind === 'save') {
    await saveComicVisualSubject({ scope, subjectId: change.subject?.subjectId, expectedRevision: change.subject?.revision, draft: before.review.draft! }, commit)
  } else await deleteComicVisualSubject({ scope, subjectId: change.subject.subjectId, clearReferences: change.clearReferences }, commit)
  const result = await recoverMcpComicVisualSubjectChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_d3a1d8707422dba57763f1b1', 'The native comic visual subject receipt could not be verified.')
  return result
}
