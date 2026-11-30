import type { GenerationGateIssue } from '../generation/generation-node'
import type { ConsistencyFinding } from '../ai/adapters/consistency-audit-adapter'
import type { WorkshopAdvisory } from './workshop'
import type { AdoptWorkshopResult } from './adopt-workshop'

export type WorkshopIssuePresentationV1 =
  | { kind: 'consistency'; finding: ConsistencyFinding }
  | { kind: 'canon'; proposedValue: string; subject: string; predicate: string; value: string; quote: string }
  | { kind: 'evidence' }
export type WorkshopAdoptionFailureV1 =
  | { kind: 'parse' | 'empty' | 'no-write' }
  | { kind: 'type' | 'reference'; field: string }
  | { kind: 'diagnostic'; diagnostic: string }

const issues = new WeakMap<GenerationGateIssue, { code: string; message: string; presentation: WorkshopIssuePresentationV1 }>()
const defaultCategories = new WeakSet<WorkshopAdvisory>()
const adoptionFailures = new WeakMap<AdoptWorkshopResult, { snapshot: string; presentation: WorkshopAdoptionFailureV1 }>()

/** Presentation never affects a verdict or adds fields to a serialized contract. */
export function withWorkshopIssuePresentationV1<T extends GenerationGateIssue>(issue: T, presentation: WorkshopIssuePresentationV1): T {
  issues.set(issue, { code: issue.code, message: issue.message, presentation: structuredClone(presentation) })
  return issue
}
export function readWorkshopIssuePresentationV1(issue: GenerationGateIssue): WorkshopIssuePresentationV1 | undefined {
  const witness = issues.get(issue)
  return witness && witness.code === issue.code && witness.message === issue.message ? structuredClone(witness.presentation) : undefined
}
export function withWorkshopDefaultCategoryV1<T extends WorkshopAdvisory>(advisory: T, missing: boolean): T {
  if (missing) defaultCategories.add(advisory)
  return advisory
}
export function hasWorkshopDefaultCategoryV1(advisory: WorkshopAdvisory): boolean {
  return defaultCategories.has(advisory) && advisory.category === '其它'
}
export function withWorkshopAdoptionFailureV1<T extends AdoptWorkshopResult>(result: T, presentation: WorkshopAdoptionFailureV1): T {
  adoptionFailures.set(result, { snapshot: JSON.stringify(result), presentation: structuredClone(presentation) })
  return result
}
export function readWorkshopAdoptionFailureV1(result: AdoptWorkshopResult): WorkshopAdoptionFailureV1 | undefined {
  const witness = adoptionFailures.get(result)
  return witness && witness.snapshot === JSON.stringify(result) ? structuredClone(witness.presentation) : undefined
}
