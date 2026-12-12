import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import type { ProductRuntimeEvent,ProductRuntimeState } from '../types'
import type { ProductRuntimeJsonObjectV1 } from '../product/runtime-values'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { createTtrpgOpenTableMessageV1,parseTtrpgOpenTableMessageRequestV1,parseTtrpgOpenTableMessageV1 } from './open-table-conversation'
import * as p from './open-contract-parse'
export function applyTtrpgOpenTableMessageEventV1(state: ProductRuntimeState,event: ProductRuntimeEvent,payload: ProductRuntimeJsonObjectV1): boolean {
  if (event.type !== 'ttrpg.open.table-message.posted') return false
  p.exact(payload,['message','intent'],new SfForwardedCopy2("/source_5c11e050ffc73125d9c23581",'table message payload'))
  const runtime = parseTtrpgRuntimeStateV2(state.ttrpg)
  if (!runtime?.openRun || !runtime.authorization || !runtime.product.sessionZero.completed) p.fail(new SfForwardedCopy("/source_c8ca5caa0b72f2e964b325e6",'讨论需要实际开团授权'))
  const intent = p.record(payload.intent,['viewerKey','submissionKey','request'],new SfForwardedCopy2("/source_dcc295655b409979a4d43272",'table message intent')),message = parseTtrpgOpenTableMessageV1(payload.message)
  p.key(intent.submissionKey,new SfForwardedCopy3("/source_50d29362bcbaacfa3e7c4a28",'message submission'))
  const expected = createTtrpgOpenTableMessageV1({ authorization: runtime.authorization,viewerKey: p.key(intent.viewerKey,new SfForwardedCopy3("/source_5b6b5acd9f4f16a3c1601e09",'message viewer')),
    request: parseTtrpgOpenTableMessageRequestV1(intent.request),messages: runtime.openRun.tableMessages ?? [],messageKey: message.messageKey,
    sourceRef: { sessionKey: runtime.sessionKey,sequence: event.sequence } })
  if (stable(expected) !== stable(message) || event.actorKey !== message.authorActorKey || event.targetKey !== null) p.fail(new SfForwardedCopy("/source_a730605e992e666052fcab56",'讨论作者、回复范围或真实事件来源不一致'))
  runtime.openRun.tableMessages = [...(runtime.openRun.tableMessages ?? []),message];state.ttrpg = runtime
  return true
}
