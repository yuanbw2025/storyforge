import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { clientMetadata } from '../feedback/client-support'
import { IS_MODEL_DISABLED_BUILD } from '../showcase/policy'

/** Public service address only. Packaged and ordinary source builds share this default. */
export function clientAccountOrigin(): string {
  const configured = import.meta.env.VITE_STORYFORGE_ACCOUNTS_URL || 'https://accounts.storyforge-lab.com'
  const url = new URL(configured)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new SfProjectCopyError("/source_25488ac9c724517193d537d5", 'Invalid account service address')
  }
  return url.origin
}
export const clientAccountRequired = () => !IS_MODEL_DISABLED_BUILD
  // Explicit isolated browser-test fixture; impossible in production/package builds.
  && !(import.meta.env.DEV && import.meta.env.VITE_STORYFORGE_ACCOUNT_TEST_BYPASS === '1')

export interface ClientAccount { token: string; userId: string; email: string; verifiedAt: number }

export interface ClientAccountWindowState {
  required: boolean
  signedIn: boolean
  workbenchOpen: boolean
  loginVisible: boolean
  canOpenExistingWork: boolean
}

export interface ClientAccountWindow {
  read(): ClientAccountWindowState
  openLogin(): void
  openExistingWork(beforeEnter?: () => void): Promise<boolean>
}
declare global {
  interface Window { __storyforgeLocalAccount?: { ready: Promise<void>; flush: () => Promise<void> } }
}
const CHANGE = 'storyforge-client-account-changed'
export const LOGIN = 'storyforge-client-account-login'
export const LOGOUT = 'storyforge-client-account-logout'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const token = /^[A-Za-z0-9_-]{43}$/
const storageKey = () => 'storyforge-client-account-v1:' + clientAccountOrigin()
const DEVICE_KEY = 'storyforge-client-account-installation-v1'
const loginAttemptKey = () => 'storyforge-client-email-attempt-v1:' + clientAccountOrigin()
export interface ClientLoginAttempt { email: string; nonce: string; expiresAt: number; cooldownUntil: number }
/** Preserve the pending request across reloads in this tab, never the emailed code. */
export function readClientLoginAttempt(): ClientLoginAttempt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(loginAttemptKey()) || 'null') as ClientLoginAttempt | null
    return value && typeof value.email === 'string' && value.email.includes('@') && value.email.length <= 254
      && token.test(value.nonce) && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now()
      && value.expiresAt <= Date.now() + 86400_000 && Number.isFinite(value.cooldownUntil)
      ? value : null
  } catch { return null }
}
export function saveClientLoginAttempt(value: ClientLoginAttempt | null) {
  try {
    if (value) sessionStorage.setItem(loginAttemptKey(), JSON.stringify(value))
    else sessionStorage.removeItem(loginAttemptKey())
  } catch { /* In-memory verification still works if tab storage is unavailable. */ }
}

