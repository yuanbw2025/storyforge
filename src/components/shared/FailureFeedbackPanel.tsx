import { useTranslation } from '../../i18n'
import { clientFeedbackText, FeedbackError, type FeedbackNotice, type ClientFeedbackKey } from '../../i18n/client-feedback'
import FeedbackInbox from './FeedbackInbox'
import { createFeedbackToken } from '../../lib/feedback/followup-storage'
import { useRef, useState } from 'react'
import { buildFailureSummary } from '../../lib/diagnostics/build-failure-summary'
import type { FailureSummary } from '../../lib/diagnostics/failure-summary'
import { clientMetadata, feedbackDiagnostics, submitClientFeedback, type ClientFeedback } from '../../lib/feedback/client-support'
import { feedbackImageBytes, MAX_FEEDBACK_IMAGES, MAX_FEEDBACK_TOTAL_BYTES, readFeedbackImage, type FeedbackImage } from '../../lib/feedback/attachments'

type Kind = ClientFeedback['kind']
const emptyDraft = () => ({ title: '', description: '', steps: '', expected: '', module: '', browser: '', actual: '', model: '', requestType: '功能改进', workflow: '', workaround: '', references: '', extra: '', attachments: [] as FeedbackImage[] })
const control = 'mt-1 w-full rounded border border-border bg-bg-base p-2'
const button = 'rounded border border-border px-3 py-2 disabled:opacity-50'
export default function FailureFeedbackPanel() {
  const { lang } = useTranslation()
  const text = (key: ClientFeedbackKey, params?: FeedbackNotice['params']) => clientFeedbackText(lang, key, params)
  const [kind, setKind] = useState<Kind>('bug')
  const [open, setOpen] = useState(false)
  const [followupChoices, setFollowupChoices] = useState({ bug: false, feature: false })
  const wantsFollowup = followupChoices[kind]
  const [drafts, setDrafts] = useState({ bug: emptyDraft(), feature: emptyDraft() })
  const draft = drafts[kind]
  const update = (value: Partial<ReturnType<typeof emptyDraft>>) => setDrafts(current => ({ ...current, [kind]: { ...current[kind], ...value } }))
  const [report, setReport] = useState<FailureSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [includeDiagnostics, setIncludeDiagnostics] = useState(false)
  const [message, setMessage] = useState<FeedbackNotice | null>(null)
  const [sending, setSending] = useState(false)
  const [reading, setReading] = useState(false)
  const locked = useRef(false)
  const readingFiles = useRef(false)
  const preparing = useRef(false)
  const submission = useRef<Partial<Record<Kind, { signature: string; body: ClientFeedback }>>>({})
  const show = (next: Kind) => { if (locked.current || readingFiles.current) return; setKind(next); setOpen(true); setMessage(null) }
  const prepare = async () => {
    if (locked.current || preparing.current) return
    preparing.current = true
    setKind('bug'); setOpen(true); setBusy(true); setMessage({ key: 'preparing' })
    try {
      const summary = await buildFailureSummary()
      setReport(summary); setIncludeDiagnostics(true)
      setMessage(summary.errors.length ? { key: 'prepared', params: { count: summary.errors.length } } : { key: 'preparedEmpty' })
    } catch { setMessage({ key: 'prepareFailed' }) }
    finally { preparing.current = false; setBusy(false) }
  }
  const addImages = async (files: File[]) => {
    if (!files.length || locked.current || readingFiles.current) return
    readingFiles.current = true; setReading(true); setMessage(null)
    const target = kind
    try {
      if (draft.attachments.length + files.length > MAX_FEEDBACK_IMAGES) throw new FeedbackError('imageCountLimit')
      if (draft.attachments.reduce((sum, row) => sum + feedbackImageBytes(row), 0) + files.reduce((sum, file) => sum + file.size, 0) > MAX_FEEDBACK_TOTAL_BYTES) throw new FeedbackError('imageTotalLimit')
      const images = await Promise.all(files.map((file, i) => readFeedbackImage(file, draft.attachments.length + i)))
      setDrafts(current => ({ ...current, [target]: { ...current[target], attachments: [...current[target].attachments, ...images] } }))
      setMessage({ key: 'imageAdded' })
    } catch (error) { setMessage(error instanceof FeedbackError ? error : { key: 'imageReadFailed' }) }
    finally { readingFiles.current = false; setReading(false) }
  }
  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (locked.current || readingFiles.current || preparing.current || !event.currentTarget.reportValidity()) return
    locked.current = true; setSending(true); setMessage(null)
    const { title, description, steps, expected, attachments, ...details } = draft
    const contents = { kind, title: title.trim(), description: description.trim(), steps: kind === 'bug' ? steps.trim() : '', expected: expected.trim(), details: { ...details, requestType: kind === 'feature' ? details.requestType : '' },
      client: clientMetadata(), ...(attachments.length ? { attachments } : {}),
      ...(kind === 'bug' && includeDiagnostics && report ? { diagnostics: feedbackDiagnostics(report.errors) } : {}) }
    const signature = JSON.stringify({ contents, wantsFollowup })
    if (submission.current[kind]?.signature !== signature) submission.current[kind] = { signature, body: { version: 1, id: crypto.randomUUID(), ...contents, ...(wantsFollowup ? { followup: { token: createFeedbackToken() } } : {}) } }
    try {
      const receipt = await submitClientFeedback(submission.current[kind]!.body)
      setMessage(attachments.length ? { key: 'submittedImages', params: { receipt, count: attachments.length } } : { key: 'submitted', params: { receipt } })
      setDrafts(current => ({ ...current, [kind]: emptyDraft() }))
      setOpen(false)
      if (kind === 'bug') { setReport(null); setIncludeDiagnostics(false) }
      setFollowupChoices(current => ({ ...current, [kind]: false }))
      delete submission.current[kind]
    } catch (error) { setMessage(error instanceof FeedbackError ? error : { key: 'networkUnknown' }) }
    finally { locked.current = false; setSending(false) }
  }
  const disabled = sending || reading || busy
  return <section className="mt-5 w-full max-w-3xl rounded-xl border border-border bg-bg-surface p-4 text-left" aria-label={text('sectionLabel')}>
    <h3 className="text-sm font-semibold text-text-primary">{text('heading')}</h3>
    <p className="mt-2 text-[13px] leading-6 text-text-muted">{text('privacy')}</p>
    <div className="mt-3 flex flex-wrap gap-3 text-sm">
      <button type="button" disabled={disabled} onClick={() => show('bug')} className={button}>{text('reportBug')}</button>
      <button type="button" disabled={disabled} onClick={() => show('feature')} className={button}>{text('suggestFeature')}</button>
      <button type="button" disabled={disabled} onClick={() => void prepare()} className={button}>{busy ? text('preparing') : text('viewSummary')}</button>
    </div>
    <div className="mt-3"><FeedbackInbox /></div>
    {message && <p role="status" aria-live="polite" className="mt-3 text-[13px] text-text-muted">{text(message.key, message.params)}</p>}
    {open && <form onSubmit={event => void send(event)} onPaste={event => {
      const images = [...event.clipboardData.items].filter(item => item.kind === 'file' && item.type.startsWith('image/')).map(item => item.getAsFile()).filter((file): file is File => !!file)
      if (images.length) { event.preventDefault(); void addImages(images) }
    }} className="mt-4 space-y-3 text-sm" aria-label={kind === 'bug' ? text('bugForm') : text('featureForm')} aria-busy={disabled}>
      <fieldset disabled={disabled} className="space-y-3">
        <legend className="font-medium">{kind === 'bug' ? text('reportBug') : text('suggestFeature')}</legend>
        <label className="block">{text('title')}<input aria-label={text('title')} required minLength={2} maxLength={160} value={draft.title} onChange={event => update({ title: event.target.value })} className={control} /></label>
        <label className="block">{text('module')}<input aria-label={text('module')} required maxLength={120} placeholder={text('moduleExample')} value={draft.module} onChange={event => update({ module: event.target.value })} className={control} /></label>
        {kind === 'feature' && <label className="block">{text('requestType')}<select aria-label={text('requestType')} value={draft.requestType} onChange={event => update({ requestType: event.target.value })} className={control}>{(['功能改进', '新增功能', '体验优化', '其他'] as const).map((value, index) => <option key={value} value={value}>{text((['improvement', 'newFeature', 'experience', 'other'] as const)[index])}</option>)}</select></label>}
        <label className="block">{kind === 'bug' ? text('description') : text('scenario')}<textarea aria-label={kind === 'bug' ? text('description') : text('scenario')} required minLength={5} maxLength={5000} rows={4} value={draft.description} onChange={event => update({ description: event.target.value })} className={control} /></label>
        {kind === 'bug' && <>
          <label className="block">{text('steps')}<textarea aria-label={text('steps')} required maxLength={3000} rows={3} placeholder={text('stepsHelp')} value={draft.steps} onChange={event => update({ steps: event.target.value })} className={control} /></label>
          <label className="block">{text('actual')}<textarea aria-label={text('actual')} required maxLength={2000} rows={2} value={draft.actual} onChange={event => update({ actual: event.target.value })} className={control} /></label>
          <label className="block">{text('browser')}<input aria-label={text('browser')} maxLength={120} value={draft.browser} onChange={event => update({ browser: event.target.value })} className={control} /></label>
          <label className="block">{text('model')}<input aria-label={text('model')} maxLength={160} value={draft.model} onChange={event => update({ model: event.target.value })} className={control} /></label>
        </>}
        <label className="block">{kind === 'bug' ? text('expected') : text('desired')}<textarea aria-label={kind === 'bug' ? text('expected') : text('desired')} required maxLength={2000} rows={2} value={draft.expected} onChange={event => update({ expected: event.target.value })} className={control} /></label>
        {kind === 'feature' && <details><summary>{text('background')}</summary>{(['workflow', 'workaround', 'references'] as const).map((key, i) => <label key={key} className="mt-2 block">{[text('workflow'), text('workaround'), text('references')][i]}<textarea aria-label={[text('workflow'), text('workaround'), text('references')][i]} maxLength={2000} rows={2} value={draft[key]} onChange={event => update({ [key]: event.target.value })} className={control} /></label>)}</details>}
        <label className="block">{text('extra')}<textarea aria-label={text('extra')} maxLength={2000} rows={2} value={draft.extra} onChange={event => update({ extra: event.target.value })} className={control} /></label>
        <div className="space-y-2">
          <label className="block">{text('screenshots')}<input aria-label={text('screenshots')} type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple onChange={event => { void addImages([...event.target.files ?? []]); event.target.value = '' }} className={control} /></label>
          <p className="text-[13px] text-text-muted">{text('screenshotHelp')}</p>
          <ul className="flex flex-wrap gap-3">{draft.attachments.map((image, index) => <li key={index} className="max-w-44 rounded border border-border p-2"><img src={`data:${image.mime};base64,${image.data}`} alt={text('screenshotAlt', { index: index + 1 })} className="max-h-32 max-w-full object-contain" /><button type="button" className={button} onClick={() => update({ attachments: draft.attachments.filter((_, i) => i !== index) })} aria-label={text('removeScreenshot', { index: index + 1 })}>{text('remove')}</button></li>)}</ul>
        </div>
        {kind === 'bug' && <>
          <label className="flex items-center gap-2"><input type="checkbox" checked={includeDiagnostics} onChange={event => { setIncludeDiagnostics(event.target.checked); if (event.target.checked && !report) void prepare() }} />{text('includeDiagnostics')}</label>
          {report && <div className="space-y-2 text-[13px] leading-6"><p>{report.errors.length ? text('errorCount', { count: report.errors.length }) : text('noErrors')} {text('previewHelp')}</p><pre aria-label={text('preview')} className="max-h-64 overflow-auto whitespace-pre-wrap rounded bg-bg-base p-3">{JSON.stringify(report, null, 2)}</pre>{report.launcher?.kind === 'interrupted' && <p>{text('launcherInterrupted')}</p>}</div>}
        </>}
        <p className="text-[13px] text-text-muted">{text('metadataHelp')}</p>
        <label className="block"><input type="checkbox" checked={wantsFollowup} onChange={event => setFollowupChoices(current => ({ ...current, [kind]: event.target.checked }))} />{text('followup')}</label>
        <p className="text-xs text-text-muted">{text('followupHelp')}</p>
        <div className="flex flex-wrap gap-3"><button type="submit" disabled={includeDiagnostics && kind === 'bug' && !report} className="rounded bg-accent px-4 py-2 text-white disabled:opacity-50">{sending ? text('sending') : text('submit')}</button><button type="button" className={button} onClick={() => { setOpen(false); setMessage({ key: 'cancelled' }) }}>{text('cancel')}</button></div>
      </fieldset>
    </form>}
  </section>
}
