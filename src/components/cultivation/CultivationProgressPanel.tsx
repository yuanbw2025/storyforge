import { useTranslation } from '../../i18n'
import { projectUiMessageText, type ProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyText as SfFeedbackText2 } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useState } from 'react'
import { BookOpen, Check, GitBranch, Loader2, Sparkles, Trash2, X } from 'lucide-react'
import type { Project } from '../../lib/types'
import { cultivationStageTiers, parseCultivationStages } from '../../lib/types'
import { resolveCanonicalChapterSequence } from '../../lib/ai/chapter-memory/canonical-chapter-sequence'
import {
  abandonCultivationProgressExtractionRunV1,
  adoptCultivationProgressExtractionCandidateV1,
  generateCultivationProgressExtractionCandidateV1,
  readPendingCultivationProgressExtractionCandidateV1,
  readRecoverableCultivationProgressExtractionRunV1,
  rejectCultivationProgressExtractionCandidateV1,
  type CultivationProgressExtractionCandidateV1,
} from '../../lib/agent/run/cultivation-progress-extraction-durable'
import { htmlToPlainText } from '../../lib/utils/html'
import { resolveRequestConfig } from '../../lib/ai/client'
import { getAIConfigRequiredCopy, isAIConfigReady } from '../../lib/ai/config-readiness'
import { resolveScopeLike } from '../../lib/workspace/scope'
import { useAIConfigStore } from '../../stores/ai-config'
import { useChapterStore } from '../../stores/chapter'
import { useCharacterStore } from '../../stores/character'
import { useCultivationStore } from '../../stores/cultivation'
import { useCultivationProgressStore } from '../../stores/cultivation-progress'
import { useOutlineStore } from '../../stores/outline'
import { useProjectStore } from '../../stores/project'
import { useDialog } from '../shared/Dialog'
import { useActiveWork } from '../../hooks/useActiveWork'



