import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AdventureEffect, AdventureRequirement } from '../types'
import {
  parseTextAdventureQuestScriptArtifactV2,
  type TextAdventureQuestScriptArtifactV2,
  type TextAdventureCastBibleArtifactV1,
  type TextAdventureNarrativeArcPlanArtifactV1,
} from './production-artifacts-v2'

export type TextAdventureResourceCostsV3 = Record<
  'success' | 'costlySuccess' | 'failure',
  Array<{ resourceKey: string; amount: number }>
>

export type TextAdventureQuestItemBindingV3 =
  | { kind: 'quest'; title: string; description: string }
  | { kind: 'starter'; itemKey: string }
  | { kind: 'world'; resourceKey: string }

type ObjectiveV2 = TextAdventureQuestScriptArtifactV2['mainObjectiveScripts'][number]
export interface TextAdventureQuestScriptArtifactV3 extends Omit<TextAdventureQuestScriptArtifactV2, 'version' | 'mainObjectiveScripts'> {
  version: 3
  mainObjectiveScripts: Array<Omit<ObjectiveV2, 'alternatives'> & {
    itemBinding: TextAdventureQuestItemBindingV3 | null
    alternatives: Array<ObjectiveV2['alternatives'][number] & {
      resourceCosts: TextAdventureResourceCostsV3
      recipientCharacterKey: string | null
    }>
  }>
}
export type TextAdventureQuestScriptArtifact = TextAdventureQuestScriptArtifactV2 | TextAdventureQuestScriptArtifactV3
type ParseInput = Parameters<typeof parseTextAdventureQuestScriptArtifactV2>[0]

export function textAdventureQuestRecipientsV3(
  cast: TextAdventureCastBibleArtifactV1,
  arc: TextAdventureNarrativeArcPlanArtifactV1,
): Record<string, string[]> {
  const npcs = new Set(cast.characters.filter(character => character.role !== 'player').map(character => character.key))
  return Object.fromEntries(arc.acts.flatMap(act => act.sceneCards.map(scene => (
    [scene.key, scene.castKeys.filter(key => npcs.has(key))]
  ))))
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_fe1cfe16e3c1a17d957db2c8", `[text-adventure-quest-settlement] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}
function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(value).length !== keys.length || keys.some(key => !(key in value))) fail(((sfDetailP02)=>new SfProjectCopyText("/source_af199aad8ee00832bda97497",`${sfDetailP02} 字段不精确`,{p0:sfDetailP02}))(sfCopyParameter(label)))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim().normalize('NFC')
}

