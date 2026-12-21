import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { TTRPG_GENERATED_AUDIO_RIGHTS_V1 } from '../ttrpg/open-generated-audio-contract'
import { readTtrpgNarratorVoiceV1 } from '../ttrpg/narration-listening-preferences'
import * as sound from '../ttrpg/open-audio-service'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import { guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertOpenViewCurrent, listMcpTtrpgOpenSeats, readSeat, tabletopCommitAuthority, type TtrpgOpenReview } from './ttrpg-open'

type Args = McpToolArguments['storyforge_ttrpg_open_audio']
type Address = sound.TtrpgOpenAudioDeskInputV1
type Reading = Awaited<ReturnType<typeof sound.previewTtrpgOpenVoiceReadingV1>>
type Review = { kind: 'audio'; value: sound.TtrpgOpenAudioReviewV1 }
  | { kind: 'reading'; value: Reading; script: sound.TtrpgOpenVoiceScriptReviewV1 }
type Ticket = { identity: string; until: number; grant: Review }
export type AudioConsent = { file?: File; confirmed?: boolean }
const tickets = new WeakMap<AbortSignal, Map<string, Ticket>>()

function stale(): never {
  throw new McpActionError('conflict', new ProjectCopyText('/source_2a5d3fe41244824c0c383aa5', 'The seat, audio selection or review changed. Prepare the original again.'))
}
function retain(auth: McpAuthorization, identity: string, grant: Review) {
  const local = tickets.get(auth.signal) ?? new Map<string, Ticket>()
  if (!tickets.has(auth.signal)) {
    tickets.set(auth.signal, local)
    auth.signal.addEventListener('abort', () => { local.clear(); tickets.delete(auth.signal) }, { once: true })
  }
  for (const [key, saved] of local) if (saved.until <= Date.now() || (saved.identity === identity && saved.grant.kind === grant.kind)) local.delete(key)
  const ticket = crypto.randomUUID()
  const reviewDeadline = Date.now() + 10 * 60_000
  const until = auth.expiresAt === null ? reviewDeadline : Math.min(reviewDeadline, auth.expiresAt)
  local.set(ticket, { identity, until, grant })
  return { ticket, until }
}
function display<T extends { reviewKey: string }>(review: T) {
  const { reviewKey: _nonce, ...view } = review
  return view
}
async function scriptFor(address: Address, choice: Extract<Args['action'], { kind: 'script' | 'preview-reading' }>) {
  const { narrationSourceRef, audience, privateActorKey } = choice
  return sound.prepareTtrpgOpenVoiceScriptV1({ ...address, narrationSourceRef, audience, privateActorKey, decision: 'review-original-narration-for-voice' })
}

