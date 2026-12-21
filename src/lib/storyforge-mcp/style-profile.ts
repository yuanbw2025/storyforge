import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { changeUserStyleProfileV1, useUserStyleStore, type UserStyleProfileEdit } from '../../stores/user-style'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { parseStyleCalibrationFeedback, parseStyleRevisionPairs } from '../style/style-learning'
import type { UserStyleProfile } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_work_style_profile_read']
type Change = McpToolArguments['storyforge_work_style_profile_change']

export interface McpStyleProfileReview {
  action: 'read' | Change['edit']['kind']
  digest: string
  current?: string
  proposed?: string
  discardedSamples?: { revisions: number; feedback: number }
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_b40b8a9db00d4d5762362827', 'The native style profile or selected sample changed. Inspect it again.'))
export const styleProfileRevision = (profile: UserStyleProfile | null) => sha256Text(JSON.stringify(profile))

export async function currentStyleProfile(owner: Owner, expectedRevision: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const [row, ...duplicates] = await readOwnedRows<UserStyleProfile>(owner.scope, 'userStyleProfiles', { owner: 'work' })
  if (!row?.id || duplicates.length) throw mcpUnavailable()
  if (await styleProfileRevision(row) !== expectedRevision) throw changed()
  return { ...row, id: row.id }
}

export async function previewMcpStyleProfileRead(owner: Owner, input: Read): Promise<McpStyleProfileReview> {
  await currentStyleProfile(owner, input.expectedRevision)
  return { action: 'read', digest: input.expectedRevision }
}

export async function readMcpStyleProfile(owner: Owner, input: Read) {
  const row = await currentStyleProfile(owner, input.expectedRevision)
  return { content: JSON.stringify(row, null, 2), filename: 'storyforge-style-profile-' + row.id + '.json' }
}

async function planMcpStyleProfileChange(owner: Owner, input: Change) {
  const row = await currentStyleProfile(owner, input.expectedRevision)
  const { edit } = input
  const review: McpStyleProfileReview = { action: edit.kind, digest: input.expectedRevision }
  if (edit.kind === 'text') {
    review.current = row.profile
    review.proposed = edit.text
  } else if (edit.kind === 'enabled') {
    review.current = row.enabled ? 'on' : 'off'
    review.proposed = edit.enabled ? 'on' : 'off'
  } else if ('pairId' in edit) {
    const pair = parseStyleRevisionPairs(row.revisionPairs).find(entry => entry.id === edit.pairId)
    if (!pair) throw changed()
    review.current = [pair.chapterTitle, pair.authorNote].filter(Boolean).join('\n')
    if (edit.kind === 'note') review.proposed = edit.note
  } else if (edit.kind === 'clear') {
    review.discardedSamples = { revisions: parseStyleRevisionPairs(row.revisionPairs).length,
      feedback: parseStyleCalibrationFeedback(row.calibrationFeedback).length }
  }
  return { row, review }
}

export async function previewMcpStyleProfileChange(owner: Owner, input: Change) {
  return (await planMcpStyleProfileChange(owner, input)).review
}

export async function recoverMcpStyleProfileChange(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (proof?.receipt.styleProfileChange) return { ...proof.receipt.styleProfileChange, revision: proof.receipt.postStateHash,
    snapshotId: proof.snapshotId }
}

export async function changeMcpStyleProfile(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const { row } = await planMcpStyleProfileChange(owner, input)
  return commitMcpStyleProfileEdit(owner, auth, row, input.edit, operationId)
}

export async function commitMcpStyleProfileEdit(owner: Owner, auth: McpAuthorization, row: UserStyleProfile & { id: number },
  edit: UserStyleProfileEdit, operationId: string) {
  const scope = owner.scope
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_1902f68d3d54c20b092c964e'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const saved = await changeUserStyleProfileV1({ scope, profileId: row.id, edit }, {
    signal: auth.signal,
    transactionTables: [db.snapshots],
    assertCurrent: async (current, transaction) => {
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (JSON.stringify(current) !== JSON.stringify(row)) throw changed()
    },
    record: async (current, transaction) => {
      const postStateHash = await Dexie.waitFor(styleProfileRevision(current))
      const pairId = 'pairId' in edit ? edit.pairId : edit.kind === 'capture-pair' ? edit.pair.id : undefined
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash,
        styleProfileChange: { profileId: row.id, action: edit.kind, pairId,
          ...(edit.kind === 'record-feedback' && { feedbackId: edit.feedback.id }) } }, transaction)
    },
  }).catch(error => {
    if (auth.signal.aborted) throw mcpUnavailable()
    throw error
  })
  if (saved === undefined) throw changed()
  const actual = await recoverMcpStyleProfileChange(await readAuthorizedWorkspace(auth), operationId)
  if (!actual || actual.snapshotId !== snapshotId || actual.revision !== await styleProfileRevision(saved)) {
    throw new ProjectCopyError('/source_41d66427c788d77664a3a806', 'The native style-profile edit receipt could not be verified.')
  }
  await useUserStyleStore.getState().loadProfile(scope)
  return actual
}
