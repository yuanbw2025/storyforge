import JSZip from 'jszip'
import type { LangCode } from '../../i18n/catalog'
import { ComicMessageErrorV1 } from '../../i18n/comic-diagnostics'
import { comicShowcaseTextV1, type ComicShowcaseKeyV1 } from '../../i18n/comic-showcase'
import layout from './showcase-native-layout.json'
import { rasterizeComicPageV1, wrapComicTextV1 } from './renderers'

const xml = (text: string) => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]!)
export interface ComicShowcaseArtV1 { id: string; imageUrl: string }

/** Only the versioned, project-owned lettering layers are projected. Source
 * artwork is reused byte-for-byte; author works and historical releases never
 * enter this renderer. */
export function renderNativeComicShowcaseSvgV1(input: ComicShowcaseArtV1 & { locale: LangCode; title: string }): string {
  const page = layout.pages.find(page => page.id === input.id)
  if (!page) throw new Error('MISSING_OWNED_COMIC_LETTERING_LAYOUT')
  const { width, height } = page
  const lettering = input.locale === 'zh-CN' ? '' : page.units.map(unit => {
    const title = unit.kind === 'title', credit = unit.kind === 'credit'
    const x=unit.nativeBox.x*width, y=unit.nativeBox.y*height
    const boxWidth=unit.nativeBox.width*width, boxHeight=unit.nativeBox.height*height
    const text = comicShowcaseTextV1(input.locale, unit.key as ComicShowcaseKeyV1)
    const minimum = title ? 28 : credit ? 11 : 16
    let fontSize = title ? 72 : credit ? 17 : Math.min(30, Math.max(22, unit.box.height * height / unit.lineCount * 1.15))
    let lines = wrapComicTextV1(text, boxWidth - 8, fontSize)
    while (fontSize > minimum && lines.length * fontSize * 1.18 > boxHeight - 4) {
      fontSize = Math.max(minimum,fontSize-1); lines = wrapComicTextV1(text, boxWidth - 8, fontSize)
    }
    if (lines.length * fontSize * 1.18 > boxHeight - 4) throw new Error(`OWNED_COMIC_LETTERING_OVERFLOW:${input.id}:${unit.key}:${input.locale}`)
    const top = y + (boxHeight - lines.length * fontSize * 1.18) / 2 + fontSize * .93
    const radius=unit.ink==='#151b21'?Math.min(28,boxHeight/2):3
    return `<g data-native-comic-copy="${unit.key}" data-font-size="${fontSize}"><rect x="${x}" y="${y}" width="${boxWidth}" height="${boxHeight}" rx="${radius}" fill="${unit.background}"/><text font-family="sans-serif" font-size="${fontSize}" font-weight="600" font-style="normal" letter-spacing="0" word-spacing="0" text-anchor="middle" fill="${unit.ink}">${lines.map((line,index) => `<tspan x="${x + boxWidth / 2}" y="${top + index * fontSize * 1.18}">${xml(line)}</tspan>`).join('')}</text></g>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${xml(input.title)}" lang="${input.locale}" data-native-comic-page="${xml(input.id)}"><title>${xml(input.title)}</title><image href="${xml(input.imageUrl)}" width="${width}" height="${height}"/>${lettering}</svg>`
}

async function embeddedSourceImage(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new ComicMessageErrorV1('msg_1e7bf6e63f')
  const blob = await response.blob()
  return new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload=()=>resolve(String(reader.result)); reader.onerror=()=>reject(reader.error); reader.readAsDataURL(blob) })
}

/** This small image-only PDF container shares the exact native SVG/raster
 * pages used by CBZ. It creates no second lettering or image-generation path. */
function rasterPdf(title: string, locale: LangCode, images: Array<{ data: Uint8Array; width: number; height: number }>): Blob {
  const encoder = new TextEncoder(), parts: Uint8Array<ArrayBuffer>[] = [], offsets: number[] = [0]
  let length = 0
  const append = (part: string | Uint8Array) => { const bytes=typeof part==='string'?encoder.encode(part):new Uint8Array(part); parts.push(bytes); length+=bytes.length }
  const object = (id: number, content: string | Uint8Array[]) => {
    offsets[id]=length; append(`${id} 0 obj\n`)
    if(typeof content==='string')append(content); else content.forEach(append)
    append('\nendobj\n')
  }
  append('%PDF-1.4\n'); append(new Uint8Array([37,226,227,207,211,10]))
  object(1,`<< /Type /Catalog /Pages 2 0 R /Lang (${locale}) >>`)
  object(2,`<< /Type /Pages /Count ${images.length} /Kids [${images.map((_,i)=>`${4+i*3} 0 R`).join(' ')}] >>`)
  const titleHex=Array.from({length:title.length},(_,i)=>title.charCodeAt(i).toString(16).padStart(4,'0')).join('')
  object(3,`<< /Title <FEFF${titleHex}> /Producer (StoryForge) >>`)
  images.forEach((image,index)=>{
    const id=4+index*3,w=image.width/2,h=image.height/2,command=`q ${w} 0 0 ${h} 0 0 cm /PageImage Do Q`
    object(id,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /PageImage ${id+2} 0 R >> >> /Contents ${id+1} 0 R >>`)
    object(id+1,`<< /Length ${encoder.encode(command).length} >>\nstream\n${command}\nendstream`)
    object(id+2,[encoder.encode(`<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.data.length} >>\nstream\n`),image.data,encoder.encode('\nendstream')])
  })
  const xref=length
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
  for(const offset of offsets.slice(1))append(`${String(offset).padStart(10,'0')} 00000 n \n`)
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(parts, {type:'application/pdf'})
}

export async function exportNativeComicShowcaseV1(input: { title: string; locale: LangCode; pages: readonly ComicShowcaseArtV1[]; format: 'pdf' | 'cbz' }): Promise<Blob> {
  const { title, locale, format }=input, pages=input.pages.map(page=>({...page}))
  const bookId=pages[0]?.id.split('/')[0]
  const expected=layout.pages.filter(page=>page.id.startsWith(bookId+'/')).map(page=>page.id)
  if(!bookId || expected.length<2 || pages.map(page=>page.id).join('|')!==expected.join('|')) throw new Error('INCOMPLETE_OWNED_COMIC_EDITION')
  const zip = new JSZip(), images: Array<{ data: Uint8Array; width: number; height: number }> = []
  for(const [index,page] of pages.entries()) {
    const svg=renderNativeComicShowcaseSvgV1({...page,locale,title,imageUrl:await embeddedSourceImage(page.imageUrl)})
    const blob=await rasterizeComicPageV1(svg,format==='pdf'?'image/jpeg':'image/png')
    const metadata=layout.pages.find(item=>item.id===page.id)!
    if(format==='pdf')images.push({data:new Uint8Array(await blob.arrayBuffer()),width:metadata.width,height:metadata.height})
    else zip.file(`${String(index).padStart(3,'0')}.png`,blob)
  }
  if(format==='pdf')return rasterPdf(title,locale,images)
  zip.file('ComicInfo.xml',`<?xml version="1.0" encoding="UTF-8"?><ComicInfo><Title>${xml(title)}</Title><LanguageISO>${locale==='zh-CN'?'zh':locale}</LanguageISO><PageCount>${pages.length}</PageCount></ComicInfo>`)
  return zip.generateAsync({type:'blob',mimeType:'application/vnd.comicbook+zip',compression:'DEFLATE'})
}
