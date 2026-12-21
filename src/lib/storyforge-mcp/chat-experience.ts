import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { characterChatPath } from '../character-interaction/navigation'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { CHAT_EXPERIENCE_FILE_LIMIT, describeChatExperienceV1, exportChatExperiencePackageV1, installChatExperiencePackageV1,
  previewChatExperiencePackageV1, type ChatExperiencePackagePreviewV1 } from '../character-interaction/experience-package'
import { db } from '../db/schema'
import { assertProductReleaseUnchanged, parseInteractionProductReleaseManifest } from '../product/releases'
import { readProductReleaseMediaBytes } from '../product-production/release-media'
import type { ProductRelease, SnapshotAuthorEditReceiptV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Export = McpToolArguments['storyforge_chat_experience_export']
type Import = McpToolArguments['storyforge_chat_experience_import']
type InstallProof = NonNullable<SnapshotAuthorEditReceiptV1['chatExperienceInstall']>

export interface ChatExperienceExportConsent {
  label: string
  releaseVersion: number
  releaseHash: string
  summary: ChatExperiencePackagePreviewV1['summary']
}

export interface PreparedMcpChatExperience {
  kind: 'chat-experience'
  fileName: string
  digest: string
  byteSize: number
  preview: { releaseHash: string; releaseVersion: number; bundleHash: string; mediaCount: number; blocked: boolean }
  review: ChatExperiencePackagePreviewV1
}

export function assertMcpChatExperienceOwner(owner: Owner) {
  if (owner.work.kind !== 'character-interaction') throw mcpUnavailable()
}

async function readChatExperienceRelease(owner: Owner, releaseId: number, releaseHash: string) {
  assertMcpChatExperienceOwner(owner)
  const row = await db.productReleases.get(releaseId)
  if (!row?.id || row.productType !== 'character-interaction' || row.worldId !== owner.scope.worldId ||
    !await assertRecordInScope(owner.scope, 'productReleases', row, { owner: 'work' })) throw mcpUnavailable()
  if (row.contentHash !== releaseHash) throw new McpActionError('conflict', new ProjectCopyText('/source_ee4aa9a11108722488f89bab', 'The release hash does not match this original character chat version.'))
  const verified = await assertProductReleaseUnchanged(releaseId).catch(() => { throw mcpUnavailable() })
  if (verified.contentHash !== releaseHash || verified.projectId !== row.projectId || verified.workId !== row.workId || verified.worldId !== row.worldId) {
    throw mcpUnavailable()
  }
  return verified
}

export async function previewMcpChatExperienceExport(owner: Owner, input: Export): Promise<ChatExperienceExportConsent> {
  const row = await readChatExperienceRelease(owner, input.releaseId, input.releaseHash)
  const summary = describeChatExperienceV1(parseInteractionProductReleaseManifest(row.manifestJson))
  return { label: row.label, releaseVersion: row.version, releaseHash: row.contentHash, summary }
}

export async function exportMcpChatExperience(owner: Owner, auth: McpAuthorization, input: Export) {
  const approved = await previewMcpChatExperienceExport(owner, input)
  const bundle = await exportChatExperiencePackageV1({ scope: owner.scope, productReleaseId: input.releaseId })
  if (bundle.productRelease.contentHash !== approved.releaseHash || bundle.productRelease.manifest.lineage.releaseVersion !== approved.releaseVersion) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_6e2af182909eaf5ba4347fe3', 'The original character chat package changed after author confirmation.'))
  }
  await readAuthorizedWorkspace(auth)
  return { releaseId: input.releaseId, releaseHash: input.releaseHash, releaseVersion: approved.releaseVersion, bundleHash: bundle.bundleHash,
    filename: `chat-${input.releaseHash.slice(0, 12)}.game.json`, blob: new Blob([JSON.stringify(bundle)], { type: 'application/json' }) }
}

