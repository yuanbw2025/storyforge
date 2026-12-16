import type { DesktopRestartRequest } from './client-restart-request'

export type { DesktopRestartRequest } from './client-restart-request'

export type ClientUpdateAction = 'check' | 'download' | 'install'
export type ClientUpdatePhase = 'accepted' | 'checked' | 'downloaded' | 'handed-off' | 'cancelled' | 'failed'

export interface ClientUpdateState {
  platform: 'windows' | 'macos' | 'linux' | 'android'
  currentVersion: string
  status: 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'downloaded' | 'error'
  version?: string
  progress?: number
  error?: string
  errorKey?: string
  supported?: boolean
  mcpUpdateReceipts?: boolean
  updateOutcome?: ClientUpdatePhase | 'changed' | 'busy'
}

export interface ClientUpdateRequest {
  browserToken: string
  operationId: string
  expected: Pick<ClientUpdateState, 'currentVersion' | 'status' | 'version'>
}

export interface ClientUpdateReceipt {
  operationId: string
  action: ClientUpdateAction
  phase: ClientUpdatePhase
  platform: Exclude<ClientUpdateState['platform'], 'android'>
  startedFrom: string
  targetVersion: string | null
  recordedAt: number
}

export interface ClientBridge {
  getLanguage?(): Promise<{ locale?: string | null }>
  setLanguage?(value: { locale: import('../../i18n/catalog').LangCode }): Promise<void>
  diagnosticContext?(value: { enabled: boolean; trail: import('../diagnostics/diagnostic-context').DiagnosticStep[] }): Promise<void>
  http?: import('./android-fetch').NativeHttp
  mcp?(message: import('../storyforge-mcp/channel').McpWindowMessage): Promise<unknown>
  diagnostics?(): Promise<unknown[]>
  telemetryAllowed?(): Promise<boolean>
  getState(): Promise<ClientUpdateState>
  check(request?: ClientUpdateRequest): Promise<ClientUpdateState>
  download(request?: ClientUpdateRequest): Promise<ClientUpdateState>
  install(request?: ClientUpdateRequest): Promise<ClientUpdateState>
  updateReceipt?(operationId: string, browserToken: string): Promise<ClientUpdateReceipt | null>
  onRestartPreparation?(prepare: (request: DesktopRestartRequest) => Promise<boolean>, resume: (id: string) => void): () => void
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
