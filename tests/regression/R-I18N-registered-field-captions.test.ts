import { afterAll, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { FIELD_REGISTRY } from '../../src/lib/registry/field-registry'
import { ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { registeredFieldFirstLabelCopy, registeredFieldFirstLabelText, registeredFirstFieldLabels } from '../../src/i18n/registered-field-captions'

const oldUrl = location.href
history.replaceState(null, '', '/?i18nPreview=1')
vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
afterAll(async () => { await changeLanguage('zh-CN'); expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl) })

it('covers every actual first registry caption in all six locales while preserving Chinese aliases, field order and custom identifiers', async () => {
  const registered = FIELD_REGISTRY.filter(spec => spec.labels?.length), before = JSON.stringify(FIELD_REGISTRY)
  expect(registered.length).toBeGreaterThan(0)
  const legacy = Object.fromEntries(registered.map(spec => [spec.field, spec.labels![0]]))
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await changeLanguage(locale)
    for (const spec of registered) {
      const copy = registeredFieldFirstLabelCopy(spec.target, spec.field), native = registeredFieldFirstLabelText(locale, spec.target, spec.field)
      expect(String(copy)).toBe(spec.labels![0])
      if (spec.target === 'creativeRules' && spec.field === 'narrativePOV') expect(native).toBe('pov')
      else {
        expect(copy).toBeInstanceOf(ProjectCopyFragment)
        expect(native.trim()).not.toBe('')
        if (locale === 'zh-CN') expect(native).toBe(spec.labels![0]); else expect(native).not.toMatch(/\p{Script=Han}/u)
      }
    }
    const flat = registeredFirstFieldLabels(locale)
    expect(Object.keys(flat)).toEqual(Object.keys(legacy))
    if (locale === 'zh-CN') expect(flat).toEqual(legacy)
    for (const custom of ['自订字段 {keep} 😀', '__proto__', 'pov', 'title']) expect(registeredFieldFirstLabelText(locale, 'author-custom-table', custom)).toBe(custom)
  }
  expect(JSON.stringify(FIELD_REGISTRY)).toBe(before)
})

it('fails on changed compiled labels and newly registered untranslated captions without changing the registry', async () => {
  await changeLanguage('en')
  const spec = FIELD_REGISTRY.find(spec => spec.target === 'characters' && spec.field === 'background')!, original = spec.labels
  try {
    spec.labels = ['A changed compiled caption']
    expect(() => registeredFieldFirstLabelCopy(spec.target, spec.field)).toThrow('I18N_REGISTRY_CAPTION_SOURCE_STALE')
  } finally { spec.labels = original }
  const fixture = { target: 'characters', field: 'newFixtureCaption', type: 'string' as const, labels: ['新固定字段'] }
  FIELD_REGISTRY.push(fixture)
  try { expect(() => registeredFieldFirstLabelCopy(fixture.target, fixture.field)).toThrow('I18N_REGISTRY_CAPTION_SOURCE_STALE') }
  finally { expect(FIELD_REGISTRY.pop()).toBe(fixture) }
  await changeLanguage('zh-CN')
  expect(registeredFieldFirstLabelText('zh-CN', spec.target, spec.field)).toBe(original![0])
})
