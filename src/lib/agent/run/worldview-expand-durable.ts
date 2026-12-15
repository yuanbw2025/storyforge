import { getLang } from '../../../i18n'
import type { LangCode } from '../../../i18n/catalog'
import { prepareBuiltinPromptLocale } from '../../../i18n/builtin-prompts'
import { prepareRegisteredContextLocale } from '../../../i18n/registered-context'
import { translateWorldGeneration as t, WorldGenerationError, type WorldGenerationErrorKey } from '../../../i18n/world-generation'
import { readWorldInstructionLocaleV1 } from './world-instruction-language'
import { parseAgentRunContractV1 } from './contract'
import { formatWorldExpandManual } from '../../ai/world-generation-request-text'
import type { Transaction } from 'dexie'
import { requireFixedBudgetValueV1 } from '../finite-budget'
import { resolveRequestConfig, type ChatResult } from '../../ai/client'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../../ai/model-capacity'
import {
  buildWorldExpandPromptFromRegisteredContextV1,
  parseWorldExpandOutputStrictV1,
  readWorldExpandPromptTemplateSnapshotV1,
  WORLDVIEW_EXPAND_FIELDS_V1,
  type ExpandedWorldview,
} from '../../ai/world-group-ai'
import { db } from '../../db/schema'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import { adopt } from '../../registry/adopt'
import { assembleContext } from '../../registry/assemble-context'
import type { AIConfig, ChatMessage, WorkspaceScope, WorldGroup, Worldview } from '../../types'
import {
  assertRecordInScope,
  readOwnedRows,
  scopeTransactionTables,
} from '../../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { getAgentSkillV1, WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS } from '../skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { canonicalStringify, hashCanonicalValue } from './hash'
import { createVerificationReceiptV1 } from './verification-receipt'
import { assertWorldGroupDecisionV1, assertWorldGroupRunWritingV1, sendWorldGroupModelRequestV1,
  type WorldGroupDecisionAuthorityV1, type WorldGroupModelControlV1 } from './world-group-authority'

export const WORLDVIEW_EXPAND_STEP_ID_V1 = 'world-origin:worldview-expand' as const
export const WORLDVIEW_EXPAND_VERIFIER_SET_V1 = 'worldview-expand-terminal-v1' as const
export const WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS_V1 = WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS

type RunAI = (messages: ChatMessage[]) => Promise<string>

interface WorldGroupSnapshotV1 {
  id: number
  projectId: number
  name: string
  description: string
  type: WorldGroup['type']
  icon: string | null
  color: string | null
  order: number
  entryCondition: string | null
  exitCondition: string | null
  plannedChapterCount: number | null
  powerRestriction: string | null
  takeawayRules: string | null
}

interface WorldviewSnapshotV1 {
  id: number | null
  fields: Record<string, unknown>
}

export interface WorldviewExpandCandidateV1 {
  version: 1
  kind: 'worldview-expand-candidate'
  portable: false
  projectId: number
  worldId: number
  workId: number
  worldGroupId: number
  worldGroupSnapshot: WorldGroupSnapshotV1
  worldGroupHash: string
  worldviewRecordId: number | null
  worldviewBaseline: WorldviewSnapshotV1
  worldviewBaselineHash: string
  worldviewNonTargetFields: Record<string, unknown>
  worldviewNonTargetHash: string
  contextManifestHash: string
  contextInputHash: string
  externalContextInputHash: string
  promptTemplateHash: string
  promptHash: string
  modelOutputHash: string
  values: ExpandedWorldview
  valuesHash: string
  candidateHash: string
}

interface WorldviewExpandAdoptionIntentV1 {
  version: 1
  kind: 'worldview-expand-adoption-intent'
  portable: false
  candidate: WorldviewExpandCandidateV1
  intentHash: string
  operationFingerprint?: string
}

export type WorldviewExpandBoundaryV1 =
  | 'model.requested'
  | 'model.responded'
  | 'candidate.checkpoint'
  | 'candidate.persisted'
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function assertExactKeys(row: Record<string, unknown>, keys: readonly string[], errorKey: WorldGenerationErrorKey, locale: LangCode): void {
  const actual = Object.keys(row)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw new WorldGenerationError(locale, errorKey)
  }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: WorldGroupDecisionAuthorityV1['assertCommitAuthority'],
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority,
  } as any)
}

