import { afterEach, expect, it, vi } from 'vitest'
import { changeLanguage, setLang } from '../../src/i18n'
import { ProjectCopyAbortError, ProjectCopyDomError } from '../../src/i18n/project-copy-abort'
import { ProjectCopyText } from '../../src/i18n/project-copy-value'
import { preserveProjectUiMessage, projectUiMessageText } from '../../src/i18n/project-message-state'
import { beginNativeClipboardTextWrite } from '../../src/lib/clipboard'

afterEach(() => {
  setLang('zh-CN')
  vi.unstubAllGlobals()
})

it('retains the cancelled clipboard operation and only translates its own message', async () => {
  class Item {
    constructor(readonly data: Record<string, Promise<Blob>>) {}
  }
  vi.stubGlobal('ClipboardItem', Item)
  vi.stubGlobal('navigator', { clipboard: { async write([item]: Item[]) { await item.data['text/plain'] } } })
  const write = beginNativeClipboardTextWrite()
  write.cancel()
  const error: unknown = await write.written.catch((e: unknown) => e)
  expect(error).toBeInstanceOf(ProjectCopyAbortError)
  expect(error).toBeInstanceOf(DOMException)
  if (!(error instanceof DOMException)) throw Error('Missing clipboard error')
  expect(error.name).toBe('AbortError')
  expect(error.message).toBe('Clipboard write aborted.')
  expect(error.code).toBe(new DOMException(error.message, 'AbortError').code)
  const original = 'Clipboard write aborted.'
  const own = preserveProjectUiMessage(error, original)
  const foreign = preserveProjectUiMessage(new DOMException(original, 'AbortError'), original)
  const messages = new Set<string>()
  for (const lang of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    expect(await changeLanguage(lang)).toBe(true)
    const display = projectUiMessageText(own, lang)
    messages.add(display)
    if (lang === 'en') expect(display).toBe(original)
    if (lang === 'zh-CN') expect(display).toBe('已取消写入剪贴板。')
    expect(projectUiMessageText(foreign, lang)).toBe(original)
    expect(error.name).toBe('AbortError')
    expect(error.message).toBe(original)
  }
  expect(messages.size).toBe(6)
})

it('preserves non-cancellation error names, codes and abort signal reasons', async () => {
  const message = new ProjectCopyText('/source_f072e5c94d382194e731b7f5', '图片响应等待超时')
  const error = new ProjectCopyDomError(message, 'TimeoutError')
  const controller = new AbortController()
  controller.abort(error)
  expect(controller.signal.reason).toBe(error)
  expect(error).not.toBeInstanceOf(ProjectCopyAbortError)
  expect(error.name).toBe('TimeoutError')
  expect(error.message).toBe(String(message))
  expect(error.code).toBe(new DOMException(String(message), 'TimeoutError').code)
  expect(await changeLanguage('en')).toBe(true)
  expect(projectUiMessageText(preserveProjectUiMessage(error, error.message), 'en')).toBe(message.formatNative('en'))
  expect(message.formatNative('en')).not.toBe(error.message)
})
