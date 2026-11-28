import { getLang, useTranslation } from '../../i18n'
import { worldGroupTranslator, worldGroupFailure as failure, worldGroupNotice as notice, WorldGroupUiError, translateWorldGroup, type WorldGroupIssue } from '../../i18n/world-group'
import WorldGroupIssueMessage from './WorldGroupIssueMessage'
import { worldGroupTypeText, worldLinkTypeText, worldCandidateFieldText } from './world-group-presentation'
/**
 * 世界总览面板 — 管理多个世界组 + 世界关系
 */
import { useState, useEffect, useRef, useContext } from 'react'
import { db } from '../../lib/db/schema'
import { Plus, Trash2, GripVertical, ChevronRight, Sparkles, Loader2, Check, Pencil } from 'lucide-react'
import { useWorldGroupStore } from '../../stores/world-group'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  abandonWorldSuggestRunV1,
  adoptWorldSuggestCandidateV1,
  generateWorldSuggestCandidateV1,
  readPendingWorldSuggestCandidateV1,
  readRecoverableWorldSuggestRunV1,
  rejectWorldSuggestCandidateV1,
  type WorldSuggestCandidateV1,
} from '../../lib/agent/run/world-suggest-durable'
import { isPortableResourceUidV1 } from '../../lib/context-gateway/resource-uid'
import { AuthorRecordSaveScopeV1 } from '../shared/AuthorRecordSaveScope'
import { LocalSaveStatus } from '../shared/InlineEdit'
import { CInput, CTextarea } from '../shared/CompositionInput'
import ScopedWorldAuthoringBoundary from './ScopedWorldAuthoringBoundary'
import { acknowledgePendingEditFailureV1, capturePendingEditFailureV1, type PendingEditFailureTokenV1, flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { assertRecordInScope, resolveScopeLike } from '../../lib/workspace/scope'
import { WORLD_LINK_TYPE_LABELS } from '../../lib/types/world-group'
import type { Project, WorkspaceScope, WorldGroup, WorldGroupType, WorldGroupLinkType, WorldGroupLink } from '../../lib/types'
import WorldGroupDetail from './WorldGroupDetail'
import { WORLD_SUGGEST_FIELDS_V1 } from '../../lib/ai/world-group-ai'
import { FIELD_BY_TARGET } from '../../lib/registry/field-registry'
import WorldRelationGraph from './WorldRelationGraph'

interface Props {
  project: Project
}


interface WorldLinkFormState {
  from: number | ''
  to: number | ''
  type: WorldGroupLinkType
  name: string
  description: string
  bidirectional: boolean
}

const EMPTY_LINK_FORM: WorldLinkFormState = {
  from: '', to: '', type: 'portal', name: '', description: '', bidirectional: false,
}

function linkFormFromRecord(link: WorldGroupLink): WorldLinkFormState {
  return { from: link.fromGroupId, to: link.toGroupId, type: link.linkType, name: link.name ?? '', description: link.description ?? '', bidirectional: link.bidirectional === true }
}
export default function WorldGroupOverview({ project }: Props) {
  const admitted = useContext(AuthorRecordSaveScopeV1) !== null
  return <ScopedWorldAuthoringBoundary project={project} activeGroupId={null}>
    {view => <AuthorRecordSaveScopeV1.Provider value={admitted ? { projectId: view.project.id!, worldId: view.project.activeWorldId!, workId: view.project.activeWorkId! } : null}>
      <ScopedWorldGroupOverview project={view.project} />
    </AuthorRecordSaveScopeV1.Provider>}
  </ScopedWorldAuthoringBoundary>
}
function ScopedWorldGroupOverview({ project }: Props) {
  const { lang } = useTranslation(), t = worldGroupTranslator(lang)
  const confirmedMode = useContext(AuthorRecordSaveScopeV1) !== null
  const { groups: liveGroups, links: liveLinks, loadedScope, loading, loadAll, createGroup, deleteGroup, ensurePrimaryGroup, createLink, updateLink, deleteLink } = useWorldGroupStore()
  const currentOwner = loadedScope?.projectId === project.id && loadedScope?.worldId === project.activeWorldId
  const retained = useRef({ groups: [] as WorldGroup[], links: [] as WorldGroupLink[] })
  if (currentOwner) retained.current = { groups: liveGroups, links: liveLinks }
  const { groups, links } = currentOwner ? { groups: liveGroups, links: liveLinks } : retained.current
  const aiConfig = useAIConfigStore(state => state.config)
  const [editingGroup, setEditingGroup] = useState<WorldGroup | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  // 关系创建
  const [showLinkForm, setShowLinkForm] = useState(false)
  const [editingLinkId, setEditingLinkId] = useState<number | null>(null)
  const [linkForm, setLinkForm] = useState<WorldLinkFormState>(EMPTY_LINK_FORM)
  const linkBase = useRef<WorldGroupLink | null>(null)
  const linkFailureToken = useRef<PendingEditFailureTokenV1 | undefined>(undefined)
  const committedLink = useRef<{ id: number; ragDocumentId: string; form: WorldLinkFormState } | null>(null)
  const [readLink, setReadLink] = useState<WorldGroupLink | null>(null)
  const [linkBaseline, setLinkBaseline] = useState(JSON.stringify(EMPTY_LINK_FORM))
  const [linkError, setLinkError] = useState<WorldGroupIssue | null>(null)
  const [composing, setComposing] = useState(false)
  const composingRef = useRef(false), linkDirtyRef = useRef(false), linkFailureRef = useRef<Error | undefined>(undefined)
  const linkPending = useRef<Promise<void> | null>(null)
  const linkDirty = showLinkForm && JSON.stringify(linkForm) !== linkBaseline
  linkDirtyRef.current = linkDirty
  const [lastSavedLink, setLastSavedLink] = useState<{ ownerKey: string; row: WorldGroupLink } | null>(null)
  const ownerKey = `${project.id}:${project.activeWorldId}`
  useEffect(() => registerPendingDraftFlusherV1(async () => {
    if (linkPending.current) await linkPending.current
    if (linkFailureRef.current) throw linkFailureRef.current
    if (linkDirtyRef.current || composingRef.current) throw new WorldGroupUiError('errorLinkDraftUnsaved')
  }), [])

  // AI 建议世界
  const [showSuggest, setShowSuggest] = useState(false)
  const [concept, setConcept] = useState('')
  const [scope, setScope] = useState<WorkspaceScope | null>(null)
  const [candidate, setCandidate] = useState<WorldSuggestCandidateV1 | null>(null)
  const [runId, setRunId] = useState<number | null>(null)
  const [selectedIdx, setSelectedIdx] = useState<Set<number>>(new Set())
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [resumeAdoption, setResumeAdoption] = useState(false)
  const [suggestBusy, setSuggestBusy] = useState(false)
  const [suggestError, setSuggestError] = useState<WorldGroupIssue | null>(null)
  const [adoptedCount, setAdoptedCount] = useState(0)
  const [operationError, setOperationError] = useState<WorldGroupIssue | null>(null)
  const [manualBusy, setManualBusy] = useState(false)
  const manualBusyRef = useRef(false)
  useBeforeUnload(linkDirty || composing || Boolean(linkError) || (showLinkForm && manualBusy))
  const [reloadAttempt, setReloadAttempt] = useState(0)

  useEffect(() => {
    if (!project.id) return
    let cancelled = false
    setShowSuggest(false)
    setEditingGroup(null)
    setOperationError(null)
    setConcept('')
    setScope(null)
    setCandidate(null)
    setRunId(null)
    setSelectedIdx(new Set())
    setUnsafeRunId(null)
    setResumeAdoption(false)
    setSuggestError(null)
    setAdoptedCount(0)
    void (async () => {
      const resolved = await resolveScopeLike(project.activeWorldId != null && project.activeWorkId != null
        ? { projectId: project.id!, worldId: project.activeWorldId, workId: project.activeWorkId } : project.id!)
      if (cancelled) return
      await loadAll(resolved)
      await ensurePrimaryGroup(resolved)
      if (cancelled) return
      setScope(resolved)
      const pending = await readPendingWorldSuggestCandidateV1({ scope: resolved })
      if (cancelled) return
      if (pending) {
        setCandidate(pending.candidate)
        setRunId(pending.snapshot.run.id)
        setConcept(pending.candidate.authorConcept)
        setShowSuggest(true)
        return
      }
      const recoverable = await readRecoverableWorldSuggestRunV1({ scope: resolved })
      if (cancelled || !recoverable) return
      setShowSuggest(true)
      if (recoverable.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setCandidate(recoverable.candidate)
        setRunId(recoverable.snapshot.run.id)
        setConcept(recoverable.candidate.authorConcept)
        setSelectedIdx(new Set(recoverable.selectedIndexes || []))
        setResumeAdoption(true)
        setSuggestError(notice('suggestRecovery'))
      } else if (!recoverable.safeToResume) {
        setUnsafeRunId(recoverable.snapshot.run.id)
        setSuggestError(notice('suggestUnknown'))
      }
    })().catch(reason => {
      if (!cancelled) setOperationError(failure(reason, 'operationFailed'))
    })
    return () => { cancelled = true }
  }, [project.id, project.activeWorldId, project.activeWorkId, loadAll, ensurePrimaryGroup, reloadAttempt])

  const runManual = async (action: () => Promise<void>, onError?: (message: string, cause: unknown) => void) => {
    if (manualBusyRef.current || !scope) return
    manualBusyRef.current = true; setManualBusy(true); setOperationError(null)
    try { await action() }
    catch (cause) { const message = cause instanceof Error ? cause.message : String(cause); if (onError) onError(message, cause); else setOperationError(failure(cause, 'operationFailed')) }
    finally { manualBusyRef.current = false; setManualBusy(false) }
  }

  const handleAISuggest = async () => {
    if (!scope || candidate || unsafeRunId != null || suggestBusy) return
    setSuggestBusy(true)
    setSuggestError(null)
    setAdoptedCount(0)
    try {
      const generated = await generateWorldSuggestCandidateV1({
        scope,
        authorConcept: concept,
        aiConfig,
      })
      setCandidate(generated.candidate)
      setRunId(generated.snapshot.run.id)
      setSelectedIdx(new Set())
      setResumeAdoption(false)
    } catch (reason) {
      setSuggestError(failure(reason, 'suggestFailed'))
      const pending = await readPendingWorldSuggestCandidateV1({ scope }).catch(() => null)
      if (pending) {
        setCandidate(pending.candidate)
        setRunId(pending.snapshot.run.id)
        setConcept(pending.candidate.authorConcept)
        setSuggestError(null)
      } else {
        const recoverable = await readRecoverableWorldSuggestRunV1({ scope }).catch(() => null)
        if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
          setCandidate(recoverable.candidate)
          setRunId(recoverable.snapshot.run.id)
          setConcept(recoverable.candidate.authorConcept)
          setSelectedIdx(new Set(recoverable.selectedIndexes || []))
          setResumeAdoption(true)
          setSuggestError(notice('suggestRecovery'))
        } else if (recoverable && !recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id)
        }
      }
    } finally {
      setSuggestBusy(false)
    }
  }

  const toggleSuggested = (idx: number) => {
    if (resumeAdoption || suggestBusy) return
    setSelectedIdx(previous => {
      const next = new Set(previous)
      if (next.has(idx)) next.delete(idx)
      else next.add(idx)
      return next
    })
  }

  const handleAdoptSuggested = async () => {
    if (!scope || !candidate || runId == null || suggestBusy) return
    if (!resumeAdoption && selectedIdx.size === 0) {
      setSuggestError(notice('selectionRequired'))
      return
    }
    setSuggestBusy(true)
    setSuggestError(null)
    try {
      const selected = [...selectedIdx].sort((left, right) => left - right)
      await adoptWorldSuggestCandidateV1({
        scope,
        runId,
        ...(resumeAdoption ? {} : { selectedIndexes: selected }),
      })
      await loadAll(scope)
      setAdoptedCount(selected.length)
      setCandidate(null)
      setRunId(null)
      setSelectedIdx(new Set())
      setResumeAdoption(false)
    } catch (reason) {
      setSuggestError(failure(reason, 'suggestFailed'))
      const recoverable = await readRecoverableWorldSuggestRunV1({ scope }).catch(() => null)
      if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setCandidate(recoverable.candidate)
        setRunId(recoverable.snapshot.run.id)
        setSelectedIdx(new Set(recoverable.selectedIndexes || []))
        setResumeAdoption(true)
        setSuggestError(notice('suggestRecovery'))
      }
    } finally {
      setSuggestBusy(false)
    }
  }

  const handleRejectSuggested = async () => {
    if (!scope || runId == null || suggestBusy || resumeAdoption) return
    setSuggestBusy(true)
    setSuggestError(null)
    try {
      await rejectWorldSuggestCandidateV1({ scope, runId })
      setCandidate(null)
      setRunId(null)
      setSelectedIdx(new Set())
    } catch (reason) {
      setSuggestError(failure(reason, 'suggestFailed'))
    } finally {
      setSuggestBusy(false)
    }
  }

  const handleAbandonSuggested = async () => {
    if (!scope || unsafeRunId == null || suggestBusy) return
    setSuggestBusy(true)
    try {
      await abandonWorldSuggestRunV1({ scope, runId: unsafeRunId })
      setUnsafeRunId(null)
      setSuggestError(null)
    } catch (reason) {
      setSuggestError(failure(reason, 'suggestFailed'))
    } finally {
      setSuggestBusy(false)
    }
  }

  const handleAddWorld = () => runManual(async () => {
    const id = await createGroup({
      projectId: project.id!,
      name: translateWorldGroup(getLang(), 'newWorld'),
      description: '',
      type: 'traversal' as WorldGroupType,
      icon: '🌐',
      order: groups.length,
    }, scope!)
    // 自动进入编辑
    const created = await db.worldGroups.get(id)
    if (!created) throw new WorldGroupUiError('errorNewWorldReadback')
    setEditingGroup(created)
  })

  const handleDelete = (id: number) => runManual(async () => {
    await deleteGroup(id)
    setConfirmDeleteId(null)
  })

  const handleCreateLink = () => {
    if (composingRef.current || manualBusyRef.current) return Promise.resolve()
    const snapshot = { ...linkForm }, frozenScope = scope ? { ...scope } : null, existing = linkBase.current
    const operation = runManual(async () => {
      if (!frozenScope || snapshot.from === '' || snapshot.to === '' || snapshot.from === snapshot.to) throw new WorldGroupUiError('errorLinkSourceSelection')
      setLinkError(null); linkFailureRef.current = undefined
      const patch = { fromGroupId: snapshot.from, toGroupId: snapshot.to, linkType: snapshot.type,
        name: snapshot.name || undefined, description: snapshot.description || undefined, bidirectional: snapshot.bidirectional }
      let id = editingLinkId ?? committedLink.current?.id ?? null
      let expected = existing
      if (committedLink.current) {
        const recovered = await db.worldGroupLinks.get(committedLink.current.id)
        if (!recovered || recovered.ragDocumentId !== committedLink.current.ragDocumentId
          || !await assertRecordInScope(frozenScope, 'worldGroupLinks', recovered, { owner: 'world' })
          || JSON.stringify(linkFormFromRecord(recovered)) !== JSON.stringify(committedLink.current.form)) throw new WorldGroupUiError('errorLinkCommittedChanged')
        expected = recovered
        if (linkFailureToken.current) acknowledgePendingEditFailureV1({ token: linkFailureToken.current, decision: 'retry-command' })
        linkFailureToken.current = undefined
      }
      if (id == null) id = await createLink({ projectId: frozenScope.projectId, ...patch }, frozenScope)
      else if (confirmedMode) await updateLink(id, patch, { scope: frozenScope, expected: expected ?? undefined })
      else await updateLink(id, patch)
      if (confirmedMode) {
        const actual = await db.worldGroupLinks.get(id)
        if (!actual || !isPortableResourceUidV1(actual.ragDocumentId, 'world-group-link')
          || !await assertRecordInScope(frozenScope, 'worldGroupLinks', actual, { owner: 'world' })
          || JSON.stringify(linkFormFromRecord(actual)) !== JSON.stringify(snapshot)) throw new WorldGroupUiError('errorLinkReadback')
        setLastSavedLink({ ownerKey, row: actual })
      }
      linkDirtyRef.current = false; linkFailureRef.current = undefined; linkBase.current = null; linkFailureToken.current = undefined; committedLink.current = null; setReadLink(null)
      setEditingLinkId(null); setLinkForm(EMPTY_LINK_FORM); setLinkBaseline(JSON.stringify(EMPTY_LINK_FORM)); setShowLinkForm(false)
    }, (message, cause) => {
      linkFailureRef.current = cause instanceof Error ? cause : new Error(message); setLinkError(failure(cause, 'saveFailed')); linkFailureToken.current = capturePendingEditFailureV1(cause) ?? linkFailureToken.current
      const evidence = cause && typeof cause === 'object' ? Reflect.get(cause, 'committedWorldLink') : null
      if (evidence && Number.isSafeInteger(evidence.id) && isPortableResourceUidV1(evidence.ragDocumentId, 'world-group-link'))
        committedLink.current = { id: evidence.id, ragDocumentId: evidence.ragDocumentId, form: snapshot }
    })
    linkPending.current = operation
    void operation.finally(() => { if (linkPending.current === operation) linkPending.current = null })
    return operation
  }
  const handleEditLink = (linkId: number) => runManual(async () => {
    await flushPendingEditsV1()
    const link = confirmedMode ? await db.worldGroupLinks.get(linkId) : links.find(item => item.id === linkId)
    if (!link || !scope || (confirmedMode && (!isPortableResourceUidV1(link.ragDocumentId, 'world-group-link')
      || !await assertRecordInScope(scope, 'worldGroupLinks', link, { owner: 'world' })))) throw new WorldGroupUiError('errorLinkIdentityChanged')
    linkBase.current = link; setReadLink(confirmedMode ? link : null)
    const form = linkFormFromRecord(link)
    setLinkBaseline(JSON.stringify(form)); setLinkForm(form); linkDirtyRef.current = false; linkFailureRef.current = undefined
    setEditingLinkId(linkId); setShowLinkForm(true); setLastSavedLink(null); setLinkError(null)
  })
  const closeLinkForm = () => {
    if (linkPending.current) return
    try { if (linkFailureToken.current) acknowledgePendingEditFailureV1({ token: linkFailureToken.current, decision: 'abandon-command' }) }
    catch (cause) { linkFailureRef.current = cause instanceof Error ? cause : new Error(String(cause)); setLinkError(failure(cause, 'saveFailed')); return }
    linkFailureToken.current = undefined; committedLink.current = null; setReadLink(null)
    linkDirtyRef.current = false; linkFailureRef.current = undefined; linkBase.current = null; composingRef.current = false
    setComposing(false); setLinkError(null); setShowLinkForm(false); setEditingLinkId(null)
    setLinkForm(EMPTY_LINK_FORM); setLinkBaseline(JSON.stringify(EMPTY_LINK_FORM))
  }
  const openNewLink = () => runManual(async () => {
    await flushPendingEditsV1()
    linkBase.current = null; setReadLink(null); linkDirtyRef.current = false; linkFailureRef.current = undefined
    setEditingLinkId(null); setLinkForm(EMPTY_LINK_FORM); setLinkBaseline(JSON.stringify(EMPTY_LINK_FORM)); setLastSavedLink(null); setLinkError(null); setShowLinkForm(true)
  })
  useEffect(() => {
    if (!confirmedMode || !showLinkForm || editingLinkId == null || !scope) return
    let active = true
    const target = { ...scope }, id = editingLinkId
    void db.worldGroupLinks.get(id).then(async row => {
      if (!row || !isPortableResourceUidV1(row.ragDocumentId, 'world-group-link')
        || !await assertRecordInScope(target, 'worldGroupLinks', row, { owner: 'world' })) throw new WorldGroupUiError('errorLinkUnconfirmed')
      if (active) setReadLink(row)
    }).catch(() => { if (active) setReadLink(null) })
    return () => { active = false }
  }, [confirmedMode, showLinkForm, editingLinkId, scope, liveLinks])
  const leaveForm = (action: () => void | Promise<void>) => {
    void flushPendingEditsV1().then(action).catch(cause => setOperationError(failure(cause, 'operationFailed')))
  }

  // 如果正在编辑某个世界，显示详情
  if (editingGroup) {
    const latest = groups.find(g => g.id === editingGroup.id) || editingGroup
    return (
      <div className="max-w-3xl mx-auto">
        <WorldGroupDetail
          group={latest}
          onBack={() => setEditingGroup(null)}
        />
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* 顶部标题 */}
      <div className="pb-4 border-b border-border/40">
        <h2 className="text-xl font-bold text-text-primary flex items-center gap-2">
          {t('overviewTitle')}</h2>
        <p className="text-xs text-text-muted mt-0.5">
          {t('overviewDescription')}</p>
      </div>

      {operationError && <div role="alert" className="rounded-lg border border-error/20 p-3 text-sm text-error"><WorldGroupIssueMessage issue={operationError} prefix="operationPrefix" /><button type="button" className="ml-3 underline" disabled={manualBusy} onClick={() => leaveForm(() => setReloadAttempt(value => value + 1))}>{t('reloadWorlds')}</button></div>}
      {manualBusy && <p role="status" className="text-xs text-text-muted">{t('savingSettings')}</p>}
      {loading && !showLinkForm && groups.length === 0 ? (
        <div className="text-text-muted text-sm py-8 text-center">{t('loading')}</div>
      ) : (
        <>
          {/* 世界列表 */}
          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text-primary">{t('worldList', { count: groups.length })}</h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => setShowSuggest(v => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {t('suggestWorlds')}</button>
                <button
                  onClick={() => leaveForm(handleAddWorld)}
                  disabled={manualBusy || !scope}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-accent text-white hover:bg-accent-hover transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('addWorld')}</button>
              </div>
            </div>

            {/* AI 建议世界面板 */}
            {showSuggest && (
              <div className="p-3 bg-bg-surface border border-border rounded-lg space-y-2.5">
                <textarea
                  value={concept}
                  onChange={e => setConcept(e.target.value)}
                  disabled={suggestBusy || !!candidate || unsafeRunId != null}
                  placeholder={t('conceptPlaceholder')}
                  rows={2}
                  className="w-full px-3 py-2 bg-bg-base border border-border rounded text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent resize-none"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleAISuggest}
                    disabled={suggestBusy || !scope || !!candidate || unsafeRunId != null}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-50 transition-colors"
                  >
                    {suggestBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    {suggestBusy ? t('recordingRun') : t('generateSuggestions')}
                  </button>
                  {unsafeRunId != null && (
                    <button onClick={handleAbandonSuggested} className="text-xs text-error hover:text-error">{t('abandonUnknown')}</button>
                  )}
                </div>
                {suggestError && <div className="text-xs text-error"><WorldGroupIssueMessage issue={suggestError} /></div>}
                {adoptedCount > 0 && <div className="text-xs text-success">{t('worldsSaved', { count: adoptedCount })}</div>}

                {/* 建议结果 */}
                {candidate && candidate.worlds.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 gap-2 text-xs text-warning">
                      <span>{resumeAdoption ? t('suggestAwaitingFinal') : t('suggestNotSaved')}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {!resumeAdoption && (
                          <button onClick={handleRejectSuggested} disabled={suggestBusy} className="text-text-muted hover:text-error disabled:opacity-50">
                            {t('discardBatch')}</button>
                        )}
                        <button
                          onClick={handleAdoptSuggested}
                          disabled={suggestBusy || (!resumeAdoption && selectedIdx.size === 0)}
                          className="px-2.5 py-1 rounded bg-accent text-white disabled:opacity-40"
                        >
                          {resumeAdoption ? t('continueSave') : t('confirmSelected', { count: selectedIdx.size })}
                        </button>
                      </div>
                    </div>
                    {candidate.worlds.map((w, i) => (
                      <div key={i} className="flex items-start gap-2 p-2.5 bg-bg-base border border-border rounded-lg">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-medium text-text-primary">{w.name}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-elevated text-text-muted border border-border/50">
                              {worldGroupTypeText(lang, w.type)}
                            </span>
                            {w.plannedChapterCount > 0 && (
                              <span className="text-[10px] text-text-muted">{t('chapterCount', { count: w.plannedChapterCount })}</span>
                            )}
                          </div>
                          <p className="text-xs text-text-muted mt-0.5">{w.description}</p>
                          {w.entryCondition && <p className="text-[10px] text-text-muted mt-0.5">{t('entrySummary', { text: w.entryCondition })}</p>}
                          <details className="mt-2 text-xs text-text-secondary">
                            <summary className="cursor-pointer text-accent">{t('viewFullSuggestion')}</summary>
                            <dl className="mt-2 space-y-2">
                              {WORLD_SUGGEST_FIELDS_V1.map(field => <div key={field}>
                                <dt className="text-text-muted">{worldCandidateFieldText(lang, 'worldGroups', field, FIELD_BY_TARGET.get('worldGroups')?.find(item => item.field === field))}</dt>
                                <dd className="whitespace-pre-wrap break-words">{field === 'type' ? worldGroupTypeText(lang, w.type) : (typeof w[field] === 'number' ? new Intl.NumberFormat(lang).format(w[field]) : String(w[field] ?? '')) || t('notFilled')}</dd>
                              </div>)}
                            </dl>
                          </details>
                        </div>
                        <button
                          onClick={() => toggleSuggested(i)}
                          disabled={resumeAdoption || suggestBusy}
                          className={`shrink-0 flex items-center gap-1 px-2.5 py-1 text-xs rounded transition-colors ${
                            selectedIdx.has(i)
                              ? 'bg-success/10 text-success'
                              : 'bg-accent/10 text-accent hover:bg-accent/20'
                          }`}
                        >
                          {selectedIdx.has(i) ? <><Check className="w-3 h-3" /> {t('selected')}</> : t('select')}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1">
              {groups.map(g => (
                <div
                  key={g.id}
                  className="flex items-center gap-3 px-3 py-2.5 bg-bg-surface border border-border rounded-lg hover:border-accent/30 transition-colors group"
                >
                  <GripVertical className="hidden sm:block w-4 h-4 text-text-muted/30 shrink-0 cursor-grab" />

                  {/* 图标 + 颜色指示 */}
                  <span className="text-xl shrink-0">{g.icon || '🌐'}</span>

                  {/* 信息 */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-text-primary truncate">{g.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-elevated text-text-muted border border-border/50">
                        {worldGroupTypeText(lang, g.type)}
                      </span>
                    </div>
                    {g.description && (
                      <p className="text-xs text-text-muted truncate mt-0.5">{g.description}</p>
                    )}
                    {g.plannedChapterCount ? <div className="mt-1 text-xs text-text-muted sm:hidden">{t('chapterCount', { count: g.plannedChapterCount })}</div> : null}
                  </div>

                  {/* 预计章节 */}
                  {g.plannedChapterCount ? (
                    <span className="hidden sm:inline text-xs text-text-muted shrink-0">{t('chapterCount', { count: g.plannedChapterCount })}</span>
                  ) : null}

                  {/* 操作按钮 */}
                  <div className="flex items-center gap-1 shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button
                      onClick={() => leaveForm(() => setEditingGroup(g))}
                      className="p-1.5 rounded text-text-muted hover:text-accent hover:bg-accent/10 transition-colors"
                      title={t('edit')}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    {g.type !== 'primary' && (
                      confirmDeleteId === g.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDelete(g.id!)}
                            className="px-2 py-0.5 text-xs bg-error/20 text-error rounded hover:bg-error/20 transition-colors"
                          >
                            {t('confirmDelete')}</button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-0.5 text-xs text-text-muted hover:text-text-primary transition-colors"
                          >
                            {t('cancel')}</button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(g.id!)}
                          className="p-1.5 rounded text-text-muted hover:text-error hover:bg-error/10 transition-colors"
                          title={t('deleteWorld')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))}
            </div>

            {groups.length === 0 && (
              <div className="text-center py-8 text-text-muted text-sm">
                {t('noWorlds')}</div>
            )}
          </section>

          {/* 世界关系 */}
          {groups.length > 1 && (
            <section aria-label={t('worldRelationEditor')} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-text-primary">{t('worldRelations')}</h3>
                <button
                  onClick={() => { if (showLinkForm) closeLinkForm(); else void openNewLink() }}
                  disabled={manualBusy || !scope}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-accent hover:border-accent/50 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showLinkForm ? t('cancel') : t('addLink')}
                </button>
              </div>

              {/* 关系创建表单 */}
              {showLinkForm && (
                <fieldset disabled={manualBusy} className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-bg-surface border border-border rounded-lg"
                  onCompositionStartCapture={() => { composingRef.current = true; setComposing(true) }}
                  onCompositionEndCapture={() => { composingRef.current = false; setComposing(false) }}>
                  <div className="sm:col-span-2 text-xs font-medium text-text-secondary">
                    {editingLinkId == null ? t('newPassage') : t('editPassage')}
                  </div>
                  <select
                    aria-label={t('fromWorld')}
                    value={linkForm.from}
                    onChange={e => setLinkForm(f => ({ ...f, from: e.target.value ? Number(e.target.value) : '' }))}
                    className="px-2 py-1.5 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="">{t('fromWorld')}</option>
                    {groups.map(g => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
                  </select>
                  <select
                    aria-label={t('toWorld')}
                    value={linkForm.to}
                    onChange={e => setLinkForm(f => ({ ...f, to: e.target.value ? Number(e.target.value) : '' }))}
                    className="px-2 py-1.5 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  >
                    <option value="">{t('toWorld')}</option>
                    {groups.map(g => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
                  </select>
                  <select
                    aria-label={t('linkType')}
                    value={linkForm.type}
                    onChange={e => setLinkForm(f => ({ ...f, type: e.target.value as WorldGroupLinkType }))}
                    className="px-2 py-1.5 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                  >
                    {!Object.prototype.hasOwnProperty.call(WORLD_LINK_TYPE_LABELS, linkForm.type) && <option value={linkForm.type}>{String(linkForm.type)}</option>}
                    {(Object.keys(WORLD_LINK_TYPE_LABELS) as WorldGroupLinkType[]).map(v => (
                      <option key={v} value={v}>{worldLinkTypeText(lang, v)}</option>
                    ))}
                  </select>
                  <CInput
                    value={linkForm.name}
                    onChange={e => setLinkForm(f => ({ ...f, name: e.target.value }))}
                    placeholder={t('passageNamePlaceholder')}
                    className="px-2 py-1.5 bg-bg-base border border-border rounded text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                  />
                  <label className="flex items-center gap-2 px-2 py-1.5 text-xs text-text-secondary bg-bg-base border border-border rounded">
                    <input
                      type="checkbox"
                      checked={linkForm.bidirectional}
                      onChange={event => setLinkForm(form => ({ ...form, bidirectional: event.target.checked }))}
                    />
                    {t('bidirectionalPassage')}</label>
                  <CTextarea aria-label={t('worldRelationDescription')}
                    value={linkForm.description}
                    onChange={event => setLinkForm(form => ({ ...form, description: event.target.value }))}
                    placeholder={t('passageDescriptionPlaceholder')}
                    rows={2}
                    className="sm:col-span-2 px-2 py-1.5 bg-bg-base border border-border rounded text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent resize-y"
                  />
                  <button
                    onClick={handleCreateLink}
                    disabled={composing || linkForm.from === '' || linkForm.to === '' || linkForm.from === linkForm.to}
                    className="sm:col-span-2 px-3 py-1.5 text-xs rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-40 transition-colors"
                  >
                    {editingLinkId == null ? t('createLink') : t('saveLink')}
                  </button>
                  {confirmedMode && <div className="sm:col-span-2"><LocalSaveStatus status={linkError ? 'failed' : manualBusy ? 'saving' : linkDirty || composing ? 'dirty' : readLink && JSON.stringify(linkFormFromRecord(readLink)) === JSON.stringify(linkForm) ? 'saved' : 'unconfirmed'} error={linkError ? <WorldGroupIssueMessage issue={linkError} /> : undefined} retryLabel={t('retryWorldLinkSave')} retry={() => { void handleCreateLink() }} /></div>}
                </fieldset>
              )}

              {!showLinkForm && confirmedMode && lastSavedLink?.ownerKey === ownerKey && <LocalSaveStatus status="saved" error="" retry={() => undefined} />}
              {/* 关系流向图（自适应布局） */}
              <WorldRelationGraph onNodeClick={(g) => leaveForm(() => setEditingGroup(g))} />

              {links.length > 0 && (
                <div className="space-y-1">
                  {links.map(l => {
                    const from = groups.find(g => g.id === l.fromGroupId)
                    const to = groups.find(g => g.id === l.toGroupId)
                    return (
                      <div key={l.id} className="flex flex-wrap items-center gap-2 px-3 py-2 bg-bg-surface border border-border rounded-lg text-sm group">
                        <span>{from?.icon} {from?.name}</span>
                        <span className="text-text-muted" aria-label={l.bidirectional ? t('twoWay') : t('oneWay')}>
                          {l.bidirectional ? '↔' : '→'}
                        </span>
                        <span>{to?.icon} {to?.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-elevated text-text-muted border border-border/50">
                          {worldLinkTypeText(lang, l.linkType)}
                        </span>
                        {l.name && <span className="text-text-muted text-xs">{t('linkNameSummary', { name: l.name })}</span>}
                        {l.description && <span className="text-text-muted text-xs truncate">{l.description}</span>}
                        <button
                          onClick={() => handleEditLink(l.id!)}
                          className="ml-auto p-1 rounded text-text-muted hover:text-accent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-all"
                          title={t('editLink')}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => { void runManual(() => deleteLink(l.id!)) }}
                          className="p-1 rounded text-text-muted hover:text-error opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-all"
                          title={t('deleteLink')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* 穿越总览 */}
          {groups.filter(g => g.type !== 'primary').length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-text-primary">{t('travelOverview')}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-3 text-xs font-medium text-text-muted">{t('world')}</th>
                      <th className="text-left py-2 px-3 text-xs font-medium text-text-muted">{t('type')}</th>
                      <th className="text-left py-2 px-3 text-xs font-medium text-text-muted">{t('plannedChapters')}</th>
                      <th className="text-left py-2 px-3 text-xs font-medium text-text-muted">{t('entryCondition')}</th>
                      <th className="text-left py-2 px-3 text-xs font-medium text-text-muted">{t('powerRestriction')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.filter(g => g.type !== 'primary').map(g => (
                      <tr key={g.id} className="border-b border-border/50 hover:bg-bg-hover/50 transition-colors">
                        <td className="py-2 px-3">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span>{g.icon}</span>
                            <span className="text-text-primary">{g.name}</span>
                          </span>
                        </td>
                        <td className="py-2 px-3 text-text-muted text-xs">{worldGroupTypeText(lang, g.type)}</td>
                        <td className="py-2 px-3 text-text-muted">{g.plannedChapterCount ? new Intl.NumberFormat(lang).format(g.plannedChapterCount) : '—'}</td>
                        <td className="py-2 px-3 text-text-muted text-xs truncate max-w-[200px]">{g.entryCondition || '—'}</td>
                        <td className="py-2 px-3 text-text-muted text-xs truncate max-w-[200px]">{g.powerRestriction || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  )
}
