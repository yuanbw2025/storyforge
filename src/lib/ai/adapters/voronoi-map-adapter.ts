import { getLang, type LangCode } from '../../../i18n'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { locationType } from './geography-adapter'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
/**
 * Voronoi 地图 AI 适配器
 * AI 分析世界观设定 → 生成 MapGenConfig 参数（含地形模板 + 命名风格） → 引擎生成地图
 */

import type { ChatMessage, Location, Worldview } from '../../types'
import type {
  MapGenConfig,
  HeightmapTemplate,
  NamingStyle,
  MapSpatialEntity,
  MapSpatialRelation,
  SpatialEntityKind,
  SpatialScaleTier,
  SpatialDirection,
  SpatialDistanceTier,
  SpatialDistanceUnit,
} from '../../world-map/engine'

/** 合法值白名单 */
const VALID_TEMPLATES: HeightmapTemplate[] = [
  'continents', 'pangea', 'archipelago', 'volcano', 'isthmus',
  'peninsula', 'mediterranean', 'atoll', 'shattered', 'highland',
]
const VALID_NAMING: NamingStyle[] = [
  'chinese', 'japanese', 'european', 'arabic', 'highFantasy', 'darkFantasy',
]
const VALID_ENTITY_KINDS: SpatialEntityKind[] = [
  'state', 'settlement', 'fortress', 'mountain', 'river', 'region', 'landmark',
]
const VALID_SCALE_TIERS: SpatialScaleTier[] = [
  'supercontinent', 'empire', 'kingdom', 'province', 'metropolis',
  'city', 'town', 'village', 'fortress', 'landmark',
]
const VALID_DIRECTIONS: SpatialDirection[] = [
  'north', 'north-east', 'east', 'south-east',
  'south', 'south-west', 'west', 'north-west',
]
const VALID_DISTANCE_TIERS: SpatialDistanceTier[] = [
  'adjacent', 'near', 'medium', 'far', 'very-far',
]
const VALID_DISTANCE_UNITS: SpatialDistanceUnit[] = ['km', 'li', 'day', 'month']
const MAP_NUMBER_LIMITS = {
  pointCount: [5_000, 20_000, true],
  landRatio: [0.15, 0.8, false],
  continentCount: [1, 5, true],
  stateCount: [2, 15, true],
  burgDensity: [0.1, 1.5, false],
  temperatureShift: [-20, 20, false],
  precipitationFactor: [0.2, 3, false],
  mapWidthKm: [1, 1_000_000, false],
  distanceValue: [0.001, 10_000_000, false],
} as const
function mapNumberGuidance(locale: LangCode) {
  const copy = getProjectCopy(locale)
  return Object.entries(MAP_NUMBER_LIMITS).map(([field, [min, max, integer]]) => {
    const p1 = String(min), p2 = String(max)
    return integer
      ? copy.text('/source_c43b973990a6631d619f98f4', { p0: field, p1, p2 })
      : copy.text('/source_b482d506aa8868328662e604', { p0: field, p1, p2 })
  }).join('\n')
}

export const VORONOI_MAP_PROMPT_VERSION_V1 = 'world-map-config-v1' as const

/**
 * 构建 AI prompt，让 AI 根据世界观描述输出 MapGenConfig
 */
