import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AgentRunWorkflowKind } from '../types/agent-run'
import { readInspirationPreparationModeV1, readInspirationReverseModeV1 } from '../inspiration/preparation-contract'
import { affirmativeAuthorActionsV1 } from './author-intent'
import {
  getAgentSkillV1,
  resolveAgentSkillV1,
  type AgentSkillId,
  type DomainAgentId,
} from './skill-registry'

export type MasterWorkflowReasonCodeV1 =
  | 'single-explicit-domain'
  | 'multiple-explicit-domains'
  | 'outline-prose-confirmation-barrier'
  | 'perspective-resolution-required'
  | 'explicit-independent-fan-out'
  | 'fan-out-disabled'
  | 'classifier-disabled'
  | 'domain-ambiguous'

export interface MasterWorkflowDefinitionV1 {
  version: 1
  id: string
  label: string
  strategy: 'direct' | 'sequential' | 'fan-out'
  planner: 'skip' | 'required'
  runContractWorkflowKind: Extract<
    AgentRunWorkflowKind,
    'direct-generation' | 'multi-domain-sequential' | 'fan-out-synthesize'
  >
}

export function masterWorkflows(locale?: LangCode) {
  return [
  {
    version: 1,
    id: 'single-domain-direct',
    label: formatProjectCopyText(locale, '/source_1727920a50790531cd494b50', '单领域直接执行'),
    strategy: 'direct',
    planner: 'skip',
    runContractWorkflowKind: 'direct-generation',
  },
  {
    version: 1,
    id: 'multi-domain-sequential',
    label: formatProjectCopyText(locale, '/source_5096aac2b9e61d33e7e9c551', '多领域顺序执行'),
    strategy: 'sequential',
    planner: 'required',
    runContractWorkflowKind: 'multi-domain-sequential',
  },
  {
    version: 1,
    id: 'staged-author-confirmed',
    label: formatProjectCopyText(locale, '/source_5b00d750598d401785bbda67', '作者确认分阶段执行'),
    strategy: 'sequential',
    planner: 'required',
    runContractWorkflowKind: 'multi-domain-sequential',
  },
  {
    version: 1,
    id: 'multi-domain-fan-out',
    label: formatProjectCopyText(locale, '/source_0879740f62e34a4d19de5cbd', '多领域有限并行'),
    strategy: 'fan-out',
    planner: 'required',
    runContractWorkflowKind: 'fan-out-synthesize',
  },
  {
    version: 1,
    id: 'conservative-sequential',
    label: formatProjectCopyText(locale, '/source_4f3afc32528292cbf91bb8f7', '保守顺序执行'),
    strategy: 'sequential',
    planner: 'required',
    runContractWorkflowKind: 'multi-domain-sequential',
  },
  ] as const satisfies readonly MasterWorkflowDefinitionV1[]
}

export const MASTER_WORKFLOWS = masterWorkflows()

export type MasterWorkflowIdV1 = typeof MASTER_WORKFLOWS[number]['id']

export interface MasterWorkflowSelectionV1 {
  version: 1
  workflowId: MasterWorkflowIdV1
  reasonCodes: MasterWorkflowReasonCodeV1[]
}

export function validateMasterWorkflowDefinitionsV1(
  definitions: readonly MasterWorkflowDefinitionV1[],
): void {
  const ids = new Set<string>()
  for (const workflow of definitions) {
    if (workflow.version !== 1 || !/^[a-z][a-z0-9-]+$/.test(workflow.id)) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_71f59ee8a495916555150582", `Master Workflow ${sfErrorP03} 版本或 ID 无效`, {p0: sfErrorP03}))(`${(workflow.id)}`)
    }
    if (ids.has(workflow.id)) throw ((sfErrorP02) => new SfProjectCopyError("/source_fa4f45833ec71216f3a1ef21", `Master Workflow ID 重复：${sfErrorP02}`, {p0: sfErrorP02}))(`${(workflow.id)}`)
    ids.add(workflow.id)
    if (
      (workflow.strategy === 'direct' && (
        workflow.planner !== 'skip' || workflow.runContractWorkflowKind !== 'direct-generation'
      ))
      || (workflow.strategy === 'sequential' && (
        workflow.planner !== 'required' || workflow.runContractWorkflowKind !== 'multi-domain-sequential'
      ))
      || (workflow.strategy === 'fan-out' && (
        workflow.planner !== 'required' || workflow.runContractWorkflowKind !== 'fan-out-synthesize'
      ))
    ) throw ((sfErrorP0) => new SfProjectCopyError("/source_cb4bde1f7f20172e9f07625e", `Master Workflow ${sfErrorP0} 的执行策略契约无效`, {p0: sfErrorP0}))(`${(workflow.id)}`)
  }
}

