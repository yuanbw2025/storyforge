import { openProductionCompilerFixtureV1 } from './open-ttrpg-production-artifacts'
import { ttrpgOpenProductionMediaContextV1 } from '../../src/lib/ttrpg/open-production-media'

export async function i18nTtrpgMediaFixtureV1() {
  const data = await openProductionCompilerFixtureV1()
  const brief = data.input.brief
  brief.media = { ...brief.media, imageCount: 1, musicTrackCount: 1000, sfxCount: 2, voiceLineCount: 0 }
  const context = ttrpgOpenProductionMediaContextV1({ ruleSystem: data.ruleSystem,
    situationLayer: data.situationLayer, rulePack: brief.ttrpgOpen!.rulePack })
  const authored = 'Original e\u0301 {p0} 作者原文'
  context.mediaManifest.slots.push({ slotKey: 'slot.original', kind: 'scene', targetRef: 'harbor',
    audience: 'party', productionRequired: true, assetKey: null, fallbackText: authored, altText: authored,
    promptTemplate: authored, width: 640, height: 360 })
  context.visualBible.style.description = authored
  context.characterAnchors.push({ characterKey: 'hero', sourceResourceKey: null, name: authored,
    role: 'player', publicIdentity: authored, visualAnchor: authored })
  return { ...data, brief, context, authored }
}
