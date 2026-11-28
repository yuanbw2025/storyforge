import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { GENRE_METADATA, getGenreMetadata, buildGenreConstraintContext } from '../../src/lib/ai/genre-metadata'
import { WORK_AUTHORING_INTENT_PROVIDER_V1 } from '../../src/lib/context-gateway/work-intent-provider'
import { verifiedResourceReadPresentationV1 } from '../../src/lib/context-gateway/resource-presentation'
import { workIntentTranslator } from '../../src/i18n/work-intent'
import { translateMarkdown } from '../../src/i18n/markdown'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { formatWorkInfoDate, getWorkGenreOptions, workStatusLabel, assertWorkInfoSources, translateWorkInfo as t } from '../../src/i18n/work-info'
import { GENRE_OPTIONS, WORK_STATUS_LABELS, type WorkStatus } from '../../src/lib/types/project'
import { PROMPT_UI_CATALOGS } from '../../src/i18n/prompt-library'
import ProjectInfoPanel from '../../src/components/project/ProjectInfoPanel'
import { db } from '../../src/lib/db/schema'
import { useProjectStore } from '../../src/stores/project'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { flushPendingEditsV1, pendingEditDiagnosticsV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const mounted: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = []
beforeEach(async () => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })); await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1() })
afterEach(async () => { for (const ui of mounted.splice(0)) { await act(async () => ui.root.unmount()); ui.host.remove() } expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1(); setLang('zh-CN'); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); db.close() })
async function language(locale: typeof SUPPORTED_LOCALES[number]) { await act(async () => { await changeLanguage(locale) }) }
async function settle(predicate: () => boolean) { for (let n = 0; n < 200; n++) { await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) }); if (predicate()) return } throw Error('WORK_INFO_DID_NOT_SETTLE') }
async function seed() {
  const f = await seedCurrentWorkspace('作者原文 {title} 😀', { genres: ['xuanhuan', 'kehuan', '作者自定 {genre}'] })
  await db.works.update(f.scope.workId, { description: '# 作者原文\r\n\r\nOriginal direction {value} 😀  ', targetWordCount: 500000 })
  await useProjectStore.getState().loadProjects()
  return { ...f, project: (await db.projects.get(f.scope.projectId))! }
}
async function mount(f: Awaited<ReturnType<typeof seed>>) {
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); mounted.push({ host, root })
  await act(async () => root.render(<ProjectInfoPanel project={f.project} onUpdate={() => undefined} />))
  await settle(() => host.querySelector<HTMLInputElement>('input[type=text]')?.value === '作者原文 {title} 😀')
  return { host, root }
}
function button(host: HTMLElement, text: string) { const b = [...host.querySelectorAll('button')].find(b => b.textContent === text); if (!b) throw Error('NO_WORK_INFO_BUTTON:'+text); return b }
async function click(host: HTMLElement, text: string) { await act(async () => button(host, text).click()) }
async function input(element: HTMLInputElement | HTMLTextAreaElement, value: string) { await act(async () => { const prototype = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(element, value); element.dispatchEvent(new Event('input', { bubbles: true })) }) }
async function exportHash(projectId: number) { const value = await exportProjectJSON(projectId); value.exportedAt = 0; return hashCanonicalValue(value) }

