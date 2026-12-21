import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { withModelDispatchCheckV1 } from '../ai/model-dispatch-check'
import { projectCopyTranslator, prepareProjectCopyLocale } from '../../i18n/project-copy'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { buildPostAdoptionAuthorizationSnapshotV1, invalidateChapterPostAdoptionDerivativesV1, preflightPostAdoptionAutoV1,
  readWorkPostAdoptionSettingsV1, type ChapterPostAdoptionPlanV1 } from './post-adoption-policy'
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import type { Project, AIConfig, Character, CharacterRelation, EmbeddingConfig, Foreshadow, StoryArc, ItemLedgerEntry, WorkspaceScope } from '../types'
import { assertRecordInScope, readOwnedRows, resolveScopeLike } from '../workspace/scope'
import { useAIConfigStore } from '../../stores/ai-config'
import { assembleContext } from '../registry/assemble-context'
import { resolveRequestConfig, describeResolvedAIRequestSettingsV1, type ChatResult } from '../ai/client'
import { chapterOrganizationRequestOptionsV1, CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4 } from '../agent/chapter-organization-model'
import { recordAgentRunArtifactV1 } from '../memory/artifact-store'
import { executeRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import { runChapterMemoryTask } from '../ai/chapter-memory/run-chapter-memory'
import { hashChapterText } from '../ai/chapter-memory/text-normalization'
import { runChapterOrganization, persistChapterOrganizationCandidate, type ChapterOrganizationRun } from '../agent/chapter-organization'
import { hashChapterOrganizationCandidateV1 } from '../agent/run/chapter-organization-durable'
import { runBackgroundConsistencyAgent, persistConsistencyAgentCandidate, hashConsistencyAgentCandidateV1 } from '../agent/consistency-agent'
import { AgentTeamBudgetTracker } from '../agent/team-budget'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { classifyAgentRunFailureV1 } from '../agent/run/failure-policy'
import { buildChapterPostAdoptionResumePlanV1, isChapterPostAdoptionStepRunnableV1 } from '../agent/run/chapter-post-adoption-resume'
import { nextChapterPostAdoptionAttemptV1, beginChapterPostAdoptionStepV1, createChapterPostAdoptionDurableRunV1, failChapterPostAdoptionStepV1, recordChapterPostAdoptionOutputV1, scheduleChapterPostAdoptionStepsV1, succeedChapterPostAdoptionStepV1, verifyChapterPostAdoptionRunV1, CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1, CHAPTER_POST_ADOPTION_STEP_IDS_V1, type ChapterPostAdoptionStepIdV1 } from '../agent/run/chapter-post-adoption-durable'
import { rebuildChapterChunks, ensureChunkEmbeddings, rebuildProjectNarrativeSummaries } from '../retrieval/retrieval'
import { isEmbeddingReady } from '../ai/adapters/embedding-adapter'
import { getLang, type LangCode } from '../../i18n'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from '../../i18n/author-save'
import { chapterMemoryTextV1 } from '../../i18n/chapter-memory-source'
import { captureChapterMemoryInstructionsV1 } from '../ai/chapter-memory/instructions'
import { captureChapterOrganizationInstructionsV1, restoreChapterOrganizationInstructionsV1, ChapterOrganizationInstructionErrorV1 } from '../../i18n/chapter-organization-instructions'

export interface ChapterPostAdoptionTaskV1 {
  instructionLocale?: LangCode
  chapterId: number
  chapterTitle: string
  chapterContent: string
  chapterPlainText: string
  parent?: { runId: number; receiptHash: string; artifactHash: string }
  resumeRunId?: number
}
export interface ChapterPostAdoptionCallbacksV1 {
  onSnapshot?: (snapshot: AgentRunSnapshotV1) => void
  onOrganization?: (run: ChapterOrganizationRun) => void
  onOrganizationPending?: () => void
  onConsistency?: (run: Awaited<ReturnType<typeof persistConsistencyAgentCandidate>>) => void
  onMemoryWritten?: (chapterId: number) => void
  onPhase?: (phase: 'extracting' | 'idle' | 'memory') => void
  onError?: (error: string) => void
}
/** Shared execution chain. Both editor and master Agent keep the same durable evidence and author gates. */
export async function runChapterPostAdoptionV1(input: {
  project: Project
  scope?: WorkspaceScope
  aiConfig: AIConfig
  task: ChapterPostAdoptionTaskV1
  extraStateIds?: number[]
  signal?: AbortSignal
  assertMayDispatch?: () => Promise<void>
  assertMayCommitMemory?: () => Promise<void>
  assertMayEmbed?: (settings: EmbeddingConfig) => Promise<void>
  callbacks?: ChapterPostAdoptionCallbacksV1
}): Promise<void> {
  const { project, aiConfig, task, signal, extraStateIds = [], callbacks = {} } = input
  const requestedLocale = task.instructionLocale ?? getLang()
    const scope = input.scope ?? await resolveScopeLike(project.id!)
    const transitionChapter = await db.chapters.get(task.chapterId)
    if (!await assertRecordInScope(scope, 'chapters', transitionChapter, { owner: 'work' })) throw new SfProjectCopyError("/source_1204f5994834faac4b21f145", '章后处理目标不属于当前作品。')
    const [characters, itemEntries, foreshadows, storyArcs] = await Promise.all([
      readOwnedRows<Character>(scope, 'characters', { owner: 'world' }),
      readOwnedRows<ItemLedgerEntry>(scope, 'itemLedger', { owner: 'work' }),
      readOwnedRows<Foreshadow>(scope, 'foreshadows', { owner: 'work' }),
      readOwnedRows<StoryArc>(scope, 'storyArcs', { owner: 'work' }),
    ])
    const transitionOutline = transitionChapter?.outlineNodeId != null
      ? await db.outlineNodes.get(transitionChapter.outlineNodeId)
      : null
    const expectedSourceTextHash = await hashChapterText(task.chapterContent)
    const organizationResolution = resolveRequestConfig(aiConfig, { category: 'chapter.organize', projectId: project.id!, contextOverflowPolicy: 'reject', transportRetryPolicy: 'none' })
    const organizationRequestConfig = organizationResolution.config
    const organizationOptions = chapterOrganizationRequestOptionsV1(organizationRequestConfig)
    const organizationRequestSettings = describeResolvedAIRequestSettingsV1(organizationResolution, false, organizationOptions)
    const memoryResolution = resolveRequestConfig(aiConfig, { category: 'chapter.memory', projectId: project.id!, contextOverflowPolicy: 'reject', transportRetryPolicy: 'none' })
    const memoryRequestConfig = memoryResolution.config
    const memoryOptions = { responseFormat: 'json_object' } as const
    const memoryRequestSettings = describeResolvedAIRequestSettingsV1(memoryResolution, false, memoryOptions)
    let snapshot = task.resumeRunId != null
      ? await readAgentRunV1(scope, task.resumeRunId)
      : await createChapterPostAdoptionDurableRunV1({
          scope,
          worldGroupId: transitionOutline?.worldGroupId ?? null,
          chapterId: task.chapterId,
          parent: task.parent,
          memoryInstructions: await captureChapterMemoryInstructionsV1(requestedLocale),
          organizationInstructions: await captureChapterOrganizationInstructionsV1(requestedLocale),
        })
    const memoryBinding = snapshot.contract.executionBindings?.find(binding => binding.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory)
    const memoryLocale = memoryBinding?.version === 1 ? memoryBinding.instructionLocale : undefined
    const memoryPromptExecution = memoryBinding?.version === 1 ? memoryBinding.promptExecution : undefined
    if (memoryLocale !== undefined && (!memoryPromptExecution || memoryPromptExecution.moduleKey !== 'chapter.memory')) throw new Error(chapterMemoryTextV1(getLang(), 'changed'))
    const transitionWorldGroupId = snapshot.run.worldGroupId ?? null
    if (snapshot.contract.scope.chapterIds?.length !== 1 || snapshot.contract.scope.chapterIds[0] !== task.chapterId) {
      throw new SfProjectCopyError("/source_6d278342ac32b2f157008e72", '章节后处理恢复运行与当前章节不匹配。')
    }
    if (task.resumeRunId != null) {
      const resumePlan = buildChapterPostAdoptionResumePlanV1(snapshot)
      if (resumePlan.terminal) return
      if (!resumePlan.canResume) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_29bdefe2365b43cc0b474e74", `章节后处理当前不可自动恢复：${sfErrorP02}`, {p0: sfErrorP02}))(`${(resumePlan.blockedReason ?? getProjectCopy().text('/source_2e987dfadfcb0a4b7163fcf1'))}`)
      }
    }
    callbacks.onSnapshot?.(snapshot)
    snapshot = await scheduleChapterPostAdoptionStepsV1({ scope, snapshot })

    const assembledFor = async (
      sourceKeys: readonly string[],
      requestConfig = aiConfig,
      locale?: LangCode,
    ) => assembleContext({
      ...(locale === undefined ? {} : { locale }),
      projectId: project.id!,
      scope,
      worldGroupId: transitionWorldGroupId,
      chapterId: task.chapterId,
      outlineNodeId: transitionChapter?.outlineNodeId ?? null,
      modelConfig: requestConfig, provider: requestConfig.provider,
      model: requestConfig.model,
      sourceKeys: [...sourceKeys],
      stateReferenceText: task.chapterPlainText,
      extraStateIds,
    })
    const manifestFor = async (
      stepId: ChapterPostAdoptionStepIdV1,
      sourceKeys: readonly string[],
      assembled: Awaited<ReturnType<typeof assembleContext>>,
    ) => createContextManifestFromAssemblyV1({
      runId: snapshot.run.id,
      stepId,
      attempt: nextChapterPostAdoptionAttemptV1(snapshot, stepId),
      projectId: project.id!,
      worldGroupId: transitionWorldGroupId,
      declaredSourceKeys: sourceKeys,
      assembled,
      boundary: { chapterId: task.chapterId, outlineNodeId: transitionChapter?.outlineNodeId ?? undefined },
      readerVersion: 'chapter-post-adoption-context-v1',
    })
    const ensureFresh = async () => {
      await input.assertMayDispatch?.()
      const latest = await db.chapters.get(task.chapterId)
      if (signal?.aborted) throw new ProjectCopyAbortError(new ProjectCopyText('/source_ea4a0ead5d3fccff3ab394bb', '已取消章后处理'))
      if (!latest || await hashChapterText(latest.content ?? '') !== expectedSourceTextHash) {
        throw new SfProjectCopyError("/source_a3c4b425b4a5431fdc1cf81e", '正文已变化，章节后处理候选已过期。')
      }
    }
    const updateSnapshot = (next: AgentRunSnapshotV1) => {
      snapshot = next
      callbacks.onSnapshot?.(next)
    }
    const shouldRunStep = (stepId: ChapterPostAdoptionStepIdV1): boolean => {
      return isChapterPostAdoptionStepRunnableV1(
        buildChapterPostAdoptionResumePlanV1(snapshot),
        stepId,
      )
    }
    // 1. 一次综合抽取七域候选；作者确认前业务表零写入。
    if (!shouldRunStep(CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization)) {
      if (snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]?.status === 'awaiting_confirmation') {
        callbacks.onOrganizationPending?.()
      }
    } else {
    callbacks.onPhase?.('extracting')
    try {
      await ensureFresh()
      const organizationBinding = snapshot.contract.executionBindings?.find(binding => binding.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization)
      const organizationInstructions = organizationBinding?.version === 1
        ? await restoreChapterOrganizationInstructionsV1(organizationBinding) : undefined
      const organizationAssembly = await assembledFor(
        CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.organization,
        organizationRequestConfig,
        organizationInstructions?.locale,
      )
      const organizationManifest = await manifestFor(
        CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
        CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.organization,
        organizationAssembly,
      )
      await input.assertMayDispatch?.()
      updateSnapshot(await beginChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
        contextManifest: organizationManifest,
        binding: { chapterId: task.chapterId, sourceTextHash: expectedSourceTextHash, promptVersion: CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4, requestSettings: organizationRequestSettings },
        modelIdentity: {
          provider: organizationRequestConfig.provider,
          model: organizationRequestConfig.model,
        },
      }))
      const allRelations = await readOwnedRows<CharacterRelation>(scope, 'characterRelations', { owner: 'world' })
      const scopedCharacters = project.enableMultiWorld
        ? characters.filter(character => (
          character.isCrossWorld
          || (character.homeWorldGroupId ?? null) === (transitionWorldGroupId ?? null)
        ))
        : characters
      const scopedCharacterIds = new Set(
        scopedCharacters.flatMap(character => character.id != null ? [character.id] : []),
      )
      const existingRelations = allRelations.filter(relation => (
        scopedCharacterIds.has(relation.fromCharacterId)
        && scopedCharacterIds.has(relation.toCharacterId)
      ))
      const organizationContextSnapshot = organizationAssembly.included.flatMap((sourceKey, index) => (
        sourceKey === 'chapterContent' ? [] : [organizationAssembly.segments[index]?.content ?? '']
      )).filter(Boolean).join('\n\n')
      const budget = new AgentTeamBudgetTracker(useAIConfigStore.getState().agentTeamBudgetProfile)
      const candidate = await runChapterOrganization({
        instructions: organizationInstructions,
        projectId: project.id!,
        strictModelOutput: true,
        chapterId: task.chapterId,
        chapterTitle: task.chapterTitle,
        worldGroupId: transitionWorldGroupId,
        chapterContent: task.chapterContent,
        stateContext: organizationAssembly.segments.filter((_segment, index) => organizationAssembly.included[index] === 'stateCards').map(segment => segment.content).join('\n'),
        characters: scopedCharacters,
        knownItemNames: itemEntries.map(entry => entry.itemName),
        existingRelations,
        foreshadows: foreshadows,
        storyArcs,
        contextSnapshot: organizationContextSnapshot,
        budget,
        call: async messages => {
          const stepId = CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization
          const attempt = snapshot.projection.steps[stepId].attempt
          const rendered = await recordAgentRunArtifactV1({ scope, runId: snapshot.run.id, stepId, attempt, expectedLastSequence: snapshot.projection.lastSequence, artifactKind: 'rendered-request', content: JSON.stringify({ promptVersion: CHAPTER_ORGANIZATION_MODEL_PROMPT_VERSION_V4, messages, requestSettings: organizationRequestSettings }) })
          updateSnapshot(rendered.snapshot)
          await input.assertMayDispatch?.()
          const raw = await executeRegisteredAIEntryV1('prose.chapter.organize.v2', messages, aiConfig, {
            category: 'chapter.organize', projectId: project.id!,
            contextOverflowPolicy: 'reject', transportRetryPolicy: 'none',
          }, signal, undefined, organizationOptions, organizationResolution)
          const response = await recordAgentRunArtifactV1({ scope, runId: snapshot.run.id, stepId, attempt, expectedLastSequence: snapshot.projection.lastSequence, artifactKind: 'raw-response', content: raw })
          updateSnapshot(response.snapshot)
          return raw
        },
      })
      await ensureFresh()
      const candidateHash = await hashChapterOrganizationCandidateV1(candidate)
      const run = await persistChapterOrganizationCandidate(candidate, {
        durable: {
          runId: snapshot.run.id,
          stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
          attempt: snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization].attempt,
          contextManifestHash: organizationManifest.manifestHash,
          candidateHash,
        },
      })
      updateSnapshot(await recordChapterPostAdoptionOutputV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
        output: run.candidate,
        candidateHash,
        requiresConfirmation: true,
      }))
      callbacks.onOrganization?.(run)
      callbacks.onOrganizationPending?.()
    } catch (error) {
      try {
        updateSnapshot(await readAgentRunV1(scope, snapshot.run.id))
      } catch {
        // Keep the original processing error when a refresh window prevents a re-read.
      }
      const failure = await classifyAgentRunFailureV1(error)
      updateSnapshot(await failChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
        ...failure,
      }))
      if (!signal?.aborted) {
        callbacks.onError?.(error instanceof ChapterOrganizationInstructionErrorV1 ? error.formatNative(getLang()) : error instanceof Error ? error.message : getProjectCopy().text('/source_a7208dbadb0c09055f68a95e'))
      }
      if (signal?.aborted) return
    } finally {
      callbacks.onPhase?.('idle')
    }
    }

    // 2. summary + handoff 仍只调用一次模型，并由原子 CAS 写回 chapters。
    const memoryTransport: ChatResult = { beforeModelDispatch: input.assertMayDispatch }
    let memoryAnswerStored = false
    if (shouldRunStep(CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory)) try {
      callbacks.onPhase?.('memory')
      await ensureFresh()
      const memoryAssembly = await assembledFor(
        CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.memory,
        memoryRequestConfig,
        memoryLocale,
      )
      updateSnapshot(await beginChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
        contextManifest: await manifestFor(
          CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
          CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.memory,
          memoryAssembly,
        ),
        binding: { chapterId: task.chapterId, sourceTextHash: expectedSourceTextHash },
        modelIdentity: {
          provider: memoryRequestConfig.provider,
          model: memoryRequestConfig.model,
        },
      }))
      const memoryResult = await runChapterMemoryTask({
        signal,
        projectId: project.id!,
        instructionLocale: memoryLocale,
        expectedPromptExecution: memoryPromptExecution,
        assertMayCommit: input.assertMayCommitMemory,
        call: async (messages, beforeModelDispatch) => {
          withModelDispatchCheckV1(memoryTransport, beforeModelDispatch)
          const stepId = CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory
          const attempt = snapshot.projection.steps[stepId].attempt
          const rendered = await recordAgentRunArtifactV1({ scope, runId: snapshot.run.id, stepId, attempt,
            expectedLastSequence: snapshot.projection.lastSequence, artifactKind: 'rendered-request', content: JSON.stringify({ messages, requestSettings: memoryRequestSettings }) })
          updateSnapshot(rendered.snapshot)
          await input.assertMayDispatch?.()
          const raw = await executeRegisteredAIEntryV1('prose.chapter.memory.v2', messages, aiConfig,
            { category: 'chapter.memory', projectId: project.id!, contextOverflowPolicy: 'reject', transportRetryPolicy: 'none' }, signal, memoryTransport, memoryOptions, memoryResolution)
          const original = await recordAgentRunArtifactV1({ scope, runId: snapshot.run.id, stepId, attempt,
            expectedLastSequence: snapshot.projection.lastSequence, artifactKind: 'raw-response', content: raw })
          updateSnapshot(original.snapshot)
          memoryAnswerStored = true
          return raw
        },
        chapterId: task.chapterId,
        chapterTitle: task.chapterTitle,
        chapterContent: task.chapterContent,
      })
      const result = memoryResult.status
      if (result === 'written') callbacks.onMemoryWritten?.(task.chapterId)
      if (result !== 'written') throw ((sfErrorP0) => new SfProjectCopyError("/source_4365ddf52c765072f01f5765", `章节记忆后处理未写入：${sfErrorP0}`, {p0: sfErrorP0}))(`${(result)}`)
      updateSnapshot(await recordChapterPostAdoptionOutputV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
        output: { status: result, sourceTextHash: expectedSourceTextHash },
      }))
      updateSnapshot(await succeedChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
        output: { status: result, sourceTextHash: expectedSourceTextHash },
      }))
    } catch (error) {
      const status = memoryTransport.requestLifecycle?.responseStatus ?? 0
      const replyUnrecoverable = !memoryAnswerStored && (memoryTransport.requestLifecycle?.phase === 'request-dispatched' || (status >= 200 && status < 300))
      const failure = { ...await classifyAgentRunFailureV1(error), ...(replyUnrecoverable && {
        code: 'memory_response_not_recoverable', retryable: false, category: 'unknown' as const, action: 'pause-for-author' as const,
      }) }
      updateSnapshot(await failChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory,
        ...failure,
      }))
      callbacks.onError?.(memoryLocale === undefined ? error instanceof Error ? error.message : getProjectCopy().text('/source_384d36bf56d0cf1b6174be13')
        : isKnownAuthorSaveFailure(error) ? authorSaveFailureText(getLang(), error) : chapterMemoryTextV1(getLang(), 'failed'))
    } finally {
      callbacks.onPhase?.('idle')
    }

    // 3. 记忆写回后再重建检索与层级摘要，避免把刚生成的可信摘要留在 pending 状态。
    if (shouldRunStep(CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval)) try {
      await ensureFresh()
      const retrievalAssembly = await assembledFor(CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.retrieval)
      updateSnapshot(await beginChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval,
        contextManifest: await manifestFor(
          CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval,
          CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.retrieval,
          retrievalAssembly,
        ),
        model: false,
      }))
      const chapter = await db.chapters.get(task.chapterId)
      if (!chapter) throw new SfProjectCopyError("/source_e0cbf5c88469196e38c4b1ab", '章节在后处理期间不可见。')
      const chunks = await rebuildChapterChunks({
        projectId: project.id!,
        chapter: { ...chapter, content: task.chapterContent },
        worldGroupId: transitionWorldGroupId,
        knownEntities: characters.map(c => c.name),
        scope,
      })
      const summaries = await rebuildProjectNarrativeSummaries({ projectId: project.id!, scope })
      const embCfg = useAIConfigStore.getState().embedding
      if (isEmbeddingReady(embCfg)) {
        const assertMayEmbed = input.assertMayEmbed
        const embeddings = ensureChunkEmbeddings({ projectId: project.id!, cfg: embCfg, scope, chapterIds: [task.chapterId],
          ...(assertMayEmbed && { signal, assertMayDispatch: async () => { await ensureFresh(); await assertMayEmbed(embCfg) } }) })
          .catch(e => console.warn('[ChapterPostAdoption] 语义索引补建失败（关键词检索仍可用）:', e))
        // With an external connection, keep optional provider calls within
        // the original action lifetime and its dispatch authorization.
        if (assertMayEmbed) await embeddings
      }
      updateSnapshot(await succeedChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval,
        output: { chunks, summaries, sourceTextHash: expectedSourceTextHash },
      }))
    } catch (error) {
      const failure = await classifyAgentRunFailureV1(error)
      updateSnapshot(await failChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval,
        ...failure,
      }))
      callbacks.onError?.(error instanceof Error ? error.message : getProjectCopy().text('/source_e87e4738369f0f62cea51a0b'))
    }

    // 4. 零 token 确定性一致性守卫。报告进入同一 durable Run；语义深审仍由作者显式触发。
    if (shouldRunStep(CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency)) try {
      await ensureFresh()
      const consistencyAssembly = await assembledFor(CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.consistency)
      const consistencyManifest = await manifestFor(
        CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
        CHAPTER_POST_ADOPTION_STEP_SOURCE_KEYS_V1.consistency,
        consistencyAssembly,
      )
      updateSnapshot(await beginChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
        contextManifest: consistencyManifest,
        model: false,
      }))
      const guard = await runBackgroundConsistencyAgent({
        projectId: project.id!,
        chapterId: task.chapterId,
        chapterTitle: task.chapterTitle,
        worldGroupId: transitionWorldGroupId,
        chapterContent: task.chapterContent,
        budget: new AgentTeamBudgetTracker(useAIConfigStore.getState().agentTeamBudgetProfile),
        contextEvidence: {
          included: consistencyAssembly.included,
          omitted: consistencyAssembly.omitted,
          trimmed: consistencyAssembly.trimmed,
          inputTokens: consistencyAssembly.totalInputTokens,
          inputBudget: consistencyAssembly.inputBudget,
        },
      })
      await ensureFresh()
      const candidateHash = await hashConsistencyAgentCandidateV1(guard)
      const durableGuard = {
        ...guard,
        durable: {
          runId: snapshot.run.id,
          stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
          attempt: snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency].attempt,
          contextManifestHash: consistencyManifest.manifestHash,
          candidateHash,
        },
      }
      const run = await persistConsistencyAgentCandidate(durableGuard)
      updateSnapshot(await recordChapterPostAdoptionOutputV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
        output: durableGuard,
        candidateHash,
        requiresConfirmation: false,
        modelResponded: false,
      }))
      updateSnapshot(await succeedChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
        output: durableGuard,
      }))
      callbacks.onConsistency?.(run)
    } catch (error) {
      const failure = await classifyAgentRunFailureV1(error)
      updateSnapshot(await failChapterPostAdoptionStepV1({
        scope,
        snapshot,
        stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency,
        ...failure,
      }))
      callbacks.onError?.(error instanceof Error ? error.message : getProjectCopy().text('/source_0af04e7da80bb5228a3270a5'))
    }

    const selectedStepIds = (snapshot.contract.automationAuthorization?.taskTypes
      ?? ['organization', 'memory', 'retrieval', 'consistency']).map(taskType => (
      taskType === 'organization' ? CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization
        : taskType === 'memory' ? CHAPTER_POST_ADOPTION_STEP_IDS_V1.memory
          : taskType === 'retrieval' ? CHAPTER_POST_ADOPTION_STEP_IDS_V1.retrieval
            : CHAPTER_POST_ADOPTION_STEP_IDS_V1.consistency
    ))
    if (selectedStepIds.every(stepId => snapshot.projection.steps[stepId]?.status === 'succeeded')) {
      try {
        const verified = await verifyChapterPostAdoptionRunV1({ scope, runId: snapshot.run.id })
        updateSnapshot(verified.snapshot)
      } catch (error) {
        callbacks.onError?.(error instanceof Error ? error.message : getProjectCopy().text('/source_e14071162eac3f63522a000a'))
      }
    }
}

