import { ProjectCopyText as SfForwardedCopy, type ProjectCopyFragment as SfForwardedFragment } from "../../i18n/project-copy-value"
import { assertNarrativeJsonV1, compareUnicodeCodePointsV1, narrativeFail } from './narrative-json'

/** Transport only. These coordinates never become semantic or database IDs.
 * null/boolean/number retain their JSON values. Tuples encode a string [0,id],
 * array [1,...items], or object [shapeId+2,...fieldValues]. */
export type PackedNarrativeValueV1 = null | boolean | number | [number, ...PackedNarrativeValueV1[]]
export interface PackedNarrativeJsonV1 {
  schema: 'storyforge.narrative-json-pack'
  version: 1
  strings: string[]
  shapes: number[][]
  root: PackedNarrativeValueV1
}
export const NARRATIVE_PACK_LIMITS_V1 = Object.freeze({ maxExpandedBytes: 128 * 1024 * 1024,
  maxDepth: 128, maxNodes: 8_000_000, maxStrings: 1_000_000, maxShapes: 65_536 })
const fail = (message: string | SfForwardedFragment): never => narrativeFail('package-packing', message)
const scalarIndex = (value: unknown, length: number): value is number => Number.isSafeInteger(value)
  && !Object.is(value, -0) && (value as number) >= 0 && (value as number) < length
const stringBytes = (value: string): number => new TextEncoder().encode(JSON.stringify(value)).length

export function packNarrativeJsonV1(value: unknown): PackedNarrativeJsonV1 {
  assertNarrativeJsonV1(value)
  const strings: string[] = [], shapes: number[][] = []
  const stringIds = new Map<string, number>(), shapeIds = new Map<string, number>()
  let nodes = 0, expanded = 0
  const addBytes = (bytes: number) => {
    expanded += bytes
    if (expanded > NARRATIVE_PACK_LIMITS_V1.maxExpandedBytes) fail(new SfForwardedCopy("/source_e19781cbfe3662d011ea2959",'展开内容超过 128 MiB'))
  }
  const intern = (text: string) => {
    const prior = stringIds.get(text)
    if (prior !== undefined) return prior
    if (strings.length >= NARRATIVE_PACK_LIMITS_V1.maxStrings) fail(new SfForwardedCopy("/source_4b4f3d09e2e0ebe8857b2413",'字符串字典超限'))
    const id = strings.length; strings.push(text); stringIds.set(text, id); return id
  }
  const encode = (item: unknown, depth: number): PackedNarrativeValueV1 => {
    if (depth > NARRATIVE_PACK_LIMITS_V1.maxDepth || ++nodes > NARRATIVE_PACK_LIMITS_V1.maxNodes) fail(new SfForwardedCopy("/source_300e6c09c15554e8ffeab085",'树深度或节点预算超限'))
    if (typeof item === 'string') { addBytes(stringBytes(item)); return [0, intern(item)] }
    if (item === null || typeof item === 'boolean' || typeof item === 'number') { addBytes(String(item).length); return item }
    if (Array.isArray(item)) {
      addBytes(2 + Math.max(0, item.length - 1))
      return [1, ...item.map(child => encode(child, depth + 1))]
    }
    const object = item as Record<string, unknown>, keys = Object.keys(object).sort(compareUnicodeCodePointsV1)
    addBytes(2 + Math.max(0, keys.length - 1) + keys.reduce((sum, key) => sum + stringBytes(key) + 1, 0))
    const ids = keys.map(intern), identity = ids.join(',')
    let shape = shapeIds.get(identity)
    if (shape === undefined) {
      if (shapes.length >= NARRATIVE_PACK_LIMITS_V1.maxShapes) fail(new SfForwardedCopy("/source_824c3d3c39a6ae0bde7871c7",'对象形状字典超限'))
      shape = shapes.length; shapes.push(ids); shapeIds.set(identity, shape)
    }
    return [shape + 2, ...keys.map(key => encode(object[key], depth + 1))]
  }
  const root = encode(value, 0)
  return { schema: 'storyforge.narrative-json-pack', version: 1, strings, shapes, root }
}

/** A complete budget/reference/canonical-order pass runs before creating any
 * expanded objects. Repeated string references cannot bypass expansion bounds. */