validateMasterWorkflowDefinitionsV1(MASTER_WORKFLOWS)

export const MASTER_WORKFLOW_BY_ID: ReadonlyMap<string, MasterWorkflowDefinitionV1> = new Map(
  MASTER_WORKFLOWS.map(workflow => [workflow.id, workflow]),
)

const REASON_CODES: readonly MasterWorkflowReasonCodeV1[] = [
  'single-explicit-domain',
  'multiple-explicit-domains',
  'outline-prose-confirmation-barrier',
  'perspective-resolution-required',
  'explicit-independent-fan-out',
  'fan-out-disabled',
  'classifier-disabled',
  'domain-ambiguous',
]

export const MASTER_WORKFLOW_CLASSIFIER_STORAGE_KEY = 'storyforge:harness:workflow-classifier-v1'
export const MASTER_WORKFLOW_FAN_OUT_STORAGE_KEY = 'storyforge:harness:fan-out-v1'

export function isMasterWorkflowClassifierEnabledV1(): boolean {
  try {
    return globalThis.localStorage?.getItem(MASTER_WORKFLOW_CLASSIFIER_STORAGE_KEY) !== 'disabled'
  } catch {
    return true
  }
}

export function isMasterFanOutEnabledV1(): boolean {
  try {
    return globalThis.localStorage?.getItem(MASTER_WORKFLOW_FAN_OUT_STORAGE_KEY) !== 'disabled'
  } catch {
    return true
  }
}

