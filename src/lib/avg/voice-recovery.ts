import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../db/schema'
import type { ProductBuildArtifactRecordV1, ProductBuildRecordV1, ProductProductionBriefV3, WorkspaceScope } from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { verifyAvgHistoricalRawVoiceArtifactV1 } from '../product-production/artifact-store'
import { assertAvgStoredAssemblyBriefV3, encodeAvgStoredAssemblyBriefV3 } from './voice-assembly-storage'
import type { AvgAssemblyBriefV3 } from './voice-assembly-contract'
import { stringifyAvgExactJsonV1 } from './voice-exact-storage'
import { assertAvgRawVoiceArtifactV1, type AvgRawVoicePayloadV1 } from './voice-raw-contract'
import { assertAvgOriginalVoiceResponseV1 } from './voice-response-proof'
import { parseAvgRetainedVoiceProofV1, parseAvgVoiceRecoveryV1, type AvgRetainedVoiceProofV1 } from './voice-recovery-contract'
import { assertAvgNoUnresolvedVoiceRequestsV1 } from './voice-request-safety'
import type { AvgVoiceSpeechRequestV1 } from './voice-request-contract'
import { inspectAvgVoiceBytesV1 } from './voice-decoder'
import { avgVoiceProductionBudgetV3 } from './voice-production-policy'
import { avgVoiceRecoveryParentNumber, parseAvgVoiceRecovery } from './voice-local-repair-contract'
import { readAvgVoiceLocalRepairAdoptionV2 } from './voice-local-repair-evidence'

const same = (a: unknown, b: unknown) => stringifyAvgExactJsonV1(a) === stringifyAvgExactJsonV1(b)
const MAXIMUM_VOICE_LINEAGE = 64
function pure<T>(read: () => Promise<T>): PromiseLike<T> {
  return Dexie.currentTransaction ? Dexie.waitFor(Dexie.ignoreTransaction(read), 20_000) : read()
}

/** Recovery authorization is separate from the immutable request definition. */
export function hashAvgVoiceDeclarationForRecoveryV1(voice: AvgAssemblyBriefV3['voice']) {
  const { recovery: _recovery, ...declaration } = voice
  return hashProductProductionValueV2(stringifyAvgExactJsonV1(declaration))
}

/** Only prospective paid requests enter the unknown-result deny guard.
 * Keeping an already proved result never retransmits its original request. */
export function avgPendingVoiceRequestsV1(assembly: AvgAssemblyBriefV3, requests: AvgVoiceSpeechRequestV1[]) {
  return requests.filter(request => !assembly.voice.recovery?.retained.some(r => r.requirementKey === request.requirementKey))
}

