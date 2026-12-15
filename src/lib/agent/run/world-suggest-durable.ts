import { getLang } from '../../../i18n'
import type { LangCode } from '../../../i18n/catalog'
import { prepareBuiltinPromptLocale } from '../../../i18n/builtin-prompts'
import { prepareRegisteredContextLocale } from '../../../i18n/registered-context'
import { translateWorldGeneration as t, WorldGenerationError, type WorldGenerationErrorKey } from '../../../i18n/world-generation'
import { readWorldInstructionLocaleV1 } from './world-instruction-language'
import { parseAgentRunContractV1 } from './contract'
import { prepareWorkIntentLocale } from '../../../i18n/work-intent'
import { formatWorldSuggestManual } from '../../ai/world-generation-request-text'
import type { Transaction } from 'dexie'
import { requireFixedBudgetValueV1 } from '../finite-budget'
import type { ChatResult } from '../../ai/client'
import {
  buildWorldSuggestPromptFromRegisteredContextV1,
  parseWorldSuggestOutputStrictV1,
  readWorldSuggestPromptTemplateSnapshotV1,
  type SuggestedWorld,
} from '../../ai/world-group-ai'
import { db } from '../../db/schema'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import { adopt } from '../../registry/adopt'
import { assembleContext } from '../../registry/assemble-context'
import type { AIConfig, ChatMessage, Project, Work, WorkspaceScope, WorldGroup, WorldGroupLink } from '../../types'
import { readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import { getAgentSkillV1 } from '../skill-registry'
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

export const WORLD_SUGGEST_STEP_ID_V1 = 'world-origin:world-suggest' as const
export const WORLD_SUGGEST_VERIFIER_SET_V1 = 'world-suggest-terminal-v1' as const
export const WORLD_SUGGEST_CONTEXT_SOURCE_KEYS_V1 = ['manualText', 'worldGroups', 'storyCore'] as const

type RunAI = (messages: ChatMessage[]) => Promise<string>

interface WorkPromptSnapshotV1 {
  id: number
  title: string
  description: string
  genres: string[]
  multiWorldEnabled: boolean
}

interface WorldGroupSnapshotV1 {
  id: number
  projectId: number
  worldId: number | null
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
  createdAt: number
  updatedAt: number
}

interface WorldGroupLinkSnapshotV1 {
  id: number
  projectId: number
  worldId: number | null
  fromGroupId: number
  toGroupId: number
  linkType: WorldGroupLink['linkType']
  name: string | null
  description: string | null
  bidirectional: boolean
  createdAt: number
}

interface StoryCoreSnapshotV1 {
  id: number
  fields: Record<string, unknown>
}

export interface WorldSuggestFormalItemV1 {
  name: string
  type: SuggestedWorld['type']
  description: string
  icon: string
  color: string | null
  order: number
  entryCondition: string
  exitCondition: string | null
  powerRestriction: string
  takeawayRules: string | null
  plannedChapterCount: number
}

export interface WorldSuggestCandidateV1 {
  version: 1
  kind: 'world-suggest-candidate'
  portable: false
  projectId: number
  worldId: number
  workId: number
  authorConcept: string
  workSnapshot: WorkPromptSnapshotV1
  workHash: string
  worldGroupsBaseline: WorldGroupSnapshotV1[]
  worldGroupsBaselineHash: string
  worldGroupLinksBaseline: WorldGroupLinkSnapshotV1[]
  worldGroupLinksBaselineHash: string
  storyCoreBaseline: StoryCoreSnapshotV1[]
  storyCoreBaselineHash: string
  contextManifestHash: string
  contextInputHash: string
  storyContextInputHash: string
  promptTemplateHash: string
  promptHash: string
  modelOutputHash: string
  worlds: SuggestedWorld[]
  worldsHash: string
  candidateHash: string
}

interface WorldSuggestAdoptionIntentV1 {
  version: 1
  kind: 'world-suggest-adoption-intent'
  portable: false
  candidate: WorldSuggestCandidateV1
  selectedIndexes: number[]
  formalItems: WorldSuggestFormalItemV1[]
  formalItemsHash: string
  intentHash: string
  operationFingerprint?: string
}

export type WorldSuggestBoundaryV1 =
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

function workPromptSnapshot(
  project: Project & { id: number },
  work: Work & { id: number },
): WorkPromptSnapshotV1 {
  return {
    id: work.id,
    title: work.title,
    description: work.description,
    genres: [...work.genres],
    multiWorldEnabled: project.enableMultiWorld === true,
  }
}

function worldGroupSnapshot(row: WorldGroup & { id: number }): WorldGroupSnapshotV1 {
  return {
    id: row.id,
    projectId: row.projectId,
    worldId: typeof (row as any).worldId === 'number' ? (row as any).worldId : null,
    name: row.name,
    description: row.description || '',
    type: row.type,
    icon: row.icon ?? null,
    color: row.color ?? null,
    order: row.order,
    entryCondition: row.entryCondition ?? null,
    exitCondition: row.exitCondition ?? null,
    plannedChapterCount: row.plannedChapterCount ?? null,
    powerRestriction: row.powerRestriction ?? null,
    takeawayRules: row.takeawayRules ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function worldGroupLinkSnapshot(row: WorldGroupLink & { id: number }): WorldGroupLinkSnapshotV1 {
  return {
    id: row.id,
    projectId: row.projectId,
    worldId: typeof (row as any).worldId === 'number' ? (row as any).worldId : null,
    fromGroupId: row.fromGroupId,
    toGroupId: row.toGroupId,
    linkType: row.linkType,
    name: row.name ?? null,
    description: row.description ?? null,
    bidirectional: row.bidirectional,
    createdAt: row.createdAt,
  }
}

const STORY_CORE_META_FIELDS = new Set(['projectId', 'worldId', 'workId', 'createdAt', 'updatedAt'])

function storyCoreSnapshot(row: Record<string, unknown> & { id: number }): StoryCoreSnapshotV1 {
  const fields = Object.fromEntries(
    Object.keys(row)
      .filter(key => key !== 'id' && !STORY_CORE_META_FIELDS.has(key))
      .sort()
      .map(key => [key, row[key]]),
  )
  return { id: row.id, fields }
}

function formalItemSnapshot(row: WorldGroup): WorldSuggestFormalItemV1 {
  return {
    name: row.name,
    type: row.type,
    description: row.description || '',
    icon: row.icon ?? '',
    color: row.color ?? null,
    order: row.order,
    entryCondition: row.entryCondition ?? '',
    exitCondition: row.exitCondition ?? null,
    powerRestriction: row.powerRestriction ?? '',
    takeawayRules: row.takeawayRules ?? null,
    plannedChapterCount: row.plannedChapterCount ?? 0,
  }
}

async function readBaseline(scope: WorkspaceScope, locale: LangCode): Promise<{
  work: WorkPromptSnapshotV1
  groups: WorldGroupSnapshotV1[]
  links: WorldGroupLinkSnapshotV1[]
  storyCores: StoryCoreSnapshotV1[]
}> {
  const [project, work] = await Promise.all([
    db.projects.get(scope.projectId),
    db.works.get(scope.workId),
  ])
  if (!project?.id || !work?.id || work.projectId !== scope.projectId || work.worldId !== scope.worldId) {
    throw new WorldGenerationError(locale, 'errorSuggestWorkspaceMissing')
  }
  const [groups, links, storyCores] = await Promise.all([
    readOwnedRows<WorldGroup>(scope, 'worldGroups', { owner: 'world' }),
    readOwnedRows<WorldGroupLink>(scope, 'worldGroupLinks', { owner: 'world' }),
    readOwnedRows<Record<string, unknown>>(scope, 'storyCores', { owner: 'work' }),
  ])
  return {
    work: workPromptSnapshot(project as Project & { id: number }, work as Work & { id: number }),
    groups: groups
      .filter((row): row is WorldGroup & { id: number } => typeof row.id === 'number')
      .sort((left, right) => left.order - right.order || left.id - right.id)
      .map(worldGroupSnapshot),
    links: links
      .filter((row): row is WorldGroupLink & { id: number } => typeof row.id === 'number')
      .sort((left, right) => left.id - right.id)
      .map(worldGroupLinkSnapshot),
    storyCores: storyCores
      .filter((row): row is Record<string, unknown> & { id: number } => typeof row.id === 'number')
      .sort((left, right) => left.id - right.id)
      .map(storyCoreSnapshot),
  }
}

function manualRequest(work: WorkPromptSnapshotV1, authorConcept: string, locale: LangCode): string {
  return formatWorldSuggestManual(work, authorConcept, locale)
}

async function assembleWorldSuggestContext(
  scope: WorkspaceScope,
  work: WorkPromptSnapshotV1,
  authorConcept: string,
  locale: LangCode,
  sourceKeys: readonly string[] = WORLD_SUGGEST_CONTEXT_SOURCE_KEYS_V1,
) {
  return assembleContext({
    projectId: scope.projectId,
    locale,
    scope,
    sourceKeys: [...sourceKeys],
    manualSourceText: manualRequest(work, authorConcept, locale),
    inputBudgetTokens: 24_000,
  })
}

async function assemblyHash(assembled: Awaited<ReturnType<typeof assembleWorldSuggestContext>>) {
  return hashCanonicalValue({ text: assembled.text, sourceEvidence: assembled.sourceEvidence })
}

async function promptEvidence(contextText: string, locale: LangCode) {
  const messages = buildWorldSuggestPromptFromRegisteredContextV1(contextText, locale)
  return {
    messages,
    promptTemplateHash: await hashCanonicalValue(readWorldSuggestPromptTemplateSnapshotV1(locale)),
    promptHash: await hashCanonicalValue(messages),
  }
}

function contract(scope: WorkspaceScope, locale: LangCode) {
  const skill = getAgentSkillV1('world-origin.world-suggest', 'world-origin')
  return {
    version: 1 as const,
    objective: t(locale, 'suggestRunObjective'),
    workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: {
      contextSourceKeys: [...WORLD_SUGGEST_CONTEXT_SOURCE_KEYS_V1],
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table,
        fields: [...target.fields],
        mode: 'author-confirmed' as const,
      })),
    },
    executionBindings: [{ stepId: WORLD_SUGGEST_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill), ...(locale === 'zh-CN' ? {} : { instructionLocale: locale }) }],
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: 24_000,
      maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
      maxAttemptsPerStep: 1,
      maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'world-suggest.candidate', kind: 'output-present' as const, required: true },
      { id: 'world-suggest.author', kind: 'author-confirmed' as const, required: true },
      { id: 'world-suggest.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'world-suggest.terminal',
      kind: 'terminal' as const,
      verifier: WORLD_SUGGEST_VERIFIER_SET_V1,
      criterionIds: ['world-suggest.candidate', 'world-suggest.author', 'world-suggest.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

function isWorldSuggestContract(contractJson: unknown): boolean {
  if (typeof contractJson !== 'string') return false
  try {
    const parsed = parseAgentRunContractV1(JSON.parse(contractJson)), bindings = parsed.executionBindings
    return parsed.scope.worldGroupId === null && bindings?.length === 1
      && bindings[0].stepId === WORLD_SUGGEST_STEP_ID_V1 && bindings[0].skillId === 'world-origin.world-suggest'
  } catch { return false }
}

function assertCandidateTarget(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, candidate: WorldSuggestCandidateV1): void {
  const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
  if (
    candidate.projectId !== scope.projectId
    || candidate.worldId !== scope.worldId
    || candidate.workId !== scope.workId
    || snapshot.run.projectId !== scope.projectId
    || (snapshot.run.worldGroupId ?? null) !== null
  ) throw new WorldGenerationError(locale, 'errorSuggestCandidateTarget')
}

function parseFormalItems(value: unknown, locale: LangCode): WorldSuggestFormalItemV1[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 4) throw new WorldGenerationError(locale, 'errorSuggestFormalCount')
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new WorldGenerationError(locale, 'errorSuggestFormalInvalid', { index: String(index + 1) })
    const row = item as Record<string, unknown>
    assertExactKeys(row, [
      'name', 'type', 'description', 'icon', 'color', 'order', 'entryCondition', 'exitCondition',
      'powerRestriction', 'takeawayRules', 'plannedChapterCount',
    ], 'errorSuggestFormalFields', locale)
    const parsedInput = {
      name: row.name,
      type: row.type,
      description: row.description,
      entryCondition: row.entryCondition,
      powerRestriction: row.powerRestriction,
      plannedChapterCount: row.plannedChapterCount,
    }
    let placeholderName = `__world_suggest_validation_${index}__`
    while (placeholderName === row.name) placeholderName = `${placeholderName}_reserved`
    const parsed = parseWorldSuggestOutputStrictV1(JSON.stringify([parsedInput, {
      name: placeholderName,
      type: 'custom',
      description: t(locale, 'validationDescription'),
      entryCondition: t(locale, 'validationEntry'),
      powerRestriction: t(locale, 'validationPower'),
      plannedChapterCount: 1,
    }]), locale)[0]
    if (row.icon !== '🌐' || row.color !== null || row.exitCondition !== null || row.takeawayRules !== null || !Number.isInteger(row.order)) {
      throw new WorldGenerationError(locale, 'errorSuggestFormalUnfrozen')
    }
    return { ...parsed, icon: '🌐', color: null, order: Number(row.order), exitCondition: null, takeawayRules: null }
  })
}

