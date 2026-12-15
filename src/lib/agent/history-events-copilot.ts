import { HistoryGuardErrorV1 } from '../history/guard-errors'
import type { HistoryAuthorScopeV1 } from '../types/history'
import { hashCanonicalValue } from './run/hash'
import type { LangCode } from '../../i18n/catalog'
import { prepareHistoryGenerationLocale, historyGenerationTranslator } from '../../i18n/history-generation'
import { prepareProseGenerationLocale } from '../../i18n/prose-generation'
import { buildHistorySkillInputGuidanceV1 } from './history-input-guidance'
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
import { resolveAgentSkillV1 } from './skill-registry'
import { resolveRequestConfig, type ChatResult } from '../ai/client'
import { executeRegisteredAIEntryV1 } from './formal-ai-entry'
import { appendSimplifiedChineseOutputConstraint, appendLanguageOutputConstraint } from '../ai/adapters/prompt-guards'
import { prepareGenerationNode, type GenerationNode } from '../generation/generation-node'
import type { AgentContextProfile } from './context-policy'
import { renderFrozenPromptExecutionV1, parsePromptExecutionOptionsV1, resolvePromptExecutionInstructionLocaleV1, type PromptExecutionOptionsV1, type PromptExecutionEvidenceV1 } from './prompt-execution'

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
    || snapshot.scope.worldGroupId !== input.worldGroupId) throw new HistoryGuardErrorV1('eventCandidateOwner')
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
  locale?: LangCode; promptExecution?: PromptExecutionOptionsV1; contextProfile?: AgentContextProfile; configOverride?: AIConfig; signal?: AbortSignal
}, dependencies: { runAI?: (messages: ChatMessage[]) => Promise<string> } = {}) {
  input = { ...input, scope: input.scope ? { ...input.scope } : undefined, request: parseHistoryEventCreationRequestV1(input.request) }
  if (input.promptExecution) input.promptExecution = parsePromptExecutionOptionsV1(input.promptExecution)
  const locale = resolvePromptExecutionInstructionLocaleV1(input.promptExecution, input.locale)
  const languageAware = input.locale !== undefined || input.promptExecution?.instructionLocale !== undefined
  await Promise.all([prepareHistoryGenerationLocale(locale), prepareProseGenerationLocale(locale)])
  const t = historyGenerationTranslator(locale)
  const appendConstraint = !languageAware ? appendSimplifiedChineseOutputConstraint : (messages: ChatMessage[]) => appendLanguageOutputConstraint(messages, locale)
  copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  const request = input.request, scope = { ...await (input.scope ?? resolveReadScopeLike(input.projectId)) }
  if (scope.projectId !== input.projectId) throw new HistoryGuardErrorV1('eventProjectMismatch')
  await assertHistoryAuthorScopeV1(scope, input.worldGroupId)
  const snapshot = await readHistoryEventCreationSnapshotV1({ ...scope, worldGroupId: input.worldGroupId }, request)
  const refining = request.mode === 'refine'
  const skill = resolveAgentSkillV1('world-origin', refining ? 'world-origin.history-event-refine' : 'world-origin.history-events')
  const category = historyEventModelCategoryV1(request.mode)
  const resolution = resolveRequestConfig(input.configOverride ?? useAIConfigStore.getState().config, { category })
  const config = resolution.config
  const { assembled, state, contextEvidence, contextGatewayExecution } = await prepareHistoryAuthoringContextV1({ locale, scope, worldGroupId: input.worldGroupId,
    skill, config, label: t('labelEvents'), authorRequest: input.authorRequest, profile: input.contextProfile, signal: input.signal })
  const anchors = request.mode === 'bridge' ? request.anchorIds!.map(id => { const row = snapshot.baseline.events.find(row => row.id === id)!; return { recordId: id, title: row.title, era: row.era, date: row.date } }) : []
  const target = refining ? snapshot.baseline.events.find(row => row.id === request.targetId)! : null
  const example = refining ? { draftId: request.draftIds[0], ...Object.fromEntries(request.fields!.map(field => [field, t('selectedFieldCandidate')])) } : { draftId: request.draftIds[0], title: t('eventName'), era: 'custom', date: t('eventDate'), description: t('eventDescription'), impact: t('eventImpact') }
  const hardSystem = [
    refining ? t('eventsRefineIntro', { target: JSON.stringify({ recordId: request.targetId, fields: request.fields, title: target!.title, era: target!.era, date: target!.date }) }) : t('eventsCreateIntro'),
    t('eventsFantasy'),
    t('eventsDates'),
    refining ? t('eventsRefineFields', { fields: request.fields!.join(t('inputSeparator')) }) : t('eventsCreateFields'),
    t('eventsBatchSchema', { count: request.draftIds.length, example: JSON.stringify({ version: 1, events: [example] }) }),
    ...(request.mode === 'bridge' ? [t('eventsBridge', { anchors: JSON.stringify(anchors) })] : []),
    t('eventsNoExtra'), buildHistorySkillInputGuidanceV1(skill, state, locale),
  ].join('\n')
  let messages = appendConstraint([{ role: 'system', content: hardSystem }, { role: 'user', content: t('eventsUser', { mode: request.mode, ids: JSON.stringify(request.draftIds), request: input.authorRequest, context: assembled.text }) }])
  let promptExecutionEvidence: PromptExecutionEvidenceV1 | undefined
  let generationOverrides: { temperature?: number; maxTokens?: number } = { temperature: 0.35 }
  if (input.promptExecution) {
    if (input.promptExecution.moduleKey !== historyEventPromptModuleV1(request.mode)) throw new HistoryGuardErrorV1('eventTemplateMismatch')
    const rendered = await renderFrozenPromptExecutionV1({ locale, options: input.promptExecution, context: {
      worldContext: assembled.text, userHint: input.authorRequest, generationMode: request.mode,
    }, hardSystem, authorInstruction: input.authorRequest,
    additionalUserMessages: [t('draftAppendix', { ids: JSON.stringify(request.draftIds), context: assembled.text })] })
    messages = appendConstraint(rendered.messages)
    generationOverrides = { ...generationOverrides, ...rendered.generationOverrides }
    promptExecutionEvidence = { ...rendered.evidence, ...(!languageAware ? {} : { renderedPromptHash: await hashCanonicalValue(messages) }), effectiveTemperature: generationOverrides.temperature ?? null, effectiveMaxTokens: generationOverrides.maxTokens ?? null }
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
    contextEvidence, contextGatewayExecution, promptExecutionEvidence, label: t(refining ? 'labelEventRefine' : 'labelEvents'), modelIdentity: { provider: config.provider, model: config.model }, runRaw }
}
