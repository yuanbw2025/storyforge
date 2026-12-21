import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** P10 audience/replay foundation. These pure envelopes do not authorize a model,
 * verify media bytes/licenses, append runtime events, or start playback.
 * The future formal owner must verify the original Session Zero and event lineage
 * before projecting retained envelopes. A parsed envelope is not that proof. */
import { assertTtrpgOpenHumanHostV1, parseTtrpgOpenAuthorizationV1, type TtrpgOpenAuthorizationV1 } from './open-authorization'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import { applyTtrpgAudioCueAppliedEventV1, createTtrpgAudioStateV1, parseTtrpgAudioCueAppliedEventV1,
  TTRPG_AUDIO_AUDIENCES_V1, TTRPG_AUDIO_CHANNELS_V1,
  type TtrpgAudioAudienceV1, type TtrpgAudioChannelV1, type TtrpgAudioCueAppliedEventV1, type TtrpgAudioProjectionV1 } from './open-audio-runtime'
import * as p from './open-contract-parse'
import { parseTtrpgOpenGeneratedVoiceTimeline, type TtrpgOpenGeneratedVoiceTimeline } from './open-voice-timeline-contract'

type Recipient = { seatKey: string; viewerKey: string; actorKey: string | null; role: 'gm' | 'player'; controller: 'human' | 'hybrid' | 'ai' }
export interface TtrpgOpenAudioScopeV1 {
  schema: 'storyforge.ttrpg-open-audio-scope'; version: 1
  authorizationRef: TtrpgOpenSourceRefV1
  issuerSeatKey: string; issuerViewerKey: string
  audience: TtrpgAudioAudienceV1; privateActorKey: string | null
  recipients: Recipient[]
}
export interface TtrpgOpenScopedAudioEventV1 {
  schema: 'storyforge.ttrpg-open-scoped-audio'; version: 1
  sourceRef: TtrpgOpenSourceRefV1; scope: TtrpgOpenAudioScopeV1; event: TtrpgAudioCueAppliedEventV1
}
export interface TtrpgOpenScopedAudioEventV2 extends Omit<TtrpgOpenScopedAudioEventV1, 'version'> {
  version: 2; generatedTimeline: TtrpgOpenGeneratedVoiceTimeline
}
export type TtrpgOpenScopedAudioEvent = TtrpgOpenScopedAudioEventV1 | TtrpgOpenScopedAudioEventV2
const EVENT_FIELDS = ['type', 'eventSequence', 'commandId', 'worldTurn', 'slotKey', 'channel', 'action',
  'fade', 'audience', 'targetRef', 'assetKey', 'fallbackText', 'voiceTimeline'] as const

