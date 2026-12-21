import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { buildFailureSummary } from '../diagnostics/build-failure-summary'
import type { FeedbackImage } from '../feedback/attachments'
import { buildFeedbackContents, CLIENT_SUPPORT_URL, FeedbackSubmissionRejection, submitClientFeedback } from '../feedback/client-support'
import { readFeedbackProgress, refreshFeedbackEntry, refreshFeedbacks, removeExpiredFeedback, stopFeedbackFollowup } from '../feedback/followup-service'
import { createFeedbackToken, feedbackSnapshot, readFeedbackRevocation } from '../feedback/followup-storage'
import type { FeedbackRecord } from '../feedback/followup-contract'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { mcpReceiptResult, readMcpReceipt, updateMcpReceipt, type McpResult } from './receipts'

type Submit = McpToolArguments['storyforge_device_feedback_submit']
type Action = McpToolArguments['storyforge_device_feedback_action']['action']

export type McpFeedbackReceipt =
  | { kind: 'report'; feedbackId: string; digest: string; followup: boolean; wireSha256?: string }
  | { kind: 'mark-read'; feedbackId: string; readRevision: number }
  | { kind: 'stop-followup' | 'clear-unavailable'; feedbackId: string }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_e096486aa76fa4d1ddba38ac', 'The original feedback changed. Review the current receipt in StoryForge.'))

function assertFeedbackAccess(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-feedback') throw mcpUnavailable()
}

export async function previewMcpFeedbackDiagnostics(auth: McpAuthorization) {
  assertFeedbackAccess(auth)
  const report = await buildFailureSummary({ includeLauncher: false })
  assertFeedbackAccess(auth)
  return JSON.stringify(report, null, 2)
}

function entries() {
  const snapshot = feedbackSnapshot()
  if (snapshot.error) throw new McpActionError('not_available', new ProjectCopyText('/source_52f77b4572c086e08a3f7060', 'StoryForge could not read its local feedback inbox.'))
  return snapshot.entries
}

function entryRevision(row: FeedbackRecord) {
  return hashCanonicalValueInTransactionV1({ id: row.id, createdAt: row.createdAt, state: row.state,
    progress: row.progress ?? null, readRevision: row.readRevision })
}

function describeEntry(row: FeedbackRecord) {
  return { feedbackId: row.id, title: row.title, state: row.state, createdAt: row.createdAt, revision: entryRevision(row),
    stage: row.progress?.stage, readRevision: row.readRevision, unread: (row.progress?.revision ?? 0) > row.readRevision,
    consecutiveFailures: row.failures }
}

export function listMcpFeedback(auth: McpAuthorization) {
  assertFeedbackAccess(auth)
  return { entries: entries().map(describeEntry), online: navigator.onLine }
}

export function readMcpFeedback(auth: McpAuthorization, id: string) {
  assertFeedbackAccess(auth)
  const row = entries().find(item => item.id === id)
  if (row) return { ...describeEntry(row), progress: row.progress, online: navigator.onLine }
  const revoked = readFeedbackRevocation(id)
  if (revoked) return { feedbackId: id, state: 'revoked' as const, revokedAt: revoked.revokedAt }
  throw mcpUnavailable()
}

async function originalSubmission(auth: McpAuthorization, id: string) {
  const row = await readMcpReceipt(auth.scopeKey, id)
  if (!row || row.nativeFeedback?.kind !== 'report') throw mcpUnavailable()
  if (row.state !== 'needs_verification' && row.state !== 'committed') throw changed()
  return { row, original: row.nativeFeedback }
}

export async function prepareMcpFeedbackReport(auth: McpAuthorization, args: Submit) {
  assertFeedbackAccess(auth)
  const recovery = args.recoverOperationId ? await originalSubmission(auth, args.recoverOperationId) : undefined
  if (recovery && recovery.original.followup !== (args.followup === true)) throw changed()
  const errors = args.form.kind === 'bug' && args.form.includeDiagnostics ? (await buildFailureSummary()).errors : undefined
  const contents = buildFeedbackContents(args.form.kind, args.form, [], errors)
  assertFeedbackAccess(auth)
  return { contents, screenshotCount: args.screenshotCount ?? 0, followup: args.followup === true, destination: CLIENT_SUPPORT_URL,
    ...(recovery ? { originalFeedbackId: recovery.original.feedbackId } : {}) }
}

