import HistoryKeywordContent from './HistoryKeywordContent'
import HistoryKeywordSuggestions from './HistoryKeywordSuggestions'
import { useEffect, useRef, useState } from 'react'
import type { HistoricalKeyword, Project } from '../../lib/types'
import { getLang, useTranslation } from '../../i18n'
import { displayHistoryUI, historyUITranslator, historyCategoryOptions, historyEraOptions } from '../../i18n/history-ui'
import { formatNumber } from '../../i18n/format'
import type { HistoryUIFailure } from '../../i18n/history-ui-failure'
import { HistoryUIGuardErrorV1 } from '../../lib/history/ui-errors'
import HistoryFailure from './HistoryFailure'
import HistoryEraInput from './HistoryEraInput'
import { createHistoryKeywordDraftV1, selectHistoryKeywordDraftV1, deleteHistoryKeywordDraftV1, readHistoryKeywordDraftsV1, saveHistoryKeywordDraftsV1, type HistoryKeywordDraftSetV1, type HistoryKeywordDraftReadV1, type HistoryKeywordDraftV1 } from '../../lib/history/keyword-drafts'
import { createHistoryKeywordsFromDraftsV1 } from '../../lib/history/keyword-draft-creation'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { useDialog } from '../shared/Dialog'
import { CInput, CTextarea } from '../shared/CompositionInput'
import HistoryCandidateDialog from './HistoryCandidateDialog'

