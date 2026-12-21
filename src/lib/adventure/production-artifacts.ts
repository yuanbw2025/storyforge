import { joinProjectCopyMessages, ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  AdventureAbilityRoleV2,
  AdventureResourceRoleV2,
  TextAdventureProductionBriefV1,
} from '../types'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_f307b636416f446e47c840af", `[text-adventure-production-artifact] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const expected = [...keys].sort()
  const actual = Object.keys(value).sort()
  if (expected.length !== actual.length || expected.some((key, index) => key !== actual[index])) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 4_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const parsed = text(value, label, 200)
  if (!KEY.test(parsed)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_0efe6b06abd8fcb0c703451f",`${sfDetailP04} 不是稳定 key`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return parsed
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return Number(value)
}

function bool(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') fail(((sfDetailP06)=>new SfProjectCopyText("/source_33300df302e1bfe6ca19aa2e",`${sfDetailP06} 必须是布尔值`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    const received = typeof value === 'string' ? JSON.stringify(value.slice(0, 200)) : typeof value
    fail(((sfDetailP07,sfDetailP12,sfDetailP2)=>new SfProjectCopyText("/source_f045da3a49788f6211d7ec63",`${sfDetailP07} 枚举无效 received=${sfDetailP12} allowed=${sfDetailP2}`,{p0:sfDetailP07,p1:sfDetailP12,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(received),sfCopyParameter(allowed.join(','))))
  }
  return value as T
}

function textArray(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): string[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) fail(((sfDetailP08)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP08} 数量无效`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  const parsed = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 500))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP09} 不允许重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return parsed
}

function array(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): unknown[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    fail(((sfDetailP010)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP010} 数量无效`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  }
  return value
}

export interface TextAdventureArchitectureLocationV1 {
  title: string
  description: string
  tags: string[]
}

export interface TextAdventureArchitectureAreaV1 {
  title: string
  description: string
  locations: TextAdventureArchitectureLocationV1[]
}

export interface TextAdventureArchitectureRegionV1 {
  title: string
  description: string
  areas: TextAdventureArchitectureAreaV1[]
}

export interface TextAdventureArchitectureArtifactV1 {
  schema: 'storyforge.text-adventure-architecture-artifact'
  version: 1
  title: string
  premise: string
  emotionalPromise: string
  themes: string[]
  regions: TextAdventureArchitectureRegionV1[]
  visualBible: {
    style: string
    palette: string[]
    compositionRules: string[]
    characterAnchorNotes: string[]
  }
}

export function parseTextAdventureArchitectureArtifactV1(
  value: unknown,
  brief: TextAdventureProductionBriefV1,
): TextAdventureArchitectureArtifactV1 {
  const row = record(value, 'architecture')
  exactKeys(row, [
    'schema', 'version', 'title', 'premise', 'emotionalPromise', 'themes', 'regions', 'visualBible',
  ], 'architecture')
  if (row.schema !== 'storyforge.text-adventure-architecture-artifact' || row.version !== 1
    || !Array.isArray(row.regions)) fail(new SfProjectCopyText("/source_5a182c5ab7c8a5a98aef8f4e",'architecture schema/regions 无效'))
  const regions = row.regions.map((value, regionIndex) => {
    const region = record(value, `regions[${regionIndex}]`)
    exactKeys(region, ['title', 'description', 'areas'], `regions[${regionIndex}]`)
    if (!Array.isArray(region.areas) || region.areas.length < 1 || region.areas.length > 12) {
      fail(((sfDetailP011)=>new SfProjectCopyText("/source_c68a124b6793552f4f340c70",`regions[${sfDetailP011}].areas 数量无效`,{p0:sfDetailP011}))(sfCopyParameter(regionIndex)))
    }
    const areas = region.areas.map((value, areaIndex) => {
      const area = record(value, `regions[${regionIndex}].areas[${areaIndex}]`)
      exactKeys(area, ['title', 'description', 'locations'], `regions[${regionIndex}].areas[${areaIndex}]`)
      if (!Array.isArray(area.locations) || area.locations.length < 1 || area.locations.length > 16) {
        fail(((sfDetailP012,sfDetailP13)=>new SfProjectCopyText("/source_a5aa7cd89ee32244e18fe2bb",`regions[${sfDetailP012}].areas[${sfDetailP13}].locations 数量无效`,{p0:sfDetailP012,p1:sfDetailP13}))(sfCopyParameter(regionIndex),sfCopyParameter(areaIndex)))
      }
      return {
        title: text(area.title, `regions[${regionIndex}].areas[${areaIndex}].title`, 300),
        description: text(area.description, `regions[${regionIndex}].areas[${areaIndex}].description`),
        locations: area.locations.map((value, locationIndex) => {
          const location = record(value, `location[${locationIndex}]`)
          exactKeys(location, ['title', 'description', 'tags'], `location[${locationIndex}]`)
          return {
            title: text(location.title, `location[${locationIndex}].title`, 300),
            description: text(location.description, `location[${locationIndex}].description`),
            tags: textArray(location.tags, `location[${locationIndex}].tags`, 1, 12),
          }
        }),
      }
    })
    return {
      title: text(region.title, `regions[${regionIndex}].title`, 300),
      description: text(region.description, `regions[${regionIndex}].description`),
      areas,
    }
  })
  const areaCount = regions.reduce((sum, region) => sum + region.areas.length, 0)
  const locationCount = regions.reduce((sum, region) => (
    sum + region.areas.reduce((areaSum, area) => areaSum + area.locations.length, 0)
  ), 0)
  if (regions.length < brief.narrative.targetRegionCount
    || areaCount < brief.narrative.targetAreaCount
    || locationCount < brief.narrative.targetLocationCount) {
    fail(((sfDetailP013,sfDetailP14,sfDetailP22)=>new SfProjectCopyText("/source_38d23188935b9535fc8227df",`空间规模不足:regions=${sfDetailP013},areas=${sfDetailP14},locations=${sfDetailP22}`,{p0:sfDetailP013,p1:sfDetailP14,p2:sfDetailP22}))(sfCopyParameter(regions.length),sfCopyParameter(areaCount),sfCopyParameter(locationCount)))
  }
  const visualBible = record(row.visualBible, 'visualBible')
  exactKeys(visualBible, ['style', 'palette', 'compositionRules', 'characterAnchorNotes'], 'visualBible')
  return {
    schema: 'storyforge.text-adventure-architecture-artifact', version: 1,
    title: text(row.title, 'title', 300), premise: text(row.premise, 'premise'),
    emotionalPromise: text(row.emotionalPromise, 'emotionalPromise'),
    themes: textArray(row.themes, 'themes', 1, 12), regions,
    visualBible: {
      style: text(visualBible.style, 'visualBible.style', 2_000),
      palette: textArray(visualBible.palette, 'visualBible.palette', 3, 8),
      compositionRules: textArray(visualBible.compositionRules, 'visualBible.compositionRules', 2, 12),
      characterAnchorNotes: textArray(visualBible.characterAnchorNotes, 'visualBible.characterAnchorNotes', 1, 12),
    },
  }
}

