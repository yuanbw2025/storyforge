import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { deleteProductRuntimeSession, readLatestSessionEventSequenceV1 } from '../product/runtime-core'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameChatSave, readChat, type ChatPlayerReview } from './chat-player'

type Owner = WorkspaceOwnershipResolution
type Removal = McpToolArguments['storyforge_chat_player_save_delete']
type Native = Awaited<ReturnType<typeof readChat>>
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_1fc0bbb2448ca65befa7ff69', 'The native chat save or its branch history changed.'))

function removalRevision(native: Native, session: ProductRuntimeSession, children: ProductRuntimeSession[]) {
  const branches = children.map(child => {
    if (child.id === undefined || child.kind !== session.kind || child.parentSessionId !== session.id || child.projectId !== session.projectId ||
      child.worldId !== session.worldId || child.workId !== session.workId || child.runtimeSourceHash !== session.runtimeSourceHash) throw mcpUnavailable()
    return { sessionId: child.id, throughSequence: child.parentThroughSequence }
  }).sort((a, b) => a.sessionId - b.sessionId)
  return hashCanonicalValue({ sessionId: session.id, title: session.title, status: session.status, sourceHash: session.runtimeSourceHash,
    updatedAt: session.updatedAt, baseSequence: native.view.baseSequence, baseStateHash: native.view.baseStateHash,
    branches, draftRevision: session.chatComposerDraft?.revision ?? null })
}

export async function getMcpChatSaveRemoval(owner: Owner, sessionId: number) {
  const native = await readChat(owner, sessionId)
  const children = await db.productRuntimeSessions.where('parentSessionId').equals(sessionId).toArray()
  return { native, summary: { sessionId, title: native.session.title, childCount: children.length, baseSequence: native.view.baseSequence,
    expectedRevision: await removalRevision(native, native.session, children) } }
}

export async function prepareMcpChatSaveRemoval(owner: Owner, input: Removal) {
  const { native, summary } = await getMcpChatSaveRemoval(owner, input.sessionId)
  if (summary.expectedRevision !== input.expectedRevision) throw changed()
  const review: ChatPlayerReview = { action: 'remove-save', scene: native.view.scene?.title, baseSequence: native.view.baseSequence,
    saveName: native.view.title, branchCount: summary.childCount }
  return { native, review }
}

export async function recoverMcpChatSaveRemoval(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const removal = proof?.receipt.chatSaveRemoval
  return proof && removal ? { ...removal, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash } : undefined
}

export async function removeMcpChatSave(owner: Owner, auth: McpAuthorization, input: Removal, operationId: string) {
  const { native } = await prepareMcpChatSaveRemoval(owner, input)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_5b0ef7d7a27d95ad89d1d5fe'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await deleteProductRuntimeSession(input.sessionId, {
    verify: async (session, children, transaction) => {
      assertSameChatSave(session, native.session)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (await readLatestSessionEventSequenceV1(input.sessionId, transaction) !== native.view.baseSequence ||
        await removalRevision(native, session, children) !== input.expectedRevision) throw changed()
    },
    record: async (children, transaction) => {
      const actual = { sessionId: input.sessionId, title: native.session.title, detachedSessionIds: children.slice().sort((left, right) => left - right) }
      const postStateHash = await hashCanonicalValue(actual)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash, chatSaveRemoval: actual,
        changeCount: 1, changedRecords: 1 + children.length }, transaction)
    },
  })
  const result = await recoverMcpChatSaveRemoval(await readAuthorizedWorkspace(auth), operationId)
  if (result?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_24bb34c4c0fb8666f757f13d', 'The original chat save removal could not be verified.')
  return result
}
