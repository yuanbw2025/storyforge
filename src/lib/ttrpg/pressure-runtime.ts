import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { evaluateTtrpgPredicateV1 } from './predicate'
import type { TtrpgPredicateEvaluationContextV1 } from './predicate'
import { clock as parseClock, front as parseFront } from './open-content-situations'
import type {
  TtrpgOpenCampaignClockV1,
  TtrpgOpenCampaignFrontV1,
  TtrpgPredicateV1,
} from './open-contract'
import {
  advanceTtrpgWorldTimeV1,
  canAdvanceTtrpgWorldTurnV1,
} from './world-time'
import type {
  TtrpgWorldTimeAdvanceReason,
  TtrpgWorldTimeV1,
} from './world-time'

const CLOCK_TRIGGER_SOURCES = [
  'author-trigger',
  'auto-failed-check',
  'auto-idle',
  'auto-oracle-no',
  'auto-stage-close',
  'escalation',
  'situation-outcome',
] as const

const PRESSURE_SIGNAL_KEYS = ['actionKey', 'failedCheck', 'oracleNo', 'stageClosed'] as const
const AUTO_TRIGGER_KEYS = {
  failedCheck: 'auto-failed-check',
  idle: 'auto-idle',
  oracleNo: 'auto-oracle-no',
  stageClose: 'auto-stage-close',
} as const

export const TTRPG_PRESSURE_CLOCK_TRIGGER_SOURCES = CLOCK_TRIGGER_SOURCES
export type TtrpgPressureClockTriggerSourceV1 = typeof CLOCK_TRIGGER_SOURCES[number]

export interface TtrpgPressureClockStateV1 {
  value: number
  lastAdvancedSequence: number
  lastAdvancedWorldTurn: number
}

export interface TtrpgPressureFrontStateV1 {
  currentStageKey: string | null
  telegraphWorldTurns: Readonly<Record<string, number>>
  defeated: boolean
}

export interface TtrpgPressureStateV1 {
  clocks: Readonly<Record<string, TtrpgPressureClockStateV1>>
  fronts: Readonly<Record<string, TtrpgPressureFrontStateV1>>
}

export interface TtrpgPressureClockTickV1 {
  clockKey: string
  delta: number
  triggerSource: TtrpgPressureClockTriggerSourceV1
  triggerKey: string
  valueBefore: number
  valueAfter: number
  atWorldTurn: number
}

export interface TtrpgPressureWorldTurnSignalV1 {
  actionKey?: string | null
  failedCheck?: boolean
  oracleNo?: boolean
  stageClosed?: boolean
}

export interface TtrpgPressureClockAutoAdvanceInputV1 {
  clock: TtrpgOpenCampaignClockV1
  clockState: TtrpgPressureClockStateV1
  worldTime: TtrpgWorldTimeV1
  signal?: TtrpgPressureWorldTurnSignalV1
  predicateContext?: TtrpgPredicateEvaluationContextV1
}

export interface TtrpgPressureWorldTurnInputV1 {
  worldTime: TtrpgWorldTimeV1
  reason: unknown
  byEventSequence: number
  clocks: readonly TtrpgOpenCampaignClockV1[]
  clockStates: Readonly<Record<string, TtrpgPressureClockStateV1>>
  signal?: TtrpgPressureWorldTurnSignalV1
  predicateContext?: TtrpgPredicateEvaluationContextV1
}

export interface TtrpgPressureWorldTurnEvaluationV1 {
  worldTime: TtrpgWorldTimeV1
  ticks: readonly TtrpgPressureClockTickV1[]
}

export interface TtrpgPressureFrontTelegraphInputV1 {
  front: TtrpgOpenCampaignFrontV1
  frontState: TtrpgPressureFrontStateV1
  telegraphKey: string
  audience: unknown
  worldTime: TtrpgWorldTimeV1
}

export interface TtrpgPressureFrontTelegraphV1 {
  frontKey: string
  telegraphKey: string
  audience: 'party' | 'public'
  telegraphWorldTurn: number
}

