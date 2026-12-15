import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { CODEX_GENERATION_CATALOGS, codexGenerationTranslator, prepareCodexGenerationLocale } from '../../src/i18n/codex-generation'
import { CODEX_UI_CATALOGS } from '../../src/i18n/codex-ui'
import { codexPanelErrorText } from '../../src/i18n/codex-panel-ui'
import { captureCodexInstructionLanguageV1, assertCurrentCodexInstructionLanguageV1 } from '../../src/lib/agent/run/codex-instruction-language'
import { CodexExtractionRequestBudgetErrorV1, CodexExtractionRequestChangedErrorV1 } from '../../src/lib/agent/run/codex-extraction-request'
import { buildCodexExtractPromptFromRegisteredContextV1, buildCodexExtractPromptFromRegisteredContextV2, buildCodexEnrichPromptFromRegisteredContextV1 } from '../../src/lib/ai/adapters/structured-extract-adapter'
import { readPendingCodexExtractionCandidateV1, adoptCodexExtractionCandidateV1, generateCodexExtractionCandidateV1, readRecoverableCodexExtractionV1, resumeCodexExtractionCandidateV1 } from '../../src/lib/agent/run/codex-extraction-durable'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import type { ChatMessage, CodexCategory } from '../../src/lib/types'
import requestGold from '../fixtures/i18n/codex-request-legacy-v1.json'
import runGold from '../fixtures/i18n/codex-run-legacy-v1.json'

prepareLanguageSwitches()

beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_CODEX_GENERATION_CONTRACT') }))
  await db.delete(); await db.open()
})
afterEach(async () => {
  expect(fetch).not.toHaveBeenCalled(); await db.delete()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
it('retains pre-edit assembled Chinese V1/V2 instructions exactly even when the current UI preference is foreign', () => {
  setLang('de')
  const input = requestGold.input
  expect(buildCodexExtractPromptFromRegisteredContextV1(input)).toEqual(requestGold.requests.v1)
  expect(buildCodexEnrichPromptFromRegisteredContextV1(input)).toEqual(requestGold.requests.enrich)
  expect(buildCodexExtractPromptFromRegisteredContextV2(input)).toEqual(requestGold.requests.v2)
  expect(buildCodexExtractPromptFromRegisteredContextV2({ ...input, productionPolicy: true, progressContext: 'VERIFIED PROGRESS' })).toEqual(requestGold.requests.production)
})
it.each(SUPPORTED_LOCALES)('%s renders all added extraction contracts with the captured language and complete source material', async locale => {
  await prepareCodexGenerationLocale(locale)
  setLang(locale === 'fr' ? 'de' : 'fr')
  for (const supplementTags of [false, true]) {
    const input = { ...requestGold.input, instructionLocale: locale, supplementTags }
    const variants = [
      buildCodexExtractPromptFromRegisteredContextV1(input), buildCodexEnrichPromptFromRegisteredContextV1(input),
      ...[false, true].flatMap(productionPolicy => [undefined, 'VERIFIED PROGRESS'].map(progressContext =>
        buildCodexExtractPromptFromRegisteredContextV2({ ...input, productionPolicy, progressContext }))),
    ]
    for (const messages of variants) {
      const text = messages.map(message => message.content).join('\n')
      expect(text).toContain('BASELINE BODY')
      expect(text).toContain('fields')
      if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    }
  }
})
it('hashes actual instruction resources independently of display preference and transient UI copy', async () => {
  const original = await captureCodexInstructionLanguageV1('en')
  setLang('fr')
  expect(await captureCodexInstructionLanguageV1('en')).toEqual(original)
  const ui = CODEX_UI_CATALOGS.en.panelTitle
  try {
    CODEX_UI_CATALOGS.en.panelTitle = 'Transient UI change'
    expect(await captureCodexInstructionLanguageV1('en')).toEqual(original)
  } finally { CODEX_UI_CATALOGS.en.panelTitle = ui }
  const instruction = CODEX_GENERATION_CATALOGS.en.productionOutput
  try {
    CODEX_GENERATION_CATALOGS.en.productionOutput += '\nChanged instruction'
    await expect(assertCurrentCodexInstructionLanguageV1(original)).rejects.toThrow('CODEX_INSTRUCTION_RESOURCES_CHANGED')
  } finally { CODEX_GENERATION_CATALOGS.en.productionOutput = instruction }
  await expect(assertCurrentCodexInstructionLanguageV1(original)).resolves.toBeUndefined()
})
it.each(SUPPORTED_LOCALES)('%s shows native budget and configuration failures without changing their legacy error identity', locale => {
  const budget = new CodexExtractionRequestBudgetErrorV1(), changed = new CodexExtractionRequestChangedErrorV1()
  expect(budget.message).toBe('完整词条拆分输入超出本轮冻结预算；已停止，未裁剪或发送。请缩短来源后明确开始新的提取。')
  expect(changed.message).toBe('词条拆分的模型路由或请求配置已变化；请明确开始新的提取，原请求不会重发。')
  expect(codexPanelErrorText(locale, budget, 'extractFailed')).toBe(codexGenerationTranslator(locale)('errorRequestBudget'))
  expect(codexPanelErrorText(locale, changed, 'extractFailed')).toBe(codexGenerationTranslator(locale)('errorRequestChanged'))
})
function decode(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(decode)
  if (value && typeof value === 'object') {
    const row = value as Record<string, unknown>
    if (typeof row.__fixtureBlob === 'string') return new Blob([Uint8Array.from(atob(row.__fixtureBlob), char => char.charCodeAt(0))], { type: String(row.type) })
    if (Array.isArray(row.__fixtureBytes)) return Uint8Array.from(row.__fixtureBytes as number[])
    if (Array.isArray(row.__fixtureBuffer)) return Uint8Array.from(row.__fixtureBuffer as number[]).buffer
    if (typeof row.__fixtureDate === 'string') return new Date(row.__fixtureDate)
    return Object.fromEntries(Object.entries(row).map(([key, item]) => [key, decode(item)]))
  }
  return value
}
it.each(SUPPORTED_LOCALES)('%s restores an actual pre-language V1 checkpoint and adopts it without backfilling language or rewriting old evidence', async locale => {
  const tables = decode(runGold.tables) as Record<string, unknown[]>
  await db.transaction('rw', db.tables, async () => {
    for (const [name, rows] of Object.entries(tables)) await db.table(name).bulkPut(rows)
  })
  setLang(locale)
  const pending = await readPendingCodexExtractionCandidateV1({ scope: runGold.scope, categoryId: runGold.categoryId, worldGroupId: null, operation: 'enrich' })
  expect(pending).not.toBeNull()
  expect(pending!.candidate).toEqual(runGold.candidate)
  expect(Object.prototype.hasOwnProperty.call(pending!.candidate.plan, 'instructionLanguage')).toBe(false)
  const checkpoints = await db.agentRunCheckpoints.toArray()
  const result = await adoptCodexExtractionCandidateV1({ scope: runGold.scope, runId: runGold.runId, selectedIndexes: [0] })
  expect(result.written).toBe(1)
  const entry = (await db.codexEntries.toArray())[0]
  expect(entry.name).toBe('Old crystal'); expect(entry.origin).toBe('ai-created-suggestion')
  expect(JSON.parse(entry.fields).rank).toBe('凡品')
  for (const original of checkpoints) expect(await db.agentRunCheckpoints.get(original.id!)).toEqual(original)
})

it.each(SUPPORTED_LOCALES)('%s resumes only the remaining V1 chunks using the original language after a preference change', async locale => {
  setLang(locale)
  const f = await seedCurrentWorkspace('Frozen V1 instruction language'), now = Date.now()
  const categoryId = await db.codexCategories.add(stampNewRecord<CodexCategory>(f.scope, 'codexCategories', {
    projectId: f.scope.projectId, domain: 'natural', parentId: null, name: 'Minerals', icon: '',
    fieldSchema: '[]', hidden: false, order: 0, createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  await stampCurrentFixtureResourceUidsV1(f.scope.projectId)
  const seen: number[] = [], next = locale === 'fr' ? 'de' : 'fr'
  const validate = (messages: ChatMessage[], index: number) => {
    seen.push(index)
    const text = messages.map(message => message.content).join('\n')
    expect(text).toContain(codexGenerationTranslator(locale)('hardExtract'))
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  }
  await expect(generateCodexExtractionCandidateV1({ scope: f.scope,
    request: { categoryId, worldGroupId: null, supplementTags: false, sourceText: 'A mineral stays beside the harbor. '.repeat(300) },
    runAI: async (messages, index) => { validate(messages, index); setLang(next); return '[]' },
    onDurableBoundary: (boundary, _snapshot, index) => { if (boundary === 'chunk.checkpoint' && index === 0) throw Error('LANGUAGE_CHECKPOINT_INTERRUPT') },
  })).rejects.toThrow('LANGUAGE_CHECKPOINT_INTERRUPT')
  expect(seen).toEqual([0])
  const recovered = await readRecoverableCodexExtractionV1({ scope: f.scope })
  expect(recovered?.safeToResume).toBe(true)
  const resumed = await resumeCodexExtractionCandidateV1({ scope: f.scope, runId: recovered!.snapshot.run.id!,
    runAI: async (messages, index) => { validate(messages, index); return '[]' } })
  expect(seen.length).toBeGreaterThan(1); expect(seen.slice(1)).not.toContain(0)
  expect(resumed.candidate.plan.instructionLanguage).toEqual(await captureCodexInstructionLanguageV1(locale))
  expect(await db.codexEntries.count()).toBe(0)
})

it('keeps every active Codex request builder free of fixed Han instructions outside translated resources', () => {
  const path = 'src/lib/ai/adapters/structured-extract-adapter.ts'
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
  const names = new Set(['buildCodexExtractPrompt', 'buildCodexExtractPromptFromRegisteredContextV1',
    'buildCodexEnrichPromptFromRegisteredContextV1', 'buildCodexExtractPromptFromRegisteredContextV2'])
  const checked: string[] = [], failures: string[] = []
  for (const node of source.statements) {
    if (!ts.isFunctionDeclaration(node) || !node.name || !names.has(node.name.text)) continue
    checked.push(node.name.text)
    const visit = (part: ts.Node) => {
      if ((ts.isStringLiteralLike(part) || ts.isTemplateHead(part) || ts.isTemplateMiddle(part) || ts.isTemplateTail(part)) && /\p{Script=Han}/u.test(part.text)) failures.push(part.text)
      ts.forEachChild(part, visit)
    }
    visit(node)
  }
  expect(checked.sort()).toEqual([...names].sort()); expect(failures).toEqual([])
})
