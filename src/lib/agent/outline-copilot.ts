import Dexie, { type Table, type Transaction } from 'dexie'
import { affirmativeAuthorActionsV1, parseAuthorOrdinalV1 } from './author-intent'
import { useAIConfigStore } from '../../stores/ai-config'
import { chat, resolveRequestConfig, type AICallMeta } from '../ai/client'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import {
  adoptGeneratedOutlineItems,
  type AdoptGeneratedOutlineItemsResult,
  type GeneratedOutlineItem,
} from '../outline/adopt-generation'
import { buildOutlineGenerationPlan } from '../outline/generation-plan'
import type { OutlineGenerationRequest } from '../outline/generation-request'
import {
  prepareOutlineGatewayAssemblyV1,
} from '../outline/gateway-context'
import { adoptionTransactionTablesV1 } from '../registry/adopt'
import type { AdoptResult, AssembleContextResult } from '../registry/types'
import {
  readOwnedRows,
  readWorkContentRevisionRowsInTransactionV1,
  resolveReadScopeLike,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import type {
  AIConfig,
  ChatMessage,
  OutlineNode,
  Project,
  Work,
  WorkspaceScope,
} from '../types'
import {
  attachAgentContextInputStateV1,
  evidenceFromContextResult,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import type { AgentContextCompressionRuntimeV1 } from './context-compression'
import {
  getDefaultAgentSkillV1,
  buildAgentSkillInputGuidanceV1,
  resolveAgentSkillV1,
  type AgentSkillExecutionModeV1,
  type AgentSkillId,
} from './skill-registry'
import { parseStructuredOutputV1 } from './structured-output-pipeline'
import {
  buildNarrativeBriefV1,
  formatNarrativeBriefForPromptV1,
  type NarrativeBriefV1,
} from './narrative-brief'
import {
  createCreativeIssueV1,
  runCreativeExecutionV1,
  type CreativeExecutionResultV1,
  type CreativeParseOutcomeV1,
  type CreativeRawModelCallV1,
} from './creative-execution'
import type { CreativeAssumptionV1, CreativeQualityModeV1 } from './creative-reliability'
import {
  parseCreativeArtifactV1,
  type CreativeArtifactV1,
} from './creative-reliability'
import type { AgentTeamBudgetTracker } from './team-budget'
import {
  contextGatewayInputStateSourceKeysV1,
  projectContextGatewayInputStateV1,
} from './context-gateway-input'
import type { ContextGatewayExecutionV1 } from '../context-gateway/execution'

export const OUTLINE_COPILOT_SOURCE_KEYS = getDefaultAgentSkillV1('outline').contextSourceKeys

export type OutlineCopilotMode = 'volumes' | 'chapters'

export interface OutlineCopilotSnapshot {
  serialized: string
  existingTitles: string[]
  startingOrder: number
  /** Frozen author-requested upper bound; absent on older candidates. */
  maxItems?: number
}

export interface OutlineCopilotInput {
  project: Project
  work: Work
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  supplementalContext: string
  inputGuidance: string
  mode: OutlineCopilotMode
  parentVolumeId: number | null
  nodes: OutlineNode[]
  volumes: OutlineNode[]
  assembled: AssembleContextResult
  narrativeBrief: NarrativeBriefV1
  snapshot: OutlineCopilotSnapshot
  config: AIConfig
  parameterValues?: Record<string, unknown>
  generationOverrides?: { temperature?: number; maxTokens?: number }
  routingCategory?: string
  signal?: AbortSignal
}

export interface PreparedOutlineCopilot {
  node: GenerationNode<
    OutlineCopilotInput,
    GeneratedOutlineItem[],
    AdoptGeneratedOutlineItemsResult
  >
  prepared: PreparedGenerationNode
  contextSources: string[]
  snapshot: OutlineCopilotSnapshot
  mode: OutlineCopilotMode
  parentVolumeId: number | null
  label: string
  contextEvidence: AgentContextEvidence
  input: OutlineCopilotInput
  modelIdentity: { provider: string; model: string }
  contextGatewayExecution: ContextGatewayExecutionV1
  runRaw: CreativeRawModelCallV1
}

interface OutlineCopilotDependencies {
  runAI?: (messages: ReturnType<typeof buildOutlineMessages>) => Promise<string>
  readCurrent?: () => Promise<OutlineCopilotSnapshot>
  saveItems?: (items: GeneratedOutlineItem[]) => Promise<AdoptGeneratedOutlineItemsResult>
}

const MAX_CANDIDATE_CHARS = 120_000
export const MAX_OUTLINE_COPILOT_ITEMS_V1 = 100
const MAX_TITLE_CHARS = 160

export class OutlineCopilotStaleError extends Error {
  constructor() {
    super('大纲已在候选生成后发生变化。为避免覆盖或错位追加，请重新生成候选。')
    this.name = 'OutlineCopilotStaleError'
  }
}

function normalizeTitle(title: string): string {
  return title.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')
}

function rowsInWorld(
  rows: OutlineNode[],
  worldGroupId: number | null,
): OutlineNode[] {
  const roots = rows.filter(row => (
    row.type === 'volume'
    && row.parentId === null
    && (row.worldGroupId ?? null) === worldGroupId
  ))
  const ids = new Set(roots.flatMap(row => row.id == null ? [] : [row.id]))
  let changed = true
  while (changed) {
    changed = false
    for (const row of rows) {
      if (row.id == null || row.parentId == null || !ids.has(row.parentId) || ids.has(row.id)) continue
      ids.add(row.id)
      changed = true
    }
  }
  return rows.filter(row => row.id != null && ids.has(row.id))
}

function snapshotOf(
  rows: OutlineNode[],
  worldGroupId: number | null,
  mode: OutlineCopilotMode,
  parentVolumeId: number | null,
): OutlineCopilotSnapshot {
  const scoped = rowsInWorld(rows, worldGroupId)
  const parentId = mode === 'volumes' ? null : parentVolumeId
  const type = mode === 'volumes' ? 'volume' : 'chapter'
  const siblings = scoped
    .filter(row => row.parentId === parentId && row.type === type)
    .sort((left, right) => left.order - right.order)
  return {
    serialized: JSON.stringify(scoped
      .map(row => ({
        id: row.id,
        parentId: row.parentId,
        type: row.type,
        title: row.title,
        summary: row.summary,
        order: row.order,
        worldGroupId: row.worldGroupId ?? null,
        updatedAt: row.updatedAt,
      }))
      .sort((left, right) => (left.id ?? 0) - (right.id ?? 0))),
    existingTitles: siblings.map(row => normalizeTitle(row.title)),
    startingOrder: siblings.reduce((max, row) => Math.max(max, row.order + 1), 0),
  }
}

async function readSnapshot(
  projectId: number,
  worldGroupId: number | null,
  mode: OutlineCopilotMode,
  parentVolumeId: number | null,
  scope?: WorkspaceScope,
): Promise<OutlineCopilotSnapshot> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const rows = await readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' })
  return snapshotOf(rows, worldGroupId, mode, parentVolumeId)
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new Error('请至少输入 2 个字符的大纲要求。')

  return request
}

function determineMode(
  request: string,
  volumes: OutlineNode[],
  executionMode: AgentSkillExecutionModeV1 = 'auto',
): OutlineCopilotMode {
  if (executionMode === 'volumes' || executionMode === 'chapters') return executionMode
  if (!volumes.length) return 'volumes'
  if (/卷纲|卷级|分卷|全书大纲|新增.{0,6}卷|规划.{0,6}卷/.test(request)) return 'volumes'
  return 'chapters'
}

function chooseTargetVolume(request: string, volumes: OutlineNode[]): OutlineNode | null {
  if (!volumes.length) return null
  const targetRequest = affirmativeAuthorActionsV1(request)
  const quotedTitle = targetRequest.match(/《([^》]+)》\s*(?:卷)?(?:的)?(?:章纲|章节)/)?.[1]
    ?? targetRequest.match(/第[零〇一二两三四五六七八九十百千\d]+卷\s*《([^》]+)》/)?.[1]
  const named = volumes.filter(volume => (
    quotedTitle
      ? volume.title.trim() === quotedTitle.trim()
      : volume.title.trim().length > 0 && targetRequest.includes(volume.title.trim())
  ))
  if (quotedTitle && !named.length) throw new Error(`未找到指定卷《${quotedTitle}》，请核对卷名；没有写入其他卷。`)
  if (named.length > 1) throw new Error('要求中出现了多个卷名，请明确本次章纲写入哪一卷。')
  const ordinalMatch = targetRequest.match(/第\s*([零〇一二两三四五六七八九十百千\d]+)\s*卷/)
  const ordinal = ordinalMatch ? parseAuthorOrdinalV1(ordinalMatch[1]) : null
  const numbered = ordinal == null ? undefined : volumes[ordinal - 1]
  if (ordinalMatch && !numbered) throw new Error(`未找到指定的第${ordinalMatch[1]}卷，请选择已有卷；没有写入其他卷。`)
  if (numbered && named[0] && numbered.id !== named[0].id) throw new Error('卷序号与卷名指向不同位置，请明确一个目标卷。')
  return numbered ?? named[0] ?? volumes[volumes.length - 1] ?? null
}

export async function readOutlineCopilotTargetV1(input: {
  scope: WorkspaceScope
  project: Project
  worldGroupId: number | null
  authorRequest: string
  executionMode: AgentSkillExecutionModeV1
  targetVolumeTitle?: string
}) {
  if (input.project.enableMultiWorld && input.worldGroupId == null) {
    throw new Error('多世界项目必须先选择一个世界，才能生成大纲。')
  }
  const worldGroupId = input.project.enableMultiWorld ? input.worldGroupId : null
  const request = assertAuthorRequest(input.authorRequest)
  const allNodes = await readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' })
  const nodes = rowsInWorld(allNodes, worldGroupId)
  const volumes = nodes.filter(node => node.type === 'volume' && node.parentId === null)
    .sort((left, right) => left.order - right.order)
  const mode = determineMode(request, volumes, input.executionMode)
  const targetVolume = mode === 'chapters' ? chooseTargetVolume(request, volumes) : null
  if (mode === 'chapters' && !targetVolume?.id) throw new Error('当前世界没有可展开的卷纲。')
  if (mode === 'chapters' && input.targetVolumeTitle && targetVolume?.title.trim() !== input.targetVolumeTitle) {
    throw new Error(`当前要求与选定卷《${input.targetVolumeTitle}》不一致。`)
  }
  const parentVolumeId = targetVolume?.id ?? null
  return { request, worldGroupId, volumes, mode, targetVolume, parentVolumeId,
    snapshot: snapshotOf(allNodes, worldGroupId, mode, parentVolumeId) }
}

export function parseOutlineCandidateDraft(draft: string): GeneratedOutlineItem[] {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'outline-candidate.v1',
      target: 'outlineNodes.batch',
      root: 'array',
      maxChars: MAX_CANDIDATE_CHARS,
    },
    parse: value => {
      const rows = value as unknown[]
      if (!rows.length) throw new Error('大纲候选至少需要一项。')
      if (rows.length > MAX_OUTLINE_COPILOT_ITEMS_V1) throw new Error(`单次大纲候选不能超过 ${MAX_OUTLINE_COPILOT_ITEMS_V1} 项。`)
      const result = rows.map((row, index) => {
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
          throw new Error(`大纲候选第 ${index + 1} 项必须是对象。`)
        }
        const source = row as Record<string, unknown>
        const unknown = Object.keys(source).filter(key => key !== 'title' && key !== 'summary')
        if (unknown.length) {
          throw new Error(`大纲候选第 ${index + 1} 项包含不允许的字段：${unknown.join('、')}。`)
        }
        if (typeof source.title !== 'string' || !source.title.trim()) {
          throw new Error(`大纲候选第 ${index + 1} 项缺少 title。`)
        }
        if (typeof source.summary !== 'string' || !source.summary.trim()) {
          throw new Error(`大纲候选第 ${index + 1} 项缺少 summary。`)
        }
        const title = source.title.trim()
        const summary = source.summary.trim()
        if (title.length > MAX_TITLE_CHARS) throw new Error(`大纲候选标题“${title.slice(0, 20)}”过长。`)
        return { title, summary }
      })
      const titles = result.map(item => normalizeTitle(item.title))
      if (new Set(titles).size !== titles.length) throw new Error('大纲候选包含重复标题。')
      return result
    },
  })
}

