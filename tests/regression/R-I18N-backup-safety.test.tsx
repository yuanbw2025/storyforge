import LongformCompletion from '../../src/components/longform/LongformCompletion'
import type { Chapter, OutlineNode } from '../../src/lib/types'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { DialogProvider } from '../../src/components/shared/Dialog'
import ProjectInfoPanel from '../../src/components/project/ProjectInfoPanel'
import { useBeforeUnload } from '../../src/hooks/useBeforeUnload'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { translateBackupSafety as t } from '../../src/i18n/backup-safety'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import { translateWorldGroupSafety as wt, WorldGroupSafetyError } from '../../src/i18n/world-group-safety'
import { translateWorkInfo, workInfoFailureText, workInfoOriginalDiagnostic } from '../../src/i18n/work-info'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { decideBackupBefore, requireBackupBefore, setBackupDialogAdapter } from '../../src/lib/safety/require-backup-before'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { useProjectStore } from '../../src/stores/project'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

const { saveFile } = vi.hoisted(() => ({ saveFile: vi.fn<(...args: [Blob, string]) => Promise<void>>() }))
vi.mock('../../src/lib/platform/save-file', () => ({ saveFile }))
const mounted: { host: HTMLDivElement; root: Root }[] = []
beforeAll(async () => { await Promise.all([import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup')]) }, 30000)
beforeEach(async () => {
  vi.stubEnv('DEV', true); vi.stubEnv('VITEST', ''); vi.stubEnv('NODE_ENV', 'production')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_SAFETY_TEST') }))
  window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); setBackupDialogAdapter(null)
  await db.delete(); await db.open(); saveFile.mockReset().mockResolvedValue(undefined)
  useWorldGroupStore.setState({ groups: [], links: [], activeGroupId: null, loadedScope: null, loading: false })
})
afterEach(async () => {
  for (const { host, root } of mounted.splice(0)) { await act(async () => root.unmount()); host.remove() }
  expect(fetch).not.toHaveBeenCalled(); setBackupDialogAdapter(null); setLang('zh-CN')
  vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); db.close()
})
async function language(locale: LangCode) { await act(async () => { await changeLanguage(locale) }) }
const nextLocale = (locale: LangCode) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
async function mount(children: React.ReactNode = null) {
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); mounted.push({ host, root })
  await act(async () => root.render(<DialogProvider>{children}</DialogProvider>)); return { host, root }
}
async function click(host: HTMLElement, label: string) {
  const button = [...host.querySelectorAll('button')].find(node => node.textContent === label)
  expect(button, label).toBeTruthy(); await act(async () => button!.click())
}
async function dismiss(host: HTMLElement, method: 'close' | 'escape') {
  await act(async () => method === 'close' ? host.querySelector<HTMLButtonElement>('[role=dialog] button[aria-label]')!.click() : document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
}
async function seed() {
  const f = await seedCurrentWorkspace('作者原文 {title} 😀', { genres: ['kehuan'] })
  const view = stampNewRecord(f.scope, 'worldviews', { projectId: f.scope.projectId, worldOrigin: '作者的起源 {origin} 😀', createdAt: 1, updatedAt: 1 }, { owner: 'world' })
  const worldviewId = await db.worldviews.add(view)
  await useWorldGroupStore.getState().loadAll(f.scope)
  return { ...f, worldviewId }
}
async function hash(projectId: number) { const value = await exportProjectJSON(projectId); value.exportedAt = 0; return hashCanonicalValue(value) }
async function begin(f: Awaited<ReturnType<typeof seed>>) {
  let settled = false, result: boolean | undefined, error: unknown
  let promise!: Promise<void>
  await act(async () => { promise = useWorldGroupStore.getState().enableMultiWorld(f.scope).then(value => { result = value; settled = true }, cause => { error = cause; settled = true }) })
  return { promise, settled: () => settled, result: () => result, error: () => error }
}
async function firstQuestion(host: HTMLElement, locale: LangCode) { await vi.waitFor(() => expect(host.querySelector('[role=dialog] h2')?.textContent).toBe(t(locale, 'dangerTitle', { operation: wt(locale, 'enableOperation') }))) }
function assertOwnedDialog(host: HTMLElement, locale: LangCode) {
  const dialog = host.querySelector('[role=dialog]')!, clone = dialog.cloneNode(true) as HTMLElement
  clone.querySelector('[data-i18n-origin=original-diagnostic]')?.remove()
  if (locale !== 'zh-CN') expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
  expect(dialog.querySelector('button[aria-label]')?.getAttribute('aria-label')).not.toBe('common.close')
}
async function assertMigrated(f: Awaited<ReturnType<typeof seed>>, locale: LangCode) {
  const groups = await db.worldGroups.where('projectId').equals(f.scope.projectId).toArray()
  expect(groups).toHaveLength(1); expect(groups[0]).toMatchObject({ name: wt(locale, 'primaryName'), type: 'primary', worldId: f.scope.worldId })
  expect(await db.worldviews.get(f.worldviewId)).toMatchObject({ worldOrigin: '作者的起源 {origin} 😀', worldId: f.scope.worldId, worldGroupId: groups[0].id })
  expect(await db.works.get(f.scope.workId)).toMatchObject({ title: '作者原文 {title} 😀', genres: ['kehuan'] })
  expect(await db.projects.get(f.scope.projectId)).toMatchObject({ enableMultiWorld: true })
  return groups[0]
}

it.each(SUPPORTED_LOCALES)('%s: beforeunload re-renders only its owned default, retains raw/empty messages and never triggers the handler on language change', async locale => {
  const add = vi.spyOn(window, 'addEventListener'), remove = vi.spyOn(window, 'removeEventListener')
  function Harness({ enabled = true, message }: { enabled?: boolean; message?: string }) { useBeforeUnload(enabled, message); return null }
  const ui = await mount(<Harness />)
  const calls = () => add.mock.calls.filter(([name]) => name === 'beforeunload')
  const handler = () => calls().slice(-1)[0]![1] as (event: BeforeUnloadEvent) => unknown
  await language(locale)
  const event = { preventDefault: vi.fn(), returnValue: '' } as unknown as BeforeUnloadEvent
  expect(event.preventDefault).not.toHaveBeenCalled(); expect(handler()(event)).toBe(t(locale, 'unloadDefault')); expect(event.returnValue).toBe(t(locale, 'unloadDefault'))
  await act(async () => ui.root.render(<DialogProvider><Harness message="作者自定提示 {value}" /></DialogProvider>))
  await language(nextLocale(locale)); expect(handler()(event)).toBe('作者自定提示 {value}')
  await act(async () => ui.root.render(<DialogProvider><Harness message="" /></DialogProvider>)); expect(handler()(event)).toBe('')
  const count = calls().length
  await act(async () => ui.root.render(<DialogProvider><Harness enabled={false} /></DialogProvider>)); expect(calls()).toHaveLength(count)
  expect(remove.mock.calls.filter(([name]) => name === 'beforeunload')).toHaveLength(count)
})
it.each(SUPPORTED_LOCALES)('%s: changing language in either backup question cannot authorize migration or mutate data', async locale => {
  const f = await seed(), before = await hash(f.scope.projectId), ui = await mount()
  const first = await begin(f); await firstQuestion(ui.host, 'zh-CN'); const question = ui.host.querySelector('[role=dialog]')
  await language(locale); await firstQuestion(ui.host, locale); expect(ui.host.querySelector('[role=dialog]')).toBe(question); expect(first.settled()).toBe(false); assertOwnedDialog(ui.host, locale)
  await dismiss(ui.host, 'close'); await first.promise; expect(first.result()).toBe(false); expect(await hash(f.scope.projectId)).toBe(before)
  const second = await begin(f); await firstQuestion(ui.host, locale); await click(ui.host, t(locale, 'continue'))
  expect(ui.host.textContent).toContain(t(locale, 'backupQuestion')); await language(nextLocale(locale)); assertOwnedDialog(ui.host, nextLocale(locale)); expect(second.settled()).toBe(false)
  await dismiss(ui.host, 'escape'); await second.promise; expect(second.result()).toBe(false); expect(await hash(f.scope.projectId)).toBe(before); expect(saveFile).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s: explicit consent migrates records once with captured default language and never renames an existing primary on later switches', async locale => {
  const f = await seed(), other = await seedCurrentWorkspace('Other author Work'), otherBefore = await hash(other.scope.projectId)
  await language(locale); const ui = await mount(), op = await begin(f); await firstQuestion(ui.host, locale)
  await click(ui.host, t(locale, 'continue')); const question = ui.host.querySelector('[role=dialog]')
  await language(nextLocale(locale)); expect(ui.host.querySelector('[role=dialog]')).toBe(question); expect(op.settled()).toBe(false)
  await click(ui.host, t(nextLocale(locale), 'backedUpContinue')); await act(async () => op.promise); expect(op.error()).toBeUndefined(); expect(op.result()).toBe(true)
  const primary = await assertMigrated(f, locale), before = await hash(f.scope.projectId)
  await language(nextLocale(nextLocale(locale))); expect(await useWorldGroupStore.getState().ensurePrimaryGroup(f.scope)).toBe(primary.id)
  expect(await hash(f.scope.projectId)).toBe(before); expect(await hash(other.scope.projectId)).toBe(otherBefore); expect(saveFile).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES.flatMap(locale => (['close', 'escape', 'explicit-proceed'] as const).map(choice => ({ locale, choice }))))('$locale: failed download requires a fresh explicit decision ($choice), with a native primary and exact folded diagnostic', async ({ locale, choice }) => {
  const f = await seed(), before = await hash(f.scope.projectId), diagnostic = '磁盘已满 {original} 😀'; await language(locale)
  saveFile.mockRejectedValueOnce(new Error(diagnostic)); const ui = await mount(), op = await begin(f)
  await firstQuestion(ui.host, locale); await click(ui.host, t(locale, 'continue')); await click(ui.host, t(locale, 'backupNow'))
  await vi.waitFor(() => expect(ui.host.textContent).toContain(t(locale, 'failureTitle', { operation: wt(locale, 'enableOperation') })))
  const current = nextLocale(locale); await language(current); assertOwnedDialog(ui.host, current)
  const details = ui.host.querySelector('details')!; expect(details.open).toBe(false); expect(details.querySelector('pre')!.textContent).toBe(diagnostic)
  expect(op.settled()).toBe(false); expect(await hash(f.scope.projectId)).toBe(before); expect(saveFile).toHaveBeenCalledTimes(1)
  if (choice === 'explicit-proceed') await click(ui.host, t(current, 'proceedAnyway')); else await dismiss(ui.host, choice)
  await act(async () => op.promise)
  if (choice === 'explicit-proceed') { expect(op.result()).toBe(true); await assertMigrated(f, locale) }
  else { expect(op.result()).toBe(false); expect(await hash(f.scope.projectId)).toBe(before) }
  expect(saveFile).toHaveBeenCalledTimes(1)
})
it.each(SUPPORTED_LOCALES)('%s: download completion remains the barrier and language changes neither repeat export nor release migration early', async locale => {
  const f = await seed(), before = await hash(f.scope.projectId); await language(locale)
  let release!: () => void; saveFile.mockImplementationOnce(() => new Promise<void>(resolve => { release = resolve }))
  const ui = await mount(), op = await begin(f); await firstQuestion(ui.host, locale); await click(ui.host, t(locale, 'continue')); await click(ui.host, t(locale, 'backupNow'))
  try {
    await vi.waitFor(() => expect(saveFile).toHaveBeenCalledTimes(1)); expect(op.settled()).toBe(false)
    const [blob, filename] = saveFile.mock.calls[0]!, safeOp = wt(locale, 'enableOperation').replace(/[^\p{L}\p{N}_-]/gu, '_')
    expect(blob.size).toBeGreaterThan(0); expect(filename).toContain('storyforge-backup-before-'+safeOp+'-')
    await language(nextLocale(locale)); expect(await hash(f.scope.projectId)).toBe(before); expect(op.settled()).toBe(false); expect(saveFile).toHaveBeenCalledTimes(1)
    await act(async () => { release(); await op.promise }); expect(op.result()).toBe(true); await assertMigrated(f, locale)
  } finally { release?.() }
})
it.each(SUPPORTED_LOCALES)('%s: unknown ownership blocks the migration before assignments and exposes the localized refusal', async locale => {
  const f = await seed(), id = await db.worldviews.add({ projectId: f.scope.projectId, worldOrigin: 'Unknown original owner', createdAt: 1, updatedAt: 1 } as never), original = await db.worldviews.get(id)
  const before = await db.worldviews.toArray()
  await language(locale); const ui = await mount(), op = await begin(f); await firstQuestion(ui.host, locale); await click(ui.host, t(locale, 'continue')); await click(ui.host, t(locale, 'backedUpContinue')); await act(async () => op.promise)
  const cause = op.error(); expect(cause).toBeInstanceOf(WorldGroupSafetyError)
  expect(cause).toMatchObject({ key: 'errorUnresolvedOwnership', params: { table: 'worldviews' } })
  expect(workInfoFailureText(locale, { cause, kind: 'mode' })).toBe(wt(locale, 'errorUnresolvedOwnership', { table: 'worldviews' }))
  expect(await db.worldviews.toArray()).toEqual(before)
  expect(workInfoOriginalDiagnostic(cause)).toBeUndefined(); expect(await db.worldviews.get(id)).toEqual(original)
  expect(await db.worldGroups.where('projectId').equals(f.scope.projectId).count()).toBe(0); expect((await db.projects.get(f.scope.projectId))!.enableMultiWorld).not.toBe(true)
  expect((await db.worldviews.get(f.worldviewId))!.worldGroupId).toBeUndefined()
})
it.each(SUPPORTED_LOCALES)('%s: known refusals preserve legacy Chinese message/name and immutable identity; arbitrary matching text is not guessed', locale => {
  const params = { table: 'worldviews' }, cause = new WorldGroupSafetyError('errorUnassignedRecords', params); params.table = 'changed'
  expect(cause.name).toBe('Error'); expect(cause.message).toBe('有未能确认归属的 worldviews 记录；已撤销本次调整，请先备份并检查数据。'); expect(Object.isFrozen(cause.params)).toBe(true)
  expect(workInfoFailureText(locale, { cause, kind: 'mode' })).toBe(wt(locale, 'errorUnassignedRecords', { table: 'worldviews' }))
  const duplicate = new WorldGroupSafetyError('errorMultiplePrimaries'); expect(duplicate.message).toBe('当前 World 有多个主世界，请先检查已有世界记录。')
  expect(workInfoFailureText(locale, { cause: duplicate, kind: 'mode' })).toBe(wt(locale, 'errorMultiplePrimaries'))
  expect(workInfoFailureText(locale, { cause: new Error(duplicate.message), kind: 'mode' })).toBe(translateWorkInfo(locale, 'modeFailed'))
})
it.each(SUPPORTED_LOCALES)('%s: actual Work-info switch opens the native backup flow and cancellation preserves original data', async locale => {
  const f = await seed(); await useProjectStore.getState().loadProjects(); const project = (await db.projects.get(f.scope.projectId))!, before = await hash(f.scope.projectId)
  await language(locale); const onUpdate = vi.fn(), ui = await mount(<ProjectInfoPanel project={project} onUpdate={onUpdate} />)
  await vi.waitFor(() => expect(ui.host.querySelector<HTMLInputElement>('input[type=text]')?.value).toBe('作者原文 {title} 😀'))
  await act(async () => ui.host.querySelector<HTMLButtonElement>('[aria-label="'+translateWorkInfo(locale, 'multiWorldTitle')+'"]')!.click())
  await firstQuestion(ui.host, locale); assertOwnedDialog(ui.host, locale); await dismiss(ui.host, 'escape')
  await vi.waitFor(() => expect(ui.host.querySelector('[role=dialog]')).toBeNull()); expect(await hash(f.scope.projectId)).toBe(before); expect(onUpdate).not.toHaveBeenCalled()
})
it('updates the optional backup question in place without granting consent on language changes or dismissal', async () => {
  await language('en')
  const { host } = await mount()
  let result!: ReturnType<typeof decideBackupBefore>
  const ask = async () => {
    await act(async () => { result = decideBackupBefore({ operation: () => 'Author {p0} 文', projectId: 7, allowWithoutBackup: true }) })
    await click(host, t('en', 'continue'))
  }
  await ask()
  const prompt = host.querySelector('[role=dialog]')
  for (const locale of SUPPORTED_LOCALES) {
    await language(locale)
    const copy = getProjectCopy(locale)
    expect(host.querySelector('[role=dialog]')).toBe(prompt)
    expect(prompt?.textContent).toContain(copy.text('/source_0e8565af7eef81d0fa3553c0'))
    expect(prompt?.textContent).toContain(copy.text('/source_1752c6287d8a2ca4ea601536'))
    assertOwnedDialog(host, locale)
  }
  await dismiss(host, 'escape')
  await expect(result).resolves.toBe('cancel')
  await language('en')
  await ask()
  await click(host, getProjectCopy().text('/source_1752c6287d8a2ca4ea601536'))
  await expect(result).resolves.toBe('confirmed-without-backup')
  expect(saveFile).not.toHaveBeenCalled()
})
it('keeps the native optional backup confirmation explicit and localized', async () => {
  const operation = 'Author {p0} 文'
  for (const locale of SUPPORTED_LOCALES) {
    await language(locale)
    const copy = getProjectCopy(locale)
    const answers = [true, false, false, true, false, true]
    const confirm = vi.fn((_message: string) => answers.shift() ?? false)
    vi.stubGlobal('confirm', confirm)
    const options = { operation: () => operation, projectId: 7, allowWithoutBackup: true }
    await expect(decideBackupBefore(options)).resolves.toBe('cancel')
    await expect(decideBackupBefore(options)).resolves.toBe('confirmed-without-backup')
    expect(confirm).toHaveBeenCalledTimes(6)
    expect(confirm.mock.calls[1][0]).toBe([t(locale, 'backupQuestion'), copy.text('/source_d771dafcaad4238e9d1fee30')].join('\n\n'))
    expect(confirm.mock.calls[2][0]).toBe([copy.text('/source_b657ff50f618e7c5e1c6e2fc', { p0: operation }), copy.text('/source_4df3c42048e756266038a7ef')].join('\n\n'))
    expect(confirm.mock.calls[2][0]).toContain(operation)
    expect(confirm.mock.calls.slice(3)).toEqual(confirm.mock.calls.slice(0, 3))
  }
  expect(saveFile).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES.flatMap(locale => [
  { answers: [false], proceed: false, count: 1 },
  { answers: [true, false, false], proceed: false, count: 3 },
  { answers: [true, false, true], proceed: true, count: 3 },
  { answers: [true, true], proceed: true, count: 2 },
].map(branch => ({ locale, ...branch }))))('$locale: native fallback preserves the original explicit-decision tree ($count confirmations, $proceed)', async ({ locale, answers, proceed, count }) => {
  const f = await seed(), before = await hash(f.scope.projectId); await language(locale)
  const confirm = vi.fn((_message: string) => answers.shift() ?? false); vi.stubGlobal('confirm', confirm)
  await expect(requireBackupBefore({ operation: () => wt(locale, 'enableOperation'), details: () => wt(locale, 'enableDetails'), projectId: f.scope.projectId })).resolves.toBe(proceed)
  expect(confirm).toHaveBeenCalledTimes(count)
  for (const call of confirm.mock.calls) if (locale !== 'zh-CN') expect(call[0]).not.toMatch(/\p{Script=Han}/u)
  expect(saveFile).toHaveBeenCalledTimes(proceed && count === 2 ? 1 : 0)
  expect(await hash(f.scope.projectId)).toBe(before)
})
it.each(SUPPORTED_LOCALES.flatMap(locale => [false, true].map(proceed => ({ locale, proceed }))))('$locale: failed native backup never leaks its diagnostic into the question or skips explicit decision ($proceed)', async ({ locale, proceed }) => {
  const f = await seed(), before = await hash(f.scope.projectId); await language(locale)
  const answers = [true, true, proceed], confirm = vi.fn((_message: string) => answers.shift() ?? false); vi.stubGlobal('confirm', confirm)
  saveFile.mockRejectedValueOnce(new Error('原始下载错误 {cause}'))
  await expect(requireBackupBefore({ operation: () => wt(locale, 'enableOperation'), projectId: f.scope.projectId })).resolves.toBe(proceed)
  expect(confirm).toHaveBeenCalledTimes(3); expect(confirm.mock.calls[2][0]).toBe([t(locale, 'failureTitle', { operation: wt(locale, 'enableOperation') }), t(locale, 'failureHelp')].join('\n\n'))
  expect(confirm.mock.calls[2][0]).not.toContain('原始下载错误'); expect(await hash(f.scope.projectId)).toBe(before); expect(saveFile).toHaveBeenCalledTimes(1)
})
it.each(SUPPORTED_LOCALES)('%s: actual project deletion translates the complete warning and keeps the other workspace unchanged', async locale => {
  const f = await seed(), other = await seedCurrentWorkspace('Other original Work'), otherBefore = await hash(other.scope.projectId), before = await hash(f.scope.projectId)
  await language(locale); const ui = await mount(); let operation!: Promise<void>
  await act(async () => { operation = useProjectStore.getState().deleteProject(f.scope.projectId) })
  await vi.waitFor(() => expect(ui.host.textContent).toContain(t(locale, 'dangerTitle', { operation: t(locale, 'deleteProject') })))
  expect(ui.host.textContent).toContain(t(locale, 'deleteProjectDetails')); assertOwnedDialog(ui.host, locale)
  await language(nextLocale(locale)); expect(ui.host.textContent).toContain(t(nextLocale(locale), 'deleteProjectDetails')); await dismiss(ui.host, 'escape'); await operation
  expect(await hash(f.scope.projectId)).toBe(before); expect(await hash(other.scope.projectId)).toBe(otherBefore)
  await act(async () => { operation = useProjectStore.getState().deleteProject(f.scope.projectId) })
  await click(ui.host, t(nextLocale(locale), 'continue')); await click(ui.host, t(nextLocale(locale), 'backedUpContinue')); await act(async () => operation)
  expect(await db.projects.get(f.scope.projectId)).toBeUndefined(); expect(await db.works.get(f.scope.workId)).toBeUndefined(); expect(await db.worldviews.get(f.worldviewId)).toBeUndefined()
  expect(await hash(other.scope.projectId)).toBe(otherBefore); expect(saveFile).not.toHaveBeenCalled()
})
it.each(SUPPORTED_LOCALES)('%s: actual world deletion retains author names, cancellation and registry-derived cascade scope', async locale => {
  const f = await seed(), name = '作者的世界 {name} 😀'
  const id = await useWorldGroupStore.getState().createGroup({ projectId: f.scope.projectId, name, description: 'Original group description', type: 'custom', order: 1 }, f.scope)
  const childId = await db.worldviews.add(stampNewRecord(f.scope, 'worldviews', { projectId: f.scope.projectId, worldGroupId: id, worldOrigin: 'Original child origin', createdAt: 1, updatedAt: 1 }, { owner: 'world' }))
  const before = await hash(f.scope.projectId); await language(locale); const ui = await mount(); let operation!: Promise<void>
  await act(async () => { operation = useWorldGroupStore.getState().deleteGroup(id) })
  await vi.waitFor(() => expect(ui.host.textContent).toContain(t(locale, 'dangerTitle', { operation: wt(locale, 'deleteOperation', { name }) })))
  expect(ui.host.textContent).toContain(wt(locale, 'deleteDetails')); expect(ui.host.textContent).toContain(name)
  await language(nextLocale(locale)); expect(ui.host.textContent).toContain(wt(nextLocale(locale), 'deleteOperation', { name })); await dismiss(ui.host, 'close'); await operation
  expect(await hash(f.scope.projectId)).toBe(before)
  await act(async () => { operation = useWorldGroupStore.getState().deleteGroup(id) })
  await vi.waitFor(() => expect(ui.host.querySelector('[role=dialog] h2')?.textContent).toBe(t(nextLocale(locale), 'dangerTitle', { operation: wt(nextLocale(locale), 'deleteOperation', { name }) })))
  await click(ui.host, t(nextLocale(locale), 'continue')); await click(ui.host, t(nextLocale(locale), 'backedUpContinue')); await act(async () => operation)
  expect(await db.worldGroups.get(id)).toBeUndefined(); expect(await db.worldviews.get(childId)).toBeUndefined()
  expect(await db.worldviews.get(f.worldviewId)).toMatchObject({ worldOrigin: '作者的起源 {origin} 😀' }); expect(await db.works.get(f.scope.workId)).toMatchObject({ title: '作者原文 {title} 😀' }); expect(saveFile).not.toHaveBeenCalled()
})
it('uses the selected language for the completion backup suffix and leaves the work title literal', async () => {
  window.history.replaceState(null, '', '/')
  await language('en')
  const title = '作者原名 {p0} 😀'
  const fixture = await seedCurrentWorkspace(title)
  const outlineNodeId = await db.outlineNodes.add(stampNewRecord(fixture.scope, 'outlineNodes', { type: 'chapter', parentId: null, order: 0, title: '终章', summary: '返回故乡', createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as OutlineNode)
  await db.chapters.add(stampNewRecord(fixture.scope, 'chapters', { outlineNodeId, title: '终章', content: '<p>他终于回到故乡。</p>', wordCount: 8, status: 'final', order: 0, notes: '', createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as Chapter)
  const project = (await db.projects.get(fixture.scope.projectId))!
  const { host } = await mount(<LongformCompletion project={project} />)
  const ready = () => host.querySelector<HTMLInputElement>('input[type="checkbox"]')
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) }); expect(ready(), host.innerHTML).toBeTruthy() }, {timeout: 2500})
  expect(ready()!.disabled, host.textContent ?? '').toBe(false)
  await act(async () => ready()!.click())
  await act(async () => host.querySelector<HTMLButtonElement>('button.lf-action-primary')!.click())
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) }); expect(host.querySelector('[role=status]')).toBeTruthy() }, {timeout: 4000})
  expect(saveFile, host.textContent ?? '').toHaveBeenCalledTimes(1)
  expect(saveFile.mock.calls[0][1]).toBe(title + '-final-manuscript-backup.json')
  expect((await db.works.get(fixture.scope.workId))?.title).toBe(title)
}, 20000)

