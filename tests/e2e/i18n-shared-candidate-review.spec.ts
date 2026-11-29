import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
const localeCodes = Object.keys(JSON.parse(readFileSync(new URL('../../src/i18n/catalog.json', import.meta.url), 'utf8')))

// Source-browser integration of the actual shared controls, CSS and native
// Worker. This fixture has no application bootstrap, user database, provider
// binding or OS clipboard; durable saved-proof checks live in the regression.
for (const locale of localeCodes) test(`${locale} shared candidate review preserves original ranges and state while translating controls at four widths`, async ({ page }, info) => {
  const errors: string[] = [], external: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/*', async route => {
    const url = new URL(route.request().url())
    if (url.hostname !== '127.0.0.1') { external.push(url.origin); await route.abort(); return }
    if (url.pathname.endsWith('/i18n-shared-check.html')) {
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Shared review fixture</title><script type="module">import RefreshRuntime from "/storyforge/@react-refresh";RefreshRuntime.injectIntoGlobalHook(window);window.$RefreshReg$=()=>{};window.$RefreshSig$=()=>type=>type;window.__vite_plugin_react_preamble_installed__=true;import "/storyforge/src/index.css"</script></head><body><main id="fixture" class="lf-world-settings" style="padding:12px;max-width:1100px;margin:auto"></main></body></html>' }); return
    }
    await route.continue()
  })
  await page.goto('i18n-shared-check.html?i18nPreview=1')
  await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const [{ React, createRoot }, diff, save, input, layout, language, text, saves, guard, theme] = await Promise.all([
      load<typeof import('../helpers/react-browser-harness')>('/storyforge/tests/helpers/react-browser-harness.ts'),
      load<typeof import('../../src/components/worldview/WorldviewTextDiff')>('/storyforge/src/components/worldview/WorldviewTextDiff.tsx'),
      load<typeof import('../../src/components/agent/CandidateSaveFeedback')>('/storyforge/src/components/agent/CandidateSaveFeedback.tsx'),
      load<typeof import('../../src/components/shared/CompositionInput')>('/storyforge/src/components/shared/CompositionInput.tsx'),
      load<typeof import('../../src/components/longform/WorldSettingsLayout')>('/storyforge/src/components/longform/WorldSettingsLayout.tsx'),
      load<typeof import('../../src/i18n')>('/storyforge/src/i18n/index.ts'),
      load<typeof import('../../src/i18n/text-diff')>('/storyforge/src/i18n/text-diff.ts'),
      load<typeof import('../../src/i18n/local-save')>('/storyforge/src/i18n/local-save.ts'),
      load<typeof import('../../src/lib/authoring/save-errors')>('/storyforge/src/lib/authoring/save-errors.ts'),
      load<typeof import('../../src/lib/theme-bootstrap')>('/storyforge/src/lib/theme-bootstrap.ts'),
    ])
    theme.applyStoryForgeTheme('storyforge')
    await language.changeLanguage('zh-CN')
    const state = { jobs: [] as unknown[], copies: [] as string[], retries: 0, edits: [] as number[][], releaseCopy: () => undefined as void }
    const NativeWorker = window.Worker
    window.Worker = new Proxy(NativeWorker, { construct(Target, args) {
      const worker = Reflect.construct(Target, args) as Worker, post = worker.postMessage.bind(worker)
      worker.postMessage = (message: unknown) => { state.jobs.push(structuredClone(message)); post(message) }
      return worker
    } })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (value: string) => {
      state.copies.push(value); await new Promise<void>(resolve => { state.releaseCopy = resolve })
    } } })
    const prefix = Array.from({ length: 10 }, (_, n) => `作者保留行 ${n} {instruction} $& 👩🏽‍🚀 e\u0301\r\n`).join('')
    const left = prefix + '作者旧结尾\r\n', right = prefix + '作者新结尾\r\n', diagnostic = 'Synthetic 原始诊断 {reasons} $& <script>\r\n  '
    const h = React.createElement
    function Fixture() {
      const [value, setValue] = React.useState(right)
      return h(React.Fragment, null,
        h(layout.WorldSettingsLayoutProvider, { value: { tools: null } }, h(layout.WorldSettingsToolbar, { title: 'Original author heading' })),
        h(diff.default, { left, right, identityKey: 'fixture-original-owner', baselineHash: 'a'.repeat(64), rightRevision: 7, sourceKind: 'raw-artifact', onEditRange: (from, to) => state.edits.push([from, to]) }),
        h(save.default, { event: { id: 91, conversationId: 8, kind: 'candidate', content: right } as import('../../src/lib/types').AgentEvent, busy: false,
          onRetry: async () => { state.retries++; throw new guard.AuthorSaveGuardErrorV1('candidateUnsaved', diagnostic) },
          children: h(input.CTextarea, { value, onChange: event => setValue(event.target.value), 'aria-label': 'Original draft', style: { width: '100%', height: '80px' } }) }))
    }
    const root = createRoot(document.getElementById('fixture')!); root.render(h(Fixture))
    Reflect.set(window, '__nativeReview', { state, left, right, diagnostic, language, text, saves, diff })
  })
  await expect(page.locator('.wv-diff-fold button')).toBeVisible()
  await page.locator('.wv-diff-fold button').click()
  const initial = await page.evaluate(() => { const { text } = Reflect.get(window, '__nativeReview'); return { next: text.displayTextDiff('zh-CN', 'nextChange'), copy: text.displayTextDiff('zh-CN', 'copyOriginal') } })
  await page.getByRole('button', { name: initial.next, exact: true }).click()
  const change = await page.locator('section').getAttribute('data-current-change')
  await page.locator('input[type=checkbox]').check()
  await page.getByRole('button', { name: initial.copy, exact: true }).click()
  await page.evaluate(async locale => { await Reflect.get(window, '__nativeReview').language.changeLanguage(locale) }, locale)
  const expected = await page.evaluate(locale => {
    const { text, saves } = Reflect.get(window, '__nativeReview')
    return { comparison: text.displayTextDiff(locale, 'comparisonLabel'), copy: text.displayTextDiff(locale, 'originalCopied'), retry: saves.displayLocalSave(locale, 'candidateRetry'), failed: saves.displayLocalSave(locale, 'candidateFailed'), unsaved: saves.displayLocalSave(locale, 'candidateUnsaved') }
  }, locale)
  await expect(page.getByRole('region', { name: expected.comparison, exact: true })).toBeVisible()
  await page.evaluate(() => Reflect.get(window, '__nativeReview').state.releaseCopy())
  await expect(page.locator('section [role=status]')).toHaveText(expected.copy)
  await expect(page.locator('input[type=checkbox]')).toBeChecked()
  await expect(page.locator('section')).toHaveAttribute('data-current-change', change!)
  await expect(page.locator('.wv-diff-fold')).toHaveCount(0)
  await page.getByRole('button', { name: expected.retry, exact: true }).click()
  await expect(page.locator('[data-candidate-local-save-status]')).toContainText(expected.failed)
  await expect(page.getByRole('alert')).toHaveText(expected.unsaved)
  const records: unknown[] = []
  for (const width of [1440, 1024, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 })
    const result = await page.evaluate(() => {
      const { state, left, right, diagnostic, diff } = Reflect.get(window, '__nativeReview')
      const host = document.getElementById('fixture')!, clone = host.cloneNode(true) as HTMLElement
      const source = [...host.querySelectorAll<HTMLElement>('[data-i18n-original-text]')]
      const slices = source.map(span => {
        const raw = span.closest<HTMLElement>('[data-diff-side]')!.dataset.diffSide === 'left' ? left : right
        const from = Number(span.dataset.rawStart), to = Number(span.dataset.rawEnd)
        return span.children.length === 0 && from >= 0 && to > from && to <= raw.length && span.textContent === diff.worldviewLFMap(raw.slice(from, to)).domText
      })
      const originalDiagnostic = host.querySelector('[data-i18n-original-diagnostic=author-save]')!
      const diagnosticExact = originalDiagnostic.textContent === diagnostic && originalDiagnostic.children.length === 0
      clone.querySelectorAll('[data-i18n-original-text],[data-i18n-original-diagnostic],textarea').forEach(node => node.remove())
      const owned = [clone.textContent, ...[...clone.querySelectorAll('[aria-label],[title]')].flatMap(node => [node.getAttribute('aria-label'), node.getAttribute('title')])].join('\n')
      return { slices, diagnosticExact, owned, font: getComputedStyle(document.body).fontFamily, theme: document.documentElement.dataset.theme, jobs: state.jobs.length, copiesExact: state.copies.length === 1 && state.copies[0] === left, retries: state.retries, pageOverflow: document.documentElement.scrollWidth - innerWidth,
        clippedControls: [...host.querySelectorAll<HTMLElement>('button,label,summary')].filter(node => { const rect = node.getBoundingClientRect(); return rect.width > 0 && (rect.left < -1 || rect.right > innerWidth + 1) }).map(node => node.textContent) }
    })
    expect(result.slices.length).toBeGreaterThan(0); expect(result.slices.every(Boolean)).toBe(true)
    expect(result.font).toContain('Inter'); expect(result.theme).toBe('storyforge')
    expect(result.diagnosticExact).toBe(true); expect(result.jobs).toBe(1); expect(result.copiesExact).toBe(true); expect(result.retries).toBe(1)
    expect(result.pageOverflow).toBeLessThanOrEqual(1); expect(result.clippedControls).toEqual([])
    if (locale !== 'zh-CN') expect(result.owned).not.toMatch(/\p{Script=Han}/u)
    await page.screenshot({ path: info.outputPath(`${locale}-${width}.png`), fullPage: true })
    records.push({ width, ...result })
  }
  expect(errors).toEqual([]); expect(external).toEqual([])
  await info.attach('shared-review-native-browser.json', { body: JSON.stringify({ locale, records, errors, external }, null, 2), contentType: 'application/json' })
})
