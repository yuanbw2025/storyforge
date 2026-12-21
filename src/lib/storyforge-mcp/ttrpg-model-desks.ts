import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { readProductRuntimeStateVersion } from '../product/runtime-core'
import * as brief from '../ttrpg/open-brief-service'
import * as situation from '../ttrpg/open-situation-desk-service'
import * as shared from '../ttrpg/open-public-situation-desk'
import * as common from '../ttrpg/open-common-oracle-desk'
import * as entity from '../ttrpg/open-entity-model-desk'
import * as semantic from '../ttrpg/open-semantic-model-desk'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import { guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { panel } from './ttrpg-desks'
import { assertOpenViewCurrent, listMcpTtrpgOpenSeats, readSeat, tabletopRunCommitAuthority, type TtrpgOpenReview } from './ttrpg-open'

type Args = McpToolArguments['storyforge_ttrpg_open_model_desk']
type Action = Args['action']
type Address = Awaited<ReturnType<typeof readSeat>>['nativeInput']
const categories = {
  brief: 'brief', situation: 'situation-propose', 'public-situation': 'public-situation-propose', 'entity-model': 'entity-propose',
  'oracle-model': 'oracle-interpret', 'normalization-model': 'fact-normalize', 'common-oracle': 'common-oracle-interpret',
} as const

function stale(): never {
  throw new McpActionError('conflict', new ProjectCopyText('/source_5293be0ac046a2582096aaf1', 'The original seat, panel, candidate, model or session changed. Read the panel again.'))
}

async function projection(address: Address, args: Args, nativeRequestKey?: string) {
  // Do not spread the action, connection settings or native command into a read.
  const data = await panel(address, { requestKey: args.requestKey, sessionId: args.sessionId, viewerKey: args.viewerKey, role: args.role,
    baseSequence: args.baseSequence, baseStateHash: args.baseStateHash, panel: args.action.panel, nativeRequestKey })
  const content = JSON.stringify(data ?? null)
  return { data, content, hash: await hashCanonicalValue(content) }
}

export async function prepareMcpModelDesk(owner: Owner, args: Args) {
  const { lobby, seat, nativeInput } = await readSeat(owner, args)
  if (!lobby.sessionZeroComplete) throw mcpUnavailable()
  const { action } = args
  const nativeRequestKey = 'nativeRequestKey' in action ? action.nativeRequestKey : undefined
  const view = await projection(nativeInput, args, nativeRequestKey)
  if (!view.data || view.hash !== args.reviewHash) stale()
  const model = action.kind === 'request' || action.kind === 'resume'
    ? await captureMcpModel('runtime.ttrpg-open.' + categories[action.panel], owner.scope.projectId) : undefined
  const config = model && await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_5430f5492c56e3a6a5c3617e', 'Configure the original campaign model in StoryForge.'))
  const details = view.data as { request?: { candidate?: unknown }; candidate?: unknown; epochKey?: string }
  const candidate = details.request?.candidate ?? details.candidate
  const review: TtrpgOpenReview = {
    title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey, part: 'table',
    baseSequence: args.baseSequence, deskHash: view.hash,
    text: JSON.stringify({ action, epochKey: details.epochKey, candidate: 'candidateHash' in action || action.kind === 'finalize' ? candidate : undefined }, null, 2),
  }
  const submissionKey = 'mcp.' + (await hashCanonicalValue([args.sessionId, seat.viewerKey, args.requestKey, view.hash])).slice(0, 56)
  await assertOpenViewCurrent(args, args.baseSequence)
  return { nativeInput, review, model, config, submissionKey, nativeRequestKey }
}

export async function applyMcpModelDesk(owner: Owner, auth: McpAuthorization, args: Args, approved: TtrpgOpenReview,
  approvedModel?: McpCapturedModel) {
  const { nativeInput, review, config, model, submissionKey, nativeRequestKey } = await prepareMcpModelDesk(owner, args)
  if (review.text !== approved.text || review.deskHash !== approved.deskHash || review.name !== approved.name ||
    review.role !== approved.role || review.viewerKey !== approved.viewerKey || review.title !== approved.title || model?.hash !== approvedModel?.hash) stale()
  const { action, sessionId, baseSequence, baseStateHash } = args
  const { assertCurrent, assertRunCommit } = tabletopRunCommitAuthority(owner, auth, sessionId)
  const assertDispatchAuthority = async () => { await readAuthorizedWorkspace(auth); await assertMcpModelUnchanged(approvedModel) }
  const assertCurrentCommit: typeof assertCurrent = async session => {
    const tx = Dexie.currentTransaction ?? undefined
    if (tx) guardMcpTransaction(auth, tx)
    await assertCurrent(session, tx)
    if (session.runtimeHeadSequence < baseSequence || (session.runtimeHeadSequence === baseSequence && session.runtimeHeadStateHash !== baseStateHash)) stale()
    if (model) await assertMcpModelUnchanged(approvedModel)
  }
  const input = { ...nativeInput, assertCurrentCommit, assertRunCommit }
  const transport = { ...input, aiConfig: config, signal: auth.signal, assertDispatchAuthority }
  await assertRunCommit()
  if (model) await assertDispatchAuthority()
  await assertOpenViewCurrent(args, baseSequence)
  const result = await execute(action, input, transport, submissionKey, baseSequence)
  const fresh = await readAuthorizedWorkspace(auth)
  const { seats, baseSequence: sequence, baseStateHash: stateHash } = await listMcpTtrpgOpenSeats(fresh, sessionId)
  if (!seats.some(s => s.viewerKey === args.viewerKey && s.role === args.role && s.human && s.claimed)) throw mcpUnavailable()
  const key = result && typeof result === 'object' && 'requestKey' in result && typeof result.requestKey === 'string'
    && ['entity-model', 'oracle-model', 'normalization-model', 'common-oracle'].includes(action.panel) ? result.requestKey : nativeRequestKey
  const after = await projection(nativeInput, args, key)
  const head = await readProductRuntimeStateVersion(sessionId)
  if (head.sequence !== sequence || head.stateHash !== stateHash) stale()
  const request = (after.data as { request?: { status?: string; requestKey?: string; candidate?: unknown }; candidate?: unknown } | null)
  return { content: after.content, panel: action.panel, action: action.kind, sessionId, baseSequence: sequence, baseStateHash: stateHash,
    nativeRequestKey: request?.request?.requestKey ?? key, nativeStatus: request?.request?.status, reviewHash: after.hash,
    candidate: Boolean(request?.candidate || request?.request?.candidate), changed: after.hash !== args.reviewHash }
}

type GuardedAddress = Address & Pick<brief.TtrpgOpenBriefDeskInputV1, 'assertCurrentCommit' | 'assertRunCommit'>
type Transport = Parameters<typeof brief.resumeTtrpgOpenBriefDeskV1>[0]
async function execute(action: Action, input: GuardedAddress, transport: Transport, submissionKey: string, expectedSequence: number) {
  if (action.kind === 'request') {
    const start = { ...transport, submissionKey, maximumCostUsd: action.maximumCostUsd }
    switch (action.panel) {
      case 'brief': return brief.requestTtrpgOpenBriefDeskV1({ ...start, rawInput: action.rawInput })
      case 'situation': return situation.requestTtrpgOpenSituationDeskV1({ ...start, rawInput: action.rawInput, includeRuntimeEntities: action.includeRuntimeEntities })
      case 'public-situation': return shared.requestTtrpgOpenPublicSituationDeskV1({ ...start, rawInput: action.rawInput,
        includeRuntimeEntities: action.includeRuntimeEntities, delegationDecision: action.delegationDecision, sharingDecision: action.sharingDecision })
      case 'entity-model': return entity.requestTtrpgOpenEntityModelDeskV1({ ...start, expectedSequence, selection: action.selection, decision: 'request-this-entity-draft' })
      case 'oracle-model': return semantic.requestTtrpgOpenOracleModelDeskV1({ ...start, expectedSequence, oracleSourceRef: action.oracleSourceRef,
        snapshotHash: action.snapshotHash, decision: 'request-this-oracle-instance-candidate' })
      case 'normalization-model': return semantic.requestTtrpgOpenNormalizationModelDeskV1({ ...start, expectedSequence, reviewSourceRef: action.reviewSourceRef,
        reviewHash: action.reviewHash, snapshotHash: action.snapshotHash, decision: 'request-this-normalization-instance-candidate' })
      case 'common-oracle': return common.requestTtrpgOpenCommonOracleDeskV1({ ...start, expectedSequence, oracleSourceRef: action.oracleSourceRef,
        contentHash: action.contentHash, snapshotHash: action.snapshotHash, decision: 'request-this-one-common-oracle-candidate' })
    }
  }
  if (action.kind === 'resume') {
    switch (action.panel) {
      case 'brief': return brief.resumeTtrpgOpenBriefDeskV1(transport)
      case 'situation': return situation.resumeTtrpgOpenSituationDeskV1(transport)
      case 'public-situation': return shared.resumeTtrpgOpenPublicSituationDeskV1(transport)
      case 'common-oracle': return common.resumeTtrpgOpenCommonOracleDeskV1({ ...transport, requestKey: action.nativeRequestKey })
      case 'entity-model': return entity.resumeTtrpgOpenEntityModelDeskV1({ ...transport, requestKey: action.nativeRequestKey })
      case 'oracle-model': return semantic.resumeTtrpgOpenOracleModelDeskV1({ ...transport, requestKey: action.nativeRequestKey })
      case 'normalization-model': return semantic.resumeTtrpgOpenNormalizationModelDeskV1({ ...transport, requestKey: action.nativeRequestKey })
    }
  }
  if (action.kind === 'review') {
    const review = { ...input, requestKey: action.nativeRequestKey, candidateHash: action.candidateHash, choices: action.choices,
      interpretationDecision: action.interpretationDecision, interpretationReason: action.interpretationReason }
    switch (action.panel) {
      case 'oracle-model': return semantic.reviewTtrpgOpenOracleModelDeskV1({ ...review, decision: 'reviewed-this-original-oracle-candidate' })
      case 'normalization-model': return semantic.reviewTtrpgOpenNormalizationModelDeskV1({ ...review, decision: 'reviewed-this-original-normalization-candidate' })
      case 'common-oracle': return common.reviewTtrpgOpenCommonOracleDeskV1({ ...review, decision: 'reviewed-this-original-common-oracle-candidate' })
    }
  }
  if (action.kind === 'close-window') {
    const target = { ...input, epochKey: action.epochKey }
    switch (action.panel) {
      case 'oracle-model': return semantic.closeTtrpgOpenOracleModelWindowDeskV1({ ...target, decision: 'close-this-original-oracle-window' })
      case 'normalization-model': return semantic.closeTtrpgOpenNormalizationModelWindowDeskV1({ ...target, decision: 'close-this-original-normalization-window' })
      case 'entity-model': return entity.closeTtrpgOpenEntityModelWindowDeskV1({ ...target, decision: 'close-this-consultation-and-discard-unused-ai-drafts' })
    }
  }
  if ('nativeRequestKey' in action) {
    const target = { ...input, requestKey: action.nativeRequestKey }
    if (action.kind === 'repair') {
      switch (action.panel) {
        case 'oracle-model': return semantic.repairTtrpgOpenOracleModelDeskV1(target)
        case 'normalization-model': return semantic.repairTtrpgOpenNormalizationModelDeskV1(target)
        case 'entity-model': return entity.repairTtrpgOpenEntityModelDeskV1(target)
        case 'common-oracle': return common.repairTtrpgOpenCommonOracleDeskV1(target)
      }
    }
    if (action.kind === 'discard') {
      switch (action.panel) {
        case 'oracle-model': return semantic.finishTtrpgOpenOracleModelDeskV1({ ...target, decision: 'discard-this-oracle-instance-request-and-close-window' })
        case 'normalization-model': return semantic.finishTtrpgOpenNormalizationModelDeskV1({ ...target, decision: 'discard-this-normalization-instance-request-and-close-window' })
        case 'entity-model': return entity.finishTtrpgOpenEntityModelDeskV1({ ...target, decision: 'discard-this-entity-request-and-close-window' })
        case 'common-oracle': return common.finishTtrpgOpenCommonOracleDeskV1({ ...target, decision: 'discard-this-common-oracle-request-and-close-window' })
      }
    }
    if (action.kind === 'close-reviewed') return common.closeTtrpgOpenCommonOracleDeskV1({ ...target, decision: 'close-this-reviewed-common-oracle-window' })
    if (action.kind === 'archive-unresumable') return common.archiveTtrpgOpenCommonOracleDeskV1({ ...target, decision: 'archive-this-unresumable-common-oracle-window' })
    if (action.kind === 'adopt') return entity.acceptTtrpgOpenEntityModelDeskV1({ ...target, candidateHash: action.candidateHash, decision: 'reviewed-this-model-entity-candidate' })
    throw mcpUnavailable()
  }
  switch (action.kind) {
    case 'adopt': return action.panel === 'brief' ? brief.confirmTtrpgOpenBriefDeskV1({ ...input, candidateHash: action.candidateHash })
      : situation.confirmTtrpgOpenSituationDeskV1({ ...input, candidateHash: action.candidateHash, templateHash: action.templateHash, disclosure: action.disclosure })
    case 'decline': return action.panel === 'brief' ? brief.rejectTtrpgOpenBriefDeskV1({ ...input, candidateHash: action.candidateHash })
      : situation.declineTtrpgOpenSituationDeskV1({ ...input, candidateHash: action.candidateHash })
    case 'repair-adoption': return action.panel === 'brief' ? brief.repairTtrpgOpenBriefDeskReceiptV1({ ...input, candidateHash: action.candidateHash })
      : situation.repairTtrpgOpenSituationDeskV1({ ...input, candidateHash: action.candidateHash })
    case 'recover': return action.panel === 'brief' ? brief.recoverTtrpgOpenBriefDeskCandidateV1(input) : situation.recoverTtrpgOpenSituationDeskV1(input)
    case 'cancel-prepared': return action.panel === 'brief' ? brief.cancelTtrpgOpenBriefDeskPreparedV1(input) : situation.cancelTtrpgOpenSituationDeskPreparedV1(input)
    case 'enable': return action.panel === 'situation' ? situation.enableTtrpgOpenSituationDeskV1({ ...input, submissionKey, templateKey: action.templateKey })
      : shared.enableTtrpgOpenPublicSituationDeskV1({ ...input, submissionKey, templateKey: action.templateKey })
    case 'repair-response': return action.panel === 'situation' ? situation.repairTtrpgOpenSituationDeskResponseV1(input) : shared.repairTtrpgOpenPublicSituationDeskResponseV1(input)
    case 'abandon-wait': return action.panel === 'situation' ? situation.abandonTtrpgOpenSituationDeskWaitV1({ ...input, decision: action.decision })
      : shared.abandonTtrpgOpenPublicSituationDeskWaitV1({ ...input, decision: action.decision })
    case 'finalize': return shared.finalizeTtrpgOpenPublicSituationDeskV1(input)
    case 'finish': return action.panel === 'brief' ? brief.finishTtrpgOpenBriefDeskV1({ ...input, epochKey: action.epochKey })
      : action.panel === 'situation' ? situation.finishTtrpgOpenSituationDeskV1(input) : shared.finishTtrpgOpenPublicSituationDeskV1(input)
    default: throw mcpUnavailable()
  }
}
