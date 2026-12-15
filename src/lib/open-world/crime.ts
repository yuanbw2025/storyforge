import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  TextOpenWorldCrimeAuthorizationV1,
  TextOpenWorldEffectStateV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldRuntimePackageV1,
} from '../types'
import { parseTextOpenWorldModulesV1 } from './modules'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_fdbe3cd3129142ec659d2ceb", `[text-open-world-crime] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

type ConditionResults = Record<string, { satisfied: boolean } | boolean>

function satisfied(results: ConditionResults, conditionKey: string): boolean {
  const result = results[conditionKey]
  if (typeof result === 'boolean') return result
  if (!result || typeof result.satisfied !== 'boolean') fail(((sfDetailP0)=>new SfProjectCopyText("/source_f5c34a5ea56748aa162d4b4f",`犯罪结果条件尚未完成校验:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(conditionKey)))
  return result.satisfied
}

export interface TextOpenWorldCrimeResolutionV1 {
  authorization: TextOpenWorldCrimeAuthorizationV1
  outcome: 'success' | 'failure'
  failureReason: { code: 'crime-attempt-failed'; message: string } | null
}

export function createTextOpenWorldCrimeCatalogV1(
  value: TextOpenWorldRuntimePackageV1 | string | unknown,
  parsedModules?: TextOpenWorldParsedModulesV1,
) {
  const modules = parsedModules ?? parseTextOpenWorldModulesV1(value)

  const prepare = (input: {
    actionKey: string
    targetActorKey: string
    state: TextOpenWorldEffectStateV1
    conditionResults: ConditionResults
  }): TextOpenWorldCrimeResolutionV1 => {
    const crime = modules.relationships.crimeActions.find(item => item.actionKey === input.actionKey)
      ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_eb36c2a032fb2c962c03c417",`Action没有犯罪定义:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(input.actionKey)))
    if (crime.targetActorKey !== input.targetActorKey) fail(new SfProjectCopyText("/source_39142ddc814d82d05fd320f2",'犯罪目标与冻结定义不一致'))
    if (input.state.map.currentLocationKey !== crime.locationKey) fail(new SfProjectCopyText("/source_76a410022f89f00eebcb4974",'犯罪行动不在冻结地点'))
    const target = input.state.actors[crime.targetActorKey] ?? fail(new SfProjectCopyText("/source_00228dccef84642f003a2c7c",'犯罪目标没有运行状态'))
    if (!target.alive || !target.present || target.locationKey !== crime.locationKey) fail(new SfProjectCopyText("/source_44ad32825d2a451193672e05",'犯罪目标当前不在场或不可交互'))
    const successConditionResults = crime.successConditionKeys.map(conditionKey => ({
      conditionKey,
      satisfied: satisfied(input.conditionResults, conditionKey),
    }))
    const outcome = successConditionResults.every(result => result.satisfied) ? 'success' : 'failure'
    const configuredWitnessKeys = outcome === 'success' ? crime.witnessActorKeysOnSuccess : crime.witnessActorKeysOnFailure
    const witnessActorKeys = configuredWitnessKeys.filter(actorKey => {
      const actor = input.state.actors[actorKey]
      return actor?.alive === true && actor.present === true && actor.locationKey === crime.locationKey
    })
    const action = modules.actions.actions.find(item => item.key === crime.actionKey) ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_0130349678bd2bf35fabe3ab",`犯罪Action不存在:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(crime.actionKey)))
    const branchEffectKeys = outcome === 'success' ? action.successEffectKeys : action.failureEffectKeys
    const effectKeys = [...action.costEffectKeys, ...branchEffectKeys, ...(witnessActorKeys.length ? crime.witnessedEffectKeys : [])]
    if (new Set(effectKeys).size !== effectKeys.length) fail(((sfDetailP04)=>new SfProjectCopyText("/source_3dfa6ff2e202c95c8adb4c89",`犯罪Effect重复:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(crime.key)))
    const authorization: TextOpenWorldCrimeAuthorizationV1 = {
      kind: 'crime', crimeKey: crime.key, actionKey: action.key, crimeKind: crime.kind,
      targetActorKey: crime.targetActorKey, locationKey: crime.locationKey,
      worldMinute: input.state.time.worldMinute, outcome, successConditionResults,
      witnessActorKeys, effectKeys,
    }
    return {
      authorization,
      outcome,
      failureReason: outcome === 'failure' ? { code: 'crime-attempt-failed', message: crime.failureMessage } : null,
    }
  }

  const assertAuthorization = (input: {
    authorization: TextOpenWorldCrimeAuthorizationV1
    state: TextOpenWorldEffectStateV1
    conditionResults?: ConditionResults
  }) => {
    const conditionResults = input.conditionResults ?? Object.fromEntries(
      input.authorization.successConditionResults.map(result => [result.conditionKey, result.satisfied]),
    )
    const expected = prepare({
      actionKey: input.authorization.actionKey,
      targetActorKey: input.authorization.targetActorKey,
      state: input.state,
      conditionResults,
    }).authorization
    if (canonicalProductProductionJsonV2(expected) !== canonicalProductProductionJsonV2(input.authorization)) {
      fail(new SfProjectCopyText("/source_31eecaa9980f4a9e9949de74",'犯罪授权与当前确定性状态不一致'))
    }
  }

  return { prepare, assertAuthorization }
}
