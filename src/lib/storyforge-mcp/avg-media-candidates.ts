import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readAvgProcessedImageCandidateBytesV1, readAvgRawImageCandidateBytesV2, readAvgRawVoiceCandidateV3,
  readAvgRetainedImageCandidateBytesV1, readAvgVoiceCandidateV3 } from '../avg/assembly-service'
import { readAvgProcessedImageCandidateBytesV5, readAvgRawImageCandidateBytesV5 } from '../avg/media-candidate-preview-v5'
import { readAvgRawSoundCandidateV1, readAvgSoundCandidateV1 } from '../avg/sound-workbench-service'
import { readAvgHistoricalImageCandidateBytesV4 } from '../avg/visual-image-history'
import { db } from '../db/schema'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import type { ProductBuildArtifactRecordV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { productMediaFilename } from './attachments'
import { requireOwnedAvgBuild } from './avg-assembly-input'
import { readMcpAvgDraft } from './avg-authoring'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_avg_authoring_media_candidate_list']
type Read = McpToolArguments['storyforge_avg_authoring_media_candidate_read']
type Reference = Pick<ProductBuildArtifactRecordV1, 'artifactKey' | 'version' | 'contentHash'>

const mediaKey = /^avg\.(media|voice|sound)\.(raw|processed)\.(.+)$/
const retainedImageStates = ['cancelled', 'failed', 'recovery-required']
const historicalStates = [...retainedImageStates, 'paused', 'preview-ready', 'release-ready', 'released']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_6c3fbd4ebe88b38aab601b9a', 'Read the exact current AVG media candidate and its Build revision before disclosure.'))

export async function readMcpAvgMediaBuild(owner: Owner, input: Pick<List, 'productionId' | 'buildId'>) {
  const { review } = await readMcpAvgDraft(owner)
  const build = await requireOwnedAvgBuild(owner, input.productionId, input.buildId)
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['avg'])
  const row = details.briefHistory.find(brief => brief.revision === build.briefRevision && brief.briefHash === build.briefHash)
  if (!row || !build.planHash || !['authorized', 'superseded'].includes(row.status)) throw mcpUnavailable()
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (!brief.avgAssembly && !brief.avgVisualPlanning && !brief.avgSoundPlanning) throw mcpUnavailable()
  const plan = parseProductProductionPlanV3(build.planJson, brief, build.briefHash)
  if (plan.buildNumber !== build.buildNumber || await hashProductProductionValueV2(plan) !== build.planHash) throw changed()
  const historical = historicalStates.includes(build.status)
  const current = details.build?.id === build.id
  const visualVersion = brief.avgVisualPlanning?.version
  if (!current && (!historical || visualVersion === undefined)) throw mcpUnavailable()
  const outputs = new Set(plan.tasks.flatMap(task => task.outputArtifactKeys).filter(key => {
    const parts = mediaKey.exec(key)
    return !!parts && (current || (parts[1] === 'media' && (visualVersion === 5 || parts[2] === 'raw')))
  }))
  return { build, production: details.production, plan, review, visualVersion, current, historical, outputs }
}

type Build = Awaited<ReturnType<typeof readMcpAvgMediaBuild>>

function reference(row: Reference): Reference {
  return { artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash }
}

function belongsToBuild(current: Build, row: ProductBuildArtifactRecordV1) {
  return row.buildId === current.build.id && row.status === 'accepted' && row.controlEpoch === current.plan.controlEpoch &&
    row.blobObjectId != null && current.outputs.has(row.artifactKey)
}

export async function listMcpAvgMediaCandidates(owner: Owner, input: List) {
  const current = await readMcpAvgMediaBuild(owner, input)
  const rows = await db.productBuildArtifacts.where('buildId').equals(input.buildId).filter(row => belongsToBuild(current, row)).toArray()
  const offset = input.offset ?? 0
  const page = rows.sort((left, right) => left.artifactKey.localeCompare(right.artifactKey) || left.version - right.version).slice(offset, offset + 32)
  for (const row of page) if (!await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) throw mcpUnavailable()
  return { productionId: input.productionId, buildId: input.buildId, buildRevision: current.build.stateRevision, planHash: current.build.planHash,
    candidates: page.map(reference), nextOffset: offset + page.length < rows.length ? offset + page.length : null }
}

