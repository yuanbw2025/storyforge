import { useTranslation } from '../../i18n'
import { renderProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyText, captureProjectCopyParameter, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { projectUiMessageParameter, type ProjectUiMessage } from '../../i18n/project-message-state'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  abandonStyleLearningRunV1,
  adoptStyleLearningCandidateV1,
  generateStyleLearningCandidateV1,
  readPendingStyleLearningCandidateV1,
  readRecoverableStyleLearningRunV1,
  rejectStyleLearningCandidateV1,
  type StyleLearningCandidateV1,
} from '../../lib/agent/run/style-learning-durable'
import type { AIConfig } from '../../lib/types'
import { resolveScopeLike } from '../../lib/workspace/scope'

export interface StyleLearningLaneState {
  candidate: StyleLearningCandidateV1 | null
  runId: number | null
  busy: boolean
  message: string | null
  unsafeRunId: number | null
  adoptionPending: boolean
}

type RetainedLaneState = Omit<StyleLearningLaneState, 'message'> & { message: ProjectUiMessage | null }

interface Options {
  projectId: number
  aiConfig: AIConfig
  onCommitted: () => void | Promise<void>
  onError: (message: ProjectUiMessage) => void
}

const emptyLane = (): RetainedLaneState => ({
  candidate: null,
  runId: null,
  busy: false,
  message: null,
  unsafeRunId: null,
  adoptionPending: false,
})

const recoveringLane = (): RetainedLaneState => ({
  ...emptyLane(),
  busy: true,
  message: new ProjectCopyText("/source_245e4149de908a008c678d1f", '正在检查可恢复的文风学习运行…'),
})

function messageOf(error: unknown): string | ProjectCopyFragment {
  return projectUiMessageParameter(error, error instanceof Error ? error.message : String(error))
}

