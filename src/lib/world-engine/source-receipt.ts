import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie from 'dexie'
import { db } from '../db/schema'
import type { World, WorldDerivationV1, WorldOwnerScope, WorldRelease, WorldSourceReceiptV1 } from '../types'
import { PROJECT_TABLES } from '../registry/project-tables'
import { canonicalStringify } from '../agent/run/hash'
import { resolveWorldOwnerScopeLike, scopeTransactionTables } from '../workspace/scope'
import { cacheFrozenWorldReleaseInTransactionV1, type WorldReferenceCacheCommitV1 } from './reference-cache'
import { assertCapturedWorldSourceWireV1, captureWorldSourceWireV1, type CapturedWorldSourceWireV1 } from './world-package'
import { assertWorldSourceReceiptBindingV1, assertWorldSourceReceiptRowV1 } from './source-receipt-contract'
import { inspectCommunityWorldOriginV1 } from './source-declaration'
import type { VerifiedWorldReleaseV1 } from './release-codec'

type Row = Record<string, unknown>
type Rows = ReadonlyMap<string, readonly Row[]>
type Coordinate = 'local' | 'portable'
function captureOwner(scope: WorldOwnerScope): WorldOwnerScope {
  return { projectId: scope.projectId, worldId: scope.worldId }
}
function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_ee779b2111896ccba36d4fe0", `[world-source-receipt] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown): value is Row { return value !== null && typeof value === 'object' && !Array.isArray(value) }
function json(value: unknown): unknown {
  if (typeof value !== 'string') fail(new SfProjectCopyText("/source_b0e1f7acc10f6fc0db5220b9",'缺少规范 JSON 来源字段'))
  try { return JSON.parse(value) } catch { return fail(new SfProjectCopyText("/source_21293ece9ed61ee0ac06896c",'来源字段不是 JSON')) }
}
function key(row: object, coordinate: Coordinate): unknown { return Reflect.get(row, coordinate === 'local' ? 'id' : '_exportId') }
function worldKey(row: object, coordinate: Coordinate): unknown { return Reflect.get(row, coordinate === 'local' ? 'worldId' : '_worldExportId') }
function hasOrigin(root: object): boolean { return Object.prototype.hasOwnProperty.call(root, 'communityOrigin') && Reflect.get(root, 'communityOrigin') !== undefined }
function copiedLineage(verified: VerifiedWorldReleaseV1): boolean {
  return verified.version === 4 && verified.manifest.sourceManifest.lineage?.kind === 'world-copy'
}
function assertFrozenCache(row: Row | WorldRelease, owner: unknown, coordinate: Coordinate, captured: CapturedWorldSourceWireV1): void {
  const source = captured.frozenRelease
  if (worldKey(row, coordinate) !== owner || row.releaseUid !== source.releaseUid
    || row.manifestJson !== source.manifestJson || row.contentHash !== source.contentHash
    || row.version !== source.version || row.sourceWorldCode !== source.sourceWorldCode) fail(new SfProjectCopyText("/source_b1b9d82dc4aec8672ce3c8f8",'回执与冻结 R 缓存/owner 不一致'))
}
async function verifyReceipt(row: Row | WorldSourceReceiptV1, coordinate: Coordinate): Promise<CapturedWorldSourceWireV1> {
  assertWorldSourceReceiptRowV1(row, coordinate)
  const captured = await captureWorldSourceWireV1(row.wireJson)
  if (row.packageDigest !== captured.declaration.packageDigest || row.declarationHash !== captured.declaration.declarationHash
    || row.releaseUid !== captured.frozenRelease.releaseUid) fail(new SfProjectCopyText("/source_413f98ad31a916200d4ffff4",'原 wire 与 P/R/D 派生索引不一致'))
  return captured
}
function assertEditingBinding(row: Row | WorldDerivationV1, world: Row | World, captured: CapturedWorldSourceWireV1): void {
  assertWorldPackageEditingSourceV1(captured)
  assertWorldSourceReceiptBindingV1(row.sourceReceiptBinding)
  if (!record(row.sourceReceiptBinding) || row.sourceKind !== 'world-release-copy'
    || row.sourceReceiptBinding.declarationHash !== captured.declaration.declarationHash) fail(new SfProjectCopyText("/source_04597da8b6b74824e3a988a3",'编辑起源没有精确绑定所选 D'))
  const inspection = inspectCommunityWorldOriginV1(world.communityOrigin)
  if (inspection.status !== 'self-consistent'
    || canonicalStringify(inspection.declaration) !== canonicalStringify(captured.declaration)) fail(new SfProjectCopyText("/source_3fc9939a8786e80647c901eb",'origin 历史快照与所选 receipt 不一致'))
  const range = json(row.sourceRangeJson)
  if (!record(range) || Object.keys(range).length !== 2 || range.kind !== 'frozen-world-release'
    || range.releaseUid !== captured.frozenRelease.releaseUid || row.sourceContentHash !== captured.frozenRelease.contentHash
    || row.sourceWorkspaceUid !== captured.verified.manifest.sourceManifest.sourceWorkspaceUid
    || row.sourceWorkCode !== String(captured.verified.manifest.semanticSnapshot.works[0].code)) fail(new SfProjectCopyText("/source_7f44c673ac47867240fee5e1",'编辑来源边与实际原 R 不一致'))
  if (captured.verified.version === 3) {
    if (row.narrativeLineageJson !== undefined
      || canonicalStringify(json(row.sourceRevisionVectorJson)) !== canonicalStringify(captured.verified.manifest.sourceManifest)) fail(new SfProjectCopyText("/source_2f0e7a86e677b4a4cf49ef72",'v3 起源必须保存真实冻结来源，不能捏造 v4 lineage'))
  } else {
    const lineage = json(row.narrativeLineageJson)
    if (!record(lineage) || lineage.sourceReleaseUid !== captured.frozenRelease.releaseUid
      || lineage.sourceContentHash !== captured.frozenRelease.contentHash) fail(new SfProjectCopyText("/source_e931186917b9c9b34137d6d7",'编辑 lineage 未绑定实际来源 R'))
  }
}

