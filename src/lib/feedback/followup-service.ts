import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { CLIENT_SUPPORT_URL } from './client-support'
import { feedbackProgressSchema, type FeedbackRecord } from './followup-contract'
import { acknowledgeFeedbackRevocation, changeFeedback, feedbackSnapshot } from './followup-storage'

const lifetime = 90 * 86400_000
let refreshing: Promise<void> | undefined
let storageBlocked = false
interface FeedbackFollowupOptions {
  signal?: AbortSignal
  assertAuthorized?: () => void
  assertCurrent?: (entry?: FeedbackRecord) => void
}
type FeedbackInboxOptions = FeedbackFollowupOptions & { includes: (entry: FeedbackRecord) => boolean }
type FeedbackCheck = 'updated' | 'revoked' | 'unavailable' | 'unconfirmed'

async function request(entry: FeedbackRecord, revoke: boolean, signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(10_000)
  return fetch(CLIENT_SUPPORT_URL + '/feedback-followup', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    body: JSON.stringify({ id: entry.id, token: entry.token, revoke,
      acknowledgment: { receivedRevision: entry.progress?.revision ?? 0, readRevision: Math.min(entry.readRevision, entry.progress?.revision ?? 0) } }),
  })
}
async function update(id: string, token: string, change: (entry: FeedbackRecord) => FeedbackRecord | null) {
  await changeFeedback(entries => entries.flatMap(row => {
    if (row.id !== id || row.token !== token) return [row]
    const next = change(row)
    return next ? [next] : []
  }))
}
async function check(entry: FeedbackRecord, force: boolean, options?: FeedbackFollowupOptions): Promise<FeedbackCheck> {
  options?.assertAuthorized?.()
  const now = Date.now()
  if (entry.createdAt + lifetime <= now) {
    await update(entry.id, entry.token, row => ({ ...row, state: 'unavailable' })); return 'unavailable'
  }
  if (!force && (entry.nextCheckAt > now || entry.failures >= 5 || entry.state === 'unavailable')) return 'unconfirmed'
  try {
    const revoking = entry.state === 'revoking'
    const response = await request(entry, revoking, options?.signal)
    if (revoking && response.ok) {
      if ((await response.json() as { revoked?: boolean }).revoked !== true) throw new SfProjectCopyError("/source_e76ddf89cdabdcb3c5e5ed16", 'Invalid revocation receipt')
      await acknowledgeFeedbackRevocation(entry.id, entry.token); return 'revoked'
    }
    if (response.status === 404 && entry.state !== 'pending') {
      await update(entry.id, entry.token, row => row.state === 'revoking' ? row : { ...row, state: 'unavailable' }); return 'unavailable'
    }
    if (!response.ok) throw new SfProjectCopyError("/source_9104396b82ca78af154c389d", 'Feedback follow-up unavailable')
    const body = await response.json() as { progress?: unknown }
    const progress = feedbackProgressSchema.parse(body.progress)
    if (progress.expiresAt <= now || progress.updatedAt > now + 300_000) throw new SfProjectCopyError("/source_d71b3d2c0f83aab68c730a67", 'Invalid progress time')
    await update(entry.id, entry.token, row => row.state === 'revoking' ? row : {
      ...row, state: 'active', failures: 0, nextCheckAt: now + 10 * 60_000,
      progress: progress.revision >= (row.progress?.revision ?? 0) ? progress : row.progress,
    })
    return 'updated'
  } catch {
    await update(entry.id, entry.token, row => ({ ...row, failures: Math.min(5, row.failures + 1), nextCheckAt: now + Math.min(60 * 60_000, 60_000 * 2 ** row.failures) }))
    return 'unconfirmed'
  }
}
export async function refreshFeedbackEntry(id: string, options?: FeedbackFollowupOptions): Promise<FeedbackCheck> {
  options?.assertAuthorized?.()
  if (!navigator.locks?.request || !navigator.onLine) return 'unconfirmed'
  return navigator.locks.request('storyforge-feedback-poll-v1', { signal: options?.signal }, async () => {
    options?.assertAuthorized?.()
    const entry = feedbackSnapshot().entries.find(row => row.id === id)
    options?.assertCurrent?.(entry)
    return entry && entry.state !== 'unavailable' ? await check(entry, true, options) : 'unavailable'
  })
}
export function refreshFeedbacks(force = false, options?: FeedbackInboxOptions): Promise<void> {
  if (!options && refreshing) return refreshing
  if (storageBlocked && !force) return Promise.resolve()
  if (force) storageBlocked = false
  const refresh = (async () => {
    options?.assertAuthorized?.()
    if (!navigator.locks?.request) return
    const includes = (entry: FeedbackRecord) => !options || options.includes(entry)
    const expired = (entry: FeedbackRecord) => includes(entry) && (entry.progress?.expiresAt ?? entry.createdAt + lifetime) <= Date.now()
    if (feedbackSnapshot().entries.some(expired)) await changeFeedback(rows => {
      options?.assertAuthorized?.()
      return rows.filter(row => !expired(row))
    })
    if (!navigator.onLine || (!force && document.visibilityState !== 'visible')) return
    await navigator.locks.request('storyforge-feedback-poll-v1', options ? { signal: options.signal } : { ifAvailable: true }, async lock => {
      if (!lock) return
      const due = feedbackSnapshot().entries.filter(row => includes(row) && row.state !== 'unavailable' && (force || (row.nextCheckAt <= Date.now() && row.failures < 5)))
        .sort((a, b) => Number(b.state === 'revoking') - Number(a.state === 'revoking') || a.nextCheckAt - b.nextCheckAt).slice(0, 6)
      for (let index = 0; index < due.length; index += 3) {
        if (!navigator.onLine || (!force && document.visibilityState !== 'visible')) break
        // At most two batches of three timed requests per tick. Clearing or
        // withdrawal during an await must win over a late progress response.
        await Promise.all(due.slice(index, index + 3).map(async row => {
          const current = feedbackSnapshot().entries.find(entry => entry.id === row.id && entry.token === row.token)
          if (current && includes(current)) await check(current, force, options)
        }))
      }
    })
  })()
  if (options) return refresh
  refreshing = refresh.catch(error => { storageBlocked = true; throw error }).finally(() => { refreshing = undefined })
  return refreshing
}
export function installFeedbackFollowup(onFailure: () => void = () => {}) {
  const tick = () => { void refreshFeedbacks().catch(onFailure) }
  tick()
  const timer = window.setInterval(tick, 60_000)
  window.addEventListener('online', tick)
  document.addEventListener('visibilitychange', tick)
  return () => { clearInterval(timer); window.removeEventListener('online', tick); document.removeEventListener('visibilitychange', tick) }
}

