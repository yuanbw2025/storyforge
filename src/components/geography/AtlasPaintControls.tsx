import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import type { AtlasGeometry } from '../../lib/world-map/atlas/geometry'
import { DEFAULT_ATLAS_LAYERS } from '../../lib/world-map/atlas/layers'
import { drawLabels, drawTerrain } from '../../lib/world-map/atlas/paint'
import { drawEnhancedAtlas } from '../../lib/world-map/atlas/enhance'
import { generateAtlasPaintPreview, loadStoredAtlasArtwork, readAtlasPaintFileForStyleV1, renderAtlasPaintReferenceV1,
  type AtlasPaintPreview } from '../../lib/world-map/atlas/paint-preview'
import { atlasTerrainHash, createAtlasPaintPackageDownload, type AtlasPaintPackageV2 } from '../../lib/world-map/atlas/paint-package'
import { atlasImageConfig, atlasImageConnectionProblem, defaultAtlasImageConnection, readAtlasImageConnection,
  resolveAtlasImagePresetV1, saveAtlasImageConnection, type AtlasImageConnection } from '../../lib/world-map/atlas/image-connection'
import {
  ATLAS_VIEW_ARTWORK_CHANGED, ATLAS_VIEW_MODE_CHANGED, atlasViewModeKey, clearDamagedAtlasView, inspectAtlasViewCache,
  readAtlasView, readAtlasViewMode, rememberAtlasViewMode, removeAtlasView, saveAtlasView,
} from '../../lib/authoring/atlas-view-cache'
import {
  AtlasPaintDraftConflict, atlasPaintSessionRevision, clearAtlasPaintDrafts, clearTemporaryAtlasPaint, consumeAtlasPaintDraft,
  listAtlasPaintDrafts, prepareAtlasPaintDraft, publishAtlasPaintDraft, readTemporaryAtlasPaint, showTemporaryAtlasPaint,
  setTemporaryAtlasPaintMode, subscribeAtlasPaintSession, type AtlasPaintDraft, type AtlasPaintNode, type AtlasPaintTarget,
} from '../../lib/authoring/atlas-paint-session'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../../lib/agent/run/hash'
import { hashNarrativeBlobV1 } from '../../lib/narrative-domain/sha256'
import type { AtlasViewStyle } from '../../lib/world-map/atlas/view-style'
import type { AtlasSymbolStyle } from '../../lib/world-map/atlas/symbols'

