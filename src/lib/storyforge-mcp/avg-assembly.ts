import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { prepareAvgAssemblyBriefV1 } from '../avg/assembly-service'
import { parseAvgAuthorWorkspaceV1 } from '../avg/author-workspace-contract'
import { db } from '../db/schema'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { parseProductProductionSourcePlanV1 } from '../product-production/source-contracts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpAvgDraft } from './avg-authoring'
import { assertWorkspaceCommitAuthority, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Prepare = McpToolArguments['storyforge_avg_authoring_assembly_prepare']

export async function previewMcpAvgAssemblyPreparation(owner: Owner, input: Prepare) {
  const current = await readMcpAvgDraft(owner, input)
  if (!current.draft.editorJson || !current.summary.editorHash || !current.summary.worldReleaseHash) {
    throw new McpActionError('conflict', 'Save the native AVG workbench configuration and select a frozen source world before preparing production.')
  }
  let workspace
  try { workspace = parseAvgAuthorWorkspaceV1(current.draft.editorJson) }
  catch { throw new McpActionError('conflict', 'The saved configuration is not a native AVG workbench draft.') }
  return { ...current, review: { ...current.review, assembly: { scenes: workspace.systemPlan.scenes.map(scene => scene.title),
    sourceHash: current.summary.worldReleaseHash, editorHash: current.summary.editorHash, productionId: current.draft.productionId } } }
}

export async function recoverMcpAvgAssemblyPreparation(owner: Owner, operationId: string) {
  const commands = await db.productProductionCommands.where('workId').equals(owner.scope.workId)
    .filter(row => row.commandId === operationId && row.type === 'save-brief-revision' && row.status === 'succeeded').limit(2).toArray()
  const [command] = commands
  if (commands.length !== 1 || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const { productionId } = command
  const { briefRevision, briefHash } = JSON.parse(command.resultJson)
  const [brief, production] = await Promise.all([
    db.productProductionBriefs.where('[productionId+revision]').equals([productionId, briefRevision]).first(), db.productProductions.get(productionId),
  ])
  if (!brief || !brief.sourcePlanHash || brief.briefHash !== briefHash || production?.productType !== 'avg' ||
    !await assertRecordInScope(owner.scope, 'productProductionBriefs', brief, { owner: 'work' }) ||
    !await assertRecordInScope(owner.scope, 'productProductions', production, { owner: 'work' })) return undefined
  const content = parseProductProductionBriefV3(brief.briefJson)
  if ((!content.avgAssembly && !content.avgVisualPlanning && !content.avgSoundPlanning) || await hashProductProductionValueV2(content) !== briefHash) return undefined
  const plan = await parseProductProductionSourcePlanV1(brief).catch(() => undefined)
  if (!plan || plan.productType !== 'avg' || plan.worldReference.releaseHash !== brief.sourceWorldContentHash) return undefined
  return { productionId, briefRevision, briefHash, sourcePlanHash: brief.sourcePlanHash,
    sourceWorldHash: brief.sourceWorldContentHash, nativeCommandId: command.commandId }
}

export async function prepareMcpAvgAssembly(owner: Owner, auth: McpAuthorization, input: Prepare, operationId: string) {
  const { draft } = await previewMcpAvgAssemblyPreparation(owner, input)
  const native = await prepareAvgAssemblyBriefV1({ scope: owner.scope, expectedDraftRevision: draft.revision }, {
    operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth),
  })
  const result = await recoverMcpAvgAssemblyPreparation(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.productionId !== native.production.id || result.briefHash !== native.brief?.briefHash) {
    throw new Error('The original AVG workbench Brief and SourcePlan could not be verified.')
  }
  return result
}
