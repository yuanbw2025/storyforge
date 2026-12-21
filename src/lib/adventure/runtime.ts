import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { projectCopyParts } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError, joinProjectCopyMessages, projectCopyErrorMessage } from "../../i18n/project-copy-value"
import { ADVENTURE_V2_CORE_CAPABILITIES } from '../types'
import { parseProductRuntimeDiceExpressionV1 } from '../product/runtime-dice'
import type {
  AdventureActionDefinition,
  AdventureCheckEvidence,
  AdventureContent,
  AdventureContentV1,
  AdventureContentV2,
  AdventureEffect,
  AdventureQuestStatus,
  AdventureRequirement,
  AdventureRule,
  AdventureRuntimeState,
  ProductRuntimeEvent,
} from '../types'

const STABLE_KEY = /^[a-zA-Z0-9._:-]+$/

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_c33b91fb71ac55ff679514c2", `[adventure] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) fail(((sfDetailP02)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP02}无效`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value.trim()
}
function key(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 160)
  if (!STABLE_KEY.test(result)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_9032db5229ca64e2495eeb1b",`${sfDetailP03}不是稳定 key`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return result
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP04}无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}
function finite(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum || value > maximum) fail(((sfDetailP05)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP05}无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}
function strings(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || !item.trim())) fail(((sfDetailP06)=>new SfProjectCopyText("/source_050fe838a9625be513b8a267",`${sfDetailP06}必须是字符串数组`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  const result = value.map(item => item.trim())
  if (new Set(result).size !== result.length) fail(((sfDetailP07)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP07}不得重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return result
}
function exactKeys(value: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const allowed = [...expected].sort()
  if (actual.length !== allowed.length || allowed.some((field, index) => field !== actual[index])) {
    fail(((sfDetailP08,sfDetailP1)=>new SfProjectCopyText("/source_8525acdc7fe0ddd6ec4dbae5",`${sfDetailP08}字段不符合合同:${sfDetailP1}`,{p0:sfDetailP08,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}
function unique(values: readonly string[], label: string | SfProjectCopyFragment): void {
  if (new Set(values).size !== values.length) fail(((sfDetailP09)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP09}不得重复`,{p0:sfDetailP09}))(sfCopyParameter(label)))
}
function questStatus(value: unknown): AdventureQuestStatus {
  if (!['locked', 'available', 'active', 'completed', 'failed'].includes(String(value))) fail(new SfProjectCopyText("/source_634b9000c40fedb667b1dc50",'任务状态无效'))
  return String(value) as AdventureQuestStatus
}

function requirement(value: unknown): AdventureRequirement {
  const row = record(value, new SfProjectCopyText("/source_03c2827b3f016d3d97e142a1",'前置条件'))
  const allowed = new Set(['itemKey', 'itemQuantity', 'itemState', 'resourceKey', 'resourceMinimum', 'abilityKey', 'abilityMinimum', 'conditionKey', 'conditionPresent', 'questKey', 'questStatus', 'narrativePath', 'narrativeEquals'])
  if (Object.keys(row).some(field => !allowed.has(field))) fail(new SfProjectCopyText("/source_642c325aaf9d5a4970ff3fe8",'前置条件包含未知字段'))
  const result: AdventureRequirement = {}
  if (row.itemKey != null) result.itemKey = key(row.itemKey, new SfProjectCopyText("/source_758f2689c467ae5e805c8895",'物品条件 key'))
  if (row.itemQuantity != null) result.itemQuantity = integer(row.itemQuantity, new SfProjectCopyText("/source_a8e70422ec234789245e2074",'物品条件数量'), 1, 1_000_000)
  if (row.itemState != null) {
    if (!['carried', 'equipped'].includes(String(row.itemState))) fail(new SfProjectCopyText("/source_75e5c43323183082ab888c15",'物品条件状态无效'))
    result.itemState = String(row.itemState) as 'carried' | 'equipped'
  }
  if ((result.itemQuantity != null || result.itemState != null) && !result.itemKey) {
    fail(new SfProjectCopyText("/source_d7a93d6360590d8907b4c4d1",'物品数量或状态条件必须同时声明 itemKey'))
  }
  if (row.resourceKey != null) result.resourceKey = key(row.resourceKey, new SfProjectCopyText("/source_3aae3d2d52cbfdf5f42e08d1",'资源条件 key'))
  if (row.resourceMinimum != null) result.resourceMinimum = finite(row.resourceMinimum, new SfProjectCopyText("/source_fcc61a3ffb275cb52d9175dc",'资源条件值'), -1_000_000, 1_000_000)
  if (row.abilityKey != null) result.abilityKey = key(row.abilityKey, new SfProjectCopyText("/source_e90ff71eff512c4a30059623",'能力条件 key'))
  if (row.abilityMinimum != null) result.abilityMinimum = finite(row.abilityMinimum, new SfProjectCopyText("/source_4788454e8663e6756cebb793",'能力条件值'), -1_000_000, 1_000_000)
  if (row.conditionKey != null) result.conditionKey = key(row.conditionKey, new SfProjectCopyText("/source_c2239b5dff7619c8b203c4ef",'状态条件 key'))
  if (row.conditionPresent != null) {
    if (typeof row.conditionPresent !== 'boolean') fail(new SfProjectCopyText("/source_872a1459c651378a3be70ec3",'状态条件 present 无效'))
    result.conditionPresent = row.conditionPresent
  }
  if (row.questKey != null) result.questKey = key(row.questKey, new SfProjectCopyText("/source_f8ffd225637b63b6c6749146",'任务条件 key'))
  if (row.questStatus != null) result.questStatus = questStatus(row.questStatus)
  if (row.narrativePath != null) result.narrativePath = key(row.narrativePath, new SfProjectCopyText("/source_19e94a8fce58940650942519",'叙事变量路径'))
  if (Object.prototype.hasOwnProperty.call(row, 'narrativeEquals')) {
    const scalar = row.narrativeEquals
    if (scalar !== null && !['string', 'number', 'boolean'].includes(typeof scalar)) fail(new SfProjectCopyText("/source_b15bac4a61a698492cb7c15e",'叙事变量条件必须是标量'))
    result.narrativeEquals = scalar as string | number | boolean | null
  }
  if (!Object.keys(result).length) fail(new SfProjectCopyText("/source_92a37b543776da9c73e4adfc",'前置条件不能为空'))
  return result
}

function rule(value: unknown): AdventureRule {
  const row = record(value, new SfProjectCopyText("/source_4a819652fd48212ef8ef9565",'行动规则'))
  const kind = String(row.kind ?? '')
  if (kind === 'automatic') return { kind }
  if (kind === 'threshold') return {
    kind, abilityKey: key(row.abilityKey, new SfProjectCopyText("/source_0ba42080ebf39a1b8b2013f9",'门槛能力 key')), difficulty: finite(row.difficulty, new SfProjectCopyText("/source_5d1a591355ff0ca00ba900aa",'门槛难度'), -1_000_000, 1_000_000),
  }
  if (kind === 'random') return {
    kind,
    abilityKey: key(row.abilityKey, new SfProjectCopyText("/source_1ddc3aa638fb21d0dce59826",'随机能力 key')),
    expression: text(row.expression, new SfProjectCopyText("/source_8ad3894a28ca2f49ca311bb3",'随机表达式'), 80),
    difficulty: finite(row.difficulty, new SfProjectCopyText("/source_c94c20a7d045f8db368254d2",'随机难度'), -1_000_000, 1_000_000),
    costlySuccessFloor: row.costlySuccessFloor == null ? null : finite(row.costlySuccessFloor, new SfProjectCopyText("/source_f629e539822c1b6e5e538ea1",'带代价成功下限'), -1_000_000, 1_000_000),
  }
  if (kind === 'resource-payment') return {
    kind, resourceKey: key(row.resourceKey, new SfProjectCopyText("/source_56be3416272659396aad2c20",'支付资源 key')), amount: finite(row.amount, new SfProjectCopyText("/source_cf22d8babf140adc97f7e240",'支付数量'), 0.000001, 1_000_000),
  }
  fail(new SfProjectCopyText("/source_0b292802804a9f4b5c7ae58f",'行动规则类型无效'))
}

function effect(value: unknown): AdventureEffect {
  const row = record(value, new SfProjectCopyText("/source_b4137c56b686a0f4376a647e",'行动效果'))
  switch (row.op) {
    case 'enter-location': return { op: row.op, locationKey: key(row.locationKey, new SfProjectCopyText("/source_4582a6724b96c11058479475",'目标地点 key')) }
    case 'gain-item': return { op: row.op, itemKey: key(row.itemKey, new SfProjectCopyText("/source_7364a582aa749d5a460f83d8",'获得物品 key')), quantity: integer(row.quantity, new SfProjectCopyText("/source_496e93ddfa7c175662b60294",'获得数量'), 1, 1_000_000), claimKey: key(row.claimKey, new SfProjectCopyText("/source_437383b7bd5c37d07fdffbb8",'领取 key')) }
    case 'remove-item': return { op: row.op, itemKey: key(row.itemKey, new SfProjectCopyText("/source_cbb235a4be932a2e7663888c",'移除物品 key')), quantity: integer(row.quantity, new SfProjectCopyText("/source_eb9508318cf182084d0b7d93",'移除数量'), 1, 1_000_000) }
    case 'transfer-item': return { op: row.op, itemKey: key(row.itemKey, new SfProjectCopyText("/source_4ce38606ada430ff90c8ca53",'转移物品 key')), quantity: integer(row.quantity, new SfProjectCopyText("/source_6e9e18da5e95646bec356ca6",'转移数量'), 1, 1_000_000), toOwnerKey: key(row.toOwnerKey, new SfProjectCopyText("/source_9291094ee0240d9b8094cc21",'接收者 key')) }
    case 'change-item-state': {
      if (row.state !== 'carried' && row.state !== 'equipped') fail(new SfProjectCopyText("/source_160f7bb8b6fdf4f173eeb451",'物品目标状态无效'))
      return { op: row.op, itemKey: key(row.itemKey, new SfProjectCopyText("/source_14d2e6eeb733aa21d107cad3",'物品 key')), state: row.state }
    }
    case 'change-resource': return { op: row.op, resourceKey: key(row.resourceKey, new SfProjectCopyText("/source_b45076babc2aa3989ce1e89e",'资源 key')), delta: finite(row.delta, new SfProjectCopyText("/source_3e793ad5d35e610631721e84",'资源变化'), -1_000_000, 1_000_000) }
    case 'change-ability': return { op: row.op, abilityKey: key(row.abilityKey, new SfProjectCopyText("/source_2e5e6bcf0a39af2acc388af7",'能力 key')), delta: finite(row.delta, new SfProjectCopyText("/source_b74ff9e3172e7c3a2472daed",'能力变化'), -1_000_000, 1_000_000) }
    case 'apply-condition': return { op: row.op, conditionKey: key(row.conditionKey, new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key')), duration: row.duration == null ? null : integer(row.duration, new SfProjectCopyText("/source_7eb293fe5ed40c127b5ca6a9",'状态持续'), 1, 1_000_000) }
    case 'remove-condition': return { op: row.op, conditionKey: key(row.conditionKey, new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key')) }
    case 'accept-quest': return { op: row.op, questKey: key(row.questKey, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')) }
    case 'complete-objective': return { op: row.op, questKey: key(row.questKey, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')), objectiveKey: key(row.objectiveKey, new SfProjectCopyText("/source_8ac2e54111e001be02d9e674",'目标 key')) }
    case 'fail-quest': return { op: row.op, questKey: key(row.questKey, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')) }
    default: fail(new SfProjectCopyText("/source_76a4f859bc92aa16a027709d",'行动效果类型无效'))
  }
}

function action(value: unknown): AdventureActionDefinition {
  const row = record(value, new SfProjectCopyText("/source_253fb75906c692ba3b0a4ab7",'行动'))
  const kind = String(row.kind ?? '') as AdventureActionDefinition['kind']
  if (!['look', 'move', 'talk', 'take', 'give', 'use', 'inspect', 'attempt', 'rest', 'quest-action'].includes(kind)) fail(new SfProjectCopyText("/source_c32a56e208f206434a8b22a9",'行动 kind 无效'))
  if (typeof row.repeatable !== 'boolean') fail(new SfProjectCopyText("/source_a905b93c85194b2822797e9a",'行动 repeatable 无效'))
  const interaction = row.interaction == null ? null : (() => {
    const binding = record(row.interaction, new SfProjectCopyText("/source_fb68027914f4f2d30d535d64",'交谈互动绑定'))
    return {
      participantKey: key(binding.participantKey, new SfProjectCopyText("/source_67b41226f08ee66bcac6d8d8",'交谈角色 key')),
      sceneKey: key(binding.sceneKey, new SfProjectCopyText("/source_c328ab77c2ccabc51959c953",'交谈场景 key')),
      ruleKey: key(binding.ruleKey, new SfProjectCopyText("/source_c76431db9abb571c76b9da04",'交谈规则 key')),
    }
  })()
  if (kind === 'talk' && !interaction) fail(new SfProjectCopyText("/source_cca7291088ca3dead114fb73",'talk 行动必须绑定共享角色互动场景与规则'))
  if (kind !== 'talk' && interaction) fail(new SfProjectCopyText("/source_e26a1665de3ec00abee4ef47",'只有 talk 行动可以绑定共享角色互动'))
  return {
    key: key(row.key, new SfProjectCopyText("/source_fa0e62a73432fe8c5d8655dc",'行动 key')), kind, label: text(row.label, new SfProjectCopyText("/source_0fe3889c2eb1aa2fbc1c8b34",'行动名称'), 240),
    description: text(row.description, new SfProjectCopyText("/source_e01bf90d0012d9df02cd2608",'行动说明'), 4_000), locationKey: key(row.locationKey, new SfProjectCopyText("/source_f1ee9621c6f33c3da69c1ab1",'行动地点 key')),
    targetKey: row.targetKey == null ? null : key(row.targetKey, new SfProjectCopyText("/source_ebb17ab53e99144e4e2b1094",'行动目标 key')),
    requirements: Array.isArray(row.requirements) ? row.requirements.map(requirement) : fail(new SfProjectCopyText("/source_621fbcfb74cfaf16f4c4340c",'行动前置条件必须是数组')),
    rule: rule(row.rule),
    successEffects: Array.isArray(row.successEffects) ? row.successEffects.map(effect) : fail(new SfProjectCopyText("/source_0468cac6a3f9543fc33975c2",'成功效果必须是数组')),
    costlySuccessEffects: Array.isArray(row.costlySuccessEffects) ? row.costlySuccessEffects.map(effect) : fail(new SfProjectCopyText("/source_4f1720ec349b8b93e70ee042",'代价效果必须是数组')),
    failureEffects: Array.isArray(row.failureEffects) ? row.failureEffects.map(effect) : fail(new SfProjectCopyText("/source_928808e61618b4295fbdba5a",'失败效果必须是数组')),
    successText: text(row.successText, new SfProjectCopyText("/source_cfb8c2b6daeb29099abaccc9",'成功文本')), costlySuccessText: text(row.costlySuccessText, new SfProjectCopyText("/source_4b145bd7ae0a49a6a14c9469",'代价成功文本')),
    failureText: text(row.failureText, new SfProjectCopyText("/source_7bfc03c27ef47064f11c8697",'失败文本')), unavailableText: text(row.unavailableText, new SfProjectCopyText("/source_e395e2449ddcac35f0f7db3f",'不可用文本'), 4_000),
    repeatable: row.repeatable,
    narrativeChoiceKey: row.narrativeChoiceKey == null ? null : key(row.narrativeChoiceKey, new SfProjectCopyText("/source_c8e508ebf0b63a488de3a23e",'Narrative Choice key')),
    interaction,
  }
}

// Preserve the frozen V1/V2 reader grammar. This is a historical shape check,
// not execution admission; new previews/releases use the pinned runtime parser.
function validateHistoricalExpressionShape(value: string): void {
  if (!/^\d{1,3}d\d{1,4}(?:[+-]\d{1,7})?$/.test(value.trim().toLowerCase())) fail(((sfDetailP010)=>new SfProjectCopyText("/source_0ae6c1ceb264a028621c5d0b",`随机表达式无效:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(value)))
}

function adventureActionDiceFailureV1(action: AdventureActionDefinition): SfProjectCopyFragment | null {
  if (action.rule.kind !== 'random') return null
  try { parseProductRuntimeDiceExpressionV1(action.rule.expression); return null }
  catch (cause) {
    const detail = projectCopyErrorMessage(cause) ?? (cause instanceof Error ? cause.message : String(cause))
    return new SfProjectCopyText('/source_29a9845433ccbc01cc3f378e',
      `行动 ${action.key} 的随机表达式 ${action.rule.expression} 不受当前冻结骰式执行器支持：${detail}`,
      { p0: action.key, p1: action.rule.expression, p2: detail })
  }
}

/** Admission for newly produced content, using the exact parser that settles
 * formal actions. Validation never normalizes stored expressions or old hashes. */
export function assertAdventureRuntimeDiceSupportV1(content: AdventureContent): void {
  const errors = content.actions.map(adventureActionDiceFailureV1).filter(error => error !== null)
  if (errors.length) fail(joinProjectCopyMessages(errors, new SfProjectCopyText('/source_a1ca30adcc8772803d4eeba8', '；')))
}

export interface AdventureContentReport {
  valid: boolean
  errors: string[]
  warnings: string[]
  unreachableLocationKeys: string[]
  unavailableQuestKeys: string[]
  sourceLessItemKeys: string[]
}

function narrativeProjectionKey(value: string): string {
  return value.replace(/[^a-zA-Z0-9_]/g, '_')
}

/**
 * Player-visible deterministic projection consumed by the shared Narrative
 * condition DSL. Stable author keys are normalized only at this boundary so
 * content and event identities retain their original values.
 */
export function adventureNarrativeProjection(state: AdventureRuntimeState): Record<string, unknown> {
  const keyed = <T>(values: readonly T[], getKey: (value: T) => string, getValue: (value: T) => unknown) => {
    const result: Record<string, unknown> = {}
    for (const value of values) {
      const key = narrativeProjectionKey(getKey(value))
      if (Object.prototype.hasOwnProperty.call(result, key)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_685f674188624236d3815bbe",`Narrative 投影 key 冲突:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(key)))
      result[key] = getValue(value)
    }
    return result
  }
  return {
    version: state.version,
    currentLocationKey: state.currentLocationKey,
    visited: keyed(state.visitedLocationKeys, value => value, () => true),
    inventory: keyed(
      state.inventory.filter(item => item.ownerKey === 'player' && item.state !== 'transferred'),
      item => item.itemKey,
      item => item.quantity,
    ),
    resources: structuredClone(state.resources),
    abilities: structuredClone(state.abilities),
    equipped: keyed(
      state.inventory.filter(item => item.ownerKey === 'player' && item.state === 'equipped'),
      item => item.itemKey,
      () => true,
    ),
    conditions: keyed(state.conditions, item => item.conditionKey, item => item.duration ?? true),
    quests: keyed(state.quests, item => item.questKey, item => ({
      status: item.status,
      objectives: keyed(item.objectives, objective => objective.objectiveKey, objective => objective.completed),
    })),
  }
}

function parseAdventureContentV1(value: string | AdventureContentV1 | Record<string, unknown>): AdventureContentV1 {
  const source: unknown = typeof value === 'string' ? (() => { try { return JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_5504e8d691fd82e9c4a3858f",'内容不是合法 JSON')) } })() : value
  const row = record(source, new SfProjectCopyText("/source_ab10091f0fdf75d2dd504731",'冒险内容'))
  if (row.version !== 1 || row.playerKey !== 'player') fail(new SfProjectCopyText("/source_3f5b9f1e26485ed8faf73612",'内容版本或玩家 key 无效'))
  const playerIdentity = row.playerIdentity == null ? null : (() => {
    const identity = record(row.playerIdentity, new SfForwardedCopy("/source_7ce2ec01d363c98f273345ac",'玩家身份'))
    return {
      name: text(identity.name, new SfProjectCopyText("/source_8917759d4d0f8547139717f8",'玩家姓名'), 240),
      description: text(identity.description, new SfProjectCopyText("/source_ef0ee4ed7010175e9d8140af",'玩家身份说明'), 4_000),
    }
  })()
  const locations = (Array.isArray(row.locations) ? row.locations : fail(new SfProjectCopyText("/source_c4044d8f969d722ddb914191",'地点必须是数组'))).map(raw => {
    const item = record(raw, new SfForwardedCopy("/source_55b8aaed71d132f626a13a11",'地点')); return { key: key(item.key, new SfProjectCopyText("/source_6251d98e9e41bf094ca99e92",'地点 key')), title: text(item.title, new SfProjectCopyText("/source_9b157fe4657687a77da679d6",'地点标题'), 240), description: text(item.description, new SfProjectCopyText("/source_347be32af388a11fa82fa6c6",'地点说明'), 8_000), tags: strings(item.tags, new SfProjectCopyText("/source_312a135ef39a133de8023e0d",'地点标签')) }
  })
  const objects = (Array.isArray(row.objects) ? row.objects : fail(new SfProjectCopyText("/source_37d40219d28a12df910a794d",'交互物必须是数组'))).map(raw => {
    const item = record(raw, new SfProjectCopyText("/source_30a2bfa66a88453731378208",'交互物')); return { key: key(item.key, new SfProjectCopyText("/source_7edf8d2b4a378fc6a4aedd06",'交互物 key')), locationKey: key(item.locationKey, new SfProjectCopyText("/source_c35d897b6dc9217c8999f766",'交互物地点 key')), title: text(item.title, new SfProjectCopyText("/source_f05dcec3d804631007bd1aa3",'交互物标题'), 240), description: text(item.description, new SfProjectCopyText("/source_eac29384292fd8dbdeaf3702",'交互物说明'), 8_000), tags: strings(item.tags, new SfProjectCopyText("/source_28ffa93c22aaca52c95c2d51",'交互物标签')) }
  })
  const items = (Array.isArray(row.items) ? row.items : fail(new SfProjectCopyText("/source_d8f2f9ed3a6aa966e247680f",'物品必须是数组'))).map(raw => {
    const item = record(raw, new SfForwardedCopy("/source_ab42f07de8c8c114c5faf0ea",'物品')); if (typeof item.stackable !== 'boolean' || typeof item.consumable !== 'boolean') fail(new SfProjectCopyText("/source_119cb6c58500bbef66239b01",'物品布尔字段无效'))
    return { key: key(item.key, new SfProjectCopyText("/source_14d2e6eeb733aa21d107cad3",'物品 key')), title: text(item.title, new SfProjectCopyText("/source_1472ef85d21f6bf79e6761c2",'物品标题'), 240), description: text(item.description, new SfProjectCopyText("/source_b4211f9eff20af917e6d4a9b",'物品说明'), 8_000), tags: strings(item.tags, new SfProjectCopyText("/source_5df30a73af25ecc4857a5d19",'物品标签')), stackable: item.stackable, consumable: item.consumable }
  })
  const abilities = (Array.isArray(row.abilities) ? row.abilities : fail(new SfProjectCopyText("/source_91d72c7caf597495d9eef4a6",'能力必须是数组'))).map(raw => {
    const item = record(raw, new SfForwardedCopy("/source_e17b900728b82b05f55d3b41",'能力')); const minimum = finite(item.minimum, new SfProjectCopyText("/source_74addc365bd821b166722846",'能力下限'), -1_000_000, 1_000_000); const maximum = finite(item.maximum, new SfProjectCopyText("/source_836a687adb3637cf5b80ff8f",'能力上限'), minimum, 1_000_000)
    return { key: key(item.key, new SfProjectCopyText("/source_2e5e6bcf0a39af2acc388af7",'能力 key')), title: text(item.title, new SfProjectCopyText("/source_59b4b87f9d2d4a146a883135",'能力标题'), 240), description: text(item.description, new SfProjectCopyText("/source_68d67ce74e5c99806ae06bf6",'能力说明'), 8_000), initial: finite(item.initial, new SfProjectCopyText("/source_37fb3105ad0869b8386abeb2",'能力初值'), minimum, maximum), minimum, maximum }
  })
  const conditions = (Array.isArray(row.conditions) ? row.conditions : fail(new SfProjectCopyText("/source_b26ba549cf1a54655391720a",'状态必须是数组'))).map(raw => {
    const item = record(raw, new SfForwardedCopy("/source_e0a17c9963046f3ca48d2f61",'状态')); return { key: key(item.key, new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key')), title: text(item.title, new SfProjectCopyText("/source_ff64fe6e86e767f8070df15d",'状态标题'), 240), description: text(item.description, new SfProjectCopyText("/source_bcf16aa5e986981739f5a0ce",'状态说明'), 8_000) }
  })
  const resources = (Array.isArray(row.resources) ? row.resources : fail(new SfProjectCopyText("/source_421a200dce330b3e6838c160",'资源必须是数组'))).map(raw => {
    const item = record(raw, new SfForwardedCopy("/source_daa6d02a55bc3de909f27179",'资源')); const minimum = finite(item.minimum, new SfProjectCopyText("/source_371385bf30c02d4ef0968a0c",'资源下限'), -1_000_000, 1_000_000); const maximum = finite(item.maximum, new SfProjectCopyText("/source_89d419958e1122b9b505d224",'资源上限'), minimum, 1_000_000)
    return { key: key(item.key, new SfProjectCopyText("/source_b45076babc2aa3989ce1e89e",'资源 key')), title: text(item.title, new SfProjectCopyText("/source_bcc2c7464e13d8528a24a973",'资源标题'), 240), initial: finite(item.initial, new SfProjectCopyText("/source_62f3a0813fe3c982933d7593",'资源初值'), minimum, maximum), minimum, maximum }
  })
  const actions = (Array.isArray(row.actions) ? row.actions : fail(new SfProjectCopyText("/source_9573f09aef809b9db1862f32",'行动必须是数组'))).map(action)
  const quests = (Array.isArray(row.quests) ? row.quests : fail(new SfProjectCopyText("/source_7fe42c7a9351ad6cd205b749",'任务必须是数组'))).map(raw => {
    const item = record(raw, new SfForwardedCopy("/source_f63fecd6a525b4704b917704",'任务'))
    const objectives = (Array.isArray(item.objectives) ? item.objectives : fail(new SfProjectCopyText("/source_88cd4d767c2a13b164b661f6",'任务目标必须是数组'))).map(rawObjective => {
      const objective = record(rawObjective, new SfProjectCopyText("/source_f617beed33b049918b00a621",'任务目标')); if (typeof objective.optional !== 'boolean') fail(new SfProjectCopyText("/source_a1c75710e053993c25ac0a2b",'任务目标 optional 无效'))
      return { key: key(objective.key, new SfProjectCopyText("/source_8ac2e54111e001be02d9e674",'目标 key')), title: text(objective.title, new SfProjectCopyText("/source_4e7a57dc8efa94b10ef4cd1d",'目标标题'), 500), optional: objective.optional, alternativeActionKeys: strings(objective.alternativeActionKeys, new SfProjectCopyText("/source_041fe1f32f5372a3cdce411f",'目标替代行动')) }
    })
    return { key: key(item.key, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')), title: text(item.title, new SfProjectCopyText("/source_f118de64d6ec8f5befccab2a",'任务标题'), 240), description: text(item.description, new SfProjectCopyText("/source_a26c64a6aaea9dd85f34aac1",'任务说明'), 8_000), initialStatus: questStatus(item.initialStatus), prerequisites: Array.isArray(item.prerequisites) ? item.prerequisites.map(requirement) : fail(new SfProjectCopyText("/source_3f000e500edf8ea6fede76a9",'任务前置必须是数组')), objectives, rewardEffects: Array.isArray(item.rewardEffects) ? item.rewardEffects.map(effect) : fail(new SfProjectCopyText("/source_7f87425f5a6e91afe966bf71",'任务奖励必须是数组')), completionNodeKey: item.completionNodeKey == null ? null : key(item.completionNodeKey, new SfProjectCopyText("/source_9795ca64a5203ec5ef7b1ae9",'任务完成节点')), failureNodeKey: item.failureNodeKey == null ? null : key(item.failureNodeKey, new SfProjectCopyText("/source_f29b9f1624b5893696251f74",'任务失败节点')) }
  })
  const initialInventory = (Array.isArray(row.initialInventory) ? row.initialInventory : fail(new SfProjectCopyText("/source_84b94d1524655db1fe728c34",'初始背包必须是数组'))).map(raw => {
    const item = record(raw, new SfProjectCopyText("/source_e042ffaeef67666beaf34600",'初始背包')); return { itemKey: key(item.itemKey, new SfProjectCopyText("/source_2ada0a4db012d822aaced700",'初始物品 key')), quantity: integer(item.quantity, new SfProjectCopyText("/source_aed0b3547e74b26552d6e6a6",'初始物品数量'), 1, 1_000_000) }
  })
  const result: AdventureContentV1 = {
    version: 1,
    initialLocationKey: key(row.initialLocationKey, new SfProjectCopyText("/source_1452708bd533659cb7c7cf06",'初始地点 key')),
    playerKey: 'player',
    ...(playerIdentity ? { playerIdentity } : {}),
    locations,
    objects,
    items,
    abilities,
    conditions,
    resources,
    quests,
    actions,
    initialInventory,
  }
  assertContentForAuthoring(result)
  return structuredClone(result)
}

function optionalStableKey(value: unknown, label: string | SfProjectCopyFragment): string | null {
  return value == null ? null : key(value, label)
}

function assertV2RuleShape(value: unknown, label: string | SfProjectCopyFragment): void {
  const row = record(value, label)
  const fields = row.kind === 'automatic'
    ? ['kind']
    : row.kind === 'threshold'
      ? ['kind', 'abilityKey', 'difficulty']
      : row.kind === 'random'
        ? ['kind', 'abilityKey', 'expression', 'difficulty', 'costlySuccessFloor']
        : row.kind === 'resource-payment'
          ? ['kind', 'resourceKey', 'amount']
          : fail(((sfDetailP012)=>new SfProjectCopyText("/source_813afd311cea70d85b104e7f",`${sfDetailP012}类型无效`,{p0:sfDetailP012}))(sfCopyParameter(label)))
  exactKeys(row, fields, label)
}

function assertV2EffectShape(value: unknown, label: string | SfProjectCopyFragment): void {
  const row = record(value, label)
  const fields = row.op === 'enter-location'
    ? ['op', 'locationKey']
    : row.op === 'gain-item'
      ? ['op', 'itemKey', 'quantity', 'claimKey']
      : row.op === 'remove-item'
        ? ['op', 'itemKey', 'quantity']
        : row.op === 'transfer-item'
          ? ['op', 'itemKey', 'quantity', 'toOwnerKey']
          : row.op === 'change-item-state'
            ? ['op', 'itemKey', 'state']
            : row.op === 'change-resource'
              ? ['op', 'resourceKey', 'delta']
              : row.op === 'change-ability'
                ? ['op', 'abilityKey', 'delta']
                : row.op === 'apply-condition'
                  ? ['op', 'conditionKey', 'duration']
                  : row.op === 'remove-condition'
                    ? ['op', 'conditionKey']
                    : row.op === 'accept-quest' || row.op === 'fail-quest'
                      ? ['op', 'questKey']
                      : row.op === 'complete-objective'
                        ? ['op', 'questKey', 'objectiveKey']
                        : fail(((sfDetailP013)=>new SfProjectCopyText("/source_813afd311cea70d85b104e7f",`${sfDetailP013}类型无效`,{p0:sfDetailP013}))(sfCopyParameter(label)))
  exactKeys(row, fields, label)
}

function parseAdventureContentV2(source: Record<string, unknown>): AdventureContentV2 {
  if (source.schema !== 'storyforge.text-adventure.content' || source.version !== 2 || source.playerKey !== 'player') {
    fail(new SfProjectCopyText("/source_c896826f9737782853a0ab08",'V2 内容 schema/version 或玩家 key 无效'))
  }
  exactKeys(source, [
    'schema', 'version', 'recipeKey', 'playerKey', 'playerIdentity', 'capabilities',
    'regions', 'areas', 'initialLocationKey', 'locations', 'scenes', 'objects',
    'equipmentSlots', 'items', 'abilities', 'conditions', 'resources', 'progression',
    'clock', 'quests', 'actions', 'initialInventory', 'storylets', 'endings', 'media',
  ], new SfProjectCopyText("/source_6e4034253d176b1ffaf1910a",'V2 内容'))
  exactKeys(record(source.playerIdentity, new SfProjectCopyText("/source_2017f8742c2236c1b6e8e422",'V2 玩家身份')), ['name', 'description'], new SfProjectCopyText("/source_2017f8742c2236c1b6e8e422",'V2 玩家身份'))
  const rawActions = Array.isArray(source.actions) ? source.actions.map(item => record(item, new SfProjectCopyText("/source_fadc5ed6c7eee26b1673a41b",'V2 行动'))) : fail(new SfProjectCopyText("/source_03ab0cf06afbbb832d2f5abb",'V2 行动必须是数组'))
  for (const rawAction of rawActions) {
    exactKeys(rawAction, [
      'key', 'kind', 'label', 'description', 'locationKey', 'targetKey', 'requirements', 'rule',
      'successEffects', 'costlySuccessEffects', 'failureEffects', 'successText', 'costlySuccessText',
      'failureText', 'unavailableText', 'repeatable', 'narrativeChoiceKey', 'interaction',
    ], new SfProjectCopyText("/source_fadc5ed6c7eee26b1673a41b",'V2 行动'))
    assertV2RuleShape(rawAction.rule, new SfProjectCopyText("/source_09a9751ce78735a30162e110",'V2 行动规则'))
    for (const field of ['successEffects', 'costlySuccessEffects', 'failureEffects'] as const) {
      const effects = Array.isArray(rawAction[field]) ? rawAction[field] : fail(((sfDetailP014)=>new SfProjectCopyText("/source_2babf6c76b0557119b7d24b8",`V2 行动 ${sfDetailP014} 必须是数组`,{p0:sfDetailP014}))(sfCopyParameter(field)))
      effects.forEach((value, index) => assertV2EffectShape(value, ((sfDetailP015,sfDetailP12)=>new SfProjectCopyText("/source_a8033daeb9bef4b0962fec5d",`V2 行动 ${sfDetailP015}[${sfDetailP12}]`,{p0:sfDetailP015,p1:sfDetailP12}))(sfCopyParameter(field),sfCopyParameter(index))))
    }
    if (rawAction.interaction != null) {
      exactKeys(record(rawAction.interaction, new SfProjectCopyText("/source_721a051d7bc0d48db17d5b3d",'V2 交谈绑定')), ['participantKey', 'sceneKey', 'ruleKey'], new SfProjectCopyText("/source_721a051d7bc0d48db17d5b3d",'V2 交谈绑定'))
    }
  }
  const rawInitialInventory = Array.isArray(source.initialInventory)
    ? source.initialInventory.map(item => record(item, new SfProjectCopyText("/source_3df4eb706ab4952a2f028513",'V2 初始背包')))
    : fail(new SfProjectCopyText("/source_c8bd636f5aafb0a3fa6aaf92",'V2 初始背包必须是数组'))
  rawInitialInventory.forEach(item => exactKeys(item, ['itemKey', 'quantity'], new SfProjectCopyText("/source_3df4eb706ab4952a2f028513",'V2 初始背包')))
  // TEXTADV-2 deliberately reuses the V1 deterministic action/effect
  // language. Parse that shared subset first so no second rules engine is
  // created for the richer product contract.
  const base = parseAdventureContentV1({ ...source, version: 1 })
  const rawLocations = Array.isArray(source.locations) ? source.locations.map(item => record(item, new SfProjectCopyText("/source_976b88a625586690cc4244a7",'V2 地点'))) : fail(new SfProjectCopyText("/source_a67f59555892507b008cb05e",'V2 地点必须是数组'))
  const rawObjects = Array.isArray(source.objects) ? source.objects.map(item => record(item, new SfProjectCopyText("/source_9d0acc661b715042cded3609",'V2 交互物'))) : fail(new SfProjectCopyText("/source_5945bf2ee64e53c6864fd0e1",'V2 交互物必须是数组'))
  const rawItems = Array.isArray(source.items) ? source.items.map(item => record(item, new SfProjectCopyText("/source_c9001232d15682cbb8d010c8",'V2 物品'))) : fail(new SfProjectCopyText("/source_0f5e264b3ddd3218c4d82d1b",'V2 物品必须是数组'))
  const rawAbilities = Array.isArray(source.abilities) ? source.abilities.map(item => record(item, new SfProjectCopyText("/source_8d5524d75d0718da45f208f9",'V2 属性能力'))) : fail(new SfProjectCopyText("/source_ae67a65d02febe3c31ab96de",'V2 属性能力必须是数组'))
  const rawConditions = Array.isArray(source.conditions) ? source.conditions.map(item => record(item, new SfProjectCopyText("/source_5d4af34b3e4b3e397920de9f",'V2 状态'))) : fail(new SfProjectCopyText("/source_ea698577a061d119c5333a79",'V2 状态必须是数组'))
  const rawResources = Array.isArray(source.resources) ? source.resources.map(item => record(item, new SfProjectCopyText("/source_540450220befa6ac0a5e192e",'V2 资源'))) : fail(new SfProjectCopyText("/source_0c1a11c091f1a780be3fc8da",'V2 资源必须是数组'))
  const rawQuests = Array.isArray(source.quests) ? source.quests.map(item => record(item, new SfProjectCopyText("/source_664985729c5a65f6cc481f53",'V2 任务'))) : fail(new SfProjectCopyText("/source_128ecd3d958645e65c218e44",'V2 任务必须是数组'))
  const byKey = (rows: Record<string, unknown>[], target: string, label: string | SfProjectCopyFragment) => rows.find(row => key(row.key, projectCopyParts([label, ' key'])) === target) ?? fail(((sfDetailP016,sfDetailP13)=>new SfProjectCopyText("/source_68fd916a3767e0d863cf2a6c",`${sfDetailP016}缺失:${sfDetailP13}`,{p0:sfDetailP016,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(target)))

  const capabilities = (Array.isArray(source.capabilities) ? source.capabilities : fail(new SfProjectCopyText("/source_adcb6fd4175cc4c22a7b0a49",'V2 capabilities 必须是数组'))).map(raw => {
    const row = record(raw, 'V2 capability')
    exactKeys(row, ['key', 'version', 'enabled', 'required'], 'V2 capability')
    if (typeof row.enabled !== 'boolean' || typeof row.required !== 'boolean') fail(new SfProjectCopyText("/source_60161477a3b5e4c2535aa2dd",'V2 capability 开关无效'))
    return { key: key(row.key, new SfProjectCopyText("/source_6a7414c002830dc8984f0dd6",'V2 capability key')), version: integer(row.version, new SfProjectCopyText("/source_26dec4bc4dae48270d7c1309",'V2 capability 版本'), 1, 1_000), enabled: row.enabled, required: row.required }
  })
  const regions = (Array.isArray(source.regions) ? source.regions : fail(new SfProjectCopyText("/source_9e78554d1de8a39070a30d4f",'V2 大区域必须是数组'))).map(raw => {
    const row = record(raw, new SfProjectCopyText("/source_ad65e604b9c50c0be99147e5",'V2 大区域'))
    exactKeys(row, ['key', 'title', 'description', 'areaKeys', 'tags'], new SfProjectCopyText("/source_ad65e604b9c50c0be99147e5",'V2 大区域'))
    return { key: key(row.key, new SfProjectCopyText("/source_ba63e2395d810cdc5de0cd59",'大区域 key')), title: text(row.title, new SfProjectCopyText("/source_c2de983a4468b8109ca0686e",'大区域标题'), 240), description: text(row.description, new SfProjectCopyText("/source_042353207e8fa4ac165fe3ad",'大区域说明'), 8_000), areaKeys: strings(row.areaKeys, new SfProjectCopyText("/source_4d46fb002aa647c87c78ccfd",'大区域 areaKeys')), tags: strings(row.tags, new SfProjectCopyText("/source_353cde197e9e7132b7e0e71a",'大区域标签')) }
  })
  const areas = (Array.isArray(source.areas) ? source.areas : fail(new SfProjectCopyText("/source_d140fefbbcb82eadf0c7c0a9",'V2 区域必须是数组'))).map(raw => {
    const row = record(raw, new SfProjectCopyText("/source_c1757cfd5b750f95d13c3fe5",'V2 区域'))
    exactKeys(row, ['key', 'regionKey', 'title', 'description', 'locationKeys', 'tags'], new SfProjectCopyText("/source_c1757cfd5b750f95d13c3fe5",'V2 区域'))
    return { key: key(row.key, new SfProjectCopyText("/source_c443dbc284eb97d8f0d2fa56",'区域 key')), regionKey: key(row.regionKey, new SfProjectCopyText("/source_114309db2682a7eb6a567e62",'区域大区 key')), title: text(row.title, new SfProjectCopyText("/source_9a9cee1ba9585f35241055fb",'区域标题'), 240), description: text(row.description, new SfProjectCopyText("/source_a0f02581a468797b99447ffa",'区域说明'), 8_000), locationKeys: strings(row.locationKeys, new SfProjectCopyText("/source_8fe135d431d44522529ce372",'区域 locationKeys')), tags: strings(row.tags, new SfProjectCopyText("/source_8050bdb7308a19023cdf2349",'区域标签')) }
  })
  const scenes = (Array.isArray(source.scenes) ? source.scenes : fail(new SfProjectCopyText("/source_7492f6a37eff320de62d65c2",'V2 场景必须是数组'))).map(raw => {
    const row = record(raw, new SfProjectCopyText("/source_61364e8a3b99eaab649850d3",'V2 场景'))
    exactKeys(row, ['key', 'locationKey', 'title', 'description', 'actionKeys', 'tags'], new SfProjectCopyText("/source_61364e8a3b99eaab649850d3",'V2 场景'))
    return { key: key(row.key, new SfProjectCopyText("/source_08d8cb503586a5cd99aaa773",'场景 key')), locationKey: key(row.locationKey, new SfProjectCopyText("/source_b3db11b55fb19ef0fa910783",'场景地点 key')), title: text(row.title, new SfProjectCopyText("/source_a4e63ffb1c5a90fb4491f1f7",'场景标题'), 240), description: text(row.description, new SfProjectCopyText("/source_e179516f31a7387147564640",'场景说明'), 8_000), actionKeys: strings(row.actionKeys, new SfProjectCopyText("/source_cfa9b875f402f293bcce9a90",'场景 actionKeys')), tags: strings(row.tags, new SfProjectCopyText("/source_e3c95bf6ee675cd9bc7a582c",'场景标签')) }
  })
  const equipmentSlots = (Array.isArray(source.equipmentSlots) ? source.equipmentSlots : fail(new SfProjectCopyText("/source_b2f201d9f480e54ff0f5f46f",'V2 装备槽必须是数组'))).map(raw => {
    const row = record(raw, new SfProjectCopyText("/source_a9c740d5c7392c729e42b78c",'V2 装备槽'))
    exactKeys(row, ['key', 'title', 'acceptsTags'], new SfProjectCopyText("/source_a9c740d5c7392c729e42b78c",'V2 装备槽'))
    return { key: key(row.key, new SfProjectCopyText("/source_9eba42859e6323f4892b58c2",'装备槽 key')), title: text(row.title, new SfProjectCopyText("/source_93738b6830a6ad6ced58a53c",'装备槽标题'), 240), acceptsTags: strings(row.acceptsTags, new SfProjectCopyText("/source_0c332fc11fdab20ba3ad80a4",'装备槽标签')) }
  })
  const progressionRow = record(source.progression, new SfProjectCopyText("/source_273128e5a3867cb0a35ae1ad",'V2 成长配置'))
  exactKeys(progressionRow, ['levelAbilityKey', 'experienceResourceKey', 'skillPointResourceKey', 'experienceThresholds'], new SfProjectCopyText("/source_273128e5a3867cb0a35ae1ad",'V2 成长配置'))
  const thresholds = Array.isArray(progressionRow.experienceThresholds)
    ? progressionRow.experienceThresholds.map((value, index) => integer(value, ((sfDetailP017)=>new SfProjectCopyText("/source_a6072df97773a5b68c6ed852",`经验阈值[${sfDetailP017}]`,{p0:sfDetailP017}))(sfCopyParameter(index)), 0, 1_000_000_000))
    : fail(new SfProjectCopyText("/source_6434de89c417ef3c5334bca1",'经验阈值必须是数组'))
  const progression = {
    levelAbilityKey: key(progressionRow.levelAbilityKey, new SfProjectCopyText("/source_0852783af8b9ffa784e724aa",'等级能力 key')),
    experienceResourceKey: key(progressionRow.experienceResourceKey, new SfProjectCopyText("/source_da99d3ed043f4653ecda2957",'经验资源 key')),
    skillPointResourceKey: key(progressionRow.skillPointResourceKey, new SfProjectCopyText("/source_314f956965f2db3dbf02658c",'技能点资源 key')),
    experienceThresholds: thresholds,
  }
  const clockRow = record(source.clock, new SfProjectCopyText("/source_514f059f0e59f39c8ec21122",'V2 时间配置'))
  exactKeys(clockRow, ['resourceKey', 'dayLengthMinutes', 'startLabel'], new SfProjectCopyText("/source_514f059f0e59f39c8ec21122",'V2 时间配置'))
  const clock = {
    resourceKey: key(clockRow.resourceKey, new SfProjectCopyText("/source_25f7ffaab0e5cf93964eb9cf",'时间资源 key')),
    dayLengthMinutes: integer(clockRow.dayLengthMinutes, new SfProjectCopyText("/source_4058c9ae0d91d8fe750b2bcd",'一日分钟数'), 1, 100_000),
    startLabel: text(clockRow.startLabel, new SfProjectCopyText("/source_9fc56cd8899c9909bf9f54a3",'起始时间标签'), 240),
  }
  const storylets = (Array.isArray(source.storylets) ? source.storylets : fail(new SfProjectCopyText("/source_ee241d234c4640144431014d",'V2 storylets 必须是数组'))).map(raw => {
    const row = record(raw, 'V2 storylet')
    exactKeys(row, ['key', 'title', 'actionKeys', 'requirements', 'once', 'priority'], 'V2 storylet')
    return {
      key: key(row.key, new SfProjectCopyText("/source_4e7c12d9d242e7f5c19dbb65",'storylet key')), title: text(row.title, new SfProjectCopyText("/source_ccff9b89e9689b229a5623cf",'storylet 标题'), 240),
      actionKeys: strings(row.actionKeys, new SfProjectCopyText("/source_cba1d0bde6ff4681e2f9e290",'storylet actionKeys')),
      requirements: Array.isArray(row.requirements) ? row.requirements.map(requirement) : fail(new SfProjectCopyText("/source_95f48d9e97c9f41661701af4",'storylet 前置必须是数组')),
      once: row.once === true ? true : row.once === false ? false : fail(new SfProjectCopyText("/source_47f52dbf40c0ac5b24ee1903",'storylet once 无效')),
      priority: integer(row.priority, new SfProjectCopyText("/source_49245a246dea9fe57b6e0f33",'storylet 优先级'), 0, 1_000_000),
    }
  })
  const endings = (Array.isArray(source.endings) ? source.endings : fail(new SfProjectCopyText("/source_037dc12d3fb627a0296c8f4f",'V2 endings 必须是数组'))).map(raw => {
    const row = record(raw, 'V2 ending')
    exactKeys(row, ['key', 'title', 'narrativeNodeKey', 'requirements', 'priority'], 'V2 ending')
    return {
      key: key(row.key, new SfProjectCopyText("/source_80ffc9953b68b1053cdf4680",'ending key')), title: text(row.title, new SfProjectCopyText("/source_2118e1bad854df6f4e500f01",'ending 标题'), 240),
      narrativeNodeKey: key(row.narrativeNodeKey, new SfProjectCopyText("/source_50bb2c980252ed39a5418d90",'ending 叙事节点 key')),
      requirements: Array.isArray(row.requirements) ? row.requirements.map(requirement) : fail(new SfProjectCopyText("/source_a678def9baf664096c01a7e3",'ending 前置必须是数组')),
      priority: integer(row.priority, new SfProjectCopyText("/source_c1e104161d2f2836288cc94b",'ending 优先级'), 0, 1_000_000),
    }
  })
  const mediaRow = record(source.media, new SfProjectCopyText("/source_312b7a776326f012018c9b7e",'V2 媒资策略'))
  exactKeys(mediaRow, ['mode', 'fallback', 'assetKeys'], new SfProjectCopyText("/source_312b7a776326f012018c9b7e",'V2 媒资策略'))
  if (!['text-only', 'key-illustrations', 'rich-illustrations'].includes(String(mediaRow.mode)) || mediaRow.fallback !== 'text-only') fail(new SfProjectCopyText("/source_259883364f464477635fae48",'V2 媒资策略无效'))
  const media: AdventureContentV2['media'] = {
    mode: mediaRow.mode as AdventureContentV2['media']['mode'],
    fallback: 'text-only',
    assetKeys: strings(mediaRow.assetKeys, new SfProjectCopyText("/source_314e5158be52691dba7e6155",'V2 媒资 assetKeys')).map((value, index) => key(value, ((sfDetailP018)=>new SfProjectCopyText("/source_e7266d09a0d86247aa60546f",`V2 媒资 assetKey[${sfDetailP018}]`,{p0:sfDetailP018}))(sfCopyParameter(index)))),
  }
  const result: AdventureContentV2 = {
    ...base,
    schema: 'storyforge.text-adventure.content',
    version: 2,
    playerIdentity: base.playerIdentity ?? fail(new SfProjectCopyText("/source_9ec045dea4a4001fb81a9c48",'V2 玩家身份不能为空')),
    recipeKey: key(source.recipeKey, 'V2 recipeKey'),
    capabilities,
    regions,
    areas,
    locations: base.locations.map(item => {
      const row = byKey(rawLocations, item.key, new SfProjectCopyText('/source_976b88a625586690cc4244a7', 'V2 地点'))
      exactKeys(row, ['key', 'title', 'description', 'tags', 'areaKey', 'sceneKeys'], new SfProjectCopyText("/source_976b88a625586690cc4244a7",'V2 地点'))
      return { ...item, areaKey: key(row.areaKey, new SfProjectCopyText("/source_64a80aa22fb37ae7591c8a9c",'地点区域 key')), sceneKeys: strings(row.sceneKeys, new SfProjectCopyText("/source_3861fc8cdf5117d36f5b85e5",'地点 sceneKeys')) }
    }),
    scenes,
    objects: base.objects.map(item => {
      const row = byKey(rawObjects, item.key, new SfProjectCopyText('/source_9d0acc661b715042cded3609', 'V2 交互物'))
      exactKeys(row, ['key', 'locationKey', 'title', 'description', 'tags', 'sceneKey'], new SfProjectCopyText("/source_9d0acc661b715042cded3609",'V2 交互物'))
      return { ...item, sceneKey: optionalStableKey(row.sceneKey, new SfProjectCopyText("/source_aedc464fd53e76b7764cbb0c",'交互物场景 key')) }
    }),
    items: base.items.map(item => {
      const row = byKey(rawItems, item.key, new SfProjectCopyText('/source_c9001232d15682cbb8d010c8', 'V2 物品'))
      exactKeys(row, ['key', 'title', 'description', 'tags', 'stackable', 'consumable', 'category', 'equipmentSlotKey', 'modifiers', 'usableActionKey'], new SfProjectCopyText("/source_c9001232d15682cbb8d010c8",'V2 物品'))
      const category = String(row.category) as AdventureContentV2['items'][number]['category']
      if (!['consumable', 'equipment', 'quest', 'material', 'key', 'misc'].includes(category)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_f70f0419eff0b7b5ad484060",`物品分类无效:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(item.key)))
      const modifiers = (Array.isArray(row.modifiers) ? row.modifiers : fail(new SfProjectCopyText("/source_beeb80ae0d81608ded5475d4",'装备修正必须是数组'))).map(rawModifier => {
        const modifier = record(rawModifier, new SfProjectCopyText("/source_4cd361eedd2a9e8584c27c9b",'装备修正'))
        exactKeys(modifier, ['abilityKey', 'delta'], new SfProjectCopyText("/source_4cd361eedd2a9e8584c27c9b",'装备修正'))
        return { abilityKey: key(modifier.abilityKey, new SfProjectCopyText("/source_c2008e5b3b7bb6774f4d252b",'装备修正能力 key')), delta: finite(modifier.delta, new SfProjectCopyText("/source_472dba5d5d2c573f7aa19e5a",'装备修正值'), -1_000_000, 1_000_000) }
      })
      return { ...item, category, equipmentSlotKey: optionalStableKey(row.equipmentSlotKey, new SfProjectCopyText("/source_9eba42859e6323f4892b58c2",'装备槽 key')), modifiers, usableActionKey: optionalStableKey(row.usableActionKey, new SfProjectCopyText("/source_d162bf7b00bd23fa5e923c44",'物品行动 key')) }
    }),
    equipmentSlots,
    abilities: base.abilities.map(item => {
      const row = byKey(rawAbilities, item.key, new SfProjectCopyText('/source_8d5524d75d0718da45f208f9', 'V2 属性能力'))
      exactKeys(row, ['key', 'title', 'description', 'initial', 'minimum', 'maximum', 'role', 'group'], new SfProjectCopyText("/source_8d5524d75d0718da45f208f9",'V2 属性能力'))
      const role = String(row.role)
      if (role !== 'stat' && role !== 'skill') fail(((sfDetailP020)=>new SfProjectCopyText("/source_0ebb259791be0c8f59adc601",`能力 role 无效:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(item.key)))
      return { ...item, role, group: text(row.group, new SfProjectCopyText("/source_4751ba52ec6f4ce75a5f218a",'能力分组'), 240) }
    }),
    conditions: base.conditions.map(item => {
      const row = byKey(rawConditions, item.key, new SfProjectCopyText('/source_5d4af34b3e4b3e397920de9f', 'V2 状态'))
      exactKeys(row, ['key', 'title', 'description', 'tags'], new SfProjectCopyText("/source_5d4af34b3e4b3e397920de9f",'V2 状态'))
      return { ...item, tags: strings(row.tags, new SfProjectCopyText("/source_3cf45f685654a77bf2e84d89",'状态标签')) }
    }),
    resources: base.resources.map(item => {
      const row = byKey(rawResources, item.key, new SfProjectCopyText('/source_540450220befa6ac0a5e192e', 'V2 资源'))
      exactKeys(row, ['key', 'title', 'initial', 'minimum', 'maximum', 'role', 'description'], new SfProjectCopyText("/source_540450220befa6ac0a5e192e",'V2 资源'))
      const role = String(row.role) as AdventureContentV2['resources'][number]['role']
      if (!['health', 'mana', 'stamina', 'experience', 'skill-points', 'currency', 'clock', 'custom'].includes(role)) fail(((sfDetailP021)=>new SfProjectCopyText("/source_ea7b10ba9c5f358f8d0372cf",`资源 role 无效:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(item.key)))
      return { ...item, role, description: text(row.description, new SfProjectCopyText("/source_58be215c3f07fb2e207b123a",'资源说明'), 8_000) }
    }),
    quests: base.quests.map(item => {
      const row = byKey(rawQuests, item.key, new SfProjectCopyText('/source_664985729c5a65f6cc481f53', 'V2 任务'))
      exactKeys(row, ['key', 'title', 'description', 'initialStatus', 'prerequisites', 'category', 'stages', 'objectives', 'rewardEffects', 'completionNodeKey', 'failureNodeKey'], new SfProjectCopyText("/source_664985729c5a65f6cc481f53",'V2 任务'))
      const category = String(row.category) as AdventureContentV2['quests'][number]['category']
      if (!['main', 'side', 'ambient'].includes(category)) fail(((sfDetailP022)=>new SfProjectCopyText("/source_5fbcab0c4c9de353782e9f04",`任务分类无效:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(item.key)))
      const stages = (Array.isArray(row.stages) ? row.stages : fail(new SfProjectCopyText("/source_8e7be6b38e8af0ec7b9bf878",'任务阶段必须是数组'))).map(rawStage => {
        const stage = record(rawStage, new SfProjectCopyText("/source_d2f2242680dadaaf3f86c0fe",'任务阶段'))
        exactKeys(stage, ['key', 'title', 'objectiveKeys'], new SfProjectCopyText("/source_d2f2242680dadaaf3f86c0fe",'任务阶段'))
        return { key: key(stage.key, new SfProjectCopyText("/source_3a3fc008e3ab31a1d9997c37",'任务阶段 key')), title: text(stage.title, new SfProjectCopyText("/source_fe2f809ff49de0ada9d01575",'任务阶段标题'), 500), objectiveKeys: strings(stage.objectiveKeys, new SfProjectCopyText("/source_d00d2c1858bef506af47ab4d",'任务阶段目标')) }
      })
      const rawObjectives = Array.isArray(row.objectives) ? row.objectives.map(value => record(value, new SfProjectCopyText("/source_de630a8c19719de7478ad242",'V2 任务目标'))) : fail(new SfProjectCopyText("/source_e80138851655168052400109",'V2 任务目标必须是数组'))
      rawObjectives.forEach(objective => exactKeys(objective, ['key', 'title', 'optional', 'stageKey', 'alternativeActionKeys'], new SfProjectCopyText("/source_de630a8c19719de7478ad242",'V2 任务目标')))
      return {
        ...item,
        category,
        stages,
        objectives: item.objectives.map(objective => ({ ...objective, stageKey: key(byKey(rawObjectives, objective.key, new SfProjectCopyText('/source_de630a8c19719de7478ad242', 'V2 任务目标')).stageKey, new SfProjectCopyText("/source_80b53a8debd90b19eb379c45",'任务目标阶段 key')) })),
      }
    }),
    progression,
    clock,
    storylets,
    endings,
    media,
  }
  assertContentForAuthoring(result)
  return structuredClone(result)
}

export function parseAdventureContent(value: string | AdventureContent): AdventureContent {
  const source: unknown = typeof value === 'string' ? (() => { try { return JSON.parse(value) } catch { fail(new SfProjectCopyText("/source_5504e8d691fd82e9c4a3858f",'内容不是合法 JSON')) } })() : value
  const row = record(source, new SfProjectCopyText("/source_ab10091f0fdf75d2dd504731",'冒险内容'))
  return row.version === 2 ? parseAdventureContentV2(row) : parseAdventureContentV1(row)
}

/** Frozen content structure validation. New execution admission also requires
 * assertAdventureRuntimeDiceSupportV1; historical readability is not a playability claim. */
export function validateAdventureContent(value: AdventureContent, locale?: LangCode): AdventureContentReport {
  const report = inspectAdventureContent(value, locale)
  return { ...report, errors: report.errors.map(String) }
}

// Keep the public report stable. Only failures shown by the creation tools
// need the individual messages and parameters after a language change.
function assertContentForAuthoring(value: AdventureContent): void {
  const { errors } = inspectAdventureContent(value)
  if (errors.length) fail(joinProjectCopyMessages(errors, new SfProjectCopyText('/source_a1ca30adcc8772803d4eeba8', '；')))
}

function inspectAdventureContent(value: AdventureContent, locale?: LangCode) {
  const errors: (string | SfProjectCopyFragment)[] = []
  const warnings: string[] = []
  const error = (message: string | SfProjectCopyFragment) => errors.push(message)
  try {
    unique(value.locations.map(item => item.key), new SfProjectCopyText("/source_6251d98e9e41bf094ca99e92",'地点 key')); unique(value.objects.map(item => item.key), new SfProjectCopyText("/source_7edf8d2b4a378fc6a4aedd06",'交互物 key'))
    unique(value.items.map(item => item.key), new SfProjectCopyText("/source_14d2e6eeb733aa21d107cad3",'物品 key')); unique(value.abilities.map(item => item.key), new SfProjectCopyText("/source_2e5e6bcf0a39af2acc388af7",'能力 key'))
    unique(value.conditions.map(item => item.key), new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key')); unique(value.resources.map(item => item.key), new SfProjectCopyText("/source_b45076babc2aa3989ce1e89e",'资源 key'))
    unique(value.quests.map(item => item.key), new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')); unique(value.actions.map(item => item.key), new SfProjectCopyText("/source_fa0e62a73432fe8c5d8655dc",'行动 key'))
    for (const quest of value.quests) unique(quest.objectives.map(item => item.key), ((sfDetailP023)=>new SfProjectCopyText("/source_89c1961595d017445a68a5cd",`任务 ${sfDetailP023} 目标 key`,{p0:sfDetailP023}))(sfCopyParameter(quest.key)))
  } catch (cause) { error(projectCopyErrorMessage(cause) ?? (cause instanceof Error ? cause.message : String(cause))) }
  const locations = new Set(value.locations.map(item => item.key)); const objects = new Set(value.objects.map(item => item.key))
  const items = new Set(value.items.map(item => item.key)); const abilities = new Set(value.abilities.map(item => item.key))
  const conditions = new Set(value.conditions.map(item => item.key)); const resources = new Set(value.resources.map(item => item.key))
  const quests = new Map(value.quests.map(item => [item.key, item])); const actions = new Set(value.actions.map(item => item.key))
  if (!locations.has(value.initialLocationKey)) error(new SfProjectCopyText('/source_7d2198d5eeec70befe2634d7', `初始地点不存在:${value.initialLocationKey}`, { p0: value.initialLocationKey }))
  for (const object of value.objects) if (!locations.has(object.locationKey)) error(new SfProjectCopyText('/source_24725c399621cb4fbd820293', `交互物地点不存在:${object.key}`, { p0: object.key }))
  const effects = value.actions.flatMap(item => [...item.successEffects, ...item.costlySuccessEffects, ...item.failureEffects])
    .concat(value.quests.flatMap(item => item.rewardEffects))
  const checkRequirement = (item: AdventureRequirement, owner: string | SfProjectCopyFragment) => {
    if (item.itemKey && !items.has(item.itemKey)) error(new SfProjectCopyText('/source_e3ebbe0f650f577e282261fd', `${owner} 引用不存在物品:${item.itemKey}`, { p0: owner, p1: item.itemKey }))
    if (item.resourceKey && !resources.has(item.resourceKey)) error(new SfProjectCopyText('/source_ea8156f851832da5ef599a81', `${owner} 引用不存在资源:${item.resourceKey}`, { p0: owner, p1: item.resourceKey }))
    if (item.abilityKey && !abilities.has(item.abilityKey)) error(new SfProjectCopyText('/source_367608b744a551cc6e45712e', `${owner} 引用不存在能力:${item.abilityKey}`, { p0: owner, p1: item.abilityKey }))
    if (item.conditionKey && !conditions.has(item.conditionKey)) error(new SfProjectCopyText('/source_f36e2997d4aa768a964ca81e', `${owner} 引用不存在状态:${item.conditionKey}`, { p0: owner, p1: item.conditionKey }))
    if (item.questKey && !quests.has(item.questKey)) error(new SfProjectCopyText('/source_720a67cff12b1b21e2542b60', `${owner} 引用不存在任务:${item.questKey}`, { p0: owner, p1: item.questKey }))
  }
  for (const action of value.actions) {
    if (!locations.has(action.locationKey)) error(new SfProjectCopyText('/source_ed748c6ab9b79981ff70135c', `行动地点不存在:${action.key}`, { p0: action.key }))
    if (action.targetKey && !locations.has(action.targetKey) && !objects.has(action.targetKey)
      && !items.has(action.targetKey) && !action.targetKey.startsWith('character:')) {
      error(new SfProjectCopyText('/source_36838ab8500b1d2e706e0a1e', `行动目标不存在:${action.key}`, { p0: action.key }))
    }
    action.requirements.forEach(item => checkRequirement(item, new SfProjectCopyText('/source_4a3639f0e4287f32728d9a4d', `行动 ${action.key}`, { p0: action.key })))
    if ((action.rule.kind === 'threshold' || action.rule.kind === 'random') && !abilities.has(action.rule.abilityKey)) error(new SfProjectCopyText('/source_0b3b3a635516477529e8a744', `行动规则能力不存在:${action.key}`, { p0: action.key }))
    if (action.rule.kind === 'resource-payment' && !resources.has(action.rule.resourceKey)) error(new SfProjectCopyText('/source_8313ae35af7a44a52747bf1d', `行动支付资源不存在:${action.key}`, { p0: action.key }))
    if (action.rule.kind === 'random') try { validateHistoricalExpressionShape(action.rule.expression) } catch (cause) { error(projectCopyErrorMessage(cause) ?? (cause instanceof Error ? cause.message : String(cause))) }
    if (action.kind === 'move') {
      const entered = [...action.successEffects, ...action.costlySuccessEffects]
        .filter(effect => effect.op === 'enter-location')
      if (!entered.length) error(new SfProjectCopyText('/source_a95b7a16becb98f4a96de316', `移动行动没有进入地点效果:${action.key}`, { p0: action.key }))
      if (action.targetKey && entered.some(effect => effect.op === 'enter-location' && effect.locationKey !== action.targetKey)) {
        error(new SfProjectCopyText('/source_b5728b98f224541499b3e1e2', `移动行动目标与进入地点不一致:${action.key}`, { p0: action.key }))
      }
    }
    if (action.kind === 'talk' && !action.interaction) error(new SfProjectCopyText('/source_a9285d61836e3498bdda320a', `talk 行动缺少共享角色互动绑定:${action.key}`, { p0: action.key }))
    if (action.kind !== 'talk' && action.interaction) error(new SfProjectCopyText('/source_9eba8ebb378859d5ce7388ef', `非 talk 行动不能绑定角色互动:${action.key}`, { p0: action.key }))
  }
  for (const quest of value.quests) {
    quest.prerequisites.forEach(item => checkRequirement(item, new SfProjectCopyText('/source_20ab56cbff752d34dd72bbff', `任务 ${quest.key}`, { p0: quest.key })))
    if (!quest.objectives.length) error(new SfProjectCopyText('/source_af24375eaa51a8cd34d2b8e8', `任务没有目标:${quest.key}`, { p0: quest.key }))
    for (const objective of quest.objectives) {
      if (!objective.alternativeActionKeys.length) error(new SfProjectCopyText('/source_fa5f1c3f7c56d48214d17fb6', `任务目标没有完成行动:${quest.key}.${objective.key}`, { p0: quest.key, p1: objective.key }))
      for (const actionKey of objective.alternativeActionKeys) {
        if (!actions.has(actionKey)) {
          error(new SfProjectCopyText('/source_09920d5511a8496521b71663', `任务目标引用不存在行动:${actionKey}`, { p0: actionKey }))
          continue
        }
        const action = value.actions.find(item => item.key === actionKey)!
        const completesObjective = [...action.successEffects, ...action.costlySuccessEffects]
          .some(effect => effect.op === 'complete-objective'
            && effect.questKey === quest.key && effect.objectiveKey === objective.key)
        if (!completesObjective) error(new SfProjectCopyText('/source_bf673ceccf8c5c08223d5ac7', `任务目标替代行动没有完成对应目标:${quest.key}.${objective.key}->${actionKey}`, { p0: quest.key, p1: objective.key, p2: actionKey }))
      }
    }
    for (const reward of quest.rewardEffects) {
      if (!['gain-item', 'change-resource', 'change-ability', 'apply-condition'].includes(reward.op)) {
        error(new SfProjectCopyText('/source_6b62a03a18ebbce2e01458bc', `任务奖励效果首期不支持:${quest.key}.${reward.op}`, { p0: quest.key, p1: reward.op }))
      }
    }
  }
  for (const item of value.initialInventory) if (!items.has(item.itemKey)) error(new SfProjectCopyText('/source_2e8163c2e1546057ddbc264d', `初始背包物品不存在:${item.itemKey}`, { p0: item.itemKey }))
  for (const item of effects) {
    if ('locationKey' in item && !locations.has(item.locationKey)) error(new SfProjectCopyText('/source_815eab578b6fb0144bf2b60f', `效果地点不存在:${item.locationKey}`, { p0: item.locationKey }))
    if ('itemKey' in item && !items.has(item.itemKey)) error(new SfProjectCopyText('/source_d2fc53a9b29abfadda37d1aa', `效果物品不存在:${item.itemKey}`, { p0: item.itemKey }))
    if ('resourceKey' in item && !resources.has(item.resourceKey)) error(new SfProjectCopyText('/source_5f9d6cc668420909c9bb2694', `效果资源不存在:${item.resourceKey}`, { p0: item.resourceKey }))
    if ('abilityKey' in item && !abilities.has(item.abilityKey)) error(new SfProjectCopyText('/source_286843f3e223613551a54d6a', `效果能力不存在:${item.abilityKey}`, { p0: item.abilityKey }))
    if ('conditionKey' in item && !conditions.has(item.conditionKey)) error(new SfProjectCopyText('/source_9bab1a5b12d1c989776ccc1d', `效果状态不存在:${item.conditionKey}`, { p0: item.conditionKey }))
    if ('questKey' in item) {
      const quest = quests.get(item.questKey); if (!quest) error(new SfProjectCopyText('/source_112e5f1d0fde94b82394e4b9', `效果任务不存在:${item.questKey}`, { p0: item.questKey }))
      if (item.op === 'complete-objective' && quest && !quest.objectives.some(objective => objective.key === item.objectiveKey)) error(new SfProjectCopyText('/source_4d1664885c9b113673d4ff59', `效果任务目标不存在:${item.questKey}.${item.objectiveKey}`, { p0: item.questKey, p1: item.objectiveKey }))
    }
  }
  if (value.version === 2) {
    const regionKeys = new Set(value.regions.map(item => item.key))
    const areaKeys = new Set(value.areas.map(item => item.key))
    const sceneKeys = new Set(value.scenes.map(item => item.key))
    const slotKeys = new Set(value.equipmentSlots.map(item => item.key))
    try {
      unique(value.capabilities.map(item => item.key), new SfProjectCopyText("/source_6a7414c002830dc8984f0dd6",'V2 capability key'))
      unique(value.regions.map(item => item.key), new SfProjectCopyText("/source_ba63e2395d810cdc5de0cd59",'大区域 key'))
      unique(value.areas.map(item => item.key), new SfProjectCopyText("/source_c443dbc284eb97d8f0d2fa56",'区域 key'))
      unique(value.scenes.map(item => item.key), new SfProjectCopyText("/source_08d8cb503586a5cd99aaa773",'场景 key'))
      unique(value.equipmentSlots.map(item => item.key), new SfProjectCopyText("/source_9eba42859e6323f4892b58c2",'装备槽 key'))
      unique(value.storylets.map(item => item.key), new SfProjectCopyText("/source_4e7c12d9d242e7f5c19dbb65",'storylet key'))
      unique(value.endings.map(item => item.key), new SfProjectCopyText("/source_80ffc9953b68b1053cdf4680",'ending key'))
    } catch (cause) { error(projectCopyErrorMessage(cause) ?? (cause instanceof Error ? cause.message : String(cause))) }
    for (const required of ADVENTURE_V2_CORE_CAPABILITIES) {
      const capability = value.capabilities.find(item => item.key === required)
      if (!capability?.enabled || !capability.required || capability.version < 1) error(new SfProjectCopyText('/source_7722ceed0a5f61bdab7a5d0d', `缺少必需 V2 capability:${required}`, { p0: required }))
    }
    for (const region of value.regions) for (const areaKey of region.areaKeys) {
      if (!areaKeys.has(areaKey)) error(new SfProjectCopyText('/source_38b1945898f86def0d887d3d', `大区域引用不存在区域:${region.key}.${areaKey}`, { p0: region.key, p1: areaKey }))
      else if (value.areas.find(area => area.key === areaKey)?.regionKey !== region.key) error(new SfProjectCopyText('/source_19ed3523b4adcfb19faae0ec', `大区域与区域父引用不一致:${region.key}.${areaKey}`, { p0: region.key, p1: areaKey }))
    }
    for (const area of value.areas) {
      if (!regionKeys.has(area.regionKey)) error(new SfProjectCopyText('/source_7c2681810b406091fac5437b', `区域引用不存在大区域:${area.key}.${area.regionKey}`, { p0: area.key, p1: area.regionKey }))
      else if (!value.regions.find(region => region.key === area.regionKey)?.areaKeys.includes(area.key)) error(new SfProjectCopyText('/source_81b13f009503880b661922ab', `区域未被父大区域收录:${area.key}.${area.regionKey}`, { p0: area.key, p1: area.regionKey }))
      for (const locationKey of area.locationKeys) if (!locations.has(locationKey)) error(new SfProjectCopyText('/source_66a3c2b5ff4324325c101735', `区域引用不存在地点:${area.key}.${locationKey}`, { p0: area.key, p1: locationKey }))
    }
    for (const location of value.locations) {
      if (!areaKeys.has(location.areaKey)) error(new SfProjectCopyText('/source_df9e3ac11ab03253fb7609b1', `地点引用不存在区域:${location.key}.${location.areaKey}`, { p0: location.key, p1: location.areaKey }))
      else if (!value.areas.find(area => area.key === location.areaKey)?.locationKeys.includes(location.key)) error(new SfProjectCopyText('/source_dc88c6f591fbc40b570f7da1', `地点未被父区域收录:${location.key}.${location.areaKey}`, { p0: location.key, p1: location.areaKey }))
      if (!location.sceneKeys.length) error(new SfProjectCopyText('/source_e0b9f2a7f5dbb76a3b3de20c', `地点没有场景:${location.key}`, { p0: location.key }))
      for (const sceneKey of location.sceneKeys) {
        if (!sceneKeys.has(sceneKey)) error(new SfProjectCopyText('/source_dd91a763d1c83d02a9dd87b4', `地点引用不存在场景:${location.key}.${sceneKey}`, { p0: location.key, p1: sceneKey }))
        else if (value.scenes.find(scene => scene.key === sceneKey)?.locationKey !== location.key) error(new SfProjectCopyText('/source_6edd90b601f3b40fa437bd71', `地点与场景父引用不一致:${location.key}.${sceneKey}`, { p0: location.key, p1: sceneKey }))
      }
    }
    for (const scene of value.scenes) {
      if (!locations.has(scene.locationKey)) error(new SfProjectCopyText('/source_524ad5394a4a17ee2323b6b1', `场景引用不存在地点:${scene.key}.${scene.locationKey}`, { p0: scene.key, p1: scene.locationKey }))
      else if (!value.locations.find(location => location.key === scene.locationKey)?.sceneKeys.includes(scene.key)) error(new SfProjectCopyText('/source_b048aa085b4f0826bd2e3c14', `场景未被父地点收录:${scene.key}.${scene.locationKey}`, { p0: scene.key, p1: scene.locationKey }))
      for (const actionKey of scene.actionKeys) {
        if (!actions.has(actionKey)) error(new SfProjectCopyText('/source_710824bef1d717fe4129332f', `场景引用不存在行动:${scene.key}.${actionKey}`, { p0: scene.key, p1: actionKey }))
        else if (value.actions.find(action => action.key === actionKey)?.locationKey !== scene.locationKey) error(new SfProjectCopyText('/source_cd8baa516a7e13122cfb97a5', `场景行动不属于同一地点:${scene.key}.${actionKey}`, { p0: scene.key, p1: actionKey }))
      }
    }
    for (const action of value.actions) if (!value.scenes.some(scene => scene.locationKey === action.locationKey && scene.actionKeys.includes(action.key))) error(new SfProjectCopyText('/source_0f18be908689282527e2612e', `V2 行动未被地点场景收录:${action.key}`, { p0: action.key }))
    for (const action of value.actions) {
      const successfulEffects = [...action.successEffects, ...action.costlySuccessEffects]
      if (action.kind === 'take' && !successfulEffects.some(effect => effect.op === 'gain-item')) {
        error(new SfProjectCopyText('/source_156348288a2eccf9e47db629', `V2 取得行动没有物品入包效果:${action.key}`, { p0: action.key }))
      }
      if (action.kind === 'give' && !successfulEffects.some(effect => (
        effect.op === 'transfer-item' || effect.op === 'remove-item'
      ))) error(new SfProjectCopyText('/source_b73960d46330586c8cc69c00', `V2 交付行动没有物品转移效果:${action.key}`, { p0: action.key }))
      if (action.kind === 'use' && !action.requirements.some(requirement => requirement.itemKey)) {
        error(new SfProjectCopyText('/source_bd8fc69f069e147572ba71e4', `V2 使用行动没有物品前置条件:${action.key}`, { p0: action.key }))
      }
    }
    for (const object of value.objects) if (object.sceneKey) {
      const scene = value.scenes.find(candidate => candidate.key === object.sceneKey)
      if (!scene) error(new SfProjectCopyText('/source_44a1d96a3be28f341f75a695', `交互物引用不存在场景:${object.key}.${object.sceneKey}`, { p0: object.key, p1: object.sceneKey }))
      else if (scene.locationKey !== object.locationKey) error(new SfProjectCopyText('/source_457cd8fe1de89e50b436d38e', `交互物场景与地点不一致:${object.key}.${object.sceneKey}`, { p0: object.key, p1: object.sceneKey }))
    }
    for (const item of value.items) {
      if (item.category === 'equipment' && !item.equipmentSlotKey) error(new SfProjectCopyText('/source_a2be256b65be923bcce89ed1', `装备缺少装备槽:${item.key}`, { p0: item.key }))
      if (item.category === 'equipment' && item.stackable) error(new SfProjectCopyText('/source_f99039f2c1dce47e3d259c90', `装备不能堆叠:${item.key}`, { p0: item.key }))
      if (item.category !== 'equipment' && item.equipmentSlotKey) error(new SfProjectCopyText('/source_9c2c60832c701d97de8835a3', `非装备物品不能占用装备槽:${item.key}`, { p0: item.key }))
      if (item.category !== 'equipment' && item.modifiers.length) error(new SfProjectCopyText('/source_739f4e3c350b665bdcb5b770', `非装备物品不能携带装备修正:${item.key}`, { p0: item.key }))
      if (item.equipmentSlotKey && !slotKeys.has(item.equipmentSlotKey)) error(new SfProjectCopyText('/source_b1693111dcd82130a291e1bb', `物品引用不存在装备槽:${item.key}.${item.equipmentSlotKey}`, { p0: item.key, p1: item.equipmentSlotKey }))
      if (item.equipmentSlotKey) {
        const slot = value.equipmentSlots.find(candidate => candidate.key === item.equipmentSlotKey)
        if (slot?.acceptsTags.length && !item.tags.some(tag => slot.acceptsTags.includes(tag))) {
          error(new SfProjectCopyText('/source_aa057416a003ca8067d95b7d', `装备标签不满足槽位:${item.key}.${item.equipmentSlotKey}`, { p0: item.key, p1: item.equipmentSlotKey }))
        }
      }
      if (item.usableActionKey && !actions.has(item.usableActionKey)) error(new SfProjectCopyText('/source_ad60d780b23e33c32e7c3fc9', `物品引用不存在使用行动:${item.key}.${item.usableActionKey}`, { p0: item.key, p1: item.usableActionKey }))
      for (const modifier of item.modifiers) if (!abilities.has(modifier.abilityKey)) error(new SfProjectCopyText('/source_5a19067fdd3bee648ff1c01e', `装备修正引用不存在能力:${item.key}.${modifier.abilityKey}`, { p0: item.key, p1: modifier.abilityKey }))
    }
    if (!abilities.has(value.progression.levelAbilityKey)) error(new SfProjectCopyText('/source_bb4da01e94a4fafc8809712f', `成长配置等级能力不存在:${value.progression.levelAbilityKey}`, { p0: value.progression.levelAbilityKey }))
    if (!resources.has(value.progression.experienceResourceKey)) error(new SfProjectCopyText('/source_590aac6f0f7c8b5770165b6c', `成长配置经验资源不存在:${value.progression.experienceResourceKey}`, { p0: value.progression.experienceResourceKey }))
    if (!resources.has(value.progression.skillPointResourceKey)) error(new SfProjectCopyText('/source_3566069e11e755650e3dd112', `成长配置技能点资源不存在:${value.progression.skillPointResourceKey}`, { p0: value.progression.skillPointResourceKey }))
    if (!resources.has(value.clock.resourceKey)) error(new SfProjectCopyText('/source_9447d7c57769c3f5c1fec95a', `时间配置资源不存在:${value.clock.resourceKey}`, { p0: value.clock.resourceKey }))
    const levelAbility = value.abilities.find(item => item.key === value.progression.levelAbilityKey)
    const experienceResource = value.resources.find(item => item.key === value.progression.experienceResourceKey)
    const skillPointResource = value.resources.find(item => item.key === value.progression.skillPointResourceKey)
    const clockResource = value.resources.find(item => item.key === value.clock.resourceKey)
    if (levelAbility?.role !== 'stat' || levelAbility?.initial !== levelAbility?.minimum) error(new SfProjectCopyText('/source_5090953cbfc9303b41238181', '等级能力必须是从最小值开始的 stat'))
    if (experienceResource?.role !== 'experience') error(new SfProjectCopyText('/source_4dc87beb331efa7eb74469e0', '成长配置经验资源 role 必须是 experience'))
    if (skillPointResource?.role !== 'skill-points') error(new SfProjectCopyText('/source_ccbd711b2df9f489ac73218b', '成长配置技能点资源 role 必须是 skill-points'))
    if (skillPointResource?.minimum !== 0) error(new SfProjectCopyText('/source_8bf2ce124dbcb1715625c3d3', '技能点资源 minimum 必须为 0'))
    if (clockResource?.role !== 'clock') error(new SfProjectCopyText('/source_b67a44d26adef1e7ee4218a5', '时间配置资源 role 必须是 clock'))
    const singletonRoles = value.resources.filter(item => item.role !== 'custom').map(item => item.role)
    if (new Set(singletonRoles).size !== singletonRoles.length) error(new SfProjectCopyText('/source_32437b12f417717fa4d8e9bf', '非 custom 资源 role 不得重复'))
    if (!value.progression.experienceThresholds.length
      || value.progression.experienceThresholds.some((threshold, index, all) => index > 0 && threshold <= all[index - 1])) {
      error(new SfProjectCopyText('/source_f6f7c481f6b7ca228350da62', '经验阈值必须严格递增'))
    }
    if (value.progression.experienceThresholds[0] !== 0) error(new SfProjectCopyText('/source_51020bc281c812e65a4840dd', '经验阈值必须从 0 开始'))
    if (value.progression.experienceThresholds.length > (levelAbility?.maximum ?? 0) - (levelAbility?.minimum ?? 0) + 1) error(new SfProjectCopyText('/source_f90826cf9fba6d96ea5a856f', '经验阈值超过等级能力范围'))
    if (effects.some(effect => effect.op === 'change-ability' && effect.abilityKey === value.progression.levelAbilityKey)) error(new SfProjectCopyText('/source_f4b64efe3378d413a9d7a739', '等级只能由经验阈值推进'))
    if (effects.some(effect => effect.op === 'change-resource' && effect.resourceKey === value.progression.experienceResourceKey && effect.delta < 0)) error(new SfProjectCopyText('/source_06b78b7048302977531a5005', '经验资源不能减少'))
    for (const quest of value.quests) {
      const objectiveKeys = new Set(quest.objectives.map(item => item.key))
      const stageKeys = new Set(quest.stages.map(item => item.key))
      if (!quest.stages.length) error(new SfProjectCopyText('/source_4f6541eda4478fc7931a63d6', `V2 任务没有阶段:${quest.key}`, { p0: quest.key }))
      for (const stage of quest.stages) {
        if (!stage.objectiveKeys.length) error(new SfProjectCopyText('/source_72db84eca916fc4c3377f4f0', `任务阶段没有目标:${quest.key}.${stage.key}`, { p0: quest.key, p1: stage.key }))
        for (const objectiveKey of stage.objectiveKeys) if (!objectiveKeys.has(objectiveKey)) error(new SfProjectCopyText('/source_98ce2cb7cf30d2702ba7e9e0', `任务阶段引用不存在目标:${quest.key}.${stage.key}.${objectiveKey}`, { p0: quest.key, p1: stage.key, p2: objectiveKey }))
      }
      for (const objective of quest.objectives) if (!stageKeys.has(objective.stageKey)) error(new SfProjectCopyText('/source_7ffb9159983bef0f0c2edd7c', `任务目标引用不存在阶段:${quest.key}.${objective.key}.${objective.stageKey}`, { p0: quest.key, p1: objective.key, p2: objective.stageKey }))
    }
    for (const storylet of value.storylets) {
      if (!storylet.actionKeys.length) error(new SfProjectCopyText('/source_738535ecaee5db50d0fa0a45', `storylet 没有行动:${storylet.key}`, { p0: storylet.key }))
      for (const actionKey of storylet.actionKeys) if (!actions.has(actionKey)) error(new SfProjectCopyText('/source_151655b01abfc8a27036f83f', `storylet 引用不存在行动:${storylet.key}.${actionKey}`, { p0: storylet.key, p1: actionKey }))
      if (storylet.once && storylet.actionKeys.every(actionKey => value.actions.find(action => action.key === actionKey)?.repeatable !== false)) {
        error(new SfProjectCopyText('/source_e5ef01ac23709f50fc378dc4', `一次性 storylet 必须绑定至少一个不可重复行动:${storylet.key}`, { p0: storylet.key }))
      }
      storylet.requirements.forEach(item => checkRequirement(item, `storylet ${storylet.key}`))
    }
    for (const ending of value.endings) {
      if (!ending.requirements.length) error(new SfProjectCopyText('/source_77c6e36129e8fb5eb56dba40', `结局必须具有可解释的状态条件:${ending.key}`, { p0: ending.key }))
      ending.requirements.forEach(item => checkRequirement(item, `ending ${ending.key}`))
    }
    const initialInventoryKeys = value.initialInventory.map(item => item.itemKey)
    if (new Set(initialInventoryKeys).size !== initialInventoryKeys.length) error(new SfProjectCopyText('/source_f6b3d3e1a75ccf7c16b71b76', 'V2 初始背包物品不得重复'))
    for (const entry of value.initialInventory) {
      const definition = value.items.find(item => item.key === entry.itemKey)
      if (definition && !definition.stackable && entry.quantity !== 1) error(new SfProjectCopyText('/source_08a0f910665b4a4ef1b6296c', `不可堆叠物品初始数量必须为 1:${entry.itemKey}`, { p0: entry.itemKey }))
    }
  }
  const reachable = new Set([value.initialLocationKey]); let changed = true
  while (changed) {
    changed = false
    for (const action of value.actions) if (reachable.has(action.locationKey)) {
      for (const item of action.successEffects.concat(action.costlySuccessEffects, action.failureEffects)) if (item.op === 'enter-location' && !reachable.has(item.locationKey)) { reachable.add(item.locationKey); changed = true }
    }
  }
  const unreachableLocationKeys = value.locations.map(item => item.key).filter(item => !reachable.has(item))
  if (unreachableLocationKeys.length) error(new SfProjectCopyText('/source_466994482d2e6ae77d76c746', `不可达地点:${unreachableLocationKeys.join(',')}`, { p0: unreachableLocationKeys.join(',') }))
  const unavailableQuestKeys = value.quests.filter(item => item.initialStatus === 'locked' && !effects.some(effect => effect.op === 'accept-quest' && effect.questKey === item.key)).map(item => item.key)
  if (unavailableQuestKeys.length) error(new SfProjectCopyText('/source_bc970a74418b6d6cafffd6c1', `无法接受任务:${unavailableQuestKeys.join(',')}`, { p0: unavailableQuestKeys.join(',') }))
  const sourceLessItemKeys = value.items.filter(item => !value.initialInventory.some(seed => seed.itemKey === item.key) && !effects.some(effect => effect.op === 'gain-item' && effect.itemKey === item.key)).map(item => item.key)
  if (sourceLessItemKeys.length) warnings.push(((p0) => formatProjectCopyText(locale, '/source_19e91c7e73e6b438f27d5a80', `无来源物品:${p0}`, { p0 }))(`${(sourceLessItemKeys.join(','))}`))
  return { valid: errors.length === 0, errors, warnings, unreachableLocationKeys, unavailableQuestKeys, sourceLessItemKeys }
}

export function createInitialAdventureState(contentValue: AdventureContent, contentHash: string): AdventureRuntimeState {
  const content = parseAdventureContent(contentValue)
  const inventory = content.initialInventory.map(item => ({ itemKey: item.itemKey, ownerKey: 'player', quantity: item.quantity, state: 'carried' as const, sourceEventSequence: 0 }))
  return parseAdventureState({
    schema: 'storyforge.text-adventure', version: content.version, contentHash: key(contentHash, new SfProjectCopyText("/source_def8f11ac1a13a0e0221ebab",'内容 hash')), playerKey: 'player',
    currentLocationKey: content.initialLocationKey, visitedLocationKeys: [content.initialLocationKey], inventory,
    resources: Object.fromEntries(content.resources.map(item => [item.key, item.initial])), abilities: Object.fromEntries(content.abilities.map(item => [item.key, item.initial])),
    conditions: [], quests: content.quests.map(item => ({ questKey: item.key, status: item.initialStatus, objectives: item.objectives.map(objective => ({ objectiveKey: objective.key, optional: objective.optional, completed: false, completedSequence: null })), updatedSequence: 0 })),
    completedActionKeys: [], claimKeys: [], actionHistory: [], checks: [],
  })!
}

export function parseAdventureState(value: unknown): AdventureRuntimeState | null {
  if (value == null) return null
  const row = record(value, new SfProjectCopyText("/source_408229693fc517a129313963",'冒险状态'))
  if (row.schema !== 'storyforge.text-adventure' || (row.version !== 1 && row.version !== 2) || row.playerKey !== 'player') fail(new SfProjectCopyText("/source_5e5c3423963a98523ce02c55",'不支持的冒险状态'))
  if (!Array.isArray(row.visitedLocationKeys) || !Array.isArray(row.inventory) || !Array.isArray(row.conditions) || !Array.isArray(row.quests) || !Array.isArray(row.completedActionKeys) || !Array.isArray(row.claimKeys) || !Array.isArray(row.actionHistory) || !Array.isArray(row.checks)) fail(new SfProjectCopyText("/source_f8a06a0119f31d8b905648c7",'冒险状态集合无效'))
  const resources = record(row.resources, new SfProjectCopyText("/source_47ce1ee2abfcba46d965d062",'冒险资源')); const abilities = record(row.abilities, new SfProjectCopyText("/source_9c21e9532808531cd3ed4bf3",'冒险能力'))
  const result: AdventureRuntimeState = {
    schema: 'storyforge.text-adventure', version: row.version, contentHash: key(row.contentHash, new SfProjectCopyText("/source_def8f11ac1a13a0e0221ebab",'内容 hash')), playerKey: 'player', currentLocationKey: key(row.currentLocationKey, new SfProjectCopyText("/source_2cd436fedbe69b4f09869d11",'当前地点')), visitedLocationKeys: strings(row.visitedLocationKeys, new SfProjectCopyText("/source_3ca8d43e298864c2beac4c4d",'已访问地点')),
    inventory: row.inventory.map(raw => { const item = record(raw, new SfProjectCopyText("/source_015845346aa9dc94f515bee8",'背包')); const state = String(item.state); if (!['carried', 'equipped', 'transferred'].includes(state)) fail(new SfProjectCopyText("/source_0beff1372a4322b8897fca75",'物品状态无效')); return { itemKey: key(item.itemKey, new SfProjectCopyText("/source_45025f92369a56a6c6b81b76",'背包物品')), ownerKey: key(item.ownerKey, new SfProjectCopyText("/source_a81c0b3d48ee2dd70d81bb72",'物品拥有者')), quantity: integer(item.quantity, new SfProjectCopyText("/source_c48d6e6c4027645b6ff94423",'物品数量'), 1, 1_000_000), state: state as 'carried' | 'equipped' | 'transferred', sourceEventSequence: integer(item.sourceEventSequence, new SfProjectCopyText("/source_653c4df2c24dcf6b7ebcc980",'物品来源序号'), 0) } }),
    resources: Object.fromEntries(Object.entries(resources).map(([name, amount]) => [key(name, new SfProjectCopyText("/source_b45076babc2aa3989ce1e89e",'资源 key')), finite(amount, new SfProjectCopyText("/source_61aa546991366c12d5eae590",'资源值'), -1_000_000, 1_000_000)])),
    abilities: Object.fromEntries(Object.entries(abilities).map(([name, amount]) => [key(name, new SfProjectCopyText("/source_2e5e6bcf0a39af2acc388af7",'能力 key')), finite(amount, new SfProjectCopyText("/source_717f6ab0778130419bde5baf",'能力值'), -1_000_000, 1_000_000)])),
    conditions: row.conditions.map(raw => { const item = record(raw, new SfProjectCopyText("/source_275837460fa6d25982447bb9",'冒险状态效果')); return { conditionKey: key(item.conditionKey, new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key')), duration: item.duration == null ? null : integer(item.duration, new SfProjectCopyText("/source_7eb293fe5ed40c127b5ca6a9",'状态持续'), 1, 1_000_000), appliedSequence: integer(item.appliedSequence, new SfProjectCopyText("/source_2816c18f3a4b121ff59e278e",'状态序号'), 0) } }),
    quests: row.quests.map(raw => { const item = record(raw, new SfProjectCopyText("/source_f850d949259b7c23596fd868",'任务状态')); if (!Array.isArray(item.objectives)) fail(new SfProjectCopyText("/source_2896bd9c8dc39f819632323d",'任务目标状态无效')); return { questKey: key(item.questKey, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')), status: questStatus(item.status), objectives: item.objectives.map(rawObjective => { const objective = record(rawObjective, new SfProjectCopyText("/source_a91bd509de9b17f6042e8e74",'目标状态')); if (typeof objective.optional !== 'boolean' || typeof objective.completed !== 'boolean') fail(new SfProjectCopyText("/source_ea5149961555b57b8e7b1f98",'目标状态布尔字段无效')); return { objectiveKey: key(objective.objectiveKey, new SfProjectCopyText("/source_8ac2e54111e001be02d9e674",'目标 key')), optional: objective.optional, completed: objective.completed, completedSequence: objective.completedSequence == null ? null : integer(objective.completedSequence, new SfProjectCopyText("/source_57d91f4e2028d3200aad6954",'目标完成序号'), 0) } }), updatedSequence: integer(item.updatedSequence, new SfProjectCopyText("/source_9fd3627735e8216f43c77375",'任务更新序号'), 0) } }),
    completedActionKeys: strings(row.completedActionKeys, new SfProjectCopyText("/source_5237968a94a2cb2bde58a599",'已完成行动')), claimKeys: strings(row.claimKeys, new SfProjectCopyText("/source_437383b7bd5c37d07fdffbb8",'领取 key')),
    actionHistory: row.actionHistory.map(raw => { const item = record(raw, new SfProjectCopyText("/source_e70aa4d7d1ffd26ad6244e08",'行动历史')); const kind = String(item.kind) as AdventureActionDefinition['kind']; const outcome = String(item.outcome) as AdventureCheckEvidence['outcome']; if (!['look', 'move', 'talk', 'take', 'give', 'use', 'inspect', 'attempt', 'rest', 'quest-action'].includes(kind) || !['success', 'costly-success', 'failure', 'not-attempted'].includes(outcome)) fail(new SfProjectCopyText("/source_4e241f1e0ecabc2d02de51b3",'行动历史类型无效')); return { eventSequence: integer(item.eventSequence, new SfProjectCopyText("/source_5b75794c2268056d87368c44",'行动序号'), 1), commandId: key(item.commandId, new SfProjectCopyText("/source_e26e194164132907dce7ca7e",'行动 commandId')), actionKey: key(item.actionKey, new SfProjectCopyText("/source_fa0e62a73432fe8c5d8655dc",'行动 key')), kind, outcome, narrative: text(item.narrative, new SfProjectCopyText("/source_9819c8b226406a83df2cfdc3",'行动叙事')), resultingSequence: integer(item.resultingSequence, new SfProjectCopyText("/source_669a3d89d7c99e702eda256a",'行动终态序号'), 1) } }),
    checks: row.checks.map(raw => { const item = record(raw, new SfProjectCopyText("/source_d1e3e2394092892e85cd236c",'判定证据')); const mode = String(item.mode) as AdventureRule['kind']; const outcome = String(item.outcome) as AdventureCheckEvidence['outcome']; if (!['automatic', 'threshold', 'random', 'resource-payment'].includes(mode) || !['success', 'costly-success', 'failure', 'not-attempted'].includes(outcome) || !Array.isArray(item.dice)) fail(new SfProjectCopyText("/source_d59597c21f810838dda13d03",'判定证据无效')); return { eventSequence: integer(item.eventSequence, new SfProjectCopyText("/source_5d75e588d2a1957fa9846d63",'判定序号'), 1), actionKey: key(item.actionKey, new SfProjectCopyText("/source_2994a97b0144a8037f32eb62",'判定行动')), abilityKey: item.abilityKey == null ? null : key(item.abilityKey, new SfProjectCopyText("/source_3277d4c7572f1fd7cd1fc6ab",'判定能力')), mode, expression: item.expression == null ? null : text(item.expression, new SfProjectCopyText("/source_5eebce96c34254966c0389d1",'骰式'), 80), dice: item.dice.map(die => integer(die, new SfProjectCopyText("/source_17acdb81ed87f8f4c6f69999",'骰点'), 1, 1_000)), modifier: finite(item.modifier, new SfProjectCopyText("/source_7e045dbb085d19a96be6ee9a",'判定修正'), -1_000_000, 1_000_000), total: finite(item.total, new SfProjectCopyText("/source_227091ce55b7bdeb4d7b498c",'判定合计'), -1_000_000, 1_000_000), difficulty: finite(item.difficulty, new SfProjectCopyText("/source_f609e7e5593aff8e0b208a9a",'判定难度'), -1_000_000, 1_000_000), outcome } }),
  }
  unique(result.visitedLocationKeys, new SfProjectCopyText("/source_3ca8d43e298864c2beac4c4d",'已访问地点')); unique(result.completedActionKeys, new SfProjectCopyText("/source_5237968a94a2cb2bde58a599",'已完成行动')); unique(result.claimKeys, new SfProjectCopyText("/source_437383b7bd5c37d07fdffbb8",'领取 key'))
  unique(result.quests.map(item => item.questKey), new SfProjectCopyText("/source_9d9ae7ee49fc3f08a6332a7c",'任务状态 key')); unique(result.conditions.map(item => item.conditionKey), new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key'))
  return result
}

function eventPayload(event: ProductRuntimeEvent): Record<string, unknown> {
  try { return record(JSON.parse(event.payloadJson), new SfProjectCopyText("/source_a010b5dc01c3617a22c649e0",'冒险事件载荷')) } catch (cause) { if (cause instanceof SyntaxError) fail(new SfProjectCopyText("/source_37ce11d2da5bc5c2679ff0d8",'冒险事件载荷不是 JSON')); throw cause }
}

export function applyAdventureEvent(value: AdventureRuntimeState | null, event: ProductRuntimeEvent): AdventureRuntimeState | null {
  if (!event.type.startsWith('adventure.')) return value
  const state = parseAdventureState(value) ?? fail(new SfProjectCopyText("/source_ca76d07be69de74cb38f4e89",'当前实例没有冒险状态'))
  const body = eventPayload(event)
  switch (event.type) {
    case 'adventure.check.resolved': {
      const parsed = parseAdventureState({ ...state, checks: [...state.checks, body.evidence] })
      const evidence = parsed?.checks[parsed.checks.length - 1]
        ?? fail(new SfProjectCopyText("/source_d59597c21f810838dda13d03",'判定证据无效'))
      if (evidence.eventSequence !== event.sequence) fail(new SfProjectCopyText("/source_978b04fce9c14a1f895b03ee",'判定证据序号不一致'))
      state.checks.push(evidence)
      break
    }
    case 'adventure.location.left': {
      const locationKey = key(body.locationKey, new SfProjectCopyText("/source_62b785cd7e5328da10d5099a",'离开地点 key'))
      if (state.currentLocationKey !== locationKey) fail(new SfProjectCopyText("/source_d01c54d4db6779cfb1dbab3d",'离开地点与当前地点不一致'))
      break
    }
    case 'adventure.location.entered': {
      const locationKey = key(body.locationKey, new SfProjectCopyText("/source_5bfa6be33146d82445fb3773",'进入地点 key'))
      state.currentLocationKey = locationKey
      if (!state.visitedLocationKeys.includes(locationKey)) state.visitedLocationKeys.push(locationKey)
      break
    }
    case 'adventure.item.gained': {
      const itemKey = key(body.itemKey, new SfProjectCopyText("/source_7364a582aa749d5a460f83d8",'获得物品 key')); const claimKey = key(body.claimKey, new SfProjectCopyText("/source_437383b7bd5c37d07fdffbb8",'领取 key'))
      const quantity = integer(body.quantity, new SfProjectCopyText("/source_496e93ddfa7c175662b60294",'获得数量'), 1, 1_000_000)
      if (state.claimKeys.includes(claimKey)) fail(((sfDetailP024)=>new SfProjectCopyText("/source_31be01744b89a272fd859e32",`重复领取:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(claimKey)))
      state.claimKeys.push(claimKey)
      const current = state.inventory.find(item => item.itemKey === itemKey && item.ownerKey === 'player' && item.state !== 'transferred')
      if (current) current.quantity += quantity
      else state.inventory.push({ itemKey, ownerKey: 'player', quantity, state: 'carried', sourceEventSequence: event.sequence })
      break
    }
    case 'adventure.item.used':
    case 'adventure.item.transferred': {
      const itemKey = key(body.itemKey, new SfProjectCopyText("/source_14d2e6eeb733aa21d107cad3",'物品 key')); const quantity = integer(body.quantity, new SfProjectCopyText("/source_c48d6e6c4027645b6ff94423",'物品数量'), 1, 1_000_000)
      const current = state.inventory.find(item => item.itemKey === itemKey && item.ownerKey === 'player' && item.state !== 'transferred')
      if (!current || current.quantity < quantity) fail(((sfDetailP025)=>new SfProjectCopyText("/source_d120d8d2813a2ba8edc97a51",`物品不足:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(itemKey)))
      current.quantity -= quantity
      if (current.quantity === 0) state.inventory.splice(state.inventory.indexOf(current), 1)
      if (event.type === 'adventure.item.transferred') {
        state.inventory.push({ itemKey, ownerKey: key(body.toOwnerKey, new SfProjectCopyText("/source_9291094ee0240d9b8094cc21",'接收者 key')), quantity, state: 'transferred', sourceEventSequence: event.sequence })
      }
      break
    }
    case 'adventure.item.state-changed': {
      const itemKey = key(body.itemKey, new SfProjectCopyText("/source_14d2e6eeb733aa21d107cad3",'物品 key')); const next = String(body.state)
      if (next !== 'carried' && next !== 'equipped') fail(new SfProjectCopyText("/source_160f7bb8b6fdf4f173eeb451",'物品目标状态无效'))
      const current = state.inventory.find(item => item.itemKey === itemKey && item.ownerKey === 'player') ?? fail(((sfDetailP026)=>new SfProjectCopyText("/source_057cd79602c676ba815611d7",`物品不存在:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(itemKey)))
      current.state = next
      break
    }
    case 'adventure.resource.changed': {
      const resourceKey = key(body.resourceKey, new SfProjectCopyText("/source_b45076babc2aa3989ce1e89e",'资源 key')); const before = finite(body.before, new SfProjectCopyText("/source_85b007a4a710ba47ad4422b7",'资源变化前'), -1_000_000, 1_000_000); const after = finite(body.after, new SfProjectCopyText("/source_30ef14b4e24750aac90c95cc",'资源变化后'), -1_000_000, 1_000_000)
      if (state.resources[resourceKey] !== before) fail(((sfDetailP027)=>new SfProjectCopyText("/source_9e738e126bc373266273d824",`资源前值不一致:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(resourceKey)))
      state.resources[resourceKey] = after
      break
    }
    case 'adventure.ability.changed': {
      const abilityKey = key(body.abilityKey, new SfProjectCopyText("/source_2e5e6bcf0a39af2acc388af7",'能力 key')); const before = finite(body.before, new SfProjectCopyText("/source_738d46b521c5899753a5cd01",'能力变化前'), -1_000_000, 1_000_000); const after = finite(body.after, new SfProjectCopyText("/source_9633da093e69fb2d6d22d901",'能力变化后'), -1_000_000, 1_000_000)
      if (state.abilities[abilityKey] !== before) fail(((sfDetailP028)=>new SfProjectCopyText("/source_11f53339102dfe7e6f616588",`能力前值不一致:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(abilityKey)))
      state.abilities[abilityKey] = after
      break
    }
    case 'adventure.skill-point.allocated': {
      const abilityKey = key(body.abilityKey, new SfProjectCopyText("/source_bf004cca48be3c10f6a582c3",'成长能力 key'))
      const resourceKey = key(body.skillPointResourceKey, new SfProjectCopyText("/source_314f956965f2db3dbf02658c",'技能点资源 key'))
      const abilityBefore = finite(body.abilityBefore, new SfProjectCopyText("/source_194d193ea3e37f31d257c4b0",'能力成长前'), -1_000_000, 1_000_000)
      const abilityAfter = finite(body.abilityAfter, new SfProjectCopyText("/source_8ca6715f65ccd3ea91ddcf17",'能力成长后'), -1_000_000, 1_000_000)
      const skillPointsBefore = finite(body.skillPointsBefore, new SfProjectCopyText("/source_164c871c5f6e9ed979242631",'技能点消费前'), 0, 1_000_000)
      const skillPointsAfter = finite(body.skillPointsAfter, new SfProjectCopyText("/source_dd76a3c60a05c8211703d3b9",'技能点消费后'), 0, 1_000_000)
      if (abilityAfter !== abilityBefore + 1 || skillPointsAfter !== skillPointsBefore - 1) fail(new SfProjectCopyText("/source_468288cc069f6ab403ee12fc",'技能点分配变化量无效'))
      if (state.abilities[abilityKey] !== abilityBefore) fail(((sfDetailP029)=>new SfProjectCopyText("/source_5f71415b99e987e270d39041",`成长能力前值不一致:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(abilityKey)))
      if (state.resources[resourceKey] !== skillPointsBefore) fail(((sfDetailP030)=>new SfProjectCopyText("/source_47f3953abc98686536b65d6b",`技能点资源前值不一致:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(resourceKey)))
      state.abilities[abilityKey] = abilityAfter
      state.resources[resourceKey] = skillPointsAfter
      break
    }
    case 'adventure.condition.applied': {
      const conditionKey = key(body.conditionKey, new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key')); const duration = body.duration == null ? null : integer(body.duration, new SfProjectCopyText("/source_7eb293fe5ed40c127b5ca6a9",'状态持续'), 1, 1_000_000)
      const current = state.conditions.find(item => item.conditionKey === conditionKey)
      if (current) { current.duration = duration; current.appliedSequence = event.sequence }
      else state.conditions.push({ conditionKey, duration, appliedSequence: event.sequence })
      break
    }
    case 'adventure.condition.removed': {
      const conditionKey = key(body.conditionKey, new SfProjectCopyText("/source_036ae70a9fd0333bc926555b",'状态 key'))
      if (!state.conditions.some(item => item.conditionKey === conditionKey)) fail(((sfDetailP031)=>new SfProjectCopyText("/source_483b02dafc64a1b47a5acff7",`状态不存在:${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(conditionKey)))
      state.conditions = state.conditions.filter(item => item.conditionKey !== conditionKey)
      break
    }
    case 'adventure.quest.accepted': {
      const questKey = key(body.questKey, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')); const quest = state.quests.find(item => item.questKey === questKey) ?? fail(((sfDetailP032)=>new SfProjectCopyText("/source_22636ac8172be9462127702e",`任务不存在:${sfDetailP032}`,{p0:sfDetailP032}))(sfCopyParameter(questKey)))
      if (!['locked', 'available'].includes(quest.status)) fail(((sfDetailP033)=>new SfProjectCopyText("/source_8ca2f66a06bce33bdef2d062",`任务不能重复接受:${sfDetailP033}`,{p0:sfDetailP033}))(sfCopyParameter(questKey)))
      quest.status = 'active'; quest.updatedSequence = event.sequence
      break
    }
    case 'adventure.quest.objective-updated': {
      const questKey = key(body.questKey, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')); const objectiveKey = key(body.objectiveKey, new SfProjectCopyText("/source_8ac2e54111e001be02d9e674",'目标 key'))
      const quest = state.quests.find(item => item.questKey === questKey) ?? fail(((sfDetailP034)=>new SfProjectCopyText("/source_22636ac8172be9462127702e",`任务不存在:${sfDetailP034}`,{p0:sfDetailP034}))(sfCopyParameter(questKey)))
      if (quest.status !== 'active') fail(((sfDetailP035)=>new SfProjectCopyText("/source_69b78bbf1c619cebe4846215",`任务目标不在进行中:${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(questKey)))
      const objective = quest.objectives.find(item => item.objectiveKey === objectiveKey) ?? fail(((sfDetailP036)=>new SfProjectCopyText("/source_7c45e40fbc3d74a358481eb3",`任务目标不存在:${sfDetailP036}`,{p0:sfDetailP036}))(sfCopyParameter(objectiveKey)))
      if (objective.completed) fail(((sfDetailP037)=>new SfProjectCopyText("/source_4a7bba1369478fba562488c4",`任务目标重复完成:${sfDetailP037}`,{p0:sfDetailP037}))(sfCopyParameter(objectiveKey)))
      objective.completed = true; objective.completedSequence = event.sequence; quest.updatedSequence = event.sequence
      break
    }
    case 'adventure.quest.completed':
    case 'adventure.quest.failed': {
      const questKey = key(body.questKey, new SfProjectCopyText("/source_309477a367d72e02f91bc8a6",'任务 key')); const quest = state.quests.find(item => item.questKey === questKey) ?? fail(((sfDetailP038)=>new SfProjectCopyText("/source_22636ac8172be9462127702e",`任务不存在:${sfDetailP038}`,{p0:sfDetailP038}))(sfCopyParameter(questKey)))
      if (quest.status !== 'active') fail(((sfDetailP039)=>new SfProjectCopyText("/source_40d7dbf67502e00b987582ed",`任务不能变更终态:${sfDetailP039}`,{p0:sfDetailP039}))(sfCopyParameter(questKey)))
      if (event.type === 'adventure.quest.completed' && quest.objectives.some(item => !item.optional && !item.completed)) fail(((sfDetailP040)=>new SfProjectCopyText("/source_d675f00dbd78e1c1be9b228e",`任务必选目标未完成:${sfDetailP040}`,{p0:sfDetailP040}))(sfCopyParameter(questKey)))
      quest.status = event.type === 'adventure.quest.completed' ? 'completed' : 'failed'; quest.updatedSequence = event.sequence
      break
    }
    case 'adventure.action.committed': {
      const commandId = key(body.commandId, new SfProjectCopyText("/source_e26e194164132907dce7ca7e",'行动 commandId')); const actionKey = key(body.actionKey, new SfProjectCopyText("/source_fa0e62a73432fe8c5d8655dc",'行动 key'))
      const kind = String(body.kind) as AdventureActionDefinition['kind']; const outcome = String(body.outcome) as AdventureCheckEvidence['outcome']
      if (!['look', 'move', 'talk', 'take', 'give', 'use', 'inspect', 'attempt', 'rest', 'quest-action'].includes(kind) || !['success', 'costly-success', 'failure', 'not-attempted'].includes(outcome)) fail(new SfProjectCopyText("/source_32e426c4edb361cec2be9e44",'行动结果类型无效'))
      if (body.repeatable !== true && body.repeatable !== false) fail(new SfProjectCopyText("/source_a905b93c85194b2822797e9a",'行动 repeatable 无效'))
      if (!body.repeatable) {
        if (state.completedActionKeys.includes(actionKey)) fail(((sfDetailP041)=>new SfProjectCopyText("/source_1584eb4c9cff2c52925984c8",`行动已完成:${sfDetailP041}`,{p0:sfDetailP041}))(sfCopyParameter(actionKey)))
        state.completedActionKeys.push(actionKey)
      }
      state.actionHistory.push({ eventSequence: event.sequence, commandId, actionKey, kind, outcome, narrative: text(body.narrative, new SfProjectCopyText("/source_9819c8b226406a83df2cfdc3",'行动叙事')), resultingSequence: event.sequence })
      break
    }
    case 'adventure.action.rejected':
      key(body.actionKey, new SfProjectCopyText("/source_bfedb7d40a85483f876c72eb",'拒绝行动 key')); text(body.reason, new SfProjectCopyText("/source_570043ae339639e5841299b2",'拒绝原因'), 4_000)
      break
    default: fail(((sfDetailP042)=>new SfProjectCopyText("/source_26545022cfcaa63b8c7656d5",`未知冒险事件:${sfDetailP042}`,{p0:sfDetailP042}))(sfCopyParameter(event.type)))
  }
  return parseAdventureState(state)
}

export function adventureRequirementSatisfied(
  requirement: AdventureRequirement,
  state: AdventureRuntimeState,
  narrativeVariables: Record<string, unknown> = {},
  content?: AdventureContent,
): boolean {
  if (requirement.itemKey) {
    const item = state.inventory.find(candidate => (
      candidate.itemKey === requirement.itemKey && candidate.ownerKey === 'player'
      && candidate.state !== 'transferred'
    ))
    if ((item?.quantity ?? 0) < (requirement.itemQuantity ?? 1)) return false
    if (requirement.itemState != null && item?.state !== requirement.itemState) return false
  }
  if (requirement.resourceKey && (state.resources[requirement.resourceKey] ?? Number.NEGATIVE_INFINITY) < (requirement.resourceMinimum ?? 0)) return false
  if (requirement.abilityKey) {
    const value = content
      ? adventureEffectiveAbilityValue(content, state, requirement.abilityKey)
      : state.abilities[requirement.abilityKey] ?? Number.NEGATIVE_INFINITY
    if (value < (requirement.abilityMinimum ?? 0)) return false
  }
  if (requirement.conditionKey && state.conditions.some(item => item.conditionKey === requirement.conditionKey) !== (requirement.conditionPresent ?? true)) return false
  if (requirement.questKey && state.quests.find(item => item.questKey === requirement.questKey)?.status !== requirement.questStatus) return false
  if (requirement.narrativePath) {
    let current: unknown = narrativeVariables
    for (const part of requirement.narrativePath.split('.')) current = current && typeof current === 'object' && !Array.isArray(current) ? (current as Record<string, unknown>)[part] : undefined
    if (current !== requirement.narrativeEquals) return false
  }
  return true
}

/** Base ability plus deterministic modifiers from currently equipped items. */
export function adventureEffectiveAbilityValue(
  content: AdventureContent,
  state: AdventureRuntimeState,
  abilityKey: string,
): number {
  const base = state.abilities[abilityKey]
  if (base == null) fail(((sfDetailP043)=>new SfProjectCopyText("/source_1b5fe256bfcca881c8723ddd",`能力不存在:${sfDetailP043}`,{p0:sfDetailP043}))(sfCopyParameter(abilityKey)))
  if (content.version !== 2) return base
  return state.inventory
    .filter(item => item.ownerKey === 'player' && item.state === 'equipped')
    .reduce((total, entry) => total + (content.items.find(item => item.key === entry.itemKey)?.modifiers
      .filter(modifier => modifier.abilityKey === abilityKey)
      .reduce((sum, modifier) => sum + modifier.delta, 0) ?? 0), base)
}

/**
 * Adds runtime-owned narrative position to the read-only condition context.
 * Product content cannot override this namespace; callers that omit the
 * narrative state fail closed for actions bound to a Narrative Choice.
 */
export function adventureNarrativeActionContext(
  narrative?: { currentNodeKey?: string | null; variables?: Record<string, unknown> } | null,
): Record<string, unknown> {
  return {
    ...(narrative?.variables ?? {}),
    __storyforge: { currentNarrativeNodeKey: narrative?.currentNodeKey ?? null },
  }
}

export function availableAdventureActions(content: AdventureContent, state: AdventureRuntimeState, narrativeVariables: Record<string, unknown> = {}): Array<{ action: AdventureActionDefinition; available: boolean; reason: string }> {
  // Deterministic readers and replay evidence retain the original string contract.
  return describeAdventureActionsV1(content, state, narrativeVariables).map(({ action, available, reason }) => ({
    action, available, reason: String(reason),
  }))
}

/** Keep fixed reasons renderable across language changes. Author messages pass through verbatim. */
export function describeAdventureActionsV1(
  content: AdventureContent,
  state: AdventureRuntimeState,
  narrativeVariables: Record<string, unknown> = {},
) {
  return content.actions.filter(action => action.locationKey === state.currentLocationKey).map(action => {
    const diceFailure = adventureActionDiceFailureV1(action)
    if (diceFailure) return { action, available: false, reason: diceFailure }
    const available = (action.repeatable || !state.completedActionKeys.includes(action.key)) && action.requirements.every(item => adventureRequirementSatisfied(item, state, narrativeVariables, content))
    let reason: string | SfProjectCopyFragment = available ? '' : action.unavailableText
    if (!available && content.version === 2) {
      if (!action.repeatable && state.completedActionKeys.includes(action.key)) reason = new SfProjectCopyText('/source_b99182ac45c8c4ac87c3eb05', '这个行动已经完成。')
      else {
        const missing = action.requirements.filter(item => !adventureRequirementSatisfied(item, state, narrativeVariables, content))
        const explanations = missing.map(item => {
          if (item.itemKey && !adventureRequirementSatisfied({ itemKey: item.itemKey, itemQuantity: item.itemQuantity, itemState: item.itemState }, state)) {
            const title = content.items.find(value => value.key === item.itemKey)?.title
              ?? new SfProjectCopyText('/source_63ca26c86eb399e7cb49b2a8', '任务物品')
            const held = state.inventory.find(value => value.itemKey === item.itemKey && value.ownerKey === 'player' && value.state !== 'transferred')
            const quantity = item.itemQuantity ?? 1
            if ((held?.quantity ?? 0) < quantity) {
              return new SfProjectCopyText('/source_d209935e068ff9a8ef0c4916', `需要${title} ×${quantity}`, { p0: title, p1: quantity })
            }
            return item.itemState === 'equipped'
              ? new SfProjectCopyText('/source_009b29e89da15da76b2bd353', `需要先装备${title}`, { p0: title })
              : item.itemState === 'carried'
                ? new SfProjectCopyText('/source_c139dc85af4b087fc52d23d3', `需要先将${title}收回背包`, { p0: title })
                : action.unavailableText
          }
          if (item.resourceKey && !adventureRequirementSatisfied({ resourceKey: item.resourceKey, resourceMinimum: item.resourceMinimum }, state)) {
            const title = content.resources.find(value => value.key === item.resourceKey)?.title
              ?? new SfProjectCopyText('/source_dcb226c8f04b1d2f81a16fff', '资源')
            const minimum = item.resourceMinimum ?? 0
            return new SfProjectCopyText('/source_0fd8e447354004096c27ef2a', `需要${title}达到 ${minimum}`, { p0: title, p1: minimum })
          }
          if (item.abilityKey && !adventureRequirementSatisfied({ abilityKey: item.abilityKey, abilityMinimum: item.abilityMinimum }, state, narrativeVariables, content)) {
            const title = content.abilities.find(value => value.key === item.abilityKey)?.title
              ?? new SfProjectCopyText('/source_e17b900728b82b05f55d3b41', '能力')
            const minimum = item.abilityMinimum ?? 0
            return new SfProjectCopyText('/source_0fd8e447354004096c27ef2a', `需要${title}达到 ${minimum}`, { p0: title, p1: minimum })
          }
          if (item.conditionKey && (item.conditionPresent ?? true) && !adventureRequirementSatisfied({ conditionKey: item.conditionKey, conditionPresent: true }, state)) {
            const objectiveEffect = content.actions.flatMap(candidate => {
              const effects = candidate.successEffects
              return effects.some(effect => effect.op === 'apply-condition' && effect.conditionKey === item.conditionKey)
                ? effects.filter(effect => effect.op === 'complete-objective') : []
            })[0]
            if (objectiveEffect?.op === 'complete-objective') {
              const objective = content.quests.find(quest => quest.key === objectiveEffect.questKey)?.objectives.find(value => value.key === objectiveEffect.objectiveKey)
              if (objective) return new SfProjectCopyText('/source_bad0bc4906d0ca970789a23e', `先完成：${objective.title}`, { p0: objective.title })
            }
          }
          return null
        }).filter(value => value != null)
        if (explanations.length) {
          const unique = new Map(explanations.map(value => [String(value), value]))
          reason = joinProjectCopyMessages([...unique.values()], new SfProjectCopyText('/source_a1ca30adcc8772803d4eeba8', '；'))
        }
      }
    }
    return { action, available, reason }
  })
}

export function availableAdventureStorylets(
  content: AdventureContent,
  state: AdventureRuntimeState,
  narrativeVariables: Record<string, unknown> = {},
): Array<AdventureContentV2['storylets'][number]> {
  if (content.version !== 2) return []
  const availableActions = new Set(availableAdventureActions(content, state, narrativeVariables)
    .filter(item => item.available)
    .map(item => item.action.key))
  return content.storylets
    .filter(storylet => storylet.requirements.every(item => adventureRequirementSatisfied(item, state, narrativeVariables, content)))
    .filter(storylet => storylet.actionKeys.some(actionKey => availableActions.has(actionKey)))
    .sort((left, right) => right.priority - left.priority || left.key.localeCompare(right.key))
}

export function qualifiedAdventureEndings(
  content: AdventureContent,
  state: AdventureRuntimeState,
  narrativeVariables: Record<string, unknown> = {},
): Array<AdventureContentV2['endings'][number]> {
  if (content.version !== 2) return []
  return content.endings
    .filter(ending => ending.requirements.every(item => adventureRequirementSatisfied(item, state, narrativeVariables, content)))
    .sort((left, right) => right.priority - left.priority || left.key.localeCompare(right.key))
}

/** Maps cumulative experience to a monotonic level. */
export function adventureProgressionLevel(
  content: AdventureContent,
  state: AdventureRuntimeState,
): number | null {
  if (content.version !== 2) return null
  const definition = content.abilities.find(item => item.key === content.progression.levelAbilityKey)
    ?? fail(((sfDetailP044)=>new SfProjectCopyText("/source_9bb07c6a5f1e7784c8760757",`等级能力不存在:${sfDetailP044}`,{p0:sfDetailP044}))(sfCopyParameter(content.progression.levelAbilityKey)))
  const experience = state.resources[content.progression.experienceResourceKey]
    ?? fail(((sfDetailP045)=>new SfProjectCopyText("/source_1cf3ecad89e068b72231192f",`经验资源不存在:${sfDetailP045}`,{p0:sfDetailP045}))(sfCopyParameter(content.progression.experienceResourceKey)))
  const reached = content.progression.experienceThresholds.filter(threshold => experience >= threshold).length
  const calculated = Math.min(definition.maximum, definition.minimum + Math.max(0, reached - 1))
  return Math.max(state.abilities[definition.key] ?? definition.minimum, calculated)
}

export function applyAdventureEffects(content: AdventureContent, stateValue: AdventureRuntimeState, effects: AdventureEffect[], sequence: number): AdventureRuntimeState {
  const state = structuredClone(stateValue)
  const pending = [...effects]
  while (pending.length) {
    const item = pending.shift()!
    if (item.op === 'enter-location') { state.currentLocationKey = item.locationKey; if (!state.visitedLocationKeys.includes(item.locationKey)) state.visitedLocationKeys.push(item.locationKey) }
    else if (item.op === 'gain-item') { if (state.claimKeys.includes(item.claimKey)) fail(((sfDetailP046)=>new SfProjectCopyText("/source_31be01744b89a272fd859e32",`重复领取:${sfDetailP046}`,{p0:sfDetailP046}))(sfCopyParameter(item.claimKey))); state.claimKeys.push(item.claimKey); const current = state.inventory.find(row => row.itemKey === item.itemKey && row.ownerKey === 'player' && row.state !== 'transferred'); const definition = content.items.find(row => row.key === item.itemKey) ?? fail(((sfDetailP047)=>new SfProjectCopyText("/source_057cd79602c676ba815611d7",`物品不存在:${sfDetailP047}`,{p0:sfDetailP047}))(sfCopyParameter(item.itemKey))); if (content.version === 2 && !definition.stackable && (item.quantity !== 1 || current)) fail(((sfDetailP048)=>new SfProjectCopyText("/source_58b39727621ec5ee2e97bf56",`不可堆叠物品不能重复获得:${sfDetailP048}`,{p0:sfDetailP048}))(sfCopyParameter(item.itemKey))); if (current) current.quantity += item.quantity; else state.inventory.push({ itemKey: item.itemKey, ownerKey: 'player', quantity: item.quantity, state: 'carried', sourceEventSequence: sequence }) }
    else if (item.op === 'remove-item' || item.op === 'transfer-item') { const current = state.inventory.find(row => row.itemKey === item.itemKey && row.ownerKey === 'player' && row.state !== 'transferred'); if (!current || current.quantity < item.quantity) fail(((sfDetailP049)=>new SfProjectCopyText("/source_d120d8d2813a2ba8edc97a51",`物品不足:${sfDetailP049}`,{p0:sfDetailP049}))(sfCopyParameter(item.itemKey))); current.quantity -= item.quantity; if (current.quantity === 0) state.inventory.splice(state.inventory.indexOf(current), 1); if (item.op === 'transfer-item') state.inventory.push({ itemKey: item.itemKey, ownerKey: item.toOwnerKey, quantity: item.quantity, state: 'transferred', sourceEventSequence: sequence }) }
    else if (item.op === 'change-item-state') {
      const current = state.inventory.find(row => row.itemKey === item.itemKey && row.ownerKey === 'player') ?? fail(((sfDetailP050)=>new SfProjectCopyText("/source_057cd79602c676ba815611d7",`物品不存在:${sfDetailP050}`,{p0:sfDetailP050}))(sfCopyParameter(item.itemKey)))
      if (item.state === 'equipped' && content.version === 2) {
        const definition = content.items.find(row => row.key === item.itemKey) ?? fail(((sfDetailP051)=>new SfProjectCopyText("/source_057cd79602c676ba815611d7",`物品不存在:${sfDetailP051}`,{p0:sfDetailP051}))(sfCopyParameter(item.itemKey)))
        if (definition.category !== 'equipment' || !definition.equipmentSlotKey) fail(((sfDetailP052)=>new SfProjectCopyText("/source_73845fb6756694af46175003",`物品不能装备:${sfDetailP052}`,{p0:sfDetailP052}))(sfCopyParameter(item.itemKey)))
        const occupied = state.inventory.find(row => row.ownerKey === 'player' && row.state === 'equipped'
          && content.items.find(candidate => candidate.key === row.itemKey)?.equipmentSlotKey === definition.equipmentSlotKey
          && row.itemKey !== item.itemKey)
        if (occupied) fail(((sfDetailP053)=>new SfProjectCopyText("/source_bf1a8780fd04c74646a2c5c9",`装备槽已占用:${sfDetailP053}`,{p0:sfDetailP053}))(sfCopyParameter(definition.equipmentSlotKey)))
      }
      current.state = item.state
    }
    else if (item.op === 'change-resource') { const definition = content.resources.find(row => row.key === item.resourceKey) ?? fail(((sfDetailP054)=>new SfProjectCopyText("/source_e4abb775d6b2e3bb06c75e27",`资源不存在:${sfDetailP054}`,{p0:sfDetailP054}))(sfCopyParameter(item.resourceKey))); const before = state.resources[item.resourceKey] ?? fail(((sfDetailP055)=>new SfProjectCopyText("/source_4e633de27a7ff8c69c558e00",`运行资源不存在:${sfDetailP055}`,{p0:sfDetailP055}))(sfCopyParameter(item.resourceKey))); const after = before + item.delta; if (after < definition.minimum || after > definition.maximum) fail(((sfDetailP056)=>new SfProjectCopyText("/source_30cfa75af26c789e4a627c16",`资源越界:${sfDetailP056}`,{p0:sfDetailP056}))(sfCopyParameter(item.resourceKey))); state.resources[item.resourceKey] = after; const level = adventureProgressionLevel(content, state); if (content.version === 2 && level != null) state.abilities[content.progression.levelAbilityKey] = level }
    else if (item.op === 'change-ability') { const definition = content.abilities.find(row => row.key === item.abilityKey) ?? fail(((sfDetailP057)=>new SfProjectCopyText("/source_1b5fe256bfcca881c8723ddd",`能力不存在:${sfDetailP057}`,{p0:sfDetailP057}))(sfCopyParameter(item.abilityKey))); const before = state.abilities[item.abilityKey] ?? fail(((sfDetailP058)=>new SfProjectCopyText("/source_91d5b8a4cea3178ee9d145f6",`运行能力不存在:${sfDetailP058}`,{p0:sfDetailP058}))(sfCopyParameter(item.abilityKey))); const after = before + item.delta; if (after < definition.minimum || after > definition.maximum) fail(((sfDetailP059)=>new SfProjectCopyText("/source_1ca5906b4122c14ef83293ba",`能力越界:${sfDetailP059}`,{p0:sfDetailP059}))(sfCopyParameter(item.abilityKey))); state.abilities[item.abilityKey] = after }
    else if (item.op === 'apply-condition') { const current = state.conditions.find(row => row.conditionKey === item.conditionKey); if (current) { current.duration = item.duration; current.appliedSequence = sequence } else state.conditions.push({ conditionKey: item.conditionKey, duration: item.duration, appliedSequence: sequence }) }
    else if (item.op === 'remove-condition') state.conditions = state.conditions.filter(row => row.conditionKey !== item.conditionKey)
    else {
      const quest = state.quests.find(row => row.questKey === item.questKey) ?? fail(((sfDetailP060)=>new SfProjectCopyText("/source_22636ac8172be9462127702e",`任务不存在:${sfDetailP060}`,{p0:sfDetailP060}))(sfCopyParameter(item.questKey)))
      if (item.op === 'accept-quest') {
        if (!['locked', 'available'].includes(quest.status)) fail(((sfDetailP061)=>new SfProjectCopyText("/source_8ca2f66a06bce33bdef2d062",`任务不能重复接受:${sfDetailP061}`,{p0:sfDetailP061}))(sfCopyParameter(item.questKey)))
        quest.status = 'active'
      } else if (item.op === 'fail-quest') {
        if (quest.status !== 'active') fail(((sfDetailP062)=>new SfProjectCopyText("/source_73431fb3dd416f31b24b0669",`任务不能失败:${sfDetailP062}`,{p0:sfDetailP062}))(sfCopyParameter(item.questKey)))
        quest.status = 'failed'
      } else {
        if (quest.status !== 'active') fail(((sfDetailP063)=>new SfProjectCopyText("/source_69b78bbf1c619cebe4846215",`任务目标不在进行中:${sfDetailP063}`,{p0:sfDetailP063}))(sfCopyParameter(item.questKey)))
        const objective = quest.objectives.find(row => row.objectiveKey === item.objectiveKey)
          ?? fail(((sfDetailP064)=>new SfProjectCopyText("/source_7c45e40fbc3d74a358481eb3",`任务目标不存在:${sfDetailP064}`,{p0:sfDetailP064}))(sfCopyParameter(item.objectiveKey)))
        if (objective.completed) fail(((sfDetailP065)=>new SfProjectCopyText("/source_4a7bba1369478fba562488c4",`任务目标重复完成:${sfDetailP065}`,{p0:sfDetailP065}))(sfCopyParameter(item.objectiveKey)))
        objective.completed = true
        objective.completedSequence = sequence
        if (quest.objectives.filter(row => !row.optional).every(row => row.completed)) {
          quest.status = 'completed'
          pending.unshift(...(content.quests.find(row => row.key === quest.questKey)?.rewardEffects ?? []))
        }
      }
      quest.updatedSequence = sequence
    }
  }
  return state
}
