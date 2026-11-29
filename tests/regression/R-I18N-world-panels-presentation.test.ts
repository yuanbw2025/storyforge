import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { worldOriginPanelFields, worldNaturalPanelFields, worldHumanityPanelFields, worldNaturalOverviewPresentation } from '../../src/i18n/world-panel-presentation'
import { worldFieldUiTranslator, type WorldFieldUiKey } from '../../src/i18n/world-field-ui'
import { codexCategoryDisplayName, codexDomainDisplayName, CODEX_UI_CATALOGS } from '../../src/i18n/codex-ui'
import { BUILTIN_CATEGORIES, CODEX_DOMAIN_LABELS } from '../../src/lib/types/codex'
import gold from '../fixtures/i18n/world-panel-presentation-legacy-v1.json'

it('retains independently captured Chinese field labels, descriptions, hints, ordering and resource examples', () => {
  expect(worldOriginPanelFields('zh-CN')).toEqual(gold.origin)
  expect(worldNaturalPanelFields('zh-CN')).toEqual(gold.natural)
  expect(worldHumanityPanelFields('zh-CN')).toEqual(gold.humanity)
  const t=worldFieldUiTranslator('zh-CN')
  for(const row of gold.resources){
    expect(t(('resourceLabel_'+row.key) as WorldFieldUiKey)).toBe(row.label)
    expect(t(('resourceExample_'+row.key) as WorldFieldUiKey)).toBe(row.placeholder)
  }
})
it.each(SUPPORTED_LOCALES)('%s renders every panel field synchronously while retaining target identity and fresh views', locale => {
  const origin=worldOriginPanelFields(locale),natural=worldNaturalPanelFields(locale),humanity=worldHumanityPanelFields(locale)
  expect(origin.map(({key,icon})=>({key,icon}))).toEqual(gold.origin.map(({key,icon})=>({key,icon})))
  expect(natural.map(({key,emoji})=>({key,emoji}))).toEqual(gold.natural.map(({key,emoji})=>({key,emoji})))
  expect(humanity.map(({key,field,emoji})=>({key,field,emoji}))).toEqual(gold.humanity.map(({key,field,emoji})=>({key,field,emoji})))
  const overview=worldNaturalOverviewPresentation(locale)
  expect(overview.key).toBe('naturalResourceOverview')
  if(locale!=='zh-CN')expect(JSON.stringify({origin,natural,humanity,overview})).not.toMatch(/\p{Script=Han}/u)
  const before=worldOriginPanelFields(locale)
  origin[0].label='AUTHOR-SIDE MUTATION'
  expect(worldOriginPanelFields(locale)).toEqual(before)
})
it.each(SUPPORTED_LOCALES)('%s projects all compiled category names without altering authors or unrelated category edits', locale => {
  expect(BUILTIN_CATEGORIES).toHaveLength(19)
  for(const seed of BUILTIN_CATEGORIES){
    expect(CODEX_UI_CATALOGS['zh-CN'][('category_'+seed.builtInKey) as keyof typeof CODEX_UI_CATALOGS['zh-CN']]).toBe(seed.name)
    const original={...structuredClone(seed),fieldSchema:'Author fields 原文'},before=JSON.stringify(original)
    const display=codexCategoryDisplayName(locale,original)
    if(locale==='zh-CN')expect(display).toBe(seed.name)
    else expect(display).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(original)).toBe(before)
    expect(codexCategoryDisplayName(locale,{...original,name:'作者名称'})).toBe('作者名称')
    expect(codexCategoryDisplayName(locale,{name:seed.name})).toBe(seed.name)
  }
  for(const domain of ['natural','humanity','origin'] as const){
    const display=codexDomainDisplayName(locale,domain)
    if(locale==='zh-CN')expect(display).toBe(CODEX_DOMAIN_LABELS[domain])
    else expect(display).not.toMatch(/\p{Script=Han}/u)
  }
})
