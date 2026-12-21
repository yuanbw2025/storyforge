import { ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { readProductProductionPausedResumeV1, setProductProductionPausedV1 } from '../product-production/service'
import type { TextOpenWorldContentRevisionV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpProductCommand, requireMcpProduction } from './production'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Options = McpToolArguments['storyforge_product_production_paused_get']
type Resume = McpToolArguments['storyforge_product_production_resume']
const changed = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_868dce4ddacbe16f2bb4d144', 'Read the current paused production Build before requesting this change.')) => new McpActionError('conflict', message)

async function requireBuild(owner: Owner, input: Options) {
  const build = await db.productBuilds.get(input.buildId)
  if (!build || build.productionId !== input.productionId || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return build
}

export async function readMcpNativePause(owner: Owner, input: Options) {
  const [production, build] = await Promise.all([requireMcpProduction(owner, input.productionId), requireBuild(owner, input)])
  if (production.status !== 'paused' || build.status !== 'paused' || production.currentBuildNumber !== build.buildNumber
    || production.controlEpoch !== build.controlEpoch || !build.resumeState) throw changed()
  const pause = await readProductProductionPausedResumeV1(owner.scope, { ...build, id: input.buildId })
    .catch(() => { throw changed(new ProjectCopyText('/source_fe7522be7243c6bb02ba2a1a', 'The native pause and its provider accounting evidence cannot be verified.')) })
  const pending = production.productType === 'text-open-world'
    ? (await import('../open-world/production-content-revision')).pendingTextOpenWorldRevisionV1(pause.after.failureJson) : undefined
  const pauseHash = await hashProductProductionValueV2({ productionId: production.id, stateRevision: production.stateRevision,
    before: pause.before, after: pause.after })
  const summary = {
    productionId: production.id, buildId: input.buildId, title: production.title, productType: production.productType, buildNumber: build.buildNumber,
    stateRevision: production.stateRevision, buildRevision: build.stateRevision, controlEpoch: build.controlEpoch,
    planHash: build.planHash, pauseHash, resumeState: build.resumeState, reservations: pause.reservations,
    pendingRevision: pending ? { taskKey: pending.taskKey, revisionHash: await hashProductProductionValueV2(pending) } : null,
  }
  return { production, pause, summary, pending }
}

export async function readMcpProductionPausedOptions(owner: Owner, input: Options) {
  return (await readMcpNativePause(owner, input)).summary
}

export async function checkMcpProductionResume(owner: Owner, input: Resume) {
  const context = await readMcpNativePause(owner, input)
  if (context.summary.pauseHash !== input.pauseHash) throw changed()
  if (context.pending) throw changed(new ProjectCopyText('/source_52752aabea27c72c2381411c', 'Use the native open world Creator resume action to review and continue the pending revision.'))
  if (Boolean(context.pause.reservations.length) !== Boolean(input.accounting)) {
    throw changed(new ProjectCopyText('/source_6dcc31fcd6ecd740b7bdd407', 'Select an accounting decision only when the native pause lists unresolved provider reservations.'))
  }
  return { ...context, review: { ...context.summary, accounting: input.accounting ?? null } }
}

export async function recoverMcpProductionResume(owner: Owner, input: Options, operationId: string): Promise<McpResult | undefined> {
  const native = await readMcpProductCommand(owner, input.productionId, operationId)
  if (!native || native.command.type !== 'resume') return undefined
  const build = await requireBuild(owner, input)
  if (native.command.status === 'failed') return { state: 'conflict', operationId,
    result: { nativeCommandId: native.command.commandId, errorCode: native.command.errorCode } }
  const result = JSON.parse(native.command.resultJson) as {
    buildNumber?: number; restored?: string; controlEpoch?: number; pausedReservationAccountings?: unknown
    revisionAuthorization?: { openWorldContentRevision?: TextOpenWorldContentRevisionV1 }
  }
  if (result.buildNumber !== build.buildNumber || typeof result.controlEpoch !== 'number' || !result.restored) return undefined
  const revision = result.revisionAuthorization?.openWorldContentRevision
  return { state: 'committed', operationId, result: { productionId: input.productionId, buildId: input.buildId,
    nativeCommandId: native.command.commandId, buildNumber: result.buildNumber, restored: result.restored, controlEpoch: result.controlEpoch,
    pausedReservationAccountings: result.pausedReservationAccountings,
    revision: revision ? { taskKey: revision.taskKey, revisionHash: await hashProductProductionValueV2(revision) } : null } }
}

export async function commitMcpNativeResume(owner: Owner, auth: McpAuthorization, input: Options,
  context: Awaited<ReturnType<typeof readMcpNativePause>>, operationId: string, accounting?: Resume['accounting'], revision?: TextOpenWorldContentRevisionV1) {
  try {
    await setProductProductionPausedV1({ scope: owner.scope, production: context.production, build: context.pause.before,
      pausedReservationDisposition: accounting, openWorldContentRevision: revision }, {
      commandId: operationId, approvedPausedBuild: context.pause, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    })
  } catch (cause) {
    const result = await recoverMcpProductionResume(await readAuthorizedWorkspace(auth), input, operationId)
    if (result) return result
    if (cause instanceof McpActionError) throw cause
    throw changed(new ProjectCopyText('/source_099433276e12e66fd41cb7a9', 'The native Build could not be resumed from this review.'))
  }
  const result = await recoverMcpProductionResume(await readAuthorizedWorkspace(auth), input, operationId)
  if (!result) throw changed(new ProjectCopyText('/source_4111bb2a639a658c504d807c', 'The native resume receipt could not be verified.'))
  return result
}

export async function resumeMcpProduction(owner: Owner, auth: McpAuthorization, input: Resume, operationId: string) {
  const existing = await recoverMcpProductionResume(owner, input, operationId)
  if (existing) return existing
  const context = await checkMcpProductionResume(owner, input)
  return commitMcpNativeResume(owner, auth, input, context, operationId, input.accounting)
}
