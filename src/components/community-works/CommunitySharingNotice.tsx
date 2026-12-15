import { ProjectCopyDiagnosticError } from '../../i18n/project-copy-value'
import { Fragment } from 'react'
import type { LangCode } from '../../i18n/catalog'
import type { MessageParams } from '../../i18n/types'
import { translate } from '../../i18n/core'
import { communitySharingFailureText, communitySharingMessageParts, communitySharingOriginalDiagnostic, displayCommunitySharing, type CommunitySharingFailure, type CommunitySharingKey } from '../../i18n/community-sharing'

/** Only the explicitly named parameters are original content. The surrounding
 * message remains owned UI and is never exempted as an author-written block. */
export function CommunityMessage({ locale, messageKey, params, original = [] }: {
  locale: LangCode; messageKey: CommunitySharingKey; params?: MessageParams; original?: readonly string[]
}) {
  return <>{communitySharingMessageParts(locale, messageKey, params).map((part, index) => part.kind === 'parameter' && original.includes(part.name)
    ? <span key={index} data-i18n-origin="author-original">{part.text}</span>
    : <Fragment key={index}>{part.text}</Fragment>)}</>
}

export type CommunityNotice = Readonly<{ key: CommunitySharingKey; params?: MessageParams } | CommunitySharingFailure>
export function CommunityOriginalDiagnostic({ locale, text }: { locale: LangCode; text: string }) {
  return <details className="text-xs text-text-muted">
    <summary>{translate(locale, 'startup.diagnostics')}</summary>
    <pre className="whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{text}</pre>
  </details>
}
export function CommunitySharingNotice({ locale, notice }: { locale: LangCode; notice: CommunityNotice | null }) {
  if (!notice) return null
  const failure = 'cause' in notice
  if (failure && notice.cause instanceof ProjectCopyDiagnosticError) {
    return <p role="alert" className="text-xs break-words">{notice.cause.formatNative(locale)}</p>
  }
  const diagnostic = failure ? communitySharingOriginalDiagnostic(notice.cause) : undefined
  return <>
    <p role={failure ? 'alert' : 'status'} className="text-xs break-words">{failure ? communitySharingFailureText(locale, notice) : displayCommunitySharing(locale, notice.key, notice.params)}</p>
    {diagnostic !== undefined && <CommunityOriginalDiagnostic locale={locale} text={diagnostic} />}
  </>
}
