import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Closed author-owned artifact contracts. Identity, hashes and source rights are supplied by the production system. */
import type { TtrpgCampaignContentV2, TtrpgOpenAuthoringV1, RulePackV2 } from './open-contract'
import { character } from './open-content-common'
import { entityBinding } from './open-content-templates'
import { frozenFact } from './open-content-predicates'
import { projectTtrpgRulePackMechanicalCoreV1 } from './rule-pack-v2'
import { parseTtrpgOpenAuthoringV1 } from './open-content-authoring'
import * as p from './open-contract-parse'
import type { TtrpgAuthoringSettingsV2 } from './authoring-contract-v2'
import { assertTtrpgOpenAuthoringSeatPlanSystemV1 } from './open-authoring-seat-plan'

export interface TtrpgOpenSourceFactsArtifactV1 {
  schema: 'storyforge.ttrpg-open-source-facts'; version: 1
  factPolicy: TtrpgOpenAuthoringV1['factPolicy']
}
export interface TtrpgOpenRuleSystemArtifactV1 {
  schema: 'storyforge.ttrpg-open-rule-system'; version: 1
  characterTemplates: TtrpgCampaignContentV2['characterTemplates']
  entityBindings: TtrpgCampaignContentV2['entityBindings']
  sessionZero: TtrpgCampaignContentV2['sessionZero']
  gmMode: TtrpgCampaignContentV2['gmMode']
  informationPolicy: TtrpgCampaignContentV2['informationPolicy']
}
export const TTRPG_OPEN_LAYER_METADATA_KEYS_V1 = ['title', 'pitch', 'estimatedMinutes', 'tags', 'difficulty',
  'contentWarnings', 'bible', 'handouts', 'advancementMilestones', 'secrets', 'tabletop', 'visualBible', 'mediaManifest'] as const
export interface TtrpgOpenSituationLayerArtifactV1 {
  schema: 'storyforge.ttrpg-open-situation-layer'; version: 1
  authoring: Omit<TtrpgOpenAuthoringV1, 'factPolicy'>
  metadata: Pick<TtrpgCampaignContentV2, typeof TTRPG_OPEN_LAYER_METADATA_KEYS_V1[number]>
}

export function parseTtrpgOpenSourceFactsArtifactV1(value: unknown): TtrpgOpenSourceFactsArtifactV1 {
  const r = p.record(p.json(value), ['schema', 'version', 'factPolicy'], new SfForwardedCopy("/source_4baee98be20a9d0766baf436",'open source facts artifact'))
  p.literal(r.schema, 'storyforge.ttrpg-open-source-facts', new SfForwardedCopy("/source_3ece6d64d1c4e7c33840d8fe",'source facts schema')); p.literal(r.version, 1, new SfForwardedCopy("/source_7c11451ff8116c2302cb2694",'source facts version'))
  const factPolicy = p.list(r.factPolicy, 'factPolicy', (value, label) => {
    const fact = p.record(value, ['fact', 'authorConfirmed'], label)
    return { fact: frozenFact(fact.fact, label), authorConfirmed: p.bool(fact.authorConfirmed, label) }
  }, 20_000)
  p.unique(factPolicy.map(item => item.fact.factKey), 'factPolicy')
  return { schema: 'storyforge.ttrpg-open-source-facts', version: 1, factPolicy }
}

