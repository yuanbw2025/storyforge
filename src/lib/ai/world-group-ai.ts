/**
 * Phase 25.4 — 多世界 AI 适配器
 * 世界建议（suggest）+ 世界扩写（expand）的 prompt 构建与输出解析
 */
import type { ChatMessage, WorldGroupType } from '../types'
import { usePromptStore } from '../../stores/prompt'
import { renderPrompt } from './prompt-engine'
import { wholeJSONContainerTextV1 } from './whole-json-container'
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { translateWorldGeneration, WorldGenerationError } from '../../i18n/world-generation'
import { translateWorldGenerationSource } from '../../i18n/world-generation-source'

// ── 世界建议 ────────────────────────────────────────────────────────────

export interface SuggestedWorld {
  name: string
  type: WorldGroupType
  description: string
  entryCondition: string
  powerRestriction: string
  plannedChapterCount: number
}

const VALID_TYPES: WorldGroupType[] = ['primary', 'traversal', 'instance', 'parallel', 'ascension', 'custom']
const SUGGESTED_TYPES: WorldGroupType[] = ['traversal', 'instance', 'parallel', 'ascension', 'custom']

export const WORLD_SUGGEST_FIELDS_V1 = [
  'name',
  'type',
  'description',
  'entryCondition',
  'powerRestriction',
  'plannedChapterCount',
] as const

export const WORLD_SUGGEST_PROMPT_VERSION_V1 = 'world-suggest-v3' as const

export function buildWorldSuggestPrompt(args: {
  projectName: string
  genres: string
  concept: string
  existingWorlds: string
  userHint?: string
}, locale: LangCode = getLang()): ChatMessage[] {
  const tpl = usePromptStore.getState().getActive('world-group.suggest', locale)
  const { messages } = renderPrompt(tpl, {
    projectName: args.projectName,
    genres: args.genres,
    concept: args.concept,
    existingWorlds: args.existingWorlds,
    userHint: args.userHint || '',
  }, { locale })
  return messages
}

export function parseWorldSuggestOutput(output: string, locale: LangCode = 'zh-CN'): SuggestedWorld[] {
  const unnamed = translateWorldGeneration(locale, 'unnamedWorld')
  const canonicalUnnamed = translateWorldGenerationSource('unnamedWorld')
  const jsonMatch = output.match(/```(?:json)?\s*\n?([\s\S]*?)```/)
  const jsonStr = jsonMatch ? jsonMatch[1].trim() : output.trim()
  try {
    const parsed = JSON.parse(jsonStr)
    const arr = Array.isArray(parsed) ? parsed : (parsed.worlds || [])
    return arr.map((w: Record<string, unknown>): { canonicalName: string; world: SuggestedWorld } => ({
      canonicalName: String(w.name || canonicalUnnamed),
      world: {
        name: String(w.name || unnamed),
        type: VALID_TYPES.includes(w.type as WorldGroupType) ? (w.type as WorldGroupType) : 'traversal',
        description: String(w.description || ''),
        entryCondition: String(w.entryCondition || ''),
        powerRestriction: String(w.powerRestriction || ''),
        plannedChapterCount: Number(w.plannedChapterCount) || 0,
      },
    })).filter(({ canonicalName, world }: { canonicalName: string; world: SuggestedWorld }) => canonicalName && canonicalName !== canonicalUnnamed || world.description)
      .map(({ world }: { world: SuggestedWorld }) => world)
  } catch {
    return []
  }
}

/** HARNESS-68: all model-visible project data has already passed through the
 * Context Gateway. The prompt adapter adds no database reads or hidden data. */
export function buildWorldSuggestPromptFromRegisteredContextV1(contextText: string, locale: LangCode = getLang()): ChatMessage[] {
  const t = (key: Parameters<typeof translateWorldGeneration>[1], params?: Parameters<typeof translateWorldGeneration>[2]) => translateWorldGeneration(locale, key, params)
  return buildWorldSuggestPrompt({
    projectName: '',
    genres: '',
    concept: t('registeredPlanning', { text: contextText || t('registeredEmpty') }),
    existingWorlds: '',
    userHint: t('suggestRegisteredInstruction'),
  }, locale)
}

export function readWorldSuggestPromptTemplateSnapshotV1(locale: LangCode = getLang()): ChatMessage[] {
  return buildWorldSuggestPromptFromRegisteredContextV1('{{REGISTERED_CONTEXT}}', locale)
}