function updateSelectedFeedback(id: string, change: (row: FeedbackRecord) => FeedbackRecord | null, options?: FeedbackFollowupOptions) {
  return changeFeedback(entries => {
    options?.assertAuthorized?.()
    options?.assertCurrent?.(entries.find(row => row.id === id))
    return entries.flatMap(row => {
      if (row.id !== id) return [row]
      const changed = change(row)
      return changed ? [changed] : []
    })
  })
}

export async function readFeedbackProgress(id: string, options?: FeedbackFollowupOptions & { displayedRevision?: number }) {
  options?.assertAuthorized?.()
  // A different window may receive a later revision while we wait for the metadata lock.
  const visible = options?.displayedRevision ?? feedbackSnapshot().entries.find(row => row.id === id)?.progress?.revision ?? 0
  await updateSelectedFeedback(id, row => ({
    ...row, readRevision: Math.max(row.readRevision, Math.min(visible, row.progress?.revision ?? 0)), nextCheckAt: 0,
  }), options)
  return refreshFeedbackEntry(id, { signal: options?.signal, assertAuthorized: options?.assertAuthorized })
}
export async function stopFeedbackFollowup(id: string, options?: FeedbackFollowupOptions) {
  await updateSelectedFeedback(id, row => ({ ...row, state: 'revoking', failures: 0, nextCheckAt: 0 }), options)
  return refreshFeedbackEntry(id, { signal: options?.signal, assertAuthorized: options?.assertAuthorized })
}
export async function removeExpiredFeedback(id: string, options?: FeedbackFollowupOptions) {
  await updateSelectedFeedback(id, row => row.state === 'unavailable' ? null : row, options)
}