export default function HistoryKeywordDrafts({ project, worldGroupId, keywords, onCreated, onOpen, onClose }: {
  project: Project; worldGroupId: number | null; keywords: HistoricalKeyword[]; onCreated: () => Promise<unknown>; onOpen: (id: number) => void; onClose: () => void
}) {
  const { lang } = useTranslation(), t = historyUITranslator(lang)
  const origin = { scope: project.workspacePurpose === 'world-engine'
    ? { projectId: project.id!, worldId: project.activeWorldId! }
    : { projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }, worldGroupId }
  const dialog = useDialog()
  const [value, setValue] = useState<HistoryKeywordDraftSetV1 | null>(null), [activeId, setActiveId] = useState<string | null>(null), [failure, setFailure] = useState<HistoryUIFailure | null>(null), [busy, setBusy] = useState(false), [allowSameNames, setAllowSameNames] = useState(false)
  const report = (cause: unknown) => setFailure({ cause, fallback: 'operationFailed' })
  const [, refresh] = useState(0)
  const loadSequence = useRef(0)
  const current = useRef(value), saved = useRef<HistoryKeywordDraftReadV1 | null>(null), writing = useRef<Promise<HistoryKeywordDraftReadV1> | null>(null), composing = useRef(false), mounted = useRef(true)
  const changed = !!value && JSON.stringify(value) !== JSON.stringify(saved.current?.value)
  useBeforeUnload(changed || busy)
  const update = (next: HistoryKeywordDraftSetV1) => { current.current = next; setValue(next); setFailure(null) }
  const load = async () => {
    const request = ++loadSequence.current
    const result = await readHistoryKeywordDraftsV1(origin)
    if (!mounted.current || request !== loadSequence.current) return
    saved.current = result; update(result.value)
    setActiveId(previous => result.value.drafts.some(row => row.draftId === previous && !row.deleted) ? previous : result.value.drafts.find(row => !row.deleted)?.draftId ?? null)
    return result
  }
  useEffect(() => {
    mounted.current = true
    void load().catch(cause => { if (mounted.current) report(cause) })
    return () => { mounted.current = false }
  // A parent scope key remounts this editor for each Work/World/partition.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const save = async (): Promise<HistoryKeywordDraftReadV1> => {
    if (composing.current) throw new HistoryUIGuardErrorV1('draftComposingSave')
    if (writing.current) await writing.current
    if (!current.current || !saved.current) throw new HistoryUIGuardErrorV1('draftNotLoaded')
    if (JSON.stringify(current.current) === JSON.stringify(saved.current.value)) return saved.current
    const operation = saveHistoryKeywordDraftsV1({ ...origin, expectedRevision: saved.current.revision, value: current.current })
    writing.current = operation
    try {
      const result = await operation
      saved.current = result
      if (mounted.current) refresh(tick => tick + 1)
      return result
    } finally { if (writing.current === operation) writing.current = null }
  }
  const saveRef = useRef(save); saveRef.current = save
  useEffect(() => registerPendingDraftFlusherV1(async () => { if (current.current && saved.current) await saveRef.current() }), [])
  const guarded = async (action: () => Promise<unknown> | void) => {
    if (busy) return
    setBusy(true); setFailure(null)
    try { await action() } catch (cause) { if (mounted.current) report(cause) }
    finally { if (mounted.current) setBusy(false) }
  }
  const transferSuggestions = async (action: () => Promise<boolean | undefined>): Promise<boolean> => {
    if (busy) return false
    setBusy(true); setFailure(null)
    try {
      const previousIds = new Set(current.current?.drafts.map(row => row.draftId))
      await flushPendingEditsV1(); if (!await action()) return false
      const loaded = await load(), added = loaded?.value.drafts.find(row => !previousIds.has(row.draftId) && !row.deleted)
      if (added) setActiveId(added.draftId)
      return true
    }
    catch (cause) { report(cause); return false }
    finally { if (mounted.current) setBusy(false) }
  }
  const close = () => { void guarded(async () => { await flushPendingEditsV1(); onClose() }) }
  const draft = value?.drafts.find(row => row.draftId === activeId)
  const formal = draft ? keywords.find(row => Reflect.get(row, 'ragDocumentId') === draft.draftId) : undefined
  const choose = (id: string | null) => { if (composing.current) { report(new HistoryUIGuardErrorV1('draftComposingSwitch')); return } setActiveId(id) }
  const edit = (patch: Partial<HistoryKeywordDraftV1>) => { if (draft && value) update({ ...value, drafts: value.drafts.map(row => row.draftId === draft.draftId ? { ...row, ...patch } : row) }) }
  const selected = value?.drafts.filter(row => row.selected && !row.deleted).length ?? 0
  return <HistoryCandidateDialog label={t('keywordDrafts')} onClose={close}>
    <div className="mb-3 flex items-center justify-between"><h2>{t('keywordDrafts')}</h2><button onClick={close} aria-label={t('closeKeywordDrafts')}>{t('closeDialog')}</button></div>
    <p className="mb-3 text-xs text-text-muted">{t('keywordDraftHelp')}</p>
    {failure && <div className="mb-3 text-xs text-error"><HistoryFailure failure={failure}/><button className="ml-2 underline" onClick={() => { void guarded(async () => {
      if (await dialog.confirm({ title: () => displayHistoryUI(getLang(), 'reloadDraftTitle'), message: () => displayHistoryUI(getLang(), 'reloadDraftHelp'), confirmText: () => displayHistoryUI(getLang(), 'discardAndReloadDrafts'), tone: 'danger' })) { if (writing.current) await writing.current.catch(() => undefined); await load() }
    }) }}>{t('reloadSavedDrafts')}</button></div>}
    {!value ? <p role="status">{t('loadingDrafts')}</p> : <div onCompositionStartCapture={() => { composing.current = true }} onCompositionEndCapture={() => { composing.current = false }}>
      {<><HistoryKeywordSuggestions project={project} worldGroupId={worldGroupId} disabled={busy} transfer={transferSuggestions}/>
      <HistoryKeywordContent project={project} worldGroupId={worldGroupId} value={value} activeId={activeId} formalIds={keywords.map(row => String(Reflect.get(row, 'ragDocumentId') ?? ''))} disabled={busy} transfer={transferSuggestions}/></>}
      <div className="mb-3 flex flex-wrap gap-3 text-xs"><button disabled={busy} onClick={() => { if (composing.current) { report(new HistoryUIGuardErrorV1('draftComposingAdd')); return } const next = createHistoryKeywordDraftV1(); update({ ...value, drafts: [...value.drafts, next] }); choose(next.draftId) }} className="text-accent">{t('addKeywordDraft')}</button><button disabled={busy} onClick={() => update({ ...value, drafts: value.drafts.map(row => ({ ...row, selected: false })) })}>{t('clearDraftSelection')}</button></div>
      <div className="grid min-w-0 gap-3 md:grid-cols-[220px_minmax(0,1fr)]">
        <div className="space-y-2">{value.drafts.filter(row => !row.deleted).map((row, index) => <div key={row.draftId} className="flex items-center gap-2">
          <input type="checkbox" aria-label={t('selectDraftAria', { index: formatNumber(lang, index + 1), keyword: row.keyword || t('unnamed') })} checked={row.selected} disabled={busy || keywords.some(item => Reflect.get(item, 'ragDocumentId') === row.draftId)} onChange={event => update(selectHistoryKeywordDraftV1(value, row.draftId, event.target.checked))}/>
          <button aria-pressed={activeId === row.draftId} className="min-w-0 truncate text-left text-sm" onClick={() => choose(row.draftId)}>{row.keyword || t('unnamedDraft', { index: formatNumber(lang, index + 1) })}</button></div>)}
          {value.drafts.some(row => row.deleted) && <details className="text-xs"><summary>{t('deletedDrafts')}</summary>{value.drafts.filter(row => row.deleted).map(row => <div key={row.draftId}>{row.keyword || t('unnamed')}<button className="ml-2 text-accent" onClick={() => { update(deleteHistoryKeywordDraftV1(value, row.draftId, false)); setActiveId(row.draftId) }}>{t('undoDraftDelete')}</button></div>)}</details>}
        </div>
        {draft && !draft.deleted ? <fieldset key={draft.draftId} disabled={busy || !!formal} className="min-w-0 space-y-3">
          <label className="block text-xs">{t('keywordName')}<CInput aria-label={t('draftKeywordNameAria')} className="mt-1 w-full" value={draft.keyword} onChange={event => edit({ keyword: event.target.value })}/></label>
          <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs">{t('categoryLabel')}<select aria-label={t('draftCategoryAria')} value={draft.category} onChange={event => edit({ category: event.target.value as HistoryKeywordDraftV1['category'] })} className="mt-1 w-full rounded border border-border bg-bg-base p-2">{historyCategoryOptions(lang).map(([key,label]) => <option key={key} value={key}>{label}</option>)}</select></label><label className="text-xs">{t('eventField_era')}<HistoryEraInput aria-label={t('draftEraAria')} value={draft.era} onChange={era => edit({ era })} list="history-draft-eras" className="mt-1 w-full"/><datalist id="history-draft-eras">{historyEraOptions(lang).map(([key,label]) => <option key={key} value={label}/>)}</datalist></label></div>
          <div className="grid gap-2 sm:grid-cols-2"><label className="text-xs">{t('contentField_customTimeRange')}<CInput aria-label={t('draftTimeRangeAria')} value={draft.customTimeRange} onChange={event => edit({ customTimeRange: event.target.value })} className="mt-1 w-full"/></label><label className="text-xs">{t('contentField_location')}<CInput aria-label={t('draftLocationAria')} value={draft.location} onChange={event => edit({ location: event.target.value })} className="mt-1 w-full"/></label></div>
          <label className="block text-xs">{t('contentField_description')}<CTextarea aria-label={t('draftContentAria')} value={draft.description} onChange={event => edit({ description: event.target.value })} rows={5} className="mt-1 w-full"/></label>
          <label className="block text-xs">{t('ownCreativeDirection')}<CTextarea aria-label={t('draftDirectionAria')} value={draft.conceptNote} onChange={event => edit({ conceptNote: event.target.value })} rows={3} className="mt-1 w-full"/></label>
          <label className="block text-xs">{t('brainstormDraft')}<CTextarea aria-label={t('draftBrainstormAria')} value={draft.aiBrainstorm ?? ''} onChange={event => edit({ aiBrainstorm: event.target.value })} rows={3} className="mt-1 w-full"/></label>
          <button className="text-xs text-error" onClick={() => { if (composing.current) { report(new HistoryUIGuardErrorV1('draftComposingDelete')); return } update(deleteHistoryKeywordDraftV1(value, draft.draftId, true)); setActiveId(null) }}>{t('deleteDraft')}</button>
        </fieldset> : <p className="text-xs text-text-muted">{t('chooseKeywordDraft')}</p>}
      </div>
      {formal?.id && <button className="mt-3 text-xs text-accent" onClick={() => { void guarded(async () => { await flushPendingEditsV1(); onOpen(formal.id!); onClose() }) }}>{t('openCreatedKeyword')}</button>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3 text-xs"><span role="status">{t(busy ? 'savingDrafts' : changed ? 'unsavedDrafts' : 'draftsSavedLocally')}</span><div className="flex flex-wrap items-center gap-3"><label><input type="checkbox" checked={allowSameNames} onChange={event => setAllowSameNames(event.target.checked)}/> {t('allowSameKeywordNames')}</label><button disabled={busy} onClick={() => { void guarded(save) }}>{t('saveDrafts')}</button><button disabled={busy || !selected} className="rounded bg-accent px-3 py-2 text-white disabled:opacity-40" onClick={() => { void guarded(async () => {
        const stored = await save(); if (stored.revision == null) throw new HistoryUIGuardErrorV1('draftSaveFirst')
        const result = await createHistoryKeywordsFromDraftsV1({ ...origin, expectedRevision: stored.revision, allowSameNames })
        saved.current = result; update(result.value); await onCreated(); setAllowSameNames(false)
      }) }}>{t('createSelectedKeywords', { count: formatNumber(lang, selected) })}</button></div></div>
    </div>}
  </HistoryCandidateDialog>
}
