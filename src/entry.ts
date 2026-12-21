import { IS_SHOWCASE } from './lib/showcase/policy'
import { installRuntimeDiagnostics, recordRuntimeDiagnosticError } from './lib/diagnostics/runtime-errors'
import { failureFeedbackLink } from './lib/diagnostics/failure-summary'
import { buildFailureSummary } from './lib/diagnostics/build-failure-summary'
import { acknowledgeBootstrapModuleLoadV1, reserveBootstrapModuleReloadV1 } from './lib/module-load-recovery'
import { getStartupLocale, prepareStartupLocale } from './i18n/browser-locale'
import { getClientBridge } from './lib/platform/client-updates'
import emergency from './i18n/emergency.json'
import { documentationUrl } from './i18n/document-links'

// Keep app/store imports behind the isolation boundary; static imports run too early.
async function start() {
  if (!IS_SHOWCASE) installRuntimeDiagnostics()
  if (IS_SHOWCASE) {
    const { installShowcaseBoundary } = await import('./lib/showcase/bootstrap')
    installShowcaseBoundary()
  }
  const locale = await prepareStartupLocale(IS_SHOWCASE ? undefined : async () => {
    const bridge = await getClientBridge()
    return (await bridge?.getLanguage?.())?.locale
  })
  document.documentElement.lang = locale
  const [{ prepareProjectCopyLocale }, { prepareCanonContextLocale }] = await Promise.all([
    import('./i18n/project-copy'), import('./i18n/canon-context'),
  ])
  await Promise.all([prepareProjectCopyLocale(locale), prepareCanonContextLocale(locale)])
  if (IS_SHOWCASE) {
    const { localizeShowcaseStartup } = await import('./lib/showcase/startup')
    localizeShowcaseStartup(locale)
  }
  await import('./main')
}
void start().then(() => {
  if (!IS_SHOWCASE) acknowledgeBootstrapModuleLoadV1(() => window.sessionStorage)
}).catch((error: unknown) => {
  if (!IS_SHOWCASE) recordRuntimeDiagnosticError(error, 'bootstrap')
  const root = document.getElementById('root')
  const locale = getStartupLocale()
  const copy = emergency[locale].bootstrap
  document.documentElement.lang = locale
  if (!IS_SHOWCASE && reserveBootstrapModuleReloadV1(error, () => window.sessionStorage)) {
    if (root) root.textContent = copy.reloadOnce
    window.setTimeout(() => window.location.reload(), 300)
    return
  }
  if (root) root.textContent = IS_SHOWCASE
    ? copy.showcaseFailed
    : copy.failed
  if (root && !IS_SHOWCASE) {
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = copy.reload
    retry.onclick = () => window.location.reload()
    root.append(retry)
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = copy.feedback
    button.onclick = async () => {
      const link = document.createElement('a')
      link.href = documentationUrl(locale, 'feedback/bug')
      link.target = '_blank'; link.rel = 'noopener noreferrer'
      link.textContent = copy.feedbackWithSummary
      try {
        const report = await buildFailureSummary()
        const preview = document.createElement('pre')
        preview.textContent = JSON.stringify(report, null, 2)
        link.href = failureFeedbackLink(report, locale)
        root.append(preview)
      } catch { link.textContent = copy.feedbackUnavailable }
      root.append(link); button.remove()
    }
    root.append(button)
  }
})