function candidateIssues(
  output: GeneratedOutlineItem[],
  snapshot: OutlineCopilotSnapshot,
): GenerationGateIssue[] {
  const issues: GenerationGateIssue[] = []
  let parsed: GeneratedOutlineItem[] | null = null
  try {
    parsed = parseOutlineCandidateDraft(JSON.stringify(output))
  } catch (error) {
    issues.push({
      code: 'outline-invalid-structure',
      message: error instanceof Error ? error.message : '大纲候选结构无效。',
    })
  }
  const existing = new Set(snapshot.existingTitles)
  if (snapshot.maxItems != null && output.length > snapshot.maxItems) {
    issues.push({ code: 'outline-count-exceeded', message: `本轮只允许 ${snapshot.maxItems} 项，候选包含 ${output.length} 项。请删除多余项后再采纳。` })
  }
  const duplicate = parsed?.find(item => existing.has(normalizeTitle(item.title)))
  if (duplicate) {
    issues.push({
      code: 'outline-duplicate-title',
      message: `当前层级已存在标题“${duplicate.title}”。`,
    })
  }
  return issues
}

function generationRequest(input: OutlineCopilotInput): OutlineGenerationRequest {
  if (input.mode === 'volumes') return { kind: 'volumes' }
  if (input.parentVolumeId == null) throw new Error('章节大纲缺少目标卷。')
  return { kind: 'chapters', volumeId: input.parentVolumeId }
}