export function parseTtrpgOpenAudioScopeV1(value: unknown): TtrpgOpenAudioScopeV1 {
  const r = p.record(value, ['schema', 'version', 'authorizationRef', 'issuerSeatKey', 'issuerViewerKey',
    'audience', 'privateActorKey', 'recipients'], new SfForwardedCopy2("/source_df649dc4af55d9b6aed71a29",'audio scope'))
  const audience = p.oneOf(r.audience, TTRPG_AUDIO_AUDIENCES_V1, new SfForwardedCopy2("/source_8aef580c41686e36b6a3ac9c",'audio audience'))
  const privateActorKey = p.nullable(r.privateActorKey, p.key, new SfForwardedCopy4("/source_35240cc02dfb0db63cf7b8fe",'private audio actor'))
  const issuerSeatKey = p.key(r.issuerSeatKey, new SfForwardedCopy3("/source_9217314acd58c8353cfc08c6",'audio issuer seat')), issuerViewerKey = p.key(r.issuerViewerKey, new SfForwardedCopy3("/source_009218e1d1e1fa31de7e77aa",'audio issuer viewer'))
  const recipients = p.list(r.recipients, new SfForwardedCopy4("/source_da4d48118a12e4aaf1614d06",'frozen audio recipients'), value => {
    const row = p.record(value, ['seatKey', 'viewerKey', 'actorKey', 'role', 'controller'], new SfForwardedCopy2("/source_32b471eb63e5be8d8ea7d6af",'audio recipient'))
    const role = p.oneOf(row.role, ['gm', 'player'], new SfForwardedCopy2("/source_b2b0f426d23da0a66fd606aa",'audio recipient role')), actorKey = p.nullable(row.actorKey, p.key, new SfForwardedCopy4("/source_b625f0984752802143ba6bd8",'audio recipient actor'))
    if ((role === 'player') !== (actorKey !== null)) p.fail(new SfForwardedCopy("/source_1070567feab54fc9c0055e99",'音频接收席位与角色不一致'))
    return { seatKey: p.key(row.seatKey, new SfForwardedCopy3("/source_ca58561e11ff63e606eb1c51",'audio recipient seat')), viewerKey: p.key(row.viewerKey, new SfForwardedCopy3("/source_996861ffef2c2bba8faa5ab3",'audio recipient viewer')), role, actorKey,
      controller: p.oneOf(row.controller, ['human', 'hybrid', 'ai'], new SfForwardedCopy2("/source_e9ce0d7c61ce279728bbdc20",'audio recipient controller')) }
  }, 1001, 1)
  p.unique(recipients.map(row => row.seatKey), new SfForwardedCopy2("/source_d42882d09812284ce8137f2b",'audio recipient seats'))
  p.unique(recipients.map(row => row.viewerKey), new SfForwardedCopy2("/source_de86bad411169e0070b9791e",'audio recipient viewers'))
  p.unique(recipients.filter(row => row.actorKey !== null).map(row => row.actorKey), new SfForwardedCopy2("/source_3ec1ffa884f4a5cbc79539b0",'audio recipient actors'))
  const issuer = recipients.find(row => row.seatKey === issuerSeatKey && row.viewerKey === issuerViewerKey)
  if (!issuer || issuer.controller === 'ai' || (audience === 'private') !== (privateActorKey !== null)
    || recipients.filter(row => row.role === 'gm').length > 1
    || audience === 'gm-only' && recipients.some(row => row.role !== 'gm')
    || audience === 'private' && (issuer.role !== 'gm' || !recipients.some(row => row.actorKey === privateActorKey)
      || recipients.some(row => row.role === 'player' && row.actorKey !== privateActorKey))) p.fail(new SfForwardedCopy("/source_e4ddbf7288e566972e6917eb",'音频原接收者、主持或私密目标不闭合'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-audio-scope', new SfForwardedCopy2("/source_1b80b772a182bc6fa2735449",'audio scope schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy2("/source_a2b3c65ffe770f7a3fbebe86",'audio scope version')), authorizationRef: parseTtrpgOpenSourceRefV1(r.authorizationRef),
    issuerSeatKey, issuerViewerKey, audience, privateActorKey, recipients }
}

/** Explicit human presentation authority; host fallback does not acquire GM secrets.
 * All player recipients, including AI seats, are frozen. Listening is human-only. */
export function createTtrpgOpenAudioScopeV1(input: {
  authorization: TtrpgOpenAuthorizationV1; viewerKey: string; audience: TtrpgAudioAudienceV1; privateActorKey: string | null
}): TtrpgOpenAudioScopeV1 {
  const authorization = parseTtrpgOpenAuthorizationV1(input.authorization)
  const issuer = assertTtrpgOpenHumanHostV1(authorization, p.key(input.viewerKey, new SfForwardedCopy3("/source_38b06903813cffafc67ec4f5",'audio issuer')))
  const audience = p.oneOf(input.audience, TTRPG_AUDIO_AUDIENCES_V1, new SfForwardedCopy2("/source_8aef580c41686e36b6a3ac9c",'audio audience'))
  const privateActorKey = p.nullable(input.privateActorKey, p.key, new SfForwardedCopy4("/source_6bdc764d5b20cc8d30f59b62",'audio private actor'))
  if ((audience === 'private') !== (privateActorKey !== null)) p.fail(new SfForwardedCopy("/source_b74aa7b2622a9f1de8653dcf",'仅私密音频可指定单个实际角色'))
  if (['gm-only', 'private'].includes(audience) && issuer.role !== 'gm') p.fail(new SfForwardedCopy("/source_fdf76753cd4d902d6c97d734",'私域音频必须由实际真人 GM 明确授权'))
  const players = authorization.seats.filter(row => row.role === 'player' && authorization.selectedActorKeys.includes(row.actorKey!))
  if (audience === 'private' && !players.some(row => row.actorKey === privateActorKey)) p.fail(new SfForwardedCopy("/source_d44e31b5140f1baf689f6a87",'私密音频目标不是活动角色'))
  const selected = authorization.seats.filter(row => row.role === 'gm'
    ? row.controller !== 'ai' && row.assignmentState === 'claimed'
    : audience !== 'gm-only' && (audience !== 'private' || row.actorKey === privateActorKey))
  if (selected.some(row => !row.consent.sessionLoggingAllowed)
    || audience === 'public' && selected.some(row => !row.consent.publicSharingAllowed)) p.fail(new SfForwardedCopy("/source_aa04ba1d2f6716cc0486d36d",'音频记录或公开分享缺少实际接收席位同意'))
  return parseTtrpgOpenAudioScopeV1({ schema: 'storyforge.ttrpg-open-audio-scope', version: 1,
    authorizationRef: authorization.sourceRef, issuerSeatKey: issuer.seatKey, issuerViewerKey: issuer.viewerKey,
    audience, privateActorKey, recipients: selected.map(({ seatKey, viewerKey, actorKey, role, controller }) => ({ seatKey, viewerKey, actorKey, role, controller }))
      .sort((a, b) => a.seatKey < b.seatKey ? -1 : a.seatKey > b.seatKey ? 1 : 0) })
}

