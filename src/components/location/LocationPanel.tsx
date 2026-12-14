import { locationTagLabel } from '../../i18n/location-tags'
import { useTranslation } from '../../i18n'
import { getProjectCopy as getReadinessUiCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as ReadinessUiText } from '../../i18n/project-copy-value'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * Phase 25.3 — 重要地点面板
 * 树状图 / 列表双视图 + 多标签组合 + 树状父子层级
 */
import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import {
  Plus, Trash2, ChevronDown, ChevronRight, MapPin,
  GitBranch, List, Sparkles, Loader2, RotateCcw, AlertTriangle,
} from 'lucide-react'
import { useLocationStore, type LocationTreeNode } from '../../stores/location'
import { locationDescendantsV1 } from '../../lib/location/hierarchy'
import type { Project, ImportantLocation, LocationTag } from '../../lib/types'
import { TAG_EMOJI } from '../../lib/types/location'
import LocationTagPicker from './LocationTagPicker'
import LocationTreeView from './LocationTreeView'
import { LocationTagsParseError, readLocationRecordTagsV1, readLocationTagsV1 } from '../../lib/types/location'
import { saveFile } from '../../lib/platform/save-file'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig } from '../../lib/ai/client'
import { getAIConfigRequiredCopy, isAIConfigReady } from '../../lib/ai/config-readiness'
import type { ExtractedLocation } from '../../lib/ai/adapters/structured-extract-adapter'
import ExtractionReviewPanel from '../shared/ExtractionReviewPanel'
import { assertRecordInScope, resolveScopeLike } from '../../lib/workspace/scope'
import { db } from '../../lib/db/schema'
import {
  abandonLocationExtractionV1,
  adoptLocationExtractionCandidateV1,
  generateLocationExtractionCandidateV1,
  readPendingLocationExtractionCandidateV1,
  readRecoverableLocationExtractionV1,
  resumeLocationExtractionCandidateV1,
} from '../../lib/agent/run/location-extraction-durable'

interface Props {
  project: Project
}

function rawTagText(value: unknown): string {
  if (typeof value === 'string') return value
  try { return JSON.stringify(value) ?? String(value) }
  catch { return String(value) }
}

