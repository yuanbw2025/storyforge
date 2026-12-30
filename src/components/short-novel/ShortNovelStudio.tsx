import { saveFile } from '../../lib/platform/save-file'
import { lastPlace, writingOwner } from '../../lib/workspace/android-writing-place'
import AndroidShortDiscussion, { useDiscussionLabel } from './AndroidShortDiscussion'
import { AndroidReview, useReviewLabels } from '../editor/AndroidReview'
import { androidBuild, RevealManuscript } from '../editor/AndroidManuscript'
import { useChapterStore } from '../../stores/chapter'
import { buildBestChapterByOutlineMap } from '../../lib/chapters/selectors'
import { getProjectCopy as getSfPanelCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useTranslation, getLang } from '../../i18n'
import { shortNovelTranslatorV1, shortNovelFailureTextV1, ShortNovelMessageErrorV1, shortNovelNoticeTextV1, shortNovelEnumLabelV1 } from '../../i18n/short-novel'
import type { LangCode } from '../../i18n/catalog'
import { countWords, htmlToPlainText } from '../../lib/utils/html'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, BookOpenText, Check, ChevronRight, Download, FileJson, FileText, Lock, RefreshCw, Sparkles, X } from 'lucide-react'
import type {
  CreationReleaseV1,
  Project,
  ShortNovelProductionV1,
  WorkspaceScope,
} from '../../lib/types'
import { parseShortNovelChapterPlanV1 } from '../../lib/short-novel/contracts'
import type { ShortNovelArtifactKindV1 } from '../../lib/short-novel/prompts'
import {
  adoptShortNovelChapterPlanV1,
  assertShortNovelPlanTargetsV1,
  shortNovelPlanBudgetV1,
  adoptShortNovelReviewV1,
  buildShortNovelManuscriptSnapshotV1,
  confirmShortNovelBriefV1,
  confirmShortNovelStoryDesignV1,
  ensureShortNovelProductionV1,
  inspectShortNovelCompletionV1,
  listShortNovelReleasesV1,
  publishShortNovelReleaseV1,
  readShortNovelReleaseManifestV1,
  renderShortNovelReleaseJsonV1,
  renderShortNovelReleaseMarkdownV1,
  renderShortNovelReleaseTextV1,
  reopenShortNovelProductionV1,
  resolveShortNovelReviewIssueV1,
  type ShortNovelCompletionReportV1,
  type ShortNovelManuscriptSnapshotV1,
} from '../../lib/short-novel/service'
import {
  adoptShortNovelCandidateV1,
  generateShortNovelCandidateV1,
  readPendingShortNovelCandidateV1,
  readShortNovelCandidateByRunV1,
  returnShortNovelPlanToEditingV1,
  rejectShortNovelCandidateV1,
} from '../../lib/agent/run/short-novel-durable'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { useAIConfigStore } from '../../stores/ai-config'
import ShortNovelFields, { shortFieldIssue } from './ShortNovelFields'
import { parseShortNovelWorkbenchDraftV1, readShortAuthorDraft, saveShortAuthorDraft, shortNovelAuthorDraftKeyV1,
  shortNovelCandidateDraftKeyV1, shortNovelGenerationInstructionV1, shortNovelInitialWorkbenchTextV1,
  type ShortNovelWorkbenchStageV1 } from '../../lib/short-novel/author-drafts'
import { queueCandidateDraftV1, flushCandidateDraftsV1 } from '../../lib/agent/candidate-draft-coordinator'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { walkOutlineChaptersInCanonicalOrder } from '../../lib/outline/canonical-outline-walk'
import { listShortNovelTasksV1, closeShortNovelTaskV1, resumeShortNovelAdoptionV1 } from '../../lib/agent/run/short-novel-durable'
import ShortNovelShowcase from './ShortNovelShowcase'
import './short-novel-studio.css'

const OutlinePanel = lazy(() => import('../outline/OutlinePanel'))
const ChaptersListPanel = lazy(() => import('../editor/ChaptersListPanel'))

interface Props { project: Project; scope: WorkspaceScope; activeStage?: Stage; onStageChange?: (stage:Stage)=>void; structured?: boolean; initialOutlineNodeId?: number | null }
export type Stage = ShortNovelWorkbenchStageV1

const STAGES: Array<{ id: Stage; label: string; note: string }> = [
  { id: 'brief', get label() { return getSfPanelCopy().text("/source_57e500d6b6ec7d52c5e70cee") }, get note() { return getSfPanelCopy().text("/source_7c23b55c49a97ba0e161f6e3") } },
  { id: 'design', get label() { return getSfPanelCopy().text("/source_a4b297949d88da35cc5df7a5") }, get note() { return getSfPanelCopy().text("/source_890fe6e5a9c5f692173b2d6d") } },
  { id: 'plan', get label() { return getSfPanelCopy().text("/source_2f5d8988a80f67e54204b14b") }, get note() { return getSfPanelCopy().text("/source_d72640522fabec8cb5174193") } },
  { id: 'draft', get label() { return getSfPanelCopy().text("/source_7e2474c0a253d41e8bafb560") }, get note() { return getSfPanelCopy().text("/source_f96ab61f40ab6957da8f8615") } },
  { id: 'review', get label() { return getSfPanelCopy().text("/source_4920b795793added40d785eb") }, get note() { return getSfPanelCopy().text("/source_bb4e822cdf13071ce0a386ae") } },
  { id: 'release', get label() { return getSfPanelCopy().text("/source_f4f9c6b1712aaf65cefa10ca") }, get note() { return getSfPanelCopy().text("/source_86498ee9ed5c9a347479482e") } },
]

