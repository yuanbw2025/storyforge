import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import * as consultation from '../ttrpg/open-consultation-desk'
import { loadTtrpgOpenConsultationStateV1, ttrpgOpenConsultationEnvelopeV1 } from '../ttrpg/open-human-consultation'
import { prepareTtrpgOpenClueShareV1, confirmTtrpgOpenClueShareV1 } from '../ttrpg/open-knowledge-share-desk'
import { readTtrpgOpenNarrativeMemoriesV1, recordTtrpgOpenDeskMemoryV1 } from '../ttrpg/open-memory-service'
import { readTtrpgWorldPatchDeskV1, exportTtrpgWorldPatchCandidateV1 } from '../ttrpg/open-world-patch-service'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertOpenViewCurrent, listMcpTtrpgOpenSeats, readSeat, tabletopCommitAuthority, type TtrpgOpenReview } from './ttrpg-open'

import { deskEvents, prepareDeskAction } from './ttrpg-desk-actions'

type Read = McpToolArguments['storyforge_ttrpg_open_desk_read']
type Export = McpToolArguments['storyforge_ttrpg_open_patch_export']
type Change = McpToolArguments['storyforge_ttrpg_open_desk_change']
type Address = Awaited<ReturnType<typeof readSeat>>['nativeInput']
type Action = Change['change']['kind']
export type DeskProof = Pick<Change, 'sessionId' | 'viewerKey' | 'role' | 'baseSequence' | 'baseStateHash'> & {
  commandId: string; action: Action
}
function stale(): never {
  throw new McpActionError('conflict', new ProjectCopyText('/source_d13f835358fb1509c453d095', 'The campaign panel, seat or session changed. Read it again.'))
}

// Only the native human-facing projections can cross this boundary. In particular,
// the loaded session, host context and native command envelope are not projections.
export async function panel(address: Address, request: Read): Promise<unknown> {
  if (request.panel !== 'world-patch' && (request.includeGmOnly || request.includePrivate)) throw mcpUnavailable()
  if (request.nativeRequestKey && !['common-oracle', 'entity-model', 'oracle-model', 'normalization-model'].includes(request.panel)) throw mcpUnavailable()
  const selected = request.nativeRequestKey ? { ...address, requestKey: request.nativeRequestKey } : address
  switch (request.panel) {
    case 'context-trace': {
      if (request.role !== 'player') throw mcpUnavailable()
      return (await import('../ttrpg/open-table-service')).readTtrpgOpenTableContextTraceV1(address)
    }
    case 'memories': return readTtrpgOpenNarrativeMemoriesV1(address)
    case 'brief': return (await import('../ttrpg/open-brief-service')).readTtrpgOpenBriefDeskV1(address)
    case 'situation': return (await import('../ttrpg/open-situation-desk-service')).readTtrpgOpenSituationDeskV1(address)
    case 'public-situation': return (await import('../ttrpg/open-public-situation-desk')).readTtrpgOpenPublicSituationDeskV1(address)
    case 'consultation': return consultation.readTtrpgOpenConsultationDeskV1(address)
    case 'common-oracle': return (await import('../ttrpg/open-common-oracle-desk')).readTtrpgOpenCommonOracleDeskV1(selected)
    case 'entity': return (await import('../ttrpg/open-entity-desk')).readTtrpgOpenEntityDeskV1(address)
    case 'facts': return (await import('../ttrpg/open-fact-desk')).readTtrpgOpenFactDeskV1(address)
    case 'identities': return (await import('../ttrpg/open-identity-knowledge-service')).readTtrpgOpenIdentityKnowledgeDeskV1(address)
    case 'sound': return (await import('../ttrpg/open-audio-service')).readTtrpgOpenAudioDeskV1(address)
    case 'voice': return (await import('../ttrpg/open-voice-request-service')).readTtrpgOpenVoiceRequestDeskV1(address)
    case 'oracle-model': return (await import('../ttrpg/open-semantic-model-desk')).readTtrpgOpenOracleModelDeskV1(selected)
    case 'normalization-model': return (await import('../ttrpg/open-semantic-model-desk')).readTtrpgOpenNormalizationModelDeskV1(selected)
    case 'entity-model': return (await import('../ttrpg/open-entity-model-desk')).readTtrpgOpenEntityModelDeskV1(selected)
    case 'world-patch': return readTtrpgWorldPatchDeskV1({ ...address, includePrivate: request.includePrivate === true, includeGmOnly: request.includeGmOnly === true })
  }
}

