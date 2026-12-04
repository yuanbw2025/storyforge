import type { HistoryAuthorScopeV1 } from '../types/history'
import { useAIConfigStore } from '../../stores/ai-config'
import type { AIConfig, ChatMessage } from '../types'
import { resolveReadScopeLike } from '../workspace/scope'
import { copyHistoryAuthorSelectionV1 } from '../types/history'
import { assertHistoryAuthorScopeV1 } from '../history/authoring-scope'
import { assertHistoryKeywordRefineSelectedV1, parseHistoryKeywordRefineRequestV1, parseHistoryKeywordRefineCandidateV1, readHistoryKeywordRefineSnapshotV1, parseHistoryKeywordRefineSnapshotV1, assertHistoryKeywordRefineFreshV1, historyKeywordRefineMatchesBusinessV1, type HistoryKeywordRefineRequestV1, type HistoryKeywordRefineCandidateV1, type HistoryKeywordRefineSnapshotV1 } from '../history/keyword-refine'
import { adopt } from '../registry/adopt'
import type { Transaction } from 'dexie'
import { prepareHistoryAuthoringContextV1 } from './history-authoring-context'
import { resolveAgentSkillV1, buildAgentSkillInputGuidanceV1 } from './skill-registry'
import { resolveRequestConfig, type ChatResult } from '../ai/client'
import { executeRegisteredAIEntryV1 } from './formal-ai-entry'
import { appendSimplifiedChineseOutputConstraint } from '../ai/adapters/prompt-guards'
import { prepareGenerationNode, type GenerationNode } from '../generation/generation-node'
import type { AgentContextProfile } from './context-policy'
import { renderFrozenPromptExecutionV1, type PromptExecutionOptionsV1, type PromptExecutionEvidenceV1 } from './prompt-execution'

export const HISTORY_KEYWORD_REFINE_MODEL_CATEGORY_V1 = 'agent.world-foundation.history-keyword-refine'

interface CandidateInput {
  scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryKeywordRefineSnapshotV1; draft: string
}
function verifiedCandidate(input: CandidateInput) {
  const snapshot = parseHistoryKeywordRefineSnapshotV1(input.snapshot)
  if (snapshot.scope.projectId !== input.scope.projectId || snapshot.scope.worldId !== input.scope.worldId || snapshot.scope.workId !== input.scope.workId
    || snapshot.worldGroupId !== input.worldGroupId) throw new Error('历史关键词内容不属于当前作品、世界或分区。')
  return { snapshot, candidate: parseHistoryKeywordRefineCandidateV1(input.draft, snapshot.request) }
}
export async function assertHistoryKeywordRefineReadyV1(input: CandidateInput) {
  const { snapshot, candidate } = verifiedCandidate(input)
  assertHistoryKeywordRefineSelectedV1(candidate)
  await assertHistoryKeywordRefineFreshV1(snapshot)
}
export async function adoptRestoredHistoryKeywordRefineCandidateV1(input: CandidateInput & { owner?: { transaction: Transaction } }) {
  const { snapshot, candidate } = verifiedCandidate(input)
  return adopt({ target: 'historicalKeywords', mode: 'replace', historyKeywordRefine: snapshot, data: candidate }, input.owner)
}
export async function historyKeywordRefineCandidateMatchesDraftsV1(input: CandidateInput) {
  const { snapshot, candidate } = verifiedCandidate(input)
  return historyKeywordRefineMatchesBusinessV1(snapshot, candidate)
}

