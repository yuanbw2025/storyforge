import { FeedbackError, clientFeedbackText } from '../../i18n/client-feedback'
import { feedbackStoreSchema, type FeedbackRecord, type FeedbackRevocation } from './followup-contract'

export const FEEDBACK_FOLLOWUP_KEY = 'storyforge_feedback_followup_v1'
export const FEEDBACK_FOLLOWUP_EVENT = 'storyforge-feedback-followup-change'
const revocationLifetime = 24 * 60 * 60_000
type StoredFeedback = ReturnType<typeof feedbackStoreSchema.parse>
type Snapshot = { entries: FeedbackRecord[]; revocations: FeedbackRevocation[]; error: string }
let rawCache: string | null | undefined
let snapshot: Snapshot = { entries: [], revocations: [], error: '' }
export function feedbackSnapshot(): Snapshot {
  try {
    const raw = localStorage.getItem(FEEDBACK_FOLLOWUP_KEY)
    if (raw === rawCache) return snapshot
    rawCache = raw
    const stored = raw ? feedbackStoreSchema.parse(JSON.parse(raw)) : undefined
    snapshot = { entries: stored?.entries ?? [], revocations: stored?.revocations ?? [], error: '' }
  } catch { rawCache = undefined; if (!snapshot.error) snapshot = { entries: [], revocations: [], error: clientFeedbackText('zh-CN', 'storageReadFailed') } }
  return snapshot
}
export function subscribeFeedback(listener: () => void) {
  const storage = (event: StorageEvent) => { if (!event.key || event.key === FEEDBACK_FOLLOWUP_KEY) { rawCache = undefined; listener() } }
  window.addEventListener(FEEDBACK_FOLLOWUP_EVENT, listener)
  window.addEventListener('storage', storage)
  return () => { window.removeEventListener(FEEDBACK_FOLLOWUP_EVENT, listener); window.removeEventListener('storage', storage) }
}
/** The dedicated metadata key never contains works, screenshots or operator credentials. */
async function changeFeedbackStorage(change: (stored: StoredFeedback) => StoredFeedback) {
  if (!navigator.locks?.request) throw new FeedbackError('storageUnsupported')
  await navigator.locks.request('storyforge-feedback-metadata-v1', async () => {
    const raw = localStorage.getItem(FEEDBACK_FOLLOWUP_KEY)
    const stored = raw ? feedbackStoreSchema.parse(JSON.parse(raw)) : { version: 1 as const, entries: [] }
    const { revocations, ...changed } = change(stored)
    const recent = revocations?.filter(row => row.revokedAt + revocationLifetime > Date.now())
    const next = feedbackStoreSchema.parse({ ...changed, ...(recent?.length ? { revocations: recent } : {}) })
    localStorage.setItem(FEEDBACK_FOLLOWUP_KEY, JSON.stringify(next))
    rawCache = undefined
    window.dispatchEvent(new Event(FEEDBACK_FOLLOWUP_EVENT))
  })
}
export function changeFeedback(change: (entries: FeedbackRecord[]) => FeedbackRecord[]) {
  return changeFeedbackStorage(stored => ({ ...stored, entries: change(stored.entries) }))
}

/** Save the verified withdrawal and remove its bearer credential in one native storage write. */
export async function acknowledgeFeedbackRevocation(id: string, token: string) {
  await changeFeedbackStorage(stored => {
    if (!stored.entries.some(row => row.id === id && row.token === token && row.state === 'revoking')) return stored
    const now = Date.now()
    const recent = (stored.revocations ?? []).filter(row => row.id !== id)
    return { ...stored, entries: stored.entries.filter(row => row.id !== id || row.token !== token),
      revocations: [...recent.slice(-49), { id, revokedAt: now }] }
  })
}

export function readFeedbackRevocation(id: string) {
  return feedbackSnapshot().revocations.find(row => row.id === id && row.revokedAt + revocationLifetime > Date.now())
}
export function createFeedbackToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), value => value.toString(16).padStart(2, '0')).join('')
}
export async function rememberFeedback(id: string, token: string, title: string) {
  await changeFeedback(entries => {
    const current = entries.find(row => row.id === id)
    if (current) {
      if (current.token !== token) throw new FeedbackError('credentialConflict')
      return entries
    }
    if (entries.length >= 50) throw new FeedbackError('storageFull')
    return [...entries, { id, token, title, createdAt: Date.now(), state: 'pending', readRevision: 0, notifiedRevision: 0, failures: 0, nextCheckAt: 0 }]
  })
}
export async function acknowledgeFeedback(id: string) {
  await changeFeedback(entries => entries.map(row => row.id === id && row.state === 'pending' ? { ...row, state: 'active', nextCheckAt: 0 } : row))
}
export async function rememberFeedbackNotices(notices: { id: string; revision: number }[]) {
  await changeFeedback(entries => entries.map(row => {
    const notice = notices.find(item => item.id === row.id)
    return notice ? { ...row, notifiedRevision: Math.max(row.notifiedRevision, notice.revision) } : row
  }))
}