export function classifyRequestedDomainIdsV1(request: string): Set<DomainAgentId> {
  const header = request.trimStart()
  if (/^inspiration(?:Preparation)?Mode\b/.test(header)
    && (readInspirationPreparationModeV1(header, 'header') || readInspirationReverseModeV1(header, true))) return new Set(['inspiration'])
  request = affirmativeAuthorActionsV1(request)
  const hasWorldGame = /(?:生成|创建|制作|演化|改编|开发|做成).{0,24}(?:文字游戏|分支互动叙事|分支叙事|文字冒险|AVG|视觉小说)|(?:文字游戏|分支互动叙事|分支叙事|文字冒险|AVG|视觉小说).{0,24}(?:生成|创建|制作|演化|改编|开发|做成)/i.test(request)
  const hasInspiration = /灵感|反推|碎片|脑洞/.test(request)
  const hasProse = /正文|续写|接着写|继续写|写(?:作|出|完)?第\s*[零〇一二两三四五六七八九十百千\d]+\s*章|写.{0,12}(?:场景|片段|开头|一段|结尾)/.test(request)
  const outlineMention = /细纲|场景拆分|大纲|卷纲|章纲|章节规划|剧情结构|情节结构|故事线|主线|支线|复线/.test(request)
  const outlineAction = (
    /(?:生成|创建|新增|规划|设计|展开|补充|完善|修改|重做).{0,12}(?:细纲|场景拆分|大纲|卷纲|章纲|章节规划|剧情结构|情节结构|故事线|主线|支线|复线)/.test(request)
    || /(?:细纲|场景拆分|大纲|卷纲|章纲|章节规划|剧情结构|情节结构|故事线|主线|支线|复线).{0,12}(?:生成|创建|新增|规划|设计|展开|补充|完善|修改|重做)/.test(request)
  )
  const storyCoreMention = /故事核心|目标字段\s*=\s*(?:logline|concept|theme|centralConflict|plotPattern|mainPlot|subPlots)\b/i.test(request)
  const pinnedStoryCoreTask = /^生成故事核心字段。目标字段\s*=\s*(?:logline|concept|theme|centralConflict|plotPattern|mainPlot|subPlots)\b/i.test(request)
  const creativeRulesMention = /创作规则|目标字段\s*=\s*(?:writingStyle|atmosphere|specialRequirements)\b/i.test(request)
  const pinnedCreativeRulesTask = /^生成创作规则字段。目标字段\s*=\s*(?:writingStyle|atmosphere|specialRequirements)\b/i.test(request)
  const hasOutline = hasWorldGame
    ? false
    : pinnedStoryCoreTask || pinnedCreativeRulesTask
    ? false
    : hasProse
      ? outlineAction
      : storyCoreMention
        ? outlineAction
        : outlineMention
  const worldMention = creativeRulesMention || /世界|设定|起源|文明|力量|体系|时代|地理|故事核心/.test(request)
  const worldObject = '(?:世界观|世界设定|世界起源|世界|背景设定|文明设定|力量体系|时代背景|地理设定|故事核心|创作规则)'
  const characterMention = /角色|人物|主角|配角|反派|npc/i.test(request)
  const clauses = request.split(/[，。；！？\n,;!?]|(?:并且|同时|然后|以及|并|再)(?=创建|生成|设计|新增|塑造|补充|完善|修改|调整|更新|重做)/)
  // A character mentioned as context for a world rule is not a character task.
  // Keep independent actions in separate clauses, including explicit mixed requests.
  const characterActionClauses = new Set(clauses.filter(clause => {
    const action = /(?:创建|生成|设计|新增|塑造|补充|完善|修改|调整|更新|重做)(.{0,12}?)(?:角色|人物|主角|配角|反派|npc)/i.exec(clause)
    const contextualTarget = /世界|设定|力量|体系|规则|机制|大纲|正文/
    const coordinatedObject = action && /(?:世界|世界观|世界设定)(?:和|与|及|、)(?:一个|一位)?$/.test(action[1])
    const characterInWorld = action && /(?:世界|世界观|设定)(?:中|里|内)的?$/.test(action[1])
    if (action && (!contextualTarget.test(action[1]) || coordinatedObject || characterInWorld)) {
      const tail = clause.slice(action.index + action[0].length)
      if (!/^(?:所?在|使用|遵守|受到|适用|相关|的).{0,12}(?:世界|设定|力量|体系|规则|机制)/.test(tail)) return true
    }
    // Subject-first requests: “主角的外貌需要修改”. Do not cross a world target.
    const reverse = /(?:角色|人物|主角|配角|反派|npc)(.{0,12}?)(?:创建|生成|设计|新增|塑造|补充|完善|修改|调整|更新|重做)/i.exec(clause)
    return !!reverse && !contextualTarget.test(reverse[1])
  }))
  const characterAction = characterActionClauses.size > 0
  const worldAction = clauses.some(clause => {
    const characterClause = characterActionClauses.has(clause)
    const forward = new RegExp(`(?:创建|生成|设计|新增|建立|补充|完善|修改|重做).{0,12}${worldObject}`).exec(clause)
    // “设计这个世界中的主角” targets a character, not the existing world.
    if (forward && !(characterClause && /^(?:中|里|内)(?:的)?/.test(clause.slice(forward.index + forward[0].length)))) return true
    const reverse = new RegExp(`${worldObject}.{0,12}(?:创建|生成|设计|新增|建立|补充|完善|修改|重做)`).exec(clause)
    if (!reverse) return false
    // “按世界设定修改现有角色” uses the world as context. Keep a separate
    // clause such as “世界设定需要修改” as an explicit world action.
    return !(characterClause && /^(?:现有|已有|一位|一个|一名|新的|新|这个|这位|的|\s){0,3}(?:角色|人物|主角|配角|反派|npc)/i
      .test(clause.slice(reverse.index + reverse[0].length)))
  })
  if (/(?:创作|完成|写完|制作).{0,10}(?:整部|全书|一部|这部).{0,8}(?:长篇|小说|作品)|(?:从零|从头).{0,12}(?:写到完结|创作长篇)/.test(request)) return new Set<DomainAgentId>(['world-origin', 'character', 'outline', 'prose'])
  const downstreamWriting = hasOutline || hasProse
  const hasWorld = hasWorldGame ? false : downstreamWriting || characterAction ? worldAction : worldMention
  const hasCharacter = downstreamWriting || hasWorld ? characterAction : characterMention
  return new Set<DomainAgentId>([
    ...(hasWorld ? ['world-origin' as const] : []),
    ...(hasCharacter ? ['character' as const] : []),
    ...(hasInspiration ? ['inspiration' as const] : []),
    ...(hasOutline ? ['outline' as const] : []),
    ...(hasProse ? ['prose' as const] : []),
  ])
}

