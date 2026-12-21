import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { exportTextAdventureCommunityPackageV1, importTextAdventureCommunityPackageV1, MAXIMUM_TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_BYTES_V1,
  TEXT_ADVENTURE_COMMUNITY_PACKAGE_FILE_EXTENSION_V1, textAdventureCommunityPackageFileNameV1, verifyTextAdventureCommunityPackageV1 } from '../adventure/community-package'
import { db } from '../db/schema'
import { hashCanonicalValue } from '../agent/run/hash'
import { DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1, deleteImportedProductReleaseV1, listImportedProductReleasesV1,
  previewImportedProductReleaseRemovalV1 } from '../product-platform/distribution-bundle'
import { readProductReleaseMediaBytes } from '../product-production/release-media'
import { verifyProductReleaseManifestV1 } from '../product-production/runtime-package'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { assertProductReleaseUnchanged } from '../product/releases'
import { readLatestSessionEventSequenceV1 } from '../product/runtime-core'
import type { ProductRelease } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { hashMcpFile } from './attachments'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { checkMcpProductRelease } from './production'

type Owner = WorkspaceOwnershipResolution
type Export = McpToolArguments['storyforge_adventure_package_export']
type Import = McpToolArguments['storyforge_adventure_package_import']
type List = McpToolArguments['storyforge_adventure_package_list']
type Delete = McpToolArguments['storyforge_adventure_package_delete']
type Removal = Awaited<ReturnType<typeof previewImportedProductReleaseRemovalV1>>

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
    throw new McpActionError('conflict', new ProjectCopyText('/source_6da8663fc595db05836e35a5', 'The native adventure release is missing the required community package evidence or could not verify it.'))
  })
  if (release.contentHash !== candidate.distributionBundle.productRelease.contentHash) throw mcpUnavailable()
  return { release, candidate, review: { ...releaseSummary(release), candidateHash: candidate.candidatePackageHash, format: input.format } }
}

export async function exportMcpAdventurePackage(owner: Owner, auth: McpAuthorization, input: Export, approvedCandidateHash?: string) {
  const { release, candidate, review } = await prepareMcpAdventurePackageExport(owner, input)
  if (approvedCandidateHash !== candidate.candidatePackageHash) throw new McpActionError('conflict', new ProjectCopyText('/source_3408c49851d0c0d23e17858b', 'The package evidence changed. Request a new author confirmation.'))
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
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_b52a8f5f97d5ae1f335860b2', 'Select a native .storyforge-adventure.json community package within the supported size limit.'))
  }
  const digest = await hashMcpFile(file, auth.signal)
  if (input.expectedSha256 && input.expectedSha256 !== digest) throw new McpActionError('conflict', new ProjectCopyText('/source_08b326eb9202e05ce16eddcd', 'The author-selected package has different original bytes.'))
  let candidate: Awaited<ReturnType<typeof verifyTextAdventureCommunityPackageV1>>
  try { candidate = await verifyTextAdventureCommunityPackageV1(JSON.parse(await file.text())) }
  catch {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_9c2d898d315484dfedb2a8c8', 'The selected file did not pass the native adventure community package verifier.'))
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
  if (!result || result.releaseId !== release.id) throw new ProjectCopyError('/source_14f19418f1d16d9b88b3638f', 'The original local adventure package installation could not be verified.')
  return result
}

async function describeRemoval(owner: Owner, current: Removal, tx?: Transaction) {
  const { projectId, worldId, workId } = owner.scope
  const { release, sessions, mediaAssetIds, mediaBindingIds, blobObjectIds } = current
  if (release.productType !== 'text-adventure' || release.projectId !== projectId || release.worldId !== worldId || release.workId !== workId)
    throw mcpUnavailable()
  const saves = []
  for (const row of [...sessions].sort((a, b) => a.id! - b.id!)) {
    if (row.id == null || row.projectId !== projectId || row.worldId !== worldId || row.workId !== workId || row.kind !== 'text-adventure')
      throw mcpUnavailable()
    saves.push({ id: row.id, updatedAt: row.updatedAt, status: row.status, title: row.title, parentSessionId: row.parentSessionId,
      through: await readLatestSessionEventSequenceV1(row.id, tx) })
  }
  return { ...releaseSummary(release), saveCount: saves.length, mediaCount: mediaAssetIds.length,
    expectedRevision: await hashCanonicalValue({ release, saves, mediaAssetIds, mediaBindingIds, blobObjectIds }) }
}