function worldGroupSnapshot(group: WorldGroup & { id: number }): WorldGroupSnapshotV1 {
  return {
    id: group.id,
    projectId: group.projectId,
    name: group.name,
    description: group.description || '',
    type: group.type,
    icon: group.icon ?? null,
    color: group.color ?? null,
    order: group.order,
    entryCondition: group.entryCondition ?? null,
    exitCondition: group.exitCondition ?? null,
    plannedChapterCount: group.plannedChapterCount ?? null,
    powerRestriction: group.powerRestriction ?? null,
    takeawayRules: group.takeawayRules ?? null,
  }
}

const WORLDVIEW_META_FIELDS = new Set([
  'id', 'projectId', 'worldId', 'workId', 'worldGroupId', 'createdAt', 'updatedAt',
  'ragDocumentId',
  'embedding', 'embeddingModel', 'embeddingUpdatedAt',
])

function worldviewSnapshot(row: Worldview | null): WorldviewSnapshotV1 {
  const fields: Record<string, unknown> = {}
  if (row) {
    for (const key of Object.keys(row).sort()) {
      if (!WORLDVIEW_META_FIELDS.has(key)) fields[key] = (row as unknown as Record<string, unknown>)[key]
    }
  }
  return { id: row?.id ?? null, fields }
}

function nonTargetWorldviewFields(snapshot: WorldviewSnapshotV1): Record<string, unknown> {
  return Object.fromEntries(Object.entries(snapshot.fields).filter(([key]) => (
    !WORLDVIEW_EXPAND_FIELDS_V1.includes(key as typeof WORLDVIEW_EXPAND_FIELDS_V1[number])
  )))
}

function expectedNonTargetWorldviewFields(snapshot: WorldviewSnapshotV1): Record<string, unknown> {
  return snapshot.id == null ? {} : nonTargetWorldviewFields(snapshot)
}

async function readTarget(
  scope: WorkspaceScope,
  worldGroupId: number,
  locale: LangCode,
): Promise<{ group: WorldGroup & { id: number }; worldview: Worldview | null }> {
  const group = await db.worldGroups.get(worldGroupId)
  if (!group?.id || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
    throw new WorldGenerationError(locale, 'errorExpandTargetMissing')
  }
  const rows = await readOwnedRows<Worldview>(scope, 'worldviews', { owner: 'world' })
  const worldview = rows.find(row => row.worldGroupId === worldGroupId) ?? null
  return { group: group as WorldGroup & { id: number }, worldview }
}

function manualDraft(group: WorldGroup & { id: number }, locale: LangCode): string {
  return formatWorldExpandManual(group, locale)
}

/** B34: derive the assembly budget from evidenced route capacity and reserve output.
 * Only unknown capacity uses the legacy default; never enlarge a known small window. */
export const WORLDVIEW_EXPAND_DEFAULT_INPUT_TOKENS_V1 = 32_000

export async function worldviewExpandInputBudgetV1(input: {
  aiConfig?: AIConfig
  projectId: number
  outputReservation: number
}): Promise<number> {
  if (!input.aiConfig) return WORLDVIEW_EXPAND_DEFAULT_INPUT_TOKENS_V1
  try {
    const resolved = resolveRequestConfig(input.aiConfig, {
      category: 'world-group.expand', projectId: input.projectId,
    }).config
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null && prepared.modelCapacity?.confidence !== 'fallback') return value
  } catch {
    // Offline or unknown model capacity keeps the original default.
  }
  return WORLDVIEW_EXPAND_DEFAULT_INPUT_TOKENS_V1
}

/** Recovery and stale checks reuse the budget frozen at generation. */
export function frozenWorldviewExpandInputBudgetV1(snapshot: AgentRunSnapshotV1): number {
  const value = (snapshot as unknown as { contract?: { budget?: { maxInputTokens?: unknown } } }).contract?.budget?.maxInputTokens
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
    ? value : WORLDVIEW_EXPAND_DEFAULT_INPUT_TOKENS_V1
}

async function assembleWorldviewExpandContext(
  scope: WorkspaceScope,
  group: WorldGroup & { id: number },
  locale: LangCode,
  sourceKeys: readonly string[] = WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS_V1,
  inputBudgetTokens: number = WORLDVIEW_EXPAND_DEFAULT_INPUT_TOKENS_V1,
) {
  const assembled = await assembleContext({
    projectId: scope.projectId,
    locale,
    scope,
    worldGroupId: group.id,
    sourceKeys: [...sourceKeys],
    manualSourceText: manualDraft(group, locale),
    inputBudgetTokens,
  })
  const requiredFullSources = ['manualText', 'worldview', 'worldRules']
  if (requiredFullSources.some(key => assembled.trimmed.includes(key) || assembled.sourceEvidence?.some(source => source.key === key && source.delivery === 'truncated'))) {
    throw new WorldGenerationError(locale, 'errorExpandIncompleteContext')
  }
  return assembled
}

