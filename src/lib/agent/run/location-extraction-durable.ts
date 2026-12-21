import { ProjectCopyError as SfProjectCopyError2 } from "../../../i18n/project-copy-value"
import { getLang, type LangCode } from '../../../i18n'
import { isLangCode } from '../../../i18n/catalog'
import { prepareBuiltinPromptLocale } from '../../../i18n/builtin-prompts'
import { projectCopyTranslator } from '../../../i18n/project-copy'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie from 'dexie'
import { requireFixedBudgetValueV1 } from '../finite-budget'
import { chat } from '../../ai/client'
import {
  buildLocationExtractPromptFromContext,
  parseLocations,
  readLocationExtractPromptTemplateSnapshotV1,
  type ExtractedLocation,
} from '../../ai/adapters/structured-extract-adapter'
import { splitExtractionText, uniqueBy } from '../../ai/structured-extraction'
import { htmlToPlainText } from '../../utils/html'
import type { AIConfig, Chapter, ChatMessage, WorkspaceScope } from '../../types'
import { assembleContext } from '../../registry/assemble-context'
import { adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import { db } from '../../db/schema'
import { recordAgentRunArtifactV1, readAgentRunArtifactExactV1 } from '../../memory/artifact-store'
import { readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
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
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from './checkpoint'
import { createVerificationReceiptV1 } from './verification-receipt'
import { hashCanonicalValue } from './hash'

export const LOCATION_EXTRACTION_STEP_ID_V1 = 'world-origin:locations' as const
export const LOCATION_EXTRACTION_VERIFIER_SET_V1 = 'location-extraction-terminal-v1' as const
const MAX_MODEL_CALLS = 64
const MAX_CANDIDATES = 200

type RunAI = (messages: ChatMessage[], callIndex: number) => Promise<string>
type LocationExtractionDispatch = {
  signal: AbortSignal
  assertDispatch: () => Promise<void>
  expectedSourceHash: string
}

interface StableLocationV1 {
  id: number
  name: string
  tags: string
  description: string
  significance: string
  parentId: number | null
  sortOrder: number
}

interface LocationExtractionChunkV1 {
  callIndex: number
  chapterId: number
  chapterTitle: string
  chapterOrder: number
  chunkIndex: number
  chunkCount: number
  chunkHash: string
  contextManifestHash: string
}

interface LocationExtractionPlanV1 {
  version: 1
  kind: 'location-extraction-plan'
  portable: false
  projectId: number
  workId: number
  instructionLocale?: LangCode
  promptTemplateHash: string
  existingContextManifestHash: string
  existingContextHash: string
  originalLocations: StableLocationV1[]
  originalLocationsHash: string
  chapterSourceHash: string
  chunks: LocationExtractionChunkV1[]
  planHash: string
}

interface LocationExtractionCallEvidenceV1 {
  callIndex: number
  promptInputHash: string
  outputHash: string
  discoveredHash: string
}

interface LocationExtractionProgressV1 {
  version: 1
  kind: 'location-extraction-progress'
  portable: false
  plan: LocationExtractionPlanV1
  nextCallIndex: number
  found: ExtractedLocation[]
  calls: LocationExtractionCallEvidenceV1[]
  progressHash: string
}

export interface LocationExtractionCandidateV1 {
  version: 1
  kind: 'location-extraction-candidate'
  portable: false
  plan: LocationExtractionPlanV1
  calls: LocationExtractionCallEvidenceV1[]
  locations: ExtractedLocation[]
  candidateHash: string
}

interface LocationExtractionFormalItemV1 extends Record<string, unknown> {
  name: string
  tags: ExtractedLocation['tags']
  description: string
  significance: string
  parentId: null
  sortOrder: number
}

interface LocationExtractionAdoptionIntentV1 {
  version: 1
  kind: 'location-extraction-adoption-intent'
  portable: false
  candidate: LocationExtractionCandidateV1
  selectedIndexes: number[]
  formalItems: LocationExtractionFormalItemV1[]
  intentHash: string
}

export type LocationExtractionBoundaryV1 =
  | 'plan.checkpoint'
  | 'chunk.checkpoint'
  | 'candidate.persisted'
  | 'candidate.checkpoint'

export type LocationExtractionAdoptionBoundaryV1 =
  | 'intent.checkpoint'
  | 'confirmation.recorded'
  | 'adoption.started'
  | 'formal.written'
  | 'adoption.committed'
  | 'step.succeeded'
  | 'verification.started'
  | 'verification.accepted'

interface PreparedSourcesV1 {
  locale: LangCode
  promptTemplateHash: string
  existingContext: Awaited<ReturnType<typeof assembleContext>>
  existingContextHash: string
  originalLocations: StableLocationV1[]
  originalLocationsHash: string
  chapterSourceHash: string
  chapterWriteBasis: ReturnType<typeof chapterWriteBasis>
  chapters: Array<{
    chapter: Chapter & { id: number }
    assembled: Awaited<ReturnType<typeof assembleContext>>
    chunks: string[]
  }>
  callCount: number
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function assertExactKeys(row: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key))) {
    throw ((sfErrorP07) => new SfProjectCopyError("/source_a6e54eb748fde1ce88ff6aa2", `${sfErrorP07}字段不在允许闭集。`, {p0: sfErrorP07}))(sfCopyParameter(label))
  }
}

function stableLocation(row: Record<string, any>): StableLocationV1 {
  return {
    id: row.id,
    name: String(row.name ?? ''),
    tags: typeof row.tags === 'string' ? row.tags : JSON.stringify(row.tags ?? []),
    description: String(row.description ?? ''),
    significance: String(row.significance ?? ''),
    parentId: row.parentId ?? null,
    sortOrder: Number(row.sortOrder ?? 0),
  }
}

function stableLocations(rows: Record<string, any>[]): StableLocationV1[] {
  return rows.map(stableLocation).sort((left, right) => left.id - right.id)
}

function sameValue(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function sameFormalItem(left: unknown, right: LocationExtractionFormalItemV1): boolean {
  if (!left || typeof left !== 'object' || Array.isArray(left)) return false
  const row = left as Record<string, unknown>
  return Object.keys(row).length === 6
    && Object.keys(row).every(key => ['name', 'tags', 'description', 'significance', 'parentId', 'sortOrder'].includes(key))
    && row.name === right.name
    && Array.isArray(row.tags)
    && sameValue(row.tags, right.tags)
    && row.description === right.description
    && row.significance === right.significance
    && row.parentId === null
    && row.sortOrder === right.sortOrder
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
    expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority,
  } as any)
}

