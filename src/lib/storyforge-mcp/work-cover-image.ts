import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { readAgentRunV1 } from '../agent/run/event-store'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { sha256BinaryV1 } from '../media/blob-store'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { adoptWorkCoverV1, prepareWorkCoverAdoptionV1, readWorkCoverAdoptionReceiptV1 } from '../work-cover/adoption'
import { readWorkCoverCardStateV1, readWorkCoverPreviewBlobV1 } from '../work-cover/card-state'
import { readWorkCoverConnectionV1, workCoverConnectionLabelV1 } from '../work-cover/connection'
import { assertWorkCoverCandidateHashV1, parseWorkCoverImageCandidateV1 } from '../work-cover/contracts'
import { coverRecordInScopeV1, saveWorkCoverDraftV1 } from '../work-cover/drafts'
import { resolveWorkCoverImageRouteV1 } from '../work-cover/image-recipes'
import { materializeCoverCandidateV1 } from '../work-cover/materialize'
import { readCoverRepairIntentV1, repairSavedWorkCoverImageV1 } from '../work-cover/repair'
import { acknowledgeExpiredCoverWaitV1, prepareCoverRunV1, submitCoverImageOnceV1, WORK_COVER_RESPONSE_WAIT_MS_V1 } from '../work-cover/run'
import { WORK_COVER_STEP_V1 } from '../work-cover/run-evidence'
import { selectReturnedWorkCoverCandidateV1 } from '../work-cover/select-candidate'
import type { WorkCoverAssetV1, WorkCoverCommitAuthorityV1 } from '../work-cover/types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import type { McpResult } from './receipts'
import { describeMcpWorkCover } from './work-cover'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_cover_image_generate']
type Artifact = McpToolArguments['storyforge_work_cover_image_read']['artifact']
type Choice = McpToolArguments['storyforge_work_cover_image_select']
type Stop = McpToolArguments['storyforge_work_cover_image_stop']
type Recover = McpToolArguments['storyforge_work_cover_image_recover']

export interface McpCoverImageReview {
  action: 'generate' | 'read' | 'select' | 'adopt' | 'recover' | 'repair' | 'stop'
  title: string
  sources?: { description: string; genres: string[]; prompt: string }
  connection?: string
  unresolvedPrevious?: boolean
  runId?: number
  digest?: string
  artifact?: Artifact['kind']
  image?: Blob
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0434d5404476f1303c554493', 'The Work, image candidate, or original cover request changed. Review the current record.'))
const authority = (auth: McpAuthorization): WorkCoverCommitAuthorityV1 => transaction => assertWorkspaceCommitAuthority(auth, transaction)

function assertMcpCoverImageOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'independent-work' || owner.work.kind !== 'novel' || owner.work.novelProfile !== 'long') {
    throw mcpUnavailable()
  }
}

async function describeAsset(asset: WorkCoverAssetV1) {
  const candidate = asset.candidateJson ? parseWorkCoverImageCandidateV1(asset.candidateJson) : null
  if (candidate) {
    if (candidate.blobHash !== asset.blobHash || candidate.assetKey !== asset.assetKey || candidate.workCode !== asset.workCode) throw changed()
    await assertWorkCoverCandidateHashV1(candidate)
  }
  return { assetId: asset.id!, blobHash: asset.blobHash, candidateHash: candidate?.candidateHash ?? null, mimeType: asset.mimeType,
    width: asset.width, height: asset.height, byteSize: asset.byteSize, rights: asset.rights, sourceRunId: asset.sourceRunId,
    materializationRunId: asset.materializationRunId ?? null }
}

async function readAsset(owner: Owner, assetId: number) {
  const asset = await db.workCoverAssets.get(assetId)
  if (!asset?.id || !coverRecordInScopeV1(owner.scope, asset) || asset.workCode !== owner.work.code) throw mcpUnavailable()
  return asset
}

export async function readMcpCoverImageCard(owner: Owner) {
  assertMcpCoverImageOwner(owner)
  const card = await readWorkCoverCardStateV1(owner.scope, true)
  const { draft, work } = card
  return { workId: owner.scope.workId, workUpdatedAt: work.updatedAt, draft: draft ? {
    draftId: draft.id!, revision: draft.revision, workUpdatedAt: draft.expectedWorkUpdatedAt, briefHash: draft.briefHash,
    selectedAssetId: draft.selectedAssetId, adoptedAssetId: draft.adoptedAssetId,
  } : null, selected: card.asset ? await describeAsset(card.asset) : null,
  returned: card.returnedAsset ? await describeAsset(card.returnedAsset) : null,
  lastRun: card.run ? { runId: card.run.runId, state: card.run.state, canRepairLocally: card.run.canRepairLocally } : null }
}

