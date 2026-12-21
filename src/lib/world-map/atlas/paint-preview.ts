import { getProjectCopy } from '../../../i18n/project-copy-browser'
import type { LangCode } from '../../../i18n/catalog'
import { prepareProjectCopyLocale } from '../../../i18n/project-copy'
import { formatProjectCopyText } from '../../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { freezeFormalAIEntryBindingV1, executeFrozenFormalImagePreviewV1 } from '../../agent/formal-ai-entry'
import { getAgentSkillV1 } from '../../agent/skill-registry'
import { hashCanonicalValue } from '../../agent/run/hash'
import { referenceImageBindingFromAIConfigV1 } from '../../media/capability'
import { requestAgnesReferenceImageV1, requestGeminiReferenceImageV1, requestOpenAICompatibleImageEditV1 } from '../../media/transport'
import { decodeRasterImageV1, MAX_RASTER_IMAGE_BYTES_V1 } from '../../media/raster-image'
import type { AIConfig } from '../../types'
import { parseAtlasReference, type AtlasGeometry } from './geometry'
import { atlasPaintFrame, cropAtlasPaintFrame, frameAtlasPaintReference } from './paint-frame'
import { DEFAULT_ATLAS_LAYERS } from './layers'
import { drawTerrain } from './paint'
import { ATLAS_PAINT_REVISION, assertAtlasPaintPackageV2, atlasTerrainHash, type AtlasPaintPackageV2 } from './paint-package'
import type { AtlasSymbolStyle } from './symbols'
import type { AtlasImageProtocol } from './image-connection'

export interface AtlasLegacyPaintPreview {
  kind: 'storyforge.atlas-paint'
  version: 1
  geometryHash: string
  image: string
}
export type AtlasPaintPreview = AtlasLegacyPaintPreview | AtlasPaintPackageV2

export function atlasPaintPromptTextV1(style: 'painted' | 'sketch' | 'illustrated', locale?: LangCode): string {
  switch (style) {
    case 'painted': return formatProjectCopyText(locale, "/source_80eac8fbf015c89e29e773c4", "Transform this exact top-down map into a richly detailed, continuous hand-painted fantasy atlas. Preserve the reference coastline, islands, lakes, mountain ranges and forest positions exactly. Keep north up, the same framing and aspect ratio. Paint dramatic, asymmetric mountain peaks, branching foothills and clear valleys blending into plains. Retain the reference's white snow on cold ridges, dark woodland canopies and ochre sand/desert zones; keep distinct regional palettes rather than covering everything in green. Forests fade into scattered trees; mineral greens, warm lowlands and deep teal sea with turquoise coastal shallows, delicate engraved waves and north-west directional light. Crisp small-scale relief must remain legible at whole-map scale. All terrain must blend organically rather than look like pasted symbols, embossed blobs or uniform noise. Do not add new named features or change geography. NO text, letters, numbers, labels, compass or border; the application overlays its own legible typography. NO cities, buildings, roads, borders or routes. Do not invent rivers: rivers, settlements and transport are independent application layers. This is a flat orthographic cartographic painting, never a tilted 3D scene.")
    case 'sketch': return formatProjectCopyText(locale, "/source_dee47477260899f35f236770", "Refine this exact map as an elegant antique pen-and-ink geographic atlas on warm pale parchment. Preserve every coastline, island, lake and the positions and extents of mountain chains, woods, marsh and desert. Keep north up and the exact framing. Fine sepia contour-like hatching, asymmetric hand-drawn mountain silhouettes with delicate engraved slope strokes, individually inked tree symbols and restrained dune marks; quiet open plains, subtle paper grain, muted grey-green water and thin coastal ink. Enhance line craftsmanship and terrain legibility while keeping the image flat, sparse and distinctly drawn with a pen. Do not turn it into a colorful painted relief or a 3D terrain render. Slope strokes are artistic terrain marks, not surveyed elevation contours. NO new geography, text, labels, letters, numbers, compass, frame, cities, buildings, roads or rivers. All names, settlements, rivers and routes are separate application overlays.")
    case 'illustrated': return formatProjectCopyText(locale, "/source_dec33234d4cd6db07a6b16c1", "Refine this exact map as a richly illustrated watercolor-and-gouache storybook fantasy atlas. Preserve every coastline, island, lake and the positions and extents of mountain chains, woods, marsh and desert. Keep north up and the exact framing. Paint connected craggy mountain groups with crisp miniature ink detail and snow where the reference shows it. Preserve the full footprint and density of EACH existing woodland: paint many recognizable little evergreen trees with triangular needle crowns, interspersed with rounded leafy trees. Distinct tree silhouettes and sunlit leafy canopies must read clearly from far away. Woodland is never a lattice, checkerboard, cobblestone, cracked-earth pattern, tiled rectangle or abstract dark hatching. Use soft sage-green and ochre lowlands, warm sand, pale turquoise and desaturated teal water. Let painted forms and watercolor edges blend into a restrained parchment ground. Avoid repeated identical stamp silhouettes, empty uniform terrain and photographic or embossed terrain. Keep a flat cartographic view and a handcrafted illustrated character, distinct from monochrome pen linework and from realistic shaded relief. NO new geography, text, labels, letters, numbers, compass, frame, cities, buildings, roads or rivers. All names, settlements, rivers and routes are separate application overlays.")
  }
}

