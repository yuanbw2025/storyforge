import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { pageTextOpenWorldArtifactGovernanceV1, readTextOpenWorldArtifactGovernanceV1 } from '../open-world/creator-artifact-governance'
import { assertProductBuildArtifactContentHashV1 } from '../product-production/artifact-store'
import { readVerifiedMediaBlobObjectData } from '../product-production/media-blob-store'
import { readProductProductionTaskEvidenceV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { McpActionError, mcpUnavailable } from './authorization'
import { hashMcpFile, productMediaFilename } from './attachments'
import { readOwnedCreatorBuild } from './open-world-creator-build'

type Owner = WorkspaceOwnershipResolution
type Browse = McpToolArguments['storyforge_open_world_creator_artifacts']
type Artifact = McpToolArguments['storyforge_open_world_creator_artifact_read']
type Task = McpToolArguments['storyforge_open_world_creator_task_evidence']
type TaskRead = McpToolArguments['storyforge_open_world_creator_task_evidence_read']

async function readGovernance(owner: Owner, input: Pick<Browse, 'productionId' | 'buildId' | 'snapshotHash'>) {
  const native = await readOwnedCreatorBuild(owner, input)
  if (native.production.currentBuildNumber !== native.build.buildNumber) throw mcpUnavailable()
  const projection = await readTextOpenWorldArtifactGovernanceV1({ scope: owner.scope, productionId: input.productionId })
  if (projection.build.id !== input.buildId) throw mcpUnavailable()
  if (input.snapshotHash !== undefined && input.snapshotHash !== projection.snapshotHash) {
    throw new McpActionError('conflict', 'The native Creator artifact browser changed. Read the current snapshot.')
  }
  return projection
}

export async function listMcpOpenWorldCreatorArtifacts(owner: Owner, input: Browse) {
  const projection = await readGovernance(owner, input)
  const { artifacts, entities, ...page } = pageTextOpenWorldArtifactGovernanceV1({ projection,
    expectedSnapshotHash: input.snapshotHash, mode: input.mode ?? 'artifacts', query: input.query, kind: input.kind,
    health: input.health, entityStatus: input.entityStatus, page: input.page, pageSize: input.pageSize })
  return { ...page, production: projection.production, build: projection.build, summary: projection.summary,
    artifacts: artifacts.map(({ sourceEvidence: _sources, entityIdentities: _entities, ...artifact }) => artifact),
    entities: entities.map(({ fields: _fields, sourceEvidence: _evidence, references: _refs, summary: _summary, ...item }) => item) }
}

export async function previewMcpOpenWorldCreatorArtifact(owner: Owner, input: Artifact) {
  const projection = await readGovernance(owner, input)
  const artifact = projection.artifacts.find(entry => entry.rowId === input.rowId)
  if (!artifact || !['verified', 'stale'].includes(artifact.health) || (input.file === 'media' && !artifact.mediaKind)) throw mcpUnavailable()
  if (artifact.contentHash !== input.contentHash) throw new McpActionError('conflict', 'Choose the original verified artifact hash.')
  return { title: projection.production.title, buildNumber: projection.build.buildNumber, artifact }
}

export async function readMcpOpenWorldCreatorArtifact(owner: Owner, input: Artifact) {
  const { artifact, buildNumber } = await previewMcpOpenWorldCreatorArtifact(owner, input)
  const row = await db.productBuildArtifacts.get(input.rowId)
  if (!row || row.buildId !== input.buildId || row.version !== artifact.version || row.artifactKey !== artifact.artifactKey
    || row.contentHash !== artifact.contentHash || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) throw mcpUnavailable()
  await assertProductBuildArtifactContentHashV1(row)
  if (input.file === 'media') {
    if (row.blobObjectId == null || !row.mimeType) throw mcpUnavailable()
    const object = await db.mediaBlobObjects.get(row.blobObjectId)
    if (!object || object.mimeType !== row.mimeType || !await assertRecordInScope(owner.scope, 'mediaBlobObjects', object, { owner: 'work' })) throw mcpUnavailable()
    const bytes = await readVerifiedMediaBlobObjectData(object)
    return { artifact, buildNumber, blob: new Blob([bytes], { type: object.mimeType }), filename: productMediaFilename(row.artifactKey, object.mimeType), blobHash: object.contentHash }
  }
  return { artifact, buildNumber, blob: new Blob([row.payloadJson], { type: 'application/json' }), filename: `${row.artifactKey}.json`, blobHash: undefined }
}

async function readTaskEvidence(owner: Owner, input: Task) {
  const native = await readOwnedCreatorBuild(owner, input)
  if (native.production.currentBuildNumber !== native.build.buildNumber || !native.productionPlan.tasks.some(task => task.taskKey === input.taskKey)) throw mcpUnavailable()
  const entries = await readProductProductionTaskEvidenceV1({ scope: owner.scope, productionId: input.productionId, taskKey: input.taskKey })
  const production = await db.productProductions.get(input.productionId)
  if (production?.currentBuildNumber !== native.build.buildNumber) throw mcpUnavailable()
  return { title: native.production.title, buildNumber: native.build.buildNumber, entries }
}

export async function listMcpOpenWorldCreatorTaskEvidence(owner: Owner, input: Task, signal: AbortSignal) {
  const { entries } = await readTaskEvidence(owner, input)
  const offset = input.offset ?? 0
  const page = entries.slice(offset, offset + 25)
  const evidence = await Promise.all(page.map(async ({ content, attempt, kind }, index) => {
    const blob = new Blob([content], { type: 'text/plain' })
    return { index: offset + index, attempt, kind, contentHash: await hashMcpFile(blob, signal), bytes: blob.size }
  }))
  return { buildId: input.buildId, taskKey: input.taskKey, evidence, nextOffset: offset + evidence.length < entries.length ? offset + evidence.length : null }
}

export async function readMcpOpenWorldCreatorTaskEvidence(owner: Owner, input: TaskRead, signal: AbortSignal) {
  const { entries, title, buildNumber } = await readTaskEvidence(owner, input)
  const selected = entries[input.index]
  const blob = selected && new Blob([selected.content], { type: 'text/plain' })
  if (!selected || !blob || await hashMcpFile(blob, signal) !== input.evidenceHash) {
    throw new McpActionError('conflict', 'Choose the exact native task evidence from the current Build.')
  }
  return { title, buildNumber, attempt: selected.attempt, kind: selected.kind, blob, index: input.index,
    contentHash: input.evidenceHash, filename: `storyforge-${input.taskKey}-${input.index}.txt` }
}
