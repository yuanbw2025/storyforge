import type { LangCode } from '../../i18n/catalog'
import { getClientBridge } from './client-updates'
import type { ClientBridge } from './client-updates'

let applied: { bridge: ClientBridge; locale: LangCode } | undefined
let pending: { bridge: ClientBridge; locale: LangCode; promise: Promise<void> } | undefined
let revision = 0

/** A language commit changes only the native preference, never a model request. */
export async function syncClientLanguage(locale: LangCode): Promise<void> {
  const requestedRevision = ++revision
  const bridge = await getClientBridge()
  if (requestedRevision !== revision) return
  if (!bridge?.setLanguage) return
  if (pending?.bridge === bridge && pending.locale === locale) return pending.promise
  if (!pending && applied?.bridge === bridge && applied.locale === locale) return
  const current = { bridge, locale, promise: bridge.setLanguage({ locale }) }
  pending = current
  try {
    await current.promise
    // Native writes can finish in a different order than their dispatch.
    applied = { bridge, locale }
  } finally {
    if (pending === current) pending = undefined
  }
}

/** Never interrupt a newer write or retry a failed selection. */
export async function restoreCommittedClientLanguage(locale: LangCode): Promise<void> {
  if (!pending && applied && applied.locale !== locale) await syncClientLanguage(locale)
}
