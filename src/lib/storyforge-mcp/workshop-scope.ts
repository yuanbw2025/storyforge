import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { verifyInstalledPackage } from '../extensions/package'
import { loadDefinition, safeStartup } from '../extensions/runtime'
import {
  activePackages, disablePackage, enablePackage, extensionLifecycleTables, extensionScope, matchesExtensionScope as matchesScope, readExtensionGenerationContract,
  readInstalledExtensionPackage, resolveExtensionEnablement, restoreGeneration, upgradePackage, type ExtensionLifecycleBoundary,
} from '../extensions/store'
import type {
  ExtensionManifest, ExtensionOwner, ExtensionPackage, ExtensionProfile, ExtensionScopeActionReceiptV1,
} from '../extensions/types'
import { workshopPreviewEnabled } from '../extensions/workshop-preferences'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readMcpAccount, type McpAuthorization,
} from './authorization'

type ChangeRequest = McpToolArguments['storyforge_extension_change']

export function requireWorkshopWorkspace(auth: McpAuthorization, canWrite = false) {
  assertMcpAuthorization(auth)
  if (!workshopPreviewEnabled() || !auth.workspace
    || (auth.capability !== 'workspace-author' && (canWrite || auth.capability !== 'workspace-read'))) throw mcpUnavailable()
  return auth.workspace
}

export async function resolveAuthorizedScope(auth: McpAuthorization, owner: ExtensionOwner, transaction?: Transaction) {
  const workspace = requireWorkshopWorkspace(auth)
  await assertWorkspaceCommitAuthority(auth, transaction)
  const scope = await extensionScope(workspace.projectId, owner, workspace.workId).catch(() => { throw mcpUnavailable() })
  if (owner === 'world' ? scope.worldId !== workspace.worldId : scope.workId !== workspace.workId) throw mcpUnavailable()
  requireWorkshopWorkspace(auth)
  return { scope, workspaceUid: workspace.workspaceUid }
}

export function profileView(profile: ExtensionProfile) {
  const { id, pluginId, version, digest, enabled, generation, revision, updatedAt } = profile
  if (id === undefined) throw mcpUnavailable()
  return { id, pluginId, version, digest, enabled, generation, revision, updatedAt }
}

async function captureScope(auth: McpAuthorization, owner: ExtensionOwner, transaction: Transaction) {
  const { scope, workspaceUid } = await resolveAuthorizedScope(auth, owner, transaction)
  const profiles = await db.extensionProfiles.where('projectId').equals(scope.projectId)
    .and(profile => matchesScope(scope, profile)).sortBy('pluginId')
  const source = owner === 'world' ? await db.worlds.get(scope.worldId!) : await db.works.get(scope.workId!)
  if (!source) throw mcpUnavailable()
  const title = 'title' in source ? source.title : source.name
  const safeMode = safeStartup()
  const revision = await Dexie.waitFor(hashCanonicalValue({ scope, workspaceUid, title, safeMode, profiles: profiles.map(profileView) }))
  requireWorkshopWorkspace(auth)
  return { scope, workspaceUid, title, profiles, revision, safeMode }
}

function readScope(auth: McpAuthorization, owner: ExtensionOwner) {
  return db.transaction('r', extensionLifecycleTables(), async transaction => captureScope(auth, owner, transaction))
}

function contributionView(manifest: ExtensionManifest) {
  return {
    permissions: manifest.permissions,
    views: manifest.views.map(({ id, title, target, mode }) => ({ id, title, target, mode })),
    flows: manifest.flows?.map(({ id, name }) => ({ id, name })) ?? [],
    aiTasks: manifest.aiTasks?.map(({ id, title }) => ({ id, title })) ?? [],
    worldSemantics: manifest.worldSemantics?.map(({ id, title }) => ({ id, title })) ?? [],
    rulePacks: manifest.rulePacks?.map(({ id, title }) => ({ id, title })) ?? [],
    inboundConnectors: manifest.connectors?.map(({ id, title, tools }) => ({ id, title, tools })) ?? [],
  }
}

