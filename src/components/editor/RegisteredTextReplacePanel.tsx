import { editorDialogNoticeV1, editorNoticeV1, editorFailureNoticeV1 } from '../../i18n/editor-ui'
import { editorUiStateTextV1, type EditorUiStateV1 } from '../../i18n/editor-ui'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
import { useEffect, useRef, useState } from 'react'
import { registeredFieldFirstLabelText } from '../../i18n/registered-field-captions'
import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { previewTextReplacementV1, textReplacementPreviewPresentationV1, commitTextReplacementV1, undoTextReplacementV1, TEXT_REPLACEMENT_TARGETS, type TextReplacementPreviewV1, type AuthorTextEditReceiptV1 } from '../../lib/editor/registered-text-replacement'
import { useBackupStore } from '../../stores/backup'
import { useWorldviewStore } from '../../stores/worldview'
import { useCharacterStore } from '../../stores/character'
import { useCodexStore } from '../../stores/codex'
import { useChapterStore } from '../../stores/chapter'
import { useStoryArcStore } from '../../stores/story-arc'
import { useWorldRulesStore } from '../../stores/world-rules'
import { useDialog } from '../shared/Dialog'

const displayCaption = (value: string | ProjectCopyFragment): string => typeof value === 'string' ? value : value.formatNative(getLang())

const LABELS = (ownedLocale: LangCode): Record<string, string> => ({ worldviews: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_dc08b791'), storyCores: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_957e9089'), powerSystems: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_079ea7b7'), characters: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_d16c421b'), codexEntries: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_e350d0fa'), chapters: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_4a5b91ea'), storyArcs: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_51c22471'), worldRulesProfiles: editorUiTextV1(ownedLocale, 'RegisteredTextReplacePanel_7f728f7e') })

