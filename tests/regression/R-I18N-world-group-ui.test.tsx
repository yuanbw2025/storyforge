import mainProtocols from '../fixtures/i18n/main-sync-world-protocols-v1.json'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/world-group-ui-v1.json'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { changeLanguage, prepareLocale, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { translateWorldGroup as t, worldGroupNotice, worldGroupFailure, WorldGroupUiError, worldGroupIssueText, worldGroupOriginalDiagnostic, WORLD_GROUP_CATALOGS } from '../../src/i18n/world-group'
import { WorldGroupSafetyError, translateWorldGroupSafety, WORLD_GROUP_SAFETY_CATALOGS } from '../../src/i18n/world-group-safety'
import { WorldGenerationError, translateWorldGeneration } from '../../src/i18n/world-generation'
import { prepareRegisteredContextLocale } from '../../src/i18n/registered-context'
import { prepareWorkIntentLocale } from '../../src/i18n/work-intent'
import { useWorldGroupStore } from '../../src/stores/world-group'
import { TOOL_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-tools'
import { usePromptStore } from '../../src/stores/prompt'
import { FIELD_BY_TARGET } from '../../src/lib/registry/field-registry'
import { WORLD_SUGGEST_FIELDS_V1, WORLDVIEW_EXPAND_FIELDS_V1 } from '../../src/lib/ai/world-group-ai'
import { WORLD_LINK_TYPE_LABELS, type WorldGroup, type WorldGroupLinkType } from '../../src/lib/types/world-group'
import { worldGroupTypeText, worldLinkTypeText, worldCandidateFieldText, assertWorldLinkSources } from '../../src/components/world-group/world-group-presentation'
import Overview from '../../src/components/world-group/WorldGroupOverview'
import Detail from '../../src/components/world-group/WorldGroupDetail'
import Switcher from '../../src/components/world-group/WorldGroupSwitcher'
import Graph from '../../src/components/world-group/WorldRelationGraph'
import Boundary from '../../src/components/world-group/ScopedWorldAuthoringBoundary'
import IssueMessage from '../../src/components/world-group/WorldGroupIssueMessage'
import { registerPendingDraftFlusherV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import * as suggest from '../../src/lib/agent/run/world-suggest-durable'
import * as expand from '../../src/lib/agent/run/worldview-expand-durable'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const mounted: { container: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = []
async function mount(element: ReactNode) {
  const container = document.createElement('div'); document.body.append(container); const root = createRoot(container); mounted.push({ container, root })
  await act(async () => root.render(element))
  return { container, rerender: async (next: ReactNode) => { await act(async () => root.render(next)) } }
}
async function cleanup() { for (const view of mounted.splice(0)) { await act(async () => view.root.unmount()); view.container.remove() } }
async function waitFor<T>(assertion: () => T | Promise<T>): Promise<T> {
  let last: unknown
  for (let n = 0; n < 200; n++) {
    try { let result: T; await act(async () => { result = await assertion() }); return result! } catch (cause) { last = cause }
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
  }
  throw last
}
const fireEvent = {
  click: async (element: HTMLElement) => { await act(async () => element.click()) },
  change: async (element: HTMLInputElement | HTMLTextAreaElement, input: { target: { value: string } }) => { await act(async () => { const proto = element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, input.target.value); element.dispatchEvent(new Event('input', { bubbles: true })) }) },
}
type QueryOptions = { name?: string | RegExp; exact?: boolean }
const matchesName = (element: Element, name: string | RegExp | undefined) => { const text = element.getAttribute('aria-label') ?? element.textContent?.trim() ?? ''; return name === undefined || (typeof name === 'string' ? text === name : name.test(text)) }
const allRoles = (role: string, options: QueryOptions = {}): HTMLElement[] => [...document.body.querySelectorAll<HTMLElement>(role === 'button' ? 'button' : role === 'textbox' ? 'input:not([type]),input[type=text],textarea' : `[role="${role}"]`)].filter(element => matchesName(element, options.name))
const role = (name: string, options: QueryOptions = {}) => { const rows = allRoles(name, options); expect(rows.length, name + ':' + String(options.name)).toBe(1); return rows[0] }
const text = (value: string) => { const result = [...document.body.querySelectorAll<HTMLElement>('*')].find(node => node.textContent?.trim() === value && ![...node.children].some(child => child.textContent?.trim() === value)); expect(result, value).toBeTruthy(); return result! }
const dom = {
  getByRole: role,
  getAllByRole: (name: string, options?: QueryOptions) => { const rows = allRoles(name, options); expect(rows.length).toBeGreaterThan(0); return rows },
  findByRole: (name: string, options?: QueryOptions) => waitFor(() => role(name, options)),
  getByText: text,
  findByText: (value: string) => waitFor(() => text(value)),
  getByPlaceholderText: (value: string) => { const element = [...document.body.querySelectorAll<HTMLInputElement>('input,textarea')].find(node => node.getAttribute('placeholder') === value); expect(element, value).toBeTruthy(); return element! },
}

beforeAll(async () => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1')
  await Promise.all(SUPPORTED_LOCALES.map(locale => Promise.all([
    prepareLocale(locale), prepareRegisteredContextLocale(locale), prepareWorkIntentLocale(locale),
  ])))
  await changeLanguage('zh-CN')
  // A cold CI worker compiles and verifies every real language bundle here.
}, 30_000)
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_WORLD_GROUP_UI') }))
  resetPendingEditCoordinatorForTestsV1(); await db.delete(); await db.open()
  useWorldGroupStore.setState({ groups: [], links: [], activeGroupId: null, loadedScope: null, loading: false })
  usePromptStore.setState({ templates: TOOL_PROMPT_SEEDS.filter(seed => ['world-group.suggest', 'world-group.expand'].includes(seed.moduleKey)).map((seed, index) => ({ ...structuredClone(seed), id: index + 1, createdAt: 1, updatedAt: 1 })), loaded: true, initializationIssue: null })
})
afterEach(async () => { await cleanup(); expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
const next = (locale: LangCode) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
const language = async (locale: LangCode) => { await act(async () => { await changeLanguage(locale) }) }
async function seed() {
  const f = await seedCurrentWorkspace('Original Work', { enableMultiWorld: true })
  const primaryId = await db.worldGroups.add(stampNewRecord(f.scope, 'worldGroups', { projectId: f.scope.projectId, name: 'Original primary', description: 'Original primary description', type: 'primary', order: 0, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldGroup) as number
  const groupId = await db.worldGroups.add(stampNewRecord(f.scope, 'worldGroups', { projectId: f.scope.projectId, name: 'Original secondary', description: 'Original secondary description', type: 'traversal', order: 1, plannedChapterCount: 12, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldGroup) as number
  await useWorldGroupStore.getState().loadAll(f.scope)
  return { ...f, primaryId, groupId, project: (await db.projects.get(f.scope.projectId))!, group: (await db.worldGroups.get(groupId))! }
}
const ownText = (container: HTMLElement) => {
  const clone = container.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-i18n-origin="original-diagnostic"]').forEach(node => node.remove())
  return clone.textContent ?? ''
}
it.each(SUPPORTED_LOCALES)('%s renders complete overview and connection form with native labels and stable values', async locale => {
  const f = await seed(); await language(locale); const view = await mount(<Overview project={f.project} />)
  const add = await dom.findByRole('button', { name: t(locale, 'addWorld') }); await waitFor(() => expect((add as HTMLButtonElement).disabled).toBe(false))
  await fireEvent.click(dom.getByRole('button', { name: t(locale, 'addLink') }))
  const selects = view.container.querySelectorAll('select'), values = [...selects[2].options].map(option => option.value)
  expect(values).toEqual(Object.keys(WORLD_LINK_TYPE_LABELS))
  expect(dom.getByText(t(locale, 'newPassage'))).toBeTruthy(); if (locale !== 'zh-CN') expect(ownText(view.container)).not.toMatch(/\p{Script=Han}/u)
  const input = dom.getByPlaceholderText(t(locale, 'passageNamePlaceholder')) as HTMLInputElement; await fireEvent.change(input, { target: { value: '作者原文 {{literal}} 😀' } }); input.focus()
  const before = await db.worldGroups.toArray(); await language(next(locale))
  expect(input.value).toBe('作者原文 {{literal}} 😀'); expect(document.activeElement).toBe(input)
  expect([...selects[2].options].map(option => option.value)).toEqual(values); expect(await db.worldGroups.toArray()).toEqual(before)
})
it.each(SUPPORTED_LOCALES)('%s keeps dirty detail input/focus/type and author owner during live language switch and explicit save', async locale => {
  const f = await seed(); await language(locale); const view = await mount(<Detail group={f.group} onBack={vi.fn()} />)
  await waitFor(() => expect((dom.getByRole('button', { name: t(locale, 'save'), exact: true }) as HTMLButtonElement).disabled).toBe(false))
  const input = dom.getByRole('textbox', { name: t(locale, 'worldName') }) as HTMLInputElement
  if (locale !== 'zh-CN') expect(ownText(view.container)).not.toMatch(/\p{Script=Han}/u)
  await fireEvent.change(input, { target: { value: '作者原文 {{literal}} 😀' } }); input.focus(); const original = await db.worldGroups.get(f.groupId), options = [...view.container.querySelector('select')!.options].map(option => option.value)
  await language(next(locale)); expect(input.value).toBe('作者原文 {{literal}} 😀'); expect(document.activeElement).toBe(input)
  expect([...view.container.querySelector('select')!.options].map(option => option.value)).toEqual(options); expect(await db.worldGroups.get(f.groupId)).toEqual(original)
  await fireEvent.click(dom.getByRole('button', { name: t(next(locale), 'save'), exact: true }))
  await waitFor(async () => expect((await db.worldGroups.get(f.groupId))!.name).toBe(input.value))
  expect((await db.worldGroups.get(f.groupId))!.worldId).toBe(original!.worldId)
})
it.each(SUPPORTED_LOCALES)('%s renders typed errors in current UI language and folds only exact original diagnostics', async locale => {
  const author = '作者原文 {{name}} 😀', original = new WorldGenerationError('zh-CN', 'errorSuggestExistingName', { name: author }), issue = worldGroupFailure(original, 'suggestFailed')
  await language(locale); const view = await mount(<IssueMessage issue={issue} />)
  expect(view.container.textContent).toBe(translateWorldGeneration(locale, 'errorSuggestExistingName', { name: author })); expect(worldGroupOriginalDiagnostic(issue)).toBeUndefined()
  await language(next(locale)); expect(view.container.textContent).toBe(translateWorldGeneration(next(locale), 'errorSuggestExistingName', { name: author }))
  const raw = Error('原始未知故障 {{literal}} 😀'); await view.rerender(<IssueMessage issue={worldGroupFailure(raw, 'saveFailed')} />)
  expect(worldGroupOriginalDiagnostic(worldGroupFailure(raw, 'saveFailed'))).toBe(raw.message)
  expect(view.container.querySelector('pre')!.textContent).toBe(raw.message); expect((view.container.querySelector('details') as HTMLDetailsElement).open).toBe(false)
  if (next(locale) !== 'zh-CN') expect(ownText(view.container)).not.toMatch(/\p{Script=Han}/u)
})
it.each(SUPPORTED_LOCALES)('%s preserves blocked author scope and never repeats a failed flush solely for language changes', async locale => {
  const f = await seed(), flusher = vi.fn(async () => { throw Error('Original failure') }); registerPendingDraftFlusherV1(flusher); await language(locale)
  const props = { project: f.project, activeGroupId: f.primaryId, children: () => <input defaultValue="Original retained draft" /> }
  const view = await mount(<Boundary {...props} />), input = view.container.querySelector('input')!; input.value = '作者未保存原文 😀'
  await view.rerender(<Boundary {...props} activeGroupId={f.groupId} />); await dom.findByRole('alert'); expect(flusher).toHaveBeenCalledOnce()
  await language(next(locale)); expect(flusher).toHaveBeenCalledOnce(); expect(view.container.querySelector('input')).toBe(input); expect(input.value).toBe('作者未保存原文 😀')
  expect(view.container.querySelector('fieldset')!.disabled).toBe(true)
  if (next(locale) !== 'zh-CN') expect(ownText(view.container)).not.toMatch(/\p{Script=Han}/u)
})
it.each(SUPPORTED_LOCALES)('%s keeps switcher failure, active world and native type captions through language changes', async locale => {
  const f = await seed(), flusher = vi.fn(async () => { throw Error('Original persistence failure') }); registerPendingDraftFlusherV1(flusher); await language(locale)
  const view = await mount(<Switcher />); await fireEvent.click(view.container.querySelector('button')!); await fireEvent.click(dom.getByRole('button', { name: /Original secondary/ })); await dom.findByRole('alert')
  expect(flusher).toHaveBeenCalledOnce(); expect(useWorldGroupStore.getState().activeGroupId).toBe(f.primaryId)
  await language(next(locale)); expect(flusher).toHaveBeenCalledOnce(); expect(useWorldGroupStore.getState().activeGroupId).toBe(f.primaryId)
  expect(dom.getByText(worldGroupTypeText(next(locale), 'traversal'))).toBeTruthy()
  if (next(locale) !== 'zh-CN') expect(ownText(view.container)).not.toMatch(/\p{Script=Han}/u)
})
it.each(SUPPORTED_LOCALES)('%s keeps every graph layout and source values across language changes', async locale => {
  await seed(); await language(locale); const view = await mount(<Graph />), before = structuredClone(useWorldGroupStore.getState().groups)
  for (const mode of ['flow', 'radial', 'ladder', 'tree'] as const) { await fireEvent.click(dom.getByRole('button', { name: t(locale, `layout_${mode}`) })); const transforms = [...view.container.querySelectorAll('g[transform]')].map(n => n.getAttribute('transform')); await language(next(locale)); expect([...view.container.querySelectorAll('g[transform]')].map(n => n.getAttribute('transform'))).toEqual(transforms); await language(locale) }
  expect(useWorldGroupStore.getState().groups).toEqual(before); if (locale !== 'zh-CN') expect(ownText(view.container)).not.toMatch(/\p{Script=Han}/u)
})
it.each(SUPPORTED_LOCALES)('%s reuses registered field/type identities and corrects the original world-group wire-key captions', locale => {
  for (const target of ['worldGroups', 'worldviews'] as const) for (const field of target === 'worldGroups' ? WORLD_SUGGEST_FIELDS_V1 : WORLDVIEW_EXPAND_FIELDS_V1) {
    const spec = FIELD_BY_TARGET.get(target)!.find(row => row.field === field)
    const text = worldCandidateFieldText(locale, target, field, spec); expect(text).not.toBe(field)
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  }
  for (const type of Object.keys(gold.rows[0].metadata.types)) expect(worldGroupTypeText(locale, type as WorldGroup['type'])).toBeTruthy()
  for (const type of Object.keys(WORLD_LINK_TYPE_LABELS)) expect(worldLinkTypeText(locale, type as WorldGroupLinkType)).toBe(t(locale, `link_${type}` as keyof typeof WORLD_GROUP_CATALOGS['zh-CN']))
  expect(worldGroupTypeText(locale, '作者自定义类型' as WorldGroup['type'])).toBe('作者自定义类型')
  expect(worldLinkTypeText(locale, '作者自定义关系' as WorldGroupLinkType)).toBe('作者自定义关系')
})
it.each(SUPPORTED_LOCALES)('%s store errors retain exact old Chinese API diagnostics while visible native identities stay complete', locale => {
  for (const row of gold.storeErrors) {
    const key = row.key as keyof typeof WORLD_GROUP_SAFETY_CATALOGS['zh-CN'], params = key === 'errorFieldText' ? { field: 'description' } : undefined
    const cause = new WorldGroupSafetyError(key as ConstructorParameters<typeof WorldGroupSafetyError>[0], params)
    expect(cause.message).toBe(row.original.replace('${field}', 'description'))
    const issue = worldGroupFailure(cause, 'operationFailed'); expect(worldGroupIssueText(locale, issue)).toBe(translateWorldGroupSafety(locale, key, key === 'errorFieldText' && locale !== 'zh-CN' ? { field: t(locale, 'worldDescription') } : params)); expect(worldGroupOriginalDiagnostic(issue)).toBeUndefined()
    if (locale !== 'zh-CN') expect(worldGroupIssueText(locale, issue)).not.toMatch(/\p{Script=Han}/u)
  }
  const notice = worldGroupNotice('suggestRecovery'); expect(worldGroupIssueText(locale, notice)).toBe(t(locale, 'suggestRecovery'))
  expect(worldGroupIssueText(locale, worldGroupFailure(new WorldGroupUiError('errorWorldLoading'), 'saveFailed'))).toBe(t(locale, 'errorWorldLoading'))
})
it('refuses field/link metadata drift without admitting new fields or changing source identity', () => {
  const field = FIELD_BY_TARGET.get('worldGroups')!.find(spec => spec.field === 'name')!
  expect(() => worldCandidateFieldText('en', 'worldGroups', 'name', { ...field, labels: ['Changed'] })).toThrow('I18N_WORLD_FIELD_SOURCE_STALE')
  expect(() => worldCandidateFieldText('en', 'worldGroups', 'futureField', field)).toThrow('I18N_WORLD_FIELD_SOURCE_STALE')
  const old = WORLD_LINK_TYPE_LABELS.portal; try { WORLD_LINK_TYPE_LABELS.portal = 'Changed'; expect(assertWorldLinkSources).toThrow('I18N_WORLD_LINK_SOURCE_STALE') } finally { WORLD_LINK_TYPE_LABELS.portal = old }
})
it.each(SUPPORTED_LOCALES.flatMap(locale => (['suggest', 'expand'] as const).map(kind => ({ locale, kind }))))('$locale/$kind keeps actual durable candidate, selected fields and one model callback across UI language switch and confirmation', async ({ locale, kind }) => {
  const f = await seed(); await language(locale)
  const old = JSON.parse(readFileSync('tests/fixtures/i18n/world-durable-language-v1.json', 'utf8')).rows[0].outputs
  const runAI = vi.fn(async () => JSON.stringify(kind === 'suggest' ? old.worlds : old.values))
  const generated = kind === 'suggest' ? await suggest.generateWorldSuggestCandidateV1({ scope: f.scope, authorConcept: 'Original author concept', runAI }) : await expand.generateWorldviewExpandCandidateV1({ scope: f.scope, worldGroupId: f.groupId, runAI })
  const binding = generated.snapshot.contract.executionBindings![0]; if (binding.version !== 1) throw Error('EXPECTED_V1_WORLD_BINDING')
  expect(binding.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  const before = await db.works.get(f.scope.workId), view = await mount(kind === 'suggest' ? <Overview project={f.project} /> : <Detail group={f.group} onBack={vi.fn()} />)
  await dom.findByText(t(locale, kind === 'suggest' ? 'suggestNotSaved' : 'expandNotSaved'))
  for (const summary of view.container.querySelectorAll('summary')) await fireEvent.click(summary)
  if (locale !== 'zh-CN') expect(ownText(view.container)).not.toMatch(/\p{Script=Han}/u)
  if (kind === 'suggest') await fireEvent.click(dom.getAllByRole('button', { name: t(locale, 'select'), exact: true })[0])
  await language(next(locale)); expect(runAI).toHaveBeenCalledOnce()
  await fireEvent.click(dom.getByRole('button', { name: t(next(locale), kind === 'suggest' ? 'confirmSelected' : 'confirmSixFields', kind === 'suggest' ? { count: 1 } : undefined) }))
  await waitFor(async () => expect((await db.agentRuns.get(generated.snapshot.run.id))!.status).toBe('completed'))
  expect(runAI).toHaveBeenCalledOnce(); expect(await db.works.get(f.scope.workId)).toEqual(before)
  if (kind === 'suggest') expect(await db.worldGroups.count()).toBe(3)
  else expect((await db.worldviews.where('projectId').equals(f.scope.projectId).filter(row => row.worldGroupId === f.groupId).first())!.worldOrigin).toBe(old.values.worldOrigin)
})
it.each(SUPPORTED_LOCALES)('%s unsaved draft refusal follows language without generation or lost input', async locale => {
  const f = await seed(); await language(locale); await mount(<Detail group={f.group} onBack={vi.fn()} />)
  const expandButton = dom.getByRole('button', { name: t(locale, 'expandWorldview') }); await waitFor(() => expect((expandButton as HTMLButtonElement).disabled).toBe(false))
  const input = dom.getByRole('textbox', { name: t(locale, 'worldName') }) as HTMLInputElement; await fireEvent.change(input, { target: { value: 'Original unsaved draft' } })
  await fireEvent.click(expandButton); await dom.findByText(t(locale, 'unsavedBeforeExpand')); await language(next(locale)); expect(dom.getByText(t(next(locale), 'unsavedBeforeExpand'))).toBeTruthy()
  expect(input.value).toBe('Original unsaved draft'); expect((await db.worldGroups.get(f.groupId))!.name).toBe(f.group.name); expect(await db.agentRuns.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES)('%s localizes only a newly created default name and keeps it when language changes during save', async locale => {
  const f = await seed(); await language(locale); await mount(<Overview project={f.project} />)
  const add = await dom.findByRole('button', { name: t(locale, 'addWorld') }); await waitFor(() => expect((add as HTMLButtonElement).disabled).toBe(false))
  await fireEvent.click(add); await language(next(locale))
  await waitFor(async () => expect(await db.worldGroups.count()).toBe(3))
  const group = (await db.worldGroups.toArray()).find(row => row.id !== f.primaryId && row.id !== f.groupId)!
  expect(group.name).toBe(t(locale, 'newWorld')); expect(group.type).toBe('traversal'); expect(group.worldId).toBe(f.scope.worldId)
  await language(locale); expect((await db.worldGroups.get(group.id!))!.name).toBe(group.name)
})
it('rejects new unregistered owned text in every migrated world component, renderer and store', () => {
  const allowed = new Set([...gold.protocols, ...mainProtocols.tokens.map(row => row.value), ...Object.keys(WORLD_GROUP_CATALOGS['zh-CN']), ...Object.keys(WORLD_GROUP_SAFETY_CATALOGS['zh-CN']), ...SUPPORTED_LOCALES, 'notice', 'failure', 'original-diagnostic', 'img', 'I18N_WORLD_LINK_SOURCE_STALE', 'I18N_WORLD_FIELD_SOURCE_STALE'])
  // Preserve only fragments parsed from the independently captured old wire templates.
  for (const protocol of gold.protocols.filter(value => value.includes('${'))) {
    const original = ts.createSourceFile('original-world-protocol.ts', 'const value = `' + protocol + '`', ts.ScriptTarget.Latest, true)
    const collect = (node: ts.Node) => { if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) allowed.add(node.text.trim()); ts.forEachChild(node, collect) }; collect(original)
  }
  const files = ['WorldGroupOverview.tsx', 'WorldGroupDetail.tsx', 'WorldGroupSwitcher.tsx', 'WorldRelationGraph.tsx', 'ScopedWorldAuthoringBoundary.tsx', 'WorldGroupIssueMessage.tsx', 'world-group-presentation.ts'].map(file => 'src/components/world-group/' + file).concat(['src/stores/world-group.ts', 'src/i18n/world-group.ts'])
  for (const file of files) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const excluded = (node: ts.Node) => { let p: ts.Node | undefined = node.parent; while (p) { if (ts.isImportDeclaration(p) || ts.isTypeNode(p) || (ts.isJsxAttribute(p) && ['className', 'style'].includes(p.name.getText(ast)))) return true; p = p.parent }; return false }
    const walk = (node: ts.Node) => {
      if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) && !excluded(node) && node.text.trim()) {
        expect(node.text, file).not.toMatch(/\p{Script=Han}/u)
        const sortKey = file === 'src/stores/world-group.ts' && node.text === 'id' && ts.isCallExpression(node.parent)
          && node.parent.getText(ast).endsWith(".where('projectId').equals(projectId).sortBy('id')")
        expect(allowed.has(node.text.trim()) || sortKey, file + ': ' + node.text).toBe(true)
      }
      ts.forEachChild(node, walk)
    }; walk(ast)
  }
})
it.each(SUPPORTED_LOCALES)('%s uses the existing plural and number contract for every owned chapter and selection count', locale => {
  for (const key of ['worldsSaved', 'confirmSelected', 'chapterCount', 'plannedChapterSummary'] as const) for (const count of [0, 1, 2, 12345]) {
    const text = t(locale, key, { count }); expect(text).toContain(new Intl.NumberFormat(locale).format(count))
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
  }
})