async function prepareSources(scope: WorkspaceScope, locale: LangCode): Promise<PreparedSourcesV1> {
  await prepareBuiltinPromptLocale(locale)
  const [locationRows, chapterRows, existingContext] = await Promise.all([
    readOwnedRows<any>(scope, 'importantLocations', { owner: 'world' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    assembleContext({
      projectId: scope.projectId, scope, locale,
      sourceKeys: ['locations'], inputBudgetMaxTokens: 8_000,
    }),
  ])
  const chapters = chapterRows
    .filter(chapter => chapter.id != null && htmlToPlainText(chapter.content || '').trim().length > 50)
    .sort((left, right) => left.order - right.order || left.id! - right.id!)
  if (!chapters.length) throw new SfProjectCopyError("/source_ac4dd21804b2dc8ee29c9178", '还没有已写正文的章节。')
  const preparedChapters = [] as PreparedSourcesV1['chapters']
  for (const chapter of chapters) {
    const assembled = await assembleContext({
      projectId: scope.projectId, scope, locale, chapterId: chapter.id,
      sourceKeys: ['chapterContent'], inputBudgetMaxTokens: 100_000,
    })
    if (!assembled.included.includes('chapterContent')) continue
    const chunks = splitExtractionText(assembled.text)
    if (chunks.length) preparedChapters.push({ chapter: chapter as Chapter & { id: number }, assembled, chunks })
  }
  const callCount = preparedChapters.reduce((sum, chapter) => sum + chapter.chunks.length, 0)
  if (!callCount) throw new SfProjectCopyError("/source_b1e8c7be8fd9f5f28c2fba95", '已写章节没有可提取的正文。')
  if (callCount > MAX_MODEL_CALLS) {
    throw ((sfErrorP06, sfErrorP1) => new SfProjectCopyError("/source_85c260d629bc56d396e63751", `当前正文需要 ${sfErrorP06} 个地点提取分块，超过单次上限 ${sfErrorP1}。`, {p0: sfErrorP06, p1: sfErrorP1}))(`${(callCount)}`, `${(MAX_MODEL_CALLS)}`)
  }
  const originalLocations = stableLocations(locationRows)
  const promptTemplateHash = await hashCanonicalValue(readLocationExtractPromptTemplateSnapshotV1(locale))
  const existingContextHash = await hashCanonicalValue({
    included: existingContext.included,
    omitted: existingContext.omitted,
    trimmed: existingContext.trimmed,
    segments: existingContext.segments.map(segment => ({ label: segment.label, content: segment.content })),
  })
  const chapterSourceHash = await hashCanonicalValue(await Promise.all(preparedChapters.map(async entry => ({
    chapterId: entry.chapter.id,
    title: entry.chapter.title,
    order: entry.chapter.order,
    contentHash: await hashCanonicalValue(entry.assembled.text),
    chunkHashes: await Promise.all(entry.chunks.map(chunk => hashCanonicalValue(chunk))),
  }))))
  return {
    locale,
    promptTemplateHash,
    existingContext,
    existingContextHash,
    originalLocations,
    originalLocationsHash: await hashCanonicalValue(originalLocations),
    chapterSourceHash,
    chapterWriteBasis: chapterWriteBasis(chapterRows),
    chapters: preparedChapters,
    callCount,
  }
}

function chapterWriteBasis(rows: readonly Chapter[]) {
  return rows.map(({ id, title, order, content }) => ({ id, title, order, content })).sort((left, right) => left.id! - right.id!)
}

function locationExtractionSourceHash(prepared: PreparedSourcesV1) {
  return hashCanonicalValue({ chapters: prepared.chapterSourceHash, context: prepared.existingContextHash,
    locations: prepared.originalLocationsHash, prompt: prepared.promptTemplateHash })
}

export async function previewLocationExtractionSourceV1(scope: WorkspaceScope) {
  const prepared = await prepareSources(scope, getLang())
  return { sourceHash: await locationExtractionSourceHash(prepared), callCount: prepared.callCount,
    chapterCount: prepared.chapters.length }
}

async function assertLocationExtractionDispatch(prepared: PreparedSourcesV1, dispatch?: LocationExtractionDispatch) {
  if (!dispatch) return
  if (await locationExtractionSourceHash(prepared) !== dispatch.expectedSourceHash) throw new SfProjectCopyError('/source_38b271e56e6ccb07034eaeaa', '已确认的地点提取来源发生变化。')
  await dispatch.assertDispatch()
}

async function createPlan(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  prepared: PreparedSourcesV1
}): Promise<{ snapshot: AgentRunSnapshotV1; plan: LocationExtractionPlanV1 }> {
  let snapshot = input.snapshot
  const existingManifest = await createContextManifestFromAssemblyV1({
    runId: snapshot.run.id, stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1,
    projectId: input.scope.projectId, worldGroupId: null,
    declaredSourceKeys: ['locations'], assembled: input.prepared.existingContext,
    readerVersion: 'location-extraction-existing-v1',
  })
  snapshot = await append(input.scope, snapshot, 'context.assembled', {
    stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1, manifestHash: existingManifest.manifestHash,
  })
  const chunks: LocationExtractionChunkV1[] = []
  let callIndex = 0
  for (const entry of input.prepared.chapters) {
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id, stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1,
      projectId: input.scope.projectId, worldGroupId: null,
      declaredSourceKeys: ['chapterContent'], assembled: entry.assembled,
      boundary: { chapterId: entry.chapter.id }, readerVersion: 'location-extraction-chapter-v1',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1, manifestHash: manifest.manifestHash,
    })
    for (let chunkIndex = 0; chunkIndex < entry.chunks.length; chunkIndex++) {
      const chunk = entry.chunks[chunkIndex]
      chunks.push({
        callIndex, chapterId: entry.chapter.id, chapterTitle: entry.chapter.title,
        chapterOrder: entry.chapter.order, chunkIndex, chunkCount: entry.chunks.length,
        chunkHash: await hashCanonicalValue(chunk), contextManifestHash: manifest.manifestHash,
      })
      callIndex++
    }
  }
  const body = {
    version: 1 as const, kind: 'location-extraction-plan' as const, portable: false as const,
    projectId: input.scope.projectId, workId: input.scope.workId,
    instructionLocale: input.prepared.locale,
    promptTemplateHash: input.prepared.promptTemplateHash,
    existingContextManifestHash: existingManifest.manifestHash,
    existingContextHash: input.prepared.existingContextHash,
    originalLocations: input.prepared.originalLocations,
    originalLocationsHash: input.prepared.originalLocationsHash,
    chapterSourceHash: input.prepared.chapterSourceHash,
    chunks,
  }
  return { snapshot, plan: { ...body, planHash: await hashCanonicalValue(body) } }
}