export default function RegisteredTextReplacePanel({ projectId, worldGroupId, onEntityRename }: {
  projectId: number; worldGroupId: number | null; onEntityRename: () => void
}) {
  useTranslation()

  const dialog = useDialog()
  const [query, setQuery] = useState('')
  const [replacement, setReplacement] = useState('')
  const [targets, setTargets] = useState<string[]>(TEXT_REPLACEMENT_TARGETS)
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [preview, setPreview] = useState<TextReplacementPreviewV1 | null>(null)
  const [receipt, setReceipt] = useState<AuthorTextEditReceiptV1 | null>(null)
  const [busy, setBusy] = useState(false)
  const [messageNotice, setMessage] = useState<EditorUiStateV1>('')
  const message = editorUiStateTextV1(getLang(), messageNotice)
  const previewDisplay = preview ? textReplacementPreviewPresentationV1(preview) : null
  const active = useRef(true)
  const locked = useRef(false)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  useEffect(() => { setPreview(null); setMessage('') }, [query, replacement, targets, caseSensitive])
  const refresh = () => Promise.all([
    useWorldviewStore.getState().loadAll(projectId, worldGroupId), useCharacterStore.getState().loadAll(projectId),
    useCodexStore.getState().loadExisting(projectId), useChapterStore.getState().loadAll(projectId),
    useStoryArcStore.getState().loadAll(projectId), useWorldRulesStore.getState().loadProfile(projectId, worldGroupId),
  ])
  const run = async (operation: () => Promise<void>) => {


    if (locked.current) return
    locked.current = true; setBusy(true); setMessage('')
    try { await flushPendingEditsV1(); if (active.current) await operation() }
    catch (error) { if (active.current) setMessage(error instanceof Error ? editorFailureNoticeV1(error) : editorFailureNoticeV1(error)) }
    finally { locked.current = false; if (active.current) setBusy(false) }
  }
  const createPreview = () => run(async () => {


    const next = await previewTextReplacementV1({ projectId, worldGroupId, query, replacement, targets, caseSensitive })
    if (active.current) { setPreview(next); setMessage(next.changes.length ? '' : editorNoticeV1('RegisteredTextReplacePanel_92d3fe13')) }
  })
  const apply = () => run(async () => {


    if (!preview) return
    const ok = await dialog.confirm({ title: editorDialogNoticeV1(editorNoticeV1('RegisteredTextReplacePanel_e3ec17e3'), getLang), message: editorDialogNoticeV1(editorNoticeV1('RegisteredTextReplacePanel_a574f5f1', { p0: String(preview.changes.length) }), getLang), confirmText: editorDialogNoticeV1(editorNoticeV1('FindReplacePanel_8ba8f88e'), getLang), cancelText: editorDialogNoticeV1(editorNoticeV1('ChapterEditorToolbar_2cd0f3be'), getLang), tone: 'danger' })
    if (!ok || !active.current) return
    // A draft may have changed while the confirmation dialog was open.
    await flushPendingEditsV1()
    const createSnapshot = useBackupStore.getState().createSnapshot
    const snapshotLabel = getProjectCopy().text('/source_7644a4c679e0ad5ce4eb6ecc', { p0: preview.request.query })
    const result = await commitTextReplacementV1(preview, (id, _label, type) => createSnapshot(id, snapshotLabel, type))
    if (!active.current) return
    setReceipt(result); setPreview(null); setMessage(editorNoticeV1('RegisteredTextReplacePanel_7baa860f', { p0: String(result.changes.length), p1: String(result.snapshotId) }))
    try { await refresh() } catch { setMessage(editorNoticeV1('RegisteredTextReplacePanel_94f08fc6')) }
  })
  const undo = () => run(async () => {


    if (!receipt) return
    await undoTextReplacementV1(receipt)
    if (!active.current) return
    setReceipt(null); setPreview(null); setMessage(editorNoticeV1('RegisteredTextReplacePanel_0af4d4d5'))
    try { await refresh() } catch { setMessage(editorNoticeV1('RegisteredTextReplacePanel_b2588470')) }
  })
  return <div className="space-y-3 p-4 text-sm">
    <p className="text-xs text-text-muted">{editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_39cec3ed')}</p>
    <fieldset disabled={busy} className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <label>{editorUiTextV1(getLang(), 'FindReplacePanel_3003318e')}<input aria-label={editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_4c13574e')} className="mt-1 w-full rounded border border-border bg-bg-base p-2" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>{editorUiTextV1(getLang(), 'FindReplacePanel_7d37f059')}<input aria-label={editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_9cb3fc4d')} className="mt-1 w-full rounded border border-border bg-bg-base p-2" value={replacement} onChange={event => setReplacement(event.target.value)} placeholder={editorUiTextV1(getLang(), 'FindReplacePanel_9d2d59dc')} /></label>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" checked={caseSensitive} onChange={event => setCaseSensitive(event.target.checked)} />{editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_8c7e3447')}</label>
      <div className="flex flex-wrap gap-3">{TEXT_REPLACEMENT_TARGETS.map(target => <label key={target} className="flex items-center gap-1"><input type="checkbox" checked={targets.includes(target)} onChange={event => setTargets(current => event.target.checked ? [...current, target] : current.filter(value => value !== target))} />{LABELS(getLang())[target] ?? target}</label>)}</div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => void createPreview()} disabled={!query.trim() || !targets.length} className="rounded border border-border px-3 py-2 disabled:opacity-50">{editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_5f422630')}</button>
        <button onClick={() => void apply()} disabled={!preview?.changes.length} className="rounded bg-accent px-3 py-2 text-white disabled:opacity-50">{editorUiTextV1(getLang(), 'FindReplacePanel_8ba8f88e')}</button>
        <button onClick={() => void undo()} disabled={!receipt} className="rounded border border-border px-3 py-2 disabled:opacity-50">{editorUiTextV1(getLang(), 'FindReplacePanel_a67f5bc6')}</button>
      </div>
    </fieldset>
    {busy && <p role="status">{editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_ba3e42c4')}</p>}
    {message && <p role="status" className="text-text-secondary">{message}</p>}
    {!!preview?.protectedNames.length && <div className="rounded bg-warning/10 p-2"><p>{previewDisplay!.protectedNames.map(displayCaption).join('；')}</p><button onClick={onEntityRename} disabled={busy} className="text-accent underline">{editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_5aa3f30d')}</button></div>}
    {preview && <div className="max-h-96 space-y-2 overflow-auto">{preview.changes.map((change, index) => <details key={`${change.target}:${change.id}`} className="rounded border border-border p-2">
      <summary>{LABELS(getLang())[change.target]} · {displayCaption(previewDisplay!.changes[index].label)} · {change.count} {editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_85ac36cc')}{previewDisplay!.changes[index].fields.map(displayCaption).join('、')}）</summary>
      {Object.keys(change.after).filter(field => field !== 'wordCount').map(field => <div key={field} className="mt-2">
        <p>{registeredFieldFirstLabelText(getLang(), change.target, field)}</p>
        <div className="grid gap-2 sm:grid-cols-2"><pre className="whitespace-pre-wrap break-all rounded bg-bg-base p-2 text-xs">{typeof change.before[field] === 'string' ? change.before[field] as string : JSON.stringify(change.before[field], null, 2)}</pre><pre className="whitespace-pre-wrap break-all rounded bg-accent/5 p-2 text-xs">{typeof change.after[field] === 'string' ? change.after[field] as string : JSON.stringify(change.after[field], null, 2)}</pre></div>
      </div>)}
    </details>)}</div>}
    <p className="text-xs text-text-muted">{editorUiTextV1(getLang(), 'RegisteredTextReplacePanel_73f10049')}</p>
  </div>
}
