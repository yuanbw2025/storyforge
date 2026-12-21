import { projectCopyBucket } from '../../src/i18n/project-copy-core.mjs'
import { translate as translateCore } from '../../src/i18n/core'
import ts from 'typescript'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter, Routes, Route } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace, currentWorkFixtureRecordV1 } from '../helpers/current-workspace'
import { changeLanguage, setLang, type LangCode } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { WORLD_ENGINE_CATALOGS, translateWorldEngine as t, formatWorldEngineDate, worldEngineFailureText, worldEngineOriginalDiagnostic } from '../../src/i18n/world-engine'
import { WORKSPACE_SAFETY_CATALOGS, WorkspaceSafetyError, translateWorkspaceSafety } from '../../src/i18n/workspace-safety'
import { WORK_KIND_CATALOGS } from '../../src/i18n/work-kind'
import { WORLD_PAGES, worldModulePath } from '../../src/components/world-engine/navigation'
import { assertWorldNavigationSources, getWorldNavigation, worldDomainLabel } from '../../src/components/world-engine/world-engine-presentation'
import { loadWorldProjection } from '../../src/lib/world-engine/domain'
import { updateWorldDraftMetadata } from '../../src/lib/world-engine/draft'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { listWorldWorks, switchActiveWork, buildWorkRecord, updateWorkTitle } from '../../src/lib/workspace/works'
import Manager from '../../src/components/world-engine/WorldWorkManager'
import Summary from '../../src/components/world-engine/WorldDraftSummary'
import Page from '../../src/pages/WorldEnginePage'
import KindBadge, { workKindLabel } from '../../src/components/work/WorkKindBadge'
import Issue from '../../src/components/world-engine/WorldEngineIssueMessage'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { registerPendingDraftFlusherV1, resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import gold from '../fixtures/i18n/world-shell-v1.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const roots: { root: ReturnType<typeof createRoot>; node: HTMLDivElement }[] = []
async function mount(child: ReactNode) { const node = document.createElement('div'); document.body.append(node); const root = createRoot(node); roots.push({ root, node }); await act(async () => root.render(child)); return node }
async function until(check: () => void | Promise<void>) { let last: unknown; for (let n = 0; n < 200; n++) { try { await act(check); return } catch (e) { last = e } await act(async () => { await new Promise(r => setTimeout(r, 5)) }) } throw last }
async function click(node: HTMLElement) { await act(async () => node.click()) }
async function fill(node: HTMLInputElement, value: string) { await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', { bubbles: true })) }) }
const button = (label: string) => { const nodes = [...document.querySelectorAll('button')].filter(n => (n.getAttribute('aria-label') ?? n.textContent?.trim()) === label); expect(nodes.length, label).toBe(1); return nodes[0] }
const locale = async (l: LangCode) => { await act(async () => { await changeLanguage(l) }) }
const next = (l: LangCode) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(l) + 1) % SUPPORTED_LOCALES.length]
async function fixture() {
 const f = await seedCurrentWorkspace('Author world 世界', { purpose: 'world-engine' })
 await db.worlds.update(f.scope.worldId, { description: 'Author description 原文', updatedAt: 1700000000000 })
 const second = await db.works.add(currentWorkFixtureRecordV1({ projectId: f.scope.projectId, worldId: f.scope.worldId, title: 'Second author work 第二部', status: 'ongoing' }))
 return { ...f, second }
}
beforeEach(async () => { window.history.replaceState(null, '', '/'); vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(() => {}); vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => {}); await db.delete(); await db.open(); resetPendingEditCoordinatorForTestsV1(); setLang('zh-CN') })
afterEach(async () => { for (const { root, node } of roots.splice(0)) { await act(async () => root.unmount()); node.remove() } resetPendingEditCoordinatorForTestsV1(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

it.each(SUPPORTED_LOCALES)('%s preserves every canonical navigation identity, order and route', l => {
 assertWorldNavigationSources(); const n = getWorldNavigation(l)
 expect(n.pages.map(p => ({ id: p.id, modules: p.modules?.map(m => m[0]) }))).toEqual(WORLD_PAGES.map(p => ({ id: p.id, modules: p.modules?.map(m => m[0]) })))
 expect(n.contentPages.map(p => p.id)).toEqual(['basics', 'nature', 'society', 'characters', 'history', 'story', 'multiverse', 'map'])
 for (const page of n.pages) { expect(page.label).toBe(t(l, `page_${page.id}` as keyof typeof WORLD_ENGINE_CATALOGS['zh-CN'])); for (const [id] of page.modules ?? []) expect(worldModulePath(7, id, new URLSearchParams('chapter=19&section=old&mode=old'))).toContain(`project=7&module=${id}`) }
 expect(worldModulePath(7, 'power-system')).toBe('/world/basics?originField=power&project=7&module=worldview-origin')
 expect(worldModulePath(7, 'version-history')).toBe('/world/versions?project=7')
 expect(worldModulePath(7, 'export')).toBe('/world/settings?project=7&module=data-management')
})
it('rejects stale navigation source metadata instead of silently missing a new translation', () => { const old = WORLD_PAGES[0].label; try { WORLD_PAGES[0].label = 'Changed source'; expect(() => assertWorldNavigationSources()).toThrow('I18N_WORLD_NAV_SOURCE_STALE') } finally { WORLD_PAGES[0].label = old } })
it.each(SUPPORTED_LOCALES)('%s translates actual draft domain metadata without mutating the semantic projection', async l => {
 const f = await fixture(), p = await loadWorldProjection(f.project), original = structuredClone(p)
 for (const d of Object.values(p.domains)) expect(worldDomainLabel(l, d)).toBe(t(l, `domain_${d.key.split('-').join('_')}` as keyof typeof WORLD_ENGINE_CATALOGS['zh-CN']))
 expect(p).toEqual(original); expect(Object.keys(p.domains)).toHaveLength(10)
 await prepareProjectCopyLocale(l)
 const localized = await loadWorldProjection(f.project, l)
 expect(localized.domains.foundation).toEqual({ ...original.domains.foundation,
   description: projectCopyTranslator(l).text('/source_1cc664498a1cbeedea243f71') })
 await locale(l); const node = await mount(<Summary project={f.project}/>); await until(() => expect(node.querySelectorAll('dt')).toHaveLength(10))
 expect(node.textContent).toContain(t(l, 'summaryCounts', { count: 0, active: 0, total: p.domains.foundation.tableCount }))
 await locale(next(l)); expect(node.textContent).toContain(t(next(l), 'summaryHeading')); expect(await loadWorldProjection(f.project)).toEqual(original)
})
it.each(SUPPORTED_LOCALES)('%s preserves work classification and updates its shared badge live', async l => {
 const cases = [{ kind: 'screenplay', novelProfile: null, key: 'screenplay' }, { kind: 'comic', novelProfile: null, key: 'comic' }, { kind: 'motion-drama', novelProfile: null, key: 'motionDrama' }, { kind: 'novel', novelProfile: 'short', key: 'shortNovel' }, { kind: 'novel', novelProfile: 'long', key: 'longNovel' }] as const
 await locale(l); const node = await mount(<>{cases.map(c => <KindBadge key={c.key} work={c}/>)}</>)
 for (const c of cases) expect(workKindLabel(c, l)).toBe(WORK_KIND_CATALOGS[l][c.key])
 for (const key of ['screenplay', 'comic', 'motionDrama'] as const) expect(WORK_KIND_CATALOGS[l][key]).toBe(translateCore(l, `nav.${key}`))
 await locale(next(l)); for (const c of cases) expect(node.textContent).toContain(WORK_KIND_CATALOGS[next(l)][c.key])
})
it.each(SUPPORTED_LOCALES)('%s preserves a focused Work draft across language changes and creates/switches only on author action', async l => {
 const f = await fixture(), changed = vi.fn(); await locale(l); await mount(<DialogProvider><Manager scope={f.scope} onChanged={changed}/></DialogProvider>)
 await until(() => expect(document.body.textContent).toContain('Second author work 第二部')); await click(button(t(l, 'newWork')))
 const input = document.querySelector('input')!; await fill(input, 'Retained work 作品 😀'); input.focus(); const before = await db.works.toArray()
 await locale(next(l)); expect(document.activeElement).toBe(input); expect(input.value).toBe('Retained work 作品 😀'); expect(await db.works.toArray()).toEqual(before); expect(changed).not.toHaveBeenCalled()
 await click(button(t(next(l), 'createAndSwitch'))); await until(async () => { expect(changed).toHaveBeenCalledTimes(1); expect((await db.works.toArray()).length).toBe(3) })
 const project = await db.projects.get(f.scope.projectId); expect((await db.works.get(project!.activeWorkId!))!.title).toBe('Retained work 作品 😀'); expect((await db.worlds.get(f.scope.worldId))!.name).toBe('Author world 世界')
})
it.each(SUPPORTED_LOCALES)('%s updates an open destructive dialog while retaining author identity and cancellation', async l => {
 const f = await fixture(), changed = vi.fn(); await locale(l); await mount(<DialogProvider><Manager scope={f.scope} onChanged={changed}/></DialogProvider>); await until(() => expect(document.body.textContent).toContain('Second author work 第二部'))
 await click(button(t(l, 'deleteWorkLabel', { title: 'Second author work 第二部' }))); const before = await db.works.toArray()
 await locale(next(l)); expect(document.querySelector('[role=dialog]')!.textContent).toContain(t(next(l), 'deleteWorkQuestion', { title: 'Second author work 第二部' })); expect(await db.works.toArray()).toEqual(before)
 await click(document.querySelector<HTMLButtonElement>('[role=dialog] button[aria-label]')!); expect(await db.works.toArray()).toEqual(before); expect(changed).not.toHaveBeenCalled()
 await click(button(t(next(l), 'deleteWorkLabel', { title: 'Second author work 第二部' }))); await click(button(t(next(l), 'delete'))); await until(async () => { expect(await db.works.get(f.second)).toBeUndefined(); expect(changed).toHaveBeenCalledTimes(1) }); expect(await db.worlds.get(f.scope.worldId)).toBeTruthy(); expect(await db.works.get(f.scope.workId)).toBeTruthy()
})
it.each(SUPPORTED_LOCALES)('%s keeps failed-save drafts and does not retry merely because language changes', async l => {
 const f = await fixture(), changed = vi.fn(), fail = vi.fn(async () => { throw new Error('Original diagnostic 原因') }), unregister = registerPendingDraftFlusherV1(fail)
 await locale(l); await mount(<DialogProvider><Manager scope={f.scope} onChanged={changed}/></DialogProvider>); await until(() => expect(document.body.textContent).toContain('Second author work 第二部')); await click(button(t(l, 'newWork'))); const input = document.querySelector('input')!; await fill(input, 'Retained failed draft 原文'); await click(button(t(l, 'createAndSwitch')))
 await until(() => expect(document.querySelector('[role=alert]')).toBeTruthy()); const before = await db.works.toArray(); await locale(next(l)); expect(input.value).toBe('Retained failed draft 原文'); expect(fail).toHaveBeenCalledTimes(1); expect(changed).not.toHaveBeenCalled(); expect(await db.works.toArray()).toEqual(before)
 expect(document.querySelector('[role=alert] span')!.textContent).toBe(t(next(l), 'createFailed')); expect(document.querySelector('[data-i18n-origin=original-diagnostic]')!.textContent).toContain('Original diagnostic 原因'); unregister()
})
it.each(SUPPORTED_LOCALES)('%s keeps outer world-creation form and focus across live switches without writes', async l => {
 await fixture(); await locale(l); await mount(<MemoryRouter initialEntries={['/world/worlds?create=1']}><DialogProvider><Routes><Route path="/world/:pageId" element={<Page/>}/></Routes></DialogProvider></MemoryRouter>); await until(() => expect(document.querySelector('.lf-library-grid article')).toBeTruthy())
 const input = document.querySelector<HTMLInputElement>('input[maxlength="200"]')!; await fill(input, 'Unsaved world 世界'); input.focus(); const before = { projects: await db.projects.toArray(), worlds: await db.worlds.toArray(), works: await db.works.toArray() }
 await locale(next(l)); expect(input.value).toBe('Unsaved world 世界'); expect(document.activeElement).toBe(input); expect(document.body.textContent).toContain(t(next(l), 'createWorld')); expect({ projects: await db.projects.toArray(), worlds: await db.worlds.toArray(), works: await db.works.toArray() }).toEqual(before)
})
it('keeps all ten legacy service messages byte exact and renders finite native failures', async () => {
 const old = gold.sourceOwnedRows.filter(r => r.file.endsWith('/draft.ts') || r.file.endsWith('/works.ts') || r.file.endsWith('/domain.ts')).map(r => r.value)
 // Additional service diagnostics from the #991 mainline, captured before localization.
 const added = new Map(Object.entries({
  errorSelectMetadata: '请选择需要修改的世界信息',
  errorMetadataNotSaved: '原世界信息未保存',
  errorActiveWorkChanged: '[works] 当前世界的活动作品已变更',
  errorWorkOutsideWorld: '[works] 作品不属于当前世界',
  errorShortProductionWrongWork: '[works] 短篇生产记录不属于该作品',
  errorShortConversionNotSaved: '[works] 短篇转换来源未保存',
  errorWorkModeNotSaved: '[works] 作品创作模式未保存',
  errorWorkSettingsNotSaved: '[works] 原作品设置未保存',
  errorWorkSettingsReadback: '[works] 无法回读原作品设置',
  errorPolicyWorkMissing: '章后策略找不到当前作品。',
  errorPolicySave: '章后策略未能保存。',
  errorPolicyVerification: '章后策略保存后未能核对。',
 }))
 const keys = Object.keys(WORKSPACE_SAFETY_CATALOGS['zh-CN']) as ConstructorParameters<typeof WorkspaceSafetyError>[0][]
 expect(keys).toHaveLength(10 + added.size)
 for (const key of added.keys()) expect(keys).toContain(key)
 for (const key of keys) {
  const e = new WorkspaceSafetyError(key)
  if (added.has(key)) expect(e.message).toBe(added.get(key))
  else expect(old).toContain(e.message)
  for (const l of SUPPORTED_LOCALES) { expect(worldEngineFailureText(l, { cause: e, fallback: 'operationFailed' })).toBe(translateWorkspaceSafety(l, key)); expect(worldEngineOriginalDiagnostic(e)).toBeUndefined() }
 }
 const f = await fixture(); await expect(updateWorldDraftMetadata(f.scope, { name: ' ', description: '' }, 1700000000000)).rejects.toMatchObject({ key: 'errorMetadataLength' }); await expect(updateWorldDraftMetadata(f.scope, { name: 'valid', description: '' }, 0)).rejects.toMatchObject({ key: 'errorMetadataStale' }); const other = await seedCurrentWorkspace('Other world'); await expect(listWorldWorks(f.scope.projectId, other.scope.worldId)).rejects.toMatchObject({ key: 'errorWorldWorkspace' }); await expect(switchActiveWork(f.scope.projectId, other.scope.workId)).rejects.toMatchObject({ key: 'errorWorkWorkspace' }); expect(() => buildWorkRecord({ projectId: f.scope.projectId, worldId: f.scope.worldId, fallback: f.work, create: { title: ' ' }, now: 1 })).toThrow(WorkspaceSafetyError)
})
it('localizes owned work errors without revealing legacy Chinese as an original diagnostic', async () => {
 const f = await fixture()
 const failure = await updateWorkTitle(f.scope, ' ').catch(error => error)
 expect(failure).toBeInstanceOf(Error)
 expect(worldEngineOriginalDiagnostic(failure)).toBeUndefined()
 await prepareProjectCopyLocale('en')
 expect(worldEngineFailureText('en', { cause: failure, fallback: 'operationFailed' })).toBe('Enter a work title of 1–200 characters')
 expect(failure.message).toBe('请填写 1～200 字的作品名称')
})
it.each(SUPPORTED_LOCALES)('%s formats plural record counts and dates using the selected locale', l => {
 for (const count of [0, 1, 2, 12345]) expect(t(l, 'summaryCounts', { count, active: 2, total: 10 })).toContain(new Intl.NumberFormat(l).format(count))
 expect(formatWorldEngineDate(l, 1700000000000)).toBe(new Date(1700000000000).toLocaleDateString(l)); expect(formatWorldEngineDate(l, NaN)).toBe(t(l, 'invalidDate'))
})
it.each(SUPPORTED_LOCALES)('%s updates typed and unknown diagnostics without guessing or mutating originals', async l => {
 await locale(l); const cause = new Error('Original diagnostic 原因 {{literal}}'), node = await mount(<Issue failure={{ cause, fallback: 'operationFailed' }}/>)
 expect(node.querySelector('span')!.textContent).toBe(t(l, 'operationFailed')); expect(node.querySelector('pre')!.textContent).toBe(cause.message); await locale(next(l)); expect(node.querySelector('span')!.textContent).toBe(t(next(l), 'operationFailed')); expect(node.querySelector('pre')!.textContent).toBe(cause.message)
})
it('keeps the original Chinese navigation metadata and covers every full migrated component with no inline Han', () => {
 expect(gold.rows).toHaveLength(20); expect(gold.sourceOwnedRows).toHaveLength(212)
 for (const file of ['src/pages/WorldEnginePage.tsx', 'src/components/world-engine/WorldDraftSummary.tsx', 'src/components/world-engine/WorldWorkManager.tsx', 'src/components/work/WorkKindBadge.tsx']) expect(readFileSync(resolve(file), 'utf8')).not.toMatch(/\p{Script=Han}/u)
 for (const page of WORLD_PAGES) { expect(gold.sourceOwnedRows.some(r => r.file.endsWith('/navigation.ts') && r.value === page.label)).toBe(true) }
})

it('rejects new unregistered owned English or Chinese text across the migrated shell and presenters', () => {
 const allowed = new Set<string>([...gold.protocols, ...Object.keys(WORLD_ENGINE_CATALOGS['zh-CN']), ...Object.keys(WORK_KIND_CATALOGS['zh-CN']), ...SUPPORTED_LOCALES, 'operationFailed', 'loadFailed', 'switchFailed', 'createFailed', 'deleteFailed', 'original-diagnostic', 'page_', 'description_', 'module_', 'domain_', 'I18N_WORLD_NAV_SOURCE_STALE:', 'I18N_WORLD_DOMAIN_SOURCE_STALE:'])
 for (const protocol of gold.protocols.filter(v => v.includes('${'))) {
  const original = ts.createSourceFile('old-wire.ts', 'const value = `' + protocol + '`', ts.ScriptTarget.Latest, true)
  const collect = (n: ts.Node) => { if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) allowed.add(n.text.trim()); ts.forEachChild(n, collect) }; collect(original)
 }
 const files = ['src/pages/WorldEnginePage.tsx', 'src/components/world-engine/WorldDraftSummary.tsx', 'src/components/world-engine/WorldWorkManager.tsx', 'src/components/world-engine/WorldEngineIssueMessage.tsx', 'src/components/world-engine/world-engine-presentation.ts', 'src/components/work/WorkKindBadge.tsx', 'src/i18n/world-engine.ts', 'src/i18n/work-kind.ts']
 for (const file of files) {
  const ast = ts.createSourceFile(file, readFileSync(resolve(file), 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const excluded = (node: ts.Node) => { for (let p: ts.Node | undefined = node.parent; p; p = p.parent) if (ts.isTypeNode(p) || ts.isImportDeclaration(p) || (ts.isJsxAttribute(p) && ['className', 'style'].includes(p.name.getText(ast)))) return true; return false }
  const walk = (n: ts.Node) => { if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || ts.isJsxText(n)) && !excluded(n) && n.text.trim()) {
    expect(n.text, file).not.toMatch(/\p{Script=Han}/u)
    const releaseParam = file === 'src/pages/WorldEnginePage.tsx' && n.parent.getText(ast) === "params.get('release')"
    const activation = file === 'src/components/world-engine/WorldWorkManager.tsx' && n.parent.getText(ast) === "kind: 'activate'"
      && n.parent.parent.parent.getText(ast) === "selectWorldWork(scope, { kind: 'activate', workId })"
    expect(allowed.has(n.text.trim()) || releaseParam || activation || /^[\s\d\p{P}\p{S}]+$/u.test(n.text), file + ': ' + n.text).toBe(true)
   }
   ts.forEachChild(n, walk)
  }; walk(ast)
 }
})

it.each(SUPPORTED_LOCALES)('%s creates a world through the real shell while keeping narrative and world ownership distinct', async l => {
 await fixture(); await locale(l); await mount(<MemoryRouter initialEntries={['/world/worldbuilding?create=1']}><DialogProvider><Routes><Route path="/world/:pageId" element={<Page/>}/></Routes></DialogProvider></MemoryRouter>)
 const input = document.querySelector<HTMLInputElement>('input[maxlength="200"]')!; await fill(input, 'New author world 新世界'); await click(button(t(l, 'createWorld')))
 await until(async () => { const worlds = await db.worlds.toArray(); expect(worlds).toHaveLength(2); const world = worlds.find(w => w.name === 'New author world 新世界')!; expect(world).toBeTruthy(); const project = await db.projects.get(world.projectId); expect(project!.activeWorldId).toBe(world.id); const work = await db.works.get(project!.activeWorkId!); expect(work!.worldId).toBe(world.id); expect(work!.title).toBe('New author world 新世界') })
 await locale(next(l)); expect((await db.worlds.toArray()).find(w => w.name === 'New author world 新世界')).toBeTruthy(); expect(document.body.textContent).toContain(t(next(l), 'worldStatus'))
})

it.each(SUPPORTED_LOCALES)('%s renders actual world-projection refusal in the current language without raw owned diagnostics', async l => {
 const f = await fixture(); await locale(l); const project = { ...f.project, id: undefined }; const node = await mount(<Summary project={project}/>); await until(() => expect(node.querySelector('[role=alert] span')?.textContent).toBe(translateWorkspaceSafety(l, 'errorProjectionProject'))); expect(node.querySelector('pre')).toBeNull(); await locale(next(l)); expect(node.querySelector('[role=alert] span')!.textContent).toBe(translateWorkspaceSafety(next(l), 'errorProjectionProject'))
 const original = await seedCurrentWorkspace('Internal work', { purpose: 'independent-work' }); await expect(loadWorldProjection(original.project)).rejects.toMatchObject({ key: 'errorConfirmedWorld' })
})

it('prevents new inline owned text in the World/Work services while retaining exact unconverted source metadata', () => {
 const allowed = new Set<string>([...gold.protocols, ...Object.keys(WORKSPACE_SAFETY_CATALOGS['zh-CN'])])
 for (const protocol of gold.protocols.filter(v => v.includes('${'))) {
  const original = ts.createSourceFile('old-service-wire.ts', 'const value = `' + protocol + '`', ts.ScriptTarget.Latest, true)
  const collect = (n: ts.Node) => { if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) allowed.add(n.text.trim()); ts.forEachChild(n, collect) }; collect(original)
 }
 for (const file of ['src/lib/world-engine/draft.ts', 'src/lib/world-engine/domain.ts', 'src/lib/workspace/works.ts']) {
  const old = new Map<string, number>(); for (const row of gold.sourceOwnedRows.filter(r => r.file === file)) old.set(row.value, (old.get(row.value) ?? 0) + 1)
  const seen = new Map<string, number>(), ast = ts.createSourceFile(file, readFileSync(resolve(file), 'utf8'), ts.ScriptTarget.Latest, true)
  const walk = (n: ts.Node) => {
   if ((ts.isStringLiteralLike(n) || ts.isTemplateExpression(n)) && !ts.isImportDeclaration(n.parent) && !ts.isLiteralTypeNode(n.parent)) {
    const text = ts.isTemplateExpression(n) ? n.getText(ast).slice(1, -1) : n.text
    if (/\p{Script=Han}/u.test(text)) { const count = (seen.get(text) ?? 0) + 1; seen.set(text, count); expect(count, file + ': ' + text).toBeLessThanOrEqual(old.get(text) ?? 0); if (ts.isTemplateExpression(n)) return }
    else if (!ts.isTemplateExpression(n) && text.trim()) {
     const inWorks = file === 'src/lib/workspace/works.ts'
     if (file === 'src/lib/world-engine/domain.ts' && ts.isCallExpression(n.parent)
       && n.parent.expression.getText(ast) === 'formatProjectCopyText' && n.parent.arguments[1] === n) {
      expect(n.parent.arguments[0].getText(ast)).toBe('locale')
      expect(text).toMatch(/^\/source_[\da-f]{24}$/)
      const legacy = n.parent.arguments[2]
      if (!ts.isStringLiteral(legacy)) throw Error('Expected a literal source description')
      const catalog = JSON.parse(readFileSync(resolve('src/i18n/project-copy/zh-CN/' + projectCopyBucket(text) + '.json'), 'utf8'))
      expect(catalog[text]).toBe(legacy.text)
     } else if (inWorks && ts.isNewExpression(n.parent) && n.parent.expression.getText(ast) === 'SfProjectCopyError' && n.parent.arguments?.[0] === n) {
      // A project-copy key must resolve to the exact legacy message. The legacy
      // expression is still counted against the independent source capture above.
      const original = n.parent.arguments[1]
      let i = 0
      const source = original.getText(ast).slice(1, -1).replace(/\$\{[^}]+\}/g, () => '{p' + i++ + '}')
      expect(text).toMatch(/^\/source_[\da-f]{24}$/)
      const catalog = JSON.parse(readFileSync(resolve('src/i18n/project-copy/zh-CN/' + projectCopyBucket(text) + '.json'), 'utf8'))
      expect(catalog[text]).toBe(source)
     } else {
      const wire = inWorks && (n.parent.getText(ast) === "world.identityKind !== 'world-draft'"
       || n.parent.getText(ast) === "unknown.join('、')")
      expect(allowed.has(text.trim()) || wire, file + ': ' + text).toBe(true)
     }
    }
   }
   ts.forEachChild(n, walk)
  }; walk(ast)
 }
})
