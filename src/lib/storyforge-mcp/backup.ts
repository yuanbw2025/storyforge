import { db } from '../db/schema'
import { inspectProjectBackup } from '../export/backup-trust'
import { readProjectJSONFile } from '../export/json-file'
import { createNarrativeSha256V1 } from '../narrative-domain/sha256'
import { resolveWorkspaceOwnership } from '../workspace/ownership'
import { assertMcpAuthorization, describeMcpWorkspace, type McpAuthorization } from './authorization'

export async function prepareMcpBackup(file: File) {
  const hash = createNarrativeSha256V1()
  try {
    const data = await readProjectJSONFile(file, hash.update)
    const { valid, projectName, version, recordCount, warnings, errors } = inspectProjectBackup(data)
    if (!valid) throw Error(errors.join('；'))
    return {
      kind: 'backup' as const, data, fileName: file.name, byteSize: file.size, digest: hash.digestHex(),
      preview: { projectName, version, recordCount, warnings },
    }
  } finally {
    hash.destroy()
  }
}

export type PreparedMcpBackup = Awaited<ReturnType<typeof prepareMcpBackup>>

export async function readMcpWorkspaceByUid(workspaceUid: string) {
  const stored = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (!stored?.id) return undefined
  const owner = await resolveWorkspaceOwnership(stored.id)
  return describeMcpWorkspace(owner)
}

export async function importMcpBackup(auth: McpAuthorization, backup: PreparedMcpBackup, destinationWorkspaceUid: string,
  assertAuthorApprovedSource?: () => Promise<void>) {
  assertMcpAuthorization(auth)
  const { importProjectJSON } = await import('../export/json-export')
  const projectId = await importProjectJSON(backup.data, {
    destinationWorkspaceUid,
    finalizeInTransaction: async () => {
      await assertAuthorApprovedSource?.()
      assertMcpAuthorization(auth)
    },
  })
  const workspace = await readMcpWorkspaceByUid(destinationWorkspaceUid)
  if (workspace?.projectId !== projectId) throw Error('Imported workspace readback could not be verified.')
  return workspace
}