async function parseCandidate(value: unknown, locale: LangCode): Promise<WorldSuggestCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new WorldGenerationError(locale, 'errorSuggestCheckpointInvalid')
  const row = value as Record<string, any>
  const keys = [
    'version', 'kind', 'portable', 'projectId', 'worldId', 'workId', 'authorConcept',
    'workSnapshot', 'workHash', 'worldGroupsBaseline', 'worldGroupsBaselineHash',
    'worldGroupLinksBaseline', 'worldGroupLinksBaselineHash', 'storyCoreBaseline', 'storyCoreBaselineHash',
    'contextManifestHash', 'contextInputHash', 'storyContextInputHash', 'promptTemplateHash',
    'promptHash', 'modelOutputHash', 'worlds', 'worldsHash', 'candidateHash',
  ] as const
  assertExactKeys(row, keys, 'errorSuggestCandidateFields', locale)
  if (
    row.version !== 1
    || row.kind !== 'world-suggest-candidate'
    || row.portable !== false
    || ![row.projectId, row.worldId, row.workId].every(Number.isInteger)
    || typeof row.authorConcept !== 'string'
    || ![
      row.workHash, row.worldGroupsBaselineHash, row.worldGroupLinksBaselineHash, row.storyCoreBaselineHash,
      row.contextManifestHash, row.contextInputHash, row.storyContextInputHash, row.promptTemplateHash,
      row.promptHash, row.modelOutputHash, row.worldsHash, row.candidateHash,
    ].every(isHash)
  ) throw new WorldGenerationError(locale, 'errorSuggestCheckpointIncomplete')
  const worlds = parseWorldSuggestOutputStrictV1(JSON.stringify(row.worlds), locale)
  if (canonicalStringify(worlds) !== canonicalStringify(row.worlds)) throw new WorldGenerationError(locale, 'errorSuggestNotNormalized')
  if (await hashCanonicalValue(worlds) !== row.worldsHash) throw new WorldGenerationError(locale, 'errorSuggestValuesHash')
  if (await hashCanonicalValue(row.workSnapshot) !== row.workHash) throw new WorldGenerationError(locale, 'errorSuggestWorkHash')
  if (await hashCanonicalValue(row.worldGroupsBaseline) !== row.worldGroupsBaselineHash) throw new WorldGenerationError(locale, 'errorSuggestGroupsHash')
  if (await hashCanonicalValue(row.worldGroupLinksBaseline) !== row.worldGroupLinksBaselineHash) throw new WorldGenerationError(locale, 'errorSuggestLinksHash')
  if (await hashCanonicalValue(row.storyCoreBaseline) !== row.storyCoreBaselineHash) throw new WorldGenerationError(locale, 'errorSuggestStoryHash')
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new WorldGenerationError(locale, 'errorSuggestCandidateHash')
  return row as WorldSuggestCandidateV1
}

