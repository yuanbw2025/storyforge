import type { AtlasKind } from './geometry'

export const ATLAS_PLACE_KINDS = ['realm', 'land', 'continent', 'region', 'country', 'island', 'city', 'fortress', 'landmark', 'mountain', 'forest', 'desert', 'marsh', 'river', 'sea', 'lake'] as const
export type AtlasPlaceKind = typeof ATLAS_PLACE_KINDS[number]
export interface AtlasPlace {
  plane: string; name: string; kind: AtlasPlaceKind; parent: string; quote: string
}
export interface AtlasRelation {
  plane: string; subject: string; predicate: 'north' | 'south' | 'east' | 'west' | 'within' | 'coastal' | 'mobile'; object: string; quote: string
}
export interface AtlasLandscape {
  plane: string; owner: string; kind: 'wood' | 'ridge' | 'marsh' | 'desert'; density: 'sparse' | 'mixed' | 'dense'; quote: string
}
export interface AtlasSourcePlan {
  version: 1
  places: AtlasPlace[]
  relations: AtlasRelation[]
  landscapes: AtlasLandscape[]
  aliases: { canonical: string; alias: string; quote: string }[]
}
export interface AtlasQuality {
  version: 1
  changes: { plane: string; name: string; action: string; quote: string }[]
  issues: { plane: string; name: string; severity: 'error' | 'warning'; message: string }[]
  sourcePlaces: number
}

export const ATLAS_PLACE_FEATURE_KIND: Record<AtlasPlaceKind, AtlasKind> = {
  realm: 'region', land: 'land', continent: 'land', region: 'region', country: 'region', island: 'land', city: 'city', fortress: 'fortress',
  landmark: 'landmark', mountain: 'ridge', forest: 'wood', desert: 'desert', marsh: 'marsh', river: 'river', sea: 'sea', lake: 'water',
}

export function atlasSourceAnchors(source: string): { id: string; quote: string }[] {
  const lines = source.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  return lines.map((quote, i) => ({ id: '@g' + (i + 1), quote }))
}

/** The model supplies quotations; the application checks them against the exact
 * registered context. A literal quote is evidence of a proposal, not proof that
 * every semantic interpretation or coordinate is correct. */
