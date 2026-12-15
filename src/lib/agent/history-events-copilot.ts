import type { HistoryAuthorScopeV1 } from '../types/history'
import { useAIConfigStore } from '../../stores/ai-config'
import type { AIConfig, ChatMessage } from '../types'
import { resolveReadScopeLike } from '../workspace/scope'
import { copyHistoryAuthorSelectionV1 } from '../types/history'
import { assertHistoryAuthorScopeV1 } from '../history/authoring-scope'
import { assertSelectedHistoryEventsCompleteV1, parseHistoryEventCreationRequestV1, parseHistoryEventCandidatesV1, type HistoryEventCreationRequestV1, type HistoryEventCandidatesV1 } from '../history/event-creation-contract'
import { readHistoryEventCreationSnapshotV1, parseHistoryEventCreationSnapshotV1, assertHistoryEventCreationFreshV1, historyEventCreationMatchesBusinessV1, type HistoryEventCreationSnapshotV1 } from '../history/event-creation-adoption'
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

export function historyEventModelCategoryV1(mode: HistoryEventCreationRequestV1['mode']) {
  return mode === 'refine' ? 'agent.world-foundation.history-event-refine' : 'agent.world-foundation.history-events'
}

export function historyEventPromptModuleV1(mode: HistoryEventCreationRequestV1['mode']) {
  return mode === 'refine' ? 'history.event-refine' : 'history.timeline'
}

interface CandidateInput {
  scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryEventCreationSnapshotV1; draft: string
}
function verifiedCandidate(input: CandidateInput) {
  const snapshot = parseHistoryEventCreationSnapshotV1(input.snapshot)
  if (snapshot.scope.projectId !== input.scope.projectId || snapshot.scope.worldId !== input.scope.worldId || snapshot.scope.workId !== input.scope.workId
    || snapshot.scope.worldGroupId !== input.worldGroupId) throw new Error('历史事件候选不属于当前作品、世界或分区。')
  return { snapshot, candidate: parseHistoryEventCandidatesV1(input.draft, snapshot.request) }
}
export async function assertHistoryEventCandidateReadyV1(input: CandidateInput) {
  const { snapshot, candidate } = verifiedCandidate(input)
  assertSelectedHistoryEventsCompleteV1(candidate, snapshot.request)
  await assertHistoryEventCreationFreshV1(snapshot)
}
export async function adoptRestoredHistoryEventsCandidateV1(input: CandidateInput & { owner?: { transaction: Transaction } }) {
  const { snapshot, candidate } = verifiedCandidate(input)
  return adopt({ target: 'historicalTimelineEvents', mode: snapshot.request.mode === 'refine' ? 'replace' : 'add-many', historyEventCreation: snapshot, data: candidate }, input.owner)
}
export async function historyEventsCandidateMatchesBusinessV1(input: CandidateInput) {
  const { snapshot, candidate } = verifiedCandidate(input)
  return historyEventCreationMatchesBusinessV1(snapshot, candidate)
}