async function parseState(value: unknown, locale: LangCode): Promise<{
  candidate: WorldSuggestCandidateV1
  intent: WorldSuggestAdoptionIntentV1 | null
}> {
  if (value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).kind === 'world-suggest-adoption-intent') {
    const row = value as Record<string, any>
    assertExactKeys(row, [
      'version', 'kind', 'portable', 'candidate', 'selectedIndexes', 'formalItems', 'formalItemsHash', 'intentHash',
      ...(row.operationFingerprint !== undefined ? ['operationFingerprint'] : []),
    ], 'errorSuggestIntentFields', locale)
    if (
      row.version !== 1 || row.portable !== false || !isHash(row.formalItemsHash) || !isHash(row.intentHash)
      || row.operationFingerprint !== undefined && !isHash(row.operationFingerprint)
      || !Array.isArray(row.selectedIndexes) || row.selectedIndexes.some((index: unknown) => !Number.isInteger(index))
    ) throw new WorldGenerationError(locale, 'errorSuggestIntentInvalid')
    const candidate = await parseCandidate(row.candidate, locale)
    const selectedIndexes = [...row.selectedIndexes]
    if (
      selectedIndexes.length < 1
      || selectedIndexes.length > candidate.worlds.length
      || new Set(selectedIndexes).size !== selectedIndexes.length
      || selectedIndexes.some((index: number) => index < 0 || index >= candidate.worlds.length)
      || selectedIndexes.some((index: number, position: number) => position > 0 && selectedIndexes[position - 1] >= index)
    ) throw new WorldGenerationError(locale, 'errorSuggestIndicesInvalid')
    const formalItems = parseFormalItems(row.formalItems, locale)
    if (formalItems.length !== selectedIndexes.length || await hashCanonicalValue(formalItems) !== row.formalItemsHash) {
      throw new WorldGenerationError(locale, 'errorSuggestFormalHash')
    }
    for (let position = 0; position < selectedIndexes.length; position += 1) {
      const source = candidate.worlds[selectedIndexes[position]]
      const target = formalItems[position]
      if (canonicalStringify(source) !== canonicalStringify({
        name: target.name,
        type: target.type,
        description: target.description,
        entryCondition: target.entryCondition,
        powerRestriction: target.powerRestriction,
        plannedChapterCount: target.plannedChapterCount,
      })) throw new WorldGenerationError(locale, 'errorSuggestFormalMismatch')
    }
    const body = {
      version: 1 as const,
      kind: 'world-suggest-adoption-intent' as const,
      portable: false as const,
      candidate,
      selectedIndexes,
      formalItems,
      formalItemsHash: row.formalItemsHash,
      ...(row.operationFingerprint !== undefined && { operationFingerprint: row.operationFingerprint }),
    }
    if (await hashCanonicalValue(body) !== row.intentHash) throw new WorldGenerationError(locale, 'errorSuggestIntentHash')
    return { candidate, intent: row as WorldSuggestAdoptionIntentV1 }
  }
  return { candidate: await parseCandidate(value, locale), intent: null }
}