export async function prepareMcpAudio(owner: Owner, auth: McpAuthorization, args: Args) {
  const { lobby, seat, nativeInput } = await readSeat(owner, args)
  if (!lobby.sessionZeroComplete) throw mcpUnavailable()
  const { action, baseSequence, baseStateHash } = args
  const identity = await hashCanonicalValue({ ...nativeInput, baseSequence, baseStateHash })
  const submissionKey = 'mcp.' + (await hashCanonicalValue([identity, args.requestKey])).slice(0, 56)
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence, part: 'table' }
  let grant: Review | undefined
  let script: sound.TtrpgOpenVoiceScriptReviewV1 | undefined
  let details: unknown
  const voice = action.kind === 'prepare-voice' ? readTtrpgNarratorVoiceV1() : undefined
  if ('ticket' in action) {
    const stored = tickets.get(auth.signal)?.get(action.ticket)
    if (!stored || stored.identity !== identity || stored.until <= Date.now() ||
      (action.kind === 'confirm-audio') !== (stored.grant.kind === 'audio')) stale()
    grant = stored.grant
    details = display(grant.value)
  } else if (action.kind === 'play' || action.kind === 'stop') {
    const value = await sound.prepareTtrpgOpenRetainedAudioV1({ ...nativeInput, sourceRef: action.sourceRef, action: action.kind, submissionKey, fade: action.fade })
    grant = { kind: 'audio', value }
    details = display(value)
  } else if (action.kind === 'script' || action.kind === 'preview-reading') {
    script = await scriptFor(nativeInput, action)
    details = display(script)
  } else if (action.kind === 'prepare-upload') {
    const page = await sound.readTtrpgOpenAudioDeskV1(nativeInput)
    const ref = action.narrationSourceRef
    const cause = page.causes.find(c => c.sourceRef.sessionKey === ref.sessionKey && c.sourceRef.sequence === ref.sequence)
    if (!cause) throw mcpUnavailable()
    review.audio = 'upload'
    details = cause
  } else if (action.kind === 'listen-track') {
    const page = await sound.readTtrpgOpenAudioDeskV1(nativeInput)
    details = page.tracks.find(t => t.clipKey === action.clipKey && t.sourceRef.sessionKey === action.sourceRef.sessionKey && t.sourceRef.sequence === action.sourceRef.sequence)
    if (!details) throw mcpUnavailable()
    review.audio = 'listen-track'
  } else if ('nativeRequestKey' in action) {
    const page = await sound.readTtrpgOpenVoiceRequestDeskV1(nativeInput)
    details = page.requests.find(r => r.requestKey === action.nativeRequestKey)
    if (!details) throw mcpUnavailable()
    if (action.kind === 'accept') review.audio = 'listen-accept'
    if (action.kind === 'reject') review.audio = 'listen-reject'
    if (action.kind === 'audition') review.audio = 'audition'
    if (action.kind === 'prepare-generated') review.audio = 'usage-rights'
  }
  review.text = JSON.stringify({ action, voice, details }, null, 2)
  review.deskHash = await hashCanonicalValue([identity, review.text])
  await assertOpenViewCurrent(args, baseSequence)
  return { review, nativeInput, submissionKey, grant, identity, script, voice }
}

// Auditions are local, observed objects. Neither their bytes nor object URLs leave the author window.
export async function localMcpAudition(auth: McpAuthorization, args: Args, invalidate: () => void) {
  const { nativeInput } = await readSeat(await readAuthorizedWorkspace(auth), args)
  const { action } = args
  let blob: Blob
  let dispose = () => {}
  if (action.kind === 'listen-track') {
    blob = (await sound.readTtrpgOpenAudioClipV1({ ...nativeInput, sourceRef: action.sourceRef, expectedClipKey: action.clipKey })).blob
  } else if (action.kind === 'accept' || action.kind === 'reject' || action.kind === 'audition') {
    const audition = await sound.prepareTtrpgOpenVoiceAuditionV1({ ...nativeInput, requestKey: action.nativeRequestKey,
      candidateHash: action.candidateHash, decision: 'prepare-audition-for-this-original-voice-candidate' })
    const observer = sound.observeTtrpgOpenVoiceAuditionV1(audition, invalidate)
    dispose = () => observer.dispose()
    try { await observer.ready } catch (error) { dispose(); throw error }
    blob = audition.blob
  } else throw mcpUnavailable()
  try {
    await readSeat(await readAuthorizedWorkspace(auth), args)
    auth.signal.addEventListener('abort', invalidate, { once: true })
    return { blob, dispose: () => { auth.signal.removeEventListener('abort', invalidate); dispose() } }
  } catch (error) { dispose(); throw error }
}

