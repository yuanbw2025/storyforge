import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type {
  TtrpgDegreeV2,
  TtrpgEffectAudienceV2,
  TtrpgEffectPlanV2,
  TtrpgEffectPrimitiveV2,
} from '../types'

const KEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/
const DEGREES = new Set<TtrpgDegreeV2>([
  'critical-success', 'extreme-success', 'hard-success', 'success',
  'partial-success', 'failure', 'critical-failure',
])

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_15a9eeaa1151ecce826dddc4", `[ttrpg-effect-plan] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(row: Record<string, unknown>, expected: string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(row).sort().join(',')
  if (actual !== [...expected].sort().join(',')) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_2a52cd0a556e5a8ec27b22e8",`${sfDetailP02} 字段不精确:${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual)))
}

function key(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string') fail(((sfDetailP03)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP03} 必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const result = value.trim().normalize('NFC')
  if (!KEY.test(result)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_0269aca940ae91997468e241",`${sfDetailP04} 不是稳定引用`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return result
}

function nullableKey(value: unknown, label: string | SfProjectCopyFragment): string | null {
  return value == null ? null : key(value, label)
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 4_000): string {
  if (typeof value !== 'string') fail(((sfDetailP05)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP05} 必须是字符串`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  const result = value.trim().normalize('NFC')
  if (!result || result.length > maximum) fail(((sfDetailP06)=>new SfProjectCopyText("/source_cf7a17e1a1147277c73b3e4b",`${sfDetailP06} 为空或过长`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return result
}

function finite(value: unknown, label: string | SfProjectCopyFragment, minimum = -1_000_000, maximum = 1_000_000): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) {
    fail(((sfDetailP07)=>new SfProjectCopyText("/source_5777b60ebcd7a3db65d896f2",`${sfDetailP07} 数值无效`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  }
  return value
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  const result = finite(value, label, minimum, maximum)
  if (!Number.isInteger(result)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_40a57d561df308167786b467",`${sfDetailP08} 必须是整数`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}

function operation<T extends string>(value: unknown, allowed: readonly T[], label: string | SfProjectCopyFragment): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP09} 无效`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return value as T
}

function parseEffect(value: unknown, index: number): TtrpgEffectPrimitiveV2 {
  const label = `effects[${index}]`
  const row = object(value, label)
  const family = operation(row.family, ['numeric', 'condition', 'item', 'ability', 'advancement', 'social', 'story'] as const, sfCopyPath(["",".family"],[sfCopyParameter(label)]))
  const effectKey = key(row.effectKey, sfCopyPath(["",".effectKey"],[sfCopyParameter(label)]))
  const targetRef = key(row.targetRef, sfCopyPath(["",".targetRef"],[sfCopyParameter(label)]))
  if (family === 'numeric') {
    exact(row, ['effectKey', 'family', 'operation', 'targetRef', 'valueKey', 'amount'], label)
    return {
      effectKey, family, targetRef,
      operation: operation(row.operation, ['resource.gain', 'resource.spend', 'resource.set', 'damage', 'healing', 'stress', 'currency'] as const, sfCopyPath(["",".operation"],[sfCopyParameter(label)])),
      valueKey: key(row.valueKey, sfCopyPath(["",".valueKey"],[sfCopyParameter(label)])),
      amount: finite(row.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)])),
    }
  }
  if (family === 'condition') {
    exact(row, ['effectKey', 'family', 'operation', 'targetRef', 'conditionKey', 'stacks', 'duration'], label)
    const parsedOperation = operation(row.operation, ['condition.apply', 'condition.remove'] as const, sfCopyPath(["",".operation"],[sfCopyParameter(label)]))
    const stacks = integer(row.stacks, sfCopyPath(["",".stacks"],[sfCopyParameter(label)]), 0, 100)
    if (parsedOperation === 'condition.apply' && stacks < 1) fail(((sfDetailP010)=>new SfProjectCopyText("/source_24fa373f5875ba6bb28f0398",`${sfDetailP010}.stacks 应用条件时必须大于零`,{p0:sfDetailP010}))(sfCopyParameter(label)))
    return {
      effectKey, family, operation: parsedOperation, targetRef,
      conditionKey: key(row.conditionKey, sfCopyPath(["",".conditionKey"],[sfCopyParameter(label)])), stacks,
      duration: row.duration == null ? null : integer(row.duration, sfCopyPath(["",".duration"],[sfCopyParameter(label)]), 1, 10_000),
    }
  }
  if (family === 'item') {
    exact(row, ['effectKey', 'family', 'operation', 'targetRef', 'itemDefinitionRef', 'itemInstanceRef', 'destinationRef', 'amount'], label)
    const parsedOperation = operation(row.operation, ['item.grant', 'item.remove', 'item.transfer', 'item.use', 'item.damage', 'item.repair', 'item.equip'] as const, sfCopyPath(["",".operation"],[sfCopyParameter(label)]))
    const itemDefinitionRef = nullableKey(row.itemDefinitionRef, sfCopyPath(["",".itemDefinitionRef"],[sfCopyParameter(label)]))
    const itemInstanceRef = nullableKey(row.itemInstanceRef, sfCopyPath(["",".itemInstanceRef"],[sfCopyParameter(label)]))
    const destinationRef = nullableKey(row.destinationRef, sfCopyPath(["",".destinationRef"],[sfCopyParameter(label)]))
    if (parsedOperation === 'item.grant' ? itemDefinitionRef == null : itemInstanceRef == null) {
      fail(((sfDetailP011)=>new SfProjectCopyText("/source_092046d2d51be643d4361e49",`${sfDetailP011} 缺少对应物品定义或实例引用`,{p0:sfDetailP011}))(sfCopyParameter(label)))
    }
    if (parsedOperation === 'item.transfer' && destinationRef == null) fail(((sfDetailP012)=>new SfProjectCopyText("/source_88f7018f09e4e17d037f7fa2",`${sfDetailP012} 转移缺少 destinationRef`,{p0:sfDetailP012}))(sfCopyParameter(label)))
    return {
      effectKey, family, operation: parsedOperation, targetRef,
      itemDefinitionRef, itemInstanceRef, destinationRef,
      amount: integer(row.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)]), 1, 100_000),
    }
  }
  if (family === 'ability') {
    exact(row, ['effectKey', 'family', 'operation', 'targetRef', 'abilityKey', 'amount', 'clockRef'], label)
    const parsedOperation = operation(row.operation, ['ability.unlock', 'ability.disable', 'usage.consume', 'usage.restore', 'usage.reset', 'cooldown.start', 'cooldown.clear'] as const, sfCopyPath(["",".operation"],[sfCopyParameter(label)]))
    const amount = row.amount == null ? null : integer(row.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)]), 0, 100_000)
    const clockRef = nullableKey(row.clockRef, sfCopyPath(["",".clockRef"],[sfCopyParameter(label)]))
    if (['usage.consume', 'usage.restore'].includes(parsedOperation) && (amount == null || amount < 1)) {
      fail(((sfDetailP013)=>new SfProjectCopyText("/source_29a3f09f596139c1c714cd33",`${sfDetailP013} 次数变更缺少正 amount`,{p0:sfDetailP013}))(sfCopyParameter(label)))
    }
    if (parsedOperation === 'cooldown.start' && clockRef == null) fail(((sfDetailP014)=>new SfProjectCopyText("/source_5c24febd106103d936ad1fbe",`${sfDetailP014} 冷却启动缺少 clockRef`,{p0:sfDetailP014}))(sfCopyParameter(label)))
    return { effectKey, family, operation: parsedOperation, targetRef, abilityKey: key(row.abilityKey, sfCopyPath(["",".abilityKey"],[sfCopyParameter(label)])), amount, clockRef }
  }
  if (family === 'advancement') {
    exact(row, ['effectKey', 'family', 'operation', 'targetRef', 'advancementKey', 'amount'], label)
    return {
      effectKey, family, targetRef,
      operation: operation(row.operation, ['xp', 'milestone', 'level', 'rank', 'attribute-points', 'skill-points', 'advancement.choice'] as const, sfCopyPath(["",".operation"],[sfCopyParameter(label)])),
      advancementKey: key(row.advancementKey, sfCopyPath(["",".advancementKey"],[sfCopyParameter(label)])),
      amount: finite(row.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)])),
    }
  }
  if (family === 'social') {
    exact(row, ['effectKey', 'family', 'operation', 'targetRef', 'socialKey', 'amount'], label)
    return {
      effectKey, family, targetRef,
      operation: operation(row.operation, ['reputation', 'faction', 'relationship', 'wanted', 'debt'] as const, sfCopyPath(["",".operation"],[sfCopyParameter(label)])),
      socialKey: key(row.socialKey, sfCopyPath(["",".socialKey"],[sfCopyParameter(label)])), amount: finite(row.amount, sfCopyPath(["",".amount"],[sfCopyParameter(label)])),
    }
  }
  exact(row, ['effectKey', 'family', 'operation', 'targetRef', 'storyKey', 'value'], label)
  const storyValue = row.value
  if (storyValue != null && !['string', 'number', 'boolean'].includes(typeof storyValue)) fail(((sfDetailP015)=>new SfProjectCopyText("/source_43aefe8892c83b9ee05693e5",`${sfDetailP015}.value 必须是标量`,{p0:sfDetailP015}))(sfCopyParameter(label)))
  if (typeof storyValue === 'number' && !Number.isFinite(storyValue)) fail(((sfDetailP016)=>new SfProjectCopyText("/source_af34cc36fef34f1bab7f4870",`${sfDetailP016}.value 数值无效`,{p0:sfDetailP016}))(sfCopyParameter(label)))
  if (typeof storyValue === 'string' && storyValue.length > 10_000) fail(((sfDetailP017)=>new SfProjectCopyText("/source_723f8ddb28262ce730fa3edd",`${sfDetailP017}.value 过长`,{p0:sfDetailP017}))(sfCopyParameter(label)))
  return {
    effectKey, family, targetRef,
    operation: operation(row.operation, ['clue.discover', 'secret.reveal', 'quest.set', 'clock.advance', 'location.set', 'world-fact.candidate'] as const, sfCopyPath(["",".operation"],[sfCopyParameter(label)])),
    storyKey: key(row.storyKey, sfCopyPath(["",".storyKey"],[sfCopyParameter(label)])),
    value: storyValue as string | number | boolean | null,
  }
}

