import { chatOpeningCheckLabels, chatRoleTraitLabels, chatUpgradeBlockerLabels } from '../../src/i18n/chat-creation-labels'
import { CHAT_ROLE_TRAIT_LABELS } from '../../src/lib/character-interaction/role-profile'
import { CHAT_OPENING_CHECK_LABELS } from '../../src/lib/character-interaction/situation-production-review'
import { CHAT_UPGRADE_BLOCKER_LABELS_V1 } from '../../src/lib/character-interaction/release-upgrade-contract'
import { chatConsultationLabels } from '../../src/i18n/chat-consultation'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { CHAT_PLAN_FIELDS, chatPlanMissingInputsV1 } from '../../src/lib/character-interaction/consultation-plan'
import { expect, it } from 'vitest'
import { characterInteractionText as text, CharacterInteractionError, type CharacterInteractionKey } from '../../src/i18n/character-interaction'
import { CHAT_PAGES, CHAT_PRIMARY, chatPages, chatPrimaryPages } from '../../src/components/character-interaction/navigation'
import { createDefaultChatSettingsV2, createDefaultChatSettingsV3 } from '../../src/lib/character-interaction/default-settings'
import original from '../fixtures/i18n/chat-page-20261202.json'

it('renders chat consultation fields, history and missing steps in six languages without changing the plan', async () => {
  const languages = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
  await Promise.all(languages.map(prepareProjectCopyLocale))
  const settings = { ...createDefaultChatSettingsV3(), playerRole: '', openingSituation: '  ' }
  const originalSettings = JSON.stringify(settings)
  const missing = chatPlanMissingInputsV1(settings, false)
  expect(missing).toEqual(['world', 'playerRole', 'openingSituation', 'characters', 'sourceReview'])
  const distinct = new Set<string>()
  for (const locale of languages) {
    const labels = chatConsultationLabels(locale)
    expect(Object.keys(labels.fields)).toEqual(Object.keys(CHAT_PLAN_FIELDS))
    const fields = Object.values(labels.fields).join(labels.listSeparator)
    const checklist = missing.map(key => labels.requirements[key]).join(labels.listSeparator)
    if (locale === 'zh-CN') expect(labels.fields).toEqual(CHAT_PLAN_FIELDS)
    else expect(fields + checklist + labels.labelSeparator).not.toMatch(/\p{Script=Han}|\/source_|undefined|、|：/u)
    if (locale === 'en') {
      expect(fields).toContain('Player identity, Opening and current conflict')
      expect(checklist).toContain('Enter the player’s fictional identity')
    }
    distinct.add(checklist)
  }
  expect(distinct.size).toBe(languages.length)
  expect(JSON.stringify(settings)).toBe(originalSettings)
  expect(chatPlanMissingInputsV1({ ...settings, playerRole: '任意', openingSituation: 'Bonjour' }, true)).toEqual(['characters', 'sourceReview'])
}, 20000)

it('localizes all registered trait, opening review and compatibility labels with unchanged identifiers', async () => {
  const languages = ['zh-CN','en','fr','de','it','es'] as const
  await Promise.all(languages.map(prepareProjectCopyLocale))
  const originals = [CHAT_ROLE_TRAIT_LABELS, CHAT_OPENING_CHECK_LABELS, CHAT_UPGRADE_BLOCKER_LABELS_V1]
  for (const locale of languages) {
    const labels = [chatRoleTraitLabels(locale), chatOpeningCheckLabels(locale), chatUpgradeBlockerLabels(locale)]
    labels.forEach((group, i) => {
      expect(Object.keys(group)).toEqual(Object.keys(originals[i]))
      if (locale === 'zh-CN') expect(group).toEqual(originals[i])
      else for (const value of Object.values(group)) {
        expect(value.trim()).not.toBe('')
        expect(value).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
      }
    })
  }
}, 20000)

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
