import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { BACKUP_REFERENCE_REVIEW_TITLE, CURRENT_BACKUP_VERSION, referenceReviewScopeMatchesV1 } from './backup-trust'
import { parseLegacyIdArray } from '../utils/legacy-id-array'
/**
 * 注册表派生的项目导出引擎(AUDIT-1)
 *
 * 取代 json-export.ts 中 580 行手写枚举:遍历 PROJECT_TABLES 中 exportable 的表,
 * 按其元数据(worldScoped / tree / exportRemap / exportIdField / exportRefRemap)自动
 * 把库内记录转成可移植的 ProjectExportData——加新表只需在注册表登记一行,自动进出导出。
 *
 * 输出只遵循当前便携备份契约；不存在历史格式分支。
 */
import Dexie from 'dexie'
import { prepareProductBuildRootBudgetEvidenceExportV1 } from '../product-production/root-budget-evidence-portability'
import { db } from '../db/schema'
import { PROJECT_TABLES, REGISTRY_BY_NAME } from '../registry/project-tables'
import { parseWorldPortals, remapWorldPortalTargets } from '../utils/world-portals'
import type { TableSpec } from '../registry/types'
import type { ProjectExportData } from './json-export'
import { redactAuthoringSecrets } from '../node-authoring/contracts'
import { resolveWorkspaceOwnership } from '../workspace/ownership'
import { excludePrivateReferenceExecutionFromBackupV1, portableizeAgentRunLedgerExportV1 } from '../agent/run/ledger-portability'
import { assertAgentRunArtifactRecordIntegrityV1 } from '../memory/artifact-record'
import { readVerifiedMediaBlobObjectData } from '../product-production/media-blob-store'
import { remapNarrativeDomainFieldV1 } from '../narrative-domain/references'
import { assertNarrativeDomainReferenceRowsV1 } from '../narrative-domain/integrity'
import { assertNarrativeLineageRowsV1 } from '../world-engine/narrative-lineage-lifecycle'
import { mapNarrativeDomainReferencesV1 } from '../narrative-domain/codec'
import { narrativeDomainReferenceTargetV1 } from '../narrative-domain/references'
import { canonicalNarrativeJsonV1, compareUnicodeCodePointsV1 } from '../narrative-domain/json'
import { narrativeSemanticExportReferencesV1 } from '../narrative-domain/semantic-export-references'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'

/** 当前完整便携备份契约。 */
export const CURRENT_EXPORT_VERSION = CURRENT_BACKUP_VERSION

export interface StrictProjectExportSnapshot {
  data: ProjectExportData
  exportIds: ReadonlyMap<string, ReadonlyMap<number, number>>
}

/** The release compiler supplies an already captured semantic scope. Reuse
 * the backup encoder without reading or materializing product/media tables.
 * Unlike a best-effort backup, an explicit release selection may not silently
 * drop a row or turn a live reference into a tombstone. */
