import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import { codexFieldPresentation } from '../../i18n/codex-fields'
import { codexCategoryDisplayName } from '../../i18n/codex-ui'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import { adopt, adoptionTransactionTablesV1 } from '../registry/adopt'
import {
  BUILTIN_CATEGORIES,
  parseEntryFields,
  parseFieldSchema,
  type CodexCategory,
  type CodexDomain,
  type CodexEntry,
  type CodexFieldDef,
} from '../types/codex'
import type { CodexImportCandidate } from '../types/import-session-data'
import { useCodexStore } from '../../stores/codex'
import { readOwnedRows, readWorkContentRevisionRowsInTransactionV1, resolveScope, resolveScopeLike, scopeTransactionTables,
  type WorkspaceScopeLike } from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'

export interface CodexImportCategoryOption {
  ref: string
  categoryId: number
  domain: CodexDomain
  label: string
  /** Only the live review dialog needs the hierarchy. Never added to a model or adoption catalog. */
  displayPath?: readonly Pick<CodexCategory, 'name' | 'builtInKey'>[]
  fields: CodexFieldDef[]
}

export interface CodexImportApplyResult {
  imported: number
  updated: number
  skipped: number
  errors: string[]
}

interface CodexImportCommitV1 {
  tables: Table[]
  assertCurrent(transaction: Transaction): Promise<void>
  record(result: CodexImportApplyResult, writtenIds: readonly number[], transaction: Transaction): Promise<void>
}

function normalizeName(value: string): string {
  return value.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
}

/** cyrb53 的确定性 53-bit 文本 token；不含本地数据库 ID。 */
function stableToken(value: string): string {
  let h1 = 0xdeadbeef ^ value.length
  let h2 = 0x41c6ce57 ^ value.length
  for (let i = 0, ch; i < value.length; i++) {
    ch = value.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507)
    ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507)
    ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

function categoryPath(category: CodexCategory, byId: ReadonlyMap<number, CodexCategory>) {
  const parts = [category]
  const visited = new Set<number>()
  let parentId = category.parentId
  while (parentId != null && !visited.has(parentId)) {
    visited.add(parentId)
    const parent = byId.get(parentId)
    if (!parent) break
    parts.unshift(parent)
    parentId = parent.parentId
  }
  return parts
}

export function buildCodexImportCategoryOptions(
  categories: readonly CodexCategory[],
  locale?: LangCode,
  includeDisplayPath = false,
): CodexImportCategoryOption[] {
  const byId = new Map(
    categories
      .filter((category): category is CodexCategory & { id: number } => category.id != null)
      .map(category => [category.id, category]),
  )
  const options = categories
    .filter((category): category is CodexCategory & { id: number } => category.id != null)
    .filter(category => !category.hidden)
    .map(category => {
      const parts = categoryPath(category, byId)
      const path = parts.map(part => part.name.trim()).filter(Boolean).join(' / ')
      const ref = category.builtInKey
        ? `builtin:${category.builtInKey}`
        : `custom:${category.domain}:${stableToken(`${category.domain}:${path}`)}`
      return {
        ref,
        categoryId: category.id,
        domain: category.domain,
        label: path,
        ...(includeDisplayPath ? { displayPath: parts.map(({ name, builtInKey }) => ({ name, builtInKey })) } : {}),
        fields: parseFieldSchema(category.fieldSchema),
      }
    })
    .sort((left, right) =>
      left.domain.localeCompare(right.domain) || left.label.localeCompare(right.label, 'zh-CN'))
  // Custom references and catalog order are derived from the original path.
  // Only the label in a model-facing catalog uses translated built-in names.
  if (!locale || locale === 'zh-CN') return options
  return options.map(option => ({ ...option, label: categoryPath(byId.get(option.categoryId)!, byId)
    .map(part => codexCategoryDisplayName(locale, part).trim()).filter(Boolean).join(' / ') }))
}

/** Translate only built-in choices on the wire. Custom labels have priority
 * in case an author adds an option identical to a translated built-in. */
