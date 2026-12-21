import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useCharacterDrivenPlanStore, type CharacterDrivenPlanWriteAuthorityV1 } from '../../stores/character-driven-plan'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { fillCharacterDrivenArcV1, makeCharacterDrivenArcV1 } from '../authoring/character-driven-input-save'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { adoptCharacterDrivenVolumes, readCharacterDrivenAdoptionGroupV1, type CharacterDrivenAdoptionResult } from '../story-planning/character-driven-adoption'
import type { Character, CharacterDrivenPlan, CharacterDrivenPlanArc, OutlineNode, Work } from '../types'
import { parseCharacterDrivenPlanArcs, parseCharacterDrivenPlotVolumes, stringifyCharacterDrivenPlanArcs } from '../types/character-driven-plan'
import { previewRegisteredReferenceCascade } from '../workspace/lifecycle'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_work_character_driven_read']
type Edit = McpToolArguments['storyforge_work_character_driven_change']['change']
type Mutation = Edit | { action: 'remove-plan'; planId: number } | { action: 'adopt-volumes'; planId: number; volumeIndexes: number[] }
type Input = { expectedRevision: string; change: Mutation }
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_1858b3ba40bf55ec18b74667', 'The original character-driven plan or its native references changed.'))
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const planPath = (owner: Owner) => workPath(owner, 'character-driven-plot')

export interface McpCharacterDrivenReview {
  action: Mutation['action'] | 'read' | 'generate' | 'candidate-read' | 'response-read' | 'revise-candidate' | 'adopt-candidate' | 'reject-candidate'
    | 'analyze-revision' | 'read-revision' | 'copy-revision' | 'apply-revision' | 'reject-revision'
  title?: string
  before?: object
  after?: object
  originalText?: string
  proposedText?: string
  affected?: { id: number; title: string }[]
}

export function assertMcpCharacterDrivenOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

async function ownedPlans(owner: Owner, transaction?: Transaction) {
  const { scope } = owner
  if (!transaction) return readOwnedRows<CharacterDrivenPlan>(scope, 'characterDrivenPlans', { owner: 'work' })
  const rows = await transaction.table<CharacterDrivenPlan, number>('characterDrivenPlans').where('projectId').equals(scope.projectId).toArray()
  const owned = await Promise.all(rows.map(row => assertRecordInScope(scope, 'characterDrivenPlans', row, { owner: 'work' })))
  return rows.filter((_, index) => owned[index])
}

async function readRoster(owner: Owner, transaction?: Transaction) {
  const plans = (await ownedPlans(owner, transaction)).sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
  const works = transaction ? transaction.table<Work, number>('works') : db.works
  const work = await works.get(owner.scope.workId)
  if (!work || work.projectId !== owner.scope.projectId || work.worldId !== owner.scope.worldId) throw mcpUnavailable()
  const activePlanId = work.activeCharacterDrivenPlanId ?? null
  return { plans, activePlanId, expectedRevision: hash({ activePlanId, plans }) }
}

export async function readMcpCharacterDrivenPlan(owner: Owner, id: number, transaction?: Transaction) {
  const table = transaction ? transaction.table<CharacterDrivenPlan, number>('characterDrivenPlans') : db.characterDrivenPlans
  const row = await table.get(id)
  if (!row || !await assertRecordInScope(owner.scope, 'characterDrivenPlans', row, { owner: 'work' })) throw mcpUnavailable()
  return { ...row, id }
}

export async function describeMcpCharacterDrivenPlans(owner: Owner) {
  assertMcpCharacterDrivenOwner(owner)
  const { plans, activePlanId, expectedRevision } = await readRoster(owner)
  const characters = (await readOwnedRows<Character>(owner.scope, 'characters', { owner: 'world' }))
    .filter(character => character.roleWeight === 'main' || character.roleWeight === 'secondary')
    .map(({ id, name, roleWeight }) => ({ id, name, roleWeight }))
  return { activePlanId, expectedRevision, path: planPath(owner), characters,
    plans: plans.map(row => ({ planId: row.id, title: row.name, parentPlanId: row.parentPlanId, version: row.version,
      status: row.status, expectedRevision: hash(row) })) }
}

export async function prepareMcpCharacterDrivenRead(owner: Owner, input: Read) {
  assertMcpCharacterDrivenOwner(owner)
  const plan = await readMcpCharacterDrivenPlan(owner, input.planId)
  if (hash(plan) !== input.expectedRevision) throw changed()
  const review: McpCharacterDrivenReview = { action: 'read', title: plan.name, before: plan }
  return { review, content: JSON.stringify(plan, null, 2) }
}

type InputEdit = Extract<Edit, { action: 'set-note' | 'add-character' | 'fill-arc' | 'remove-arc' | 'set-arc' }>