/** Registry-selected preflight for both backup directions. All cryptography
 * consumes immutable captured rows outside IDB write transactions. */
export async function assertWorldSourceReceiptRowsV1(rows: Rows, coordinate: Coordinate): Promise<void> {
  const worlds = new Map((rows.get('worlds') ?? []).map(row => [key(row, coordinate), row]))
  const releases = new Map((rows.get('worldReleases') ?? []).map(row => [key(row, coordinate), row]))
  const verified = new Map<string, { row: Row; captured: CapturedWorldSourceWireV1 }>()
  for (const spec of PROJECT_TABLES.filter(item => item.portableData?.kind === 'world-source-receipt')) {
    for (const row of rows.get(spec.name) ?? []) {
      const captured = await verifyReceipt(row, coordinate), owner = worldKey(row, coordinate)
      const world = worlds.get(owner)
      if (!world || (coordinate === 'local' && row.projectId !== world.projectId)) fail(new SfProjectCopyText("/source_657e6629b51c1de8459f8530",'receipt owner 缺失或跨工作区'))
      const identity = `${String(owner)}:${captured.declaration.declarationHash}`
      if (verified.has(identity)) fail(new SfProjectCopyText("/source_ffa4d7bd921efab8b7fda2ef",'同 World 重复 D 回执'))
      const locator = row[coordinate === 'local' ? 'worldReleaseId' : '_worldReleaseExportId']
      if (locator != null) {
        const release = releases.get(locator)
        if (!release || (coordinate === 'local' && release.projectId !== row.projectId)) fail(new SfProjectCopyText("/source_16602c552870cfa988c7cae3",'回执缓存 locator 缺失或跨工作区'))
        assertFrozenCache(release, owner, coordinate, captured)
      }
      verified.set(identity, { row, captured })
    }
  }
  for (const spec of PROJECT_TABLES.filter(item => item.portableData?.kind === 'world-source-receipt-binding')) {
    const bindings = rows.get(spec.name) ?? []
    for (const row of bindings) {
      if (row.sourceReceiptBinding === undefined) continue // Legacy is not upgraded.
      assertWorldSourceReceiptBindingV1(row.sourceReceiptBinding)
      if (!record(row.sourceReceiptBinding)) fail(new SfProjectCopyText("/source_47b5dd35dd0ca6855cfbf052",'编辑绑定无效'))
      const owner = worldKey(row, coordinate), world = worlds.get(owner)
      const found = verified.get(`${String(owner)}:${String(row.sourceReceiptBinding.declarationHash)}`)
      if (!world || !found || (coordinate === 'local' && (world.projectId !== row.projectId || found.row.projectId !== row.projectId))) fail(new SfProjectCopyText("/source_ac146f47e5671ebae7a9e475",'显式编辑绑定缺所选 receipt 或跨 owner'))
      if (bindings.filter(item => worldKey(item, coordinate) === owner && item.sourceKind === 'world-release-copy').length !== 1) fail(new SfProjectCopyText("/source_89f0f85b19ff4ba7a6686dba",'编辑起源重复，不能选择第一条或最新 D'))
      assertEditingBinding(row, world, found.captured)
    }
  }
}