export const ATLAS_PAINT_PROMPT = atlasPaintPromptTextV1('painted')
export const ATLAS_STYLE_PAINT_PROMPTS = {
  painted: ATLAS_PAINT_PROMPT,
  sketch: atlasPaintPromptTextV1('sketch'),
  illustrated: atlasPaintPromptTextV1('illustrated'),
} as const

export function atlasPaintGeometryHash(geometry: AtlasGeometry, seed: string): Promise<string> {
  return hashCanonicalValue({ geometry: parseAtlasReference(geometry), seed })
}

export async function prepareAtlasPaintPreview(data: ArrayBuffer, geometryHash: string, geometry: AtlasGeometry): Promise<AtlasLegacyPaintPreview> {
  if (!/^[a-f0-9]{64}$/.test(geometryHash)) throw new SfProjectCopyError("/source_9546eb2b2de0f2b6af40f1c7", '绘画底图缺少当前地图指纹。')
  const { width, height, mimeType } = await decodeRasterImageV1(data)
  if (width < 512 || height < 256 || Math.abs(width / height / (geometry.width / geometry.height) - 1) > 0.02) {
    throw new SfProjectCopyError("/source_3d3b33772ac4f41e0821724f", '绘画底图的尺寸或纵横比与当前地图不一致，请保持参考图构图。')
  }
  let binary = ''
  const bytes = new Uint8Array(data)
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return { kind: 'storyforge.atlas-paint', version: 1, geometryHash, image: `data:${mimeType};base64,${btoa(binary)}` }
}

export async function readAtlasPaintFile(file: File, geometryHash: string, geometry: AtlasGeometry,
  target?: { terrainHash: string; style: keyof typeof ATLAS_STYLE_PAINT_PROMPTS; symbols: AtlasSymbolStyle }): Promise<AtlasPaintPreview> {
  if (file.size > MAX_RASTER_IMAGE_BYTES_V1 * 1.5) throw new SfProjectCopyError("/source_1bcf3e658b8545ee51bc52b7", '绘画底图文件过大。')
  if (file.name.toLowerCase().endsWith('.json')) {
    const doc = JSON.parse(await file.text()) as AtlasPaintPreview
    if (doc?.version === 2) {
      assertAtlasPaintPackageV2(doc)
      if (!target || doc.geometryHash !== target.terrainHash || doc.style !== target.style || doc.symbols !== target.symbols) throw new SfProjectCopyError("/source_2a7e5e7e7d521c2f777c3ff2", '增强底图包不属于当前地形或画风。')
      const binary = atob(doc.image.slice(doc.image.indexOf(',') + 1))
      const checked = await prepareAtlasPaintPreview(Uint8Array.from(binary, c => c.charCodeAt(0)).buffer, doc.geometryHash, geometry)
      return { ...doc, image: checked.image }
    }
    if (target && target.style !== 'painted') throw new SfProjectCopyError("/source_73fbe43ed223376d628cb0cc", '旧版底图包没有画风信息，请在连续绘画中导入，或导入原始图片。')
    if (doc?.kind !== 'storyforge.atlas-paint' || doc.version !== 1 || doc.geometryHash !== geometryHash
      || typeof doc.image !== 'string' || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(doc.image)) {
      throw new SfProjectCopyError("/source_c51910267ce13f9ebaa1a5a8", '底图包不属于当前地图，或图片内容无效。')
    }
    const binary = atob(doc.image.slice(doc.image.indexOf(',') + 1))
    return prepareAtlasPaintPreview(Uint8Array.from(binary, c => c.charCodeAt(0)).buffer, geometryHash, geometry)
  }
  return prepareAtlasPaintPreview(await file.arrayBuffer(), geometryHash, geometry)
}

/** Decode a current persisted basemap exactly as the native atlas viewer does. */
export async function loadStoredAtlasArtwork(art: AtlasPaintPackageV2, geometry: AtlasGeometry, terrainHash: string) {
  const checked = await readAtlasPaintFile(new File([JSON.stringify(art)], 'cache.json'), '', geometry,
    { terrainHash, style: art.style, symbols: art.symbols })
  const image = new Image()
  image.src = checked.image
  await image.decode()
  return { art: checked, image }
}

export async function readAtlasPaintFileForStyleV1(file: File, geometry: AtlasGeometry, seed: string,
  target: { terrainHash: string; style: keyof typeof ATLAS_STYLE_PAINT_PROMPTS; symbols: AtlasSymbolStyle }): Promise<AtlasPaintPreview> {
  const art = await readAtlasPaintFile(file, await atlasPaintGeometryHash(geometry, seed), geometry, target)
  if (art.version === 2 || file.name.toLowerCase().endsWith('.json')) return art
  return { ...art, version: 2, geometryHash: target.terrainHash, style: target.style, symbols: target.symbols, rendering: 'masked-v2',
    source: { provider: 'import', model: getProjectCopy().text('/source_47d9948da11ff7bc97d38b77'), createdAt: Date.now(), promptRevision: ATLAS_PAINT_REVISION } }
}