it.each(SUPPORTED_LOCALES)('%s maps all44 genre choices/10groups/4statuses while preserving original identities, order and shared terms', locale => {
  const original = JSON.stringify(GENRE_OPTIONS), options = getWorkGenreOptions(locale)
  expect(options).toHaveLength(44); expect(new Set(options.map(o => o.group)).size).toBe(10)
  expect(options.map(o => o.value)).toEqual(GENRE_OPTIONS.map(o => o.value))
  for (const [index, option] of options.entries()) {
    expect(option.group).toBe(GENRE_OPTIONS[index].group)
    if (locale === 'zh-CN') expect(option.label).toBe(GENRE_OPTIONS[index].label)
    else expect(option.label + option.groupLabel).not.toMatch(/\p{Script=Han}/u)
    const matches = Object.entries(PROMPT_UI_CATALOGS['zh-CN']).filter(([key, value]) => key.startsWith('genre_') && value === GENRE_OPTIONS[index].label)
    if (matches.length === 1) expect(option.label).toBe((PROMPT_UI_CATALOGS[locale] as Record<string, unknown>)[matches[0][0]])
  }
  for (const status of Object.keys(WORK_STATUS_LABELS) as WorkStatus[]) expect(workStatusLabel(locale, status)).toBe(locale === 'zh-CN' ? WORK_STATUS_LABELS[status] : t(locale, `status_${status}`))
  expect(workStatusLabel(locale, '作者自定状态' as WorkStatus)).toBe('作者自定状态')
  expect(JSON.stringify(GENRE_OPTIONS)).toBe(original)
})
it.each(SUPPORTED_LOCALES)('%s renders owned page text/aria/options and exact author content without a read-time data write', async locale => {
  const f = await seed(), before = await exportHash(f.scope.projectId); await language(locale); const ui = await mount(f)
  expect(ui.host.querySelector('h2')!.textContent).toBe(t(locale, 'heading'))
  expect(ui.host.querySelector('input[type=text]')!.getAttribute('aria-label')).toBe(t(locale, 'titleLabel'))
  expect(ui.host.textContent).toContain(t(locale, 'targetCount', { count: 500000, value: locale === 'zh-CN' ? '50' : new Intl.NumberFormat(locale).format(500000) }))
  const picker = ui.host.querySelector<HTMLButtonElement>(`[aria-label="${t(locale, 'genrePicker')}"]`)!
  await act(async () => picker.click())
  expect(picker.getAttribute('aria-expanded')).toBe('true')
  for (const option of getWorkGenreOptions(locale)) expect(button(ui.host, option.label).getAttribute('aria-pressed')).toBe(String(['xuanhuan', 'kehuan'].includes(option.value)))
  expect(ui.host.textContent).toContain('作者自定 {genre}')
  const original = '# 作者原文\r\n\r\nOriginal direction {value} 😀  '
  const view = ui.host.querySelector('[data-markdown-read-view]')!
  await click(view as HTMLElement, translateMarkdown(locale, 'viewSource'))
  expect(ui.host.querySelector('[data-markdown-source]')!.textContent).toBe(original)
  expect(await exportHash(f.scope.projectId)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s keeps a dirty real Work form and its writer stable across language changes, then persists only author fields', async locale => {
  const f = await seed(), ui = await mount(f), updates: number[] = []
  const count = (_changes: unknown, key: number) => { updates.push(key) }
  db.works.hook('updating', count)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const title = ui.host.querySelector<HTMLInputElement>('input[type=text]')!
    await input(title, 'New author title {value} 😀')
    const before = pendingEditDiagnosticsV1(); await language(locale)
    expect(ui.host.querySelector('input[type=text]')).toBe(title); expect(title.value).toBe('New author title {value} 😀')
    expect(updates).toEqual([]); expect(pendingEditDiagnosticsV1()).toEqual(before)
    await act(async () => { await flushPendingEditsV1() })
    expect(updates).toEqual([f.scope.workId])
    expect((await db.works.get(f.scope.workId))!.title).toBe('New author title {value} 😀')
    expect((await db.works.get(f.scope.workId))!.genres).toEqual(['xuanhuan', 'kehuan', '作者自定 {genre}'])
    expect(Reflect.get((await db.projects.get(f.scope.projectId))!, 'title')).toBeUndefined()
  } finally { db.works.hook('updating').unsubscribe(count) }
})
it('fails closed when an owned genre source changes without its translations', () => {
  const option = GENRE_OPTIONS[0], before = option.label
  try { Reflect.set(option, 'label', 'Changed owned label'); expect(assertWorkInfoSources).toThrow('I18N_WORK_INFO_SOURCE_STALE') } finally { Reflect.set(option, 'label', before) }
})
it.each(SUPPORTED_LOCALES)('%s re-renders a retained actual save failure and preserves the same dirty text until explicit retry', async locale => {
  const f = await seed(), ui = await mount(f), cause = new Error('磁盘 {key} 已满'), attempted: number[] = []
  const reject = (_changes: unknown, key: number) => { attempted.push(key); throw cause }
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const title = ui.host.querySelector<HTMLInputElement>('input[type=text]')!
  await input(title, 'Uncommitted author title {value} 😀')
  db.works.hook('updating', reject)
  try {
    await act(async () => { await expect(flushPendingEditsV1()).rejects.toThrow(cause.message) })
    await language(locale)
    expect(ui.host.querySelector('input[type=text]')).toBe(title)
    expect(title.value).toBe('Uncommitted author title {value} 😀')
    expect(attempted).toEqual([f.scope.workId])
    expect(ui.host.querySelector('[role=alert]')!.textContent).toBe(t(locale, 'unsaved', { detail: t(locale, 'saveFailed') }))
    expect(ui.host.querySelector('details')!.open).toBe(false)
    expect(ui.host.querySelector('details pre')!.textContent).toBe(cause.message)
    expect((await db.works.get(f.scope.workId))!.title).toBe('作者原文 {title} 😀')
  } finally { db.works.hook('updating').unsubscribe(reject) }
  await act(async () => { button(ui.host, t(locale, 'save')).click(); await flushPendingEditsV1() })
  expect((await db.works.get(f.scope.workId))!.title).toBe('Uncommitted author title {value} 😀')
  expect(ui.host.querySelector('[role=alert]')).toBeNull()
  expect(pendingEditDiagnosticsV1().failedKeys).toEqual([])
})
it.each(SUPPORTED_LOCALES)('%s keeps dirty form fields bound to their original owner when the active Work changes', async locale => {
  const first = await seed(), second = await seedCurrentWorkspace('另一个作者作品 {title} 😀')
  await language(locale); const ui = await mount(first)
  const title = ui.host.querySelector<HTMLInputElement>('input[type=text]')!
  await input(title, 'Only first author Work {value} 😀')
  await act(async () => ui.root.render(<ProjectInfoPanel project={second.project} onUpdate={() => undefined} />))
  await settle(() => ui.host.querySelector('fieldset')!.disabled)
  expect(ui.host.textContent).toContain(t(locale, 'ownerRetained', { title: '作者原文 {title} 😀' }))
  await act(async () => { await flushPendingEditsV1() })
  expect((await db.works.get(first.scope.workId))!.title).toBe('Only first author Work {value} 😀')
  expect((await db.works.get(second.scope.workId))!.title).toBe('另一个作者作品 {title} 😀')
  await settle(() => ui.host.querySelector<HTMLInputElement>('input[type=text]')?.value === '另一个作者作品 {title} 😀')
})

