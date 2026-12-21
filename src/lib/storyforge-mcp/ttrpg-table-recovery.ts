import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { recoverTtrpgOpenTableGatesV1, recoverTtrpgOpenTableResponseV1, repairTtrpgOpenTableHumanNarrationV1,
  repairTtrpgOpenTableIntentV1, repairTtrpgOpenTableModelNarrationV1 } from '../ttrpg/open-table-service'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertOpenViewCurrent, listMcpTtrpgOpenSeats, readMcpTtrpgOpenTable, tabletopRunCommitAuthority, type TtrpgOpenReview } from './ttrpg-open'

type Args = McpToolArguments['storyforge_ttrpg_open_table_recover']
function stale(): never {
  throw new McpActionError('conflict', new ProjectCopyText('/source_c5888f64814334fff594e9f7', 'Reopen the current seat’s pending repairs and select the exact original.'))
}

// A run ID or a candidate digest is not authority. Only an entry returned by this
// exact human-facing table projection is eligible for the corresponding repair.
export async function prepareMcpTableRepair(owner: Owner, args: Args) {
  const { projection, review } = await readMcpTtrpgOpenTable(owner, args)
  const player = 'player' in projection ? projection.player : undefined
  const view = 'host' in projection ? projection.host : player
  if (!view) throw mcpUnavailable()
  const { repair } = args
  const proof = view.gateRecovery?.proof
  let entry: unknown
  if ('operationKey' in repair) {
    if (repair.kind === 'gates') {
      if (!view.gateRecovery?.canAttempt || !proof || view.operation?.operationKey !== repair.operationKey) stale()
      entry = proof
    } else {
      if (!view.humanNarrationRepairs.includes(repair.operationKey)) stale()
      entry = repair.operationKey
    }
  } else {
    if (!player) throw mcpUnavailable()
    const original = (r: { runId: number; requestKey: string }) => r.runId === repair.runId && r.requestKey === repair.nativeRequestKey
    entry = repair.kind === 'response' ? player.candidateRecoveries.find(original)
      : (repair.kind === 'intent' ? player.semanticIntentRepairs : player.modelNarrationRepairs)
        .find(r => original(r) && r.candidateHash === repair.candidateHash)
    if (!entry) stale()
  }
  review.text = JSON.stringify({ repair, entry }, null, 2)
  review.deskHash = await hashCanonicalValue({ review, state: args.baseStateHash })
  return { review, proof }
}

export async function applyMcpTableRepair(owner: Owner, auth: McpAuthorization, args: Args, approved: TtrpgOpenReview) {
  const { review, proof } = await prepareMcpTableRepair(owner, args)
  if (approved.deskHash !== review.deskHash || review.text !== approved.text || review.viewerKey !== approved.viewerKey ||
    review.role !== approved.role || review.name !== approved.name || review.title !== approved.title) stale()
  const { sessionId, viewerKey, repair, baseSequence, baseStateHash } = args
  const authority = tabletopRunCommitAuthority(owner, auth, sessionId)
  const address = { sessionId, viewerKey, scope: owner.scope, assertRunCommit: authority.assertRunCommit }
  await authority.assertRunCommit()
  await assertOpenViewCurrent(args, baseSequence)
  let candidateHash: string | undefined, status: string | undefined
  if ('operationKey' in repair) {
    const input = { ...address, operationKey: repair.operationKey }
    if (repair.kind === 'gates') {
      if (!proof) stale()
      const result = await recoverTtrpgOpenTableGatesV1({ ...input, proof }, {
        expectedHead: { sequence: baseSequence, stateHash: baseStateHash }, assertCurrent: authority.assertCurrent })
      status = result.status
    } else await repairTtrpgOpenTableHumanNarrationV1(input)
  } else {
    const input = { ...address, runId: repair.runId, requestKey: repair.nativeRequestKey }
    if (repair.kind === 'response') candidateHash = (await recoverTtrpgOpenTableResponseV1(input)).candidateHash
    else if (repair.kind === 'intent') await repairTtrpgOpenTableIntentV1({ ...input, candidateHash: repair.candidateHash })
    else await repairTtrpgOpenTableModelNarrationV1({ ...input, candidateHash: repair.candidateHash })
  }
  const current = await readAuthorizedWorkspace(auth)
  const { baseSequence: sequence, baseStateHash: stateHash } = await listMcpTtrpgOpenSeats(current, sessionId)
  const { projection } = await readMcpTtrpgOpenTable(current, { ...args, baseSequence: sequence, baseStateHash: stateHash })
  const player = 'player' in projection ? projection.player : undefined
  const view = 'host' in projection ? projection.host : player
  if (!view) stale()
  if ('operationKey' in repair) {
    if (repair.kind === 'human-narration' ? view.humanNarrationRepairs.includes(repair.operationKey) : sequence <= baseSequence) stale()
  } else {
    if (!player) stale()
    const pending = repair.kind === 'response' ? player.candidateRecoveries
      : repair.kind === 'intent' ? player.semanticIntentRepairs : player.modelNarrationRepairs
    if (pending.some(r => r.runId === repair.runId && r.requestKey === repair.nativeRequestKey)) stale()
  }
  return { sessionId, action: repair.kind, baseSequence: sequence, baseStateHash: stateHash, candidateHash, status }
}