export async function renderAtlasPaintReferenceV1(input: {
  geometry: AtlasGeometry; seed: string; sheet?: HTMLImageElement; style: keyof typeof ATLAS_STYLE_PAINT_PROMPTS
}) {
  const { geometry, seed, sheet, style } = input
  const terrain = drawTerrain(geometry, seed, sheet, { ...DEFAULT_ATLAS_LAYERS, rivers: false, roads: false,
    borders: false, provinces: false, walls: false, rifts: false, passages: false }, undefined, style, false)
  const scale = 1536 / Math.max(geometry.width, geometry.height)
  const width = Math.round(geometry.width * scale), height = Math.round(geometry.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(terrain, 0, 0, width, height)
  const reference = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new SfProjectCopyError('/source_7b33ae98afb8a8fab68575b0', '参考图导出失败。')), 'image/png'))
  return { reference, width, height }
}

/** Explicit canvas input only; no DB/context lookup, formal write or hidden retry. */
export async function generateAtlasPaintPreview(input: {
  geometry: AtlasGeometry
  seed: string
  reference: Blob
  aiConfig: AIConfig
  imageModel: string
  style?: keyof typeof ATLAS_STYLE_PAINT_PROMPTS
  symbols?: AtlasSymbolStyle
  protocol?: AtlasImageProtocol
  width: number
  height: number
  signal?: AbortSignal
  locale?: LangCode
  assertBeforeDispatch?: () => Promise<void>
  onRequestStart?: () => void
}): Promise<AtlasPaintPackageV2> {
  const geometry = parseAtlasReference(structuredClone(input.geometry))
  if (geometry.width / geometry.height < 1 / 3 || geometry.width / geometry.height > 6) throw new SfProjectCopyError("/source_b7ac2e6a28c5cc8016b406f2", '此地图过于狭长，当前图片接口需先分区增强；程序地图仍可完整使用。')
  const config = structuredClone(input.aiConfig)
  const style = input.style ?? 'painted', symbols = input.symbols ?? 'watercolor', seed = input.seed
  if (!['sketch', 'illustrated', 'painted'].includes(style) || !['watercolor', 'ink'].includes(symbols)) throw new SfProjectCopyError("/source_72ca1a07b32cedacb35a3c36", '地图绘画风格无效。')
  const gemini = input.protocol === 'gemini-interactions'
  const binding = gemini ? { provider: 'gemini' as const, baseUrl: config.baseUrl, apiKey: config.apiKey, model: input.imageModel.trim() }
    : referenceImageBindingFromAIConfigV1(config, input.imageModel)
  const locale = input.locale
  if (locale) await prepareProjectCopyLocale(locale)
  const prompt = atlasPaintPromptTextV1(style, locale)
  if (!prompt) throw new SfProjectCopyError("/source_72ca1a07b32cedacb35a3c36", '地图绘画风格无效。')
  const geometryHash = await atlasTerrainHash(geometry, seed)
  const frame = atlasPaintFrame(geometry.width, geometry.height, binding.provider === 'openai-compatible' ? 'openai-edit' : 'native')
  const reference = await frameAtlasPaintReference(input.reference, frame)
  input.signal?.throwIfAborted()
  const entry = await freezeFormalAIEntryBindingV1('world.map.paint-preview')
  const data = await executeFrozenFormalImagePreviewV1('world.map.paint-preview', entry,
    getAgentSkillV1('world-origin.map-config'), 'src/lib/world-map/atlas/paint-preview.ts',
    async () => {
      if (input.assertBeforeDispatch) await input.assertBeforeDispatch()
      input.signal?.throwIfAborted()
      const transport = { signal: input.signal, onRequestStart: input.onRequestStart }
      if (binding.provider === 'gemini'
      ) {
        return requestGeminiReferenceImageV1({ binding, prompt, reference, ratio: frame.ratio, ...transport })
      }
      if (binding.provider === 'agnes'
      ) {
        return requestAgnesReferenceImageV1({ binding, prompt: formatProjectCopyText(locale, '/source_4e00ff90e491d128efb1d1c3', `${prompt
        } Preserve the entire reference frame, including narrow sea padding at the edges. Do not crop or zoom.`, {p0: prompt}),
        reference, ratio: frame.ratio, ...transport })
      }
      return requestOpenAICompatibleImageEditV1({ binding, prompt,
        reference, width: frame.width, height: frame.height, ...transport })},
    { category: 'geography.world-map-paint' }, input.signal)
  input.signal?.throwIfAborted()
  const normalized = await cropAtlasPaintFrame(data, frame)
  input.signal?.throwIfAborted()
  const checked = await prepareAtlasPaintPreview(normalized, geometryHash, geometry)
  return { ...checked, version: 2, style, symbols, rendering: 'masked-v2',
    source: { provider: binding.provider, model: binding.model, createdAt: Date.now(), promptRevision: ATLAS_PAINT_REVISION } }
}
