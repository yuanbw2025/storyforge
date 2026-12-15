import { useProjectLoadError } from '../../i18n/project-message-state'
import { useProjectMessageState, projectUiMessageParameter } from '../../i18n/project-message-state'
import { getProjectCopy as getSfDialogCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfNestedFeedbackText, captureProjectCopyParameter as captureSfNestedParameter } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfNestedFeedback } from "../../i18n/project-message-state"
import { renderProjectUiMessage as renderSfNativeFailure, preserveProjectUiMessage as preserveSfNativeFailure } from "../../i18n/project-message-state"
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { getLang, type LangCode } from '../../i18n'
import { outlineRequestTranslatorV1 } from '../../i18n/outline-request-source'
import { adoptOutlineReview, freezeOutlineReviewTarget, type OutlineReviewTarget } from '../../lib/outline/review-adoption'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useOutlineStore } from '../../stores/outline'
import { useWorldGroupStore } from '../../stores/world-group'
import { useStoryArcStore } from '../../stores/story-arc'  // 添加导入
import { useAIStream } from '../../hooks/useAIStream'
import { createAISessionKey } from '../../stores/ai-generation-session'
import { prepareOutlineGatewayAssemblyV1 } from '../../lib/outline/gateway-context'
import {
  parseChapterOutlineOutput, parseVolumeOutlineOutput,
  type ParsedVolume, type ParsedChapter,
} from '../../lib/ai/parse-outline-output'
import { useAIConfigStore } from '../../stores/ai-config'
import { getDescendantChapters, getTopLevelVolumes } from '../../lib/outline/selectors'
import { normalizeOutlineNode } from '../../lib/outline/normalize'
import PromptRunPanel from '../shared/PromptRunPanel'
import PanelLayout from '../shared/PanelLayout'
import { CInput } from '../shared/CompositionInput'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import type { Project, StoryStructure } from '../../lib/types'
import { STORY_STRUCTURES } from '../../lib/types/outline'
import OutlineVolumeSidebar from './OutlineVolumeSidebar'
import OutlineVolumeDetail from './OutlineVolumeDetail'
import OutlineGenerationRequestPanel from './OutlineGenerationRequestPanel'
import OutlineGenerationResultPanel from './OutlineGenerationResultPanel'
import ChunkedGenerationPanel from './ChunkedGenerationPanel'
import ChapterReviewDialog from './ChapterReviewDialog'
import { useChunkedGeneration } from './useChunkedGeneration'
import { useOutlineBatchGeneration } from './useOutlineBatchGeneration'
import { useOutlineGenerationController } from './useOutlineGenerationController'
import { useOutlineChapterCountEstimate } from './useOutlineChapterCountEstimate'
import { useOutlineDragScroll } from './useOutlineDragScroll'
import { useOutlineChapterDrag } from './useOutlineChapterDrag'
import { decodeGenerationOperation, type OutlineGenerationRequest } from '../../lib/outline/generation-request'
import { useInitialRecordTarget } from '../shared/initial-record-target'
import type { GenerationMode, ChunkedGenerationConfig } from '../../lib/outline/generation-modes'
import { reviewChapterOutlines, rewriteChapterOutline, toReviewChapters, type ChapterReviewResult, type ChapterReviewIssue, type RewriteResult } from '../../lib/outline/chapter-reviewer'
import { useActiveWork } from '../../hooks/useActiveWork'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'

interface Props {
  project: Project
  onOpenChapter?: (nodeId: number) => void
  onOpenDetailedOutline?: (nodeId: number) => void
  initialNodeId?: number | null
}

