import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_4fd5ba14bfcc9896bdacd625", `[text-open-world-relationships] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function rounded(value: number): number { return Math.round(value * 10_000) / 10_000 }

export interface TextOpenWorldActorAttitudeProjectionV1 {
  actorKey: string
  actorName: string
  factionKey: string | null
  attitude: 'bad' | 'neutral' | 'good'
  label: string
  greetingTone: string
  optionalInteractionPolicy: 'available' | 'may-refuse'
  buyPriceMultiplier: number
  sellPriceMultiplier: number
  score: number
  reasons: {
    morality: number
    factionAffinity: number
    experiencedStory: number
  }
}

function projectActor(
  modules: TextOpenWorldParsedModulesV1,
  state: TextOpenWorldEffectStateV1,
  actorKey: string,
): TextOpenWorldActorAttitudeProjectionV1 {
  const actor = modules.actors.actors.find(item => item.key === actorKey) ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_badbbcc54e210e1af69524b3",`Actor不存在:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(actorKey)))
  const moralityMultiplier = actor.factionKey == null
    ? modules.relationships.unaffiliatedMoralityMultiplier
    : modules.relationships.factionMorality.find(item => item.factionKey === actor.factionKey)?.moralityMultiplier
      ?? fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_07aee435f71a0b51fd813bc0",`Actor所属阵营缺少道德解释:${sfDetailP02}:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(actor.key),sfCopyParameter(actor.factionKey)))
  const affinity = actor.factionKey == null
    ? 0
    : state.relationships.factionAffinityByKey[actor.factionKey] ?? modules.relationships.factionAffinity.initial
  const morality = state.relationships.morality * moralityMultiplier * modules.relationships.attitude.moralityWeight
  const factionAffinity = affinity * modules.relationships.attitude.factionWeight
  const experiencedStory = state.relationships.storyModifierByActorKey[actor.key] ?? 0
  const score = rounded(morality + factionAffinity + experiencedStory)
  const attitude = score <= modules.relationships.attitude.badMaximum
    ? 'bad'
    : score >= modules.relationships.attitude.goodMinimum ? 'good' : 'neutral'
  const band = modules.relationships.attitudeBands.find(item => item.attitude === attitude) ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_0ce8593fb4dd32fb31a657e3",`态度档定义不存在:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(attitude)))
  return {
    actorKey: actor.key,
    actorName: actor.name,
    factionKey: actor.factionKey,
    attitude,
    label: band.label,
    greetingTone: band.greetingTone,
    optionalInteractionPolicy: actor.tier === 'mainline' ? 'available' : band.optionalInteractionPolicy,
    buyPriceMultiplier: band.buyPriceMultiplier,
    sellPriceMultiplier: band.sellPriceMultiplier,
    score,
    reasons: { morality: rounded(morality), factionAffinity: rounded(factionAffinity), experiencedStory: rounded(experiencedStory) },
  }
}

export function projectTextOpenWorldRelationshipsV1(input: {
  runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown
  state: TextOpenWorldEffectStateV1
  actorKeys?: string[]
  factionKeys?: string[]
  parsedModules?: TextOpenWorldParsedModulesV1
}) {
  const modules = input.parsedModules ?? parseTextOpenWorldModulesV1(input.runtimePackage)
  const actorKeys = input.actorKeys ?? modules.actors.actors.map(actor => actor.key)
  if (new Set(actorKeys).size !== actorKeys.length) fail(new SfProjectCopyText("/source_9fa451f860d5cb03aa368191",'actorKeys不能重复'))
  const factionKeys = input.factionKeys ?? []
  if (new Set(factionKeys).size !== factionKeys.length) fail(new SfProjectCopyText("/source_ee02664fa24dcaf5bbfb4d52",'factionKeys不能重复'))
  factionKeys.forEach(factionKey => {
    if (!modules.actors.factions.some(faction => faction.key === factionKey)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_cb6e0c8ab34dc9d4561160d1",`Faction不存在:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(factionKey)))
  })
  const actors = actorKeys.map(actorKey => projectActor(modules, input.state, actorKey))
  const visibleFactionKeys = new Set([
    ...factionKeys,
    ...actors.flatMap(actor => actor.factionKey ? [actor.factionKey] : []),
  ])
  return {
    morality: {
      value: input.state.relationships.morality,
      minimum: modules.relationships.morality.minimum,
      maximum: modules.relationships.morality.maximum,
    },
    factions: modules.actors.factions.filter(faction => visibleFactionKeys.has(faction.key)).map(faction => ({
      key: faction.key,
      title: faction.title,
      affinity: input.state.relationships.factionAffinityByKey[faction.key] ?? modules.relationships.factionAffinity.initial,
      moralityMultiplier: modules.relationships.factionMorality.find(item => item.factionKey === faction.key)!.moralityMultiplier,
    })),
    actors,
  }
}

export function deriveTextOpenWorldAttitudeByActorKeyV1(input: {
  runtimePackage: TextOpenWorldRuntimePackageV1 | string | unknown
  state: TextOpenWorldEffectStateV1
  parsedModules?: TextOpenWorldParsedModulesV1
}): Record<string, 'bad' | 'neutral' | 'good'> {
  return Object.fromEntries(projectTextOpenWorldRelationshipsV1(input).actors.map(actor => [actor.actorKey, actor.attitude]))
}
