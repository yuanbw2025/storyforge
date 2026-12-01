import type { LangCode } from '../../i18n/catalog'
const editions = import.meta.glob<string>('../../../showcase/screenplay/*/locales/*/*', { query: '?raw', import: 'default' })
export function loadScreenplayEditionV1(slug: string, locale: Exclude<LangCode, 'zh-CN'>, filename: 'screenplay.fountain' | 'source-novel.md'): Promise<string> {
  const read = editions[`../../../showcase/screenplay/${slug}/locales/${locale}/${filename}`]
  if (!read) return Promise.reject(new Error('MISSING_BUILTIN_SCREENPLAY_EDITION'))
  return read()
}