/** No domain materialization, World identity changes, origin mirrors or product
 * authorization. The caller must not treat storage as a started product. */
export async function installCapturedWorldSourceInTransactionV1(scopeInput: WorldOwnerScope, captured: CapturedWorldSourceWireV1) {
  assertCapturedWorldSourceWireV1(captured)
  const scope = await resolveWorldOwnerScopeLike(captureOwner(scopeInput))
  const samePackage = await db.worldSourceReceipts.where('[worldId+packageDigest]')
    .equals([scope.worldId, captured.declaration.packageDigest]).toArray()
  for (const previous of samePackage) {
    assertWorldSourceReceiptRowV1(previous, 'local')
    if (previous.projectId !== scope.projectId || previous.declarationHash !== captured.declaration.declarationHash
      || previous.releaseUid !== captured.frozenRelease.releaseUid
      || canonicalStringify(json(previous.wireJson)) !== canonicalStringify(json(captured.wireJson))) fail(new SfProjectCopyText("/source_79171de7224d966263c65544",'同 P 回执的原 wire/D/R 冲突'))
  }
  const worldReleaseId = await cacheFrozenWorldReleaseInTransactionV1(scope, captured.frozenRelease)
  const existing = await db.worldSourceReceipts.where('[worldId+declarationHash]')
    .equals([scope.worldId, captured.declaration.declarationHash]).first()
  if (existing) {
    assertWorldSourceReceiptRowV1(existing, 'local')
    if (existing.projectId !== scope.projectId || existing.packageDigest !== captured.declaration.packageDigest
      || existing.releaseUid !== captured.frozenRelease.releaseUid
      || canonicalStringify(json(existing.wireJson)) !== canonicalStringify(json(captured.wireJson))) fail(new SfProjectCopyText("/source_6ba65bfc4fc3ac81efb31183",'同 D 回执损坏或与原规范 wire 冲突'))
    if (existing.worldReleaseId !== null) {
      const cached = await db.worldReleases.get(existing.worldReleaseId)
      if (!cached || cached.projectId !== scope.projectId) fail(new SfProjectCopyText("/source_d8ac393ee776d117773e9d38",'已有回执的缓存定位损坏'))
      assertFrozenCache(cached, scope.worldId, 'local', captured)
    } else await db.worldSourceReceipts.update(existing.id!, { worldReleaseId })
    return { receiptId: existing.id!, worldReleaseId: existing.worldReleaseId ?? worldReleaseId, declarationHash: existing.declarationHash, releaseUid: existing.releaseUid, status: 'stored-unselected' as const }
  }
  const receiptId = await db.worldSourceReceipts.add({ ...scope, worldReleaseId, receiptVersion: 1,
    wireJson: captured.wireJson, packageDigest: captured.declaration.packageDigest,
    declarationHash: captured.declaration.declarationHash, releaseUid: captured.frozenRelease.releaseUid, importedAt: Date.now() })
  return { receiptId, worldReleaseId, declarationHash: captured.declaration.declarationHash,
    releaseUid: captured.frozenRelease.releaseUid, status: 'stored-unselected' as const }
}

export async function installWorldSourcePackageV1(
  scopeInput: WorldOwnerScope, input: unknown, assertCommitAuthority?: () => Promise<void>,
) {
  const selectedOwner = captureOwner(scopeInput)
  const captured = await captureWorldSourceWireV1(input)
  const scope = await resolveWorldOwnerScopeLike(selectedOwner)
  return db.transaction('rw', scopeTransactionTables(db.worldReleases, db.worldRevisions, db.worldSourceReceipts), async () => {
    if (assertCommitAuthority) await assertCommitAuthority()
    const result = await installCapturedWorldSourceInTransactionV1(scope, captured)
    if (assertCommitAuthority) await assertCommitAuthority()
    return result
  })
}

