import { locationTagLabel } from '../../../i18n/location-tags'
import { getLang } from '../../../i18n'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type { LangCode } from '../../../i18n/catalog'
import { CODEX_ENTRY_LIMITS_V1 as CODEX_LIMITS, codexGenerationTranslator } from '../../../i18n/codex-generation'
import { codexContentTemplateVariablesV1 } from '../../creation/world-entry-content-skill'
import type { AIConfig, ChatMessage, LocationTag } from '../../types'
import type { ChatRequestOptions } from '../client'
import type { CodexFieldDef } from '../../types/codex'
import { ALL_LOCATION_TAGS, LocationTagsParseError, parseLocationTagsV1 } from '../../types/location'
import { usePromptStore } from '../../../stores/prompt'
import { renderPrompt } from '../prompt-engine'
import { parseJsonArray, splitExtractionText } from '../structured-extraction'
import { wholeJSONContainerTextV1 } from '../whole-json-container'

// Protocol limits retain their original decimal spelling in every language.
const CODEX_LIMIT_MESSAGE_VALUES = Object.fromEntries(Object.entries(CODEX_LIMITS).map(([key, value]) => [key, String(value)]))

export interface ExtractedCodexEntry {
  name: string
  summary: string
  description: string
  fields: Record<string, string>
  tags: string[]
  icon: string
  importance: number
  /** Exact source excerpts for grounded extraction; empty for AI-created enrichment. */
  evidenceQuotes?: string[]
  /** Keeps extraction and enrichment provenance visibly and mechanically distinct. */
  provenance?: 'verbatim-extraction' | 'ai-created-suggestion'
}

export interface ExtractedLocation {
  name: string
  tags: LocationTag[]
  description: string
  significance: string
}

export function buildCodexExtractPrompt(input: {
  categoryName: string
  categoryBuiltInKey?: string | null
  instructionLocale?: LangCode
  sourceText: string
  fieldSchema: CodexFieldDef[]
  existingNames: string[]
  supplementTags: boolean
}): ChatMessage[] {
  const locale = input.instructionLocale ?? 'zh-CN', t = codexGenerationTranslator(locale)
  const template = usePromptStore.getState().getActive('codex.extract', locale)
  const rendered = renderPrompt(template, {
    ...codexContentTemplateVariablesV1(input.categoryBuiltInKey),
    categoryName: input.categoryName,
    fieldSchema: JSON.stringify(input.fieldSchema.map(field => ({
      key: field.key,
      label: field.label,
      type: field.type,
      options: field.options ?? [],
    })), null, 2),
    existingEntries: input.existingNames.join(locale === 'zh-CN' ? '、' : ', ') || t('none'),
    supplementTags: input.supplementTags ? t('yes') : t('no'),
    sourceText: input.sourceText,
  }, { locale }).messages
  return rendered
}

export function parseCodexEntries(raw: string, allowedFieldKeys: string[]): ExtractedCodexEntry[] {
  const allowed = new Set(allowedFieldKeys)
  return parseJsonArray<Record<string, unknown>>(raw).map(item => {
    const sourceFields = item.fields && typeof item.fields === 'object' && !Array.isArray(item.fields)
      ? item.fields as Record<string, unknown>
      : {}
    const fields: Record<string, string> = {}
    for (const [key, value] of Object.entries(sourceFields)) {
      if (allowed.has(key) && value != null && String(value).trim()) fields[key] = String(value).trim()
    }
    return {
      name: String(item.name ?? '').trim(),
      summary: String(item.summary ?? '').trim(),
      description: String(item.description ?? '').trim(),
      fields,
      tags: Array.isArray(item.tags) ? item.tags.map(String).map(s => s.trim()).filter(Boolean) : [],
      icon: String(item.icon ?? '').trim(),
      importance: Math.max(0, Math.min(5, Math.round(Number(item.importance) || 0))),
    }
  }).filter(item => item.name)
}

/** HARNESS-70: durable Codex extraction rejects repairable/ambiguous model output. */

/** Array-root schema support is verified for this specific provider/model.
 * Other providers keep their existing transport; never retry a rejected schema
 * request without the schema or weaken the local semantic/evidence checks. */