async function readNativeCoverRun(owner: Owner, runId: number) {
  assertMcpCoverImageOwner(owner)
  const buffer = await db.workCoverResponseBuffers.where('runId').equals(runId).first()
  if (!buffer || !coverRecordInScopeV1(owner.scope, buffer) || buffer.workCode !== owner.work.code) throw mcpUnavailable()
  const snapshot = await readAgentRunV1(owner.scope, runId)
  if (snapshot.contract.runtimeBindingHash !== buffer.routeHash ||
    !snapshot.contract.executionBindings?.some(binding => binding.stepId === WORK_COVER_STEP_V1 && binding.formalEntry?.entryId === 'work-cover.image.generate')) {
    throw mcpUnavailable()
  }
  const hashOf = (kind: 'context-manifest' | 'raw-response') => {
    const event = snapshot.events.find(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === WORK_COVER_STEP_V1 &&
      event.payload.attempt === buffer.attempt && event.payload.artifactKind === kind)
    return event?.type === 'evidence.artifact.recorded' ? event.payload.contentHash : null
  }
  const repair = readCoverRepairIntentV1(buffer.localRepairJson)
  const assetId = repair?.phase === 'candidate-ready' ? repair.assetId : buffer.assetId
  const asset = assetId == null ? null : await readAsset(owner, assetId)
  if (asset && asset.sourceRunId !== runId) throw changed()
  const { state, updatedAt, errorCode, httpStatus, rawResponseHash } = buffer
  const revision = await hashCanonicalValue({ runId, state, updatedAt, rawResponseHash, assetId, repair, sequence: snapshot.projection.lastSequence })
  return { buffer, detail: {
    runId, revision, state, updatedAt, errorCode, httpStatus, lastSequence: snapshot.projection.lastSequence,
    terminalReceiptHash: snapshot.projection.terminalReceiptHash ?? null, asset: asset ? await describeAsset(asset) : null,
    artifacts: { inputManifestHash: hashOf('context-manifest'), providerReceiptHash: hashOf('raw-response'),
      retainedResponseHash: buffer.payload ? rawResponseHash : null },
    canRepairLocally: state === 'failed' && errorCode === 'image-response-rejected' && httpStatus != null
      && httpStatus >= 200 && httpStatus < 300 && Boolean(buffer.payload && rawResponseHash),
    repairRunId: repair?.runId ?? null,
  } }
}

export async function readMcpCoverImageRun(owner: Owner, runId: number) {
  return (await readNativeCoverRun(owner, runId)).detail
}

export async function mcpCoverImageRunResult(owner: Owner, runId: number): Promise<McpResult> {
  const result = await readMcpCoverImageRun(owner, runId)
  return { state: result.asset ? 'candidate_ready' : result.state === 'failed' ? 'failed' : 'needs_verification', result }
}

export async function previewMcpCoverImageGeneration(owner: Owner, input: Generate) {
  assertMcpCoverImageOwner(owner)
  const { work, draft, run } = await readWorkCoverCardStateV1(owner.scope, true)
  if (work.updatedAt !== input.expectedWorkUpdatedAt || (draft?.revision ?? null) !== input.expectedDraftRevision) throw changed()
  if (run?.state === 'dispatch-intent') throw new McpActionError('conflict', new ProjectCopyText('/source_2c4a99fca87ecd05f590ca48', 'An original image request is still awaiting a response.'))
  let route
  let connection
  try {
    route = await resolveWorkCoverImageRouteV1(readWorkCoverConnectionV1())
    connection = workCoverConnectionLabelV1()
  } catch {
    throw new McpActionError('not_available', new ProjectCopyText('/source_d789b7eaa2c33e6e77484c18', 'Select a supported image connection in StoryForge settings.'))
  }
  const review: McpCoverImageReview = { action: 'generate', title: work.title, connection,
    sources: { description: work.description, genres: work.genres, prompt: input.prompt }, unresolvedPrevious: run?.state === 'outcome-unknown' }
  return { routeHash: route.routeHash, review }
}

