import { useId } from 'react'
import { useTranslation } from '../../i18n'
import { outlineRulesUiTranslator, systemFictionFieldsPresentation } from '../../i18n/outline-rules-ui'
import { CTextarea } from '../shared/CompositionInput'
import type { SystemFictionElementsV1 } from '../../lib/types/creative-rules'

/** 同一个原生结构编辑器用于作者资料与未采纳候选，不以 JSON 编辑作为普通操作。 */
export default function SystemFictionElementsEditor({ value, onChange, disabled, label }: {
  value: SystemFictionElementsV1
  onChange: (value: SystemFictionElementsV1) => void
  disabled?: boolean
  label?: string
}) {
  const id = useId()
  const { lang } = useTranslation(), u = outlineRulesUiTranslator(lang), actualLabel = label ?? u('elements')
  return (
    <fieldset disabled={disabled} aria-label={actualLabel} className="space-y-3">
      <label className="flex items-center gap-2 text-sm text-text-primary">
        <input type="checkbox" checked={value.enabled} onChange={event => onChange({ ...value, enabled: event.target.checked })} />
        {u('elementsEnabled')}</label>
      <p className="text-xs text-text-muted">{u('elementsHelp')}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {systemFictionFieldsPresentation(lang).map(({ key, label: fieldLabel, placeholder }) => (
          <div key={key}>
            <label htmlFor={`${id}-${key}`} className="mb-1 block text-sm text-text-secondary">{fieldLabel}</label>
            <CTextarea
              id={`${id}-${key}`}
              aria-label={`${actualLabel} · ${fieldLabel}`}
              value={value[key]}
              onChange={event => onChange({ ...value, [key]: event.target.value })}
              placeholder={placeholder}
              className="min-h-24 w-full resize-y rounded-lg border border-border bg-bg-surface p-3 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
          </div>
        ))}
      </div>
    </fieldset>
  )
}
