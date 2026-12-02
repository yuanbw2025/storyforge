import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  inspectShortNovelCompletionV1, listShortNovelReleasesV1, publishShortNovelReleaseV1, readShortNovelProductionV1,
  ShortNovelPublicationConflictError,
} from '../short-novel/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

export async function previewMcpShortNovelRelease(owner: WorkspaceOwnershipResolution) {
  if (owner.project.workspacePurpose !== 'independent-work' || owner.work.kind !== 'novel' || owner.work.novelProfile !== 'short') {
    throw mcpUnavailable()
  }
  const production = await readShortNovelProductionV1(owner.scope)
  if (!production) throw mcpUnavailable()
  const report = await inspectShortNovelCompletionV1(owner.scope, { existingOnly: true })
  const current = await readShortNovelProductionV1(owner.scope)
  if (production.revision !== current?.revision) throw new McpActionError('conflict', 'The production changed during its publication preview.')
  const ready = report.ready && current.phase !== 'complete'
  const previewHash = await hashCanonicalValue({
    workCode: owner.work.code, workRevision: owner.work.updatedAt, productionRevision: current.revision,
    currentReleaseId: current.currentReleaseId, manuscriptHash: report.manuscriptHash, ready,
  })
  return {
    productionRevision: current.revision, phase: current.phase, currentReleaseId: current.currentReleaseId,
    ...report, ready, previewHash,
  }
}

export async function requireMcpShortNovelPublish(
  owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_short_novel_release_publish'],
) {
  const preview = await previewMcpShortNovelRelease(owner)
  if (preview.previewHash !== args.previewHash || !preview.ready) {
    throw new McpActionError('conflict', 'Review the current short novel publication status and its blockers.')
  }
  return preview
}

export async function publishMcpShortNovel(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: McpToolArguments['storyforge_short_novel_release_publish'],
) {
  const preview = await requireMcpShortNovelPublish(owner, args)
  try {
    const published = await publishShortNovelReleaseV1({
      scope: owner.scope, expectedRevision: preview.productionRevision, label: args.label,
      expectedManuscriptHash: preview.manuscriptHash, expectedWorkUpdatedAt: owner.work.updatedAt,
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    })
    const [releases, production] = await Promise.all([listShortNovelReleasesV1(owner.scope), readShortNovelProductionV1(owner.scope)])
    const release = releases.find(item => item.id === published.id)
    if (!release || release.contentHash !== published.contentHash || production?.currentReleaseId !== published.id) {
      throw new Error('The published short novel could not be verified.')
    }
    return {
      releaseId: release.id, releaseHash: release.contentHash, version: release.version, label: release.label,
      sourceRevision: release.sourceRevision, path: '/short/versions?project=' + owner.scope.projectId,
    }
  } catch (error) {
    if (error instanceof ShortNovelPublicationConflictError) throw new McpActionError('conflict', error.message)
    throw error
  }
}
