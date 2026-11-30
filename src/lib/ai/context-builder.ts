import { translateRegisteredContextSource, type RegisteredContextTranslator, type RegisteredContextKey } from '../../i18n/registered-context-source'
import { formatWorldviewBlock, formatStoryCoreBlock } from './world-foundation-context-text'
import { selectReferenceMethods } from '../reference-analysis/context-selection'
import type { Worldview, StoryCore, PowerSystem, Character, CreativeRules } from '../types'
import { formatSystemFictionElementsV1 } from '../prose/system-fiction-contract'
import type { LangCode } from '../../i18n/catalog'
import { outlineRulesGenerationTranslator, outlineRulesPovLabel, outlineRulesCharacterDimensionLabel, outlineRulesCharacterAxes } from '../../i18n/outline-rules-generation-source'
import type { HistoricalKeyword, HistoricalKeywordCategory } from '../types/history'
import { KEYWORD_CATEGORY_LABELS } from '../types/history'
import { DIMENSION_LABELS, ANALYSIS_DIMENSIONS } from '../types/reference'
import {
  getActiveReferenceAnalysisRun,
  getReferenceAnalysisRunChunks,
} from '../reference-analysis/lifecycle'
import { loadContextMemo } from '../export/context-snapshot'
import { db } from '../db/schema'
import { readOwnedRows, resolveScope } from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'
import {
  MORAL_AXIS_LABELS,
  normalizeCharacterAxes,
  ORDER_AXIS_LABELS,
  ROLE_WEIGHT_LABELS,
} from '../character/character-axes'
import { CHARACTER_DIMENSIONS } from '../character/character-dimensions'

/** 获取已缓存的上下文快照（如果有） */
export function getContextMemo(projectId: number): string {
  const memo = loadContextMemo(projectId)
  if (!memo) return ''
  return `【上下文快照 — 此前故事状态】\n${memo}\n【快照结束】`
}

const POV_LABELS: Record<string, string> = {
  'first': '第一人称', 'third-limited': '第三人称限知', 'third-omniscient': '第三人称全知', 'second': '第二人称',
}

/**
 * 构建「创作规则」上下文（写作风格/视角/基调/禁忌/一致性/特殊要求）。
 * 此前创作规则面板填写的内容从不进入任何生成 prompt（仅 citedIds + 题材预设被用），
 * 导致作者填的写作规范喂不进 AI。此函数补齐该缺口。
 */
export function buildCreativeRulesContext(rules: CreativeRules | null, locale: LangCode = 'zh-CN'): string {
  if (!rules) return ''
  const parts: string[] = []
  const t = outlineRulesGenerationTranslator(locale)
  if (rules.writingStyle) parts.push(t('ctxStyle', { value: rules.writingStyle }))
  const pov = rules.narrativePOV
  if (pov) parts.push(t('ctxPov', { value: locale === 'zh-CN' ? POV_LABELS[pov] || pov : outlineRulesPovLabel(locale, pov) }))
  if (rules.atmosphere) parts.push(t('ctxAtmosphere', { value: rules.atmosphere }))
  if (rules.specialRequirements) parts.push(t('ctxSpecial', { value: rules.specialRequirements }))
  try {
    const proh: string[] = JSON.parse(rules.prohibitions || '[]')
    if (proh.length) parts.push(t('ctxProhibitions', { value: proh.join(t('listSeparator')) }))
  } catch { /* ignore */ }
  try {
    const cons: string[] = JSON.parse(rules.consistencyRules || '[]')
    if (cons.length) parts.push(t('ctxConsistency', { value: cons.join(t('listSeparator')) }))
  } catch { /* ignore */ }
  const systemFiction = formatSystemFictionElementsV1(rules.systemFictionElements, locale)
  if (systemFiction) parts.push(systemFiction)
  if (!parts.length) return ''
  return t('ctxRulesHeader', { body: parts.join('\n') })
}

// ── 单一事实源：世界观/故事核心/力量体系的字段格式化（单世界与多世界共用，杜绝漂移） ──

/** Shared pure projections retain their original public import location. */
export { formatWorldviewBlock, formatStoryCoreBlock } from './world-foundation-context-text'

/** The origin editor owns both the overview and these structured details.
 * Preserve free-form legacy levels and JSON attributes; never drop rules-only data. */
