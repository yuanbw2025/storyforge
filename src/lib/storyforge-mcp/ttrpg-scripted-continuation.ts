import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify } from '../agent/run/hash'
import { db } from '../db/schema'
import { assertInstanceBinding, readScriptedTtrpgContinuationInstanceV2 } from '../product/runtime-instances'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { isTtrpgRuntimeContentV1 } from '../ttrpg/content-version'
import { createTtrpgContinuationFromPlanV2, previewTtrpgContinuationV2 } from '../ttrpg/continuity'
import { readTtrpgSessionParticipantsV2 } from '../ttrpg/participants'
import type { ProductRelease, ProductRuntimeState } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpScriptedHostTable, readMcpScriptedTableCatalog, scriptedTableCommitAuthority, type ScriptedTableReview } from './ttrpg-scripted'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_ttrpg_scripted_continuation_preview']
type Create = McpToolArguments['storyforge_ttrpg_scripted_continuation_create']
export type ScriptedContinuationWitness = {
  parentSequence: number; parentStateHash: string; parentRuntimeSourceHash: string;
  targetProductReleaseId: number; targetContentHash: string; targetRuntimeSourceHash: string;
  transitionKey: string; approvedBy: string; planHash: string; title: string;
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_bc8e4dcd47ad2da842f3a3e4', 'Read the current tabletop and re-confirm its exact continuation plan.'))

async function readTarget(owner: Owner, release: ProductRelease | undefined) {
  if (!release?.id || release.projectId !== owner.scope.projectId || release.worldId !== owner.scope.worldId
    || release.workId !== owner.scope.workId || release.productType !== 'ttrpg') throw mcpUnavailable()
  const source = await verifyProductRuntimeSource({ scope: owner.scope,
    source: { kind: 'release', productReleaseId: release.id }, ttrpgProtocol: 2 }).catch(() => { throw mcpUnavailable() })
  if (!source.runtimePackage.ttrpg || !isTtrpgRuntimeContentV1(source.runtimePackage.ttrpg)) throw mcpUnavailable()
  return { releaseId: release.id, title: release.label, version: release.version, contentHash: release.contentHash,
    runtimeSourceHash: source.runtimeSourceHash, rulePackContentHash: source.runtimePackage.ttrpg.rulePack.contentHash,
    campaignKey: source.runtimePackage.ttrpg.campaign.campaignKey }
}

export async function listMcpScriptedContinuationReleases(owner: Owner, sessionId: number) {
  const parent = await readMcpScriptedTableCatalog(owner, sessionId)
  if (!parent.releaseId) throw mcpUnavailable()
  const recorded = await db.productReleases.where('projectId').equals(owner.scope.projectId).and(row =>
    row.worldId === owner.scope.worldId && row.workId === owner.scope.workId && row.productType === 'ttrpg').reverse().sortBy('version')
  const releases = (await Promise.all(recorded.map(row => readTarget(owner, row).catch(() => undefined))))
    .filter((item): item is NonNullable<typeof item> => item !== undefined)
  return { parent, releases }
}

export async function prepareMcpScriptedContinuation(owner: Owner, input: Preview | Create) {
  const { table, seat, review } = await readMcpScriptedHostTable(owner, input, input)
  if (!table.summary.releaseId || table.session.status !== 'active') throw mcpUnavailable()
  if (table.state.ttrpg?.campaign?.activeSessionKey || table.product.safety.status !== 'active') throw changed()
  const target = await readTarget(owner, await db.productReleases.get(input.targetProductReleaseId))
  if (target.contentHash !== input.targetContentHash) throw changed()
  const transitionKey = `transition.scripted.${await hashProductProductionValueV2({ sessionId: input.sessionId,
    sourceHash: input.runtimeSourceHash, stateHash: input.baseStateHash, rosterHash: input.rosterHash, releaseId: target.releaseId,
    releaseHash: target.contentHash, approvedBy: seat.viewerKey })}`
  const compatibility = target.rulePackContentHash === table.product.rulePackContentHash && target.campaignKey === table.product.campaignKey
    ? 'same-content' : 'manual-migration'
  const plan = await previewTtrpgContinuationV2({ scope: owner.scope, parentSessionId: input.sessionId,
    targetProductReleaseId: target.releaseId, compatibility, transitionKey, approvedBy: seat.viewerKey })
  if (plan.parentSequence !== input.baseSequence || plan.parentStateHash !== input.baseStateHash
    || ('planHash' in input && plan.planHash !== input.planHash)) throw changed()
  const title = getProjectCopy().text('/source_2dd46c4f09c88d2905417af6', { p0: table.product.campaignTitle })
  const witness: ScriptedContinuationWitness = { parentSequence: plan.parentSequence, parentStateHash: plan.parentStateHash,
    parentRuntimeSourceHash: input.runtimeSourceHash, transitionKey, approvedBy: plan.approvedBy, planHash: plan.planHash, title,
    targetProductReleaseId: target.releaseId, targetContentHash: target.contentHash, targetRuntimeSourceHash: target.runtimeSourceHash }
  return { table, plan, target, witness, review: { ...review('planHash' in input ? 'continuation-create' : 'continuation-preview'),
    detail: `${target.title} · v${target.version} · ${plan.planHash}`,
    text: [getProjectCopy().text('/source_7cbdc7957eadae3941faea65', { p0: plan.carried.join('、') }), getProjectCopy().text('/source_d7f729497f83b2f0b8f26bae', { p0: plan.reset.join('、') }), ...plan.warnings].join('\n') } }
}

export async function recoverMcpScriptedContinuation(owner: Owner, parentSessionId: number, witness: ScriptedContinuationWitness) {
  const parent = await assertInstanceBinding(parentSessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (parent.kind !== 'ttrpg' || parent.runtimeSourceHash !== witness.parentRuntimeSourceHash) throw changed()
  const target = await readTarget(owner, await db.productReleases.get(witness.targetProductReleaseId))
  if (target.runtimeSourceHash !== witness.targetRuntimeSourceHash || target.contentHash !== witness.targetContentHash) throw changed()
  const found = await readScriptedTtrpgContinuationInstanceV2(parent, witness)
  if (!found?.id) return undefined
  const child = await assertInstanceBinding(found.id, owner.scope)
  const initial = JSON.parse(child.initialStateJson) as ProductRuntimeState
  const opening = initial.ttrpg?.product?.sessionZero
  if (child.title !== witness.title || child.runtimeSourceHash !== target.runtimeSourceHash || !opening || opening.completed) throw changed()
  return { sessionId: child.id, parentSessionId, throughSequence: witness.parentSequence, parentStateHash: witness.parentStateHash,
    title: child.title, productReleaseId: child.productReleaseId, runtimeSourceHash: child.runtimeSourceHash, planHash: witness.planHash,
    transitionKey: witness.transitionKey, worldGroupId: child.worldGroupId, sessionZeroCompleteAtCreation: opening.completed,
    requiredItemKeys: opening.requiredItemKeys }
}

export async function executeMcpScriptedContinuation(owner: Owner, auth: McpAuthorization, input: Create,
  reviewed: ScriptedTableReview, bind: (witness: ScriptedContinuationWitness) => Promise<void>) {
  const prepared = await prepareMcpScriptedContinuation(owner, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(reviewed)) throw changed()
  const { session, rows } = prepared.table
  const assertCurrent = scriptedTableCommitAuthority(auth, session)
  const roster = canonicalStringify(rows)
  await bind(prepared.witness)
  const child = await createTtrpgContinuationFromPlanV2({ scope: owner.scope, plan: prepared.plan,
    title: prepared.witness.title, worldGroupId: session.worldGroupId }, { reuseMatchingTransition: true, assertCommitAuthority: async () => {
    const current = await db.productRuntimeSessions.get(input.sessionId)
    if (!current) throw changed()
    await assertCurrent(current)
    if (canonicalStringify(await readTtrpgSessionParticipantsV2(input.sessionId)) !== roster) throw changed()
  } })
  const verified = await recoverMcpScriptedContinuation(await readAuthorizedWorkspace(auth), input.sessionId, prepared.witness)
  if (!verified || verified.sessionId !== child.id) throw new ProjectCopyError('/source_d1512c9650e013af1af8c674', 'The native scripted continuation receipt could not be verified.')
  return verified
}
