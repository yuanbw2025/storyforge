import { useTranslation } from '../../i18n'
import { renderProjectUiMessage } from '../../i18n/project-message-state'
import { ProjectCopyText, captureProjectCopyParameter, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { projectUiMessageParameter, type ProjectUiMessage } from '../../i18n/project-message-state'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { AIConfig } from '../../lib/types'
import type { ReferenceDerivedModeV1 } from '../../lib/reference-analysis/derived-agent-baseline'
import {
  abandonReferenceDerivedRunV1,
  adoptReferenceDerivedCandidateV1,
  generateReferenceDerivedCandidateV1,
  readPendingReferenceDerivedCandidateV1,
  readRecoverableReferenceDerivedRunV1,
  rejectReferenceDerivedCandidateV1,
  type ReferenceDerivedCandidateV1,
} from '../../lib/agent/run/reference-derived-durable'
import { resolveScopeLike } from '../../lib/workspace/scope'

export interface ReferenceDerivedLaneState {
  candidate: ReferenceDerivedCandidateV1 | null
  runId: number | null
  busy: boolean
  message: string | null
  unsafeRunId: number | null
  adoptionPending: boolean
  progressRunId?: number
}

type RetainedLaneState = Omit<ReferenceDerivedLaneState, 'message'> & { message: ProjectUiMessage | null }

interface Options {
  projectId: number
  analysisRunId: number
  aiConfig: AIConfig
  onCommitted: (mode: ReferenceDerivedModeV1, resultJson: string) => void | Promise<void>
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
  message: new ProjectCopyText("/source_72cd0a51ad4c12287246ff28", '正在检查可恢复运行…'),
})

function messageOf(error: unknown): string | ProjectCopyFragment {
  return projectUiMessageParameter(error, error instanceof Error ? error.message : String(error))
}

