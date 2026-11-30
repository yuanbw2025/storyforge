import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import { expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { AUTHORING_OFFICIAL_TEMPLATES, buildOfficialAuthoringTemplate, type AuthoringOfficialTemplateId } from '../../src/lib/node-authoring/templates'
import { buildAuthoringCreationChainGraph } from '../../src/lib/node-authoring/creation-chain'
import { AUTHORING_NODE_BY_ID } from '../../src/lib/node-authoring/catalog'
import { parseAuthoringGraph } from '../../src/lib/node-authoring/graph-codec'
import { safeAuthoringGraphJson, type AuthoringNodeGraph, type AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import { copyAuthoringSubgraph, groupAuthoringNodes } from '../../src/lib/node-authoring/productivity'
import { authoringConfigSignatureInputV1, parseAuthoringNodeSystemTextV1 } from '../../src/lib/node-authoring/system-text-contract'
import { authoringExecutionGraphHash, parseAuthoringExecutionPlan } from '../../src/lib/node-authoring/executor'
import { executionInput } from '../../src/lib/node-authoring/field-producer'
import { authoringNodeTitleV1, authoringNodeRequestV1, authoringSystemTextValueV1, nodeDefaultsTranslator,
  captureNodeSystemTextLanguageV1, assertNodeSystemTextLanguageCurrentV1, copiedAuthoringNodeTitleV1, NodeDefaultTextErrorV1 } from '../../src/i18n/node-defaults'

function controls(graph: AuthoringNodeGraph): unknown {
  return { ...graph, nodes: graph.nodes.map(({ title: _title, systemTextV1: _origin, config, ...node }) => ({ ...node, config: { ...config, ...(typeof config.request === 'string' ? { request: '' } : {}) } })),
    edges: graph.edges.map((edge, index) => ({ ...edge, id: 'edge-' + index })), groups: graph.groups?.map(({ title: _title, systemTextV1: _origin, ...group }) => group) }
}

it.each(SUPPORTED_LOCALES)('%s creates every official flow with native software text and exactly the original execution controls', locale => {
  for (const official of AUTHORING_OFFICIAL_TEMPLATES) {
    const legacy = buildOfficialAuthoringTemplate(official.id), native = buildOfficialAuthoringTemplate(official.id, { locale })
    expect(controls(native)).toEqual(controls(legacy))
    expect(legacy.nodes.every(node => node.systemTextV1 === undefined)).toBe(true)
    expect(legacy.groups?.every(group => group.systemTextV1 === undefined)).toBe(true)
    expect(parseAuthoringGraph(safeAuthoringGraphJson(JSON.stringify(native)))).toEqual(native)
    const text = [...native.nodes.map(node => node.title), ...native.nodes.map(node => String(node.config.request ?? '')), ...native.groups?.map(group => group.title) ?? []]
    if (locale !== 'zh-CN') expect(text.join('\n')).not.toMatch(/\p{Script=Han}/u)
    else expect(native.nodes.map(node => [node.title, node.config])).toEqual(legacy.nodes.map(node => [node.title, node.config]))
    for (const target of SUPPORTED_LOCALES) for (const node of native.nodes) {
      if (target !== 'zh-CN') expect([authoringNodeTitleV1(node, target), String(authoringNodeRequestV1(node, target) ?? '')].join('\n')).not.toMatch(/\p{Script=Han}/u)
    }
    expect(native.nodes.map(node => node.inputs)).toEqual(legacy.nodes.map(node => node.inputs))
    expect(native.nodes.map(node => node.outputs)).toEqual(legacy.nodes.map(node => node.outputs))
  }
  const chain = buildAuthoringCreationChainGraph({ locale })
  expect(chain.nodeIds).toEqual(buildAuthoringCreationChainGraph().nodeIds)
  expect(controls(chain.graph)).toEqual(controls(buildAuthoringCreationChainGraph().graph))
})

it('retains every original author character, detaches execution meaning when request provenance is removed, and ignores title-only presentation in execution hashes', () => {
  const graph = buildOfficialAuthoringTemplate('long-novel', { locale: 'en' }), node = graph.nodes.find(node => node.templateId === 'outline.plan')!
  const before = structuredClone(graph), author = '作者原文 {{request}} <b>原字</b> é 😀'
  node.title = author; node.config.request = author
  for (const locale of SUPPORTED_LOCALES) {
    expect(authoringNodeTitleV1(node, locale)).toBe(author)
    expect(authoringNodeRequestV1(node, locale)).toBe(author)
  }
  const forged = structuredClone(node); forged.systemTextV1!.title!.valueHash = messageCatalogSourceHash(author)
  expect(authoringNodeTitleV1(forged, 'fr')).toBe(author)
  const titleOnly = structuredClone(before); titleOnly.nodes[0].title = author; delete titleOnly.nodes[0].systemTextV1?.title
  expect(authoringExecutionGraphHash(titleOnly)).toBe(authoringExecutionGraphHash(before))
  const detached = structuredClone(before), target = detached.nodes.find(node => node.templateId === 'outline.plan')!
  delete target.systemTextV1?.config?.request
  expect(authoringExecutionGraphHash(detached)).not.toBe(authoringExecutionGraphHash(before))
  expect(executionInput(detached, target.id)).not.toEqual(executionInput(before, target.id))
  expect(authoringConfigSignatureInputV1(target)).toEqual(target.config)
})

it('copies software titles and author titles across languages without losing either source, and keeps an explicitly named group author-owned', () => {
  const original = buildAuthoringCreationChainGraph({ locale: 'en' }).graph
  const first = original.nodes[0], custom = { ...original.nodes[1], id: 'author-node', title: '作者 {{x}} <b>原字</b> é 😀', systemTextV1: undefined }
  const graph = { ...original, nodes: [first, custom] }
  const copied = copyAuthoringSubgraph(graph, new Set([first.id, custom.id]), undefined, { locale: 'de' })
  const copies = copied.graph.nodes.filter(node => copied.copiedNodeIds.includes(node.id))
  for (const locale of SUPPORTED_LOCALES) {
    const native = authoringNodeTitleV1(copies[0], locale)
    expect(native).toBe(nodeDefaultsTranslator(locale)('copyTitle', { title: authoringNodeTitleV1(first, locale) }))
    expect(authoringNodeTitleV1(copies[1], locale)).toBe(nodeDefaultsTranslator(locale)('copyTitle', { title: custom.title }))
    expect(authoringNodeTitleV1(copies[1], locale)).toContain(custom.title)
    const grouped = groupAuthoringNodes(graph, new Set([first.id]), undefined, { locale })
    const group = grouped.groups![grouped.groups!.length - 1]
    expect(authoringSystemTextValueV1(group.title, group.systemTextV1, locale)).toBe(nodeDefaultsTranslator(locale)('groupGeneric'))
  }
  const repeated = copyAuthoringSubgraph(copied.graph, new Set([copies[0].id]), undefined, { locale: 'it' })
  expect(authoringNodeTitleV1(repeated.graph.nodes.find(node => node.id === repeated.copiedNodeIds[0])!, 'fr')).toBe(nodeDefaultsTranslator('fr')('copyTitle', { title: authoringNodeTitleV1(copies[0], 'fr') }))
  const authorGroup = groupAuthoringNodes(graph, new Set([first.id]), '节点分组', { locale: 'fr' }).groups!.slice(-1)[0]
  expect(authorGroup.title).toBe('节点分组'); expect(authorGroup.systemTextV1).toBeUndefined()
  expect(original.nodes[0].title).toBe(first.title)
})

it.each(SUPPORTED_LOCALES)('%s keeps 64 consecutive copies portable and translatable without growing provenance depth', locale => {
  const original = buildAuthoringCreationChainGraph({ locale: 'en' }).graph
  for (const root of [original.nodes[0], { ...original.nodes[0], title: '作者 {{title}} <i>é</i> é 😀', systemTextV1: undefined }]) {
    let graph = { ...original, nodes: [structuredClone(root)], edges: [], groups: [] } as AuthoringNodeGraph
    let current = graph.nodes[0]
    const originalBytes = JSON.stringify(current)
    for (let index = 1; index <= 64; index++) {
      const copied = copyAuthoringSubgraph(graph, new Set([current.id]), undefined, { locale: SUPPORTED_LOCALES[index % SUPPORTED_LOCALES.length] })
      graph = parseAuthoringGraph(safeAuthoringGraphJson(JSON.stringify(copied.graph)))
      current = graph.nodes.find(node => node.id === copied.copiedNodeIds[0])!
      expect(current.systemTextV1!.title!.repeatCount).toBe(index === 1 ? undefined : index)
      expect(current.systemTextV1!.title!.params!.title).toBe(root.title)
      expect(current.systemTextV1!.title!.argumentRefs?.title).toEqual(root.systemTextV1?.title)
    }
    let expected = authoringNodeTitleV1(root, locale)
    for (let index = 0; index < 64; index++) expected = nodeDefaultsTranslator(locale)('copyTitle', { title: expected })
    expect(authoringNodeTitleV1(current, locale)).toBe(expected)
    expect(JSON.stringify(graph.nodes[0])).toBe(originalBytes)
    expect(parseAuthoringGraph(safeAuthoringGraphJson(JSON.stringify(graph)))).toEqual(graph)
  }
})

it('flattens a valid sixteen-level legacy copy without accepting the old invalid seventeenth-level representation', () => {
  const graph = buildAuthoringCreationChainGraph({ locale: 'en' }).graph
  // Independent pre-fix recipe from 9fbb22a86: every copy nested the previous
  // source reference. Keep this counterexample, rather than raising the limit.
  const oldCopy = (node: AuthoringNodeInstance, locale: typeof SUPPORTED_LOCALES[number]): AuthoringNodeInstance => {
    const title = nodeDefaultsTranslator(locale)('copyTitle', { title: authoringNodeTitleV1(node, locale) })
    return { ...node, title, systemTextV1: { ...node.systemTextV1, version: 1, title: {
      version: 1, domain: 'node-defaults', key: 'copyTitle', locale,
      sourceHash: messageCatalogSourceHash(nodeDefaultsTranslator('zh-CN')('copyTitle', { title: '{title}' })),
      valueHash: messageCatalogSourceHash(title), params: { title: node.title },
      argumentRefs: { title: node.systemTextV1!.title! },
    } } }
  }
  let node = graph.nodes[0]
  for (let index = 0; index < 16; index++) node = oldCopy(node, SUPPORTED_LOCALES[index % SUPPORTED_LOCALES.length])
  expect(() => parseAuthoringGraph(safeAuthoringGraphJson(JSON.stringify({ ...graph, nodes: [node], edges: [], groups: [] })))).not.toThrow()
  const invalid = oldCopy(node, 'en')
  expect(() => parseAuthoringGraph(safeAuthoringGraphJson(JSON.stringify({ ...graph, nodes: [invalid], edges: [], groups: [] })))).toThrow('I18N_NODE_SYSTEM_TEXT_INVALID')
  const copied = { ...node, ...copiedAuthoringNodeTitleV1(node, 'fr') }
  expect(copied.systemTextV1.title!.repeatCount).toBe(17)
  expect(() => parseAuthoringGraph(safeAuthoringGraphJson(JSON.stringify({ ...graph, nodes: [copied], edges: [], groups: [] })))).not.toThrow()
  for (const locale of SUPPORTED_LOCALES) expect(authoringNodeTitleV1(copied, locale))
    .toBe(nodeDefaultsTranslator(locale)('copyTitle', { title: authoringNodeTitleV1(node, locale) }))
})

it('rejects invalid repetition controls and bounds forged counts by the supplied title before rendering or copying', () => {
  const node = buildAuthoringCreationChainGraph({ locale: 'en' }).graph.nodes[0]
  const copy = { ...node, ...copiedAuthoringNodeTitleV1(node, 'en') }
  for (const value of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1, '2', null, true]) {
    const malformed = structuredClone(copy.systemTextV1) as unknown as { title: Record<string, unknown> }
    malformed.title.repeatCount = value
    expect(() => parseAuthoringNodeSystemTextV1(malformed)).toThrow('I18N_NODE_SYSTEM_TEXT_INVALID')
  }
  const wrongKey = structuredClone(node.systemTextV1!)
  wrongKey.title!.repeatCount = 2
  expect(() => parseAuthoringNodeSystemTextV1(wrongKey)).toThrow('I18N_NODE_SYSTEM_TEXT_INVALID')
  const forged = structuredClone(copy)
  forged.systemTextV1.title!.repeatCount = Number.MAX_SAFE_INTEGER
  for (const locale of SUPPORTED_LOCALES) expect(() => authoringNodeTitleV1(forged, locale)).toThrow(NodeDefaultTextErrorV1)
  expect(() => copiedAuthoringNodeTitleV1(forged, 'fr')).toThrow(NodeDefaultTextErrorV1)
})

it('does not unwrap an author title merely because a forged copy reference supplies its value digest', () => {
  const node = buildAuthoringCreationChainGraph({ locale: 'en' }).graph.nodes[0]
  const copy = { ...node, ...copiedAuthoringNodeTitleV1(node, 'en') }
  copy.title = '作者尚未同意的标题 {{x}} <b>原文</b>'
  copy.systemTextV1.title!.valueHash = messageCatalogSourceHash(copy.title)
  for (const locale of SUPPORTED_LOCALES) {
    const next = { ...copy, ...copiedAuthoringNodeTitleV1(copy, locale) }
    expect(authoringNodeTitleV1(next, locale)).toBe(nodeDefaultsTranslator(locale)('copyTitle', { title: copy.title }))
    expect(next.systemTextV1.title!.params!.title).toBe(copy.title)
  }
})

it('rejects malformed provenance and changed frozen resources before returning a translated default', () => {
  const graph = buildAuthoringCreationChainGraph({ locale: 'en' }).graph, node = graph.nodes[0]
  const bad = structuredClone(node); bad.systemTextV1!.title!.sourceHash = '0'.repeat(64)
  expect(() => authoringNodeTitleV1(bad, 'fr')).toThrow(NodeDefaultTextErrorV1)
  for (const value of [null, [], { version: 2 }, { ...node.systemTextV1, unknown: true }, { version: 1, config: { secret: node.systemTextV1!.title } },
    { version: 1, config: { request: node.systemTextV1!.title } }]) expect(() => parseAuthoringNodeSystemTextV1(value)).toThrow('I18N_NODE_SYSTEM_TEXT_INVALID')
  const broken = structuredClone(graph); broken.nodes[0].systemTextV1 = { version: 2 } as never
  expect(() => parseAuthoringGraph(JSON.stringify(broken))).toThrow('I18N_NODE_SYSTEM_TEXT_INVALID')
  const missingRequest = structuredClone(graph); const detail = missingRequest.nodes.find(node => node.templateId === 'outline.plan')!
  delete detail.config.request
  expect(() => parseAuthoringGraph(JSON.stringify(missingRequest))).toThrow('I18N_NODE_SYSTEM_TEXT_INVALID')
  for (const locale of SUPPORTED_LOCALES) {
    const language = captureNodeSystemTextLanguageV1(locale)
    expect(() => assertNodeSystemTextLanguageCurrentV1(language)).not.toThrow()
    expect(() => assertNodeSystemTextLanguageCurrentV1({ ...language, resourceVersion: '0'.repeat(64) })).toThrow(NodeDefaultTextErrorV1)
    expect(parseAuthoringExecutionPlan(JSON.stringify({ version: 1, graphHash: 'original', orderedNodeIds: [], completedNodeIds: [], pendingNodeIds: [], systemTextLanguage: { ...language, locale: 'unknown' } }))).toBeNull()
  }
  expect(AUTHORING_NODE_BY_ID.get(node.templateId)!.label).toBe(buildAuthoringCreationChainGraph().graph.nodes[0].title)
})


it('keeps all omitted-locale APIs byte-compatible with independently compiled original builder snapshots', () => {
  const fixture = JSON.parse(readFileSync('tests/fixtures/i18n/node-defaults-legacy-v1.json', 'utf8')) as {
    sha256: string; official: Array<{ id: AuthoringOfficialTemplateId; graph: AuthoringNodeGraph }>; creationChain: AuthoringNodeGraph;
  }
  expect(createHash('sha256').update(JSON.stringify({ official: fixture.official, creationChain: fixture.creationChain })).digest('hex')).toBe(fixture.sha256)
  const normalize = (graph: AuthoringNodeGraph) => ({ ...graph, edges: graph.edges.map((edge, index) => ({ ...edge, id: 'edge-' + index })) })
  for (const original of fixture.official) expect(normalize(buildOfficialAuthoringTemplate(original.id))).toEqual(original.graph)
  expect(normalize(buildAuthoringCreationChainGraph().graph)).toEqual(fixture.creationChain)
})
