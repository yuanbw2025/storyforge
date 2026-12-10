import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useMemo, useState } from 'react'
import { getLang } from '../../i18n'
import { stateFieldsFailureText, stateFieldsPresentationCause } from '../../i18n/state-card'
import type { StateCard } from '../../lib/types'
import { parseFields, StateFieldsParseError } from '../../lib/types/state-card'
import { CInput, CTextarea } from '../shared/CompositionInput'

/** A damaged record is editable only through explicit, validated author repair. */
export default function StateCardRepair({ card, error, onSave }: {
  card: StateCard
  error: string | null
  onSave: (fields: string, expectedFields: unknown) => Promise<void>
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [expectedFields, setExpectedFields] = useState<unknown>()
  const [saveError, setSaveError] = useSfProjectMessageState('')
  const [saving, setSaving] = useState(false)
  const [rawMode, setRawMode] = useState(false)
  const originalText = typeof card.fields === 'string' ? card.fields : JSON.stringify(card.fields, null, 2) ?? ''
  const warningCause = useMemo(() => {
    if (error === null) return null
    try { parseFields(card.fields) } catch (cause) {
      if (cause instanceof StateFieldsParseError && cause.identity && cause.message === error) return cause
    }
    return null
  }, [card.fields, error])
  const errorDetail = warningCause ? stateFieldsFailureText(getLang(), warningCause) : error

  if (!editing && error === null) return null

  let rows: unknown[] | null = null
  try { const parsed: unknown = JSON.parse(draft); if (Array.isArray(parsed)) rows = parsed } catch { /* raw editor retains the invalid input */ }
  const changeField = (index: number, patch: { key?: string; value?: string }) => {
    if (!rows) return
    setDraft(JSON.stringify(rows.map((row, i) => {
      if (i !== index) return row
      const original = row && typeof row === 'object' && !Array.isArray(row) ? row : { key: '', value: '' }
      return { ...original, ...patch }
    })))
  }

  const save = async () => {
    setSaveError('')
    try {
      parseFields(draft)
      setSaving(true)
      await onSave(draft, expectedFields)
      setEditing(false)
    } catch (error) {
      setSaveError(preserveSfProjectMessage(stateFieldsPresentationCause(error), error instanceof Error ? error.message : new SfProjectCopyText("/source_fcd80c78a6f7d23b6b42a11e", '修复未保存，输入已保留。')))
    } finally { setSaving(false) }
  }

  const downloadOriginal = () => {
    const url = URL.createObjectURL(new Blob([originalText], { type: 'application/json;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `state-card-original-${card.id ?? 'unknown'}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return <article data-testid={`state-card-repair-${card.id}`} className="rounded-xl border border-warning/50 bg-bg-surface p-4 space-y-3">
    <h3 className="font-semibold text-text-primary"><SfProjectMessage id="/source_e9c28fce3f18f62175dc78d5" params={{p0: (card.entityName)}} /></h3>
    <p className="text-sm text-text-secondary"><SfProjectMessage id="/source_27129cabffdae859f4730abf" params={{p0: (errorDetail ?? getSfHelperCopy().text("/source_ddb7e73ae8fcc83d96d55eb1"))}} /></p>
    <div className="flex flex-wrap gap-3 text-sm">
      {!editing && <button type="button" className="text-accent" onClick={() => {
        setExpectedFields(card.fields)
        setDraft(originalText)
        setSaveError('')
        try { setRawMode(!Array.isArray(JSON.parse(originalText))) } catch { setRawMode(true) }
        setEditing(true)
      }}><SfProjectMessage3 id="/source_a1b2425cfd2d8daa200e9c30" /></button>}
      <button type="button" className="text-accent" onClick={downloadOriginal}><SfProjectMessage id="/source_69a8cb3c79030c1cfd79346a" /></button>
    </div>
    {editing && <div className="space-y-2">
      {rows && !rawMode ? <div className="space-y-3">
        <p className="text-xs text-text-muted"><SfProjectMessage id="/source_b1fbef3af71edbb0120a6ecb" /></p>
        {rows.map((row, index) => {
          const field = row && typeof row === 'object' && !Array.isArray(row) ? row as Record<string, unknown> : null
          const invalid = !field || typeof field.key !== 'string' || typeof field.value !== 'string'
          return <div key={index} className="rounded border border-border p-2 space-y-2">
            <p className="text-xs text-text-muted"><SfProjectMessage id="/source_ec9021323062186ac0e1b00f" params={{p0: (index + 1), p1: (invalid ? getSfHelperCopy().text("/source_6d2e44a7215f861438f587a6") : '')}} /></p>
            <div className="flex flex-wrap gap-2">
              <CInput aria-label={sfProjectCopy2.text("/source_d7f675460ef8000c5e4846a0", {p0: (`${(card.entityName)}`), p1: (`${(index + 1)}`)})} disabled={saving}
                value={typeof field?.key === 'string' ? field.key : ''} onChange={event => changeField(index, { key: event.target.value })}
                className="min-w-0 flex-1 rounded border border-border bg-bg-base px-2 py-1 text-sm" placeholder={sfProjectCopy.text("/source_297c352ee096242367cd1590")} />
              <CInput aria-label={sfProjectCopy2.text("/source_0d367278cc18e470a6e16994", {p0: (`${(card.entityName)}`), p1: (`${(index + 1)}`)})} disabled={saving}
                value={typeof field?.value === 'string' ? field.value : ''} onChange={event => changeField(index, { value: event.target.value })}
                className="min-w-0 flex-1 rounded border border-border bg-bg-base px-2 py-1 text-sm" placeholder={sfProjectCopy.text("/source_0f2e15b9ea39aae0f7fd0ae4")} />
              <button type="button" disabled={saving} aria-label={sfProjectCopy2.text("/source_d8c0877b898ef68d6c3b8b37", {p0: (`${(index + 1)}`)})}
                onClick={() => setDraft(JSON.stringify(rows!.filter((_, i) => i !== index)))} className="text-sm text-error"><SfProjectMessage4 id="/source_c32a5e382694becae3fca6dd" /></button>
            </div>
            {invalid && <details className="text-xs text-text-muted"><summary><SfProjectMessage id="/source_ba28028ab8c92f2365e5bef6" /></summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(row)}</pre></details>}
          </div>
        })}
        <button type="button" disabled={saving} className="text-sm text-accent"
          onClick={() => setDraft(JSON.stringify([...rows!, { key: '', value: '' }]))}><SfProjectMessage3 id="/source_13a2991a8d0a48d3840dee8e" /></button>
      </div> : <>
        <p className="text-xs text-text-muted"><SfProjectMessage id="/source_b56535afa8ad0675d70c17e4" /></p>
        <pre className="text-xs whitespace-pre-wrap break-all">{<SfProjectMessage2 id="/source_0566faba1f6b9cce62bfd215" />}</pre>
        <CTextarea aria-label={sfProjectCopy2.text("/source_b21fb279f62386fe328b7aa4", {p0: (`${(card.entityName)}`)})} value={draft} disabled={saving}
          onChange={event => setDraft(event.target.value)} rows={7}
          className="w-full min-w-0 rounded border border-border bg-bg-base p-2 text-sm font-mono" />
      </>}
      <button type="button" disabled={saving} className="text-xs text-text-muted" onClick={() => setRawMode(value => !value)}>
        {rawMode ? <SfProjectMessage2 id="/source_7fba488578df4c468e8585b2" /> : <SfProjectMessage2 id="/source_4d7bfe71caf0f694a5d3ec9d" />}
      </button>
      {saveError && <p role="alert" className="text-sm text-error">{saveError}</p>}
      <div className="flex gap-3 text-sm">
        <button type="button" disabled={saving} onClick={() => { void save() }} className="rounded bg-accent px-3 py-1.5 text-white disabled:opacity-50">{saving ? <SfProjectMessage3 id="/source_996e0560b892f265c2024def" /> : <SfProjectMessage2 id="/source_9503d1165aca28c7f7ef0cd3" />}</button>
        <button type="button" disabled={saving} onClick={() => setEditing(false)} className="text-text-secondary"><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
      </div>
    </div>}
  </article>
}
