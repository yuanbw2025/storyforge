import type { LangCode } from './catalog'
import { LocalizedDomainError } from './domain-error'
import { ProjectCopyFragment } from './project-copy-value'
import type { ResolvedMediaCatalogV1 } from '../lib/types'

type Failure = ResolvedMediaCatalogV1['failures'][number]
type Reason = ProjectCopyFragment | LocalizedDomainError

// Keep the wire and recorded failure unchanged. Only a live catalog created
// by this resolver has a trusted message identity for display.
const reasons = new WeakMap<Failure, Reason>()

export function captureMediaFailure(assetKey: string, cause: unknown): Failure {
  const failure = { assetKey, reason: cause instanceof Error ? cause.message : String(cause) }
  if (cause instanceof ProjectCopyFragment || cause instanceof LocalizedDomainError) reasons.set(failure, cause)
  return failure
}

export function mediaFailureReason(failure: Failure): Reason | string {
  return reasons.get(failure) ?? failure.reason
}

type ReviewField = 'issue' | 'retryBlocker' | 'processingIssue'
const reviewReasons = new WeakMap<object, Partial<Record<ReviewField, Reason>>>()

/** Keep the public strings and availability checks of image and voice reviews.
 * The transient row carries only the software diagnostics it actually received. */
export function mediaReviewRow<T extends object, K extends ReviewField>(
  row: T, fields: Record<K, unknown>, style: 'message' | 'string' = 'message',
): T & Record<K, string> {
  const result = { ...row } as T & Record<K, string>
  const notes: Partial<Record<ReviewField, Reason>> = {}
  for (const key of Object.keys(fields) as K[]) {
    const value = fields[key]
    const text = style === 'message' && value instanceof Error ? value.message : String(value)
    Object.assign(result, { [key]: text })
    if (value instanceof ProjectCopyFragment || value instanceof LocalizedDomainError) notes[key] = value
  }
  if (Object.keys(notes).length) reviewReasons.set(result, notes)
  return result
}

export function mediaReviewText<K extends ReviewField>(row: Record<K, string>, key: K, locale: LangCode): string {
  const issue = reviewReasons.get(row)?.[key]
  return issue ? issue.formatNative(locale) : row[key]
}

export class MediaFailureList extends ProjectCopyFragment {
  constructor(private readonly failures: readonly Failure[]) {
    super(failures.map(f => f.assetKey + '：' + f.reason).join('；'))
  }
  formatNative(locale: LangCode): string {
    const zh = locale === 'zh-CN'
    return this.failures.map(f => {
      const issue = mediaFailureReason(f)
      return f.assetKey + (zh ? '：' : ': ') + (typeof issue === 'string' ? issue : issue.formatNative(locale))
    }).join(zh ? '；' : '; ')
  }
}
