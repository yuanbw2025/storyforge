import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { getLang } from '../../i18n'
import { chatRuntimeReviewInstructionTextV1 } from '../../i18n/chat-review-instructions'
import { chatRuntimeReviewInstructionFlagsV1 } from './review-instructions'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'

import {chatCoordinatorAudienceVersionV1} from './coordinator-audience'

import {parseChatControlHandoffReviewV1, readChatControlHandoffBasisV1} from './control-handoff-contract'
import {assertChatControlHandoffBindingsV1} from './control-handoff-wire'
import {assertChatTurnCompletionReviewVersionV1} from './turn-completion'
import {readChatActionChoiceEvidenceV1} from './action-choice-evidence'
import {boundedChatOutputTokensV1} from './action-output-contract'
import {assertChatActionChoiceInputBudgetV1} from './action-choice-input-budget'

import {readChatCoordinatorSelectionEvidenceV1} from '../registry/context-sources'

import {supportsChatDiscoveryEvidenceReviewerV1} from './discovery-evidence-context'

import {assertChatSceneTransitionReviewVersionV1} from './narrative-scene-transition'
import {assertChatInquiryBindingV1, chatInquiryReviewPassedV1} from './narrative-inquiry'

import {assertChatConversationEvidenceReviewVersionV1} from './narrative-conversation-evidence'
import {normalizeChatReviewResponseV1, supportsChatKnownFactReviewNormalizationV1} from './review-normalization'

import {assertChatThreadFollowupReviewVersionV1} from './narrative-thread-followup'
import {assertChatSceneTransitionInputV1, assertChatMemoryCorrectionInputV1, readChatCandidateRetrievalVersion} from './context-reader-version'
import {assertChatMemoryReconciliationReviewsV1, assertChatMemoryReconciliationReviewVersionV1, isChatActionReviewOutputV1} from './memory-reconciliation'

import {interactionRetrievalView} from './runtime'
import {readProductRuntimeState} from './runtime-api'
import {chat, resolveRequestConfig, type ChatResult} from '../ai/client'
import {recordChatActionOutputBudgetV1, readChatActionOutputBudgetV1} from './action-choice-output-budget'
import {appendAgentRunEventV1, readInstanceAgentRunV1, type AgentRunSnapshotV1} from '../agent/run/event-store'
import {createAgentRunCheckpointV1} from '../agent/run/checkpoint'
import {createContextManifestFromAssemblyV1} from '../agent/run/context-manifest'
import {assertRuntimeHarnessFreshV1} from '../agent/run/runtime-scope'
import {canonicalStringify, hashCanonicalValue} from '../agent/run/hash'
import {assembleContext} from '../registry/assemble-context'
import {readAgentRunArtifactExactV1, recordAgentRunArtifactV1} from '../memory/artifact-store'
import {chatNarrativeActionReviewPassedV1, parseChatNarrativeActionReviewV1} from './narrative-actions'
import {assertChatCommitmentReviewVersionV1} from './narrative-commitments'
import {parseChatSituationReviewV1} from './narrative-situations'
import {bindChatNarrativeOptionsReviewV1} from './narrative-options'
import type {ChatMessage, WorkspaceScope} from '../types'
import type {ChatSituationCandidateV1, ChatControlHandoffCandidateV1, ChatNarrativeActionCandidateV1, ChatNarrativeOptionsCandidateV1, InteractionRuntimeGenerationInputV1} from './harness'

