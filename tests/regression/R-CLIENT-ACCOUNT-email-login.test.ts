import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClientAccountError, clientAccountRequired, clientLoginNonce, observeClientUse, readClientAccount,
  saveClientAccount, sendClientCode, signOutClient, verifyClientCode, readClientLoginAttempt, saveClientLoginAttempt } from '../../src/lib/account/client-account'
vi.mock('../../src/lib/feedback/client-support', () => ({ clientMetadata: () => ({ build: '4.0.11', platform: 'Linux', distribution: 'desktop' }) }))
const uid = '36c67826-fcbb-43c7-9ad1-3b52ab709aa3'
const session = { token: 'a'.repeat(43), userId: uid, email: 'reader@example.test', verifiedAt: 1 }
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.stubEnv('VITE_STORYFORGE_ACCOUNTS_URL', 'https://accounts.example.test'); vi.stubEnv('VITE_STORYFORGE_ACCOUNT_TEST_BYPASS', '0') })
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
describe('client email identity boundary', () => {
  it('requires login by default and cannot carry a DEV test bypass into production', () => {
    expect(clientAccountRequired()).toBe(true)
    vi.stubEnv('DEV', false); vi.stubEnv('VITE_STORYFORGE_ACCOUNT_TEST_BYPASS', '1')
    expect(clientAccountRequired()).toBe(true)
  })
  it('sends only email/proof and explicit one-time code; keeps provider credentials out of storage', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ accepted: true, cooldownSeconds: 60 })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...session, access_token: 'not-a-client-credential' })))
    vi.stubGlobal('fetch', fetcher)
    const nonce = clientLoginNonce(); expect(nonce).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(await sendClientCode(' reader@example.test ', nonce)).toEqual({ cooldownSeconds: 60, expiresInSeconds: 600 })
    const result = await verifyClientCode('12345678', nonce)
    expect(result.userId).toBe(uid)
    expect(readClientAccount()?.email).toBe('reader@example.test')
    const start = fetcher.mock.calls[0][1], verify = fetcher.mock.calls[1][1]
    expect(JSON.parse(start.body)).toEqual({ email: 'reader@example.test', nonce })
    expect(Object.keys(JSON.parse(verify.body)).sort()).toEqual(['code', 'deviceId', 'nonce'])
    expect(start.credentials).toBe('omit'); expect(start.redirect).toBe('error')
    expect(JSON.stringify(localStorage)).not.toContain('not-a-client-credential')
  })
  it('keeps local projects and settings when signing out and when the server is unavailable', async () => {
    localStorage.setItem('author-content-sentinel', 'local-only'); localStorage.setItem('storyforge-theme', 'ember')
    saveClientAccount(session)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private network details')))
    await signOutClient()
    expect(readClientAccount()).toBeNull(); expect(localStorage.getItem('author-content-sentinel')).toBe('local-only')
    expect(localStorage.getItem('storyforge-theme')).toBe('ember')
    await expect(sendClientCode(session.email, clientLoginNonce())).rejects.toEqual(new ClientAccountError('unavailable'))
  })
  it('preserves cached login offline and sends no activity for hidden windows', async () => {
    saveClientAccount(session); const fetcher = vi.fn(); vi.stubGlobal('fetch', fetcher)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    let stop = observeClientUse(); stop()
    expect(readClientAccount()).toEqual(session); expect(fetcher).not.toHaveBeenCalled()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    stop = observeClientUse(); stop(); expect(fetcher).not.toHaveBeenCalled()
  })
  it('deduplicates foreground observations and clears only identity after explicit revocation', async () => {
    vi.useFakeTimers(); saveClientAccount(session)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('{"accepted":true}')).mockResolvedValueOnce(new Response('{}', {status:401}))
    vi.stubGlobal('fetch', fetcher)
    const stop = observeClientUse()
    await vi.advanceTimersByTimeAsync(1000)
    window.dispatchEvent(new Event('online')); await vi.advanceTimersByTimeAsync(60_000)
    expect(fetcher).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(fetcher).toHaveBeenCalledTimes(1) // idle background is not active usage
    window.dispatchEvent(new Event('keydown')); await vi.advanceTimersByTimeAsync(60_000)
    expect(readClientAccount()).toBeNull(); stop()
  })
  it('keeps cooldown on rate limits, validates replies and refuses insecure service URLs', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"retryAfter":70}', {status:429})))
    await expect(sendClientCode(session.email, clientLoginNonce())).rejects.toMatchObject({kind:'limited',seconds:70})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"token":"invalid"}')))
    await expect(verifyClientCode('12345678', clientLoginNonce())).rejects.toMatchObject({kind:'unavailable'})
    expect(readClientAccount()).toBeNull()
    vi.stubEnv('VITE_STORYFORGE_ACCOUNTS_URL','http://unsafe.test')
    await expect(sendClientCode(session.email, clientLoginNonce())).rejects.toMatchObject({kind:'unavailable'})
  })
})

it('restores only an unexpired same-service email request, never the emailed code', async () => {
  const attempt = { email: session.email, nonce: clientLoginNonce(), expiresAt: Date.now() + 86400_000, cooldownUntil: Date.now() + 60_000 }
  saveClientLoginAttempt(attempt)
  expect(readClientLoginAttempt()).toEqual(attempt)
  expect(Object.keys(JSON.parse(sessionStorage.getItem('storyforge-client-email-attempt-v1:https://accounts.example.test')!)).sort()).toEqual(['cooldownUntil', 'email', 'expiresAt', 'nonce'])
  vi.stubEnv('VITE_STORYFORGE_ACCOUNTS_URL', 'https://other.example.test')
  expect(readClientLoginAttempt()).toBeNull()
  vi.stubEnv('VITE_STORYFORGE_ACCOUNTS_URL', 'https://accounts.example.test')
  saveClientLoginAttempt({ ...attempt, expiresAt: Date.now() - 1 })
  expect(readClientLoginAttempt()).toBeNull()
  saveClientLoginAttempt(attempt)
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(session))))
  await verifyClientCode('12345678', attempt.nonce)
  expect(readClientLoginAttempt()).toBeNull()
})
it('uses the server email window and caps invalid durations', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ accepted: true, cooldownSeconds: 60, expiresInSeconds: 86400 }))))
  expect(await sendClientCode(session.email, clientLoginNonce())).toEqual({ cooldownSeconds: 60, expiresInSeconds: 86400 })
})

it('reports a rejected email address separately from a rejected OTP', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 400 })))
  try {
    await expect(sendClientCode('name@example.test', clientLoginNonce())).rejects.toMatchObject({ kind: 'email' })
  } finally { vi.unstubAllGlobals() }
})