export function parseTtrpgOpenScopedAudioEventV1(value: unknown): TtrpgOpenScopedAudioEventV1 {
  const r = p.record(value, ['schema', 'version', 'sourceRef', 'scope', 'event'], new SfForwardedCopy2("/source_25bbe17d37361cd6f611ee6b",'scoped audio'))
  const sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef), scope = parseTtrpgOpenAudioScopeV1(r.scope)
  const raw = p.record(r.event, EVENT_FIELDS, new SfForwardedCopy2("/source_1eba666efc572050d75991f3",'scoped audio event')), event = parseTtrpgAudioCueAppliedEventV1(raw)
  // The legacy parser intentionally tolerates old payloads; the new envelope is closed.
  p.nullable(raw.assetKey, p.key, new SfForwardedCopy4("/source_23b95f0126c8bb11c4e6a787",'scoped audio asset'))
  if (raw.voiceTimeline !== null) p.object(raw.voiceTimeline, new SfForwardedCopy2("/source_6cb383363a0d13c8d4230693",'scoped voice timeline'))
  if (sourceRef.sessionKey !== scope.authorizationRef.sessionKey || sourceRef.sequence <= scope.authorizationRef.sequence
    || sourceRef.sequence !== event.eventSequence || scope.audience !== event.audience
    || scope.audience === 'private' && scope.privateActorKey !== event.targetRef
    || event.channel !== 'voice' && raw.voiceTimeline !== null
    || event.action === 'stop' && (event.assetKey !== null || raw.voiceTimeline !== null)
    || event.channel === 'voice' && event.assetKey !== null && !event.voiceTimeline?.marks.length) p.fail(new SfForwardedCopy("/source_a57b73f8e92cb058324b1ac7",'音频事件与原授权、来源或受众不一致'))
  if (event.voiceTimeline) {
    const timeline = p.record(raw.voiceTimeline, ['granularity', 'marks', 'speakerVoiceId', 'styleKey', 'styleDegree'], new SfForwardedCopy2("/source_6cb383363a0d13c8d4230693",'scoped voice timeline'))
    p.list(timeline.marks, new SfForwardedCopy4("/source_6893d48a54e88a2397a5f8d6",'scoped voice marks'), mark => p.record(mark, ['textOffset', 'textLength', 'startMs', 'durationMs'], new SfForwardedCopy2("/source_d376c16af536420c1cfad878",'scoped voice mark')), 20000)
  }
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-scoped-audio', new SfForwardedCopy2("/source_e5b9614658d9d0c0b53db2df",'scoped audio schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy2("/source_9592585363c589710ad847fe",'scoped audio version')), sourceRef, scope, event }
}

/** Generated speech has a sample clock, never invented char/word marks. The
 * explicit outer version leaves the legacy event and parser bytes intact. */