export function deriveRegisteredSemanticRowsV1(input: {
  rows: ReadonlyMap<string, readonly Record<string, unknown>[]>
  worldId: number
  workId: number
}): { records: Record<string, Record<string, unknown>[]>; exportIds: Map<string, Map<number, number>> } {
  assertNarrativeDomainReferenceRowsV1(new Map([
    ...input.rows,
    ['worlds', [{ id: input.worldId }]],
    ['works', [{ id: input.workId, worldId: input.worldId }]],
  ]), 'local')
  const idMaps = new Map<string, Map<number, number>>([
    ['worlds', new Map([[input.worldId, 0]])], ['works', new Map([[input.workId, 0]])],
  ])
  const ordered = new Map<string, Record<string, unknown>[]>()
  for (const [table, rows] of input.rows) {
    const spec = REGISTRY_BY_NAME.get(table)
    if (!spec?.worldSemantic || !spec.resourceIdentity || !spec.exportable) throw ((sfErrorP040) => new SfProjectCopyError("/source_10f594ebedee1cfbc67aca5a", `[semanticExport] ${sfErrorP040} 未登记为可发布语义`, {p0: sfErrorP040}))(`${(table)}`)
    const identity = spec.resourceIdentity
    const seen = new Set<string>(), ids = new Map<number, number>()
    for (const row of rows) {
      const uid = row[identity.field]
      if (!isPortableResourceUidV1(uid, identity.resourceKind) || seen.has(uid.toLowerCase())
        || !Number.isSafeInteger(row.id) || (row.id as number) <= 0) throw ((sfErrorP039) => new SfProjectCopyError("/source_1a38eb88a0d43a109759fc03", `[semanticExport] ${sfErrorP039} 稳定身份缺失或重复`, {p0: sfErrorP039}))(`${(table)}`)
      seen.add(uid.toLowerCase())
    }
    const sorted = [...rows].sort((a, b) => compareUnicodeCodePointsV1(String(a[identity.field]), String(b[identity.field])))
    sorted.forEach((row, index) => {
      if (ids.has(row.id as number)) throw ((sfErrorP038) => new SfProjectCopyError("/source_a56ea2e24d14ca3c79770e79", `[semanticExport] ${sfErrorP038} 本地坐标重复`, {p0: sfErrorP038}))(`${(table)}`)
      ids.set(row.id as number, index)
    })
    ordered.set(table, sorted); idMaps.set(table, ids)
  }
  const records: Record<string, Record<string, unknown>[]> = {}
  const exactArray = (value: unknown, label: string): unknown[] => {
    if (value === undefined || value === null || value === '') return []
    if (typeof value === 'string') {
      try { value = JSON.parse(value) } catch { throw ((sfErrorP037) => new SfProjectCopyError("/source_b09cd9957b3bcd8465f19fb6", `[semanticExport] ${sfErrorP037} 不是合法数组`, {p0: sfErrorP037}))(`${(label)}`) }
    }
    if (!Array.isArray(value)) throw ((sfErrorP036) => new SfProjectCopyError("/source_b09cd9957b3bcd8465f19fb6", `[semanticExport] ${sfErrorP036} 不是合法数组`, {p0: sfErrorP036}))(`${(label)}`)
    return value
  }
  const cleanOptionalFields = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(cleanOptionalFields)
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, cleanOptionalFields(item)]))
    }
    return value
  }
  for (const [table, rows] of ordered) {
    const registered = REGISTRY_BY_NAME.get(table)!
    const spec = { ...registered, ...narrativeSemanticExportReferencesV1(registered) }
    records[table] = rows.map((row, index) => {
      for (const ref of spec.exportRemap ?? []) {
        const id = row[ref.field]
        if (id == null && (ref.onUnmapped === 'require' || ref.onUnmapped === 'drop')) throw ((sfErrorP035, sfErrorP122) => new SfProjectCopyError("/source_d1d3b149a5bc3c32903396a0", `[semanticExport] ${sfErrorP035}.${sfErrorP122} 必填引用缺失`, {p0: sfErrorP035, p1: sfErrorP122}))(`${(table)}`, `${(ref.field)}`)
        if (id != null && !idMaps.get(ref.selfTree ? table : ref.remapVia)?.has(id as number)) {
          throw ((sfErrorP034, sfErrorP121) => new SfProjectCopyError("/source_d8fa1732d126f844a2417c07", `[semanticExport] ${sfErrorP034}.${sfErrorP121} 引用不在封存范围内`, {p0: sfErrorP034, p1: sfErrorP121}))(`${(table)}`, `${(ref.field)}`)
        }
      }
      for (const ref of spec.exportRefRemap ?? []) {
        if (ref.kind === 'narrative-source-refs-v1') {
          if (row[ref.field] !== undefined) mapNarrativeDomainReferencesV1(ref.field, row[ref.field], source => {
            const target = narrativeDomainReferenceTargetV1(source)
            if (target.id !== null && !idMaps.get(target.table)?.has(target.id)) throw ((sfErrorP033, sfErrorP120) => new SfProjectCopyError("/source_b9ae5d8b2c261a23e5b0eadb", `[semanticExport] ${sfErrorP033}.${sfErrorP120} 证据或依赖未选入`, {p0: sfErrorP033, p1: sfErrorP120}))(`${(table)}`, `${(ref.field)}`)
            return source
          })
          continue
        }
        const requireTarget = (id: unknown) => {
          if (!Number.isSafeInteger(id) || !idMaps.get(ref.remapVia)?.has(id as number)) throw ((sfErrorP032, sfErrorP119) => new SfProjectCopyError("/source_ef857cf0b51612435ad6dab3", `[semanticExport] ${sfErrorP032}.${sfErrorP119} 嵌套引用未选入`, {p0: sfErrorP032, p1: sfErrorP119}))(`${(table)}`, `${(ref.field)}`)
        }
        const items = exactArray(row[ref.field], `${table}.${ref.field}`)
        if (ref.kind === 'id-array') items.forEach(requireTarget)
        else if (ref.kind === 'scene-character-ids') for (const scene of items) {
          if (!scene || typeof scene !== 'object' || Array.isArray(scene)) throw ((sfErrorP031, sfErrorP118) => new SfProjectCopyError("/source_7853771e6438d2bc033fb91a", `[semanticExport] ${sfErrorP031}.${sfErrorP118} 场景无效`, {p0: sfErrorP031, p1: sfErrorP118}))(`${(table)}`, `${(ref.field)}`)
          exactArray((scene as Record<string, unknown>).characterIds, `${table}.${ref.field}.characterIds`).forEach(requireTarget)
        }
        else if (ref.kind === 'portals') {
          const portals = parseWorldPortals(row[ref.field] as string | undefined)
          if (items.length !== portals.length) throw ((sfErrorP030, sfErrorP117) => new SfProjectCopyError("/source_6218830fa43f66bbdacb7832", `[semanticExport] ${sfErrorP030}.${sfErrorP117} 通道无效`, {p0: sfErrorP030, p1: sfErrorP117}))(`${(table)}`, `${(ref.field)}`)
          portals.forEach(portal => requireTarget(portal.targetWorldId))
        } else if (row[ref.field] !== undefined) throw ((sfErrorP029, sfErrorP116) => new SfProjectCopyError("/source_57da6d60ffd0410d2a3ac241", `[semanticExport] ${sfErrorP029}.${sfErrorP116} 需要新的语义导出版本`, {p0: sfErrorP029, p1: sfErrorP116}))(`${(table)}`, `${(ref.field)}`)
      }
      const portable = toExportRow(spec, row, index, idMaps, true)
      if (!portable) throw ((sfErrorP028) => new SfProjectCopyError("/source_f44b897b399092ee162f0b6c", `[semanticExport] ${sfErrorP028} 不能丢弃已选来源`, {p0: sfErrorP028}))(`${(table)}`)
      for (const ref of spec.exportRefRemap ?? []) if (ref.kind === 'scene-character-ids' && Array.isArray(portable[ref.field])) {
        portable[ref.field] = portable[ref.field].map((scene: Record<string, unknown>) => ({ ...scene, characterIds: [] }))
      }
      const cleaned = cleanOptionalFields(portable) as Record<string, unknown>
      canonicalNarrativeJsonV1(cleaned)
      return cleaned
    })
  }
  return { records, exportIds: idMaps }
}

interface CapturedProjectExportSnapshot extends StrictProjectExportSnapshot {
  integrityRows: ReadonlyMap<string, readonly any[]>
  referenceReview: string[]
}

