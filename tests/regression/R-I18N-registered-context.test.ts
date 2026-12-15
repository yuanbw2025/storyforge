import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { createRegisteredContextLocaleService, prepareRegisteredContextLocale, registeredContextTranslator, REGISTERED_CONTEXT_SOURCE_HASH } from '../../src/i18n/registered-context'
import { REGISTERED_CONTEXT_CATALOGS } from '../../src/i18n/registered-context-catalogs'
import { translateRegisteredContextSource } from '../../src/i18n/registered-context-source'
import manifest from '../../src/i18n/catalog-source-hashes.json'
import legacy from '../fixtures/i18n/registered-context-legacy-v1.json'
import { formatHeldItemsContext } from '../../src/lib/consistency/held-items'
import { formatCharacterKnowledgeContext } from '../../src/lib/knowledge-ledger/knowledge-ledger'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import type { ConsistencyAuditSourceReadV1 } from '../../src/lib/registry/types'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { db } from '../../src/lib/db/schema'
import { runConsistencyAgent } from '../../src/lib/agent/consistency-agent'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'

const subset = { version: 1, catalogs: { 'domain:registered-context': manifest.catalogs['domain:registered-context'] } }
function renderLegacy(row: typeof legacy.cases[number], t = translateRegisteredContextSource) {
  return row.kind === 'held'
    ? formatHeldItemsContext(row.input as unknown as Parameters<typeof formatHeldItemsContext>[0], t)
    : formatCharacterKnowledgeContext(row.input as unknown as Parameters<typeof formatCharacterKnowledgeContext>[0], t)
}
beforeEach(async () => {
  vi.stubEnv('DEV', false); window.history.replaceState(null, '', '/')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  await db.delete(); await db.open()
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN')
  window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals()
})

