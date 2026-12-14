import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import emergency from '../../src/i18n/emergency.json'
import { readInitialBrowserLocale } from '../../src/i18n/browser-locale'

const state = vi.hoisted(() => ({ showcase: false, retry: false }))
const summary = vi.hoisted(() => vi.fn())
const feedbackLink = vi.hoisted(() => vi.fn(() => 'https://docs.storyforge-lab.com/en/feedback/bug#isolated-summary'))
const prepareCopy = vi.hoisted(() => vi.fn())
const prepareCanon = vi.hoisted(() => vi.fn())
const getLanguage = vi.hoisted(() => vi.fn())
vi.mock('../../src/lib/platform/client-updates', () => ({ getClientBridge: async () => ({ getLanguage }) }))
const mainImports = vi.hoisted(() => ({ count: 0 }))
vi.mock('../../src/lib/showcase/policy', () => ({ get IS_SHOWCASE() { return state.showcase } }))
vi.mock('../../src/lib/showcase/bootstrap', () => ({ installShowcaseBoundary: vi.fn() }))
vi.mock('../../src/lib/diagnostics/runtime-errors', () => ({ installRuntimeDiagnostics: vi.fn(), recordRuntimeDiagnosticError: vi.fn() }))
vi.mock('../../src/lib/diagnostics/build-failure-summary', () => ({ buildFailureSummary: summary }))
vi.mock('../../src/lib/diagnostics/failure-summary', () => ({ failureFeedbackLink: feedbackLink }))
vi.mock('../../src/lib/module-load-recovery', () => ({ acknowledgeBootstrapModuleLoadV1: vi.fn(), reserveBootstrapModuleReloadV1: () => state.retry }))
vi.mock('../../src/i18n/project-copy', () => ({ prepareProjectCopyLocale: prepareCopy }))
vi.mock('../../src/i18n/canon-context', () => ({ prepareCanonContextLocale: prepareCanon }))
vi.mock('../../src/main', () => { mainImports.count++; throw new TypeError('Isolated module loading failure') })

let root: HTMLDivElement
beforeEach(() => {
  vi.stubEnv('DEV', false)
  window.history.replaceState(null, '', '/')
  localStorage.setItem('sf_lang', 'en')
  localStorage.setItem('author-original', '作者原稿 {untouched}')
  getLanguage.mockReset()
  state.showcase = false
  state.retry = false
  summary.mockReset().mockResolvedValue({ isolated: true })
  feedbackLink.mockClear()
  prepareCopy.mockReset().mockResolvedValue(undefined)
  prepareCanon.mockReset().mockResolvedValue(undefined)
  mainImports.count = 0
  root = document.createElement('div')
  root.id = 'root'
  document.body.append(root)
})
afterEach(() => {
  root.remove()
  vi.unstubAllGlobals()
  localStorage.removeItem('sf_lang')
  localStorage.removeItem('author-original')
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

async function failStartup() {
  vi.resetModules()
  await import('../../src/entry')
  await vi.waitFor(() => expect(root.textContent).not.toBe(''))
}

it('restores a saved language during normal startup and uses device preferences when storage is unavailable', () => {
  expect(readInitialBrowserLocale()).toBe('en')
  localStorage.setItem('sf_lang', 'it')
  expect(readInitialBrowserLocale()).toBe('it')
  vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked storage') } })
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-AT', 'en-US'])
  expect(readInitialBrowserLocale()).toBe('de')
})

it('restores a native preference when renderer storage is unavailable and keeps the prepared locale through startup', async () => {
  vi.stubGlobal('localStorage', { getItem() { throw new Error('blocked storage') } })
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-AT'])
  getLanguage.mockResolvedValueOnce({ locale: 'es' })
  await failStartup()
  expect(getLanguage).toHaveBeenCalledOnce()
  expect(prepareCopy).toHaveBeenCalledExactlyOnceWith('es')
  expect(prepareCanon).toHaveBeenCalledExactlyOnceWith('es')
  expect((await import('../../src/i18n/browser-locale')).getStartupLocale()).toBe('es')
  expect(document.documentElement.lang).toBe('es')
  expect(root.textContent).toContain(emergency.es.bootstrap.failed)
})

it('honors the explicit setting ahead of the native mirror, and keeps the same locale while resources load', async () => {
  getLanguage.mockResolvedValueOnce({ locale: 'de' })
  localStorage.setItem('sf_lang', 'it')
  prepareCopy.mockImplementationOnce(async () => { localStorage.setItem('sf_lang', 'fr') })
  await failStartup()
  expect(getLanguage).not.toHaveBeenCalled()
  expect(prepareCopy).toHaveBeenCalledExactlyOnceWith('it')
  expect(document.documentElement.lang).toBe('it')
  expect(root.textContent).toContain(emergency.it.bootstrap.failed)
  expect(localStorage.getItem('sf_lang')).toBe('fr')
})

it('continues with device languages when a legacy client cannot read the native preference', async () => {
  localStorage.removeItem('sf_lang')
  getLanguage.mockRejectedValueOnce(new Error('legacy bridge'))
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['fr-CA'])
  await failStartup()
  expect(prepareCopy).toHaveBeenCalledExactlyOnceWith('fr')
  expect(root.textContent).toContain(emergency.fr.bootstrap.failed)
  expect(localStorage.getItem('sf_lang')).toBeNull()
})

it('shows English early failure and prepares explicit feedback locally while retaining author storage', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch')
  const open = vi.spyOn(window, 'open')
  await failStartup()
  expect(document.documentElement.lang).toBe('en')
  expect(root.textContent).toContain(emergency.en.bootstrap.failed)
  const buttons = root.querySelectorAll('button')
  expect([...buttons].map(button => button.textContent)).toEqual([emergency.en.bootstrap.reload, emergency.en.bootstrap.feedback])
  buttons[1].click()
  await vi.waitFor(() => expect(root.querySelector('a')).not.toBeNull())
  expect(root.querySelector('pre')?.textContent).toBe(JSON.stringify({ isolated: true }, null, 2))
  expect(root.querySelector('a')?.textContent).toBe(emergency.en.bootstrap.feedbackWithSummary)
  expect(root.querySelector('a')?.hash).toBe('#isolated-summary')
  expect(feedbackLink).toHaveBeenCalledExactlyOnceWith({isolated:true}, 'en')
  expect(root.querySelector('a')?.rel).toBe('noopener noreferrer')
  expect(localStorage.getItem('author-original')).toBe('作者原稿 {untouched}')
  expect(fetch).not.toHaveBeenCalled()
  expect(open).not.toHaveBeenCalled()
  expect(root.textContent).not.toMatch(/\p{Script=Han}/u)
})

