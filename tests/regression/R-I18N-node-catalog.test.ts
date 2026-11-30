import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import { AUTHORING_NODE_CATALOG } from '../../src/lib/node-authoring/catalog'
import type { AuthoringNodeTemplate } from '../../src/lib/node-authoring/contracts'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { NODE_CATALOG_MESSAGES, authoringCatalogPresentation, authoringTemplatePresentation, authoringPortPresentationLabel } from '../../src/i18n/node-catalog'

const original = JSON.stringify(AUTHORING_NODE_CATALOG)
const normalize = (value: unknown): unknown => JSON.parse(JSON.stringify(value))
function controls(template: AuthoringNodeTemplate): unknown {
  return normalize({ ...template, label: '', description: '', category: '',
    inputs: template.inputs.map(port => ({ ...port, label: '' })),
    outputs: template.outputs.map(port => ({ ...port, label: '' })),
    parameters: template.parameters?.map(parameter => Object.fromEntries(Object.entries(parameter).filter(([key]) => !['label', 'optionLabels'].includes(key)))) })
}
afterEach(() => {
  expect(JSON.stringify(AUTHORING_NODE_CATALOG)).toBe(original)
  vi.doUnmock('../../src/i18n/domains/node-catalog/fr.json')
  vi.resetModules()
})

it('retains the independently captured canonical node catalogue and all execution controls', () => {
  const frozen = JSON.parse(readFileSync('tests/fixtures/i18n/node-catalog-legacy-v1.json', 'utf8'))
  expect(createHash('sha256').update(JSON.stringify(frozen.templates)).digest('hex')).toBe(frozen.sha256)
  const ids = new Set(frozen.templates.map((row: AuthoringNodeTemplate) => row.id))
  expect(AUTHORING_NODE_CATALOG.filter(row => ids.has(row.id))).toEqual(frozen.templates)
})

it.each(SUPPORTED_LOCALES)('%s presents every current template and parameter with exact original controls and select values', locale => {
  const rows = authoringCatalogPresentation(locale)
  expect(rows).toHaveLength(AUTHORING_NODE_CATALOG.length)
  expect(rows.reduce((sum, row) => sum + (row.parameters?.length ?? 0), 0)).toBe(AUTHORING_NODE_CATALOG.reduce((sum, row) => sum + (row.parameters?.length ?? 0), 0))
  expect(rows.map(row => row.id)).toEqual(AUTHORING_NODE_CATALOG.map(row => row.id))
  for (const [index, row] of rows.entries()) {
    const source = AUTHORING_NODE_CATALOG[index]
    expect(controls(row)).toEqual(controls(source))
    if (locale === 'zh-CN') expect(normalize(row)).toEqual(normalize({ ...source, parameters: source.parameters?.map(parameter => ({ ...parameter, optionLabels: Object.fromEntries((parameter.options ?? []).map(value => [value, value])) })) }))
    const text = [row.label, row.description, row.category, ...row.inputs.map(port => port.label), ...row.outputs.map(port => port.label), ...row.parameters?.flatMap(parameter => [parameter.label, ...Object.values(parameter.optionLabels)]) ?? []]
    expect(text.every(value => Boolean(value.trim()))).toBe(true)
    if (locale !== 'zh-CN') expect(text.join('\n')).not.toMatch(/\p{Script=Han}/u)
    for (const parameter of row.parameters ?? []) {
      expect(Object.keys(parameter.optionLabels)).toEqual(parameter.options ?? [])
      const prior = source.parameters?.find(item => item.key === parameter.key)
      expect(parameter.options).toEqual(prior?.options)
      expect(parameter.defaultValue).toEqual(prior?.defaultValue)
    }
    for (const direction of ['inputs', 'outputs'] as const) for (const port of source[direction]) expect(authoringPortPresentationLabel(locale, source.id, direction, port)).toBe(row[direction].find(item => item.id === port.id)?.label)
  }
})

it('returns independent presentation copies while retaining every custom port and original author character', () => {
  const source = AUTHORING_NODE_CATALOG[0], port = source.inputs[0]
  const changed = authoringTemplatePresentation('de', source.id)
  changed.inputs[0].id = 'changed-by-caller'
  changed.reads?.sourceKeys.push('unregistered-caller-change')
  expect(authoringTemplatePresentation('de', source.id).inputs[0].id).toBe(port.id)
  const custom = { ...port, label: '作者原文 {{x}} <b>原字</b> é 😀' }
  for (const locale of SUPPORTED_LOCALES) {
    expect(authoringPortPresentationLabel(locale, source.id, 'inputs', custom)).toBe(custom.label)
    expect(authoringPortPresentationLabel(locale, source.id, 'inputs', { ...port, priority: 73 })).toBe(port.label)
    expect(authoringPortPresentationLabel(locale, 'author-custom-template', 'inputs', port)).toBe(port.label)
  }
  expect(() => authoringTemplatePresentation('en', 'unknown-template')).toThrow('I18N_NODE_CATALOG_UNKNOWN_TEMPLATE')
})

it('rejects a missing native resource before publishing any catalogue view', async () => {
  vi.resetModules()
  const broken: Record<string, string> = { ...NODE_CATALOG_MESSAGES.fr }
  delete broken.node_world_origin_label
  vi.doMock('../../src/i18n/domains/node-catalog/fr.json', () => ({ default: broken }))
  const isolated = await import('../../src/i18n/node-catalog')
  expect(() => isolated.authoringCatalogPresentation('fr')).toThrow('I18N_NODE_CATALOG_RESOURCES_INVALID')
  expect(() => isolated.authoringCatalogPresentation('en')).toThrow('I18N_NODE_CATALOG_RESOURCES_INVALID')
})