function buildOutlineMessages(input: OutlineCopilotInput) {
  const supplemental = input.supplementalContext.trim()
    ? `\n\n【本轮上游候选（尚未采纳，不属于 Canon）】\n${input.supplementalContext.trim()}`
    : ''
  const plan = buildOutlineGenerationPlan({
    request: generationRequest(input),
    work: input.work,
    nodes: input.nodes,
    volumes: input.volumes,
    assembled: input.assembled,
    hint: [
      input.inputGuidance,
      input.authorRequest + supplemental,
      formatNarrativeBriefForPromptV1(input.narrativeBrief),
    ].join('\n\n'),
    options: { parameterValues: input.parameterValues },
  })
  if (plan.status === 'skip') throw new Error(plan.reason)
  if (input.snapshot.maxItems === 1) {
    // Template defaults describe a whole book/volume. A scoped author request
    // must not inherit their default counts, summary length or story expansion.
    const system = plan.messages.find(message => message.role === 'system')
    const constraint = '本次为作者指定的局部创作，只输出 1 个 JSON 元素。作者要求的范围、摘要长度和已有事实优先于模板中的全书规模、默认卷章数、4-6 句摘要、完整弧光或卷末钩子要求；不得为凑足模板而扩写后续情节。'
    if (system) system.content += '\n\n' + constraint
    else plan.messages.unshift({ role: 'system', content: constraint })
    plan.messages.push({ role: 'user', content: '【本次范围，请以作者原话为准】\n' + input.authorRequest })
  }
  return plan.messages
}

