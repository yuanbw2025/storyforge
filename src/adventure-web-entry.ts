import { installShowcaseBoundary } from './lib/showcase/bootstrap'
import { adventureWebPlayerIdentity, adventureWebPlayerStorageName, isAdventureWebPlayerAssetRequest, ADVENTURE_WEB_PLAYER_NOTICE } from './lib/adventure/web-player-policy'
import { prepareStartupLocale } from './i18n/browser-locale'
import { matchLocale, resolveInitialLocale } from './i18n/catalog'
import emergency from './i18n/emergency.json'
import { prepareProjectCopyLocale, projectCopyTranslator } from './i18n/project-copy'
import { projectCopyErrorMessage } from './i18n/project-copy-value'

const root = document.getElementById('root')!
let locale = matchLocale(document.documentElement.lang) ?? resolveInitialLocale({ browserLanguages: navigator.languages })
let prepared = false

async function start() {
  if (location.protocol === 'file:') {
    root.setAttribute('role', 'alert')
    root.textContent = root.dataset.fileHelp || emergency[locale].unavailable
    return
  }
  const name = adventureWebPlayerStorageName(adventureWebPlayerIdentity())
  installShowcaseBoundary({
    storagePrefix: `${name}:`,
    notice: ADVENTURE_WEB_PLAYER_NOTICE,
    allowRequest: (url, method) => isAdventureWebPlayerAssetRequest(url, method, location.href),
  })
  // Read a browser preference only inside the existing storage boundary.
  locale = await prepareStartupLocale(async () => locale)
  document.documentElement.lang = locale
  await prepareProjectCopyLocale(locale)
  prepared = true
  const { mountAdventureWebPlayer } = await import('./adventure-web-player')
  await mountAdventureWebPlayer()
}

void start().catch((cause: unknown) => {
  root.setAttribute('role', 'alert')
  const fallback = emergency[locale].unavailable
  root.textContent = fallback
  if (!prepared) return
  try {
    const detail = projectCopyErrorMessage(cause)?.formatNative(locale) ?? fallback
    root.textContent = projectCopyTranslator(locale).text('/source_e59b73861f0176f65f48f761', { p0: detail.replace(/[.。]$/u, '') })
  } catch { /* A damaged message pack still has a localized failure screen. */ }
})