export function codexEntryTransportOptionsV1(
  config: Pick<AIConfig, 'provider' | 'model'> | undefined,
  fields: readonly CodexFieldDef[],
  policy: { operation: 'extract' | 'enrich'; supplementTags: boolean },
): ChatRequestOptions | undefined {
  if (config?.provider !== 'agnes' || config.model !== 'agnes-2.5-flash') return undefined
  const text = (maxLength: number, minLength = 1) => ({ type: 'string', minLength, maxLength })
  const properties = Object.fromEntries(fields.filter(field => field.type !== 'ref').map(field => [field.key, {
    ...text(CODEX_LIMITS.fieldValue),
    ...(field.type === 'select' && field.options?.length ? { enum: [...field.options] } : {}),
    ...(field.type === 'number' ? { pattern: '^[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?$' } : {}),
  }]))
  return { thinkingMode: 'disabled', jsonSchema: { name: 'storyforge_codex_entries_v1', strict: true, schema: {
    type: 'array', maxItems: CODEX_LIMITS.entries,
    items: { type: 'object', additionalProperties: false,
      required: ['name', 'icon', 'summary', 'description', 'fields', 'tags', 'importance', 'evidenceQuotes', 'provenance'],
      properties: {
        name: text(CODEX_LIMITS.name), icon: text(CODEX_LIMITS.icon, 0),
        summary: text(CODEX_LIMITS.summary), description: text(CODEX_LIMITS.description),
        fields: { type: 'object', additionalProperties: false, properties },
        tags: { type: 'array', minItems: policy.supplementTags ? 2 : 0, maxItems: policy.supplementTags ? CODEX_LIMITS.tags : 0, uniqueItems: true, items: text(CODEX_LIMITS.tag) },
        importance: { type: 'integer', minimum: 0, maximum: CODEX_LIMITS.importance },
        evidenceQuotes: { type: 'array', minItems: policy.operation === 'extract' ? 1 : 0, maxItems: policy.operation === 'extract' ? CODEX_LIMITS.evidenceQuotes : 0, items: text(CODEX_LIMITS.quote) },
        provenance: { type: 'string', enum: [policy.operation === 'extract' ? 'verbatim-extraction' : 'ai-created-suggestion'] },
      },
    },
  } } }
}