function contract(scope: WorkspaceScope, maxModelCalls: number, locale: LangCode) {
  const skill = getAgentSkillV1('world-origin.locations', 'world-origin')
  return {
    version: 1 as const,
    objective: projectCopyTranslator(locale).text('/source_29f151f7729a2b6854423654'),
    workflowKind: 'long-running-resumable' as const,
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: {
      contextSourceKeys: ['chapterContent', 'locations'],
      writeTargets: skill.writeTargets.map(target => ({
        table: target.table, fields: [...target.fields], mode: 'author-confirmed' as const,
      })),
    },
    executionBindings: [{ stepId: LOCATION_EXTRACTION_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: {
      maxModelCalls, maxToolCalls: 0,
      maxInputTokens: maxModelCalls * 8_000,
      maxOutputTokens: maxModelCalls * 4_000,
      maxAttemptsPerStep: 1, maxProtocolErrors: 0,
    },
    acceptance: [
      { id: 'locations.candidate', kind: 'output-present' as const, required: true },
      { id: 'locations.author', kind: 'author-confirmed' as const, required: true },
      { id: 'locations.post-state', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'locations.terminal', kind: 'terminal' as const,
      verifier: LOCATION_EXTRACTION_VERIFIER_SET_V1,
      criterionIds: ['locations.candidate', 'locations.author', 'locations.post-state'],
    }],
    failurePolicy: {
      onProtocolError: 'fail' as const,
      onVerificationFailure: 'fail' as const,
      onStaleInput: 'pause-for-author' as const,
    },
  }
}

async function parsePlan(value: unknown): Promise<LocationExtractionPlanV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_c5908e426cc6cc724e0d188e", '地点提取计划检查点无效。')
  const row = value as Record<string, any>
  const keys = [
    ...(isLangCode(row.instructionLocale) ? ['instructionLocale'] : []),
    'version', 'kind', 'portable', 'projectId', 'workId', 'promptTemplateHash',
    'existingContextManifestHash', 'existingContextHash', 'originalLocations',
    'originalLocationsHash', 'chapterSourceHash', 'chunks', 'planHash',
  ]
  assertExactKeys(row, keys, new SfProjectCopyText("/source_cf9a797f135ad4222a9f6a10",'地点提取计划 '))
  if (
    row.version !== 1 || row.kind !== 'location-extraction-plan' || row.portable !== false
    || !Number.isInteger(row.projectId) || row.projectId <= 0
    || !Number.isInteger(row.workId) || row.workId <= 0
    || !isHash(row.promptTemplateHash) || !isHash(row.existingContextManifestHash)
    || !isHash(row.existingContextHash) || !isHash(row.originalLocationsHash)
    || !isHash(row.chapterSourceHash) || !isHash(row.planHash)
    || !Array.isArray(row.originalLocations) || !Array.isArray(row.chunks)
    || row.chunks.length < 1 || row.chunks.length > MAX_MODEL_CALLS
  ) throw new SfProjectCopyError("/source_25c7a8b1b45d6d70c5639396", '地点提取计划检查点不完整。')
  const originalLocations = row.originalLocations.map((value: unknown, index: number) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP05) => new SfProjectCopyError("/source_c10a0a1937f3f43e96f2e37a", `地点原始基线 ${sfErrorP05} 无效。`, {p0: sfErrorP05}))(`${(index + 1)}`)
    const location = value as Record<string, unknown>
    assertExactKeys(location, ['id', 'name', 'tags', 'description', 'significance', 'parentId', 'sortOrder'], new SfProjectCopyText("/source_98de8f7271cbda6eddd59c5f",'地点原始基线 '))
    if (
      !Number.isInteger(location.id) || (location.id as number) <= 0
      || typeof location.name !== 'string' || !location.name.trim()
      || typeof location.tags !== 'string'
      || typeof location.description !== 'string'
      || typeof location.significance !== 'string'
      || (location.parentId !== null && !Number.isInteger(location.parentId))
      || !Number.isInteger(location.sortOrder)
    ) throw ((sfErrorP04) => new SfProjectCopyError("/source_8742f70ac3ee48efffed77c0", `地点原始基线 ${sfErrorP04} 不完整。`, {p0: sfErrorP04}))(`${(index + 1)}`)
    return location as unknown as StableLocationV1
  })
  if (new Set(originalLocations.map(location => location.id)).size !== originalLocations.length) {
    throw new SfProjectCopyError("/source_49c72ba2236c4012be0177ce", '地点原始基线 ID 重复。')
  }
  const chunks = row.chunks.map((value: unknown, index: number) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP03) => new SfProjectCopyError("/source_bde2c69ac0513b3a0866dd9a", `地点提取分块 ${sfErrorP03} 无效。`, {p0: sfErrorP03}))(`${(index + 1)}`)
    const chunk = value as Record<string, unknown>
    assertExactKeys(
      chunk,
      ['callIndex', 'chapterId', 'chapterTitle', 'chapterOrder', 'chunkIndex', 'chunkCount', 'chunkHash', 'contextManifestHash'],
      new SfProjectCopyText("/source_2375ab38d47c7ff2f1f671a0",'地点提取分块 '),
    )
    if (
      chunk.callIndex !== index
      || !Number.isInteger(chunk.chapterId) || (chunk.chapterId as number) <= 0
      || typeof chunk.chapterTitle !== 'string'
      || !Number.isInteger(chunk.chapterOrder)
      || !Number.isInteger(chunk.chunkIndex) || (chunk.chunkIndex as number) < 0
      || !Number.isInteger(chunk.chunkCount) || (chunk.chunkCount as number) < 1
      || (chunk.chunkIndex as number) >= (chunk.chunkCount as number)
      || !isHash(chunk.chunkHash) || !isHash(chunk.contextManifestHash)
    ) throw ((sfErrorP02) => new SfProjectCopyError("/source_ff7a67870ed75e543ad8c31e", `地点提取分块 ${sfErrorP02} 不完整。`, {p0: sfErrorP02}))(`${(index + 1)}`)
    return chunk as unknown as LocationExtractionChunkV1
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
    ) throw new SfProjectCopyError("/source_ed18c8fb8f8d6d55648ed367", '地点提取章节分块序列无效。')
    cursor += first.chunkCount
  }
  const { planHash, ...body } = row
  if (await hashCanonicalValue(body) !== planHash) throw new SfProjectCopyError("/source_82c3a9b00e876015748d3ad0", '地点提取计划 hash 不匹配。')
  if (await hashCanonicalValue(originalLocations) !== row.originalLocationsHash) {
    throw new SfProjectCopyError("/source_7dfd113c02ec82e4df093c12", '地点提取原始基线 hash 不匹配。')
  }
  return { ...row, originalLocations, chunks } as LocationExtractionPlanV1
}

function parseCallEvidence(value: unknown, index: number): LocationExtractionCallEvidenceV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_fcee0ed31f2d8747e01337a4", '地点提取调用证据无效。')
  const row = value as Record<string, unknown>
  assertExactKeys(row, ['callIndex', 'promptInputHash', 'outputHash', 'discoveredHash'], new SfProjectCopyText("/source_dc569a8032d2e75b71f7da80",'地点提取调用证据 '))
  if (row.callIndex !== index || !isHash(row.promptInputHash) || !isHash(row.outputHash) || !isHash(row.discoveredHash)) {
    throw new SfProjectCopyError("/source_9560ffa4b9d58c80899439a2", '地点提取调用证据不完整。')
  }
  return row as unknown as LocationExtractionCallEvidenceV1
}