export type McpFeedbackReportReview = Awaited<ReturnType<typeof prepareMcpFeedbackReport>>

export async function sendMcpFeedbackReport(auth: McpAuthorization, args: Submit, reviewed: McpFeedbackReportReview,
  local: { images: FeedbackImage[]; followupConfirmed: boolean }, id: string, beforePost: (receipt: McpFeedbackReceipt) => Promise<void>) {
  assertFeedbackAccess(auth)
  if (local.images.length !== reviewed.screenshotCount || reviewed.followup && !local.followupConfirmed) throw mcpUnavailable()
  const contents = { ...reviewed.contents, ...(local.images.length ? { attachments: local.images } : {}) }
  const digest = await hashCanonicalValue({ contents, destination: reviewed.destination, followup: reviewed.followup })
  const feedbackId = reviewed.originalFeedbackId ?? id.slice(3)
  const authorize = () => assertFeedbackAccess(auth)
  const submit = async () => {
    authorize()
    const recovery = args.recoverOperationId ? await originalSubmission(auth, args.recoverOperationId) : undefined
    if (recovery && (recovery.original.digest !== digest || recovery.original.feedbackId !== feedbackId)) throw changed()
    if (recovery?.row.state === 'committed') {
      if (!recovery.row.result) throw mcpUnavailable()
      return recovery.row.result
    }
    const receipt: McpFeedbackReceipt = { kind: 'report', feedbackId, digest, followup: reviewed.followup }
    const entry = reviewed.followup ? entries().find(item => item.id === feedbackId) : undefined
    if (readFeedbackRevocation(feedbackId) || entry?.state === 'revoking' || entry?.state === 'unavailable') throw changed()
    if (recovery && reviewed.followup && !entry) throw mcpUnavailable()
    let result = reviewed.followup ? recoverMcpFeedback(auth, receipt) : undefined
    if (!result) {
      const followup = reviewed.followup ? { token: entry?.token ?? createFeedbackToken() } : undefined
      const accepted = await submitClientFeedback({ version: 1, id: feedbackId, ...contents, ...(followup ? { followup } : {}) }, {
        signal: auth.signal, assertMaySend: authorize, beforePost: async wire => {
          const wireSha256 = await sha256Text(wire)
          if (recovery && recovery.original.wireSha256 !== wireSha256) throw changed()
          await beforePost({ ...receipt, wireSha256 })
        },
      }).catch(error => {
        if (!(error instanceof FeedbackSubmissionRejection)) throw error
        const state = error.reason === 'conflict' ? 'conflict' : error.reason === 'credentials' ? 'invalid_input' : 'not_available'
        throw new McpActionError(state, error.message)
      })
      result = { feedbackId: accepted, state: 'accepted', attachmentCount: local.images.length, followup: reviewed.followup }
    }
    if (recovery) await updateMcpReceipt({ id: recovery.row.id, scopeKey: auth.scopeKey, expectedState: 'needs_verification',
      patch: { state: 'committed', result, message: undefined } })
    return result
  }
  if (navigator.locks?.request) {
    return navigator.locks.request('storyforge-mcp-feedback-' + feedbackId, { signal: auth.signal }, submit)
  }
  if (reviewed.originalFeedbackId) throw mcpUnavailable()
  return submit()
}

function actionEntry(action: Exclude<Action, { kind: 'refresh-inbox' }>, row?: FeedbackRecord) {
  if (!row || entryRevision(row) !== action.expectedRevision) throw changed()
  if (action.kind === 'mark-read' && (row.state !== 'active' || (row.progress?.revision ?? 0) <= row.readRevision)) throw changed()
  if (action.kind === 'clear-unavailable' ? row.state !== 'unavailable' : row.state === 'unavailable') throw changed()
  return row
}

export function prepareMcpFeedbackAction(auth: McpAuthorization, action: Action) {
  assertFeedbackAccess(auth)
  const current = entries()
  if (action.kind === 'refresh-inbox') {
    return { action, records: current.map(describeEntry) }
  }
  const row = actionEntry(action, current.find(item => item.id === action.feedbackId))
  return { action, records: [describeEntry(row)], progress: row.progress }
}

