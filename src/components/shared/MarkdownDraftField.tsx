import { useTranslation } from '../../i18n'
import { displayMarkdown, markdownLabelIdentity, markdownLabelText, MarkdownDraftError, markdownDraftFailureText, markdownDraftOriginalDiagnostic, type MarkdownLabelKey, type MarkdownDraftFailure } from '../../i18n/markdown'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import type { WorkspaceScope } from '../../lib/types'
import MarkdownReadView from './MarkdownReadView'

/** Presentation around an existing editor. Original handlers own every change;
 * only their committed flush can end editing. */
export default function MarkdownDraftField({ emptyEditLabel, value, disabled, onCommit, children, label, labelKey, sourceScope, editRequest, onEditorReady }: {
  value: string
  disabled: boolean
  onCommit: () => Promise<void>
  children: ReactNode
  label?: string
  labelKey?: MarkdownLabelKey
  sourceScope?: WorkspaceScope | null
  editRequest?: number
  emptyEditLabel?: string
  onEditorReady?: (editor: HTMLTextAreaElement) => void
}) {
  const { lang, t: core } = useTranslation()
  const currentLabel = markdownLabelIdentity(label, labelKey), labelRef = useRef(currentLabel), editingLabel = useRef(currentLabel)
  labelRef.current = currentLabel
  const text = (key: import('../../i18n/markdown').MarkdownKey, params?: import('../../i18n/types').MessageParams) => displayMarkdown(lang, key, params)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<MarkdownDraftFailure | null>(null)
  const [unsynced, setUnsynced] = useState(false)
  const active = useRef(false), composing = useRef(false), revision = useRef(0)
  const editorRoot = useRef<HTMLDivElement>(null)
  const save = useRef(onCommit), editingSave = useRef(onCommit)
  const editorReady = useRef(onEditorReady)
  editorReady.current = onEditorReady
  const inFlight = useRef<Promise<void> | null>(null)
  save.current = onCommit
  useBeforeUnload(unsynced || active.current && revision.current > 0 || saving || Boolean(error))
  const commit = useCallback((): Promise<void> => {
    if (!active.current) return Promise.resolve()
    if (composing.current) {
      const cause = new MarkdownDraftError(editingLabel.current)
      setError({ cause, label: editingLabel.current })
      return Promise.reject(cause)
    }
    if (inFlight.current) return inFlight.current.then(() => commit())
    const generation = revision.current
    setSaving(true); setError(null)
    const operation = Promise.resolve().then(() => editingSave.current()).then(() => {
      if (!composing.current && revision.current === generation) {
        active.current = false; setEditing(false); setUnsynced(false)
      }
    }).catch(cause => {
      setError({ cause, label: editingLabel.current })
      throw cause
    }).finally(() => { inFlight.current = null; setSaving(false) })
    inFlight.current = operation
    return operation.then(() => commit())
  }, [])
  const begin = useCallback(() => {
    if (active.current) return
    editingSave.current = save.current; editingLabel.current = labelRef.current; active.current = true; revision.current = 0; setError(null); setEditing(true)
  }, [])
  const previousRequest = useRef(editRequest)
  useEffect(() => {
    if (previousRequest.current === editRequest) return
    previousRequest.current = editRequest
    if (!disabled) begin()
  }, [editRequest, disabled, begin])
  useEffect(() => registerPendingDraftFlusherV1(commit), [commit])
  useEffect(() => {
    const editor = editing ? editorRoot.current?.querySelector('textarea') : null
    if (editor) { editor.focus({ preventScroll: true }); editorReady.current?.(editor) }
  }, [editing])
  const finish = () => { void commit().catch(() => undefined) }
  if (!editing && emptyEditLabel && !value && !disabled) {
    return <button type="button" className="an-empty-field" onClick={begin}>{emptyEditLabel}</button>
  }
  if (!editing) return <MarkdownReadView value={value} label={label} sourceScope={sourceScope} readOnly={disabled}
    onRequestEdit={begin} readEditor={() => editorRoot.current?.querySelector('textarea') ?? null} />
  return <div ref={editorRoot} className="min-w-0" onInputCapture={() => { revision.current++ }}
    onCompositionStartCapture={() => { composing.current = true; setUnsynced(true) }}
    onCompositionEndCapture={() => { composing.current = false; revision.current++ }}
    onBlurCapture={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) finish()
    }}>
    {children}
    {saving && <p role="status" className="text-xs text-text-muted">{text('syncing', { label: markdownLabelText(lang, editingLabel.current) })}</p>}
    {error && <div><p role="alert" className="text-xs text-error">{text('unsaved', { detail: markdownDraftFailureText(lang, error) })}</p>
      {markdownDraftOriginalDiagnostic(error.cause) && <details><summary>{core('startup.diagnostics')}</summary><pre className="whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{markdownDraftOriginalDiagnostic(error.cause)}</pre></details>}</div>}
    <button type="button" disabled={disabled || saving} onClick={finish} className="mt-1 text-xs text-accent">
      {error ? text('retrySync', { label: markdownLabelText(lang, error.label) }) : text('saveThenRead')}
    </button>
  </div>
}