async function parseProgress(value: unknown): Promise<LocationExtractionProgressV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_24d0581d65043c47279262a7", '地点提取进度检查点无效。')
  const row = value as Record<string, any>
  assertExactKeys(row, ['version', 'kind', 'portable', 'plan', 'nextCallIndex', 'found', 'calls', 'progressHash'], new SfProjectCopyText("/source_c4a6b59d9dc7fa8bb3da9ff4",'地点提取进度 '))
  const plan = await parsePlan(row.plan)
  if (
    row.version !== 1 || row.kind !== 'location-extraction-progress' || row.portable !== false
    || !Number.isInteger(row.nextCallIndex) || row.nextCallIndex < 0 || row.nextCallIndex > plan.chunks.length
    || !Array.isArray(row.found) || !Array.isArray(row.calls) || !isHash(row.progressHash)
    || row.calls.length !== row.nextCallIndex
  ) throw new SfProjectCopyError("/source_a8f46c33828cbb80cb37c8f7", '地点提取进度检查点不完整。')
  const found = parseLocations(JSON.stringify(row.found))
  if (
    new Set(found.map(location => location.name.toLocaleLowerCase())).size !== found.length
    || found.some(location => plan.originalLocations.some(original => (
      original.name.toLocaleLowerCase() === location.name.toLocaleLowerCase()
    )))
  ) throw new SfProjectCopyError("/source_e3e343553e7ca1befe3cf2a9", '地点提取进度候选名称无效。')
  const calls = row.calls.map(parseCallEvidence)
  const { progressHash, ...body } = row
  if (await hashCanonicalValue(body) !== progressHash) throw new SfProjectCopyError("/source_e7bf7ee295126c5f9bb01a4a", '地点提取进度 hash 不匹配。')
  return { ...row, plan, found, calls } as LocationExtractionProgressV1
}

async function parseCandidate(value: unknown): Promise<LocationExtractionCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_e400098fb0d5149eef8b1bd6", '地点提取候选检查点无效。')
  const row = value as Record<string, any>
  assertExactKeys(row, ['version', 'kind', 'portable', 'plan', 'calls', 'locations', 'candidateHash'], new SfProjectCopyText("/source_047090664472f506613baeaa",'地点提取候选 '))
  const plan = await parsePlan(row.plan)
  if (
    row.version !== 1 || row.kind !== 'location-extraction-candidate' || row.portable !== false
    || !Array.isArray(row.calls) || row.calls.length !== plan.chunks.length
    || !Array.isArray(row.locations) || !isHash(row.candidateHash)
  ) throw new SfProjectCopyError("/source_10dff6855f31eaa96c3bfa88", '地点提取候选检查点不完整。')
  const calls = row.calls.map(parseCallEvidence)
  const locations = parseLocations(JSON.stringify(row.locations))
  if (new Set(locations.map(location => location.name.toLocaleLowerCase())).size !== locations.length) {
    throw new SfProjectCopyError("/source_19b4f2fda38baa56005ed4cd", '地点提取候选名称重复。')
  }
  const { candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== candidateHash) throw new SfProjectCopyError("/source_95b1f504ae356b584b4687ac", '地点提取候选 hash 不匹配。')
  return { ...row, plan, calls, locations } as LocationExtractionCandidateV1
}

async function candidateFromProgress(
  progress: LocationExtractionProgressV1,
): Promise<LocationExtractionCandidateV1> {
  if (
    progress.nextCallIndex !== progress.plan.chunks.length
    || progress.calls.length !== progress.plan.chunks.length
  ) throw new SfProjectCopyError("/source_d3b9dbf9fd4cb1a10115626e", '地点提取进度尚未完成，不能重建候选。')
  const body = {
    version: 1 as const, kind: 'location-extraction-candidate' as const, portable: false as const,
    plan: progress.plan, calls: progress.calls, locations: progress.found,
  }
  return { ...body, candidateHash: await hashCanonicalValue(body) }
}

async function latestState(scope: WorkspaceScope, runId: number): Promise<{
  progress: LocationExtractionProgressV1 | null
  candidate: LocationExtractionCandidateV1 | null
  intent: LocationExtractionAdoptionIntentV1 | null
}> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_c9928bc66940ef4f1fb05c5a", '地点提取运行缺少可验证检查点。')
  const value = checkpoint.resumePayload
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_fe5af93d487bc8555cc4ffbe", '地点提取检查点无效。')
  const kind = (value as Record<string, unknown>).kind
  if (kind === 'location-extraction-progress') {
    const progress = await parseProgress(value)
    const snapshot = await readAgentRunV1(scope, runId)
    const candidateHash = snapshot.projection.steps[LOCATION_EXTRACTION_STEP_ID_V1]?.candidateHash
    if (
      snapshot.projection.state === 'awaiting_confirmation'
      && progress.nextCallIndex === progress.plan.chunks.length
      && candidateHash
    ) {
      const candidate = await candidateFromProgress(progress)
      if (candidate.candidateHash !== candidateHash) throw new SfProjectCopyError("/source_56b440680f3feb67d44b7352", '地点候选事件与完整进度不匹配。')
      return { progress: null, candidate, intent: null }
    }
    return { progress, candidate: null, intent: null }
  }
  if (kind === 'location-extraction-candidate') return { progress: null, candidate: await parseCandidate(value), intent: null }
  if (kind !== 'location-extraction-adoption-intent') throw new SfProjectCopyError("/source_6b8301f4320152438b8526f5", '地点提取检查点类型无效。')
  const row = value as Record<string, any>
  assertExactKeys(row, ['version', 'kind', 'portable', 'candidate', 'selectedIndexes', 'formalItems', 'intentHash'], new SfProjectCopyText("/source_7d7e67e77b94f0bcec4a6293",'地点采纳意图 '))
  if (
    row.version !== 1 || row.portable !== false || !Array.isArray(row.selectedIndexes)
    || !Array.isArray(row.formalItems) || !isHash(row.intentHash)
  ) throw new SfProjectCopyError("/source_e79a6e84a681ae4e2ab0bb40", '地点采纳意图不完整。')
  const candidate = await parseCandidate(row.candidate)
  if (
    row.selectedIndexes.length < 1
    || new Set(row.selectedIndexes).size !== row.selectedIndexes.length
    || row.selectedIndexes.some((index: unknown, position: number) => (
      !Number.isInteger(index) || (index as number) < 0 || (index as number) >= candidate.locations.length
      || (position > 0 && row.selectedIndexes[position - 1] >= (index as number))
    ))
    || row.formalItems.length !== row.selectedIndexes.length
  ) throw new SfProjectCopyError("/source_7bc12f90fc70437b63e82b78", '地点采纳意图选择无效。')
  const expectedFormalItems = row.selectedIndexes.map((index: number, order: number) => formalItem(
    candidate.locations[index], candidate.plan.originalLocations.length + order,
  ))
  if (!row.formalItems.every((item: unknown, index: number) => sameFormalItem(item, expectedFormalItems[index]))) {
    throw new SfProjectCopyError("/source_b8286cdac6b11760dad933a4", '地点采纳意图正式项不匹配。')
  }
  const { intentHash, ...body } = row
  if (await hashCanonicalValue(body) !== intentHash) throw new SfProjectCopyError("/source_7e927f8cf599ce63e5135394", '地点采纳意图 hash 不匹配。')
  return { progress: null, candidate, intent: { ...row, candidate, formalItems: expectedFormalItems } as LocationExtractionAdoptionIntentV1 }
}

