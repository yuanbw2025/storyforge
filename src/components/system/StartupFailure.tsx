import type { ReactNode } from 'react'
import { useTranslation } from '../../i18n'

export default function StartupFailure({ message, versionMismatch, onRetry, children }: {
  message: string
  versionMismatch?: boolean
  onRetry: () => void
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return <main className="min-h-screen bg-bg-base p-8 text-text-primary" role="alert">
    <div className="mx-auto max-w-2xl rounded-xl border border-error/40 bg-bg-surface p-6">
      <h1 className="text-lg font-semibold text-error">{t('startup.title')}</h1>
      <p className="mt-3 text-sm leading-6">{versionMismatch ? t('startup.versionMismatch') : t('startup.blocked')}</p>
      <button type="button" className="lf-action mt-4" onClick={onRetry}>{t('startup.reload')}</button>
      <details className="mt-4">
        <summary>{t('startup.diagnostics')}</summary>
        <pre className="mt-2 overflow-auto rounded bg-bg-elevated p-3 text-xs" data-i18n-original-diagnostic="bootstrap">{message}</pre>
      </details>
      {children}
    </div>
  </main>
}
