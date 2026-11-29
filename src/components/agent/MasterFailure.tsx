import type { ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from '../../i18n/author-save'
import { displayLocalSave } from '../../i18n/local-save'
import { masterUITranslator } from '../../i18n/master-ui'

export default function MasterFailure({ error, cause, message, className = 'agent-error', children }: { error?: string; cause?: unknown; message?: string; className?: string; children?: ReactNode }) {
  const { lang } = useTranslation(), t = masterUITranslator(lang), original = cause ?? error
  const diagnostic = authorSaveOriginalDiagnostic(original)
  return <div role="alert" className={className}>
    <p>{message ?? (isKnownAuthorSaveFailure(original) ? authorSaveFailureText(lang, original) : t('operationFailed'))}</p>
    {diagnostic !== undefined && <details className="mt-1 text-xs text-text-muted"><summary>{displayLocalSave(lang, 'originalDiagnostic')}</summary><pre data-i18n-original-diagnostic="master" className="whitespace-pre-wrap break-words">{diagnostic}</pre></details>}
    {children}
  </div>
}
