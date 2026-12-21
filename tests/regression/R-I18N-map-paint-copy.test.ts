import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { atlasLayerLabels } from '../../src/components/geography/WorldAtlasPreview'
import { mapStyleLabels, mapBiomeLabels } from '../../src/components/geography/WorldMapVoronoi'
import { ATLAS_LAYER_LABELS } from '../../src/lib/world-map/atlas/layers'
import { STYLE_PRESET_LABELS } from '../../src/lib/world-map/engine/style-presets'
import { BIOMES } from '../../src/lib/world-map/engine/climate'
import { renderMap } from '../../src/lib/world-map/engine/renderer'
import type { VoronoiMapData } from '../../src/lib/world-map/engine/types'
import { afterEach, expect, it, vi } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import type { LangCode } from '../../src/i18n/catalog'
import { ATLAS_STYLE_PAINT_PROMPTS, atlasPaintPromptTextV1, generateAtlasPaintPreview } from '../../src/lib/world-map/atlas/paint-preview'
import { atlasImageConnectionProblem, defaultAtlasImageConnection } from '../../src/lib/world-map/atlas/image-connection'
import { parseAtlasReference } from '../../src/lib/world-map/atlas/geometry'

it('localizes every map layer, style, biome and canvas scale without changing original map data', async () => {
  const fillText = vi.fn()
  const context = { fillText, scale: vi.fn(), fillRect: vi.fn(), strokeRect: vi.fn(), beginPath: vi.fn(),
    moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn() }
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement
  const data = Object.freeze({width: 800, height: 400, name: '自定区域'}) as unknown as VoronoiMapData
  const layers = {terrain: false, coastlines: false, rivers: false, borders: false, provinces: false,
    roads: false, stateLabels: false, burgIcons: false, burgLabels: false, scaleBar: true, vignette: false}
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    const labels = [atlasLayerLabels(locale), mapStyleLabels(copy), mapBiomeLabels(locale)]
    if (locale === 'zh-CN') expect(labels).toEqual([ATLAS_LAYER_LABELS, STYLE_PRESET_LABELS,
      Object.fromEntries(BIOMES.map(b => [b.id, b.name]))])
    else expect(JSON.stringify(labels)).not.toMatch(/\p{Script=Han}|\/source_/u)
    renderMap(canvas, data, { layers, kmPerPixel: 1, locale })
    expect(fillText.mock.calls.pop()?.[0]).toBe(copy.text('/source_467b2b76c5db58a60774fbfd', {p0: 200}))
    renderMap(canvas, data, { scale: 5, layers, kmPerPixel: 10, locale })
    expect(fillText.mock.calls.pop()?.[0]).toBe(copy.text('/source_6cdc049508342e858dd8b70c', {p0: 2}))
  }
  expect(data.name).toBe('自定区域')
})

const transport = vi.hoisted(() => vi.fn(async () => new TextEncoder().encode('image').buffer))
vi.mock('../../src/lib/media/transport', () => ({requestAgnesReferenceImageV1: transport,
  requestGeminiReferenceImageV1: transport, requestOpenAICompatibleImageEditV1: transport}))
vi.mock('../../src/lib/world-map/atlas/paint-frame', () => ({
  atlasPaintFrame: () => ({ratio: '16:9', width: 1536, height: 864}),
  frameAtlasPaintReference: async (blob: Blob) => blob,
  cropAtlasPaintFrame: async (data: ArrayBuffer) => data,
}))
vi.mock('../../src/lib/media/raster-image', () => ({decodeRasterImageV1: async () => ({width: 1200, height: 700, mimeType: 'image/png'}), MAX_RASTER_IMAGE_BYTES_V1: 25 * 1024 * 1024}))
vi.mock('../../src/lib/agent/formal-ai-entry', () => ({
  freezeFormalAIEntryBindingV1: vi.fn(async () => ({})),
  executeFrozenFormalImagePreviewV1: async (_key: unknown, _entry: unknown, _skill: unknown, _source: unknown, execute: () => Promise<ArrayBuffer>) => execute(),
}))
const config = {provider: 'agnes' as const, baseUrl: 'https://fixture.invalid/v1', apiKey: 'synthetic', model: 'text', temperature: 0.7, maxTokens: 0}
afterEach(() => { vi.unstubAllGlobals(); transport.mockClear() })

it('loads all three complete map instructions and fixed connection explanations from each language column', async () => {
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as LangCode[]) {
    await prepareProjectCopyLocale(locale)
    for (const style of ['painted', 'sketch', 'illustrated'] as const) {
      const native = atlasPaintPromptTextV1(style, locale)
      expect(native.length).toBeGreaterThan(300)
      if (locale === 'en') expect(native).toBe(ATLAS_STYLE_PAINT_PROMPTS[style])
      if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
    }
    const native = atlasImageConnectionProblem({...defaultAtlasImageConnection(config, 'image'), capability: 'vision'}, config, locale)
    expect(native.length).toBeGreaterThan(20)
    if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
  }
  expect(atlasImageConnectionProblem({...defaultAtlasImageConnection(config, 'image'), capability: 'vision'}, config)).toContain('能看图')
})

it('sends the captured English instruction and complete Agnes framing rule once, preserving author geometry and connection', async () => {
  const fetcher = vi.fn(() => {throw Error('NO_NETWORK')}); vi.stubGlobal('fetch', fetcher)
  const geometry = parseAtlasReference({version: 1, width: 1200, height: 700, features: [{kind: 'land', name: '作者自选中文', rank: 0, points: [[0,0],[1200,0],[1200,700],[0,700]]}]})
  const before = JSON.stringify({geometry,config}), reference = new Blob(['reference'], {type: 'image/png'})
  const art = await generateAtlasPaintPreview({geometry, seed: 'fixed', reference, aiConfig: config, imageModel: 'agnes-image-2.1-flash', width: 1200, height: 700, locale: 'en'})
  expect(transport).toHaveBeenCalledTimes(1)
  const sent = transport.mock.calls[0] as unknown as [{prompt: string; reference: Blob}]
  expect(sent[0].prompt).toBe(ATLAS_STYLE_PAINT_PROMPTS.painted + ' Preserve the entire reference frame, including narrow sea padding at the edges. Do not crop or zoom.')
  expect(sent[0].reference).toBe(reference)
  expect(JSON.stringify({geometry,config})).toBe(before)
  expect(art).toMatchObject({version: 2, style: 'painted', rendering: 'masked-v2'})
  expect(fetcher).not.toHaveBeenCalled()
})
