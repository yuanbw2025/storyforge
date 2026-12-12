import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { hashProductProductionValueV2 } from '../product-production/hash'
import { avgEnum, avgHash, avgNumber, avgProtocolBody, avgRecord, avgText } from './protocol-validation'
import { parseAvgAudioProcessingWaveObservationV1, type AvgAudioProcessingWaveObservationV1 } from './audio-processing-contract'

export const AVG_AUDIO_DYNAMICS_RESAMPLE_PROCESSOR_V2 = 'storyforge.avg.pcm16-dynamics-resample.v2' as const
export interface AvgAudioProcessingRecipeV2 {
  schema: 'storyforge.avg.audio-processing-recipe'; version: 2
  gainMilliDb: number; maximumDurationMs: number
  sampleRatePolicy: 'preserve' | 'explicit'; targetSampleRateHz: number | null
  channelPolicy: 'preserve'; timelinePolicy: 'preserve'; overflowPolicy: 'reject'
  resampler: 'blackman-sinc64.v1'; processingOrder: 'resample-gain-linked-limit.v1'
  dynamics: null | { processor: 'linked-lookahead-peak-limit.v1'; ceilingMilliDbfs: number; lookaheadMs: number; releaseMs: number }
  declaration: string
}
export interface AvgAudioDynamicsObservationV2 { limitedFrameCount: number; maximumReductionMilliDb: number }
export interface AvgAudioProcessingReceiptV2 {
  schema: 'storyforge.avg.audio-processing-receipt'; version: 2
  processor: typeof AVG_AUDIO_DYNAMICS_RESAMPLE_PROCESSOR_V2; recipeHash: string
  source: AvgAudioProcessingWaveObservationV1; output: AvgAudioProcessingWaveObservationV1
  quantization: 'pcm16-round-away-from-zero.v1'; dynamicsObservation: AvgAudioDynamicsObservationV2; receiptHash: string
}

