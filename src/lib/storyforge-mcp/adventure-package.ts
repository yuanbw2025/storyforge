import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { exportTextAdventureCommunityPackageV1, importTextAdventureCommunityPackageV1, MAXIMUM_TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_BYTES_V1,
  TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_EXTENSION_V1, textAdventureCommunityPackageFileNameV1, verifyTextAdventureCommunityPackageV1 } from '../adventure/community-package'
import { db } from '../db/schema'
import { listImportedProductReleasesV1 } from '../product-platform/distribution-bundle'
import { readProductReleaseMediaBytes } from '../product-production/release-media'
import { verifyProductReleaseManifestV1 } from '../product-production/runtime-package'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { assertProductReleaseUnchanged } from '../product/releases'
import type { ProductRelease } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { hashMcpFile } from './attachments'
import { checkMcpProductRelease } from './production'

type Owner = WorkspaceOwnershipResolution
type Export = McpToolArguments['storyforge_adventure_package_export']
type Import = McpToolArguments['storyforge_adventure_package_import']
type List = McpToolArguments['storyforge_adventure_package_list']

type PackageIdentity = { releaseHash: string; candidateHash: string }

function assertAdventureOwner(owner: Owner) {
  if (!evaluateCurrentProductEntryV1('upper.text-adventure').enterable ||
    owner.project.workspacePurpose !== 'world-engine') throw mcpUnavailable()
}

function releaseSummary(row: ProductRelease) {
  const provenance = row.distributionProvenance
  return { releaseId: row.id, releaseVersion: row.version, releaseHash: row.contentHash, title: row.label,
    source: provenance?.source ?? null, candidateHash: provenance?.source === 'local-file' ? provenance.candidatePackageHash : null }
}

export async function prepareMcpAdventurePackageExport(owner: Owner, input: Export) {
  assertAdventureOwner(owner)
  const release = await checkMcpProductRelease(owner, input)
  if (release.productType !== 'text-adventure') throw mcpUnavailable()
  const candidate = await exportTextAdventureCommunityPackageV1({ scope: owner.scope, productReleaseId: release.id }).catch(() => {
    throw new McpActionError('conflict', 'The native adventure release is missing the required community package evidence or could not verify it.')
  })
  if (release.contentHash !== candidate.distributionBundle.productRelease.contentHash) throw mcpUnavailable()
  return { release, candidate, review: { ...releaseSummary(release), candidateHash: candidate.candidatePackageHash, format: input.format } }
}

export async function exportMcpAdventurePackage(owner: Owner, auth: McpAuthorization, input: Export, approvedCandidateHash?: string) {
  const { release, candidate, review } = await prepareMcpAdventurePackageExport(owner, input)
  if (approvedCandidateHash !== candidate.candidatePackageHash) throw new McpActionError('conflict', 'The package evidence changed. Request a new author confirmation.')
  await readAuthorizedWorkspace(auth)
  if (input.format === 'web-zip') {
    const { exportAdventureWebPackageFromBrowserV1 } = await import('../adventure/web-package')
    const zip = await exportAdventureWebPackageFromBrowserV1({ candidate, signal: auth.signal })
    return { ...zip, ...review }
  }
  return { ...review, blob: new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' }),
    filename: textAdventureCommunityPackageFileNameV1({ title: candidate.dossier.title, releaseVersion: release.version,
      candidatePackageHash: candidate.candidatePackageHash }) }
}

