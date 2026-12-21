import { projectCopyParts as diagnosticParts } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import type { TtrpgOpenAudience } from './open-contract'
import * as p from './open-contract-parse'

export type TtrpgNarrativeMemoryReliabilityV1 = 'observed' | 'hearsay' | 'belief'
export type TtrpgNarrativeMemoryAudienceV1 = TtrpgOpenAudience

export interface TtrpgNarrativeMemoryV1 {
  id?: number
  projectId: number
  worldGroupId: number | null
  worldId: number
  workId: number
  sessionId: number
  revisionKey: string
  observerKey: string | null
  reliability: TtrpgNarrativeMemoryReliabilityV1
  audience: TtrpgNarrativeMemoryAudienceV1
  knownBy: string[]
  summary: string
  fromEventSequence: number
  toEventSequence: number
  sourceSessionId: number | null
  derivedFromHash: string
  stale: boolean
  updatedAt: number
}

export interface TtrpgNarrativeMemoryViewerV1 {
  audience?: TtrpgNarrativeMemoryAudienceV1
  actorKey?: string | null
  observerKey?: string | null
  sessionId?: number
  revisionKey?: string
  fromEventSequence?: number
  toEventSequence?: number
  eventSequence?: number
  currentEventSequence?: number
  throughSequence?: number
  derivedFromHash?: string
  sourceLineageHash?: string
}

export interface TtrpgNarrativeMemoryMarkStaleOptionsV1 {
  throughSequence?: number
  checkpointSequence?: number
  eventSequence?: number
  currentEventSequence?: number
  derivedFromHash?: string
  sourceLineageHash?: string
  updatedAt?: number
}

export interface TtrpgNarrativeMemoryBranchCloneInputV1 {
  memories: readonly unknown[]
  childSessionId: number
  throughSequence: number
}

const MEMORY_FIELDS = [
  'projectId',
  'worldGroupId',
  'worldId',
  'workId',
  'sessionId',
  'revisionKey',
  'observerKey',
  'reliability',
  'audience',
  'knownBy',
  'summary',
  'fromEventSequence',
  'toEventSequence',
  'sourceSessionId',
  'derivedFromHash',
  'stale',
  'updatedAt',
] as const

const MEMORY_FIELDS_WITH_ID = ['id', ...MEMORY_FIELDS] as const
const RELIABILITIES = ['observed', 'hearsay', 'belief'] as const
const AUDIENCES = ['gm-only', 'party', 'private', 'public'] as const
const AUDIENCE_RANK: Readonly<Record<TtrpgOpenAudience, number>> = {
  public: 0,
  party: 1,
  private: 2,
  'gm-only': 3,
}
const MAX_SAFE_SEQUENCE = Number.MAX_SAFE_INTEGER
const MAX_COLLECTION_SIZE = 10_000

