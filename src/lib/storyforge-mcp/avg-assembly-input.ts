import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { confirmAvgWorkspaceInputV1, previewAvgWorkspaceInputV1, readAvgAssemblyWorkspaceV1, stageAvgWorkspaceInputV1 } from '../avg/assembly-service'
import { verifyAvgAuthorCandidateRecordV1 } from '../avg/author-artifacts'
import { AVG_SOUND_PLAN_KEY_V1 } from '../avg/sound-production-plan'
import { db } from '../db/schema'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import type { ProductBuildArtifactRecordV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpAvgDraft } from './avg-authoring'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type InputList = McpToolArguments['storyforge_avg_authoring_assembly_inputs']
type Stage = McpToolArguments['storyforge_avg_authoring_assembly_input_stage']
type Read = McpToolArguments['storyforge_avg_authoring_assembly_candidate_read']
type Adopt = McpToolArguments['storyforge_avg_authoring_assembly_candidate_adopt']

const isInput = (key: string) => key === 'avg.system.plan' || key === 'avg.author.stage' || key.startsWith('avg.content.scene-script.')
const isDesignInput = (key: string) => key === AVG_SOUND_PLAN_KEY_V1 || key === 'avg.media.visual-bible' || /^avg\.media\.(character|environment|prop)-brief\./.test(key)
const isAuthorArtifact = (key: string) => isInput(key) || isDesignInput(key) || /^avg\.(review\.(visual|audio)|(media|voice|sound)\.choice)\./.test(key)
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_43157e3ad116f733cd9a21c8', 'The native AVG Build, saved input, or selected candidate changed.'))

export async function readMcpAvgAuthorPlan(owner: Owner, input: InputList) {
  const current = await readMcpAvgDraft(owner)
  if (current.draft.productionId !== input.productionId) throw mcpUnavailable()
  const workbench = await readAvgAssemblyWorkspaceV1(owner.scope, input.productionId)
  const build = workbench.details?.build
  const brief = workbench.details?.executionBrief
  if (!build || build.id !== input.buildId || !build.planHash || !brief || (!brief.avgAssembly && !brief.avgVisualPlanning && !brief.avgSoundPlanning)) throw mcpUnavailable()
  const plan = parseProductProductionPlanV3(build.planJson, brief, build.briefHash)
  const authorTasks = plan.tasks.filter(task => task.executionMode === 'human-import')
  const keys = [...new Set(authorTasks.flatMap(task => task.outputArtifactKeys.filter(isAuthorArtifact)))]
  const targetByProposal = new Map(authorTasks.flatMap(task => {
    const target = task.outputArtifactKeys.find(isDesignInput)
    return target ? task.inputArtifactKeys.filter(key => key.startsWith('avg.proposal.')).map(key => [key, target] as const) : []
  }))
  const proposals = workbench.artifacts.filter(row => row.status === 'accepted' && targetByProposal.has(row.artifactKey))
  return { current, build, brief, keys, targetByProposal, proposals, visible: workbench.artifacts.filter(row => keys.includes(row.artifactKey)) }
}

async function candidateIdentity(row: ProductBuildArtifactRecordV1) {
  const proof = await verifyAvgAuthorCandidateRecordV1(row)
  return { artifactKey: row.artifactKey, version: row.version, contentHash: row.contentHash, candidateHash: proof.witness.candidateHash,
    status: row.status, receiptHash: proof.receiptHash }
}

export async function readMcpAvgCandidateStageReceipt(row: ProductBuildArtifactRecordV1) {
  const { artifactKey, version, contentHash, candidateHash } = await candidateIdentity(row)
  return { buildId: row.buildId, artifactKey, version, contentHash, candidateHash }
}

export async function listMcpAvgAssemblyInputs(owner: Owner, input: InputList) {
  const { build, keys, visible, proposals, targetByProposal } = await readMcpAvgAuthorPlan(owner, input)
  const artifacts = await Promise.all(visible.map(candidateIdentity))
  return { productionId: input.productionId, buildId: input.buildId, buildRevision: build.stateRevision, controlEpoch: build.controlEpoch,
    planHash: build.planHash, inputs: keys.map(artifactKey => ({ artifactKey,
      pending: artifacts.find(row => row.artifactKey === artifactKey && row.status === 'pending') ?? null,
      accepted: artifacts.find(row => row.artifactKey === artifactKey && row.status === 'accepted') ?? null })),
    proposals: proposals.map(row => ({ artifactKey: row.artifactKey, targetArtifactKey: targetByProposal.get(row.artifactKey),
      version: row.version, contentHash: row.contentHash, producerReceiptHash: row.producerReceiptHash })) }
}

export async function previewMcpAvgAssemblyInput(owner: Owner, input: Stage) {
  const { current, build, keys } = await readMcpAvgAuthorPlan(owner, input)
  if (!isInput(input.artifactKey) || !keys.includes(input.artifactKey)) throw mcpUnavailable()
  if (current.summary.expectedRevision !== input.expectedRevision || build.stateRevision !== input.expectedBuildRevision || build.controlEpoch !== input.controlEpoch) throw changed()
  const { payload, draft } = await previewAvgWorkspaceInputV1({ scope: owner.scope, productionId: input.productionId,
    expectedDraftRevision: current.draft.revision, artifactKey: input.artifactKey })
  const artifact = { artifactKey: input.artifactKey, buildId: input.buildId, hash: await hashProductProductionValueV2(payload),
    declaration: input.declaration, json: JSON.stringify(payload, null, 2) }
  return { draft, review: { ...current.review, artifact } }
}

