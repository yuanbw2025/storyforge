import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { formatMessage } from '../../src/i18n/message-contract.mjs'
import { summarizeTextOpenWorldReleaseV1 } from '../../src/lib/open-world/player-library'
import TextOpenWorldLauncher from '../../src/components/text-game/TextOpenWorldLauncher'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { useTextOpenWorldPlayerStore } from '../../src/stores/text-open-world-player'
import type { ProductRelease } from '../../src/lib/types'
import {
  createLegacyTextOpenWorldProductRuntimePackageFixtureV1,
  createHybridTextOpenWorldProductRuntimePackageFixtureV1,
  createTextOpenWorldVNextOnlyProductRuntimePackageFixtureV1,
} from '../helpers/text-open-world-product-session'
import { createTextOpenWorldVNextFixture } from '../helpers/text-open-world-vnext-fixture'

const keys = [
  '/source_ef7357a4b6b31d3cc65b3af2', '/source_caa1a06b718c55ccd4094953', '/source_ad1b13372cb41692e796e91e',
  '/source_b4a8479d57f05999ad26ce26', '/source_4d9fb9f3e16c900b96f9aa86', '/source_0ebbc41d7b6f1e2d4df41e38',
  '/source_7bc9a1cfca9100cb8ca36374', '/source_90ab1d50464dd61089765332',
] as const
const release: ProductRelease = { id: 71, projectId: 1, worldId: 2, workId: 3,
  productionKey: 'fixture.i18n-library', productType: 'text-open-world', worldReleaseId: null,
  version: 1, label: '作者 title Français {keep}', manifestJson: '{}', contentHash: 'a'.repeat(64), createdAt: 1 }
const oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
const originalStore = useTextOpenWorldPlayerStore.getState()
beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(async () => { useTextOpenWorldPlayerStore.setState(originalStore); await changeLanguage('zh-CN') })
afterAll(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl)
  if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct)
})

it('loads all eight fixed captions from the six master columns', async () => {
  const table = JSON.parse(readFileSync('i18n/translations.json', 'utf8')) as { rows: unknown[][] }
  for (const locale of SUPPORTED_LOCALES) {
    await prepareProjectCopyLocale(locale)
    for (const key of keys) {
      const reference = key === keys[6] ? ['domain:comic-ui', '/msg_670ec25af8']
        : key === keys[7] ? ['domain:world-rules-ui', '/clear'] : ['domain:project-source', key]
      const row = table.rows.find(row => row[0] === reference[0] && row[1] === reference[1])!
      expect(row).toBeDefined()
      const text = projectCopyTranslator(locale).text(key)
      expect(text).toBe(formatMessage(locale, reference[1], row[SUPPORTED_LOCALES.indexOf(locale) + 2], {}))
      if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    }
  }
}, 20000)

it('localizes all three package shapes and absent defaults while preserving frozen authored text and identity', async () => {
  await prepareProjectCopyLocale('en')
  const native = createTextOpenWorldVNextFixture()
  const manifests = [createTextOpenWorldVNextOnlyProductRuntimePackageFixtureV1(native),
    createHybridTextOpenWorldProductRuntimePackageFixtureV1(native), createLegacyTextOpenWorldProductRuntimePackageFixtureV1()]
  const original = JSON.stringify(manifests)
  for (const [index, manifest] of manifests.entries()) {
    const input = { release, manifest, packageHash: 'package-fixed' }
    const chinese = summarizeTextOpenWorldReleaseV1(input)
    const english = summarizeTextOpenWorldReleaseV1({ ...input, locale: 'en' })
    expect(english.shapeLabel).toBe(projectCopyTranslator('en').text(keys[index]))
    expect({ ...english, shapeLabel: chinese.shapeLabel }).toEqual(chinese)
    expect(english.sourceHash).toBe(manifest.sourceWorld.contentHash)
    expect(english.releaseHash).toBe(release.contentHash)
  }
  expect(JSON.stringify(manifests)).toBe(original)
  const legacy = createLegacyTextOpenWorldProductRuntimePackageFixtureV1()
  legacy.definition.description = ''; legacy.adventure = undefined; legacy.interaction = undefined
  const absentBytes = JSON.stringify(legacy)
  expect(summarizeTextOpenWorldReleaseV1({ release, manifest: legacy, packageHash: 'fixed', locale: 'en' }))
    .toMatchObject({ description: projectCopyTranslator('en').text(keys[3]), protagonistName: projectCopyTranslator('en').text(keys[4]),
      protagonistDescription: projectCopyTranslator('en').text(keys[5]) })
  expect(JSON.stringify(legacy)).toBe(absentBytes)
  legacy.definition.description = '一款可离线运行的文字开放世界游戏。'
  expect(summarizeTextOpenWorldReleaseV1({ release, manifest: legacy, packageHash: 'fixed', locale: 'en' }).description)
    .toBe('一款可离线运行的文字开放世界游戏。')
})

it('refreshes the real launcher caption and description on language switch without loading or rewriting releases', async () => {
  const manifest = createLegacyTextOpenWorldProductRuntimePackageFixtureV1()
  manifest.definition.title = release.label; manifest.definition.description = ''
  const item = { release, manifest, packageHash: 'fixed', error: '' }, original = JSON.stringify(item), load = vi.fn()
  useTextOpenWorldPlayerStore.setState({ releases: [item], sessions: [], loading: false, busy: false, error: '', issue: null, load })
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host)
  try {
    await act(async () => { await changeLanguage('en'); root.render(<DialogProvider><TextOpenWorldLauncher scope={{ projectId: 1, worldId: 2, workId: 3 }} worldGroupId={null}/></DialogProvider>) })
    const card = host.querySelector<HTMLButtonElement>('button[data-release-id="71"]')!
    expect(card).not.toBeNull()
    expect(card.textContent).toContain(projectCopyTranslator('en').text(keys[2]))
    expect(card.textContent).toContain(projectCopyTranslator('en').text(keys[3]))
    await act(async () => { await changeLanguage('de') })
    expect(host.querySelector('button[data-release-id="71"]')).toBe(card)
    expect(card.textContent).toContain(projectCopyTranslator('de').text(keys[2]))
    expect(card.textContent).toContain(projectCopyTranslator('de').text(keys[3]))
    expect(card.textContent).toContain(release.label)
    expect(load).not.toHaveBeenCalled(); expect(JSON.stringify(item)).toBe(original)
  } finally { await act(async () => root.unmount()); host.remove() }
})
