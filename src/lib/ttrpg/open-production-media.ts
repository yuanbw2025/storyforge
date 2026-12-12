import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText, type ProductProductionKey } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
import type { FrozenRuntimeMediaAssetV2, ProductProductionBriefV3 } from '../types'
import type { RulePackV2, TtrpgCampaignContentV2 } from './open-contract'
import { parseTtrpgOpenRuleSystemArtifactV1, TTRPG_OPEN_LAYER_METADATA_KEYS_V1 } from './open-production-artifacts'
import { parseTtrpgMediaManifestV1, parseTtrpgVisualBibleV1 } from './media-contract'
import * as p from './open-contract-parse'

export function ttrpgOpenProductionMediaContextV1(input: { ruleSystem: unknown; situationLayer: unknown; rulePack: RulePackV2 }) {
  const system = parseTtrpgOpenRuleSystemArtifactV1(input.ruleSystem, input.rulePack)
  const layer = p.record(p.json(input.situationLayer), ['schema', 'version', 'authoring', 'metadata'], new SfForwardedCopy("/source_ec3eb4665324ea74ac016548",'open media layer'))
  p.literal(layer.schema, 'storyforge.ttrpg-open-situation-layer', new SfForwardedCopy("/source_10bfda51e058f9f19f2aa2bf",'media layer schema')); p.literal(layer.version, 1, new SfForwardedCopy("/source_a52dca1178ce734e6f7f6a6c",'media layer version'))
  const metadata = p.record(layer.metadata, TTRPG_OPEN_LAYER_METADATA_KEYS_V1, new SfForwardedCopy("/source_b7a8f41a895b9b0aabde3948",'open media metadata'))
  const visualBible = parseTtrpgVisualBibleV1(metadata.visualBible, {
    characterKeys: new Set(system.characterTemplates.map(template => template.characterKey)),
    locationKeys: new Set(system.entityBindings.filter(binding => binding.kind === 'location').map(binding => binding.bindingKey)),
  })
  const mediaManifest = parseTtrpgMediaManifestV1(metadata.mediaManifest)
  const characterAnchors = visualBible.characters.map(identity => {
    const template = system.characterTemplates.find(template => template.characterKey === identity.characterKey)!
    return { characterKey: identity.characterKey,
      sourceResourceKey: system.entityBindings.find(binding => binding.bindingKey === identity.characterKey)?.sourceResourceRef ?? null,
      name: template.name, role: template.role === 'player' ? 'player' as const : 'major-npc' as const,
      publicIdentity: identity.identityPrompt,
      visualAnchor: [identity.identityPrompt, identity.silhouette, identity.attire, ...identity.markers].join('；') }
  })
  return { system, visualBible, mediaManifest, characterAnchors }
}

export function ttrpgOpenProductionMediaPromptV1(brief: ProductProductionBriefV3,
  context: ReturnType<typeof ttrpgOpenProductionMediaContextV1>): string {
  const locale = brief.instructionLocale ?? 'zh-CN'
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  if (brief.media.voiceLineCount > 0) throw new Error(pt('ttrpgMedia0'))
  const slots = context.mediaManifest.slots.filter(slot => slot.productionRequired)
  if (slots.length !== brief.media.imageCount) throw new Error(pt('ttrpgMedia1'))
  const visual = slots.map((slot, index) => ({ artifactKey: `media.visual.${String(index + 1).padStart(3, '0')}`,
    sceneTag: slot.slotKey, targetRef: slot.targetRef, kind: slot.kind, prompt: slot.promptTemplate,
    width: slot.width ?? 1280, height: slot.height ?? 720 }))
  return pt('ttrpgMedia2') +
    pt('ttrpgMedia3') +
    pt('ttrpgMedia4') +
    pt('ttrpgMedia5') +
    pt('ttrpgMedia6', { p0: JSON.stringify(visual), p1: JSON.stringify(context.characterAnchors), p2: JSON.stringify(context.visualBible.style) }) +
    pt('ttrpgMedia7', { p0: String(brief.media.musicTrackCount), p1: String(brief.media.sfxCount) }) +
    pt('ttrpgMedia8')
}

