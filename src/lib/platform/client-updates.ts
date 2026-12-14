export interface ClientUpdateState {
  platform: 'windows' | 'macos' | 'linux' | 'android'
  currentVersion: string
  status: 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'downloaded' | 'error'
  version?: string
  progress?: number
  error?: string
  errorKey?: string
}
export interface ClientBridge {
  getLanguage?(): Promise<{ locale?: string | null }>
  setLanguage?(value: { locale: import('../../i18n/catalog').LangCode }): Promise<void>
  diagnosticContext?(value: { enabled: boolean; trail: import('../diagnostics/diagnostic-context').DiagnosticStep[] }): Promise<void>
  http?: import('./android-fetch').NativeHttp
  diagnostics?(): Promise<unknown[]>
  telemetryAllowed?(): Promise<boolean>
  getState(): Promise<ClientUpdateState>
  check(): Promise<ClientUpdateState>
  download(): Promise<ClientUpdateState>
  install(): Promise<ClientUpdateState>
  subscribe(listener: (state: ClientUpdateState) => void): (() => void) | Promise<() => void>
}
declare global { interface Window { storyforgeClient?: ClientBridge } }
let androidClient: ClientBridge | undefined

export async function getClientBridge(): Promise<ClientBridge | undefined> {
  if (window.storyforgeClient) return window.storyforgeClient
  if (import.meta.env.MODE !== 'android') return undefined
  if (androidClient) return androidClient
  const { registerPlugin } = await import('@capacitor/core')
  const plugin = registerPlugin<ClientBridge & {
    addListener(event: string, listener: (state: ClientUpdateState) => void): Promise<{ remove(): Promise<void> }>
  }>('ClientUpdate')
  androidClient = {
    getLanguage: () => plugin.getLanguage!(),
    setLanguage: value => plugin.setLanguage!(value),
    getState: () => plugin.getState(), check: () => plugin.check(),
    download: () => plugin.download(), install: () => plugin.install(),
    subscribe: async listener => {
      const handle = await plugin.addListener('state', listener)
      return () => { void handle.remove() }
    },
  }
  return androidClient
}