async function voiceRecoveryBase(input: {
  scope: WorkspaceScope; productionId: number; assembly: Pick<AvgAssemblyBriefV3, 'voice'>
}) {
  const value = input.assembly.voice.recovery
  if (!value) throw new SfProjectCopyError("/source_43ae3b16df0459c4f7b89869", '[avg-voice] 缺少冻结的保留配音方案')
  const recovery = parseAvgVoiceRecovery(value, input.assembly.voice.batch)
  let sourceProductionId = input.productionId
  if (recovery.version === 2) {
    const rows = await db.productProductions.where('workId').equals(input.scope.workId)
      .filter(p => p.productType === 'avg' && p.productionKey === recovery.sourceProductionKey).limit(2).toArray()
    if (rows.length !== 1 || !rows[0].id || !await assertRecordInScope(input.scope, 'productProductions', rows[0], { owner: 'work' })) {
      throw new SfProjectCopyError("/source_97d40bcbe0bc2f3eb8b3b93a", '[avg-voice-repair] 原配音制作来源不存在、重复或跨作品')
    }
    sourceProductionId = rows[0].id
  }
  const build = await db.productBuilds.where('[productionId+buildNumber]').equals([sourceProductionId, recovery.sourceBuildNumber]).first()
  if (!build?.id || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })
    || build.stateRevision !== recovery.sourceBuildRevision
    || !['cancelled', 'failed', 'recovery-required', 'paused', 'preview-ready', 'release-ready', 'released'].includes(build.status)) throw new SfProjectCopyError("/source_4c041df0640ca943420f6de3", '[avg-voice] 保留配音的来源版本已变化或仍在执行')
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([sourceProductionId, build.briefRevision]).first()
  if (!row || !await assertRecordInScope(input.scope, 'productProductionBriefs', row, { owner: 'work' })
    || row.briefHash !== recovery.sourceBriefHash || build.briefHash !== recovery.sourceBriefHash
    || build.planHash !== recovery.sourcePlanHash || !['authorized', 'superseded'].includes(row.status)
    || row.authorizedAt !== build.authorizedAt) throw new SfProjectCopyError("/source_0b0cb69fdc1c4fa5f29a307d", '[avg-voice] 保留配音缺少准确来源 Brief')
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (brief.avgAssembly?.version !== 3) throw new SfProjectCopyError("/source_1d13e770879e2c3bff2da015", '[avg-voice] 保留配音必须来自真实 AVG V3 版本')
  const source = await pure(() => assertAvgStoredAssemblyBriefV3(brief.avgAssembly))
  if (await hashAvgVoiceDeclarationForRecoveryV1(source.assembly.voice) !== recovery.sourceVoiceHash
    || await hashAvgVoiceDeclarationForRecoveryV1(input.assembly.voice) !== (recovery.version === 2 ? recovery.targetVoiceHash : recovery.sourceVoiceHash)
    || await hashProductProductionValueV2(brief) !== build.briefHash) {
    throw new SfProjectCopyError("/source_f06b935b08a4c275f584f9b0", '[avg-voice] 规范来源、台词、音色、演法或路由已改变，不能在同批恢复中复用旧音频')
  }
  const plan = parseProductProductionPlanV3(build.planJson, brief, build.briefHash)
  if (plan.controlEpoch !== recovery.sourceControlEpoch || await hashProductProductionValueV2(plan) !== recovery.sourcePlanHash) throw new SfProjectCopyError("/source_792121cf34f30d8cb4389a32", '[avg-voice] 恢复来源的准确 Plan 已变化')
  let adoption: Awaited<ReturnType<typeof readAvgVoiceLocalRepairAdoptionV2>> | undefined
  if (recovery.version === 2) {
    const target = input.assembly.voice, original = source.assembly.voice
    const r = target.batch.requirements[0], preset = target.batch.presets[0]
    if (!same(r, original.batch.requirements.find(e => e.requirementKey === r.requirementKey))
      || !same(preset, original.batch.presets.find(e => e.presetKey === r.presetKey))
      || target.batch.sourceInputHash !== original.batch.sourceInputHash || !same(target.protocol, original.protocol) || !same(target.binding, original.binding)) {
      throw new SfProjectCopyError("/source_50c03ba245cd5af89da37f1a", '[avg-voice-repair] 本地音量返修不能修改原句、演法、音色、请求或权利')
    }
    adoption = await readAvgVoiceLocalRepairAdoptionV2({ ...input, sourceBuildId: build.id, repair: recovery })
    if (!same(adoption.requirement, r) || adoption.sourceWorldContentHash !== brief.source.worldContentHash) throw new SfProjectCopyError("/source_c885616d062f8a488566adde", '[avg-voice-repair] 原采用版本与准确返修句或世界来源不一致')
  }
  return { recovery, build: build as ProductBuildRecordV1 & { id: number }, brief, source, adoption }
}

interface VoiceRecoveryReadInput {
  scope: WorkspaceScope; productionId: number; assembly: Pick<AvgAssemblyBriefV3, 'voice'>; requirementKey: string
}

