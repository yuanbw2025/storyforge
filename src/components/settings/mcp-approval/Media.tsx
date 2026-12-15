import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import type { McpAvgAudioObservation, McpAvgAudition } from '../../../lib/storyforge-mcp/avg-media-stage'
import type { McpApplication, McpApproval } from '../../../lib/storyforge-mcp/application'

export const AvgReferencePreview = lazy(() => import('../../avg/MediaAssetPreview'))

const AvgVoiceAudition = lazy(() => import('../../avg/VoiceAuditionPlayer'))

const AvgSoundAudition = lazy(() => import('../../avg/SoundAuditionPlayer'))

export function ApprovalMediaPreview({ media, label, onImageLoad, onImageError }: {
  media: Blob; label: string; onImageLoad?: () => void; onImageError?: () => void
}) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const url = URL.createObjectURL(media)
    setUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [media])
  if (!url) return null
  return media.type.startsWith('audio/') ? <audio src={url} controls preload="metadata" aria-label={label} />
    : <img className="mx-auto max-h-60 max-w-full object-contain" src={url} alt={label} onLoad={onImageLoad} onError={onImageError} />
}

export function TableAudioApproval({ app, id, mode, zh, onChange }: {
  app: McpApplication; id: string; zh: boolean
  mode: NonNullable<NonNullable<McpApproval['ttrpgOpen']>['audio']>
  onChange: (value: import('../../../lib/storyforge-mcp/ttrpg-audio').AudioConsent) => void
}) {
  const [file, setFile] = useState<File>()
  const [active, setActive] = useState(false)
  const [url, setUrl] = useState('')
  const [heard, setHeard] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const listening = mode !== 'upload' && mode !== 'usage-rights'
  const opinion = mode === 'listen-accept' || mode === 'listen-reject'
  useEffect(() => {
    if (!active || !listening) return
    let closed = false, link = '', dispose = () => {}
    const close = () => {
      if (closed) return
      closed = true
      dispose()
      if (link) URL.revokeObjectURL(link)
    }
    const invalidate = () => {
      close()
      setActive(false); setUrl(''); setHeard(false); setAgreed(false); onChange({})
    }
    void app.auditionTableAudio(id, invalidate).then(value => {
      if (closed) { value.dispose(); return }
      dispose = value.dispose
      link = URL.createObjectURL(value.blob)
      setUrl(link)
    }).catch(invalidate)
    return close
  }, [app, id, active, listening, onChange])
  const label = mode === 'listen-accept' ? (zh ? '我本人已试听并认可此候选的质量' : 'I listened and accept this candidate’s quality')
    : mode === 'listen-reject' ? (zh ? '我本人已试听并按上述理由拒绝此候选' : 'I listened and reject this candidate for the reason shown')
    : listening ? (zh ? '结束本机试听，不发送音频' : 'End local preview and keep audio on this device')
    : (zh ? '我有权为本局所列接收者使用这份音频' : 'I have the rights to use this audio for the listed recipients')
  return <div className="space-y-2">
    {mode === 'upload' && <input type="file" accept="audio/*" aria-label={zh ? '选择本局音频' : 'Choose session audio'}
      onChange={event => { setFile(event.currentTarget.files?.[0]); setAgreed(false); onChange({}) }} />}
    {listening && !active && <button type="button" className="lf-action" onClick={() => setActive(true)}>{zh ? '读取原音频供本机试听' : 'Load original audio locally'}</button>}
    {url && <audio src={url} controls preload="metadata" onEnded={() => setHeard(true)} />}
    <label><input type="checkbox" checked={agreed} disabled={(listening && !url) || (opinion && !heard) || (mode === 'upload' && !file)}
      onChange={event => { setAgreed(event.currentTarget.checked); onChange({ file, confirmed: event.currentTarget.checked }) }} /> {label}</label>
  </div>
}

export function AvgAudioApproval({ app, operationId, onReady, zh }: {
  app: McpApplication; operationId: string; onReady: (ready: boolean) => void; zh: boolean
}) {
  const [source, setSource] = useState<McpAvgAudition>()
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const observe = (proof: McpAvgAudioObservation | null) => onReady(app.observeAvgApprovalAudio(operationId, proof))
  const load = async () => {
    setLoading(true)
    setFailed(false)
    try { setSource(await app.readAvgApprovalAudio(operationId)) }
    catch { setFailed(true) }
    finally { setLoading(false) }
  }
  return <div className="my-2 space-y-1">
    {!source && <button type="button" className="lf-action" disabled={loading} onClick={() => { void load() }}>
      {zh ? '核验并打开准确音频' : 'Open the verified audio'}
    </button>}
    {failed && <p role="alert">{zh ? '准确音频校验失败。' : 'The exact audio could not be verified.'}</p>}
    {source && <Suspense fallback={<p role="status">{zh ? '正在打开原生审听控件…' : 'Opening the native audition player…'}</p>}>
      {source.kind === 'sound' ? <AvgSoundAudition {...source} disabled={false} onObservation={heard => observe(heard && { kind: 'sound', heard })} />
        : <AvgVoiceAudition {...source} onObservation={heard => observe(heard && { kind: 'voice', heard })} />}
    </Suspense>}
  </div>
}

type AvgRecoveryReview = import('../../../lib/storyforge-mcp/avg-media-recovery').AvgMediaRecoveryReview

