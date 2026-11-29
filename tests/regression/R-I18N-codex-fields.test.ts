import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { CODEX_FIELD_CATALOGS, codexFieldPresentation } from '../../src/i18n/codex-fields'
import { BUILTIN_CATEGORIES } from '../../src/lib/types/codex'
import gold from '../fixtures/i18n/codex-builtins-legacy-v1.json'

it('retains the independently captured 19 categories and 92 canonical field definitions', () => {
  expect(BUILTIN_CATEGORIES).toEqual(gold.seeds)
  expect(BUILTIN_CATEGORIES.flatMap(seed => seed.fields)).toHaveLength(92)
  const expected: Record<string, string> = {}
  for (const seed of gold.seeds) for (const field of seed.fields) {
    const base = 'field_' + seed.builtInKey + '_' + field.key + '_'
    expected[base + 'label'] = field.label
    if ('placeholder' in field) expected[base + 'placeholder'] = field.placeholder!
    if ('options' in field) field.options!.forEach((option, index) => { expected[base + 'option_' + index] = option })
  }
  expect(Object.keys(expected)).toHaveLength(204)
  expect(CODEX_FIELD_CATALOGS['zh-CN']).toEqual(expected)
})

it.each(SUPPORTED_LOCALES)('%s projects every built-in property cold without changing canonical values', locale => {
  const before = JSON.stringify(BUILTIN_CATEGORIES)
  for (const seed of BUILTIN_CATEGORIES) for (const field of seed.fields) {
    const display = codexFieldPresentation(locale, seed, field)
    const values = { label: display.label, placeholder: display.placeholder, options: field.options?.map(display.optionLabel) }
    if (locale === 'zh-CN') expect(values).toEqual({ label: field.label, placeholder: field.placeholder, options: field.options })
    else expect(JSON.stringify(values)).not.toMatch(/\p{Script=Han}/u)
    const edited = { ...field, label: '作者的字段', placeholder: '作者提示', options: [...(field.options || []), '作者选项'] }
    const custom = codexFieldPresentation(locale, seed, edited)
    expect(custom.label).toBe(edited.label)
    expect(custom.placeholder).toBe(edited.placeholder)
    expect(custom.optionLabel('作者选项')).toBe('作者选项')
    for (const option of field.options || []) expect(custom.optionLabel(option)).toBe(display.optionLabel(option))
    const unknown = codexFieldPresentation(locale, {}, field)
    expect(unknown.label).toBe(field.label)
    expect(unknown.placeholder).toBe(field.placeholder)
    for (const option of field.options || []) expect(unknown.optionLabel(option)).toBe(option)
    expect(codexFieldPresentation(locale, seed, { ...edited, key: 'author-field' }).label).toBe(edited.label)
  }
  expect(JSON.stringify(BUILTIN_CATEGORIES)).toBe(before)
})

it('projects option values by their source identity after author deletion and reordering', () => {
  const seed = BUILTIN_CATEGORIES.find(seed => seed.builtInKey === 'mineral')!
  const field = seed.fields.find(field => field.key === 'rank')!
  const reordered = { ...field, options: ['神品', '作者选项', '凡品'] }
  const display = codexFieldPresentation('en', seed, reordered)
  expect(reordered.options.map(display.optionLabel)).toEqual(['Divine', '作者选项', 'Ordinary'])
  expect(reordered.options).toEqual(['神品', '作者选项', '凡品'])
  expect(codexFieldPresentation('en', seed, { ...field, type: 'text' }).optionLabel('神品')).toBe('神品')
})
