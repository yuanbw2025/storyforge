import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { inspectProductProductionTaskEvidenceV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError } from './authorization'
import { hashMcpFile } from './attachments'
import { requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_product_production_task_evidence']
type Read = McpToolArguments['storyforge_product_production_task_evidence_read']
type Selection = Pick<Read, 'index' | 'evidenceHash'> & Partial<Pick<Read, 'runId' | 'runAttempt'>>
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_19ce16eda221cb944922fad4', 'Choose the exact evidence from the current native task and attempt.'))

async function taskEvidence(owner: Owner, input: Target & Partial<Pick<Read, 'runId' | 'runAttempt'>>) {
  const { productionId, buildId, taskKey } = input
  const production = await requireMcpProduction(owner, productionId)
  const result = await inspectProductProductionTaskEvidenceV1({ scope: owner.scope, productionId, taskKey,
    expectedBuildId: buildId, expectedRunId: input.runId, expectedAttempt: input.runAttempt }).catch(() => { throw changed() })
  const current = await requireMcpProduction(owner, productionId)
  if (result.buildNumber !== production.currentBuildNumber || current.currentBuildNumber !== production.currentBuildNumber
    || current.controlEpoch !== production.controlEpoch) throw changed()
  return { title: production.title, ...result }
}

export async function listMcpProductionTaskEvidence(owner: Owner, input: Target, signal: AbortSignal) {
  const { runId, runAttempt, entries, buildNumber } = await taskEvidence(owner, input)
  const offset = input.offset ?? 0
  const page = entries.slice(offset, offset + 25)
  const evidence = await Promise.all(page.map(async ({ content, attempt, kind }, index) => {
    const blob = new Blob([content], { type: 'text/plain' })
    return { index: offset + index, attempt, kind, contentHash: await hashMcpFile(blob, signal), bytes: blob.size }
  }))
  return { buildId: input.buildId, buildNumber, taskKey: input.taskKey, runId, runAttempt, evidence,
    nextOffset: offset + evidence.length < entries.length ? offset + evidence.length : null }
}

export async function readMcpProductionTaskEvidence(owner: Owner, input: Target & Selection, signal: AbortSignal) {
  const { entries, title, buildNumber, runId, runAttempt } = await taskEvidence(owner, input)
  const selected = entries[input.index]
  const blob = selected && new Blob([selected.content], { type: 'text/plain;charset=utf-8' })
  if (!selected || !blob || await hashMcpFile(blob, signal) !== input.evidenceHash) throw changed()
  const review = { title, buildNumber, buildId: input.buildId, taskKey: input.taskKey, runId, runAttempt,
    index: input.index, attempt: selected.attempt, kind: selected.kind, contentHash: input.evidenceHash }
  return { review, blob, filename: `storyforge-${input.taskKey}-${input.index}.txt` }
}
