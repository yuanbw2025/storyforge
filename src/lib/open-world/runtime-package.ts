import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2, isSha256Hash } from '../product-production/hash'
import type {
  TextOpenWorldRuntimeModuleEnvelopeV1,
  TextOpenWorldRuntimeModuleKeyV1,
  TextOpenWorldRuntimePackageV1,
} from '../types/text-open-world-runtime'
import { TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1 } from '../types/text-open-world-runtime'
import { parseTextOpenWorldCalibrationConfigV1 } from './product-config'

type JsonRecord = Record<string, unknown>

const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const LOCALE = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_725a15427142fb2566803f9a", `[text-open-world-package] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): JsonRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as JsonRecord
}

function exact(value: JsonRecord, keys: readonly string[], label: string | SfProjectCopyFragment) {
  const expected = [...keys].sort()
  const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bed33038436238695fbf0a28",`${sfDetailP02} 字段不符合合同:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > maximum || (!allowEmpty && !value.trim())) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function stableKey(value: unknown, label: string): string {
  const parsed = text(value, label, 200)
  if (!STABLE_KEY.test(parsed)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_8a2a8f31a896228619c6b163",`${sfDetailP04} 不是稳定key`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return parsed
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) {
    fail(((sfDetailP05,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_e7cf6fbc42577a41181abd88",`${sfDetailP05} 必须是 ${sfDetailP12} 到 ${sfDetailP2} 的整数`,{p0:sfDetailP05,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  }
  return Number(value)
}

function hash(value: unknown, label: string | SfProjectCopyFragment): string {
  if (!isSha256Hash(value)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_8959fa700601c09ef45c0938",`${sfDetailP06} 不是SHA-256`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}

function uniqueStrings(value: unknown, label: string, maximum: number, parse: (item: unknown, label: string) => string): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP07} 必须是有界数组`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  const result = value.map((item, index) => parse(item, `${label}[${index}]`))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_d02bd29b797e58f877f62b2f",`${sfDetailP08} 不能重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}

function range(value: unknown, label: string | SfProjectCopyFragment): { minimum: number; maximum: number } {
  const parsed = record(value, label)
  exact(parsed, ['minimum', 'maximum'], label)
  const minimum = integer(parsed.minimum, sfCopyPath(["",".minimum"],[sfCopyParameter(label)]), 1, 1_000_000)
  const maximum = integer(parsed.maximum, sfCopyPath(["",".maximum"],[sfCopyParameter(label)]), 1, 1_000_000)
  if (minimum > maximum) fail(((sfDetailP09)=>new SfProjectCopyText("/source_8abebd186ce0c7ecf1fba8c4",`${sfDetailP09} minimum 不能大于 maximum`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return { minimum, maximum }
}

function moduleEnvelope(value: unknown, expectedKey: TextOpenWorldRuntimeModuleKeyV1): TextOpenWorldRuntimeModuleEnvelopeV1 {
  const parsed = record(value, `modules.${expectedKey}`)
  exact(parsed, ['moduleKey', 'schemaVersion', 'contentHash', 'dependencies', 'payload'], `modules.${expectedKey}`)
  if (parsed.moduleKey !== expectedKey) fail(((sfDetailP010)=>new SfProjectCopyText("/source_a60353d6443b156a412471bd",`modules.${sfDetailP010}.moduleKey 不一致`,{p0:sfDetailP010}))(sfCopyParameter(expectedKey)))
  const dependencies = uniqueStrings(
    parsed.dependencies,
    `modules.${expectedKey}.dependencies`,
    TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1.length,
    (item, label) => {
      const key = text(item, label, 100) as TextOpenWorldRuntimeModuleKeyV1
      if (!TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1.includes(key)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_ab77323d33672503847ce282",`${sfDetailP011} 模块不存在`,{p0:sfDetailP011}))(sfCopyParameter(label)))
      return key
    },
  ) as TextOpenWorldRuntimeModuleKeyV1[]
  if (dependencies.includes(expectedKey)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_f7e9f513aa67250120d537cb",`modules.${sfDetailP012} 不能依赖自身`,{p0:sfDetailP012}))(sfCopyParameter(expectedKey)))
  canonicalProductProductionJsonV2(parsed.payload)
  return {
    moduleKey: expectedKey,
    schemaVersion: integer(parsed.schemaVersion, `modules.${expectedKey}.schemaVersion`, 1, 1_000),
    contentHash: hash(parsed.contentHash, `modules.${expectedKey}.contentHash`),
    dependencies,
    payload: structuredClone(parsed.payload),
  }
}

function assertAcyclic(modules: TextOpenWorldRuntimePackageV1['modules']) {
  const visiting = new Set<TextOpenWorldRuntimeModuleKeyV1>()
  const visited = new Set<TextOpenWorldRuntimeModuleKeyV1>()
  const visit = (key: TextOpenWorldRuntimeModuleKeyV1) => {
    if (visiting.has(key)) fail(((sfDetailP013)=>new SfProjectCopyText("/source_388a131f2f20674f74cfc9b1",`模块依赖存在环:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter([...visiting, key].join('->'))))
    if (visited.has(key)) return
    visiting.add(key)
    modules[key].dependencies.forEach(visit)
    visiting.delete(key)
    visited.add(key)
  }
  TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1.forEach(visit)
}

export function parseTextOpenWorldRuntimePackageV1(value: string | unknown): TextOpenWorldRuntimePackageV1 {
  let raw: unknown = value
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { fail(new SfProjectCopyText("/source_ec45d4fb342a11c2e2b01c96",'不是合法JSON')) }
  }
  const root = record(raw, 'package')
  exact(root, ['schema', 'version', 'metadata', 'sourceManifest', 'experienceContract', 'calibration', 'modules', 'mediaManifest', 'qualityManifest', 'compatibility'], 'package')
  if (root.schema !== 'storyforge.text-open-world.runtime-package' || root.version !== 1) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))

  const metadata = record(root.metadata, 'metadata')
  exact(metadata, ['packageKey', 'title', 'description', 'contentLanguage', 'rulesetKey', 'rulesetVersion'], 'metadata')
  const contentLanguage = text(metadata.contentLanguage, 'metadata.contentLanguage', 50)
  if (!LOCALE.test(contentLanguage)) fail(new SfProjectCopyText("/source_e8e93429cc9067db1f6d5fd3",'metadata.contentLanguage 不是合法locale'))

  const source = record(root.sourceManifest, 'sourceManifest')
  exact(source, ['kind', 'sourceKey', 'sourceVersion', 'contentHash', 'selectionHash', 'resourceHashes'], 'sourceManifest')
  if (source.kind !== 'world-release' && source.kind !== 'novel-source-pin') fail(new SfProjectCopyText("/source_4b55e9205f1380d7debef668",'sourceManifest.kind 无效'))
  if (!Array.isArray(source.resourceHashes) || source.resourceHashes.length > 20_000) fail(new SfProjectCopyText("/source_d7797f949a6f14c8f59c7399",'sourceManifest.resourceHashes 必须是有界数组'))
  const resourceHashes = source.resourceHashes.map((value, index) => {
    const item = record(value, `sourceManifest.resourceHashes[${index}]`)
    exact(item, ['resourceId', 'contentHash'], `sourceManifest.resourceHashes[${index}]`)
    return {
      resourceId: text(item.resourceId, `sourceManifest.resourceHashes[${index}].resourceId`, 1_000),
      contentHash: hash(item.contentHash, `sourceManifest.resourceHashes[${index}].contentHash`),
    }
  })
  if (new Set(resourceHashes.map(item => item.resourceId)).size !== resourceHashes.length) fail(new SfProjectCopyText("/source_d225ff3813e2a2f2677f26b1",'sourceManifest.resourceHashes resourceId重复'))

  const experience = record(root.experienceContract, 'experienceContract')
  exact(experience, ['corePromise', 'coreGoal', 'freedomBoundary', 'mainlinePolicy', 'endingCount', 'requiredPlayMinutes', 'optionalInventoryMinutes'], 'experienceContract')
  if (experience.mainlinePolicy !== 'strict-sequence') fail(new SfProjectCopyText("/source_865c5cebcca5cecc1912547d",'experienceContract.mainlinePolicy 无效'))

  const rawModules = record(root.modules, 'modules')
  exact(rawModules, TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1, 'modules')
  const modules = Object.fromEntries(TEXT_OPEN_WORLD_RUNTIME_MODULE_KEYS_V1.map(key => [
    key,
    moduleEnvelope(rawModules[key], key),
  ])) as unknown as TextOpenWorldRuntimePackageV1['modules']
  assertAcyclic(modules)

  const media = record(root.mediaManifest, 'mediaManifest')
  exact(media, ['version', 'slotKeys', 'requiredSlotKeys'], 'mediaManifest')
  if (media.version !== 1) fail(new SfProjectCopyText("/source_958d98df458854cdd337d441",'mediaManifest.version 无效'))
  const slotKeys = uniqueStrings(media.slotKeys, 'mediaManifest.slotKeys', 20_000, stableKey)
  const requiredSlotKeys = uniqueStrings(media.requiredSlotKeys, 'mediaManifest.requiredSlotKeys', 20_000, stableKey)
  if (requiredSlotKeys.some(key => !slotKeys.includes(key))) fail(new SfProjectCopyText("/source_68f590da9eb084b88e1edbcc",'mediaManifest.requiredSlotKeys 必须属于slotKeys'))

  const quality = record(root.qualityManifest, 'qualityManifest')
  exact(quality, ['version', 'hardGateIds', 'softMetricIds', 'waivedMetricIds'], 'qualityManifest')
  if (quality.version !== 1) fail(new SfProjectCopyText("/source_1807748a9d888a614d72e0d5",'qualityManifest.version 无效'))
  const hardGateIds = uniqueStrings(quality.hardGateIds, 'qualityManifest.hardGateIds', 5_000, stableKey)
  const softMetricIds = uniqueStrings(quality.softMetricIds, 'qualityManifest.softMetricIds', 5_000, stableKey)
  const waivedMetricIds = uniqueStrings(quality.waivedMetricIds, 'qualityManifest.waivedMetricIds', 5_000, stableKey)
  if (waivedMetricIds.some(key => !softMetricIds.includes(key))) fail(new SfProjectCopyText("/source_980c9844990f24aac3f31eb6",'waivedMetricIds 只能引用softMetricIds'))

  const compatibility = record(root.compatibility, 'compatibility')
  exact(compatibility, ['minimumReaderVersion', 'compatiblePreviousPackageHashes', 'legacyInputKinds', 'migrationPolicy'], 'compatibility')
  const compatiblePreviousPackageHashes = uniqueStrings(
    compatibility.compatiblePreviousPackageHashes,
    'compatibility.compatiblePreviousPackageHashes',
    1_000,
    (item, label) => hash(item, label),
  )
  const allowedLegacy = ['open-world-v1', 'adventure-v1', 'open-world-evolution-v1'] as const
  const legacyInputKinds = uniqueStrings(
    compatibility.legacyInputKinds,
    'compatibility.legacyInputKinds',
    allowedLegacy.length,
    (item, label) => {
      const parsed = text(item, label, 100) as typeof allowedLegacy[number]
      if (!allowedLegacy.includes(parsed)) fail(((sfDetailP014)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP014} 无效`,{p0:sfDetailP014}))(sfCopyParameter(label)))
      return parsed
    },
  ) as TextOpenWorldRuntimePackageV1['compatibility']['legacyInputKinds']
  if (compatibility.migrationPolicy !== 'old-release-pinned') fail(new SfProjectCopyText("/source_1ea8b26a085bb31f9e4f0566",'compatibility.migrationPolicy 无效'))

  return {
    schema: 'storyforge.text-open-world.runtime-package', version: 1,
    metadata: {
      packageKey: stableKey(metadata.packageKey, 'metadata.packageKey'),
      title: text(metadata.title, 'metadata.title', 2_000),
      description: text(metadata.description, 'metadata.description', 20_000, true),
      contentLanguage,
      rulesetKey: stableKey(metadata.rulesetKey, 'metadata.rulesetKey'),
      rulesetVersion: integer(metadata.rulesetVersion, 'metadata.rulesetVersion', 1, 1_000),
    },
    sourceManifest: {
      kind: source.kind,
      sourceKey: stableKey(source.sourceKey, 'sourceManifest.sourceKey'),
      sourceVersion: integer(source.sourceVersion, 'sourceManifest.sourceVersion', 1, 1_000_000),
      contentHash: hash(source.contentHash, 'sourceManifest.contentHash'),
      selectionHash: hash(source.selectionHash, 'sourceManifest.selectionHash'),
      resourceHashes,
    },
    experienceContract: {
      corePromise: text(experience.corePromise, 'experienceContract.corePromise', 5_000),
      coreGoal: text(experience.coreGoal, 'experienceContract.coreGoal', 5_000),
      freedomBoundary: text(experience.freedomBoundary, 'experienceContract.freedomBoundary', 5_000),
      mainlinePolicy: 'strict-sequence',
      endingCount: integer(experience.endingCount, 'experienceContract.endingCount', 1, 100),
      requiredPlayMinutes: range(experience.requiredPlayMinutes, 'experienceContract.requiredPlayMinutes'),
      optionalInventoryMinutes: range(experience.optionalInventoryMinutes, 'experienceContract.optionalInventoryMinutes'),
    },
    calibration: parseTextOpenWorldCalibrationConfigV1(root.calibration),
    modules,
    mediaManifest: { version: 1, slotKeys, requiredSlotKeys },
    qualityManifest: { version: 1, hardGateIds, softMetricIds, waivedMetricIds },
    compatibility: {
      minimumReaderVersion: integer(compatibility.minimumReaderVersion, 'compatibility.minimumReaderVersion', 1, 1_000),
      compatiblePreviousPackageHashes,
      legacyInputKinds,
      migrationPolicy: 'old-release-pinned',
    },
  }
}