export function AvgRecoveryOriginal({ app, operationId, item, zh, onViewed }: {
  app: McpApplication; operationId: string; item: AvgRecoveryReview['items'][number]; zh: boolean; onViewed: (key: string) => void
}) {
  const [media, setMedia] = useState<Blob>()
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const label = item.kind === 'voice' ? (zh ? '打开原音频' : 'Open original audio') : (zh ? '打开原图' : 'Open original image')
  const load = async () => {
    setLoading(true)
    setFailed(false)
    try {
      setMedia(await app.readAvgMediaRecoveryApprovalOriginal(operationId, item.kind, item.requirementKey))
      if (item.kind === 'voice') onViewed(`voice:${item.requirementKey}`)
    } catch { setFailed(true) }
    finally { setLoading(false) }
  }
  return <div className="mt-1">
    {media ? <ApprovalMediaPreview media={media} label={item.label}
      onImageLoad={() => { if (app.observeAvgMediaRecoveryApprovalImage(operationId, item.requirementKey)) onViewed(`image:${item.requirementKey}`) }}
      onImageError={() => { setMedia(undefined); setFailed(true) }} />
      : <button type="button" className="lf-action" aria-label={`${label} · ${item.requirementKey}`} disabled={loading} onClick={() => { void load() }}>{label}</button>}
    {failed && <p role="alert">{zh ? '无法核对这个原件。' : 'This original could not be verified.'}</p>}
  </div>
}

export function CoverImageApproval({ review, zh }: { review: NonNullable<McpApproval['coverImageReview']>; zh: boolean }) {
  const artifact = review.artifact && ({
    'candidate-image': ['候选原图', 'Original candidate image'], draft: ['封面草稿', 'Cover brief'],
    'retained-response': ['保存的服务响应原文', 'Retained provider response'],
    'provider-receipt': ['服务响应凭据', 'Provider response receipt'], 'input-manifest': ['实际输入清单', 'Input manifest'],
  })[review.artifact][zh ? 0 : 1]
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.title}{review.runId && ` · #${review.runId}`}{artifact && ` · ${artifact}`}</p>
    {review.connection && <p>{review.connection}</p>}
    {review.sources && <>
      <p>{zh ? '确认后向所列图片服务发送一次生成请求，可能产生费用。' : 'Approval sends one request to the listed image service and may incur a charge.'}</p>
      <pre className="max-h-44 overflow-auto whitespace-pre-wrap">{JSON.stringify(zh ? {
        作品名: review.title, 简介: review.sources.description, 题材: review.sources.genres, 提示词: review.sources.prompt,
      } : { title: review.title, ...review.sources }, null, 2)}</pre>
    </>}
    {review.unresolvedPrevious && <p role="status">{zh ? '原请求结果未知。此操作将发起另一笔付费请求。'
      : 'The previous request has an unknown outcome. This authorizes a new billable request.'}</p>}
    {(review.action === 'recover' || review.action === 'repair') && <p>{zh ? '从本机已经保存的响应恢复候选。' : 'Recover the candidate from the response saved on this device.'}</p>}
    {review.action === 'stop' && <p>{zh ? '结束本机等待。已发出的请求可能产生费用。' : 'Stop waiting on this device. A dispatched request may still incur a charge.'}</p>}
    {review.digest && <code className="break-all">{review.digest}</code>}
    {review.image && <ApprovalMediaPreview media={review.image} label={zh ? '本次确认的封面候选原图' : 'Original cover candidate for this approval'} />}
  </div>
}

export function VisualApprovalImage({ app, operationId, imageKey, asset, onViewed, zh }: {
  app: McpApplication; operationId: string; imageKey: string; onViewed: (key: string) => void; zh: boolean
  asset: { alt: string; width: number; height: number; license: string; decision: { decision: 'approved' | 'rejected'; note: string } }
}) {
  const [requested, setRequested] = useState(false)
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!requested) return
    let active = true
    let created = ''
    void app.readVisualApprovalImage(operationId, imageKey).then(blob => {
      if (!active) return
      created = URL.createObjectURL(blob)
      setUrl(created)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false; if (created) URL.revokeObjectURL(created) }
  }, [app, operationId, imageKey, requested])
  return <details className="rounded border border-border p-2" onToggle={event => { if (event.currentTarget.open) setRequested(true) }}>
    <summary className="cursor-pointer">{asset.alt} · {asset.decision.decision === 'approved'
      ? (zh ? '拟接受' : 'Proposed approval') : (zh ? '拟退回' : 'Proposed rejection')}</summary>
    {failed ? <p role="alert">{zh ? '图片校验或解码失败。' : 'The image could not be verified or decoded.'}</p>
      : url ? <img src={url} alt={asset.alt} className="mx-auto max-h-72 max-w-full object-contain"
        onLoad={() => { if (app.observeVisualApprovalImage(operationId, imageKey)) onViewed(imageKey) }}
        onError={() => setFailed(true)} />
        : requested && <p role="status">{zh ? '正在核验图片' : 'Verifying the image'}</p>}
    <p>{asset.width}×{asset.height} · {asset.license}</p>
    {asset.decision.note && <p className="whitespace-pre-wrap">{asset.decision.note}</p>}
  </details>
}

export function ChatBuildOriginalImage({ original, alt, onLoad, onError }: { original: Blob; alt: string; onLoad: () => void; onError: () => void }) {
  const node = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const current = node.current
    if (!current) return
    const url = URL.createObjectURL(original)
    current.src = url
    return () => URL.revokeObjectURL(url)
  }, [original])
  return <img ref={node} alt={alt} onLoad={onLoad} onError={onError} className="max-h-44 w-full object-contain" />
}
