import type { LangCode } from '../../i18n/catalog'
import { characterInteractionText } from '../../i18n/character-interaction'
import { DEFAULT_CHAT_SETTINGS_V2, DEFAULT_CHAT_SETTINGS_V3 } from './authoring-contract'

/** New drafts only. Saved author settings are never passed through this factory. */
export function createDefaultChatSettingsV2(locale: LangCode = 'zh-CN') {
  const settings = structuredClone(DEFAULT_CHAT_SETTINGS_V2)
  settings.contentBoundaries = characterInteractionText(locale, 'chatPage111')
  return settings
}
export function createDefaultChatSettingsV3(locale: LangCode = 'zh-CN') {
  const settings = structuredClone(DEFAULT_CHAT_SETTINGS_V3)
  settings.contentBoundaries = characterInteractionText(locale, 'chatPage111')
  settings.narrative.personaName = characterInteractionText(locale, 'chatPage112')
  if (settings.visuals?.version === 2) settings.visuals.style = characterInteractionText(locale, 'chatPage113')
  return settings
}
