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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { resolveAIConfigPresetV1, useAIConfigStore } from '../../stores/ai-config'
import type { AtlasGeometry } from '../../lib/world-map/atlas/geometry'
import { DEFAULT_ATLAS_LAYERS } from '../../lib/world-map/atlas/layers'
import { drawLabels, drawTerrain } from '../../lib/world-map/atlas/paint'
import { drawEnhancedAtlas } from '../../lib/world-map/atlas/enhance'
import { atlasPaintGeometryHash, generateAtlasPaintPreview, readAtlasPaintFile, type AtlasPaintPreview } from '../../lib/world-map/atlas/paint-preview'
import { ATLAS_PAINT_REVISION, atlasTerrainHash, type AtlasPaintPackageV2 } from '../../lib/world-map/atlas/paint-package'
import { atlasImageConfig, atlasImageConnectionProblem, defaultAtlasImageConnection, readAtlasImageConnection,
  saveAtlasImageConnection, type AtlasImageConnection } from '../../lib/world-map/atlas/image-connection'
import { readAtlasView, removeAtlasView, saveAtlasView } from '../../lib/authoring/atlas-view-cache'
import type { AtlasViewStyle } from '../../lib/world-map/atlas/view-style'
import type { AtlasSymbolStyle } from '../../lib/world-map/atlas/symbols'

