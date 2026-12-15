import type { LangCode } from '../../i18n/catalog'
import type { WorkflowUpstreamInput } from './graph'
import {
  formatWorkflowUpstreamContext,
  groupWorkflowInputsByVariable,
} from './graph'

/**
 * FB-1 修复 · 工作流步骤上下文整形(纯函数,可单测)。
 *
 * IO 部分(从 ref 取显式入边输出、调 assembleContext)由 assembleWorkflowStepMessages 负责。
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
