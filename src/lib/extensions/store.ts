import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyDiagnosticError, ProjectCopyText } from "../../i18n/project-copy-value"
import {getLang} from '../../i18n'
import type {LangCode} from '../../i18n/catalog'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../i18n/project-copy'
import {localizeReferenceManifest} from './reference-copy'
import type { Table, Transaction } from 'dexie'
import { db } from '../db/schema'
import { readPackage, verifyInstalledPackage } from './package'
import { validateData } from './schema'
import type { ExtensionDefinition, ExtensionManifest, ExtensionPackage, ExtensionProfile, ExtensionRecord, ExtensionScope } from './types'

export async function extensionScope(projectId: number, owner: 'world' | 'work', workId?: number): Promise<ExtensionScope> {
  const project = await db.projects.get(projectId)
  if (!project) throw new SfProjectCopyError("/source_d1cfaa188d3229e7b50012ee", '工作区不存在')
  if (owner === 'world') {
    const world = await db.worlds.get(project.activeWorldId ?? -1)
    if (!world || world.projectId !== projectId || world.identityKind !== 'world-draft') throw new SfProjectCopyError("/source_0d468cda6da78833468c84a3", '此插件需要一个可编辑世界')
    return { projectId, worldId: world.id!, workId: null, ownerKey: `world:${world.code}` }
  }
  const work = await db.works.get(workId ?? project.activeWorkId ?? -1)
  if (!work || work.projectId !== projectId) throw new SfProjectCopyError("/source_b27877dafb3e4387da8ec5a9", '作品不存在或不属于当前工作区')
  return { projectId, worldId: null, workId: work.id!, ownerKey: `work:${work.code}` }
}
export async function assertExtensionScope(scope: ExtensionScope): Promise<void> {
  const project = await db.projects.get(scope.projectId)
  const owner = scope.worldId ? await db.worlds.get(scope.worldId) : await db.works.get(scope.workId ?? -1)
  if (!project || !owner || owner.projectId !== scope.projectId || (!!scope.worldId === !!scope.workId) || scope.ownerKey !== `${scope.worldId ? 'world' : 'work'}:${owner.code}`) throw new SfProjectCopyError("/source_1c10c310c52689a57bc6243b", '插件作用域已失效')
}

export function matchesExtensionScope(left: ExtensionScope, right: ExtensionScope): boolean {
  return left.projectId === right.projectId && left.worldId === right.worldId && left.workId === right.workId && left.ownerKey === right.ownerKey
}
export type ExtensionPackageSummary = Omit<ExtensionPackage, 'bytes'>

export async function listInstalledExtensionPackages(): Promise<ExtensionPackageSummary[]> {
  const rows: ExtensionPackageSummary[] = []
  await db.extensionPackages.each(pkg => {
    const { bytes: _bytes, ...summary } = pkg
    rows.push(summary)
  })
  return rows
}

export async function readInstalledExtensionPackage(id: number, digest: string): Promise<ExtensionPackage> {
  const pkg = await db.extensionPackages.get(id)
  if (!pkg || pkg.digest !== digest) throw new SfProjectCopyError('/source_efe4e55b2cc0b950e0817ef4', '安装状态已变化，请刷新后重试')
  return pkg
}

export type ExtensionPackageIdentity = Pick<ExtensionPackage, 'pluginId' | 'version' | 'digest'>
type ExpectedInstall = ExtensionPackageIdentity & Partial<Pick<ExtensionManifest, 'kind' | 'owner' | 'dependencies'>>

export interface ExtensionPackageAuthority {
  signal?: AbortSignal
  assertAuthority(transaction?: Transaction): void | Promise<void>
}

export class ExtensionPackageConflict extends ProjectCopyDiagnosticError {}

