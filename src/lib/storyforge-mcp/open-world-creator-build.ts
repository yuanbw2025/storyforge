import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { db } from '../db/schema'
import { readTextOpenWorldCreatorDerivedBuildAuthorityV1 } from '../open-world/creator-derived-authority'
import { verifyTextOpenWorldCreatorProductionPreflightConfirmationV1 } from '../open-world/creator-production-preflight'
import { readTextOpenWorldResponsibilityWorkspaceV1 } from '../open-world/responsibility-workspace'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { runAuthorizedProductProductionV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveWorkKind } from '../workspace/work-kind'
import { assertRecordInScope } from '../workspace/scope'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { hashMcpFile } from './attachments'
import { readMcpProductionProgress, requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type Evidence = McpToolArguments['storyforge_open_world_creator_build_evidence']
type Run = McpToolArguments['storyforge_open_world_creator_run']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_976dc5dd7e6a1c7967885b18', 'Select the current authorized native Creator Build and its exact version.'))

export async function requireOwnedCreatorBuild(owner: Owner, ids: Pick<Run, 'productionId' | 'buildId'>) {
  if (owner.project.workspacePurpose !== 'world-engine' || !evaluateCurrentProductEntryV1('upper.text-open-world').enterable) throw mcpUnavailable()
  const build = await db.productBuilds.get(ids.buildId)
  if (!build || build.productionId !== ids.productionId || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return build
}

export async function readOwnedCreatorBuild(owner: Owner, ids: Pick<Run, 'productionId' | 'buildId'>) {
  await requireOwnedCreatorBuild(owner, ids)
  return readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope: owner.scope, buildId: ids.buildId })
}

// Legacy novel Builds remain readable. Keep new work on the WorldRelease path.
export async function readCreatorEvidenceAuthority(owner: Owner, ids: Pick<Run, 'productionId' | 'buildId'>) {
  if (owner.project.workspacePurpose === 'world-engine') return readOwnedCreatorBuild(owner, ids)
  if (owner.project.workspacePurpose !== 'independent-work' || effectiveWorkKind(owner.work) !== 'novel' ||
    !evaluateCurrentProductEntryV1('upper.text-open-world').enterable) throw mcpUnavailable()
  const production = await requireMcpProduction(owner, ids.productionId)
  if (production.productType !== 'text-open-world' || production.creatorSourceKind !== 'novel') throw mcpUnavailable()
  const native = await readTextOpenWorldCreatorDerivedBuildAuthorityV1({ scope: owner.scope, buildId: ids.buildId })
    .catch(() => { throw mcpUnavailable() })
  if (native.production.id !== ids.productionId || native.build.productionId !== ids.productionId ||
    native.contracts.sourcePlan.sourceKind !== 'novel') throw mcpUnavailable()
  return native
}

export async function requireReadableCreatorBuild(owner: Owner, ids: Pick<Run, 'productionId' | 'buildId'>) {
  return owner.project.workspacePurpose === 'world-engine' ? requireOwnedCreatorBuild(owner, ids)
    : (await readCreatorEvidenceAuthority(owner, ids)).build
}

// Import changes the workspace identity. Only suggest the native revalidation
// command when this exact Build's progress reports outstanding imported proofs.
export async function creatorReviewConflict(
  owner: Owner, ids: Pick<Run, 'productionId' | 'buildId'>, fallback: McpActionError,
): Promise<never> {
  if (owner.project.workspacePurpose === 'world-engine') {
    const progress = await readMcpProductionProgress(owner, { productionId: ids.productionId, buildId: ids.buildId, offset: 0 })
      .catch(() => null)
    if (progress?.importedProofRecoveryRequired) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_87aafe192d35fee0aafb6a37', 'This imported Build needs local proof verification. Check storyforge_product_production_progress '
        + 'and read stateRevision from storyforge_product_production_get. With author approval, use storyforge_product_production_control '
        + 'with action revalidate-import and expectedStateRevision. Check progress again before continuing. Do not restart production.'))
    }
  }
  throw fallback
}

export async function readMcpOpenWorldCreatorBuildEvidence(owner: Owner, input: Evidence) {
  const native = await readCreatorEvidenceAuthority(owner, input)
  const source = input.kind === 'source-plan'
  const actualHash = source ? native.contracts.sourcePlan.planHash : native.build.planHash
  if (actualHash !== input.evidenceHash) throw changed()
  return { title: native.production.title, buildNumber: native.build.buildNumber, content: source ? native.briefRow.sourcePlanJson : native.build.planJson,
    evidenceHash: actualHash, kind: input.kind }
}