async function assemblyHash(assembled: Awaited<ReturnType<typeof assembleWorldviewExpandContext>>) {
  return hashCanonicalValue({ text: assembled.text, sourceEvidence: assembled.sourceEvidence })
}

async function promptEvidence(contextText: string, locale: LangCode) {
  const messages = buildWorldExpandPromptFromRegisteredContextV1(contextText, locale)
  return {
    messages,
    promptTemplateHash: await hashCanonicalValue(readWorldExpandPromptTemplateSnapshotV1(locale)),
    promptHash: await hashCanonicalValue(messages),
  }
}

function contract(scope: WorkspaceScope, group: WorldGroup & { id: number }, inputBudgetTokens: number, locale: LangCode) {
  const skill = getAgentSkillV1('world-origin.worldview-expand', 'world-origin')
  return {
    version: 1 as const,
    objective: t(locale, 'expandRunObjective', { id: String(group.id), name: String(group.name) }),
    workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId: group.id },
    permissions: {
      contextSourceKeys: [...WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS_V1],
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table,
        fields: [...target.fields],
        mode: 'author-confirmed' as const,
      })),
    },
    executionBindings: [{ stepId: WORLDVIEW_EXPAND_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill), ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }) }],
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: inputBudgetTokens,
      maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'worldview-expand.candidate', kind: 'output-present' as const, required: true },
      { id: 'worldview-expand.author', kind: 'author-confirmed' as const, required: true },
      { id: 'worldview-expand.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'worldview-expand.terminal',
      kind: 'terminal' as const,
      verifier: WORLDVIEW_EXPAND_VERIFIER_SET_V1,
      criterionIds: ['worldview-expand.candidate', 'worldview-expand.author', 'worldview-expand.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function contractTargetsWorldGroup(contractJson: unknown, worldGroupId: number): boolean {
  if (typeof contractJson !== 'string') return false
  try {
    const parsed = parseAgentRunContractV1(JSON.parse(contractJson)), bindings = parsed.executionBindings
    return parsed.scope.worldGroupId === worldGroupId && bindings?.length === 1
      && bindings[0].stepId === WORLDVIEW_EXPAND_STEP_ID_V1 && bindings[0].skillId === 'world-origin.worldview-expand'
  } catch {
    return false
  }
}

async function parseCandidate(value: unknown, locale: LangCode): Promise<WorldviewExpandCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new WorldGenerationError(locale, 'errorExpandCheckpointInvalid')
  const row = value as Record<string, any>
  const keys = [
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'worldGroupId',
    'worldGroupSnapshot', 'worldGroupHash', 'worldviewRecordId', 'worldviewBaseline',
    'worldviewBaselineHash', 'worldviewNonTargetFields', 'worldviewNonTargetHash',
    'contextManifestHash', 'contextInputHash',
    'externalContextInputHash', 'promptTemplateHash', 'promptHash', 'modelOutputHash',
    'values', 'valuesHash', 'candidateHash',
  ] as const
  assertExactKeys(row, keys, 'errorExpandCandidateFields', locale)
  if (
    row.version !== 1
    || row.kind !== 'worldview-expand-candidate'
    || row.portable !== false
    || ![row.projectId, row.worldId, row.workId, row.worldGroupId].every(Number.isInteger)
    || (row.worldviewRecordId !== null && !Number.isInteger(row.worldviewRecordId))
    || ![
      row.worldGroupHash, row.worldviewBaselineHash, row.worldviewNonTargetHash,
      row.contextManifestHash, row.contextInputHash, row.externalContextInputHash,
      row.promptTemplateHash, row.promptHash, row.modelOutputHash, row.valuesHash,
      row.candidateHash,
    ].every(isHash)
  ) throw new WorldGenerationError(locale, 'errorExpandCheckpointIncomplete')
  const values = parseWorldExpandOutputStrictV1(JSON.stringify(row.values), locale)
  if (canonicalStringify(values) !== canonicalStringify(row.values)) throw new WorldGenerationError(locale, 'errorExpandNotNormalized')
  if (await hashCanonicalValue(values) !== row.valuesHash) throw new WorldGenerationError(locale, 'errorExpandValuesHash')
  if (await hashCanonicalValue(row.worldGroupSnapshot) !== row.worldGroupHash) throw new WorldGenerationError(locale, 'errorExpandGroupHash')
  if (await hashCanonicalValue(row.worldviewBaseline) !== row.worldviewBaselineHash) throw new WorldGenerationError(locale, 'errorExpandBaselineHash')
  if (await hashCanonicalValue(row.worldviewNonTargetFields) !== row.worldviewNonTargetHash) throw new WorldGenerationError(locale, 'errorExpandNonTargetHash')
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new WorldGenerationError(locale, 'errorExpandCandidateHash')
  return row as WorldviewExpandCandidateV1
}

