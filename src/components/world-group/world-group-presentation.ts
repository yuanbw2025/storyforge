import type { LangCode } from '../../i18n/catalog'
import { displayWorldGroup, translateWorldGroup, type WorldGroupKey } from '../../i18n/world-group'
import { worldGenerationTypeLabel } from '../../lib/ai/world-generation-request-text'
import { WORLD_GROUP_TYPE_LABELS, WORLD_LINK_TYPE_LABELS, type WorldGroupType, type WorldGroupLinkType } from '../../lib/types/world-group'
import type { FieldSpec } from '../../lib/registry/types'
import type { WORLD_SUGGEST_FIELDS_V1, WORLDVIEW_EXPAND_FIELDS_V1 } from '../../lib/ai/world-group-ai'

export function worldGroupTypeText(locale: LangCode, type: WorldGroupType): string {
  return Object.prototype.hasOwnProperty.call(WORLD_GROUP_TYPE_LABELS, type) ? worldGenerationTypeLabel(type, locale) : String(type)
}
const LINK_KEYS = {
  portal: 'link_portal', ascension: 'link_ascension', summon: 'link_summon',
  branch: 'link_branch', return: 'link_return', custom: 'link_custom',
} satisfies Record<WorldGroupLinkType, WorldGroupKey>
export function assertWorldLinkSources(): void {
  if (Object.keys(LINK_KEYS).length !== Object.keys(WORLD_LINK_TYPE_LABELS).length) throw Error('I18N_WORLD_LINK_SOURCE_STALE')
  for (const [id, label] of Object.entries(WORLD_LINK_TYPE_LABELS)) {
    if (!Object.prototype.hasOwnProperty.call(LINK_KEYS, id)
      || translateWorldGroup('zh-CN', LINK_KEYS[id as WorldGroupLinkType]) !== label) throw Error('I18N_WORLD_LINK_SOURCE_STALE')
  }
}
export function worldLinkTypeText(locale: LangCode, type: WorldGroupLinkType): string {
  assertWorldLinkSources()
  return Object.prototype.hasOwnProperty.call(LINK_KEYS, type) ? displayWorldGroup(locale, LINK_KEYS[type]) : String(type)
}
const GROUP_FIELDS = {
  name: 'worldName', type: 'worldType', description: 'worldDescription',
  entryCondition: 'entryCondition', powerRestriction: 'powerRestriction', plannedChapterCount: 'plannedChapterCount',
} satisfies Record<typeof WORLD_SUGGEST_FIELDS_V1[number], WorldGroupKey>
const VIEW_FIELDS = {
  worldOrigin: 'worldOrigin', powerHierarchy: 'powerHierarchy', continentLayout: 'continentLayout',
  climateByRegion: 'climateByRegion', races: 'races', factionLayout: 'factionLayout',
} satisfies Record<typeof WORLDVIEW_EXPAND_FIELDS_V1[number], WorldGroupKey>
/** The caller supplies the actual registered spec, never a parallel permission list. */
export function worldCandidateFieldText(locale: LangCode, target: 'worldGroups' | 'worldviews', field: string, spec: FieldSpec | undefined): string {
  const keys: Readonly<Record<string, WorldGroupKey>> = target === 'worldGroups' ? GROUP_FIELDS : VIEW_FIELDS
  if (!Object.prototype.hasOwnProperty.call(keys, field) || spec?.target !== target || spec.field !== field) throw Error('I18N_WORLD_FIELD_SOURCE_STALE')
  const key = keys[field]
  // The existing enum has no label. Changes to that metadata need a new review.
  if (target === 'worldGroups' && field === 'type' ? spec.labels !== undefined : spec.labels?.[0] !== translateWorldGroup('zh-CN', key)) throw Error('I18N_WORLD_FIELD_SOURCE_STALE')
  return displayWorldGroup(locale, key)
}