export async function installPackage(
  bytes: ArrayBuffer, options?: { expected?: ExpectedInstall; authority?: ExtensionPackageAuthority },
): Promise<ExtensionPackage> {
  const verified = await readPackage(bytes)
  const { expected, authority } = options ?? {}
  if (expected) {
    const { manifest, digest } = verified
    if (digest !== expected.digest) throw new SfProjectCopyError('/source_c44d84a92f2ec0bbccf14c09', '下载内容与已核对的哈希不一致')
    if (manifest.id !== expected.pluginId || manifest.version !== expected.version
      || (expected.kind && manifest.kind !== expected.kind) || (expected.owner && manifest.owner !== expected.owner)
      || (expected.dependencies && (Object.keys(expected.dependencies).length !== Object.keys(manifest.dependencies).length
        || Object.entries(expected.dependencies).some(([id, version]) => manifest.dependencies[id] !== version)))) {
      throw new SfProjectCopyError('/source_a69fc7b62427b98baee0ec79', '目录与安装包身份、归属或依赖不一致')
    }
  }
  return db.transaction('rw', db.extensionPackages, async transaction => {
    await authority?.assertAuthority(transaction)
    const old = await db.extensionPackages.where('[pluginId+version]').equals([verified.manifest.id, verified.manifest.version]).first()
    if (old) {
      if (old.digest !== verified.digest) throw new ExtensionPackageConflict(new ProjectCopyText('/source_fde594bcfbd4a81a2f948b6a', '同一插件版本已存在不同内容，请作者增加版本号'))
      return old
    }
    const row: ExtensionPackage = { pluginId: verified.manifest.id, version: verified.manifest.version, digest: verified.digest, manifest: verified.manifest, bytes: bytes.slice(0), installedAt: Date.now() }
    row.id = await db.extensionPackages.add(row)
    await authority?.assertAuthority()
    return row
  })
}
export function orderPackages(packages: ExtensionPackage[]): ExtensionPackage[] {
  const byId = new Map(packages.map(pkg => [pkg.pluginId, pkg]))
  if (byId.size !== packages.length) throw new SfProjectCopyError("/source_b9c71462de884ac77ac58d91", '同一作用域不能同时运行一个插件的多个版本')
  const result: ExtensionPackage[] = [], visiting = new Set<string>(), done = new Set<string>(), replacements = new Set<string>(), services = new Set<string>()
  function visit(pkg: ExtensionPackage) {
    if (done.has(pkg.pluginId)) return
    if (visiting.has(pkg.pluginId)) throw ((sfErrorP011) => new SfProjectCopyError("/source_e5421ad04c112e7b9abd6d04", `循环依赖：${sfErrorP011}`, {p0: sfErrorP011}))(`${(pkg.pluginId)}`)
    visiting.add(pkg.pluginId)
    for (const [id, version] of Object.entries(pkg.manifest.dependencies)) {
      const dependency = byId.get(id)
      if (!dependency || dependency.version !== version || dependency.manifest.owner !== pkg.manifest.owner) throw ((sfErrorP010, sfErrorP13) => new SfProjectCopyError("/source_f019ba3a6fbc1616f6f6040d", `缺少兼容依赖 ${sfErrorP010}@${sfErrorP13}`, {p0: sfErrorP010, p1: sfErrorP13}))(`${(id)}`, `${(version)}`)
      visit(dependency)
    }
    for (const service of pkg.manifest.consumes) {
      const provider = packages.find(other => other.manifest.provides.includes(service))
      if (!provider || !Object.prototype.hasOwnProperty.call(pkg.manifest.dependencies, provider.pluginId)) throw ((sfErrorP09) => new SfProjectCopyError("/source_666a84e7728d3b745370cb17", `服务 ${sfErrorP09} 必须声明提供者依赖`, {p0: sfErrorP09}))(`${(service)}`)
    }
    for (const service of pkg.manifest.provides) {
      if (services.has(service)) throw ((sfErrorP08) => new SfProjectCopyError("/source_87dcafceba68d1c8a26cba29", `服务重复：${sfErrorP08}`, {p0: sfErrorP08}))(`${(service)}`)
      services.add(service)
    }
    for (const view of pkg.manifest.views.filter(view => view.mode === 'replace')) {
      if (replacements.has(view.target)) throw ((sfErrorP07) => new SfProjectCopyError("/source_2797e030e609c83e66494e4e", `已有插件替换 ${sfErrorP07}，请先停用该插件`, {p0: sfErrorP07}))(`${(view.target)}`)
      replacements.add(view.target)
    }
    visiting.delete(pkg.pluginId); done.add(pkg.pluginId); result.push(pkg)
  }
  packages.forEach(visit)
  return result
}
export async function activePackages(scope: ExtensionScope): Promise<{ profile: ExtensionProfile; pkg: ExtensionPackage }[]> {
  const profiles = (await db.extensionProfiles.where('projectId').equals(scope.projectId).toArray()).filter(p => p.ownerKey === scope.ownerKey && p.enabled)
  const rows = await Promise.all(profiles.map(async profile => {
    const pkg = await db.extensionPackages.where('[pluginId+version]').equals([profile.pluginId, profile.version]).first()
    if (!pkg || pkg.digest !== profile.digest) throw ((sfErrorP06, sfErrorP12) => new SfProjectCopyError("/source_cdeb6a6997f537c90c94f19d", `缺少锁定插件 ${sfErrorP06}@${sfErrorP12}，可在工坊重新安装或停用`, {p0: sfErrorP06, p1: sfErrorP12}))(`${(profile.pluginId)}`, `${(profile.version)}`)
    return { profile, pkg }
  }))
  return orderPackages(rows.map(row => row.pkg)).map(pkg => rows.find(row => row.pkg.pluginId === pkg.pluginId)!)
}
export async function resolveExtensionEnablement(pkg: ExtensionPackage, scope: ExtensionScope, locale: LangCode = getLang()): Promise<ExtensionPackage[]> {
  await prepareProjectCopyLocale(locale)
  await assertExtensionScope(scope)
  const dependencies: ExtensionPackage[] = [], seen = new Set<string>()
  async function collect(next: ExtensionPackage) {
    if (seen.has(next.pluginId)) return
    if ((scope.worldId ? 'world' : 'work') !== next.manifest.owner) throw new SfProjectCopyError("/source_c44880f065a4131716c4a93b", '插件数据归属与目标不匹配')
    seen.add(next.pluginId)
    await verifyInstalledPackage(next)
    if (next.manifest.flows?.length) {
      const { compileExtensionFlow } = await import('./flows')
      next.manifest.flows.forEach(compileExtensionFlow)
    }
    dependencies.push(next)
    for (const [id, version] of Object.entries(next.manifest.dependencies)) {
      const row = await db.extensionPackages.where('[pluginId+version]').equals([id, version]).first()
      if (!row) throw ((sfErrorP05, sfErrorP1) => new SfProjectCopyError("/source_ab2e91ca0fbd766f13d72ea4", `请先安装依赖 ${sfErrorP05}@${sfErrorP1}`, {p0: sfErrorP05, p1: sfErrorP1}))(`${(id)}`, `${(version)}`)
      await collect(row)
    }
  }
  await collect(pkg)
  return orderPackages(dependencies)
}