it('keeps explicit caller operation/detail/button text raw instead of inferring owned keys from Chinese', async () => {
  await language('de'); const ui = await mount(); let result!: Promise<boolean>
  await act(async () => { result = requireBackupBefore({ operation: '删除项目', details: '主世界', confirmLabel: '继续', cancelLabel: '取消' }) })
  expect(ui.host.textContent).toContain(t('de', 'dangerTitle', { operation: '删除项目' })); expect(ui.host.textContent).toContain('主世界'); await click(ui.host, '取消'); await expect(result).resolves.toBe(false)
})
it('requires owned backup operation/detail literals in all current callers to go through native display callbacks', () => {
  for (const file of ['src/stores/project.ts', 'src/stores/world-group.ts', 'src/pages/LongformLibraryPage.tsx', 'src/pages/ShortformPage.tsx']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && node.expression.getText(ast) === 'requireBackupBefore') {
        const options = node.arguments[0]; expect(ts.isObjectLiteralExpression(options), file).toBe(true)
        if (ts.isObjectLiteralExpression(options)) for (const property of options.properties) if (ts.isPropertyAssignment(property) && ['operation', 'details'].includes(property.name.getText(ast))) expect(ts.isArrowFunction(property.initializer), file).toBe(true)
      }
      ts.forEachChild(node, visit)
    }; visit(ast)
  }
})
it('rejects future hardcoded owned UI/aria and Chinese safety/default-unload strings', () => {
  for (const file of ['src/components/shared/Dialog.tsx', 'src/hooks/useBeforeUnload.ts', 'src/lib/safety/require-backup-before.ts']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const visit = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) expect(node.text, file).not.toMatch(/\p{Script=Han}/u)
      if (ts.isPropertyAssignment(node) && ['title', 'message', 'confirmText', 'cancelText'].includes(node.name.getText(ast))) expect(ts.isStringLiteral(node.initializer), file).toBe(false)
      if (ts.isJsxText(node) && node.text.trim()) expect(node.text, file).toMatch(/^[\p{Symbol}\p{Punctuation}\s]+$/u)
      if (ts.isJsxAttribute(node) && ['aria-label', 'title', 'placeholder'].includes(node.name.getText(ast))) expect(node.initializer && ts.isStringLiteral(node.initializer), file).toBe(false)
      ts.forEachChild(node, visit)
    }; visit(ast)
  }
})
