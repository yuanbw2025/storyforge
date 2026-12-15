import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { projectUiMessageParameter as sfTaggedFailureParameter } from "../../i18n/project-message-state"
import { ProjectCopyText as SfNestedFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfNestedFeedback, projectUiMessageParameter as sfNestedErrorParameter } from "../../i18n/project-message-state"
import { renderProjectUiMessage as renderSfNativeFailure, preserveProjectUiMessage as preserveSfNativeFailure } from "../../i18n/project-message-state"
import { ProjectCopyText as SfFeedbackText, projectCopyParts } from "../../i18n/project-copy-value"
import { useTranslation } from '../../i18n'
import { useProjectCopy } from '../../i18n/project-copy-react'
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { liveQuery } from 'dexie'
import { createWorkspace } from '../../lib/workspace/create-workspace'
import { prepareOriginalNovelImportV1 } from '../../lib/import/novel-original-import'
import { readPastedImportTextV1 } from '../../lib/import/pasted-text-source'
import { appendOriginalNovelToWorkV1 } from '../../stores/original-novel-import'
import { readOwnedImportOriginalV1 } from '../../lib/import/original-file'
import { saveFile } from '../../lib/platform/save-file'
import { quickHash } from '../../lib/import/chunker'
import { planNewDocumentImportV1, planNewBlobDocumentImportV1 } from '../../lib/import/document-import-plan'
import { recoverFrozenImportSourceV1, registerBlobImportSourceV1, verifyBlobImportSourceV1 } from '../../lib/import/frozen-source-recovery'
import {
  runSession, pausePipeline, cancelPipeline, isPipelineRunning, cancelPausedDocumentImportV1,
  readPendingDocumentImportV1, runPublishedReferenceAnalysisV1,
  registerChunkTexts, hasChunkTexts, clearChunkTexts,
  applyReferenceFromSession, applyProjectFromSession,
} from '../../lib/import/pipeline'
import { confirmDocumentImportChunkV1 } from '../../lib/import/document-parse-adoption'
import type { UnifiedParseResult, ReferenceAnalysisDepth } from '../../lib/types'
import { archiveNonTextImportSourceV1, hashImportChunkTextV1, hasFrozenImportIdentityV1, ImportSessionAuthorityError, ImportSessionUnavailableError, listArchivedImportSourcesV1,
  readImportSessionAuthorityV1, useImportSessionStore, verifyImportProjectTargetGroupV1 } from '../../stores/import-session'
import { useImportStatusStore } from '../../stores/import-status'
import { useWorldGroupStore } from '../../stores/world-group'
import ImportConfirmModal from './import/ImportConfirmModal'
import ImportReportModal from './import/ImportReportModal'
import CodexImportReviewModal from './import/CodexImportReviewModal'
import { ImportDocIntro, ImportReusableSessionBanner } from './import/ImportDocOverview'
import ImportRuntimeView, { ImportPipelineControls } from './import/ImportRuntimeView'
import ImportUnfinishedBanner from './import/ImportUnfinishedBanner'
import ImportUploadZone from './import/ImportUploadZone'
import useImportDocumentPreparation from './import/useImportDocumentPreparation'
import useImportSessionRecovery from './import/useImportSessionRecovery'
import type { Project, WorkspaceScope } from '../../lib/types'
import type { OutlineNode, Reference } from '../../lib/types'
import { resolveScope, readOwnedRows } from '../../lib/workspace/scope'
import { detectDocumentOutlineConflictsV1, detectReferenceDuplicatesV1, documentReferenceTitleV1, type SameNameConflictItemV1, type ReferenceDuplicateItemV1 } from '../../lib/import/dedup'
import { detectVolumeStructure, type VolumeDetectResult } from '../../lib/import/volume-detector'
import type { ImportSession, ChunkState, ImportTarget } from '../../lib/types/import-session'
import type { SidebarModule } from '../layout/sidebar-tree'
import { useDialog } from '../shared/Dialog'
import { useToast } from '../shared/Toast'
import {
  loadCodexImportCategoryOptions,
  type CodexImportCategoryOption,
} from '../../lib/import/codex-classification'
import { applyDocumentCodexReviewV1 } from '../../lib/import/document-codex-review'

interface Props {
  project: Project
  onOpenWorkspace?: (projectId: number) => void
  allowCurrentOriginalImport?: boolean
  /** 解析完成后「前往查看」用:跳到导入落点(当前项目=设定库 / 项目参考页)。 */
  onNavigate?: (module: SidebarModule) => void
}

/**
 * v3 §6 Phase 18 — 大文档分块解析导入（重写版 + 方案 A 持久化）
 *
 * 上传原文件、选择目标、分块解析，作者审查确认后保存结果。
 *
 * 2026-05-12 增强：
 *   · 上传时把原文 Blob 存到 IndexedDB（importFiles 表）
 *   · 打开面板发现未完成任务时，自动从 Blob 恢复原文 → 直接续跑，不再需要重传文件
 *   · 调 navigator.storage.persist() 防止浏览器 GC 掉 Blob
 */