export async function listMcpExtensionScope(auth: McpAuthorization, input: McpToolArguments['storyforge_extension_scope']) {
  return db.transaction('r', extensionLifecycleTables(), async transaction => {
    const { scope, title, profiles, revision, safeMode } = await captureScope(auth, input.owner, transaction)
    const active = safeMode ? [] : await activePackages(scope).catch(() => null)
    const available = new Map(active?.filter(({ profile }) => matchesScope(scope, profile)).map(({ profile, pkg }) => [profile.id!, pkg]))
    const offset = input.offset ?? 0
    const page = profiles.slice(offset, offset + 25)
    const items = await Promise.all(page.map(async profile => {
      const pkg = await db.extensionPackages.where('[pluginId+version]').equals([profile.pluginId, profile.version]).first()
      const current = available.get(profile.id!)
      return { ...profileView(profile), installed: pkg?.digest === profile.digest,
        contributions: current ? contributionView(current.manifest) : null }
    }))
    requireWorkshopWorkspace(auth)
    return { scope, title, revision, safeMode, runtimeBlocked: active === null, profiles: items, total: profiles.length,
      nextOffset: offset + page.length < profiles.length ? offset + page.length : null }
  })
}

function ownedProfile(profiles: ExtensionProfile[], id: number) {
  const profile = profiles.find(row => row.id === id)
  if (!profile) throw mcpUnavailable()
  return profile
}

export async function listMcpExtensionHistory(auth: McpAuthorization, input: McpToolArguments['storyforge_extension_history']) {
  return db.transaction('r', extensionLifecycleTables(), async transaction => {
    const { scope, profiles, revision } = await captureScope(auth, input.owner, transaction)
    const profile = ownedProfile(profiles, input.profileId)
    const rows = await db.extensionOperations.where('profileId').equals(input.profileId)
      .and(row => matchesScope(scope, row)).toArray()
    const contracts = await db.extensionContracts.where('profileId').equals(input.profileId)
      .and(row => matchesScope(scope, row)).toArray()
    const versions = new Map(contracts.map(row => [row.digest, row.manifest.version]))
    const generations = new Map<number, { generation: number; version: string; digest: string }>()
    for (const row of rows) {
      const version = versions.get(row.toDigest)
      if (row.kind !== 'disable' && row.toGeneration < profile.generation && version && !generations.has(row.toGeneration)) {
        generations.set(row.toGeneration, { generation: row.toGeneration, version, digest: row.toDigest })
      }
    }
    const offset = input.offset ?? 0
    const operations = rows.reverse().slice(offset, offset + 25).map(row => ({
      id: row.id!, kind: row.kind, fromGeneration: row.fromGeneration, toGeneration: row.toGeneration,
      fromDigest: row.fromDigest, toDigest: row.toDigest, createdAt: row.createdAt,
    }))
    requireWorkshopWorkspace(auth)
    return { profile: profileView(profile), revision, restorableGenerations: [...generations.values()].reverse(),
      operations, total: rows.length, nextOffset: offset + operations.length < rows.length ? offset + operations.length : null }
  })
}

export async function openMcpExtensionScope(auth: McpAuthorization, input: McpToolArguments['storyforge_extension_open']) {
  requireWorkshopWorkspace(auth, true)
  const { scope, title } = await readScope(auth, input.owner)
  const query = new URLSearchParams({ project: String(scope.projectId), owner: input.owner })
  if (scope.workId !== null) query.set('work', String(scope.workId))
  return { scope, title, path: `/workshop/${input.page}?${query}` }
}

function staleReview() {
  return new McpActionError('conflict', new ProjectCopyText('/source_d6aecdc1b7d31e70071adfca', 'The Workshop scope or its plugin data changed. Review its current revision again.'))
}

function requireExecutionAvailable() {
  if (safeStartup()) throw new McpActionError('conflict', new ProjectCopyText('/source_819ca7bde6809ee243ab264f', 'Workshop safe mode is enabled in the authorized window.'))
}

function manifestReview(manifest: ExtensionManifest, digest: string) {
  return { pluginId: manifest.id, name: manifest.name, author: manifest.author, kind: manifest.kind, version: manifest.version, digest,
    permissions: manifest.permissions, networkOrigins: manifest.networkOrigins,
    connectorOrigins: [...new Set((manifest.connectors ?? []).map(connector => new URL(connector.url).origin))] }
}

function packageReview(pkg: ExtensionPackage) {
  return manifestReview(pkg.manifest, pkg.digest)
}

async function captureRecords(profile: ExtensionProfile, generation: number) {
  const rows = await db.extensionRecords.where('profileId').equals(profile.id!)
    .and(row => row.generation === generation && matchesScope(profile, row)).toArray()
  return { generation, count: rows.length, fingerprint: await Dexie.waitFor(hashCanonicalValue(rows)) }
}

