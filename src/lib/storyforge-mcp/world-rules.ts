import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { isWorldRulesCompositionActiveV1, useWorldRulesStore, type WorldRulesWriteAuthorityV1 } from '../../stores/world-rules'
import { hashCanonicalValueInTransactionV1 as fingerprint } from '../agent/run/hash'
import { buildWorldRulesManifest, estimateManifestTokens } from '../ai/world-rules-manifest'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { Project, WorkspaceScope } from '../types'
import { countFilledEntries, createEmptyProfile, type WorldRulesProfile } from '../types/world-rules'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import {
  applyWorldRulesChangeV1, createWorldRulesProfileV1, describeWorldRuleNodesV1, newWorldRuleNodeIdV1,
  readWorldRulesGroupV1, readWorldRulesHistoryV1, readWorldRulesProfilesV1, saveWorldRulesProfileV1,
  serializeWorldRulesContentV1, serializeWorldRulesDraftV1, worldRuleNodeRemovalV1, worldRulesContentV1,
  type WorldRulesChangeV1, type WorldRulesContentV1,
} from '../world-rules/authoring'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type ReadInput = McpToolArguments['storyforge_world_rules_read']
type ChangeInput = McpToolArguments['storyforge_world_rules_change'] | McpToolArguments['storyforge_world_rules_remove']
type DraftInput = McpToolArguments['storyforge_world_rules_draft_retry']
type ReviewAction = WorldRulesChangeV1['action'] | ReadInput['part'] | 'retry-draft' | 'discard-draft'
const rulesChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_0d54318d90e84a19984bf1ec', 'The original rules, their World partition, or the local draft changed. Read the current revision.'))
const rulesPath = (owner: Owner) => workPath(owner, 'world-rules')

export interface McpWorldRulesReview {
  action: ReviewAction
  group?: string
  title?: string
  recordId?: number
  before?: unknown
  after?: unknown
  affected?: { id: string; label: string }[]
}

async function readPartition(owner: Owner, worldGroupId?: number, transaction?: Transaction) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
  const { scope } = owner
  const project = transaction ? await transaction.table<Project, number>(db.projects.name).get(scope.projectId) : owner.project
  const groupId = worldGroupId ?? null
  if (!project || Boolean(project.enableMultiWorld) !== (groupId !== null)) throw mcpUnavailable()
  const group = await readWorldRulesGroupV1(scope, groupId, transaction).catch(() => { throw mcpUnavailable() })
  const profiles = await readWorldRulesProfilesV1(scope, groupId, transaction)
  if (profiles.length > 1) throw new McpActionError('conflict', new ProjectCopyText('/source_215fde4cf81b355aaf34790f', 'This World partition has more than one original rules profile.'))
  const [profile] = profiles
  const groupHash = fingerprint(group ?? null)
  return { groupId, groupHash, groupName: group?.name, profile, expectedRevision: profileRevision(groupId, groupHash, profile),
    content: worldRulesContentV1(profile ?? createEmptyProfile(scope.projectId)) }
}

function profileRevision(groupId: number | null, groupHash: string, profile?: WorldRulesProfile) {
  return fingerprint({ groupId, groupHash, profile: profile ?? null })
}

function currentRulesEditor(scope: WorkspaceScope, groupId: number | null) {
  const state = useWorldRulesStore.getState(), current = state.loadedScope
  if (current?.projectId !== scope.projectId || current.worldId !== scope.worldId || current.workId !== scope.workId
    || state.activeWorldGroupId !== groupId || !state.profile?.id) return undefined
  return { state, profile: { ...state.profile, id: state.profile.id } }
}

function getLocalDraft(scope: WorkspaceScope, groupId: number | null, allowRetryInProgress = false) {
  const editor = currentRulesEditor(scope, groupId)
  if (!editor || !editor.state.dirty || isWorldRulesCompositionActiveV1()
    || (!allowRetryInProgress && editor.state.pendingSaves > 0)) return undefined
  const content = serializeWorldRulesDraftV1(editor.state.loadedScope, editor.profile)
  return { ...editor, content, expectedRevision: fingerprint(content) }
}

function assertEditorIsReady(owner: Owner, groupId: number | null) {
  const active = currentRulesEditor(owner.scope, groupId)
  if (active && (active.state.dirty || active.state.pendingSaves || isWorldRulesCompositionActiveV1())) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_3ccc20debe3095c72e402aaa', 'The original rules editor has author input waiting to be saved or reviewed.'))
  }
}

export async function describeMcpWorldRules(owner: Owner, input: McpToolArguments['storyforge_world_rules_state']) {
  const part = await readPartition(owner, input.worldGroupId)
  const draft = getLocalDraft(owner.scope, part.groupId)
  return { recordId: part.profile?.id ?? null, worldGroupId: part.groupId, group: part.groupName ?? null,
    expectedRevision: part.expectedRevision, path: rulesPath(owner), filled: countFilledEntries(part.content.entries),
    nodes: describeWorldRuleNodesV1(part.content).map(node => ({ ...node, hasEntry: Object.prototype.hasOwnProperty.call(part.content.entries, node.id) })),
    draft: draft ? { expectedRevision: draft.expectedRevision, recordId: draft.profile.id } : null }
}

