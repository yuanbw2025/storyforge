import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { portableScreenplaySceneDraftV1, readScreenplayAuthorDraft, screenplaySceneDraftKeyV1 } from '../screenplay/author-drafts'
import { validateScreenplayBlocksV1 } from '../screenplay/contracts'
import {
  createScreenplaySceneFromNextCardV1, deleteScreenplayScene, duplicateScreenplayScene, listScreenplayScenes,
  mergeScreenplayScenes, readNextScreenplaySceneCardV1, reorderScreenplayScenes, screenplaySceneStructureTablesV1,
  splitScreenplayScene, updateScreenplayScene,
} from '../screenplay/service'
import type { ScreenplayScene, WorkspaceScope } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type SceneEdit = McpToolArguments['storyforge_screenplay_scene_edit']
type Change = SceneEdit['change']
type SceneRef = Pick<McpToolArguments['storyforge_screenplay_scene_read'], 'sceneId' | 'revision'>

function describeScene(scene: ScreenplayScene) {
  return { sceneId: scene.id!, key: scene.stableKey, revision: scene.revision, order: scene.order, episodeNumber: scene.episodeNumber,
    sceneNumber: scene.sceneNumber, status: scene.status, location: scene.location }
}

function requireScene(scenes: ScreenplayScene[], ref: SceneRef) {
  const scene = scenes.find(row => row.id === ref.sceneId)
  if (!scene) throw mcpUnavailable()
  if (scene.revision !== ref.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_7eba0cb275b91cffbe7a64ec', 'Read the current scene revision before asking the author again.'))
  return scene
}

async function assertNoPendingDraft(scope: WorkspaceScope, scene: ScreenplayScene) {
  const draft = await readScreenplayAuthorDraft(scope, screenplaySceneDraftKeyV1(scene))
  if (draft == null) return
  let saved = false
  try { saved = canonicalStringify(JSON.parse(draft)) === canonicalStringify(portableScreenplaySceneDraftV1(scene)) } catch { /* Preserve malformed drafts. */ }
  if (!saved) throw new McpActionError('conflict', new ProjectCopyText('/source_cf90742064f152177583ca4a', 'Save the author’s open screenplay draft in StoryForge before changing this scene.'))
}

function validateBlocks(blocks: ScreenplayScene['blocks']) {
  const report = validateScreenplayBlocksV1(blocks)
  if (!report.valid) throw new McpActionError('invalid_input', report.issues.filter(issue => issue.level === 'error').map(issue => issue.message).join('；'))
}

async function readSceneDependencies(owner: Owner, adaptationId: number, manifestVersion: number) {
  const [cards, issues] = await Promise.all([
    db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals([adaptationId, manifestVersion]).sortBy('order'),
    db.screenplayReviewIssues.where('adaptationProjectId').equals(adaptationId).sortBy('id'),
  ])
  if ([...cards, ...issues].some(row => row.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId)) throw mcpUnavailable()
  return { cards, issues }
}

async function inspectSceneEdit(owner: Owner, args: SceneEdit) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'screenplay') throw mcpUnavailable()
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash || root.status === 'complete') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_494346ab6890a35c390979b0', 'Read the latest screenplay planning state and reopen any completed draft before editing scenes.'))
  }
  const { change } = args
  const scope = owner.scope
  const scenes = await listScreenplayScenes(scope)
  const refs = change.kind === 'create-from-card' ? [] : change.kind === 'reorder' ? change.ordered : change.kind === 'merge' ? [change, change.next] : [change]
  const selected = refs.map(ref => requireScene(scenes, ref))
  const [first, next] = selected
  if ((change.kind === 'create-from-card' || change.kind === 'duplicate' || change.kind === 'split')
    && ((await inspectAdaptationFreshness(root.id)).status !== 'unchanged' || (root.status !== 'producing' && root.status !== 'review'))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_26e49d881cfa725f3acbaa97', 'Confirm the current source and start screenplay production before creating a scene.'))
  }
  if (change.kind !== 'duplicate' && change.kind !== 'reorder' && selected.some(scene => scene.status === 'locked')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7169418c979d204935a01a55', 'Unlock the selected scene in StoryForge before changing its content.'))
  }
  await Promise.all(selected.map(scene => assertNoPendingDraft(scope, scene)))
  const dependencies = await readSceneDependencies(owner, root.id, root.activeSourceManifestVersion)
  const selectedKeys = new Set(selected.map(scene => scene.stableKey))
  const affectedCards = dependencies.cards.filter(row => selectedKeys.has(row.stableKey))
  const removedIssues = change.kind === 'merge' ? dependencies.issues.filter(issue => issue.sceneKey === next.stableKey) : []
  let proposed: unknown = change
  if (change.kind === 'create-from-card') {
    if (dependencies.cards.find(card => !scenes.some(scene => scene.stableKey === card.stableKey))?.stableKey !== change.cardKey) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_b61dacd36008038a598f8d69', 'Select the next unwritten scene card shown in the native screenplay status.'))
    }
    proposed = await readNextScreenplaySceneCardV1(scope)
  } else if (change.kind === 'save' && change.patch.blocks) {
    validateBlocks(change.patch.blocks)
  } else if (change.kind === 'split') {
    if (change.blockIndex >= first.blocks.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_7ee8ec3e8c321392997d65a5', 'Split between two existing screenplay blocks.'))
    validateBlocks(first.blocks.slice(0, change.blockIndex))
    validateBlocks(first.blocks.slice(change.blockIndex))
  } else if (change.kind === 'merge') {
    if (scenes[scenes.indexOf(first) + 1]?.id !== next.id || first.episodeNumber !== next.episodeNumber
      || first.planSectionKey !== next.planSectionKey || (affectedCards.length === 2 && affectedCards[0].beatKey !== affectedCards[1].beatKey)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_d8928e56680ab6307c941dd3', 'Only adjacent scenes in the same episode, plan section and beat can be merged.'))
    }
  } else if (change.kind === 'reorder') {
    if (selected.length !== scenes.length || new Set(selected).size !== scenes.length || scenes.every((scene, index) => scene === selected[index])) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_0d4b2e5166cecb7a1bb1ff98', 'Supply the complete native scene order with each scene once and a different order.'))
    }
  }
  const order = scenes.map(describeScene)
  const reviewed = change.kind === 'reorder' ? selected.map(describeScene) : selected
  const review = { order, selected: reviewed, proposed, affectedCards, removedIssues }
  return { root, scenes, dependencies, review, reviewHash: hashCanonicalValueInTransactionV1({ revision: root.revision,
    manifestHash: root.activeSourceManifestHash, change, review }) }
}

