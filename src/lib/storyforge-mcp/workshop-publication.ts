import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { previewWorldSemantics, publishWorldSemantics } from '../extensions/publication'
import { matchesExtensionScope } from '../extensions/store'
import type { ExtensionReviewRequest, ExtensionScope, ExtensionScopeActionReceiptV1 } from '../extensions/types'
import { safeStartup } from '../extensions/workshop-preferences'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpReceipt } from './receipts'
import { extensionActorKey, requireWorkshopWorkspace, resolveAuthorizedScope } from './workshop-scope'

type Preview = McpToolArguments['storyforge_extension_publication_preview']
type Apply = McpToolArguments['storyforge_extension_publication_apply']
type Read = McpToolArguments['storyforge_extension_publication_read']
type WorldEffect = Extract<NonNullable<ExtensionScopeActionReceiptV1['publication']>['effect'], { kind: 'world-semantics' }>
const receipts = db.extensionScopeActionReceipts

function changedPublication() {
  return new McpActionError('conflict', 'The native Workshop contribution or its destination has changed. Request a fresh preview.')
}

async function publicationScopeTitle(scope: ExtensionScope) {
  if (scope.worldId === null) throw mcpUnavailable()
  const world = await db.worlds.get(scope.worldId)
  if (!world) throw mcpUnavailable()
  return world.name
}

async function capturePublication(auth: McpAuthorization, input: Preview) {
  const { selection } = input
  const { scope, workspaceUid } = await resolveAuthorizedScope(auth, 'world')
  const profile = await db.extensionProfiles.get(input.profileId)
  if (!profile || !matchesExtensionScope(scope, profile)) throw mcpUnavailable()
  if (!profile.enabled || profile.revision !== input.expectedProfileRevision || safeStartup()) throw changedPublication()
  const request: ExtensionReviewRequest = { scope, profileId: input.profileId, pluginId: profile.pluginId,
    digest: profile.digest, instruction: '', ...selection }
  const native = await previewWorldSemantics(request)
    .catch(() => { throw new McpActionError('invalid_input', 'The selected native Workshop contribution could not be previewed.') })
  if (native.profile.revision !== profile.revision || !matchesExtensionScope(scope, native.profile)) throw changedPublication()
  const scopeTitle = await publicationScopeTitle(scope)
  const previewHash = await hashCanonicalValue({ scope, workspaceUid, scopeTitle, selection, profile, nativeHash: native.hash })
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth)
  if (safeStartup()) throw changedPublication()
  return { scope, workspaceUid, scopeTitle, request, native, previewHash, profile }
}

type Captured = Awaited<ReturnType<typeof capturePublication>>

function describePublication(captured: Captured) {
  const { profile, native, previewHash, scope, scopeTitle } = captured
  const { spec, entries } = native
  return { scope, scopeTitle, previewHash, pluginId: profile.pluginId, version: profile.version,
    packageDigest: profile.digest, profileRevision: profile.revision, generation: profile.generation,
    kind: 'world-semantics' as const, contributionId: spec.id, domain: spec.domain,
    recordCount: entries.length, sourceRecords: entries.map(({ key, revision }) => ({ key, revision })), fields: spec.fields }
}

export async function previewMcpExtensionPublication(auth: McpAuthorization, input: Preview) {
  return describePublication(await capturePublication(auth, input))
}

export async function prepareMcpExtensionPublication(auth: McpAuthorization, input: Apply) {
  requireWorkshopWorkspace(auth, true)
  const captured = await capturePublication(auth, input)
  if (captured.previewHash !== input.expectedPreviewHash) throw changedPublication()
  return { ...describePublication(captured), entries: captured.native.entries }
}

export type McpExtensionPublicationPreview = Awaited<ReturnType<typeof prepareMcpExtensionPublication>>

export async function readMcpExtensionPublicationReceipt(auth: McpAuthorization, operationId: string) {
  const { scope, workspaceUid } = await resolveAuthorizedScope(auth, 'world')
  const actorKey = await extensionActorKey()
  const receipt = await receipts.where('operationId').equals(operationId).first()
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth, true)
  if (receipt?.publication?.effect.kind !== 'world-semantics' || receipt.expiresAt <= Date.now()
    || receipt.workspaceUid !== workspaceUid || receipt.actorKey !== actorKey || !matchesExtensionScope(scope, receipt)) return undefined
  return { scope, ...receipt.publication, effect: receipt.publication.effect, committedAt: receipt.committedAt }
}

