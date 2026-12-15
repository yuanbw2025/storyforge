import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import HarnessEvidencePanel from '../../src/components/agent/HarnessEvidencePanel'
import PromptInfluenceInfo from '../../src/components/shared/PromptInfluenceInfo'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { displayPromptModulePurposeV1 } from '../../src/i18n/prompt-library-labels'
import { formatNumber } from '../../src/i18n/format'
import { prepareProseGenerationLocale } from '../../src/i18n/prose-generation'
import { appendLanguageOutputConstraint } from '../../src/lib/ai/adapters/prompt-guards'
import { harnessStagePresentationV1 } from '../../src/i18n/master-evidence'
import { LEGACY_AUTHOR_PRIORITY_WITNESS_V1, OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1, promptAuthorPriorityPresentV1, promptOutputConstraintLocalesV1 } from '../../src/i18n/prompt-evidence'
import { captureProseInstructionLanguageV1, restoreProseInstructionsV1 } from '../../src/i18n/prose-authoring'
import { buildChapterContentRequestV1 } from '../../src/lib/ai/adapters/chapter-adapter'
import proseLegacy from '../fixtures/i18n/prose-copilot-legacy-v1.json'
import { buildPendingHarnessLifecycleEvidenceV1, buildSettledHarnessLifecycleEvidenceV1, HARNESS_LIFECYCLE_STAGE_LABELS_V1, HARNESS_LIFECYCLE_DETAIL_TEXTS_V1, type HarnessLifecycleEvidenceV1 } from '../../src/lib/agent/harness-evidence'
import type { AgentContextEvidence } from '../../src/lib/agent/context-policy'
import type { PromptExecutionEvidenceV1 } from '../../src/lib/agent/prompt-execution'
import type { ChatMessage } from '../../src/lib/types'
import { CONTINUITY_CORE_START, CONTINUITY_CORE_END } from '../../src/lib/ai/chapter-memory/continuity-envelope'
import legacy from '../fixtures/i18n/master-harness-evidence-legacy-v1.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot>, host: HTMLDivElement
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.spyOn(indexedDB, 'open')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('EVIDENCE_TEST_FORBIDS_NETWORK') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(indexedDB.open).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled()
  setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it('preserves all seven independently captured pre-edit lifecycle DTOs byte for byte', () => {
  for (const item of legacy.cases) {
    const result = 'pending' in item.input
      ? buildSettledHarnessLifecycleEvidenceV1(item.input as Parameters<typeof buildSettledHarnessLifecycleEvidenceV1>[0])
      : buildPendingHarnessLifecycleEvidenceV1(item.input as Parameters<typeof buildPendingHarnessLifecycleEvidenceV1>[0])
    expect(JSON.stringify(result), item.name).toBe(JSON.stringify(item.result))
  }
  expect(Object.isFrozen(HARNESS_LIFECYCLE_STAGE_LABELS_V1)).toBe(true)
  expect(Object.isFrozen(HARNESS_LIFECYCLE_DETAIL_TEXTS_V1)).toBe(true)
})

it.each(SUPPORTED_LOCALES)('%s presents finite stage witnesses and preserves all original status/hash/diagnostic bytes', locale => {
  for (const item of legacy.cases) {
    const lifecycle = item.result as HarnessLifecycleEvidenceV1, before = JSON.stringify(lifecycle)
    for (const stage of lifecycle.stages) {
      const view = harnessStagePresentationV1(locale, stage, lifecycle)
      if (item.name === 'external-detail' && stage.id === 'terminal-verified') expect(view.diagnostic).toBe(stage.detail)
      else expect(view.diagnostic).toBeUndefined()
      if (locale !== 'zh-CN') expect(view.label + view.detail).not.toMatch(/\p{Script=Han}/u)
      if (stage.id === 'candidate-persisted' && stage.status === 'passed') expect(view.detail).toContain('11')
      if (item.name === 'blocked' && stage.id === 'terminal-verified') {
        expect(view.detail).toContain('scope-changed'); expect(view.detail).toContain('candidate-missing')
      }
    }
    expect(JSON.stringify(lifecycle)).toBe(before)
  }
  const lifecycle = legacy.cases[1].result as HarnessLifecycleEvidenceV1
  const stage = { ...lifecycle.stages[0], status: 'blocked' as const }
  expect(harnessStagePresentationV1(locale, stage, lifecycle).diagnostic).toBe(stage.detail)
  const unrelated = { ...stage, id: 'foreign-stage', label: 'External 原始阶段' } as unknown as typeof stage
  expect(harnessStagePresentationV1(locale, unrelated, lifecycle)).toEqual({ label: displayMasterUI(locale, 'evidenceUnknownStage'), detail: displayMasterUI(locale, 'evidenceUnknownDetail'), diagnostic: `${unrelated.label}\n${unrelated.detail}` })
  const invalidCode = { ...lifecycle.stages[4], status: 'blocked' as const, detail: HARNESS_LIFECYCLE_DETAIL_TEXTS_V1.stageBlockedCodes + 'scope 原文' }
  expect(harnessStagePresentationV1(locale, invalidCode, lifecycle).diagnostic).toBe(invalidCode.detail)
})

