import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { HistoryGuardErrorV1, historyTaggedGuardErrorV1 } from '../history/guard-errors'
import { copyHistoryAuthorScopeV1, historyAuthorOriginForScopeV1 } from '../types/history'
import type { HistoryAuthorScopeV1 } from '../types/history'
import type { LangCode } from '../../i18n/catalog'
import { prepareHistoryGenerationLocale, historyGenerationTranslator } from '../../i18n/history-generation'
import { prepareProseGenerationLocale } from '../../i18n/prose-generation'
import { buildHistorySkillInputGuidanceV1 } from './history-input-guidance'
import { prepareHistoryAuthoringContextV1 } from './history-authoring-context'
import { assertHistoryAuthorScopeV1 } from '../history/authoring-scope'
import { renderFrozenPromptExecutionV1, parsePromptExecutionOptionsV1, resolvePromptExecutionInstructionLocaleV1, type PromptExecutionOptionsV1, type PromptExecutionEvidenceV1 } from './prompt-execution'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { historyAuthorRecordV1, copyHistoryTextPatchV1, copyHistoryAuthorSelectionV1, type History } from '../types/history'
import type { AIConfig, ChatMessage } from '../types'
import { readOwnedRows, resolveReadScopeLike, assertRecordInScope } from '../workspace/scope'
import { adopt } from '../registry/adopt'
import { hashCanonicalValue } from './run/hash'
import { resolveAgentSkillV1 } from './skill-registry'
import { type AgentContextProfile } from './context-policy'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig, type ChatResult } from '../ai/client'
import { executeRegisteredAIEntryV1 } from './formal-ai-entry'
import { appendSimplifiedChineseOutputConstraint, appendLanguageOutputConstraint } from '../ai/adapters/prompt-guards'
import { prepareGenerationNode, type GenerationNode } from '../generation/generation-node'