export async function applyMcpAudio(owner: Owner, auth: McpAuthorization, args: Args, approved: TtrpgOpenReview, consent?: AudioConsent) {
  const { review, nativeInput, grant, identity, script, submissionKey, voice } = await prepareMcpAudio(owner, auth, args)
  if (review.deskHash !== approved.deskHash || review.text !== approved.text || review.audio !== approved.audio ||
    review.name !== approved.name || review.title !== approved.title || review.role !== approved.role || review.viewerKey !== approved.viewerKey) stale()
  if (review.audio && !consent?.confirmed) throw mcpUnavailable()
  const { action, sessionId, baseSequence, baseStateHash } = args
  const seat = tabletopCommitAuthority(owner, auth, sessionId)
  const assertCommit = async (session: Parameters<typeof seat>[0]) => {
    const tx = Dexie.currentTransaction ?? undefined
    if (tx) guardMcpTransaction(auth, tx)
    await seat(session, tx)
    if (session.runtimeHeadSequence !== baseSequence || session.runtimeHeadStateHash !== baseStateHash) stale()
  }
  await readSeat(await readAuthorizedWorkspace(auth), args)
  const execute = async (): Promise<unknown> => {
    if (grant?.kind === 'audio') {
      const saved = await sound.confirmTtrpgOpenAudioReviewV1({ ...nativeInput, review: grant.value, decision: 'confirm-this-audio-and-audience' }, assertCommit)
      return { ...saved, desk: await sound.readTtrpgOpenAudioDeskV1(nativeInput) }
    }
    if (grant?.kind === 'reading') return sound.reserveTtrpgOpenVoiceRequestV1({ ...nativeInput, review: grant.script, submissionKey,
      part: { textOffset: grant.value.part.textOffset, textLength: grant.value.part.textLength },
      readingConfirmation: { review: grant.value, decision: 'confirm-this-exact-local-voice-reading' }, decision: 'reserve-this-original-voice-part' }, assertCommit)
    if (action.kind === 'script' && script) return display(script)
    if (action.kind === 'preview-reading' && script) {
      const value = await sound.previewTtrpgOpenVoiceReadingV1({ ...nativeInput, sourceReview: script, part: action.part, overrides: action.overrides,
        decision: 'preview-this-original-voice-reading', signal: auth.signal })
      await readSeat(await readAuthorizedWorkspace(auth), args)
      return { ...retain(auth, identity, { kind: 'reading', value, script }), reading: display(value) }
    }
    if (action.kind === 'prepare-upload') {
      if (!consent?.file) throw mcpUnavailable()
      const { channel, audience, privateActorKey, narrationSourceRef, durationMs, license, source, fade } = action
      const desk = await sound.readTtrpgOpenAudioDeskV1(nativeInput)
      const cause = desk.causes.find(c => c.sourceRef.sessionKey === narrationSourceRef.sessionKey && c.sourceRef.sequence === narrationSourceRef.sequence)
      if (!cause) stale()
      const value = await sound.prepareTtrpgOpenAudioUploadV1({ ...nativeInput, file: consent.file, name: consent.file.name, license, source, durationMs,
        decision: 'prepare-this-file-for-reviewed-audio', request: { action: 'play', channel, audience, privateActorKey, narrationSourceRef,
          fade: channel === 'voice' ? 0 : fade, media: { kind: 'upload', submissionKey }, voiceTimeline: channel === 'voice' && durationMs ? {
            granularity: 'char', speakerVoiceId: 'voice.uploaded', styleKey: null, styleDegree: null,
            marks: [{ textOffset: 0, textLength: cause.text.length, startMs: 0, durationMs }] } : null } })
      await readSeat(await readAuthorizedWorkspace(auth), args)
      return { ...retain(auth, identity, { kind: 'audio', value }), review: display(value) }
    }
    if (action.kind === 'listen-track' || action.kind === 'audition') return { localPreview: true, listening: 'unproven' }
    if (!('nativeRequestKey' in action)) throw mcpUnavailable()
    const locator = { ...nativeInput, requestKey: action.nativeRequestKey }
    const job = async () => {
      const value = await sound.readTtrpgOpenLocalVoiceJobV1({ ...locator, signal: auth.signal })
      return { requestKey: value.requestKey, runId: value.runId, runState: value.runState, status: value.backend.status }
    }
    switch (action.kind) {
      case 'prepare-generated': {
        const prepared = await sound.prepareTtrpgOpenGeneratedAudioV1({ ...locator, candidateHash: action.candidateHash, name: action.name,
          source: action.source, license: action.license, rightsDeclaration: TTRPG_GENERATED_AUDIO_RIGHTS_V1, decision: 'prepare-this-original-generated-voice-for-session-use' })
        if (prepared.status === 'already-adopted') return prepared
        await readSeat(await readAuthorizedWorkspace(auth), args)
        return { ...retain(auth, identity, { kind: 'audio', value: prepared.review }), review: display(prepared.review) }
      }
      case 'recover-intent': await sound.recoverTtrpgOpenVoiceIntentV1({ ...locator, decision: 'verify-original-voice-intent-only' }); break
      case 'cancel-unsent': return sound.cancelTtrpgOpenVoiceRequestV1({ ...locator, decision: 'cancel-this-unsent-voice-request' }, assertCommit)
      case 'prepare-voice': await sound.prepareTtrpgOpenLocalVoiceExecutionV1({ ...locator, voice, decision: 'prepare-this-confirmed-local-voice-execution' }); break
      case 'generate': await sound.generateTtrpgOpenLocalVoiceV1({ ...locator, signal: auth.signal, decision: 'generate-this-original-confirmed-local-voice' }); return job()
      case 'stop-job': await sound.stopTtrpgOpenLocalVoiceJobV1({ ...locator, decision: 'stop-this-original-local-voice-execution' }); return job()
      case 'job': return job()
      case 'recover-raw': await sound.recoverTtrpgOpenLocalVoiceRawV1({ ...locator, signal: auth.signal, decision: 'recover-this-original-local-voice-raw-without-resending' }); break
      case 'candidate': return sound.readTtrpgOpenVoiceCandidateV1(locator)
      case 'prepare-candidate': return sound.prepareTtrpgOpenVoiceCandidateV1({ ...locator, decision: 'review-this-original-local-voice-result' })
      case 'rejection': return sound.readTtrpgOpenVoiceCandidateRejectionV1(locator)
      case 'adoption': return sound.readTtrpgOpenGeneratedAudioAdoptionV1(locator)
      case 'prepared-files': return sound.readTtrpgOpenPreparedGeneratedAudioV1({ ...locator, candidateHash: action.candidateHash })
      case 'quality': return sound.readTtrpgOpenVoiceCandidateReviewV1({ ...locator, candidateHash: action.candidateHash })
      case 'resume-review': return sound.resumeTtrpgOpenVoiceCandidateReviewV1({ ...locator, candidateHash: action.candidateHash,
        decision: 'resume-this-original-voice-review-without-inference' })
      case 'accept': return sound.acceptTtrpgOpenVoiceCandidateReviewV1({ ...locator, candidateHash: action.candidateHash,
        decision: 'accept-this-original-voice-candidate-for-review', listening: 'self-reported-original-listening', judgment: 'acceptable-to-me' })
      case 'reject': return sound.rejectTtrpgOpenVoiceCandidateReviewV1({ ...locator, candidateHash: action.candidateHash,
        decision: 'reject-this-original-voice-candidate-for-session-use', listening: 'self-reported-original-listening', judgment: 'not-acceptable-to-me', reason: action.reason })
    }
    return sound.readTtrpgOpenVoiceRequestDeskV1(nativeInput)
  }
  const actual = await execute()
  if ('ticket' in action) tickets.get(auth.signal)?.delete(action.ticket)
  const { seats, baseSequence: sequence, baseStateHash: stateHash } = await listMcpTtrpgOpenSeats(await readAuthorizedWorkspace(auth), sessionId)
  if (!seats.some(s => s.viewerKey === args.viewerKey && s.role === args.role && s.human && s.claimed)) throw mcpUnavailable()
  const content = JSON.stringify(actual ?? null)
  const ticket = actual && typeof actual === 'object' && 'ticket' in actual && typeof actual.ticket === 'string' ? actual.ticket : undefined
  return { content, ticket, sessionId, action: action.kind, baseSequence: sequence, baseStateHash: stateHash, reviewHash: await hashCanonicalValue(content) }
}
