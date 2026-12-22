import { ProjectCopyText } from '../../src/i18n/project-copy-value'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { expect, it } from 'vitest'
import { masterResultPartV1, readOnlyCandidateMessageV1, ownedMasterMessageV1, projectOwnedMasterMessageV1, masterMessageViewV1, MASTER_SYSTEM_MESSAGE_KEYS_V1 } from '../../src/i18n/master-message-presentation'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI } from '../../src/i18n/master-ui'
import type { AgentEvent } from '../../src/lib/types/agent-session'
import legacy from '../fixtures/i18n/master-system-messages-legacy-v1.json'

it('localizes only the temporary history notice and preserves candidate bytes and payload', async () => {
  const record = { id: 42, kind: 'candidate', role: 'assistant', content: '  原稿\n{p0} & résultat  ', payload: '{"version":1}' } as AgentEvent
  const before = JSON.stringify(record)
  const history = (['version', 'imported'] as const).map(reason => readOnlyCandidateMessageV1(record, reason))
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    for (const item of history) {
      const view = masterMessageViewV1(locale, item)
      expect(view.body.endsWith(record.content)).toBe(true)
      expect(view.chunks?.[0][1]?.text).toBe(record.content)
      expect(item.payload).toBe(record.payload)
      const heading = view.body.slice(0, -record.content.length)
      expect(heading.trim()).not.toBe('')
      if (locale !== 'zh-CN') expect(heading).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
      expect(masterMessageViewV1(locale, { ...item }).body).toBe(record.content)
    }
  }
  expect(JSON.stringify(record)).toBe(before)
}, 15_000)

it('projects the saved character status receipt without changing its original or accepting extra fields', async () => {
  await prepareProjectCopyLocale('zh-CN')
  const key = '/source_3b1fab82f7174e1149a05705'
  const original = projectCopyTranslator('zh-CN').text(key)
  const part = masterResultPartV1(new ProjectCopyText(key, original))
  const value = ownedMasterMessageV1('zh-CN', [part], { kind: 'harness-lifecycle' })
  const stored = { kind: 'message', role: 'assistant', content: value.content, payload: JSON.stringify(value.payload) } as const
  expect(stored.content).toBe(original)
  for (const target of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(target)
    expect(masterMessageViewV1(target, stored).body).toBe(projectCopyTranslator(target).text(key))
  }
  expect(stored.content).toBe(original)
  expect(() => ownedMasterMessageV1('zh-CN', [{ ...part, params: { p0: 'untrusted' } }])).toThrow()
})

it('re-renders only verified software feedback and leaves names and receipt data exact', async () => {
  await prepareProjectCopyLocale('zh-CN')
  const name = '顾晚 {p0} / Mare'
  const value = ownedMasterMessageV1('zh-CN', [
    { key: '/source_00847e2cf0b111759f400d27', params: { p0: name } },
    { key: '/source_92b8b222b55ee936e012aac4', params: { p0: '' } },
  ], { version: 1, kind: 'harness-lifecycle', lifecycle: { id: 'original' } })
  const stored = { kind: 'message', role: 'assistant', content: value.content, payload: JSON.stringify(value.payload) } as const
  expect(value.payload).toMatchObject({ kind: 'harness-lifecycle', lifecycle: { id: 'original' } })
  for (const target of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(target)
    const view = masterMessageViewV1(target, stored)
    expect(view.body).toContain(name)
    if (target !== 'zh-CN') expect(view.body.replace(name, '')).not.toMatch(/\p{Script=Han}|\/source_|\{p\d+\}/u)
  }
  expect(projectOwnedMasterMessageV1({ ...stored, role: 'user' }, 'en')).toBeUndefined()
  expect(projectOwnedMasterMessageV1({ ...stored, content: 'changed' }, 'en')).toBeUndefined()
  expect(stored.content).toContain('角色')
}, 15_000)

