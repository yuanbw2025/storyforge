import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { parseAiTownSettings, settingsFromAiTownDraft, type AiTownAuthoringDraftV1, type AiTownAuthoringSettingsV1 } from '../ai-town/authoring-contract'
import { checkAiTownSourceSelectionV1, createAiTownDraft, readAiTownDraft, saveAiTownDraft, saveAiTownSourceSelection,
  selectAiTownWorld, type AiTownDraftCommitAuthorityV1 } from '../ai-town/authoring-service'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import type { SnapshotAuthorEditReceiptV1, Work, WorldRelease } from '../types'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorldSourcePurposeCasV1, freezeWorldSourcePurposeV1, prepareWorldSourcePurposeCasV1, readWorldSourcePurposeDeclarationV1,
  revalidateWorldSourcePurposeV1, worldSourcePurposeTransactionTablesV1 } from '../world-engine/source-purpose'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, McpActionError,
  mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_town_authoring_read']
type Save = McpToolArguments['storyforge_town_authoring_save']
type SelectWorld = McpToolArguments['storyforge_town_authoring_world_select']
type SelectResources = McpToolArguments['storyforge_town_authoring_source_save']
type Summary = NonNullable<SnapshotAuthorEditReceiptV1['townDraftChange']>

export interface TownAuthoringConsent {
  title: string
  revision: number
  settings?: AiTownAuthoringSettingsV1
  source?: { label: string; hash: string; purposeHash: string; authorName?: string; license?: string; attribution?: string; warnings?: string[] }
  selection?: { label: string; selectedLabels: string[] }
}

const changed = () => new McpActionError('conflict', 'Read the current native town title and draft before confirming this change.')

export function checkMcpTownCreation(input: McpToolArguments['storyforge_workspace_create']) {
  if (!evaluateCurrentProductEntryV1('upper.ai-town').enterable) throw mcpUnavailable()
  if (input.description !== undefined || input.targetWordCount !== undefined || input.title.length > 200) {
    throw new McpActionError('invalid_input', 'Create a native town with its title, then save its own author settings.')
  }
}

export async function recoverMcpTownCreation(workspaceUid: string) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (!project?.id) return undefined
  const owner = await resolveWorkspaceOwnership(project.id)
  if (owner.work.kind !== 'ai-town') return undefined
  const draft = await readAiTownDraft(owner.scope)
  return { workspace: describeMcpWorkspace(owner), path: workPath(owner), draftId: draft.id }
}

export async function createMcpTownWorkspace(input: McpToolArguments['storyforge_workspace_create'], auth: McpAuthorization, workspaceUid: string) {
  checkMcpTownCreation(input)
  const result = await createAiTownDraft(input.title, undefined, { workspaceUid, assertCurrent: () => assertMcpAuthorization(auth) })
  assertMcpAuthorization(auth)
  const actual = await recoverMcpTownCreation(workspaceUid)
  if (!actual || actual.workspace.projectId !== result.scope.projectId) throw Error('The native town draft and work could not be verified.')
  return actual
}

async function summarizeDraft(draft: AiTownAuthoringDraftV1, title: string, transaction?: Transaction): Promise<Summary> {
  const { id, worldReleaseId, revision, suggestionKey, productionId, preparedRevision } = draft
  if (id == null) throw mcpUnavailable()
  const releases = transaction ? transaction.table<WorldRelease, number>(db.worldReleases.name) : db.worldReleases
  const release = worldReleaseId == null ? undefined : await releases.get(worldReleaseId)
  if (worldReleaseId != null && (!release || release.projectId !== draft.projectId || release.worldId !== draft.worldId ||
    (draft.sourcePurpose && draft.sourcePurpose.selectedRelease.releaseHash !== release.contentHash))) throw mcpUnavailable()
  const worldReleaseHash = release?.contentHash ?? null
  const sourcePurposeHash = draft.sourcePurpose?.evidenceHash ?? null
  const expectedRevision = await hashCanonicalValue({ id, title, revision, worldReleaseId, worldReleaseHash, sourcePurposeHash,
    suggestionKey, productionId, preparedRevision, settingsJson: draft.settingsJson, selectionJson: draft.selectionJson })
  return { draftId: id, title, revision, expectedRevision, worldReleaseId, worldReleaseHash, sourcePurposeHash, suggestionKey, productionId, preparedRevision }
}

