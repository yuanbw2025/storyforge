import { useProjectLoadError } from '../../i18n/project-message-state'
import { useTranslation } from '../../i18n'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { useProjectMessageState, preserveProjectUiMessage, renderProjectUiMessage, type ProjectUiMessage } from '../../i18n/project-message-state'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import AcknowledgedTextField from '../shared/AcknowledgedTextField'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import type { LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { useState, useEffect, useMemo, useRef } from 'react'
import { Plus, Trash2, ArrowRight, Sparkles, Loader2, LayoutList, LayoutGrid, Info } from 'lucide-react'
import { useForeshadowStore } from '../../stores/foreshadow'
import { useChapterStore } from '../../stores/chapter'
import { useOutlineStore } from '../../stores/outline'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig } from '../../lib/ai/client'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import {
  abandonForeshadowSuggestionRunV1,
  adoptForeshadowSuggestionCandidateV1,
  generateForeshadowSuggestionCandidateV1,
  readPendingForeshadowSuggestionCandidateV1,
  readRecoverableForeshadowSuggestionRunV1,
  rejectForeshadowSuggestionCandidateV1,
  type ForeshadowSuggestionCandidateV1,
} from '../../lib/agent/run/foreshadow-suggestions-durable'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { resolveCanonicalChapterSequence } from '../../lib/ai/chapter-memory/canonical-chapter-sequence'
import { parseForeshadowEchoChapterIds } from '../../lib/foreshadow/context'
import PromptRunPanel from '../shared/PromptRunPanel'
import ForeshadowKanban from './ForeshadowKanban'
import type { Project, Foreshadow, ForeshadowStatus, ForeshadowType } from '../../lib/types'

const STATUS_LABELS: Record<ForeshadowStatus, { label: string; color: string }> = {
  planned: { get label() { return getSfNativeCaptionCopy().text("/source_0432f842df547db0fb54e622") }, color: 'text-text-muted' },
  planted: { get label() { return getSfNativeCaptionCopy().text("/source_4ab0d89bbdce7e0607fe5661") }, color: 'text-warning' },
  echoed: { get label() { return getSfNativeCaptionCopy().text("/source_ce1328c45787de5d3ddfb053") }, color: 'text-info' },
  resolved: { get label() { return getSfNativeCaptionCopy().text("/source_d1aae1ff56f1e120d441772a") }, color: 'text-success' },
}

const TYPE_LABELS: Record<ForeshadowType, string> = {
  get chekhov() { return getSfNativeCaptionCopy().text("/source_be0e13fb457b48e92e340863") }, get prophecy() { return getSfNativeCaptionCopy().text("/source_57e2ce142083d1dbf1d2d4e6") }, get symbol() { return getSfNativeCaptionCopy().text("/source_a59bf7cf2025312cefe5d616") },
  get character() { return getSfNativeCaptionCopy().text("/source_bf00078cc6ffe4cf51d6dc96") }, get dialogue() { return getSfNativeCaptionCopy().text("/source_39b2da2a7a5a83ab18ab7be9") }, get environment() { return getSfNativeCaptionCopy().text("/source_3967949b2f968d02a3511498") },
  get timeline() { return getSfNativeCaptionCopy().text("/source_e652321357e322e82652029c") }, get 'red-herring'() { return getSfNativeCaptionCopy().text("/source_f3db6babab627058204ee78a") }, get parallel() { return getSfNativeCaptionCopy().text("/source_3fd624877cf2e818d06f8d99") }, get callback() { return getSfNativeCaptionCopy().text("/source_30002d712031d2f93657499f") },
}

const STATUS_FLOW: ForeshadowStatus[] = ['planned', 'planted', 'echoed', 'resolved']

interface Props { project: Project }

