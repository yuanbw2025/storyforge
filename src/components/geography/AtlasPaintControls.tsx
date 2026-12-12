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
  const problem = atlasImageConnectionProblem(connection, config)
    || (aspect < 1 / 3 || aspect > 6 ? '此地图过于狭长，当前图片接口需先分区增强；程序地图仍可完整使用。' : '')
  const [busy, setBusy] = useState(false), [restoring, setRestoring] = useState(false)
  const [error, setError] = useState(''), [saved, setSaved] = useState(false)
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
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : String(cause)) }
      finally { if (active) setRestoring(false) }
    })()
    return () => { active = false }
  }, [key, ownerKey, geometry, seed, style, symbols, onChange, artworkRevision, temporary])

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
    try { saveAtlasImageConnection(next) } catch { setError('图片连接选择未能保存；当前选择仍可使用。') }
  }
  const renderCandidate = useCallback(async (art: AtlasPaintPreview): Promise<Candidate> => {
    const image = new Image(); image.src = art.image; await image.decode()
    const render = (enhance: boolean) => {
      const terrain = enhance ? art.version === 2 ? drawEnhancedAtlas(geometry, seed, image, style, DEFAULT_ATLAS_LAYERS, sheet)
        : drawTerrain(geometry, seed, sheet, DEFAULT_ATLAS_LAYERS, image, 'painted')
        : drawTerrain(geometry, seed, sheet, DEFAULT_ATLAS_LAYERS, undefined, style)
      const canvas = document.createElement('canvas'); canvas.width = terrain.width; canvas.height = terrain.height
      const c = canvas.getContext('2d')!; c.drawImage(terrain, 0, 0)
      c.scale(canvas.width / geometry.width, canvas.height / geometry.height)
      drawLabels(c, geometry, 1, !!sheet, { sheet: style === 'painted' && !enhance ? undefined : sheet,
        fullDetail: true, screenScale: 1, style: style === 'sketch' ? 'sketch' : 'illustrated' })
      return canvas.toDataURL('image/jpeg', 0.9)
    }
    return { art, image, preview: render(true), original: render(false), key }
  }, [geometry, key, seed, sheet, style])
  useEffect(() => {
    if (!draft) return
    let active = true
    void renderCandidate(draft.art).then(preview => {
      if (active) setCandidate({ ...preview, draft })
    }).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : String(cause))
    })
    return () => { active = false }
  }, [draft, renderCandidate])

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
    const ticket = ++epoch.current, abort = new AbortController()
    controller.current = abort; setBusy(true); setError('')
    const timer = window.setTimeout(() => abort.abort(Error('已等待 90 秒，已停止等待。服务端可能仍在处理，请核对结果后再决定是否重试。')), 90_000)
    try {
      const oldArtHash = await readSavedArtworkHash()
      const frame = await renderAtlasPaintReferenceV1({ geometry, seed, sheet, style })
      if (epoch.current !== ticket) return
      const art = await generateAtlasPaintPreview({ geometry, seed, ...frame, aiConfig: atlasImageConfig(connection, config),
        imageModel: connection.model, protocol: connection.protocol, style, symbols, signal: abort.signal })
      await prepare(art, ticket, oldArtHash)
    } catch (cause) { if (epoch.current === ticket) setError(cause instanceof Error ? cause.message : String(cause)) }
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
    let saveError = ''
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
          saveError = '增强图本机保存失败，当前仅本次查看可用。请导出底图包保留结果。'
        }
      })
      if (currentKey.current !== key) return
      setAccepted(candidate); setCandidate(undefined); setEnabled(true); setStale(undefined); setSaved(persisted)
      onChange(candidate.image, art)
      if (art.version === 2) rememberAtlasViewMode(ownerKey, style, symbols, true)
      if (saveError) setError(saveError)
    } catch (cause) { if (currentKey.current === key) setError(cause instanceof Error ? cause.message : String(cause)) }
    finally { if (currentKey.current === key) setBusy(false) }
  }
  const rejectCandidate = async () => {
    if (!candidate?.draft) { setCandidate(undefined); return }
    try { await consumeAtlasPaintDraft(candidate.draft, () => Promise.resolve()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)) }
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
    } catch { if (currentKey.current === capturedKey) setError('移除本机增强图失败，原图已保留，请重试。') }
    finally { if (currentKey.current === capturedKey) setBusy(false) }
  }
  const clearBrokenCache = async () => {
    if (!ownerKey || fingerprint?.key !== key) return
    setBusy(true)
    try {
      const cache = await inspectAtlasViewCache(ownerKey, style, symbols, { geometry, terrainHash: fingerprint.hash })
      if (currentKey.current !== key) return
      if (cache.state === 'damaged') await clearDamagedAtlasView(ownerKey, style, symbols, cache.revision)
      else if (cache.state !== 'absent') throw Error('本机底图已变更或无法确认归属，请重新打开地图核对。')
      if (currentKey.current === key) setError('')
    } catch (cause) {
      if (currentKey.current === key) setError(cause instanceof Error ? cause.message : '清除本机查看缓存失败。')
    } finally {
      if (currentKey.current === key) setBusy(false)
    }
  }
  const exportPackage = (art: AtlasPaintPreview) => {
    const { blob, filename } = createAtlasPaintPackageDownload(art)
    download(blob, filename)
  }
  return <section aria-label="地图美术增强" className="max-h-[52%] shrink-0 overflow-y-auto border-b border-border bg-bg-base px-4 py-3 text-sm text-text-primary">
    <div className="flex flex-wrap items-center gap-3">
      <label>制作方式 <select aria-label="地图制作方式" value={enabled ? 'ai' : 'native'} disabled={busy || restoring} onChange={event => {
        const value = event.target.value === 'ai'; setEnabled(value); rememberMode(value)
        onChange(value ? accepted?.image : undefined, value ? accepted?.art : undefined)
      }} className="rounded border border-border bg-bg-base px-2 py-1"><option value="native">程序绘制</option><option value="ai">AI 美术增强</option></select></label>
      <strong role="status">当前显示：{enabled && accepted ? accepted.art.version === 2 ? 'AI 增强（地貌范围约束）' : '旧版图片底图' : '程序绘制'}</strong>
      {accepted?.art.version === 2 && <span className="text-xs text-text-muted">{accepted.art.source.model} · {saved ? '已保存到本机' : '仅本次查看'}</span>}
      {restoring && <span>正在恢复本机增强图…</span>}
    </div>
    <details className="mt-2" open={enabled && !accepted || undefined}>
      <summary className="cursor-pointer">图片连接与增强候选</summary>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label>图片连接 <select aria-label="地图图片连接" value={connection.presetId} disabled={busy} onChange={event => {
          const id = event.target.value, preset = presets.find(p => p.id === id)
          changeConnection(defaultAtlasImageConnection(id === '$current' ? globalConfig : preset?.config, id))
        }} className="rounded border border-border bg-bg-base px-2 py-1"><option value="">选择已有连接预设</option>
          <option value="$current">当前写作连接（随写作连接变化）</option>
          {presets.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>图片接口 <select aria-label="地图图片接口" value={connection.protocol} disabled={busy} onChange={event => changeConnection({ ...connection,
          protocol: event.target.value as AtlasImageConnection['protocol'], capability: 'unknown' })} className="rounded border border-border bg-bg-base px-2 py-1">
          <option value="agnes">Agnes 参考图</option><option value="openai-edit">OpenAI 兼容图片编辑</option><option value="gemini-interactions">Gemini 原生 Interactions</option></select></label>
        <label>图片模型 <input aria-label="绘画底图模型" value={connection.model} disabled={busy} className="w-52 rounded border border-border bg-bg-base px-2 py-1"
          onChange={event => changeConnection({ ...connection, model: event.target.value, capability: 'unknown' })}/></label>
        <label>连接能力 <select aria-label="地图图片能力" value={connection.capability} disabled={busy} onChange={event => changeConnection({ ...connection,
          capability: event.target.value as AtlasImageConnection['capability'] })} className="rounded border border-border bg-bg-base px-2 py-1">
          <option value="unknown">尚未确认</option><option value="text">仅文本</option><option value="vision">仅看图／理解图片</option>
          <option value="text-to-image">仅文生图</option><option value="reference-image">支持参考图重绘</option></select></label>
        <button type="button" disabled={busy || restoring || !!problem || !!candidate || !!draft || fingerprint?.key !== key} onClick={() => { void generate() }}>{busy ? '正在处理…' : '生成增强候选'}</button>
        {busy && controller.current && <button type="button" onClick={() => controller.current?.abort(Error('已停止等待。服务端可能仍在处理，请核对后再重试。'))}>停止等待</button>}
      </div>
      <p className="mt-2 text-xs text-text-muted">{problem || '使用所选连接与型号生成一次参考图候选，可能消耗该服务额度。结果由你核对后使用，不自动重发。'} 图片连接可与写作连接不同；新连接请先在模型设置中保存为预设。</p>
    </details>
    <div className="mt-2 flex flex-wrap items-center gap-4">
      <label className="cursor-pointer">导入底图或底图包<input aria-label="导入绘画底图" type="file" accept="image/png,image/jpeg,image/webp,.json" className="sr-only" disabled={busy || restoring} onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file || busy || fingerprint?.key !== key) return
        const ticket = ++epoch.current; setError(''); setBusy(true)
        try {
          const oldArtHash = await readSavedArtworkHash()
          const art = await readAtlasPaintFileForStyleV1(file, geometry, seed, { terrainHash: fingerprint.hash, style, symbols })
          await prepare(art, ticket, oldArtHash, ownerKey ? await hashNarrativeBlobV1(file) : undefined)
        } catch (cause) { if (epoch.current === ticket) setError(cause instanceof Error ? cause.message : String(cause)) }
        finally { if (epoch.current === ticket) setBusy(false) }
      }}/></label>
      {accepted && <><button type="button" onClick={() => exportPackage(accepted.art)}>导出底图包</button><button type="button" disabled={busy} onClick={() => { void remove() }}>移除增强图</button></>}
    </div>
    {stale && <div role="status" className="mt-2 text-amber-500">地形已变更，旧增强图已暂停使用，当前显示程序地图。可重新生成候选，或先<button onClick={() => exportPackage(stale)}>导出旧底图包</button><button disabled={busy} onClick={() => { void remove() }}>移除旧图</button>。</div>}
    {accepted?.art.version === 1 && <p className="mt-2 text-xs text-text-muted">旧版底图的山林和水面已合在图片内，只在当前窗口查看。可导出保留，移除后恢复独立图层。</p>}
    {accepted?.art.version === 2 && <p className="mt-2 text-xs text-text-muted">山林与地貌按原范围合成，可分别筛选；模型细节仍需核对。本机缓存用于恢复查看，底图包用于备份或换设备。</p>}
    {error && <p role="alert" className="mt-2 text-red-400">{error}
      {ownerKey && !accepted && !stale && <button type="button" disabled={busy || !temporary && fingerprint?.key !== key}
        onClick={() => { void (temporary ? remove() : clearBrokenCache()) }}>清除本机查看缓存</button>}</p>}
    {drafts.length > 1 && <label className="mt-3 block">待确认底图
      <select className="ml-2 rounded border border-border bg-bg-base px-2 py-1" value={draft?.candidateId}
        disabled={busy} onChange={event => selectDraft(event.target.value)}>
        {drafts.map((item, index) => <option key={item.candidateId} value={item.candidateId}>
          {item.session.channel === 'mcp' ? 'MCP' : '地图页'}候选 {index + 1}
        </option>)}
      </select>
    </label>}
    {candidate && <div className="mt-3"><p>比较原版与增强候选。文字、道路、河流和城镇仍由程序绘制，图片不会修改世界设定。</p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2"><figure><figcaption>程序原版</figcaption><img src={candidate.original} alt="程序地图原版" className="max-h-72 max-w-full"/></figure>
        <figure><figcaption>AI 增强候选（已约束地貌范围）</figcaption><img src={candidate.preview} alt="带程序文字的绘画底图候选" className="max-h-72 max-w-full"/></figure></div>
      <div className="mt-2 flex gap-4"><button type="button" disabled={busy} onClick={() => { void adoptCandidate() }}>使用此底图</button><button type="button" disabled={busy} onClick={() => { void rejectCandidate() }}>放弃候选</button>
        <button type="button" onClick={() => download(createAtlasPaintPackageDownload(candidate.art).blob, '世界地图-增强候选.json')}>导出候选包</button></div>
    </div>}
  </section>
}
