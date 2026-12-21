import { ProjectCopyText, ProjectCopyFragment, readPreparedProjectCopy } from './project-copy-value'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { LocalizedDomainError } from './domain-error'
import { resolveCatalogMessage } from './core'
import zh from './domains/screenplay-diagnostics/zh-CN.json'
import en from './domains/screenplay-diagnostics/en.json'
import fr from './domains/screenplay-diagnostics/fr.json'
import de from './domains/screenplay-diagnostics/de.json'
import it from './domains/screenplay-diagnostics/it.json'
import es from './domains/screenplay-diagnostics/es.json'

export const SCREENPLAY_DIAGNOSTICS = { 'zh-CN': zh, en, fr, de, it, es }
export type ScreenplayDiagnosticKeyV1 = keyof typeof zh
export type ScreenplayDiagnosticParamV1 = string | number | ProjectCopyText | ((locale: LangCode) => string)
export type ScreenplayDiagnosticParamsV1 = Readonly<Record<string, ScreenplayDiagnosticParamV1>>
const diagnosticSources = Object.entries(zh).map(([key, text]) => [key as ScreenplayDiagnosticKeyV1, text.replace(/\{\{/g, '{').replace(/\}\}/g, '}')] as const)
const sourceKeys = new Map(diagnosticSources.map(([key, text]) => [text, key]))
export const screenplayDiagnosticTextV1 = (locale: LangCode, key: ScreenplayDiagnosticKeyV1, params?: MessageParams) =>
  resolveCatalogMessage(SCREENPLAY_DIAGNOSTICS, locale, key, params)
/** This channel accepts compiled validator labels, never manuscript fields. */
export const screenplayDiagnosticLabelV1 = (source: string) => (locale: LangCode): string => {
  const key = sourceKeys.get(source)
  if (key) return screenplayDiagnosticTextV1(locale, key)
  for (const row of fieldLabels) {
    const parts = source.match(row.match)
    if (parts) return screenplayDiagnosticTextV1(locale, row.key,
      Object.fromEntries(row.params.map((param, index) => [param, parts[index + 1]])))
  }
  return source
}
// Keep original field identities in persisted errors. Only the display path
// needs a prepared catalog, including for a Chinese UI and an English field.
export function screenplayValidatorLabelV1(source: string | ProjectCopyText) {
  return source instanceof ProjectCopyText ? source : screenplayDiagnosticLabelV1(source)
}
export class ScreenplayMessageErrorV1 extends LocalizedDomainError {
  declare readonly key: ScreenplayDiagnosticKeyV1
  declare readonly params: ScreenplayDiagnosticParamsV1 | undefined
  constructor(key: ScreenplayDiagnosticKeyV1, params?: ScreenplayDiagnosticParamsV1) {
    const resolve = (locale: LangCode) => Object.fromEntries(Object.entries(params ?? {}).map(([key, value]) => [key, value instanceof ProjectCopyText ? value.original : typeof value === 'function' ? value(locale) : value]))
    super(screenplayDiagnosticTextV1('zh-CN', key, resolve('zh-CN')))
    Object.defineProperties(this, { key: { value: key }, params: { value: params } })
  }
  formatNative(locale: LangCode): string {
    return screenplayDiagnosticTextV1(locale, this.key, Object.fromEntries(Object.entries(this.params ?? {}).map(([key, value]) => [key, value instanceof ProjectCopyText ? value.formatNative(locale) : typeof value === 'function' ? value(locale) : value])))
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
  return { key: key as ScreenplayDiagnosticKeyV1, params, match: new RegExp('^' + escaped + '$') }
})
// Only known validator fields may contain a second software label. Other parameters are verbatim.
const fieldKeys = new Set<ScreenplayDiagnosticKeyV1>(['msg_6bda5c106b', 'msg_447b85fbda'])
const fieldLabels = patterns.filter(row => fieldKeys.has(row.key))
const labeledErrors = new Set<ScreenplayDiagnosticKeyV1>(['msg_c57af41d6c'])

export function screenplayOwnedDiagnosticTextV1(locale: LangCode, source: string): string {
  if (locale === 'zh-CN') return source
  const block = source.match(/^(\[[A-Za-z0-9._-]+\] )(.*)$/s)
  const exact = sourceKeys.get(source)
  if (exact) return screenplayDiagnosticTextV1(locale, exact)
  for (const row of patterns) {
    if (block && !zh[row.key].startsWith(block[1])) continue
    const match = source.match(row.match)
    if (!match) continue
    const params = Object.fromEntries(row.params.map((key, index) => [key, match[index + 1]]))
    if (labeledErrors.has(row.key)) params.p0 = screenplayDiagnosticLabelV1(params.p0)(locale)
    if (row.key === 'msg_0f1b199ad6') params.p1 = screenplayDiagnosticLabelV1(params.p1)(locale)
    return screenplayDiagnosticTextV1(locale, row.key, params)
  }
  if (block) return block[1] + screenplayOwnedDiagnosticTextV1(locale, block[2])
  // Unknown original diagnostics stay in the task evidence, not in system UI.
  return screenplayDiagnosticTextV1(locale,'validationFailure')
}
type ScreenplayIssue = { code?: string; message: string; blockId?: string }

// Format each validator result separately. A quoted character name can contain the join separator.
export class ScreenplayIssueListV1 extends ProjectCopyFragment {
  private readonly rows: readonly ScreenplayIssue[]
  constructor(issues: readonly ScreenplayIssue[], private readonly showBlock = false) {
    const rows = issues.map(({ code, message, blockId }) => ({ code, message, blockId }))
    super(rows.map(row => (showBlock && row.blockId ? `[${row.blockId}] ` : '') + row.message).join('；'))
    this.rows = rows
  }
  formatNative(locale: LangCode): string {
    if (locale === 'zh-CN') return this.original
    return this.rows.map(row => {
      const prefix = this.showBlock && row.blockId ? `[${row.blockId}] ` : ''
      const text = row.code === 'block-text'
        ? readPreparedProjectCopy(locale).text('/source_dba385cb6a4ee013725bf159')
        : screenplayOwnedDiagnosticTextV1(locale, row.message)
      return prefix + text
    }).join('; ')
  }
}

export function screenplayOwnedDiagnosticParamV1(issues: readonly ScreenplayIssue[], showBlock = false): (locale: LangCode) => string {
  const details = new ScreenplayIssueListV1(issues, showBlock)
  return locale => details.formatNative(locale)
}

export class ScreenplayValidationErrorV1 extends LocalizedDomainError {
  declare readonly issues: readonly { message: string }[]
  declare readonly diagnostic: ScreenplayIssueListV1
  constructor(issues: readonly ScreenplayIssue[]) {
    const details = new ScreenplayIssueListV1(issues)
    super(details.original, details)
    Object.defineProperty(this, 'issues', { value: issues.map(({ message }) => ({ message })) })
  }
  formatNative(locale: LangCode): string {
    return this.diagnostic.formatNative(locale)
  }
}
