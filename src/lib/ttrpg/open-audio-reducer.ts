import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import type { ProductRuntimeState, ProductRuntimeEvent } from '../types'
import type { ProductRuntimeJsonObjectV1 } from '../product/runtime-values'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { createTtrpgOpenAudioReceipt, parseTtrpgOpenAudioReceipt, parseTtrpgOpenAudioRequest } from './open-audio-receipt'
import { parseTtrpgOpenGeneratedAudioOriginV1 } from './open-generated-audio-contract'
import * as p from './open-contract-parse'

export function applyTtrpgOpenAudioEventV1(state: ProductRuntimeState, event: ProductRuntimeEvent, payload: ProductRuntimeJsonObjectV1): boolean {
  if (event.type !== 'ttrpg.audio.cue.applied') return false
  p.exact(payload, ['receipt', 'intent'], new SfForwardedCopy2("/source_ad8a6d325f878025ebe35d79",'audio event payload'))
  const receipt = parseTtrpgOpenAudioReceipt(payload.receipt)
  const intent = p.record(payload.intent, ['viewerKey', 'submissionKey', 'request', 'asset', 'decision', ...(receipt.version === 2 ? ['generated'] : [])], new SfForwardedCopy2("/source_c44d09463f84edc870e05012",'audio intent'))
  p.literal(intent.decision, 'confirm-this-audio-and-audience', new SfForwardedCopy2("/source_5de1d53732d5ef5949866e8e",'audio explicit decision'))
  p.key(intent.submissionKey, new SfForwardedCopy3("/source_54d95f4e33672a9e946328fa",'audio control submission'))
  const runtime = parseTtrpgRuntimeStateV2(state.ttrpg)
  if (!runtime?.authorization || !runtime.openRun) p.fail(new SfForwardedCopy("/source_affaf2af6f5e64055f58e85d",'正式音频仅适用于有效 open 团局'))
  const request = parseTtrpgOpenAudioRequest(intent.request)
  const viewerKey = p.key(intent.viewerKey, new SfForwardedCopy3("/source_3d54980a40d1361ade31ad16",'audio actual host')), seat = runtime.authorization.seats.find(row => row.viewerKey === viewerKey)
  const expected = createTtrpgOpenAudioReceipt({ runtime, runtimeSourceHash: receipt.runtimeSourceHash, viewerKey, request,
    ...(receipt.version === 2 ? {generated: parseTtrpgOpenGeneratedAudioOriginV1(intent.generated)} : {}),
    asset: receipt.asset, sequence: event.sequence, commandId: event.commandId!, submissionKey: p.key(intent.submissionKey, new SfForwardedCopy3("/source_56069d5f67a75542d9609acc",'audio submission')) })
  if (!seat || event.actorKey !== seat.actorKey || event.targetKey !== request.privateActorKey || stable(intent.asset) !== stable(receipt.asset)
    || stable(expected) !== stable(receipt)) p.fail(new SfForwardedCopy("/source_4c2a774546f277ba514c7b1b",'音频事件与真实本人、来源或原请求不一致'))
  runtime.openRun.audioReceipts = [...(runtime.openRun.audioReceipts ?? []), receipt]; state.ttrpg = runtime
  return true
}
