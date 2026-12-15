import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
const locales = Object.keys(JSON.parse(readFileSync(new URL('../../src/i18n/catalog.json', import.meta.url), 'utf8')))

// Complete HistoryPanel, native IndexedDB and actual store failure handling.
// Only native history read methods are fault-injected; no model is called.
for (const locale of locales) for (const owner of ['world', 'work'] as const) test(`${locale}/${owner} history read failure is native, owner-bound and explicitly recoverable`, async ({ page }, info) => {
  const errors: string[] = [], external: string[] = [], writes: string[] = [], views: unknown[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.hostname !== '127.0.0.1') { external.push(url.origin); await route.abort(); return }
    if (!['GET', 'HEAD'].includes(request.method())) { writes.push(request.method() + ' ' + url.pathname); await route.abort(); return }
    if (url.pathname.endsWith('/i18n-history-read-check.html')) {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>History read recovery</title><script type="module">import RefreshRuntime from "/storyforge/@react-refresh";RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;import "/storyforge/src/index.css"</script></head><body><main id="fixture" style="padding:12px;max-width:1100px;margin:auto"></main></body></html>' }); return
    }
    await route.continue()
  })
  await page.goto('i18n-history-read-check.html?i18nPreview=1')
  await page.evaluate(async ({ locale, owner }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const [react, panel, dialogs, toasts, language, ui, schema, workspace, historical, history, prompts, seeds, theme] = await Promise.all([
      load<typeof import('../helpers/react-browser-harness')>('/storyforge/tests/helpers/react-browser-harness.ts'),
      load<typeof import('../../src/components/history/HistoryPanel')>('/storyforge/src/components/history/HistoryPanel.tsx'),
      load<typeof import('../../src/components/shared/Dialog')>('/storyforge/src/components/shared/Dialog.tsx'),
      load<typeof import('../../src/components/shared/Toast')>('/storyforge/src/components/shared/Toast.tsx'),
      load<typeof import('../../src/i18n')>('/storyforge/src/i18n/index.ts'),
      load<typeof import('../../src/i18n/history-ui')>('/storyforge/src/i18n/history-ui.ts'),
      load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts'),
      load<typeof import('../helpers/current-workspace')>('/storyforge/tests/helpers/current-workspace.ts'),
      load<typeof import('../../src/stores/historical')>('/storyforge/src/stores/historical.ts'),
      load<typeof import('../../src/stores/project-singletons')>('/storyforge/src/stores/project-singletons.ts'),
      load<typeof import('../../src/stores/prompt')>('/storyforge/src/stores/prompt.ts'),
      load<typeof import('../../src/lib/ai/prompt-seeds')>('/storyforge/src/lib/ai/prompt-seeds.ts'),
      load<typeof import('../../src/lib/theme-bootstrap')>('/storyforge/src/lib/theme-bootstrap.ts'),
    ])
    theme.applyStoryForgeTheme('storyforge')
    const { db } = schema; await db.delete(); await db.open()
    const f = await workspace.seedCurrentWorkspace('Original author history workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
    const world = { projectId: f.scope.projectId, worldId: f.scope.worldId }
    if (owner === 'world') { await db.projects.update(world.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
    const original = { title: 'Original 作者 event {title}', keyword: 'Original 作者 keyword {keyword}', body: 'Original 正文 👩🏽‍🚀', overview: 'Original 历史总述 {overview}', calendar: 'Original 作者纪年', date: 'Original 作者相对时间', diagnostic: 'Native read 原始 diagnostic {scope} 👩🏽‍🚀' }
    const store = historical.useHistoricalStore.getState()
    await store.addEvent({ ...world, title: original.title, description: original.body, year: null, date: original.date, era: 'custom', isHistorical: false }, world)
    await store.addKeyword({ ...world, keyword: original.keyword, category: 'culture', era: 'custom', description: original.body }, world)
    const origin: import('../../src/lib/types/history').HistoryAuthorOriginV1 = owner === 'world' ? { version: 1, kind: 'world', scope: world } : { version: 1, kind: 'work', scope: f.scope }
    await history.useHistoryStore.getState().saveForHistoryAuthorV1({ origin, selection: { kind: 'partition', worldGroupId: null }, patch: { overview: original.overview, eraSystem: original.calendar } })
    const templates = seeds.SYSTEM_PROMPT_SEEDS.filter(row => row.moduleKey.startsWith('history.')).map((row, index) => ({ ...structuredClone(row), id: index + 1, createdAt: 1, updatedAt: 1 }))
    await db.promptTemplates.bulkAdd(templates); prompts.usePromptStore.setState({ templates, loaded: true, initializationIssue: null })
    await language.changeLanguage(locale as import('../../src/i18n/catalog').LangCode)
    const fixture = { db, language, ui, historical, history, original, world, fail: true, failures: [] as Array<{ table: string; method: string }> }
    for (const proto of [IDBObjectStore.prototype, IDBIndex.prototype]) for (const method of ['getAll', 'openCursor']) {
      const originalMethod = Reflect.get(proto, method) as (...args: unknown[]) => unknown
      Reflect.set(proto, method, function (this: IDBObjectStore | IDBIndex, ...args: unknown[]) {
        const table = this instanceof IDBIndex ? this.objectStore.name : this.name
        if (fixture.fail && ['histories', 'historicalTimelineEvents', 'historicalKeywords'].includes(table)) {
          fixture.failures.push({ table, method }); throw new DOMException(original.diagnostic, 'UnknownError')
        }
        return Reflect.apply(originalMethod, this, args)
      })
    }
    const snapshot = async () => {
      const previous = fixture.fail; fixture.fail = false
      try { return JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))) }
      finally { fixture.fail = previous }
    }
    const h = react.React.createElement, root = react.createRoot(document.getElementById('fixture')!)
    const project = (await db.projects.get(world.projectId))!
    root.render(h(dialogs.DialogProvider, null, h(toasts.ToastProvider, null, h(panel.default, { project, resizableInputs: true }))))
    Reflect.set(window, '__historyRead', { ...fixture, root, snapshot, fixture })
  }, { locale, owner })
  const labels = () => page.evaluate(() => {
    const f = Reflect.get(window, '__historyRead'), lang = f.language.getLang()
    return Object.fromEntries(['historyReadFailed', 'eventsReadFailed', 'keywordsReadFailed', 'retryRead', 'overviewTab', 'timelineTab', 'keywordsTab', 'noTimelineEvents', 'noMatchingKeywords'].map(key => [key, f.ui.displayHistoryUI(lang, key)])) as Record<string, string>
  })
  let text = await labels()
  await expect(page.getByRole('alert')).toContainText(text.eventsReadFailed)
  await expect(page.getByText(text.noTimelineEvents, { exact: true })).toHaveCount(0)
  await expect.poll(() => page.evaluate(async () => (await Reflect.get(window, '__historyRead').db.agentEvents.count()))).toBe(1)
  const before = await page.evaluate(async () => Reflect.get(window, '__historyRead').snapshot())
  async function audit(state: string) {
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      const result = await page.evaluate(({ state, width }) => {
        const f = Reflect.get(window, '__historyRead'), host = document.getElementById('fixture')!, clone = host.cloneNode(true) as HTMLElement, lang = f.language.getLang()
        const originals = new Set(Object.entries(f.original).filter(([key]) => key !== 'diagnostic').map(([, value]) => value))
        const causes = [f.historical.useHistoricalStore.getState().eventsReadFailure?.cause,
          f.historical.useHistoricalStore.getState().keywordsReadFailure?.cause, f.history.useHistoryStore.getState().historyLoadFailureV1?.cause]
          .filter((cause): cause is Error => cause instanceof Error).map(cause => cause.message)
        for (const node of clone.querySelectorAll('[data-i18n-original-diagnostic="history"]')) {
          if (!causes.includes(node.textContent ?? '') || node.childNodes.length !== 1 || node.firstChild?.nodeType !== Node.TEXT_NODE) throw Error('Diagnostic must remain one exact retained-cause text leaf')
          node.firstChild.textContent = ''
        }
        const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) if (originals.has((node as Text).data)) (node as Text).data = ''
        const allowedAttributes = new Set([f.ui.displayHistoryUI(lang, 'refineEventAria', { title: f.original.title }), f.ui.displayHistoryUI(lang, 'refineKeywordAria', { title: f.original.keyword })])
        const hanAttributes = [...clone.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(node => ['aria-label', 'title', 'placeholder'].map(key => node.getAttribute(key) ?? '')).filter(value => !allowedAttributes.has(value) && /\p{Script=Han}/u.test(value))
        return { state, width, lang, overflow: document.documentElement.scrollWidth > innerWidth, ownedHan: lang !== 'zh-CN' && /\p{Script=Han}/u.test(clone.textContent ?? ''), hanAttributes: lang === 'zh-CN' ? [] : hanAttributes,
          diagnostics: [...host.querySelectorAll('details')].map(node => ({ open: node.open, text: node.querySelector('pre')?.textContent })), failures: f.fixture.failures.length }
      }, { state, width })
      expect(result.overflow).toBe(false); expect(result.ownedHan).toBe(false); expect(result.hanAttributes).toEqual([])
      for (const diagnostic of result.diagnostics) expect(diagnostic.open).toBe(false)
      views.push(result)
      if (width !== 1440) await page.screenshot({ path: info.outputPath(`${state}-${width}.png`), fullPage: true })
    }
  }
  await audit('timeline-failed')
  await page.getByRole('button', { name: text.keywordsTab, exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(text.keywordsReadFailed)
  await expect(page.getByText(text.noMatchingKeywords, { exact: true })).toHaveCount(0)
  const count = await page.evaluate(() => Reflect.get(window, '__historyRead').fixture.failures.length)
  const next = locales[(locales.indexOf(locale) + 1) % locales.length]
  await page.evaluate(async next => Reflect.get(window, '__historyRead').language.changeLanguage(next), next)
  text = await labels(); await expect(page.getByRole('alert')).toContainText(text.keywordsReadFailed)
  expect(await page.evaluate(() => Reflect.get(window, '__historyRead').fixture.failures.length)).toBe(count)
  expect(await page.evaluate(async () => Reflect.get(window, '__historyRead').snapshot())).toBe(before)
  await audit('keywords-failed-switched')
  await page.getByRole('button', { name: text.overviewTab, exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(text.historyReadFailed); await audit('overview-failed')
  await page.evaluate(() => { Reflect.get(window, '__historyRead').fixture.fail = false })
  await page.getByRole('button', { name: text.retryRead, exact: true }).click()
  await expect(page.getByText('Original 历史总述 {overview}', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0); await audit('overview-recovered')
  await page.getByRole('button', { name: text.keywordsTab, exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(text.keywordsReadFailed)
  await page.getByRole('button', { name: text.retryRead, exact: true }).click()
  await expect(page.getByRole('button').filter({ hasText: 'Original 作者 keyword {keyword}' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0); await audit('keywords-recovered')
  await page.getByRole('button', { name: text.timelineTab, exact: true }).click()
  await expect(page.getByRole('alert')).toContainText(text.eventsReadFailed)
  await page.getByRole('button', { name: text.retryRead, exact: true }).click()
  await expect(page.getByText('Original 作者 event {title}', { exact: true })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0); await audit('timeline-recovered')
  const result = await page.evaluate(async () => {
    const f = Reflect.get(window, '__historyRead')
    return { snapshot: await f.snapshot(), failures: f.fixture.failures, runs: await f.db.agentRuns.count(), works: await f.db.works.count(), historyFailure: f.history.useHistoryStore.getState().historyLoadFailureV1, eventFailure: f.historical.useHistoricalStore.getState().eventsReadFailure, keywordFailure: f.historical.useHistoricalStore.getState().keywordsReadFailure }
  })
  expect(result.snapshot).toBe(before); expect(result.runs).toBe(0); expect(result.historyFailure).toBeNull(); expect(result.eventFailure).toBeNull(); expect(result.keywordFailure).toBeNull()
  expect(result.failures.length).toBeGreaterThan(0)
  expect(new Set((result.failures as Array<{ table: string }>).map(row => row.table))).toEqual(new Set(['histories', 'historicalTimelineEvents', 'historicalKeywords']))
  if (owner === 'world') expect(result.works).toBe(0)
  expect(errors).toEqual([]); expect(external).toEqual([]); expect(writes).toEqual([])
  await info.attach('native-read-recovery-evidence', { contentType: 'application/json', body: JSON.stringify({ locale, owner, views, failures: result.failures, runs: result.runs, works: result.works, errors, external, writes }) })
})
