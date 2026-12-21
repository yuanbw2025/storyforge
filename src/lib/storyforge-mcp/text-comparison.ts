import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { listMountedTextComparisons, type TextComparisonSide } from '../editor/mounted-text-comparison'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

type Owner = WorkspaceOwnershipResolution
type Copy = McpToolArguments['storyforge_work_text_comparison_copy']
type Comparison = ReturnType<typeof listMountedTextComparisons>[number]

function mounted(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return listMountedTextComparisons(owner.scope, owner.project.workspacePurpose === 'world-engine')
}

function revision(comparison: Comparison) {
  const { id, scope, eventId, kind, label, sourceKey } = comparison
  return hashCanonicalValueInTransactionV1({ id, scope, eventId, kind, label, sourceKey })
}

export function listMcpTextComparisons(owner: Owner) {
  return { comparisons: mounted(owner).map(comparison => ({
    comparisonId: comparison.id, eventId: comparison.eventId, kind: comparison.kind, label: comparison.label,
    sourceKind: comparison.sourceKind, revision: revision(comparison),
  })) }
}

export interface McpTextComparisonCopyReview {
  label: string
  side: TextComparisonSide
  bytes: number
}

export function readMcpTextComparisonCopy(owner: Owner, args: Copy) {
  const comparison = mounted(owner).find(item => item.id === args.comparisonId)
  if (!comparison || revision(comparison) !== args.expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_90637b5637c7f8fe0ae74434', 'This comparison changed or closed. Read the currently open comparisons again.'))
  }
  return comparison
}

export function prepareMcpTextComparisonCopy(owner: Owner, args: Copy) {
  const comparison = readMcpTextComparisonCopy(owner, args)
  const file = new Blob([comparison.text[args.side]], { type: 'text/plain' })
  const review: McpTextComparisonCopyReview = { label: comparison.label, side: args.side, bytes: file.size }
  return { file, review }
}