export type HistoryTextFieldV1 = 'overview' | 'eraSystem'
export interface HistoryTextRequestV1 { field: HistoryTextFieldV1 | 'joint'; mode: 'expand' | 'rewrite' | 'polish' }
export interface HistoryTextSnapshotV1 {
  version: 1; scope: HistoryAuthorScopeV1; worldGroupId: number | null; request: HistoryTextRequestV1
  baseline: { recordId: number | null; overview: string; eraSystem: string }; baselineHash: string
}
export function historyTextLabelsV1(locale?: LangCode) {
  return {
    overview: formatProjectCopyText(locale, '/source_d3e10e5889a7dcdbd7a0be21', '历史总述'),
    eraSystem: formatProjectCopyText(locale, '/source_d6a8d5bda13db31f91064838', '纪年体系'),
    joint: formatProjectCopyText(locale, '/source_a1d87162034f815d9867c160', '历史总述与纪年联合起草'),
  } as const
}
export const HISTORY_TEXT_LABELS_V1 = historyTextLabelsV1()
export const HISTORY_TEXT_MODEL_CATEGORY_V1 = 'agent.world-foundation.history-text'
export function historyTextPromptModuleV1(field: HistoryTextRequestV1['field']) {
  return field === 'joint' ? 'history.overview-calendar' : field === 'eraSystem' ? 'history.calendar' : 'history.overview'
}
export function parseHistoryTextRequestV1(value: unknown): HistoryTextRequestV1 {
  const row = historyAuthorRecordV1(value, ['field', 'mode'], { key: 'generationRequest' })
  if (!['overview', 'eraSystem', 'joint'].includes(String(row.field)) || !['expand', 'rewrite', 'polish'].includes(String(row.mode))) throw new HistoryGuardErrorV1('textRequestOptions')
  return { field: row.field as HistoryTextRequestV1['field'], mode: row.mode as HistoryTextRequestV1['mode'] }
}
export function parseHistoryTextSnapshotV1(value: unknown): HistoryTextSnapshotV1 {
  const row = historyAuthorRecordV1(value, ['version', 'scope', 'worldGroupId', 'request', 'baseline', 'baselineHash'], { key: 'candidateSnapshot' })
  const origin = historyAuthorOriginForScopeV1(copyHistoryAuthorScopeV1(row.scope))
  copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: row.worldGroupId })
  const baseline = historyAuthorRecordV1(row.baseline, ['recordId', 'overview', 'eraSystem'], { key: 'textBaseline' })
  if (row.version !== 1 || typeof row.baselineHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.baselineHash)
    || (baseline.recordId !== null && (!Number.isSafeInteger(baseline.recordId) || Number(baseline.recordId) < 1))
    || typeof baseline.overview !== 'string' || typeof baseline.eraSystem !== 'string') throw new HistoryGuardErrorV1('textSnapshotBaseline')
  return { version: 1, scope: origin.scope, worldGroupId: row.worldGroupId as number | null, request: parseHistoryTextRequestV1(row.request),
    baseline: { recordId: baseline.recordId as number | null, overview: baseline.overview, eraSystem: baseline.eraSystem }, baselineHash: row.baselineHash }
}
export function parseHistoryTextCandidateV1(raw: string): { version: 1; value: string } {
  let input: unknown
  try { input = JSON.parse(raw) } catch { throw new HistoryGuardErrorV1('textCandidateJSON') }
  const row = historyAuthorRecordV1(input, ['version', 'value'], { key: 'textCandidate' })
  if (row.version !== 1 || typeof row.value !== 'string') throw new HistoryGuardErrorV1('textCandidateText')
  return { version: 1, value: row.value }
}
export interface HistoryJointTextCandidateV1 { version: 1; values: { overview: string; eraSystem: string }; selectedFields?: HistoryTextFieldV1[] }
export function parseHistoryJointTextCandidateV1(raw: string, authorEdit = true): HistoryJointTextCandidateV1 {
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new HistoryGuardErrorV1('jointTextCandidateJSON') }
  const row = historyAuthorRecordV1(value, ['version', 'values', ...(authorEdit ? ['selectedFields'] : [])], { key: 'jointHistoryCandidate' })
  const values = historyAuthorRecordV1(row.values, ['overview', 'eraSystem'], { key: 'jointFields' })
  if (row.version !== 1 || ['overview', 'eraSystem'].some(field => typeof values[field] !== 'string' || !authorEdit && !(values[field] as string).trim())) throw new HistoryGuardErrorV1('jointTextCandidateFields')
  if (row.selectedFields !== undefined && (!Array.isArray(row.selectedFields) || new Set(row.selectedFields).size !== row.selectedFields.length || row.selectedFields.some(field => field !== 'overview' && field !== 'eraSystem'))) throw new HistoryGuardErrorV1('jointTextSelection')
  return { version: 1, values: { overview: values.overview as string, eraSystem: values.eraSystem as string }, ...(row.selectedFields === undefined ? {} : { selectedFields: [...row.selectedFields as HistoryTextFieldV1[]] }) }
}
export function parseHistoryTextOutputV1(raw: string, request: HistoryTextRequestV1, authorEdit = true) {
  return request.field === 'joint' ? parseHistoryJointTextCandidateV1(raw, authorEdit) : parseHistoryTextCandidateV1(raw)
}
function historyTextPatch(raw: string, request: HistoryTextRequestV1): Partial<Pick<History, 'overview' | 'eraSystem'>> {
  if (request.field !== 'joint') return { [request.field]: parseHistoryTextCandidateV1(raw).value }
  const candidate = parseHistoryJointTextCandidateV1(raw)
  return Object.fromEntries((candidate.selectedFields ?? []).map(field => [field, candidate.values[field]]))
}
export async function readHistoryTextBaselineV1(scope: HistoryAuthorScopeV1, worldGroupId: number | null) {
  if (worldGroupId !== null && !await assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(worldGroupId), { owner: 'world' })) throw new HistoryGuardErrorV1('eventPartitionForeign')
  const rows = (await readOwnedRows<History>(scope, 'histories', { owner: 'world' })).filter(row => (row.worldGroupId ?? null) === worldGroupId)
  if (rows.length > 1) throw new HistoryGuardErrorV1('textOverviewNotUnique')
  const row = rows[0]
  return { row, baseline: { recordId: row?.id ?? null, overview: row?.overview ?? '', eraSystem: row?.eraSystem ?? '' } }
}
async function verified(input: { scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryTextSnapshotV1; draft: string }) {
  const snapshot = parseHistoryTextSnapshotV1(input.snapshot)
  if (snapshot.scope.projectId !== input.scope.projectId || snapshot.scope.worldId !== input.scope.worldId || snapshot.scope.workId !== input.scope.workId
    || snapshot.worldGroupId !== input.worldGroupId) throw new HistoryGuardErrorV1('textCandidateOwner')
  if (await hashCanonicalValue(snapshot.baseline) !== snapshot.baselineHash) throw new HistoryGuardErrorV1('textBaselineHash')
  return { snapshot, patch: historyTextPatch(input.draft, snapshot.request) }
}
async function assertHistoryTextSnapshotFreshV1(input: { scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryTextSnapshotV1 }) {
  const snapshot = parseHistoryTextSnapshotV1(input.snapshot)
  if (snapshot.scope.projectId !== input.scope.projectId || snapshot.scope.worldId !== input.scope.worldId || snapshot.scope.workId !== input.scope.workId || snapshot.worldGroupId !== input.worldGroupId) throw new HistoryGuardErrorV1('textCandidateOwner')
  if (await hashCanonicalValue(snapshot.baseline) !== snapshot.baselineHash) throw new HistoryGuardErrorV1('textBaselineHash')
  await assertHistoryAuthorScopeV1(input.scope, input.worldGroupId)
  const { baseline } = await readHistoryTextBaselineV1(input.scope, input.worldGroupId)
  if (await hashCanonicalValue(baseline) !== snapshot.baselineHash) throw historyTaggedGuardErrorV1('textOriginalChanged', 'HistoryText')
}
export async function assertHistoryTextCandidateReadyV1(input: { scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryTextSnapshotV1; draft: string }) {
  input = { ...input, scope: { ...input.scope }, snapshot: parseHistoryTextSnapshotV1(input.snapshot) }
  const { patch } = await verified(input)
  if (!Object.keys(patch).length) throw new HistoryGuardErrorV1('textSelectionRequired')
  await assertHistoryTextSnapshotFreshV1(input)
}
export async function adoptRestoredHistoryTextCandidateV1(input: { scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryTextSnapshotV1; draft: string; owner?: { transaction: Transaction } }) {
  input = { ...input, scope: { ...input.scope }, snapshot: parseHistoryTextSnapshotV1(input.snapshot) }
  const result = input.owner ? await Dexie.waitFor(verified(input)) : await verified(input)
  if (!Object.keys(result.patch).length) throw new HistoryGuardErrorV1('textSelectionRequired')
  if (input.owner) await Dexie.waitFor(assertHistoryAuthorScopeV1(input.scope, input.worldGroupId, input.owner.transaction))
  else await assertHistoryAuthorScopeV1(input.scope, input.worldGroupId)
  if (input.scope.workId === undefined) return adopt({ target: 'histories', mode: 'replace', ownerScope: input.scope, selection: { kind: 'partition', worldGroupId: input.worldGroupId }, expectedBaseline: result.snapshot.baseline, data: copyHistoryTextPatchV1(result.patch) }, input.owner)
  return adopt({ target: 'histories', mode: 'replace', projectId: input.scope.projectId, scope: { ...input.scope, workId: input.scope.workId },
    worldGroupId: input.worldGroupId, historyTextBaseline: result.snapshot.baseline,
    data: result.patch }, input.owner)
}
export async function historyTextCandidateMatchesBusinessV1(input: { scope: HistoryAuthorScopeV1; worldGroupId: number | null; snapshot: HistoryTextSnapshotV1; draft: string }) {
  input = { ...input, scope: { ...input.scope }, snapshot: parseHistoryTextSnapshotV1(input.snapshot) }
  const { snapshot, patch } = await verified(input), { baseline } = await readHistoryTextBaselineV1(input.scope, input.worldGroupId)
  return !!Object.keys(patch).length && (['overview', 'eraSystem'] as const).every(field => baseline[field] === (patch[field] ?? snapshot.baseline[field]))
}

