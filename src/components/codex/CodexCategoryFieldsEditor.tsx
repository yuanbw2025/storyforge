import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from '../../i18n'
import { codexCategoryDisplayName, codexUiTranslator } from '../../i18n/codex-ui'
import { codexFieldPresentation } from '../../i18n/codex-fields'
import { CInput } from '../shared/CompositionInput'
import MasterFailure from '../agent/MasterFailure'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { ChevronDown, ChevronUp, Plus, Settings2, Trash2, X } from 'lucide-react'
import {
  parseFieldSchema,
  codexCategoryFormatIssueV1,
  stringifyFieldSchema,
} from '../../lib/types/codex'
import type { CodexCategory, CodexFieldDef } from '../../lib/types/codex'

const FIELD_TYPES = ['text', 'longtext', 'select', 'number', 'ref'] as const
const FIELD_TYPE_KEYS = { text: 'fieldTypeText', longtext: 'fieldTypeLongtext', select: 'fieldTypeSelect', number: 'fieldTypeNumber', ref: 'fieldTypeRef' } as const

interface Props {
  category: CodexCategory
  onClose: () => void
  onSave: (fieldSchema: string) => void | Promise<void>
}

export default function CodexCategoryFieldsEditor({ category, onClose, onSave }: Props) {
  const { lang } = useTranslation()
  const t = useMemo(() => codexUiTranslator(lang), [lang])
  const [defs, setDefs] = useState<CodexFieldDef[]>(() => parseFieldSchema(category.fieldSchema))

  const [saving, setSaving] = useState(false)
  const [composing, setComposing] = useState(false)
  const [error, setError] = useState<{ cause?: unknown; invalid?: boolean } | null>(null)
  const originalIssue = codexCategoryFormatIssueV1(category)
  const dirty = stringifyFieldSchema(defs) !== stringifyFieldSchema(parseFieldSchema(category.fieldSchema))
  useBeforeUnload(dirty || saving || composing || Boolean(error))
  useEffect(() => registerPendingDraftFlusherV1(() => {
    if (dirty || saving || composing || error) throw new Error(t('fieldsPending'))
  }), [dirty, saving, composing, error, t])
  const close = () => { if (!saving) onClose() }
  const submit = async () => {
    if (saving || composing || originalIssue) return
    setSaving(true); setError(null)
    const schema = stringifyFieldSchema(defs)
    try {
      if (codexCategoryFormatIssueV1({ fieldSchema: schema })) { setError({ invalid: true }); return }
      await onSave(schema)
    } catch (cause) { setError({ cause }) }
    finally { setSaving(false) }
  }
  const update = (index: number, patch: Partial<CodexFieldDef>) => {
    setDefs(current => current.map((definition, itemIndex) => (
      itemIndex === index ? { ...definition, ...patch } : definition
    )))
  }
  const remove = (index: number) => setDefs(current => current.filter((_, itemIndex) => itemIndex !== index))
  const move = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= defs.length) return
    const next = [...defs]
    ;[next[index], next[targetIndex]] = [next[targetIndex], next[index]]
    setDefs(next)
  }
  const add = () => setDefs(current => [...current, {
    key: `f${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    label: t('newField'),
    type: 'text',
  }])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={close}>
      <div className="bg-bg-surface border border-border rounded-xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={event => event.stopPropagation()}
        onCompositionStartCapture={() => setComposing(true)} onCompositionEndCapture={() => setComposing(false)}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-border">
          <h3 className="text-sm font-bold text-text-primary flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-accent" /> {t('fieldsTitle', { name: codexCategoryDisplayName(lang, category) })}
          </h3>
          <button onClick={close} className="p-1 text-text-muted hover:text-text-primary" aria-label={t('fieldsClose')}>
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && <MasterFailure cause={error.cause} message={t(error.invalid ? 'fieldsInvalid' : 'fieldsSaveFailed')} className="p-3 text-xs text-red-400" />}
        {originalIssue && <MasterFailure cause={originalIssue + '\n' + category.fieldSchema} message={t('fieldsFormatInvalid')} className="p-3 text-xs text-red-400" />}
        <fieldset disabled={saving || Boolean(originalIssue)} className="flex-1 overflow-y-auto p-3 space-y-2">
          {defs.length === 0 && <p className="text-xs text-text-muted text-center py-4">{t('fieldsEmpty')}</p>}
          {defs.map((definition, index) => {
            const display = codexFieldPresentation(lang, category, definition)
            const options = definition.options || []
            const optionMove = (at: number, delta: -1 | 1) => {
              const next = [...options]
              ;[next[at], next[at + delta]] = [next[at + delta], next[at]]
              update(index, { options: next })
            }
            return (
            <div key={definition.key} className="border border-border rounded-lg p-2 space-y-1.5 bg-bg-base">
              <div className="flex items-center gap-1.5">
                <CInput
                  value={display.label}
                  aria-label={t('fieldNameAria', { name: display.label })}
                  onChange={event => update(index, { label: event.target.value })}
                  placeholder={t('fieldNamePlaceholder')}
                  className="flex-1 px-2 py-1 text-sm rounded bg-bg-elevated border border-border focus:outline-none focus:border-accent"
                />
                <select
                  aria-label={t('fieldTypeAria', { name: display.label })}
                  value={definition.type}
                  onChange={event => update(index, { type: event.target.value as CodexFieldDef['type'] })}
                  className="px-2 py-1 text-xs rounded bg-bg-elevated border border-border"
                >
                  {FIELD_TYPES.map(type => <option key={type} value={type}>{t(FIELD_TYPE_KEYS[type])}</option>)}
                </select>
                <button onClick={() => move(index, -1)} disabled={index === 0} className="p-1 text-text-muted hover:text-text-primary disabled:opacity-30" aria-label={t('fieldUp', { name: display.label })}>
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => move(index, 1)} disabled={index === defs.length - 1} className="p-1 text-text-muted hover:text-text-primary disabled:opacity-30" aria-label={t('fieldDown', { name: display.label })}>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => remove(index)} className="p-1 text-text-muted hover:text-red-400" aria-label={t('fieldDelete', { name: display.label })}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {definition.type === 'select' && <div className="space-y-1">
                {options.map((option, optionIndex) => {
                  const params = { name: display.label, index: optionIndex + 1 }
                  return <div key={optionIndex} className="flex items-center gap-1">
                    <CInput value={display.optionLabel(option)} aria-label={t('optionAria', params)}
                      onChange={event => update(index, { options: options.map((value, at) => at === optionIndex ? event.target.value : value) })}
                      className="min-w-0 flex-1 px-2 py-1 text-xs rounded bg-bg-elevated border border-border" />
                    <button type="button" onClick={() => optionMove(optionIndex, -1)} disabled={optionIndex === 0} aria-label={t('optionUp', params)} className="p-1 disabled:opacity-30"><ChevronUp className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => optionMove(optionIndex, 1)} disabled={optionIndex === options.length - 1} aria-label={t('optionDown', params)} className="p-1 disabled:opacity-30"><ChevronDown className="w-3.5 h-3.5" /></button>
                    <button type="button" onClick={() => update(index, { options: options.filter((_, at) => at !== optionIndex) })} aria-label={t('optionDelete', params)} className="p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                })}
                <button type="button" className="text-xs text-accent" onClick={() => update(index, { options: [...options, t('optionEmpty')] })}>{t('optionAdd')}</button>
              </div>}
              {definition.type === 'ref' && (
                <CInput
                  aria-label={t('fieldRefAria', { name: display.label })}
                  value={definition.refCategory || ''}
                  onChange={event => update(index, { refCategory: event.target.value.trim() || undefined })}
                  placeholder={t('fieldRefPlaceholder')}
                  className="w-full px-2 py-1 text-xs rounded bg-bg-elevated border border-border focus:outline-none focus:border-accent"
                />
              )}
            </div>
          )})}
        </fieldset>

        <div className="flex items-center justify-between px-3 py-2.5 border-t border-border">
          <button onClick={add} disabled={saving || Boolean(originalIssue)} className="px-2.5 py-1.5 text-xs rounded-lg border border-dashed border-border text-text-muted hover:text-accent hover:border-accent/50 inline-flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> {t('fieldAdd')}
          </button>
          <div className="flex items-center gap-2">
            <button onClick={close} className="px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary">{t('cancel')}</button>
            <button
              onClick={() => { void submit() }} disabled={saving || composing || Boolean(originalIssue)}
              className="px-3 py-1.5 text-xs rounded-lg bg-accent text-white hover:bg-accent/90"
            >
              {t('save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