export async function getMcpAdventurePackageRemoval(owner: Owner, releaseId: number) {
  assertAdventureOwner(owner)
  const current = await previewImportedProductReleaseRemovalV1({ scope: owner.scope, productReleaseId: releaseId }).catch(() => { throw mcpUnavailable() })
  return describeRemoval(owner, current)
}

const removalChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_5d41d32315510602a787f834', 'The selected local adventure release, saves or frozen media bindings changed.'))

export async function previewMcpAdventurePackageRemoval(owner: Owner, input: Delete) {
  const current = await getMcpAdventurePackageRemoval(owner, input.releaseId)
  if (current.expectedRevision !== input.expectedRevision) throw removalChanged()
  return current
}

export async function recoverMcpAdventurePackageRemoval(owner: Owner, operationId: string) {
  assertAdventureOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const removed = proof?.receipt.adventurePackageRemoval
  if (!proof || !removed) return undefined
  const { blobObjectIds, ...deleted } = removed
  const remainingBlobs = await db.mediaBlobObjects.bulkGet(blobObjectIds)
  const retainedBlobObjectIds = remainingBlobs.flatMap(row => row?.id == null ? [] : [row.id])
  const retained = new Set(retainedBlobObjectIds)
  return { ...deleted, deletedSessionCount: deleted.sessionIds.length, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash,
    retainedBlobObjectIds, reclaimedBlobObjectIds: blobObjectIds.filter(id => !retained.has(id)) }
}

export async function removeMcpAdventurePackage(owner: Owner, auth: McpAuthorization, input: Delete, operationId: string) {
  await previewMcpAdventurePackageRemoval(owner, input)
  let snapshotId: number
  try {
    snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_1fc337db7abee6276a5b080f'), 'manual', owner.project.workspaceUid,
      { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  } catch {
    await readAuthorizedWorkspace(auth)
    throw new McpActionError('conflict', new ProjectCopyText('/source_6a8f8f580356fb6ae0c11f03', 'StoryForge could not create a verified workspace backup. The local adventure package is intact.'))
  }
  await deleteImportedProductReleaseV1({ scope: owner.scope, productReleaseId: input.releaseId,
    confirmation: DELETE_IMPORTED_PRODUCT_RELEASE_CONFIRMATION_V1, authority: {
      verify: async (current, tx) => {
        await assertWorkspaceCommitAuthority(auth, tx)
        if ((await describeRemoval(owner, current, tx)).expectedRevision !== input.expectedRevision) throw removalChanged()
      },
      record: async (current, tx) => {
        const actual = { releaseId: current.release.id, releaseHash: current.release.contentHash, title: current.release.label,
          sessionIds: current.sessions.map(row => row.id!).sort((a, b) => a - b), deletedMediaAssetCount: current.mediaAssetIds.length,
          deletedMediaBindingCount: current.mediaBindingIds.length, blobObjectIds: current.blobObjectIds }
        await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: await hashCanonicalValue(actual), changeCount: 1,
          changedRecords: 1 + actual.sessionIds.length + actual.deletedMediaAssetCount + actual.deletedMediaBindingCount,
          adventurePackageRemoval: actual }, tx)
      },
    },
  })
  const result = await recoverMcpAdventurePackageRemoval(await readAuthorizedWorkspace(auth), operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_dddf82b7c5fd1ac03e056ca9', 'The original adventure package removal could not be verified.')
  return result
}