it.each(SUPPORTED_LOCALES)('%s sends all44 registered Work genre names into the actual native prompt without changing stored IDs or adding new constraints', async locale => {
  const f = await seed()
  const ids = [...GENRE_OPTIONS.map(option => option.value), 'scifi', ' dongfang ', 'Original custom {genre}']
  await db.works.update(f.scope.workId, { genres: ids, title: 'Original author title', description: 'Original direction', customGenre: '' })
  const before = await exportHash(f.scope.projectId), scope = { ...f.scope, worldGroupId: null }
  const descriptor = (await WORK_AUTHORING_INTENT_PROVIDER_V1.listMetadata({ scope, locale, limit: 1 })).items[0]
  const read = await WORK_AUTHORING_INTENT_PROVIDER_V1.read({ scope, locale, resourceKey: descriptor.resourceKey, depth: 'full', maxTokens: 100000 })
  const display = await verifiedResourceReadPresentationV1(read, locale, descriptor), wt = workIntentTranslator(locale)
  if (locale === 'zh-CN') expect(display.content).toContain(ids.join('、'))
  else {
    for (const option of getWorkGenreOptions(locale)) {
      expect(wt(`workGenre_${option.value}`)).toBe(option.label)
      expect(display.content).toContain(option.label)
    }
    expect(display.content).not.toMatch(/\p{Script=Han}/u)
  }
  expect(read.content).toContain(buildGenreConstraintContext(ids))
  const constrained = new Set(ids.map(id => getGenreMetadata(id.trim())?.id).filter(Boolean))
  for (const genre of GENRE_METADATA) expect(display.content.includes(wt(`genre_${genre.id}`))).toBe(constrained.has(genre.id))
  expect(display.content).toContain(' dongfang '); expect(display.content).toContain('Original custom {genre}')
  expect((await db.works.get(f.scope.workId))!.genres).toEqual(ids)
  expect(await exportHash(f.scope.projectId)).toBe(before)
})

it('requires Work-info visible text/aria to use resources and prevents direct canonical label registries in future UI imports', () => {
  const file = 'src/components/project/ProjectInfoPanel.tsx', text = readFileSync(file, 'utf8'), ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const inspect = (node: ts.Node) => {
    if (ts.isJsxText(node) && node.text.trim()) expect(node.text).toMatch(/^[\p{Symbol}\p{Punctuation}\s]+$/u)
    if (ts.isJsxAttribute(node) && ['aria-label', 'placeholder', 'title'].includes(node.name.getText(ast)) && node.initializer) expect(ts.isStringLiteral(node.initializer)).toBe(false)
    ts.forEachChild(node, inspect)
  }
  inspect(ast)
  for (const dir of ['src/components', 'src/pages']) for (const relative of readdirSync(dir, { recursive: true }).filter((file): file is string => typeof file === 'string' && file.endsWith('.tsx'))) {
    const file = path.join(dir, relative), ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const inspectImport = (node: ts.Node) => {
      if (ts.isImportSpecifier(node) && !node.isTypeOnly && !(node.parent.parent as ts.ImportClause).isTypeOnly) {
        expect(['GENRE_OPTIONS', 'WORK_STATUS_LABELS'], file).not.toContain((node.propertyName ?? node.name).text)
      }
      ts.forEachChild(node, inspectImport)
    }
    inspectImport(ast)
  }
})

it.each(SUPPORTED_LOCALES)('%s formats the actual timestamp and shows invalid data in the selected language without substituting a date', locale => {
  for (const value of [0, 1, 1900000000000]) expect(formatWorkInfoDate(locale, value)).toBe(new Date(value).toLocaleString(locale))
  for (const value of [NaN, Infinity, -Infinity, 1e100]) expect(formatWorkInfoDate(locale, value)).toBe(t(locale, 'invalidDate'))
})