export async function prepareMcpChatExperience(owner: Owner, auth: McpAuthorization, input: Import, file: File): Promise<PreparedMcpChatExperience> {
  assertMcpChatExperienceOwner(owner)
  if (!file.size || file.size > CHAT_EXPERIENCE_FILE_LIMIT) throw new McpActionError('invalid_input', new ProjectCopyText('/source_1dbf33fa674260917c3cbce2', 'Choose a complete native chat experience JSON within 384 MiB.'))
  const digest = await hashMcpFile(file, auth.signal)
  if (input.expectedSha256 && input.expectedSha256 !== digest) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_fa354d9216889bd8a61dec91', 'The selected original chat experience file has a different SHA-256.'))
  }
  const review = await previewChatExperiencePackageV1({ scope: owner.scope, bytes: await file.arrayBuffer() }).catch((error: unknown) => {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_89f6a1b294bb1e4140c7be4b', 'The selected file is not a verified native chat experience package.'))
  })
  const { releaseHash, releaseVersion, bundleHash, existing } = review
  const blocked = existing.some(row => row.sameContent && row.error || row.localVersion === releaseVersion && !row.sameContent)
  return { kind: 'chat-experience', fileName: file.name, digest, byteSize: file.size, review,
    preview: { releaseHash, releaseVersion, bundleHash, blocked, mediaCount: review.summary.media.length } }
}

export async function recoverMcpChatExperienceInstall(owner: Owner, operationId: string, expectedSource: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const install = proof?.receipt.chatExperienceInstall
  if (!proof || !install || install.sourceSha256 !== expectedSource || await hashCanonicalValue(install) !== proof.receipt.postStateHash) return undefined
  const release = await readChatExperienceRelease(owner, install.releaseId, install.releaseHash)
  if (release.version !== install.releaseVersion) return undefined
  const pkg = parseInteractionProductReleaseManifest(release.manifestJson)
  const assets = pkg.presentation?.assets ?? []
  if (assets.length !== install.assetCount || pkg.definition.title !== install.title) return undefined
  for (const asset of assets) await readProductReleaseMediaBytes({ scope: owner.scope, productReleaseId: install.releaseId, asset })
  return { ...install, snapshotId: proof.snapshotId, path: characterChatPath('play', owner.scope) }
}

export async function importMcpChatExperience(owner: Owner, auth: McpAuthorization, file: PreparedMcpChatExperience, operationId: string) {
  assertMcpChatExperienceOwner(owner)
  if (file.preview.blocked) throw new McpActionError('conflict', new ProjectCopyText('/source_7928cd9c39fdfd262f19586c', 'A conflicting or damaged version is already installed in this Work.'))
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_68fa154f941e89f2184177a7'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const release = await installChatExperiencePackageV1(file.review, {
    tables: [db.snapshots], assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction),
    recordInstall: async ({ release, reused }, transaction) => {
      const { releaseHash, releaseVersion, bundleHash, mediaCount } = file.preview
      if (!release.id || release.contentHash !== releaseHash || release.version !== releaseVersion) throw mcpUnavailable()
      const actual = await transaction.table<ProductRelease, number>(db.productReleases.name).get(release.id)
      if (actual?.contentHash !== releaseHash || actual.version !== releaseVersion || actual.workId !== owner.scope.workId ||
        actual.projectId !== owner.scope.projectId || actual.worldId !== owner.scope.worldId || actual.productType !== 'character-interaction') throw mcpUnavailable()
      const install: InstallProof = { releaseId: release.id, releaseHash, releaseVersion, bundleHash, sourceSha256: file.digest,
        title: file.review.title, assetCount: mediaCount, reused }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: reused ? 0 : 1, changeCount: 1,
        postStateHash: hashCanonicalValueInTransactionV1(install), chatExperienceInstall: install }, transaction)
    },
  })
  const result = await recoverMcpChatExperienceInstall(await readAuthorizedWorkspace(auth), operationId, file.digest)
  if (!result || result.releaseId !== release.id || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c5183fd34d2064417c38c63d', 'The native character chat installation receipt could not be verified.')
  return result
}