export function useReferenceDerivedAI(options: Options) {
  useTranslation()
  const { projectId, analysisRunId, aiConfig, onCommitted, onError } = options
  const [summary, setSummary] = useState<RetainedLaneState>(recoveringLane)
  const [characters, setCharacters] = useState<RetainedLaneState>(recoveringLane)
  const summaryRef = useRef(summary)
  const charactersRef = useRef(characters)
  const generationRef = useRef({ summary: 0, characters: 0 })
  const onCommittedRef = useRef(onCommitted)
  const onErrorRef = useRef(onError)
  summaryRef.current = summary
  charactersRef.current = characters
  onCommittedRef.current = onCommitted
  onErrorRef.current = onError

  const lane = (mode: ReferenceDerivedModeV1) => mode === 'summary' ? summaryRef.current : charactersRef.current
  const setLane = useCallback((
    mode: ReferenceDerivedModeV1,
    next: RetainedLaneState | ((current: RetainedLaneState) => RetainedLaneState),
  ) => {
    const setter = mode === 'summary' ? setSummary : setCharacters
    setter(next)
  }, [])

  const recover = useCallback(async (mode: ReferenceDerivedModeV1): Promise<RetainedLaneState> => {
    const scope = await resolveScopeLike(projectId)
    const pending = await readPendingReferenceDerivedCandidateV1({ scope, mode, analysisRunId })
    if (pending) {
      return {
        candidate: pending.candidate,
        runId: pending.snapshot.run.id,
        busy: false,
        message: new ProjectCopyText("/source_b6e8f17ca0b3ba5d1eef0ea2", '已恢复待确认候选；没有重复调用模型。'),
        unsafeRunId: null,
        adoptionPending: false,
      }
    }
    const recoverable = await readRecoverableReferenceDerivedRunV1({ scope, mode, analysisRunId })
    if (recoverable?.safeToResume && recoverable.candidate) {
      return {
        candidate: recoverable.candidate,
        runId: recoverable.snapshot.run.id,
        busy: false,
        message: recoverable.adoptionPending
          ? new ProjectCopyText("/source_b10cd6cc7c2753b6b8318839", '采纳意图已冻结；继续确认会沿原运行幂等收敛。')
          : new ProjectCopyText("/source_b6e8f17ca0b3ba5d1eef0ea2", '已恢复待确认候选；没有重复调用模型。'),
        unsafeRunId: null,
        adoptionPending: !!recoverable.adoptionPending,
      }
    }
    if (recoverable?.safeToResume && recoverable.progress) {
      return { ...emptyLane(), progressRunId: recoverable.snapshot.run.id,
        message: new ProjectCopyText("/source_079a4479bc22daf791fb873e", '已恢复完整分批进度；再次生成会继续未处理范围，不重发已完成批次。') }
    }
    if (recoverable && !recoverable.safeToResume) {
      return {
        ...emptyLane(),
        message: new ProjectCopyText("/source_3f545c775ee67bf8031aee34", '上次运行的来源或指令已变化，或模型结果不可判定；系统不会自动重试，请先放弃旧运行。'),
        unsafeRunId: recoverable.snapshot.run.id,
      }
    }
    return emptyLane()
  }, [analysisRunId, projectId])

  useEffect(() => {
    let cancelled = false
    generationRef.current.summary++
    generationRef.current.characters++
    setSummary(recoveringLane())
    setCharacters(recoveringLane())
    void Promise.all([recover('summary'), recover('characters')])
      .then(([nextSummary, nextCharacters]) => {
        if (cancelled) return
        setSummary(nextSummary)
        setCharacters(nextCharacters)
      })
      .catch(error => {
        if (!cancelled) onErrorRef.current(((p0) => new ProjectCopyText("/source_925b7f9e24fad200383d1468", `参考派生 Agent 恢复失败：${p0}。`, {p0}))(captureProjectCopyParameter(messageOf(error))))
      })
    return () => { cancelled = true }
  }, [recover])

  const runRequest = useCallback(async (mode: ReferenceDerivedModeV1, retrying = false) => {
    const current = lane(mode)
    if (!retrying && (current.busy || current.candidate || current.unsafeRunId != null)) return
    const token = ++generationRef.current[mode]
    setLane(mode, { ...emptyLane(), busy: true, message: new ProjectCopyText("/source_5076833626205bea548f2b32", '正在从登记 Context 生成持久候选…') })
    try {
      const scope = await resolveScopeLike(projectId)
      const generated = await generateReferenceDerivedCandidateV1({
        scope,
        mode,
        runId: analysisRunId,
        aiConfig,
        resumeRunId: current.progressRunId,
        onDurableBoundary: async (boundary, snapshot) => {
          if (boundary === 'batch.checkpoint' && generationRef.current[mode] === token) {
            const returned = snapshot.events.filter(event => event.type === 'model.responded').length
            setLane(mode, current => ({ ...current, busy: true, message: ((p0) => new ProjectCopyText("/source_b1c57ea5611e673ec5c66150", `已保存 ${p0} 次模型返回，继续处理剩余范围或跨范围综合…`, {p0}))(captureProjectCopyParameter(returned)) }))
          }
        },
      })
      if (generationRef.current[mode] !== token) return
      setLane(mode, {
        candidate: generated.candidate,
        runId: generated.snapshot.run.id,
        busy: false,
        message: new ProjectCopyText("/source_c5207e3a79d9bf19eae2edef", '候选已持久化；确认前不会写入分析版本或参考投影。'),
        unsafeRunId: null,
        adoptionPending: false,
      })
    } catch (error) {
      if (generationRef.current[mode] !== token) return
      const recovered = await recover(mode).catch(() => emptyLane())
      const message = messageOf(error)
      setLane(mode, { ...recovered, busy: false, message: recovered.message ?? message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_ce9a2b9c91ac91f5e2884eba", `参考派生 Agent 生成失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [aiConfig, analysisRunId, projectId, recover, setLane])

  const accept = useCallback(async (mode: ReferenceDerivedModeV1) => {
    const current = lane(mode)
    if (current.busy || current.runId == null || !current.candidate) return
    setLane(mode, { ...current, busy: true, message: new ProjectCopyText("/source_c05556af63fc870a6de620ed", '正在确认写入并执行终验…') })
    try {
      const scope = await resolveScopeLike(projectId)
      await adoptReferenceDerivedCandidateV1({ scope, runId: current.runId })
      await onCommittedRef.current(mode, current.candidate.resultJson)
      setLane(mode, { ...emptyLane(), message: new ProjectCopyText("/source_ad01a0acba711ea95891a2cf", '已写入版本化派生字段并完成终验。') })
    } catch (error) {
      const recovered = await recover(mode).catch(() => current)
      const message = messageOf(error)
      setLane(mode, { ...recovered, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_c97157abb313280b39a8eb40", `参考派生 Agent 确认失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId, recover, setLane])

  const reject = useCallback(async (mode: ReferenceDerivedModeV1) => {
    const current = lane(mode)
    if (current.busy || current.runId == null || !current.candidate || current.adoptionPending) return
    setLane(mode, { ...current, busy: true })
    try {
      await rejectReferenceDerivedCandidateV1({ scope: await resolveScopeLike(projectId), runId: current.runId })
      setLane(mode, { ...emptyLane(), message: new ProjectCopyText("/source_3f4dda5e58d85f23f600fe98", '候选已拒绝；正式分析结果没有变化。') })
    } catch (error) {
      const message = messageOf(error)
      setLane(mode, { ...current, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_7a19ad1ce2f850737fe35a6b", `参考派生 Agent 拒绝失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId, setLane])

  const retry = useCallback(async (mode: ReferenceDerivedModeV1) => {
    const current = lane(mode)
    if (!current.candidate || current.runId == null || current.busy || current.adoptionPending) return
    setLane(mode, { ...current, busy: true, message: new ProjectCopyText("/source_9a3295264b3129881f35c850", '正在拒绝旧候选…') })
    try {
      await rejectReferenceDerivedCandidateV1({ scope: await resolveScopeLike(projectId), runId: current.runId })
      setLane(mode, emptyLane())
      await runRequest(mode, true)
    } catch (error) {
      const message = messageOf(error)
      setLane(mode, { ...current, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_5ea886f6d952c17062fbda13", `参考派生 Agent 重试失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId, runRequest, setLane])

  const abandonUnsafe = useCallback(async (mode: ReferenceDerivedModeV1) => {
    const current = lane(mode)
    if (current.busy || current.unsafeRunId == null) return
    setLane(mode, { ...current, busy: true })
    try {
      await abandonReferenceDerivedRunV1({
        scope: await resolveScopeLike(projectId),
        runId: current.unsafeRunId,
      })
      setLane(mode, { ...emptyLane(), message: new ProjectCopyText("/source_56303febe43049a9390fa668", '已放弃结果不可判定的旧运行，可以重新生成。') })
    } catch (error) {
      const message = messageOf(error)
      setLane(mode, { ...current, busy: false, message })
      onErrorRef.current(((p0) => new ProjectCopyText("/source_62f7dbe8569fc0ac6b33fd8a", `参考派生 Agent 放弃失败：${p0}。`, {p0}))(captureProjectCopyParameter(message)))
    }
  }, [projectId, setLane])

  const present = (value: RetainedLaneState): ReferenceDerivedLaneState => ({ ...value, message: value.message === null ? null : renderProjectUiMessage(value.message)() })
  return { summary: present(summary), characters: present(characters), run: runRequest, accept, reject, retry, abandonUnsafe }
}
