import { useTranslation } from '../../i18n'
import { displayLocalSave } from '../../i18n/local-save'
import { displayInlineEditor } from '../../i18n/inline-editor'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, type AuthorSaveFailure } from '../../i18n/author-save'
import { AuthorSaveGuardErrorV1 } from '../../lib/authoring/save-errors'
import type { ReactNode } from 'react'
/** 行内作者编辑：失焦保存，失败保留输入，切页等待同一次写入。 */
import { useState, useEffect, useRef, useCallback } from 'react'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { containTextareaWheel, parseCssPixels } from './textarea-scroll'
import ResizableInputArea, { type AreaControlV1 } from './ResizableInputArea'
import MarkdownReadView from './MarkdownReadView'
import type { InputAreaLayoutOptionsV1 } from '../../lib/input-area-layout'

import { localSaveIdentityKeyV1, matchingLocalSaveAckV1, type LocalSaveContractV1, type LocalSaveIntentV1, type LocalSaveAckV1, type LocalSaveWitnessV1 } from '../../lib/authoring/local-save-evidence'

export type InlineSave = (value: string, intent?: LocalSaveIntentV1) => void | Promise<void | LocalSaveAckV1>

/** UI draft state only; persistence remains with the registered domain caller. */
function useInlineDraft(value: string, onChange: InlineSave, readable = true, localSave?: LocalSaveContractV1) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const [baseline, setBaseline] = useState(value)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<AuthorSaveFailure | null>(null)
  const [dirty, setDirty] = useState(false)
  const [confirmed, setConfirmed] = useState<LocalSaveWitnessV1 | null>(null)
  const contractRef = useRef(localSave)
  const editContractRef = useRef(localSave)
  const expectedRef = useRef<LocalSaveWitnessV1 | null>(null)
  const generationRef = useRef(0)
  const sessionRef = useRef('')
  contractRef.current = localSave
  const composingRef = useRef(false)
  const editingRef = useRef(false)
  const draftRef = useRef(value)
  const baselineRef = useRef(value)
  const latestValueRef = useRef(value)
  const latestSaveRef = useRef(onChange)
  const editSaveRef = useRef(onChange)
  const savingRef = useRef<Promise<void> | null>(null)
  const errorRef = useRef<AuthorSaveFailure | null>(null)
  const readableRef = useRef(readable)
  readableRef.current = readable
  latestValueRef.current = value
  latestSaveRef.current = onChange

  useEffect(() => {
    if (editingRef.current || savingRef.current) return
    draftRef.current = value
    baselineRef.current = value
    setDraft(value)
    setBaseline(value)
    setDirty(false)
    const witness = localSave?.witness
    setConfirmed(current => {
      const matches = (candidate: LocalSaveWitnessV1 | null | undefined) => candidate?.present && candidate.recordId != null
        && candidate.value === value && localSave != null
        && localSaveIdentityKeyV1(candidate.identity) === localSaveIdentityKeyV1(localSave.identity)
      if (matches(current) && current?.source === 'committed-write') return current
      return matches(witness) ? witness! : null
    })
  }, [value, localSave])
  useBeforeUnload(saving || (editing && (draft !== baseline || Boolean(failure))))

  const begin = useCallback(() => {
    draftRef.current = latestValueRef.current
    baselineRef.current = latestValueRef.current
    editSaveRef.current = latestSaveRef.current
    editContractRef.current = contractRef.current
    expectedRef.current = contractRef.current?.witness ?? null
    generationRef.current = 0
    sessionRef.current = crypto.randomUUID()
    setDirty(false)
    editingRef.current = true
    setDraft(draftRef.current)
    setBaseline(baselineRef.current)
    errorRef.current = null
    setFailure(null)
    setEditing(true)
  }, [])
  const change = (next: string) => {
    if (next !== draftRef.current) { generationRef.current++; setDirty(true); setConfirmed(null) }
    draftRef.current = next; setDraft(next)
  }
  const commit = useCallback((): Promise<void> => {
    if (savingRef.current) return savingRef.current.then(() => commit())
    if (!editingRef.current) return Promise.resolve()
    if (!readableRef.current) return Promise.reject(new AuthorSaveGuardErrorV1('inlineUnreadable'))
    if (composingRef.current) return Promise.reject(new AuthorSaveGuardErrorV1('inlineComposing'))
    const text = draftRef.current
    if (text === baselineRef.current && !errorRef.current && (!editContractRef.current || generationRef.current === 0)) {
      editingRef.current = false
      setEditing(false)
      setDirty(false)
      setConfirmed(expectedRef.current?.present && expectedRef.current.value === text ? expectedRef.current : null)
      return Promise.resolve()
    }
    const save = editSaveRef.current
    const contract = editContractRef.current
    const expected = expectedRef.current
    const generation = generationRef.current
    const intent: LocalSaveIntentV1 | undefined = contract && expected ? {
      kind: 'natural-field-local-save-v1', expected, session: sessionRef.current, generation,
    } : undefined
    setSaving(true)
    errorRef.current = null
    setFailure(null)
    const operation = Promise.resolve().then(() => {
      if (contract && (!intent || !contractRef.current
        || localSaveIdentityKeyV1(contract.identity) !== localSaveIdentityKeyV1(contractRef.current.identity))) {
        throw new AuthorSaveGuardErrorV1('inlineMissingWitness')
      }
      return intent ? save(text, intent) : save(text)
    }).then(ack => {
      if (contract) {
        if (!intent || !matchingLocalSaveAckV1(ack, intent, text) || !contractRef.current
          || localSaveIdentityKeyV1(contract.identity) !== localSaveIdentityKeyV1(contractRef.current.identity)) {
          throw new AuthorSaveGuardErrorV1('inlineMismatchedWitness')
        }
        expectedRef.current = ack.witness
        if (generationRef.current === generation && draftRef.current === text) setConfirmed(ack.witness)
      }
      baselineRef.current = text
      setBaseline(text)
      if (draftRef.current === text && generationRef.current === generation) { editingRef.current = false; setEditing(false); setDirty(false) }
    }).catch(cause => {
      const failure = { cause }
      errorRef.current = failure
      setFailure(failure)
      editingRef.current = true
      setEditing(true)
      throw cause
    }).finally(() => { savingRef.current = null; setSaving(false) })
    savingRef.current = operation
    // A flush waits for the latest draft, including text entered while the
    // previous generation was being committed. Unfinished IME rejects it.
    return operation.then(() => commit())
  }, [])
  useEffect(() => registerPendingDraftFlusherV1(commit), [commit])
  useEffect(() => () => {
    // Navigation normally flushes first. Keep the original target for a caller
    // that unmounts directly, and observe rejection rather than leaking it.
    if (editingRef.current && !composingRef.current) void commit().catch(() => undefined)
  }, [commit])
  const cancel = () => {
    // A failed write must remain visible and retryable; Escape cannot silently
    // discard the only surviving copy of the author's input.
    if (savingRef.current || errorRef.current || composingRef.current) return
    draftRef.current = latestValueRef.current
    editingRef.current = false
    setDraft(draftRef.current)
    setEditing(false)
    setDirty(false)
    setConfirmed(contractRef.current?.witness ?? null)
  }
  const saveFromEvent = () => { void commit().catch(() => undefined) }
  const saved = !dirty && confirmed?.present && confirmed.recordId != null && confirmed.value === (editing ? draft : value)
    && localSave != null && localSaveIdentityKeyV1(confirmed.identity) === localSaveIdentityKeyV1(localSave.identity)
  return { editing, draft, saving, failure, begin, change, cancel, commit, saveFromEvent, composingRef,
    localStatus: failure ? 'failed' : saving ? 'saving' : dirty ? 'dirty' : saved ? 'saved' : 'unconfirmed' }
}

