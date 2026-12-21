import { expect, it } from 'vitest'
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
