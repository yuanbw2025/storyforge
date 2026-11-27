import type { TaskLengthPlanV1 } from '../types/agent-run'

type DescriptionKey = 'unitAdditional' | 'unitFinal' | 'componentLine' | 'componentNatural' | 'componentReference'
  | 'automaticDescription' | 'automaticReference' | 'components' | 'componentJoin'
  | 'lengthExact' | 'lengthMax' | 'lengthMin' | 'lengthRange' | 'explicitDescription'
type Text = (key: DescriptionKey, params?: Record<string, string | number>) => string

/** Formatting only. Callers validate the frozen plan through its original parser. */
export function renderParsedLengthDescriptionV1(plan: TaskLengthPlanV1, text: Text, options: { includeComponents?: boolean } = {}): string {
  const unit = text(plan.basis === 'additional-text' ? 'unitAdditional' : 'unitFinal')
  if (plan.mode === 'automatic') {
    const parts = options.includeComponents === false ? [] : plan.components.map(part => text('componentLine', { key: part.componentKey,
      description: part.referenceWords === null ? text('componentNatural') : text('componentReference', { count: part.referenceWords, countText: String(part.referenceWords) }) }))
    return text('automaticDescription', {
      reference: plan.referenceWords === null ? '' : text('automaticReference', { unit, count: String(plan.referenceWords) }),
      components: parts.length ? text('components', { components: parts.join(text('componentJoin')) }) : '',
    })
  }
  const bounds = plan.intent.acceptance
  const range = plan.intent.quantifier === 'exact' ? text('lengthExact', { count: String(plan.intent.targetWords) })
    : bounds.minWords === null ? text('lengthMax', { count: String(bounds.maxWords) })
      : bounds.maxWords === null ? text('lengthMin', { count: String(bounds.minWords) })
        : text('lengthRange', { min: String(bounds.minWords), max: String(bounds.maxWords) })
  return text('explicitDescription', { unit, range })
}
