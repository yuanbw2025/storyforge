import { ProjectCopyError } from '../../i18n/project-copy-value'
import { comicChoiceTextV1 } from '../../i18n/comic-choice-labels'
import type { LangCode } from '../../i18n/catalog'
import { ComicMessageErrorV1, comicDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import JSZip from 'jszip'
import type { ComicPage, ComicPanel, ComicTargetSpecV1 } from '../types'

export interface ComicPageRenderV1 {
  locale?: LangCode
  page: ComicPage
  panels: ComicPanel[]
  targetSpec: ComicTargetSpecV1
  assetDataUrls: ReadonlyMap<string, string> | Readonly<Record<string, string>>
  mode: 'storyboard' | 'formal'
}

export interface ComicBookRenderV1 {
  locale?: LangCode
  title: string
  pages: Array<Omit<ComicPageRenderV1, 'targetSpec' | 'mode'> & { panels: ComicPanel[] }>
  targetSpec: ComicTargetSpecV1
}

function escapeXml(value: string): string {
  return value.replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&apos;', '"': '&quot;' })[char]!)
}

function assetUrl(input: ComicPageRenderV1, key: string): string | undefined {
  if ('get' in input.assetDataUrls && typeof input.assetDataUrls.get === 'function') return input.assetDataUrls.get(key)
  return (input.assetDataUrls as Readonly<Record<string, string>>)[key]
}

export function comicPagePixelsV1(spec: ComicTargetSpecV1): { width: number; height: number; bleed: number } {
  if (spec.pageSize.unit === 'px') return { width: Math.round(spec.pageSize.width), height: Math.round(spec.pageSize.height), bleed: Math.round(spec.pageSize.bleed) }
  const scale = 144 / 25.4
  return { width: Math.round(spec.pageSize.width * scale), height: Math.round(spec.pageSize.height * scale), bleed: Math.round(spec.pageSize.bleed * scale) }
}

type GraphemeSegmenterV1 = new (locale: string | undefined, options: { granularity: 'grapheme' }) => {
  segment(text: string): Iterable<{ segment: string }>
}
const Segmenter = Reflect.get(Intl, 'Segmenter') as GraphemeSegmenterV1 | undefined
const graphemeSegmenter = Segmenter ? new Segmenter(undefined, { granularity: 'grapheme' }) : undefined
function graphemes(text: string): string[] {
  return graphemeSegmenter ? Array.from(graphemeSegmenter.segment(text), part => part.segment)
    : text.match(/\P{M}\p{M}*|\p{M}+/gu) ?? []
}
let textMeasureContext: CanvasRenderingContext2D | null | undefined
function textWidth(text: string, fontSize: number, font: string): number {
  if (textMeasureContext === undefined) {
    // SSR and test DOMs need a conservative pure fallback, not a canvas shim.
    textMeasureContext = typeof document !== 'undefined' && typeof CanvasRenderingContext2D !== 'undefined'
      ? document.createElement('canvas').getContext('2d') : null
  }
  if (textMeasureContext) {
    textMeasureContext.font = font.replace(/(?=(?:sans-serif|serif)$)/, `${fontSize}px `)
    return textMeasureContext.measureText(text).width
  }
  return graphemes(text).reduce((sum, part) => sum + (/\p{Extended_Pictographic}/u.test(part) ? 2 : 1) * fontSize, 0)
}

/** Keep ordinary words together; split overlong words only at grapheme
 * boundaries. The exact same width calculation drives the overflow check. */
export function wrapComicTextV1(text: string, width: number, fontSize: number, font = '600 sans-serif'): string[] {
  const limit = Math.max(1, width)
  const result: string[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    if (!paragraph) { result.push(''); continue }
    let line = ''
    for (const word of paragraph.match(/\s+|\S+/gu) ?? []) {
      if (line && textWidth(line + word, fontSize, font) > limit) { result.push(line); line = '' }
      if (textWidth(word, fontSize, font) <= limit) { line += word; continue }
      for (const part of graphemes(word)) {
        if (line && textWidth(line + part, fontSize, font) > limit) { result.push(line); line = '' }
        line += part
      }
    }
    if (line) result.push(line)
  }
  return result
}

const textLines = wrapComicTextV1

export function comicLetteringOverflowsV1(panel:ComicPanel,item:ComicPanel['lettering'][number],spec:ComicTargetSpecV1):boolean {
  const pixels=comicPagePixelsV1(spec),width=item.frame.width*panel.frame.width*pixels.width,height=item.frame.height*panel.frame.height*pixels.height
  if(item.direction==='vertical') {
    const perColumn=Math.max(1,Math.floor((height-item.fontSize)/(item.fontSize*1.15)))
    const columns=Math.ceil(graphemes(item.text).length/perColumn)
    return columns>Math.max(1,Math.floor(width/(item.fontSize*1.1))) || height<item.fontSize*1.2 || (item.text.length > 0 && width < item.fontSize * 1.1)
  }
  const font = `${item.kind === 'sfx' ? 'italic 800' : '600'} ${item.fontFamily === 'storyforge-serif' ? 'serif' : 'sans-serif'}`
  return graphemes(item.text).some(part => textWidth(part,item.fontSize,font)>width*.82)
    || textLines(item.text,width*.82,item.fontSize,font).length*item.fontSize*1.2>height-item.fontSize*.2
}

function speechShape(item: ComicPanel['lettering'][number], x: number, y: number, width: number, height: number, panelX: number, panelY: number, panelWidth: number, panelHeight: number): string {
  if (item.kind === 'sfx') return ''
  if (item.kind === 'caption') return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${Math.min(9, height * .06)}" fill="${escapeXml(item.fillColor)}" stroke="${escapeXml(item.strokeColor)}" stroke-width="${item.strokeWidth}"/>`
  const cx = x + width / 2; const cy = y + height / 2
  if (item.kind === 'thought') {
    const body = `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${Math.min(width, height) * .38}" fill="${escapeXml(item.fillColor)}" stroke="${escapeXml(item.strokeColor)}" stroke-width="${item.strokeWidth}"/>`
    if (!item.tail) return body
    const tx = panelX + item.tail.x * panelWidth; const ty = panelY + item.tail.y * panelHeight
    const firstX = cx + (tx - cx) * .58; const firstY = cy + (ty - cy) * .58
    const secondX = cx + (tx - cx) * .8; const secondY = cy + (ty - cy) * .8
    return `${body}<circle cx="${firstX}" cy="${firstY}" r="${Math.max(3, Math.min(width, height) * .07)}" fill="${escapeXml(item.fillColor)}" stroke="${escapeXml(item.strokeColor)}" stroke-width="${Math.max(1, item.strokeWidth * .75)}"/><circle cx="${secondX}" cy="${secondY}" r="${Math.max(2, Math.min(width, height) * .035)}" fill="${escapeXml(item.fillColor)}" stroke="${escapeXml(item.strokeColor)}" stroke-width="${Math.max(1, item.strokeWidth * .6)}"/>`
  }
  const body = `<ellipse cx="${cx}" cy="${cy}" rx="${width / 2}" ry="${height / 2}" fill="${escapeXml(item.fillColor)}" stroke="${escapeXml(item.strokeColor)}" stroke-width="${item.strokeWidth}"/>`
  if (!item.tail) return body
  const tx = panelX + item.tail.x * panelWidth; const ty = panelY + item.tail.y * panelHeight
  const baseY = y + height * .82; const spread = Math.max(4, width * .07)
  const tail = `<path d="M ${cx - spread} ${baseY} L ${tx} ${ty} L ${cx + spread} ${baseY}" fill="${escapeXml(item.fillColor)}" stroke="${escapeXml(item.strokeColor)}" stroke-width="${item.strokeWidth}" stroke-linejoin="round"/>`
  return `${tail}${body}`
}

function letteringSvg(panel: ComicPanel, pageWidth: number, pageHeight: number): string {
  const panelX = panel.frame.x * pageWidth
  const panelY = panel.frame.y * pageHeight
  const panelWidth = panel.frame.width * pageWidth
  const panelHeight = panel.frame.height * pageHeight
  return [...panel.lettering].sort((left, right) => left.zIndex - right.zIndex).map(item => {
    const x = panelX + item.frame.x * panelWidth
    const y = panelY + item.frame.y * panelHeight
    const width = item.frame.width * panelWidth
    const height = item.frame.height * panelHeight
    const font = item.fontFamily === 'storyforge-serif' ? 'serif' : 'sans-serif'
    const shape = speechShape(item, x, y, width, height, panelX, panelY, panelWidth, panelHeight)
    if (item.direction === 'vertical') {
      const chars = graphemes(item.text)
      const perColumn = Math.max(1, Math.floor((height - item.fontSize) / (item.fontSize * 1.15)))
      const text = chars.map((char, index) => {
        const column = Math.floor(index / perColumn)
        const row = index % perColumn
        return `<text x="${x + width - item.fontSize * (.8 + column * 1.1)}" y="${y + item.fontSize * (1.1 + row * 1.15)}" font-family="${font}" font-size="${item.fontSize}" fill="${escapeXml(item.textColor)}" text-anchor="middle">${escapeXml(char)}</text>`
      }).join('')
      return `<g data-lettering-id="${escapeXml(item.id)}">${shape}${text}</g>`
    }
    const lines = textLines(item.text, width * .82, item.fontSize, `${item.kind === 'sfx' ? 'italic 800' : '600'} ${font}`)
    const startY = y + Math.max(item.fontSize * 1.1, (height - lines.length * item.fontSize * 1.2) / 2 + item.fontSize)
    const tspans = lines.map((line, index) => `<tspan x="${x + width / 2}" y="${startY + index * item.fontSize * 1.2}">${escapeXml(line)}</tspan>`).join('')
    return `<g data-lettering-id="${escapeXml(item.id)}">${shape}<text font-family="${font}" font-size="${item.fontSize}" font-weight="${item.kind === 'sfx' ? 800 : 600}" font-style="${item.kind === 'sfx' ? 'italic' : 'normal'}" fill="${escapeXml(item.textColor)}" text-anchor="middle" paint-order="stroke" stroke="${escapeXml(item.strokeColor)}" stroke-width="${item.kind === 'sfx' ? Math.max(2, item.strokeWidth) : 0}">${tspans}</text></g>`
  }).join('')
}

function storyboardPlaceholderSvg(panel: ComicPanel, index: number, x: number, y: number, width: number, height: number, pageWidth: number, locale?: LangCode): string {
  const labelSize = Math.max(15, Math.min(32, pageWidth * .013))
  const bodySize = Math.max(17, Math.min(38, Math.min(width / 17, height / 10)))
  const inset = Math.max(10, Math.min(width, height) * .045)
  const labelY = y + inset + labelSize
  const description = panel.moment?.trim() || panel.action.trim() || comicDiagnosticTextV1(locale ?? 'zh-CN', 'msg_4192efbbe6')
  const lines = textLines(description, Math.max(1, width - inset * 2), bodySize).slice(0, Math.max(2, Math.floor(height * .22 / (bodySize * 1.25))))
  const textY = y + height * .76
  const tspans = lines.map((line, lineIndex) => `<tspan x="${x + inset}" y="${textY + lineIndex * bodySize * 1.22}">${escapeXml(line)}</tspan>`).join('')
  const subjectCount = Math.max(1, Math.min(3, panel.subjectStates?.length || panel.continuityRefs?.length || 1))
  const silhouettes = Array.from({ length: subjectCount }, (_, subjectIndex) => {
    const centerX = x + width * (.38 + subjectIndex * .16 - (subjectCount - 1) * .08)
    const centerY = y + height * .43 + subjectIndex * height * .025
    const head = Math.max(8, Math.min(width, height) * .055)
    return `<g opacity="${.34 + subjectIndex * .08}"><circle cx="${centerX}" cy="${centerY - head * 1.45}" r="${head}" fill="#4d5660"/><path d="M ${centerX - head * 1.35} ${centerY - head * .35} Q ${centerX} ${centerY - head * 1.05} ${centerX + head * 1.35} ${centerY - head * .35} L ${centerX + head * 1.8} ${centerY + head * 2.4} L ${centerX - head * 1.8} ${centerY + head * 2.4} Z" fill="#4d5660"/></g>`
  }).join('')
  return `<g data-storyboard-placeholder="${escapeXml(panel.stableKey)}"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="#e8edf0"/><path d="M ${x} ${y + height * .62} L ${x + width} ${y + height * .46} M ${x + width * .18} ${y} L ${x + width * .5} ${y + height * .68} M ${x + width * .82} ${y} L ${x + width * .5} ${y + height * .68}" fill="none" stroke="#78848d" stroke-width="${Math.max(1, pageWidth * .0007)}" opacity=".18"/>${silhouettes}<rect x="${x}" y="${y + height * .69}" width="${width}" height="${height * .31}" fill="#f8f6f0" fill-opacity=".94"/><circle cx="${x + inset + labelSize * .55}" cy="${labelY - labelSize * .38}" r="${labelSize * .55}" fill="#20272d"/><text x="${x + inset + labelSize * .55}" y="${labelY - labelSize * .18}" text-anchor="middle" font-family="sans-serif" font-size="${labelSize * .72}" font-weight="800" fill="#fff">${index + 1}</text><text x="${x + inset + labelSize * 1.35}" y="${labelY}" font-family="sans-serif" font-size="${labelSize * .68}" font-weight="700" letter-spacing="${labelSize * .08}" fill="#39434b">${escapeXml((locale===undefined?panel.shot.size:comicChoiceTextV1(locale,panel.shot.size)).toUpperCase())} · ${escapeXml((locale===undefined?panel.shot.angle:comicChoiceTextV1(locale,panel.shot.angle)).toUpperCase())}</text><text font-family="sans-serif" font-size="${bodySize}" font-weight="600" fill="#20272d">${tspans}</text></g>`
}

export function renderComicPageSvgV1(input: ComicPageRenderV1): string {
  const { width, height, bleed } = comicPagePixelsV1(input.targetSpec)
  const sorted = [...input.panels].sort((left, right) => left.order - right.order)
  if (!sorted.length) throw new ComicMessageErrorV1('msg_32c500605c')
  const missing = sorted.filter(panel => !panel.selectedMediaAssetKey || !assetUrl(input, panel.selectedMediaAssetKey))
  if (input.mode === 'formal' && missing.length) throw new ComicMessageErrorV1('msg_915f608055', { p0: String(missing.map(panel => panel.stableKey).join('、')) })
  const filters = input.targetSpec.colorMode === 'color' ? '' : `<filter id="color-mode"><feColorMatrix type="saturate" values="0"/>${input.targetSpec.colorMode === 'monochrome' ? '<feComponentTransfer><feFuncR type="discrete" tableValues="0 1"/><feFuncG type="discrete" tableValues="0 1"/><feFuncB type="discrete" tableValues="0 1"/></feComponentTransfer>' : ''}</filter>`
  const defs = sorted.map(panel => `<clipPath id="clip-${escapeXml(panel.stableKey)}"><rect x="${panel.frame.x * width}" y="${panel.frame.y * height}" width="${panel.frame.width * width}" height="${panel.frame.height * height}"/></clipPath>`).join('')
  const panels = sorted.map((panel, index) => {
    const x = panel.frame.x * width; const y = panel.frame.y * height
    const panelWidth = panel.frame.width * width; const panelHeight = panel.frame.height * height
    const selected = panel.selectedMediaAssetKey ? assetUrl(input, panel.selectedMediaAssetKey) : undefined
    const cx = x + panelWidth / 2; const cy = y + panelHeight / 2
    const media = selected
      ? `<image href="${escapeXml(selected)}" x="${x}" y="${y}" width="${panelWidth}" height="${panelHeight}" preserveAspectRatio="xMidYMid ${panel.imageTransform.fit === 'cover' ? 'slice' : 'meet'}" transform="translate(${panel.imageTransform.offsetX * panelWidth} ${panel.imageTransform.offsetY * panelHeight}) translate(${cx} ${cy}) rotate(${panel.imageTransform.rotation}) scale(${panel.imageTransform.scale}) translate(${-cx} ${-cy})"/>`
      : storyboardPlaceholderSvg(panel, index, x, y, panelWidth, panelHeight, width, input.locale)
    return `<g data-panel-key="${escapeXml(panel.stableKey)}" clip-path="url(#clip-${escapeXml(panel.stableKey)})"${filters ? ' filter="url(#color-mode)"' : ''}>${media}</g><rect x="${x}" y="${y}" width="${panelWidth}" height="${panelHeight}" fill="none" stroke="#111" stroke-width="${Math.max(2, width * .002)}"/>${letteringSvg(panel, width, height)}`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" data-storyforge-comic-page="1"><metadata>${escapeXml(JSON.stringify({ version: 1, pageStableKey: input.page.stableKey, readingDirection: input.targetSpec.readingDirection, bleed }))}</metadata><defs>${filters}${defs}</defs><rect width="${width}" height="${height}" fill="#fff"/>${panels}</svg>`
}

async function drawComicPage(svg: string): Promise<{ canvas: HTMLCanvasElement; context: CanvasRenderingContext2D }> {
  if (typeof document === 'undefined') throw new ComicMessageErrorV1('msg_e8e76222f3')
  const match = svg.match(/<svg[^>]*width="(\d+)"[^>]*height="(\d+)"/)
  if (!match) throw new ComicMessageErrorV1('msg_3de0001871')
  const canvas = document.createElement('canvas'); canvas.width = Number(match[1]); canvas.height = Number(match[2])
  const context = canvas.getContext('2d')
  if (!context) throw new ComicMessageErrorV1('msg_520c836724')
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const image = new Image()
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new ComicMessageErrorV1('msg_1e7bf6e63f')); image.src = url })
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { canvas, context }
  } finally { URL.revokeObjectURL(url) }
}

