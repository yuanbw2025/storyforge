import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { db } from '../db/schema'
import { readProjectJSONFile } from '../export/json-file'
import { importWorkspacePackageV1, inspectWorkspacePackageImportV1, readPendingWorkspacePackageRestoreV1 } from '../memory/workspace-projection'
import { createNarrativeSha256V1 } from '../narrative-domain/sha256'
import { assertMcpAuthorization, McpActionError, type McpAuthorization } from './authorization'
import { assertMcpBackupProject, readMcpWorkspaceByUid } from './backup'

export async function prepareMcpWorkspacePackage(file: File, signal: AbortSignal, recoverOperationId?: string) {
  const hash = createNarrativeSha256V1()
  try {
    const wire = await readProjectJSONFile(file, bytes => {
      signal.throwIfAborted()
      hash.update(bytes)
    })
    const { pkg, preview } = await inspectWorkspacePackageImportV1(wire, assertMcpBackupProject)
    const digest = hash.digestHex()
    if (recoverOperationId && !await readPendingWorkspacePackageRestoreV1(pkg.workspaceUid, {
      operationId: recoverOperationId, packageHash: pkg.packageHash, sourceSha256: digest,
    })) throw new McpActionError('conflict', new ProjectCopyText('/source_69fe7629e6741450c49d6458', 'The selected file does not match the exact interrupted restore.'))
    signal.throwIfAborted()
    return {
      kind: 'workspace-package' as const, pkg, preview: { ...preview, resuming: Boolean(recoverOperationId) },
      recoverOperationId, digest, fileName: file.name, byteSize: file.size,
    }
  } finally { hash.destroy() }
}

export type PreparedMcpWorkspacePackage = Awaited<ReturnType<typeof prepareMcpWorkspacePackage>>

export async function readMcpWorkspacePackageImport(
  workspaceUid: string, packageHash: string, sourceSha256: string, operationId: string,
) {
  const workspace = await readMcpWorkspaceByUid(workspaceUid)
  if (!workspace) return undefined
  const binding = await db.workspaceDocuments.where('[projectId+relativePath]')
    .equals([workspace.projectId, '.storyforge/recovery/project.json']).first()
  const proof = binding?.restoreReceipt
  if (binding?.workspaceUid !== workspaceUid || !proof || (proof.operationId !== operationId && proof.completionOperationId !== operationId) ||
    proof.packageHash !== packageHash || proof.sourceSha256 !== sourceSha256) return undefined
  const { planHash, cleanDocuments, reboundHarnessRunCount } = proof
  return { workspace, packageHash, sourceSha256, planHash, cleanDocuments, reboundHarnessRunCount,
    path: '/home/data?project=' + workspace.projectId }
}

export async function readMcpPendingWorkspacePackage(workspaceUid: string, packageHash: string, sourceSha256: string, operationId: string) {
  const staged = await readPendingWorkspacePackageRestoreV1(workspaceUid, { packageHash, sourceSha256, operationId })
  return staged && { workspaceUid, packageHash, sourceSha256, recoverOperationId: operationId }
}

export async function importMcpWorkspacePackage(auth: McpAuthorization, file: PreparedMcpWorkspacePackage, operationId: string) {
  assertMcpAuthorization(auth)
  if (file.preview.alreadyExists && !file.recoverOperationId) throw new McpActionError('conflict', new ProjectCopyText('/source_5930e5ae30166e0bc6cfc64e', 'This workspace already exists in StoryForge.'))
  const restored = await importWorkspacePackageV1(file.pkg, {
    operationId, sourceSha256: file.digest, recoverOperationId: file.recoverOperationId,
    validateRestoreSource: assertMcpBackupProject, assertCommitAuthority: () => assertMcpAuthorization(auth),
  })
  const actual = await readMcpWorkspacePackageImport(file.pkg.workspaceUid, file.pkg.packageHash, file.digest, operationId)
  if (actual?.workspace.projectId !== restored.projectId) throw new ProjectCopyError('/source_2b2a8caa7c470419dad014fe', 'The native workspace package restoration could not be verified.')
  return actual
}
