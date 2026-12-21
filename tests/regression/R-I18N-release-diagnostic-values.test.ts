import { expect, it } from 'vitest'
import { prepareLocale } from '../../src/i18n'
import { projectCopyErrorMessage } from '../../src/i18n/project-copy-value'
import { projectUiFailure, projectUiMessageText } from '../../src/i18n/project-message-state'
import { AdaptationSourceConflictError, createAdaptation } from '../../src/lib/adaptation/source-manifest'
import { defaultScreenplayTargetSpec } from '../../src/lib/adaptation/target-defaults'

it('keeps the original adaptation validation result when changing the display language', async () => {
  await prepareLocale('zh-CN')
  const sourceScope = { projectId: 11, worldId: 22, workId: 33 }
  const input = {
    sourceScope,
    sourceWorkId: sourceScope.workId,
    title: '原作者的标题',
    sourceSelection: { mode: 'entire-work' },
    medium: 'screenplay',
    targetSpec: defaultScreenplayTargetSpec(),
  } as const
  const copy = structuredClone(input)
  const failure: unknown = await createAdaptation(input, { targetWorkCode: '!' }).catch((error: unknown) => error)
  const original = '[adaptation] 目标 Work 编号无效'
  expect(failure).toBeInstanceOf(Error)
  if (!(failure instanceof Error)) throw Error('Expected a validation error before opening a transaction')
  expect(failure.message).toBe(original)
  expect(JSON.stringify(failure)).toBe('{}')
  const tagged = projectCopyErrorMessage(failure)
  const native = projectUiFailure(failure)
  const external = new AdaptationSourceConflictError(original)
  expect(projectCopyErrorMessage(external)).toBeUndefined()
  const rendered = new Set<string>()
  for (const language of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareLocale(language)
    const text = projectUiMessageText(native, language)
    expect(text).toBe(tagged?.formatNative(language))
    expect(text).toMatch(/^\[adaptation\] .+/)
    if (language === 'zh-CN') expect(text).toBe(original)
    if (language === 'en') expect(text).toBe('[adaptation] The target work code is invalid.')
    expect(failure.message).toBe(original)
    expect(external.formatNative(language)).toBe(original)
    rendered.add(text)
  }
  expect(rendered.size).toBe(6)
  expect(input).toEqual(copy)
})