export async function readWorldSourceReceiptV1(scopeInput: WorldOwnerScope, declarationHash: string) {
  const scope = await resolveWorldOwnerScopeLike(captureOwner(scopeInput))
  const row = await db.worldSourceReceipts.where('[worldId+declarationHash]').equals([scope.worldId, declarationHash]).first()
  if (!row || row.projectId !== scope.projectId) fail(new SfProjectCopyText("/source_1afd66a79eb1fb30cc1cf4ec",'所选 D 原 receipt 缺失；来源 unknown'))
  const captured = await verifyReceipt(row, 'local')
  if (row.worldReleaseId !== null) {
    const cached = await db.worldReleases.get(row.worldReleaseId)
    if (!cached || cached.projectId !== scope.projectId) fail(new SfProjectCopyText("/source_4f0c2ad9a81a341e0b6f84d0",'所选 receipt 的冻结缓存损坏'))
    assertFrozenCache(cached, scope.worldId, 'local', captured)
  }
  const current = await db.worldSourceReceipts.get(row.id!)
  await resolveWorldOwnerScopeLike(scope)
  if (canonicalStringify(current) !== canonicalStringify(row)) fail(new SfProjectCopyText("/source_1b8472c94b9c014659ccd732",'所选来源在读取期间变化'))
  return { row, captured }
}

export async function copyWorldSourceReceiptV1(targetInput: WorldOwnerScope, sourceInput: WorldOwnerScope, declarationHash: string,
  commit?: WorldReferenceCacheCommitV1) {
  const selectedTarget = captureOwner(targetInput), selectedSource = captureOwner(sourceInput)
  const target = await resolveWorldOwnerScopeLike(selectedTarget), source = await resolveWorldOwnerScopeLike(selectedSource)
  const evidence = await readWorldSourceReceiptV1(source, declarationHash)
  return db.transaction('rw', scopeTransactionTables(db.worldReleases, db.worldRevisions, db.worldSourceReceipts, ...(commit?.tables ?? [])), async transaction => {
    await resolveWorldOwnerScopeLike(source)
    if (canonicalStringify(await db.worldSourceReceipts.get(evidence.row.id!)) !== canonicalStringify(evidence.row)) fail(new SfProjectCopyText("/source_df2609d46693d8d23cd152e6",'复制期间所选来源变化'))
    if (commit) await Dexie.waitFor(commit.verify(transaction))
    const result = await installCapturedWorldSourceInTransactionV1(target, evidence.captured)
    if (commit) await Dexie.waitFor(commit.finalize(result.worldReleaseId, transaction))
    return result
  })
}

/** Explicit variants, never releaseUid-only dedup or a merged permission set.
 * Existing R-only references remain unknown for a newly selected purpose. */
export async function listWorldSourceReceiptsV1(
  scopeInput: WorldOwnerScope, page?: { afterReceiptId?: number; limit: number },
) {
  const scope = await resolveWorldOwnerScopeLike(captureOwner(scopeInput))
  const query = db.worldSourceReceipts.where('worldId').equals(scope.worldId)
  const rows = await (page ? query.filter(row => row.id! > (page.afterReceiptId ?? 0)).limit(page.limit) : query).toArray()
  const choices = []
  for (const row of rows) {
    const evidence = await readWorldSourceReceiptV1(scope, row.declarationHash)
    choices.push({ key: `${row.releaseUid}:${row.declarationHash}`, receiptId: row.id!, worldReleaseId: row.worldReleaseId,
      releaseUid: row.releaseUid, declarationHash: row.declarationHash, declaration: evidence.captured.declaration,
      releaseFormatVersion: evidence.captured.verified.version, status: 'verified-wire' as const })
  }
  return choices
}

/** Local original-wire export, not repackaging or a new redistribution grant. */
export async function exportOriginalWorldSourceWireV1(scope: WorldOwnerScope, declarationHash: string): Promise<string> {
  return (await readWorldSourceReceiptV1(scope, declarationHash)).row.wireJson
}

export function worldSourceDownloadFilenameV1(declaration: Pick<WorldSourceReceiptV1, 'declarationHash'> & {
  sourceWorldCode: string
  sourceWorldVersion: number
}) {
  return 'storyforge-source-' + declaration.sourceWorldCode + '-v' + declaration.sourceWorldVersion
    + '-' + declaration.declarationHash.slice(0, 12) + '.json'
}