async function latestState(scope: WorkspaceScope, runId: number, locale: LangCode) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new WorldGenerationError(locale, 'errorSuggestCheckpointMissing')
  return parseState(checkpoint.resumePayload, locale)
}

function buildFormalItems(candidate: WorldSuggestCandidateV1, selectedIndexes: readonly number[]): WorldSuggestFormalItemV1[] {
  const nextOrder = candidate.worldGroupsBaseline.reduce((max, row) => Math.max(max, row.order), -1) + 1
  return selectedIndexes.map((index, position) => ({
    ...candidate.worlds[index],
    icon: '🌐' as const,
    color: null,
    order: nextOrder + position,
    exitCondition: null,
    takeawayRules: null,
  }))
}

async function currentEvidence(scope: WorkspaceScope, candidate: WorldSuggestCandidateV1, locale: LangCode, intent?: WorldSuggestAdoptionIntentV1 | null) {
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale), prepareWorkIntentLocale(locale)])
  const baseline = await readBaseline(scope, locale)
  const assembled = await assembleWorldSuggestContext(scope, baseline.work, candidate.authorConcept, locale)
  const storyOnly = await assembleWorldSuggestContext(scope, baseline.work, candidate.authorConcept, locale, ['storyCore'])
  const prompt = await promptEvidence(assembled.text, locale)
  const oldIds = new Set(candidate.worldGroupsBaseline.map(row => row.id))
  const oldRows = baseline.groups.filter(row => oldIds.has(row.id))
  const newRows = baseline.groups.filter(row => !oldIds.has(row.id))
  const expectedMatches = !!intent
    && canonicalStringify(oldRows) === canonicalStringify(candidate.worldGroupsBaseline)
    && newRows.length === intent.formalItems.length
    && intent.formalItems.every(item => {
      const row = newRows.find(candidateRow => candidateRow.name === item.name)
      return !!row && canonicalStringify(formalItemSnapshot(row as unknown as WorldGroup)) === canonicalStringify(item)
    })
  return {
    workFresh: canonicalStringify(baseline.work) === canonicalStringify(candidate.workSnapshot),
    groupsFresh: canonicalStringify(baseline.groups) === canonicalStringify(candidate.worldGroupsBaseline),
    linksFresh: canonicalStringify(baseline.links) === canonicalStringify(candidate.worldGroupLinksBaseline),
    storyFresh: canonicalStringify(baseline.storyCores) === canonicalStringify(candidate.storyCoreBaseline),
    inputFresh: await assemblyHash(assembled) === candidate.contextInputHash,
    storyContextFresh: await assemblyHash(storyOnly) === candidate.storyContextInputHash,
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
  candidate: WorldSuggestCandidateV1,
): Promise<AgentRunSnapshotV1> {
  const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
  const evidence = await currentEvidence(scope, candidate, locale)
  if (
    evidence.workFresh && evidence.groupsFresh && evidence.linksFresh && evidence.storyFresh
    && evidence.inputFresh && evidence.promptFresh && evidence.templateFresh
  ) return snapshot
  const reason = !evidence.workFresh
    ? 'world-suggest-work-input-changed'
    : !evidence.groupsFresh
      ? 'world-suggest-world-groups-changed'
      : !evidence.linksFresh
        ? 'world-suggest-links-changed'
        : !evidence.storyFresh
          ? 'world-suggest-story-core-changed'
          : 'world-suggest-context-or-prompt-changed'
  const next = await append(scope, snapshot, 'candidate.staled', {
    stepId: WORLD_SUGGEST_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    reason,
  })
  throw Object.assign(new WorldGenerationError(locale, 'errorSuggestStale'), { snapshot: next })
}

