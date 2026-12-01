import { useTranslation } from '../../i18n'
import { clientFeedbackText } from '../../i18n/client-feedback'
import { CLIENT_LEGAL_VERSION, clientLegalSections } from '../../lib/feedback/client-legal'

/** Optional, offline-readable footer; opening the document never gates the app. */
export function ClientLegalDocuments() {
  const { lang } = useTranslation()
  const sections = clientLegalSections(lang)
  return <details className="mt-6 text-xs text-text-muted">
    <summary className="w-fit cursor-pointer hover:text-text-primary">{clientFeedbackText(lang, 'legalTitle')}</summary>
    <div role="region" aria-label={clientFeedbackText(lang, 'legalRegion')} tabIndex={0} className="mt-3 max-h-[60vh] overflow-y-auto rounded-lg border border-border bg-bg-base p-4 text-sm leading-7 sm:p-5">
      <h2 className="text-center text-base font-semibold">{clientFeedbackText(lang, 'legalTitle')}</h2>
      <p className="mt-2 text-center text-xs text-text-muted">{clientFeedbackText(lang, 'legalVersion', { version: CLIENT_LEGAL_VERSION })}</p>
      {sections.map((section, index) => <section key={index} className="mt-4"><h3 className="font-semibold">{section.title}</h3><p className="mt-1 text-text-secondary">{section.text}</p></section>)}
    </div>
  </details>
}