interface Props {
  geometry: AtlasGeometry; seed: string; sheet?: HTMLImageElement
  style?: AtlasViewStyle; symbols?: AtlasSymbolStyle; ownerKey?: string
  onChange: (image: HTMLImageElement | undefined, art?: AtlasPaintPreview) => void
}
function download(data: Blob, filename: string) {
  const url = URL.createObjectURL(data), anchor = document.createElement('a')
  anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
interface Surface { art: AtlasPaintPreview; image: HTMLImageElement; key: string }
interface Candidate extends Surface { preview: string; original: string }

export default function AtlasPaintControls({ geometry, seed, sheet, style = 'painted', symbols = 'watercolor', ownerKey, onChange }: Props) {
  const sfProjectCopy = useSfProjectCopy()
  const {lang} = useTranslation()

  const key = JSON.stringify(geometry) + seed + style + symbols + (ownerKey || '')
  const currentKey = useRef(key); currentKey.current = key
  const globalConfig = useAIConfigStore(s => s.config), presets = useAIConfigStore(s => s.presets)
  const [connection, setConnection] = useState(readAtlasImageConnection)
  const config = useMemo(() => {
    if (connection.presetId === '$current') return globalConfig
    const preset = presets.find(p => p.id === connection.presetId)
    return preset ? resolveAIConfigPresetV1(preset, globalConfig) : undefined
  }, [connection.presetId, globalConfig, presets])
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
  const candidate = candidateState?.key === key ? candidateState : undefined
  const accepted = acceptedState?.key === key ? acceptedState : undefined
  const controller = useRef<AbortController | null>(null), epoch = useRef(0)
  const invalidate = useCallback(() => { epoch.current++; controller.current?.abort(); controller.current = null }, [])
  const modeKey = 'storyforge-atlas-view-mode:' + ownerKey + ':' + style + ':' + symbols
  const rememberMode = (value: boolean) => { try { localStorage.setItem(modeKey, value ? 'ai' : 'native') } catch { /* Image saving reports its own error. */ } }
  useEffect(() => {
    invalidate(); const ticket = epoch.current
    setBusy(false); setCandidate(undefined); setAccepted(undefined); setStale(undefined); setError(''); setSaved(false); setEnabled(false)
    setRestoring(true); onChange(undefined)
    void (async () => {
      try {
        const hash = await atlasTerrainHash(geometry, seed)
        if (epoch.current !== ticket) return
        setFingerprint({ key, hash })
        if (!ownerKey) return
        const entry = await readAtlasView(ownerKey, style, symbols)
        if (epoch.current !== ticket || !entry) return
        if (entry.error) setError(entry.error)
        if (entry.art.geometryHash !== hash) { setStale(entry.art); return }
        const art = await readAtlasPaintFile(new File([JSON.stringify(entry.art)], 'cache.json'), '', geometry, { terrainHash: hash, style, symbols })
        const image = new Image(); image.src = art.image; await image.decode()
        if (epoch.current !== ticket) return
        setAccepted({ art, image, key }); setSaved(!entry.error)
        let active = true
        try { active = localStorage.getItem(modeKey) !== 'native' } catch { /* Restore adopted image by default. */ }
        setEnabled(active); if (active) onChange(image, art)
      } catch (cause) { if (epoch.current === ticket) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
      finally { if (epoch.current === ticket) setRestoring(false) }
    })()
    return invalidate
  }, [key, ownerKey, geometry, seed, style, symbols, onChange, invalidate, modeKey, setError])

  const changeConnection = (next: AtlasImageConnection) => {
    setConnection(next)
    try { saveAtlasImageConnection(next) } catch { setError(new SfProjectCopyText("/source_a8942ec55f5df0bc7bcba553", '图片连接选择未能保存；当前选择仍可使用。')) }
  }
  const prepare = async (art: AtlasPaintPreview, ticket: number) => {
    const image = new Image(); image.src = art.image; await image.decode()
    if (epoch.current !== ticket) return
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
    setCandidate({ art, image, preview: render(true), original: render(false), key })
  }
  const generate = async () => {
    if (controller.current || problem || !config || fingerprint?.key !== key) return
    const ticket = ++epoch.current, abort = new AbortController(), locale = lang
    controller.current = abort; setBusy(true); setError('')
    const timer = window.setTimeout(() => abort.abort(new SfProjectCopyError("/source_db778015752457615a264a66", '已等待 90 秒，已停止等待。服务端可能仍在处理，请核对结果后再决定是否重试。')), 90_000)
    try {
      const terrain = drawTerrain(geometry, seed, sheet, { ...DEFAULT_ATLAS_LAYERS, rivers: false, roads: false,
        borders: false, provinces: false, walls: false, rifts: false, passages: false }, undefined, style, false)
      const ratio = 1536 / Math.max(geometry.width, geometry.height)
      const width = Math.round(geometry.width * ratio), height = Math.round(geometry.height * ratio)
      const reference = document.createElement('canvas'); reference.width = width; reference.height = height
      reference.getContext('2d')!.drawImage(terrain, 0, 0, width, height)
      const blob = await new Promise<Blob>((resolve, reject) => reference.toBlob(b => b ? resolve(b) : reject(new SfProjectCopyError("/source_7b33ae98afb8a8fab68575b0", '参考图导出失败。')), 'image/png'))
      if (epoch.current !== ticket) return
      const art = await generateAtlasPaintPreview({ geometry, seed, reference: blob, aiConfig: atlasImageConfig(connection, config, locale),
        locale, imageModel: connection.model, protocol: connection.protocol, style, symbols, width, height, signal: abort.signal })
      await prepare(art, ticket)
    } catch (cause) { if (epoch.current === ticket) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally {
      clearTimeout(timer); if (controller.current === abort) controller.current = null
      if (epoch.current === ticket) setBusy(false)
    }
  }
  const adoptCandidate = async () => {
    if (!candidate) return
    const captured = candidate, capturedKey = key
    setAccepted(captured); setCandidate(undefined); setEnabled(true); setStale(undefined); onChange(captured.image, captured.art); rememberMode(true)
    if (!ownerKey || captured.art.version !== 2) { setSaved(false); return }
    setBusy(true)
    try { await saveAtlasView(ownerKey, captured.art); if (currentKey.current === capturedKey) setSaved(true) }
    catch (cause) { if (currentKey.current === capturedKey) { setSaved(false); setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) } }
    finally { if (currentKey.current === capturedKey) setBusy(false) }
  }
  const remove = async () => {
    const capturedKey = key; setBusy(true)
    try {
      if (ownerKey) await removeAtlasView(ownerKey, style, symbols)
      if (currentKey.current !== capturedKey) return
      setAccepted(undefined); setStale(undefined); setEnabled(false); setSaved(false); setError(''); onChange(undefined); rememberMode(false)
    } catch { if (currentKey.current === capturedKey) setError(new SfProjectCopyText("/source_4e49e5021230ce4748a4f3de", '移除本机增强图失败，原图已保留，请重试。')) }
    finally { if (currentKey.current === capturedKey) setBusy(false) }
  }
  const exportPackage = (art: AtlasPaintPreview) => download(new Blob([JSON.stringify(art)], { type: 'application/json' }), sfProjectCopy.text("/source_64caa0d718dfc448d8b128d2"))
  return <section aria-label={sfProjectCopy.text("/source_b5636b2ac7c2adb3472c9b71")} className="max-h-[52%] shrink-0 overflow-y-auto border-b border-border bg-bg-base px-4 py-3 text-sm text-text-primary">
    <div className="flex flex-wrap items-center gap-3">
      <label><SfProjectMessage id="/source_e6a1ab1a1cd0a202cfe30e3b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a4a77f8c355a18bd5b15008d")} value={enabled ? 'ai' : 'native'} disabled={busy || restoring} onChange={event => {
        const value = event.target.value === 'ai'; setEnabled(value); rememberMode(value)
        onChange(value ? accepted?.image : undefined, value ? accepted?.art : undefined)
      }} className="rounded border border-border bg-bg-base px-2 py-1"><option value="native"><SfProjectMessage id="/source_387c83a4e7d8580a4c2e4061" /></option><option value="ai"><SfProjectMessage id="/source_4034ff4fbd25f2f20aded67b" /></option></select>)}} /></label>
      <strong role="status"><SfProjectMessage id="/source_51106704a4125444a27d17d0" params={{p0: (enabled && accepted ? accepted.art.version === 2 ? getSfHelperCopy().text("/source_4416f2271db1cff67e87cf0e") : getSfHelperCopy().text("/source_83f8971a64cc78b067701139") : getSfHelperCopy().text("/source_387c83a4e7d8580a4c2e4061"))}} /></strong>
      {accepted?.art.version === 2 && <span className="text-xs text-text-muted">{accepted.art.source.model} · {saved ? <SfProjectMessage5 id="/source_222d117afcedd93037a6f247" /> : <SfProjectMessage2 id="/source_b44bb94ed74184e2e7b2978d" />}</span>}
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
        <button type="button" disabled={busy || restoring || !!problem || !!candidate || fingerprint?.key !== key} onClick={() => { void generate() }}>{busy ? <SfProjectMessage5 id="/source_049138548e538f9dbb874c4a" /> : <SfProjectMessage2 id="/source_213df8757e3123c6a805ac77" />}</button>
        {busy && controller.current && <button type="button" onClick={() => controller.current?.abort(new SfProjectCopyError("/source_f1a0646d7144c2a0839d1ca4", '已停止等待。服务端可能仍在处理，请核对后再重试。'))}><SfProjectMessage3 id="/source_a05d2ba20af6edb605b1b150" /></button>}
      </div>
      <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_86e77e99d5d3edcc588bf7c7" params={{p0: (problem || getSfHelperCopy().text("/source_9bc5e568f48f15be56ce1ad8"))}} /></p>
    </details>
    <div className="mt-2 flex flex-wrap items-center gap-4">
      <label className="cursor-pointer"><SfProjectMessage id="/source_ecb3c38922d64d7885af0698" params={{p0: (<input aria-label={sfProjectCopy.text("/source_861601407cf1151f5f81f872")} type="file" accept="image/png,image/jpeg,image/webp,.json" className="sr-only" disabled={busy || restoring} onChange={async event => {
        const file = event.target.files?.[0]; event.target.value = ''; if (!file || busy || fingerprint?.key !== key) return
        const ticket = ++epoch.current; setError(''); setBusy(true)
        try {
          const legacyHash = await atlasPaintGeometryHash(geometry, seed)
          let art = await readAtlasPaintFile(file, legacyHash, geometry, { terrainHash: fingerprint.hash, style, symbols })
          if (art.version === 1 && !file.name.toLowerCase().endsWith('.json')) art = { ...art, version: 2, geometryHash: fingerprint.hash, style, symbols, rendering: 'masked-v2',
            source: { provider: 'import', model: sfProjectCopy.text("/source_47d9948da11ff7bc97d38b77"), createdAt: Date.now(), promptRevision: ATLAS_PAINT_REVISION } }
          await prepare(art, ticket)
        } catch (cause) { if (epoch.current === ticket) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
        finally { if (epoch.current === ticket) setBusy(false) }
      }}/>)}} /></label>
      {accepted && <><button type="button" onClick={() => exportPackage(accepted.art)}><SfProjectMessage id="/source_a2e27d465e0104d8e896dd3c" /></button><button type="button" disabled={busy} onClick={() => { void remove() }}><SfProjectMessage id="/source_57b8a59de71f02e8afc28b5c" /></button></>}
    </div>
    {stale && <div role="status" className="mt-2 text-amber-500"><SfProjectMessage id="/source_2726abf7243189280560d5be" params={{p0: (<button onClick={() => exportPackage(stale)}><SfProjectMessage id="/source_0371e73c858311eda6f93b7f" /></button>), p1: (<button disabled={busy} onClick={() => { void remove() }}><SfProjectMessage id="/source_1f9fb00b9e076e766f78676b" /></button>)}} /></div>}
    {accepted?.art.version === 1 && <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_65490ed86b2a8e7593985012" /></p>}
    {accepted?.art.version === 2 && <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_8c558da938f6291c18bb948b" /></p>}
    {error && <p role="alert" className="mt-2 text-red-400">{error}
      {ownerKey && !accepted && !stale && <button type="button" disabled={busy} onClick={() => { void remove() }}><SfProjectMessage id="/source_5084a3e15a6e5e7fabb1430a" /></button>}</p>}
    {candidate && <div className="mt-3"><p><SfProjectMessage id="/source_0a3894841a88a760fa2e048c" /></p>
      <div className="mt-2 grid gap-3 sm:grid-cols-2"><figure><figcaption><SfProjectMessage id="/source_ad38ea297d83398822aad0be" /></figcaption><img src={candidate.original} alt={sfProjectCopy.text("/source_975cbc478f5ad46cb31c7b2d")} className="max-h-72 max-w-full"/></figure>
        <figure><figcaption><SfProjectMessage id="/source_af6adb04c5ea5c7e74516cd6" /></figcaption><img src={candidate.preview} alt={sfProjectCopy.text("/source_f50171bf290e495f592da907")} className="max-h-72 max-w-full"/></figure></div>
      <div className="mt-2 flex gap-4"><button type="button" disabled={busy} onClick={() => { void adoptCandidate() }}><SfProjectMessage id="/source_de348b752a5955a65d096f52" /></button><button type="button" onClick={() => setCandidate(undefined)}><SfProjectMessage4 id="/source_c05f133fd5b0d1ea8278e86d" /></button>
        <button type="button" onClick={() => download(new Blob([JSON.stringify(candidate.art)], { type: 'application/json' }), sfProjectCopy.text("/source_d54d58b071b25a0f7255a5dc"))}><SfProjectMessage id="/source_48d2d6e0ed09703ebe33aa4a" /></button></div>
    </div>}
  </section>
}
