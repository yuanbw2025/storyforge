import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { usePromptLibraryTranslation } from '../../../i18n/use-prompt-library'
import type { PromptUiKey } from '../../../i18n/prompt-library'
import { Plus, X, Settings2 } from 'lucide-react'
import type { PromptParameter } from '../../../lib/types/prompt'

interface Props {
  parameters: PromptParameter[]
  onChange: (next: PromptParameter[]) => void
  readOnly?: boolean
}

const TYPE_LABELS: Record<PromptParameter['type'], PromptUiKey> = {
  select:  'type_select',
  slider:  'type_slider',
  number:  'type_number',
  text:    'type_text',
  boolean: 'type_boolean',
}

/**
 * 模板参数编辑器（仅在编辑模板时用）。
 * 用户用模板时的"调参"是另一个组件（PromptParametersRunner，运行时面板）。
 */
export default function PromptParametersEditor({ parameters, onChange, readOnly }: Props) {
  const { lang, pt } = usePromptLibraryTranslation()
  const addParam = () => {
    onChange([
      ...parameters,
      {
        key: `param${parameters.length + 1}`,
        label: pt('newParameterName'),
        type: 'text',
        default: '',
        optional: true,
      },
    ])
  }

  const updateParam = (idx: number, patch: Partial<PromptParameter>) => {
    const next = parameters.map((p, i) => (i === idx ? { ...p, ...patch } : p))
    onChange(next)
  }

  const removeParam = (idx: number) => {
    onChange(parameters.filter((_, i) => i !== idx))
  }

  const addOption = (idx: number, parameter: PromptParameter) => {
    const options = parameter.options ?? []
    let index = 1
    while (options.includes(`option${index}`)) index++
    const value = `option${index}`
    updateParam(idx, { options: [...options, value], optionLabels: { ...parameter.optionLabels, [value]: pt('newOption', { index: (options.length + 1).toLocaleString(lang) }) } })
  }

  const removeOption = (idx: number, parameter: PromptParameter, value: string) => {
    const options = (parameter.options ?? []).filter(option => option !== value)
    updateParam(idx, {
      options, optionLabels: Object.fromEntries(options.map(option => [option, parameter.optionLabels?.[option] ?? option])),
      ...(parameter.default === value ? { default: options[0] ?? '' } : {}),
    })
  }

  return (
    <div className="bg-bg-surface border border-border rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Settings2 className="w-4 h-4 text-text-secondary" />
          <label className="text-sm font-medium text-text-primary">
            {pt('parameters')}
          </label>
          <span className="text-xs text-text-muted">（{parameters.length.toLocaleString(lang)}）</span>
        </div>
        {!readOnly && (
          <button
            onClick={addParam}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded"
          >
            <Plus className="w-3 h-3" /> {pt('addParameter')}
          </button>
        )}
      </div>

      {parameters.length === 0 ? (
        <p className="text-xs text-text-muted py-2">
           {pt('noParameters')} <code className="px-1 bg-bg-base rounded">{'{{key}}'}</code> {pt('optionalParameterHelp')} <code className="px-1 bg-bg-base rounded">{<SfProjectMessage id="/source_a0b2bf40e9a7c2d29877d2f3" />}</code>  {pt('wrapParameterHelp')} </p>
      ) : (
        <div className="space-y-2">
          {parameters.map((p, idx) => (
            <div key={idx} className="bg-bg-base border border-border rounded p-2">
              <div className="grid grid-cols-2 gap-2 mb-2">
                <input
                  aria-label={pt('parameterKeyAria', { index: (idx + 1).toLocaleString(lang) })}
                  value={p.key}
                  onChange={e => updateParam(idx, { key: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('keyPlaceholder', { code: '{{key}}' })}
                  className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary font-mono focus:outline-none focus:border-accent"
                />
                <input
                  aria-label={pt('parameterNameAria', { index: (idx + 1).toLocaleString(lang) })}
                  value={p.label}
                  onChange={e => updateParam(idx, { label: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('displayName')}
                  className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
                <select
                  aria-label={pt('parameterTypeAria', { index: (idx + 1).toLocaleString(lang) })}
                  value={p.type}
                  onChange={e => updateParam(idx, { type: e.target.value as PromptParameter['type'], ...(e.target.value !== 'select' ? { optionLabels: undefined } : {}) })}
                  disabled={readOnly}
                  className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  {Object.entries(TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{pt(v)}</option>
                  ))}
                </select>
                {p.type === 'select' ? <select
                  aria-label={pt('parameterDefaultAria', { name: p.label })}
                  value={String(p.default)}
                  onChange={e => updateParam(idx, { default: e.target.value })}
                  disabled={readOnly}
                  className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  {!p.options?.includes(String(p.default)) && <option value={String(p.default)}>{String(p.default)}</option>}
                  {p.options?.map(option => <option key={option} value={option}>{p.optionLabels && Object.prototype.hasOwnProperty.call(p.optionLabels, option) ? p.optionLabels[option] : option}</option>)}
                </select> : <input
                  aria-label={pt('parameterDefaultAria', { name: p.label })}
                  value={String(p.default)}
                  onChange={e => updateParam(idx, { default: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('defaultValue')}
                  className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                />}
                <label className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <input
                    type="checkbox"
                    checked={p.optional ?? false}
                    onChange={e => updateParam(idx, { optional: e.target.checked })}
                    disabled={readOnly}
                    className="accent-accent"
                  />
                  {pt('allowDisable')}
                </label>
              </div>
              {p.type === 'select' && p.optionLabels !== undefined ? <div className="space-y-2 mb-2">
                {(p.options ?? []).map((option, optionIndex) => <div key={option} className="flex items-center gap-2">
                  <input
                    aria-label={pt('optionLabel', { index: (optionIndex + 1).toLocaleString(lang) })}
                    value={p.optionLabels?.[option] ?? ''}
                    onChange={e => updateParam(idx, { optionLabels: { ...p.optionLabels, [option]: e.target.value } })}
                    readOnly={readOnly}
                    className="min-w-0 flex-1 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                  {!readOnly && <button aria-label={pt('removeOption', { index: (optionIndex + 1).toLocaleString(lang) })} onClick={() => removeOption(idx, p, option)} className="p-1 text-text-muted hover:text-error"><X className="w-3.5 h-3.5" /></button>}
                </div>)}
                {!readOnly && <button onClick={() => addOption(idx, p)} className="text-xs text-accent">{pt('addOption')}</button>}
              </div> : p.type === 'select' && (
                <input
                  value={(p.options || []).join(',')}
                  onChange={e => updateParam(idx, { options: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                  readOnly={readOnly}
                  placeholder={pt('optionsPlaceholder')}
                  className="min-w-0 w-full px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary mb-2 focus:outline-none focus:border-accent"
                />
              )}
              {(p.type === 'slider' || p.type === 'number') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-2">
                  <input
                    type="number"
                    value={p.min ?? ''}
                    onChange={e => updateParam(idx, { min: e.target.value ? Number(e.target.value) : undefined })}
                    readOnly={readOnly}
                    aria-label={pt('min')}
                    placeholder={pt('min')}
                    className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                  <input
                    type="number"
                    value={p.max ?? ''}
                    onChange={e => updateParam(idx, { max: e.target.value ? Number(e.target.value) : undefined })}
                    readOnly={readOnly}
                    aria-label={pt('max')}
                    placeholder={pt('max')}
                    className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                  <input
                    type="number"
                    value={p.step ?? ''}
                    onChange={e => updateParam(idx, { step: e.target.value ? Number(e.target.value) : undefined })}
                    readOnly={readOnly}
                    aria-label={pt('step')}
                    placeholder={pt('step')}
                    className="min-w-0 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  value={p.description ?? ''}
                  onChange={e => updateParam(idx, { description: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('parameterDescription')}
                  className="min-w-0 flex-1 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-secondary focus:outline-none focus:border-accent"
                />
                {!readOnly && (
                  <button
                    aria-label={pt('remove')}
                    onClick={() => removeParam(idx)}
                    className="p-1 text-text-muted hover:text-error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
