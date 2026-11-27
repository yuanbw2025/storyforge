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

  return (
    <div className="bg-bg-surface border border-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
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
           {pt('noParameters')} <code className="px-1 bg-bg-base rounded">{'{{key}}'}</code> {pt('optionalParameterHelp')} <code className="px-1 bg-bg-base rounded">{'{{#if usesKey}}...{{/if}}'}</code>  {pt('wrapParameterHelp')} </p>
      ) : (
        <div className="space-y-2">
          {parameters.map((p, idx) => (
            <div key={idx} className="bg-bg-base border border-border rounded p-2">
              <div className="grid grid-cols-2 gap-2 mb-2">
                <input
                  value={p.key}
                  onChange={e => updateParam(idx, { key: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('keyPlaceholder', { code: '{{key}}' })}
                  className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary font-mono focus:outline-none focus:border-accent"
                />
                <input
                  value={p.label}
                  onChange={e => updateParam(idx, { label: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('displayName')}
                  className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div className="grid grid-cols-3 gap-2 mb-2">
                <select
                  value={p.type}
                  onChange={e => updateParam(idx, { type: e.target.value as PromptParameter['type'] })}
                  disabled={readOnly}
                  className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                >
                  {Object.entries(TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{pt(v)}</option>
                  ))}
                </select>
                <input
                  value={String(p.default)}
                  onChange={e => updateParam(idx, { default: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('defaultValue')}
                  className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                />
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
              {p.type === 'select' && (
                <input
                  value={(p.options || []).join(',')}
                  onChange={e => updateParam(idx, { options: e.target.value.split(',').map(s => s.trim()).filter(Boolean) })}
                  readOnly={readOnly}
                  placeholder={pt('optionsPlaceholder')}
                  className="w-full px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary mb-2 focus:outline-none focus:border-accent"
                />
              )}
              {(p.type === 'slider' || p.type === 'number') && (
                <div className="grid grid-cols-3 gap-2 mb-2">
                  <input
                    type="number"
                    value={p.min ?? ''}
                    onChange={e => updateParam(idx, { min: e.target.value ? Number(e.target.value) : undefined })}
                    readOnly={readOnly}
                    placeholder={pt('min')}
                    className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                  <input
                    type="number"
                    value={p.max ?? ''}
                    onChange={e => updateParam(idx, { max: e.target.value ? Number(e.target.value) : undefined })}
                    readOnly={readOnly}
                    placeholder={pt('max')}
                    className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                  <input
                    type="number"
                    value={p.step ?? ''}
                    onChange={e => updateParam(idx, { step: e.target.value ? Number(e.target.value) : undefined })}
                    readOnly={readOnly}
                    placeholder={pt('step')}
                    className="px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  value={p.description ?? ''}
                  onChange={e => updateParam(idx, { description: e.target.value })}
                  readOnly={readOnly}
                  placeholder={pt('parameterDescription')}
                  className="flex-1 px-2 py-1 bg-bg-surface border border-border rounded text-xs text-text-secondary focus:outline-none focus:border-accent"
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
