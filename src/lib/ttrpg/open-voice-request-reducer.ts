import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import type { ProductRuntimeState, ProductRuntimeEvent } from '../types'
import type { ProductRuntimeJsonObjectV1 } from '../product/runtime-values'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { assertTtrpgOpenVoiceReservationV1, assertTtrpgOpenVoiceCancellationV1, parseTtrpgOpenVoiceRequestV1,
  ttrpgOpenVoiceReservationPayloadV1, ttrpgOpenVoiceCancellationPayloadV1 } from './open-voice-request-contract'
import * as p from './open-contract-parse'

export function applyTtrpgOpenVoiceRequestEventV1(state: ProductRuntimeState, event: ProductRuntimeEvent, payload: ProductRuntimeJsonObjectV1): boolean {
  if (!['ttrpg.audio.voice.reserved', 'ttrpg.audio.voice.cancelled'].includes(event.type)) return false
  const runtime = parseTtrpgRuntimeStateV2(state.ttrpg)
  if (!runtime?.openRun || !runtime.authorization) p.fail(new SfForwardedCopy("/source_d95406819afc184730a9285b",'配音请求需要有效 open 团局'))
  if (event.type === 'ttrpg.audio.voice.reserved') {
    const row = parseTtrpgOpenVoiceRequestV1(payload.request)
    if (row.sourceRef.sessionKey !== runtime.sessionKey || row.sourceRef.sequence !== event.sequence || row.readEvidence.sequence !== event.baseSequence
      || row.readEvidence.stateHash !== event.baseStateHash || stable(payload) !== stable(ttrpgOpenVoiceReservationPayloadV1(row))) p.fail(new SfForwardedCopy("/source_9b1ab05407fc6b2fed540497",'配音预留与原正式请求或基线不一致'))
    assertTtrpgOpenVoiceReservationV1(runtime, row)
    runtime.openRun.voiceRequests = [...runtime.openRun.voiceRequests ?? [], row]
  } else {
    const intent = p.record(payload.intent, ['viewerKey', 'requestKey', 'decision'], new SfForwardedCopy2("/source_7f39f370f8979ef4c76867ba",'voice cancellation intent'))
    const viewerKey = p.key(intent.viewerKey, new SfForwardedCopy3("/source_06f1b9ff76316dd5e6a2ad81",'voice cancel viewer')), requestKey = p.key(intent.requestKey, new SfForwardedCopy3("/source_2cada3035fe5ec02eedb26d9",'voice cancel request'))
    const row = assertTtrpgOpenVoiceCancellationV1(runtime, requestKey, viewerKey)
    const next = { ...row, cancelledRef: parseTtrpgOpenSourceRefV1(payload.cancellationRef) }
    if (next.cancelledRef.sessionKey !== runtime.sessionKey || next.cancelledRef.sequence !== event.sequence
      || stable(payload) !== stable(ttrpgOpenVoiceCancellationPayloadV1(next, viewerKey))) p.fail(new SfForwardedCopy("/source_b15f43d703a1bee4675317d5",'配音取消与原准确请求不一致'))
    runtime.openRun.voiceRequests = runtime.openRun.voiceRequests!.map(old => old.requestKey === requestKey ? next : old)
  }
  const issuer = runtime.authorization.seats.find(s => s.viewerKey === (payload.intent as ProductRuntimeJsonObjectV1).viewerKey)
  if (event.actorKey !== issuer?.actorKey || event.targetKey !== null) p.fail(new SfForwardedCopy("/source_5f8858290839371a64964919",'配音事件发起席位不一致'))
  state.ttrpg = runtime; return true
}