export function parseCodexEntriesStrictV1(
  raw: string,
  allowedFields: readonly string[] | readonly CodexFieldDef[],
  evidencePolicy: { operation: 'extract' | 'enrich'; sourceText: string },
): ExtractedCodexEntry[] {
  const source = wholeJSONContainerTextV1(raw, getProjectCopy().text('/source_80cc7dcadabba3e7225eaeee'))
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    throw new SfProjectCopyError("/source_5fba123332fe029d8df55f9c", '词条提取输出不是严格 JSON。')
  }
  if (!Array.isArray(parsed)) throw new SfProjectCopyError("/source_2a5bbdb02ae0088da673609e", '词条提取输出必须是 JSON 数组。')
  if (parsed.length > CODEX_LIMITS.entries) throw ((sfErrorP035) => new SfProjectCopyError("/source_3a3ede7af71c66a8bcf08f55", `词条候选超过单次协议上限 ${sfErrorP035}。`, {p0: sfErrorP035}))(`${(CODEX_LIMITS.entries)}`)
  const fieldDefs = new Map<string, CodexFieldDef>()
  for (const value of allowedFields) {
    const field = typeof value === 'string' ? { key: value, label: value, type: 'text' as const } : value
    fieldDefs.set(field.key, field)
  }
  const exactKeys = [
    'name', 'icon', 'summary', 'description', 'fields', 'tags', 'importance',
    'evidenceQuotes', 'provenance',
  ] as const
  const names = new Set<string>()
  return parsed.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP034) => new SfProjectCopyError("/source_d85aaff34b20480c6689a28c", `词条候选 ${sfErrorP034} 不是对象。`, {p0: sfErrorP034}))(`${(index + 1)}`)
    }
    const row = value as Record<string, unknown>
    if (Object.keys(row).length !== exactKeys.length || Object.keys(row).some(key => !exactKeys.includes(key as typeof exactKeys[number]))) {
      throw ((sfErrorP033) => new SfProjectCopyError("/source_ef341ab3e4c8b51ec119233f", `词条候选 ${sfErrorP033} 字段不在允许闭集。`, {p0: sfErrorP033}))(`${(index + 1)}`)
    }
    if (
      typeof row.name !== 'string' || !row.name.trim() || row.name.trim().length > CODEX_LIMITS.name
      || typeof row.icon !== 'string' || row.icon.trim().length > CODEX_LIMITS.icon
      || typeof row.summary !== 'string' || !row.summary.trim() || row.summary.trim().length > CODEX_LIMITS.summary
      || typeof row.description !== 'string' || !row.description.trim() || row.description.trim().length > CODEX_LIMITS.description
      || !row.fields || typeof row.fields !== 'object' || Array.isArray(row.fields)
      || !Array.isArray(row.tags) || row.tags.length > CODEX_LIMITS.tags
      || !Number.isInteger(row.importance) || (row.importance as number) < 0 || (row.importance as number) > CODEX_LIMITS.importance
      || !Array.isArray(row.evidenceQuotes) || row.evidenceQuotes.length > CODEX_LIMITS.evidenceQuotes
      || row.evidenceQuotes.some(quote => typeof quote !== 'string' || !quote.trim() || quote.trim().length > CODEX_LIMITS.quote)
      || !['verbatim-extraction', 'ai-created-suggestion'].includes(String(row.provenance))
    ) throw ((sfErrorP032, sfErrorP114) => new SfProjectCopyError("/source_f02a4b6b876e32f85584049e", `词条候选 ${sfErrorP032} 字段类型、长度或范围无效。${sfErrorP114}`, {p0: sfErrorP032, p1: sfErrorP114}))(`${(index + 1)}`, `${(Array.isArray(row.tags) && row.tags.length > CODEX_LIMITS.tags ? getProjectCopy().text('/source_de355f03a5abf0a5230b4fb4', { p0: `${(CODEX_LIMITS.tags)}`, p1: `${(row.tags.length)}` }) : '')}`)
    const normalizedName = row.name.trim().toLocaleLowerCase()
    if (names.has(normalizedName)) throw ((sfErrorP031) => new SfProjectCopyError("/source_9aba97cb7a7a1e6943d077d3", `词条候选 ${sfErrorP031} 名称重复。`, {p0: sfErrorP031}))(`${(index + 1)}`)
    names.add(normalizedName)
    const fields: Record<string, string> = {}
    for (const [key, fieldValue] of Object.entries(row.fields as Record<string, unknown>)) {
      const field = fieldDefs.get(key)
      if (!field) throw ((sfErrorP030, sfErrorP113) => new SfProjectCopyError("/source_13590ec5f825f22605f24fbc", `词条候选 ${sfErrorP030} 包含未登记字段 ${sfErrorP113}。`, {p0: sfErrorP030, p1: sfErrorP113}))(`${(index + 1)}`, `${(key)}`)
      if (typeof fieldValue !== 'string' || !fieldValue.trim() || fieldValue.trim().length > CODEX_LIMITS.fieldValue) {
        throw ((sfErrorP029, sfErrorP112) => new SfProjectCopyError("/source_1b69ae6a26d0988c49a5294e", `词条候选 ${sfErrorP029} 字段 ${sfErrorP112} 的值无效。`, {p0: sfErrorP029, p1: sfErrorP112}))(`${(index + 1)}`, `${(key)}`)
      }
      const normalized = fieldValue.trim()
      if (field.type === 'ref') throw ((sfErrorP028, sfErrorP111) => new SfProjectCopyError("/source_38ca502ab26d74761af6a35b", `词条候选 ${sfErrorP028} 不得伪造引用字段 ${sfErrorP111}。`, {p0: sfErrorP028, p1: sfErrorP111}))(`${(index + 1)}`, `${(key)}`)
      if (field.type === 'number' && !Number.isFinite(Number(normalized))) {
        throw ((sfErrorP027, sfErrorP110) => new SfProjectCopyError("/source_ea5dd8fe4c0f85f38d9833fe", `词条候选 ${sfErrorP027} 数值字段 ${sfErrorP110} 无效。`, {p0: sfErrorP027, p1: sfErrorP110}))(`${(index + 1)}`, `${(key)}`)
      }
      if (field.type === 'select' && field.options?.length && !field.options.includes(normalized)) {
        throw ((sfErrorP026, sfErrorP19) => new SfProjectCopyError("/source_9898e300c33e56c2aba18499", `词条候选 ${sfErrorP026} 枚举字段 ${sfErrorP19} 不在登记选项内。`, {p0: sfErrorP026, p1: sfErrorP19}))(`${(index + 1)}`, `${(key)}`)
      }
      fields[key] = normalized
    }
    const tags = row.tags.map((tag, tagIndex) => {
      if (typeof tag !== 'string' || !tag.trim() || tag.trim().length > CODEX_LIMITS.tag) {
        throw ((sfErrorP025, sfErrorP18) => new SfProjectCopyError("/source_4ad8db47330d13c6a4648f61", `词条候选 ${sfErrorP025} 标签 ${sfErrorP18} 无效。`, {p0: sfErrorP025, p1: sfErrorP18}))(`${(index + 1)}`, `${(tagIndex + 1)}`)
      }
      return tag.trim()
    })
    if (new Set(tags.map(tag => tag.toLocaleLowerCase())).size !== tags.length) {
      throw ((sfErrorP024) => new SfProjectCopyError("/source_5c3f93649bdcf45b5ea57790", `词条候选 ${sfErrorP024} 标签重复。`, {p0: sfErrorP024}))(`${(index + 1)}`)
    }
    const evidenceQuotes = (row.evidenceQuotes as string[]).map(quote => quote.trim())
    if (evidencePolicy.operation === 'extract') {
      if (row.provenance !== 'verbatim-extraction' || evidenceQuotes.length < 1) {
        throw ((sfErrorP023) => new SfProjectCopyError("/source_9d0e820f4c39033491dee334", `词条候选 ${sfErrorP023} 缺少逐字抽取来源。`, {p0: sfErrorP023}))(`${(index + 1)}`)
      }
      if (evidenceQuotes.some(quote => !evidencePolicy.sourceText.includes(quote))) {
        throw ((sfErrorP022) => new SfProjectCopyError("/source_cca3181e308b69db5a71e9f2", `词条候选 ${sfErrorP022} 的来源引文不存在于原文。`, {p0: sfErrorP022}))(`${(index + 1)}`)
      }
      if (!evidencePolicy.sourceText.includes(row.name.trim())) {
        throw ((sfErrorP021) => new SfProjectCopyError("/source_572d327dcff3e68a1c14a0e1", `词条候选 ${sfErrorP021} 的名称未在原文中出现。`, {p0: sfErrorP021}))(`${(index + 1)}`)
      }
    } else if (row.provenance !== 'ai-created-suggestion' || evidenceQuotes.length !== 0) {
      throw ((sfErrorP020) => new SfProjectCopyError("/source_4fa5a57a9ad8ae9d0050770f", `词条候选 ${sfErrorP020} 的 AI 新建 provenance 无效。`, {p0: sfErrorP020}))(`${(index + 1)}`)
    }
    return {
      name: row.name.trim(),
      icon: row.icon.trim(),
      summary: row.summary.trim(),
      description: row.description.trim(),
      fields,
      tags,
      importance: row.importance as number,
      evidenceQuotes,
      provenance: row.provenance as ExtractedCodexEntry['provenance'],
    }
  })
}

