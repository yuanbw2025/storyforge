import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { RuleActionDefinitionV1, TtrpgRuntimeActionEconomyV2 } from '../types'

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_3007e24e71265fd3e4fbe1e1", `[ttrpg-action-economy] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function boundedInteger(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP0} 无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return Number(value)
}

function actorKey(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string') fail(((sfDetailP02)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP02} 必须是字符串`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  const result = value.trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(result)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return result
}

export function createDormantTtrpgActionEconomyV2(input: {
  actionsPerTurn: number
  reactionsPerRound: number
  freeActionsPerTurn?: number
}): TtrpgRuntimeActionEconomyV2 {
  return {
    schema: 'storyforge.ttrpg-action-economy', version: 2,
    actionsPerTurn: boundedInteger(input.actionsPerTurn, 'actionsPerTurn', 1, 20),
    reactionsPerRound: boundedInteger(input.reactionsPerRound, 'reactionsPerRound', 0, 20),
    freeActionsPerTurn: boundedInteger(input.freeActionsPerTurn ?? 1, 'freeActionsPerTurn', 0, 20),
    sceneKey: null, round: 0, activeActorKey: null, budgets: {},
  }
}

export function startTtrpgActionEconomySceneV2(input: {
  economy: TtrpgRuntimeActionEconomyV2
  sceneKey: string
  turnOrder: string[]
}): TtrpgRuntimeActionEconomyV2 {
  const parsed = parseTtrpgActionEconomyV2(input.economy)
  const sceneKey = actorKey(input.sceneKey, 'sceneKey')
  if (!Array.isArray(input.turnOrder) || !input.turnOrder.length || input.turnOrder.length > 100) fail(new SfProjectCopyText("/source_3abca7906102abc8623699d6",'turnOrder 无效'))
  const turnOrder = input.turnOrder.map((item, index) => actorKey(item, `turnOrder[${index}]`))
  if (new Set(turnOrder).size !== turnOrder.length) fail(new SfProjectCopyText("/source_47cbc8312015eb9c71d46657",'turnOrder 不允许重复'))
  return {
    ...parsed,
    sceneKey,
    round: 1,
    activeActorKey: turnOrder[0],
    budgets: Object.fromEntries(turnOrder.map(key => [key, {
      actionsRemaining: parsed.actionsPerTurn,
      reactionsRemaining: parsed.reactionsPerRound,
      freeActionsRemaining: parsed.freeActionsPerTurn,
    }])),
  }
}

export function parseTtrpgActionEconomyV2(value: unknown): TtrpgRuntimeActionEconomyV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_2c25991c7c3f74aefa2f18ff",'状态必须是对象'))
  const row = value as Record<string, unknown>
  const expected = ['schema', 'version', 'actionsPerTurn', 'reactionsPerRound', 'freeActionsPerTurn', 'sceneKey', 'round', 'activeActorKey', 'budgets']
  if (Object.keys(row).sort().join(',') !== expected.sort().join(',')) fail(new SfProjectCopyText("/source_66eb7148f0ff714c163ff00f",'状态字段不精确'))
  if (row.schema !== 'storyforge.ttrpg-action-economy' || row.version !== 2) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))
  const actionsPerTurn = boundedInteger(row.actionsPerTurn, 'actionsPerTurn', 1, 20)
  const reactionsPerRound = boundedInteger(row.reactionsPerRound, 'reactionsPerRound', 0, 20)
  const freeActionsPerTurn = boundedInteger(row.freeActionsPerTurn, 'freeActionsPerTurn', 0, 20)
  const sceneKey = row.sceneKey == null ? null : actorKey(row.sceneKey, 'sceneKey')
  const activeActorKey = row.activeActorKey == null ? null : actorKey(row.activeActorKey, 'activeActorKey')
  const round = boundedInteger(row.round, 'round', 0, Number.MAX_SAFE_INTEGER)
  if (!row.budgets || typeof row.budgets !== 'object' || Array.isArray(row.budgets)) fail(new SfProjectCopyText("/source_85e1db241569a7fecb33e83f",'budgets 无效'))
  const budgets: TtrpgRuntimeActionEconomyV2['budgets'] = {}
  for (const [rawActorKey, rawBudget] of Object.entries(row.budgets as Record<string, unknown>)) {
    const key = actorKey(rawActorKey, 'budget.actorKey')
    if (!rawBudget || typeof rawBudget !== 'object' || Array.isArray(rawBudget)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_222f79010866bb4e3dece07c",`budget ${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(key)))
    const budget = rawBudget as Record<string, unknown>
    if (Object.keys(budget).sort().join(',') !== 'actionsRemaining,freeActionsRemaining,reactionsRemaining') {
      fail(((sfDetailP05)=>new SfProjectCopyText("/source_a674c0c227d72591bba3c869",`budget ${sfDetailP05} 字段不精确`,{p0:sfDetailP05}))(sfCopyParameter(key)))
    }
    budgets[key] = {
      actionsRemaining: boundedInteger(budget.actionsRemaining, 'actionsRemaining', 0, actionsPerTurn),
      reactionsRemaining: boundedInteger(budget.reactionsRemaining, 'reactionsRemaining', 0, reactionsPerRound),
      freeActionsRemaining: boundedInteger(budget.freeActionsRemaining, 'freeActionsRemaining', 0, freeActionsPerTurn),
    }
  }
  if (sceneKey == null) {
    if (round !== 0 || activeActorKey != null || Object.keys(budgets).length) fail(new SfProjectCopyText("/source_1ac1ff4475d8533e8b4ae257",'休眠行动经济状态不一致'))
  } else if (round < 1 || activeActorKey == null || !budgets[activeActorKey]) {
    fail(new SfProjectCopyText("/source_0d7a54b8c7896b835de3dd86",'活动行动经济状态不一致'))
  }
  return {
    schema: 'storyforge.ttrpg-action-economy', version: 2,
    actionsPerTurn, reactionsPerRound, freeActionsPerTurn,
    sceneKey, round, activeActorKey, budgets,
  }
}