const eventType = {
  ...deskEvents,
  'start-consultation': 'ttrpg.open.epoch.started', 'close-consultation': 'ttrpg.open.epoch.closed',
  'record-memory': 'ttrpg.memory.recorded', consult: 'ttrpg.oracle.consulted', 'share-clue': 'ttrpg.open.knowledge.shared',
} as const

export async function prepareMcpDesk(owner: Owner, request: Read | Export | Change) {
  const { lobby, seat, nativeInput } = await readSeat(owner, request)
  if (!lobby.sessionZeroComplete) throw mcpUnavailable()
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: request.baseSequence, part: 'table' }
  const { baseSequence, baseStateHash, viewerKey, sessionId, role } = request
  if ('selectedFactKeys' in request) {
    // Only the seat's native projection can supply facts for local review.
    // Never reflect caller-supplied keys or facts outside that projection.
    const desk = await readTtrpgWorldPatchDeskV1({ ...nativeInput,
      includePrivate: request.includePrivate === true, includeGmOnly: request.includeGmOnly === true })
    if (!desk?.canExport) throw mcpUnavailable()
    if (desk.reviewBasisHash !== request.reviewBasisHash) stale()
    const keys = new Set(request.selectedFactKeys)
    const facts = desk.facts.filter(({ fact }) => keys.has(fact.factKey))
      .map(({ fact: { factKey, detail, audience, subjectRef, predicateKey, objectRef, canonicalValue } }) =>
        ({ factKey, detail, audience, subjectRef, predicateKey, objectRef, canonicalValue }))
    if (!facts.length || keys.size !== request.selectedFactKeys.length || keys.size !== facts.length) stale()
    review.worldPatch = { includePrivate: desk.includePrivate, includeGmOnly: desk.includeGmOnly,
      facts, pendingCount: desk.facts.length - facts.length }
    review.deskHash = await hashCanonicalValue({ basis: desk.reviewBasisHash, selection: review.worldPatch })
    await assertOpenViewCurrent(request, request.baseSequence)
    return { review, nativeInput }
  }
  if (!('change' in request)) {
    const projection = await panel(nativeInput, request)
    if (!projection) throw mcpUnavailable()
    const content = JSON.stringify(projection)
    review.deskHash = await hashCanonicalValue(content)
    review.text = JSON.stringify({ panel: request.panel, nativeRequestKey: request.nativeRequestKey,
      includePrivate: request.includePrivate === true, includeGmOnly: request.includeGmOnly === true }, null, 2)
    await assertOpenViewCurrent(request, request.baseSequence)
    return { review, nativeInput, content }
  }

  const { change } = request
  const submissionKey = 'mcp.' + (await hashCanonicalValue({ sessionId, viewerKey, role, requestKey: request.requestKey, baseStateHash })).slice(0, 56)
  let clue: Awaited<ReturnType<typeof prepareTtrpgOpenClueShareV1>> | undefined
  let planned: Awaited<ReturnType<typeof prepareDeskAction>> | undefined
  let commandId: string
  if (change.kind === 'record-memory') {
    const memories = await readTtrpgOpenNarrativeMemoriesV1(nativeInput)
    if (!memories?.canRecord) throw mcpUnavailable()
    commandId = 'memory.desk.' + submissionKey
    review.text = JSON.stringify(change, null, 2)
  } else if (change.kind === 'start-consultation' || change.kind === 'close-consultation' || change.kind === 'consult' || change.kind === 'share-clue') {
    const desk = await consultation.readTtrpgOpenConsultationDeskV1(nativeInput)
    if (!desk) throw mcpUnavailable()
    const purpose = { 'start-consultation': 'consultation.start', 'close-consultation': 'consultation.close',
      consult: 'consultation.oracle', 'share-clue': 'clue.share.review' }[change.kind]
    const state = await loadTtrpgOpenConsultationStateV1(nativeInput)
    commandId = (await ttrpgOpenConsultationEnvelopeV1(nativeInput, state, purpose, submissionKey)).commandId
    if (change.kind === 'share-clue') {
      const { actorKey, sourceKnowledgeKey, audience, recipientActorKeys } = change
      clue = await prepareTtrpgOpenClueShareV1({ ...nativeInput, actorKey, sourceKnowledgeKey, audience, recipientActorKeys, submissionKey })
      const { reviewKey: _nonce, ...display } = clue
      review.text = JSON.stringify({ ...change, display }, null, 2)
    } else {
      if (!(change.kind === 'consult' ? desk.canConsult : change.kind === 'start-consultation' ? desk.canStart : desk.canClose)) stale()
      review.text = JSON.stringify(change, null, 2)
    }
  } else {
    planned = await prepareDeskAction(nativeInput, change, submissionKey)
    commandId = planned.commandId
    review.text = JSON.stringify({ ...change, display: planned.display }, null, 2)
  }
  await assertOpenViewCurrent(request, baseSequence)
  const proof: DeskProof = { baseSequence, baseStateHash, viewerKey, sessionId, role, commandId, action: change.kind }
  review.deskHash = await hashCanonicalValue({ proof, text: review.text })
  return { review, nativeInput, submissionKey, proof, clue, planned }
}

