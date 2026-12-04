import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { productProductionText } from '../../i18n/product-production'
import {canonicalStringify, hashCanonicalValue} from '../agent/run/hash'
import {sha256Text} from '../ai/chapter-memory/text-normalization'
import type {ChatNarrativeProductionSourceV1} from './narrative-production'
import {chatOpeningReferencePromptV1} from './opening-reference-prompt'
import {applyChatOpeningReferenceRepairV1, planChatOpeningRepairV3, type ChatOpeningRepairPlanV3, type ChatOpeningRepairV3} from './opening-reference-repair'
import {readChatOpeningRepairEnvelopeV1, readChatOpeningRepairPatchOptionsV1, planChatOpeningRepairV2, applyChatOpeningRepairPatchV1} from './opening-repair-patch'
import {CHAT_OPENING_REFERENCE_SCHEMA, compileChatOpeningReferenceDraftV1, validateChatOpeningFactCatalogV1, compileChatOpeningReferenceDraftV2, validateChatOpeningFactCatalogV2, parseChatOpeningSourceBoundOutputV2} from './opening-source-references'

export const CHAT_OPENING_OPTION_REPAIR_GATE_V1 = 'chat.opening-option-repair.v1'
export interface ChatOpeningRepairV4 extends Omit<ChatOpeningRepairV3, 'version'> {
  version: 4
  invalidOptions: Array<{optionIndex: number; optionKey: string; error: string}>
}
export type ChatOpeningRepairPlanV4 = ChatOpeningRepairPlanV3 | ChatOpeningRepairV4
export interface ChatOpeningRepairV5 extends Omit<ChatOpeningRepairV4, 'version'> {version: 5}
export type ChatOpeningRepairPlanV5 = ChatOpeningRepairPlanV4 | ChatOpeningRepairV5

/** v10 adds replacement authority only for individually rejected options.
 * It does not reinterpret v9 evidence, adopt a story or change source rights. */
export async function planChatOpeningRepairV4(raw: string, source: ChatNarrativeProductionSourceV1,
  catalogValue: unknown, error: string): Promise<ChatOpeningRepairV4 | null> {
  return planOptionRepair(raw, source, catalogValue, error, 4)
}

export async function planChatOpeningRepairV5(raw: string, source: ChatNarrativeProductionSourceV1,
  catalogValue: unknown, error: string): Promise<ChatOpeningRepairV5 | null> {
  return planOptionRepair(raw, source, catalogValue, error, 5)
}

async function planOptionRepair<V extends 4 | 5>(raw: string, source: ChatNarrativeProductionSourceV1,
  catalogValue: unknown, error: string, version: V): Promise<(Omit<ChatOpeningRepairV4, 'version'> & {version: V}) | null> {
  const complete = version === 5
  const catalog = await (complete ? validateChatOpeningFactCatalogV2 : validateChatOpeningFactCatalogV1)(catalogValue, source)
  const compile = complete ? compileChatOpeningReferenceDraftV2 : compileChatOpeningReferenceDraftV1
  const envelope = readChatOpeningRepairEnvelopeV1(raw, CHAT_OPENING_REFERENCE_SCHEMA)
  if (!envelope) {
    const full = complete ? await planChatOpeningRepairV2(raw, source, error) : await planChatOpeningRepairV3(raw, source, catalog, error)
    return full ? {...full, version, format: 'full', catalogHash: await hashCanonicalValue(catalog), invalidOptions: []} : null
  }
  const {draft, recoverRootOption} = envelope
  if (draft.options.length > source.settings.narrative.openingCount) return null
  const keys = new Set<string>(), valid: unknown[] = [], invalidOptions: ChatOpeningRepairV4['invalidOptions'] = []
  for (const [optionIndex, option] of draft.options.entries()) {
    const key = option && typeof option === 'object' && !Array.isArray(option)
      ? (option as Record<string, unknown>).optionKey : null
    // Identity ambiguity cannot be resolved by choosing which story to discard.
    if (typeof key !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(key) || keys.has(key)) return null
    keys.add(key)
    try {
      await compile({...draft, options: [option]}, source, catalog, true)
      valid.push(option)
    } catch (failure) {
      invalidOptions.push({optionIndex, optionKey: key, error: failure instanceof Error ? failure.message : String(failure)})
    }
  }
  // Cross-option conflicts between otherwise valid stories are not an
  // individually located failure and do not authorize arbitrary rewriting.
  if (valid.length) {
    try {await compile({...draft, options: valid}, source, catalog, true)} catch {return null}
  }
  const missingOptions = source.settings.narrative.openingCount - draft.options.length
  if (!recoverRootOption && !missingOptions && !invalidOptions.length) return null
  return {
    schema: 'storyforge.chat-opening-targeted-repair', version, format: 'references',
    sourceHash: await hashCanonicalValue(source), catalogHash: await hashCanonicalValue(catalog),
    rawResponseHash: await sha256Text(raw), error, recoverRootOption,
    originalOptionCount: draft.options.length, missingOptions, repairs: [], invalidOptions,
  }
}

