import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments, ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { catalogInstallPlan, defaultCatalogUrl, installFromCatalog, matchCatalogEntries, readCatalog, resolveCatalogAddress,
  type ExtensionCatalog } from '../extensions/catalog'
import { MAX_PACKAGE_BYTES, readPackage } from '../extensions/package'
import { ExtensionPackageConflict, installPackage, listInstalledExtensionPackages, readInstalledExtensionPackage, uninstallPackage,
  type ExtensionPackageAuthority, type ExtensionPackageIdentity, type ExtensionPackageSummary } from '../extensions/store'
import type { ExtensionManifest } from '../extensions/types'
import { enableWorkshopPreview, safeStartup, workshopPreviewEnabled, workshopSafeModeState } from '../extensions/workshop-preferences'
import { assertMcpAuthorization, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpReceipt } from './receipts'
import { applyMcpWorkshopSafeMode } from './workshop-safe-mode'
import type { Transaction } from 'dexie'

type CatalogQuery = McpToolArguments['storyforge_workshop_catalog']
type CatalogSource = McpToolArguments['storyforge_workshop_install_catalog']['source']
export type McpWorkshopRequest = Extract<ParsedMcpTool, { name: 'storyforge_workshop_open' | 'storyforge_workshop_community_catalog'
  | 'storyforge_workshop_install_file' | 'storyforge_workshop_install_catalog' | 'storyforge_workshop_uninstall' | 'storyforge_workshop_safe_mode' }>

function assertWorkshopGrant(auth: McpAuthorization) {
  assertMcpAuthorization(auth)
  if (auth.capability !== 'device-workshop') throw mcpUnavailable()
}

function assertWorkshopOpen(auth: McpAuthorization) {
  assertWorkshopGrant(auth)
  if (!workshopPreviewEnabled()) throw new McpActionError('not_available', new ProjectCopyText('/source_3bdefa7c61404a34978befa2', 'The author can enable Workshop preview in StoryForge.'))
}

function packageAuthority(auth: McpAuthorization): ExtensionPackageAuthority {
  return { signal: auth.signal, assertAuthority(transaction?: Transaction) {
    assertWorkshopOpen(auth)
    if (transaction) guardMcpTransaction(auth, transaction)
  } }
}

export function mcpWorkshopStatus(auth: McpAuthorization) {
  assertWorkshopGrant(auth)
  return { previewEnabled: workshopPreviewEnabled(), safeMode: safeStartup() }
}

export function openMcpWorkshop(auth: McpAuthorization, input: McpToolArguments['storyforge_workshop_open']) {
  assertWorkshopGrant(auth)
  if (input.enablePreview) enableWorkshopPreview()
  return { ...mcpWorkshopStatus(auth), path: '/workshop/' + input.page }
}

export function reviewMcpWorkshopCatalogAddress(source: CatalogSource) {
  try {
    return resolveCatalogAddress(source.kind === 'official' ? defaultCatalogUrl() : source.address).href
  } catch {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_ff6ac8cdacfc2377ad7d79c2', 'Use an eligible Workshop catalog address without embedded credentials.'))
  }
}

export async function reviewMcpWorkshopRequest(auth: McpAuthorization, command: McpWorkshopRequest) {
  if (command.name === 'storyforge_workshop_open') {
    assertWorkshopGrant(auth)
    return { kind: 'open' as const, page: command.args.page, enablePreview: command.args.enablePreview === true }
  }
  assertWorkshopOpen(auth)
  if (command.name === 'storyforge_workshop_safe_mode') {
    const before = workshopSafeModeState()
    if (before.safeMode !== command.args.expectedSafeMode) throw changedSafeMode()
    return { kind: 'safe-mode' as const, before, enabled: command.args.enabled,
      reloading: before.forcedByUrl || command.args.enabled !== before.tabPreference }
  }
  if (command.name === 'storyforge_workshop_install_file') return { kind: 'install-file' as const }
  if (command.name === 'storyforge_workshop_uninstall') {
    return { kind: 'uninstall' as const, package: await reviewMcpWorkshopRemoval(auth, command.args) }
  }
  if (command.name === 'storyforge_workshop_community_catalog') {
    return { kind: 'read-catalog' as const, address: reviewMcpWorkshopCatalogAddress({ kind: 'community', address: command.args.address }) }
  }
  const { source, pluginId, version, digest } = command.args
  return { kind: 'install-catalog' as const, address: reviewMcpWorkshopCatalogAddress(source), pluginId, version, digest }
}