/** 取一张 exportable 表的库内记录(项目级按 projectId;direct-child 经 projectResolver) */
async function queryRows(spec: TableSpec, projectId: number): Promise<any[]> {
  if (spec.owner === 'project') {
    const coll = (db as any)[spec.name].where('projectId').equals(projectId)
    return spec.exportOrderBy ? await coll.sortBy(spec.exportOrderBy) : await coll.toArray()
  }
  // direct-child / indirect:用 projectResolver 拿父键,再用关联字段 anyOf 查
  if (!spec.projectResolver) return []
  const parentIds = await spec.projectResolver(projectId)
  if (!parentIds.length) return []
  const linkRemap = (spec.exportRemap ?? []).find(rm => REGISTRY_BY_NAME.get(rm.remapVia)?.owner === 'project')
  if (!linkRemap) return []
  return await (db as any)[spec.name].where(linkRemap.field).anyOf(parentIds).toArray()
}

type LocalReferenceExportReview = {
  resolve(rule: string, target: string, value: unknown): number | undefined
  preserve(path: string, value: unknown, reason: string): void
}

function makeLocalReferenceExportReview(
  spec: TableSpec, row: Record<string, unknown>, sourceKey: number,
  rows: ReadonlyMap<string, readonly Record<string, unknown>[]>,
  idMaps: ReadonlyMap<string, ReadonlyMap<number, number>>,
  entries: string[],
): LocalReferenceExportReview {
  function owner(table: TableSpec | undefined, record: Record<string, unknown>) {
    const locator = table?.domainOwner?.locator
    const world = locator?.kind === 'field' && locator.owner === 'world' ? record[locator.field]
      : locator?.kind === 'exclusive-fields' ? record[locator.worldField] : null
    const work = locator?.kind === 'field' && locator.owner === 'work' ? record[locator.field]
      : locator?.kind === 'exclusive-fields' ? record[locator.workField] : null
    if (typeof world === 'number' && work == null) return { kind: 'world' as const, exportId: world }
    if (typeof work === 'number' && world == null) return { kind: 'work' as const, exportId: work }
    return null
  }
  const worldOf = (candidate: NonNullable<ReturnType<typeof owner>>) => {
    if (candidate.kind === 'world') return candidate.exportId
    const i = idMaps.get('works')?.get(candidate.exportId)
    const world = i == null ? null : rows.get('works')?.[i]?.worldId
    return typeof world === 'number' ? world : null
  }
  return {
    resolve(rule, target, value) {
      if (typeof value !== 'number') return undefined
      const i = idMaps.get(target)?.get(value)
      const targetRow = i == null ? undefined : rows.get(target)?.[i]
      if (!targetRow || !referenceReviewScopeMatchesV1(rule, owner(spec, row), owner(REGISTRY_BY_NAME.get(target), targetRow),
        candidate => candidate.kind === 'instance' ? null : worldOf({ kind: candidate.kind, exportId: candidate.exportId }))) return undefined
      return i
    },
    preserve(path, value, reason) {
      entries.push(JSON.stringify({ 来源表: spec.name, 原行序号: sourceKey, 便携行键: sourceKey,
        资源UID: spec.resourceIdentity ? row[spec.resourceIdentity.field] : undefined,
        字段: path, 原值: value, 原因: reason }))
    },
  }
}

function readReferenceArray(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try { return JSON.parse(value) as unknown } catch { return undefined }
}

