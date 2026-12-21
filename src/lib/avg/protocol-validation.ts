import { projectCopyPath, captureProjectCopyParameter as sfAvgParameter, type ProjectCopyFragment as SfAvgFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2, isSha256Hash } from '../product-production/hash'

/** AVG codecs are strict and inert. They do not infer capability or authorization. */
export function avgRecord(value: unknown, keys: readonly string[], label: string | SfAvgFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw ((sfErrorP011) => new SfProjectCopyError("/source_6af6b9f6ed766963bae04afd", `[avg] ${sfErrorP011} 必须是普通对象`, {p0: sfErrorP011}))(sfAvgParameter(label))
  const row = value as Record<string, unknown>
  if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key))) {
    throw ((sfErrorP010) => new SfProjectCopyError("/source_4588d24289185ac15b230702", `[avg] ${sfErrorP010} 字段不完整或含未知字段`, {p0: sfErrorP010}))(sfAvgParameter(label))
  }
  return row
}
export function avgText(value: unknown, label: string | SfAvgFragment, max = 5000, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) {
    throw ((sfErrorP09) => new SfProjectCopyError("/source_fb0f1f602ba95e5e5b60f5a7", `[avg] ${sfErrorP09} 文本无效`, {p0: sfErrorP09}))(sfAvgParameter(label))
  }
  return value
}
export function avgKey(value: unknown, label: string | SfAvgFragment): string {
  const key = avgText(value, label, 200)
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(key)) throw ((sfErrorP08) => new SfProjectCopyError("/source_0948ddc19846dfd1cfd11739", `[avg] ${sfErrorP08} key 无效`, {p0: sfErrorP08}))(sfAvgParameter(label))
  return key
}
export function avgHash(value: unknown, label: string | SfAvgFragment): string {
  if (!isSha256Hash(value)) throw ((sfErrorP07) => new SfProjectCopyError("/source_d6fb7e84b4a952c9640e27be", `[avg] ${sfErrorP07} hash 无效`, {p0: sfErrorP07}))(sfAvgParameter(label))
  return value
}
export function avgEnum<T extends string>(value: unknown, values: readonly T[], label: string | SfAvgFragment): T {
  if (typeof value !== 'string' || !values.includes(value as T)) throw ((sfErrorP06) => new SfProjectCopyError("/source_aff25907476db9cea960c80f", `[avg] ${sfErrorP06} 无效`, {p0: sfErrorP06}))(sfAvgParameter(label))
  return value as T
}
export function avgNumber(value: unknown, label: string | SfAvgFragment, min: number, max: number, integer = true): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max
    || (integer && !Number.isSafeInteger(value))) throw ((sfErrorP05) => new SfProjectCopyError("/source_3d053df6fbcf6d2b6dcba9b3", `[avg] ${sfErrorP05} 数值无效`, {p0: sfErrorP05}))(sfAvgParameter(label))
  return value
}
export function avgBoolean(value: unknown, label: string | SfAvgFragment): boolean {
  if (typeof value !== 'boolean') throw ((sfErrorP04) => new SfProjectCopyError("/source_ceacece75dd55d9cdfe35fa6", `[avg] ${sfErrorP04} 必须为 boolean`, {p0: sfErrorP04}))(sfAvgParameter(label))
  return value
}
export function avgList<T>(value: unknown, label: string | SfAvgFragment, parse: (value: unknown, label: string | SfAvgFragment) => T, max = 1000): T[] {
  if (!Array.isArray(value) || value.length > max) throw ((sfErrorP03) => new SfProjectCopyError("/source_b06eb8e2f5b5f0aca7b3c69c", `[avg] ${sfErrorP03} 必须为有界数组`, {p0: sfErrorP03}))(sfAvgParameter(label))
  for (let index = 0; index < value.length; index++) {
    if (!Object.prototype.hasOwnProperty.call(value, index)) throw ((sfErrorP02) => new SfProjectCopyError("/source_34776e1e4eab3733eb504a07", `[avg] ${sfErrorP02} 不接受稀疏数组`, {p0: sfErrorP02}))(sfAvgParameter(label))
  }
  return value.map((entry, index) => parse(entry, typeof label === 'string'
    ? `${label}[${index}]`
    : projectCopyPath(['', '[', ']'], [label, String(index)])))
}
export function avgUnique<T>(rows: T[], key: (row: T) => string, label: string | SfAvgFragment): T[] {
  if (new Set(rows.map(key)).size !== rows.length) throw ((sfErrorP0) => new SfProjectCopyError("/source_22d09d3e9caf3c7d3ee3f72d", `[avg] ${sfErrorP0} key 重复`, {p0: sfErrorP0}))(sfAvgParameter(label))
  return rows
}
export function avgKeys(value: unknown, label: string | SfAvgFragment): string[] {
  return avgUnique(avgList(value, label, avgKey), row => row, label)
}
export function avgProtocolBody(value: unknown): unknown {
  const raw = typeof value === 'string' ? JSON.parse(value) : value
  if (canonicalProductProductionJsonV2(raw).length > 2_000_000) throw new SfProjectCopyError("/source_7e6e7641a0e0d41256394d80", '[avg] 协议超过 2MB')
  return raw
}
