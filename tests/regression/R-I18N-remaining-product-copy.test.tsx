import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import TextOpenWorldGameShell from '../../src/components/text-game/TextOpenWorldGameShell'
import RegionCompositeImageEditor from '../../src/components/avg/RegionCompositeImageEditor'
import OutlineGenerationResultPanel from '../../src/components/outline/OutlineGenerationResultPanel'

const locales = ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const
const oldUrl = location.href, oldAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK') }))
})
beforeEach(async () => {
  await changeLanguage('en'); host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); await changeLanguage('zh-CN') })
afterAll(() => {
  expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl)
  if (oldAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', oldAct)
})

it('switches game navigation and an already completed operation announcement without repeating an action', async () => {
  const onExit = vi.fn(), onRecover = vi.fn(), author = 'Auteur 原文 {keep} 😀'
  const props = { sessionKey: 'fixed-copy-i18n', preferenceProductionKey: 'i18n-copy-proof', gameTitle: author, locationTitle: author, sourceLabel: author,
    views: { scene: <input defaultValue={author} />, map: <span>{author}</span>, quests: <span>{author}</span>, character: <span>{author}</span>, more: <span>{author}</span> }, context: author, status: author, onExit, onRecover }
  await act(async () => root.render(<TextOpenWorldGameShell {...props} busy />))
  await act(async () => root.render(<TextOpenWorldGameShell {...props} busy={false} />))
  const input = host.querySelector('input')!, announcement = host.querySelector('[data-testid="text-open-world-operation-announcement"]')!
  const keys = { scene: '/source_f7031b9aa0db417bd1e4073d', map: '/source_41ab2e0ecbec6674679cf06c', quests: '/source_f63fecd6a525b4704b917704', character: '/source_acae74bd42b4e88a0af84292', more: '/source_38844b135cf70dfce3b4fa55' } as const
  const mapButton = host.querySelector<HTMLButtonElement>('[data-open-world-ui-key="navigation.map"]')!
  await act(async () => mapButton.click())
  for (const locale of locales) {
    await act(async () => { expect(await changeLanguage(locale)).toBe(true) })
    for (const [view, key] of Object.entries(keys)) for (const button of host.querySelectorAll(`[data-open-world-ui-key="navigation.${view}"]`)) expect(button.textContent).toBe(getProjectCopy().text(key))
    expect(host.querySelector('[data-open-world-ui-key="navigation.map"]')).toBe(mapButton)
    expect(mapButton.getAttribute('aria-current')).toBe('page')
    expect(announcement.textContent).toBe(getProjectCopy().text('/source_aca32232d628fdf04b4d009a'))
    expect(host.querySelector('input')).toBe(input); expect(input.value).toBe(author); expect(host.textContent).toContain(author)
  }
  expect(onExit).not.toHaveBeenCalled(); expect(onRecover).not.toHaveBeenCalled()
})

it('switches numeric region labels while keeping the same controlled rectangle and inputs', async () => {
  const value = { x: 1234, y: 2345, width: 3456, height: 4567 }, original = JSON.stringify(value), onChange = vi.fn()
  await act(async () => root.render(<RegionCompositeImageEditor label="Auteur 原图" url="data:image/png;base64,AA==" width={100} height={100} value={value} disabled={false} onChange={onChange} />))
  const inputs = [...host.querySelectorAll('input')], values = inputs.map(input => input.value)
  const keys = ['/source_6a24b14f33c72be4faf4fe51', '/source_6f2a4a02e60e067ca778869a', '/source_45ed3d2347f6c9e6b56123df', '/source_6d6656a21414a8d3ca738faa'] as const
  for (const locale of locales) {
    await act(async () => { await changeLanguage(locale) })
    inputs.forEach((input, i) => { expect(host.querySelectorAll('input')[i]).toBe(input); expect(input.value).toBe(values[i]); expect(input.getAttribute('aria-label')).toContain(getProjectCopy().text(keys[i])) })
    expect(host.textContent).toContain('Auteur 原图')
  }
  expect(onChange).not.toHaveBeenCalled(); expect(JSON.stringify(value)).toBe(original)
})

it('updates the existing outline preview directly and confirms once using the original author content', async () => {
  const title = 'Auteur 卷名 {keep} 😀', chapters = [{ title: '章节 libre', summary: 'Author supplied summary' }], original = JSON.stringify(chapters), confirm = vi.fn(), cancel = vi.fn()
  await act(async () => root.render(<OutlineGenerationResultPanel output="" isStreaming={false} error={null} moduleKey="outline.chapter" restructuring={false} previewVolumes={null} previewChapters={chapters} previewTargetId={null} selectedVolumeTitle={title} onStop={vi.fn()} onAccept={vi.fn()} onRetry={vi.fn()} onDismiss={vi.fn()} onConfirmVolumes={vi.fn()} onConfirmChapters={confirm} onCancelPreview={cancel} canAdopt adoptionRecoveryRequired={false} />))
  const confirmButton = [...host.querySelectorAll('button')].find(button => button.textContent?.includes(getProjectCopy().text('/source_f5b25a2f1e5d6ea20ea51453')))!
  await act(async () => confirmButton.click())
  expect(confirm).toHaveBeenCalledOnce()
  for (const locale of locales) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.textContent).toContain(getProjectCopy().text('/source_e00543372a72dcd0268255bb', { p0: title, p1: '1' }))
    expect(host.textContent).toContain(chapters[0].title); expect(host.textContent).toContain(chapters[0].summary)
    expect([...host.querySelectorAll('button')]).toContain(confirmButton)
  }
  expect(confirm).toHaveBeenCalledOnce(); expect(cancel).not.toHaveBeenCalled(); expect(JSON.stringify(chapters)).toBe(original)
})