export function assertTtrpgOpenProductionMediaRequirementsV1(input: {
  context: ReturnType<typeof ttrpgOpenProductionMediaContextV1>
  visual: readonly { artifactKey: string; sceneTag: string; mediaKind: string; beatKey: string; width: number; height: number; characterAnchorRefs: readonly string[] }[]
  audio: readonly { beatKey: string }[]
}, locale: LangCode = 'zh-CN') {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const slots = input.context.mediaManifest.slots.filter(slot => slot.productionRequired)
  if (slots.length !== input.visual.length) throw new Error(pt('ttrpgMedia9'))
  for (const [index, requirement] of input.visual.entries()) {
    const slot = slots[index]
    const allowed = slot.kind === 'scene' || slot.kind === 'map' ? ['background', 'cg', ...(slot.kind === 'map' ? ['ui'] : [])]
      : slot.kind === 'character-portrait' ? ['character-pose'] : slot.kind === 'character-expression' ? ['character-expression']
        : slot.kind === 'token' ? ['character-pose', 'ui'] : ['ui']
    if (requirement.artifactKey !== `media.visual.${String(index + 1).padStart(3, '0')}`
      || requirement.sceneTag !== slot.slotKey || requirement.beatKey !== 'open.entry.text'
      || !allowed.includes(requirement.mediaKind) || (slot.width !== null && requirement.width !== slot.width)
      || (slot.height !== null && requirement.height !== slot.height)
      || (['character-pose', 'character-expression'].includes(requirement.mediaKind)
        && (requirement.characterAnchorRefs.length !== 1 || requirement.characterAnchorRefs[0] !== slot.targetRef))) {
      throw new Error(pt('ttrpgMedia10'))
    }
  }
  if (input.audio.some(requirement => requirement.beatKey !== 'open.entry.text')) throw new Error(pt('ttrpgMedia11'))
}

/** Stable slot identity is explicit; there is no first-compatible-slot fallback. */
export function bindTtrpgOpenProductionMediaV1(input: {
  campaign: TtrpgCampaignContentV2
  visual: readonly { artifactKey: string; sceneTag: string; mediaKind: string; characterAnchorRefs: readonly string[] }[]
  assetsByArtifact: ReadonlyMap<string, FrozenRuntimeMediaAssetV2>
}, locale: LangCode = 'zh-CN'): TtrpgCampaignContentV2 {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const campaign = structuredClone(input.campaign), used = new Set<string>()
  for (const requirement of input.visual) {
    const asset = input.assetsByArtifact.get(requirement.artifactKey)
    const slot = campaign.mediaManifest.slots.find(slot => slot.slotKey === requirement.sceneTag)
    if (!asset || !slot || used.has(slot.slotKey) || asset.kind !== requirement.mediaKind) throw new Error(pt('ttrpgMedia12'))
    const allowed = asset.kind === 'background' || asset.kind === 'cg' ? ['scene', 'map']
      : asset.kind === 'character-pose' ? ['character-portrait', 'token']
        : asset.kind === 'character-expression' ? ['character-expression'] : asset.kind === 'ui' ? ['map', 'token', 'item-icon', 'handout'] : []
    if (!allowed.includes(slot.kind) || slot.assetKey !== null
      || (['character-portrait', 'character-expression', 'token'].includes(slot.kind)
        && requirement.characterAnchorRefs.length > 0 && !requirement.characterAnchorRefs.includes(slot.targetRef))) {
      throw new Error(pt('ttrpgMedia13'))
    }
    slot.assetKey = asset.assetKey; used.add(slot.slotKey)
    const character = campaign.characterTemplates.find(template => template.characterKey === slot.targetRef)
    if (character && slot.kind === 'character-portrait') character.portraitAssetKey = asset.assetKey
    const identity = campaign.visualBible.characters.find(character => character.characterKey === slot.targetRef)
    if (identity && !identity.referenceAssetKeys.includes(asset.assetKey)) identity.referenceAssetKeys.push(asset.assetKey)
    const map = campaign.tabletop?.maps.find(map => map.mapKey === slot.targetRef)
    if (map && slot.kind === 'map') map.backgroundAssetKey = asset.assetKey
    const handout = campaign.handouts.find(handout => handout.handoutKey === slot.targetRef)
    if (handout && slot.kind === 'handout') handout.assetKey = asset.assetKey
  }
  if (campaign.mediaManifest.slots.some(slot => slot.productionRequired && slot.assetKey === null)) throw new Error(pt('ttrpgMedia14'))
  const knownAssets = new Set([...input.assetsByArtifact.values()].map(asset => asset.assetKey))
  const referencedAssets = [
    ...campaign.mediaManifest.slots.map(slot => slot.assetKey), ...campaign.characterTemplates.map(character => character.portraitAssetKey),
    ...campaign.visualBible.characters.flatMap(character => character.referenceAssetKeys),
    ...campaign.visualBible.locations.flatMap(location => location.referenceAssetKeys),
    ...(campaign.tabletop?.maps.map(map => map.backgroundAssetKey) ?? []), ...campaign.handouts.map(handout => handout.assetKey),
  ]
  if (referencedAssets.some(key => key !== null && !knownAssets.has(key))) throw new Error(pt('ttrpgMedia15'))
  return campaign
}