async function readVoiceRecoveryRaw(input: VoiceRecoveryReadInput, expectedProof: AvgRetainedVoiceProofV1 | undefined, visited: number[],
  verifiedBase?: Awaited<ReturnType<typeof voiceRecoveryBase>>) {
  const { recovery, build, brief, source } = verifiedBase ?? await voiceRecoveryBase(input)
  if (visited.length >= MAXIMUM_VOICE_LINEAGE || visited.includes(recovery.sourceBuildNumber)) throw new SfProjectCopyError("/source_1563ea5d2625849d6ec885a1", '[avg-voice] 保留配音谱系缺失、成环或超限')
  const rows = expectedProof ? [] : await db.productBuildArtifacts.where('[buildId+artifactKey]')
    .equals([build.id, `avg.voice.raw.${input.requirementKey}`]).filter(r => r.status === 'accepted' && r.controlEpoch === recovery.sourceControlEpoch).toArray()
  if (!expectedProof && rows.length !== 1) throw new SfProjectCopyError("/source_00cbbbdf040ad27a2369d09f", '[avg-voice] 原版本没有可核实的准确配音')
  const proved = await verifyAvgHistoricalRawVoiceArtifactV1({ scope: input.scope, buildId: build.id,
    expectedBuildRevision: recovery.sourceBuildRevision, expectedBriefHash: recovery.sourceBriefHash,
    expectedPlanHash: recovery.sourcePlanHash, sourceControlEpoch: recovery.sourceControlEpoch,
    artifactKey: expectedProof?.artifactKey ?? rows[0]!.artifactKey, version: expectedProof?.artifactVersion ?? rows[0]!.version,
    contentHash: expectedProof?.contentHash ?? rows[0]!.contentHash })
  const proof = parseAvgRetainedVoiceProofV1(proved.provenance)
  if (expectedProof && !same(proof, expectedProof)) throw new SfProjectCopyError("/source_389b0921ed453d1d0b32a5ec", '[avg-voice] 保留配音证明已变化')
  const capability = brief.capabilityRequirements.find(c => c.requirementKey === 'avg.media.voice')!
  const raw = await pure(() => assertAvgRawVoiceArtifactV1({ assembly: source.assembly, capability, row: proved.artifact }))
  const origin = await assertAvgRawVoiceOriginV1({ scope: input.scope, build, assembly: source.assembly,
    row: proved.artifact, raw: raw.payload }, [...visited, build.buildNumber])
  const measured = (await pure(() => inspectAvgVoiceBytesV1({ data: origin.data, assetKey: raw.asset.assetKey,
    contentHash: raw.asset.contentHash, maximumDurationMs: raw.payload.requirement.maximumDurationMs }))).measurement
  if (measured.channelCount !== raw.payload.measurement.channelCount || measured.sampleCount !== raw.payload.measurement.sampleCount
    || measured.sourceSampleRateHz !== raw.payload.measurement.sourceSampleRateHz
    || Math.abs(measured.durationMs - raw.payload.measurement.durationMs) > 1) throw new SfProjectCopyError("/source_c593d0106a28eb7e18dd5243", '[avg-voice] 保留音频的当前解码与原始 PCM 不一致')
  return { artifact: proved.artifact, proof, ...raw, origin }
}

export function readAvgVoiceRecoverySourceV1(input: VoiceRecoveryReadInput, visited: number[] = []) {
  const retained = input.assembly.voice.recovery?.retained.find(r => r.requirementKey === input.requirementKey)
  if (!retained) throw new SfProjectCopyError("/source_6f21bf06a369602c47d6bf44", '[avg-voice] 该句没有冻结的原音频保留授权')
  return readVoiceRecoveryRaw(input, retained.proof, visited)
}

/** Read-only proof that a retake may replace this exact old draft asset.
 * The new clip must still have its own current author choice. */
export function readAvgVoiceRecoveryReplacementV1(input: VoiceRecoveryReadInput) {
  if (input.assembly.voice.recovery?.version === 2) return readLocalRepairReplacement(input)
  if (!input.assembly.voice.recovery?.rerunRequirementKeys.includes(input.requirementKey)) throw new SfProjectCopyError("/source_e2da17450ee55b2ac5564315", '[avg-voice] 该句没有明确重做授权')
  return readVoiceRecoveryRaw(input, undefined, [])
}

async function readLocalRepairReplacement(input: VoiceRecoveryReadInput) {
  const base = await voiceRecoveryBase(input)
  if (base.recovery.version !== 2 || base.recovery.retained[0].requirementKey !== input.requirementKey || !base.adoption) throw new SfProjectCopyError("/source_a6dc724287d2878f4680c1be", '[avg-voice-repair] 该句不属于准确局部返修')
  return base.adoption
}

/** Prospective local-only preflight over an actual saved declaration. */
export async function assertAvgVoiceLocalRepairSourcesV2(input: {
  scope: WorkspaceScope; productionId: number; voice: AvgAssemblyBriefV3['voice']
}) {
  return voiceRecoveryBase({ ...input, assembly: { voice: input.voice } })
}

/** Follow real zero-call producer receipts to the original saved HTTP body.
 * Never copy that body into a new Run as if another provider call occurred. */
