import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { usePromptStore } from '../../src/stores/prompt'
import { buildChapterContentRequestV1, buildContinueRequestV1 } from '../../src/lib/ai/adapters/chapter-adapter'
import { captureProseInstructionLanguageV1, restoreProseInstructionsV1, assertCurrentProseInstructionLanguageV1 } from '../../src/i18n/prose-authoring'
import { PROSE_AUTHORING_MESSAGES, parseProseInstructionLanguageV1, ProseInstructionErrorV1 } from '../../src/i18n/prose-authoring-source'
import { translateProseGeneration } from '../../src/i18n/prose-generation'
import { contextPreviewFailureText, contextPreviewOriginalDiagnostic } from '../../src/i18n/context-preview'

prepareLanguageSwitches(['de', 'fr'])

const prior = usePromptStore.getState(), originalUrl = location.href
beforeEach(() => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  usePromptStore.setState({ templates: [], loaded: true, initializationIssue: null })
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('UNEXPECTED_PROSE_INSTRUCTION_NETWORK') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); usePromptStore.setState(prior, true); setLang('zh-CN')
  history.replaceState(null, '', originalUrl); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks()
})

it.each(SUPPORTED_LOCALES)('%s renders both complete V1 requests in the captured language after the UI changes', async locale => {
  const record = await captureProseInstructionLanguageV1(locale), frozen = structuredClone(record)
  expect(parseProseInstructionLanguageV1(record)).toEqual(record)
  setLang(locale === 'fr' ? 'de' : 'fr')
  const resources = await restoreProseInstructionsV1(record)
  const original = 'Original upstream draft {literal} e\u0301 🌙'
  const continuity = { handoff: 'SOURCE_HANDOFF', planReconciliation: 'SOURCE_PLAN', previousTail: 'SOURCE_TAIL', recentSummaries: 'SOURCE_SUMMARIES' }
  for (const template of resources.templates) {
    const options = { locale, template, continuity, parameterValues: { chapterLength: 120, continueLength: 120 }, requiredGatewayContext: 'SOURCE_GATEWAY' }
    const request = template.moduleKey === 'chapter.content'
      ? buildChapterContentRequestV1('SOURCE_TITLE', 'SOURCE_OUTLINE', '', '', '', '', original, options)
      : buildContinueRequestV1('SOURCE_EXISTING_PROSE', 'SOURCE_OUTLINE', '', original, options)
    const text = request.messages.map(message => message.content).join('\n')
    expect(text).toContain(original)
    expect(text).toContain('SOURCE_GATEWAY')
    expect(text).toContain(translateProseGeneration(locale, 'sceneExecution'))
    expect(text).toContain(translateProseGeneration(locale, 'sourceIntegrityConstraint'))
    expect(text).toContain(PROSE_AUTHORING_MESSAGES[locale].authorPriority)
    for (const source of Object.values(continuity)) expect(text).toContain(source)
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  }
  expect(record).toEqual(frozen)
  await assertCurrentProseInstructionLanguageV1(record)
})

it.each(SUPPORTED_LOCALES)('%s ignores seed timestamps and local row IDs while detecting actual template edits', async locale => {
  vi.spyOn(Date, 'now').mockReturnValue(1)
  const record = await captureProseInstructionLanguageV1(locale)
  vi.mocked(Date.now).mockReturnValue(99999)
  await assertCurrentProseInstructionLanguageV1(record)
  const templates = (await restoreProseInstructionsV1(record)).templates.map(row => ({ ...row, id: row.moduleKey === 'chapter.content' ? 11 : 12, createdAt: 8, updatedAt: 9, isActive: true }))
  // Persist the source form of the same system templates, as the real store does.
  const source = templates.map(row => ({ ...usePromptStore.getState().getActive(row.moduleKey, 'zh-CN'), id: row.id, createdAt: 8, updatedAt: 9, isActive: true }))
  usePromptStore.setState({ templates: source })
  await assertCurrentProseInstructionLanguageV1(record)
  usePromptStore.setState({ templates: source.map(row => row.moduleKey === 'chapter.content' ? { ...row, scope: 'user', systemPrompt: row.systemPrompt + '\nAUTHOR_CHANGED_TEMPLATE' } : row) })
  await expect(assertCurrentProseInstructionLanguageV1(record)).rejects.toMatchObject({ key: 'errorChanged' })
})

it('preserves author-owned template text and rejects changed actual resource bytes', async () => {
  const template = { ...usePromptStore.getState().getActive('chapter.content', 'zh-CN'), scope: 'user' as const, systemPrompt: '作者原始系统要求 {literal} 🌙', userPromptTemplate: 'AUTHOR_OMITS_ALL_VARIABLES', isActive: true }
  usePromptStore.setState({ templates: [template] })
  const record = await captureProseInstructionLanguageV1('it'), resources = await restoreProseInstructionsV1(record)
  expect(resources.templates[0].systemPrompt).toBe(template.systemPrompt)
  const request = buildChapterContentRequestV1('Title', '', '', '', '', '', 'AUTHOR_HINT', { locale: 'it', template: resources.templates[0], requiredGatewayContext: 'ORIGINAL_GATEWAY' })
  expect(request.messages[0].content).toContain(template.systemPrompt)
  expect(request.messages.map(row => row.content).join('\n')).toContain('ORIGINAL_GATEWAY')
  const original = PROSE_AUTHORING_MESSAGES.it.repairRole
  try {
    PROSE_AUTHORING_MESSAGES.it.repairRole += ' RESOURCE_CHANGED'
    await expect(assertCurrentProseInstructionLanguageV1(record)).rejects.toBeInstanceOf(ProseInstructionErrorV1)
  } finally { PROSE_AUTHORING_MESSAGES.it.repairRole = original }
})

it('rejects malformed and future language records rather than treating them as absent', () => {
  for (const value of [null, false, 0, {}, { version: 2, locale: 'en', resourceVersion: '0'.repeat(64) },
    { version: 1, locale: 'xx', resourceVersion: '0'.repeat(64) }, { version: 1, locale: 'en', resourceVersion: '0'.repeat(64), extra: true }]) {
    expect(() => parseProseInstructionLanguageV1(value)).toThrow(ProseInstructionErrorV1)
  }
})

it.each(SUPPORTED_LOCALES)('%s retains the owned error identity through preview failure display', locale => {
  const error = new ProseInstructionErrorV1('errorChanged')
  expect(contextPreviewFailureText(locale, error)).toBe(PROSE_AUTHORING_MESSAGES[locale].errorChanged)
  expect(contextPreviewOriginalDiagnostic(error)).toBeUndefined()
})
