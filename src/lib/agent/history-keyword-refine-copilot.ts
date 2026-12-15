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
import { assertHistoryKeywordRefineSelectedV1, parseHistoryKeywordRefineRequestV1, parseHistoryKeywordRefineCandidateV1, readHistoryKeywordRefineSnapshotV1, parseHistoryKeywordRefineSnapshotV1, assertHistoryKeywordRefineFreshV1, historyKeywordRefineMatchesBusinessV1, type HistoryKeywordRefineRequestV1, type HistoryKeywordRefineCandidateV1, type HistoryKeywordRefineSnapshotV1 } from '../history/keyword-refine'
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

export const HISTORY_KEYWORD_REFINE_MODEL_CATEGORY_V1 = 'agent.world-foundation.history-keyword-refine'

interface CandidateInput {
  scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryKeywordRefineSnapshotV1; draft: string
}
function verifiedCandidate(input: CandidateInput) {
  const snapshot = parseHistoryKeywordRefineSnapshotV1(input.snapshot)
  if (snapshot.scope.projectId !== input.scope.projectId || snapshot.scope.worldId !== input.scope.worldId || snapshot.scope.workId !== input.scope.workId
    || snapshot.worldGroupId !== input.worldGroupId) throw new HistoryGuardErrorV1('keywordCandidateOwner')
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
  locale?: LangCode; promptExecution?: PromptExecutionOptionsV1; contextProfile?: AgentContextProfile; configOverride?: AIConfig; signal?: AbortSignal
}, dependencies: { runAI?: (messages: ChatMessage[]) => Promise<string> } = {}) {
  input = { ...input, scope: input.scope ? { ...input.scope } : undefined, request: parseHistoryKeywordRefineRequestV1(input.request) }
  if (input.promptExecution) input.promptExecution = parsePromptExecutionOptionsV1(input.promptExecution)
  const locale = resolvePromptExecutionInstructionLocaleV1(input.promptExecution, input.locale)
  const languageAware = input.locale !== undefined || input.promptExecution?.instructionLocale !== undefined
  await Promise.all([prepareHistoryGenerationLocale(locale), prepareProseGenerationLocale(locale)])
  const t = historyGenerationTranslator(locale)
  const appendConstraint = !languageAware ? appendSimplifiedChineseOutputConstraint : (messages: ChatMessage[]) => appendLanguageOutputConstraint(messages, locale)
  copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  const request = input.request, scope = { ...await (input.scope ?? resolveReadScopeLike(input.projectId)) }
  if (scope.projectId !== input.projectId) throw new HistoryGuardErrorV1('keywordProjectMismatch')
  await assertHistoryAuthorScopeV1(scope, input.worldGroupId)
  const snapshot = await readHistoryKeywordRefineSnapshotV1({ scope, worldGroupId: input.worldGroupId }, request)
  const skill = resolveAgentSkillV1('world-origin', 'world-origin.history-keyword-refine')
  const resolution = resolveRequestConfig(input.configOverride ?? useAIConfigStore.getState().config, { category: HISTORY_KEYWORD_REFINE_MODEL_CATEGORY_V1 })
  const config = resolution.config
  const { assembled, state, contextEvidence, contextGatewayExecution } = await prepareHistoryAuthoringContextV1({ locale, scope, worldGroupId: input.worldGroupId,
    skill, config, includeKeywords: true, label: t('labelRefine'), authorRequest: input.authorRequest, profile: input.contextProfile, signal: input.signal })
  const hardSystem = [
    t('refineIntro'),
    t('keywordFantasy'),
    t('onlyJSON', { example: JSON.stringify({ version: 1, values: Object.fromEntries(request.fields.map(field => [field, t('fieldCandidate')])) }) }),
    t('refineNoExtra'),
    buildHistorySkillInputGuidanceV1(skill, state, locale),
  ].join('\n')
  const authorInputs = JSON.stringify({ request, keyword: snapshot.baseline.keyword, mode: request.mode })
  let messages = appendConstraint([{ role: 'system', content: hardSystem }, { role: 'user', content: t('refineUser', { inputs: authorInputs, request: input.authorRequest, context: assembled.text }) }])
  let promptExecutionEvidence: PromptExecutionEvidenceV1 | undefined
  let generationOverrides: { temperature?: number; maxTokens?: number } = { temperature: 0.35 }
  if (input.promptExecution) {
    if (input.promptExecution.moduleKey !== 'history.keyword-refine') throw new HistoryGuardErrorV1('keywordTemplateMismatch')
    const rendered = await renderFrozenPromptExecutionV1({ locale, options: input.promptExecution, context: {
      worldContext: assembled.text, userHint: input.authorRequest,
    }, hardSystem, authorInstruction: input.authorRequest,
    additionalUserMessages: [t('refineAppendix', { inputs: authorInputs, context: assembled.text })] })
    messages = appendConstraint(rendered.messages)
    generationOverrides = { ...generationOverrides, ...rendered.generationOverrides }
    promptExecutionEvidence = { ...rendered.evidence, ...(!languageAware ? {} : { renderedPromptHash: await hashCanonicalValue(messages) }), effectiveTemperature: generationOverrides.temperature ?? null, effectiveMaxTokens: generationOverrides.maxTokens ?? null }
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
    contextEvidence, contextGatewayExecution, promptExecutionEvidence, label: t('labelRefine'), modelIdentity: { provider: config.provider, model: config.model }, runRaw }
}
