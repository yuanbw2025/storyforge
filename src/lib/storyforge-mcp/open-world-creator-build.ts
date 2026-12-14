import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { db } from '../db/schema'
import { readTextOpenWorldCreatorDerivedBuildAuthorityV1 } from '../open-world/creator-derived-authority'
import { verifyTextOpenWorldCreatorProductionPreflightConfirmationV1 } from '../open-world/creator-production-preflight'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { runAuthorizedProductProductionV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpProductionProgress } from './production'

type Owner = WorkspaceOwnershipResolution
type Evidence = McpToolArguments['storyforge_open_world_creator_build_evidence']
type Run = McpToolArguments['storyforge_open_world_creator_run']

const changed = () => new McpActionError('conflict', 'Select the current authorized native Creator Build and its exact version.')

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

export async function readMcpOpenWorldCreatorBuildEvidence(owner: Owner, input: Evidence) {
  const native = await readOwnedCreatorBuild(owner, input)
  const source = input.kind === 'source-plan'
  const actualHash = source ? native.contracts.sourcePlan.planHash : native.build.planHash
  if (actualHash !== input.evidenceHash) throw changed()
  return { title: native.production.title, buildNumber: native.build.buildNumber, content: source ? native.briefRow.sourcePlanJson : native.build.planJson,
    evidenceHash: actualHash, kind: input.kind }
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