export async function rasterizeComicPageV1(svg: string, mimeType: 'image/png' | 'image/webp' = 'image/png'): Promise<Blob> {
  const { canvas } = await drawComicPage(svg)
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new ComicMessageErrorV1('msg_e7992fb3d7')), mimeType, .94))
}

async function comicPagePdfRaster(svg: string) {
  const { context, canvas } = await drawComicPage(svg)
  const { width, height } = canvas
  const rgba = context.getImageData(0, 0, width, height).data
  // Comic page SVGs have an opaque page background.
  const rgb = new Uint8Array(width * height * 3)
  for (let pixel = 0; pixel < width * height; pixel++) {
    rgb[pixel * 3] = rgba[pixel * 4]
    rgb[pixel * 3 + 1] = rgba[pixel * 4 + 1]
    rgb[pixel * 3 + 2] = rgba[pixel * 4 + 2]
  }
  const image = await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).blob()
  return { width, height, image }
}

function fileNumber(value: number): string { return String(value + 1).padStart(4, '0') }

export function renderComicStoryboardTextV1(book: ComicBookRenderV1): string {
  const locale = book.locale ?? 'zh-CN'
  const enumLabel=(value:string)=>book.locale===undefined?value:comicChoiceTextV1(locale,value)
  return [`# ${book.title}`, comicDiagnosticTextV1(locale, 'msg_573bf772ee', { p0: book.targetSpec.readingDirection.toUpperCase() }), ...book.pages.flatMap(({ page, panels }) => [
    comicDiagnosticTextV1(locale, 'msg_32e07b83a7', { p0: page.chapterNumber, p1: page.order + 1, p2: page.summary }),
    ...[...panels].sort((left, right) => left.order - right.order).map(panel => [
      comicDiagnosticTextV1(locale, 'msg_fb07153c66', { p0: panel.order + 1, p1: enumLabel(panel.shot.size), p2: enumLabel(panel.shot.angle), p3: enumLabel(panel.shot.movement) }),
      comicDiagnosticTextV1(locale, 'msg_da8f88304a', { p0: panel.action }),
      comicDiagnosticTextV1(locale, 'msg_4801ccb5e0', { p0: panel.sourceUnitIds.join(', ') }),
      comicDiagnosticTextV1(locale, 'msg_1048ceb75a', { p0: panel.continuityRefs.map(ref => `${ref.subjectKey}(${ref.note})`).join(locale === 'zh-CN' ? '；' : '; ') || comicDiagnosticTextV1(locale, 'msg_484d556139') }),
      comicDiagnosticTextV1(locale, 'msg_d68bc4e966', { p0: panel.lettering.map(item => `[${enumLabel(item.kind)}] ${item.text}`).join(locale === 'zh-CN' ? '；' : '; ') || comicDiagnosticTextV1(locale, 'msg_484d556139') }),
      book.locale === undefined ? `Prompt：${panel.visualPrompt}` : comicDiagnosticTextV1(locale,'storyboardPrompt',{p0:panel.visualPrompt}),
      book.locale === undefined ? `Negative：${panel.negativePrompt}` : comicDiagnosticTextV1(locale,'storyboardNegative',{p0:panel.negativePrompt}),
    ].join('\n')),
  ])].join('\n')
}

