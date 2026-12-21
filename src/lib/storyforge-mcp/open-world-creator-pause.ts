import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { listTextOpenWorldPausedRevisionTargetsV1, prepareTextOpenWorldPausedRevisionV1 } from '../open-world/production-content-revision'
import { parseProductProductionCommandV1 } from '../product-production/contracts'
import { hashProductProductionValueV2 } from '../product-production/hash'
import type { TextOpenWorldContentRevisionV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, type McpAuthorization } from './authorization'
import { requireOwnedCreatorBuild } from './open-world-creator-build'
import { requireMcpProduction } from './production'
import { commitMcpNativeResume, readMcpNativePause, recoverMcpProductionResume } from './production-pause'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Options = McpToolArguments['storyforge_open_world_creator_paused_options']
type Resume = McpToolArguments['storyforge_open_world_creator_resume']

const changed = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_c4078fd2c4b4e0357b78a005', 'Read the current paused Creator Build before requesting this change.')) =>
  new McpActionError('conflict', message)

async function readPause(owner: Owner, input: Options) {
  const [context] = await Promise.all([
    readMcpNativePause(owner, input), requireOwnedCreatorBuild(owner, input),
  ])
  if (context.production.productType !== 'text-open-world') throw changed()
  return context
}

async function readTargets(owner: Owner, context: Awaited<ReturnType<typeof readPause>>) {
  if (context.pending || !['building', 'recovery-required'].includes(context.summary.resumeState)) return []
  const targets = await listTextOpenWorldPausedRevisionTargetsV1({
    scope: owner.scope, productionId: context.production.id,
  }).catch(() => { throw changed(new ProjectCopyText('/source_1628fd44ca9c5e82553bab10', 'The registered task outputs for this paused Creator Build cannot be verified.')) })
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
    throw changed(new ProjectCopyText('/source_6dcc31fcd6ecd740b7bdd407', 'Select an accounting decision only when the native pause lists unresolved provider reservations.'))
  }
  let revision: TextOpenWorldContentRevisionV1 | undefined
  if (context.pending) {
    if (change.kind !== 'continue-revision' || change.revisionHash !== context.summary.pendingRevision?.revisionHash) {
      throw changed(new ProjectCopyText('/source_f2de327f9a4e2613a1d407b8', 'The original pending revision must be selected explicitly.'))
    }
    revision = context.pending
  } else if (change.kind === 'continue-revision') {
    throw changed(new ProjectCopyText('/source_f17434b3a6cb10729d3632b4', 'There is no matching pending revision.'))
  } else if (change.kind === 'revise') {
    const selected = (await readTargets(owner, context)).find(item => item.targetHash === change.targetHash)
    if (!selected) throw changed(new ProjectCopyText('/source_9d8d319f36b377db80f287cf', 'Select the current registered task and its exact original outputs.'))
    try {
      const command = parseProductProductionCommandV1({
        type: 'resume', commandId: 'mcp-review', expectedStateRevision: context.production.stateRevision,
        openWorldContentRevision: { ...selected.target, note: change.note, authorDraftJson: change.authorDraftJson },
      })
      if (command.type !== 'resume' || !command.openWorldContentRevision) throw new ProjectCopyError('/source_7d331aee7cda7abaad1c7d4c', 'Missing native revision')
      revision = command.openWorldContentRevision
    } catch { throw changed(new ProjectCopyText('/source_02a9ed87e0a89e379725980d', 'Provide one complete task draft as a JSON object.')) }
  }
  if (revision) {
    await prepareTextOpenWorldPausedRevisionV1({
      scope: owner.scope, production: context.production, build: context.pause.after, revision,
    }).catch(() => { throw changed(new ProjectCopyText('/source_7262286a2856fca6ded93b8b', 'The draft or its original native task outputs have changed.')) })
  }
  return { ...context, revision, review: { ...context.summary, action: change.kind, accounting: accounting ?? null, revision } }
}

export async function recoverMcpCreatorResume(owner: Owner, input: Options, operationId: string): Promise<McpResult | undefined> {
  const [production] = await Promise.all([requireMcpProduction(owner, input.productionId), requireOwnedCreatorBuild(owner, input)])
  if (production.productType !== 'text-open-world') return undefined
  return recoverMcpProductionResume(owner, input, operationId)
}

export async function resumeMcpCreator(owner: Owner, auth: McpAuthorization, input: Resume, operationId: string) {
  const { productionId, buildId } = input
  const exact = { productionId, buildId }
  const existing = await recoverMcpCreatorResume(owner, exact, operationId)
  if (existing) return existing
  const review = await checkMcpCreatorResume(owner, input)
  return commitMcpNativeResume(owner, auth, exact, review, operationId, input.accounting, review.revision)
}