it('keeps the early failure localized when project resources cannot load and does not import the application', async () => {
  prepareCopy.mockRejectedValueOnce(new Error('ISOLATED_RESOURCE_FAILURE'))
  await failStartup()
  expect(prepareCopy).toHaveBeenCalledExactlyOnceWith('en')
  expect(mainImports.count).toBe(0)
  expect(root.textContent).toContain(emergency.en.bootstrap.failed)
  expect(document.documentElement.lang).toBe('en')
  expect(localStorage.getItem('author-original')).toBe('作者原稿 {untouched}')
})

it('keeps the feedback action native when summary creation fails', async () => {
  summary.mockRejectedValue(new Error('原始错误'))
  await failStartup()
  root.querySelectorAll('button')[1].click()
  await vi.waitFor(() => expect(root.querySelector('a')).not.toBeNull())
  expect(root.querySelector('a')?.textContent).toBe(emergency.en.bootstrap.feedbackUnavailable)
  expect(root.querySelector('pre')).toBeNull()
  expect(root.querySelector('a')?.pathname).toBe('/en/feedback/bug')
  expect(root.textContent).not.toMatch(/\p{Script=Han}/u)
})

it('uses native copy for the existing single reload without altering its reservation or timing', async () => {
  state.retry = true
  vi.useFakeTimers()
  const schedule = vi.spyOn(window, 'setTimeout')
  await failStartup()
  expect(root.textContent).toBe(emergency.en.bootstrap.reloadOnce)
  expect(schedule).toHaveBeenCalledWith(expect.any(Function), 300)
  expect(root.querySelector('button')).toBeNull()
  expect(summary).not.toHaveBeenCalled()
})

it('shows the demo-specific storage recovery message without enabling feedback or application retry', async () => {
  state.showcase = true
  await failStartup()
  expect(root.textContent).toBe(emergency.en.bootstrap.showcaseFailed)
  expect(root.querySelector('button')).toBeNull()
  expect(summary).not.toHaveBeenCalled()
})

it('waits for native Canon labels before importing the app and keeps early failure native if those labels cannot load',async()=>{
  let reject!:(cause:Error)=>void
  prepareCanon.mockReturnValueOnce(new Promise<void>((_resolve,rejectPromise)=>{reject=rejectPromise}))
  vi.resetModules();await import('../../src/entry')
  await vi.waitFor(()=>expect(prepareCanon).toHaveBeenCalledExactlyOnceWith('en'))
  expect(mainImports.count).toBe(0);expect(root.textContent).toBe('')
  reject(new Error('PRIVATE_CANON_RESOURCE_FAILURE'))
  await vi.waitFor(()=>expect(root.textContent).toContain(emergency.en.bootstrap.failed))
  expect(mainImports.count).toBe(0);expect(root.textContent).not.toContain('PRIVATE_CANON_RESOURCE_FAILURE')
  expect(localStorage.getItem('author-original')).toBe('作者原稿 {untouched}')
})