export default function OutlinePanel({ project, onOpenChapter, onOpenDetailedOutline, initialNodeId }: Props) {
  const sfProjectCopy = useSfProjectCopy()

  const dialog = useDialog()
  const toast = useToast()
  const activeWork = useActiveWork(project)
  const { nodes, loading, loadError: originalError, loadErrorCause, loadAll, addNode, addNodes, updateNode, deleteNode, deleteNodes, reorderNodes, insertNodeAt, moveNodeToParent } = useOutlineStore()
  const loadError = useProjectLoadError(originalError, loadErrorCause)
  const worldGroups = useWorldGroupStore(s => s.groups)
  const aiConfig = useAIConfigStore(s => s.config)
  const storyArcStore = useStoryArcStore(s => s.buildStoryArcContext)  // 添加 useStoryArcStore 调用
  const [selectedVolId, setSelectedVolId] = useState<number | null>(null)
  const [hint, setHint] = useState('')
  const [parameterValues, setParameterValues] = useState<Record<string, unknown>>({})
  const [systemOverride, setSystemOverride] = useState<string | null>(null)
  const [userOverride, setUserOverride] = useState<string | null>(null)
  const [promptPanelOpen, setPromptPanelOpen] = useState(false)
  const dragScrollRoot = useRef<HTMLDivElement>(null)
  useOutlineDragScroll(dragScrollRoot)
  const { activeChapterDrag, beginChapterDrag, clearActiveChapterDrag, getActiveChapterDrag } = useOutlineChapterDrag()

  // 审校对话框
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false)

  // 采纳预览
  const [previewVolumes, setPreviewVolumes] = useState<ParsedVolume[] | null>(null)
  const [previewChapters, setPreviewChapters] = useState<ParsedChapter[] | null>(null)
  const [previewTargetId, setPreviewTargetId] = useState<number | null>(null)
  const clearGenerationPreview = useCallback(() => {
    setPreviewVolumes(null)
    setPreviewChapters(null)
    setPreviewTargetId(null)
  }, [])

  const ai = useAIStream(createAISessionKey(project.id!, 'outline.generate', `work:${activeWork?.id ?? 'loading'}`))

  useEffect(() => { loadAll(project.id!) }, [project.id, project.activeWorldId, project.activeWorkId, loadAll])

  const normalizedNodes = useMemo(() => nodes.map(normalizeOutlineNode), [nodes])
  const volumes = getTopLevelVolumes(normalizedNodes)
  const selectedVol = volumes.find(v => v.id === selectedVolId) || null
  const initialTargetVolumeId = useMemo(() => {
    if (initialNodeId == null) return null
    const byId = new Map(normalizedNodes.filter(node => node.id != null).map(node => [node.id!, node]))
    let current = byId.get(initialNodeId)
    const seen = new Set<number>()
    while (current?.id != null && !seen.has(current.id)) {
      seen.add(current.id)
      if (current.type === 'volume') return current.id
      current = current.parentId == null ? undefined : byId.get(current.parentId)
    }
    return null
  }, [initialNodeId, normalizedNodes])

  useEffect(() => {
    if (initialTargetVolumeId != null) setSelectedVolId(initialTargetVolumeId)
  }, [initialTargetVolumeId])
  useInitialRecordTarget(
    initialNodeId,
    initialTargetVolumeId != null && selectedVolId === initialTargetVolumeId,
  )

  useOutlineChapterCountEstimate({
    selectedVolumeId: selectedVolId,
    selectedVolumeExists: selectedVol != null,
    targetWordCount: activeWork?.targetWordCount ?? 500_000,
    volumeCount: volumes.length,
    parameterValues,
    setParameterValues,
  })

  const authorScope = activeWork?.id && activeWork.worldId && project.id ? { projectId: project.id, worldId: activeWork.worldId, workId: activeWork.id } : undefined
  const [authorCommandPending, setAuthorCommandPending] = useState(false)
  const [authorCommandError, setAuthorCommandError] = useProjectMessageState('')
  const authorCommandLock = useRef(false)
  const authorCommandWrite = useRef<Promise<void> | null>(null)
  useEffect(() => registerPendingDraftFlusherV1(() => authorCommandWrite.current ?? undefined), [])
  useBeforeUnload(authorCommandPending)
  const runAuthorCommand = async (action: () => Promise<void>) => {
    if (authorCommandLock.current) return
    authorCommandLock.current = true; setAuthorCommandPending(true); setAuthorCommandError('')
    try {
      if (!authorScope) throw new SfProjectCopyError("/source_1ac53011af0ad2dd895396fe", '作品尚未就绪，请读取后再操作大纲。')
      await flushPendingEditsV1()
      const operation = Promise.resolve().then(action)
      authorCommandWrite.current = operation
      await operation
    } catch (cause) {
      const message = cause && typeof cause === 'object' && 'message' in cause && typeof cause.message === 'string' ? cause.message : new SfNestedFeedbackText("/source_166a09a5fdccf2afc3446562", '大纲操作未保存，请重试。')
      setAuthorCommandError(preserveSfNativeFailure(cause, message))
    }
    finally { authorCommandWrite.current = null; authorCommandLock.current = false; setAuthorCommandPending(false) }
  }

  // 自动选中第一个卷
  useEffect(() => {
    if (selectedVolId === null && volumes.length > 0) {
      setSelectedVolId(volumes[0].id!)
    }
  }, [volumes, selectedVolId])

  const handleAddVolume = () => runAuthorCommand(async () => {
    const id = await addNode({
      projectId: project.id!, parentId: null, type: 'volume',
      title: getSfDialogCopy().text("/source_51f7e122448968556b5ccaa4", {p0: `${(volumes.length + 1)}`}), summary: '', order: volumes.length,
    }, authorScope)
    setSelectedVolId(id)
  })

  const handleAddChapter = (parentId?: number) => runAuthorCommand(async () => {
    const pid = parentId ?? selectedVol?.id
    if (!pid) return
    const siblings = nodes.filter(n => n.parentId === pid && n.type === 'chapter')
    await addNode({
      projectId: project.id!, parentId: pid, type: 'chapter',
      title: getSfDialogCopy().text("/source_8cc27bd2d9692135470e00b2", {p0: `${(siblings.length + 1)}`}), summary: '', order: siblings.length,
    }, authorScope)
  })

  const handleInsertChapterAfter = (afterChapterId: number, parentId: number) => runAuthorCommand(async () => {
    const siblingIds = nodes.filter(n => n.parentId === parentId && n.type === 'chapter').sort((a, b) => a.order - b.order).map(n => n.id!)
    const index = siblingIds.indexOf(afterChapterId) + 1
    if (index === 0) throw new SfProjectCopyError("/source_908275f976d27af408e6df50", '原章节已变化，插入未执行。')
    await insertNodeAt({ projectId: project.id!, parentId, type: 'chapter', title: getSfDialogCopy().text("/source_f8cae3f28bd3fd5e8464f977"), summary: '', order: 0 }, siblingIds, index, authorScope)
  })

  const findWorldGroupForParent = (parentId: number | null): number | null => {
    if (parentId == null) return null
    const parent = normalizedNodes.find(node => node.id === parentId)
    if (!parent) return null
    if (parent.type === 'volume') return parent.worldGroupId ?? null
    if (parent.type === 'storyBlock') {
      const volume = normalizedNodes.find(node => node.id === parent.parentId && node.type === 'volume')
      return volume?.worldGroupId ?? null
    }
    return null
  }

  const canMoveChapterToParent = (chapterId: number, targetParentId: number | null): boolean => {
    if (!project.enableMultiWorld) return true
    const chapter = normalizedNodes.find(node => node.id === chapterId && node.type === 'chapter')
    if (!chapter) return false
    return findWorldGroupForParent(chapter.parentId) === findWorldGroupForParent(targetParentId)
  }

  const handleMoveChapter = (chapterId: number, targetParentId: number, index: number) => runAuthorCommand(async () => {
    if (!canMoveChapterToParent(chapterId, targetParentId)) throw new SfProjectCopyError("/source_48f9daf2e5f05ca16439cdf1", '不能把章节拖到其它世界组的卷下。')
    await moveNodeToParent(chapterId, targetParentId, index, authorScope)
  })

  const handleReorderNodes = (ids: number[]) => runAuthorCommand(() => reorderNodes(ids, authorScope))
  const handleAddStructure = (structure: StoryStructure) => runAuthorCommand(async () => {
    if (!selectedVol) return
    const def = STORY_STRUCTURES[structure]
    const currentBlocks = normalizedNodes.filter(node => node.parentId === selectedVol.id && node.type === 'storyBlock')
    const titles = structure === 'custom' ? [getSfDialogCopy().text("/source_0a38aa9349daca5d2b923058")] : def.blocks
    await addNodes(titles.map((title, index) => ({ projectId: project.id!, parentId: selectedVol.id!, type: 'storyBlock' as const, title, summary: '', order: currentBlocks.length + index })), authorScope)
  })

  const generationRunOptions = useMemo(() => ({
    parameterValues: Object.keys(parameterValues).length > 0 ? parameterValues : undefined,
    overrides: (systemOverride != null || userOverride != null) ? {
      systemPrompt: systemOverride ?? undefined,
      userPromptTemplate: userOverride ?? undefined,
    } : undefined,
  }), [parameterValues, systemOverride, userOverride])

  const buildOutlineAssembledContext = useCallback(async (
    request: OutlineGenerationRequest,
    worldGroupId: number | null,
    _outlineNodeId?: number | null,
    priorOutlineCandidateText?: string,
    instructionLocale: LangCode = getLang(),
  ) => {
    const t = outlineRequestTranslatorV1(instructionLocale)
    return await prepareOutlineGatewayAssemblyV1({
      locale: instructionLocale,
      projectId: project.id!,
      worldGroupId,
      request,
      authorRequest: hint.trim() || (request.kind === 'volumes' || request.kind === 'single-volume'
        ? t('defaultVolumeRequest')
        : t('defaultChapterRequest')),
      config: aiConfig,
      priorOutlineCandidateText,
    })
  }, [project.id, aiConfig, hint])

  const generation = useOutlineGenerationController({
    project,
    work: activeWork,
    nodes,
    volumes,
    hint,
    runOptions: generationRunOptions,
    ai,
    assembleContext: buildOutlineAssembledContext,
    openPromptPanel: () => setPromptPanelOpen(true),
    clearPreview: clearGenerationPreview,
    onInfo: message => toast.info({ render: renderSfFeedback(message) }),
    onError: message => toast.error({ render: renderSfFeedback(message) }),
    onOutlineRecovered: () => loadAll(project.id!),
  })

  const chunkedGen = useChunkedGeneration(project)
  const startChunkedGeneration = chunkedGen.start
  const [, setPendingChunkedMode] = useState<{ mode: GenerationMode; config: ChunkedGenerationConfig } | null>(null)

  const handleAIVolumes = () => { void generation.prepare({ kind: 'volumes' }) }
  const handleAIChapters = () => {
    if (selectedVol?.id) void generation.prepare({ kind: 'chapters', volumeId: selectedVol.id })
  }

  const handleChunkedConfirm = async (mode?: GenerationMode, chunkedConfig?: ChunkedGenerationConfig) => {
    // 对于批量生成卷级大纲，直接调用 generation.confirm()
    // 因为不需要选中具体的卷
    if (!selectedVol?.id) {
      void generation.confirm(mode, chunkedConfig)
      return
    }

    if (mode === 'chunked' && chunkedConfig) {
      generation.cancel()
      setPendingChunkedMode({ mode, config: chunkedConfig })
      const assembled = await buildOutlineAssembledContext(
        { kind: 'chapters', volumeId: selectedVol.id },
        selectedVol.worldGroupId ?? null,
        selectedVol.id,
      )
      const targetChapters = Number(parameterValues.chaptersPerVolume) || 20
      const storyArcContext = storyArcStore()  // 获取故事线上下文
      await startChunkedGeneration({
        project,
        volumeId: selectedVol.id,
        volumeTitle: selectedVol.title,
        volumeSummary: selectedVol.summary,
        totalChapters: targetChapters,
        config: { ...chunkedConfig, wordsPerChapter: Number(parameterValues.wordsPerChapter) || 3000 },
        authorHint: [hint, systemOverride, userOverride].filter(Boolean).join('\n\n'),
        assembled,
        storyArcContext: storyArcContext || undefined,  // 传入故事线上下文
        onInfo: message => toast.info({ render: renderSfFeedback(message) }),
        onError: message => toast.error({ render: renderSfFeedback(message) }),
      })
      setPendingChunkedMode(null)
    } else {
      void generation.confirm(mode, chunkedConfig)
    }
  }

  useBeforeUnload(generation.isFinalizing)

  const handleApplyChunkedResult = async () => {
    if (!chunkedGen.result) return
    try {
      await flushPendingEditsV1()
      await chunkedGen.adopt()
      await loadAll(project.id!)
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_3cc79eca2e93345c821ade4a",'精细章纲已采纳并保存'))})
    } catch (error) { toast.error(error instanceof Error ? ((sfNativeCause)=>{const sfNativeOriginal=sfNativeCause.message;const sfNativeRetained=preserveSfNativeFailure(sfNativeCause,sfNativeOriginal);return sfNativeRetained===sfNativeOriginal?sfNativeOriginal:{render:renderSfNativeFailure(sfNativeRetained)}})(error) : ((sfNativeString,sfNativeCause2)=>{const sfNativeOriginal2=sfNativeString(sfNativeCause2);const sfNativeRetained2=preserveSfNativeFailure(sfNativeCause2,sfNativeOriginal2,"string");return sfNativeRetained2===sfNativeOriginal2?sfNativeOriginal2:{render:renderSfNativeFailure(sfNativeRetained2)}})(String,error)) }
  }

  // ── 采纳预览 + 确认 ──

  const [restructuring, setRestructuring] = useState(false)
  const handlePreviewAccept = async (text: string) => {
    setRestructuring(true)
    try {
      if (generation.moduleKey === 'outline.volume') {
        const parsed = parseVolumeOutlineOutput(text, generation.parserLocale)
        if (parsed.length === 0) {
          toast.error({render:renderSfFeedback(new SfFeedbackText("/source_a316c3cbbf5093161e55f5f6",'未能从 AI 输出中解析出卷级大纲，请检查输出内容或重试。'))})
          return
        }
        const operation = decodeGenerationOperation(ai.operation)
        if (operation?.kind === 'single-volume') {
          setPreviewTargetId(operation.volumeId)
          setPreviewVolumes(parsed.slice(0, 1))
        } else {
          setPreviewTargetId(null)
          setPreviewVolumes(parsed)
        }
      } else {
        const parsed = parseChapterOutlineOutput(text, generation.parserLocale)
        if (parsed.length === 0) {
          toast.error({render:renderSfFeedback(new SfFeedbackText("/source_b68ab486451b476f32cb4cf5",'未能从 AI 输出中解析出章节大纲，请检查输出内容或重试。'))})
          return
        }
        const operation = decodeGenerationOperation(ai.operation)
        if (operation?.kind === 'single-chapter') {
          setPreviewTargetId(operation.chapterId)
          setPreviewChapters(parsed.slice(0, 1))
        } else {
          setPreviewTargetId(null)
          setPreviewChapters(parsed)
        }
      }
    } finally {
      setRestructuring(false)
    }
  }

  const handleConfirmVolumes = async () => {
    if (!previewVolumes) return
    if (!generation.canAdopt) {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_189c8754b8777ae21c697112",'当前结果缺少可验证的 durable 候选，不能写入正式大纲。'))})
      return
    }
    const targetId = previewTargetId
    const existingCount = volumes.length
    const intent = targetId != null ? {
      version: 1 as const,
      kind: 'single-volume' as const,
      targetId,
      summary: previewVolumes[0]?.summary ?? '',
      baseSummary: volumes.find(volume => volume.id === targetId)?.summary ?? '',
    } : {
      version: 1 as const,
      kind: 'volumes' as const,
      items: previewVolumes,
      startingOrder: existingCount,
      baseExistingTitles: volumes.map(volume => volume.title),
    }
    let completion: Awaited<ReturnType<typeof generation.adoptCandidate>>
    try {
      completion = await generation.adoptCandidate(intent)
    } catch (error) {
      const message = error instanceof Error ? projectUiMessageParameter(error, error.message) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20", '未知错误')
      toast.error({render:renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_1d6d01c00963b284d935dce6",`卷纲采纳未完成：${sfFeedbackP0}。系统会保留 durable 运行以供刷新恢复。`,{p0:sfFeedbackP0}))(captureSfNestedParameter(message)))})
      return
    }
    ai.reset()
    await loadAll(project.id!)
    setPreviewVolumes(null)
    setPreviewTargetId(null)
    if (targetId != null) {
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_2af17763325e725cccd0e107",'本卷卷纲已写入并完成终态验证。'))})
      return
    }
    const evidence = completion.evidence as {
      result?: { writtenCount?: number; firstId?: number | null; skippedReasons?: string[] }
    }
    const result = evidence.result ?? {}
    if (result.firstId) setSelectedVolId(result.firstId)
    // FB-10:不再静默——全跳过/部分跳过都明确告知用户原因
    if ((result.writtenCount ?? 0) === 0) {
      toast.error({render:renderSfNestedFeedback(((sfNestedP0)=>new SfNestedFeedbackText("/source_d45d28c163ced6a213db4364",`未写入任何卷。原因：${sfNestedP0}。`,{p0:sfNestedP0}))(((sfNestedValue)=>sfNestedValue?captureSfNestedParameter(sfNestedValue):new SfNestedFeedbackText("/source_8251f9fa187925d7f6f27572",`与已有卷标题重复`))(result.skippedReasons?.join('；'))))})
    } else if ((result.writtenCount ?? 0) < previewVolumes.length) {
      toast.info({render:renderSfNestedFeedback(((sfNestedP02,sfNestedP1,sfNestedP2)=>new SfNestedFeedbackText("/source_4ddea29e68a5cfb7c7838f0b",`已写入 ${sfNestedP02} 个卷，另有 ${sfNestedP1} 个被跳过（${sfNestedP2}）。`,{p0:sfNestedP02,p1:sfNestedP1,p2:sfNestedP2}))(((sfNestedValue2)=>sfNestedValue2!==null&&sfNestedValue2!==undefined?captureSfNestedParameter(sfNestedValue2):captureSfNestedParameter(0))(result.writtenCount),captureSfNestedParameter(previewVolumes.length - (result.writtenCount ?? 0)),((sfNestedValue3)=>sfNestedValue3?captureSfNestedParameter(sfNestedValue3):new SfNestedFeedbackText("/source_47328a69ef7de748cb936975",`标题重复`))(result.skippedReasons?.join('；'))))})
    } else {
      toast.success({render:renderSfFeedback(((sfFeedbackP02)=>new SfFeedbackText("/source_21bc361d6d48522acf59931c",`已写入 ${sfFeedbackP02} 个卷并完成终态验证。`,{p0:sfFeedbackP02}))(`${(result.writtenCount ?? previewVolumes.length)}`))})
    }
  }

  const handleConfirmChapters = async () => {
    if (!previewChapters) return
    if (!generation.canAdopt) {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_189c8754b8777ae21c697112",'当前结果缺少可验证的 durable 候选，不能写入正式大纲。'))})
      return
    }
    const targetId = previewTargetId
    const operation = decodeGenerationOperation(ai.operation)
    const destinationVolume = targetId == null
      ? operation?.kind === 'chapters'
        ? volumes.find(volume => volume.id === operation.volumeId) ?? null
        : selectedVol
      : null
    if (targetId == null && !destinationVolume) {
      await generation.failAdoption(getSfDialogCopy().text("/source_ca58173c0b9fb02cdf6f1b9a"))
      return
    }
    const existingChapters = destinationVolume
      ? nodes.filter(node => node.parentId === destinationVolume.id && node.type === 'chapter')
      : []
    const intent = targetId != null ? {
      version: 1 as const,
      kind: 'single-chapter' as const,
      targetId,
      summary: previewChapters[0]?.summary ?? '',
      baseSummary: nodes.find(node => node.id === targetId)?.summary ?? '',
    } : {
      version: 1 as const,
      kind: 'chapters' as const,
      destinationVolumeId: destinationVolume!.id!,
      items: previewChapters,
      startingOrder: existingChapters.length,
      baseExistingTitles: existingChapters.map(chapter => chapter.title),
    }
    let completion: Awaited<ReturnType<typeof generation.adoptCandidate>>
    try {
      completion = await generation.adoptCandidate(intent)
    } catch (error) {
      const message = error instanceof Error ? projectUiMessageParameter(error, error.message) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20", '未知错误')
      toast.error({render:renderSfFeedback(((sfFeedbackP03)=>new SfFeedbackText("/source_a29a4174ec76a2a8568ebb48",`章纲采纳未完成：${sfFeedbackP03}。系统会保留 durable 运行以供刷新恢复。`,{p0:sfFeedbackP03}))(captureSfNestedParameter(message)))})
      return
    }
    ai.reset()
    await loadAll(project.id!)
    setPreviewChapters(null)
    setPreviewTargetId(null)
    if (targetId != null) {
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_3bee7c29f7fd995a9c78831d",'本章章纲已写入并完成终态验证。'))})
      return
    }
    const evidence = completion.evidence as {
      result?: { writtenCount?: number; skippedReasons?: string[] }
    }
    const result = evidence.result ?? {}
    if ((result.writtenCount ?? 0) < previewChapters.length) {
      toast.info({render:renderSfNestedFeedback(((sfNestedP03,sfNestedP12,sfNestedP22)=>new SfNestedFeedbackText("/source_23374e45415a2aa8cce006e2",`已写入 ${sfNestedP03} 章，另有 ${sfNestedP12} 章被跳过（${sfNestedP22}）。`,{p0:sfNestedP03,p1:sfNestedP12,p2:sfNestedP22}))(((sfNestedValue4)=>sfNestedValue4!==null&&sfNestedValue4!==undefined?captureSfNestedParameter(sfNestedValue4):captureSfNestedParameter(0))(result.writtenCount),captureSfNestedParameter(previewChapters.length - (result.writtenCount ?? 0)),((sfNestedValue5)=>sfNestedValue5?captureSfNestedParameter(sfNestedValue5):new SfNestedFeedbackText("/source_47328a69ef7de748cb936975",`标题重复`))(result.skippedReasons?.join('；'))))})
    } else {
      toast.success({render:renderSfFeedback(((sfFeedbackP04)=>new SfFeedbackText("/source_aad6272768afc7bc9dce8fb7",`已写入 ${sfFeedbackP04} 章并完成终态验证。`,{p0:sfFeedbackP04}))(`${(result.writtenCount ?? previewChapters.length)}`))})
    }
  }

  const handleDeleteOutlineNode = (id: number) => runAuthorCommand(async () => {
    const node = nodes.find(row => row.id === id)
    if (!node) throw new SfProjectCopyError("/source_ec577c45eb52ed7db986d9f4", '原大纲已变化，请重新读取后删除。')
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP05)=>new SfFeedbackText("/source_92a2f87f4d7616f1d5ea6765",`删除「${sfFeedbackP05}」及其子项？`,{p0:sfFeedbackP05}))(`${(node.title)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_be7fa6967970a89d2aec4215",'将同时删除其下章纲、细纲和正文，此操作不可恢复。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_8b419ccfd7946b7829bd38fb",'删除')), tone: 'danger',
    })
    if (!ok) return
    await deleteNode(id, authorScope)
    if (selectedVolId === id) setSelectedVolId(null)
  })
  const handleDeleteSelectedVolume = () => selectedVol?.id ? handleDeleteOutlineNode(selectedVol.id) : Promise.resolve()

  const handleClearChapters = () => runAuthorCommand(async () => {
    if (!selectedVol?.id) return
    const chaptersToDelete = getDescendantChapters(nodes, selectedVol.id)
    if (chaptersToDelete.length === 0) { toast.info({render:renderSfFeedback(new SfFeedbackText("/source_a17a8ef9e3edec7d661acbbf",'当前卷没有章节可清空'))}); return }
    const ok = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP06,sfFeedbackP1)=>new SfFeedbackText("/source_7f329260eb3f6fb6e29f9ca6",`清空「${sfFeedbackP06}」的所有 ${sfFeedbackP1} 章？`,{p0:sfFeedbackP06,p1:sfFeedbackP1}))(`${(selectedVol.title)}`,`${(chaptersToDelete.length)}`)),
      message: renderSfFeedback(new SfFeedbackText("/source_d9e82d5b529a83d077dc417a",'将删除本卷和故事块下的全部章节、细纲和正文，保留卷及故事块结构。此操作不可恢复。')),
      confirmText: () => getSfDialogCopy().text('/source_90ab1d50464dd61089765332'), tone: 'danger',
    })
    if (!ok) return
    await deleteNodes(chaptersToDelete.map(chapter => chapter.id!), authorScope)
    toast.success({render:renderSfFeedback(((sfFeedbackP07)=>new SfFeedbackText("/source_7c71e1ee3ac1f8a04ec453df",`已清空 ${sfFeedbackP07} 章`,{p0:sfFeedbackP07}))(`${(chaptersToDelete.length)}`))})
  })

  // 审校相关
  const volumeChapters = useMemo(() => {
    if (!selectedVol) return []
    return getDescendantChapters(nodes, selectedVol.id!)
  }, [nodes, selectedVol])

  const reviewSnapshot = useRef<typeof volumeChapters>([])
  const reviewContext = useRef<{ text: string; locale: LangCode; volumeId: number; worldGroupId: number | null } | null>(null)
  const handleReviewChapters = async (userQuestion?: string): Promise<ChapterReviewResult> => {
    if (!selectedVol || volumeChapters.length === 0) {
      return { issues: [], summary: getSfDialogCopy().text("/source_2bbe5931fbb166b58a6e3a08") }
    }
    await flushPendingEditsV1()
    await loadAll(project.id!)
    reviewSnapshot.current = useOutlineStore.getState().nodes.filter(node => node.parentId === selectedVol.id && node.type === 'chapter').sort((a, b) => a.order - b.order).map(node => ({ ...node }))
    const locale = getLang()
    const reviewChapters = toReviewChapters(reviewSnapshot.current, locale)

    // 获取设定上下文用于检查设定一致性
    const contextResult = await buildOutlineAssembledContext(
      { kind: 'chapters', volumeId: selectedVol.id! },
      selectedVol.worldGroupId ?? null,
      selectedVol.id, undefined, locale,
    )
    reviewContext.current = { text: contextResult.text, locale, volumeId: selectedVol.id!, worldGroupId: selectedVol.worldGroupId ?? null }
    return reviewChapterOutlines(reviewChapters, userQuestion, contextResult.text, undefined, locale)
  }

  const handleRewriteIssue = async (issue: ChapterReviewIssue, customSuggestion?: string): Promise<RewriteResult> => {
    const target = reviewSnapshot.current[issue.affectedChapters[0]]
    if (!target) throw new SfProjectCopyError("/source_1e12f6d06a18f9b23fe6006e", '审校目标已失效，请重新诊断。')
    const frozenTarget = await freezeOutlineReviewTarget(target)
    const locale = getLang()
    const reviewChapters = toReviewChapters(reviewSnapshot.current, locale)
    if (reviewContext.current == null) throw new SfProjectCopyError("/source_87b18041b757c69ffefdc824", '审校上下文已失效，请重新诊断。')
    const context = reviewContext.current
    const text = context.locale === locale ? context.text : (await buildOutlineAssembledContext(
      { kind: 'chapters', volumeId: context.volumeId }, context.worldGroupId, context.volumeId, undefined, locale,
    )).text
    const result = await rewriteChapterOutline(reviewChapters, issue, text, customSuggestion, undefined, locale)
    return { ...result, target: frozenTarget }
  }

  const handleApplyRewrite = async (_chapterIndex: number, newSummary: string, target?: OutlineReviewTarget) => {
    if (!target) throw new SfProjectCopyError("/source_552575e62c0bd83ae487d508", '缺少审校目标证据，请重新生成候选。')
    await flushPendingEditsV1()
    await adoptOutlineReview(target, project.id!, newSummary)
    await loadAll(project.id!)
    toast.success({render:renderSfFeedback(new SfFeedbackText("/source_18e687fc25360727bcc764f6",'章纲修改已保存'))})
  }

  const batch = useOutlineBatchGeneration({
    project,
    work: activeWork,
    multiWorldEnabled: Boolean(project.enableMultiWorld),
    volumes,
    nodes,
    hint,
    runOptions: generationRunOptions,
    assembleContext: buildOutlineAssembledContext,
    reloadOutline: () => loadAll(project.id!),
    onInfo: message => toast.info({ render: renderSfFeedback(message) }),
    onError: message => toast.error({ render: renderSfFeedback(message) }),
  })

  // ── 侧栏：卷列表 ──

  const sidebarContent = (
    <OutlineVolumeSidebar
      volumes={volumes}
      nodes={normalizedNodes}
      selectedVolumeId={selectedVolId}
      initialTargetNodeId={initialNodeId}
      multiWorldEnabled={Boolean(project.enableMultiWorld)}
      worldGroups={worldGroups}
      aiStreaming={ai.isStreaming}
      batchRunning={batch.running}
      batchConfirming={batch.confirming}
      batchProgress={batch.progress}
      batchResult={batch.result}
      activeChapterDrag={activeChapterDrag}
      getActiveChapterDrag={getActiveChapterDrag}
      onClearActiveChapterDrag={clearActiveChapterDrag}
      onSelectVolume={id => { void flushPendingEditsV1().then(() => setSelectedVolId(id)).catch(cause => toast.error(cause instanceof Error ? ((sfNativeCause3)=>{const sfNativeOriginal3=sfNativeCause3.message;const sfNativeRetained3=preserveSfNativeFailure(sfNativeCause3,sfNativeOriginal3);return sfNativeRetained3===sfNativeOriginal3?sfNativeOriginal3:{render:renderSfNativeFailure(sfNativeRetained3)}})(cause) : {render:renderSfFeedback(new SfFeedbackText("/source_8227924716df94c7eb91c4f7",'保存未完成，已保留当前大纲。'))})) }}
      onAddVolume={() => { void handleAddVolume() }}
      onGenerateVolumes={handleAIVolumes}
      onGenerateAllChapters={() => { void batch.generate() }}
      onCancelBatch={batch.cancel}
      onConfirmBatch={() => { void batch.confirm() }}
      onDismissBatch={batch.dismiss}
      onReorderVolumes={ids => { void handleReorderNodes(ids) }}
      onMoveChapter={handleMoveChapter}
    />
  )

  // ── 右侧编辑区 ──

  if (loadError) return <div role="alert" className="p-4 text-error"><SfProjectMessage id="/source_5c860085de45c16941c70529" params={{p0: (loadError), p1: (<button type="button" onClick={() => { void loadAll(project.id!) }} className="ml-2 underline"><SfProjectMessage id="/source_b2c1ebc60c330e4a646b827c" /></button>)}} /></div>
  if (loading && nodes.length === 0) return <div role="status" className="p-4 text-text-muted"><SfProjectMessage id="/source_2e1033e7a73edc388f1defad" /></div>

  return (
    <div ref={dragScrollRoot} className="h-full min-h-0" data-testid="outline-drag-scroll" aria-busy={authorCommandPending} onDragStartCapture={event => { if (authorCommandPending) event.preventDefault() }}>
    {authorCommandError && <div role="alert" className="mb-2 p-2 text-sm text-error border border-error/30 rounded"><SfProjectMessage id="/source_0e41766930d208be9ae99bb0" params={{p0: (authorCommandError)}} /></div>}
    <fieldset className="contents" disabled={authorCommandPending}>
    <PanelLayout
      project={project}
      layoutKind="outline"
      mobileStack
      sidebar={sidebarContent}
      sidebarTitle={sfProjectCopy.text("/source_39b3c994bf5172650366548c")}
      defaultWidth={220}
      minWidth={160}
      maxWidth={360}
      className="h-[calc(100vh-8rem)]"
    >
      <div className="p-4 space-y-4">
        {/* 调参 + 提示 */}
        <CInput value={hint} onChange={e => setHint(e.target.value)} placeholder={sfProjectCopy.text("/source_1f5925344fb6d13f2eba01b6")}
          className="w-full px-3 py-2 bg-bg-surface border border-border rounded-md text-text-primary text-sm focus:outline-none focus:border-accent" />

        <PromptRunPanel
          moduleKey={generation.moduleKey}
          parameterValues={parameterValues}
          onParamChange={setParameterValues}
          systemOverride={systemOverride}
          onSystemOverrideChange={setSystemOverride}
          userOverride={userOverride}
          onUserOverrideChange={setUserOverride}
          open={promptPanelOpen}
          onOpenChange={setPromptPanelOpen}
        />

        {generation.pendingRequest && !chunkedGen.session && !chunkedGen.isRunning && (
          <OutlineGenerationRequestPanel
            request={generation.pendingRequest}
            preparedContext={generation.preparedContext}
            loading={generation.contextLoading}
            error={generation.contextError}
            messages={generation.preparedNode?.messages}
            transparentMode={generation.transparentMode}
            promptReviewOpen={generation.promptReviewOpen}
            onTransparentModeChange={generation.setTransparentMode}
            onClosePromptReview={generation.closePromptReview}
            onConfirmMessages={messages => { void generation.confirmMessages(messages) }}
            onRetry={() => { void generation.prepare(generation.pendingRequest!) }}
            onCancel={generation.cancel}
            onConfirm={(mode, chunkedConfig) => { void handleChunkedConfirm(mode, chunkedConfig) }}
          />
        )}

        {chunkedGen.error && <p role="alert" className="mb-3 text-sm text-warning">{chunkedGen.error}</p>}
        {chunkedGen.session && !chunkedGen.isRunning && <div className="mb-3 rounded-lg border border-border p-3 text-sm">
          <p><SfProjectMessage id="/source_783969a8cac88a2c7568acdb" params={{p0: (chunkedGen.session.volumeTitle), p1: (chunkedGen.session.blocks.length), p2: (chunkedGen.session.config.blockCount)}} /></p>
          {['direction', 'chapters'].includes(chunkedGen.session.phase) && <p><SfProjectMessage id="/source_ca8808e609a72f0627665fb3" /></p>}
          <div className="mt-2 flex gap-3">
            {chunkedGen.session.phase !== 'completed' && <button className="lf-action" onClick={() => void chunkedGen.resume()}>{['direction', 'chapters'].includes(chunkedGen.session.phase) ? <SfProjectMessage2 id="/source_55dd3381fc9c21bad073ec01" /> : <SfProjectMessage2 id="/source_306c842726ec5a55166a4d4b" />}</button>}
            <button className="lf-action" onClick={() => void chunkedGen.dismiss()}><SfProjectMessage id="/source_b79f553da737d68403e13571" /></button>
          </div>
        </div>}
        {(chunkedGen.isRunning || chunkedGen.result) && (
          <ChunkedGenerationPanel
            progress={chunkedGen.progress}
            result={chunkedGen.result}
            isRunning={chunkedGen.isRunning}
            isRegenerating={chunkedGen.isRegenerating}
            favorites={chunkedGen.favorites}
            onSelectChoice={(choiceId) => { void chunkedGen.selectChoice(choiceId) }}
            onRegenerate={() => { void chunkedGen.regenerateChoice() }}
            onToggleFavorite={(choiceId) => { void chunkedGen.toggleFavorite(choiceId) }}
            onCancel={() => { if (chunkedGen.isRunning) chunkedGen.cancel(); else void chunkedGen.dismiss() }}
            onApplyResult={() => { void handleApplyChunkedResult() }}
          />
        )}

        <OutlineGenerationResultPanel
          isFinalizing={generation.isFinalizing}
          output={ai.output}
          isStreaming={ai.isStreaming}
          error={ai.error || generation.executionError || null}
          tokenUsage={ai.tokenUsage}
          moduleKey={generation.moduleKey}
          restructuring={restructuring}
          previewVolumes={previewVolumes}
          previewChapters={previewChapters}
          previewTargetId={previewTargetId}
          selectedVolumeTitle={selectedVol?.title}
          onStop={ai.stop}
          onAccept={handlePreviewAccept}
          onRetry={() => { void generation.retry() }}
          onDismiss={() => { void generation.dismissCandidate() }}
          onConfirmVolumes={handleConfirmVolumes}
          onConfirmChapters={handleConfirmChapters}
          onCancelPreview={clearGenerationPreview}
          canAdopt={generation.canAdopt}
          adoptionRecoveryRequired={generation.adoptionRecoveryRequired}
        />

        <OutlineVolumeDetail key={selectedVolId ?? 'empty'}
          volume={selectedVol}
          nodes={normalizedNodes}
          initialTargetNodeId={initialNodeId}
          multiWorldEnabled={Boolean(project.enableMultiWorld)}
          worldGroups={worldGroups}
          aiStreaming={ai.isStreaming}
          activeChapterDrag={activeChapterDrag}
          getActiveChapterDrag={getActiveChapterDrag}
          onChapterDragStart={beginChapterDrag}
          onChapterDragEnd={clearActiveChapterDrag}
          onUpdateNode={(id, patch, options) => updateNode(id, patch, { ...options, scope: activeWork?.id && activeWork.worldId && project.id ? { projectId: project.id, worldId: activeWork.worldId, workId: activeWork.id } : undefined })}
          onDeleteNode={id => { void handleDeleteOutlineNode(id) }}
          onGenerateVolume={volumeId => { void generation.prepare({ kind: 'single-volume', volumeId }) }}
          onGenerateAllChapters={handleAIChapters}
          onAddChapter={parentId => { void handleAddChapter(parentId) }}
          onDeleteVolume={() => { void handleDeleteSelectedVolume() }}
          onAddStructure={structure => { void handleAddStructure(structure) }}
          onInsertChapterAfter={(chapterId, parentId) => { void handleInsertChapterAfter(chapterId, parentId) }}
          onGenerateChapter={chapterId => { void generation.prepare({ kind: 'single-chapter', chapterId }) }}
          onOpenChapter={onOpenChapter}
          onOpenDetailedOutline={onOpenDetailedOutline}
          onReorderNodes={orderedIds => { void handleReorderNodes(orderedIds) }}
          onMoveChapter={handleMoveChapter}
          onReviewChapters={() => setReviewDialogOpen(true)}
          onClearChapters={() => { void handleClearChapters() }}
        />

        <ChapterReviewDialog
          open={reviewDialogOpen}
          onClose={() => setReviewDialogOpen(false)}
          chapters={volumeChapters.map((ch, idx) => ({ index: idx, title: ch.title || getSfDialogCopy().text("/source_8cc27bd2d9692135470e00b2", {p0: `${(idx + 1)}`}) }))}
          onApplyRewrite={handleApplyRewrite}
          onReview={handleReviewChapters}
          onRewrite={handleRewriteIssue}
        />
      </div>
    </PanelLayout>
    </fieldset>
    </div>
  )
}