export async function renderComicArchiveV1(input: ComicBookRenderV1 & { format: 'png-zip' | 'webp-zip' | 'cbz'; mode?: 'storyboard' | 'formal' }): Promise<Blob> {
  const zip = new JSZip()
  const mimeType = input.format === 'webp-zip' ? 'image/webp' : 'image/png'
  const extension = mimeType === 'image/webp' ? 'webp' : 'png'
  const manifest: Array<{ file: string; pageStableKey: string; chapterNumber: number; order: number }> = []
  for (const item of [...input.pages].sort((left, right) => left.page.order - right.page.order)) {
    const svg = renderComicPageSvgV1({ ...item, locale: input.locale, targetSpec: input.targetSpec, mode: input.mode ?? 'formal' })
    const blob = await rasterizeComicPageV1(svg, mimeType)
    const file = `pages/${fileNumber(item.page.order)}.${extension}`
    zip.file(file, blob); manifest.push({ file, pageStableKey: item.page.stableKey, chapterNumber: item.page.chapterNumber, order: item.page.order })
  }
  zip.file('manifest.json', JSON.stringify({ version: 1, title: input.title, readingDirection: input.targetSpec.readingDirection, colorMode: input.targetSpec.colorMode, pages: manifest }, null, 2))
  if (input.format === 'cbz') zip.file('ComicInfo.xml', `<?xml version="1.0" encoding="UTF-8"?><ComicInfo><Title>${escapeXml(input.title)}</Title><PageCount>${manifest.length}</PageCount><Manga>${input.targetSpec.readingDirection === 'rtl' ? 'YesAndRightToLeft' : 'No'}</Manga></ComicInfo>`)
  return zip.generateAsync({ type: 'blob', mimeType: input.format === 'cbz' ? 'application/vnd.comicbook+zip' : 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 6 } })
}

