import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { migrateTextOpenWorldSaveToReleaseV1, previewTextOpenWorldSaveMigrationV1, readTextOpenWorldSaveMigrationReceiptV1 } from '../open-world/player-save-migration'
import { readBoundInstances } from '../product/runtime-instances'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readOpenWorldSession } from './open-world-player'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_open_world_player_migration_preview']
type Migrate = McpToolArguments['storyforge_open_world_player_migrate']

const migrationSeed = (sessionId: number, operationId: string) => `mcp-open-world-migration:${sessionId}:${operationId}`

export async function getMcpOpenWorldMigration(owner: Owner, input: Preview) {
  const { session } = await readOpenWorldSession(owner, input.sessionId)
  const target = await db.productReleases.get(input.targetReleaseId)
  if (!target || target.productType !== 'text-open-world' || !await assertRecordInScope(owner.scope, 'productReleases', target, { owner: 'work' })) throw mcpUnavailable()
  const preview = await previewTextOpenWorldSaveMigrationV1({ scope: owner.scope, sourceSessionId: input.sessionId, targetProductReleaseId: input.targetReleaseId })
  return { session, preview }
}

export async function previewMcpOpenWorldMigration(owner: Owner, input: Migrate) {
  const { session, preview } = await getMcpOpenWorldMigration(owner, input)
  if (preview.previewHash !== input.previewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_253ab25cca7fec2a6d841bea', 'The native migration preview changed. Inspect the current source and target versions.'))
  return { title: session.title, review: { location: preview.summary.locationLabel, label: preview.target.releaseLabel,
    subject: input.title, baseSequence: preview.source.throughSequence, description: preview.warnings.join('\n') } }
}

export async function recoverMcpOpenWorldMigration(owner: Owner, sessionId: number, operationId: string) {
  const children = (await readBoundInstances(owner.scope)).filter(row => row.kind === 'text-open-world' && row.seed === migrationSeed(sessionId, operationId))
  if (children.length !== 1 || !children[0].id || children[0].parentSessionId !== sessionId) return undefined
  const child = children[0]
  const verified = await readOpenWorldSession(owner, child.id!)
  const receipt = await readTextOpenWorldSaveMigrationReceiptV1({ scope: owner.scope, sourceSessionId: sessionId, migratedSessionId: child.id! })
  return { ...receipt, runtimeSourceHash: verified.runtime.runtimeSourceHash, releaseId: verified.session.productReleaseId, title: verified.session.title }
}

export async function migrateMcpOpenWorldSave(owner: Owner, auth: McpAuthorization, input: Migrate, operationId: string) {
  await previewMcpOpenWorldMigration(owner, input)
  const { receipt } = await migrateTextOpenWorldSaveToReleaseV1({ scope: owner.scope, sourceSessionId: input.sessionId,
    targetProductReleaseId: input.targetReleaseId, expectedPreviewHash: input.previewHash, title: input.title },
  { seed: migrationSeed(input.sessionId, operationId), assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await recoverMcpOpenWorldMigration(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (!actual || actual.receiptHash !== receipt.receiptHash) throw new ProjectCopyError('/source_30cc183bcdb84a60973adc6c', 'The exact native migration receipt could not be verified.')
  return actual
}