export interface TtrpgPressureFrontAdvanceInputV1 {
  front: TtrpgOpenCampaignFrontV1
  frontState: TtrpgPressureFrontStateV1
  clockStates: Readonly<Record<string, TtrpgPressureClockStateV1>>
  stageKey: string
  worldTime: TtrpgWorldTimeV1
}

export interface TtrpgPressureTelegraphEvidenceV1 {
  telegraphKey: string
  telegraphWorldTurn: number
  minLeadWorldTurns: number
}

export interface TtrpgPressureFrontAdvanceV1 {
  frontKey: string
  stageKey: string
  effectPlanRef: string | null
  telegraphEvidence: readonly TtrpgPressureTelegraphEvidenceV1[]
}

export interface TtrpgPressureFrontDefeatInputV1 {
  front: TtrpgOpenCampaignFrontV1
  frontState: TtrpgPressureFrontStateV1
  predicateContext: TtrpgPredicateEvaluationContextV1
}

export interface TtrpgPressureFrontDefeatV1 {
  frontKey: string
  satisfiedPredicates: readonly TtrpgPredicateV1[]
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_7c20b26f062c5a47163cb1d8", `[ttrpg-pressure] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum || Number(value) > maximum) {
    return fail(((sfDetailP0,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_dfcacd7e6d2c5e12fe9c1014",`${sfDetailP0}必须是${sfDetailP1}..${sfDetailP2}的安全整数`,{p0:sfDetailP0,p1:sfDetailP1,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(minimum),sfCopyParameter(maximum)))
  }
  return Number(value)
}

function text(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string' || value.length === 0) return fail(((sfDetailP02)=>new SfProjectCopyText("/source_d506cc3951827c3dcaea4465",`${sfDetailP02}必须是非空字符串`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value
}

function assertBoolean(value: unknown, label: string | SfProjectCopyFragment): boolean {
  if (typeof value !== 'boolean') return fail(((sfDetailP03)=>new SfProjectCopyText("/source_e09ce235f12089088468493c",`${sfDetailP03}必须是boolean`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

function assertClockState(
  clock: TtrpgOpenCampaignClockV1,
  state: TtrpgPressureClockStateV1,
  label = `clocks.${clock.clockKey}`,
): void {
  integer(state.value, sfCopyPath(["",".value"],[sfCopyParameter(label)]), 0, clock.maximum)
  integer(state.lastAdvancedSequence, sfCopyPath(["",".lastAdvancedSequence"],[sfCopyParameter(label)]), -1)
  integer(state.lastAdvancedWorldTurn, sfCopyPath(["",".lastAdvancedWorldTurn"],[sfCopyParameter(label)]), 0)
}

function assertFrontState(
  front: TtrpgOpenCampaignFrontV1,
  state: TtrpgPressureFrontStateV1,
  label = `fronts.${front.frontKey}`,
): void {
  if (state.currentStageKey !== null && !front.escalationStages.some(stage => stage.stageKey === state.currentStageKey)) {
    fail(((sfDetailP04)=>new SfProjectCopyText("/source_4bea4b0239686e8f641455f7",`${sfDetailP04}.currentStageKey引用未知stage`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  }
  for (const [telegraphKey, worldTurn] of Object.entries(state.telegraphWorldTurns)) {
    if (!front.telegraph.some(telegraph => telegraph.telegraphKey === telegraphKey)) {
      fail(((sfDetailP05)=>new SfProjectCopyText("/source_44133e6d5945e58b26190df0",`${sfDetailP05}.telegraphWorldTurns引用未知telegraph`,{p0:sfDetailP05}))(sfCopyParameter(label)))
    }
    integer(worldTurn, `${label}.telegraphWorldTurns.${telegraphKey}`, 0)
  }
  assertBoolean(state.defeated, sfCopyPath(["",".defeated"],[sfCopyParameter(label)]))
}

function assertSignal(signal: TtrpgPressureWorldTurnSignalV1 | undefined): Required<TtrpgPressureWorldTurnSignalV1> {
  const value = signal ?? {}
  for (const key of Object.keys(value)) {
    if (!(PRESSURE_SIGNAL_KEYS as readonly string[]).includes(key)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_788cc204e86a687468ab0ad2",`signal字段不在闭集:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(key)))
  }
  if (value.actionKey !== undefined && value.actionKey !== null) text(value.actionKey, 'signal.actionKey')
  return {
    actionKey: value.actionKey ?? null,
    failedCheck: value.failedCheck === undefined ? false : assertBoolean(value.failedCheck, 'signal.failedCheck'),
    oracleNo: value.oracleNo === undefined ? false : assertBoolean(value.oracleNo, 'signal.oracleNo'),
    stageClosed: value.stageClosed === undefined ? false : assertBoolean(value.stageClosed, 'signal.stageClosed'),
  }
}

function checkedClock(value: TtrpgOpenCampaignClockV1): TtrpgOpenCampaignClockV1 {
  return parseClock(value, 'pressure.clock')
}

function checkedFront(value: TtrpgOpenCampaignFrontV1): TtrpgOpenCampaignFrontV1 {
  return parseFront(value, 'pressure.front')
}

function clockStateEntries(
  clocks: readonly TtrpgOpenCampaignClockV1[],
  states: Readonly<Record<string, TtrpgPressureClockStateV1>>,
): Array<[TtrpgOpenCampaignClockV1, TtrpgPressureClockStateV1]> {
  const definitions = clocks.map(checkedClock)
  const keys = new Set<string>()
  for (const clock of definitions) {
    if (keys.has(clock.clockKey)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_afcdbf106169c07c0c37707f",`clockKey重复:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(clock.clockKey)))
    keys.add(clock.clockKey)
    const state = states[clock.clockKey]
    if (!state) fail(((sfDetailP08)=>new SfProjectCopyText("/source_edc3b72044eb6865e010190e",`缺少clock运行状态:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(clock.clockKey)))
    assertClockState(clock, state)
  }
  for (const key of Object.keys(states)) {
    if (!keys.has(key)) fail(((sfDetailP09)=>new SfProjectCopyText("/source_a6ad7f4ee2a92114ca75752e",`clock运行状态引用未知clock:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(key)))
  }
  return definitions.map(clock => [clock, states[clock.clockKey]])
}

function nextClockTick(
  clock: TtrpgOpenCampaignClockV1,
  state: TtrpgPressureClockStateV1,
  amount: number,
  triggerSource: TtrpgPressureClockTriggerSourceV1,
  triggerKey: string,
  worldTurn: number,
): TtrpgPressureClockTickV1 | null {
  integer(amount, 'delta', 1, clock.maximum)
  if (state.value >= clock.maximum) return null
  const delta = Math.min(clock.maximum - state.value, amount)
  if (delta <= 0) return null
  return {
    clockKey: clock.clockKey,
    delta,
    triggerSource,
    triggerKey: text(triggerKey, 'triggerKey'),
    valueBefore: state.value,
    valueAfter: state.value + delta,
    atWorldTurn: integer(worldTurn, 'atWorldTurn', 0),
  }
}

function conditionMatches(
  trigger: TtrpgOpenCampaignClockV1['advanceTriggers'][number],
  signal: Required<TtrpgPressureWorldTurnSignalV1>,
  context: TtrpgPredicateEvaluationContextV1 | undefined,
): boolean {
  if (trigger.actionKey !== null && trigger.actionKey !== signal.actionKey) return false
  if (trigger.condition !== null) {
    if (!context) fail(((sfDetailP010)=>new SfProjectCopyText("/source_e012158cdf8580b1e8ef8366",`trigger.condition需要predicateContext:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(trigger.triggerKey)))
    if (!evaluateTtrpgPredicateV1(trigger.condition, context)) return false
  }
  return true
}

function autoTicksForClock(
  input: TtrpgPressureClockAutoAdvanceInputV1,
): readonly TtrpgPressureClockTickV1[] {
  const clock = checkedClock(input.clock)
  assertClockState(clock, input.clockState)
  if (!canAdvanceTtrpgWorldTurnV1(input.worldTime.lastAdvanceReason)) {
    return fail(((sfDetailP011)=>new SfProjectCopyText("/source_6e4ab68034d8dcb4c7b253ba",`autoAdvance必须绑定已推进的worldTurn:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(String(input.worldTime.lastAdvanceReason))))
  }
  const signal = assertSignal(input.signal)
  const ticks: TtrpgPressureClockTickV1[] = []
  let value = input.clockState.value
  const idleWorldTurns = input.worldTime.worldTurn - input.clockState.lastAdvancedWorldTurn
  if (idleWorldTurns < 0) fail(new SfProjectCopyText("/source_b14c8db5a31b6290dd7a8f9e",'worldTurn不能早于lastAdvancedWorldTurn'))

  const candidates: Array<{
    amount: number
    triggerSource: TtrpgPressureClockTriggerSourceV1
    triggerKey: string
  }> = []
  for (const trigger of clock.advanceTriggers) {
    if (conditionMatches(trigger, signal, input.predicateContext)) {
      candidates.push({ amount: trigger.amount, triggerSource: 'author-trigger', triggerKey: trigger.triggerKey })
    }
  }
  if (signal.failedCheck && clock.autoAdvance.onFailedCheck > 0) {
    candidates.push({ amount: clock.autoAdvance.onFailedCheck, triggerSource: 'auto-failed-check', triggerKey: AUTO_TRIGGER_KEYS.failedCheck })
  }
  if (clock.autoAdvance.onIdleWorldTurns > 0 && idleWorldTurns >= clock.autoAdvance.onIdleWorldTurns) {
    candidates.push({ amount: 1, triggerSource: 'auto-idle', triggerKey: AUTO_TRIGGER_KEYS.idle })
  }
  if (signal.oracleNo && clock.autoAdvance.onOracleNo > 0) {
    candidates.push({ amount: clock.autoAdvance.onOracleNo, triggerSource: 'auto-oracle-no', triggerKey: AUTO_TRIGGER_KEYS.oracleNo })
  }
  if ((signal.stageClosed || input.worldTime.lastAdvanceReason === 'stage-close') && clock.autoAdvance.onStageClose > 0) {
    candidates.push({ amount: clock.autoAdvance.onStageClose, triggerSource: 'auto-stage-close', triggerKey: AUTO_TRIGGER_KEYS.stageClose })
  }

  for (const candidate of candidates) {
    const tick = nextClockTick(
      clock,
      { ...input.clockState, value },
      candidate.amount,
      candidate.triggerSource,
      candidate.triggerKey,
      input.worldTime.worldTurn,
    )
    if (tick) {
      ticks.push(tick)
      value = tick.valueAfter
    }
  }
  return ticks
}

export function parseTtrpgPressureClockV1(value: unknown): TtrpgOpenCampaignClockV1 {
  return parseClock(value, 'pressure.clock')
}

export function parseTtrpgPressureFrontV1(value: unknown): TtrpgOpenCampaignFrontV1 {
  return parseFront(value, 'pressure.front')
}

export function createTtrpgPressureStateV1(
  clocks: readonly TtrpgOpenCampaignClockV1[],
  fronts: readonly TtrpgOpenCampaignFrontV1[],
): TtrpgPressureStateV1 {
  const clockStates: Record<string, TtrpgPressureClockStateV1> = {}
  for (const rawClock of clocks) {
    const clock = checkedClock(rawClock)
    if (clockStates[clock.clockKey]) fail(((sfDetailP012)=>new SfProjectCopyText("/source_afcdbf106169c07c0c37707f",`clockKey重复:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(clock.clockKey)))
    clockStates[clock.clockKey] = {
      value: clock.initialValue,
      lastAdvancedSequence: -1,
      lastAdvancedWorldTurn: 0,
    }
  }

  const frontStates: Record<string, TtrpgPressureFrontStateV1> = {}
  for (const rawFront of fronts) {
    const front = checkedFront(rawFront)
    if (frontStates[front.frontKey]) fail(((sfDetailP013)=>new SfProjectCopyText("/source_68d902ac52bd33dcd635a40d",`frontKey重复:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(front.frontKey)))
    frontStates[front.frontKey] = {
      currentStageKey: null,
      telegraphWorldTurns: {},
      defeated: false,
    }
  }
  return { clocks: clockStates, fronts: frontStates }
}

export function evaluateTtrpgClockAutoAdvanceV1(
  input: TtrpgPressureClockAutoAdvanceInputV1,
): readonly TtrpgPressureClockTickV1[] {
  return autoTicksForClock(input)
}

export function evaluateTtrpgPressureOnWorldTurnV1(
  input: TtrpgPressureWorldTurnInputV1,
): TtrpgPressureWorldTurnEvaluationV1 {
  const worldTime = advanceTtrpgWorldTimeV1({
    worldTime: input.worldTime,
    reason: input.reason,
    byEventSequence: input.byEventSequence,
  })
  const entries = clockStateEntries(input.clocks, input.clockStates)
  const signal = assertSignal(input.signal)
  const predicateContext = input.predicateContext
    ? {
        ...input.predicateContext,
        worldTurn: worldTime.worldTurn,
        pressure: {
          ...input.predicateContext.pressure,
          clocks: Object.fromEntries(entries.map(([clock, state]) => [clock.clockKey, { value: state.value }])),
        },
      }
    : undefined
  const ticks = entries.flatMap(([clock, clockState]) => autoTicksForClock({
    clock,
    clockState,
    worldTime,
    signal,
    predicateContext,
  }))
  return { worldTime, ticks }
}

export function evaluateTtrpgFrontTelegraphV1(
  input: TtrpgPressureFrontTelegraphInputV1,
): TtrpgPressureFrontTelegraphV1 {
  const front = checkedFront(input.front)
  assertFrontState(front, input.frontState)
  const telegraph = front.telegraph.find(candidate => candidate.telegraphKey === input.telegraphKey)
  if (!telegraph) fail(((sfDetailP014)=>new SfProjectCopyText("/source_78501857508faf7c9a9bdaaa",`telegraphKey不在front:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(input.telegraphKey)))
  if (telegraph.audience !== 'party' && telegraph.audience !== 'public') {
    fail(((sfDetailP015)=>new SfProjectCopyText("/source_727c5a3cc06d0fb9cc439197",`telegraph audience必须为party/public:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(input.telegraphKey)))
  }
  if (input.audience !== telegraph.audience) fail(((sfDetailP016)=>new SfProjectCopyText("/source_e325962cc869874b5e7e0fa6",`telegraph audience与冻结字段不一致:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(input.telegraphKey)))
  return {
    frontKey: front.frontKey,
    telegraphKey: telegraph.telegraphKey,
    audience: telegraph.audience,
    telegraphWorldTurn: integer(input.worldTime.worldTurn, 'telegraphWorldTurn', 0),
  }
}

function predicateContextWithFront(
  context: TtrpgPredicateEvaluationContextV1,
  front: TtrpgOpenCampaignFrontV1,
  state: TtrpgPressureFrontStateV1,
): TtrpgPredicateEvaluationContextV1 {
  return {
    ...context,
    pressure: {
      ...context.pressure,
      fronts: {
        ...context.pressure.fronts,
        [front.frontKey]: {
          currentStageKey: state.currentStageKey,
          escalationStages: front.escalationStages.map(stage => ({ stageKey: stage.stageKey })),
        },
      },
    },
  }
}

export function evaluateTtrpgFrontAdvanceV1(
  input: TtrpgPressureFrontAdvanceInputV1,
): TtrpgPressureFrontAdvanceV1 {
  const front = checkedFront(input.front)
  assertFrontState(front, input.frontState)
  if (input.frontState.defeated) fail(((sfDetailP017)=>new SfProjectCopyText("/source_0d287a48a89345e3766ea11b",`front已经defeated:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(front.frontKey)))
  const currentIndex = input.frontState.currentStageKey === null
    ? -1
    : front.escalationStages.findIndex(stage => stage.stageKey === input.frontState.currentStageKey)
  if (currentIndex < -1) fail(((sfDetailP018)=>new SfProjectCopyText("/source_1ca331eea4102765d5c561d1",`currentStageKey无效:${sfDetailP018}`,{p0:sfDetailP018}))(sfCopyParameter(String(input.frontState.currentStageKey))))
  const stageIndex = front.escalationStages.findIndex(stage => stage.stageKey === input.stageKey)
  if (stageIndex < 0) fail(((sfDetailP019)=>new SfProjectCopyText("/source_fec9b115a3b10fe81166acae",`stageKey不在front:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(input.stageKey)))
  if (stageIndex !== currentIndex + 1) fail(((sfDetailP020)=>new SfProjectCopyText("/source_db1919293fb72a4a4e76253e",`front stage必须按严格顺序推进:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(input.stageKey)))
  const stage = front.escalationStages[stageIndex]
  const clockState = input.clockStates[stage.clockKey]
  if (!clockState) fail(((sfDetailP021)=>new SfProjectCopyText("/source_69cd97f4bf35b9a821e4186c",`缺少stage clock运行状态:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(stage.clockKey)))
  integer(clockState.value, `clocks.${stage.clockKey}.value`, 0)
  if (clockState.value < stage.atClockValue) fail(((sfDetailP022)=>new SfProjectCopyText("/source_1db392703e1edf563ad00f9e",`clock未达到stage阈值:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(stage.stageKey)))
  const currentWorldTurn = integer(input.worldTime.worldTurn, 'currentWorldTurn', 0)
  const telegraphEvidence = front.telegraph
    .filter(telegraph => telegraph.beforeStageKey === stage.stageKey)
    .filter(telegraph => {
      if (telegraph.audience !== 'party' && telegraph.audience !== 'public') {
        fail(((sfDetailP023)=>new SfProjectCopyText("/source_727c5a3cc06d0fb9cc439197",`telegraph audience必须为party/public:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(telegraph.telegraphKey)))
      }
      const telegraphWorldTurn = input.frontState.telegraphWorldTurns[telegraph.telegraphKey]
      if (telegraphWorldTurn === undefined) return false
      integer(telegraphWorldTurn, `telegraphWorldTurns.${telegraph.telegraphKey}`, 0)
      return currentWorldTurn - telegraphWorldTurn >= telegraph.minLeadWorldTurns
    })
    .map(telegraph => ({
      telegraphKey: telegraph.telegraphKey,
      telegraphWorldTurn: input.frontState.telegraphWorldTurns[telegraph.telegraphKey],
      minLeadWorldTurns: telegraph.minLeadWorldTurns,
    }))
  if (telegraphEvidence.length === 0) fail(((sfDetailP024)=>new SfProjectCopyText("/source_933c81c443918ee5361a08b4",`front升级缺少满足提前轮次的征兆:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(stage.stageKey)))
  return {
    frontKey: front.frontKey,
    stageKey: stage.stageKey,
    effectPlanRef: stage.effectPlanRef,
    telegraphEvidence,
  }
}

export function evaluateTtrpgFrontDefeatV1(
  input: TtrpgPressureFrontDefeatInputV1,
): TtrpgPressureFrontDefeatV1 {
  const front = checkedFront(input.front)
  assertFrontState(front, input.frontState)
  if (input.frontState.defeated) fail(((sfDetailP025)=>new SfProjectCopyText("/source_0d287a48a89345e3766ea11b",`front已经defeated:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(front.frontKey)))
  const context = predicateContextWithFront(input.predicateContext, front, input.frontState)
  const results = front.defeatPredicates.map(predicate => evaluateTtrpgPredicateV1(predicate, context))
  if (!results.every(Boolean)) fail(((sfDetailP026)=>new SfProjectCopyText("/source_f0421e5b3bff3edd61af8099",`defeatPredicates未全部满足:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(front.frontKey)))
  return {
    frontKey: front.frontKey,
    satisfiedPredicates: front.defeatPredicates,
  }
}

export type { TtrpgWorldTimeAdvanceReason }