export function selectAgentSkillIdV1(agentId: DomainAgentId, request: string): AgentSkillId {
  if (agentId === 'inspiration') {
    const header = request.trimStart()
    if (readInspirationPreparationModeV1(header, 'header')) return 'inspiration.prepare'
    if (readInspirationReverseModeV1(header, true)) return 'inspiration.reverse'
  }
  request = affirmativeAuthorActionsV1(request)
  if (agentId === 'outline') {
    if (/细纲|场景拆分|拆.{0,8}场景/.test(request)) return 'outline.details'
    if (/(?:映射|分析|更新).{0,10}(?:本章|章节).{0,10}(?:故事线|进度|交汇)|(?:动态进度|故事线进度)/.test(request)) {
      return 'outline.storyline-progress'
    }
    if (/故事线|主线|支线|复线/.test(request)) {
      return 'outline.story-arcs'
    }
    if (/章纲|章节大纲|章节规划|展开.{0,8}(?:卷纲|章节)|(?:卷纲|章节).{0,8}展开/.test(request)) {
      return 'outline.chapters'
    }
    if (/卷纲|卷级|分卷|全书大纲|新增.{0,6}卷|规划.{0,6}卷/.test(request)) {
      return 'outline.volumes'
    }
    return 'outline.compose'
  }
  if (agentId === 'prose') {
    return /续写|接着写|继续写|承接.{0,6}正文/.test(request)
      ? 'prose.continue'
      : 'prose.generate'
  }
  if (agentId === 'world-origin') {
    if (/创作规则|目标字段\s*=\s*(?:writingStyle|atmosphere|specialRequirements)\b/i.test(request)) {
      return 'world-origin.creative-rules'
    }
    return /故事核心|目标字段\s*=\s*(?:logline|concept|theme|centralConflict|plotPattern|mainPlot|subPlots)\b/i.test(request)
      ? 'world-origin.story-core'
      : 'world-origin.worldview-field'
  }
  if (agentId === 'character') return /补全|完善|补充|修改|调整|更新/.test(request) && !/新建|新增|创建|新角色|(?:设计|生成|塑造).{0,10}(?:主角|角色|人物)/.test(request) ? 'character.supplement' : 'character.create'
  return readInspirationPreparationModeV1(request, 'legacy-label') ? 'inspiration.prepare' : 'inspiration.reverse'
}

export function classifyMasterWorkflowV1(request: string): MasterWorkflowSelectionV1 {
  const domains = classifyRequestedDomainIdsV1(request)
  if (domains.has('outline') && domains.has('prose')) {
    return {
      version: 1,
      workflowId: 'staged-author-confirmed',
      reasonCodes: ['outline-prose-confirmation-barrier', 'multiple-explicit-domains'],
    }
  }
  if (
    domains.size > 1
    && domains.has('inspiration')
    && domains.has('world-origin')
    && !domains.has('outline')
    && !domains.has('prose')
    && /并行|同时|分别|各自/.test(request)
  ) {
    return {
      version: 1,
      workflowId: 'multi-domain-fan-out',
      reasonCodes: ['explicit-independent-fan-out', 'multiple-explicit-domains'],
    }
  }
  if (domains.size === 1 && /视角|第一人称|第三人称限知/.test(request)) {
    return {
      version: 1,
      workflowId: 'conservative-sequential',
      reasonCodes: ['perspective-resolution-required', 'single-explicit-domain'],
    }
  }
  if (domains.size === 1) {
    return { version: 1, workflowId: 'single-domain-direct', reasonCodes: ['single-explicit-domain'] }
  }
  if (domains.size > 1) {
    return { version: 1, workflowId: 'multi-domain-sequential', reasonCodes: ['multiple-explicit-domains'] }
  }
  return { version: 1, workflowId: 'conservative-sequential', reasonCodes: ['domain-ambiguous'] }
}

export function selectMasterWorkflowV1(request: string): MasterWorkflowSelectionV1 {
  if (!isMasterWorkflowClassifierEnabledV1()) {
    return { version: 1, workflowId: 'conservative-sequential', reasonCodes: ['classifier-disabled'] }
  }
  const selected = classifyMasterWorkflowV1(request)
  if (selected.workflowId === 'multi-domain-fan-out' && !isMasterFanOutEnabledV1()) {
    return {
      version: 1,
      workflowId: 'multi-domain-sequential',
      reasonCodes: ['fan-out-disabled', 'multiple-explicit-domains'],
    }
  }
  return selected
}