export function buildVoronoiMapPrompt(
  worldview: Partial<Worldview> | null,
  overview: string,
  locations: Location[],
  /** 自然/人文词条上下文（用户逐条登记的具体山川/势力/城池等），由 buildCodexContext 提供 */
  codexContext = '',
  locale: LangCode = getLang(),
): ChatMessage[] {
  const copy = getProjectCopy(locale)
  // 拼接世界观上下文 —— 读全用户已填的一切相关内容,一项不漏
  const contextParts: string[] = []

  if (worldview?.worldStructure)
    contextParts.push(copy.text('/source_dcb7f5f5c049dddf809f91a9', { p0: worldview.worldStructure }))
  if (worldview?.worldDimensions)
    contextParts.push(copy.text('/source_e0458ddd9d0abf6dfc7b94d9', { p0: worldview.worldDimensions }))
  if (worldview?.continentLayout)
    contextParts.push(copy.text('/source_4e130558138ef7ce1d49f5ed', { p0: worldview.continentLayout }))
  if (worldview?.mountainsRivers)
    contextParts.push(copy.text('/source_f0ec7b17ad1f4c5e43a73c5b', { p0: worldview.mountainsRivers }))
  if (worldview?.climateByRegion)
    contextParts.push(copy.text('/source_aa44e8e1a3afb53bbd96f598', { p0: worldview.climateByRegion }))
  if (worldview?.naturalResourceOverview)
    contextParts.push(copy.text('/source_78b332139aeaca4bbf6da5cc', { p0: worldview.naturalResourceOverview }))
  if (worldview?.factionLayout)
    contextParts.push(copy.text('/source_a8b347bd406108ff043906ff', { p0: worldview.factionLayout }))
  if (worldview?.regionDimensions)
    contextParts.push(copy.text('/source_e61c2aeb134123669ee74c27', { p0: worldview.regionDimensions }))
  if (worldview?.races)
    contextParts.push(copy.text('/source_73a6774056fabc84b0c856e3', { p0: worldview.races }))
  if (worldview?.politicsOverview)
    contextParts.push(copy.text('/source_ba18bc79ebd65cca67f3d29d', { p0: worldview.politicsOverview }))
  if (worldview?.economyOverview)
    contextParts.push(copy.text('/source_59b58486e5d247f07faa7291', { p0: worldview.economyOverview }))
  if (worldview?.cultureOverview)
    contextParts.push(copy.text('/source_76100de0f6f688f3726e88b0', { p0: worldview.cultureOverview }))
  if (overview)
    contextParts.push(copy.text('/source_0786d73e489d5f0a7755cbca', { p0: overview }))
  if (codexContext && codexContext.trim())
    contextParts.push(copy.text('/source_9d244a1efb66243b5b7edaf6', { p0: codexContext.trim() }))

  const locationList = locations.length > 0
    ? locations
        .map(l => {
          const kind = locationType(copy, l.type)
          const description = l.description || copy.text('/source_cb8266069d0c544590526d08')
          return locale === 'zh-CN' ? `- ${l.name}（${kind}）：${description}` : `- ${l.name} (${kind}): ${description}`
        })
        .join('\n')
    : ''

  const worldContext = contextParts.length > 0
    ? contextParts.join('\n')
    : copy.text('/source_3926f29ad24ab6c06335f9af')

  const systemPrompt = copy.text('/source_ecdb815b20477ac3126442ad', {
    p0: mapNumberGuidance(locale), p1: String(MAP_NUMBER_LIMITS.stateCount[0]),
  })

  const userPrompt = copy.text('/source_2a0357e8f3fbf76240022e7e', { p0: worldContext, p1: locationList ? copy.text('/source_ae46c387e3af351bd98a3c17', { p0: locationList }) : '' })

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userPrompt },
  ]
}

/** HARNESS-66: the model-visible project facts are exactly the registered
 * Context Gateway output. The target node name is a frozen write anchor, not a
 * second data-reading path. */
export function buildVoronoiMapPromptFromRegisteredContextV1(
  contextText: string,
  targetNodeName: string,
  locale: LangCode = getLang(),
): ChatMessage[] {
  const copy = getProjectCopy(locale)
  const messages = buildVoronoiMapPrompt(null, '', [], '', locale)
  messages[1] = {
    role: 'user',
    content: copy.text('/source_2cc6878675a22c455e9788ac', { p0: targetNodeName, p1: contextText || copy.text('/source_3926f29ad24ab6c06335f9af'), p2: targetNodeName }),
  }
  return messages
}

export function readVoronoiMapPromptTemplateSnapshotV1(locale: LangCode = getLang()): ChatMessage[] {
  return buildVoronoiMapPromptFromRegisteredContextV1('{{REGISTERED_CONTEXT}}', '{{TARGET_WORLD_NODE}}', locale)
}

