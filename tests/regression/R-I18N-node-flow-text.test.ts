import { expect, it } from 'vitest'
import gold from '../fixtures/i18n/node-flow-text-source-v1.json'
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
it.each(SUPPORTED_LOCALES)('%s creates every default header with source-bound portable text and displays it in all six languages', creator => {
  const texts = [newBlankNodeFlowTextV1(creator), newChainNodeFlowTextV1(creator), newOverviewNodeFlowTextV1(creator, 0), newOverviewNodeFlowTextV1(creator, 1905),
    ...AUTHORING_OFFICIAL_TEMPLATES.map(template => newOfficialNodeFlowTextV1(creator, template))]
  for (const text of texts) {
    const flow = row(text), before = JSON.stringify(flow)
    expect(() => assertNewNodeFlowTextV1(flow)).not.toThrow()
    expect(parseNodeFlowSystemTextV1(JSON.parse(JSON.stringify(text.systemTextV1)))).toEqual(text.systemTextV1)
    for (const field of ['name', 'description'] as const) {
      const ref = text.systemTextV1[field]
      if (!ref) { expect(text[field]).toBe(''); continue }
      expect(text[field]).toBe(expected(creator, ref.key, ref.params?.count))
      expect(ref.sourceHash).toBe(messageCatalogSourceHash((gold.messages['zh-CN'] as Record<string, string>)[ref.key]))
      for (const locale of SUPPORTED_LOCALES) expect(nodeFlowTextFieldV1(flow, field, locale)).toBe(expected(locale, ref.key, ref.params?.count))
    }
    expect(JSON.stringify(flow)).toBe(before)
  }
})
it('preserves legacy and authored values, detaches an explicit identical edit, and never claims arbitrary author text from a forged digest', () => {
  const source = row(newChainNodeFlowTextV1('zh-CN')), author = '作者 {{name}} <i>é</i> é 😀'
  const edited = editNodeFlowTextV1(source, 'name', source.name)
  expect(edited.systemTextV1!.name).toBeUndefined()
  expect(edited.systemTextV1!.description).toEqual(source.systemTextV1!.description)
  const forged = structuredClone(source); forged.name = author; forged.systemTextV1!.name!.valueHash = messageCatalogSourceHash(author)
  expect(() => assertNewNodeFlowTextV1(forged)).toThrow(NodeFlowTextErrorV1)
  for (const locale of SUPPORTED_LOCALES) {
    expect(nodeFlowTextFieldV1({ ...source, systemTextV1: undefined }, 'name', locale)).toBe(source.name)
    expect(nodeFlowTextFieldV1(edited, 'name', locale)).toBe(source.name)
    expect(nodeFlowTextFieldV1(edited, 'description', locale)).toBe(expected(locale, 'creationChainDescription'))
    expect(nodeFlowTextFieldV1(forged, 'name', locale)).toBe(author)
    expect(nodeFlowTextFieldV1({ ...forged, systemTextV1: { version: 2 } as unknown as NodeFlow['systemTextV1'] }, 'name', locale)).toBe(author)
    expect(nodeFlowTextFieldV1(editNodeFlowTextV1(source, 'description', author), 'description', locale)).toBe(author)
    expect(nodeWorkspaceFailureText(locale, new NodeFlowTextErrorV1(), 'errorCreate')).toBe(nodeWorkspaceTranslator(locale)('errorSave'))
  }
})
it('checks the complete optional schema, field roles, six locales, hashes and numeric overview interpolation without tightening old rows', () => {
  const base = newOverviewNodeFlowTextV1('en', 1905).systemTextV1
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
