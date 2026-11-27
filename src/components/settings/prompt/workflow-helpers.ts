/**
 * 工作流面板 —— 公共常量 & 纯函数
 * ------------------------------------------------------------
 * 从 PromptWorkflowsPanel.tsx 抽出的无 React 依赖的部分：
 * - 模块键列表 / 保存目标预设
 * - SaveTarget ↔ select value 的互转
 * - saveTarget 的当前语言展示
 *
 * 保存目标的协议值不随语言改变。
 */

import { translateWorkflowUi, type WorkflowUiKey } from '../../../i18n/workflow-ui'
import type { SaveTarget } from '../../../lib/types/workflow'
import type { LangCode } from '../../../i18n/catalog'
import type { WorkflowUpstreamInput } from '../../../lib/workflow/graph'
import {
  formatWorkflowUpstreamContext,
  groupWorkflowInputsByVariable,
} from '../../../lib/workflow/graph'

/**
 * FB-1 修复 · 工作流步骤上下文整形(纯函数,可单测)。
 *
 * IO 部分(从 ref 取显式入边输出、调 assembleContext)留在 WorkflowRunner;
 * 本函数只负责「把各路上下文摆进模板变量槽位」的纯逻辑,因此能脱离 React/DB 直接测。
 *
 * 关键不变量:
 * - projectName/genres/dimension 必须有值(此前全空导致 AI 失去依据)
 * - worldContext 是所有工作流步骤模板共用的「前序上下文」槽位:
 *   已存项目设定(assembledContext)+ 图中指向本节点的输入都汇入这里。
 * - 非 worldContext 端口按 targetVariable 写入对应模板变量。
 */
export function assembleWorkflowStepVars(params: {
  locale?: LangCode
  step: { label?: string; userHint?: string; inputMapping?: Record<string, string> }
  projectName?: string
  genres?: string
  assembledContext?: string
  worldRulesContext?: string
  userInput?: string
  /** FLOW-1 显式图入边；所有跨节点数据只能由这里进入。 */
  upstreamInputs: WorkflowUpstreamInput[]
}): Record<string, string | number | undefined> {
  const {
    step,
    projectName,
    genres,
    assembledContext,
    worldRulesContext,
    userInput,
    upstreamInputs,
  } = params
  const ctx: Record<string, string | number | undefined> = {}

  ctx.projectName = projectName ?? ''
  ctx.genres = genres ?? ''
  ctx.dimension = step.label ?? ''
  const mergedUserHint = [step.userHint?.trim(), userInput?.trim()].filter(Boolean).join('\n')
  if (mergedUserHint) ctx.userHint = mergedUserHint

  const graphValues = groupWorkflowInputsByVariable(upstreamInputs, params.locale)
  for (const [variable, value] of Object.entries(graphValues)) {
    if (variable !== 'worldContext') ctx[variable] = value
  }

  if (worldRulesContext) ctx.worldRulesContext = worldRulesContext

  // 通用前序上下文槽位：已存设定 + 显式图入边。
  const upstreamContext = formatWorkflowUpstreamContext(upstreamInputs, params.locale)
  const prior = [assembledContext, upstreamContext].filter(Boolean).join('\n\n')
  if (prior) ctx.worldContext = prior

  return ctx
}

/** WorkflowEditor 下拉选项使用的模块键列表（与 prompt-seeds 的 system moduleKey 保持一致） */
export const ALL_MODULE_KEYS_FOR_WORKFLOW = [
  'worldview.dimension', 'character.generate', 'character.dimension',
  'worldview.worldbuilding', 'character.design',
  'story.brief', 'story.ideation', 'story.positioning', 'story.core', 'story.packaging',
  'research.method', 'prompt.operations',
  'outline.volume', 'outline.chapter',
  'outline.plot', 'outline.structure', 'outline.long-form', 'outline.short-story', 'outline.serialization',
  'detail.chapter-planning',
  'chapter.content', 'chapter.continue', 'chapter.polish', 'chapter.expand', 'chapter.condense',
  'chapter.rewrite', 'chapter.check', 'chapter.de-ai',
  'chapter.drafting', 'chapter.continuity', 'chapter.line-editing',
  'review.developmental', 'review.line-editing', 'review.reader-validation',
  'foreshadow.generate', 'story.generate', 'rules.generate', 'detail.scene',
  'geography.concept-map', 'geography.image-map-prompt',
] as const

