import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { avgEnum, avgHash, avgNumber, avgProtocolBody, avgRecord, avgText } from './protocol-validation'
import { AVG_AUDIO_GAIN_MIN_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_MILLI_DB_V1 } from './audio-gain-kernel'

export const AVG_AUDIO_PCM_GAIN_PROCESSOR_V1 = 'storyforge.avg.pcm16-gain.v1' as const
export const AVG_AUDIO_PCM_KINDS_V1 = ['voice', 'bgm', 'sfx', 'ambience'] as const
export type AvgAudioPcmKindV1 = typeof AVG_AUDIO_PCM_KINDS_V1[number]

/** A local processing proposal, never consent, producer proof or adoption.
 * The first processor preserves the exact PCM frame/rate/channel timeline.
 * Dynamics, resampling, trimming and loop editing need distinct recipes. */
export interface AvgAudioProcessingRecipeV1 {
  schema: 'storyforge.avg.audio-processing-recipe'
  version: 1
  gainMilliDb: number
  maximumDurationMs: number
  sampleRatePolicy: 'preserve'
  channelPolicy: 'preserve'
  timelinePolicy: 'preserve'
  overflowPolicy: 'reject'
  declaration: string
}

export interface AvgAudioProcessingWaveObservationV1 {
  contentHash: string
  pcmHash: string
  mimeType: 'audio/wav'
  kind: AvgAudioPcmKindV1
  byteSize: number
  channelCount: number
  sampleRateHz: number
  sampleCount: number
  durationMs: number
  dataOffset: number
  dataByteSize: number
  samplePeakInteger: number
  fullScaleSampleCount: number
}

export interface AvgAudioProcessingReceiptV1 {
  schema: 'storyforge.avg.audio-processing-receipt'
  version: 1
  processor: typeof AVG_AUDIO_PCM_GAIN_PROCESSOR_V1
  recipeHash: string
  source: AvgAudioProcessingWaveObservationV1
  output: AvgAudioProcessingWaveObservationV1
  quantization: 'pcm16-round-away-from-zero.v1'
  receiptHash: string
}

export function parseAvgAudioProcessingRecipeV1(value: unknown): AvgAudioProcessingRecipeV1 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'gainMilliDb', 'maximumDurationMs',
    'sampleRatePolicy', 'channelPolicy', 'timelinePolicy', 'overflowPolicy', 'declaration'], new SfForwardedCopy("/source_9d47d265781a9a1074e7b790",'audio processing recipe'))
  if (r.schema !== 'storyforge.avg.audio-processing-recipe' || r.version !== 1) throw new SfProjectCopyError("/source_f927469a77464f5615e1511a", '[avg-audio-process] 加工配方版本无效')
  return { schema: r.schema, version: 1,
    gainMilliDb: avgNumber(r.gainMilliDb, new SfForwardedCopy("/source_a60607d97e775c968051542b",'audio gain milli-dB'), AVG_AUDIO_GAIN_MIN_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_MILLI_DB_V1),
    maximumDurationMs: avgNumber(r.maximumDurationMs, new SfForwardedCopy("/source_242c710e5386b1fb0310c3cd",'audio maximum duration'), 1000, 120_000),
    sampleRatePolicy: avgEnum(r.sampleRatePolicy, ['preserve'] as const, new SfForwardedCopy("/source_dbc289424b3bceac53131292",'audio sample rate policy')),
    channelPolicy: avgEnum(r.channelPolicy, ['preserve'] as const, new SfForwardedCopy("/source_364afb7a02127fc373eebfce",'audio channel policy')),
    timelinePolicy: avgEnum(r.timelinePolicy, ['preserve'] as const, new SfForwardedCopy("/source_f886199b208e487d2bdaa725",'audio timeline policy')),
    overflowPolicy: avgEnum(r.overflowPolicy, ['reject'] as const, new SfForwardedCopy("/source_a741965678a706936561df86",'audio overflow policy')),
    declaration: avgText(r.declaration, new SfForwardedCopy("/source_d2e54467dab347b87cfee641",'audio processing declaration'), 2000) }
}