export default function ForeshadowPanel({ project }: Props) {
  const { lang } = useTranslation()
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { foreshadows, loadAll: loadForeshadows, addForeshadow, updateForeshadow, deleteForeshadow, updateStatus, loadError: originalError, loadErrorCause } = useForeshadowStore()
  const loadError = useProjectLoadError(originalError, loadErrorCause)
  const projectScope = useMemo(() => ({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }), [project.id, project.activeWorldId, project.activeWorkId])
  const { chapters, loadAll: loadChapters } = useChapterStore()
  const { nodes: outlineNodes, loadAll: loadOutline } = useOutlineStore()
  const { config } = useAIConfigStore()
  const [filterStatus, setFilterStatus] = useState<ForeshadowStatus | 'all'>('all')
  const [selected, setSelected] = useState<number | null>(null)
  const [showAI, setShowAI] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('kanban')
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({})
  const [systemOverride, setSystemOverride] = useState<string | null>(null)
  const [userOverride, setUserOverride] = useState<string | null>(null)
  const [aiCandidate, setAICandidate] = useState<ForeshadowSuggestionCandidateV1 | null>(null)
  const [aiRunId, setAIRunId] = useState<number | null>(null)
  const [selectedCandidates, setSelectedCandidates] = useState<Set<number>>(new Set())
  const [selectionFrozen, setSelectionFrozen] = useState(false)
  const [resumeAdoption, setResumeAdoption] = useState(false)
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [aiBusy, setAIBusy] = useState(false)
  const [aiMessage, setAIMessage] = useProjectMessageState('')
  const ownerKey = JSON.stringify([project.id, project.activeWorldId, project.activeWorkId])
  const deleteView = useRef({ ownerKey, selected })
  deleteView.current = { ownerKey, selected }
  const mounted = useRef(false)
  const deleteOperation = useRef<{ ownerKey: string; id: number } | null>(null)
  const [deleting, setDeleting] = useState<{ ownerKey: string; id: number } | null>(null)
  const [deleteError, setDeleteError] = useState<{ ownerKey: string; id: number; message: ProjectUiMessage } | null>(null)
  const [commandError, setCommandError] = useProjectMessageState('')
  const guarded = async (action: () => void | Promise<unknown>) => {
    const owner = ownerKey
    try {
      await flushPendingEditsV1()
      if (!mounted.current || deleteView.current.ownerKey !== owner) return
      await action()
      if (mounted.current && deleteView.current.ownerKey === owner) setCommandError('')
    } catch (error) {
      if (mounted.current && deleteView.current.ownerKey === owner) setCommandError(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_f82d7428266aab5934944002", '伏笔操作尚未完成。')))
    }
  }
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; deleteOperation.current = null }
  }, [])

  useEffect(() => {
    void Promise.all([loadForeshadows(projectScope), loadChapters(projectScope), loadOutline(projectScope)]).catch(error => {
      if (mounted.current && deleteView.current.ownerKey === ownerKey) setCommandError(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_af450fdd2f4e86007502f3f4", '伏笔资料读取失败。')))
    })
  }, [projectScope, ownerKey, loadForeshadows, loadChapters, loadOutline, setCommandError])

  useEffect(() => {
    if (!projectScope.projectId) return
    let cancelled = false
    setAICandidate(null)
    setAIRunId(null)
    setSelectedCandidates(new Set())
    setSelectionFrozen(false)
    setResumeAdoption(false)
    setUnsafeRunId(null)
    void (async () => {
      const scope = await resolveScopeLike(projectScope)
      const pending = await readPendingForeshadowSuggestionCandidateV1({ scope })
      if (cancelled) return
      if (pending) {
        setAICandidate(pending.candidate)
        setAIRunId(pending.snapshot.run.id)
        setSelectedCandidates(new Set(pending.candidate.suggestions.map((_, index) => index)))
        setShowAI(true)
        setViewMode('list')
        setAIMessage(((p0) => new ProjectCopyText("/source_7da0cf92a6412dbb58d0a2ef", `已恢复 ${p0} 条待确认伏笔候选；没有重复调用模型。`, {p0}))(`${(pending.candidate.suggestions.length)}`))
        return
      }
      const recoverable = await readRecoverableForeshadowSuggestionRunV1({ scope })
      if (cancelled || !recoverable) return
      setShowAI(true)
      setViewMode('list')
      if (recoverable.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setAICandidate(recoverable.candidate)
        setAIRunId(recoverable.snapshot.run.id)
        setSelectedCandidates(new Set(recoverable.selectedIndexes ?? []))
        setSelectionFrozen(true)
        setResumeAdoption(true)
        setAIMessage(new ProjectCopyText("/source_47ac526cebc48f4c013ae3c6", '上次选择已冻结但尚未完成写入；继续确认会沿原运行幂等收敛，不会重复调用模型。'))
      } else if (!recoverable.safeToResume) {
        setUnsafeRunId(recoverable.snapshot.run.id)
        setAIMessage(new ProjectCopyText("/source_6d984aa1eb1a8cdf79a30aa5", '上次建议停在模型结果不可判定窗口，系统不会自动重试。请先放弃旧运行。'))
      }
    })().catch(error => {
      if (!cancelled) setAIMessage(preserveProjectUiMessage(error, error instanceof Error ? error.message : String(error)))
    })
    return () => { cancelled = true }
  }, [projectScope, setAIMessage])

  const projectForeshadows = useMemo(
    () => foreshadows.filter(f => f.projectId === project.id && Reflect.get(f, 'workId') === project.activeWorkId),
    [foreshadows, project.id, project.activeWorkId],
  )
  const projectChapters = useMemo(
    () => chapters.filter(ch => ch.projectId === project.id && Reflect.get(ch, 'workId') === project.activeWorkId && ch.id != null),
    [chapters, project.id, project.activeWorkId],
  )
  const projectOutlineNodes = useMemo(
    () => outlineNodes.filter(node => node.projectId === project.id && Reflect.get(node, 'workId') === project.activeWorkId),
    [outlineNodes, project.id, project.activeWorkId],
  )
  const chapterOptions = useMemo(() => {
    const { sequence } = resolveCanonicalChapterSequence(projectOutlineNodes, projectChapters)
    return sequence
      .filter(entry => entry.chapter.id != null)
      .map((entry, index) => {
        const title = (entry.chapter.title || entry.outlineNode?.title || getSfHelperCopy(lang).text("/source_82477e02e0532c17874bdc2f", {p0: `${(entry.chapter.id)}`})).trim()
        const outlineTitle = entry.outlineNode?.title?.trim()
        const suffix = outlineTitle && outlineTitle !== title ? getSfHelperCopy(lang).text("/source_01ba2cf72a7243892db7ab7b", {p0: `${(outlineTitle)}`}) : ''
        return {
          id: entry.chapter.id!,
          label: `${index + 1}. ${title}${suffix}`,
          title,
        }
      })
  }, [projectChapters, projectOutlineNodes, lang])
  const chapterOptionById = useMemo(
    () => new Map(chapterOptions.map(option => [option.id, option] as const)),
    [chapterOptions],
  )

  const filtered = filterStatus === 'all' ? projectForeshadows : projectForeshadows.filter(f => f.status === filterStatus)
  const selectedF = projectForeshadows.find(f => f.id === selected)
  const localSave = useAuthorRecordSavesV1('foreshadows', selectedF)
  const statusCounts = STATUS_FLOW.reduce<Record<ForeshadowStatus, number>>((acc, status) => {
    acc[status] = projectForeshadows.filter(f => f.status === status).length
    return acc
  }, { planned: 0, planted: 0, echoed: 0, resolved: 0 })

  const handleAdd = async () => {
    const id = await addForeshadow({
      projectId: project.id!, name: getSfHelperCopy().text("/source_3cec08681dc8697f525cf770"), type: 'chekhov', status: 'planned',
      description: '', plantChapterId: null, echoChapterIds: '[]', resolveChapterId: null, notes: '',
    }, projectScope)
    if (mounted.current && deleteView.current.ownerKey === ownerKey) setSelected(id)
  }

  const handleUpdate = (field: keyof Foreshadow, value: string | number | null, expected: unknown = selectedF?.[field], confirmation?: LocalSaveIntentV1) => {
    if (!selectedF?.id) return Promise.reject(new SfProjectCopyError("/source_b0b89fb7b58256fa9e7cecc8", '原伏笔记录已变化，输入已保留。'))
    const expectedPatch = { [field]: expected } as Partial<Foreshadow>
    return confirmation ? updateForeshadow(selectedF.id, { [field]: value }, { scope: projectScope, expected: expectedPatch, confirmation })
      : updateForeshadow(selectedF.id, { [field]: value }, { scope: projectScope, expected: expectedPatch })
  }

  const handleNextStatus = (f: Foreshadow) => {
    const idx = STATUS_FLOW.indexOf(f.status)
    if (idx < STATUS_FLOW.length - 1 && f.id) {
      return updateStatus(f.id, STATUS_FLOW[idx + 1], { scope: projectScope, expected: { status: f.status } })
    }
  }

  const handleDelete = async (id: number) => {
    if (deleteOperation.current?.ownerKey === ownerKey && deleteOperation.current.id === id) return
    const operation = { ownerKey, id }
    deleteOperation.current = operation
    setDeleting(operation)
    setDeleteError(null)
    try {
      await flushPendingEditsV1()
      if (!mounted.current || deleteView.current.ownerKey !== operation.ownerKey) return
      await deleteForeshadow(id)
      if (mounted.current && deleteOperation.current === operation && deleteView.current.ownerKey === operation.ownerKey) {
        setSelected(current => current === id ? null : current)
      }
    } catch (error) {
      if (mounted.current && deleteOperation.current === operation && deleteView.current.ownerKey === operation.ownerKey && deleteView.current.selected === id) {
        setDeleteError({ ...operation, message: preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_e794317d284d3d1fe8e79bfd", '删除伏笔失败，请核对后重试。')) })
      }
    } finally {
      if (mounted.current && deleteOperation.current === operation) {
        deleteOperation.current = null
        setDeleting(null)
      }
    }
  }

  // 获取章节名称
  const getChapterLabel = (chapterId: number) => {
    const option = chapterOptionById.get(chapterId)
    if (option) return option.label
    const ch = projectChapters.find(c => c.id === chapterId)
    if (!ch) return getSfHelperCopy().text("/source_962d0503103b48775a51e2a9",{p0:(`${(chapterId)}`)})
    const node = projectOutlineNodes.find(n => n.id === ch.outlineNodeId)
    return getSfHelperCopy().text("/source_7435274c505e018f8a75d67e",{p0:(`${(ch.title || node?.title || sfDisplayCopy.text("/source_82477e02e0532c17874bdc2f", {p0: (`${(chapterId)}`)}))}`)})
  }

  // 解析 echoChapterIds
  const getEchoIds = (f: Foreshadow): number[] => {
    return parseForeshadowEchoChapterIds(f.echoChapterIds)
  }

  const renderChapterOptions = (currentId?: number | null) => (
    <>
      <option value=""><SfProjectMessage4 id="/source_495b4dd308f47400ccee0333" /></option>
      {chapterOptions.map(ch => (
        <option key={ch.id} value={ch.id}>{ch.label}</option>
      ))}
      {currentId != null && !chapterOptionById.has(currentId) && (
        <option value={currentId}>⚠ {getChapterLabel(currentId)}</option>
      )}
    </>
  )

  // 切换呼应章节
  const toggleEchoChapter = (chapterId: number) => {
    if (!selectedF) return
    const ids = getEchoIds(selectedF)
    const newIds = ids.includes(chapterId)
      ? ids.filter(id => id !== chapterId)
      : [...ids, chapterId]
    return handleUpdate('echoChapterIds', JSON.stringify(newIds))
  }

  // AI 建议伏笔
  const handleAISuggest = async () => {
    if (!isAIConfigReady(resolveRequestConfig(config, { category: 'foreshadow.suggest' }).config)) return
    if (!project.id || aiCandidate || unsafeRunId != null) return
    setShowAI(true)
    setViewMode('list')
    setAIBusy(true)
    setAIMessage('')
    try {
      const scope = await resolveScopeLike(projectScope)
      const generated = await generateForeshadowSuggestionCandidateV1({
        scope,
        worldGroupId: null,
        aiConfig: config,
        options: {
          parameterValues: Object.keys(parameterValues).length > 0 ? parameterValues : undefined,
          overrides: (systemOverride != null || userOverride != null) ? {
            systemPrompt: systemOverride ?? undefined,
            userPromptTemplate: userOverride ?? undefined,
          } : undefined,
        },
      })
      setAICandidate(generated.candidate)
      setAIRunId(generated.snapshot.run.id)
      setSelectedCandidates(new Set(generated.candidate.suggestions.map((_, index) => index)))
      setSelectionFrozen(false)
      setResumeAdoption(false)
      setAIMessage(generated.candidate.suggestions.length
        ? ((p0) => new ProjectCopyText("/source_6bf45f7bbd2e8ad9319793ed", `生成 ${p0} 条严格候选；可取消不采纳项后批次确认。`, {p0}))(`${(generated.candidate.suggestions.length)}`)
        : new ProjectCopyText("/source_ff942b5f727b685446ed51c2", '没有生成可靠的新伏笔；确认空批次即可留下完整审计回执。'))
    } catch (error) {
      setAIMessage(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_a55dcf8c8e1ef2588ba0c275", '伏笔建议失败')))
      const scope = await resolveScopeLike(projectScope)
      const pending = await readPendingForeshadowSuggestionCandidateV1({ scope }).catch(() => null)
      if (pending) {
        setAICandidate(pending.candidate)
        setAIRunId(pending.snapshot.run.id)
        setSelectedCandidates(new Set(pending.candidate.suggestions.map((_, index) => index)))
        setAIMessage(((p0) => new ProjectCopyText("/source_7da0cf92a6412dbb58d0a2ef", `已恢复 ${p0} 条待确认伏笔候选；没有重复调用模型。`, {p0}))(`${(pending.candidate.suggestions.length)}`))
      } else {
        const recoverable = await readRecoverableForeshadowSuggestionRunV1({ scope }).catch(() => null)
        if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
          setAICandidate(recoverable.candidate)
          setAIRunId(recoverable.snapshot.run.id)
          setSelectedCandidates(new Set(recoverable.selectedIndexes ?? []))
          setSelectionFrozen(true)
          setResumeAdoption(true)
        } else if (recoverable && !recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id)
        }
      }
    } finally {
      setAIBusy(false)
    }
  }

  const handleAcceptSuggestions = async () => {
    if (!project.id || aiRunId == null || !aiCandidate) return
    setAIBusy(true)
    setAIMessage('')
    try {
      const scope = await resolveScopeLike(projectScope)
      const result = await adoptForeshadowSuggestionCandidateV1({
        scope,
        runId: aiRunId,
        ...(resumeAdoption ? {} : { selectedIndexes: [...selectedCandidates] }),
      })
      await loadForeshadows(scope)
      setAICandidate(null)
      setAIRunId(null)
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setResumeAdoption(false)
      setAIMessage(((p0) => new ProjectCopyText("/source_bd7c86f48c505a7bc85b201d", `已原子写入 ${p0} 条伏笔并完成终验。`, {p0}))(`${(result.written)}`))
    } catch (error) {
      setAIMessage(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_f264e05d4e699f6dd84bcaff", '确认伏笔失败')))
      const scope = await resolveScopeLike(projectScope)
      const recoverable = await readRecoverableForeshadowSuggestionRunV1({ scope }).catch(() => null)
      if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setAICandidate(recoverable.candidate)
        setAIRunId(recoverable.snapshot.run.id)
        setSelectedCandidates(new Set(recoverable.selectedIndexes ?? []))
        setSelectionFrozen(true)
        setResumeAdoption(true)
      }
    } finally {
      setAIBusy(false)
    }
  }

  const handleRejectSuggestions = async () => {
    if (!project.id || aiRunId == null || !aiCandidate || selectionFrozen) return
    setAIBusy(true)
    try {
      const scope = await resolveScopeLike(projectScope)
      await rejectForeshadowSuggestionCandidateV1({ scope, runId: aiRunId })
      setAICandidate(null)
      setAIRunId(null)
      setSelectedCandidates(new Set())
      setAIMessage(new ProjectCopyText("/source_d2c227713a9d747be708437e", '已拒绝本批候选；正式伏笔没有写入。'))
    } catch (error) {
      setAIMessage(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_92a46555845282cde7585fb1", '拒绝伏笔失败')))
    } finally {
      setAIBusy(false)
    }
  }

  const handleAbandonUnsafeRun = async () => {
    if (!project.id || unsafeRunId == null || aiBusy) return
    setAIBusy(true)
    try {
      const scope = await resolveScopeLike(projectScope)
      await abandonForeshadowSuggestionRunV1({ scope, runId: unsafeRunId })
      setUnsafeRunId(null)
      setAIMessage(new ProjectCopyText("/source_56303febe43049a9390fa668", '已放弃结果不可判定的旧运行，可以重新生成。'))
    } catch (error) {
      setAIMessage(preserveProjectUiMessage(error, error instanceof Error ? error.message : new ProjectCopyText("/source_ffd8b6c97392636d554ed096", '放弃伏笔运行失败')))
    } finally {
      setAIBusy(false)
    }
  }

  return (
    <div className="min-h-full bg-bg-base/30 px-8 py-8">
      <div className="mx-auto max-w-7xl space-y-6">
      {/* 顶部工具栏 */}
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-text-muted"><SfProjectMessage3 id="/source_cef4af61b150490de762f0da" /></p>
          <h1 className="mt-3 font-serif text-4xl font-semibold tracking-wide text-text-primary"><SfProjectMessage id="/source_4f0ecd011243f528ae794ed4" /></h1>
          <p className="mt-3 text-sm text-text-secondary"><SfProjectMessage id="/source_2fe3d70f022caaee0ee42082" params={{p0: (projectForeshadows.length), p1: (' '), p2: (<span className="text-error"><SfProjectMessage id="/source_0fa1bb9648aa2829e01a7773" params={{p0: (statusCounts.planted)}} /></span>), p3: (' '), p4: (<span className="text-warning"><SfProjectMessage id="/source_93b66546ea0739fa7aafbae3" params={{p0: (statusCounts.echoed)}} /></span>), p5: (' '), p6: (<span className="text-success"><SfProjectMessage id="/source_52869d99d0886675e23eb310" params={{p0: (statusCounts.resolved)}} /></span>)}} /></p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => { void guarded(handleAISuggest) }}
            disabled={aiBusy || aiCandidate != null || unsafeRunId != null || !isAIConfigReady(resolveRequestConfig(config, { category: 'foreshadow.suggest' }).config)}
            className="flex items-center gap-1.5 rounded-md border border-border bg-bg-elevated px-3 py-2 text-sm text-text-secondary transition-colors hover:text-accent disabled:opacity-40"
            title={sfProjectCopy.text("/source_b8926593e89b168f9391d062")}><SfProjectMessage id="/source_fc93c42d0ba5cdead9bd2ccb" params={{p0: (aiBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />)}} /></button>
          <button onClick={() => { void guarded(handleAdd) }}
            className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"><SfProjectMessage id="/source_3ccaa89241891c936382bd24" params={{p0: (<Plus className="w-4 h-4" />)}} /></button>
        </div>
      </div>

      {/* CF-6: 讲清伏笔的作用边界，避免用户以为会自动插入已写正文 */}
      <div className="flex items-start gap-2 rounded-lg border border-accent/20 bg-accent/5 px-4 py-3 text-xs text-text-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
        <div className="space-y-0.5">
          <p><SfProjectMessage id="/source_7b55c405e0a15470fe7bd48b" params={{p0: (<strong><SfProjectMessage id="/source_a411231e62a60a9644dfea25" /></strong>), p1: (<strong><SfProjectMessage id="/source_db8f3148363a682aaa546c3e" /></strong>)}} /></p>
          <p><SfProjectMessage id="/source_634af85eb2527ad5c9b66019" /></p>
        </div>
      </div>

      <div className="rounded-lg border border-accent/20 bg-accent/5 p-3 text-xs leading-relaxed text-text-secondary">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-accent" />
          <div className="space-y-1">
            <p><SfProjectMessage id="/source_7d431a831b4e09981cc0d1bb" params={{p0: (<strong className="text-text-primary"><SfProjectMessage id="/source_3278834ec367c29e4bab6bd8" /></strong>)}} /></p>
            <p><SfProjectMessage id="/source_75681eb34ea8482305647c9b" /></p>
            <p><SfProjectMessage id="/source_d873b49c82f3759c4fb1b30c" /></p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-border pt-4">
        {/* 视图切换 */}
        <div className="flex items-center gap-1 bg-bg-elevated rounded-lg p-0.5">
          <button
            onClick={() => { void guarded(() => setViewMode('list')) }}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md transition ${
              viewMode === 'list' ? 'bg-bg-surface text-accent shadow-sm' : 'text-text-muted hover:text-text-primary'
            }`}
            title={sfProjectCopy.text("/source_d56220435194bc1e2cab3f95")}
          ><SfProjectMessage id="/source_c5aa99edfac338adac49adae" params={{p0: (<LayoutList className="w-3.5 h-3.5" />)}} /></button>
          <button
            onClick={() => { void guarded(() => setViewMode('kanban')) }}
            className={`flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md transition ${
              viewMode === 'kanban' ? 'bg-bg-surface text-accent shadow-sm' : 'text-text-muted hover:text-text-primary'
            }`}
            title={sfProjectCopy.text("/source_85c98c4536c9575fb3b5e747")}
          ><SfProjectMessage id="/source_7adc1b1a4f973f5582d41faf" params={{p0: (<LayoutGrid className="w-3.5 h-3.5" />)}} /></button>
        </div>
      </div>

      {(commandError || loadError) && <p role="alert" className="text-sm text-error">{commandError || loadError}
        {loadError && <button type="button" className="ml-2 underline" onClick={() => { void guarded(() => loadForeshadows(projectScope)) }}><SfProjectMessage id="/source_408dcb2a31c3b4a749bf5e35" /></button>}
      </p>}
      {/* 看板视图 */}
      {viewMode === 'kanban' ? (
        <ForeshadowKanban key={ownerKey} scope={projectScope} onSelectForeshadow={(id) => { void guarded(() => { setSelected(id); setViewMode('list') }) }} />
      ) : (
      <div className="flex gap-4">
      {/* 左侧列表 */}
      <div className="w-60 shrink-0 space-y-2">

        {/* 状态筛选 */}
        <div className="flex flex-wrap gap-1">
          <button onClick={() => { void guarded(() => setFilterStatus('all')) }}
            className={`px-2 py-1 text-xs rounded ${filterStatus === 'all' ? 'bg-accent text-white' : 'bg-bg-elevated text-text-muted'}`}>
            <SfProjectMessage4 id="/source_d1be592b3d51d16781c3dee9" /></button>
          {STATUS_FLOW.map(s => (
            <button key={s} onClick={() => { void guarded(() => setFilterStatus(s)) }}
              className={`px-2 py-1 text-xs rounded ${filterStatus === s ? 'bg-accent text-white' : 'bg-bg-elevated text-text-muted'}`}>
              {STATUS_LABELS[s].label}
            </button>
          ))}
        </div>

        {filtered.map(f => (
          <button key={f.id} onClick={() => { void guarded(() => { setSelected(f.id!); setShowAI(false) }) }}
            className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
              selected === f.id ? 'bg-accent/10 text-accent border border-accent/30' : 'bg-bg-surface text-text-secondary hover:bg-bg-hover'
            }`}>
            <div className="font-medium truncate">{f.name}</div>
            <div className="flex items-center gap-2 text-xs text-text-muted">
              <span>{TYPE_LABELS[f.type]?.split(' ')[0]}</span>
              <span className={STATUS_LABELS[f.status].color}>{STATUS_LABELS[f.status].label}</span>
            </div>
          </button>
        ))}
      </div>

      {/* 右侧编辑 */}
      <div className="flex-1 space-y-4">
        {/* AI 建议区域 */}
        {showAI && (
          <div className="bg-bg-surface border border-accent/20 rounded-lg p-4 space-y-3">
            <h3 className="text-sm font-semibold text-accent mb-2 flex items-center gap-1.5"><SfProjectMessage id="/source_5dc94c12fef3a0c0f6e69008" params={{p0: (<Sparkles className="w-4 h-4" />)}} /></h3>
            <PromptRunPanel
              moduleKey="foreshadow.generate"
              parameterValues={parameterValues}
              onParamChange={setParameterValues}
              systemOverride={systemOverride}
              onSystemOverrideChange={setSystemOverride}
              userOverride={userOverride}
              onUserOverrideChange={setUserOverride}
            />
            {aiBusy && (
              <div className="flex items-center gap-2 text-xs text-accent"><SfProjectMessage id="/source_f7a295edc8b69bd9da3b7af3" params={{p0: (<Loader2 className="w-3.5 h-3.5 animate-spin" />)}} /></div>
            )}
            {aiMessage && <div className="text-xs text-text-muted">{aiMessage}</div>}
            {unsafeRunId != null && (
              <button onClick={handleAbandonUnsafeRun} disabled={aiBusy}
                className="rounded border border-error/40 px-3 py-1.5 text-xs text-error disabled:opacity-40">
                <SfProjectMessage id="/source_72b1b818be27da3a386b72ba" /></button>
            )}
            {aiCandidate && (
              <div className="space-y-2">
                {aiCandidate.suggestions.map((candidate, index) => (
                  <label key={`${candidate.name}:${index}`}
                    className={`block rounded-lg border p-3 ${selectedCandidates.has(index) ? 'border-accent/30 bg-accent/5' : 'border-border opacity-60'}`}>
                    <div className="flex items-start gap-3">
                      <input type="checkbox" aria-label={sfProjectCopy2.text("/source_f297df7ef6b598cfb375ecbd", {p0: (`${(index + 1)}`)})}
                        checked={selectedCandidates.has(index)} disabled={selectionFrozen || aiBusy}
                        onChange={event => setSelectedCandidates(current => {
                          const next = new Set(current)
                          if (event.target.checked) next.add(index)
                          else next.delete(index)
                          return next
                        })} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-text-primary">{candidate.name}</p>
                        <p className="mt-0.5 text-xs text-accent">{TYPE_LABELS[candidate.type]}</p>
                        <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">{candidate.description}</p>
                      </div>
                    </div>
                  </label>
                ))}
                <div className="flex justify-end gap-2 pt-1">
                  {!selectionFrozen && (
                    <button onClick={() => { void guarded(handleRejectSuggestions) }} disabled={aiBusy}
                      className="rounded border border-border px-3 py-1.5 text-xs text-text-secondary disabled:opacity-40">
                      <SfProjectMessage id="/source_23f0c4dcaa94eda8a8fbbc49" /></button>
                  )}
                  <button onClick={() => { void guarded(handleAcceptSuggestions) }}
                    aria-label={sfProjectCopy.text("/source_1101bdfc06ed3ac52b1d1ffe")}
                    disabled={aiBusy || (!resumeAdoption && aiCandidate.suggestions.length > 0 && selectedCandidates.size === 0)}
                    className="rounded bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40">
                    {resumeAdoption ? <SfProjectMessage2 id="/source_7d02ce4ef76df04a53c04ad1" /> : <SfProjectMessage2 id="/source_04aef96e0c3c060e2e28bcdf" params={{p0: (`${(selectedCandidates.size)}`)}} />}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {selectedF ? (
          <div key={selectedF.id} className="bg-bg-surface border border-border rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <AcknowledgedTextField input label={sfProjectCopy.text("/source_1de6a15bc5c59f618d33ab16")} localSave={localSave('name')} value={selectedF.name} onCommit={(value, expected, confirmation) => handleUpdate('name', value, expected, confirmation)}
                className="text-lg font-bold bg-transparent text-text-primary border-none outline-none" />
              <div className="flex items-center gap-2">
                <button onClick={() => { void guarded(() => handleNextStatus(selectedF)) }}
                  disabled={selectedF.status === 'resolved'}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-bg-elevated text-text-secondary rounded hover:text-accent disabled:opacity-30"><SfProjectMessage id="/source_6ef1e766e1220e3c9afb8df8" params={{p0: (<ArrowRight className="w-3 h-3" />)}} /></button>
                <button onClick={() => { void handleDelete(selectedF.id!) }} aria-label={sfProjectCopy.text("/source_525def1728dfb3bc2232227b")}
                  disabled={deleting?.ownerKey === ownerKey && deleting.id === selectedF.id}
                  className="text-text-muted hover:text-error disabled:opacity-40"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>

            {deleteError?.ownerKey === ownerKey && deleteError.id === selectedF.id && (
              <p role="alert" className="text-sm text-error">{renderProjectUiMessage(deleteError.message)()}</p>
            )}

            <div className="flex gap-3">
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage3 id="/source_7b656ed69c4053d6ec19aeb6" /></label>
                <select value={selectedF.type} onChange={e => { const value = e.target.value; void guarded(() => handleUpdate('type', value)) }}
                  className="px-2 py-1.5 bg-bg-elevated text-text-secondary text-xs rounded border border-border">
                  {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage4 id="/source_e0a17c9963046f3ca48d2f61" /></label>
                <span className={`text-sm ${STATUS_LABELS[selectedF.status].color}`}>
                  {STATUS_LABELS[selectedF.status].label}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_a8677d20572b6ad717650437" /></label>
              <AcknowledgedTextField markdownRead label={sfProjectCopy.text("/source_a8677d20572b6ad717650437")} localSave={localSave('description')} value={selectedF.description} onCommit={(value, expected, confirmation) => handleUpdate('description', value, expected, confirmation)}
                rows={4} className="w-full p-2 bg-bg-base border border-border rounded text-sm text-text-primary resize-y focus:outline-none focus:border-accent" />
            </div>

            {/* 章节关联区域 */}
            <div className="border-t border-border pt-3 space-y-3">
              <h4 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_2593211e462c03e225310f8c" /></h4>

              {/* 埋设章节 */}
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_ef7ac1425b253171b3ac43c0" /></label>
                <select
                  value={selectedF.plantChapterId ?? ''}
                  onChange={e => { const value = e.target.value ? Number(e.target.value) : null; void guarded(() => handleUpdate('plantChapterId', value)) }}
                  className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary">
                  {renderChapterOptions(selectedF.plantChapterId)}
                </select>
              </div>

              {/* 呼应章节（多选） */}
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_41d565183460b3dc56a822ef" /></label>
                {chapterOptions.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-bg-base border border-border rounded">
                    {chapterOptions.map(ch => {
                      const isSelected = getEchoIds(selectedF).includes(ch.id)
                      return (
                        <button key={ch.id} onClick={() => { void guarded(() => toggleEchoChapter(ch.id)) }}
                          className={`px-2 py-1 text-xs rounded transition-colors ${
                            isSelected ? 'bg-accent text-white' : 'bg-bg-elevated text-text-muted hover:text-text-primary'
                          }`}>
                          {ch.label}
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-text-muted"><SfProjectMessage id="/source_d36cb8c7b3ce7cca548f6924" /></p>
                )}
                {getEchoIds(selectedF).some(id => !chapterOptionById.has(id)) && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-xs text-warning">
                    {getEchoIds(selectedF).filter(id => !chapterOptionById.has(id)).map(id => (
                      <button
                        key={id}
                        onClick={() => { void guarded(() => toggleEchoChapter(id)) }}
                        className="rounded border border-warning/40 bg-warning/10 px-2 py-0.5 hover:bg-warning/20"
                        title={sfProjectCopy.text("/source_8e195d48852167bb904a7cf0")}
                      >
                        ⚠ {getChapterLabel(id)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 回收章节 */}
              <div>
                <label className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_cf14c2b876490896cb1e9ed7" /></label>
                <select
                  value={selectedF.resolveChapterId ?? ''}
                  onChange={e => { const value = e.target.value ? Number(e.target.value) : null; void guarded(() => handleUpdate('resolveChapterId', value)) }}
                  className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm text-text-primary">
                  {renderChapterOptions(selectedF.resolveChapterId)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-text-muted mb-1"><SfProjectMessage3 id="/source_49c08d4f97c7ace3f1eff711" /></label>
              <AcknowledgedTextField markdownRead label={sfProjectCopy.text("/source_abaa2a5b8dfb2521df6e8c4e")} localSave={localSave('notes')} value={selectedF.notes} onCommit={(value, expected, confirmation) => handleUpdate('notes', value, expected, confirmation)}
                rows={2} className="w-full p-2 bg-bg-base border border-border rounded text-xs text-text-muted resize-y focus:outline-none focus:border-accent" />
            </div>
          </div>
        ) : !showAI ? (
          <div className="flex items-center justify-center h-64 text-text-muted text-sm">
            <SfProjectMessage id="/source_240d22e682694d2ce8a4487f" /></div>
        ) : null}
      </div>
    </div>
      )}
      </div>
    </div>
  )
}
