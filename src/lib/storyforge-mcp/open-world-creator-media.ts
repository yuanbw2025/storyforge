import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { parseTextOpenWorldCreatorMediaAuthorizationV1 } from '../open-world/creator-media-contract'
import { PRODUCT_MEDIA_OBJECT_MAXIMUM_BYTES, readMediaBlobObjectData } from '../product-production/media-blob-store'
import {
  authorizeTextOpenWorldCreatorMediaV1, importTextOpenWorldCreatorMediaBlobV1, inspectTextOpenWorldCreatorAuthorMediaV1,
  inspectTextOpenWorldCreatorMediaWorkspaceV1, previewTextOpenWorldCreatorMediaV1,
} from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readOwnedCreatorBuild, requireOwnedCreatorBuild } from './open-world-creator-build'
import { readMcpReceipt, type McpReceipt } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Inspect = McpToolArguments['storyforge_open_world_creator_media_workspace']
type Stage = McpToolArguments['storyforge_open_world_creator_media_stage']
type Plan = McpToolArguments['storyforge_open_world_creator_media_plan']
type Start = McpToolArguments['storyforge_open_world_creator_media_start']
type StageIdentity = NonNullable<McpReceipt['nativeCreatorMediaStage']>
export type McpCreatorMediaAcknowledgement = Parameters<typeof authorizeTextOpenWorldCreatorMediaV1>[0]['acknowledgement']