async function parseState(value: unknown, locale: LangCode): Promise<{
  candidate: WorldviewExpandCandidateV1
  intent: WorldviewExpandAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'worldview-expand-adoption-intent') {
    const row = value as Record<string, any>
    assertExactKeys(row, ['version', 'kind', 'portable', 'candidate', 'intentHash',
      ...(row.operationFingerprint !== undefined ? ['operationFingerprint'] : [])], 'errorExpandIntentFields', locale)
    if (row.version !== 1 || row.portable !== false || !isHash(row.intentHash)
      || row.operationFingerprint !== undefined && !isHash(row.operationFingerprint)) throw new WorldGenerationError(locale, 'errorExpandIntentInvalid')
    const candidate = await parseCandidate(row.candidate, locale)
    const body = { version: 1 as const, kind: 'worldview-expand-adoption-intent' as const, portable: false as const, candidate,
      ...(row.operationFingerprint !== undefined && { operationFingerprint: row.operationFingerprint }) }
    if (await hashCanonicalValue(body) !== row.intentHash) throw new WorldGenerationError(locale, 'errorExpandIntentHash')
    return { candidate, intent: row as WorldviewExpandAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value, locale), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number, locale: LangCode) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new WorldGenerationError(locale, 'errorExpandCheckpointMissing')
  return parseState(checkpoint.resumePayload, locale)
}

function assertCandidateTarget(
  scope: WorkspaceScope,
  worldGroupId: number,
  snapshot: AgentRunSnapshotV1,
  candidate: WorldviewExpandCandidateV1,
): void {
  const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
  if (
    candidate.projectId !== scope.projectId
    || candidate.worldId !== scope.worldId
    || candidate.workId !== scope.workId
    || candidate.worldGroupId !== worldGroupId
    || snapshot.run.projectId !== scope.projectId
    || snapshot.run.worldGroupId !== worldGroupId
  ) throw new WorldGenerationError(locale, 'errorExpandCandidateTarget')
}

async function currentEvidence(
  scope: WorkspaceScope,
  candidate: WorldviewExpandCandidateV1,
  locale: LangCode,
  inputBudgetTokens: number = WORLDVIEW_EXPAND_DEFAULT_INPUT_TOKENS_V1,
) {
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale)])
  const { group, worldview } = await readTarget(scope, candidate.worldGroupId, locale)
  const groupSnapshot = worldGroupSnapshot(group)
  const viewSnapshot = worldviewSnapshot(worldview)
  const full = await assembleWorldviewExpandContext(scope, group, locale, WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS_V1, inputBudgetTokens)
  const external = await assembleWorldviewExpandContext(scope, group, locale, ['manualText', 'worldGroups', 'storyCore'], inputBudgetTokens)
  const prompt = await promptEvidence(full.text, locale)
  const nonTargetFresh = await hashCanonicalValue(nonTargetWorldviewFields(viewSnapshot)) === candidate.worldviewNonTargetHash
  const recordIdentityFresh = candidate.worldviewRecordId == null
    ? worldview == null
    : worldview?.id === candidate.worldviewRecordId
  const expectedMatches = !!worldview
    && (candidate.worldviewRecordId == null || worldview.id === candidate.worldviewRecordId)
    && WORLDVIEW_EXPAND_FIELDS_V1.every(field => worldview[field] === candidate.values[field])
    && nonTargetFresh
  return {
    groupSnapshot,
    groupFresh: await hashCanonicalValue(groupSnapshot) === candidate.worldGroupHash,
    baselineFresh: recordIdentityFresh
      && await hashCanonicalValue(viewSnapshot) === candidate.worldviewBaselineHash,
    nonTargetFresh,
    sourceFresh: await assemblyHash(full) === candidate.contextInputHash,
    externalFresh: await assemblyHash(external) === candidate.externalContextInputHash,
    promptFresh: prompt.promptHash === candidate.promptHash,
    templateFresh: prompt.promptTemplateHash === candidate.promptTemplateHash,
    expectedMatches,
  }
}

async function pauseUnsafeRun(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, reason: string) {
  if (snapshot.projection.state === 'running' || snapshot.projection.state === 'awaiting_confirmation') {
    return append(scope, snapshot, 'run.paused', { reason, recoverable: false })
  }
  return snapshot
}