export async function prepareMcpWorldRulesRead(owner: Owner, input: ReadInput) {
  const partition = await readPartition(owner, input.worldGroupId)
  const { scope } = owner
  const review: McpWorldRulesReview = { action: input.part, group: partition.groupName, recordId: partition.profile?.id }
  let content: string, estimatedTokens: number | undefined
  const original = partition.profile
  if (input.part === 'draft') {
    const draft = getLocalDraft(scope, partition.groupId)
    if (!draft || draft.expectedRevision !== input.expectedRevision) throw rulesChanged()
    content = draft.content
    review.recordId = draft.profile.id
    review.before = draft.profile
  } else {
    if (partition.expectedRevision !== input.expectedRevision) throw rulesChanged()
    if (input.part === 'profile') {
      if (!original) throw mcpUnavailable()
      content = JSON.stringify(original, null, 2)
      review.before = original
    } else {
      const profile = original ?? { ...createEmptyProfile(scope.projectId), createdAt: 0, updatedAt: 0 }
      content = buildWorldRulesManifest(profile, await readWorldRulesHistoryV1(scope, input.worldGroupId))
      estimatedTokens = estimateManifestTokens(content)
      review.before = content
    }
  }
  return { review, content, estimatedTokens, expectedRevision: input.expectedRevision,
    approvalHash: fingerprint({ content, groupHash: partition.groupHash, profileRevision: partition.expectedRevision }),
    filename: input.part === 'manifest' ? 'storyforge-world-rules-manifest.txt'
      : input.part === 'profile' ? 'storyforge-world-rules.json' : 'storyforge-world-rules-draft.json' }
}

function changeReview(group: string | undefined, profileId: number | undefined, original: WorldRulesContentV1, next: WorldRulesContentV1,
  change: WorldRulesChangeV1, nodeId?: string): McpWorldRulesReview {
  const review: McpWorldRulesReview = { action: change.action, group, recordId: profileId }
  if (change.action === 'set-note') return { ...review, before: original.globalNote ?? '', after: next.globalNote ?? '' }
  const nodes = describeWorldRuleNodesV1(next)
  const title = nodes.find(node => node.id === nodeId)?.label ?? describeWorldRuleNodesV1(original).find(node => node.id === nodeId)?.label
  if (change.action === 'remove-node') {
    const affected = worldRuleNodeRemovalV1(original, change.nodeId)
    return { ...review, title, affected, before: affected.map(node => ({ node, entry: original.entries[node.id] })) }
  }
  const content = change.action === 'set-entry' || change.action === 'clear-entry' ? (rules: WorldRulesContentV1) => rules.entries[change.nodeId]
    : (rules: WorldRulesContentV1) => rules.customNodes.find(node => node.id === nodeId)
  return { ...review, title, before: content(original), after: content(next) }
}

export async function previewMcpWorldRulesChange(owner: Owner, input: ChangeInput, allocatedNodeId?: string, transaction?: Transaction) {
  const part = await readPartition(owner, input.worldGroupId, transaction)
  if (part.expectedRevision !== input.expectedRevision) throw rulesChanged()
  assertEditorIsReady(owner, part.groupId)
  const { change } = input
  const nodeId = 'nodeId' in change ? change.nodeId : change.action === 'add-node' ? allocatedNodeId ?? newWorldRuleNodeIdV1() : undefined
  let next: WorldRulesContentV1
  try { next = applyWorldRulesChangeV1(part.content, change, nodeId) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_e7b880044276c8c5de7e7053', 'Review the original rule dimension.')) }
  const review = changeReview(part.groupName, part.profile?.id, part.content, next, change, nodeId)
  return { ...part, review, next, nodeId, changed: serializeWorldRulesContentV1(part.content) !== serializeWorldRulesContentV1(next),
    approvalHash: fingerprint({ revision: part.expectedRevision, next, nodeId }) }
}

export async function recoverMcpWorldRulesChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.worldRulesChange
  if (!proof || !change) return undefined
  return { ...change, changed: true, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash, path: rulesPath(owner) }
}

function createRecoverySnapshot(owner: Owner, auth: McpAuthorization) {
  return useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_1801660eee0eec4364459f48'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
}

async function recordWorldRulesChange(owner: Owner, auth: McpAuthorization, snapshotId: number, operationId: string,
  action: ChangeInput['change']['action'] | 'retry-draft', actual: WorldRulesProfile, part: { groupId: number | null; groupHash: string },
  transaction: Transaction, nodeId?: string, removedNodeIds?: string[]) {
  if (!actual.id || (actual.worldGroupId ?? null) !== part.groupId) throw new ProjectCopyError('/source_bda97fdd717390fa5169fdb4', 'The original World rules record could not be verified.')
  await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changeCount: 1, changedRecords: 1,
    postStateHash: fingerprint(actual), worldRulesChange: { action, recordId: actual.id, worldGroupId: part.groupId,
      expectedRevision: profileRevision(part.groupId, part.groupHash, actual), nodeId, removedNodeIds } }, transaction)
}

