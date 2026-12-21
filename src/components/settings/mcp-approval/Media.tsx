import type { LangCode } from '../../../i18n/catalog'
import { readPreparedProjectCopy } from '../../../i18n/project-copy-value'
import { useTranslation } from '../../../i18n'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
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

export function TableAudioApproval({ app, id, mode, onChange }: {
  app: McpApplication; id: string; zh: boolean
  mode: NonNullable<NonNullable<McpApproval['ttrpgOpen']>['audio']>
  onChange: (value: import('../../../lib/storyforge-mcp/ttrpg-audio').AudioConsent) => void
}) {
  const consentCopy = useConsentCopy()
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
  const label = mode === 'listen-accept' ? (consentCopy.text('/source_c2637127af048545e1e99517'))
    : mode === 'listen-reject' ? (consentCopy.text('/source_3d74232127cafdf5c2172c1c'))
    : listening ? (consentCopy.text('/source_d58bfe86a569fed107a5750a'))
    : (consentCopy.text('/source_d758475da7bfd561808c6d35'))
  return <div className="space-y-2">
    {mode === 'upload' && <input type="file" accept="audio/*" aria-label={consentCopy.text('/source_d814833701c20b71dad613ec')}
      onChange={event => { setFile(event.currentTarget.files?.[0]); setAgreed(false); onChange({}) }} />}
    {listening && !active && <button type="button" className="lf-action" onClick={() => setActive(true)}>{consentCopy.text('/source_a53d1ad74715968fda7f7d7e')}</button>}
    {url && <audio src={url} controls preload="metadata" onEnded={() => setHeard(true)} />}
    <label><input type="checkbox" checked={agreed} disabled={(listening && !url) || (opinion && !heard) || (mode === 'upload' && !file)}
      onChange={event => { setAgreed(event.currentTarget.checked); onChange({ file, confirmed: event.currentTarget.checked }) }} /> {label}</label>
  </div>
}

export function AvgAudioApproval({ app, operationId, onReady }: {
  app: McpApplication; operationId: string; onReady: (ready: boolean) => void; zh: boolean
}) {
  const consentCopy = useConsentCopy()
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
      {consentCopy.text('/source_67c7554c0b4fc701a729a596')}
    </button>}
    {failed && <p role="alert">{consentCopy.text('/source_7c0473f7cd026264322c311b')}</p>}
    {source && <Suspense fallback={<p role="status">{consentCopy.text('/source_4db7d5513a7aadbc3ed04009')}</p>}>
      {source.kind === 'sound' ? <AvgSoundAudition {...source} disabled={false} onObservation={heard => observe(heard && { kind: 'sound', heard })} />
        : <AvgVoiceAudition {...source} onObservation={heard => observe(heard && { kind: 'voice', heard })} />}
    </Suspense>}
  </div>
}

type AvgRecoveryReview = import('../../../lib/storyforge-mcp/avg-media-recovery').AvgMediaRecoveryReview

export function AvgRecoveryOriginal({ app, operationId, item, onViewed }: {
  app: McpApplication; operationId: string; item: AvgRecoveryReview['items'][number]; zh: boolean; onViewed: (key: string) => void
}) {
  const consentCopy = useConsentCopy()
  const [media, setMedia] = useState<Blob>()
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const label = item.kind === 'voice' ? (consentCopy.text('/source_cf4125a3fce69017209493b7')) : (consentCopy.text('/source_ab9e283c1020641bbbe50fb4'))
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
    {failed && <p role="alert">{consentCopy.text('/source_770e38c27aa82da0e09d9ace')}</p>}
  </div>
}

export function CoverImageApproval({ review }: { review: NonNullable<McpApproval['coverImageReview']>; zh: boolean }) {
  const { lang } = useTranslation()
  const consentCopy = useConsentCopy()
  const artifact = review.artifact && ({
    'candidate-image': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_33fa9ca2dc205ecfdeb2fa15'), draft: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_a4b6796dc53b6d99063b06ae'),
    'retained-response': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_6a8a323960b0dd92491c0dca'),
    'provider-receipt': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_ebe41ac8ab55c3cee33ff61b'), 'input-manifest': (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_b84fff8cc14db30e765f1577'),
  })[review.artifact](lang)
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.title}{review.runId && ` · #${review.runId}`}{artifact && ` · ${artifact}`}</p>
    {review.connection && <p>{review.connection}</p>}
    {review.sources && <>
      <p>{consentCopy.text('/source_4712986c13e43eabe24a8bf6')}</p>
      <pre className="max-h-44 overflow-auto whitespace-pre-wrap">{JSON.stringify({
        [consentCopy.text('/source_97ab76b41a43da33b763d808')]: review.title,
        [consentCopy.text('/source_ef64ed2da64989391ab8412e')]: review.sources.description,
        [consentCopy.text('/source_1347a72dafe9f2efeb373aa5')]: review.sources.genres,
        [consentCopy.text('/source_31c85f97be14a69d47099753')]: review.sources.prompt,
      }, null, 2)}</pre>
    </>}
    {review.unresolvedPrevious && <p role="status">{consentCopy.text('/source_20bfdb25988066135258035c')}</p>}
    {(review.action === 'recover' || review.action === 'repair') && <p>{consentCopy.text('/source_feee635c0067878c86cddc49')}</p>}
    {review.action === 'stop' && <p>{consentCopy.text('/source_1453e031fa943218cbaeff47')}</p>}
    {review.digest && <code className="break-all">{review.digest}</code>}
    {review.image && <ApprovalMediaPreview media={review.image} label={consentCopy.text('/source_a91d7ba7c354408ee0485f54')} />}
  </div>
}

export function VisualApprovalImage({ app, operationId, imageKey, asset, onViewed }: {
  app: McpApplication; operationId: string; imageKey: string; onViewed: (key: string) => void; zh: boolean
  asset: { alt: string; width: number; height: number; license: string; decision: { decision: 'approved' | 'rejected'; note: string } }
}) {
  const consentCopy = useConsentCopy()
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
      ? (consentCopy.text('/source_3da0f8cbd4e3963f0309d1e0')) : (consentCopy.text('/source_2f0cc35802d2c0579de92a9d'))}</summary>
    {failed ? <p role="alert">{consentCopy.text('/source_715b5741986d3fd5a402569a')}</p>
      : url ? <img src={url} alt={asset.alt} className="mx-auto max-h-72 max-w-full object-contain"
        onLoad={() => { if (app.observeVisualApprovalImage(operationId, imageKey)) onViewed(imageKey) }}
        onError={() => setFailed(true)} />
        : requested && <p role="status">{consentCopy.text('/source_8ca234fd87c0f46f1e581cb4')}</p>}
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