export type PreparedMcpCreatorMedia = {
  kind: 'creator-media'; fileName: string; digest: string; byteSize: number; data: ArrayBuffer;
  preview: ReturnType<typeof inspectTextOpenWorldCreatorAuthorMediaV1> & Pick<StageIdentity, 'artifactKey' | 'mediaRequirementsHash' | 'slotKey'>
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_b5dbe6b62fe0451176c1f40c', 'Review the current Creator media slots, original images and frozen replacement plan.'))

export async function readMcpCreatorMediaWorkspace(owner: Owner, input: Inspect) {
  await requireOwnedCreatorBuild(owner, input)
  return inspectTextOpenWorldCreatorMediaWorkspaceV1({ scope: owner.scope, productionId: input.productionId, buildId: input.buildId })
    .catch(() => { throw changed() })
}

export async function checkMcpCreatorMediaStage(owner: Owner, input: Stage) {
  const workspace = await readMcpCreatorMediaWorkspace(owner, input)
  const slot = workspace.slots.find(item => item.artifactKey === input.artifactKey)
  if (workspace.mediaRequirementsHash !== input.mediaRequirementsHash || !slot) throw changed()
  return { workspace, slot }
}

export async function prepareMcpCreatorMedia(owner: Owner, input: Stage, file: File, signal: AbortSignal): Promise<PreparedMcpCreatorMedia> {
  const { slot } = await checkMcpCreatorMediaStage(owner, input)
  const fileName = file.name.trim().normalize('NFC')
  if (!fileName || fileName.length > 500 || !file.size || file.size > PRODUCT_MEDIA_OBJECT_MAXIMUM_BYTES) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_2497c0dd68e89335e538751c', 'Select a named image file within the StoryForge media size limit.'))
  }
  const data = await file.arrayBuffer()
  let image: ReturnType<typeof inspectTextOpenWorldCreatorAuthorMediaV1>
  try { image = inspectTextOpenWorldCreatorAuthorMediaV1(data) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_28dbce0fbd6ef8e50e34d73f', 'Select a verifiable PNG, JPEG or WebP original.')) }
  const digest = await hashMcpFile(new Blob([data]), signal)
  if (input.expectedSha256 && input.expectedSha256 !== digest) throw changed()
  return { kind: 'creator-media', fileName, digest, byteSize: data.byteLength, data,
    preview: { ...image, artifactKey: slot.artifactKey, slotKey: slot.slotKey, mediaRequirementsHash: input.mediaRequirementsHash } }
}

async function findStagedMedia(owner: Owner, contentHash: string) {
  const stored = await db.mediaBlobObjects.where('[workId+contentHash]').equals([owner.scope.workId, contentHash]).first()
  if (!stored?.id || stored.storageState !== 'ready' || !await assertRecordInScope(owner.scope, 'mediaBlobObjects', stored, { owner: 'work' })) return undefined
  return { ...stored, id: stored.id }
}

function approvedMediaStage(row: McpReceipt | undefined) {
  if (!row?.nativeProductionId || !row.nativeBuildId || !row.nativeSourceSha256 || !row.nativeCreatorMediaStage
    || row.name !== 'storyforge_open_world_creator_media_stage' || !['committed', 'running', 'needs_verification'].includes(row.state)) return undefined
  return { productionId: row.nativeProductionId, buildId: row.nativeBuildId, contentHash: row.nativeSourceSha256, ...row.nativeCreatorMediaStage }
}

export async function recoverMcpCreatorMediaStage(owner: Owner, row: McpReceipt) {
  const stage = approvedMediaStage(row)
  if (!stage) return undefined
  await requireOwnedCreatorBuild(owner, stage)
  const stored = await findStagedMedia(owner, stage.contentHash)
  if (!stored) return undefined
  const bytes = await readMediaBlobObjectData({ scope: owner.scope, blobObjectId: stored.id,
    expected: { contentHash: stage.contentHash, mimeType: stored.mimeType, byteSize: stored.byteSize } })
  // The original filename is a local input to the author's import plan.
  // A client only needs the slot and verified content identity to reuse it.
  const { fileName: _name, ...identity } = stage
  return { ...identity, blobObjectId: stored.id, byteSize: stored.byteSize, ...inspectTextOpenWorldCreatorAuthorMediaV1(bytes) }
}

export async function stageMcpCreatorMedia(owner: Owner, auth: McpAuthorization, input: Stage, file: PreparedMcpCreatorMedia, row: McpReceipt) {
  await checkMcpCreatorMediaStage(owner, input)
  const stored = await importTextOpenWorldCreatorMediaBlobV1({ scope: owner.scope, productionId: input.productionId,
    buildId: input.buildId, data: file.data }, () => assertWorkspaceCommitAuthority(auth))
  const actual = await recoverMcpCreatorMediaStage(await readAuthorizedWorkspace(auth), row)
  if (!actual || actual.blobObjectId !== stored.blobObjectId || actual.contentHash !== file.digest) throw changed()
  const { blobObjectId: _blobId, ...summary } = actual
  return summary
}

async function prepareMcpCreatorMediaPlan(owner: Owner, auth: McpAuthorization, input: Plan) {
  const workspace = await readMcpCreatorMediaWorkspace(owner, input)
  if (workspace.mediaRequirementsHash !== input.mediaRequirementsHash) throw changed()
  const { media } = input
  const native = { scope: owner.scope, productionId: input.productionId, buildId: input.buildId }
  let prepared: Awaited<ReturnType<typeof previewTextOpenWorldCreatorMediaV1>>
  let providerBoundAt: number | null = null
  if (media.mode === 'author-import') {
    const selected = new Map(media.imports.map(item => [item.artifactKey, item]))
    if (workspace.slots.length !== selected.size || media.imports.length !== selected.size) throw changed()
    const imports = await Promise.all(workspace.slots.map(async slot => {
      const choice = selected.get(slot.artifactKey)
      const staged = choice && approvedMediaStage(await readMcpReceipt(auth.scopeKey, choice.stagedOperationId))
      if (!choice || !staged || staged.productionId !== input.productionId || staged.buildId !== input.buildId
        || staged.artifactKey !== slot.artifactKey || staged.slotKey !== slot.slotKey
        || staged.mediaRequirementsHash !== input.mediaRequirementsHash || staged.contentHash !== choice.contentHash) throw changed()
      const stored = await findStagedMedia(owner, staged.contentHash)
      if (!stored) throw changed()
      return { artifactKey: slot.artifactKey, slotKey: slot.slotKey, blobObjectId: stored.id, name: staged.fileName,
        altText: slot.altText, source: media.source, license: media.license, rightsBasis: media.rightsBasis, rightsNote: media.rightsNote }
    }))
    prepared = await previewTextOpenWorldCreatorMediaV1({ ...native, mode: media.mode, imports }).catch(() => { throw changed() })
  } else {
    providerBoundAt = media.providerBoundAt ?? Date.now()
    if (providerBoundAt > Date.now()) throw changed()
    prepared = await previewTextOpenWorldCreatorMediaV1({ ...native, mode: media.mode,
      now: providerBoundAt, maximumCostUsd: media.maximumCostUsd }).catch(() => { throw changed() })
  }
  const plan = prepared.mediaPlan
  return { prepared, summary: { productionId: input.productionId, buildId: input.buildId, buildNumber: plan.baseBuild.buildNumber,
    targetBuildNumber: plan.targetBuildNumber, mediaRequirementsHash: plan.mediaRequirementsHash, mediaPlanHash: plan.planHash,
    targetPlanHash: prepared.targetPlanHash, mode: plan.mode, providerBoundAt,
    capability: plan.capability, imports: plan.imports, requiredCoverage: plan.requiredCoverage, estimatedRerunBudget: plan.estimatedRerunBudget } }
}

export async function previewMcpCreatorMediaPlan(owner: Owner, auth: McpAuthorization, input: Plan) {
  const { imports, ...summary } = (await prepareMcpCreatorMediaPlan(owner, auth, input)).summary
  return { ...summary, imports: imports.map(({ name: _localName, ...item }) => item) }
}

export async function checkMcpCreatorMediaStart(owner: Owner, auth: McpAuthorization, input: Start) {
  if (input.media.mode === 'provider-generate' && input.media.providerBoundAt === undefined) throw changed()
  const current = await prepareMcpCreatorMediaPlan(owner, auth, input)
  if (current.summary.mediaPlanHash !== input.mediaPlanHash || current.summary.targetPlanHash !== input.targetPlanHash) throw changed()
  return current
}

export async function recoverMcpCreatorMediaStart(owner: Owner, input: Inspect, operationId: string) {
  const base = await requireOwnedCreatorBuild(owner, input)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([input.productionId, operationId]).first()
  if (command?.type !== 'authorize-text-open-world-creator-media' || command.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const authorization = await parseTextOpenWorldCreatorMediaAuthorizationV1(command.resultJson)
  const build = await db.productBuilds.where('[productionId+buildNumber]').equals([input.productionId, authorization.plan.targetBuildNumber]).first()
  if (!build?.id || build.parentBuildNumber !== base.buildNumber || authorization.plan.baseBuild.planHash !== base.planHash) return undefined
  const target = await readOwnedCreatorBuild(owner, { productionId: input.productionId, buildId: build.id })
  if (target.origin !== 'creator-media-v1' || target.authorizationHash !== authorization.authorizationHash
    || target.build.planHash !== authorization.targetProductionPlanHash || !target.commandChain.some(entry => entry.commandId === operationId)) return undefined
  return { productionId: input.productionId, sourceBuildId: input.buildId, buildId: target.build.id, buildNumber: target.build.buildNumber,
    mode: authorization.plan.mode, mediaPlanHash: authorization.mediaPlanHash, targetPlanHash: target.build.planHash,
    mediaAuthorizationHash: authorization.authorizationHash, importedImages: authorization.plan.imports.length }
}

export async function startMcpCreatorMedia(owner: Owner, auth: McpAuthorization, input: Start, operationId: string,
  acknowledgement: McpCreatorMediaAcknowledgement) {
  const { prepared } = await checkMcpCreatorMediaStart(owner, auth, input)
  const receipt = await authorizeTextOpenWorldCreatorMediaV1({ prepared, acknowledgement, authorizationNonce: operationId, commandId: operationId,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  if (!receipt.ok) throw changed()
  const actual = await recoverMcpCreatorMediaStart(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.mediaPlanHash !== input.mediaPlanHash) throw changed()
  return actual
}