interface OutlineAdoptionAuthorityV1 {
  tables: Table[]
  assertCurrent(transaction: Transaction): Promise<void>
  record(rows: OutlineNode[], adopted: AdoptResult, transaction: Transaction): Promise<void>
}

async function adoptCandidate(input: {
  projectId: number
  worldGroupId: number | null
  mode: OutlineCopilotMode
  parentVolumeId: number | null
  snapshot: OutlineCopilotSnapshot
  items: GeneratedOutlineItem[]
  scope?: WorkspaceScope
  authority?: OutlineAdoptionAuthorityV1
}): Promise<AdoptGeneratedOutlineItemsResult> {
  const workspaceScope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const authority = input.authority
  const tables = authority ? [...adoptionTransactionTablesV1('outlineNodes', undefined, { callerOwned: true }), ...authority.tables]
    : scopeTransactionTables(db.outlineNodes)
  return db.transaction('rw', tables, async transaction => {
    const readRows = () => readWorkContentRevisionRowsInTransactionV1<OutlineNode>(transaction, workspaceScope, 'outlineNodes', { owner: 'work' })
    if (authority) await Dexie.Promise.resolve(authority.assertCurrent(transaction))
    const current = authority ? snapshotOf(await readRows(), input.worldGroupId, input.mode, input.parentVolumeId)
      : await readSnapshot(input.projectId, input.worldGroupId, input.mode, input.parentVolumeId, workspaceScope)
    if (current.serialized !== input.snapshot.serialized) throw new OutlineCopilotStaleError()
    const issues = candidateIssues(input.items, { ...current, maxItems: input.snapshot.maxItems })
    if (issues.length) throw new Error(issues.map(issue => issue.message).join('；'))
    const written: AdoptResult['written'] = []
    const result = await adoptGeneratedOutlineItems({
      projectId: input.projectId,
      workspaceScope,
      worldGroupId: input.worldGroupId,
      parentId: input.mode === 'volumes' ? null : input.parentVolumeId,
      type: input.mode === 'volumes' ? 'volume' : 'chapter',
      items: input.items,
      startingOrder: current.startingOrder,
    }, authority ? transaction : undefined, authority ? items => written.push(...items) : undefined)
    if (result.writtenCount !== input.items.length || result.skippedReasons.length) {
      throw new Error(`大纲候选只写入 ${result.writtenCount}/${input.items.length} 项，已回滚。`)
    }
    if (authority) {
      const saved = await readRows()
      const rows = written.map(({ id }, index) => {
        const row = saved.find(item => item.id === id)
        const item = input.items[index]
        if (!row || row.title !== item.title || row.summary !== item.summary || row.order !== current.startingOrder + index
          || row.parentId !== (input.mode === 'volumes' ? null : input.parentVolumeId)
          || row.type !== (input.mode === 'volumes' ? 'volume' : 'chapter') || (row.worldGroupId ?? null) !== input.worldGroupId) {
          throw new Error('未能按原作品和卷纲回读新增大纲。')
        }
        return row
      })
      await Dexie.Promise.resolve(authority.record(rows, { written, skipped: [], unknown: [], typeErrors: [], fkErrors: [] }, transaction))
    }
    return result
  })
}