export async function readWorldSuggestSourceV1(scope: WorkspaceScope, locale: LangCode) {
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale), prepareWorkIntentLocale(locale)])
  const baseline = await readBaseline(scope, locale)
  return { title: baseline.work.title, worldCount: baseline.groups.length, enabled: baseline.work.multiWorldEnabled,
    revision: await hashCanonicalValue({ baseline, template: readWorldSuggestPromptTemplateSnapshotV1(locale) }) }
}

export async function readWorldSuggestRunV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
  if (snapshot.run.worldGroupId != null
    || !snapshot.contract.executionBindings?.some(binding => binding.stepId === WORLD_SUGGEST_STEP_ID_V1 && binding.skillId === 'world-origin.world-suggest')
    || !snapshot.contract.verificationPlan.some(plan => plan.verifier === WORLD_SUGGEST_VERIFIER_SET_V1)) {
    throw new WorldGenerationError(locale, 'errorRunTypeOrScope')
  }
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  const state = checkpoint ? await parseState(checkpoint.resumePayload, locale) : null
  if (state) assertCandidateTarget(scope, snapshot, state.candidate)
  return { snapshot, candidate: state?.candidate ?? null, intent: state?.intent ?? null }
}

export async function generateWorldSuggestCandidateV1(input: WorldGroupModelControlV1 & {
  scope: WorkspaceScope
  locale?: LangCode
  authorConcept: string
  aiConfig?: AIConfig
  runAI?: RunAI
  onDurableBoundary?: (boundary: WorldSuggestBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldSuggestCandidateV1 }> {
  const locale = input.locale ?? getLang()
  input = { ...input, scope: { ...input.scope }, locale }
  if (!input.runAI && !input.aiConfig) throw new WorldGenerationError(locale, 'errorSuggestMissingConfig')
  const authorConcept = input.authorConcept.trim()
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale), prepareWorkIntentLocale(locale)])
  const baseline = await readBaseline(input.scope, locale)
  let snapshot = await createAgentRunV1({ scope: input.scope, worldGroupId: null, contract: contract(input.scope, locale) })
  await input.onRunPrepared?.(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: WORLD_SUGGEST_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: WORLD_SUGGEST_STEP_ID_V1, attempt: 1 })

  const assembled = await assembleWorldSuggestContext(input.scope, baseline.work, authorConcept, locale)
  const storyOnly = await assembleWorldSuggestContext(input.scope, baseline.work, authorConcept, locale, ['storyCore'])
  const manifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id,
    stepId: WORLD_SUGGEST_STEP_ID_V1,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: null,
    declaredSourceKeys: [...WORLD_SUGGEST_CONTEXT_SOURCE_KEYS_V1],
    assembled,
    readerVersion: 'world-suggest-context-v1',
  })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: WORLD_SUGGEST_STEP_ID_V1,
    attempt: 1,
    manifestHash: manifest.manifestHash,
  })
  const prompt = await promptEvidence(assembled.text, locale)
  snapshot = await append(input.scope, snapshot, 'model.requested', {
    stepId: WORLD_SUGGEST_STEP_ID_V1,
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
        'world-group.suggest', prompt.messages, transport))
  } catch (error) {
    if (input.beforeModelDispatch && (!transport.requestLifecycle || transport.requestLifecycle.phase === 'pre-dispatch')) {
      await append(input.scope, snapshot, 'run.cancelled', { reason: 'world-suggest-model-not-dispatched' })
    } else {
      await pauseUnsafeRun(input.scope, snapshot, 'world-suggest-model-outcome-unknown')
    }
    throw error
  }
  snapshot = (await recordAgentRunArtifactV1({
    scope: input.scope, runId: snapshot.run.id, stepId: WORLD_SUGGEST_STEP_ID_V1, attempt: 1,
    artifactKind: 'raw-response', content: raw, expectedLastSequence: snapshot.projection.lastSequence,
  })).snapshot
  snapshot = await append(input.scope, snapshot, 'model.responded', {
    stepId: WORLD_SUGGEST_STEP_ID_V1,
    attempt: 1,
    outputHash: await hashCanonicalValue({ raw }),
  })
  try {
    await input.onDurableBoundary?.('model.responded', snapshot)
  } catch (error) {
    await pauseUnsafeRun(input.scope, snapshot, 'world-suggest-model-result-uncheckpointed')
    throw error
  }

  let worlds: SuggestedWorld[]
  try {
    worlds = parseWorldSuggestOutputStrictV1(raw, locale)
    const existingNames = new Set(baseline.groups.map(row => row.name.trim().toLocaleLowerCase()))
    const duplicate = worlds.find(world => existingNames.has(world.name.toLocaleLowerCase()))
    if (duplicate) throw new WorldGenerationError(locale, 'errorSuggestExistingName', { name: duplicate.name })
  } catch (error) {
    snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: WORLD_SUGGEST_STEP_ID_V1,
      attempt: 1,
      code: 'world-suggest-protocol-failed',
      retryable: false,
      category: 'protocol',
      action: 'fail',
    })
    await append(input.scope, snapshot, 'run.failed', { code: 'world-suggest-protocol-failed', retryable: false })
    throw error
  }

  const body = {
    version: 1 as const,
    kind: 'world-suggest-candidate' as const,
    portable: false as const,
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    authorConcept,
    workSnapshot: baseline.work,
    workHash: await hashCanonicalValue(baseline.work),
    worldGroupsBaseline: baseline.groups,
    worldGroupsBaselineHash: await hashCanonicalValue(baseline.groups),
    worldGroupLinksBaseline: baseline.links,
    worldGroupLinksBaselineHash: await hashCanonicalValue(baseline.links),
    storyCoreBaseline: baseline.storyCores,
    storyCoreBaselineHash: await hashCanonicalValue(baseline.storyCores),
    contextManifestHash: manifest.manifestHash,
    contextInputHash: await assemblyHash(assembled),
    storyContextInputHash: await assemblyHash(storyOnly),
    promptTemplateHash: prompt.promptTemplateHash,
    promptHash: prompt.promptHash,
    modelOutputHash: await hashCanonicalValue({ raw }),
    worlds,
    worldsHash: await hashCanonicalValue(worlds),
  }
  const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot)
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: WORLD_SUGGEST_STEP_ID_V1,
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
  candidate: WorldSuggestCandidateV1,
  assertCommitAuthority?: WorldGroupDecisionAuthorityV1['assertCommitAuthority'],
): Promise<AgentRunSnapshotV1> {
  const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
  const step = snapshot.projection.steps[WORLD_SUGGEST_STEP_ID_V1]
  if (step?.candidateHash) return snapshot
  if (step?.status !== 'running') throw new WorldGenerationError(locale, 'errorSuggestRepairEvent')
  return append(scope, snapshot, 'candidate.persisted', {
    stepId: WORLD_SUGGEST_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  }, assertCommitAuthority)
}