export async function prepareHistoryEventsCopilotV1(input: {
  projectId: number; scope?: HistoryAuthorScopeV1; worldGroupId: number | null; request: HistoryEventCreationRequestV1; authorRequest: string
  promptExecution?: PromptExecutionOptionsV1; contextProfile?: AgentContextProfile; configOverride?: AIConfig; signal?: AbortSignal
}, dependencies: { runAI?: (messages: ChatMessage[]) => Promise<string> } = {}) {
  input = { ...input, scope: input.scope ? { ...input.scope } : undefined, request: parseHistoryEventCreationRequestV1(input.request) }
  copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  const request = input.request, scope = { ...await (input.scope ?? resolveReadScopeLike(input.projectId)) }
  if (scope.projectId !== input.projectId) throw new Error('历史事件生成项目不匹配。')
  await assertHistoryAuthorScopeV1(scope, input.worldGroupId)
  const snapshot = await readHistoryEventCreationSnapshotV1({ ...scope, worldGroupId: input.worldGroupId }, request)
  const refining = request.mode === 'refine'
  const skill = resolveAgentSkillV1('world-origin', refining ? 'world-origin.history-event-refine' : 'world-origin.history-events')
  const category = historyEventModelCategoryV1(request.mode)
  const resolution = resolveRequestConfig(input.configOverride ?? useAIConfigStore.getState().config, { category })
  const config = resolution.config
  const { assembled, state, contextEvidence, contextGatewayExecution } = await prepareHistoryAuthoringContextV1({ scope, worldGroupId: input.worldGroupId,
    skill, config, label: '历史事件候选', authorRequest: input.authorRequest, profile: input.contextProfile, signal: input.signal })
  const anchors = request.mode === 'bridge' ? request.anchorIds!.map(id => { const row = snapshot.baseline.events.find(row => row.id === id)!; return { recordId: id, title: row.title, era: row.era, date: row.date } }) : []
  const target = refining ? snapshot.baseline.events.find(row => row.id === request.targetId)! : null
  const example = refining ? { draftId: request.draftIds[0], ...Object.fromEntries(request.fields!.map(field => [field, '本次选定字段的候选文字'])) } : { draftId: request.draftIds[0], title: '事件名', era: 'custom', date: '灰潮之前三旬', description: '待确认设想：前因与发生过程', impact: '后果或待核对影响' }
  const hardSystem = [
    refining ? `你是完善已有历史事件的Skill。只为固定原记录及指定字段输出可编辑候选，不直接写回。固定目标：${JSON.stringify({ recordId: request.targetId, fields: request.fields, title: target!.title, era: target!.era, date: target!.date })}。未选字段、身份、归属、数字年份与历史分类保持不变；新增设想不得冒充核实史料。` : '你是叙事熔炉的历史时间轴起草 Skill。只提出新事件候选，不覆盖、删除或改名已有事件；已有相似事件要避让并补足前因后果。',
    '允许纯幻想从零起步；新增前提在描述中明确标为待确认设想。真实史实与未核实推断分开，不伪造史料或声称考证通过。候选默认没有被核实为史实。',
    'date完整保留架空日期、相对时间或时间待定；不把未知年份写成0，不强套公元、地球天文或中国朝代。不创建章节、人物、势力的假身份。',
    refining ? `只返回本次指定字段：${request.fields!.join('、')}；未选字段不要出现在JSON中。draftId只能用本次主机身份。` : '每条给出完整的名称、时期、时间表达、发生过程（含前因）和影响。draftId只能用主机分配的身份，各项保持独立。',
    `本批最多${request.draftIds.length}项，可以更少。只输出JSON：${JSON.stringify({ version: 1, events: [example] })}`,
    ...(request.mode === 'bridge' ? [`只在主机指定的起点与终点之间提出衔接的新事件；按选择顺序理解前后因果，不改两端原事件，不自动重算日期。固定锚点：${JSON.stringify(anchors)}。完整原文以登记的正式上下文为准。`] : []),
    '不得输出selectedIds、数字记录ID、owner、关联章节或其它字段。作者自行选择采纳。', buildAgentSkillInputGuidanceV1(skill, state),
  ].join('\n')
  let messages = appendSimplifiedChineseOutputConstraint([{ role: 'system', content: hardSystem }, { role: 'user', content: `生成方式：${request.mode}\n主机草稿身份：${JSON.stringify(request.draftIds)}\n作者要求：${input.authorRequest}\n\n${assembled.text}` }])
  let promptExecutionEvidence: PromptExecutionEvidenceV1 | undefined
  let generationOverrides: { temperature?: number; maxTokens?: number } = { temperature: 0.35 }
  if (input.promptExecution) {
    if (input.promptExecution.moduleKey !== historyEventPromptModuleV1(request.mode)) throw new Error('事件候选模板与原任务不匹配。')
    const rendered = await renderFrozenPromptExecutionV1({ options: input.promptExecution, context: {
      worldContext: assembled.text, userHint: input.authorRequest, generationMode: request.mode,
    }, hardSystem, authorInstruction: input.authorRequest,
    additionalUserMessages: [`主机分配的草稿身份：${JSON.stringify(request.draftIds)}\n已登记正式历史与事件：\n${assembled.text}`] })
    messages = appendSimplifiedChineseOutputConstraint(rendered.messages)
    generationOverrides = { ...generationOverrides, ...rendered.generationOverrides }
    promptExecutionEvidence = { ...rendered.evidence, effectiveTemperature: generationOverrides.temperature ?? null, effectiveMaxTokens: generationOverrides.maxTokens ?? null }
  }
  const assertFresh = () => assertHistoryEventCreationFreshV1(snapshot, true)
  const runRaw = async (sent: ChatMessage[], result?: ChatResult) => {
    await assertFresh()
    const observed = result ?? {}; observed.beforeModelDispatch = assertFresh
    const output = dependencies.runAI ? await dependencies.runAI(sent) : refining ? await executeRegisteredAIEntryV1('world.history-event-refine', sent, config,
      { category: 'agent.world-foundation.history-event-refine', projectId: input.projectId, configOverrides: generationOverrides, contextOverflowPolicy: 'reject' }, input.signal, observed, undefined, resolution) : await executeRegisteredAIEntryV1('world.history-events', sent, config,
      { category: 'agent.world-foundation.history-events', projectId: input.projectId, configOverrides: generationOverrides, contextOverflowPolicy: 'reject' }, input.signal, observed, undefined, resolution)
    return { output }
  }
  const node: GenerationNode<unknown, HistoryEventCandidatesV1, unknown> = {
    id: `agent.history-events:${scope.projectId}`, kind: skill.id, editableInput: true, assembleInput: () => messages,
    run: async sent => parseHistoryEventCandidatesV1((await runRaw(sent)).output, request, false), gate: () => ({ status: 'pass', issues: [] }),
    adopt: output => adoptRestoredHistoryEventsCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot, draft: JSON.stringify(output) }),
  }
  await assertFresh()
  return { node, prepared: prepareGenerationNode(node, {}), input: { assembled }, snapshot, contextSources: contextEvidence.included,
    contextEvidence, contextGatewayExecution, promptExecutionEvidence, label: refining ? '完善已有历史事件' : '历史事件候选', modelIdentity: { provider: config.provider, model: config.model }, runRaw }
}
