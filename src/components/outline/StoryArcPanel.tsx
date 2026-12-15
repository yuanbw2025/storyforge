import { useTranslation } from '../../i18n'
import { projectUiMessageText } from '../../i18n/project-message-state'
import { ProjectCopyDiagnosticError } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage5, useProjectCopy as useSfProjectCopy4 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
/**
 * 故事线面板 — Phase B2
 * 展示/编辑全局故事线（主线+支线），支持 AI 生成
 */
import { useState, useEffect, useRef } from 'react'
import { ArrowUpDown, Check, Plus, Sparkles, Loader2, Trash2, GripVertical, X, ChevronDown, ChevronRight, ChevronUp } from 'lucide-react'
import { useStoryArcStore, type StoryStageEditV1 } from '../../stores/story-arc'
import { useMasterCopilot } from '../agent/useMasterCopilot'
import { CInput } from '../shared/CompositionInput'
import { CTextarea } from '../shared/CompositionInput'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import { useDialog } from '../shared/Dialog'
import AcknowledgedTextField from '../shared/AcknowledgedTextField'
import { useAuthorRecordSavesV1 } from '../shared/AuthorRecordSaveScope'
import type { LocalSaveAckV1, LocalSaveContractV1, LocalSaveIntentV1 } from '../../lib/authoring/local-save-evidence'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import { acknowledgePendingEditFailureV1, capturePendingEditFailureV1, flushPendingEditsV1, registerPendingDraftFlusherV1, type PendingEditFailureTokenV1 } from '../../lib/authoring/pending-edit-coordinator'
import type { Project, StoryArc, StoryArcType } from '../../lib/types'
import { inspectStages, type StoryStage } from '../../lib/types/story-arc'
import { nanoid } from 'nanoid'
import StorylineProgressPanel from './StorylineProgressPanel'
import CreativeArtifactSummary from '../agent/CreativeArtifactSummary'
import { creativeArtifactCanAdoptV1 } from '../../lib/agent/creative-reliability'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import type { StoryArcOperationV1, StoryArcCopilotSnapshot } from '../../lib/agent/story-arc-copilot'
import { STORY_ARC_STAGE_EVENT_LIMITS_V1 } from '../../lib/agent/story-arc-stage-events'
import {
  INITIAL_RECORD_TARGET_CLASS,
  initialRecordTargetAttributes,
  useInitialRecordTarget,
} from '../shared/initial-record-target'

export interface StoryArcInitialRecordTarget {
  table: 'storyArcs' | 'storylineProgress' | 'storylineCrossings'
  recordId: number
}

interface Props {
  project: Project
  worldGroupId: number | null
  initialRecordTarget?: StoryArcInitialRecordTarget | null
}