export async function applyMcpWorldRulesChange(owner: Owner, auth: McpAuthorization, input: ChangeInput, operationId: string,
  approvalHash: string, allocatedNodeId?: string) {
  const preview = await previewMcpWorldRulesChange(owner, input, allocatedNodeId)
  if (preview.approvalHash !== approvalHash) throw rulesChanged()
  if (!preview.changed) return { changed: false, expectedRevision: preview.expectedRevision, recordId: preview.profile?.id ?? null, path: rulesPath(owner) }
  const { scope } = owner
  const snapshotId = await createRecoverySnapshot(owner, auth)
  const actual = await db.transaction('rw', scopeTransactionTables(db.worldRulesProfiles, db.worldGroups, db.snapshots), async transaction => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    await resolveScope({ scope }, transaction)
    const plan = await previewMcpWorldRulesChange(owner, input, allocatedNodeId, transaction)
    if (plan.approvalHash !== approvalHash) throw rulesChanged()
    const row = plan.profile?.id ? await saveWorldRulesProfileV1(scope, transaction, { ...plan.profile, id: plan.profile.id },
      serializeWorldRulesContentV1(plan.profile), plan.next) : await createWorldRulesProfileV1(scope, plan.groupId, transaction, plan.next)
    await recordWorldRulesChange(owner, auth, snapshotId, operationId, input.change.action, row, plan, transaction, plan.nodeId,
      plan.review.affected?.map(node => node.id))
    return row
  })
  await useWorldRulesStore.getState().acceptCommittedProfile(scope, actual).catch(() => undefined)
  const result = await recoverMcpWorldRulesChange(owner, operationId)
  if (result?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_904f01b20892c3ce8914c778', 'The original rules receipt could not be verified.')
  return result
}

export async function prepareMcpWorldRulesDraft(owner: Owner, input: DraftInput, action: 'retry-draft' | 'discard-draft', transaction?: Transaction) {
  const part = await readPartition(owner, input.worldGroupId, transaction)
  const draft = getLocalDraft(owner.scope, part.groupId, Boolean(transaction))
  if (!draft || input.expectedRevision !== draft.expectedRevision) throw rulesChanged()
  if (action === 'retry-draft' && part.profile?.id !== draft.profile.id) throw rulesChanged()
  const review: McpWorldRulesReview = { action, group: part.groupName, recordId: draft.profile.id,
    ...(action === 'retry-draft' ? { before: part.profile, after: draft.profile } : { before: draft.profile }) }
  return { ...part, draft, review, approvalHash: fingerprint({ revision: part.expectedRevision, draft: draft.expectedRevision }) }
}

export async function retryMcpWorldRulesDraft(owner: Owner, auth: McpAuthorization, input: DraftInput, operationId: string, approvalHash: string) {
  const draft = await prepareMcpWorldRulesDraft(owner, input, 'retry-draft')
  if (draft.approvalHash !== approvalHash) throw rulesChanged()
  const snapshotId = await createRecoverySnapshot(owner, auth)
  const authority: WorldRulesWriteAuthorityV1 = {
    async assertCurrent(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await prepareMcpWorldRulesDraft(owner, input, 'retry-draft', transaction)).approvalHash !== approvalHash) throw rulesChanged()
    },
    record: (actual, transaction) => recordWorldRulesChange(owner, auth, snapshotId, operationId, 'retry-draft', actual, draft, transaction),
  }
  await draft.draft.state._persist(draft.draft.profile, owner.scope, authority)
  const result = await recoverMcpWorldRulesChange(owner, operationId)
  if (result?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_73c5f1c6dda15881b71e970e', 'The original rules draft receipt could not be verified.')
  return result
}

export async function discardMcpWorldRulesDraft(owner: Owner, auth: McpAuthorization, input: DraftInput, approvalHash: string) {
  const plan = await prepareMcpWorldRulesDraft(owner, input, 'discard-draft')
  await assertWorkspaceCommitAuthority(auth)
  if (plan.approvalHash !== approvalHash || getLocalDraft(owner.scope, plan.groupId)?.expectedRevision !== input.expectedRevision) throw rulesChanged()
  auth.signal.throwIfAborted()
  plan.draft.state.discardDraft()
  if (currentRulesEditor(owner.scope, plan.groupId)) throw new ProjectCopyError('/source_6230ed33834967415a226615', 'The original local rules draft was not discarded.')
  return { recordId: plan.draft.profile.id, worldGroupId: plan.groupId, draft: null, path: rulesPath(owner) }
}
