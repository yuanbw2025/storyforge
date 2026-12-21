import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import type { LangCode } from '../../i18n/catalog'
import { captureOutlineRequestInstructionsV1 } from '../outline/prompt-instructions'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { useAIConfigStore } from '../../stores/ai-config'
import {
  prepareGenerationNode,
  runGenerationNode,
} from '../generation/generation-node'
import {
  createOutlineGenerationTraceV1,
  type OutlineGenerationAuthorityV1,
  type OutlineGenerationCandidateV1,
} from '../outline/harness'
import { createOutlineGenerationNode } from '../outline/generation-node'
import type { RunOptions } from './adapters/outline-adapter'
import { chat } from './client'
import {
  parseChapterOutlineOutput,
  type ParsedChapter,
} from './parse-outline-output'
import type { AssembleContextResult } from '../registry/types'
import type { ChatMessage, OutlineNode, Project, Work, WorkspaceScope } from '../types'
import type { OutlineGenerationTraceV1 } from '../outline/harness'
import {
  assertWorkspaceContentRevisionFreshV1,
  captureWorkspaceContentRevisionV1,
} from '../authoring/content-revision'
import { resolveScopeLike } from '../workspace/scope'
import { db } from '../db/schema'

export interface BatchOutlineProgress {
  currentVolumeIndex: number
  totalVolumes: number
  currentVolumeTitle: string
  parsedChapters: ParsedChapter[]
  completedVolumes: number
  stage: string
}

export interface BatchOutlineFailure {
  volumeId: number
  volumeTitle: string
  reason: string
}

export interface BatchOutlineResult {
  batchGroupId: string
  chaptersByVolume: Map<number, ParsedChapter[]>
  candidatesByVolume: Map<number, OutlineGenerationCandidateV1>
  failures: BatchOutlineFailure[]
  cancelled: boolean
  elapsed: number
}

export interface BatchOutlineContextRequest {
  volume: OutlineNode
  priorOutlineCandidateText?: string
  instructionLocale?: LangCode
  signal?: AbortSignal
}

export interface BatchOutlineOptions {
  project: Project
  work?: Work
  nodes: OutlineNode[]
  volumes: OutlineNode[]
  assembleContext: (request: BatchOutlineContextRequest) => Promise<AssembleContextResult>
  userHint?: string
  runOptions?: RunOptions
  instructionLocale?: LangCode
  onProgress?: (progress: BatchOutlineProgress) => void
  signal?: AbortSignal
  scope?: WorkspaceScope
  authority?: OutlineGenerationAuthorityV1
  assertMayDispatch?: () => Promise<void>
  /** Test seam for proving one model call per volume without changing production routing. */
  runModel?: (messages: ChatMessage[], volume: OutlineNode, signal?: AbortSignal) => Promise<string>
  /** Stable identity for a caller that needs to recover the same native batch. */
  batchGroupId?: string
}

const activeBatches = new Map<string, { batchGroupId: string; controller: AbortController }>()
const lockedBatches = new Set<string>()
const batchScopeKey = (scope: WorkspaceScope) => `${scope.projectId}:${scope.worldId}:${scope.workId}`

export async function withOutlineBatchWorkLockV1<T>(scope: WorkspaceScope, action: () => Promise<T>,
  busy: () => Error = () => new SfProjectCopyError('/source_e113ae2c38bdd2db59e9aeee', '当前作品已有正在运行的批量章纲任务。'),
  purpose: 'outline-batch' | 'detailed-outline-batch' = 'outline-batch',
): Promise<T> {
  const key = batchScopeKey(scope)
  const lockName = `storyforge:${purpose}:${db.name}:${key}`
  const execute = async () => {
    if (lockedBatches.has(lockName)) throw busy()
    lockedBatches.add(lockName)
    try { return await action() }
    finally { lockedBatches.delete(lockName) }
  }
  return typeof navigator !== 'undefined' && navigator.locks?.request
    ? await navigator.locks.request(lockName, { ifAvailable: true }, lock => {
      if (!lock) throw busy()
      return execute()
    })
    : execute()
}