const STRICT_TOP_LEVEL_KEYS = [
  'seed', 'mapName', 'pointCount', 'landRatio', 'continentCount', 'stateCount',
  'burgDensity', 'temperatureShift', 'precipitationFactor', 'heightmapTemplate',
  'namingStyle', 'stateNames', 'burgNames', 'riverNames', 'mapWidthKm',
  'mapWidthEvidenceQuote', 'spatialEntities', 'spatialRelations',
] as const
const STRICT_REQUIRED_KEYS = [
  'seed', 'mapName', 'pointCount', 'landRatio', 'continentCount', 'stateCount',
  'burgDensity', 'temperatureShift', 'precipitationFactor', 'heightmapTemplate',
  'namingStyle', 'stateNames', 'burgNames', 'riverNames', 'spatialEntities',
  'spatialRelations',
] as const

function assertExactObjectKeys(
  value: unknown,
  allowed: readonly string[],
  required: readonly string[],
  label: string | SfProjectCopyFragment,
): asserts value is Record<string, unknown> {
  if (!isRecord(value)) throw ((sfErrorP013) => new SfProjectCopyError("/source_0d85470a09df3b24681890a1", `${sfErrorP013}必须是对象。`, {p0: sfErrorP013}))(sfCopyParameter(label))
  const keys = Object.keys(value)
  const unknown = keys.find(key => !allowed.includes(key))
  const missing = required.find(key => !Object.prototype.hasOwnProperty.call(value, key))
  if (unknown) throw ((sfErrorP012, sfErrorP15) => new SfProjectCopyError("/source_9debfccf52c15e9d740bcd24", `${sfErrorP012}包含未允许字段 ${sfErrorP15}。`, {p0: sfErrorP012, p1: sfErrorP15}))(sfCopyParameter(label), `${(unknown)}`)
  if (missing) throw ((sfErrorP011, sfErrorP14) => new SfProjectCopyError("/source_88fb63c157787f8361a20983", `${sfErrorP011}缺少字段 ${sfErrorP14}。`, {p0: sfErrorP011, p1: sfErrorP14}))(sfCopyParameter(label), `${(missing)}`)
}

function strictNumber(value: unknown, label: string | SfProjectCopyFragment, min: number, max: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
    throw ((sfErrorP010) => new SfProjectCopyError("/source_cd8970f303ec50c78269cfdc", `${sfErrorP010}超出允许范围。`, {p0: sfErrorP010}))(sfCopyParameter(label))
  }
  return value
}

function strictText(value: unknown, label: string | SfProjectCopyFragment, max = 100): string {
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > max) {
    throw ((sfErrorP09, sfErrorP13) => new SfProjectCopyError("/source_28e505b03ab6b8d704ea15dc", `${sfErrorP09}必须是 1～${sfErrorP13} 字符的非空字符串。`, {p0: sfErrorP09, p1: sfErrorP13}))(sfCopyParameter(label), `${(max)}`)
  }
  return value.trim()
}

