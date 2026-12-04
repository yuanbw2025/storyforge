import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { parseAvgAuthoringSettingsV1, type AvgAuthoringDraftV1, type AvgAuthoringSettingsV1 } from '../avg/authoring-contract'
import { createAvgDraftV1, readAvgDraftV1, saveAvgDraftV1, selectAvgWorldV1, type AvgDraftCommitAuthorityV1 } from '../avg/draft-service'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import type { SnapshotAuthorEditReceiptV1, Work, WorldRelease } from '../types'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import { listLocalWorldReferenceChoicesV1 } from '../world-engine/reference-cache'
import { freezeWorldSourcePurposeV1, readWorldSourcePurposeDeclarationV1 } from '../world-engine/source-purpose'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, McpActionError,
  mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_avg_authoring_read']
type Save = McpToolArguments['storyforge_avg_authoring_save']
type Choices = McpToolArguments['storyforge_avg_authoring_world_choices']
type Select = McpToolArguments['storyforge_avg_authoring_world_select']
type Summary = NonNullable<SnapshotAuthorEditReceiptV1['avgDraftChange']>

export interface AvgAuthoringConsent {
  title: string
  revision: number
  settings?: AvgAuthoringSettingsV1
  choices?: { labels: string[]; hash: string }
  source?: { label: string; hash: string; purposeHash: string; authorName?: string; license?: string; attribution?: string; warnings?: string[] }
}

const changed = () => new McpActionError('conflict', 'Read the current native AVG draft or frozen world selection before confirming.')

export function checkMcpAvgCreation(input: McpToolArguments['storyforge_workspace_create']) {
  if (!evaluateCurrentProductEntryV1('upper.avg').enterable) throw mcpUnavailable()
  if (input.description !== undefined || input.targetWordCount !== undefined || input.title.length > 200) {
    throw new McpActionError('invalid_input', 'Create the native AVG Work with its title, then save its own planning form.')
  }
}

export async function recoverMcpAvgCreation(workspaceUid: string) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (project?.id == null) return undefined
  const owner = await resolveWorkspaceOwnership(project.id)
  if (owner.work.kind !== 'avg') return undefined
  const draft = await readAvgDraftV1(owner.scope)
  return { workspace: describeMcpWorkspace(owner), path: workPath(owner), draftId: draft.id }
}

export async function createMcpAvgWorkspace(input: McpToolArguments['storyforge_workspace_create'], auth: McpAuthorization, workspaceUid: string) {
  checkMcpAvgCreation(input)
  const result = await createAvgDraftV1(input.title, undefined, { workspaceUid, assertCurrent: () => assertMcpAuthorization(auth) })
  assertMcpAuthorization(auth)
  const actual = await recoverMcpAvgCreation(workspaceUid)
  if (!actual || actual.workspace.projectId !== result.scope.projectId) throw new Error('The original AVG Work and draft could not be verified.')
  return actual
}

async function summarizeDraft(draft: AvgAuthoringDraftV1, title: string, transaction?: Transaction): Promise<Summary> {
  const { id: draftId, worldReleaseId, revision, productionId } = draft
  if (draftId == null) throw mcpUnavailable()
  const releases = transaction ? transaction.table<WorldRelease, number>(db.worldReleases.name) : db.worldReleases
  const release = worldReleaseId == null ? undefined : await releases.get(worldReleaseId)
  if (worldReleaseId != null && (!release || release.projectId !== draft.projectId || release.worldId !== draft.worldId ||
    (draft.sourcePurpose && release.contentHash !== draft.sourcePurpose.selectedRelease.releaseHash))) throw mcpUnavailable()
  const worldReleaseHash = release?.contentHash ?? null
  const sourcePurposeHash = draft.sourcePurpose?.evidenceHash ?? null
  const expectedRevision = await hashCanonicalValue({ draft, title, worldReleaseHash })
  return { draftId, title, revision, expectedRevision, productionId, worldReleaseId, worldReleaseHash, sourcePurposeHash }
}

export async function readMcpAvgDraft(owner: Owner, input?: Pick<Read, 'expectedRevision'>) {
  if (owner.work.kind !== 'avg' || !evaluateCurrentProductEntryV1('upper.avg').enterable) throw mcpUnavailable()
  const draft = await readAvgDraftV1(owner.scope).catch(() => { throw mcpUnavailable() })
  const summary = await summarizeDraft(draft, owner.work.title)
  if (input && summary.expectedRevision !== input.expectedRevision) throw changed()
  const review: AvgAuthoringConsent = { title: summary.title, revision: summary.revision }
  return { draft, summary, review }
}