/** Auth has its own small store. Never reads, migrates, exports or clears the works DB. */
export function readClientAccount(): ClientAccount | null {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey()) || 'null') as Partial<ClientAccount> | null
    return value && token.test(value.token ?? '') && uuid.test(value.userId ?? '')
      && typeof value.email === 'string' && value.email.length <= 254 && value.email.includes('@')
      && typeof value.verifiedAt === 'number' && Number.isFinite(value.verifiedAt) && value.verifiedAt > 0
      ? value as ClientAccount : null
  } catch { return null }
}
export function saveClientAccount(value: ClientAccount | null) {
  if (value) localStorage.setItem(storageKey(), JSON.stringify(value))
  else localStorage.removeItem(storageKey())
  window.dispatchEvent(new Event(CHANGE))
}
export function subscribeClientAccount(callback: () => void) {
  window.addEventListener(CHANGE, callback)
  window.addEventListener('storage', callback)
  return () => { window.removeEventListener(CHANGE, callback); window.removeEventListener('storage', callback) }
}
export function requestClientLogin() { window.dispatchEvent(new Event(LOGIN)) }
function deviceId() {
  const saved = localStorage.getItem(DEVICE_KEY)
  if (saved && uuid.test(saved)) return saved
  const id = crypto.randomUUID()
  localStorage.setItem(DEVICE_KEY, id)
  return id
}
export function clientLoginNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
export class ClientAccountError extends Error {
  constructor(readonly kind: 'limited' | 'email' | 'code' | 'inactive' | 'unavailable' | 'storage', readonly seconds = 0) {
    super('Client account ' + kind)
  }
}
async function request(path: string, body: unknown, credential?: string) {
  let response: Response
  try {
    response = await fetch(clientAccountOrigin() + '/account/client/' + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(credential ? { Authorization: 'Bearer ' + credential } : {}) },
      credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
    })
  } catch { throw new ClientAccountError('unavailable') }
  const data = await response.json().catch(() => null) as Record<string, unknown> | null
  if (response.status === 429) throw new ClientAccountError('limited', Math.max(1, Math.min(86400, Number(data?.retryAfter) || 60)))
  if (response.status === 401 || response.status === 403) throw new ClientAccountError('inactive')
  if (response.status === 400) throw new ClientAccountError(path === 'start' ? 'email' : 'code')
  if (!response.ok || !data) throw new ClientAccountError('unavailable')
  return data
}
export async function sendClientCode(email: string, nonce: string) {
  const result = await request('start', { email: email.trim(), nonce })
  if (result.accepted !== true) throw new ClientAccountError('unavailable')
  return {
    cooldownSeconds: Math.max(60, Math.min(86400, Number(result.cooldownSeconds) || 60)),
    // Older/self-hosted services retain their ten-minute request window.
    expiresInSeconds: Math.max(60, Math.min(86400, Number(result.expiresInSeconds) || 600)),
  }
}
export async function verifyClientCode(code: string, nonce: string) {
  let device: string
  try { device = deviceId() } catch { throw new ClientAccountError('storage') }
  const data = await request('verify', { code: code.trim(), nonce, deviceId: device })
  if (typeof data.token !== 'string' || !token.test(data.token) || typeof data.userId !== 'string' || !uuid.test(data.userId)
    || typeof data.email !== 'string' || !data.email.includes('@') || data.email.length > 254) throw new ClientAccountError('unavailable')
  const account = { token: data.token, userId: data.userId, email: data.email, verifiedAt: Date.now() }
  try { saveClientAccount(account) } catch { void request('logout', {}, account.token).catch(() => {}); throw new ClientAccountError('storage') }
  // The local runtime shares only account identity across source/desktop origins.
  // Wait for its atomic write before the user closes this login window.
  await window.__storyforgeLocalAccount?.flush()
  saveClientLoginAttempt(null)
  return account
}
export async function signOutClient(onLocalSignOut?: () => void) {
  const previous = readClientAccount()
  saveClientAccount(null)
  window.dispatchEvent(new Event(LOGOUT))
  onLocalSignOut?.()
  await window.__storyforgeLocalAccount?.flush()
  if (previous) await request('logout', {}, previous.token).catch(() => {})
}

/** One immediate foreground observation, then only active foreground use every 30 min.
 * No background polling counted as use. Offline history is not invented on reconnect.
 */
export function observeClientUse() {
  let stopped = false, busy = false, lastSuccess = 0, lastInput = Date.now()
  let credential = readClientAccount()?.token
  const input = () => { lastInput = Date.now() }
  const observe = async () => {
    const current = readClientAccount()
    if (stopped || busy || !current || document.visibilityState !== 'visible' || !navigator.onLine) return
    if (current.token !== credential) { credential = current.token; lastSuccess = 0 }
    if (Date.now() - lastSuccess < 30 * 60_000 || Date.now() - lastInput > 5 * 60_000) return
    busy = true
    try {
      await request('activity', clientMetadata(), current.token)
      if (!stopped && readClientAccount()?.token === current.token) lastSuccess = Date.now()
    } catch (error) {
      if (!stopped && error instanceof ClientAccountError && error.kind === 'inactive' && readClientAccount()?.token === current.token) {
        // Never unmount an active editor or delete local work on a remote failure.
        try { saveClientAccount(null) } catch { /* Local work is independent of auth storage. */ }
      }
    } finally { busy = false }
  }
  const foreground = () => { if (document.visibilityState === 'visible') { input(); void observe() } }
  const changed = () => { input(); void observe() }
  const unsubscribe = subscribeClientAccount(changed)
  window.addEventListener('pointerdown', input); window.addEventListener('keydown', input)
  document.addEventListener('visibilitychange', foreground); window.addEventListener('online', foreground)
  const timer = window.setInterval(() => { void observe() }, 60_000)
  void observe()
  return () => {
    stopped = true; clearInterval(timer); unsubscribe()
    window.removeEventListener('pointerdown', input); window.removeEventListener('keydown', input)
    document.removeEventListener('visibilitychange', foreground); window.removeEventListener('online', foreground)
  }
}
