import type { LangCode } from './catalog'
import { inspirationUITranslator, type InspirationUIKey } from './inspiration-ui'
import { inspirationCharacterAxesLabelV1, inspirationModeLabelV1, inspirationWorldTypeLabelV1 } from './inspiration-presentation'
import type { ReverseResult, ReverseMultiWorldResult } from '../lib/ai/inspiration-reverse'
import type { InspirationPreparationResult } from '../lib/inspiration/preparation'
import type { InspirationResultMode } from '../lib/types/inspiration-workspace'

/** Pure presentation of the existing export. Original values and the existing
 * section/field selection are preserved; exporting never adopts a candidate. */
export function formatInspirationExportV1(input: {
  locale?: LangCode; workTitle?: string; mode: InspirationResultMode; inspiration: string
  result?: ReverseResult | null; mwResult?: ReverseMultiWorldResult | null
  preparationResult?: InspirationPreparationResult | null
}): { markdown: string; filename: string } {
  const locale = input.locale ?? 'zh-CN', t = inspirationUITranslator(locale)
  const workTitle = input.workTitle ?? t('currentWork'), label = inspirationModeLabelV1(locale, input.mode)
  const lines = [`# ${t('exportHeading', { title: workTitle, label })}\n`]
  const section = (key: InspirationUIKey) => lines.push(`## ${t(key)}`)
  const field = (key: InspirationUIKey, value: string | undefined) => { if (value) lines.push(`- ${t('fieldValue', { label: t(key), value })}`) }
  const characters = (rows: ReverseResult['characters'], crossWorld = false) => {
    for (const character of rows) {
      const home = crossWorld && 'isCrossWorld' in character
        ? character.isCrossWorld ? t('crossWorld') : 'homeWorld' in character ? String(character.homeWorld || '') : '' : ''
      const axes = inspirationCharacterAxesLabelV1(locale, character) + (home ? ` · ${home}` : '')
      lines.push(`- ${t('exportCharacter', { name: character.name, axes, description: character.shortDescription })}`)
    }
  }
  if (input.inspiration.trim()) lines.push(`## ${t('originalIdea')}\n${input.inspiration}\n`)
  const { result, mwResult, preparationResult } = input
  if (preparationResult) {
    section('preparationSummary'); lines.push(preparationResult.summary); section('authorMaterial'); lines.push(preparationResult.authorMaterial)
    for (const proposal of preparationResult.proposals) lines.push(`## ${proposal.title}`, proposal.content)
    if (preparationResult.openQuestions.length) { section('openQuestions'); lines.push(...preparationResult.openQuestions) }
  } else if (mwResult) {
    section('storyLine')
    for (const key of ['logline', 'theme', 'centralConflict', 'mainPlot'] as const) field(key === 'logline' ? 'oneLine' : key, mwResult.storyCore[key])
    lines.push('')
    mwResult.worlds.forEach((world, index) => {
      lines.push(`## ${t('exportWorld', { index: index + 1, name: world.name, type: inspirationWorldTypeLabelV1(locale, world.type) })}`)
      for (const key of ['worldOrigin', 'powerHierarchy', 'continentLayout'] as const) field(key, world[key])
      field('worldHistory', world.historyOverview)
      for (const key of ['factionLayout', 'entryCondition', 'powerRestriction'] as const) field(key, world[key])
      lines.push('')
    })
    if (mwResult.characters.length) { section('initialCharacters'); characters(mwResult.characters, true) }
  } else if (result) {
    section('worldview')
    for (const key of ['worldOrigin', 'powerHierarchy', 'continentLayout'] as const) field(key, result.worldview[key])
    field('worldHistory', result.history.overview); field('factionLayout', result.worldview.factionLayout)
    lines.push(`\n## ${t('storyCore')}`)
    for (const key of ['logline', 'theme', 'centralConflict', 'mainPlot'] as const) field(key === 'logline' ? 'oneLine' : key, result.storyCore[key])
    if (result.characters.length) { lines.push(`\n## ${t('initialCharacters')}`); characters(result.characters) }
  }
  return { markdown: lines.join('\n'), filename: `${workTitle}-${label}.md` }
}
