import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/history-analysis-legacy-v1.json'
import laterCapture from '../fixtures/i18n/narrative-template-resources-v1.json'
import { buildHistoryAgentMessagesV1, buildHistoryAIMessages, buildHistoryManualContext, parseHistoryAgentResultStrictV1, readHistoryAgentPromptTemplateSnapshotV1, type HistoryAITarget } from '../../src/lib/history/ai-plan'
import { formatHistoryAgentBaselineV1, type HistoryAgentBaselineV1 } from '../../src/lib/history/agent-baseline'
import { prepareHistoryAnalysisLocale, historyAnalysisTranslator } from '../../src/i18n/history-analysis'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { nativeHistoryAnalysisResult } from '../helpers/history-analysis-i18n'
import type { PromptTemplate } from '../../src/lib/types'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import { historyAnalysisYear, translateHistoryAnalysisSource } from '../../src/i18n/history-analysis-source'
import { formatHistoricalYear } from '../../src/lib/history/year'
import { HISTORY_ANALYSIS_CATALOGS } from '../../src/i18n/history-analysis-catalogs'
import { HISTORICAL_ERA_LABELS, KEYWORD_CATEGORY_LABELS } from '../../src/lib/types/history'
import { historyAnalysisEra, historyAnalysisCategory } from '../../src/i18n/history-analysis-source'

prepareLanguageSwitches(['fr'])