export function parseTtrpgOpenScopedAudioEventV2(value: unknown): TtrpgOpenScopedAudioEventV2 {
  const r = p.record(value, ['schema','version','sourceRef','scope','event','generatedTimeline'], new SfForwardedCopy2("/source_1151a0c549481db77185cff2",'generated scoped audio'))
  const sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef), scope = parseTtrpgOpenAudioScopeV1(r.scope)
  const raw = p.record(r.event, EVENT_FIELDS, new SfForwardedCopy2("/source_72e363b3467dd3c260f8eff8",'generated audio event')), event = parseTtrpgAudioCueAppliedEventV1(raw)
  const generatedTimeline = parseTtrpgOpenGeneratedVoiceTimeline(r.generatedTimeline)
  if (event.channel !== 'voice' || event.action !== 'play' || raw.voiceTimeline !== null || event.assetKey === null
    || sourceRef.sessionKey !== scope.authorizationRef.sessionKey || sourceRef.sequence <= scope.authorizationRef.sequence
    || sourceRef.sequence !== event.eventSequence || scope.audience !== event.audience || scope.audience === 'public'
    || (scope.audience === 'private' ? scope.privateActorKey !== event.targetRef : event.targetRef !== 'audio.bus')
    || generatedTimeline.sourceTextLengthUtf16 !== event.fallbackText.length) p.fail(new SfForwardedCopy("/source_1b2b48b51451b5f026664b58",'生成音频事件与真实来源、样本时间轴或受众不一致'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-scoped-audio', new SfForwardedCopy2("/source_fcca4c9613cae5c536e443c0",'generated audio schema')),
    version: p.literal(r.version, 2, new SfForwardedCopy2("/source_8dd8c555ae3d5d059f9bb512",'generated audio version')), sourceRef, scope, event, generatedTimeline }
}
export function parseTtrpgOpenScopedAudioEvent(value: unknown): TtrpgOpenScopedAudioEvent {
  return value !== null && typeof value === 'object' && 'version' in value && value.version === 2
    ? parseTtrpgOpenScopedAudioEventV2(value) : parseTtrpgOpenScopedAudioEventV1(value)
}

/** Re-derive at commit using the actual historical authorization, not caller-stated recipients. */
export function assertTtrpgOpenAudioScopeAuthorityV1(scope: TtrpgOpenAudioScopeV1, authorization: TtrpgOpenAuthorizationV1): void {
  const checked = parseTtrpgOpenAudioScopeV1(scope), expected = createTtrpgOpenAudioScopeV1({ authorization,
    viewerKey: checked.issuerViewerKey, audience: checked.audience, privateActorKey: checked.privateActorKey })
  if (JSON.stringify(checked) !== JSON.stringify(expected)) p.fail(new SfForwardedCopy("/source_0d139243440dc2b57159beb0",'音频范围不是原实际开团授权的准确接收者'))
}

/** Filter before replay. Per-audience layers keep a private cue/stop from erasing
 * another listener's public track. Stopping the private overlay reveals the
 * still-playing common track; stopping an old slot cannot stop its replacement.
 * Input order is verified lineage order; local sequence numbers may restart in
 * a child session. No hidden counts, sequence numbers, or rejected rows escape. */