export async function adoptRestoredOutlineCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  mode: OutlineCopilotMode
  parentVolumeId: number | null
  snapshot: OutlineCopilotSnapshot
  draft: string
  authority?: OutlineAdoptionAuthorityV1
}): Promise<AdoptGeneratedOutlineItemsResult> {
  return adoptCandidate({
    ...input,
    items: parseOutlineCandidateDraft(input.draft),
  })
}

export function outlineCopilotModelRouteV1(input: Pick<OutlineCopilotInput, 'routingCategory' | 'generationOverrides'> & { projectId: number }): AICallMeta {
  return { category: input.routingCategory, projectId: input.projectId, contextOverflowPolicy: 'reject',
    configOverrides: input.generationOverrides ?? {} }
}

export async function prepareOutlineCopilot(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  skillId?: AgentSkillId
  executionMode?: OutlineCopilotMode
  targetVolumeTitle?: string
  supplementalContext?: string
  routingCategory?: string
  contextProfile?: AgentContextProfile
  parameterValues?: Record<string, unknown>
  /** 节点级 AI preset 的解析结果；未提供时沿用全局路由配置。 */
  configOverride?: AIConfig
  generationOverrides?: { temperature?: number; maxTokens?: number }
  contextCompressionRuntime?: AgentContextCompressionRuntimeV1
  inheritedAssumptions?: readonly CreativeAssumptionV1[]
  signal?: AbortSignal
}, dependencies: OutlineCopilotDependencies = {}): Promise<PreparedOutlineCopilot> {
  const project = await db.projects.get(input.projectId)
  if (!project) throw new Error('项目不存在。')
  const skill = resolveAgentSkillV1('outline', input.skillId)
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId || work.worldId !== scope.worldId) {
    throw new Error('当前作品不存在。')
  }
  const { request, worldGroupId, volumes, mode, parentVolumeId, targetVolume, snapshot: before } = await readOutlineCopilotTargetV1({
    scope, project, worldGroupId: input.worldGroupId, authorRequest: input.authorRequest,
    executionMode: input.executionMode ?? skill.executionMode, targetVolumeTitle: input.targetVolumeTitle,
  })
  const defaultCategory = mode === 'volumes' ? 'outline.volume' : 'outline.chapter'
  const routingCategory = input.routingCategory ?? defaultCategory
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'full'
  const assembled = await prepareOutlineGatewayAssemblyV1({
    skillId: skill.id,
    projectId: input.projectId,
    scope,
    worldGroupId,
    request: mode === 'volumes'
      ? { kind: 'volumes' }
      : { kind: 'chapters', volumeId: parentVolumeId! },
    authorRequest: request,
    config,
    contextProfile,
    signal: input.signal,
  })
  const currentNodes = await readOwnedRows<OutlineNode>(readScope, 'outlineNodes', { owner: 'work' })
  const snapshot = snapshotOf(currentNodes, worldGroupId, mode, parentVolumeId)
  if (/只(?:拟定|创建|生成|规划)\s*(?:1|一)\s*个?\s*(?:卷|章)/.test(request)) snapshot.maxItems = 1
  if (before.serialized !== snapshot.serialized) throw new OutlineCopilotStaleError()

  const inputState = projectContextGatewayInputStateV1(
    skill,
    assembled.contextGatewayExecution,
    assembled,
  )
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(
    skill,
    assembled.contextGatewayExecution,
  )
  const inputGuidance = buildAgentSkillInputGuidanceV1(skill, inputState)
  const narrativeBrief = buildNarrativeBriefV1({
    authorRequest: request,
    assembled,
    inheritedAssumptions: input.inheritedAssumptions,
  })
  const nodeInput: OutlineCopilotInput = {
    project,
    work,
    scope,
    worldGroupId,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance,
    mode,
    parentVolumeId,
    nodes: rowsInWorld(currentNodes, worldGroupId),
    volumes,
    assembled,
    narrativeBrief,
    snapshot,
    config,
    parameterValues: input.parameterValues,
    generationOverrides: input.generationOverrides,
    routingCategory,
    signal: input.signal,
  }
  const route = outlineCopilotModelRouteV1({ projectId: input.projectId, routingCategory, generationOverrides: input.generationOverrides })
  const runRaw: CreativeRawModelCallV1 = async (messages, result = {}, authorize) => {
    const startedAt = Date.now()
    const meta = { ...route, category: route.category }
    const resolution = authorize && resolveRequestConfig(config, meta)
    if (authorize && resolution) {
      if (dependencies.runAI) throw new Error('授权的大纲节点需要可核验的模型连接。')
      const upstream = result.beforeModelDispatch
      result.beforeModelDispatch = async () => { await upstream?.(); await authorize(resolution.config) }
    }
    const output = dependencies.runAI
      ? await dependencies.runAI(messages)
      : await chat(messages, config, meta, input.signal, result, undefined, resolution)
    return {
      output,
      ...(result.usage ? { usage: result.usage } : {}),
      ...(resolution && { modelIdentity: { provider: resolution.config.provider, model: resolution.config.model } }),
      durationMs: Math.max(0, Date.now() - startedAt),
    }
  }
  const node = createOutlineCopilotNode(nodeInput, {
    ...dependencies,
    runAI: async messages => (await runRaw(messages)).output,
  })
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    contextSources: assembled.included,
    snapshot,
    mode,
    parentVolumeId,
    contextEvidence,
    input: nodeInput,
    modelIdentity: { provider: config.provider, model: config.model },
    contextGatewayExecution: assembled.contextGatewayExecution,
    runRaw,
    label: mode === 'volumes'
      ? '卷级大纲'
      : `《${targetVolume!.title}》章节大纲`,
  }
}