export async function stageMcpAvgAssemblyInput(owner: Owner, auth: McpAuthorization, input: Stage, operationId: string, expectedContentHash: string) {
  const { draft, review } = await previewMcpAvgAssemblyInput(owner, input)
  if (review.artifact.hash !== expectedContentHash) throw changed()
  const artifact = await stageAvgWorkspaceInputV1({ scope: owner.scope, productionId: input.productionId, expectedDraftRevision: draft.revision,
    artifactKey: input.artifactKey, declaration: input.declaration }, { ...input, operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  await readAuthorizedWorkspace(auth)
  const actual = artifact.id === undefined ? undefined : await db.productBuildArtifacts.get(artifact.id)
  if (!actual || actual.contentHash !== expectedContentHash || actual.buildId !== input.buildId ||
    !await assertRecordInScope(owner.scope, 'productBuildArtifacts', actual, { owner: 'work' })) throw new ProjectCopyError('/source_a2f6692a85a5884f14ee2263', 'The native AVG candidate could not be verified.')
  return readMcpAvgCandidateStageReceipt(actual)
}

export async function readMcpAvgAssemblyCandidate(owner: Owner, input: Read | Adopt) {
  const { current, build, visible } = await readMcpAvgAuthorPlan(owner, input)
  const adopt = 'expectedBuildRevision' in input
  if (adopt && build.stateRevision !== input.expectedBuildRevision) throw changed()
  const row = visible.find(candidate => candidate.artifactKey === input.artifactKey && candidate.version === input.version)
  if (!row || (adopt && row.status !== 'pending')) throw mcpUnavailable()
  const { witness } = await verifyAvgAuthorCandidateRecordV1(row)
  if (witness.candidateHash !== input.candidateHash) throw changed()
  const artifact = { artifactKey: row.artifactKey, buildId: input.buildId, hash: witness.candidateHash, declaration: witness.declaration,
    version: row.version, ...(adopt && { json: JSON.stringify(JSON.parse(row.payloadJson), null, 2) }) }
  return { row, review: { ...current.review, artifact } }
}

export async function requireOwnedAvgBuild(owner: Owner, productionId: number, buildId: number) {
  const [production, build] = await Promise.all([db.productProductions.get(productionId), db.productBuilds.get(buildId)])
  if (production?.productType !== 'avg' || build?.productionId !== productionId ||
    !await assertRecordInScope(owner.scope, 'productProductions', production, { owner: 'work' }) ||
    !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return build
}

export async function recoverMcpAvgAssemblyStage(owner: Owner, productionId: number, buildId: number, operationId: string) {
  await requireOwnedAvgBuild(owner, productionId, buildId)
  const rows = await db.productBuildArtifacts.where('buildId').equals(buildId).filter(row => row.authorStageOperationId === operationId).limit(2).toArray()
  const [row] = rows
  if (rows.length !== 1 || !isAuthorArtifact(row.artifactKey) || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) return undefined
  return readMcpAvgCandidateStageReceipt(row)
}

export async function recoverMcpAvgAssemblyAdoption(owner: Owner, productionId: number, buildId: number, operationId: string) {
  const build = await requireOwnedAvgBuild(owner, productionId, buildId)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!command || command.type !== 'adopt-avg-artifact' || command.status !== 'succeeded' ||
    !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const { artifactKey, version, buildNumber, contentHash, candidateHash, authorReceiptHash } = JSON.parse(command.resultJson)
  if (buildNumber !== build.buildNumber || typeof artifactKey !== 'string' || !isAuthorArtifact(artifactKey) || !Number.isSafeInteger(version)) return undefined
  const row = await db.productBuildArtifacts.where('[buildId+artifactKey+version]').equals([buildId, artifactKey, version]).first()
  if (!row || row.contentHash !== contentHash || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) return undefined
  const proof = await verifyAvgAuthorCandidateRecordV1(row)
  if (proof.commandId !== operationId || proof.witness.candidateHash !== candidateHash || proof.receiptHash !== authorReceiptHash) return undefined
  return { buildId, artifactKey, version, contentHash, candidateHash, authorReceiptHash, nativeCommandId: operationId }
}

export async function adoptMcpAvgAssemblyCandidate(owner: Owner, auth: McpAuthorization, input: Adopt, operationId: string) {
  const { row } = await readMcpAvgAssemblyCandidate(owner, input)
  await confirmAvgWorkspaceInputV1({ scope: owner.scope, productionId: input.productionId, artifactKey: input.artifactKey,
    candidateVersion: input.version, candidateHash: input.candidateHash }, { ...input, operationId, assertMayCommit: async () => {
    await assertWorkspaceCommitAuthority(auth)
    const newer = await db.productBuildArtifacts.where('buildId').equals(input.buildId).filter(candidate => candidate.artifactKey === input.artifactKey &&
      candidate.controlEpoch === row.controlEpoch && candidate.version > row.version && candidate.status === 'pending').first()
    if (newer) throw changed()
  } })
  const actual = await recoverMcpAvgAssemblyAdoption(await readAuthorizedWorkspace(auth), input.productionId, input.buildId, operationId)
  if (!actual) throw new ProjectCopyError('/source_e43060788f13acc2a83b6e04', 'The native AVG author adoption receipt could not be verified.')
  return actual
}
