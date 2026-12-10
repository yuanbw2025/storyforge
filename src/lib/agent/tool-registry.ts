import { formatProjectCopyText as formatSfReadOnlyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { agentProtocolFailureTextV1 } from '../../i18n/agent-protocol-failure'
import { db } from '../db/schema'
import { parseInspirationFragments } from '../inspiration/workspace'
import { assembleContext } from '../registry/assemble-context'
import { CONTEXT_SOURCE_BY_KEY } from '../registry/context-sources'
import type { AssembleContextInput } from '../registry/types'
import { AGENT_SEARCH_KINDS } from './read-sources'
import { CONTEXT_GATEWAY_READ_TOOLS_V1 } from './context-gateway-tools'
import type {
  AgentToolDefinition,
  AgentToolExecutionContext,
  AgentToolJsonSchema,
  AgentToolResult,
} from './types'
import { assertRecordInScope, readOwnedRows, resolveReadScope } from '../workspace/scope'

type ArgRules = {
  allowed: readonly string[]
  required?: readonly string[]
}

type ReadToolSpec = Omit<AgentToolDefinition, 'execute' | 'risk'> & {
  argRules: ArgRules
  requiresWorldScope?: boolean
}

const EMPTY_SCHEMA: AgentToolJsonSchema = {
  type: 'object',
  properties: {},
  additionalProperties: false,
}

const OPTIONAL_BOUNDARY_SCHEMA: AgentToolJsonSchema = {
  type: 'object',
  properties: {
    chapterId: { type: 'integer', minimum: 1, description: '章节 ID' },
    outlineNodeId: { type: 'integer', minimum: 1, description: '大纲节点 ID' },
    characterId: { type: 'integer', minimum: 1, description: '角色 ID' },
  },
  additionalProperties: false,
}

const READ_TOOL_SPECS: readonly ReadToolSpec[] = [
  {
    name: 'read_work_status',
    description: '读取当前作品的紧凑填写概况、字数和模块数量，不返回整表原文。',
    parameters: EMPTY_SCHEMA,
    sourceKeys: ['workStatus'],
    inputBudgetTokens: 1400,
    argRules: { allowed: [] },
  },
  {
    name: 'read_worldview',
    description: '读取当前世界的世界观、力量体系和设定词条。',
    parameters: EMPTY_SCHEMA,
    sourceKeys: ['worldview', 'powerSystem', 'codex'],
    inputBudgetTokens: 18_000,
    argRules: { allowed: [] },
  },
  {
    name: 'read_story_core',
    description: '读取项目级故事核心和作者明确激活的角色驱动方案。',
    parameters: EMPTY_SCHEMA,
    sourceKeys: ['storyCore', 'activeNarrativeBlueprint', 'characterDrivenPlan'],
    inputBudgetTokens: 8000,
    argRules: { allowed: [] },
  },
  {
    name: 'read_characters',
    description: '读取当前世界可见的角色档案和项目角色关系。',
    parameters: EMPTY_SCHEMA,
    sourceKeys: ['characters', 'characterRelations'],
    inputBudgetTokens: 10_500,
    argRules: { allowed: [] },
  },
  {
    name: 'read_outline',
    description: '读取当前世界的大纲树；可附带一个节点或章节以读取当前章纲。',
    parameters: {
      type: 'object',
      properties: {
        outlineNodeId: { type: 'integer', minimum: 1, description: '可选的大纲节点 ID' },
        chapterId: { type: 'integer', minimum: 1, description: '可选的章节 ID' },
      },
      additionalProperties: false,
    },
    sourceKeys: ['activeNarrativeBlueprint', 'outlineTree', 'chapterOutline'],
    inputBudgetTokens: 7000,
    argRules: { allowed: ['outlineNodeId', 'chapterId'] },
  },
  {
    name: 'read_chapter',
    description: '读取当前项目指定章节的正文。',
    parameters: {
      type: 'object',
      properties: {
        chapterId: { type: 'integer', minimum: 1, description: '要读取的章节 ID' },
      },
      required: ['chapterId'],
      additionalProperties: false,
    },
    sourceKeys: ['chapterContent'],
    inputBudgetTokens: 24_000,
    argRules: { allowed: ['chapterId'], required: ['chapterId'] },
    requiresWorldScope: true,
  },
  {
    name: 'read_history',
    description: '读取当前世界的历史时间线和历史关键词上下文。',
    parameters: EMPTY_SCHEMA,
    sourceKeys: ['historical'],
    inputBudgetTokens: 2200,
    argRules: { allowed: [] },
  },
  {
    name: 'read_world_rules',
    description: '读取当前世界作者确认的 Canon 断言与真实/幻想规则。',
    parameters: EMPTY_SCHEMA,
    sourceKeys: ['canonAssertions', 'worldRules'],
    inputBudgetTokens: 3500,
    argRules: { allowed: [] },
  },
  {
    name: 'read_foreshadows',
    description: '读取伏笔状态；给出章节时按该章边界组织上下文。',
    parameters: {
      type: 'object',
      properties: {
        chapterId: { type: 'integer', minimum: 1, description: '可选的当前章节 ID' },
      },
      additionalProperties: false,
    },
    sourceKeys: ['foreshadows'],
    inputBudgetTokens: 1800,
    argRules: { allowed: ['chapterId'] },
  },
  {
    name: 'read_inventory',
    description: '读取物品流水；提供章节或大纲边界时同时返回已确认的当前持有投影。',
    parameters: OPTIONAL_BOUNDARY_SCHEMA,
    sourceKeys: ['itemLedger', 'heldItems'],
    inputBudgetTokens: 4200,
    argRules: { allowed: ['chapterId', 'outlineNodeId', 'characterId'] },
  },
  {
    name: 'read_story_timeline',
    description: '读取故事进程年表和作者确认的故事线进度。',
    parameters: {
      type: 'object',
      properties: {
        chapterId: { type: 'integer', minimum: 1, description: '可选的当前章节 ID' },
      },
      additionalProperties: false,
    },
    sourceKeys: ['storyTimeline', 'storylineProgress'],
    inputBudgetTokens: 4800,
    argRules: { allowed: ['chapterId'] },
  },
  {
    name: 'read_world_groups',
    description: '读取项目世界组目录和世界连接关系。',
    parameters: EMPTY_SCHEMA,
    sourceKeys: ['worldGroups'],
    inputBudgetTokens: 1800,
    argRules: { allowed: [] },
  },
  {
    name: 'read_inspiration_workspace',
    description: '只读取作者本次明确勾选的灵感碎片和同模式最近确认版本。',
    parameters: {
      type: 'object',
      properties: {
        fragmentIds: {
          type: 'array',
          description: '本次参与反推的灵感碎片 ID，最多 24 个',
          items: { type: 'string' },
        },
        mode: {
          type: 'string',
          enum: ['single', 'multiworld', 'organize', 'compare', 'deepen', 'position-open', 'position-defined'],
          description: '完整反推模式或独立准备动作；准备动作不受多世界开关限制',
        },
        directionIndex: { type: 'integer', minimum: 1, maximum: 4, description: '深化或明确定位时作者选择的已确认同类比较方向序号' },
      },
      required: ['fragmentIds', 'mode'],
      additionalProperties: false,
    },
    sourceKeys: ['inspirationWorkspace'],
    inputBudgetTokens: 11_000,
    argRules: { allowed: ['fragmentIds', 'mode', 'directionIndex'], required: ['fragmentIds', 'mode'] },
  },
  {
    name: 'read_character_driven_plan',
    description: '只读取本次明确选择的角色驱动方案输入，不注入旧生成结果。',
    parameters: {
      type: 'object',
      properties: {
        planId: { type: 'integer', minimum: 1, description: '本次角色驱动规划方案 ID' },
      },
      required: ['planId'],
      additionalProperties: false,
    },
    sourceKeys: ['characterDrivenPlan'],
    inputBudgetTokens: 7000,
    argRules: { allowed: ['planId'], required: ['planId'] },
  },
  {
    name: 'search_text',
    description: '在当前项目与世界作用域内做本地包含匹配，只返回有界短摘，不调用网络或 embedding。',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', minLength: 2, maxLength: 100, description: '搜索关键词' },
        limit: { type: 'integer', minimum: 1, maximum: 10, description: '最多返回条数' },
        kinds: {
          type: 'array',
          description: '可选的数据类型过滤',
          items: { type: 'string', enum: AGENT_SEARCH_KINDS },
        },
      },
      required: ['query'],
      additionalProperties: false,
    },
    sourceKeys: ['searchResults'],
    inputBudgetTokens: 2600,
    argRules: { allowed: ['query', 'limit', 'kinds'], required: ['query'] },
  },
] as const

