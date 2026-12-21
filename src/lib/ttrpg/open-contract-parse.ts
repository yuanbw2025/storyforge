import { projectCopyPath, ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyParts as sfCopyParts, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** Pure, closed JSON readers. No parser returns an unchecked domain cast. */
export { parseTtrpgOpenAuthoringV1 } from './open-content-authoring'
export function fail(label: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f26504fcf30e078cf8a8e21e", `[ttrpg-open] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(label)) }
export function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(((sfDetailP0)=>new SfProjectCopyText("/source_9ea33116a06bedd0fcf2b950",`${sfDetailP0}: 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return fail(((sfDetailP02)=>new SfProjectCopyText("/source_536be6c88bee0fd986d92e08",`${sfDetailP02}: 必须是 JSON 对象`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  const result: Record<string, unknown> = {}
  for (const name of Reflect.ownKeys(value)) {
    if (typeof name !== 'string') return fail(((sfDetailP03)=>new SfProjectCopyText("/source_7fb34280c3524da28af7e937",`${sfDetailP03}: 非 JSON 字段`,{p0:sfDetailP03}))(sfCopyParameter(label)))
    const descriptor = Object.getOwnPropertyDescriptor(value, name)
    if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) return fail(((sfDetailP04)=>new SfProjectCopyText("/source_7fb34280c3524da28af7e937",`${sfDetailP04}: 非 JSON 字段`,{p0:sfDetailP04}))(sfCopyParameter(label)))
    Object.defineProperty(result, name, { value: descriptor.value, enumerable: true })
  }
  return result
}
export function exact(row: Record<string, unknown>, fields: readonly string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(row).length !== fields.length || fields.some(k => !Object.prototype.hasOwnProperty.call(row, k))) fail(((sfDetailP05)=>new SfProjectCopyText("/source_afaead29405d9992fad09021",`${sfDetailP05}: 字段不精确`,{p0:sfDetailP05}))(sfCopyParameter(label)))
}
export function record(value: unknown, fields: readonly string[], label: string | SfProjectCopyFragment): Record<string, unknown> {
  const row = object(value, label); exact(row, fields, label); return row
}
export function json(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try { const parsed: unknown = JSON.parse(value); return parsed } catch { return fail(new SfProjectCopyText("/source_e69d6032f72bf877d8ca8f95",'不是合法 JSON')) }
}
export function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string') return fail(((sfDetailP06)=>new SfProjectCopyText("/source_dab2d9670ed16d7ef8fbf901",`${sfDetailP06}: 必须是字符串`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  const result = value.trim().normalize('NFC')
  if (!result || result.length > maximum) return fail(((sfDetailP07)=>new SfProjectCopyText("/source_49b6ed50699ee19ce059dd34",`${sfDetailP07}: 为空或过长`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return result
}
/** Narrative content keeps the same string/nonempty/NFC checks without a text quota. */
export function contentText(value: unknown, label: string | SfProjectCopyFragment): string {
  return text(value, label, Number.POSITIVE_INFINITY)
}
export function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 200)
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(result)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_69f108dd0535c9572888d566",`${sfDetailP08}: 非稳定 key`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}
export function hash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) return fail(((sfDetailP09)=>new SfProjectCopyText("/source_9167096f9125134db1f78a48",`${sfDetailP09}: hash 无效`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return value
}
export function number(value: unknown, label: string | SfProjectCopyFragment, min = -1_000_000, max = 1_000_000): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) return fail(((sfDetailP010)=>new SfProjectCopyText("/source_2943eda1f19f06aeb8fa8ea6",`${sfDetailP010}: 数值越界`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return value
}
export function integer(value: unknown, label: string | SfProjectCopyFragment, min = 0, max = 1_000_000): number {
  const n = number(value, label, min, max)
  if (!Number.isSafeInteger(n)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_92396df81d48ea100363244a",`${sfDetailP011}: 必须是整数`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return n
}
export function bool(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') return fail(((sfDetailP012)=>new SfProjectCopyText("/source_08d3f812b9418c2b0222dfe2",`${sfDetailP012}: 必须是 boolean`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  return value
}
export function literal<T extends string | number | boolean | null>(value: unknown, expected: T, label: string | SfProjectCopyFragment): T {
  if (value !== expected) fail(((sfDetailP013,sfDetailP1)=>new SfProjectCopyText("/source_3510a345e3d79729469d7d3a",`${sfDetailP013}: 必须为 ${sfDetailP1}`,{p0:sfDetailP013,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(expected)))
  return expected
}
export function oneOf<const T extends string>(value: unknown, values: readonly T[], label: string | SfProjectCopyFragment): T {
  for (const allowed of values) if (value === allowed) return allowed
  return fail(((sfDetailP014)=>new SfProjectCopyText("/source_584e8d1d281f2938967db1f2",`${sfDetailP014}: 枚举无效`,{p0:sfDetailP014}))(sfCopyParameter(label)))
}
export function nullable<T>(value: unknown, parse: (v: unknown, l: string | SfProjectCopyFragment) => T, label: string | SfProjectCopyFragment): T | null {
  return value === null ? null : parse(value, label)
}
export function list<T>(value: unknown, label: string | SfProjectCopyFragment, parse: (v: unknown, l: string | SfProjectCopyFragment) => T, max = 1000, min = 0): T[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) return fail(((sfDetailP015)=>new SfProjectCopyText("/source_071e249f55a938dcc2d45c61",`${sfDetailP015}: 数组长度越界`,{p0:sfDetailP015}))(sfCopyParameter(label)))
  return Array.from(value, (v: unknown, i) => parse(v, typeof label === 'string'
    ? `${label}[${i}]`
    : projectCopyPath(['', '[', ']'], [label, String(i)])))
}
export function unique<T>(values: T[], label: string | SfProjectCopyFragment): T[] {
  if (new Set(values).size !== values.length) fail(((sfDetailP016)=>new SfProjectCopyText("/source_7bccb20fcc044f2cf92b4e2c",`${sfDetailP016}: key 重复`,{p0:sfDetailP016}))(sfCopyParameter(label)))
  return values
}
export function keys(value: unknown, label: string | SfProjectCopyFragment, max = 1000, min = 0): string[] {
  return unique(list(value, label, key, max, min), label)
}
export function texts(value: unknown, label: string | SfProjectCopyFragment, max = 1000, min = 0): string[] {
  return unique(list(value, label, (v, l) => text(v, l, 2000), max, min), label)
}
export function known(ref: string | null, values: Iterable<string>, label: string | SfProjectCopyFragment): void {
  const set = values instanceof Set ? values : new Set(values)
  if (ref !== null && !set.has(ref)) fail(((sfDetailP017,sfDetailP12)=>new SfProjectCopyText("/source_3b4ffc62747b0a52d02e0988",`${sfDetailP017}: 未知引用 ${sfDetailP12}`,{p0:sfDetailP017,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(ref)))
}
export function scalar(value: unknown, label: string | SfProjectCopyFragment): string | number | boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return number(value, label)
  return text(value, label)
}
export function numericRecord(value: unknown, label: string | SfProjectCopyFragment): Record<string, number> {
  const row = object(value, label)
  if (Object.keys(row).length > 256) fail(((sfDetailP018)=>new SfProjectCopyText("/source_a113940bfd93303ba0182651",`${sfDetailP018}: 字段过多`,{p0:sfDetailP018}))(sfCopyParameter(label)))
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [key(k, label), number(v, sfCopyParts([sfCopyParameter(label), '.', sfCopyParameter(k)]))]))
}
export const DEGREES = ['critical-success', 'extreme-success', 'hard-success', 'success', 'partial-success', 'failure', 'critical-failure'] as const
export const AUDIENCES = ['gm-only', 'party', 'private', 'public'] as const
export function effectAudience(value: unknown, label: string | SfProjectCopyFragment): 'public' | 'party' | 'gm' | `actor:${string}` {
  if (value === 'public' || value === 'party' || value === 'gm') return value
  if (typeof value === 'string' && value.startsWith('actor:')) return `actor:${key(value.slice(6), label)}`
  return fail(((sfDetailP019)=>new SfProjectCopyText("/source_e7261902c7d5e682cbd3424d",`${sfDetailP019}: 效果受众无效`,{p0:sfDetailP019}))(sfCopyParameter(label)))
}
export function recipients(audience: string, values: string[], label: string | SfProjectCopyFragment): void {
  if (audience === 'private' && values.length === 0) fail(((sfDetailP020)=>new SfProjectCopyText("/source_507dfddf6c1ef4682459f156",`${sfDetailP020}: private 必须有明确接收角色`,{p0:sfDetailP020}))(sfCopyParameter(label)))
}
