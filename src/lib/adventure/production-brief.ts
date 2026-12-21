import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  ProductProductionMediaProfileV1,
  ProductProductionScaleV1,
  TextAdventureProductionBriefV1,
} from '../types'

const REQUIRED_RESOURCE_ROLES: TextAdventureProductionBriefV1['character']['resourceRoles'] = [
  'health', 'mana', 'stamina', 'experience', 'skill-points', 'currency', 'clock',
]

/**
 * A commercial finite adventure needs enough distinct surfaces to communicate
 * its world, cast and turning points. Two generic images may be a prototype,
 * but cannot represent a community recommendation candidate.
 */
export function minimumTextAdventureCommercialImageCountV1(
  mode: TextAdventureProductionBriefV1['media']['mode'],
): number {
  if (mode === 'text-only') return 0
  if (mode === 'key-illustrations') return 12
  return 24
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_0f889031769a6b9a711e008e", `[text-adventure-production-brief] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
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

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}

function boolean(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') fail(((sfDetailP05)=>new SfProjectCopyText("/source_ffcc1906c85709f3851d8e6c",`${sfDetailP05} 必须是 boolean`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_4cf67ba1216c2dd752c87a4f",`${sfDetailP06} 枚举无效`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}

function textArray(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): string[] {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) fail(((sfDetailP07)=>new SfProjectCopyText("/source_8e3231629b05b4c3482cf1b0",`${sfDetailP07} 数量无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  const parsed = value.map((item, index) => text(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 120))
  if (new Set(parsed).size !== parsed.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_6415046bc7bd352d121bb35d",`${sfDetailP08} 不允许重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return parsed
}

export function parseTextAdventureProductionBriefV1(value: unknown): TextAdventureProductionBriefV1 {
  const row = record(value, 'textAdventure')
  exactKeys(row, [
    'schema', 'version', 'creationMode', 'sourceTreatment', 'narrative', 'character',
    'experience', 'media', 'confirmations',
  ], 'textAdventure')
  if (row.schema !== 'storyforge.text-adventure-production-brief' || row.version !== 1) {
    fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))
  }
  const narrative = record(row.narrative, 'narrative')
  exactKeys(narrative, [
    'structure', 'targetRegionCount', 'targetAreaCount', 'targetLocationCount', 'targetSceneCount',
    'mainQuestCount', 'targetSideQuestCount', 'targetAmbientEventCount', 'targetEndingCount',
    'minimumDistinctRoutes', 'choiceDensity', 'failForward',
  ], 'narrative')
  const parsedNarrative: TextAdventureProductionBriefV1['narrative'] = {
    structure: enumValue(narrative.structure, ['trunk-convergent-storylets'], 'narrative.structure'),
    targetRegionCount: integer(narrative.targetRegionCount, 'narrative.targetRegionCount', 1, 8),
    targetAreaCount: integer(narrative.targetAreaCount, 'narrative.targetAreaCount', 1, 24),
    targetLocationCount: integer(narrative.targetLocationCount, 'narrative.targetLocationCount', 2, 48),
    targetSceneCount: integer(narrative.targetSceneCount, 'narrative.targetSceneCount', 3, 80),
    mainQuestCount: integer(narrative.mainQuestCount, 'narrative.mainQuestCount', 1, 1) as 1,
    targetSideQuestCount: integer(narrative.targetSideQuestCount, 'narrative.targetSideQuestCount', 0, 16),
    targetAmbientEventCount: integer(narrative.targetAmbientEventCount, 'narrative.targetAmbientEventCount', 1, 32),
    targetEndingCount: integer(narrative.targetEndingCount, 'narrative.targetEndingCount', 2, 8),
    minimumDistinctRoutes: integer(narrative.minimumDistinctRoutes, 'narrative.minimumDistinctRoutes', 1, 8),
    choiceDensity: enumValue(narrative.choiceDensity, ['focused', 'balanced', 'dense'], 'narrative.choiceDensity'),
    failForward: boolean(narrative.failForward, 'narrative.failForward'),
  }
  if (parsedNarrative.targetAreaCount < parsedNarrative.targetRegionCount
    || parsedNarrative.targetLocationCount < parsedNarrative.targetAreaCount
    || parsedNarrative.targetSceneCount < parsedNarrative.targetLocationCount) {
    fail(new SfProjectCopyText("/source_8b3d986a586522c084d04d1d",'空间数量必须满足大区域 ≤ 区域 ≤ 地点 ≤ 场景'))
  }
  if (parsedNarrative.minimumDistinctRoutes > parsedNarrative.targetEndingCount) {
    fail(new SfProjectCopyText("/source_4cc153efe14d7d9a3499074c",'有效路线数不能超过结局数'))
  }

  const character = record(row.character, 'character')
  exactKeys(character, [
    'preset', 'statLabels', 'skillLabels', 'resourceRoles', 'equipmentSlotLabels', 'progressionEnabled',
  ], 'character')
  if (!Array.isArray(character.resourceRoles)) fail(new SfProjectCopyText("/source_2d21527ef8cd352b186d3ba9",'character.resourceRoles 必须是数组'))
  const resourceRoles = character.resourceRoles.map((item, index) => enumValue(
    item, REQUIRED_RESOURCE_ROLES, `character.resourceRoles[${index}]`,
  ))
  if (resourceRoles.join(',') !== REQUIRED_RESOURCE_ROLES.join(',')) {
    fail(new SfProjectCopyText("/source_dd61e5abcf376bc5c39a6237",'角色资源必须完整且按权威顺序登记'))
  }
  const parsedCharacter: TextAdventureProductionBriefV1['character'] = {
    preset: enumValue(character.preset, ['general-adventure-rpg'], 'character.preset'),
    statLabels: textArray(character.statLabels, 'character.statLabels', 4, 12),
    skillLabels: textArray(character.skillLabels, 'character.skillLabels', 2, 16),
    resourceRoles,
    equipmentSlotLabels: textArray(character.equipmentSlotLabels, 'character.equipmentSlotLabels', 2, 12),
    progressionEnabled: boolean(character.progressionEnabled, 'character.progressionEnabled'),
  }

  const experience = record(row.experience, 'experience')
  exactKeys(experience, [
    'perspective', 'consequenceVisibility', 'contentExpansion', 'emotionalTarget', 'endingCauseRecap',
  ], 'experience')
  const media = record(row.media, 'media')
  exactKeys(media, [
    'mode', 'characterAnchorsRequired', 'reviewBeforePublish', 'runtimeGeneration',
  ], 'media')
  const confirmations = record(row.confirmations, 'confirmations')
  exactKeys(confirmations, [
    'worldCanonBoundary', 'deterministicStateAuthority', 'genericCoreBoundary', 'mediaRights',
  ], 'confirmations')
  return {
    schema: 'storyforge.text-adventure-production-brief',
    version: 1,
    creationMode: enumValue(row.creationMode, ['quick', 'advanced'], 'creationMode'),
    sourceTreatment: enumValue(row.sourceTreatment, ['expand-sparse', 'adapt-rich', 'author-outline'], 'sourceTreatment'),
    narrative: parsedNarrative,
    character: parsedCharacter,
    experience: {
      perspective: enumValue(experience.perspective, ['second-person', 'first-person'], 'experience.perspective'),
      consequenceVisibility: enumValue(experience.consequenceVisibility, ['explicit', 'partial', 'hidden'], 'experience.consequenceVisibility'),
      contentExpansion: enumValue(experience.contentExpansion, ['required', 'preserve-source-depth'], 'experience.contentExpansion'),
      emotionalTarget: text(experience.emotionalTarget, 'experience.emotionalTarget', 1000),
      endingCauseRecap: boolean(experience.endingCauseRecap, 'experience.endingCauseRecap'),
    },
    media: {
      mode: enumValue(media.mode, ['text-only', 'key-illustrations', 'rich-illustrations'], 'media.mode'),
      characterAnchorsRequired: boolean(media.characterAnchorsRequired, 'media.characterAnchorsRequired'),
      reviewBeforePublish: boolean(media.reviewBeforePublish, 'media.reviewBeforePublish'),
      runtimeGeneration: enumValue(media.runtimeGeneration, ['disabled'], 'media.runtimeGeneration'),
    },
    confirmations: {
      worldCanonBoundary: boolean(confirmations.worldCanonBoundary, 'confirmations.worldCanonBoundary'),
      deterministicStateAuthority: boolean(confirmations.deterministicStateAuthority, 'confirmations.deterministicStateAuthority'),
      genericCoreBoundary: boolean(confirmations.genericCoreBoundary, 'confirmations.genericCoreBoundary'),
      mediaRights: boolean(confirmations.mediaRights, 'confirmations.mediaRights'),
    },
  }
}

const SIZE_PRESETS: Record<ProductProductionScaleV1['scope'], Pick<
  TextAdventureProductionBriefV1['narrative'],
  'targetRegionCount' | 'targetAreaCount' | 'targetLocationCount' | 'targetSceneCount'
  | 'targetSideQuestCount' | 'targetAmbientEventCount'
>> = {
  scene: { targetRegionCount: 1, targetAreaCount: 2, targetLocationCount: 3, targetSceneCount: 4, targetSideQuestCount: 1, targetAmbientEventCount: 2 },
  'short-arc': { targetRegionCount: 2, targetAreaCount: 4, targetLocationCount: 8, targetSceneCount: 12, targetSideQuestCount: 3, targetAmbientEventCount: 4 },
  chapter: { targetRegionCount: 3, targetAreaCount: 6, targetLocationCount: 12, targetSceneCount: 18, targetSideQuestCount: 4, targetAmbientEventCount: 6 },
  'multi-chapter': { targetRegionCount: 4, targetAreaCount: 8, targetLocationCount: 16, targetSceneCount: 24, targetSideQuestCount: 6, targetAmbientEventCount: 8 },
  campaign: { targetRegionCount: 5, targetAreaCount: 10, targetLocationCount: 20, targetSceneCount: 32, targetSideQuestCount: 8, targetAmbientEventCount: 12 },
}

export interface TextAdventureProductionBriefDraftV1 {
  creationMode?: TextAdventureProductionBriefV1['creationMode']
  sourceTreatment?: TextAdventureProductionBriefV1['sourceTreatment']
  targetRegionCount?: number
  targetAreaCount?: number
  targetLocationCount?: number
  targetSceneCount?: number
  targetSideQuestCount?: number
  targetAmbientEventCount?: number
  minimumDistinctRoutes?: number
  choiceDensity?: TextAdventureProductionBriefV1['narrative']['choiceDensity']
  emotionalTarget?: string
  consequenceVisibility?: TextAdventureProductionBriefV1['experience']['consequenceVisibility']
  perspective?: TextAdventureProductionBriefV1['experience']['perspective']
  confirmAll?: boolean
}

function defaultEmotionalTarget(locale?: LangCode) {
  return formatProjectCopyText(locale, '/source_cdd5d3fa915eca4f4d7e8665', '在完整起承转合中形成至少一次明确的情绪转折，并让结局回应玩家行动。')
}

export function createDefaultTextAdventureProductionBriefDraftV1(
  scope: ProductProductionScaleV1['scope'] = 'short-arc', locale?: LangCode,
): TextAdventureProductionBriefDraftV1 {
  const preset = SIZE_PRESETS[scope]
  return {
    creationMode: 'quick',
    sourceTreatment: 'expand-sparse',
    ...preset,
    minimumDistinctRoutes: 2,
    choiceDensity: 'balanced',
    emotionalTarget: defaultEmotionalTarget(locale),
    consequenceVisibility: 'explicit',
    perspective: 'second-person',
    confirmAll: false,
  }
}

export function compileTextAdventureProductionBriefV1(input: {
  scale: ProductProductionScaleV1
  media: ProductProductionMediaProfileV1
  draft?: TextAdventureProductionBriefDraftV1
  locale?: LangCode
}): TextAdventureProductionBriefV1 {
  if (input.scale.targetPlayMinutes > 120 || ['multi-chapter', 'campaign'].includes(input.scale.scope)) {
    fail(new SfProjectCopyText("/source_046359d7e8343f19088a1b56",'当前文字冒险正式生产只接受 15–120 分钟的有限篇幅'))
  }
  const preset = SIZE_PRESETS[input.scale.scope]
  const visualMode = input.media.visualLevel === 'none'
    ? 'text-only' : input.media.visualLevel === 'illustrated' ? 'rich-illustrations' : 'key-illustrations'
  const confirmed = input.draft?.confirmAll === true
  return parseTextAdventureProductionBriefV1({
    schema: 'storyforge.text-adventure-production-brief', version: 1,
    creationMode: input.draft?.creationMode ?? 'quick',
    sourceTreatment: input.draft?.sourceTreatment ?? 'expand-sparse',
    narrative: {
      structure: 'trunk-convergent-storylets',
      targetRegionCount: input.draft?.targetRegionCount ?? preset.targetRegionCount,
      targetAreaCount: input.draft?.targetAreaCount ?? preset.targetAreaCount,
      targetLocationCount: input.draft?.targetLocationCount ?? preset.targetLocationCount,
      targetSceneCount: input.draft?.targetSceneCount ?? preset.targetSceneCount,
      mainQuestCount: 1,
      targetSideQuestCount: input.draft?.targetSideQuestCount ?? preset.targetSideQuestCount,
      targetAmbientEventCount: input.draft?.targetAmbientEventCount ?? preset.targetAmbientEventCount,
      targetEndingCount: input.scale.targetEndingCount,
      minimumDistinctRoutes: input.draft?.minimumDistinctRoutes ?? Math.min(2, input.scale.targetEndingCount),
      choiceDensity: input.draft?.choiceDensity ?? 'balanced',
      failForward: true,
    },
    character: {
      preset: 'general-adventure-rpg',
      statLabels: [
        formatProjectCopyText(input.locale, '/source_f50b6574e8b750b14003d97d', '生命上限'),
        formatProjectCopyText(input.locale, '/source_cccacd4d1f66905798682de1', '法力上限'),
        formatProjectCopyText(input.locale, '/source_8226ca02ff365b0793dc16f8', '攻击'),
        formatProjectCopyText(input.locale, '/source_75ba7a572706c98eaf57aab1', '防御'),
        formatProjectCopyText(input.locale, '/source_2409e883cbc1a3df9b127191', '敏捷'),
        formatProjectCopyText(input.locale, '/source_f389c007c430285e1ad4413d', '感知'),
      ],
      skillLabels: [
        formatProjectCopyText(input.locale, '/source_98ceb57fd8c4192a9a808808', '探索'),
        formatProjectCopyText(input.locale, '/source_985b61f771ba16f1b5a9c4ff', '交涉'),
        formatProjectCopyText(input.locale, '/source_28a93a4252932555727924b7', '技艺'),
        formatProjectCopyText(input.locale, '/source_497da8a40b63248877795b60', '意志'),
      ],
      resourceRoles: REQUIRED_RESOURCE_ROLES,
      equipmentSlotLabels: [
        formatProjectCopyText(input.locale, '/source_f6086c96bce2f0ca326abb9a', '武器'),
        formatProjectCopyText(input.locale, '/source_4729deedde2a0710ca52c0e7', '身体'),
        formatProjectCopyText(input.locale, '/source_e24fd22da5147203e74c6273', '饰品'),
      ],
      progressionEnabled: true,
    },
    experience: {
      perspective: input.draft?.perspective ?? 'second-person',
      consequenceVisibility: input.draft?.consequenceVisibility ?? 'explicit',
      contentExpansion: input.draft?.sourceTreatment === 'adapt-rich' ? 'preserve-source-depth' : 'required',
      emotionalTarget: input.draft?.emotionalTarget?.trim() || defaultEmotionalTarget(input.locale),
      endingCauseRecap: true,
    },
    media: {
      mode: visualMode, characterAnchorsRequired: visualMode !== 'text-only',
      reviewBeforePublish: true, runtimeGeneration: 'disabled',
    },
    confirmations: {
      worldCanonBoundary: confirmed, deterministicStateAuthority: confirmed,
      genericCoreBoundary: confirmed, mediaRights: confirmed,
    },
  })
}

export function unresolvedTextAdventureProductionBriefDecisionsV1(
  brief: TextAdventureProductionBriefV1,
): string[] {
  return Object.values(brief.confirmations).every(Boolean)
    ? [] : ['text-adventure-boundary-confirmation']
}