export function parseMasterWorkflowSelectionV1(value: unknown): MasterWorkflowSelectionV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new SfProjectCopyError("/source_47fa86b8c3bf00af6dfe7095", '主 Agent workflow 必须是对象')
  }
  const record = value as Record<string, unknown>
  const keys = Object.keys(record).sort()
  if (keys.join(',') !== 'reasonCodes,version,workflowId') {
    throw new SfProjectCopyError("/source_37bdebcfd3aa265626daa02b", '主 Agent workflow 字段不符合严格契约')
  }
  if (record.version !== 1 || !MASTER_WORKFLOW_BY_ID.has(String(record.workflowId))) {
    throw new SfProjectCopyError("/source_e2eabf86b1d3fea4f432641d", '主 Agent workflow 版本或 ID 无效')
  }
  if (
    !Array.isArray(record.reasonCodes)
    || record.reasonCodes.length < 1
    || record.reasonCodes.some(code => !REASON_CODES.includes(code as MasterWorkflowReasonCodeV1))
    || new Set(record.reasonCodes).size !== record.reasonCodes.length
  ) {
    throw new SfProjectCopyError("/source_bc51a9c4f4db43fe0fd55a30", '主 Agent workflow reasonCodes 无效')
  }
  return {
    version: 1,
    workflowId: record.workflowId as MasterWorkflowIdV1,
    reasonCodes: record.reasonCodes as MasterWorkflowReasonCodeV1[],
  }
}

export function getMasterWorkflowV1(selection: MasterWorkflowSelectionV1): MasterWorkflowDefinitionV1 {
  const parsed = parseMasterWorkflowSelectionV1(selection)
  return MASTER_WORKFLOW_BY_ID.get(parsed.workflowId)!
}

export function assertMasterWorkflowTaskCompatibilityV1(
  selection: MasterWorkflowSelectionV1,
  tasks: ReadonlyArray<{
    id?: string
    agentId: DomainAgentId
    skillId?: string
    dependsOn?: readonly string[]
  }>,
): void {
  const workflow = getMasterWorkflowV1(selection)
  if (workflow.strategy === 'direct' && tasks.length !== 1) {
    throw new SfProjectCopyError("/source_29b9275392e42668f5d60537", '单领域直接工作流必须且只能包含一个任务')
  }
  for (const task of tasks) {
    if (task.skillId) getAgentSkillV1(task.skillId, task.agentId)
  }
  if (workflow.strategy === 'fan-out' && !hasMasterFanOutPairV1(tasks)) {
    throw new SfProjectCopyError("/source_c01ecf64f042eef6f4880630", '有限 fan-out 工作流至少需要一对无依赖且写目标不冲突的任务')
  }
}

export function isMasterAgentRunWorkflowKindV1(value: AgentRunWorkflowKind): boolean {
  return value === 'direct-generation'
    || value === 'multi-domain-sequential'
    || value === 'fan-out-synthesize'
}

interface FanOutTaskLikeV1 {
  id?: string
  agentId: DomainAgentId
  skillId?: string
  dependsOn?: readonly string[]
}

function taskWriteTables(task: FanOutTaskLikeV1): Set<string> {
  return new Set(resolveAgentSkillV1(task.agentId, task.skillId).writeTargets.map(target => target.table))
}

function tasksHaveWriteConflict(left: FanOutTaskLikeV1, right: FanOutTaskLikeV1): boolean {
  const leftTables = taskWriteTables(left)
  return [...taskWriteTables(right)].some(table => leftTables.has(table))
}

/** Stable, bounded selection for one generation wave. Canon adoption remains serial. */
export function selectMasterFanOutBatchV1<T extends FanOutTaskLikeV1>(
  tasks: readonly T[],
  completedTaskIds: ReadonlySet<string>,
  maxConcurrency = 2,
): T[] {
  const boundedConcurrency = Math.max(1, Math.min(2, Math.floor(maxConcurrency)))
  const available = tasks.filter(task => (
    task.id
    && !completedTaskIds.has(task.id)
    && (task.dependsOn ?? []).every(dependency => completedTaskIds.has(dependency))
  ))
  const selected: T[] = []
  for (const task of available) {
    if (selected.length >= boundedConcurrency) break
    if (selected.some(existing => tasksHaveWriteConflict(existing, task))) continue
    selected.push(task)
  }
  return selected
}

export function hasMasterFanOutPairV1(tasks: readonly FanOutTaskLikeV1[]): boolean {
  if (tasks.length < 2 || tasks.some(task => !task.id)) return false
  const completed = new Set<string>()
  while (completed.size < tasks.length) {
    const batch = selectMasterFanOutBatchV1(tasks, completed, 2)
    if (batch.length > 1) return true
    const next = batch[0]
    if (!next?.id) return false
    completed.add(next.id)
  }
  return false
}
