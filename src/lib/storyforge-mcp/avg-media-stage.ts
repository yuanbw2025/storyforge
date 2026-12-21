import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readAvgVoiceCandidateV3, stageAvgAudioReviewV3, stageAvgMediaChoiceV2, stageAvgVisualReviewV1, stageAvgVoiceChoiceV3 } from '../avg/assembly-service'
import type { AvgAuthorStageCommitAuthorityV1 } from '../avg/author-artifacts'
import { avgMediaChoiceArtifactKeyV1, avgVisualReviewArtifactKeyV1 } from '../avg/media-production-contract'
import { assertAvgSoundReviewMeasuredScopeV3 } from '../avg/sound-review'
import { parseAvgAuthorSoundReviewV3, type AvgAuthorSoundEvidenceV1 } from '../avg/sound-review-contract'
import { readAvgSoundCandidateV1, stageAvgSoundChoiceV1, stageAvgSoundReviewV1 } from '../avg/sound-workbench-service'
import { parseAvgAuthorVisualReviewV1 } from '../avg/visual-review'
import { parseAvgAuthorVisualReviewV2 } from '../avg/visual-review-contract-v2'
import { stageAvgMediaChoiceV5, stageAvgVisualReviewV2 } from '../avg/visual-review-service-v5'
import { avgVoiceChoiceArtifactKeyV1, avgVoiceReviewArtifactKeyV1 } from '../avg/voice-assembly-contract'
import type { AvgAuthorVoiceEvidenceV1 } from '../avg/voice-review-contract'
import { assertAvgVoiceReviewMeasuredScopeV1, parseAvgAuthorVoiceReviewV1 } from '../avg/voice-review'
import { db } from '../db/schema'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import type { ProductBuildArtifactRecordV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpAvgCandidateStageReceipt } from './avg-assembly-input'
import { previewMcpAvgMediaCandidate } from './avg-media-candidates'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Stage = McpToolArguments['storyforge_avg_authoring_media_candidate_stage']
type Domain = 'media' | 'voice' | 'sound'

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_2b02a99204d547a398c4fec9', 'Read the current Build, media and adopted review before preparing this candidate.'))
const same = (left: unknown, right: unknown) => canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)

interface StageAction {
  artifactKey: string
  report?: unknown
  prepareAudition?: () => Promise<PreparedAvgAudition>
  requiresAudition?: boolean
  submit: (commit: AvgAuthorStageCommitAuthorityV1, observation?: McpAvgAudioObservation) => Promise<ProductBuildArtifactRecordV1>
}

type Heard<E extends { audition: unknown }> = { audioHash: string; requestIdentityHash: string; audition: NonNullable<E['audition']> }
export type McpAvgAudioObservation = { kind: 'sound'; heard: Heard<AvgAuthorSoundEvidenceV1> } | { kind: 'voice'; heard: Heard<AvgAuthorVoiceEvidenceV1> }

type AuditionIdentity = { sourceKey: string; data: ArrayBuffer; assetKey: string; contentHash: string; requestIdentityHash: string; durationMs: number }
export type McpAvgAudition = AuditionIdentity & ({ kind: 'sound'; channelCount: number; loop: boolean; variant: 'original' | 'processed' }
  | { kind: 'voice'; text: string; maximumDurationMs: number })
interface PreparedAvgAudition {
  source: McpAvgAudition
  validate: (observation: McpAvgAudioObservation) => void
}