function fail(message: string | SfProjectCopyFragment): never {
  return p.fail(((sfForwardedP0) => new SfForwardedCopy("/source_12e0611dabaeb07c8bcc5493",`[ttrpg-narrative-memory] ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfCopyParameter(message)))
}

function integer(value: unknown, label: string | SfProjectCopyFragment): number {
  if (
    typeof value !== 'number'
    || !Number.isSafeInteger(value)
    || value < 0
    || value > MAX_SAFE_SEQUENCE
  ) {
    return fail(((sfDetailP0)=>new SfProjectCopyText("/source_d0dc5c6f1f16bbb9bc47ed90",`${sfDetailP0}: 必须是非负安全整数`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  }
  return value
}

function timestamp(value: unknown, label: string | SfProjectCopyFragment): number {
  return integer(value, label)
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key)
}

function cloneMemory(memory: TtrpgNarrativeMemoryV1): TtrpgNarrativeMemoryV1 {
  const clone: TtrpgNarrativeMemoryV1 = {
    ...memory,
    knownBy: [...memory.knownBy],
  }
  return clone
}

function parseMemory(value: unknown, label: string | SfProjectCopyFragment): TtrpgNarrativeMemoryV1 {
  const row = p.object(p.json(value), label)
  const hasId = hasOwn(row, 'id')
  p.exact(row, hasId ? MEMORY_FIELDS_WITH_ID : MEMORY_FIELDS, label)

  const projectId = integer(row.projectId, sfCopyPath(["",".projectId"],[sfCopyParameter(label)]))
  const worldGroupId = p.nullable(row.worldGroupId, integer, diagnosticParts([label, '.worldGroupId']))
  const worldId = integer(row.worldId, sfCopyPath(["",".worldId"],[sfCopyParameter(label)]))
  const workId = integer(row.workId, sfCopyPath(["",".workId"],[sfCopyParameter(label)]))
  const sessionId = integer(row.sessionId, sfCopyPath(["",".sessionId"],[sfCopyParameter(label)]))
  const revisionKey = p.key(row.revisionKey, diagnosticParts([label, '.revisionKey']))
  const observerKey = p.nullable(row.observerKey, p.key, diagnosticParts([label, '.observerKey']))
  const reliability = p.oneOf(row.reliability, RELIABILITIES, diagnosticParts([label, '.reliability']))
  const audience = p.oneOf(row.audience, AUDIENCES, diagnosticParts([label, '.audience']))
  const knownBy = p.keys(row.knownBy, diagnosticParts([label, '.knownBy']), 256, 0)
  const summary = p.text(row.summary, diagnosticParts([label, '.summary']), 20_000)
  const fromEventSequence = integer(row.fromEventSequence, sfCopyPath(["",".fromEventSequence"],[sfCopyParameter(label)]))
  const toEventSequence = integer(row.toEventSequence, sfCopyPath(["",".toEventSequence"],[sfCopyParameter(label)]))
  const sourceSessionId = p.nullable(
    row.sourceSessionId,
    (candidate, nestedLabel) => integer(candidate, nestedLabel),
    diagnosticParts([label, '.sourceSessionId']),
  )
  const derivedFromHash = p.hash(row.derivedFromHash, diagnosticParts([label, '.derivedFromHash']))
  const stale = p.bool(row.stale, diagnosticParts([label, '.stale']))
  const updatedAt = timestamp(row.updatedAt, sfCopyPath(["",".updatedAt"],[sfCopyParameter(label)]))

  if (fromEventSequence > toEventSequence) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_6e0769a74222e7381844c766",`${sfDetailP02}.fromEventSequence 不得大于 toEventSequence`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
  if ((reliability === 'hearsay' || reliability === 'belief') && observerKey === null) {
    fail(((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_ea00a44aa0755894c5644858",`${sfDetailP03}.${sfDetailP1} 必须有 observerKey`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(reliability)))
  }
  if (audience === 'private' && knownBy.length === 0) {
    fail(((sfDetailP04)=>new SfProjectCopyText("/source_52e2825919fec78ea07e4ba8",`${sfDetailP04}.private 必须有 knownBy`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  }

  const memory: TtrpgNarrativeMemoryV1 = {
    projectId,
    worldGroupId,
    worldId,
    workId,
    sessionId,
    revisionKey,
    observerKey,
    reliability,
    audience,
    knownBy,
    summary,
    fromEventSequence,
    toEventSequence,
    sourceSessionId,
    derivedFromHash,
    stale,
    updatedAt,
  }
  if (hasId) memory.id = integer(row.id, sfCopyPath(["",".id"],[sfCopyParameter(label)]))
  return memory
}

export function parseTtrpgNarrativeMemoryV1(value: unknown): TtrpgNarrativeMemoryV1 {
  return parseMemory(value, 'narrativeMemory')
}

function assertNoDuplicateRevision(
  memories: readonly TtrpgNarrativeMemoryV1[],
  candidate: TtrpgNarrativeMemoryV1,
): void {
  if (memories.some(memory =>
    memory.sessionId === candidate.sessionId
    && memory.revisionKey === candidate.revisionKey,
  )) {
    fail(((sfDetailP05,sfDetailP12)=>new SfProjectCopyText("/source_56c1747fe48f3c118f786695",`session ${sfDetailP05} 的 revisionKey 已存在:${sfDetailP12}`,{p0:sfDetailP05,p1:sfDetailP12}))(sfCopyParameter(candidate.sessionId),sfCopyParameter(candidate.revisionKey)))
  }
}

function parseRecordEnvelope(value: unknown): {
  memory: TtrpgNarrativeMemoryV1
  existingMemories: TtrpgNarrativeMemoryV1[]
  currentEventSequence: number | null
  sourceLineageHash: string | null
} {
  const row = p.object(value, 'narrativeMemoryRecord')
  const allowed = ['memory', 'existingMemories', 'currentEventSequence', 'sourceLineageHash'] as const
  if (Object.keys(row).some(key => !allowed.includes(key as typeof allowed[number]))) {
    fail(new SfProjectCopyText("/source_fc6e3ac70320de8b67f0c10c",'narrativeMemoryRecord: 字段不精确'))
  }
  if (!hasOwn(row, 'memory')) fail(new SfProjectCopyText("/source_b73c480d6d1fc6bf67f5454e",'narrativeMemoryRecord.memory 缺失'))

  const existingMemories = hasOwn(row, 'existingMemories')
    ? p.list(row.existingMemories, 'narrativeMemoryRecord.existingMemories', (candidate, label) =>
      parseMemory(candidate, label), MAX_COLLECTION_SIZE, 0)
    : []
  const currentEventSequence = hasOwn(row, 'currentEventSequence')
    ? integer(row.currentEventSequence, 'narrativeMemoryRecord.currentEventSequence')
    : null
  const sourceLineageHash = hasOwn(row, 'sourceLineageHash')
    ? p.hash(row.sourceLineageHash, 'narrativeMemoryRecord.sourceLineageHash')
    : null
  return {
    memory: parseMemory(row.memory, 'narrativeMemoryRecord.memory'),
    existingMemories,
    currentEventSequence,
    sourceLineageHash,
  }
}

function recordMemory(
  value: unknown,
  existingMemories: readonly TtrpgNarrativeMemoryV1[] = [],
  currentEventSequence: number | null = null,
  sourceLineageHash: string | null = null,
): TtrpgNarrativeMemoryV1 {
  const memory = parseMemory(value, 'narrativeMemory')
  if (memory.stale) fail(new SfProjectCopyText("/source_5402cb990eb5da38460114db",'新记录不得直接写入 stale 记忆'))
  if (
    currentEventSequence !== null
    && memory.toEventSequence > currentEventSequence
  ) {
    fail(new SfProjectCopyText("/source_396231db5f34976699c8b109",'记忆区间超出当前 event sequence'))
  }
  if (
    sourceLineageHash !== null
    && memory.derivedFromHash !== sourceLineageHash
  ) {
    fail(new SfProjectCopyText("/source_db32b9235bf9f6485ebe5733",'记忆 derivedFromHash 与当前血缘不匹配'))
  }
  assertNoDuplicateRevision(existingMemories, memory)
  return cloneMemory(memory)
}

export function recordTtrpgNarrativeMemoryV1(input: unknown): TtrpgNarrativeMemoryV1
export function recordTtrpgNarrativeMemoryV1(
  memories: readonly unknown[],
  input: unknown,
): TtrpgNarrativeMemoryV1[]
export function recordTtrpgNarrativeMemoryV1(
  input: unknown,
  secondInput?: unknown,
): TtrpgNarrativeMemoryV1 | TtrpgNarrativeMemoryV1[] {
  if (Array.isArray(input)) {
    if (secondInput === undefined) fail(new SfProjectCopyText("/source_e26e21d4aa0d11347e008202",'批量记录缺少 memory'))
    const existingMemories = input.map((candidate, index) =>
      parseMemory(candidate, `narrativeMemories[${index}]`))
    const memory = recordMemory(secondInput, existingMemories)
    return [...existingMemories.map(cloneMemory), memory]
  }

  const candidate = p.object(input, 'narrativeMemoryRecordInput')
  if (hasOwn(candidate, 'memory')) {
    const envelope = parseRecordEnvelope(candidate)
    return recordMemory(
      envelope.memory,
      envelope.existingMemories,
      envelope.currentEventSequence,
      envelope.sourceLineageHash,
    )
  }
  return recordMemory(input)
}

function parseSequenceOption(
  row: Record<string, unknown>,
  keys: readonly string[],
  label: string,
): number | null {
  const values = keys
    .filter(key => hasOwn(row, key))
    .map(key => integer(row[key], `${label}.${key}`))
  if (values.length === 0) return null
  if (values.some(value => value !== values[0])) {
    fail(((sfDetailP06)=>new SfProjectCopyText("/source_ad3f88b9e57d1808a319c6c6",`${sfDetailP06}: 等价 event sequence 参数不一致`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  }
  return values[0]
}

function parseHashOption(
  row: Record<string, unknown>,
  keys: readonly string[],
  label: string,
): string | null {
  const values = keys
    .filter(key => hasOwn(row, key))
    .map(key => p.hash(row[key], `${label}.${key}`))
  if (values.length === 0) return null
  if (values.some(value => value !== values[0])) {
    fail(((sfDetailP07)=>new SfProjectCopyText("/source_a6262f32e9087296b85992b0",`${sfDetailP07}: 等价 lineage hash 参数不一致`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  }
  return values[0]
}

function parseViewer(value: unknown): TtrpgNarrativeMemoryViewerV1 | undefined {
  if (value == null) return undefined
  const row = p.object(value, 'narrativeMemoryViewer')
  const allowed = [
    'audience',
    'actorKey',
    'observerKey',
    'sessionId',
    'revisionKey',
    'fromEventSequence',
    'toEventSequence',
    'eventSequence',
    'currentEventSequence',
    'throughSequence',
    'derivedFromHash',
    'sourceLineageHash',
  ] as const
  if (Object.keys(row).some(key => !allowed.includes(key as typeof allowed[number]))) {
    fail(new SfProjectCopyText("/source_748afd12c7f483df2531411b",'narrativeMemoryViewer: 字段不精确'))
  }

  const audience = hasOwn(row, 'audience')
    ? p.oneOf(row.audience, AUDIENCES, 'narrativeMemoryViewer.audience')
    : undefined
  const actorKey = hasOwn(row, 'actorKey')
    ? p.nullable(row.actorKey, p.key, 'narrativeMemoryViewer.actorKey')
    : undefined
  const observerKey = hasOwn(row, 'observerKey')
    ? p.nullable(row.observerKey, p.key, 'narrativeMemoryViewer.observerKey')
    : undefined
  if (actorKey !== undefined && observerKey !== undefined && actorKey !== observerKey) {
    fail(new SfProjectCopyText("/source_1e2542466db5cd404604deb9",'narrativeMemoryViewer.actorKey 与 observerKey 不一致'))
  }
  const eventSequence = parseSequenceOption(
    row,
    ['eventSequence', 'currentEventSequence', 'throughSequence'],
    'narrativeMemoryViewer',
  )
  const fromEventSequence = hasOwn(row, 'fromEventSequence')
    ? integer(row.fromEventSequence, 'narrativeMemoryViewer.fromEventSequence')
    : undefined
  const toEventSequence = hasOwn(row, 'toEventSequence')
    ? integer(row.toEventSequence, 'narrativeMemoryViewer.toEventSequence')
    : undefined
  const upperBound = toEventSequence ?? eventSequence
  if (fromEventSequence !== undefined && upperBound !== null && fromEventSequence > upperBound) {
    fail(new SfProjectCopyText("/source_2caa101fa78f394c04996855",'narrativeMemoryViewer.fromEventSequence 不得大于上界'))
  }
  const derivedFromHash = parseHashOption(
    row,
    ['derivedFromHash', 'sourceLineageHash'],
    'narrativeMemoryViewer',
  )
  return {
    audience,
    actorKey: actorKey ?? observerKey,
    sessionId: hasOwn(row, 'sessionId')
      ? integer(row.sessionId, 'narrativeMemoryViewer.sessionId')
      : undefined,
    revisionKey: hasOwn(row, 'revisionKey')
      ? p.key(row.revisionKey, 'narrativeMemoryViewer.revisionKey')
      : undefined,
    fromEventSequence,
    toEventSequence,
    eventSequence: eventSequence ?? undefined,
    derivedFromHash: derivedFromHash ?? undefined,
  }
}

function memoryVisibleToViewer(
  memory: TtrpgNarrativeMemoryV1,
  viewer: TtrpgNarrativeMemoryViewerV1 | undefined,
): boolean {
  if (viewer === undefined || viewer.audience === undefined) return true
  if (viewer.audience === 'gm-only') return true
  if (AUDIENCE_RANK[memory.audience] > AUDIENCE_RANK[viewer.audience]) return false
  if (memory.audience === 'private') {
    return viewer.actorKey !== undefined
      && viewer.actorKey !== null
      && memory.knownBy.includes(viewer.actorKey)
  }
  return true
}

function memoryInEventRange(
  memory: TtrpgNarrativeMemoryV1,
  viewer: TtrpgNarrativeMemoryViewerV1 | undefined,
): boolean {
  if (viewer === undefined) return true
  const lowerBound = viewer.fromEventSequence
  const upperBound = viewer.toEventSequence ?? viewer.eventSequence
  if (lowerBound !== undefined && memory.fromEventSequence < lowerBound) return false
  if (upperBound !== undefined && memory.toEventSequence > upperBound) return false
  return true
}

function compareMemories(
  left: TtrpgNarrativeMemoryV1,
  right: TtrpgNarrativeMemoryV1,
): number {
  return left.fromEventSequence - right.fromEventSequence
    || left.toEventSequence - right.toEventSequence
    || left.revisionKey.localeCompare(right.revisionKey)
    || left.sessionId - right.sessionId
    || (left.id ?? -1) - (right.id ?? -1)
}

function recallMemories(
  values: readonly unknown[],
  viewer: TtrpgNarrativeMemoryViewerV1 | undefined,
): TtrpgNarrativeMemoryV1[] {
  return values
    .map((value, index) => parseMemory(value, `narrativeMemories[${index}]`))
    .filter(memory => !memory.stale)
    .filter(memory => viewer?.sessionId === undefined || memory.sessionId === viewer.sessionId)
    .filter(memory => viewer?.revisionKey === undefined || memory.revisionKey === viewer.revisionKey)
    .filter(memory => viewer?.derivedFromHash === undefined
      || memory.derivedFromHash === viewer.derivedFromHash)
    .filter(memory => memoryVisibleToViewer(memory, viewer))
    .filter(memory => memoryInEventRange(memory, viewer))
    .sort(compareMemories)
    .map(cloneMemory)
}

export function recallTtrpgNarrativeMemoryV1(
  memories: readonly unknown[],
  viewer?: unknown,
): TtrpgNarrativeMemoryV1[]
export function recallTtrpgNarrativeMemoryV1(input: unknown): TtrpgNarrativeMemoryV1[]
export function recallTtrpgNarrativeMemoryV1(
  input: unknown,
  viewerInput?: unknown,
): TtrpgNarrativeMemoryV1[] {
  if (Array.isArray(input)) {
    return recallMemories(input, parseViewer(viewerInput))
  }

  const row = p.object(input, 'narrativeMemoryRecall')
  const allowed = ['memories', 'viewer'] as const
  if (Object.keys(row).some(key => !allowed.includes(key as typeof allowed[number]))) {
    fail(new SfProjectCopyText("/source_7913c714022b2239410329c2",'narrativeMemoryRecall: 字段不精确'))
  }
  if (!hasOwn(row, 'memories')) fail(new SfProjectCopyText("/source_6b77b4de82a56861fff52bab",'narrativeMemoryRecall.memories 缺失'))
  const memories = p.list(row.memories, 'narrativeMemoryRecall.memories', (candidate, label) =>
    parseMemory(candidate, label), MAX_COLLECTION_SIZE, 0)
  return recallMemories(memories, parseViewer(row.viewer))
}

export function isTtrpgNarrativeMemoryRuleEligibleV1(value: unknown): boolean {
  parseMemory(value, 'narrativeMemory')
  // A human-confirmed synopsis is still prose. Rules/evidence use their own actual ledgers.
  return false
}

function parseMarkStaleOptions(value: unknown): {
  throughSequence: number | null
  derivedFromHash: string | null
  updatedAt: number | null
} {
  const row = p.object(value, 'narrativeMemoryStale')
  const allowed = [
    'throughSequence',
    'checkpointSequence',
    'eventSequence',
    'currentEventSequence',
    'derivedFromHash',
    'sourceLineageHash',
    'updatedAt',
  ] as const
  if (Object.keys(row).some(key => !allowed.includes(key as typeof allowed[number]))) {
    fail(new SfProjectCopyText("/source_c084e9b102230029eed16260",'narrativeMemoryStale: 字段不精确'))
  }
  const throughSequence = parseSequenceOption(
    row,
    ['throughSequence', 'checkpointSequence', 'eventSequence', 'currentEventSequence'],
    'narrativeMemoryStale',
  )
  const derivedFromHash = parseHashOption(
    row,
    ['derivedFromHash', 'sourceLineageHash'],
    'narrativeMemoryStale',
  )
  if (throughSequence === null && derivedFromHash === null) {
    fail(new SfProjectCopyText("/source_a54fd3f7865c6c95a1b22bdc",'narrativeMemoryStale 必须提供切点或 derivedFromHash'))
  }
  return {
    throughSequence,
    derivedFromHash,
    updatedAt: hasOwn(row, 'updatedAt')
      ? timestamp(row.updatedAt, 'narrativeMemoryStale.updatedAt')
      : null,
  }
}

function markMemoryStale(
  value: unknown,
  options: {
    throughSequence: number | null
    derivedFromHash: string | null
    updatedAt: number | null
  },
): TtrpgNarrativeMemoryV1 {
  const memory = parseMemory(value, 'narrativeMemory')
  const outsideCutPoint = options.throughSequence !== null
    && (
      memory.fromEventSequence > options.throughSequence
      || memory.toEventSequence > options.throughSequence
    )
  const lineageChanged = options.derivedFromHash !== null
    && memory.derivedFromHash !== options.derivedFromHash
  if (!outsideCutPoint && !lineageChanged) return cloneMemory(memory)
  return {
    ...cloneMemory(memory),
    stale: true,
    updatedAt: options.updatedAt ?? memory.updatedAt,
  }
}

export function markTtrpgNarrativeMemoryStaleV1(
  memories: readonly unknown[],
  options: TtrpgNarrativeMemoryMarkStaleOptionsV1,
): TtrpgNarrativeMemoryV1[]
export function markTtrpgNarrativeMemoryStaleV1(
  memory: unknown,
  options: TtrpgNarrativeMemoryMarkStaleOptionsV1,
): TtrpgNarrativeMemoryV1
export function markTtrpgNarrativeMemoryStaleV1(input: unknown): TtrpgNarrativeMemoryV1 | TtrpgNarrativeMemoryV1[]
export function markTtrpgNarrativeMemoryStaleV1(
  input: unknown,
  optionsInput?: unknown,
): TtrpgNarrativeMemoryV1 | TtrpgNarrativeMemoryV1[] {
  if (Array.isArray(input)) {
    if (optionsInput === undefined) fail(new SfProjectCopyText("/source_6d5b704e2eba4571443a37dd",'批量标 stale 缺少边界'))
    const options = parseMarkStaleOptions(optionsInput)
    return input.map(value => markMemoryStale(value, options))
  }

  if (optionsInput !== undefined) {
    return markMemoryStale(input, parseMarkStaleOptions(optionsInput))
  }

  const row = p.object(input, 'narrativeMemoryStaleInput')
  const allowed = ['memory', 'memories', ...[
    'throughSequence',
    'checkpointSequence',
    'eventSequence',
    'currentEventSequence',
    'derivedFromHash',
    'sourceLineageHash',
    'updatedAt',
  ]] as const
  if (Object.keys(row).some(key => !allowed.includes(key as typeof allowed[number]))) {
    fail(new SfProjectCopyText("/source_84b4e6e3161e1b93c1b93908",'narrativeMemoryStaleInput: 字段不精确'))
  }
  const hasMemory = hasOwn(row, 'memory')
  const hasMemories = hasOwn(row, 'memories')
  if (hasMemory === hasMemories) fail(new SfProjectCopyText("/source_1c024f1a2879320a044c4410",'必须且只能提供 memory 或 memories'))
  const optionRow: Record<string, unknown> = {}
  for (const key of Object.keys(row)) {
    if (key !== 'memory' && key !== 'memories') optionRow[key] = row[key]
  }
  const options = parseMarkStaleOptions(optionRow)
  if (hasMemory) return markMemoryStale(row.memory, options)
  const memories = p.list(row.memories, 'narrativeMemoryStaleInput.memories', (value, label) =>
    parseMemory(value, label), MAX_COLLECTION_SIZE, 0)
  return memories.map(memory => markMemoryStale(memory, options))
}

export function cloneTtrpgNarrativeMemoriesForBranchV1(
  input: TtrpgNarrativeMemoryBranchCloneInputV1,
): TtrpgNarrativeMemoryV1[] {
  const throughSequence = integer(input.throughSequence, 'branchClone.throughSequence')
  const childSessionId = integer(input.childSessionId, 'branchClone.childSessionId')
  return input.memories
    .map((value, index) => parseMemory(value, `branchClone.memories[${index}]`))
    .filter(memory =>
      memory.fromEventSequence <= throughSequence
      && memory.toEventSequence <= throughSequence,
    )
    .map(memory => {
      const clone = cloneMemory(memory)
      delete clone.id
      clone.sessionId = childSessionId
      clone.sourceSessionId ??= memory.sessionId
      return clone
    })
}