it('recognizes only constraints present in actual instruction roles, independent of the display locale', () => {
  expect(promptOutputConstraintLocalesV1([])).toEqual([])
  for (const locale of SUPPORTED_LOCALES) {
    const content = OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1[locale]
    expect(promptOutputConstraintLocalesV1([{ role: 'assistant', content }])).toEqual([])
    expect(promptOutputConstraintLocalesV1([{ role: 'user', content }])).toEqual([locale])
    expect(promptOutputConstraintLocalesV1([{ role: 'system', content }])).toEqual([locale])
    expect(promptOutputConstraintLocalesV1([{ role: 'user', content: content.slice(0, -1) }])).toEqual([])
  }
  expect(promptOutputConstraintLocalesV1(SUPPORTED_LOCALES.map(locale => ({ role: 'user', content: OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1[locale] })))).toEqual([...SUPPORTED_LOCALES])
  for (const capture of proseLegacy.captures) {
    expect(promptAuthorPriorityPresentV1(capture.packets[0] as ChatMessage[])).toBe(true)
  }
})

it.each(SUPPORTED_LOCALES)('%s reports author priority from a real native chapter request rather than source-code text', async locale => {
  const record = await captureProseInstructionLanguageV1(locale), resources = await restoreProseInstructionsV1(record)
  const { messages } = buildChapterContentRequestV1('Original chapter', 'Original plan', '', '', '', '', 'Original author request',
    { locale, template: resources.templates[0], requiredGatewayContext: 'Original source' })
  expect(promptAuthorPriorityPresentV1(messages)).toBe(true)
  expect(promptAuthorPriorityPresentV1(messages.map(message => ({ ...message, role: 'assistant' })))).toBe(false)
  await act(async () => { await changeLanguage(locale === 'fr' ? 'de' : 'fr'); root.render(<PromptInfluenceInfo messages={messages} />) })
  expect(host.textContent).toContain(displayMasterUI(locale === 'fr' ? 'de' : 'fr', 'influenceAuthorPriority'))
})

it('does not report a forced output language for new native requests, and preserves legacy witnesses', async () => {
  const messages: ChatMessage[] = [{ role: 'system', content: 'Existing instructions' }, { role: 'user', content: 'Author 原文 {text}' }]
  const before = JSON.stringify(messages)
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProseGenerationLocale(locale)
    const actual = appendLanguageOutputConstraint(messages, locale)
    expect(promptOutputConstraintLocalesV1(actual)).toEqual([])
    expect(promptOutputConstraintLocalesV1([{ role: 'user', content: OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1[locale] }])).toEqual([locale])
    expect(JSON.stringify(messages)).toBe(before)
  }
})

const hash = 'abcdef0123456789'.repeat(4)
const prompt: PromptExecutionEvidenceV1 = {
  version: 1, moduleKey: 'worldview.dimension', templateId: 7, templateName: 'Frozen 原始模板 {name}', templateScope: 'system', templateUpdatedAt: 1,
  templateHash: hash, parameterValuesHash: hash, overridesHash: hash, renderedPromptHash: hash,
  effectiveTemperature: 0.123456789, effectiveMaxTokens: 12345,
}
function ownText(): string {
  const copy = host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-content], [data-i18n-original-diagnostic]').forEach(node => node.remove())
  return copy.textContent ?? ''
}