function LocationTagRepair({ location, issue, onRepair, onReload }: {
  location: ImportantLocation
  issue: LocationTagsParseError
  onRepair: (tags: string, expectedTags: unknown) => Promise<void>
  onReload: () => Promise<ImportantLocation>
}) {
  const { lang } = useTranslation()
  const sfProjectCopy2 = useSfProjectCopy2()

  const [original, setOriginal] = useState<unknown>(() => structuredClone(location.tags))
  const [loadedIssue, setLoadedIssue] = useState<LocationTagsParseError | null>(issue)
  const [draft, setDraft] = useState(() => rawTagText(location.tags))
  const [error, setError] = useSfProjectMessageState('')
  const [busy, setBusy] = useState(false)
  const repair = async () => {
    setError(''); setBusy(true)
    try { readLocationTagsV1(draft); await onRepair(draft, original) }
    catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_1d836e309d895e278bc4ee6b", '标签修复未保存，输入已保留。'))) }
    finally { setBusy(false) }
  }
  const exportOriginal = async () => {
    setError('')
    try {
      await saveFile(new Blob([JSON.stringify({ locationId: location.id, field: 'tags',
        storedType: typeof original, value: original }, null, 2)], { type: 'application/json' }),
      `storyforge-location-${location.id}-tags-original.json`)
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_b880a033f35ce345792447bf", '原值导出失败，记录仍已保留。'))) }
  }
  const reloadOriginal = async () => {
    setError(''); setBusy(true)
    try {
      const current = await onReload()
      setOriginal(structuredClone(current.tags)); setDraft(rawTagText(current.tags))
      try { readLocationRecordTagsV1(current); setLoadedIssue(null) }
      catch (cause) {
        if (!(cause instanceof LocationTagsParseError)) throw cause
        setLoadedIssue(cause)
      }
    } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_ec1352c7b42dd1156eabd00d", '原值重读失败，修复输入已保留。'))) }
    finally { setBusy(false) }
  }
  return <div role="alert" className="mb-3 space-y-2 rounded border border-warning/50 bg-bg-surface p-3 text-sm">
    <p><SfProjectMessage id="/source_acb7572dbfccddaf4980feba" params={{p0: (location.name), p1: (location.id), p2: (loadedIssue ? getSfHelperCopy().text("/source_ffa9d02a74a650b6021780ea",{p0: loadedIssue.formatNative(lang)}) : getSfHelperCopy().text("/source_41c95c095e60e638c48b65d2"))}} /></p>
    <label className="block text-xs"><SfProjectMessage id="/source_7528d4bd71ce9d79ff59267a" params={{p0: (<textarea aria-label={sfProjectCopy2.text("/source_7d937e464f90c3443ba2b1c0", {p0: (`${(location.name)}`)})} readOnly value={rawTagText(original)} className="mt-1 w-full rounded border border-border bg-bg-base p-2" />)}} /></label>
    <label className="block text-xs"><SfProjectMessage id="/source_abb6380a693c4c1a0a3226ab" params={{p0: (<textarea aria-label={sfProjectCopy2.text("/source_a6f936aebfbfc898bca7cdaf", {p0: (`${(location.name)}`)})} value={draft} disabled={busy}
        onChange={event => setDraft(event.target.value)} className="mt-1 w-full rounded border border-border bg-bg-base p-2" />)}} /></label>
    {error && <p className="text-warning">{error}</p>}
    <div className="flex gap-3 text-xs">
      <button type="button" disabled={busy} onClick={() => { void repair() }}>{busy ? <SfProjectMessage2 id="/source_eb333e74cbeddcff0d061488" /> : <SfProjectMessage2 id="/source_96916ae0385a731e489e68f3" />}</button>
      <button type="button" disabled={busy} onClick={() => { void exportOriginal() }}><SfProjectMessage id="/source_bb2d06d4ab959efadacec9e1" /></button>
      <button type="button" disabled={busy} onClick={() => { void reloadOriginal() }}><SfProjectMessage id="/source_9eaa841100f64543224f6275" /></button>
    </div>
  </div>
}

export default function LocationPanel({ project }: Props) {
  const { lang } = useTranslation()
  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const {
    locations, loading, loadAll,
    addLocation, updateLocation, deleteLocation,
    getTree,
  } = useLocationStore()
  const aiConfig = useAIConfigStore(s => s.config)

  const [view, setView] = useState<'tree' | 'list'>('tree')
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null)
  const [editError, setEditError] = useSfProjectMessageState('')
  const viewScopeKey = `${project.id}:${project.activeWorldId}:${project.activeWorkId}`
  const viewScopeKeyRef = useRef(viewScopeKey)
  viewScopeKeyRef.current = viewScopeKey
  const [extracting, setExtracting] = useState(false)
  const [extractError, setExtractError] = useSfProjectMessageState('')
  const [extractRunId, setExtractRunId] = useState<number | null>(null)
  const [candidateAction, setCandidateAction] = useState<'adopt' | 'abandon' | null>(null)
  const [recoverable, setRecoverable] = useState<{
    runId: number
    nextCallIndex: number
    totalCalls: number
    safeToResume: boolean
  } | null>(null)
  const [candidates, setCandidates] = useState<ExtractedLocation[]>([])
  const [selectedCandidates, setSelectedCandidates] = useState<Set<number>>(new Set())

  useEffect(() => {
    loadAll(project.id!)
  }, [project.id, loadAll])

  // HARNESS-62: candidate and per-chunk progress survive component/browser interruption.
  useEffect(() => {
    let active = true
    setExtractRunId(null)
    setRecoverable(null)
    setCandidates([])
    setSelectedCandidates(new Set())
    void resolveScopeLike(project.id!).then(async scope => {
      const pending = await readPendingLocationExtractionCandidateV1({ scope })
      if (pending) return { pending, recoverable: null }
      return { pending: null, recoverable: await readRecoverableLocationExtractionV1({ scope }) }
    }).then(result => {
      if (!active) return
      if (result.pending) {
        setExtractRunId(result.pending.snapshot.run.id)
        setCandidates(result.pending.candidate.locations)
        setSelectedCandidates(new Set(
          result.pending.selectedIndexes ?? result.pending.candidate.locations.map((_, index) => index),
        ))
      } else if (result.recoverable) {
        setRecoverable({
          runId: result.recoverable.snapshot.run.id,
          nextCallIndex: result.recoverable.nextCallIndex,
          totalCalls: result.recoverable.totalCalls,
          safeToResume: result.recoverable.safeToResume,
        })
      }
    }).catch(error => {
      if (active) setExtractError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new ReadinessUiText("/source_03623df3282bb91bbc0f2db7", '地点提取运行恢复失败')))
    })
    return () => { active = false }
  }, [project.id, setExtractError])

  const tree = getTree()
  const listRows: Array<{ location: LocationTreeNode; depth: number }> = []
  const pendingRows = tree.map(location => ({ location, depth: 0 })).reverse()
  while (pendingRows.length) {
    const current = pendingRows.pop()!
    listRows.push(current)
    for (let i = current.location.children.length - 1; i >= 0; i--) {
      pendingRows.push({ location: current.location.children[i], depth: current.depth + 1 })
    }
  }
  const issueCount = listRows.filter(row => row.location.hierarchyIssue).length
  const damagedTags = useMemo(() => locations.flatMap(location => {
    try { readLocationRecordTagsV1(location); return [] }
    catch (error) {
      if (!(error instanceof LocationTagsParseError)) throw error
      return [{ location, issue: error }]
    }
  }), [locations])

  useEffect(() => { setEditError('') }, [viewScopeKey, setEditError])

  const edit = useCallback(async (operation: () => Promise<void>) => {
    const capturedScopeKey = viewScopeKey
    setEditError('')
    try { await operation() }
    catch (error) {
      if (viewScopeKeyRef.current === capturedScopeKey) {
        setEditError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new ReadinessUiText("/source_972a2e7eeddb56f245f7b4cd", '地点修改未完成，请重试。')))
      }
    }
  }, [viewScopeKey, setEditError])

  const handleUpdate = useCallback((id: number, patch: Partial<ImportantLocation>) => {
    void edit(() => updateLocation(id, patch))
  }, [edit, updateLocation])

  const handleAdd = useCallback(async (parentId: number | null = null) => {
    await edit(async () => {
      const id = await addLocation({
      projectId: project.id!,
      name: getReadinessUiCopy().text("/source_89fa1a396d5bf0b997c13371"),
      tags: '[]',
      description: '',
      significance: '',
      parentId,
      sortOrder: locations.length,
      })
      if (viewScopeKeyRef.current === viewScopeKey) setExpandedId(id)
    })
  }, [project.id, addLocation, locations.length, edit, viewScopeKey])

  const handleDelete = useCallback(async (id: number) => {
    await edit(async () => {
      await deleteLocation(id)
      if (viewScopeKeyRef.current !== viewScopeKey) return
      if (expandedId === id) setExpandedId(null)
      setConfirmDeleteId(null)
    })
  }, [deleteLocation, expandedId, edit, viewScopeKey])

  const handleUpdateTags = useCallback((id: number, tags: LocationTag[]) => {
    handleUpdate(id, { tags: JSON.stringify(tags) })
  }, [handleUpdate])

  const parseTags = (location: ImportantLocation): LocationTag[] => {
    try { return readLocationRecordTagsV1(location) }
    catch (error) {
      if (!(error instanceof LocationTagsParseError)) throw error
      // Display-only neutral tags; the raw row and its explicit repair stay above.
      return []
    }
  }

  const handleExtractLocations = async () => {
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'location.extract' }).config
    if (!isAIConfigReady(effectiveConfig)) {
      setExtractError(getAIConfigRequiredCopy(effectiveConfig))
      return
    }
    setExtracting(true)
    setExtractError('')
    setExtractRunId(null)
    setCandidates([])
    try {
      const generated = await generateLocationExtractionCandidateV1({
        scope: await resolveScopeLike(project.id!), aiConfig,
      })
      setExtractRunId(generated.snapshot.run.id)
      setRecoverable(null)
      setCandidates(generated.candidate.locations)
      setSelectedCandidates(new Set(generated.candidate.locations.map((_, index) => index)))
    } catch (error) {
      setExtractError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new ReadinessUiText("/source_52fc314347c7e4a1299db070", '地点提取失败')))
      try {
        const recovery = await readRecoverableLocationExtractionV1({ scope: await resolveScopeLike(project.id!) })
        setRecoverable(recovery ? {
          runId: recovery.snapshot.run.id,
          nextCallIndex: recovery.nextCallIndex,
          totalCalls: recovery.totalCalls,
          safeToResume: recovery.safeToResume,
        } : null)
      } catch { /* Preserve the original model/extraction failure. */ }
    } finally {
      setExtracting(false)
    }
  }

  const handleResumeExtraction = async () => {
    if (!recoverable?.safeToResume) return
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'location.extract' }).config
    if (!isAIConfigReady(effectiveConfig)) {
      setExtractError(getAIConfigRequiredCopy(effectiveConfig))
      return
    }
    setExtracting(true)
    setExtractError('')
    try {
      const generated = await resumeLocationExtractionCandidateV1({
        scope: await resolveScopeLike(project.id!), runId: recoverable.runId, aiConfig,
      })
      setExtractRunId(generated.snapshot.run.id)
      setRecoverable(null)
      setCandidates(generated.candidate.locations)
      setSelectedCandidates(new Set(generated.candidate.locations.map((_, index) => index)))
    } catch (error) {
      setExtractError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new ReadinessUiText("/source_fb214041294b8b509eb5229a", '继续地点提取失败')))
      try {
        const recovery = await readRecoverableLocationExtractionV1({ scope: await resolveScopeLike(project.id!) })
        setRecoverable(recovery ? {
          runId: recovery.snapshot.run.id,
          nextCallIndex: recovery.nextCallIndex,
          totalCalls: recovery.totalCalls,
          safeToResume: recovery.safeToResume,
        } : null)
      } catch { /* Preserve the original resume failure. */ }
    } finally {
      setExtracting(false)
    }
  }

  const handleAdoptLocations = async () => {
    if (extractRunId == null || candidateAction) return
    setCandidateAction('adopt')
    setExtractError('')
    try {
      const scope = await resolveScopeLike(project.id!)
      await adoptLocationExtractionCandidateV1({
        scope, runId: extractRunId, selectedIndexes: [...selectedCandidates],
      })
      await loadAll(scope)
      setCandidates([])
      setSelectedCandidates(new Set())
      setExtractRunId(null)
    } catch (error) {
      setExtractError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new ReadinessUiText("/source_95cfa8e0ce3f7f3aef77f6f1", '地点采纳与终验失败')))
    } finally {
      setCandidateAction(null)
    }
  }

  const handleAbandonExtraction = async () => {
    const runId = extractRunId ?? recoverable?.runId
    if (candidateAction) return
    if (runId == null) {
      setCandidates([])
      setSelectedCandidates(new Set())
      setExtractError('')
      return
    }
    setCandidateAction('abandon')
    setExtractError('')
    try {
      await abandonLocationExtractionV1({ scope: await resolveScopeLike(project.id!), runId })
      setCandidates([])
      setSelectedCandidates(new Set())
      setExtractRunId(null)
      setRecoverable(null)
    } catch (error) {
      setExtractError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new ReadinessUiText("/source_c31a601abae260b6a79e3306", '放弃地点提取运行失败')))
    } finally {
      setCandidateAction(null)
    }
  }

  const renderListItem = (loc: LocationTreeNode, depth: number = 0) => {
    const isExpanded = expandedId === loc.id
    const tags = parseTags(loc)
    const children = loc.children
    const excludedParents = isExpanded ? locationDescendantsV1(locations, loc.id!) : new Set<number>()
    const invalidCurrentParent = isExpanded && loc.parentId != null
      && (excludedParents.has(loc.parentId) || !locations.some(row => row.id === loc.parentId))
    const isConfirmingDelete = confirmDeleteId === loc.id

    return (
      <div key={loc.id}>
        <div
          className="border border-border rounded-lg bg-bg-surface overflow-hidden mb-2"
          style={{ marginLeft: depth * 24 }}
        >
          {/* 头部 */}
          <button
            onClick={() => setExpandedId(isExpanded ? null : loc.id!)}
            className="w-full flex items-center gap-2 px-4 py-3 hover:bg-bg-hover transition-colors"
          >
            {isExpanded
              ? <ChevronDown className="w-4 h-4 text-text-muted shrink-0" />
              : <ChevronRight className="w-4 h-4 text-text-muted shrink-0" />}
            <MapPin className="w-4 h-4 text-accent shrink-0" />
            <span className="text-sm font-medium text-text-primary flex-1 text-left truncate">
              {loc.name}
            </span>
            {/* 标签预览 */}
            <div className="flex items-center gap-1 shrink-0">
              {tags.slice(0, 3).map(tag => (
                <span
                  key={tag}
                  className="text-[10px] px-1.5 py-0.5 bg-bg-elevated text-text-muted rounded"
                  title={locationTagLabel(lang, tag)}
                >
                  {TAG_EMOJI[tag] || '📍'} {locationTagLabel(lang, tag)}
                </span>
              ))}
              {tags.length > 3 && (
                <span className="text-[10px] text-text-muted">+{tags.length - 3}</span>
              )}
            </div>
            {children.length > 0 && (
              <span className="text-[10px] text-text-muted bg-bg-elevated px-1.5 py-0.5 rounded shrink-0"><SfProjectMessage id="/source_ffbe65c029f9ac78e08a4280" params={{p0: (children.length)}} /></span>
            )}
          </button>

          {/* 展开编辑 */}
          {isExpanded && (
            <div className="px-4 pb-4 space-y-3 border-t border-border pt-3">
              {/* 名称 + 父地点 */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-text-muted mb-1"><SfProjectMessage3 id="/source_f28f5f1437ab025bf0720afa" /></label>
                  <input
                    value={loc.name}
                    onChange={e => handleUpdate(loc.id!, { name: e.target.value })}
                    className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                  />
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_ff88dba6f827a1a4054e3f6e" /></label>
                  <select
                    value={loc.parentId ?? ''}
                    aria-label={sfProjectCopy3.text("/source_a1392e29c8ce60378aaef07b", {p0: (`${(loc.name)}`)})}
                    onChange={e => handleUpdate(loc.id!, { parentId: e.target.value ? Number(e.target.value) : null })}
                    className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary focus:outline-none focus:border-accent"
                  >
                    <option value=""><SfProjectMessage id="/source_2c5c8a8d2fcbde8ea51b810e" /></option>
                    {invalidCurrentParent && <option value={loc.parentId!} disabled><SfProjectMessage id="/source_29efcfc7c006c5a058751100" /></option>}
                    {locations
                      .filter(l => l.id != null && !excludedParents.has(l.id))
                      .map(l => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                  </select>
                </div>
              </div>

              {/* 标签 */}
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_1816fc8ff4403779ac0b4940" /></label>
                {damagedTags.some(row => row.location.id === loc.id) ? <p className="text-xs text-warning"><SfProjectMessage id="/source_e01ceb9b13b2b5713308a4f3" /></p> : <LocationTagPicker
                  selected={tags}
                  onChange={newTags => handleUpdateTags(loc.id!, newTags)}
                />}
              </div>

              {/* 描述 */}
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_dc2ba467fc7ac96247845dff" /></label>
                <textarea
                  value={loc.description}
                  onChange={e => handleUpdate(loc.id!, { description: e.target.value })}
                  placeholder={sfProjectCopy.text("/source_45bb14e74241a65144d1406d")}
                  className="w-full h-20 p-2 bg-bg-base border border-border rounded text-sm text-text-primary resize-y focus:outline-none focus:border-accent"
                />
              </div>

              {/* 剧情重要性 */}
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_f26f54dbf91ab4a7466e5a98" /></label>
                <textarea
                  value={loc.significance}
                  onChange={e => handleUpdate(loc.id!, { significance: e.target.value })}
                  placeholder={sfProjectCopy.text("/source_8d4b7fde08ce60b972ea23e6")}
                  className="w-full h-16 p-2 bg-bg-base border border-border rounded text-sm text-text-primary resize-y focus:outline-none focus:border-accent"
                />
              </div>

              {/* 操作栏 */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => handleAdd(loc.id!)}
                  className="flex items-center gap-1 px-3 py-1.5 text-accent hover:bg-accent/10 text-xs rounded transition-colors"
                ><SfProjectMessage id="/source_7dc1dd457dc84d8eba9a8f44" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
                {isConfirmingDelete ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-red-400"><SfProjectMessage id="/source_6341f253752e9177f4337d8d" /></span>
                    <button
                      onClick={() => handleDelete(loc.id!)}
                      className="px-2 py-1 text-xs text-white bg-red-500 rounded hover:bg-red-600 transition-colors"
                    >
                      <SfProjectMessage3 id="/source_5763cd46e453a870bd3d71d6" /></button>
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 text-xs text-text-muted hover:text-text-primary transition-colors"
                    >
                      <SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(loc.id!)}
                    className="flex items-center gap-1 px-3 py-1.5 text-red-400 hover:bg-red-500/10 text-xs rounded transition-colors"
                  ><SfProjectMessage id="/source_35c5d298fe5c560f2b0c536a" params={{p0: (<Trash2 className="w-3.5 h-3.5" />)}} /></button>
                )}
              </div>
            </div>
          )}
        </div>

      </div>
    )
  }

  if (loading) {
    return (
      <div className="max-w-4xl animate-pulse">
        <div className="h-8 bg-bg-elevated rounded w-48 mb-6" />
        <div className="h-64 bg-bg-elevated rounded" />
      </div>
    )
  }

  return (
    <div className="max-w-4xl">
      <h2 className="text-xl font-bold text-text-primary mb-1"><SfProjectMessage id="/source_1503904e4bb4990efa9c080b" /></h2>
      <p className="text-sm text-text-muted mb-4">
        <SfProjectMessage id="/source_ac6a27e4fee2b44bc38906cd" /></p>
      {issueCount > 0 && <p role="status" className="mb-3 rounded border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-text-secondary"><SfProjectMessage id="/source_b24426838a8d5ede3f485a2c" params={{p0: (issueCount)}} /></p>}
      {editError && <p role="alert" className="mb-3 text-sm text-red-400">{editError}</p>}
      {damagedTags.map(({ location, issue }) => <LocationTagRepair key={`${viewScopeKey}:${location.id}`}
        location={location} issue={issue} onRepair={(tags, expectedTags) => updateLocation(location.id!, { tags }, { expectedTags })}
        onReload={async () => {
          const scope = await resolveScopeLike(project.id!)
          const current = await db.importantLocations.get(location.id!)
          if (viewScopeKeyRef.current !== viewScopeKey || !current
            || !await assertRecordInScope(scope, 'importantLocations', current, { owner: 'world' })) throw new SfProjectCopyError("/source_0d86fe09375790bd3443a72f", '地点已删除或当前世界已切换，原修复输入仍已保留。')
          if (viewScopeKeyRef.current !== viewScopeKey) throw new SfProjectCopyError("/source_7f2a187df9fa0587a825c725", '当前世界已切换，原修复输入仍已保留。')
          return current
        }} />)}

      {/* 工具栏 */}
      <div className="mb-4 flex items-center justify-between flex-wrap gap-2">
        <div className="text-sm text-text-secondary"><SfProjectMessage id="/source_55d7c2d2bd02a0734a2c16db" params={{p0: (<span className="text-text-primary font-medium">{locations.length}</span>)}} /></div>
        <div className="flex items-center gap-2">
          {/* 视图切换 */}
          <div className="flex bg-bg-elevated rounded-lg p-0.5">
            <button
              onClick={() => setView('tree')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
                view === 'tree' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_c7a50f3d149e14fb7791b110" params={{p0: (<GitBranch className="w-3.5 h-3.5" />)}} /></button>
            <button
              onClick={() => setView('list')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-sm transition-colors ${
                view === 'list' ? 'bg-accent text-white' : 'text-text-muted hover:text-text-primary'
              }`}
            ><SfProjectMessage id="/source_c5aa99edfac338adac49adae" params={{p0: (<List className="w-3.5 h-3.5" />)}} /></button>
          </div>
          <button
            onClick={() => handleAdd(null)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white text-sm rounded-md hover:bg-accent-hover transition-colors"
          ><SfProjectMessage id="/source_c7d802c1fdb033ce5f19bf26" params={{p0: (<Plus className="w-4 h-4" />)}} /></button>
          <button
            onClick={handleExtractLocations}
            disabled={extracting || candidateAction != null || extractRunId != null || recoverable != null}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-accent/30 bg-accent/5 text-accent text-sm rounded-md hover:bg-accent/10 disabled:opacity-50 transition-colors"
          >
            {extracting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {extracting ? <SfProjectMessage2 id="/source_36319fedcc837308386c5222" /> : <SfProjectMessage2 id="/source_5ce5b7a0f86130cd6c615741" />}
          </button>
        </div>
      </div>

      {recoverable && (
        <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
          <div className="flex items-start gap-2 text-sm text-text-primary">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <div className="font-medium">
                {recoverable.safeToResume ? <SfProjectMessage2 id="/source_cf3c33bb7f4fab6aa596a1ec" /> : <SfProjectMessage2 id="/source_ffcf1e75cf8f49e8407b7815" />}
              </div>
              <p className="mt-0.5 text-xs text-text-muted">
                {recoverable.safeToResume
                  ? <SfProjectMessage2 id="/source_15e7e63889de21763208c90c" params={{p0: (`${(recoverable.nextCallIndex)}`), p1: (`${(recoverable.totalCalls)}`)}} />
                  : <SfProjectMessage2 id="/source_8aa8a5bb07393dbb04dfe2fe" />}
              </p>
            </div>
          </div>
          {extractError && <p className="text-xs text-red-400">{extractError}</p>}
          <div className="flex justify-end gap-2">
            <button
              onClick={handleAbandonExtraction}
              disabled={extracting || candidateAction != null}
              className="px-3 py-1.5 text-xs text-text-muted hover:text-text-primary disabled:opacity-40"
            >
              {candidateAction === 'abandon' ? <SfProjectMessage2 id="/source_1d7303ea3ce1416c84f44541" /> : <SfProjectMessage2 id="/source_9bc414b83bc70599d1295f0e" />}
            </button>
            {recoverable.safeToResume && (
              <button
                onClick={handleResumeExtraction}
                disabled={extracting || candidateAction != null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"
              ><SfProjectMessage id="/source_57156f0b544a9a2ee50f36d8" params={{p0: (extracting
                  ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  : <RotateCcw className="h-3.5 w-3.5" />)}} /></button>
            )}
          </div>
        </div>
      )}

      {(extracting || (extractError && !recoverable) || extractRunId != null || candidates.length > 0) && (
        <ExtractionReviewPanel
          title={sfProjectCopy.text("/source_b7270cab0a2ec7e2733f00b6")}
          items={candidates}
          selected={selectedCandidates}
          loading={extracting}
          busy={candidateAction != null}
          error={extractError}
          onToggle={index => setSelectedCandidates(prev => {
            const next = new Set(prev)
            if (next.has(index)) next.delete(index)
            else next.add(index)
            return next
          })}
          onConfirm={handleAdoptLocations}
          onClose={handleAbandonExtraction}
          renderItem={item => (
            <div>
              <div className="font-medium text-sm text-text-primary">{item.name}</div>
              <p className="text-xs text-text-muted mt-0.5">{item.significance || item.description}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {item.tags.map(tag => <span key={tag} className="px-1.5 py-0.5 rounded bg-bg-elevated text-[10px] text-text-muted">{TAG_EMOJI[tag]} {locationTagLabel(lang, tag)}</span>)}
              </div>
            </div>
          )}
        />
      )}

      {/* 树状图视图 */}
      {view === 'tree' && (
        <div className="mb-6">
          <LocationTreeView
            tree={tree}
            onSelect={id => {
              setView('list')
              setExpandedId(id)
            }}
          />
          {locations.length > 0 && (
            <p className="text-xs text-text-muted mt-2 text-center"><SfProjectMessage id="/source_c241ac06fed8e5a5292acb1a" /></p>
          )}
        </div>
      )}

      {/* 列表视图 */}
      {view === 'list' && (
        <div>
          {locations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-text-muted">
              <MapPin className="w-12 h-12 mb-3 opacity-30" />
              <p className="text-sm mb-3"><SfProjectMessage id="/source_f3093e5a96c26f47a1fc28b9" /></p>
              <button
                onClick={() => handleAdd(null)}
                className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white text-sm rounded-md hover:bg-accent-hover transition-colors"
              ><SfProjectMessage id="/source_a79e520bce26748385a1bbc3" params={{p0: (<Plus className="w-4 h-4" />)}} /></button>
            </div>
          ) : (
            listRows.map(({ location, depth }) => renderListItem(location, depth))
          )}
        </div>
      )}
    </div>
  )
}
