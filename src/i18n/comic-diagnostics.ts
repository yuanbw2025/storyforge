import { ProjectCopyText } from './project-copy-value'
import { comicUiTextV1, type ComicUiKeyV1 } from './comic-ui-text'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { LocalizedDomainError } from './domain-error'
import { resolveCatalogMessage } from './core'
import zh from './domains/comic-diagnostics/zh-CN.json'
import en from './domains/comic-diagnostics/en.json'
import fr from './domains/comic-diagnostics/fr.json'
import de from './domains/comic-diagnostics/de.json'
import it from './domains/comic-diagnostics/it.json'
import es from './domains/comic-diagnostics/es.json'

export const COMIC_DIAGNOSTICS = { 'zh-CN': zh, en, fr, de, it, es }
export type ComicDiagnosticKeyV1 = keyof typeof zh
export type ComicDiagnosticParamV1 = string | number | ProjectCopyText | ((locale: LangCode) => string)
export type ComicDiagnosticParamsV1 = Readonly<Record<string, ComicDiagnosticParamV1>>
const diagnosticSources = Object.entries(zh).map(([key, text]) => [key as ComicDiagnosticKeyV1, text.replace(/\{\{/g, '{').replace(/\}\}/g, '}')] as const)
const sourceKeys = new Map(diagnosticSources.map(([key, text]) => [text, key]))
export const comicDiagnosticTextV1 = (locale: LangCode, key: ComicDiagnosticKeyV1, params?: MessageParams) =>
  resolveCatalogMessage(COMIC_DIAGNOSTICS, locale, key, params)
// The panel validator uses stable field identifiers. Reuse the corresponding form captions.
const subjectFields = new Map<string, ComicUiKeyV1>()
for (const [field, key] of [
  ['costume', 'msg_be24524d45'], ['condition', 'msg_82b7cf40b5'], ['position', 'msg_1fb4d574da'],
] as const) {
  subjectFields.set(`subject ${field}`, key)
  subjectFields.set(comicUiTextV1('zh-CN', key), key)
}

/** This channel accepts compiled validator labels, never manuscript fields. */
export const comicDiagnosticLabelV1 = (source: string) => (locale: LangCode): string => {
  const field = subjectFields.get(source)
  if (field) return comicUiTextV1(locale, field)
  const key = sourceKeys.get(source)
  if (key) return comicDiagnosticTextV1(locale, key)
  for (const row of fieldLabels) {
    const parts = source.match(row.match)
    if (parts) return comicDiagnosticTextV1(locale, row.key,
      Object.fromEntries(row.params.map((param, index) => [param, parts[index + 1]])))
  }
  return source
}
// Keep original field identities in persisted errors. Only the display path
// needs a prepared catalog, including for a Chinese UI and an English field.
export function comicValidatorLabelV1(source: string | ProjectCopyText) {
  return source instanceof ProjectCopyText ? source : comicDiagnosticLabelV1(source)
}
export class ComicMessageErrorV1 extends LocalizedDomainError {
  declare readonly key: ComicDiagnosticKeyV1
  declare readonly params: ComicDiagnosticParamsV1 | undefined
  constructor(key: ComicDiagnosticKeyV1, params?: ComicDiagnosticParamsV1) {
    const resolve = (locale: LangCode) => Object.fromEntries(Object.entries(params ?? {}).map(([key, value]) => [key, value instanceof ProjectCopyText ? value.original : typeof value === 'function' ? value(locale) : value]))
    super(comicDiagnosticTextV1('zh-CN', key, resolve('zh-CN')))
    Object.defineProperties(this, { key: { value: key }, params: { value: params } })
  }
  formatNative(locale: LangCode): string {
    return comicDiagnosticTextV1(locale, this.key, Object.fromEntries(Object.entries(this.params ?? {}).map(([key, value]) => [key, value instanceof ProjectCopyText ? value.formatNative(locale) : typeof value === 'function' ? value(locale) : value])))
  }
}
/** A deterministic validation report owns these messages. Captured values are
 * preserved; only the exact registered wrapper and declared field labels change. */
const patterns = diagnosticSources.map(([key, source]) => {
  const params: string[] = []
  const escaped = source.split(/(\{p\d+\})/g).map(part => {
    const match = part.match(/^\{(p\d+)\}$/)
    if (match) { params.push(match[1]); return '([\\s\\S]*?)' }
    return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }).join('')
  return { key: key as ComicDiagnosticKeyV1, params, match: new RegExp('^' + escaped + '$') }
})
// Only known validator fields may contain a second software label. Other parameters are verbatim.
const fieldKeys = new Set<ComicDiagnosticKeyV1>(['msg_cde4fc19a9', 'msg_0f35c5592c', 'msg_3300a0acf9', 'msg_df288c4bbd', 'msg_f39a4df609', 'msg_f7af05c755', 'importedPanel'])
const fieldLabels = patterns.filter(row => fieldKeys.has(row.key))
const labeledErrors = new Set<ComicDiagnosticKeyV1>(['msg_3a33cf7fa1', 'msg_2ebcb5c710', 'msg_b9828e2993'])

export function comicOwnedDiagnosticTextV1(locale: LangCode, source: string): string {
  if (locale === 'zh-CN') return source
  const block = source.match(/^(\[[A-Za-z0-9._-]+\] )(.*)$/s)
  const exact = sourceKeys.get(source)
  if (exact) return comicDiagnosticTextV1(locale, exact)
  for (const row of patterns) {
    if (block && !zh[row.key].startsWith(block[1])) continue
    const match = source.match(row.match)
    if (!match) continue
    const params = Object.fromEntries(row.params.map((key, index) => [key, match[index + 1]]))
    if (labeledErrors.has(row.key)) params.p0 = comicDiagnosticLabelV1(params.p0)(locale)
    return comicDiagnosticTextV1(locale, row.key, params)
  }
  if (block) return block[1] + comicOwnedDiagnosticTextV1(locale, block[2])
  // Unknown original diagnostics stay in the task evidence, not in system UI.
  return comicDiagnosticTextV1(locale,'validationFailure')
}
export function comicOwnedDiagnosticParamV1(source: string): (locale: LangCode) => string {
  return locale => locale === 'zh-CN' ? source : source.split('；').map(part => comicOwnedDiagnosticTextV1(locale, part)).join('; ')
}

export class ComicValidationErrorV1 extends LocalizedDomainError {
  declare readonly issues: readonly { message: string }[]
  constructor(issues: readonly { message: string }[]) {
    super(issues.map(issue => issue.message).join('；'))
    Object.defineProperty(this, 'issues', { value: issues.map(issue => ({ message: issue.message })) })
  }
  formatNative(locale: LangCode): string {
    return this.issues.map(issue => comicOwnedDiagnosticTextV1(locale, issue.message)).join(locale === 'zh-CN' ? '；' : '; ')
  }
}
