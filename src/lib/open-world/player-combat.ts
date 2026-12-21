import { actionReasonText } from './action-reason'
import type { LangCode } from "../../i18n/catalog"
import { formatProjectCopyText as sfCombatText } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import type {
  ProductRuntimeCheckpoint,
  ProductRuntimeEvent,
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldCombatActionAuthorizationV1,
  TextOpenWorldCombatRuntimeStateV1,
  TextOpenWorldCombatRuntimeStateV2,
  TextOpenWorldEffectChangeV1,
  TextOpenWorldEffectDefinitionV1,
  TextOpenWorldEffectsAppliedEventPayloadV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
} from '../types'
import { createTextOpenWorldActionRegistryV1 } from './action-registry'
import { parseTextOpenWorldCommandEventPayloadV1 } from './command-contract'
import {
  parseTextOpenWorldEffectsAppliedEventPayloadV1,
  parseTextOpenWorldRandomResolvedEventPayloadV1,
} from './event-contract'
import { deriveTextOpenWorldInventoryQuantitiesV1 } from './inventory'
import { deriveTextOpenWorldLifeProjectionV1 } from './life-cycle'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  deriveTextOpenWorldContextsV1,
  parseTextOpenWorldSessionProjectionV1,
} from './session-projection'

const COMBAT_ACTION_CATEGORIES = new Set([
  'combat-basic-attack', 'combat-skill', 'combat-item', 'escape',
])
const MAXIMUM_LOG_ENTRIES = 100

type TextOpenWorldModernCombatRuntimeStateV1 =
  | TextOpenWorldCombatRuntimeStateV1
  | TextOpenWorldCombatRuntimeStateV2

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_b7f4061a1af0e0485251b0d8", `[text-open-world-player-combat] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function equal(left: unknown, right: unknown): boolean {
  return canonicalProductProductionJsonV2(left) === canonicalProductProductionJsonV2(right)
}
function eventPayload(event: ProductRuntimeEvent): unknown {
  try { return JSON.parse(event.payloadJson) } catch { fail(((sfDetailP0)=>new SfProjectCopyText("/source_e5a9a04f450afe52a8ed269a",`事件${sfDetailP0}不是合法JSON`,{p0:sfDetailP0}))(sfCopyParameter(event.sequence))) }
}
function bounded(value: string, maximum = 500): string {
  const normalized = value.trim().normalize('NFC')
  return normalized.length <= maximum ? normalized : `${normalized.slice(0, Math.max(1, maximum - 1))}…`
}
function unique(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value?.trim())).map(value => bounded(value)))]
}

function modifierDetails(
  modifiers: ReadonlyArray<{ stat: 'attack' | 'defense' | 'skillPower' | 'criticalChanceBasisPoints'; amount: number }>,
  stacks = 1, locale?: LangCode
): string[] {
  const labels = { attack: sfCombatText(locale,"/source_8226ca02ff365b0793dc16f8",'攻击'), defense: sfCombatText(locale,"/source_75ba7a572706c98eaf57aab1",'防御'), skillPower: sfCombatText(locale,"/source_05c2291b6b4b5d795678c566",'技能威力'), criticalChanceBasisPoints: sfCombatText(locale,"/source_d4b0baf9557a144096efeb17",'暴击率') } as const
  return modifiers.map(modifier => {
    const amount = modifier.amount * stacks
    const value = modifier.stat === 'criticalChanceBasisPoints'
      ? `${amount >= 0 ? '+' : ''}${amount / 100}%`
      : `${amount >= 0 ? '+' : ''}${amount}`
    return `${labels[modifier.stat]} ${value}`
  })
}

