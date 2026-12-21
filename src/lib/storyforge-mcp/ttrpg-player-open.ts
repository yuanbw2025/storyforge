import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { readVerifiedProductRuntimeHeadV1 } from '../product/runtime-core'
import { assertInstanceBinding } from '../product/runtime-instances'
import { findMountedTtrpgTable, localTtrpgTablePath } from '../ttrpg/local-table-navigation'
import { readTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import { loadTtrpgRuntimeContentV1 } from '../ttrpg/runtime-content'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable } from './authorization'
import { listMcpTtrpgOpenSeats } from './ttrpg-open'

type OpenTable = McpToolArguments['storyforge_ttrpg_player_open']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_2b90cb3522bcc2190b434600', 'Read the saved tabletop’s current head and select that exact version again.'))

async function readTtrpgPlayerHead(owner: WorkspaceOwnershipResolution, sessionId: number) {
  if (!evaluateCurrentProductEntryV1('upper.ttrpg').enterable) throw mcpUnavailable()
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  if (session.kind !== 'ttrpg' || !session.runtimeSourceHash) throw mcpUnavailable()
  const head = await readVerifiedProductRuntimeHeadV1(session)
  if (!head.state.ttrpg?.product) throw mcpUnavailable()
  const table = head.state.ttrpg
  const open = 'runFormat' in table && table.runFormat === 'open'
  if (open && !readTtrpgOpenPreviewEnabledV1()) throw mcpUnavailable()
  return { sessionId, title: session.title, releaseId: session.productReleaseId, buildId: session.productBuildId,
    runtimeSourceHash: session.runtimeSourceHash, baseSequence: head.sequence, baseStateHash: head.stateHash,
    format: open ? 'open' as const : 'scripted' as const }
}

export async function prepareMcpTtrpgPlayerOpen(owner: WorkspaceOwnershipResolution, input: OpenTable) {
  const runtime = await readTtrpgPlayerHead(owner, input.sessionId)
  if (runtime.runtimeSourceHash !== input.runtimeSourceHash || runtime.baseSequence !== input.baseSequence
    || runtime.baseStateHash !== input.baseStateHash) throw changed()
  if (runtime.format === 'open') {
    // The local opening uses the public table bootstrap and selects no viewer.
    const table = await listMcpTtrpgOpenSeats(owner, input.sessionId)
    if (table.baseSequence !== input.baseSequence || table.baseStateHash !== input.baseStateHash) throw changed()
  } else {
    await loadTtrpgRuntimeContentV1({ scope: owner.scope, productRuntimeSessionId: input.sessionId }).catch(() => { throw mcpUnavailable() })
    const latest = await readTtrpgPlayerHead(owner, input.sessionId)
    if (latest.baseSequence !== input.baseSequence || latest.baseStateHash !== input.baseStateHash
      || latest.runtimeSourceHash !== input.runtimeSourceHash) throw changed()
  }
  return { path: localTtrpgTablePath(input.sessionId), runtime }
}

export async function readMcpOpenedTtrpgPlayer(owner: WorkspaceOwnershipResolution, approved: Awaited<ReturnType<typeof prepareMcpTtrpgPlayerOpen>>,
  isCurrent: () => boolean) {
  const { path, runtime: expected } = approved
  const deadline = performance.now() + 12_000
  while (isCurrent()) {
    const mounted = findMountedTtrpgTable(owner.scope, expected.sessionId)
    if (mounted?.sourceHash === expected.runtimeSourceHash) {
      const runtime = await readTtrpgPlayerHead(owner, expected.sessionId)
      if (runtime.runtimeSourceHash !== expected.runtimeSourceHash || runtime.releaseId !== expected.releaseId
        || runtime.buildId !== expected.buildId || runtime.format !== expected.format) throw changed()
      if (isCurrent() && mounted.sequence === runtime.baseSequence && mounted === findMountedTtrpgTable(owner.scope, expected.sessionId)) {
        return { path, runtime }
      }
    }
    if (performance.now() >= deadline) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  throw new McpActionError('conflict', new ProjectCopyText('/source_77c406aa88c228be0aa8324a', 'The connected window did not load the approved native tabletop.'))
}