function importChoiceLabels(ref: string, field: CodexFieldDef, locale?: LangCode): string[] {
  const values = field.options ?? []
  if (!locale || locale === 'zh-CN' || !ref.startsWith('builtin:')) return values
  const seed = BUILTIN_CATEGORIES.find(category => 'builtin:' + category.builtInKey === ref)
  if (!seed) return values
  const display = codexFieldPresentation(locale, seed, field)
  const labels = values.map(value => display.optionLabel(value))
  return labels.map((label, i) => label === values[i] || (!values.includes(label) && labels.indexOf(label) === labels.lastIndexOf(label))
    ? label : `${label} [${field.key}:${i}]`)
}

export function formatCodexImportCatalog(options: readonly Pick<CodexImportCategoryOption, 'ref' | 'label' | 'fields'>[], locale?: LangCode): string {
  return options.map(option => {
    const fields = option.fields
      .filter(field => field.type !== 'ref')
      .map(field => {
        const choices = field.type === 'select' && field.options?.length
          ? `(${importChoiceLabels(option.ref, field, locale).join('|')})`
          : ''
        return `${field.key}${choices}`
      })
    const none = () => formatProjectCopyText(locale, '/source_0193b9e6f777d7fa3d073be9', '无')
    return `- ${option.ref}｜${option.label}｜fields:${fields.join(',') || none()}`
  }).join('\n')
}

function cleanText(value: unknown, _maxLength: number): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeCandidateFields(
  raw: unknown,
  option: Pick<CodexImportCategoryOption, 'ref' | 'fields'>,
  locale?: LangCode,
): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const source = raw as Record<string, unknown>
  const allowed = new Map(option.fields
    .filter(field => field.type !== 'ref')
    .map(field => [field.key, field]))
  const output: Record<string, string> = {}
  for (const [key, value] of Object.entries(source)) {
    const definition = allowed.get(key)
    if (!definition || (typeof value !== 'string' && typeof value !== 'number')) continue
    const text = String(value).trim()
    if (!text) continue
    if (definition.type === 'select' && definition.options?.length && !definition.options.includes(text)) {
      const index = importChoiceLabels(option.ref, definition, locale).indexOf(text)
      if (index >= 0) output[key] = definition.options[index]
      continue
    }
    output[key] = text
  }
  return output
}

/**
 * 把单块 AI 输出变成可信候选。没有当前目录分类或没有逐字证据的条目直接拒绝。
 */
export function normalizeCodexImportCandidates(
  raw: unknown,
  sourceText: string,
  chunkIndex: number,
  options: readonly Pick<CodexImportCategoryOption, 'ref' | 'fields'>[],
  locale?: LangCode,
): CodexImportCandidate[] {
  if (!Array.isArray(raw)) return []
  const byRef = new Map(options.map(option => [option.ref, option]))
  const output: CodexImportCandidate[] = []

  for (const value of raw) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    const item = value as Record<string, unknown>
    const categoryRef = cleanText(item.categoryRef, 160)
    const option = byRef.get(categoryRef)
    const name = cleanText(item.name, 120)
    const rawQuote = cleanText(item.evidenceQuote, 400)
    if (!option || !name || rawQuote.length < 2 || !sourceText.includes(rawQuote)) continue
    const quote = rawQuote
    const rawConfidence = Number(item.confidence)
    const confidence = Number.isFinite(rawConfidence)
      ? Math.min(1, Math.max(0, rawConfidence))
      : 0.5
    const tags = Array.isArray(item.tags)
      ? [...new Set(item.tags
          .filter((tag): tag is string => typeof tag === 'string')
          .map(tag => tag.trim())
          .filter(Boolean))]
      : []
    output.push({
      categoryRef,
      name,
      summary: cleanText(item.summary, 500),
      description: cleanText(item.description, 5000),
      fields: normalizeCandidateFields(item.fields, option, locale),
      tags,
      confidence,
      evidence: [{ chunkIndex, quote }],
    })
  }
  return mergeCodexImportCandidates([], output)
}

function preferLonger(left: string, right: string): string {
  return right.trim().length > left.trim().length ? right : left
}

