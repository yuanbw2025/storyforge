import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
const WORLD_TIME_REASONS = [
  'game-action',
  'ai-companion-action',
  'idle-tick',
  'front-escalation',
  'situation-maintenance',
  'stage-close',
] as const

export const TTRPG_WORLD_TIME_REASONS = WORLD_TIME_REASONS
export type TtrpgWorldTimeAdvanceReason = typeof WORLD_TIME_REASONS[number]

export interface TtrpgWorldTimeV1 {
  worldTurn: number
  lastAdvancedByEventSequence: number
  lastAdvanceReason: TtrpgWorldTimeAdvanceReason | null
}

export interface TtrpgWorldTimeAdvanceInputV1 {
  worldTime: TtrpgWorldTimeV1
  reason: unknown
  byEventSequence: number
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_7acab67ae0dfe98740de1200", `[ttrpg-world-time] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return fail(((sfDetailP02)=>new SfProjectCopyText("/source_a87e3b38e2f0ba26c8168f28",`${sfDetailP02}必须是 JSON 对象`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, fields: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...fields].sort()
  if (actual.length !== expected.length || actual.some((field, index) => field !== expected[index])) {
    fail(((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_8525acdc7fe0ddd6ec4dbae5",`${sfDetailP03}字段不符合合同:${sfDetailP1}`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(actual.join(','))))
  }
}

function integer(value: unknown, label: string | SfProjectCopyFragment, minimum: number): number {
  if (!Number.isSafeInteger(value) || Number(value) < minimum) return fail(((sfDetailP04)=>new SfProjectCopyText("/source_391589d0eeeac9d5617f7594",`${sfDetailP04}必须是安全整数`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}

function parseWorldTime(value: unknown): TtrpgWorldTimeV1 {
  const row = record(value, 'worldTime')
  exact(row, ['worldTurn', 'lastAdvancedByEventSequence', 'lastAdvanceReason'], 'worldTime')
  const worldTurn = integer(row.worldTurn, 'worldTime.worldTurn', 0)
  const lastAdvancedByEventSequence = integer(row.lastAdvancedByEventSequence, 'worldTime.lastAdvancedByEventSequence', -1)
  const lastAdvanceReason = row.lastAdvanceReason
  if (lastAdvanceReason !== null && !canAdvanceTtrpgWorldTurnV1(lastAdvanceReason)) {
    return fail(new SfProjectCopyText("/source_cef902b55db5a4be9c55f4f6",'worldTime.lastAdvanceReason不在白名单'))
  }
  return { worldTurn, lastAdvancedByEventSequence, lastAdvanceReason }
}

export function canAdvanceTtrpgWorldTurnV1(reason: unknown): reason is TtrpgWorldTimeAdvanceReason {
  return typeof reason === 'string' && WORLD_TIME_REASONS.includes(reason as TtrpgWorldTimeAdvanceReason)
}

export function createTtrpgWorldTimeV1(): TtrpgWorldTimeV1 {
  return { worldTurn: 0, lastAdvancedByEventSequence: -1, lastAdvanceReason: null }
}

export function advanceTtrpgWorldTimeV1(input: TtrpgWorldTimeAdvanceInputV1): TtrpgWorldTimeV1
export function advanceTtrpgWorldTimeV1(
  worldTime: TtrpgWorldTimeV1,
  reason: unknown,
  byEventSequence: number,
): TtrpgWorldTimeV1
export function advanceTtrpgWorldTimeV1(
  worldTime: TtrpgWorldTimeV1,
  byEventSequence: number,
  reason: unknown,
): TtrpgWorldTimeV1
export function advanceTtrpgWorldTimeV1(
  inputOrWorldTime: TtrpgWorldTimeAdvanceInputV1 | TtrpgWorldTimeV1,
  reasonOrSequence?: unknown,
  sequenceOrReason?: unknown,
): TtrpgWorldTimeV1 {
  let worldTime: unknown
  let reason: unknown
  let byEventSequence: unknown
  if (reasonOrSequence === undefined && sequenceOrReason === undefined) {
    const input = record(inputOrWorldTime, 'advanceTtrpgWorldTimeV1')
    exact(input, ['worldTime', 'reason', 'byEventSequence'], 'advanceTtrpgWorldTimeV1')
    worldTime = input.worldTime
    reason = input.reason
    byEventSequence = input.byEventSequence
  } else if (typeof reasonOrSequence === 'number') {
    worldTime = inputOrWorldTime
    byEventSequence = reasonOrSequence
    reason = sequenceOrReason
  } else {
    worldTime = inputOrWorldTime
    reason = reasonOrSequence
    byEventSequence = sequenceOrReason
  }

  const current = parseWorldTime(worldTime)
  if (!canAdvanceTtrpgWorldTurnV1(reason)) {
    fail(((sfDetailP05)=>new SfProjectCopyText("/source_746efc13f54fb5630b75c358",`reason不允许推进worldTurn:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(String(reason))))
  }
  const sequence = integer(byEventSequence, 'byEventSequence', 0)
  if (sequence <= current.lastAdvancedByEventSequence) {
    fail(((sfDetailP06)=>new SfProjectCopyText("/source_974a8ed6b3aba7fe0d0cca2a",`byEventSequence必须严格递增:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(sequence)))
  }
  return {
    worldTurn: current.worldTurn + 1,
    lastAdvancedByEventSequence: sequence,
    lastAdvanceReason: reason,
  }
}
