import type { AgentRunOwnerScopeV1 } from '../agent/run/owner-scope'
import type { WorkspaceScope } from '../types'

export type TextComparisonSide = 'original' | 'candidate'

export interface TextComparisonOrigin {
  scope?: AgentRunOwnerScopeV1
  eventId?: number
  kind: 'worldview' | 'history-text' | 'history-keyword'
  label: string
}

interface MountedTextComparison {
  id: string
  scope: AgentRunOwnerScopeV1
  eventId: number
  kind: TextComparisonOrigin['kind']
  label: string
  sourceKind: 'field-value' | 'raw-artifact'
  sourceKey: string
  text: Record<TextComparisonSide, string>
  element: HTMLElement
}

const comparisons = new Set<MountedTextComparison>()

export function registerMountedTextComparison(comparison: MountedTextComparison) {
  comparisons.add(comparison)
  return () => { comparisons.delete(comparison) }
}

export function listMountedTextComparisons(scope: WorkspaceScope, includeWorldHistory: boolean) {
  return [...comparisons].filter(comparison => {
    const { element, scope: owner } = comparison
    if (owner.projectId !== scope.projectId || owner.worldId !== scope.worldId
      || (owner.workId === undefined ? (!includeWorldHistory || comparison.kind === 'worldview') : owner.workId !== scope.workId)) return false
    return element.isConnected && !element.closest('details:not([open]), [hidden]')
      && element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible'
  })
}