function emptyMeta(toolName: string, sourceKeys: readonly string[], budget: number): AgentToolResult['meta'] {
  return {
    toolName,
    sourceKeys,
    included: [],
    omitted: [],
    trimmed: [],
    sourceEvidence: [],
    totalInputTokens: 0,
    inputBudget: budget,
    overBudgetBeforeTrim: false,
    overBudgetAfterTrim: false,
  }
}

function failure(spec: ReadToolSpec, error: string): AgentToolResult {
  return {
    ok: false,
    content: '',
    error,
    meta: emptyMeta(spec.name, spec.sourceKeys, spec.inputBudgetTokens),
  }
}

function positiveInteger(value: unknown, name: string): number | undefined {
  if (value == null) return undefined
  if (!Number.isInteger(value) || Number(value) <= 0) throw ((sfErrorP06) => new SfProjectCopyError("/source_297411e126a7e0d1e12ac064", `${sfErrorP06} 必须是正整数`, {p0: sfErrorP06}))(`${(name)}`)
  return Number(value)
}

function validateArgs(spec: ReadToolSpec, raw: Record<string, unknown>): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new SfProjectCopyError("/source_5122dc0ab481cadd4627f2c6", '工具参数必须是对象')
  const keys = Object.keys(raw)
  const unknown = keys.filter(key => !spec.argRules.allowed.includes(key))
  if (unknown.length) throw ((sfErrorP05) => new SfProjectCopyError("/source_45e96d4dd2b3681bcae7bc27", `不允许的参数：${sfErrorP05}`, {p0: sfErrorP05}))(`${(unknown.join(', '))}`)
  const missing = (spec.argRules.required ?? []).filter(key => raw[key] == null)
  if (missing.length) throw ((sfErrorP04) => new SfProjectCopyError("/source_228a5a49358fa6e0be2c9dd4", `缺少必填参数：${sfErrorP04}`, {p0: sfErrorP04}))(`${(missing.join(', '))}`)

  const args = { ...raw }
  for (const key of ['chapterId', 'outlineNodeId', 'characterId', 'planId']) {
    if (key in args) args[key] = positiveInteger(args[key], key)
  }
  if ('query' in args) {
    if (typeof args.query !== 'string') throw new SfProjectCopyError("/source_192e79db96ac7d3a6e8a8dc5", 'query 必须是字符串')
    const query = args.query.trim()
    if (query.length < 2 || query.length > 100) throw new SfProjectCopyError("/source_d4cac4e770cfc0d3cfab6159", 'query 长度必须为 2-100')
    args.query = query
  }
  if ('limit' in args) {
    const limit = positiveInteger(args.limit, 'limit')
    if (limit != null && limit > 10) throw new SfProjectCopyError("/source_da4f0c643b14d90b07200e78", 'limit 不能大于 10')
    args.limit = limit
  }
  if ('kinds' in args) {
    if (!Array.isArray(args.kinds) || args.kinds.some(kind => (
      typeof kind !== 'string' || !AGENT_SEARCH_KINDS.includes(kind as typeof AGENT_SEARCH_KINDS[number])
    ))) throw new SfProjectCopyError("/source_6cefb7a073e9afdf53620984", 'kinds 含有不支持的数据类型')
  }
  if ('fragmentIds' in args) {
    if (
      !Array.isArray(args.fragmentIds)
      || args.fragmentIds.length === 0
      || args.fragmentIds.length > 24
      || args.fragmentIds.some(id => typeof id !== 'string' || !id.trim() || id.length > 120)
    ) throw new SfProjectCopyError("/source_21118888d058ff1f5723f618", 'fragmentIds 必须包含 1-24 个有效碎片 ID')
    args.fragmentIds = [...new Set(args.fragmentIds.map(id => String(id).trim()))]
  }
  if ('directionIndex' in args && (!['deepen', 'position-defined'].includes(String(args.mode)) || !Number.isInteger(args.directionIndex) || Number(args.directionIndex) < 1 || Number(args.directionIndex) > 4)) throw new SfProjectCopyError("/source_20ddf8c7b88059645dff0b24", '方向序号只能用于深化或明确定位，且须为1—4的整数')
  if ('mode' in args && !['single', 'multiworld', 'organize', 'compare', 'deepen', 'position-open', 'position-defined'].includes(String(args.mode))) {
    throw new SfProjectCopyError("/source_61a3ad255bc27060cb2bdb4e", 'mode 必须是有效灵感动作')
  }
  return args
}

