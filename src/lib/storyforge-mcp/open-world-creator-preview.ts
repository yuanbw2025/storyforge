import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { startProductProductionPreviewV1 } from '../product-production/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { requireOwnedCreatorBuild } from './open-world-creator-build'
import { readOpenWorldSession } from './open-world-player'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_open_world_creator_play_preview']
type Play = McpToolArguments['storyforge_open_world_creator_play']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_4698019924bd2b09c697dd3b', 'Select the current Creator Build and its exact verified preview package.'))
const previewSeed = (operationId: string) => `mcp.creator.preview.${operationId}`

export async function readMcpCreatorPlayPreview(owner: Owner, input: Preview) {
  const build = await requireOwnedCreatorBuild(owner, input)
  const production = await db.productProductions.get(input.productionId)
  if (production?.productType !== 'text-open-world' || !await assertRecordInScope(owner.scope, 'productProductions', production, { owner: 'work' })) throw mcpUnavailable()
  if (input.worldGroupId !== undefined && !await assertRecordInScope(owner.scope, 'worldGroups', await db.worldGroups.get(input.worldGroupId), { owner: 'world' })) throw mcpUnavailable()
  if (!build.previewHash || !build.rootTerminalReceiptHash || production.currentBuildNumber !== build.buildNumber) throw changed()
  const source = { kind: 'build' as const, productBuildId: input.buildId, expectedPreviewHash: build.previewHash }
  const verified = await verifyProductRuntimeSource({ scope: owner.scope, source }).catch(() => { throw changed() })
  if (verified.runtimePackage.productType !== 'text-open-world' || !verified.runtimePackage.textOpenWorldVNext
    || verified.runtimePackage.textOpenWorldVNext.sourceManifest.kind !== 'world-release') throw changed()
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber, title: production.title,
    previewHash: build.previewHash, packageHash: verified.runtimeSourceHash, worldGroupId: input.worldGroupId ?? null }
}

export async function checkMcpCreatorPlay(owner: Owner, input: Play) {
  const preview = await readMcpCreatorPlayPreview(owner, input)
  if (preview.previewHash !== input.previewHash || preview.packageHash !== input.expectedPackageHash) throw changed()
  return preview
}

export async function recoverMcpCreatorPreviewPlay(owner: Owner, input: Pick<Preview, 'productionId' | 'buildId'>, operationId: string) {
  const build = await requireOwnedCreatorBuild(owner, input)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([input.productionId, operationId]).first()
  if (!command || command.type !== 'request-preview' || command.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const result = JSON.parse(command.resultJson)
  if (result.buildNumber !== build.buildNumber || result.previewHash !== build.previewHash || result.packageHash !== build.packageHash) return undefined
  const sessions = await db.productRuntimeSessions.where('projectId').equals(owner.scope.projectId)
    .filter(row => row.kind === 'text-open-world' && row.productBuildId === input.buildId && row.productReleaseId == null
      && row.seed === previewSeed(operationId)).limit(2).toArray()
  if (sessions.length !== 1 || sessions[0]?.id == null) return undefined
  const { runtime, session } = await readOpenWorldSession(owner, sessions[0].id)
  if (runtime.runtimeSourceHash !== result.packageHash) return undefined
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber, sessionId: runtime.sessionId,
    title: runtime.title, runtimeSourceHash: runtime.runtimeSourceHash, previewHash: build.previewHash, worldGroupId: session.worldGroupId }
}

export async function startMcpCreatorPreview(owner: Owner, auth: McpAuthorization, input: Play, operationId: string) {
  const preview = await checkMcpCreatorPlay(owner, input)
  const native = await startProductProductionPreviewV1({ scope: owner.scope, productionId: input.productionId, worldGroupId: preview.worldGroupId,
    expectedBuildId: input.buildId, expectedPreviewHash: preview.previewHash }, {
    commandId: operationId, seed: previewSeed(operationId), assertMayCommit: () => assertWorkspaceCommitAuthority(auth),
  })
  const actual = await recoverMcpCreatorPreviewPlay(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.sessionId !== native.sessionId || actual.runtimeSourceHash !== preview.packageHash
    || actual.worldGroupId !== preview.worldGroupId) throw new ProjectCopyError('/source_010af3fe2cbc4b26e7aee32f', 'The original Creator playtest save could not be verified.')
  return actual
}