export async function runMcpCoverImageGeneration(owner: Owner, auth: McpAuthorization, input: Generate, reviewedRoute: string,
  registerRun: (runId: number, controller: AbortController) => Promise<() => void>): Promise<McpResult> {
  if ((await previewMcpCoverImageGeneration(owner, input)).routeHash !== reviewedRoute) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_93b93367bad8bab51f898222', 'The image connection changed. Request a new author confirmation.'))
  }
  const { scope } = owner
  const assertCommitAuthority = authority(auth)
  const controller = new AbortController()
  const signal = AbortSignal.any([auth.signal, controller.signal])
  const connection = readWorkCoverConnectionV1()
  if ((await resolveWorkCoverImageRouteV1(connection)).routeHash !== reviewedRoute) throw changed()
  const draft = await saveWorkCoverDraftV1({ scope, prompt: input.prompt, expectedRevision: input.expectedDraftRevision,
    expectedWorkUpdatedAt: input.expectedWorkUpdatedAt, assertCommitAuthority })
  const prepared = await prepareCoverRunV1({ scope, draftId: draft.id, expectedDraftRevision: draft.revision, connection,
    currentConnection: readWorkCoverConnectionV1, signal, assertCommitAuthority })
  const release = await registerRun(prepared.runId, controller)
  try {
    await submitCoverImageOnceV1(prepared, signal)
    await materializeCoverCandidateV1({ scope, runId: prepared.runId, assertCommitAuthority })
  } catch (error) {
    if (auth.signal.aborted) throw error
    return mcpCoverImageRunResult(await readAuthorizedWorkspace(auth), prepared.runId)
  } finally { release() }
  return mcpCoverImageRunResult(await readAuthorizedWorkspace(auth), prepared.runId)
}

export async function readMcpCoverImageArtifact(owner: Owner, artifact: Artifact) {
  assertMcpCoverImageOwner(owner)
  if (artifact.kind === 'candidate-image') {
    const asset = await readAsset(owner, artifact.assetId)
    if (asset.blobHash !== artifact.blobHash) throw changed()
    await describeAsset(asset)
    const blob = await readWorkCoverPreviewBlobV1(owner.scope, asset)
    return { blob, filename: `work-cover-${asset.id}.${asset.mimeType.split('/')[1]}` }
  }
  if (artifact.kind === 'draft') {
    const card = await readWorkCoverCardStateV1(owner.scope, false)
    if (!card.draft || card.draft.id !== artifact.draftId) throw mcpUnavailable()
    if (card.draft.briefHash !== artifact.briefHash || await sha256Text(card.draft.briefJson) !== artifact.briefHash) throw changed()
    return { blob: new Blob([card.draft.briefJson], { type: 'application/json' }), filename: `work-cover-${artifact.draftId}-brief.json` }
  }
  const { buffer, detail } = await readNativeCoverRun(owner, artifact.runId)
  if (artifact.kind === 'retained-response') {
    if (!buffer.payload) throw mcpUnavailable()
    if (detail.artifacts.retainedResponseHash !== artifact.contentHash || await sha256BinaryV1(buffer.payload) !== artifact.contentHash) throw changed()
    return { blob: new Blob([buffer.payload], { type: 'application/octet-stream' }), filename: `work-cover-${artifact.runId}-response.bin` }
  }
  const manifest = artifact.kind === 'input-manifest'
  const saved = manifest ? detail.artifacts.inputManifestHash : detail.artifacts.providerReceiptHash
  if (!saved) throw mcpUnavailable()
  if (saved !== artifact.contentHash) throw changed()
  const content = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId,
    artifactKind: manifest ? 'context-manifest' : 'raw-response', contentHash: saved })
  return { blob: new Blob([content], { type: 'application/json' }), filename: `work-cover-${artifact.runId}-${artifact.kind}.json` }
}

export async function previewMcpCoverImageRead(owner: Owner, artifact: Artifact): Promise<McpCoverImageReview> {
  const { blob } = await readMcpCoverImageArtifact(owner, artifact)
  return { action: 'read', title: owner.work.title, artifact: artifact.kind,
    ...('runId' in artifact && { runId: artifact.runId }),
    digest: artifact.kind === 'draft' ? artifact.briefHash : artifact.kind === 'candidate-image' ? artifact.blobHash : artifact.contentHash,
    image: artifact.kind === 'candidate-image' ? blob : undefined }
}

export async function previewMcpCoverImageChoice(owner: Owner, input: Choice, action: 'select' | 'adopt'): Promise<McpCoverImageReview> {
  assertMcpCoverImageOwner(owner)
  const card = await readWorkCoverCardStateV1(owner.scope, true)
  const asset = action === 'select' ? card.returnedAsset : card.asset
  if (!asset || asset.id !== input.assetId || asset.blobHash !== input.blobHash || !card.draft || card.draft.id !== input.draftId
    || card.draft.revision !== input.expectedDraftRevision || card.work.updatedAt !== input.expectedWorkUpdatedAt
    || (action === 'adopt' && (card.draft.expectedWorkUpdatedAt !== input.expectedWorkUpdatedAt || card.draft.adoptedAssetId === asset.id))) throw changed()
  return { action, title: card.work.title, digest: input.blobHash, image: await readWorkCoverPreviewBlobV1(owner.scope, asset) }
}

export async function selectMcpCoverImage(owner: Owner, auth: McpAuthorization, input: Choice) {
  await previewMcpCoverImageChoice(owner, input, 'select')
  await selectReturnedWorkCoverCandidateV1({ ...input, scope: owner.scope, assertCommitAuthority: authority(auth) })
  const saved = await readMcpCoverImageCard(await readAuthorizedWorkspace(auth))
  if (saved.selected?.assetId !== input.assetId || saved.selected.blobHash !== input.blobHash) throw changed()
  return saved
}

