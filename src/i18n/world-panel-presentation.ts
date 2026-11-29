import type { LangCode } from './catalog'
import { worldFieldLabelV1 } from './world-field-generation'
import { worldFieldUiTranslator, type WorldFieldUiKey } from './world-field-ui'

const ORIGIN = [
  { key: 'origin', field: 'worldOrigin', icon: '🌌' },
  { key: 'power', field: 'powerHierarchy', icon: '⚡' },
  { key: 'divine', field: 'divineDesign', icon: '🌟' },
] as const
export type WorldviewOriginFieldKey = typeof ORIGIN[number]['key']
const NATURAL = [
  { key: 'worldStructure', emoji: '🌐' }, { key: 'worldDimensions', emoji: '📐' },
  { key: 'continentLayout', emoji: '🗺' }, { key: 'mountainsRivers', emoji: '⛰' },
  { key: 'climateByRegion', emoji: '🌦' },
] as const
const HUMANITY = [
  { key: 'races', field: 'races', emoji: '🧬' }, { key: 'factions', field: 'factionLayout', emoji: '⚔' },
  { key: 'cities', field: 'regionDimensions', emoji: '🏰' }, { key: 'politics', field: 'politicsOverview', emoji: '🏛' },
  { key: 'economy', field: 'economyOverview', emoji: '💰' }, { key: 'culture', field: 'cultureOverview', emoji: '🎭' },
  { key: 'conflicts', field: 'internalConflicts', emoji: '🔥' }, { key: 'items', field: 'itemDesign', emoji: '🗡' },
] as const

/** Presentation only: stable UI keys, field targets and ordering never depend on language. */
export function worldOriginPanelFields(locale: LangCode) {
  const t = worldFieldUiTranslator(locale)
  return ORIGIN.map(({field, ...item}) => ({ ...item, label: worldFieldLabelV1(locale,field),
    desc:t(('originDescription_'+field) as WorldFieldUiKey) }))
}
export function worldNaturalPanelFields(locale: LangCode) {
  const t = worldFieldUiTranslator(locale)
  return NATURAL.map(item => ({...item,label:worldFieldLabelV1(locale,item.key),
    desc:t(('description_'+item.key) as WorldFieldUiKey)}))
}
export function worldNaturalOverviewPresentation(locale: LangCode) {
  const t=worldFieldUiTranslator(locale)
  return {key:'naturalResourceOverview',emoji:'🌿',label:t('resourcesLabel'),desc:t('description_naturalResourceOverview')}
}
export function worldHumanityPanelFields(locale: LangCode) {
  const t=worldFieldUiTranslator(locale)
  return HUMANITY.map(item => ({...item,label:worldFieldLabelV1(locale,item.field),
    description:t(('description_'+item.field) as WorldFieldUiKey),...(item.key==='items'?{hint:t('itemsHint')}:{})}))
}
