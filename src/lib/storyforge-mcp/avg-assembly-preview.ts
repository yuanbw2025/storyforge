import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { runAvgAssemblyV1 } from '../avg/assembly-service'
import { db } from '../db/schema'
import { verifyStoredProductBuildPreview } from '../product-production/preview-manifest'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { readProductProductionDetailsV1, startProductProductionPreviewV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { listMcpAvgAssemblyInputs, requireOwnedAvgBuild } from './avg-assembly-input'
import { readMcpAvgDraft } from './avg-authoring'
import { readBoundAvgPlayer } from './avg-player'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Compile = McpToolArguments['storyforge_avg_authoring_assembly_compile']
type Preview = McpToolArguments['storyforge_avg_authoring_assembly_preview_read']
type BuildKey = Pick<Preview, 'productionId' | 'buildId'>

async function currentBuild(owner: Owner, input: BuildKey) {
  const authoring = await readMcpAvgDraft(owner)
  if (authoring.draft.productionId !== input.productionId) throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['avg']).catch(() => { throw mcpUnavailable() })
  if (details.build?.id !== input.buildId || !details.executionBrief) throw mcpUnavailable()
  return { authoring, build: details.build, brief: details.executionBrief }
}

export async function previewMcpAvgAssemblyCompile(owner: Owner, input: Compile) {
  const { authoring, build, brief } = await currentBuild(owner, input)
  if (build.stateRevision !== input.expectedBuildRevision || build.planHash !== input.planHash || !['authorized', 'building', 'integrating'].includes(build.status)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_498f35a905a86d3b1141624e', 'Read the native AVG workbench’s current Build and plan before compiling.'))
  }
  if (brief.avgAssembly?.version !== 1 || brief.avgVisualPlanning || brief.avgSoundPlanning ||
    brief.productionBudget.maximumModelCalls !== 0 || brief.productionBudget.maximumMediaCalls !== 0) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a72ce9a318c3178e9a789a8a', 'This compile action requires a local assembly Brief and zero provider requests in the frozen plan.'))
  }
  const { inputs } = await listMcpAvgAssemblyInputs(owner, input)
  if (!inputs.length || inputs.some(row => !row.accepted)) throw new McpActionError('conflict', new ProjectCopyText('/source_dff034f102f6f2e321afd408', 'Confirm each required native author input before assembly.'))
  return { review: { ...authoring.review, assemblyBuild: { buildNumber: build.buildNumber, hash: build.planHash, acceptedInputs: inputs.length } } }
}

export async function recoverMcpAvgAssemblyCompile(owner: Owner, input: BuildKey & { planHash: string }) {
  const build = await requireOwnedAvgBuild(owner, input.productionId, input.buildId)
  if (!build.previewHash || build.planHash !== input.planHash || !build.rootTerminalReceiptHash) return undefined
  const preview = await verifyStoredProductBuildPreview(build)
  if (!preview || preview.runtimePackage.productType !== 'avg') return undefined
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber, planHash: build.planHash,
    previewHash: preview.previewHash, packageHash: preview.packageHash, manifestHash: preview.buildManifestHash, terminalReceiptHash: build.rootTerminalReceiptHash }
}

export async function compileMcpAvgAssembly(owner: Owner, auth: McpAuthorization, input: Compile) {
  await previewMcpAvgAssemblyCompile(owner, input)
  const result = await runAvgAssemblyV1({ scope: owner.scope, productionId: input.productionId, signal: auth.signal }, {
    ...input, assertMayExecute: () => assertWorkspaceCommitAuthority(auth),
  })
  const actual = await recoverMcpAvgAssemblyCompile(await readAuthorizedWorkspace(auth), input)
  if (actual) return { state: 'committed' as const, result: actual }
  return { state: 'needs_verification' as const, result: { buildId: input.buildId, currentBuildStatus: result.buildStatus, planHash: input.planHash } }
}

export async function readMcpAvgAssemblyPreview(owner: Owner, input: Pick<Preview, 'productionId' | 'buildId' | 'previewHash'>) {
  const { authoring, build } = await currentBuild(owner, input)
  if (build.previewHash !== input.previewHash || !build.rootTerminalReceiptHash) throw mcpUnavailable()
  const source = { kind: 'build' as const, productBuildId: input.buildId, expectedPreviewHash: input.previewHash }
  const verified = await verifyProductRuntimeSource({ scope: owner.scope, source }).catch(() => { throw mcpUnavailable() })
  return { build, verified, review: { ...authoring.review, assemblyBuild: { buildNumber: build.buildNumber, hash: build.previewHash } } }
}

const previewSeed = (operationId: string) => `mcp.avg.preview.${operationId}`

export async function recoverMcpAvgAssemblyPreviewPlay(owner: Owner, input: BuildKey, operationId: string) {
  const build = await requireOwnedAvgBuild(owner, input.productionId, input.buildId)
  const original = await db.productProductionCommands.where('[productionId+commandId]').equals([input.productionId, operationId]).first()
  if (!original || original.type !== 'request-preview' || original.status !== 'succeeded' ||
    !await assertRecordInScope(owner.scope, 'productProductionCommands', original, { owner: 'work' }) ||
    JSON.parse(original.resultJson).previewHash !== build.previewHash) return undefined
  const sessions = await db.productRuntimeSessions.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.kind === 'avg' && row.productBuildId === input.buildId && row.seed === previewSeed(operationId)).limit(2).toArray()
  const [session] = sessions
  if (sessions.length !== 1 || session.id == null) return undefined
  const { view } = await readBoundAvgPlayer(owner, session.id, 0)
  return { sessionId: session.id, title: view.title, buildId: input.buildId, previewHash: build.previewHash, runtimeSourceHash: view.runtimeSourceHash }
}

export async function playMcpAvgAssemblyPreview(owner: Owner, auth: McpAuthorization, input: Preview, operationId: string) {
  const current = await readMcpAvgAssemblyPreview(owner, input)
  const native = await startProductProductionPreviewV1({ scope: owner.scope, productionId: input.productionId,
    expectedBuildId: input.buildId, expectedPreviewHash: input.previewHash }, {
    commandId: operationId, seed: previewSeed(operationId), assertMayCommit: () => assertWorkspaceCommitAuthority(auth),
  })
  const actual = await recoverMcpAvgAssemblyPreviewPlay(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.sessionId !== native.sessionId || actual.runtimeSourceHash !== current.verified.runtimeSourceHash) {
    throw new ProjectCopyError('/source_cbd705691515c05708298bcd', 'The original AVG preview player save could not be verified.')
  }
  return actual
}
