import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
const locales = Object.keys(JSON.parse(readFileSync(new URL('../../src/i18n/catalog.json', import.meta.url), 'utf8')))

for (const locale of locales) for (const owner of ['world', 'work'] as const) test(`${locale}/${owner} actual draft save conflict retains input and recovers only after explicit comparison`, async ({ page }, info) => {
  const errors: string[] = [], external: string[] = [], writes: string[] = [], views: unknown[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url())
    if (url.hostname !== '127.0.0.1') { external.push(url.origin); await route.abort(); return }
    if (!['GET', 'HEAD'].includes(request.method())) { writes.push(request.method() + ' ' + url.pathname); await route.abort(); return }
    if (url.pathname.endsWith('/i18n-history-candidate-check.html')) {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>History candidate errors</title><script type="module">import RefreshRuntime from "/storyforge/@react-refresh";RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;import "/storyforge/src/index.css"</script></head><body><main id="fixture" style="padding:12px;max-width:1100px;margin:auto"></main></body></html>' }); return
    }
    await route.continue()
  })
  await page.goto('i18n-history-candidate-check.html?i18nPreview=1')
  await page.evaluate(async ({ locale, owner }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const [react, editor, dialogs, toasts, language, ui, errorText, format, schema, workspace, draftModule, prompts, seeds, theme] = await Promise.all([
      load<typeof import('../helpers/react-browser-harness')>('/storyforge/tests/helpers/react-browser-harness.ts'),
      load<typeof import('../../src/components/history/HistoryKeywordDrafts')>('/storyforge/src/components/history/HistoryKeywordDrafts.tsx'),
      load<typeof import('../../src/components/shared/Dialog')>('/storyforge/src/components/shared/Dialog.tsx'),
      load<typeof import('../../src/components/shared/Toast')>('/storyforge/src/components/shared/Toast.tsx'),
      load<typeof import('../../src/i18n')>('/storyforge/src/i18n/index.ts'),
      load<typeof import('../../src/i18n/history-ui')>('/storyforge/src/i18n/history-ui.ts'),
      load<typeof import('../../src/i18n/history-errors')>('/storyforge/src/i18n/history-errors.ts'),
      load<typeof import('../../src/i18n/format')>('/storyforge/src/i18n/format.ts'),
      load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts'),
      load<typeof import('../helpers/current-workspace')>('/storyforge/tests/helpers/current-workspace.ts'),
      load<typeof import('../../src/lib/history/keyword-drafts')>('/storyforge/src/lib/history/keyword-drafts.ts'),
      load<typeof import('../../src/stores/prompt')>('/storyforge/src/stores/prompt.ts'),
      load<typeof import('../../src/lib/ai/prompt-seeds')>('/storyforge/src/lib/ai/prompt-seeds.ts'),
      load<typeof import('../../src/lib/theme-bootstrap')>('/storyforge/src/lib/theme-bootstrap.ts'),
    ])
    // The first draft save already formats storage diagnostics in the active locale.
    if (!await language.changeLanguage(locale as import('../../src/i18n/catalog').LangCode)) throw new Error('Fixture language did not load')
    theme.applyStoryForgeTheme('storyforge'); const { db } = schema; await db.delete(); await db.open()
    const f = await workspace.seedCurrentWorkspace('Original author workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
    const world = { projectId: f.scope.projectId, worldId: f.scope.worldId }
    if (owner === 'world') { await db.projects.update(world.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
    const scope = owner === 'world' ? world : f.scope, selection = { scope, worldGroupId: null }
    const original = { keyword: 'Original 作者 keyword {keyword}', body: 'Original 作者 draft body 👩🏽‍🚀', unsaved: 'Unsaved 作者 draft Ω {instruction} $& 👩🏽‍🚀\n  ', other: 'Other window 作者 revision e\u0301', final: 'Explicit 作者 save {literal} $& 😀\n  ' }
    const draft = { ...draftModule.createHistoryKeywordDraftV1(original.keyword), description: original.body }
    const first = await draftModule.saveHistoryKeywordDraftsV1({ ...selection, expectedRevision: null, value: { version: 1, drafts: [draft] } })
    const templates = seeds.SYSTEM_PROMPT_SEEDS.filter(row => row.moduleKey.startsWith('history.')).map((row, index) => ({ ...structuredClone(row), id: index + 1, createdAt: 1, updatedAt: 1 }))
    await db.promptTemplates.bulkAdd(templates); prompts.usePromptStore.setState({ templates, loaded: true, initializationIssue: null })
    const project = (await db.projects.get(world.projectId))!, h = react.React.createElement, root = react.createRoot(document.getElementById('fixture')!)
    root.render(h(dialogs.DialogProvider, null, h(toasts.ToastProvider, null, h(editor.default, { project, worldGroupId: null, keywords: [], onCreated: async () => undefined, onOpen: () => { throw Error('Formal entry must not be opened') }, onClose: () => { throw Error('Draft must not close during failed save') } }))))
    Reflect.set(window, '__candidateErrors', { db, language, ui, errorText, format, root, draftModule, selection, first, original, snapshot: async () => JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))) })
  }, { locale, owner })
  const labels = () => page.evaluate(() => {
    const f = Reflect.get(window, '__candidateErrors'), lang = f.language.getLang()
    return { ...Object.fromEntries(['keywordDrafts', 'draftContentAria', 'saveDrafts', 'reloadSavedDrafts', 'discardAndReloadDrafts', 'reloadDraftTitle', 'draftsSavedLocally'].map(key => [key, f.ui.displayHistoryUI(lang, key)])), conflict: f.errorText.HISTORY_ERROR_CATALOGS[lang].draftConcurrentUpdate, cancel: f.language.translate(lang, 'common.cancel') } as Record<string, string>
  })
  let text = await labels(), dialog = page.getByRole('dialog', { name: text.keywordDrafts, exact: true })
  await expect(dialog.getByRole('textbox', { name: text.draftContentAria, exact: true })).toHaveValue('Original 作者 draft body 👩🏽‍🚀')
  await expect.poll(() => page.evaluate(async () => Reflect.get(window, '__candidateErrors').db.agentConversations.count())).toBe(2)
  await expect.poll(() => page.evaluate(async () => Reflect.get(window, '__candidateErrors').db.agentEvents.count())).toBe(2)
  const input = dialog.getByRole('textbox', { name: text.draftContentAria, exact: true })
  const original = await page.evaluate(() => Reflect.get(window, '__candidateErrors').original as Record<string, string>)
  await input.fill(original.unsaved)
  await page.evaluate(async () => {
    const f = Reflect.get(window, '__candidateErrors'), current = await f.draftModule.readHistoryKeywordDraftsV1(f.selection)
    f.other = await f.draftModule.saveHistoryKeywordDraftsV1({ ...f.selection, expectedRevision: current.revision, value: { version: 1, drafts: [{ ...current.value.drafts[0], description: f.original.other }] } })
  })
  const before = await page.evaluate(async () => Reflect.get(window, '__candidateErrors').snapshot())
  async function audit(state: string) {
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      const result = await page.evaluate(({ state, width }) => {
        const f = Reflect.get(window, '__candidateErrors'), clone = document.body.cloneNode(true) as HTMLElement, lang = f.language.getLang(), allowed = new Set(Object.values(f.original))
        const walker = document.createTreeWalker(clone, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) if (allowed.has((node as Text).data)) (node as Text).data = ''
        const attributes = new Set([f.ui.displayHistoryUI(lang, 'selectDraftAria', { index: f.format.formatNumber(lang, 1), keyword: f.original.keyword })])
        const ownedAttributes = [...clone.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(node => ['aria-label','title','placeholder'].map(key => node.getAttribute(key) ?? '')).filter(value => !attributes.has(value) && /\p{Script=Han}/u.test(value))
        return { state, width, lang, overflow: document.documentElement.scrollWidth > innerWidth, ownedHan: lang !== 'zh-CN' && /\p{Script=Han}/u.test(clone.textContent ?? ''), ownedAttributes: lang === 'zh-CN' ? [] : ownedAttributes, diagnostics: clone.querySelectorAll('[data-i18n-original-diagnostic="history"]').length }
      }, { state, width })
      expect(result.overflow).toBe(false); expect(result.ownedHan).toBe(false); expect(result.ownedAttributes).toEqual([]); expect(result.diagnostics).toBe(0)
      views.push(result)
      if (width !== 1440) await page.screenshot({ path: info.outputPath(`${state}-${width}.png`), fullPage: true })
    }
  }
  await audit('unsaved-before-conflict')
  await dialog.getByRole('button', { name: text.saveDrafts, exact: true }).click()
  await expect(dialog.getByRole('alert')).toHaveText(text.conflict)
  await expect(input).toHaveValue(original.unsaved)
  expect(await page.evaluate(async () => Reflect.get(window, '__candidateErrors').snapshot())).toBe(before)
  await audit('stale-save')
  await input.focus(); await input.evaluate(node => { const input = node as HTMLTextAreaElement; input.setSelectionRange(3, 10); Reflect.set(window, '__retainedCandidateInput', input) })
  const next = locales[(locales.indexOf(locale) + 1) % locales.length]
  await page.evaluate(async next => Reflect.get(window, '__candidateErrors').language.changeLanguage(next), next)
  text = await labels(); dialog = page.getByRole('dialog', { name: text.keywordDrafts, exact: true })
  await expect(dialog.getByRole('alert')).toHaveText(text.conflict)
  expect(await page.evaluate(() => { const input = Reflect.get(window, '__retainedCandidateInput') as HTMLTextAreaElement; return { active: document.activeElement === input, value: input.value, start: input.selectionStart, end: input.selectionEnd } })).toEqual({ active: true, value: original.unsaved, start: 3, end: 10 })
  expect(await page.evaluate(async () => Reflect.get(window, '__candidateErrors').snapshot())).toBe(before)
  await audit('conflict-language-switched')
  await dialog.getByRole('button', { name: text.reloadSavedDrafts, exact: true }).click()
  let confirmation = page.getByRole('dialog', { name: text.reloadDraftTitle, exact: true })
  await expect(confirmation).toContainText(text.reloadDraftTitle)
  await audit('explicit-reload-confirmation')
  await confirmation.getByRole('button', { name: text.cancel, exact: true }).click()
  await expect(dialog.getByRole('textbox', { name: text.draftContentAria, exact: true })).toHaveValue(original.unsaved)
  expect(await page.evaluate(async () => Reflect.get(window, '__candidateErrors').snapshot())).toBe(before)
  await dialog.getByRole('button', { name: text.saveDrafts, exact: true }).click()
  await expect(dialog.getByRole('alert')).toHaveText(text.conflict)
  await dialog.getByRole('button', { name: text.reloadSavedDrafts, exact: true }).click()
  confirmation = page.getByRole('dialog', { name: text.reloadDraftTitle, exact: true })
  await confirmation.getByRole('button', { name: text.discardAndReloadDrafts, exact: true }).click()
  await expect(dialog.getByRole('textbox', { name: text.draftContentAria, exact: true })).toHaveValue(original.other)
  await expect(dialog.getByRole('alert')).toHaveCount(0)
  expect(await page.evaluate(async () => Reflect.get(window, '__candidateErrors').snapshot())).toBe(before)
  await audit('explicit-reload-restored')
  await dialog.getByRole('textbox', { name: text.draftContentAria, exact: true }).fill(original.final)
  await dialog.getByRole('button', { name: text.saveDrafts, exact: true }).click()
  await expect(dialog.getByRole('status')).toContainText(text.draftsSavedLocally)
  const result = await page.evaluate(async () => {
    const f = Reflect.get(window, '__candidateErrors'), saved = await f.draftModule.readHistoryKeywordDraftsV1(f.selection)
    return { saved, runs: await f.db.agentRuns.count(), works: await f.db.works.count(), formal: await f.db.historicalKeywords.count(), conversations: await f.db.agentConversations.count() }
  })
  expect(result.saved.value.drafts[0].description).toBe(original.final); expect(result.formal).toBe(0); expect(result.runs).toBe(0); expect(result.conversations).toBe(2)
  if (owner === 'world') expect(result.works).toBe(0)
  await audit('explicit-save-completed')
  expect(errors).toEqual([]); expect(external).toEqual([]); expect(writes).toEqual([])
  await info.attach('native-candidate-error-evidence', { contentType: 'application/json', body: JSON.stringify({ locale, owner, views, errors, external, writes, runs: result.runs, works: result.works, formal: result.formal, explicitSavePreservedExactText: true }) })
})