export async function previewMcpAvgMediaCandidate(owner: Owner, input: Read) {
  const current = await readMcpAvgMediaBuild(owner, input)
  if (current.build.stateRevision !== input.expectedBuildRevision || current.build.planHash !== input.planHash) throw changed()
  if (!current.outputs.has(input.artifactKey)) throw mcpUnavailable()
  const row = await db.productBuildArtifacts.where('[buildId+artifactKey+version]').equals([input.buildId, input.artifactKey, input.version]).first()
  if (!row || !belongsToBuild(current, row) || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) throw mcpUnavailable()
  if (row.contentHash !== input.contentHash) throw changed()
  return { current, row, review: { ...current.review, assemblyBuild: { buildNumber: current.build.buildNumber, hash: current.build.planHash },
    artifact: { artifactKey: row.artifactKey, buildId: input.buildId, version: row.version, hash: row.contentHash, declaration: '' } } }
}

async function readMatchingOriginal(owner: Owner, current: Build, domain: 'sound' | 'voice', requirementKey: string) {
  const rawKey = `avg.${domain}.raw.${requirementKey}`
  const rows = await db.productBuildArtifacts.where('[buildId+artifactKey]').equals([current.build.id!, rawKey])
    .filter(row => belongsToBuild(current, row)).limit(2).toArray()
  const [raw] = rows
  if (rows.length !== 1 || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', raw, { owner: 'work' })) throw mcpUnavailable()
  return reference(raw)
}

async function readNativeCandidate(owner: Owner, input: Read, current: Build) {
  const [, domain, variant, requirementKey] = mediaKey.exec(input.artifactKey)!
  const base = { scope: owner.scope, productionId: input.productionId, requirementKey, version: input.version, contentHash: input.contentHash }
  if (domain === 'media') {
    const historical = { buildId: input.buildId, expectedBuildRevision: input.expectedBuildRevision,
      expectedBriefHash: current.build.briefHash, expectedPlanHash: input.planHash, controlEpoch: current.plan.controlEpoch }
    if (current.visualVersion === 5) {
      const read = variant === 'processed' ? readAvgProcessedImageCandidateBytesV5 : readAvgRawImageCandidateBytesV5
      return read({ ...base, ...(!current.current && { historical }) })
    }
    if (variant === 'processed') return readAvgProcessedImageCandidateBytesV1(base)
    if (current.visualVersion === 4 && current.historical) return readAvgHistoricalImageCandidateBytesV4({ ...base, ...historical })
    if (retainedImageStates.includes(current.build.status)) return readAvgRetainedImageCandidateBytesV1(base)
    return readAvgRawImageCandidateBytesV2(base)
  }
  if (domain === 'voice') {
    const raw = variant === 'raw' ? input : await readMatchingOriginal(owner, current, 'voice', requirementKey)
    const voice = variant === 'raw' ? await readAvgRawVoiceCandidateV3(base)
      : await readAvgVoiceCandidateV3({ ...base, version: raw.version, contentHash: raw.contentHash,
        processed: { version: input.version, contentHash: input.contentHash } })
    return { ...voice, audioReview: { requirementKey, requestIdentityHash: voice.payload.request.identityHash } }
  }
  const raw = variant === 'raw' ? reference(input) : await readMatchingOriginal(owner, current, 'sound', requirementKey)
  const sound = variant === 'raw' ? await readAvgRawSoundCandidateV1({ ...base, raw })
    : await readAvgSoundCandidateV1({ ...base, raw, processed: reference(input) })
  return { ...sound, audioReview: { requirementKey, requestIdentityHash: sound.payload.requirement.identityHash } }
}

export async function discloseMcpAvgMediaCandidate(owner: Owner, auth: McpAuthorization, input: Read) {
  const { current, row } = await previewMcpAvgMediaCandidate(owner, input)
  const native = await readNativeCandidate(owner, input, current)
  const { asset, data } = native
  const after = await previewMcpAvgMediaCandidate(await readAuthorizedWorkspace(auth), input)
  if (canonicalProductProductionJsonV2(after.row) !== canonicalProductProductionJsonV2(row) ||
      canonicalProductProductionJsonV2(after.current.build) !== canonicalProductProductionJsonV2(current.build) ||
      canonicalProductProductionJsonV2(after.current.production) !== canonicalProductProductionJsonV2(current.production)) throw changed()
  const audioReview = 'audioReview' in native ? native.audioReview : undefined
  return { asset, candidate: reference(row), audioReview, blob: new Blob([data], { type: asset.mimeType }), filename: productMediaFilename(asset.assetKey, asset.mimeType) }
}
