import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { parseAvgProfessionalArtifactV1 } from '../avg/artifact-contract'
import { parseAvgSoundPlanV1 } from '../avg/sound-plan-contract'
import { AVG_SOUND_PLAN_KEY_V1 } from '../avg/sound-production-plan'
import { readAvgSoundProposalV1, stageAvgSoundPlanV1 } from '../avg/sound-workbench-service'
import { readAvgVisualProposalEvidenceV4, readAvgVisualProposalEvidenceV5 } from '../avg/visual-planning-evidence'
import { stageAvgVisualPlanningAuthorInputV4, stageAvgVisualPlanningAuthorInputV5 } from '../avg/visual-planning-workspace'
import { db } from '../db/schema'
import { verifyAcceptedProductBuildArtifactV1 } from '../product-production/artifact-store'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import type { ProductBuildArtifactRecordV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpAvgAuthorPlan, readMcpAvgCandidateStageReceipt } from './avg-assembly-input'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_avg_authoring_design_proposal_read']
type Stage = McpToolArguments['storyforge_avg_authoring_design_proposal_stage']
const changed = () => new McpActionError('conflict', 'Read the current AVG design proposal and Build revision before review.')
const same = (left: unknown, right: unknown) => canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)

export async function previewMcpAvgDesignProposal(owner: Owner, input: Read | Stage) {
  const plan = await readMcpAvgAuthorPlan(owner, input)
  const target = plan.targetByProposal.get(input.artifactKey)
  const row = plan.proposals.find(row => row.artifactKey === input.artifactKey && row.version === input.version)
  if (!target || !row) throw mcpUnavailable()
  if (row.contentHash !== input.contentHash) throw changed()
  const artifact = { artifactKey: row.artifactKey, buildId: input.buildId, version: row.version, hash: row.contentHash, declaration: '' }
  return { ...plan, target, row, review: { ...plan.current.review, artifact } }
}

export async function readMcpAvgDesignProposal(owner: Owner, input: Read) {
  const { target, row, brief } = await previewMcpAvgDesignProposal(owner, input)
  const proposal = { artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash }
  const verified = await verifyAcceptedProductBuildArtifactV1({ scope: owner.scope, buildId: input.buildId, ...proposal })
  if (!same(row, verified)) throw changed()
  const sound = target === AVG_SOUND_PLAN_KEY_V1
  const evidence = sound ? (await readAvgSoundProposalV1({ scope: owner.scope, productionId: input.productionId, proposal })).evidence
    : await (brief.avgVisualPlanning?.version === 5 ? readAvgVisualProposalEvidenceV5 : readAvgVisualProposalEvidenceV4)(owner.scope, verified)
  const after = await previewMcpAvgDesignProposal(owner, input)
  if (!same(after.row, verified)) throw changed()
  const file = input.file ?? 'proposal'
  const original = file === 'raw-response' ? { text: evidence.rawText, contentType: 'text/plain', extension: 'txt' }
    : { text: verified.payloadJson, contentType: 'application/json', extension: 'json' }
  return { proposal, targetArtifactKey: target, file, blob: new Blob([original.text], { type: original.contentType }),
    filename: `${proposal.artifactKey}-${file}.${original.extension}`, ...(file === 'proposal' && { expectedSha256: verified.contentHash }) }
}

export async function previewMcpAvgDesignStage(owner: Owner, input: Stage) {
  const selection = await previewMcpAvgDesignProposal(owner, input)
  const { build, target, row } = selection
  if (build.stateRevision !== input.expectedBuildRevision || build.status !== 'building' ||
      selection.visible.some(row => row.artifactKey === target && row.status === 'accepted')) throw changed()
  const original = JSON.parse(row.payloadJson) as { payload: unknown }
  let payload
  try {
    payload = target === AVG_SOUND_PLAN_KEY_V1 ? parseAvgSoundPlanV1(input.payload ?? original.payload) : parseAvgProfessionalArtifactV1(input.payload ?? original.payload)
    if (target !== AVG_SOUND_PLAN_KEY_V1 && payload.schema !== (target === 'avg.media.visual-bible' ? 'storyforge.avg.visual-bible' : 'storyforge.avg.media-brief')) throw changed()
  } catch {
    throw new McpActionError('invalid_input', 'The submitted design did not match the original AVG proposal’s native authoring contract.')
  }
  const json = JSON.stringify({ originalProposal: { artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash }, payload }, null, 2)
  const artifact = { artifactKey: target, buildId: input.buildId, hash: await hashProductProductionValueV2(payload), declaration: input.declaration, json }
  return { ...selection, payload, review: { ...selection.current.review, artifact } }
}

export async function stageMcpAvgDesignProposal(owner: Owner, auth: McpAuthorization, input: Stage, operationId: string, approvedHash: string) {
  const { row, target, brief, build, payload, review } = await previewMcpAvgDesignStage(owner, input)
  if (review.artifact.hash !== approvedHash) throw changed()
  const proposal = { artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash }
  const common = { scope: owner.scope, productionId: input.productionId, payload, proposal, declaration: input.declaration }
  const commit = { operationId, tables: [], assertCurrent: async (transaction: import('dexie').Transaction) => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    const active = await transaction.table(db.productBuilds.name).get(input.buildId)
    const source = await transaction.table<ProductBuildArtifactRecordV1, number>(db.productBuildArtifacts.name).get(row.id!)
    if (!active || !source || !same(active, build) || !same(source, row)) throw changed()
  } }
  const saved = target === AVG_SOUND_PLAN_KEY_V1 ? await stageAvgSoundPlanV1(common, commit)
    : await (brief.avgVisualPlanning?.version === 5 ? stageAvgVisualPlanningAuthorInputV5 : stageAvgVisualPlanningAuthorInputV4)({
      ...common, expectedBuildId: input.buildId, expectedBuildRevision: input.expectedBuildRevision, artifactKey: target,
    }, commit)
  const authorized = await readAuthorizedWorkspace(auth)
  const actual = saved.id == null ? undefined : await db.productBuildArtifacts.get(saved.id)
  if (!actual || actual.buildId !== input.buildId || actual.artifactKey !== target || actual.status !== 'pending' ||
    !same(saved, actual) || !await assertRecordInScope(authorized.scope, 'productBuildArtifacts', actual, { owner: 'work' })) throw changed()
  return { state: actual.authorStageOperationId === operationId ? 'candidate_ready' as const : 'completed' as const,
    result: await readMcpAvgCandidateStageReceipt(actual) }
}
