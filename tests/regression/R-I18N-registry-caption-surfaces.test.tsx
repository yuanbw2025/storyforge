import StateDiffModal from '../../src/components/state/StateDiffModal'
import { stateCardCategoryLabel } from '../../src/i18n/state-card'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { changeLanguage } from '../../src/i18n'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { editorFailureTextV1, editorUiTextV1 } from '../../src/i18n/editor-ui'
import { registeredFieldFirstLabelText } from '../../src/i18n/registered-field-captions'
import { ProjectCopyError } from '../../src/i18n/project-copy-value'
import RegisteredTextReplacePanel from '../../src/components/editor/RegisteredTextReplacePanel'
import { ToastProvider } from '../../src/components/shared/Toast'
import EntityRenamePanel from '../../src/components/editor/EntityRenamePanel'
import FindReplacePanel from '../../src/components/editor/FindReplacePanel'
import * as rename from '../../src/lib/editor/entity-rename'
import type { Character } from '../../src/lib/types'
import { DialogProvider } from '../../src/components/shared/Dialog'
import * as replacements from '../../src/lib/editor/registered-text-replacement'
import { db } from '../../src/lib/db/schema'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { useBackupStore } from '../../src/stores/backup'
import { useWorldviewStore } from '../../src/stores/worldview'
import { useCharacterStore } from '../../src/stores/character'
import { useCodexStore } from '../../src/stores/codex'
import { useChapterStore } from '../../src/stores/chapter'
import { useStoryArcStore } from '../../src/stores/story-arc'
import { useWorldRulesStore } from '../../src/stores/world-rules'

const oldUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeAll(() => { Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true); history.replaceState(null, '', '/'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
beforeEach(async () => {
  await db.delete(); await db.open(); await changeLanguage('en')
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); await changeLanguage('zh-CN'); db.close() })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl); if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct) })
const snapshot = () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
const button = (key: Parameters<typeof editorUiTextV1>[1]) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === editorUiTextV1('en', key))!
const input = async (node: HTMLInputElement, value: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) })
async function settle(check: () => boolean) {
  for (let index = 0; index < 100; index++) { if (check()) return; await act(async () => { await new Promise(resolve => setTimeout(resolve, 2)) }) }
  throw Error('REGISTRY_CAPTION_UI_NOT_SETTLED')
}
const byCaption = (key: Parameters<typeof editorUiTextV1>[1]) =>
  [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === editorUiTextV1('en', key))!
const dismiss = () => act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })

it('keeps the open state review selection and authored values while its categories and timeline priorities follow settings', async () => {
  const diffs = (['character','location','item','faction','event'] as const).map(category => ({
    category, entityName: '作者原名', field: '自定义字段', oldValue: 'Before', newValue: '作者的值',
  }))
  const original = JSON.stringify(diffs)
  await act(async () => root.render(<StateDiffModal diffs={diffs} chapterTitle="作者章节" onConfirm={vi.fn()} onCancel={vi.fn()} />))
  const checkbox = host.querySelector<HTMLInputElement>('input[type=checkbox]')!
  await act(async () => checkbox.click())
  expect(checkbox.checked).toBe(false)
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(host.contains(checkbox)).toBe(true)
    expect(checkbox.checked).toBe(false)
    expect(host.textContent).toContain('作者的值')
    for (const {category} of diffs) expect(host.textContent).toContain(stateCardCategoryLabel(locale, category))
    const priorities = (['storyImportanceMinor','storyImportanceImportant','storyImportanceKey'] as const)
      .map(key => editorUiTextV1(locale, key))
    expect(new Set(priorities).size).toBe(3)
    if (locale === 'de') expect(priorities).toEqual(['Nebenrangig', 'Wichtig', 'Entscheidend'])
    if (locale !== 'zh-CN') expect(priorities.join(' ')).not.toMatch(/\p{Script=Han}|\/source_/u)
  }
  expect(JSON.stringify(diffs)).toBe(original)
}, 30000)

