import { getLang, type LangCode } from '../../i18n'
import { LocalizedMessageError } from '../../i18n/message-error'
import { WorkflowInputError } from '../../i18n/workflow-ui'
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
  locale?: LangCode; project?: Project; work?: Work | null; worldGroupId: number | null
  compiled: CompiledWorkflowGraph; step: PromptWorkflowStep; outputs: Map<string, string>; userInput?: string
}) {
  const { project, work, worldGroupId, compiled, step, outputs, userInput } = input
  const prompts = usePromptStore.getState()
  const locale = input.locale ?? getLang()
  const selected = step.templateId == null ? undefined : prompts.templates.find(row => row.id === step.templateId)
  if (step.templateId != null && !selected) throw new LocalizedMessageError(locale, 'promptLibrary.notFound', { id: step.templateId })
  const template = selected ? prompts.resolveTemplate(selected, locale) : prompts.getActive(step.promptModuleKey, locale)
  const templateSource = structuredClone(selected ?? prompts.templates.find(row => row.id === template.id) ?? template)
  const upstreamInputs = collectWorkflowUpstreamInputs(compiled, step.stepId, outputs)
  if (template.variableBindings?.length) {
    const bound = await assembleBoundPrompt({
      locale, template, project, work, worldGroupId,
      previousOutput: formatWorkflowUpstreamContext(upstreamInputs, locale),
      workflowValues: groupWorkflowInputsByVariable(upstreamInputs, locale),
      userHint: [step.userHint?.trim(), userInput?.trim()].filter(Boolean).join('\n'),
      manualValues: step.inputValues, parameterValues: step.parameterValues,
    })
    if (bound.missingScopes.length) throw new WorkflowInputError('scopes', bound.missingScopes)
    if (bound.missingVariables.length) throw new WorkflowInputError('variables',
      template.variableBindings.filter(binding => bound.missingVariables.includes(binding.label)).map(binding => binding.variable), templateSource)
    return { template, messages: bound.messages }
  }

  // Keep the native experiment's optional context sources independent.
  let assembledContext = ''
  let worldRulesContext = ''
  if (project?.id) {
    const scope = { locale, projectId: project.id, worldGroupId }
    assembledContext = await assembleContext({ ...scope,
      sourceKeys: ['canonAssertions', 'storyCore', 'worldview', 'powerSystem', 'cultivationProgress', 'characters', 'codex'],
    }).then(result => result.text, () => '')
    worldRulesContext = await assembleContext({ ...scope, sourceKeys: ['worldRules'] }).then(result => result.text, () => '')
  }
  const context = assembleWorkflowStepVars({
    locale, step, projectName: work?.title, genres: work?.genres.join('、'), assembledContext, worldRulesContext, userInput, upstreamInputs,
  })
  const { messages } = renderPrompt(template, context, { locale, parameterValues: step.parameterValues })
  return { template, messages }
}