export function parseWorldSuggestOutputStrictV1(output: string, locale: LangCode = 'zh-CN'): SuggestedWorld[] {
  const input = wholeJSONContainerTextV1(output, translateWorldGeneration(locale, 'worldCandidateLabel'), (key, label) => translateWorldGeneration(locale, key, { label }))
  if (!input) throw new WorldGenerationError(locale, 'errorSuggestEmpty')
  let parsed: unknown
  try { parsed = JSON.parse(input) } catch { throw new WorldGenerationError(locale, 'errorSuggestJSON') }
  if (!Array.isArray(parsed) || parsed.length < 2 || parsed.length > 4) {
    throw new WorldGenerationError(locale, 'errorSuggestCount')
  }
  const names = new Set<string>()
  return parsed.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new WorldGenerationError(locale, 'errorSuggestObject', { index: String(index + 1) })
    }
    const row = value as Record<string, unknown>
    const actual = Object.keys(row).sort()
    const expected = [...WORLD_SUGGEST_FIELDS_V1].sort()
    if (actual.length !== expected.length || actual.some((key, keyIndex) => key !== expected[keyIndex])) {
      throw new WorldGenerationError(locale, 'errorSuggestFields', { fields: expected.join(translateWorldGeneration(locale, 'fieldSeparator')) })
    }
    const name = typeof row.name === 'string' ? row.name.trim() : ''
    const description = typeof row.description === 'string' ? row.description.trim() : ''
    const entryCondition = typeof row.entryCondition === 'string' ? row.entryCondition.trim() : ''
    const powerRestriction = typeof row.powerRestriction === 'string' ? row.powerRestriction.trim() : ''
    if (name.length < 2 || name.length > 80) throw new WorldGenerationError(locale, 'errorSuggestName', { index: String(index + 1) })
    const nameKey = name.toLocaleLowerCase()
    if (names.has(nameKey)) throw new WorldGenerationError(locale, 'errorSuggestDuplicate', { name })
    names.add(nameKey)
    if (!SUGGESTED_TYPES.includes(row.type as WorldGroupType)) {
      throw new WorldGenerationError(locale, 'errorSuggestType', { name })
    }
    if (description.length < 2 || description.length > 2_000) throw new WorldGenerationError(locale, 'errorSuggestDescription', { name })
    if (entryCondition.length < 2 || entryCondition.length > 1_000) throw new WorldGenerationError(locale, 'errorSuggestEntry', { name })
    if (powerRestriction.length < 2 || powerRestriction.length > 1_000) throw new WorldGenerationError(locale, 'errorSuggestPower', { name })
    if (!Number.isInteger(row.plannedChapterCount) || Number(row.plannedChapterCount) < 1 || Number(row.plannedChapterCount) > 10_000) {
      throw new WorldGenerationError(locale, 'errorSuggestChapterCount', { name })
    }
    return {
      name,
      type: row.type as WorldGroupType,
      description,
      entryCondition,
      powerRestriction,
      plannedChapterCount: Number(row.plannedChapterCount),
    }
  })
}

// ── 世界扩写 ────────────────────────────────────────────────────────────

export interface ExpandedWorldview {
  worldOrigin: string
  powerHierarchy: string
  continentLayout: string
  climateByRegion: string
  races: string
  factionLayout: string
}

export const WORLDVIEW_EXPAND_FIELDS_V1 = [
  'worldOrigin',
  'powerHierarchy',
  'continentLayout',
  'climateByRegion',
  'races',
  'factionLayout',
] as const

export const WORLDVIEW_EXPAND_PROMPT_VERSION_V1 = 'worldview-expand-v3' as const

export function buildWorldExpandPrompt(args: {
  worldName: string
  worldType: string
  draft: string
  otherWorlds: string
  storyCore?: string
  userHint?: string
}, locale: LangCode = getLang()): ChatMessage[] {
  const tpl = usePromptStore.getState().getActive('world-group.expand', locale)
  const { messages } = renderPrompt(tpl, {
    worldName: args.worldName,
    worldType: args.worldType,
    draft: args.draft,
    otherWorlds: args.otherWorlds,
    storyCore: args.storyCore || '',
    userHint: args.userHint || '',
  }, { locale })
  return messages
}

/** HARNESS-67: all model-visible project data has already passed through the
 * Context Gateway. The adapter adds no database reads or hidden defaults. */
export function buildWorldExpandPromptFromRegisteredContextV1(contextText: string, locale: LangCode = getLang()): ChatMessage[] {
  const t = (key: Parameters<typeof translateWorldGeneration>[1], params?: Parameters<typeof translateWorldGeneration>[2]) => translateWorldGeneration(locale, key, params)
  return buildWorldExpandPrompt({
    worldName: '',
    worldType: '',
    draft: t('registeredCurrentWorld', { text: contextText || t('registeredEmpty') }),
    otherWorlds: '',
    storyCore: '',
    userHint: t('expandRegisteredInstruction'),
  }, locale)
}

export function readWorldExpandPromptTemplateSnapshotV1(locale: LangCode = getLang()): ChatMessage[] {
  return buildWorldExpandPromptFromRegisteredContextV1('{{REGISTERED_CONTEXT}}', locale)
}

/** 正式世界基础扩写路由的唯一输出解析器。 */
export function parseWorldExpandOutputStrictV1(output: string, locale: LangCode = 'zh-CN'): ExpandedWorldview {
  const input = wholeJSONContainerTextV1(output, translateWorldGeneration(locale, 'worldCandidateLabel'), (key, label) => translateWorldGeneration(locale, key, { label }))
  if (!input) throw new WorldGenerationError(locale, 'errorExpandEmpty')
  let parsed: unknown
  try { parsed = JSON.parse(input) } catch { throw new WorldGenerationError(locale, 'errorExpandJSON') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new WorldGenerationError(locale, 'errorExpandObject')
  }
  const source = parsed as Record<string, unknown>
  const actual = Object.keys(source).sort()
  const expected = [...WORLDVIEW_EXPAND_FIELDS_V1].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw new WorldGenerationError(locale, 'errorExpandFields', { fields: expected.join(translateWorldGeneration(locale, 'fieldSeparator')) })
  }
  const result = {} as Record<(typeof WORLDVIEW_EXPAND_FIELDS_V1)[number], string>
  for (const field of WORLDVIEW_EXPAND_FIELDS_V1) {
    const value = source[field]
    if (typeof value !== 'string' || value.trim().length < 2 || value.length > 30_000) {
      throw new WorldGenerationError(locale, 'errorExpandValue', { field })
    }
    result[field] = value.trim()
  }
  return result
}