export function buildCodexExtractPromptFromRegisteredContextV1(input: {
  sourceText: string
  baselineContext: string
  categoryBuiltInKey?: string | null
  instructionLocale?: LangCode
  discoveredNames: readonly string[]
  supplementTags: boolean
}): ChatMessage[] {
  const locale = input.instructionLocale ?? 'zh-CN', t = codexGenerationTranslator(locale)
  const template = usePromptStore.getState().getActive('codex.extract', locale)
  const rendered = renderPrompt(template, {
    ...codexContentTemplateVariablesV1(input.categoryBuiltInKey),
    categoryName: input.baselineContext,
    fieldSchema: t('schemaV1'),
    existingEntries: input.discoveredNames.join(locale === 'zh-CN' ? '、' : ', ') || t('emptyDiscovered'),
    supplementTags: input.supplementTags ? t('yes') : t('no'),
    sourceText: input.sourceText,
  }, { locale }).messages
  return [{
    role: 'system',
    content: t('hardExtract') + t('limits', CODEX_LIMIT_MESSAGE_VALUES),
  }, ...rendered]
}

export function readCodexExtractPromptTemplateSnapshotV1(locale: LangCode = 'zh-CN') {
  const template = usePromptStore.getState().getActive('codex.extract', locale)
  return {
    moduleKey: template.moduleKey,
    systemPrompt: template.systemPrompt,
    userPromptTemplate: template.userPromptTemplate,
    variables: template.variables,
    modelOverride: template.modelOverride ?? null,
    examples: template.examples ?? null,
    parameters: template.parameters ?? null,
  }
}

export function buildCodexEnrichPromptFromRegisteredContextV1(input: {
  baselineContext: string
  categoryBuiltInKey?: string | null
  instructionLocale?: LangCode
  worldContext: string
  authorRequest: string
  supplementTags: boolean
}): ChatMessage[] {
  const locale = input.instructionLocale ?? 'zh-CN', t = codexGenerationTranslator(locale)
  const template = usePromptStore.getState().getActive('codex.enrich', locale)
  const rendered = renderPrompt(template, {
    ...codexContentTemplateVariablesV1(input.categoryBuiltInKey),
    baselineContext: input.baselineContext,
    worldContext: input.worldContext,
    authorRequest: input.authorRequest,
    supplementTags: input.supplementTags ? t('yes') : t('no'),
  }, { locale }).messages
  return [{
    role: 'system',
    content: t('hardEnrich') + t('limits', CODEX_LIMIT_MESSAGE_VALUES),
  }, ...rendered]
}