/** 把一行库记录转成导出对象(剥 id/projectId、外键→导出序号、写 _exportId、JSON 引用重映射) */
function toExportRow(
  spec: TableSpec,
  row: any,
  index: number,
  idMaps: Map<string, Map<number, number>>,
  strictOwners = false,
  review?: LocalReferenceExportReview,
): any | null {
  const obj: any = { ...row }
  delete obj.id
  if ('projectId' in obj) delete obj.projectId

  for (const rm of spec.exportRemap ?? []) {
    const val = obj[rm.field]
    delete obj[rm.field]
    if (rm.when && row[rm.when.field] !== rm.when.equals) {
      if (review && rm.reviewLocal && val != null) review.preserve(rm.field, val, '来源类型没有可确认的关联目标')
      continue
    }
    const targetMap = rm.selfTree ? idMaps.get(spec.name) : idMaps.get(rm.remapVia)
    let mapped: number | null = null
    if (val != null) {
      const got = review && rm.reviewLocal ? review.resolve(rm.reviewLocal, rm.remapVia, val) : targetMap?.get(val)
      if (review && rm.reviewLocal && got == null) review.preserve(rm.field, val, '旧库坐标无有效同域目标')
      mapped = got ?? null
      if (got == null && rm.onUnmapped === 'drop') return null // 孤儿行丢弃
      if (got == null && rm.onUnmapped === 'require') {
        throw ((sfErrorP027, sfErrorP115) => new SfProjectCopyError("/source_eee6afcdc310020f64d45f68", `[deriveExport] ${sfErrorP027}.${sfErrorP115} 缺少必填引用映射`, {p0: sfErrorP027, p1: sfErrorP115}))(`${(spec.name)}`, `${(rm.field)}`)
      }
    }
    obj[rm.exportAs] = mapped
  }

  if (spec.exportIdField) obj._exportId = index

  for (const rr of spec.exportRefRemap ?? []) {
    if (rr.kind === 'narrative-source-refs-v1') {
      if (Object.prototype.hasOwnProperty.call(obj, rr.field)) {
        obj[rr.exportAs] = remapNarrativeDomainFieldV1(rr.field, obj[rr.field], 'export', idMaps)
        delete obj[rr.field]
      }
    } else if (rr.kind === 'portals') {
      const map = idMaps.get(rr.remapVia)
      obj[rr.field] = remapWorldPortalTargets(obj[rr.field], (targetId: number) => map?.get(targetId))
    } else if (rr.kind === 'id-array') {
      const map = idMaps.get(rr.remapVia)
      const raw = parseLegacyIdArray(obj[rr.field])
      const mapped = raw.map(id => review && rr.reviewLocal ? review.resolve(rr.reviewLocal, rr.remapVia, id) : map?.get(id))
      if (review && rr.reviewLocal && obj[rr.field] != null) {
        const original = readReferenceArray(obj[rr.field])
        if (!Array.isArray(original) || original.length !== raw.length || mapped.some(id => id == null))
          review.preserve(rr.field, obj[rr.field], '数组中有无法确认的旧库坐标或原字段不可解析')
      }
      if (rr.onUnmapped === 'require' && mapped.some(id => id == null)) {
        throw ((sfErrorP026, sfErrorP114) => new SfProjectCopyError("/source_eee6afcdc310020f64d45f68", `[deriveExport] ${sfErrorP026}.${sfErrorP114} 缺少必填引用映射`, {p0: sfErrorP026, p1: sfErrorP114}))(`${(spec.name)}`, `${(rr.field)}`)
      }
      obj[rr.exportAs] = mapped.filter((id): id is number => id != null)
      // Portable shadow indexes are authoritative; local numeric IDs must not
      // leak into or destabilize a later restore.
      if (strictOwners) delete obj[rr.field]
    } else if (rr.kind === 'scene-character-ids') {
      const map = idMaps.get(rr.remapVia)
      obj[rr.exportAs] = Array.isArray(obj[rr.field])
        ? obj[rr.field].map((scene: any) => Array.isArray(scene?.characterIds)
          ? scene.characterIds.map((id: unknown) => typeof id === 'number' ? map?.get(id) : undefined).filter((id: unknown): id is number => typeof id === 'number')
          : [])
        : []
    } else if (rr.kind === 'object-array-id') {
      const map = idMaps.get(rr.remapVia)
      const items = parseObjectArray(obj[rr.field])
      if (review && rr.reviewLocal && obj[rr.field] != null) {
        const original = readReferenceArray(obj[rr.field])
        if (!Array.isArray(original) || original.length !== items.length)
          review.preserve(rr.field, obj[rr.field], '原样本字段部分或全部不可解析')
      }
      obj[rr.exportAs] = items.map((item, i) => {
        const id = item[rr.itemField]
        if (review && rr.reviewLocal && id != null) {
          const target = review.resolve(rr.reviewLocal, rr.remapVia, id)
          if (target == null) review.preserve(`${rr.field}[${i}].${rr.itemField}`, id, '样本旧库坐标无有效同域目标')
          return target ?? null
        }
        return typeof id === 'number' ? (map?.get(id) ?? null) : null
      })
      if (strictOwners) {
        const sanitized = items.map(item => rr.itemField in item ? { ...item, [rr.itemField]: null } : item)
        obj[rr.field] = rr.storage === 'json-string' ? JSON.stringify(sanitized) : sanitized
      }
    } else if (rr.kind === 'json-id-paths') {
      obj[rr.exportAs] = remapJsonIdPathsForExport(
        obj[rr.field],
        rr.paths,
        idMaps.get(rr.remapVia),
        rr.onUnmapped ?? 'null',
        `${spec.name}.${rr.field}`,
        rr.keyedMaps,
      )
      // The portable shadow is authoritative. Never leak embedded local IDs
      // into either ordinary or strict backups.
      delete obj[rr.field]
    }
  }

  if (strictOwners && spec.name !== 'worlds' && spec.name !== 'works') {
    const locator = spec.domainOwner?.locator
    if (locator?.kind === 'field' && (locator.owner === 'world' || locator.owner === 'work')) {
      const ownerMap = idMaps.get(locator.owner === 'world' ? 'worlds' : 'works')
      const portableId = ownerMap?.get(row[locator.field])
      if (portableId == null) throw ((sfErrorP025, sfErrorP113) => new SfProjectCopyError("/source_1e4ba2462cd68920303d8b41", `[strictExport] ${sfErrorP025}.${sfErrorP113} 缺失或越界`, {p0: sfErrorP025, p1: sfErrorP113}))(`${(spec.name)}`, `${(locator.field)}`)
      obj[locator.owner === 'world' ? '_worldOwnerExportId' : '_workOwnerExportId'] = portableId
      delete obj.worldId
      delete obj.workId
    } else if (locator?.kind === 'exclusive-fields') {
      const hasWorld = row[locator.worldField] != null
      const hasWork = row[locator.workField] != null
      if (hasWorld === hasWork) throw ((sfErrorP024) => new SfProjectCopyError("/source_452952f783ce39e9e9dd574b", `[strictExport] ${sfErrorP024} 必须且只能有一个 owner`, {p0: sfErrorP024}))(`${(spec.name)}`)
      const kind = hasWorld ? 'world' : 'work'
      const portableId = idMaps.get(kind === 'world' ? 'worlds' : 'works')
        ?.get(row[hasWorld ? locator.worldField : locator.workField])
      if (portableId == null) throw ((sfErrorP023) => new SfProjectCopyError("/source_27072ae5a2f1f355b4feb4c2", `[strictExport] ${sfErrorP023} owner 缺失或越界`, {p0: sfErrorP023}))(`${(spec.name)}`)
      obj[kind === 'world' ? '_worldOwnerExportId' : '_workOwnerExportId'] = portableId
      delete obj.worldId
      delete obj.workId
    } else if (locator?.kind === 'exclusive-work-instance') {
      const hasWork = row[locator.workField] != null
      const hasInstance = row[locator.instanceField] != null
      const hasWorld = locator.worldField != null && row[locator.worldField] != null
      if (Number(hasWork) + Number(hasInstance) + Number(hasWorld) !== 1) throw ((sfErrorP022) => new SfProjectCopyError("/source_452952f783ce39e9e9dd574b", `[strictExport] ${sfErrorP022} 必须且只能有一个 owner`, {p0: sfErrorP022}))(`${(spec.name)}`)
      if (hasWorld) {
        const portableId = idMaps.get('worlds')?.get(row[locator.worldField!])
        if (portableId == null) throw ((sfErrorP021) => new SfProjectCopyError("/source_d52458bd48d02da84d57973f", `[strictExport] ${sfErrorP021} World owner 缺失或越界`, {p0: sfErrorP021}))(`${(spec.name)}`)
        obj._worldOwnerExportId = portableId
      } else if (hasWork) {
        const portableId = idMaps.get('works')?.get(row[locator.workField])
        if (portableId == null) throw ((sfErrorP020) => new SfProjectCopyError("/source_0f6a56fb1b2fed44d4a4866f", `[strictExport] ${sfErrorP020} Work owner 缺失或越界`, {p0: sfErrorP020}))(`${(spec.name)}`)
        obj._workOwnerExportId = portableId
      } else if (!Number.isInteger(obj._productRuntimeSessionExportId)) {
        throw ((sfErrorP019) => new SfProjectCopyError("/source_1b7bc8ef170631c46499f78b", `[strictExport] ${sfErrorP019} Instance owner 缺失或越界`, {p0: sfErrorP019}))(`${(spec.name)}`)
      } else {
        obj._instanceOwnerExportId = obj._productRuntimeSessionExportId
      }
      delete obj[locator.workField]
      delete obj[locator.instanceField]
      if (locator.worldField) delete obj[locator.worldField]
    }
  }

  return spec.name === 'nodeFlows' || spec.name === 'nodeRuns'
    ? redactAuthoringSecrets(obj)
    : obj
}

