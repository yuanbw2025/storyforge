import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { readProductProductionDetailsV1 } from '../product-production/service'
import { inspectTtrpgOpenProductionBudgetRevisionV1, prepareTtrpgOpenProductionBudgetRevisionV1,
  saveTtrpgOpenProductionBudgetRevisionV1 } from '../ttrpg/open-production-budget-revision'
import { inspectTtrpgOpenContentRevisionV1, prepareTtrpgOpenContentRevisionProposalV1,
  prepareTtrpgOpenLocalNoDispatchProposalV1, readTtrpgOpenContentRevisionDraftV1,
  submitTtrpgOpenContentRevisionV1, submitTtrpgOpenLocalNoDispatchV1 } from '../ttrpg/open-production-content-revision-service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpProductCommand, requireMcpProduction } from './production'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Options = McpToolArguments['storyforge_ttrpg_production_revision_options']
type Source = McpToolArguments['storyforge_ttrpg_production_revision_source']
type Preview = McpToolArguments['storyforge_ttrpg_production_revision_preview']
type Apply = McpToolArguments['storyforge_ttrpg_production_revision_apply']
type Kind = Preview['change']['kind']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0ee74750fba17884d328c69e', 'Read the current tabletop revision choices and exact proposal again.'))

async function readRevisionTarget(owner: Owner, input: Options) {
  const production = await requireMcpProduction(owner, input.productionId)
  if (production.productType !== 'ttrpg') throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['ttrpg'])
  const { build } = details
  if (!build || build.id !== input.buildId) throw changed()
  const base = { scope: owner.scope, productionId: input.productionId }
  const identity = { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber,
    title: details.production.title, stateRevision: details.production.stateRevision }
  if (build.status === 'paused') {
    const current = await inspectTtrpgOpenContentRevisionV1({ ...base, buildId: input.buildId, controlEpoch: build.controlEpoch,
      expectedStateRevision: details.production.stateRevision, planHash: build.planHash })
    return { current, summary: { ...identity, mode: 'paused' as const, stateHash: await hashProductProductionValueV2(current.owner),
      choices: current.choices, needsAccounting: current.needsAccounting, unreportedFailedCount: current.unreportedFailedCount } }
  }
  const current = await inspectTtrpgOpenProductionBudgetRevisionV1(base)
  if (current.owner.buildId !== input.buildId || current.owner.expectedStateRevision !== identity.stateRevision) throw changed()
  return { current, summary: { ...identity, mode: 'stopped' as const, stateHash: await hashProductProductionValueV2(current.owner),
    budget: current.budget, nextBuildNumber: current.nextBuildNumber } }
}

export async function readMcpTtrpgRevisionOptions(owner: Owner, input: Options) {
  return (await readRevisionTarget(owner, input)).summary
}

export async function readMcpTtrpgRevisionSource(owner: Owner, input: Omit<Source, 'requestKey'>) {
  const target = await readRevisionTarget(owner, input)
  if (!('choices' in target.current) || target.summary.stateHash !== input.stateHash) throw changed()
  const current = await readTtrpgOpenContentRevisionDraftV1({ owner: target.current.owner, artifactKey: input.artifactKey })
  if (current.contentHash !== input.sourceHash) throw changed()
  const { artifactKey, version, contentHash, authorDraftJson } = current
  const summary = { productionId: input.productionId, buildId: input.buildId, buildNumber: target.summary.buildNumber,
    title: target.summary.title, artifactKey, version, contentHash }
  return { summary, native: current, authorDraftJson }
}

async function prepareRevision(owner: Owner, input: Preview, commandId = 'mcp-review') {
  const { change } = input
  if (change.kind === 'budget') {
    const target = await readRevisionTarget(owner, input)
    if (!('budget' in target.current) || target.summary.stateHash !== input.stateHash) throw changed()
    const { maximumModelCalls, maximumInputTokens, maximumOutputTokens } = change
    const proposal = await prepareTtrpgOpenProductionBudgetRevisionV1({ owner: target.current.owner,
      values: { maximumModelCalls, maximumInputTokens, maximumOutputTokens } })
    const review = { kind: 'budget' as const, buildNumber: target.summary.buildNumber, title: target.summary.title,
      priorBudget: target.current.budget, values: proposal.values, nextBuildNumber: proposal.previewPlan.buildNumber,
      briefHash: proposal.briefHash, planHash: await hashProductProductionValueV2(proposal.previewPlan),
      tasks: proposal.previewPlan.tasks.map(({ taskKey, executionMode, budgetReservation }) => ({ taskKey, executionMode, budgetReservation })) }
    return { kind: review.kind, native: proposal, review, proposalHash: await hashProductProductionValueV2({ stateHash: input.stateHash, review }) }
  }
  const source = await readMcpTtrpgRevisionSource(owner, { ...input, ...change })
  if (change.kind === 'book-no-dispatch') {
    const proposal = await prepareTtrpgOpenLocalNoDispatchProposalV1({ source: source.native, commandId })
    const review = { kind: 'book-no-dispatch' as const, ...source.summary, attempts: proposal.attempts }
    return { kind: review.kind, native: proposal, review,
      proposalHash: await hashProductProductionValueV2({ stateHash: input.stateHash, review, proofs: proposal.command.type === 'book-local-no-dispatch' ? proposal.command.proofs : null }) }
  }
  const proposal = await prepareTtrpgOpenContentRevisionProposalV1({ source: source.native,
    authorDraftJson: change.authorDraftJson, note: change.note, commandId })
  const review = { kind: 'content' as const, ...source.summary, tasks: proposal.tasks, additionalTaskKeys: proposal.additionalTaskKeys,
    blockedReason: proposal.blockedReason, note: change.note }
  return { kind: review.kind, native: proposal, review,
    proposalHash: await hashProductProductionValueV2({ stateHash: input.stateHash, review, draft: change.authorDraftJson }) }
}

