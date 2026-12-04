import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgExecutableModule, avgRuntimeStage } from '../avg/executable-module'
import { requirePlayableProductRuntimePackage } from '../product-production/runtime-package'
import type { AnyProductRuntimePackage, AvgPlayableRuntimePackage } from '../types'
import { db } from '../db/schema'
import { hashProductProductionValueV2 } from '../product-production/hash'
import {
  parseProductReleaseManifest,
  verifyProductReleaseManifest,
  requirePlayableProductRuntimePackageV1,
} from '../product-production/runtime-package'
import type {
  AdventureProductRuntimePackageV1,
  ProductRelease,
  ProductRuntimePackageV1,
  CharacterInteractionProductRuntimePackageV1,
  PlayableTextOpenWorldProductRuntimePackageV1,
  TextOpenWorldProductRuntimePackageV1,
  AiTownProductRuntimePackageV1,
} from '../types'

export interface RuntimePlayerCharacterV2 {
  speakerKey: string
  name: string
  description: string
}

const TEXT_OPEN_WORLD_LEGACY_RUNTIME_KEYS = [
  'interaction', 'adventure', 'openWorldEvolution', 'openWorld',
] as const

export type TextOpenWorldRuntimePackageShapeV1 = 'legacy-only' | 'hybrid' | 'vnext-only'

/** Product-boundary shape guard; callers must not infer vNext-only from a partial legacy closure. */
export function classifyTextOpenWorldRuntimePackageShapeV1(value: unknown): TextOpenWorldRuntimePackageShapeV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new SfProjectCopyError("/source_5a63217f87b671c1220cd665", '[text-open-world] RuntimePackage 无效')
  }
  const runtimePackage = value as Record<string, unknown>
  if (runtimePackage.productType !== 'text-open-world') {
    throw new SfProjectCopyError("/source_0d858a562ea01dfae9e35042", '[text-open-world] 不是文字开放世界 RuntimePackage')
  }
  const legacyPresence = TEXT_OPEN_WORLD_LEGACY_RUNTIME_KEYS
    .filter(key => Object.prototype.hasOwnProperty.call(runtimePackage, key)).length
  if (legacyPresence > 0 && legacyPresence < TEXT_OPEN_WORLD_LEGACY_RUNTIME_KEYS.length) {
    throw new SfProjectCopyError("/source_7993e1c7ec5cb4ac026d40f7", '[text-open-world] 旧四运行模块必须完整存在或完整省略')
  }
  const hasVNext = Object.prototype.hasOwnProperty.call(runtimePackage, 'textOpenWorldVNext')
    && runtimePackage.textOpenWorldVNext != null
  if (legacyPresence === 0 && !hasVNext) {
    throw new SfProjectCopyError("/source_6a07853cddff3b1a3ff4803f", '[text-open-world] RuntimePackage 未提供可玩运行模块')
  }
  if (legacyPresence === 0) return 'vnext-only'
  return hasVNext ? 'hybrid' : 'legacy-only'
}

function preflightTextOpenWorldReleaseShape(value: string): void {
  let candidate: unknown
  try { candidate = JSON.parse(value) } catch { return }
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return
  const runtimePackage = (candidate as Record<string, unknown>).runtimePackage
  if (!runtimePackage || typeof runtimePackage !== 'object' || Array.isArray(runtimePackage)) return
  if ((runtimePackage as Record<string, unknown>).productType === 'text-open-world') {
    classifyTextOpenWorldRuntimePackageShapeV1(runtimePackage)
  }
}

/** Product-owned display names; runtime never reopens the source WorldRelease. */
export function runtimePackageSpeakerNames(runtimePackage: AnyProductRuntimePackage): Record<string, string> {
  const module = avgExecutableModule(runtimePackage)
  if (module) return Object.fromEntries(module.systemPlan.characters.map(character => [character.key, character.displayName]))
  return Object.fromEntries((runtimePackage.interaction?.profiles ?? []).flatMap(profile => [
    [profile.characterKey, profile.name],
    [profile.participantKey, profile.name],
  ]))
}

/** Resolve an unambiguous product-owned protagonist without reading world tables. */
export function runtimePackagePlayerCharacter(runtimePackage: ProductRuntimePackageV1): RuntimePlayerCharacterV2 | null {
  const profiles = runtimePackage.interaction?.profiles ?? []
  const candidates = profiles.filter(profile => /主角|玩家|核心/.test(profile.roleLabel))
  const selected = candidates.length === 1 ? candidates[0] : profiles.length === 1 ? profiles[0] : null
  return selected ? {
    speakerKey: selected.characterKey,
    name: selected.name,
    description: selected.initialKnowledge[0]?.content ?? selected.roleLabel,
  } : null
}