export function mergeCodexImportCandidates(
  existing: readonly CodexImportCandidate[],
  incoming: readonly CodexImportCandidate[],
): CodexImportCandidate[] {
  const output = existing.map(candidate => ({
    ...candidate,
    fields: { ...candidate.fields },
    tags: [...candidate.tags],
    evidence: [...candidate.evidence],
  }))
  const byKey = new Map(output.map((candidate, index) => [
    `${candidate.categoryRef}\u0000${normalizeName(candidate.name)}`,
    index,
  ]))

  for (const candidate of incoming) {
    const key = `${candidate.categoryRef}\u0000${normalizeName(candidate.name)}`
    const index = byKey.get(key)
    if (index == null) {
      byKey.set(key, output.length)
      output.push({
        ...candidate,
        fields: { ...candidate.fields },
        tags: [...candidate.tags],
        evidence: [...candidate.evidence],
      })
      continue
    }
    const current = output[index]
    current.summary = preferLonger(current.summary, candidate.summary)
    current.description = preferLonger(current.description, candidate.description)
    current.confidence = Math.max(current.confidence, candidate.confidence)
    current.tags = [...new Set([...current.tags, ...candidate.tags])]
    for (const [field, text] of Object.entries(candidate.fields)) {
      current.fields[field] = preferLonger(current.fields[field] || '', text)
    }
    const evidenceKeys = new Set(current.evidence.map(item => `${item.chunkIndex}:${item.quote}`))
    for (const evidence of candidate.evidence) {
      const evidenceKey = `${evidence.chunkIndex}:${evidence.quote}`
      if (!evidenceKeys.has(evidenceKey)) {
        evidenceKeys.add(evidenceKey)
        current.evidence.push(evidence)
      }
    }
  }
  return output
}

function parseStringArray(value: string | undefined): string[] {
  try {
    const parsed = JSON.parse(value || '[]')
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === 'string') : []
  } catch {
    return []
  }
}

/**
 * 作者确认后的唯一落库入口。候选仍需重新按当前目录解析、裁剪字段和校验世界作用域。
 */