async function assertFreshBeforeWrite(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: WorldviewExpandCandidateV1,
): Promise<AgentRunSnapshotV1> {
  const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
  const evidence = await currentEvidence(scope, candidate, locale, frozenWorldviewExpandInputBudgetV1(snapshot))
  if (
    evidence.groupFresh
    && evidence.baselineFresh
    && evidence.sourceFresh
    && evidence.promptFresh
    && evidence.templateFresh
  ) return snapshot
  const reason = !evidence.groupFresh
    ? 'worldview-expand-world-group-changed'
    : !evidence.baselineFresh
      ? 'worldview-expand-baseline-changed'
      : !evidence.sourceFresh
        ? 'worldview-expand-context-changed'
        : 'worldview-expand-prompt-changed'
  const next = await append(scope, snapshot, 'candidate.staled', {
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    reason,
  })
  throw Object.assign(new WorldGenerationError(locale, 'errorExpandStale'), { snapshot: next })
}

export async function readWorldviewExpandSourceV1(scope: WorkspaceScope, worldGroupId: number, locale: LangCode) {
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale)])
  const { group, worldview } = await readTarget(scope, worldGroupId, locale)
  const context = await assembleWorldviewExpandContext(scope, group, locale, WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS_V1)
  return { title: group.name, worldGroupId, revision: await hashCanonicalValue({
    group: worldGroupSnapshot(group), worldview: worldviewSnapshot(worldview), context: await assemblyHash(context),
    template: readWorldExpandPromptTemplateSnapshotV1(locale),
  }) }
}

export async function readWorldviewExpandRunV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
  if (snapshot.run.worldGroupId == null || !contractTargetsWorldGroup(snapshot.run.contractJson, snapshot.run.worldGroupId)
    || !snapshot.contract.executionBindings?.some(binding => binding.stepId === WORLDVIEW_EXPAND_STEP_ID_V1 && binding.skillId === 'world-origin.worldview-expand')
    || !snapshot.contract.verificationPlan.some(plan => plan.verifier === WORLDVIEW_EXPAND_VERIFIER_SET_V1)) {
    throw new WorldGenerationError(locale, 'errorRunTypeOrScope')
  }
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  const state = checkpoint ? await parseState(checkpoint.resumePayload, locale) : null
  if (state) assertCandidateTarget(scope, snapshot.run.worldGroupId!, snapshot, state.candidate)
  return { snapshot, candidate: state?.candidate ?? null, intent: state?.intent ?? null }
}

