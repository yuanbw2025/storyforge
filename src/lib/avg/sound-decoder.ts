import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { verifyProductMediaRuntimeUrlsV1 } from '../product-production/media-runtime-verifier'
import { sha256MediaData } from '../product-production/media-blob-store'
import { avgHash, avgKey, avgNumber, avgRecord } from './protocol-validation'
import { inspectAvgVoiceWaveV1 } from './voice-wave'

// Headless processing and byte inspection only; the existing decoder and
// sound admission do not automatically invoke or accept these candidates.
export { processAvgAudioPcmWaveV1, processAvgAudioPcmWaveWithWorkerV1, assertAvgAudioProcessingWaveBytesV1 } from './audio-processing'

export function parseAvgSoundByteMeasurementV1(value: unknown) {
  const r = avgRecord(value, ['schema', 'version', 'decoder', 'contentHash', 'mimeType', 'byteSize', 'durationMs', 'channelCount',
    'decodedSampleRateHz', 'integratedLufs', 'truePeakDbtp', 'loopSeamDbfs'], new SfForwardedCopy("/source_45b03ddaf7c046cab601d518",'sound byte measurement'))
  if (r.schema !== 'storyforge.avg.sound-byte-measurement' || r.version !== 1 || r.decoder !== 'storyforge.avg.sound-browser.v1'
    || !['audio/wav', 'audio/ogg'].includes(String(r.mimeType))) throw new SfProjectCopyError("/source_c90f7b2b649ac9a360628f9f", '[avg-sound] 声音解码观察版本无效')
  return { schema: 'storyforge.avg.sound-byte-measurement' as const, version: 1 as const, decoder: 'storyforge.avg.sound-browser.v1' as const,
    contentHash: avgHash(r.contentHash, new SfForwardedCopy("/source_72e6c0cde4a5482854ee6f29",'sound content')), mimeType: r.mimeType as 'audio/wav' | 'audio/ogg',
    byteSize: avgNumber(r.byteSize, new SfForwardedCopy("/source_8adb9245f3d445871d3e46c7",'sound bytes'), 27, 8 * 1024 * 1024), durationMs: avgNumber(r.durationMs, new SfForwardedCopy("/source_5c9cd5435fc8f665527f7b8b",'sound duration'), 1, 120_000),
    channelCount: avgNumber(r.channelCount, new SfForwardedCopy("/source_9c08f13e7bc806d05c310e5f",'sound channels'), 1, 2), decodedSampleRateHz: avgNumber(r.decodedSampleRateHz, new SfForwardedCopy("/source_2ea38417498dac5435ed4739",'sound decoded rate'), 8000, 384000),
    integratedLufs: avgNumber(r.integratedLufs, new SfForwardedCopy("/source_5a729e155f9295a5e800d08f",'sound LUFS'), -300, 100, false), truePeakDbtp: avgNumber(r.truePeakDbtp, new SfForwardedCopy("/source_8fb368c26b6a763e7cbf47ec",'sound true peak'), -300, 100, false),
    loopSeamDbfs: avgNumber(r.loopSeamDbfs, new SfForwardedCopy("/source_7f919e9d3a89b0b56be1efc6",'sound seam'), -300, 100, false) }
}
/** Actual existing browser decoder/analyzer. No playback, normalization,
 * conversion, intelligibility, listening or author approval follows decode. */
export async function inspectAvgSoundBytesV1(input: { data: ArrayBuffer; contentHash: string; assetKey: string;
  mimeType: 'audio/wav' | 'audio/ogg'; signal?: AbortSignal }) {
  const aborted = () => new ProjectCopyAbortError(new SfForwardedCopy('/source_4605bcf1881dbc0c1b493776', 'Sound decode aborted'))
  if (input.signal?.aborted) throw aborted()
  const assetKey = avgKey(input.assetKey, new SfForwardedCopy("/source_e78f4540713e3a43a1d3efed",'sound asset')), expectedHash = avgHash(input.contentHash, new SfForwardedCopy("/source_72e6c0cde4a5482854ee6f29",'sound content'))
  if (input.data.byteLength < 27 || input.data.byteLength > 8 * 1024 * 1024) throw new SfProjectCopyError("/source_0addf5e5e7b4bf5f2a48a10e", '[avg-sound] 原声音字节无效或越界')
  const data = input.data.slice(0), contentHash = await sha256MediaData(data)
  if (contentHash !== expectedHash) throw new SfProjectCopyError("/source_c010758b54a62dd991d3f981", '[avg-sound] 原声音字节hash不一致')
  const wave = input.mimeType === 'audio/wav' ? inspectAvgVoiceWaveV1(data, 120_000) : null
  if (!wave && String.fromCharCode(...new Uint8Array(data).subarray(0, 4)) !== 'OggS') throw new SfProjectCopyError("/source_3225acbd75b5118cb382e945", '[avg-sound] 需要准确原OGG容器')
  const url = URL.createObjectURL(new Blob([data], { type: input.mimeType }))
  let abort: (() => void) | undefined
  try {
    const decoding = verifyProductMediaRuntimeUrlsV1({ assets: [{ assetKey, contentHash, mimeType: input.mimeType, width: null, height: null, durationMs: null }],
      urls: { [assetKey]: url }, timeoutMs: 15_000, environment: { browserName: 'browser', browserVersion: navigator.userAgent,
        platform: navigator.platform, viewport: { width: window.innerWidth, height: window.innerHeight } } })
    const result = input.signal ? await Promise.race([decoding, new Promise<never>((_, reject) => {
      abort = () => reject(aborted()); input.signal!.addEventListener('abort', abort, { once: true }); if (input.signal!.aborted) abort()
    })]) : await decoding
    if (input.signal?.aborted) throw aborted()
    const p = result.assets[0]
    if (result.assets.length !== 1 || !p || p.status !== 'decoded' || p.failureCode !== null || p.contentHash !== contentHash
      || p.assetKey !== assetKey || p.mimeType !== input.mimeType || p.mediaClass !== 'audio'
      || wave && (p.decodedChannelCount !== wave.channelCount || p.decodedDurationMs === null || Math.abs(p.decodedDurationMs - wave.durationMs) > 1)) throw new SfProjectCopyError("/source_843288cd56316e9061ec9882", '[avg-sound] 原音频实际解码与容器不一致')
    const measurement = parseAvgSoundByteMeasurementV1({ schema: 'storyforge.avg.sound-byte-measurement', version: 1,
      decoder: 'storyforge.avg.sound-browser.v1', contentHash, mimeType: input.mimeType, byteSize: data.byteLength,
      durationMs: p.decodedDurationMs, channelCount: p.decodedChannelCount, decodedSampleRateHz: p.decodedSampleRateHz,
      integratedLufs: p.integratedLufs, truePeakDbtp: p.truePeakDbtp, loopSeamDbfs: p.loopSeamDbfs })
    if (measurement.truePeakDbtp <= -100) throw new SfProjectCopyError("/source_a8e9a71afa48c639a0032ca4", '[avg-sound] 没有可测声音，不能生成音频候选')
    return { data, measurement }
  } finally { if (abort) input.signal?.removeEventListener('abort', abort); URL.revokeObjectURL(url) }
}
