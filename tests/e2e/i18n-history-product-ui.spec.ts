import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
const locales = Object.keys(JSON.parse(readFileSync(new URL('../../src/i18n/catalog.json', import.meta.url), 'utf8')))

// Real HistoryPanel, native IndexedDB, registered services, CSS and theme in a
// fresh browser context. No model request, fabricated receipt or author DB.
for (const locale of locales) for (const owner of ['world', 'work'] as const) test(`${locale}/${owner} history authoring stays native and preserves original data at four widths`, async ({ page }, info) => {
  const errors: string[] = [], external: string[] = [], writes: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.hostname !== '127.0.0.1') { external.push(url.origin); await route.abort(); return }
    if (!['GET', 'HEAD'].includes(request.method())) { writes.push(request.method() + ' ' + url.pathname); await route.abort(); return }
    if (url.pathname.endsWith('/i18n-history-check.html')) {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>History UI fixture</title><script type="module">import RefreshRuntime from "/storyforge/@react-refresh";RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;import "/storyforge/src/index.css"</script></head><body><main id="fixture" style="padding:12px;max-width:1100px;margin:auto"></main></body></html>' }); return
    }
    await route.continue()
  })
  await page.goto('i18n-history-check.html?i18nPreview=1')
  await page.evaluate(async ({ locale, owner }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const [react, panel, dialogs, toasts, language, ui, markdown, schema, workspace, history, historical, groups, prompts, seeds, draftModule, theme] = await Promise.all([
      load<typeof import('../helpers/react-browser-harness')>('/storyforge/tests/helpers/react-browser-harness.ts'),
      load<typeof import('../../src/components/history/HistoryPanel')>('/storyforge/src/components/history/HistoryPanel.tsx'),
      load<typeof import('../../src/components/shared/Dialog')>('/storyforge/src/components/shared/Dialog.tsx'),
      load<typeof import('../../src/components/shared/Toast')>('/storyforge/src/components/shared/Toast.tsx'),
      load<typeof import('../../src/i18n')>('/storyforge/src/i18n/index.ts'),
      load<typeof import('../../src/i18n/history-ui')>('/storyforge/src/i18n/history-ui.ts'),
      load<typeof import('../../src/i18n/markdown')>('/storyforge/src/i18n/markdown.ts'),
      load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts'),
      load<typeof import('../helpers/current-workspace')>('/storyforge/tests/helpers/current-workspace.ts'),
      load<typeof import('../../src/stores/project-singletons')>('/storyforge/src/stores/project-singletons.ts'),
      load<typeof import('../../src/stores/historical')>('/storyforge/src/stores/historical.ts'),
      load<typeof import('../../src/stores/world-group')>('/storyforge/src/stores/world-group.ts'),
      load<typeof import('../../src/stores/prompt')>('/storyforge/src/stores/prompt.ts'),
      load<typeof import('../../src/lib/ai/prompt-seeds')>('/storyforge/src/lib/ai/prompt-seeds.ts'),
      load<typeof import('../../src/lib/history/keyword-drafts')>('/storyforge/src/lib/history/keyword-drafts.ts'),
      load<typeof import('../../src/lib/theme-bootstrap')>('/storyforge/src/lib/theme-bootstrap.ts'),
    ])
    theme.applyStoryForgeTheme('storyforge'); await language.changeLanguage('zh-CN')
    const { db } = schema; await db.delete(); await db.open()
    const original = {
      groupA: 'Original 作者世界甲', groupB: 'Original 作者世界乙', eventA: 'Original 作者事件 {title}', eventB: 'Original 作者后续事件', keyword: 'Original 作者关键词 {keyword}',
      date: 'Original 作者相对时间', eventBody: 'Original 事件正文 👩🏽‍🚀', keywordBody: 'Original 关键词正文 e\u0301', overview: 'Original 总述 $&', calendar: 'Original 作者纪年',
      draftTitle: 'Original 作者独立草稿', draftBody: 'Original 草稿正文 {instruction}', unsaved: 'Original 正在编辑的草稿 {instruction} $& 👩🏽‍🚀\n  ',
    }
    const f = await workspace.seedCurrentWorkspace('Original author history workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work', enableMultiWorld: true })
    const world = { projectId: f.scope.projectId, worldId: f.scope.worldId }, groupStore = groups.useWorldGroupStore.getState()
    const primary = await groupStore.ensurePrimaryGroup(f.scope)
    await groupStore.updateGroup(primary, { name: original.groupA }, { scope: f.scope })
    const secondary = await groupStore.createGroup({ ...world, name: original.groupB, description: '', type: 'parallel', icon: '🌐', order: 1 }, f.scope)
    await groupStore.loadAll(f.scope); groups.useWorldGroupStore.getState().setActiveGroup(primary)
    if (owner === 'world') { await db.projects.update(world.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
    const origin: import('../../src/lib/types/history').HistoryAuthorOriginV1 = owner === 'world' ? { version: 1, kind: 'world', scope: world } : { version: 1, kind: 'work', scope: f.scope }
    const scope = origin.scope
    const eventIds = []
    for (const title of [original.eventA, original.eventB]) eventIds.push(await historical.useHistoricalStore.getState().addEvent({ ...world, worldGroupId: primary, title, year: null, date: original.date, era: 'sui-tang', description: original.eventBody, isHistorical: true }, world))
    const keywordId = await historical.useHistoricalStore.getState().addKeyword({ ...world, worldGroupId: primary, keyword: original.keyword, category: 'culture', era: 'sui-tang', description: original.keywordBody }, world)
    await history.useHistoryStore.getState().saveForHistoryAuthorV1({ origin, selection: { kind: 'partition', worldGroupId: primary }, patch: { overview: original.overview, eraSystem: original.calendar } })
    const draft = { ...draftModule.createHistoryKeywordDraftV1(original.draftTitle), description: original.draftBody, era: 'sui-tang' }
    await draftModule.saveHistoryKeywordDraftsV1({ scope, worldGroupId: primary, expectedRevision: null, value: { version: 1, drafts: [draft] } })
    const templates = seeds.SYSTEM_PROMPT_SEEDS.filter(row => row.moduleKey.startsWith('history.')).map((row, index) => ({ ...structuredClone(row), id: index + 1, createdAt: 1, updatedAt: 1 }))
    await db.promptTemplates.bulkAdd(templates); prompts.usePromptStore.setState({ templates, loaded: true, initializationIssue: null })
    await language.changeLanguage(locale as import('../../src/i18n/catalog').LangCode)
    const project = (await db.projects.get(world.projectId))!, h = react.React.createElement
    const root = react.createRoot(document.getElementById('fixture')!); root.render(h(dialogs.DialogProvider, null, h(toasts.ToastProvider, null, h(panel.default, { project, resizableInputs: true }))))
    Reflect.set(window, '__nativeHistory', { db, language, ui, markdown, root, original, scope, primary, secondary, draftId: draft.draftId, draftModule, eventIds, keywordId,
      snapshot: async () => JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))), views: [] as unknown[] })
  }, { locale, owner })
  const labels = await page.evaluate(keys => { const f = Reflect.get(window, '__nativeHistory'); return Object.fromEntries(keys.map(key => [key, f.ui.displayHistoryUI(f.language.getLang(), key)])) }, ["allWorldsTab", "chooseWorldForOverview", "closeEventCandidates", "closeKeywordDrafts", "draftContentAria", "draftKeywordNameAria", "eventCandidates", "eventMethodAria", "generateCurrentEntry", "generateEventCandidates", "generateEventsAI", "keywordDrafts", "keywordsTab", "noTimelineEvents", "numericYearOptional", "organizeKeywordDrafts", "overviewTab", "suggestBatch", "timelineTab"])
  await expect(page.locator('h4').filter({ hasText: 'Original 作者事件 {title}' })).toBeVisible()
  async function audit(state: string, width: number) {
    const result = await page.evaluate(({ state, width }) => {
      const f = Reflect.get(window, '__nativeHistory'), locale = f.language.getLang(), host = document.getElementById('fixture')!, clone = host.cloneNode(true) as HTMLElement
      const originals = new Set<string>(Object.values(f.original)), walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT), leaves: Text[] = []
      for (let node = walker.nextNode(); node; node = walker.nextNode()) if (originals.has((node as Text).data)) leaves.push(node as Text)
      for (const leaf of leaves) leaf.data = ''
      const allowed = new Set([
        f.ui.displayHistoryUI(locale, 'refineEventAria', { title: f.original.eventA }), f.ui.displayHistoryUI(locale, 'refineEventAria', { title: f.original.eventB }),
        f.ui.displayHistoryUI(locale, 'refineKeywordAria', { title: f.original.keyword }), f.ui.displayHistoryUI(locale, 'selectDraftAria', { index: '1', keyword: f.original.draftTitle }),
      ])
      const attributes = [...clone.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(node => ['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) ?? '')).filter(value => !allowed.has(value))
      const result = { state, width, locale, ownedHan: locale === 'zh-CN' ? false : /\p{Script=Han}/u.test(clone.textContent ?? '') || attributes.some(value => /\p{Script=Han}/u.test(value)), overflow: document.documentElement.scrollWidth > innerWidth + 1 || [...host.querySelectorAll<HTMLElement>('[role=dialog]')].some(node => node.scrollWidth > node.clientWidth + 1), dialogWidths: [...host.querySelectorAll<HTMLElement>('[role=dialog]')].map(node => [node.clientWidth, node.scrollWidth]), documentWidth: document.documentElement.scrollWidth, overflowElements: [...host.querySelectorAll('*')].flatMap(node => { const rect = node.getBoundingClientRect(); return rect.right > innerWidth + 1 || rect.left < -1 ? [{ tag: node.tagName, class: node.getAttribute('class')?.slice(0, 140), left: rect.left, right: rect.right, width: rect.width }] : [] }).slice(0, 18), originalLeaves: leaves.length }
      f.views.push(result); return result
    }, { state, width })
    expect(result.ownedHan, `${locale}/${owner}/${state}/${width} owned text`).toBe(false)
    expect(result.overflow, `${locale}/${owner}/${state}/${width} document/dialog width ${JSON.stringify([result.dialogWidths, result.overflowElements])}`).toBe(false)
    if (width === 320 || width === 1440 && state === 'overview') await page.screenshot({ path: info.outputPath(`${state}-${width}.png`), fullPage: false })
  }
  for (const width of [1440, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.getByRole('button', { name: labels.timelineTab, exact: true }).click()
    if (await page.getByText(labels.numericYearOptional, { exact: true }).isVisible()) await page.locator('button').filter({ has: page.getByRole('heading', { name: 'Original 作者事件 {title}', exact: true }) }).click()
    await audit('timeline', width)
    await page.locator('button').filter({ has: page.getByRole('heading', { name: 'Original 作者事件 {title}', exact: true }) }).click()
    await audit('event-editor', width)
    await page.getByRole('button', { name: labels.generateEventsAI, exact: true }).click()
    const events = page.getByRole('dialog', { name: labels.eventCandidates, exact: true })
    await expect(events.getByRole('button', { name: labels.generateEventCandidates, exact: true })).toBeEnabled()
    await events.getByRole('combobox', { name: labels.eventMethodAria, exact: true }).selectOption('bridge')
    await audit('event-bridge-dialog', width)
    await events.getByRole('button', { name: labels.closeEventCandidates, exact: true }).click()
    await page.getByRole('button', { name: labels.keywordsTab, exact: true }).click()
    await expect(page.getByRole('button', { name: /Original 作者关键词/ })).toBeVisible()
    await audit('keywords', width)
    await page.getByRole('button', { name: labels.organizeKeywordDrafts, exact: true }).click()
    const drafts = page.getByRole('dialog', { name: labels.keywordDrafts, exact: true })
    await expect(drafts.getByRole('textbox', { name: labels.draftKeywordNameAria, exact: true })).toHaveValue('Original 作者独立草稿')
    await expect(drafts.getByRole('button', { name: labels.suggestBatch, exact: true })).toBeEnabled()
    await expect(drafts.getByRole('button', { name: labels.generateCurrentEntry, exact: true })).toBeEnabled()
    await audit('keyword-drafts', width)
    if (width === 320) {
      const snapshot = await page.evaluate(() => Reflect.get(window, '__nativeHistory').snapshot())
      await drafts.getByRole('textbox', { name: labels.draftContentAria, exact: true }).focus()
      await page.evaluate(() => {
        const f = Reflect.get(window, '__nativeHistory'), area = document.activeElement as HTMLTextAreaElement
        f.activeArea = area; area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, f.original.unsaved); area.dispatchEvent(new Event('input', { bubbles: true })); area.setSelectionRange(2, 5)
      })
      await page.evaluate(async () => { const f = Reflect.get(window, '__nativeHistory'); await f.language.changeLanguage(f.language.getLang() === 'en' ? 'de' : 'en') })
      expect(await page.evaluate(() => { const f = Reflect.get(window, '__nativeHistory'); return document.activeElement === f.activeArea && f.activeArea.value === f.original.unsaved && f.activeArea.selectionStart === 2 && f.activeArea.selectionEnd === 5 })).toBe(true)
      expect(await page.evaluate(() => Reflect.get(window, '__nativeHistory').snapshot())).toBe(snapshot)
      await audit('composing-language-switch', width)
      await page.evaluate(async locale => { const f = Reflect.get(window, '__nativeHistory'); await f.language.changeLanguage(locale); f.activeArea.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })) }, locale)
    }
    await drafts.getByRole('button', { name: labels.closeKeywordDrafts, exact: true }).click()
    await expect(drafts).not.toBeVisible()
    if (width === 320) expect(await page.evaluate(async () => { const f = Reflect.get(window, '__nativeHistory'); return (await f.draftModule.readHistoryKeywordDraftsV1({ scope: f.scope, worldGroupId: f.primary })).value.drafts.find((row: { draftId: string }) => row.draftId === f.draftId).description })).toBe('Original 正在编辑的草稿 {instruction} $& 👩🏽‍🚀\n  ')
    await page.getByRole('button', { name: labels.overviewTab, exact: true }).click()
    await expect(page.locator('[data-markdown-read-view]')).toHaveCount(2)
    await audit('overview', width)
    await page.getByRole('button', { name: labels.allWorldsTab, exact: true }).click()
    await expect(page.getByText(labels.chooseWorldForOverview, { exact: true })).toBeVisible()
    await audit('all-worlds-read-only', width)
    await page.getByRole('button', { name: /Original 作者世界乙/ }).click()
    await page.getByRole('button', { name: labels.timelineTab, exact: true }).click()
    await expect(page.getByText(labels.noTimelineEvents, { exact: true })).toBeVisible()
    await audit('empty-partition', width)
    await page.getByRole('button', { name: /Original 作者世界甲/ }).click()
  }
  expect(errors).toEqual([]); expect(external).toEqual([]); expect(writes).toEqual([])
  const evidence = await page.evaluate(async () => {
    const f = Reflect.get(window, '__nativeHistory')
    const drafts = await f.draftModule.readHistoryKeywordDraftsV1({ scope: f.scope, worldGroupId: f.primary })
    return { views: f.views, runCount: await f.db.agentRuns.count(), workCount: await f.db.works.count(), savedDraftBody: drafts.value.drafts.find((row: { draftId: string }) => row.draftId === f.draftId)?.description, expectedDraftBody: f.original.unsaved }
  })
  expect(evidence.runCount).toBe(0); if (owner === 'world') expect(evidence.workCount).toBe(0)
  expect(evidence.savedDraftBody).toBe(evidence.expectedDraftBody)
  await info.attach('history-ui-evidence.json', { body: Buffer.from(JSON.stringify(evidence, null, 2)), contentType: 'application/json' })
})