export function readCodexEnrichPromptTemplateSnapshotV1(locale: LangCode = 'zh-CN') {
  const template = usePromptStore.getState().getActive('codex.enrich', locale)
  return {
    moduleKey: template.moduleKey,
    systemPrompt: template.systemPrompt,
    userPromptTemplate: template.userPromptTemplate,
    variables: template.variables,
    modelOverride: template.modelOverride ?? null,
    examples: template.examples ?? null,
    parameters: template.parameters ?? null,
  }
}

/** HARNESS-62: existing location text must come from the Context Gateway. */
export function buildLocationExtractPromptFromContext(
  chapterText: string,
  existingLocationContext: string,
  discoveredNames: string[],
  locale: LangCode = getLang(),
): ChatMessage[] {
  const copy = getProjectCopy(locale)
  const template = usePromptStore.getState().getActive('location.extract', locale)
  return renderPrompt(template, {
    sourceText: chapterText,
    existingEntries: [
      existingLocationContext || copy.text('/source_0d410f24528052f2021de382'),
      discoveredNames.length ? copy.text('/source_6c646b66060e99c4059203c1', { p0: discoveredNames.join(locale === 'zh-CN' ? '、' : ', ') }) : '',
    ].filter(Boolean).join('\n\n'),
    allowedTags: ALL_LOCATION_TAGS.map(tag => locationTagLabel(locale, tag)).join(locale === 'zh-CN' ? '、' : ', '),
  }, { locale }).messages
}

export function buildLocationExtractPromptTemplateProbeV1(): ChatMessage[] {
  return buildLocationExtractPromptFromContext('__CHAPTER_SOURCE__', '__LOCATION_CONTEXT__', ['__DISCOVERED__'])
}

export function readLocationExtractPromptTemplateSnapshotV1(locale: LangCode = getLang()) {
  const template = usePromptStore.getState().getActive('location.extract', locale)
  return {
    moduleKey: template.moduleKey,
    systemPrompt: template.systemPrompt,
    userPromptTemplate: template.userPromptTemplate,
    variables: template.variables,
    modelOverride: template.modelOverride ?? null,
    examples: template.examples ?? null,
    parameters: template.parameters ?? null,
  }
}

export function parseLocations(raw: string, locale?: LangCode): ExtractedLocation[] {
  let source = raw.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    throw new SfProjectCopyError("/source_cf56107c4572b34c0483d7ea", '地点提取输出不是有效 JSON。')
  }
  if (!Array.isArray(parsed)) throw new SfProjectCopyError("/source_39132a7126e8030d43828722", '地点提取输出必须是 JSON 数组。')
  // Decode only newly generated choices. Checkpoints use the canonical parser.
  const choices = locale && locale !== 'zh-CN'
    ? new Map(ALL_LOCATION_TAGS.map(tag => [locationTagLabel(locale, tag), tag]))
    : undefined
  const tagOrder = new Map<string, number>(ALL_LOCATION_TAGS.map((tag, index) => [tag, index]))
  return parsed.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP019) => new SfProjectCopyError("/source_f86eb0c7acb31e05176f3cff", `地点候选 ${sfErrorP019} 不是对象。`, {p0: sfErrorP019}))(`${(index + 1)}`)
    }
    const row = value as Record<string, unknown>
    const keys = ['name', 'tags', 'description', 'significance'] as const
    if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key as typeof keys[number]))) {
      throw ((sfErrorP018) => new SfProjectCopyError("/source_8b9998e658e78386268a8999", `地点候选 ${sfErrorP018} 字段不在允许闭集。`, {p0: sfErrorP018}))(`${(index + 1)}`)
    }
    if (
      typeof row.name !== 'string' || !row.name.trim() || row.name.trim().length > 120
      || typeof row.description !== 'string' || row.description.trim().length > 2_000
      || typeof row.significance !== 'string' || row.significance.trim().length > 2_000
      || (!row.description.trim() && !row.significance.trim())
      || !Array.isArray(row.tags)
    ) throw ((sfErrorP017) => new SfProjectCopyError("/source_1f6fb857e1d85afd9e7b7d55", `地点候选 ${sfErrorP017} 字段类型、长度或必需内容无效。`, {p0: sfErrorP017}))(`${(index + 1)}`)
    let tags: LocationTag[]
    try { tags = parseLocationTagsV1(choices ? row.tags.map(tag => choices.get(tag) ?? tag) : row.tags) }
    catch (error) {
      if (!(error instanceof LocationTagsParseError)) throw error
      throw new SfProjectCopyError('/source_1b9d14b6fccfa9bb6217bbbc', `地点候选 ${index + 1} ${error.message}`,
        { p0: index + 1, p1: error.reason })
    }
    return {
      name: row.name.trim(),
      tags: [...tags].sort((left, right) => tagOrder.get(left)! - tagOrder.get(right)!),
      description: row.description.trim(),
      significance: row.significance.trim(),
    }
  })
}

