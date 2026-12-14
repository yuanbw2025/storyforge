import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {
  DEFAULT_ATLAS_LAYERS,
  type AtlasLayers,
} from '../../lib/world-map/atlas/layers'
import { createPortal } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { generateMap, type MapGenConfig } from '../../lib/world-map/engine'
import {
  geometryFromMap,
  parseAtlasReference,
  type AtlasGeometry,
} from '../../lib/world-map/atlas/geometry'
import { inspectCityPlacement } from '../../lib/world-map/atlas/inspect'
import { loadAtlasSymbols, type AtlasSymbolStyle } from '../../lib/world-map/atlas/symbols'
import { resolveAtlasStyle, type AtlasViewStyle } from '../../lib/world-map/atlas/view-style'
import { drawLabels, drawTerrain } from '../../lib/world-map/atlas/paint'
import AtlasPaintControls from './AtlasPaintControls'
import { drawEnhancedAtlas } from '../../lib/world-map/atlas/enhance'
import type { AtlasPaintPreview } from '../../lib/world-map/atlas/paint-preview'

interface Props {
  config: MapGenConfig
  onReference?: (reference: AtlasGeometry) => Promise<void>
  navigation?: ReactNode
  ownerKey?: string
}

export function atlasLayerLabels(copy: ReturnType<typeof useSfProjectCopy>): Record<keyof AtlasLayers, string> {
  return {
    'terrain': copy.text('/source_385f69336f1d3365bc0c0a27'),
    'coastlines': copy.text('/source_037369f94b5643be466b8d3a'),
    'mountains': copy.text('/source_d19bb456981e03722f5c7c23'),
    'forests': copy.text('/source_ebeb69e5919758d02205f8eb'),
    'rivers': copy.text('/source_e28da30a4b861361688fae9c'),
    'roads': copy.text('/source_a44c7ba211320a43e426a379'),
    'borders': copy.text('/source_0ed7a68bdf78f3137ebbb840'),
    'provinces': copy.text('/source_d3f458378bfae5dae87e0fb1'),
    'burgIcons': copy.text('/source_edb43ddca9ff3decf4454d81'),
    'fortresses': copy.text('/source_ba990a798fb5d514ea9df742'),
    'walls': copy.text('/source_4f925571c92e5595a587fa3d'),
    'passages': copy.text('/source_1f6bfe122f421cc192b291c8'),
    'rifts': copy.text('/source_5866a31c54ff2d803ad6ef4c'),
    'waterBodies': copy.text('/source_c2603db9ad14d0463d2956d2'),
    'stateLabels': copy.text('/source_559301786f083a15a59a67ad'),
    'burgLabels': copy.text('/source_c06084f228f8d86eebfb5f04'),
    'scaleBar': copy.text('/source_3b308313144c1bbaf261e2ff'),
    'vignette': copy.text('/source_da89443e202bc4778ed34de4'),
  }
}

