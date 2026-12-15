import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { PROJECT_TABLES } from '../registry/project-tables'
import { parseManifest } from './package'
import { isObject, validateData } from './schema'

/** Pure-data validation only: restoring an archive never imports plugin code. */
export function validateExtensionBackup(backup: Record<string, unknown>): void {
  const tables = PROJECT_TABLES.filter(spec => spec.exportable && spec.name.startsWith('extension')).map(spec => spec.name)
  const rows = Object.fromEntries(tables.map(name => {
    const data = backup[name]
    if (!Array.isArray(data) || data.some(row => !isObject(row))) throw ((sfErrorP0) => new SfProjectCopyError("/source_0dc6103d68518b6f8055d7d8", `插件备份 ${sfErrorP0} 无效`, {p0: sfErrorP0}))(`${(name)}`)
    return [name, data as Record<string, unknown>[]]
  })) as Record<string, Record<string, unknown>[]>
  const profiles = new Map(rows.extensionProfiles.map(profile => [profile._exportId, profile]))
  if (profiles.size !== rows.extensionProfiles.length) throw new SfProjectCopyError("/source_029e77b3c554f027a0928f0c", '插件配置身份重复')
  const contracts = new Map<string, ReturnType<typeof parseManifest>>()
  function sameOwner(row: Record<string, unknown>, profile: Record<string, unknown>) {
    if (row._worldExportId !== profile._worldExportId || row._workExportId !== profile._workExportId || row.ownerKey !== profile.ownerKey) throw new SfProjectCopyError("/source_15addc6b3761470b9cbdfaf6", '插件记录跨作用域')
  }
  for (const row of rows.extensionContracts) {
    const profile = profiles.get(row._profileExportId)
    if (!profile) throw new SfProjectCopyError("/source_0d54da1e63a4e43fa479a98d", '插件契约缺少配置')
    sameOwner(row, profile)
    if (!Number.isFinite(row.createdAt) || Number(row.createdAt) < 0) throw new SfProjectCopyError("/source_318046966501e24aa1d5b626", '插件契约时间无效')
    const manifest = parseManifest(row.manifest)
    if (manifest.id !== profile.pluginId || typeof row.digest !== 'string' || !/^[a-f0-9]{64}$/.test(row.digest)) throw new SfProjectCopyError("/source_66f73c5cd16f1b7b7265ccb7", '插件契约身份不一致')
    const key = `${row._profileExportId}/${row.digest}`
    if (contracts.has(key)) throw new SfProjectCopyError("/source_bbc68d5dbd2d4ced5ec37ea1", '插件契约重复')
    contracts.set(key, manifest)
  }
  for (const profile of profiles.values()) {
    if (!Number.isInteger(profile._exportId) || typeof profile.enabled !== 'boolean' || !Number.isInteger(profile.generation) || Number(profile.generation) < 1 || !Number.isInteger(profile.revision) || Number(profile.revision) < 1) throw new SfProjectCopyError("/source_177c8e03aa0b390abccd0559", '插件配置状态无效')
    if (!Number.isFinite(profile.updatedAt) || Number(profile.updatedAt) < 0 || typeof profile.ownerKey !== 'string') throw new SfProjectCopyError("/source_338e29c9d4d5156f097d063c", '插件配置元数据无效')
    const manifest = contracts.get(`${profile._exportId}/${profile.digest}`)
    if (!manifest || manifest.version !== profile.version || (manifest.owner === 'world' ? profile._worldExportId == null || profile._workExportId != null : profile._workExportId == null || profile._worldExportId != null)) throw new SfProjectCopyError("/source_2517ed8d5f0ce3ce9a5f273f", '插件配置缺少匹配版本契约或 owner')
  }
  const identities = new Set<string>()
  for (const row of rows.extensionRecords) {
    const profile = profiles.get(row._profileExportId)
    if (!profile) throw new SfProjectCopyError("/source_9cc91cd99914bd7a660df299", '插件记录缺少配置')
    sameOwner(row, profile)
    if (row.pluginId !== profile.pluginId || typeof row.key !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(row.key) || !Number.isInteger(row.revision) || Number(row.revision) < 1 || !Number.isInteger(row.generation) || Number(row.generation) < 1 || Number(row.generation) > Number(profile.generation)) throw new SfProjectCopyError("/source_d2e2e266a0380504904b8925", '插件记录身份、版本或数据代无效')
    if (!Number.isFinite(row.updatedAt) || Number(row.updatedAt) < 0) throw new SfProjectCopyError("/source_2144b78a0e767ef235669d11", '插件记录时间无效')
    const key = `${row._profileExportId}/${row.generation}/${row.key}`
    if (identities.has(key)) throw new SfProjectCopyError("/source_1a1db1ae7b59091bf010da4b", '插件记录身份重复')
    identities.add(key)
    const schemas = [...contracts.entries()].filter(([key]) => key.startsWith(`${row._profileExportId}/`)).map(([, manifest]) => manifest.schemas[String(row.schemaId)]).filter(schema => schema?.version === row.schemaVersion)
    if (!schemas.length) throw new SfProjectCopyError("/source_4325ef217114c726a083ae80", '插件数据缺少声明的 schema 版本')
    // Schema semantics for a given namespace/schema/version cannot drift between package versions.
    if (schemas.some(schema => JSON.stringify(schema.schema) !== JSON.stringify(schemas[0].schema))) throw new SfProjectCopyError("/source_c46d693aeb4cb2b1eeb404de", '同一 schema 版本定义冲突')
    validateData(schemas[0].schema, row.payload)
    if (row._chapterExportId != null && profile._workExportId == null) throw new SfProjectCopyError("/source_4b48df9cc3d1aced629445cd", '世界插件不能携带作品章节引用')
    if (row._historyEventExportId != null && profile._worldExportId == null) throw new SfProjectCopyError("/source_15e511f4328e1fd0ae6adad3", '作品插件不能携带世界历史引用')
  }
  for (const row of rows.extensionOperations) {
    const profile = profiles.get(row._profileExportId)
    if (!profile || !['enable','disable','migrate','restore-generation'].includes(String(row.kind))) throw new SfProjectCopyError("/source_879af093b5ff752e1eb08bea", '插件操作回执无效')
    sameOwner(row, profile)
    if (!Number.isFinite(row.createdAt) || Number(row.createdAt) < 0 || typeof row.detail !== 'string' || row.detail.length > 8000) throw new SfProjectCopyError("/source_98d44aa0d61f61eec067c217", '插件操作回执元数据无效')
    for (const field of ['fromGeneration', 'toGeneration']) if (!Number.isInteger(row[field]) || Number(row[field]) < 1 || Number(row[field]) > Number(profile.generation)) throw new SfProjectCopyError("/source_e5d9b5fc8101fb4fda6fa488", '插件回执数据代无效')
    for (const field of ['fromDigest', 'toDigest']) if (typeof row[field] !== 'string' || !contracts.has(`${row._profileExportId}/${row[field]}`)) throw new SfProjectCopyError("/source_cb4f4ab61b653937e5eed1bf", '插件回执版本契约缺失')
  }
}