function parseOutlineCreativeOutcomeV1(
  raw: string,
  prepared: PreparedOutlineCopilot,
): CreativeParseOutcomeV1<GeneratedOutlineItem[]> {

  try {
    const output = parseOutlineCandidateDraft(raw)
    const gateIssues = candidateIssues(output, prepared.snapshot)
    const issues = gateIssues.map(item => createCreativeIssueV1({
      code: item.code,
      path: '$',
      message: item.message,
      disposition: 'blocking',
      action: 'repair-once',
    }))
    return {
      status: issues.length ? 'blocked' : 'ready',
      output,
      editableText: JSON.stringify(output, null, 2),
      validFragments: output.map((item, index) => ({
        version: 1,
        id: `outline:${index}`,
        path: `$[${index}]`,
        text: JSON.stringify(item, null, 2),
        status: 'valid',
        issueCodes: [],
      })),
      rejectedFragments: [],
      issues,
      assumptions: prepared.input.narrativeBrief.assumptions,
    }
  } catch (error) {
    const issue = createCreativeIssueV1({
      code: 'outline-response-invalid',
      path: '$',
      message: error instanceof Error ? error.message : '大纲响应结构无效。',
    })
    return {
      status: 'manual-repair',
      output: [],
      editableText: raw.trim(),
      validFragments: [],
      rejectedFragments: [{
        version: 1,
        id: 'outline-response',
        path: '$',
        text: raw.slice(0, 40_000),
        status: 'rejected',
        issueCodes: [issue.code],
      }],
      issues: [issue],
      assumptions: prepared.input.narrativeBrief.assumptions,
    }
  }
}

