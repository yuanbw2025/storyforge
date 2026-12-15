import { formatStateCardContext, readStateCardFields, selectStateCardContextV1, StateFieldsParseError,
  type StateCard } from '../../lib/types/state-card'
import { prepareChapterPostAdoptionV1, runChapterPostAdoptionV1, type ChapterPostAdoptionTaskV1 } from '../../lib/prose/post-adoption-runner'
import { lazy, Suspense, useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { liveQuery } from 'dexie'
import { ClipboardList, RotateCcw } from 'lucide-react'
import { useChapterStore } from '../../stores/chapter'
import { publishChapterReconciliationReviewV1 } from '../../stores/chapter-reconciliation'
import ChapterAuthorNotes from './ChapterAuthorNotes'
import { useOutlineStore } from '../../stores/outline'
import { useStateCardStore } from '../../stores/state-card'
import { useCharacterStore } from '../../stores/character'
import { useAIStream } from '../../hooks/useAIStream'
import { createAISessionKey } from '../../stores/ai-generation-session'
import { useAutoSave } from '../../hooks/useAutoSave'
import { assertChapterEditorSavedV1, buildChapterStatusPatchV1, createChapterEditorDraftBufferV1, shouldPersistChapterEditorContentV1, type ChapterEditorRecordV1 } from '../../lib/authoring/chapter-editor-save'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { buildChapterTaskRequestV2, buildPolishPrompt, buildExpandPrompt, buildDeAIPrompt } from '../../lib/ai/adapters/chapter-adapter'
import AuthorLengthControl from '../shared/AuthorLengthControl'
import { AUTOMATIC_AUTHOR_LENGTH_V1, describeTaskLengthPlanV1, resolveTaskLengthPlanV1, type AuthorLengthControlValueV1 } from '../../lib/ai/author-length-intent'
import type { TaskLengthPlanV1 } from '../../lib/types/agent-run'
import { PROSE_MAX_EXTRA_CALLS_V2, runProseLengthTaskV2, publishProseLengthTaskCandidateV2, readProseLengthTaskV2,
  findLatestProseLengthTaskV2, isProseLengthTaskExecutingV2, stopProseLengthTaskV2, endProseLengthTaskV2,
  type ProseLengthTaskResultV2 } from '../../lib/agent/run/prose-length-task-v2'
import { propagateChapterEditStale, type EditImpactGraphV1 } from '../../lib/consistency/impact-analysis'
import type { ImpactRemediationPlanV1 } from '../../lib/consistency/impact-remediation-plan'
import {
  buildImpactHandoffUrlV2,
  buildImpactHandoffV2,
} from '../../lib/consistency/impact-handoff'
import { runChapterMemoryTask } from '../../lib/ai/chapter-memory/run-chapter-memory'
import { chapterReconciliationForeshadowDraftV1, isPlanReconciliationReviewCurrent, saveChapterPlanReconciliationReview } from '../../lib/ai/chapter-memory/plan-reconciliation'
import { findNextCanonicalChapter, findPreviousCanonicalChapter } from '../../lib/ai/chapter-memory/canonical-chapter-sequence'
import { resolveRequestConfig, describeResolvedAIRequestSettingsV1, type AIRequestConfigResolution, type ChatResult, type StreamResult } from '../../lib/ai/client'
import { observeSeparatedProseFrameV1 } from '../../lib/prose/provider-frame-observation'
import { executeRegisteredAIEntryV1 } from '../../lib/agent/formal-ai-entry'
import { chapterOrganizationRequestOptionsV1, CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4 } from '../../lib/agent/chapter-organization-model'
import { recordAgentRunArtifactV1 } from '../../lib/memory/artifact-store'
import { saveChapterOrganizationSelectionV1 } from '../../lib/agent/chapter-organization-selection'
import { getAIConfigRequiredMessage, isAIConfigReady } from '../../lib/ai/config-readiness'
import { db } from '../../lib/db/schema'
import { useActiveWork } from '../../hooks/useActiveWork'
import { LongformMarkdownSessionV1, buildLongformMarkdownIdentityV1, longformMarkdownMountKeyV1, type LongformMarkdownEditorModeV1 } from '../../lib/editor/longform-markdown-session'
import { registerMountedChapterEditor, type ChapterContextPreviewOperation, type ChapterEditorModeChange, type ChapterOrganizationFocusCard,
  type ChapterOrganizationControl, type MountedChapterOrganization, type ReadChapterContextPreview } from '../../lib/editor/mounted-chapter-editor'
import type { AuthoringPasteDraftV1 } from '../../lib/editor/authoring-document-adapter'
import { assembleContext } from '../../lib/registry/assemble-context'
import { prepareProseGatewayAssemblyV1, type ProseGatewayAssemblyV1 } from '../../lib/prose/gateway-context'
import { editorChapterWorldGroup, resolveChapterDisplayMeta } from '../../lib/outline/chapter-display'
import { isChapterPerspectiveCharacter } from '../../lib/chapters/perspective'
import { pickBestChapterForOutline } from '../../lib/chapters/selectors'
import {
  buildFutureEvolutionPlanV1,
  type FutureEvolutionPlanV1,
} from '../../lib/outline/future-evolution'
import { useCreativeRulesStore } from '../../stores/project-singletons'
import { useStoryArcStore } from '../../stores/story-arc'
import { useForeshadowStore } from '../../stores/foreshadow'
import {
  countWords,
  htmlToPlainText,
  normalizeProseForEditorV1,
  plainTextToHtml,
} from '../../lib/utils/html'
import AIStreamOutput from '../shared/AIStreamOutput'
import ChapterPostAdoptionSettingsPanel from './ChapterPostAdoptionSettingsPanel'
import { useDialog } from '../shared/Dialog'
import { useReviewResultStore } from '../../stores/review-result'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  prepareGenerationNode,
  type PreparedGenerationNode,
} from '../../lib/generation/generation-node'
import {
  createChapterGenerationNode,
  type ChapterGenerationCategory,
  type ChapterGenerationOperation,
} from '../../lib/generation/chapter-generation-node'
import RichEditor, { type RichEditorHandle } from './RichEditor'
import EmotionBeatCard from './EmotionBeatCard'
import CoordinationView from './CoordinationView'
import FloatingToolbar from './FloatingToolbar'
import ChapterEditorHeader from './ChapterEditorHeader'
import ChapterMemoryPanel from './ChapterMemoryPanel'
import ChapterContextPreview from './ChapterContextPreview'
import ChapterEditorToolbar from './ChapterEditorToolbar'
import { type ReconciliationActionMap } from './ReconciliationTable'
import PromptPreviewGate from '../shared/PromptPreviewGate'
import { useItemLedgerStore } from '../../stores/item-ledger'
import { useLocationStore } from '../../stores/location'
import { useCodexStore } from '../../stores/codex'
import { useDetailedOutlineStore } from '../../stores/detailed-outline'
import { useEmotionBeatStore } from '../../stores/emotion-beat'
import { buildEditorEntityReferences } from '../../lib/editor/entity-reference'
import type {
  AgentSkillExecutionBindingV2,
  ChatMessage,
  ChapterStatus,
  Project,
  StateDiffItem,
  WorkspaceScope,
} from '../../lib/types'
import { assertAgentSkillBindingMatchesAssemblyV2 } from '../../lib/agent/execution-binding'
import {
  adoptChapterOrganizationSelection,
  isChapterOrganizationCurrent,
  persistChapterOrganizationCandidate,
  readLatestChapterOrganizationRun,
  runChapterOrganization,
  type ChapterOrganizationRun,
  type ChapterOrganizationSelection,
} from '../../lib/agent/chapter-organization'
import {
  beginChapterOrganizationDurableStepV1,
  commitChapterOrganizationDurableAdoptionV1,
  createChapterOrganizationDurableRunV1,
  failChapterOrganizationDurableStepV1,
  stopChapterOrganizationDurableRunV1,
  hashChapterOrganizationCandidateV1,
  markChapterOrganizationStaleV1,
  recordChapterOrganizationCandidateV1,
  recoverChapterOrganizationCandidateV1,
  CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1,
  CHAPTER_ORGANIZATION_SOURCE_KEYS_V1,
} from '../../lib/agent/run/chapter-organization-durable'
import {
  commitChapterTransitionStateAdoptionV1,
  isChapterTransitionCandidateCurrentV1,
  readLatestChapterTransitionCandidateV1,
  recoverChapterTransitionCandidateV1,
  verifyChapterTransitionRunV1,
  type ChapterTransitionCandidateV1,
} from '../../lib/agent/run/chapter-transition-durable'
import {
  authorizeChapterPostAdoptionV1,
  beginChapterPostAdoptionOrganizationAdoptionV1,
  chapterPostAdoptionChainStateV1,
  commitChapterPostAdoptionOrganizationV1,
  markChapterPostAdoptionOrganizationStaleV1,
  rejectChapterPostAdoptionOrganizationAdoptionV1,
  recoverChapterPostAdoptionOrganizationV1,
  recoverChapterPostAdoptionConsistencyV1,
  rejectChapterPostAdoptionAuthorizationV1,
  readChapterPostAdoptionChainStatusV1,
  readLatestChapterPostAdoptionRunV1,
  verifyChapterPostAdoptionRunV1,
  CHAPTER_POST_ADOPTION_STEP_IDS_V1,
  type ChapterPostAdoptionDurableEvidenceV1,
  type ChapterPostAdoptionChainStateV1,
} from '../../lib/agent/run/chapter-post-adoption-durable'
import { createContextManifestFromAssemblyV1 } from '../../lib/agent/run/context-manifest'
import { readAgentRunV1, type AgentRunSnapshotV1 } from '../../lib/agent/run/event-store'
import { buildChapterPostAdoptionResumePlanV1 } from '../../lib/agent/run/chapter-post-adoption-resume'
import { hashChapterText } from '../../lib/ai/chapter-memory/text-normalization'
import { flushPendingEditsV1, registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import {
  assertWorkspaceContentRevisionFreshV1,
  captureWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../../lib/authoring/content-revision'
import {
  adoptImpactPatchCandidateV1,
  createImpactPatchCandidateV1,
  readLatestImpactPatchCandidateV1,
  rejectImpactPatchCandidateV1,
  type ImpactPatchCandidateV1,
} from '../../lib/agent/run/impact-patch-durable'
import { executeImpactRemediationV1 } from '../../lib/agent/run/impact-remediation-durable'
import { executeImpactPostCorrectionRemediationV1 } from '../../lib/agent/run/impact-post-correction-remediation-durable'
import {
  readImpactDownstreamScheduleV1,
  type ImpactDownstreamScheduleV1,
} from '../../lib/agent/run/impact-downstream-schedule'
import {
  executeImpactAuthorReviewV1,
  readChapterImpactPlanV1,
  readCurrentImpactAuthorReviewStateV1,
  readImpactAuthorReviewsV1,
  type ImpactAuthorReviewRecordV1,
  type ImpactReviewDecisionV1,
} from '../../lib/agent/run/impact-review-durable'
import { replanImpactRemediationV1 } from '../../lib/consistency/impact-remediation-replan'
import {
  readCurrentImpactPostCorrectionReplanV1,
  type ImpactPostCorrectionReplanResultV1,
} from '../../lib/agent/run/impact-post-correction-replan-durable'
import {
  adoptImpactOutlineRegenerationCandidateV1,
  generateImpactOutlineRegenerationCandidateV1,
  readCompletedImpactOutlineRegenerationsV1,
  readPendingImpactOutlineRegenerationCandidateV1,
  rejectImpactOutlineRegenerationCandidateV1,
  type ImpactOutlineRegenerationCandidateV1,
} from '../../lib/agent/run/impact-outline-regeneration-durable'
import {
  adoptImpactStoryTimelineRegenerationCandidateV1,
  generateImpactStoryTimelineRegenerationCandidateV1,
  readCompletedImpactStoryTimelineRegenerationsV1,
  readPendingImpactStoryTimelineRegenerationCandidateV1,
  rejectImpactStoryTimelineRegenerationCandidateV1,
  type ImpactStoryTimelineRegenerationCandidateV1,
} from '../../lib/agent/run/impact-story-timeline-regeneration-durable'
import { assertRecordInScope, readOwnedRows, resolveScopeLike } from '../../lib/workspace/scope'
import {
  resolveWorkPostAdoptionSettingsV1,
  updateWorkPostAdoptionSettingsV1,
  type ResolvedPostAdoptionSettingsV1,
} from '../../lib/prose/post-adoption-policy'
import {
  commitProseGenerationAdoptionV1,
  isProseGenerationCandidateCurrentV1,
  markProseGenerationStaleV1,
  reviseProseGenerationCandidateV1,
  readLatestProseGenerationCandidateV1,
  rejectProseGenerationCandidateV1,
  recoverProseGenerationCandidateV1,
  readLatestInterruptedProseGenerationV1,
  readProseGenerationObservedUsageV1,
  resolveProseGenerationExecutionBindingV2,
  type ProseGenerationCandidateV1,
} from '../../lib/agent/run/prose-generation-durable'
import { AgentTeamBudgetTracker } from '../../lib/agent/team-budget'
import {
  isConsistencyAgentCurrent,
  persistConsistencyAgentCandidate,
  readLatestConsistencyAgentRun,
  runBackgroundConsistencyAgent,
  toConsistencyAuditResult,
  type ConsistencyAgentRun,
} from '../../lib/agent/consistency-agent'
import {
  CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1,
  refreshDurableConsistencyAuditFreshnessV1,
} from '../../lib/agent/run/consistency-audit-durable'
import {
  buildChapterInformationBoundaryV1,
  buildInformationBoundaryInstructionV1,
  validateProseInformationBoundaryV1,
  type InformationBoundaryManifestV1,
} from '../../lib/agent/information-boundary'

const StateDiffModal = lazy(() => import('../state/StateDiffModal'))
const OutlinePreview = lazy(() => import('../outline/OutlinePreview'))
const ReviewPanel = lazy(() => import('./ReviewPanel'))
const NotePanel = lazy(() => import('./NotePanel'))
const ComparePolishPanel = lazy(() => import('./ComparePolishPanel'))
const SettingLookupPanel = lazy(() => import('./SettingLookupPanel'))
const ChapterOrganizationModal = lazy(() => import('./ChapterOrganizationModal'))

function LazyPanelFallback() {
  return <div className="rounded-lg border border-border bg-bg-surface p-4 text-sm text-text-muted">面板加载中...</div>
}

/** 生成任务类型(原 memory-builder 三层记忆已被 assembleContext 取代,此类型仅用于调试日志标签) */
type MemoryTaskType = 'write' | 'plan' | 'review'

interface PendingChapterGeneration {
  lengthPlan: TaskLengthPlanV1
  generationOverrides?: { temperature?: number; maxTokens?: number }
  operation: ChapterGenerationOperation
  category: ChapterGenerationCategory
  prepared: PreparedGenerationNode
  assembled: Awaited<ReturnType<typeof assembleContext>>
  generationBinding: AgentSkillExecutionBindingV2
  informationBoundary: InformationBoundaryManifestV1
  contentRevision: WorkspaceContentRevisionVectorV1
}

interface Props {
  project: Project
  outlineNodeId?: number | null
}

const emptyStateCards: StateCard[] = []

export default function ChapterEditor({ project, outlineNodeId }: Props) {
  const navigate = useNavigate()
  const {
    chapters,
    currentChapter: storeChapter,
    selectChapter,
    getOrCreateByOutlineNode,
    updateChapter,
    refreshChapter,
    loadAll: loadChapters,
  } = useChapterStore()
  // A keyed editor can mount while the shared store still points at the
  // previous chapter. Do not render, recover, or save against that old row.
  const currentChapter = storeChapter && storeChapter.projectId === project.id
    && (outlineNodeId == null || storeChapter.outlineNodeId === outlineNodeId)
    ? storeChapter : null
  const { nodes, loadAll: loadOutlineNodes } = useOutlineStore()
  const { cards: loadedStateCards, loadedScope: stateCardScope, loadAll: loadStateCards, applyDiffs } = useStateCardStore()
  const { characters, loadAll: loadCharacters } = useCharacterStore()
  const { creativeRules } = useCreativeRulesStore()
  const { arcs: storyArcs, loadAll: loadArcs } = useStoryArcStore()
  const { buildForeshadowContext, loadAll: loadForeshadows } = useForeshadowStore()
  const { entries: itemEntries, loadAll: loadItemLedger } = useItemLedgerStore()
  const { locations, loadAll: loadLocations } = useLocationStore()
  const { categories: codexCategories, entries: codexEntries, loadExisting: loadCodex } = useCodexStore()
  const { detailedOutlines, loadAll: loadDetailedOutlines } = useDetailedOutlineStore()
  const { cards: emotionBeatCards, loadAll: loadEmotionBeats } = useEmotionBeatStore()

  // content 始终使用当前正文 HTML 协议。
  const [content, setContent] = useState('')
  const [plainText, setPlainText] = useState('')
  const [savedContent, setSavedContent] = useState('')
  const [manualSaving, setManualSaving] = useState(false)
  const [manualSaveError, setManualSaveError] = useState('')
  const statusSaveSequence = useRef(0)
  const [hasPendingChapterDrafts, setHasPendingChapterDrafts] = useState(false)
  // R8 生产挂载：仅已解析准入的独立长篇开放 Markdown 实时预览/源码模式。
  const activeWork = useActiveWork(project)
  const [markdownMode, setMarkdownMode] = useState<LongformMarkdownEditorModeV1>('richtext')
  const [markdownError, setMarkdownError] = useState('')
  const [markdownSwitching, setMarkdownSwitching] = useState(false)
  const markdownTransitionRef = useRef(false)
  const markdownHostRef = useRef<HTMLDivElement | null>(null)
  const markdownSessionRef = useRef<LongformMarkdownSessionV1 | null>(null)
  const markdownMountKeyRef = useRef('')
  const markdownModeRef = useRef<LongformMarkdownEditorModeV1>('richtext')
  // 大段粘贴必须由作者确认：确认前只有草稿，原稿与 sourceRevision 不变。
  const [pendingPaste, setPendingPaste] = useState<{ text: string; cancel: () => void; draft: Promise<AuthoringPasteDraftV1> } | null>(null)
  const [pasteBusy, setPasteBusy] = useState(false)
  const pendingPasteRef = useRef<{ text: string; cancel: () => void; draft: Promise<AuthoringPasteDraftV1> } | null>(null)
  const markdownAdmitted = LongformMarkdownSessionV1.canMount({ project, work: { kind: activeWork?.kind ?? null, novelProfile: activeWork?.novelProfile ?? null } })
  const editorChapterIdRef = useRef(currentChapter?.id)
  const loadedEditorChapterIdRef = useRef<number | null>(null)
  editorChapterIdRef.current = currentChapter?.id
  const proseViewOwnerRef = useRef({ projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId })
  proseViewOwnerRef.current = { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId }
  const matchesProseView = useCallback((scope: WorkspaceScope, chapterId: number) => editorChapterIdRef.current === chapterId
    && proseViewOwnerRef.current.projectId === scope.projectId && proseViewOwnerRef.current.worldId === scope.worldId
    && proseViewOwnerRef.current.workId === scope.workId, [])
  const chapterDraftsRef = useRef<ReturnType<typeof createChapterEditorDraftBufferV1> | null>(null)
  if (!chapterDraftsRef.current) {
    const projectId = project.id
    chapterDraftsRef.current = createChapterEditorDraftBufferV1(async draft => {
      const before = await db.chapters.get(draft.chapterId)
      if (!before || before.projectId !== projectId) throw new Error('原章节已不存在或不属于当前作品；修改仍保留在编辑器中。')
      const wordCount = countWords(draft.plainText)
      if (shouldPersistChapterEditorContentV1(before, draft.html, wordCount)) {
        await updateChapter(draft.chapterId, { content: draft.html, wordCount })
      }
      const saved = await db.chapters.get(draft.chapterId)
      assertChapterEditorSavedV1(before, saved, { content: draft.html, wordCount })
      if (editorChapterIdRef.current === draft.chapterId) setSavedContent(draft.html)
    })
  }
  const chapterDrafts = chapterDraftsRef.current
  const flushChapterDrafts = useCallback(async () => {
    try {
      await chapterDrafts.flush()
      setHasPendingChapterDrafts(chapterDrafts.hasPending())
    }
    catch (error) {
      setManualSaveError(error instanceof Error ? error.message : '正文保存失败；修改已保留。')
      throw error
    }
  }, [chapterDrafts])
  useEffect(() => registerPendingDraftFlusherV1(flushChapterDrafts), [flushChapterDrafts])
  const stageEditorDraft = useCallback((html: string, plain: string) => {
    if (currentChapter?.id) chapterDrafts.stage({ chapterId: currentChapter.id, html, plainText: plain })
    setHasPendingChapterDrafts(chapterDrafts.hasPending())
    setContent(html)
    setPlainText(plain)
    setManualSaveError('')
  }, [chapterDrafts, currentChapter?.id])
  const [editorWorkspaceScope, setEditorWorkspaceScope] = useState<WorkspaceScope | null>(null)
  const stateCardTarget = editorWorkspaceScope?.projectId === project.id && editorWorkspaceScope
    && (project.activeWorldId == null || editorWorkspaceScope.worldId === project.activeWorldId)
    && (project.activeWorkId == null || editorWorkspaceScope.workId === project.activeWorkId) ? editorWorkspaceScope : null
  const stateCardsReady = stateCardTarget != null && stateCardScope?.projectId === stateCardTarget.projectId
    && stateCardScope.worldId === stateCardTarget.worldId && stateCardScope.workId === stateCardTarget.workId
  const stateCards = stateCardsReady ? loadedStateCards : emptyStateCards
  const [showContext, setShowContext] = useState(false)
  const [customInstruction, setCustomInstruction] = useState('')
  const [authorLength, setAuthorLength] = useState<AuthorLengthControlValueV1>(AUTOMATIC_AUTHOR_LENGTH_V1)
  const [activeLengthPlan, setActiveLengthPlan] = useState<TaskLengthPlanV1 | null>(null)
  const [autoReviseLength, setAutoReviseLength] = useState(false)
  useEffect(() => { setAutoReviseLength(false) }, [project.activeWorkId, currentChapter?.id])
  const [proseTaskBusy, setProseTaskBusy] = useState(false)
  const [proseTaskRecord, setProseTaskRecord] = useState<ProseLengthTaskResultV2 | null>(null)
  const [proseTaskProgress, setProseTaskProgress] = useState<{ scope: WorkspaceScope; runId: number; rounds: number; words: number; status: string } | null>(null)
  const proseTaskRef = useRef<{ controller: AbortController; chapterId: number } | null>(null)
  const freezeChapterLengthPlan = (operation: ChapterGenerationOperation) => {
    const basis = operation === 'continue' ? 'additional-text' : 'final-text'
    return resolveTaskLengthPlanV1({ taskKind: 'chapter', operation: operation === 'continue' ? 'continue' : 'create',
      basis, control: { ...authorLength, basis }, instruction: customInstruction,
      arrangement: { version: 1, basis: 'confirmed-outline', sourceKeys: ['ragSelection'] } })
  }
  const [impactInfo, setImpactInfo] = useState<string | null>(null)
  const [analyzingImpact, setAnalyzingImpact] = useState(false)
  const [impactGraph, setImpactGraph] = useState<EditImpactGraphV1 | null>(null)
  const [impactRemediationPlan, setImpactRemediationPlan] = useState<ImpactRemediationPlanV1 | null>(null)
  const [futureEvolutionPlan, setFutureEvolutionPlan] = useState<FutureEvolutionPlanV1 | null>(null)
  const [impactRemediationBusy, setImpactRemediationBusy] = useState(false)
  const [impactRemediationReceipt, setImpactRemediationReceipt] = useState<string | null>(null)
  const [impactRemediationError, setImpactRemediationError] = useState('')
  const [impactPostCorrectionReplan, setImpactPostCorrectionReplan] = useState<ImpactPostCorrectionReplanResultV1 | null>(null)
  const [impactDownstreamSchedule, setImpactDownstreamSchedule] = useState<ImpactDownstreamScheduleV1 | null>(null)
  const [impactReviewItemId, setImpactReviewItemId] = useState<string | null>(null)
  const [impactReviewDecision, setImpactReviewDecision] = useState<ImpactReviewDecisionV1>('acknowledged')
  const [impactReviewNote, setImpactReviewNote] = useState('')
  const [impactReviewBusy, setImpactReviewBusy] = useState(false)
  const [impactReviewReceipt, setImpactReviewReceipt] = useState<string | null>(null)
  const [impactReviewError, setImpactReviewError] = useState('')
  const [impactReviewRecords, setImpactReviewRecords] = useState<ImpactAuthorReviewRecordV1[]>([])
  const [impactPatchTargetId, setImpactPatchTargetId] = useState<number | null>(null)
  const [impactPatchSummary, setImpactPatchSummary] = useState('')
  const [impactPatchReason, setImpactPatchReason] = useState('')
  const [impactPatchCandidate, setImpactPatchCandidate] = useState<ImpactPatchCandidateV1 | null>(null)
  const [impactPatchBusy, setImpactPatchBusy] = useState(false)
  const [impactPatchError, setImpactPatchError] = useState('')
  const [impactOutlineRegenerationItemId, setImpactOutlineRegenerationItemId] = useState<string | null>(null)
  const [impactOutlineRegenerationCandidate, setImpactOutlineRegenerationCandidate] = useState<ImpactOutlineRegenerationCandidateV1 | null>(null)
  const [impactOutlineRegenerationRecovering, setImpactOutlineRegenerationRecovering] = useState(false)
  const [impactOutlineRegenerationBusy, setImpactOutlineRegenerationBusy] = useState(false)
  const [impactOutlineRegenerationReceipt, setImpactOutlineRegenerationReceipt] = useState<string | null>(null)
  const [impactOutlineRegenerationError, setImpactOutlineRegenerationError] = useState('')
  const [impactStoryTimelineRegenerationItemId, setImpactStoryTimelineRegenerationItemId] = useState<string | null>(null)
  const [impactStoryTimelineRegenerationCandidate, setImpactStoryTimelineRegenerationCandidate] = useState<ImpactStoryTimelineRegenerationCandidateV1 | null>(null)
  const [impactStoryTimelineRegenerationRecovering, setImpactStoryTimelineRegenerationRecovering] = useState(false)
  const [impactStoryTimelineRegenerationBusy, setImpactStoryTimelineRegenerationBusy] = useState(false)
  const [impactStoryTimelineRegenerationReceipt, setImpactStoryTimelineRegenerationReceipt] = useState<string | null>(null)
  const [impactStoryTimelineRegenerationError, setImpactStoryTimelineRegenerationError] = useState('')
  const [pendingDiffs, setPendingDiffs] = useState<StateDiffItem[] | null>(null)
  const stateCardIssue = useMemo(() => {
    try { stateCards.forEach(readStateCardFields); return '' }
    catch (error) {
      if (!(error instanceof StateFieldsParseError)) throw error
      return error.message
    }
  }, [stateCards])

  // Organization focus belongs to the selected chapter, including its Work.
  const extraStateTarget = `${project.id}:${project.activeWorldId}:${project.activeWorkId}:${currentChapter?.id}`
  const [extraStateSelection, setExtraStateSelection] = useState<{ target: string; ids: number[] }>({ target: extraStateTarget, ids: [] })
  const extraStateIds = useMemo(() => extraStateSelection.target === extraStateTarget ? extraStateSelection.ids : [], [extraStateSelection, extraStateTarget])
  const [showStatePreview, setShowStatePreview] = useState(false)
  const ai = useAIStream(createAISessionKey(
    project.id!,
    'chapter.content',
    currentChapter?.id ?? outlineNodeId ?? 'unselected',
  ))
  const restoreAI = ai.restore
  const proseStreamRef = useRef(ai)
  proseStreamRef.current = ai
  const stateAI = useAIStream()
  const editorRef = useRef<RichEditorHandle>(null)
  const organizationAbortRef = useRef<AbortController | null>(null)
  const transitionSnapshotRef = useRef<AgentRunSnapshotV1 | null>(null)
  const transitionCandidateRef = useRef<ChapterTransitionCandidateV1 | null>(null)
  const proseCandidateRef = useRef<ProseGenerationCandidateV1 | null>(null)
  const proseSnapshotRef = useRef<AgentRunSnapshotV1 | null>(null)
  const consistencyRunRef = useRef<ConsistencyAgentRun | null>(null)
  const creatingChapterForOutlineRef = useRef(new Set<number>())
  // Phase A1: 自动流程标记
  const [autoProcessing, setAutoProcessing] = useState<'idle' | 'extracting' | 'memory'>('idle')
  const [showOutlinePreview, setShowOutlinePreview] = useState(false)
  const [showReviewPanel, setShowReviewPanel] = useState(false)
  const [showNotePanel, setShowNotePanel] = useState(false)
  const [showSettingsLookup, setShowSettingsLookup] = useState(false)
  const [compareSourceHtml, setCompareSourceHtml] = useState<string | null>(null)
  const [transparentMode, setTransparentMode] = useState(false)
  const [pendingGeneration, setPendingGeneration] = useState<PendingChapterGeneration | null>(null)
  const [proseCandidate, setProseCandidate] = useState<ProseGenerationCandidateV1 | null>(null)
  const [proseGenerationError, setProseGenerationError] = useState('')
  const [planReconciliationCurrent, setPlanReconciliationCurrent] = useState(false)
  const [organizationRun, setOrganizationRun] = useState<ChapterOrganizationRun | null>(null)
  const [organizationCurrent, setOrganizationCurrent] = useState(false)
  const [organizingChapter, setOrganizingChapter] = useState(false)
  const [organizationError, setOrganizationError] = useState('')
  const [showOrganization, setShowOrganization] = useState(false)
  const [transitionCandidate, setTransitionCandidate] = useState<ChapterTransitionCandidateV1 | null>(null)
  const [transitionRunId, setTransitionRunId] = useState<number | null>(null)
  const [postAdoptionRunId, setPostAdoptionRunId] = useState<number | null>(null)
  const [postAdoptionChainState, setPostAdoptionChainState] = useState<ChapterPostAdoptionChainStateV1 | null>(null)
  const postAdoptionSettings = useMemo(() => {
    if (!activeWork || activeWork.projectId !== project.id || activeWork.worldId !== project.activeWorldId
      || activeWork.id !== project.activeWorkId) return null
    return resolveWorkPostAdoptionSettingsV1(activeWork)
  }, [activeWork, project.id, project.activeWorldId, project.activeWorkId])
  const [postAdoptionInvalidation, setPostAdoptionInvalidation] = useState<{ deletedChunks: number; staleSummaries: number; demotedFacts: number } | null>(null)
  const [transitionError, setTransitionError] = useState('')
  const [consistencyRun, setConsistencyRun] = useState<ConsistencyAgentRun | null>(null)
  const [consistencyCurrent, setConsistencyCurrent] = useState(false)
  const aiConfig = useAIConfigStore(s => s.config)
  const dialog = useDialog()

  const updatePostAdoptionSnapshot = useCallback((snapshot: AgentRunSnapshotV1) => {
    transitionSnapshotRef.current = snapshot
    setPostAdoptionRunId(snapshot.run.id)
    setPostAdoptionChainState(chapterPostAdoptionChainStateV1(snapshot))
  }, [])

  useEffect(() => {
    const scope = editorWorkspaceScope
    const chapterId = currentChapter?.id
    if (!scope || chapterId == null || postAdoptionRunId == null || postAdoptionChainState !== 'downstream-suggested') return
    let active = true
    const subscription = liveQuery(() => db.agentRuns.get(postAdoptionRunId)).subscribe({
      next: run => {
        if (!active || run?.status !== 'cancelled') return
        void readAgentRunV1(scope, postAdoptionRunId).then(snapshot => {
          if (active && matchesProseView(scope, chapterId) && transitionSnapshotRef.current?.run.id === postAdoptionRunId
            && chapterPostAdoptionChainStateV1(snapshot) === 'downstream-skipped') updatePostAdoptionSnapshot(snapshot)
        }).catch(error => {
          if (active && matchesProseView(scope, chapterId)) {
            setTransitionError(error instanceof Error ? error.message : '读取章后跳过回执失败')
          }
        })
      },
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [currentChapter?.id, editorWorkspaceScope, matchesProseView, postAdoptionChainState, postAdoptionRunId, updatePostAdoptionSnapshot])

  useEffect(() => {
    consistencyRunRef.current = consistencyRun
  }, [consistencyRun])

  useEffect(() => {
    transitionCandidateRef.current = transitionCandidate
  }, [transitionCandidate])

  useEffect(() => {
    proseCandidateRef.current = proseCandidate
  }, [proseCandidate])

  // HARNESS-45/53: recover current impact patch and author review evidence on remount.
  useEffect(() => {
    let active = true
    setImpactGraph(null)
    setImpactRemediationPlan(null)
    setFutureEvolutionPlan(null)
    setImpactRemediationReceipt(null)
    setImpactRemediationError('')
    setImpactPostCorrectionReplan(null)
    setImpactDownstreamSchedule(null)
    setImpactReviewItemId(null)
    setImpactReviewDecision('acknowledged')
    setImpactReviewNote('')
    setImpactReviewReceipt(null)
    setImpactReviewError('')
    setImpactReviewRecords([])
    setImpactInfo(null)
    setImpactPatchTargetId(null)
    setImpactPatchSummary('')
    setImpactPatchReason('')
    setImpactPatchCandidate(null)
    setImpactPatchError('')
    setImpactOutlineRegenerationItemId(null)
    setImpactOutlineRegenerationCandidate(null)
    setImpactOutlineRegenerationRecovering(false)
    setImpactOutlineRegenerationReceipt(null)
    setImpactOutlineRegenerationError('')
    setImpactStoryTimelineRegenerationItemId(null)
    setImpactStoryTimelineRegenerationCandidate(null)
    setImpactStoryTimelineRegenerationRecovering(false)
    setImpactStoryTimelineRegenerationReceipt(null)
    setImpactStoryTimelineRegenerationError('')
    if (!currentChapter?.id) return () => { active = false }
    void (async () => {
      const scope = await resolveScopeLike(project.id!)
      const [candidate, reviewState, postCorrectionState] = await Promise.all([
        readLatestImpactPatchCandidateV1({
          scope,
          sourceChapterId: currentChapter.id!,
        }).catch(error => {
          console.warn('[ImpactPatch] durable candidate 恢复失败:', error)
          return null
        }),
        readCurrentImpactAuthorReviewStateV1({
          scope,
          chapterId: currentChapter.id!,
        }).catch(error => {
          console.warn('[ImpactReview] durable review 恢复失败:', error)
          return null
        }),
        readCurrentImpactPostCorrectionReplanV1({
          scope,
          chapterId: currentChapter.id!,
        }).catch(error => {
          console.warn('[ImpactReplan] 修正后重规划恢复失败:', error)
          return null
        }),
      ])
      if (!active) return
      if (postCorrectionState) {
        let scheduleRecoveryError = ''
        const downstreamSchedule = await readImpactDownstreamScheduleV1({
          scope,
          expectedReplan: postCorrectionState,
        }).catch(error => {
          console.warn('[ImpactSchedule] 下游调度恢复失败:', error)
          scheduleRecoveryError = error instanceof Error ? error.message : 'H57 下游调度证据无法恢复。'
          return null
        })
        const [
          pendingRegeneration,
          completedRegenerations,
          pendingTimelineRegeneration,
          completedTimelineRegenerations,
          currentReviews,
        ] = await Promise.all([
          readPendingImpactOutlineRegenerationCandidateV1({
            scope,
            sourceChapterId: currentChapter.id!,
          }).catch(error => {
            console.warn('[ImpactOutlineRegeneration] durable candidate 恢复失败:', error)
            return null
          }),
          readCompletedImpactOutlineRegenerationsV1({
            scope,
            sourceChapterId: currentChapter.id!,
          }).catch(error => {
            console.warn('[ImpactOutlineRegeneration] terminal receipt 恢复失败:', error)
            return []
          }),
          readPendingImpactStoryTimelineRegenerationCandidateV1({
            scope,
            sourceChapterId: currentChapter.id!,
          }).catch(error => {
            console.warn('[ImpactStoryTimelineRegeneration] durable candidate 恢复失败:', error)
            return null
          }),
          readCompletedImpactStoryTimelineRegenerationsV1({
            scope,
            sourceChapterId: currentChapter.id!,
          }).catch(error => {
            console.warn('[ImpactStoryTimelineRegeneration] terminal receipt 恢复失败:', error)
            return []
          }),
          readImpactAuthorReviewsV1({
            scope,
            plan: postCorrectionState.output.plan,
          }).catch(error => {
            console.warn('[ImpactOutlineRegeneration] 依赖复核恢复失败:', error)
            return []
          }),
        ])
        if (!active) return
        const currentReviewByItem = new Map(currentReviews.map(review => [review.output.itemId, review]))
        const eligibleRegenerationItems = downstreamSchedule?.items
          .filter(item => item.executor === 'outline-regeneration' && item.status === 'ready')
          .map(item => postCorrectionState.output.plan.items.find(planItem => planItem.id === item.itemId)!)
          .filter(Boolean) ?? []
        const eligibleTimelineRegenerationItems = downstreamSchedule?.items
          .filter(item => item.executor === 'story-timeline-regeneration' && item.status === 'ready')
          .map(item => postCorrectionState.output.plan.items.find(planItem => planItem.id === item.itemId)!)
          .filter(Boolean) ?? []
        const blockedScheduleItem = downstreamSchedule?.items.find(item => item.status === 'blocked')
        const blockedRegenerationItem = postCorrectionState.output.plan.items
          .find(item => item.id === blockedScheduleItem?.itemId)
        const reviewTarget = blockedRegenerationItem
          ?? eligibleRegenerationItems[0]
          ?? eligibleTimelineRegenerationItems[0]
        const firstReviewDependency = postCorrectionState.output.plan.items.find(item => (
          reviewTarget?.dependencyNodeIds.includes(item.nodeId) && item.mode === 'author-confirmed'
        ))
        const selectedReview = currentReviewByItem.get(firstReviewDependency?.id ?? '')
        setImpactPostCorrectionReplan(postCorrectionState)
        setImpactDownstreamSchedule(downstreamSchedule)
        if (!downstreamSchedule) {
          setImpactRemediationError(scheduleRecoveryError || 'H57 下游调度证据无法恢复；生成式入口已停止，请刷新计划后重试。')
        }
        setImpactGraph(postCorrectionState.output.graph)
        setImpactRemediationPlan(postCorrectionState.output.plan)
        setImpactRemediationReceipt(postCorrectionState.receiptHash)
        setImpactOutlineRegenerationCandidate(pendingRegeneration?.candidate ?? null)
        setImpactOutlineRegenerationRecovering(pendingRegeneration?.recovering ?? false)
        setImpactStoryTimelineRegenerationCandidate(pendingTimelineRegeneration?.candidate ?? null)
        setImpactStoryTimelineRegenerationRecovering(pendingTimelineRegeneration?.recovering ?? false)
        setImpactReviewRecords(currentReviews)
        setImpactReviewItemId(firstReviewDependency?.id ?? null)
        setImpactReviewDecision(selectedReview?.output.decision ?? 'acknowledged')
        setImpactReviewNote(selectedReview?.output.note ?? '')
        setImpactReviewReceipt(selectedReview?.receiptHash ?? null)
        setImpactOutlineRegenerationItemId(
          pendingRegeneration?.candidate.item.id
          ?? eligibleRegenerationItems[0]?.id
          ?? null,
        )
        setImpactOutlineRegenerationReceipt(completedRegenerations[0]?.receiptHash ?? null)
        setImpactStoryTimelineRegenerationItemId(
          pendingTimelineRegeneration?.candidate.item.id
          ?? eligibleTimelineRegenerationItems[0]?.id
          ?? null,
        )
        setImpactStoryTimelineRegenerationReceipt(completedTimelineRegenerations[0]?.receiptHash ?? null)
        setImpactInfo(
          pendingTimelineRegeneration
            ? pendingTimelineRegeneration.recovering
              ? '已恢复作者确认的年表重建意图；请继续完成原任务，不会重新调用模型。'
              : '已恢复一条 H57 故事年表重建候选；确认前不会修改正式事件。'
            : pendingRegeneration
            ? pendingRegeneration.recovering
              ? '已恢复作者确认的章纲重建意图；请继续完成原任务，不会重新调用模型。'
              : '已恢复一条 H57 生成式后续章纲候选；确认前不会修改正式摘要。'
            : blockedRegenerationItem && firstReviewDependency
              ? `H57 生成式目标仍等待直接依赖复核：${firstReviewDependency.reason}`
            : `已恢复人工修正后的当前计划：已解决 ${postCorrectionState.output.resolvedItemIds.length} 项、仍需处理 ${postCorrectionState.output.remainingItemIds.length} 项、新增 ${postCorrectionState.output.newItemIds.length} 项。`,
        )
      } else if (reviewState) {
        const selectedReview = reviewState.reviews.find(record => record.output.decision === 'needs-manual-action')
          ?? reviewState.reviews[0]
        setImpactGraph(reviewState.graph)
        setImpactRemediationPlan(reviewState.plan)
        setImpactReviewRecords(reviewState.reviews)
        setImpactReviewItemId(selectedReview.output.itemId)
        setImpactReviewDecision(selectedReview.output.decision)
        setImpactReviewNote(selectedReview.output.note)
        setImpactReviewReceipt(selectedReview.receiptHash)
        setImpactInfo(`已从 Run 账本恢复 ${reviewState.reviews.length} 项当前作者复核；正式数据未改变。`)
      }
      if (candidate) {
        setImpactPatchCandidate(candidate)
        setImpactPatchTargetId(candidate.proposal.recordId)
        setImpactPatchSummary(candidate.proposal.fields.summary)
        setImpactPatchReason(candidate.proposal.reason)
        setImpactInfo('发现一条待作者确认的影响修订候选；确认前不会改动正式大纲。')
      }
    })().catch(error => {
      if (active) console.warn('[ImpactRecovery] 影响状态恢复失败:', error)
    })
    return () => { active = false }
  }, [currentChapter?.id, currentChapter?.outlineNodeId, project.id])

  const displayProseTaskResult = useCallback(async (scope: WorkspaceScope, result: ProseLengthTaskResultV2) => {
    const closed = ['completed', 'cancelled', 'failed', 'recovery_required'].includes(result.snapshot.projection.state)
    if (result.disposition === 'raw-only' || closed) {
      if (!matchesProseView(scope, result.root.chapterId)) return
      let tokenUsage: Awaited<ReturnType<typeof readProseGenerationObservedUsageV1>> = null
      try { tokenUsage = await readProseGenerationObservedUsageV1({ scope, runId: result.runId, attempt: 1 }) }
      catch { /* A foreign or unreadable run keeps its saved original without inventing metering. */ }
      if (!matchesProseView(scope, result.root.chapterId)) return
      setProseTaskRecord(result)
      setProseCandidate(null); proseCandidateRef.current = null
      proseSnapshotRef.current = result.snapshot
      restoreAI({ output: result.text, operation: result.root.operation, error: result.reason, tokenUsage })
      return
    }
    const published = await publishProseLengthTaskCandidateV2({ scope, result })
    if (!matchesProseView(scope, result.root.chapterId)) return
    const tokenUsage = await readProseGenerationObservedUsageV1({ scope, runId: result.runId, attempt: 1 })
    if (!matchesProseView(scope, result.root.chapterId)) return
    setProseTaskRecord(null)
    setProseCandidate(published.candidate); proseCandidateRef.current = published.candidate
    proseSnapshotRef.current = published.snapshot
    restoreAI({ output: published.candidate.outputText, operation: published.candidate.operation, tokenUsage })
  }, [matchesProseView, restoreAI])

  // H7: durable prose candidates survive editor unmounts and browser refreshes.
  // Only restore candidates whose source chapter hash is still current; stale
  // output remains in the event ledger for audit but is never shown as adoptable.
  useEffect(() => {
    let active = true
    const chapterId = currentChapter?.id
    if (ai.isStreaming || proseTaskRef.current?.chapterId === chapterId
      || ai.operation && !['generate', 'continue'].includes(ai.operation) && !ai.operation.startsWith('prose-task.')) return () => { active = false }
    setProseTaskRecord(null); setProseTaskProgress(null); setProseTaskBusy(false)
    if (!chapterId) {
      setProseCandidate(null)
      proseCandidateRef.current = null
      return () => { active = false }
    }
    setProseCandidate(null)
    proseCandidateRef.current = null
    void (async () => {
      const scope = await resolveScopeLike(project.id!)
      const candidate = await readLatestProseGenerationCandidateV1({
        scope,
        chapterId,
      })
      if (!active) return
      const recovered = candidate ? await recoverProseGenerationCandidateV1({ scope, candidate }) : null
      if (!active) return
      if (candidate && recovered?.projection.state === 'awaiting_confirmation') {
        const tokenUsage = await readProseGenerationObservedUsageV1({ scope, runId: candidate.durable.runId, attempt: candidate.durable.attempt })
        if (!active || !matchesProseView(scope, chapterId)) return
        setProseCandidate(candidate)
        proseCandidateRef.current = candidate
        restoreAI({ output: candidate.outputText, operation: candidate.operation, tokenUsage })
        proseSnapshotRef.current = recovered
        return
      }
      const taskRunId = await findLatestProseLengthTaskV2(scope, chapterId)
      if (!active || !matchesProseView(scope, chapterId)) return
      if (taskRunId != null) {
        try {
          const stored = await readProseLengthTaskV2(scope, taskRunId)
          if (!active || !matchesProseView(scope, chapterId) || stored.snapshot.projection.state === 'completed') return
          setActiveLengthPlan(stored.root.lengthPlan)
          const last = stored.history[stored.history.length - 1]
          setProseTaskProgress({ scope, runId: taskRunId, rounds: stored.history.length, words: last?.round.observation.measuredWords ?? 0, status: 'stored' })
          if (isProseLengthTaskExecutingV2(scope, taskRunId)) { setProseTaskBusy(true); return }
          if (stored.state.resultRef) {
            const result = await runProseLengthTaskV2({ scope, runId: taskRunId, ai: proseStreamRef.current })
            if (active && matchesProseView(scope, chapterId)) await displayProseTaskResult(scope, result)
          }
        } catch (error) {
          if (active && matchesProseView(scope, chapterId)) {
            setProseTaskProgress({ scope, runId: taskRunId, rounds: 0, words: 0, status: 'verify-failed' })
            setProseGenerationError(error instanceof Error ? error.message : '原正文运行需要核对；没有重新请求。')
          }
        }
        return
      }
      if (ai.operation?.startsWith('prose-task.')) return
      const interrupted = await readLatestInterruptedProseGenerationV1({ scope, chapterId })
      if (active && editorChapterIdRef.current === chapterId && interrupted) restoreAI({ output: interrupted.outputText,
        operation: interrupted.operation, error: interrupted.message, tokenUsage: interrupted.observedUsage ?? null })
    })().catch(error => {
      if (active) console.warn('[ProseGeneration] durable candidate 恢复失败:', error)
    })
    return () => { active = false }
  }, [currentChapter?.id, project.id, project.activeWorldId, project.activeWorkId, restoreAI, displayProseTaskResult, matchesProseView, ai.isStreaming, ai.operation])

  // 字数（基于纯文本）
  const wordCount = useMemo(() => countWords(plainText), [plainText])

  // 有未保存内容时阻止页面关闭
  useBeforeUnload(hasPendingChapterDrafts || (content !== savedContent && plainText.length > 0))

  useEffect(() => { loadChapters(project.id!) }, [project.id, loadChapters])
  useEffect(() => { if (stateCardTarget) void loadStateCards(stateCardTarget) }, [stateCardTarget, loadStateCards])
  useEffect(() => { loadCharacters(project.id!) }, [project.id, loadCharacters])
  useEffect(() => { loadArcs(project.id!) }, [project.id, loadArcs])
  useEffect(() => { loadForeshadows(project.id!) }, [project.id, loadForeshadows])
  useEffect(() => { loadItemLedger(project.id!) }, [project.id, loadItemLedger])
  useEffect(() => { loadLocations(project.id!) }, [project.id, loadLocations])
  useEffect(() => { loadCodex(project.id!) }, [project.id, loadCodex])
  useEffect(() => { loadDetailedOutlines(project.id!) }, [project.id, loadDetailedOutlines])
  useEffect(() => { loadEmotionBeats(project.id!) }, [project.id, loadEmotionBeats])
  useEffect(() => {
    let active = true
    setOrganizationRun(null)
    setOrganizationCurrent(false)
    setShowOrganization(false)
    setOrganizationError('')
    setPostAdoptionRunId(null)
    setPostAdoptionChainState(null)
    if (!currentChapter?.id) return () => { active = false }
    void (async () => {
      const scope = await resolveScopeLike(project.id!)
      const run = await readLatestChapterOrganizationRun({
        projectId: project.id!,
        chapterId: currentChapter.id!,
      })
      let postAdoptionSnapshot: AgentRunSnapshotV1 | null = null
      const linkedPostAdoptionSnapshot = await readLatestChapterPostAdoptionRunV1({
        scope,
        chapterId: currentChapter.id!,
      })
      const linkedParentRunId = linkedPostAdoptionSnapshot?.contract.lineage?.parent.runId
      const linkedChainState = linkedParentRunId == null
        ? null
        : (await readChapterPostAdoptionChainStatusV1({
            scope,
            parentRunId: linkedParentRunId,
            chapterId: currentChapter.id!,
          })).state
      if (run?.candidate.durable?.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization) {
        try {
          postAdoptionSnapshot = await recoverChapterPostAdoptionOrganizationV1({
            scope,
            candidate: run.candidate as ChapterOrganizationRun['candidate'] & {
              durable: ChapterPostAdoptionDurableEvidenceV1
            },
          })
        } catch (error) {
          console.warn('[ChapterPostAdoption] 恢复 durable 候选证据失败:', error)
        }
      } else if (run?.candidate.durable) {
        try {
          await recoverChapterOrganizationCandidateV1({
            scope,
            candidate: run.candidate,
          })
        } catch (error) {
          console.warn('[ChapterOrganization] 恢复 durable 候选证据失败:', error)
        }
      }
      const current = run ? await isChapterOrganizationCurrent(run.candidate) : false
      if (!active) return
      setOrganizationRun(run)
      setOrganizationCurrent(current)
      if (linkedPostAdoptionSnapshot) {
        transitionSnapshotRef.current = linkedPostAdoptionSnapshot
        setPostAdoptionRunId(linkedPostAdoptionSnapshot.run.id)
        setPostAdoptionChainState(linkedChainState ?? chapterPostAdoptionChainStateV1(linkedPostAdoptionSnapshot))
      } else if (postAdoptionSnapshot) {
        transitionSnapshotRef.current = postAdoptionSnapshot
        setPostAdoptionRunId(postAdoptionSnapshot.run.id)
        setPostAdoptionChainState(chapterPostAdoptionChainStateV1(postAdoptionSnapshot))
      }
    })().catch(error => {
      if (active) setOrganizationError(error instanceof Error ? error.message : '读取整理记录失败')
    })
    return () => { active = false }
  }, [currentChapter?.id, project.id])
  useEffect(() => {
    let active = true
    transitionSnapshotRef.current = null
    setTransitionCandidate(null)
    transitionCandidateRef.current = null
    setPendingDiffs(null)
    setTransitionRunId(null)
    setTransitionError('')
    if (!currentChapter?.id) return () => { active = false }
    void (async () => {
      const scope = await resolveScopeLike(project.id!)
      const stored = await readLatestChapterTransitionCandidateV1({
        scope,
        chapterId: currentChapter.id!,
      })
      const recovered = stored
        ? await recoverChapterTransitionCandidateV1({ scope, candidate: stored })
        : null
      if (!active || !recovered) return
      setTransitionCandidate(recovered)
      setTransitionRunId(recovered.durable.runId)
      setPendingDiffs(recovered.stateDiffs)
    })().catch(error => {
      if (active) setTransitionError(error instanceof Error ? error.message : '读取章节后处理记录失败')
    })
    return () => { active = false }
  }, [currentChapter?.id, project.id])
  useEffect(() => {
    let active = true
    setConsistencyRun(null)
    setConsistencyCurrent(false)
    if (!currentChapter?.id) return () => { active = false }
    void (async () => {
      const run = await readLatestConsistencyAgentRun({
        projectId: project.id!,
        chapterId: currentChapter.id!,
      })
      if (run?.candidate.durable?.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency) {
        const scope = await resolveScopeLike(project.id!)
        const recovered = await recoverChapterPostAdoptionConsistencyV1({
          scope,
          candidate: run.candidate,
        })
        if (active && recovered) {
          let currentSnapshot = recovered
          if (recovered.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]?.status === 'succeeded') {
            try {
              currentSnapshot = (await verifyChapterPostAdoptionRunV1({
                scope,
                runId: recovered.run.id,
              })).snapshot
            } catch {
              // Earlier post-adoption steps may still need recovery or author confirmation.
            }
          }
          if (!active) return
          transitionSnapshotRef.current = currentSnapshot
          setPostAdoptionRunId(currentSnapshot.run.id)
          setPostAdoptionChainState(chapterPostAdoptionChainStateV1(currentSnapshot))
        }
      }
      const current = !run
        ? false
        : run.candidate.durable?.stepId === CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1
          ? (await refreshDurableConsistencyAuditFreshnessV1({
            scope: await resolveScopeLike(project.id!),
            candidate: run.candidate,
          })).current
          : await isConsistencyAgentCurrent(run.candidate)
      if (!active) return
      setConsistencyRun(run)
      setConsistencyCurrent(current)
      if (run) {
        useReviewResultStore.getState().setConsistency(
          currentChapter.id!,
          toConsistencyAuditResult(run.candidate),
        )
      }
    })().catch(error => {
      if (active) setTransitionError(error instanceof Error ? error.message : '一致性记录恢复失败')
    })
    return () => { active = false }
  }, [currentChapter?.id, project.id])
  useEffect(() => {
    setPendingGeneration(null)
  }, [currentChapter?.id, outlineNodeId])

  // 如果从大纲进入，选择/创建对应章节（自动创建）
  useEffect(() => {
    if (!outlineNodeId) return
    const existing = pickBestChapterForOutline(chapters.filter(c => c.outlineNodeId === outlineNodeId))
    if (existing?.id) {
      selectChapter(existing.id)
      return
    }

    const node = nodes.find(n => n.id === outlineNodeId)
    if (!node || creatingChapterForOutlineRef.current.has(outlineNodeId)) return

    creatingChapterForOutlineRef.current.add(outlineNodeId)
    void getOrCreateByOutlineNode(project.id!, outlineNodeId)
      .then(chapter => {
        if (chapter.id) selectChapter(chapter.id)
      })
      .finally(() => {
        creatingChapterForOutlineRef.current.delete(outlineNodeId)
      })
  }, [outlineNodeId, chapters, selectChapter, nodes, getOrCreateByOutlineNode, project.id])

  /** CM 激活时以会话为准读取真实正文；非 CM 路径保持原 editorRef→content 回退。 */
  const readActiveEditorContent = useCallback((): { html: string; plain: string; wordCount: number } => {
    const session = markdownSessionRef.current
    if (session) {
      const html = session.getHtml()
      const plain = session.getPlainText()
      return { html, plain, wordCount: session.getWordCount() }
    }
    const html = editorRef.current?.getHTML() ?? content
    const plain = editorRef.current?.getPlainText() ?? htmlToPlainText(html)
    return { html, plain, wordCount: countWords(plain) }
  }, [content])

  const persistCurrentEditorContent = useCallback(async (): Promise<{ html: string; plain: string; wordCount: number } | null> => {
    const chapter = currentChapter as ChapterEditorRecordV1 | null, owner = proseViewOwnerRef.current
    if (!chapter?.id) return null
    if (chapter.projectId !== owner.projectId || chapter.workId !== owner.workId) throw new Error('章节不属于当前作品；修改仍保留，未确认保存。')
    const ownsView = () => editorChapterIdRef.current === chapter.id && proseViewOwnerRef.current.projectId === owner.projectId
      && proseViewOwnerRef.current.worldId === owner.worldId && proseViewOwnerRef.current.workId === owner.workId
    await flushChapterDrafts()
    if (!ownsView()) throw new Error('章节已切换；原稿仍保留，未将当前编辑器写入旧章节。')
    const { html, plain, wordCount: wc } = readActiveEditorContent()
    if (shouldPersistChapterEditorContentV1(chapter, html, wc)) {
      await updateChapter(chapter.id, { content: html, wordCount: wc })
    }
    const actual = await db.chapters.get(chapter.id)
    const currentSnapshot = ownsView() && readActiveEditorContent().html === html
    assertChapterEditorSavedV1(chapter, actual, currentSnapshot ? { content: html, wordCount: wc } : {})
    if (currentSnapshot) {
      setContent(html); setPlainText(plain)
      setSavedContent(html)
    }
    return { html, plain, wordCount: wc }
  }, [currentChapter, updateChapter, flushChapterDrafts, readActiveEditorContent])

  const handleManualSave = useCallback(async () => {
    if (manualSaving) return
    const chapterId = editorChapterIdRef.current
    setManualSaving(true)
    setManualSaveError('')
    try {
      await persistCurrentEditorContent()
    } catch (error) {
      if (editorChapterIdRef.current === chapterId) setManualSaveError(error instanceof Error ? error.message : String(error))
    } finally {
      setManualSaving(false)
    }
  }, [manualSaving, persistCurrentEditorContent])

  const handleStatusChange = useCallback(async (status: ChapterStatus) => {
    const chapter = currentChapter as ChapterEditorRecordV1 | null, owner = proseViewOwnerRef.current
    if (!chapter?.id) return
    const sequence = ++statusSaveSequence.current
    if (owner.projectId == null || owner.worldId == null || owner.workId == null
      || chapter.projectId !== owner.projectId || chapter.workId !== owner.workId) {
      setManualSaveError('章节不属于当前作品；修改仍保留，未更改状态。')
      return
    }
    const scope = { projectId: owner.projectId, worldId: owner.worldId, workId: owner.workId }
    const ownsView = () => editorChapterIdRef.current === chapter.id && proseViewOwnerRef.current.projectId === owner.projectId
      && proseViewOwnerRef.current.worldId === owner.worldId && proseViewOwnerRef.current.workId === owner.workId
    setManualSaveError('')
    try {
      await flushChapterDrafts()
      if (!ownsView()) throw new Error('章节已切换；原稿仍保留，未更改旧章节状态。')
      const { html, plain, wordCount: wc } = readActiveEditorContent()
      const patch = buildChapterStatusPatchV1(html, wc, status)
      await updateChapter(chapter.id, patch, { scope, changeStatus: true })
      const actual = await db.chapters.get(chapter.id)
      if (sequence !== statusSaveSequence.current) return
      const currentSnapshot = ownsView() && readActiveEditorContent().html === html
      assertChapterEditorSavedV1(chapter, actual, currentSnapshot ? patch : { status })
      if (currentSnapshot) {
        setContent(html); setPlainText(plain)
        setSavedContent(html)
      }
    } catch (error) {
      if (ownsView() && sequence === statusSaveSequence.current) setManualSaveError(error instanceof Error ? error.message : String(error))
    }
  }, [currentChapter, updateChapter, flushChapterDrafts, readActiveEditorContent])

  // 切换章节：同步到本地 state（RichEditor 会基于 value 重建内容）
  useEffect(() => {
    const draft = currentChapter?.id == null ? null : chapterDrafts.read(currentChapter.id)
    if (draft) {
      setContent(draft.html)
      setPlainText(draft.plainText)
      return
    }
    if (!currentChapter && chapterDrafts.hasPending()) return
    const raw = currentChapter?.content || ''
    if (!currentChapter?.id || loadedEditorChapterIdRef.current !== currentChapter.id) {
      loadedEditorChapterIdRef.current = currentChapter?.id ?? null
      setContent(raw)
      setPlainText(htmlToPlainText(raw))
      return
    }
    // A list refresh may resolve with a row read before our save. Verify later
    // store notifications against the actual record before replacing the editor.
    let active = true
    void db.chapters.get(currentChapter.id).then(latest => {
      if (!active || !latest || latest.projectId !== project.id) return
      const pending = chapterDrafts.read(latest.id!)
      const html = pending?.html ?? latest.content ?? ''
      setContent(html)
      setPlainText(pending?.plainText ?? htmlToPlainText(html))
    }).catch(error => {
      if (active) setManualSaveError(error instanceof Error ? error.message : '正文读取失败；编辑器内容已保留。')
    })
    return () => { active = false }
  }, [currentChapter, chapterDrafts, project.id])

  // 切换章节时同步 savedContent（只在章节 id 变化时）
  useEffect(() => {
    setSavedContent(currentChapter?.content || '')
    setManualSaveError('')
  }, [currentChapter?.id]) // eslint-disable-line react-hooks/exhaustive-deps -- 保存基线只在切章时重置，自动保存不能重置脏状态

  useEffect(() => {
    setCompareSourceHtml(null)
  }, [currentChapter?.id])


  // 自动保存
  // Debounce only author-staged buffers. A cleanup's older React value must
  // never overwrite a newer buffer that the navigation barrier already saved.
  useAutoSave(content, useCallback(async () => {
    await flushChapterDrafts().catch(() => undefined)
  }, [flushChapterDrafts]))

  const modeControlsAvailable = useRef(false)
  modeControlsAvailable.current = markdownAdmitted && compareSourceHtml == null && !manualSaving
  /** 富文本↔CM 是明确编辑边界：保存草稿后核对原作者窗口及章节，再切换。 */
  const switchMarkdownMode = useCallback(async (
    next: LongformMarkdownEditorModeV1, assertReady?: () => Promise<void>,
  ): Promise<ChapterEditorModeChange> => {
    const chapterId = editorChapterIdRef.current
    const owner = proseViewOwnerRef.current
    const currentMode = markdownModeRef.current
    const isCurrent = () => chapterId != null && editorChapterIdRef.current === chapterId
      && proseViewOwnerRef.current.projectId === owner.projectId && proseViewOwnerRef.current.worldId === owner.worldId
      && proseViewOwnerRef.current.workId === owner.workId && markdownModeRef.current === currentMode
      && modeControlsAvailable.current && Boolean(editorRef.current || markdownHostRef.current) && !pendingPasteRef.current
    if (markdownTransitionRef.current || next === currentMode || !isCurrent()) return 'conflict'
    markdownTransitionRef.current = true
    setMarkdownSwitching(true)
    setMarkdownError('')
    try {
      try {
        await flushChapterDrafts()
      } catch (error) {
        if (isCurrent()) setMarkdownError(error instanceof Error ? error.message : '草稿尚未保存成功，已停留当前模式。')
        return 'save_failed'
      }
      if (!isCurrent()) return 'conflict'
      await assertReady?.()
      if (!isCurrent() || chapterDrafts.hasPending()) return 'conflict'
      setMarkdownMode(next)
      return 'switched'
    } finally {
      markdownTransitionRef.current = false
      setMarkdownSwitching(false)
    }
  }, [chapterDrafts, flushChapterDrafts])

  // 打开章节时按 plan 用户交互合同裁决默认模式：既有非空章保持原富文本语义，
  // 只有新空章才默认实时预览；打开本身不写库、不推进 revision。
  // 这里不改会话键：换章引发的重建由会话生命周期 effect 的 cleanup 负责。
  useEffect(() => {
    setMarkdownMode(markdownAdmitted ? LongformMarkdownSessionV1.defaultModeFor(currentChapter?.content ?? '') : 'richtext')
    setMarkdownError('')
    // 只在换章/准入变化时重新裁决；content 每键变化不能重置模式或拆掉进行中的会话。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentChapter?.id, markdownAdmitted])

  const markdownCmActive = markdownAdmitted && markdownMode !== 'richtext'
  // 生命周期 effect 不能把 mode 放进依赖：否则每次源码↔预览都重建会话并丢掉撤销栈。
  markdownModeRef.current = markdownMode

  // R8 挂载：同章同准入只维持一份 CM 会话/state/history；离开 CM 或换章才销毁。
  // 打开/滚动/光标/源码↔预览切换 0 章节更新：仅 html 实际变化才 stage 草稿。
  useEffect(() => {
    const host = markdownHostRef.current
    if (!markdownCmActive || !host || !currentChapter?.id) return
    const scope = editorWorkspaceScope
    const chapterId = currentChapter.id
    const chapterUid = currentChapter.ragDocumentId
    if (!scope || !chapterUid) { setMarkdownError('章节稳定身份不可用，Markdown 模式未开启。'); return }
    const mountKey = longformMarkdownMountKeyV1({ scope, chapterId })
    if (markdownMountKeyRef.current === mountKey && markdownSessionRef.current) return
    const baselineHtml = chapterDrafts.read(chapterId)?.html ?? currentChapter.content ?? ''
    let session: LongformMarkdownSessionV1
    try {
      session = new LongformMarkdownSessionV1({
        identity: buildLongformMarkdownIdentityV1(scope, chapterId, chapterUid),
        html: baselineHtml,
        parent: host,
        onHtmlChange: (html, plainText) => stageEditorDraft(html, plainText),
        onError: error => setMarkdownError(error.message),
        onRichText: () => { void switchMarkdownMode('richtext') },
        onLargePaste: pending => { pendingPasteRef.current = pending; setPendingPaste(pending) },
        placeholder: '开始写作…',
        entityReferences: entityReferencesRef.current,
      })
      session.setDisplayMode(markdownModeRef.current === 'source' ? 'source' : 'preview')
    } catch (error) {
      setMarkdownError(error instanceof Error ? error.message : 'Markdown 会话建立失败；已保留富文本。')
      return
    }
    markdownSessionRef.current = session
    markdownMountKeyRef.current = mountKey
    setMarkdownError('')
    return () => {
      session.destroy()
      if (markdownSessionRef.current === session) markdownSessionRef.current = null
      if (markdownMountKeyRef.current === mountKey) markdownMountKeyRef.current = ''
    }
    // 重建只由换章/准入/CM 边界触发，绝不随显示模式或每键 content 重建。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markdownCmActive, currentChapter?.id, currentChapter?.ragDocumentId, editorWorkspaceScope, switchMarkdownMode])

  // 源码↔实时预览：同一个 CM 会话/EditorState/history 只切显示，不重建、不写库。
  useEffect(() => {
    const session = markdownSessionRef.current
    if (!session || !markdownCmActive) return
    try {
      session.setDisplayMode(markdownMode === 'source' ? 'source' : 'preview')
    } catch (error) {
      setMarkdownError(error instanceof Error ? error.message : '切换显示失败，当前草稿已保留。')
    }
  }, [markdownMode, markdownCmActive])

  /**
   * 外部已提交内容进入 CM 会话（AI 采纳/导入/其他入口 updateChapter）。
   * 只在章行确实是已提交状态时才同步，并让 adapter 校验身份/版本/基线；
   * 任一不符即抛错——这里只显式提示并保留作者未保存输入，不覆盖、不静默丢弃。
   * 同步本身 0 次 updateChapter、0 次 AI 调用，撤销是新作者编辑。
   */
  useEffect(() => {
    const session = markdownSessionRef.current
    const chapterId = currentChapter?.id
    if (!session || chapterId == null || !markdownCmActive) return
    const incoming = currentChapter?.content ?? ''
    if (!incoming) return
    const storeUpdatedAt = currentChapter?.updatedAt
    let sessionHtml: string
    try {
      sessionHtml = session.getHtml()
    } catch (error) {
      setMarkdownError(error instanceof Error ? error.message : '当前 Markdown 草稿尚不能核对，外部内容未同步。')
      return
    }
    if (incoming === sessionHtml) return
    let cancelled = false
    void (async () => {
      try {
        const committed = await db.chapters.get(chapterId)
        if (cancelled) return
        if (!committed || committed.projectId !== project.id) return
        // 章行必须仍是本次观测到的已提交版本；否则等下一轮，避免拿旧值覆盖。
        if (committed.content !== incoming || committed.updatedAt !== storeUpdatedAt) return
        session.commitExternalHtml({
          identity: session.adapter.identity,
          sourceRevision: session.getSourceRevision(),
          baselineEpoch: session.adapter.baselineEpoch,
          sourceHtml: sessionHtml,
          html: committed.content,
          receiptId: `chapter-commit:${chapterId}:${committed.updatedAt}`,
          origin: 'external-adopt',
        })
        if (cancelled) return
        // 本地视图状态跟随已提交内容；不落库、不产生 revision。
        setContent(committed.content)
        setPlainText(htmlToPlainText(committed.content))
        setSavedContent(committed.content)
        setMarkdownError('')
        setImpactInfo('正文已在其它入口更新，Markdown 会话已同步；此次同步可撤销。')
      } catch (error) {
        // 回执缺失、版本/基线不符或正在组合输入：作者草稿原样保留，只提示。
        setMarkdownError(error instanceof Error ? error.message : '外部内容未能同步到 Markdown 会话，作者草稿已保留。')
      }
    })()
    return () => { cancelled = true }
    // 只在章行的已提交内容/版本变化时评估同步；会话自身编辑不回灌。
  }, [currentChapter?.content, currentChapter?.updatedAt, currentChapter?.id, markdownCmActive, project.id])


  // 未决粘贴不得跨章或跨会话残留：换章/销毁时取消，内容仍在剪贴板。
  useEffect(() => () => {
    pendingPasteRef.current?.cancel()
    pendingPasteRef.current = null
    setPendingPaste(null)
    setPasteBusy(false)
  }, [currentChapter?.id, markdownCmActive])

  /** 确认：把已预演的粘贴作为单事务写入，并进入既有草稿缓冲。 */
  const confirmLargePaste = useCallback(async () => {
    const pending = pendingPasteRef.current
    const session = markdownSessionRef.current
    if (!pending || !session || pasteBusy) return
    setPasteBusy(true)
    try {
      const draft = await pending.draft
      session.commitPaste(draft)
      setMarkdownError('')
    } catch (error) {
      pending.cancel()
      setMarkdownError(error instanceof Error ? error.message : '粘贴未能写入，原稿与草稿已保留。')
    } finally {
      pendingPasteRef.current = null
      setPendingPaste(null)
      setPasteBusy(false)
    }
  }, [pasteBusy])

  /** 取消：不写入任何内容，草稿与 sourceRevision 保持原样。 */
  const cancelLargePaste = useCallback(() => {
    pendingPasteRef.current?.cancel()
    pendingPasteRef.current = null
    setPendingPaste(null)
    setPasteBusy(false)
    setMarkdownError('')
  }, [])

  const chapterPreviewReader = useRef<ReadChapterContextPreview | null>(null)
  const mountedOrganization = useRef<MountedChapterOrganization | null>(null)
  useEffect(() => {
    const chapterId = currentChapter?.id
    if (!editorWorkspaceScope || !chapterId || compareSourceHtml != null || markdownSwitching || manualSaving) return
    const activeSurface = () => {
      if (!matchesProseView(editorWorkspaceScope, chapterId) || pendingPasteRef.current) return null
      return markdownCmActive ? markdownSessionRef.current?.view : editorRef.current
    }
    return registerMountedChapterEditor({ scope: editorWorkspaceScope, chapterId,
      read: () => activeSurface()?.readSurfaceState() ?? null,
      async readContextPreview(operation, signal) {
        const read = chapterPreviewReader.current
        if (!read || !activeSurface()) return null
        const assembly = await read(operation, signal)
        return chapterPreviewReader.current === read && activeSurface() ? assembly : null
      },
      readOrganization: () => activeSurface() ? mountedOrganization.current?.read() ?? null : null,
      setOrganizationFocus: (cardId, selected) => Boolean(activeSurface() && mountedOrganization.current?.setFocus(cardId, selected)),
      runOrganization: (force, control) => activeSurface()
        ? mountedOrganization.current?.run(force, control) ?? Promise.resolve(null)
        : Promise.resolve(null),
      applyHistory: action => activeSurface()?.applyHistory(action) ?? false,
      prepareReplacement: (text, signal) => activeSurface()?.prepareReplacement(text, signal) ?? null,
      prepareInsertion: (text, signal) => activeSurface()?.prepareInsertion(text, signal) ?? null,
      preparePosition: (target, signal) => activeSurface()?.preparePosition(target, signal) ?? null,
      prepareFormat: (format, signal) => markdownCmActive || !activeSurface() ? null : editorRef.current?.prepareFormat(format, signal) ?? null,
      switchMode: markdownAdmitted ? switchMarkdownMode : undefined,
      flushDrafts: flushChapterDrafts })
  }, [currentChapter?.id, compareSourceHtml, editorWorkspaceScope, flushChapterDrafts, manualSaving, markdownAdmitted,
    markdownCmActive, markdownSwitching, matchesProseView, switchMarkdownMode])

  const outlineNode = currentChapter ? nodes.find(n => n.id === currentChapter.outlineNodeId) : null
  useEffect(() => {
    let cancelled = false
    if (!currentChapter?.planReconciliation) {
      setPlanReconciliationCurrent(false)
      return
    }
    isPlanReconciliationReviewCurrent(project.id!, currentChapter).then(current => {
      if (!cancelled) setPlanReconciliationCurrent(current)
    }).catch(() => { if (!cancelled) setPlanReconciliationCurrent(false) })
    return () => { cancelled = true }
  }, [project.id, currentChapter, outlineNode?.updatedAt])
  const chapterDisplay = useMemo(() => {
    return currentChapter ? resolveChapterDisplayMeta(currentChapter, nodes) : null
  }, [currentChapter, nodes])
  const chapterWorldGroupId = useMemo(() =>
    editorChapterWorldGroup(project.enableMultiWorld, outlineNode, nodes), [project.enableMultiWorld, outlineNode, nodes])

  useEffect(() => {
    let cancelled = false
    void resolveScopeLike(project.id!).then(scope => {
      if (!cancelled) setEditorWorkspaceScope(scope)
    }).catch(() => {
      if (!cancelled) setEditorWorkspaceScope(null)
    })
    return () => { cancelled = true }
  }, [project.id, project.activeWorldId, project.activeWorkId])

  const impactPatchTargets = useMemo(() => {
    if (!impactGraph) return []
    const seen = new Set<number>()
    return impactGraph.nodes
      .filter(node => node.kind === 'outline' && node.recordId != null && node.recordId !== outlineNode?.id)
      .flatMap(node => {
        const id = node.recordId!
        if (seen.has(id)) return []
        seen.add(id)
        const target = nodes.find(item => item.id === id)
        return target ? [{ id, title: target.title, summary: target.summary ?? '' }] : []
      })
  }, [impactGraph, nodes, outlineNode?.id])

  const impactOutlineRegenerationTargets = useMemo(() => {
    const replan = impactPostCorrectionReplan
    if (!replan || !impactDownstreamSchedule) return []
    return impactDownstreamSchedule.items.flatMap(scheduleItem => {
      if (scheduleItem.executor !== 'outline-regeneration' || scheduleItem.status !== 'ready'
        || scheduleItem.recordId == null) return []
      const target = nodes.find(node => node.id === scheduleItem.recordId && node.type === 'chapter')
      return target ? [{
        itemId: scheduleItem.itemId,
        id: target.id!,
        title: target.title,
        summary: target.summary ?? '',
      }] : []
    })
  }, [impactDownstreamSchedule, impactPostCorrectionReplan, nodes])

  const impactStoryTimelineRegenerationTargets = useMemo(() => {
    const replan = impactPostCorrectionReplan
    if (!replan || !impactDownstreamSchedule) return []
    const graphById = new Map(replan.output.graph.nodes.map(node => [node.id, node]))
    return impactDownstreamSchedule.items.flatMap(scheduleItem => {
      if (scheduleItem.executor !== 'story-timeline-regeneration'
        || scheduleItem.status !== 'ready' || scheduleItem.recordId == null) return []
      const graphNode = graphById.get(scheduleItem.nodeId)
      return [{
        itemId: scheduleItem.itemId,
        id: scheduleItem.recordId,
        title: graphNode?.label ?? `年表事件 #${scheduleItem.recordId}`,
      }]
    })
  }, [impactDownstreamSchedule, impactPostCorrectionReplan])

  const refreshImpactDownstreamSchedule = useCallback(async (
    expectedReplan: ImpactPostCorrectionReplanResultV1 | null = impactPostCorrectionReplan,
  ) => {
    if (!expectedReplan || !project.id) {
      setImpactDownstreamSchedule(null)
      return null
    }
    const schedule = await readImpactDownstreamScheduleV1({
      scope: await resolveScopeLike(project.id),
      expectedReplan,
    })
    setImpactDownstreamSchedule(schedule)
    return schedule
  }, [impactPostCorrectionReplan, project.id])

  // 后台一致性 Agent：正文稳定落盘后只跑零 token 确定性守卫。
  // 没有告警时不制造归档记录；LLM fast/deep 必须由质量审校面板中的明确按钮触发。
  useEffect(() => {
    let active = true
    const chapterId = currentChapter?.id
    const savedPlain = htmlToPlainText(savedContent).trim()
    if (!chapterId || !savedPlain) return () => { active = false }
    const timer = setTimeout(() => {
      void (async () => {
        if (consistencyRunRef.current) {
          const candidate = consistencyRunRef.current.candidate
          const current = candidate.durable?.stepId === CONSISTENCY_AUDIT_DURABLE_STEP_ID_V1
            ? (await refreshDurableConsistencyAuditFreshnessV1({
              scope: await resolveScopeLike(project.id!),
              candidate,
            })).current
            : await isConsistencyAgentCurrent(candidate)
          if (active) setConsistencyCurrent(current)
          if (current) return
        }
        const budget = new AgentTeamBudgetTracker(
          useAIConfigStore.getState().agentTeamBudgetProfile,
        )
        const candidate = await runBackgroundConsistencyAgent({
          projectId: project.id!,
          chapterId,
          chapterTitle: outlineNode?.title || currentChapter.title || '未知章节',
          worldGroupId: chapterWorldGroupId ?? null,
          chapterContent: savedContent,
          budget,
        })
        if (!active || candidate.findings.length === 0) return
        const run = await persistConsistencyAgentCandidate(candidate)
        if (!active) return
        setConsistencyRun(run)
        setConsistencyCurrent(true)
        useReviewResultStore.getState().setConsistency(
          chapterId,
          toConsistencyAuditResult(candidate),
        )
      })().catch(error => {
        console.error('[ConsistencyAgent] 后台确定性检查失败:', error)
      })
    }, 350)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [
    chapterWorldGroupId,
    currentChapter?.id,
    currentChapter?.title,
    outlineNode?.title,
    project.id,
    savedContent,
  ])
  const entityReferences = useMemo(() => buildEditorEntityReferences({
    characters,
    itemEntries,
    locations,
    codexCategories,
    codexEntries,
    worldGroupId: project.enableMultiWorld ? chapterWorldGroupId : undefined,
  }), [characters, itemEntries, locations, codexCategories, codexEntries, project.enableMultiWorld, chapterWorldGroupId])
  const entityReferencesRef = useRef(entityReferences)
  useEffect(() => { entityReferencesRef.current = entityReferences }, [entityReferences])

  const perspectiveCharacters = useMemo(() => characters
    .filter(character => character.id != null)
    .filter(character => isChapterPerspectiveCharacter(character, project.enableMultiWorld, chapterWorldGroupId))
    .map(character => ({ id: character.id!, name: character.name })), [
    chapterWorldGroupId,
    characters,
    project.enableMultiWorld,
  ])
  const perspectiveCharacterId = perspectiveCharacters.some(
    character => character.id === currentChapter?.perspectiveCharacterId,
  ) ? currentChapter?.perspectiveCharacterId ?? null : null
  const [worldCtx, setWorldCtx] = useState('')
  const [charCtx, setCharCtx] = useState('')
  useEffect(() => {
    let cancelled = false
    if (!currentChapter?.id || !outlineNode?.id) {
      setWorldCtx('')
      setCharCtx('')
      return () => { cancelled = true }
    }
    void prepareProseGatewayAssemblyV1({
      projectId: project.id!,
      worldGroupId: chapterWorldGroupId ?? null,
      chapterId: currentChapter.id,
      outlineNodeId: outlineNode.id,
      operation: 'review',
      authorRequest: '预览当前章节受控创作上下文',
      perspectiveCharacterId,
      config: aiConfig,
    }).then(assembled => {
      if (cancelled) return
      setWorldCtx(assembled.text)
      setCharCtx('')
    }).catch(() => {
      if (!cancelled) { setWorldCtx(''); setCharCtx('') }
    })
    return () => { cancelled = true }
  }, [project.id, chapterWorldGroupId, outlineNode?.id, currentChapter?.id, aiConfig, perspectiveCharacterId])

  const [contextPreviewOperation, setContextPreviewOperation] = useState<ChapterContextPreviewOperation>('generate')
  const [contextPreviewRefresh, setContextPreviewRefresh] = useState(0)
  // A preview is a separate read-only packet. The review panel retains its own
  // review context above; organization focus cards never select prose sources.
  const contextPreviewInput = useMemo(() => {
    let citedIds: number[] = []
    try { citedIds = JSON.parse(creativeRules?.citedReferenceIds || '[]') } catch { /* same as generation */ }
    return {
      projectId: project.id,
      worldId: project.activeWorldId,
      workId: project.activeWorkId,
      chapterId: currentChapter?.id,
      outlineNodeId: outlineNode?.id,
      worldGroupId: chapterWorldGroupId ?? null,
      authorRequest: [customInstruction.trim(), outlineNode?.title, outlineNode?.summary, plainText.slice(-2_000)]
        .filter(Boolean).join('\n'),
      citedReferenceIds: citedIds,
      perspectiveCharacterId,
      config: aiConfig,
      stateCardIssue,
      // Changes to loaded state cards invalidate the displayed snapshot too.
      stateCards,
    }
  }, [project.id, project.activeWorldId, project.activeWorkId,
    currentChapter?.id, outlineNode?.id, chapterWorldGroupId, customInstruction,
    outlineNode?.title, outlineNode?.summary, plainText, creativeRules?.citedReferenceIds, perspectiveCharacterId,
    aiConfig, stateCardIssue, stateCards])
  const [contextPreviewResult, setContextPreviewResult] = useState<{
    input: typeof contextPreviewInput
    operation: ChapterContextPreviewOperation
    assembly?: ProseGatewayAssemblyV1
    error?: string
  } | null>(null)
  const readContextPreview = useCallback<ReadChapterContextPreview>(async (operation, signal) => {
    const input = contextPreviewInput
    signal.throwIfAborted()
    if (input.stateCardIssue) throw new Error(input.stateCardIssue)
    if (!input.projectId || !input.chapterId || !input.outlineNodeId) throw new Error('请先选择当前作品的章节。')
    const scope = await resolveScopeLike(input.projectId)
    const matchesScope = (value: WorkspaceScope) => value.projectId === input.projectId
      && value.worldId === input.worldId && value.workId === input.workId
    const chapter = await db.chapters.get(input.chapterId)
    if (!matchesScope(scope) || chapter?.outlineNodeId !== input.outlineNodeId
      || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
      throw new Error('当前章节与所选作品不一致，请重新选择章节。')
    }
    const assembly = await prepareProseGatewayAssemblyV1({
      projectId: scope.projectId, scope, chapterId: input.chapterId, outlineNodeId: input.outlineNodeId,
      worldGroupId: input.worldGroupId, operation,
      authorRequest: operation === 'review' ? '预览当前章节受控创作上下文' : input.authorRequest,
      citedReferenceIds: operation === 'review' ? undefined : input.citedReferenceIds,
      perspectiveCharacterId: input.perspectiveCharacterId, config: input.config, signal,
      ...(operation === 'review' ? {} : { taskRequestV2: true as const }),
    })
    if (!matchesScope(await resolveScopeLike(input.projectId))) throw new Error('作品已切换，请刷新当前章节预览。')
    signal.throwIfAborted()
    return assembly
  }, [contextPreviewInput])
  useLayoutEffect(() => {
    chapterPreviewReader.current = readContextPreview
    return () => { chapterPreviewReader.current = null }
  }, [readContextPreview])

  useEffect(() => {
    if (!showContext) return
    const input = contextPreviewInput
    const operation = contextPreviewOperation
    const controller = new AbortController()
    let active = true
    setContextPreviewResult(null)
    // Coalesce typing without issuing any model request or saving author drafts.
    const timer = window.setTimeout(() => {
      void readContextPreview(operation, controller.signal).then(assembly => {
        if (active) setContextPreviewResult({ input, operation, assembly })
      }).catch(error => {
        if (active) setContextPreviewResult({ input, operation, error: error instanceof Error ? error.message : '读取失败，请刷新预览。' })
      })
    }, 150)
    return () => { active = false; controller.abort(); window.clearTimeout(timer) }
  }, [showContext, contextPreviewInput, contextPreviewOperation, contextPreviewRefresh, readContextPreview])
  const currentContextPreview = showContext && contextPreviewResult?.input === contextPreviewInput
    && contextPreviewResult.operation === contextPreviewOperation ? contextPreviewResult : null

  // A2: 按需召回 — 根据章节大纲+标题+已有文本筛选相关状态卡
  const selectiveState = useMemo(() => {
    if (stateCardIssue || !stateCards.length) return { text: '', matchedIds: [] as number[], allIds: [] as number[] }
    const refParts: string[] = []
    if (outlineNode?.title) refParts.push(outlineNode.title)
    if (outlineNode?.summary) refParts.push(outlineNode.summary)
    if (currentChapter?.title) refParts.push(currentChapter.title)
    if (plainText) refParts.push(plainText.slice(-2000))
    const ref = refParts.join(' ')
    return ref.trim() ? selectStateCardContextV1(stateCards, ref, extraStateIds)
      : { text: formatStateCardContext(stateCards), matchedIds: stateCards.map(c => c.id!), allIds: stateCards.map(c => c.id!) }
  }, [stateCardIssue, stateCards, outlineNode?.title, outlineNode?.summary, currentChapter?.title, plainText, extraStateIds])
  const organizationFocusCards: ChapterOrganizationFocusCard[] | null = useMemo(() => stateCardsReady
    ? stateCards.flatMap(card => card.id == null ? [] : [{ id: card.id, entityName: card.entityName, category: card.category,
      selection: extraStateIds.includes(card.id) ? 'manual' : selectiveState.matchedIds.includes(card.id) ? 'matched' : 'available' }])
    : null, [stateCardsReady, stateCards, extraStateIds, selectiveState.matchedIds])
  const setOrganizationFocus = (cardId: number, selected: boolean) => {
    const card = organizationFocusCards?.find(card => card.id === cardId)
    if (!card || card.selection !== (selected ? 'available' : 'manual')) return false
    setExtraStateSelection({ target: extraStateTarget,
      ids: selected ? [...extraStateIds, cardId] : extraStateIds.filter(id => id !== cardId) })
    return true
  }

  const handleCreateFromOutline = async () => {
    if (!outlineNodeId) return
    const node = nodes.find(n => n.id === outlineNodeId)
    if (!node) return
    const chapter = await getOrCreateByOutlineNode(project.id!, outlineNodeId)
    if (chapter.id) selectChapter(chapter.id)
  }

  const handleOpenComparePolish = async () => {
    const saved = await persistCurrentEditorContent()
    if (!saved?.plain.trim()) {
      await dialog.alert({ title: '暂无正文可供对照', message: '请先写入或生成本章正文，再打开对照润色。' })
      return
    }
    setCompareSourceHtml(saved.html)
  }

  // AI 操作 —— 所有 AI 交互都基于纯文本
  // Phase A2: 使用三层记忆构建器生成完整上下文
  const buildFullWorldCtx = async (
    operation: 'generate' | 'continue',
    taskType: MemoryTaskType = 'write',
  ) => {
    // 引用手法注入（Phase 20）
    let citedIds: number[] = []
    try {
      citedIds = JSON.parse(creativeRules?.citedReferenceIds || '[]')
    } catch { /* ignore */ }

    const generationBinding = await resolveProseGenerationExecutionBindingV2({
      operation,
      perspectiveCharacterId,
    })
    if (!currentChapter?.id || !outlineNode?.id) throw new Error('正文生成缺少目标章节或章纲。')
    const assembled = await prepareProseGatewayAssemblyV1({
      projectId: project.id!,
      worldGroupId: chapterWorldGroupId ?? null,
      chapterId: currentChapter.id,
      outlineNodeId: outlineNode.id,
      operation,
      taskRequestV2: true,
      authorRequest: [customInstruction.trim(), outlineNode.title, outlineNode.summary, plainText.slice(-2_000)]
        .filter(Boolean).join('\n'),
      perspectiveCharacterId,
      citedReferenceIds: citedIds,
      config: aiConfig,
    })

    console.log(`[ContextGateway] ${taskType} 模式 — path:${assembled.contextGatewayExecution.path} selected:${assembled.contextGatewayExecution.retrievalTrace.mandatory.length + assembled.contextGatewayExecution.retrievalTrace.autoSelected.length} tokens:${assembled.totalInputTokens}`)

    return { text: assembled.text, segments: assembled.segments, assembled, generationBinding }
  }

  const chapterGenerationNode = (
    operation: ChapterGenerationOperation,
    category: ChapterGenerationCategory,
    informationBoundary: InformationBoundaryManifestV1,
    generationOverrides?: { temperature?: number; maxTokens?: number },
    frozenResolution?: AIRequestConfigResolution,
    streamResult?: StreamResult,
  ) => createChapterGenerationNode({
    operation,
    category,
    projectId: project.id!,
    chapterIdentity: currentChapter?.id ?? outlineNodeId ?? 'unselected',
    ai, generationOverrides, frozenResolution, streamResult,
    gate: output => {
      const issues = validateProseInformationBoundaryV1(output, informationBoundary)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
  })


  const runDurableChapterGeneration = async (input: {
    operation: ChapterGenerationOperation
    category: ChapterGenerationCategory
    prepared: PreparedGenerationNode
    messages?: ChatMessage[]
    assembled?: Awaited<ReturnType<typeof assembleContext>>
    generationBinding: AgentSkillExecutionBindingV2
    informationBoundary: InformationBoundaryManifestV1
    contentRevision: WorkspaceContentRevisionVectorV1
    lengthPlan: TaskLengthPlanV1
    generationOverrides?: { temperature?: number; maxTokens?: number }
  }): Promise<void> => {
    if (!currentChapter?.id || !input.assembled || !('contextGatewayExecution' in input.assembled)) {
      throw new Error('正文生成缺少真实章节或冻结 Gateway 资料。')
    }
    // This pre-render binding checks source keys only. The formal V4 binding is
    // created by the task runner after the final request has been prepared.
    assertAgentSkillBindingMatchesAssemblyV2(input.generationBinding, input.assembled, '正文生成')
    const chapterId = currentChapter.id
    if (proseTaskRef.current?.chapterId === chapterId) throw new Error('本章正文任务仍在执行。')
    const scope = await resolveScopeLike(project.id!)
    const own = { controller: new AbortController(), chapterId }
    proseTaskRef.current = own
    setProseTaskBusy(true); setProseTaskRecord(null); setProseTaskProgress(null)
    setAutoReviseLength(false)
    ai.setOperation('prose-task.' + input.operation)
    try {
      const previous = proseCandidateRef.current
      if (previous && await isProseGenerationCandidateCurrentV1(previous)) await markProseGenerationStaleV1({
        scope, runId: previous.durable.runId, reason: '作者明确开始新的正文任务；旧稿仍保留。',
      })
      setProseCandidate(null); proseCandidateRef.current = null
      const result = await runProseLengthTaskV2({ scope, ai, signal: own.controller.signal,
        task: { chapterId, chapterTitle: outlineNode?.title || currentChapter.title || '未命名章节',
          worldGroupId: chapterWorldGroupId ?? null, operation: input.operation,
          messages: input.messages ?? input.prepared.messages, assembled: input.assembled as ProseGatewayAssemblyV1,
          lengthPlan: input.lengthPlan, autoReviseLength, contentRevision: input.contentRevision, informationBoundary: input.informationBoundary,
          temperature: input.generationOverrides?.temperature, perspectiveFromChapter: true },
        onProgress: progress => { if (matchesProseView(scope, chapterId) && proseTaskRef.current === own) setProseTaskProgress({ ...progress, scope }) },
      })
      await displayProseTaskResult(scope, result)
    } finally {
      ai.setOperation(input.operation)
      if (proseTaskRef.current === own) { proseTaskRef.current = null; setProseTaskBusy(false) }
    }
  }

  const stopCurrentProseTask = () => {
    const active = proseTaskRef.current
    if (active && active.chapterId === currentChapter?.id) active.controller.abort()
    if (proseTaskProgress) stopProseLengthTaskV2(proseTaskProgress.scope, proseTaskProgress.runId)
    ai.stop()
  }
  const resumeStoredProseTask = async () => {
    if (!proseTaskProgress || !currentChapter?.id) return
    const { scope, runId } = proseTaskProgress
    let stored: Awaited<ReturnType<typeof readProseLengthTaskV2>>
    try { stored = await readProseLengthTaskV2(scope, runId) }
    catch (error) { setProseGenerationError(error instanceof Error ? error.message : '原运行不能恢复；没有重新请求。'); return }
    const own = { controller: new AbortController(), chapterId: currentChapter.id }
    proseTaskRef.current = own; setProseTaskBusy(true); setProseGenerationError('')
    ai.setOperation('prose-task.' + stored.root.operation)
    try {
      const result = await runProseLengthTaskV2({ scope, runId, ai, signal: own.controller.signal,
        onProgress: progress => { if (matchesProseView(scope, own.chapterId)) setProseTaskProgress({ ...progress, scope }) } })
      await displayProseTaskResult(scope, result)
    } catch (error) { setProseGenerationError(error instanceof Error ? error.message : '原任务恢复未完成；原件保留。') }
    finally { ai.setOperation(stored.root.operation); if (proseTaskRef.current === own) { proseTaskRef.current = null; setProseTaskBusy(false) } }
  }
  const endStoredProseTask = async () => {
    const scope = proseTaskRecord?.root.scope ?? proseTaskProgress?.scope
    const runId = proseTaskRecord?.runId ?? proseTaskProgress?.runId
    if (!scope || !runId) return
    try {
      const latest = await readAgentRunV1(scope, runId)
      const snapshot = await endProseLengthTaskV2({ scope, runId, expectedLastSequence: latest.projection.lastSequence })
      if (proseTaskRecord) setProseTaskRecord({ ...proseTaskRecord, snapshot })
      else setProseTaskProgress(null)
      setProseGenerationError('原任务已明确结束，原答保留；现在可以明确开始新任务。')
    } catch (error) { setProseGenerationError(error instanceof Error ? error.message : '原任务未能结束；没有重新请求。') }
  }

  const runPreparedChapterGeneration = (
    operation: ChapterGenerationOperation,
    category: ChapterGenerationCategory,
    prepared: PreparedGenerationNode,
    messages?: ChatMessage[],
    assembled?: Awaited<ReturnType<typeof assembleContext>>,
    generationBinding?: AgentSkillExecutionBindingV2,
    informationBoundary?: InformationBoundaryManifestV1,
    contentRevision?: WorkspaceContentRevisionVectorV1,
    generationOverrides?: { temperature?: number; maxTokens?: number },
    lengthPlan?: TaskLengthPlanV1,
  ) => {
    if (!informationBoundary || !generationBinding || !contentRevision || !lengthPlan) {
      setProseGenerationError('正文生成缺少 Skill 或信息边界快照，已阻止模型调用。')
      return
    }
    ai.setOperation(operation)
    void runDurableChapterGeneration({
      operation,
      category,
      prepared,
      messages,
      assembled,
      generationBinding,
      informationBoundary,
      contentRevision, generationOverrides, lengthPlan,
    }).catch(error => {
      console.error('[ChapterEditor] 生成节点执行失败:', error)
      setProseGenerationError(error instanceof Error ? error.message : '正文生成执行失败。')
    })
  }

  const prepareOrRunChapterGeneration = (
    operation: ChapterGenerationOperation,
    category: ChapterGenerationCategory,
    messages: ChatMessage[],
    assembled: Awaited<ReturnType<typeof assembleContext>>,
    generationBinding: AgentSkillExecutionBindingV2,
    informationBoundary: InformationBoundaryManifestV1,
    contentRevision: WorkspaceContentRevisionVectorV1,
    generationOverrides?: { temperature?: number; maxTokens?: number },
    lengthPlan?: TaskLengthPlanV1,
  ) => {
    if (!lengthPlan) { setProseGenerationError('正文任务缺少冻结篇幅计划。'); return }
    const node = chapterGenerationNode(operation, category, informationBoundary, generationOverrides)
    const prepared = prepareGenerationNode(node, messages)
    if (transparentMode) {
      ai.setOperation(operation)
      setPendingGeneration({
        operation,
        category,
        prepared,
        assembled,
        generationBinding,
        informationBoundary,
        contentRevision, generationOverrides, lengthPlan,
      })
      return
    }
    setPendingGeneration(null)
    runPreparedChapterGeneration(
      operation,
      category,
      prepared,
      undefined,
      assembled,
      generationBinding,
      informationBoundary,
      contentRevision, generationOverrides, lengthPlan,
    )
  }

  const handleGenerate = async () => {
    if (proseTaskBusy || proseTaskProgress && !proseCandidate && (!proseTaskRecord || !['completed', 'cancelled', 'failed'].includes(proseTaskRecord.snapshot.projection.state))) { setProseGenerationError('请先核对、恢复或明确结束本章原任务。'); return }
    if (stateCardIssue) { setProseGenerationError(stateCardIssue); return }
    if (!outlineNode) return
    setProseGenerationError('')
    try {
      await flushPendingEditsV1()
    } catch (error) {
      setProseGenerationError(error instanceof Error ? error.message : '作者编辑保存失败，已阻止正式生成。')
      return
    }
    try {
      const lengthPlan = freezeChapterLengthPlan('generate')
      setActiveLengthPlan(lengthPlan)
      await persistCurrentEditorContent()
      const scope = await resolveScopeLike(project.id!)
      const contentRevision = await captureWorkspaceContentRevisionV1({
        scope,
        worldGroupId: chapterWorldGroupId ?? null,
      })
      const {
        text: fullCtx,
        assembled,
        generationBinding,
      } = await buildFullWorldCtx('generate', 'write')
      await assertWorkspaceContentRevisionFreshV1(contentRevision, {
        scope,
        worldGroupId: chapterWorldGroupId ?? null,
      })
      const informationBoundary = await buildChapterInformationBoundaryV1({
        scope: await resolveScopeLike(project.id!),
        chapterId: currentChapter?.id ?? null,
        outlineNodeId: outlineNode.id!,
        worldGroupId: chapterWorldGroupId ?? null,
        perspectiveCharacterId,
      })
      const promptRequest = buildChapterTaskRequestV2({
        operation: 'generate', lengthPlan, chapterTitle: outlineNode.title, chapterSummary: outlineNode.summary,
        gatewayContext: fullCtx,
        userHint: [buildInformationBoundaryInstructionV1(informationBoundary), customInstruction.trim()].filter(Boolean).join('\n'),
      })

      const messages = promptRequest.messages
      prepareOrRunChapterGeneration(
        'generate',
        'chapter.content',
        messages,
        assembled,
        generationBinding,
        informationBoundary,
        contentRevision, promptRequest.modelOverride, lengthPlan,
      )
    } catch (error) {
      setProseGenerationError(error instanceof Error ? error.message : '正文生成准备失败。')
    }
  }

  const handleContinue = async () => {
    if (proseTaskBusy || proseTaskProgress && !proseCandidate && (!proseTaskRecord || !['completed', 'cancelled', 'failed'].includes(proseTaskRecord.snapshot.projection.state))) { setProseGenerationError('请先核对、恢复或明确结束本章原任务。'); return }
    if (stateCardIssue) { setProseGenerationError(stateCardIssue); return }
    if (!plainText || !outlineNode) return
    setProseGenerationError('')
    try {
      await flushPendingEditsV1()
    } catch (error) {
      setProseGenerationError(error instanceof Error ? error.message : '作者编辑保存失败，已阻止正式续写。')
      return
    }
    try {
      const lengthPlan = freezeChapterLengthPlan('continue')
      setActiveLengthPlan(lengthPlan)
      await persistCurrentEditorContent()
      const scope = await resolveScopeLike(project.id!)
      const contentRevision = await captureWorkspaceContentRevisionV1({
        scope,
        worldGroupId: chapterWorldGroupId ?? null,
      })
      const {
        text: fullCtx,
        assembled,
        generationBinding,
      } = await buildFullWorldCtx('continue', 'write')
      await assertWorkspaceContentRevisionFreshV1(contentRevision, {
        scope,
        worldGroupId: chapterWorldGroupId ?? null,
      })
      const informationBoundary = await buildChapterInformationBoundaryV1({
        scope: await resolveScopeLike(project.id!),
        chapterId: currentChapter?.id ?? null,
        outlineNodeId: outlineNode.id!,
        worldGroupId: chapterWorldGroupId ?? null,
        perspectiveCharacterId,
      })
      const promptRequest = buildChapterTaskRequestV2({
        operation: 'continue', lengthPlan, chapterTitle: outlineNode.title, chapterSummary: outlineNode.summary,
        gatewayContext: fullCtx, existingContent: plainText,
        userHint: [buildInformationBoundaryInstructionV1(informationBoundary), customInstruction.trim()].filter(Boolean).join('\n'),
      })
      prepareOrRunChapterGeneration(
        'continue',
        'chapter.continue',
        promptRequest.messages,
        assembled,
        generationBinding,
        informationBoundary,
        contentRevision, promptRequest.modelOverride, lengthPlan,
      )
    } catch (error) {
      setProseGenerationError(error instanceof Error ? error.message : '正文续写准备失败。')
    }
  }

  const handlePolish = () => {
    const selected = editorRef.current?.getSelectedText() || plainText.slice(-1000)
    if (!selected) return
    const messages = buildPolishPrompt(selected, customInstruction || '优化文笔，使表达更生动')
    ai.setOperation('polish')
    ai.start(messages, undefined, {
      formalEntryId: 'prose.selection.polish', category: 'chapter.polish', projectId: project.id!,
    })
  }

  const handleExpand = () => {
    const selected = editorRef.current?.getSelectedText() || plainText.slice(-500)
    if (!selected) return
    const messages = buildExpandPrompt(selected, customInstruction.trim() || undefined)
    ai.setOperation('expand')
    ai.start(messages, undefined, {
      formalEntryId: 'prose.selection.expand', category: 'chapter.expand', projectId: project.id!,
    })
  }

  const handleDeAI = async () => {
    // 有选区只去味选区；没选区则对【整章正文】去味（不再只取末尾 1000 字 → 修字数缩水 bug G4）
    const selected = editorRef.current?.getSelectedText()
    const isFull = !selected
    const target = (selected || plainText).trim()
    if (!target) return
    // G1：点击先确认，避免误触烧 token
    const ok = await dialog.confirm({
      title: '去 AI 味改写？',
      message: isFull
        ? `将对整章正文（约 ${countWords(target)} 字）做去 AI 味改写，篇幅与原文保持相近。改写结果会先预览，确认后才替换原文。`
        : '将对选中的文字做去 AI 味改写。改写结果会先预览，确认后才替换。',
      confirmText: '开始改写',
    })
    if (!ok) return
    const messages = buildDeAIPrompt(target)
    ai.setOperation(isFull ? 'deai-full' : 'deai')
    ai.start(messages, undefined, {
      formalEntryId: 'prose.selection.deai', category: 'chapter.deai', projectId: project.id!,
    })
  }

  const handleRunChapterOrganization = async (force = false, control?: ChapterOrganizationControl) => {
    if (stateCardIssue) { setProseGenerationError(stateCardIssue); return null }
    if (!currentChapter?.id || !plainText.trim()) return null
    if (organizingChapter || organizationAbortRef.current) {
      if (control) return null
      organizationAbortRef.current?.abort()
      return null
    }
    const controller = new AbortController()
    organizationAbortRef.current = controller
    const signal = control ? AbortSignal.any([controller.signal, control.signal]) : controller.signal
    setOrganizingChapter(true)
    setOrganizationError('')
    let durableSnapshot: Awaited<ReturnType<typeof createChapterOrganizationDurableRunV1>> | null = null
    let candidateEventPersisted = false
    let transport: ChatResult | undefined
    try {
      signal.throwIfAborted()
      const workspaceScope = control?.scope ?? await resolveScopeLike(project.id!)
      const existing = control && !force ? await readLatestChapterOrganizationRun({
        projectId: workspaceScope.projectId, chapterId: currentChapter.id, scope: workspaceScope,
      }) : organizationRun
      if (existing && !force) {
        const current = await isChapterOrganizationCurrent(existing.candidate, workspaceScope)
        setOrganizationCurrent(current)
        const hasPending = Object.values(existing.candidate.domainStatus).some(status => status === 'pending' || status === 'failed')
        if (hasPending || !current) {
          if (control) {
            await control.assertMayPersist()
            if (existing.candidate.durable?.stepId !== CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1) return null
            await control.onRunPrepared(existing.candidate.durable.runId, 'opened')
            signal.throwIfAborted()
          }
          setOrganizationRun(existing)
          setShowOrganization(true)
          return existing.candidate.durable?.runId ?? null
        }
      }

      const organizationResolution = resolveRequestConfig(aiConfig, { category: 'chapter.organize', projectId: project.id!, contextOverflowPolicy: 'reject', transportRetryPolicy: 'none' })
      const effectiveConfig = organizationResolution.config
      const organizationOptions = chapterOrganizationRequestOptionsV1(effectiveConfig)
      const organizationRequestSettings = describeResolvedAIRequestSettingsV1(organizationResolution, false, organizationOptions)
      if (!isAIConfigReady(effectiveConfig)) {
        const message = getAIConfigRequiredMessage(effectiveConfig)
        if (control) throw new Error(message)
        setOrganizationError(message)
        await dialog.alert({ title: '无法整理本章', message })
        return null
      }
      const persisted = control ? readActiveEditorContent() : await persistCurrentEditorContent()
      if (!persisted) return null
      await control?.beforeModelDispatch(effectiveConfig, persisted.html)
      signal.throwIfAborted()
      durableSnapshot = await createChapterOrganizationDurableRunV1({
        scope: workspaceScope,
        worldGroupId: chapterWorldGroupId ?? null,
        chapterId: currentChapter.id,
      })
      await control?.onRunPrepared(durableSnapshot.run.id, 'created')
      const assembled = await assembleContext({
        projectId: project.id!,
        scope: workspaceScope,
        worldGroupId: chapterWorldGroupId ?? null,
        chapterId: currentChapter.id,
        outlineNodeId: currentChapter.outlineNodeId,
        sourceKeys: [...CHAPTER_ORGANIZATION_SOURCE_KEYS_V1],
        modelConfig: effectiveConfig, provider: effectiveConfig.provider,
        model: effectiveConfig.model,
      })
      const contextManifest = await createContextManifestFromAssemblyV1({
        runId: durableSnapshot.run.id,
        stepId: CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1,
        attempt: 1,
        projectId: project.id!,
        worldGroupId: chapterWorldGroupId ?? null,
        declaredSourceKeys: CHAPTER_ORGANIZATION_SOURCE_KEYS_V1,
        assembled,
        boundary: { chapterId: currentChapter.id, outlineNodeId: currentChapter.outlineNodeId },
        readerVersion: 'chapter-organization-context-v1',
      })
      const organizationContextSnapshot = assembled.included.flatMap((sourceKey, index) => (
        sourceKey === 'chapterContent' ? [] : [assembled.segments[index]?.content ?? '']
      )).filter(Boolean).join('\n\n')
      durableSnapshot = await beginChapterOrganizationDurableStepV1({
        scope: workspaceScope,
        snapshot: durableSnapshot,
        contextManifest,
        binding: {
          chapterId: currentChapter.id,
          sourceKeys: CHAPTER_ORGANIZATION_SOURCE_KEYS_V1,
          sourceTextHash: await hashChapterText(persisted.html),
          promptVersion: CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4,
          requestSettings: organizationRequestSettings,
        },
      })
      const [allRelations, originalStateCards] = await Promise.all([
        db.characterRelations.where('projectId').equals(project.id!).toArray(),
        readOwnedRows<StateCard>(workspaceScope, 'stateCards', { owner: 'work' }),
        loadForeshadows(project.id!),
      ])
      const scopedCharacters = project.enableMultiWorld
        ? characters.filter(character => (
          character.isCrossWorld
          || (character.homeWorldGroupId ?? null) === (chapterWorldGroupId ?? null)
        ))
        : characters
      const scopedCharacterIds = new Set(
        scopedCharacters.flatMap(character => character.id != null ? [character.id] : []),
      )
      const existingRelations = allRelations.filter(relation => (
        scopedCharacterIds.has(relation.fromCharacterId)
        && scopedCharacterIds.has(relation.toCharacterId)
      ))
      const chapterTitle = outlineNode?.title || currentChapter.title || '未知章节'
      const budget = new AgentTeamBudgetTracker(useAIConfigStore.getState().agentTeamBudgetProfile)
      const candidate = await runChapterOrganization({
        projectId: project.id!,
        strictModelOutput: true,
        chapterId: currentChapter.id,
        chapterTitle,
        worldGroupId: chapterWorldGroupId ?? null,
        chapterContent: persisted.html,
        stateContext: selectStateCardContextV1(originalStateCards, persisted.plain, extraStateIds).text,
        characters: scopedCharacters,
        knownItemNames: itemEntries.map(entry => entry.itemName),
        existingRelations,
        foreshadows: useForeshadowStore.getState().foreshadows,
        storyArcs,
        // 正文已在专用区完整提供；这里只追加其它登记来源，避免正文重复消耗 tokens。
        contextSnapshot: organizationContextSnapshot,
        budget,
        call: async messages => {
          if (!durableSnapshot) throw new Error('整理本章缺少有效的运行记录。')
          const rendered = await recordAgentRunArtifactV1({ scope: workspaceScope, runId: durableSnapshot.run.id, stepId: CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1, attempt: 1, expectedLastSequence: durableSnapshot.projection.lastSequence, artifactKind: 'rendered-request', content: JSON.stringify({ promptVersion: CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4, messages, requestSettings: organizationRequestSettings }) })
          durableSnapshot = rendered.snapshot
          transport = control && { beforeModelDispatch: () => control.beforeModelDispatch(effectiveConfig, persisted.html) }
          const raw = await executeRegisteredAIEntryV1('prose.chapter.organize.v2', messages, aiConfig, {
            category: 'chapter.organize', projectId: project.id!,
            contextOverflowPolicy: 'reject', transportRetryPolicy: 'none',
          }, signal, transport, organizationOptions, organizationResolution)
          await control?.assertMayPersist()
          const response = await recordAgentRunArtifactV1({ scope: workspaceScope, runId: durableSnapshot.run.id, stepId: CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1, attempt: 1, expectedLastSequence: durableSnapshot.projection.lastSequence, artifactKind: 'raw-response', content: raw })
          durableSnapshot = response.snapshot
          return raw
        },
      })
      const candidateHash = await hashChapterOrganizationCandidateV1(candidate)
      await control?.assertMayPersist()
      const run = await persistChapterOrganizationCandidate(candidate, {
        scope: workspaceScope,
        durable: {
          runId: durableSnapshot.run.id,
          stepId: CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1,
          attempt: 1,
          contextManifestHash: contextManifest.manifestHash,
          candidateHash,
        },
      })
      candidateEventPersisted = true
      await recordChapterOrganizationCandidateV1({
        scope: workspaceScope,
        snapshot: durableSnapshot,
        candidate: run.candidate,
      })
      setOrganizationRun(run)
      setOrganizationCurrent(true)
      setShowOrganization(true)
      return run.candidate.durable?.runId ?? null
    } catch (error) {
      if (durableSnapshot && !candidateEventPersisted) {
        try {
          const scope = control?.scope ?? await resolveScopeLike(project.id!)
          if (control && signal.aborted && !durableSnapshot.events.some(event => event.type === 'evidence.artifact.recorded'
            && event.payload.artifactKind === 'raw-response')) {
            const phase = transport?.requestLifecycle?.phase
            await stopChapterOrganizationDurableRunV1({ scope, snapshot: durableSnapshot,
              modelDispatchEntered: phase === 'request-dispatched' || phase === 'response-observed' })
          } else {
            await failChapterOrganizationDurableStepV1({ scope, snapshot: durableSnapshot,
              code: error instanceof Error ? error.message : 'chapter_organization_failed', retryable: true })
          }
        } catch (traceError) {
          console.warn('[ChapterOrganization] durable 失败证据写入失败:', traceError)
        }
      }
      if (control) {
        if (signal.aborted && durableSnapshot) return durableSnapshot.run.id
        if (signal.aborted) signal.throwIfAborted()
        throw error
      }
      if (!signal.aborted) {
        const message = error instanceof Error ? error.message : '整理本章失败'
        setOrganizationError(message)
        await dialog.alert({ title: '整理本章失败', message })
      }
      return null
    } finally {
      if (organizationAbortRef.current === controller) organizationAbortRef.current = null
      setOrganizingChapter(false)
    }
  }

  useLayoutEffect(() => {
    mountedOrganization.current = {
      read: () => ({ busy: organizingChapter || organizationAbortRef.current !== null,
        ready: Boolean(currentChapter?.id && plainText.trim() && !stateCardIssue && !ai.isStreaming),
        focusCardIds: extraStateIds, focusCards: organizationFocusCards }),
      setFocus: setOrganizationFocus,
      run: handleRunChapterOrganization,
    }
    return () => { mountedOrganization.current = null }
  })

  const handleApplyChapterOrganization = async (selection: ChapterOrganizationSelection) => {
    if (!organizationRun || organizingChapter) return
    setOrganizingChapter(true)
    setOrganizationError('')
    let postAdoptionSnapshot: AgentRunSnapshotV1 | null = null
    const durableCandidate = organizationRun.candidate.durable
    try {
      if (durableCandidate?.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization) {
        const workspaceScope = await resolveScopeLike(project.id!)
        postAdoptionSnapshot = await beginChapterPostAdoptionOrganizationAdoptionV1({
          scope: workspaceScope,
          runId: durableCandidate.runId,
          candidateHash: durableCandidate.candidateHash,
        })
        updatePostAdoptionSnapshot(postAdoptionSnapshot)
      }
      const result = await adoptChapterOrganizationSelection({ run: organizationRun, selection })
      setOrganizationRun(result.run)
      setOrganizationCurrent(true)
      const failed = Object.entries(result.run.candidate.domainErrors)
      if (failed.length) {
        setOrganizationError(failed.map(([domain, message]) => `${domain}: ${message}`).join('；'))
        if (postAdoptionSnapshot && durableCandidate) {
          const rejected = await rejectChapterPostAdoptionOrganizationAdoptionV1({
            scope: await resolveScopeLike(project.id!),
            snapshot: postAdoptionSnapshot,
            candidateHash: durableCandidate.candidateHash,
          })
          updatePostAdoptionSnapshot(rejected)
        }
      } else if (result.run.candidate.durable) {
        const workspaceScope = await resolveScopeLike(project.id!)
        if (result.run.candidate.durable.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization) {
          const snapshot = await commitChapterPostAdoptionOrganizationV1({
            scope: workspaceScope,
            runId: result.run.candidate.durable.runId,
            candidate: result.run.candidate as ChapterOrganizationRun['candidate'] & {
              durable: ChapterPostAdoptionDurableEvidenceV1
            },
            written: result.written,
          })
          updatePostAdoptionSnapshot(snapshot)
          try {
            const verified = await verifyChapterPostAdoptionRunV1({
              scope: workspaceScope,
              runId: snapshot.run.id,
            })
            updatePostAdoptionSnapshot(verified.snapshot)
          } catch (verificationError) {
            // 其它后处理步骤可能仍在运行；终态验证会在最后一步完成后重试。
            console.info('[ChapterPostAdoption] 七域采纳后暂不能签发终态回执:', verificationError)
            try {
              updatePostAdoptionSnapshot(await readAgentRunV1(workspaceScope, snapshot.run.id))
            } catch {
              // Keep the verification error when a refresh window prevents a re-read.
            }
          }
        } else {
          await commitChapterOrganizationDurableAdoptionV1({
            scope: workspaceScope,
            runId: result.run.candidate.durable.runId,
            candidate: result.run.candidate,
            written: result.written,
          })
        }
      }
    } catch (error) {
      setOrganizationError(error instanceof Error ? error.message : '写入整理结果失败')
      if (postAdoptionSnapshot && durableCandidate && await isChapterOrganizationCurrent(organizationRun.candidate)) {
        try {
          const rejected = await rejectChapterPostAdoptionOrganizationAdoptionV1({
            scope: await resolveScopeLike(project.id!),
            snapshot: postAdoptionSnapshot,
            candidateHash: durableCandidate.candidateHash,
            code: 'chapter_organization_partial_adoption',
          })
          updatePostAdoptionSnapshot(rejected)
        } catch (traceError) {
          console.warn('[ChapterPostAdoption] 部分采纳失败证据写入失败:', traceError)
        }
      }
      if (organizationRun) {
        const current = await isChapterOrganizationCurrent(organizationRun.candidate)
        setOrganizationCurrent(current)
        if (!current && organizationRun.candidate.durable) {
          try {
            const staleScope = await resolveScopeLike(project.id!)
            if (organizationRun.candidate.durable.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization) {
              await markChapterPostAdoptionOrganizationStaleV1({
                scope: staleScope,
                runId: organizationRun.candidate.durable.runId,
                candidateHash: organizationRun.candidate.durable.candidateHash,
                reason: '正文已变化；作者确认前的七域交接候选已失效。',
              })
            } else {
              await markChapterOrganizationStaleV1({
                scope: staleScope,
                runId: organizationRun.candidate.durable.runId,
                reason: '正文已变化；作者确认前的整理候选已失效。',
              })
            }
          } catch (traceError) {
            console.warn('[ChapterOrganization] stale 证据写入失败:', traceError)
          }
        }
      }
    } finally {
      setOrganizingChapter(false)
    }
  }

  // NS-6：改了历史章后，传播 stale（证据失效的确认事实标记为 stale）+ 列出受影响后续章，交作者复核。
  // 只读·只提示·不自动改任何正文；不删事实、不动 locked。
  const handleEditImpact = async () => {
    if (!currentChapter?.id || !project.id) return
    setAnalyzingImpact(true)
    try {
      // 先把当前正文真正落盘，再据落盘正文判断证据是否失效
      await persistCurrentEditorContent()
      const { demotedFacts } = await propagateChapterEditStale(project.id, currentChapter.id)
      const impactScope = await resolveScopeLike(project.id)
      const [{ graph, plan: remediationPlan, reviews: reviewRecords }, futurePlan] = await Promise.all([
        readChapterImpactPlanV1({ scope: impactScope, chapterId: currentChapter.id }),
        buildFutureEvolutionPlanV1({
          scope: impactScope,
          worldGroupId: chapterWorldGroupId ?? null,
        }),
      ])
      setImpactGraph(graph)
      setImpactRemediationPlan(remediationPlan)
      setFutureEvolutionPlan(futurePlan)
      setImpactPostCorrectionReplan(null)
      setImpactDownstreamSchedule(null)
      setImpactRemediationReceipt(null)
      setImpactRemediationError('')
      const firstAuthorItem = remediationPlan.items.find(item => item.mode === 'author-confirmed')
      const firstReviewRecord = reviewRecords.find(record => record.output.itemId === firstAuthorItem?.id)
      setImpactReviewItemId(firstAuthorItem?.id ?? null)
      setImpactReviewDecision(firstReviewRecord?.output.decision ?? 'acknowledged')
      setImpactReviewNote(firstReviewRecord?.output.note ?? '')
      setImpactReviewReceipt(firstReviewRecord?.receiptHash ?? null)
      setImpactReviewError('')
      setImpactReviewRecords(reviewRecords)
      setImpactPatchCandidate(null)
      setImpactPatchError('')
      setImpactPatchSummary('')
      setImpactPatchReason('')
      setImpactOutlineRegenerationItemId(null)
      setImpactOutlineRegenerationCandidate(null)
      setImpactOutlineRegenerationRecovering(false)
      setImpactOutlineRegenerationReceipt(null)
      setImpactOutlineRegenerationError('')
      setImpactStoryTimelineRegenerationItemId(null)
      setImpactStoryTimelineRegenerationCandidate(null)
      setImpactStoryTimelineRegenerationRecovering(false)
      setImpactStoryTimelineRegenerationReceipt(null)
      setImpactStoryTimelineRegenerationError('')
      const firstTarget = graph.nodes.find(node => (
        node.kind === 'outline'
        && node.recordId != null
        && node.recordId !== currentChapter.outlineNodeId
      ))
      setImpactPatchTargetId(firstTarget?.recordId ?? null)
      const parts = [
        `影响图已生成：${graph.nodes.length} 个节点、${graph.edges.length} 条边`,
        `源自本章事实 ${graph.nodes.filter(node => node.kind === 'fact').length} 条`,
        demotedFacts > 0 ? `其中 ${demotedFacts} 条证据已失效→标记 stale 待复核` : '证据均仍成立',
        `建议复核后续 ${graph.downstreamChapterIds.length} 章、${graph.nodes.filter(node => node.kind === 'summary').length} 个摘要节点`,
        `治理计划 ${remediationPlan.counts.deterministic} 项可确定性重建、${remediationPlan.counts.authorConfirmed} 项须作者确认`,
        `未来边界保护 ${futurePlan.frontier.protectedOutlineNodeIds.length} 章、允许继续规划 ${futurePlan.frontier.futureOutlineNodeIds.length} 章`,
        `证据指纹 ${graph.graphHash.slice(0, 12)}`,
      ]
      setImpactInfo(parts.join('；'))
    } catch (err) {
      console.error('[EditImpact] 失败:', err)
      setImpactInfo('影响分析失败，请重试')
    } finally {
      setAnalyzingImpact(false)
    }
  }

  const handleDismissImpact = () => {
    if (impactPatchCandidate || impactOutlineRegenerationCandidate || impactStoryTimelineRegenerationCandidate) {
      if (impactPatchCandidate) setImpactPatchError('请先确认或放弃当前影响修订候选。')
      if (impactOutlineRegenerationCandidate) setImpactOutlineRegenerationError('请先确认或放弃当前生成式重建候选。')
      if (impactStoryTimelineRegenerationCandidate) setImpactStoryTimelineRegenerationError('请先确认或放弃当前年表重建候选。')
      return
    }
    setImpactInfo(null)
    setImpactGraph(null)
    setImpactRemediationPlan(null)
    setFutureEvolutionPlan(null)
    setImpactPostCorrectionReplan(null)
    setImpactDownstreamSchedule(null)
    setImpactRemediationReceipt(null)
    setImpactRemediationError('')
    setImpactReviewItemId(null)
    setImpactReviewDecision('acknowledged')
    setImpactReviewNote('')
    setImpactReviewReceipt(null)
    setImpactReviewError('')
    setImpactReviewRecords([])
    setImpactPatchTargetId(null)
    setImpactPatchSummary('')
    setImpactPatchReason('')
    setImpactPatchError('')
    setImpactOutlineRegenerationItemId(null)
    setImpactOutlineRegenerationCandidate(null)
    setImpactOutlineRegenerationRecovering(false)
    setImpactOutlineRegenerationReceipt(null)
    setImpactOutlineRegenerationError('')
    setImpactStoryTimelineRegenerationItemId(null)
    setImpactStoryTimelineRegenerationCandidate(null)
    setImpactStoryTimelineRegenerationRecovering(false)
    setImpactStoryTimelineRegenerationReceipt(null)
    setImpactStoryTimelineRegenerationError('')
  }

  const handleCreateImpactPatch = async () => {
    if (!currentChapter?.id || !impactPatchTargetId || !impactPatchSummary.trim() || !impactPatchReason.trim()) return
    setImpactPatchBusy(true)
    setImpactPatchError('')
    try {
      const scope = await resolveScopeLike(project.id!)
      const created = await createImpactPatchCandidateV1({
        scope,
        worldGroupId: chapterWorldGroupId ?? null,
        sourceChapterId: currentChapter.id,
        proposal: {
          target: 'outlineNodes',
          recordId: impactPatchTargetId,
          fields: { summary: impactPatchSummary.trim() },
          reason: impactPatchReason.trim(),
          evidenceRefs: [`chapter:${currentChapter.id}`, `graph:${impactGraph?.graphHash ?? 'unknown'}`],
        },
      })
      setImpactPatchCandidate(created.candidate)
      setImpactInfo('影响修订候选已保存；请确认后才会写入后续大纲摘要。')
    } catch (error) {
      setImpactPatchError(error instanceof Error ? error.message : '影响修订候选创建失败')
    } finally {
      setImpactPatchBusy(false)
    }
  }

  const handleGenerateImpactOutlineRegeneration = async () => {
    const expectedReplan = impactPostCorrectionReplan
    const itemId = impactOutlineRegenerationItemId
    if (!expectedReplan || !itemId || impactOutlineRegenerationCandidate
      || impactStoryTimelineRegenerationCandidate || impactPatchCandidate) return
    setImpactOutlineRegenerationBusy(true)
    setImpactOutlineRegenerationError('')
    try {
      const result = await generateImpactOutlineRegenerationCandidateV1({
        scope: await resolveScopeLike(project.id!),
        expectedReplan,
        itemId,
        aiConfig,
      })
      setImpactOutlineRegenerationCandidate(result.candidate)
      setImpactOutlineRegenerationRecovering(false)
      setImpactOutlineRegenerationReceipt(null)
      await refreshImpactDownstreamSchedule(expectedReplan)
      setImpactInfo('H57 生成式后续章纲候选已持久化；作者确认前正式摘要保持不变。')
    } catch (error) {
      setImpactOutlineRegenerationError(error instanceof Error ? error.message : '生成式后续章纲重建失败')
    } finally {
      setImpactOutlineRegenerationBusy(false)
    }
  }

  const handleConfirmImpactOutlineRegeneration = async () => {
    const candidate = impactOutlineRegenerationCandidate
    if (!candidate) return
    setImpactOutlineRegenerationBusy(true)
    setImpactOutlineRegenerationError('')
    try {
      const result = await adoptImpactOutlineRegenerationCandidateV1({
        scope: await resolveScopeLike(project.id!),
        runId: candidate.durableRunId,
        onDurableBoundary: boundary => {
          if (boundary === 'intent.checkpoint' && editorChapterIdRef.current === candidate.sourceChapterId) {
            setImpactOutlineRegenerationRecovering(true)
          }
        },
      })
      await loadOutlineNodes(project.id!)
      setImpactOutlineRegenerationCandidate(null)
      setImpactOutlineRegenerationRecovering(false)
      setImpactOutlineRegenerationReceipt(result.receiptHash)
      setImpactOutlineRegenerationItemId(null)
      await refreshImpactDownstreamSchedule()
      setImpactInfo(`后续章纲摘要已由作者确认写入；终态回执 ${result.receiptHash.slice(0, 12)}。`)
    } catch (error) {
      setImpactOutlineRegenerationError(error instanceof Error ? error.message : '生成式后续章纲采纳失败')
    } finally {
      setImpactOutlineRegenerationBusy(false)
    }
  }

  const handleRejectImpactOutlineRegeneration = async () => {
    const candidate = impactOutlineRegenerationCandidate
    if (!candidate || impactOutlineRegenerationRecovering) return
    setImpactOutlineRegenerationBusy(true)
    setImpactOutlineRegenerationError('')
    try {
      await rejectImpactOutlineRegenerationCandidateV1({
        scope: await resolveScopeLike(project.id!),
        runId: candidate.durableRunId,
      })
      setImpactOutlineRegenerationCandidate(null)
      setImpactOutlineRegenerationRecovering(false)
      await refreshImpactDownstreamSchedule()
      setImpactInfo('生成式后续章纲候选已放弃，正式摘要未改变。')
    } catch (error) {
      setImpactOutlineRegenerationError(error instanceof Error ? error.message : '生成式后续章纲候选拒绝失败')
    } finally {
      setImpactOutlineRegenerationBusy(false)
    }
  }

  const handleGenerateImpactStoryTimelineRegeneration = async () => {
    const expectedReplan = impactPostCorrectionReplan
    const itemId = impactStoryTimelineRegenerationItemId
    if (!expectedReplan || !itemId || impactStoryTimelineRegenerationCandidate
      || impactOutlineRegenerationCandidate || impactPatchCandidate) return
    setImpactStoryTimelineRegenerationBusy(true)
    setImpactStoryTimelineRegenerationError('')
    try {
      const result = await generateImpactStoryTimelineRegenerationCandidateV1({
        scope: await resolveScopeLike(project.id!),
        expectedReplan,
        itemId,
        aiConfig,
      })
      setImpactStoryTimelineRegenerationCandidate(result.candidate)
      setImpactStoryTimelineRegenerationRecovering(false)
      setImpactStoryTimelineRegenerationReceipt(null)
      await refreshImpactDownstreamSchedule(expectedReplan)
      setImpactInfo('H57 故事年表重建候选已持久化；作者确认前正式事件保持不变。')
    } catch (error) {
      setImpactStoryTimelineRegenerationError(error instanceof Error ? error.message : '故事年表重建失败')
    } finally {
      setImpactStoryTimelineRegenerationBusy(false)
    }
  }

  const handleConfirmImpactStoryTimelineRegeneration = async () => {
    const candidate = impactStoryTimelineRegenerationCandidate
    if (!candidate) return
    setImpactStoryTimelineRegenerationBusy(true)
    setImpactStoryTimelineRegenerationError('')
    try {
      const result = await adoptImpactStoryTimelineRegenerationCandidateV1({
        scope: await resolveScopeLike(project.id!),
        runId: candidate.durableRunId,
        onDurableBoundary: boundary => {
          if (boundary === 'intent.checkpoint' && editorChapterIdRef.current === candidate.sourceChapterId) {
            setImpactStoryTimelineRegenerationRecovering(true)
          }
        },
      })
      setImpactStoryTimelineRegenerationCandidate(null)
      setImpactStoryTimelineRegenerationRecovering(false)
      setImpactStoryTimelineRegenerationReceipt(result.receiptHash)
      setImpactStoryTimelineRegenerationItemId(null)
      await refreshImpactDownstreamSchedule()
      setImpactInfo(`故事年表事件已由作者确认写入；终态回执 ${result.receiptHash.slice(0, 12)}。`)
    } catch (error) {
      setImpactStoryTimelineRegenerationError(error instanceof Error ? error.message : '故事年表重建采纳失败')
    } finally {
      setImpactStoryTimelineRegenerationBusy(false)
    }
  }

  const handleRejectImpactStoryTimelineRegeneration = async () => {
    const candidate = impactStoryTimelineRegenerationCandidate
    if (!candidate || impactStoryTimelineRegenerationRecovering) return
    setImpactStoryTimelineRegenerationBusy(true)
    setImpactStoryTimelineRegenerationError('')
    try {
      await rejectImpactStoryTimelineRegenerationCandidateV1({
        scope: await resolveScopeLike(project.id!),
        runId: candidate.durableRunId,
      })
      setImpactStoryTimelineRegenerationCandidate(null)
      setImpactStoryTimelineRegenerationRecovering(false)
      await refreshImpactDownstreamSchedule()
      setImpactInfo('故事年表重建候选已放弃，正式事件未改变。')
    } catch (error) {
      setImpactStoryTimelineRegenerationError(error instanceof Error ? error.message : '故事年表重建候选拒绝失败')
    } finally {
      setImpactStoryTimelineRegenerationBusy(false)
    }
  }

  const handleRunImpactRemediation = async () => {
    const plan = impactRemediationPlan
    if (!plan || !currentChapter?.id || !project.id || plan.counts.deterministic === 0) return
    setImpactRemediationBusy(true)
    setImpactRemediationError('')
    try {
      const scope = await resolveScopeLike(project.id)
      const currentPostCorrection = impactPostCorrectionReplan?.output.plan.planHash === plan.planHash
        ? impactPostCorrectionReplan
        : null
      const result = currentPostCorrection
        ? await executeImpactPostCorrectionRemediationV1({
            scope,
            worldGroupId: chapterWorldGroupId ?? null,
            sourceChapterId: currentChapter.id,
            expectedReplan: currentPostCorrection,
          })
        : await executeImpactRemediationV1({
            scope,
            worldGroupId: chapterWorldGroupId ?? null,
            plan,
          })
      setImpactRemediationReceipt(result.receiptHash)
      if (currentPostCorrection) await refreshImpactDownstreamSchedule(currentPostCorrection)
      setImpactInfo(result.reused
        ? `确定性影响重建已复用终态 Run；回执 ${result.receiptHash.slice(0, 12)}。`
        : `确定性影响重建已完成；检索块 ${result.output.retrieval.count} 条，摘要层级已重建；回执 ${result.receiptHash.slice(0, 12)}。`)
    } catch (error) {
      setImpactRemediationError(error instanceof Error ? error.message : '确定性影响重建失败')
    } finally {
      setImpactRemediationBusy(false)
    }
  }

  const handleReplanImpactRemediation = async () => {
    const previousPlan = impactRemediationPlan
    if (!previousPlan || impactRemediationBusy) return
    setImpactRemediationBusy(true)
    setImpactRemediationError('')
    try {
      const result = await replanImpactRemediationV1({
        scope: await resolveScopeLike(project.id!),
        previousPlan,
        reason: 'author-requested',
      })
      const reviewRecords = await readImpactAuthorReviewsV1({
        scope: await resolveScopeLike(project.id!),
        plan: result.plan,
      })
      setImpactGraph(result.graph)
      setImpactRemediationPlan(result.plan)
      setImpactPostCorrectionReplan(null)
      setImpactDownstreamSchedule(null)
      setImpactRemediationReceipt(null)
      const firstAuthorItem = result.plan.items.find(item => item.mode === 'author-confirmed')
      const firstReviewRecord = reviewRecords.find(record => record.output.itemId === firstAuthorItem?.id)
      setImpactReviewItemId(firstAuthorItem?.id ?? null)
      setImpactReviewDecision(firstReviewRecord?.output.decision ?? 'acknowledged')
      setImpactReviewNote(firstReviewRecord?.output.note ?? '')
      setImpactReviewReceipt(firstReviewRecord?.receiptHash ?? null)
      setImpactReviewError('')
      setImpactReviewRecords(reviewRecords)
      setImpactOutlineRegenerationItemId(null)
      setImpactOutlineRegenerationCandidate(null)
      setImpactOutlineRegenerationRecovering(false)
      setImpactOutlineRegenerationReceipt(null)
      setImpactOutlineRegenerationError('')
      setImpactStoryTimelineRegenerationItemId(null)
      setImpactStoryTimelineRegenerationCandidate(null)
      setImpactStoryTimelineRegenerationRecovering(false)
      setImpactStoryTimelineRegenerationReceipt(null)
      setImpactStoryTimelineRegenerationError('')
      setImpactInfo(result.changed
        ? `影响处理计划已刷新；旧计划 ${previousPlan.planHash.slice(0, 12)} 保留为历史证据，新计划 ${result.plan.planHash.slice(0, 12)} 已绑定当前正文。`
        : `影响处理计划与当前正文一致，无需变更；计划 ${result.plan.planHash.slice(0, 12)}。`)
    } catch (error) {
      setImpactRemediationError(error instanceof Error ? error.message : '影响处理计划刷新失败')
    } finally {
      setImpactRemediationBusy(false)
    }
  }

  const handleExecuteImpactReview = async () => {
    const plan = impactRemediationPlan
    const itemId = impactReviewItemId
    if (!plan || !itemId || !currentChapter?.id || !project.id || impactReviewNote.trim().length < 2) return
    setImpactReviewBusy(true)
    setImpactReviewError('')
    try {
      const result = await executeImpactAuthorReviewV1({
        scope: await resolveScopeLike(project.id),
        worldGroupId: chapterWorldGroupId ?? null,
        plan,
        itemId,
        decision: impactReviewDecision,
        note: impactReviewNote.trim(),
      })
      const reviewRecords = await readImpactAuthorReviewsV1({
        scope: await resolveScopeLike(project.id),
        plan,
      })
      setImpactReviewRecords(reviewRecords)
      setImpactReviewDecision(result.output.decision)
      setImpactReviewNote(result.output.note)
      setImpactReviewReceipt(result.receiptHash)
      if (impactPostCorrectionReplan?.output.plan.planHash === plan.planHash) {
        await refreshImpactDownstreamSchedule(impactPostCorrectionReplan)
      }
      setImpactInfo(result.reused
        ? `作者复核记录已复用；正式数据未改变。回执 ${result.receiptHash.slice(0, 12)}。`
        : `作者复核已记录；正式数据未改变。回执 ${result.receiptHash.slice(0, 12)}。`)
    } catch (error) {
      setImpactReviewError(error instanceof Error ? error.message : '作者复核记录失败')
    } finally {
      setImpactReviewBusy(false)
    }
  }

  const handleImpactReviewItemChange = (itemId: string | null) => {
    const record = impactReviewRecords.find(candidate => candidate.output.itemId === itemId)
    setImpactReviewItemId(itemId)
    setImpactReviewDecision(record?.output.decision ?? 'acknowledged')
    setImpactReviewNote(record?.output.note ?? '')
    setImpactReviewReceipt(record?.receiptHash ?? null)
    setImpactReviewError('')
  }

  const handleOpenImpactManualEntry = () => {
    const plan = impactRemediationPlan
    const itemId = impactReviewItemId
    if (!plan || !itemId || !currentChapter?.id || !project.id) return
    const record = impactReviewRecords.find(candidate => candidate.output.itemId === itemId)
    if (record?.output.decision !== 'needs-manual-action') {
      setImpactReviewError('只有已记录为“需人工处理”的影响项可以打开人工入口。')
      return
    }
    try {
      const handoff = buildImpactHandoffV2({
        plan,
        itemId,
        decision: 'needs-manual-action',
        reviewRunId: record.runId,
        reviewReceiptHash: record.receiptHash,
        sourceOutlineNodeId: currentChapter.outlineNodeId ?? outlineNodeId ?? null,
      })
      navigate(buildImpactHandoffUrlV2(project.id, handoff))
    } catch (error) {
      setImpactReviewError(error instanceof Error ? error.message : '人工入口交接失败')
    }
  }

  const handleConfirmImpactPatch = async () => {
    const candidate = impactPatchCandidate
    if (!candidate) return
    setImpactPatchBusy(true)
    setImpactPatchError('')
    try {
      const scope = await resolveScopeLike(project.id!)
      const result = await adoptImpactPatchCandidateV1({ scope, candidate })
      await loadOutlineNodes(project.id!)
      setImpactPatchCandidate(null)
      setImpactGraph(null)
      setImpactRemediationPlan(null)
      setImpactPostCorrectionReplan(null)
      setImpactDownstreamSchedule(null)
      setImpactRemediationReceipt(null)
      setImpactRemediationError('')
      setImpactPatchTargetId(null)
      setImpactPatchSummary('')
      setImpactPatchReason('')
      setImpactInfo(`影响修订已写入大纲摘要；终态回执 ${result.receiptHash.slice(0, 12)}。`)
    } catch (error) {
      setImpactPatchError(error instanceof Error ? error.message : '影响修订写回失败')
    } finally {
      setImpactPatchBusy(false)
    }
  }

  const handleRejectImpactPatch = async () => {
    const candidate = impactPatchCandidate
    if (!candidate) return
    setImpactPatchBusy(true)
    setImpactPatchError('')
    try {
      const scope = await resolveScopeLike(project.id!)
      await rejectImpactPatchCandidateV1({ scope, candidate })
      setImpactPatchCandidate(null)
      setImpactPatchSummary('')
      setImpactPatchReason('')
      setImpactInfo('影响修订候选已放弃，正式大纲未改变。')
    } catch (error) {
      setImpactPatchError(error instanceof Error ? error.message : '影响修订拒绝失败')
    } finally {
      setImpactPatchBusy(false)
    }
  }

  const handleAcceptDiffs = async (accepted: StateDiffItem[]) => {
    let succeeded = false
    try {
      const pendingCandidate = transitionCandidateRef.current
      if (pendingCandidate && !await isChapterTransitionCandidateCurrentV1(pendingCandidate)) {
        throw new Error('章节正文已变化，这批状态候选已过期；请重新生成。')
      }
      await applyDiffs(project.id!, accepted, currentChapter?.id)
      console.log(`[StateExtract] ${accepted.length} 条变更已写入状态表`)
      const candidate = transitionCandidateRef.current
      if (candidate && candidate.chapterId === currentChapter?.id && transitionRunId != null) {
        const scope = await resolveScopeLike(project.id!)
        const snapshot = await commitChapterTransitionStateAdoptionV1({
          scope,
          runId: transitionRunId,
          candidate,
          written: accepted.length,
        })
        transitionSnapshotRef.current = snapshot
        try {
          await verifyChapterTransitionRunV1({ scope, runId: transitionRunId })
        } catch (verificationError) {
          // Memory may still be running; the later post-step completion retries verification.
          console.info('[ChapterTransition] 状态采纳后暂不能签发终态回执:', verificationError)
        }
        setTransitionCandidate(null)
        transitionCandidateRef.current = null
      }
      succeeded = true
    } catch (err) {
      console.error('[StateExtract] 写入状态表失败:', err)
      setTransitionError(err instanceof Error ? err.message : '状态候选写入失败')
    }
    if (succeeded) setPendingDiffs(null)
    stateAI.reset()
  }

  // ── NS-1: 单次生成 summary + continuity handoff ──
  const handleChapterMemory = async (task: {
    chapterId: number
    chapterTitle: string
    chapterContent: string
  }): Promise<'written' | 'stale' | 'parse-error' | 'failed'> => {
    setAutoProcessing('memory')
    try {
      console.log('[ChapterMemory] 开始统一抽取:', task.chapterTitle)
      const result = await runChapterMemoryTask({
        projectId: project.id!,
        ...task,
        call: messages => executeRegisteredAIEntryV1('prose.chapter.memory.v2', messages, aiConfig, {
          category: 'chapter.memory',
          projectId: project.id!,
        }, undefined, undefined, { responseFormat: 'json_object' }),
      })
      if (result.status === 'written') {
        await refreshChapter(task.chapterId)
        console.log('[ChapterMemory] summary + handoff 已原子写回')
      } else if (result.status === 'stale') {
        console.warn('[ChapterMemory] 正文已变化，旧任务结果已丢弃')
      } else {
        console.error('[ChapterMemory] 结构化输出解析失败，保留真实 tail 降级')
      }
      return result.status
    } catch (err) {
      console.error('[ChapterMemory] 统一抽取失败，保留真实 tail 降级:', err)
      return 'failed'
    } finally {
      setAutoProcessing('idle')
    }
  }

  const handleManualMemory = async () => {
    if (!currentChapter?.id || !plainText.trim() || autoProcessing === 'memory') return
    const chapterId = currentChapter.id
    const chapterTitle = outlineNode?.title || currentChapter.title || '未知章节'
    const persisted = await persistCurrentEditorContent()
    if (!persisted) return
    await handleChapterMemory({ chapterId, chapterTitle, chapterContent: persisted.html })
  }

  const handleSaveReconciliation = async (actions: ReconciliationActionMap) => {
    const chapter = currentChapter
    const owner = useOutlineStore.getState().loadedScope
    if (!chapter?.id || !chapter.planReconciliation || !outlineNode?.id || !owner
      || owner.projectId !== chapter.projectId || !('workId' in chapter) || chapter.workId !== owner.workId) {
      throw new Error('原章节或章纲归属已变化，对账未保存。')
    }
    const scope = { ...owner }
    const saved = await saveChapterPlanReconciliationReview({
      scope,
      expected: chapter.planReconciliation,
      outline: { id: outlineNode.id, summary: outlineNode.summary, updatedAt: outlineNode.updatedAt },
      actions,
    })
    // Publish only the metadata this transaction changed; preserve any
    // concurrently staged or saved body and any later outline revision.
    publishChapterReconciliationReviewV1(scope, saved)
  }

  const handleForeshadowReconciliation = async (item: { section: string; index: number; text: string }) => {
    try {
      const foreshadowStore = useForeshadowStore.getState()
      await foreshadowStore.addForeshadow(chapterReconciliationForeshadowDraftV1(project.id!, currentChapter?.id ?? null, item))

      console.log('[Reconciliation] Added foreshadow:', item.text)
    } catch (err) {
      console.error('[Reconciliation] Failed to add foreshadow:', err)
      throw err
    }
  }

  // HARNESS-20/41: 正文采纳后的单一 post-adoption barrier。
  // 七域结构抽取复用“整理本章”Agent；检索、章节记忆和确定性一致性守卫均有独立证据。
  const handleAutoPostGenerate = async (task: ChapterPostAdoptionTaskV1) => {
    const controller = new AbortController()
    organizationAbortRef.current?.abort()
    organizationAbortRef.current = controller
    setOrganizingChapter(true)
    setTransitionError('')
    setTransitionCandidate(null)
    transitionCandidateRef.current = null
    setPendingDiffs(null)
    try {
      await runChapterPostAdoptionV1({
        project, aiConfig, task, extraStateIds, signal: controller.signal,
        callbacks: {
          onSnapshot: updatePostAdoptionSnapshot,
          onPhase: setAutoProcessing,
          onError: setTransitionError,
          onOrganizationPending: () => setShowOrganization(true),
          onOrganization: run => { setOrganizationRun(run); setOrganizationCurrent(true) },
          onMemoryWritten: chapterId => { void refreshChapter(chapterId) },
          onConsistency: run => {
            setConsistencyRun(run)
            setConsistencyCurrent(true)
            useReviewResultStore.getState().setConsistency(task.chapterId, toConsistencyAuditResult(run.candidate))
          },
        },
      })
    } finally {
      if (organizationAbortRef.current === controller) organizationAbortRef.current = null
      setOrganizingChapter(false)
    }
  }

  const preparePostAdoptionAfterCommit = async (task: ChapterPostAdoptionTaskV1) => {
    const result = await prepareChapterPostAdoptionV1({ project, aiConfig, task })
    setPostAdoptionInvalidation(result.invalidation)
    if (!result.snapshot) {
      setPostAdoptionRunId(null)
      setPostAdoptionChainState(null)
      setTransitionError(result.reason ?? '')
      return
    }
    updatePostAdoptionSnapshot(result.snapshot)
    if (result.settings.policy === 'auto-with-budget') await handleAutoPostGenerate({ ...task, resumeRunId: result.snapshot.run.id })
  }

  const handleAuthorizePostAdoption = async () => {
    if (!currentChapter?.id || postAdoptionRunId == null || organizingChapter) return
    try {
      const scope = await resolveScopeLike(project.id!)
      let snapshot = await readAgentRunV1(scope, postAdoptionRunId)
      snapshot = await authorizeChapterPostAdoptionV1({ scope, snapshot, source: 'author-click' })
      updatePostAdoptionSnapshot(snapshot)
      await handleAutoPostGenerate({
        chapterId: currentChapter.id,
        chapterTitle: outlineNode?.title || currentChapter.title || '未知章节',
        chapterContent: currentChapter.content ?? content,
        chapterPlainText: htmlToPlainText(currentChapter.content ?? content),
        resumeRunId: snapshot.run.id,
      })
    } catch (error) {
      setTransitionError(error instanceof Error ? error.message : '章后建议授权失败')
    }
  }

  const handleRejectPostAdoption = async () => {
    if (postAdoptionRunId == null) return
    try {
      const scope = await resolveScopeLike(project.id!)
      const snapshot = await rejectChapterPostAdoptionAuthorizationV1({
        scope,
        snapshot: await readAgentRunV1(scope, postAdoptionRunId),
      })
      updatePostAdoptionSnapshot(snapshot)
      setTransitionError('')
    } catch (error) {
      setTransitionError(error instanceof Error ? error.message : '章后建议拒绝失败')
    }
  }

  const persistPostAdoptionSettings = async (settings: ResolvedPostAdoptionSettingsV1, expected: ResolvedPostAdoptionSettingsV1) => {
    try {
      const scope = editorWorkspaceScope
      if (!scope || scope.projectId !== project.id || scope.worldId !== project.activeWorldId || scope.workId !== project.activeWorkId) {
        throw new Error('当前作品已变化，请重新打开章后策略。')
      }
      await updateWorkPostAdoptionSettingsV1({ scope, settings, expected })
      setTransitionError('')
    } catch (error) {
      setTransitionError(error instanceof Error ? error.message : '章后策略保存失败')
    }
  }

  const handleResumePostAdoption = () => {
    if (!currentChapter?.id || postAdoptionRunId == null || organizingChapter) return
    const chapterTitle = outlineNode?.title || currentChapter.title || '未知章节'
    void handleAutoPostGenerate({
      chapterId: currentChapter.id,
      chapterTitle,
      chapterContent: currentChapter.content ?? content,
      chapterPlainText: htmlToPlainText(currentChapter.content ?? content),
      resumeRunId: postAdoptionRunId,
    }).catch(error => {
      setTransitionError(error instanceof Error ? error.message : '章节后处理恢复失败')
    })
  }

  const handleKeepSeparatedProse = async () => {
    const candidate = proseCandidate
    const output = ai.output
    const frame = observeSeparatedProseFrameV1(output)
    if (!candidate || !frame) return
    try {
      await handleSaveProseCandidateDraft(output.slice(frame.afterSeparator).trim())
    } catch (error) {
      if (editorChapterIdRef.current === candidate.chapterId && proseCandidateRef.current?.durable.runId === candidate.durable.runId) setProseGenerationError(error instanceof Error ? error.message : '原正文用量证据无法读取，候选仍已保留。')
    }
  }

  const handleSaveProseCandidateDraft = async (text: string) => {
    const candidate = proseCandidate
    if (!candidate || candidate.semanticReview) throw new Error('当前结果不能保存为正文候选，请重新打开对应章节。')
    const expectedChapterId = candidate.chapterId
    const scope = await resolveScopeLike(project.id!)
    const tokenUsage = await readProseGenerationObservedUsageV1({ scope, runId: candidate.durable.runId, attempt: candidate.durable.attempt })
    if (editorChapterIdRef.current !== expectedChapterId || proseCandidateRef.current?.durable.runId !== candidate.durable.runId) throw new Error('章节已切换，原候选与用量仍保留在原运行。')
    const revised = await reviseProseGenerationCandidateV1({ scope, candidate, outputText: text })
    if (editorChapterIdRef.current !== expectedChapterId || proseCandidateRef.current?.durable.runId !== candidate.durable.runId) return
    setProseCandidate(revised)
    proseCandidateRef.current = revised
    restoreAI({ output: revised.outputText, operation: revised.operation, tokenUsage })
  }

  const handleAcceptAI = async (text: string) => {
    if (ai.operation === 'revise-full') {
      await dialog.alert({ title: '旧修订预览只读', message: '请从质量审校重新选择问题与可改范围。旧报告输出不能直接写回当前章节。' })
      return
    }
    const proseSession = markdownCmActive ? markdownSessionRef.current : null
    const generatedOperation = ai.operation === 'generate' || ai.operation === 'continue'
    if (!currentChapter?.id || (!editorRef.current && !(proseSession && generatedOperation))) return
    const acceptedChapterId = currentChapter.id
    const acceptedChapterTitle = outlineNode?.title || currentChapter.title || '未知章节'
    const aiAction = ai.operation
    if (
      (aiAction === 'polish' || aiAction === 'expand' || aiAction === 'deai')
      && !editorRef.current?.getSelectedText()
    ) {
      await dialog.alert({
        title: '请重新选中原文',
        message: '切换页面后原选区无法安全恢复。请在正文中重新选中要替换的文字，再点击“采纳”。生成结果会继续保留。',
      })
      return
    }
    // G6：候选哈希和编辑器写入复用同一个纯文本规范化规则。
    const html = plainTextToHtml(normalizeProseForEditorV1(text))
    const shouldAutoProcess = aiAction === 'generate' || aiAction === 'continue'

    // H7:正文生成/续写的确认先经过 durable candidate + adopt(CAS)，再更新编辑器。
    // 这样作者看到的内容、正式 chapters 行和后处理 barrier 绑定在同一份候选证据上。
    let durableCandidate = shouldAutoProcess ? proseCandidateRef.current : null
    if (durableCandidate && durableCandidate.operation === aiAction) {
      const beforeHtml = proseSession ? proseSession.getHtml() : editorRef.current!.getHTML()
      let fullHtml = html
      let fullText = normalizeProseForEditorV1(text)
      if (aiAction === 'continue') {
        if (proseSession) {
          // CM 的外部采纳在 CAS 写库后由回执同步 effect 刷新，不提前改动作者草稿。
          fullHtml = beforeHtml + html
          fullText = htmlToPlainText(fullHtml)
        } else {
          editorRef.current!.appendContent(html)
          fullHtml = editorRef.current!.getHTML()
          fullText = editorRef.current!.getPlainText()
        }
      }
      const fullWordCount = countWords(fullText)
      try {
        const scope = await resolveScopeLike(project.id!)
        if (text !== durableCandidate.outputText) {
          durableCandidate = await reviseProseGenerationCandidateV1({ scope, candidate: durableCandidate, outputText: text })
          setProseCandidate(durableCandidate)
          proseCandidateRef.current = durableCandidate
        }
        const verification = await commitProseGenerationAdoptionV1({
          scope,
          runId: durableCandidate.durable.runId,
          candidate: durableCandidate,
          contentHtml: fullHtml,
          wordCount: fullWordCount,
        })
        proseSnapshotRef.current = verification.snapshot
        await refreshChapter(acceptedChapterId)
        setProseCandidate(null)
        proseCandidateRef.current = null
        ai.reset()
        if (aiAction === 'generate' && !proseSession) {
          editorRef.current!.setContent(fullHtml)
        }
        setContent(fullHtml)
        setPlainText(fullText)
        setSavedContent(fullHtml)
        void preparePostAdoptionAfterCommit({
          chapterId: acceptedChapterId,
          chapterTitle: acceptedChapterTitle,
          chapterContent: fullHtml,
          chapterPlainText: fullText,
          parent: {
            runId: verification.snapshot.run.id,
            receiptHash: verification.receiptHash,
            artifactHash: durableCandidate.expectedContentHash,
          },
        }).catch(error => {
          setTransitionError(error instanceof Error ? error.message : '章节后处理启动失败')
        })
      } catch (error) {
        if (aiAction === 'continue' && !proseSession) {
          editorRef.current!.setContent(beforeHtml)
          setContent(beforeHtml)
          setPlainText(editorRef.current!.getPlainText())
        }
        setTransitionError(error instanceof Error ? error.message : '正文候选采纳失败')
      }
      return
    }
    if (shouldAutoProcess) {
      await dialog.alert({
        title: '正文候选不可采纳',
        message: proseGenerationError
          || '本次输出没有通过 durable 候选与信息边界校验。请关闭后重试，作者原稿未被修改。',
      })
      return
    }

    if (!editorRef.current) return
    if (aiAction === 'deai-full') {
      // 整章去 AI 味：替换全文。
      editorRef.current.setContent(html)
      // setContent 不触发 onChange，这里手动同步
      const newHtml = editorRef.current.getHTML()
      stageEditorDraft(newHtml, editorRef.current.getPlainText())
    } else {
      // polish/expand/deai（选区）：替换选区（若无选区则插入在光标处）
      editorRef.current.replaceSelection(html)
    }
    setProseGenerationError('')
    ai.reset()
  }

  const handleDismissAI = async () => {
    const candidate = proseCandidateRef.current
    if (candidate) {
      try {
        const scope = await resolveScopeLike(project.id!)
        const snapshot = await rejectProseGenerationCandidateV1({
          scope,
          runId: candidate.durable.runId,
          candidate,
        })
        if (proseCandidateRef.current !== candidate) return
        proseSnapshotRef.current = snapshot
      } catch (error) {
        if (proseCandidateRef.current === candidate) {
          setProseGenerationError(`未能保存拒绝决定，候选已保留，请重试。${error instanceof Error ? ` ${error.message}` : ''}`)
        }
        return
      }
      setProseCandidate(null)
      proseCandidateRef.current = null
    }
    setProseGenerationError('')
    ai.reset()
  }

  // 没有选中章节
  if (!currentChapter) {
    if (outlineNodeId) {
      const node = nodes.find(n => n.id === outlineNodeId)
      return (
        <div className="max-w-4xl flex flex-col items-center justify-center h-64 gap-3">
          <p className="text-text-muted text-sm">章节「{node?.title}」还没有正文</p>
          <button onClick={handleCreateFromOutline}
            className="px-4 py-2 bg-accent text-white text-sm rounded-md hover:bg-accent-hover transition-colors">
            创建章节并开始写作
          </button>
        </div>
      )
    }
    return (
      <div className="max-w-4xl">
        <h2 className="text-xl font-bold text-text-primary mb-4">✍️ 写作</h2>
        <div className="space-y-1">
          {chapters.map(ch => (
            <button key={ch.id} onClick={() => selectChapter(ch.id!)}
              className="w-full text-left px-3 py-2 rounded-md text-sm bg-bg-surface hover:bg-bg-hover text-text-secondary transition-colors">
              <span className="text-text-primary">{ch.title}</span>
              <span className="ml-2 text-text-muted text-xs">{ch.wordCount} 字</span>
            </button>
          ))}
          {chapters.length === 0 && (
            <p className="text-text-muted text-sm text-center py-12">请先在「大纲」中创建章节，然后点击写作图标进入编辑</p>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-full bg-bg-base/40">
      {/* 窄屏工具栏随正文滚动，避免高度超过可视区时遮住候选操作；桌面仍固定。 */}
      <div className="border-b border-border bg-bg-base md:sticky md:top-0 md:z-20">
        <ChapterEditorHeader
          title={chapterDisplay?.title ?? currentChapter.title}
          wordCount={wordCount}
          status={currentChapter.status}
          showContext={showContext}
          canCompare={!!plainText && compareSourceHtml == null}
          saveDisabled={compareSourceHtml != null}
          saving={manualSaving}
          saveError={manualSaveError}
          isSaved={content === savedContent && !hasPendingChapterDrafts}
          onStatusChange={status => { void handleStatusChange(status) }}
          onToggleContext={() => setShowContext(!showContext)}
          onOpenCompare={() => { void handleOpenComparePolish() }}
          onSave={() => { void handleManualSave() }}
        />

      {stateCardIssue && <div data-testid="state-card-data-warning" role="alert" className="m-3 rounded-lg border border-warning/50 bg-bg-surface p-3 text-sm">
        <p>{stateCardIssue} 正文仍可手工编辑和保存。</p>
        <button type="button" className="mt-2 text-accent" onClick={() => {
          void (async () => {
            await flushPendingEditsV1()
            const saved = await persistCurrentEditorContent()
            if (!saved) throw new Error('正文尚未保存，请保存后再切换。')
            navigate(`/workspace/${project.id}?module=state-table`)
          })().catch(error => setManualSaveError(error instanceof Error ? error.message : '切换前未保存，已保留当前正文。'))
        }}>修复状态字段</button>
      </div>}

      {showContext && (
        <ChapterContextPreview
          operation={contextPreviewOperation}
          assembly={currentContextPreview?.assembly}
          error={currentContextPreview?.error}
          onOperationChange={setContextPreviewOperation}
          onRefresh={() => { setContextPreviewResult(null); setContextPreviewRefresh(value => value + 1) }}
          stateCards={stateCards}
          matchedIds={selectiveState.matchedIds}
          extraIds={extraStateIds}
          stateListExpanded={showStatePreview}
          onToggleStateList={() => setShowStatePreview(!showStatePreview)}
          onToggleStateCard={cardId => setOrganizationFocus(cardId, !extraStateIds.includes(cardId))}
        />
      )}

      {compareSourceHtml == null && currentChapter?.id && <div className="rounded-lg border border-border bg-bg-surface p-3">
        <AuthorLengthControl value={authorLength} onChange={setAuthorLength} disabled={ai.isStreaming || proseTaskBusy || Boolean(pendingGeneration)}
          basis={activeLengthPlan?.basis ?? 'final-text'} plan={activeLengthPlan} />
        <p className="mt-1 text-xs text-text-muted">生成统计本次完整正文。续写只统计新增片段。字数偏差不影响完整稿采纳。</p>
        <label className="mt-2 flex items-center gap-2 text-xs text-text-secondary">
          <input type="checkbox" checked={autoReviseLength} onChange={event => setAutoReviseLength(event.target.checked)}
            disabled={ai.isStreaming || proseTaskBusy || Boolean(pendingGeneration)} />
          本次允许自动调整篇幅或续接截断内容（最多追加 {PROSE_MAX_EXTRA_CALLS_V2} 次请求，可能额外计费）
        </label>
      </div>}
      {/* AI 工具栏 */}
      {compareSourceHtml == null && (
        <ChapterEditorToolbar
          chapterTitle={outlineNode?.title}
          isStreaming={ai.isStreaming || proseTaskBusy}
          hasText={!!plainText}
          organizingChapter={organizingChapter}
          hasOrganizationCandidate={Boolean(
            organizationRun
            && Object.values(organizationRun.candidate.domainStatus).some(
              status => status === 'pending' || status === 'failed',
            ),
          )}
          analyzingImpact={analyzingImpact}
          impactInfo={impactInfo}
          impactRemediationPlan={impactRemediationPlan}
          futureEvolutionPlan={futureEvolutionPlan}
          impactDownstreamSchedule={impactDownstreamSchedule}
          impactRemediationBusy={impactRemediationBusy}
          impactRemediationReceipt={impactRemediationReceipt}
          impactRemediationError={impactRemediationError || null}
          impactReviewItemId={impactReviewItemId}
          impactReviewDecision={impactReviewDecision}
          impactReviewNote={impactReviewNote}
          impactReviewBusy={impactReviewBusy}
          impactReviewReceipt={impactReviewReceipt}
          impactReviewError={impactReviewError || null}
          impactReviewRecords={impactReviewRecords}
          impactPatchTargets={impactPatchTargets}
          impactPatchTargetId={impactPatchTargetId}
          impactPatchSummary={impactPatchSummary}
          impactPatchReason={impactPatchReason}
          impactPatchCandidate={impactPatchCandidate}
          impactPatchBusy={impactPatchBusy}
          impactPatchError={impactPatchError || null}
          impactOutlineRegenerationTargets={impactOutlineRegenerationTargets}
          impactOutlineRegenerationItemId={impactOutlineRegenerationItemId}
          impactOutlineRegenerationCandidate={impactOutlineRegenerationCandidate}
          impactOutlineRegenerationRecovering={impactOutlineRegenerationRecovering}
          impactOutlineRegenerationBusy={impactOutlineRegenerationBusy}
          impactOutlineRegenerationReceipt={impactOutlineRegenerationReceipt}
          impactOutlineRegenerationError={impactOutlineRegenerationError || null}
          impactStoryTimelineRegenerationTargets={impactStoryTimelineRegenerationTargets}
          impactStoryTimelineRegenerationItemId={impactStoryTimelineRegenerationItemId}
          impactStoryTimelineRegenerationCandidate={impactStoryTimelineRegenerationCandidate}
          impactStoryTimelineRegenerationRecovering={impactStoryTimelineRegenerationRecovering}
          impactStoryTimelineRegenerationBusy={impactStoryTimelineRegenerationBusy}
          impactStoryTimelineRegenerationReceipt={impactStoryTimelineRegenerationReceipt}
          impactStoryTimelineRegenerationError={impactStoryTimelineRegenerationError || null}
          hasOutline={!!outlineNodeId}
          showOutlinePreview={showOutlinePreview}
          showReviewPanel={showReviewPanel}
          consistencyAlertCount={consistencyCurrent ? consistencyRun?.candidate.findings.length ?? 0 : 0}
          showNotePanel={showNotePanel}
          showSettingsLookup={showSettingsLookup}
          customInstruction={customInstruction}
          perspectiveCharacterId={perspectiveCharacterId}
          perspectiveCharacters={perspectiveCharacters}
          onGenerate={() => { void handleGenerate() }}
          onContinue={() => { void handleContinue() }}
          onExpand={handleExpand}
          onPolish={handlePolish}
          onDeAI={() => { void handleDeAI() }}
          onOrganizeChapter={() => { void handleRunChapterOrganization() }}
          onAnalyzeImpact={() => { void handleEditImpact() }}
          onDismissImpact={handleDismissImpact}
          onImpactPatchTargetChange={setImpactPatchTargetId}
          onImpactPatchSummaryChange={setImpactPatchSummary}
          onImpactPatchReasonChange={setImpactPatchReason}
          onCreateImpactPatch={() => { void handleCreateImpactPatch() }}
          onRunImpactRemediation={() => { void handleRunImpactRemediation() }}
          onReplanImpactRemediation={() => { void handleReplanImpactRemediation() }}
          onImpactReviewItemChange={handleImpactReviewItemChange}
          onImpactReviewDecisionChange={setImpactReviewDecision}
          onImpactReviewNoteChange={setImpactReviewNote}
          onExecuteImpactReview={() => { void handleExecuteImpactReview() }}
          onOpenImpactManualEntry={handleOpenImpactManualEntry}
          onConfirmImpactPatch={() => { void handleConfirmImpactPatch() }}
          onRejectImpactPatch={() => { void handleRejectImpactPatch() }}
          onImpactOutlineRegenerationItemChange={setImpactOutlineRegenerationItemId}
          onGenerateImpactOutlineRegeneration={() => { void handleGenerateImpactOutlineRegeneration() }}
          onConfirmImpactOutlineRegeneration={() => { void handleConfirmImpactOutlineRegeneration() }}
          onRejectImpactOutlineRegeneration={() => { void handleRejectImpactOutlineRegeneration() }}
          onImpactStoryTimelineRegenerationItemChange={setImpactStoryTimelineRegenerationItemId}
          onGenerateImpactStoryTimelineRegeneration={() => { void handleGenerateImpactStoryTimelineRegeneration() }}
          onConfirmImpactStoryTimelineRegeneration={() => { void handleConfirmImpactStoryTimelineRegeneration() }}
          onRejectImpactStoryTimelineRegeneration={() => { void handleRejectImpactStoryTimelineRegeneration() }}
          onToggleOutlinePreview={() => {
            if (!showOutlinePreview) { setShowOutlinePreview(true); return }
            void flushPendingEditsV1().then(() => setShowOutlinePreview(false))
              .catch(cause => setManualSaveError(cause instanceof Error ? cause.message : '章节摘要尚未保存，输入已保留。'))
          }}
          onToggleReviewPanel={() => setShowReviewPanel(!showReviewPanel)}
          onToggleNotePanel={() => {
            if (!showNotePanel) { setShowNotePanel(true); return }
            void flushPendingEditsV1().then(() => setShowNotePanel(false))
              .catch(cause => setManualSaveError(cause instanceof Error ? cause.message : '便签尚未保存，输入已保留。'))
          }}
          onToggleSettingsLookup={() => setShowSettingsLookup(!showSettingsLookup)}
          onCustomInstructionChange={setCustomInstruction}
          onPerspectiveCharacterChange={characterId => {
            if (currentChapter.id) void updateChapter(currentChapter.id, {
              perspectiveCharacterId: characterId,
            }).catch(error => { if (editorChapterIdRef.current === currentChapter.id) setManualSaveError(error instanceof Error ? error.message : String(error)) })
          }}
        />
      )}
      </div>

      <div className="mx-auto max-w-6xl space-y-4 px-6 py-6">
      {outlineNode && (
        <div className="rounded-xl border border-border bg-bg-surface/70 px-5 py-4 shadow-theme-sm">
          <div className="flex items-start gap-3">
            <span className="mt-1 text-accent">☰</span>
            <div>
              <p className="text-xs font-semibold text-text-secondary">本章目标 · {outlineNode.title}</p>
              <p className="mt-1 text-sm leading-7 text-text-secondary">
                {outlineNode.summary || '暂无章纲摘要。'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* D3: 大纲预览 */}
      {showOutlinePreview && outlineNodeId && (
        <div className="mb-3">
          <Suspense fallback={<LazyPanelFallback />}>
            <OutlinePreview outlineNodeId={outlineNodeId} onClose={() => setShowOutlinePreview(false)} />
          </Suspense>
        </div>
      )}

      {/* F: 质量审校面板 */}
      {showReviewPanel && (
        <div className="mb-3">
          <Suspense fallback={<LazyPanelFallback />}>
            <ReviewPanel
              projectId={project.id!}
              chapterId={currentChapter.id!}
              outlineNodeId={currentChapter.outlineNodeId}
              worldGroupId={chapterWorldGroupId}
              chapterContent={plainText}
              chapterTitle={outlineNode?.title || currentChapter?.title || ''}
              worldContext={worldCtx}
              characterContext={charCtx}
              prevChapterSummary={(() => {
                const prev = findPreviousCanonicalChapter(nodes, chapters, currentChapter)
                return prev?.summary || ''
              })()}
              nextChapterSummary={(() => {
                const next = findNextCanonicalChapter(nodes, chapters, currentChapter)
                return next?.summary || ''
              })()}
              foreshadowContext={currentChapter?.id ? buildForeshadowContext(currentChapter.id, chapters, nodes) : ''}
              stateContext={stateCards.slice(0, 10).map(sc => `${sc.category}:${sc.entityName} — ${sc.fields?.slice(0, 50)}`).join('\n')}
              onClose={() => setShowReviewPanel(false)}
              consistencyRun={consistencyRun}
              consistencyCurrent={consistencyCurrent}
              onConsistencyRun={run => {
                setConsistencyRun(run)
                setConsistencyCurrent(true)
              }}
              onBeforeConsistencyRun={async () => {
                await persistCurrentEditorContent()
              }}
              onQualityRevisionAdopted={async () => {
                await loadChapters(project.id!)
              }}
            />
          </Suspense>
        </div>
      )}

      {/* H3: 便签面板 */}
      {showNotePanel && (
        <div className="mb-3">
          <Suspense fallback={<LazyPanelFallback />}>
            <NotePanel projectId={project.id!} chapterId={currentChapter?.id} onClose={() => setShowNotePanel(false)} />
          </Suspense>
        </div>
      )}

      {/* H4: 设定查询面板 */}
      {showSettingsLookup && (
        <div className="mb-3">
          <Suspense fallback={<LazyPanelFallback />}>
            <SettingLookupPanel
              worldGroupId={chapterWorldGroupId ?? null}
              project={project}
              onClose={() => setShowSettingsLookup(false)}
            />
          </Suspense>
        </div>
      )}

      {/* AI 输出 */}
      {/* A3: 情感节拍卡 */}
      {outlineNode && currentChapter?.id && (
        <EmotionBeatCard
          projectId={project.id!}
          chapterId={currentChapter.id}
          chapterTitle={outlineNode.title || currentChapter.title}
          worldGroupId={chapterWorldGroupId ?? null}
        />
      )}

      {/* A4: 三层协调视图 */}
      {outlineNode && currentChapter?.id && (() => {
        // 计算当前章节索引（用于 5 轨叙事引擎）
        const sortedChapters = [...chapters].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
        const chapterIndex = sortedChapters.findIndex(c => c.id === currentChapter.id) + 1

        // 获取当前章节的场景细纲
        const currentDetailedOutline = detailedOutlines.find(
          d => d.outlineNodeId === outlineNode.id
        )

        // 获取当前章节的情感节拍
        const currentEmotionCard = emotionBeatCards.find(
          c => c.chapterId === currentChapter.id
        )

        return (
          <CoordinationView
            chapterTitle={outlineNode.title || currentChapter.title}
            chapterIndex={chapterIndex}
            totalChapters={sortedChapters.length}
            detailedOutline={currentDetailedOutline}
            emotionBeatCard={currentEmotionCard}
            onApplyOutline={async (newOutline) => {
              if (currentDetailedOutline?.id != null) {
                await import('../../stores/detailed-outline').then(({ useDetailedOutlineStore }) => {
                  return useDetailedOutlineStore.getState().save(currentDetailedOutline.id!, {
                    scenes: newOutline.scenes,
                  })
                })
              }
            }}
            onApplyBeats={async (newBeats) => {
              if (currentEmotionCard?.id != null) {
                await import('../../stores/emotion-beat').then(({ useEmotionBeatStore }) => {
                  return useEmotionBeatStore.getState().updateCard(currentEmotionCard.id!, {
                    beats: newBeats,
                  })
                })
              }
            }}
          />
        )
      })()}

      {/* Phase 21.3: 上下文预算条 */}
      <details className="mb-2 rounded-lg border border-border bg-bg-surface/60 px-3 py-2 text-xs">
        <summary className="cursor-pointer text-text-secondary hover:text-text-primary">
          AI 生成高级选项
          {transparentMode && <span className="ml-2 text-accent">透明模式已开启</span>}
        </summary>
        <label className="mt-2 flex cursor-pointer items-start gap-2 border-t border-border pt-2">
          <input
            type="checkbox"
            checked={transparentMode}
            onChange={event => {
              setTransparentMode(event.target.checked)
              setPendingGeneration(null)
            }}
            className="mt-0.5 accent-accent"
          />
          <span>
            <span className="font-medium text-text-secondary">发送前预览最终提示词</span>
            <span className="ml-2 text-[10px] text-text-muted">
              默认关闭；开启后可临时编辑拼接后的真实消息，不写回模板或作品资料。
            </span>
          </span>
        </label>
      </details>

      {pendingGeneration && (
        <div className="mb-3 rounded-lg border border-accent/30 bg-accent/5 p-3">
          <PromptPreviewGate
            messages={pendingGeneration.prepared.messages}
            contextEvidence={pendingGeneration.assembled}
            backLabel="取消本次预览"
            onBack={() => setPendingGeneration(null)}
            onConfirm={messages => {
              const pending = pendingGeneration
              setPendingGeneration(null)
              runPreparedChapterGeneration(
                pending.operation,
                pending.category,
                pending.prepared,
                messages,
                pending.assembled,
                pending.generationBinding,
                pending.informationBoundary,
                pending.contentRevision,
                pending.generationOverrides,
                pending.lengthPlan,
              )
            }}
          />
        </div>
      )}

      {proseTaskProgress && <div role="status" className="mb-3 rounded border border-border p-3 text-xs">
        正文任务 #{proseTaskProgress.runId}：{proseTaskProgress.status === 'verify-failed' ? '原运行证据需核对，没有重新请求。' : <>已保存 {proseTaskProgress.rounds} 轮稿，当前计入 {proseTaskProgress.words} 字。</>}
        {proseTaskBusy ? <button type="button" className="ml-2 text-accent" onClick={stopCurrentProseTask}>停止并保留原稿</button>
          : !proseCandidate && !proseTaskRecord && <>
            <button type="button" className="ml-2 text-accent" onClick={() => { void resumeStoredProseTask() }}>核对并恢复原任务</button>
            <button type="button" className="ml-2 text-text-secondary" onClick={() => { void endStoredProseTask() }}>结束原任务并保留记录</button>
          </>}
      </div>}
      {proseTaskRecord && <div role="status" className="mb-3 rounded border border-warning/30 bg-warning/5 p-3 text-xs">
        <p>以下只读原答不是可采纳候选：{proseTaskRecord.reason}</p>
        {!['completed', 'cancelled', 'failed'].includes(proseTaskRecord.snapshot.projection.state)
          && <button type="button" className="mt-2 text-accent" onClick={() => { void endStoredProseTask() }}>结束未完成任务并保留原答</button>}
      </div>}
      {proseGenerationError && (
        <div className="mb-3 rounded-lg border border-error/30 bg-error/5 px-3 py-2 text-xs text-error">
          正文候选处理未完成：{proseGenerationError}
        </div>
      )}

      {proseCandidate && (
        <div data-testid="prose-explicit-review-notice" className="mb-3 border-l-2 border-l-accent bg-accent/5 px-3 py-2 text-xs text-text-secondary">
          {proseCandidate.taskLengthV2
            ? '正文按本次篇幅要求生成，原答保留。请核对内容和事实后再采纳。'
            : '本次正文只调用模型生成一次，没有自动追加语义评审或整章重写。需要深度评审时，再从原评审入口明确发起。'}
        </div>
      )}

      {(ai.output || ai.isStreaming || ai.error) && (
        <div className="mb-3">
          {!ai.isStreaming && proseCandidate && (ai.operation === 'generate' || ai.operation === 'continue') && observeSeparatedProseFrameV1(ai.output) && <div role="alert" className="mb-2 rounded border border-warning/30 bg-warning/5 p-3 text-xs text-text-secondary">
            <p>{observeSeparatedProseFrameV1(ai.output)!.message}</p>
            <button type="button" className="mt-2 rounded border border-border px-2 py-1" onClick={() => { void handleKeepSeparatedProse() }}>保留分隔后的正文供核对</button>
          </div>}
          {proseCandidate?.taskLengthV2 && <p role="status" className="mb-2 rounded border border-warning/30 bg-warning/5 p-3 text-xs">
            {describeTaskLengthPlanV1(proseCandidate.taskLengthV2.lengthPlan)}
            实测计入 {proseCandidate.taskLengthV2.observation.measuredWords} 字。{proseCandidate.taskLengthV2.reason}
            {proseCandidate.taskLengthV2.disposition === 'length-advisory' && <>
              {proseCandidate.taskLengthV2.observation.status === 'short' ? '比要求少' : '比要求多'}
              {proseCandidate.taskLengthV2.observation.distance} 字。可直接采纳、编辑后采纳，或采纳后继续写。重试会重新调用模型。
            </>}
          </p>}
          {proseCandidate?.lengthObservation?.message && <p role="status" className="mb-2 rounded border border-warning/30 bg-warning/5 p-3 text-xs text-text-secondary">生成时：{proseCandidate.lengthObservation.message}</p>}
          <AIStreamOutput key={proseCandidate?.durable.runId ?? 'active-prose-output'} output={ai.output} isStreaming={ai.isStreaming} error={ai.error} tokenUsage={ai.tokenUsage}
            editable={!!proseCandidate && !proseCandidate.semanticReview}
            onSaveDraft={proseCandidate && !proseCandidate.semanticReview ? handleSaveProseCandidateDraft : undefined}
            onStop={stopCurrentProseTask}
            isFinalizing={proseTaskBusy && !ai.isStreaming}
            onAccept={proseTaskBusy || proseTaskRecord || proseCandidate?.taskLengthV2?.disposition === 'needs-attention'
              || ai.operation?.startsWith('prose-task.') || ((ai.operation === 'generate' || ai.operation === 'continue') && !proseCandidate)
              ? undefined : handleAcceptAI}
            onDismiss={() => { void handleDismissAI() }}
            onRetry={proseTaskRecord || proseTaskBusy ? undefined : () => {
              if (ai.operation === 'generate') handleGenerate()
              else if (ai.operation === 'continue') handleContinue()
              else if (ai.operation === 'polish') handlePolish()
              else if (ai.operation === 'expand') handleExpand()
              else if (ai.operation === 'deai' || ai.operation === 'deai-full') handleDeAI()

            }} />
        </div>
      )}

      {postAdoptionSettings && (
        <ChapterPostAdoptionSettingsPanel
          settings={postAdoptionSettings}
          onPersist={persistPostAdoptionSettings}
        />
      )}

      {/* Phase A1/A3: 自动后处理状态指示 */}
      {autoProcessing !== 'idle' && (
        <div className="mb-3 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
          <div className="flex items-center gap-2 text-sm text-emerald-400">
            <ClipboardList className="w-3.5 h-3.5 animate-pulse" />
            {autoProcessing === 'extracting' && '正在自动提取状态变更...'}
            {autoProcessing === 'memory' && '正在生成章节记忆与计划对账...'}
          </div>
        </div>
      )}
      {(postAdoptionRunId != null || transitionRunId != null || transitionError) && (
        <div className={`mb-3 p-3 rounded-lg border text-xs ${transitionError
          ? 'bg-amber-500/10 border-amber-500/20 text-amber-300'
          : 'bg-sky-500/10 border-sky-500/20 text-sky-300'}`}>
          <div>
            章节后处理 Run #{postAdoptionRunId ?? transitionRunId ?? '—'} · 七域交接、章节记忆、检索与一致性守卫统一记录，可恢复
          </div>
          {postAdoptionInvalidation && (
            <div className="mt-1">
              本地失效：清理检索块 {postAdoptionInvalidation.deletedChunks}，标记摘要 {postAdoptionInvalidation.staleSummaries}，降级失证事实 {postAdoptionInvalidation.demotedFacts}。
            </div>
          )}
          {postAdoptionChainState && (
            <div className="mt-1">
              全链状态：{postAdoptionChainState === 'downstream-completed'
                ? '正文与章后交接均已完成'
                : postAdoptionChainState === 'downstream-skipped'
                  ? '正文已完成，作者已跳过本轮章后任务；本地失效标记保留，未调用模型'
                : postAdoptionChainState === 'downstream-suggested'
                  ? '正文已完成，章后任务等待作者启动'
                : postAdoptionChainState === 'downstream-awaiting-confirmation'
                  ? '正文已完成，章后交接等待作者确认'
                  : postAdoptionChainState === 'downstream-failed'
                    ? '正文已完成，章后交接失败但可恢复'
                    : postAdoptionChainState === 'upstream-invalid'
                      ? '父正文回执或正文产物已失效，需要重新处理'
                      : postAdoptionChainState === 'prose-completed'
                        ? '正文已完成，章后处理尚未启动'
                        : postAdoptionChainState === 'unlinked'
                          ? '章后处理记录未绑定正文 Run'
                          : '正文已完成，章后处理正在执行'}
            </div>
          )}
          {organizationCurrent && organizationRun?.candidate.durable?.runId === postAdoptionRunId
            && transitionSnapshotRef.current?.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]?.status === 'awaiting_confirmation' && (
            <div className="mt-1">七域交接候选待作者确认，确认后才会写入状态、事实、物品、年表、关系、伏笔与故事线。</div>
          )}
          {transitionCandidate && transitionCandidate.stateDiffs.length > 0 && (
            <div className="mt-1">状态候选待作者确认：{transitionCandidate.stateDiffs.length} 条</div>
          )}
          {transitionError && <div className="mt-1">{transitionError}</div>}
          {postAdoptionChainState === 'downstream-suggested' && transitionSnapshotRef.current?.contract.automationAuthorization && (
            <div className="mt-2 rounded border border-sky-400/20 bg-sky-950/20 p-2">
              <div>
                预计 {transitionSnapshotRef.current.contract.automationAuthorization.estimate.modelCalls} 次模型调用；输入约 {transitionSnapshotRef.current.contract.automationAuthorization.estimate.inputTokensMin.toLocaleString()}–{transitionSnapshotRef.current.contract.automationAuthorization.estimate.inputTokensMax.toLocaleString()} tokens；输出约 {transitionSnapshotRef.current.contract.automationAuthorization.estimate.outputTokensMin.toLocaleString()}–{transitionSnapshotRef.current.contract.automationAuthorization.estimate.outputTokensMax.toLocaleString()} tokens。
              </div>
              <div className="mt-1 text-sky-200/80">
                任务：{transitionSnapshotRef.current.contract.automationAuthorization.taskTypes.join('、')}；
                路由：{transitionSnapshotRef.current.contract.automationAuthorization.modelRoutes?.map(route => `${route.taskType}=${route.provider}/${route.model}`).join('；') || '本轮未冻结模型路由'}；
                预计费用：{transitionSnapshotRef.current.contract.automationAuthorization.estimate.costUsdMax == null
                  ? '未知（自动模式需另行授权未知价格）'
                  : `$${transitionSnapshotRef.current.contract.automationAuthorization.estimate.costUsdMin?.toFixed(4)}–$${transitionSnapshotRef.current.contract.automationAuthorization.estimate.costUsdMax.toFixed(4)}`}。
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded bg-sky-500 px-2 py-1 text-[11px] font-medium text-white disabled:opacity-50"
                  onClick={() => void handleAuthorizePostAdoption()}
                  disabled={organizingChapter}
                >
                  确认并开始章后任务
                </button>
                <button
                  type="button"
                  className="rounded border border-sky-400/30 px-2 py-1 text-[11px] text-sky-200 disabled:opacity-50"
                  onClick={() => void handleRejectPostAdoption()}
                  disabled={organizingChapter}
                >
                  本次不运行
                </button>
              </div>
            </div>
          )}
          {(postAdoptionChainState === 'downstream-failed'
            || (postAdoptionChainState === 'downstream-processing'
              && transitionSnapshotRef.current
              && buildChapterPostAdoptionResumePlanV1(transitionSnapshotRef.current).canResume)) && (
            <button
              type="button"
              className="mt-2 inline-flex items-center gap-1.5 rounded border border-sky-400/30 px-2 py-1 text-[11px] text-sky-200 hover:bg-sky-400/10 disabled:opacity-50"
              onClick={handleResumePostAdoption}
              disabled={organizingChapter}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              继续章后处理
            </button>
          )}
        </div>
      )}

      <ChapterMemoryPanel
        summary={currentChapter.summary}
        hasText={!!plainText}
        memoryBusy={autoProcessing === 'memory'}
        chapterTitle={chapterDisplay?.title ?? currentChapter.title}
        nextChapterTitle={(() => {
          const next = findNextCanonicalChapter(nodes, chapters, currentChapter)
          return next?.title
        })()}
        reconciliation={currentChapter.planReconciliation}
        reconciliationCurrent={planReconciliationCurrent}
        onGenerateMemory={() => { void handleManualMemory() }}
        onSaveReconciliation={handleSaveReconciliation}
        onForeshadowReconciliation={handleForeshadowReconciliation}
      />

      {/* TipTap 富文本编辑器 / 对照润色模式 */}
      {compareSourceHtml != null ? (
        <Suspense fallback={<LazyPanelFallback />}>
          <ComparePolishPanel
            key={currentChapter.id}
            projectId={project.id!}
            chapterId={currentChapter.id!}
            chapterTitle={chapterDisplay?.title ?? currentChapter.title}
            worldGroupId={chapterWorldGroupId}
            sourceHtml={compareSourceHtml}
            entityReferences={entityReferences}
            onSaved={result => {
              setContent(result.html)
              setPlainText(result.plainText)
              setSavedContent(result.html)
            }}
            onClose={() => setCompareSourceHtml(null)}
          />
        </Suspense>
      ) : (
        <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-bg-elevated px-3 sm:px-8 py-8 shadow-theme-md">
          {markdownAdmitted && (
            <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="编辑模式">
              {(['richtext', 'preview', 'source'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  disabled={markdownSwitching || manualSaving || pendingPaste !== null}
                  aria-pressed={markdownMode === mode}
                  onClick={() => { void switchMarkdownMode(mode) }}
                  className={markdownMode === mode ? 'rounded px-2.5 py-1 text-xs bg-accent text-white' : 'rounded px-2.5 py-1 text-xs border border-border text-text-secondary hover:bg-bg-hover disabled:cursor-not-allowed disabled:opacity-45'}
                >
                  {mode === 'richtext' ? '富文本' : mode === 'preview' ? '实时预览' : 'Markdown 源码'}
                </button>
              ))}
              {markdownMode !== 'richtext' && <span className="text-[10px] text-text-muted">源码与实时预览共用同一撤销历史；切换到富文本会先保存草稿并开始新的撤销段。</span>}
              {markdownError && <span role="alert" className="text-[10px] text-error">{markdownError}</span>}
            </div>
          )}
          {markdownAdmitted && markdownMode !== 'richtext' && pendingPaste && (
            <div role="status" aria-label="大段粘贴确认" className="mb-2 flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-xs text-amber-900">
              <span>大段粘贴 {pendingPaste.text.length.toLocaleString()} 字符；确认后一次性写入并可撤销，取消则原稿不变。</span>
              <button type="button" disabled={pasteBusy} onClick={() => { void confirmLargePaste() }} className="rounded bg-accent px-2 py-0.5 text-white disabled:opacity-45">{pasteBusy ? '写入中…' : '确认粘贴'}</button>
              <button type="button" disabled={pasteBusy} onClick={cancelLargePaste} className="rounded border border-amber-400 px-2 py-0.5 disabled:opacity-45">取消粘贴</button>
            </div>
          )}
          {markdownAdmitted && markdownMode !== 'richtext'
            ? <div ref={markdownHostRef} className="sf-manuscript-editor sf-md-session border-0 bg-transparent" aria-label="正文 Markdown 编辑区" />
            : <RichEditor
              key={currentChapter.id}
              ref={editorRef}
              value={loadedEditorChapterIdRef.current === currentChapter.id ? content
                : (currentChapter.id != null ? chapterDrafts.read(currentChapter.id)?.html : undefined) ?? currentChapter.content}
              onChange={stageEditorDraft}
              placeholder="开始写作..."
              minHeight={560}
              className="sf-manuscript-editor border-0 bg-transparent shadow-none"
              entityReferences={entityReferences}
              contentHeader={
                <div className="mb-8 mt-8 text-center">
                  <p className="text-[11px] uppercase tracking-[0.28em] text-text-muted">
                    {chapterDisplay?.ordinal != null ? `第 ${chapterDisplay.ordinal} 章` : '正文'}
                  </p>
                  <h1 className="mt-4 font-serif text-3xl font-semibold tracking-wide text-text-primary">
                    {chapterDisplay?.title ?? currentChapter.title}
                  </h1>
                  <div className="mx-auto mt-5 h-px w-24 bg-border" />
                </div>
              }
            />}
        </div>
      )}

      {/* Phase 24.3: 选中文本浮动工具栏 */}
      {compareSourceHtml == null && editorWorkspaceScope && currentChapter.id && <FloatingToolbar
        key={`selection-edit-${currentChapter.id}`}
        scope={editorWorkspaceScope}
        projectId={project.id!}
        chapterId={currentChapter.id}
        worldGroupId={chapterWorldGroupId}
        aiConfig={aiConfig}
        getSelectionSnapshot={() => {
          // CM 激活时把 adapter.mapSelection 的 PM 坐标投影给既有 FloatingToolbar，
          // 不把 CM 源 pos 塞给 durable；非 CM 路径逐字沿用原 editorRef。
          const session = markdownCmActive ? markdownSessionRef.current : null
          return session ? session.getToolbarSelectionV1().snapshot ?? null : editorRef.current?.getSelectionSnapshot() ?? null
        }}
        getSelectionRect={() => {
          const session = markdownCmActive ? markdownSessionRef.current : null
          const cmRect = session?.getSelectionRect()
          if (cmRect) return cmRect
          const sel = window.getSelection()
          if (!sel || sel.isCollapsed || !sel.rangeCount) return null
          return sel.getRangeAt(0).getBoundingClientRect()
        }}
        getCurrentHtml={() => {
          const session = markdownCmActive ? markdownSessionRef.current : null
          return session ? session.getHtml() : editorRef.current?.getHTML() ?? content
        }}
        previewRangeReplacement={(from, to, text) => {
          const session = markdownCmActive ? markdownSessionRef.current : null
          if (session) return session.previewToolbarReplacementV1({ from, to, text, sourceHtml: session.getHtml() }, text) ?? null
          return editorRef.current?.previewRangeReplacement(from, to, text) ?? null
        }}
        persistBeforeGenerate={persistCurrentEditorContent}
        onContentAdopted={(html, demotedFacts) => {
          const session = markdownCmActive ? markdownSessionRef.current : null
          if (session) {
            // AI 局部编辑的 adopt() 已由既有 durable 完成 CAS 写库；这里只核实已提交
            // 章行并把结果经同一 adapter 刷新活动 CM 会话，不 setContent、不第二次写库。
            void (async () => {
              try {
                const committed = await db.chapters.get(currentChapter.id!)
                if (!committed || committed.projectId !== project.id || committed.content !== html) {
                  setMarkdownError('已采纳正文与当前章节回执不符，Markdown 会话未刷新，作者草稿已保留。')
                  return
                }
                const reread = await db.chapters.get(currentChapter.id!)
                if (!reread || reread.content !== committed.content || reread.updatedAt !== committed.updatedAt) {
                  setMarkdownError('章节回执在采纳期间又发生变化，Markdown 会话未刷新，作者草稿已保留。')
                  return
                }
                if (session.getHtml() !== html) {
                  session.commitExternalHtml({
                    identity: session.adapter.identity,
                    sourceRevision: session.getSourceRevision(),
                    baselineEpoch: session.adapter.baselineEpoch,
                    sourceHtml: session.getHtml(),
                    html: committed.content,
                    receiptId: `chapter-commit:${currentChapter.id!}:${committed.updatedAt}`,
                    origin: 'external-adopt',
                  })
                }
                setMarkdownError('')
                setImpactInfo(demotedFacts > 0
                  ? `局部编辑已写入；${demotedFacts} 条失去逐字证据的确认事实已标为待复核。`
                  : '局部编辑已写入并通过正文终验。')
              } catch (error) {
                // 回执/版本/基线不符或组合输入中：adapter 抛错，作者未保存草稿原样保留。
                setMarkdownError(error instanceof Error ? error.message : '外部采纳未能刷新 Markdown 会话，作者草稿已保留。')
              }
            })()
            return
          }
          // 非 CM 路径逐字沿用原 editorRef.setContent 链。
          editorRef.current?.setContent(html)
          setContent(html)
          setPlainText(htmlToPlainText(html))
          setSavedContent(html)
          void refreshChapter(currentChapter.id!)
          setImpactInfo(demotedFacts > 0
            ? `局部编辑已写入；${demotedFacts} 条失去逐字证据的确认事实已标为待复核。`
            : '局部编辑已写入并通过正文终验。')
        }}
        disabled={ai.isStreaming}
      />}

      {/* 作者笔记 */}
      <ChapterAuthorNotes key={currentChapter.id} chapter={currentChapter}
        sourceScope={editorWorkspaceScope && currentChapter.id != null && matchesProseView(editorWorkspaceScope, currentChapter.id)
          ? editorWorkspaceScope : null} />

      </div>

      {/* 状态变更审核弹窗 */}
      {pendingDiffs !== null && (
        <Suspense fallback={null}>
          <StateDiffModal
            diffs={pendingDiffs}
            chapterTitle={outlineNode?.title || currentChapter.title || ''}
            onConfirm={handleAcceptDiffs}
            onCancel={() => { setPendingDiffs(null); stateAI.reset() }}
            showSkip={autoProcessing !== 'idle'}
          />
        </Suspense>
      )}

      {organizationRun && showOrganization && (
        <Suspense fallback={null}>
          <ChapterOrganizationModal
            run={organizationRun}
            current={organizationCurrent}
            busy={organizingChapter}
            error={organizationError}
            onSelectionChange={async selection => {
              const saved = await saveChapterOrganizationSelectionV1({ run: organizationRun, selection })
              setOrganizationRun(current => current?.event.id === saved.event.id ? saved : current)
              return saved
            }}
            onApply={selection => { void handleApplyChapterOrganization(selection) }}
            onRerun={() => { void handleRunChapterOrganization(true) }}
            onClose={() => setShowOrganization(false)}
          />
        </Suspense>
      )}
    </div>
  )
}
