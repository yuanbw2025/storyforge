import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { adaptationBriefTransactionTablesV1, inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { motionManualDraftKeyV1, readMotionAuthorDraft } from '../motion-drama/author-drafts'
import { parseMotionDramaCandidatePayloadV1 } from '../motion-drama/contracts'
import { motionStageDraft } from '../motion-drama/editing'
import { adoptMotionDramaCandidateV1, motionDramaDraftTransactionTablesV1, readMotionDramaDraftV1,
  requireMotionDramaRootsV1, type MotionDramaDraftSnapshotV1 } from '../motion-drama/service'
import { MOTION_DRAMA_PROMPT_STAGES_V1, type AdaptationSourceUnit, type AgentRunRecord, type MotionDramaPromptStageV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_motion_manual_read']
type Save = McpToolArguments['storyforge_motion_manual_save']
type Stage = MotionDramaPromptStageV1

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function planningTables() {
  return scopeTransactionTables(...motionDramaDraftTransactionTablesV1(), ...adaptationBriefTransactionTablesV1(),
    db.agentConversations, db.agentEvents, db.agentRuns, db.snapshots)
}

function verifyOwner(owner: Owner, rows: readonly { id?: number; projectId: number; workId: number }[]) {
  if (rows.some(row => row.id == null || row.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId)) throw mcpUnavailable()
}

function episodeDraft(studio: MotionDramaDraftSnapshotV1) {
  const n = studio.production.currentEpisodeNumber
  const episode = studio.episodes.find(row => row.episodeNumber === n)
  const scenes = studio.scenes.filter(row => row.episodeNumber === n)
  const shots = studio.shots.filter(row => row.episodeNumber === n)
  const keys = new Set(shots.map(shot => shot.stableKey))
  return { episode, scenes, shots, shotReferences: studio.shotReferences.filter(reference => keys.has(reference.shotKey)),
    promptPacks: studio.promptPacks.filter(pack => pack.episodeNumber === n), reviewIssues: studio.reviewIssues.filter(issue => issue.episodeNumber === n) }
}

function selectedRecords(studio: MotionDramaDraftSnapshotV1, stage: Stage) {
  const selected = episodeDraft(studio)
  switch (stage) {
    case 'series-bible': return studio.seriesBibleRecord ? [studio.seriesBibleRecord] : []
    case 'asset-bible': return studio.assets
    case 'episode-outline': return selected.episode ? [selected.episode] : []
    case 'episode-script': return selected.scenes
    case 'shot-design': case 'image-prompts': case 'video-prompts': return selected.shots
    case 'quality-review': return selected.reviewIssues
  }
}

function nativeEffects(studio: MotionDramaDraftSnapshotV1, stage: Stage): Partial<Pick<ReturnType<typeof episodeDraft>,
  'scenes' | 'shots' | 'shotReferences' | 'reviewIssues'>> & { packs?: MotionDramaDraftSnapshotV1['promptPacks'] } {
  const { scenes, shots, shotReferences, promptPacks, reviewIssues } = episodeDraft(studio)
  if (stage === 'series-bible' || stage === 'asset-bible') return { packs: studio.promptPacks }
  if (stage === 'image-prompts' || stage === 'video-prompts') return { packs: promptPacks }
  if (stage === 'quality-review') return { reviewIssues }
  return { ...(stage !== 'shot-design' && { scenes }), shots, shotReferences, packs: promptPacks, reviewIssues }
}

async function readNativeStage(owner: Owner, args: Read, transaction: Transaction) {
  const studio = await readMotionDramaDraftV1(owner.scope, transaction)
  const { production, adaptation } = studio
  if (studio.work.id !== owner.scope.workId || studio.scope.worldId !== owner.scope.worldId || adaptation.medium !== 'motion-drama') throw mcpUnavailable()
  if (production.revision !== args.productionRevision || adaptation.revision !== args.adaptationRevision
    || adaptation.activeSourceManifestHash !== args.manifestHash || production.currentEpisodeNumber !== args.episodeNumber) {
    throw conflict(new ProjectCopyText('/source_52ad879dd7c5210059b2a36b', 'Read the current motion-drama revisions, frozen source and selected episode before working on the native stage.'))
  }
  const units = await transaction.table<AdaptationSourceUnit, number>(db.adaptationSourceUnits.name)
    .where('[adaptationProjectId+manifestVersion]').equals([production.adaptationProjectId, adaptation.activeSourceManifestVersion]).sortBy('order')
  const records = selectedRecords(studio, args.stage)
  const effects = nativeEffects(studio, args.stage)
  verifyOwner(owner, [...units, ...records, ...Object.values(effects).flat()])
  const editable = motionStageDraft(studio, args.stage, units.map(row => row.sourceUnitKey))
  const draftKey = motionManualDraftKeyV1(args.stage, args.episodeNumber, production.revision)
  const authorDraft = await readMotionAuthorDraft(owner.scope, draftKey, transaction)
  const counts = Object.fromEntries(Object.entries(effects).map(([name, rows]) => [name, rows.length]))
  const result = { productionId: production.id, adaptationId: production.adaptationProjectId, productionRevision: production.revision,
    adaptationRevision: adaptation.revision, episodeNumber: args.episodeNumber, phase: production.phase, stage: args.stage,
    manifestHash: adaptation.activeSourceManifestHash, sourceCoverage: adaptation.sourceCoverage, editable, records, authorDraft, affectedRecords: counts }
  return { studio, result, effects }
}

function isSave(args: Read | Save): args is Save { return 'authorPayload' in args }

async function checkAuthorDrafts(owner: Owner, args: Save, current: Awaited<ReturnType<typeof readNativeStage>>, proposal: unknown, transaction: Transaction) {
  const saved = current.result.authorDraft
  if (saved != null) {
    let pending: unknown
    try { pending = JSON.parse(saved) } catch { throw conflict(new ProjectCopyText('/source_94923969cd58348af591c472', 'Repair the local author draft in StoryForge before saving this stage.')) }
    if (canonicalStringify(pending) !== canonicalStringify(proposal) && canonicalStringify(pending) !== canonicalStringify(current.result.editable)) {
      throw conflict(new ProjectCopyText('/source_dcbd5b2bdeeb58e6d40833a0', 'Save the open local motion-drama draft in StoryForge or submit its exact content.'))
    }
  }
  const others = await Promise.all(MOTION_DRAMA_PROMPT_STAGES_V1.filter(stage => stage !== args.stage).map(async stage => {
    const key = motionManualDraftKeyV1(stage, args.episodeNumber, args.productionRevision)
    return readMotionAuthorDraft(owner.scope, key, transaction)
  }))
  if (others.some(draft => draft != null)) throw conflict(new ProjectCopyText('/source_0e581cd06a80e9ec9a49f3e8', 'Save the other open manual draft before starting a new production revision.'))
}

async function prepareReview(owner: Owner, args: Read | Save, transaction: Transaction) {
  const current = await readNativeStage(owner, args, transaction)
  let proposed: unknown
  const requiresReplacement = (current.effects.scenes?.length ?? 0) + (current.effects.shots?.length ?? 0)
    + (current.effects.shotReferences?.length ?? 0) > 0
  if (isSave(args)) {
    if (current.result.sourceCoverage !== 'full-text') throw conflict(new ProjectCopyText('/source_0f7934922768c49775d9d03f', 'Confirm the full novel source in StoryForge before saving motion-drama stages.'))
    try { proposed = parseMotionDramaCandidatePayloadV1(args.stage, JSON.parse(args.authorPayload)) }
    catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_8e2f6e145398fd74687b84a5', 'Supply a valid native JSON draft.')) }
    if (requiresReplacement && !args.allowReplaceDownstream) throw conflict(new ProjectCopyText('/source_2f6e5dc58faf1f584408b09d', 'Explicitly allow replacing the affected downstream scenes, shots or references before author review.'))
    const active = await transaction.table<AgentRunRecord, number>(db.agentRuns.name).where('workId').equals(owner.scope.workId)
      .filter(run => run.projectId === owner.scope.projectId && ['awaiting_confirmation', 'verifying'].includes(run.status)
        && run.contractJson.includes('motion-drama:')).count()
    if (active) throw conflict(new ProjectCopyText('/source_3c6a65ea2e3df299eb28a0fe', 'Complete the active motion-drama candidate before saving a manual stage.'))
    await checkAuthorDrafts(owner, args, current, proposed, transaction)
  }
  const reviewHash = hashCanonicalValueInTransactionV1({ state: current.result, effects: current.effects, proposed })
  return { ...current, proposed, requiresReplacement, reviewHash }
}

export async function prepareMcpMotionManualReview(owner: Owner, args: Read | Save) {
  await flushPendingEditsV1()
  return db.transaction('r', planningTables(), transaction => Dexie.waitFor(prepareReview(owner, args, transaction)))
}

export async function recoverMcpMotionManualSave(owner: Owner, operationId: string) {
  const roots = await requireMotionDramaRootsV1(owner.scope)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.motionDramaManual
  if (!proof || saved?.productionId !== roots.production.id || saved.adaptationId !== roots.adaptation.id) return undefined
  return { ...saved, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function saveMcpMotionManualStage(owner: Owner, auth: McpAuthorization, args: Save, reviewHash: string, operationId: string) {
  const stale = () => conflict(new ProjectCopyText('/source_284b3c761493a864aab7cde8', 'The selected motion-drama stage, episode or local author draft changed during approval.'))
  const preview = await prepareMcpMotionManualReview(owner, args)
  if (preview.reviewHash !== reviewHash) throw stale()
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_01f38587b3870061020a0581'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const check = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await prepareReview(owner, args, transaction)).reviewHash !== reviewHash
      || (await inspectAdaptationFreshness(preview.result.adaptationId)).status !== 'unchanged') throw stale()
  }
  const save = async (transaction: Transaction) => {
    const { result, effects } = await readNativeStage(owner, { ...args, productionRevision: args.productionRevision + 1 }, transaction)
    if (result.productionId !== preview.result.productionId || result.adaptationId !== preview.result.adaptationId) throw stale()
    const { records, editable } = result
    const recordIds = records.map(row => row.id!)
    const stageHash = hashCanonicalValueInTransactionV1({ stage: result.stage, editable, records })
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + records.length, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ stageHash, productionRevision: result.productionRevision, phase: result.phase, effects }),
      motionDramaManual: { productionId: result.productionId, adaptationId: result.adaptationId, productionRevision: result.productionRevision,
        adaptationRevision: result.adaptationRevision, episodeNumber: result.episodeNumber, stage: result.stage, phase: result.phase, recordIds, stageHash },
    }, transaction)
  }
  await adoptMotionDramaCandidateV1({ scope, stage: args.stage, payload: preview.proposed, episodeNumber: args.episodeNumber,
    expectedAdaptationRevision: args.adaptationRevision, expectedProductionRevision: args.productionRevision, commitTables: planningTables(),
    assertBeforeChange: transaction => Dexie.waitFor(check(transaction)), assertCommitAuthority: transaction => Dexie.waitFor(save(transaction)) })
  const result = await recoverMcpMotionManualSave(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_f993cd5df07478144ad5729d', 'The native motion-drama stage receipt could not be verified.')
  return result
}