function parseProposedAudioReport<T extends { observations: unknown[]; unobserved: string[] }>(value: Record<string, unknown>, parse: (value: unknown) => T) {
  // An exact assessment can be proposed before playback. The native report
  // parser requires an observation or an unobserved item even at this point.
  const reviewHasNoUnobserved = Array.isArray(value.unobserved) && value.unobserved.length === 0
  const parsed = parse(reviewHasNoUnobserved ? { ...value, unobserved: [getProjectCopy().text('/source_4016e486e039d4f5b3a31d72')] } : value)
  if (parsed.observations.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_a1c4e01e658f769b6e835024', 'Use empty observations and null playback evidence. StoryForge records the author’s actual audition.'))
  return reviewHasNoUnobserved ? { ...parsed, unobserved: [] } : parsed
}

function prepareStageAction(owner: Owner, input: Stage, domain: Domain, requirementKey: string, visualVersion?: number): StageAction {
  const base = { scope: owner.scope, productionId: input.productionId, requirementKey, rawVersion: input.raw.version,
    rawContentHash: input.raw.contentHash, declaration: input.declaration }
  const audio = { ...base, processed: input.processed }
  const sound = { ...audio, raw: input.raw }
  if (input.change.kind === 'choice') {
    if (domain === 'sound') return { artifactKey: `avg.sound.choice.${requirementKey}`, submit: commit => stageAvgSoundChoiceV1(sound, commit) }
    if (domain === 'voice') return { artifactKey: avgVoiceChoiceArtifactKeyV1(requirementKey), submit: commit => stageAvgVoiceChoiceV3(audio, commit) }
    return { artifactKey: avgMediaChoiceArtifactKeyV1(requirementKey), submit: commit => visualVersion === 5
      ? stageAvgMediaChoiceV5(base, commit) : stageAvgMediaChoiceV2(audio, commit) }
  }
  try {
    if (domain === 'sound') {
      const report = parseProposedAudioReport(input.change.report, parseAvgAuthorSoundReviewV3)
      const requiresAudition = !report.unobserved.length || report.soundEvidence.checks.some(check => check.result !== 'unknown')
      const reviewed = (proof?: McpAvgAudioObservation) => {
        if (!proof && requiresAudition) throw changed()
        if (!proof) return report
        if (proof.kind !== 'sound' || proof.heard.requestIdentityHash !== report.soundEvidence.requestIdentityHash) throw changed()
        return { ...report, observations: ['audio' as const], soundEvidence: { ...report.soundEvidence, ...proof.heard } }
      }
      return { artifactKey: `avg.review.audio.${requirementKey}`, requiresAudition, report,
        submit: (commit, proof) => stageAvgSoundReviewV1({ ...sound, report: reviewed(proof) }, commit),
        prepareAudition: async () => {
          const selected = await readAvgSoundCandidateV1(sound)
          return { source: { kind: 'sound', sourceKey: selected.sourceKey, data: selected.data, assetKey: selected.asset.assetKey,
            contentHash: selected.asset.contentHash, requestIdentityHash: selected.payload.requirement.identityHash,
            durationMs: selected.measurement.durationMs, channelCount: selected.measurement.channelCount,
            loop: selected.payload.requirement.template.cue.loop, variant: input.processed ? 'processed' : 'original' },
          validate: proof => { assertAvgSoundReviewMeasuredScopeV3(reviewed(proof), { raw: selected.payload, audio: selected.measurement }) } }
        } }
    }
    if (domain === 'voice') {
      const report = parseProposedAudioReport(input.change.report, parseAvgAuthorVoiceReviewV1)
      const evidence = report.audioEvidence!
      const requiresAudition = !report.unobserved.length || evidence.checks.some(check => check.result !== 'unknown')
      const reviewed = (proof?: McpAvgAudioObservation) => {
        if (!proof && requiresAudition) throw changed()
        if (!proof) return report
        if (proof.kind !== 'voice' || proof.heard.requestIdentityHash !== evidence.requestIdentityHash) throw changed()
        return { ...report, observations: ['audio' as const], audioEvidence: { ...evidence, ...proof.heard } }
      }
      return { artifactKey: avgVoiceReviewArtifactKeyV1(requirementKey), requiresAudition, report,
        submit: (commit, proof) => stageAvgAudioReviewV3({ ...audio, report: reviewed(proof) }, commit),
        prepareAudition: async () => {
          const selected = await readAvgVoiceCandidateV3({ ...audio, version: input.raw.version, contentHash: input.raw.contentHash })
          const { requirement, request, measurement } = selected.payload
          const target = { requirement, requestIdentityHash: request.identityHash, audio: selected.processedMeasurement ?? measurement }
          return { source: { kind: 'voice', sourceKey: selected.sourceKey, data: selected.data, assetKey: selected.asset.assetKey,
            contentHash: selected.asset.contentHash, requestIdentityHash: request.identityHash, durationMs: target.audio.durationMs,
            maximumDurationMs: requirement.maximumDurationMs, text: requirement.text },
          validate: proof => { assertAvgVoiceReviewMeasuredScopeV1(reviewed(proof), target) } }
        } }
    }
    const artifactKey = avgVisualReviewArtifactKeyV1(requirementKey)
    if (visualVersion === 5) {
      const report = parseAvgAuthorVisualReviewV2(input.change.report)
      return { artifactKey, report, submit: commit => stageAvgVisualReviewV2({ ...base, report }, commit) }
    }
    const report = parseAvgAuthorVisualReviewV1(input.change.report)
    return { artifactKey, report, submit: commit => stageAvgVisualReviewV1({ ...base, report }, commit) }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_11f2284348f009d76a914621', 'The observations did not match the native AVG review contract for this media.'))
  }
}

export async function previewMcpAvgMediaStage(owner: Owner, input: Stage) {
  const match = /^avg\.(media|sound|voice)\.raw\.(.+)$/.exec(input.raw.artifactKey)
  if (!match) throw mcpUnavailable()
  const domain = match[1] as Domain
  const requirementKey = match[2]
  const { current, row: raw } = await previewMcpAvgMediaCandidate(owner, { ...input, ...input.raw })
  if (!current.current || !['authorized', 'building'].includes(current.build.status)) throw changed()
  const processedKey = `avg.${domain}.processed.${requirementKey}`
  if (!!input.processed !== current.outputs.has(processedKey) || (input.processed && input.processed.artifactKey !== processedKey)) throw changed()
  const processed = input.processed && (await previewMcpAvgMediaCandidate(owner, { ...input, ...input.processed })).row
  const action = prepareStageAction(owner, input, domain, requirementKey, current.visualVersion)
  const task = current.plan.tasks.find(task => task.executionMode === 'human-import' && task.outputArtifactKeys.includes(action.artifactKey))
  if (!task) throw mcpUnavailable()
  if (input.change.kind === 'choice') {
    const reviewKey = task.inputArtifactKeys.find(key => key.startsWith('avg.review.'))
    if (reviewKey) {
      const rows = await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([input.buildId, reviewKey])
        .filter(row => row.status === 'accepted' && row.controlEpoch === current.build.controlEpoch).limit(2).toArray()
      if (rows.length !== 1 || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', rows[0], { owner: 'work' })) throw changed()
    }
  }
  const content = { raw: input.raw, processed: input.processed ?? null, change: input.change.kind, report: action.report ?? null }
  const hash = await hashProductProductionValueV2(content)
  const mediaReview = action.report ? (domain === 'media' ? 'visual' as const : 'audio' as const) : undefined
  const artifact = { artifactKey: action.artifactKey, buildId: input.buildId, hash, declaration: input.declaration,
    json: JSON.stringify(content, null, 2), mediaReview, requiresAudition: action.requiresAudition }
  return { current, raw, processed, action, review: { ...current.review, artifact } }
}

export async function stageMcpAvgMediaCandidate(owner: Owner, auth: McpAuthorization, input: Stage, operationId: string, approvedHash: string,
  observation?: McpAvgAudioObservation) {
  const { current, raw, processed, action, review } = await previewMcpAvgMediaStage(owner, input)
  if (review.artifact.hash !== approvedHash) throw changed()
  if (action.requiresAudition && !observation) throw changed()
  const sources = processed ? [raw, processed] : [raw]
  const saved = await action.submit({ operationId, tables: [], assertCurrent: async transaction => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    const build = await transaction.table(db.productBuilds.name).get(input.buildId)
    const production = await transaction.table(db.productProductions.name).get(input.productionId)
    if (!build || !production || !same(build, current.build) || !same(production, current.production)) throw changed()
    const artifacts = transaction.table<ProductBuildArtifactRecordV1, number>(db.productBuildArtifacts.name)
    for (const source of sources) {
      const currentSource = await artifacts.get(source.id!)
      if (!currentSource || !same(source, currentSource)) throw changed()
    }
  } }, observation)
  const authorized = await readAuthorizedWorkspace(auth)
  const actual = saved.id == null ? undefined : await db.productBuildArtifacts.get(saved.id)
  if (!actual || actual.buildId !== input.buildId || actual.artifactKey !== review.artifact.artifactKey || actual.status !== 'pending' ||
      !same(actual, saved) || !await assertRecordInScope(authorized.scope, 'productBuildArtifacts', actual, { owner: 'work' })) throw changed()
  const result = await readMcpAvgCandidateStageReceipt(actual)
  return { state: actual.authorStageOperationId === operationId ? 'candidate_ready' as const : 'completed' as const, result }
}
