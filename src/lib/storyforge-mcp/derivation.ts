import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { worldModulePath } from '../../components/world-engine/navigation'
import { hashCanonicalValue } from '../agent/run/hash'
import { deriveNovelToWorld, NovelWorldDerivationConflictError, previewNovelWorldDerivationV1, readNovelWorldDerivationResultV1 } from '../world-engine/derivation'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

export async function previewMcpNovelWorld(owner: WorkspaceOwnershipResolution, auth: McpAuthorization) {
  if (owner.project.workspacePurpose !== 'independent-work' || effectiveWorkKind(owner.work) !== 'novel') throw mcpUnavailable()
  const preview = await previewNovelWorldDerivationV1(owner.scope)
  const formatVersion = auth.narrativePreview ? 4 as const : 3 as const
  const sourcePreviewHash = await hashCanonicalValue({
    previewHash: preview.previewHash, formatVersion, workspaceUid: owner.project.workspaceUid,
  })
  return {
    preview, publicPreview: {
      sourcePreviewHash, sourceWorkCode: preview.workCode, title: preview.workTitle,
      profile: effectiveNovelProfile(owner.work), scope: preview.range, formatVersion,
    },
  }
}

export async function checkMcpNovelWorldPreview(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, sourcePreviewHash: string) {
  const preview = await previewMcpNovelWorld(owner, auth)
  if (preview.publicPreview.sourcePreviewHash !== sourcePreviewHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_cf2cafe602b4587154bcb038', 'The saved novel changed. Preview its current revision before deriving a world.'))
  }
  return preview
}

export async function readMcpDerivedWorld(owner: WorkspaceOwnershipResolution, workspaceUid: string, publish: boolean) {
  const actual = await readNovelWorldDerivationResultV1({
    sourceScope: owner.scope, targetWorkspaceUid: workspaceUid, publish,
  })
  if (!actual) return undefined
  return { ...actual, path: worldModulePath(actual.workspace.projectId, 'world-rules') }
}

export async function deriveMcpNovelWorld(
  auth: McpAuthorization, owner: WorkspaceOwnershipResolution, targetWorkspaceUid: string,
  args: McpToolArguments['storyforge_work_world_derive'],
) {
  const reviewed = await checkMcpNovelWorldPreview(owner, auth, args.sourcePreviewHash)
  const publish = args.publish === true
  try {
    const derived = await deriveNovelToWorld({
      sourceScope: owner.scope, expectedSourceRevision: reviewed.preview.sourceRevision,
      formatVersion: reviewed.publicPreview.formatVersion, destinationWorkspaceUid: targetWorkspaceUid,
      targetName: args.targetName, publish, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    })
    const actual = await readMcpDerivedWorld(owner, targetWorkspaceUid, publish)
    if (actual?.workspace.projectId !== derived.targetProjectId || actual.derivation.id !== derived.derivation.id) {
      throw new ProjectCopyError('/source_ff3e2621da0090b70b28cf9e', 'The native world derivation could not be verified.')
    }
    return actual
  } catch (error) {
    if (error instanceof NovelWorldDerivationConflictError) throw new McpActionError('conflict', error.message)
    throw error
  }
}
