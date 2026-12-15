import source from '../../i18n/domains/outline-rules-errors/zh-CN.json'
import { formatMessage } from '../../i18n/message-contract.mjs'

export type OutlineRulesGuardLabelKeyV1 = {
  [Key in keyof typeof source]: Key extends `label_${infer Label}` ? Label : never
}[keyof typeof source]
export interface OutlineRulesGuardLabelV1 { key: OutlineRulesGuardLabelKeyV1; path: string }
export type OutlineRulesGuardKindV1 = Exclude<keyof typeof source, `label_${string}` | 'fieldSeparator'>
export interface OutlineRulesGuardParamsV1 { label?: OutlineRulesGuardLabelV1; fields?: readonly string[] }

/** The path is a protocol field/index suffix supplied by the owned parser,
 * never an inferred translation of an arbitrary error or author text. */
export function outlineRulesGuardLabelV1(key: OutlineRulesGuardLabelKeyV1, path = ''): OutlineRulesGuardLabelV1 {
  return { key, path }
}
export function outlineRulesGuardPathV1(label: OutlineRulesGuardLabelV1, path: string): OutlineRulesGuardLabelV1 {
  return { key: label.key, path: label.path + path }
}
export function outlineRulesGuardMessageParamsV1(params: OutlineRulesGuardParamsV1, text: (key: keyof typeof source) => string) {
  return {
    ...(params.label ? { label: text(`label_${params.label.key}`) + params.label.path } : {}),
    ...(params.fields ? { fields: params.fields.join(text('fieldSeparator')) } : {}),
  }
}

/** Only source diagnostics enter low-level data code and the narrative worker.
 * Native catalogs are loaded by presentation consumers. Keep Error.message,
 * name and enumerable/JSON shape compatible with the original guards. */
export class OutlineRulesGuardErrorV1 extends Error {
  declare readonly kind: OutlineRulesGuardKindV1
  declare readonly params: OutlineRulesGuardParamsV1
  constructor(kind: OutlineRulesGuardKindV1, params: OutlineRulesGuardParamsV1 = {}) {
    const snapshot: OutlineRulesGuardParamsV1 = Object.freeze({
      ...(params.label ? { label: Object.freeze({ ...params.label }) } : {}),
      ...(params.fields ? { fields: Object.freeze([...params.fields]) } : {}),
    })
    super(formatMessage('zh-CN', kind, source[kind], outlineRulesGuardMessageParamsV1(snapshot, key => source[key])))
    Object.defineProperties(this, { kind: { value: kind }, params: { value: snapshot } })
  }
}
