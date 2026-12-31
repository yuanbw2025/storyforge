import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
const locales = Object.keys(JSON.parse(readFileSync(new URL('../../src/i18n/catalog.json', import.meta.url), 'utf8')))

// Wait for the isolated server's first stylesheet transform before the
// reload scenarios. Do not pre-load the history instruction catalog.
test.beforeAll(async ({ request }) => {
  if (process.env.PLAYWRIGHT_FROZEN_WORKSPACE !== '1' || process.env.PLAYWRIGHT_PRODUCTION_PREVIEW === '1') return
  const response = await request.get('./src/index.css')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('javascript')
})

// Real UI + registered durable analysis and native IndexedDB; only the local
// HTTP model response is synthetic. No real-model or author-data access.
for (const locale of locales) for (const owner of ['world', 'work'] as const) test(`${locale}/${owner} history analysis freezes native full requests through reload and adoption`, async ({ page }, info) => {
  const errors: string[] = [], external: string[] = [], writes: string[] = [], packets: { mode: string; kind: string; messages: unknown }[] = [], views: unknown[] = []
  let expected: { mode: 'consult' | 'storm'; kind: 'event' | 'keyword' } | null = null
  let results: Record<string, string> = {}
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.hostname !== '127.0.0.1') { external.push(url.origin); await route.abort(); return }
    if (request.method() === 'POST' && url.pathname.endsWith('/synthetic-history-analysis/v1/chat/completions')) {
      expect(expected).not.toBeNull()
      const body = request.postDataJSON(), task = { ...expected! }, raw = results[task.mode]
      expect(Array.isArray(body.messages)).toBe(true)
      packets.push({ ...task, messages: body.messages })
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ choices: [{ message: { content: raw }, finish_reason: 'stop' }], usage: { prompt_tokens: 800, completion_tokens: 200, total_tokens: 1000 } }) }); return
    }
    if (!['GET', 'HEAD'].includes(request.method())) { writes.push(request.method() + ' ' + url.pathname); await route.abort(); return }
    if (url.pathname.endsWith('/i18n-history-check.html')) {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>History UI fixture</title><script type="module">import RefreshRuntime from "/storyforge/@react-refresh";RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;import "/storyforge/src/index.css"</script></head><body><main id="fixture" style="padding:12px;max-width:1100px;margin:auto"></main></body></html>' }); return
    }
    await route.continue()
  })
  await page.goto('tests/helpers/i18n-history-check.html?i18nPreview=1')
  if (process.env.PLAYWRIGHT_FROZEN_WORKSPACE === '1') {
    await page.evaluate(async () => {
      await navigator.serviceWorker.register('./history-fixture-modules.js')
      await navigator.serviceWorker.ready
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }))
      }
    })
  }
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
    const config = await load<typeof import('../../src/stores/ai-config')>('/storyforge/src/stores/ai-config.ts')
    config.useAIConfigStore.getState().setConfig({ provider: 'openai', apiKey: 'synthetic-local-only', model: 'gpt-4.1-mini', baseUrl: location.origin + '/synthetic-history-analysis/v1', maxTokens: 0, temperature: 0.35 })
    await language.changeLanguage(locale as import('../../src/i18n/catalog').LangCode)
    const project = (await db.projects.get(world.projectId))!, h = react.React.createElement
    const root = react.createRoot(document.getElementById('fixture')!); root.render(h(dialogs.DialogProvider, null, h(toasts.ToastProvider, null, h(panel.default, { project, resizableInputs: true }))))
    Reflect.set(window, '__nativeHistory', { db, language, ui, markdown, root, original, scope, primary, secondary, draftId: draft.draftId, draftModule, eventIds, keywordId,
      snapshot: async () => JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))), views: [] as unknown[] })
  }, { locale, owner })
  const metadata = await page.evaluate(() => { const f = Reflect.get(window, '__nativeHistory'); return { original: f.original as Record<string, string>, scope: f.scope, primary: f.primary, secondary: f.secondary, eventIds: f.eventIds as number[], keywordId: f.keywordId as number } })
  results = await page.evaluate(async locale => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>, analysis = await load<typeof import('../../src/i18n/history-analysis')>('/storyforge/src/i18n/history-analysis.ts')
    await analysis.prepareHistoryAnalysisLocale(locale as import('../../src/i18n/catalog').LangCode)
    const t = analysis.historyAnalysisTranslator(locale as import('../../src/i18n/catalog').LangCode)
    return Object.fromEntries((['consult', 'storm'] as const).map(mode => [mode, [1,2,3,4].map(index => '## ' + t(`${mode}Heading${index}` as 'consultHeading1') + '\nSynthetic response only. Material-supported suggestions require author review. {literal} $& 😀').join('\n\n')]))
  }, locale)
  const labels = async () => page.evaluate(() => {
    const f = Reflect.get(window, '__nativeHistory'), keys = ['aiHistoryResearch','aiBrainstorm','confirmResultWrite','laneRecovered','keywordsTab','timelineTab'] satisfies import('../../src/i18n/history-ui').HistoryUIKey[]
    const result: Record<string, string> = Object.fromEntries(keys.map(key => [key, f.ui.displayHistoryUI(f.language.getLang(), key)]))
    result.instructionUnavailable = f.language.translate(f.language.getLang(), 'common.unavailable')
    return result
  })
  const originalRows = await page.evaluate(async () => { const f = Reflect.get(window, '__nativeHistory'); return { histories: await f.db.histories.toArray(), events: await f.db.historicalTimelineEvents.toArray(), keywords: await f.db.historicalKeywords.toArray() } })
  async function audit(state: string) {
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      const result = await page.evaluate(({ original, state, width, rawResults }) => {
        const f = Reflect.get(window, '__nativeHistory'), host = document.getElementById('fixture')!, clone = host.cloneNode(true) as HTMLElement, locale = f.language.getLang()
        const allowedOriginals = new Set([...Object.values(original), ...Object.values(rawResults)]), walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT)
        for (const node of host.querySelectorAll('[data-i18n-original-text="history-agent-candidate"],[data-i18n-original-text="history-agent-saved"]')) {
          if (!Object.values(rawResults).includes(node.textContent ?? '') || node.childNodes.length !== 1 || node.firstChild?.nodeType !== Node.TEXT_NODE) throw Error('Original model result must remain an exact text leaf')
        }
        for (let node = walker.nextNode(); node; node = walker.nextNode()) if (allowedOriginals.has((node as Text).data)) (node as Text).data = ''
        const allowed = new Set([f.ui.displayHistoryUI(locale, 'refineEventAria', { title: original.eventA }), f.ui.displayHistoryUI(locale, 'refineEventAria', { title: original.eventB }), f.ui.displayHistoryUI(locale, 'refineKeywordAria', { title: original.keyword })])
        const attributes = [...clone.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(node => ['aria-label','title','placeholder'].map(key => node.getAttribute(key) ?? '')).filter(value => !allowed.has(value))
        return { state, width, locale, ownedHan: locale !== 'zh-CN' && (/\p{Script=Han}/u.test(clone.textContent ?? '') || attributes.some(value => /\p{Script=Han}/u.test(value))), overflow: document.documentElement.scrollWidth > innerWidth + 1, runCount: null }
      }, { original: metadata.original, state, width, rawResults: results })
      expect(result.ownedHan, JSON.stringify(result)).toBe(false); expect(result.overflow, JSON.stringify(result)).toBe(false); views.push(result)
      if (width === 320) await page.screenshot({ path: info.outputPath(state + '-320.png'), fullPage: false })
    }
  }
  async function restore(displayLocale: string) {
    await page.reload()
    await page.evaluate(async ({ metadata, displayLocale }) => {
      const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
      const [react, panel, dialogs, toasts, language, ui, schema, groups, prompts, theme, config] = await Promise.all([
        load<typeof import('../helpers/react-browser-harness')>('/storyforge/tests/helpers/react-browser-harness.ts'), load<typeof import('../../src/components/history/HistoryPanel')>('/storyforge/src/components/history/HistoryPanel.tsx'),
        load<typeof import('../../src/components/shared/Dialog')>('/storyforge/src/components/shared/Dialog.tsx'), load<typeof import('../../src/components/shared/Toast')>('/storyforge/src/components/shared/Toast.tsx'),
        load<typeof import('../../src/i18n')>('/storyforge/src/i18n/index.ts'), load<typeof import('../../src/i18n/history-ui')>('/storyforge/src/i18n/history-ui.ts'), load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts'),
        load<typeof import('../../src/stores/world-group')>('/storyforge/src/stores/world-group.ts'), load<typeof import('../../src/stores/prompt')>('/storyforge/src/stores/prompt.ts'),
        load<typeof import('../../src/lib/theme-bootstrap')>('/storyforge/src/lib/theme-bootstrap.ts'), load<typeof import('../../src/stores/ai-config')>('/storyforge/src/stores/ai-config.ts'),
      ])
      theme.applyStoryForgeTheme('storyforge'); await language.changeLanguage(displayLocale as import('../../src/i18n/catalog').LangCode)
      const { db } = schema; await db.open()
      if (metadata.scope.workId === undefined) {
        const { readOwnedRows } = await load<typeof import('../../src/lib/workspace/scope')>('/storyforge/src/lib/workspace/scope.ts')
        // The isolated World presentation fixture uses the registered World reader;
        // the generic compatibility Work group store is outside this analysis closure.
        const rows = await readOwnedRows<import('../../src/lib/types').WorldGroup>(metadata.scope, 'worldGroups', { owner: 'world' })
        groups.useWorldGroupStore.setState({ groups: rows, links: [], loading: false, loadedScope: null })
      } else await groups.useWorldGroupStore.getState().loadAll(metadata.scope)
      groups.useWorldGroupStore.getState().setActiveGroup(metadata.primary)
      prompts.usePromptStore.setState({ templates: await db.promptTemplates.toArray(), loaded: true, initializationIssue: null })
      config.useAIConfigStore.getState().setConfig({ provider: 'openai', apiKey: 'synthetic-local-only', model: 'gpt-4.1-mini', baseUrl: location.origin + '/synthetic-history-analysis/v1', maxTokens: 0, temperature: 0.35 })
      const project = (await db.projects.get(metadata.scope.projectId))!, h = react.React.createElement, root = react.createRoot(document.getElementById('fixture')!)
      root.render(h(dialogs.DialogProvider, null, h(toasts.ToastProvider, null, h(panel.default, { project, resizableInputs: true }))))
      Reflect.set(window, '__nativeHistory', { ...metadata, db, root, language, ui })
    }, { metadata, displayLocale })
  }
  const targetButton = (kind: 'event' | 'keyword') => kind === 'event'
    ? page.locator('button').filter({ has: page.getByRole('heading', { name: metadata.original.eventA, exact: true }) })
    : page.locator('button').filter({ has: page.getByText('#' + metadata.original.keyword, { exact: true }) })
  async function openTarget(kind: 'event' | 'keyword') {
    const l = await labels(); await page.getByRole('button', { name: kind === 'event' ? l.timelineTab : l.keywordsTab, exact: true }).click()
    await targetButton(kind).click()
    await expect(page.getByRole('button', { name: l.aiHistoryResearch, exact: true })).toBeVisible()
  }
  async function generate(kind: 'event' | 'keyword', mode: 'consult' | 'storm') {
    await openTarget(kind)
    const l = await labels(), count = packets.length
    expected = { mode, kind }
    await page.getByRole('button', { name: mode === 'consult' ? l.aiHistoryResearch : l.aiBrainstorm, exact: true }).click()
    await expect(page.getByRole('button', { name: l.confirmResultWrite, exact: true })).toBeVisible()
    expect(packets).toHaveLength(count + 1)
    const packet = packets[packets.length - 1], payload = JSON.stringify(packet.messages)
    let owned = payload
    for (const value of Object.values(metadata.original).sort((a,b) => b.length-a.length)) owned = owned.split(value).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    const evidence = await page.evaluate(async ({ scope, messages }) => {
      const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>, hash = await load<typeof import('../../src/lib/agent/run/hash')>('/storyforge/src/lib/agent/run/hash.ts'), state = await load<typeof import('../../src/lib/agent/run/checkpoint')>('/storyforge/src/lib/agent/run/checkpoint.ts'), f = Reflect.get(window, '__nativeHistory')
      const run = (await f.db.agentRuns.toArray()).at(-1), checkpoint = await state.readLatestVerifiedAgentRunCheckpointV1(scope, run.id)
      const candidate = checkpoint!.resumePayload as import('../../src/lib/agent/run/history-agent-durable').HistoryAgentCandidateV1
      return { runId: run.id as number, kind: candidate.request.targetKind, mode: candidate.request.mode, targetId: candidate.request.targetId, locale: candidate.request.instructionLocale, promptHash: candidate.promptHash, actualHash: await hash.hashCanonicalValue(messages), result: candidate.result }
    }, { scope: metadata.scope, messages: packet.messages })
    expect(evidence.locale).toBe(locale === 'zh-CN' ? undefined : locale); expect(evidence.promptHash).toBe(evidence.actualHash); expect(evidence.result).toBe(results[mode])
    await audit(kind + '-' + mode + '-pending')
    expect(evidence).toMatchObject({ kind, mode, targetId: kind === 'event' ? metadata.eventIds[0] : metadata.keywordId })
    await targetButton(kind).click()
    return { kind, mode, runId: evidence.runId }
  }
  async function adopt({ kind, mode, runId }: Awaited<ReturnType<typeof generate>>, count: number) {
    await openTarget(kind)
    const n = await labels()
    await expect(page.getByText(n.laneRecovered, { exact: true })).toBeVisible()
    await expect(page.locator('[data-i18n-original-text="history-agent-candidate"]')).toHaveText(results[mode])
    expect(packets).toHaveLength(count)
    await audit(kind + '-' + mode + '-restored')
    await page.getByRole('button', { name: n.confirmResultWrite, exact: true }).click()
    await expect(page.getByRole('button', { name: n.confirmResultWrite, exact: true })).toHaveCount(0)
    // The button changes its name as soon as adoption starts. Wait for this
    // candidate's verified run before reading the saved result or reloading.
    await expect.poll(() => page.evaluate(async runId => {
      const { db } = Reflect.get(window, '__nativeHistory')
      return (await db.agentRuns.get(runId))?.status
    }, runId)).toBe('completed')
    expect(packets).toHaveLength(count)
    await audit(kind + '-' + mode + '-adopted')
    // The next step deliberately opens the target from its collapsed state.
    await targetButton(kind).click()
  }
  // History recovers one pending candidate per lane. Use separate targets
  // so each confirmation is unambiguous and neither can write its sibling.
  // All four runs cross a real reload before individual author confirmation.
  for (const eventMode of ['consult', 'storm'] as const) {
    await page.evaluate(async locale => { await Reflect.get(window, '__nativeHistory').language.changeLanguage(locale) }, locale)
    const event = await generate('event', eventMode)
    const keyword = await generate('keyword', eventMode === 'consult' ? 'storm' : 'consult')
    const count = packets.length
    const next = locale === 'es' ? 'fr' : 'es'
    if (locale !== 'zh-CN' && eventMode === 'consult') {
      const saved = await page.evaluate(async () => { const f = Reflect.get(window, '__nativeHistory'); return JSON.stringify(await Promise.all(f.db.tables.map(async (table: { name: string; toArray: () => Promise<unknown[]> }) => [table.name, await table.toArray()]))) })
      let resourceFailures = 0
      await page.route('**/history-analysis-catalogs.ts*', async route => { resourceFailures++; await route.abort('failed') })
      await restore(next)
      const failed = await labels()
      await expect(page.getByText(failed.instructionUnavailable, { exact: true }).first()).toBeVisible()
      expect(resourceFailures).toBeGreaterThan(0); expect(packets).toHaveLength(count)
      expect(await page.evaluate(async () => { const f = Reflect.get(window, '__nativeHistory'); return JSON.stringify(await Promise.all(f.db.tables.map(async (table: { name: string; toArray: () => Promise<unknown[]> }) => [table.name, await table.toArray()]))) })).toBe(saved)
      await audit('event-consult-resource-unavailable')
      await page.unroute('**/history-analysis-catalogs.ts*')
    }
    await restore(next)
    await adopt(event, count)
    const sibling = await page.evaluate(async runId => {
      const { db } = Reflect.get(window, '__nativeHistory')
      return (await db.agentRuns.get(runId))?.status
    }, keyword.runId)
    expect(sibling).toBe('awaiting_confirmation')
    await adopt(keyword, count)
  }
  const after = await page.evaluate(async () => { const f = Reflect.get(window, '__nativeHistory'); return { histories: await f.db.histories.toArray(), events: await f.db.historicalTimelineEvents.toArray(), keywords: await f.db.historicalKeywords.toArray(), works: await f.db.works.count(), runs: (await f.db.agentRuns.toArray()).map((row: { status: string; workId?: number | null }) => ({ status: row.status, workId: row.workId })) } })
  expect(after.histories).toEqual(originalRows.histories)
  const sourceProjection = (rows: Record<string, unknown>[]) => rows.map(({ aiConsult: _consult, aiBrainstorm: _storm, updatedAt: _time, ...source }) => source)
  expect(sourceProjection(after.events)).toEqual(sourceProjection(originalRows.events)); expect(sourceProjection(after.keywords)).toEqual(sourceProjection(originalRows.keywords))
  expect(after.events.find((row: { id: number }) => row.id === metadata.eventIds[0])).toMatchObject({ aiConsult: results.consult, aiBrainstorm: results.storm })
  expect(after.keywords.find((row: { id: number }) => row.id === metadata.keywordId)).toMatchObject({ aiConsult: results.consult, aiBrainstorm: results.storm })
  expect(after.runs).toHaveLength(4); expect(after.runs.every((row: { status: string }) => row.status === 'completed')).toBe(true)
  if (owner === 'world') { expect(after.works).toBe(0); expect(after.runs.every((row: { workId?: number | null }) => row.workId == null)).toBe(true) }
  expect(packets).toHaveLength(4); expect(errors).toEqual([]); expect(external).toEqual([]); expect(writes).toEqual([])
  await info.attach('native-history-analysis-evidence', { body: Buffer.from(JSON.stringify({ locale, owner, modelTransport: 'synthetic-local-HTTP-only', packets: packets.length, results: evidenceSummary(after), views, errors, external, unexpectedWrites: writes })), contentType: 'application/json' })
})
function evidenceSummary(after: { works: number; runs: { status: string; workId?: number | null }[] }) { return { works: after.works, runs: after.runs } }
