import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { parseTtrpgOpenConfirmedVoiceReadingV1, type TtrpgOpenConfirmedVoiceReadingV1 } from './open-voice-confirmed-reading-contract'
import type { ExactRunArtifactIdentityV1 } from '../types'
/** Persistent human intent and cumulative reservations. This journal grants no
 * model invocation, candidate adoption, playback, or mechanical game action. */
import type { TtrpgRuntimeStateV2 } from './open-runtime-contract'
import type { TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenVoiceScriptV1, type TtrpgOpenVoiceScriptV1 } from './open-voice-script-contract'
import { createTtrpgOpenVoiceScriptV1, ttrpgOpenAudioNarrationV1 } from './open-audio-contract'
import { assertTtrpgOpenHumanHostV1 } from './open-authorization'
import { TTRPG_AUDIO_MAX_REQUEST_CHARACTERS_V1, TTRPG_AUDIO_MAX_REQUESTS_PER_WORLD_TURN_V1,
  TTRPG_AUDIO_MAX_VOICE_CHARACTERS_PER_WORLD_TURN_V1 } from './open-audio-runtime'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import * as p from './open-contract-parse'

export const TTRPG_OPEN_VOICE_RESERVE_DECISION_V1 = 'reserve-this-original-voice-part' as const
export const TTRPG_OPEN_VOICE_CANCEL_DECISION_V1 = 'cancel-this-unsent-voice-request' as const
export const TTRPG_OPEN_VOICE_REQUEST_STEP_V1 = 'ttrpg.open.voice-request' as const
export interface TtrpgOpenVoiceRequestV1 {
  schema: 'storyforge.ttrpg-open-voice-request'; version: 1
  sourceRef: TtrpgOpenSourceRefV1; requestKey: string; submissionKey: string; preparationKey: string; worldTurn: number
  readEvidence: { sequence: number; stateHash: string }
  script: TtrpgOpenVoiceScriptV1; scriptHash: string; textHash: string
  part: { textOffset: number; textLength: number; textHash: string }
  /** Optional historical extension; absence preserves every legacy input byte. */
  reading?: TtrpgOpenConfirmedVoiceReadingV1
  runContractHash: string; inputArtifactHash: string; artifactRefs: ExactRunArtifactIdentityV1[]; cancelledRef: TtrpgOpenSourceRefV1 | null
}
export function parseTtrpgOpenVoicePartV1(value: unknown, text: string): TtrpgOpenVoiceRequestV1['part'] {
  const r = p.record(value, ['textOffset', 'textLength', 'textHash'], new SfForwardedCopy2("/source_7660b7825008a654a4ee4a6f",'voice exact part'))
  const part = { textOffset: p.integer(r.textOffset, new SfForwardedCopy2("/source_96c7a5fb15cdb84ad56ddae7",'voice offset'), 0, text.length),
    textLength: p.integer(r.textLength, new SfForwardedCopy2("/source_1800ec9218884eef06ced9b2",'voice length'), 1, TTRPG_AUDIO_MAX_REQUEST_CHARACTERS_V1), textHash: p.hash(r.textHash, new SfForwardedCopy2("/source_9b01ceb3f7b76e9fa4cecc2d",'voice part hash')) }
  const end = part.textOffset + part.textLength
  const bisectsSurrogate = (offset: number) => offset > 0 && offset < text.length && /[\uD800-\uDBFF]/.test(text[offset - 1]) && /[\uDC00-\uDFFF]/.test(text[offset])
  if (end > text.length || bisectsSurrogate(part.textOffset) || bisectsSurrogate(end) || !text.slice(part.textOffset, end).trim()) p.fail(new SfForwardedCopy("/source_68cf532bff7aea94c594940b",'朗读片段须是完整原文范围，不能越界、拆开 UTF-16 字符或只含空白'))
  return part
}
export function parseTtrpgOpenVoiceRequestV1(value: unknown): TtrpgOpenVoiceRequestV1 {
  const original = p.object(value, new SfForwardedCopy2("/source_486f4ef77a7abe9439efe218",'voice request'))
  const r = p.record(value, ['schema', 'version', 'sourceRef', 'requestKey', 'submissionKey', 'preparationKey', 'worldTurn', 'readEvidence', 'script', 'scriptHash', 'textHash', 'part', 'runContractHash', 'inputArtifactHash', 'artifactRefs', 'cancelledRef', ...(Object.prototype.hasOwnProperty.call(original, 'reading') ? ['reading'] : [])], new SfForwardedCopy2("/source_486f4ef77a7abe9439efe218",'voice request'))
  const script = parseTtrpgOpenVoiceScriptV1(r.script), sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef)
  const e = p.record(r.readEvidence, ['sequence', 'stateHash'], new SfForwardedCopy2("/source_7bad679a00ffbb1cd836afe4",'voice read evidence'))
  const readEvidence = { sequence: p.integer(e.sequence, new SfForwardedCopy2("/source_1eafcfcca7bacd798fb1832b",'voice read sequence'), 0), stateHash: p.hash(e.stateHash, new SfForwardedCopy2("/source_5eb54327b7e0d5df2ba8cabd",'voice read hash')) }
  const artifactRefs = p.list(r.artifactRefs, new SfForwardedCopy4("/source_b60c2f968be96d82a09dc302",'voice input roots'), value => {
    const a = p.record(value, ['artifactKind', 'contentHash'], new SfForwardedCopy2("/source_9e85903177887fa11a3dbeff",'voice input root'))
    return { artifactKind: p.literal(a.artifactKind, 'source-snapshot', new SfForwardedCopy2("/source_9588a7346b7ca60f4ac1ee49",'voice input kind')), contentHash: p.hash(a.contentHash, new SfForwardedCopy2("/source_b1b4aae5854081c9b68a7d8c",'voice input root hash')) }
  }, 1, 1)
  if (artifactRefs[0].contentHash !== r.inputArtifactHash) p.fail(new SfForwardedCopy("/source_436acf991e9482e0124993d5",'配音输入工件与保留引用不一致'))
  const cancelledRef = p.nullable(r.cancelledRef, parseTtrpgOpenSourceRefV1, new SfForwardedCopy4("/source_01a6d10418caa3b895e33c02",'voice cancellation ref'))
  if (sourceRef.sessionKey !== script.sessionKey || sourceRef.sequence !== readEvidence.sequence + 1
    || cancelledRef && (cancelledRef.sessionKey !== sourceRef.sessionKey || cancelledRef.sequence <= sourceRef.sequence)) p.fail(new SfForwardedCopy("/source_7e0bfcb98c972ae96d4f75fe",'配音请求或取消缺少原准确事件位置'))
  const part = parseTtrpgOpenVoicePartV1(r.part, script.text)
  const reading = Object.prototype.hasOwnProperty.call(original, 'reading') ? parseTtrpgOpenConfirmedVoiceReadingV1(r.reading, script.text.slice(part.textOffset, part.textOffset + part.textLength), part.textHash) : undefined
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-voice-request', new SfForwardedCopy2("/source_62f9eabba42d78e9e661a64d",'voice request schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_e89e907be75f78b58a7e4417",'voice request version')),
    sourceRef, requestKey: p.key(r.requestKey, new SfForwardedCopy3("/source_8ad956681d46af3140405b96",'voice request key')), submissionKey: p.key(r.submissionKey, new SfForwardedCopy3("/source_f297300cc41cf1c17e45198e",'voice submission')), preparationKey: p.key(r.preparationKey, new SfForwardedCopy3("/source_83a6d40f3c8cac780c793af3",'voice original preparation')),
    worldTurn: p.integer(r.worldTurn, new SfForwardedCopy2("/source_ad1f19f444f7843fd3b1b08c",'voice request world turn'), 0), readEvidence, script,
    scriptHash: p.hash(r.scriptHash, new SfForwardedCopy2("/source_ee693cfc7b7fdf150b1a4e39",'voice script hash')), textHash: p.hash(r.textHash, new SfForwardedCopy2("/source_b326e3d40839ad2fc35ea391",'voice text hash')), part, ...(reading === undefined ? {} : { reading }),
    runContractHash: p.hash(r.runContractHash, new SfForwardedCopy2("/source_1025d64e34a9858b43a3c133",'voice original run hash')), inputArtifactHash: p.hash(r.inputArtifactHash, new SfForwardedCopy2("/source_354e79d2849d60e1c0fe9748",'voice input artifact hash')), artifactRefs, cancelledRef }
}
export function ttrpgOpenVoiceRequestInputV1(row: TtrpgOpenVoiceRequestV1) {
  return { schema: 'storyforge.ttrpg-open-voice-intent', version: 1, requestKey: row.requestKey, submissionKey: row.submissionKey, preparationKey: row.preparationKey,
    worldTurn: row.worldTurn, readEvidence: row.readEvidence, script: row.script, scriptHash: row.scriptHash, textHash: row.textHash, part: row.part, ...(row.reading === undefined ? {} : { reading: row.reading }) }
}
export function ttrpgOpenVoiceReservationPayloadV1(raw: TtrpgOpenVoiceRequestV1) {
  const request = { ...raw, cancelledRef: null }
  return { request, intent: { viewerKey: request.script.scope.issuerViewerKey, submissionKey: request.submissionKey,
    requestKey: request.requestKey, runContractHash: request.runContractHash, inputArtifactHash: request.inputArtifactHash, decision: TTRPG_OPEN_VOICE_RESERVE_DECISION_V1 } }
}
export function ttrpgOpenVoiceCancellationPayloadV1(row: TtrpgOpenVoiceRequestV1, viewerKey: string) {
  return { requestRef: row.sourceRef, cancellationRef: row.cancelledRef,
    intent: { viewerKey, requestKey: row.requestKey, decision: TTRPG_OPEN_VOICE_CANCEL_DECISION_V1 } }
}
/** Every reservation consumes the original turn budget, including cancelled
 * intent. Refresh, a new Run, or a branch cannot reset that history. */