export async function applyMcpExtensionPublication(auth: McpAuthorization, input: Apply, approved: McpExtensionPublicationPreview,
  operation: Pick<McpReceipt, 'id' | 'expiresAt'>) {
  requireWorkshopWorkspace(auth, true)
  const captured = await capturePublication(auth, input)
  if (captured.previewHash !== approved.previewHash || captured.previewHash !== input.expectedPreviewHash) throw changedPublication()
  const { scope, workspaceUid, request, native, profile, previewHash } = captured
  const actorKey = await extensionActorKey()
  const contributionId = native.spec.id
  const assertAuthority = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    const currentScope = await resolveAuthorizedScope(auth, 'world', transaction)
    requireWorkshopWorkspace(auth, true)
    const current = await db.extensionProfiles.get(input.profileId)
    if (!current || !current.enabled || safeStartup() || !matchesExtensionScope(scope, currentScope.scope)
      || !matchesExtensionScope(scope, current) || current.digest !== profile.digest
      || current.revision !== profile.revision || current.generation !== profile.generation
      || await publicationScopeTitle(currentScope.scope) !== captured.scopeTitle) throw changedPublication()
  }
  const record = async (effect: WorldEffect, changed: boolean, publishedHash: string, transaction: Transaction) => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    requireWorkshopWorkspace(auth, true)
    if (safeStartup()) throw changedPublication()
    const committedAt = Date.now()
    await receipts.where('expiresAt').belowOrEqual(committedAt).delete()
    await receipts.add({ ...scope, workspaceUid, actorKey, operationId: operation.id, effects: [], committedAt, expiresAt: operation.expiresAt,
      publication: { pluginId: profile.pluginId, version: profile.version, packageDigest: profile.digest, contributionId, previewHash,
        changed, publishedHash, effect } })
    requireWorkshopWorkspace(auth, true)
  }
  await publishWorldSemantics(request, native.hash, { tables: [receipts], assertCurrent: assertAuthority,
    async record({ category, entries, changed }, transaction) {
      const publishedHash = await Dexie.waitFor(hashCanonicalValue({ category, entries }))
      await record({ kind: 'world-semantics', categoryId: category.id!,
        entries: entries.map(row => ({ id: row.id!, name: row.name, sourceContentHash: row.sourceContentHash! })) }, changed, publishedHash, transaction)
    },
  })
  const proof = await readMcpExtensionPublicationReceipt(auth, operation.id)
  if (!proof) throw new Error('The persisted native Workshop contribution could not be verified.')
  return proof
}

async function readPublishedContent(auth: McpAuthorization, input: Read) {
  const proof = await readMcpExtensionPublicationReceipt(auth, input.publicationOperationId)
  const workspace = requireWorkshopWorkspace(auth, true)
  if (!proof) throw mcpUnavailable()
  const { effect } = proof
  const { projectId, worldId, workId } = workspace
  const scope = { projectId, worldId, workId }
  return db.transaction('r', scopeTransactionTables(db.codexCategories, db.codexEntries), async transaction => {
    const category = await db.codexCategories.get(effect.categoryId)
    if (!category || !await assertRecordInScope(scope, 'codexCategories', category, { owner: 'world' })) throw mcpUnavailable()
    const rows = await db.codexEntries.bulkGet(effect.entries.map(entry => entry.id))
    const entries = await Promise.all(rows.map(async row => {
      if (!row || !await assertRecordInScope(scope, 'codexEntries', row, { owner: 'world' })) throw mcpUnavailable()
      return row
    }))
    const saved = { category, entries }
    const contentHash = await Dexie.waitFor(hashCanonicalValue(saved))
    await assertWorkspaceCommitAuthority(auth, transaction)
    requireWorkshopWorkspace(auth, true)
    return { proof, text: JSON.stringify(saved, null, 2), contentHash, filename: `storyforge-world-canon-${category.id}.json` }
  })
}

export async function prepareMcpExtensionPublicationRead(auth: McpAuthorization, input: Read) {
  const { proof, contentHash, text } = await readPublishedContent(auth, input)
  const blob = new Blob([text], { type: 'application/json' })
  const sha256 = await hashMcpFile(blob, auth.signal)
  return { owner: input.owner, pluginId: proof.pluginId, contributionId: proof.contributionId, kind: proof.effect.kind,
    contentHash, changedSincePublication: contentHash !== proof.publishedHash, sha256, size: blob.size,
    preview: text.slice(0, 2400), previewTruncated: text.length > 2400 }
}

export type McpExtensionPublicationRead = Awaited<ReturnType<typeof prepareMcpExtensionPublicationRead>>

export async function exportMcpExtensionPublication(auth: McpAuthorization, input: Read, approved: McpExtensionPublicationRead) {
  const { proof, contentHash, text, filename } = await readPublishedContent(auth, input)
  if (contentHash !== approved.contentHash) throw changedPublication()
  return { publication: proof, contentHash, changedSincePublication: approved.changedSincePublication,
    blob: new Blob([text], { type: 'application/json' }), filename }
}
