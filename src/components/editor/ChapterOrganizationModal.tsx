import { editorNoticeV1, editorFailureNoticeV1 } from '../../i18n/editor-ui'
import { editorUiStateTextV1, type EditorUiStateV1 } from '../../i18n/editor-ui'
import { editorUiTextV1, EditorUiErrorV1 } from '../../i18n/editor-ui'
import type { LangCode } from '../../i18n/catalog'
import { getLang, useTranslation } from '../../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Check, Database, Loader2, RefreshCw, Sparkles, X } from 'lucide-react'
import type { ChapterOrganizationDomain, ChapterOrganizationRun, ChapterOrganizationSelection } from '../../lib/agent/chapter-organization'
import { readChapterOrganizationSelectionV1 } from '../../lib/agent/chapter-organization-selection'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { acknowledgePendingEditFailureV1, capturePendingEditFailureV1, registerPendingDraftFlusherV1, type PendingEditFailureTokenV1 } from '../../lib/authoring/pending-edit-coordinator'

interface Props {
  run: ChapterOrganizationRun
  current: boolean
  busy: boolean
  error: string
  onSelectionChange: (selection: ChapterOrganizationSelection) => Promise<ChapterOrganizationRun>
  onApply: (selection: ChapterOrganizationSelection) => void
  onRerun: () => void
  onClose: () => void
}

const DOMAIN_META = (ownedLocale: LangCode): Record<ChapterOrganizationDomain, { label: string; description: string }> => ({
  state: { label: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_80691a81'), description: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_fab862df') },
  facts: { label: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_ecd67dc0'), description: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_114d2dff') },
  inventory: { label: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_c782fbc1'), description: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_6b5aafb2') },
  timeline: { label: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_3b2c3e4a'), description: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_7aaad359') },
  relations: { label: editorUiTextV1(ownedLocale, 'CoordinationView_302e27a6'), description: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_ef4d39f6') },
  foreshadows: { label: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_d25a7f19'), description: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_93111e56') },
  storyline: { label: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_e3efd04f'), description: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_cb58ed3e') },
})

const STATUS_LABEL = (ownedLocale: LangCode) => ({
  pending: editorUiTextV1(ownedLocale, 'ChapterEditorToolbar_a8b0bd9c'),
  adopted: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_fe406e82'),
  failed: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_f11e4f82'),
  skipped: editorUiTextV1(ownedLocale, 'ChapterOrganizationModal_71e95b28'),
} as const)

function selectedSet(selection: ChapterOrganizationSelection, key: keyof ChapterOrganizationSelection) {
  return new Set(selection[key] ?? [])
}

