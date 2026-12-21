import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { prepareAvgImageRecoveryBriefV1, prepareAvgVoiceRecoveryBriefV1, previewAvgImageRecoveryBriefV1,
  previewAvgVoiceRecoveryBriefV1, readAvgImageRecoveryOptionsV1, readAvgRawVoiceCandidateV3,
  readAvgRetainedImageCandidateBytesV1, readAvgVoiceRecoveryOptionsV1 } from '../avg/assembly-service'
import { avgMediaProductionEnabledV2, avgVoiceProductionEnabledV3 } from '../avg/assembly-contract'
import { parseAvgAuthorWorkspaceV1 } from '../avg/author-workspace-contract'
import { parseAvgStoredAssemblyBriefV3 } from '../avg/voice-assembly-storage'
import { db } from '../db/schema'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { recoverMcpAvgAssemblyPreparation } from './avg-assembly'
import { readMcpAvgDraft } from './avg-authoring'

type Owner = WorkspaceOwnershipResolution
type Options = McpToolArguments['storyforge_avg_authoring_voice_recovery_options']
type Prepare = McpToolArguments['storyforge_avg_authoring_voice_recovery_prepare']
type ImagePrepare = McpToolArguments['storyforge_avg_authoring_image_recovery_prepare']
type RequestedRetention = Prepare['retainVoices'][number]
type RecoveryMediaKind = 'voice' | 'image'
export type AvgMediaRecoveryReview = { buildId: number; buildRevision: number; declaration: string; maximumVoiceRequests?: number; maximumImageRequests: number;
  items: Array<{ kind: RecoveryMediaKind; requirementKey: string; label: string; retained: boolean; voiceId?: string; costUsd?: number | null }> }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_68d0a7c6821ce67722f10d99', 'Review the recovery options for the exact stopped AVG Build and current author draft.'))

async function readRecoveryDraft(owner: Owner, input: Options, expectedRevision?: string) {
  const current = await readMcpAvgDraft(owner, expectedRevision === undefined ? undefined : { expectedRevision })
  if (current.draft.productionId !== input.productionId || !current.draft.editorJson) throw mcpUnavailable()
  return current
}

async function recoveryOptions(owner: Owner, input: Options, expectedRevision?: string) {
  const current = await readRecoveryDraft(owner, input, expectedRevision)
  const options = await readAvgVoiceRecoveryOptionsV1(owner.scope, input.productionId).catch(() => { throw changed() })
  if (options.buildId !== input.buildId || options.buildRevision !== input.buildRevision) throw changed()
  return { ...current, options }
}

async function imageOptions(owner: Owner, input: Options, expectedRevision?: string) {
  const current = await readRecoveryDraft(owner, input, expectedRevision)
  const options = await readAvgImageRecoveryOptionsV1(owner.scope, input.productionId).catch(() => { throw changed() })
  if (options.assemblyVersion !== 2 || options.buildId !== input.buildId || options.buildRevision !== input.buildRevision) throw changed()
  return { ...current, options }
}

type ImageOption = Awaited<ReturnType<typeof readAvgImageRecoveryOptionsV1>>['items'][number]
function imageIdentity(row: ImageOption) {
  return { requirementKey: row.requirementKey, artifactHash: row.proof?.contentHash ?? null,
    bytesHash: row.asset?.contentHash ?? null, retryBlocker: row.retryBlocker || null }
}

export async function readMcpAvgImageRecoveryOptions(owner: Owner, input: Options) {
  const { options, summary } = await imageOptions(owner, input)
  return { ...input, expectedRevision: summary.expectedRevision, images: options.items.map(row => ({ ...imageIdentity(row), name: row.name })) }
}

export async function readMcpAvgVoiceRecoveryOptions(owner: Owner, input: Options) {
  const { options, summary } = await recoveryOptions(owner, input)
  return { ...input, expectedRevision: summary.expectedRevision,
    voices: options.voices.map(row => ({ requirementKey: row.requirementKey, voiceId: row.voiceId, costUsd: row.costUsd,
      artifactHash: row.contentHash, bytesHash: row.asset?.contentHash ?? null, retryBlocker: row.retryBlocker || null })),
    images: options.images?.items.map(imageIdentity) ?? null }
}

function checkOriginal(input: RequestedRetention, option: { artifactHash: string | null; bytesHash: string | null } | undefined) {
  if (!option?.artifactHash || input.artifactHash !== option.artifactHash || input.bytesHash !== option.bytesHash) throw changed()
}