export async function applyCodexImportCandidates(args: {
  locale?: LangCode
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  candidates: readonly CodexImportCandidate[]
}, commit?: CodexImportCommitV1): Promise<CodexImportApplyResult> {
  const workspaceScope = await resolveScope({ projectId: args.projectId, scope: args.scope })
  if (!commit) await useCodexStore.getState().ensureBuiltIns(workspaceScope)
  const result: CodexImportApplyResult = { imported: 0, updated: 0, skipped: 0, errors: [] }
  const writtenIds: number[] = []

  const tables = commit ? scopeTransactionTables(...adoptionTransactionTablesV1('codexEntries', undefined, { callerOwned: true }), ...commit.tables)
    : scopeTransactionTables(db.codexCategories, db.codexEntries)
  await db.transaction('rw', tables, async transaction => {
    const adoption = commit && { transaction, bindDocumentCodexTransaction: true as const }
    if (commit) await Dexie.Promise.resolve(commit.assertCurrent(transaction))
    const [categories, existingEntries] = await Dexie.Promise.all([
      readWorkContentRevisionRowsInTransactionV1<CodexCategory>(transaction, workspaceScope, 'codexCategories', { owner: 'world' }),
      readWorkContentRevisionRowsInTransactionV1<CodexEntry>(transaction, workspaceScope, 'codexEntries', { owner: 'world' }),
    ])
    const options = buildCodexImportCategoryOptions(categories)
    const byRef = new Map(options.map(option => [option.ref, option]))
    for (const candidate of mergeCodexImportCandidates([], args.candidates)) {
      const option = byRef.get(candidate.categoryRef)
      if (!option) {
        result.skipped++
        result.errors.push(((p0) => formatProjectCopyText(args.locale, '/source_c5072d3a3f336c1a8360b4fe', `「${p0}」的分类已不存在`, { p0 }))(`${(candidate.name)}`))
        continue
      }
      const name = candidate.name.trim()
      if (!name || candidate.evidence.length === 0) {
        result.skipped++
        result.errors.push(formatProjectCopyText(args.locale, '/source_9f175a778c84105a96f2892d', '存在空名称或无证据候选'))
        continue
      }
      const fields = normalizeCandidateFields(candidate.fields, option)
      const existing = existingEntries.find(entry =>
          entry.categoryId === option.categoryId
          && (entry.worldGroupId ?? null) === args.worldGroupId
          && normalizeName(entry.name) === normalizeName(name))

      if (existing?.id != null) {
        const currentFields = parseEntryFields(existing.fields)
        const mergedFields = { ...currentFields }
        for (const [key, text] of Object.entries(fields)) {
          if (!mergedFields[key]?.trim()) mergedFields[key] = text
        }
        const mergedTags = [...new Set([...parseStringArray(existing.tags), ...candidate.tags])]
        const patch: Record<string, unknown> = {}
        if (!String(existing.summary || '').trim() && candidate.summary) patch.summary = candidate.summary
        if (!String(existing.description || '').trim() && candidate.description) patch.description = candidate.description
        if (JSON.stringify(mergedFields) !== JSON.stringify(currentFields)) {
          patch.fields = JSON.stringify(mergedFields)
        }
        if (JSON.stringify(mergedTags) !== JSON.stringify(parseStringArray(existing.tags))) {
          patch.tags = JSON.stringify(mergedTags)
        }
        if (Object.keys(patch).length === 0) {
          result.skipped++
          continue
        }
        const adopted = await adopt({
          projectId: args.projectId,
          scope: workspaceScope,
          worldGroupId: args.worldGroupId,
          target: 'codexEntries',
          recordId: existing.id,
          mode: 'replace',
          data: patch,
        }, adoption)
        if (adopted.written.length) {
          result.updated++
          writtenIds.push(existing.id)
          Object.assign(existing, patch)
        }
        else {
          result.skipped++
          result.errors.push(((p0) => formatProjectCopyText(args.locale, '/source_bb139394dac25f3fbbd0e106', `「${p0}」未通过写回校验`, { p0 }))(`${(name)}`))
        }
        continue
      }

      const order = existingEntries
        .filter(entry =>
          entry.categoryId === option.categoryId
          && (entry.worldGroupId ?? null) === args.worldGroupId)
        .reduce((max, entry) => Math.max(max, entry.order), -1) + 1
      const adopted = await adopt({
        projectId: args.projectId,
        scope: workspaceScope,
        worldGroupId: args.worldGroupId,
        target: 'codexEntries',
        mode: 'add',
        data: {
          categoryId: option.categoryId,
          name,
          summary: candidate.summary,
          description: candidate.description,
          fields: JSON.stringify(fields),
          refs: '{}',
          tags: JSON.stringify(candidate.tags),
          order,
          worldGroupId: args.worldGroupId,
        },
      }, adoption)
      if (adopted.written.length) {
        result.imported++
        writtenIds.push(adopted.written[0].id)
        existingEntries.push({
          id: adopted.written[0].id,
          projectId: args.projectId,
          worldGroupId: args.worldGroupId,
          categoryId: option.categoryId,
          name,
          summary: candidate.summary,
          description: candidate.description,
          fields: JSON.stringify(fields),
          refs: '{}',
          tags: JSON.stringify(candidate.tags),
          order,
          origin: 'import',
          sourceEvidenceQuotes: '[]',
          sourceContentHash: '',
          producerRunId: null,
          producerCandidateHash: null,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        } satisfies CodexEntry)
      }
      else {
        result.skipped++
        result.errors.push(((p0) => formatProjectCopyText(args.locale, '/source_bb139394dac25f3fbbd0e106', `「${p0}」未通过写回校验`, { p0 }))(`${(name)}`))
      }
    }
    if (commit) await Dexie.waitFor(commit.record(result, writtenIds, transaction))
  })
  if (commit) await useCodexStore.getState().loadExisting(workspaceScope)
  else await useCodexStore.getState().loadAll(workspaceScope)
  return result
}

export async function loadCodexImportCategoryOptions(
  scopeInput: WorkspaceScopeLike,
  options: { initialize?: boolean; locale?: LangCode; includeDisplayPath?: boolean } = {},
): Promise<CodexImportCategoryOption[]> {
  const scope = await resolveScopeLike(scopeInput)
  if (options.initialize !== false) await useCodexStore.getState().ensureBuiltIns(scope)
  return buildCodexImportCategoryOptions(await readOwnedRows<CodexCategory>(scope, 'codexCategories', { owner: 'world' }), options.locale, options.includeDisplayPath)
}