export async function renderComicPrintHtmlV1(input: ComicBookRenderV1 & { mode?: 'storyboard' | 'formal' }): Promise<string> {
  const pageDataUrls: string[] = []
  for (const item of [...input.pages].sort((left, right) => left.page.order - right.page.order)) {
    const blob = await rasterizeComicPageV1(renderComicPageSvgV1({ ...item, locale: input.locale, targetSpec: input.targetSpec, mode: input.mode ?? 'formal' }), 'image/png')
    pageDataUrls.push(await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob) }))
  }
  return `<!doctype html><html lang="${input.locale ?? 'zh-CN'}"><head><meta charset="utf-8"><title>${escapeXml(input.title)}</title><style>@page{size:${input.targetSpec.pageSize.width}${input.targetSpec.pageSize.unit} ${input.targetSpec.pageSize.height}${input.targetSpec.pageSize.unit};margin:0}html,body{margin:0;background:#222}.page{width:100vw;height:100vh;display:flex;align-items:center;justify-content:center;break-after:page}.page img{display:block;max-width:100%;max-height:100%;object-fit:contain}</style></head><body>${pageDataUrls.map((url, index) => `<section class="page" data-page="${index + 1}"><img src="${url}" alt="${escapeXml(comicDiagnosticTextV1(input.locale ?? 'zh-CN', 'msg_548f02eaf5', { p0: index + 1 }))}"></section>`).join('')}</body></html>`
}

