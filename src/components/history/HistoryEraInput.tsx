import { useRef, useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from '../../i18n'
import { historyEraInputValue, historyEraLabel } from '../../i18n/history-ui'
import { CInput } from '../shared/CompositionInput'

/** Same freeform/datalist editor and stable stored era IDs. Once focused, its
 * edit buffer and initial label language survive UI switches and unfinished
 * composition. Native labels are projected again only after leaving the input. */
export default function HistoryEraInput({ value, onChange, onFocus, onBlur, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string; onChange: (value: string) => void
}) {
  const { lang } = useTranslation(), capturedLocale = useRef(lang)
  const [buffer, setBuffer] = useState<string | null>(null)
  return <CInput {...props} value={buffer ?? historyEraLabel(lang, value)}
    onFocus={event => { capturedLocale.current = lang; setBuffer(event.currentTarget.value); onFocus?.(event) }}
    onBlur={event => { setBuffer(null); onBlur?.(event) }}
    onChange={event => { const text = event.target.value; setBuffer(text); onChange(historyEraInputValue(lang, text, capturedLocale.current)) }} />
}