export async function assertAvgRawVoiceOriginV1(input: {
  scope: WorkspaceScope; build: ProductBuildRecordV1; assembly: AvgAssemblyBriefV3
  row: ProductBuildArtifactRecordV1; raw: AvgRawVoicePayloadV1
}, visited: number[] = []): Promise<Awaited<ReturnType<typeof assertAvgOriginalVoiceResponseV1>>> {
  const recovery = input.assembly.voice.recovery
  const retained = recovery?.retained.some(r => r.requirementKey === input.raw.requirement.requirementKey)
  if (!retained) return assertAvgOriginalVoiceResponseV1(input)
  if (input.row.buildId !== input.build.id || input.build.parentBuildNumber !== avgVoiceRecoveryParentNumber(recovery!)
    || recovery!.version === 1 && recovery!.sourceBuildNumber >= input.build.buildNumber) throw new SfProjectCopyError("/source_eef228926007ec55945235d3", '[avg-voice] 保留配音的父版本谱系不可验证')
  const prior = await readAvgVoiceRecoverySourceV1({ scope: input.scope, productionId: input.build.productionId,
    assembly: input.assembly, requirementKey: input.raw.requirement.requirementKey }, visited)
  const quality = JSON.parse(input.row.qualityJson) as Record<string, unknown>
  if (quality.schema !== 'storyforge.avg.raw-voice-revalidation' || quality.version !== 1 || quality.noProviderRequest !== true
    || !same(quality.retainedOrigin, prior.proof) || input.row.payloadJson !== prior.artifact.payloadJson
    || input.row.metadataJson !== prior.artifact.metadataJson || input.row.rightsJson !== prior.artifact.rightsJson
    || input.row.contentHash !== prior.artifact.contentHash) throw new SfProjectCopyError("/source_1f47809937367a485479da54", '[avg-voice] 保留配音不能替换原音频、请求、权利或费用')
  return prior.origin
}

export async function validateAvgVoiceRecoveryV1(input: {
  scope: WorkspaceScope; productionId: number; brief: ProductProductionBriefV3; targetBuild?: ProductBuildRecordV1
  checkProspectiveRequests?: boolean
}) {
  if (input.brief.avgAssembly?.version !== 3) return
  const { assembly, requests } = await pure(() => assertAvgStoredAssemblyBriefV3(input.brief.avgAssembly))
  const recovery = assembly.voice.recovery
  if (!recovery) return
  const base = await voiceRecoveryBase({ ...input, assembly })
  const priorCapability = base.brief.capabilityRequirements.find(c => c.requirementKey === 'avg.media.voice')
  const currentCapability = input.brief.capabilityRequirements.find(c => c.requirementKey === 'avg.media.voice')
  if (!priorCapability || !currentCapability) throw new SfProjectCopyError("/source_a2e40850c2306f10e47f37ff", '[avg-voice] 恢复缺少准确配音能力')
  const { maximumRequestCost: _priorRequestCost, maximumTotalCost: _priorTotalCost, ...priorIdentity } = priorCapability
  const { maximumRequestCost: _currentRequestCost, maximumTotalCost: _currentTotalCost, ...currentIdentity } = currentCapability
  if (!same(priorIdentity, currentIdentity)) throw new SfProjectCopyError("/source_108beffe94ac92ee61f54f1c", '[avg-voice] 同批恢复的能力、外发或权利策略已变化')
  if (input.targetBuild && (input.targetBuild.parentBuildNumber !== avgVoiceRecoveryParentNumber(recovery)
    || base.build.productionId === input.targetBuild.productionId && base.build.buildNumber >= input.targetBuild.buildNumber)) throw new SfProjectCopyError("/source_df8f4828a867a1b3067b39f5", '[avg-voice] 当前配音恢复的父版本不一致')
  const pending = avgPendingVoiceRequestsV1(assembly, requests)
  if (pending.length && input.checkProspectiveRequests !== false) await assertAvgNoUnresolvedVoiceRequestsV1({ scope: input.scope, requests: pending })
  for (const retained of recovery.retained) {
    const sourceInput = { ...input, assembly, requirementKey: retained.requirementKey }
    // Local repair has already proved this exact base in this invocation.
    // Physical original/response checks still run; V1 keeps its old path.
    if (recovery.version === 2) await readVoiceRecoveryRaw(sourceInput, retained.proof, [], base)
    else await readAvgVoiceRecoverySourceV1(sourceInput)
  }
}