export function parseAvgAudioProcessingWaveObservationV1(value: unknown): AvgAudioProcessingWaveObservationV1 {
  const r = avgRecord(value, ['contentHash', 'pcmHash', 'mimeType', 'kind', 'byteSize', 'channelCount', 'sampleRateHz',
    'sampleCount', 'durationMs', 'dataOffset', 'dataByteSize', 'samplePeakInteger', 'fullScaleSampleCount'], new SfForwardedCopy("/source_d8c91a9a38f2c9d4e39b88e7",'audio wave observation'))
  const channelCount = avgNumber(r.channelCount, new SfForwardedCopy("/source_57380aa1b3d618e6a75e7858",'audio channels'), 1, 2)
  const sampleRateHz = avgNumber(r.sampleRateHz, new SfForwardedCopy("/source_146edf9b77becb15ec269100",'audio sample rate'), 8000, 48_000)
  const sampleCount = avgNumber(r.sampleCount, new SfForwardedCopy("/source_628a4f83f4bb48773ec6261b",'audio frame count'), 2, 48_000 * 120)
  const byteSize = avgNumber(r.byteSize, new SfForwardedCopy("/source_ef71589075ccf9332917b0d8",'audio bytes'), 44, 32 * 1024 * 1024)
  const dataOffset = avgNumber(r.dataOffset, new SfForwardedCopy("/source_b7a4f2e1d9aafd7e4e141e5a",'audio PCM offset'), 44, byteSize)
  const dataByteSize = avgNumber(r.dataByteSize, new SfForwardedCopy("/source_b53f2d040542554e2ae0be73",'audio PCM size'), 4, byteSize)
  const durationMs = avgNumber(r.durationMs, new SfForwardedCopy("/source_ff82c050f315644e6a2ef098",'audio duration'), 1, 120_000)
  const samplePeakInteger = avgNumber(r.samplePeakInteger, new SfForwardedCopy("/source_64234e19948d384389485121",'audio sample peak'), 0, 32768)
  const fullScaleSampleCount = avgNumber(r.fullScaleSampleCount, new SfForwardedCopy("/source_b02f6e5f25152a38525baeb1",'audio full-scale samples'), 0, sampleCount * channelCount)
  if (dataByteSize !== sampleCount * channelCount * 2 || dataOffset + dataByteSize > byteSize
    || durationMs !== Math.max(1, Math.round(sampleCount * 1000 / sampleRateHz))
    || sampleCount * 1000 > 120_000 * sampleRateHz
    || fullScaleSampleCount > 0 && samplePeakInteger < 32767
    || fullScaleSampleCount === 0 && samplePeakInteger >= 32767) {
    throw new SfProjectCopyError("/source_534971be7701cf466daad6fe", '[avg-audio-process] PCM 帧数、时长、边界或峰值统计不闭合')
  }
  return { contentHash: avgHash(r.contentHash, new SfForwardedCopy("/source_df73c80e8a787543372af85e",'audio content')), pcmHash: avgHash(r.pcmHash, new SfForwardedCopy("/source_f2c1db074ebd8c330bb9c2a3",'audio PCM')),
    mimeType: avgEnum(r.mimeType, ['audio/wav'] as const, new SfForwardedCopy("/source_c76aa7c3a409eb9dee735412",'audio MIME')),
    kind: avgEnum(r.kind, AVG_AUDIO_PCM_KINDS_V1, new SfForwardedCopy("/source_068108ad26d7cb25d5589e04",'audio kind')), byteSize, channelCount, sampleRateHz, sampleCount,
    durationMs, dataOffset, dataByteSize, samplePeakInteger, fullScaleSampleCount }
}

export function parseAvgAudioProcessingReceiptV1(value: unknown): AvgAudioProcessingReceiptV1 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'processor', 'recipeHash', 'source', 'output',
    'quantization', 'receiptHash'], new SfForwardedCopy("/source_12215a4f02eb823894102f09",'audio processing receipt'))
  if (r.schema !== 'storyforge.avg.audio-processing-receipt' || r.version !== 1 || r.processor !== AVG_AUDIO_PCM_GAIN_PROCESSOR_V1) {
    throw new SfProjectCopyError("/source_7a55f868029a851b59938162", '[avg-audio-process] 加工回执版本或处理器无效')
  }
  const source = parseAvgAudioProcessingWaveObservationV1(r.source), output = parseAvgAudioProcessingWaveObservationV1(r.output)
  for (const key of ['kind', 'byteSize', 'channelCount', 'sampleRateHz', 'sampleCount', 'durationMs', 'dataOffset', 'dataByteSize'] as const) {
    if (source[key] !== output[key]) throw new SfProjectCopyError("/source_80b96a16193e5a34a1522d52", '[avg-audio-process] 增益配方不得改变格式、声道或台词时间轴')
  }
  return { schema: r.schema, version: 1, processor: AVG_AUDIO_PCM_GAIN_PROCESSOR_V1,
    recipeHash: avgHash(r.recipeHash, new SfForwardedCopy("/source_543b7d9553c64f848bcfbf31",'audio recipe')), source, output,
    quantization: avgEnum(r.quantization, ['pcm16-round-away-from-zero.v1'] as const, new SfForwardedCopy("/source_21af70fc9a9b649507c2c9ec",'audio quantization')),
    receiptHash: avgHash(r.receiptHash, new SfForwardedCopy("/source_cb5dbf5a97eb964fbcc1632f",'audio receipt')) }
}

/** Hash/shape verification only. Actual owned bytes, original producer and
 * frozen task, author review/choice and adoption remain independent gates. */
export async function assertAvgAudioProcessingReceiptV1(recipeInput: AvgAudioProcessingRecipeV1, value: unknown) {
  const recipe = parseAvgAudioProcessingRecipeV1(recipeInput), receipt = parseAvgAudioProcessingReceiptV1(value)
  const { receiptHash, ...body } = receipt
  const expectedPeak = Math.trunc(receipt.source.samplePeakInteger * 10 ** (recipe.gainMilliDb / 20_000) + 0.5)
  if (receiptHash !== await hashProductProductionValueV2(body) || receipt.recipeHash !== await hashProductProductionValueV2(recipe)
    || receipt.source.sampleCount * 1000 > recipe.maximumDurationMs * receipt.source.sampleRateHz
    || receipt.output.samplePeakInteger !== expectedPeak
    || recipe.gainMilliDb === 0 && canonicalProductProductionJsonV2(receipt.source) !== canonicalProductProductionJsonV2(receipt.output)) {
    throw new SfProjectCopyError("/source_5e009b29c764157402712018", '[avg-audio-process] 回执、准确配方、时长、峰值或零增益原件不一致')
  }
  return receipt
}
