export interface WorkflowTranslationEntry {
  sourceHash: string
  name: string
  description: string
  steps: { sourceStepId: string; label: string; userHint?: string }[]
}
export interface WorkflowTranslationResource { version: 1; locale: string; entries: Record<string, WorkflowTranslationEntry> }
export function parseWorkflowResource(value: unknown, catalog: unknown, locale: string): WorkflowTranslationResource
export function assertWorkflowTranslation(source: { steps: { stepId: string; userHint?: string }[] }, entry: WorkflowTranslationEntry, sourceHash: string): void
