import type { LangCode } from '../../i18n/catalog'
import { getClientBridge } from './client-updates'
import type { ClientBridge } from './client-updates'

let synced: { bridge: ClientBridge; locale: LangCode; promise: Promise<void> } | undefined
let revision = 0

/** A language commit changes only the native preference, never a model request. */
export async function syncClientLanguage(locale: LangCode): Promise<void> {
  const requestedRevision = ++revision
  const bridge = await getClientBridge()
  if (requestedRevision !== revision) return
  if (!bridge?.setLanguage) return
  if (synced?.bridge === bridge && synced.locale === locale) return synced.promise
  const current = { bridge, locale, promise: bridge.setLanguage({ locale }) }
  synced = current
  try { await current.promise } catch (error) {
    if (synced === current) synced = undefined
    throw error
  }
}