export { splitExtractionText }

/** V2 retains field/type/provenance constraints without application content quotas.
 * Only the exact actually sent original range can ground names and quotes. */
function parseCodexEntriesCoreV2(
  raw: string,
  allowedFields: readonly string[] | readonly CodexFieldDef[],
  evidencePolicy: { operation: 'extract' | 'enrich'; sourceText: string; supplementTags?: boolean; verifiedProgressNames?: readonly string[] },
  authorDraft: boolean,
): ExtractedCodexEntry[] {
  const source = wholeJSONContainerTextV1(raw, getProjectCopy().text('/source_80cc7dcadabba3e7225eaeee'))
  let parsed: unknown
  try {
    parsed = JSON.parse(source)
  } catch {
    throw new SfProjectCopyError("/source_5fba123332fe029d8df55f9c", '词条提取输出不是严格 JSON。')
  }
  if (!Array.isArray(parsed)) throw new SfProjectCopyError("/source_2a5bbdb02ae0088da673609e", '词条提取输出必须是 JSON 数组。')
  const fieldDefs = new Map<string, CodexFieldDef>()
  for (const value of allowedFields) {
    const field = typeof value === 'string' ? { key: value, label: value, type: 'text' as const } : value
    fieldDefs.set(field.key, field)
  }
  const exactKeys = [
    'name', 'icon', 'summary', 'description', 'fields', 'tags', 'importance',
    'evidenceQuotes', 'provenance',
  ] as const
  const names = new Set<string>()
  return parsed.map((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP015) => new SfProjectCopyError("/source_d85aaff34b20480c6689a28c", `词条候选 ${sfErrorP015} 不是对象。`, {p0: sfErrorP015}))(`${(index + 1)}`)
    }
    const row = value as Record<string, unknown>
    const requiredKeys = exactKeys.filter(key => key !== 'evidenceQuotes')
    if (requiredKeys.some(key => !Object.prototype.hasOwnProperty.call(row, key))
      || Object.keys(row).some(key => !exactKeys.includes(key as typeof exactKeys[number]))) {
      throw ((sfErrorP014) => new SfProjectCopyError("/source_ef341ab3e4c8b51ec119233f", `词条候选 ${sfErrorP014} 字段不在允许闭集。`, {p0: sfErrorP014}))(`${(index + 1)}`)
    }
    if (
      typeof row.name !== 'string' || !row.name.trim()
      || typeof row.icon !== 'string'
      || typeof row.summary !== 'string' || !row.summary.trim()
      || typeof row.description !== 'string' || !row.description.trim()
      || !row.fields || typeof row.fields !== 'object' || Array.isArray(row.fields)
      || !Array.isArray(row.tags)
      || !Number.isInteger(row.importance) || (row.importance as number) < 0 || (row.importance as number) > CODEX_LIMITS.importance
      || (row.evidenceQuotes !== undefined && (!Array.isArray(row.evidenceQuotes)
        || row.evidenceQuotes.some(quote => typeof quote !== 'string' || !quote.trim())))
      || !['verbatim-extraction', 'ai-created-suggestion'].includes(String(row.provenance))
    ) throw ((sfErrorP013) => new SfProjectCopyError("/source_d8213d7dab830edb492c2688", `词条候选 ${sfErrorP013} 字段类型或范围无效。`, {p0: sfErrorP013}))(`${(index + 1)}`)
    const normalizedName = row.name.trim().toLocaleLowerCase()
    if (names.has(normalizedName)) throw ((sfErrorP012) => new SfProjectCopyError("/source_9aba97cb7a7a1e6943d077d3", `词条候选 ${sfErrorP012} 名称重复。`, {p0: sfErrorP012}))(`${(index + 1)}`)
    names.add(normalizedName)
    const fields: Record<string, string> = {}
    for (const [key, fieldValue] of Object.entries(row.fields as Record<string, unknown>)) {
      const field = fieldDefs.get(key)
      if (!field) throw ((sfErrorP011, sfErrorP16) => new SfProjectCopyError("/source_13590ec5f825f22605f24fbc", `词条候选 ${sfErrorP011} 包含未登记字段 ${sfErrorP16}。`, {p0: sfErrorP011, p1: sfErrorP16}))(`${(index + 1)}`, `${(key)}`)
      if (typeof fieldValue !== 'string' || !fieldValue.trim()) {
        throw ((sfErrorP010, sfErrorP15) => new SfProjectCopyError("/source_1b69ae6a26d0988c49a5294e", `词条候选 ${sfErrorP010} 字段 ${sfErrorP15} 的值无效。`, {p0: sfErrorP010, p1: sfErrorP15}))(`${(index + 1)}`, `${(key)}`)
      }
      const normalized = fieldValue.trim()
      if (field.type === 'ref') throw ((sfErrorP09, sfErrorP14) => new SfProjectCopyError("/source_38ca502ab26d74761af6a35b", `词条候选 ${sfErrorP09} 不得伪造引用字段 ${sfErrorP14}。`, {p0: sfErrorP09, p1: sfErrorP14}))(`${(index + 1)}`, `${(key)}`)
      if (field.type === 'number' && !Number.isFinite(Number(normalized))) {
        throw ((sfErrorP08, sfErrorP13) => new SfProjectCopyError("/source_ea5dd8fe4c0f85f38d9833fe", `词条候选 ${sfErrorP08} 数值字段 ${sfErrorP13} 无效。`, {p0: sfErrorP08, p1: sfErrorP13}))(`${(index + 1)}`, `${(key)}`)
      }
      if (field.type === 'select' && field.options?.length && !field.options.includes(normalized)) {
        throw ((sfErrorP07, sfErrorP12) => new SfProjectCopyError("/source_9898e300c33e56c2aba18499", `词条候选 ${sfErrorP07} 枚举字段 ${sfErrorP12} 不在登记选项内。`, {p0: sfErrorP07, p1: sfErrorP12}))(`${(index + 1)}`, `${(key)}`)
      }
      fields[key] = normalized
    }
    const tags = row.tags.map((tag, tagIndex) => {
      if (typeof tag !== 'string' || !tag.trim()) {
        throw ((sfErrorP06, sfErrorP1) => new SfProjectCopyError("/source_4ad8db47330d13c6a4648f61", `词条候选 ${sfErrorP06} 标签 ${sfErrorP1} 无效。`, {p0: sfErrorP06, p1: sfErrorP1}))(`${(index + 1)}`, `${(tagIndex + 1)}`)
      }
      return tag.trim()
    })
    if (new Set(tags.map(tag => tag.toLocaleLowerCase())).size !== tags.length) {
      throw ((sfErrorP05) => new SfProjectCopyError("/source_5c3f93649bdcf45b5ea57790", `词条候选 ${sfErrorP05} 标签重复。`, {p0: sfErrorP05}))(`${(index + 1)}`)
    }
    if (evidencePolicy.supplementTags === false && tags.length) throw new SfProjectCopyError("/source_8b27a433581130ac398d615e", '作者未启用补充标签。')
    const evidenceQuotes = ((row.evidenceQuotes ?? []) as string[]).map(quote => quote.trim())
    if (evidencePolicy.operation === 'extract') {
      if (row.provenance !== 'verbatim-extraction') {
        throw ((sfErrorP04) => new SfProjectCopyError("/source_9d0e820f4c39033491dee334", `词条候选 ${sfErrorP04} 缺少逐字抽取来源。`, {p0: sfErrorP04}))(`${(index + 1)}`)
      }
      if (evidenceQuotes.some(quote => !evidencePolicy.sourceText.includes(quote))) {
        throw ((sfErrorP03) => new SfProjectCopyError("/source_cca3181e308b69db5a71e9f2", `词条候选 ${sfErrorP03} 的来源引文不存在于原文。`, {p0: sfErrorP03}))(`${(index + 1)}`)
      }
      if (!authorDraft && !evidencePolicy.sourceText.includes(row.name.trim()) && !evidencePolicy.verifiedProgressNames?.includes(row.name.trim())) {
        throw ((sfErrorP02) => new SfProjectCopyError("/source_572d327dcff3e68a1c14a0e1", `词条候选 ${sfErrorP02} 的名称未在原文中出现。`, {p0: sfErrorP02}))(`${(index + 1)}`)
      }
    } else if (row.provenance !== 'ai-created-suggestion' || evidenceQuotes.length !== 0) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_4fa5a57a9ad8ae9d0050770f", `词条候选 ${sfErrorP0} 的 AI 新建 provenance 无效。`, {p0: sfErrorP0}))(`${(index + 1)}`)
    }
    return {
      name: row.name.trim(),
      icon: row.icon.trim(),
      summary: row.summary.trim(),
      description: row.description.trim(),
      fields,
      tags,
      importance: row.importance as number,
      evidenceQuotes,
      provenance: row.provenance as ExtractedCodexEntry['provenance'],
    }
  })
}