export async function recoverMcpDesk(owner: Owner, proof: DeskProof) {
  const { sessionId, commandId, action, baseSequence, baseStateHash } = proof
  const seats = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!seats.seats.some(s => s.role === proof.role && s.viewerKey === proof.viewerKey && s.claimed && s.human)) throw mcpUnavailable()
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, commandId]).first()
  if (!event || event.projectId !== owner.scope.projectId || event.type !== eventType[action] || event.baseSequence !== baseSequence ||
    event.baseStateHash !== baseStateHash || event.sequence > seats.baseSequence) return
  return { action, sessionId, sequence: event.sequence, event: event.type, commandId, baseSequence: seats.baseSequence, baseStateHash: seats.baseStateHash }
}

export async function applyMcpDesk(owner: Owner, auth: McpAuthorization, request: Read | Export | Change, approved: TtrpgOpenReview,
  bind: (proof: DeskProof) => Promise<void>) {
  const { review, nativeInput, proof, submissionKey, clue, planned, content } = await prepareMcpDesk(owner, request)
  if (!review.deskHash || approved.deskHash !== review.deskHash || approved.name !== review.name || approved.title !== review.title ||
    approved.viewerKey !== review.viewerKey || approved.role !== review.role || approved.text !== review.text) stale()
  await assertWorkspaceCommitAuthority(auth)
  if ('selectedFactKeys' in request) {
    const { includePrivate, includeGmOnly, reviewBasisHash, selectedFactKeys } = request
    const exported = await exportTtrpgWorldPatchCandidateV1({ ...nativeInput, includePrivate, includeGmOnly, reviewBasisHash, selectedFactKeys })
    await assertOpenViewCurrent(request, request.baseSequence)
    return { filename: exported.filename, content: exported.content, reviewHash: exported.candidate.reviewHash }
  }
  if (!('change' in request)) return { filename: 'storyforge-table-' + request.panel + '.json', content: content!, reviewHash: review.deskHash }
  if (!proof || !submissionKey) throw mcpUnavailable()
  const { change, sessionId, baseSequence, baseStateHash } = request
  const assertSeat = tabletopCommitAuthority(owner, auth, sessionId)
  const assertCommit = async (session: Parameters<typeof assertSeat>[0]) => {
    const tx = Dexie.currentTransaction ?? undefined
    if (tx) guardMcpTransaction(auth, tx)
    await assertSeat(session, tx)
    // The native command passes its locked preimage both before and after writing the new head.
    if (session.runtimeHeadSequence !== baseSequence || session.runtimeHeadStateHash !== baseStateHash) stale()
  }
  await bind(proof)
  await assertOpenViewCurrent(request, baseSequence)
  const input = { ...nativeInput, submissionKey }
  switch (change.kind) {
    case 'record-memory': await recordTtrpgOpenDeskMemoryV1({ ...input, baseSequence, baseStateHash, draft: change.draft }, assertCommit); break
    case 'start-consultation': await consultation.startTtrpgOpenConsultationDeskV1({ ...input, decision: 'start-this-consultation-and-sharing' }, assertCommit); break
    case 'close-consultation': await consultation.closeTtrpgOpenConsultationDeskV1(input, assertCommit); break
    case 'consult': await consultation.consultTtrpgOpenConsultationDeskV1({ ...input, question: change.question, oracleKey: change.oracleKey,
      likelihoodTierKey: change.likelihoodTierKey }, assertCommit); break
    case 'share-clue': {
      if (!clue) throw mcpUnavailable()
      await confirmTtrpgOpenClueShareV1({ ...nativeInput, review: clue, decision: 'share-this-exact-clue-with-these-recipients' }, assertCommit)
      break
    }
    default:
      if (!planned) throw mcpUnavailable()
      await planned.commit(assertCommit)
  }
  const result = await recoverMcpDesk(await readAuthorizedWorkspace(auth), proof)
  if (!result) stale()
  return { result }
}