export async function readMcpTownDraft(owner: Owner, reference?: Pick<Read, 'expectedRevision'>) {
  if (owner.work.kind !== 'ai-town' || !evaluateCurrentProductEntryV1('upper.ai-town').enterable) throw mcpUnavailable()
  const draft = await readAiTownDraft(owner.scope).catch(() => { throw mcpUnavailable() })
  const summary = await summarizeDraft(draft, owner.work.title)
  if (reference && summary.expectedRevision !== reference.expectedRevision) throw changed()
  const review: TownAuthoringConsent = { title: summary.title, revision: summary.revision }
  return { draft, summary, review }
}

export async function discloseMcpTownDraft(owner: Owner, input: Read) {
  const { draft, summary } = await readMcpTownDraft(owner, input)
  return { ...summary, settings: settingsFromAiTownDraft(draft), selection: draft.selectionJson ? JSON.parse(draft.selectionJson) as unknown : null }
}

export async function previewMcpTownDraftSave(owner: Owner, input: Save) {
  const current = await readMcpTownDraft(owner, input)
  let settings: AiTownAuthoringSettingsV1
  try { settings = parseAiTownSettings(input.settings) } catch {
    throw new McpActionError('invalid_input', 'The town settings do not pass the native S2 form validation.')
  }
  return { ...current, review: { ...current.review, title: input.title, settings } }
}

export async function recoverMcpTownDraftChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.townDraftChange
  if (proof && change && proof.receipt.postStateHash === change.expectedRevision) return { ...change, snapshotId: proof.snapshotId }
}

async function prepareMcpTownDraftCommit(owner: Owner, auth: McpAuthorization, baseline: Summary, operationId: string, changedRecords: number,
  source?: Awaited<ReturnType<typeof prepareWorldSourcePurposeCasV1>>) {
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '保存 AI 小镇方案前', 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: AiTownDraftCommitAuthorityV1 = {
    tables: [db.snapshots, db.worldReleases, ...(source ? worldSourcePurposeTransactionTablesV1() : [])],
    assertCurrent: async transaction => {
      if (source) await assertWorldSourcePurposeCasV1(source, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const work = await transaction.table<Work, number>(db.works.name).get(owner.scope.workId)
      const draft = await readAiTownDraft(owner.scope, transaction)
      if (!work || (await summarizeDraft(draft, work.title, transaction)).expectedRevision !== baseline.expectedRevision) throw changed()
    },
    record: async (draft, title, transaction) => {
      const actual = await summarizeDraft(draft, title, transaction)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: actual.expectedRevision,
        changedRecords, changeCount: 1, townDraftChange: actual }, transaction)
    },
  }
  return { snapshotId, authority }
}

async function readCommittedMcpTownDraft(auth: McpAuthorization, operationId: string, snapshotId: number) {
  const actual = await recoverMcpTownDraftChange(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId) throw Error('The native town draft receipt could not be verified.')
  return actual
}

export async function saveMcpTownDraft(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const current = await previewMcpTownDraftSave(owner, input)
  const { snapshotId, authority } = await prepareMcpTownDraftCommit(owner, auth, current.summary, operationId, 2)
  await saveAiTownDraft(owner.scope, current.draft.revision, current.review.settings, input.title,
    { expectedWorkTitle: current.summary.title, authority })
  return readCommittedMcpTownDraft(auth, operationId, snapshotId)
}