export async function previewMcpAvgVoiceRecovery(owner: Owner, input: Prepare) {
  const current = await recoveryOptions(owner, input, input.expectedRevision)
  if (!avgVoiceProductionEnabledV3()) throw mcpUnavailable()
  const { options, draft } = current
  for (const original of input.retainVoices) {
    const row = options.voices.find(row => row.requirementKey === original.requirementKey)
    checkOriginal(original, row && { artifactHash: row.contentHash, bytesHash: row.asset?.contentHash ?? null })
  }
  for (const original of input.retainImages ?? []) {
    const row = options.images?.items.find(row => row.requirementKey === original.requirementKey)
    checkOriginal(original, row && imageIdentity(row))
  }
  const retainedRequirementKeys = input.retainVoices.map(row => row.requirementKey)
  const retainedImageRequirementKeys = input.retainImages?.map(row => row.requirementKey)
  if (options.images?.items.some(row => row.retryBlocker && !retainedImageRequirementKeys?.includes(row.requirementKey)))
    throw new McpActionError('conflict', new ProjectCopyText('/source_8c4a90349c37aa2835ecaf34', 'The stopped Build has an unresolved original image request. Review its native recovery status before preparing a replacement.'))
  const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
  const pendingImages = workspace.mediaBatch?.requirements ?? []
  if (retainedImageRequirementKeys?.some(key => !pendingImages.some(row => row.requirementKey === key))) throw changed()
  const nativeInput = { scope: owner.scope, productionId: input.productionId, expectedDraftRevision: draft.revision,
    expectedBuildId: input.buildId, expectedBuildRevision: input.buildRevision, retainedRequirementKeys, retainedImageRequirementKeys, declaration: input.declaration }
  const { voiceRecovery, imageRecovery } = await previewAvgVoiceRecoveryBriefV1(nativeInput).catch(() => { throw changed() })
  const recovery: AvgMediaRecoveryReview = { buildId: input.buildId, buildRevision: input.buildRevision, declaration: input.declaration,
    maximumVoiceRequests: voiceRecovery.rerunRequirementKeys.length,
    maximumImageRequests: pendingImages.filter(row => !retainedImageRequirementKeys?.includes(row.requirementKey)).length,
    items: [...options.voices.map(row => ({ kind: 'voice' as const, requirementKey: row.requirementKey, label: row.text,
      voiceId: row.voiceId, costUsd: row.costUsd, retained: retainedRequirementKeys.includes(row.requirementKey) })),
    ...pendingImages.map(row => ({ kind: 'image' as const, requirementKey: row.requirementKey, label: row.name,
      retained: retainedImageRequirementKeys?.includes(row.requirementKey) ?? false }))] }
  const expectedRecoveryHash = await hashProductProductionValueV2({ voiceRecovery, imageRecovery: imageRecovery ?? null })
  const review = { ...current.review, mediaRecovery: recovery }
  return { nativeInput, review, expectedRecoveryHash }
}

export async function previewMcpAvgImageRecovery(owner: Owner, input: ImagePrepare) {
  if (!avgMediaProductionEnabledV2()) throw mcpUnavailable()
  const current = await imageOptions(owner, input, input.expectedRevision)
  const { options, draft } = current
  for (const original of input.retainImages) {
    const row = options.items.find(row => row.requirementKey === original.requirementKey)
    checkOriginal(original, row && imageIdentity(row))
  }
  const retainedRequirementKeys = input.retainImages.map(item => item.requirementKey)
  const nativeInput = { scope: owner.scope, productionId: input.productionId, expectedDraftRevision: draft.revision,
    expectedBuildId: input.buildId, expectedBuildRevision: input.buildRevision, retainedRequirementKeys, declaration: input.declaration }
  const { recovery } = await previewAvgImageRecoveryBriefV1(nativeInput).catch(() => { throw changed() })
  const mediaRecovery: AvgMediaRecoveryReview = { buildId: input.buildId, buildRevision: input.buildRevision, declaration: input.declaration,
    maximumImageRequests: recovery.rerunRequirementKeys.length, items: options.items.map(row => ({
      kind: 'image', requirementKey: row.requirementKey, label: row.name, retained: retainedRequirementKeys.includes(row.requirementKey),
    })) }
  return { nativeInput, review: { ...current.review, mediaRecovery }, expectedRecoveryHash: await hashProductProductionValueV2(recovery) }
}

export async function readMcpAvgMediaRecoveryOriginal(owner: Owner, input: Prepare | ImagePrepare, kind: RecoveryMediaKind, requirementKey: string) {
  const voice = 'retainVoices' in input ? input : undefined
  const selected = kind === 'voice' ? voice?.retainVoices : input.retainImages
  const source = selected?.find(row => row.requirementKey === requirementKey)
  if (!source) throw mcpUnavailable()
  const voiceOptions = voice ? (await recoveryOptions(owner, voice, input.expectedRevision)).options : undefined
  const images = voiceOptions ? voiceOptions.images : (await imageOptions(owner, input, input.expectedRevision)).options
  const version = kind === 'voice' ? voiceOptions?.voices.find(row => row.requirementKey === requirementKey)?.version
    : images?.items.find(row => row.requirementKey === requirementKey)?.proof?.artifactVersion
  if (typeof version !== 'number') throw changed()
  const args = { scope: owner.scope, productionId: input.productionId, requirementKey, version, contentHash: source.artifactHash }
  const actual = await (kind === 'voice' ? readAvgRawVoiceCandidateV3(args) : readAvgRetainedImageCandidateBytesV1(args)).catch(() => { throw changed() })
  if (actual.asset.contentHash !== source.bytesHash) throw changed()
  return new Blob([actual.data], { type: actual.asset.mimeType })
}

