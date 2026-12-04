import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TtrpgMediaManifestV1,
  TtrpgRuntimeMediaAudienceV1,
  TtrpgRuntimeMediaKindV1,
  TtrpgVisualBibleV1,
} from '../types'
import { TTRPG_RUNTIME_MEDIA_KINDS_V1 } from '../types'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_122c55a6d5f1c820dd2c707a", `[ttrpg-media] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort(); const expected = [...keys].sort()
  if (actual.length !== expected.length || expected.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const result = value.trim().normalize('NFC')
  if (!result || result.length > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP04} 为空或过长`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return result
}
function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 200)
  if (!KEY.test(result)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP05} 不是稳定 key`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return result
}
function strings(value: unknown, label: string | SfProjectCopyFragment, maximum = 256): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP06} 必须是有界数组`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  const result = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000))
  if (new Set(result).size !== result.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP07} 不允许重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return result
}
function keys(value: unknown, label: string | SfProjectCopyFragment, maximum = 256): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail(((sfDetailP08)=>new SfProjectCopyText("/source_2da57908d5d3ba4d8c0a323b",`${sfDetailP08} 必须是有界数组`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  const result = value.map((item, index) => key(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(result).size !== result.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP09} 不允许重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return result
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP010)=>new SfProjectCopyText("/source_4da90a89eca9fd4eda5b6061",`${sfDetailP010} 整数无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  return Number(value)
}
function optionalDimension(value: unknown, label: string | SfProjectCopyFragment): number | null {
  return value == null ? null : integer(value, label, 64, 8_192)
}