export async function readPendingWorldSuggestCandidateV1(input: {
  scope: WorkspaceScope
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldSuggestCandidateV1 } | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['awaiting_confirmation', 'running', 'verifying'].includes(row.status)
      && (row.worldGroupId ?? null) === null
      && isWorldSuggestContract(row.contractJson)
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(input.scope, row.id)
      const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
      const { candidate, intent } = await latestState(input.scope, row.id, locale)
      assertCandidateTarget(input.scope, snapshot, candidate)
      snapshot = await repairCandidateEventIfNeeded(input.scope, snapshot, candidate)
      if (snapshot.projection.state === 'awaiting_confirmation' && !intent) return { snapshot, candidate }
    } catch {
      // Damaged or unrelated local run is not surfaced as a usable candidate.
    }
  }
  return null
}

export async function readRecoverableWorldSuggestRunV1(input: {
  scope: WorkspaceScope
}): Promise<{
  snapshot: AgentRunSnapshotV1
  safeToResume: boolean
  candidate?: WorldSuggestCandidateV1
  adoptionPending?: boolean
  selectedIndexes?: number[]
} | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(row.status)
      && (row.worldGroupId ?? null) === null
      && isWorldSuggestContract(row.contractJson)
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
    try {
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, row.id)
      if (checkpoint) {
        const state = await parseState(checkpoint.resumePayload, locale)
        assertCandidateTarget(input.scope, snapshot, state.candidate)
        return {
          snapshot,
          safeToResume: true,
          candidate: state.candidate,
          adoptionPending: state.intent != null,
          selectedIndexes: state.intent?.selectedIndexes,
        }
      }
    } catch {
      // Conservative unsafe result below.
    }
    return { snapshot, safeToResume: false }
  }
  return null
}

