import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { avgMediaProductionEnabledV2 } from '../avg/assembly-contract'
import { readAvgHistoricalImageCandidatesV5 } from '../avg/media-candidate-preview-v5'
import { listAvgGeneratedReferenceImagesV1, prepareAvgGeneratedReferenceImageV1, prepareAvgGeneratedReferenceImageV2,
  readAvgGeneratedReferenceImageV1, readAvgGeneratedReferenceImageV2 } from '../avg/media-generated-reference'
import { commitAvgVisualBriefV1 } from '../avg/visual-brief-update'
import { readAvgHistoricalImageCandidatesV4 } from '../avg/visual-image-history'
import { parseAvgVisualRawReuseSourcesV4, parseAvgVisualRawReuseSourcesV5 } from '../avg/visual-image-reuse-contract'
import { previewAvgVisualRawReuseV4, previewAvgVisualRawReuseV5 } from '../avg/visual-image-reuse-workspace'
import { previewAvgVisualImageRouteV1 } from '../avg/visual-image-route-workspace'
import { avgVisualPlanningExecutionReadyV4 } from '../avg/visual-planning-brief'
import { previewAvgVisualProposalReuseV4, readAvgVisualReuseOptionsV4 } from '../avg/visual-planning-reuse-workspace'
import { previewAvgVisualProposalReuseV5, readAvgVisualReuseOptionsV5 } from '../avg/visual-planning-reuse-workspace-v5'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { productMediaFilename } from './attachments'
import { readMcpAvgDraft, type AvgAuthoringConsent } from './avg-authoring'
import { readMcpAvgMediaBuild } from './avg-media-candidates'
import { recoverMcpAvgVisualPreparation } from './avg-visual-preparation'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Reference = McpToolArguments['storyforge_avg_authoring_reference_read']
type History = McpToolArguments['storyforge_avg_authoring_visual_history_read']
type Change = McpToolArguments['storyforge_avg_authoring_visual_plan_change']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_72251bfb55506400580391a6', 'Review the original AVG visual source, image binding and current Brief again.'))

export async function listMcpAvgReferences(owner: Owner, beforeId?: number) {
  if (!avgMediaProductionEnabledV2()) throw mcpUnavailable()
  await readMcpAvgDraft(owner)
  return listAvgGeneratedReferenceImagesV1(owner.scope, beforeId)
}

export async function inspectMcpAvgReference(owner: Owner, input: Reference) {
  if (!avgMediaProductionEnabledV2() || input.format === 2 && !avgVisualPlanningExecutionReadyV4()) throw mcpUnavailable()
  const { review } = await readMcpAvgDraft(owner)
  const prepare = input.format === 2 ? prepareAvgGeneratedReferenceImageV2 : prepareAvgGeneratedReferenceImageV1
  const { asset, source } = await prepare({ scope: owner.scope, choiceId: input.choiceId }).catch(() => { throw mcpUnavailable() })
  if (asset.contentHash !== input.contentHash) throw changed()
  const hash = await hashProductProductionValueV2({ asset, source })
  const referenceImage = { scope: owner.scope, asset, source, hash }
  return { ...review, referenceImage }
}

export type ReferenceImageReview = Awaited<ReturnType<typeof inspectMcpAvgReference>>['referenceImage']

export async function discloseMcpAvgReference(owner: Owner, input: Reference, hash: string) {
  const { referenceImage } = await inspectMcpAvgReference(owner, input)
  if (referenceImage.hash !== hash) throw changed()
  const { source } = referenceImage
  const current = source.version === 1 ? await readAvgGeneratedReferenceImageV1({ scope: owner.scope, source })
    : await readAvgGeneratedReferenceImageV2({ scope: owner.scope, source })
  if (await hashProductProductionValueV2({ asset: current.asset, source: current.source }) !== hash) throw changed()
  return { source, asset: current.asset, blob: new Blob([current.data], { type: current.asset.mimeType }),
    filename: productMediaFilename(current.asset.assetKey, current.asset.mimeType) }
}

async function readVisualHistory(owner: Owner, input: History) {
  const { productionId, buildId, buildRevision, planHash } = input
  const { build, plan, historical, review, visualVersion: version } = await readMcpAvgMediaBuild(owner, input)
  if (!version || !historical || !avgVisualPlanningExecutionReadyV4()) throw mcpUnavailable()
  if (build.stateRevision !== buildRevision || build.planHash !== planHash) throw changed()
  const { scope } = owner
  const ref = { productionId, buildId, buildRevision, planHash, buildNumber: build.buildNumber, version, kind: input.kind }
  if (input.kind === 'proposals') {
    const read = version === 5 ? readAvgVisualReuseOptionsV5 : readAvgVisualReuseOptionsV4
    const { options } = await read({ scope, productionId, buildNumber: build.buildNumber, expectedBuildRevision: buildRevision })
    return { review, data: { ...ref, options } }
  }
  const boundary = { buildId, expectedBuildRevision: buildRevision, expectedBriefHash: build.briefHash, expectedPlanHash: planHash }
  const result = version === 5
    ? await readAvgHistoricalImageCandidatesV5({ scope, productionId, historical: { ...boundary, controlEpoch: plan.controlEpoch } })
    : await readAvgHistoricalImageCandidatesV4({ scope, productionId, ...boundary })
  // Native V5 evidence includes full database rows. Only disclose the same
  // portable choices, labels and coordinates used by the author picker.
  const artifact = ({ artifactKey, version, contentHash }: { artifactKey: string; version: number; contentHash: string }) =>
    ({ artifactKey, version, contentHash })
  const images = result.candidates.map(row => {
    const { name, requirementKey } = row.requirement
    if (!row.available) return { name, requirementKey, available: false, issue: row.issue }
    return { name, requirementKey, available: true, raw: artifact(row.raw), reuseSource: row.reuseSource,
      ...('costUsd' in row && { costUsd: row.costUsd }),
      ...('processed' in row && { processed: row.processed && artifact(row.processed.row), processingIssue: row.processingIssue }) }
  })
  return { review, data: { ...ref, images } }
}