/** WorkflowEditor "自动保存目标" 下拉预设 */
export const SAVE_TARGET_PRESETS = [
  { value: '' },
  { value: 'worldview-field:worldOrigin' },
  { value: 'worldview-field:powerHierarchy' },
  { value: 'worldview-field:summary' },
  { value: 'storyCore-field:logline' },
  { value: 'storyCore-field:concept' },
  { value: 'storyCore-field:theme' },
  { value: 'storyCore-field:centralConflict' },
  { value: 'storyCore-field:mainPlot' },
  { value: 'creativeRules-field:writingStyle' },
  { value: 'creativeRules-field:atmosphere' },
  { value: 'create-characters:_' },
  { value: 'create-outline-nodes:_' },
  { value: 'create-foreshadows:_' },
] as const

/** SaveTarget 转 select value 字符串（`type:field` 或 `type:_`） */
export function saveTargetToValue(st?: SaveTarget): string {
  if (!st) return ''
  if (
    st.type === 'create-characters' ||
    st.type === 'create-outline-nodes' ||
    st.type === 'create-foreshadows'
  ) {
    return `${st.type}:_`
  }
  return `${st.type}:${(st as { field: string }).field}`
}

/** select value 字符串反解为 SaveTarget */
export function valueToSaveTarget(v: string): SaveTarget | undefined {
  if (!v) return undefined
  const [type, field] = v.split(':')
  if (
    type === 'create-characters' ||
    type === 'create-outline-nodes' ||
    type === 'create-foreshadows'
  ) {
    return { type } as SaveTarget
  }
  return {
    type: type as 'worldview-field' | 'storyCore-field' | 'creativeRules-field',
    field,
    mode: 'replace',
  }
}

/** Display labels are resolved without changing canonical target fields. */
const SAVE_TARGET_FIELD_LABELS: Record<string, WorkflowUiKey> = {
  worldOrigin: 'field_worldOrigin', powerHierarchy: 'field_powerHierarchy', summary: 'field_summary',
  logline: 'field_logline', concept: 'field_concept', theme: 'field_theme', centralConflict: 'field_centralConflict',
  mainPlot: 'field_mainPlot', writingStyle: 'field_writingStyle', atmosphere: 'field_atmosphere',
}
export function targetLabel(target: SaveTarget, locale: LangCode = 'zh-CN'): string {
  if (target.type === 'create-characters') return translateWorkflowUi(locale, 'target_characters')
  if (target.type === 'create-outline-nodes') return translateWorkflowUi(locale, 'target_outlines')
  if (target.type === 'create-foreshadows') return translateWorkflowUi(locale, 'target_foreshadows')
  const field = (target as { field?: string }).field || ''
  const label = SAVE_TARGET_FIELD_LABELS[field] ? translateWorkflowUi(locale, SAVE_TARGET_FIELD_LABELS[field]) : field
  if (target.type === 'worldview-field') return translateWorkflowUi(locale, 'target_worldview', { field: label })
  if (target.type === 'storyCore-field') return translateWorkflowUi(locale, 'target_story', { field: label })
  if (target.type === 'creativeRules-field') return translateWorkflowUi(locale, 'target_rules', { field: label })
  return ''
}
export function saveTargetPresetLabel(value: string, locale: LangCode): string {
  const target = valueToSaveTarget(value)
  if (!target) return translateWorkflowUi(locale, 'target_none')
  const label = targetLabel(target, locale)
  return target.type.startsWith('create-') ? translateWorkflowUi(locale, 'batchRequirement', { target: label }) : label
}