async function verifyCurrentPlan(scope: WorkspaceScope, plan: LocationExtractionPlanV1): Promise<PreparedSourcesV1> {
  if (plan.projectId !== scope.projectId || plan.workId !== scope.workId) throw new SfProjectCopyError("/source_c9042aa3b9efa56c3371e7c3", '地点提取计划与当前 Work 不匹配。')
  let current: PreparedSourcesV1
  try {
    current = await prepareSources(scope, plan.instructionLocale ?? 'zh-CN')
  } catch {
    throw new SfProjectCopyError("/source_5a905857f95e74a5ac13eeab", '已写正文、已有地点或提示词模板已变化，请重新提取。')
  }
  if (
    current.promptTemplateHash !== plan.promptTemplateHash
    || current.existingContextHash !== plan.existingContextHash
    || current.originalLocationsHash !== plan.originalLocationsHash
    || current.chapterSourceHash !== plan.chapterSourceHash
    || current.callCount !== plan.chunks.length
  ) throw new SfProjectCopyError("/source_5a905857f95e74a5ac13eeab", '已写正文、已有地点或提示词模板已变化，请重新提取。')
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
  progress: LocationExtractionProgressV1
  prepared: PreparedSourcesV1
  aiConfig?: AIConfig
  runAI?: RunAI
  dispatch?: LocationExtractionDispatch
  onDurableBoundary?: (boundary: LocationExtractionBoundaryV1, snapshot: AgentRunSnapshotV1, callIndex: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: LocationExtractionCandidateV1 }> {
  let snapshot = input.snapshot
  let progress = input.progress
  const chunkTexts = input.prepared.chapters.flatMap(chapter => chapter.chunks)
  const existingNames = new Set(progress.plan.originalLocations.map(location => location.name.toLocaleLowerCase()))
  for (let callIndex = progress.nextCallIndex; callIndex < progress.plan.chunks.length; callIndex++) {
    await input.dispatch?.assertDispatch()
    const chunk = progress.plan.chunks[callIndex]
    const chunkText = chunkTexts[callIndex]
    if (!chunkText || await hashCanonicalValue(chunkText) !== chunk.chunkHash) {
      snapshot = await pauseUnsafeRun(input.scope, snapshot, 'location-extraction-chunk-rebind-mismatch')
      throw new SfProjectCopyError("/source_f6f49df1a73047cba9d4e3f0", '地点提取分块无法重绑，Run 已暂停。')
    }
    const discoveredNames = progress.found.map(location => location.name)
    const messages = buildLocationExtractPromptFromContext(
      chunkText, input.prepared.existingContext.text, discoveredNames, input.prepared.locale,
    )
    const promptInputHash = await hashCanonicalValue({
      promptTemplateHash: progress.plan.promptTemplateHash,
      existingContextHash: progress.plan.existingContextHash,
      chunkHash: chunk.chunkHash,
      discoveredNames,
    })
    snapshot = await append(input.scope, snapshot, 'model.requested', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1,
      bindingHash: await hashCanonicalValue({
        executionBinding: snapshot.contract.executionBindings?.[0], callIndex, promptInputHash,
      }),
    })
    let raw: string
    try {
      raw = await (input.runAI
        ? input.runAI(messages, callIndex)
        : chat(messages, input.aiConfig!, { category: 'location.extract', projectId: input.scope.projectId }, input.dispatch?.signal,
          input.dispatch && { beforeModelDispatch: input.dispatch.assertDispatch }))
    } catch (error) {
      snapshot = await pauseUnsafeRun(input.scope, snapshot, 'location-extraction-model-outcome-unknown')
      throw error
    }
    const outputHash = await hashCanonicalValue({ raw })
    snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id,
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1, artifactKind: 'raw-response',
      content: JSON.stringify({ callIndex, raw }), expectedLastSequence: snapshot.projection.lastSequence })).snapshot
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1, outputHash,
    })
    let parsed: ExtractedLocation[]
    try {
      parsed = parseLocations(raw, input.prepared.locale)
    } catch (error) {
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1,
        code: 'location-extraction-protocol-failed', retryable: false,
        category: 'protocol', action: 'fail',
      })
      await append(input.scope, snapshot, 'run.failed', { code: 'location-extraction-protocol-failed', retryable: false })
      throw error
    }
    const found = uniqueBy(
      [...progress.found, ...parsed].filter(location => !existingNames.has(location.name.toLocaleLowerCase())),
      location => location.name.toLocaleLowerCase(),
    )
    if (found.length > MAX_CANDIDATES) {
      snapshot = await append(input.scope, snapshot, 'step.failed', {
        stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1,
        code: 'location-extraction-candidate-limit', retryable: false,
        category: 'protocol', action: 'fail',
      })
      await append(input.scope, snapshot, 'run.failed', { code: 'location-extraction-candidate-limit', retryable: false })
      throw ((sfErrorP0) => new SfProjectCopyError("/source_e1e0ee70c8f5d1598a980ccd", `地点候选超过上限 ${sfErrorP0}。`, {p0: sfErrorP0}))(`${(MAX_CANDIDATES)}`)
    }
    const callEvidence: LocationExtractionCallEvidenceV1 = {
      callIndex, promptInputHash, outputHash, discoveredHash: await hashCanonicalValue(parsed),
    }
    const body = {
      version: 1 as const, kind: 'location-extraction-progress' as const, portable: false as const,
      plan: progress.plan, nextCallIndex: callIndex + 1, found, calls: [...progress.calls, callEvidence],
    }
    progress = { ...body, progressHash: await hashCanonicalValue(body) }
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: progress })
    snapshot = saved.snapshot
    await input.onDurableBoundary?.('chunk.checkpoint', snapshot, callIndex)
  }
  try {
    await verifyCurrentPlan(input.scope, progress.plan)
  } catch (error) {
    snapshot = await pauseUnsafeRun(input.scope, snapshot, 'location-extraction-source-stale-before-candidate')
    throw error
  }
  const candidate = await candidateFromProgress(progress)
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
    stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1,
    candidateHash: candidate.candidateHash, requiresConfirmation: true,
  })
  await input.onDurableBoundary?.('candidate.persisted', snapshot, progress.plan.chunks.length)
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('candidate.checkpoint', snapshot, progress.plan.chunks.length)
  return { snapshot, candidate }
}