export function parseTtrpgOpenRuleSystemArtifactV1(value: unknown, rule: RulePackV2, settings?: TtrpgAuthoringSettingsV2): TtrpgOpenRuleSystemArtifactV1 {
  const r = p.record(p.json(value), ['schema', 'version', 'characterTemplates', 'entityBindings', 'sessionZero', 'gmMode',
    'informationPolicy'], new SfForwardedCopy("/source_3ca24ed8d0731f0eed4dfef0",'open rule system artifact'))
  p.literal(r.schema, 'storyforge.ttrpg-open-rule-system', new SfForwardedCopy("/source_2f0ed60cca270b1c8d038eb8",'rule system schema')); p.literal(r.version, 1, new SfForwardedCopy("/source_1c4b2fcba0b4bf1f8cf8c481",'rule system version'))
  const characterTemplates = p.list(r.characterTemplates, 'characters', (value, label) => character(value, label,
    projectTtrpgRulePackMechanicalCoreV1(rule)), 1000, 1)
  const entityBindings = p.list(r.entityBindings, 'bindings', entityBinding, 3000, 1)
  p.unique(characterTemplates.map(template => template.characterKey), 'characters')
  p.unique(entityBindings.map(binding => binding.bindingKey), 'bindings')
  if (settings) assertTtrpgOpenAuthoringSeatPlanSystemV1({ settings, characters: characterTemplates })
  const s = p.record(r.sessionZero, ['premise', 'consentChecklist', 'lines', 'veils', 'pauseSignal', 'openDoor'], 'sessionZero')
  const i = p.record(r.informationPolicy, ['characterPrivateChannels', 'gmSecrets', 'hiddenNpcState', 'hiddenDice',
    'interPlayerWhispers', 'revealAuditTrail'], 'informationPolicy')
  return { schema: 'storyforge.ttrpg-open-rule-system', version: 1, characterTemplates, entityBindings,
    sessionZero: { premise: p.text(s.premise, 'premise'), consentChecklist: p.texts(s.consentChecklist, 'consentChecklist', 100, 1),
      lines: p.texts(s.lines, 'lines', 100), veils: p.texts(s.veils, 'veils', 100), pauseSignal: p.text(s.pauseSignal, 'pauseSignal', 200),
      openDoor: p.bool(s.openDoor, 'openDoor') }, gmMode: p.oneOf(r.gmMode, ['human', 'ai', 'hybrid'], 'gmMode'),
    informationPolicy: { characterPrivateChannels: p.bool(i.characterPrivateChannels, new SfForwardedCopy("/source_f53039b282b61b48463f8f86",'private channels')), gmSecrets: p.bool(i.gmSecrets, new SfForwardedCopy("/source_3930c91bbe9bedea089d9a63",'gm secrets')),
      hiddenNpcState: p.bool(i.hiddenNpcState, new SfForwardedCopy("/source_79967d45bcbb9cb04e1f6951",'hidden NPC state')), hiddenDice: p.oneOf(i.hiddenDice, ['never', 'gm-only', 'allowed'], new SfForwardedCopy("/source_d5393bdf2de975f0c0abc341",'hidden dice')),
      interPlayerWhispers: p.bool(i.interPlayerWhispers, 'whispers'), revealAuditTrail: p.bool(i.revealAuditTrail, new SfForwardedCopy("/source_4fa8a71922e7c99497f95737",'reveal audit')) } }
}

export function parseTtrpgOpenSituationLayerArtifactV1(value: unknown,
  facts: TtrpgOpenSourceFactsArtifactV1): TtrpgOpenSituationLayerArtifactV1 {
  const r = p.record(p.json(value), ['schema', 'version', 'authoring', 'metadata'], new SfForwardedCopy("/source_14ddd740525e1f991ec6c007",'open situation layer artifact'))
  p.literal(r.schema, 'storyforge.ttrpg-open-situation-layer', new SfForwardedCopy("/source_3beb4d96a12feffbd2b9acd6",'layer schema')); p.literal(r.version, 1, new SfForwardedCopy("/source_3d3308c80ab5abd9a5542eff",'layer version'))
  const authoringRow = p.object(r.authoring, new SfForwardedCopy("/source_b42e111fd253dc607a9b6b06",'situation authoring'))
  const a = p.record(authoringRow, ['situationTemplates', 'openingSituationKeys', 'effectPlanTemplates', 'pressure',
    'companionPolicy', 'stageClosurePolicy', 'dynamicEntityTemplates', 'runtimePolicy', ...(Object.prototype.hasOwnProperty.call(authoringRow, 'contextPolicy') ? ['contextPolicy'] : [])], new SfForwardedCopy("/source_b42e111fd253dc607a9b6b06",'situation authoring'))
  const { factPolicy: _facts, ...authoring } = parseTtrpgOpenAuthoringV1({ ...a, factPolicy: facts.factPolicy })
  const metadata = p.record(r.metadata, TTRPG_OPEN_LAYER_METADATA_KEYS_V1, new SfForwardedCopy("/source_c9a9fe44792776256876e460",'situation metadata'))
  // Whole metadata and cross-artifact references are checked by the Campaign V2 parser at integration.
  return { schema: 'storyforge.ttrpg-open-situation-layer', version: 1, authoring,
    metadata: structuredClone(metadata) as unknown as TtrpgOpenSituationLayerArtifactV1['metadata'] }
}