export async function prepareHistoryKeywordRefineCopilotV1(input: {
  projectId: number; scope?: HistoryAuthorScopeV1; worldGroupId: number | null; request: HistoryKeywordRefineRequestV1; authorRequest: string
  promptExecution?: PromptExecutionOptionsV1; contextProfile?: AgentContextProfile; configOverride?: AIConfig; signal?: AbortSignal
}, dependencies: { runAI?: (messages: ChatMessage[]) => Promise<string> } = {}) {
  input = { ...input, scope: input.scope ? { ...input.scope } : undefined, request: parseHistoryKeywordRefineRequestV1(input.request) }
  copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  const request = input.request, scope = { ...await (input.scope ?? resolveReadScopeLike(input.projectId)) }
  if (scope.projectId !== input.projectId) throw new Error('历史关键词条目创作项目不匹配。')
  await assertHistoryAuthorScopeV1(scope, input.worldGroupId)
  const snapshot = await readHistoryKeywordRefineSnapshotV1({ scope, worldGroupId: input.worldGroupId }, request)
  const skill = resolveAgentSkillV1('world-origin', 'world-origin.history-keyword-refine')
  const resolution = resolveRequestConfig(input.configOverride ?? useAIConfigStore.getState().config, { category: HISTORY_KEYWORD_REFINE_MODEL_CATEGORY_V1 })
  const config = resolution.config
  const { assembled, state, contextEvidence, contextGatewayExecution } = await prepareHistoryAuthoringContextV1({ scope, worldGroupId: input.worldGroupId,
    skill, config, includeKeywords: true, label: '完善已有历史关键词', authorRequest: input.authorRequest, profile: input.contextProfile, signal: input.signal })
  const hardSystem = [
    '你是正式历史关键词完善 Skill。只为固定的原条目和所选字段生成候选；保留已确认约束，不改条目名称、分类、时期、章节关联或归属。新设想须标明待确认。',
    '允许纯幻想从零起步，新增前提明确标为待确认设想；不伪造真实史料，不强套地球历法或朝代。',
    `只输出JSON：${JSON.stringify({ version: 1, values: Object.fromEntries(request.fields.map(field => [field, '待确认的字段候选文字'])) })}`,
    '只能输出本次请求中的字段，禁止模型选择采纳字段、改名、改分类、改时期、自动关联章节、owner和记录ID。未完成的字段明确保留，不自动重发。',
    buildAgentSkillInputGuidanceV1(skill, state),
  ].join('\n')
  const authorInputs = JSON.stringify({ request, keyword: snapshot.baseline.keyword, mode: request.mode })
  let messages = appendSimplifiedChineseOutputConstraint([{ role: 'system', content: hardSystem }, { role: 'user', content: `本次原关键词与固定字段范围：${authorInputs}\n作者要求：${input.authorRequest}\n\n${assembled.text}` }])
  let promptExecutionEvidence: PromptExecutionEvidenceV1 | undefined
  let generationOverrides: { temperature?: number; maxTokens?: number } = { temperature: 0.35 }
  if (input.promptExecution) {
    if (input.promptExecution.moduleKey !== 'history.keyword-refine') throw new Error('关键词条目模板与原任务不匹配。')
    const rendered = await renderFrozenPromptExecutionV1({ options: input.promptExecution, context: {
      worldContext: assembled.text, userHint: input.authorRequest,
    }, hardSystem, authorInstruction: input.authorRequest,
    additionalUserMessages: [`本次原关键词与固定字段范围：${authorInputs}\n已登记正式历史与事件：\n${assembled.text}`] })
    messages = appendSimplifiedChineseOutputConstraint(rendered.messages)
    generationOverrides = { ...generationOverrides, ...rendered.generationOverrides }
    promptExecutionEvidence = { ...rendered.evidence, effectiveTemperature: generationOverrides.temperature ?? null, effectiveMaxTokens: generationOverrides.maxTokens ?? null }
  }
  const assertFresh = () => assertHistoryKeywordRefineFreshV1(snapshot)
  const runRaw = async (sent: ChatMessage[], result?: ChatResult) => {
    await assertFresh()
    const observed = result ?? {}; observed.beforeModelDispatch = assertFresh
    const output = dependencies.runAI ? await dependencies.runAI(sent) : await executeRegisteredAIEntryV1('world.history-keyword-refine', sent, config,
      { category: 'agent.world-foundation.history-keyword-refine', projectId: input.projectId, configOverrides: generationOverrides, contextOverflowPolicy: 'reject' }, input.signal, observed, undefined, resolution)
    return { output }
  }
  const node: GenerationNode<unknown, HistoryKeywordRefineCandidateV1, unknown> = {
    id: `agent.history-keyword-refine:${scope.projectId}`, kind: 'world-origin.history-keyword-refine', editableInput: true, assembleInput: () => messages,
    run: async sent => parseHistoryKeywordRefineCandidateV1((await runRaw(sent)).output, request, false), gate: () => ({ status: 'pass', issues: [] }),
    adopt: output => adoptRestoredHistoryKeywordRefineCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot, draft: JSON.stringify(output) }),
  }
  await assertFresh()
  return { node, prepared: prepareGenerationNode(node, {}), input: { assembled }, snapshot, contextSources: contextEvidence.included,
    contextEvidence, contextGatewayExecution, promptExecutionEvidence, label: '完善已有历史关键词', modelIdentity: { provider: config.provider, model: config.model }, runRaw }
}