const PHASE_STAGE: Record<ShortNovelProductionV1['phase'], Stage> = {
  intent: 'brief', design: 'design', planning: 'plan', drafting: 'draft', review: 'review', 'release-ready': 'release', complete: 'release',
}

async function download(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` })
  if (androidBuild) return saveFile(blob, filename)
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function safeName(value: string, locale: LangCode): string { return value.replace(/[\\/:*?"<>|]/g, '_').trim() || shortNovelTranslatorV1(locale)('shortStory') }

function PlanBudgetNotice({ budget, manual = false }: { budget: ReturnType<typeof shortNovelPlanBudgetV1>; manual?: boolean }) {
  const { lang } = useTranslation(), t = shortNovelTranslatorV1(lang)
  const { total, target, minimum, maximum, withinRecommendation } = budget
  const difference = total - target
  const lengths = { p0: String(total), p1: String(target) }
  const summary = difference === 0 ? t('planBudget', lengths)
    : t(difference < 0 ? 'planBudgetBelow' : 'planBudgetAbove', { ...lengths, p2: String(Math.abs(difference)) })
  return <div className={`short-candidate-check ${withinRecommendation ? 'ready' : 'warning'}`} aria-live="polite">
    {withinRecommendation ? <Check /> : <AlertTriangle />}
    <span>{summary}{!withinRecommendation && <> {t(manual ? 'planBudgetConfirmHelp' : 'planBudgetAdoptHelp', {
      p0: String(minimum), p1: String(maximum),
    })}</>}</span>
  </div>
}

export default function ShortNovelStudio({ project, scope, activeStage, onStageChange, structured = false, initialOutlineNodeId }: Props) {
  const { lang } = useTranslation(), t = shortNovelTranslatorV1(lang)
  const stages = STAGES
  const [production, setProduction] = useState<(ShortNovelProductionV1 & { id: number }) | null>(null)
  const [snapshot, setSnapshot] = useState<ShortNovelManuscriptSnapshotV1 | null>(null)
  const [completion, setCompletion] = useState<ShortNovelCompletionReportV1 | null>(null)
  const [releases, setReleases] = useState<CreationReleaseV1[]>([])
  const [localStage, setLocalStage] = useState<Stage>('brief')
  const stage = activeStage ?? localStage
  const setStage = useCallback((next:Stage) => { setLocalStage(next); onStageChange?.(next) }, [onStageChange])
  const [editorText, setEditorText] = useState('')
  const [instruction, setInstruction] = useState('')
  const [chosenChapterKey, setSelectedChapterKey] = useState<string | null>(null)
  const outlineChapters = useMemo(() => snapshot ? walkOutlineChaptersInCanonicalOrder(snapshot.outlineNodes).chapters : [], [snapshot])
  const androidDraft = androidBuild && structured && stage === 'draft' && production?.phase !== 'complete'
  const recent = androidDraft ? lastPlace(writingOwner(snapshot?.work)) : null
  const initialId = initialOutlineNodeId ?? recent?.node
  const initialChapter = outlineChapters.find(chapter => chapter.outlineNode.id === initialId
    && (initialOutlineNodeId != null || !recent?.nodeCreated || chapter.outlineNode.createdAt === recent.nodeCreated))
  const selectedChapterKey = chosenChapterKey ?? (initialChapter ? `chapter-${initialChapter.ordinal}` : 'chapter-1')
  const [selectedIssueKey, setSelectedIssueKey] = useState<string | null>(null)
  const [candidate, setCandidate] = useState<{ runId: number; kind: ShortNovelArtifactKindV1; draftKey: string; text: string } | null>(null)
  const labels = useReviewLabels()
  const discussion = useDiscussionLabel()
  const [trial, setTrial] = useState<'new' | 'open' | 'hidden'>('new')
  const requirements = useRef<HTMLDetailsElement>(null)
  const [adoptedChapterRun, setAdoptedChapterRun] = useState<number | null>(null)
  const [postponed, setPostponed] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [invalidReply, setInvalidReply] = useState<{ scopeKey: string; text: string } | null>(null)
  const [error, setError] = useState<unknown>('')
  const issue = useMemo(() => androidBuild && structured && !candidate
    ? shortFieldIssue(stage, error) : undefined, [structured, candidate, stage, error])
  const errorText = issue ? '' : shortNovelFailureTextV1(lang, error)
  const editRevision = useRef(0)
  const draftRead = useRef<{ identity: string } | null>(null)
  useEffect(() => () => { draftRead.current = null }, [])
  const warning = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (androidBuild && structured && errorText) warning.current?.scrollIntoView({ block: 'nearest' })
  }, [errorText, structured])
  const activeGeneration = useRef<AbortController | null>(null)
  const [tasks, setTasks] = useState<Awaited<ReturnType<typeof listShortNovelTasksV1>>>([])
  const draftPrefix = `short:${scope.projectId}:${scope.workId}:`
  useEffect(() => registerPendingDraftFlusherV1(() => flushCandidateDraftsV1(draftPrefix)), [draftPrefix])
  const aiConfig = useAIConfigStore(state => state.config)

  const reload = useCallback(async (followPhase = false) => {
    const root = await ensureShortNovelProductionV1(scope, getLang())
    const [manuscript, report, releaseRows] = await Promise.all([buildShortNovelManuscriptSnapshotV1(scope), inspectShortNovelCompletionV1(scope), listShortNovelReleasesV1(scope)])
    setTasks(await listShortNovelTasksV1(scope))
    setProduction(root); setSnapshot(manuscript); setCompletion(report); setReleases(releaseRows)
    setSelectedChapterKey(current => manuscript.chapters.some(chapter => chapter.stableKey === current) ? current : null)
    if (followPhase) setStage(PHASE_STAGE[root.phase])
    return { root, manuscript }
  }, [scope, setStage])

  useEffect(() => {
    let cancelled = false
    void reload(!activeStage).then(async () => {
      const pending = await readPendingShortNovelCandidateV1({ scope })
      if (!pending || cancelled) return
      const draftKey = shortNovelCandidateDraftKeyV1(pending.candidate)
      const saved = await readShortAuthorDraft(scope, draftKey)
      if (!cancelled) setCandidate({ runId: pending.snapshot.run.id, kind: pending.candidate.artifactKind, draftKey, text: saved ?? JSON.stringify(pending.candidate.payload, null, 2) })
    }).catch(cause => setError(cause))
    return () => { cancelled = true; activeGeneration.current?.abort() }
  }, [reload, scope, activeStage])

  const draftKey = shortNovelAuthorDraftKeyV1(stage, production?.revision ?? 0)
  const loadedOwner = production?.projectId === scope.projectId && production.worldId === scope.worldId
    && production.workId === scope.workId && snapshot?.work.id === scope.workId
    && snapshot.work.projectId === scope.projectId && snapshot.work.worldId === scope.worldId
  useEffect(() => {
    if (!production || !snapshot || !loadedOwner || candidate) { draftRead.current = null; return }
    const identity = JSON.stringify([scope.projectId, scope.worldId, scope.workId, production.id, draftKey])
    // A reread of the same durable revision must not initialize over author input,
    // or cancel the still-pending draft read for that exact owner.
    if (draftRead.current?.identity === identity) return
    const request = { identity }
    draftRead.current = request
    const initialEdit = editRevision.current
    setInstruction('')
    setEditorText(shortNovelInitialWorkbenchTextV1(stage, production, snapshot, getLang()))
    void readShortAuthorDraft(scope, draftKey, false, getLang()).then(saved => {
      if (draftRead.current === request && initialEdit === editRevision.current && saved) {
        const draft = parseShortNovelWorkbenchDraftV1(saved)
        setEditorText(draft.text)
        setInstruction(draft.instruction)
      }
    }).catch(cause => { if (draftRead.current === request) setError(String(cause)) })
  }, [candidate, production, snapshot, stage, draftKey, scope, loadedOwner])
  const persistDraft = (key:string, text:string) => queueCandidateDraftV1({key:draftPrefix+key,draft:text,debounceMs:400,persist:value=>saveShortAuthorDraft(scope,key,value,getLang()),onError:cause=>setError(cause)})
  const editText = (text:string) => { if (issue) setError(''); editRevision.current++; setEditorText(text); persistDraft(draftKey, JSON.stringify({text,instruction})) }
  const editInstruction = (value:string) => { editRevision.current++; setInstruction(value); persistDraft(draftKey, JSON.stringify({text:editorText,instruction:value})) }
  const editCandidate = (text:string) => { if(candidate) { setCandidate({...candidate,text}); persistDraft(candidate.draftKey,text) } }

  const act = async (operation: () => Promise<unknown>, followPhase = true) => {
    if (busy) return
    setBusy(true); setError('')
    try { await flushPendingEditsV1(); await operation(); await reload(followPhase) } catch (cause) { setError(cause) } finally { setBusy(false) }
  }

  const generate = async (kind: ShortNovelArtifactKindV1, options: { chapterKey?: string; issueKey?: string } = {}) => {
    if (busy || candidate) return
    if (!isAIConfigReady(aiConfig)) { setError(new ShortNovelMessageErrorV1(aiConfig.provider === 'codex' ? 'configCodex' : ['ollama', 'custom'].includes(aiConfig.provider) ? 'configService' : 'configKey')); return }
    const locale = getLang()
    const controller = new AbortController()
    let timedOut = false
    const timeoutId = window.setTimeout(() => { timedOut = true; controller.abort() }, 90_000)
    activeGeneration.current = controller
    setBusy(true); setGenerating(true); setError(''); setInvalidReply(null)
    try {
      await flushPendingEditsV1()
      const generated = await generateShortNovelCandidateV1({ scope, locale, artifactKind: kind, chapterKey: options.chapterKey,
        issueKey: options.issueKey, authorInstruction: shortNovelGenerationInstructionV1(kind, instruction, editorText, locale),
        aiConfig, signal: controller.signal, onInvalidResponse: text => {
          if (activeGeneration.current === controller && !controller.signal.aborted) setInvalidReply({ scopeKey: draftPrefix, text })
        } })
      setCandidate({ runId: generated.snapshot.run.id, kind, draftKey: shortNovelCandidateDraftKeyV1(generated.candidate), text: JSON.stringify(generated.candidate.payload, null, 2) })
    } catch (cause) {
      if (controller.signal.aborted) setError(new ShortNovelMessageErrorV1(timedOut ? 'generationTimeout' : 'generationCancelled'))
      else setError(cause)
    } finally {
      window.clearTimeout(timeoutId)
      if (activeGeneration.current === controller) activeGeneration.current = null
      setTasks(await listShortNovelTasksV1(scope)); setGenerating(false); setBusy(false)
    }
  }

  const acceptCandidate = () => {
    if (!candidate) return
    void act(async () => {
      const authorPayload = JSON.parse(candidate.text)
      await adoptShortNovelCandidateV1({ scope, runId: candidate.runId, authorPayload })
      try {
        if (androidDraft && (candidate.kind === 'chapter-draft' || candidate.kind === 'targeted-rewrite')) {
          // Adoption commits through the durable run, outside the open editor's
          // store. Re-read that chapter and reset its saved baseline together.
          const node = outlineChapters.find(item => `chapter-${item.ordinal}` === authorPayload.chapterKey)?.outlineNode
          if (node?.id != null) {
            const store = useChapterStore.getState()
            const chapter = store.currentChapter
            if (chapter?.id && chapter.projectId === scope.projectId && chapter.outlineNodeId === node.id) {
              await store.refreshChapter(chapter.id)
              setAdoptedChapterRun(candidate.runId)
            }
            setSelectedChapterKey(authorPayload.chapterKey)
          }
        }
      } finally { setCandidate(null) }
    })
  }

  const editPlanTask = (runId: number, lastSequence?: number) => {
    void act(async () => {
      const plan = lastSequence === undefined
        ? await readShortNovelCandidateByRunV1(scope, runId)
        : await returnShortNovelPlanToEditingV1(scope, runId, lastSequence)
      if (!plan || plan.candidate.artifactKind !== 'scene-plan') throw new ShortNovelMessageErrorV1('planTaskChanged')
      const key = shortNovelCandidateDraftKeyV1(plan.candidate)
      const saved = await readShortAuthorDraft(scope, key, true, lang)
      const initial = 'authorPayload' in plan ? plan.authorPayload : plan.candidate.payload
      setCandidate({ runId, kind: 'scene-plan', draftKey: key, text: saved ?? JSON.stringify(initial, null, 2) })
    }, false)
  }

  const rejectCandidate = () => {
    if (!candidate) return
    void act(async () => { await rejectShortNovelCandidateV1({ scope, runId: candidate.runId }); setCandidate(null) }, false)
  }

  const selectStage = (nextStage: Stage) => {
    void flushPendingEditsV1().then(() => setStage(nextStage)).catch(cause=>setError(cause))
    if (nextStage !== 'review' && nextStage !== 'release') return
    void reload(false).catch(cause => setError(cause))
  }

  const saveManual = () => {
    if (!production || !snapshot) return
    void act(async () => {
      const value = JSON.parse(editorText)
      if (stage === 'brief') await confirmShortNovelBriefV1({ scope, expectedRevision: production.revision, brief: value })
      else if (stage === 'design') await confirmShortNovelStoryDesignV1({ scope, expectedRevision: production.revision, storyDesign: value })
      else if (stage === 'plan') await adoptShortNovelChapterPlanV1({ scope, expectedRevision: production.revision, plan: value })
      else if (stage === 'review') await adoptShortNovelReviewV1({ scope, expectedRevision: production.revision, expectedManuscriptHash: snapshot.manuscriptHash, review: value })
    })
  }

  const exportRelease = (release: CreationReleaseV1, format: 'md' | 'txt' | 'json') => {
    void act(async () => {
      const manifest = await readShortNovelReleaseManifestV1(scope, release.id!)
      const base = `${safeName(manifest.work.title, lang)}-v${release.version}`
      if (format === 'md') await download(`${base}.md`, renderShortNovelReleaseMarkdownV1(manifest), 'text/markdown')
      else if (format === 'txt') await download(`${base}.txt`, renderShortNovelReleaseTextV1(manifest), 'text/plain')
      else await download(`${base}.json`, renderShortNovelReleaseJsonV1(manifest), 'application/json')
    }, false)
  }

  const editingCompleted = production?.phase === 'complete' && stage !== 'release'
  const reviewStale = !!production?.latestReview && production.reviewedManuscriptHash !== snapshot?.manuscriptHash
  const currentIndex = stages.findIndex(item => item.id === stage)
  const availableStageIndex = production ? stages.findIndex(item => item.id === PHASE_STAGE[production.phase]) : 0
  const liveChapters = useChapterStore(state => androidDraft && state.loadedScope?.projectId === scope.projectId
    && state.loadedScope.workId === scope.workId && state.loadedScope.worldId === scope.worldId ? state.chapters : null)
  const wordCount = useMemo(() => {
    if (!snapshot) return 0
    const records = liveChapters && buildBestChapterByOutlineMap(liveChapters)
    return snapshot.chapters.reduce((sum, chapter, index) => {
      const nodeId = outlineChapters[index]?.outlineNode.id
      const current = nodeId == null ? undefined : records?.get(nodeId)
      return sum + (current?.wordCount ?? chapter.wordCount)
    }, 0)
  }, [liveChapters, snapshot, outlineChapters])
  const percentage = snapshot ? Math.min(100, Math.round(wordCount / snapshot.work.targetWordCount * 100)) : 0
  // A different plan's successful write would stale the blocked legacy intent.
  const blockedPlan = structured && candidate?.kind === 'scene-plan' && tasks.find(task => task.invalidPlanBudget)
  const manualBudget = useMemo(() => {
    if (candidate || stage !== 'plan' || !snapshot) return null
    try {
      return shortNovelPlanBudgetV1(parseShortNovelChapterPlanV1(JSON.parse(editorText)), snapshot.work.targetWordCount)
    } catch { return null } // The manual form starts with blank fields.
  }, [candidate, stage, snapshot, editorText])
  const candidateInspection = useMemo(() => {
    if (!candidate || !snapshot) return null
    try {
      const payload = JSON.parse(candidate.text) as { chapterKey?: unknown; content?: unknown }
      if (candidate.kind === 'scene-plan') {
        const plan = parseShortNovelChapterPlanV1(payload)
        assertShortNovelPlanTargetsV1(plan, snapshot)
        return { valid: true, chapter: null, planBudget: shortNovelPlanBudgetV1(plan, snapshot.work.targetWordCount) }
      }
      if (!['chapter-draft', 'targeted-rewrite'].includes(candidate.kind)) return { valid: true, chapter: null }
      if (typeof payload.chapterKey !== 'string' || typeof payload.content !== 'string' || !payload.content.trim()) return { valid: false, chapter: null }
      const chapter = snapshot.chapters.find(item => item.stableKey === payload.chapterKey)
      const target = Number(chapter?.summary.split('\n').find(line => line.startsWith('字数预算：'))?.slice('字数预算：'.length))
      const characters = countWords(payload.content)
      const projectedTotal = wordCount - (chapter?.wordCount ?? 0) + characters
      const minimum = Number.isFinite(target) ? Math.ceil(target * .9) : null
      const maximum = Number.isFinite(target) ? Math.floor(target * 1.1) : null
      const offTarget = minimum != null && maximum != null && (characters < minimum || characters > maximum)
      return { valid: true, chapter: { characters, offTarget, target: Number.isFinite(target) ? target : null, minimum, maximum, projectedTotal } }
    } catch (cause) {
      const planMessage = candidate.kind === 'scene-plan' && cause instanceof ShortNovelMessageErrorV1
        ? shortNovelFailureTextV1(lang, cause).replace(/^\[short-novel\] /, '') : undefined
      return { valid: false, chapter: null, planMessage }
    }
  }, [candidate, snapshot, wordCount, lang])
  const selectedOutlineNodeId = outlineChapters.find(chapter => `chapter-${chapter.ordinal}` === selectedChapterKey)?.outlineNode.id

  if (!production || !snapshot || !completion || !loadedOwner) return <div className="short-studio-loading">{errorText || t('openingStudio')}</div>

  const review = androidBuild && structured && activeStage != null
  const canDiscuss = review && stage !== 'release' && project.id === scope.projectId
    && project.activeWorldId === scope.worldId && project.activeWorkId === scope.workId
  const discuss = canDiscuss && <button type="button" className="an-discuss"
    disabled={busy} onClick={() => setTrial('open')}><Sparkles />{discussion}</button>
  const otherTasks = review ? tasks.filter(task => task.id !== candidate?.runId || task.invalidPlanBudget || task.canResumeAdoption) : tasks
  const postpone = () => {
    if (!candidate || busy) return
    setBusy(true)
    void flushPendingEditsV1().then(() => setPostponed(candidate.runId)).catch(setError).finally(() => setBusy(false))
  }
  const fields = candidate && <>{structured ? <ShortNovelFields kind={candidate.kind} text={candidate.text} onChange={editCandidate} chapters={review ? snapshot.chapters : undefined}/> : <textarea value={candidate.text} onChange={event => editCandidate(event.target.value)} spellCheck={false} />}
          {candidateInspection?.planBudget
            ? <PlanBudgetNotice budget={candidateInspection.planBudget} />
            : candidateInspection && <div className={`short-candidate-check ${candidateInspection.valid && !candidateInspection.chapter?.offTarget ? 'ready' : 'warning'}`} aria-live="polite">
              {!candidateInspection.valid
                ? <><AlertTriangle /><span>{candidateInspection.planMessage ?? t('candidateIncomplete')}</span></>
                : candidateInspection.chapter ? <>
                  {candidateInspection.chapter.offTarget ? <AlertTriangle /> : <Check />}
                  <span>{t('chapterLabel')} {candidateInspection.chapter.characters.toLocaleString(lang)} {t('unitCharacters')}
                    {candidateInspection.chapter.target && t('chapterBudgetText', {
                      p0: candidateInspection.chapter.target.toLocaleString(lang),
                      p1: candidateInspection.chapter.minimum?.toLocaleString(lang) ?? '',
                      p2: candidateInspection.chapter.maximum?.toLocaleString(lang) ?? '',
                    })}
                    {' '}{t('projectedTotalLabel')} {candidateInspection.chapter.projectedTotal.toLocaleString(lang)} / {snapshot.work.targetWordCount.toLocaleString(lang)} {t('unitCharacters')}
                    {candidateInspection.chapter.offTarget && <> · {t('chapterOffTargetHelp')}</>}</span>
                </> : <><Check /><span>{t('reviewBeforeAdopt')}</span></>}
            </div>}
        {blockedPlan && <p role="alert">{t('blockedPlan', { p0: String(blockedPlan.id) })}</p>}</>
  const panel = candidate && <section className="short-candidate"><header><div><Sparkles /><strong>{t('creativeCandidate')}</strong></div><span>{t('notYetAdopted')}</span>{review && <button type="button" disabled={busy} onClick={postpone}>{labels.later}</button>}</header>
    {review ? <div className="an-review-fields">{fields}</div> : fields}
    {review && errorText && <div className="short-error" role="alert">{errorText}</div>}
    <footer><button onClick={rejectCandidate} disabled={busy || editingCompleted}><X />{t('discardCandidate')}</button><button className="primary" onClick={acceptCandidate} disabled={busy || !!blockedPlan || candidateInspection?.valid === false}><Check />{t('confirmAdopt')}</button></footer></section>

  const androidTask = androidDraft && <section className="short-chapter-run">
    <RevealManuscript active={generating} />
    <header><strong>{snapshot.chapters.find(chapter => chapter.stableKey === selectedChapterKey)?.title}</strong>
      <span>{t('individualChapterConfirmation')}</span></header>
    {discuss}
    <details ref={requirements} className="short-instruction"><summary>{t('additionalRequirements')}{instruction ? t('requirementsFilled') : t('optional')}</summary><label>{t('additionalRequirements')}<textarea value={instruction} onChange={event => editInstruction(event.target.value)} placeholder={t('requirementsPlaceholder')} /></label></details>
    <footer><button type="button" className="primary"
      disabled={busy || !!candidate || selectedOutlineNodeId == null}
      onClick={() => void generate('chapter-draft', { chapterKey: selectedChapterKey })}>
      <Sparkles />{t('generateSelectedChapter')}
    </button></footer>
  </section>

  return <div className="short-studio" data-testid="short-novel-studio">
    {canDiscuss && trial !== 'new' && <AndroidShortDiscussion key={scope.workId} project={project}
      visible={trial === 'open'} onClose={() => setTrial('hidden')} canAppend={!candidate && !busy && !editingCompleted}
      onAppend={reply => {
        editInstruction([instruction, reply].filter(Boolean).join('\n'))
        setTrial('hidden')
        if (requirements.current) {
          requirements.current.open = true
          requirements.current.scrollIntoView({ block: 'nearest' })
        }
      }} />}
    <header className="short-studio-top">
      <div>{!structured&&<><span>{t('studioEyebrow')}</span><h2>{snapshot.work.title}</h2></>}<p>{structured ? t('chapterCountText', { p0: snapshot.chapters.length }) : t('studioScopeText', { p0: snapshot.chapters.length })}</p></div>
      <div className="short-progress"><strong>{wordCount.toLocaleString(lang)} / {snapshot.work.targetWordCount.toLocaleString(lang)} {t('unitCharacters')}</strong><div><i style={{ width: `${percentage}%` }} /></div><small>{t('targetProgress')}{percentage}%</small></div>
    </header>
    <div className="short-studio-layout">
      <aside className="short-stage-nav">{stages.map((item, index) => <button key={item.id} className={stage === item.id ? 'active' : ''} onClick={() => selectStage(item.id)}><span>{index < availableStageIndex || production.phase === 'complete' ? <Check /> : index === currentIndex ? <ChevronRight /> : index + 1}</span><div><strong>{item.label}</strong><small>{item.note}</small></div></button>)}</aside>
      <main className="short-stage-main">
        {production.phase==='complete' && stage!=='release' && <section className="short-stage-heading"><p>{t('completedDraftNotice')}</p><button onClick={()=>void act(()=>reopenShortNovelProductionV1({scope,expectedRevision:production.revision}),false)}>{t('continueEditingDraft')}</button></section>}
        <section className={`short-stage-heading ${structured ? 'short-stage-tools' : ''}`}>{!structured&&<div><span>{t('stepNumber', { p0: currentIndex + 1 })}</span><h3>{stages[currentIndex].label}</h3><p>{stages[currentIndex].note}</p></div>}{!androidDraft && discuss}{stage !== 'release' && !androidDraft && (structured ? <details ref={requirements} className="short-instruction"><summary>{t('additionalRequirements')}{instruction ? t('requirementsFilled') : t('optional')}</summary><label>{t('additionalRequirements')}<textarea value={instruction} onChange={event => editInstruction(event.target.value)} placeholder={t('requirementsPlaceholder')} /></label></details> : <label>{t('additionalRequirements')}<textarea value={instruction} onChange={event => editInstruction(event.target.value)} placeholder={t('requirementsPlaceholder')} /></label>)}{generating && <button className="short-cancel-generation" onClick={() => activeGeneration.current?.abort()}><X />{t('cancelGeneration')}</button>}</section>

        {review && candidate ? postponed === candidate.runId
          ? <button className="an-return-candidate" onClick={() => setPostponed(null)}><Sparkles />{labels.review} · {t('notYetAdopted')}</button>
          : <AndroidReview key={candidate.runId} title={t('creativeCandidate')} onBack={postpone}>{panel}</AndroidReview>
          : panel}

        {!candidate && (stage === 'brief' || stage === 'design' || stage === 'plan') && <section className="short-json-editor"><header><div><FileJson /><strong>{stage === 'brief' ? t('intent') : stage === 'design' ? t('storyDesign') : t('chapterCardPlan')}</strong></div><button onClick={() => void generate(stage === 'brief' ? 'brief' : stage === 'design' ? 'story-design' : 'scene-plan')} disabled={busy || editingCompleted}><Sparkles />{t('generateCandidate')}</button></header>{!structured&&<p>{t('stageHelp')}</p>}{structured ? <ShortNovelFields kind={stage === 'brief' ? 'brief' : stage === 'design' ? 'story-design' : stage === 'plan' ? 'scene-plan' : 'continuity-review'} text={editorText} onChange={editText} issue={issue}/> : <textarea value={editorText} onChange={event => editText(event.target.value)} spellCheck={false} />}
          {manualBudget && <PlanBudgetNotice budget={manualBudget} manual />}
          <footer><button className="primary" onClick={saveManual} disabled={busy || editingCompleted}><Check />{t('validateConfirmStep')}</button></footer></section>}

        {!structured && stage === 'plan' && <section className="short-embedded"><header><BookOpenText /><div><strong>{t('visualOutline')}</strong><small>{t('outlineChangeNotice')}</small></div></header><Suspense fallback={<div>{t('loadingOutline')}</div>}><OutlinePanel project={project} /></Suspense></section>}

        {stage === 'draft' && <>{!androidDraft && <section className="short-chapter-run"><header><div><Sparkles /><strong>{t('chapterGeneration')}</strong></div><span>{t('individualChapterConfirmation')}</span></header><div className={structured ? "short-chapter-picker" : undefined}>{structured ? <label>{t('chapter')}<select aria-label={t('chapterSelectionAria')} value={selectedChapterKey} onChange={event=>setSelectedChapterKey(event.target.value)}>{snapshot.chapters.map((chapter)=><option key={chapter.stableKey} value={chapter.stableKey}>{chapter.title} · {chapter.wordCount.toLocaleString(lang)} {t('unitCharacters')}</option>)}</select></label> : snapshot.chapters.map((chapter) => <button key={chapter.stableKey} className={selectedChapterKey === chapter.stableKey ? 'active' : ''} onClick={() => setSelectedChapterKey(chapter.stableKey)}><strong>{chapter.title}</strong><small>{chapter.wordCount.toLocaleString(lang)} {t('unitCharacters')}</small></button>)}</div><footer><button className="primary" onClick={() => void generate('chapter-draft', { chapterKey: selectedChapterKey })} disabled={busy || !!candidate || production.phase==='complete'}><Sparkles />{t('generateSelectedChapter')}</button></footer></section>}<section className="short-embedded"><header><BookOpenText /><div><strong>{t('proseEditor')}</strong><small>{t('manualEditorHelp')}</small></div></header><Suspense fallback={<div>{t('loadingProse')}</div>}>{production.phase==='complete'?<article className="short-frozen-prose">{snapshot.chapters.filter(chapter=>chapter.stableKey===selectedChapterKey).map(chapter=><div key={chapter.stableKey}><h4>{chapter.title}</h4><p style={{whiteSpace:'pre-wrap'}}>{htmlToPlainText(chapter.contentHtml)}</p></div>)}</article>:<ChaptersListPanel key={androidDraft ? adoptedChapterRun : undefined} project={project} initialNodeId={androidDraft && !chosenChapterKey && !initialChapter ? null : selectedOutlineNodeId}
          androidShortTask={androidTask}
          onAndroidSelect={androidDraft ? id => {
            const next = outlineChapters.find(chapter => chapter.outlineNode.id === id)
            if (next) setSelectedChapterKey(`chapter-${next.ordinal}`)
          } : undefined} />}</Suspense></section></>}

        {stage === 'review' && <section className="short-review"><header><div><AlertTriangle /><strong>{t('continuityReview')}</strong></div><button onClick={() => void generate('continuity-review')} disabled={busy || !!candidate || production.phase==='complete'}><Sparkles />{t('generateWholeReview')}</button></header>{reviewStale && <p className="short-warning"><RefreshCw />{t('reviewStale')}</p>}{!production.latestReview ? <div className="short-empty">{t('noConfirmedReview')}</div> : <><p>{production.latestReview.summary}</p><div className="short-issues">{production.latestReview.issues.map(issue => <article key={issue.stableKey} className={issue.severity}><header><span>{shortNovelEnumLabelV1(lang, issue.severity)}</span><strong>{shortNovelEnumLabelV1(lang, issue.category)}</strong><small>{shortNovelEnumLabelV1(lang, issue.status)}</small></header><blockquote>{issue.evidence}</blockquote><p>{issue.problem}</p><small>{issue.suggestion}</small>{issue.status === 'open' && <footer><button onClick={() => void act(() => resolveShortNovelReviewIssueV1({ scope, expectedRevision: production.revision, issueKey: issue.stableKey, decision: 'dismissed' }))}>{t('dismissIssue')}</button><button onClick={() => void act(() => resolveShortNovelReviewIssueV1({ scope, expectedRevision: production.revision, issueKey: issue.stableKey, decision: 'resolved' }))}>{t('markResolved')}</button>{issue.chapterKeys[0] && <button className="primary" onClick={() => { setSelectedIssueKey(issue.stableKey); setSelectedChapterKey(issue.chapterKeys[0]); void generate('targeted-rewrite', { issueKey: issue.stableKey, chapterKey: issue.chapterKeys[0] }) }}><Sparkles />{t('targetedRewrite')}</button>}</footer>}</article>)}</div></>}<div className="short-json-editor compact"><header><div><FileJson /><strong>{t('manualReviewRecord')}</strong></div></header>{structured ? <ShortNovelFields kind="continuity-review" text={editorText} onChange={editText} issue={issue}/> : <textarea value={editorText} onChange={event => editText(event.target.value)} spellCheck={false} />}<footer><button onClick={saveManual} disabled={busy || editingCompleted}><Check />{t('confirmManualReview')}</button></footer></div></section>}

        {stage === 'release' && <section className="short-release"><header><div><Lock /><strong>{t('immutableVersions')}</strong></div>{production.phase === 'complete' ? <button onClick={() => void act(() => reopenShortNovelProductionV1({ scope, expectedRevision: production.revision }))}><RefreshCw />{t('reopenDraft')}</button> : <button className="primary" onClick={() => void act(() => publishShortNovelReleaseV1({ scope, expectedRevision: production.revision }))} disabled={busy || !completion.ready}><Lock />{t('confirmPublish')}</button>}</header><div className={completion.ready ? 'short-gate ready' : 'short-gate'}><strong>{completion.ready ? t('readyToPublish') : t('notReadyToPublish')}</strong><span>{completion.wordCount.toLocaleString(lang)} {t('charactersManuscriptLabel')}{completion.manuscriptHash.slice(0, 10)}</span>{(completion.blockerNotices?.map(notice => shortNovelNoticeTextV1(lang, notice)) ?? completion.blockers).map(item => <p key={item}><X />{item}</p>)}{(completion.warningNotices?.map(notice => shortNovelNoticeTextV1(lang, notice)) ?? completion.warnings).map(item => <p key={item} className="warning"><AlertTriangle />{item}</p>)}</div><div className="short-release-list">{releases.length ? releases.map(release => <article key={release.id}><div><strong><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (release.version), p1: (release.label)}} /></strong><small>{new Date(release.createdAt).toLocaleString(lang)} · {release.contentHash.slice(0, 12)}</small></div><footer><button onClick={() => exportRelease(release, 'md')}><SfProjectMessage id="/source_71bf3db7b4fe58ebbb6a7fe0" params={{p0: (<Download />)}} /></button><button onClick={() => exportRelease(release, 'txt')}><SfProjectMessage id="/source_de0653d305325b6103f2d5fd" params={{p0: (<FileText />)}} /></button><button onClick={() => exportRelease(release, 'json')}><FileJson />JSON</button></footer></article>) : <div className="short-empty">{t('noVersions')}</div>}</div></section>}
      </main>
    </div>
    {selectedIssueKey && <span className="sr-only">{t('currentIssueLabel')}{selectedIssueKey}</span>}
    {errorText && !(review && candidate && postponed !== candidate.runId) && <div ref={warning} className="short-error" role="alert">{errorText}</div>}
    {invalidReply?.scopeKey === draftPrefix && invalidReply.text && <details className="short-json-editor">
      <summary>{t('invalidReplyTitle')}</summary>
      <p>{t('invalidReplyHelp')}</p>
      <textarea readOnly aria-label={t('invalidReplyLabel')} value={invalidReply.text} />
    </details>}
    {structured && otherTasks.length > 0 && <section className="short-task-list">
      <h3>{t('pendingTasks')}</h3>
      <p>{t('taskRecoveryHelp')}</p>
      {otherTasks.map(task => <article key={task.id}>
        <span>{t('taskPrefix')}{task.id} · {task.invalidPlanBudget
          ? t('invalidBudget', { p0: String(task.invalidPlanBudget.total) })
          : shortNovelEnumLabelV1(lang, task.status)}</span>
        {task.invalidPlanBudget
          ? <button disabled={busy || editingCompleted} onClick={() => editPlanTask(task.id, task.lastSequence)}>{t('returnBudget')}</button>
          : task.editablePlan && candidate?.runId !== task.id
          ? <button disabled={busy || editingCompleted} onClick={() => editPlanTask(task.id)}>{t('viewCards')}</button>
          : review && !task.canResumeAdoption ? <small>{labels.unavailable}</small>
          : <button disabled={busy || !task.canResumeAdoption} onClick={() => void act(async () => {
            await resumeShortNovelAdoptionV1(scope, task.id)
            setCandidate(null)
          })}>{t('resumeAdoption')}</button>}
        <button disabled={busy || editingCompleted} onClick={() => void act(async () => {
          await closeShortNovelTaskV1(scope, task.id, { expectedLastSequence: task.lastSequence })
          if (candidate?.runId === task.id) setCandidate(null)
        }, false)}>{t('closeTask')}</button>
      </article>)}
    </section>}
    {!structured && <ShortNovelShowcase />}
  </div>
}