function remapJsonIdPathsForExport(
  value: unknown,
  paths: readonly string[],
  idMap: Map<number, number> | undefined,
  onUnmapped: 'require' | 'require-if-present' | 'null',
  label: string,
  keyedMaps?: readonly { path: string; keyFields: readonly string[]; separator: string }[],
): string | null {
  if (value == null) return null
  let parsed: unknown
  try { parsed = typeof value === 'string' ? JSON.parse(value) : structuredClone(value) } catch {
    throw ((sfErrorP018) => new SfProjectCopyError("/source_221efc92e5c9ef61da9a9504", `[deriveExport] ${sfErrorP018} 不是合法 JSON`, {p0: sfErrorP018}))(`${(label)}`)
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw ((sfErrorP017) => new SfProjectCopyError("/source_011a4fdf4cf4f589ce118771", `[deriveExport] ${sfErrorP017} 必须是 JSON 对象`, {p0: sfErrorP017}))(`${(label)}`)
  }
  for (const path of paths) {
    const parts = path.split('.').filter(Boolean)
    const field = parts[parts.length - 1]
    if (!field) continue
    const owners: Array<Record<string, unknown>> = []
    const visit = (value: unknown, index: number): void => {
      if (!value || typeof value !== 'object') {
        if (onUnmapped === 'require') throw ((sfErrorP016, sfErrorP112) => new SfProjectCopyError("/source_5b0c92d06c63106a42eb9223", `[deriveExport] ${sfErrorP016}.${sfErrorP112} 缺失`, {p0: sfErrorP016, p1: sfErrorP112}))(`${(label)}`, `${(path)}`)
        return
      }
      const part = parts[index]
      if (Array.isArray(value)) {
        if (part === '*') {
          for (const child of value) visit(child, index + 1)
          return
        }
        if (onUnmapped === 'require') throw ((sfErrorP015, sfErrorP111) => new SfProjectCopyError("/source_5b0c92d06c63106a42eb9223", `[deriveExport] ${sfErrorP015}.${sfErrorP111} 缺失`, {p0: sfErrorP015, p1: sfErrorP111}))(`${(label)}`, `${(path)}`)
        return
      }
      const owner = value as Record<string, unknown>
      if (index >= parts.length - 1) {
        owners.push(owner)
        return
      }
      if (part === '*') {
        for (const child of Object.values(owner)) visit(child, index + 1)
        return
      }
      if (!(part in owner)) {
        if (onUnmapped === 'require') throw ((sfErrorP014, sfErrorP110) => new SfProjectCopyError("/source_5b0c92d06c63106a42eb9223", `[deriveExport] ${sfErrorP014}.${sfErrorP110} 缺失`, {p0: sfErrorP014, p1: sfErrorP110}))(`${(label)}`, `${(path)}`)
        return
      }
      visit(owner[part], index + 1)
    }
    visit(parsed, 0)
    for (const owner of owners) {
      if (!(field in owner)) {
        if (onUnmapped === 'require') throw ((sfErrorP013, sfErrorP19) => new SfProjectCopyError("/source_5b0c92d06c63106a42eb9223", `[deriveExport] ${sfErrorP013}.${sfErrorP19} 缺失`, {p0: sfErrorP013, p1: sfErrorP19}))(`${(label)}`, `${(path)}`)
        if (onUnmapped === 'require-if-present') continue
      }
      const localId = owner[field]
      if (localId == null) {
        if (onUnmapped !== 'null') {
          throw ((sfErrorP012, sfErrorP18) => new SfProjectCopyError("/source_1f0840966a76ab78794d41b1", `[deriveExport] ${sfErrorP012}.${sfErrorP18} 缺少便携映射`, {p0: sfErrorP012, p1: sfErrorP18}))(`${(label)}`, `${(path)}`)
        }
        owner[field] = null
        continue
      }
      const portableId = typeof localId === 'number' ? idMap?.get(localId) : undefined
      if (portableId == null && onUnmapped !== 'null') {
        throw ((sfErrorP011, sfErrorP17) => new SfProjectCopyError("/source_1f0840966a76ab78794d41b1", `[deriveExport] ${sfErrorP011}.${sfErrorP17} 缺少便携映射`, {p0: sfErrorP011, p1: sfErrorP17}))(`${(label)}`, `${(path)}`)
      }
      owner[field] = portableId ?? null
    }
  }
  for (const keyed of keyedMaps ?? []) {
    const parts = keyed.path.split('.').filter(Boolean)
    let owner = parsed as Record<string, unknown>
    let missing = false
    for (const part of parts.slice(0, -1)) {
      const child = owner[part]
      if (!child || typeof child !== 'object' || Array.isArray(child)) {
        if (onUnmapped === 'require-if-present') {
          missing = true
          break
        }
        throw ((sfErrorP010, sfErrorP16) => new SfProjectCopyError("/source_8263310326b1f090e0f5e7dd", `[deriveExport] ${sfErrorP010}.${sfErrorP16} keyed map 缺失`, {p0: sfErrorP010, p1: sfErrorP16}))(`${(label)}`, `${(keyed.path)}`)
      }
      owner = child as Record<string, unknown>
    }
    if (missing) continue
    const field = parts[parts.length - 1]
    if (field && !(field in owner) && onUnmapped === 'require-if-present') continue
    const current = field ? owner[field] : undefined
    if (!field || !current || typeof current !== 'object' || Array.isArray(current)) {
      throw ((sfErrorP09, sfErrorP15) => new SfProjectCopyError("/source_1b43f9c7a37279f3fabe74ee", `[deriveExport] ${sfErrorP09}.${sfErrorP15} keyed map 无效`, {p0: sfErrorP09, p1: sfErrorP15}))(`${(label)}`, `${(keyed.path)}`)
    }
    const rebuilt: Record<string, unknown> = {}
    for (const value of Object.values(current as Record<string, unknown>)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw ((sfErrorP08, sfErrorP14) => new SfProjectCopyError("/source_849a547898b0b56bec903ce0", `[deriveExport] ${sfErrorP08}.${sfErrorP14} keyed map value 无效`, {p0: sfErrorP08, p1: sfErrorP14}))(`${(label)}`, `${(keyed.path)}`)
      }
      const row = value as Record<string, unknown>
      const values = keyed.keyFields.map(key => row[key])
      if (values.some(candidate => typeof candidate !== 'string' && typeof candidate !== 'number')) {
        throw ((sfErrorP07, sfErrorP13) => new SfProjectCopyError("/source_cc424ef2dd509509a635b162", `[deriveExport] ${sfErrorP07}.${sfErrorP13} keyed map identity 无效`, {p0: sfErrorP07, p1: sfErrorP13}))(`${(label)}`, `${(keyed.path)}`)
      }
      const key = values.map(String).join(keyed.separator)
      if (!key || key in rebuilt) {
        throw ((sfErrorP06, sfErrorP12) => new SfProjectCopyError("/source_ef52a8ef8eb61cf74a5093ec", `[deriveExport] ${sfErrorP06}.${sfErrorP12} keyed map identity 重复`, {p0: sfErrorP06, p1: sfErrorP12}))(`${(label)}`, `${(keyed.path)}`)
      }
      rebuilt[key] = value
    }
    owner[field] = rebuilt
  }
  return JSON.stringify(parsed)
}