export function parseTtrpgEffectPlanV2(value: string | unknown): TtrpgEffectPlanV2 {
  let raw = value
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw) } catch { fail(new SfProjectCopyText("/source_e69d6032f72bf877d8ca8f95",'不是合法 JSON')) }
  }
  const root = object(raw, 'effectPlan')
  exact(root, ['schema', 'version', 'planKey', 'degree', 'sourceEventId', 'ruleRef', 'reason', 'audience', 'idempotencyKey', 'status', 'effects'], 'effectPlan')
  if (root.schema !== 'storyforge.ttrpg-effect-plan' || root.version !== 2) fail(new SfProjectCopyText("/source_bfa0c1136baa7be790e1f4df",'schema/version 无效'))
  if (!DEGREES.has(root.degree as TtrpgDegreeV2)) fail(new SfProjectCopyText("/source_e38036842bc39e7a86fda651",'degree 无效'))
  const audience = text(root.audience, 'audience', 220)
  if (!['public', 'party', 'gm'].includes(audience) && !/^actor:[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(audience)) {
    fail(new SfProjectCopyText("/source_d6e61ff5120fd8e1583f9e62",'audience 无效'))
  }
  const status = operation(root.status, ['immediate', 'pending-choice'] as const, 'status')
  if (!Array.isArray(root.effects) || root.effects.length > 100) fail(new SfProjectCopyText("/source_1b292ceecd8d70bfe9ffeb6b",'effects 必须是有界数组'))
  const effects = root.effects.map(parseEffect)
  if (new Set(effects.map(effect => effect.effectKey)).size !== effects.length) fail(new SfProjectCopyText("/source_1085dbc946630cc06ffb5ca9",'effectKey 不允许重复'))
  if (status === 'immediate' && !effects.length) fail(new SfProjectCopyText("/source_d00e78953af73ba4977fb37e",'即时 EffectPlan 不得为空'))
  if (status === 'pending-choice' && effects.length < 2) fail(new SfProjectCopyText("/source_f063b5844a39d615851bb2c1",'待选择 EffectPlan 至少需要两个互斥选项'))
  return {
    schema: 'storyforge.ttrpg-effect-plan', version: 2,
    planKey: key(root.planKey, 'planKey'), degree: root.degree as TtrpgDegreeV2,
    sourceEventId: key(root.sourceEventId, 'sourceEventId'), ruleRef: key(root.ruleRef, 'ruleRef'),
    reason: text(root.reason, 'reason'), audience: audience as TtrpgEffectAudienceV2,
    idempotencyKey: key(root.idempotencyKey, 'idempotencyKey'), status, effects,
  }
}

export function assertDegreeEffectPlansDifferV2(plans: TtrpgEffectPlanV2[]): void {
  const byDegree = new Map<TtrpgDegreeV2, string>()
  for (const raw of plans) {
    const plan = parseTtrpgEffectPlanV2(raw)
    const mechanical = JSON.stringify(plan.effects)
    const prior = byDegree.get(plan.degree)
    if (prior != null && prior !== mechanical) fail(((sfDetailP018)=>new SfProjectCopyText("/source_8d94f59ca514c227118c3e12",`同一成功等级 ${sfDetailP018} 存在冲突效果`,{p0:sfDetailP018}))(sfCopyParameter(plan.degree)))
    byDegree.set(plan.degree, mechanical)
  }
  const successful = [...byDegree.entries()].filter(([degree]) => degree !== 'failure' && degree !== 'critical-failure')
  if (new Set(successful.map(([, mechanical]) => mechanical)).size !== successful.length) {
    fail(new SfProjectCopyText("/source_46e305857f8799b4ad9b2874",'不同成功等级必须产生不同机械效果，不能只更换叙述'))
  }
}