export async function prepareMcpAdventurePackageFile(owner: Owner, auth: McpAuthorization, input: Import, file: File) {
  assertAdventureOwner(owner)
  if (!file.name.toLowerCase().endsWith(TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_EXTENSION_V1) || file.size < 1 ||
    file.size > MAXIMUM_TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_BYTES_V1) {
    throw new McpActionError('invalid_input', 'Select a native .storyforge-adventure.json community package within the supported size limit.')
  }
  const digest = await hashMcpFile(file, auth.signal)
  if (input.expectedSha256 && input.expectedSha256 !== digest) throw new McpActionError('conflict', 'The author-selected package has different original bytes.')
  let candidate: Awaited<ReturnType<typeof verifyTextAdventureCommunityPackageV1>>
  try { candidate = await verifyTextAdventureCommunityPackageV1(JSON.parse(await file.text())) }
  catch {
    throw new McpActionError('invalid_input', 'The selected file did not pass the native adventure community package verifier.')
  }
  await readAuthorizedWorkspace(auth)
  const release = candidate.distributionBundle.productRelease
  return { kind: 'adventure-package' as const, fileName: file.name, byteSize: file.size, digest, candidate,
    preview: { title: candidate.dossier.title, releaseVersion: release.manifest.lineage.releaseVersion, releaseHash: release.contentHash,
      candidateHash: candidate.candidatePackageHash, mediaCount: candidate.distributionBundle.media.length } }
}

export type PreparedMcpAdventurePackage = Awaited<ReturnType<typeof prepareMcpAdventurePackageFile>>

export async function listMcpAdventurePackages(owner: Owner, input: List) {
  assertAdventureOwner(owner)
  const all = (await listImportedProductReleasesV1({ scope: owner.scope, productType: 'text-adventure' })).filter(row => row.id != null)
  if (input.beforeReleaseId !== undefined && !all.some(row => row.id === input.beforeReleaseId)) throw mcpUnavailable()
  const rows = all.filter(row => input.beforeReleaseId === undefined || row.id! < input.beforeReleaseId).sort((a, b) => b.id! - a.id!)
  const releases = rows.slice(0, 30).map(releaseSummary)
  return { releases, nextBeforeReleaseId: rows.length > releases.length ? releases[releases.length - 1]?.releaseId ?? null : null }
}

async function readInstalledPackage(owner: Owner, identity: PackageIdentity, operationId: string, requireOriginalOperation: boolean) {
  assertAdventureOwner(owner)
  const rows = await db.productReleases.where('contentHash').equals(identity.releaseHash)
    .filter(row => row.projectId === owner.scope.projectId && row.worldId === owner.scope.worldId && row.workId === owner.scope.workId &&
      row.productType === 'text-adventure').toArray()
  if (rows.length !== 1 || rows[0].id == null) return undefined
  const row = await assertProductReleaseUnchanged(rows[0].id)
  if (row.contentHash !== identity.releaseHash || row.projectId !== owner.scope.projectId || row.worldId !== owner.scope.worldId ||
    row.workId !== owner.scope.workId || row.productType !== 'text-adventure') return undefined
  const provenance = row.distributionProvenance
  const thisPackageInstalled = provenance?.source === 'local-file' && provenance.candidatePackageHash === identity.candidateHash
  const installedByOperation = thisPackageInstalled && provenance.installationOperationId === operationId
  if (requireOriginalOperation && !installedByOperation) return undefined
  const manifest = await verifyProductReleaseManifestV1(row.manifestJson)
  for (const asset of manifest.runtimePackage.presentation?.assets ?? []) {
    await readProductReleaseMediaBytes({ scope: owner.scope, productReleaseId: rows[0].id, asset })
  }
  return { ...releaseSummary(row), packageHash: identity.candidateHash, thisPackageInstalled, installedByOperation }
}

export function recoverMcpAdventurePackageImport(owner: Owner, identity: PackageIdentity, operationId: string) {
  return readInstalledPackage(owner, identity, operationId, true)
}

export async function importMcpAdventurePackage(owner: Owner, auth: McpAuthorization, prepared: PreparedMcpAdventurePackage, operationId: string) {
  assertAdventureOwner(owner)
  const { release } = await importTextAdventureCommunityPackageV1({ scope: owner.scope, package: prepared.candidate,
    installationOperationId: operationId, assertCommitAuthority: tx => assertWorkspaceCommitAuthority(auth, tx) })
  const result = await readInstalledPackage(await readAuthorizedWorkspace(auth), prepared.preview, operationId, false)
  if (!result || result.releaseId !== release.id) throw Error('The original local adventure package installation could not be verified.')
  return result
}
