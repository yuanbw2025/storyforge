import { readInitialBrowserLocale } from './i18n/browser-locale'
import emergency from './i18n/emergency.json'

// Bundled inline in the app HTML. The regular recovery boundary in entry.ts
// cannot run if the entry or one of its static imports fails to download.
function showFailure(event: Event) {
  // Do not acknowledge a wrapped failure if another screen already owns the root.
  if (document.getElementById('root')?.hasChildNodes()) return
  function render() {
    const root = document.getElementById('root')
    if (!root || root.hasChildNodes()) return
    const locale = readInitialBrowserLocale()
    const copy = emergency[locale].bootstrap
    document.documentElement.lang = locale
    const message = document.createElement('p')
    message.setAttribute('role', 'alert')
    message.textContent = copy.failed
    const retry = document.createElement('button')
    retry.type = 'button'
    retry.textContent = copy.reload
    retry.onclick = () => window.location.reload()
    root.append(message, retry)
  }
  // A production module script can fail while the head is still being parsed.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render, { once: true })
  else render()
  event.preventDefault()
}

window.addEventListener('error', event => {
  if (event.target instanceof HTMLScriptElement && event.target.hasAttribute('data-storyforge-entry')) {
    showFailure(event)
  }
}, true)
// The local account wrapper imports the entry dynamically instead of by src.
window.addEventListener('storyforge:entry-load-failed', showFailure, { once: true })
