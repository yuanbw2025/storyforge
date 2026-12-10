import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { stageAvgAudioReviewV3, stageAvgMediaChoiceV2, stageAvgVisualReviewV1, stageAvgVoiceChoiceV3 } from '../avg/assembly-service'
import type { AvgAuthorStageCommitAuthorityV1 } from '../avg/author-artifacts'
import { avgMediaChoiceArtifactKeyV1, avgVisualReviewArtifactKeyV1 } from '../avg/media-production-contract'
import { parseAvgAuthorSoundReviewV3 } from '../avg/sound-review-contract'
import { stageAvgSoundChoiceV1, stageAvgSoundReviewV1 } from '../avg/sound-workbench-service'
import { parseAvgAuthorVisualReviewV1 } from '../avg/visual-review'
import { parseAvgAuthorVisualReviewV2 } from '../avg/visual-review-contract-v2'
import { stageAvgMediaChoiceV5, stageAvgVisualReviewV2 } from '../avg/visual-review-service-v5'
import { avgVoiceChoiceArtifactKeyV1, avgVoiceReviewArtifactKeyV1 } from '../avg/voice-assembly-contract'
import { parseAvgAuthorVoiceReviewV1 } from '../avg/voice-review'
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

const changed = () => new McpActionError('conflict', 'Read the current Build, media and adopted review before preparing this candidate.')
const same = (left: unknown, right: unknown) => canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)

interface StageAction {
  artifactKey: string
  report?: unknown
  submit: (commit: AvgAuthorStageCommitAuthorityV1) => Promise<ProductBuildArtifactRecordV1>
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
      const report = parseAvgAuthorSoundReviewV3(input.change.report)
      return { artifactKey: `avg.review.audio.${requirementKey}`, report, submit: commit => stageAvgSoundReviewV1({ ...sound, report }, commit) }
    }
    if (domain === 'voice') {
      const report = parseAvgAuthorVoiceReviewV1(input.change.report)
      return { artifactKey: avgVoiceReviewArtifactKeyV1(requirementKey), report, submit: commit => stageAvgAudioReviewV3({ ...audio, report }, commit) }
    }
    const artifactKey = avgVisualReviewArtifactKeyV1(requirementKey)
    if (visualVersion === 5) {
      const report = parseAvgAuthorVisualReviewV2(input.change.report)
      return { artifactKey, report, submit: commit => stageAvgVisualReviewV2({ ...base, report }, commit) }
    }
    const report = parseAvgAuthorVisualReviewV1(input.change.report)
    return { artifactKey, report, submit: commit => stageAvgVisualReviewV1({ ...base, report }, commit) }
  } catch {
    throw new McpActionError('invalid_input', 'The observations did not match the native AVG review contract for this media.')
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
    json: JSON.stringify(content, null, 2), mediaReview }
  return { current, raw, processed, action, review: { ...current.review, artifact } }
}

export async function stageMcpAvgMediaCandidate(owner: Owner, auth: McpAuthorization, input: Stage, operationId: string, approvedHash: string) {
  const { current, raw, processed, action, review } = await previewMcpAvgMediaStage(owner, input)
  if (review.artifact.hash !== approvedHash) throw changed()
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
  } })
  const authorized = await readAuthorizedWorkspace(auth)
  const actual = saved.id == null ? undefined : await db.productBuildArtifacts.get(saved.id)
  if (!actual || actual.buildId !== input.buildId || actual.artifactKey !== review.artifact.artifactKey || actual.status !== 'pending' ||
      !same(actual, saved) || !await assertRecordInScope(authorized.scope, 'productBuildArtifacts', actual, { owner: 'work' })) throw changed()
  const result = await readMcpAvgCandidateStageReceipt(actual)
  return { state: actual.authorStageOperationId === operationId ? 'candidate_ready' as const : 'completed' as const, result }
}