export function useStyleLearningAI(options: Options) {
  useTranslation()
  const { projectId, aiConfig, onCommitted, onError } = options
  const [lane, setLane] = useState<RetainedLaneState>(recoveringLane)
  const laneRef = useRef(lane)
  const generationRef = useRef(0)
  const onCommittedRef = useRef(onCommitted)
  const onErrorRef = useRef(onError)
  laneRef.current = lane
  onCommittedRef.current = onCommitted
  onErrorRef.current = onError

  const recover = useCallback(async (): Promise<RetainedLaneState> => {
    const scope = await resolveScopeLike(projectId)
    const pending = await readPendingStyleLearningCandidateV1({ scope })
    if (pending) {
      return {
        candidate: pending.candidate,
        runId: pending.snapshot.run.id,
        busy: false,
        message: new ProjectCopyText("/source_8383fdfe9379ceda4b805cef", '已恢复待确认文风候选；没有重复调用模型。'),
        unsafeRunId: null,
        adoptionPending: false,
      }
    }
    const recoverable = await readRecoverableStyleLearningRunV1({ scope })
    if (recoverable?.safeToResume && recoverable.candidate) {
      return {
        candidate: recoverable.candidate,
        runId: recoverable.snapshot.run.id,
        busy: false,
        message: recoverable.adoptionPending
          ? new ProjectCopyText("/source_b10cd6cc7c2753b6b8318839", '采纳意图已冻结；继续确认会沿原运行幂等收敛。')
          : new ProjectCopyText("/source_8383fdfe9379ceda4b805cef", '已恢复待确认文风候选；没有重复调用模型。'),
        unsafeRunId: null,
        adoptionPending: !!recoverable.adoptionPending,
      }
    }
    if (recoverable && !recoverable.safeToResume) {
      return {
        ...emptyLane(),
        message: new ProjectCopyText("/source_caa00177ea3d2a4ffbea47d0", '上次学习停在模型结果不可判定窗口，系统不会自动重试。请先放弃旧运行。'),
        unsafeRunId: recoverable.snapshot.run.id,
      }
    }
    return emptyLane()
  }, [projectId])

  useEffect(() => {
    let cancelled = false
    generationRef.current++
    setLane(recoveringLane())
    void recover()
      .then(next => { if (!cancelled) setLane(next) })
      .catch(error => {
        if (!cancelled) {
          setLane(emptyLane())
          onErrorRef.current(((p0) => new ProjectCopyText("/source_24520ec64753cc94ac57a05e", `文风学习恢复失败：${p0}。`, {p0}))(captureProjectCopyParameter(messageOf(error))))
        }
      })
    return () => { cancelled = true }
  }, [recover])

  const runRequest = useCallback(async (chapterIds: readonly number[], retrying = false) => {
    const current = laneRef.current
    if (!retrying && (current.busy || current.candidate || current.unsafeRunId != null)) return
    const token = ++generationRef.current
    setLane({ ...emptyLane(), busy: true, message: new ProjectCopyText("/source_5076833626205bea548f2b32", '正在从登记 Context 生成持久候选…') })
    try {
      const generated = await generateStyleLearningCandidateV1({
        scope: await resolveScopeLike(projectId),
        chapterIds,
        aiConfig,
      })
      if (generationRef.current !== token) return
      setLane({
        candidate: generated.candidate,
        runId: generated.snapshot.run.id,
        busy: false,
        message: new ProjectCopyText("/source_180341162571d4f93703c6ef", '候选已持久化；确认前不会修改或开启正式文风画像。'),
        unsafeRunId: null,
        adoptionPending: false,
      })
    } catch (error) {
      if (generationRef.current !== token) return
      const recovered = await recover().catch(() => emptyLane())
      const message = messageOf(error)
      setLane({ ...recovered, busy: false, message: recovered.message ?? message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_471ce3dcb1effa0267ee8c65", `文风学习失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [aiConfig, projectId, recover])

  const accept = useCallback(async () => {
    const current = laneRef.current
    if (current.busy || current.runId == null || !current.candidate) return
    setLane({ ...current, busy: true, message: new ProjectCopyText("/source_c05556af63fc870a6de620ed", '正在确认写入并执行终验…') })
    try {
      await adoptStyleLearningCandidateV1({
        scope: await resolveScopeLike(projectId),
        runId: current.runId,
      })
      await onCommittedRef.current()
      setLane({ ...emptyLane(), message: new ProjectCopyText("/source_fe288aaf9bf148743e015dca", '文风画像已确认写入并完成终验。') })
    } catch (error) {
      const recovered = await recover().catch(() => current)
      const message = messageOf(error)
      setLane({ ...recovered, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_3fa5dc9172f76eff6399720a", `文风画像确认失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId, recover])

  const reject = useCallback(async () => {
    const current = laneRef.current
    if (current.busy || current.runId == null || !current.candidate || current.adoptionPending) return
    setLane({ ...current, busy: true })
    try {
      await rejectStyleLearningCandidateV1({
        scope: await resolveScopeLike(projectId),
        runId: current.runId,
      })
      setLane({ ...emptyLane(), message: new ProjectCopyText("/source_94f40061408185d5286cea7a", '候选已拒绝；正式文风画像没有变化。') })
    } catch (error) {
      const message = messageOf(error)
      setLane({ ...current, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_fca335c6bd117a61cd685dcf", `文风候选拒绝失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId])

  const retry = useCallback(async () => {
    const current = laneRef.current
    if (!current.candidate || current.runId == null || current.busy || current.adoptionPending) return
    const chapterIds = current.candidate.request.chapterIds
    setLane({ ...current, busy: true, message: new ProjectCopyText("/source_9a3295264b3129881f35c850", '正在拒绝旧候选…') })
    try {
      await rejectStyleLearningCandidateV1({
        scope: await resolveScopeLike(projectId),
        runId: current.runId,
      })
      setLane(emptyLane())
      await runRequest(chapterIds, true)
    } catch (error) {
      const message = messageOf(error)
      setLane({ ...current, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_c2dc067757e2ea025a833f66", `文风学习重试失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId, runRequest])

  const abandonUnsafe = useCallback(async () => {
    const current = laneRef.current
    if (current.busy || current.unsafeRunId == null) return
    setLane({ ...current, busy: true })
    try {
      await abandonStyleLearningRunV1({
        scope: await resolveScopeLike(projectId),
        runId: current.unsafeRunId,
      })
      setLane({ ...emptyLane(), message: new ProjectCopyText("/source_f343d99cbe8d5904c8f0fdfd", '已放弃结果不可判定的旧运行，可以重新学习。') })
    } catch (error) {
      const message = messageOf(error)
      setLane({ ...current, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_90cbb64d8f2f838d78d692c2", `文风学习旧运行放弃失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId])

  const present = (value: RetainedLaneState): StyleLearningLaneState => ({ ...value, message: value.message === null ? null : renderProjectUiMessage(value.message)() })
  return { lane: present(lane), run: runRequest, accept, reject, retry, abandonUnsafe }
}
