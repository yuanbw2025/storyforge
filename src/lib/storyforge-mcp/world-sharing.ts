import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { createNarrativeSha256V1 } from '../narrative-domain/sha256'
import { WORLD_SOURCE_WIRE_MAX_BYTES } from '../world-engine/source-receipt-contract'
import {
  assertWorldPackageEditingSourceV1, installWorldSourcePackageV1, listWorldSourceReceiptsV1,
  readWorldSourceReceiptV1, resolveWorldEditingSourceV1, worldSourceDownloadFilenameV1,
} from '../world-engine/source-receipt'
import {
  captureWorldSourceWireV1, createWorldPackage, createWorldPackageDownload, importWorldPackage,
} from '../world-engine/world-package'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpWorkspaceByUid } from './backup'
import { assertWorldDraft, describeMcpWorldRelease } from './world-release'

export async function prepareMcpWorldPackage(file: File, requireRemix: boolean) {
  if (!file.size || file.size > WORLD_SOURCE_WIRE_MAX_BYTES) throw new ProjectCopyError('/source_b0220590ad9648690e0abd60', '请选择 32 MiB 以内的完整世界分享包。')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const wire = new TextDecoder().decode(bytes)
  const captured = await captureWorldSourceWireV1(wire)
  if (requireRemix) assertWorldPackageEditingSourceV1(captured)
  const hash = createNarrativeSha256V1()
  try {
    hash.update(bytes)
    return {
      kind: 'world-package' as const, wire, fileName: file.name, byteSize: file.size, digest: hash.digestHex(),
      preview: { projectName: captured.declaration.name, declaration: captured.declaration },
    }
  } finally {
    hash.destroy()
  }
}

export type PreparedMcpWorldPackage = Awaited<ReturnType<typeof prepareMcpWorldPackage>>

export async function readMcpWorldPackageImport(workspaceUid: string, declarationHash: string, sourceSha256: string) {
  const workspace = await readMcpWorkspaceByUid(workspaceUid)
  if (workspace?.purpose !== 'world-engine' || workspace.world.identityKind !== 'world-draft') throw mcpUnavailable()
  const source = await resolveWorldEditingSourceV1({ projectId: workspace.projectId, worldId: workspace.world.id })
  if (source.captured.declaration.declarationHash !== declarationHash) throw mcpUnavailable()
  return { workspace, declaration: source.captured.declaration, sourceSha256, path: '/world/sharing?project=' + workspace.projectId }
}

export async function importMcpWorldPackage(auth: McpAuthorization, file: PreparedMcpWorldPackage, destinationWorkspaceUid: string) {
  assertMcpAuthorization(auth)
  const projectId = await importWorldPackage(file.wire, {
    destinationWorkspaceUid,
    assertCommitAuthority: () => assertMcpAuthorization(auth),
  })
  const result = await readMcpWorldPackageImport(destinationWorkspaceUid, file.preview.declaration.declarationHash, file.digest)
    .catch(() => { throw new ProjectCopyError('/source_c756fda23a7f7a8752494085', 'The imported world’s source receipt could not be read after commit.') })
  if (result.workspace.projectId !== projectId) throw new ProjectCopyError('/source_709927558e20f14f3761c2d4', 'The imported world’s native ID could not be verified.')
  return result
}

type PackageExport = McpToolArguments['storyforge_world_release_export_package']

export async function checkMcpWorldPackageRelease(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: PackageExport) {
  const release = await describeMcpWorldRelease(owner, auth, input)
  const attribution = input.attribution ?? input.authorName + ' · ' + release.identity.worldName
  if (attribution.length > 500) throw new McpActionError('invalid_input', new ProjectCopyText('/source_5e133a8025db9aa4db278ff4', 'World package attribution can contain at most 500 characters.'))
  return { release, attribution }
}

export async function exportMcpWorldPackage(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: PackageExport) {
  const { attribution } = await checkMcpWorldPackageRelease(owner, auth, input)
  const { authorName, license, allowedUses, contentWarnings } = input
  const pkg = await createWorldPackage(input.releaseId, { authorName, attribution, license, allowedUses, contentWarnings })
  if (pkg.manifest.releaseHash !== input.releaseHash || pkg.manifest.sourceWorldCode !== owner.world.code) throw mcpUnavailable()
  await readAuthorizedWorkspace(auth)
  return { ...createWorldPackageDownload(pkg), manifest: pkg.manifest, packageVersion: pkg.packageVersion, packageDigest: pkg.integrity.digest }
}

function sourceDetails(source: Awaited<ReturnType<typeof readWorldSourceReceiptV1>>) {
  return {
    receiptId: source.row.id, releaseUid: source.row.releaseUid, declaration: source.captured.declaration,
    status: 'verified-wire' as const,
  }
}

export async function readMcpWorldSource(owner: WorkspaceOwnershipResolution, declarationHash: string) {
  assertWorldDraft(owner)
  const source = await readWorldSourceReceiptV1(owner.scope, declarationHash).catch(() => { throw mcpUnavailable() })
  return { ...sourceDetails(source), wire: source.row.wireJson }
}

export async function attachMcpWorldSource(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, file: PreparedMcpWorldPackage) {
  assertWorldDraft(owner)
  const installed = await installWorldSourcePackageV1(owner.scope, file.wire, () => assertWorkspaceCommitAuthority(auth))
  const source = await readWorldSourceReceiptV1(owner.scope, installed.declarationHash)
  if (source.row.id !== installed.receiptId) throw new ProjectCopyError('/source_c60a8626ebbcf41243451515', 'The stored world source’s receipt ID could not be verified.')
  return { ...sourceDetails(source), sourceSha256: file.digest }
}

export async function listMcpWorldSources(owner: WorkspaceOwnershipResolution, afterReceiptId?: number) {
  assertWorldDraft(owner)
  const rows = await listWorldSourceReceiptsV1(owner.scope, { afterReceiptId, limit: 11 })
  const sources = rows.slice(0, 10).map(({ receiptId, releaseUid, declaration, status }) => ({ receiptId, releaseUid, declaration, status }))
  return { sources, nextAfterReceiptId: rows.length > sources.length ? sources[sources.length - 1]?.receiptId : null }
}

export async function exportMcpWorldSource(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, declarationHash: string) {
  const { wire, ...source } = await readMcpWorldSource(owner, declarationHash)
  await readAuthorizedWorkspace(auth)
  return {
    ...source, blob: new Blob([wire], { type: 'application/json' }), filename: worldSourceDownloadFilenameV1(source.declaration),
  }
}