export async function previewMcpTtrpgRevision(owner: Owner, input: Preview) {
  const { review, proposalHash } = await prepareRevision(owner, input)
  return { ...review, proposalHash }
}

export async function reviewMcpTtrpgRevision(owner: Owner, input: Apply) {
  const prepared = await prepareRevision(owner, input)
  if (prepared.proposalHash !== input.proposalHash || (prepared.kind === 'content' && prepared.review.blockedReason)) throw changed()
  return { ...prepared.review, draft: input.change.kind === 'content' ? input.change.authorDraftJson : undefined }
}

export async function recoverMcpTtrpgRevision(owner: Owner, input: Options, kind: Kind, operationId: string): Promise<McpResult | undefined> {
  const native = await readMcpProductCommand(owner, input.productionId, operationId)
  const commandType = { content: 'resume', 'book-no-dispatch': 'book-local-no-dispatch', budget: 'save-brief-revision' }[kind]
  if (!native || native.row.productType !== 'ttrpg' || native.command.type !== commandType) return undefined
  const build = await db.productBuilds.get(input.buildId)
  if (!build || build.productionId !== input.productionId || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) return undefined
  const identity = { productionId: input.productionId, buildId: input.buildId, kind,
    nativeCommandId: native.command.commandId, buildNumber: build.buildNumber }
  if (native.command.status !== 'succeeded') return { state: 'conflict', operationId, result: { ...identity, errorCode: native.command.errorCode } }
  const result = JSON.parse(native.command.resultJson)
  if (kind === 'content' && result.buildNumber === build.buildNumber && typeof result.revisionSourceProofHash === 'string') {
    return { state: 'committed', operationId, result: { ...identity, controlEpoch: result.controlEpoch,
      status: result.restored, sourceProofHash: result.revisionSourceProofHash } }
  }
  if (kind === 'book-no-dispatch' && result.status === 'local-no-dispatch-accounted' && result.newModelCalls === 0) {
    return { state: 'committed', operationId, result: { ...identity, accounting: result.accounting, newModelCalls: result.newModelCalls } }
  }
  if (kind === 'budget' && typeof result.briefRevision === 'number') {
    const brief = await db.productProductionBriefs.where('[productionId+revision]').equals([input.productionId, result.briefRevision]).first()
    if (brief && brief.briefHash === result.briefHash && await assertRecordInScope(owner.scope, 'productProductionBriefs', brief, { owner: 'work' })) {
      return { state: 'committed', operationId, result: { ...identity, briefRevision: brief.revision,
        briefHash: brief.briefHash, sourcePlanHash: brief.sourcePlanHash, newModelCalls: 0 } }
    }
  }
  return undefined
}

export async function applyMcpTtrpgRevision(owner: Owner, auth: McpAuthorization, input: Apply, operationId: string) {
  const prior = await recoverMcpTtrpgRevision(owner, input, input.change.kind, operationId)
  if (prior) return prior
  const prepared = await prepareRevision(owner, input, operationId)
  if (prepared.proposalHash !== input.proposalHash) throw changed()
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  try {
    if (prepared.kind === 'content') await submitTtrpgOpenContentRevisionV1(prepared.native, assertCommitAuthority)
    else if (prepared.kind === 'book-no-dispatch') await submitTtrpgOpenLocalNoDispatchV1(prepared.native, assertCommitAuthority)
    else await saveTtrpgOpenProductionBudgetRevisionV1({ owner: prepared.native.owner, values: prepared.native.values,
      commandId: operationId, assertCommitAuthority })
  } catch (cause) {
    const receipt = await recoverMcpTtrpgRevision(await readAuthorizedWorkspace(auth), input, input.change.kind, operationId)
    if (receipt) return receipt
    throw cause
  }
  const receipt = await recoverMcpTtrpgRevision(await readAuthorizedWorkspace(auth), input, input.change.kind, operationId)
  if (!receipt) throw changed()
  return receipt
}