export async function recoverMcpAvgImageRecovery(owner: Owner, operationId: string) {
  const receipt = await recoverMcpAvgAssemblyPreparation(owner, operationId)
  if (!receipt) return undefined
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([receipt.productionId, receipt.briefRevision]).first()
  if (!row || row.briefHash !== receipt.briefHash) return undefined
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (brief.avgAssembly?.version !== 2 || await hashProductProductionValueV2(brief) !== receipt.briefHash) return undefined
  const recovery = brief.avgAssembly.imageRecovery
  if (!recovery) return undefined
  return { ...receipt, sourceBuildRevision: recovery.sourceBuildRevision, sourceBuildPlanHash: recovery.sourcePlanHash,
    retainedImages: recovery.retained.map(row => ({ requirementKey: row.requirementKey, artifactHash: row.proof.contentHash })),
    rerunImageRequirementKeys: recovery.rerunRequirementKeys, maximumImageRequests: recovery.rerunRequirementKeys.length }
}

export async function prepareMcpAvgImageRecovery(owner: Owner, auth: McpAuthorization, input: ImagePrepare, operationId: string, approvedHash: string) {
  const { nativeInput, expectedRecoveryHash } = await previewMcpAvgImageRecovery(owner, input)
  if (expectedRecoveryHash !== approvedHash) throw changed()
  const native = await prepareAvgImageRecoveryBriefV1(nativeInput, { operationId, expectedRecoveryHash,
    assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const receipt = await recoverMcpAvgImageRecovery(await readAuthorizedWorkspace(auth), operationId)
  if (!receipt || receipt.productionId !== native.production.id || receipt.briefHash !== native.brief?.briefHash) throw new ProjectCopyError('/source_e9364373e6f61aeffaad0c91', 'The native AVG image recovery Brief could not be verified.')
  return receipt
}

export async function recoverMcpAvgVoiceRecovery(owner: Owner, operationId: string) {
  const receipt = await recoverMcpAvgAssemblyPreparation(owner, operationId)
  if (!receipt) return undefined
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([receipt.productionId, receipt.briefRevision]).first()
  if (!row || row.briefHash !== receipt.briefHash) return undefined
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (brief.avgAssembly?.version !== 3 || await hashProductProductionValueV2(brief) !== receipt.briefHash) return undefined
  const { assembly } = parseAvgStoredAssemblyBriefV3(brief.avgAssembly)
  const recovery = assembly.voice.recovery, imageRecovery = assembly.image?.imageRecovery
  if (recovery?.version !== 1) return undefined
  return { ...receipt, sourceBuildRevision: recovery.sourceBuildRevision, sourceBuildPlanHash: recovery.sourcePlanHash,
    retainedVoices: recovery.retained.map(row => ({ requirementKey: row.requirementKey, artifactHash: row.proof.contentHash })),
    rerunVoiceRequirementKeys: recovery.rerunRequirementKeys,
    retainedImages: imageRecovery?.retained.map(row => ({ requirementKey: row.requirementKey, artifactHash: row.proof.contentHash })) ?? [],
    maximumVoiceRequests: recovery.rerunRequirementKeys.length,
    maximumImageRequests: imageRecovery?.rerunRequirementKeys.length ?? assembly.image?.mediaBatch.requirements.length ?? 0 }
}

export async function prepareMcpAvgVoiceRecovery(owner: Owner, auth: McpAuthorization, input: Prepare, operationId: string, approvedHash: string) {
  const { nativeInput, expectedRecoveryHash } = await previewMcpAvgVoiceRecovery(owner, input)
  if (expectedRecoveryHash !== approvedHash) throw changed()
  const native = await prepareAvgVoiceRecoveryBriefV1(nativeInput, { operationId, expectedRecoveryHash,
    assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const receipt = await recoverMcpAvgVoiceRecovery(await readAuthorizedWorkspace(auth), operationId)
  if (!receipt || receipt.productionId !== native.production.id || receipt.briefHash !== native.brief?.briefHash) throw new ProjectCopyError('/source_c5e192073f5ee30a55cae289', 'The native AVG recovery Brief could not be verified.')
  return receipt
}