export async function generateWorldviewExpandCandidateV1(input: WorldGroupModelControlV1 & {
  scope: WorkspaceScope
  locale?: LangCode
  worldGroupId: number
  aiConfig?: AIConfig
  runAI?: RunAI
  onDurableBoundary?: (boundary: WorldviewExpandBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldviewExpandCandidateV1 }> {
  const locale = input.locale ?? getLang()
  input = { ...input, scope: { ...input.scope }, locale }
  if (!input.runAI && !input.aiConfig) throw new WorldGenerationError(locale, 'errorExpandMissingConfig')
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale)])
  const { group, worldview } = await readTarget(input.scope, input.worldGroupId, locale)
  const inputBudgetTokens = await worldviewExpandInputBudgetV1({
    aiConfig: input.aiConfig,
    projectId: input.scope.projectId,
    outputReservation: requireFixedBudgetValueV1(getAgentSkillV1('world-origin.worldview-expand', 'world-origin').maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    contract: contract(input.scope, group, inputBudgetTokens, locale),
  })
  await input.onRunPrepared?.(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: WORLDVIEW_EXPAND_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: WORLDVIEW_EXPAND_STEP_ID_V1, attempt: 1 })

  const assembled = await assembleWorldviewExpandContext(input.scope, group, locale, WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS_V1, inputBudgetTokens)
  const external = await assembleWorldviewExpandContext(input.scope, group, locale, ['manualText', 'worldGroups', 'storyCore'], inputBudgetTokens)
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: [...WORLDVIEW_EXPAND_CONTEXT_SOURCE_KEYS_V1],
    assembled,
    readerVersion: 'worldview-expand-context-v1',
  })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  const prompt = await promptEvidence(assembled.text, locale)
  snapshot = await append(input.scope, snapshot, 'model.requested', {
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    attempt: 1,
    bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]),
  })
  let raw: string
  const transport: ChatResult = {}
  try {
    await input.onDurableBoundary?.('model.requested', snapshot)
    raw = await (input.runAI
      ? input.runAI(prompt.messages)
      : sendWorldGroupModelRequestV1({ ...input, projectId: input.scope.projectId, aiConfig: input.aiConfig! },
        'world-group.expand', prompt.messages, transport))
  } catch (error) {
    if (input.beforeModelDispatch && (!transport.requestLifecycle || transport.requestLifecycle.phase === 'pre-dispatch')) {
      await append(input.scope, snapshot, 'run.cancelled', { reason: 'worldview-expand-model-not-dispatched' })
    } else {
      await pauseUnsafeRun(input.scope, snapshot, 'worldview-expand-model-outcome-unknown')
    }
    throw error
  }
  snapshot = (await recordAgentRunArtifactV1({
    scope: input.scope, runId: snapshot.run.id, stepId: WORLDVIEW_EXPAND_STEP_ID_V1, attempt: 1,
    artifactKind: 'raw-response', content: raw, expectedLastSequence: snapshot.projection.lastSequence,
  })).snapshot
  snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue({ raw }),
  })
  try {
    await input.onDurableBoundary?.('model.responded', snapshot)
  } catch (error) {
    await pauseUnsafeRun(input.scope, snapshot, 'worldview-expand-model-result-uncheckpointed')
    throw error
  }

  let values: ExpandedWorldview
  try {
    values = parseWorldExpandOutputStrictV1(raw, locale)
  } catch (error) {
    snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
      attempt: 1,
      code: 'worldview-expand-protocol-failed',
      retryable: false,
      category: 'protocol',
      action: 'fail',
    })
    await append(input.scope, snapshot, 'run.failed', { code: 'worldview-expand-protocol-failed', retryable: false })
    throw error
  }

  const groupSnapshot = worldGroupSnapshot(group)
  const viewSnapshot = worldviewSnapshot(worldview)
  const body = {
    version: 1 as const,
    kind: 'worldview-expand-candidate' as const,
    portable: false as const,
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    worldGroupId: input.worldGroupId,
    worldGroupSnapshot: groupSnapshot,
    worldGroupHash: await hashCanonicalValue(groupSnapshot),
    worldviewRecordId: worldview?.id ?? null,
    worldviewBaseline: viewSnapshot,
    worldviewBaselineHash: await hashCanonicalValue(viewSnapshot),
    worldviewNonTargetFields: expectedNonTargetWorldviewFields(viewSnapshot),
    worldviewNonTargetHash: await hashCanonicalValue(expectedNonTargetWorldviewFields(viewSnapshot)),
    contextManifestHash: manifest.manifestHash,
    contextInputHash: await assemblyHash(assembled),
    externalContextInputHash: await assemblyHash(external),
    promptTemplateHash: prompt.promptTemplateHash,
    promptHash: prompt.promptHash,
    modelOutputHash: await hashCanonicalValue({ raw }),
    values,
    valuesHash: await hashCanonicalValue(values),
  }
  const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot)
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
  await input.onDurableBoundary?.('candidate.persisted', snapshot)
  return { snapshot, candidate }
}

async function repairCandidateEventIfNeeded(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: WorldviewExpandCandidateV1,
  assertCommitAuthority?: WorldGroupDecisionAuthorityV1['assertCommitAuthority'],
): Promise<AgentRunSnapshotV1> {
  const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
  const step = snapshot.projection.steps[WORLDVIEW_EXPAND_STEP_ID_V1]
  if (step?.candidateHash) return snapshot
  if (step?.status !== 'running') throw new WorldGenerationError(locale, 'errorExpandRepairEvent')
  return append(scope, snapshot, 'candidate.persisted', {
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  }, assertCommitAuthority)
}

export async function readPendingWorldviewExpandCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldviewExpandCandidateV1 } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['awaiting_confirmation', 'running', 'verifying'].includes(row.status)
      && row.worldGroupId === input.worldGroupId
      && row.contractJson?.includes('world-origin.worldview-expand')
      && contractTargetsWorldGroup(row.contractJson, input.worldGroupId)
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
      const { candidate, intent } = await latestState(input.scope, row.id, locale)
      assertCandidateTarget(input.scope, input.worldGroupId, snapshot, candidate)
      snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate)
      if (snapshot.projection.state === 'awaiting_confirmation' && !intent) return { snapshot, candidate }
    } catch {
      // Damaged or unrelated local run is not surfaced as a usable candidate.
    }
  }
  return null
}

