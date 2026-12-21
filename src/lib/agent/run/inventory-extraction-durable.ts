import { getLang, type LangCode } from '../../../i18n'
import { isLangCode } from '../../../i18n/catalog'
import { prepareBuiltinPromptLocale } from '../../../i18n/builtin-prompts'
import { projectCopyTranslator } from '../../../i18n/project-copy'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../finite-budget'
import { db } from '../../db/schema'
import { chat, resolveRequestConfig, type ChatResult } from '../../ai/client'
import { modelDispatchWasCancelledV1, ModelDispatchGuardRejectedV1 } from '../../ai/codex-transport'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'
import {
  buildInventoryExtractPromptFromContext,
  parseInventoryEvents,
  readInventoryExtractPromptTemplateSnapshotV1,
  type ExtractedItemEvent,
} from '../../ai/adapters/inventory-extract-adapter'
import { splitExtractionText, uniqueBy } from '../../ai/structured-extraction'
import type { AIConfig, Chapter, ChatMessage, OutlineNode, WorkspaceScope } from '../../types'
import { assembleContext } from '../../registry/assemble-context'
import { adoptionTransactionTablesV1, replaceAdoptedCollection } from '../../registry/adopt'
import { readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { selectInventoryExtractionChapters, type InventoryExtractionMode } from '../../inventory/extraction-range'
import { getAgentSkillV1 } from '../skill-registry'
import { createAgentSkillExecutionBindingV1 } from '../execution-binding'
import {
  appendAgentRunEventV1,
  createAgentRunV1,
  readAgentRunV1,
  staleAgentRunVerificationV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { createContextManifestFromAssemblyV1 } from './context-manifest'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1, type VerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createVerificationReceiptV1 } from './verification-receipt'
import {
  acceptExtractionReceiptV1, ExtractionEvidenceStaleError, hashExtractionValueV1 as hashCanonicalValue,
  withExtractionSourceTransactionV1,
} from './extraction-adoption'

export const INVENTORY_EXTRACTION_STEP_ID_V1 = 'prose:inventory-extraction' as const
export const INVENTORY_EXTRACTION_VERIFIER_SET_V1 = 'inventory-extraction-terminal-v1' as const
const MAX_MODEL_CALLS = 64
const MAX_CANDIDATES = 500

type RunAI = (messages: ChatMessage[], callIndex: number) => Promise<string>
type InventoryDispatchAuthority = { sourceHash: string; assertDispatch: (actual: AIConfig) => Promise<void> }
type InventoryDecisionAuthority = { candidateHash: string; lastSequence: number; assertCommitAuthority: () => Promise<void> }

export interface InventoryExtractionRequestV1 {
  mode: InventoryExtractionMode
  startOrdinal?: number
  endOrdinal?: number
}

interface StableInventoryExtractionRequestV1 {
  mode: InventoryExtractionMode
  startOrdinal: number | null
  endOrdinal: number | null
}

function requestInput(request: StableInventoryExtractionRequestV1): InventoryExtractionRequestV1 {
  return {
    mode: request.mode,
    startOrdinal: request.startOrdinal ?? undefined,
    endOrdinal: request.endOrdinal ?? undefined,
  }
}

interface StableCharacterV1 {
  id: number
  name: string
}

interface StableInventoryRowV1 {
  id: number
  itemName: string
  heldByName: string
  characterId: number | null
  action: 'gain' | 'consume'
  quantity: number
  chapterId: number | null
  chapterTitle: string
  note: string
  createdAt: number
}

interface InventoryExtractionChunkV1 {
  callIndex: number
  chapterId: number
  chapterTitle: string
  chapterOrder: number
  chunkIndex: number
  chunkCount: number
  chunkHash: string
  contextManifestHash: string
}

interface InventoryExtractionPlanV1 {
  version: 1
  kind: 'inventory-extraction-plan'
  portable: false
  projectId: number
  workId: number
  request: StableInventoryExtractionRequestV1
  instructionLocale?: LangCode
  promptTemplateHash: string
  inventoryContextManifestHash: string
  inventoryContextHash: string
  characterContextManifestHash: string
  characterContextHash: string
  characters: StableCharacterV1[]
  charactersHash: string
  originalInventory: StableInventoryRowV1[]
  originalInventoryHash: string
  chapterSourceHash: string
  targetChapterIds: number[]
  chunks: InventoryExtractionChunkV1[]
  planHash: string
}

interface InventoryExtractionCallEvidenceV1 {
  callIndex: number
  promptInputHash: string
  outputHash: string
  discoveredHash: string
}

export interface InventoryExtractionCandidateItemV1 extends ExtractedItemEvent {
  chapterId: number
  chapterTitle: string
}

interface InventoryExtractionProgressV1 {
  version: 1
  kind: 'inventory-extraction-progress'
  portable: false
  plan: InventoryExtractionPlanV1
  nextCallIndex: number
  found: InventoryExtractionCandidateItemV1[]
  calls: InventoryExtractionCallEvidenceV1[]
  progressHash: string
}

export interface InventoryExtractionCandidateV1 {
  version: 1
  kind: 'inventory-extraction-candidate'
  portable: false
  plan: InventoryExtractionPlanV1
  calls: InventoryExtractionCallEvidenceV1[]
  events: InventoryExtractionCandidateItemV1[]
  candidateHash: string
}

interface InventoryFormalRowV1 {
  itemName: string
  heldByName: string
  characterId: number | null
  action: 'gain' | 'consume'
  quantity: number
  chapterId: number
  chapterTitle: string
  note: string
}

interface InventoryFormalChapterV1 {
  chapterId: number
  rows: InventoryFormalRowV1[]
  rowsHash: string
}

interface InventoryExtractionAdoptionProgressV1 {
  version: 1
  kind: 'inventory-extraction-adoption-progress'
  portable: false
  candidate: InventoryExtractionCandidateV1
  selectedIndexes: number[]
  formalChapters: InventoryFormalChapterV1[]
  nextChapterIndex: number
  appliedChapterHashes: string[]
  intentHash: string
  progressHash: string
}

export type InventoryExtractionBoundaryV1 =
  | 'plan.checkpoint'
  | 'chunk.checkpoint'
  | 'candidate.persisted'
  | 'candidate.checkpoint'

export type InventoryExtractionAdoptionBoundaryV1 =
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.chapter'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

interface PreparedInventorySourcesV1 {
  locale: LangCode
  promptTemplateHash: string
  inventoryContext: Awaited<ReturnType<typeof assembleContext>>
  inventoryContextHash: string
  characterContext: Awaited<ReturnType<typeof assembleContext>>
  characterContextHash: string
  characters: StableCharacterV1[]
  charactersHash: string
  originalInventory: StableInventoryRowV1[]
  originalInventoryHash: string
  chapterSourceHash: string
  targetChapterIds: number[]
  chapters: Array<{
    chapter: Chapter & { id: number }
    assembled: Awaited<ReturnType<typeof assembleContext>>
    chunks: string[]
  }>
  callCount: number
}

function normalizeRequest(request: InventoryExtractionRequestV1): StableInventoryExtractionRequestV1 {
  if (request.mode !== 'all' && request.mode !== 'range') throw new SfProjectCopyError("/source_1ea770b0ff9689416a9af62c", '物品提取范围无效。')
  const normalized = {
    mode: request.mode,
    startOrdinal: request.startOrdinal ?? null,
    endOrdinal: request.endOrdinal ?? null,
  }
  if (
    request.mode === 'range'
    && (!Number.isInteger(normalized.startOrdinal) || !Number.isInteger(normalized.endOrdinal))
  ) throw new SfProjectCopyError("/source_1ea770b0ff9689416a9af62c", '物品提取范围无效。')
  return normalized
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function assertExactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key))) {
    throw ((sfErrorP012) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP012}字段不在允许闭集。`, {p0: sfErrorP012}))(sfCopyParameter(label))
  }
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function stableCharacter(row: Record<string, any>): StableCharacterV1 {
  return { id: row.id, name: String(row.name ?? '').trim() }
}

function stableCharacters(rows: Record<string, any>[]): StableCharacterV1[] {
  return rows.filter(row => Number.isInteger(row.id) && String(row.name ?? '').trim())
    .map(stableCharacter)
    .sort((left, right) => left.id - right.id)
}

function uniqueCharacterIdByName(characters: StableCharacterV1[], name: string): number | null {
  const matches = characters.filter(character => character.name === name)
  return matches.length === 1 ? matches[0].id : null
}

function stableInventoryRow(row: Record<string, any>): StableInventoryRowV1 {
  return {
    id: row.id,
    itemName: String(row.itemName ?? ''),
    heldByName: String(row.heldByName ?? ''),
    characterId: row.characterId ?? null,
    action: row.action,
    quantity: Number(row.quantity),
    chapterId: row.chapterId ?? null,
    chapterTitle: String(row.chapterTitle ?? ''),
    note: String(row.note ?? ''),
    createdAt: Number(row.createdAt ?? 0),
  }
}

function stableInventory(rows: Record<string, any>[]): StableInventoryRowV1[] {
  return rows.map(stableInventoryRow).sort((left, right) => left.id - right.id)
}

function candidateKey(item: InventoryExtractionCandidateItemV1): string {
  return JSON.stringify([
    item.chapterId,
    item.itemName.trim().toLocaleLowerCase(),
    item.heldByName.trim(),
    item.action,
    item.quantity,
    item.note.trim(),
  ])
}

function stableFormalRow(row: Record<string, any>): InventoryFormalRowV1 {
  return {
    itemName: String(row.itemName ?? ''),
    heldByName: String(row.heldByName ?? ''),
    characterId: row.characterId ?? null,
    action: row.action,
    quantity: Number(row.quantity),
    chapterId: Number(row.chapterId),
    chapterTitle: String(row.chapterTitle ?? ''),
    note: String(row.note ?? ''),
  }
}

function sortFormalRows(rows: InventoryFormalRowV1[]): InventoryFormalRowV1[] {
  return [...rows].sort((left, right) => formalRowKey(left).localeCompare(formalRowKey(right)))
}

function formalRowKey(row: InventoryFormalRowV1): string {
  return JSON.stringify([
    row.itemName, row.heldByName, row.characterId, row.action, row.quantity,
    row.chapterId, row.chapterTitle, row.note,
  ])
}

function stableInventoryRowKey(row: StableInventoryRowV1): string {
  return JSON.stringify([
    row.id, row.itemName, row.heldByName, row.characterId, row.action,
    row.quantity, row.chapterId, row.chapterTitle, row.note, row.createdAt,
  ])
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: any,
  assertCommitAuthority?: () => Promise<void>,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope, runId: snapshot.run.id, type, payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    ...(assertCommitAuthority && { assertCommitAuthority }),
  } as any)
}

async function hashAssembly(assembled: Awaited<ReturnType<typeof assembleContext>>): Promise<string> {
  return hashCanonicalValue({
    included: assembled.included,
    omitted: assembled.omitted,
    trimmed: assembled.trimmed,
    segments: assembled.segments.map(segment => ({ label: segment.label, content: segment.content })),
  })
}

async function prepareSources(
  scope: WorkspaceScope,
  request: InventoryExtractionRequestV1,
  locale: LangCode,
): Promise<PreparedInventorySourcesV1> {
  await prepareBuiltinPromptLocale(locale)
  const stableRequest = normalizeRequest(request)
  const [chapterRows, outlineRows, characterRows, inventoryRows, inventoryContext, characterContext] = await Promise.all([
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<any>(scope, 'characters', { owner: 'world' }),
    readOwnedRows<any>(scope, 'itemLedger', { owner: 'work' }),
    assembleContext({ projectId: scope.projectId, scope, locale, sourceKeys: ['itemLedger'], inputBudgetMaxTokens: 100_000 }),
    assembleContext({ projectId: scope.projectId, scope, locale, sourceKeys: ['characters'], inputBudgetMaxTokens: 100_000 }),
  ])
  const selected = selectInventoryExtractionChapters({
    locale,
    chapters: chapterRows,
    outlineNodes: outlineRows,
    mode: stableRequest.mode,
    startOrdinal: stableRequest.startOrdinal ?? undefined,
    endOrdinal: stableRequest.endOrdinal ?? undefined,
  })
  if (selected.error) throw new ExtractionEvidenceStaleError(selected.error)
  const chapters: PreparedInventorySourcesV1['chapters'] = []
  for (const chapter of selected.chapters) {
    if (chapter.id == null) continue
    const assembled = await assembleContext({
      projectId: scope.projectId, scope, locale, chapterId: chapter.id,
      sourceKeys: ['chapterContent'], inputBudgetMaxTokens: 100_000,
    })
    if (!assembled.included.includes('chapterContent')) continue
    const chunks = splitExtractionText(assembled.text)
    if (chunks.length) chapters.push({ chapter: chapter as Chapter & { id: number }, assembled, chunks })
  }
  const callCount = chapters.reduce((sum, entry) => sum + entry.chunks.length, 0)
  if (!callCount) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_e86e53b1c3aeb0769677fa02', '所选章节没有可提取的正文。'))
  if (callCount > MAX_MODEL_CALLS) {
    throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_b20e054c45a9b3c926744a71', `当前范围需要 ${callCount} 个物品提取分块，超过单次上限 ${MAX_MODEL_CALLS}。`, { p0: callCount, p1: MAX_MODEL_CALLS }))
  }
  const characters = stableCharacters(characterRows)
  const originalInventory = stableInventory(inventoryRows)
  const targetChapterIds = chapters.map(entry => entry.chapter.id)
  const promptTemplateHash = await hashCanonicalValue(readInventoryExtractPromptTemplateSnapshotV1(locale))
  const chapterSourceHash = await hashCanonicalValue(await Promise.all(chapters.map(async entry => ({
    chapterId: entry.chapter.id,
    title: entry.chapter.title,
    order: entry.chapter.order,
    contentHash: await hashCanonicalValue(entry.assembled.text),
    chunkHashes: await Promise.all(entry.chunks.map(chunk => hashCanonicalValue(chunk))),
  }))))
  return {
    locale,
    promptTemplateHash,
    inventoryContext,
    inventoryContextHash: await hashAssembly(inventoryContext),
    characterContext,
    characterContextHash: await hashAssembly(characterContext),
    characters,
    charactersHash: await hashCanonicalValue(characters),
    originalInventory,
    originalInventoryHash: await hashCanonicalValue(originalInventory),
    chapterSourceHash,
    targetChapterIds,
    chapters,
    callCount,
  }
}

function inventorySourceHash(request: StableInventoryExtractionRequestV1, source: Pick<PreparedInventorySourcesV1,
  'promptTemplateHash' | 'inventoryContextHash' | 'characterContextHash' | 'charactersHash' | 'originalInventoryHash' | 'chapterSourceHash' | 'targetChapterIds' | 'callCount'>) {
  const { promptTemplateHash, inventoryContextHash, characterContextHash, charactersHash, originalInventoryHash, chapterSourceHash, targetChapterIds, callCount } = source
  return hashCanonicalValue({ request, promptTemplateHash, inventoryContextHash, characterContextHash,
    charactersHash, originalInventoryHash, chapterSourceHash, targetChapterIds, callCount })
}

async function unfinishedInventoryRunIds(scope: WorkspaceScope) {
  const runs = await readOwnedRows<{ id?: number; status: string; contractJson: string }>(scope, 'agentRuns', { owner: 'work' })
  return runs.filter(row => ['running', 'awaiting_confirmation', 'paused', 'verifying'].includes(row.status)
    && row.contractJson?.includes('prose.inventory-extraction')).flatMap(row => row.id === undefined ? [] : [row.id])
}

export async function readInventoryExtractionSourceV1(scope: WorkspaceScope, input: InventoryExtractionRequestV1) {
  const request = normalizeRequest(input)
  const source = await prepareSources(scope, requestInput(request), getLang())
  return { request: requestInput(request), sourceHash: await inventorySourceHash(request, source), callCount: source.callCount,
    chapters: source.chapters.map(({ chapter }) => ({ id: chapter.id, title: chapter.title })), unfinishedRunIds: await unfinishedInventoryRunIds(scope) }
}

async function createPlan(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  request: InventoryExtractionRequestV1
  prepared: PreparedInventorySourcesV1
}): Promise<{ snapshot: AgentRunSnapshotV1; plan: InventoryExtractionPlanV1 }> {
  let snapshot = input.snapshot
  const inventoryManifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id, stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1,
    projectId: input.scope.projectId, worldGroupId: null,
    declaredSourceKeys: ['itemLedger'], assembled: input.prepared.inventoryContext,
    readerVersion: 'inventory-extraction-ledger-v1',
  })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1, manifestHash: inventoryManifest.manifestHash,
  })
  const characterManifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id, stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1,
    projectId: input.scope.projectId, worldGroupId: null,
    declaredSourceKeys: ['characters'], assembled: input.prepared.characterContext,
    readerVersion: 'inventory-extraction-characters-v1',
  })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1, manifestHash: characterManifest.manifestHash,
  })
  const chunks: InventoryExtractionChunkV1[] = []
  let callIndex = 0
  for (const entry of input.prepared.chapters) {
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id, stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1,
      projectId: input.scope.projectId, worldGroupId: null,
      declaredSourceKeys: ['chapterContent'], assembled: entry.assembled,
      boundary: { chapterId: entry.chapter.id }, readerVersion: 'inventory-extraction-chapter-v1',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1, manifestHash: manifest.manifestHash,
    })
    for (let chunkIndex = 0; chunkIndex < entry.chunks.length; chunkIndex++) {
      chunks.push({
        callIndex,
        chapterId: entry.chapter.id,
        chapterTitle: entry.chapter.title,
        chapterOrder: entry.chapter.order,
        chunkIndex,
        chunkCount: entry.chunks.length,
        chunkHash: await hashCanonicalValue(entry.chunks[chunkIndex]),
        contextManifestHash: manifest.manifestHash,
      })
      callIndex++
    }
  }
  const body = {
    version: 1 as const,
    kind: 'inventory-extraction-plan' as const,
    portable: false as const,
    projectId: input.scope.projectId,
    workId: input.scope.workId,
    request: normalizeRequest(input.request),
    instructionLocale: input.prepared.locale,
    promptTemplateHash: input.prepared.promptTemplateHash,
    inventoryContextManifestHash: inventoryManifest.manifestHash,
    inventoryContextHash: input.prepared.inventoryContextHash,
    characterContextManifestHash: characterManifest.manifestHash,
    characterContextHash: input.prepared.characterContextHash,
    characters: input.prepared.characters,
    charactersHash: input.prepared.charactersHash,
    originalInventory: input.prepared.originalInventory,
    originalInventoryHash: input.prepared.originalInventoryHash,
    chapterSourceHash: input.prepared.chapterSourceHash,
    targetChapterIds: input.prepared.targetChapterIds,
    chunks,
  }
  return { snapshot, plan: { ...body, planHash: await hashCanonicalValue(body) } }
}

function contract(scope: WorkspaceScope, maxModelCalls: number, locale: LangCode) {
  const skill = getAgentSkillV1('prose.inventory-extraction', 'prose')
  return {
    version: 1 as const,
    objective: projectCopyTranslator(locale).text('/source_67561fb641abecb0642b26ff'),
    workflowKind: 'long-running-resumable' as const,
    // Work-level inventory may span chapters from multiple world groups. The
    // exact selected chapter set is frozen and hashed in the durable plan.
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: {
      contextSourceKeys: ['chapterContent', 'itemLedger', 'characters'],
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table, fields: [...target.fields], mode: 'author-confirmed' as const,
      })),
    },
    executionBindings: [{ stepId: INVENTORY_EXTRACTION_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: {
      maxModelCalls, maxToolCalls: 0,
      maxInputTokens: maxModelCalls * 8_000,
      maxOutputTokens: maxModelCalls * 4_000,
      maxAttemptsPerStep: 1, maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'inventory.candidate', kind: 'output-present' as const, required: true },
      { id: 'inventory.author', kind: 'author-confirmed' as const, required: true },
      { id: 'inventory.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'inventory.terminal', kind: 'terminal' as const,
      verifier: INVENTORY_EXTRACTION_VERIFIER_SET_V1,
      criterionIds: ['inventory.candidate', 'inventory.author', 'inventory.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

async function parsePlan(value: unknown): Promise<InventoryExtractionPlanV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_2ac87fe153f6b99008113a37", '物品提取计划检查点无效。')
  const row = value as Record<string, any>
  assertExactKeys(row, [
    ...(isLangCode(row.instructionLocale) ? ['instructionLocale'] : []),
    'version', 'kind', 'portable', 'projectId', 'workId', 'request',
    'promptTemplateHash', 'inventoryContextManifestHash', 'inventoryContextHash',
    'characterContextManifestHash', 'characterContextHash', 'characters', 'charactersHash',
    'originalInventory', 'originalInventoryHash', 'chapterSourceHash',
    'targetChapterIds', 'chunks', 'planHash',
  ], new SfProjectCopyText("/source_5dba62efeece4a02a7f64172",'物品提取计划 '))
  if (
    row.version !== 1 || row.kind !== 'inventory-extraction-plan' || row.portable !== false
    || !Number.isInteger(row.projectId) || row.projectId <= 0
    || !Number.isInteger(row.workId) || row.workId <= 0
    || !isHash(row.promptTemplateHash)
    || !isHash(row.inventoryContextManifestHash) || !isHash(row.inventoryContextHash)
    || !isHash(row.characterContextManifestHash) || !isHash(row.characterContextHash)
    || !isHash(row.charactersHash) || !isHash(row.originalInventoryHash)
    || !isHash(row.chapterSourceHash) || !isHash(row.planHash)
    || !Array.isArray(row.characters) || !Array.isArray(row.originalInventory)
    || !Array.isArray(row.targetChapterIds) || !Array.isArray(row.chunks)
    || row.targetChapterIds.length < 1 || row.chunks.length < 1 || row.chunks.length > MAX_MODEL_CALLS
  ) throw new SfProjectCopyError("/source_079bc3cd5ea99ba18cbfd9c6", '物品提取计划检查点不完整。')
  if (!row.request || typeof row.request !== 'object' || Array.isArray(row.request)) {
    throw new SfProjectCopyError("/source_888006e145a22c3c07e084fc", '物品提取范围检查点无效。')
  }
  assertExactKeys(row.request, ['mode', 'startOrdinal', 'endOrdinal'], new SfProjectCopyText("/source_b827bd1682d31fa7cb36ec14",'物品提取范围 '))
  const request = normalizeRequest({
    mode: row.request.mode,
    startOrdinal: row.request.startOrdinal ?? undefined,
    endOrdinal: row.request.endOrdinal ?? undefined,
  })
  if (request.startOrdinal !== row.request.startOrdinal || request.endOrdinal !== row.request.endOrdinal) {
    throw new SfProjectCopyError("/source_a6da115e9c04ef0f146097fa", '物品提取范围检查点不规范。')
  }
  const characters = row.characters.map((value: unknown, index: number) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP011) => new SfProjectCopyError("/source_b47d07308fde101bfd9c2129", `角色基线 ${sfErrorP011} 无效。`, {p0: sfErrorP011}))(`${(index + 1)}`)
    const character = value as Record<string, unknown>
    assertExactKeys(character, ['id', 'name'], new SfProjectCopyText("/source_c57c27980e27e1eccc6ba839",'角色基线 '))
    if (!Number.isInteger(character.id) || (character.id as number) <= 0 || typeof character.name !== 'string' || !character.name.trim()) {
      throw ((sfErrorP010) => new SfProjectCopyError("/source_a90f936e0aeb8e6a141a4368", `角色基线 ${sfErrorP010} 不完整。`, {p0: sfErrorP010}))(`${(index + 1)}`)
    }
    return character as unknown as StableCharacterV1
  })
  if (new Set(characters.map(character => character.id)).size !== characters.length) throw new SfProjectCopyError("/source_88421bbc494be06251caa828", '角色基线 ID 重复。')
  const originalInventory = row.originalInventory.map((value: unknown, index: number) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP09) => new SfProjectCopyError("/source_dcc0a2658daccc48a4855777", `物品基线 ${sfErrorP09} 无效。`, {p0: sfErrorP09}))(`${(index + 1)}`)
    const item = value as Record<string, unknown>
    assertExactKeys(item, [
      'id', 'itemName', 'heldByName', 'characterId', 'action', 'quantity',
      'chapterId', 'chapterTitle', 'note', 'createdAt',
    ], new SfProjectCopyText("/source_947fe806d4ea4efb7bd0d080",'物品基线 '))
    if (
      !Number.isInteger(item.id) || (item.id as number) <= 0
      || typeof item.itemName !== 'string' || !item.itemName.trim()
      || typeof item.heldByName !== 'string' || !item.heldByName.trim()
      || (item.characterId !== null && !Number.isInteger(item.characterId))
      || (item.action !== 'gain' && item.action !== 'consume')
      || !Number.isInteger(item.quantity) || (item.quantity as number) <= 0
      || (item.chapterId !== null && !Number.isInteger(item.chapterId))
      || typeof item.chapterTitle !== 'string' || typeof item.note !== 'string'
      || !Number.isFinite(item.createdAt)
    ) throw ((sfErrorP08) => new SfProjectCopyError("/source_3b33afe11040b979fcf1b278", `物品基线 ${sfErrorP08} 不完整。`, {p0: sfErrorP08}))(`${(index + 1)}`)
    return item as unknown as StableInventoryRowV1
  })
  if (new Set(originalInventory.map(item => item.id)).size !== originalInventory.length) throw new SfProjectCopyError("/source_7265d4a5e876195403c64203", '物品基线 ID 重复。')
  const targetChapterIds = row.targetChapterIds.map((id: unknown) => {
    if (!Number.isInteger(id) || (id as number) <= 0) throw new SfProjectCopyError("/source_18493de046aa6c2003236378", '物品提取目标章节无效。')
    return id as number
  })
  if (new Set(targetChapterIds).size !== targetChapterIds.length) throw new SfProjectCopyError("/source_25679f7ecf88ebdedece79c4", '物品提取目标章节重复。')
  const chunks = row.chunks.map((value: unknown, index: number) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP07) => new SfProjectCopyError("/source_e829e86562bc593df9e50023", `物品提取分块 ${sfErrorP07} 无效。`, {p0: sfErrorP07}))(`${(index + 1)}`)
    const chunk = value as Record<string, unknown>
    assertExactKeys(chunk, [
      'callIndex', 'chapterId', 'chapterTitle', 'chapterOrder',
      'chunkIndex', 'chunkCount', 'chunkHash', 'contextManifestHash',
    ], new SfProjectCopyText("/source_888e52990c5d8f583790d0c6",'物品提取分块 '))
    if (
      chunk.callIndex !== index
      || !Number.isInteger(chunk.chapterId) || (chunk.chapterId as number) <= 0
      || typeof chunk.chapterTitle !== 'string'
      || !Number.isInteger(chunk.chapterOrder)
      || !Number.isInteger(chunk.chunkIndex) || (chunk.chunkIndex as number) < 0
      || !Number.isInteger(chunk.chunkCount) || (chunk.chunkCount as number) < 1
      || (chunk.chunkIndex as number) >= (chunk.chunkCount as number)
      || !isHash(chunk.chunkHash) || !isHash(chunk.contextManifestHash)
    ) throw ((sfErrorP06) => new SfProjectCopyError("/source_275b55515464731aecaeb2f0", `物品提取分块 ${sfErrorP06} 不完整。`, {p0: sfErrorP06}))(`${(index + 1)}`)
    return chunk as unknown as InventoryExtractionChunkV1
  })
  for (let cursor = 0; cursor < chunks.length;) {
    const first = chunks[cursor]
    const group = chunks.slice(cursor, cursor + first.chunkCount)
    if (
      group.length !== first.chunkCount
      || group.some((chunk, index) => (
        chunk.chapterId !== first.chapterId
        || chunk.chapterTitle !== first.chapterTitle
        || chunk.chapterOrder !== first.chapterOrder
        || chunk.contextManifestHash !== first.contextManifestHash
        || chunk.chunkCount !== first.chunkCount
        || chunk.chunkIndex !== index
      ))
    ) throw new SfProjectCopyError("/source_58c29bbf1113aee045aa0fe9", '物品提取章节分块序列无效。')
    cursor += first.chunkCount
  }
  const chunkChapterIds = [...new Set(chunks.map(chunk => chunk.chapterId))]
  if (!sameValue(chunkChapterIds, targetChapterIds)) throw new SfProjectCopyError("/source_253bd5e766bff14e406b8cdb", '物品提取目标章节与分块不一致。')
  if (await hashCanonicalValue(characters) !== row.charactersHash) throw new SfProjectCopyError("/source_6347319e6e42a58c9518411b", '角色基线 hash 不匹配。')
  if (await hashCanonicalValue(originalInventory) !== row.originalInventoryHash) throw new SfProjectCopyError("/source_8f980ff70d0f9d4da5761ff5", '物品基线 hash 不匹配。')
  const { planHash, ...body } = row
  if (await hashCanonicalValue(body) !== planHash) throw new SfProjectCopyError("/source_cdedbeab2aec31f746a8b04d", '物品提取计划 hash 不匹配。')
  return { ...row, request, characters, originalInventory, targetChapterIds, chunks } as InventoryExtractionPlanV1
}

function parseCandidateItems(value: unknown, plan: InventoryExtractionPlanV1): InventoryExtractionCandidateItemV1[] {
  if (!Array.isArray(value)) throw new SfProjectCopyError("/source_033a44db0860b156aa42300c", '物品候选集合无效。')
  const targetChapterIds = new Set(plan.targetChapterIds)
  return value.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw ((sfErrorP05) => new SfProjectCopyError("/source_b8d084f02007d25b3304b0a5", `物品候选 ${sfErrorP05} 无效。`, {p0: sfErrorP05}))(`${(index + 1)}`)
    const row = item as Record<string, unknown>
    assertExactKeys(row, ['itemName', 'heldByName', 'action', 'quantity', 'note', 'chapterId', 'chapterTitle'], new SfProjectCopyText("/source_ae25c5fbb5c75c899193135f",'物品候选 '))
    const parsed = parseInventoryEvents(JSON.stringify([{
      itemName: row.itemName,
      heldByName: row.heldByName,
      action: row.action,
      quantity: row.quantity,
      note: row.note,
    }]))[0]
    if (!Number.isInteger(row.chapterId) || !targetChapterIds.has(row.chapterId as number) || typeof row.chapterTitle !== 'string') {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_2ffaea2218016538af812242", `物品候选 ${sfErrorP04} 章节绑定无效。`, {p0: sfErrorP04}))(`${(index + 1)}`)
    }
    const planned = plan.chunks.find(chunk => chunk.chapterId === row.chapterId)
    if (!planned || planned.chapterTitle !== row.chapterTitle) throw ((sfErrorP03) => new SfProjectCopyError("/source_356085d540ee3813733dc3bb", `物品候选 ${sfErrorP03} 章节标题不匹配。`, {p0: sfErrorP03}))(`${(index + 1)}`)
    return { ...parsed, chapterId: row.chapterId as number, chapterTitle: row.chapterTitle }
  })
}

function parseCallEvidence(value: unknown, index: number): InventoryExtractionCallEvidenceV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_f903dcc0381f64f5a896c184", '物品提取调用证据无效。')
  const row = value as Record<string, unknown>
  assertExactKeys(row, ['callIndex', 'promptInputHash', 'outputHash', 'discoveredHash'], new SfProjectCopyText("/source_2545de16a5689cbe9f515989",'物品提取调用证据 '))
  if (row.callIndex !== index || !isHash(row.promptInputHash) || !isHash(row.outputHash) || !isHash(row.discoveredHash)) {
    throw new SfProjectCopyError("/source_4e7fe811851544878c8daa96", '物品提取调用证据不完整。')
  }
  return row as unknown as InventoryExtractionCallEvidenceV1
}

async function parseProgress(value: unknown): Promise<InventoryExtractionProgressV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_c3c2b978c52ccf5aec376135", '物品提取进度检查点无效。')
  const row = value as Record<string, any>
  assertExactKeys(row, ['version', 'kind', 'portable', 'plan', 'nextCallIndex', 'found', 'calls', 'progressHash'], new SfProjectCopyText("/source_f09949f787cbeaa5bd16372b",'物品提取进度 '))
  const plan = await parsePlan(row.plan)
  if (
    row.version !== 1 || row.kind !== 'inventory-extraction-progress' || row.portable !== false
    || !Number.isInteger(row.nextCallIndex) || row.nextCallIndex < 0 || row.nextCallIndex > plan.chunks.length
    || !Array.isArray(row.calls) || row.calls.length !== row.nextCallIndex || !isHash(row.progressHash)
  ) throw new SfProjectCopyError("/source_cb050f73e8294be119329f92", '物品提取进度检查点不完整。')
  const found = parseCandidateItems(row.found, plan)
  if (new Set(found.map(candidateKey)).size !== found.length || found.length > MAX_CANDIDATES) {
    throw new SfProjectCopyError("/source_c09d9dd8cd2d63c2bcd19060", '物品提取进度候选重复或超限。')
  }
  const calls = row.calls.map(parseCallEvidence)
  const { progressHash, ...body } = row
  if (await hashCanonicalValue(body) !== progressHash) throw new SfProjectCopyError("/source_c0a9cf8dd953890ae21e7f64", '物品提取进度 hash 不匹配。')
  return { ...row, plan, found, calls } as InventoryExtractionProgressV1
}

async function parseCandidate(value: unknown): Promise<InventoryExtractionCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_4c288928f52005d2a2c836fb", '物品提取候选检查点无效。')
  const row = value as Record<string, any>
  assertExactKeys(row, ['version', 'kind', 'portable', 'plan', 'calls', 'events', 'candidateHash'], new SfProjectCopyText("/source_bf6b36a78be0e3c6ed8a275b",'物品提取候选 '))
  const plan = await parsePlan(row.plan)
  if (
    row.version !== 1 || row.kind !== 'inventory-extraction-candidate' || row.portable !== false
    || !Array.isArray(row.calls) || row.calls.length !== plan.chunks.length || !isHash(row.candidateHash)
  ) throw new SfProjectCopyError("/source_8188ed7a5ea729050140f3df", '物品提取候选检查点不完整。')
  const calls = row.calls.map(parseCallEvidence)
  const events = parseCandidateItems(row.events, plan)
  if (new Set(events.map(candidateKey)).size !== events.length || events.length > MAX_CANDIDATES) {
    throw new SfProjectCopyError("/source_5684b68f95ae9c75e39c5eeb", '物品提取候选重复或超限。')
  }
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_9fe86f0e606a718cd95a4860", '物品提取候选 hash 不匹配。')
  return { ...row, plan, calls, events } as InventoryExtractionCandidateV1
}

async function candidateFromProgress(progress: InventoryExtractionProgressV1): Promise<InventoryExtractionCandidateV1> {
  if (progress.nextCallIndex !== progress.plan.chunks.length || progress.calls.length !== progress.plan.chunks.length) {
    throw new SfProjectCopyError("/source_0efae31d54c884d6dcba093c", '物品提取进度尚未完成，不能重建候选。')
  }
  const body = {
    version: 1 as const,
    kind: 'inventory-extraction-candidate' as const,
    portable: false as const,
    plan: progress.plan,
    calls: progress.calls,
    events: progress.found,
  }
  return { ...body, candidateHash: await hashCanonicalValue(body) }
}

function parseFormalRow(value: unknown, chapterId: number, candidate: InventoryExtractionCandidateV1): InventoryFormalRowV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_76244d9db4f5d9c86a9e9220", '物品正式行无效。')
  const row = value as Record<string, unknown>
  assertExactKeys(row, [
    'itemName', 'heldByName', 'characterId', 'action', 'quantity',
    'chapterId', 'chapterTitle', 'note',
  ], new SfProjectCopyText("/source_9ac7f5df1074f04162c13faf",'物品正式行 '))
  const parsed = parseInventoryEvents(JSON.stringify([{
    itemName: row.itemName,
    heldByName: row.heldByName,
    action: row.action,
    quantity: row.quantity,
    note: row.note,
  }]))[0]
  const expectedChapter = candidate.plan.chunks.find(chunk => chunk.chapterId === chapterId)
  if (
    row.chapterId !== chapterId || !expectedChapter || row.chapterTitle !== expectedChapter.chapterTitle
    || (row.characterId !== null && !Number.isInteger(row.characterId))
  ) throw new SfProjectCopyError("/source_5589c03bd33a618f3697946e", '物品正式行章节或角色绑定无效。')
  const expectedCharacterId = uniqueCharacterIdByName(candidate.plan.characters, parsed.heldByName)
  if (expectedCharacterId !== row.characterId) throw new SfProjectCopyError("/source_8cf42d81fa2e728b35104171", '物品正式行角色绑定不匹配。')
  return {
    itemName: parsed.itemName,
    heldByName: parsed.heldByName,
    characterId: row.characterId as number | null,
    action: parsed.action,
    quantity: parsed.quantity,
    chapterId,
    chapterTitle: row.chapterTitle as string,
    note: parsed.note,
  }
}

async function parseAdoptionProgress(value: unknown): Promise<InventoryExtractionAdoptionProgressV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_6667aee4f6ade843f72d93cb", '物品采纳进度无效。')
  const row = value as Record<string, any>
  assertExactKeys(row, [
    'version', 'kind', 'portable', 'candidate', 'selectedIndexes', 'formalChapters',
    'nextChapterIndex', 'appliedChapterHashes', 'intentHash', 'progressHash',
  ], new SfProjectCopyText("/source_c6672310649c87fb69e8d065",'物品采纳进度 '))
  const candidate = await parseCandidate(row.candidate)
  if (
    row.version !== 1 || row.kind !== 'inventory-extraction-adoption-progress' || row.portable !== false
    || !Array.isArray(row.selectedIndexes) || !Array.isArray(row.formalChapters)
    || !Number.isInteger(row.nextChapterIndex) || row.nextChapterIndex < 0
    || !Array.isArray(row.appliedChapterHashes)
    || !isHash(row.intentHash) || !isHash(row.progressHash)
  ) throw new SfProjectCopyError("/source_abf8128f9f66324d2c119a91", '物品采纳进度不完整。')
  const selectedIndexes = row.selectedIndexes.map((index: unknown, position: number) => {
    if (
      !Number.isInteger(index) || (index as number) < 0 || (index as number) >= candidate.events.length
      || (position > 0 && Number(row.selectedIndexes[position - 1]) >= (index as number))
    ) throw new SfProjectCopyError("/source_4264f5b12c9fb81231abba17", '物品采纳选择无效。')
    return index as number
  })
  const formalChapters = row.formalChapters.map((value: unknown, index: number) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_423409eaa64f174670a3ef29", '物品正式章节无效。')
    const chapter = value as Record<string, any>
    assertExactKeys(chapter, ['chapterId', 'rows', 'rowsHash'], new SfProjectCopyText("/source_5e54360783a67cc4a3c096e7",'物品正式章节 '))
    if (chapter.chapterId !== candidate.plan.targetChapterIds[index] || !Array.isArray(chapter.rows) || !isHash(chapter.rowsHash)) {
      throw new SfProjectCopyError("/source_e2f4dda4f410954ba8b74f85", '物品正式章节不完整。')
    }
    const rows = sortFormalRows(chapter.rows.map((item: unknown) => parseFormalRow(item, chapter.chapterId, candidate)))
    return { chapterId: chapter.chapterId, rows, rowsHash: chapter.rowsHash } as InventoryFormalChapterV1
  })
  if (
    formalChapters.length !== candidate.plan.targetChapterIds.length
    || row.nextChapterIndex > formalChapters.length
    || row.appliedChapterHashes.length !== row.nextChapterIndex
    || row.appliedChapterHashes.some((hash: unknown, index: number) => hash !== formalChapters[index].rowsHash)
  ) throw new SfProjectCopyError("/source_939f8271d2cbea688d74f5bf", '物品采纳章节进度无效。')
  for (const chapter of formalChapters) {
    if (await hashCanonicalValue(chapter.rows) !== chapter.rowsHash) throw new SfProjectCopyError("/source_0f41b2299bcdfce66adcc474", '物品正式章节 hash 不匹配。')
  }
  const expectedFormal = await buildFormalChapters(candidate, selectedIndexes)
  if (
    expectedFormal.length !== formalChapters.length
    || expectedFormal.some((chapter, index) => (
      chapter.chapterId !== formalChapters[index].chapterId
      || chapter.rowsHash !== formalChapters[index].rowsHash
      || chapter.rows.some((item, itemIndex) => formalRowKey(item) !== formalRowKey(formalChapters[index].rows[itemIndex]))
    ))
  ) throw new SfProjectCopyError("/source_e337115bb37921158892f29e", '物品正式章节与冻结选择不匹配。')
  const intentBody = { candidate, selectedIndexes, formalChapters }
  if (await hashCanonicalValue(intentBody) !== row.intentHash) throw new SfProjectCopyError("/source_463c415f45c29fe232364beb", '物品采纳意图 hash 不匹配。')
  const { progressHash, ...progressBody } = row
  if (await hashCanonicalValue(progressBody) !== progressHash) throw new SfProjectCopyError("/source_9ab48c1050988655c07e9dd6", '物品采纳进度 hash 不匹配。')
  return {
    ...row, candidate, selectedIndexes, formalChapters,
    appliedChapterHashes: [...row.appliedChapterHashes],
  } as InventoryExtractionAdoptionProgressV1
}

async function buildFormalChapters(
  candidate: InventoryExtractionCandidateV1,
  selectedIndexes: number[],
): Promise<InventoryFormalChapterV1[]> {
  return Promise.all(candidate.plan.targetChapterIds.map(async chapterId => {
    const rows = sortFormalRows(selectedIndexes
      .map(index => candidate.events[index])
      .filter(event => event.chapterId === chapterId)
      .map(event => ({
        itemName: event.itemName,
        heldByName: event.heldByName,
        characterId: uniqueCharacterIdByName(candidate.plan.characters, event.heldByName),
        action: event.action,
        quantity: event.quantity,
        chapterId: event.chapterId,
        chapterTitle: event.chapterTitle,
        note: event.note,
      })))
    return { chapterId, rows, rowsHash: await hashCanonicalValue(rows) }
  }))
}

async function parseInventoryCheckpoint(checkpoint: VerifiedAgentRunCheckpointV1): Promise<{
  progress: InventoryExtractionProgressV1 | null
  candidate: InventoryExtractionCandidateV1 | null
  adoption: InventoryExtractionAdoptionProgressV1 | null
}> {
  const value = checkpoint.resumePayload
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_74c895c3506cd061b2e8deb5", '物品提取检查点无效。')
  const kind = (value as Record<string, unknown>).kind
  if (kind === 'inventory-extraction-progress') {
    const progress = await parseProgress(value)
    const candidateHash = checkpoint.snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]?.candidateHash
    if (progress.nextCallIndex === progress.plan.chunks.length && candidateHash) {
      const candidate = await candidateFromProgress(progress)
      if (candidate.candidateHash !== candidateHash) throw new SfProjectCopyError("/source_0516b9d1d91081852be5d0ad", '物品候选事件与完整进度不匹配。')
      return { progress: null, candidate, adoption: null }
    }
    return { progress, candidate: null, adoption: null }
  }
  if (kind === 'inventory-extraction-candidate') {
    return { progress: null, candidate: await parseCandidate(value), adoption: null }
  }
  if (kind === 'inventory-extraction-adoption-progress') {
    const adoption = await parseAdoptionProgress(value)
    return { progress: null, candidate: adoption.candidate, adoption }
  }
  throw new SfProjectCopyError("/source_c234edf24b59a60a45d95315", '物品提取检查点类型无效。')
}

async function latestState(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_ebabd531d1397c54c9024af6", '物品提取运行缺少可验证检查点。')
  return parseInventoryCheckpoint(checkpoint)
}

function assertInventoryRun(snapshot: AgentRunSnapshotV1) {
  if (!snapshot.contract.executionBindings?.some(binding => binding.skillId === 'prose.inventory-extraction'
    && binding.stepId === INVENTORY_EXTRACTION_STEP_ID_V1)) throw new SfProjectCopyError('/source_64fb97e8ed6640931e7b7a60', '运行不属于原生物品提取。')
}

export async function readInventoryExtractionRunV1(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  const snapshot = checkpoint?.snapshot ?? await readAgentRunV1(scope, runId)
  assertInventoryRun(snapshot)
  const state = checkpoint ? await parseInventoryCheckpoint(checkpoint) : undefined
  const plan = state?.candidate?.plan ?? state?.progress?.plan
  if (plan && (plan.projectId !== scope.projectId || plan.workId !== scope.workId)) throw new SfProjectCopyError('/source_8089877ccba59f9a827d792b', '物品提取计划不属于当前作品。')
  return { snapshot, candidate: state?.candidate, selectedIndexes: state?.adoption?.selectedIndexes,
    request: plan ? requestInput(plan.request) : undefined, totalCalls: plan?.chunks.length,
    nextChapterIndex: state?.adoption?.nextChapterIndex, nextCallIndex: state?.progress?.nextCallIndex,
    sourceHash: plan ? await inventorySourceHash(plan.request, { ...plan, callCount: plan.chunks.length }) : undefined,
    canResume: Boolean(state?.progress && checkpoint && snapshot.projection.state === 'running' &&
      snapshot.projection.lastSequence === checkpoint.checkpoint.throughSequence + 1) }
}

async function verifyCurrentPlan(
  scope: WorkspaceScope,
  plan: InventoryExtractionPlanV1,
  options: { requireInventoryBaseline: boolean } = { requireInventoryBaseline: true },
): Promise<PreparedInventorySourcesV1> {
  if (plan.projectId !== scope.projectId || plan.workId !== scope.workId) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_c58dd26529d77088951dc1cc', '物品提取计划与当前 Work 不匹配。'))
  const current = await prepareSources(scope, requestInput(plan.request), plan.instructionLocale ?? 'zh-CN').catch(error => {
    if (error instanceof ExtractionEvidenceStaleError) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_51a95ff1e4282931c72a8b80', '正文、角色、物品基线或提示词模板已变化，请重新提取。'))
    throw error
  })
  if (
    current.promptTemplateHash !== plan.promptTemplateHash
    || current.characterContextHash !== plan.characterContextHash
    || current.charactersHash !== plan.charactersHash
    || current.chapterSourceHash !== plan.chapterSourceHash
    || current.callCount !== plan.chunks.length
    || !sameValue(current.targetChapterIds, plan.targetChapterIds)
    || (options.requireInventoryBaseline && (
      current.inventoryContextHash !== plan.inventoryContextHash
      || current.originalInventoryHash !== plan.originalInventoryHash
    ))
  ) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_51a95ff1e4282931c72a8b80', '正文、角色、物品基线或提示词模板已变化，请重新提取。'))
  return current
}

async function pauseUnsafeRun(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, reason: string): Promise<AgentRunSnapshotV1> {
  if (snapshot.projection.state === 'running' || snapshot.projection.state === 'awaiting_confirmation') {
    return append(scope, snapshot, 'run.paused', { reason, recoverable: false })
  }
  return snapshot
}

async function continueExtraction(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  progress: InventoryExtractionProgressV1
  prepared: PreparedInventorySourcesV1
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  authority?: InventoryDispatchAuthority
  onDurableBoundary?: (boundary: InventoryExtractionBoundaryV1, snapshot: AgentRunSnapshotV1, callIndex: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: InventoryExtractionCandidateV1 }> {
  let snapshot = input.snapshot
  let progress = input.progress
  const meta = { category: 'inventory.extract' as const, projectId: input.scope.projectId }
  const authority = input.authority
  if (authority && !input.aiConfig) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_f73b8443d3aa2c023293cc8a', '受控物品提取缺少应用模型连接。'))
  const approvedRoute = authority && input.aiConfig ? resolveRequestConfig(input.aiConfig, meta) : undefined
  const chunkTexts = input.prepared.chapters.flatMap(chapter => chapter.chunks)
  const chapterFound = new Map<number, InventoryExtractionCandidateItemV1[]>()
  for (const item of progress.found) chapterFound.set(item.chapterId, [...(chapterFound.get(item.chapterId) ?? []), item])
  const originalNames = [...new Set(progress.plan.originalInventory.map(item => item.itemName.trim()).filter(Boolean))]
  for (let callIndex = progress.nextCallIndex; callIndex < progress.plan.chunks.length; callIndex++) {
    const chunk = progress.plan.chunks[callIndex]
    const chunkText = chunkTexts[callIndex]
    if (!chunkText || await hashCanonicalValue(chunkText) !== chunk.chunkHash) {
      snapshot = await pauseUnsafeRun(input.scope, snapshot, 'inventory-extraction-chunk-rebind-mismatch')
      throw new SfProjectCopyError("/source_5b6ba05cce77c576d9785e99", '物品提取分块无法重绑，Run 已暂停。')
    }
    const previousForChapter = chapterFound.get(chunk.chapterId) ?? []
    const discoveredItemNames = [...new Set(previousForChapter.map(item => item.itemName))]
    const messages = buildInventoryExtractPromptFromContext(
      chunk.chapterTitle,
      chunkText,
      input.prepared.inventoryContext.text,
      input.prepared.characterContext.text,
      [...originalNames, ...discoveredItemNames],
      input.prepared.locale,
    )
    const promptInputHash = await hashCanonicalValue({
      promptTemplateHash: progress.plan.promptTemplateHash,
      inventoryContextHash: progress.plan.inventoryContextHash,
      characterContextHash: progress.plan.characterContextHash,
      chunkHash: chunk.chunkHash,
      discoveredItemNames,
    })
    snapshot = await append(input.scope, snapshot, 'model.requested', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1,
      bindingHash: await hashCanonicalValue({
        executionBinding: snapshot.contract.executionBindings?.[0], callIndex, promptInputHash,
      }),
    })
    let raw: string
    const dispatch: ChatResult | undefined = authority && approvedRoute ? { beforeModelDispatch: async () => {
      await authority.assertDispatch(approvedRoute.config)
      if ((await unfinishedInventoryRunIds(input.scope)).some(id => id < snapshot.run.id)) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_badb39c3abf38ce66cfb2550', '本作品另有更早的未完成物品提取。'))
      if (await inventorySourceHash(progress.plan.request, await verifyCurrentPlan(input.scope, progress.plan)) !== authority.sourceHash)
        throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_7a34832da8619a598542b56c', '物品提取审批后来源已变化。'))
      const current = await readAgentRunV1(input.scope, snapshot.run.id)
      if (current.projection.state !== 'running' || current.projection.lastSequence !== snapshot.projection.lastSequence)
        throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_3f3cb7e1a9468cce70c303ec', '物品提取已经暂停或推进。'))
      await authority.assertDispatch(approvedRoute.config)
    } } : undefined
    try {
      if (authority && input.runAI) throw new ModelDispatchGuardRejectedV1(new SfProjectCopyError('/source_bb42c84410df2ce184d6ec23', '受控物品提取须通过应用原生模型入口。'))
      raw = await (input.runAI
        ? input.runAI(messages, callIndex)
        : chat(messages, input.aiConfig!, meta, input.signal, dispatch, undefined, approvedRoute))
    } catch (error) {
      const prevented = error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(dispatch)
      await pauseUnsafeRun(input.scope, snapshot, prevented ? 'inventory-extraction-dispatch-prevented' : 'inventory-extraction-model-outcome-unknown')
      throw error
    }
    snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence,
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1, artifactKind: 'raw-response', content: raw })).snapshot
    const outputHash = await hashCanonicalValue({ raw })
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1, outputHash,
    })
    let parsed: ExtractedItemEvent[]
    try {
      parsed = parseInventoryEvents(raw)
    } catch (error) {
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1,
        code: 'inventory-extraction-protocol-failed', retryable: false,
        category: 'protocol', action: 'fail',
      })
      await append(input.scope, snapshot, 'run.failed', { code: 'inventory-extraction-protocol-failed', retryable: false })
      throw error
    }
    const bound = parsed.map(item => ({ ...item, chapterId: chunk.chapterId, chapterTitle: chunk.chapterTitle }))
    const nextForChapter = uniqueBy([...previousForChapter, ...bound], candidateKey)
    chapterFound.set(chunk.chapterId, nextForChapter)
    const found = progress.plan.targetChapterIds.flatMap(chapterId => chapterFound.get(chapterId) ?? [])
    if (found.length > MAX_CANDIDATES) {
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1,
        code: 'inventory-extraction-candidate-limit', retryable: false,
        category: 'protocol', action: 'fail',
      })
      await append(input.scope, snapshot, 'run.failed', { code: 'inventory-extraction-candidate-limit', retryable: false })
      throw ((sfErrorP02) => new SfProjectCopyError("/source_7243d213c604373e3117970a", `物品候选超过上限 ${sfErrorP02}。`, {p0: sfErrorP02}))(`${(MAX_CANDIDATES)}`)
    }
    const callEvidence: InventoryExtractionCallEvidenceV1 = {
      callIndex, promptInputHash, outputHash, discoveredHash: await hashCanonicalValue(parsed),
    }
    const body = {
      version: 1 as const,
      kind: 'inventory-extraction-progress' as const,
      portable: false as const,
      plan: progress.plan,
      nextCallIndex: callIndex + 1,
      found,
      calls: [...progress.calls, callEvidence],
    }
    progress = { ...body, progressHash: await hashCanonicalValue(body) }
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: progress })
    snapshot = saved.snapshot
    await input.onDurableBoundary?.('chunk.checkpoint', snapshot, callIndex)
  }
  try {
    await verifyCurrentPlan(input.scope, progress.plan)
  } catch (error) {
    await pauseUnsafeRun(input.scope, snapshot, 'inventory-extraction-source-stale-before-candidate')
    throw error
  }
  const candidate = await candidateFromProgress(progress)
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: INVENTORY_EXTRACTION_STEP_ID_V1,
    attempt: 1,
    candidateHash: candidate.candidateHash,
    requiresConfirmation: true,
  })
  await input.onDurableBoundary?.('candidate.persisted', snapshot, progress.plan.chunks.length)
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot, progress.plan.chunks.length)
  return { snapshot, candidate }
}

export async function generateInventoryExtractionCandidateV1(input: {
  scope: WorkspaceScope
  request: InventoryExtractionRequestV1
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  authority?: InventoryDispatchAuthority
  onDurableBoundary?: (boundary: InventoryExtractionBoundaryV1, snapshot: AgentRunSnapshotV1, callIndex: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: InventoryExtractionCandidateV1 }> {
  const request = normalizeRequest(input.request)
  const prepared = await prepareSources(input.scope, requestInput(request), getLang())
  if (input.authority && await inventorySourceHash(request, prepared) !== input.authority.sourceHash)
    throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_7a34832da8619a598542b56c', '物品提取审批后来源已变化。'))
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: null,
    contract: contract(input.scope, prepared.callCount, prepared.locale),
  })
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: INVENTORY_EXTRACTION_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1 })
  const created = await createPlan({ scope: input.scope, snapshot, request: requestInput(request), prepared })
  snapshot = created.snapshot
  const progressBody = {
    version: 1 as const,
    kind: 'inventory-extraction-progress' as const,
    portable: false as const,
    plan: created.plan,
    nextCallIndex: 0,
    found: [] as InventoryExtractionCandidateItemV1[],
    calls: [] as InventoryExtractionCallEvidenceV1[],
  }
  const progress = { ...progressBody, progressHash: await hashCanonicalValue(progressBody) }
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: progress })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('plan.checkpoint', snapshot, -1)
  return continueExtraction({ ...input, snapshot, progress, prepared })
}

export async function readRecoverableInventoryExtractionV1(input: {
  scope: WorkspaceScope
}): Promise<{
  snapshot: AgentRunSnapshotV1
  nextCallIndex: number
  totalCalls: number
  safeToResume: boolean
} | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      (row.status === 'running' || row.status === 'paused')
      && row.contractJson?.includes('prose.inventory-extraction')
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    if (snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]?.status === 'stale') continue
    try {
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, row.id)
      if (!checkpoint) throw new SfProjectCopyError("/source_2798974342604f65a447f55a", '缺少物品提取检查点。')
      const progress = await parseProgress(checkpoint.resumePayload)
      const safeTail = checkpoint.snapshot.projection.lastSequence === checkpoint.checkpoint.throughSequence + 1
      return {
        snapshot: checkpoint.snapshot,
        nextCallIndex: progress.nextCallIndex,
        totalCalls: progress.plan.chunks.length,
        safeToResume: checkpoint.snapshot.projection.state === 'running' && safeTail,
      }
    } catch {
      return {
        snapshot,
        nextCallIndex: 0,
        totalCalls: requireFixedBudgetValueV1(snapshot.contract.budget.maxModelCalls),
        safeToResume: false,
      }
    }
  }
  return null
}

export async function resumeInventoryExtractionCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  authority?: InventoryDispatchAuthority & { lastSequence: number }
  onDurableBoundary?: (boundary: InventoryExtractionBoundaryV1, snapshot: AgentRunSnapshotV1, callIndex: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: InventoryExtractionCandidateV1 }> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_3051ea508a75b8839426dd34", '物品提取运行缺少可恢复检查点。')
  if (input.authority) {
    assertInventoryRun(checkpoint.snapshot)
    if (checkpoint.snapshot.projection.lastSequence !== input.authority.lastSequence)
      throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_7d50dffc761c305563a1f9eb', '物品提取的原检查点已推进。'))
  }
  const progress = await parseProgress(checkpoint.resumePayload)
  if (
    checkpoint.snapshot.projection.state !== 'running'
    || checkpoint.snapshot.projection.lastSequence !== checkpoint.checkpoint.throughSequence + 1
  ) throw new SfProjectCopyError("/source_65d715ef868e5de17b764f0b", '物品提取停在模型结果不可判定窗口，不会自动重试。')
  let prepared: PreparedInventorySourcesV1
  try {
    prepared = await verifyCurrentPlan(input.scope, progress.plan)
  } catch (error) {
    await pauseUnsafeRun(input.scope, checkpoint.snapshot, 'inventory-extraction-source-stale-before-resume')
    throw error
  }
  return continueExtraction({ ...input, snapshot: checkpoint.snapshot, progress, prepared })
}

export async function readPendingInventoryExtractionCandidateV1(input: {
  scope: WorkspaceScope
}): Promise<{
  snapshot: AgentRunSnapshotV1
  candidate: InventoryExtractionCandidateV1
  selectedIndexes: number[] | null
  adoptionStarted: boolean
} | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['awaiting_confirmation', 'running', 'verifying'].includes(row.status)
      && row.contractJson?.includes('prose.inventory-extraction')
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      const snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      if (state.adoption) return {
        snapshot,
        candidate: state.adoption.candidate,
        selectedIndexes: [...state.adoption.selectedIndexes],
        adoptionStarted: snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]?.confirmation === 'adopt',
      }
      if (state.candidate) return {
        snapshot, candidate: state.candidate, selectedIndexes: null, adoptionStarted: false,
      }
    } catch {
      // Damaged historical candidates remain auditable but are not recoverable.
    }
  }
  return null
}

function exactStableRows(left: StableInventoryRowV1[], right: StableInventoryRowV1[]): boolean {
  return left.length === right.length
    && left.every((row, index) => stableInventoryRowKey(row) === stableInventoryRowKey(right[index]))
}

function formalRowsFromStable(rows: StableInventoryRowV1[], chapterId: number): InventoryFormalRowV1[] {
  return sortFormalRows(rows.filter(row => row.chapterId === chapterId).map(row => stableFormalRow(row)))
}

async function inspectAdoptionState(input: {
  scope: WorkspaceScope
  progress: InventoryExtractionAdoptionProgressV1
}): Promise<{ fresh: boolean; nextAlreadyApplied: boolean; rows: StableInventoryRowV1[]; reason?: string }> {
  const current = stableInventory(await readOwnedRows<any>(input.scope, 'itemLedger', { owner: 'work' }))
  const targetIds = new Set(input.progress.candidate.plan.targetChapterIds)
  const original = input.progress.candidate.plan.originalInventory
  const currentOutside = current.filter(row => !targetIds.has(row.chapterId ?? -1))
  const originalOutside = original.filter(row => !targetIds.has(row.chapterId ?? -1))
  if (!exactStableRows(currentOutside, originalOutside)) {
    return { fresh: false, nextAlreadyApplied: false, rows: current, reason: 'outside-target-changed' }
  }
  let nextAlreadyApplied = false
  for (let index = 0; index < input.progress.formalChapters.length; index++) {
    const formal = input.progress.formalChapters[index]
    const currentFormal = formalRowsFromStable(current, formal.chapterId)
    const originalRows = original.filter(row => row.chapterId === formal.chapterId)
    const currentStable = current.filter(row => row.chapterId === formal.chapterId)
    const matchesFormal = sameValue(currentFormal, formal.rows)
    const matchesOriginal = exactStableRows(currentStable, originalRows)
    if (index < input.progress.nextChapterIndex) {
      if (!matchesFormal) return { fresh: false, nextAlreadyApplied: false, rows: current, reason: `applied-chapter-${index}-changed` }
    } else if (index === input.progress.nextChapterIndex) {
      if (!matchesFormal && !matchesOriginal) {
        return { fresh: false, nextAlreadyApplied: false, rows: current, reason: `current-chapter-${index}-changed` }
      }
      nextAlreadyApplied = matchesFormal
    } else if (!matchesOriginal) {
      return { fresh: false, nextAlreadyApplied: false, rows: current, reason: `pending-chapter-${index}-changed` }
    }
  }
  return { fresh: true, nextAlreadyApplied, rows: current }
}

async function allFormalState(input: {
  scope: WorkspaceScope
  progress: InventoryExtractionAdoptionProgressV1
}): Promise<{ fresh: boolean; rows: StableInventoryRowV1[] }> {
  const current = stableInventory(await readOwnedRows<any>(input.scope, 'itemLedger', { owner: 'work' }))
  const targetIds = new Set(input.progress.candidate.plan.targetChapterIds)
  const original = input.progress.candidate.plan.originalInventory
  const outsideFresh = exactStableRows(
    current.filter(row => !targetIds.has(row.chapterId ?? -1)),
    original.filter(row => !targetIds.has(row.chapterId ?? -1)),
  )
  const chaptersFresh = input.progress.formalChapters.every(formal => (
    sameValue(formalRowsFromStable(current, formal.chapterId), formal.rows)
  ))
  return { fresh: outsideFresh && chaptersFresh, rows: current }
}

async function saveAdoptionProgress(
  scope: WorkspaceScope,
  runId: number,
  input: Omit<InventoryExtractionAdoptionProgressV1, 'progressHash'>,
): Promise<{ snapshot: AgentRunSnapshotV1; progress: InventoryExtractionAdoptionProgressV1 }> {
  const progress = { ...input, progressHash: await hashCanonicalValue(input) }
  const saved = await createAgentRunCheckpointV1({ scope, runId, resumePayload: progress })
  return { snapshot: saved.snapshot, progress }
}

async function stopStaleAdoption(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  candidate: InventoryExtractionCandidateV1,
  progress: InventoryExtractionAdoptionProgressV1,
  error: unknown,
): Promise<never> {
  if (!(error instanceof ExtractionEvidenceStaleError)) throw error
  const current = stableInventory(await readOwnedRows<Record<string, unknown>>(scope, 'itemLedger', { owner: 'work' }))
  const retained = progress.formalChapters.filter(formal => sameValue(formalRowsFromStable(current, formal.chapterId), formal.rows)).length
  await append(scope, snapshot, 'candidate.staled', {
    stepId: INVENTORY_EXTRACTION_STEP_ID_V1, candidateHash: candidate.candidateHash,
    reason: 'inventory-extraction-adoption-evidence-stale',
  })
  throw ((sfErrorP0, sfErrorP1, sfErrorP2) => new SfProjectCopyError("/source_9c702db433e4752478b54503", `${sfErrorP0}已保留 ${sfErrorP1}/${sfErrorP2} 章当前采纳结果与作者改动；剩余采纳已停止，请刷新查看结果后重新提取。`, {p0: sfErrorP0, p1: sfErrorP1, p2: sfErrorP2}))(`${(error.message)}`, `${(retained)}`, `${(progress.formalChapters.length)}`)
}

export async function adoptInventoryExtractionCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  selectedIndexes: number[]
  authority?: InventoryDecisionAuthority
  onDurableBoundary?: (boundary: InventoryExtractionAdoptionBoundaryV1, snapshot: AgentRunSnapshotV1, chapterIndex?: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; written: number }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate
  if (!candidate) throw new SfProjectCopyError("/source_cf7ac75239fa73178885a615", '物品候选不在可采纳状态。')
  if (input.authority) {
    assertInventoryRun(snapshot)
    if (input.authority.candidateHash !== candidate.candidateHash || input.authority.lastSequence !== snapshot.projection.lastSequence)
      throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_e52437fa2a305371ae7bf6e7', '物品候选确认后已变化。'))
    await input.authority.assertCommitAuthority()
  }
  const indexes = [...new Set(input.selectedIndexes)].sort((left, right) => left - right)
  if (indexes.some(index => !Number.isInteger(index) || index < 0 || index >= candidate.events.length)) {
    throw new SfProjectCopyError("/source_0bae4df1b1cae7b3e044f83d", '物品候选选择无效。')
  }
  let adoption = state.adoption
  if (adoption && !sameValue(adoption.selectedIndexes, indexes)) throw new SfProjectCopyError("/source_96a9e83bc15fc9ab7a0057ba", '物品采纳选择与冻结意图不一致。')
  const step = snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]
  if (step?.status === 'stale') throw new SfProjectCopyError("/source_2adf25b6ae29258125cad507", '物品旧候选已失效，请刷新后重新提取。')
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && adoption) {
    let upstreamFresh = true
    try { await verifyCurrentPlan(input.scope, candidate.plan, { requireInventoryBaseline: false }) } catch (error) {
      if (!(error instanceof ExtractionEvidenceStaleError)) throw error
      upstreamFresh = false
    }
    const formal = await allFormalState({ scope: input.scope, progress: adoption })
    const adoptionHash = await hashCanonicalValue({ intentHash: adoption.intentHash, formalState: formal.rows })
    if (!upstreamFresh || !formal.fresh || adoptionHash !== step?.adoptionHash) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope, runId: snapshot.run.id, reason: 'inventory-extraction-terminal-evidence-stale',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: INVENTORY_EXTRACTION_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'inventory-extraction-terminal-evidence-stale',
      })
      throw new SfProjectCopyError("/source_0d8547fd1631696333e21168", '物品提取完成回执已过期。')
    }
    return { snapshot, receiptHash: snapshot.projection.terminalReceiptHash, written: indexes.length }
  }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    try { await verifyCurrentPlan(input.scope, candidate.plan) } catch (error) {
      if (!(error instanceof ExtractionEvidenceStaleError)) throw error
      snapshot = await append(input.scope, snapshot, 'candidate.staled', {
        stepId: INVENTORY_EXTRACTION_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: 'inventory-extraction-source-or-baseline-changed',
      })
      throw error
    }
    if (!adoption) {
      const formalChapters = await buildFormalChapters(candidate, indexes)
      const intentBody = { candidate, selectedIndexes: indexes, formalChapters }
      const base = {
        version: 1 as const,
        kind: 'inventory-extraction-adoption-progress' as const,
        portable: false as const,
        candidate,
        selectedIndexes: indexes,
        formalChapters,
        nextChapterIndex: 0,
        appliedChapterHashes: [] as string[],
        intentHash: await hashCanonicalValue(intentBody),
      }
      const saved = await saveAdoptionProgress(input.scope, snapshot.run.id, base)
      snapshot = saved.snapshot
      adoption = saved.progress
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      decision: 'adopt',
    }, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      intentHash: adoption.intentHash,
    })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (step?.confirmation !== 'adopt' || !adoption) {
    throw new SfProjectCopyError("/source_fb4aafddc19d3818ec47c4a4", '物品候选不在可恢复采纳状态。')
  }
  const tables = scopeTransactionTables(...adoptionTransactionTablesV1('itemLedger'), db.chapters, db.outlineNodes, db.characters)
  const verifySources = async () => {
    if (input.authority) await input.authority.assertCommitAuthority()
    await verifyCurrentPlan(input.scope, candidate.plan, { requireInventoryBaseline: false })
  }
  while (adoption.nextChapterIndex < adoption.formalChapters.length) {
    const chapterIndex = adoption.nextChapterIndex
    const formal = adoption.formalChapters[chapterIndex]
    const progress = adoption
    try {
      await withExtractionSourceTransactionV1(tables, verifySources, async () => {
        const inspected = await inspectAdoptionState({ scope: input.scope, progress })
        if (!inspected.fresh) {
          throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_6a0a23b86f6b55db418379c4', `物品正式状态与冻结采纳进度不一致：${inspected.reason ?? 'unknown'}。`, { p0: inspected.reason ?? 'unknown' }))
        }
        if (!inspected.nextAlreadyApplied) {
          const result = await replaceAdoptedCollection({
            projectId: input.scope.projectId,
            workspaceScope: input.scope,
            target: 'itemLedger',
            scope: { chapterId: formal.chapterId },
            data: formal.rows.map(row => ({ ...row } as Record<string, unknown>)),
          })
          if (result.written.length !== formal.rows.length) throw new SfProjectCopyError("/source_ea6b82370df674554d0c2507", '物品章节替换未完整写入。')
        }
        const current = stableInventory(await readOwnedRows<any>(input.scope, 'itemLedger', { owner: 'work' }))
        if (!sameValue(formalRowsFromStable(current, formal.chapterId), formal.rows)) {
          throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_8619da7fe5667215781997cc', '物品章节替换后正式状态与冻结意图不一致。'))
        }
        if (input.authority) await input.authority.assertCommitAuthority()
      })
    } catch (error) {
      return stopStaleAdoption(input.scope, snapshot, candidate, progress, error)
    }
    await input.onDurableBoundary?.('formal.chapter', snapshot, chapterIndex)
    const nextBase = {
      version: 1 as const,
      kind: 'inventory-extraction-adoption-progress' as const,
      portable: false as const,
      candidate,
      selectedIndexes: adoption.selectedIndexes,
      formalChapters: adoption.formalChapters,
      nextChapterIndex: chapterIndex + 1,
      appliedChapterHashes: [...adoption.appliedChapterHashes, formal.rowsHash],
      intentHash: adoption.intentHash,
    }
    const saved = await saveAdoptionProgress(input.scope, snapshot.run.id, nextBase)
    snapshot = saved.snapshot
    adoption = saved.progress
  }
  const finalProgress = adoption
  let terminal: Awaited<ReturnType<typeof allFormalState>>
  try {
    terminal = await withExtractionSourceTransactionV1(tables, verifySources, async () => {
      const formal = await allFormalState({ scope: input.scope, progress: finalProgress })
      if (!formal.fresh) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_d7d34e12e7842e75bc8c8769', '物品正式状态在终验前已变化。'))
      return formal
    })
  } catch (error) {
    return stopStaleAdoption(input.scope, snapshot, candidate, finalProgress, error)
  }
  const committedHash = snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]?.adoptionHash
  const adoptionHash = await hashCanonicalValue({ intentHash: adoption.intentHash, formalState: terminal.rows })
  if (committedHash && committedHash !== adoptionHash) {
    return stopStaleAdoption(input.scope, snapshot, candidate, finalProgress,
      new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_042deeb7d8fe762e96f6a0bb', '物品正式记录与已提交的采纳证据不同。')))
  }
  if (!committedHash) {
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash,
    })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  if (snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]?.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1, attempt: 1, outputHash: adoptionHash,
    })
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: INVENTORY_EXTRACTION_VERIFIER_SET_V1,
    })
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  const postStateHash = await hashCanonicalValue(terminal.rows)
  const contextManifestHashes = [
    candidate.plan.inventoryContextManifestHash,
    candidate.plan.characterContextManifestHash,
    ...new Set(candidate.plan.chunks.map(chunk => chunk.contextManifestHash)),
  ]
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes,
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: [],
    postStateHash,
    verifierSetVersion: INVENTORY_EXTRACTION_VERIFIER_SET_V1,
    criteria: [
      { id: 'inventory.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'inventory.author', status: 'passed', evidenceRefs: [`intent:${finalProgress.intentHash}`] },
      { id: 'inventory.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  try {
    snapshot = await acceptExtractionReceiptV1({
      scope: input.scope, snapshot, tables, verifySources, receiptHash: receipt.receiptHash,
      verifyPostState: async () => {
        const formal = await allFormalState({ scope: input.scope, progress: finalProgress })
        if (!formal.fresh || !sameValue(formal.rows, terminal.rows)) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_0e433aec08073b1770762289', '物品正式状态在签发回执前已变化。'))
        if (input.authority) await input.authority.assertCommitAuthority()
      },
    })
  } catch (error) {
    return stopStaleAdoption(input.scope, snapshot, candidate, finalProgress, error)
  }
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, receiptHash: receipt.receiptHash, written: indexes.length }
}

export async function abandonInventoryExtractionV1(input: {
  scope: WorkspaceScope
  runId: number
  authority?: { lastSequence: number; candidateHash?: string; assertCommitAuthority: () => Promise<void> }
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  if (input.authority) {
    assertInventoryRun(snapshot)
    if (input.authority.lastSequence !== snapshot.projection.lastSequence) throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_aeee7f850cba7d4e6f998555', '物品提取运行已变化。'))
    await input.authority.assertCommitAuthority()
  }
  if (['completed', 'cancelled', 'failed'].includes(snapshot.projection.state)) return snapshot
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!checkpoint && snapshot.projection.state !== 'paused' && !input.authority) throw new SfProjectCopyError("/source_ebabd531d1397c54c9024af6", '物品提取运行缺少可验证检查点。')
  const state = checkpoint ? await parseInventoryCheckpoint(checkpoint) : undefined
  if (input.authority?.candidateHash !== undefined && state?.candidate?.candidateHash !== input.authority.candidateHash)
    throw new ExtractionEvidenceStaleError(new SfProjectCopyText('/source_f16315fd769b8c887a080ea8', '物品候选已变化。'))
  if (snapshot.projection.steps[INVENTORY_EXTRACTION_STEP_ID_V1]?.confirmation === 'adopt') {
    throw new SfProjectCopyError("/source_98e5deb6783f1e63369edb55", '物品替换已经开始；请继续完成冻结采纳，不能放弃为半完成状态。')
  }
  if (snapshot.projection.state === 'awaiting_confirmation' && state?.candidate) {
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: INVENTORY_EXTRACTION_STEP_ID_V1,
      candidateHash: state.candidate.candidateHash,
      decision: 'reject',
    }, input.authority?.assertCommitAuthority)
  }
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-abandoned-inventory-extraction' }, input.authority?.assertCommitAuthority)
}