export async function prepareAvgVoiceRecoveryV1(input: {
  scope: WorkspaceScope; productionId: number; expectedBuildId: number; expectedBuildRevision: number
  retainedRequirementKeys: string[]; declaration: string
}) {
  const build = await db.productBuilds.get(input.expectedBuildId)
  if (!build?.id || !await assertRecordInScope(input.scope, 'productBuilds', build, { owner: 'work' })
    || build.productionId !== input.productionId || build.stateRevision !== input.expectedBuildRevision || build.previewHash
    || !['cancelled', 'failed', 'recovery-required'].includes(build.status)) throw new SfProjectCopyError("/source_4a31ae988e18150c3afa1947", '[avg-voice] 请先明确停止或处理失败，再准备未封存配音恢复方案')
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([input.productionId, build.briefRevision]).first()
  if (!row || !await assertRecordInScope(input.scope, 'productProductionBriefs', row, { owner: 'work' })) throw new SfProjectCopyError("/source_2648a1c2cfea20f1c74064cb", '[avg-voice] 配音恢复来源缺失')
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (brief.avgAssembly?.version !== 3) throw new SfProjectCopyError("/source_0c57a40e51206ecde0b90087", '[avg-voice] 恢复需要真实配音版本')
  const { assembly } = await pure(() => assertAvgStoredAssemblyBriefV3(brief.avgAssembly))
  const plan = parseProductProductionPlanV3(build.planJson, brief, build.briefHash), retained = []
  for (const requirementKey of input.retainedRequirementKeys) {
    const matches = await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([build.id, `avg.voice.raw.${requirementKey}`])
      .filter(r => r.status === 'accepted' && r.controlEpoch === plan.controlEpoch).toArray()
    if (matches.length !== 1) throw new SfProjectCopyError("/source_c9825485106b396910facacb", '[avg-voice] 选定句子没有准确可保留的原始音频')
    const proof = await verifyAvgHistoricalRawVoiceArtifactV1({ scope: input.scope, buildId: build.id,
      expectedBuildRevision: build.stateRevision, expectedBriefHash: build.briefHash, expectedPlanHash: build.planHash,
      sourceControlEpoch: plan.controlEpoch, artifactKey: matches[0]!.artifactKey, version: matches[0]!.version, contentHash: matches[0]!.contentHash })
    retained.push({ requirementKey, proof: parseAvgRetainedVoiceProofV1(proof.provenance) })
  }
  const recovery = parseAvgVoiceRecoveryV1({ schema: 'storyforge.avg.voice-recovery', version: 1,
    sourceBuildNumber: build.buildNumber, sourceBuildRevision: build.stateRevision, sourceBriefHash: build.briefHash,
    sourcePlanHash: build.planHash, sourceControlEpoch: plan.controlEpoch, sourceVoiceHash: await hashAvgVoiceDeclarationForRecoveryV1(assembly.voice),
    retained, rerunRequirementKeys: assembly.voice.batch.requirements.filter(r => !input.retainedRequirementKeys.includes(r.requirementKey)).map(r => r.requirementKey),
    declaration: input.declaration }, assembly.voice.batch)
  const next = { ...assembly, voice: { ...assembly.voice, recovery } }
  await voiceRecoveryBase({ scope: input.scope, productionId: input.productionId, assembly: next })
  const pending = avgPendingVoiceRequestsV1(next, (await pure(() => assertAvgStoredAssemblyBriefV3(brief.avgAssembly))).requests)
  if (pending.length) await assertAvgNoUnresolvedVoiceRequestsV1({ scope: input.scope, requests: pending })
  for (const item of retained) await readAvgVoiceRecoverySourceV1({ scope: input.scope, productionId: input.productionId, assembly: next, requirementKey: item.requirementKey })
  return { recovery, sourceBrief: brief }
}

/** A reviewable evolution never inherits its parent's retention authority. */
export async function resetAvgVoiceRecoveryForEvolutionV1(brief: ProductProductionBriefV3) {
  if (brief.avgAssembly?.version !== 3) return {}
  const stored = brief.avgAssembly
  return pure(async () => {
    const { assembly } = await assertAvgStoredAssemblyBriefV3(stored)
    if (!assembly.voice.recovery && !assembly.image?.imageRecovery) return {}
    delete assembly.voice.recovery
    if (assembly.image) delete assembly.image.imageRecovery
    return { avgAssembly: await encodeAvgStoredAssemblyBriefV3(assembly),
      productionBudget: avgVoiceProductionBudgetV3(assembly, brief.productionBudget.maximumCostUsd, brief.avgAudioProcessing) }
  })
}