export function parseCodexEntriesStrictV2(
  raw: string, fields: readonly string[] | readonly CodexFieldDef[],
  policy: { operation: 'extract' | 'enrich'; sourceText: string; supplementTags?: boolean; verifiedProgressNames?: readonly string[] },
): ExtractedCodexEntry[] { return parseCodexEntriesCoreV2(raw, fields, policy, false) }

/** Author edits are a separate manual draft, never a rewritten model identity.
 * Renames may differ, while supplied quotes must still belong to original text. */
export function parseCodexAuthorDraftV2(
  raw: string, fields: readonly CodexFieldDef[], policy: { sourceText: string; supplementTags: boolean },
): ExtractedCodexEntry[] { return parseCodexEntriesCoreV2(raw, fields, { sourceText: policy.sourceText, operation: 'extract' }, true) }

/** Array-root schema stays on the provider already supporting that protocol.
 * No retry without schema, maxLength/maxItems quota, or json_object coercion. */
export function codexEntryTransportOptionsV2(
  config: Pick<AIConfig, 'provider' | 'model'> | undefined,
  fields: readonly CodexFieldDef[],
  policy: { operation: 'extract' | 'enrich'; supplementTags: boolean },
): ChatRequestOptions | undefined {
  if (config?.provider !== 'agnes' || config.model !== 'agnes-2.5-flash') return undefined
  const text = { type: 'string', minLength: 1 }
  const properties = Object.fromEntries(fields.filter(field => field.type !== 'ref').map(field => [field.key, {
    ...text,
    ...(field.type === 'select' && field.options?.length ? { enum: [...field.options] } : {}),
    ...(field.type === 'number' ? { pattern: '^[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][+-]?\\d+)?$' } : {}),
  }]))
  return { thinkingMode: 'disabled', jsonSchema: { name: 'storyforge_codex_entries_v2', strict: true, schema: {
    type: 'array', items: { type: 'object', additionalProperties: false,
      required: ['name', 'icon', 'summary', 'description', 'fields', 'tags', 'importance', 'provenance'],
      properties: {
        name: text, icon: { type: 'string' }, summary: text, description: text,
        fields: { type: 'object', additionalProperties: false, properties },
        tags: { type: 'array', uniqueItems: true, items: text,
          ...(policy.supplementTags ? {} : { maxItems: 0 }) },
        importance: { type: 'integer', minimum: 0, maximum: 5 },
        evidenceQuotes: { type: 'array', items: text,
          ...(policy.operation === 'extract' ? {} : { maxItems: 0 }) },
        provenance: { type: 'string', enum: [policy.operation === 'extract' ? 'verbatim-extraction' : 'ai-created-suggestion'] },
      },
    },
  } } }
}