export async function previewMcpTownWorldSelection(owner: Owner, input: SelectWorld) {
  const current = await readMcpTownDraft(owner, input)
  const release = await db.worldReleases.get(input.releaseId)
  if (!release || release.contentHash !== input.releaseHash) throw mcpUnavailable()
  const proof = await freezeWorldSourcePurposeV1({ worldReleaseId: input.releaseId, expectedProjectId: release.projectId,
    expectedWorldId: release.worldId, purpose: 'ai-town', sourceDeclarationHash: input.sourceDeclarationHash }).catch(() => { throw mcpUnavailable() })
  const declaration = proof.origin.kind === 'declared' ? readWorldSourcePurposeDeclarationV1(proof.origin) : undefined
  const source = { label: release.label, hash: release.contentHash, purposeHash: proof.evidenceHash, authorName: declaration?.authorName,
    license: declaration?.license, attribution: declaration?.attribution, warnings: declaration?.contentWarnings }
  return { ...current, proof, review: { ...current.review, source } }
}

export async function selectMcpTownWorld(owner: Owner, auth: McpAuthorization, input: SelectWorld, operationId: string, purposeHash: string) {
  const current = await previewMcpTownWorldSelection(owner, input)
  if (current.proof.evidenceHash !== purposeHash) throw changed()
  const { snapshotId, authority } = await prepareMcpTownDraftCommit(owner, auth, current.summary, operationId, 1)
  await selectAiTownWorld(owner.scope, current.draft.revision, input.releaseId, input.sourceDeclarationHash, {
    assertSource: proof => {
      assertMcpAuthorization(auth)
      if (proof.evidenceHash !== current.proof.evidenceHash) throw changed()
    },
    draft: authority,
  })
  return readCommittedMcpTownDraft(auth, operationId, snapshotId)
}

async function requireMcpTownSource(owner: Owner, input: Read) {
  const current = await readMcpTownDraft(owner, input)
  const { worldReleaseId, worldReleaseHash } = current.summary
  if (!worldReleaseId || !worldReleaseHash) throw new McpActionError('conflict', 'Choose a frozen world for this town first.')
  await revalidateWorldSourcePurposeV1({ worldReleaseId, expectedProjectId: owner.scope.projectId, expectedWorldId: owner.scope.worldId,
    purpose: 'ai-town', proof: current.draft.sourcePurpose })
  return { ...current, worldReleaseId, worldReleaseHash }
}

export async function readMcpTownSourceChoices(owner: Owner, input: Read) {
  const current = await requireMcpTownSource(owner, input)
  const { consultProductProductionStartV1 } = await import('../product-production/service')
  const catalog = await consultProductProductionStartV1({ scope: owner.scope, worldReleaseId: current.worldReleaseId })
  if (catalog.worldContentHash !== current.worldReleaseHash) throw changed()
  return { current, catalog }
}

export async function previewMcpTownSourceSelection(owner: Owner, input: SelectResources) {
  const current = await requireMcpTownSource(owner, input)
  const { suggestion, selectedLabels } = await checkAiTownSourceSelectionV1(owner.scope, current.worldReleaseId, input.suggestionKey, input.selection)
    .catch(() => { throw new McpActionError('invalid_input', 'The choices are unavailable in this town’s frozen world source.') })
  return { ...current, review: { ...current.review, selection: { label: suggestion.title, selectedLabels } } }
}

export async function saveMcpTownSourceSelection(owner: Owner, auth: McpAuthorization, input: SelectResources, operationId: string) {
  const current = await previewMcpTownSourceSelection(owner, input)
  const source = await prepareWorldSourcePurposeCasV1({ worldReleaseId: current.worldReleaseId, expectedProjectId: owner.scope.projectId,
    expectedWorldId: owner.scope.worldId, purpose: 'ai-town', proof: current.draft.sourcePurpose })
  const { snapshotId, authority } = await prepareMcpTownDraftCommit(owner, auth, current.summary, operationId, 1, source)
  await saveAiTownSourceSelection(owner.scope, current.draft.revision, input.suggestionKey, input.selection, authority)
  return readCommittedMcpTownDraft(auth, operationId, snapshotId)
}