export interface ExtensionLifecycleBoundary {
  tables: Table[]
  assertBefore(transaction: Transaction, packages: readonly ExtensionPackage[]): Promise<void>
  assertMigrationAuthority?(): Promise<void>
  recordAfter(operationIds: number[], transaction: Transaction): Promise<void>
}

export function extensionLifecycleTables(...additional: Table[]): Table[] {
  return [db.projects, db.worlds, db.works, db.extensionPackages, db.extensionProfiles,
    db.extensionRecords, db.extensionContracts, db.extensionOperations, ...additional]
}

export async function enablePackage(pkg: ExtensionPackage, scope: ExtensionScope, boundary?: ExtensionLifecycleBoundary, locale: LangCode = getLang()): Promise<void> {
  await prepareProjectCopyLocale(locale)
  scope = scopeOf(scope)
  const dependencies = await resolveExtensionEnablement(pkg, scope, locale)
  await db.transaction('rw', extensionLifecycleTables(...(boundary?.tables ?? [])), async transaction => {
    await assertExtensionScope(scope)
    if (boundary) await boundary.assertBefore(transaction, dependencies)
    const existing = await activePackages(scope)
    const desired = new Map(existing.map(row => [row.pkg.pluginId, row.pkg]))
    for (const next of dependencies) {
      const current = desired.get(next.pluginId)
      if (current && current.digest !== next.digest) throw ((sfErrorP04) => new SfProjectCopyError("/source_a88f67cb7ef68fe42f5331ec", `${sfErrorP04} 已启用其他版本，请使用升级`, {p0: sfErrorP04}))(`${(next.manifest.name)}`)
      desired.set(next.pluginId, next)
    }
    orderPackages([...desired.values()])
    const operations: number[] = []
    for (const next of dependencies) {
      const installed = await db.extensionPackages.get(next.id!)
      if (!installed || installed.digest !== next.digest) throw new SfProjectCopyError("/source_f6b3479db2764faaef84a49a", '插件安装状态已变化，请重试')
      let profile = await db.extensionProfiles.where('[projectId+ownerKey+pluginId]').equals([scope.projectId, scope.ownerKey, next.pluginId]).first()
      if (profile && profile.digest !== next.digest) throw ((sfErrorP03) => new SfProjectCopyError("/source_ce4573e6885b823ca17412b5", `${sfErrorP03} 已有数据版本，请使用升级`, {p0: sfErrorP03}))(`${(next.manifest.name)}`)
      const fresh = !profile
      profile = profile ?? { ...scope, pluginId: next.pluginId, version: next.version, digest: next.digest, generation: 1, revision: 0, enabled: false, updatedAt: Date.now() }
      profile.enabled = true; profile.revision++; profile.updatedAt = Date.now()
      profile.id = await db.extensionProfiles.put(profile)
      const contract = await db.extensionContracts.where('[profileId+digest]').equals([profile.id, next.digest]).first()
      if (!contract) await db.extensionContracts.add({ ...scope, profileId: profile.id, digest: next.digest, manifest: next.manifest, createdAt: Date.now() })
      if (fresh) for (const content of localizeReferenceManifest(next.manifest,projectCopyTranslator(locale)).content ?? []) { validateData(next.manifest.schemas[content.schemaId].schema,content.payload); await db.extensionRecords.add({ ...scope, profileId: profile.id, pluginId: next.pluginId, key: content.key, schemaId: content.schemaId, schemaVersion: next.manifest.schemas[content.schemaId].version, generation: 1, revision: 1, payload: content.payload, chapterId: null, historyEventId: null, updatedAt: Date.now() }) }
      const operation = await db.extensionOperations.add({ ...scope, profileId: profile.id, kind: 'enable', fromGeneration: profile.generation, toGeneration: profile.generation, fromDigest: next.digest, toDigest: next.digest, detail: `${next.version} · ${next.digest}`, createdAt: Date.now() })
      operations.push(operation)
    }
    if (boundary) await boundary.recordAfter(operations, transaction)
  })
}
export async function disablePackage(profile: ExtensionProfile, boundary?: ExtensionLifecycleBoundary): Promise<void> {
  const tables = boundary ? extensionLifecycleTables(...boundary.tables) : [db.extensionProfiles, db.extensionContracts, db.extensionOperations]
  await db.transaction('rw', tables, async transaction => {
    if (boundary) await boundary.assertBefore(transaction, [])
    const rows = (await db.extensionProfiles.where('projectId').equals(profile.projectId).toArray()).filter(row => row.enabled && row.ownerKey === profile.ownerKey)
    for (const row of rows) {
      if (row.id === profile.id) continue
      const contract = await db.extensionContracts.where('[profileId+digest]').equals([row.id!, row.digest]).first()
      if (contract?.manifest.dependencies[profile.pluginId]) throw ((sfErrorP02) => new SfProjectCopyError("/source_5480c7122d8795d3bc9f8ddc", `请先停用依赖此插件的 ${sfErrorP02}`, {p0: sfErrorP02}))(`${(row.pluginId)}`)
    }
    const current = await db.extensionProfiles.get(profile.id!)
    if (!current) return
    await db.extensionProfiles.update(current.id!, { enabled: false, revision: current.revision + 1, updatedAt: Date.now() })
    const operation = await db.extensionOperations.add({ ...scopeOf(current), profileId: current.id!, kind: 'disable', fromGeneration: current.generation, toGeneration: current.generation, fromDigest: current.digest, toDigest: current.digest, detail: getProjectCopy().text('/source_d9d76ce5ff281e94d1225c48'), createdAt: Date.now() })
    if (boundary) await boundary.recordAfter([operation], transaction)
  })
}
export async function uninstallPackage(pkg: ExtensionPackage, authority?: ExtensionPackageAuthority): Promise<void> {
  await db.transaction('rw', db.extensionProfiles, db.extensionPackages, async transaction => {
    await authority?.assertAuthority(transaction)
    const installed = await db.extensionPackages.get(pkg.id!)
    if (!installed) return
    if (installed.digest !== pkg.digest) throw new SfProjectCopyError('/source_efe4e55b2cc0b950e0817ef4', '安装状态已变化，请刷新后重试')
    const active = (await db.extensionProfiles.where('pluginId').equals(pkg.pluginId).toArray()).some(profile => profile.digest === pkg.digest && profile.enabled)
    if (active) throw new ExtensionPackageConflict(new ProjectCopyText('/source_9dc119ad689c35445cda02d5', '请先在所有作用域停用此版本；卸载会保留作品中的插件数据'))
    await db.extensionPackages.delete(pkg.id!)
    await authority?.assertAuthority()
  })
}
export function scopeOf(row: ExtensionScope): ExtensionScope {
  return { projectId: row.projectId, worldId: row.worldId, workId: row.workId, ownerKey: row.ownerKey }
}
export async function checkActiveProfile(profile: ExtensionProfile): Promise<ExtensionProfile> {
  const latest = await db.extensionProfiles.get(profile.id!)
  if (!latest || !latest.enabled || latest.digest !== profile.digest || latest.generation !== profile.generation || latest.revision !== profile.revision) throw new SfProjectCopyError("/source_11a93f94d4ce043da865882c", '插件配置已变化，请重新打开功能')
  await assertExtensionScope(latest)
  return latest
}

