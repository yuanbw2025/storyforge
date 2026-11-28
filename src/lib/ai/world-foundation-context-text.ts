import type { Worldview, StoryCore } from '../types'
import { translateRegisteredContextSource, type RegisteredContextKey, type RegisteredContextTranslator } from '../../i18n/registered-context-source'

/** Presentation of the already selected author record; no reads or preferences.
 * Keep the original truthiness, field order and UTF-16 excerpt boundaries. */
function naturalResources(nr: Worldview['naturalResources'], t: RegisteredContextTranslator): string {
  if (!nr) return ''
  const parts = [
    nr.rareCreatures && t('worldviewNaturalCreatures', { text: nr.rareCreatures.slice(0, 80) }),
    nr.herbs && t('worldviewNaturalHerbs', { text: nr.herbs.slice(0, 80) }),
    nr.minerals && t('worldviewNaturalMinerals', { text: nr.minerals.slice(0, 80) }),
    nr.others && t('worldviewNaturalOthers', { text: nr.others.slice(0, 60) }),
  ].filter(Boolean)
  return parts.length ? t('worldviewNaturalResources', { items: parts.join(t('worldviewListSeparator')) }) : ''
}

/** Canonical no-argument callers retain their original Chinese bytes. */
export function formatWorldviewBlock(wv: Worldview | null, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!wv) return ''
  const row = (key: RegisteredContextKey, value: unknown) => t(key, { text: String(value) })
  const d = wv.divineDesign
  const divine = d?.hasDivinity
    ? row('worldviewDivine', [d.divineRank, d.divineNames, d.divineRules].filter(Boolean).join(t('worldviewListSeparator')))
    : ''
  const fields = [
    wv.worldOrigin && row('worldviewOrigin', wv.worldOrigin),
    wv.powerHierarchy && row('worldviewPowerOverview', wv.powerHierarchy),
    divine,
    wv.worldStructure && row('worldviewStructure', wv.worldStructure),
    wv.worldDimensions && row('worldviewDimensions', wv.worldDimensions),
    wv.continentLayout && row('worldviewContinents', wv.continentLayout),
    wv.regionDimensions && row('worldviewRegions', wv.regionDimensions),
    wv.mountainsRivers && row('worldviewRivers', wv.mountainsRivers),
    wv.climateByRegion && row('worldviewClimate', wv.climateByRegion),
    wv.naturalResourceOverview && row('worldviewResourceOverview', wv.naturalResourceOverview),
    naturalResources(wv.naturalResources, t),
    wv.races && row('worldviewPeoples', wv.races),
    wv.factionLayout && row('worldviewFactions', wv.factionLayout),
    wv.politicsOverview && row('worldviewPolitics', wv.politicsOverview),
    wv.economyOverview && row('worldviewEconomy', wv.economyOverview),
    wv.cultureOverview && row('worldviewCulture', wv.cultureOverview),
    wv.internalConflicts && row('worldviewConflicts', wv.internalConflicts),
    wv.itemDesign && row('worldviewItems', wv.itemDesign),
  ].filter(Boolean)
  return fields.length ? [t('worldviewHeading'), ...fields].join('\n') : ''
}

export function formatStoryCoreBlock(sc: StoryCore | null, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!sc) return ''
  const row = (key: RegisteredContextKey, value: unknown) => t(key, { text: String(value) })
  const parts = [
    sc.logline && row('storyCoreLogline', sc.logline),
    sc.concept && row('storyCoreConcept', sc.concept),
    sc.theme && row('storyCoreTheme', sc.theme),
    sc.centralConflict && row('storyCoreConflict', sc.centralConflict),
    sc.plotPattern && row('storyCorePattern', sc.plotPattern),
    sc.mainPlot && row('storyCoreMainPlot', sc.mainPlot),
    sc.subPlots && row('storyCoreSubplots', sc.subPlots),
  ].filter(Boolean)
  return parts.length ? [t('storyCoreHeading'), ...parts].join('\n') : ''
}
