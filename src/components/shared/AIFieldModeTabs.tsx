import type { FieldGenerationMode } from '../../lib/ai/field-generation-context'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'

interface Props {
  value: FieldGenerationMode
  onChange: (mode: FieldGenerationMode) => void
}

const MODES: readonly FieldGenerationMode[] = ['expand', 'rewrite', 'polish']

export default function AIFieldModeTabs({ value, onChange }: Props) {
  const { lang } = useTranslation()
  const t = masterUITranslator(lang)
  return (
    <div role="group" aria-label={t('fieldModeAria')} className="flex shrink-0 items-center rounded-lg border border-border bg-bg-base p-0.5">
      {MODES.map(key => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`px-2 py-1 text-xs rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:saturate-0 ${
            value === key ? 'bg-accent font-semibold ring-1 ring-inset ring-accent-hover enabled:hover:bg-accent-hover' : 'text-text-primary enabled:hover:bg-bg-hover'
          }`}
        >
          {t(`fieldMode_${key}`)}
        </button>
      ))}
    </div>
  )
}
