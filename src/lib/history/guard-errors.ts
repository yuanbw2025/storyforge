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

/** External free-form labels remain literal diagnostics. Owned callers pass a
 * finite label identity explicitly; arbitrary text is never classified by value. */
export function historyRecordGuardErrorV1(label: string | HistoryRecordLabelV1): Error {
  return typeof label === 'string'
    ? new Error(formatMessage('zh-CN', 'recordInvalid', source.recordInvalid, { label }))
    : new HistoryGuardErrorV1('recordInvalid', label.key)
}