interface Props {
  geometry: AtlasGeometry; seed: string; sheet?: HTMLImageElement
  style?: AtlasViewStyle; symbols?: AtlasSymbolStyle; paintNode?: AtlasPaintNode
  geometryMode: NonNullable<AtlasPaintTarget['geometry']>
  onChange: (image: HTMLImageElement | undefined, art?: AtlasPaintPreview) => void
}
function download(data: Blob, filename: string) {
  const url = URL.createObjectURL(data), anchor = document.createElement('a')
  anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
interface Surface { art: AtlasPaintPreview; image: HTMLImageElement; key: string }
interface Candidate extends Surface { preview: string; original: string; draft?: AtlasPaintDraft }

export default function AtlasPaintControls({ geometry, seed, sheet, style = 'painted', symbols = 'watercolor', paintNode, geometryMode, onChange }: Props) {
  const ownerKey = paintNode?.ownerKey
  const worldNodeId = paintNode?.worldNodeId
  const expectedRevision = paintNode?.expectedRevision
  const paintTarget = useMemo<AtlasPaintTarget | undefined>(() => worldNodeId != null && expectedRevision
    ? { worldNodeId, expectedRevision, style, symbols, geometry: geometryMode } : undefined,
  [worldNodeId, expectedRevision, style, symbols, geometryMode])
  const sfProjectCopy = useSfProjectCopy()
  const {lang} = useTranslation()

  const key = JSON.stringify(geometry) + seed + style + symbols + (ownerKey || '') + (expectedRevision || '') + geometryMode
  const currentKey = useRef(key); currentKey.current = key
  const nativeSession = useRef({ channel: 'author' } as const).current
  useSyncExternalStore(subscribeAtlasPaintSession, atlasPaintSessionRevision)
  const drafts = ownerKey && paintTarget ? listAtlasPaintDrafts(ownerKey, paintTarget) : []
  const temporary = ownerKey && paintTarget ? readTemporaryAtlasPaint(ownerKey, paintTarget) : undefined
  const [selectedDraftId, selectDraft] = useState<string>()
  const draft = drafts.find(item => item.candidateId === selectedDraftId) ?? drafts[drafts.length - 1]
  const globalConfig = useAIConfigStore(s => s.config), presets = useAIConfigStore(s => s.presets)
  const [connection, setConnection] = useState(readAtlasImageConnection)
  const config = useMemo(() => resolveAtlasImagePresetV1(connection, presets, globalConfig), [connection, globalConfig, presets])
  const aspect = geometry.width / geometry.height
  const problem = atlasImageConnectionProblem(connection, config, lang)
    || (aspect < 1 / 3 || aspect > 6 ? sfProjectCopy.text("/source_b7ac2e6a28c5cc8016b406f2") : '')
  const [busy, setBusy] = useState(false), [restoring, setRestoring] = useState(false)
  const [error, setError] = useSfProjectMessageState(''), [saved, setSaved] = useState(false)
  const [candidateState, setCandidate] = useState<Candidate>()
  const [acceptedState, setAccepted] = useState<Surface>()
  const [stale, setStale] = useState<AtlasPaintPackageV2>()
  const [fingerprint, setFingerprint] = useState<{ key: string; hash: string }>()
  const [enabled, setEnabled] = useState(false)
  const [artworkRevision, refreshArtwork] = useState(0)
  const candidate = candidateState?.key === key && candidateState.draft === draft ? candidateState : undefined
  const accepted = acceptedState?.key === key ? acceptedState : undefined
  const controller = useRef<AbortController | null>(null), epoch = useRef(0)
  const invalidate = useCallback(() => { epoch.current++; controller.current?.abort(); controller.current = null }, [])
  const modeKey = atlasViewModeKey(ownerKey, style, symbols)
  const rememberMode = (value: boolean) => temporary
    ? setTemporaryAtlasPaintMode(temporary, value) : rememberAtlasViewMode(ownerKey, style, symbols, value)
  useEffect(() => {
    setBusy(false); setCandidate(undefined)
    return () => {
      invalidate()
      clearAtlasPaintDrafts(nativeSession)
    }
  }, [key, invalidate, nativeSession])

  useEffect(() => {
    let active = true
    setAccepted(undefined); setStale(undefined); setError(''); setSaved(false); setEnabled(false)
    setRestoring(true); onChange(undefined)
    void (async () => {
      try {
        const hash = await atlasTerrainHash(geometry, seed)
        if (!active) return
        setFingerprint({ key, hash })
        if (!ownerKey) return
        let art: AtlasPaintPreview
        let image: HTMLImageElement
        let persisted = false
        if (temporary) {
          art = temporary.art
          image = new Image()
          image.src = art.image
          await image.decode()
        } else {
          const entry = await readAtlasView(ownerKey, style, symbols)
          if (!active || !entry) return
          if (entry.error) setError(entry.error)
          if (entry.art.geometryHash !== hash) { setStale(entry.art); return }
          const display = await loadStoredAtlasArtwork(entry.art, geometry, hash)
          art = display.art
          image = display.image
          persisted = !entry.error
        }
        if (!active) return
        setAccepted({ art, image, key }); setSaved(persisted)
        const enhanced = temporary?.enabled ?? readAtlasViewMode(ownerKey, style, symbols) !== 'procedural'
        setEnabled(enhanced); if (enhanced) onChange(image, art)
      } catch (cause) { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
      finally { if (active) setRestoring(false) }
    })()
    return () => { active = false }
  }, [key, ownerKey, geometry, seed, style, symbols, onChange, artworkRevision, temporary, setError])

  useEffect(() => {
    if (!ownerKey) return
    const refresh = (event: Event) => {
      if ((event as CustomEvent<string>).detail === modeKey) refreshArtwork(value => value + 1)
    }
    window.addEventListener(ATLAS_VIEW_ARTWORK_CHANGED, refresh)
    return () => window.removeEventListener(ATLAS_VIEW_ARTWORK_CHANGED, refresh)
  }, [modeKey, ownerKey])

  useEffect(() => {
    if (!ownerKey || !accepted || !saved || temporary) return
    const syncMode = (event: Event) => {
      const changedKey = event instanceof StorageEvent ? event.key : (event as CustomEvent<string>).detail
      if (changedKey !== modeKey) return
      const showArtwork = readAtlasViewMode(ownerKey, style, symbols) !== 'procedural'
      setEnabled(showArtwork)
      onChange(showArtwork ? accepted.image : undefined, showArtwork ? accepted.art : undefined)
    }
    window.addEventListener(ATLAS_VIEW_MODE_CHANGED, syncMode)
    window.addEventListener('storage', syncMode)
    return () => {
      window.removeEventListener(ATLAS_VIEW_MODE_CHANGED, syncMode)
      window.removeEventListener('storage', syncMode)
    }
  }, [ownerKey, accepted, saved, modeKey, onChange, style, symbols, temporary])

  const changeConnection = (next: AtlasImageConnection) => {
    setConnection(next)
    try { saveAtlasImageConnection(next) } catch { setError(new SfProjectCopyText("/source_a8942ec55f5df0bc7bcba553", '图片连接选择未能保存；当前选择仍可使用。')) }
  }
  const renderCandidate = useCallback(async (art: AtlasPaintPreview): Promise<Candidate> => {
    const image = new Image(); image.src = art.image; await image.decode()
    const render = (enhance: boolean) => {
      const terrain = enhance ? art.version === 2 ? drawEnhancedAtlas(geometry, seed, image, style, DEFAULT_ATLAS_LAYERS, sheet, lang)
        : drawTerrain(geometry, seed, sheet, DEFAULT_ATLAS_LAYERS, image, 'painted', true, lang)
        : drawTerrain(geometry, seed, sheet, DEFAULT_ATLAS_LAYERS, undefined, style, true, lang)
      const canvas = document.createElement('canvas'); canvas.width = terrain.width; canvas.height = terrain.height
      const c = canvas.getContext('2d')!; c.drawImage(terrain, 0, 0)
      c.scale(canvas.width / geometry.width, canvas.height / geometry.height)
      drawLabels(c, geometry, 1, !!sheet, { locale: lang, sheet: style === 'painted' && !enhance ? undefined : sheet,
        fullDetail: true, screenScale: 1, style: style === 'sketch' ? 'sketch' : 'illustrated' })
      return canvas.toDataURL('image/jpeg', 0.9)
    }
    return { art, image, preview: render(true), original: render(false), key }
  }, [geometry, key, seed, sheet, style, lang])
  useEffect(() => {
    if (!draft) return
    let active = true
    void renderCandidate(draft.art).then(preview => {
      if (active) setCandidate({ ...preview, draft })
    }).catch(cause => {
      if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
    })
    return () => { active = false }
  }, [draft, renderCandidate, setError])

  const readSavedArtworkHash = async () => {
    if (!ownerKey) return null
    const entry = await readAtlasView(ownerKey, style, symbols, { persistedOnly: true })
    return entry ? hashCanonicalValue(entry.art) : null
  }
  const prepare = async (art: AtlasPaintPreview, ticket: number, oldArtHash: string | null, sourceSha256?: string) => {
    if (!ownerKey || !paintTarget) {
      const preview = await renderCandidate(art)
      if (epoch.current === ticket) setCandidate(preview)
      return
    }
    const next = await prepareAtlasPaintDraft({ candidateId: 'op_' + crypto.randomUUID(), ownerKey,
      target: paintTarget, session: nativeSession, art, oldArtHash, sourceSha256 })
    if (epoch.current !== ticket) return
    clearAtlasPaintDrafts(nativeSession)
    publishAtlasPaintDraft(next)
    selectDraft(next.candidateId)
  }
  const generate = async () => {
    if (controller.current || problem || !config || fingerprint?.key !== key) return
    const ticket = ++epoch.current, abort = new AbortController(), locale = lang
    controller.current = abort; setBusy(true); setError('')
    const timer = window.setTimeout(() => abort.abort(new SfProjectCopyError("/source_db778015752457615a264a66", '已等待 90 秒，已停止等待。服务端可能仍在处理，请核对结果后再决定是否重试。')), 90_000)
    try {
      const oldArtHash = await readSavedArtworkHash()
      const frame = await renderAtlasPaintReferenceV1({ geometry, seed, sheet, style })
      if (epoch.current !== ticket) return
      const art = await generateAtlasPaintPreview({ geometry, seed, ...frame, aiConfig: atlasImageConfig(connection, config, locale),
        locale, imageModel: connection.model, protocol: connection.protocol, style, symbols, signal: abort.signal })
      await prepare(art, ticket, oldArtHash)
    } catch (cause) { if (epoch.current === ticket) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally {
      clearTimeout(timer); if (controller.current === abort) controller.current = null
      if (epoch.current === ticket) setBusy(false)
    }
  }
  const adoptCandidate = async () => {
    if (!candidate) return
    const { draft: selected, art } = candidate
    setBusy(true)
    setError('')
    let persisted = false
    let saveError: SfProjectCopyText | undefined
    try {
      if (selected && ownerKey) await consumeAtlasPaintDraft(selected, async () => {
        if (selected.staleAtReceipt || currentKey.current !== key) throw new AtlasPaintDraftConflict()
        if (art.version === 1) {
          await showTemporaryAtlasPaint(selected, art, () => {
            if (currentKey.current !== key) throw new AtlasPaintDraftConflict()
          })
          return
        }
        try {
          await saveAtlasView(ownerKey, art, { assertCurrent: live => {
            const liveHash = live ? hashCanonicalValueInTransactionV1(live) : null
            if (currentKey.current !== key || liveHash !== selected.oldArtHash) throw new AtlasPaintDraftConflict()
          } })
          persisted = true
          clearTemporaryAtlasPaint(temporary)
        } catch (cause) {
          if (cause instanceof AtlasPaintDraftConflict) throw cause
          saveError = new SfProjectCopyText('/source_81ee4d6a0611e87775699c56', '增强图本机保存失败，当前仅本次查看可用。请导出底图包保留结果。')
        }
      })
      if (currentKey.current !== key) return
      setAccepted(candidate); setCandidate(undefined); setEnabled(true); setStale(undefined); setSaved(persisted)
      onChange(candidate.image, art)
      if (art.version === 2) rememberAtlasViewMode(ownerKey, style, symbols, true)
      if (saveError) setError(saveError)
    } catch (cause) { if (currentKey.current === key) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { if (currentKey.current === key) setBusy(false) }
  }
  const rejectCandidate = async () => {
    if (!candidate?.draft) { setCandidate(undefined); return }
    try { await consumeAtlasPaintDraft(candidate.draft, () => Promise.resolve()) }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  }
  const remove = async () => {
    const capturedKey = key; setBusy(true)
    try {
      if (temporary) {
        if (!clearTemporaryAtlasPaint(temporary)) throw new AtlasPaintDraftConflict()
      } else if (ownerKey) await removeAtlasView(ownerKey, style, symbols)
      if (currentKey.current !== capturedKey) return
      setAccepted(undefined); setStale(undefined); setEnabled(false); setSaved(false); setError(''); onChange(undefined)
      if (!temporary) rememberAtlasViewMode(ownerKey, style, symbols, false)
    } catch { if (currentKey.current === capturedKey) setError(new SfProjectCopyText("/source_4e49e5021230ce4748a4f3de", '移除本机增强图失败，原图已保留，请重试。')) }
    finally { if (currentKey.current === capturedKey) setBusy(false) }
  }
  const clearBrokenCache = async () => {
    if (!ownerKey || fingerprint?.key !== key) return
    setBusy(true)
    try {
      const cache = await inspectAtlasViewCache(ownerKey, style, symbols, { geometry, terrainHash: fingerprint.hash })
      if (currentKey.current !== key) return
      if (cache.state === 'damaged') await clearDamagedAtlasView(ownerKey, style, symbols, cache.revision)
      else if (cache.state !== 'absent') throw new SfProjectCopyError('/source_f7c1772a7955bdd807a58234', '本机底图已变更或无法确认归属，请重新打开地图核对。')
      if (currentKey.current === key) setError('')
    } catch (cause) {
      if (currentKey.current === key) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText('/source_bf9a3046784ca0bb01c74fb8', '清除本机查看缓存失败。')))
    } finally {
      if (currentKey.current === key) setBusy(false)
    }
  }
  const exportPackage = (art: AtlasPaintPreview) => {
    const { blob } = createAtlasPaintPackageDownload(art)
    download(blob, sfProjectCopy.text('/source_64caa0d718dfc448d8b128d2'))
  }
  return <section aria-label={sfProjectCopy.text("/source_b5636b2ac7c2adb3472c9b71")} className="max-h-[52%] shrink-0 overflow-y-auto border-b border-border bg-bg-base px-4 py-3 text-sm text-text-primary">
    <div className="flex flex-wrap items-center gap-3">
      <label><SfProjectMessage id="/source_e6a1ab1a1cd0a202cfe30e3b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a4a77f8c355a18bd5b15008d")} value={enabled ? 'ai' : 'native'} disabled={busy || restoring} onChange={event => {
        const value = event.target.value === 'ai'; setEnabled(value); rememberMode(value)
        onChange(value ? accepted?.image : undefined, value ? accepted?.art : undefined)
      }} className="rounded border border-border bg-bg-base px-2 py-1"><option value="native"><SfProjectMessage id="/source_387c83a4e7d8580a4c2e4061" /></option><option value="ai"><SfProjectMessage id="/source_4034ff4fbd25f2f20aded67b" /></option></select>)}} /></label>
      <strong role="status"><SfProjectMessage id="/source_51106704a4125444a27d17d0" params={{p0: (enabled && accepted ? accepted.art.version === 2 ? getSfHelperCopy().text("/source_4416f2271db1cff67e87cf0e") : getSfHelperCopy().text("/source_83f8971a64cc78b067701139") : getSfHelperCopy().text("/source_387c83a4e7d8580a4c2e4061"))}} /></strong>
      {accepted?.art.version === 2 && <span className="text-xs text-text-muted">{accepted.art.source.provider === 'import' ? sfProjectCopy.text('/source_47d9948da11ff7bc97d38b77') : accepted.art.source.model} · {saved ? <SfProjectMessage5 id="/source_222d117afcedd93037a6f247" /> : <SfProjectMessage2 id="/source_b44bb94ed74184e2e7b2978d" />}</span>}
      {restoring && <span><SfProjectMessage id="/source_e87fb9db7248da79d0df13af" /></span>}
    </div>
    <details className="mt-2" open={enabled && !accepted || undefined}>
      <summary className="cursor-pointer"><SfProjectMessage id="/source_9745f602a57f4e8d45d7d825" /></summary>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label><SfProjectMessage id="/source_6cb281d7b1ba954381cd7403" params={{p0: (<select aria-label={sfProjectCopy.text("/source_5aefe117d1fe9ab975e8b31a")} value={connection.presetId} disabled={busy} onChange={event => {
          const id = event.target.value, preset = presets.find(p => p.id === id)
          changeConnection(defaultAtlasImageConnection(id === '$current' ? globalConfig : preset?.config, id))
        }} className="rounded border border-border bg-bg-base px-2 py-1"><option value=""><SfProjectMessage id="/source_dff19bf8afb7405bc77dfdbf" /></option>
          <option value="$current"><SfProjectMessage id="/source_feb762390843d314f7446b0d" /></option>
          {presets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_a48d8b2d3e9bd8c6deba0c77" params={{p0: (<select aria-label={sfProjectCopy.text("/source_6f5d6ebceb5423c7fbe2e9ed")} value={connection.protocol} disabled={busy} onChange={event => changeConnection({ ...connection,
          protocol: event.target.value as AtlasImageConnection['protocol'], capability: 'unknown' })} className="rounded border border-border bg-bg-base px-2 py-1">
          <option value="agnes"><SfProjectMessage id="/source_8d07d479b29d234a526c8275" /></option><option value="openai-edit"><SfProjectMessage id="/source_a9714c4d1842ffadb0623055" /></option><option value="gemini-interactions"><SfProjectMessage id="/source_3303c65b1ce994dca62e1591" /></option></select>)}} /></label>
        <label><SfProjectMessage id="/source_2743240d28fa0d0305e42e9c" params={{p0: (<input aria-label={sfProjectCopy.text("/source_1825568628cf1012d58712e9")} value={connection.model} disabled={busy} className="w-52 rounded border border-border bg-bg-base px-2 py-1"
          onChange={event => changeConnection({ ...connection, model: event.target.value, capability: 'unknown' })}/>)}} /></label>
        <label><SfProjectMessage id="/source_10844fa267e17c321251d81f" params={{p0: (<select aria-label={sfProjectCopy.text("/source_f70e580c66f15d59a226ac76")} value={connection.capability} disabled={busy} onChange={event => changeConnection({ ...connection,
          capability: event.target.value as AtlasImageConnection['capability'] })} className="rounded border border-border bg-bg-base px-2 py-1">
          <option value="unknown"><SfProjectMessage3 id="/source_8ff3a0f84e739b859f08303a" /></option><option value="text"><SfProjectMessage id="/source_934552786a27d9f6bbcc9651" /></option><option value="vision"><SfProjectMessage id="/source_97097b3fe854ff31e4ece338" /></option>
          <option value="text-to-image"><SfProjectMessage id="/source_61d072603234d5b5ad62c598" /></option><option value="reference-image"><SfProjectMessage id="/source_04f4c41b8fe7a856104adddd" /></option></select>)}} /></label>
        <button type="button" disabled={busy || restoring || !!problem || !!candidate || !!draft || fingerprint?.key !== key} onClick={() => { void generate() }}>{busy ? <SfProjectMessage5 id="/source_049138548e538f9dbb874c4a" /> : <SfProjectMessage2 id="/source_213df8757e3123c6a805ac77" />}</button>
        {busy && controller.current && <button type="button" onClick={() => controller.current?.abort(new SfProjectCopyError("/source_f1a0646d7144c2a0839d1ca4", '已停止等待。服务端可能仍在处理，请核对后再重试。'))}><SfProjectMessage3 id="/source_a05d2ba20af6edb605b1b150" /></button>}
      </div>
      <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_86e77e99d5d3edcc588bf7c7" params={{p0: (problem || getSfHelperCopy().text("/source_9bc5e568f48f15be56ce1ad8"))}} /></p>
    </details>
    <div className="mt-2 flex flex-wrap items-center gap-4">
      <label className="cursor-pointer"><SfProjectMessage id="/source_ecb3c38922d64d7885af0698" params={{p0: (<input aria-label={sfProjectCopy.text("/source_861601407cf1151f5f81f872")} type="file" accept="image/png,image/jpeg,image/webp,.json" className="sr-only" disabled={busy || restoring} onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file || busy || fingerprint?.key !== key) return
        const ticket = ++epoch.current; setError(''); setBusy(true)
        try {
          const oldArtHash = await readSavedArtworkHash()
          const art = await readAtlasPaintFileForStyleV1(file, geometry, seed, { terrainHash: fingerprint.hash, style, symbols })
          await prepare(art, ticket, oldArtHash, ownerKey ? await hashNarrativeBlobV1(file) : undefined)
        } catch (cause) { if (epoch.current === ticket) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
        finally { if (epoch.current === ticket) setBusy(false) }
      }}/>)}} /></label>
      {accepted && <><button type="button" onClick={() => exportPackage(accepted.art)}><SfProjectMessage id="/source_a2e27d465e0104d8e896dd3c" /></button><button type="button" disabled={busy} onClick={() => { void remove() }}><SfProjectMessage id="/source_57b8a59de71f02e8afc28b5c" /></button></>}
    </div>
    {stale && <div role="status" className="mt-2 text-amber-500"><SfProjectMessage id="/source_2726abf7243189280560d5be" params={{p0: (<button onClick={() => exportPackage(stale)}><SfProjectMessage id="/source_0371e73c858311eda6f93b7f" /></button>), p1: (<button disabled={busy} onClick={() => { void remove() }}><SfProjectMessage id="/source_1f9fb00b9e076e766f78676b" /></button>)}} /></div>}
    {accepted?.art.version === 1 && <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_d4d9e918dfd28d8f2c9b389f" /></p>}
    {accepted?.art.version === 2 && <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_8c558da938f6291c18bb948b" /></p>}
    {error && <p role="alert" className="mt-2 text-red-400">{error}
      {ownerKey && !accepted && !stale && <button type="button" disabled={busy || !temporary && fingerprint?.key !== key}
        onClick={() => { void (temporary ? remove() : clearBrokenCache()) }}><SfProjectMessage id="/source_5084a3e15a6e5e7fabb1430a" /></button>}</p>}
    {drafts.length > 1 && <label className="mt-3 block"><SfProjectMessage id="/source_18d06cb6fb0ca5f6ce087726" />
      <select className="ml-2 rounded border border-border bg-bg-base px-2 py-1" value={draft?.candidateId}
        disabled={busy} onChange={event => selectDraft(event.target.value)}>
        {drafts.map((item, index) => <option key={item.candidateId} value={item.candidateId}>
          {sfProjectCopy.text('/source_eb1e7539e04740fb34179ecb', { p0: item.session.channel === 'mcp' ? 'MCP' : sfProjectCopy.text('/source_26c963fc9a630433c97c9428'), p1: index + 1 })}
        </option>)}
      </select>
    </label>}
    {candidate && <div className="mt-3"><p><SfProjectMessage id="/source_0a3894841a88a760fa2e048c" /></p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2"><figure><figcaption><SfProjectMessage id="/source_ad38ea297d83398822aad0be" /></figcaption><img src={candidate.original} alt={sfProjectCopy.text("/source_975cbc478f5ad46cb31c7b2d")} className="max-h-72 max-w-full"/></figure>
        <figure><figcaption><SfProjectMessage id="/source_af6adb04c5ea5c7e74516cd6" /></figcaption><img src={candidate.preview} alt={sfProjectCopy.text("/source_f50171bf290e495f592da907")} className="max-h-72 max-w-full"/></figure></div>
      <div className="mt-2 flex gap-4"><button type="button" disabled={busy} onClick={() => { void adoptCandidate() }}><SfProjectMessage id="/source_de348b752a5955a65d096f52" /></button><button type="button" disabled={busy} onClick={() => { void rejectCandidate() }}><SfProjectMessage4 id="/source_c05f133fd5b0d1ea8278e86d" /></button>
        <button type="button" onClick={() => download(createAtlasPaintPackageDownload(candidate.art).blob, sfProjectCopy.text("/source_d54d58b071b25a0f7255a5dc"))}><SfProjectMessage id="/source_48d2d6e0ed09703ebe33aa4a" /></button></div>
    </div>}
  </section>
}
