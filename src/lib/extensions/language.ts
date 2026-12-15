import type {ExtensionContext} from './types'

type Language = ExtensionContext['i18n']

/** No storage or setter is exposed. A language change only notifies the
 * existing view, so its React identity and author input can be retained. */
export function createExtensionLanguageBridgeV1(host: Omit<Language, 'text'> & {
  getTranslator(locale: ReturnType<Language['getLocale']>): Pick<Language, 'text'>
  assertLive(): void
  onDispose(cleanup: () => void): void
}): Language {
  let disposed = false
  const subscriptions = new Set<() => void>()
  const live = () => {
    host.assertLive()
    if (disposed) throw new Error('I18N_EXTENSION_STOPPED')
  }
  host.onDispose(() => {
    disposed = true
    for (const stop of [...subscriptions]) stop()
  })
  return Object.freeze({
    getLocale() {live(); return host.getLocale()},
    text(key, params) {live(); return host.getTranslator(host.getLocale()).text(key, params)},
    subscribe(listener) {
      live()
      if (typeof listener !== 'function') throw new TypeError('I18N_INVALID_SUBSCRIBER')
      let active = true
      const unsubscribe = host.subscribe(() => {
        if (!active || disposed) return
        try {host.assertLive(); listener()} catch { /* A plugin observer cannot veto the host setting. */ }
      })
      const stop = () => {
        if (!active) return
        active = false; unsubscribe(); subscriptions.delete(stop)
      }
      subscriptions.add(stop)
      return stop
    },
  } satisfies Language)
}