export function parseAtlasSourcePlan(input: unknown, source: string, planes: readonly string[], repairs?: Pick<AtlasQuality, 'changes' | 'issues'>): AtlasSourcePlan {
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || Object.keys(input).sort().join(',') !== 'aliases,landscapes,places,relations') throw Error('地图缺少地理关系依据清单。')
  const doc = input as Record<string, unknown>
  const anchors = new Map(atlasSourceAnchors(source).map(a => [a.id, a.quote]))
  const rows = (key: string, size: number, max: number): string[][] => {
    const list = doc[key]
    if (!Array.isArray(list) || list.length > max) throw Error(`地图依据 ${key} 数量无效。`)
    return list.map(row => {
      if (!Array.isArray(row) || row.length !== size || row.some(v => typeof v !== 'string' || v.length > 1200)) throw Error(`地图依据 ${key} 行格式无效。`)
      const supplied = row[row.length - 1] as string
      const references = [...new Set(supplied.match(/@g\d+/g) ?? [])]
      if (references.some(id => !anchors.has(id))) throw Error(`地图依据 ${key} 不是登记资料的逐字引文：来源段落编号不存在。`)
      // Models can cite several paragraphs. Select one actual paragraph that
      // supports both names; never concatenate unrelated text into evidence.
      const names = key === 'aliases' ? [row[0], row[1]]
        : key === 'places' || key === 'relations' ? [row[1], row[3]] : [row[1]]
      const cited = references.map(id => anchors.get(id)!).sort((a, b) => a.length - b.length)
      const quote = cited.find(text => names.every(name => !name || text.includes(name))) ?? cited[0] ?? supplied
      if (!quote.trim() || !source.includes(quote)) throw Error(`地图依据 ${key} 不是登记资料的逐字引文。`)
      return [...row.slice(0, -1), quote] as string[]
    })
  }
  const aliases = rows('aliases', 3, 100).flatMap(([canonical, alias, quote]) => {
    if (!canonical || !alias || canonical.length > 120 || alias.length > 120 || canonical === alias) throw Error('地图别名无效。')
    if (!quote.includes(canonical) || !quote.includes(alias)) {
      if (!repairs) throw Error('地图别名缺少同一段引文依据。')
      repairs.issues.push({ plane: '', name: alias, severity: 'warning', message: '别名未引用同时含两个名称的原文，未合并名称。' })
      return []
    }
    return [{ canonical, alias, quote }]
  })
  const aliasNames = new Set<string>()
  for (const a of aliases) {
    if (aliasNames.has(a.alias) || aliases.some(b => b.alias === a.canonical)) throw Error('地图别名存在重复或循环。')
    aliasNames.add(a.alias)
  }
  const canonical = (name: string) => aliases.find(a => a.alias === name)?.canonical ?? name
  const paragraphs = [...anchors.values()].sort((a, b) => a.length - b.length)
  const evidence = (plane: string, name: string, parent: string, quote: string): { quote: string; parent: string } | undefined => {
    if (quote.includes(name) && (!parent || quote.includes(parent))) return { quote, parent }
    if (!repairs) throw Error(`地图地点 ${name} 的归属或名称缺少引文依据。`)
    const exact = paragraphs.find(q => q.includes(name) && (!parent || q.includes(parent)))
    if (exact) {
      repairs.changes.push({ plane, name, action: '在登记资料中重新定位同时包含地点与上级的原文，纠正引用段落', quote: exact })
      return { quote: exact, parent }
    }
    const named = paragraphs.find(q => q.includes(name))
    if (!named) {
      repairs.issues.push({ plane, name, severity: 'warning', message: '模型提出的名称未出现在登记资料中，已排除，未新增设定。' })
      return undefined
    }
    repairs.changes.push({ plane, name, action: '恢复地点原文；未找到同时支持上级的段落，保留地点并撤下该归属提议', quote: named })
    repairs.issues.push({ plane, name, severity: 'warning', message: '所属地区缺少共同原文依据，当前落点仅为制图推测。' })
    return { quote: named, parent: '' }
  }
  const keys = new Set<string>()
  const places: AtlasPlace[] = rows('places', 5, 400).flatMap(([plane, rawName, suppliedKind, rawParent, quote]) => {
    const name = canonical(rawName)
    const kind = suppliedKind === 'realm' && rawName === plane ? 'region' : suppliedKind
    if (repairs && !planes.includes(plane)) {
      repairs.issues.push({ plane: '', name, severity: 'warning', message: `所属空间 ${plane} 没有提供地图图层，本次未将此处混画到其他位面。` })
      return []
    }
    if (!planes.includes(plane) || !name.trim() || name.length > 120 || !ATLAS_PLACE_KINDS.includes(kind as AtlasPlaceKind)
      || rawParent.length > 120) throw Error('地图地点类型、归属或名称无效。')
    const resolved = evidence(plane, rawName, rawParent, quote)
    if (!resolved) return []
    const parent = canonical(resolved.parent)
    const key = plane + ':' + name
    if (keys.has(key)) throw Error('地图依据中的地点重复。')
    keys.add(key)
    return [{ plane, name, kind: kind as AtlasPlaceKind, parent, quote: resolved.quote }]
  })
  const exists = (plane: string, name: string) => name === plane || keys.has(plane + ':' + name)
  for (const place of places) {
    if (repairs && place.parent && !exists(place.plane, place.parent)) {
      repairs.issues.push({ plane: place.plane, name: place.name, severity: 'warning', message: '上级名称未通过来源核对，已撤下该归属提议。' })
      place.parent = ''
    }
    if (place.parent && (!exists(place.plane, place.parent) || place.parent === place.name)) throw Error('地图地点的上级未登记或指向自身。')
    const seen = new Set([place.name]); let current = place
    while (current.parent) {
      if (seen.has(current.parent)) throw Error('地图地点归属存在循环。')
      seen.add(current.parent)
      const next = places.find(p => p.plane === place.plane && p.name === current.parent)
      if (!next) break
      current = next
    }
  }
  const predicates = ['north', 'south', 'east', 'west', 'within', 'coastal', 'mobile']
  const relations: AtlasRelation[] = rows('relations', 5, 400).flatMap(([plane, rawSubject, predicate, rawObject, quote]) => {
    const subject = canonical(rawSubject), object = canonical(rawObject)
    if (repairs && (!predicates.includes(predicate) || !exists(plane, subject) || predicate !== 'mobile' && !exists(plane, object))) {
      repairs.issues.push({ plane, name: subject, severity: 'warning', message: `关系 ${predicate} 未进入可验证协议，或端点未通过来源核对，已撤下该关系提议。` })
      return []
    }
    const resolved = evidence(plane, rawSubject, predicate === 'mobile' ? '' : rawObject, quote)
    if (!resolved || predicate !== 'mobile' && !resolved.parent) return []
    if (!planes.includes(plane) || !predicates.includes(predicate) || !exists(plane, subject)
      || predicate !== 'mobile' && (!object || !exists(plane, object))) throw Error('地图空间关系缺少有效目标或逐字依据。')
    return [{ plane, subject, predicate: predicate as AtlasRelation['predicate'], object, quote: resolved.quote }]
  })
  const landscapes: AtlasLandscape[] = rows('landscapes', 5, 120).flatMap(([plane, rawOwner, rawKind, density, quote]) => {
    const owner = canonical(rawOwner)
    const kind = repairs ? ({ forest: 'wood', mountain: 'ridge', swamp: 'marsh' } as Record<string,string>)[rawKind] ?? rawKind : rawKind
    if (repairs && (!exists(plane, owner) || !quote.includes(rawOwner))) {
      repairs.issues.push({ plane, name: owner, severity: 'warning', message: '地貌描述未引用包含所属地区的段落，未添加该填充。' })
      return []
    }
    if (repairs && (!['wood', 'ridge', 'marsh', 'desert'].includes(kind) || !['sparse', 'mixed', 'dense'].includes(density))) {
      repairs.issues.push({ plane, name: owner, severity: 'warning', message: '地貌类别或密度不受支持，已排除该填充提议，未改变已有地理设定。' })
      return []
    }
    if (!planes.includes(plane) || !exists(plane, owner) || !quote.includes(rawOwner)
      || !['wood', 'ridge', 'marsh', 'desert'].includes(kind) || !['sparse', 'mixed', 'dense'].includes(density)) throw Error('地图地貌描述缺少所属地区或引文依据。')
    if (kind !== rawKind) repairs?.changes.push({ plane, name: owner, action: '规范模型使用的等义地貌类型名称，保留原文依据', quote })
    return [{ plane, owner, kind: kind as AtlasLandscape['kind'], density: density as AtlasLandscape['density'], quote }]
  })
  return { version: 1, places, relations, landscapes, aliases }
}
