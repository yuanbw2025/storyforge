// Served only by a loopback StoryForge runtime; no credentials are bundled here.
/* global window, document, localStorage */
/** @typedef {{ready: Promise<void>, flush: () => Promise<void>}} LocalAccountBootstrap */
/** @typedef {Window & typeof globalThis & {__storyforgeLocalAccount?: LocalAccountBootstrap}} LocalAccountWindow */
/** @typedef {{account: import('./store.mjs').Account|null, raw: string|null}} AccountChange */
export async function initializeLocalAccount() {
  const accountWindow = /** @type {LocalAccountWindow} */ (window)
  if (accountWindow.__storyforgeLocalAccount) return accountWindow.__storyforgeLocalAccount.ready
  const endpoint = '/storyforge/local-account/v1/session'
  const CHANGE = 'storyforge-client-account-changed'
  const INSTALLATION = 'storyforge-client-account-installation-v1'
  /** @type {import('./store.mjs').AccountState|null|undefined} */
  let state
  /** @type {string} */
  let key
  /** @type {string|null|undefined} */
  let previous
  /** @type {AccountChange|undefined} */
  let pending
  let applying = false, queue = Promise.resolve(), stopped = false
  /** @returns {import('./store.mjs').Account|null} */
  function local() { try { return JSON.parse(localStorage.getItem(key) || 'null') } catch { return null } }
  /** @param {Record<string, unknown>} body @returns {Promise<{state: import('./store.mjs').AccountState|null, serviceOrigin: string}>} */
  async function request(body) {
    const response = await fetch(endpoint, { method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error',
      headers: { 'Content-Type': 'application/json', 'X-StoryForge-Account': '1' }, body: JSON.stringify(body), signal: AbortSignal.timeout(1500) })
    if (!response.ok && response.status !== 409) throw new Error('Local account unavailable')
    return response.json()
  }
  /** @param {{state: import('./store.mjs').AccountState|null}} result */
  function apply(result) {
    if (!result.state) return
    state = result.state
    applying = true
    try {
      const before = localStorage.getItem(key)
      if (state.account) localStorage.setItem(key, JSON.stringify(state.account))
      else if (!state.virgin) localStorage.removeItem(key)
      localStorage.setItem(INSTALLATION, state.deviceId)
      previous = localStorage.getItem(key)
      if (before !== previous) window.dispatchEvent(new Event(CHANGE))
    } finally { applying = false }
  }
  async function sync() {
    if (pending) { await publish(pending); if (pending) return }
    const result = await request({ op: 'read' })
    key = 'storyforge-client-account-v1:' + result.serviceOrigin
    if (pending) { state = result.state; return }
    if (!result.state) throw new Error('Local account state unavailable')
    const existing = local()
    // Only the never-used machine cache may adopt an older branch's login.
    // Logout leaves a tombstone, so stale browser storage cannot log it back in.
    if (result.state.virgin && existing) {
      apply(await request({ op: 'adopt', revision: result.state.revision, account: existing,
        deviceId: localStorage.getItem(INSTALLATION) || result.state.deviceId }))
    } else apply(result)
  }
  /** @param {AccountChange} change */
  async function publish(change) {
    if (!state) throw new Error('Local account state unavailable')
    const result = await request({ op: 'write', revision: state.revision, account: change.account })
    state = result.state
    if (pending === change) pending = undefined
    // A login write finishing after a local logout must not restore that login.
    if (localStorage.getItem(key) === change.raw) apply(result)
  }
  function changed() {
    if (applying || !state || !key) return
    const next = localStorage.getItem(key)
    if (next === previous) return
    const change = { account: local(), raw: next }
    previous = next
    pending = change
    queue = queue.then(() => publish(change)).catch(() => { /* Keep the local login and retry the pending write on focus. */ })
  }
  function foreground() {
    if (stopped || document.visibilityState !== 'visible') return
    queue = queue.then(sync).catch(() => {})
  }
  const ready = sync().catch(() => {}).then(() => {
    window.addEventListener(CHANGE, changed)
    window.addEventListener('storage', changed)
    window.addEventListener('focus', foreground)
    document.addEventListener('visibilitychange', foreground)
    let timer = setInterval(foreground, 30_000)
    window.addEventListener('pagehide', () => { stopped = true; clearInterval(timer) })
    window.addEventListener('pageshow', event => { if (event.persisted) { stopped = false; timer = setInterval(foreground, 30_000); foreground() } })
  })
  accountWindow.__storyforgeLocalAccount = { ready, flush: () => queue }
  return ready
}