const resources = { en, fr, de, it: itLocale, es }
function ownedInstructionLiterals(text: string) {
  const file = ts.createSourceFile('history-analysis.ts', text, ts.ScriptTarget.Latest, true), found: string[] = []
  const walk = (node: ts.Node) => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node))
      && /\p{Script=Han}|[a-z]{2,}[\t ]+[a-z]{2,}/iu.test(node.text)) found.push(node.text)
    ts.forEachChild(node, walk)
  }
  walk(file); return found
}
it('keeps maintained full planning instructions and baseline formatter literals in six-language resources, rejecting newly added English as well as Chinese', () => {
  expect(ownedInstructionLiterals(readFileSync('src/lib/history/ai-plan.ts', 'utf8'))).toEqual([])
  const baseline = readFileSync('src/lib/history/agent-baseline.ts', 'utf8')
  expect(ownedInstructionLiterals(baseline.slice(baseline.indexOf('function eventMeta('), baseline.indexOf('export async function readHistoryAgentBaselineContextV1')))).toEqual([])
  for (const sample of ['const label="新增说明"', 'const instruction="Return the result"', 'const text=`New ${value} instructions here`']) expect(ownedInstructionLiterals(sample).length).toBeGreaterThan(0)
  expect(ownedInstructionLiterals('const mode="consult"; const key="protocolConsult"; const task="history.consult"; t(key, { value: authorText })')).toEqual([])
})
it('retains legacy year representations including unknown, zero, BCE and invalid historic numbers without changing the numeric parser', () => {
  for (const year of [null, 0, -0, -221, 712, 0.25, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) expect(historyAnalysisYear(year, translateHistoryAnalysisSource)).toBe(formatHistoricalYear(year))
})
it('keeps canonical enum source identities complete while preserving custom author era/category strings literally', () => {
  expect(Object.keys(HISTORY_ANALYSIS_CATALOGS['zh-CN']).filter(key => key.startsWith('era_'))).toHaveLength(Object.keys(HISTORICAL_ERA_LABELS).length)
  expect(Object.keys(HISTORY_ANALYSIS_CATALOGS['zh-CN']).filter(key => key.startsWith('category_'))).toHaveLength(Object.keys(KEYWORD_CATEGORY_LABELS).length)
  for (const [value, label] of Object.entries(HISTORICAL_ERA_LABELS)) expect(historyAnalysisEra(value, translateHistoryAnalysisSource)).toBe(label)
  for (const [value, label] of Object.entries(KEYWORD_CATEGORY_LABELS)) expect(historyAnalysisCategory(value, translateHistoryAnalysisSource)).toBe(label)
  for (const value of ['作者时期 {{literal}}', '__proto__', 'constructor', 'category_technology']) {
    expect(historyAnalysisEra(value, translateHistoryAnalysisSource)).toBe(value)
    expect(historyAnalysisCategory(value, translateHistoryAnalysisSource)).toBe(value)
  }
})
beforeEach(() => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_HISTORY_ANALYSIS_INSTRUCTIONS') })) })
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
it.each(gold.rows)('$mode/$kind/$variant retains independently captured complete old source packets, not reconstructed expected strings', row => {
  const mode = row.mode as 'consult' | 'storm', baseline = row.baseline as HistoryAgentBaselineV1, template = row.template as PromptTemplate
  setLang('fr')
  expect(formatHistoryAgentBaselineV1(baseline)).toBe(row.registeredContext)
  expect(readHistoryAgentPromptTemplateSnapshotV1(mode, template)).toEqual(row.templateSnapshot)
  expect(buildHistoryManualContext(baseline.history!.overview, baseline.history!.eraSystem)).toBe(row.manual)
  expect(buildHistoryAIMessages({ mode, target: baseline.target as unknown as HistoryAITarget, worldContext: row.registeredContext, template })).toEqual(row.helperMessages)
  expect(buildHistoryAgentMessagesV1({ mode, registeredContext: row.registeredContext, template })).toEqual(row.registeredMessages)
})
it('retains captured history assets and prior translations while the complete library grows', async () => {
  const ids = gold.templates.map(row => row.template.assetId)
  // The earlier receipt has the array hash but no IDs. A later frozen capture
  // lists that original prefix independently of today's catalogue additions.
  const previousIds = laterCapture.previousResources.catalog.assetIds.slice(0, gold.previousEntryArrays.catalog.count)
  for (const [locale, resource] of Object.entries({ catalog, ...resources })) {
    const old = Object.entries(resource.entries).filter(([id]) => previousIds.includes(id))
    const previous = gold.previousEntryArrays[locale as keyof typeof gold.previousEntryArrays]
    expect(old).toHaveLength(previous.count); expect(createHash('sha256').update(JSON.stringify(old)).digest('hex')).toBe(previous.sha256)
    expect(Object.keys(resource.entries)).toEqual(expect.arrayContaining([...previousIds, ...ids]))
  }
  for (const row of gold.templates) {
    const seed = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === row.template.assetId)!
    expect(seed).toEqual(row.template); expect(await builtinPromptContentHash(seed)).toBe(row.sourceHash)
    for (const [locale, resource] of Object.entries(resources)) {
      const entry = parsePromptResource(resource, catalog, locale).entries[seed.assetId]
      expect(() => assertPromptTranslation(seed, entry, row.sourceHash)).not.toThrow()
      expect(entry.template.systemPrompt).not.toMatch(/\p{Script=Han}/u)
      expect(entry.template.systemPrompt.length).toBeGreaterThan(2500)
      expect(entry.template.userPromptTemplate.match(/{{[\s\S]*?}}/g)).toEqual(seed.userPromptTemplate.match(/{{[\s\S]*?}}/g))
    }
  }
})
it.each(SUPPORTED_LOCALES)('%s renders full metadata, original author leaves, empty/custom variants and complete template controls without hidden Chinese wrappers', async locale => {
  await Promise.all([prepareHistoryAnalysisLocale(locale), prepareBuiltinPromptLocale(locale)])
  const t = historyAnalysisTranslator(locale)
  for (const row of gold.rows) {
    const baseline = structuredClone(row.baseline) as HistoryAgentBaselineV1, before = structuredClone(baseline), mode = row.mode as 'consult' | 'storm'
    const text = formatHistoryAgentBaselineV1(baseline, t), template = resolveBuiltinPrompt(row.template as PromptTemplate, locale)
    const messages = buildHistoryAgentMessagesV1({ mode, registeredContext: text, template: row.template as PromptTemplate, locale })
    const helper = buildHistoryAIMessages({ mode, target: baseline.target as unknown as HistoryAITarget, worldContext: text, template: row.template as PromptTemplate, locale })
    expect(messages[0].content).toBe(template.systemPrompt + t(mode === 'consult' ? 'protocolConsult' : 'protocolStorm'))
    expect(messages.filter(message => message.role === 'system')).toHaveLength(1)
    expect(messages.map(message => message.content).join('\n').split(t('baselineHeading'))).toHaveLength(2)
    const originals = [baseline.history?.overview, baseline.history?.eraSystem, baseline.target.item.description, baseline.target.item.conceptNote, baseline.target.item[mode === 'consult' ? 'consultPrompt' : 'stormPrompt']].filter(Boolean) as string[]
    for (const original of originals) expect(text).toContain(original)
    const strings = (value: unknown): string[] => typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(strings) : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []
    let owned = [...messages, ...helper].map(message => message.content).join('\n')
    for (const original of strings(baseline).sort((a,b) => b.length-a.length)) if (original) owned = owned.split(original).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    for (const index of [1, 2, 3, 4]) expect(messages[0].content).toContain(t(`${mode}Heading${index}` as 'consultHeading1'))
    expect(baseline).toEqual(before)
    const authored = { ...row.template, scope: 'user' as const, systemPrompt: 'Original author rules 原文 {{literal}}' } as PromptTemplate
    expect(resolveBuiltinPrompt(authored, locale)).toBe(authored)
    const exchange = encodePromptTemplateExchange([authored]), decoded = decodePromptTemplateExchange(exchange)[0]
    expect(decoded.systemPrompt).toBe(authored.systemPrompt)
  }
})
it.each(SUPPORTED_LOCALES)('%s applies its own exact ordered title protocol and refuses fenced, missing, reordered, cross-language, short and oversized results', async locale => {
  await prepareHistoryAnalysisLocale(locale)
  const t = historyAnalysisTranslator(locale)
  for (const mode of ['consult', 'storm'] as const) {
    const raw = nativeHistoryAnalysisResult(mode, locale)
    expect(parseHistoryAgentResultStrictV1(mode, '  ' + raw + '\n', locale)).toBe(raw)
    for (const bad of ['```md\n' + raw + '\n```', 'short', 'x'.repeat(20_001), raw.replace(t(`${mode}Heading2`), 'MISSING'), raw.split('\n\n').reverse().join('\n\n')]) expect(() => parseHistoryAgentResultStrictV1(mode, bad, locale)).toThrow()
    if (locale !== 'zh-CN') expect(() => parseHistoryAgentResultStrictV1(mode, raw)).toThrow()
  }
})