export async function inspectMcpAvgVisualHistory(owner: Owner, input: History) {
  const { review, data } = await readVisualHistory(owner, input).catch(error => {
    if (error instanceof McpActionError) throw error
    throw changed()
  })
  const hash = await hashProductProductionValueV2(data)
  const visualSource = { json: JSON.stringify(data), buildNumber: data.buildNumber, version: data.version, hash }
  return { review: { ...review, visualSource }, hash, json: visualSource.json }
}

async function preparePlan(owner: Owner, input: Change) {
  const { draft, review } = await readMcpAvgDraft(owner, input)
  const { productionId, parentBuild, change } = input
  if (draft.productionId !== productionId) throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, productionId, ['avg'])
  const planning = details.executionBrief?.avgVisualPlanning
  if (!planning || details.brief?.briefHash !== input.briefHash) throw changed()
  const { version } = planning
  const base = { scope: owner.scope, productionId, expectedDraftRevision: draft.revision, expectedBriefHash: input.briefHash }
  if (change.kind === 'image-model') {
    const preview = await previewAvgVisualImageRouteV1({ ...base, expectedBuild: parentBuild, adapterId: change.adapterId }, version)
    return { preview, review, version }
  }
  if (!parentBuild) throw changed()
  const source = { ...base, expectedBuildId: parentBuild.id, expectedBuildRevision: parentBuild.revision }
  if (change.kind === 'proposals') {
    const check = version === 5 ? previewAvgVisualProposalReuseV5 : previewAvgVisualProposalReuseV4
    return { preview: await check({ ...source, selections: change.selections }), review, version }
  }
  const keys = planning.scope.templates.map(t => t.parameters.requirementKey)
  const preview = version === 5
    ? await previewAvgVisualRawReuseV5({ ...source, sources: change.sources.length ? parseAvgVisualRawReuseSourcesV5(change.sources, keys) : [] })
    : await previewAvgVisualRawReuseV4({ ...source, sources: change.sources.length ? parseAvgVisualRawReuseSourcesV4(change.sources, keys) : [] })
  return { preview, review, version }
}

export async function inspectMcpAvgVisualChange(owner: Owner, input: Change) {
  const { preview, review, version } = await preparePlan(owner, input).catch(error => {
    if (error instanceof McpActionError) throw error
    throw changed()
  })
  const { parsed, details } = preview
  const hash = await hashProductProductionValueV2(parsed)
  const planning = parsed.avgVisualPlanning!
  const json = JSON.stringify({ change: input.change, originalBriefHash: input.briefHash, imageBinding: planning.imageBinding,
    proposals: planning.proposalReuse ?? [], images: planning.rawReuse ?? [], budget: parsed.productionBudget }, null, 2)
  const consent: AvgAuthoringConsent = { ...review, visualSource: { hash, version, json, buildNumber: details.build?.buildNumber ?? 0 } }
  return { preview, review: consent, hash }
}

export async function saveMcpAvgVisualChange(owner: Owner, auth: McpAuthorization, input: Change, operationId: string, approvedHash: string) {
  const { preview, hash } = await inspectMcpAvgVisualChange(owner, input)
  if (approvedHash !== hash) throw changed()
  const result = await commitAvgVisualBriefV1({ scope: owner.scope, productionId: input.productionId }, preview,
    { operationId, expectedResultHash: hash, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const authorized = await readAuthorizedWorkspace(auth)
  if (preview.unchanged && result.brief?.briefHash === hash) return { state: 'completed' as const, result: {
    productionId: input.productionId, briefHash: hash, briefRevision: result.brief.revision, sourcePlanHash: result.brief.sourcePlanHash, unchanged: true } }
  const receipt = await recoverMcpAvgVisualPreparation(authorized, operationId)
  if (!receipt || receipt.productionId !== input.productionId || receipt.briefHash !== hash) throw new ProjectCopyError('/source_23da979ee5f148da682da5bd', 'The revised AVG visual Brief could not be verified.')
  return { state: 'committed' as const, result: receipt }
}
