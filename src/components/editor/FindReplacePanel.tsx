import { getProjectCopy } from '../../i18n/project-copy-browser'
import { editorJoinNoticeV1, editorToastNoticeV1, editorDialogNoticeV1, editorNoticeV1, editorFailureNoticeV1 } from '../../i18n/editor-ui'
import { editorUiTextV1, editorFailureTextV1 } from '../../i18n/editor-ui'

import { getLang, useTranslation } from '../../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, Replace, RotateCcw, ShieldCheck, X } from 'lucide-react'
import { useBackupStore } from '../../stores/backup'
import { useChapterStore } from '../../stores/chapter'
import { useCharacterStore } from '../../stores/character'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import { buildChapterSearchTargets, chapterMatchTitle, findChapterMatches, type ChapterMatchPreview, type FindReplaceOptions } from '../../lib/editor/find-replace'
import { countPlannedReplacements, executeFindReplace, undoFindReplace, type ReplaceMode, type FindReplaceUndoPatch } from '../../lib/editor/find-replace-operation'
import type { Chapter, OutlineNode } from '../../lib/types'
import EntityRenamePanel from './EntityRenamePanel'
import RegisteredTextReplacePanel from './RegisteredTextReplacePanel'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'

type SearchScope = 'chapter' | 'book'

interface Props {
  projectId: number
  chapters: Chapter[]
  outlineNodes: OutlineNode[]
  selectedOutlineNodeId: number | null
  onSelectOutlineNode: (outlineNodeId: number) => void
  onClose?: () => void
  initialScope?: SearchScope
  worldGroupId?: number | null
}

