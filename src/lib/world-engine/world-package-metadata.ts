import { appendIssue } from '../../i18n/validation-issues'
import { ProjectCopyText as IssueText } from '../../i18n/project-copy-value'
import { WORLD_PACKAGE_USES, type CommunityWorldLicense, type WorldPackageManifest } from '../types/world-sharing'

const LICENSES = new Set<CommunityWorldLicense>([
  'CC-BY-4.0',
  'CC-BY-SA-4.0',
  'CC-BY-NC-4.0',
  'ALL-RIGHTS-RESERVED',
])
const WORLD_PACKAGE_MANIFEST_KEYS = new Set([
  'packageId', 'sourceWorldCode', 'sourceWorldVersion', 'name', 'description',
  'authorName', 'attribution', 'license', 'allowedUses', 'contentWarnings',
  'publishedAt', 'releaseHash',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** v3/v4/v5 share this exact metadata contract; transport changes do not
 * change the declaration. Creation and inspection must use the same gate. */
export function inspectWorldPackageMetadata(rawManifest: unknown, packageVersion: unknown): { manifest: WorldPackageManifest | null; errors: string[] } {
  const errors: string[] = []
  if (![3, 4, 5].includes(packageVersion as number)) appendIssue(errors, new IssueText("/source_9c419399d04c7a0590fd0c96", '不支持的世界分享包元数据版本。'))
  if (!isRecord(rawManifest)) return { manifest: null, errors: appendIssue(errors, new IssueText("/source_a0262d0e6ce8c71395032f2d", '分享包缺少发布信息。')) }
  const allowedUses = rawManifest.allowedUses
  const allowedUseKeys = isRecord(allowedUses) ? Object.keys(allowedUses) : []
  const validUses = isRecord(allowedUses)
    && allowedUseKeys.length === WORLD_PACKAGE_USES.length
    && WORLD_PACKAGE_USES.every(key => typeof allowedUses[key] === 'boolean')
    && Object.values(allowedUses).some(value => value === true)
  const unknownKeys = Object.keys(rawManifest).filter(key => !WORLD_PACKAGE_MANIFEST_KEYS.has(key))
  if (unknownKeys.length > 0) appendIssue(errors, ((p0) => new IssueText("/source_8b085f38bc4e56bd3527bafc", `世界发布信息包含未知字段：${p0}。`, { p0: p0 }))(String(unknownKeys.join('、'))))
  if (typeof rawManifest.packageId !== 'string' || typeof rawManifest.sourceWorldCode !== 'string' || typeof rawManifest.name !== 'string' || !rawManifest.name.trim()) appendIssue(errors, new IssueText("/source_c116551932a4244e910e9de0", '发布信息缺少世界编号或名称。'))
  if (typeof rawManifest.sourceWorldVersion !== 'number' || !Number.isInteger(rawManifest.sourceWorldVersion) || rawManifest.sourceWorldVersion < 1) appendIssue(errors, new IssueText("/source_c90ca797d08d5c9178b49fbf", '世界版本无效。'))
  if (rawManifest.packageId !== `${String(rawManifest.sourceWorldCode)}@v${String(rawManifest.sourceWorldVersion)}`) appendIssue(errors, new IssueText("/source_fa3125a97cf6dfdecb129bd8", '世界分享包编号与来源版本不一致。'))
  if (typeof rawManifest.description !== 'string' || rawManifest.description.length > 2_000) appendIssue(errors, new IssueText("/source_0284f3fe4c44d532ac3aa897", '世界分享说明无效，最多 2000 字。'))
  if (typeof rawManifest.authorName !== 'string' || !rawManifest.authorName.trim()) appendIssue(errors, new IssueText("/source_d53a551cef7d71997744af32", '分享包缺少作者署名。'))
  if (typeof rawManifest.attribution !== 'string' || !rawManifest.attribution.trim() || rawManifest.attribution.length > 500) appendIssue(errors, new IssueText("/source_339cb45cc0cf2a830f3603e8", '世界分享包署名说明无效，最多 500 字。'))
  if (!LICENSES.has(rawManifest.license as CommunityWorldLicense)) appendIssue(errors, new IssueText("/source_4e38d8e9735edb250abac2e1", '分享包许可无效。'))
  if (!validUses) appendIssue(errors, new IssueText("/source_8ceb8d6a4a9d20263b25a341", '分享包没有与当前产品目录完全一致的二创用途声明。'))
  if (!Array.isArray(rawManifest.contentWarnings) || rawManifest.contentWarnings.length > 12 || rawManifest.contentWarnings.some(value => typeof value !== 'string' || value.length > 200)) appendIssue(errors, new IssueText("/source_915a640013c107b7f453e7f0", '内容警告格式无效，最多 12 条，每条最多 200 字。'))
  if (typeof rawManifest.publishedAt !== 'number' || !Number.isFinite(rawManifest.publishedAt) || rawManifest.publishedAt <= 0) appendIssue(errors, new IssueText("/source_aa10f41d4812b9107a059f41", '世界发布时间无效。'))
  if (typeof rawManifest.releaseHash !== 'string' || !/^[a-f0-9]{64}$/.test(rawManifest.releaseHash)) appendIssue(errors, new IssueText("/source_9a4de3c23a20b4e11dcfb595", '分享包缺少有效发布哈希。'))
  return { manifest: errors.length ? null : rawManifest as unknown as WorldPackageManifest, errors }
}
