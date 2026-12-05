import type { PromptTemplate } from '../types/prompt'

export interface AuthoringPromptControlEdit {
  system?: string
  user?: string
  supplement?: string
  parameters?: Record<string, string | number | boolean>
  variables?: Record<string, string>
}

export function readAuthoringPromptControlSnapshot(config: Record<string, unknown>): PromptTemplate | undefined {
  const snapshot = config.promptSnapshot as PromptTemplate | undefined
  return snapshot && typeof snapshot.systemPrompt === 'string' && typeof snapshot.userPromptTemplate === 'string' ? snapshot : undefined
}

export function bindAuthoringPromptControl(config: Record<string, unknown>, template: PromptTemplate) {
  return { ...config, templateId: String(template.id), promptSnapshot: structuredClone(template), parameterValues: {}, manualValues: {} }
}

export function editAuthoringPromptControl(config: Record<string, unknown>, edit: AuthoringPromptControlEdit) {
  const snapshot = readAuthoringPromptControlSnapshot(config)
  const next = { ...config }
  if (snapshot && (edit.system !== undefined || edit.user !== undefined)) {
    next.promptSnapshot = { ...snapshot, systemPrompt: edit.system ?? snapshot.systemPrompt, userPromptTemplate: edit.user ?? snapshot.userPromptTemplate }
  }
  if (edit.supplement !== undefined) next.supplement = edit.supplement
  if (edit.parameters) next.parameterValues = { ...(config.parameterValues as Record<string, unknown> | undefined), ...edit.parameters }
  if (edit.variables) next.manualValues = { ...(config.manualValues as Record<string, string> | undefined), ...edit.variables }
  return next
}