export async function readMcpCreatorTracks(owner: Owner,
  input: McpToolArguments['storyforge_open_world_creator_tracks'] & { reportHash?: string }, signal: AbortSignal) {
  const { productionId, buildId } = input
  const build = await requireReadableCreatorBuild(owner, input)
  const production = await requireMcpProduction(owner, productionId)
  if (production.productType !== 'text-open-world') throw mcpUnavailable()
  if (production.currentBuildNumber !== build.buildNumber) throw changed()
  const report = await readTextOpenWorldResponsibilityWorkspaceV1({ scope: owner.scope, productionId, buildId })
    .catch(() => { throw changed() })
  if (report.build.id !== buildId || report.build.planHash !== build.planHash || report.build.controlEpoch !== build.controlEpoch) throw changed()
  const blob = new Blob([JSON.stringify(report)], { type: 'application/json' })
  const reportHash = await hashMcpFile(blob, signal)
  if (input.reportHash !== undefined && input.reportHash !== reportHash) throw changed()
  const tracks = report.tracks.map(track => ({
    responsibilityTrack: track.responsibilityTrack, label: track.label, state: track.state, readyForAssembly: track.readyForAssembly,
    completedTasks: track.completedTasks, totalTasks: track.totalTasks, completedArtifacts: track.completedArtifacts,
    requiredArtifacts: track.requiredArtifacts, usage: track.usage, blockerCount: track.blockers.length,
    failureCount: track.failures.length, staleCount: track.staleReasons.length,
  }))
  return { blob, title: production.title, summary: {
    productionId, buildId, buildNumber: report.build.buildNumber, controlEpoch: report.build.controlEpoch, planHash: report.build.planHash,
    snapshotHash: report.snapshotHash, reportHash, readyForAssembly: report.readyForAssembly, tracks,
  } }
}

async function verifyFrozenModel(native: Awaited<ReturnType<typeof readOwnedCreatorBuild>>, projectId: number) {
  const { start, creatorBrief } = native.contracts
  const { config: aiConfig, rememberApiKey } = useAIConfigStore.getState()
  await verifyTextOpenWorldCreatorProductionPreflightConfirmationV1({ brief: creatorBrief, preflight: start.preflight,
    confirmation: start.confirmation, projectId, aiConfig, rememberApiKey }).catch(() => { throw changed() })
}

export async function checkMcpOpenWorldCreatorRun(owner: Owner, input: Run) {
  const native = await readOwnedCreatorBuild(owner, input)
  const { production, build, contracts, authorizationHash, media } = native
  if (production.status !== 'producing' || production.stateRevision !== input.expectedStateRevision || production.currentBuildNumber !== build.buildNumber
    || build.planHash !== input.planHash || build.briefHash !== input.briefHash || native.briefRow.status !== 'authorized') throw changed()
  await verifyFrozenModel(native, owner.scope.projectId)
  return { native, review: { title: production.title, buildNumber: build.buildNumber, planHash: build.planHash,
    sourcePlanHash: contracts.sourcePlan.planHash, authorizationHash, execution: input.execution,
    model: contracts.start.preflight.providerBinding.model, provider: contracts.start.preflight.providerBinding.provider,
    budget: contracts.executionBrief.productionBudget, mediaAuthorized: media != null } }
}

export async function runMcpOpenWorldCreatorBuild(owner: Owner, auth: McpAuthorization, input: Run) {
  const { native } = await checkMcpOpenWorldCreatorRun(owner, input)
  const assertMayRunTask = async () => {
    const current = await readAuthorizedWorkspace(auth)
    const [production, build] = await Promise.all([db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId)])
    if (!production || !build || production.currentBuildNumber !== build.buildNumber || build.controlEpoch !== native.build.controlEpoch
      || build.planHash !== native.build.planHash || production.status !== 'producing' || !await assertRecordInScope(current.scope, 'productBuilds', build, { owner: 'work' })) throw changed()
    await verifyFrozenModel(native, current.scope.projectId)
  }
  await runAuthorizedProductProductionV1({ scope: owner.scope, productionId: input.productionId, signal: auth.signal,
    execution: input.execution, assertMayRunTask })
  return readMcpProductionProgress(await readAuthorizedWorkspace(auth), input)
}