export function activeOutlineBatchV1(scope: WorkspaceScope) {
  return activeBatches.get(batchScopeKey(scope))?.batchGroupId
}

export function stopOutlineBatchV1(scope: WorkspaceScope, batchGroupId: string, operationFingerprint?: string): boolean {
  const active = activeBatches.get(batchScopeKey(scope))
  if (!active || active.batchGroupId !== batchGroupId || active.controller.signal.aborted) return false
  active.controller.abort(operationFingerprint)
  return true
}

function newBatchGroupId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `outline-batch-${globalThis.crypto.randomUUID()}`
  }
  return `outline-batch-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}

function priorCandidateContext(input: {
  volume: OutlineNode
  chapters: ParsedChapter[]
  candidate: OutlineGenerationCandidateV1
}, locale?: LangCode): string {
  return [
    formatProjectCopyText(locale, '/source_5346e81f69df524283fee4e0', '【同批次上一卷章纲候选（尚未采纳）】'),
    ((p0) => formatProjectCopyText(locale, '/source_b3072c0d3232b068fbb68e31', `卷：${p0}`, { p0 }))(`${(input.volume.title)}`),
    ((p0) => formatProjectCopyText(locale, '/source_5f6d42087433ea0801bccb51', `候选哈希：${p0}`, { p0 }))(`${(input.candidate.candidateHash)}`),
    ...input.chapters.map((chapter, index) => (
      `${index + 1}. ${chapter.title}${chapter.summary ? `：${chapter.summary}` : ''}`
    )),
    formatProjectCopyText(locale, '/source_7ac3f66d5964581f7d56e78c', '仅用于保持后续卷的承接关系；它不是已采纳 Canon，不得覆盖用户正式设定。'),
  ].join('\n')
}

function cancelledResult(input: {
  batchGroupId: string
  chaptersByVolume: Map<number, ParsedChapter[]>
  candidatesByVolume: Map<number, OutlineGenerationCandidateV1>
  failures: BatchOutlineFailure[]
  startTime: number
}): BatchOutlineResult {
  return {
    batchGroupId: input.batchGroupId,
    chaptersByVolume: input.chaptersByVolume,
    candidatesByVolume: input.candidatesByVolume,
    failures: input.failures,
    cancelled: true,
    elapsed: Date.now() - input.startTime,
  }
}

async function finalizeFailedTrace(input: {
  trace: OutlineGenerationTraceV1 | null
  cancelled: boolean
  code: string
  operationFingerprint?: string
}): Promise<void> {
  if (!input.trace) return
  await input.trace.terminateRun({
    status: input.cancelled ? 'cancelled' : 'failed',
    code: input.code,
    operationFingerprint: input.operationFingerprint,
  })
}

/**
 * 按卷生成 durable 章纲候选。每卷只有一次模型调用；输出必须通过
 * 确定性解析，候选持久化成功后才会进入可确认结果。
 */
export async function runBatchOutlineGeneration(
  options: BatchOutlineOptions,
): Promise<BatchOutlineResult> {
  if (options.project.id == null) throw new SfProjectCopyError("/source_255c091aeb71b261dc730e06", '批量章纲生成缺少项目 ID')
  const scope = await resolveScopeLike(options.scope ?? options.project.id)
  const work = options.work ?? await db.works.get(scope.workId)
  if (!work || scope.projectId !== options.project.id || scope.workId !== work.id || scope.worldId !== work.worldId) {
    throw new SfProjectCopyError('/source_99b4eee62c0d8b90610673f9', '批量章纲与原作品不匹配')
  }
  const key = batchScopeKey(scope)
  const batchGroupId = options.batchGroupId ?? newBatchGroupId()
  if (!/^[a-zA-Z0-9_-]{8,120}$/.test(batchGroupId)) throw new SfProjectCopyError("/source_74d7304377b15274e5e1f0d2", '批量章纲任务 ID 不符合受控格式')
  return withOutlineBatchWorkLockV1(scope, async () => {
    const controller = new AbortController()
    activeBatches.set(key, { batchGroupId, controller })
    const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal
    try { return await runOutlineBatch({ ...options, work }, scope, batchGroupId, signal) }
    finally { activeBatches.delete(key) }
  })
}

async function runOutlineBatch(options: BatchOutlineOptions & { work: Work }, scope: WorkspaceScope, batchGroupId: string, signal: AbortSignal): Promise<BatchOutlineResult> {
  const {
    project,
    work,
    nodes,
    volumes,
    assembleContext,
    userHint,
    runOptions: providedRunOptions = {},
    onProgress,
  } = options

  const config = useAIConfigStore.getState().config
  const chaptersByVolume = new Map<number, ParsedChapter[]>()
  const candidatesByVolume = new Map<number, OutlineGenerationCandidateV1>()
  const failures: BatchOutlineFailure[] = []
  const instructions = providedRunOptions.instructions ?? (options.instructionLocale
    ? await captureOutlineRequestInstructionsV1('outline.chapter', options.instructionLocale) : undefined)
  const runOptions = instructions ? {...providedRunOptions, instructions} : providedRunOptions
  const startTime = Date.now()
  const stopFingerprint = () => typeof signal.reason === 'string' && /^[a-f0-9]{64}$/.test(signal.reason) ? signal.reason : undefined
  let previous: {
    volume: OutlineNode
    chapters: ParsedChapter[]
    candidate: OutlineGenerationCandidateV1
  } | null = null

  for (let index = 0; index < volumes.length; index++) {
    if (signal.aborted) {
      return cancelledResult({ batchGroupId, chaptersByVolume, candidatesByVolume, failures, startTime })
    }
    await options.assertMayDispatch?.()
    const volume = volumes[index]
    if (volume.id == null) {
      failures.push({ volumeId: -1, volumeTitle: volume.title, reason: formatProjectCopyText(instructions?.locale, '/source_d6371b3f2aa4218487355acc', '目标卷缺少持久化 ID') })
      continue
    }
    const volumeId = volume.id
    onProgress?.({
      currentVolumeIndex: index,
      totalVolumes: volumes.length,
      currentVolumeTitle: volume.title,
      parsedChapters: [],
      completedVolumes: index,
      stage: getProjectCopy().text('/source_fb7eda2f246c4a4857e70b41', { p0: `${(volume.title)}` }),
    })

    let trace: OutlineGenerationTraceV1 | null = null
    let authorityFailure: { error: unknown } | undefined
    try {
      const scopedPrevious = previous
        && (previous.volume.worldGroupId ?? null) === (volume.worldGroupId ?? null)
        ? previous
        : null
      const predecessorCandidateHash = scopedPrevious?.candidate.candidateHash
      const contentRevision = await captureWorkspaceContentRevisionV1({
        scope,
        worldGroupId: volume.worldGroupId ?? null,
      })
      const assembled = await assembleContext({
        volume,
        instructionLocale: instructions?.locale,
        priorOutlineCandidateText: scopedPrevious ? priorCandidateContext(scopedPrevious, instructions?.locale) : undefined,
        signal,
      })
      await assertWorkspaceContentRevisionFreshV1(contentRevision, {
        scope,
        worldGroupId: volume.worldGroupId ?? null,
      })
      if (signal?.aborted) {
        return cancelledResult({ batchGroupId, chaptersByVolume, candidatesByVolume, failures, startTime })
      }
      const request = { kind: 'chapters' as const, volumeId }
      const runModel = options.runModel ?? ((messages: ChatMessage[], target: OutlineNode, abortSignal?: AbortSignal) => (
        chat(messages, config, { category: 'outline.chapter', projectId: target.projectId }, abortSignal)
      ))
      const node = createOutlineGenerationNode({
        request,
        project,
        work,
        nodes,
        volumes,
        hint: userHint ?? '',
        runOptions,
        ai: { start: async messages => {
          try { await options.assertMayDispatch?.() }
          catch (error) { authorityFailure = { error }; throw error }
          signal.throwIfAborted()
          return runModel(messages, volume, signal)
        } },
      })
      const prepared = prepareGenerationNode(node, assembled)
      trace = await createOutlineGenerationTraceV1({
        projectId: scope.projectId,
        scope,
        worldGroupId: volume.worldGroupId ?? null,
        request,
        assembled,
        parserLocale: instructions?.locale,
        priorOutlineCandidateText: scopedPrevious ? priorCandidateContext(scopedPrevious, instructions?.locale) : undefined,
        durable: true,
        batch: {
          batchGroupId,
          batchIndex: index,
          batchTotal: volumes.length,
          ...(predecessorCandidateHash ? { predecessorCandidateHash } : {}),
        },
        contentRevision,
        authority: options.authority,
      })
      if (!trace.durable) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_a4df3f9152dfc2e9924e93eb", `durable 运行初始化失败：${sfErrorP0}`, {p0: sfErrorP0}))(`${(trace.initializationError ?? formatProjectCopyText(instructions?.locale, '/source_a1a9da9ee6ed040160b2b2f4', '未知原因'))}`)
      }
      const generation = await runGenerationNode(node, prepared, {
        shadowTrace: trace,
        traceFailureMode: 'throw',
      })
      if (generation.gate?.status === 'blocked') {
        throw new Error(generation.gate.issues.map(issue => issue.message).join('；'))
      }
      const parsed = parseChapterOutlineOutput(generation.output, instructions?.locale)
      if (parsed.length === 0) throw new SfProjectCopyError("/source_30ef47b5669e9dc9b6c24aac", '模型输出无法确定性解析为章节大纲')
      const candidate = await trace.persistCandidate(generation.output)
      if (!candidate) throw new SfProjectCopyError("/source_548b25a618a3841cd1d4c95d", 'durable 候选未能持久化')

      chaptersByVolume.set(volumeId, parsed)
      candidatesByVolume.set(volumeId, candidate)
      previous = { volume, chapters: parsed, candidate }
      onProgress?.({
        currentVolumeIndex: index,
        totalVolumes: volumes.length,
        currentVolumeTitle: volume.title,
        parsedChapters: parsed,
        completedVolumes: index + 1,
        stage: getProjectCopy().text('/source_5818cc77ddf3fc5f33f97bbf', { p0: `${(volume.title)}`, p1: parsed.length }),
      })
      if (signal?.aborted) {
        await finalizeFailedTrace({
          trace,
          cancelled: true,
          code: 'author_cancelled_batch',
          operationFingerprint: stopFingerprint(),
        })
        return cancelledResult({ batchGroupId, chaptersByVolume, candidatesByVolume, failures, startTime })
      }
    } catch (error) {
      if (signal?.aborted) {
        await finalizeFailedTrace({
          trace,
          cancelled: true,
          code: 'author_cancelled_batch',
          operationFingerprint: stopFingerprint(),
        })
        return cancelledResult({ batchGroupId, chaptersByVolume, candidatesByVolume, failures, startTime })
      }
      const reason = error instanceof Error ? error.message : String(error)
      await finalizeFailedTrace({
        trace,
        cancelled: false,
        code: reason,
      })
      if (authorityFailure) throw authorityFailure.error
      console.error(`[BatchOutline] 卷「${volume.title}」生成失败:`, error)
      failures.push({ volumeId, volumeTitle: volume.title, reason })
      onProgress?.({
        currentVolumeIndex: index,
        totalVolumes: volumes.length,
        currentVolumeTitle: volume.title,
        parsedChapters: [],
        completedVolumes: index + 1,
        stage: getProjectCopy().text('/source_2678f73761bb9229ac1d6707', { p0: `${(volume.title)}` }),
      })
    }
  }

  return {
    batchGroupId,
    chaptersByVolume,
    candidatesByVolume,
    failures,
    cancelled: false,
    elapsed: Date.now() - startTime,
  }
}
