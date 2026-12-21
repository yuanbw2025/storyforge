import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import {
  branchTtrpgOpenRuntimeSessionV1, createProductRuntimeCheckpoint, parseProductRuntimeState,
  readLatestSessionEventSequenceV1, verifyProductRuntimeCheckpoint,
} from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import { canonicalStringify } from '../agent/run/hash'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { listMcpRuntimeCheckpoints, recoverMcpRuntimeCheckpoint, summarizeMcpCheckpoint } from './runtime-checkpoints'
import { listMcpTtrpgOpenSeats } from './ttrpg-open'

type Owner = WorkspaceOwnershipResolution
type Save = McpToolArguments['storyforge_ttrpg_open_checkpoint_save']
type Fork = McpToolArguments['storyforge_ttrpg_open_fork']
export type TtrpgSaveReview = { action: 'save' | 'fork'; title: string; name: string; sequence: number; source?: string }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_1d09b041426f51c311d0f3a8', 'The tabletop save or checkpoint changed. Read its current revision.'))
const sourceIdentity = ({ id, projectId, worldId, worldGroupId, workId, kind, productBuildId, productReleaseId, runtimeSourceHash, initialStateJson, seed }: ProductRuntimeSession) =>
  ({ id, projectId, worldId, worldGroupId, workId, kind, productBuildId, productReleaseId, runtimeSourceHash, initialStateJson, seed })

async function readTableSave(owner: Owner, sessionId: number) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  const session = await assertInstanceBinding(sessionId, owner.scope)
  if (session.kind !== 'ttrpg' || !session.runtimeSourceHash) throw mcpUnavailable()
  return { lobby, session }
}

function assertTableHead(lobby: Awaited<ReturnType<typeof listMcpTtrpgOpenSeats>>, input: Pick<Save, 'baseSequence' | 'baseStateHash'>) {
  if (lobby.baseSequence !== input.baseSequence || lobby.baseStateHash !== input.baseStateHash) throw changed()
}

async function assertSaveCurrent(auth: McpAuthorization, approved: ProductRuntimeSession, current: ProductRuntimeSession) {
  await assertWorkspaceCommitAuthority(auth)
  if (!readTtrpgOpenPreviewEnabledV1()) throw mcpUnavailable()
  if (canonicalStringify(sourceIdentity(approved)) !== canonicalStringify(sourceIdentity(current))) throw changed()
}

export async function listMcpTtrpgCheckpoints(owner: Owner, input: McpToolArguments['storyforge_ttrpg_open_checkpoint_list']) {
  const { session } = await readTableSave(owner, input.sessionId)
  return listMcpRuntimeCheckpoints(session, input.beforeCheckpointId)
}

export async function previewMcpTtrpgCheckpoint(owner: Owner, input: Save) {
  const { lobby, session } = await readTableSave(owner, input.sessionId)
  assertTableHead(lobby, input)
  const review: TtrpgSaveReview = { action: 'save', title: session.title, name: input.name, sequence: lobby.baseSequence }
  return { session, review }
}

export async function recoverMcpTtrpgCheckpoint(owner: Owner, sessionId: number, operationId: string) {
  const { session } = await readTableSave(owner, sessionId)
  return recoverMcpRuntimeCheckpoint(session, operationId)
}

export async function saveMcpTtrpgCheckpoint(owner: Owner, auth: McpAuthorization, input: Save, operationId: string, approved: TtrpgSaveReview) {
  const { session, review } = await previewMcpTtrpgCheckpoint(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const row = await createProductRuntimeCheckpoint({ sessionId: input.sessionId, name: input.name, throughSequence: input.baseSequence }, {
    commandId: operationId, expectedStateHash: input.baseStateHash, assertCurrent: async current => {
      await assertSaveCurrent(auth, session, current)
      if (await readLatestSessionEventSequenceV1(input.sessionId) !== input.baseSequence) throw changed()
    },
  })
  const result = await recoverMcpTtrpgCheckpoint(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.checkpointId !== row.id) throw new ProjectCopyError('/source_ad54adae8e2f52d91fab2e85', 'The original tabletop checkpoint could not be verified.')
  return result
}

export async function previewMcpTtrpgFork(owner: Owner, input: Fork) {
  const { lobby, session } = await readTableSave(owner, input.sessionId)
  const { source } = input
  if (source.kind === 'head') {
    assertTableHead(lobby, source)
    if (!input.title) throw new McpActionError('invalid_input', new ProjectCopyText('/source_749651b59be5d31a4a66d1b1', 'Name the branch from the current tabletop head.'))
    const review: TtrpgSaveReview = { action: 'fork', title: session.title, name: input.title, sequence: source.baseSequence }
    return { session, review, checkpoint: undefined }
  }
  const checkpoint = await db.productRuntimeCheckpoints.get(source.checkpointId)
  if (!checkpoint || checkpoint.sessionId !== session.id || checkpoint.projectId !== session.projectId) throw mcpUnavailable()
  const summary = summarizeMcpCheckpoint(checkpoint)
  if (summary.checkpointHash !== source.checkpointHash || !await verifyProductRuntimeCheckpoint(source.checkpointId)) throw changed()
  const review: TtrpgSaveReview = { action: 'fork', title: session.title, name: input.title ?? `${session.title} · ${summary.name}`,
    sequence: summary.throughSequence, source: summary.name }
  return { session, review, checkpoint }
}

const branchSeed = (operationId: string) => 'mcp-open-table-branch:' + operationId

export async function recoverMcpTtrpgFork(owner: Owner, parentSessionId: number, operationId: string) {
  const { session: parent } = await readTableSave(owner, parentSessionId)
  const rows = await db.productRuntimeSessions.where('parentSessionId').equals(parentSessionId)
    .filter(row => row.projectId === parent.projectId && row.seed === branchSeed(operationId)).toArray()
  const [native] = rows
  if (rows.length !== 1 || native.id === undefined || native.runtimeSourceHash !== parent.runtimeSourceHash) return undefined
  const { session } = await readTableSave(owner, native.id)
  const initial = parseProductRuntimeState(session.initialStateJson)
  return { sessionId: session.id, title: session.title, runtimeSourceHash: session.runtimeSourceHash,
    parentSessionId, parentThroughSequence: session.parentThroughSequence, requiresSessionZero: !initial.ttrpg?.product.sessionZero.completed }
}

export async function forkMcpTtrpgSave(owner: Owner, auth: McpAuthorization, input: Fork, operationId: string, approved: TtrpgSaveReview) {
  const { session, review, checkpoint } = await previewMcpTtrpgFork(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const child = await branchTtrpgOpenRuntimeSessionV1({ parentSessionId: input.sessionId, throughSequence: review.sequence,
    title: review.name, seed: branchSeed(operationId) }, async current => {
    await assertSaveCurrent(auth, session, current)
    if (checkpoint) {
      const latest = await db.productRuntimeCheckpoints.get(checkpoint.id!)
      if (canonicalStringify(latest) !== canonicalStringify(checkpoint)) throw changed()
    } else if (await readLatestSessionEventSequenceV1(input.sessionId) !== review.sequence) throw changed()
  })
  const result = await recoverMcpTtrpgFork(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!result || result.sessionId !== child.id || result.parentThroughSequence !== review.sequence) {
    throw new ProjectCopyError('/source_bf9178355f66fa9111764034', 'The original tabletop branch could not be verified.')
  }
  return result
}