export async function generateLocationExtractionCandidateV1(input: {
  scope: WorkspaceScope
  aiConfig?: AIConfig
  runAI?: RunAI
  dispatch?: LocationExtractionDispatch
  onDurableBoundary?: (boundary: LocationExtractionBoundaryV1, snapshot: AgentRunSnapshotV1, callIndex: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: LocationExtractionCandidateV1 }> {
  const prepared = await prepareSources(input.scope, getLang())
  await assertLocationExtractionDispatch(prepared, input.dispatch)
  let snapshot = await createAgentRunV1({
    scope: input.scope, worldGroupId: null,
    contract: contract(input.scope, prepared.callCount, prepared.locale),
  })
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: LOCATION_EXTRACTION_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1 })
  const created = await createPlan({ scope: input.scope, snapshot, prepared })
  snapshot = created.snapshot
  const progressBody = {
    version: 1 as const, kind: 'location-extraction-progress' as const, portable: false as const,
    plan: created.plan, nextCallIndex: 0, found: [] as ExtractedLocation[], calls: [] as LocationExtractionCallEvidenceV1[],
  }
  const progress = { ...progressBody, progressHash: await hashCanonicalValue(progressBody) }
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: progress })
  snapshot = saved.snapshot
  await input.onDurableBoundary?.('plan.checkpoint', snapshot, -1)
  return continueExtraction({ ...input, snapshot, progress, prepared })
}

export async function readRecoverableLocationExtractionV1(input: {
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
      && row.contractJson?.includes('world-origin.locations')
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    const snapshot = await readAgentRunV1(input.scope, row.id)
    try {
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, row.id)
      if (!checkpoint) throw new SfProjectCopyError("/source_62b70bb7d62d283c79ad2ec4", '缺少地点提取检查点。')
      const progress = await parseProgress(checkpoint.resumePayload)
      const safeTail = checkpoint.snapshot.projection.lastSequence === checkpoint.checkpoint.throughSequence + 1
      return {
        snapshot: checkpoint.snapshot,
        nextCallIndex: progress.nextCallIndex,
        totalCalls: progress.plan.chunks.length,
        safeToResume: checkpoint.snapshot.projection.state === 'running' && safeTail,
      }
    } catch {
      // A crash before the first plan checkpoint is not resumable, but must remain
      // visible so the author can explicitly abandon it instead of creating orphans.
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

export async function resumeLocationExtractionCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  aiConfig?: AIConfig
  runAI?: RunAI
  dispatch?: LocationExtractionDispatch
  expectedLastSequence?: number
  onDurableBoundary?: (boundary: LocationExtractionBoundaryV1, snapshot: AgentRunSnapshotV1, callIndex: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: LocationExtractionCandidateV1 }> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
  if (!checkpoint) throw new SfProjectCopyError("/source_af5b87b756ac8c44b0daaf35", '地点提取运行缺少可恢复检查点。')
  const progress = await parseProgress(checkpoint.resumePayload)
  if (
    checkpoint.snapshot.projection.state !== 'running'
    || checkpoint.snapshot.projection.lastSequence !== checkpoint.checkpoint.throughSequence + 1
    || (input.expectedLastSequence !== undefined && input.expectedLastSequence !== checkpoint.snapshot.projection.lastSequence)
  ) throw new SfProjectCopyError("/source_493f83ebe6a27e9454c68e0d", '地点提取停在模型结果不可判定窗口，不会自动重试。')
  let prepared: PreparedSourcesV1
  try {
    prepared = await verifyCurrentPlan(input.scope, progress.plan)
  } catch (error) {
    await pauseUnsafeRun(input.scope, checkpoint.snapshot, 'location-extraction-source-stale-before-resume')
    throw error
  }
  await assertLocationExtractionDispatch(prepared, input.dispatch)
  return continueExtraction({ ...input, snapshot: checkpoint.snapshot, progress, prepared })
}

export async function readPendingLocationExtractionCandidateV1(input: {
  scope: WorkspaceScope
}): Promise<{
  snapshot: AgentRunSnapshotV1
  candidate: LocationExtractionCandidateV1
  selectedIndexes: number[] | null
} | null> {
  const rows = (await readOwnedRows<any>(input.scope, 'agentRuns', { owner: 'work' }))
    .filter(row => (
      ['awaiting_confirmation', 'running', 'verifying'].includes(row.status)
      && row.contractJson?.includes('world-origin.locations')
    ))
    .sort((left, right) => (right.id ?? 0) - (left.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      const snapshot = await readAgentRunV1(input.scope, row.id)
      const state = await latestState(input.scope, row.id)
      if (state.intent) return {
        snapshot, candidate: state.intent.candidate, selectedIndexes: [...state.intent.selectedIndexes],
      }
      if (state.candidate) return { snapshot, candidate: state.candidate, selectedIndexes: null }
    } catch {
      // Damaged historical candidates remain auditable but are not recoverable.
    }
  }
  return null
}

export async function readLocationExtractionRunV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  if (!snapshot.contract.executionBindings?.some(binding => binding.skillId === 'world-origin.locations')
    || !snapshot.projection.steps[LOCATION_EXTRACTION_STEP_ID_V1]) throw new SfProjectCopyError('/source_5b7640f46947046237cd8843', '运行不属于当前作品的地点提取。')
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'raw-response' && event.payload.stepId === LOCATION_EXTRACTION_STEP_ID_V1
    ? [{ responseHash: event.payload.contentHash, byteLength: event.payload.byteLength }] : [])
  const state = await latestState(scope, runId).catch(() => undefined)
  return { snapshot, responses, candidate: state?.candidate ?? state?.intent?.candidate ?? null,
    selectedIndexes: state?.intent?.selectedIndexes ?? null }
}

export async function readLocationExtractionResponseV1(scope: WorkspaceScope, runId: number, responseHash: string) {
  const run = await readLocationExtractionRunV1(scope, runId)
  if (!run.responses.some(response => response.responseHash === responseHash)) throw new SfProjectCopyError('/source_6c32021db964d9e526db99c5', '该地点提取运行没有指定原答。')
  const body = JSON.parse(await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind: 'raw-response', contentHash: responseHash }))
  if (!body || typeof body.raw !== 'string' || !Number.isInteger(body.callIndex) || body.callIndex < 0) throw new SfProjectCopyError('/source_a957b30ef7ae1d91da5400c1', '地点提取原答工件无效。')
  return { raw: body.raw as string, callIndex: body.callIndex as number, snapshot: run.snapshot }
}

function formalItem(location: ExtractedLocation, sortOrder: number): LocationExtractionFormalItemV1 {
  return {
    name: location.name, tags: location.tags,
    description: location.description, significance: location.significance,
    parentId: null, sortOrder,
  }
}

function formalMatches(item: LocationExtractionFormalItemV1, row: Record<string, any> | undefined): boolean {
  return !!row?.id
    && row.name === item.name
    && row.tags === JSON.stringify(item.tags)
    && row.description === item.description
    && row.significance === item.significance
    && (row.parentId ?? null) === null
    && Number(row.sortOrder ?? 0) === item.sortOrder
}

function stableLocationMatches(left: StableLocationV1, right: StableLocationV1 | undefined): boolean {
  return !!right
    && left.id === right.id
    && left.name === right.name
    && left.tags === right.tags
    && left.description === right.description
    && left.significance === right.significance
    && left.parentId === right.parentId
    && left.sortOrder === right.sortOrder
}