describe('I18N · registered source wrappers and immutable author text', () => {
  it.each(legacy.cases.map((row, index) => ({ row, index })))('preserves actual pre-migration Chinese renderer $index byte for byte', async ({ row }) => {
    expect(renderLegacy(row)).toBe(row.output)
    expect(await hashCanonicalValue(renderLegacy(row))).toBe(row.hash)
    await prepareRegisteredContextLocale('zh-CN')
    expect(renderLegacy(row, registeredContextTranslator('zh-CN'))).toBe(row.output)
  })
  it.each(SUPPORTED_LOCALES)('%s translates both projections without rewriting names, braces, quotes or stored propositions', async locale => {
    await prepareRegisteredContextLocale(locale)
    const t = registeredContextTranslator(locale)
    for (const row of legacy.cases) {
      const before = JSON.stringify(row.input), text = renderLegacy(row, t)
      expect(JSON.stringify(row.input)).toBe(before)
      for (const value of row.input) {
        for (const key of ['itemName', 'heldByName', 'characterName', 'knowledgeKey', 'statement', 'belief'] as const) {
          const original = (value as Record<string, unknown>)[key]
          if (typeof original === 'string' && original) expect(text).toContain(original)
        }
      }
      let owned = text
      for (const original of ['钥匙 {item}', '林舟', '旧章 😀', '原文 {statement}', '真正命题', '保留信念']) owned = owned.split(original).join('')
      if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    }
    const item = { itemName: '<tag>{quantity}</tag>', quantity: 1234.5, heldByName: 'é 😀', characterId: null, evidence: [] }
    expect(formatHeldItemsContext([item], t)).toContain('<tag>{quantity}</tag> ×1234.5')
    expect(formatHeldItemsContext([item], t)).toContain(t('unboundChapter'))
  })
  it('keeps the existing projection limits and does not import mutable preferences into shared formatters', () => {
    const held = { itemName: 'Token', quantity: 1, heldByName: '', characterId: null, evidence: [] }
    const known = { characterName: 'Alice', characterId: null, knowledgeKey: 'key', statement: 'Statement', state: 'known' as const, belief: null, evidence: [] }
    expect(formatHeldItemsContext(Array.from({ length: 81 }, () => held)).split('\n')).toHaveLength(81)
    expect(formatCharacterKnowledgeContext(Array.from({ length: 121 }, () => known)).split('\n')).toHaveLength(121)
    const source = readFileSync('src/i18n/registered-context-source.ts', 'utf8')
    expect(source).not.toMatch(/getLang|registered-context-catalogs|from ['"]\.\/core/)
  })

  it.each(SUPPORTED_LOCALES)('%s assembles exact localized registered evidence, keeps canonical scope and offsets, and performs no DB writes', async locale => {
    const { scope } = await seedCurrentWorkspace('Synthetic context', { genres: ['realism'] })
    const createChapter = async (order: number) => {
      const outlineNodeId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, parentId: null, type: 'chapter', title: 'Chapter '+order, summary: '', order, createdAt: 1, updatedAt: 1 }, { owner: 'work' }))
      const chapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId, title: 'Chapter '+order, content: '<p>Original.</p>', wordCount: 9, status: 'draft', order: 100-order, notes: '', createdAt: 1, updatedAt: 1 }, { owner: 'work' }))
      return { chapterId, outlineNodeId }
    }
    const prior = await createChapter(0), current = await createChapter(1)
    const addItem = (action: 'gain' | 'consume', quantity: number, chapterId: number, itemName = 'Token') => db.itemLedger.add(stampNewRecord(scope, 'itemLedger', { projectId: scope.projectId, itemName, heldByName: 'Alice', characterId: null, action, quantity, chapterId, note: 'Exact note {quantity} 😀', createdAt: quantity }, { owner: 'work' }))
    const gainId = await addItem('gain', 3, prior.chapterId), consumeId = await addItem('consume', 1, prior.chapterId)
    await addItem('gain', 99, current.chapterId, 'CURRENT_NOT_PRIOR')
    await db.knowledgeLedger.add(stampNewRecord(scope, 'knowledgeLedger', { projectId: scope.projectId, worldGroupId: null, characterId: null, characterName: 'Alice', knowledgeKey: 'token-key', statement: 'Tokens open the gate.', action: 'mislearn', belief: '', sourceType: 'chapter', sourceChapterId: prior.chapterId, status: 'confirmed', createdAt: 1, updatedAt: 1 }, { owner: 'work' }))
    const other = await seedCurrentWorkspace('Other work', { genres: ['realism'] })
    await db.itemLedger.add(stampNewRecord(other.scope, 'itemLedger', { projectId: other.scope.projectId, itemName: 'FORBIDDEN_OTHER_WORK', heldByName: 'Alice', action: 'gain', quantity: 1, createdAt: 1 }, { owner: 'work' }))
    const snapshot = async () => hashCanonicalValue(await Promise.all([db.itemLedger.toArray(), db.knowledgeLedger.toArray(), db.chapters.toArray(), db.outlineNodes.toArray()]))
    const before = await snapshot(), captures: ConsistencyAuditSourceReadV1[] = []
    const source = CONTEXT_SOURCE_BY_KEY.get('itemLedger')!, originalRead = source.read
    const spy = vi.spyOn(source, 'read').mockImplementation(async input => {
      await changeLanguage(locale === 'fr' ? 'de' : 'fr')
      await Promise.resolve()
      expect(input.locale).toBe(locale)
      return originalRead(input)
    })
    const result = await assembleContext({ locale, projectId: scope.projectId, scope, chapterId: current.chapterId, outlineNodeId: current.outlineNodeId, worldGroupId: null, sourceKeys: ['heldItems', 'itemLedger', 'characterKnowledge'], captureConsistencyAuditSource: value => { captures.push(value) } })
    spy.mockRestore()
    expect(await snapshot()).toBe(before)
    expect(result.included).toEqual(['heldItems', 'itemLedger', 'characterKnowledge'])
    const t = registeredContextTranslator(locale)
    expect(result.text).toContain(t('heldHeading')); expect(result.text).toContain(t('beliefMissing'))
    expect(result.text).toContain(t('ledgerGain')); expect(result.text).toContain(t('ledgerConsume'))
    expect(result.text).toContain('Exact note {quantity} 😀')
    expect(result.text).not.toContain('CURRENT_NOT_PRIOR'); expect(result.text).not.toContain('FORBIDDEN_OTHER_WORK')
    if (locale !== 'zh-CN') expect(JSON.stringify(result.segments)).not.toMatch(/\p{Script=Han}/u)
    const ledger = captures.find(value => value.key === 'itemLedger')!
    expect(ledger.rows.map(row => row.id)).toEqual([gainId, consumeId])
    const segment = result.segments[result.included.indexOf('itemLedger')]
    expect(segment.content).toBe(ledger.content)
    expect(result.sourceEvidence!.find(value => value.key === 'itemLedger')!.sourceHash).toBe(await sha256Text(ledger.content))
    for (const row of ledger.rows) {
      expect(ledger.content.slice(row.start, row.end)).toContain('Token ×')
      expect(ledger.content.slice(row.start, row.end)).not.toContain('[observation#')
    }
    let quoted = ''
    const call = vi.fn(async (messages: { content: string }[]) => {
      const prefix = `[observation#${gainId}] `
      const line = messages[1].content.split('\n').find(value => value.startsWith(prefix))!
      quoted = line.slice(prefix.length)
      expect(quoted).toContain(t('ledgerGain'))
      return JSON.stringify({ findings: [{ category: 'Balance', severity: 'risk', anchorId: 'p1', reason: 'Check the balance.', evidence: [{ sourceType: 'observation', sourceId: gainId, quote: quoted }] }] })
    })
    const candidate = await runConsistencyAgent({ locale, projectId: scope.projectId, scope, chapterId: current.chapterId, outlineNodeId: current.outlineNodeId, worldGroupId: null, chapterTitle: 'Current chapter', chapterContent: 'Original.', mode: 'deep', budget: new AgentTeamBudgetTracker('economy'), call })
    expect(call).toHaveBeenCalledOnce()
    expect(candidate.findings).toHaveLength(1)
    const evidence = candidate.findings[0].evidence[0]
    expect(evidence.quote).toBe(quoted)
    expect(evidence.position).toMatchObject({ sourceKey: 'itemLedger', versionHash: await sha256Text(ledger.content) })
    expect(ledger.content.slice(evidence.position!.start, evidence.position!.end)).toBe(quoted)
    expect(await snapshot()).toBe(before)

  })
})