export async function resolveWorldEditingSourceV1(scopeInput: WorldOwnerScope) {
  const scope = await resolveWorldOwnerScopeLike(captureOwner(scopeInput))
  const bindings = (await db.worldDerivations.where('worldId').equals(scope.worldId).toArray())
    .filter(row => row.sourceKind === 'world-release-copy')
  if (bindings.length !== 1 || !bindings[0].sourceReceiptBinding) fail(new SfProjectCopyText("/source_a22644fbd8065f44b0255dac",'编辑来源无唯一明确 D 绑定；unknown'))
  const binding = bindings[0]
  if (binding.projectId !== scope.projectId) fail(new SfProjectCopyText("/source_756c2684cc5dec633a9164e3",'编辑来源跨工作区'))
  const evidence = await readWorldSourceReceiptV1(scope, binding.sourceReceiptBinding!.declarationHash)
  const world = await db.worlds.get(scope.worldId)
  if (!world) fail(new SfProjectCopyText("/source_6cc2ee2900d17e77378f8a01",'编辑 World 已不存在'))
  assertEditingBinding(binding, world, evidence.captured)
  return { ...evidence, binding, world }
}

export function assertWorldPackageEditingSourceV1(captured: CapturedWorldSourceWireV1): void {
  assertCapturedWorldSourceWireV1(captured)
  if (!captured.declaration.allowedUses['world-remix']) fail(new SfProjectCopyText("/source_75b1a968ee00dea790a072e6",'world-remix=false，拒绝创建可编辑副本'))
  const root = captured.verified.manifest.semanticSnapshot.worlds[0]
  if (hasOrigin(root) || copiedLineage(captured.verified)) fail(new SfProjectCopyText("/source_fbfcac9e727c5c3357cc6bb5",'已知上游来源缺完整 wire/绑定链；旧格式不能新增编辑派生'))
}

/** The existing public creation API must enforce this even when no UI runs.
 * A readonly cached R never proves inheritance by the author's unrelated R. */
export async function guardWorldPackageCreationV1(release: WorldRelease, verified: VerifiedWorldReleaseV1): Promise<() => Promise<void>> {
  const { readWorldPublicationAuthorityV1 } = await import('./publication-origin')
  const world = await db.worlds.get(release.worldId)
  if (!world || world.projectId !== release.projectId || world.identityKind !== 'world-draft'
    || world.code !== release.sourceWorldCode || verified.manifest.worldCode !== world.code) fail(new SfProjectCopyText("/source_65ded56478f7649b977f5b50",'不能将外来冻结缓存重新署名打包；请选择 D 导出原来源包'))
  const authority = await readWorldPublicationAuthorityV1(release, verified)
  if (!authority.author) fail(new SfProjectCopyText("/source_f8c1b30126eaee35e2a59d42",'外来冻结缓存或未知作者来源不能重新署名打包；请选择 D 导出原来源包'))
  const derivations = await db.worldDerivations.where('worldId').equals(world.id!).toArray()
  const copies = derivations.filter(row => row.sourceKind === 'world-release-copy')
  const external = hasOrigin(world) || hasOrigin(verified.manifest.semanticSnapshot.worlds[0])
    || copiedLineage(verified) || copies.length > 0
  if (external) {
    if (copies.some(row => row.sourceReceiptBinding !== undefined)) {
      await resolveWorldEditingSourceV1({ projectId: release.projectId, worldId: release.worldId })
    }
    fail(new SfProjectCopyText("/source_4373af088f6a2ef58bad835b",'外部来源或 unknown 不能经旧 v3/v4/v5 重包；请导出所选原 wire，或等待显式完整来源链新版'))
  }
  const snapshot = canonicalStringify({ world, derivations, release })
  return async () => {
    const [currentWorld, currentDerivations, currentRelease] = await Promise.all([
      db.worlds.get(world.id!), db.worldDerivations.where('worldId').equals(world.id!).toArray(), db.worldReleases.get(release.id!),
    ])
    if (snapshot !== canonicalStringify({ world: currentWorld, derivations: currentDerivations, release: currentRelease })
      || authority.rows !== (await readWorldPublicationAuthorityV1(release, verified)).rows) fail(new SfProjectCopyText("/source_3547376cdb30a8910a787db0",'打包期间冻结版本或编辑来源变化；拒绝 stale 包'))
  }
}