function parseObjectArray(value: unknown): Array<Record<string, unknown>> {
  let parsed = value
  if (typeof value === 'string') {
    try { parsed = JSON.parse(value) } catch { return [] }
  }
  return Array.isArray(parsed)
    ? parsed.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
    : []
}

/** 派生当前架构的完整、严格便携备份。 */
export async function deriveExportProjectJSON(projectId: number): Promise<ProjectExportData> {
  return deriveStrictExportProjectJSON(projectId)
}

async function captureProjectExportInTransaction(
  projectId: number,
  version: number,
  strictOwners: boolean,
  includeReferenceReview = false,
): Promise<CapturedProjectExportSnapshot> {
  const project = await db.projects.get(projectId)
  if (!project) throw new SfProjectCopyError("/source_b2667460b6a934fa17995ffb", '项目不存在')

  const specs = PROJECT_TABLES.filter(s => s.exportable && s.name !== 'projects')

  // 第一遍:查询每张表 + 建 dbId → 导出序号 映射
  const rowsByTable = new Map<string, any[]>()
  const idMaps = new Map<string, Map<number, number>>()
  // Schedule every registered read before awaiting. With 100+ tables, a
  // sequential chain can leave IndexedDB without a pending request between
  // empty-table resolutions and let the browser auto-commit the snapshot.
  const capturedRows = await Promise.all(specs.map(async spec => ({
    spec,
    rows: await queryRows(spec, projectId),
  })))
  for (const { spec, rows } of capturedRows) rowsByTable.set(spec.name, rows)
  await Dexie.waitFor(excludePrivateReferenceExecutionFromBackupV1(rowsByTable, specs,
    () => db.importSessions.where('projectId').equals(projectId).toArray(),
  ))
  for (const spec of specs) {
    const rows = rowsByTable.get(spec.name)!
    const idMap = new Map<number, number>()
    rows.forEach((r, i) => { if (r.id != null) idMap.set(r.id, i) })
    idMaps.set(spec.name, idMap)
  }
  assertNarrativeDomainReferenceRowsV1(rowsByTable, 'local')
  await Dexie.waitFor(assertNarrativeLineageRowsV1(rowsByTable, 'local'))
  // 第二遍:逐行转导出对象
  const projectSpec = REGISTRY_BY_NAME.get('projects')
  if (!projectSpec) throw new SfProjectCopyError("/source_6fb13beb83b431fd8c6aaeee", '[deriveExport] PROJECT_TABLES 缺少 projects 根表')
  const projectData = toExportRow(projectSpec, project, 0, idMaps, strictOwners)
  const result: any = {
    version,
    exportedAt: Date.now(),
    project: projectData,
  }
  const referenceReview: string[] = []
  for (const spec of specs) {
    const rows = rowsByTable.get(spec.name)!
    const out: any[] = []
    const needsReview = includeReferenceReview && (spec.exportRemap?.some(ref => ref.reviewLocal) ||
      spec.exportRefRemap?.some(ref => (ref.kind === 'id-array' || ref.kind === 'object-array-id') && ref.reviewLocal))
    rows.forEach((row, i) => {
      const review = needsReview ? makeLocalReferenceExportReview(spec, row, i, rowsByTable, idMaps, referenceReview) : undefined
      const exported = toExportRow(spec, row, i, idMaps, strictOwners, review)
      if (exported != null) out.push(exported)
    })
    result[spec.name] = out
  }

  return { data: result as ProjectExportData, exportIds: idMaps, integrityRows: rowsByTable, referenceReview }
}

