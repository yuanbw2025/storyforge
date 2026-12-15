import { expect, it } from 'vitest'
import gold from '../fixtures/i18n/node-flow-text-source-v1.json'
import { legacyOverviewFlowText } from '../helpers/node-flow-legacy-text'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { newBlankNodeFlowTextV1, newChainNodeFlowTextV1, newOverviewNodeFlowTextV1, newOfficialNodeFlowTextV1, nodeFlowTextFieldV1, editNodeFlowTextV1, assertNewNodeFlowTextV1, NodeFlowTextErrorV1 } from '../../src/i18n/node-flow-text'
import { nodeWorkspaceFailureText } from '../../src/i18n/node-workspace'
import { nodeWorkspaceTranslator } from '../../src/i18n/node-workspace-source'
import { AUTHORING_OFFICIAL_TEMPLATES } from '../../src/lib/node-authoring/templates'
import { parseNodeFlowSystemTextV1, assertNodeFlowTextPortableRowV1 } from '../../src/lib/node-authoring/flow-text-contract'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import type { NodeFlow } from '../../src/lib/types/node-flow'

const row = (text: ReturnType<typeof newBlankNodeFlowTextV1>): NodeFlow => ({ projectId: 1, ...text, graphJson: '', createdAt: 1, updatedAt: 1 })
const expected = (locale: typeof SUPPORTED_LOCALES[number], key: string, count?: number) => {
  const messages: Record<string, string> = gold.messages[locale]
  return messages[key].replace('{count}', count === undefined ? '{count}' : new Intl.NumberFormat(locale).format(count))
}
it('initializes English graph fields once without generating field-origin metadata', () => {
  const texts = [newBlankNodeFlowTextV1('en'), newChainNodeFlowTextV1('en'), newOverviewNodeFlowTextV1('en', 0), newOverviewNodeFlowTextV1('en', 1905),
    ...AUTHORING_OFFICIAL_TEMPLATES.map(template => newOfficialNodeFlowTextV1('en', template))]
  expect(texts[0].name).toBe(expected('en', 'untitledFlow'))
  expect(texts[3].description).toBe(expected('en', 'overviewDescription', 1905))
  for (const text of texts) {
    expect(text).not.toHaveProperty('systemTextV1')
    const flow = row(text), before = JSON.stringify(flow)
    expect(() => assertNewNodeFlowTextV1(flow)).not.toThrow()
    for (const field of ['name', 'description'] as const) for (const locale of SUPPORTED_LOCALES) expect(nodeFlowTextFieldV1(flow, field, locale)).toBe(text[field])
    expect(JSON.stringify(flow)).toBe(before)
  }
})
it('retains legacy metadata and exact edited fields without applying a language projection', () => {
  const source = row(legacyOverviewFlowText()), author = '作者 {{name}} <i>é</i> é 😀'
  expect(parseNodeFlowSystemTextV1(source.systemTextV1)).toEqual(source.systemTextV1)
  const edited = editNodeFlowTextV1(source, 'name', author)
  expect(edited.systemTextV1).toEqual(source.systemTextV1)
  expect(nodeFlowTextFieldV1(source, 'name', 'fr')).toBe(source.name)
  expect(nodeFlowTextFieldV1(edited, 'name', 'fr')).toBe(author)
  expect(nodeFlowTextFieldV1(edited, 'description', 'fr')).toBe(source.description)
  const forged = structuredClone(source); forged.name = author; forged.systemTextV1!.name!.valueHash = messageCatalogSourceHash(author)
  expect(() => assertNewNodeFlowTextV1(forged)).toThrow(NodeFlowTextErrorV1)
  expect(nodeFlowTextFieldV1(forged, 'name', 'en')).toBe(author)
  expect(nodeWorkspaceFailureText('en', new NodeFlowTextErrorV1(), 'errorCreate')).toBe(nodeWorkspaceTranslator('en')('errorSave'))
})
it('checks the complete optional schema, field roles, six locales, hashes and numeric overview interpolation without tightening old rows', () => {
  const base = legacyOverviewFlowText().systemTextV1
  for (const patch of [{ version: 2 }, { unknown: true }, { name: null }, { name: { ...base.name, locale: 'en-US' } },
    { name: { ...base.name, locale: 'ko' } }, { name: { ...base.name, sourceHash: 'x'.repeat(64) } }, { name: { ...base.name, valueHash: 'A'.repeat(64) } },
    { name: { ...base.name, key: 'overviewDescription' } }, { name: { ...base.name, domain: 'node-defaults' } },
    { name: { ...base.name, params: { count: 1 } } }, { description: { ...base.description, params: {} } },
    { description: { ...base.description, params: { count: -1 } } }, { description: { ...base.description, params: { count: 1.5 } } },
    { description: { ...base.description, params: { count: Number.POSITIVE_INFINITY } } },
    { description: { ...base.description, params: { count: 1, extra: 2 } } }]) expect(() => parseNodeFlowSystemTextV1({ ...base, ...patch })).toThrow('I18N_NODE_FLOW_TEXT_INVALID')
  expect(() => assertNodeFlowTextPortableRowV1({ name: null, description: '', systemTextV1: base })).toThrow()
  expect(() => assertNodeFlowTextPortableRowV1({ legacy: 'Original unknown historical fields' })).not.toThrow()
  expect(() => newOverviewNodeFlowTextV1('en', -1)).toThrow('I18N_NODE_FLOW_TEXT_INVALID')
})
