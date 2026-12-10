import { afterEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { buildContextCompressionMessagesV1, createAgentContextCompressionSessionV1, extractContextCompressionAnchorsV1 } from '../../src/lib/agent/context-compression'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { estimateTokens } from '../../src/lib/ai/context-budget'
import type { ChatMessage } from '../../src/lib/types'

const author = 'Author 原文 {keep} 😀', originalUrl = location.href
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); setLang('zh-CN'); history.replaceState(null, '', originalUrl) })

it('reads the complete compression messages in six languages while preserving the original no-locale protocol and author parameters', async () => {
  const input = { sourceKey: 'worldview', sourceLabel: 'World source', sourceText: author, authorRequest: author,
    summaryTargetTokens: 512, anchors: [{ id: 'A1', kind: 'constraint' as const, quote: author }], priorFailure: 'compression-anchor-coverage-incomplete' }
  const original = buildContextCompressionMessagesV1(input), systems = []
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const native = buildContextCompressionMessagesV1({ ...input, locale })
    expect(native[1].content).toContain(author); expect(native[1].content).toContain(JSON.stringify(input.anchors))
    expect(native[1].content).toContain(input.priorFailure); expect(native[0].content).toContain('512')
    expect(native[0].content).toContain('coveredAnchorIds'); expect(native[0].content).toContain('evidenceQuotes')
    if (locale === 'zh-CN') expect(native).toEqual(original)
    else expect(native.map(m => m.content).join('\n').split(author).join('')).not.toMatch(/\p{Script=Han}/u)
    systems.push(native[0].content)
  }
  expect(new Set(systems).size).toBe(6); expect(input.sourceText).toBe(author)
})

it('captures one English compression session across UI changes and keeps verbatim anchors, bounded repair and original input', async () => {
  history.replaceState(null, '', '/?i18nPreview=1')
  await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
  const content = `规则：必须保留 ${author}。\n${'Background material. '.repeat(1200)}`
  const targetTokens = 900, anchors = extractContextCompressionAnchorsV1({ content, targetTokens })
  const budget = new AgentTeamBudgetTracker('balanced'), reserve = vi.spyOn(budget, 'reserveCall'), calls: ChatMessage[][] = []
  const policy = { ...getAgentSkillV1('world-origin.worldview-field', 'world-origin').contextCompression, maxAttemptsPerSource: 2 }
  const session = createAgentContextCompressionSessionV1({ policy, config: { provider: 'openai', model: 'fixture',
    apiKey: 'fixture', baseUrl: 'https://example.invalid/v1', temperature: 0.1, maxTokens: 4000 },
    projectId: 1, authorRequest: author, routingCategory: 'agent.world-origin', runtime: { budget, requiredFutureModelCalls: 1,
      complete: async messages => {
        calls.push(structuredClone(messages))
        if (calls.length === 1) { await changeLanguage('de'); return 'NOT_JSON' }
        return JSON.stringify({ version: 1, summary: 'Keep the original rule and every source quote intact.',
          coveredAnchorIds: anchors.map(a => a.id), evidenceQuotes: anchors.map(a => ({ anchorId: a.id, quote: a.quote })) })
      } } })
  await changeLanguage('fr')
  const source = { source: { key: 'worldview', label: 'World source', layer: 'L2' as const, budgetTokens: 8000, protectedFromTrim: false },
    content, originalTokens: estimateTokens(content), sourceBudgetTokens: targetTokens, inputBudgetTokens: 8000 }
  const before = structuredClone(source), result = await session.sourceTransformer(source)
  expect(result).toMatchObject({ delivery: 'compressed', compression: { outcome: 'verified', attempts: 2 } })
  expect(calls).toHaveLength(2); expect(calls[0][0].content).toBe(calls[1][0].content)
  expect(calls[0][0].content).not.toMatch(/\p{Script=Han}/u)
  for (const messages of calls) expect(messages[1].content).toContain(content)
  expect(calls[1][1].content).toContain('compression-json-missing')
  for (const anchor of anchors) expect(result!.content).toContain(anchor.quote)
  expect(result!.content!.split('\n')[0]).not.toMatch(/\p{Script=Han}/u)
  expect(source).toEqual(before); expect(reserve.mock.calls.every(([call]) => !/\p{Script=Han}/u.test(call.label))).toBe(true)
  expect(session.attemptedSourceKeys()).toEqual(['worldview'])
  expect(await session.sourceTransformer(source)).toBeUndefined(); expect(fetch).not.toHaveBeenCalled()
})