function buildOutlineRepairMessagesV1(
  raw: string,
  issues: readonly import('./creative-reliability').CreativeArtifactIssueV1[],
  mode: OutlineCopilotMode,
): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      '你是大纲 JSON 结构修复器，只修列出的确定性问题，不重新设计情节。',
      '保留原有标题、摘要、顺序、因果和事实；不得引入新人物、新设定或新剧情。',
      mode === 'volumes'
        ? '返回卷纲 JSON 数组，每项只保留 title 和 summary。'
        : '返回章纲 JSON 数组，每项只保留 title 和 summary。',
      '只输出 JSON，不要解释，不要 Markdown。',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      '【只允许修复的问题】',
      JSON.stringify(issues.map(issue => ({ code: issue.code, path: issue.path }))),
      '【上一次原始输出】',
      raw,
    ].join('\n'),
  }]
}

export async function runOutlineCreativeReliabilityV1(input: {
  prepared: PreparedOutlineCopilot
  budget: AgentTeamBudgetTracker
  qualityMode: CreativeQualityModeV1
  assertBeforeModelCall?: () => Promise<void>
  authorizeModelDispatch?: (config: AIConfig, index: 0 | 1) => Promise<void>
  validate?: (output: GeneratedOutlineItem[]) => Promise<GenerationGateIssue[]> | GenerationGateIssue[]
}): Promise<CreativeExecutionResultV1<GeneratedOutlineItem[]>> {
  return runCreativeExecutionV1({
    initialMessages: input.prepared.prepared.messages,
    runRaw: input.prepared.runRaw,
    assertBeforeModelCall: input.assertBeforeModelCall,
    authorizeModelDispatch: input.authorizeModelDispatch,
    parse: raw => parseOutlineCreativeOutcomeV1(raw, input.prepared),
    buildRepairMessages: (raw, issues) => buildOutlineRepairMessagesV1(
      raw,
      issues,
      input.prepared.mode,
    ),
    validate: input.validate,
    budget: input.budget,
    callLabel: '大纲领域 Agent',
    // Accounting forecast for the team-budget reservation only — derived from
    // the task's structured output shape, never a dispatch or content cap.
    maxOutputTokens: input.prepared.input.generationOverrides?.maxTokens
      ?? (input.prepared.mode === 'volumes' ? 8_000 : 12_000),
    qualityMode: input.qualityMode,
    modelIdentity: input.prepared.modelIdentity,
    canonEvidenceRefs: input.prepared.contextEvidence.sourceEvidence
      ?.filter(item => item.status === 'included' && item.sourceHash)
      .map(item => `${item.key}:${item.sourceHash}`),
  })
}