it('changes rename details, warnings, conflicts and an open confirmation without rerunning the preview', async () => {
  const { scope } = await seedCurrentWorkspace('Studio')
  const row: Character = { projectId: scope.projectId, name: 'Mira', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral', shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '[]', arc: '', createdAt: 1, updatedAt: 1 }
  const id = await db.characters.add(stampNewRecord(scope, 'characters', row, { owner: 'world' }))
  const title = '作者标题 {p0} Mira'
  await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, type: 'chapter' as const,
    parentId: null, title, summary: '', order: 0, createdAt: 1, updatedAt: 1 }))
  const before = await snapshot()
  const read = vi.spyOn(rename, 'buildEntityRenamePreview')
  await act(async () => root.render(<ToastProvider><DialogProvider>
    <EntityRenamePanel projectId={scope.projectId} onSelectOutlineNode={() => {}} />
  </DialogProvider></ToastProvider>))
  const option = () => host.querySelector(`option[value="character:${id}"]`)
  await settle(() => !!option())
  expect(option()!.textContent).toContain('Main world or ungrouped')
  const select = host.querySelector('select')!
  await act(async () => { select.value = `character:${id}`; select.dispatchEvent(new Event('change', { bubbles: true })) })
  const field = host.querySelector('input')!
  await input(field, 'Mira')
  await act(async () => byCaption('EntityRenamePanel_77a04454').click())
  await settle(() => !!host.textContent?.includes(getProjectCopy().text('/source_20e36a92f881fcc903b3d5ea')))
  expect(byCaption('EntityRenamePanel_348d808a')).toBeUndefined()
  expect(host.textContent).toContain(getProjectCopy().text('/source_674f7e5fa715bb7f3fb396fd'))
  expect(host.textContent).toContain(title)
  expect(host.textContent!.replace(title, '')).not.toMatch(/\p{Script=Han}|\/source_|\[object Object\]/u)
  for (const locale of ['fr', 'de', 'it', 'es'] as const) {
    await act(async () => { await changeLanguage(locale) })
    const copy = getProjectCopy(locale)
    expect(host.textContent).toContain(copy.text('/source_20e36a92f881fcc903b3d5ea'))
    expect(host.textContent).toContain(copy.text('/source_e0813d878f351fd9786529b0'))
    expect(host.textContent).toContain(copy.text('/source_1924e89767b8c4c00de2269d'))
    expect(option()!.textContent).toContain(copy.text('/source_ef2147677b82f051d3ba06af'))
    expect(field.value).toBe('Mira')
    expect(host.textContent).toContain(title)
  }
  expect(read).toHaveBeenCalledTimes(1)
  await act(async () => { await changeLanguage('en') })
  await input(field, '蓝 {p0}')
  await act(async () => byCaption('EntityRenamePanel_77a04454').click())
  await settle(() => !!byCaption('EntityRenamePanel_348d808a'))
  expect(host.textContent).toContain(getProjectCopy().text('/source_e83892b191de8354afbc6a89'))
  await act(async () => byCaption('EntityRenamePanel_348d808a').click())
  const dialog = host.querySelector('[role="dialog"]')!
  expect(dialog.textContent).toContain('蓝 {p0}')
  expect(dialog.textContent).toContain(editorUiTextV1('en', 'EntityRenamePanel_21d05890'))
  await act(async () => { await changeLanguage('fr') })
  expect(dialog.textContent).toContain(editorUiTextV1('fr', 'EntityRenamePanel_21d05890'))
  expect(dialog.textContent).not.toContain('[object Object]')
  await dismiss()
  expect(await snapshot()).toEqual(before)
})

