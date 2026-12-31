import { installCapturedLongformTemplates } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import { captureProseInstructionLanguageV1 } from '../../src/i18n/prose-authoring'
import { PROSE_AUTHORING_MESSAGES } from '../../src/i18n/prose-authoring-source'
import { prepareProseCopilot, runProseCreativeReliabilityV1, resolveProseChapterTargetV1 } from '../../src/lib/agent/prose-copilot'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { seedModelAllocationFixtureV1 } from '../helpers/model-capacity-fixture'
import gold from '../fixtures/i18n/prose-copilot-legacy-v1.json'
import type { AIConfig, ChatMessage } from '../../src/lib/types'

prepareLanguageSwitches(['de', 'fr'])

const prior = useAIConfigStore.getState(), promptPrior = usePromptStore.getState(), originalUrl = location.href
const config = gold.config as AIConfig
const requests: Record<LangCode, [string, string]> = {
  'zh-CN': ['生成第2章《The bell answers》的正文', '续写第1章《The gate falls silent》的正文'],
  en: ['Generate chapter 2 “The bell answers”', 'Continue chapter 1 “The gate falls silent”'],
  fr: ['Génère le chapitre 2 «The bell answers»', 'Continue le chapitre 1 «The gate falls silent»'],
  de: ['Schreibe Kapitel 2 „The bell answers“', 'Schreibe Kapitel 1 „The gate falls silent“ weiter'],
  it: ['Genera il capitolo 2 «The bell answers»', 'Continua il capitolo 1 «The gate falls silent»'],
  es: ['Genera el capítulo 2 «The bell answers»', 'Continúa el capítulo 1 «The gate falls silent»'],
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('UNEXPECTED_PROSE_NETWORK') }))
  await db.delete(); await db.open()
  for (const [table, rows] of Object.entries(gold.tables)) if (rows.length) await db.table(table).bulkPut(structuredClone(rows))
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {}, creativeQualityMode: 'balanced', agentTeamBudgetProfile: 'balanced' })
  usePromptStore.setState({ templates: [], loaded: true, initializationIssue: null })
  resetModelCapacityForTestsV1(); await seedModelAllocationFixtureV1(config, 128000)
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); db.close(); useAIConfigStore.setState(prior, true); usePromptStore.setState(promptPrior, true)
  resetModelCapacityForTestsV1(); setLang('zh-CN'); history.replaceState(null, '', originalUrl)
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it.each(gold.captures)('replays the independently captured legacy $operation initial request and bounded repair exactly', async capture => {
  installCapturedLongformTemplates('chapter.content', 'chapter.continue')
  const operation = capture.operation as 'generate' | 'continue', packets: ChatMessage[][] = []
  const prepared = await prepareProseCopilot({ projectId: 1, scope: gold.scope, worldGroupId: null, authorRequest: capture.authorRequest,
    skillId: operation === 'generate' ? 'prose.generate' : 'prose.continue', configOverride: config,
    supplementalContext: 'Original upstream draft {literal} e\u0301 🌙', parameterValues: { wordCount: 120 },
  }, { runAI: async messages => { packets.push(structuredClone(messages)); return capture.output } })
  let checks = 0
  const result = await runProseCreativeReliabilityV1({ prepared, budget: new AgentTeamBudgetTracker('balanced'), qualityMode: 'balanced',
    validate: () => checks++ === 0 ? [{ code: 'prose-capture-repair', message: 'Synthetic listed issue.' }] : [] })
  const expected = structuredClone(capture)
  if (operation === 'continue') {
    // #991 excludes the following chapter's record and field projections from
    // continuation. Keep the pre-change capture intact and pin the exact delta.
    const next = gold.tables.outlineNodes[1]
    const excluded = [
      '【outline-node｜大纲节点 · ' + next.title + '｜summary】\n' + next.summary,
      ...(['order', 'summary', 'title', 'type'] as const).map(field =>
        '【outline-node｜' + next.title + ' · ' + field + '｜summary】\n' + next[field]),
    ].join('\n\n') + '\n\n'
    const request = expected.packets[0][1]
    expect(request.content.split(excluded)).toHaveLength(2)
    request.content = request.content.replace(excluded, '')
    expect(packets[0][1].content).not.toContain(next.title)
    expect(packets[0][1].content).not.toContain(next.summary)
    // Pin the resulting registered selection and the matching token budget.
    expect(expected.artifact.canonEvidenceRefs[0]).toBe('ragSelection:96db0f0c6ebce732fd221d82738c7fd58ca64bdff36387824a905d57744bb8d9')
    expected.artifact.canonEvidenceRefs[0] = 'ragSelection:ba03c5952ee904a7651226573de708a3da0375ae6dca95edd77706ce16199823'
    expect(expected.artifact.callEvidence[0].inputTokens).toBe(5110)
    expected.artifact.callEvidence[0].inputTokens -= 101
    expected.artifact.callEvidence[0].totalTokens -= 101
  }
  expect(packets).toEqual(expected.packets)
  expect(prepared.snapshot).toEqual(capture.snapshot)
  expect(prepared.input.narrativeBrief).toEqual(capture.brief)
  expect(result.artifact).toEqual(expected.artifact)
  expect(prepared.label).toBe(capture.label)
})

