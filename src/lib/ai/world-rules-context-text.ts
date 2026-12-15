import { compareHistoricalDatesV1 } from '../history/year-format'
import type { WorldRulesProfile, WorldRuleEntry, ConflictPriority, CustomWorldRuleNode } from '../types/world-rules'
import { WORLD_RULE_TREE, CONFLICT_PRIORITY_LABELS } from '../types/world-rules'
import type { HistoricalTimelineEvent, HistoricalKeyword, HistoricalKeywordCategory } from '../types/history'
import { KEYWORD_CATEGORY_LABELS } from '../types/history'
import { translateRegisteredContextSource, type RegisteredContextKey, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import source from '../../i18n/domains/registered-context/zh-CN.json'

/** Display keys only; source IDs and author-owned custom nodes keep their identity. */
export const WORLD_RULE_NODE_MESSAGE_KEYS: Readonly<Record<string, RegisteredContextKey | undefined>> = Object.freeze({
  "era": "ruleNode_era",
  "era.period": "ruleNode_era_period",
  "era.divergence": "ruleNode_era_divergence",
  "era.calendar": "ruleNode_era_calendar",
  "events": "ruleNode_events",
  "geography": "ruleNode_geography",
  "geography.admin": "ruleNode_geography_admin",
  "geography.terrain": "ruleNode_geography_terrain",
  "geography.cities": "ruleNode_geography_cities",
  "geography.water": "ruleNode_geography_water",
  "geography.roads": "ruleNode_geography_roads",
  "climate": "ruleNode_climate",
  "climate.weather": "ruleNode_climate_weather",
  "climate.disaster": "ruleNode_climate_disaster",
  "climate.ecology": "ruleNode_climate_ecology",
  "politics": "ruleNode_politics",
  "politics.system": "ruleNode_politics_system",
  "politics.central": "ruleNode_politics_central",
  "politics.local": "ruleNode_politics_local",
  "politics.selection": "ruleNode_politics_selection",
  "politics.nobility": "ruleNode_politics_nobility",
  "politics.law": "ruleNode_politics_law",
  "politics.diplomacy": "ruleNode_politics_diplomacy",
  "military": "ruleNode_military",
  "military.organization": "ruleNode_military_organization",
  "military.weapons": "ruleNode_military_weapons",
  "military.tactics": "ruleNode_military_tactics",
  "military.fortification": "ruleNode_military_fortification",
  "economy": "ruleNode_economy",
  "economy.tax": "ruleNode_economy_tax",
  "economy.currency": "ruleNode_economy_currency",
  "economy.trade": "ruleNode_economy_trade",
  "economy.agriculture": "ruleNode_economy_agriculture",
  "economy.crafts": "ruleNode_economy_crafts",
  "economy.resources": "ruleNode_economy_resources",
  "society": "ruleNode_society",
  "society.hierarchy": "ruleNode_society_hierarchy",
  "society.clan": "ruleNode_society_clan",
  "society.gender": "ruleNode_society_gender",
  "society.servitude": "ruleNode_society_servitude",
  "society.organizations": "ruleNode_society_organizations",
  "technology": "ruleNode_technology",
  "technology.engineering": "ruleNode_technology_engineering",
  "technology.medicine": "ruleNode_technology_medicine",
  "technology.astronomy": "ruleNode_technology_astronomy",
  "technology.transport": "ruleNode_technology_transport",
  "technology.communication": "ruleNode_technology_communication",
  "technology.tools": "ruleNode_technology_tools",
  "culture": "ruleNode_culture",
  "culture.philosophy": "ruleNode_culture_philosophy",
  "culture.arts": "ruleNode_culture_arts",
  "culture.education": "ruleNode_culture_education",
  "religion": "ruleNode_religion",
  "religion.official": "ruleNode_religion_official",
  "religion.folk": "ruleNode_religion_folk",
  "religion.funeral": "ruleNode_religion_funeral",
  "religion.taboo": "ruleNode_religion_taboo",
  "ethnicity": "ruleNode_ethnicity",
  "ethnicity.main": "ruleNode_ethnicity_main",
  "ethnicity.neighbors": "ruleNode_ethnicity_neighbors",
  "ethnicity.interaction": "ruleNode_ethnicity_interaction",
  "ethnicity.foreign": "ruleNode_ethnicity_foreign",
  "language": "ruleNode_language",
  "language.spoken": "ruleNode_language_spoken",
  "language.titles": "ruleNode_language_titles",
  "language.written": "ruleNode_language_written",
  "language.taboo": "ruleNode_language_taboo",
  "daily": "ruleNode_daily",
  "daily.food": "ruleNode_daily_food",
  "daily.clothing": "ruleNode_daily_clothing",
  "daily.housing": "ruleNode_daily_housing",
  "daily.travel": "ruleNode_daily_travel",
  "daily.measures": "ruleNode_daily_measures",
  "daily.time": "ruleNode_daily_time",
  "daily.entertainment": "ruleNode_daily_entertainment",
  "daily.festivals": "ruleNode_daily_festivals",
  "daily.etiquette": "ruleNode_daily_etiquette",
  "supernatural": "ruleNode_supernatural",
  "supernatural.system": "ruleNode_supernatural_system",
  "supernatural.beings": "ruleNode_supernatural_beings",
  "supernatural.artifacts": "ruleNode_supernatural_artifacts",
  "supernatural.impact": "ruleNode_supernatural_impact",
})

export const RULE_KEYWORD_CATEGORY_MESSAGE_KEYS: Readonly<Record<string, RegisteredContextKey | undefined>> = Object.freeze({
  technology: 'ruleKeywordCategory_technology', institution: 'ruleKeywordCategory_institution',
  culture: 'ruleKeywordCategory_culture', economy: 'ruleKeywordCategory_economy', architecture: 'ruleKeywordCategory_architecture',
})
export const RULE_PRIORITY_MESSAGE_KEYS: Readonly<Record<ConflictPriority, RegisteredContextKey>> = Object.freeze({
  historical: 'rulePriority_historical', balanced: 'rulePriority_balanced', fictional: 'rulePriority_fictional',
})

/** Reject stale built-in metadata rather than guessing from translated text. */
export function assertWorldRulesContextSources(): void {
  const nodes = WORLD_RULE_TREE.flatMap(root => [root, ...(root.children ?? [])])
  const check = (prefix: string, entries: readonly [string, string][], mapping: Readonly<Record<string, RegisteredContextKey | undefined>>) => {
    const resourceKeys = Object.keys(source).filter(key => key.startsWith(prefix))
    if (new Set(entries.map(([id]) => id)).size !== entries.length || new Set(Object.values(mapping)).size !== entries.length
      || Object.keys(mapping).length !== entries.length || resourceKeys.length !== entries.length) throw new Error('I18N_WORLD_RULES_SOURCE_STALE')
    for (const [id, label] of entries) {
      const key = Object.prototype.hasOwnProperty.call(mapping, id) ? mapping[id] : undefined
      if (!key || source[key] !== label || !resourceKeys.includes(key)) throw new Error('I18N_WORLD_RULES_SOURCE_STALE:' + id)
    }
  }
  check('ruleNode_', nodes.map(node => [node.id, node.label]), WORLD_RULE_NODE_MESSAGE_KEYS)
  check('ruleKeywordCategory_', Object.entries(KEYWORD_CATEGORY_LABELS), RULE_KEYWORD_CATEGORY_MESSAGE_KEYS)
  check('rulePriority_', Object.entries(CONFLICT_PRIORITY_LABELS), RULE_PRIORITY_MESSAGE_KEYS)
}

export function worldRuleNodeLabel(nodeId: string, t: RegisteredContextTranslator = translateRegisteredContextSource): string | undefined {
  const key = Object.prototype.hasOwnProperty.call(WORLD_RULE_NODE_MESSAGE_KEYS, nodeId) ? WORLD_RULE_NODE_MESSAGE_KEYS[nodeId] : undefined
  return key ? t(key) : undefined
}
function label(nodeId: string, customNodes: readonly CustomWorldRuleNode[], t: RegisteredContextTranslator): string {
  for (const root of WORLD_RULE_TREE) {
    if (root.id === nodeId) return `${root.icon} ${worldRuleNodeLabel(root.id, t)}`
    for (const child of root.children ?? []) if (child.id === nodeId) return `${child.icon} ${worldRuleNodeLabel(child.id, t)}`
  }
  const custom = customNodes.find(node => node.id === nodeId)
  return custom ? `${custom.icon || '🔖'} ${custom.label}` : nodeId
}
interface SourceGroupLabel { canonical: string; identity: string; sourceId: string; display: string }
function groupLabel(nodeId: string, customNodes: readonly CustomWorldRuleNode[], t: RegisteredContextTranslator): SourceGroupLabel {
  for (const root of WORLD_RULE_TREE) {
    if (root.id === nodeId || root.children?.some(child => child.id === nodeId)) return {
      canonical: `${root.icon} ${root.label}`, identity: 'builtin:' + root.id, sourceId: root.id,
      display: `${root.icon} ${worldRuleNodeLabel(root.id, t)}`,
    }
  }
  const custom = customNodes.find(node => node.id === nodeId)
  if (custom) {
    if (custom.parentId) return groupLabel(custom.parentId, customNodes, t)
    const original = `${custom.icon || '🔖'} ${custom.label}`
    return { canonical: original, identity: 'custom:' + custom.id, sourceId: custom.id, display: original }
  }
  return { canonical: translateRegisteredContextSource('worldRulesOther'), identity: 'other', sourceId: 'other', display: t('worldRulesOther') }
}
function priorityDirective(priority: ConflictPriority, t: RegisteredContextTranslator): string | undefined {
  switch (priority) {
    case 'historical': return t('worldRulesHistoricalDirective')
    case 'fictional': return t('worldRulesFictionalDirective')
    case 'balanced': return t('worldRulesBalancedDirective')
  }
}
export interface ManifestOptions {
  timelineEvents?: HistoricalTimelineEvent[]
  keywords?: HistoricalKeyword[]
  /** Transient presentation callback; never part of the profile or a saved run. */
  translator?: RegisteredContextTranslator
}

/** Present only the already selected original material. No DB, preference or AI. */
export function buildWorldRulesManifest(profile: WorldRulesProfile | null, options: ManifestOptions = {}): string {
  if (!profile) return ''
  assertWorldRulesContextSources()
  const t = options.translator ?? translateRegisteredContextSource
  const { entries, customNodes, globalNote } = profile
  const { timelineEvents, keywords } = options
  const sections: string[] = []
  const filledEntries = Object.entries(entries).filter(([, entry]) => entry.historicalAnchors.trim() || entry.fictionalAdaptations.trim())
  if (filledEntries.length) {
    const groups = new Map<string, { labels: Map<string, SourceGroupLabel>; items: { label: string; entry: WorldRuleEntry }[] }>()
    for (const [nodeId, entry] of filledEntries) {
      const info = groupLabel(nodeId, customNodes, t)
      const group = groups.get(info.canonical) ?? { labels: new Map<string, SourceGroupLabel>(), items: [] }
      group.labels.set(info.identity, info)
      group.items.push({ label: label(nodeId, customNodes, t), entry })
      groups.set(info.canonical, group)
    }
    // Preserve the original canonical grouping. Translation is never a grouping key.
    const presentations = [...groups.values()].map(group => ({ ...group,
      heading: [...new Set([...group.labels.values()].map(info => info.display))].join(t('worldRulesGroupLabelJoiner')),
    }))
    const collisions = new Map<string, number>()
    for (const group of presentations) collisions.set(group.heading, (collisions.get(group.heading) ?? 0) + 1)
    sections.push(t('worldRulesHeading'), t('worldRulesIntentIntro'), '')
    for (const group of presentations) {
      const heading = collisions.get(group.heading)! > 1
        ? t('worldRulesGroupIdentity', { label: group.heading, ids: [...group.labels.values()].map(info => info.sourceId).join(', ') })
        : group.heading
      const lines = [`▸ ${heading}`]
      for (const { label, entry } of group.items) {
        lines.push(`  ${label}`)
        if (entry.historicalAnchors.trim()) lines.push(t('worldRulesRealityRow', { text: entry.historicalAnchors.trim() }))
        if (entry.fictionalAdaptations.trim()) lines.push(t('worldRulesFictionRow', { text: entry.fictionalAdaptations.trim() }))
        lines.push(`    ${priorityDirective(entry.priority, t)}`)
      }
      sections.push(lines.join('\n'))
    }
  }
  const events = (rows: HistoricalTimelineEvent[], heading: RegisteredContextKey, icon: string) => {
    if (!rows.length) return
    const lines = [t(heading)]
    for (const event of [...rows].sort(compareHistoricalDatesV1)) {
      const description = event.description ? t('worldRulesEventDescription', { text: String(event.description) }) : ''
      lines.push(`  ${icon} ` + t('worldRulesEventRow', { date: String(event.date), title: String(event.title), description }))
    }
    sections.push(lines.join('\n'))
  }
  events(timelineEvents?.filter(event => event.isHistorical) ?? [], 'worldRulesHistoricalHeading', '⚓')
  events(timelineEvents?.filter(event => !event.isHistorical) ?? [], 'worldRulesFictionalHeading', '✨')
  if (keywords?.length) {
    const byCategory = new Map<HistoricalKeywordCategory, HistoricalKeyword[]>()
    for (const keyword of keywords) { const group = byCategory.get(keyword.category) ?? []; group.push(keyword); byCategory.set(keyword.category, group) }
    const lines = [t('worldRulesKeywordHeading')]
    for (const [category, words] of byCategory) {
      const key = Object.prototype.hasOwnProperty.call(RULE_KEYWORD_CATEGORY_MESSAGE_KEYS, category) ? RULE_KEYWORD_CATEGORY_MESSAGE_KEYS[category] : undefined
      // Opaque legacy metadata retains the exact original fallback/coercion.
      const categoryLabel = key ? t(key) : String(KEYWORD_CATEGORY_LABELS[category] || category)
      const items = words.map(word => word.keyword + (word.description ? t('worldRulesKeywordDescription', { text: String(word.description) }) : '')).join(t('worldRulesKeywordJoiner'))
      lines.push(t('worldRulesKeywordCategoryRow', { label: categoryLabel, items }))
    }
    sections.push(lines.join('\n'))
  }
  if (globalNote?.trim()) sections.push(t('worldRulesGlobalNote', { text: globalNote.trim() }))
  if (filledEntries.length) {
    const priorities = filledEntries.map(([, entry]) => entry.priority)
    if (priorities.includes('historical') || priorities.includes('fictional')) sections.push(t('worldRulesConflictSummary', {
      historical: t('rulePriority_historical'), balanced: t('rulePriority_balanced'), fictional: t('rulePriority_fictional'),
    }))
  }
  if (!sections.length) return ''
  sections.push(t('worldRulesEnd')); sections.unshift(t('worldRulesSourceBoundary'))
  return sections.join('\n\n')
}
