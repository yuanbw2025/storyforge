import { FeedbackError, clientFeedbackText } from '../../i18n/client-feedback'
import { rememberFeedback, acknowledgeFeedback } from './followup-storage'
import { APP_BUILD_ID } from '../version'
import { safeFailureBuild, parseFailureEvent, type FailureEvent } from '../diagnostics/failure-summary'
import { diagnosticDetailsSupported, diagnosticWireError } from './diagnostic-wire'
import type { FeedbackImage } from './attachments'

export const CLIENT_SUPPORT_URL = 'https://storyforge-lab.com/v1/client-support'
export interface ClientMetadata {
  build: string
  platform: 'Windows' | 'macOS' | 'Linux' | 'Android' | 'iOS' | 'Other'
  distribution: 'desktop' | 'android' | 'portable' | 'web'
}
export interface ClientFeedback {
  version: 1
  id: string
  kind: 'bug' | 'feature'
  title: string
  description: string
  steps: string
  expected: string
  client: ClientMetadata
  diagnostics?: FailureEvent[]
  details?: {
    module: string
    browser: string
    actual: string
    model: string
    requestType: string
    workflow: string
    workaround: string
    references: string
    extra: string
  }
  followup?: { token: string }
  attachments?: FeedbackImage[]
}
export type FeedbackContents = Omit<ClientFeedback, 'id' | 'version' | 'followup'>
export interface FeedbackFormFields {
  title: string
  description: string
  expected: string
  module: string
  steps?: string
  browser?: string
  actual?: string
  model?: string
  requestType?: string
  workflow?: string
  workaround?: string
  references?: string
  extra?: string
}

export function buildFeedbackContents(kind: ClientFeedback['kind'], fields: FeedbackFormFields,
  attachments: FeedbackImage[] = [], errors?: FailureEvent[]): FeedbackContents {
  return {
    kind, title: fields.title.trim(), description: fields.description.trim(),
    steps: kind === 'bug' ? fields.steps?.trim() ?? '' : '', expected: fields.expected.trim(),
    details: {
      module: fields.module, browser: fields.browser ?? '', actual: fields.actual ?? '', model: fields.model ?? '',
      requestType: kind === 'feature' ? fields.requestType ?? clientFeedbackText('zh-CN', 'improvement') : '', workflow: fields.workflow ?? '',
      workaround: fields.workaround ?? '', references: fields.references ?? '', extra: fields.extra ?? '',
    },
    client: clientMetadata(), ...(attachments.length ? { attachments } : {}),
    ...(kind === 'bug' && errors ? { diagnostics: feedbackDiagnostics(errors) } : {}),
  }
}

interface FeedbackSubmissionOptions {
  signal?: AbortSignal
  assertMaySend?: () => void
  beforePost?: (wire: string) => Promise<void>
}

const rejectionKeys = {
  credentials: 'removeCredentials',
  conflict: 'receiptConflict',
  'rate-limit': 'rateLimited',
} as const

export class FeedbackSubmissionRejection extends FeedbackError {
  constructor(readonly reason: keyof typeof rejectionKeys) {
    super(rejectionKeys[reason])
  }
}
export function clientMetadata(): ClientMetadata {
  const ua = navigator.userAgent
  return {
    build: APP_BUILD_ID,
    platform: /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Macintosh/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other',
    distribution: window.storyforgeClient ? 'desktop' : import.meta.env.MODE === 'android' ? 'android' : import.meta.env.MODE === 'portable' ? 'portable' : 'web',
  }
}
export function feedbackDiagnostics(rows: FailureEvent[]): FailureEvent[] {
  return rows.map(row => parseFailureEvent(row)).filter((row): row is FailureEvent => !!row)
    .slice(-5).map(row => ({ ...row, frames: row.frames.slice(0, 3), build: safeFailureBuild(row.build) }))
}
export async function submitClientFeedback(body: ClientFeedback, options?: FeedbackSubmissionOptions): Promise<string> {
  options?.assertMaySend?.()
  const signal = (timeout: number) => options?.signal
    ? AbortSignal.any([options.signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout)
  let wire = feedbackWires.get(body)
  if (!wire) {
    wire = (async () => {
      if (body.details || body.attachments?.length || body.followup) {
        const response = await fetch(CLIENT_SUPPORT_URL + '/capabilities', { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', signal: signal(2000) })
        const capabilities = response.ok ? await response.json() as { feedbackForm?: number; feedbackImages?: number; feedbackFollowup?: number } : null
        if (((body.details || body.attachments?.length) && capabilities?.feedbackForm !== 2) || (body.attachments?.length && capabilities?.feedbackImages !== 1)) throw new FeedbackError('formUnsupported')
        if (body.followup && capabilities?.feedbackFollowup !== 1) throw new FeedbackError('followupUnsupported')
      }
      const extended = await diagnosticDetailsSupported(CLIENT_SUPPORT_URL)
      return { ...body, ...(body.diagnostics ? { diagnostics: body.diagnostics.map(row => diagnosticWireError(row, extended)) } : {}) }
    })()
    feedbackWires.set(body, wire)
  }
  const negotiated = await wire.catch(error => { feedbackWires.delete(body); throw error })
  const prepared = { ...negotiated, ...(negotiated.diagnostics ? { diagnostics: negotiated.diagnostics.map(row => diagnosticWireError(row, true)) } : {}) }
  // Manual reports are sent once per click. An unknown outcome retains the same id on retry.
  options?.assertMaySend?.()
  if (body.followup) await rememberFeedback(body.id, body.followup.token, body.title)
  const wireBody = JSON.stringify(prepared)
  await options?.beforePost?.(wireBody)
  options?.assertMaySend?.()
  const response = await fetch(CLIENT_SUPPORT_URL + '/feedback', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
    referrerPolicy: 'no-referrer', redirect: 'error', signal: signal(15_000), body: wireBody,
  })
  const result: unknown = await response.json().catch(() => null)
  if (response.ok && result && typeof result === 'object' && 'accepted' in result && result.accepted === true
    && 'id' in result && result.id === body.id
    && (!body.attachments?.length || ('attachmentCount' in result && result.attachmentCount === body.attachments.length))) {
    // The credential was durably saved before POST. A failed acknowledgment
    // write leaves a queryable pending receipt rather than resubmitting content.
    if (body.followup) await acknowledgeFeedback(body.id).catch(() => undefined)
    return body.id
  }
  const code = result && typeof result === 'object' && 'error' in result ? result.error : ''
  if (code === 'REMOVE_CREDENTIALS') throw new FeedbackSubmissionRejection('credentials')
  if (response.status === 429) throw new FeedbackSubmissionRejection('rate-limit')
  if (response.status === 409) throw new FeedbackSubmissionRejection('conflict')
  throw new FeedbackError('receiptMissing')
}
const feedbackWires = new WeakMap<ClientFeedback, Promise<ClientFeedback>>()