export function ttrpgOpenVoiceBudgetV1(runtime: TtrpgRuntimeStateV2, worldTurn: number) {
  const rows = (runtime.openRun?.voiceRequests ?? []).filter(row => row.worldTurn === worldTurn)
  return { requests: rows.length, characters: rows.reduce((n, row) => n + row.part.textLength, 0),
    maximumRequests: TTRPG_AUDIO_MAX_REQUESTS_PER_WORLD_TURN_V1, maximumCharacters: TTRPG_AUDIO_MAX_VOICE_CHARACTERS_PER_WORLD_TURN_V1 }
}
export function assertTtrpgOpenVoiceReservationV1(runtime: TtrpgRuntimeStateV2, row: TtrpgOpenVoiceRequestV1) {
  if (!runtime.openRun || row.sourceRef.sessionKey !== runtime.sessionKey || row.cancelledRef !== null
    || row.worldTurn !== runtime.openRun.worldTime.worldTurn) p.fail(new SfForwardedCopy("/source_ce798da038e0eb5dc9a110b8",'配音预留必须属于本团当前轮次'))
  const current = createTtrpgOpenVoiceScriptV1({ runtime, runtimeSourceHash: row.script.runtimeSourceHash, viewerKey: row.script.scope.issuerViewerKey,
    narrationSourceRef: row.script.narrationSourceRef, audience: row.script.scope.audience, privateActorKey: row.script.scope.privateActorKey })
  if (stable(current) !== stable(row.script) || runtime.openRun.voiceRequests?.some(old => old.requestKey === row.requestKey
    || old.sourceRef.sessionKey === row.sourceRef.sessionKey && old.submissionKey === row.submissionKey)) p.fail(new SfForwardedCopy("/source_b3a0eba4d67e750dbc7622df",'原文字、接收者已变化，或原配音请求已存在'))
  const budget = ttrpgOpenVoiceBudgetV1(runtime, row.worldTurn)
  if (budget.requests >= budget.maximumRequests || budget.characters + row.part.textLength > budget.maximumCharacters) p.fail(new SfForwardedCopy("/source_55a127301d061f4ad3eb79cc",'本世界轮配音累计预算已用尽；取消或重建不能返还额度'))
}
export function assertTtrpgOpenVoiceCancellationV1(runtime: TtrpgRuntimeStateV2, requestKey: string, viewerKey: string) {
  if (!runtime.authorization) p.fail(new SfForwardedCopy("/source_40fe4aa610107cc19ca584ce",'配音取消需要当前真人主持'))
  assertTtrpgOpenHumanHostV1(runtime.authorization, viewerKey)
  const row = runtime.openRun?.voiceRequests?.find(row => row.requestKey === requestKey)
  if (!row || row.sourceRef.sessionKey !== runtime.sessionKey || row.script.scope.issuerViewerKey !== viewerKey || row.cancelledRef) p.fail(new SfForwardedCopy("/source_70ba0923ec9abc714c52dedd",'只能取消本人尚未发送的原本团请求；祖先或导入历史不授予执行权'))
  return row
}
export function assertTtrpgOpenVoiceJournalV1(runtime: TtrpgRuntimeStateV2) {
  const seen = new Set<string>(), sources = new Set<string>(), budgets = new Map<number, { requests: number; characters: number }>()
  for (const row of runtime.openRun?.voiceRequests ?? []) {
    const ref = row.sourceRef
    if (seen.has(row.requestKey) || sources.has(stable(ref)) || row.worldTurn > runtime.openRun!.worldTime.worldTurn) p.fail(new SfForwardedCopy("/source_6a060e79358ed14779652baf",'配音请求身份、事件或轮次不一致'))
    seen.add(row.requestKey); sources.add(stable(ref))
    const narration = ttrpgOpenAudioNarrationV1(runtime, row.script.narrationSourceRef)
    if (row.script.text !== narration.narration.paragraphs.map(p => p.text).join('\n\n') || stable(row.script.narrationBinding) !== stable(narration.binding)) p.fail(new SfForwardedCopy("/source_c572d742c28f083d2cd4e04a",'配音历史必须保留原已确认全文'))
    if (ref.sessionKey !== runtime.sessionKey && !runtime.branchLineage?.ancestors.some(a => a.sessionKey === ref.sessionKey && a.throughSequence >= (row.cancelledRef?.sequence ?? ref.sequence)
      && a.snapshot.openRun?.voiceRequests?.some(old => stable(old) === stable(row)))) p.fail(new SfForwardedCopy("/source_3927292c7d0c27f2d9165a48",'配音请求缺少准确祖先切点'))
    const budget = budgets.get(row.worldTurn) ?? { requests: 0, characters: 0 }
    budget.requests++; budget.characters += row.part.textLength; budgets.set(row.worldTurn, budget)
    if (budget.requests > TTRPG_AUDIO_MAX_REQUESTS_PER_WORLD_TURN_V1 || budget.characters > TTRPG_AUDIO_MAX_VOICE_CHARACTERS_PER_WORLD_TURN_V1) p.fail(new SfForwardedCopy("/source_8fa2cbc7cc38dced353b6b70",'配音累计预留超过原世界轮预算'))
  }
}
