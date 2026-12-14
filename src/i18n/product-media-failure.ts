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