/** Prepare the existing Work policy before any post-adoption model call. */
export async function prepareChapterPostAdoptionV1(input: {
  project: Project; scope?: WorkspaceScope; aiConfig: AIConfig; task: ChapterPostAdoptionTaskV1
}) {
  const { project, aiConfig, task } = input
  const instructionLocale = task.instructionLocale ?? getLang()
  const scope = input.scope ?? await resolveScopeLike(project.id!)
  const invalidation = await invalidateChapterPostAdoptionDerivativesV1({ scope, chapterId: task.chapterId })
  const plan = await inspectChapterPostAdoptionPlanV1({ scope, aiConfig, task: { ...task, instructionLocale } })
  const snapshot = await linkChapterPostAdoptionPlanV1({ scope, task: { ...task, instructionLocale }, plan })
  return { settings: plan.settings, invalidation, snapshot, reason: plan.reason }
}

/** Use the exact reviewed manuscript for budget estimates, including before it is saved. */
export async function inspectChapterPostAdoptionPlanV1(input: {
  scope: WorkspaceScope; aiConfig: AIConfig; task: Pick<ChapterPostAdoptionTaskV1, 'chapterId' | 'chapterContent' | 'instructionLocale'>
}): Promise<ChapterPostAdoptionPlanV1> {
  const { scope, aiConfig, task } = input
  const locale = task.instructionLocale ?? getLang()
  await prepareProjectCopyLocale(locale)
  const copy = projectCopyTranslator(locale)
  const settings = await readWorkPostAdoptionSettingsV1(scope)
  if (settings.policy === 'off') return { settings, settingsHash: await hashCanonicalValue(settings), authorization: null, reason: copy.text('/source_676be63730ff9ece375db5bf') }
  const organization = resolveRequestConfig(aiConfig, { category: 'chapter.organize', projectId: scope.projectId }).config
  const memory = resolveRequestConfig(aiConfig, { category: 'chapter.memory', projectId: scope.projectId }).config
  if ((settings.taskTypes.includes('organization') && !organization.model.trim())
    || (settings.taskTypes.includes('memory') && !memory.model.trim())) {
    return { settings, settingsHash: await hashCanonicalValue(settings), authorization: null, reason: copy.text('/source_6720f37182f2e0100a60ed98') }
  }
  const authorization = await buildPostAdoptionAuthorizationSnapshotV1({
    scope, chapterId: task.chapterId, sourceTextHash: await hashChapterText(task.chapterContent), settings, reviewedContent: task.chapterContent,
    modelRoutes: [
      { taskType: 'organization', provider: organization.provider, model: organization.model },
      { taskType: 'memory', provider: memory.provider, model: memory.model },
    ],
  })
  const reason = settings.policy === 'auto-with-budget' ? preflightPostAdoptionAutoV1(authorization).reason : null
  return { settings, settingsHash: authorization.settingsHash, authorization, reason }
}

