import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import {
  listTextOpenWorldPausedRevisionTargetsV1, pendingTextOpenWorldRevisionV1, prepareTextOpenWorldPausedRevisionV1,
} from '../open-world/production-content-revision'
import { parseProductProductionCommandV1 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { readProductProductionPausedResumeV1, setProductProductionPausedV1 } from '../product-production/service'
import type { TextOpenWorldContentRevisionV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { requireOwnedCreatorBuild } from './open-world-creator-build'
import { readMcpProductCommand, requireMcpProduction } from './production'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Options = McpToolArguments['storyforge_open_world_creator_paused_options']
type Resume = McpToolArguments['storyforge_open_world_creator_resume']

const changed = (message = 'Read the current paused Creator Build before requesting this change.') =>
  new McpActionError('conflict', message)

async function readPause(owner: Owner, input: Options) {
  const [production, build] = await Promise.all([
    requireMcpProduction(owner, input.productionId), requireOwnedCreatorBuild(owner, input),
  ])
  if (production.productType !== 'text-open-world' || production.status !== 'paused' || build.status !== 'paused'
    || production.currentBuildNumber !== build.buildNumber || production.controlEpoch !== build.controlEpoch || !build.resumeState) throw changed()
  const pause = await readProductProductionPausedResumeV1(owner.scope, { ...build, id: input.buildId })
    .catch(() => { throw changed('The native pause and its provider accounting evidence cannot be verified.') })
  const pending = pendingTextOpenWorldRevisionV1(pause.after.failureJson)
  const pauseHash = await hashProductProductionValueV2({
    productionId: production.id, stateRevision: production.stateRevision, before: pause.before, after: pause.after,
  })
  const summary = {
    productionId: production.id, buildId: input.buildId, title: production.title, buildNumber: build.buildNumber,
    stateRevision: production.stateRevision, buildRevision: build.stateRevision, controlEpoch: build.controlEpoch,
    planHash: build.planHash, pauseHash, resumeState: build.resumeState, reservations: pause.reservations,
    pendingRevision: pending ? { taskKey: pending.taskKey, revisionHash: await hashProductProductionValueV2(pending) } : null,
  }
  return { production, pause, summary, pending }
}

async function readTargets(owner: Owner, context: Awaited<ReturnType<typeof readPause>>) {
  if (context.pending || !['building', 'recovery-required'].includes(context.summary.resumeState)) return []
  const targets = await listTextOpenWorldPausedRevisionTargetsV1({
    scope: owner.scope, productionId: context.production.id,
  }).catch(() => { throw changed('The registered task outputs for this paused Creator Build cannot be verified.') })
  return Promise.all(targets.map(async target => ({ target, targetHash: await hashProductProductionValueV2(target) })))
}

export async function readMcpCreatorPausedOptions(owner: Owner, input: Options) {
  const context = await readPause(owner, input)
  const targets = await readTargets(owner, context)
  if (targets.length && (await readPause(owner, input)).summary.pauseHash !== context.summary.pauseHash) throw changed()
  return { ...context.summary, targets: targets.map(({ target, targetHash }) => ({ ...target, targetHash })) }
}

export async function checkMcpCreatorResume(owner: Owner, input: Resume) {
  const context = await readPause(owner, input)
  const { change, accounting } = input
  if (context.summary.pauseHash !== input.pauseHash) throw changed()
  if (Boolean(context.pause.reservations.length) !== Boolean(accounting)) {
    throw changed('Select an accounting decision only when the native pause lists unresolved provider reservations.')
  }
  let revision: TextOpenWorldContentRevisionV1 | undefined
  if (context.pending) {
    if (change.kind !== 'continue-revision' || change.revisionHash !== context.summary.pendingRevision?.revisionHash) {
      throw changed('The original pending revision must be selected explicitly.')
    }
    revision = context.pending
  } else if (change.kind === 'continue-revision') {
    throw changed('There is no matching pending revision.')
  } else if (change.kind === 'revise') {
    const selected = (await readTargets(owner, context)).find(item => item.targetHash === change.targetHash)
    if (!selected) throw changed('Select the current registered task and its exact original outputs.')
    try {
      const command = parseProductProductionCommandV1({
        type: 'resume', commandId: 'mcp-review', expectedStateRevision: context.production.stateRevision,
        openWorldContentRevision: { ...selected.target, note: change.note, authorDraftJson: change.authorDraftJson },
      })
      if (command.type !== 'resume' || !command.openWorldContentRevision) throw new Error('Missing native revision')
      revision = command.openWorldContentRevision
    } catch { throw changed('Provide one complete task draft as a JSON object.') }
  }
  if (revision) {
    await prepareTextOpenWorldPausedRevisionV1({
      scope: owner.scope, production: context.production, build: context.pause.after, revision,
    }).catch(() => { throw changed('The draft or its original native task outputs have changed.') })
  }
  return { ...context, revision, review: { ...context.summary, action: change.kind, accounting: accounting ?? null, revision } }
}

export async function recoverMcpCreatorResume(owner: Owner, input: Options, operationId: string): Promise<McpResult | undefined> {
  await requireOwnedCreatorBuild(owner, input)
  const native = await readMcpProductCommand(owner, input.productionId, operationId)
  if (!native || native.row.productType !== 'text-open-world' || native.command.type !== 'resume') return undefined
  const result = JSON.parse(native.command.resultJson) as {
    buildNumber?: number; restored?: string; controlEpoch?: number; pausedReservationAccountings?: unknown
    revisionAuthorization?: { openWorldContentRevision?: TextOpenWorldContentRevisionV1 }
  }
  if (native.command.status === 'failed') {
    return { state: 'conflict', operationId, result: { nativeCommandId: native.command.commandId, errorCode: native.command.errorCode } }
  }
  const build = await requireOwnedCreatorBuild(owner, input)
  if (result.buildNumber !== build.buildNumber || typeof result.controlEpoch !== 'number' || !result.restored) return undefined
  const revision = result.revisionAuthorization?.openWorldContentRevision
  return { state: 'committed', operationId, result: { productionId: input.productionId, buildId: input.buildId, nativeCommandId: native.command.commandId,
    buildNumber: result.buildNumber, restored: result.restored, controlEpoch: result.controlEpoch,
    pausedReservationAccountings: result.pausedReservationAccountings,
    revision: revision ? { taskKey: revision.taskKey, revisionHash: await hashProductProductionValueV2(revision) } : null } }
}

export async function resumeMcpCreator(owner: Owner, auth: McpAuthorization, input: Resume, operationId: string) {
  const { productionId, buildId } = input
  const exact = { productionId, buildId }
  const existing = await recoverMcpCreatorResume(owner, exact, operationId)
  if (existing) return existing
  const review = await checkMcpCreatorResume(owner, input)
  try {
    await setProductProductionPausedV1({
      scope: owner.scope, production: review.production, build: review.pause.before,
      pausedReservationDisposition: input.accounting, openWorldContentRevision: review.revision,
    }, {
      commandId: operationId, approvedPausedBuild: review.pause,
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    })
  } catch (cause) {
    const failed = await recoverMcpCreatorResume(await readAuthorizedWorkspace(auth), exact, operationId)
    if (failed) return failed
    if (cause instanceof McpActionError) throw cause
    throw changed('The native Creator Build could not be resumed from this review.')
  }
  const result = await recoverMcpCreatorResume(await readAuthorizedWorkspace(auth), exact, operationId)
  if (!result) throw changed('The native resume receipt could not be verified.')
  return result
}