it.each(SUPPORTED_LOCALES)('%s preserves the captured language through complete generation, continuation and one repair', async locale => {
  const instructionLanguage = await captureProseInstructionLanguageV1(locale)
  setLang(locale === 'fr' ? 'de' : 'fr')
  for (const [index, operation] of (['generate', 'continue'] as const).entries()) {
    const packets: ChatMessage[][] = []
    const prepared = await prepareProseCopilot({ projectId: 1, scope: gold.scope, worldGroupId: null, authorRequest: requests[locale][index],
      instructionLanguage, skillId: operation === 'generate' ? 'prose.generate' : 'prose.continue', configOverride: config,
      supplementalContext: 'Original upstream draft {literal} e\u0301 🌙', parameterValues: { wordCount: 120 },
    }, { runAI: async messages => { packets.push(structuredClone(messages)); return gold.captures[0].output } })
    let checks = 0
    const result = await runProseCreativeReliabilityV1({ prepared, budget: new AgentTeamBudgetTracker('balanced'), qualityMode: 'balanced',
      validate: () => checks++ === 0 ? [{ code: 'prose-capture-repair', message: 'Synthetic listed issue.' }] : [] })
    expect(packets).toHaveLength(2)
    expect(prepared.snapshot.instructionLanguage).toEqual(instructionLanguage)
    expect(prepared.informationBoundary.analysisProtocol).toBe('multilingual-prose-v1')
    expect(prepared.operation).toBe(operation)
    expect(prepared.outlineNodeId).toBe(operation === 'generate' ? 2 : 1)
    expect(packets[0].map(row => row.content).join('\n')).toContain(requests[locale][index])
    expect(packets[1][0].content).toContain(PROSE_AUTHORING_MESSAGES[locale].repairRole)
    if (locale !== 'zh-CN') {
      expect(JSON.stringify(packets)).not.toMatch(/\p{Script=Han}/u)
      expect(JSON.stringify(result.artifact.issues)).not.toMatch(/\p{Script=Han}/u)
      expect(prepared.label).not.toMatch(/\p{Script=Han}/u)
    }
  }
})

it.each(SUPPORTED_LOCALES)('%s resolves explicit numeric targets and rejects conflicting, missing, occupied or empty targets', async locale => {
  const nodes = await db.outlineNodes.toArray(), chapters = await db.chapters.toArray()
  expect(resolveProseChapterTargetV1(requests[locale][0], nodes, chapters, null, 'generate', locale).outline.id).toBe(2)
  const prefix = ({ 'zh-CN': '生成第', en: 'Generate chapter ', fr: 'Génère le chapitre ', de: 'Schreibe Kapitel ', it: 'Genera il capitolo ', es: 'Genera el capítulo ' })[locale]
  const suffix = locale === 'zh-CN' ? '章' : ''
  expect(() => resolveProseChapterTargetV1(prefix + '999' + suffix, nodes, chapters, null, 'generate', locale)).toThrow()
  expect(() => resolveProseChapterTargetV1(prefix + '2' + suffix + ' “The gate falls silent”', nodes, chapters, null, 'generate', locale)).toThrow()
  expect(() => resolveProseChapterTargetV1(requests[locale][1], nodes, chapters, null, 'generate', locale)).toThrow()
  expect(() => resolveProseChapterTargetV1(requests[locale][0], nodes, chapters, null, 'continue', locale)).toThrow()
})

it('routes only affirmative native actions while retaining every original prohibition for the model', async () => {
  const instructionLanguage = await captureProseInstructionLanguageV1('en')
  const authorRequest = 'Do not rewrite chapter 2; continue chapter 1 “The gate falls silent” without overwriting the original.'
  const prepared = await prepareProseCopilot({ projectId: 1, scope: gold.scope, worldGroupId: null, authorRequest, instructionLanguage, configOverride: config })
  expect(prepared.operation).toBe('continue'); expect(prepared.outlineNodeId).toBe(1)
  expect(prepared.prepared.messages.map(row => row.content).join('\n')).toContain(authorRequest)
  const before = await db.chapters.toArray()
  await expect(prepareProseCopilot({ projectId: 1, scope: gold.scope, worldGroupId: null, authorRequest: 'Rewrite chapter 1', instructionLanguage, configOverride: config })).rejects.toThrow()
  expect(await db.chapters.toArray()).toEqual(before)
})