async function captureProjectExport(projectId: number, version: number, strictOwners: boolean, includeReferenceReview: boolean): Promise<CapturedProjectExportSnapshot> {
  // The original local import binding is read in the same snapshot and is never exported as a session.
  const tables = [...new Set([...PROJECT_TABLES.filter(spec => spec.exportable).map(spec => spec.table), db.importSessions])]
  const captured = await db.transaction(
    'r',
    tables,
    () => captureProjectExportInTransaction(projectId, version, strictOwners, includeReferenceReview),
  )
  // Dynamic Creator-release validators and WebCrypto run against the immutable
  // rows captured by the read transaction. Keeping them outside IndexedDB
  // avoids both premature auto-commit and an artificial Dexie.waitFor lock.
  const { assertProductRuntimeExportIntegrityV1 } = await import('./runtime-export-integrity')
  await assertProductRuntimeExportIntegrityV1(captured.integrityRows)
  return captured
}

async function portableizeSnapshot(snapshot: CapturedProjectExportSnapshot, options: { freezeContextEvidence?: boolean } = {}): Promise<StrictProjectExportSnapshot> {
  if (PROJECT_TABLES.some(spec => spec.portableData?.kind === 'product-build-root-budget')) {
    await prepareProductBuildRootBudgetEvidenceExportV1({
      data: snapshot.data, originalRows: snapshot.integrityRows, exportIds: snapshot.exportIds,
    })
  }
  if (PROJECT_TABLES.some(spec => spec.portableData?.kind === 'agent-run-root')) {
    const portableLedger = portableizeAgentRunLedgerExportV1(snapshot.data, snapshot.exportIds, options)
    if (Dexie.currentTransaction) await Dexie.waitFor(portableLedger)
    else await portableLedger
  }
  const portable = snapshot.data as unknown as Record<string, unknown>
  if (PROJECT_TABLES.some(spec => spec.portableData?.kind === 'world-source-receipt')) {
    const { assertWorldSourceReceiptRowsV1 } = await import('../world-engine/source-receipt')
    await assertWorldSourceReceiptRowsV1(new Map(PROJECT_TABLES.filter(spec => spec.exportable)
      .map(spec => [spec.name, (Array.isArray(portable[spec.name]) ? portable[spec.name] : []) as Record<string, unknown>[]])), 'portable')
  }
  for (const spec of PROJECT_TABLES) {
    if (spec.portableData?.kind === 'work-cover-draft') {
      for (const row of (portable[spec.name] ?? []) as Array<Record<string, unknown>>) row.pendingAdoptionJson = null
    }
    if (spec.portableData?.kind === 'exact-run-artifact') {
      const rows = portable[spec.name]
      if (!Array.isArray(rows)) continue
      for (const row of rows) {
        await assertAgentRunArtifactRecordIntegrityV1(row as any, { requireProjectId: false })
      }
      continue
    }
    if (spec.portableData?.kind !== 'shared-media-object') continue
    const rows = portable[spec.name]
    if (!Array.isArray(rows)) continue
    for (const row of rows as Array<Record<string, unknown>>) {
      const portableData: NonNullable<TableSpec['portableData']> = spec.portableData
      const dataField = portableData.dataField
      const value = row[dataField]
      const blobLike = value as { arrayBuffer?: () => Promise<ArrayBuffer>; type?: string } | null
      let buffer = value instanceof ArrayBuffer
        ? value
        : ArrayBuffer.isView(value)
          ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice().buffer
          : blobLike && typeof blobLike.arrayBuffer === 'function'
            ? (Dexie.currentTransaction ? await Dexie.waitFor(blobLike.arrayBuffer()) : await blobLike.arrayBuffer())
            : null
      if (!buffer) {
        const read = readVerifiedMediaBlobObjectData(
          row as unknown as import('../types').MediaBlobObjectRecordV1,
        )
        buffer = Dexie.currentTransaction ? await Dexie.waitFor(read) : await read
      }
      if (!buffer) throw ((sfErrorP05, sfErrorP1) => new SfProjectCopyError("/source_3460a8f5bbf251198627770a", `[deriveExport] ${sfErrorP05}.${sfErrorP1} 不是便携二进制`, {p0: sfErrorP05, p1: sfErrorP1}))(`${(spec.name)}`, `${(dataField)}`)

      let mimeType = blobLike?.type || 'application/octet-stream'
      if (row[portableData.stateField] !== 'ready') {
        throw ((sfErrorP04) => new SfProjectCopyError("/source_a317e30500733dab86ae9830", `[deriveExport] ${sfErrorP04} 只允许导出 ready 共享媒资`, {p0: sfErrorP04}))(`${(spec.name)}`)
      }
      if (row[portableData.sizeField] !== buffer.byteLength) {
        throw ((sfErrorP03) => new SfProjectCopyError("/source_984c466e6eb5e0b7d3ae69e9", `[deriveExport] ${sfErrorP03} 二进制大小与记录不一致`, {p0: sfErrorP03}))(`${(spec.name)}`)
      }
      const digestPromise = crypto.subtle.digest('SHA-256', buffer)
      const digest = Dexie.currentTransaction ? await Dexie.waitFor(digestPromise) : await digestPromise
      const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
      if (row[portableData.hashField] !== hash) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_c7596522be5ba70f931bd1b8", `[deriveExport] ${sfErrorP02} 二进制哈希与记录不一致`, {p0: sfErrorP02}))(`${(spec.name)}`)
      }
      const declaredMime = row[portableData.mimeField]
      if (typeof declaredMime !== 'string' || !declaredMime.trim()) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_54ce6e46a45779b3dd36c087", `[deriveExport] ${sfErrorP0} 缺少 MIME 类型`, {p0: sfErrorP0}))(`${(spec.name)}`)
      }
      mimeType = declaredMime
      row[portableData.backendField] = 'indexeddb'
      row[portableData.pathField] = null
      row[portableData.leaseOwnerField] = null
      row[portableData.leaseExpiresAtField] = null
      // Verification time belongs to the local storage copy, not to the
      // content-addressed portable object. A restore verifies the bytes again;
      // exporting that local timestamp would make an unchanged round-trip
      // appear different on every machine/import.
      row[portableData.lastVerifiedAtField] = null
      const bytes = new Uint8Array(buffer)
      let binary = ''
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
      }
      row[dataField] = `data:${mimeType};base64,${btoa(binary)}`
    }
  }
  await (await import('../work-cover/backup')).assertWorkCoverBackupV1(portable)
  return snapshot
}

