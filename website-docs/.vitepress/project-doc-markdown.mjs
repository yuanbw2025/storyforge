import { projectDocLocale } from './project-doc-copy.mjs'

/** @typedef {ReturnType<typeof documentPathLocale>} DocumentLocale */
/** @typedef {{sources: {source: string; headings: {anchor: string; aliases: string[]}[]}[]}} AnchorCompatibility */

export function documentPathLocale(relativePath = '') {
  const first = relativePath.replaceAll('\\', '/').replace(/^\//, '').split('/')[0]
  return ['en', 'fr', 'de', 'it', 'es'].includes(first) ? projectDocLocale(first) : 'zh-CN'
}

/** Localize generated Markdown controls, without changing escaped code,
 * section identities, source content or clipboard behavior.
 * @param {import('markdown-it').default} md
 * @param {(locale: DocumentLocale, key: 'copy') => string} text
 * @param {AnchorCompatibility} compatibility */
export function installProjectDocMarkdown(md, text, compatibility = { sources: [] }) {
  const fence = md.renderer.rules.fence
  if (!fence) throw Error('DOC_FENCE_RENDERER_MISSING')
  md.renderer.rules.fence = (tokens, index, options, env, self) => {
    const html = fence(tokens, index, options, env, self)
    const label = md.utils.escapeHtml(text(documentPathLocale(env.relativePath), 'copy'))
    return html.replace(/<button\b(?=[^>]*\bclass="[^"\n]*\bcopy\b[^"\n]*")([^>]*)>/g, (_button, attrs) => {
      const attributes = /\btitle="[^"]*"/.test(attrs) ? attrs.replace(/\btitle="[^"]*"/, 'title="' + label + '"') : ' title="' + label + '"' + attrs
      return '<button' + attributes + '>'
    })
  }
  md.core.ruler.push('project-doc-native-anchors', state => {
    const locale = documentPathLocale(state.env.relativePath)
    for (const token of state.tokens) for (const child of token.children ?? []) {
      if (child.type !== 'link_open') continue
      const href = child.attrGet('href')
      if (href && /^\/downloads\/workshop\/(?:storyforge-plugin-author\.zip|developer-prompt\.txt|developer-kit\.json)$/.test(href)) {
        child.attrSet('href', '/downloads/workshop/' + locale + '/' + href.slice(href.lastIndexOf('/') + 1))
      }
    }
    const source = 'website-docs/' + (state.env.relativePath ?? '').replace(/^(?:en|fr|de|it|es)\//, '')
    const headings = compatibility.sources.find(entry => entry.source === source)?.headings ?? []
    const ids = new Set(state.tokens.filter(t => t.type === 'heading_open').map(t => t.attrGet('id')))
    for (const token of state.tokens) for (const child of token.children ?? []) {
      for (const match of child.type === 'html_inline' ? child.content.matchAll(/\bid="([^"]+)"/g) : []) ids.add(match[1])
    }
    for (let i = 0; i < state.tokens.length; i++) {
      if (state.tokens[i].type !== 'heading_open' || state.tokens[i + 1]?.type !== 'inline') continue
      const children = state.tokens[i + 1].children ?? []
      const aliases = headings.filter(entry => entry.anchor === state.tokens[i].attrGet('id')).flatMap(entry => entry.aliases)
      for (const alias of aliases) if (!ids.has(alias)) {
        const open = new state.Token('span_open', 'span', 1), close = new state.Token('span_close', 'span', -1)
        open.attrs = [['id', alias], ['class', 'project-doc-anchor'], ['aria-hidden', 'true']]
        children.unshift(open, close); ids.add(alias)
      }
      let skip = false, title = ''
      for (const child of children) {
        if (child.type === 'link_open' && child.attrGet('class')?.split(' ').includes('header-anchor')) { skip = true; continue }
        if (skip) { if (child.type === 'link_close') skip = false; continue }
        if (['text', 'code_inline', 'image'].includes(child.type)) title += child.content
      }
      for (const child of children) if (child.type === 'link_open' && child.attrGet('class')?.split(' ').includes('header-anchor')) {
        if (title.trim()) child.attrSet('aria-label', title.trim())
        else {
          // Historical originals include empty headings. Keep the original
          // section identity, without inventing an English accessible label.
          child.attrs = (child.attrs ?? []).filter(([name]) => name !== 'aria-label')
          child.attrSet('aria-hidden', 'true'); child.attrSet('tabindex', '-1')
        }
      }
    }
  })
}