/** Reuse the native parent relation, including after an interrupted author action. */
export async function linkChapterPostAdoptionPlanV1(input: {
  scope: WorkspaceScope; task: Pick<ChapterPostAdoptionTaskV1, 'chapterId' | 'parent' | 'instructionLocale'>; plan: ChapterPostAdoptionPlanV1
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}): Promise<AgentRunSnapshotV1 | null> {
  const { scope, task, plan, assertCommitAuthority } = input
  if (plan.reason || !plan.authorization) return null
  const locale = task.instructionLocale ?? getLang()
  const [memoryInstructions, organizationInstructions] = await Promise.all([
    plan.settings.taskTypes.includes('memory') ? captureChapterMemoryInstructionsV1(locale) : undefined,
    plan.settings.taskTypes.includes('organization') ? captureChapterOrganizationInstructionsV1(locale) : undefined,
  ])
  const chapter = await db.chapters.get(task.chapterId)
  const outline = chapter?.outlineNodeId == null ? null : await db.outlineNodes.get(chapter.outlineNodeId)
  const parentRun = task.parent ? await readAgentRunV1(scope, task.parent.runId) : null
  return createChapterPostAdoptionDurableRunV1({ scope, worldGroupId: parentRun ? parentRun.run.worldGroupId ?? null : outline?.worldGroupId ?? null,
    chapterId: task.chapterId, parent: task.parent, authorization: plan.authorization, memoryInstructions, organizationInstructions, assertCommitAuthority })
}