describe('I18N · registered resource publication and failure', () => {
  it('shares a single load, publishes atomically and never silently returns Chinese', async () => {
    let release!: (value: typeof REGISTERED_CONTEXT_CATALOGS) => void
    const load = vi.fn(() => new Promise<typeof REGISTERED_CONTEXT_CATALOGS>(resolve => { release = resolve }))
    const service = createRegisteredContextLocaleService(REGISTERED_CONTEXT_CATALOGS['zh-CN'], subset, load)
    expect(service.translator('zh-CN')('heldHeading')).toBe(translateRegisteredContextSource('heldHeading'))
    const first = service.prepare('en'), second = service.prepare('fr')
    expect(() => service.translator('en')('heldHeading')).toThrow()
    expect(load).toHaveBeenCalledOnce(); release(REGISTERED_CONTEXT_CATALOGS); await Promise.all([first, second])
    expect(service.translator('fr')('heldHeading')).toBe(REGISTERED_CONTEXT_CATALOGS.fr.heldHeading)
    await service.prepare('de'); expect(load).toHaveBeenCalledOnce()
  })
  it.each(['missing', 'shape', 'Han', 'stale', 'network'] as const)('rejects %s resources without publishing partial translations and can retry', async fault => {
    const broken = structuredClone(REGISTERED_CONTEXT_CATALOGS) as Record<string, Record<string, string>>
    const proof = structuredClone(subset)
    if (fault === 'missing') delete broken.fr
    if (fault === 'shape') broken.de.heldRow = 'Wrong {unknown}'
    if (fault === 'Han') broken.it.heldHeading = '中文残留'
    if (fault === 'stale') proof.catalogs['domain:registered-context'].translationSourceHashes.es = 'a'.repeat(64)
    let fail = true
    const load = vi.fn(async () => {
      if (fail && fault === 'network') throw new Error('SYNTHETIC_LOAD_FAILURE')
      return (fail ? broken : REGISTERED_CONTEXT_CATALOGS) as typeof REGISTERED_CONTEXT_CATALOGS
    })
    const service = createRegisteredContextLocaleService(REGISTERED_CONTEXT_CATALOGS['zh-CN'], proof, load)
    await expect(service.prepare('fr')).rejects.toThrow()
    expect(() => service.translator('fr')('heldHeading')).toThrow()
    expect(service.translator('zh-CN')('heldHeading')).toBe(translateRegisteredContextSource('heldHeading'))
    fail = false
    proof.catalogs['domain:registered-context'].translationSourceHashes.es = REGISTERED_CONTEXT_SOURCE_HASH
    await service.prepare('fr')
    expect(service.translator('fr')('heldHeading')).toBe(REGISTERED_CONTEXT_CATALOGS.fr.heldHeading)
    expect(load).toHaveBeenCalledTimes(2)
  })
  it('rejects unsupported locales before loading or reading a registered source', async () => {
    const load = vi.fn(async () => REGISTERED_CONTEXT_CATALOGS)
    const service = createRegisteredContextLocaleService(REGISTERED_CONTEXT_CATALOGS['zh-CN'], subset, load)
    await expect(service.prepare('unknown' as never)).rejects.toThrow('I18N_UNSUPPORTED_LOCALE')
    expect(() => service.translator('unknown' as never)).toThrow('I18N_UNSUPPORTED_LOCALE')
    expect(load).not.toHaveBeenCalled()
    const source = vi.spyOn(CONTEXT_SOURCE_BY_KEY.get('itemLedger')!, 'read')
    await expect(assembleContext({ projectId: 1, locale: 'unknown' as never, sourceKeys: ['itemLedger'] })).rejects.toThrow('I18N_UNSUPPORTED_LOCALE')
    expect(source).not.toHaveBeenCalled()
  })
})