export interface TtrpgOpenAudioTransitionV1 {
  controlRef: TtrpgOpenSourceRefV1; channel: TtrpgAudioChannelV1; action: 'play' | 'stop'; fade: number
  fromSlotKey: string | null; toSlotKey: string | null
}
type ProjectionInput = {
  events: readonly TtrpgOpenScopedAudioEvent[]; authorization: TtrpgOpenAuthorizationV1
  reader: { kind: 'human'; viewerKey: string } | { kind: 'public' }
}
export interface TtrpgOpenScopedAudioProjection extends Omit<TtrpgAudioProjectionV1, 'channels'> {
  channels: { [K in TtrpgAudioChannelV1]: (NonNullable<TtrpgAudioProjectionV1['channels'][K]> & {generatedTimeline?: TtrpgOpenGeneratedVoiceTimeline}) | null }
}
export function projectTtrpgOpenScopedAudioV1(input: ProjectionInput): TtrpgOpenScopedAudioProjection { return replayScopedAudio(input).projection }
/** Latest actually audible changes only. A pure projection is not a media or playback grant. */
export function projectTtrpgOpenAudioTransitionsV1(input: ProjectionInput): TtrpgOpenAudioTransitionV1[] { return replayScopedAudio(input).transitions }
function replayScopedAudio(input: ProjectionInput) {
  const authorization = parseTtrpgOpenAuthorizationV1(input.authorization), reader = input.reader
  if (!Array.isArray(input.events) || input.events.length > 100000) p.fail(new SfForwardedCopy("/source_317b9b9c3cd6cecf9b2cc8c6",'音频回放事件必须是有界列表'))
  const seat = reader.kind === 'human' ? authorization.seats.find(row => row.viewerKey === reader.viewerKey
    && row.controller !== 'ai' && row.assignmentState === 'claimed') : undefined
  if (reader.kind === 'human' && !seat) p.fail(new SfForwardedCopy("/source_aa1ab7bfff057f71934c192b",'音频读取需要当前实际真人席位'))
  const layers = new Map<string, { state: ReturnType<typeof createTtrpgAudioStateV1>; order: Map<string, number>; generated: Map<TtrpgAudioChannelV1, TtrpgOpenGeneratedVoiceTimeline> }>()
  const transitions = new Map<TtrpgAudioChannelV1, TtrpgOpenAudioTransitionV1>()
  const selected = (channel: TtrpgAudioChannelV1) => {
    let cue: TtrpgOpenScopedAudioProjection['channels'][TtrpgAudioChannelV1] = null, order = -1
    for (const layer of layers.values()) if (layer.state.channels[channel] && (layer.order.get(channel) ?? -1) > order) {
      const original = layer.state.channels[channel]!, generatedTimeline = layer.generated.get(channel)
      cue = generatedTimeline ? {...original, generatedTimeline} : original; order = layer.order.get(channel) ?? -1
    }
    return cue
  }
  const seen = new Map<string, number>()
  for (const [index, raw] of input.events.entries()) {
    const row = parseTtrpgOpenScopedAudioEvent(raw), { scope, event, sourceRef } = row
    if (sourceRef.sequence <= (seen.get(sourceRef.sessionKey) ?? 0)) p.fail(new SfForwardedCopy("/source_c358777a1f30f319dc6520c1",'音频原事件来源重复或顺序倒退'))
    seen.set(sourceRef.sessionKey, sourceRef.sequence)
    const visible = scope.audience === 'public' || seat && scope.recipients.some(recipient => recipient.seatKey === seat.seatKey
      && recipient.viewerKey === seat.viewerKey && recipient.actorKey === seat.actorKey && recipient.role === seat.role && recipient.controller !== 'ai')
    if (reader.kind === 'public' ? scope.audience !== 'public' : !visible) continue
    const layerKey = scope.audience === 'private' ? `private:${scope.privateActorKey}` : scope.audience
    const layer = layers.get(layerKey) ?? { state: createTtrpgAudioStateV1(), order: new Map<string, number>(), generated: new Map<TtrpgAudioChannelV1, TtrpgOpenGeneratedVoiceTimeline>() }
    if (event.action === 'stop' && layer.state.channels[event.channel]?.slotKey !== event.slotKey) continue
    const beforeSlotKey = selected(event.channel)?.slotKey ?? null
    layer.state = applyTtrpgAudioCueAppliedEventV1(layer.state, { ...event, eventSequence: index + 1 })
    if (row.version === 2) layer.generated.set(event.channel, row.generatedTimeline)
    else layer.generated.delete(event.channel)
    layer.order.set(event.channel, index); layers.set(layerKey, layer)
    const after = selected(event.channel)
    if (beforeSlotKey !== (after?.slotKey ?? null)) transitions.set(event.channel, {
      controlRef: sourceRef, channel: event.channel, action: event.action, fade: event.fade,
      fromSlotKey: beforeSlotKey, toSlotKey: after?.slotKey ?? null,
    })
  }
  const channels: TtrpgOpenScopedAudioProjection['channels'] = createTtrpgAudioStateV1().channels
  for (const channel of TTRPG_AUDIO_CHANNELS_V1) channels[channel] = selected(channel)
  return { projection: { channels, visibleChannelCount: Object.values(channels).filter(Boolean).length },
    transitions: TTRPG_AUDIO_CHANNELS_V1.flatMap(channel => transitions.has(channel) ? [transitions.get(channel)!] : []) }
}
