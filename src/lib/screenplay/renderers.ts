import type { LangCode } from '../../i18n/catalog'
import { ScreenplayMessageErrorV1, screenplayDiagnosticLabelV1, screenplayDiagnosticTextV1 } from '../../i18n/screenplay-diagnostics'
import type { ScreenplayBlock, ScreenplayReleaseManifestV1, ScreenplayScene, ScreenplayTargetSpecV1 } from '../types'

export type ScreenplayRenderableSceneV1 = Pick<ScreenplayScene,
  'stableKey' | 'episodeNumber' | 'sceneNumber' | 'order' | 'intExt' | 'location' | 'timeOfDay' | 'blocks'
>

export interface ScreenplayRenderDocumentV1 {
  title: string
  targetSpec: ScreenplayTargetSpecV1
  scenes: ScreenplayRenderableSceneV1[]
  includeNotes?: boolean
}

function orderedScenes(document: ScreenplayRenderDocumentV1): ScreenplayRenderableSceneV1[] {
  return [...document.scenes].sort((left, right) => left.order - right.order || left.episodeNumber - right.episodeNumber || left.sceneNumber - right.sceneNumber)
}

function heading(scene: ScreenplayRenderableSceneV1): string {
  return `${scene.intExt === 'INT_EXT' ? 'INT./EXT.' : `${scene.intExt}.`} ${scene.location.toLocaleUpperCase()} - ${scene.timeOfDay.toLocaleUpperCase()}`
}

function cue(block: Extract<ScreenplayBlock, { type: 'character' }>): string {
  return `${block.name.toLocaleUpperCase()}${block.extension ? ` (${block.extension})` : ''}${block.dualDialogue ? ' ^' : ''}`
}

/** AST text is literal, not author-supplied Fountain markup. */
function fountainText(value: string): string {
  // The reference readers do not reliably escape literal note delimiters.
  // Never silently hide manuscript text inside a note or alter the stored AST.
  if (value.includes('[[')) throw new ScreenplayMessageErrorV1('msg_89a5645f32')
  return value.replace(/\r\n?/g, '\n').replace(/[\\*_]/g, '\\$&')
    .replace(/^([ \t]*)([!~])/gm, '$1\\$2')
}

function fountainLine(value: string, label: string): string {
  if (/[\r\n\u2028\u2029]/.test(value)) throw new ScreenplayMessageErrorV1('msg_ef5d9566e0', { p0: screenplayDiagnosticLabelV1(label) })
  return fountainText(value)
}

function fountainContinuousText(value: string): string {
  // Fountain reserves a line containing exactly two spaces for an internal
  // blank line; a truly empty line would end this dialogue/note block.
  return fountainText(value).split('\n').map(line => line.trim() ? line : '  ').join('\n')
}

function titlePageLines(document: ScreenplayRenderDocumentV1): string[] {
  const page = document.targetSpec.titlePage
  const field = (key: string, value: string) => {
    const text = fountainText(value)
    return text.includes('\n') ? `${key}:\n${text.split('\n').map(line => `   ${line}`).join('\n')}` : `${key}: ${text}`
  }
  return [
    field('Title', document.title),
    ...(page.creditLine.trim() ? [field('Credit', page.creditLine)] : []),
    ...(page.authorDisplayName.trim() ? [field('Author', page.authorDisplayName)] : []),
    ...(page.contactText ? [field('Contact', page.contactText)] : []),
    ...(page.copyrightNotice ? [field('Copyright', page.copyrightNotice)] : []),
    ...(page.draftLabel ? [field('Draft date', page.draftLabel)] : []),
  ]
}