async function readInputChange(owner: Owner, plan: CharacterDrivenPlan, change: InputEdit, transaction?: Transaction) {
  const arcs = parseCharacterDrivenPlanArcs(plan.arcs)
  const arc = 'arcIndex' in change ? arcs[change.arcIndex] : undefined
  if ('arcIndex' in change && !arc) throw invalid(new ProjectCopyText('/source_1b5a43090f68735224c55714', 'Select the position of an existing author arc.'))
  const recordId = change.action === 'add-character' ? change.characterId : change.action === 'fill-arc' ? arc?.characterId : undefined
  let character: Character | undefined
  if (recordId != null) {
    character = await (transaction ? transaction.table<Character, number>('characters') : db.characters).get(recordId)
    if (!await assertRecordInScope(owner.scope, 'characters', character, { owner: 'world' })) throw mcpUnavailable()
  }
  let nextArcs: CharacterDrivenPlanArc[] = arcs
  if (change.action === 'add-character') {
    if (!character || (character.roleWeight !== 'main' && character.roleWeight !== 'secondary') || arcs.some(row => row.characterId === recordId)) {
      throw invalid(new ProjectCopyText('/source_d4491c76a66b888ae7e9d3f3', 'Select an available main or secondary character in the original World.'))
    }
    nextArcs = [...arcs, makeCharacterDrivenArcV1(character)]
  } else if (change.action === 'fill-arc') {
    if (!character) throw invalid(new ProjectCopyText('/source_62e261da847c5ea352ea18e3', 'The original character for this arc is missing.'))
    nextArcs = arcs.map((row, index) => index === change.arcIndex ? fillCharacterDrivenArcV1(row, character!) : row)
  } else if (change.action === 'remove-arc') nextArcs = arcs.filter((_, index) => index !== change.arcIndex)
  else if (change.action === 'set-arc') nextArcs = arcs.map((row, index) => index === change.arcIndex ? { ...row, ...change.fields } : row)
  const userHint = change.action === 'set-note' ? change.note : plan.userHint
  return { original: { arcs, userHint: plan.userHint }, next: { arcs: nextArcs, userHint }, character,
    unchanged: stringifyCharacterDrivenPlanArcs(nextArcs) === stringifyCharacterDrivenPlanArcs(arcs) && userHint === plan.userHint }
}

export async function previewMcpCharacterDrivenChange(owner: Owner, input: Input, transaction?: Transaction) {
  assertMcpCharacterDrivenOwner(owner)
  const { scope } = owner, { change } = input
  const rosterChange = change.action === 'create' || change.action === 'set-active'
  const plan = 'planId' in change && change.planId !== null ? await readMcpCharacterDrivenPlan(owner, change.planId, transaction) : undefined
  const roster = rosterChange ? await readRoster(owner, transaction) : undefined
  if ((roster ? roster.expectedRevision : hash(plan)) !== input.expectedRevision) throw changed()
  const review: McpCharacterDrivenReview = { action: change.action, title: plan?.name }
  let originalInputs: Awaited<ReturnType<typeof readInputChange>> | undefined
  let references: Awaited<ReturnType<typeof previewRegisteredReferenceCascade>> | undefined
  let outline: OutlineNode[] | undefined
  let groupId: number | null | undefined
  let unchanged = false
  switch (change.action) {
    case 'create': {
      if (change.name !== undefined && !change.name.trim()) throw invalid(new ProjectCopyText('/source_9d298eaec532029fff4abb90', 'Enter a plan name.'))
      review.title = change.name?.trim() || getProjectCopy().text('/source_3e751f9081d05ce1b8d7803a', { p0: roster!.plans.length + 1 })
      break
    }
    case 'copy': review.before = plan; break
    case 'rename':
      if (!change.name.trim()) throw invalid(new ProjectCopyText('/source_9d298eaec532029fff4abb90', 'Enter a plan name.'))
      review.before = { name: plan!.name }
      review.after = { name: change.name.trim() }
      unchanged = plan!.name === change.name.trim()
      break
    case 'set-active':
      review.before = { activePlanId: roster!.activePlanId }
      review.after = { activePlanId: change.planId }
      unchanged = roster!.activePlanId === change.planId
      break
    case 'remove-plan': {
      references = await previewRegisteredReferenceCascade('characterDrivenPlans', change.planId, transaction)
      for (const dep of references) {
        if (dep.table === 'works' ? dep.key !== scope.workId : !await assertRecordInScope(scope, dep.table, dep.row)) throw changed()
      }
      review.before = plan
      review.affected = references.map(dep => ({ id: dep.key, title: String(dep.row.name ?? dep.row.title ?? dep.table) }))
      break
    }
    case 'adopt-volumes': {
      if (plan?.status !== 'generated') throw changed()
      const volumes = parseCharacterDrivenPlotVolumes(plan.generatedVolumes)
      if (new Set(change.volumeIndexes).size !== change.volumeIndexes.length || change.volumeIndexes.some(index => !volumes[index])) {
        throw invalid(new ProjectCopyText('/source_3fee0b3e5cc1ee23ada83c67', 'Select distinct indexes from the original generated volumes.'))
      }
      groupId = await readCharacterDrivenAdoptionGroupV1(scope, transaction)
      const rows = transaction ? await readWorkContentRevisionRowsInTransactionV1<OutlineNode>(transaction, scope, 'outlineNodes', { owner: 'work' })
        : await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
      outline = rows.sort((a, b) => (a.id ?? 0) - (b.id ?? 0))
      review.after = { worldGroupId: groupId, volumes: [...change.volumeIndexes].sort((a, b) => a - b).map(index => volumes[index]) }
      break
    }
    default:
      originalInputs = await readInputChange(owner, plan!, change, transaction)
      review.before = originalInputs.original
      review.after = originalInputs.next
      unchanged = originalInputs.unchanged
  }
  return { review, plan, originalInputs, references, unchanged,
    approvalHash: hash({ expectedRevision: input.expectedRevision, change, review, sources: originalInputs?.character, outline, groupId, references }) }
}

export async function recoverMcpCharacterDrivenChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.characterDrivenChange
  if (!proof || !change) return undefined
  return { ...change, changed: true, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash, path: planPath(owner) }
}

export async function applyMcpCharacterDrivenChange(owner: Owner, auth: McpAuthorization, input: Input, operationId: string, approvalHash: string) {
  const plan = await previewMcpCharacterDrivenChange(owner, input)
  if (plan.approvalHash !== approvalHash) throw changed()
  if (plan.unchanged) return { changed: false, expectedRevision: input.expectedRevision, path: planPath(owner) }
  const { scope } = owner, { change } = input
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_a7248f7f993c93c45cda3afb'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: CharacterDrivenPlanWriteAuthorityV1 = {
    scope,
    async assertCurrent(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await previewMcpCharacterDrivenChange(owner, input, transaction)).approvalHash !== approvalHash) throw changed()
    },
    record: (recordId, transaction) => record(recordId, transaction),
  }
  async function record(recordId: number | null, transaction: Transaction, adopted?: CharacterDrivenAdoptionResult) {
    const { activePlanId, plans, expectedRevision } = await readRoster(owner, transaction)
    const actual = plans.find(row => row.id === recordId)
    if (change.action === 'remove-plan' ? actual !== undefined : recordId !== null && !actual) throw new ProjectCopyError('/source_9c9e7582f26cbac9b88926d0', '无法核对角色驱动方案的正式后态。')
    if (change.action === 'set-active' && activePlanId !== change.planId) throw new ProjectCopyError('/source_f94adf2b661d9f6c4cbfa59b', '无法核对原作品当前的角色驱动方案。')
    const detachedPlanIds = plan.references?.filter(ref => ref.table === 'characterDrivenPlans').map(ref => ref.key)
    if (change.action === 'remove-plan' && (activePlanId === change.planId || plans.some(row => row.parentPlanId === change.planId))) {
      throw new ProjectCopyError('/source_e4de6bb4ff398f10fd620602', '原方案关联仍然存在。')
    }
    const outline = transaction.storeNames.includes('outlineNodes') && adopted
      ? await transaction.table<OutlineNode, number>('outlineNodes').bulkGet([...adopted.volumeIds, ...adopted.chapterIds]) : undefined
    if (outline && (actual?.status !== 'adopted' || (await Promise.all(outline.map(row => assertRecordInScope(scope, 'outlineNodes', row, { owner: 'work' })))).some(owned => !owned))) {
      throw new ProjectCopyError('/source_25aafb62fce1795885ef41ef', '无法核对原角色驱动卷章及方案状态。')
    }
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changeCount: 1, changedRecords: 1 + (outline?.length ?? 0) + (detachedPlanIds?.length ?? 0),
      postStateHash: hash({ actual, activePlanId, outline, detachedPlanIds }), characterDrivenChange: {
        action: change.action, recordId, activePlanId, expectedRevision: actual ? hash(actual) : expectedRevision, detachedPlanIds, ...adopted,
      } }, transaction)
  }
  const store = useCharacterDrivenPlanStore.getState()
  switch (change.action) {
    case 'create': await store.createPlan(scope.projectId, change.name, authority); break
    case 'copy': await store.copyAsNewVersion(change.planId, authority); break
    case 'rename': await store.renamePlan(change.planId, change.name, authority); break
    case 'set-active': await store.setActivePlan(scope.projectId, change.planId, authority); break
    case 'remove-plan': await store.deletePlan(change.planId, authority); break
    case 'adopt-volumes': {
      await adoptCharacterDrivenVolumes({ projectId: scope.projectId, scope,
        selection: { id: change.planId, original: plan.plan!.generatedVolumes, indexes: change.volumeIndexes },
        authority: { assertCurrent: authority.assertCurrent, record: (adopted, transaction) => record(change.planId, transaction, adopted) } })
      const loadedScope = store.loadedScope
      if (loadedScope?.projectId === scope.projectId && loadedScope.worldId === scope.worldId && loadedScope.workId === scope.workId) await store.loadAll(scope)
      break
    }
    default: await store.saveInputs(change.planId, plan.originalInputs!.next, { scope, expected: plan.plan! }, authority)
  }
  const result = await recoverMcpCharacterDrivenChange(owner, operationId)
  if (result?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_56aace827121ff471e10238b', 'The original character-driven receipt could not be verified.')
  return result
}