export type McpFeedbackActionReview = ReturnType<typeof prepareMcpFeedbackAction>

export async function applyMcpFeedbackAction(auth: McpAuthorization, review: McpFeedbackActionReview,
  record: (receipt: McpFeedbackReceipt) => Promise<void>): Promise<McpResult> {
  assertFeedbackAccess(auth)
  const { action } = review
  const assertAuthorized = () => assertFeedbackAccess(auth)
  const options = { signal: auth.signal, assertAuthorized }
  if ((action.kind === 'refresh-inbox' || action.kind === 'refresh') && !navigator.onLine) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_c236e064fc90c2e34d8b8de0', 'This StoryForge window is offline. The local inbox remains available.'))
  }
  if (action.kind === 'refresh-inbox') {
    const states = new Map(review.records.map(row => [row.feedbackId, row.state]))
    await refreshFeedbacks(true, { ...options, includes: row => states.get(row.id) === row.state })
    return { state: 'completed', result: listMcpFeedback(auth) }
  }
  const feedbackId = action.feedbackId
  const selected = { ...options, assertCurrent: (row?: FeedbackRecord) => { actionEntry(action, row) } }
  if (action.kind === 'refresh') {
    const outcome = await refreshFeedbackEntry(feedbackId, selected)
    return { state: outcome === 'unconfirmed' ? 'needs_verification' : 'completed', result: readMcpFeedback(auth, feedbackId) }
  }
  const latest = actionEntry(action, entries().find(row => row.id === feedbackId))
  const receipt: McpFeedbackReceipt = action.kind === 'mark-read'
    ? { kind: action.kind, feedbackId, readRevision: latest.progress!.revision }
    : { kind: action.kind, feedbackId }
  await record(receipt)
  if (action.kind === 'mark-read') await readFeedbackProgress(feedbackId, selected)
  else if (action.kind === 'stop-followup') await stopFeedbackFollowup(feedbackId, selected)
  else await removeExpiredFeedback(feedbackId, selected)
  const result = recoverMcpFeedback(auth, receipt)
  if (result) return { state: 'committed', result }
  return { state: 'needs_verification', result: readMcpFeedback(auth, feedbackId), message: 'StoryForge retained the original follow-up change for native verification.' }
}

export function recoverMcpFeedback(auth: McpAuthorization, receipt: McpFeedbackReceipt): object | undefined {
  assertFeedbackAccess(auth)
  if (receipt.kind === 'report' && !receipt.followup) return undefined
  const { feedbackId } = receipt
  const row = entries().find(item => item.id === feedbackId)
  switch (receipt.kind) {
    case 'report':
      if (receipt.followup && row?.state === 'active') return { feedbackId, state: 'accepted', followup: true, receiptSource: 'native-followup' }
      break
    case 'mark-read':
      if (row && row.readRevision >= receipt.readRevision) return readMcpFeedback(auth, feedbackId)
      break
    case 'stop-followup': {
      const actual = readFeedbackRevocation(feedbackId)
      if (actual && !row) return { feedbackId, state: 'revoked', revokedAt: actual.revokedAt }
      break
    }
    case 'clear-unavailable':
      if (!row) return { feedbackId, state: 'removed' }
  }
}

export async function inspectMcpFeedbackReceipt(auth: McpAuthorization, operationId: string) {
  assertFeedbackAccess(auth)
  const row = await readMcpReceipt(auth.scopeKey, operationId)
  if (!row?.nativeFeedback) throw mcpUnavailable()
  if (row.state !== 'running' && row.state !== 'needs_verification') return mcpReceiptResult(row)
  const result = recoverMcpFeedback(auth, row.nativeFeedback)
  if (!result) return { ...mcpReceiptResult(row), state: 'needs_verification' as const }
  const updated = await updateMcpReceipt({ id: row.id, scopeKey: auth.scopeKey, expectedState: row.state,
    patch: { state: 'committed', result, message: undefined } })
  return updated ? mcpReceiptResult(updated) : mcpReceiptResult(row)
}