export function unpackNarrativeJsonV1(input: unknown): unknown {
  assertNarrativeJsonV1(input)
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail(new SfForwardedCopy("/source_52b57f319d7977e7c704ce5f",'缺少打包对象'))
  const value = input as PackedNarrativeJsonV1
  const keys = Object.keys(value)
  if (keys.length !== 5 || ['schema', 'version', 'strings', 'shapes', 'root'].some(key => !keys.includes(key))
    || value.schema !== 'storyforge.narrative-json-pack' || value.version !== 1) fail(new SfForwardedCopy("/source_73539c2c05b217353a3aade2",'打包版本或字段不受支持'))
  if (!Array.isArray(value.strings) || value.strings.length > NARRATIVE_PACK_LIMITS_V1.maxStrings
    || value.strings.some(text => typeof text !== 'string') || new Set(value.strings).size !== value.strings.length) fail(new SfForwardedCopy("/source_5b89798f5009d37aec81a6a9",'字符串字典重复、非法或超限'))
  if (!Array.isArray(value.shapes) || value.shapes.length > NARRATIVE_PACK_LIMITS_V1.maxShapes) fail(new SfForwardedCopy("/source_e9c97e9bec931455cf9c7ecd",'对象形状字典非法或超限'))
  const shapeKeys = new Set<string>()
  for (const shape of value.shapes) {
    if (!Array.isArray(shape) || shape.some(id => !scalarIndex(id, value.strings.length))) fail(new SfForwardedCopy("/source_f56dee83dda11f64b8329754",'对象字段引用越界'))
    if (shape.some((id, index) => index > 0 && compareUnicodeCodePointsV1(value.strings[shape[index - 1]], value.strings[id]) >= 0)) fail(new SfForwardedCopy("/source_9f729422ff367b0f4676d534",'对象字段重复或非规范顺序'))
    const key = shape.join(','); if (shapeKeys.has(key)) fail(new SfForwardedCopy("/source_6236da99ede6c1c8ce8e98f5",'对象形状重复')); shapeKeys.add(key)
  }
  const byteLengths = value.strings.map(stringBytes)
  const usedStrings = new Set<number>(), usedShapes = new Set<number>()
  const checkStringReference = (id: unknown): number => {
    if (!scalarIndex(id, value.strings.length)) fail(new SfForwardedCopy("/source_e021cc88b4e5092bbcb27110",'字符串引用越界'))
    const index = id as number
    if (!usedStrings.has(index)) {
      if (index !== usedStrings.size) fail(new SfForwardedCopy("/source_e67ca1bbaecfbd5ddc1959ff",'字符串字典不是首次出现顺序'))
      usedStrings.add(index)
    }
    return index
  }
  let nodes = 0, expanded = 0
  const addBytes = (bytes: number) => {
    expanded += bytes
    if (expanded > NARRATIVE_PACK_LIMITS_V1.maxExpandedBytes) fail(new SfForwardedCopy("/source_e19781cbfe3662d011ea2959",'展开内容超过 128 MiB'))
  }
  const inspect = (item: PackedNarrativeValueV1, depth: number): void => {
    if (depth > NARRATIVE_PACK_LIMITS_V1.maxDepth || ++nodes > NARRATIVE_PACK_LIMITS_V1.maxNodes) fail(new SfForwardedCopy("/source_300e6c09c15554e8ffeab085",'树深度或节点预算超限'))
    if (item === null || typeof item === 'number' || typeof item === 'boolean') { addBytes(String(item).length); return }
    if (!Array.isArray(item) || !item.length || !Number.isSafeInteger(item[0]) || Object.is(item[0], -0) || item[0] < 0) fail(new SfForwardedCopy("/source_979edd4492e757760d42bbf5",'打包值不是合法标签元组'))
    if (item[0] === 0) {
      if (item.length !== 2) fail(new SfForwardedCopy("/source_3935cb5425eeb1c556aa22c2",'字符串元组字段不完整'))
      addBytes(byteLengths[checkStringReference(item[1])]); return
    }
    if (item[0] === 1) {
      addBytes(2 + Math.max(0, item.length - 2))
    } else {
      const shapeId = item[0] - 2
      if (!scalarIndex(shapeId, value.shapes.length)) fail(new SfForwardedCopy("/source_1bb840731fe1e3e6d1805175",'对象形状引用越界'))
      if (!usedShapes.has(shapeId)) {
        if (shapeId !== usedShapes.size) fail(new SfForwardedCopy("/source_1b70ca7615964e843ca6d3d5",'对象形状不是首次出现顺序'))
        usedShapes.add(shapeId)
      }
      const shape = value.shapes[shapeId]
      if (item.length !== shape.length + 1) fail(new SfForwardedCopy("/source_0d7d6e58bf5fead1fd6e78bc",'对象字段和值数量不符'))
      addBytes(2 + Math.max(0, shape.length - 1))
      for (const id of shape) addBytes(byteLengths[checkStringReference(id)] + 1)
    }
    for (let index = 1; index < item.length; index++) inspect(item[index], depth + 1)
  }
  inspect(value.root, 0)
  if (usedStrings.size !== value.strings.length || usedShapes.size !== value.shapes.length) fail(new SfForwardedCopy("/source_6d8361209c3ce8b2b0bdded8",'字典含未使用项'))
  const decode = (item: PackedNarrativeValueV1): unknown => {
    if (!Array.isArray(item)) return item
    if (item[0] === 0) return value.strings[item[1] as number]
    if (item[0] === 1) return item.slice(1).map(decode)
    const result: Record<string, unknown> = {}
    value.shapes[item[0] - 2].forEach((id, index) => Object.defineProperty(result, value.strings[id], {
      value: decode(item[index + 1]), enumerable: true, writable: true, configurable: true,
    }))
    return result
  }
  return decode(value.root)
}
