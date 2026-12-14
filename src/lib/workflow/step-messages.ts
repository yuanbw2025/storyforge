import { usePromptStore } from '../../stores/prompt'
import { renderPrompt } from '../ai/prompt-engine'
import { assembleBoundPrompt } from '../ai/prompt-variable-bindings'
import { assembleContext } from '../registry/assemble-context'
import type { Project, Work } from '../types'
import type { PromptWorkflowStep } from '../types/workflow'
import { collectWorkflowUpstreamInputs, formatWorkflowUpstreamContext, groupWorkflowInputsByVariable, type CompiledWorkflowGraph } from './graph'
import { assembleWorkflowStepVars } from './step-variables'

/** Both callers use the selected native template, registered sources and only explicit incoming edges. */
export async function assembleWorkflowStepMessages(input: {
  project?: Project; work?: Work | null; worldGroupId: number | null
  compiled: CompiledWorkflowGraph; step: PromptWorkflowStep; outputs: Map<string, string>; userInput?: string
}) {
  const { project, work, worldGroupId, compiled, step, outputs, userInput } = input
  const prompts = usePromptStore.getState()
  const template = (step.templateId == null ? undefined : prompts.templates.find(row => row.id === step.templateId))
    ?? prompts.getActive(step.promptModuleKey)
  const upstreamInputs = collectWorkflowUpstreamInputs(compiled, step.stepId, outputs)
  if (template.variableBindings?.length) {
    const bound = await assembleBoundPrompt({
      template, project, work, worldGroupId,
      previousOutput: formatWorkflowUpstreamContext(upstreamInputs),
      workflowValues: groupWorkflowInputsByVariable(upstreamInputs),
      userHint: [step.userHint?.trim(), userInput?.trim()].filter(Boolean).join('\n'),
      manualValues: step.inputValues, parameterValues: step.parameterValues,
    })
    if (bound.missingScopes.length) throw new Error('当前模板需要' + bound.missingScopes.join('、') + '范围，请先补齐对应项目/章节选择')
    if (bound.missingVariables.length) throw new Error('请填写必填字段：' + bound.missingVariables.join('、'))
    return { template, messages: bound.messages }
  }

  // Keep the native experiment's optional context sources independent.
  let assembledContext = ''
  let worldRulesContext = ''
  if (project?.id) {
    const scope = { projectId: project.id, worldGroupId }
    assembledContext = await assembleContext({ ...scope,
      sourceKeys: ['canonAssertions', 'storyCore', 'worldview', 'powerSystem', 'cultivationProgress', 'characters', 'codex'],
    }).then(result => result.text, () => '')
    worldRulesContext = await assembleContext({ ...scope, sourceKeys: ['worldRules'] }).then(result => result.text, () => '')
  }
  const context = assembleWorkflowStepVars({
    step, projectName: work?.title, genres: work?.genres.join('、'), assembledContext, worldRulesContext, userInput, upstreamInputs,
  })
  const { messages } = renderPrompt(template, context, { parameterValues: step.parameterValues })
  return { template, messages }
}