async function currentContract(profile: ExtensionProfile) {
  const contract = await db.extensionContracts.where('[profileId+digest]').equals([profile.id!, profile.digest]).first()
  return contract && matchesScope(profile, contract) ? manifestReview(contract.manifest, contract.digest) : undefined
}

export async function prepareMcpExtensionChange(auth: McpAuthorization, input: ChangeRequest) {
  requireWorkshopWorkspace(auth, true)
  const { change } = input
  if (change.kind === 'enable' || change.kind === 'upgrade') requireExecutionAvailable()
  const state = await readScope(auth, input.owner)
  if (state.revision !== input.expectedRevision) throw staleReview()
  let profile = 'profileId' in change ? ownedProfile(state.profiles, change.profileId) : undefined
  let packages: ReturnType<typeof manifestReview>[] = []
  let target: ReturnType<typeof manifestReview> | undefined
  let records: Awaited<ReturnType<typeof captureRecords>> | undefined
  if (change.kind === 'enable' || change.kind === 'upgrade') {
    const pkg = await readInstalledExtensionPackage(change.packageId, change.digest).catch(() => { throw mcpUnavailable() })
    if (pkg.manifest.owner !== input.owner || (profile && pkg.pluginId !== profile.pluginId)) throw mcpUnavailable()
    if (change.kind === 'enable') {
      profile = state.profiles.find(row => row.pluginId === pkg.pluginId)
      if (profile?.enabled || (profile && profile.digest !== pkg.digest)) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_a9df6cf2d672f440826158a7', 'This plugin is enabled or has a different locked version in the selected scope.'))
      }
      packages = (await resolveExtensionEnablement(pkg, state.scope)).map(packageReview)
    } else {
      if (!profile || profile.enabled || profile.digest === pkg.digest) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_2f2b8870ab93682ade8dca7a', 'Stop the plugin before choosing a different installed version.'))
      }
      const verified = await verifyInstalledPackage(pkg)
      packages = [manifestReview(verified.manifest, pkg.digest)]
      records = await captureRecords(profile, profile.generation)
    }
    target = packageReview(pkg)
  } else if (change.kind === 'restore' && profile) {
    if (profile.enabled || change.generation >= profile.generation) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_7277ffad0bb6dbc85fb9cf9f', 'Stop the plugin and choose an older generation.'))
    }
    const contract = await readExtensionGenerationContract(profile.id!, change.generation)
    if (!contract || !matchesScope(state.scope, contract)) throw mcpUnavailable()
    target = manifestReview(contract.manifest, contract.digest)
    records = await captureRecords(profile, change.generation)
  } else if (change.kind === 'disable' && profile && !profile.enabled) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e20d6f320319a1b96a5a8991', 'The plugin is already disabled in this scope.'))
  }
  const current = profile && await currentContract(profile)
  const review = { kind: change.kind, scopeTitle: state.title, owner: input.owner, target, current,
    profile: profile && profileView(profile), packages, generation: records?.generation, records: records?.count }
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth, true)
  return { review, fingerprint: await hashCanonicalValue({ review, scope: state.scope, records: records?.fingerprint }),
    profile, records, scope: state.scope, workspaceUid: state.workspaceUid }
}

export type McpExtensionChangePreparation = Awaited<ReturnType<typeof prepareMcpExtensionChange>>

export function extensionActorKey() {
  return hashCanonicalValue({ domain: 'workshop-scope-action', actor: readMcpAccount().id })
}

export async function readMcpExtensionChangeReceipt(auth: McpAuthorization, owner: ExtensionOwner, operationId: string) {
  const { scope, workspaceUid } = await resolveAuthorizedScope(auth, owner)
  const actorKey = await extensionActorKey()
  const receipt = await db.extensionScopeActionReceipts.where('operationId').equals(operationId).first()
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth)
  if (!receipt || receipt.workflow || receipt.aiTask || receipt.publication || receipt.expiresAt <= Date.now() || receipt.actorKey !== actorKey || receipt.workspaceUid !== workspaceUid
    || !matchesScope(scope, receipt)) return undefined
  return { scope, effects: receipt.effects, committedAt: receipt.committedAt }
}

