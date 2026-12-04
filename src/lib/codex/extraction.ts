import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { CodexCategory, CodexEntry, CodexFieldDef } from '../types/codex'
import { filterCodexEntriesByWorld, parseFieldSchema } from '../types/codex'
import type { WorkspaceScope } from '../types/world-ownership'
import { readOwnedRows } from '../workspace/scope'
import type { LangCode } from '../../i18n/catalog'
import { codexGenerationTranslator, prepareCodexGenerationLocale } from '../../i18n/codex-generation'
import { codexFieldPresentation } from '../../i18n/codex-fields'
import { codexCategoryDisplayName } from '../../i18n/codex-ui'
import { BUILTIN_CATEGORIES } from '../types/codex'

export interface CodexExtractionCategoryV1 {
  id: number
  ragDocumentId: string
  name: string
  icon: string
  domain: CodexCategory['domain']
  builtInKey: string | null
  fieldSchema: string
  fields: CodexFieldDef[]
  updatedAt: number
}

export interface CodexExtractionEntryV1 {
  id: number
  ragDocumentId: string
  categoryId: number
  name: string
  icon: string
  summary: string
  description: string
  fields: string
  refs: string
  tags: string
  importance: number
  cultivationSystemId: number | null
  cultivationStageId: string | null
  importantLocationId: number | null
  origin: NonNullable<CodexEntry['origin']>
  sourceEvidenceQuotes: string
  sourceContentHash: string
  producerRunId: number | null
  producerCandidateHash: string | null
  order: number
  worldGroupId: number | null
  worldId: number
  createdAt: number
  updatedAt: number
}

export interface CodexExtractionBaselineV1 {
  category: CodexExtractionCategoryV1
  entries: CodexExtractionEntryV1[]
}

function assertFieldSchema(fields: CodexFieldDef[]): void {
  const keys = new Set<string>()
  for (const [index, field] of fields.entries()) {
    if (
      !field || typeof field !== 'object'
      || typeof field.key !== 'string' || !field.key.trim() || field.key.length > 80
      || typeof field.label !== 'string' || !field.label.trim() || field.label.length > 120
      || !['text', 'longtext', 'select', 'number', 'ref'].includes(field.type)
      || keys.has(field.key)
      || (field.options != null && (!Array.isArray(field.options) || field.options.some(option => typeof option !== 'string')))
    ) throw ((sfErrorP0) => new SfProjectCopyError("/source_5fa5fe2690044848a15e9982", `Codex 分类字段 schema 第 ${sfErrorP0} 项无效。`, {p0: sfErrorP0}))(`${(index + 1)}`)
    keys.add(field.key)
  }
}

function categorySnapshot(row: CodexCategory & { id: number }): CodexExtractionCategoryV1 {
  const fields = parseFieldSchema(row.fieldSchema)
  assertFieldSchema(fields)
  return {
    id: row.id,
    ragDocumentId: row.ragDocumentId ?? '',
    name: row.name,
    icon: row.icon ?? '',
    domain: row.domain,
    builtInKey: row.builtInKey ?? null,
    fieldSchema: row.fieldSchema,
    fields,
    updatedAt: row.updatedAt,
  }
}

