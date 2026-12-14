import { avgWorkerFailureV1, avgWorkerFailureKeys, parseAvgWorkerFailureV1, type AvgWorkerFailureV1 } from './worker-diagnostics'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertAvgAudioGainPcmLayoutV1, executeAvgAudioGainPcmV1, AVG_AUDIO_GAIN_MIN_MILLI_DB_V1,
  AVG_AUDIO_GAIN_MAX_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_FRAMES_V1 } from './audio-gain-kernel'
import { avgHash, avgNumber, avgRecord, avgText } from './protocol-validation'

export interface AvgAudioGainWorkerRequestV1 {
  schema: 'storyforge.avg.audio-gain-worker-request'; version: 1; jobId: string
  pcm: ArrayBuffer; channelCount: number; sampleCount: number; gainMilliDb: number
  sourcePcmHash: string; recipeHash: string
}
export type AvgAudioGainWorkerReplyV1 = {
  schema: 'storyforge.avg.audio-gain-worker-reply'; version: 1; jobId: string; ok: true
  pcm: ArrayBuffer; channelCount: number; sampleCount: number; gainMilliDb: number
  sourcePcmHash: string; recipeHash: string
} | { schema: 'storyforge.avg.audio-gain-worker-reply'; version: 1; jobId: string; ok: false } & AvgWorkerFailureV1

function fields(r: Record<string, unknown>) {
  const pcm = r.pcm as ArrayBuffer, channelCount = avgNumber(r.channelCount, new SfForwardedCopy("/source_57380aa1b3d618e6a75e7858",'audio channels'), 1, 2)
  const sampleCount = avgNumber(r.sampleCount, new SfForwardedCopy("/source_08ed667f39691c42e2ffe8a9",'audio frames'), 2, AVG_AUDIO_GAIN_MAX_FRAMES_V1)
  const gainMilliDb = avgNumber(r.gainMilliDb, new SfForwardedCopy("/source_da948e325156c4ca04587fd1",'audio gain'), AVG_AUDIO_GAIN_MIN_MILLI_DB_V1, AVG_AUDIO_GAIN_MAX_MILLI_DB_V1)
  assertAvgAudioGainPcmLayoutV1(pcm, channelCount, sampleCount, gainMilliDb)
  return { pcm, channelCount, sampleCount, gainMilliDb, sourcePcmHash: avgHash(r.sourcePcmHash, new SfForwardedCopy("/source_eb39af3ea0534b36cb26d6b4",'audio source PCM')), recipeHash: avgHash(r.recipeHash, new SfForwardedCopy("/source_543b7d9553c64f848bcfbf31",'audio recipe')) }
}
const frameKeys = ['pcm', 'channelCount', 'sampleCount', 'gainMilliDb', 'sourcePcmHash', 'recipeHash'] as const
export function parseAvgAudioGainWorkerRequestV1(value: unknown): AvgAudioGainWorkerRequestV1 {
  const r = avgRecord(value, ['schema', 'version', 'jobId', ...frameKeys], new SfForwardedCopy("/source_a4c39b031113a4eeb54fd758",'audio Worker request'))
  if (r.schema !== 'storyforge.avg.audio-gain-worker-request' || r.version !== 1) throw new SfProjectCopyError("/source_c2c8eddc9bdd3c153e5a6ed2", '[avg-audio-process] Worker 请求版本无效')
  return { schema: r.schema, version: 1, jobId: avgText(r.jobId, new SfForwardedCopy("/source_c0efbac9e83bb4f23f3857e0",'audio job'), 100), ...fields(r) }
}
export function parseAvgAudioGainWorkerReplyV1(value: unknown): AvgAudioGainWorkerReplyV1 {
  const invalidReply = () => new SfProjectCopyError("/source_60bcbd586ea1e797dbd5b474", '[avg-audio-process] Worker 返回版本无效')
  const ok = value && typeof value === 'object' && 'ok' in value ? value.ok : null
  const r = avgRecord(value, ['schema', 'version', 'jobId', 'ok', ...(ok === true ? frameKeys : avgWorkerFailureKeys(value))], new SfForwardedCopy("/source_046ae21a18bf7201cc3382eb",'audio Worker reply'))
  if (r.schema !== 'storyforge.avg.audio-gain-worker-reply' || r.version !== 1 || typeof ok !== 'boolean') throw invalidReply()
  const jobId = avgText(r.jobId, new SfForwardedCopy("/source_c0efbac9e83bb4f23f3857e0",'audio job'), 100)
  return ok ? { schema: r.schema, version: 1, jobId, ok: true, ...fields(r) }
    : { schema: r.schema, version: 1, jobId, ok: false,
      ...parseAvgWorkerFailureV1(r, avgText(r.message, new SfForwardedCopy("/source_6bc2a3a5994ee14657a62dbe",'audio Worker failure'), 1000),
        invalidReply) }
}

export function executeAvgAudioGainWorkerRequestV1(value: unknown): AvgAudioGainWorkerReplyV1 {
  let jobId = 'invalid-request'
  try {
    const request = parseAvgAudioGainWorkerRequestV1(value); jobId = request.jobId
    const { schema: _schema, version: _version, ...fields } = request
    return { schema: 'storyforge.avg.audio-gain-worker-reply', version: 1, ...fields, ok: true, pcm: executeAvgAudioGainPcmV1(request) }
  } catch (error) {
    return { schema: 'storyforge.avg.audio-gain-worker-reply', version: 1, jobId, ok: false,
      ...avgWorkerFailureV1(error, new SfForwardedCopy('/source_e9c7e3caea0875eaf9fade44', '音频增益计算失败')) }
  }
}