export function buildCodexExtractPromptFromRegisteredContextV2(input: {
  sourceText: string
  baselineContext: string
  categoryBuiltInKey?: string | null
  instructionLocale?: LangCode
  supplementTags: boolean
  progressContext?: string
  productionPolicy?: boolean
}): ChatMessage[] {
  const locale = input.instructionLocale ?? 'zh-CN', t = codexGenerationTranslator(locale)
  const template = usePromptStore.getState().getActive('codex.extract', locale)
  const messages = renderPrompt(template, {
    ...codexContentTemplateVariablesV1(input.categoryBuiltInKey),
    categoryName: input.baselineContext,
    fieldSchema: t('schemaV2'),
    existingEntries: input.progressContext ?? t('defaultNames'),
    supplementTags: input.supplementTags ? t('yes') : t('no'), sourceText: input.sourceText,
  }, { locale }).messages
  if (input.productionPolicy) {
    const system = messages.filter(message => message.role === 'system').map(message => message.content)
    if (input.progressContext) system.push(t('progressLead') + input.progressContext)
    system.push(t('productionPolicy'))
    system.push(t('productionOutput'))
    system.push(t('productionStrict'))
    system.push(t('productionExample'))
    // Keep the author instructions and complete production contract together
    // in the leading system message; original user material stays unchanged.
    return [{ role: 'system', content: system.join('\n\n') }, ...messages.filter(message => message.role !== 'system')]
  }
  return [...messages, { role: 'system', content: t('legacyV2') }]
}