export function revalidateOutlineCreativeDraftV1(input: {
  draft: string
  snapshot: OutlineCopilotSnapshot
  previousArtifact: CreativeArtifactV1
}): CreativeArtifactV1 {
  let status: CreativeArtifactV1['status'] = 'ready'
  let validFragments: CreativeArtifactV1['validFragments'] = []
  let rejectedFragments: CreativeArtifactV1['rejectedFragments'] = []
  let issues: CreativeArtifactV1['issues'] = []
  try {
    const output = parseOutlineCandidateDraft(input.draft)
    const gateIssues = candidateIssues(output, input.snapshot)
    validFragments = output.map((item, index) => ({
      version: 1,
      id: `outline:${index}`,
      path: `$[${index}]`,
      text: JSON.stringify(item, null, 2),
      status: 'valid',
      issueCodes: [],
    }))
    if (gateIssues.length) {
      status = 'blocked'
      issues = gateIssues.map(item => createCreativeIssueV1({
        code: item.code,
        path: '$',
        message: item.message,
        disposition: 'blocking',
        action: 'edit',
      }))
    }
  } catch (error) {
    status = 'manual-repair'
    issues = [createCreativeIssueV1({
      code: 'outline-author-draft-invalid',
      path: '$',
      message: error instanceof Error ? error.message : '作者修订的大纲结构无效。',
      action: 'edit',
    })]
    rejectedFragments = [{
      version: 1,
      id: 'outline-author-draft',
      path: '$',
      text: input.draft.slice(0, 40_000),
      status: 'rejected',
      issueCodes: issues.map(issue => issue.code),
    }]
  }
  return parseCreativeArtifactV1({
    ...input.previousArtifact,
    status,
    editableText: input.draft,
    validFragments,
    rejectedFragments,
    issues,
  })
}

export function createOutlineCopilotNode(
  input: OutlineCopilotInput,
  dependencies: OutlineCopilotDependencies = {},
): PreparedOutlineCopilot['node'] {
  const readCurrent = dependencies.readCurrent ?? (() => readSnapshot(
    input.project.id!,
    input.worldGroupId,
    input.mode,
    input.parentVolumeId,
    input.scope,
  ))
  const saveItems = dependencies.saveItems ?? (items => adoptCandidate({
    projectId: input.project.id!,
    worldGroupId: input.worldGroupId,
    mode: input.mode,
    parentVolumeId: input.parentVolumeId,
    snapshot: input.snapshot,
    items,
    scope: input.scope,
  }))
  const runAI = dependencies.runAI ?? (messages => chat(messages, input.config, {
    category: input.routingCategory ?? (input.mode === 'volumes' ? 'outline.volume' : 'outline.chapter'),
    projectId: input.project.id!,
    configOverrides: {
      maxTokens: input.generationOverrides?.maxTokens ?? 0,
      ...(input.generationOverrides?.temperature != null
        ? { temperature: input.generationOverrides.temperature }
        : {}),
    },
    contextOverflowPolicy: 'reject',
  }, input.signal))

  return {
    id: `agent.chat-copilot.outline:${input.project.id}:${input.worldGroupId ?? 'global'}:${input.mode}:${input.parentVolumeId ?? 'root'}:${input.snapshot.serialized.length}`,
    kind: input.mode === 'volumes' ? 'outline.volume' : 'outline.chapter',
    editableInput: true,
    assembleInput: buildOutlineMessages,
    run: async messages => {
      const raw = await runAI(messages)
      return parseOutlineCandidateDraft(raw)
    },
    gate: output => {
      const issues = candidateIssues(output, input.snapshot)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new OutlineCopilotStaleError()
      return saveItems(parseOutlineCandidateDraft(JSON.stringify(output)))
    },
  }
}
