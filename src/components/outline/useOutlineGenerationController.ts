import { useProjectMessageState, renderProjectUiMessage, preserveProjectUiMessage } from '../../i18n/project-message-state'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText, captureProjectCopyParameter } from '../../i18n/project-copy-value'
import { projectUiMessageParameter, type ProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { getLang, type LangCode } from '../../i18n'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from '../../i18n/author-save'
import { captureOutlineRequestInstructionsV1, type OutlineRequestInstructionsV1 } from '../../lib/outline/prompt-instructions'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import type { RunOptions } from '../../lib/ai/adapters/outline-adapter'
import {
  prepareGenerationNode,
  runGenerationNode,
  type PreparedGenerationNode,
} from '../../lib/generation/generation-node'
import {
  findGenerationTargetVolume,
  outlineGenerationTargetError,
} from '../../lib/outline/generation-plan'
import {
  createOutlineGenerationNode,
  OutlineGenerationSkipError,
} from '../../lib/outline/generation-node'
import {
  decodeGenerationOperation,
  encodeGenerationOperation,
  outlineGenerationModuleKey,
  type OutlineGenerationRequest,
  type PreparedGenerationContext,
} from '../../lib/outline/generation-request'
import type { GenerationMode, ChunkedGenerationConfig } from '../../lib/outline/generation-modes'
import type { AssembleContextResult } from '../../lib/registry/types'
import {
  adoptOutlineGenerationCandidateV1,
  createOutlineGenerationTraceV1,
  rejectOutlineGenerationCandidateV1,
  recoverPendingOutlineGenerationAdoptionsV1,
  restoreLatestOutlineGenerationCandidateV1,
  staleOutlineGenerationCandidateV1,
  type OutlineGenerationTraceV1,
  type OutlineGenerationCandidateV1,
  type OutlineGenerationAdoptionIntentV1,
} from '../../lib/outline/harness'
import type { ChatMessage, OutlineNode, Project, Work } from '../../lib/types'
import type { AgentExecutionBoundaryV1 } from '../../lib/types'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import {
  assertWorkspaceContentRevisionFreshV1,
  captureWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../../lib/authoring/content-revision'
import { resolveScopeLike } from '../../lib/workspace/scope'

type GenerationAI = Pick<
  UseAIStreamReturn,
  'isStreaming' | 'operation' | 'output' | 'reset' | 'restore' | 'setOperation' | 'start'
>

interface Options {
  project: Project
  work: Work | null
  nodes: OutlineNode[]
  volumes: OutlineNode[]
  hint: string
  runOptions: RunOptions
  ai: GenerationAI
  assembleContext: (
    request: OutlineGenerationRequest,
    worldGroupId: number | null,
    outlineNodeId?: number | null,
    priorOutlineCandidateText?: string,
    instructionLocale?: LangCode,
  ) => Promise<AssembleContextResult>
  openPromptPanel: () => void
  clearPreview: () => void
  onInfo: (message: ProjectUiMessage) => void
  onError: (message: ProjectUiMessage) => void
  onOutlineRecovered?: () => Promise<void>
  executionBoundary?: AgentExecutionBoundaryV1
}

export function useOutlineGenerationController({
  project,
  work,
  nodes,
  volumes,
  hint,
  runOptions,
  ai,
  assembleContext,
  openPromptPanel,
  clearPreview,
  onInfo,
  onError,
  onOutlineRecovered,
  executionBoundary = 'formal',
}: Options) {
  const [activeModuleKey, setActiveModuleKey] = useState<'outline.volume' | 'outline.chapter'>('outline.volume')
  const [pendingRequest, setPendingRequest] = useState<OutlineGenerationRequest | null>(null)
  const [preparedContext, setPreparedContext] = useState<PreparedGenerationContext | null>(null)
  const [contextLoading, setContextLoading] = useState(false)
  const [contextError, setContextError] = useProjectMessageState('')
  const [transparentMode, setTransparentModeState] = useState(false)
  const [promptReviewOpen, setPromptReviewOpen] = useState(false)
  const [activeCandidate, setActiveCandidate] = useState<OutlineGenerationCandidateV1 | null>(null)
  const [adoptionRecoveryRequired, setAdoptionRecoveryRequired] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [executionError, setExecutionError] = useProjectMessageState('')
  const executionBusyRef = useRef(false)
  const rejectionBusyRef = useRef(false)
  const contextRequestRef = useRef(0)
  const ownerKey = project.id != null && work?.id != null ? `${project.id}:${work.worldId}:${work.id}` : ''
  const currentOwnerRef = useRef(ownerKey)
  currentOwnerRef.current = ownerKey
  const candidateOwnerRef = useRef<string | null>(null)
  const restorationRef = useRef<{
    key: string
    applied: boolean
    promise: Promise<{ recovery: Awaited<ReturnType<typeof recoverPendingOutlineGenerationAdoptionsV1>>; candidate: OutlineGenerationCandidateV1 | null }>
  } | null>(null)
  const restoreCallbacksRef = useRef({ ai, onError, onInfo, onOutlineRecovered, clearPreview })
  restoreCallbacksRef.current = { ai, onError, onInfo, onOutlineRecovered, clearPreview }

  const moduleKey: 'outline.volume' | 'outline.chapter' = pendingRequest
    ? outlineGenerationModuleKey(pendingRequest)
    : ai.operation?.startsWith('outline.chapter')
      ? 'outline.chapter'
      : ai.operation?.startsWith('outline.volume')
        ? 'outline.volume'
        : activeModuleKey

  const buildNode = useCallback((request: OutlineGenerationRequest, instructions?: OutlineRequestInstructionsV1) => (
    work ? createOutlineGenerationNode({
      request,
      project,
      work,
      nodes,
      volumes,
      hint,
      runOptions: instructions ? { ...runOptions, instructions } : runOptions,
      ai,
    }) : null
  ), [ai, hint, nodes, project, runOptions, volumes, work])

  const preparedNodeResult = useMemo<{
    prepared: PreparedGenerationNode | null
    error: ProjectUiMessage
  }>(() => {
    if (!pendingRequest || !preparedContext) return { prepared: null, error: '' }
    if (preparedContext.operation !== encodeGenerationOperation(pendingRequest)) {
      return { prepared: null, error: '' }
    }
    try {
      return {
        prepared: (() => {
          const node = buildNode(pendingRequest, preparedContext.instructions)
          if (!node) throw new SfProjectCopyError("/source_528fcb3546d0fc0e463f771b", '当前作品尚未加载。')
          return prepareGenerationNode(node, preparedContext.assembled)
        })(),
        error: '',
      }
    } catch (error) {
      return {
        prepared: null,
        error: error instanceof Error ? projectUiMessageParameter(error, error.message) : new ProjectCopyText("/source_230a423613d9e41a1fce02e9", '无法装配最终提示词'),
      }
    }
  }, [buildNode, pendingRequest, preparedContext])

  const executeCore = useCallback(async (
    request: OutlineGenerationRequest,
    contextSnapshot?: AssembleContextResult | null,
    preparedSnapshot?: PreparedGenerationNode | null,
    messageOverride?: ChatMessage[],
    contentRevisionSnapshot?: WorkspaceContentRevisionVectorV1,
    instructionSnapshot?: OutlineRequestInstructionsV1,
  ) => {
    const instructionPreparation = instructionSnapshot ? Promise.resolve(instructionSnapshot) : captureOutlineRequestInstructionsV1(outlineGenerationModuleKey(request), getLang())
    let instructions: OutlineRequestInstructionsV1
    if (restorationRef.current) restorationRef.current.applied = true
    try {
      instructions = await instructionPreparation
      await flushPendingEditsV1()
    } catch (error) {
      onError(error instanceof Error ? projectUiMessageParameter(error, error.message) : new ProjectCopyText("/source_d2f1d573692a2038533faf57", '作者编辑保存失败，已阻止正式生成。'))
      return
    }
    const targetError = outlineGenerationTargetError(request, nodes, volumes, instructions)
    if (targetError) {
      ai.reset()
      onError(targetError)
      return
    }

    if (activeCandidate && candidateOwnerRef.current === ownerKey) {
      try {
        await staleOutlineGenerationCandidateV1(activeCandidate)
        setActiveCandidate(null)
        setAdoptionRecoveryRequired(false)
      } catch (error) {
        ai.reset()
        onError(((p0) => new ProjectCopyText("/source_6656693e6f59700a310b0fb1", `旧候选无法安全标旧，已阻止新生成：${p0}。`, {p0}))(captureProjectCopyParameter(error instanceof Error ? projectUiMessageParameter(error, error.message) : new ProjectCopyText("/source_13a46616e16fe5e684349b20", '未知错误'))))
        return
      }
    }
    setActiveModuleKey(outlineGenerationModuleKey(request))
    ai.setOperation(encodeGenerationOperation(request))
    clearPreview()

    let generationTrace: OutlineGenerationTraceV1 | undefined
    try {
      const targetVolume = findGenerationTargetVolume(request, nodes, volumes)
      const targetWorldGroupId = targetVolume?.worldGroupId ?? null
      const scope = await resolveScopeLike(project.id!)
      const contentRevision = contentRevisionSnapshot ?? await captureWorkspaceContentRevisionV1({
        scope,
        worldGroupId: targetWorldGroupId,
      })
      const assembled = contextSnapshot
        ?? await assembleContext(request, targetWorldGroupId, targetVolume?.id, undefined, instructions.locale)
      await assertWorkspaceContentRevisionFreshV1(contentRevision, {
        scope,
        worldGroupId: targetWorldGroupId,
      })
      const node = buildNode(request, instructions)
      if (!node) throw new SfProjectCopyError("/source_528fcb3546d0fc0e463f771b", '当前作品尚未加载。')
      const prepared = preparedSnapshot ?? prepareGenerationNode(node, assembled)
      generationTrace = await createOutlineGenerationTraceV1({
        projectId: project.id!,
        worldGroupId: targetWorldGroupId,
        request,
        assembled,
        executionBoundary,
        contentRevision,
        parserLocale: instructions.locale,
      })
      const result = await runGenerationNode(node, prepared, {
        messages: messageOverride,
        shadowTrace: generationTrace,
        traceFailureMode: executionBoundary === 'formal' ? 'throw' : 'ignore',
      })
      if (result.gate?.status === 'blocked') {
        if (currentOwnerRef.current === ownerKey) setExecutionError(result.gate.issues.map(issue => issue.message ?? issue.code).join('；') || new ProjectCopyText("/source_0ef77d44f6b06df536a766de", '大纲结果未通过校验，原响应已保留。'))
        await generationTrace?.terminateRun({
          status: 'failed',
          code: result.gate.issues.map(issue => issue.code).join(',') || 'outline_generation_gate_blocked',
        })
      }
      if (result.gate?.status !== 'blocked' && result.output.trim()) {
        const candidate = await generationTrace.persistCandidate(result.output)
        if (executionBoundary === 'formal' && !candidate) {
          throw new SfProjectCopyError("/source_55a66fe8294cdb2399bbe23f", '正式大纲结果缺少 durable candidate，已阻止预览与采纳。')
        }
        if (currentOwnerRef.current === ownerKey) {
          candidateOwnerRef.current = ownerKey
          setActiveCandidate(candidate)
          setAdoptionRecoveryRequired(false)
        }
      }
    } catch (error) {
      if (error instanceof OutlineGenerationSkipError) {
        ai.reset()
        if (error.informational || error.message.includes('无需继续生成')) onInfo(preserveProjectUiMessage(error, error.message))
        else onError(preserveProjectUiMessage(error, error.message))
        return
      }
      let terminationError: unknown
      try {
        await generationTrace?.terminateRun({
          status: error instanceof Error && error.name === 'AbortError' ? 'cancelled' : 'failed',
          code: error instanceof Error ? error.message : 'outline_generation_failed',
        })
      } catch (traceError) {
        terminationError = traceError
      }
      console.error('[Outline] 准备生成失败:', error)
      ai.reset()
      const primary = error instanceof Error ? projectUiMessageParameter(error, error.message) : new ProjectCopyText("/source_13a46616e16fe5e684349b20", '未知错误')
      const suffix = terminationError
        ? ((p0) => new ProjectCopyText("/source_5685ac6b52afd84e1125e437", `；终止证据也未能写入：${p0}`, {p0}))(captureProjectCopyParameter(terminationError instanceof Error ? projectUiMessageParameter(terminationError, terminationError.message) : new ProjectCopyText("/source_13a46616e16fe5e684349b20", '未知错误')))
        : ''
      const message = isKnownAuthorSaveFailure(error) && !terminationError
        ? authorSaveFailureText(getLang(), error) : ((p0, p1) => new ProjectCopyText("/source_26cc3aa102a68ea132975251", `准备大纲生成时出错：${p0}${p1}。`, {p0, p1}))(captureProjectCopyParameter(primary), captureProjectCopyParameter(suffix))
      if (currentOwnerRef.current === ownerKey) setExecutionError(message)
      onError(message)
    }
  }, [activeCandidate, ai, assembleContext, buildNode, clearPreview, executionBoundary, nodes, onError, onInfo, ownerKey, project.id, volumes, setExecutionError])

  const execute = useCallback(async (...args: Parameters<typeof executeCore>) => {
    if (executionBusyRef.current) return
    executionBusyRef.current = true; setExecuting(true); setExecutionError('')
    try { await executeCore(...args) }
    finally { executionBusyRef.current = false; setExecuting(false) }
  }, [executeCore, setExecutionError])

  useEffect(() => {
    if (!ownerKey || project.id == null || work?.id == null || ai.isStreaming) return
    const scope = { projectId: project.id, worldId: work.worldId, workId: work.id }
    const key = `${ownerKey}:${executionBoundary}`
    let restoration = restorationRef.current
    if (!restoration || restoration.key !== key) {
      const promise = recoverPendingOutlineGenerationAdoptionsV1(scope).then(async recovery => ({ recovery, candidate: await restoreLatestOutlineGenerationCandidateV1(scope) }))
      restoration = { key, applied: false, promise }
      restorationRef.current = restoration
      candidateOwnerRef.current = null
      setActiveCandidate(null); setAdoptionRecoveryRequired(false)
      restoreCallbacksRef.current.clearPreview()
    }
    if (restoration.applied) return
    const request = restoration
    let cancelled = false
    void request.promise.then(async ({ recovery, candidate }) => {
      if (cancelled || request.applied || restorationRef.current !== request || currentOwnerRef.current !== ownerKey) return
      const callbacks = restoreCallbacksRef.current
      if (recovery.recoveredRunIds.length > 0) {
        await callbacks.onOutlineRecovered?.()
        if (cancelled || currentOwnerRef.current !== ownerKey) return
        callbacks.onInfo(((p0) => new ProjectCopyText("/source_46d994d0c8a9e972afacf17a", `已恢复 ${p0} 个确认后中断的大纲写入。`, {p0}))(captureProjectCopyParameter(recovery.recoveredRunIds.length)))
      }
      if (recovery.failed.length > 0) callbacks.onError(((p0) => new ProjectCopyText("/source_d1fc8710c65d1fa6507ee641", `有 ${p0} 个已确认的大纲写入无法自动恢复，请保留当前作品并查看诊断。`, {p0}))(captureProjectCopyParameter(recovery.failed.length)))
      request.applied = true
      if (candidate) {
        candidateOwnerRef.current = ownerKey
        setActiveCandidate(candidate); setAdoptionRecoveryRequired(false)
        const restoredRequest = decodeGenerationOperation(candidate.operation)
        if (restoredRequest) setActiveModuleKey(outlineGenerationModuleKey(restoredRequest))
        if (!callbacks.ai.output) {
          callbacks.ai.restore({ output: candidate.output, operation: candidate.operation })
          callbacks.onInfo(new ProjectCopyText("/source_7f658412de1c9fe68cca8edb", '已恢复刷新前尚未确认的大纲候选。'))
        }
      }
    }).catch(error => {
      if (cancelled || currentOwnerRef.current !== ownerKey) return
      const message = error instanceof Error ? projectUiMessageParameter(error, error.message) : new ProjectCopyText("/source_13a46616e16fe5e684349b20", '未知错误')
      restoreCallbacksRef.current.onError(((p0) => new ProjectCopyText("/source_807fd8167120e7e5851555d4", `大纲 durable 恢复失败：${p0}。请勿重复采纳，保留作品以供诊断。`, {p0}))(captureProjectCopyParameter(message)))
    })
    return () => { cancelled = true }
  }, [ai.isStreaming, executionBoundary, ownerKey, project.id, work?.id, work?.worldId])

  useEffect(() => () => { contextRequestRef.current += 1 }, [ownerKey])

  const reportContextError = useCallback((error: unknown) => {
    setContextError(isKnownAuthorSaveFailure(error) ? authorSaveFailureText(getLang(), error) : error instanceof Error ? projectUiMessageParameter(error, error.message) : new ProjectCopyText("/source_13a46616e16fe5e684349b20", '未知错误'))
  }, [setContextError])

  const prepare = useCallback(async (request: OutlineGenerationRequest) => {
    const instructionPreparation = captureOutlineRequestInstructionsV1(outlineGenerationModuleKey(request), getLang())
    const requestId = contextRequestRef.current + 1
    contextRequestRef.current = requestId
    const operation = encodeGenerationOperation(request)
    setActiveModuleKey(outlineGenerationModuleKey(request))
    setPendingRequest(request)
    setPreparedContext(null)
    setContextLoading(true)
    setContextError('')
    setTransparentModeState(false)
    setPromptReviewOpen(false)
    openPromptPanel()
    clearPreview()

    try {
      const instructions = await instructionPreparation
      await flushPendingEditsV1()
      const targetVolume = findGenerationTargetVolume(request, nodes, volumes)
      const targetWorldGroupId = targetVolume?.worldGroupId ?? null
      const scope = await resolveScopeLike(project.id!)
      const contentRevision = await captureWorkspaceContentRevisionV1({
        scope,
        worldGroupId: targetWorldGroupId,
      })
      const assembled = await assembleContext(
        request,
        targetWorldGroupId,
        targetVolume?.id,
        undefined,
        instructions.locale,
      )
      await assertWorkspaceContentRevisionFreshV1(contentRevision, {
        scope,
        worldGroupId: targetWorldGroupId,
      })
      if (contextRequestRef.current !== requestId) return
      setPreparedContext({ operation, assembled, contentRevision, instructions })
    } catch (error) {
      if (contextRequestRef.current !== requestId) return
      reportContextError(error)
    } finally {
      if (contextRequestRef.current === requestId) setContextLoading(false)
    }
  }, [assembleContext, clearPreview, nodes, openPromptPanel, project.id, volumes, reportContextError, setContextError])

  const cancel = useCallback(() => {
    contextRequestRef.current += 1
    setPendingRequest(null)
    setPreparedContext(null)
    setContextLoading(false)
    setContextError('')
    setTransparentModeState(false)
    setPromptReviewOpen(false)
  }, [setContextError])

  // The extra read for fine-grained generation can race a real Canon edit.
  // Keep the request mounted until it passes so a retry needs fresh consent.
  const prepareChunkedStart = async (volumeId: number) => {
    if (pendingRequest?.kind !== 'chapters' || pendingRequest.volumeId !== volumeId
      || contextLoading || contextError || !preparedNodeResult.prepared
      || preparedContext?.operation !== encodeGenerationOperation(pendingRequest)) return null
    const volume = findGenerationTargetVolume(pendingRequest, nodes, volumes)
    if (!volume) return null
    const requestId = ++contextRequestRef.current
    const current = () => contextRequestRef.current === requestId && currentOwnerRef.current === ownerKey
    setContextLoading(true)
    try {
      await flushPendingEditsV1()
      if (!current()) return null
      const worldGroupId = volume.worldGroupId ?? null
      const scope = await resolveScopeLike(project.id!)
      const assembled = await assembleContext(pendingRequest, worldGroupId, volumeId, undefined, preparedContext.instructions?.locale)
      await assertWorkspaceContentRevisionFreshV1(preparedContext.contentRevision, { scope, worldGroupId })
      if (!current()) return null
      cancel()
      return { assembled, expectedContentRevision: preparedContext.contentRevision }
    } catch (error) {
      if (current()) {
        setPreparedContext(null)
        reportContextError(error)
      }
      return null
    } finally {
      if (current()) setContextLoading(false)
    }
  }

  const confirm = useCallback(async (mode?: GenerationMode, chunkedConfig?: ChunkedGenerationConfig) => {
    if (!pendingRequest || contextLoading || contextError || preparedNodeResult.error) return
    const operation = encodeGenerationOperation(pendingRequest)
    const contextSnapshot = preparedContext?.operation === operation
      ? preparedContext.assembled
      : null
    if (!contextSnapshot || !preparedNodeResult.prepared) return
    if (transparentMode) {
      setPromptReviewOpen(true)
      return
    }
    const request = pendingRequest.kind === 'chapters'
      ? { ...pendingRequest, mode, chunkedConfig }
      : pendingRequest
    setPendingRequest(null)
    setPreparedContext(null)
    await execute(
      request,
      contextSnapshot,
      preparedNodeResult.prepared,
      undefined,
      preparedContext!.contentRevision,
      preparedContext!.instructions,
    )
  }, [
    contextError,
    contextLoading,
    execute,
    pendingRequest,
    preparedContext,
    preparedNodeResult,
    transparentMode,
  ])

  const confirmMessages = useCallback(async (messages: ChatMessage[]) => {
    if (!pendingRequest || !promptReviewOpen || !preparedNodeResult.prepared) return
    const operation = encodeGenerationOperation(pendingRequest)
    const contextSnapshot = preparedContext?.operation === operation
      ? preparedContext.assembled
      : null
    if (!contextSnapshot) return
    const request = pendingRequest
    setPromptReviewOpen(false)
    setPendingRequest(null)
    setPreparedContext(null)
    await execute(
      request,
      contextSnapshot,
      preparedNodeResult.prepared,
      messages,
      preparedContext!.contentRevision,
      preparedContext!.instructions,
    )
  }, [
    execute,
    pendingRequest,
    preparedContext,
    preparedNodeResult,
    promptReviewOpen,
  ])

  const setTransparentMode = useCallback((enabled: boolean) => {
    setTransparentModeState(enabled)
    setPromptReviewOpen(false)
  }, [])

  const retry = useCallback(async () => {
    const request = decodeGenerationOperation(ai.operation)
    if (request) await execute(request)
  }, [ai.operation, execute])

  const adoptCandidate = useCallback(async (intent: OutlineGenerationAdoptionIntentV1) => {
    const candidate = activeCandidate
    if (!candidate || candidateOwnerRef.current !== ownerKey || currentOwnerRef.current !== ownerKey) throw new SfProjectCopyError("/source_47ccf3b101313cc9e7940c88", '当前没有属于本作品的可采纳大纲候选')
    if (executionBoundary !== 'formal') throw ((sfErrorP0) => new SfProjectCopyError("/source_10a06fb882317fcaaa65abf6", `${sfErrorP0} 大纲结果不可采纳`, {p0: sfErrorP0}))(`${(executionBoundary)}`)
    try {
      const result = await adoptOutlineGenerationCandidateV1({ candidate, intent })
      setActiveCandidate(null)
      setAdoptionRecoveryRequired(false)
      return result
    } catch (error) {
      setAdoptionRecoveryRequired(true)
      throw error
    }
  }, [activeCandidate, executionBoundary, ownerKey])

  const failAdoption = useCallback(async (reason: string) => {
    const candidate = activeCandidate
    if (!candidate) return
    if (adoptionRecoveryRequired) {
      onError(new ProjectCopyText("/source_307029b7ab41153ff4cb3af5", '该大纲采纳已进入恢复态，不能拒绝或覆盖；请刷新页面执行同一 Run 的幂等恢复。'))
      return
    }
    try {
      await rejectOutlineGenerationCandidateV1(candidate, reason)
    } catch (error) {
      const message = ((p0) => new ProjectCopyText("/source_7105efa8c913c45eaa553e2b", `未能保存拒绝回执：${p0}。原候选已保留，可在存储恢复后重试关闭。`, {p0}))(captureProjectCopyParameter(projectUiMessageParameter(error, error instanceof Error ? error.message : String(error))))
      setExecutionError(message); onError(message)
      return
    }
    setActiveCandidate(null)
  }, [activeCandidate, adoptionRecoveryRequired, onError, setExecutionError])

  const dismissCandidate = useCallback(async () => {
    if (rejectionBusyRef.current) return
    const candidate = activeCandidate
    if (candidate && (candidateOwnerRef.current !== ownerKey || currentOwnerRef.current !== ownerKey)) {
      onError(new ProjectCopyText("/source_b5f95ea94fd214b9937acce8", '该候选属于之前的作品，请返回原作品处理。')); return
    }
    if (adoptionRecoveryRequired) {
      onError(new ProjectCopyText("/source_df923625e25a0f730eaf1c14", '该大纲采纳已进入恢复态，不能关闭并丢弃；请刷新页面完成恢复。')); return
    }
    rejectionBusyRef.current = true
    try {
      if (candidate) await rejectOutlineGenerationCandidateV1(candidate, getProjectCopy().text("/source_44ae5b33c5191c04bc099f48"))
      setActiveCandidate(null); setExecutionError(''); clearPreview(); ai.reset()
    } catch (error) {
      const message = ((p0) => new ProjectCopyText("/source_7105efa8c913c45eaa553e2b", `未能保存拒绝回执：${p0}。原候选已保留，可在存储恢复后重试关闭。`, {p0}))(captureProjectCopyParameter(projectUiMessageParameter(error, error instanceof Error ? error.message : String(error))))
      setExecutionError(message); onError(message)
    } finally { rejectionBusyRef.current = false }
  }, [activeCandidate, adoptionRecoveryRequired, ai, clearPreview, onError, ownerKey, setExecutionError])

  return {
    parserLocale: activeCandidate?.parserLocale ?? preparedContext?.instructions?.locale,
    moduleKey,
    isFinalizing: executing && !ai.isStreaming,
    executionError,
    pendingRequest,
    preparedContext,
    preparedNode: preparedNodeResult.prepared,
    contextLoading,
    contextError: contextError || (preparedNodeResult.error ? renderProjectUiMessage(preparedNodeResult.error)() : ''),
    transparentMode,
    promptReviewOpen,
    prepare,
    prepareChunkedStart,
    cancel,
    confirm,
    confirmMessages,
    closePromptReview: () => setPromptReviewOpen(false),
    setTransparentMode,
    retry,
    canAdopt: executionBoundary === 'formal' && activeCandidate != null && candidateOwnerRef.current === ownerKey && !adoptionRecoveryRequired,
    adoptionRecoveryRequired,
    adoptCandidate,
    failAdoption,
    dismissCandidate,
  }
}