function InvalidInlineValue({ value, draft }: { value: unknown; draft?: string }) {
  const { lang } = useTranslation(), t = (key: Parameters<typeof displayInlineEditor>[1]) => displayInlineEditor(lang, key)
  let raw: string | undefined
  try { raw = JSON.stringify(value, null, 2) ?? String(value) }
  catch { /* The original value stays with its owner; no replacement is written. */ }
  return <div role="alert" className="space-y-2 rounded border border-error/30 bg-error/5 p-3 text-xs text-text-secondary">
    <p className="text-error">{t('invalidValue')}</p>
    <details><summary className="cursor-pointer">{t('viewOriginalValue')}</summary>{raw === undefined ? <p>{t('unprintableValue')}</p> : <pre data-i18n-original-value="inline-editor" className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-all">{raw}</pre>}</details>
    {draft !== undefined && <div><p>{t('retainedDraft')}</p><pre data-i18n-original-draft="inline-editor" className="whitespace-pre-wrap break-all">{draft}</pre></div>}
    <p>{t('backupBeforeRepair')}</p>
  </div>
}

function InlineFailure({ failure }: { failure: AuthorSaveFailure }) {
  const { lang } = useTranslation(), diagnostic = authorSaveOriginalDiagnostic(failure.cause)
  return <>
    <p role="alert">{displayInlineEditor(lang, 'notSaved', { reason: authorSaveFailureText(lang, failure.cause, 'saveIncomplete') })}</p>
    {diagnostic !== undefined && <details><summary>{displayLocalSave(lang, 'originalDiagnostic')}</summary><pre data-i18n-original-diagnostic="inline-editor" className="whitespace-pre-wrap break-words">{diagnostic}</pre></details>}
  </>
}
function InlineSaveStatus({ failure, saving, retry }: { failure: AuthorSaveFailure | null; saving: boolean; retry: () => void }) {
  const { lang } = useTranslation()
  return <>
    {saving && <span role="status" className="mt-1 block text-xs text-text-muted">{displayInlineEditor(lang, 'saving')}</span>}
    {failure && <div className="mt-1 text-xs text-error">
      <InlineFailure failure={failure} />
      <button type="button" onClick={retry} className="mt-1 underline" disabled={saving}>{displayInlineEditor(lang, 'retrySave')}</button>
    </div>}
  </>
}

export function InlineInput({ value, onChange, placeholder, className, prefix, suffix, localSave, label }: {
  value: string; onChange: InlineSave; placeholder?: string; className?: string; prefix?: string; suffix?: string; localSave?: LocalSaveContractV1; label?: string
}) {
  const { lang } = useTranslation()
  const readable = value == null || typeof value === 'string'
  const editor = useInlineDraft(typeof value === 'string' ? value : '', onChange, readable, localSave)
  if (!readable) return <InvalidInlineValue value={value} draft={editor.editing ? editor.draft : undefined} />
  if (editor.editing) return <div className="min-w-0">
    <input value={editor.draft} disabled={editor.saving && !localSave} aria-label={label}
      onCompositionStart={() => { editor.composingRef.current = true }}
      onCompositionEnd={event => { editor.composingRef.current = false; editor.change(event.currentTarget.value) }}
      onChange={event => editor.change(event.target.value)} onBlur={editor.saveFromEvent}
      onKeyDown={event => {
        if (editor.composingRef.current || event.nativeEvent.isComposing) return
        if (event.key === 'Escape') editor.cancel()
        if (event.key === 'Enter') { event.preventDefault(); editor.saveFromEvent() }
      }} placeholder={placeholder} autoFocus
      className={`bg-transparent border-b border-accent/50 outline-none w-full ${className || ''}`} />
    {localSave ? <LocalSaveStatus status={editor.localStatus} failure={editor.failure} retry={editor.saveFromEvent} retryLabel={label ? displayInlineEditor(lang, 'retryNamed', { label }) : undefined} />
      : <InlineSaveStatus failure={editor.failure} saving={editor.saving} retry={editor.saveFromEvent} />}
  </div>
  const readView = <div onClick={editor.begin} className={`cursor-text min-h-[1.2em] ${className || ''} ${value ? '' : 'opacity-40'}`}>
    {value ? <>{prefix}{value}{suffix}</> : placeholder || displayInlineEditor(lang, 'clickToEdit')}
  </div>
  return localSave ? <div className="min-w-0">{readView}<LocalSaveStatus status={editor.localStatus} failure={editor.failure} retry={editor.saveFromEvent} /></div> : readView
}

export function InlineTextarea({ value, onChange, placeholder, className, minRows = 2, maxRows = 16, inputAreaLayout, localSave, markdownRead = false }: {
  value: string; onChange: InlineSave; placeholder?: string; className?: string; minRows?: number; maxRows?: number; inputAreaLayout?: InputAreaLayoutOptionsV1; localSave?: LocalSaveContractV1; markdownRead?: boolean
}) {
  const { lang } = useTranslation()
  const readable = value == null || typeof value === 'string'
  const editor = useInlineDraft(typeof value === 'string' ? value : '', onChange, readable, localSave)
  // Re-renders of the same acknowledged field must not cancel ReadView's
  // delayed single click. A different source/owner still invalidates it;
  // unacknowledged consumers also keep their writer-identity boundary.
  const markdownTarget = localSave ? localSaveIdentityKeyV1(localSave.identity) : onChange
  const markdownTargetRef = useRef(markdownTarget)
  markdownTargetRef.current = markdownTarget
  const begin = editor.begin
  const requestMarkdownEdit = useCallback((original: string) => {
    if (original === value && markdownTargetRef.current === markdownTarget) begin()
  }, [value, begin, markdownTarget])
  const editorRoot = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLTextAreaElement>(null)
  const resize = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    const computed = getComputedStyle(el)
    const lineHeight = parseCssPixels(computed.lineHeight) || 20
    const paddingY = parseCssPixels(computed.paddingTop) + parseCssPixels(computed.paddingBottom)
    const minHeight = lineHeight * minRows + paddingY
    const maxHeight = lineHeight * maxRows + paddingY
    const height = Math.min(maxHeight, Math.max(minHeight, el.scrollHeight))
    el.style.height = `${height}px`
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden'
  }, [maxRows, minRows])
  useEffect(() => { if (editor.editing && inputAreaLayout?.enabled !== true) resize() }, [editor.draft, editor.editing, resize, inputAreaLayout?.enabled])
  if (!readable) return <InvalidInlineValue value={value} draft={editor.editing ? editor.draft : undefined} />
  const renderTextarea = (area?: AreaControlV1) => <textarea ref={area?.ref ?? ref} style={area?.style} value={editor.draft} disabled={editor.saving && !localSave}
      onCompositionStart={() => { editor.composingRef.current = true; area?.compositionStart() }}
      onCompositionEnd={event => { editor.composingRef.current = false; editor.change(event.currentTarget.value); area?.compositionEnd() }}
      onChange={event => editor.change(event.target.value)} onWheel={containTextareaWheel} onBlur={area ? undefined : editor.saveFromEvent}
      onKeyDown={event => { if (event.key === 'Escape' && !event.nativeEvent.isComposing) editor.cancel() }}
      placeholder={placeholder} autoFocus
      className={className || 'w-full bg-transparent border border-accent/30 rounded px-2 py-1 text-sm text-text-primary outline-none resize-none'} />
  if (editor.editing) return <div ref={editorRoot} className="min-w-0">
    {inputAreaLayout?.enabled === true ? <ResizableInputArea options={inputAreaLayout} autoHeight={{ value: editor.draft, minRows, maxRows }} onExternalLeave={editor.saveFromEvent}>
      {renderTextarea}
    </ResizableInputArea> : renderTextarea()}
    {localSave ? <LocalSaveStatus status={editor.localStatus} failure={editor.failure} retry={editor.saveFromEvent} />
      : <InlineSaveStatus failure={editor.failure} saving={editor.saving} retry={editor.saveFromEvent} />}
  </div>
  // Reading is presentation only. Explicit consumers may use the verified
  // domain writer without opting into Natural's separate saved-status contract.
  const readView = markdownRead && typeof value === 'string' && value.length > 0
    ? <div className="min-w-0 text-sm text-text-primary leading-relaxed"><MarkdownReadView
        key={localSave ? localSaveIdentityKeyV1(localSave.identity) : undefined} value={value} sourceField={localSave?.identity}
        onRequestEdit={requestMarkdownEdit} readEditor={() => editorRoot.current?.querySelector('textarea') ?? null} /></div>
    : <div onClick={editor.begin} className={`text-sm cursor-text py-0.5 ${value ? 'text-text-primary leading-relaxed whitespace-pre-wrap' : 'text-text-muted/40'}`}>
    {value || placeholder || displayInlineEditor(lang, 'clickToEdit')}
  </div>
  return localSave ? <div className="min-w-0">{readView}<LocalSaveStatus status={editor.localStatus} failure={editor.failure} retry={editor.saveFromEvent} /></div> : readView
}

export function LocalSaveStatus({ status, error, failure, retry, retryLabel }: { status: string; error?: ReactNode; failure?: AuthorSaveFailure | null; retry: () => void; retryLabel?: string }) {
  const { lang } = useTranslation(), text = (key: Parameters<typeof displayLocalSave>[1]) => displayLocalSave(lang, key)
  const label = text(status === 'saved' ? 'saved' : status === 'saving' ? 'saving' : status === 'dirty' ? 'dirty' : status === 'failed' ? 'failed' : 'unconfirmed')
  const original = typeof error === 'string' && error.length ? error : undefined
  return <div role="status" data-local-save-status={status} className="min-h-5 mt-1 text-xs text-text-muted"
    title={lang === 'zh-CN' && original ? original : text('help')}>
    {label}{status === 'failed' && <> · <button type="button" onClick={retry} aria-label={retryLabel} className="underline">{text('retry')}</button>{failure ? <div className="ml-1"><InlineFailure failure={failure} /></div> : <div role="alert" className="ml-1">{original && lang !== 'zh-CN' ? <><span>{text('failedHelp')}</span><details><summary>{text('originalDiagnostic')}</summary><pre className="whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{original}</pre></details></> : error}</div>}</>}
  </div>
}