export interface TextAdventureSystemsArtifactV1 {
  schema: 'storyforge.text-adventure-systems-artifact'
  version: 1
  abilities: Array<{
    key: string
    title: string
    description: string
    role: AdventureAbilityRoleV2
    initial: number
    minimum: number
    maximum: number
  }>
  resources: Array<{
    key: string
    title: string
    description: string
    role: Exclude<AdventureResourceRoleV2, 'custom'>
    initial: number
    minimum: number
    maximum: number
  }>
  equipmentSlots: Array<{ key: string; title: string; acceptsTags: string[] }>
  starterEquipment: Array<{
    key: string
    title: string
    description: string
    slotKey: string
    tags: string[]
    modifierAbilityKey: string
    modifierDelta: number
  }>
}

export function parseTextAdventureSystemsArtifactV1(
  value: unknown,
  brief: TextAdventureProductionBriefV1,
): TextAdventureSystemsArtifactV1 {
  const row = record(value, 'systems')
  exactKeys(row, ['schema', 'version', 'abilities', 'resources', 'equipmentSlots', 'starterEquipment'], 'systems')
  if (row.schema !== 'storyforge.text-adventure-systems-artifact' || row.version !== 1
    || !Array.isArray(row.abilities) || !Array.isArray(row.resources)
    || !Array.isArray(row.equipmentSlots) || !Array.isArray(row.starterEquipment)) {
    fail(new SfProjectCopyText("/source_a65cab9838dcb0c0a35e359a",'systems schema/数组无效'))
  }
  const abilities = row.abilities.map((value, index) => {
    const item = record(value, `abilities[${index}]`)
    exactKeys(item, ['key', 'title', 'description', 'role', 'initial', 'minimum', 'maximum'], `abilities[${index}]`)
    const minimum = integer(item.minimum, `abilities[${index}].minimum`, 0, 10_000)
    const maximum = integer(item.maximum, `abilities[${index}].maximum`, minimum + 1, 10_000)
    const initial = integer(item.initial, `abilities[${index}].initial`, minimum, maximum)
    return {
      key: key(item.key, `abilities[${index}].key`), title: text(item.title, `abilities[${index}].title`, 200),
      description: text(item.description, `abilities[${index}].description`, 1_000),
      role: enumValue(item.role, ['stat', 'skill'], `abilities[${index}].role`), initial, minimum, maximum,
    }
  })
  if (!abilities.some(item => item.role === 'stat') || !abilities.some(item => item.role === 'skill')) {
    fail(new SfProjectCopyText("/source_1a7ad24436db2583e495cc30",'systems 必须同时包含 stat 和 skill'))
  }
  if (new Set(abilities.map(item => item.key)).size !== abilities.length) fail(new SfProjectCopyText("/source_56ca87ec87336862821f8aa5",'ability key 重复'))
  const resources = row.resources.map((value, index) => {
    const item = record(value, `resources[${index}]`)
    exactKeys(item, ['key', 'title', 'description', 'role', 'initial', 'minimum', 'maximum'], `resources[${index}]`)
    const minimum = integer(item.minimum, `resources[${index}].minimum`, 0, 10_000_000)
    const maximum = integer(item.maximum, `resources[${index}].maximum`, minimum + 1, 10_000_000)
    const initial = integer(item.initial, `resources[${index}].initial`, minimum, maximum)
    return {
      key: key(item.key, `resources[${index}].key`), title: text(item.title, `resources[${index}].title`, 200),
      description: text(item.description, `resources[${index}].description`, 1_000),
      role: enumValue(item.role, ['health', 'mana', 'stamina', 'experience', 'skill-points', 'currency', 'clock'], `resources[${index}].role`),
      initial, minimum, maximum,
    }
  })
  const roles = new Set(resources.map(item => item.role))
  if (brief.character.resourceRoles.some(role => !roles.has(role))) fail(new SfProjectCopyText("/source_079c17504a62d45041e11d83",'systems 缺少 Brief 要求的资源角色'))
  const health = resources.find(item => item.role === 'health')
  if (!health || health.initial <= health.minimum) {
    fail(new SfProjectCopyText("/source_b1a6f098efe1563c68ac7e1a",'health 初始值必须高于下限，确保失败推进能够安全结算代价'))
  }
  const clock = resources.find(item => item.role === 'clock')
  if (!clock || clock.initial !== 0 || clock.minimum !== 0) {
    fail(new SfProjectCopyText("/source_2c0a738f1ad7b402cca1d6b6",'clock 必须以分钟记录开局后经过时间，且 initial/minimum 必须为 0'))
  }
  const skillPoints = resources.find(item => item.role === 'skill-points')
  if (!skillPoints || skillPoints.minimum !== 0) {
    fail(new SfProjectCopyText("/source_146d49166213a6af72ca73c7",'skill-points minimum 必须为 0，确保成长点数能够完整分配'))
  }
  if (new Set(resources.map(item => item.key)).size !== resources.length
    || new Set(resources.map(item => item.role)).size !== resources.length) fail(new SfProjectCopyText("/source_3552c70529edc3ad38b4470b",'resource key/role 重复'))

  const abilityTitlesByRole = (role: 'stat' | 'skill') => abilities
    .filter(item => item.role === role)
    .map(item => item.title)
  const statTitles = abilityTitlesByRole('stat')
  const skillTitles = abilityTitlesByRole('skill')
  if (new Set(statTitles).size !== statTitles.length || new Set(skillTitles).size !== skillTitles.length) {
    fail(new SfProjectCopyText("/source_9e97bc05fcfa06a040c5ffbc",'同一能力角色内的 title 不允许重复'))
  }
  const missingStatLabels = brief.character.statLabels.filter(label => !statTitles.includes(label))
  if (missingStatLabels.length) {
    fail(((sfDetailP014)=>new SfProjectCopyText("/source_db98dc5af12dfcf587053b6f",`systems 缺少 Brief 要求的 stat 标签:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(missingStatLabels.join('、'))))
  }
  const missingSkillLabels = brief.character.skillLabels.filter(label => !skillTitles.includes(label))
  if (missingSkillLabels.length) {
    fail(((sfDetailP015)=>new SfProjectCopyText("/source_26f1c0b959b4e79e28258711",`systems 缺少 Brief 要求的 skill 标签:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(missingSkillLabels.join('、'))))
  }
  const equipmentSlots = row.equipmentSlots.map((value, index) => {
    const item = record(value, `equipmentSlots[${index}]`)
    exactKeys(item, ['key', 'title', 'acceptsTags'], `equipmentSlots[${index}]`)
    return {
      key: key(item.key, `equipmentSlots[${index}].key`), title: text(item.title, `equipmentSlots[${index}].title`, 200),
      acceptsTags: textArray(item.acceptsTags, `equipmentSlots[${index}].acceptsTags`, 1, 12),
    }
  })
  if (equipmentSlots.length < 2 || new Set(equipmentSlots.map(item => item.key)).size !== equipmentSlots.length) {
    fail(new SfProjectCopyText("/source_a56cab639839ac59fba414c5",'equipmentSlots 数量或 key 无效'))
  }
  if (new Set(equipmentSlots.map(item => item.title)).size !== equipmentSlots.length) {
    fail(new SfProjectCopyText("/source_8a8f531d58a33fe69f9600d2",'equipmentSlot title 不允许重复'))
  }
  const missingEquipmentSlotLabels = brief.character.equipmentSlotLabels
    .filter(label => !equipmentSlots.some(slot => slot.title === label))
  if (missingEquipmentSlotLabels.length) {
    fail(((sfDetailP016)=>new SfProjectCopyText("/source_e758baa3f957a15657de6f1d",`systems 缺少 Brief 要求的装备槽:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(missingEquipmentSlotLabels.join('、'))))
  }
  const slotKeys = new Set(equipmentSlots.map(item => item.key))
  const abilityKeys = new Set(abilities.map(item => item.key))
  const starterEquipment = row.starterEquipment.map((value, index) => {
    const item = record(value, `starterEquipment[${index}]`)
    exactKeys(item, [
      'key', 'title', 'description', 'slotKey', 'tags', 'modifierAbilityKey', 'modifierDelta',
    ], `starterEquipment[${index}]`)
    const parsed = {
      key: key(item.key, `starterEquipment[${index}].key`), title: text(item.title, `starterEquipment[${index}].title`, 200),
      description: text(item.description, `starterEquipment[${index}].description`, 1_000),
      slotKey: key(item.slotKey, `starterEquipment[${index}].slotKey`),
      tags: textArray(item.tags, `starterEquipment[${index}].tags`, 1, 12),
      modifierAbilityKey: key(item.modifierAbilityKey, `starterEquipment[${index}].modifierAbilityKey`),
      modifierDelta: integer(item.modifierDelta, `starterEquipment[${index}].modifierDelta`, 1, 100),
    }
    if (!slotKeys.has(parsed.slotKey) || !abilityKeys.has(parsed.modifierAbilityKey)) {
      fail(((sfDetailP017)=>new SfProjectCopyText("/source_f38bb336f51c8eae1c739f7b",`starterEquipment[${sfDetailP017}] 引用不存在槽位或能力`,{p0:sfDetailP017}))(sfCopyParameter(index)))
    }
    const slot = equipmentSlots.find(candidate => candidate.key === parsed.slotKey)!
    if (!parsed.tags.some(tag => slot.acceptsTags.includes(tag))) fail(((sfDetailP018)=>new SfProjectCopyText("/source_84253c442d3a8a19a30f077d",`starterEquipment[${sfDetailP018}] 标签与槽位不兼容`,{p0:sfDetailP018}))(sfCopyParameter(index)))
    return parsed
  })
  if (!starterEquipment.length || new Set(starterEquipment.map(item => item.key)).size !== starterEquipment.length) {
    fail(new SfProjectCopyText("/source_29fe1fccf5cdafa68994eb6e",'starterEquipment 必须非空且 key 唯一'))
  }
  return {
    schema: 'storyforge.text-adventure-systems-artifact', version: 1,
    abilities, resources, equipmentSlots, starterEquipment,
  }
}

export interface TextAdventureQuestBundleArtifactV2 {
  schema: 'storyforge.text-adventure-quest-bundle-artifact'
  version: 2
  bundleKind: 'side' | 'ambient'
  entries: Array<{
    key: string
    title: string
    description: string
    hook: string
    stages: Array<{
      key: string
      title: string
      objective: string
      locationOrdinal: number
      actionKind: 'inspect' | 'attempt' | 'use' | 'quest-action'
      abilityKey: string
      difficulty: number
      successText: string
      costlySuccessText: string
      failureText: string
      timeCostMinutes: number
    }>
    rewardExperience: number
    rewardCurrency: number
  }>
}

export const TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_V1 = [
  'causality', 'playerAgency', 'routeDifferentiation', 'pacing', 'setupPayoff',
  'characterMotivation', 'emotionalImpact',
] as const

export type TextAdventureQualityReviewScoreKeyV1 =
  typeof TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_V1[number]

export const TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1 = [
  'structure', 'act-1', 'act-2', 'act-3',
] as const

export type TextAdventureQualityReviewScopeV1 =
  typeof TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1[number]

export const TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1 = {
  structure: ['causality', 'routeDifferentiation', 'setupPayoff', 'characterMotivation'],
  'act-1': [
    'causality', 'playerAgency', 'routeDifferentiation', 'pacing',
    'characterMotivation', 'emotionalImpact',
  ],
  'act-2': [
    'causality', 'playerAgency', 'routeDifferentiation', 'pacing',
    'characterMotivation', 'emotionalImpact',
  ],
  'act-3': [
    'causality', 'playerAgency', 'routeDifferentiation', 'pacing',
    'characterMotivation', 'emotionalImpact',
  ],
} as const satisfies Record<TextAdventureQualityReviewScopeV1, readonly TextAdventureQualityReviewScoreKeyV1[]>

export type TextAdventureQualityReviewArtifactKeyV1 =
  | 'content.story-bible' | 'content.cast-bible' | 'content.adventure-architecture'
  | 'content.narrative-arc-plan' | 'content.ending-route-plan'
  | 'content.main-quest-plan' | 'content.quest-script'
  | 'content.scene-script.act-1' | 'content.scene-script.act-2' | 'content.scene-script.act-3'
  | 'content.dialogue-pass.act-1' | 'content.dialogue-pass.act-2' | 'content.dialogue-pass.act-3'
  | 'content.narrative' | 'content.product-module'
  | 'content.adventure-side-quests' | 'content.adventure-ambient-events'

export interface TextAdventureQualityReviewIssueV1 {
  severity: 'warning' | 'blocking'
  artifactKey: TextAdventureQualityReviewArtifactKeyV1
  detail: string
  recommendation: string
}

export interface TextAdventureQualityReviewArtifactV1 {
  schema: 'storyforge.text-adventure-quality-review-artifact'
  version: 1
  scores: {
    causality: number
    playerAgency: number
    routeDifferentiation: number
    pacing: number
    setupPayoff: number
    characterMotivation: number
    emotionalImpact: number
  }
  issues: TextAdventureQualityReviewIssueV1[]
  passed: boolean
}

/**
 * Private per-scope evidence produced by the four independent Continuity
 * Editor Runs. The public review contract above intentionally remains stable;
 * a deterministic task aggregates these bounded scorecards after all Runs
 * have durable receipts.
 */
export interface TextAdventureQualityReviewBatchArtifactV1 {
  schema: 'storyforge.text-adventure-quality-review-batch-artifact'
  version: 1
  scope: TextAdventureQualityReviewScopeV1
  scores: Partial<Record<TextAdventureQualityReviewScoreKeyV1, number>>
  issues: TextAdventureQualityReviewIssueV1[]
  passed: boolean
}

/**
 * Each supplemental stage compiles into one deterministic action. Validate
 * the player-facing stage against its own location instead of forcing a real
 * multi-stage side quest into a single-location summary.
 */
export function validateTextAdventureQuestBundleLocationAnchorsV2(
  bundle: TextAdventureQuestBundleArtifactV2,
  locationTitles: readonly string[],
): string[] {
  return textAdventureQuestBundleAnchorDiagnosticsV2(bundle, locationTitles).map(item => item.original)
}

function textAdventureQuestBundleAnchorDiagnosticsV2(
  bundle: TextAdventureQuestBundleArtifactV2,
  locationTitles: readonly string[],
): SfProjectCopyText[] {
  if (!locationTitles.length) return [new SfProjectCopyText('/source_69d948ce2dc78ff33e19f8b0', '地点清单为空，无法核验任务发生地')]
  const issues: SfProjectCopyText[] = []
  bundle.entries.forEach((entry, index) => {
    entry.stages.forEach((stage, stageIndex) => {
      const assignedTitle = locationTitles[stage.locationOrdinal - 1]
      if (!assignedTitle) {
        issues.push(((p0, p1, p2, p3, p4) => new SfProjectCopyText('/source_7f2190d22d1051e1bfabe77c', `${p0}[${p1}].stages[${p2}] locationOrdinal=${p3} 超出地点清单上限 ${p4}`, { p0, p1, p2, p3, p4 }))(String(bundle.bundleKind), String(index), String(stageIndex), String(stage.locationOrdinal), String(locationTitles.length)))
        return
      }
      const actionSurface = [stage.title, stage.objective, stage.successText, stage.costlySuccessText, stage.failureText].join('\n')
      if (!actionSurface.includes(assignedTitle)) {
        issues.push(((p0, p1, p2, p3) => new SfProjectCopyText('/source_5ca726746b554388065968c0', `${p0}[${p1}].stages[${p2}] 未在阶段目标或结算文本中明确发生地「${p3}」`, { p0, p1, p2, p3 }))(String(bundle.bundleKind), String(index), String(stageIndex), String(assignedTitle)))
      }
      // Outcomes may legitimately point toward the next registered place. Only
      // the stage title/objective are authoritative for where this action is
      // performed; treating every future-place mention as a conflict would
      // reject valid fail-forward transitions.
      const decisiveSurface = [stage.title, stage.objective].join('\n')
      const conflictingTitles = locationTitles.filter((title, titleIndex) => (
        titleIndex !== stage.locationOrdinal - 1
        && title !== assignedTitle
        && !assignedTitle.includes(title)
        && decisiveSurface.includes(title)
      ))
      if (conflictingTitles.length) {
        issues.push(((p0, p1, p2, p3, p4) => new SfProjectCopyText('/source_c60c12ad48b77db6bdd712ec', `${p0}[${p1}].stages[${p2}] 绑定「${p3}」却把行动写在「${p4}」`, { p0, p1, p2, p3, p4 }))(String(bundle.bundleKind), String(index), String(stageIndex), String(assignedTitle), String([...new Set(conflictingTitles)].join('、'))))
      }
    })
  })
  return issues
}

export const TEXT_ADVENTURE_QUALITY_REVIEW_ARTIFACT_KEYS_V1: readonly TextAdventureQualityReviewArtifactKeyV1[] = [
  'content.story-bible', 'content.cast-bible', 'content.adventure-architecture',
  'content.narrative-arc-plan', 'content.ending-route-plan',
  'content.main-quest-plan', 'content.quest-script',
  'content.scene-script.act-1', 'content.scene-script.act-2', 'content.scene-script.act-3',
  'content.dialogue-pass.act-1', 'content.dialogue-pass.act-2', 'content.dialogue-pass.act-3',
  'content.narrative', 'content.product-module',
  'content.adventure-side-quests', 'content.adventure-ambient-events',
]

function parseTextAdventureQualityReviewIssuesV1(
  value: unknown,
  label: string,
  maximum = 100,
): TextAdventureQualityReviewIssueV1[] {
  if (!Array.isArray(value)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_7ddd06a0498c2c116eab5d92",`${sfDetailP019} 必须是数组`,{p0:sfDetailP019}))(sfCopyParameter(label)))
  const normalizeArtifactKey = (value: unknown, issueLabel: string) => {
    if (typeof value !== 'string') {
      return enumValue(value, TEXT_ADVENTURE_QUALITY_REVIEW_ARTIFACT_KEYS_V1, issueLabel)
    }
    // One OpenAI-compatible reviewer used this exact near-synonym for the
    // registered narrative-arc owner. It has a single unambiguous target and
    // changes no field/state authority, so normalize only this observed alias;
    // all other unknown roots continue to fail closed below.
    const exactAliases: Readonly<Record<string, TextAdventureQualityReviewArtifactKeyV1>> = {
      'content.adventure-arc-plan': 'content.narrative-arc-plan',
    }
    const aliased = exactAliases[value] ?? value
    // Reviewers sometimes append a field address (for example
    // `content.narrative.choices`) even though the contract asks for the
    // owning artifact key. A field address does not create a new artifact or
    // change repair ownership, so deterministically collapse only a path that
    // is rooted in one of the registered artifact keys. Unknown roots remain
    // fail-closed.
    const owner = [...TEXT_ADVENTURE_QUALITY_REVIEW_ARTIFACT_KEYS_V1]
      .sort((left, right) => right.length - left.length)
      .find(key => aliased === key || aliased.startsWith(`${key}.`) || aliased.startsWith(`${key}[`))
    return enumValue(owner ?? aliased, TEXT_ADVENTURE_QUALITY_REVIEW_ARTIFACT_KEYS_V1, issueLabel)
  }
  const issues = value.map((item, index) => {
    const issue = record(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    exactKeys(issue, ['severity', 'artifactKey', 'detail', 'recommendation'], sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
    return {
      severity: enumValue(issue.severity, ['warning', 'blocking'], sfCopyPath(["","[","].severity"],[sfCopyParameter(label),sfCopyParameter(index)])),
      artifactKey: normalizeArtifactKey(issue.artifactKey, `${label}[${index}].artifactKey`),
      detail: text(issue.detail, sfCopyPath(["","[","].detail"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000),
      recommendation: text(issue.recommendation, sfCopyPath(["","[","].recommendation"],[sfCopyParameter(label),sfCopyParameter(index)]), 2_000),
    }
  })
  if (issues.length > maximum) fail(((sfDetailP020)=>new SfProjectCopyText("/source_19715a1d295d4387b812e8b3",`${sfDetailP020} 超出上限`,{p0:sfDetailP020}))(sfCopyParameter(label)))
  return issues
}

export function parseTextAdventureQualityReviewArtifactV1(
  value: unknown,
): TextAdventureQualityReviewArtifactV1 {
  const row = record(value, 'qualityReview')
  exactKeys(row, ['schema', 'version', 'scores', 'issues', 'passed'], 'qualityReview')
  if (row.schema !== 'storyforge.text-adventure-quality-review-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_5a50e33f6195645d0edfa9d2",'qualityReview schema 无效'))
  }
  const scores = record(row.scores, 'qualityReview.scores')
  exactKeys(scores, TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_V1, 'qualityReview.scores')
  const parsedScores = Object.fromEntries(TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_V1.map(scoreKey => [
    scoreKey, integer(scores[scoreKey], `qualityReview.scores.${scoreKey}`, 1, 5),
  ])) as unknown as TextAdventureQualityReviewArtifactV1['scores']
  const issues = parseTextAdventureQualityReviewIssuesV1(row.issues, 'qualityReview.issues')
  // `passed` is a deterministic projection of the review evidence, not a
  // model-owned decision. Still require the model field to be a boolean so
  // malformed protocol cannot pass silently, then canonicalize it below.
  bool(row.passed, 'qualityReview.passed')
  const expectedPassed = !issues.some(issue => issue.severity === 'blocking')
    && Object.values(parsedScores).every(score => score >= 3)
  return {
    schema: 'storyforge.text-adventure-quality-review-artifact', version: 1,
    scores: parsedScores, issues, passed: expectedPassed,
  }
}

export function parseTextAdventureQualityReviewBatchArtifactV1(
  value: unknown,
  expectedScope?: TextAdventureQualityReviewScopeV1,
): TextAdventureQualityReviewBatchArtifactV1 {
  const row = record(value, 'qualityReviewBatch')
  // `passed` is a derived verdict rather than model-owned evidence. Accept
  // legacy candidates that still include it, but do not reject an otherwise
  // complete review merely because the provider omitted the redundant field.
  // Unknown fields remain fail-closed in both shapes.
  const hasPassed = Object.prototype.hasOwnProperty.call(row, 'passed')
  exactKeys(
    row,
    hasPassed
      ? ['schema', 'version', 'scope', 'scores', 'issues', 'passed']
      : ['schema', 'version', 'scope', 'scores', 'issues'],
    'qualityReviewBatch',
  )
  const scope = enumValue(
    row.scope,
    TEXT_ADVENTURE_QUALITY_REVIEW_SCOPES_V1,
    'qualityReviewBatch.scope',
  )
  if (row.schema !== 'storyforge.text-adventure-quality-review-batch-artifact' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_6b0ac279a3a6a250ae2c1c3c",'qualityReviewBatch schema 无效'))
  }
  if (expectedScope && scope !== expectedScope) {
    fail(((sfDetailP021,sfDetailP15)=>new SfProjectCopyText("/source_6af82db775ac356ed475679c",`qualityReviewBatch.scope 与任务不一致:${sfDetailP021}/${sfDetailP15}`,{p0:sfDetailP021,p1:sfDetailP15}))(sfCopyParameter(scope),sfCopyParameter(expectedScope)))
  }
  const scores = record(row.scores, 'qualityReviewBatch.scores')
  const scoreKeys = TEXT_ADVENTURE_QUALITY_REVIEW_SCORE_KEYS_BY_SCOPE_V1[scope]
  exactKeys(scores, scoreKeys, 'qualityReviewBatch.scores')
  const parsedScores = Object.fromEntries(scoreKeys.map(scoreKey => [
    scoreKey, integer(scores[scoreKey], `qualityReviewBatch.scores.${scoreKey}`, 1, 5),
  ])) as TextAdventureQualityReviewBatchArtifactV1['scores']
  const issues = parseTextAdventureQualityReviewIssuesV1(row.issues, 'qualityReviewBatch.issues', 20)
  if (hasPassed) bool(row.passed, 'qualityReviewBatch.passed')
  const expectedPassed = !issues.some(issue => issue.severity === 'blocking')
    && Object.values(parsedScores).every(score => score >= 3)
  return {
    schema: 'storyforge.text-adventure-quality-review-batch-artifact',
    version: 1,
    scope,
    scores: parsedScores,
    issues,
    passed: expectedPassed,
  }
}

export function parseTextAdventureQuestBundleArtifactV2(
  value: unknown,
  expectedKind: TextAdventureQuestBundleArtifactV2['bundleKind'],
  expectedCount: number,
  locationTitles: readonly string[] = [],
  allowedAbilityKeys: readonly string[] = [],
): TextAdventureQuestBundleArtifactV2 {
  const row = record(value, ((sfDetailP022)=>new SfProjectCopyText("/source_db4bd3050f564e358dce1c34",`${sfDetailP022}Bundle`,{p0:sfDetailP022}))(sfCopyParameter(expectedKind)))
  exactKeys(row, ['schema', 'version', 'bundleKind', 'entries'], ((sfDetailP023)=>new SfProjectCopyText("/source_db4bd3050f564e358dce1c34",`${sfDetailP023}Bundle`,{p0:sfDetailP023}))(sfCopyParameter(expectedKind)))
  if (row.schema !== 'storyforge.text-adventure-quest-bundle-artifact' || row.version !== 2
    || row.bundleKind !== expectedKind || !Array.isArray(row.entries)) fail(((sfDetailP024)=>new SfProjectCopyText("/source_2b1a7f68297475e4f5347fb8",`${sfDetailP024}Bundle schema/kind 无效`,{p0:sfDetailP024}))(sfCopyParameter(expectedKind)))
  if (row.entries.length < expectedCount || row.entries.length > Math.max(expectedCount, 32)) {
    fail(((sfDetailP025,sfDetailP16)=>new SfProjectCopyText("/source_13d1b4336893dd84e160c7cf",`${sfDetailP025}Bundle 条目少于 Brief 目标:${sfDetailP16}`,{p0:sfDetailP025,p1:sfDetailP16}))(sfCopyParameter(expectedKind),sfCopyParameter(expectedCount)))
  }
  const entries = row.entries.map((value, index) => {
    const item = record(value, sfCopyPath(["","[","]"],[sfCopyParameter(expectedKind),sfCopyParameter(index)]))
    exactKeys(item, [
      'key', 'title', 'description', 'hook', 'stages', 'rewardExperience', 'rewardCurrency',
    ], sfCopyPath(["","[","]"],[sfCopyParameter(expectedKind),sfCopyParameter(index)]))
    const stages = array(
      item.stages,
      sfCopyPath(["","[","].stages"],[sfCopyParameter(expectedKind),sfCopyParameter(index)]),
      expectedKind === 'side' ? 2 : 1,
      expectedKind === 'side' ? 4 : 1,
    ).map((value, stageIndex) => {
      const stage = record(value, sfCopyPath(["","[","].stages[","]"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]))
      exactKeys(stage, [
        'key', 'title', 'objective', 'locationOrdinal', 'actionKind', 'abilityKey', 'difficulty',
        'successText', 'costlySuccessText', 'failureText', 'timeCostMinutes',
      ], sfCopyPath(["","[","].stages[","]"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]))
      return {
        key: key(stage.key, sfCopyPath(["","[","].stages[","].key"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)])),
        title: text(stage.title, sfCopyPath(["","[","].stages[","].title"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 300),
        objective: text(stage.objective, sfCopyPath(["","[","].stages[","].objective"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 2_000),
        locationOrdinal: integer(stage.locationOrdinal, sfCopyPath(["","[","].stages[","].locationOrdinal"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 1, 48),
        actionKind: enumValue(
          stage.actionKind,
          ['inspect', 'attempt', 'use', 'quest-action'],
          sfCopyPath(["","[","].stages[","].actionKind"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]),
        ),
        abilityKey: key(stage.abilityKey, sfCopyPath(["","[","].stages[","].abilityKey"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)])),
        difficulty: integer(stage.difficulty, sfCopyPath(["","[","].stages[","].difficulty"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 2, 30),
        successText: text(stage.successText, sfCopyPath(["","[","].stages[","].successText"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 8_000),
        costlySuccessText: text(stage.costlySuccessText, sfCopyPath(["","[","].stages[","].costlySuccessText"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 8_000),
        failureText: text(stage.failureText, sfCopyPath(["","[","].stages[","].failureText"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 8_000),
        timeCostMinutes: integer(stage.timeCostMinutes, sfCopyPath(["","[","].stages[","].timeCostMinutes"],[sfCopyParameter(expectedKind),sfCopyParameter(index),sfCopyParameter(stageIndex)]), 1, 120),
      }
    })
    if (new Set(stages.map(stage => stage.key)).size !== stages.length) {
      fail(((sfDetailP026,sfDetailP17)=>new SfProjectCopyText("/source_78d86309c212c7378a9b0202",`${sfDetailP026}[${sfDetailP17}].stages key 重复`,{p0:sfDetailP026,p1:sfDetailP17}))(sfCopyParameter(expectedKind),sfCopyParameter(index)))
    }
    if (expectedKind === 'side' && locationTitles.length > 1
      && new Set(stages.map(stage => stage.locationOrdinal)).size < 2) {
      fail(((sfDetailP027,sfDetailP18)=>new SfProjectCopyText("/source_0a4a1680abbe38b92ff2c7e6",`${sfDetailP027}[${sfDetailP18}] 多阶段支线至少跨越两个登记地点`,{p0:sfDetailP027,p1:sfDetailP18}))(sfCopyParameter(expectedKind),sfCopyParameter(index)))
    }
    return {
      key: key(item.key, sfCopyPath(["","[","].key"],[sfCopyParameter(expectedKind),sfCopyParameter(index)])), title: text(item.title, sfCopyPath(["","[","].title"],[sfCopyParameter(expectedKind),sfCopyParameter(index)]), 300),
      description: text(item.description, sfCopyPath(["","[","].description"],[sfCopyParameter(expectedKind),sfCopyParameter(index)])),
      hook: text(item.hook, sfCopyPath(["","[","].hook"],[sfCopyParameter(expectedKind),sfCopyParameter(index)]), 2_000),
      stages,
      rewardExperience: integer(item.rewardExperience, sfCopyPath(["","[","].rewardExperience"],[sfCopyParameter(expectedKind),sfCopyParameter(index)]), 0, 100_000),
      rewardCurrency: integer(item.rewardCurrency, sfCopyPath(["","[","].rewardCurrency"],[sfCopyParameter(expectedKind),sfCopyParameter(index)]), 0, 100_000),
    }
  })
  if (new Set(entries.map(item => item.key)).size !== entries.length) fail(((sfDetailP028)=>new SfProjectCopyText("/source_b7513df6af144c6c25c9857d",`${sfDetailP028}Bundle key 重复`,{p0:sfDetailP028}))(sfCopyParameter(expectedKind)))
  if (allowedAbilityKeys.length) {
    const allowed = new Set(allowedAbilityKeys)
    const invalid = entries.flatMap(entry => entry.stages.filter(stage => !allowed.has(stage.abilityKey)))
    if (invalid.length) {
      fail(((sfDetailP029,sfDetailP19)=>new SfProjectCopyText("/source_f74ed5110d93a297c9cc88b8",`${sfDetailP029}Bundle abilityKey 未登记:${sfDetailP19}`,{p0:sfDetailP029,p1:sfDetailP19}))(sfCopyParameter(expectedKind),sfCopyParameter(invalid.map(stage => stage.abilityKey).join(','))))
    }
  }
  const result: TextAdventureQuestBundleArtifactV2 = {
    schema: 'storyforge.text-adventure-quest-bundle-artifact', version: 2, bundleKind: expectedKind, entries,
  }
  if (locationTitles.length) {
    const locationIssues = textAdventureQuestBundleAnchorDiagnosticsV2(result, locationTitles)
    if (locationIssues.length) fail(((sfDetailP030,sfDetailP110)=>new SfProjectCopyText("/source_08eb02700d5308befc13911e",`${sfDetailP030}Bundle 地点锚点无效:${sfDetailP110}`,{p0:sfDetailP030,p1:sfDetailP110}))(sfCopyParameter(expectedKind),joinProjectCopyMessages(locationIssues, '；')))
  }
  return result
}