it('translates only the software caption for an untitled chapter and renders all lines of the replace dialog', async () => {
  const { scope } = await seedCurrentWorkspace('Studio')
  const nodes = [1, 2].map(id => ({ id, projectId: scope.projectId, type: 'chapter' as const, parentId: null,
    title: id === 1 ? '' : '章节#2', summary: '', order: id, createdAt: 1, updatedAt: 1 }))
  const chapters = nodes.map(({ id, title }) => ({ id, projectId: scope.projectId, title, outlineNodeId: id, notes: '',
    content: '<p>Mira</p>', wordCount: 4, order: id, status: 'draft' as const, createdAt: 1, updatedAt: 1 }))
  await act(async () => root.render(<ToastProvider><DialogProvider><FindReplacePanel projectId={scope.projectId}
    outlineNodes={nodes} chapters={chapters} selectedOutlineNodeId={1} onSelectOutlineNode={() => {}} initialScope="book" />
  </DialogProvider></ToastProvider>))
  const fields = host.querySelectorAll<HTMLInputElement>('input')
  await input(fields[0], 'Mira')
  await input(fields[1], 'Noah')
  expect(host.textContent).toContain('Chapter #1')
  expect(host.textContent).toContain('章节#2')
  await act(async () => byCaption('FindReplacePanel_6b8181bc').click())
  const dialog = host.querySelector('[role="dialog"]')!
  expect(dialog.textContent).toContain(editorUiTextV1('en', 'FindReplacePanel_780dd602'))
  await act(async () => { await changeLanguage('de') })
  expect(dialog.textContent).toContain(editorUiTextV1('de', 'FindReplacePanel_f6031c1d'))
  expect(host.textContent).toContain('章节#2')
  await dismiss()
  expect(await db.snapshots.count()).toBe(0)
})

async function fixture(damaged = false) {
  const { scope } = await seedCurrentWorkspace('Author workspace')
  const categoryId = await db.codexCategories.add(stampNewRecord(scope, 'codexCategories', { projectId: scope.projectId, name: '作者分类', key: 'author', icon: 'X', fieldSchema: '[{"key":"body","label":"作者字段","type":"text"}]', order: 0, createdAt: 1, updatedAt: 1 }) as never)
  const id = await db.codexEntries.add(stampNewRecord(scope, 'codexEntries', { projectId: scope.projectId, categoryId, name: '旧城 {keep}', summary: '旧印记', description: '旧地图', fields: damaged ? '{damaged' : '{"body":"旧 {keep}"}', tags: '[]', createdAt: 1, updatedAt: 1 }) as never)
  const original = replacements.previewTextReplacementV1, preview = vi.spyOn(replacements, 'previewTextReplacementV1').mockImplementation(original)
  await act(async () => root.render(<DialogProvider><RegisteredTextReplacePanel projectId={scope.projectId} worldGroupId={null} onEntityRename={vi.fn()}/></DialogProvider>))
  const fields = host.querySelectorAll<HTMLInputElement>('input:not([type])')
  await input(fields[0], '旧'); await input(fields[1], 'new')
  const targets = [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].slice(1)
  await act(async () => { replacements.TEXT_REPLACEMENT_TARGETS.forEach((target, index) => { if (target !== 'codexEntries') targets[index].click() }) })
  return { scope, id, preview, fields }
}