/** V2 remains byte-for-byte compatible. V3 adds only bounded, explicit settlements. */
export function parseTextAdventureQuestScriptArtifact(input: ParseInput & {
  recipientKeysByScene?: Readonly<Record<string, readonly string[]>>
}): TextAdventureQuestScriptArtifact {
  const row = object(input.value, 'questScript')
  if (row.version !== 3) return parseTextAdventureQuestScriptArtifactV2(input)
  exact(row, ['schema', 'version', 'mainObjectiveScripts', 'sideQuestScripts', 'ambientEventScripts'], 'questScript')
  if (!Array.isArray(row.mainObjectiveScripts)) fail(new SfProjectCopyText("/source_4906b3e69ad47ede9504e6ed",'mainObjectiveScripts 必须是数组'))
  const rawObjectives = row.mainObjectiveScripts.map(value => object(value, 'objective'))
  const base = parseTextAdventureQuestScriptArtifactV2({
    ...input,
    value: {
      ...row, version: 2,
      mainObjectiveScripts: rawObjectives.map(row => {
        exact(row, ['objectiveKey', 'sceneKey', 'itemBinding', 'alternatives'], 'objective')
        if (!Array.isArray(row.alternatives)) fail(new SfProjectCopyText("/source_46449c569801bc5da8e223e5",'alternatives 必须是数组'))
        const { itemBinding: _itemBinding, ...objective } = row
        return {
          ...objective,
          alternatives: row.alternatives.map(value => {
            const alternative = object(value, 'alternative')
            exact(alternative, ['alternativeKey', 'resolution', 'timeCostMinutes', 'successText', 'costlySuccessText', 'failureForwardText', 'resourceCosts', 'recipientCharacterKey'], 'alternative')
            const { resourceCosts: _costs, recipientCharacterKey: _recipient, ...legacy } = alternative
            return legacy
          }),
        }
      }),
    },
  })
  const resourceByKey = new Map(input.systems.resources.map(resource => [resource.key, resource]))
  const plannedObjectives = new Map(input.mainQuestPlan.quests[0].objectives.map(objective => [objective.key, objective]))
  return {
    ...base, version: 3,
    mainObjectiveScripts: base.mainObjectiveScripts.map((objective, index) => {
      const raw = rawObjectives[index]
      const planned = plannedObjectives.get(objective.objectiveKey)!
      const itemKinds = planned.alternatives.map(alternative => alternative.actionKind)
      const needsItem = itemKinds.some(kind => ['take', 'give', 'use'].includes(kind))
      let itemBinding: TextAdventureQuestItemBindingV3 | null = null
      if (raw.itemBinding !== null) {
        const binding = object(raw.itemBinding, 'itemBinding')
        if (binding.kind === 'quest') {
          exact(binding, ['kind', 'title', 'description'], 'itemBinding')
          itemBinding = { kind: 'quest', title: text(binding.title, 'itemBinding.title', 120), description: text(binding.description, 'itemBinding.description', 2_000) }
        } else if (binding.kind === 'starter') {
          exact(binding, ['kind', 'itemKey'], 'itemBinding')
          const itemKey = text(binding.itemKey, 'itemBinding.itemKey', 200)
          if (!input.systems.starterEquipment.some(item => item.key === itemKey)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a8b695772c503da43609608a",`未知初始物品:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(itemKey)))
          itemBinding = { kind: 'starter', itemKey }
        } else if (binding.kind === 'world') {
          exact(binding, ['kind', 'resourceKey'], 'itemBinding')
          const resourceKey = text(binding.resourceKey, 'itemBinding.resourceKey', 200)
          if (!input.brief.source.selection.resourceKeys.includes(resourceKey)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_62cc134cc44720b6369d7a31",`物品来源未在冻结选择中:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(resourceKey)))
          itemBinding = { kind: 'world', resourceKey }
        } else fail(new SfProjectCopyText("/source_739165e6f74bd631c08ca123",'itemBinding.kind 无效'))
      }
      if (needsItem !== (itemBinding !== null)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_e69bbf0a79c306625937f134",`目标物品绑定与行动种类不一致:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(objective.objectiveKey)))
      if (itemKinds.includes('take') && itemBinding?.kind !== 'quest') fail(new SfProjectCopyText("/source_9103c1580bebff92f3be5e98",'take 只能领取本目标的产品物品；已有物品使用其原领取入口'))
      return {
        ...objective, itemBinding,
        alternatives: objective.alternatives.map((alternative, alternativeIndex) => {
          const rawAlternative = object((raw.alternatives as unknown[])[alternativeIndex], 'alternative')
          const costs = object(rawAlternative.resourceCosts, 'resourceCosts')
          exact(costs, ['success', 'costlySuccess', 'failure'], 'resourceCosts')
          const resourceCosts = {} as TextAdventureResourceCostsV3
          for (const outcome of ['success', 'costlySuccess', 'failure'] as const) {
            const values = costs[outcome]
            if (!Array.isArray(values) || values.length > 4) fail(((sfDetailP07)=>new SfProjectCopyText("/source_6b2e8e04ca3bea2272e92f90",`resourceCosts.${sfDetailP07} 数量无效`,{p0:sfDetailP07}))(sfCopyParameter(outcome)))
            resourceCosts[outcome] = values.map(value => {
              const cost = object(value, `resourceCosts.${outcome}`)
              exact(cost, ['resourceKey', 'amount'], 'resourceCost')
              const resourceKey = text(cost.resourceKey, 'resourceCost.resourceKey', 200)
              const resource = resourceByKey.get(resourceKey)
              if (!resource || !['health', 'mana', 'stamina', 'currency'].includes(resource.role)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_a84889e19874008006c733b0",`不允许消耗此资源:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(resourceKey)))
              if (!Number.isSafeInteger(cost.amount) || Number(cost.amount) < 1 || Number(cost.amount) > resource.maximum - resource.minimum) fail(((sfDetailP09)=>new SfProjectCopyText("/source_baa9277973f7aab30acd057d",`资源消耗越界:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(resourceKey)))
              return { resourceKey, amount: Number(cost.amount) }
            })
            if (new Set(resourceCosts[outcome].map(cost => cost.resourceKey)).size !== resourceCosts[outcome].length) fail(((sfDetailP010)=>new SfProjectCopyText("/source_8cfa65615edb4d5dfafc2477",`重复资源消耗:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(outcome)))
            if (alternative.resolution.mode === 'automatic' && outcome !== 'success' && resourceCosts[outcome].length) fail(new SfProjectCopyText("/source_08372c4ac07071b3002f66a3",'automatic 不得声明不可达结果的消耗'))
          }
          const plannedAlternative = planned.alternatives.find(item => item.key === alternative.alternativeKey)!
          let recipientCharacterKey: string | null = null
          if (rawAlternative.recipientCharacterKey !== null) {
            recipientCharacterKey = text(rawAlternative.recipientCharacterKey, 'recipientCharacterKey', 200)
            if (!input.recipientKeysByScene?.[objective.sceneKey]?.includes(recipientCharacterKey)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_3727b9d29f865754a88e9862",`交付对象不是当前场景的正式 NPC:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(recipientCharacterKey)))
          }
          if ((plannedAlternative.actionKind === 'give') !== (recipientCharacterKey !== null)) fail(new SfProjectCopyText("/source_8e73f8c52e18fef9cf2d3214",'仅 give 必须绑定真实交付对象'))
          return { ...alternative, resourceCosts, recipientCharacterKey }
        }),
      }
    }),
  }
}

/** Reserve the worst reachable outcome before a roll; no outcome can partially overdraw. */
export function compileTextAdventureResourceCostsV3(
  costs: TextAdventureResourceCostsV3,
  minimumByKey: ReadonlyMap<string, number>,
): { requirements: AdventureRequirement[]; effects: Record<keyof TextAdventureResourceCostsV3, AdventureEffect[]> } {
  const maxima = new Map<string, number>()
  const effects = {} as Record<keyof TextAdventureResourceCostsV3, AdventureEffect[]>
  for (const outcome of ['success', 'costlySuccess', 'failure'] as const) {
    effects[outcome] = costs[outcome].map(cost => {
      if (!minimumByKey.has(cost.resourceKey)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_af14623356c4e98e277cc9d3",`编译资源未登记:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(cost.resourceKey)))
      maxima.set(cost.resourceKey, Math.max(maxima.get(cost.resourceKey) ?? 0, cost.amount))
      return { op: 'change-resource', resourceKey: cost.resourceKey, delta: -cost.amount }
    })
  }
  return {
    requirements: [...maxima].map(([resourceKey, amount]) => ({ resourceKey, resourceMinimum: minimumByKey.get(resourceKey)! + amount })),
    effects,
  }
}