function skillMechanicDetails(input: {
  skill: TextOpenWorldParsedModulesV1['progression']['skills'][number] | null
  actionKind: 'basic-attack' | 'skill' | 'item' | 'escape' | 'enemy-skill'
  modules: TextOpenWorldParsedModulesV1
}, locale?: LangCode): string[] {
  if (!input.skill || input.modules.progression.version !== 2) return []
  const skill = input.skill as Extract<TextOpenWorldParsedModulesV1['progression'], { version: 2 }>['skills'][number]
  const mechanic = skill.mechanic
  const attributeLabel = skill.scalingAttribute == null ? null
    : input.modules.progression.rules.attributes[skill.scalingAttribute].label
  if (mechanic.kind === 'attack') {
    if (input.actionKind === 'basic-attack') return [sfCombatText(locale,"/source_8d802c8d56fc3501686e88b7",'使用当前攻击力进行伤害结算')]
    const resolution = input.modules.combat.skillResolutions.find(candidate => candidate.skillKey === skill.key)
      ?? fail(new SfProjectCopyText("/source_e2c6906fcef2dba1780cc44a",'攻击技能缺少公开伤害公式'))
    const scaled = `${attributeLabel ?? sfCombatText(locale,"/source_52bc534bb32a00772d59a83c",'成长属性')} × ${resolution.powerNumerator}/${resolution.powerDenominator}`
    return [((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_dfc6ed94b8bd17e51018c81f",`伤害基础：${sfCombatP0}${sfCombatP1} + 技能威力`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(scaled)}`,`${(resolution.flatDamage ? ` + ${resolution.flatDamage}` : '')}`)]
  }
  if (mechanic.kind === 'recovery' || mechanic.kind === 'resource') {
    const scaled = `${attributeLabel ?? sfCombatText(locale,"/source_52bc534bb32a00772d59a83c",'成长属性')} × ${mechanic.scalingNumerator}/${mechanic.scalingDenominator}`
    return [((sfCombatP0,sfCombatP1,sfCombatP2)=>sfCombatText(locale,"/source_842271355e8def8fc7a7a7a8",`${sfCombatP0}：${sfCombatP1} + ${sfCombatP2} + 技能威力（受上限裁剪）`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2}))(`${(mechanic.kind === 'recovery' ? sfCombatText(locale,"/source_7906c24a2121c8d0fe1ae261",'生命恢复') : sfCombatText(locale,"/source_77d1c2bc5c5e54bbae76f97f",'技能资源恢复'))}`,`${(mechanic.baseAmount)}`,`${(scaled)}`)]
  }
  if (mechanic.kind === 'status') {
    const status = input.modules.progression.statuses.find(candidate => candidate.key === mechanic.statusKey)
      ?? fail(new SfProjectCopyText("/source_3aa008e2eb6f90b3c4fab304",'状态技能缺少公开状态定义'))
    const duration = status.duration.clock === 'combat'
      ? sfCombatText(locale,"/source_0c5b00e591b94ad8b7f5feaa",'持续至本场战斗结束')
      : ((sfCombatP0)=>sfCombatText(locale,"/source_87bb02494cbeffa26bb82a7a",`持续目标接下来的 ${sfCombatP0} 个自身行动`,{p0:sfCombatP0}))(`${(status.duration.turns)}`)
    const reapply = status.reapplyPolicy === 'reject' ? sfCombatText(locale,"/source_9e0b0779876d5214d54b3f90",'已有时不重复施加')
      : status.reapplyPolicy === 'refresh' ? sfCombatText(locale,"/source_6eb347c2d7a38a60df5ab50e",'再次施放会刷新持续时间')
        : ((sfCombatP0)=>sfCombatText(locale,"/source_cf94dcb02a657f18c409be8c",`可以叠加，最多 ${sfCombatP0} 层`,{p0:sfCombatP0}))(`${(status.maxStacks)}`)
    return [((sfCombatP0)=>sfCombatText(locale,"/source_a0c45a21ec7f584c1398d737",`施加“${sfCombatP0}”`,{p0:sfCombatP0}))(`${(status.title)}`), duration, reapply, ...modifierDetails(status.modifiers, undefined, locale)]
  }
  return modifierDetails(mechanic.modifiers, undefined, locale)
}

export type TextOpenWorldPlayerCombatModeV1 =
  | 'active' | 'settling' | 'victory' | 'defeat' | 'escaped' | 'legacy'

export type TextOpenWorldPlayerCombatActionGroupV1 = 'attack' | 'skill' | 'item' | 'escape'

export interface TextOpenWorldPlayerCombatActionV1 {
  /** Opaque operation identity. A renderer must never present this value. */
  actionKey: string
  group: TextOpenWorldPlayerCombatActionGroupV1
  label: string
  description: string
  available: boolean
  unavailableReasons: string[]
  resourceCost: number
  cooldownTurns: number
  cooldownRemainingTurns: number
  quantity: number | null
  /** Public, deterministic mechanic description; never contains definition keys. */
  effectDetails: string[]
  targetMode: 'none' | 'single-enemy' | 'all-enemies' | 'self' | 'fixed-item'
  /** Opaque legal targets used only to submit an operation. */
  validEnemyTargetKeys: string[]
  /** Opaque fixed target used only to submit an item operation. */
  fixedTargetKey: string | null
  confirmationRequired: boolean
}

export interface TextOpenWorldPlayerCombatantV1 {
  /** Opaque operation identity. A renderer must never present this value. */
  combatantKey: string
  label: string
  description: string | null
  level: number | null
  currentHealth: number
  maximumHealth: number
  healthRatio: number
  defeated: boolean
  activeActor: boolean
  statuses: Array<{
    title: string
    description: string
    polarity: 'beneficial' | 'harmful' | 'neutral'
    stacks: number | null
    remainingTurns: number | null
    effectDetails: string[]
  }>
}

export interface TextOpenWorldPlayerCombatLogEntryV1 {
  /** Stable UI identity derived from canonical event position, not a content key. */
  id: string
  eventSequence: number
  round: number | null
  actorLabel: string
  actionLabel: string
  summary: string
  details: string[]
  tone: 'neutral' | 'player' | 'enemy' | 'success' | 'danger' | 'reward'
}

export interface TextOpenWorldPlayerCombatRewardV1 {
  status: 'not-applicable' | 'none' | 'settling' | 'granted' | 'unavailable'
  title: string | null
  items: Array<{ kind: 'experience' | 'currency' | 'item' | 'skill' | 'recipe' | 'status' | 'other'; label: string }>
  eventSequence: number | null
}

export interface TextOpenWorldPlayerCombatProjectionV1 {
  schema: 'storyforge.text-open-world.player-combat-projection'
  version: 1
  operationIdentity: {
    sessionId: number
    /** Opaque submission guard. A renderer must never present this value. */
    combatInstanceKey: string | null
    expectedBaseSequence: number
  }
  mode: TextOpenWorldPlayerCombatModeV1
  compatibility: {
    readOnly: boolean
    turnState: boolean
    formalActions: boolean
    numericResolution: boolean
    automaticReward: boolean
    notice: string | null
  }
  encounter: {
    title: string
    description: string
    openingText: string
    recommendedLevel: number
    intensityLabel: string
  }
  phase: {
    statusLabel: string
    phaseLabel: string
    round: number | null
    actorLabel: string | null
    playerTurn: boolean
    waitingForSettlement: boolean
  }
  player: TextOpenWorldPlayerCombatantV1 & {
    skillResource: number
    maximumSkillResource: number
  }
  enemies: TextOpenWorldPlayerCombatantV1[]
  actions: TextOpenWorldPlayerCombatActionV1[]
  log: TextOpenWorldPlayerCombatLogEntryV1[]
  result: {
    status: 'none' | 'victory' | 'defeat' | 'escaped'
    title: string | null
    text: string | null
  }
  reward: TextOpenWorldPlayerCombatRewardV1
  recovery: {
    retryAvailable: boolean
    retryUnavailableReason: string | null
    respawnActions: Array<{
      /** Opaque operation identity. A renderer must never present this value. */
      actionKey: string
      title: string
      available: boolean
      unavailableReasons: string[]
    }>
  }
}

interface PendingCommandEvidence {
  commandId: string
  commandSequence: number
  actorKey: string
  actionKey: string
  randomEventSequences: number[]
  ruleset: unknown | null
}

interface TerminalEvidence {
  event: ProductRuntimeEvent
  payload: TextOpenWorldEffectsAppliedEventPayloadV1
  actionKey: string
  actorKey: string
}

function terminalEvidence(input: {
  sessionId: number
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  events: readonly ProductRuntimeEvent[]
}): TerminalEvidence[] {
  if (input.events.length < input.projection.lastEventSequence) {
    fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_dd4d690c7abb7657400fd7de",`事件流未覆盖投影头:${sfDetailP02}<${sfDetailP1}`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(input.events.length),sfCopyParameter(input.projection.lastEventSequence)))
  }
  const visible = input.events.slice(0, input.projection.lastEventSequence)
  visible.forEach((event, index) => {
    if (!Number.isSafeInteger(event.sequence) || event.sequence !== index + 1) fail(((sfDetailP03,sfDetailP12)=>new SfProjectCopyText("/source_5b230811522735a2d86d0f19",`事件序号不连续:${sfDetailP03}->${sfDetailP12}`,{p0:sfDetailP03,p1:sfDetailP12}))(sfCopyParameter(index + 1),sfCopyParameter(String(event.sequence))))
    if (event.sessionId !== input.sessionId) fail(((sfDetailP04)=>new SfProjectCopyText("/source_d2062e1e2a626ed02b966c99",`事件流混入其他Session:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(event.sessionId)))
    if (typeof event.payloadJson !== 'string') fail(((sfDetailP05)=>new SfProjectCopyText("/source_54fc05ae4635488acc794ed2",`事件${sfDetailP05}缺少payloadJson`,{p0:sfDetailP05}))(sfCopyParameter(event.sequence)))
  })
  const effectByKey = new Map(input.modules.actions.effects.map(effect => [effect.key, effect]))
  let pending: PendingCommandEvidence | null = null
  const terminals: TerminalEvidence[] = []
  for (const event of visible) {
    if (event.type === 'text-open-world.command.committed') {
      if (pending) fail(((sfDetailP06)=>new SfProjectCopyText("/source_66019d525f81eac7d2a79988",`上一命令尚未终结:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(pending.commandId)))
      const command = parseTextOpenWorldCommandEventPayloadV1(eventPayload(event))
      const envelope = command.envelope
      if (envelope.sessionId !== input.sessionId || envelope.commandId !== event.commandId
        || envelope.actorKey !== event.actorKey || envelope.baseSequence !== event.baseSequence
        || envelope.baseStateHash !== event.baseStateHash || envelope.baseSequence !== event.sequence - 1
        || command.resultingSequence !== event.sequence
        || !input.modules.actions.actions.some(action => action.key === envelope.actionKey)) {
        fail(((sfDetailP07)=>new SfProjectCopyText("/source_fcb3930ce4177164d98e87b7",`命令事件${sfDetailP07}包络与索引不一致`,{p0:sfDetailP07}))(sfCopyParameter(event.sequence)))
      }
      pending = {
        commandId: envelope.commandId,
        commandSequence: event.sequence,
        actorKey: envelope.actorKey,
        actionKey: envelope.actionKey,
        randomEventSequences: [],
        ruleset: null,
      }
      continue
    }
    if (event.type === 'text-open-world.random.resolved') {
      if (!pending) fail(((sfDetailP08)=>new SfProjectCopyText("/source_335749734879c541a00a41e0",`随机证据事件${sfDetailP08}没有待处理命令`,{p0:sfDetailP08}))(sfCopyParameter(event.sequence)))
      const random = parseTextOpenWorldRandomResolvedEventPayloadV1(eventPayload(event))
      if (event.commandId != null || event.baseSequence != null || event.baseStateHash != null
        || event.actorKey !== pending.actorKey || event.targetKey != null
        || random.commandId !== pending.commandId || random.commandSequence !== pending.commandSequence
        || random.evidence.drawIndex !== pending.randomEventSequences.length
        || !equal(random.ruleset, input.projection.ruleset)
        || pending.ruleset != null && !equal(random.ruleset, pending.ruleset)) {
        fail(((sfDetailP09)=>new SfProjectCopyText("/source_e97ffd51d3b213ed8e009788",`随机证据事件${sfDetailP09}不属于当前命令批次`,{p0:sfDetailP09}))(sfCopyParameter(event.sequence)))
      }
      pending.ruleset = random.ruleset
      pending.randomEventSequences.push(event.sequence)
      continue
    }
    if (event.type !== 'text-open-world.effects.applied') continue
    if (!pending) fail(((sfDetailP010)=>new SfProjectCopyText("/source_605826993d4df25ea2aa4244",`Effect终态事件${sfDetailP010}没有待处理命令`,{p0:sfDetailP010}))(sfCopyParameter(event.sequence)))
    const applied = parseTextOpenWorldEffectsAppliedEventPayloadV1(eventPayload(event))
    if (event.commandId != null || event.baseSequence != null || event.baseStateHash != null
      || event.actorKey !== pending.actorKey || event.targetKey != null
      || applied.commandId !== pending.commandId || applied.commandSequence !== pending.commandSequence
      || !equal(applied.ruleset, input.projection.ruleset)
      || pending.ruleset != null && !equal(applied.ruleset, pending.ruleset)
      || !equal(applied.randomEventSequences, pending.randomEventSequences)) {
      fail(((sfDetailP011)=>new SfProjectCopyText("/source_e21a637e3a321738d1ed6dd9",`Effect终态事件${sfDetailP011}不属于当前命令批次`,{p0:sfDetailP011}))(sfCopyParameter(event.sequence)))
    }
    applied.plan.effects.forEach(effect => {
      const frozen = effectByKey.get(effect.key)
      if (!frozen || !equal(frozen, effect)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_d401d7ed830ab7240c0a5f49",`Effect终态未匹配冻结Release定义:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(effect.key)))
    })
    terminals.push({ event, payload: applied, actionKey: pending.actionKey, actorKey: pending.actorKey })
    pending = null
  }
  if ((pending?.commandId ?? null) !== input.projection.protocol.pendingCommandId
    || (pending?.commandSequence ?? null) !== input.projection.protocol.pendingCommandSequence) {
    fail(new SfProjectCopyText("/source_97b527ae9201df8f1135d77c",'事件流待处理命令与正式Projection不一致'))
  }
  return terminals
}

function combatantLabels(
  combat: TextOpenWorldModernCombatRuntimeStateV1,
  modules: TextOpenWorldParsedModulesV1,
): Map<string, string> {
  const totals = new Map<string, number>()
  combat.enemies.forEach(enemy => totals.set(enemy.enemyKey, (totals.get(enemy.enemyKey) ?? 0) + 1))
  const seen = new Map<string, number>()
  return new Map(combat.enemies.map(enemy => {
    const definition = modules.combat.enemies.find(candidate => candidate.key === enemy.enemyKey) ?? fail(new SfProjectCopyText("/source_4917c2d96638373e5f6f8113",'敌人定义缺失'))
    const ordinal = (seen.get(enemy.enemyKey) ?? 0) + 1
    seen.set(enemy.enemyKey, ordinal)
    return [enemy.combatantKey, (totals.get(enemy.enemyKey) ?? 0) > 1 ? `${definition.title} ${ordinal}` : definition.title]
  }))
}

function safeActionReasons(input: {
  action: TextOpenWorldActionAvailabilityV1
  modules: TextOpenWorldParsedModulesV1
  combat: TextOpenWorldModernCombatRuntimeStateV1
  readOnly: boolean
  pending: boolean
  playerTurn: boolean
  learnedSkillKeys: readonly string[]
  skillResource: number
}, locale?: LangCode): string[] {
  const reasons: Array<string | null> = []
  if (input.readOnly) reasons.push(sfCombatText(locale,"/source_654a3e37b40750168b173d55",'此旧版战斗只提供状态与记录查看。'))
  if (input.pending) reasons.push(sfCombatText(locale,"/source_cd0e5b561532c3deb0d20578",'上一项行动正在由系统结算。'))
  else if (!input.playerTurn) reasons.push(sfCombatText(locale,"/source_78035b07420a87afd9bdfaa8",'当前不是你的行动回合。'))
  const marker = [...input.action.action.costEffectKeys, ...input.action.action.successEffectKeys]
    .map(effectKey => input.modules.actions.effects.find(effect => effect.key === effectKey))
    .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> => effect?.operation === 'perform-combat-action')
  const skill = marker?.payload.skillKey
    ? input.modules.progression.skills.find(candidate => candidate.key === marker.payload.skillKey)
    : null
  const remaining = skill
    ? Math.max(0, (input.combat.cooldownUntilRoundBySkillKey?.[skill.key] ?? 0) - input.combat.round) : 0
  if (skill) {
    if (!input.learnedSkillKeys.includes(skill.key)) {
      reasons.push(sfCombatText(locale,"/source_d6abe0ca29eb81263d6bd101",'尚未学会这个技能。'))
    }
    if (remaining > 0) reasons.push(((sfCombatP0)=>sfCombatText(locale,"/source_579bceb7c4ec3000f1c703d1",`技能冷却中，还需 ${sfCombatP0} 回合。`,{p0:sfCombatP0}))(`${(remaining)}`))
  }
  input.action.unavailableReasons.forEach(reason => {
    if (reason.code === 'skill-unavailable') {
      if (skill && input.action.available === false && remaining === 0) {
        reasons.push(sfCombatText(locale,"/source_3582731ea322e0d1be115e75",'当前资源、冷却或使用条件不允许施放该技能。'))
      }
      return
    }
    if (reason.code === 'condition-failed') reasons.push(actionReasonText(reason, locale) || sfCombatText(locale,"/source_315caee86240752fe221c368",'当前条件不允许执行该行动。'))
    else if (reason.code === 'condition-unknown') reasons.push(sfCombatText(locale,"/source_5c466477115aea47b62a9244",'行动条件仍在核对。'))
    else if (reason.code === 'item-unavailable') reasons.push(sfCombatText(locale,"/source_523c0eaf804b8b223b7a947f",'背包中没有可使用的该道具。'))
    else if (reason.code === 'no-valid-target') reasons.push(sfCombatText(locale,"/source_e8c80b31541414eebee5cd7b",'当前没有可选择的有效目标。'))
    else if (reason.code === 'defeated') reasons.push(sfCombatText(locale,"/source_c58af836185b0bacf288cd34",'战败后不能继续战斗。'))
    else if (reason.code === 'combat-state') reasons.push(sfCombatText(locale,"/source_de02f7d3b824084e6307a640",'当前战斗阶段不允许执行该行动。'))
    else if (reason.code === 'actor-scope') reasons.push(sfCombatText(locale,"/source_a940766ccaa42736579d4848",'当前不能由玩家执行该行动。'))
    else if (reason.code === 'wrong-location') reasons.push(sfCombatText(locale,"/source_2490cbd178d8bcd32aab85f0",'当前位置不能执行该行动。'))
    else if (reason.code === 'once-consumed') reasons.push(sfCombatText(locale,"/source_0c7b531b4a32254b5d143689",'该行动已经执行过。'))
    else if (reason.code === 'cooldown') reasons.push(sfCombatText(locale,"/source_421c93da1f48681eb9eb8e95",'该行动仍在冷却。'))
    else if (reason.code === 'scene-unavailable') reasons.push(sfCombatText(locale,"/source_7f9db7625a403452e78fa8f0",'该行动所属场景当前不可用。'))
    else if (reason.code === 'recipe-unavailable' || reason.code === 'materials-insufficient') reasons.push(sfCombatText(locale,"/source_4c5d06d3b588965aa47f00cb",'当前不满足该行动所需条件。'))
    else if (reason.code === 'route-closed') reasons.push(sfCombatText(locale,"/source_6d90a61de6ee23f35f543ea9",'当前路线不可用。'))
  })
  if (skill && input.skillResource < skill.resourceCost && input.action.available === false
    && input.action.unavailableReasons.some(reason => reason.code === 'skill-unavailable')) {
    reasons.push(((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_5f2eec196f0628680edd2b70",`技能资源不足：需要 ${sfCombatP0} 点，当前有 ${sfCombatP1} 点。`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(skill.resourceCost)}`,`${(input.skillResource)}`))
  }
  return unique(reasons)
}

function effectQuantityDelta(change: TextOpenWorldEffectChangeV1): number | null {
  if (typeof change.before === 'number' && typeof change.after === 'number') {
    return change.after - change.before
  }
  if (Array.isArray(change.before) && Array.isArray(change.after)) {
    return change.after.length - change.before.length
  }
  return null
}

function objectNumber(value: unknown, field: string): number | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const candidate = (value as Record<string, unknown>)[field]
  return typeof candidate === 'number' && Number.isFinite(candidate) ? candidate : null
}

function safeEffectChangeDetail(
  change: TextOpenWorldEffectChangeV1,
  effect: TextOpenWorldEffectDefinitionV1,
  modules: TextOpenWorldParsedModulesV1, locale?: LangCode
): string | null {
  if (change.effectKey !== effect.key || change.operation !== effect.operation) {
    fail(new SfProjectCopyText("/source_e6aaba427e18732d64f743f9",'Effect变化记录没有匹配冻结定义'))
  }
  const item = (key: string) => modules.items.items.find(candidate => candidate.key === key)?.title ?? null
  const skill = (key: string) => modules.progression.skills.find(candidate => candidate.key === key)?.title ?? null
  const status = (key: string) => modules.progression.statuses.find(candidate => candidate.key === key)?.title ?? null
  const recipe = (key: string) => modules.crafting.recipes.find(candidate => candidate.key === key)?.title ?? null
  if (effect.operation === 'change-player-resource') {
    const delta = effectQuantityDelta(change)
    if (delta == null) fail(new SfProjectCopyText("/source_b8215f8fce0a2afeffdd88d0",'资源变化回执不是数值差异'))
    const resource = effect.payload.resource === 'health' ? sfCombatText(locale,"/source_45bc77bc1c58d0449b9b35c5",'生命') : sfCombatText(locale,"/source_a9a673140eec8b10119ffc8f",'技能资源')
    return delta === 0 ? ((sfCombatP0)=>sfCombatText(locale,"/source_c83e2effdb19e75539f4af55",`${sfCombatP0}没有变化（已达上限）`,{p0:sfCombatP0}))(`${(resource)}`)
      : delta > 0
        ? ((p0,p1)=>sfCombatText(locale,"/source_5a5572d24eb15c67fc0e1f9b",`${p0}恢复 ${p1} 点`,{p0,p1}))(resource,`${Math.abs(delta)}`)
        : ((p0,p1)=>sfCombatText(locale,"/source_b7d9c8943caee6f0bb1ba701",`${p0}消耗 ${p1} 点`,{p0,p1}))(resource,`${Math.abs(delta)}`)
  }
  if (effect.operation === 'remove-item') {
    const delta = effectQuantityDelta(change)
    if (delta == null || delta > 0) fail(new SfProjectCopyText("/source_46334aa1ad0209c66a691a00",'物品移除回执不是合法数量差异'))
    return item(effect.payload.itemKey) ? ((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_a8d55e225937d173ff2b02cc",`消耗 ${sfCombatP0} × ${sfCombatP1}`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(item(effect.payload.itemKey))}`,`${(Math.abs(delta))}`) : sfCombatText(locale,"/source_1ac9897844e1011735fef2c3",'消耗了一件物品')
  }
  if (effect.operation === 'apply-status') return status(effect.payload.statusKey) ? ((sfCombatP0)=>sfCombatText(locale,"/source_748be870000a11442e3a4867",`获得状态：${sfCombatP0}`,{p0:sfCombatP0}))(`${(status(effect.payload.statusKey))}`) : sfCombatText(locale,"/source_7f8052ce7552bf8166e888ef",'角色状态发生变化')
  if (effect.operation === 'remove-status') return status(effect.payload.statusKey) ? ((sfCombatP0)=>sfCombatText(locale,"/source_a72d8e80d8d2087d1e4f605c",`移除状态：${sfCombatP0}`,{p0:sfCombatP0}))(`${(status(effect.payload.statusKey))}`) : sfCombatText(locale,"/source_7f8052ce7552bf8166e888ef",'角色状态发生变化')
  if (effect.operation === 'grant-experience') {
    const applied = objectNumber(change.after, 'appliedExperience')
      ?? ((objectNumber(change.after, 'experience') ?? Number.NaN) - (objectNumber(change.before, 'experience') ?? Number.NaN))
    if (!Number.isFinite(applied) || applied < 0) fail(new SfProjectCopyText("/source_62f182f885685ebc28946611",'经验变化回执无效'))
    return ((sfCombatP0)=>sfCombatText(locale,"/source_96ce3716c5f3e810a50ca6ed",`经验 +${sfCombatP0}`,{p0:sfCombatP0}))(`${(applied)}`)
  }
  if (effect.operation === 'change-currency') {
    const delta = effectQuantityDelta(change)
    if (delta == null) fail(new SfProjectCopyText("/source_d43ee671315bb5782971ffd6",'货币变化回执不是数值差异'))
    return `${modules.economy.currency.label} ${delta >= 0 ? '+' : '-'}${Math.abs(delta)}`
  }
  if (effect.operation === 'grant-item') {
    const delta = effectQuantityDelta(change)
    if (delta == null || delta < 0) fail(new SfProjectCopyText("/source_07205e3337c0b8f202b87091",'物品授予回执不是合法数量差异'))
    return item(effect.payload.itemKey) ? `${item(effect.payload.itemKey)} × ${delta}` : sfCombatText(locale,"/source_67f449f00d9c6ea6f4db2839",'获得物品')
  }
  if (effect.operation === 'learn-skill') return skill(effect.payload.skillKey) ? ((sfCombatP0)=>sfCombatText(locale,"/source_533d15164b48f0f97f76bbd0",`学会技能：${sfCombatP0}`,{p0:sfCombatP0}))(`${(skill(effect.payload.skillKey))}`) : sfCombatText(locale,"/source_642cbb94d8a03bc9b256a6cd",'学会新技能')
  if (effect.operation === 'learn-recipe') return recipe(effect.payload.recipeKey) ? ((sfCombatP0)=>sfCombatText(locale,"/source_927a2df788d262c1e7d4654f",`学会配方：${sfCombatP0}`,{p0:sfCombatP0}))(`${(recipe(effect.payload.recipeKey))}`) : sfCombatText(locale,"/source_64107c6dd3f2fc6624788987",'学会新配方')
  return null
}

function rewardItems(
  payload: TextOpenWorldEffectsAppliedEventPayloadV1,
  modules: TextOpenWorldParsedModulesV1, locale?: LangCode
): TextOpenWorldPlayerCombatRewardV1['items'] {
  const effects = new Map(payload.plan.effects.map(effect => [effect.key, effect]))
  return payload.receipt.changes.flatMap(change => {
    const effect = effects.get(change.effectKey) ?? fail(new SfProjectCopyText("/source_41437838b0ade35a713d8db6",'奖励变化没有对应冻结Effect'))
    const label = safeEffectChangeDetail(change, effect, modules, locale)
    if (!label) return []
    const kind = effect.operation === 'grant-experience' ? 'experience'
      : effect.operation === 'change-currency' ? 'currency'
        : effect.operation === 'grant-item' ? 'item'
          : effect.operation === 'learn-skill' ? 'skill'
            : effect.operation === 'learn-recipe' ? 'recipe'
              : effect.operation === 'apply-status' ? 'status'
                : 'other'
    return [{ kind, label }]
  })
}

function logForAction(input: {
  sessionId: number
  event: ProductRuntimeEvent
  payload: TextOpenWorldEffectsAppliedEventPayloadV1
  authorization: TextOpenWorldCombatActionAuthorizationV1
  modules: TextOpenWorldParsedModulesV1
  labels: Map<string, string>
  playerName: string
}, locale?: LangCode): TextOpenWorldPlayerCombatLogEntryV1 {
  const action = input.modules.actions.actions.find(candidate => candidate.key === input.authorization.actionKey)
    ?? fail(new SfProjectCopyText("/source_11f1dc3814cf18fe7e8b0eed",'战斗日志引用未知Action'))
  const skill = input.modules.progression.skills.find(candidate => candidate.key === input.authorization.skillKey)
  // Older frozen packages used the technical skill key in this generated label.
  // Project the known combat skill's title without rewriting the action or receipt.
  const actionLabel = skill && action.label === `敌方使用${skill.key}`
    ? ((sfCombatP0)=>sfCombatText(locale,"/source_afa10f56a2f50f0ee0490c18",`敌方使用${sfCombatP0}`,{p0:sfCombatP0}))(`${(skill.title)}`) : action.label
  const normalizedActionLabel = actionLabel.replace(/^敌方/, '').replace(/^战斗中/, '')
  const actionTitle = skill && action.label === `敌方使用${skill.key}` ? skill.title : action.label
  const actionPhrase = locale !== undefined && locale !== 'zh-CN'
    ? sfCombatText(locale,"/source_e1b5ae8aaf0e81c43f3e62a5",`使用${actionTitle}`,{p0:actionTitle})
    : /^(使用|施放|发动|执行)/.test(normalizedActionLabel)
    ? normalizedActionLabel
    : ((sfCombatP0)=>sfCombatText(locale,"/source_e1b5ae8aaf0e81c43f3e62a5",`使用${sfCombatP0}`,{p0:sfCombatP0}))(`${(normalizedActionLabel)}`)
  const actorLabel = input.authorization.actorCombatantKey === 'player'
    ? input.playerName
    : input.labels.get(input.authorization.actorCombatantKey) ?? fail(new SfProjectCopyText("/source_64949eb4fce6eae33054426f",'战斗日志行动者不存在'))
  const targetLabels = input.authorization.targetCombatantKeys.map(key => (
    key === 'player' ? input.playerName : input.labels.get(key) ?? fail(new SfProjectCopyText("/source_9244b738b5f84a65e120e050",'战斗日志目标不存在'))
  ))
  const resolutions = input.authorization.targetResolutions ?? []
  const damage = resolutions.reduce((sum, resolution) => sum + resolution.appliedDamage, 0)
  const critical = resolutions.some(resolution => resolution.critical)
  const defeated = resolutions.filter(resolution => resolution.defeated).map(resolution => (
    input.labels.get(resolution.targetCombatantKey) ?? input.playerName
  ))
  const combatantLabel = (combatantKey: string) => combatantKey === 'player'
    ? input.playerName
    : input.labels.get(combatantKey) ?? fail(new SfProjectCopyText("/source_fa4aff300ba82ba2d2663f06",'战斗日志机制目标不存在'))
  const statusDefinition = (statusKey: string) => input.modules.progression.statuses
    .find(status => status.key === statusKey) ?? fail(new SfProjectCopyText("/source_580f9a9f0dd6f4d9e64bcee5",'战斗日志状态定义不存在'))
  const recoveryResolutions = input.authorization.recoveryResolutions ?? []
  const resourceResolutions = input.authorization.resourceResolutions ?? []
  const statusResolutions = input.authorization.statusResolutions ?? []
  const recoveredHealth = recoveryResolutions.reduce((sum, resolution) => sum + resolution.appliedRecovery, 0)
  const recoveredResource = resourceResolutions.reduce((sum, resolution) => sum + resolution.appliedRecovery, 0)
  const statusOutcome = (resolution: NonNullable<TextOpenWorldCombatActionAuthorizationV1['statusResolutions']>[number]) => {
    const target = combatantLabel(resolution.targetCombatantKey)
    const definition = statusDefinition(resolution.statusKey)
    if (resolution.outcome === 'applied') return ((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_98bfd49aa9e9a0b6a723d4d1",`${sfCombatP0}获得状态“${sfCombatP1}”`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(target)}`,`${(definition.title)}`)
    if (resolution.outcome === 'refreshed') return ((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_1dca707af292b83755baf1dd",`${sfCombatP0}刷新状态“${sfCombatP1}”的持续时间`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(target)}`,`${(definition.title)}`)
    if (resolution.outcome === 'stacked') return ((sfCombatP0,sfCombatP1,sfCombatP2)=>sfCombatText(locale,"/source_892d64b3727c343b061d3178",`${sfCombatP0}的状态“${sfCombatP1}”叠加至 ${sfCombatP2} 层`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2}))(`${(target)}`,`${(definition.title)}`,`${(resolution.afterStatus?.stacks ?? 1)}`)
    if (resolution.outcome === 'max-stacks') return ((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_e343849f66d1732df468c965",`${sfCombatP0}的状态“${sfCombatP1}”已达叠层上限`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(target)}`,`${(definition.title)}`)
    return ((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_5d0bd0980d5e63e321f1e76c",`${sfCombatP0}已具有状态“${sfCombatP1}”，本次未重复施加`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(target)}`,`${(definition.title)}`)
  }
  const details = unique([
    ...resolutions.map(resolution => {
      const target = resolution.targetCombatantKey === 'player'
        ? input.playerName
        : input.labels.get(resolution.targetCombatantKey) ?? sfCombatText(locale,"/source_f5b7125eeea90e2cde0d13f0",'目标')
      return ((sfCombatP0,sfCombatP1,sfCombatP2,sfCombatP3,sfCombatP4)=>sfCombatText(locale,"/source_301c52d320824cc280474b8e",`${sfCombatP0}：生命 ${sfCombatP1} → ${sfCombatP2}，受到 ${sfCombatP3} 点伤害${sfCombatP4}`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2,p3:sfCombatP3,p4:sfCombatP4}))(`${(target)}`,`${(resolution.beforeHealth)}`,`${(resolution.afterHealth)}`,`${(resolution.appliedDamage)}`,`${(resolution.critical ? sfCombatText(locale,"/source_2c443fe2ad250295f95c8625",'（暴击）') : '')}`)
    }),
    ...recoveryResolutions.map(resolution => {
      const capped = resolution.appliedRecovery < resolution.requestedRecovery ? sfCombatText(locale,"/source_e8c9f4c1226779fb21529b6c",'（已按上限封顶）') : ''
      return ((sfCombatP0,sfCombatP1,sfCombatP2,sfCombatP3,sfCombatP4)=>sfCombatText(locale,"/source_5f432291315c5267c6a2a985",`${sfCombatP0}：生命 ${sfCombatP1} → ${sfCombatP2}，恢复 ${sfCombatP3} 点${sfCombatP4}`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2,p3:sfCombatP3,p4:sfCombatP4}))(`${(combatantLabel(resolution.targetCombatantKey))}`,`${(resolution.beforeHealth)}`,`${(resolution.afterHealth)}`,`${(resolution.appliedRecovery)}`,`${(capped)}`)
    }),
    ...resourceResolutions.map(resolution => {
      const capped = resolution.appliedRecovery < resolution.requestedRecovery ? sfCombatText(locale,"/source_e8c9f4c1226779fb21529b6c",'（已按上限封顶）') : ''
      return ((sfCombatP0,sfCombatP1,sfCombatP2,sfCombatP3,sfCombatP4)=>sfCombatText(locale,"/source_19963f6f6b274e8cd4e10bd1",`${sfCombatP0}：技能资源 ${sfCombatP1} → ${sfCombatP2}，恢复 ${sfCombatP3} 点${sfCombatP4}`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2,p3:sfCombatP3,p4:sfCombatP4}))(`${(combatantLabel(resolution.targetCombatantKey))}`,`${(resolution.beforeSkillResource)}`,`${(resolution.afterSkillResource)}`,`${(resolution.appliedRecovery)}`,`${(capped)}`)
    }),
    ...statusResolutions.map(statusOutcome),
    ...(input.authorization.expiredStatusKeys ?? []).map(statusKey => (
      ((sfCombatP0,sfCombatP1)=>sfCombatText(locale,"/source_ae4fe0fa57255ffab22c44df",`${sfCombatP0}的状态“${sfCombatP1}”已到期`,{p0:sfCombatP0,p1:sfCombatP1}))(`${(actorLabel)}`,`${(statusDefinition(statusKey).title)}`)
    )),
    ...input.payload.receipt.changes.map(change => {
      const effect = input.payload.plan.effects.find(candidate => candidate.key === change.effectKey)
        ?? fail(new SfProjectCopyText("/source_7d512d439fe36556924d3fde",'战斗变化没有对应冻结Effect'))
      return safeEffectChangeDetail(change, effect, input.modules, locale)
    }),
    defeated.length ? ((sfCombatP0)=>sfCombatText(locale,"/source_51f2ab0504060804e248e594",`${sfCombatP0} 已被击败`,{p0:sfCombatP0}))(`${(defeated.join(sfCombatText(locale,"/source_855440075fd36db52ef358c3",'、')))}`) : null,
  ])
  const summary = damage > 0
    ? ((sfCombatP0,sfCombatP1,sfCombatP2,sfCombatP3,sfCombatP4)=>sfCombatText(locale,"/source_59ade808df1619dfb539b6fc",`${sfCombatP0}${sfCombatP1}，对${sfCombatP2}造成 ${sfCombatP3} 点伤害${sfCombatP4}。`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2,p3:sfCombatP3,p4:sfCombatP4}))(`${(actorLabel)}`,`${(actionPhrase)}`,`${(targetLabels.join(sfCombatText(locale,"/source_855440075fd36db52ef358c3",'、')))}`,`${(damage)}`,`${(critical ? sfCombatText(locale,"/source_1f9092b73af8b56f711b39d1",'，触发暴击') : '')}`)
    : recoveryResolutions.length
      ? ((sfCombatP0,sfCombatP1,sfCombatP2)=>sfCombatText(locale,"/source_39b729e64550fbfcb405d1e5",`${sfCombatP0}${sfCombatP1}，恢复 ${sfCombatP2} 点生命。`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2}))(`${(actorLabel)}`,`${(actionPhrase)}`,`${(recoveredHealth)}`)
      : resourceResolutions.length
        ? ((sfCombatP0,sfCombatP1,sfCombatP2)=>sfCombatText(locale,"/source_848732fd51b2da9ccaa2e803",`${sfCombatP0}${sfCombatP1}，恢复 ${sfCombatP2} 点技能资源。`,{p0:sfCombatP0,p1:sfCombatP1,p2:sfCombatP2}))(`${(actorLabel)}`,`${(actionPhrase)}`,`${(recoveredResource)}`)
        : statusResolutions.length
          ? ((p0,p1,p2)=>sfCombatText(locale,"/source_ec265101ed4e7627ca31716e",`${p0}${p1}，${p2}。`,{p0,p1,p2}))(actorLabel,actionPhrase,statusResolutions.some(resolution => ['applied', 'refreshed', 'stacked'].includes(resolution.outcome)) ? sfCombatText(locale,"/source_3ede150861f3acbddecf4f46",'状态效果已经结算') : sfCombatText(locale,"/source_8c8b085be0d374d7c6670511",'状态没有发生变化'))
    : input.authorization.actionKind === 'escape'
      ? ((sfCombatP0)=>sfCombatText(locale,"/source_6d4f27944df4385a3559c723",`${sfCombatP0}尝试脱离战斗。`,{p0:sfCombatP0}))(`${(actorLabel)}`)
      : input.authorization.actionKind === 'item'
        ? ((p0,p1)=>sfCombatText(locale,"/source_3ccfff7f96a441fb564e5805",`${p0}${p1}。`,{p0,p1}))(actorLabel,actionPhrase)
        : ((p0,p1,p2)=>sfCombatText(locale,"/source_6c3dcd2fcd5dc2de964abbc5",`${p0}${p1}${p2}。`,{p0,p1,p2}))(actorLabel,actionPhrase,targetLabels.length ? ((sfCombatP0)=>sfCombatText(locale,"/source_3d6ff2f61a6c39fa551e39f3",`，目标是${sfCombatP0}`,{p0:sfCombatP0}))(`${(targetLabels.join(sfCombatText(locale,"/source_855440075fd36db52ef358c3",'、')))}`) : '')
  return {
    id: `text-open-world-combat-log:${input.sessionId}:${input.event.sequence}`,
    eventSequence: input.event.sequence,
    round: input.authorization.beforeRound,
    actorLabel,
    actionLabel,
    summary,
    details,
    tone: input.authorization.actorKey === 'player' ? 'player' : 'enemy',
  }
}

function statusLabel(status: 'active' | 'victory' | 'defeat' | 'escaped', locale?: LangCode): string {
  return status === 'active' ? sfCombatText(locale,"/source_3096a4b06544d9d7a2ec2864",'战斗进行中') : status === 'victory' ? sfCombatText(locale,"/source_7c4828c731a3085a7c193bf6",'战斗胜利') : status === 'defeat' ? sfCombatText(locale,"/source_1715161c2e757e05232bbd05",'战斗失败') : sfCombatText(locale,"/source_ad334257d6e578b5af02286e",'已经脱离战斗')
}

function phaseLabel(phase: TextOpenWorldCombatRuntimeStateV1['phase'], locale?: LangCode): string {
  const labels: Record<TextOpenWorldCombatRuntimeStateV1['phase'], string> = {
    started: sfCombatText(locale,"/source_e2f0e2afc3e2d4fe6056b823",'遭遇开始'), 'round-start': sfCombatText(locale,"/source_e8ffbc807924e36ccb10b774",'回合开始'), 'actor-turn': sfCombatText(locale,"/source_e08c4f09de13f0996ca28e11",'行动阶段'),
    'action-resolved': sfCombatText(locale,"/source_2fc97d3b748518929b324b85",'行动结算'), 'round-end': sfCombatText(locale,"/source_1283a150cc42b67b6188f72f",'回合结束'), terminal: sfCombatText(locale,"/source_626542d72c0ed3c10324d843",'战斗结束'),
  }
  return labels[phase]
}

function combatStatuses(input: {
  combat: TextOpenWorldModernCombatRuntimeStateV1
  combatantKey: string
  modules: TextOpenWorldParsedModulesV1
}, locale?: LangCode): TextOpenWorldPlayerCombatantV1['statuses'] {
  const progression = input.modules.progression
  if (input.combat.version !== 2 || progression.version !== 2) return []
  const ordinal = input.combat.actorTurnOrdinalByCombatantKey[input.combatantKey]
  if (!Number.isSafeInteger(ordinal) || ordinal < 0) fail(new SfProjectCopyText("/source_f4a2e3e6e8f28f7c714b8799",'战斗状态行动序号无效'))
  const instances = input.combat.statusInstancesByCombatantKey[input.combatantKey]
  if (!Array.isArray(instances)) fail(new SfProjectCopyText("/source_15c8442ff05b976e1bb53a19",'战斗状态没有覆盖战斗员'))
  return instances.map(instance => {
    const definition = progression.statuses.find(status => status.key === instance.statusKey)
      ?? fail(new SfProjectCopyText("/source_9bc82071680f36ae5f9b4449",'战斗状态定义缺失'))
    const remainingTurns = instance.expiresAfterTargetTurnOrdinal == null
      ? null
      : Math.max(0, instance.expiresAfterTargetTurnOrdinal - ordinal)
    return {
      title: definition.title,
      description: definition.description,
      polarity: definition.polarity,
      stacks: instance.stacks,
      remainingTurns,
      effectDetails: [
        ...modifierDetails(definition.modifiers, instance.stacks, locale),
        remainingTurns == null
          ? sfCombatText(locale,"/source_0c5b00e591b94ad8b7f5feaa",'持续至本场战斗结束')
          : ((sfCombatP0)=>sfCombatText(locale,"/source_0d09054356317c8972773f54",`剩余 ${sfCombatP0} 个自身行动`,{p0:sfCombatP0}))(`${(remainingTurns)}`),
      ],
    }
  })
}

/**
 * Builds a render-safe combat view from a validated Projection prefix. It does
 * not trust latest-state mirrors as history and never exposes receipt summaries,
 * condition keys, hashes, random draw data, source refs or raw internal reasons.
 */
export function projectTextOpenWorldPlayerCombatV1(input: {
  locale?: LangCode
  sessionId: number
  projection: TextOpenWorldSessionProjectionV1 | unknown
  events: readonly ProductRuntimeEvent[]
  projectedActions: readonly TextOpenWorldActionAvailabilityV1[]
  checkpoints?: readonly ProductRuntimeCheckpoint[]
}): TextOpenWorldPlayerCombatProjectionV1 | null {
  const locale = input.locale
  if (!Number.isSafeInteger(input.sessionId) || input.sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  const projection = parseTextOpenWorldSessionProjectionV1(input.projection)
  const combat = projection.state.combat
  if (!combat) return null
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const canonicalActions = createTextOpenWorldActionRegistryV1(projection.runtimePackage)
    .project(deriveTextOpenWorldContextsV1(projection).action)
  if (!equal(canonicalActions, input.projectedActions)) fail(new SfProjectCopyText("/source_7bd5f89fed84d06872c56b94",'Action投影不是当前Session的完整正式结果'))
  const terminals = terminalEvidence({ sessionId: input.sessionId, projection, modules, events: input.events })
  const encounter = modules.combat.encounters.find(candidate => candidate.key === combat.encounterKey)
    ?? fail(new SfProjectCopyText("/source_84a03ca882bc71dd502c7fae",'战斗遭遇定义缺失'))
  const life = deriveTextOpenWorldLifeProjectionV1({
    locale,
    runtimePackage: projection.runtimePackage,
    state: projection.state,
    checkpoints: input.checkpoints ? [...input.checkpoints] : [],
  })
  const modernCombat: TextOpenWorldModernCombatRuntimeStateV1 | null = 'version' in combat ? combat : null
  const modern = modernCombat != null
  const formalActions = modern && modules.actions.version >= 10
  const numericResolution = modern && modules.actions.version >= 11
    && (modules.combat.sourceVersion === 3 || modules.combat.sourceVersion === 4)
  const automaticReward = numericResolution
  const readOnly = !numericResolution
  const pending = projection.protocol.pendingCommandId != null
  const compatibilityNotice = !modern
    ? sfCombatText(locale,"/source_49d6dd39012e5baa78cdf548",'此存档使用旧版战斗状态，只能查看遭遇与结果；不会伪造生命、回合或行动记录。')
    : modules.actions.version < 10
      ? sfCombatText(locale,"/source_3d5d3235a02e455a07d41c4c",'此存档保留旧版回合状态，但没有冻结的四类战斗操作，只能查看。')
      : !numericResolution
        ? sfCombatText(locale,"/source_584d5699574a6cc65fac9d6c",'此存档没有可验证的数值结算与自动奖励证据，战斗界面以只读方式兼容。')
        : null
  const labels = modernCombat ? combatantLabels(modernCombat, modules) : new Map<string, string>()
  const playerName = modules.actors.player.identity.name
  const playerTurn = modernCombat != null && modernCombat.status === 'active'
    && modernCombat.phase === 'actor-turn' && modernCombat.activeCombatantKey === 'player'
  const waitingForSettlement = pending || modernCombat != null && modernCombat.status === 'active' && !playerTurn
  const inventoryQuantities = deriveTextOpenWorldInventoryQuantitiesV1(modules, projection.state.inventory)

  const actions = formalActions ? canonicalActions
    .filter(projected => projected.action.actorScope === 'player' && COMBAT_ACTION_CATEGORIES.has(projected.action.category))
    .map((projected): TextOpenWorldPlayerCombatActionV1 => {
      const marker = [...projected.action.costEffectKeys, ...projected.action.successEffectKeys]
        .map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey))
        .find((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> => effect?.operation === 'perform-combat-action')
        ?? fail(new SfProjectCopyText("/source_3ae55a842f1b3f5960679d5a",'战斗Action缺少正式操作标记'))
      const skill = marker.payload.skillKey
        ? modules.progression.skills.find(candidate => candidate.key === marker.payload.skillKey) ?? fail(new SfProjectCopyText("/source_159e7b27214ce1b9d8eac824",'战斗技能定义缺失'))
        : null
      const group: TextOpenWorldPlayerCombatActionGroupV1 = projected.action.category === 'combat-basic-attack'
        ? 'attack' : projected.action.category === 'combat-skill' ? 'skill' : projected.action.category === 'combat-item' ? 'item' : 'escape'
      const targetMode = marker.payload.kind === 'item' ? 'fixed-item'
        : marker.payload.kind === 'escape' ? 'none'
          : skill?.target ?? 'none'
      const cooldownRemainingTurns = skill && modernCombat
        ? Math.max(0, (modernCombat.cooldownUntilRoundBySkillKey?.[skill.key] ?? 0) - modernCombat.round)
        : 0
      const reasons = safeActionReasons({
        action: projected,
        modules,
        combat: modernCombat ?? fail(new SfProjectCopyText("/source_ee8ecb2cf0ba2001d62844aa",'正式战斗Action缺少回合状态')),
        readOnly,
        pending,
        playerTurn,
        learnedSkillKeys: projection.state.player.learnedSkillKeys,
        skillResource: projection.state.player.skillResource,
      }, locale)
      return {
        actionKey: projected.action.key,
        group,
        label: projected.action.label,
        description: projected.action.description,
        available: projected.available && reasons.length === 0,
        unavailableReasons: reasons,
        resourceCost: skill?.resourceCost ?? 0,
        cooldownTurns: skill?.cooldownTurns ?? 0,
        cooldownRemainingTurns,
        quantity: marker.payload.itemKey ? inventoryQuantities[marker.payload.itemKey] ?? 0 : null,
        effectDetails: skillMechanicDetails({ skill, actionKind: marker.payload.kind, modules }, locale),
        targetMode,
        validEnemyTargetKeys: targetMode === 'single-enemy'
          ? projected.validTargetKeys.filter(key => labels.has(key) && modernCombat?.enemies.some(enemy => enemy.combatantKey === key && !enemy.defeated))
          : [],
        fixedTargetKey: marker.payload.itemKey,
        confirmationRequired: projected.confirmationRequired,
      }
    }) : []

  const currentInstanceKey = modernCombat?.instanceKey ?? null
  const log: TextOpenWorldPlayerCombatLogEntryV1[] = []
  const baselineRewardClaimKey = combat.status === 'victory'
    && automaticReward
    && encounter.rewardContractKey
    && currentInstanceKey
    ? `claim.reward.${encounter.rewardContractKey}.${currentInstanceKey}`
    : null
  // A child branch begins with event sequence zero, so parent events are not
  // copied into its log. The rebased state still carries the canonical applied
  // claim ledger; use that ledger only to prove settlement, never to reconstruct
  // reward amounts that are no longer present in this Session's event prefix.
  const rewardSettledInBaseline = baselineRewardClaimKey != null
    && projection.state.appliedClaimKeys.includes(baselineRewardClaimKey)
  const baselineRewardContract = rewardSettledInBaseline
    ? modules.items.rewardContracts.find(candidate => candidate.key === encounter.rewardContractKey)
      ?? fail(new SfProjectCopyText("/source_1844d28b72cbfc1be22c6b5a",'已结算战斗奖励合同缺失'))
    : null
  let reward: TextOpenWorldPlayerCombatRewardV1 = {
    status: combat.status === 'victory'
      ? rewardSettledInBaseline ? 'granted'
        : automaticReward && encounter.rewardContractKey ? 'settling'
          : automaticReward ? 'none' : 'unavailable'
      : combat.status === 'active' ? 'not-applicable' : 'none',
    title: baselineRewardContract?.title ?? null,
    items: [],
    eventSequence: null,
  }
  terminals.forEach(terminal => {
    const authorization = terminal.payload.plan.authorization
    if (authorization?.kind === 'combat-action' && currentInstanceKey && authorization.instanceKey === currentInstanceKey) {
      if (authorization.encounterKey !== encounter.key || authorization.actionKey !== terminal.actionKey
        || authorization.actorKey !== terminal.actorKey || terminal.payload.outcome !== 'success') fail(new SfProjectCopyText("/source_24cb75d2a652317c7c92dbb7",'战斗行动日志证据不一致'))
      log.push(logForAction({
        sessionId: input.sessionId,
        event: terminal.event,
        payload: terminal.payload,
        authorization,
        modules,
        labels,
        playerName,
      }, locale))
      return
    }
    if (authorization?.kind === 'combat-transition' && currentInstanceKey && authorization.instanceKey === currentInstanceKey
      && authorization.intent.startsWith('finish-')) {
      const tone = authorization.afterStatus === 'victory' ? 'success' : authorization.afterStatus === 'defeat' ? 'danger' : 'neutral'
      log.push({
        id: `text-open-world-combat-log:${input.sessionId}:${terminal.event.sequence}`,
        eventSequence: terminal.event.sequence,
        round: authorization.afterRound,
        actorLabel: sfCombatText(locale,"/source_424b80e4db01c117d0fae6ed",'系统'),
        actionLabel: statusLabel(authorization.afterStatus, locale),
        summary: statusLabel(authorization.afterStatus, locale),
        details: [],
        tone,
      })
      return
    }
    if (authorization?.kind === 'reward' && currentInstanceKey && authorization.sourceInstanceKey === currentInstanceKey) {
      if (authorization.rewardKey !== encounter.rewardContractKey || terminal.payload.outcome !== 'success') fail(new SfProjectCopyText("/source_e89420014326b067c10549cb",'战斗奖励日志证据不一致'))
      const contract = modules.items.rewardContracts.find(candidate => candidate.key === authorization.rewardKey)
        ?? fail(new SfProjectCopyText("/source_d44dd504eb56dd0ce34a7913",'战斗奖励合同缺失'))
      const items = rewardItems(terminal.payload, modules, locale)
      reward = { status: 'granted', title: contract.title, items, eventSequence: terminal.event.sequence }
      log.push({
        id: `text-open-world-combat-log:${input.sessionId}:${terminal.event.sequence}`,
        eventSequence: terminal.event.sequence,
        round: modernCombat?.round ?? null,
        actorLabel: sfCombatText(locale,"/source_424b80e4db01c117d0fae6ed",'系统'),
        actionLabel: sfCombatText(locale,"/source_90b4a34a35fb1db4efd80e22",'战斗奖励'),
        summary: sfCombatText(locale,"/source_56ebb4d6f7f34ce5bfec7fa3",'战斗奖励已按正式记录结算。'),
        details: items.map(item => item.label),
        tone: 'reward',
      })
    }
  })

  const respawnActions = canonicalActions.filter(action => action.action.category === 'respawn').flatMap(action => {
    const effect = action.action.successEffectKeys.map(effectKey => modules.actions.effects.find(candidate => candidate.key === effectKey))
      .find((candidate): candidate is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'respawn' }> => candidate?.operation === 'respawn')
    if (!effect) return []
    const point = life.respawnPoints.find(candidate => candidate.fastTravelPointKey === effect.payload.fastTravelPointKey)
    if (!point && action.available) fail(new SfProjectCopyText("/source_394cf971c8591fd22d667483",'可用复活Action没有已解锁安全点'))
    return [{
      actionKey: action.action.key,
      title: point ? ((sfCombatP0)=>sfCombatText(locale,"/source_f75a2da89a929c00058d71c4",`在${sfCombatP0}恢复`,{p0:sfCombatP0}))(`${(point.title)}`) : action.action.label,
      available: action.available && point != null,
      unavailableReasons: action.available && point ? [] : [sfCombatText(locale,"/source_984934756ea1dec278564a1f",'该安全复活点尚未解锁。')],
    }]
  })
  const actorLabel = modernCombat?.activeCombatantKey
    ? modernCombat.activeCombatantKey === 'player' ? playerName : labels.get(modernCombat.activeCombatantKey) ?? null
    : null
  const mode: TextOpenWorldPlayerCombatModeV1 = readOnly ? 'legacy'
    : pending || combat.status === 'active' && !playerTurn ? 'settling'
      : combat.status
  const result = combat.status === 'active' ? { status: 'none' as const, title: null, text: null }
    : combat.status === 'victory'
      ? { status: 'victory' as const, title: sfCombatText(locale,"/source_7c4828c731a3085a7c193bf6",'战斗胜利'), text: encounter.victoryText }
      : combat.status === 'defeat'
        ? { status: 'defeat' as const, title: sfCombatText(locale,"/source_1715161c2e757e05232bbd05",'战斗失败'), text: encounter.defeatText }
        : { status: 'escaped' as const, title: sfCombatText(locale,"/source_ad334257d6e578b5af02286e",'已经脱离战斗'), text: sfCombatText(locale,"/source_b1bd4571c2808a5bf6281a61",'你已经退出这场遭遇，世界状态与既有消耗仍然保留。') }
  const battlePlayerStatuses = modernCombat ? combatStatuses({ combat: modernCombat, combatantKey: 'player', modules }, locale) : []
  const battlePlayerStatusKeys = modernCombat?.version === 2
    ? new Set((modernCombat.statusInstancesByCombatantKey.player ?? []).map(instance => instance.statusKey))
    : new Set<string>()

  return {
    schema: 'storyforge.text-open-world.player-combat-projection',
    version: 1,
    operationIdentity: {
      sessionId: input.sessionId,
      combatInstanceKey: currentInstanceKey,
      expectedBaseSequence: projection.lastEventSequence,
    },
    mode,
    compatibility: {
      readOnly,
      turnState: modern,
      formalActions,
      numericResolution,
      automaticReward,
      notice: compatibilityNotice,
    },
    encounter: {
      title: encounter.title,
      description: encounter.description,
      openingText: encounter.openingText,
      recommendedLevel: encounter.recommendedLevel,
      intensityLabel: encounter.intensity === 'boss' ? sfCombatText(locale,"/source_9e12f4d80feec754721caca9",'首领战') : encounter.intensity === 'dangerous' ? sfCombatText(locale,"/source_41521294eaa11cb154579a21",'危险遭遇') : sfCombatText(locale,"/source_d95c19483c9bf899e264cd83",'普通遭遇'),
    },
    phase: {
      statusLabel: statusLabel(combat.status, locale),
      phaseLabel: modernCombat ? phaseLabel(modernCombat.phase, locale) : sfCombatText(locale,"/source_4246a4a7b9d9babc244938ce",'旧版战斗记录'),
      round: modernCombat?.round ?? null,
      actorLabel,
      playerTurn,
      waitingForSettlement,
    },
    player: {
      combatantKey: 'player',
      label: playerName,
      description: null,
      level: projection.state.player.level,
      currentHealth: projection.state.player.health,
      maximumHealth: projection.state.player.maximumHealth,
      healthRatio: projection.state.player.maximumHealth > 0 ? projection.state.player.health / projection.state.player.maximumHealth : 0,
      defeated: projection.state.player.health === 0,
      activeActor: modernCombat?.activeCombatantKey === 'player',
      skillResource: projection.state.player.skillResource,
      maximumSkillResource: projection.state.player.maximumSkillResource,
      statuses: [
        ...battlePlayerStatuses,
        ...projection.state.player.statusKeys.filter(statusKey => !battlePlayerStatusKeys.has(statusKey)).map(statusKey => {
          const status = modules.progression.statuses.find(candidate => candidate.key === statusKey) ?? fail(new SfProjectCopyText("/source_e9b729f692abf8b78354924b",'玩家状态定义缺失'))
          return {
            title: status.title,
            description: status.description,
            polarity: status.polarity,
            stacks: null,
            remainingTurns: null,
            effectDetails: [],
          }
        }),
      ],
    },
    enemies: modernCombat ? modernCombat.enemies.map(enemy => {
      const definition = modules.combat.enemies.find(candidate => candidate.key === enemy.enemyKey) ?? fail(new SfProjectCopyText("/source_4917c2d96638373e5f6f8113",'敌人定义缺失'))
      return {
        combatantKey: enemy.combatantKey,
        label: labels.get(enemy.combatantKey) ?? fail(new SfProjectCopyText("/source_1ea805259c78c200798780da",'敌人显示名缺失')),
        description: definition.description,
        level: definition.level,
        currentHealth: enemy.currentHealth,
        maximumHealth: enemy.maximumHealth,
        healthRatio: enemy.maximumHealth > 0 ? enemy.currentHealth / enemy.maximumHealth : 0,
        defeated: enemy.defeated,
        activeActor: modernCombat.activeCombatantKey === enemy.combatantKey,
        statuses: combatStatuses({ combat: modernCombat, combatantKey: enemy.combatantKey, modules }, locale),
      }
    }) : [],
    actions,
    log: log.slice(-MAXIMUM_LOG_ENTRIES),
    result,
    reward,
    recovery: {
      retryAvailable: combat.status === 'defeat' && life.combatRetryCheckpointIds.length > 0,
      retryUnavailableReason: combat.status !== 'defeat' ? null
        : life.combatRetryCheckpointIds.length ? null : sfCombatText(locale,"/source_a50ebec90c858a404cd928bb",'没有通过校验的战前重试点；仍可读档或在已解锁安全点恢复。'),
      respawnActions: combat.status === 'defeat' ? respawnActions : [],
    },
  }
}
