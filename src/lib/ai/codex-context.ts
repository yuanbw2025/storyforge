/**
 * Phase 35-a — 词条系统的 AI 上下文构建（上游设定注入）
 *
 * 词条属「上游设定」：作者填写 → AI 写作时读取。本模块把词条按分类紧凑格式化，
 * 注入到写作/大纲/场景等生成链路，避免词条独立于 AI 生成体系之外。
 *
 * 架构约束：
 *  - 单世界且无任何词条时返回 ''（对现有写作链路零影响）。
 *  - 多世界按 worldGroupId 隔离（与 buildCurrentWorldContext 同源）；
 *    传 null/undefined 表示主世界/单世界，读取未归属世界组的词条。
 */
import { readOwnedRows, resolveScope } from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'
import type { LangCode } from '../../i18n/catalog'
import { codexGenerationTranslator } from '../../i18n/codex-generation'
import { codexCategoryDisplayName } from '../../i18n/codex-ui'
import { codexFieldPresentation } from '../../i18n/codex-fields'
import {
  codexEntryInWorld, parseEntryFields, parseFieldSchema,
  type CodexCategory, type CodexEntry,
} from '../types/codex'

interface BuildOptions {
  locale?: LangCode
  /** 总长度预算（字符），默认 2500 */
  maxChars?: number
  /** 每个分类最多展示的词条数，默认 30 */
  maxPerCategory?: number
  /** 每条词条最多内联的专属字段数，默认 3 */
  maxFieldsPerEntry?: number
}

/**
 * 构建词条上下文。
 * @param worldGroupId 多世界：所属世界组；null/undefined = 主世界/单世界（未归属世界组的词条）
 */
export async function buildCodexContext(
  projectId: number,
  worldGroupId?: number | null,
  opts: BuildOptions = {},
  scope?: WorkspaceScope,
): Promise<string> {
  const maxChars = opts.maxChars ?? 2500
  const maxPerCategory = opts.maxPerCategory ?? 30
  const maxFields = opts.maxFieldsPerEntry ?? 3
  const locale = opts.locale ?? 'zh-CN', t = codexGenerationTranslator(locale)

  const resolved = scope ?? await resolveScope({ projectId })
  const [allCats, allEntries] = await Promise.all([
    readOwnedRows<CodexCategory>(resolved, 'codexCategories', { owner: 'world' }),
    readOwnedRows<CodexEntry>(resolved, 'codexEntries', { owner: 'world' }),
  ])
  if (allEntries.length === 0) return ''

  const wg = worldGroupId ?? null
  // 分类 schema 项目级共享；词条严格按当前世界隔离。
  const cats = allCats
    .filter(c => !c.hidden)
    .sort((a, b) => a.order - b.order)
  const catById = new Map<number, CodexCategory>(cats.map(c => [c.id!, c]))

  const entriesByCat = new Map<number, CodexEntry[]>()
  for (const e of allEntries) {
    if (!codexEntryInWorld(e, wg)) continue
    if (!catById.has(e.categoryId)) continue
    const list = entriesByCat.get(e.categoryId) || []
    list.push(e)
    entriesByCat.set(e.categoryId, list)
  }
  if (entriesByCat.size === 0) return ''

  const blocks: string[] = [t('contextTitle')]

  for (const cat of cats) {
    // 按重要度降序优先(高星地点等先占预算、截断时先保住),同星级再按 order
    const list = (entriesByCat.get(cat.id!) || [])
      .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0) || a.order - b.order)
    if (list.length === 0) continue

    const schema = parseFieldSchema(cat.fieldSchema)
    // 选取适合内联的字段（非 ref，有 label）
    const inlineDefs = schema.filter(d => d.type !== 'ref').slice(0, maxFields)

    const lines: string[] = [`[${cat.icon || ''} ${codexCategoryDisplayName(locale, cat)}]`]
    for (const entry of list.slice(0, maxPerCategory)) {
      const fields = parseEntryFields(entry.fields)
      const attrs = inlineDefs
        .map(d => {
          const v = (fields[d.key] || '').trim()
          return v ? `${codexFieldPresentation(locale, cat, d).label}:${codexFieldPresentation(locale, cat, d).optionLabel(v).slice(0, 40)}` : ''
        })
        .filter(Boolean)
      const stars = (entry.importance ?? 0) > 0 ? '★'.repeat(Math.min(5, entry.importance!)) + ' ' : ''
      const head = `- ${stars}${entry.name}${entry.summary ? `：${entry.summary.slice(0, 60)}` : ''}`
      lines.push(attrs.length ? `${head}（${attrs.join('；')}）` : head)
    }
    blocks.push(lines.join('\n'))
  }

  if (blocks.length <= 1) return ''
  const text = blocks.join('\n')
  return text.length > maxChars ? text.slice(0, maxChars) + t('contextTruncated') : text
}