export function isCurrentSavedExtensionRecord(profile: ExtensionProfile, record: ExtensionRecord): boolean {
  return profile.id === record.profileId && profile.pluginId === record.pluginId
    && profile.generation === record.generation && matchesExtensionScope(profile, record)
}

export function formatSavedExtensionRecord(record: ExtensionRecord): string {
  return JSON.stringify(record.payload, null, 2)
}

export async function listExtensionRecords(profile: ExtensionProfile, schemaId?: string): Promise<ExtensionRecord[]> {
  await checkActiveProfile(profile)
  return (await db.extensionRecords.where('profileId').equals(profile.id!).toArray()).filter(row => row.generation === profile.generation && (!schemaId || row.schemaId === schemaId))
}
export async function putExtensionRecord(profile: ExtensionProfile, manifest: ExtensionManifest, input: { key: string; schemaId: string; payload: unknown; expectedRevision: number | null; chapterId?: number | null; historyEventId?: number | null }): Promise<ExtensionRecord> {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(input.key)) throw new SfProjectCopyError("/source_484c4832ab55659014f4005c", '记录键无效')
  const schema = manifest.schemas[input.schemaId]
  if (!schema) throw new SfProjectCopyError("/source_ec37429b23794b3915b38ccd", '记录 schema 未声明')
  validateData(schema.schema, input.payload)
  const payload = structuredClone(input.payload)
  return db.transaction('rw', [db.projects, db.worlds, db.works, db.extensionProfiles, db.extensionRecords, db.chapters, db.historicalTimelineEvents], async () => {
    await checkActiveProfile(profile)
    if (input.chapterId != null) {
      const chapter = await db.chapters.get(input.chapterId)
      if (!chapter || chapter.projectId !== profile.projectId || (chapter as unknown as { workId: number }).workId !== profile.workId || profile.worldId) throw new SfProjectCopyError("/source_e331bded3b9434561eaf03c1", '章节引用不属于插件作品')
    }
    if (input.historyEventId != null) {
      const event = await db.historicalTimelineEvents.get(input.historyEventId)
      if (!event || event.projectId !== profile.projectId || (event as unknown as { worldId: number }).worldId !== profile.worldId || profile.workId) throw new SfProjectCopyError("/source_2dede3defae3a0688108db5f", '历史引用不属于插件世界')
    }
    const old = await db.extensionRecords.where('[profileId+generation+key]').equals([profile.id!, profile.generation, input.key]).first()
    if ((old?.revision ?? null) !== input.expectedRevision) throw new SfProjectCopyError("/source_68804625933f1c510449a638", '记录已被修改，请刷新后重试')
    const row: ExtensionRecord = { ...scopeOf(profile), id: old?.id, profileId: profile.id!, pluginId: profile.pluginId, key: input.key, schemaId: input.schemaId, schemaVersion: schema.version, generation: profile.generation, revision: (old?.revision ?? 0) + 1, payload, chapterId: input.chapterId ?? null, historyEventId: input.historyEventId ?? null, updatedAt: Date.now() }
    row.id = await db.extensionRecords.put(row)
    return row
  })
}
export async function removeExtensionRecord(profile: ExtensionProfile, key: string, expectedRevision: number): Promise<void> {
  await db.transaction('rw', [db.projects, db.worlds, db.works, db.extensionProfiles, db.extensionRecords], async () => {
    await checkActiveProfile(profile)
    const old = await db.extensionRecords.where('[profileId+generation+key]').equals([profile.id!, profile.generation, key]).first()
    if (!old || old.revision !== expectedRevision) throw new SfProjectCopyError("/source_592e3c0da9942d17de1691df", '记录已变化，请刷新后重试')
    await db.extensionRecords.delete(old.id!)
  })
}
export async function upgradePackage(
  profile: ExtensionProfile, pkg: ExtensionPackage, definition: ExtensionDefinition, boundary?: ExtensionLifecycleBoundary,
): Promise<void> {
  const locale = getLang()
  if (profile.enabled) throw new SfProjectCopyError("/source_1823813a3b942a5124889725", '升级前请先停用插件及依赖它的插件')
  if (profile.pluginId !== pkg.pluginId || (profile.worldId ? 'world' : 'work') !== pkg.manifest.owner) throw new SfProjectCopyError("/source_2c338ad6a7e8b590e1947867", '升级包身份或 owner 不一致')
  await prepareProjectCopyLocale(locale)
  await verifyInstalledPackage(pkg)
  const priorContracts = await db.extensionContracts.where('profileId').equals(profile.id!).toArray()
  for (const [id, schema] of Object.entries(pkg.manifest.schemas)) {
    for (const prior of priorContracts) {
      const old = prior.manifest.schemas[id]
      if (old?.version === schema.version && JSON.stringify(old.schema) !== JSON.stringify(schema.schema)) throw new SfProjectCopyError("/source_a02483150fb59d43dabf346f", '相同 schema 版本不能改变定义，请增加 schema 版本')
      if (old && old.version > schema.version) throw new SfProjectCopyError("/source_79d11e579bcf48d5966f14e2", '不支持倒退 schema 版本；旧数据代仍保留')
    }
  }
  const rows = (await db.extensionRecords.where('profileId').equals(profile.id!).toArray()).filter(row => row.generation === profile.generation)
  if (boundary?.assertMigrationAuthority) await boundary.assertMigrationAuthority()
  const nextRows: ExtensionRecord[] = rows.map(row => {
    const schema = pkg.manifest.schemas[row.schemaId]
    if (!schema) throw ((sfErrorP0) => new SfProjectCopyError("/source_9a38af5889b55dbc203ab233", `升级不允许丢弃 schema ${sfErrorP0}`, {p0: sfErrorP0}))(`${(row.schemaId)}`)
    const payload = schema.version === row.schemaVersion ? row.payload : definition.migrate?.(structuredClone(row), schema.version)
    validateData(schema.schema, payload)
    return { ...row, id: undefined, payload: structuredClone(payload), schemaVersion: schema.version, generation: profile.generation + 1, revision: 1, updatedAt: Date.now() }
  })
  for (const content of localizeReferenceManifest(pkg.manifest,projectCopyTranslator(locale)).content ?? []) {
    if (!rows.some(row => row.key === content.key)) { validateData(pkg.manifest.schemas[content.schemaId].schema,content.payload); nextRows.push({ ...scopeOf(profile), profileId: profile.id!, pluginId: profile.pluginId, key: content.key, schemaId: content.schemaId, schemaVersion: pkg.manifest.schemas[content.schemaId].version, generation: profile.generation + 1, revision: 1, payload: structuredClone(content.payload), chapterId: null, historyEventId: null, updatedAt: Date.now() }) }
  }
  await db.transaction('rw', extensionLifecycleTables(...(boundary?.tables ?? [])), async transaction => {
    await assertExtensionScope(profile)
    if (boundary) await boundary.assertBefore(transaction, [pkg])
    const installed = await db.extensionPackages.get(pkg.id!)
    if (!installed || installed.digest !== pkg.digest) throw new SfProjectCopyError("/source_c93f0cb82e00a3dfdf46bc48", '升级包已被卸载，请重新安装')
    const current = await db.extensionProfiles.get(profile.id!)
    if (!current || current.enabled || current.revision !== profile.revision) throw new SfProjectCopyError("/source_088731d3044960b95554710e", '插件配置已变化，升级取消')
    const fresh = (await db.extensionRecords.where('profileId').equals(profile.id!).toArray()).filter(row => row.generation === profile.generation)
    if (JSON.stringify(fresh) !== JSON.stringify(rows)) throw new SfProjectCopyError("/source_e2a4b477e0382c0bc7cec145", '升级期间数据已变化，原数据保留')
    await db.extensionRecords.bulkAdd(nextRows)
    const contract = await db.extensionContracts.where('[profileId+digest]').equals([profile.id!, pkg.digest]).first()
    if (!contract) await db.extensionContracts.add({ ...scopeOf(profile), profileId: profile.id!, digest: pkg.digest, manifest: pkg.manifest, createdAt: Date.now() })
    await db.extensionProfiles.update(profile.id!, { version: pkg.version, digest: pkg.digest, generation: profile.generation + 1, revision: profile.revision + 1, updatedAt: Date.now() })
    const operation = await db.extensionOperations.add({ ...scopeOf(profile), profileId: profile.id!, kind: 'migrate', fromGeneration: profile.generation, toGeneration: profile.generation + 1, fromDigest: profile.digest, toDigest: pkg.digest, detail: getProjectCopy().text('/source_08c4deb8f27a78accdecf2ac', { p0: `${(profile.version)}`, p1: `${(pkg.version)}` }), createdAt: Date.now() })
    if (boundary) await boundary.recordAfter([operation], transaction)
  })
}