export default function ChapterOrganizationModal({
  run,
  current,
  busy,
  error,
  onApply,
  onSelectionChange,
  onRerun,
  onClose,
}: Props) {
  useTranslation()

  const { candidate } = run
  const initial = readChapterOrganizationSelectionV1(candidate)
  const [selection, setSelection] = useState(initial.selection)
  const [selectionErrorNotice, setSelectionError] = useState<EditorUiStateV1>(() => initial.cause ? editorFailureNoticeV1(initial.cause) : '')
  const selectionError = editorUiStateTextV1(getLang(), selectionErrorNotice)
  const [savingSelection, setSavingSelection] = useState(false)
  const selectionRef = useRef(selection)
  const dirtyRef = useRef(false)
  const errorRef = useRef<unknown>(initial.cause ?? null)
  const failureRef = useRef<PendingEditFailureTokenV1 | undefined>(undefined)
  const inFlightRef = useRef<Promise<void> | null>(null)
  useBeforeUnload(savingSelection || !!selectionError)
  useEffect(() => registerPendingDraftFlusherV1(() => {
    if (inFlightRef.current) return inFlightRef.current
    if (errorRef.current) return Promise.reject(errorRef.current)
    if (dirtyRef.current) return Promise.reject(new EditorUiErrorV1('ChapterOrganizationModal_30756232'))
  }), [])
  useEffect(() => {
    if (dirtyRef.current || inFlightRef.current) return
    const read = readChapterOrganizationSelectionV1(candidate)
    selectionRef.current = read.selection; setSelection(read.selection)
    errorRef.current = read.cause ?? null
    setSelectionError(read.cause ? editorFailureNoticeV1(read.cause) : '')
  }, [candidate])

  const total = useMemo(() => Object.values(selection).reduce((sum, indexes) => sum + (indexes?.length ?? 0), 0), [selection])
  const allResolved = Object.values(candidate.domainStatus).every(status => status === 'adopted' || status === 'skipped')
  const selectionBlocked = savingSelection || !!selectionError
  const saveSelection = (next: ChapterOrganizationSelection): Promise<void> => {
    if (inFlightRef.current) return inFlightRef.current
    dirtyRef.current = true; setSavingSelection(true); setSelectionError(''); errorRef.current = null
    const operation = (async () => {


      try {
        await onSelectionChange(next)
        dirtyRef.current = false; failureRef.current = undefined
      } catch (error) {
        errorRef.current = error; failureRef.current = capturePendingEditFailureV1(error)
        setSelectionError(error instanceof Error ? editorFailureNoticeV1(error) : editorNoticeV1('ChapterOrganizationModal_fea80e1b'))
        throw error
      } finally { setSavingSelection(false) }
    })()
    inFlightRef.current = operation
    const clear = () => { if (inFlightRef.current === operation) inFlightRef.current = null }
    operation.then(clear, clear)
    return operation
  }
  const toggle = (key: keyof ChapterOrganizationSelection, index: number) => {
    if (inFlightRef.current || errorRef.current || busy) return
    const selected = selectedSet(selectionRef.current, key)
    if (selected.has(index)) selected.delete(index); else selected.add(index)
    const next = { ...selectionRef.current, [key]: [...selected].sort((a, b) => a - b) }
    selectionRef.current = next; setSelection(next)
    void saveSelection(next).catch(() => undefined)
  }
  const discardSelection = () => {
    if (inFlightRef.current) return
    try {
      if (failureRef.current) acknowledgePendingEditFailureV1({ token: failureRef.current, decision: 'abandon-command' })
      dirtyRef.current = false; onClose()
    } catch (error) { setSelectionError(error instanceof Error ? editorFailureNoticeV1(error) : editorNoticeV1('ChapterOrganizationModal_b89bdd47')) }
  }

  const renderSection = (input: {
    domain: ChapterOrganizationDomain
    key: keyof ChapterOrganizationSelection
    label?: string
    items: Array<{ title: string; detail: string; quote: string }>
  }) => {
    const status = candidate.domainStatus[input.domain]
    const selected = selectedSet(selection, input.key)
    return (
      <section className="rounded-xl border border-border bg-bg-base/60 overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-border/60 px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-text-primary">{input.label ?? DOMAIN_META(getLang())[input.domain].label}</h4>
              <span className="rounded-full bg-bg-elevated px-2 py-0.5 text-[10px] text-text-muted">
                {input.items.length} {editorUiTextV1(getLang(), 'ChapterEditor_f004f1d8')}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-text-muted">{DOMAIN_META(getLang())[input.domain].description}</p>
          </div>
          <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] ${
            status === 'adopted' ? 'bg-emerald-500/10 text-emerald-400'
              : status === 'failed' ? 'bg-red-500/10 text-red-400'
                : 'bg-amber-500/10 text-amber-300'
          }`}>
            {STATUS_LABEL(getLang())[status]}
          </span>
        </div>
        {candidate.domainErrors[input.domain] && (
          <p className="border-b border-red-500/20 bg-red-500/5 px-4 py-2 text-xs text-red-300">
            {candidate.domainErrors[input.domain]}
          </p>
        )}
        {input.items.length === 0 ? (
          <p className="px-4 py-3 text-xs text-text-muted">{editorUiTextV1(getLang(), 'ChapterOrganizationModal_f17cfca2')}</p>
        ) : (
          <div className="divide-y divide-border/50">
            {input.items.map((item, index) => (
              <label key={`${input.domain}-${index}`} className="flex cursor-pointer gap-3 px-4 py-3 hover:bg-bg-hover/40">
                <input
                  type="checkbox"
                  checked={selected.has(index)}
                  disabled={busy || selectionBlocked || !current || (status !== 'pending' && status !== 'failed')}
                  onChange={() => toggle(input.key, index)}
                  className="mt-1 accent-accent"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-text-primary">{item.title}</span>
                  {item.detail && <span className="mt-0.5 block text-xs text-text-secondary">{item.detail}</span>}
                  <span className="mt-1 block rounded bg-bg-elevated px-2 py-1 text-[11px] text-text-muted">
                    {editorUiTextV1(getLang(), 'ChapterOrganizationModal_ba887239')}{item.quote}”
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
      </section>
    )
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-bg-surface shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-text-primary">
              <Sparkles className="h-5 w-5 text-accent" />
              {editorUiTextV1(getLang(), 'ChapterOrganizationModal_a2a02a96')} {candidate.chapterTitle}
            </h3>
            <p className="mt-1 text-xs text-text-muted">
              {editorUiTextV1(getLang(), 'ChapterOrganizationModal_c8c52f20')}</p>
          </div>
          <button onClick={onClose} disabled={busy || selectionBlocked} aria-label={editorUiTextV1(getLang(), 'ChapterOrganizationModal_cf0ebb87')}
            className="rounded p-1 text-text-muted hover:bg-bg-hover hover:text-text-primary disabled:opacity-40">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {!current && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">{editorUiTextV1(getLang(), 'ChapterOrganizationModal_5cd42488')}</p>
                <p className="mt-0.5 text-xs text-amber-200/80">{editorUiTextV1(getLang(), 'ChapterOrganizationModal_f38f811b')}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 rounded-xl border border-border bg-bg-base p-3 text-xs text-text-secondary sm:grid-cols-4">
            <span>{editorUiTextV1(getLang(), 'ChapterOrganizationModal_5890c084')} {candidate.budget.usedTokens.toLocaleString(getLang())} / {candidate.budget.maxTokens.toLocaleString(getLang())} {editorUiTextV1(getLang(), 'editorTokenUnit')}</span>
            <span>{candidate.budget.calls} / {candidate.budget.maxCalls} {editorUiTextV1(getLang(), 'ChapterOrganizationModal_87417ab3')}</span>
            <span>{editorUiTextV1(getLang(), 'ChapterOrganizationModal_a00b9b1a')} {candidate.sourceTextHash.slice(0, 12)}…</span>
            {candidate.durable && (
              <span title={candidate.durable.contextManifestHash}>
                {editorUiTextV1(getLang(), 'editorRunPrefix')}{candidate.durable.runId} {editorUiTextV1(getLang(), 'editorDurableRecord')}</span>
            )}
          </div>

          {renderSection({
            domain: 'state',
            key: 'stateDiffs',
            items: candidate.stateDiffs.map(item => ({
              title: `${item.entityName} · ${item.field}`,
              detail: editorUiTextV1(getLang(), 'ChapterOrganizationModal_78d1994a', { p0: String(item.oldValue || editorUiTextV1(getLang(), 'ChapterOrganizationModal_fa8bc5e9')), p1: String(item.newValue) }),
              quote: item.sourceQuote,
            })),
          })}
          {renderSection({
            domain: 'facts',
            key: 'facts',
            items: candidate.facts.map(item => ({
              title: `${item.subjectName} · ${item.predicate}：${item.value}`,
              detail: item.objectName ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_74173447', { p0: String(item.objectName) }) : '',
              quote: item.sourceQuote,
            })),
          })}
          {renderSection({
            domain: 'inventory',
            key: 'inventoryEvents',
            items: candidate.inventoryEvents.map(item => ({
              title: editorUiTextV1(getLang(), 'ChapterOrganizationModal_6aa7e5f5', { p0: String(item.heldByName), p1: String(item.action === 'gain' ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_614b4305') : editorUiTextV1(getLang(), 'ChapterOrganizationModal_0214e714')), p2: String(item.itemName), p3: String(item.quantity) }),
              detail: item.note,
              quote: item.sourceQuote,
            })),
          })}
          {renderSection({
            domain: 'timeline',
            key: 'storyEvents',
            items: candidate.storyEvents.map(item => ({
              title: editorUiTextV1(getLang(), 'ChapterOrganizationModal_c901565f', { p0: String(item.title), p1: String(item.importance) }),
              detail: [item.storyTime, item.description].filter(Boolean).join(' · '),
              quote: item.sourceQuote,
            })),
          })}
          {renderSection({
            domain: 'relations',
            key: 'relations',
            items: candidate.relations.map(item => ({
              title: `${item.char1} ↔ ${item.char2} · ${item.label || item.type}`,
              detail: item.description,
              quote: item.sourceQuote,
            })),
          })}
          {renderSection({
            domain: 'foreshadows',
            key: 'foreshadowUpdates',
            items: candidate.foreshadowUpdates.map(item => ({
              title: `${item.name} · ${item.fromStatus} → ${item.toStatus}`,
              detail: item.note,
              quote: item.sourceQuote,
            })),
          })}
          {renderSection({
            domain: 'storyline',
            key: 'storylineProgress',
            label: editorUiTextV1(getLang(), 'ChapterOrganizationModal_7226993f'),
            items: (candidate.storyline?.progress ?? []).map(item => ({
              title: editorUiTextV1(getLang(), 'ChapterOrganizationModal_480ca6b5', { p0: String(item.arcId), p1: String(item.status) }),
              detail: [item.currentStageId ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_eca56636', { p0: String(item.currentStageId) }) : '', item.progressNote].filter(Boolean).join(' · '),
              quote: item.evidenceQuote,
            })),
          })}
          {renderSection({
            domain: 'storyline',
            key: 'storylineCrossings',
            label: editorUiTextV1(getLang(), 'ChapterOrganizationModal_828f476d'),
            items: (candidate.storyline?.crossings ?? []).map(item => ({
              title: editorUiTextV1(getLang(), 'ChapterOrganizationModal_688802be', { p0: String(item.arcIdA), p1: String(item.arcIdB) }),
              detail: item.note,
              quote: item.evidenceQuote,
            })),
          })}
          {renderSection({
            domain: 'storyline',
            key: 'newStoryArcs',
            label: editorUiTextV1(getLang(), 'ChapterOrganizationModal_4a2b9b9f'),
            items: (candidate.storyline?.newArcs ?? []).map(item => ({
              title: editorUiTextV1(getLang(), 'ChapterOrganizationModal_82c99526', { p0: String(item.arcType === 'main' ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_1818ae38') : editorUiTextV1(getLang(), 'ChapterOrganizationModal_245ef833')), p1: String(item.name) }),
              detail: item.description,
              quote: item.evidenceQuote,
            })),
          })}

          {selectionError && <div role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">
            <p>{selectionError}</p>
            <p className="mt-1 text-xs">{editorUiTextV1(getLang(), 'ChapterOrganizationModal_b1beb0c1')}</p>
            <div className="mt-2 flex gap-3">
              <button type="button" disabled={savingSelection} onClick={() => { void saveSelection(selectionRef.current).catch(() => undefined) }}>{initial.error && !dirtyRef.current ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_928140a2') : editorUiTextV1(getLang(), 'ChapterOrganizationModal_75cc23b4')}</button>
              <button type="button" disabled={savingSelection} onClick={discardSelection}>{editorUiTextV1(getLang(), 'ChapterOrganizationModal_f28557d9')}</button>
            </div>
          </div>}
          {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <Database className="h-4 w-4" />
            {savingSelection ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_34112797') : editorUiTextV1(getLang(), 'ChapterOrganizationModal_361167db')}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onRerun} disabled={busy || selectionBlocked}
              className="flex items-center gap-1.5 rounded-lg border border-border bg-bg-elevated px-3 py-2 text-sm text-text-secondary hover:text-text-primary disabled:opacity-40">
              <RefreshCw className="h-4 w-4" /> {editorUiTextV1(getLang(), 'ChapterOrganizationModal_5f451c71')}</button>
            <button onClick={() => onApply(selection)}
              disabled={busy || selectionBlocked || !current || allResolved}
              className="flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-40">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {busy ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_574ec751') : total === 0 ? editorUiTextV1(getLang(), 'ChapterOrganizationModal_4a932005') : editorUiTextV1(getLang(), 'ChapterOrganizationModal_21064d2b', { p0: String(total) })}
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