export default function ImportDocPanel({ project, onNavigate, onOpenWorkspace, allowCurrentOriginalImport = false }: Props) {
  const { lang } = useTranslation()
  const copy = useProjectCopy()
  const dialog = useDialog()
  const toast = useToast()
  const source = useImportDocumentPreparation()
  const [targetWorldGroupId, setTargetWorldGroupId] = useState<number | null>(null)

  // 报告 modal + 未完成会话
  const [reportSession, setReportSession] = useState<ImportSession | null>(null)
  const [reportEvidence, setReportEvidence] = useState<Awaited<ReturnType<typeof readPendingDocumentImportV1>>>(null)
  const [codexReview, setCodexReview] = useState<{
    session: ImportSession
    categories: CodexImportCategoryOption[]
  } | null>(null)
  const [applyingReuse, setApplyingReuse] = useState(false)
  const [creatingOriginal, setCreatingOriginal] = useState(false)
  /** 032-L1-d-WIRE：确认前同名清单（只读展示用，空数组=不显示区块）。 */
  const [sameNameConflicts, setSameNameConflicts] = useState<SameNameConflictItemV1[]>([])
  /** 032-L1-d-REFERENCE-DUP：参考路径重复/同名清单（仅 modal 的参考区块使用）。 */
  const [referenceDuplicates, setReferenceDuplicates] = useState<ReferenceDuplicateItemV1[]>([])
  const recovery = useImportSessionRecovery(project.id!, project.activeWorldId, project.activeWorkId)
  const previewTargetScope = useRef<WorkspaceScope | null>(null)
  const admittingSession = useRef(false)
  const admissionController = useRef<AbortController | null>(null)
  useEffect(() => () => { if (!isPipelineRunning()) admissionController.current?.abort() }, [])
  const {
    filename, rawText, fileError, loadingFile, extractInfo, plans, chunkSize,
    showConfirm, volumeDetect, previewPlans, handleFile, handleRawTextChange,
    prepareConfirmation, handleChunkSizeChange, closeConfirm, sourceBlob,
    automaticChunking, handleAutomaticChunkingChange, blobTextSource, totalChars, hasSourceText, cancelFileRead, textLayerBlocked,
  } = source
  const previewIdentity = useMemo(() => ({ projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId,
    filename, rawText, blobTextSource, targetWorldGroupId, automaticChunking, chunkSize, textLayerBlocked }),
  [project.id, project.activeWorldId, project.activeWorkId, filename, rawText, blobTextSource, targetWorldGroupId, automaticChunking, chunkSize, textLayerBlocked])
  const currentPreviewIdentity = useRef(previewIdentity)
  currentPreviewIdentity.current = previewIdentity
  const archiveScope = useMemo(() => project.id == null || project.activeWorldId == null || project.activeWorkId == null ? null
    : { projectId: project.id, worldId: project.activeWorldId, workId: project.activeWorkId },
  [project.id, project.activeWorldId, project.activeWorkId])
  const reportInCurrentWork = reportSession?.projectId === project.id && (!reportSession?.targetScope ||
    (reportSession.targetScope.worldId === project.activeWorldId && reportSession.targetScope.workId === project.activeWorkId))
  const [archiveView, setArchiveView] = useState<{ scope: WorkspaceScope; rows: ImportSession[] } | null>(null)
  const archives = archiveView?.scope === archiveScope ? archiveView?.rows : undefined
  useEffect(() => {
    if (!archiveScope) return
    const subscription = liveQuery(() => listArchivedImportSourcesV1(archiveScope)).subscribe({
      next: rows => setArchiveView({ scope: archiveScope, rows }),
      error: () => setArchiveView(null),
    })
    return () => subscription.unsubscribe()
  }, [archiveScope])
  const {
    unfinished, reusable, blobRestored, restoringBlob,
    clearUnfinished, clearReusable, markBlobRestored,
  } = recovery

  const status = useImportStatusStore()
  const {
    groups: allWorldGroups,
    activeGroupId,
    loadAll: loadWorldGroups,
  } = useWorldGroupStore()
  const phase = status.phase
  const worldGroups = useMemo(
    () => allWorldGroups.filter(group => group.projectId === project.id && group.worldId === project.activeWorldId),
    [allWorldGroups, project.activeWorldId, project.id],
  )

  useEffect(() => {
    if (!project.enableMultiWorld) {
      setTargetWorldGroupId(null)
      return
    }
    if (project.activeWorldId != null && project.activeWorkId != null)
      loadWorldGroups({ projectId: project.id!, worldId: project.activeWorldId, workId: project.activeWorkId })
  }, [project.activeWorldId, project.activeWorkId, project.enableMultiWorld, project.id, loadWorldGroups])

  useEffect(() => {
    if (!project.enableMultiWorld) return
    if (targetWorldGroupId != null && worldGroups.some(group => group.id === targetWorldGroupId)) return
    const activeBelongsToProject = worldGroups.some(group => group.id === activeGroupId)
    setTargetWorldGroupId(activeBelongsToProject ? activeGroupId : worldGroups[0]?.id ?? null)
  }, [activeGroupId, project.enableMultiWorld, targetWorldGroupId, worldGroups])

  // ── phase 变成 done/failed 时自动弹 ReportModal ─────────────
  const autoReportShown = useRef<number | null>(null)
  useEffect(() => {
    const showReport = async () => {
      if ((phase === 'done' || phase === 'failed') && status.sessionId
          && autoReportShown.current !== status.sessionId) {
        autoReportShown.current = status.sessionId
        const s = await useImportSessionStore.getState().load(status.sessionId)
        if (s && s.projectId === project.id && (!s.targetScope ||
          (s.targetScope.worldId === project.activeWorldId && s.targetScope.workId === project.activeWorkId))) setReportSession(s)
      }
    }
    showReport()
  }, [phase, project.activeWorkId, project.activeWorldId, project.id, status.sessionId])

  const reportImportFailure = (action: SfFeedbackText, error: unknown, sessionId?: number) => {
    const message = sfTaggedFailureParameter(error, error instanceof Error ? error.message : String(error))
    const feedback = projectCopyParts([action, lang === 'zh-CN' ? '：' : ': ', message])
    if (error instanceof ImportSessionUnavailableError && sessionId != null) clearChunkTexts(sessionId)
    const current = useImportStatusStore.getState()
    if (sessionId == null || current.sessionId == null || current.sessionId === sessionId) {
      current.setPhase('failed')
      current.setFatalError(message)
      current.pushActivity('error', feedback)
    }
    toast.error({ render: renderSfFeedback(feedback) })
  }

  const importOriginalNovel = async (target: 'new' | 'current' = 'new') => {
    if (admittingSession.current || loadingFile) return
    const identity = currentPreviewIdentity.current, controller = new AbortController()
    admittingSession.current = true
    admissionController.current = controller
    setCreatingOriginal(true)
    try {
      const original = await prepareOriginalNovelImportV1({ filename, rawText, blobTextSource, signal: controller.signal })
      if (currentPreviewIdentity.current !== identity || controller.signal.aborted) return
      const accepted = await dialog.confirm({ title: target === 'new' ? renderSfFeedback(new SfFeedbackText("/source_ebd5eab4b428241974902540",'原文导入为新长篇？')) : renderSfFeedback(new SfFeedbackText("/source_f6afb68aace2519e1e325172",'原文追加到当前长篇？')),
        message: target === 'new' ? renderSfFeedback(((sfFeedbackP0,sfFeedbackP1,sfFeedbackP2)=>new SfFeedbackText("/source_f178e033a0573031d2fd1184",`将创建「${sfFeedbackP0}」，按原文识别为 ${sfFeedbackP1} 章，共 ${sfFeedbackP2} 字符。正文直接落章；设定可在新作品中另行解析。`,{p0:sfFeedbackP0,p1:sfFeedbackP1,p2:sfFeedbackP2}))(`${(original.title)}`,`${(original.chapterCount)}`,`${(original.text.length.toLocaleString(lang))}`)) : renderSfFeedback(((sfFeedbackP02)=>new SfFeedbackText("/source_34d7e4db4ff88dab5ba23622",`将 ${sfFeedbackP02} 章原文追加为一个新卷，保留已有章节。再次导入相同原文会新增副本；设定仍需另行解析。`,{p0:sfFeedbackP02}))(`${(original.chapterCount)}`)),
        confirmText: target === 'new' ? renderSfFeedback(new SfFeedbackText("/source_e33c3ad0c4d8f0fcd71e42bc",'创建长篇并导入正文')) : renderSfFeedback(new SfFeedbackText("/source_60e42d8d33c0c3c2c8b080f4",'追加新卷和正文')) })
      if (!accepted || currentPreviewIdentity.current !== identity || controller.signal.aborted) return
      if (target === 'current') {
        if (!allowCurrentOriginalImport || project.activeWorldId == null || project.activeWorkId == null) throw new SfProjectCopyError("/source_c9d690cc7dd530990858815b", '请选择独立长篇作品。')
        await appendOriginalNovelToWorkV1({ scope: { projectId: project.id!, worldId: project.activeWorldId, workId: project.activeWorkId }, text: original.text, filename: original.filename })
        toast.success({render:renderSfFeedback(((sfFeedbackP03)=>new SfFeedbackText("/source_cf50b65e98e1f531105df13e",`已追加 ${sfFeedbackP03} 章，原章节保留`,{p0:sfFeedbackP03}))(`${(original.chapterCount)}`))})
        onNavigate?.('chapters-list')
        return
      }
      const created = await createWorkspace({ name: original.title, description: copy.text('/source_431aa55aca6d2aa67cb3360f'),
        genres: [], status: 'drafting', targetWordCount: Math.max(10000, original.text.length) }, {
        purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: original.text, importedNovelFilename: original.filename,
      })
      toast.success({render:renderSfFeedback(((sfFeedbackP04)=>new SfFeedbackText("/source_d47b4b6008f78fffe8353e28",`已导入 ${sfFeedbackP04} 章完整正文`,{p0:sfFeedbackP04}))(`${(original.chapterCount)}`))})
      onOpenWorkspace?.(created.project.id!)
    } catch (error) {
      if (!controller.signal.aborted) toast.error(error instanceof Error ? ((sfNativeCause)=>{const sfNativeOriginal=sfNativeCause.message;const sfNativeRetained=preserveSfNativeFailure(sfNativeCause,sfNativeOriginal);return sfNativeRetained===sfNativeOriginal?sfNativeOriginal:{render:renderSfNativeFailure(sfNativeRetained)}})(error) : ((sfNativeString,sfNativeCause2)=>{const sfNativeOriginal2=sfNativeString(sfNativeCause2);const sfNativeRetained2=preserveSfNativeFailure(sfNativeCause2,sfNativeOriginal2,"string");return sfNativeRetained2===sfNativeOriginal2?sfNativeOriginal2:{render:renderSfNativeFailure(sfNativeRetained2)}})(String,error))
    } finally {
      admittingSession.current = false
      admissionController.current = null
      setCreatingOriginal(false)
    }
  }

  const prepareScopedConfirmation = async () => {
    const identity = currentPreviewIdentity.current
    setReferenceDuplicates([])
    try {
      const scope = await resolveScope({ projectId: project.id! })
      if (currentPreviewIdentity.current !== identity) return
      previewTargetScope.current = scope
      const structure = blobTextSource ? null : detectVolumeStructure(rawText)
      const [sameNames, references] = await Promise.all([readPendingSameNameConflicts(structure), readPendingReferenceDuplicates()])
      if (currentPreviewIdentity.current !== identity || previewTargetScope.current !== scope) return
      setSameNameConflicts(sameNames)
      setReferenceDuplicates(references)
      prepareConfirmation(structure)
    } catch (error) {
      // 同名清单只是提示：读取失败不能阻断作者已经开始的确认流程，清掉即可。
      setSameNameConflicts([])
      setReferenceDuplicates([])
      reportImportFailure(new SfFeedbackText('/source_3ee42158a15568181304f6f7', '无法确认导入目标'), error)
    }
  }

  /** 032-L1-d-REFERENCE-DUP：参考路径只读重复/同名清单。
   * existing 取目标 Work 的真实 references（readOwnedRows，与写入口径同 scope）；
   * incoming 只用 filename + quickHash(rawText)，标题按 importedReferenceDataV1
   * 的既有去后缀规则对齐，hash 与 session.fileHash 同口径。读取失败保守空清单。 */
  const readPendingReferenceDuplicates = async (): Promise<ReferenceDuplicateItemV1[]> => {
    const scope = previewTargetScope.current
    if (!scope || !hasSourceText) return []
    try {
      const references = await readOwnedRows<Reference>(scope, 'references', { owner: 'work' })
      return detectReferenceDuplicatesV1({
        existingReferences: references,
        incomingTitle: documentReferenceTitleV1(filename || copy.text('/source_d7a28295461440ae8443cebb')),
        incomingFileHash: blobTextSource?.fileHash ?? (rawText ? quickHash(rawText) : undefined),
      })
    } catch {
      return []
    }
  }

  /** The source's explicit chapters can be compared before model candidates exist. */
  const readPendingSameNameConflicts = async (structure: VolumeDetectResult | null): Promise<SameNameConflictItemV1[]> => {
    const scope = previewTargetScope.current
    if (!scope || !structure?.totalChapters) return []
    const worldGroupId = project.enableMultiWorld ? targetWorldGroupId : null
    if (project.enableMultiWorld && worldGroupId == null) return []
    // 与 handleConfirmStart 完全相同的 authority 校验；失败即抛，不绕过。
    await verifyImportProjectTargetGroupV1(scope, worldGroupId)
    const outlines = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
    return detectDocumentOutlineConflictsV1(structure, outlines, worldGroupId)
  }

  // ── 在 Confirm Modal 里确认：创建 session 并启动 ───────────
  const handleConfirmStart = async (importTarget: ImportTarget, selectedWorldGroupId?: number | null, depth?: import('../../lib/types').ReferenceAnalysisDepth) => {
    if (!plans || admittingSession.current) return
    if (importTarget === 'project' && project.enableMultiWorld && selectedWorldGroupId == null) {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_5dfbfec0057081f4df407107",'请先选择本次导入要写入的目标世界。'))})
      return
    }
    admittingSession.current = true
    const controller = new AbortController()
    admissionController.current = controller
    const identity = currentPreviewIdentity.current
    closeConfirm()
    // 提示属于本次预览；确认后按已有 adopt/reference 链走，不需要再留在界面上。
    setSameNameConflicts([])
    setReferenceDuplicates([])

    useImportStatusStore.getState().reset()
    useImportStatusStore.getState().setPhase('preparing')

    let createdSessionId: number | undefined
    try {
      const targetScope = previewTargetScope.current
      if (!targetScope || targetScope.projectId !== project.id)
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_3a3b54ab20262f7dfbf4ddcc",'请在当前世界和作品重新预览并确认导入。'))
      const originalSource = sourceBlob()
      const target = { scope: targetScope, importTarget,
        targetWorldGroupId: importTarget === 'project' ? selectedWorldGroupId ?? null : null }
      let lastPlanPercent = -1
      const admittedPlans = blobTextSource ? await planNewBlobDocumentImportV1({ ...target, source: blobTextSource,
        signal: controller.signal, manualChunkChars: automaticChunking ? undefined : chunkSize,
        onProgress: (chars, total) => {
          const percent = Math.floor(chars / total * 20) * 5
          if (percent !== lastPlanPercent) {
            lastPlanPercent = percent
            useImportStatusStore.getState().pushActivity('info', new SfFeedbackText('/source_d102c9779c66e745c25caf26', `正在核对完整原文 ${percent}%`, { p0: percent }))
          }
        },
      }) : automaticChunking ? await planNewDocumentImportV1({ ...target, text: rawText }) : plans
      controller.signal.throwIfAborted()
      useImportStatusStore.getState().setFatalError(null)
      if (currentPreviewIdentity.current !== identity || previewTargetScope.current !== targetScope)
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_32da7162b0d328645aa4fb8f",'原文、分块设置或目标已经变化；请重新预览并确认导入。'))
      if (!admittedPlans.length) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_2ef406357124379c74870439",'没有可供解析的原文。'))
      const method = automaticChunking ? new SfFeedbackText('/source_7eb336e42cb5076b0eac0305', '自动') : new SfFeedbackText('/source_65b96c4fe53d25e2ba6ac9b2', '手动')
      const preserved = automaticChunking ? new SfFeedbackText('/source_1cb2b83951de30543d1cf610', '，原文已完整保留') : ''
      useImportStatusStore.getState().pushActivity('info', new SfFeedbackText('/source_183622035af3bbf92b36586d',
        `本次${method}分为 ${admittedPlans.length} 块${preserved}。`, { p0: method, p1: admittedPlans.length, p2: preserved }))
      const chunks: ChunkState[] = []
      for (const plan of admittedPlans) {
        chunks.push({ index: plan.index, startChar: plan.startChar, endChar: plan.endChar,
          charCount: plan.charCount, label: plan.label, status: 'pending', attempts: 0,
          sourceTextHash: 'sourceTextHash' in plan ? plan.sourceTextHash : await hashImportChunkTextV1(plan.text) })
      }
      const fileHash = blobTextSource?.fileHash ?? quickHash(rawText)
      if (currentPreviewIdentity.current !== identity || previewTargetScope.current !== targetScope)
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_32da7162b0d328645aa4fb8f",'原文、分块设置或目标已经变化；请重新预览并确认导入。'))
      const sessionData: Omit<ImportSession, 'id' | 'createdAt' | 'updatedAt'> = {
        projectId: project.id!,
        targetScope,
        filename: filename || copy.text('/source_17f12081cd8b16d33cb4a017'),
        fileHash,
        sourceInput: originalSource.sourceInput,
        totalChars,
        totalChunks: admittedPlans.length,
        chunkSize: automaticChunking ? admittedPlans.reduce((largest, plan) => Math.max(largest, plan.charCount), 1) : chunkSize,
        chunks,
        merged: { worldview: {}, characters: [], outline: [], codexCandidates: [] },
        rollingContext: '',
        importTarget,
        analysisDepth: importTarget === 'reference' ? (depth ?? 'quick') : undefined,
        targetWorldGroupId: importTarget === 'project' ? (selectedWorldGroupId ?? null) : null,
        status: 'pending',
      }

      const sessionId = await useImportSessionStore.getState().create(sessionData)
      createdSessionId = sessionId
      if (blobTextSource) registerBlobImportSourceV1(sessionId, blobTextSource, chunks)
      else registerChunkTexts(sessionId, admittedPlans.map(p => ({ index: p.index, text: 'text' in p ? p.text : '' })))

      // 存原文 Blob —— 优先用原始 File（保留 Word/PDF 原格式，下次恢复一致）
      // 如果用户是粘贴文本，退化为 text/plain Blob
      try {
        const { blob: fileBlob, filename: saveName } = originalSource
        await useImportSessionStore.getState().saveBlob(sessionId, saveName, fileBlob, fileHash)
      } catch (err) {
        if (err instanceof ImportSessionUnavailableError) throw err
        toast.info({render:renderSfFeedback(new SfFeedbackText("/source_2070376679b459cd9f1bf184",'原文未能保存到本地存档；本次仍可继续，刷新后需要重新上传。'))})
        // 存 Blob 失败不应阻塞主流程（本次内存里原文还在，依然能跑完）
        console.warn('[import] saveBlob 失败（本次跑不受影响，但下次刷新将无法自动续跑）：', err)
      }

      // 刷新未完成列表（新 session 本身就是未完成态）
      clearUnfinished()
      autoReportShown.current = null
      setReportSession(null)

      controller.signal.throwIfAborted()
      // Wait for the formal candidate, then open the existing review surface.
      await runAndReview(sessionId, controller.signal)
      controller.signal.throwIfAborted()
    } catch (error) {
      if (controller.signal.aborted) {
        if (createdSessionId != null) await cancelPausedDocumentImportV1({ sessionId: createdSessionId, projectId: project.id! })
        useImportStatusStore.getState().reset()
      } else reportImportFailure(new SfFeedbackText('/source_39d4218b0630e2c53ec31923', '无法开始导入'), error, createdSessionId)
    } finally {
      if (admissionController.current === controller) admissionController.current = null
      admittingSession.current = false
    }
  }

  // ── 解析一次·多次落地:复用已完成会话,灌进当前项目设定库(世界观/角色/大纲),不再解析 ──
  const handleReuseToProject = async () => {
    if (!reusable?.id || applyingReuse) return
    setApplyingReuse(true)
    const statusStore = useImportStatusStore.getState()
    statusStore.reset()
    statusStore.setPhase('preparing')
    statusStore.pushActivity('info', new SfFeedbackText('/source_ce2f7666cb4d941b215fb03e',
      `♻️ 复用已解析《${reusable.filename}》→ 当前项目设定库（不重新解析）`, { p0: reusable.filename }))
    try {
      const targetGroup = reusable.importTarget === 'reference' && project.enableMultiWorld ? targetWorldGroupId : null
      await applyProjectFromSession(project.id!, reusable, targetGroup, statusStore, reusable.importTarget === 'reference')
      statusStore.setPhase('done')
      clearReusable()
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_ba90f3a378ee10afe037f5c1",'对标设定已灌入当前项目的世界观 / 角色 / 大纲'))})
    } catch (err) {
      console.error('[import] 复用应用到项目失败：', err)
      statusStore.setPhase('failed')
      toast.error({render:renderSfNestedFeedback(((sfNestedP0)=>new SfNestedFeedbackText("/source_320776a5fddbea1daced0651",`复用失败：${sfNestedP0}`,{p0:sfNestedP0}))((err instanceof Error ? ((sfNestedCause)=>sfNestedErrorParameter(sfNestedCause,`${(sfNestedCause.message)}`))(err) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20",`未知错误`))))})
    } finally {
      setApplyingReuse(false)
    }
  }

  // ── 解析一次·多次落地:复用已完成会话,应用到项目参考(浅/深),不再解析 ──
  const handleReuseToReference = async (depth: ReferenceAnalysisDepth) => {
    if (!reusable?.id || applyingReuse) return
    setApplyingReuse(true)
    const statusStore = useImportStatusStore.getState()
    statusStore.reset()
    statusStore.setPhase('preparing')
    const level = depth === 'deep' ? new SfFeedbackText('/source_d94c1ab9bb5845d0906fa358', '深层') : new SfFeedbackText('/source_ee59c2bb4b341e728added36', '浅层')
    statusStore.pushActivity('info', new SfFeedbackText('/source_38acbb86f366f3ddee400d4c',
      `♻️ 复用已解析《${reusable.filename}》→ 项目参考·${level}（不重新解析）`, { p0: reusable.filename, p1: level }))
    try {
      await applyReferenceFromSession(project.id!, reusable, reusable.id!, statusStore, depth)
      statusStore.setPhase('done')
      clearReusable()
      onNavigate?.('references')
    } catch (err) {
      console.error('[import] 复用应用到参考失败：', err)
      statusStore.setPhase('failed')
      toast.error({render:renderSfNestedFeedback(((sfNestedP02)=>new SfNestedFeedbackText("/source_320776a5fddbea1daced0651",`复用失败：${sfNestedP02}`,{p0:sfNestedP02}))((err instanceof Error ? ((sfNestedCause2)=>sfNestedErrorParameter(sfNestedCause2,`${(sfNestedCause2.message)}`))(err) : new SfNestedFeedbackText("/source_13a46616e16fe5e684349b20",`未知错误`))))})
    } finally {
      setApplyingReuse(false)
    }
  }

  const showImportRecord = async (sessionId: number) => {
    const row = await useImportSessionStore.getState().load(sessionId)
    if (!row || row.projectId !== project.id || (row.targetScope &&
      (row.targetScope.workId !== project.activeWorkId || row.targetScope.worldId !== project.activeWorldId))) return
    const evidence = row.targetScope && hasFrozenImportIdentityV1(row) && row.status !== 'done'
      ? await readPendingDocumentImportV1({ sessionId, projectId: project.id! }) : null
    setReportEvidence(evidence)
    setReportSession(row)
  }

  const archiveSelectedOriginal = async () => {
    if (admittingSession.current || !archiveScope || !textLayerBlocked) return
    const identity = currentPreviewIdentity.current
    const controller = new AbortController()
    admittingSession.current = true
    admissionController.current = controller
    setCreatingOriginal(true)
    try {
      const selected = sourceBlob().blob
      const { pageCount, sheetCount, warnings } = textLayerBlocked
      const id = await archiveNonTextImportSourceV1({ scope: archiveScope, original: selected,
        diagnostics: { pageCount, sheetCount, warnings }, signal: controller.signal,
        destination: { importTarget: 'project', targetWorldGroupId: project.enableMultiWorld ? targetWorldGroupId : null },
        assertCommitAuthority: async () => {
          controller.signal.throwIfAborted()
          if (currentPreviewIdentity.current !== identity) throw new ImportSessionAuthorityError(new SfForwardedCopy('/source_ee487ade55bb6789bf454626', '所选文件或当前作品已变化。'))
        },
      })
      if (currentPreviewIdentity.current === identity && !controller.signal.aborted) {
        cancelFileRead()
        await showImportRecord(id)
      }
    } catch (error) {
      if (!controller.signal.aborted) toast.error(error instanceof Error ? error.message : String(error))
    } finally {
      admissionController.current = null
      admittingSession.current = false
      setCreatingOriginal(false)
    }
  }

  const runAndReview = async (sessionId: number, signal?: AbortSignal) => {
    await runSession({ sessionId, projectId: project.id!, signal })
    if (useImportStatusStore.getState().sessionId === sessionId) await showImportRecord(sessionId)
  }

  const handleConfirmCandidate = async (reviewedResult: UnifiedParseResult) => {
    const candidate = reportEvidence?.candidate
    if (!candidate || !reportSession?.id || candidate.sessionId !== reportSession.id) throw new SfProjectCopyError("/source_1f0268df5646505ab5ca3cbb", '请重新打开原候选。')
    const id = reportSession.id
    await confirmDocumentImportChunkV1({ projectId: project.id!, sessionId: id, chunkIndex: candidate.chunkIndex,
      candidateHash: candidate.candidateHash, reviewedResult })
    const row = await useImportSessionStore.getState().load(id)
    if (!row) throw new SfProjectCopyError("/source_4e56b45c5350c5957bf554e1", '导入会话已不存在。')
    setReportEvidence(null)
    clearUnfinished()
    const current = useImportStatusStore.getState()
    current.attachSession({ sessionId: id, filename: row.filename, totalChunks: row.totalChunks,
      finishedChunks: row.chunks.filter(chunk => chunk.status === 'done').length,
      phase: row.status === 'done' ? 'done' : 'paused' })
    setReportSession(row.status === 'done' ? row : null)
    if (row.publishedReferenceId && row.analysisDepth !== 'deep') {
      runPublishedReferenceAnalysisV1({ sessionId: id, projectId: project.id! }, current).then(async () => {
        const fresh = await useImportSessionStore.getState().load(id)
        setReportSession(open => open?.id === id ? fresh : open)
      }).catch(error => toast.error({render:renderSfFeedback(((sfFeedbackP05)=>new SfFeedbackText("/source_7df8537a907cb805e795cca5",`项目参考已保存，浅层分析未完成：${sfFeedbackP05}`,{p0:sfFeedbackP05}))((error instanceof Error ? ((sfTaggedCause)=>sfTaggedFailureParameter(sfTaggedCause,`${(sfTaggedCause.message)}`))(error) : ((sfTaggedString,sfTaggedCause2)=>sfTaggedFailureParameter(sfTaggedCause2,`${(sfTaggedString(sfTaggedCause2))}`,"string"))(String,error))))}))
    }
  }

  const handleStartPublishedAnalysis = async () => {
    if (!reportSession?.id) return
    try {
      const id = reportSession.id
      await runPublishedReferenceAnalysisV1({ sessionId: id, projectId: project.id! }, useImportStatusStore.getState())
      const fresh = await useImportSessionStore.getState().load(id)
      setReportSession(open => open?.id === id ? fresh : open)
      toast.success({render:renderSfFeedback(new SfFeedbackText("/source_f3ff8b71099ad342864f9397",'请在项目参考中查看分析进度。'))})
    } catch (error) {
      toast.error(error instanceof Error ? ((sfNativeCause3)=>{const sfNativeOriginal3=sfNativeCause3.message;const sfNativeRetained3=preserveSfNativeFailure(sfNativeCause3,sfNativeOriginal3);return sfNativeRetained3===sfNativeOriginal3?sfNativeOriginal3:{render:renderSfNativeFailure(sfNativeRetained3)}})(error) : ((sfNativeString2,sfNativeCause4)=>{const sfNativeOriginal4=sfNativeString2(sfNativeCause4);const sfNativeRetained4=preserveSfNativeFailure(sfNativeCause4,sfNativeOriginal4,"string");return sfNativeRetained4===sfNativeOriginal4?sfNativeOriginal4:{render:renderSfNativeFailure(sfNativeRetained4)}})(String,error))
    }
  }

  // ── 续跑入口（Blob 已恢复 → 直接跑） ─────────────────────
  const handleResume = async () => {
    if (!unfinished?.id) return
    if (!hasChunkTexts(unfinished.id)) {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_9fc679f297fea56fdba75c0f",'原文丢失且 Blob 恢复失败。请重新上传同一文件后再点"用当前文件续跑"。'))})
      return
    }
    autoReportShown.current = null
    setReportSession(null)
    try {
      await runAndReview(unfinished.id)
    } catch (error) {
      reportImportFailure(new SfFeedbackText('/source_65a3decb8cdbb890d1fbf15b', '无法续跑'), error, unfinished.id)
    }
  }

  // ── 用当前上传的文件续跑（作为兜底） ─────────────────────
  const restoreOriginalFromUpload = async (session: ImportSession) => {
    if (!session.id || !hasSourceText) return
    const id = session.id
    try {
      const original = sourceBlob()
      const frozen = await readImportSessionAuthorityV1(id, project.id!, session)
      const pasted = frozen.sourceInput === 'pasted-text'
      const source = pasted ? null : blobTextSource
      const text = pasted ? await readPastedImportTextV1(original.blob) : rawText
      if ((source?.fileHash ?? quickHash(text)) !== frozen.fileHash) {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_6897ee57ea5460dc64cdc5ca",'上传文件与原导入文件不同。请上传原文件，或为新文件另开导入。'))})
        return
      }
      if (source) {
        await verifyBlobImportSourceV1(source, frozen)
        await readImportSessionAuthorityV1(id, project.id!, frozen)
        registerBlobImportSourceV1(id, source, frozen.chunks)
      } else {
        const p = await recoverFrozenImportSourceV1(text, frozen)
        await readImportSessionAuthorityV1(id, project.id!, frozen)
        registerChunkTexts(id, p.map(c => ({ index: c.index, text: c.text })))
      }
      // 普通持久化失败仍可用本次内存原文；父根已删必须停止。
      try {
        await useImportSessionStore.getState().saveBlob(id, original.filename, original.blob, frozen.fileHash)
      } catch (error) {
        if (error instanceof ImportSessionUnavailableError) throw error
        toast.info({render:renderSfFeedback(new SfFeedbackText("/source_2070376679b459cd9f1bf184",'原文未能保存到本地存档；本次仍可继续，刷新后需要重新上传。'))})
      }
      markBlobRestored()
      autoReportShown.current = null
      setReportSession(null)
      if (session.status === 'done') await showImportRecord(id)
      else await runAndReview(id)
    } catch (error) {
      reportImportFailure(new SfFeedbackText('/source_d538326c18000810cdc2e210', '无法恢复原文件'), error, id)
    }
  }
  const handleResumeWithUploaded = () => {
    if (unfinished) return restoreOriginalFromUpload(unfinished)
  }

  // ── Report Modal 里：重试失败块 / 关闭 / 清理 ─────────────
  const handleRetryFailed = async () => {
    if (!reportSession?.id) return
    if (!hasChunkTexts(reportSession.id)) {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_cdda617646935d006ad794f6",'原文已从内存清除，请重新上传同一文件后才能重试失败块。'))})
      return
    }
    setReportSession(null)
    autoReportShown.current = null
    try {
      await runAndReview(reportSession.id)
    } catch (error) {
      reportImportFailure(new SfFeedbackText('/source_ccdcc20f5718f1ecbd8039ff', '无法重试'), error, reportSession.id)
    }
  }
  const handleCloseReport = () => {
    setReportSession(null)
    setReportEvidence(null)
    // Closing a view releases decoded strings, not the author's original file.
    if (reportSession?.id && reportSession.status === 'done' && reportSession.analysisDepth !== 'deep') {
      clearChunkTexts(reportSession.id)
    }
  }
  const handleDownloadOriginal = async () => {
    if (!reportSession?.id || project.activeWorldId == null || project.activeWorkId == null) return
    try {
      const original = await readOwnedImportOriginalV1({ sessionId: reportSession.id,
        scope: { projectId: project.id!, worldId: project.activeWorldId, workId: project.activeWorkId } })
      await saveFile(original.blob, original.filename)
    } catch (error) { toast.error(error instanceof Error ? ((sfNativeCause5)=>{const sfNativeOriginal5=sfNativeCause5.message;const sfNativeRetained5=preserveSfNativeFailure(sfNativeCause5,sfNativeOriginal5);return sfNativeRetained5===sfNativeOriginal5?sfNativeOriginal5:{render:renderSfNativeFailure(sfNativeRetained5)}})(error) : ((sfNativeString3,sfNativeCause6)=>{const sfNativeOriginal6=sfNativeString3(sfNativeCause6);const sfNativeRetained6=preserveSfNativeFailure(sfNativeCause6,sfNativeOriginal6,"string");return sfNativeRetained6===sfNativeOriginal6?sfNativeOriginal6:{render:renderSfNativeFailure(sfNativeRetained6)}})(String,error)) }
  }
  const handleDiscardSession = async () => {
    if (!reportSession?.id) return
    const ok = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_402cd46af23d5aa64d830217",'清理本次会话记录？')),
      message: renderSfFeedback(new SfFeedbackText("/source_362008bc6e7777dd897adaf2",'将删除本次会话、日志和本机原文件；已入库的解析数据保留。请先下载需要保留的原件。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_9d2998cca51723193ae7d2f6",'清理')),
      tone: 'danger',
    })
    const current = currentPreviewIdentity.current
    if (!ok || reportSession.projectId !== current.projectId || (reportSession.targetScope &&
      (reportSession.targetScope.worldId !== current.worldId || reportSession.targetScope.workId !== current.workId))) return
    try {
      await useImportSessionStore.getState().deleteSession(reportSession.id)
      clearChunkTexts(reportSession.id)
      setReportSession(null)
      useImportStatusStore.getState().reset()
    } catch (error) {
      toast.error({render:renderSfFeedback(((sfFeedbackP06)=>new SfFeedbackText("/source_e02e9f615cae5a8f099d5dc3",`清理会话失败：${sfFeedbackP06}`,{p0:sfFeedbackP06}))((error instanceof Error ? ((sfTaggedCause3)=>sfTaggedFailureParameter(sfTaggedCause3,`${(sfTaggedCause3.message)}`))(error) : ((sfTaggedString2,sfTaggedCause4)=>sfTaggedFailureParameter(sfTaggedCause4,`${(sfTaggedString2(sfTaggedCause4))}`,"string"))(String,error))))})
    }
  }

  const handleCancelCurrent = async () => {
    const ok = await dialog.confirm({
      title: renderSfFeedback(new SfFeedbackText("/source_83f613fa4309ff5d38dd9915",'取消本次任务？')),
      message: renderSfFeedback(new SfFeedbackText("/source_71e545a9e9d6d77bb29faaea",'已入库的解析数据不会被删除。')),
      confirmText: renderSfFeedback(new SfFeedbackText("/source_537d17f1c5313861fc1d1244",'取消任务')),
      tone: 'danger',
    })
    if (!ok) return
    try {
      admissionController.current?.abort()
      if (isPipelineRunning()) cancelPipeline()
      else if (status.sessionId != null) {
        await cancelPausedDocumentImportV1({ sessionId: status.sessionId, projectId: project.id! })
        useImportStatusStore.getState().reset()
        setReportSession(null)
        setReportEvidence(null)
      }
    } catch (error) { toast.error(error instanceof Error ? ((sfNativeCause7)=>{const sfNativeOriginal7=sfNativeCause7.message;const sfNativeRetained7=preserveSfNativeFailure(sfNativeCause7,sfNativeOriginal7);return sfNativeRetained7===sfNativeOriginal7?sfNativeOriginal7:{render:renderSfNativeFailure(sfNativeRetained7)}})(error) : ((sfNativeString4,sfNativeCause8)=>{const sfNativeOriginal8=sfNativeString4(sfNativeCause8);const sfNativeRetained8=preserveSfNativeFailure(sfNativeCause8,sfNativeOriginal8,"string");return sfNativeRetained8===sfNativeOriginal8?sfNativeOriginal8:{render:renderSfNativeFailure(sfNativeRetained8)}})(String,error)) }
  }

  const handleResumeCurrent = () => {
    if (!status.sessionId) return
    runAndReview(status.sessionId).catch(err => reportImportFailure(new SfFeedbackText('/source_65a3decb8cdbb890d1fbf15b', '无法续跑'), err, status.sessionId!))
  }

  const handleShowCurrentReport = async () => {
    if (status.sessionId != null) {
      try { await showImportRecord(status.sessionId) }
      catch (error) { reportImportFailure(new SfFeedbackText('/source_5956cfe1a348241aa60c012d', '无法读取原记录'), error, status.sessionId) }
    }
  }

  const handleOpenCodexReview = async (session: ImportSession) => {
    if (!session.merged?.codexCandidates?.length || session.codexAdoption ||
      session.status !== 'done' || !session.chunks.every(chunk => chunk.durableParse?.confirmation)) return
    try {
      if (session.id == null) throw new ImportSessionUnavailableError()
      const original = await readImportSessionAuthorityV1(session.id, project.id!, session)
      const categories = await loadCodexImportCategoryOptions(original.targetScope, { includeDisplayPath: true })
      await readImportSessionAuthorityV1(session.id, project.id!, original)
      setCodexReview({ session, categories })
    } catch (error) {
      toast.error({render:renderSfFeedback(((sfFeedbackP07)=>new SfFeedbackText("/source_67583b2a695681cae0f0781d",`加载词条分类失败：${sfFeedbackP07}`,{p0:sfFeedbackP07}))((error instanceof Error ? ((sfTaggedCause5)=>sfTaggedFailureParameter(sfTaggedCause5,`${(sfTaggedCause5.message)}`))(error) : ((sfTaggedString3,sfTaggedCause6)=>sfTaggedFailureParameter(sfTaggedCause6,`${(sfTaggedString3(sfTaggedCause6))}`,"string"))(String,error))))})
    }
  }

  const handleConfirmCodex = async (
    session: ImportSession,
    candidates: import('../../lib/types').CodexImportCandidate[],
  ) => {
    const worldGroupId = session.importTarget === 'project'
      ? session.targetWorldGroupId ?? null
      : (project.enableMultiWorld ? targetWorldGroupId : null)
    if (project.enableMultiWorld && worldGroupId == null) {
      toast.error({render:renderSfFeedback(new SfFeedbackText("/source_0c9742e3be5231ecc3f64b97",'请先选择词条候选要写入的目标世界。'))})
      return
    }
    try {
      if (session.id == null) throw new ImportSessionUnavailableError()
      const result = await applyDocumentCodexReviewV1({
        projectId: project.id!, sessionId: session.id, expectedUpdatedAt: session.updatedAt,
        worldGroupId: worldGroupId ?? undefined,
      }, candidates)
      const fresh = await useImportSessionStore.getState().load(session.id)
      if (fresh) {
        setReportSession(current => current?.id === fresh.id ? fresh : current)
      }
      setCodexReview(null)
      clearReusable()
      const detail = result.errors.length ? `；${result.errors.slice(0, 2).join('；')}` : ''
      toast.success({render:renderSfFeedback(((sfFeedbackP08,sfFeedbackP12,sfFeedbackP22,sfFeedbackP3)=>new SfFeedbackText("/source_495a7c99719b09153c661728",`词条审查完成：新增 ${sfFeedbackP08}、补全 ${sfFeedbackP12}、跳过 ${sfFeedbackP22}${sfFeedbackP3}`,{p0:sfFeedbackP08,p1:sfFeedbackP12,p2:sfFeedbackP22,p3:sfFeedbackP3}))(`${(result.imported)}`,`${(result.updated)}`,`${(result.skipped)}`,`${(detail)}`))})
    } catch (error) {
      toast.error({render:renderSfFeedback(((sfFeedbackP09)=>new SfFeedbackText("/source_ab429825cde982303196eeef",`词条写入失败，候选仍保留：${sfFeedbackP09}`,{p0:sfFeedbackP09}))((error instanceof Error ? ((sfTaggedCause7)=>sfTaggedFailureParameter(sfTaggedCause7,`${(sfTaggedCause7.message)}`))(error) : ((sfTaggedString4,sfTaggedCause8)=>sfTaggedFailureParameter(sfTaggedCause8,`${(sfTaggedString4(sfTaggedCause8))}`,"string"))(String,error))))})
    }
  }

  const handleRestart = () => {
    if (status.sessionId) {
      clearChunkTexts(status.sessionId)
    }
    useImportStatusStore.getState().reset()
    setReportSession(null)
  }

  return (
    <div className="max-w-4xl p-6 space-y-4">
      {/* 顶部状态条：流水线跑起来后常驻显示 */}
      <ImportPipelineControls
        phase={phase}
        canResume={status.sessionId != null}
        onPause={() => { if (isPipelineRunning()) pausePipeline(); else admissionController.current?.abort() }}
        onResume={handleResumeCurrent}
        onCancel={handleCancelCurrent}
      />

      {/* 标题 + 介绍 */}
      <ImportDocIntro chunkSize={chunkSize} automaticChunking={automaticChunking}
        docxStructure={filename || rawText ? source.docxStructure : recovery.docxStructure} />

      {!!archives?.length && <details className="rounded-lg border border-border bg-bg-surface p-3 text-sm">
        <summary className="cursor-pointer"><SfProjectMessage id="/source_43fdac73ff91b4f072278cb7" params={{ p0: archives.length }} /></summary>
        <ul className="mt-2 max-h-48 space-y-1 overflow-auto">
          {archives.map(row => row.id != null && <li key={row.id}>
            <button type="button" className="break-all text-left text-accent hover:underline" onClick={() => {
              void showImportRecord(row.id!).catch(error => toast.error(error instanceof Error ? error.message : String(error)))
            }}>{row.filename}</button>
          </li>)}
        </ul>
      </details>}

      {/* 未完成会话提示 */}
      {unfinished && phase === 'idle' && (
        <ImportUnfinishedBanner
          unfinished={unfinished}
          restoringBlob={restoringBlob}
          blobRestored={blobRestored}
          hasRawText={hasSourceText}
          boundToOriginal={hasFrozenImportIdentityV1(unfinished)}
          onResume={handleResume}
          onResumeWithUploaded={handleResumeWithUploaded}
          onShowDetail={() => {
            if (unfinished.id != null) showImportRecord(unfinished.id).catch(error =>
              reportImportFailure(new SfFeedbackText('/source_5956cfe1a348241aa60c012d', '无法读取原记录'), error, unfinished.id))
          }}
          onDiscard={async () => {
            const ok = await dialog.confirm({
              title: renderSfFeedback(new SfFeedbackText("/source_42db826831e1baa40bf9f3e4",'放弃这个未完成任务？')),
              message: renderSfFeedback(new SfFeedbackText("/source_1b049fe6c0d992929c894adc",'已入库数据不会被删除。')),
              confirmText: renderSfFeedback(new SfFeedbackText("/source_20964c8ed34f10d42e9b538d",'放弃任务')),
              tone: 'danger',
            })
            if (!ok) return
            try {
              await useImportSessionStore.getState().deleteSession(unfinished.id!)
              clearChunkTexts(unfinished.id!)
              clearUnfinished()
            } catch (error) {
              toast.error({render:renderSfFeedback(((sfFeedbackP010)=>new SfFeedbackText("/source_9cf04128717455c1c9c6fcca",`放弃任务失败：${sfFeedbackP010}`,{p0:sfFeedbackP010}))((error instanceof Error ? ((sfTaggedCause9)=>sfTaggedFailureParameter(sfTaggedCause9,`${(sfTaggedCause9.message)}`))(error) : ((sfTaggedString5,sfTaggedCause10)=>sfTaggedFailureParameter(sfTaggedCause10,`${(sfTaggedString5(sfTaggedCause10))}`,"string"))(String,error))))})
            }
          }}
        />
      )}

      {/* 解析一次·多次落地:已完成会话可复用解析,直接做项目参考分析(不重新解析) */}
      {reusable && phase === 'idle' && !unfinished && (
        <ImportReusableSessionBanner
          session={reusable}
          applying={applyingReuse}
          originalTextAvailable={hasChunkTexts(reusable.id!)}
          onApplyProject={handleReuseToProject}
          onApplyReference={handleReuseToReference}
          onReviewCodex={() => handleOpenCodexReview(reusable)}
          onRestoreOriginal={reusable.publishedReferenceId && reusable.analysisDepth === 'deep' &&
            !hasChunkTexts(reusable.id!) && hasSourceText ? () => { void restoreOriginalFromUpload(reusable) } : undefined}
          onShowReport={() => {
            if (reusable.id != null) showImportRecord(reusable.id).catch(error =>
              reportImportFailure(new SfFeedbackText('/source_5956cfe1a348241aa60c012d', '无法读取原记录'), error, reusable.id))
          }}
          onIgnore={clearReusable}
        />
      )}

      {/* 上传区 */}
      {phase === 'idle' && (<>
        <ImportUploadZone
          filename={filename}
          rawText={rawText}
          totalChars={totalChars} hasSourceText={hasSourceText} largePreview={!!blobTextSource} onCancelRead={cancelFileRead}
          loadingFile={loadingFile || creatingOriginal}
          fileError={fileError}
          extractInfo={extractInfo}
          chunkSize={chunkSize}
          automaticChunking={automaticChunking}
          previewPlans={previewPlans}
          onFile={handleFile}
          onRawTextChange={handleRawTextChange}
          onStart={() => { if (!creatingOriginal) void prepareScopedConfirmation() }}
        />
        <div className="mt-3 space-y-1">
          {textLayerBlocked && <button type="button" disabled={loadingFile || creatingOriginal}
            onClick={() => { void archiveSelectedOriginal() }} className="mr-2 rounded border border-border px-3 py-2 text-sm text-accent disabled:opacity-50">
            <SfProjectMessage id="/source_8cac7f1abff6570e9fb8aca8" />
          </button>}
          <button type="button" disabled={loadingFile || creatingOriginal || !hasSourceText || !!fileError}
            onClick={() => { void importOriginalNovel() }} className="px-3 py-2 text-sm text-accent border border-border rounded disabled:opacity-50">
            {creatingOriginal ? <SfProjectMessage2 id="/source_48515f68369ecfc288cd8b3c" /> : <SfProjectMessage2 id="/source_5cafeea617fa4c75de8c13cd" />}
          </button>
          {allowCurrentOriginalImport && <button type="button" disabled={loadingFile || creatingOriginal || !hasSourceText || !!fileError}
            onClick={() => { void importOriginalNovel('current') }} className="ml-2 px-3 py-2 text-sm text-accent border border-border rounded disabled:opacity-50">
            <SfProjectMessage id="/source_a47e7cc499cc05df1c2201a2" /></button>}
          <p className="text-xs text-text-muted"><SfProjectMessage id="/source_482a15d62d6e034a3cf3e9af" /></p>
        </div>
      </>)}

      {/* 运行时：进度面板 + 活动日志 */}
      {phase !== 'idle' && (
        <ImportRuntimeView
          phase={phase}
          fatalError={status.fatalCopy ? status.fatalCopy.formatNative(lang) : status.fatalError}
          failedChunks={status.failedChunks}
          onRetryFailed={handleRetryFailed}
          onShowReport={handleShowCurrentReport}
          onRestart={handleRestart}
        />
      )}

      {/* Confirm Modal */}
      {showConfirm && plans && (
        <ImportConfirmModal
          filename={filename || copy.text('/source_17f12081cd8b16d33cb4a017')}
          totalChars={totalChars}
          chunks={plans}
          chunkSize={chunkSize}
          automaticChunking={automaticChunking}
          onAutomaticChunkingChange={handleAutomaticChunkingChange}
          volumeDetect={volumeDetect}
          worldGroups={project.enableMultiWorld ? worldGroups : []}
          targetWorldGroupId={targetWorldGroupId}
          onTargetWorldGroupChange={setTargetWorldGroupId}
          onChunkSizeChange={handleChunkSizeChange}
          onConfirm={handleConfirmStart}
          onCancel={closeConfirm}
          sameNameConflicts={sameNameConflicts}
          referenceDuplicates={referenceDuplicates}
        />
      )}

      {/* Report Modal */}
      {reportSession && reportInCurrentWork && (
        <ImportReportModal
          session={reportSession}
          onRetryFailed={handleRetryFailed}
          onClose={handleCloseReport}
          onDiscard={handleDiscardSession}
          onDownloadOriginal={() => { void handleDownloadOriginal() }}
          evidence={reportEvidence}
          onStartAnalysis={reportSession.publishedReferenceId && reportSession.referenceAnalysisStartedAt == null
            ? handleStartPublishedAnalysis : undefined}
          review={reportEvidence?.candidate && reportEvidence.candidate.sessionId === reportSession.id && reportEvidence.state === 'awaiting_confirmation'
            ? { candidate: reportEvidence.candidate, raw: reportEvidence.raw,
              canConfirm: hasChunkTexts(reportSession.id!), onConfirm: handleConfirmCandidate }
            : undefined}
          onReviewCodex={reportSession.status === 'done' && reportSession.chunks.every(chunk => chunk.durableParse?.confirmation) && (reportSession.merged?.codexCandidates?.length || 0) > 0
            ? () => handleOpenCodexReview(reportSession)
            : undefined}
          onNavigate={onNavigate && (() => {
            // 当前项目 → 跳设定库(世界观起源);项目参考 → 跳项目参考页
            onNavigate(reportSession.importTarget === 'reference' ? 'references' : 'worldview-origin')
            handleCloseReport()
          })}
        />
      )}
      {codexReview && (
        <CodexImportReviewModal
          filename={codexReview.session.filename}
          candidates={codexReview.session.merged?.codexCandidates || []}
          categories={codexReview.categories}
          // 032-L1-d-CODEX-MULTIWORLD：把冻结会话的目标 scope 与本次实际写入的世界组口径交给模态，
          // 与 handleConfirmCodex 的 worldGroupId 计算保持一致（避免跨世界误报）。
          targetScope={codexReview.session.targetScope}
          targetWorldGroupId={codexReview.session.importTarget === 'project'
            ? (codexReview.session.targetWorldGroupId ?? null)
            : (project.enableMultiWorld ? targetWorldGroupId : null)}
          onConfirm={candidates => handleConfirmCodex(codexReview.session, candidates)}
          onCancel={() => setCodexReview(null)}
        />
      )}
    </div>
  )
}