function event(locale: typeof SUPPORTED_LOCALES[number], key: typeof MASTER_SYSTEM_MESSAGE_KEYS_V1[number]): Pick<AgentEvent, 'kind' | 'role' | 'content' | 'payload'> {
  const value = ownedMasterMessageV1(locale, [{ key, params: {} }], { kind: 'existing-host-kind', untouched: { original: 'Author 原文 {value}' } })
  return { kind: 'message', role: 'assistant', content: value.content, payload: JSON.stringify(value.payload) }
}
it.each(SUPPORTED_LOCALES)('%s captures native system text, preserves existing payloads, and projects at all six display languages without rewriting saved data', locale => {
  for (const key of Object.keys(legacy.messages) as Array<keyof typeof legacy.messages>) {
    const source = event(locale, key), original = JSON.stringify(source)
    expect(source.content).toBe(displayMasterUI(locale, key))
    expect(JSON.parse(source.payload)).toMatchObject({ kind: 'existing-host-kind', untouched: { original: 'Author 原文 {value}' } })
    if (locale === 'zh-CN') expect(source.content).toBe(legacy.messages[key].text)
    for (const target of SUPPORTED_LOCALES) {
      const view = projectOwnedMasterMessageV1(source, target)
      expect(view?.text).toBe(displayMasterUI(target, key))
      expect(view?.chunks.flat().map(part => part.text).join('')).toBe(view?.text)
      if (target !== 'zh-CN') expect(view?.text).not.toMatch(/\p{Script=Han}/u)
      expect(JSON.stringify(source)).toBe(original)
    }
  }
})
it.each(SUPPORTED_LOCALES)('%s keeps unknown history and author text exact while showing a native warning for damaged owned metadata', locale => {
  const source = event('zh-CN', 'systemWelcome'), original = JSON.stringify(source)
  expect(masterMessageViewV1(locale, source)).toEqual({ body: displayMasterUI(locale, 'systemWelcome'), original: false })
  expect(masterMessageViewV1(locale, { ...source, role: 'user' })).toEqual({ body: source.content, original: true })
  expect(masterMessageViewV1(locale, { ...source, payload: '{}' })).toEqual({ body: source.content, original: true })
  expect(masterMessageViewV1(locale, { ...source, content: source.content + ' modified' })).toEqual({ body: displayMasterUI(locale, 'systemMessageUnreadable'), original: false, diagnostic: source.content + ' modified' })
  expect(JSON.stringify(source)).toBe(original)
})
it('preserves author/model/legacy content and rejects modified or unrecognized presentation envelopes', () => {
  const source = event('zh-CN', 'systemWelcome')
  const changed = (edit: (value: Record<string, unknown>) => void) => {
    const payload = JSON.parse(source.payload); edit(payload.ownedText)
    return { ...source, payload: JSON.stringify(payload) }
  }
  const cases = [
    { ...source, role: 'user' as const }, { ...source, kind: 'candidate' as const }, { ...source, kind: 'plan' as const },
    { ...source, payload: '{}' }, { ...source, payload: '[' }, { ...source, content: source.content + ' ' },
    changed(value => { value.version = 2 }), changed(value => { value.extra = true }), changed(value => { value.locale = 'en' }),
    changed(value => { value.parts = [{ key: 'systemStopped', params: {} }] }),
    changed(value => { value.parts = [{ key: 'systemWelcome', params: { authorText: 'Injected 原文' } }] }),
    changed(value => { value.witness = 'A'.repeat(64) }), changed(value => { value.parts = [] }),
  ]
  for (const value of cases) { const original = JSON.stringify(value); expect(projectOwnedMasterMessageV1(value, 'en')).toBeUndefined(); expect(JSON.stringify(value)).toBe(original) }
  expect(() => ownedMasterMessageV1('en', [{ key: 'systemWelcome', params: {} }], { ownedText: 'reserved' })).toThrow('I18N_INVALID_MESSAGE_PRESENTATION')
})