export function formatPowerSystemBlock(ps: PowerSystem | null, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!ps) return ''
  const parts: string[] = []
  if (ps.name) parts.push(t('statePowerName', { text: String(ps.name) }))
  if (ps.description) parts.push(t('statePowerDescription', { text: String(ps.description) }))
  if (ps.levels?.trim()) {
    let levels = ps.levels
    try {
      const parsed: unknown = JSON.parse(ps.levels)
      if (Array.isArray(parsed)) {
        levels = parsed.map(level => typeof level === 'string' ? level : JSON.stringify(level)).join(' → ')
      }
    } catch { /* Author-entered newline lists are valid text, not failed JSON. */ }
    if (levels) parts.push(t('statePowerLevels', { text: levels }))
  }
  if (ps.rules) parts.push(t('statePowerRules', { text: String(ps.rules) }))
  return parts.length ? `${t('statePowerHeading')}\n${parts.join('\n')}` : ''
}

/** 构建世界观上下文摘要（单世界）。 */
export function buildWorldContext(wv: Worldview | null, sc: StoryCore | null, ps: PowerSystem | null, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!wv && !sc && !ps) return ''
  const parts: string[] = []

  const wvBlock = formatWorldviewBlock(wv, t)
  if (wvBlock) parts.push(wvBlock)
  const scBlock = formatStoryCoreBlock(sc, t)
  if (scBlock) parts.push(scBlock)
  const psBlock = formatPowerSystemBlock(ps, t)
  if (psBlock) parts.push(psBlock)

  return parts.join('\n\n')
}

/**
 * 构建角色上下文（分权重三层输出）
 *
 * - 主要角色：完整信息（描述+性格+背景+动机+能力）
 * - 次要角色：一句话描述+关系
 * - NPC/路人：仅名字、戏份与九宫格阵营
 */
export function buildCharacterContext(characters: Character[], locale: LangCode = 'zh-CN'): string {
  if (!characters.length) return ''
  const t = outlineRulesGenerationTranslator(locale)
  const normalizedCharacters = characters.map(character => ({
    ...character,
    ...normalizeCharacterAxes(character as unknown as Record<string, unknown>),
  })) as Character[]

  const core = normalizedCharacters.filter(c => c.roleWeight === 'main')
  const supporting = normalizedCharacters.filter(c => c.roleWeight === 'secondary')
  const others = normalizedCharacters.filter(c => c.roleWeight === 'npc' || c.roleWeight === 'extra')
  const axes = (c: Character) =>
    locale === 'zh-CN' ? `${ROLE_WEIGHT_LABELS[c.roleWeight]} · ${ORDER_AXIS_LABELS[c.orderAxis]}${MORAL_AXIS_LABELS[c.moralAxis]}` : outlineRulesCharacterAxes(locale, c)

  const parts: string[] = []

  if (core.length) {
    parts.push(t('charactersCoreHeader'))
    for (const c of core) {
      // 核心角色:从 CHARACTER_DIMENSIONS 单源遍历注入所有已填维度(含 A 扩充的 13 维),
      // 让设计的 价值观/恐惧/目标/弱点… 真正进入生成上下文。relationships 非维度,单列保留。
      // 放开字段硬截断,完整注入(源级 token 软上限仍兜底)。
      const details = [
        t('characterIdentity', { name: c.name, axes: axes(c) }),
        ...CHARACTER_DIMENSIONS.map(d => {
          const v = (c[d.key] as string | undefined)?.trim()
          return v ? t('characterField', { label: locale === 'zh-CN' ? d.label : outlineRulesCharacterDimensionLabel(locale, d.key), value: v }) : ''
        }),
        c.relationships?.trim() ? t('characterRelationship', { value: c.relationships.trim() }) : '',
      ].filter(Boolean).join(t('characterDetailsSeparator'))
      parts.push(details)
    }
  }

  if (supporting.length) {
    parts.push(t('charactersSupportingHeader'))
    for (const c of supporting) {
      parts.push(t('supportingCharacter', { name: c.name, description: c.shortDescription || t('characterNoDescription'), relationship: c.relationships ? t('supportingRelationship', { value: c.relationships.slice(0, 80) }) : '' }))
    }
  }

  if (others.length) {
    parts.push(t('charactersOthersHeader'))
    parts.push(others.map(c => t('characterIdentity', { name: c.name, axes: axes(c) })).join(t('characterOthersSeparator')))
  }

  return parts.join('\n')
}