export async function recoverMcpCoverImageAdoption(owner: Owner, draftId: number, operationKey: string) {
  assertMcpCoverImageOwner(owner)
  const receipt = await readWorkCoverAdoptionReceiptV1(owner.scope, { draftId, operationKey })
  if (!receipt?.id) return undefined
  return { workId: owner.scope.workId, draftId, assetId: receipt.finalAssetId, coverHash: receipt.newCoverHash,
    adoptionId: receipt.id, adoptedAt: receipt.adoptedAt, receiptHash: receipt.receiptHash,
    sourceRunId: receipt.sourceRunId, materializationRunId: receipt.materializationRunId ?? null }
}

export async function adoptMcpCoverImage(owner: Owner, auth: McpAuthorization, input: Choice, operationKey: string) {
  await previewMcpCoverImageChoice(owner, input, 'adopt')
  const assertCommitAuthority = authority(auth)
  const confirmation = await prepareWorkCoverAdoptionV1({ ...input, scope: owner.scope, operationKey, assertCommitAuthority })
  await adoptWorkCoverV1(owner.scope, { ...confirmation, assertCommitAuthority })
  const current = await readAuthorizedWorkspace(auth)
  const receipt = await recoverMcpCoverImageAdoption(current, input.draftId, operationKey)
  if (!receipt || receipt.assetId !== input.assetId || (await describeMcpWorkCover(current, auth)).cover?.hash !== receipt.coverHash) {
    throw new ProjectCopyError('/source_7439c023690231273353e326', 'The native AI cover adoption could not be read back.')
  }
  return receipt
}

export async function previewMcpCoverImageRecovery(owner: Owner, input: Recover): Promise<McpCoverImageReview> {
  const { detail } = await readNativeCoverRun(owner, input.runId)
  if (detail.revision !== input.expectedRevision) throw changed()
  if (input.recovery.kind === 'materialize') {
    if (!['response-observed', 'materializing'].includes(detail.state) || !detail.artifacts.retainedResponseHash) throw changed()
  } else {
    const { draftId, expectedDraftRevision, expectedWorkUpdatedAt } = input.recovery
    const { draft, work } = await readWorkCoverCardStateV1(owner.scope, true)
    if (!detail.canRepairLocally || !draft || draft.id !== draftId || draft.lastRunId !== input.runId || draft.revision !== expectedDraftRevision
      || draft.expectedWorkUpdatedAt !== expectedWorkUpdatedAt || work.updatedAt !== expectedWorkUpdatedAt) throw changed()
  }
  return { action: input.recovery.kind === 'repair' ? 'repair' : 'recover', title: owner.work.title, runId: input.runId,
    digest: detail.artifacts.retainedResponseHash ?? undefined }
}

export async function repairMcpCoverImage(owner: Owner, auth: McpAuthorization, input: Recover) {
  await previewMcpCoverImageRecovery(owner, input)
  const scope = owner.scope
  const assertCommitAuthority = authority(auth)
  if (input.recovery.kind === 'repair') {
    await repairSavedWorkCoverImageV1({ scope, sourceRunId: input.runId, ...input.recovery, assertCommitAuthority })
  } else await materializeCoverCandidateV1({ scope, runId: input.runId, assertCommitAuthority })
  return mcpCoverImageRunResult(await readAuthorizedWorkspace(auth), input.runId)
}

export async function previewMcpCoverImageStop(owner: Owner, input: Stop, inWindow: boolean): Promise<McpCoverImageReview> {
  const { detail } = await readNativeCoverRun(owner, input.runId)
  if (detail.revision !== input.expectedRevision || detail.state !== 'dispatch-intent') throw changed()
  if (!inWindow && Date.now() - detail.updatedAt < WORK_COVER_RESPONSE_WAIT_MS_V1) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_fa1f65e7c3252ea05ad337a7', 'The original request is still awaiting a reply in another session.'))
  }
  return { action: 'stop', title: owner.work.title, runId: input.runId }
}

export async function stopMcpCoverImage(owner: Owner, auth: McpAuthorization, input: Stop,
  wait?: { controller: AbortController; settled: Promise<void> }) {
  await previewMcpCoverImageStop(owner, input, Boolean(wait))
  const assertCommitAuthority = authority(auth)
  await assertCommitAuthority()
  if (wait) {
    wait.controller.abort()
    await wait.settled
  } else await acknowledgeExpiredCoverWaitV1(owner.scope, input.runId, assertCommitAuthority)
  return { state: 'completed', result: await readMcpCoverImageRun(await readAuthorizedWorkspace(auth), input.runId) } as const
}
