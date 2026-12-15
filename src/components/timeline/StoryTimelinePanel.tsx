import { getProjectCopy as getSfPanelCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfPanelText } from "../../i18n/project-copy-value"
import { preserveProjectUiMessage as preserveSfPanelMessage, useProjectMessageState as useSfPanelMessageState } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * 故事进程年表 — Phase 25.5.2-a
 *
 * 下游提取产物：AI 从已写正文中提取剧情大事，按故事进程排列。
 * 与「历史年表（世界背景）」「故事线（结构）」严格区分。
 */
import { useState, useEffect, useMemo } from 'react'
import { CalendarClock, Sparkles, Loader2, Trash2, Plus, BookOpen, Flag, AlertTriangle, RotateCcw } from 'lucide-react'
import { useStoryTimelineStore } from '../../stores/story-timeline'
import { useChapterStore } from '../../stores/chapter'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig } from '../../lib/ai/client'
import { getAIConfigRequiredCopy, isAIConfigReady } from '../../lib/ai/config-readiness'
import { htmlToPlainText } from '../../lib/utils/html'
import { useTranslation } from '../../i18n'
import { editorUiTextV1 } from '../../i18n/editor-ui'
import type { Project } from '../../lib/types'
import { resolveScopeLike } from '../../lib/workspace/scope'
import ExtractionReviewPanel from '../shared/ExtractionReviewPanel'
import { readExtractionPanelRecovery } from '../shared/readExtractionPanelRecovery'
import {
  abandonStoryTimelineExtractionV1,
  adoptStoryTimelineExtractionCandidateV1,
  generateStoryTimelineExtractionCandidateV1,
  readPendingStoryTimelineExtractionCandidateV1,
  readRecoverableStoryTimelineExtractionV1,
  resumeStoryTimelineExtractionCandidateV1,
  type StoryTimelineExtractionCandidateItemV1,
} from '../../lib/agent/run/story-timeline-extraction-durable'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

interface Props {
  project: Project
  onOpenChapter?: (chapterId: number) => void
  initialEventId?: number | null
}

const IMPORTANCE_STYLE: Record<number, string> = {
  1: 'bg-bg-elevated text-text-muted',
  2: 'bg-blue-500/10 text-blue-400',
  3: 'bg-amber-500/15 text-amber-400',
}

