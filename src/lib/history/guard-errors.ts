import source from '../../i18n/domains/history-errors/zh-CN.json'
import { formatMessage } from '../../i18n/message-contract.mjs'

export type HistoryRecordLabelKeyV1 = {
  [Key in keyof typeof source]: Key extends `label_${infer Label}` ? Label : never
}[keyof typeof source]
export interface HistoryRecordLabelV1 { key: HistoryRecordLabelKeyV1 }
export type HistoryGuardKindV1 = Exclude<keyof typeof source, `label_${string}`>

/** Source diagnostics remain compatible with old callers and receipts. Only
 * non-enumerable identity is added; UI language is resolved at presentation. */
export class HistoryGuardErrorV1 extends Error {
  declare readonly kind: HistoryGuardKindV1
  declare readonly label: HistoryRecordLabelKeyV1 | undefined
  constructor(...args: [kind: Exclude<HistoryGuardKindV1, 'recordInvalid'>] | [kind: 'recordInvalid', label: HistoryRecordLabelKeyV1]) {
    const [kind, label] = args
    super(formatMessage('zh-CN', kind, source[kind], label === undefined ? undefined : { label: source[`label_${label}`] }))
    Object.defineProperties(this, { kind: { value: kind }, label: { value: label } })
  }
}

export type HistoryGuardDiagnosticTagV1 = 'HistoryEvents' | 'HistoryKeywordSuggestions' | 'HistoryKeywordContent' | 'HistoryKeywordRefine' | 'HistoryText' | 'adopt'
/** Stable diagnostic tags belong to legacy Error.message, while the finite
 * message identity renders native author-facing text without implementation tags. */
export function historyTaggedGuardErrorV1(kind: Exclude<HistoryGuardKindV1, 'recordInvalid'>, tag: HistoryGuardDiagnosticTagV1): HistoryGuardErrorV1 {
  const error = new HistoryGuardErrorV1(kind)
  error.message = `[${tag}] ${error.message}`
  return error
}

/** Explicit owned failures can retain the exact original diagnostic when it
 * contains a source label or a nested validation reason. Native presentation
 * uses the finite identity; arbitrary messages are never classified by text. */
export function historyGuardWithLegacyMessageV1(kind: Exclude<HistoryGuardKindV1, 'recordInvalid'>, legacyMessage: string): HistoryGuardErrorV1 {
  const error = new HistoryGuardErrorV1(kind)
  error.message = legacyMessage
  return error
}

/** External free-form labels remain literal diagnostics. Owned callers pass a
 * finite label identity explicitly; arbitrary text is never classified by value. */
export function historyRecordGuardErrorV1(label: string | HistoryRecordLabelV1): Error {
  return typeof label === 'string'
    ? new Error(formatMessage('zh-CN', 'recordInvalid', source.recordInvalid, { label }))
    : new HistoryGuardErrorV1('recordInvalid', label.key)
}