it.each(SUPPORTED_LOCALES)('%s switches the real evidence panel without database reads or rewriting frozen evidence', async locale => {
  const context: AgentContextEvidence = {
    profile: 'balanced', included: ['creativeRules', 'worldRules', 'userStyleProfile'], omitted: ['references'], trimmed: [], estimatedInputTokens: 1234, inputBudgetTokens: 16000,
    sourceEvidence: (['full', 'compressed', 'truncated', 'none'] as const).map((delivery, index) => ({ key: ['creativeRules', 'worldRules', 'userStyleProfile', 'references'][index], status: delivery === 'none' ? 'omitted' : 'included', delivery, originalCharacters: 4567, inputCharacters: 2345, originalTokens: 1234, inputTokens: 800, sourceHash: hash })),
  }
  const lifecycle = { ...legacy.cases[1].result, contextEvidence: context, promptExecutionEvidence: prompt } as HarnessLifecycleEvidenceV1
  const before = JSON.stringify(lifecycle)
  await act(async () => root.render(<HarnessEvidencePanel lifecycle={lifecycle} />))
  const panel = host.querySelector('details')!, row = host.querySelector('tbody tr')!
  panel.open = true
  await act(async () => { await changeLanguage(locale) })
  expect(host.querySelector('details')).toBe(panel); expect(panel.open).toBe(true); expect(host.querySelector('tbody tr')).toBe(row)
  expect(host.textContent).toContain(formatNumber(locale, 4567))
  for (const key of ['deliveryFull', 'deliveryCompressed', 'deliveryTruncated', 'deliveryNone'] as const) expect(host.textContent).toContain(displayMasterUI(locale, key))
  expect(host.querySelector('[title]')?.getAttribute('title')).toBe(hash)
  expect(host.textContent).toContain(hash.slice(0, 12) + '…')
  expect(host.textContent).toContain(displayPromptModulePurposeV1(locale, prompt.moduleKey))
  expect(host.querySelector('[data-i18n-original-diagnostic=frozen-system-template-name]')?.textContent).toBe(prompt.templateName)
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.closest('details')?.open).toBe(false)
  if (locale !== 'zh-CN') expect(ownText()).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify(lifecycle)).toBe(before)
  for (const profile of ['lean', 'full'] as const) {
    await act(async () => root.render(<HarnessEvidencePanel contextEvidence={{ ...context, profile }} />))
    if (locale !== 'zh-CN') expect(ownText()).not.toMatch(/\p{Script=Han}/u)
  }
})

it.each(SUPPORTED_LOCALES)('%s retains exact author names and reports the actual request language rather than the current interface', async locale => {
  const actual = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  const languageKeys = { 'zh-CN': 'influenceLangChinese', en: 'influenceLangEnglish', fr: 'influenceLangFrench', de: 'influenceLangGerman', it: 'influenceLangItalian', es: 'influenceLangSpanish' } as const
  const messages: ChatMessage[] = [{ role: 'system', content: `${CONTINUITY_CORE_START}\n${CONTINUITY_CORE_END}\n${LEGACY_AUTHOR_PRIORITY_WITNESS_V1}` }, { role: 'user', content: OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1[actual] }]
  const userPrompt = { ...prompt, templateScope: 'user' as const }, before = JSON.stringify({ messages, userPrompt })
  await act(async () => { await changeLanguage(locale); root.render(<PromptInfluenceInfo prompt={userPrompt} messages={messages} />) })
  expect(host.querySelector('[data-i18n-original-content=frozen-user-template-name]')?.textContent).toBe(prompt.templateName)
  expect(host.textContent).toContain(formatNumber(locale, 0.123456789, { maximumSignificantDigits: 21 }))
  expect(host.textContent).toContain(displayMasterUI(locale, 'influenceLanguage', { language: displayMasterUI(locale, languageKeys[actual]) }))
  expect(host.textContent).toContain(displayMasterUI(locale, 'influenceAuthorPriority'))
  expect(host.textContent).toContain(displayMasterUI(locale, 'influenceContinuity'))
  if (locale !== 'zh-CN') expect(ownText()).not.toMatch(/\p{Script=Han}/u)
  expect(JSON.stringify({ messages, userPrompt })).toBe(before)
  await act(async () => root.render(<PromptInfluenceInfo messages={messages.map(message => ({ ...message, role: 'assistant' }))} />))
  expect(host.textContent).not.toContain(displayMasterUI(locale, 'influenceAuthorPriority'))
  expect(host.textContent).not.toContain(displayMasterUI(locale, 'influenceContinuity'))
  expect(host.textContent).not.toContain(displayMasterUI(locale, 'influenceLanguage', { language: displayMasterUI(locale, languageKeys[actual]) }))
})