async function resolveScope(
  spec: ReadToolSpec,
  context: AgentToolExecutionContext,
  args: Record<string, unknown>,
): Promise<AssembleContextInput> {
  const projectId = positiveInteger(context.projectId, 'projectId')!
  const workspaceScope = await resolveReadScope({ projectId, scope: context.scope })
  const project = await db.projects.get(projectId)
  if (!project) throw new SfProjectCopyError("/source_b2667460b6a934fa17995ffb", '项目不存在')
  const fragmentIds = args.fragmentIds as string[] | undefined
  const inspirationMode = args.mode as import('../types/inspiration-workspace').InspirationResultMode | undefined
  if (
    inspirationMode && ['single', 'multiworld'].includes(inspirationMode)
    && inspirationMode !== (project.enableMultiWorld ? 'multiworld' : 'single')
  ) throw new SfProjectCopyError("/source_fafbc3aa257a2a2258059100", '灵感反推模式与当前项目不一致')
  if (fragmentIds) {
    const workspace = (await readOwnedRows<any>(workspaceScope, 'inspirationWorkspaces', { owner: 'work' }))[0]
    const available = new Set(parseInspirationFragments(workspace?.fragments).map(item => item.id))
    if (fragmentIds.some(fragmentId => !available.has(fragmentId))) {
      throw new SfProjectCopyError("/source_45e0586442ea6d303b30804b", '灵感碎片不存在或不属于当前项目')
    }
  }

  const needsWorld = spec.requiresWorldScope
    || spec.sourceKeys.some(key => CONTEXT_SOURCE_BY_KEY.get(key)?.requiresWorldGroupId)
  const explicitWorld = Object.prototype.hasOwnProperty.call(context, 'worldGroupId')
    && context.worldGroupId !== undefined
  let worldGroupId = context.worldGroupId
  if (needsWorld && !explicitWorld) {
    if (project.enableMultiWorld) throw new SfProjectCopyError("/source_51df3b9c03cf0bca1a5bee2d", '多世界项目必须先选择世界组')
    worldGroupId = null
  }
  if (worldGroupId != null) {
    const group = await db.worldGroups.get(worldGroupId)
    if (!await assertRecordInScope(workspaceScope, 'worldGroups', group, { owner: 'world' })) {
      throw new SfProjectCopyError("/source_0d2ea4aa7470f4c1d17134db", '世界组不属于当前项目或当前 World')
    }
  }

  const chapterId = args.chapterId as number | undefined
  const outlineNodeId = args.outlineNodeId as number | undefined
  const characterId = args.characterId as number | undefined
  const characterDrivenPlanId = args.planId as number | undefined
  let chapterOutlineNodeId: number | undefined
  const assertOutlineWorld = async (nodeId: number) => {
    let node = await db.outlineNodes.get(nodeId)
    const visited = new Set<number>()
    let effectiveWorld: number | null = null
    while (node) {
      if (!await assertRecordInScope(workspaceScope, 'outlineNodes', node, { owner: 'work' })) {
        throw new SfProjectCopyError("/source_091712c1bdff3fafef2af2ef", '大纲节点不属于当前作品')
      }
      if (node.worldGroupId != null) {
        effectiveWorld = node.worldGroupId
        break
      }
      if (node.parentId == null || visited.has(node.parentId)) break
      visited.add(node.parentId)
      node = await db.outlineNodes.get(node.parentId)
    }
    if (needsWorld && effectiveWorld !== (worldGroupId ?? null)) {
      throw new SfProjectCopyError("/source_1f64a61129d4f22b9a122676", '大纲或章节不属于当前世界作用域')
    }
  }
  if (chapterId != null) {
    const chapter = await db.chapters.get(chapterId)
    if (!chapter || !await assertRecordInScope(workspaceScope, 'chapters', chapter, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_b987a662dc1a6e3a4ccf7d34", '章节不属于当前项目或当前作品')
    }
    chapterOutlineNodeId = chapter.outlineNodeId
    await assertOutlineWorld(chapter.outlineNodeId)
  }
  if (outlineNodeId != null) {
    const node = await db.outlineNodes.get(outlineNodeId)
    if (!node || !await assertRecordInScope(workspaceScope, 'outlineNodes', node, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_091712c1bdff3fafef2af2ef", '大纲节点不属于当前作品')
    }
    await assertOutlineWorld(outlineNodeId)
  }
  if (chapterOutlineNodeId != null && outlineNodeId != null && chapterOutlineNodeId !== outlineNodeId) {
    throw new SfProjectCopyError("/source_7f79520916c05a494ae1f432", '章节与大纲节点边界不一致')
  }
  if (characterId != null) {
    const character = await db.characters.get(characterId)
    if (!character || !await assertRecordInScope(workspaceScope, 'characters', character, { owner: 'world' })) {
      throw new SfProjectCopyError("/source_4591a9c30d43bdba3e0b92e9", '角色不属于当前 World')
    }
    if (
      needsWorld
      && !character.isCrossWorld
      && (character.homeWorldGroupId ?? null) !== (worldGroupId ?? null)
    ) throw new SfProjectCopyError("/source_f0ec0b7164870f3d47a6a5b8", '角色不属于当前世界作用域')
  }
  if (characterDrivenPlanId != null) {
    const plan = await db.characterDrivenPlans.get(characterDrivenPlanId)
    if (!plan || !await assertRecordInScope(
      workspaceScope,
      'characterDrivenPlans',
      plan,
      { owner: 'work' },
    )) throw new SfProjectCopyError("/source_d5df89f250670a33c11f16d1", '角色驱动方案不存在或不属于当前作品')
  }

  return {
    projectId,
    scope: workspaceScope,
    ...(needsWorld || explicitWorld ? { worldGroupId: worldGroupId ?? null } : {}),
    chapterId,
    outlineNodeId,
    characterId,
    searchQuery: args.query as string | undefined,
    searchLimit: args.limit as number | undefined,
    searchKinds: args.kinds as string[] | undefined,
    inspirationFragmentIds: fragmentIds,
    inspirationMode,
    inspirationDirectionIndex: args.directionIndex as number | undefined,
    characterDrivenPlanId,
    provider: context.provider,
    model: context.model,
    sourceKeys: [...spec.sourceKeys],
    inputBudgetMaxTokens: Math.min(
      spec.inputBudgetTokens,
      context.contextPolicy?.maxInputTokens ?? spec.inputBudgetTokens,
    ),
    sourceBudgetScale: context.contextPolicy?.sourceBudgetScale,
    sourceTransformer: context.sourceTransformer,
    ...(context.locale === undefined ? {} : { locale: context.locale }),
  }
}

async function executeReadTool(
  spec: ReadToolSpec,
  context: AgentToolExecutionContext,
  rawArgs: Record<string, unknown>,
): Promise<AgentToolResult> {
  const locale = context.locale
  context = { ...context }
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  try {
    const args = validateArgs(spec, rawArgs)
    const assembled = await assembleContext(await resolveScope(spec, context, args))
    return {
      ok: true,
      content: assembled.text || formatSfReadOnlyText(locale, "/source_2135b821b6ae69723ba974ef", '当前作用域内没有可用数据。'),
      meta: {
        toolName: spec.name,
        sourceKeys: spec.sourceKeys,
        included: assembled.included,
        omitted: assembled.omitted,
        trimmed: assembled.trimmed,
        sourceEvidence: assembled.sourceEvidence,
        totalInputTokens: assembled.totalInputTokens,
        inputBudget: assembled.inputBudget,
        overBudgetBeforeTrim: assembled.overBudgetBeforeTrim,
        overBudgetAfterTrim: assembled.overBudgetAfterTrim,
      },
    }
  } catch (error) {
    return failure(spec, agentProtocolFailureTextV1(locale, error, error instanceof Error ? error.message : formatSfReadOnlyText(locale, "/source_bd8394d9a293ccb2b7900d09", '工具执行失败')))
  }
}

const REGISTERED_SOURCE_READ_TOOLS: readonly AgentToolDefinition[] = READ_TOOL_SPECS.map(spec => {
  for (const sourceKey of spec.sourceKeys) {
    if (!CONTEXT_SOURCE_BY_KEY.has(sourceKey)) {
      throw ((sfErrorP03, sfErrorP12) => new SfProjectCopyError("/source_5fda1aa1de3f302f3fa0494e", `Agent 工具 ${sfErrorP03} 引用了未注册上下文源：${sfErrorP12}`, {p0: sfErrorP03, p1: sfErrorP12}))(`${(spec.name)}`, `${(sourceKey)}`)
    }
  }
  return {
    name: spec.name,
    description: spec.description,
    risk: 'read',
    parameters: spec.parameters,
    sourceKeys: spec.sourceKeys,
    inputBudgetTokens: spec.inputBudgetTokens,
    execute: (context, args) => executeReadTool(spec, context, args),
  }
})

export const AGENT_READ_TOOLS: readonly AgentToolDefinition[] = [
  ...REGISTERED_SOURCE_READ_TOOLS,
  ...CONTEXT_GATEWAY_READ_TOOLS_V1,
]

const toolNames = new Set<string>()
for (const tool of AGENT_READ_TOOLS) {
  if (toolNames.has(tool.name)) throw ((sfErrorP02) => new SfProjectCopyError("/source_7fc5146dbe218c6d8ebc7d77", `Agent 只读工具重复登记：${sfErrorP02}`, {p0: sfErrorP02}))(`${(tool.name)}`)
  toolNames.add(tool.name)
  for (const sourceKey of tool.sourceKeys) {
    if (!CONTEXT_SOURCE_BY_KEY.has(sourceKey)) {
      throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_5fda1aa1de3f302f3fa0494e", `Agent 工具 ${sfErrorP0} 引用了未注册上下文源：${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(tool.name)}`, `${(sourceKey)}`)
    }
  }
}

/** Maximum context capability exposed by the generic read-only runner. */
export const AGENT_READ_CONTEXT_SOURCE_KEYS: readonly string[] = [...new Set(
  AGENT_READ_TOOLS.flatMap(tool => tool.sourceKeys),
)].sort()

export const AGENT_TOOL_BY_NAME: ReadonlyMap<string, AgentToolDefinition> = new Map(
  AGENT_READ_TOOLS.map(tool => [tool.name, tool] as const),
)

/** Canonical tool declaration input for the current runtime binding hash. */
export function getAgentToolSchemaSnapshotV1(): unknown {
  return AGENT_READ_TOOLS.map(tool => ({
    name: tool.name,
    description: tool.description,
    risk: tool.risk,
    parameters: tool.parameters,
    sourceKeys: [...tool.sourceKeys],
    inputBudgetTokens: tool.inputBudgetTokens,
  }))
}

export async function executeAgentTool(
  name: string,
  context: AgentToolExecutionContext,
  args: Record<string, unknown> = {},
): Promise<AgentToolResult> {
  const locale = context.locale
  const tool = AGENT_TOOL_BY_NAME.get(name)
  if (!tool) {
    if (locale !== undefined) await prepareProjectCopyLocale(locale)
    return {
      ok: false,
      content: '',
      error: ((sfReadOnlyP0: string) => formatSfReadOnlyText(locale, "/source_9a08ad8f5911e2988b47a010", `未知工具：${sfReadOnlyP0}`, {p0: sfReadOnlyP0}))(`${(name)}`),
      meta: emptyMeta(name, [], 0),
    }
  }
  return tool.execute(context, args)
}