export type McpWorkshopReview = Awaited<ReturnType<typeof reviewMcpWorkshopRequest>>

function changedSafeMode() {
  return new McpActionError('conflict', new ProjectCopyText('/source_5bd736969ee2de0944a2ed59', 'The Workshop safe mode changed in this window. Read its current status and request a new review.'))
}

export function changeMcpWorkshopSafeMode(auth: McpAuthorization, review: Extract<McpWorkshopReview, { kind: 'safe-mode' }>,
  operation: Pick<McpReceipt, 'id' | 'expiresAt'>) {
  assertWorkshopOpen(auth)
  const current = workshopSafeModeState()
  if (current.tabPreference !== review.before.tabPreference || current.forcedByUrl !== review.before.forcedByUrl) throw changedSafeMode()
  return applyMcpWorkshopSafeMode(review.enabled, operation)
}

async function readAuthorizedCatalog(auth: McpAuthorization, address: string) {
  assertWorkshopOpen(auth)
  const catalog = await readCatalog(address, auth.signal)
  const revision = await hashCanonicalValue(catalog)
  assertWorkshopOpen(auth)
  return { catalog, revision }
}

export async function listMcpWorkshopCatalog(auth: McpAuthorization, query: CatalogQuery, address = defaultCatalogUrl()) {
  const { catalog, revision } = await readAuthorizedCatalog(auth, address)
  const matching = matchCatalogEntries(catalog, query.query, query.kind)
  const offset = query.offset ?? 0
  const entries = matching.slice(offset, offset + 25).map(({ id, version, name, description, author, kind, owner, digest, dependencies }) =>
    ({ id, version, name, description, author, kind, owner, digest, dependencies }))
  return { name: catalog.name, revision, entries, total: matching.length,
    nextOffset: offset + entries.length < matching.length ? offset + entries.length : null }
}

function manifestSummary(manifest: ExtensionManifest) {
  const { id, name, description, author, license, version, kind, owner, dependencies, permissions } = manifest
  return { pluginId: id, name, description, author, license, version, kind, owner, dependencies, permissions }
}

function installedSummary(pkg: ExtensionPackageSummary) {
  return { id: pkg.id!, digest: pkg.digest, installedAt: pkg.installedAt, ...manifestSummary(pkg.manifest) }
}

export async function listMcpWorkshopPackages(auth: McpAuthorization, input: McpToolArguments['storyforge_workshop_installed']) {
  assertWorkshopOpen(auth)
  const matching = (await listInstalledExtensionPackages()).filter(pkg => !input.pluginId || pkg.pluginId === input.pluginId)
  const offset = input.offset ?? 0
  const packages = matching.slice(offset, offset + 25).map(installedSummary)
  assertWorkshopOpen(auth)
  return { packages, total: matching.length, nextOffset: offset + packages.length < matching.length ? offset + packages.length : null }
}

export async function prepareMcpWorkshopPackage(auth: McpAuthorization, file: File) {
  assertWorkshopOpen(auth)
  if (file.size > MAX_PACKAGE_BYTES) throw new McpActionError('invalid_input', new ProjectCopyText('/source_c8ada66afd946aa85b2bc61b', 'Workshop packages are limited to 16 MB.'))
  const bytes = await file.arrayBuffer()
  const { manifest, digest } = await readPackage(bytes).catch(() => {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_a2dead764fe382b986af3b26', 'The selected file is not a valid StoryForge plugin package.'))
  })
  assertWorkshopOpen(auth)
  return { kind: 'workshop-package' as const, fileName: file.name, byteSize: bytes.byteLength, bytes, digest,
    preview: { digest, size: bytes.byteLength, ...manifestSummary(manifest) } }
}