/** Full single-character source for targeted edits; unlike roster context it never downshifts NPC fields. */
export function buildTargetCharacterContext(character: Character | null, locale: LangCode = 'zh-CN'): string {
  if (!character) return ''
  const t = outlineRulesGenerationTranslator(locale)
  const normalized = {
    ...character,
    ...normalizeCharacterAxes(character as unknown as Record<string, unknown>),
  } as Character
  const axes = locale === 'zh-CN' ? `${ROLE_WEIGHT_LABELS[normalized.roleWeight]} · ${ORDER_AXIS_LABELS[normalized.orderAxis]}${MORAL_AXIS_LABELS[normalized.moralAxis]}` : outlineRulesCharacterAxes(locale, normalized)
  return [
    t('targetCharacterHeader', { name: normalized.name, axes }),
    ...CHARACTER_DIMENSIONS.map(dimension => {
      const value = (normalized[dimension.key] as string | undefined)?.trim()
      return t('characterField', { label: locale === 'zh-CN' ? dimension.label : outlineRulesCharacterDimensionLabel(locale, dimension.key), value: value || t('unfilledDimension') })
    }),
    t('characterRelationship', { value: normalized.relationships?.trim() || t('unfilledDimension') }),
  ].join('\n')
}

/**
 * Phase G2: 过滤活跃角色
 * 只保留在当前章节范围内活跃的角色（主要角色始终保留）
 */
export function filterActiveCharacters(characters: Character[], currentChapterId?: number): Character[] {
  if (!currentChapterId) return characters
  return characters.filter(c => {
    if (c.roleWeight === 'main') return true
    // 如果设了退场章节且当前章节已过退场点，过滤掉
    if (c.exitChapterId && c.exitChapterId < currentChapterId) return false
    // 如果设了首次出场且当前章节还没到，过滤掉
    if (c.firstAppearChapterId && c.firstAppearChapterId > currentChapterId) return false
    return true
  })
}

/**
 * 构建"引用手法"上下文 —— 从已分析的参考作品中提取方法论注入 AI prompt。
 * 将每个维度的分析结论合并、去重、精简，形成可操作的创作指导。
 */
export async function buildRefAnalysisContext(refIds: number[]): Promise<string> {
  if (!refIds.length) return ''

  const parts: string[] = []

  for (const refId of refIds) {
    const ref = await db.references.get(refId)
    if (!ref) continue
    let activeRun
    try {
      activeRun = await getActiveReferenceAnalysisRun(refId)
    } catch {
      continue
    }
    if (!activeRun || activeRun.status !== 'active') continue
    const chunks = await getReferenceAnalysisRunChunks(refId, activeRun.id!)

    if (!chunks.length) continue

    // Use the author-adopted summary of this exact active run when present.
    // Legacy and unsummarized runs retain complete, source-labelled analysis units.
    let summary: Record<string, unknown> = {}
    try {
      const parsed: unknown = JSON.parse(activeRun.analysisSummary || '{}')
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) summary = parsed as Record<string, unknown>
    } catch { /* Historical invalid summary: fall back to this run's chunks. */ }
    const byDimension = ANALYSIS_DIMENSIONS.map(dim => {
      const adopted = summary[dim]
      const header = `【${ref.title} · v${activeRun.version} · ${DIMENSION_LABELS[dim]}】`
      if (typeof adopted === 'string' && adopted.trim()) return [`${header}\n已采纳综合（分析解释，非原文）：${adopted.trim()}`]
      return [...chunks].sort((a, b) => a.chunkIndex - b.chunkIndex)
        .flatMap(chunk => {
          const value = chunk[dim]?.trim()
          return value && value !== '本块未涉及'
            ? [`${header} 块 ${chunk.chunkIndex + 1}${chunk.label ? ` · ${chunk.label}` : ''}\n${value}`]
            : []
        })
    })
    // Complete units from every dimension are retained; no application packing cap.
    for (let index = 0; index < Math.max(0, ...byDimension.map(items => items.length)); index++) {
      for (const items of byDimension) if (items[index]) parts.push(items[index])
    }
  }

  return selectReferenceMethods(parts)
}

/** 构建世界观各维度已有内容（用于 AI 生成时做参考） */
// ── Phase 31.1: 历史模式上下文注入 ──────────────────────────────

/**
 * 构建历史时间线 + 关键词上下文
 *
 * 从 DB 读取项目的历史事件和关键词，格式化为 AI 可用的上下文。
 * Token 预算控制：最多 2000 字（约上下文窗口的 10%）。
 */
