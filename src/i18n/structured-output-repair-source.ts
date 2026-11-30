import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import zh from './domains/structured-output-repair/zh-CN.json'
import en from './domains/structured-output-repair/en.json'
import fr from './domains/structured-output-repair/fr.json'
import de from './domains/structured-output-repair/de.json'
import it from './domains/structured-output-repair/it.json'
import es from './domains/structured-output-repair/es.json'

export const STRUCTURED_OUTPUT_REPAIR_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export interface StructuredOutputRepairSnapshotV1 { readonly locale: LangCode; readonly messages: Readonly<typeof zh> }
export function captureStructuredOutputRepairV1(locale: LangCode): StructuredOutputRepairSnapshotV1 {
  return Object.freeze({ locale, messages: Object.freeze({ ...STRUCTURED_OUTPUT_REPAIR_CATALOGS[locale] }) })
}
export function structuredOutputRepairTextV1(snapshot: StructuredOutputRepairSnapshotV1, key: keyof typeof zh, params?: MessageParams): string {
  return formatMessage(snapshot.locale, key, snapshot.messages[key], params)
}
export interface StructuredRepairIssueV1 { code: string; message: string; path?: string }
/** The original issue stays in evidence. Unknown messages are not translated
 * by guessing their wording; the wire carries the stable code and path. */
export function structuredOutputRepairIssueTextV1(snapshot: StructuredOutputRepairSnapshotV1, issue: StructuredRepairIssueV1, root: 'object' | 'array' = 'object'): string {
  if (snapshot.locale === 'zh-CN') return issue.message
  const keys = {
    'structured-output-empty': 'empty', 'structured-output-ambiguous-root': 'ambiguous',
    'structured-output-invalid-json': 'invalidJson', 'structured-output-root-mismatch': 'rootMismatch',
    'structured-output-unknown-field': 'unknownField', 'structured-output-missing-field': 'missingField',
    'structured-output-invalid-enum': 'invalidEnum', 'structured-output-invalid-type': 'invalidType',
    'structured-output-schema-invalid': 'invalidSchema',
  } as const
  const key = Object.prototype.hasOwnProperty.call(keys, issue.code) ? keys[issue.code as keyof typeof keys] : 'constraint'
  const params: MessageParams | undefined = key === 'rootMismatch' ? { root }
    : key === 'constraint' ? { path: issue.path ?? '$', code: issue.code }
      : ['empty', 'ambiguous', 'invalidJson'].includes(key) ? undefined : { path: issue.path ?? '$' }
  return structuredOutputRepairTextV1(snapshot, key, params)
}