function entrySnapshot(row: CodexEntry & { id: number }): CodexExtractionEntryV1 {
  return {
    id: row.id,
    ragDocumentId: row.ragDocumentId ?? '',
    categoryId: row.categoryId,
    name: row.name,
    icon: row.icon ?? '',
    summary: row.summary ?? '',
    description: row.description ?? '',
    fields: row.fields ?? '{}',
    refs: row.refs ?? '{}',
    tags: row.tags ?? '[]',
    importance: row.importance ?? 0,
    cultivationSystemId: row.cultivationSystemId ?? null,
    cultivationStageId: row.cultivationStageId ?? null,
    importantLocationId: row.importantLocationId ?? null,
    origin: row.origin ?? 'manual',
    sourceEvidenceQuotes: row.sourceEvidenceQuotes ?? '[]',
    sourceContentHash: row.sourceContentHash ?? '',
    producerRunId: row.producerRunId ?? null,
    producerCandidateHash: row.producerCandidateHash ?? null,
    order: row.order,
    worldGroupId: row.worldGroupId ?? null,
    worldId: Number((row as unknown as Record<string, unknown>).worldId),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

export async function readCodexExtractionBaselineV1(input: {
  scope: WorkspaceScope
  categoryId: number
  worldGroupId: number | null
}): Promise<CodexExtractionBaselineV1> {
  const [categories, entries] = await Promise.all([
    readOwnedRows<CodexCategory>(input.scope, 'codexCategories', { owner: 'world' }),
    readOwnedRows<CodexEntry>(input.scope, 'codexEntries', { owner: 'world' }),
  ])
  const category = categories.find(row => row.id === input.categoryId)
  if (!category?.id) throw new SfProjectCopyError("/source_a7b3e0672d1ee4b59c7b0302", '目标 Codex 分类不存在或不属于当前 World。')
  const scoped = filterCodexEntriesByWorld(entries, input.worldGroupId)
    .filter(row => row.id != null && row.categoryId === input.categoryId)
    .map(row => entrySnapshot(row as CodexEntry & { id: number }))
    .sort((left, right) => left.order - right.order || left.id - right.id)
  return { category: categorySnapshot(category as CodexCategory & { id: number }), entries: scoped }
}

export function codexExtractionCategoryDisplayNameV1(locale: LangCode, category: Pick<CodexExtractionCategoryV1, 'name' | 'builtInKey'>): string {
  return codexCategoryDisplayName(locale, { name: category.name,
    builtInKey: BUILTIN_CATEGORIES.find(seed => seed.builtInKey === category.builtInKey)?.builtInKey })
}

export function formatCodexExtractionBaselineV1(baseline: CodexExtractionBaselineV1, locale?: LangCode): string {
  const language = locale ?? 'zh-CN', t = codexGenerationTranslator(language)
  const category = { name: baseline.category.name, builtInKey: BUILTIN_CATEGORIES.find(seed => seed.builtInKey === baseline.category.builtInKey)?.builtInKey }
  const display = (field: CodexFieldDef) => locale === undefined
    ? { label: field.label, optionLabel: (value: string) => value } : codexFieldPresentation(language, category, field)
  const schema = baseline.category.fields.filter(field => field.type !== 'ref').map(field => ({
    key: field.key, label: display(field).label, type: field.type, options: field.options ?? [],
    ...(locale !== undefined && field.type === 'select' ? { optionLabels: Object.fromEntries((field.options ?? []).map(value => [value, display(field).optionLabel(value)])) } : {}),
  }))
  return [
    t('baselineTitle'),
    t('baselineCategory', { name: locale === undefined ? baseline.category.name : codexExtractionCategoryDisplayNameV1(language, baseline.category) }),
    t('baselineFields', { schema: JSON.stringify(schema) }),
    t('baselineRefs', { schema: JSON.stringify(baseline.category.fields.filter(field => field.type === 'ref').map(field => ({ key: field.key, label: display(field).label }))) }),
    t('baselineExisting', { names: baseline.entries.length ? baseline.entries.map(entry => entry.name).join(language === 'zh-CN' ? '、' : ', ') : t('none') }),
    ...(locale !== undefined && schema.some(field => field.type === 'select') ? [t('optionProtocol')] : []),
  ].join('\n')
}

export async function readCodexExtractionBaselineContextV1(input: {
  scope: WorkspaceScope
  categoryId: number
  worldGroupId: number | null
  locale?: LangCode
}): Promise<string> {
  if (input.locale !== undefined) await prepareCodexGenerationLocale(input.locale)
  return formatCodexExtractionBaselineV1(await readCodexExtractionBaselineV1(input), input.locale)
}