export async function changeMcpExtensionScope(auth: McpAuthorization, input: ChangeRequest,
  approved: McpExtensionChangePreparation, operation: { id: string; expiresAt: number }) {
  requireWorkshopWorkspace(auth, true)
  const prepared = await prepareMcpExtensionChange(auth, input)
  if (prepared.fingerprint !== approved.fingerprint) throw staleReview()
  const { scope, workspaceUid, profile, records } = prepared
  const { change, owner } = input
  const actorKey = await extensionActorKey()
  const assertCurrentRevision = async (transaction: Transaction) => {
    const current = await captureScope(auth, owner, transaction)
    if (current.revision !== input.expectedRevision || !matchesScope(scope, current.scope)) throw staleReview()
    if (records && profile) {
      const currentRecords = await captureRecords(profile, records.generation)
      if (currentRecords.fingerprint !== records.fingerprint) throw staleReview()
    }
  }
  const assertMigrationAuthority = async () => {
    requireWorkshopWorkspace(auth, true)
    requireExecutionAvailable()
    await db.transaction('r', extensionLifecycleTables(), assertCurrentRevision)
    if (change.kind === 'upgrade') {
      await readInstalledExtensionPackage(change.packageId, change.digest).catch(() => { throw staleReview() })
    }
    requireWorkshopWorkspace(auth, true)
    requireExecutionAvailable()
  }
  const boundary: ExtensionLifecycleBoundary = {
    tables: [db.extensionScopeActionReceipts],
    assertBefore: async (transaction, packages) => {
      guardMcpTransaction(auth, transaction)
      await assertCurrentRevision(transaction)
      if (change.kind === 'enable' || change.kind === 'upgrade') requireExecutionAvailable()
      if (packages.length !== approved.review.packages.length || packages.some((pkg, index) => {
        const expected = approved.review.packages[index]
        return !expected || pkg.pluginId !== expected.pluginId || pkg.version !== expected.version || pkg.digest !== expected.digest
      })) throw staleReview()
    },
    assertMigrationAuthority,
    recordAfter: async (operationIds, transaction) => {
      const committedAt = Date.now()
      const effects = await Promise.all(operationIds.map(async id => {
        const native = await db.extensionOperations.get(id)
        const updated = native && await db.extensionProfiles.get(native.profileId)
        if (!native || !updated || !matchesScope(scope, native) || !matchesScope(scope, updated)
          || native.toDigest !== updated.digest || native.toGeneration !== updated.generation) {
          throw new ProjectCopyError('/source_1aad213644f2e3734a46298f', 'The native Workshop effect could not be verified.')
        }
        return { operationId: id, kind: native.kind, profileId: native.profileId, pluginId: updated.pluginId,
          version: updated.version, digest: updated.digest, enabled: updated.enabled, generation: updated.generation,
          revision: updated.revision, fromGeneration: native.fromGeneration, fromDigest: native.fromDigest }
      }))
      const receipts = transaction.table<ExtensionScopeActionReceiptV1, number>(db.extensionScopeActionReceipts.name)
      requireWorkshopWorkspace(auth, true)
      await receipts.where('expiresAt').belowOrEqual(committedAt).delete()
      await receipts.add({ ...scope, workspaceUid, actorKey, operationId: operation.id, effects, committedAt, expiresAt: operation.expiresAt })
      requireWorkshopWorkspace(auth, true)
    },
  }
  if (change.kind === 'enable') {
    const pkg = await readInstalledExtensionPackage(change.packageId, change.digest).catch(() => { throw staleReview() })
    await enablePackage(pkg, scope, boundary)
  } else if (profile && change.kind === 'upgrade') {
    const pkg = await readInstalledExtensionPackage(change.packageId, change.digest).catch(() => { throw staleReview() })
    const loaded = await loadDefinition(pkg, assertMigrationAuthority)
    try { await upgradePackage(profile, pkg, loaded.definition, boundary) } finally { loaded.dispose() }
  } else if (profile && change.kind === 'disable') {
    await disablePackage(profile, boundary)
  } else if (profile && change.kind === 'restore') {
    await restoreGeneration(profile, change.generation, boundary)
  } else {
    throw mcpUnavailable()
  }
  const receipt = await readMcpExtensionChangeReceipt(auth, owner, operation.id)
  if (!receipt) throw new ProjectCopyError('/source_6b06d8f16ce2196c39175379', 'The native Workshop receipt could not be verified.')
  return receipt
}