export async function buildHistoricalContext(projectId: number, worldGroupId?: number | null, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const MAX_CHARS = 2000
  const parts: string[] = []
  let charCount = 0
  const project = await db.projects.get(projectId)
  const resolved = scope ?? await resolveScope({ projectId })
  const filterWorldScope = <T extends { worldGroupId?: number | null }>(rows: T[]): T[] => {
    if (!project?.enableMultiWorld) return rows
    return rows.filter(row => (row.worldGroupId ?? null) === (worldGroupId ?? null))
  }

  // 1. 正式历史总述与纪年。多世界必须精确匹配，禁止默认世界资料泄漏到其它世界。
  const histories = filterWorldScope(await readOwnedRows<any>(resolved, 'histories', { owner: 'world' }))
  const history = histories[0]
  const overview = history?.overview?.trim()
  const eraSystem = history?.eraSystem?.trim()
  if (overview) {
    const block = t('stateHistoryOverview', { text: overview })
    parts.push(block)
    charCount += block.length
  }
  if (eraSystem && charCount < MAX_CHARS) {
    const block = t('stateHistoryCalendar', { text: eraSystem })
    parts.push(block)
    charCount += block.length
  }

  // 2. 历史时间线事件（按年份排序，取关键事件）
  const events = filterWorldScope((await readOwnedRows<any>(resolved, 'historicalTimelineEvents', { owner: 'world' }))
    .sort((a, b) => a.year - b.year))

  if (events.length > 0) {
    const eventLines: string[] = [t('stateHistoryTimeline')]
    for (const e of events) {
      const marker = t(e.isHistorical ? 'stateHistoryReal' : 'stateHistoryFiction')
      const line = t('stateHistoryEvent', { date: String(e.date), marker, title: String(e.title), description: e.description ? t('stateHistoryDescription', { text: String(e.description.slice(0, 80)) }) : '' })
      if (charCount + line.length > MAX_CHARS) break
      eventLines.push(line)
      charCount += line.length
    }
    if (eventLines.length > 1) {
      parts.push(eventLines.join('\n'))
    }
  }

  // 3. 历史关键词（按分类分组）
  const keywords = filterWorldScope(await readOwnedRows<any>(resolved, 'historicalKeywords', { owner: 'world' }))

  if (keywords.length > 0) {
    const byCategory = new Map<HistoricalKeywordCategory, HistoricalKeyword[]>()
    for (const kw of keywords) {
      const list = byCategory.get(kw.category) || []
      list.push(kw)
      byCategory.set(kw.category, list)
    }

    const kwLines: string[] = [t('stateHistoryKeywords')]
    for (const [cat, kws] of byCategory) {
      const label = KEYWORD_CATEGORY_LABELS[cat] || cat
      const nativeLabel = Object.prototype.hasOwnProperty.call(KEYWORD_CATEGORY_LABELS, cat)
        ? t(`stateHistoryCategory_${cat}` as RegisteredContextKey) : label
      const items = kws.map(k => {
        const desc = k.description ? t('stateHistoryKeywordDescription', { text: String(k.description.slice(0, 40)) }) : ''
        return `${k.keyword}${desc}`
      }).join(t('stateListSeparator'))
      const line = t('stateHistoryCategoryLine', { label: String(nativeLabel), items })
      if (charCount + line.length > MAX_CHARS) break
      kwLines.push(line)
      charCount += line.length
    }
    if (kwLines.length > 1) {
      parts.push(kwLines.join('\n'))
    }
  }

  if (!parts.length) return ''
  return parts.join('\n\n')
}

/**
 * 构建「重要地点」上下文。此前重要地点表从不进入写作链路（仅用于地图生成），
 * 导致作者建的地点在 AI 写正文时读不到。此函数补齐。
 * @param worldGroupId 多世界：当前世界（importantLocations 暂无世界字段，按项目全量，预算限制）
 */
export async function buildLocationContext(projectId: number, scope?: WorkspaceScope, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<string> {
  const locs = await readOwnedRows<any>(scope ?? await resolveScope({ projectId }), 'importantLocations', { owner: 'world' })
  if (!locs.length) return ''
  const sorted = locs.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).slice(0, 25)
  const lines = sorted.map(l => {
    const sig = l.significance ? t('stateLocationSignificance', { text: String(l.significance.slice(0, 50)) }) : ''
    const desc = l.description ? t('stateLocationDescription', { text: String(l.description.slice(0, 60)) }) : ''
    return `- ${l.name}${sig}${desc}`
  })
  return t('stateLocationsHeading', { text: lines.join('\n') }).slice(0, 1200)
}
