import { projectCopyErrorMessage } from '../../i18n/project-copy-value'
import type { ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from '../../i18n/author-save'
import { displayLocalSave } from '../../i18n/local-save'
import { masterUITranslator } from '../../i18n/master-ui'

export default function MasterFailure({ error, cause, message, className = 'agent-error', children }: { error?: string; cause?: unknown; message?: string; className?: string; children?: ReactNode }) {
  const { lang } = useTranslation(), t = masterUITranslator(lang), original = cause ?? error
  const diagnostic = authorSaveOriginalDiagnostic(original)
  const hasProjectDetail = diagnostic !== undefined && projectCopyErrorMessage(original) !== undefined
  const detail = isKnownAuthorSaveFailure(original) ? authorSaveFailureText(lang, original) : t('operationFailed')
  return <div role="alert" className={className}>
    {message && hasProjectDetail && detail !== message
      ? <details><summary>{message}</summary><p className="mt-1 text-xs">{detail}</p></details>
      : <p>{message ?? detail}</p>}
    {!hasProjectDetail && diagnostic !== undefined && <details className="mt-1 text-xs text-text-muted"><summary>{displayLocalSave(lang, 'originalDiagnostic')}</summary><pre data-i18n-original-diagnostic="master" className="whitespace-pre-wrap break-words">{diagnostic}</pre></details>}
    {children}
  </div>
}