export async function recoverWorldSuggestCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  authority: WorldGroupDecisionAuthorityV1
}) {
  const run = await readWorldSuggestRunV1(input.scope, input.runId)
  await assertWorldGroupDecisionV1(run.snapshot, WORLD_SUGGEST_STEP_ID_V1, input.authority)
  if (!run.candidate || run.intent || run.snapshot.projection.steps[WORLD_SUGGEST_STEP_ID_V1]?.candidateHash) {
    throw new WorldGenerationError(readWorldInstructionLocaleV1(run.snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest'), 'errorReviewRecoveryUnavailable')
  }
  return repairCandidateEventIfNeeded(input.scope, run.snapshot, run.candidate, input.authority.assertCommitAuthority)
}

async function writeFormalItems(
  scope: WorkspaceScope,
  intent: WorldSuggestAdoptionIntentV1,
  locale: LangCode,
  snapshot: AgentRunSnapshotV1,
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>,
): Promise<void> {
  await db.transaction(
    'rw',
    scopeTransactionTables(db.agentRuns, db.worldGroups, db.worldGroupLinks, db.storyCores),
    async transaction => {
      if (assertCommitAuthority) await assertCommitAuthority(transaction)
      await assertWorldGroupRunWritingV1(transaction, snapshot)
      const baseline = await readBaseline(scope, locale)
      if (
        canonicalStringify(baseline.work) !== canonicalStringify(intent.candidate.workSnapshot)
        || canonicalStringify(baseline.groups) !== canonicalStringify(intent.candidate.worldGroupsBaseline)
        || canonicalStringify(baseline.links) !== canonicalStringify(intent.candidate.worldGroupLinksBaseline)
        || canonicalStringify(baseline.storyCores) !== canonicalStringify(intent.candidate.storyCoreBaseline)
      ) throw new WorldGenerationError(locale, 'errorSuggestCAS')
      const result = await adopt({
        projectId: scope.projectId,
        scope,
        target: 'worldGroups',
        mode: 'add-many',
        data: intent.formalItems.map(item => ({
          name: item.name,
          type: item.type,
          description: item.description,
          icon: item.icon,
          order: item.order,
          entryCondition: item.entryCondition,
          powerRestriction: item.powerRestriction,
          plannedChapterCount: item.plannedChapterCount,
        })),
      })
      const expectedFields = ['name', 'type', 'description', 'icon', 'order', 'entryCondition', 'powerRestriction', 'plannedChapterCount']
      if (
        result.written.length !== intent.formalItems.length
        || result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length
        || result.written.some(written => !expectedFields.every(field => written.fields.includes(field)))
      ) throw new WorldGenerationError(locale, 'errorSuggestAdoptionRejected', undefined, { originalDiagnostic: result.skipped[0]?.reason, useOriginalChineseMessage: true })
      if (assertCommitAuthority) await assertCommitAuthority(transaction)
    },
  )
}

export async function adoptWorldSuggestCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  selectedIndexes?: readonly number[]
  authority?: WorldGroupDecisionAuthorityV1
  onDurableBoundary?: (boundary: WorldSuggestBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: WorldSuggestCandidateV1; receiptHash: string }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  await assertWorldGroupDecisionV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, input.authority)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
  const state = await latestState(input.scope, input.runId, locale)
  const candidate = state.candidate
  let intent = state.intent
  assertCandidateTarget(input.scope, snapshot, candidate)

  let evidence = await currentEvidence(input.scope, candidate, locale, intent)
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    if (!evidence.expectedMatches || !evidence.workFresh || !evidence.linksFresh || !evidence.storyFresh || !evidence.storyContextFresh || !evidence.templateFresh) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope,
        runId: snapshot.run.id,
        reason: 'world-suggest-terminal-evidence-stale',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: WORLD_SUGGEST_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'world-suggest-terminal-evidence-stale',
      }, input.authority?.assertCommitAuthority)
      throw new WorldGenerationError(locale, 'errorSuggestReceiptStale')
    }
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  }

  if (snapshot.projection.state === 'awaiting_confirmation') {
    snapshot = await assertFreshBeforeWrite(input.scope, snapshot, candidate)
    if (!intent) {
      const selectedIndexes = [...(input.selectedIndexes ?? [])].sort((left, right) => left - right)
      if (
        selectedIndexes.length < 1
        || selectedIndexes.length > candidate.worlds.length
        || new Set(selectedIndexes).size !== selectedIndexes.length
        || selectedIndexes.some(index => !Number.isInteger(index) || index < 0 || index >= candidate.worlds.length)
      ) throw new WorldGenerationError(locale, 'errorSuggestSelectionRequired')
      const formalItems = buildFormalItems(candidate, selectedIndexes)
      const formalItemsHash = await hashCanonicalValue(formalItems)
      const body = {
        version: 1 as const,
        kind: 'world-suggest-adoption-intent' as const,
        portable: false as const,
        candidate,
        selectedIndexes,
        formalItems,
        formalItemsHash,
        ...(input.authority?.operationFingerprint && { operationFingerprint: input.authority.operationFingerprint }),
      }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent,
        expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: input.authority?.assertCommitAuthority })
      snapshot = saved.snapshot
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: WORLD_SUGGEST_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: WORLD_SUGGEST_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: intent.intentHash,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (snapshot.projection.steps[WORLD_SUGGEST_STEP_ID_V1]?.confirmation !== 'adopt' || !intent) {
    throw new WorldGenerationError(locale, 'errorSuggestResumeInvalid')
  }

  let adoptionHash = snapshot.projection.steps[WORLD_SUGGEST_STEP_ID_V1]?.adoptionHash
  if (!adoptionHash) {
    evidence = await currentEvidence(input.scope, candidate, locale, intent)
    if (!evidence.expectedMatches) {
      snapshot = await assertFreshBeforeWrite(input.scope, snapshot, candidate)
      await writeFormalItems(input.scope, intent, locale, snapshot, input.authority?.assertCommitAuthority)
      evidence = await currentEvidence(input.scope, candidate, locale, intent)
    }
    if (!evidence.expectedMatches) {
      await pauseUnsafeRun(input.scope, snapshot, 'world-suggest-formal-state-diverged')
      throw new WorldGenerationError(locale, 'errorSuggestDiverged')
    }
    await input.onDurableBoundary?.('formal.written', snapshot)
    adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, formalItemsHash: intent.formalItemsHash })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: WORLD_SUGGEST_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }

  evidence = await currentEvidence(input.scope, candidate, locale, intent)
  if (!evidence.expectedMatches || !evidence.workFresh || !evidence.linksFresh || !evidence.storyFresh || !evidence.storyContextFresh || !evidence.templateFresh) {
    await pauseUnsafeRun(input.scope, snapshot, 'world-suggest-terminal-evidence-stale')
    throw new WorldGenerationError(locale, 'errorSuggestPostState')
  }
  if (snapshot.projection.steps[WORLD_SUGGEST_STEP_ID_V1]?.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: WORLD_SUGGEST_STEP_ID_V1,
      attempt: 1,
      outputHash: adoptionHash,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: WORLD_SUGGEST_VERIFIER_SET_V1,
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  const postStateHash = await hashCanonicalValue({
    formalItemsHash: intent.formalItemsHash,
    workHash: candidate.workHash,
    worldGroupLinksBaselineHash: candidate.worldGroupLinksBaselineHash,
    storyCoreBaselineHash: candidate.storyCoreBaselineHash,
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
    verifierSetVersion: WORLD_SUGGEST_VERIFIER_SET_V1,
    criteria: [
      { id: 'world-suggest.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'world-suggest.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'world-suggest.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, input.authority?.assertCommitAuthority)
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function rejectWorldSuggestCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  authority?: WorldGroupDecisionAuthorityV1
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  await assertWorldGroupDecisionV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, input.authority)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
  const { candidate, intent } = await latestState(input.scope, input.runId, locale)
  assertCandidateTarget(input.scope, snapshot, candidate)
  if (snapshot.projection.state !== 'awaiting_confirmation' || intent) throw new WorldGenerationError(locale, 'errorSuggestNotAwaiting')
  snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
    stepId: WORLD_SUGGEST_STEP_ID_V1,
    candidateHash: candidate.candidateHash,
    decision: 'reject',
  }, input.authority?.assertCommitAuthority)
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-rejected-world-suggest',
    operationFingerprint: input.authority?.operationFingerprint }, input.authority?.assertCommitAuthority)
}

export async function abandonWorldSuggestRunV1(input: {
  scope: WorkspaceScope
  runId: number
  authority?: WorldGroupDecisionAuthorityV1
}): Promise<AgentRunSnapshotV1> {
  const { snapshot } = await readWorldSuggestRunV1(input.scope, input.runId)
  const locale = readWorldInstructionLocaleV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, 'world-origin.world-suggest')
  await assertWorldGroupDecisionV1(snapshot, WORLD_SUGGEST_STEP_ID_V1, input.authority)
  if (!['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(snapshot.projection.state)) {
    throw new WorldGenerationError(locale, 'errorSuggestNotAbandonable')
  }
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-abandoned-world-suggest',
    operationFingerprint: input.authority?.operationFingerprint }, input.authority?.assertCommitAuthority)
}