export type PreparedMcpWorkshopPackage = Awaited<ReturnType<typeof prepareMcpWorkshopPackage>>

export type McpWorkshopCatalogInstall = {
  catalog: ExtensionCatalog
  entry: ExtensionCatalog['entries'][number]
  expected: ExtensionPackageIdentity[]
}

export async function prepareMcpWorkshopCatalogInstall(auth: McpAuthorization, input: McpToolArguments['storyforge_workshop_install_catalog']) {
  const { catalog, revision } = await readAuthorizedCatalog(auth, reviewMcpWorkshopCatalogAddress(input.source))
  if (input.expectedRevision !== revision) throw new McpActionError('conflict', new ProjectCopyText('/source_d6a12f94df7f450e3066635a', 'The Workshop catalog changed. Read its current revision.'))
  const entry = catalog.entries.find(row => row.id === input.pluginId && row.version === input.version && row.digest === input.digest)
  if (!entry) throw mcpUnavailable()
  const expected = catalogInstallPlan(entry, catalog).map(({ id, version, digest }) => ({ pluginId: id, version, digest }))
  return { catalog, entry, expected } satisfies McpWorkshopCatalogInstall
}

export async function installMcpWorkshopCatalog(auth: McpAuthorization, plan: McpWorkshopCatalogInstall) {
  const packages = await installFromCatalog(plan.entry, plan.catalog, packageAuthority(auth)).catch(reportPackageConflict)
  assertWorkshopOpen(auth)
  return { packages: packages.map(installedSummary), missing: [] }
}

export async function installMcpWorkshopFile(auth: McpAuthorization, file: PreparedMcpWorkshopPackage) {
  const pkg = await installPackage(file.bytes, { authority: packageAuthority(auth), expected: file.preview }).catch(reportPackageConflict)
  assertWorkshopOpen(auth)
  return { packages: [installedSummary(pkg)], missing: [] }
}

export async function readMcpWorkshopInstallation(auth: McpAuthorization, expected: ExtensionPackageIdentity[]) {
  assertWorkshopOpen(auth)
  const packages = [], missing = []
  for (const identity of expected) {
    const pkg = await db.extensionPackages.where('[pluginId+version]').equals([identity.pluginId, identity.version]).first()
    if (pkg?.digest === identity.digest) packages.push(installedSummary(pkg))
    else missing.push(identity)
  }
  assertWorkshopOpen(auth)
  return { packages, missing }
}

export async function reviewMcpWorkshopRemoval(auth: McpAuthorization, input: { packageId: number; digest: string }) {
  assertWorkshopOpen(auth)
  const pkg = await readInstalledExtensionPackage(input.packageId, input.digest).catch(() => { throw mcpUnavailable() })
  assertWorkshopOpen(auth)
  return installedSummary(pkg)
}

export type McpWorkshopRemoval = Awaited<ReturnType<typeof reviewMcpWorkshopRemoval>>

export async function readMcpWorkshopRemoval(auth: McpAuthorization, removed: McpWorkshopRemoval) {
  assertWorkshopOpen(auth)
  const current = await db.extensionPackages.get(removed.id)
  assertWorkshopOpen(auth)
  return current ? undefined : { removed }
}

export async function uninstallMcpWorkshopPackage(auth: McpAuthorization, removed: McpWorkshopRemoval) {
  const pkg = await readInstalledExtensionPackage(removed.id, removed.digest).catch(() => { throw mcpUnavailable() })
  await uninstallPackage(pkg, packageAuthority(auth)).catch(reportPackageConflict)
  const result = await readMcpWorkshopRemoval(auth, removed)
  if (!result) throw new ProjectCopyError('/source_e7e84407b7339fe518a640b5', 'The Workshop did not remove the selected package.')
  return result
}

function reportPackageConflict(error: unknown): never {
  if (error instanceof ExtensionPackageConflict) throw new McpActionError('conflict', error.message)
  throw error
}