export async function applyChatOpeningOptionRepairV1(input: {
  raw: string; candidate: unknown; source: ChatNarrativeProductionSourceV1; catalog: unknown; repair: ChatOpeningRepairV4
}) {
  return applyOptionRepair(input)
}

export async function applyChatOpeningOptionRepairV2(input: {
  raw: string; candidate: unknown; source: ChatNarrativeProductionSourceV1; catalog: unknown; repair: ChatOpeningRepairV5
}) {
  return applyOptionRepair(input)
}

async function applyOptionRepair(input: {
  raw: string; candidate: unknown; source: ChatNarrativeProductionSourceV1; catalog: unknown; repair: ChatOpeningRepairV4 | ChatOpeningRepairV5
}) {
  const complete = input.repair.version === 5
  const expected = await (complete ? planChatOpeningRepairV5 : planChatOpeningRepairV4)(input.raw, input.source, input.catalog, input.repair.error)
  if (!expected || canonicalStringify(expected) !== canonicalStringify(input.repair)) throw new SfProjectCopyError("/source_79097ee4ae470af697fbb9e1", '[chat-opening-repair] 开场修复范围与原文、来源或目录不一致')
  if (expected.format === 'full') {
    if (complete) {
      const {invalidOptions: _invalid, format: _format, catalogHash: _catalogHash, ...legacy} = expected
      const candidate = await applyChatOpeningRepairPatchV1({...input, repair: {...legacy, version: 2}})
      return parseChatOpeningSourceBoundOutputV2(candidate, input.source, input.catalog)
    }
    const {invalidOptions: _invalid, ...legacy} = expected
    return applyChatOpeningReferenceRepairV1({...input, repair: {...legacy, version: 3}})
  }
  const patch = input.candidate as Record<string, unknown> | null
  const fields = ['schema', 'version', 'rawResponseHash', 'recoverRootOption', 'applyRepairs', 'appendedOptions', 'replacementOptions']
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)
    || canonicalStringify(Object.keys(patch).sort()) !== canonicalStringify(fields.sort())
    || patch.version !== 2 || !Array.isArray(patch.replacementOptions)
    || patch.replacementOptions.length !== expected.invalidOptions.length) throw new SfProjectCopyError("/source_772f3c8f23c5975ad1720f5a", '[chat-opening-repair] 补丁必须完整且仅包含已定位的失败开场')
  const {replacementOptions, ...basePatch} = patch
  const appended = readChatOpeningRepairPatchOptionsV1({...basePatch, version: 1}, expected)
  const {draft} = readChatOpeningRepairEnvelopeV1(input.raw, CHAT_OPENING_REFERENCE_SCHEMA)!
  const seen = new Set<number>()
  for (const value of replacementOptions as unknown[]) {
    const row = value as {optionIndex: number; option: Record<string, unknown>} | null
    if (!row || typeof row !== 'object' || Array.isArray(row)
      || canonicalStringify(Object.keys(row).sort()) !== canonicalStringify(['option', 'optionIndex'])
      || !Number.isInteger(row.optionIndex) || seen.has(row.optionIndex)
      || !expected.invalidOptions.some(item => item.optionIndex === row.optionIndex && item.optionKey === row.option?.optionKey)) {
      throw new SfProjectCopyError("/source_d91d4d238ed7a880695e3ab7", '[chat-opening-repair] 禁止替换合法开场、变更身份或重复修复')
    }
    seen.add(row.optionIndex)
    draft.options[row.optionIndex] = structuredClone(row.option)
  }
  draft.options.push(...structuredClone(appended))
  // All retained stories are copied from the original response, never from
  // model acknowledgements. The complete set still needs independent review.
  return (complete ? compileChatOpeningReferenceDraftV2 : compileChatOpeningReferenceDraftV1)(draft, input.source, input.catalog)
}

export function chatOpeningReferencePromptV2(locale: LangCode = 'zh-CN'): string {
  const base = chatOpeningReferencePromptV1(locale)
  return productProductionText(locale, 'chatAdvancedInstruction1', { p0: base.slice(0, base.indexOf(productProductionText(locale, 'chatAdvancedInstruction37'))) })
}

/** v11 keeps the v10 repair policy but binds complete source-fact catalog v2. */
export function chatOpeningReferencePromptV3(locale: LangCode = 'zh-CN'): string {
  return chatOpeningReferencePromptV2(locale).replace(productProductionText(locale, 'chatAdvancedInstruction2'), productProductionText(locale, 'chatAdvancedInstruction3'))
    .replace(productProductionText(locale, 'chatAdvancedInstruction4'), productProductionText(locale, 'chatAdvancedInstruction5'))
    + productProductionText(locale, 'chatAdvancedInstruction6')
}