it('switches real replacement preview captions without changing its JSON, then applies and undoes one English request with a native new snapshot name', async () => {
  const { scope, id, preview, fields } = await fixture(), before = await snapshot()
  const originalEntry = Object.fromEntries(Object.entries((await db.codexEntries.get(id))!).filter(([key]) => key !== 'updatedAt'))
  vi.spyOn(useWorldviewStore.getState(), 'loadAll').mockResolvedValue(undefined)
  vi.spyOn(useCharacterStore.getState(), 'loadAll').mockResolvedValue(undefined)
  vi.spyOn(useCodexStore.getState(), 'loadExisting').mockResolvedValue(undefined)
  vi.spyOn(useChapterStore.getState(), 'loadAll').mockResolvedValue(undefined)
  vi.spyOn(useStoryArcStore.getState(), 'loadAll').mockResolvedValue(undefined)
  vi.spyOn(useWorldRulesStore.getState(), 'loadProfile').mockResolvedValue(undefined)
  // The replacement transaction attaches its verification and undo evidence to this row.
  const backup = vi.spyOn(useBackupStore.getState(), 'createSnapshot').mockImplementation(async (projectId, label, type) =>
    db.snapshots.add({ projectId, label, type, data: '{}', size: 2, createdAt: Date.now() }) as Promise<number>)
  await act(async () => button('RegisteredTextReplacePanel_5f422630').click())
  await settle(() => Boolean(host.querySelector('details summary')))
  const value = await preview.mock.results[0].value, original = JSON.stringify(value), display = replacements.textReplacementPreviewPresentationV1(value)
  expect(value.changes).toHaveLength(1); expect(value.protectedNames).toHaveLength(1)
  const summary = host.querySelector('details summary')!, warning = host.querySelector('[class*="bg-warning/10"] p')!, english = warning.textContent
  expect(summary.textContent).toContain('旧城 {keep}'); expect(summary.textContent).toContain(display.changes[0].fields.map(caption => typeof caption === 'string' ? caption : caption.formatNative('en')).join('、'))
  expect(warning.textContent).toBe(display.protectedNames[0].formatNative('en'))
  expect(warning.textContent?.split('旧城 {keep}').join('')).not.toMatch(/\p{Script=Han}/u)
  await act(async () => { await changeLanguage('fr') })
  expect(summary.isConnected).toBe(true); expect(warning.textContent).not.toBe(english); expect(warning.textContent).toBe(display.protectedNames[0].formatNative('fr'))
  expect(fields[0].value).toBe('旧'); expect(fields[1].value).toBe('new'); expect(preview).toHaveBeenCalledOnce(); expect(JSON.stringify(value)).toBe(original)
  expect(await snapshot()).toEqual(before); expect(backup).not.toHaveBeenCalled()
  await act(async () => { await changeLanguage('en') })
  await act(async () => button('FindReplacePanel_8ba8f88e').click())
  const dialog = host.querySelector('[role="dialog"]')!
  const confirm = [...dialog.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === editorUiTextV1('en', 'FindReplacePanel_8ba8f88e'))!
  await act(async () => confirm.click())
  await settle(() => backup.mock.calls.length === 1 && !host.querySelector('[role="dialog"]') && !host.querySelector('details') && !host.querySelector<HTMLFieldSetElement>('fieldset')!.disabled)
  expect(backup).toHaveBeenCalledExactlyOnceWith(scope.projectId, getProjectCopy().text('/source_7644a4c679e0ad5ce4eb6ecc', { p0: '旧' }), 'manual')
  expect((await db.codexEntries.get(id))!.name).toBe('旧城 {keep}'); expect((await db.codexEntries.get(id))!.description).toBe('new地图')
  await act(async () => button('FindReplacePanel_a67f5bc6').click())
  await settle(() => button('FindReplacePanel_a67f5bc6').disabled && !host.querySelector<HTMLFieldSetElement>('fieldset')!.disabled)
  expect(await db.codexEntries.get(id)).toMatchObject(originalEntry); expect(preview).toHaveBeenCalledOnce(); expect(JSON.stringify(value)).toBe(original)
})

it('renders the full known structured-field failure natively while its diagnostic, author input and database remain unchanged', async () => {
  const { preview, fields } = await fixture(true), before = await snapshot()
  await act(async () => button('RegisteredTextReplacePanel_5f422630').click())
  await settle(() => preview.mock.results.length === 1)
  let failure: unknown
  await act(async () => { failure = await preview.mock.results[0].value.catch((cause: unknown) => cause) })
  expect(failure).toBeInstanceOf(ProjectCopyError)
  const known = failure as ProjectCopyError, diagnostic = known.message
  await settle(() => Boolean(host.querySelector('[role="status"]')))
  const notice = host.querySelector('[role="status"]')!
  expect(notice.textContent).toBe(known.formatNative('en')); expect(notice.textContent).toContain(registeredFieldFirstLabelText('en', 'codexEntries', 'fields'))
  expect(notice.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async () => { await changeLanguage('de') })
  expect(notice.textContent).toBe(known.formatNative('de')); expect(notice.textContent).not.toMatch(/\p{Script=Han}/u)
  expect(fields[0].value).toBe('旧'); expect(fields[1].value).toBe('new'); expect(known.message).toBe(diagnostic)
  expect(preview).toHaveBeenCalledOnce(); expect(await snapshot()).toEqual(before)
  const unknown = new Error('Original / 原始诊断 {keep}')
  expect(editorFailureTextV1('en', unknown)).toBe(editorUiTextV1('en', 'failure')); expect(editorFailureTextV1('zh-CN', unknown)).toBe(unknown.message)
})
