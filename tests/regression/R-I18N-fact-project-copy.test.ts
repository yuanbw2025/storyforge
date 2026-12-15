import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { factPredicateLabel } from '../../src/i18n/fact-predicate-copy'
import { FACT_PREDICATE_REGISTRY } from '../../src/lib/registry/fact-predicate-registry'
import { buildFactExtractPrompt, parseFactExtractResult } from '../../src/lib/ai/adapters/fact-extract-adapter'
import { exportFactMemoryMarkdown } from '../../src/lib/fact-ledger/human-readable-io'
import { db } from '../../src/lib/db/schema'
import type { WorkspaceScope } from '../../src/lib/types'

const { resolveReadScope, readRows } = vi.hoisted(() => ({ resolveReadScope: vi.fn(), readRows: vi.fn() }))
vi.mock('../../src/lib/workspace/scope', async original => ({ ...await original<typeof import('../../src/lib/workspace/scope')>(), resolveReadScopeLike: resolveReadScope, readOwnedRows: readRows }))
const previousUrl = location.href, registry = JSON.stringify(FACT_PREDICATE_REGISTRY)
beforeAll(() => { history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
afterEach(async () => { vi.restoreAllMocks(); await changeLanguage('zh-CN') })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', previousUrl); expect(JSON.stringify(FACT_PREDICATE_REGISTRY)).toBe(registry) })

it('builds the complete English fact instruction with stable schema/enum identities and exact arbitrary-language chapter content', async () => {
  await changeLanguage('en')
  const args = { chapterTitle: '作者标题 français {p0} 😀', chapterContent: '林飞在洛阳。Aïcha est à Paris. e\u0301 {keep}' }, original = JSON.stringify(args)
  const messages = buildFactExtractPrompt(args), system = messages[0].content
  expect(messages.map(m => m.role)).toEqual(['system', 'user'])
  expect(system).toContain('JSON'); expect(system).not.toMatch(/\p{Script=Han}/u)
  for (const spec of FACT_PREDICATE_REGISTRY) { expect(system).toContain(spec.key); expect(system).toContain(factPredicateLabel(spec.key, 'en')); for (const value of spec.enums ?? []) expect(system).toContain(value) }
  const schema = JSON.parse(system.match(/\{"facts":\[\{[^\n]+?\}\]\}/)![0]) as { facts: Record<string, string>[] }
  expect(Object.keys(schema.facts[0])).toEqual(['subject', 'predicate', 'value', 'object', 'quote'])
  expect(messages[1].content).toContain(args.chapterTitle); expect(messages[1].content).toContain(args.chapterContent)
  const raw = JSON.stringify({ facts: [{ subject: '林飞', predicate: 'location', value: '洛阳', quote: '林飞在洛阳' }] })
  expect(parseFactExtractResult({ raw, chapterContent: args.chapterContent })).toEqual([{ subjectName: '林飞', predicate: 'location', factKind: 'state', value: '洛阳', sourceQuote: '林飞在洛阳' }])
  expect(JSON.stringify(args)).toBe(original)
})

it('reads every registered caption in all six languages and preserves unknown IDs without changing canonical definitions', async () => {
  const custom = '作者自定义 predicate {keep} français 😀'
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale)
    for (const spec of FACT_PREDICATE_REGISTRY) {
      const label = factPredicateLabel(spec.key, locale)
      expect(label.length).toBeGreaterThan(0)
      if (locale === 'zh-CN') expect(label).toBe(spec.label); else expect(label).not.toMatch(/\p{Script=Han}/u)
    }
    expect(factPredicateLabel(custom, locale)).toBe(custom)
  }
})

it('exports once in the language captured before asynchronous reads and preserves all original fact/summary text', async () => {
  await changeLanguage('en')
  const copy = getProjectCopy(), title = '作者名字 français 中文 😀', body = '作品内容 English 中文 {keep}'
  let release!: (scope: WorkspaceScope) => void
  resolveReadScope.mockImplementationOnce(() => new Promise<WorkspaceScope>(resolve => { release = resolve }))
  vi.spyOn(db.projects, 'get').mockResolvedValue({ name: title } as never)
  const rows = { temporalFacts: [{ id: 17, status: 'confirmed', subjectName: title, predicate: 'location', value: body, factKind: 'state', sourceType: 'chapter', sourceChapterId: 3, validFromChapterId: null, validToChapterId: null, sourceQuote: body }], narrativeSummaryNodes: [{ status: 'verified', level: 'book', title, summary: body, sourceChapterId: 3, sourceOutlineNodeId: 4 }] }, original = JSON.stringify(rows)
  readRows.mockImplementation(async (_scope, table: keyof typeof rows) => rows[table])
  const exporting = exportFactMemoryMarkdown(1)
  await changeLanguage('de')
  release({ projectId: 1, worldId: 2, workId: 3 })
  const markdown = await exporting
  expect(markdown).toContain(copy.text('/source_0a23565e61faea830cefbac4'))
  expect(markdown).toContain(copy.text('/source_512217bd14fbbec50db19083'))
  expect(markdown).toContain(factPredicateLabel('location', 'en'))
  expect(markdown).toContain(copy.text('/source_ec2fa2f9f5a9f74e488067b5'))
  expect(markdown).toContain(copy.text('/source_fe985eafa4a9bcbf484c3d1e'))
  expect(markdown).toContain(title); expect(markdown).toContain(body)
  expect(readRows).toHaveBeenCalledTimes(2); expect(resolveReadScope).toHaveBeenCalledOnce(); expect(JSON.stringify(rows)).toBe(original)
})
