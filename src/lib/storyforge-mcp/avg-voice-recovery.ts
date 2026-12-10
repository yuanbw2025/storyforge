import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { prepareAvgVoiceRecoveryBriefV1, previewAvgVoiceRecoveryBriefV1, readAvgRawVoiceCandidateV3,
  readAvgRetainedImageCandidateBytesV1, readAvgVoiceRecoveryOptionsV1 } from '../avg/assembly-service'
import { avgVoiceProductionEnabledV3 } from '../avg/assembly-contract'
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
type RequestedRetention = Prepare['retainVoices'][number]
type RecoveryMediaKind = 'voice' | 'image'
export type AvgVoiceRecoveryReview = { buildId: number; buildRevision: number; declaration: string; maximumVoiceRequests: number; maximumImageRequests: number;
  items: Array<{ kind: RecoveryMediaKind; requirementKey: string; label: string; retained: boolean; voiceId?: string; costUsd?: number | null }> }

const changed = () => new McpActionError('conflict', 'Review the recovery options for the exact stopped AVG Build and current author draft.')

async function recoveryOptions(owner: Owner, input: Options, expectedRevision?: string) {
  const current = await readMcpAvgDraft(owner, expectedRevision === undefined ? undefined : { expectedRevision })
  if (current.draft.productionId !== input.productionId || !current.draft.editorJson) throw mcpUnavailable()
  const options = await readAvgVoiceRecoveryOptionsV1(owner.scope, input.productionId).catch(() => { throw changed() })
  if (options.buildId !== input.buildId || options.buildRevision !== input.buildRevision) throw changed()
  return { ...current, options }
}

export async function readMcpAvgVoiceRecoveryOptions(owner: Owner, input: Options) {
  const { options, summary } = await recoveryOptions(owner, input)
  return { ...input, expectedRevision: summary.expectedRevision,
    voices: options.voices.map(row => ({ requirementKey: row.requirementKey, voiceId: row.voiceId, costUsd: row.costUsd,
      artifactHash: row.contentHash, bytesHash: row.asset?.contentHash ?? null, retryBlocker: row.retryBlocker || null })),
    images: options.images?.items.map(row => ({ requirementKey: row.requirementKey,
      artifactHash: row.proof?.contentHash ?? null, bytesHash: row.asset?.contentHash ?? null, retryBlocker: row.retryBlocker || null })) ?? null }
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
    checkOriginal(original, row && { artifactHash: row.proof?.contentHash ?? null, bytesHash: row.asset?.contentHash ?? null })
  }
  const retainedRequirementKeys = input.retainVoices.map(row => row.requirementKey)
  const retainedImageRequirementKeys = input.retainImages?.map(row => row.requirementKey)
  if (options.images?.items.some(row => row.retryBlocker && !retainedImageRequirementKeys?.includes(row.requirementKey)))
    throw new McpActionError('conflict', 'The stopped Build has an unresolved original image request. Review its native recovery status before preparing a replacement.')
  const workspace = parseAvgAuthorWorkspaceV1(draft.editorJson)
  const pendingImages = workspace.mediaBatch?.requirements ?? []
  if (retainedImageRequirementKeys?.some(key => !pendingImages.some(row => row.requirementKey === key))) throw changed()
  const nativeInput = { scope: owner.scope, productionId: input.productionId, expectedDraftRevision: draft.revision,
    expectedBuildId: input.buildId, expectedBuildRevision: input.buildRevision, retainedRequirementKeys, retainedImageRequirementKeys, declaration: input.declaration }
  const { voiceRecovery, imageRecovery } = await previewAvgVoiceRecoveryBriefV1(nativeInput).catch(() => { throw changed() })
  const recovery: AvgVoiceRecoveryReview = { buildId: input.buildId, buildRevision: input.buildRevision, declaration: input.declaration,
    maximumVoiceRequests: voiceRecovery.rerunRequirementKeys.length,
    maximumImageRequests: pendingImages.filter(row => !retainedImageRequirementKeys?.includes(row.requirementKey)).length,
    items: [...options.voices.map(row => ({ kind: 'voice' as const, requirementKey: row.requirementKey, label: row.text,
      voiceId: row.voiceId, costUsd: row.costUsd, retained: retainedRequirementKeys.includes(row.requirementKey) })),
    ...pendingImages.map(row => ({ kind: 'image' as const, requirementKey: row.requirementKey, label: row.name,
      retained: retainedImageRequirementKeys?.includes(row.requirementKey) ?? false }))] }
  const expectedRecoveryHash = await hashProductProductionValueV2({ voiceRecovery, imageRecovery: imageRecovery ?? null })
  const review = { ...current.review, voiceRecovery: recovery }
  return { nativeInput, review, expectedRecoveryHash }
}

export async function readMcpAvgVoiceRecoveryOriginal(owner: Owner, input: Prepare, kind: RecoveryMediaKind, requirementKey: string) {
  const source = (kind === 'voice' ? input.retainVoices : input.retainImages)?.find(row => row.requirementKey === requirementKey)
  if (!source) throw mcpUnavailable()
  const { options } = await recoveryOptions(owner, input, input.expectedRevision)
  const row = kind === 'voice' ? options.voices.find(row => row.requirementKey === requirementKey)
    : options.images?.items.find(row => row.requirementKey === requirementKey)
  const version = row && ('version' in row ? row.version : row.proof?.artifactVersion)
  if (typeof version !== 'number') throw changed()
  const args = { scope: owner.scope, productionId: input.productionId, requirementKey, version, contentHash: source.artifactHash }
  const actual = await (kind === 'voice' ? readAvgRawVoiceCandidateV3(args) : readAvgRetainedImageCandidateBytesV1(args)).catch(() => { throw changed() })
  if (actual.asset.contentHash !== source.bytesHash) throw changed()
  return new Blob([actual.data], { type: actual.asset.mimeType })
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
  if (!receipt || receipt.productionId !== native.production.id || receipt.briefHash !== native.brief?.briefHash) throw Error('The native AVG recovery Brief could not be verified.')
  return receipt
}