export async function prepareMcpScreenplaySceneEdit(owner: Owner, args: SceneEdit) {
  await flushPendingEditsV1()
  const { review, reviewHash } = await inspectSceneEdit(owner, args)
  return { reviewHash, review: { stage: args.change.kind, manifestHash: args.manifestHash, draft: JSON.stringify(review, null, 2) } }
}

async function applySceneEdit(scope: WorkspaceScope, change: Change, before: ScreenplayScene[]): Promise<ScreenplayScene[]> {
  switch (change.kind) {
    case 'create-from-card': return [await createScreenplaySceneFromNextCardV1(scope, change.cardKey)]
    case 'save': {
      const scene = requireScene(before, change)
      return [await updateScreenplayScene({ scope, sceneId: change.sceneId, expectedRevision: change.revision,
        patch: { ...change.patch, status: scene.status === 'card' ? 'draft' : scene.status } })]
    }
    case 'duplicate': return [await duplicateScreenplayScene({ scope, sceneId: change.sceneId })]
    case 'split': return splitScreenplayScene({ scope, sceneId: change.sceneId, expectedRevision: change.revision, blockIndex: change.blockIndex })
    case 'merge': return [await mergeScreenplayScenes({ scope, firstSceneId: change.sceneId, expectedFirstRevision: change.revision,
      secondSceneId: change.next.sceneId, expectedSecondRevision: change.next.revision })]
    case 'reorder': return reorderScreenplayScenes({ scope, orderedSceneIds: change.ordered.map(scene => scene.sceneId) })
    case 'delete':
      await deleteScreenplayScene({ scope, sceneId: change.sceneId })
      return []
  }
}

function changedIds<T extends { id?: number }>(before: T[], after: T[]) {
  const saved = new Map(after.map(row => [row.id!, row]))
  const original = new Map(before.map(row => [row.id!, row]))
  return {
    written: after.filter(row => canonicalStringify(row) !== canonicalStringify(original.get(row.id!))).map(row => row.id!),
    removed: before.filter(row => !saved.has(row.id!)).map(row => row.id!),
  }
}

export async function recoverMcpScreenplaySceneEdit(owner: Owner, operationId: string) {
  const root = await readMcpAdaptationRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const change = proof?.receipt.screenplaySceneEdit
  if (!proof || root.medium !== 'screenplay' || change?.adaptationId !== root.id) return undefined
  return { ...change, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function editMcpScreenplayScene(owner: Owner, auth: McpAuthorization, args: SceneEdit, reviewHash: string, operationId: string) {
  await flushPendingEditsV1()
  const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_c07085a7f6b75cc604694fd4', 'The native screenplay changed after review. Seek approval for the current draft.'))
  if ((await inspectSceneEdit(owner, args)).reviewHash !== reviewHash) throw stale()
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_d0e324dc82dd840e45e27688'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await db.transaction('rw', [...screenplaySceneStructureTablesV1(), db.agentConversations, db.agentEvents, db.snapshots], async transaction => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    const before = await inspectSceneEdit(owner, args)
    if (before.reviewHash !== reviewHash) throw stale()
    const native = await applySceneEdit(owner.scope, args.change, before.scenes)
    const scenes = await listScreenplayScenes(owner.scope)
    const current = await readSceneDependencies(owner, before.root.id, before.root.activeSourceManifestVersion)
    const sceneChanges = changedIds(before.scenes, scenes)
    const cardChanges = changedIds(before.dependencies.cards, current.cards)
    const issueChanges = changedIds(before.dependencies.issues, current.issues)
    const newScenes = scenes.filter(row => sceneChanges.written.includes(row.id!))
    const removed = args.change.kind === 'delete' ? args.change.sceneId : args.change.kind === 'merge' ? args.change.next.sceneId : undefined
    if (!native.every(row => newScenes.some(saved => saved.id === row.id && canonicalStringify(row) === canonicalStringify(saved)))
      || sceneChanges.removed.length !== (removed == null ? 0 : 1) || (removed != null && sceneChanges.removed[0] !== removed)) {
      throw new ProjectCopyError('/source_1354f5698142608d5edd78e8', 'The native screenplay edit could not be read back.')
    }
    const changedRecords = sceneChanges.written.length + sceneChanges.removed.length + cardChanges.written.length + cardChanges.removed.length
      + issueChanges.written.length + issueChanges.removed.length
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1({ scenes, ...current }), screenplaySceneEdit: { adaptationId: before.root.id,
        kind: args.change.kind, scenes: newScenes.map(describeScene), deletedSceneIds: sceneChanges.removed,
        changedCardIds: cardChanges.written, deletedCardIds: cardChanges.removed, deletedReviewIssueIds: issueChanges.removed },
    }, transaction)
  })
  const result = await recoverMcpScreenplaySceneEdit(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_28f47f3c6f2d8908517670a1', 'The screenplay edit receipt could not be verified.')
  return result
}
