import { useTranslation } from '../../i18n'
import { displayWorkInfo, formatWorkInfoDate, getWorkGenreOptions, WorkInfoError, workInfoFailureText, workInfoOriginalDiagnostic, type WorkInfoFailure, type WorkInfoKey } from '../../i18n/work-info'
import { formatNumber } from '../../i18n/format'
import { CTextarea } from '../shared/CompositionInput'
import MarkdownDraftField from '../shared/MarkdownDraftField'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Save, X, ChevronDown } from 'lucide-react'
import { useProjectStore } from '../../stores/project'
import { useWorldGroupStore } from '../../stores/world-group'
import type { Project, WorkspaceScope } from '../../lib/types'
import { useActiveWork } from '../../hooks/useActiveWork'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { coordinatePendingEditV1, flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { WORK_INFO_WORD_TARGET, type WorkInfoFields } from '../../lib/authoring/work-info'
import { db } from '../../lib/db/schema'
import { communityClientConfig } from '../../lib/community-works/client'
import NovelSharePanel from '../community-works/NovelSharePanel'

interface ProjectInfoPanelProps {
  project: Project
  onUpdate: (project: Project) => void
}

export default function ProjectInfoPanel({ project, onUpdate }: ProjectInfoPanelProps) {
  const { lang, t: core } = useTranslation()
  const text = (key: WorkInfoKey, params?: import('../../i18n/types').MessageParams) => displayWorkInfo(lang, key, params)
  const genreOptions = useMemo(() => getWorkGenreOptions(lang), [lang])
  const genreGroups = useMemo(() => Array.from(genreOptions.reduce((map, option) => {
    if (!map.has(option.group)) map.set(option.group, [])
    map.get(option.group)!.push(option)
    return map
  }, new Map<string, typeof genreOptions>())), [genreOptions])
  const { updateActiveWork } = useProjectStore()
  const activeWork = useActiveWork(project)
  const [form, setForm] = useState<WorkInfoFields>({
    title: '',
    genres: [],
    description: '',
    targetWordCount: 500_000,
  })
  const [formOwner, setFormOwner] = useState<{ scope: WorkspaceScope; title: string; code: string } | null>(null)
  const formOwnerRef = useRef<typeof formOwner>(null)
  const lastSavedRef = useRef<{ scope: WorkspaceScope; fields: typeof form; updatedAt: number } | null>(null)
  const [confirmedForm, setConfirmedForm] = useState<typeof form | null>(null)
  const [saving, setSaving] = useState(false)
  const [composing, setComposing] = useState(false)
  const composingRef = useRef(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<WorkInfoFailure | null>(null)
  const [modeSaving, setModeSaving] = useState(false)
  const [modeError, setModeError] = useState<WorkInfoFailure | null>(null)
  const [showCommunityShare, setShowCommunityShare] = useState(false)
  const modeBusy = useRef(false)
  const projectIdRef = useRef(project.id)
  projectIdRef.current = project.id
  const dirtyRef = useRef(false)
  const formRef = useRef(form)
  const pendingCount = useRef(0)
  const saveInFlight = useRef<{ snapshot: typeof form; promise: Promise<void> } | null>(null)
  useBeforeUnload(dirty || saving || composing)
  const changeForm = (next: typeof form) => {
    formRef.current = next
    dirtyRef.current = true
    setDirty(true)
    setConfirmedForm(null)
    setError(null)
    setForm(next)
  }
  const [showGenreDropdown, setShowGenreDropdown] = useState(false)

  useEffect(() => {
    if (!project.id || !activeWork?.id || !activeWork.worldId || activeWork.id !== project.activeWorkId || dirtyRef.current) return
    const saved = lastSavedRef.current
    if (saved?.scope.projectId === project.id && saved.scope.workId === activeWork.id
      && (activeWork.updatedAt ?? 0) <= saved.updatedAt
      && JSON.stringify([activeWork.title, activeWork.description, activeWork.genres, activeWork.targetWordCount])
        !== JSON.stringify([saved.fields.title, saved.fields.description, saved.fields.genres, saved.fields.targetWordCount])) return
    const next = {
      title: activeWork.title,
      genres: [...activeWork.genres],
      description: activeWork.description,
      targetWordCount: activeWork.targetWordCount,
    }
    const owner = { scope: { projectId: project.id, worldId: activeWork.worldId, workId: activeWork.id }, title: activeWork.title, code: activeWork.code }
    formOwnerRef.current = owner
    setFormOwner(owner)
    formRef.current = next
    setForm(next)
    // useActiveWork supplies a scoped IndexedDB liveQuery result, not an
    // optimistic store echo. Editing invalidates this exact displayed snapshot.
    setConfirmedForm(next)
  }, [activeWork, project.activeWorkId, project.id, dirty])

  const handleSave = useCallback(async () => {
    if (composingRef.current) throw new WorkInfoError('errorCompositionPending')
    if (!dirtyRef.current) return
    const owner = formOwnerRef.current
    if (!owner) {
      throw new WorkInfoError('errorWorkLoading')
    }
    const snapshot = formRef.current
    if (saveInFlight.current?.snapshot === snapshot) return saveInFlight.current.promise
    const operation = (async () => {
      pendingCount.current++
      setSaving(true)
      setError(null)
      try {
        const savedWork = await coordinatePendingEditV1({
          key: `work-info:${owner.scope.workId}`,
          persist: async () => {
            await updateActiveWork(owner.scope.projectId, snapshot, owner.scope)
            // Keep the readback within the original serialized write so a later
            // draft cannot overtake its evidence. Promise resolution alone is
            // not evidence that this exact form reached the original Work.
            const persisted = await db.works.get(owner.scope.workId)
            if (!persisted || persisted.id !== owner.scope.workId || persisted.projectId !== owner.scope.projectId
              || persisted.worldId !== owner.scope.worldId || persisted.code !== owner.code
              || persisted.title !== snapshot.title || persisted.description !== snapshot.description
              || persisted.targetWordCount !== snapshot.targetWordCount
              || JSON.stringify(persisted.genres) !== JSON.stringify(snapshot.genres)) {
              throw new WorkInfoError('errorSaveUnconfirmed')
            }
            return persisted
          },
        })
        lastSavedRef.current = { scope: owner.scope, fields: snapshot, updatedAt: savedWork.updatedAt }
        if (formRef.current === snapshot) {
          dirtyRef.current = false
          setDirty(false)
          setConfirmedForm(snapshot)
        }
      } catch (cause) {
        if (formRef.current === snapshot) setError({ cause, kind: 'save' })
        throw cause
      } finally {
        pendingCount.current--
        setSaving(pendingCount.current > 0)
      }
    })()
    const pending = { snapshot, promise: operation }
    saveInFlight.current = pending
    try { await operation }
    finally { if (saveInFlight.current === pending) saveInFlight.current = null }

  }, [updateActiveWork])

  useEffect(() => registerPendingDraftFlusherV1(handleSave), [handleSave])
  useEffect(() => {
    if (!dirty || composing) return
    const timer = setTimeout(() => { void handleSave().catch(() => undefined) }, 700)
    return () => clearTimeout(timer)
  }, [dirty, form, handleSave, composing])

  const toggleGenre = (value: string) => {
    const current = formRef.current
    changeForm({
      ...current,
      genres: current.genres.includes(value)
        ? current.genres.filter(g => g !== value)
        : [...current.genres, value],
    })
  }

  const getGenreLabels = (genres: string[]) => {
    if (!genres || genres.length === 0) return text('chooseGenres')
    return genres
      .slice(0, 3)
      .map(v => genreOptions.find(o => o.value === v)?.label ?? v)
      .join(' · ') + (genres.length > 3 ? ` +${formatNumber(lang, genres.length - 3)}` : '')
  }

  const ownerIsActive = formOwner?.scope.projectId === project.id && formOwner?.scope.workId === project.activeWorkId
    && formOwner?.scope.workId === activeWork?.id && formOwner?.scope.worldId === activeWork?.worldId
  const saveStatus = composing ? 'dirty' : error ? 'failed' : saving ? 'saving' : dirty ? 'dirty'
    : ownerIsActive && confirmedForm === form ? 'saved' : 'unconfirmed'

  const toggleMultiWorld = async () => {
    const owner = formOwnerRef.current
    if (!owner || modeBusy.current || owner.scope.projectId !== project.id) return
    const next = !project.enableMultiWorld
    modeBusy.current = true; setModeSaving(true); setModeError(null)
    try {
      await flushPendingEditsV1()
      if (next) {
        if (!await useWorldGroupStore.getState().enableMultiWorld(owner.scope)) return
      } else await useWorldGroupStore.getState().disableMultiWorld(owner.scope)
      if (projectIdRef.current === owner.scope.projectId) {
        const latest = await db.projects.get(owner.scope.projectId)
        if (latest) onUpdate(latest)
      }
    } catch (cause) {
      if (projectIdRef.current === owner.scope.projectId) setModeError({ cause, kind: 'mode' })
    } finally { modeBusy.current = false; setModeSaving(false) }
  }

  return (
    <div className="max-w-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h2 className="text-xl font-bold text-text-primary">{text('heading')}</h2>
        <button
          onClick={() => { void handleSave().catch(() => undefined) }}
          disabled={saving || composing || !formOwner}
          className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-50 transition-colors text-sm font-medium"
        >
          <Save className="w-4 h-4" />
          {text(saving ? 'savingButton' : 'save')}
        </button>
      </div>

      <p role={error ? 'alert' : 'status'} data-work-info-save-status={saveStatus}
        title={text('saveStatusHelp')}
        className={`mb-4 min-h-4 text-xs ${error ? 'text-error' : 'text-text-muted'}`}>
        {composing ? text('composingStatus') : error ? text('unsaved', { detail: workInfoFailureText(lang, error) }) : saving ? text('savingStatus') : dirty ? text('dirtyStatus') : text(saveStatus === 'saved' ? 'savedLocalStatus' : 'readingSaveStatus')}
      </p>

      {error && workInfoOriginalDiagnostic(error.cause) && <details className="mb-3 text-xs"><summary>{core('startup.diagnostics')}</summary><pre className="whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{workInfoOriginalDiagnostic(error.cause)}</pre></details>}

      {dirty && formOwner && !ownerIsActive && <p role="status" className="mb-3 text-xs text-warning">{text('ownerRetained', { title: formOwner.title })}</p>}

      <fieldset disabled={!ownerIsActive || !activeWork || activeWork.id !== project.activeWorkId} className="space-y-5"
        onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }}
        onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }}>
        <div>
          <label className="block text-sm text-text-secondary mb-1.5">{text('titleLabel')}</label>
          <input
            aria-label={text('titleLabel')}
            type="text"
            value={form.title}
            onChange={(e) => changeForm({ ...formRef.current, title: e.target.value })}
            className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent transition-colors"
          />
        </div>

        <div>
          <label className="block text-sm text-text-secondary mb-1.5">
            {text('genresLabel')}
            {form.genres.length > 0 && <span className="ml-1.5 text-accent text-xs">{text('selectedCount', { count: form.genres.length })}</span>}
          </label>
          {/* 已选标签 */}
          {form.genres.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {form.genres.map(g => {
                const opt = genreOptions.find(o => o.value === g)
                return (
                  <span key={g} className="flex max-w-full min-w-0 items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
                    <span className="min-w-0 break-words">{opt?.label ?? g}</span>
                    <button type="button" aria-label={text('removeGenre', { name: opt?.label ?? g })} onClick={() => toggleGenre(g)} className="shrink-0 hover:text-error"><X className="w-2.5 h-2.5" /></button>
                  </span>
                )
              })}
            </div>
          )}
          {/* 下拉选择 */}
          <div className="relative">
            <button
              type="button"
              aria-label={text('genrePicker')}
              aria-expanded={showGenreDropdown}
              onClick={() => setShowGenreDropdown(!showGenreDropdown)}
              className="w-full flex items-center justify-between px-3 py-2 bg-bg-base border border-border rounded-lg text-sm text-text-secondary hover:border-accent/50 focus:outline-none transition-colors"
            >
              <span>{getGenreLabels(form.genres)}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showGenreDropdown ? 'rotate-180' : ''}`} />
            </button>
            {showGenreDropdown && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-bg-surface border border-border rounded-lg shadow-lg z-30 max-h-64 overflow-y-auto">
                {genreGroups.map(([group, opts]) => (
                  <div key={group}>
                    <div className="px-3 py-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider bg-bg-elevated border-b border-border/50">
                      {opts[0]!.groupLabel}
                    </div>
                    <div className="flex flex-wrap gap-1 p-2">
                      {opts.map(opt => (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={form.genres.includes(opt.value)}
                          onClick={() => toggleGenre(opt.value)}
                          className={`max-w-full break-words text-left text-xs px-2 py-1 rounded transition-colors ${
                            form.genres.includes(opt.value)
                              ? 'bg-accent text-white'
                              : 'bg-bg-base text-text-secondary hover:bg-bg-hover'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-sm text-text-secondary mb-1.5">{text('descriptionLabel')}</label>
          <MarkdownDraftField emptyEditLabel={import.meta.env.MODE === 'android' && project.workspacePurpose === 'independent-work' && activeWork?.kind === 'novel' ? text('workDescriptionLabel') : undefined} key={formOwner?.scope.workId ?? 'loading'} labelKey="workDescription" value={form.description} sourceScope={formOwner?.scope ?? null}
            disabled={!ownerIsActive || !activeWork || activeWork.id !== project.activeWorkId} onCommit={handleSave}>
          <CTextarea
            aria-label={text('workDescriptionLabel')}
            value={form.description}
            onChange={(e) => changeForm({ ...formRef.current, description: e.target.value })}
            rows={4}
            className="w-full px-3 py-2 bg-bg-base border border-border rounded-lg text-text-primary focus:outline-none focus:border-accent transition-colors resize-none"
          />
          </MarkdownDraftField>
        </div>

        <div>
          <label className="block text-sm text-text-secondary mb-1.5">
            {text('targetCount', { count: form.targetWordCount, value: lang === 'zh-CN' ? (form.targetWordCount / 10000).toFixed(0) : formatNumber(lang, form.targetWordCount) })}
          </label>
          <input
            aria-label={text('targetLabel')}
            type="range"
            {...WORK_INFO_WORD_TARGET}
            value={form.targetWordCount}
            onChange={(e) => changeForm({ ...formRef.current, targetWordCount: Number(e.target.value) })}
            className="w-full accent-accent"
          />
        </div>

        {/* 多世界开关 */}
        <div className="p-4 bg-bg-surface border border-border rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-medium text-text-primary">
                🌐 {text('multiWorldTitle')}
              </div>
              <p className="text-xs text-text-muted mt-0.5">
                {text('multiWorldHelp')}
              </p>
            </div>
            <button
              aria-label={text('multiWorldTitle')}
              aria-pressed={project.enableMultiWorld === true}
              disabled={modeSaving}
              onClick={() => { void toggleMultiWorld() }}
              className={`relative w-10 h-5 rounded-full transition-colors shrink-0 ml-4 ${
                project.enableMultiWorld ? 'bg-accent' : 'bg-border'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  project.enableMultiWorld ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          {modeSaving && <p role="status" className="mt-2 text-xs text-text-muted">{text('modeSaving')}</p>}
          {modeError && <p role="alert" className="mt-2 text-xs text-error">{text('modeUnsaved', { detail: workInfoFailureText(lang, modeError) })}</p>}
          {modeError && workInfoOriginalDiagnostic(modeError.cause) && <details className="mt-1 text-xs"><summary>{core('startup.diagnostics')}</summary><pre className="whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{workInfoOriginalDiagnostic(modeError.cause)}</pre></details>}
        </div>

        <div className="pt-4 border-t border-border">
          <p className="text-text-muted text-xs">
            {text('createdAt', { date: formatWorkInfoDate(lang, project.createdAt) })} ·
            {text('updatedAt', { date: formatWorkInfoDate(lang, project.updatedAt) })}
          </p>
        </div>
      </fieldset>
      {communityClientConfig() && activeWork?.kind === 'novel' && activeWork.worldId && project.id && activeWork.id && <>
        <div className="mt-6 pt-5 border-t border-border">
          <button type="button" className="px-4 py-2 bg-accent text-white rounded-lg text-sm" onClick={() => {
            void flushPendingEditsV1().then(() => setShowCommunityShare(true))
              .catch(cause => setError({ cause, kind: 'share' }))
          }}>{text('share')}</button>
        </div>
        {showCommunityShare && <NovelSharePanel key={`${project.id}:${activeWork.id}`}
          scope={{ projectId: project.id, worldId: activeWork.worldId, workId: activeWork.id }}
          onClose={() => setShowCommunityShare(false)} />}
      </>}
    </div>
  )
}
