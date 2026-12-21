import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgBoolean, avgEnum, avgHash, avgKey, avgList, avgNumber, avgProtocolBody, avgRecord, avgText, avgUnique } from './protocol-validation'
import { parseAvgConsumerV1, type AvgConsumerV1 } from './runtime-contract-v2'
import { parseAvgSoundChannelV1, type AvgSoundChannelV1 } from './sound-plan-contract'
import { parseAvgSoundPublisherLibrarySourceV2, type AvgSoundPublisherLibrarySourceV2 } from './sound-publisher-library'

/** Unverified locators in a frozen declaration. The real local producer must
 * prove the original archive/member bytes and included licence separately. */
export interface AvgSoundLibrarySourceV1 {
  sourceKey: string; publisherPage: string; license: 'CC0-1.0'
  archiveHash: string; memberPath: string; memberHash: string
}
export type AvgSoundLibrarySource = AvgSoundLibrarySourceV1 | AvgSoundPublisherLibrarySourceV2
export interface AvgSoundTemplateV1 {
  requirementKey: string; assetKey: string; channel: AvgSoundChannelV1
  consumer: AvgConsumerV1; purpose: string; constraints: string[]
  cue: { cueKey: string; beatKey: string; phase: 'before' | 'during' | 'after'; order: number; volume: number; loop: boolean }
  source: { kind: 'generate-music'; durationSeconds: number; seed: number; bpm: number; keyscale: string }
    | { kind: 'licensed-library'; allowedSourceKeys: string[] }
}
export interface AvgSoundPlanningScopeV1 {
  schema: 'storyforge.avg.sound-planning-scope'; version: 1; sourceInputHash: string
  templates: AvgSoundTemplateV1[]; librarySources: AvgSoundLibrarySource[]
}

function parseLibraryV1(value: unknown): AvgSoundLibrarySourceV1 {
  const r = avgRecord(value, ['sourceKey', 'publisherPage', 'license', 'archiveHash', 'memberPath', 'memberHash'], new SfForwardedCopy("/source_5616d9c20751d3b0bc3c8ce4",'sound library source'))
  const page = avgText(r.publisherPage, new SfForwardedCopy("/source_785d9e3e6fa8eb18506ac1f4",'audio publisher page'), 1000), url = new URL(page)
  if (url.protocol !== 'https:' || url.hostname !== 'kenney.nl' || url.username || url.password || url.port || url.search || url.hash
    || !/^\/assets\/[a-z0-9-]+$/.test(url.pathname)) throw new SfProjectCopyError("/source_8bf608cbaa0b302686153c03", '[avg-sound] 当前音效库只接受准确原发布者资源页')
  const memberPath = avgText(r.memberPath, new SfForwardedCopy("/source_d24974a4ec0cd69236c31172",'audio archive member'), 512)
  if (memberPath.startsWith('/') || memberPath.split('/').some(p => !p || p === '.' || p === '..')
    || !/^[A-Za-z0-9 _./()-]+\.(wav|ogg)$/i.test(memberPath)) throw new SfProjectCopyError("/source_2fc5254f9c6a1131b9d5155d", '[avg-sound] 音效来源必须是准确安全的音频成员路径')
  return { sourceKey: avgKey(r.sourceKey, new SfForwardedCopy("/source_8373bcaa2ca72ea3190fa330",'sound library key')), publisherPage: page,
    license: avgEnum(r.license, ['CC0-1.0'] as const, new SfForwardedCopy("/source_685212395336c9ff01a9376b",'audio library licence')),
    archiveHash: avgHash(r.archiveHash, new SfForwardedCopy("/source_e6b2ac89ff7f5ff698214ea1",'audio archive hash')), memberPath, memberHash: avgHash(r.memberHash, new SfForwardedCopy("/source_a31e3045b4c5cc502629f100",'audio member hash')) }
}

function parseLibrary(value: unknown): AvgSoundLibrarySource {
  return (value as { version?: unknown } | null)?.version === 2
    ? parseAvgSoundPublisherLibrarySourceV2(value) : parseLibraryV1(value)
}