export default function StoryArcPanel({ project, worldGroupId, initialRecordTarget }: Props) {
  const { lang } = useTranslation()
  const sfProjectCopy5 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const dialog = useDialog()
  const {
    arcs,
    activeArcId,
    intentAlignmentByArcId,
    loadAll,
    setActiveArc,
    addArc,
    updateArc,
    deleteArc,
    updateStages,
    editStage,
    loading,
    loadError,
    loadedScope,
  } = useStoryArcStore()
  const copilot = useMasterCopilot({ project, worldGroupId })
  const [genType, setGenType] = useState<StoryArcType>('main')
  const [authorBusy, setAuthorBusy] = useState(false)
  const [authorError, setAuthorError] = useSfProjectMessageState('')
  const authorBusyRef = useRef(false)
  const commandError = useRef<Error | null>(null)
  const [commandRecovery, setCommandRecovery] = useState<{ action: () => void | Promise<void>; token?: PendingEditFailureTokenV1 } | null>(null)
  useEffect(() => registerPendingDraftFlusherV1(() => {
    if (commandError.current) throw commandError.current
  }), [])
  const runAuthorAction = async (action: () => void | Promise<void>, block = true) => {
    if (block && (authorBusyRef.current || commandRecovery)) return
    if (block) { authorBusyRef.current = true; setAuthorBusy(true) }
    setAuthorError('')
    let actionStarted = false
    try { await flushPendingEditsV1(); actionStarted = true; await action() }
    catch (error) {
      const message = error instanceof Error ? error : new ProjectCopyDiagnosticError(new SfProjectCopyText("/source_c25dc233d37feb9d11b465fc", '故事线操作未完成，输入已保留。'))
      setAuthorError(preserveSfProjectMessage(message, message.message))
      if (block && actionStarted) {
        commandError.current = message
        setCommandRecovery({ action, token: capturePendingEditFailureV1(error) })
      }
    } finally { if (block) { authorBusyRef.current = false; setAuthorBusy(false) } }
  }
  const resolveCommand = async (retry: boolean) => {
    if (!commandRecovery || authorBusyRef.current) return
    authorBusyRef.current = true; setAuthorBusy(true)
    try {
      if (commandRecovery.token) acknowledgePendingEditFailureV1({ token: commandRecovery.token, decision: retry ? 'retry-command' : 'abandon-command' })
      commandError.current = null
      if (retry) { await flushPendingEditsV1(); await commandRecovery.action() }
      setCommandRecovery(null); setAuthorError('')
    } catch (error) {
      commandError.current = error instanceof Error ? error : new ProjectCopyDiagnosticError(new SfProjectCopyText("/source_e46598d4844bebfb4d70310d", '操作仍未完成，原内容已保留。'))
      setAuthorError(preserveSfProjectMessage(commandError.current, commandError.current.message))
      setCommandRecovery({ ...commandRecovery, token: capturePendingEditFailureV1(error) })
    } finally { authorBusyRef.current = false; setAuthorBusy(false) }
  }
  const submitTargeted = (...args: Parameters<typeof copilot.submitTargetedRequest>) => runAuthorAction(() => copilot.submitTargetedRequest(...args), false)
  const scopeKey = `${project.id}:${project.activeWorldId}:${project.activeWorkId}`
  const currentScopeKey = useRef(scopeKey)
  currentScopeKey.current = scopeKey
  const panelActive = useRef(true)
  useEffect(() => { panelActive.current = true; return () => { panelActive.current = false } }, [])
  const reloadCurrentArcs = async () => {
    if (!panelActive.current || currentScopeKey.current !== scopeKey) return
    await loadAll(loadedScope ?? { projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! })
  }

  useEffect(() => {
    void loadAll({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! })
  }, [project.id, project.activeWorldId, project.activeWorkId, loadAll])

  const activeArc = arcs.find(a => a.id === activeArcId)
  const activeIntentAlignment = activeArc?.id == null
    ? undefined
    : intentAlignmentByArcId[activeArc.id]
  const activeStageInspection = activeArc ? inspectStages(activeArc.stages) : null
  const activeStages = activeStageInspection?.valid ? activeStageInspection.stages : []
  const hasInvalidStages = arcs.some(arc => !inspectStages(arc.stages).valid)
  const initialArcId = initialRecordTarget?.table === 'storyArcs'
    ? initialRecordTarget.recordId
    : null

  useEffect(() => {
    if (initialArcId != null && arcs.some(arc => arc.id === initialArcId)) setActiveArc(initialArcId)
  }, [arcs, initialArcId, setActiveArc])
  useInitialRecordTarget(initialArcId, activeArc?.id === initialArcId)

  // 新建空故事线
  const handleAddArc = async (type: StoryArcType) => {
    await runAuthorAction(async () => {
      const name = type === 'main' ? getSfHelperCopy().text("/source_6c36146b3baf29f2bd75ec30") : getSfHelperCopy().text("/source_a7bb9a4d9dd21ae551b0a740", {p0: `${(arcs.filter(a => a.type === 'sub').length + 1)}`})
      const id = await addArc({
        projectId: project.id!,
        name,
        type,
        stages: '[]',
        description: '',
      }, loadedScope ?? undefined)
      if (panelActive.current && currentScopeKey.current === scopeKey) setActiveArc(id)
    })
  }

  const pendingStoryArcCandidates = copilot.pendingCandidates.filter(candidate => (
    candidate.payload.skillId === 'outline.story-arcs'
  ))
  const hasOtherPendingCandidates = copilot.pendingCandidates.some(candidate => (
    candidate.payload.skillId !== 'outline.story-arcs'
  ))

  // 生成请求统一进入主 Agent 的 outline.story-arcs Skill。
  const handleGenerate = async () => {
    const typeLabel = genType === 'main' ? getSfHelperCopy().text("/source_6c36146b3baf29f2bd75ec30") : getSfHelperCopy().text("/source_363c2703b66e0e415f658af4")
    await runAuthorAction(() => copilot.submitRequest(getSfHelperCopy().text("/source_cf4107823509cca80ef5624e", {p0: `${(typeLabel)}`})), false)
  }

  const handleTransform = async (operation: Exclude<StoryArcOperationV1, 'create'>) => {
    if (activeArc?.id == null) return
    const operationLabel = operation === 'expand'
      ? getSfHelperCopy().text("/source_5c94dd1d60d2ab7586566d1d")
      : operation === 'rewrite'
        ? getSfHelperCopy().text("/source_73f8cb3c7f7222b39a90e4c5")
        : operation === 'polish'
          ? getSfHelperCopy().text("/source_a62e3ad5a91033929c349d25")
          : getSfHelperCopy().text("/source_50c3c1cebcf8519408110978")
    const instruction = getSfHelperCopy().text("/source_eb5ea4f824edecc9a6b37815", {p0: `${(operationLabel)}`, p1: `${(activeArc.type === 'main' ? getSfHelperCopy().text("/source_6c36146b3baf29f2bd75ec30") : getSfHelperCopy().text("/source_363c2703b66e0e415f658af4"))}`, p2: `${(activeArc.name)}`})
    await submitTargeted(instruction, {
      agentId: 'outline',
      skillId: 'outline.story-arcs',
      instruction,
      storyArcMutationRequest: { operation, targetArcId: activeArc.id },
    })
  }

  // PR #60 的阶段事件按钮保留，但执行统一进入已治理的故事线 Skill：
  // 返回候选并由作者采纳，不在组件中直连模型或直接覆盖故事线。
  const generateKeyEvents = async (
    stage: StoryStage,
    allStages: StoryStage[],
    currentKeyEvents: string[]
  ): Promise<void> => {
    if (activeArc?.id == null) return
    const neighborSummary = allStages
      .filter(item => item.id !== stage.id)
      .map(item => item.title)
      .join('、')
    const instruction = [
      getSfHelperCopy().text("/source_fcdaed150ac80a1b58f43ec2", {p0: `${(activeArc.name)}`, p1: `${(stage.title)}`}),
      getSfHelperCopy().text("/source_b4253d52b495b699228065b3", {p0: `${(stage.description || getSfHelperCopy().text("/source_98082683ac9b322db670501b"))}`}),
      currentKeyEvents.length > 0 ? getSfHelperCopy().text("/source_d5edfad770fd511e7f923d24", {p0: `${(currentKeyEvents.join('、'))}`}) : getSfHelperCopy().text("/source_7bc2e9a463344cb08709acbf"),
      neighborSummary ? getSfHelperCopy().text("/source_4e8aca409593eae2b57b92a7", {p0: `${(neighborSummary)}`}) : '',
      getSfHelperCopy().text("/source_85f5848e8c1483ecf72b3d6f", {p0: `${(STORY_ARC_STAGE_EVENT_LIMITS_V1.additionalEvents)}`}),
    ].filter(Boolean).join('\n')
    await submitTargeted(instruction, {
      agentId: 'outline',
      skillId: 'outline.story-arcs',
      instruction,
      storyArcMutationRequest: { operation: 'expand', targetArcId: activeArc.id, stageEvents: { version: 1, kind: 'append', stageId: stage.id } },
    })
  }

  const sortKeyEvents = async (
    stage: StoryStage,
    _allStages: StoryStage[],
    currentKeyEvents: string[]
  ): Promise<void> => {
    if (activeArc?.id == null || currentKeyEvents.length < 2) return
    const instruction = [
      getSfHelperCopy().text("/source_7bbd71021236774cbf53e68c", {p0: `${(activeArc.name)}`, p1: `${(stage.title)}`}),
      getSfHelperCopy().text("/source_619688e82a0078f74a6df325", {p0: `${(currentKeyEvents.map((event, index) => `${index + 1}. ${event}`).join('；'))}`}),
      getSfHelperCopy().text("/source_dc5c7f95b4d2b0fd63c0c271"),
    ].join('\n')
    await submitTargeted(instruction, {
      agentId: 'outline',
      skillId: 'outline.story-arcs',
      instruction,
      storyArcMutationRequest: { operation: 'replan', targetArcId: activeArc.id, stageEvents: { version: 1, kind: 'sort', stageId: stage.id } },
    })
  }

  // 删除故事线
  const handleDeleteArc = async (id: number) => {
    await runAuthorAction(async () => {
    const arc = arcs.find(a => a.id === id)
    if (!arc) return
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_3dfc1072d3d4f3352e44c392",`删除故事线「${sfFeedbackP0}」？`,{p0:sfFeedbackP0}))(`${(arc.name)}`)),
      message: renderSfFeedback(new SfProjectCopyText("/source_2c98065a486d16750109c44e", '此操作不可恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_8b419ccfd7946b7829bd38fb",'删除')),
      tone: 'danger',
    })
    if (!ok) return
    await deleteArc(id, loadedScope ?? undefined)
    })
  }

  return (
    <div className="max-w-4xl">
      <h2 className="text-xl font-bold text-text-primary mb-4"><SfProjectMessage id="/source_d3cf77d0e77da8b22f6258a7" /></h2>
      {authorError && <p role="alert" className="mb-3 rounded border border-error/30 p-3 text-xs text-error">{authorError}</p>}
      {commandRecovery && <div className="mb-3 flex gap-2 text-xs">
        <button disabled={authorBusy} onClick={() => { void resolveCommand(true) }}><SfProjectMessage id="/source_97dfa044f34f5371eb779c9c" /></button>
        <button disabled={authorBusy} onClick={() => { void resolveCommand(false) }}><SfProjectMessage id="/source_93345dca7749e9c4bed9fa2d" /></button>
      </div>}
      {loading && <p role="status"><SfProjectMessage id="/source_718d8c42ffc68bb28d29a470" /></p>}
      {loadError && <div role="alert" className="mb-3 text-xs text-error">{projectUiMessageText(loadError, lang)} <button onClick={() => void runAuthorAction(() => loadAll({ projectId: project.id!, worldId: project.activeWorldId!, workId: project.activeWorkId! }))}><SfProjectMessage4 id="/source_a6b84755c94917ad232aae7b" /></button></div>}
      <fieldset className="contents" disabled={authorBusy || loading || Boolean(loadError) || commandRecovery !== null}>

      {/* 故事线 Tab 切换 */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        {arcs.map(arc => (
          <button
            key={arc.id}
            onClick={() => void runAuthorAction(() => setActiveArc(arc.id!))}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg transition-colors ${
              activeArcId === arc.id
                ? 'bg-accent text-white'
                : 'bg-bg-elevated text-text-secondary hover:text-text-primary'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${arc.type === 'main' ? 'bg-amber-400' : 'bg-blue-400'}`} />
            {arc.name}
            {arc.id != null && intentAlignmentByArcId[arc.id] === 'stale' && (
              <span title={sfProjectCopy.text("/source_f71e2f945dff539dc5354825")}><SfProjectMessage id="/source_6ae71c1320b423f5d736a783" /></span>
            )}
            {arc.id != null && intentAlignmentByArcId[arc.id] === 'source-missing' && (
              <span title={sfProjectCopy.text("/source_eddc0e35a59247b30ec3c396")}><SfProjectMessage4 id="/source_06d999263f08999f161661aa" /></span>
            )}
          </button>
        ))}

        {/* 新增 / AI 生成 */}
        <div className="flex items-center gap-1 ml-2">
          <button
            onClick={() => handleAddArc('main')}
            className="flex items-center gap-1 px-2 py-1.5 text-xs text-text-muted hover:text-accent transition-colors"
            title={sfProjectCopy.text("/source_e192a1e6af91f75d3f859b4c")}
          ><SfProjectMessage id="/source_0e1e4298ab5857e999225fb2" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
          <button
            onClick={() => handleAddArc('sub')}
            className="flex items-center gap-1 px-2 py-1.5 text-xs text-text-muted hover:text-accent transition-colors"
            title={sfProjectCopy.text("/source_813acc67ce3938de2b92e230")}
          ><SfProjectMessage id="/source_be503164a0ce4e6b95a8978a" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
          <div className="w-px h-4 bg-border mx-1" />
          <select
            value={genType}
            onChange={e => setGenType(e.target.value as StoryArcType)}
            className="px-1 py-1 bg-bg-elevated border border-border rounded text-xs text-text-secondary"
          >
            <option value="main"><SfProjectMessage id="/source_088e2a807124dafde71c6064" /></option>
            <option value="sub"><SfProjectMessage id="/source_df679231f44804d871da1a94" /></option>
          </select>
          <button
            onClick={handleGenerate}
            disabled={
              copilot.loading
              || copilot.busy
              || copilot.pendingCandidates.length > 0
              || hasInvalidStages
              || (project.enableMultiWorld === true && worldGroupId == null)
            }
            className="flex items-center gap-1 px-3 py-1.5 text-xs bg-accent text-white rounded-lg hover:bg-accent-hover disabled:opacity-50 transition-colors"
          ><SfProjectMessage id="/source_d928d25c5950aedb37546d20" params={{p0: (copilot.busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />)}} /></button>
          {(['expand', 'rewrite', 'polish', 'replan'] as const).map(operation => (
            <button
              key={operation}
              type="button"
              onClick={() => { void handleTransform(operation) }}
              disabled={
                activeArc?.id == null
                || !activeStageInspection?.valid
                || copilot.loading
                || copilot.busy
                || copilot.pendingCandidates.length > 0
                || (project.enableMultiWorld === true && worldGroupId == null)
              }
              className="px-2 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-accent rounded disabled:opacity-40"
            >
              {operation === 'expand' ? <SfProjectMessage5 id="/source_5c94dd1d60d2ab7586566d1d" /> : operation === 'rewrite' ? <SfProjectMessage3 id="/source_73f8cb3c7f7222b39a90e4c5" /> : operation === 'polish' ? <SfProjectMessage5 id="/source_a62e3ad5a91033929c349d25" /> : <SfProjectMessage2 id="/source_50c3c1cebcf8519408110978" />}
            </button>
          ))}
        </div>
      </div>

      {copilot.error && (
        <p className="mb-4 rounded border border-error/30 bg-error/5 px-3 py-2 text-xs text-error">
          {copilot.error}
        </p>
      )}

      {hasInvalidStages && (
        <p className="mb-4 rounded border border-warning/40 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
          <SfProjectMessage id="/source_aed4e507599b74ffa420be64" /></p>
      )}

      {(activeIntentAlignment === 'stale' || activeIntentAlignment === 'source-missing') && activeArc && (
        <div className="mb-4 rounded border border-warning/40 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
          <p><SfProjectMessage id="/source_8fd56d19d21880511678cf3b" params={{p0: (activeIntentAlignment === 'stale'
              ? getSfHelperCopy().text("/source_a02adf6e56059cbe35278e72")
              : getSfHelperCopy().text("/source_b2b4144e9da288e5fd3d771c"))}} /></p>
          <p className="mt-1 font-mono text-[10px] text-text-muted"><SfProjectMessage id="/source_37299f2dc651263e61a63dae" params={{p0: (activeArc.sourceStoryCoreId ?? getSfHelperCopy().text("/source_9a6dbcd5859149446567fd83")), p1: (' · '), p2: (activeArc.sourceStoryCoreRevision ?? getSfHelperCopy().text("/source_9a6dbcd5859149446567fd83")), p3: (' · '), p4: (activeArc.producerRunId ?? getSfHelperCopy().text("/source_9a6dbcd5859149446567fd83")), p5: (' · '), p6: (activeArc.producerCandidateHash?.slice(0, 12) ?? getSfHelperCopy().text("/source_9a6dbcd5859149446567fd83"))}} /></p>
        </div>
      )}

      {hasOtherPendingCandidates && (
        <p className="mb-4 rounded border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-text-secondary">
          <SfProjectMessage4 id="/source_612827d812bae66772037a4a" /></p>
      )}

      {pendingStoryArcCandidates.map(candidate => (
        <section
          key={candidate.event.id}
          className="mb-4 border border-accent/30 bg-bg-surface p-4 rounded-lg"
        >
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_cc215bed5e28fd7e06cfffea" params={{p0: (candidate.payload.label)}} /></h3>
            <span className="text-[11px] text-text-muted">
              {candidate.payload.contextEvidence
                ? <SfProjectMessage2 id="/source_14cb5e2be6d7f51f4d17ac35" params={{p0: (`${(candidate.payload.contextEvidence.estimatedInputTokens.toLocaleString(lang))}`)}} />
                : <SfProjectMessage2 id="/source_3a17104b79ad4f0145fac067" params={{p0: (`${(candidate.payload.contextSources.length)}`)}} />}
            </span>
          </div>
          <div className={candidate.payload.storyArcMutationRequest?.operation === 'expand'
            || candidate.payload.storyArcMutationRequest?.operation === 'polish'
            || candidate.payload.storyArcMutationRequest?.stageEvents
            ? 'grid gap-3 md:grid-cols-2'
            : ''}>
            {(candidate.payload.storyArcMutationRequest?.operation === 'expand'
              || candidate.payload.storyArcMutationRequest?.operation === 'polish'
              || candidate.payload.storyArcMutationRequest?.stageEvents) && (() => {
              const snapshot = candidate.payload.baseSnapshot as StoryArcCopilotSnapshot
              const original = snapshot.arcs?.find(arc => (
                arc.id === candidate.payload.storyArcMutationRequest?.targetArcId
              ))
              const stageRequest = candidate.payload.storyArcMutationRequest?.stageEvents
              const inspection = original ? inspectStages(original.stages) : null
              const stage = inspection?.valid && stageRequest ? inspection.stages.find(row => row.id === stageRequest.stageId) : undefined
              const frozen = stageRequest ? (stage ? { keyEvents: stage.keyEvents } : undefined) : original ? {
                name: original.name, type: original.type, description: original.description,
                stages: inspection?.valid ? inspection.stages : { error: inspection?.error, originalJson: original.stages },
              } : undefined
              return (
                <label className="grid gap-1 text-[11px] text-text-muted"><SfProjectMessage id="/source_3a9175f8fd9f1da88f4e78ce" params={{p0: (<CTextarea
                    aria-label={sfProjectCopy5.text("/source_e170d2232afaf8f4571bd3da", {p0: (`${(candidate.payload.label)}`)})}
                    value={frozen ? JSON.stringify(frozen, null, 2) : getSfHelperCopy().text("/source_dba0d68ee3951130c500664d")}
                    readOnly
                    className="min-h-72 w-full resize-y font-mono text-xs leading-5"
                  />)}} /></label>
              )
            })()}
            <label className="grid gap-1 text-[11px] text-text-muted">
              {candidate.payload.storyArcMutationRequest?.operation === 'expand'
                || candidate.payload.storyArcMutationRequest?.operation === 'polish'
                || candidate.payload.storyArcMutationRequest?.stageEvents
                ? <SfProjectMessage2 id="/source_473ab60abfef09a453b11018" />
                : ''}
              <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope}
                draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy}
                onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
              <CTextarea
                aria-label={sfProjectCopy5.text("/source_fa2c9e39455d86bb86b8691f", {p0: (`${(candidate.payload.label)}`)})}
                value={candidate.event.content}
                disabled={copilot.busy}
                onChange={event => {
                  void copilot.updateCandidate(candidate.event.id!, event.target.value)
                }}
                className="min-h-72 w-full resize-y font-mono text-xs leading-5"
              />
              </CandidateSaveFeedback>
            </label>
          </div>
          {candidate.payload.storyArcMutationRequest?.stageEvents && <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_b3abadd4afa1d652ee3d75cb" /></p>}
          {candidate.payload.creativeArtifact && (
            <CreativeArtifactSummary
              artifact={candidate.payload.creativeArtifact}
              narrativeBrief={candidate.payload.narrativeBrief}
            />
          )}
          <HarnessEvidencePanel
            contextEvidence={candidate.payload.contextEvidence}
            lifecycle={candidate.lifecycle}
            promptExecutionEvidence={candidate.payload.promptExecutionEvidence}
          />
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              disabled={copilot.busy}
              onClick={() => { void copilot.rejectCandidate(candidate) }}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-text-muted hover:bg-bg-hover hover:text-text-primary rounded disabled:opacity-50"
            ><SfProjectMessage id="/source_8aecea709edc1f4d03a77718" params={{p0: (<Trash2 className="h-3.5 w-3.5" />)}} /></button>
            <button
              type="button"
              disabled={
                copilot.busy
                || (candidate.payload.creativeArtifact != null
                  && !creativeArtifactCanAdoptV1(candidate.payload.creativeArtifact))
              }
              onClick={() => { void copilot.adoptCandidate(candidate) }}
              className="flex items-center gap-1 bg-accent px-3 py-1.5 text-xs text-white hover:opacity-90 rounded disabled:opacity-50"
            >
              {copilot.busy
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Check className="h-3.5 w-3.5" />}
              {candidate.payload.creativeArtifact?.status === 'usable-with-warnings'
                ? <SfProjectMessage3 id="/source_b909b9006669a2ec7e36f385" />
                : <SfProjectMessage5 id="/source_0560781d17d839464789ae80" />}
            </button>
          </div>
        </section>
      ))}

      {/* 故事线编辑 */}
      {activeArc ? (
        <>
          {activeStageInspection && !activeStageInspection.valid ? (
            <StoryStageRecovery
              key={activeArc.id}
              arc={activeArc}
              error={activeStageInspection.error}
              onSave={(stages, original) => updateStages(activeArc.id!, stages, loadedScope ?? undefined, original)}
            />
          ) : <StoryArcEditor
            key={activeArc.id}
            arc={activeArc}
            stages={activeStages}
            targeted={activeArc.id === initialArcId}
            onUpdateArc={(data, expected, confirmation) => confirmation
              ? updateArc(activeArc.id!, data, loadedScope ?? undefined, expected, confirmation)
              : updateArc(activeArc.id!, data, loadedScope ?? undefined, expected)}
            onEditStage={(edit, confirmation) => confirmation
              ? editStage(activeArc.id!, edit, loadedScope ?? undefined, confirmation)
              : editStage(activeArc.id!, edit, loadedScope ?? undefined)}
            onCommand={action => runAuthorAction(action)}
            onDelete={() => handleDeleteArc(activeArc.id!)}
            onGenerateKeyEvents={generateKeyEvents}
            onSortEvents={sortKeyEvents}
            isGeneratingEvents={copilot.busy}
            isSortingEvents={copilot.busy}
          />}
          <StorylineProgressPanel
            projectId={project.id!}
            arcs={arcs}
            copilot={copilot}
            onArcsChanged={reloadCurrentArcs}
            initialRecordTarget={initialRecordTarget?.table === 'storylineProgress'
              || initialRecordTarget?.table === 'storylineCrossings'
              ? initialRecordTarget
              : null}
          />
        </>
      ) : (
        <div className="text-center py-16 text-text-muted">
          <p className="text-sm mb-3"><SfProjectMessage id="/source_be3b58a72c08a693d7f06254" /></p>
          <p className="text-xs"><SfProjectMessage id="/source_a8e68e53a4de6740ede20470" /></p>
        </div>
      )}
      </fieldset>
    </div>
  )
}

/** Keep malformed author data visible and unchanged until an explicit, validated repair. */
function StoryStageRecovery({ arc, error, onSave }: {
  arc: StoryArc
  error: string
  onSave: (stages: StoryStage[], original: string) => Promise<void>
}) {
  const sfProjectCopy2 = useSfProjectCopy()

  const [editing, setEditing] = useState(false)
  const [original, setOriginal] = useState(arc.stages)
  const [draft, setDraft] = useState(arc.stages)
  const [saveError, setSaveError] = useSfProjectMessageState('')
  const [saving, setSaving] = useState(false)
  const save = async () => {
    const result = inspectStages(draft)
    if (!result.valid) {
      setSaveError(result.error)
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      await onSave(result.stages, original)
    } catch (cause) {
      setSaveError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_f8666902b7f23bfecf228703", '保存失败，修复尚未保存。')))
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="rounded-xl border border-warning/40 bg-bg-surface p-4 space-y-3">
      <h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_dd1055e9e164ad318d2b1d0e" params={{p0: (arc.name)}} /></h3>
      <p role="alert" className="text-xs text-text-secondary"><SfProjectMessage id="/source_f022cca7039c9820be972286" params={{p0: (error)}} /></p>
      <p className="text-xs text-text-muted">
        <SfProjectMessage id="/source_bfbf5bf4e1d134151f217ee8" /></p>
      <button type="button" onClick={() => setEditing(!editing)} className="text-xs text-accent">
        {editing ? <SfProjectMessage2 id="/source_ee3a777e459afafc29186152" /> : <SfProjectMessage2 id="/source_7e45e79b7dea6104c9da3d1f" />}
      </button>
      {editing && <>
        <CTextarea
          aria-label={sfProjectCopy2.text("/source_9095e0ee5d71a98639a6ecdd")}
          value={draft}
          disabled={saving}
          onChange={event => setDraft(event.target.value)}
          className="w-full min-h-64 p-2 bg-bg-base border border-border rounded font-mono text-xs text-text-primary"
        />
        {saveError && <p role="alert" className="text-xs text-error">{saveError}</p>}
        <div className="flex gap-3">
          <button type="button" disabled={saving} onClick={() => { void save() }} className="text-xs text-accent disabled:opacity-40">
            {saving ? <SfProjectMessage3 id="/source_996e0560b892f265c2024def" /> : <SfProjectMessage2 id="/source_668d0af318a17c166786f01d" />}
          </button>
          <button type="button" disabled={saving} onClick={() => {
            setOriginal(arc.stages)
            setDraft(arc.stages)
            setSaveError('')
          }} className="text-xs text-text-muted"><SfProjectMessage id="/source_0b4b638b4600b4e849d5d040" /></button>
        </div>
      </>}
    </section>
  )
}

// ── 故事线编辑器 ──

function StoryArcEditor({ arc, stages, targeted, onUpdateArc, onEditStage, onCommand, onDelete, onGenerateKeyEvents, onSortEvents, isGeneratingEvents, isSortingEvents }: {
  arc: NonNullable<ReturnType<typeof useStoryArcStore.getState>['arcs'][0]>
  stages: StoryStage[]
  targeted: boolean
  onUpdateArc: (data: Partial<Pick<StoryArc, 'name' | 'description' | 'type'>>, expected?: Partial<Pick<StoryArc, 'name' | 'description' | 'type'>>, confirmation?: LocalSaveIntentV1) => Promise<void | LocalSaveAckV1>
  onEditStage: (edit: StoryStageEditV1, confirmation?: LocalSaveIntentV1) => Promise<void | LocalSaveAckV1>
  onCommand: (action: () => Promise<void>) => Promise<void>
  onDelete: () => void | Promise<void>
  onGenerateKeyEvents: (stage: StoryStage, allStages: StoryStage[], currentKeyEvents: string[]) => Promise<void>
  onSortEvents: (stage: StoryStage, allStages: StoryStage[], currentKeyEvents: string[]) => Promise<void>
  isGeneratingEvents: boolean
  isSortingEvents: boolean
}) {
  const sfProjectCopy3 = useSfProjectCopy()

  const localSave = useAuthorRecordSavesV1('storyArcs', arc)
  const handleAddStage = () => {
    const newStage: StoryStage = {
      id: nanoid(8),
      title: getSfHelperCopy().text("/source_b8d46a393080760ec91c16f5", {p0: `${(stages.length + 1)}`}),
      description: '',
      keyEvents: [],
    }
    void onCommand(async () => { await onEditStage({ kind: 'add', stage: newStage }) })
  }

  const handleUpdateStage = (idx: number, data: Partial<Omit<StoryStage, 'id'>>, expected?: Partial<Omit<StoryStage, 'id'>>, confirmation?: LocalSaveIntentV1) => {
    return confirmation ? onEditStage({ kind: 'patch', stageId: stages[idx].id, patch: data, expected }, confirmation)
      : onEditStage({ kind: 'patch', stageId: stages[idx].id, patch: data, expected })
  }

  const handleDeleteStage = (idx: number) => {
    void onCommand(async () => { await onEditStage({ kind: 'remove', stageId: stages[idx].id, expected: stages[idx] }) })
  }

  return (
    <div
      {...initialRecordTargetAttributes(targeted, arc.id)}
      className={`space-y-4 rounded-xl ${targeted ? INITIAL_RECORD_TARGET_CLASS : ''}`}
    >
      {/* 故事线基本信息 */}
      <div className="bg-bg-surface border border-border rounded-xl p-4">
        <div className="flex items-center gap-3 mb-3">
          <span className={`w-3 h-3 rounded-full ${arc.type === 'main' ? 'bg-amber-400' : 'bg-blue-400'}`} />
          <AcknowledgedTextField localSave={localSave('name')} input label={sfProjectCopy3.text("/source_733d5dd5c3044ef54f62a45f")} value={arc.name}
            onCommit={(value, expected, confirmation) => confirmation ? onUpdateArc({ name: value }, { name: expected as string }, confirmation) : onUpdateArc({ name: value }, { name: expected as string })}
            className="flex-1 text-lg font-bold bg-transparent text-text-primary border-none focus:outline-none"
          />
          <span className="text-xs px-2 py-0.5 bg-bg-elevated text-text-muted rounded">
            {arc.type === 'main' ? <SfProjectMessage5 id="/source_55e535ba46c8d7ec9d3edd56" /> : <SfProjectMessage5 id="/source_07266d3646791613dfcb268c" />}
          </span>
          <button onClick={onDelete} title={sfProjectCopy3.text("/source_ad2fa94dc3214915cfeeae9a")} className="p-1 text-text-muted hover:text-error transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
        <AcknowledgedTextField localSave={localSave('description')} markdownRead label={sfProjectCopy3.text("/source_a7145cb453b0f1d0ebe7b586")} rows={3} value={arc.description}
          onCommit={(value, expected, confirmation) => confirmation ? onUpdateArc({ description: value }, { description: expected as string }, confirmation) : onUpdateArc({ description: value }, { description: expected as string })}
          placeholder={sfProjectCopy3.text("/source_65233753440ed825b9243a7b")}
          className="w-full h-16 p-2 bg-bg-base border border-border rounded text-sm text-text-secondary resize-y focus:outline-none focus:border-accent"
        />
      </div>

      {/* 时间线可视化 + 阶段列表 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-text-secondary"><SfProjectMessage id="/source_bf2092a06e435758aaa64b05" params={{p0: (stages.length)}} /></h3>
          <button
            onClick={handleAddStage}
            className="flex items-center gap-1 px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded transition-colors"
          ><SfProjectMessage id="/source_cc4eba475b3fb621ce0d1467" params={{p0: (<Plus className="w-3.5 h-3.5" />)}} /></button>
        </div>

        {/* 进度条可视化 */}
        {stages.length > 0 && (
          <div className="flex gap-1 h-2 rounded-full overflow-hidden bg-bg-elevated">
            {stages.map((s, i) => (
              <div
                key={s.id}
                className="flex-1 rounded-full"
                style={{
                  backgroundColor: `hsl(${30 + i * (300 / stages.length)}, 60%, 50%)`,
                }}
                title={s.title}
              />
            ))}
          </div>
        )}

        {/* 阶段编辑卡片 */}
        {stages.map((stage, idx) => (
          <StageCard
            key={stage.id}
            stage={stage}
            index={idx}
            total={stages.length}
            localSave={localSave}
            onUpdate={(data, expected, confirmation) => handleUpdateStage(idx, data, expected, confirmation)}
            onDelete={() => handleDeleteStage(idx)}
            onGenerateKeyEvents={onGenerateKeyEvents}
            onSortEvents={onSortEvents}
            isGeneratingEvents={isGeneratingEvents}
            isSortingEvents={isSortingEvents}
            allStages={stages}
          />
        ))}

        {stages.length === 0 && (
          <div className="text-center py-8 text-text-muted text-sm border border-dashed border-border rounded-lg">
            <SfProjectMessage id="/source_15fc082deae84b9c01de72c0" /></div>
        )}
      </div>
    </div>
  )
}

// ── 单个阶段卡片 ──

function StageCard({ stage, index, total, onUpdate, onDelete, onGenerateKeyEvents, onSortEvents, isGeneratingEvents, isSortingEvents, allStages, localSave }: {
  stage: StoryStage
  index: number
  total: number
  localSave: (field: string, entryId?: string) => LocalSaveContractV1 | undefined
  onUpdate: (data: Partial<Omit<StoryStage, 'id'>>, expected?: Partial<Omit<StoryStage, 'id'>>, confirmation?: LocalSaveIntentV1) => Promise<void | LocalSaveAckV1>
  onDelete: () => void
  onGenerateKeyEvents: (stage: StoryStage, allStages: StoryStage[], currentKeyEvents: string[]) => Promise<void>
  onSortEvents: (stage: StoryStage, allStages: StoryStage[], currentKeyEvents: string[]) => Promise<void>
  isGeneratingEvents: boolean
  isSortingEvents: boolean
  allStages: StoryStage[]
}) {
  const sfProjectCopy7 = useSfProjectCopy4()

  const sfProjectCopy6 = useSfProjectCopy3()

  const sfProjectCopy4 = useSfProjectCopy()

  const [expanded, setExpanded] = useState(false)
  const [newEvent, setNewEvent] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSorting, setIsSorting] = useState(false)
  const [eventError, setEventError] = useSfProjectMessageState('')
  const [eventBusy, setEventBusy] = useState(false)
  const [navigationError, setNavigationError] = useSfProjectMessageState('')
  const eventInputRef = useRef<HTMLInputElement>(null)
  const eventComposingRef = useRef(false)
  const [eventComposing, setEventComposing] = useState(false)
  const retryEvent = useRef<(() => Promise<void>) | null>(null)
  const eventFailure = useRef<PendingEditFailureTokenV1 | undefined>(undefined)
  useBeforeUnload(eventComposing || Boolean(newEvent.trim()) || Boolean(eventError) || eventBusy)
  useEffect(() => registerPendingDraftFlusherV1(() => {
    if (eventError) throw new Error(eventError)
    if (eventComposingRef.current) throw new SfProjectCopyError("/source_a1ea8670fc5f8a0d7b1098a9", '请先完成关键事件的输入法输入。')
    if (eventInputRef.current?.value.trim() || newEvent.trim()) throw new SfProjectCopyError("/source_8e15968f64dac7709912ec19", '请先添加或清空尚未提交的关键事件。')
  }), [eventError, newEvent])
  const eventAction = async (action: () => Promise<void>, flush = true) => {
    if (eventBusy || (flush && eventError)) return
    setEventBusy(true)
    try {
      if (flush) await flushPendingEditsV1()
      else if (eventFailure.current) {
        acknowledgePendingEditFailureV1({ token: eventFailure.current, decision: 'retry-command' })
        eventFailure.current = undefined
      }
      await action(); setEventError(''); retryEvent.current = null
    } catch (error) {
      setEventError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_3d023c5164e96a02364c8b74", '关键事件操作未保存，输入已保留。')))
      retryEvent.current = action
      eventFailure.current = capturePendingEditFailureV1(error)
    } finally { setEventBusy(false) }
  }

  const addEvent = () => {
    if (eventComposingRef.current || eventError) return
    const sent = (eventInputRef.current?.value ?? newEvent).trim()
    if (!sent) return
    void eventAction(async () => {
      await onUpdate({ keyEvents: [...stage.keyEvents, sent] }, { keyEvents: stage.keyEvents })
      setNewEvent(current => current.trim() === sent ? '' : current)
    }, false)
  }

  const removeEvent = (i: number) => {
    void eventAction(async () => { await onUpdate({ keyEvents: stage.keyEvents.filter((_, idx) => idx !== i) }, { keyEvents: stage.keyEvents }) })
  }

  const handleGenerateEvents = async () => {
    setIsGenerating(true)
    try {
      await onGenerateKeyEvents(stage, allStages, stage.keyEvents)
    } catch (error) {
      console.error('[StageCard] 生成关键事件失败:', error)
    } finally {
      setIsGenerating(false)
    }
  }

  const moveEventUp = (i: number) => {
    if (i === 0) return
    const newEvents = [...stage.keyEvents]
    ;[newEvents[i - 1], newEvents[i]] = [newEvents[i], newEvents[i - 1]]
    void eventAction(async () => { await onUpdate({ keyEvents: newEvents }, { keyEvents: stage.keyEvents }) })
  }

  const moveEventDown = (i: number) => {
    if (i === stage.keyEvents.length - 1) return
    const newEvents = [...stage.keyEvents]
    ;[newEvents[i], newEvents[i + 1]] = [newEvents[i + 1], newEvents[i]]
    void eventAction(async () => { await onUpdate({ keyEvents: newEvents }, { keyEvents: stage.keyEvents }) })
  }

  const handleSortEvents = async () => {
    if (stage.keyEvents.length < 2) return
    setIsSorting(true)
    try {
      await onSortEvents(stage, allStages, stage.keyEvents)
    } catch (error) {
      console.error('[StageCard] 排序关键事件失败:', error)
    } finally {
      setIsSorting(false)
    }
  }

  const stageColor = `hsl(${30 + index * (300 / total)}, 60%, 50%)`

  return (
    <div className="bg-bg-surface border border-border rounded-xl overflow-hidden">
      {/* 头部 */}
      <button
        onClick={() => {
          void flushPendingEditsV1().then(() => { setExpanded(!expanded); setNavigationError('') })
            .catch(error => setNavigationError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_d8af79f1be00c05436e952a7", '输入尚未保存，已保留当前阶段。'))))
        }}
        className="w-full flex items-center gap-3 p-3 hover:bg-bg-hover transition-colors"
      >
        <div className="flex items-center gap-2 shrink-0">
          <GripVertical className="w-3.5 h-3.5 text-text-muted/40" />
          <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold"
            style={{ backgroundColor: stageColor }}>
            {index + 1}
          </div>
        </div>
        <div className="flex-1 text-left min-w-0">
          <p className="text-sm font-medium text-text-primary truncate">{stage.title}</p>
          {!expanded && stage.description && (
            <p className="text-xs text-text-muted truncate">{stage.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {stage.turningPoint && (
            <span className="text-[10px] px-1.5 py-0.5 bg-amber-500/15 text-amber-400 rounded"><SfProjectMessage4 id="/source_af39335f1db46b8d4db5afd4" /></span>
          )}
          {stage.keyEvents.length > 0 && (
            <span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_d901b6f6aeba76b18fba2f87" params={{p0: (stage.keyEvents.length)}} /></span>
          )}
          {expanded ? <ChevronDown className="w-4 h-4 text-text-muted" /> : <ChevronRight className="w-4 h-4 text-text-muted" />}
        </div>
      </button>
      {navigationError && <p role="alert" className="px-3 text-xs text-error">{navigationError}</p>}

      {/* 展开编辑 */}
      {expanded && (
        <div className="p-3 pt-0 space-y-3 border-t border-border">
          {/* 标题 */}
          <AcknowledgedTextField localSave={localSave('stages.title', stage.id)} input label={sfProjectCopy4.text("/source_baaabcf6bc508f2762ba8c11")}
            value={stage.title}
            onCommit={(value, expected, confirmation) => confirmation ? onUpdate({ title: value }, { title: expected as string }, confirmation) : onUpdate({ title: value }, { title: expected as string })}
            placeholder={sfProjectCopy4.text("/source_96fed7772558a795cc30c8f1")}
            className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-sm font-medium text-text-primary focus:outline-none focus:border-accent"
          />

          {/* 描述 */}
          <AcknowledgedTextField localSave={localSave('stages.description', stage.id)} markdownRead label={sfProjectCopy4.text("/source_aaec4c9b376281cae598d773")} rows={4}
            value={stage.description}
            onCommit={(value, expected, confirmation) => confirmation ? onUpdate({ description: value }, { description: expected as string }, confirmation) : onUpdate({ description: value }, { description: expected as string })}
            placeholder={sfProjectCopy4.text("/source_524181a3995093bd791c4dbd")}
            className="w-full h-20 p-2 bg-bg-base border border-border rounded text-sm text-text-secondary resize-y focus:outline-none focus:border-accent"
          />

          {/* 转折点 */}
          <div>
            <label className="text-xs text-text-muted mb-1 block"><SfProjectMessage id="/source_6d9e26a00e62aa8e99e481f7" /></label>
            <AcknowledgedTextField localSave={localSave('stages.turningPoint', stage.id)} input label={sfProjectCopy4.text("/source_49b0066859450ba48b6c3f7c")}
              value={stage.turningPoint}
              onCommit={(value, expected, confirmation) => confirmation ? onUpdate({ turningPoint: value }, { turningPoint: expected as string | undefined }, confirmation) : onUpdate({ turningPoint: value || undefined }, { turningPoint: expected as string | undefined })}
              placeholder={sfProjectCopy4.text("/source_be7a77714af0457e91841c6f")}
              className="w-full px-2 py-1.5 bg-bg-base border border-border rounded text-xs text-text-secondary focus:outline-none focus:border-accent"
            />
          </div>

          {/* 关键事件 */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-text-muted block"><SfProjectMessage id="/source_2e928c5bc9de315eae8665a2" params={{p0: (stage.keyEvents.length)}} /></label>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleSortEvents}
                  disabled={isSorting || isSortingEvents || stage.keyEvents.length < 2}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs text-accent bg-accent/10 hover:bg-accent/20 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title={stage.keyEvents.length < 2 ? sfProjectCopy7.text("/source_031b8d382caf086970d83802") : sfProjectCopy7.text("/source_a91fc02aae79892a8658f801")}
                >
                  {isSorting || isSortingEvents ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <ArrowUpDown className="w-3 h-3" />
                  )}
                  {isSorting || isSortingEvents ? <SfProjectMessage2 id="/source_e9c3524d7d2a15d1795d0a8b" /> : <SfProjectMessage2 id="/source_a1ea6dbbb4d4236c2cc16c07" />}
                </button>
                <button
                  onClick={handleGenerateEvents}
                  disabled={isGenerating || isGeneratingEvents || !stage.description?.trim()}
                  className="flex items-center gap-1 px-2 py-0.5 text-xs text-accent bg-accent/10 hover:bg-accent/20 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title={!stage.description?.trim() ? sfProjectCopy7.text("/source_f35e2f5fc9db26c52f325f9b") : sfProjectCopy7.text("/source_a262632af7201e02c51bc3be")}
                >
                  {isGenerating || isGeneratingEvents ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  {isGenerating || isGeneratingEvents ? <SfProjectMessage5 id="/source_c555c221bf2192cd1f035bb8" /> : <SfProjectMessage3 id="/source_5e7fec94442b98cbd70bbdcd" />}
                </button>
              </div>
            </div>
            {!stage.description?.trim() && (
              <p className="text-[10px] text-warning mb-1"><SfProjectMessage id="/source_ecdfcb96083782801d1e23c6" /></p>
            )}
            <div className="space-y-1">
              {stage.keyEvents.map((ev, i) => (
                <div key={i} className="flex items-center gap-1.5 group">
                  <span className="text-[10px] text-text-muted w-4 text-center">{i + 1}</span>
                  <span className="text-xs text-text-secondary flex-1">{ev}</span>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => moveEventUp(i)}
                      disabled={i === 0}
                      className="p-0.5 text-text-muted hover:text-accent disabled:opacity-30 disabled:hover:text-text-muted"
                      title={sfProjectCopy6.text("/source_745bd6895cdf24e0d5d4cf03")}
                    >
                      <ChevronUp className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => moveEventDown(i)}
                      disabled={i === stage.keyEvents.length - 1}
                      className="p-0.5 text-text-muted hover:text-accent disabled:opacity-30 disabled:hover:text-text-muted"
                      title={sfProjectCopy4.text("/source_e75e8b4e5c971227e1676bd7")}
                    >
                      <ChevronDown className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => removeEvent(i)}
                      className="p-0.5 text-text-muted hover:text-error"
                      title={sfProjectCopy6.text("/source_8b419ccfd7946b7829bd38fb")}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="flex gap-1.5">
                {/* CInput owns bubbling IME handlers; capture updates the draft barrier before its buffered onChange. */}
                <CInput
                  ref={eventInputRef}
                  value={newEvent}
                  onChange={e => setNewEvent(e.target.value)}
                  onCompositionStartCapture={() => { eventComposingRef.current = true; setEventComposing(true) }}
                  onCompositionEndCapture={() => { eventComposingRef.current = false; setEventComposing(false) }}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addEvent() } }}
                  placeholder={sfProjectCopy4.text("/source_8dc5942bd2de8c00903308d1")}
                  className="flex-1 px-2 py-1 bg-bg-base border border-border rounded text-xs text-text-primary focus:outline-none focus:border-accent"
                />
                <button onClick={addEvent} disabled={eventBusy || Boolean(eventError) || !newEvent.trim()}
                  className="px-2 py-1 text-xs text-accent hover:bg-accent/10 rounded disabled:opacity-40">
                  <SfProjectMessage3 id="/source_88cb52b5ce4d1aab17a79e23" /></button>
              </div>
            </div>
            {eventError && <div role="alert" className="space-x-2 text-xs text-error">{eventError}<button disabled={eventBusy} onClick={() => { if (retryEvent.current) void eventAction(retryEvent.current, false) }}><SfProjectMessage id="/source_fa660d2969610b6934e6ae72" /></button><button disabled={eventBusy} onClick={() => {
              try {
                if (eventFailure.current) acknowledgePendingEditFailureV1({ token: eventFailure.current, decision: 'abandon-command' })
                eventFailure.current = undefined; setEventError(''); retryEvent.current = null
              } catch (error) { setEventError(preserveSfProjectMessage(error, error instanceof Error ? error.message : new SfProjectCopyText("/source_6715aab8dc1c722349c496f6", '操作未取消，请保留输入后重试。'))) }
            }}><SfProjectMessage id="/source_b16ad530454813d39b8f0c4f" /></button></div>}
          </div>

          {/* 删除按钮 */}
          <div className="flex justify-end pt-1">
            <button onClick={onDelete} className="flex items-center gap-1 px-2 py-1 text-xs text-error/60 hover:text-error transition-colors"><SfProjectMessage id="/source_a1d6efc0cd9660e756e8f84c" params={{p0: (<Trash2 className="w-3 h-3" />)}} /></button>
          </div>
        </div>
      )}
    </div>
  )
}