export const CHAT_SITUATION_REVIEW_STEP_V1 = 'interaction:situation-review'
export const CHAT_ACTION_REVIEW_STEP_V1 = 'interaction:action-review'
const candidateStep = 'interaction:runtime-candidate'
function fail(message: string | SfProjectCopyFragment): never {throw ((sfErrorP0) => new SfProjectCopyError("/source_d3434e64e28a9e4eb61e6f64", `[narrative-review] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))}
async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: unknown) {
  return appendAgentRunEventV1({scope, runId: snapshot.run.id, productRuntimeSessionId: snapshot.run.productRuntimeSessionId!,
    type, payload, expectedLastSequence: snapshot.projection.lastSequence} as Parameters<typeof appendAgentRunEventV1>[0])
}

/** The caller holds the same cross-tab lock as construction. Recovery consumes
 * retained raw output, never resends a request with unknown outcome. */
export async function reviewRuntimeChatCandidateV1<T extends ChatSituationCandidateV1 | ChatControlHandoffCandidateV1 | ChatNarrativeActionCandidateV1 | ChatNarrativeOptionsCandidateV1>(input: InteractionRuntimeGenerationInputV1 & {
  snapshot: AgentRunSnapshotV1; candidate: T
}): Promise<{snapshot: AgentRunSnapshotV1; candidate: T}> {
  const instructionLocale = input.instructionLocale ?? getLang()
  let snapshot = await readInstanceAgentRunV1(input.scope, input.snapshot.run.id)
  const candidate = input.candidate, situation = candidate.kind === 'chat-situation-candidate'
  const options = candidate.kind === 'chat-narrative-options-candidate'
  const control = candidate.kind === 'chat-control-handoff-candidate'
  if (control) assertChatControlHandoffBindingsV1(snapshot.contract, candidate.handoff)
  const stepId = situation ? CHAT_SITUATION_REVIEW_STEP_V1 : CHAT_ACTION_REVIEW_STEP_V1
  const reviewSkill = situation ? 'character.chat-situation-review' : options ? 'character.chat-narrative-options-review' : 'character.chat-narrative-action-review'
  const freshness = {scope: input.scope, contractScope: snapshot.contract.scope, participantKey: candidate.participantKey,
    ...(situation ? {view: 'chat-situation' as const} : {})}
  const reviewBinding = snapshot.contract.executionBindings?.find(b => b.stepId === stepId && b.skillId === reviewSkill)
  if (!reviewBinding) fail(new SfProjectCopyText("/source_116f41487cd96b09023b21cb",'旧候选没有审查合同，请取消后明确发起新行动；原有内容仍保留'))
  if (situation) assertChatInquiryBindingV1(candidate.draft.inquiryResult,
    snapshot.contract.executionBindings?.find(binding => binding.skillId === 'character.chat-situation-construction')?.promptVersion, reviewBinding.promptVersion)
  const actions = situation || control ? [] : options ? candidate.options : [candidate.action]
  assertChatTurnCompletionReviewVersionV1(actions, reviewBinding.promptVersion)
  assertChatSceneTransitionReviewVersionV1(actions, reviewBinding.promptVersion)
  assertChatConversationEvidenceReviewVersionV1(actions, reviewBinding.promptVersion)
  assertChatThreadFollowupReviewVersionV1(actions, reviewBinding.promptVersion)
  const {compact, naturalDisclosure, memoryReconciliation} = chatRuntimeReviewInstructionFlagsV1(reviewBinding.promptVersion)

  assertChatCommitmentReviewVersionV1(actions, reviewBinding.promptVersion)

  if (!naturalDisclosure && actions.some(a => a.disclosures.some(d => d.wording === 'equivalent'))) fail(new SfProjectCopyText("/source_00ea32c75ebf3dd5564c8dbb",'旧审查合同不支持自然转述；保留原候选，不自动更换合同或重发'))
  if (!situation && !control && candidate.review) assertChatMemoryReconciliationReviewVersionV1(
    options ? candidate.review.optionReviews.map(r => r.review) : [candidate.review], reviewBinding.promptVersion)
  if (!situation && !control && snapshot.projection.state !== 'completed') {
    await assertRuntimeHarnessFreshV1(freshness)
    const state = (await readProductRuntimeState(input.productRuntimeSessionId)).interaction!
    assertChatMemoryReconciliationReviewsV1(state, candidate.participantKey, candidate.review
      ? options ? candidate.review.optionReviews.map(r => r.review) : [candidate.review] : [], reviewBinding.promptVersion)
    await assertChatMemoryCorrectionInputV1(snapshot, input.scope.projectId, state, candidate.participantKey)
    await assertChatSceneTransitionInputV1(snapshot, input.scope.projectId, state, candidate.participantKey, actions)
  }
  if (candidate.review) return {snapshot, candidate}
  if (snapshot.projection.state !== 'running') fail(new SfProjectCopyText("/source_8c5da0d4137bd8b2124ff20b",'当前叙事运行已停止，不能继续审查'))
  await assertRuntimeHarnessFreshV1(freshness)
  const retained = snapshot.events.find(e => e.type === 'evidence.artifact.recorded' && e.payload.stepId === stepId && e.payload.artifactKind === 'raw-response')
  const requested = snapshot.events.some(e => e.type === 'model.requested' && e.payload.stepId === stepId)
  if (!retained && reviewBinding.version !== 2) fail(new SfProjectCopyText("/source_538133cf623eb1353e39ee82",'旧审查步骤缺少冻结输出上限，请取消后明确发起新行动'))
  if (requested && !retained) fail(new SfProjectCopyText("/source_ec3f79fa3cee9f15b6be1721",'审查请求结果未知，请取消本次运行；不会重复调用模型'))
  try {
    if (input.signal?.aborted) fail(new SfProjectCopyText("/source_fedb2dce4f67effeee12f6c7",'叙事审查已取消'))
    let output: string
    if (retained?.type === 'evidence.artifact.recorded') {
      output = await readAgentRunArtifactExactV1({projectId: input.scope.projectId, artifactKind: 'raw-response', contentHash: retained.payload.contentHash})
    } else {
      const status = snapshot.projection.steps[stepId]?.status
      if (!status) snapshot = await append(input.scope, snapshot, 'step.scheduled', {stepId})
      if (snapshot.projection.steps[stepId]?.status === 'scheduled') snapshot = await append(input.scope, snapshot, 'step.started', {stepId, attempt: 1})
      if (snapshot.projection.steps[stepId]?.status !== 'running') fail(new SfProjectCopyText("/source_8b3d94d2ee3b87a9702bcaba",'审查步骤无法继续'))
      const retrievalVersion = await readChatCandidateRetrievalVersion(snapshot, input.scope.projectId,
        situation ? 'chatSituationRuntime' : 'interactionRuntime', situation ? undefined : candidate.participantKey,
        situation ? undefined : (await readProductRuntimeState(input.productRuntimeSessionId)).interaction!)
      const sourceKeys = ['chatSituationRuntime', situation ? 'chatSituationCandidate' : 'chatActionCandidate']
      const assembled = await assembleContext({locale: instructionLocale, projectId: input.scope.projectId, scope: input.scope,
        worldGroupId: snapshot.contract.scope.worldGroupId, productRuntimeSessionId: input.productRuntimeSessionId,
        ...(situation ? {chatSituationCandidateRunId: snapshot.run.id} : {chatActionCandidateRunId: snapshot.run.id}), sourceKeys, ...(!(input.runReviewAI ?? input.runAI) && input.aiConfig ? {modelConfig: resolveRequestConfig(input.aiConfig, {category: `runtime.${reviewSkill}`}).config, provider: input.aiConfig.provider, model: input.aiConfig.model} : {}),
        inputBudgetMaxTokens: 24_000})
      if (sourceKeys.some(key => !assembled.included.includes(key))) fail(new SfProjectCopyText("/source_b035c40ae5bd3b1402474ca5",'叙事审查上下文不完整'))
      if (control) {
        const state = (await readProductRuntimeState(input.productRuntimeSessionId)).interaction!
        const {choice} = await readChatActionChoiceEvidenceV1({scope: input.scope, snapshot, participantKey: candidate.participantKey})
        const required = canonicalStringify({actorKey: candidate.participantKey, handoff: candidate.handoff, actionChoice: choice,
          basisMessages: readChatControlHandoffBasisV1(state, candidate.participantKey, candidate.handoff)})
        if (!assembled.text.includes(required)) fail(new SfProjectCopyText("/source_e9210d45282217a69dd06b28",'交还控制审查的完整来源及后续对话被裁剪，不能判断未决状态'))
      }
      await assertRuntimeHarnessFreshV1(freshness)
      const manifest = await createContextManifestFromAssemblyV1({runId: snapshot.run.id, stepId, attempt: 1,
        projectId: input.scope.projectId, worldGroupId: snapshot.contract.scope.worldGroupId, declaredSourceKeys: sourceKeys,
        assembled, readerVersion: chatCoordinatorAudienceVersionV1(snapshot.contract) === 2
          ? situation ? (reviewBinding.promptVersion === 'chat-situation-review-v19' ? 'chat-situation-review-v17' : ['chat-situation-review-v17', 'chat-situation-review-v18', 'chat-situation-review-v19'].includes(reviewBinding.promptVersion) ? 'chat-situation-review-v16' : 'chat-situation-review-v15') : control ? (candidate.handoff.version === 3 ? 'chat-maintained-pause-review-v1' : candidate.handoff.version === 2 ? 'chat-turn-end-control-review-v2' : 'chat-control-handoff-review-v5') : 'chat-action-review-v18'
          : control ? (candidate.handoff.version === 2 ? 'chat-turn-end-control-review-v1' : retrievalVersion === 'chat-relevance-v14' ? 'chat-control-handoff-review-v5' : retrievalVersion === 'chat-relevance-v13' ? 'chat-control-handoff-review-v4' : retrievalVersion === 'chat-relevance-v12' ? 'chat-control-handoff-review-v3' : retrievalVersion === 'chat-relevance-v11' ? 'chat-control-handoff-review-v2' : 'chat-control-handoff-review-v1')
          : retrievalVersion === 'chat-relevance-v14' ? 'chat-action-review-v18' : retrievalVersion === 'chat-relevance-v13' ? 'chat-action-review-v17' : retrievalVersion === 'chat-relevance-v12' ? 'chat-action-review-v16' : retrievalVersion === 'chat-relevance-v11' ? 'chat-action-review-v15' : retrievalVersion === 'chat-relevance-v10' ? 'chat-action-review-v14'
          : retrievalVersion === 'chat-relevance-v9' ? situation ? 'chat-situation-review-v14' : 'chat-action-review-v13'
          : retrievalVersion === 'chat-relevance-v8' ? situation ? 'chat-situation-review-v13' : 'chat-action-review-v12'
          : retrievalVersion === 'chat-relevance-v7' ? situation ? 'chat-situation-review-v12' : 'chat-action-review-v11'
          : retrievalVersion === 'chat-relevance-v6' ? situation ? 'chat-situation-review-v11' : 'chat-action-review-v10'
          : retrievalVersion === 'chat-relevance-v5' ? situation ? 'chat-situation-review-v10' : 'chat-action-review-v9'
          : situation ? (supportsChatDiscoveryEvidenceReviewerV1(reviewBinding.promptVersion) ? 'chat-situation-review-v9' : ['chat-situation-review-v7', 'chat-situation-review-v8', 'chat-situation-review-v9'].includes(reviewBinding.promptVersion) ? 'chat-situation-review-v8' : 'chat-situation-review-v7') : memoryReconciliation ? 'chat-action-review-v8' : 'chat-action-review-v7'})
      snapshot = await append(input.scope, snapshot, 'context.assembled', {stepId, attempt: 1, manifestHash: manifest.manifestHash})
      if (retrievalVersion === 'chat-relevance-v9' || retrievalVersion === 'chat-relevance-v10' || (retrievalVersion === 'chat-relevance-v11' || retrievalVersion === 'chat-relevance-v12' || retrievalVersion === 'chat-relevance-v13' || retrievalVersion === 'chat-relevance-v14')) {
        const coordinatorSelection = await readChatCoordinatorSelectionEvidenceV1({locale: instructionLocale, projectId: input.scope.projectId, scope: input.scope,
          worldGroupId: snapshot.contract.scope.worldGroupId, productRuntimeSessionId: input.productRuntimeSessionId,
          ...(situation ? {chatSituationCandidateRunId: snapshot.run.id} : {chatActionCandidateRunId: snapshot.run.id})}, assembled.text)
        if (!coordinatorSelection) fail(new SfProjectCopyText("/source_cc476159d4548d9aecb40049",'协调历史选择证据缺失'))
        snapshot = (await recordAgentRunArtifactV1({scope: input.scope, runId: snapshot.run.id, productRuntimeSessionId: input.productRuntimeSessionId,
          artifactKind: 'context-packet', content: JSON.stringify({version: 1, participantKey: candidate.participantKey, manifest, text: assembled.text, coordinatorSelection}),
          stepId, attempt: 1, expectedLastSequence: snapshot.projection.lastSequence})).snapshot
      }

      const roleContext = !situation && compact ? interactionRetrievalView((await readProductRuntimeState(input.productRuntimeSessionId)).interaction!, candidate.participantKey) : undefined
      await assertRuntimeHarnessFreshV1(freshness)
      const messages: ChatMessage[] = [{role: 'system', content: chatRuntimeReviewInstructionTextV1(instructionLocale, {candidate, promptVersion: reviewBinding.promptVersion, roleContext})}, {role: 'user', content: assembled.text}]
      snapshot = (await recordAgentRunArtifactV1({scope: input.scope, runId: snapshot.run.id,
        productRuntimeSessionId: input.productRuntimeSessionId, artifactKind: 'rendered-request', content: JSON.stringify(messages),
        stepId, attempt: 1, expectedLastSequence: snapshot.projection.lastSequence})).snapshot
      await assertChatActionChoiceInputBudgetV1({scope: input.scope, snapshot, stepId, messages})
      snapshot = await append(input.scope, snapshot, 'model.requested', {stepId, attempt: 1,
        bindingHash: await hashCanonicalValue({runtimeBindingHash: snapshot.contract.runtimeBindingHash, manifestHash: manifest.manifestHash, messages})})
      if (input.signal?.aborted) fail(new SfProjectCopyText("/source_fedb2dce4f67effeee12f6c7",'叙事审查已取消'))
      const runAI = input.runReviewAI ?? input.runAI
      const reviewOutputTokens = reviewBinding.version === 2 ? requireFixedBudgetValueV1(reviewBinding.maxOutputTokens) : fail(new SfProjectCopyText("/source_b5fa88f57cf7ce229c76bec8",'审查步骤缺少冻结输出预算'))
      if (!runAI && !input.aiConfig) fail(new SfProjectCopyText("/source_e7dd5e77097ebb6660e52e91",'缺少叙事审查 AI 配置'))
      const result: ChatResult = {}
      const callConfig = input.aiConfig ? {...input.aiConfig, maxTokens: boundedChatOutputTokensV1(input.aiConfig.maxTokens, reviewOutputTokens)} : undefined
      const meta = {
        category: `runtime.${reviewSkill}`, projectId: input.scope.projectId, contextOverflowPolicy: 'reject',
      } as const
      const frozen = callConfig && input.assertModelDispatchAuthority ? resolveRequestConfig(callConfig, meta) : undefined
      if (frozen && input.assertModelDispatchAuthority) {
        const assertAuthority = input.assertModelDispatchAuthority
        result.beforeModelDispatch = () => assertAuthority(frozen.config, meta.category)
      }
      output = runAI ? await runAI(messages, input.signal) : await chat(messages, callConfig!, meta, input.signal, result, undefined, frozen)
      snapshot = await append(input.scope, snapshot, 'model.responded', {stepId, attempt: 1, outputHash: await hashCanonicalValue(output)})
      snapshot = (await recordAgentRunArtifactV1({scope: input.scope, runId: snapshot.run.id,
        productRuntimeSessionId: input.productRuntimeSessionId, artifactKind: 'raw-response', content: output,
        stepId, attempt: 1, expectedLastSequence: snapshot.projection.lastSequence})).snapshot
      snapshot = await recordChatActionOutputBudgetV1({scope: input.scope, snapshot, stepId, output, result, aiConfig: callConfig, injected: !!runAI})
    }
    await readChatActionOutputBudgetV1(input.scope, snapshot)
    if (input.signal?.aborted) fail(new SfProjectCopyText("/source_fedb2dce4f67effeee12f6c7",'叙事审查已取消'))
    const source = output.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/, '$1')
    let row: Record<string, unknown>
    try {row = JSON.parse(source) as Record<string, unknown>}
    catch {fail(new SfProjectCopyText("/source_5b9589d65891b44f297cbb3a",'审查响应格式无效；原始结果已保存，尚未提交表达或后果'))}
    if (!row || Array.isArray(row) || !(options ? Object.keys(row).join(',') === 'options' : situation ? Object.keys(row).sort().join(',') === (candidate.kind === 'chat-situation-candidate' && candidate.draft.inquiryResult ? 'checks,inquiryReview' : 'checks') : control ? Object.keys(row).join(',') === 'checks' : isChatActionReviewOutputV1(row, actions.some(action => action.turnCompletion != null) ? ['turnCompletionCheck'] : []))) fail(new SfProjectCopyText("/source_301f66c139c58d30584ea11d",'叙事审查输出字段无效'))
    if (!situation && !control) {
      await assertRuntimeHarnessFreshV1(freshness)
      const normalizationState = (await readProductRuntimeState(input.productRuntimeSessionId)).interaction!
      await assertRuntimeHarnessFreshV1(freshness)
      const normalized = normalizeChatReviewResponseV1({output: row, actions, options, promptVersion: reviewBinding.promptVersion,
        state: normalizationState, actorKey: candidate.participantKey})
      if (normalized.removed.length) {
        snapshot = (await recordAgentRunArtifactV1({scope: input.scope, runId: snapshot.run.id,
          productRuntimeSessionId: input.productRuntimeSessionId, artifactKind: 'tool-result',
          content: canonicalStringify({schema: 'storyforge.chat-review-normalization', version: 1, promptVersion: reviewBinding.promptVersion,
            modelOutputHash: await hashCanonicalValue(output), parsedResponseHash: await hashCanonicalValue(row), normalizedOutputHash: await hashCanonicalValue(normalized.output),
            rule: supportsChatKnownFactReviewNormalizationV1(reviewBinding.promptVersion) ? 'redundant-affirmative-disclosure-checks-v2' : 'redundant-affirmative-exact-disclosure-checks',
            ...(supportsChatKnownFactReviewNormalizationV1(reviewBinding.promptVersion) ? {baseStateHash: snapshot.contract.scope.runtime?.stateHash, actorKey: candidate.participantKey} : {}), removed: normalized.removed}),
          stepId, attempt: 1, expectedLastSequence: snapshot.projection.lastSequence})).snapshot
      }
      row = normalized.output
    }
    const review = candidate.kind === 'chat-control-handoff-candidate'
      ? parseChatControlHandoffReviewV1({...row, reviewedHandoffJson: canonicalStringify(candidate.handoff)}, candidate.handoff)
      : candidate.kind === 'chat-situation-candidate'
      ? parseChatSituationReviewV1({...row, reviewedProposalJson: canonicalStringify(candidate.draft)}, candidate.draft)
      : candidate.kind === 'chat-narrative-options-candidate' ? bindChatNarrativeOptionsReviewV1(row, candidate.options)
        : parseChatNarrativeActionReviewV1({...row, reviewedActionJson: canonicalStringify(candidate.action)}, candidate.action)
    if ('optionReviews' in review || 'reviewedActionJson' in review) assertChatMemoryReconciliationReviewVersionV1(
      'optionReviews' in review ? review.optionReviews.map(r => r.review) : [review], reviewBinding.promptVersion)
    const actionReviews = 'optionReviews' in review ? review.optionReviews.map(r => r.review) : 'reviewedActionJson' in review ? [review] : []
    if (actionReviews.length) {
      const state = (await readProductRuntimeState(input.productRuntimeSessionId)).interaction
      if (!state) fail(new SfProjectCopyText("/source_32533459bea9deb72ad4fce0",'记忆修正核对缺少角色运行状态'))
      assertChatMemoryReconciliationReviewsV1(state, candidate.participantKey, actionReviews, reviewBinding.promptVersion)
    }
    const passed = 'optionReviews' in review ? review.optionReviews.every(r => chatNarrativeActionReviewPassedV1(r.review))
      : 'reviewedActionJson' in review ? chatNarrativeActionReviewPassedV1(review) : review.checks.every(check => check.passed) && (!('inquiryReview' in review) || !review.inquiryReview || chatInquiryReviewPassedV1(review.inquiryReview))
    if (!passed) fail(situation ? new SfForwardedCopy("/source_98954fcb6b969d0e2a4c0d58",'情境语义审查未通过，原有局面保留') : new SfForwardedCopy("/source_2e6ce8baffbbe17e25414f3f",'行动语义审查未通过，表达与后果均未提交'))
    await assertRuntimeHarnessFreshV1(freshness)
    if (snapshot.projection.steps[stepId]?.status !== 'succeeded') snapshot = await append(input.scope, snapshot, 'step.succeeded', {stepId, attempt: 1, outputHash: await hashCanonicalValue(review)})
    const {candidateHash: _oldHash, ...body} = candidate
    const reviewed = {...body, review}
    const finalCandidate = {...reviewed, candidateHash: await hashCanonicalValue(reviewed)} as T
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {stepId: candidateStep, attempt: 1, candidateHash: finalCandidate.candidateHash, requiresConfirmation: options})
    const saved = await createAgentRunCheckpointV1({scope: input.scope, runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId, resumePayload: finalCandidate, expectedLastSequence: snapshot.projection.lastSequence})
    return {snapshot: saved.snapshot, candidate: finalCandidate}
  } catch (error) {
    snapshot = await readInstanceAgentRunV1(input.scope, snapshot.run.id)
    if (['failed', 'cancelled'].includes(snapshot.projection.state)) throw error
    if (snapshot.projection.steps[stepId]?.status === 'running') snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId, attempt: 1, code: 'narrative-review-failed', retryable: false, category: input.signal?.aborted ? 'cancelled' : 'protocol', action: 'fail',
    })
    if (!['failed', 'cancelled'].includes(snapshot.projection.state)) await append(input.scope, snapshot, input.signal?.aborted ? 'run.cancelled' : 'run.failed',
      input.signal?.aborted ? {reason: 'narrative-review-cancelled'} : {code: 'narrative-review-failed', retryable: false})
    throw error
  }
}
