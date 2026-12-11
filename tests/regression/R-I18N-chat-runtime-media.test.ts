import {expect, it} from 'vitest'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../src/i18n/project-copy'
import {chatRuntimeVisualFailureCopyV1, captureChatMediaIssueV1, displayChatMediaIssueV1} from '../../src/i18n/chat-runtime-media'
import {HARNESS_FAILURE_CLASSES_V1, HARNESS_FAILURE_LABELS_V1} from '../../src/lib/agent/run/harness-failure'
import {ProjectCopyError, ProjectCopyText, ProjectCopyDiagnosticError} from '../../src/i18n/project-copy-value'
import {LocalizedMessageError} from '../../src/i18n/message-error'
import {translate} from '../../src/i18n/core'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
it('formats every fixed failure class in six languages while retaining exact legacy checkpoint strings', async () => {
  for (const locale of locales) {
    await prepareProjectCopyLocale(locale)
    for (const failureClass of HARNESS_FAILURE_CLASSES_V1) for (const unknown of [false, true]) {
      const copy = chatRuntimeVisualFailureCopyV1(failureClass, unknown, 503)
      const lead = unknown ? '图片请求结果尚未确认' : `图片${HARNESS_FAILURE_LABELS_V1[failureClass]}未完成（HTTP 503）`
      expect(String(copy)).toBe(`${lead}；已保留请求，没有自动重发。可继续聊天。`)
      const text = copy.formatNative(locale)
      if (locale === 'zh-CN') expect(text).toBe(String(copy))
      if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
      if (!unknown) expect(text).toContain('503')
    }
    expect(String(chatRuntimeVisualFailureCopyV1('provider', false, 0))).not.toContain('HTTP')
    expect(String(chatRuntimeVisualFailureCopyV1('provider', false))).not.toContain('HTTP')
  }
}, 20000)

it('retains software error identities across language changes and reads unknown author diagnostics once', async () => {
  const key = '/source_9101b63d6ae7b292f3eab845', original = '画面暂不可用，可继续聊天'
  const issues = [captureChatMediaIssueV1(new ProjectCopyError(key, original)),
    captureChatMediaIssueV1(new ProjectCopyDiagnosticError(new ProjectCopyText(key, original))), captureChatMediaIssueV1(null)]
  const core = captureChatMediaIssueV1(new LocalizedMessageError('en', 'common.unavailable'))
  let reads = 0
  const author = 'Error автор 原文 {keep} 😀', unknown = new Error()
  Object.defineProperty(unknown, 'message', {get() {reads++; return author}})
  const retained = captureChatMediaIssueV1(unknown)
  for (const locale of locales) {
    await prepareProjectCopyLocale(locale)
    for (const issue of issues) expect(displayChatMediaIssueV1(locale, issue)).toBe(projectCopyTranslator(locale).text(key))
    expect(displayChatMediaIssueV1(locale, core)).toBe(translate(locale, 'common.unavailable'))
    expect(displayChatMediaIssueV1(locale, retained)).toBe(author)
  }
  expect(reads).toBe(1)
  expect(unknown.message).toBe(author)
})