export function parseAvgSoundTemplateV1(value: unknown): AvgSoundTemplateV1 {
  const r = avgRecord(value, ['requirementKey', 'assetKey', 'channel', 'consumer', 'purpose', 'constraints', 'cue', 'source'], new SfForwardedCopy("/source_819875fd061b47d43e55158d",'sound template'))
  const channel = parseAvgSoundChannelV1(r.channel), consumer = parseAvgConsumerV1(r.consumer)
  const c = avgRecord(r.cue, ['cueKey', 'beatKey', 'phase', 'order', 'volume', 'loop'], new SfForwardedCopy("/source_004d86a00ce017f691446443",'sound target Cue'))
  const cue = { cueKey: avgKey(c.cueKey, new SfForwardedCopy("/source_611ec281ce80dc56eeee462b",'sound Cue key')), beatKey: avgKey(c.beatKey, new SfForwardedCopy("/source_61cdcd6426bfd42a14a44d54",'sound beat key')),
    phase: avgEnum(c.phase, ['before', 'during', 'after'] as const, new SfForwardedCopy("/source_e5b461522862542e57fdb873",'sound Cue phase')), order: avgNumber(c.order, new SfForwardedCopy("/source_254ab9100b64e37d8061cfab",'sound Cue order'), 0, 1e6),
    volume: avgNumber(c.volume, new SfForwardedCopy("/source_3e70bd613f0d0f32ca35d0c5",'sound volume'), 0, 1, false), loop: avgBoolean(c.loop, new SfForwardedCopy("/source_b1b6b61a909dd0d9d6181f46",'sound loop intent')) }
  if (consumer.domain !== 'stage' || consumer.slot !== channel || consumer.sceneKey === null || consumer.lineKey !== null
    || cue.loop && channel === 'sfx') throw new SfProjectCopyError("/source_f5759df05c0e219ce7dee150", '[avg-sound] 声音必须绑定准确场景/通道；一次性音效不能循环')
  const sourceRow = avgRecord(r.source, (r.source as { kind?: unknown } | null)?.kind === 'generate-music'
    ? ['kind', 'durationSeconds', 'seed', 'bpm', 'keyscale'] : ['kind', 'allowedSourceKeys'], new SfForwardedCopy("/source_883da79b00483e5876a7bf51",'sound source policy'))
  let source: AvgSoundTemplateV1['source']
  if (sourceRow.kind === 'generate-music') {
    const keyscale = avgText(sourceRow.keyscale, new SfForwardedCopy("/source_bd102e7c43542a8bc0537edd",'music key'), 16)
    if (channel !== 'bgm' || !/^[A-G](?:#|b)? (?:Major|Minor)$/.test(keyscale)) throw new SfProjectCopyError("/source_139533806adebb24158ec482", '[avg-sound] 音乐生成仅用于已校准的BGM与准确调性')
    source = { kind: 'generate-music', durationSeconds: avgNumber(sourceRow.durationSeconds, new SfForwardedCopy("/source_e9dd04a496512940b9c29779",'music seconds'), 10, 30),
      seed: avgNumber(sourceRow.seed, new SfForwardedCopy("/source_0f68ef70657c73ad43b11401",'music seed'), 0, 2147483647), bpm: avgNumber(sourceRow.bpm, new SfForwardedCopy("/source_83b8b90c01149b5a108fac9e",'music BPM'), 30, 300), keyscale }
  } else {
    if (sourceRow.kind !== 'licensed-library' || channel === 'bgm') throw new SfProjectCopyError("/source_f9d9ecf5b62ddc59b1db434f", '[avg-sound] 当前音效库用于环境/一次性音效，不冒充音乐生成')
    const allowedSourceKeys = avgUnique(avgList(sourceRow.allowedSourceKeys, new SfForwardedCopy2("/source_f928efec5e0747db0c070a68",'allowed sound sources'), avgKey, 8), v => v, new SfForwardedCopy("/source_f928efec5e0747db0c070a68",'allowed sound sources'))
    if (!allowedSourceKeys.length) throw new SfProjectCopyError("/source_f1a970e7d4bbaca3ae624ed4", '[avg-sound] 音效库需求缺少明确来源范围')
    source = { kind: 'licensed-library', allowedSourceKeys }
  }
  const requirementKey = avgKey(r.requirementKey, new SfForwardedCopy("/source_85bf54d59dbb27f7def25d5f",'sound requirement'))
  for (const prefix of ['avg.sound.generate.', 'avg.sound.raw.', 'avg.review.audio.', 'avg.sound.choice.', 'avg.author.sound-review.']) {
    avgKey(prefix + requirementKey, new SfForwardedCopy("/source_bc88d30b27cdf7e0a2559152",'derived sound task/artifact'))
  }
  return { requirementKey, assetKey: avgKey(r.assetKey, new SfForwardedCopy("/source_e78f4540713e3a43a1d3efed",'sound asset')), channel, consumer, cue, source,
    purpose: avgText(r.purpose, new SfForwardedCopy("/source_94a4962482b9eeee6cfd8a5e",'sound purpose'), 2000), constraints: avgList(r.constraints, new SfForwardedCopy2("/source_47aede2e155dbfe433fdfc27",'sound constraints'), (v, label) => avgText(v, label, 1000), 16) }
}

export function parseAvgSoundPlanningScopeV1(value: unknown): AvgSoundPlanningScopeV1 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'sourceInputHash', 'templates', 'librarySources'], new SfForwardedCopy("/source_2dff9966d783f312dbf4ff03",'sound planning scope'))
  if (r.schema !== 'storyforge.avg.sound-planning-scope' || r.version !== 1) throw new SfProjectCopyError("/source_9be611bae844743d629fa069", '[avg-sound] 声音范围版本无效')
  const templates = avgUnique(avgList(r.templates, new SfForwardedCopy2("/source_8189f4c0f79559c639b3bc08",'sound templates'), parseAvgSoundTemplateV1, 8), t => t.requirementKey, new SfForwardedCopy("/source_8189f4c0f79559c639b3bc08",'sound templates'))
  if (!templates.length) throw new SfProjectCopyError("/source_61ae53ca283ca6231f3b68af", '[avg-sound] 声音范围不能为空')
  avgUnique(templates, t => t.assetKey, new SfForwardedCopy("/source_e78f4540713e3a43a1d3efed",'sound asset')); avgUnique(templates, t => t.consumer.consumerKey, new SfForwardedCopy("/source_2134a18123913ac225ee530a",'sound consumer'))
  avgUnique(templates, t => t.cue.cueKey, new SfForwardedCopy("/source_843c708c86b4956bd46a9264",'sound Cue'))
  avgUnique(templates, t => JSON.stringify([t.cue.beatKey, t.cue.phase, t.channel]), new SfForwardedCopy("/source_662c938485454de70dd0dd93",'同拍同阶段声音通道'))
  const librarySources = avgUnique(avgList(r.librarySources, new SfForwardedCopy2("/source_dc18acb3572dc904bb7af02a",'audio library sources'), parseLibrary, 32), s => s.sourceKey, new SfForwardedCopy("/source_dc18acb3572dc904bb7af02a",'audio library sources'))
  const used = new Set(templates.flatMap(t => t.source.kind === 'licensed-library' ? t.source.allowedSourceKeys : []))
  if (used.size !== librarySources.length || librarySources.some(s => !used.has(s.sourceKey))
    || [...used].some(key => !librarySources.some(s => s.sourceKey === key))) throw new SfProjectCopyError("/source_a90cf1f09b6ada2a2076b208", '[avg-sound] 声音来源目录须准确覆盖授权闭集')
  return { schema: r.schema, version: 1, sourceInputHash: avgHash(r.sourceInputHash, new SfForwardedCopy("/source_0576b09352a442435a8805d7",'sound source input hash')), templates, librarySources }
}