export async function prepareHistoryTextCopilotV1(input: { projectId: number; scope?: HistoryAuthorScopeV1; worldGroupId: number | null; request: HistoryTextRequestV1; authorRequest: string; locale?: LangCode; promptExecution?: PromptExecutionOptionsV1; contextProfile?: AgentContextProfile; configOverride?: AIConfig; signal?: AbortSignal }, dependencies: { runAI?: (messages: ChatMessage[]) => Promise<string> } = {}) {
  input = { ...input, scope: input.scope ? { ...input.scope } : undefined, request: parseHistoryTextRequestV1(input.request) }
  if (input.promptExecution) input.promptExecution = parsePromptExecutionOptionsV1(input.promptExecution)
  const locale = resolvePromptExecutionInstructionLocaleV1(input.promptExecution, input.locale)
  const languageAware = input.locale !== undefined || input.promptExecution?.instructionLocale !== undefined
  await Promise.all([prepareHistoryGenerationLocale(locale), prepareProseGenerationLocale(locale)])
  const t = historyGenerationTranslator(locale)
  const appendConstraint = !languageAware ? appendSimplifiedChineseOutputConstraint : (messages: ChatMessage[]) => appendLanguageOutputConstraint(messages, locale)
  copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  const request = input.request
  const label = t(request.field === 'joint' ? 'labelJoint' : request.field === 'overview' ? 'labelOverview' : 'labelCalendar')
  const scope = { ...await (input.scope ?? resolveReadScopeLike(input.projectId)) }
  if (scope.projectId !== input.projectId) throw new HistoryGuardErrorV1('textProjectMismatch')
  await assertHistoryAuthorScopeV1(scope, input.worldGroupId)
  const { baseline } = await readHistoryTextBaselineV1(scope, input.worldGroupId)
  const snapshot: HistoryTextSnapshotV1 = { version: 1, scope, worldGroupId: input.worldGroupId, request, baseline, baselineHash: await hashCanonicalValue(baseline) }
  const skill = resolveAgentSkillV1('world-origin', 'world-origin.history-text')
  const resolution = resolveRequestConfig(input.configOverride ?? useAIConfigStore.getState().config, { category: HISTORY_TEXT_MODEL_CATEGORY_V1 })
  const config = resolution.config
  const { assembled, state, contextEvidence, contextGatewayExecution } = await prepareHistoryAuthoringContextV1({ locale, scope,
    worldGroupId: input.worldGroupId, skill, config, label, authorRequest: input.authorRequest,
    profile: input.contextProfile, signal: input.signal })
  const assertFresh = () => assertHistoryTextSnapshotFreshV1({ scope, worldGroupId: input.worldGroupId, snapshot })
  let messages = appendConstraint([{ role: 'system', content: [
    t('textIntro'),
    t('textScope'),
    t('textFantasy'),
    request.mode === 'expand' ? t('textExpand') : request.mode === 'polish' ? t('textPolish') : t('textRewrite'),
    buildHistorySkillInputGuidanceV1(skill, state, locale), request.field === 'joint' ? t('textJointSchema', { example: JSON.stringify({ version: 1, values: { overview: t('overviewCandidate'), eraSystem: t('calendarCandidate') } }) }) : t('textSingleSchema', { example: JSON.stringify({ version: 1, value: t('textCandidate') }) }),
  ].join('\n') }, { role: 'user', content: t('textUser', { target: label, request: input.authorRequest, context: assembled.text }) }])
  let promptExecutionEvidence: PromptExecutionEvidenceV1 | undefined
  let generationOverrides: { temperature?: number; maxTokens?: number } = { temperature: 0.35 }
  if (input.promptExecution) {
    const expectedModule = historyTextPromptModuleV1(request.field)
    if (input.promptExecution.moduleKey !== expectedModule) throw new HistoryGuardErrorV1('textTemplateMismatch')
    const rendered = await renderFrozenPromptExecutionV1({ locale, options: input.promptExecution,
      context: { dimension: label, generationMode: request.mode,
        currentValue: request.field === 'joint' ? JSON.stringify({ overview: baseline.overview, eraSystem: baseline.eraSystem }) : baseline[request.field], worldContext: assembled.text, userHint: input.authorRequest },
      hardSystem: messages[0].content, authorInstruction: input.authorRequest,
      // The editable template cannot omit or replace the registered formal packet.
      additionalUserMessages: [t('textAppendix', { target: label, context: assembled.text })],
    })
    messages = !languageAware ? rendered.messages : appendConstraint(rendered.messages)
    generationOverrides = { ...generationOverrides, ...rendered.generationOverrides }
    promptExecutionEvidence = { ...rendered.evidence, ...(!languageAware ? {} : { renderedPromptHash: await hashCanonicalValue(messages) }), effectiveTemperature: generationOverrides.temperature ?? null,
      effectiveMaxTokens: generationOverrides.maxTokens ?? null }
  }
  const runRaw = async (sent: ChatMessage[], result?: ChatResult) => {
    await assertFresh()
    const observedResult = result ?? {}
    observedResult.beforeModelDispatch = assertFresh
    const output = dependencies.runAI ? await dependencies.runAI(sent) : await executeRegisteredAIEntryV1('world.history-text', sent, config, {
      category: 'agent.world-foundation.history-text', projectId: input.projectId,
      configOverrides: generationOverrides, contextOverflowPolicy: 'reject',
    }, input.signal, observedResult, undefined, resolution)
    return { output }
  }
  const node: GenerationNode<unknown, ReturnType<typeof parseHistoryTextOutputV1>, unknown> = {
    id: `agent.history-text:${scope.projectId}:${request.field}`, kind: 'world-origin.history-text', editableInput: true,
    assembleInput: () => messages, run: async sent => parseHistoryTextOutputV1((await runRaw(sent)).output, request, false),
    gate: () => ({ status: 'pass', issues: [] }),
    adopt: output => adoptRestoredHistoryTextCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot, draft: JSON.stringify(output) }),
  }
  await assertFresh()
  return { node, prepared: prepareGenerationNode(node, {}), input: { assembled }, snapshot, contextSources: contextEvidence.included,
    contextEvidence, contextGatewayExecution, promptExecutionEvidence, label, modelIdentity: { provider: config.provider, model: config.model }, runRaw }
}