/**
 * 当前架构的唯一导出路径。逻辑 World/Work 所有权只使用便携影子 ID，
 * 物理主键绝不跨越备份边界。
 */
export async function deriveStrictExportProjectJSON(projectId: number): Promise<ProjectExportData> {
  return (await deriveStrictExportProjectSnapshot(projectId, { includeReferenceReview: true })).data
}

export async function deriveStrictExportProjectSnapshot(
  projectId: number, options: { includeReferenceReview?: boolean } = {},
): Promise<StrictProjectExportSnapshot> {
  const ownership = await resolveWorkspaceOwnership(projectId)
  const captured = await captureProjectExport(projectId, CURRENT_EXPORT_VERSION, true, options.includeReferenceReview ?? false)
  const snapshot = await Dexie.ignoreTransaction(() => portableizeSnapshot(captured))
  const worldExportId = snapshot.exportIds.get('worlds')?.get(ownership.scope.worldId)
  const workExportId = snapshot.exportIds.get('works')?.get(ownership.scope.workId)
  if (worldExportId == null || workExportId == null) throw new SfProjectCopyError("/source_da6f5e8fea43349da81da8f3", '[strictExport] ownership 根不在导出快照中')
  snapshot.data.ownership = {
    contractVersion: 1,
    worldExportId,
    workExportId,
  }
  if (!ownership.scope.worldId || !ownership.scope.workId) throw new SfProjectCopyError("/source_b5a3843e4de287e4cbf2ddee", '[strictExport] ownership 根不完整')
  if (captured.referenceReview.length > 0) {
    const content = [
      BACKUP_REFERENCE_REVIEW_TITLE,
      `导出时发现无法确认的关联 · 备份 v${CURRENT_EXPORT_VERSION}`,
      '以下原值仅供人工核对。恢复时不会使用这些旧库坐标。',
      ...captured.referenceReview,
    ].join('\n')
    // This is part of the detached public backup only, never the live Work,
    // a release source snapshot, or a new wire field.
    if (!snapshot.data.notes.some(note => note.content === content)) snapshot.data.notes.push({
      _workOwnerExportId: workExportId, _chapterExportId: null, content, color: 'yellow', pinned: true,
      // The report describes captured project state. Re-exporting it must preserve the recovery plan hash.
      createdAt: snapshot.data.project.updatedAt, updatedAt: snapshot.data.project.updatedAt,
    } as ProjectExportData['notes'][number])
  }
  return snapshot
}

/**
 * Capture a strict portable snapshot inside a caller-owned Dexie transaction.
 * World-release freezing uses this boundary so the source rows and release
 * manifest are observed atomically instead of nesting another transaction.
 */
export async function deriveStrictExportProjectSnapshotInCurrentTransaction(
  projectId: number,
  ownership: { worldId: number; workId: number },
): Promise<StrictProjectExportSnapshot> {
  if (!Dexie.currentTransaction) {
    throw new SfProjectCopyError("/source_40f7391aaffa88d586afb888", '[strictExport] 当前事务快照只能在已打开的 Dexie 事务中派生')
  }
  const captured = await captureProjectExportInTransaction(projectId, CURRENT_EXPORT_VERSION, true)
  // Conversion reads only the captured rows. Start it outside the transaction
  // context while waitFor keeps the caller's snapshot alive.
  // Passing an already-running promise would let inner hash/blob keepalives
  // join the same wait chain and prevent it from completing.
  const snapshot = await Dexie.waitFor(Dexie.ignoreTransaction(() => portableizeSnapshot(captured, { freezeContextEvidence: false })))
  const worldExportId = snapshot.exportIds.get('worlds')?.get(ownership.worldId)
  const workExportId = snapshot.exportIds.get('works')?.get(ownership.workId)
  if (worldExportId == null || workExportId == null) {
    throw new SfProjectCopyError("/source_32f2f9c458809ed0b1752c83", '[strictExport] 当前事务的 ownership 根不在导出快照中')
  }
  snapshot.data.ownership = { contractVersion: 1, worldExportId, workExportId }
  return snapshot
}
