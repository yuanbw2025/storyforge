import { expect, it, vi } from 'vitest'
import { McpAttachments } from '../../src/lib/storyforge-mcp/attachments'
import { prepareLocale } from '../../src/i18n'
import { projectCopyErrorMessage } from '../../src/i18n/project-copy-value'
import { projectUiMessageText, projectUiFailure } from '../../src/i18n/project-message-state'
import { McpActionError, mcpUnavailable } from '../../src/lib/storyforge-mcp/authorization'
import { issue } from '../../src/lib/storyforge-mcp/application/commands'

it('keeps the MCP state and original diagnostic stable while redisplaying a known failure', async () => {
  const failure = mcpUnavailable()
  const original = 'The requested resource is unavailable to this StoryForge connection.'
  const expected = { state: 'not_available', message: original }
  expect(failure).toBeInstanceOf(McpActionError)
  expect(failure).toBeInstanceOf(Error)
  expect(failure.message).toBe(original)
  expect(issue(failure)).toEqual(expected)
  expect(JSON.parse(JSON.stringify(failure))).toEqual({ state: 'not_available' })
  const tagged = projectCopyErrorMessage(failure)
  expect(tagged?.original).toBe(original)
  const shown = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareLocale(locale)
    const text = projectUiMessageText(projectUiFailure(failure), locale)
    expect(tagged?.formatNative(locale)).toBe(text)
    expect(text).toContain('StoryForge')
    expect(text).not.toContain('/source_')
    if (locale === 'en') expect(text).toBe(original)
    if (locale === 'zh-CN') expect(text).toBe('当前 StoryForge 连接无法访问请求的资源。')
    shown.add(text)
    expect(issue(failure)).toEqual(expected)
  }
  expect(shown.size).toBe(6)
})

it('never infers a localizable identity from an arbitrary identical message', async () => {
  const original = mcpUnavailable().message
  const failure = new McpActionError('conflict', original)
  await prepareLocale('fr')
  expect(projectCopyErrorMessage(failure)).toBeUndefined()
  expect(projectUiMessageText(projectUiFailure(failure), 'fr')).toBe(original)
  expect(issue(failure)).toEqual({ state: 'conflict', message: original })
  expect(issue(new Error('author-private-message')).message).not.toContain('author-private-message')
})

it('redisplays a real attachment conflict without reopening the original or changing the wire response', async () => {
  const files = new McpAttachments()
  const signal = new AbortController().signal
  const open = vi.fn(async () => new Blob(['changed manuscript']))
  const confirmed = vi.fn(async () => {})
  const failure: unknown = await files.add(open, 'author-original.txt', signal, '0'.repeat(64), confirmed)
    .catch((error: unknown) => error)
  const response = { state: 'conflict', message: 'The original file changed. Request a new author confirmation.' }
  expect(failure).toBeInstanceOf(McpActionError)
  const message = projectUiFailure(failure)
  const translations = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareLocale(locale)
    const text = projectUiMessageText(message, locale)
    expect(text).toBeTruthy()
    expect(text).not.toContain('author-original.txt')
    if (locale === 'en') expect(text).toBe(response.message)
    if (locale === 'zh-CN') expect(text).toBe('原文件已修改。请重新获取作者确认。')
    translations.add(text)
    expect(issue(failure)).toEqual(response)
  }
  expect(translations.size).toBe(6)
  expect(confirmed).not.toHaveBeenCalled()
  expect(open).toHaveBeenCalledTimes(1)
  const retry = await files.add(new Blob(['reconfirmed']), 'accepted.txt', signal)
  expect(retry.filename).toBe('accepted.txt')
}, 20_000)
