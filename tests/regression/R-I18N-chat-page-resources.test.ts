import { expect, it } from 'vitest'
import { characterInteractionText as text, CharacterInteractionError, type CharacterInteractionKey } from '../../src/i18n/character-interaction'
import { CHAT_PAGES, CHAT_PRIMARY, chatPages, chatPrimaryPages } from '../../src/components/character-interaction/navigation'
import { createDefaultChatSettingsV2, createDefaultChatSettingsV3 } from '../../src/lib/character-interaction/default-settings'
import original from '../fixtures/i18n/chat-page-20261202.json'

it('preserves original Chinese messages, navigation identities and default contracts across the native resource columns', () => {
  expect(CHAT_PAGES).toEqual(original.pages); expect(CHAT_PRIMARY).toEqual(original.primary)
  expect(createDefaultChatSettingsV2()).toEqual(original.defaultsV2)
  expect(createDefaultChatSettingsV3()).toEqual(original.defaultsV3)
  for (const [key, value] of Object.entries(original.messages)) expect(text('zh-CN', key as CharacterInteractionKey)).toBe(value)
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    const pages = chatPages(locale), primary = chatPrimaryPages(locale)
    expect(pages.map(row => row[0])).toEqual(CHAT_PAGES.map(row => row[0]))
    expect(primary.map(row => [row[0], row[2]])).toEqual(CHAT_PRIMARY.map(row => [row[0], row[2]]))
    expect(JSON.stringify(pages)).not.toMatch(/\p{Script=Han}/u)
    const defaults = createDefaultChatSettingsV3(locale)
    expect(JSON.stringify(defaults)).not.toMatch(/\p{Script=Han}/u)
    expect(defaults.narrative.permissions).toEqual(original.defaultsV3.narrative.permissions)
    expect(defaults.visuals?.version).toBe(2)
    expect(defaults.contentBoundaries).toBe(text(locale, 'chatPage111'))
    const error = new CharacterInteractionError('chatPage119')
    expect(error.message).toBe(original.messages.chatPage119)
    expect(error.formatNative(locale)).not.toMatch(/\p{Script=Han}/u)
  }
})
