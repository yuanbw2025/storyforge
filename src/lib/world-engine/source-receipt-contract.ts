import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** Pure registered row checks. Full wire verification is asynchronous and
 * runs outside the import/export transaction via the registered portable kind. */
export const WORLD_SOURCE_WIRE_MAX_BYTES = 32 * 1024 * 1024
const HASH = /^[a-f0-9]{64}$/
const COMMON = ['receiptVersion', 'wireJson', 'packageDigest', 'declarationHash', 'releaseUid', 'importedAt']
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_ee779b2111896ccba36d4fe0", `[world-source-receipt] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function integer(value: unknown, minimum: number): boolean {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum
}
export function assertWorldSourceReceiptBindingV1(value: unknown): void {
  if (!record(value) || Object.keys(value).length !== 2 || value.version !== 1
    || typeof value.declarationHash !== 'string' || !HASH.test(value.declarationHash)
    || !Object.prototype.hasOwnProperty.call(value, 'version') || !Object.prototype.hasOwnProperty.call(value, 'declarationHash')) fail(new SfProjectCopyText("/source_d9f096b2239724ba5853e601",'编辑来源绑定无效'))
}
export function assertWorldSourceReceiptRowV1(value: unknown, coordinate: 'local' | 'portable' = 'portable'): void {
  if (!record(value)) fail(new SfProjectCopyText("/source_9f742c6d80b582619fac1ee0",'回执必须为对象'))
  const local = coordinate === 'local'
  const keys = [...COMMON, ...(local ? ['id', 'projectId', 'worldId', 'worldReleaseId']
    : ['_exportId', '_worldExportId', '_worldOwnerExportId', '_worldReleaseExportId'])]
  const unknown = Object.keys(value).filter(key => !keys.includes(key))
  const missing = COMMON.filter(key => !Object.prototype.hasOwnProperty.call(value, key))
  if (unknown.length || missing.length) fail(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_a4184e44d70f3f4d30a20fae",`回执字段不完整或含未知字段；未知=${sfDetailP0}；缺失=${sfDetailP1}`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(unknown.join(',')),sfCopyParameter(missing.join(','))))
  if (value.receiptVersion !== 1) fail(new SfProjectCopyText("/source_7f61bc79e92704a3dd97563f",'回执版本不支持'))
  if (typeof value.wireJson !== 'string' || !value.wireJson.length
    || new TextEncoder().encode(value.wireJson).byteLength > WORLD_SOURCE_WIRE_MAX_BYTES) fail(new SfProjectCopyText("/source_c996055e966bb145af2c2f67",'原 wire 缺失或超出包预算'))
  for (const key of ['packageDigest', 'declarationHash']) {
    if (typeof value[key] !== 'string' || !HASH.test(value[key])) fail(((sfDetailP02)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP02} 无效`,{p0:sfDetailP02}))(sfCopyParameter(key)))
  }
  if (typeof value.releaseUid !== 'string' || !value.releaseUid.length || value.releaseUid.length > 512) fail(new SfProjectCopyText("/source_79d1bf1090acab60da8b2b70",'R 身份无效'))
  if (typeof value.importedAt !== 'number' || !Number.isFinite(value.importedAt) || value.importedAt <= 0) fail(new SfProjectCopyText("/source_7c69958b71f5ca1da7c5d0c9",'捕获时间无效'))
  if (local) {
    if (!integer(value.projectId, 1) || !integer(value.worldId, 1)
      || (value.id !== undefined && !integer(value.id, 1))
      || (value.worldReleaseId !== null && !integer(value.worldReleaseId, 1))) fail(new SfProjectCopyText("/source_966e333405e4a8d9f72173c0",'本机 owner/locator 无效'))
  } else if (!integer(value._exportId, 0) || !integer(value._worldExportId, 0)
    || value._worldOwnerExportId !== value._worldExportId
    || (value._worldReleaseExportId != null && !integer(value._worldReleaseExportId, 0))) fail(new SfProjectCopyText("/source_4a074267d60376c8db2599f1",'便携 owner/locator 无效'))
}
