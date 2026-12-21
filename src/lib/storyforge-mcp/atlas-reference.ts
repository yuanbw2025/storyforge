import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { createNarrativeSha256V1 } from '../narrative-domain/sha256'
import { parseAtlasReference } from '../world-map/atlas/geometry'
import { readAtlasReferenceFileV1, saveAtlasReferenceV1 } from '../world-map/atlas/reference'
import { indicateMapChanged } from '../world-map/update-events'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { ensureMapRevision, mapMcpRevision, readMcpMapNode, worldMapMcpPath } from './world-map'

export async function prepareMcpAtlasReference(file: File) {
  const digest = createNarrativeSha256V1()
  try {
    const layout = await readAtlasReferenceFileV1(file, bytes => digest.update(bytes))
    return {
      kind: 'atlas-reference' as const, layout, fileName: file.name, byteSize: file.size, digest: digest.digestHex(),
      preview: {
        projectName: null, width: layout.width, height: layout.height, features: layout.features.length,
        referenceHash: await hashCanonicalValue(layout),
      },
    }
  } finally { digest.destroy() }
}

export type PreparedMcpAtlasReference = Awaited<ReturnType<typeof prepareMcpAtlasReference>>

export async function readMcpAtlasReference(owner: WorkspaceOwnershipResolution, nodeId: number, referenceHash: string) {
  const node = await readMcpMapNode(owner, nodeId)
  if (!node.mapConfigJSON) throw mcpUnavailable()
  const layout = parseAtlasReference(JSON.parse(node.mapConfigJSON).atlasReference)
  if (await hashCanonicalValue(layout) !== referenceHash) throw mcpUnavailable()
  return {
    worldNodeId: node.id, path: worldMapMcpPath(owner), revision: await mapMcpRevision(node), referenceHash,
    width: layout.width, height: layout.height, features: layout.features.length,
  }
}

export async function importMcpAtlasReference(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, file: PreparedMcpAtlasReference,
  input: McpToolArguments['storyforge_world_map_reference_import'],
) {
  const node = await readMcpMapNode(owner, input.worldNodeId)
  await ensureMapRevision(node, input.expectedRevision)
  if (!node.mapConfigJSON) throw mcpUnavailable()
  const saved = await saveAtlasReferenceV1(
    owner.scope, { id: node.id, mapConfigJSON: node.mapConfigJSON }, file.layout, () => assertWorkspaceCommitAuthority(auth),
  )
  if (!saved) throw new McpActionError('conflict', new ProjectCopyText('/source_cf5496325d823556066e372b', 'The saved map changed before the reference layout could be applied.'))
  indicateMapChanged(owner.scope.projectId)
  const actual = await readMcpAtlasReference(owner, node.id, file.preview.referenceHash)
    .catch(() => { throw new ProjectCopyError('/source_ffa84e35529b0b7c94143ade', 'The saved map reference could not be verified after commit.') })
  return { ...actual, sourceSha256: file.digest }
}
