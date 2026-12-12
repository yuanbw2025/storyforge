import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { ProjectCopyError } from '../../src/i18n/project-copy-value'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { parseTtrpgOpenVoiceArchivedRunForKernelV1 } from '../../src/lib/ttrpg/open-voice-source-evidence'
import { text } from '../../src/lib/ttrpg/open-contract-parse'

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

it('renders the actual archived-voice rejection from the table and switches the held message without parsing again', async () => {
  const input = { runId: 1, contractHash: 'a'.repeat(64), contractJson: 123, events: [] }
  const original = JSON.stringify(input)
  let failure: ProjectCopyError | undefined
  try { await parseTtrpgOpenVoiceArchivedRunForKernelV1(input) }
  catch (error) { expect(error).toBeInstanceOf(ProjectCopyError); failure = error as ProjectCopyError }
  expect(failure).toBeDefined()
  const raw = failure!.message
  expect(raw).toBe('[ttrpg-open] 原配音契约字节超限')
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
  expect(JSON.stringify(input)).toBe(original)
})

it('keeps arbitrary author language unchanged in the existing parser', () => {
  const author = 'Author 原文 / texte français / Deutsch / español {keep} 😀'
  expect(text(author, 'field')).toBe(author)
})
