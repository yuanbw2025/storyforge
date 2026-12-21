import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError } from '../../i18n/project-copy-value'
/**
 * Phase 30.1 / HARNESS-10 — 细纲批量生成引擎
 *
 * 功能：
 * batchGenerateDetails: 对无细纲的章节批量生成 durable 候选，经作者确认后受控采纳。
 * 支持进度回调、AbortSignal 中途停止、单章失败留证和父任务终态验证。
 */

import { useAIConfigStore } from '../../stores/ai-config'
import type { Transaction } from 'dexie'
import { buildEnhancedDetailPrompt } from './adapters/detail-scene-adapter'
import type { OutlineNode, DetailedOutline, WorkspaceScope } from '../types'
import { hashCanonicalValue } from '../agent/run/hash'
import { hashDetailedOutlineSourceSummaryV1 } from '../agent/run/detailed-outline-generation-durable'
import {
  beginDetailedOutlineBatchGatewayStepV1,
  cancelDetailedOutlineBatchRunV1,
  commitDetailedOutlineBatchCandidateV1,
  createDetailedOutlineBatchDurableRunV1,
  detailedOutlineBatchStepIdV1,
  failDetailedOutlineBatchStepV1,
  finalizeDetailedOutlineBatchGatewayStepV1,
  pauseDetailedOutlineBatchRunV1,
  persistDetailedOutlineBatchCandidateV1,
  recordDetailedOutlineBatchCandidateV1,
  rejectDetailedOutlineBatchCandidateV1,
  verifyDetailedOutlineBatchRunV1,
  DETAILED_OUTLINE_BATCH_GENERATION_CANDIDATE_TYPE_V1,
  type DetailedOutlineBatchAuthorityV1,
  type DetailedOutlineBatchCandidateV1,
  type DetailedOutlineBatchDecisionProofV1,
} from '../agent/run/detailed-outline-batch-durable'
import type { AgentRunSnapshotV1 } from '../agent/run/event-store'
import type { ChatResult } from './client'
import { withOutlineBatchWorkLockV1 } from './batch-outline-runner'
import { executeRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { projectContextGatewayInputStateV1 } from '../agent/context-gateway-input'
import {
  buildDetailedOutlineCopilotPatchV1,
  buildDetailedOutlineSceneMergeGuidanceV1,
  detailedOutlinePostStateMatchesPatchV1,
} from '../agent/detailed-outline-copilot'
import { prepareDetailedOutlineGatewayAssemblyV1 } from '../outline/detail-gateway-context'
import { readOwnedRows } from '../workspace/scope'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { captureDetailSceneInstructionsV1, assertDetailSceneInstructionsCurrentV1, detailSceneInputGuidanceV1 } from '../../i18n/detail-generation'
import { detailGenerationTranslatorV1 } from '../../i18n/detail-generation-source'

// ── 公共类型 ─────────────────────────────────────────────────────

export interface BatchProgress {
  current: number
  total: number
  currentTitle: string
  stage: string
  stageKind?: 'generating' | 'awaiting-confirmation' | 'complete'
  resultCounts?: { generated: number; skipped: number; failed: number }
  /** 已完成数（含失败跳过的） */
  completed: number
  /** 失败的章节标题列表 */
  failures: string[]
}

// ── 批量细纲 ─────────────────────────────────────────────────────

export type ReviewedBatchDetailDecision = {
  kind: 'adopt' | 'reject' | 'pause'
  proof: DetailedOutlineBatchDecisionProofV1
  settle: (snapshot: AgentRunSnapshotV1 | undefined, error?: unknown) => void
}

export interface BatchDetailOptions {
  locale?: LangCode
  /** 需要生成细纲的章节节点列表（按 order 排好序） */
  chapters: OutlineNode[]
  /** 已有细纲列表（用于跳过） */
  existingDetails: DetailedOutline[]
  /** 保存回调：把生成的细纲数据写入 store/DB */
  onSave: (outlineNodeId: number, data: Partial<DetailedOutline>, transaction?: Transaction) => Promise<void>
  /** H10：批量任务必须绑定当前 Work，不允许以 projectId 猜测写入范围。 */
  scope: WorkspaceScope
  /** 候选落入 durable ledger 后等待作者逐章确认；未确认绝不调用 onSave。 */
  onCandidate: (input: {
    chapter: OutlineNode
    candidate: DetailedOutlineBatchCandidateV1
  }) => Promise<'adopt' | 'reject' | 'pause' | ReviewedBatchDetailDecision>
  /** 采纳后读取正式表，用于父任务终态验证。 */
  onPostState: (outlineNodeId: number, transaction?: Transaction) => Promise<unknown>
  onRunCreated?: (runId: number) => void
  onProgress?: (p: BatchProgress) => void
  signal?: AbortSignal
  authority?: DetailedOutlineBatchAuthorityV1
  targetRevisions?: Readonly<Record<number, string>>
  assertMayStart?: () => Promise<void>
  assertMayDispatch?: (chapter: OutlineNode) => Promise<void>
  cancellationAuthority?: () => DetailedOutlineBatchAuthorityV1 | undefined
}

export interface BatchDetailResult {
  generated: number
  skipped: number
  failed: number
  cancelled: boolean
  elapsed: number
  runIds: number[]
}

/** 批量生成细纲：跳过已有、串行调用 AI、逐章确认后受控采纳。 */
export function batchGenerateDetails(opts: BatchDetailOptions): Promise<BatchDetailResult> {
  return withOutlineBatchWorkLockV1(opts.scope, () => runBatchDetails(opts),
    () => new ProjectCopyError('/source_7c3ce067035901761efb5c4f', '当前作品已有正在运行的批量细纲任务。'), 'detailed-outline-batch')
}

async function runBatchDetails(opts: BatchDetailOptions): Promise<BatchDetailResult> {
  const {
    chapters,
    existingDetails,
    onSave,
    onProgress,
    signal,
    scope,
    onCandidate,
    onPostState,
    onRunCreated,
  } = opts
  const config = useAIConfigStore.getState().config
  const start = Date.now()
  const instructions = await captureDetailSceneInstructionsV1(opts.locale ?? getLang())
  const t = detailGenerationTranslatorV1(instructions.locale, instructions.messages)
  await flushPendingEditsV1()
  await opts.assertMayStart?.()
  const [characters, foreshadows] = await Promise.all([
    readOwnedRows<{ id?: number }>(scope, 'characters', { owner: 'work' }),
    readOwnedRows<{ id?: number }>(scope, 'foreshadows', { owner: 'work' }),
  ])
  const validCharacterIds = new Set(characters.flatMap(row => row.id == null ? [] : [row.id]))
  const validForeshadowIds = new Set(foreshadows.flatMap(row => row.id == null ? [] : [row.id]))

  // 过滤出需要生成的
  const detailNodeIds = new Set(existingDetails.filter(d => d.scenes.length > 0).map(d => d.outlineNodeId))
  const todo = chapters.filter(ch => !detailNodeIds.has(ch.id!))

  let generated = 0
  let failed = 0
  const failures: string[] = []
  const runIds: number[] = []

  const groups = new Map<number | null, OutlineNode[]>()
  for (const chapter of todo) {
    const worldGroupId = chapter.worldGroupId ?? null
    groups.set(worldGroupId, [...(groups.get(worldGroupId) ?? []), chapter])
  }

  let processed = 0

  for (const [worldGroupId, group] of groups) {
    if (signal?.aborted) return { generated, skipped: chapters.length - todo.length, failed, cancelled: true, elapsed: Date.now() - start, runIds }
    let snapshot = await createDetailedOutlineBatchDurableRunV1({
      scope,
      worldGroupId,
      outlineNodeIds: group.map(chapter => chapter.id!),
      instructionLocale: instructions.locale,
      authority: opts.authority,
      targetRevisions: opts.targetRevisions,
      requestedNodeIds: chapters.map(chapter => chapter.id!),
    })
    runIds.push(snapshot.run.id)
    onRunCreated?.(snapshot.run.id)
    const acceptedCandidates: DetailedOutlineBatchCandidateV1[] = []
    const postStates: unknown[] = []
    let groupFailed = false

    for (const ch of group) {
      if (signal?.aborted) {
        snapshot = await cancelDetailedOutlineBatchRunV1({ scope, snapshot, authority: opts.cancellationAuthority?.() })
        return {
          generated,
          skipped: chapters.length - todo.length,
          failed,
          cancelled: true,
          elapsed: Date.now() - start,
          runIds,
        }
      }

      onProgress?.({
        current: processed + 1,
        total: todo.length,
        currentTitle: ch.title,
        stage: t('progressGenerating', { title: ch.title }),
        stageKind: 'generating',
        completed: processed,
        failures,
      })

      let reviewed: ReviewedBatchDetailDecision | undefined
      let admissionFailed = false
      const transport: ChatResult = { beforeModelDispatch: async () => {
        try {
          await assertDetailSceneInstructionsCurrentV1(instructions, 'enhanced')
          await opts.assertMayDispatch?.(ch)
        }
        catch (error) { admissionFailed = true; throw error }
      } }
      try {
        const currentScenes = existingDetails.find(detail => detail.outlineNodeId === ch.id)?.scenes ?? []
        const assembled = await prepareDetailedOutlineGatewayAssemblyV1({
          locale: instructions.locale,
          projectId: scope.projectId,
          scope,
          worldGroupId,
          outlineNodeId: ch.id!,
          operation: 'enhanced',
          authorRequest: t('requestBatch', { title: ch.title }),
          config,
          signal,
        })
        const skill = getAgentSkillV1('outline.details', 'outline')
        const inputState = projectContextGatewayInputStateV1(
          skill,
          assembled.contextGatewayExecution,
          assembled,
        )
        const guidance = [
          detailSceneInputGuidanceV1(instructions, inputState),
          buildDetailedOutlineSceneMergeGuidanceV1(currentScenes, instructions),
        ].filter(Boolean).join('\n\n')
        const messages = buildEnhancedDetailPrompt(
          ch.title,
          ch.summary || '',
          '',
          '',
          assembled.text,
          '',
          '',
          guidance,
          instructions,
        )
        await assertDetailSceneInstructionsCurrentV1(instructions, 'enhanced')
        const sourceSummaryHash = await hashDetailedOutlineSourceSummaryV1(ch.summary || '')
        const begun = await beginDetailedOutlineBatchGatewayStepV1({
          scope,
          snapshot,
          worldGroupId,
          outlineNodeId: ch.id!,
          assembled,
          messages,
          binding: {
            sourceSummaryHash,
            promptHash: await hashCanonicalValue(messages),
          },
        })
        snapshot = begun.snapshot

        const rawOutput = await executeRegisteredAIEntryV1(
          'outline.detail.batch',
          messages,
          config,
          { category: 'detail.enhance', projectId: ch.projectId, contextOverflowPolicy: 'reject' },
          signal,
          transport,
        )
        if (signal?.aborted) {
          snapshot = await cancelDetailedOutlineBatchRunV1({ scope, snapshot, authority: opts.cancellationAuthority?.() })
          return {
            generated,
            skipped: chapters.length - todo.length,
            failed,
            cancelled: true,
            elapsed: Date.now() - start,
            runIds,
          }
        }

        const finalized = await finalizeDetailedOutlineBatchGatewayStepV1({
          scope,
          snapshot,
          outlineNodeId: ch.id!,
          attempt: begun.attempt,
          output: rawOutput,
        })
        snapshot = finalized.snapshot
        const data = buildDetailedOutlineCopilotPatchV1({
          raw: rawOutput,
          operation: 'enhanced',
          currentScenes,
          chapterSummary: ch.summary || '',
          validCharacterIds,
          validForeshadowIds,
        })
        const outputHash = await hashCanonicalValue(rawOutput)

        const baseCandidate: Omit<DetailedOutlineBatchCandidateV1, 'durable'> = {
          version: 1,
          type: DETAILED_OUTLINE_BATCH_GENERATION_CANDIDATE_TYPE_V1,
          projectId: scope.projectId,
          runId: snapshot.run.id,
          stepId: detailedOutlineBatchStepIdV1(ch.id!),
          outlineNodeId: ch.id!,
          worldGroupId,
          operation: 'enhanced',
          sourceSummaryHash,
          output: rawOutput,
          outputHash,
          contextManifestHash: finalized.manifest.manifestHash,
          gatewayEvidenceVersion: 3,
          workspaceScope: scope,
          createdAt: Date.now(),
        }
        const draftCandidate: DetailedOutlineBatchCandidateV1 = {
          ...baseCandidate,
          durable: {
            runId: snapshot.run.id,
            stepId: detailedOutlineBatchStepIdV1(ch.id!),
            attempt: 1,
            candidateHash: outputHash,
          },
        }
        const candidate: DetailedOutlineBatchCandidateV1 = draftCandidate
        await persistDetailedOutlineBatchCandidateV1({ scope, candidate })
        snapshot = await recordDetailedOutlineBatchCandidateV1({ scope, snapshot, candidate })
        onProgress?.({
          current: processed + 1,
          total: todo.length,
          currentTitle: ch.title,
          stage: t('progressWaiting', { title: ch.title }),
          stageKind: 'awaiting-confirmation',
          completed: processed,
          failures,
        })
        const selected = await onCandidate({ chapter: ch, candidate })
        reviewed = typeof selected === 'string' ? undefined : selected
        const decision = typeof selected === 'string' ? selected : selected.kind
        if (decision === 'pause' || signal?.aborted) {
          snapshot = await pauseDetailedOutlineBatchRunV1({ scope, snapshot, reason: getProjectCopy().text('/source_e96c098a7106c6756b582ee6'),
            authority: reviewed?.proof ?? opts.cancellationAuthority?.() })
          reviewed?.settle(snapshot)
          return { generated, skipped: chapters.length - todo.length, failed, cancelled: true, elapsed: Date.now() - start, runIds }
        }
        if (decision === 'reject') {
          snapshot = await rejectDetailedOutlineBatchCandidateV1({
            scope,
            runId: snapshot.run.id,
            candidate,
            proof: reviewed?.proof,
          })
          reviewed?.settle(snapshot)
          failed++
          failures.push(ch.title)
          return {
            generated,
            skipped: chapters.length - todo.length,
            failed,
            cancelled: true,
            elapsed: Date.now() - start,
            runIds,
          }
        }
        snapshot = await commitDetailedOutlineBatchCandidateV1({
          scope,
          runId: snapshot.run.id,
          candidate,
          output: rawOutput,
          currentSourceSummaryHash: async () => {
            const current = await db.outlineNodes.get(ch.id!)
            return hashDetailedOutlineSourceSummaryV1(current?.summary || '')
          },
          adopt: transaction => onSave(ch.id!, data, transaction),
          postState: transaction => onPostState(ch.id!, transaction),
          postStateMatches: state => detailedOutlinePostStateMatchesPatchV1(state, ch.id!, data),
          proof: reviewed?.proof,
        })
        reviewed?.settle(snapshot)
        acceptedCandidates.push(candidate)
        postStates.push(await onPostState(ch.id!))
        generated++
      } catch (err) {
        if (reviewed) reviewed.settle(undefined, err)
        if (reviewed || admissionFailed || signal?.aborted
          || transport?.requestLifecycle?.phase === 'request-dispatched') {
          if (signal?.aborted && !reviewed) {
            await cancelDetailedOutlineBatchRunV1({ scope, snapshot, authority: opts.cancellationAuthority?.() })
          } else if (!reviewed) {
            const unknown = transport?.requestLifecycle?.phase === 'request-dispatched'
            snapshot = await failDetailedOutlineBatchStepV1({ scope, snapshot, outlineNodeId: ch.id!,
              code: unknown ? 'detailed_outline_batch_model_result_unknown' : 'detailed_outline_batch_dispatch_denied', retryable: false })
            await pauseDetailedOutlineBatchRunV1({ scope, snapshot, reason: unknown ? getProjectCopy(opts.locale).text('/source_aeb9ec874b96591b7cfcb54c') : getProjectCopy(opts.locale).text('/source_23e97eeaac5773548affbaf7') })
          }
          return { generated, skipped: chapters.length - todo.length, failed: failed + 1, cancelled: !!signal?.aborted, elapsed: Date.now() - start, runIds }
        }
        console.error(`[BatchDetail] 「${ch.title}」生成失败:`, err)
        const step = snapshot.projection.steps[detailedOutlineBatchStepIdV1(ch.id!)]
        if (!step || ['scheduled', 'running'].includes(step.status)) {
          snapshot = await failDetailedOutlineBatchStepV1({
            scope,
            snapshot,
            outlineNodeId: ch.id!,
            code: err instanceof Error ? err.message : 'batch_detail_failed',
            retryable: true,
          })
        }
        failed++
        groupFailed = true
        failures.push(ch.title)
      } finally {
        processed++
      }
    }

    if (groupFailed) {
      snapshot = await pauseDetailedOutlineBatchRunV1({
        scope,
        snapshot,
        reason: getProjectCopy().text('/source_94be9bda330d648ebad9cdc9', { p0: failures.length }),
      })
    } else {
      await verifyDetailedOutlineBatchRunV1({
        scope,
        runId: snapshot.run.id,
        candidates: acceptedCandidates,
        postStates,
      })
    }
  }

  onProgress?.({
    current: todo.length,
    total: todo.length,
    currentTitle: '',
    stage: t('progressFinished', { generated: String(generated), skipped: String(chapters.length - todo.length), failed: String(failed) }),
    stageKind: 'complete',
    resultCounts: { generated, skipped: chapters.length - todo.length, failed },
    completed: todo.length,
    failures,
  })

  return {
    generated,
    skipped: chapters.length - todo.length,
    failed,
    cancelled: false,
    elapsed: Date.now() - start,
    runIds,
  }
}