export function renderScreenplayFountainV1(document: ScreenplayRenderDocumentV1, locale: LangCode = 'zh-CN'): string {
  const lines = [...titlePageLines(document), '']
  let episode = 0
  for (const scene of orderedScenes(document)) {
    if (document.targetSpec.format !== 'film' && scene.episodeNumber !== episode) {
      episode = scene.episodeNumber
      lines.push(screenplayDiagnosticTextV1(locale, 'msg_3170ef144a', { p0: episode }), '')
    }
    const sceneHeading = heading(scene)
    if (/#[-\w.]+#\s*$/.test(sceneHeading)) throw new ScreenplayMessageErrorV1('msg_6adf3d4516')
    lines.push(`.${fountainLine(sceneHeading, '场景标题')}`, '')
    for (const block of scene.blocks) {
      if (block.type === 'note' && !document.includeNotes) continue
      if (block.type === 'character') {
        if (block.name.includes('^')) throw new ScreenplayMessageErrorV1('msg_80b7c15487')
        lines.push(`@${fountainLine(block.name, '角色名')}${block.extension ? ` (${block.extension})` : ''}${block.dualDialogue ? ' ^' : ''}`)
        continue
      }
      if (block.type === 'parenthetical') {
        lines.push(`(${fountainLine(block.text.replace(/^\(|\)$/g, ''), '括注')})`)
        continue
      }
      if (block.type === 'dialogue') {
        if (block.text.split(/\r\n?|\n/).some(line => /^\s*\(.+\)\s*$/.test(line))) throw new ScreenplayMessageErrorV1('msg_3c10ac0bb5')
        lines.push(fountainContinuousText(block.text))
      }
      else if (block.type === 'transition') {
        if (block.text.trimEnd().endsWith('<')) throw new ScreenplayMessageErrorV1('msg_e0fa3fe138')
        lines.push(`> ${fountainLine(block.text, '转场')}`)
      } else if (block.type === 'note') {
        if (block.text.includes(']]')) throw new ScreenplayMessageErrorV1('msg_0c4a5231b1')
        lines.push(`[[${fountainContinuousText(block.text)}]]`)
      }
      // Fountain has no separate Shot element. It uses action paragraphs;
      // FDX and print retain the original typed Shot block independently.
      else lines.push(fountainText(block.text).replace(/(^[ \t\n]*|\n[ \t]*\n)([ \t]*)(?=\S)/g, '$1$2!'))
      lines.push('')
    }
  }
  return lines.join('\n').trimEnd() + '\n'
}

function xml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function fdxParagraph(type: string, text: string, sceneNumber?: number): string {
  return `<Paragraph Type="${xml(type)}"${sceneNumber == null ? '' : ` Number="${sceneNumber}"`}><Text>${xml(text)}</Text></Paragraph>`
}

export function renderScreenplayFdxV1(document: ScreenplayRenderDocumentV1): string {
  const paragraphs: string[] = []
  for (const scene of orderedScenes(document)) {
    paragraphs.push(fdxParagraph('Scene Heading', heading(scene), scene.sceneNumber))
    for (const block of scene.blocks) {
      if (block.type === 'note' && !document.includeNotes) continue
      if (block.type === 'character') paragraphs.push(fdxParagraph('Character', cue(block)))
      else if (block.type === 'parenthetical') paragraphs.push(fdxParagraph('Parenthetical', `(${block.text.replace(/^\(|\)$/g, '')})`))
      else if (block.type === 'dialogue') paragraphs.push(fdxParagraph('Dialogue', block.text))
      else if (block.type === 'transition') paragraphs.push(fdxParagraph('Transition', block.text))
      else if (block.type === 'shot') paragraphs.push(fdxParagraph('Shot', block.text))
      else if (block.type === 'note') paragraphs.push(fdxParagraph('General', `[[${block.text}]]`))
      else paragraphs.push(fdxParagraph('Action', block.text))
    }
  }
  const page = document.targetSpec.titlePage
  return `<?xml version="1.0" encoding="UTF-8"?>\n<FinalDraft DocumentType="Script" Template="No" Version="1"><Content>${paragraphs.join('')}</Content><TitlePage><Content>${[
    fdxParagraph('Action', document.title),
    fdxParagraph('Action', page.creditLine),
    fdxParagraph('Action', page.authorDisplayName),
    ...(page.contactText ? [fdxParagraph('Action', page.contactText)] : []),
    ...(page.copyrightNotice ? [fdxParagraph('Action', page.copyrightNotice)] : []),
    ...(page.draftLabel ? [fdxParagraph('Action', page.draftLabel)] : []),
  ].join('')}</Content></TitlePage></FinalDraft>\n`
}

export function renderScreenplayPrintHtmlV1(document: ScreenplayRenderDocumentV1): string {
  const body = orderedScenes(document).map(scene => `<section class="scene"><h2>${xml(heading(scene))}</h2>${scene.blocks.flatMap(block => {
    if (block.type === 'note' && !document.includeNotes) return []
    const value = block.type === 'character' ? cue(block) : block.text
    return [`<p class="${block.type}">${xml(block.type === 'parenthetical' ? `(${value.replace(/^\(|\)$/g, '')})` : value).replace(/\n/g, '<br>')}</p>`]
  }).join('')}</section>`).join('')
  return `<!doctype html><html lang="${xml(document.targetSpec.language)}"><head><meta charset="utf-8"><title>${xml(document.title)}</title><style>@page{size:A4;margin:22mm 20mm 20mm}body{font-family:"Noto Sans CJK SC","Source Han Sans SC","PingFang SC",sans-serif;color:#111;font-size:12pt;line-height:1.45}.title{height:230mm;display:grid;place-content:center;text-align:center;break-after:page}.title h1{font-size:24pt}.scene{break-inside:auto}.scene h2{font-size:12pt;margin:18pt 0 10pt}.scene p{white-space:pre-wrap;margin:7pt 0}.character{width:52%;margin:12pt auto 0!important;text-align:center;font-weight:700}.parenthetical{width:38%;margin:0 auto!important}.dialogue{width:52%;margin:0 auto 10pt!important}.transition{text-align:right;font-weight:700}.shot{font-weight:700;text-transform:uppercase}.note{color:#666;border-left:2px solid #aaa;padding-left:8pt}</style></head><body><section class="title"><h1>${xml(document.title)}</h1><p>${xml(document.targetSpec.titlePage.creditLine)}</p><p>${xml(document.targetSpec.titlePage.authorDisplayName)}</p><p>${xml(document.targetSpec.titlePage.draftLabel)}</p></section>${body}</body></html>`
}

export function screenplayRenderDocumentFromReleaseV1(manifest: ScreenplayReleaseManifestV1): ScreenplayRenderDocumentV1 {
  return { title: manifest.work.title, targetSpec: manifest.adaptation.targetSpec, scenes: structuredClone(manifest.scenes) }
}

export interface ScreenplayRoundTripOutlineV1 {
  headings: string[]
  orderedParagraphs: Array<{ type: string; text: string }>
}

/** Outline inspection only: this deliberately discards blank lines and cannot verify Fountain dialogue structure or interoperability. */
export function parseStoryForgeFountainV1(source: string): ScreenplayRoundTripOutlineV1 {
  if (typeof source !== 'string' || !source.trim()) throw new ScreenplayMessageErrorV1('msg_97213108e3')
  const lines = source.replace(/\r\n?/g, '\n').split('\n').map(line => line.trim()).filter(Boolean)
  const firstScene = lines.findIndex(line => line.startsWith('.INT.') || line.startsWith('.EXT.') || line.startsWith('.INT./EXT.'))
  if (firstScene < 0) throw new ScreenplayMessageErrorV1('msg_9cbe8a82e4')
  const body = lines.slice(firstScene)
  const headings = body.filter(line => line.startsWith('.')).map(line => line.slice(1))
  return {
    headings,
    orderedParagraphs: body.map(line => ({
      type: line.startsWith('.') ? 'Scene Heading' : line.startsWith('> ') ? 'Transition' : line.startsWith('!! ') ? 'Shot' : line.startsWith('[[') ? 'General' : 'Content',
      text: line.replace(/^\.|^>\s+|^!!\s+|^\[\[|\]\]$/g, ''),
    })),
  }
}

function unxml(value: string): string {
  return value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
}

/** Parses the closed paragraph subset emitted by renderScreenplayFdxV1. */
export function parseStoryForgeFdxV1(source: string): ScreenplayRoundTripOutlineV1 {
  if (!/^<\?xml[^>]*>\s*<FinalDraft\b/.test(source) || !source.trimEnd().endsWith('</FinalDraft>')) throw new ScreenplayMessageErrorV1('msg_363d434ec3')
  const paragraphs: Array<{ type: string; text: string }> = []
  const pattern = /<Paragraph Type="([^"]+)"(?: Number="\d+")?><Text>([\s\S]*?)<\/Text><\/Paragraph>/g
  for (const match of source.matchAll(pattern)) paragraphs.push({ type: unxml(match[1]), text: unxml(match[2]) })
  if (!paragraphs.length) throw new ScreenplayMessageErrorV1('msg_fd29b1e61b')
  return { headings: paragraphs.filter(item => item.type === 'Scene Heading').map(item => item.text), orderedParagraphs: paragraphs }
}