export default function StoryTimelinePanel({ project, onOpenChapter, initialEventId }: Props) {
  const sfProjectCopy = useSfProjectCopy()
  const { lang } = useTranslation()
  const importanceLabels: Record<number, string> = {
    1: editorUiTextV1(lang, 'storyImportanceMinor'),
    2: editorUiTextV1(lang, 'storyImportanceImportant'),
    3: editorUiTextV1(lang, 'storyImportanceKey'),
  }

  const { events, loading, loadAll, addEvent, updateEvent, deleteEvent } = useStoryTimelineStore()
  const { chapters, loadAll: loadChapters } = useChapterStore()
  const aiConfig = useAIConfigStore(s => s.config)

  const [extracting, setExtracting] = useState(false)
  const [error, setError] = useSfPanelMessageState('')
  const [extractRunId, setExtractRunId] = useState<number | null>(null)
  const [candidateAction, setCandidateAction] = useState<'adopt' | 'abandon' | null>(null)
  const [recoverable, setRecoverable] = useState<{
    runId: number
    nextCallIndex: number
    totalCalls: number
    safeToResume: boolean
  } | null>(null)
  const [candidates, setCandidates] = useState<StoryTimelineExtractionCandidateItemV1[]>([])
  const [selectedCandidates, setSelectedCandidates] = useState<Set<number>>(new Set())
  const [selectionFrozen, setSelectionFrozen] = useState(false)
  const [adoptionStarted, setAdoptionStarted] = useState(false)

  useEffect(() => {
    loadAll(project.id!)
    loadChapters(project.id!)
  }, [project.id, loadAll, loadChapters])

  useEffect(() => {
    let active = true
    setExtractRunId(null)
    setRecoverable(null)
    setCandidates([])
    setSelectedCandidates(new Set())
    setSelectionFrozen(false)
    setAdoptionStarted(false)
    void readExtractionPanelRecovery(
      project.id!, readPendingStoryTimelineExtractionCandidateV1, readRecoverableStoryTimelineExtractionV1,
    ).then(result => {
      if (!active) return
      if (result.pending) {
        setExtractRunId(result.pending.runId)
        setCandidates(result.pending.events)
        setSelectedCandidates(result.pending.selectedCandidates)
        setSelectionFrozen(result.pending.selectionFrozen)
        setAdoptionStarted(result.pending.adoptionStarted)
      } else if (result.recoverable) {
        setRecoverable(result.recoverable)
      }
    }).catch(recoveryError => {
      if (active) setError(preserveSfPanelMessage(recoveryError, recoveryError instanceof Error ? recoveryError.message : new SfPanelText("/source_7ca81fb3531ab321b25a3ea6", "故事年表提取运行恢复失败")))
    })
    return () => { active = false }
  }, [project.id, setError])

  // 按章节进程排序（章节顺序 = 故事进程），同章按 order
  const sorted = useMemo(() => {
    const chapterOrder = new Map<number, number>()
    chapters.forEach((c, i) => { if (c.id != null) chapterOrder.set(c.id, i) })
    return [...events].sort((a, b) => {
      const ca = a.chapterId != null ? (chapterOrder.get(a.chapterId) ?? 9999) : 9999
      const cb = b.chapterId != null ? (chapterOrder.get(b.chapterId) ?? 9999) : 9999
      if (ca !== cb) return ca - cb
      return a.order - b.order
    })
  }, [events, chapters])

  const writtenChapters = useMemo(
    () => chapters.filter(c => c.content && htmlToPlainText(c.content).trim().length > 50),
    [chapters],
  )
  useInitialRecordTarget(initialEventId, sorted.some(event => event.id === initialEventId))

  const handleExtract = async () => {
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'story.timeline' }).config
    if (!isAIConfigReady(effectiveConfig)) { setError(getAIConfigRequiredCopy(effectiveConfig)); return }
    if (writtenChapters.length === 0) { setError(new SfPanelText("/source_1539974f3f946bf9062e89a6", "还没有已写正文的章节，先去写作再提取")); return }
    setExtracting(true)
    setError('')
    setExtractRunId(null)
    setCandidates([])
    setSelectedCandidates(new Set())
    setSelectionFrozen(false)
    try {
      const generated = await generateStoryTimelineExtractionCandidateV1({
        scope: await resolveScopeLike(project.id!), aiConfig,
      })
      setExtractRunId(generated.snapshot.run.id)
      setRecoverable(null)
      setCandidates(generated.candidate.events)
      setSelectedCandidates(new Set(generated.candidate.events.map((_, index) => index)))
      setSelectionFrozen(false)
      setAdoptionStarted(false)
    } catch (extractError) {
      setError(preserveSfPanelMessage(extractError, extractError instanceof Error ? extractError.message : new SfPanelText("/source_0b661cdfedc0201c876f2911", "故事年表提取失败")))
      try {
        const recovery = await readRecoverableStoryTimelineExtractionV1({ scope: await resolveScopeLike(project.id!) })
        setRecoverable(recovery ? {
          runId: recovery.snapshot.run.id,
          nextCallIndex: recovery.nextCallIndex,
          totalCalls: recovery.totalCalls,
          safeToResume: recovery.safeToResume,
        } : null)
      } catch { /* Preserve the original extraction failure. */ }
    } finally {
      setExtracting(false)
    }
  }

  const handleResumeExtraction = async () => {
    if (!recoverable?.safeToResume) return
    const effectiveConfig = resolveRequestConfig(aiConfig, { category: 'story.timeline' }).config
    if (!isAIConfigReady(effectiveConfig)) { setError(getAIConfigRequiredCopy(effectiveConfig)); return }
    setExtracting(true)
    setError('')
    try {
      const generated = await resumeStoryTimelineExtractionCandidateV1({
        scope: await resolveScopeLike(project.id!), runId: recoverable.runId, aiConfig,
      })
      setExtractRunId(generated.snapshot.run.id)
      setRecoverable(null)
      setCandidates(generated.candidate.events)
      setSelectedCandidates(new Set(generated.candidate.events.map((_, index) => index)))
      setSelectionFrozen(false)
      setAdoptionStarted(false)
    } catch (resumeError) {
      setError(preserveSfPanelMessage(resumeError, resumeError instanceof Error ? resumeError.message : new SfPanelText("/source_8f74dccff00bf153c795974b", "继续故事年表提取失败")))
      try {
        const recovery = await readRecoverableStoryTimelineExtractionV1({ scope: await resolveScopeLike(project.id!) })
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

  const handleAdoptCandidates = async () => {
    if (extractRunId == null || candidateAction) return
    setCandidateAction('adopt')
    setError('')
    try {
      const scope = await resolveScopeLike(project.id!)
      await adoptStoryTimelineExtractionCandidateV1({
        scope, runId: extractRunId, selectedIndexes: [...selectedCandidates],
        onDurableBoundary: boundary => {
          if (boundary === 'intent.checkpoint') setSelectionFrozen(true)
          if (boundary === 'confirmation.recorded') setAdoptionStarted(true)
        },
      })
      await loadAll(scope)
      setCandidates([])
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setExtractRunId(null)
      setAdoptionStarted(false)
    } catch (adoptError) {
      setError(preserveSfPanelMessage(adoptError, adoptError instanceof Error ? adoptError.message : new SfPanelText("/source_6d12e61123968ad734510c79", "故事年表采纳与终验失败")))
    } finally {
      setCandidateAction(null)
    }
  }

  const handleAbandonExtraction = async () => {
    const runId = extractRunId ?? recoverable?.runId
    if (candidateAction || adoptionStarted) return
    if (runId == null) {
      setCandidates([])
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setError('')
      return
    }
    setCandidateAction('abandon')
    setError('')
    try {
      await abandonStoryTimelineExtractionV1({ scope: await resolveScopeLike(project.id!), runId })
      setCandidates([])
      setSelectedCandidates(new Set())
      setSelectionFrozen(false)
      setExtractRunId(null)
      setRecoverable(null)
      setAdoptionStarted(false)
    } catch (abandonError) {
      setError(preserveSfPanelMessage(abandonError, abandonError instanceof Error ? abandonError.message : new SfPanelText("/source_17f64017b95909143361acb3", "放弃故事年表提取运行失败")))
    } finally {
      setCandidateAction(null)
    }
  }

  const handleManualAdd = async () => {
    await addEvent({
      projectId: project.id!,
      title: getSfPanelCopy().text("/source_88d5015d1ac60b732648d324"),
      importance: 2,
      order: events.length,
    })
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className="pb-4 border-b border-border/40">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-text-primary flex items-center gap-2"><SfProjectMessage id="/source_3a546a781b52fcc887ab5c9e" params={{p0: (<CalendarClock className="w-5 h-5" />)}} /></h2>
            <p className="text-xs text-text-muted mt-0.5">
              <SfProjectMessage id="/source_15a93b3b4086284fed74cc19" /></p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button onClick={handleManualAdd}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-bg-elevated text-text-secondary border border-border hover:text-text-primary transition-colors"><SfProjectMessage id="/source_14b4005bc2f12eb3485dbe0b" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
            <button onClick={handleExtract}
              disabled={extracting || candidateAction != null || extractRunId != null || recoverable != null}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-accent text-white hover:bg-accent-hover disabled:opacity-50 transition-colors">
              {extracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {extracting ? <SfProjectMessage2 id="/source_36319fedcc837308386c5222" /> : <SfProjectMessage2 id="/source_352fdf2143c320f404a2cb1f" />}
            </button>
          </div>
        </div>
      </div>

      {error && <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-400">{error}</div>}

      {recoverable && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
          <div className="flex items-start gap-2 text-sm text-text-primary">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <div className="font-medium">
                {recoverable.safeToResume ? <SfProjectMessage2 id="/source_3ca584ab72a3282426a2c2a5" /> : <SfProjectMessage2 id="/source_ffcf1e75cf8f49e8407b7815" />}
              </div>
              <p className="mt-0.5 text-xs text-text-muted">
                {recoverable.safeToResume
                  ? <SfProjectMessage2 id="/source_15e7e63889de21763208c90c" params={{p0: (`${(recoverable.nextCallIndex)}`), p1: (`${(recoverable.totalCalls)}`)}} />
                  : <SfProjectMessage2 id="/source_8aa8a5bb07393dbb04dfe2fe" />}
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={handleAbandonExtraction} disabled={extracting || candidateAction != null}
              className="px-3 py-1.5 text-xs text-text-muted hover:text-text-primary disabled:opacity-40">
              {candidateAction === 'abandon' ? <SfProjectMessage2 id="/source_1d7303ea3ce1416c84f44541" /> : <SfProjectMessage2 id="/source_9bc414b83bc70599d1295f0e" />}
            </button>
            {recoverable.safeToResume && (
              <button onClick={handleResumeExtraction} disabled={extracting || candidateAction != null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_57156f0b544a9a2ee50f36d8" params={{p0: (extracting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />)}} /></button>
            )}
          </div>
        </div>
      )}

      {(extracting || extractRunId != null || candidates.length > 0) && (
        <ExtractionReviewPanel
          title={sfProjectCopy.text("/source_e83e492ba8ec2266173fa779")}
          items={candidates}
          selected={selectedCandidates}
          loading={extracting}
          busy={candidateAction != null}
          selectionLocked={selectionFrozen}
          closeDisabled={adoptionStarted}
          allowEmptyConfirm={extractRunId != null}
          confirmLabel={adoptionStarted ? getSfPanelCopy().text("/source_d5c909f3df78e93a907b56f2") : getSfPanelCopy().text("/source_a6d7b436643f3a904a983ab2", {p0: selectedCandidates.size})}
          error={error}
          onToggle={index => {
            if (selectionFrozen) return
            setSelectedCandidates(previous => {
              const next = new Set(previous)
              if (next.has(index)) next.delete(index)
              else next.add(index)
              return next
            })
          }}
          onConfirm={handleAdoptCandidates}
          onClose={handleAbandonExtraction}
          renderItem={item => (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-text-primary">{item.title}</span>
                <span className={`rounded px-1.5 py-0.5 text-[10px] ${IMPORTANCE_STYLE[item.importance]}`}>
                  {importanceLabels[item.importance]}
                </span>
              </div>
              <div className="text-[11px] text-text-muted">
                {item.chapterTitle}{item.storyTime ? ` · ${item.storyTime}` : ''}
              </div>
              {item.description && <p className="text-xs text-text-secondary">{item.description}</p>}
            </div>
          )}
        />
      )}

      {loading ? (
        <div className="text-text-muted text-sm py-8 text-center"><SfProjectMessage3 id="/source_107449d11303ee01cfa5d80b" /></div>
      ) : sorted.length === 0 ? (
        <div className="text-center py-12 text-text-muted">
          <CalendarClock className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm"><SfProjectMessage id="/source_b0deb2b7e910be7f1c894d3a" /></p>
          <p className="text-xs mt-1"><SfProjectMessage id="/source_0cb229b80d552cf9090ea6e8" /></p>
        </div>
      ) : (
        <div className="relative pl-6 border-l border-border/80 space-y-3 ml-2">
          {sorted.map(e => (
            <div
              key={e.id}
              {...initialRecordTargetAttributes(e.id === initialEventId, e.id)}
              className={`relative group rounded-lg ${e.id === initialEventId ? INITIAL_RECORD_TARGET_CLASS : ''}`}
            >
              <span className={`absolute -left-[31px] top-2 w-2.5 h-2.5 rounded-full border-2 bg-bg-base ${
                e.importance === 3 ? 'border-amber-500 ring-4 ring-amber-500/10'
                  : e.importance === 2 ? 'border-blue-500 ring-4 ring-blue-500/10'
                  : 'border-text-muted'
              }`} />
              <div className="bg-bg-surface border border-border rounded-lg px-3 py-2.5">
                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                  {e.storyTime && <span className="text-xs font-mono text-text-secondary">{e.storyTime}</span>}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${IMPORTANCE_STYLE[e.importance]}`}>
                    {importanceLabels[e.importance]}
                  </span>
                  {e.chapterTitle && (
                    <button
                      onClick={() => e.chapterId != null && onOpenChapter?.(e.chapterId)}
                      disabled={e.chapterId == null || !onOpenChapter}
                      className="inline-flex items-center gap-1 text-[10px] text-accent hover:underline disabled:text-text-muted disabled:no-underline"
                      title={sfProjectCopy.text("/source_7d885b17b93d5d467079baa6")}
                    >
                      <BookOpen className="w-3 h-3" /> {e.chapterTitle}
                    </button>
                  )}
                  <div className="ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <select
                      value={e.importance}
                      onChange={ev => updateEvent(e.id!, { importance: Number(ev.target.value) })}
                      className="bg-bg-base border border-border rounded text-[10px] px-1 py-0.5 text-text-secondary"
                    >
                      <option value={1}>{importanceLabels[1]}</option>
                      <option value={2}>{importanceLabels[2]}</option>
                      <option value={3}>{importanceLabels[3]}</option>
                    </select>
                    <button onClick={() => deleteEvent(e.id!)} className="p-0.5 text-text-muted hover:text-red-400">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  {e.importance === 3 && <Flag className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />}
                <input
                  value={e.title}
                  onChange={ev => updateEvent(e.id!, { title: ev.target.value })}
                  className="w-full bg-transparent text-sm font-medium text-text-primary outline-none"
                />
                </div>
                {e.description && <p className="text-xs text-text-muted mt-0.5">{e.description}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
