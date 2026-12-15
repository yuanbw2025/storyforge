import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { sha256MediaData } from '../../lib/product-production/media-blob-store'

type Source = { data: ArrayBuffer; asset: { contentHash: string; mimeType: string; durationMs: number | null } }
type Props = { identityKey: string; expectedContentHash: string; loadSource: () => Promise<Source>; disabled: boolean }

/** A read-only original for A/B comparison. It exposes no audition capture,
 * review callback, author command or adoption interface. The parent unmounts
 * the candidate audition before mounting this player. */
export default function OriginalAudioComparisonPlayer({ identityKey, expectedContentHash, loadSource, disabled }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const [source, setSource] = useState<{ url: string; contentHash: string; durationMs: number } | null>(null)
  const [error, setError] = useSfProjectMessageState(''), [attempt, setAttempt] = useState(0)
  const audio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => {
    let active = true, url: string | null = null
    setSource(null); setError('')
    void (async () => {
      const loaded = await loadSource(), asset = { ...loaded.asset }, data = loaded.data.slice(0)
      if (data.byteLength < 1 || data.byteLength > 32 * 1024 * 1024 || asset.contentHash !== expectedContentHash
        || !['audio/wav', 'audio/ogg', 'audio/mpeg', 'audio/mp4'].includes(asset.mimeType)
        || asset.durationMs === null || !Number.isFinite(asset.durationMs) || asset.durationMs <= 0
        || await sha256MediaData(data) !== expectedContentHash) throw new SfProjectCopyError("/source_3af22a7b379bbf848017179e", '原始对照音频与准确来源字节不一致')
      if (!active) return
      url = URL.createObjectURL(new Blob([data], { type: asset.mimeType }))
      setSource({ url, contentHash: asset.contentHash, durationMs: asset.durationMs })
    })().catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false; if (url) URL.revokeObjectURL(url) }
  }, [identityKey, expectedContentHash, loadSource, attempt, setError])
  useEffect(() => {
    const player = audio.current
    if (disabled) player?.pause()
    return () => player?.pause()
  }, [disabled, source?.url])
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === 'hidden') audio.current?.pause() }
    document.addEventListener('visibilitychange', hidden)
    return () => document.removeEventListener('visibilitychange', hidden)
  }, [])
  return <section aria-label={sfProjectCopy.text("/source_8331d2e2cfa343b19c57af2d")}>
    <p><SfProjectMessage id="/source_de5447359e769f9db446075e" /></p>
    {error ? <><p role="alert">{error}</p><button className="lf-action" disabled={disabled} onClick={() => setAttempt(value => value + 1)}><SfProjectMessage id="/source_19182bf016481e034a7bd987" /></button></>
      : source ? <><p><SfProjectMessage id="/source_a4f8db5f8cf91dd4e962e923" params={{p0: (source.durationMs), p1: (source.contentHash.slice(0, 12))}} /></p>
        <audio ref={audio} aria-label={sfProjectCopy.text("/source_75c85b528233c55b3a16dd52")} src={source.url} controls={!disabled} preload="none" style={{ width: '100%', maxWidth: 480 }}
          onPlay={() => { if (disabled || document.visibilityState === 'hidden') audio.current?.pause() }}
          onError={() => { audio.current?.pause(); setError(new SfProjectCopyText("/source_62a0a56b989eb9597dcaa212", '原始对照音频无法播放，请重新核对准确字节')) }}/></>
        : <p role="status"><SfProjectMessage id="/source_5132422c4db1bca253c770cb" /></p>}
  </section>
}
