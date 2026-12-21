// Shared implementation copied verbatim by the checked standalone host projection.
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { URL } from 'node:url'

/** @type {Record<string, Record<string, string>>} */
const catalog = JSON.parse(readFileSync(new URL('./project-copy.json', import.meta.url), 'utf8'))

/** @param {string | undefined} preferred @param {string} fallback */
function language(preferred, fallback) {
  // Only negotiated language tags select from the packaged table. Never use
  // a header or environment string as a resource name.
  const offered = (preferred ?? '').slice(0, 1024).split(',').map(item => {
    const [tag, ...args] = item.trim().split(';')
    const weight = args.find(arg => /^\s*q=/i.test(arg))
    const q = weight ? Number(weight.split('=')[1]) : 1
    const base = tag.trim().split(/[-_.]/)[0].toLowerCase()
    return { locale: base === 'zh' ? 'zh-CN' : base, q }
  })
  return offered.filter(({ locale, q }) => q > 0 && q <= 1 && Object.hasOwn(catalog, locale))
    .sort((a, b) => b.q - a.q)[0]?.locale ?? fallback
}

export function commandLanguage() {
  return process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale
}

/** Standalone hosts use only checked scalar positional messages.
 * @param {string | undefined} preferred
 * @param {'zh-CN' | 'en'} fallback */
export function hostCopy(preferred, fallback) {
  const locale = language(preferred, fallback)
  return {
    /** @param {string} key @param {Record<string, string | number>} [params] */
    text(key, params = {}) {
      const template = catalog[locale]?.[key]
      if (typeof template !== 'string') throw new Error('I18N_HOST_MESSAGE_MISSING')
      const expected = new Set([...template.matchAll(/\{(p\d+)\}/g)].map(match => match[1]))
      if (Object.keys(params).length !== expected.size || [...expected].some(name => !Object.hasOwn(params, name))) {
        throw new Error('I18N_HOST_PARAMETERS_INVALID')
      }
      return template.replace(/\{(p\d+)\}/g, (_, name) => String(params[name]))
    },
  }
}