export function parseTtrpgVisualBibleV1(input: unknown, expected?: {
  characterKeys?: ReadonlySet<string>
  locationKeys?: ReadonlySet<string>
}): TtrpgVisualBibleV1 {
  const root = object(input, 'visualBible')
  exact(root, ['schema', 'version', 'style', 'characters', 'locations', 'provenancePolicy'], 'visualBible')
  if (root.schema !== 'storyforge.ttrpg-visual-bible' || root.version !== 1) fail(new SfProjectCopyText("/source_9a96ba4b211236bfdf8c07c5",'visualBible schema/version 无效'))
  const style = object(root.style, 'visualBible.style')
  exact(style, ['description', 'medium', 'composition', 'colorPalette', 'era', 'prohibitedElements', 'referenceLicense'], 'visualBible.style')
  text(style.description, 'visualBible.style.description')
  text(style.medium, 'visualBible.style.medium', 500)
  text(style.composition, 'visualBible.style.composition', 1_000)
  strings(style.colorPalette, 'visualBible.style.colorPalette', 32)
  text(style.era, 'visualBible.style.era', 500)
  strings(style.prohibitedElements, 'visualBible.style.prohibitedElements', 100)
  text(style.referenceLicense, 'visualBible.style.referenceLicense', 500)
  if (!Array.isArray(root.characters) || root.characters.length > 256) fail(new SfProjectCopyText("/source_ea2f04d5e2d85ccc79fe24c6",'visualBible.characters 无效'))
  const characterKeys = root.characters.map((raw, index) => {
    const row = object(raw, `visualBible.characters[${index}]`)
    exact(row, ['characterKey', 'identityPrompt', 'silhouette', 'attire', 'markers', 'colorPalette', 'expressionBaselines', 'referenceAssetKeys'], `visualBible.characters[${index}]`)
    const characterKey = key(row.characterKey, 'visualBible.character.characterKey')
    if (expected?.characterKeys && !expected.characterKeys.has(characterKey)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_e500be955ff0c8aa7e827bc4",`视觉角色不属于 CampaignPack:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(characterKey)))
    text(row.identityPrompt, 'visualBible.character.identityPrompt')
    text(row.silhouette, 'visualBible.character.silhouette', 2_000)
    text(row.attire, 'visualBible.character.attire', 2_000)
    strings(row.markers, 'visualBible.character.markers', 64)
    strings(row.colorPalette, 'visualBible.character.colorPalette', 32)
    keys(row.referenceAssetKeys, 'visualBible.character.referenceAssetKeys', 100)
    if (!Array.isArray(row.expressionBaselines) || row.expressionBaselines.length < 1 || row.expressionBaselines.length > 32) {
      fail(((sfDetailP012)=>new SfProjectCopyText("/source_b8f5790ecad1a770a44661a1",`视觉角色必须有表情基线:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(characterKey)))
    }
    const expressions = row.expressionBaselines.map((rawExpression, expressionIndex) => {
      const expression = object(rawExpression, `visualBible.character.expression[${expressionIndex}]`)
      exact(expression, ['expressionKey', 'prompt'], 'visualBible.character.expression')
      text(expression.prompt, 'visualBible.character.expression.prompt', 2_000)
      return key(expression.expressionKey, 'visualBible.character.expression.expressionKey')
    })
    if (new Set(expressions).size !== expressions.length) fail(((sfDetailP013)=>new SfProjectCopyText("/source_abc1778adec7de7a96a07f1a",`视觉角色表情 key 重复:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(characterKey)))
    return characterKey
  })
  if (new Set(characterKeys).size !== characterKeys.length) fail(new SfProjectCopyText("/source_27a95b9a299150463fd9f99c",'visualBible.characters key 重复'))
  if (!Array.isArray(root.locations) || root.locations.length > 512) fail(new SfProjectCopyText("/source_bde4215a1b3a86ab58d01c85",'visualBible.locations 无效'))
  const locationKeys = root.locations.map((raw, index) => {
    const row = object(raw, `visualBible.locations[${index}]`)
    exact(row, ['locationKey', 'identityPrompt', 'architecture', 'weather', 'timeOfDay', 'lighting', 'anchors', 'referenceAssetKeys'], `visualBible.locations[${index}]`)
    const locationKey = key(row.locationKey, 'visualBible.location.locationKey')
    if (expected?.locationKeys && !expected.locationKeys.has(locationKey)) fail(((sfDetailP014)=>new SfProjectCopyText("/source_c69d187d6403b9cb2ea86be3",`视觉地点不属于 CampaignPack:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(locationKey)))
    text(row.identityPrompt, 'visualBible.location.identityPrompt')
    text(row.architecture, 'visualBible.location.architecture', 2_000)
    text(row.weather, 'visualBible.location.weather', 500)
    text(row.timeOfDay, 'visualBible.location.timeOfDay', 500)
    text(row.lighting, 'visualBible.location.lighting', 1_000)
    strings(row.anchors, 'visualBible.location.anchors', 64)
    keys(row.referenceAssetKeys, 'visualBible.location.referenceAssetKeys', 100)
    return locationKey
  })
  if (new Set(locationKeys).size !== locationKeys.length) fail(new SfProjectCopyText("/source_7f1f274ea3b2abbcf938237f",'visualBible.locations key 重复'))
  const provenance = object(root.provenancePolicy, 'visualBible.provenancePolicy')
  exact(provenance, ['rightsPolicyVersion', 'allowedSources', 'requirePromptReceipt', 'requireHumanAdoptionForRelease'], 'visualBible.provenancePolicy')
  key(provenance.rightsPolicyVersion, 'visualBible.provenancePolicy.rightsPolicyVersion')
  strings(provenance.allowedSources, 'visualBible.provenancePolicy.allowedSources', 32)
  if (typeof provenance.requirePromptReceipt !== 'boolean' || typeof provenance.requireHumanAdoptionForRelease !== 'boolean') {
    fail(new SfProjectCopyText("/source_84392ef6bfd4847b398ab8f4",'visualBible provenance boolean 无效'))
  }
  return structuredClone(root) as unknown as TtrpgVisualBibleV1
}

export function parseTtrpgMediaManifestV1(input: unknown, expected?: {
  targetRefs?: ReadonlySet<string>
}): TtrpgMediaManifestV1 {
  const root = object(input, 'mediaManifest')
  exact(root, ['schema', 'version', 'slots', 'runtimePolicy'], 'mediaManifest')
  if (root.schema !== 'storyforge.ttrpg-media-manifest' || root.version !== 1) fail(new SfProjectCopyText("/source_b9ad9dfa7e51f01f9176e486",'mediaManifest schema/version 无效'))
  if (!Array.isArray(root.slots) || root.slots.length > 4_096) fail(new SfProjectCopyText("/source_46387aa1b5ab6d4ea72279ca",'mediaManifest.slots 无效'))
  const slotKeys = root.slots.map((raw, index) => {
    const row = object(raw, `mediaManifest.slots[${index}]`)
    exact(row, ['slotKey', 'kind', 'targetRef', 'audience', 'productionRequired', 'assetKey', 'fallbackText', 'altText', 'promptTemplate', 'width', 'height'], `mediaManifest.slots[${index}]`)
    const slotKey = key(row.slotKey, 'mediaManifest.slot.slotKey')
    if (!TTRPG_RUNTIME_MEDIA_KINDS_V1.includes(row.kind as TtrpgRuntimeMediaKindV1)) fail(((sfDetailP015)=>new SfProjectCopyText("/source_60634ec809f544aaf6b58534",`媒资槽 kind 无效:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(slotKey)))
    const targetRef = key(row.targetRef, 'mediaManifest.slot.targetRef')
    if (expected?.targetRefs && !expected.targetRefs.has(targetRef)) fail(((sfDetailP016)=>new SfProjectCopyText("/source_55a2ae466c2bf50121f883cc",`媒资槽目标不属于 CampaignPack:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(targetRef)))
    if (!['public', 'party', 'private', 'gm-only'].includes(String(row.audience) as TtrpgRuntimeMediaAudienceV1)) fail(((sfDetailP017)=>new SfProjectCopyText("/source_29083502de47fb8a73c5f913",`媒资槽 audience 无效:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(slotKey)))
    if (typeof row.productionRequired !== 'boolean') fail(((sfDetailP018)=>new SfProjectCopyText("/source_446fa392e0e472a4bf3d3de2",`媒资槽 productionRequired 无效:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(slotKey)))
    if (row.assetKey != null) key(row.assetKey, 'mediaManifest.slot.assetKey')
    text(row.fallbackText, 'mediaManifest.slot.fallbackText')
    text(row.altText, 'mediaManifest.slot.altText', 2_000)
    text(row.promptTemplate, 'mediaManifest.slot.promptTemplate')
    optionalDimension(row.width, 'mediaManifest.slot.width')
    optionalDimension(row.height, 'mediaManifest.slot.height')
    return slotKey
  })
  if (new Set(slotKeys).size !== slotKeys.length) fail(new SfProjectCopyText("/source_4d8664c701ffd4398a03dec3",'mediaManifest slotKey 重复'))
  const policy = object(root.runtimePolicy, 'mediaManifest.runtimePolicy')
  exact(policy, ['enabled', 'networkPolicy', 'maximumSessionCostUsd', 'maximumConcurrentRequests', 'maximumAttempts', 'maximumGeneratedAssets', 'allowProviderFallback'], 'mediaManifest.runtimePolicy')
  if (typeof policy.enabled !== 'boolean' || !['any', 'wifi-only', 'disabled'].includes(String(policy.networkPolicy))
    || typeof policy.maximumSessionCostUsd !== 'number' || !Number.isFinite(policy.maximumSessionCostUsd)
    || policy.maximumSessionCostUsd < 0 || policy.maximumSessionCostUsd > 10_000
    || typeof policy.allowProviderFallback !== 'boolean') fail(new SfProjectCopyText("/source_77dfbec47ee5ddfbcd43da1f",'mediaManifest.runtimePolicy 无效'))
  integer(policy.maximumConcurrentRequests, 'runtimePolicy.maximumConcurrentRequests', 1, 16)
  integer(policy.maximumAttempts, 'runtimePolicy.maximumAttempts', 1, 10)
  integer(policy.maximumGeneratedAssets, 'runtimePolicy.maximumGeneratedAssets', 0, 4_096)
  if (!policy.enabled && policy.maximumGeneratedAssets !== 0) fail(new SfProjectCopyText("/source_5984512a8f0fd80ffd11a3c0",'禁用运行时媒资时 maximumGeneratedAssets 必须为 0'))
  return structuredClone(root) as unknown as TtrpgMediaManifestV1
}

export function avgMediaKindForTtrpgRuntimeV1(kind: TtrpgRuntimeMediaKindV1) {
  if (kind === 'scene') return 'background' as const
  if (kind === 'character-portrait') return 'character-pose' as const
  if (kind === 'character-expression') return 'character-expression' as const
  return 'ui' as const
}