function formatTime(ts: number): string {
  const date = new Date(ts)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export default function FindReplacePanel({
  projectId,
  chapters,
  outlineNodes,
  selectedOutlineNodeId,
  onSelectOutlineNode,
  onClose,
  initialScope = 'chapter',
  worldGroupId = null,
}: Props) {
  const { lang: editorDisplayLocale } = useTranslation()

  const dialog = useDialog()
  const toast = useToast()
  const loadChapters = useChapterStore(state => state.loadAll)
  const { createSnapshot } = useBackupStore()
  const characters = useCharacterStore(state => state.characters)
  const queryInputRef = useRef<HTMLInputElement | null>(null)

  const [scope, setScope] = useState<SearchScope>(initialScope)
  const [query, setQuery] = useState('')
  const [replacement, setReplacement] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [useRegex, setUseRegex] = useState(false)
  const [selected, setSelected] = useState<{ chapterId: number; occurrenceIndex: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [undoPatch, setUndoPatch] = useState<(FindReplaceUndoPatch & { displayTime: string }) | null>(null)
  const [panelMode, setPanelMode] = useState<'text' | 'entity' | 'settings'>('text')

  useEffect(() => {
    queryInputRef.current?.focus()
  }, [])

  const protectedTerms = useMemo(() => {
    const names = characters
      .filter(character => character.projectId === projectId)
      .map(character => character.name.trim())
      .filter(Boolean)
    return Array.from(new Set(names))
  }, [characters, projectId])

  const searchOptions: FindReplaceOptions = useMemo(() => ({
    query,
    caseSensitive,
    wholeWord,
    useRegex,
    protectedTerms,
  }), [query, caseSensitive, wholeWord, useRegex, protectedTerms])

  const targets = useMemo(() => {
    const all = buildChapterSearchTargets(chapters, outlineNodes)
    if (scope === 'book') return all
    return all.filter(target => target.outlineNodeId === selectedOutlineNodeId)
  }, [chapters, outlineNodes, scope, selectedOutlineNodeId])

  const matches = useMemo(() => {
    if (!query.trim()) return []
    try {
      return targets
        .map(target => findChapterMatches(target, searchOptions))
        .filter((item): item is ChapterMatchPreview => !!item)
    } catch (error) {
      return [{ chapterId: -1, outlineNodeId: -1, title: editorUiTextV1(editorDisplayLocale, 'FindReplacePanel_50e356b7'), count: 0, occurrences: [{
        occurrenceIndex: 0,
        matchText: '',
        snippet: error instanceof Error ? editorFailureTextV1(editorDisplayLocale, error) : String(error),
      }] }]
    }
  }, [query, searchOptions, targets, editorDisplayLocale])

  const totalMatches = matches.reduce((sum, item) => sum + item.count, 0)
  const affectedChapters = matches.filter(match => match.chapterId > 0).length
  const flatOccurrences = matches
    .filter(match => match.chapterId > 0 && match.count > 0)
    .flatMap(match => match.occurrences.map(occurrence => ({
      chapterId: match.chapterId,
      outlineNodeId: match.outlineNodeId,
      occurrenceIndex: occurrence.occurrenceIndex,
    })))
  const activeSelected = selected && matches.some(match =>
    match.chapterId === selected.chapterId
    && match.occurrences.some(occurrence => occurrence.occurrenceIndex === selected.occurrenceIndex),
  )
    ? selected
    : null
  const selectedChapterMatch = activeSelected
    ? matches.find(match => match.chapterId === activeSelected.chapterId)
    : null
  const activeFlatIndex = activeSelected
    ? flatOccurrences.findIndex(item =>
      item.chapterId === activeSelected.chapterId
      && item.occurrenceIndex === activeSelected.occurrenceIndex,
    )
    : -1

  const selectFlatOccurrence = (offset: -1 | 1) => {
    if (!flatOccurrences.length) return
    const base = activeFlatIndex >= 0 ? activeFlatIndex : (offset > 0 ? -1 : 0)
    const nextIndex = (base + offset + flatOccurrences.length) % flatOccurrences.length
    const next = flatOccurrences[nextIndex]
    setSelected({ chapterId: next.chapterId, occurrenceIndex: next.occurrenceIndex })
    if (next.outlineNodeId > 0) onSelectOutlineNode(next.outlineNodeId)
  }

  const applyReplace = async (mode: ReplaceMode) => {
    const ownedRequestLocale = getLang()

    if (!query.trim()) {
      toast.error(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_f2542a1a'), getLang))
      return
    }
    if (!totalMatches) {
      toast.info(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_68a0270e'), getLang))
      return
    }

    const selectedChapterId = activeSelected?.chapterId ?? matches[0]?.chapterId
    const chaptersToReplace = mode === 'book'
      ? targets
      : mode === 'chapter'
        ? targets.filter(target => target.id === selectedChapterId || (selectedChapterId == null && target.outlineNodeId === selectedOutlineNodeId))
        : targets.filter(target => target.id === selectedChapterId)

    if (!chaptersToReplace.length) {
      toast.error(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_3c7c57ed'), getLang))
      return
    }

    const plan = countPlannedReplacements(chaptersToReplace, searchOptions, mode)

    const ok = await dialog.confirm({
      title: editorDialogNoticeV1(editorNoticeV1('FindReplacePanel_647b5676'), getLang),
      message: editorDialogNoticeV1(editorJoinNoticeV1([
        editorNoticeV1('FindReplacePanel_9d5e7aca', { p0: String(plan.count), p1: String(plan.affectedChapters) }),
        editorNoticeV1('FindReplacePanel_780dd602'),
        editorNoticeV1('FindReplacePanel_f6031c1d'),
      ], '\n'), getLang),
      confirmText: editorDialogNoticeV1(editorNoticeV1('FindReplacePanel_8ba8f88e'), getLang),
      cancelText: editorDialogNoticeV1(editorNoticeV1('ChapterEditorToolbar_2cd0f3be'), getLang),
      tone: mode === 'book' ? 'danger' : 'info',
    })
    if (!ok) return

    setBusy(true)
    try {
      await flushPendingEditsV1()
      const displayTime = formatTime(Date.now())
      const result = await executeFindReplace({
        mode,
        targets: chaptersToReplace,
        chapters,
        options: { ...searchOptions, replacement },
        projectId,
        selected: activeSelected,
        createSnapshot,
        label: editorUiTextV1(ownedRequestLocale, 'FindReplacePanel_9851f863', { p0: displayTime }),
      })

      setUndoPatch({ ...result.undoPatch, displayTime })
      setSelected(null)
      toast.success(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_3c876d44', { p0: String(result.replaced) }), getLang))
      await loadChapters(projectId).catch(() => toast.error(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_426867f1'), getLang)))
    } catch (error) {
      toast.error(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_e401ad7e', { p0: error instanceof Error ? editorFailureNoticeV1(error) : String(error) }), getLang))
    } finally {
      setBusy(false)
    }
  }

  const handleUndo = async () => {


    if (!undoPatch) return
    const ok = await dialog.confirm({
      title: editorDialogNoticeV1(editorNoticeV1('FindReplacePanel_56d26fb4'), getLang),
      message: () => {
        const locale = getLang()
        const label = editorUiTextV1(locale, 'FindReplacePanel_9851f863', { p0: undoPatch.displayTime })
        const snapshotId = undoPatch.receipt.snapshotId
        const copy = getProjectCopy(locale)
        const snapshot = copy.text('/source_f5f5223f1623e0a2e07d7d0d', { p0: label, p1: snapshotId })
        return editorUiTextV1(locale, 'FindReplacePanel_8b13c88e', { p0: undoPatch.chapters.length, p1: snapshot })
      },
      confirmText: editorDialogNoticeV1(editorNoticeV1('FindReplacePanel_926a50b9'), getLang),
      cancelText: editorDialogNoticeV1(editorNoticeV1('ChapterEditorToolbar_2cd0f3be'), getLang),
      tone: 'danger',
    })
    if (!ok) return
    setBusy(true)
    try {
      await flushPendingEditsV1()
      await undoFindReplace(undoPatch)
      await loadChapters(projectId)
      setUndoPatch(null)
      toast.success(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_715ab284'), getLang))
    } catch (error) {
      toast.error(editorToastNoticeV1(editorNoticeV1('FindReplacePanel_7bbc5a26', { p0: error instanceof Error ? editorFailureNoticeV1(error) : String(error) }), getLang))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-xl border border-border bg-bg-surface shadow-theme-sm">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <p className="text-sm font-medium text-text-primary">
            {panelMode === 'text' ? editorUiTextV1(getLang(), 'FindReplacePanel_6c8970c3') : panelMode === 'entity' ? editorUiTextV1(getLang(), 'FindReplacePanel_c232f220') : editorUiTextV1(getLang(), 'FindReplacePanel_cb24fbf4')}
          </p>
          <p className="text-[11px] text-text-muted">
            {panelMode === 'text'
              ? editorUiTextV1(getLang(), 'FindReplacePanel_4959ad34')
              : editorUiTextV1(getLang(), 'FindReplacePanel_957644b8')}
          </p>
        </div>
        {onClose && <button onClick={onClose} className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary" aria-label={editorUiTextV1(getLang(), 'FindReplacePanel_edbac2c6')} disabled={busy}>
          <X className="h-4 w-4" />
        </button>}
      </div>

      <div className="flex gap-1 border-b border-border px-4 pt-2">
        <button
          disabled={busy} onClick={() => setPanelMode('text')}
          className={`rounded-t-md px-3 py-1.5 text-xs ${
            panelMode === 'text' ? 'bg-accent/10 text-accent' : 'text-text-muted hover:text-text-primary'
          }`}
        >
          {editorUiTextV1(getLang(), 'FindReplacePanel_6e794874')}</button>
        <button
          disabled={busy} onClick={() => setPanelMode('entity')}
          className={`rounded-t-md px-3 py-1.5 text-xs ${
            panelMode === 'entity' ? 'bg-accent/10 text-accent' : 'text-text-muted hover:text-text-primary'
          }`}
        >
          {editorUiTextV1(getLang(), 'FindReplacePanel_c232f220')}</button>
        <button disabled={busy} onClick={() => setPanelMode('settings')} className={`rounded-t-md px-3 py-1.5 text-xs ${panelMode === 'settings' ? 'bg-accent/10 text-accent' : 'text-text-muted'}`}>{editorUiTextV1(getLang(), 'FindReplacePanel_4dfef427')}</button>
      </div>

      {panelMode === 'settings' ? <RegisteredTextReplacePanel key={`${projectId}:${worldGroupId}`} projectId={projectId} worldGroupId={worldGroupId} onEntityRename={() => setPanelMode('entity')} /> : panelMode === 'entity' ? (
        <EntityRenamePanel projectId={projectId} onSelectOutlineNode={onSelectOutlineNode} />
      ) : (
      <div className="grid gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="space-y-3">
          <div className="grid gap-2 md:grid-cols-2">
            <label className="space-y-1">
              <span className="text-[11px] text-text-muted">{editorUiTextV1(getLang(), 'FindReplacePanel_3003318e')}</span>
              <input
                ref={queryInputRef}
                value={query}
                onChange={event => { setQuery(event.target.value); setSelected(null) }}
                placeholder={editorUiTextV1(getLang(), 'FindReplacePanel_4152c6e2')}
                className="w-full rounded-md border border-border bg-bg-base px-3 py-2 text-sm text-text-primary outline-none focus:border-accent"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-text-muted">{editorUiTextV1(getLang(), 'FindReplacePanel_7d37f059')}</span>
              <input
                value={replacement}
                onChange={event => setReplacement(event.target.value)}
                placeholder={editorUiTextV1(getLang(), 'FindReplacePanel_9d2d59dc')}
                className="w-full rounded-md border border-border bg-bg-base px-3 py-2 text-sm text-text-primary outline-none focus:border-accent"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-base px-2 py-1 text-text-secondary">
              <input type="radio" checked={scope === 'chapter'} onChange={() => { setScope('chapter'); setSelected(null) }} />
              {editorUiTextV1(getLang(), 'FindReplacePanel_c56b1354')}</label>
            <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-base px-2 py-1 text-text-secondary">
              <input type="radio" checked={scope === 'book'} onChange={() => { setScope('book'); setSelected(null) }} />
              {editorUiTextV1(getLang(), 'FindReplacePanel_51afffdd')}</label>
            <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-base px-2 py-1 text-text-secondary">
              <input type="checkbox" checked={wholeWord} onChange={event => { setWholeWord(event.target.checked); setSelected(null) }} />
              {editorUiTextV1(getLang(), 'FindReplacePanel_9e51de68')}</label>
            <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-base px-2 py-1 text-text-secondary">
              <input type="checkbox" checked={caseSensitive} onChange={event => { setCaseSensitive(event.target.checked); setSelected(null) }} />
              {editorUiTextV1(getLang(), 'FindReplacePanel_ff14d802')}</label>
            <label className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-base px-2 py-1 text-text-secondary">
              <input type="checkbox" checked={useRegex} onChange={event => { setUseRegex(event.target.checked); setSelected(null) }} />
              {editorUiTextV1(getLang(), 'FindReplacePanel_75b304aa')}</label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => void applyReplace('one')}
              disabled={busy || !totalMatches}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50"
            >
              <Replace className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'FindReplacePanel_51ccc67f')}</button>
            <button
              onClick={() => void applyReplace('chapter')}
              disabled={busy || !totalMatches}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-elevated px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary disabled:opacity-50"
            >
              <Replace className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'FindReplacePanel_7a1bcac4')}</button>
            <button
              onClick={() => void applyReplace('book')}
              disabled={busy || !totalMatches}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-white hover:bg-accent-hover disabled:opacity-50"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'FindReplacePanel_6b8181bc')}</button>
            {undoPatch && (
              <button
                onClick={() => void handleUndo()}
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-md border border-warning/40 bg-warning/10 px-3 py-1.5 text-xs text-warning hover:bg-warning/20 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'FindReplacePanel_a67f5bc6')}</button>
            )}
          </div>
        </div>

        <aside className="rounded-lg border border-border bg-bg-base p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary">
              <Search className="h-3.5 w-3.5" /> {editorUiTextV1(getLang(), 'FindReplacePanel_393df9bb')}</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => selectFlatOccurrence(-1)}
                disabled={!flatOccurrences.length}
                className="rounded border border-border bg-bg-surface p-1 text-text-muted hover:text-text-primary disabled:opacity-40"
                title={editorUiTextV1(getLang(), 'FindReplacePanel_b7e4aa2f')}
                aria-label={editorUiTextV1(getLang(), 'FindReplacePanel_2954af4f')}
              >
                <ChevronLeft className="h-3 w-3" />
              </button>
              <button
                onClick={() => selectFlatOccurrence(1)}
                disabled={!flatOccurrences.length}
                className="rounded border border-border bg-bg-surface p-1 text-text-muted hover:text-text-primary disabled:opacity-40"
                title={editorUiTextV1(getLang(), 'FindReplacePanel_72ac8841')}
                aria-label={editorUiTextV1(getLang(), 'FindReplacePanel_f998c74a')}
              >
                <ChevronRight className="h-3 w-3" />
              </button>
              <span className="text-[11px] text-text-muted">{totalMatches} {editorUiTextV1(getLang(), 'FindReplacePanel_ec8ba123')} {affectedChapters} {editorUiTextV1(getLang(), 'ChapterEditorToolbar_7b5a5d75')}</span>
            </div>
          </div>
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {!query.trim() && <p className="py-8 text-center text-xs text-text-muted">{editorUiTextV1(getLang(), 'FindReplacePanel_481a51c2')}</p>}
            {query.trim() && !totalMatches && <p className="py-8 text-center text-xs text-text-muted">{editorUiTextV1(getLang(), 'FindReplacePanel_a47d4866')}</p>}
            {matches.map(match => (
              <div key={match.chapterId} className="space-y-1">
                <button
                  onClick={() => {
                    if (match.outlineNodeId > 0) onSelectOutlineNode(match.outlineNodeId)
                  }}
                  className="w-full truncate text-left text-[11px] font-medium text-accent hover:underline"
                >
                  {chapterMatchTitle(match, editorDisplayLocale)} · {match.count} {editorUiTextV1(getLang(), 'FindReplacePanel_34ee554a')}</button>
                {match.occurrences.slice(0, 5).map(occurrence => {
                  const active = activeSelected?.chapterId === match.chapterId && activeSelected.occurrenceIndex === occurrence.occurrenceIndex
                  return (
                    <button
                      key={occurrence.occurrenceIndex}
                      onClick={() => {
                        setSelected({ chapterId: match.chapterId, occurrenceIndex: occurrence.occurrenceIndex })
                        if (match.outlineNodeId > 0) onSelectOutlineNode(match.outlineNodeId)
                      }}
                      className={`w-full rounded border px-2 py-1.5 text-left text-[11px] leading-4 ${
                        active
                          ? 'border-accent/50 bg-accent/10 text-text-primary'
                          : 'border-border bg-bg-surface text-text-muted hover:text-text-secondary'
                      }`}
                    >
                      {occurrence.snippet || occurrence.matchText || editorUiTextV1(getLang(), 'FindReplacePanel_393df9bb')}
                    </button>
                  )
                })}
                {match.occurrences.length > 5 && (
                  <p className="text-[10px] text-text-muted">{editorUiTextV1(getLang(), 'FindReplacePanel_268ec690')}{match.occurrences.length - 5} {editorUiTextV1(getLang(), 'FindReplacePanel_808a9aea')}</p>
                )}
              </div>
            ))}
          </div>
          {selectedChapterMatch && (
            <p className="mt-2 border-t border-border pt-2 text-[10px] text-text-muted">
              {editorUiTextV1(getLang(), 'FindReplacePanel_4db077f2')}{chapterMatchTitle(selectedChapterMatch, editorDisplayLocale)} {editorUiTextV1(getLang(), 'FindReplacePanel_af50a0fe')}{(activeSelected?.occurrenceIndex ?? 0) + 1} {editorUiTextV1(getLang(), 'FindReplacePanel_34ee554a')}</p>
          )}
        </aside>
      </div>
      )}
    </div>
  )
}