export function spendTtrpgActionEconomyV2(input: {
  economy: TtrpgRuntimeActionEconomyV2
  turnOrder: string[]
  actorKey: string
  phase: RuleActionDefinitionV1['phase']
}): { economy: TtrpgRuntimeActionEconomyV2; nextActorKey: string | null; nextRound: number } {
  const economy = parseTtrpgActionEconomyV2(input.economy)
  const actor = actorKey(input.actorKey, 'actorKey')
  const budget = economy.budgets[actor]
  if (!economy.sceneKey || !budget || !input.turnOrder.includes(actor)) fail(new SfProjectCopyText("/source_7ed4a47fefd284ac587abfc4",'行动者不在当前场景经济账本'))
  const result = structuredClone(economy)
  const mutable = result.budgets[actor]
  if (input.phase === 'reaction') {
    if (mutable.reactionsRemaining < 1) fail(new SfProjectCopyText("/source_424010e17c889c2d192e9d9f",'本轮反应次数已经耗尽'))
    mutable.reactionsRemaining -= 1
    return { economy: result, nextActorKey: null, nextRound: result.round }
  }
  if (result.activeActorKey !== actor) fail(new SfProjectCopyText("/source_796411491a9a517a4fc664c4",'当前还没轮到该行动者'))
  if (input.phase === 'free') {
    if (mutable.freeActionsRemaining < 1) fail(new SfProjectCopyText("/source_192fedad96823204959d8bbe",'本回合自由行动次数已经耗尽'))
    mutable.freeActionsRemaining -= 1
    return { economy: result, nextActorKey: null, nextRound: result.round }
  }
  if (input.phase !== 'action' && input.phase !== 'downtime') fail(new SfProjectCopyText("/source_b8f125c9aaa188f610073bcd",'行动阶段无效'))
  if (mutable.actionsRemaining < 1) fail(new SfProjectCopyText("/source_2a6b6e10c79825e0ead44cfa",'本回合行动次数已经耗尽'))
  mutable.actionsRemaining -= 1
  if (mutable.actionsRemaining > 0) return { economy: result, nextActorKey: null, nextRound: result.round }
  const currentIndex = input.turnOrder.indexOf(actor)
  const nextIndex = (currentIndex + 1) % input.turnOrder.length
  const nextActorKey = input.turnOrder[nextIndex]
  if (nextIndex === 0) {
    result.round += 1
    for (const item of Object.values(result.budgets)) item.reactionsRemaining = result.reactionsPerRound
  }
  result.activeActorKey = nextActorKey
  result.budgets[nextActorKey].actionsRemaining = result.actionsPerTurn
  result.budgets[nextActorKey].freeActionsRemaining = result.freeActionsPerTurn
  return { economy: result, nextActorKey, nextRound: result.round }
}
