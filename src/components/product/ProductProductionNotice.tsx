import { useCallback } from 'react'
import { useTranslation } from '../../i18n'
import type { MessageParams } from '../../i18n/types'
import {
  productProductionFailureDisplay, productProductionOriginalDiagnostic, productProductionText,
  productProductionUiDisplay, type ProductProductionKey, type ProductProductionUiText,
} from '../../i18n/product-production'

export function useProductProductionText() {
  const { lang } = useTranslation()
  const productText = useCallback((key: ProductProductionKey, params?: MessageParams) => productProductionText(lang, key, params), [lang])
  return { lang, productText }
}

export function ProductProductionNotice({ value, failure = false, className, role }: {
  value: ProductProductionUiText | null
  failure?: boolean
  className?: string
  role?: 'alert' | 'status'
}) {
  const { lang, t } = useTranslation()
  if (!value) return null
  const isFailure = failure || value instanceof Error
  const diagnostic = isFailure ? productProductionOriginalDiagnostic(value, lang) : ''
  return <div className={className} role={role ?? (isFailure ? 'alert' : 'status')}>
    {isFailure ? productProductionFailureDisplay(value, lang) : productProductionUiDisplay(value, lang)}
    {diagnostic && <details className="mt-2"><summary>{t('startup.diagnostics')}</summary>
      <pre className="whitespace-pre-wrap break-words" data-i18n-original-diagnostic="product-production">{diagnostic}</pre>
    </details>}
  </div>
}