export async function readRecoverableWorldviewExpandRunV1(input: {
  scope: WorkspaceScope
  worldGroupId: number
}): Promise<{
  snapshot: AgentRunSnapshotV1
  safeToResume: boolean
  candidate?: WorldviewExpandCandidateV1
  adoptionPending?: boolean
} | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status)
      && row.worldGroupId === input.worldGroupId
      && row.contractJson?.includes('world-origin.worldview-expand')
      && contractTargetsWorldGroup(row.contractJson, input.worldGroupId)
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
    try {
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, row.id)
      if (checkpoint) {
        const state = await parseState(checkpoint.resumePayload, locale)
        assertCandidateTarget(input.scope, input.worldGroupId, snapshot, state.candidate)
        if (state.candidate.worldGroupId === input.worldGroupId) {
          return {
            snapshot,
            safeToResume: true,
            candidate: state.candidate,
            adoptionPending: state.intent != null,
          }
        }
      }
    } catch {
      // Conservative unsafe result below.
    }
    return { snapshot, safeToResume: false }
  }
  return null
}

export async function recoverWorldviewExpandCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  authority: WorldGroupDecisionAuthorityV1
}) {
  const run = await readWorldviewExpandRunV1(input.scope, input.runId)
  await assertWorldGroupDecisionV1(run.snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, input.authority)
  if (!run.candidate || run.intent || run.snapshot.projection.steps[WORLDVIEW_EXPAND_STEP_ID_V1]?.candidateHash) {
    throw new WorldGenerationError(readWorldInstructionLocaleV1(run.snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand'), 'errorReviewRecoveryUnavailable')
  }
  return repairCandidateEventIfNeeded(input.scope, run.snapshot, run.candidate, input.authority.assertCommitAuthority)
}

async function writeFormalValues(
  scope: WorkspaceScope,
  candidate: WorldviewExpandCandidateV1,
  locale: LangCode,
  snapshot: AgentRunSnapshotV1,
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>,
): Promise<void> {
  await db.transaction(
    'rw',
    scopeTransactionTables(db.agentRuns, db.worldGroups, db.worldviews, db.temporalFacts),
    async transaction => {
      if (assertCommitAuthority) await assertCommitAuthority(transaction)
      await assertWorldGroupRunWritingV1(transaction, snapshot)
      const group = await db.worldGroups.get(candidate.worldGroupId)
      if (!group?.id || canonicalStringify(worldGroupSnapshot(group as WorldGroup & { id: number })) !== canonicalStringify(candidate.worldGroupSnapshot)) {
        throw new WorldGenerationError(locale, 'errorExpandCASGroup')
      }
      const rows = await readOwnedRows<Worldview>(scope, 'worldviews', { owner: 'world' })
      const worldview = rows.find(row => row.worldGroupId === candidate.worldGroupId) ?? null
      if ((worldview?.id ?? null) !== candidate.worldviewRecordId) {
        throw new WorldGenerationError(locale, 'errorExpandCASRecord')
      }
      if (canonicalStringify(worldviewSnapshot(worldview)) !== canonicalStringify(candidate.worldviewBaseline)) {
        throw new WorldGenerationError(locale, 'errorExpandCASView')
      }
      const result = await adopt({
        projectId: scope.projectId,
        scope,
        worldGroupId: candidate.worldGroupId,
        target: 'worldviews',
        mode: 'replace',
        data: { ...candidate.values },
      })
      const written = result.written[0]
      if (
        result.written.length !== 1
        || result.unknown.length
        || result.typeErrors.length
        || result.fkErrors.length
        || result.skipped.length
        || !WORLDVIEW_EXPAND_FIELDS_V1.every(field => written.fields.includes(field))
      ) throw new WorldGenerationError(locale, 'errorExpandAdoptionRejected', undefined, { originalDiagnostic: result.skipped[0]?.reason, useOriginalChineseMessage: true })
      if (assertCommitAuthority) await assertCommitAuthority(transaction)
    },
  )
}

export async function adoptWorldviewExpandCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number
  runId: number
  authority?: WorldGroupDecisionAuthorityV1
  onDurableBoundary?: (boundary: WorldviewExpandBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldviewExpandCandidateV1; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  await assertWorldGroupDecisionV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, input.authority)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
  const state = await latestState(input.scope, input.runId, locale)
  const candidate = state.candidate
  let intent = state.intent
  assertCandidateTarget(input.scope, input.worldGroupId, snapshot, candidate)

  let evidence = await currentEvidence(input.scope, candidate, locale, frozenWorldviewExpandInputBudgetV1(snapshot))
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    if (!evidence.expectedMatches || !evidence.groupFresh || !evidence.externalFresh || !evidence.templateFresh) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope,
        runId: snapshot.run.id,
        reason: 'worldview-expand-terminal-evidence-stale',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'worldview-expand-terminal-evidence-stale',
      }, input.authority?.assertCommitAuthority)
      throw new WorldGenerationError(locale, 'errorExpandReceiptStale')
    }
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  }

  if (snapshot.projection.state === 'awaiting_confirmation') {
    snapshot = await assertFreshBeforeWrite(input.scope, snapshot, candidate)
    if (!intent) {
      const body = {
        version: 1 as const,
        kind: 'worldview-expand-adoption-intent' as const,
        portable: false as const,
        candidate,
        ...(input.authority?.operationFingerprint && { operationFingerprint: input.authority.operationFingerprint }),
      }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent,
        expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: input.authority?.assertCommitAuthority })
      snapshot = saved.snapshot
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (snapshot.projection.steps[WORLDVIEW_EXPAND_STEP_ID_V1]?.confirmation !== 'adopt' || !intent) {
    throw new WorldGenerationError(locale, 'errorExpandResumeInvalid')
  }

  let adoptionHash = snapshot.projection.steps[WORLDVIEW_EXPAND_STEP_ID_V1]?.adoptionHash
  if (!adoptionHash) {
    evidence = await currentEvidence(input.scope, candidate, locale, frozenWorldviewExpandInputBudgetV1(snapshot))
    if (!evidence.expectedMatches) {
      snapshot = await assertFreshBeforeWrite(input.scope, snapshot, candidate)
      await writeFormalValues(input.scope, candidate, locale, snapshot, input.authority?.assertCommitAuthority)
      evidence = await currentEvidence(input.scope, candidate, locale, frozenWorldviewExpandInputBudgetV1(snapshot))
    }
    if (!evidence.expectedMatches) {
      await pauseUnsafeRun(input.scope, snapshot, 'worldview-expand-formal-state-diverged')
      throw new WorldGenerationError(locale, 'errorExpandDiverged')
    }
    await input.onDurableBoundary?.('formal.written', snapshot)
    adoptionHash = await hashCanonicalValue({
      intentHash: intent.intentHash,
      worldGroupId: candidate.worldGroupId,
      valuesHash: candidate.valuesHash,
    })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }

  evidence = await currentEvidence(input.scope, candidate, locale, frozenWorldviewExpandInputBudgetV1(snapshot))
  if (!evidence.expectedMatches || !evidence.groupFresh || !evidence.externalFresh || !evidence.templateFresh) {
    await pauseUnsafeRun(input.scope, snapshot, 'worldview-expand-terminal-evidence-stale')
    throw new WorldGenerationError(locale, 'errorExpandPostState')
  }
  if (snapshot.projection.steps[WORLDVIEW_EXPAND_STEP_ID_V1]?.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
      attempt: 1,
      outputHash: adoptionHash,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: WORLDVIEW_EXPAND_VERIFIER_SET_V1,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  const postStateHash = await hashCanonicalValue({
    worldGroupId: candidate.worldGroupId,
    valuesHash: candidate.valuesHash,
    externalContextInputHash: candidate.externalContextInputHash,
    worldviewNonTargetHash: candidate.worldviewNonTargetHash,
  })
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [],
    postStateHash,
    verifierSetVersion: WORLDVIEW_EXPAND_VERIFIER_SET_V1,
    criteria: [
      { id: 'worldview-expand.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'worldview-expand.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'worldview-expand.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, input.authority?.assertCommitAuthority)
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function rejectWorldviewExpandCandidateV1(input: {
  scope: WorkspaceScope
  worldGroupId: number
  runId: number
  authority?: WorldGroupDecisionAuthorityV1
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  await assertWorldGroupDecisionV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, input.authority)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
  const { candidate } = await latestState(input.scope, input.runId, locale)
  assertCandidateTarget(input.scope, input.worldGroupId, snapshot, candidate)
  if (snapshot.projection.state !== 'awaiting_confirmation') throw new WorldGenerationError(locale, 'errorExpandNotAwaiting')
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
    stepId: WORLDVIEW_EXPAND_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    decision: 'reject',
  }, input.authority?.assertCommitAuthority)
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-rejected-worldview-expand',
    operationFingerprint: input.authority?.operationFingerprint }, input.authority?.assertCommitAuthority)
}

export async function abandonWorldviewExpandRunV1(input: {
  scope: WorkspaceScope
  runId: number
  authority?: WorldGroupDecisionAuthorityV1
}): Promise<AgentRunSnapshotV1> {
  const { snapshot } = await readWorldviewExpandRunV1(input.scope, input.runId)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, 'world-origin.worldview-expand')
  await assertWorldGroupDecisionV1(snapshot, WORLDVIEW_EXPAND_STEP_ID_V1, input.authority)
  if (!['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)) {
    throw new WorldGenerationError(locale, 'errorExpandNotAbandonable')
  }
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-abandoned-worldview-expand',
    operationFingerprint: input.authority?.operationFingerprint }, input.authority?.assertCommitAuthority)
}
