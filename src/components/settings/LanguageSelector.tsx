import { useRef, useState } from 'react'
import { isLangCode, selectableLocales } from '../../i18n/catalog'
import { isLanguagePreviewEnabled, useTranslation } from '../../i18n'

/** Incomplete languages require an explicit development URL opt-in. */
export default function LanguageSelector({ compact = false }: { compact?: boolean } = {}) {
  const { lang, t, changeLanguage } = useTranslation()
  const preview = isLanguagePreviewEnabled()
  const locales = selectableLocales(preview)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const request = useRef(0)
  if (locales.length < 2 && !preview) return null

  const choose = async (value: string) => {
    if (!isLangCode(value) || !locales.some(locale => locale.code === value)) return
    const revision = ++request.current
    setPending(true)
    setFailed(false)
    try {
      await changeLanguage(value)
    } catch {
      if (request.current === revision) setFailed(true)
    } finally {
      if (request.current === revision) setPending(false)
    }
  }

  const controls = <>
    <label className={compact ? 'flex items-center text-sm text-text-secondary' : 'mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-text-secondary'}>
      {!compact && t('language.select')}
      <select aria-label={t('language.select')} value={lang} disabled={pending} onChange={event => { void choose(event.target.value) }} className="rounded border border-border bg-bg-base px-3 py-2">
        {locales.map(locale => <option key={locale.code} value={locale.code} lang={locale.htmlLang} data-i18n-locale-name={locale.code}>{locale.name}</option>)}
      </select>
    </label>
    {pending && <p className="mt-2 text-xs text-text-muted" role="status">{t('language.changing')}</p>}
    {failed && <p className="mt-2 text-xs text-error" role="alert">{t('language.changeFailed')}</p>}
  </>
  if (compact) return <div>{controls}</div>
  return <section className="mb-6 rounded-xl border border-border bg-bg-surface p-4" aria-labelledby="language-heading">
    <h3 id="language-heading" className="text-sm font-semibold text-text-primary">{t('language.heading')}</h3>
    {preview && <p className="mt-2 text-xs text-text-muted" role="note">{t('language.previewNotice')}</p>}
    {controls}
  </section>
}
