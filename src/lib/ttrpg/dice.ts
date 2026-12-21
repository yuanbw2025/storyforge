import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value.js"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value.js"
import type { TtrpgDiceExpressionV2, TtrpgDiceRollTraceV2 } from '../types/ttrpg-product.js'

export const TTRPG_DIE_SIDES_MIN_V2 = 2
export const TTRPG_DIE_SIDES_MAX_V2 = 100
export const TTRPG_DICE_COUNT_MAX_V2 = 100
export const TTRPG_DICE_MODIFIER_ABS_MAX_V2 = 10_000

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_d91feb01faa48f002072048f", `[ttrpg-dice] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

export function assertTtrpgDieSidesV2(value: unknown, label?: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < TTRPG_DIE_SIDES_MIN_V2 || Number(value) > TTRPG_DIE_SIDES_MAX_V2) {
    fail(((sfDetailP0,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_e510dc320fe250c4637d26f2",`${sfDetailP0}必须为 d${sfDetailP1}～d${sfDetailP2}`,{p0:sfDetailP0,p1:sfDetailP1,p2:sfDetailP2}))(label === undefined ? new SfProjectCopyText('/source_393eb768f01a21707fe19299', '骰面') : sfCopyParameter(label),sfCopyParameter(TTRPG_DIE_SIDES_MIN_V2),sfCopyParameter(TTRPG_DIE_SIDES_MAX_V2)))
  }
  return Number(value)
}

/**
 * Closed dice-expression grammar shared by authoring import, runtime and online UI.
 * Whitespace/case are presentation-only; the persisted form is always `NdM±K`.
 */
export function parseTtrpgDiceExpressionV2(value: unknown): TtrpgDiceExpressionV2 {
  if (typeof value !== 'string') fail(new SfProjectCopyText("/source_6cb845336d1df8da2d4f49ee",'骰式必须是字符串'))
  const compact = value.trim().toLowerCase().replace(/\s+/g, '')
  const match = /^(\d{1,3})d(\d{1,3})(?:([+-])(\d{1,5}))?$/.exec(compact)
  if (!match) fail(new SfProjectCopyText("/source_b2c4c6b2cd770827caee9ad1",'只支持 NdM、NdM+K 或 NdM-K，例如 1d20+3'))
  const count = Number(match[1])
  if (!Number.isInteger(count) || count < 1 || count > TTRPG_DICE_COUNT_MAX_V2) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_de25b4dd2236a7b51b81ee9a",`单次骰子数量必须为 1～${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(TTRPG_DICE_COUNT_MAX_V2)))
  }
  const sides = assertTtrpgDieSidesV2(Number(match[2]))
  const magnitude = match[4] ? Number(match[4]) : 0
  const modifier = match[3] === '-' ? -magnitude : magnitude
  if (!Number.isSafeInteger(modifier) || Math.abs(modifier) > TTRPG_DICE_MODIFIER_ABS_MAX_V2) {
    fail(((sfDetailP03,sfDetailP12)=>new SfProjectCopyText("/source_c27220082a0cf73e8a25cad9",`修正值必须在 -${sfDetailP03}～${sfDetailP12}`,{p0:sfDetailP03,p1:sfDetailP12}))(sfCopyParameter(TTRPG_DICE_MODIFIER_ABS_MAX_V2),sfCopyParameter(TTRPG_DICE_MODIFIER_ABS_MAX_V2)))
  }
  return {
    schema: 'storyforge.ttrpg-dice-expression',
    version: 2,
    count,
    sides,
    modifier,
    normalized: `${count}d${sides}${modifier > 0 ? `+${modifier}` : modifier < 0 ? modifier : ''}`,
  }
}

/** Returns null when a uint32 sample must be rejected to avoid modulo bias. */
export function mapUint32ToTtrpgDieV2(sample: number, sidesInput: number): number | null {
  const sides = assertTtrpgDieSidesV2(sidesInput)
  if (!Number.isInteger(sample) || sample < 0 || sample > 0xffff_ffff) fail(new SfProjectCopyText("/source_457e8cd74e100d2a3b16a409",'随机样本必须是 uint32'))
  const acceptedRange = Math.floor(0x1_0000_0000 / sides) * sides
  return sample < acceptedRange ? (sample % sides) + 1 : null
}

export function sampleTtrpgDiceFromUint32V2(input: {
  count: number
  sides: number
  nextUint32: (sampleIndex: number) => number
}): { dice: number[]; trace: TtrpgDiceRollTraceV2 } {
  if (!Number.isInteger(input.count) || input.count < 1 || input.count > TTRPG_DICE_COUNT_MAX_V2) {
    fail(((sfDetailP04)=>new SfProjectCopyText("/source_de25b4dd2236a7b51b81ee9a",`单次骰子数量必须为 1～${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(TTRPG_DICE_COUNT_MAX_V2)))
  }
  const sides = assertTtrpgDieSidesV2(input.sides)
  const dice: number[] = []
  let consumedSamples = 0
  let rejectedSamples = 0
  while (dice.length < input.count) {
    const mapped = mapUint32ToTtrpgDieV2(input.nextUint32(consumedSamples), sides)
    consumedSamples += 1
    if (mapped == null) rejectedSamples += 1
    else dice.push(mapped)
  }
  return {
    dice,
    trace: {
      algorithm: 'uint32-rejection-v2',
      sides,
      requestedDice: input.count,
      consumedSamples,
      rejectedSamples,
    },
  }
}

export function assertTtrpgDiceRollTraceV2(value: unknown): TtrpgDiceRollTraceV2 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(new SfProjectCopyText("/source_157cd89ed356c5d2667c64ca",'roll trace 必须是对象'))
  const row = value as Record<string, unknown>
  const expected = ['algorithm', 'consumedSamples', 'rejectedSamples', 'requestedDice', 'sides']
  if (Object.keys(row).sort().join(',') !== expected.sort().join(',')) fail(new SfProjectCopyText("/source_c74a61566f22be69d41b4ac3",'roll trace 字段不精确'))
  if (row.algorithm !== 'uint32-rejection-v2') fail(new SfProjectCopyText("/source_99d9612446fa366d5ebc68f8",'roll trace 算法无效'))
  const sides = assertTtrpgDieSidesV2(row.sides, new SfProjectCopyText('/source_0716340ce12f5b52063a8701', 'roll trace 骰面'))
  const requestedDice = Number(row.requestedDice)
  const consumedSamples = Number(row.consumedSamples)
  const rejectedSamples = Number(row.rejectedSamples)
  if (!Number.isInteger(requestedDice) || requestedDice < 1 || requestedDice > TTRPG_DICE_COUNT_MAX_V2
    || !Number.isInteger(consumedSamples) || consumedSamples < requestedDice
    || !Number.isInteger(rejectedSamples) || rejectedSamples < 0
    || consumedSamples !== requestedDice + rejectedSamples) {
    fail(new SfProjectCopyText("/source_72ae43661f9fec1b6a635bbb",'roll trace 计数无效'))
  }
  return { algorithm: 'uint32-rejection-v2', sides, requestedDice, consumedSamples, rejectedSamples }
}

export async function sampleTtrpgDiceWithSha256V2(input: {
  count: number
  sides: number
  materialForBlock: (blockIndex: number) => string
}): Promise<{ dice: number[]; trace: TtrpgDiceRollTraceV2 }> {
  if (!Number.isInteger(input.count) || input.count < 1 || input.count > TTRPG_DICE_COUNT_MAX_V2) {
    fail(((sfDetailP05)=>new SfProjectCopyText("/source_de25b4dd2236a7b51b81ee9a",`单次骰子数量必须为 1～${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(TTRPG_DICE_COUNT_MAX_V2)))
  }
  const sides = assertTtrpgDieSidesV2(input.sides)
  const dice: number[] = []
  let consumedSamples = 0
  let rejectedSamples = 0
  let blockIndex = 0
  const encoder = new TextEncoder()
  while (dice.length < input.count) {
    const digest = new Uint8Array(await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(input.materialForBlock(blockIndex)),
    ))
    const view = new DataView(digest.buffer, digest.byteOffset, digest.byteLength)
    for (let offset = 0; offset <= digest.byteLength - 4 && dice.length < input.count; offset += 4) {
      const mapped = mapUint32ToTtrpgDieV2(view.getUint32(offset, false), sides)
      consumedSamples += 1
      if (mapped == null) rejectedSamples += 1
      else dice.push(mapped)
    }
    blockIndex += 1
  }
  return {
    dice,
    trace: {
      algorithm: 'uint32-rejection-v2',
      sides,
      requestedDice: input.count,
      consumedSamples,
      rejectedSamples,
    },
  }
}