async function adoptionFreshness(input: {
  scope: WorkspaceScope
  candidate: LocationExtractionCandidateV1
  intent?: LocationExtractionAdoptionIntentV1 | null
  requireFormalItems?: boolean
}): Promise<{
  fresh: boolean
  rows: StableLocationV1[]
  selectedRows: Array<StableLocationV1 | undefined>
  source?: PreparedSourcesV1
}> {
  let source: PreparedSourcesV1 | undefined
  let upstreamFresh = false
  try {
    source = await prepareSources(input.scope, input.candidate.plan.instructionLocale ?? 'zh-CN')
    upstreamFresh = source.promptTemplateHash === input.candidate.plan.promptTemplateHash
      && source.chapterSourceHash === input.candidate.plan.chapterSourceHash
  } catch {
    upstreamFresh = false
  }
  const rows = stableLocations(await readOwnedRows<any>(input.scope, 'importantLocations', { owner: 'world' }))
  const originalById = new Map(input.candidate.plan.originalLocations.map(location => [location.id, location]))
  const formalByName = new Map((input.intent?.formalItems ?? []).map(item => [item.name.toLocaleLowerCase(), item]))
  const originalsFresh = input.candidate.plan.originalLocations.every(original => stableLocationMatches(
    original, rows.find(row => row.id === original.id),
  ))
  const extras = rows.filter(row => !originalById.has(row.id))
  const extrasAllowed = extras.every(row => {
    const item = formalByName.get(row.name.toLocaleLowerCase())
    return !!item && formalMatches(item, row)
  })
  const selectedRows = (input.intent?.formalItems ?? []).map(item => rows.find(row => row.name === item.name))
  const formalFresh = !input.requireFormalItems
    || selectedRows.every((row, index) => formalMatches(input.intent!.formalItems[index], row))
  return { fresh: upstreamFresh && originalsFresh && extrasAllowed && formalFresh, rows, selectedRows, source }
}

export async function verifyLocationExtractionAdoptionV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const receiptHash = snapshot.projection.terminalReceiptHash
  if (snapshot.projection.state !== 'completed' || !receiptHash) return null
  const { intent } = await latestState(scope, runId)
  if (!intent) return null
  const verified = await adoptionFreshness({ scope, candidate: intent.candidate, intent, requireFormalItems: true })
  const adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, formal: verified.selectedRows.map(row => row ?? null) })
  if (!verified.fresh || adoptionHash !== snapshot.projection.steps[LOCATION_EXTRACTION_STEP_ID_V1]?.adoptionHash) return null
  return { receiptHash, candidateHash: intent.candidate.candidateHash, selectedIndexes: intent.selectedIndexes,
    locationIds: verified.selectedRows.map(row => row!.id) }
}

async function assertAdoptionFresh(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  candidate: LocationExtractionCandidateV1
  intent?: LocationExtractionAdoptionIntentV1 | null
}): Promise<AgentRunSnapshotV1> {
  if ((await adoptionFreshness(input)).fresh) return input.snapshot
  if (input.snapshot.projection.state === 'awaiting_confirmation' || input.snapshot.projection.state === 'running') {
    const snapshot = await append(input.scope, input.snapshot, 'candidate.staled', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1,
      candidateHash: input.candidate.candidateHash,
      reason: 'location-extraction-source-or-location-baseline-changed',
    })
    throw Object.assign(new SfProjectCopyError("/source_6679f11d34830bc7d3597a7d", '已写正文、已有地点或候选正式状态已变化，请重新提取。'), { snapshot })
  }
  throw new SfProjectCopyError("/source_c91fcb2f826342a65e0ce21f", '地点提取采纳基线已变化。')
}