export default function CultivationProgressPanel({ project }: { project: Project }) {
 const sfDisplayCopy=useSfDisplayCopy()
const TRANSITION_LABELS = {
  enter: sfDisplayCopy.text("/source_9ec01712a40ce1ec7124cf03"),
  advance: sfDisplayCopy.text("/source_61191b616cdbf6e3a6308fac"),
  regress: sfDisplayCopy.text("/source_5524d56c03afb14e0f6823f5"),
  switch: sfDisplayCopy.text("/source_36dfbcebb821addfe191a8c4"),
} as const

  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const dialog = useDialog()
  const aiConfig = useAIConfigStore(state => state.config)
  const chapters = useChapterStore(state => state.chapters)
  const loadChapters = useChapterStore(state => state.loadAll)
  const outlineNodes = useOutlineStore(state => state.nodes)
  const loadOutline = useOutlineStore(state => state.loadAll)
  const characters = useCharacterStore(state => state.characters)
  const loadCharacters = useCharacterStore(state => state.loadAll)
  const systems = useCultivationStore(state => state.systems)
  const loadSystems = useCultivationStore(state => state.loadAll)
  const { events, loadAll: loadEvents, deleteEvent } = useCultivationProgressStore()
  const updateActiveWork = useProjectStore(state => state.updateActiveWork)
  const activeWork = useActiveWork(project)

  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null)
  const [selectedCharacterId, setSelectedCharacterId] = useState<number | null>(null)
  const [extractCandidate, setExtractCandidate] = useState<CultivationProgressExtractionCandidateV1 | null>(null)
  const [extractRunId, setExtractRunId] = useState<number | null>(null)
  const [selectedCandidates, setSelectedCandidates] = useState<Set<number>>(new Set())
  const [selectionFrozen, setSelectionFrozen] = useState(false)
  const [resumeAdoption, setResumeAdoption] = useState(false)
  const [unsafeRunId, setUnsafeRunId] = useState<number | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [message, setMessage] = useSfProjectMessageState('')

  const chapterScope = useChapterStore(state => state.loadedScope)
  const outlineScope = useOutlineStore(state => state.loadedScope)
  const characterScope = useCharacterStore(state => state.loadedScope)
  const systemsScope = useCultivationStore(state => state.loadedScope)
  const [readRetry, setReadRetry] = useState(0)
  const readIdentity = `${project.id}:${project.activeWorldId}:${project.activeWorkId}`
  const [read, setRead] = useState<{ identity: string; ready: boolean; error: ProjectUiMessage | null } | null>(null)
  const scopeMatches = (scope: typeof chapterScope, work: boolean) => scope != null && scope.projectId === project.id
    && (project.activeWorldId == null || scope.worldId === project.activeWorldId)
    && (!work || project.activeWorkId == null || scope.workId === project.activeWorkId)
  const readReady = read?.identity === readIdentity && read.ready
    && scopeMatches(chapterScope, true) && scopeMatches(outlineScope, true)
    && scopeMatches(characterScope, false) && scopeMatches(systemsScope, false)
  const readError = read?.error ? projectUiMessageText(read.error, lang) : (read?.ready && !readReady ? sfProjectCopy.text('/source_c126e4b3beff0e204a0dccdd') : null)
  useEffect(() => {
    if (!project.id) return
    let active = true
    setRead({ identity: readIdentity, ready: false, error: null })
    void Promise.all([loadChapters(project.id), loadOutline(project.id), loadCharacters(project.id), loadSystems(project.id), loadEvents(project.id)]).then(() => {
      const outline = useOutlineStore.getState(), character = useCharacterStore.getState()
      if (outline.loadError) throw outline.loadErrorCause ?? new Error(outline.loadError)
      if (character.loadError) throw character.loadFailure?.cause ?? new Error(character.loadError)
      const error = useCultivationStore.getState().loadError
      if (error) throw new Error(error)
      if (active) setRead({ identity: readIdentity, ready: true, error: null })
    }).catch(error => {
      if (active) setRead({ identity: readIdentity, ready: false, error: preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error)) })
    })
    return () => { active = false }
  }, [loadChapters, loadCharacters, loadEvents, loadOutline, loadSystems, project.id, readIdentity, readRetry])

  useEffect(() => {
    if (!project.id) return
    let cancelled = false
    setExtractCandidate(null)
    setExtractRunId(null)
    setSelectedCandidates(new Set())
    setSelectionFrozen(false)
    setResumeAdoption(false)
    setUnsafeRunId(null)
    void (async () => {
      const scope = await resolveScopeLike(project.id!)
      const pending = await readPendingCultivationProgressExtractionCandidateV1({ scope })
      if (cancelled) return
      if (pending) {
        setExtractCandidate(pending.candidate)
        setExtractRunId(pending.snapshot.run.id)
        setSelectedChapterId(pending.candidate.chapterId)
        setSelectedCandidates(new Set(pending.candidate.events.map((_, index) => index)))
        setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_5f251572e568e9494c97b76e", `已恢复 ${sfFeedbackP0} 条待确认修炼候选；没有重复调用模型。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(pending.candidate.events.length)))
        return
      }
      const recoverable = await readRecoverableCultivationProgressExtractionRunV1({ scope })
      if (cancelled || !recoverable) return
      if (recoverable.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setExtractCandidate(recoverable.candidate)
        setExtractRunId(recoverable.snapshot.run.id)
        setSelectedChapterId(recoverable.candidate.chapterId)
        setSelectedCandidates(new Set(recoverable.selectedIndexes ?? []))
        setSelectionFrozen(true)
        setResumeAdoption(true)
        setMessage(new SfProjectCopyText("/source_47ac526cebc48f4c013ae3c6", '上次选择已冻结但尚未完成写入；继续确认会沿原运行幂等收敛，不会重复调用模型。'))
      } else if (!recoverable.safeToResume) {
        setUnsafeRunId(recoverable.snapshot.run.id)
        setMessage(new SfProjectCopyText("/source_b6a5f89ab1e6a636c84dc867", '上次分析停在模型结果不可判定窗口，系统不会自动重试。请先放弃旧运行。'))
      }
    })().catch(error => {
      if (!cancelled) setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : String(error)))
    })
    return () => { cancelled = true }
  }, [project.id, project.activeWorldId, project.activeWorkId, setMessage])

  const sequence = useMemo(
    () => resolveCanonicalChapterSequence(outlineNodes, chapters).sequence,
    [chapters, outlineNodes],
  )
  const chapterOrder = useMemo(() => {
    const result = new Map<number, number>()
    sequence.forEach((entry, index) => {
      if (entry.chapter.id != null) result.set(entry.chapter.id, index)
    })
    return result
  }, [sequence])
  const writtenChapters = useMemo(() => sequence
    .map(entry => entry.chapter)
    .filter(chapter => chapter.id != null && htmlToPlainText(chapter.content || '').trim().length >= 20),
  [sequence])
  const trackableCharacters = useMemo(() => characters
    .filter(character => character.id != null && character.cultivationSystemId != null)
    .sort((left, right) => {
      if (left.roleWeight === 'main' && right.roleWeight !== 'main') return -1
      if (left.roleWeight !== 'main' && right.roleWeight === 'main') return 1
      return left.name.localeCompare(right.name, 'zh-CN')
    }),
  [characters])

  useEffect(() => {
    if (readReady && selectedChapterId == null && writtenChapters[0]?.id != null) {
      setSelectedChapterId(writtenChapters[0].id)
    }
  }, [readReady, selectedChapterId, writtenChapters])
  useEffect(() => {
    if (readReady && (
      selectedCharacterId == null
      || !trackableCharacters.some(character => character.id === selectedCharacterId)
    )) {
      setSelectedCharacterId(trackableCharacters[0]?.id ?? null)
    }
  }, [readReady, selectedCharacterId, trackableCharacters])

  const selectedCharacter = trackableCharacters.find(character => character.id === selectedCharacterId)
  const selectedSystem = systems.find(system => system.id === selectedCharacter?.cultivationSystemId)
  const selectedStages = parseCultivationStages(selectedSystem?.stages)
  const tiers = cultivationStageTiers(selectedStages)
  const selectedEvents = events
    .filter(event => event.characterId === selectedCharacterId)
    .sort((left, right) => {
      const leftOrder = left.sourceChapterId == null
        ? Number.MAX_SAFE_INTEGER
        : chapterOrder.get(left.sourceChapterId) ?? Number.MAX_SAFE_INTEGER
      const rightOrder = right.sourceChapterId == null
        ? Number.MAX_SAFE_INTEGER
        : chapterOrder.get(right.sourceChapterId) ?? Number.MAX_SAFE_INTEGER
      return leftOrder - rightOrder || left.sourceOffset - right.sourceOffset
    })
  const confirmed = selectedEvents.filter(event => event.status === 'confirmed')
  const current = confirmed[confirmed.length - 1]
  const visited = new Set(confirmed.map(event => event.stageId).filter((id): id is string => Boolean(id)))

  const analyze = async () => {
    const chapter = chapters.find(row => row.id === selectedChapterId)
    if (!chapter || !project.id || extractCandidate || unsafeRunId != null) return
    const effective = resolveRequestConfig(aiConfig, { category: 'cultivation.progress' }).config
    if (!isAIConfigReady(effective)) {
      setMessage(getAIConfigRequiredCopy(effective))
      return
    }
    const outline = outlineNodes.find(node => node.id === chapter.outlineNodeId)
    const worldGroupId = outline?.worldGroupId ?? null
    setAnalyzing(true)
    setMessage('')
    try {
      const scope = await resolveScopeLike(project.id)
      const generated = await generateCultivationProgressExtractionCandidateV1({
        scope,
        chapterId: chapter.id!,
        worldGroupId,
        aiConfig,
      })
      setExtractCandidate(generated.candidate)
      setExtractRunId(generated.snapshot.run.id)
      setSelectedCandidates(new Set(generated.candidate.events.map((_, index) => index)))
      setSelectionFrozen(false)
      setResumeAdoption(false)
      setMessage(generated.candidate.events.length
        ? ((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_68b8ab78f631778998b3f618", `发现 ${sfFeedbackP0} 条严格证据候选；可取消不采纳项后批次确认。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(generated.candidate.events.length))
        : new SfFeedbackText("/source_dd836a415799e5952aa02cad", '没有发现可可靠确认的境界变化；确认空批次即可留下完整审计回执。'))
    } catch (error) {
      setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_304b75c2c7f55425697289c4", '分析失败')))
      const scope = await resolveScopeLike(project.id)
      const pending = await readPendingCultivationProgressExtractionCandidateV1({ scope }).catch(() => null)
      if (pending) {
        setExtractCandidate(pending.candidate)
        setExtractRunId(pending.snapshot.run.id)
        setSelectedCandidates(new Set(pending.candidate.events.map((_, index) => index)))
        setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_5f251572e568e9494c97b76e", `已恢复 ${sfFeedbackP0} 条待确认修炼候选；没有重复调用模型。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(pending.candidate.events.length)))
      } else {
        const recoverable = await readRecoverableCultivationProgressExtractionRunV1({ scope }).catch(() => null)
        if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
          setExtractCandidate(recoverable.candidate)
          setExtractRunId(recoverable.snapshot.run.id)
          setSelectedCandidates(new Set(recoverable.selectedIndexes ?? []))
          setSelectionFrozen(true)
          setResumeAdoption(true)
        } else if (recoverable && !recoverable.safeToResume) {
          setUnsafeRunId(recoverable.snapshot.run.id)
        }
      }
    } finally {
      setAnalyzing(false)
    }
  }

  const accept = async () => {
    if (!project.id || extractRunId == null || !extractCandidate) return
    setAnalyzing(true)
    setMessage('')
    try {
      const scope = await resolveScopeLike(project.id)
      const result = await adoptCultivationProgressExtractionCandidateV1({
        scope,
        runId: extractRunId,
        ...(resumeAdoption ? {} : { selectedIndexes: [...selectedCandidates] }),
      })
      await loadEvents(project.id)
      const firstSelected = [...selectedCandidates][0]
      if (firstSelected != null) setSelectedCharacterId(extractCandidate.events[firstSelected]?.characterId ?? null)
      setExtractCandidate(null)
      setExtractRunId(null)
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setResumeAdoption(false)
      setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_5d6b2f00216aa78e26955a65", `已原子写入 ${sfFeedbackP0} 条修炼历程并完成终验。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(result.written)))
    } catch (error) {
      setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_c33f6fccc13f5d853b8b84c4", '确认失败')))
      const scope = await resolveScopeLike(project.id)
      const recoverable = await readRecoverableCultivationProgressExtractionRunV1({ scope }).catch(() => null)
      if (recoverable?.safeToResume && recoverable.candidate && recoverable.adoptionPending) {
        setExtractCandidate(recoverable.candidate)
        setExtractRunId(recoverable.snapshot.run.id)
        setSelectedCandidates(new Set(recoverable.selectedIndexes ?? []))
        setSelectionFrozen(true)
        setResumeAdoption(true)
      }
    } finally {
      setAnalyzing(false)
    }
  }

  const reject = async () => {
    if (!project.id || extractRunId == null || !extractCandidate || selectionFrozen) return
    setAnalyzing(true)
    try {
      const scope = await resolveScopeLike(project.id)
      await rejectCultivationProgressExtractionCandidateV1({ scope, runId: extractRunId })
      setExtractCandidate(null)
      setExtractRunId(null)
      setSelectedCandidates(new Set())
      setMessage(new SfProjectCopyText("/source_ceab82882fe8a54007d79cda", '已拒绝本批候选；正式修炼历程没有写入。'))
    } catch (error) {
      setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_22757b0e352559156729647c", '拒绝失败')))
    } finally {
      setAnalyzing(false)
    }
  }

  const abandonUnsafe = async () => {
    if (!project.id || unsafeRunId == null || analyzing) return
    setAnalyzing(true)
    try {
      const scope = await resolveScopeLike(project.id)
      await abandonCultivationProgressExtractionRunV1({ scope, runId: unsafeRunId })
      setUnsafeRunId(null)
      setMessage(new SfProjectCopyText("/source_e2e7eaa0243fb834c8184cb9", '已放弃结果不可判定的旧运行，可以重新分析。'))
    } catch (error) {
      setMessage(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_dff6fea64b82d8d903225fc5", '放弃失败')))
    } finally {
      setAnalyzing(false)
    }
  }

  const removeEvent = async (id: number) => {
    if (!await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText2("/source_ca3500613bf19cdcb273e8fd",'删除这条已确认修炼事件？')),
      message: renderSfFeedback(new SfFeedbackText2("/source_18d4f4c16fc5761a02a0600b",'删除后当前境界和实际路径会按剩余事件重新投影。')),
      confirmText: renderSfFeedback(new SfFeedbackText2("/source_8b419ccfd7946b7829bd38fb",'删除')),
      tone: 'danger',
    })) return
    await deleteEvent(id)
    await loadEvents(project.id!)
  }

  if (!readReady) return <section className="max-w-5xl p-4 text-sm">
    {readError ? <><p role="alert"><SfProjectMessage id="/source_733baaf9438002ad59c48dc2" params={{p0: (readError)}} /></p><button type="button" onClick={() => setReadRetry(value => value + 1)}><SfProjectMessage3 id="/source_a6b84755c94917ad232aae7b" /></button></> : <p role="status"><SfProjectMessage id="/source_b447e0ffed1b684650781eab" /></p>}
  </section>

  return (
    <div className="max-w-5xl space-y-5">
      <header className="flex items-start justify-between gap-4 border-b border-border/40 pb-4">
        <div>
          <h2 className="text-xl font-bold text-text-primary flex items-center gap-2"><SfProjectMessage id="/source_16f9a2cbfafb0accc7904c57" params={{p0: (<GitBranch className="w-5 h-5" />)}} /></h2>
          <p className="text-xs text-text-muted mt-1">
            <SfProjectMessage id="/source_aa9db4f3459b335cee8ffb45" /></p>
        </div>
        <label className="flex items-center gap-2 text-xs text-text-secondary border border-border rounded-lg px-3 py-2"><SfProjectMessage id="/source_c5af9e1eb5a7ff7c4f46d2d4" params={{p0: (<input
            type="checkbox"
            checked={Boolean(activeWork?.includeCultivationProgressInAI)}
            onChange={event => updateActiveWork(project.id!, {
              includeCultivationProgressInAI: event.target.checked,
            })}
          />)}} /></label>
      </header>

      <section className="rounded-xl border border-border bg-bg-surface p-4 space-y-3">
        <div className="flex items-end gap-3">
          <label className="flex-1">
            <span className="block text-xs text-text-muted mb-1"><SfProjectMessage id="/source_36d1c7ed0c1016f02da62a8c" /></span>
            <select
              aria-label={sfProjectCopy.text("/source_85c93c3d1a332f297a20ae20")}
              value={selectedChapterId ?? ''}
              onChange={event => {
                setSelectedChapterId(event.target.value ? Number(event.target.value) : null)
                setMessage('')
              }}
              disabled={extractCandidate != null || unsafeRunId != null}
              className="w-full bg-bg-base border border-border rounded-lg px-3 py-2 text-sm text-text-primary"
            >
              {writtenChapters.length === 0 && <option value=""><SfProjectMessage id="/source_0a151e7de4295b07bfb24d55" /></option>}
              {writtenChapters.map(chapter => <option key={chapter.id} value={chapter.id}>{chapter.title}</option>)}
            </select>
          </label>
          <button
            onClick={analyze}
            disabled={analyzing || selectedChapterId == null || extractCandidate != null || unsafeRunId != null}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent text-white text-sm disabled:opacity-40"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {analyzing ? <SfProjectMessage2 id="/source_2a42a666ee64d9729ab26367" /> : <SfProjectMessage2 id="/source_a2cdfd3c18803e192de4f267" />}
          </button>
        </div>
        {message && <p className="text-xs text-text-secondary">{message}</p>}
        {unsafeRunId != null && (
          <button
            onClick={abandonUnsafe}
            disabled={analyzing}
            className="text-xs px-3 py-1.5 rounded border border-error/40 text-error disabled:opacity-40"
          >
            <SfProjectMessage id="/source_72b1b818be27da3a386b72ba" /></button>
        )}
        {extractCandidate && (
          <div className="space-y-2 pt-2">
            {extractCandidate.events.map((candidate, index) => {
              const character = characters.find(row => row.id === candidate.characterId)
              const system = systems.find(row => row.id === candidate.cultivationSystemId)
              const stage = parseCultivationStages(system?.stages).find(row => row.id === candidate.stageId)
              const key = `${candidate.characterId}:${candidate.cultivationSystemId}:${candidate.stageId}:${candidate.sourceOffset}`
              return (
                <article
                  key={key}
                  className={`border rounded-lg p-3 ${selectedCandidates.has(index)
                    ? 'border-accent/25 bg-accent/5'
                    : 'border-border bg-bg-base/40 opacity-60'}`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={sfProjectCopy2.text("/source_272eb7c0eb873cb56459c40c", {p0: (`${(index + 1)}`)})}
                      checked={selectedCandidates.has(index)}
                      disabled={selectionFrozen || analyzing}
                      onChange={event => setSelectedCandidates(current => {
                        const next = new Set(current)
                        if (event.target.checked) next.add(index)
                        else next.delete(index)
                        return next
                      })}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text-primary">
                        {character?.name} · {system?.name} → {stage?.name}
                      </p>
                      {candidate.trigger && <p className="text-xs text-text-muted mt-1">{candidate.trigger}</p>}
                      <blockquote className="text-xs text-text-secondary mt-2 border-l-2 border-accent/40 pl-2">
                        {candidate.evidenceQuote}
                      </blockquote>
                    </div>
                  </div>
                </article>
              )
            })}
            <div className="flex justify-end gap-2 pt-1">
              {!selectionFrozen && (
                <button
                  aria-label={sfProjectCopy.text("/source_3fd11353a1dad11aa779086f")}
                  onClick={reject}
                  disabled={analyzing}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-border text-xs text-text-secondary disabled:opacity-40"
                ><SfProjectMessage id="/source_af8537b5b44c399dd02d20cb" params={{p0: (<X className="w-3.5 h-3.5" />)}} /></button>
              )}
              <button
                aria-label={sfProjectCopy.text("/source_e9ce929a9959306bf927177d")}
                onClick={accept}
                disabled={analyzing || (extractCandidate.events.length > 0 && selectedCandidates.size === 0)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-accent text-white text-xs disabled:opacity-40"
              >
                {analyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                {resumeAdoption ? <SfProjectMessage2 id="/source_7d02ce4ef76df04a53c04ad1" /> : extractCandidate.events.length ? <SfProjectMessage2 id="/source_c88c0af92c01ea2c9165a358" params={{p0: (`${(selectedCandidates.size)}`)}} /> : <SfProjectMessage2 id="/source_ec95eb15ce953830df36fdc2" />}
              </button>
            </div>
          </div>
        )}
      </section>

      {trackableCharacters.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl py-12 text-center text-sm text-text-muted">
          <SfProjectMessage id="/source_2c6bc341c7ce9f3f36cfbd42" /></div>
      ) : (
        <>
          <div className="flex gap-2 flex-wrap">
            {trackableCharacters.map(character => (
              <button
                key={character.id}
                onClick={() => setSelectedCharacterId(character.id!)}
                className={`px-3 py-1.5 rounded-full border text-xs ${
                  character.id === selectedCharacterId
                    ? 'border-accent bg-accent/10 text-accent'
                    : 'border-border text-text-secondary'
                }`}
              >
                {character.name}{character.roleWeight === 'main' ? <SfProjectMessage2 id="/source_1202794e6c786932529d7159" /> : ''}
              </button>
            ))}
          </div>

          <section className="rounded-xl border border-border bg-bg-surface p-4">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-xs text-text-muted">{selectedSystem?.name ?? <SfProjectMessage2 id="/source_09cc784238303ba7303823a7" />}</p>
                <h3 className="text-lg font-semibold text-text-primary">
                  {current ? <SfProjectMessage2 id="/source_428dfb5f3c2810f8acfdc3c3" params={{p0: (`${(current.stageName)}`)}} /> : <SfProjectMessage2 id="/source_e0ba19bb41ce0367721dd248" />}
                </h3>
              </div>
              {selectedCharacter?.cultivationStageId && (
                <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_71968c8b0ae1311ef47512f1" params={{p0: (selectedStages.find(stage => stage.id === selectedCharacter.cultivationStageId)?.name ?? getSfHelperCopy().text("/source_2fe5a8d0eee9f14c15f2cf96"))}} /></span>
              )}
            </div>

            {selectedStages.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-border bg-bg-base/40 p-3 mb-5">
                <div className="flex gap-4 min-w-max">
                  {Array.from({ length: Math.max(...tiers.values(), 0) + 1 }, (_, tier) => (
                    <div key={tier} className="w-36 space-y-2">
                      <p className="text-[10px] text-text-muted text-center"><SfProjectMessage id="/source_e1ad072d5a530e09738604e3" params={{p0: (tier)}} /></p>
                      {selectedStages.filter(stage => (tiers.get(stage.id) ?? 0) === tier).map(stage => (
                        <div
                          key={stage.id}
                          className={`rounded-lg border px-2 py-2 text-xs ${
                            current?.stageId === stage.id
                              ? 'border-accent bg-accent/15 text-accent'
                              : visited.has(stage.id)
                                ? 'border-green-500/40 bg-green-500/10 text-green-400'
                                : 'border-border text-text-muted'
                          }`}
                        >
                          {stage.name}
                          {stage.parentStageIds.length > 0 && (
                            <span className="block text-[9px] opacity-70 mt-1">
                              ← {stage.parentStageIds.map(id =>
                                selectedStages.find(row => row.id === id)?.name ?? id).join(' + ')}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedEvents.length === 0 ? (
              <p className="text-sm text-text-muted text-center py-6"><SfProjectMessage id="/source_a91ed944ea5c12e02b50694f" /></p>
            ) : (
              <div className="space-y-2 border-l border-border ml-2 pl-4">
                {selectedEvents.map(event => (
                  <article key={event.id} className="relative border border-border rounded-lg px-3 py-2">
                    <span className="absolute -left-[21px] top-3 w-2.5 h-2.5 rounded-full bg-accent border-2 border-bg-base" />
                    <div className="flex items-start gap-2">
                      <div className="flex-1">
                        <p className="text-sm text-text-primary">
                          {event.stageName}
                          <span className="ml-2 text-[10px] text-accent">{TRANSITION_LABELS[event.transition]}</span>
                          {event.status !== 'confirmed' && (
                            <span className="ml-2 text-[10px] text-error">{event.status}</span>
                          )}
                        </p>
                        <p className="text-[10px] text-text-muted flex items-center gap-1 mt-1">
                          <BookOpen className="w-3 h-3" /> {event.sourceChapterTitle}
                        </p>
                        <blockquote className="text-xs text-text-secondary mt-1">{event.sourceQuote}</blockquote>
                      </div>
                      {event.id != null && (
                        <button
                          aria-label={sfProjectCopy.text("/source_a6fd5674afde16c751f04e1b")}
                          onClick={() => removeEvent(event.id!)}
                          className="p-1 text-text-muted hover:text-error"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
