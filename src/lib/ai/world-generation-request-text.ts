import type { Work } from '../types/world-ownership'
import type { WorldGroup, WorldGroupType } from '../types/world-group'
import { WORLD_GROUP_TYPE_LABELS } from '../types/world-group'
import type { LangCode } from '../../i18n/catalog'
import { formatWorkIntentGenres } from '../../i18n/work-intent'
import { translateWorldGeneration as translate } from '../../i18n/world-generation'
import { translateWorldGenerationSource, type WorldGenerationKey } from '../../i18n/world-generation-source'

const TYPE_KEYS = Object.freeze({
  primary: 'worldType_primary', traversal: 'worldType_traversal', instance: 'worldType_instance',
  parallel: 'worldType_parallel', ascension: 'worldType_ascension', custom: 'worldType_custom',
} satisfies Record<WorldGroupType, WorldGenerationKey>)
export function assertWorldGenerationTypeSources(): void {
  if (Object.keys(TYPE_KEYS).length !== Object.keys(WORLD_GROUP_TYPE_LABELS).length) throw Error('I18N_WORLD_TYPE_SOURCE_STALE')
  for (const [id, label] of Object.entries(WORLD_GROUP_TYPE_LABELS)) {
    const key = Object.prototype.hasOwnProperty.call(TYPE_KEYS, id) ? TYPE_KEYS[id as WorldGroupType] : undefined
    if (!key || translateWorldGenerationSource(key) !== label) throw Error('I18N_WORLD_TYPE_SOURCE_STALE')
  }
}
export function worldGenerationTypeLabel(type: WorldGroupType, locale: LangCode = 'zh-CN'): string {
  assertWorldGenerationTypeSources()
  return Object.prototype.hasOwnProperty.call(TYPE_KEYS, type)
    ? translate(locale, TYPE_KEYS[type]) : String(WORLD_GROUP_TYPE_LABELS[type])
}
/** Already scoped author input only. No DB, global preference or model access. */
export function formatWorldSuggestManual(work: Readonly<Pick<Work, 'title' | 'description' | 'genres'>>, authorConcept: string, locale: LangCode = 'zh-CN'): string {
  return [
    translate(locale, 'suggestManualHeading'),
    translate(locale, 'suggestManualWork', { title: String(work.title) }),
    translate(locale, 'suggestManualGenres', { genres: formatWorkIntentGenres(work.genres, locale) || translate(locale, 'manualUnset') }),
    translate(locale, 'suggestManualDescription', { text: String(work.description || translate(locale, 'manualUnset')) }),
    translate(locale, 'suggestManualConcept', { text: String(authorConcept || work.description || translate(locale, 'suggestDefaultConcept')) }),
  ].join('\n')
}
export function formatWorldExpandManual(group: Readonly<Pick<WorldGroup, 'name' | 'description' | 'type'> & { id: number }>, locale: LangCode = 'zh-CN'): string {
  return [
    translate(locale, 'expandManualHeading'),
    translate(locale, 'expandManualGroup', { id: String(group.id) }),
    translate(locale, 'expandManualName', { name: String(group.name) }),
    translate(locale, 'expandManualType', { type: worldGenerationTypeLabel(group.type, locale) }),
    translate(locale, 'expandManualDescription', { text: String(group.description?.trim() || group.name) }),
  ].join('\n')
}