export async function discloseMcpAvgDraft(owner: Owner, input: Read) {
  const { draft, summary } = await readMcpAvgDraft(owner, input)
  return { ...summary, settings: parseAvgAuthoringSettingsV1(JSON.parse(draft.settingsJson)) }
}

export async function previewMcpAvgDraftSave(owner: Owner, input: Save) {
  const current = await readMcpAvgDraft(owner, input)
  const settings = parseAvgAuthoringSettingsV1(input.settings)
  return { ...current, review: { ...current.review, title: input.title, settings } }
}

export async function readMcpAvgWorldChoices(owner: Owner, input: Choices) {
  const current = await readMcpAvgDraft(owner, input)
  const all = await listLocalWorldReferenceChoicesV1({ purpose: 'avg', narrativeProductType: 'avg' })
  const offset = input.beforeChoiceKey === undefined ? 0 : all.findIndex(choice => choice.choiceKey === input.beforeChoiceKey) + 1
  if (input.beforeChoiceKey !== undefined && offset === 0) throw mcpUnavailable()
  const choices = all.slice(offset, offset + 40)
  const page = { choices, nextBeforeChoiceKey: all.length > offset + choices.length ? choices.at(-1)?.choiceKey ?? null : null }
  return { page, review: { ...current.review, choices: { labels: choices.map(choice => choice.label), hash: await hashCanonicalValue(page) } } }
}

export async function previewMcpAvgWorldSelection(owner: Owner, input: Select) {
  const current = await readMcpAvgDraft(owner, input)
  const release = await db.worldReleases.get(input.releaseId)
  if (!release || release.contentHash !== input.releaseHash) throw mcpUnavailable()
  const proof = await freezeWorldSourcePurposeV1({ worldReleaseId: input.releaseId, expectedProjectId: release.projectId,
    expectedWorldId: release.worldId, purpose: 'avg', sourceDeclarationHash: input.sourceDeclarationHash }).catch(() => { throw mcpUnavailable() })
  const declaration = proof.origin.kind === 'declared' ? readWorldSourcePurposeDeclarationV1(proof.origin) : undefined
  const source = { label: release.label, hash: release.contentHash, purposeHash: proof.evidenceHash, authorName: declaration?.authorName,
    license: declaration?.license, attribution: declaration?.attribution, warnings: declaration?.contentWarnings }
  return { ...current, review: { ...current.review, source } }
}

export async function recoverMcpAvgDraftChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const actual = proof?.receipt.avgDraftChange
  if (proof && actual && proof.receipt.postStateHash === actual.expectedRevision) return { ...actual, snapshotId: proof.snapshotId }
}

async function prepareDraftCommit(owner: Owner, auth: McpAuthorization, baseline: Summary, operationId: string, changedRecords: number) {
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, '保存 AVG 方案前', 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: AvgDraftCommitAuthorityV1 = {
    tables: [db.snapshots, db.worldReleases],
    verify: async transaction => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      const work = await transaction.table<Work, number>(db.works.name).get(owner.scope.workId)
      const draft = await readAvgDraftV1(owner.scope, transaction)
      if (!work || (await summarizeDraft(draft, work.title, transaction)).expectedRevision !== baseline.expectedRevision) throw changed()
    },
    record: async (draft, title, transaction) => {
      const actual = await summarizeDraft(draft, title, transaction)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: actual.expectedRevision,
        changedRecords, changeCount: 1, avgDraftChange: actual }, transaction)
    },
  }
  return { authority, snapshotId }
}

async function readCommittedDraft(auth: McpAuthorization, operationId: string, snapshotId: number) {
  const actual = await recoverMcpAvgDraftChange(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId) throw new Error('The original AVG authoring receipt could not be verified.')
  return actual
}

export async function saveMcpAvgDraft(owner: Owner, auth: McpAuthorization, input: Save, operationId: string) {
  const current = await previewMcpAvgDraftSave(owner, input)
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, current.summary, operationId, 2)
  await saveAvgDraftV1(owner.scope, current.draft.revision, current.review.settings, input.title, authority)
  return readCommittedDraft(auth, operationId, snapshotId)
}

export async function selectMcpAvgWorld(owner: Owner, auth: McpAuthorization, input: Select, operationId: string, purposeHash: string) {
  const current = await previewMcpAvgWorldSelection(owner, input)
  if (current.review.source.purposeHash !== purposeHash) throw changed()
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, current.summary, operationId, 1)
  await selectAvgWorldV1(owner.scope, current.draft.revision, input.releaseId, input.sourceDeclarationHash, {
    assertSource: proof => {
      assertMcpAuthorization(auth)
      if (proof.evidenceHash !== purposeHash) throw changed()
    },
    draft: authority,
  })
  return readCommittedDraft(auth, operationId, snapshotId)
}
