import { useMemo, useState } from 'react'
import { CTextarea } from '../shared/CompositionInput'
import { FIELD_REGISTRY } from '../../lib/registry/field-registry'
import { useTranslation } from '../../i18n'
import { masterUITranslator, masterDomainLabels } from '../../i18n/master-ui'
import { masterCandidateFieldLabel, masterCandidateEnumLabel } from '../../i18n/master-candidate-fields'
import { formatNumber } from '../../i18n/format'
import MasterFailure from './MasterFailure'
import type { MasterCandidatePayload } from '../../lib/agent/orchestrator'
import { inputAreaLayoutV1, type InputAreaFieldV1 } from '../../lib/input-area-layout'
import CandidateMarkdownField from './CandidateMarkdownField'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

/** A view of the existing candidate, never a second adoption/field mapping. */
export default function CandidateDraftEditor({
  payload,
  value,
  disabled,
  onChange,
  onCommit,
  resizableInputs = false,
  inputAreaField,
}: {
  payload: MasterCandidatePayload
  value: string
  disabled: boolean
  onChange: (value: string) => void
  onCommit?: () => Promise<void>
  resizableInputs?: boolean
  inputAreaField?: InputAreaFieldV1
}) {
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  const contentLabel = t('candidateContentAria', { label: masterDomainLabels(lang)[payload.agentId] })
  const [raw, setRaw] = useState(false)
  const [editError, setEditError] = useState<{ cause: unknown } | null>(null)
  const afterSync = (action: () => void) => {
    setEditError(null)
    void flushPendingEditsV1().then(action).catch(cause => setEditError({ cause }))
  }
  const textField = useMemo(() => {
    if (payload.skillId !== 'world-origin.story-core') return null
    try {
      const result = JSON.parse(value)
      return result?.field === payload.storyCoreField && typeof result.value === 'string'
        ? result as { field: string; value: string }
        : null
    } catch { return null }
  }, [payload.skillId, payload.storyCoreField, value])
  const table =
    payload.skillId === 'character.create'
      ? 'characters'
      : payload.agentId === 'outline' && payload.outlineMode
        ? 'outlineNodes'
        : null
  const parsed = useMemo(() => {
    if (!table) return null
    try {
      const result: unknown = JSON.parse(value)
      const rows = Array.isArray(result) ? result : [result]
      if (
        !rows.length ||
        !rows.every(
          (row) =>
            row &&
            typeof row === 'object' &&
            !Array.isArray(row) &&
            Object.entries(row).every(
              ([key, entry]) =>
                typeof entry === 'string' &&
                FIELD_REGISTRY.some((spec) => spec.target === table && spec.field === key),
            ),
        )
      )
        return null
      return { rows: rows as Record<string, string>[], array: Array.isArray(result) }
    } catch {
      return null
    }
  }, [table, value])
  const [primaryFields] = useState(
    () =>
      new Set(
        parsed?.rows.flatMap((row, index) =>
          Object.entries(row)
            .filter(([key, text]) => text || key === 'name' || key === 'title')
            .map(([key]) => `${index}:${key}`),
        ) ?? [],
      ),
  )
  const changeField = (index: number, key: string, text: string) => {
    if (!parsed) return
    const rows = parsed.rows.map((row, at) => (at === index ? { ...row, [key]: text } : row))
    onChange(JSON.stringify(parsed.array ? rows : rows[0], null, 2))
  }
  return (
    <div>
      {editError && <MasterFailure cause={editError.cause} className="text-xs text-error"><p>{t('inputRetained')}</p></MasterFailure>}
      {(parsed || textField) && (
        <button
          type="button"
          className="mb-2 text-xs text-accent"
          onClick={() => afterSync(() => setRaw((current) => !current))}
        >
          {raw ? t('editContent') : t('viewRaw')}
        </button>
      )}
      {textField && !raw ? (
        onCommit ? <CandidateMarkdownField value={textField.value} label={`${payload.label} · 候选内容`} disabled={disabled} onCommit={onCommit}>
          <CTextarea
            inputAreaLayout={inputAreaLayoutV1(resizableInputs, inputAreaField, 'candidate')}
            aria-label={contentLabel}
            value={textField.value}
            disabled={disabled}
            onChange={event => onChange(JSON.stringify({ ...textField, value: event.target.value }, null, 2))}
            className="min-h-40 w-full resize-y rounded border border-border p-3 text-sm leading-7"
          />
        </CandidateMarkdownField> : <CTextarea
          inputAreaLayout={inputAreaLayoutV1(resizableInputs, inputAreaField, 'candidate')}
          aria-label={contentLabel}
          value={textField.value}
          disabled={disabled}
          onChange={event => onChange(JSON.stringify({ ...textField, value: event.target.value }, null, 2))}
          className="min-h-40 w-full resize-y rounded border border-border p-3 text-sm leading-7"
        />
      ) : parsed && !raw ? (
        <div className="space-y-4" aria-label={contentLabel}>
          {parsed.rows.map((row, index) => (
            <fieldset key={index} className="space-y-3 rounded border border-border p-3" disabled={disabled}>
              <legend className="px-1 text-xs text-text-muted">
                {parsed.array ? t('itemLabel', { index: formatNumber(lang, index + 1) }) : masterDomainLabels(lang)[payload.agentId]}
              </legend>
              {Object.entries(row).map(([key, text]) => {
                const spec = FIELD_REGISTRY.find((item) => item.target === table && item.field === key)!
                const label = masterCandidateFieldLabel(lang, table!, key)
                const candidateLabel = t('candidateIndexed', { label, index: formatNumber(lang, index + 1) })
                const textarea = <CTextarea
                  aria-label={candidateLabel}
                  value={text}
                  rows={key === 'title' || key === 'name' ? 1 : 3}
                  onChange={(event) => changeField(index, key, event.target.value)}
                  className="mt-1 w-full resize-y rounded border border-border p-2 text-sm leading-6"
                />
                const field = (
                  <label className="block text-xs text-text-secondary">
                    <span>{label}</span>
                    {spec.type === 'enum' ? (
                      <select
                        aria-label={candidateLabel}
                        value={text}
                        onChange={(event) => changeField(index, key, event.target.value)}
                        className="mt-1 w-full"
                      >
                        {spec.enums?.map((option) => (
                          <option key={option} value={option}>
                            {masterCandidateEnumLabel(lang, key, option)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      spec.type === 'longtext' && onCommit
                        ? <CandidateMarkdownField value={text} label={`${label} · 候选 ${index + 1}`} disabled={disabled} onCommit={onCommit}>{textarea}</CandidateMarkdownField>
                        : textarea
                    )}
                  </label>
                )
                return primaryFields.has(`${index}:${key}`) ? (
                  <div key={key}>{field}</div>
                ) : (
                  <details key={key}>
                    <summary className="cursor-pointer text-xs text-text-muted">{t('optionalBlank', { label })}</summary>
                    {field}
                  </details>
                )
              })}
              {parsed.array && parsed.rows.length > 1 && (
                <button
                  type="button"
                  className="text-xs text-text-muted"
                  onClick={() => afterSync(() =>
                    onChange(
                      JSON.stringify(
                        parsed.rows.filter((_, at) => at !== index),
                        null,
                        2,
                      ),
                    )
                  )}
                >
                  {t('removeCandidateItem')}
                </button>
              )}
            </fieldset>
          ))}
        </div>
      ) : (
        <CTextarea
          aria-label={contentLabel}
          value={value}
          inputAreaLayout={inputAreaLayoutV1(resizableInputs, inputAreaField, 'raw')}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className="agent-candidate-editor w-full resize-y rounded border border-border bg-bg-surface p-3 text-sm leading-7 text-text-primary outline-none focus:border-accent disabled:opacity-60"
        />
      )}
    </div>
  )
}