export default function WorldAtlasPreview({ config, onReference, navigation, ownerKey }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const viewport = useRef<HTMLCanvasElement>(null)
  const [expanded, setExpanded] = useState(
    Boolean(onReference) && new URLSearchParams(location.search).get('view') === 'map',
  )
  useEffect(() => {
    if (!expanded) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [expanded])
  const camera = useRef({ zoom: 1, x: 0, y: 0 })
  const [auto, setAuto] = useState(true)
  const [error, setError] = useSfProjectMessageState('')
  const [loading, setLoading] = useState(false)
  const [revision, redraw] = useState(0)
  const [layers, setLayers] = useState<AtlasLayers>({
    ...DEFAULT_ATLAS_LAYERS,
  })
  const [showLayers, setShowLayers] = useState(false)
  const reference = !auto && config.atlasReference
  const [sheet, setSheet] = useState<HTMLImageElement>()
  const [initialStyle] = useState(() => {
    let saved = new URLSearchParams(location.search).get('art')
    let symbols: string | null = null
    try {
      saved ||= localStorage.getItem('storyforge-atlas-art')
      symbols = localStorage.getItem('storyforge-atlas-symbols')
    } catch { /* View-only preference. */ }
    return resolveAtlasStyle(saved, symbols)
  })
  const [viewStyle, setViewStyle] = useState<AtlasViewStyle>(initialStyle.style)
  const [symbolStyle, setSymbolStyle] = useState<AtlasSymbolStyle>(initialStyle.symbols)
  const [paintedState, setPainted] = useState<{ key: string; image: HTMLImageElement; art?: AtlasPaintPreview }>()
  const [textScale, setTextScale] = useState(1)
  const usesSymbols = viewStyle !== 'sketch'
  useEffect(() => {
    let active = true
    setSheet(undefined)
    if (!usesSymbols) return
    loadAtlasSymbols(symbolStyle)
      .then((img) => {
        if (active) setSheet(img)
      })
      .catch(() => {
        if (active) setError(new SfProjectCopyText("/source_157b3a747d634b2aa9ba1d88", '插画素材未加载，已使用程序符号。'))
      })
    return () => {
      active = false
    }
  }, [symbolStyle, usesSymbols, setError])
  const result = useMemo(() => {
    try {
      const geometry = reference
        ? parseAtlasReference(reference)
        : config.atlasDraft
          ? parseAtlasReference(config.atlasDraft)
          : geometryFromMap(generateMap(config))
      return { geometry }
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  }, [config, reference])
  const { geometry } = result
  const geometryKey = JSON.stringify(geometry) + (config.seed || 'atlas') + viewStyle + symbolStyle + (ownerKey || '')
  const painted = paintedState?.key === geometryKey ? paintedState.image : undefined
  const handlePaintedChange = useCallback((image: HTMLImageElement | undefined, art?: AtlasPaintPreview) => {
    setPainted(image ? { key: geometryKey, image, art } : undefined)
  }, [geometryKey])
  const terrain = useMemo(
    () => (geometry ? painted && paintedState?.art?.version === 2
      ? drawEnhancedAtlas(geometry, config.seed || 'atlas', painted, viewStyle, layers, sheet)
      : drawTerrain(geometry, config.seed || 'atlas', sheet, layers, painted, viewStyle) : undefined),
    [geometry, config.seed, sheet, layers, viewStyle, painted, paintedState?.art],
  )
  const kmPerPixel =
    config.kmPerPixel ??
    (config.mapWidthKm && geometry ? config.mapWidthKm / geometry.width : undefined)
  const hasLayer = (key: keyof AtlasLayers) => {
    const kinds: Partial<Record<keyof AtlasLayers, string[]>> = {
      borders: ['border'], provinces: ['province'], fortresses: ['fortress'],
      coastlines: ['land', 'water'], passages: ['passage'], rifts: ['rift'], waterBodies: ['water'],
      mountains: ['ridge'], forests: ['wood'], rivers: ['river'], roads: ['road', 'seaRoute'],
      walls: ['wall'], stateLabels: ['region'], burgIcons: ['city', 'fortress', 'landmark'],
      burgLabels: ['city', 'fortress', 'landmark', 'sea', 'water', 'river', 'ridge', 'wall', 'passage', 'rift'],
    }
    const accepted = kinds[key]
    return !accepted || Boolean(geometry?.features.some((f) => accepted.includes(f.kind)))
  }
  const offshore = useMemo(() => (geometry ? inspectCityPlacement(geometry) : []), [geometry])
  const fit = () => {
    camera.current = { zoom: 1, x: 0, y: 0 }
    redraw((n) => n + 1)
  }
  useEffect(() => {
    fit()
  }, [geometry])
  useEffect(() => {
    const el = viewport.current
    if (!el || !geometry) return
    const size = () => Math.min(el.clientWidth / geometry.width, el.clientHeight / geometry.height)
    function zoomAt(amount: number, x: number, y: number) {
      const cam = camera.current,
        old = cam.zoom
      cam.zoom = Math.max(1, Math.min(8, old * amount))
      cam.x = ((cam.x - x) * cam.zoom) / old + x
      cam.y = ((cam.y - y) * cam.zoom) / old + y
      if (cam.zoom === 1) {
        cam.x = 0
        cam.y = 0
      }
      redraw((n) => n + 1)
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const b = el.getBoundingClientRect()
      zoomAt(
        e.deltaY < 0 ? 1.22 : 1 / 1.22,
        e.clientX - b.left - b.width / 2,
        e.clientY - b.top - b.height / 2,
      )
    }
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!el.hasPointerCapture(e.pointerId)) return
      camera.current.x += e.movementX
      camera.current.y += e.movementY
      redraw((n) => n + 1)
    }
    const key = (e: KeyboardEvent) => {
      if (['+', '=', '-', 'Home'].includes(e.key)) {
        e.preventDefault()
        if (e.key === 'Home') fit()
        else zoomAt(e.key === '-' ? 0.8 : 1.25, 0, 0)
      }
      if (e.key.startsWith('Arrow')) {
        e.preventDefault()
        const step = geometry.width * size() * 0.12
        camera.current.x += e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0
        camera.current.y += e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0
        redraw((n) => n + 1)
      }
    }
    const observer = new ResizeObserver(() => redraw((n) => n + 1))
    observer.observe(el)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('keydown', key)
    return () => {
      observer.disconnect()
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('keydown', key)
    }
  }, [geometry, expanded])
  useEffect(() => {
    const el = viewport.current
    if (!el || !geometry || !terrain) return
    const w = el.clientWidth,
      h = el.clientHeight,
      dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (w < 1 || h < 1) return
    el.width = w * dpr
    el.height = h * dpr
    const c = el.getContext('2d')!,
      cam = camera.current
    const k = Math.min(w / geometry.width, h / geometry.height) * cam.zoom
    c.scale(dpr, dpr)
    c.fillStyle = '#263e40'
    c.fillRect(0, 0, w, h)
    c.translate((w - geometry.width * k) / 2 + cam.x, (h - geometry.height * k) / 2 + cam.y)
    c.scale(k, k)
    c.beginPath()
    c.rect(0, 0, geometry.width, geometry.height)
    c.clip()
    c.drawImage(terrain, 0, 0, geometry.width, geometry.height)
    drawLabels(c, geometry, cam.zoom, !!sheet, { layers, sheet: viewStyle === 'painted' && !painted ? undefined : sheet, kmPerPixel, screenScale: k, textScale,
      style: viewStyle === 'sketch' ? 'sketch' : 'illustrated' })
  }, [geometry, terrain, revision, layers, sheet, expanded, kmPerPixel, textScale, viewStyle, painted])
  const exportMap = () => {
    if (!terrain || !geometry) return
    const out = document.createElement('canvas')
    out.width = terrain.width
    out.height = terrain.height
    const c = out.getContext('2d')!
    c.drawImage(terrain, 0, 0)
    c.scale(out.width / geometry.width, out.height / geometry.height)
    drawLabels(c, geometry, 1, !!sheet, { layers, sheet: viewStyle === 'painted' && !painted ? undefined : sheet, kmPerPixel, fullDetail: true, screenScale: 1, textScale,
      style: viewStyle === 'sketch' ? 'sketch' : 'illustrated' })
    out.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob),
        a = document.createElement('a')
      a.href = url
      a.download = (config.mapName || sfProjectCopy.text('/source_924a5634fba4c68fd3077293')) + '-' + ({ sketch: sfProjectCopy.text('/source_b7dabfed31b6deca5233464e'), illustrated: sfProjectCopy.text('/source_5f408e73067b64a55b399ea0'), painted: sfProjectCopy.text('/source_021dc95517e57b5b2bb63c6c') }[viewStyle]) + '.png'
      a.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    })
  }
  const panel = (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-[150] flex flex-col bg-bg-base'
          : 'flex flex-col h-full min-h-[460px] bg-bg-base'
      }
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-sm border-b border-border bg-bg-base text-text-primary">
        {expanded && <strong className="mr-auto">{config.mapName}</strong>}
        {navigation}
        <strong>{reference ? <SfProjectMessage2 id="/source_43355ba61ec825b121d32804" /> : <SfProjectMessage2 id="/source_d55a0c43daa9459aec373d37" />}</strong>
        <label className="flex items-center gap-2">
          <span><SfProjectMessage3 id="/source_fe6f64b0aebd6094f3fe9533" /></span>
          <select aria-label={sfProjectCopy.text("/source_f30163cdfb3c958c36a16005")} className="bg-bg-base border border-border rounded px-2 py-1"
            value={viewStyle} onChange={(event) => {
              const style = event.target.value as AtlasViewStyle
              setViewStyle(style)
              try { localStorage.setItem('storyforge-atlas-art', style) } catch { /* View-only preference. */ }
            }}>
            <option value="sketch"><SfProjectMessage id="/source_b7dabfed31b6deca5233464e" /></option>
            <option value="illustrated"><SfProjectMessage id="/source_5f408e73067b64a55b399ea0" /></option>
            <option value="painted"><SfProjectMessage id="/source_021dc95517e57b5b2bb63c6c" /></option>
          </select>
        </label>
        {viewStyle === 'illustrated' && <label className="flex items-center gap-2"><SfProjectMessage id="/source_37786ef167298d5fa074f385" params={{p0: (<select aria-label={sfProjectCopy.text("/source_ee8ba077ab1d904ba7977036")} className="bg-bg-base border border-border rounded px-2 py-1"
            value={symbolStyle} onChange={event => {
              const style = event.target.value as AtlasSymbolStyle
              setSymbolStyle(style)
              try { localStorage.setItem('storyforge-atlas-symbols', style) } catch { /* View-only preference. */ }
            }}>
            <option value="watercolor"><SfProjectMessage id="/source_3e73a0f5fdfc13e2395613b0" /></option><option value="ink"><SfProjectMessage id="/source_a89668b8156b65eae7bb9c8f" /></option>
          </select>)}} /></label>}
        <label className="flex items-center gap-2"><SfProjectMessage id="/source_42d8779b4f1f97f819dc991d" params={{p0: (<input aria-label={sfProjectCopy.text("/source_efe57dd7ca2be0a883bcf649")} type="range" min="1" max="1.8" step="0.1" value={textScale}
            onChange={event => setTextScale(Number(event.target.value))} className="w-20" />), p1: (<output>{Math.round(textScale * 100)}%</output>)}} /></label>
        {config.atlasReference && (
          <button onClick={() => setAuto((v) => !v)}>
            {reference ? <SfProjectMessage2 id="/source_3ef94f68a7865b75cad50a26" /> : <SfProjectMessage2 id="/source_116997ed5f1a6523af1dce02" />}
          </button>
        )}
        {offshore.length > 0 && (
          <details className="relative">
            <summary className="cursor-pointer"><SfProjectMessage id="/source_9a2bf3c44eeea3a649c25df9" params={{p0: (offshore.length)}} /></summary>
            <div className="absolute z-10 mt-2 w-56 bg-bg-base border border-border p-3 rounded"><SfProjectMessage id="/source_fcb18783382852f157224b1d" params={{p0: (offshore.join('、'))}} /></div>
          </details>
        )}
        <button onClick={fit}><SfProjectMessage id="/source_23e60cb4f527fc24c55d8cac" /></button>
        <div className="relative">
          <button
            aria-expanded={showLayers}
            aria-controls="atlas-layers"
            onClick={() => setShowLayers((v) => !v)}
          >
            <SfProjectMessage id="/source_def7c36b1e52eacc934980ac" /></button>
          {showLayers && (
            <fieldset
              id="atlas-layers"
              aria-label={sfProjectCopy.text("/source_75d10fad912d8b6905e89ad3")}
              className="absolute top-full mt-3 right-0 z-20 w-60 max-h-[75vh] overflow-y-auto rounded-lg border border-border bg-bg-base p-4 shadow-xl"
            >
              <legend className="sr-only"><SfProjectMessage id="/source_75d10fad912d8b6905e89ad3" /></legend>
              {(Object.entries(atlasLayerLabels(sfProjectCopy)) as [keyof AtlasLayers, string][]).map(
                ([key, label]) => {
                  const baked = !!painted && paintedState?.art?.version !== 2 && ['terrain', 'mountains', 'forests', 'waterBodies'].includes(key)
                  const available = !baked &&
                    hasLayer(key) &&
                    (key !== 'scaleBar' ||
                      (Boolean(kmPerPixel) && !geometry?.features.some((f) => f.kind === 'realm')))
                  return (
                    <label key={key} className="flex items-center gap-2 py-1.5">
                      <input
                        type="checkbox"
                        checked={baked || (available && layers[key])}
                        disabled={!available}
                        onChange={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                      />
                      <span>{label}</span>
                      {!available && (
                        <span className="ml-auto text-xs text-text-muted">
                          {baked ? <SfProjectMessage2 id="/source_658d6049ab1dc4c24902404e" /> : key === 'scaleBar' ? <SfProjectMessage2 id="/source_066843d8fa3001c447bc4d8e" /> : <SfProjectMessage2 id="/source_427589068b0211cb0f384f2e" />}
                        </span>
                      )}
                    </label>
                  )
                },
              )}
            </fieldset>
          )}
        </div>
        <button onClick={() => setExpanded((v) => !v)}>
          {expanded ? (onReference ? <SfProjectMessage2 id="/source_de7efab05d739c462aa22a23" /> : <SfProjectMessage2 id="/source_02a0f86110fc01857401a7a8" />) : <SfProjectMessage2 id="/source_fd5062f07cc16f0cd1002934" />}
        </button>
        <button onClick={exportMap} disabled={!terrain}>
          <SfProjectMessage id="/source_e4355e54516fbd2fd490a9f0" /></button>
        {onReference && (
          <label className="cursor-pointer">
            {loading ? <SfProjectMessage3 id="/source_996e0560b892f265c2024def" /> : <SfProjectMessage2 id="/source_5efc3ce977c0e8820bc6bbc9" />}
            <input
              type="file"
              accept=".json"
              className="sr-only"
              disabled={loading}
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (!file) return
                setLoading(true)
                setError('')
                try {
                  if (file.size > 2_000_000) throw new SfProjectCopyError("/source_a4ac3be3b4d91db9009a0b21", '参考布局文件超过 2 MB。')
                  const ref = parseAtlasReference(JSON.parse(await file.text()))
                  await onReference(ref)
                  setAuto(false)
                } catch (cause) {
                  setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))
                } finally {
                  setLoading(false)
                }
              }}
            />
          </label>
        )}
      </div>
      {geometry && <AtlasPaintControls geometry={geometry} style={viewStyle} symbols={symbolStyle} ownerKey={ownerKey}
        seed={config.seed || 'atlas'} sheet={sheet} onChange={handlePaintedChange} />}
      {(error || result.error) && <p role="alert">{error || result.error}</p>}
      <canvas
        ref={viewport}
        tabIndex={0}
        aria-label={sfProjectCopy.text("/source_927c6f16679ce1fa39883019")}
        className="block w-full flex-1 min-h-0 cursor-grab touch-none"
        style={{ height: 0 }}
      />
    </div>
  )
  return expanded ? createPortal(panel, document.body) : panel
}
