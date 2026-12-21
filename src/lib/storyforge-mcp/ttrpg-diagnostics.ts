import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { draftTtrpgOpenAuthorRevisionV1, exportTtrpgOpenAuthorDiagnosticsV1, listTtrpgOpenAuthorPlaytestsV1,
  readTtrpgOpenAuthorDiagnosticsV1 } from '../ttrpg/open-author-diagnostics'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable } from './authorization'
import { requireMcpProduction } from './production'

type Inspect = McpToolArguments['storyforge_ttrpg_production_diagnostics']
type Read = McpToolArguments['storyforge_ttrpg_production_diagnostics_read']
type Owner = WorkspaceOwnershipResolution
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_37d293686c00196ec828be37', 'The playtest changed. Inspect the diagnostic report again.'))

async function authorProduction(owner: Owner, productionId: number) {
  if ((await requireMcpProduction(owner, productionId)).productType !== 'ttrpg') throw mcpUnavailable()
  return { scope: owner.scope, productionId }
}

async function diagnostic(owner: Owner, { productionId, sessionId }: Required<Inspect>) {
  const locator = { ...await authorProduction(owner, productionId), sessionId }
  const { report, receipt } = await readTtrpgOpenAuthorDiagnosticsV1(locator).catch(() => { throw mcpUnavailable() })
  const summary = { productionId, sessionId, buildNumber: report.source.buildNumber, sourceKind: report.source.sourceKind,
    sequence: report.head.sequence, evaluations: report.evaluations.length, recoveries: report.recoveries.length,
    pending: report.pendingOperations.length, expectedRevision: await sha256Text(receipt) }
  return { summary, request: { ...locator, expectedReceipt: receipt } }
}

export async function inspectMcpTtrpgDiagnostics(owner: Owner, { productionId, sessionId }: Inspect) {
  if (sessionId !== undefined) return (await diagnostic(owner, { productionId, sessionId })).summary
  const source = await authorProduction(owner, productionId)
  return { productionId, playtests: await listTtrpgOpenAuthorPlaytestsV1(source).catch(() => { throw mcpUnavailable() }) }
}

export async function reviewMcpTtrpgDiagnostics(owner: Owner, input: Read) {
  const current = await diagnostic(owner, input)
  if (current.summary.expectedRevision !== input.expectedRevision) throw changed()
  return current
}

export async function exportMcpTtrpgDiagnostics(owner: Owner, input: Read) {
  const { summary, request } = await reviewMcpTtrpgDiagnostics(owner, input)
  const file = input.part === 'report'
    ? { ...await exportTtrpgOpenAuthorDiagnosticsV1(request).catch(() => { throw changed() }), type: 'application/json' }
    : { content: await draftTtrpgOpenAuthorRevisionV1(request).catch(() => { throw changed() }),
      filename: 'ttrpg-revision-draft-' + input.sessionId + '.txt', type: 'text/plain;charset=utf-8' }
  return { summary, file }
}