/** Downloadable print artwork uses the same composited page as PNG and print HTML. */
export async function renderComicPdfV1(input: ComicBookRenderV1 & { mode?: 'storyboard' | 'formal' }): Promise<Blob> {
  const pages = [...input.pages].sort((a, b) => a.page.order - b.page.order)
  if (!pages.length) throw new ProjectCopyError('/source_ddebec4530a4767fa5ff0b0c', '[comic-render] 无页面可导出')
  const { width, height, unit } = input.targetSpec.pageSize
  const points = unit === 'mm' ? 72 / 25.4 : 72 / 96
  const w = (width * points).toFixed(4)
  const h = (height * points).toFixed(4)
  const encoder = new TextEncoder()
  const parts: BlobPart[] = []
  const offsets = [0]
  let length = 0
  const append = (value: string | Blob | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof value === 'string' ? encoder.encode(value) : value
    parts.push(bytes)
    length += bytes instanceof Blob ? bytes.size : bytes.byteLength
  }
  const writeObject = (id: number, ...body: Parameters<typeof append>[0][]) => {
    offsets[id] = length
    append(`${id} 0 obj\n`)
    for (const chunk of body) append(chunk)
    append('\nendobj\n')
  }
  append('%PDF-1.4\n%')
  append(new Uint8Array([0xe2, 0xe3, 0xcf, 0xd3, 0x0a]))
  const direction = input.targetSpec.readingDirection === 'rtl' ? 'R2L' : 'L2R'
  const pageIds = pages.map((_, i) => 3 + i * 3)
  writeObject(1, `<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /Direction /${direction} >> >>`)
  writeObject(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`)
  for (const [index, page] of pages.entries()) {
    const id = pageIds[index]
    const image = await comicPagePdfRaster(renderComicPageSvgV1({ ...page, locale: input.locale, targetSpec: input.targetSpec, mode: input.mode ?? 'formal' }))
    writeObject(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /PageImage ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`)
    writeObject(id + 1,`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /BitsPerComponent 8 /ColorSpace /DeviceRGB /Filter /FlateDecode /Length ${image.image.size} >>\nstream\n`,
      image.image, '\nendstream')
    const content = `q\n${w} 0 0 ${h} 0 0 cm\n/PageImage Do\nQ\n`
    writeObject(id + 2, `<< /Length ${content.length} >>\nstream\n${content}endstream`)
  }
  const xref = length
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
  for (const offset of offsets.slice(1)) append(`${String(offset).padStart(10, '0')} 00000 n \n`)
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts, { type: 'application/pdf' })
}