/**
 * Formal runtime release integrity check. The current ProductRelease is self-contained;
 * WorldRelease is lineage evidence and is deliberately not a runtime dependency.
 */
export async function assertProductReleaseUnchanged(productReleaseId: number, reader?: { ttrpgProtocol: 2 }): Promise<ProductRelease> {
  const release = await db.productReleases.get(productReleaseId)
  if (!release) throw new SfProjectCopyError("/source_d8a446fad443b57a5ed2a2e8", '[product-release] ProductRelease 不存在')
  const manifest = await verifyProductReleaseManifest(release.manifestJson, reader)
  if (release.productType !== manifest.productType
    || release.productType !== manifest.runtimePackage.productType) {
    throw new SfProjectCopyError("/source_d1ab1cefcd9fff7b2367f1ff", '[product-release] 发布根记录与冻结清单的产品身份不一致')
  }
  const contentHash = await hashProductProductionValueV2(manifest)
  if (contentHash !== release.contentHash) throw new SfProjectCopyError("/source_df8778ac389e9f03ea415bc3", '[product-release] ProductRelease 已被篡改')
  if (manifest.sourceWorldRelease.contentHash !== manifest.runtimePackage.sourceWorld.contentHash) {
    throw new SfProjectCopyError("/source_aa1d5a505fe1c25d75fad062", '[product-release] 世界来源谱系证据不一致')
  }
  return release
}

export function parseAnyProductReleaseManifest(value: string): ProductRuntimePackageV1 {
  return requirePlayableProductRuntimePackageV1(parseProductReleaseManifest(value).runtimePackage)
}

export function parseInteractionProductReleaseManifest(value: string): CharacterInteractionProductRuntimePackageV1 {
  const parsed = parseAnyProductReleaseManifest(value)
  if (parsed.productType !== 'character-interaction' || !parsed.interaction) {
    throw new SfProjectCopyError("/source_d558844def6b8a290b4a45bc", '[character-interaction] 不是当前角色互动 ProductRelease')
  }
  return parsed as CharacterInteractionProductRuntimePackageV1
}

export function parseAdventureProductReleaseManifest(value: string): AdventureProductRuntimePackageV1 {
  const parsed = parseAnyProductReleaseManifest(value)
  if (parsed.productType !== 'text-adventure' || !parsed.interaction || !parsed.adventure) {
    throw new SfProjectCopyError("/source_3c9accaad8baa207fd8a67b5", '[adventure] 不是当前文字冒险 ProductRelease')
  }
  return parsed as AdventureProductRuntimePackageV1
}

export function parseAdventureCapableProductReleaseManifest(
  value: string,
): AdventureProductRuntimePackageV1 | TextOpenWorldProductRuntimePackageV1 {
  const parsed = parseAnyProductReleaseManifest(value)
  if ((parsed.productType !== 'text-adventure' && parsed.productType !== 'text-open-world')
    || !parsed.interaction || !parsed.adventure) {
    throw new SfProjectCopyError("/source_eea56940a33c0d8f8599798c", '[adventure] 不是含冻结冒险模块的当前 ProductRelease')
  }
  return parsed as AdventureProductRuntimePackageV1 | TextOpenWorldProductRuntimePackageV1
}

export function parseAvgProductReleaseManifest(value: string): AvgPlayableRuntimePackage {
  const pkg = requirePlayableProductRuntimePackage(parseProductReleaseManifest(value).runtimePackage)
  if (pkg.productType !== 'avg' || !avgRuntimeStage(pkg)) throw new SfProjectCopyError("/source_39d18a677d4a2c8e1114dc07", '[avg] 不是可玩的 AVG 包')
  return pkg as AvgPlayableRuntimePackage
}

export function parseTextOpenWorldProductReleaseManifest(value: string): PlayableTextOpenWorldProductRuntimePackageV1 {
  preflightTextOpenWorldReleaseShape(value)
  const parsed = parseAnyProductReleaseManifest(value)
  if (parsed.productType !== 'text-open-world') {
    throw new SfProjectCopyError("/source_f92b0f117a6bd94d6a68ecb2", '[text-open-world] 不是当前文字开放世界 ProductRelease')
  }
  classifyTextOpenWorldRuntimePackageShapeV1(parsed)
  return parsed as PlayableTextOpenWorldProductRuntimePackageV1
}

export function parseAiTownProductReleaseManifest(value: string): AiTownProductRuntimePackageV1 {
  const parsed = parseAnyProductReleaseManifest(value)
  if (parsed.productType !== 'ai-town' || !parsed.interaction || !parsed.town) {
    throw new SfProjectCopyError("/source_03e81be24b01aa92945f3822", '[ai-town] 不是当前 AI 小镇 ProductRelease')
  }
  return parsed as AiTownProductRuntimePackageV1
}