export function parseAvgAudioProcessingRecipeV2(value: unknown): AvgAudioProcessingRecipeV2 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'gainMilliDb', 'maximumDurationMs', 'sampleRatePolicy',
    'targetSampleRateHz', 'channelPolicy', 'timelinePolicy', 'overflowPolicy', 'resampler', 'processingOrder', 'dynamics', 'declaration'], new SfForwardedCopy("/source_6e273e7734002d2a1a67c0fe",'audio recipe V2'))
  if (r.schema !== 'storyforge.avg.audio-processing-recipe' || r.version !== 2) throw new SfProjectCopyError("/source_5a4bc42da4daeaa96f108b7c", '[avg-audio-process] 加工配方V2版本无效')
  const sampleRatePolicy = avgEnum(r.sampleRatePolicy, ['preserve', 'explicit'] as const, new SfForwardedCopy("/source_f2dce8845da96dc2983997cf",'audio rate policy'))
  if (sampleRatePolicy === 'preserve' && r.targetSampleRateHz !== null) throw new SfProjectCopyError("/source_6c038adbc95f1ee7ee938749", '[avg-audio-process] 保持采样率不能夹带目标采样率')
  const targetSampleRateHz = sampleRatePolicy === 'preserve' ? null : avgNumber(r.targetSampleRateHz, new SfForwardedCopy("/source_012128946d186469290501bb",'audio target rate'), 8000, 48000)
  let dynamics: AvgAudioProcessingRecipeV2['dynamics'] = null
  if (r.dynamics !== null) {
    const d = avgRecord(r.dynamics, ['processor', 'ceilingMilliDbfs', 'lookaheadMs', 'releaseMs'], new SfForwardedCopy("/source_6bbff57411c69bdd840e6271",'linked peak limiter'))
    dynamics = { processor: avgEnum(d.processor, ['linked-lookahead-peak-limit.v1'] as const, new SfForwardedCopy("/source_df011c42924cbb2f47b8ff8e",'limiter processor')),
      ceilingMilliDbfs: avgNumber(d.ceilingMilliDbfs, new SfForwardedCopy("/source_ee95749d62ebe0e29cba302d",'sample peak ceiling'), -24000, -1000),
      lookaheadMs: avgNumber(d.lookaheadMs, new SfForwardedCopy("/source_9354856a89b4cece7426d05f",'limiter lookahead'), 1, 10), releaseMs: avgNumber(d.releaseMs, new SfForwardedCopy("/source_6629037db2d3c1eb0efaa150",'limiter release'), 10, 1000) }
  }
  return { schema: r.schema, version: 2, gainMilliDb: avgNumber(r.gainMilliDb, new SfForwardedCopy("/source_da948e325156c4ca04587fd1",'audio gain'), -60000, 24000),
    maximumDurationMs: avgNumber(r.maximumDurationMs, new SfForwardedCopy("/source_242c710e5386b1fb0310c3cd",'audio maximum duration'), 1000, 120000), sampleRatePolicy, targetSampleRateHz,
    channelPolicy: avgEnum(r.channelPolicy, ['preserve'] as const, new SfForwardedCopy("/source_57380aa1b3d618e6a75e7858",'audio channels')),
    timelinePolicy: avgEnum(r.timelinePolicy, ['preserve'] as const, new SfForwardedCopy("/source_4a4dbdac48913661194395a6",'audio timeline')),
    overflowPolicy: avgEnum(r.overflowPolicy, ['reject'] as const, new SfForwardedCopy("/source_3fb979ecd255594f9a023452",'audio overflow')),
    resampler: avgEnum(r.resampler, ['blackman-sinc64.v1'] as const, new SfForwardedCopy("/source_02740c02ff2d13d4b2e7f1a6",'audio resampler')),
    processingOrder: avgEnum(r.processingOrder, ['resample-gain-linked-limit.v1'] as const, new SfForwardedCopy("/source_5bfa401fc7413cd73bcdc734",'audio processing order')),
    dynamics, declaration: avgText(r.declaration, new SfForwardedCopy("/source_d2e54467dab347b87cfee641",'audio processing declaration'), 2000) }
}
export function parseAvgAudioDynamicsObservationV2(value: unknown, sampleCount: number): AvgAudioDynamicsObservationV2 {
  const r = avgRecord(value, ['limitedFrameCount', 'maximumReductionMilliDb'], new SfForwardedCopy("/source_a176290519fdfa04945a719c",'audio dynamics observation'))
  const limitedFrameCount = avgNumber(r.limitedFrameCount, new SfForwardedCopy("/source_807226b35f035504cdb8e1a5",'limited frame count'), 0, sampleCount)
  const maximumReductionMilliDb = avgNumber(r.maximumReductionMilliDb, new SfForwardedCopy("/source_1e2f6f32e93575b3aa7e3370",'maximum gain reduction'), 0, 120000)
  if (!limitedFrameCount && maximumReductionMilliDb !== 0) throw new SfProjectCopyError("/source_b20b7d605a3beb6ad11bfc50", '[avg-audio-process] 动态观察的帧数与衰减不一致')
  return { limitedFrameCount, maximumReductionMilliDb }
}
export function parseAvgAudioProcessingReceiptV2(value: unknown): AvgAudioProcessingReceiptV2 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'processor', 'recipeHash', 'source', 'output',
    'quantization', 'dynamicsObservation', 'receiptHash'], new SfForwardedCopy("/source_5a3b92c3738622499c5e90b2",'audio receipt V2'))
  if (r.schema !== 'storyforge.avg.audio-processing-receipt' || r.version !== 2 || r.processor !== AVG_AUDIO_DYNAMICS_RESAMPLE_PROCESSOR_V2) {
    throw new SfProjectCopyError("/source_5cfa551bba6f29fbe2809480", '[avg-audio-process] 加工回执V2版本或处理器无效')
  }
  const source = parseAvgAudioProcessingWaveObservationV1(r.source), output = parseAvgAudioProcessingWaveObservationV1(r.output)
  if (source.kind !== output.kind || source.channelCount !== output.channelCount || Math.abs(source.durationMs - output.durationMs) > 1
    || output.dataOffset !== 44 || output.byteSize !== 44 + output.dataByteSize) throw new SfProjectCopyError("/source_7f403f5bcab349988c014742", '[avg-audio-process] 加工V2必须保留声道和时间轴并输出准确PCM16 WAV')
  return { schema: r.schema, version: 2, processor: AVG_AUDIO_DYNAMICS_RESAMPLE_PROCESSOR_V2,
    recipeHash: avgHash(r.recipeHash, new SfForwardedCopy("/source_083831eeda9ef4f139c900c5",'audio recipe hash')), source, output,
    quantization: avgEnum(r.quantization, ['pcm16-round-away-from-zero.v1'] as const, new SfForwardedCopy("/source_21af70fc9a9b649507c2c9ec",'audio quantization')),
    dynamicsObservation: parseAvgAudioDynamicsObservationV2(r.dynamicsObservation, output.sampleCount), receiptHash: avgHash(r.receiptHash, new SfForwardedCopy("/source_1343672a97a44bc23833617e",'audio receipt hash')) }
}
/** Hash/shape only. Real source/output samples and both producers are proved separately. */
export async function assertAvgAudioProcessingReceiptV2(recipeInput: AvgAudioProcessingRecipeV2, value: unknown) {
  const recipe = parseAvgAudioProcessingRecipeV2(recipeInput), receipt = parseAvgAudioProcessingReceiptV2(value)
  const { receiptHash, ...body } = receipt, rate = recipe.targetSampleRateHz ?? receipt.source.sampleRateHz
  if (receiptHash !== await hashProductProductionValueV2(body) || receipt.recipeHash !== await hashProductProductionValueV2(recipe)
    || receipt.output.sampleRateHz !== rate || receipt.output.sampleCount !== Math.round(receipt.source.sampleCount * rate / receipt.source.sampleRateHz)
    || receipt.source.sampleCount * 1000 > recipe.maximumDurationMs * receipt.source.sampleRateHz
    || receipt.output.sampleCount * 1000 > recipe.maximumDurationMs * rate
    || !recipe.dynamics && (receipt.dynamicsObservation.limitedFrameCount !== 0 || receipt.dynamicsObservation.maximumReductionMilliDb !== 0)
    || recipe.dynamics && receipt.output.samplePeakInteger > Math.floor(32768 * 10 ** (recipe.dynamics.ceilingMilliDbfs / 20000))) {
    throw new SfProjectCopyError("/source_3fbf5616d7b0b3ac106202b7", '[avg-audio-process] V2回执、冻结配方、真实帧数、时长或采样峰值不一致')
  }
  return receipt
}