function strictNames(value: unknown, label: string | SfProjectCopyFragment, max: number): string[] {
  if (!Array.isArray(value) || value.length > max) throw ((sfErrorP08, sfErrorP12) => new SfProjectCopyError("/source_2d36952af7efadb07ff15485", `${sfErrorP08}必须是不超过 ${sfErrorP12} 项的数组。`, {p0: sfErrorP08, p1: sfErrorP12}))(sfCopyParameter(label), `${(max)}`)
  const names = value.map((item, index) => strictText(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(names).size !== names.length) throw ((sfErrorP07) => new SfProjectCopyError("/source_d0b76b2bb18ab52a4bdcca53", `${sfErrorP07}不得包含重名。`, {p0: sfErrorP07}))(sfCopyParameter(label))
  return names
}

/** Current closed map protocol. Malformed model output is rejected, never normalized into new facts. */
export function parseVoronoiMapConfig(raw: string, sourceText: string): MapGenConfig {
  const cleaned = raw.trim()
  if (cleaned.startsWith('```') || cleaned.endsWith('```')) {
    throw new SfProjectCopyError("/source_d803a1704269baa548267900", '地图配置必须是纯 JSON，不得包含 Markdown 代码围栏。')
  }
  const parsed: unknown = JSON.parse(cleaned)
  assertExactObjectKeys(parsed, STRICT_TOP_LEVEL_KEYS, STRICT_REQUIRED_KEYS, new SfProjectCopyText("/source_5a3328deca01c23c51bde681",'地图配置'))

  const stateCount = strictNumber(parsed.stateCount, 'stateCount', ...MAP_NUMBER_LIMITS.stateCount)
  const stateNames = strictNames(parsed.stateNames, 'stateNames', MAP_NUMBER_LIMITS.stateCount[1])
  const burgNames = strictNames(parsed.burgNames, 'burgNames', 100)
  const riverNames = strictNames(parsed.riverNames, 'riverNames', 100)
  if (stateNames.length < stateCount) throw new SfProjectCopyError("/source_6cb6d59ce4b09cc93aa99c90", 'stateNames 数量不得少于 stateCount。')
  if (burgNames.length < stateCount) throw new SfProjectCopyError("/source_47cec88cf85386c7c74d31af", 'burgNames 数量不得少于 stateCount。')
  if (!isAllowed(parsed.heightmapTemplate, VALID_TEMPLATES)) throw new SfProjectCopyError("/source_c47d2cccbb4dec66202df645", 'heightmapTemplate 不在闭集。')
  if (!isAllowed(parsed.namingStyle, VALID_NAMING)) throw new SfProjectCopyError("/source_14729c78b855296d71bcf27b", 'namingStyle 不在闭集。')

  if (!Array.isArray(parsed.spatialEntities) || parsed.spatialEntities.length > 120) {
    throw new SfProjectCopyError("/source_1f8aaebdb53adbccfe2ed72e", 'spatialEntities 必须是不超过 120 项的数组。')
  }
  const entityNames = new Set<string>()
  const spatialEntities = parsed.spatialEntities.map((value, index): MapSpatialEntity => {
    assertExactObjectKeys(
      value,
      ['name', 'kind', 'scaleTier', 'capitalName', 'source', 'evidenceQuote'],
      ['name', 'kind', 'source'],
      `spatialEntities[${index}]`,
    )
    const name = strictText(value.name, `spatialEntities[${index}].name`)
    if (entityNames.has(name)) throw ((sfErrorP06) => new SfProjectCopyError("/source_74e42d66b2fc919414d31fa8", `spatialEntities 出现重复实体 ${sfErrorP06}。`, {p0: sfErrorP06}))(`${(name)}`)
    entityNames.add(name)
    if (!isAllowed(value.kind, VALID_ENTITY_KINDS)) throw ((sfErrorP05) => new SfProjectCopyError("/source_bee40e111326524563fa34cc", `spatialEntities[${sfErrorP05}].kind 不在闭集。`, {p0: sfErrorP05}))(`${(index)}`)
    if (value.scaleTier !== undefined && !isAllowed(value.scaleTier, VALID_SCALE_TIERS)) {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_78cdf9957b328b4799e62146", `spatialEntities[${sfErrorP04}].scaleTier 不在闭集。`, {p0: sfErrorP04}))(`${(index)}`)
    }
    if (value.capitalName !== undefined && value.kind !== 'state') throw new SfProjectCopyError("/source_a0a1c500881033925903917f", '只有 state 实体可声明 capitalName。')
    if (value.source !== 'explicit' && value.source !== 'inferred') throw new SfProjectCopyError("/source_2b7f40bc7edee8301d2197d7", '实体 source 不在闭集。')
    const evidenceQuote = value.evidenceQuote === undefined ? undefined : strictText(value.evidenceQuote, new SfProjectCopyText("/source_e0e62a909cb3a48ae8d23b33",'实体 evidenceQuote'), 300)
    if (value.source === 'explicit' && (!evidenceQuote || !hasExactEvidence(sourceText, evidenceQuote))) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_a085c4db0146b23956db6a8d", `实体 ${sfErrorP03} 的 explicit 证据不是登记来源逐字引文。`, {p0: sfErrorP03}))(`${(name)}`)
    }
    if (value.source === 'inferred' && evidenceQuote !== undefined) throw ((sfErrorP02) => new SfProjectCopyError("/source_2b1589bb23673f6ac9166035", `推断实体 ${sfErrorP02} 不得伪装逐字证据。`, {p0: sfErrorP02}))(`${(name)}`)
    return {
      name,
      kind: value.kind,
      ...(value.scaleTier === undefined ? {} : { scaleTier: value.scaleTier }),
      ...(value.capitalName === undefined ? {} : { capitalName: strictText(value.capitalName, 'capitalName') }),
      source: value.source,
      ...(evidenceQuote === undefined ? {} : { evidenceQuote }),
    }
  })

  if (!Array.isArray(parsed.spatialRelations) || parsed.spatialRelations.length > 240) {
    throw new SfProjectCopyError("/source_7487503265eb732fa0da3cb8", 'spatialRelations 必须是不超过 240 项的数组。')
  }
  const spatialRelations = parsed.spatialRelations.map((value, index): MapSpatialRelation => {
    assertExactObjectKeys(
      value,
      ['from', 'to', 'direction', 'distanceTier', 'distanceValue', 'distanceUnit', 'source', 'evidenceQuote'],
      ['from', 'to', 'source'],
      `spatialRelations[${index}]`,
    )
    const from = strictText(value.from, 'relation.from')
    const to = strictText(value.to, 'relation.to')
    if (from === to || !entityNames.has(from) || !entityNames.has(to)) throw new SfProjectCopyError("/source_38dde306cf9a8a7d484c213a", '空间关系端点必须是两个不同的登记实体。')
    if (value.direction !== undefined && !isAllowed(value.direction, VALID_DIRECTIONS)) throw new SfProjectCopyError("/source_17324f8b76cc08e8099b7829", 'relation.direction 不在闭集。')
    if (value.distanceTier !== undefined && !isAllowed(value.distanceTier, VALID_DISTANCE_TIERS)) throw new SfProjectCopyError("/source_f7af28c217e17c877f67b59b", 'relation.distanceTier 不在闭集。')
    const hasDistance = value.distanceValue !== undefined || value.distanceUnit !== undefined
    if (hasDistance && (value.distanceValue === undefined || !isAllowed(value.distanceUnit, VALID_DISTANCE_UNITS))) {
      throw new SfProjectCopyError("/source_e54bf503370211297fc56b32", 'distanceValue 与 distanceUnit 必须成对出现。')
    }
    const distanceValue = value.distanceValue === undefined
      ? undefined
      : strictNumber(value.distanceValue, 'relation.distanceValue', ...MAP_NUMBER_LIMITS.distanceValue)
    if (value.direction === undefined && value.distanceTier === undefined && distanceValue === undefined) {
      throw new SfProjectCopyError("/source_e31af49dd86785316787499e", '空间关系至少需要方向、距离档或精确距离之一。')
    }
    if (value.source !== 'explicit' && value.source !== 'inferred') throw new SfProjectCopyError("/source_d74d7a3a52ddf7d86251067e", '关系 source 不在闭集。')
    const evidenceQuote = value.evidenceQuote === undefined ? undefined : strictText(value.evidenceQuote, new SfProjectCopyText("/source_1bcac33536427867c627fb5d",'关系 evidenceQuote'), 300)
    if (value.source === 'explicit' && (!evidenceQuote || !hasExactEvidence(sourceText, evidenceQuote))) {
      throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_a7d056b3d2ba312d5d6c7e5f", `${sfErrorP0}→${sfErrorP1} 的 explicit 证据不是登记来源逐字引文。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(from)}`, `${(to)}`)
    }
    if (value.source === 'inferred' && evidenceQuote !== undefined) throw new SfProjectCopyError("/source_ceb56421e91199ae8cf3b753", '推断关系不得伪装逐字证据。')
    return {
      from,
      to,
      ...(value.direction === undefined ? {} : { direction: value.direction }),
      ...(value.distanceTier === undefined ? {} : { distanceTier: value.distanceTier }),
      ...(distanceValue === undefined ? {} : { distanceValue, distanceUnit: value.distanceUnit as SpatialDistanceUnit }),
      source: value.source,
      ...(evidenceQuote === undefined ? {} : { evidenceQuote }),
    }
  })

  const hasMapWidth = parsed.mapWidthKm !== undefined || parsed.mapWidthEvidenceQuote !== undefined
  if (hasMapWidth && (parsed.mapWidthKm === undefined || parsed.mapWidthEvidenceQuote === undefined)) {
    throw new SfProjectCopyError("/source_decbb6f4bcfac2ac4f73ba4d", 'mapWidthKm 与 mapWidthEvidenceQuote 必须成对出现。')
  }
  const mapWidthEvidenceQuote = parsed.mapWidthEvidenceQuote === undefined
    ? undefined
    : strictText(parsed.mapWidthEvidenceQuote, 'mapWidthEvidenceQuote', 300)
  if (mapWidthEvidenceQuote && !/[0-9０-９一二三四五六七八九十百千万亿两〇零][0-9０-９一二三四五六七八九十百千万亿两〇零.,，．]*\s*(?:公里|千米|里|英里|kilomet(?:er|re)s?|km|miles?)/i.test(mapWidthEvidenceQuote)) {
    throw new SfProjectCopyError("/source_4a937f9022da6c51fb8d8b38", '地图横向尺寸的证据必须包含明确的距离数值和单位。')
  }
  if (mapWidthEvidenceQuote && !hasExactEvidence(sourceText, mapWidthEvidenceQuote)) {
    throw new SfProjectCopyError("/source_08b55911b484ecefa228c787", 'mapWidthEvidenceQuote 不是登记来源逐字引文。')
  }

  return {
    width: 1200,
    height: 800,
    seed: strictText(parsed.seed, 'seed', 200),
    mapName: strictText(parsed.mapName, 'mapName', 200),
    pointCount: strictNumber(parsed.pointCount, 'pointCount', ...MAP_NUMBER_LIMITS.pointCount),
    landRatio: strictNumber(parsed.landRatio, 'landRatio', ...MAP_NUMBER_LIMITS.landRatio),
    continentCount: strictNumber(parsed.continentCount, 'continentCount', ...MAP_NUMBER_LIMITS.continentCount),
    stateCount,
    burgDensity: strictNumber(parsed.burgDensity, 'burgDensity', ...MAP_NUMBER_LIMITS.burgDensity),
    temperatureShift: strictNumber(parsed.temperatureShift, 'temperatureShift', ...MAP_NUMBER_LIMITS.temperatureShift),
    precipitationFactor: strictNumber(parsed.precipitationFactor, 'precipitationFactor', ...MAP_NUMBER_LIMITS.precipitationFactor),
    heightmapTemplate: parsed.heightmapTemplate,
    namingStyle: parsed.namingStyle,
    stateNames,
    burgNames,
    riverNames,
    spatialEntities,
    spatialRelations,
    ...(parsed.mapWidthKm === undefined ? {} : {
      mapWidthKm: strictNumber(parsed.mapWidthKm, 'mapWidthKm', ...MAP_NUMBER_LIMITS.mapWidthKm),
      mapWidthEvidenceQuote,
    }),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAllowed<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && allowed.includes(value as T)
}

function hasExactEvidence(sourceText: string, quote: string): boolean {
  return quote.length >= 2 && sourceText.includes(quote)
}
