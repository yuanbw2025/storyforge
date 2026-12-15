import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { ProjectCopyError } from '../../src/i18n/project-copy-value'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { parseAvgCharacterFamilyPlanV1 } from '../../src/lib/avg/character-family-contract'
import { avgText } from '../../src/lib/avg/protocol-validation'
import { effectAudience, key, numericRecord } from '../../src/lib/ttrpg/open-contract-parse'

const originalUrl = location.href
beforeEach(async () => {
  history.replaceState(null, '', '/?i18nPreview=1')
  await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  setLang('zh-CN')
  history.replaceState(null, '', originalUrl)
})

it('reads the actual AVG family label and rejection from the table, then switches the held error without parsing again', async () => {
  let failure: ProjectCopyError | undefined
  try { parseAvgCharacterFamilyPlanV1(null) }
  catch (error) { expect(error).toBeInstanceOf(ProjectCopyError); failure = error as ProjectCopyError }
  expect(failure).toBeDefined()
  const raw = failure!.message
  expect(raw).toBe('[avg] character family plan 必须是普通对象')
  const display = renderProjectUiMessage(preserveProjectUiMessage(failure, raw))
  const english = display()
  expect(english).toBe(failure!.formatNative('en'))
  expect(english).not.toMatch(/\p{Script=Han}/u)
  await changeLanguage('fr')
  expect(display()).toBe(failure!.formatNative('fr'))
  expect(display()).not.toBe(english)
  expect(display()).not.toMatch(/\p{Script=Han}/u)
  expect(failure!.message).toBe(raw)
  expect(JSON.stringify(failure)).toBe('{}')
})

it('retains protocol values and arbitrary author text while preserving unknown diagnostic arguments', () => {
  const author = 'Author 原文 / français / Deutsch / español {keep} 😀'
  expect(avgText(author, 'external')).toBe(author)
  expect(key('actor.one', author)).toBe('actor.one')
  expect(effectAudience('actor:actor.one', author)).toBe('actor:actor.one')
  const scores = { strength: 3, wisdom: 7 }
  const before = JSON.stringify(scores)
  expect(numericRecord(scores, author)).toEqual(scores)
  expect(JSON.stringify(scores)).toBe(before)
  let failure: ProjectCopyError | undefined
  try { numericRecord({ strength: Number.NaN }, author) }
  catch (error) { expect(error).toBeInstanceOf(ProjectCopyError); failure = error as ProjectCopyError }
  expect(failure).toBeDefined()
  expect(failure!.formatNative('en')).toContain(author + '.strength')
  expect(failure!.formatNative('en').replace(author, '')).not.toMatch(/\p{Script=Han}/u)
})
