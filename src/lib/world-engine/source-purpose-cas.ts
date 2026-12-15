import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import type { Project, World, WorldDerivationV1, WorldRelease, WorldSourceReceiptV1 } from '../types'
import { scopeTransactionTables } from '../workspace/scope'
import { readWorldPublicationAuthorityRowsV1 } from './publication-authority-rows'
import { fail, readWorldSourcePurposeDeclarationV1, type WorldSourcePurposeInputV1 } from './source-purpose-contract'
import { revalidateWorldSourcePurposeV1 } from './source-purpose-actions'

/** Opaque capabilities for an authorization CAS in a product transaction. */
export function worldSourcePurposeTransactionTablesV1() {
  return scopeTransactionTables(db.worldReleases, db.worldRevisions, db.worldDerivations, db.worldSourceReceipts)
}

/** Frozen local evidence for a compare-and-swap. Cryptographic verification
 * stays outside the write transaction; inside it only reread authority rows. */
async function readPurposeAuthorityRows(input: WorldSourcePurposeInputV1, transaction?: Transaction) {
  const projects = transaction ? transaction.table<Project, number>(db.projects.name) : db.projects
  const worlds = transaction ? transaction.table<World, number>(db.worlds.name) : db.worlds
  const releases = transaction ? transaction.table<WorldRelease, number>(db.worldReleases.name) : db.worldReleases
  const derivationRows = transaction ? transaction.table<WorldDerivationV1, number>(db.worldDerivations.name) : db.worldDerivations
  const receiptRows = transaction ? transaction.table<WorldSourceReceiptV1, number>(db.worldSourceReceipts.name) : db.worldSourceReceipts
  const [release, project, world] = await Promise.all([
    releases.get(input.worldReleaseId), projects.get(input.expectedProjectId),
    worlds.get(input.expectedWorldId),
  ])
  const origin = input.proof?.origin
  const originWorld = origin && 'authorWorld' in origin ? origin.authorWorld : undefined
  const authors = originWorld
    ? await projects.where('workspaceUid').equals(originWorld.workspaceUid).toArray()
    : []
  const authorWorlds = (await Promise.all(authors.flatMap(owner => owner.id == null ? []
    : [worlds.where('projectId').equals(owner.id).filter(row => row.code === originWorld!.worldCode).toArray()]))).flat()
  const authorityWorldIds = [...new Set([input.expectedWorldId, ...authorWorlds.flatMap(row => row.id == null ? [] : [row.id])])]
  const rows = await Promise.all(authorityWorldIds.map(async worldId => {
    const derivations = await derivationRows.where('worldId').equals(worldId).toArray()
    const hashes = new Set(derivations.flatMap(row => row.sourceReceiptBinding ? [row.sourceReceiptBinding.declarationHash] : []))
    if (origin?.kind === 'declared') hashes.add(readWorldSourcePurposeDeclarationV1(origin).declarationHash)
    const receipts = (await Promise.all([...hashes].map(declarationHash =>
      receiptRows.where('[worldId+declarationHash]').equals([worldId, declarationHash]).toArray()))).flat()
    const linkedReleases = await Promise.all(receipts.map(row => row.worldReleaseId == null
      ? undefined : releases.get(row.worldReleaseId)))
    const sourceReleases = worldId === input.expectedWorldId || !release ? [] : await releases.where('worldId').equals(worldId)
      .filter(row => row.releaseUid === release.releaseUid && row.contentHash === release.contentHash).toArray()
    const publicationAuthorities = await Promise.all(
      (worldId === input.expectedWorldId && release ? [release] : sourceReleases).map(row => readWorldPublicationAuthorityRowsV1(row, transaction)))
    return { derivations, receipts, linkedReleases, releases: sourceReleases, publicationAuthorities }
  }))
  return JSON.stringify({ release, project, world, authors, authorWorlds, rows })
}

export interface WorldSourcePurposeCasWitnessV1 {
  readonly input: WorldSourcePurposeInputV1
  readonly rows: string
}

export async function prepareWorldSourcePurposeCasV1(input: WorldSourcePurposeInputV1): Promise<WorldSourcePurposeCasWitnessV1> {
  input = structuredClone(input)
  const rows = await readPurposeAuthorityRows(input)
  await revalidateWorldSourcePurposeV1(input)
  if (rows !== await readPurposeAuthorityRows(input)) fail(new ProjectCopyText('/source_ec4000816ba808f0db9f7f63', '来源权限在预检期间变化。'))
  return { input, rows }
}

export async function assertWorldSourcePurposeCasV1(witness: WorldSourcePurposeCasWitnessV1, transaction?: Transaction) {
  if (witness.rows !== await readPurposeAuthorityRows(witness.input, transaction)) fail(new ProjectCopyText('/source_8351836a9ab2acedc7e3f8e4', '来源权限在授权提交前变化。'))
}