export async function adoptLocationExtractionCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  selectedIndexes: number[]
  expectedLastSequence?: number
  assertCommitAuthority?: () => Promise<void>
  onDurableBoundary?: (boundary: LocationExtractionAdoptionBoundaryV1, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; written: number }> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  if (input.expectedLastSequence !== undefined && input.expectedLastSequence !== snapshot.projection.lastSequence) throw new SfProjectCopyError('/source_e63731a5d34f5ae2760b8fe9', '地点提取运行已推进。')
  await input.assertCommitAuthority?.()
  const state = await latestState(input.scope, input.runId)
  const candidate = state.candidate ?? state.intent?.candidate
  if (!candidate) throw new SfProjectCopyError("/source_a735003d5ee684289c167ef6", '地点候选不在可采纳状态。')
  let intent = state.intent
  const indexes = [...new Set(input.selectedIndexes)].sort((left, right) => left - right)
  if (!indexes.length || indexes.some(index => !Number.isInteger(index) || index < 0 || index >= candidate.locations.length)) {
    throw new SfProjectCopyError("/source_b166dc06fb001f017d8ed452", '请选择有效的地点候选。')
  }
  if (intent && !sameValue(intent.selectedIndexes, indexes)) throw new SfProjectCopyError("/source_ce1114e0f802216190878ace", '地点采纳选择与冻结意图不一致。')
  const step = snapshot.projection.steps[LOCATION_EXTRACTION_STEP_ID_V1]
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash && intent) {
    const freshness = await adoptionFreshness({
      scope: input.scope, candidate, intent, requireFormalItems: true,
    })
    const adoptionHash = await hashCanonicalValue({
      intentHash: intent.intentHash,
      formal: freshness.selectedRows.map(row => row ?? null),
    })
    if (!freshness.fresh || adoptionHash !== step?.adoptionHash) {
      snapshot = await staleAgentRunVerificationV1({
        scope: input.scope, runId: snapshot.run.id, reason: 'location-extraction-terminal-evidence-stale',
      })
      await append(input.scope, snapshot, 'candidate.staled', {
        stepId: LOCATION_EXTRACTION_STEP_ID_V1, candidateHash: candidate.candidateHash,
        reason: 'location-extraction-terminal-evidence-stale',
      })
      throw new SfProjectCopyError("/source_faf198be8741698c5043aff5", '地点提取完成回执已过期。')
    }
    return { snapshot, receiptHash: snapshot.projection.terminalReceiptHash, written: intent.formalItems.length }
  }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    snapshot = await assertAdoptionFresh({ scope: input.scope, snapshot, candidate })
    if (!intent) {
      const formalItems = indexes.map((index, order) => formalItem(
        candidate.locations[index], candidate.plan.originalLocations.length + order,
      ))
      const body = {
        version: 1 as const, kind: 'location-extraction-adoption-intent' as const, portable: false as const,
        candidate, selectedIndexes: indexes, formalItems,
      }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: intent })
      snapshot = saved.snapshot
      await input.onDurableBoundary?.('intent.checkpoint', snapshot)
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, candidateHash: candidate.candidateHash, decision: 'adopt',
    }, input.assertCommitAuthority)
    await input.onDurableBoundary?.('confirmation.recorded', snapshot)
    snapshot = await append(input.scope, snapshot, 'adoption.started', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, candidateHash: candidate.candidateHash, intentHash: intent.intentHash,
    })
    await input.onDurableBoundary?.('adoption.started', snapshot)
  } else if (step?.confirmation !== 'adopt' || !intent) {
    throw new SfProjectCopyError("/source_d6cc9e14c1b9ec1c31994d72", '地点候选不在可恢复采纳状态。')
  }

  let adoptionHash = snapshot.projection.steps[LOCATION_EXTRACTION_STEP_ID_V1]?.adoptionHash
  if (!adoptionHash) {
    snapshot = await assertAdoptionFresh({ scope: input.scope, snapshot, candidate, intent })
    let currentRows = await readOwnedRows<any>(input.scope, 'importantLocations', { owner: 'world' })
    if (!intent.formalItems.every(item => formalMatches(item, currentRows.find(row => row.name === item.name)))) {
      const request = {
        projectId: input.scope.projectId, scope: input.scope,
        target: 'importantLocations', mode: 'add-many' as const, data: intent.formalItems,
      }
      const assertCommitAuthority = input.assertCommitAuthority
      const verified = assertCommitAuthority ? await adoptionFreshness({ scope: input.scope, candidate, intent }) : undefined
      if (verified && !verified.fresh) throw new SfProjectCopyError('/source_7e3bbdf362e23172e2c34320', '待采纳地点的原生状态已变化。')
      const result = assertCommitAuthority ? await db.transaction('rw', scopeTransactionTables(
        ...adoptionTransactionTablesV1('importantLocations', undefined, { callerOwned: true }), db.chapters,
      ), async () => {
        await assertCommitAuthority()
        const basis = await readOwnedRows<any>(input.scope, 'importantLocations', { owner: 'world' })
        const chapters = await readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' })
        if (!sameValue(stableLocations(basis), verified!.rows) || !sameValue(chapterWriteBasis(chapters), verified!.source?.chapterWriteBasis)) {
          throw new SfProjectCopyError('/source_7e3bbdf362e23172e2c34320', '待采纳地点的原生状态已变化。')
        }
        const transaction = Dexie.currentTransaction
        if (!transaction?.active) throw new SfProjectCopyError('/source_eb6f8a417f0d5d07719c0432', '缺少原生地点采纳事务。')
        const applied = await Dexie.Promise.resolve(adopt(request, { transaction }))
        if (!transaction.active || Dexie.currentTransaction !== transaction) throw new SfProjectCopyError('/source_fda06783a68c8a4e4a6515ea', '原生地点采纳事务已失效。')
        if (applied.written.length !== intent!.formalItems.length || applied.unknown.length || applied.typeErrors.length || applied.fkErrors.length || applied.skipped.length) {
          throw new SfProjectCopyError2("/source_2e293dc8761c99bb54b83efb", '地点采纳未完整通过注册表校验。')
        }
        await assertCommitAuthority()
        return applied
      }) : await adopt(request)
      if (result.unknown.length || result.typeErrors.length || result.fkErrors.length || result.skipped.length) {
        throw new SfProjectCopyError("/source_2e293dc8761c99bb54b83efb", '地点采纳未完整通过注册表校验。')
      }
      currentRows = await readOwnedRows<any>(input.scope, 'importantLocations', { owner: 'world' })
    }
    const selectedRows = intent.formalItems.map(item => currentRows.find(row => row.name === item.name))
    if (selectedRows.some((row, index) => !formalMatches(intent!.formalItems[index], row))) {
      throw new SfProjectCopyError("/source_b28b09e3b40d446a2e4648c1", '地点采纳后正式状态与冻结意图不一致。')
    }
    await input.onDurableBoundary?.('formal.written', snapshot)
    adoptionHash = await hashCanonicalValue({
      intentHash: intent.intentHash,
      formal: selectedRows.map(row => stableLocation(row)),
    })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, candidateHash: candidate.candidateHash, adoptionHash,
    })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  const terminalFreshness = await adoptionFreshness({
    scope: input.scope, candidate, intent, requireFormalItems: true,
  })
  const selectedRows = terminalFreshness.selectedRows
  if (!terminalFreshness.fresh) {
    snapshot = await append(input.scope, snapshot, 'candidate.staled', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, candidateHash: candidate.candidateHash,
      reason: 'location-extraction-source-or-formal-state-changed-before-terminal',
    })
    throw new SfProjectCopyError("/source_ad217bb373405d6043b5c215", '地点提取上游或正式状态在采纳后、终验前发生变化。')
  }
  if (snapshot.projection.steps[LOCATION_EXTRACTION_STEP_ID_V1]?.status === 'running') {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1, attempt: 1, outputHash: adoptionHash,
    })
    await input.onDurableBoundary?.('step.succeeded', snapshot)
  }
  if (snapshot.projection.state === 'running') {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: LOCATION_EXTRACTION_VERIFIER_SET_V1,
    })
    await input.onDurableBoundary?.('verification.started', snapshot)
  }
  const postStateHash = await hashCanonicalValue(selectedRows)
  const contextManifestHashes = [
    candidate.plan.existingContextManifestHash,
    ...new Set(candidate.plan.chunks.map(chunk => chunk.contextManifestHash)),
  ]
  const receipt = await createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation,
    contractHash: snapshot.projection.contractHash,
    contextManifestHashes, candidateHashes: [candidate.candidateHash], adoptionEventIds: [],
    postStateHash, verifierSetVersion: LOCATION_EXTRACTION_VERIFIER_SET_V1,
    criteria: [
      { id: 'locations.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'locations.author', status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: 'locations.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ], acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, receiptHash: receipt.receiptHash, written: intent.formalItems.length }
}

export async function abandonLocationExtractionV1(input: {
  scope: WorkspaceScope
  runId: number
  expectedLastSequence?: number
  assertCommitAuthority?: () => Promise<void>
}): Promise<AgentRunSnapshotV1> {
  let snapshot = await readAgentRunV1(input.scope, input.runId)
  if (input.expectedLastSequence !== undefined && input.expectedLastSequence !== snapshot.projection.lastSequence) throw new SfProjectCopyError('/source_e63731a5d34f5ae2760b8fe9', '地点提取运行已推进。')
  if (snapshot.projection.state === 'completed' || snapshot.projection.state === 'cancelled' || snapshot.projection.state === 'failed') {
    return snapshot
  }
  if (snapshot.projection.state === 'awaiting_confirmation') {
    const state = await latestState(input.scope, input.runId)
    if (!state.candidate) throw new SfProjectCopyError("/source_0e908b9491553ee3d22cbc42", '地点候选检查点无效。')
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: LOCATION_EXTRACTION_STEP_ID_V1,
      candidateHash: state.candidate.candidateHash,
      decision: 'reject',
    }, input.assertCommitAuthority)
  }
  return append(input.scope, snapshot, 'run.cancelled', { reason: 'author-abandoned-location-extraction' }, input.assertCommitAuthority)
}