export async function readExtensionGenerationContract(profileId: number, generation: number) {
  const operations = await db.extensionOperations.where('profileId').equals(profileId).toArray()
  const receipt = operations.find(row => row.toGeneration === generation && ['enable', 'migrate', 'restore-generation'].includes(row.kind))
  return receipt && db.extensionContracts.where('[profileId+digest]').equals([profileId, receipt.toDigest]).first()
}

/** Restore by copying into a fresh generation, retaining all newer edits for later recovery. */
export async function restoreGeneration(profile: ExtensionProfile, generation: number, boundary?: ExtensionLifecycleBoundary): Promise<void> {
  if (profile.enabled || !Number.isInteger(generation) || generation < 1 || generation >= profile.generation) throw new SfProjectCopyError("/source_993fafe302ff6cee17453c30", '请先停用插件，选择较早的数据代')
  await db.transaction('rw', extensionLifecycleTables(...(boundary?.tables ?? [])), async transaction => {
    await assertExtensionScope(profile)
    if (boundary) await boundary.assertBefore(transaction, [])
    const current = await db.extensionProfiles.get(profile.id!)
    if (!current || current.enabled || current.revision !== profile.revision) throw new SfProjectCopyError("/source_23bce58b966f69b64b9c049d", '配置已变化，恢复取消')
    const contract = await readExtensionGenerationContract(profile.id!, generation)
    if (!contract) throw new SfProjectCopyError("/source_5c4ac6e47db7a922441a8052", '缺少该数据代的版本契约，无法自动恢复')
    const rows = (await db.extensionRecords.where('profileId').equals(profile.id!).toArray()).filter(row => row.generation === generation)
    for (const row of rows) {
      const schema = contract.manifest.schemas[row.schemaId]
      if (!schema || schema.version !== row.schemaVersion) throw new SfProjectCopyError("/source_8f00c18ce1862b5386c3139c", '旧数据与契约不匹配')
      validateData(schema.schema, row.payload)
    }
    const nextGeneration = current.generation + 1
    await db.extensionRecords.bulkAdd(rows.map(row => ({ ...row, id: undefined, generation: nextGeneration, revision: 1, updatedAt: Date.now() })))
    await db.extensionProfiles.update(profile.id!, { digest: contract.digest, version: contract.manifest.version, generation: nextGeneration, revision: current.revision + 1, updatedAt: Date.now() })
    const operation = await db.extensionOperations.add({ ...scopeOf(current), profileId: profile.id!, kind: 'restore-generation', fromGeneration: current.generation, toGeneration: nextGeneration, fromDigest: current.digest, toDigest: contract.digest, detail: getProjectCopy().text('/source_26b7ff31e0174023c0da458b', { p0: `${(generation)}` }), createdAt: Date.now() })
    if (boundary) await boundary.recordAfter([operation], transaction)
  })
}
