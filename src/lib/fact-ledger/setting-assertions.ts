import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { formatProjectCopyText as formatConstitutionText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { constitutionSourceLabels } from '../../i18n/constitution-source-labels'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { CONSTITUTION_CONTEXT_LABEL_KEYS, translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { db } from '../db/schema'
import type { Table, Transaction } from 'dexie'
import { canonicalStringify } from '../agent/run/hash'
import { getFactPredicate, isConstitutionPredicate } from '../registry/fact-predicate-registry'
import {
  CANON_ASSERTION_SOURCE_REGISTRY,
  getCanonAssertionSourceField,
  isAllowedCanonAssertionSource,
  type CanonAssertionSourceTable,
} from '../registry/canon-assertion-source-registry'
import type { FactEntityType, TemporalFact } from '../types/temporal-fact'
import type { ChatMessage } from '../types'
import type { WorkspaceScope } from '../types/world-ownership'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  scopeTransactionTables,
  stampNewRecord,
} from '../workspace/scope'

export interface SettingAssertionSource {
  sourceKey: string
  table: CanonAssertionSourceTable
  recordId: number
  field: string
  label: string
  text: string
  worldGroupId?: number | null
  characterId?: number | null
  characterName?: string | null
  fingerprint: string
}

export interface ExtractedSettingAssertion {
  subjectType: Extract<FactEntityType, 'worldGroup' | 'character'>
  subjectId: number | null
  predicate: string
  value: string
  sourceKey: string
  quote: string
}

export interface SettingAssertionClash {
  candidate: TemporalFact
  confirmed: TemporalFact
}

export interface SettingAssertionSubjects {
  worldGroups: readonly { id: number | null; name: string }[]
  characters: readonly { id: number; name: string; worldGroupId?: number | null }[]
}

export const SETTING_ASSERTION_EXTRACT_PROMPT_VERSION_V1 = 'constitution-extract-v1' as const

function stableText(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value.trim()
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

/** 可跨浏览器稳定复算的轻量文本指纹；用途是变更检测，不用于安全校验。 */
export function fingerprintSettingSource(value: unknown): string {
  const text = stableText(value).normalize('NFKC').replace(/\s+/g, ' ').trim()
  let hash = 2166136261
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `fnv1a:${(hash >>> 0).toString(16).padStart(8, '0')}:${text.length}`
}

/**
 * 确定性冲突比较的有限规范化：Unicode、空白、常见标点与登记枚举别名。
 * 不做语义相似度推断，避免把不同作者设定误判为相同。
 */
export function normalizeConstitutionValue(value: string): string {
  return (value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('zh-CN')
    .replace(/[\s\u3000]+/g, '')
    .replace(/[，。！？；：、,.!?;:'"“”‘’（）()《》〈〉【】[\]{}—–\-_/\\]/g, '')
}

function sameSubject(left: TemporalFact, right: TemporalFact): boolean {
  if (left.characterId != null || right.characterId != null) {
    return left.characterId != null && left.characterId === right.characterId
  }
  if (left.subjectWorldGroupId !== undefined || right.subjectWorldGroupId !== undefined) {
    return (left.subjectWorldGroupId ?? null) === (right.subjectWorldGroupId ?? null)
  }
  return left.subjectName === right.subjectName
}

export function checkSettingAssertionClashes(
  candidate: TemporalFact,
  confirmedFacts: readonly TemporalFact[],
): SettingAssertionClash[] {
  if (!isConstitutionPredicate(candidate.predicate)) return []
  const normalized = normalizeConstitutionValue(candidate.value)
  if (!normalized) return []
  return confirmedFacts
    .filter(fact =>
      fact.id !== candidate.id
      && fact.status === 'confirmed'
      && fact.projectId === candidate.projectId
      && (fact.worldGroupId ?? null) === (candidate.worldGroupId ?? null)
      && fact.predicate === candidate.predicate
      && sameSubject(fact, candidate)
      && normalizeConstitutionValue(fact.value) !== normalized,
    )
    .map(confirmed => ({ candidate, confirmed }))
}

export function canonAssertionContextRows(facts: readonly TemporalFact[], t: RegisteredContextTranslator = translateRegisteredContextSource) {
  const heading = t('canonHeading')
  const rows = facts.filter(fact =>
    fact.status === 'confirmed'
    && isConstitutionPredicate(fact.predicate)
    && fact.sourceFingerprint != null,
  ).slice(0, 80).map(fact => ({
    fact,
    text: t('canonRow', { subject: fact.subjectName, predicate: CONSTITUTION_CONTEXT_LABEL_KEYS[fact.predicate] ? t(CONSTITUTION_CONTEXT_LABEL_KEYS[fact.predicate]!) : getFactPredicate(fact.predicate)?.label ?? fact.predicate, value: fact.value }),
  }))
  return { heading, rows }
}

export function formatCanonAssertionsContext(facts: readonly TemporalFact[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  const { heading, rows } = canonAssertionContextRows(facts, t)
  return rows.length ? [heading, ...rows.map(row => row.text)].join('\n') : ''
}

export async function readCanonAssertions(
  projectId: number,
  worldGroupId?: number | null,
  suppliedScope?: WorkspaceScope,
): Promise<TemporalFact[]> {
  const rows = await readOwnedRows<TemporalFact>(
    suppliedScope ?? await resolveReadScopeLike(projectId),
    'temporalFacts',
    { owner: 'work' },
  )
  return rows.filter(fact =>
    fact.status === 'confirmed'
    && isConstitutionPredicate(fact.predicate)
    && fact.sourceFingerprint != null
    && (fact.worldGroupId == null || fact.worldGroupId === (worldGroupId ?? null)),
  )
}

export async function listSettingAssertionSources(
  projectId: number,
  worldGroupId?: number | null,
  suppliedScope?: WorkspaceScope,
  locale?: LangCode,
): Promise<SettingAssertionSource[]> {
  const nativeLabels = locale === undefined ? undefined : constitutionSourceLabels(locale)
  const scope = suppliedScope ?? await resolveReadScopeLike(projectId)
  const [worldviews, powerSystems, cultivationSystems, storyCores, characters] = await Promise.all([
    readOwnedRows<any>(scope, 'worldviews', { owner: 'world' }),
    readOwnedRows<any>(scope, 'powerSystems', { owner: 'world' }),
    readOwnedRows<any>(scope, 'cultivationSystems', { owner: 'world' }),
    readOwnedRows<any>(scope, 'storyCores', { owner: 'work' }),
    readOwnedRows<any>(scope, 'characters', { owner: 'world' }),
  ])
  const records: Record<CanonAssertionSourceTable, Array<Record<string, unknown>>> = {
    worldviews: worldviews as unknown as Array<Record<string, unknown>>,
    powerSystems: powerSystems as unknown as Array<Record<string, unknown>>,
    cultivationSystems: cultivationSystems as unknown as Array<Record<string, unknown>>,
    storyCores: storyCores as unknown as Array<Record<string, unknown>>,
    characters: characters as unknown as Array<Record<string, unknown>>,
  }
  const sources: SettingAssertionSource[] = []
  for (const tableSpec of CANON_ASSERTION_SOURCE_REGISTRY) {
    for (const record of records[tableSpec.table]) {
      const recordId = Number(record.id)
      if (!Number.isFinite(recordId)) continue
      const recordWorld = tableSpec.table === 'characters'
        ? (record.homeWorldGroupId as number | null | undefined)
        : (record.worldGroupId as number | null | undefined)
      if (tableSpec.table !== 'storyCores'
        && worldGroupId !== undefined
        && recordWorld != null
        && recordWorld !== (worldGroupId ?? null)) continue
      for (const fieldSpec of tableSpec.fields) {
        const text = stableText(record[fieldSpec.field])
        if (!text) continue
        const nativeSpec = nativeLabels?.[tableSpec.table]
        const nativeField = nativeSpec?.fields[fieldSpec.field]
        if (nativeLabels && (!nativeSpec || !nativeField)) throw new Error('I18N_CONSTITUTION_SOURCE_FIELD_MISSING')
        sources.push({
          sourceKey: `${tableSpec.table}:${recordId}:${fieldSpec.field}`,
          table: tableSpec.table,
          recordId,
          field: fieldSpec.field,
          label: nativeLabels ? `${nativeSpec!.label} · ${nativeField!}` : `${tableSpec.label} · ${fieldSpec.label}`,
          text,
          worldGroupId: recordWorld ?? worldGroupId ?? null,
          characterId: tableSpec.table === 'characters' ? recordId : null,
          characterName: tableSpec.table === 'characters' ? String(record.name ?? '') : undefined,
          fingerprint: fingerprintSettingSource(text),
        })
      }
    }
  }
  return sources
}

export async function listSettingAssertionSubjects(
  scope: WorkspaceScope,
  locale?: LangCode,
): Promise<SettingAssertionSubjects> {
  const [worldGroups, characters] = await Promise.all([
    readOwnedRows<any>(scope, 'worldGroups', { owner: 'world' }),
    readOwnedRows<any>(scope, 'characters', { owner: 'world' }),
  ])
  const groupSubjects = worldGroups
    .filter(item => item.id != null && typeof item.name === 'string' && item.name.trim())
    .sort((left, right) => (left.order ?? 0) - (right.order ?? 0) || left.id - right.id)
    .map(item => ({ id: Number(item.id), name: item.name.trim() }))
  return {
    worldGroups: groupSubjects.length ? groupSubjects : [{ id: null, name: formatConstitutionText(locale, "/source_81abc248b5603dda24f19d72", '默认世界') }],
    characters: characters
      .filter(item => item.id != null && typeof item.name === 'string' && item.name.trim())
      .sort((left, right) => left.id - right.id)
      .map(item => ({
        id: Number(item.id),
        name: item.name.trim(),
        worldGroupId: item.homeWorldGroupId ?? null,
      })),
  }
}

export function formatSettingAssertionScanContext(
  sources: readonly SettingAssertionSource[],
  subjects: SettingAssertionSubjects,
  locale?: LangCode,
): string {
  const predicateLines = CANON_ASSERTION_SOURCE_REGISTRY.flatMap(table =>
    table.fields.map(field => `${table.table}.${field.field} => ${field.predicates.join(', ')}`))
  return [
    formatConstitutionText(locale, "/source_24dcb4bd81d5e29ae7608898", '【世界宪法扫描登记边界】'),
    ((sfConstitutionP0: string) => formatConstitutionText(locale, "/source_40bfaaabe34ae548e65b7b64", `主题闭集：\n${sfConstitutionP0}`, {p0: sfConstitutionP0}))(`${(predicateLines.join('\n'))}`),
    ((sfConstitutionP0: string) => formatConstitutionText(locale, "/source_874c69720cd375355788b029", `世界主体：\n${sfConstitutionP0}`, {p0: sfConstitutionP0}))(`${(subjects.worldGroups.map(item => `${item.id ?? 'null'} | ${item.name}`).join('\n') || formatConstitutionText(locale, "/source_2a8699b2e007a15725fa5e64", '（无）'))}`),
    ((sfConstitutionP0: string) => formatConstitutionText(locale, "/source_34e8a4e5eb6b49d4bf7933a2", `角色主体：\n${sfConstitutionP0}`, {p0: sfConstitutionP0}))(`${(subjects.characters.map(item => `${item.id} | ${item.name}`).join('\n') || formatConstitutionText(locale, "/source_2a8699b2e007a15725fa5e64", '（无）'))}`),
    ((sfConstitutionP0: string) => formatConstitutionText(locale, "/source_39314cc9dbe80ea414505053", `来源闭集：\n${sfConstitutionP0}`, {p0: sfConstitutionP0}))(`${(sources.map(item => `[${item.sourceKey}] ${item.label}\n${item.text}`).join('\n\n') || formatConstitutionText(locale, "/source_a8c81d98140e8561ae2c9faa", '（无已登记非空来源）'))}`),
  ].join('\n\n')
}

export async function readSettingAssertionScanContext(scope: WorkspaceScope, locale?: LangCode): Promise<string> {
  if (locale !== undefined) await prepareProjectCopyLocale(locale)
  const [sources, subjects] = await Promise.all([
    listSettingAssertionSources(scope.projectId, undefined, scope, locale),
    listSettingAssertionSubjects(scope, locale),
  ])
  return formatSettingAssertionScanContext(sources, subjects, locale)
}

function parseSettingAssertionCandidates(
  raw: string,
  sources: readonly SettingAssertionSource[],
  subjects: {
    worldGroups: readonly { id: number | null; name: string }[]
    characters: readonly { id: number; name: string; worldGroupId?: number | null }[]
  },
): ExtractedSettingAssertion[] {
  let parsed: unknown
  try {
    const start = raw.indexOf('{')
    const end = raw.lastIndexOf('}')
    if (start < 0 || end <= start) return []
    parsed = JSON.parse(raw.slice(start, end + 1))
  } catch {
    return []
  }
  const rows = Array.isArray(parsed) ? parsed : (parsed as { assertions?: unknown })?.assertions
  if (!Array.isArray(rows)) return []
  const sourceByKey = new Map(sources.map(source => [source.sourceKey, source]))
  const result: ExtractedSettingAssertion[] = []
  for (const value of rows) {
    if (!value || typeof value !== 'object') continue
    const row = value as Record<string, unknown>
    const subjectType = row.subjectType === 'worldGroup' || row.subjectType === 'character'
      ? row.subjectType
      : null
    const source = sourceByKey.get(String(row.sourceKey ?? ''))
    const predicate = String(row.predicate ?? '').trim()
    const assertionValue = String(row.value ?? '').trim()
    const quote = String(row.quote ?? '').trim()
    const rawSubjectId = row.subjectId == null || row.subjectId === 'null'
      ? null
      : Number(row.subjectId)
    if (!subjectType || !source || !assertionValue || !quote || !source.text.includes(quote)) continue
    if (!isAllowedCanonAssertionSource(source.table, source.field, predicate)) continue
    const spec = getFactPredicate(predicate)
    if (!spec?.constitution || !spec.subjectTypes.includes(subjectType)) continue
    if (subjectType === 'character') {
      if (!Number.isFinite(rawSubjectId) || !subjects.characters.some(item => item.id === rawSubjectId)) continue
    } else if (!subjects.worldGroups.some(item => item.id === rawSubjectId)) {
      continue
    }
    result.push({
      subjectType,
      subjectId: rawSubjectId,
      predicate,
      value: assertionValue,
      sourceKey: source.sourceKey,
      quote,
    })
  }
  return result
}

export function parseSettingAssertionCandidatesStrictV1(
  raw: string,
  sources: readonly SettingAssertionSource[],
  subjects: SettingAssertionSubjects,
): ExtractedSettingAssertion[] {
  const input = raw.trim()
  if (!input) throw new SfProjectCopyError("/source_4cf3cd3f13f6551c062833df", '世界宪法抽取候选为空。')
  if (/^```|```$/.test(input)) throw new SfProjectCopyError("/source_f07392904fc16c77a0176769", '世界宪法抽取不得包含 Markdown 代码围栏。')
  let parsed: unknown
  try { parsed = JSON.parse(input) } catch { throw new SfProjectCopyError("/source_765c03671adf396db2633cc1", '世界宪法抽取不是严格 JSON。') }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)
    || Object.keys(parsed as Record<string, unknown>).length !== 1
    || !Object.prototype.hasOwnProperty.call(parsed, 'assertions')) {
    throw new SfProjectCopyError("/source_d73f224c08bec7790ca8247c", '世界宪法抽取只允许 assertions 顶层字段。')
  }
  const rows = (parsed as { assertions: unknown }).assertions
  if (!Array.isArray(rows) || rows.length > 80) throw new SfProjectCopyError("/source_d68c75cacbb1514fd0a332b0", '世界宪法抽取 assertions 必须为 0-80 项数组。')
  const expectedKeys = ['subjectType', 'subjectId', 'predicate', 'value', 'sourceKey', 'quote']
  const result: ExtractedSettingAssertion[] = []
  const seen = new Set<string>()
  rows.forEach((value, index) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw ((sfErrorP06) => new SfProjectCopyError("/source_43d1941791db92fba96b03bb", `世界宪法抽取第 ${sfErrorP06} 项必须为 JSON 对象。`, {p0: sfErrorP06}))(`${(index + 1)}`)
    }
    const row = value as Record<string, unknown>
    const actualKeys = Object.keys(row).sort()
    const sortedExpected = [...expectedKeys].sort()
    if (actualKeys.length !== sortedExpected.length || actualKeys.some((key, keyIndex) => key !== sortedExpected[keyIndex])) {
      throw ((sfErrorP05) => new SfProjectCopyError("/source_41c7f04345fdb92689e237a3", `世界宪法抽取第 ${sfErrorP05} 项字段不在闭集。`, {p0: sfErrorP05}))(`${(index + 1)}`)
    }
    if ((row.subjectType !== 'worldGroup' && row.subjectType !== 'character')
      || (row.subjectId !== null && !Number.isInteger(row.subjectId))
      || !['predicate', 'value', 'sourceKey', 'quote'].every(key => typeof row[key] === 'string' && String(row[key]).trim())) {
      throw ((sfErrorP04) => new SfProjectCopyError("/source_d1eac488f481c932bf854427", `世界宪法抽取第 ${sfErrorP04} 项类型或必填值无效。`, {p0: sfErrorP04}))(`${(index + 1)}`)
    }
    const normalized = {
      subjectType: row.subjectType,
      subjectId: row.subjectId,
      predicate: String(row.predicate).trim(),
      value: String(row.value).trim(),
      sourceKey: String(row.sourceKey).trim(),
      quote: String(row.quote).trim(),
    }
    if (normalized.value.length > 2_000 || normalized.quote.length > 2_000) {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_908aa1a18d7fdfdb3e5acdbb", `世界宪法抽取第 ${sfErrorP03} 项超出文本上限。`, {p0: sfErrorP03}))(`${(index + 1)}`)
    }
    const validated = parseSettingAssertionCandidates(
      JSON.stringify({ assertions: [normalized] }),
      sources,
      subjects,
    )
    if (validated.length !== 1) throw ((sfErrorP02) => new SfProjectCopyError("/source_f99af18ee0cce306e28e614e", `世界宪法抽取第 ${sfErrorP02} 项越过主题、来源、主体或逐字证据闭集。`, {p0: sfErrorP02}))(`${(index + 1)}`)
    const key = JSON.stringify([
      validated[0].subjectType,
      validated[0].subjectId,
      validated[0].predicate,
      normalizeConstitutionValue(validated[0].value),
      validated[0].quote,
    ])
    if (seen.has(key)) throw ((sfErrorP0) => new SfProjectCopyError("/source_aceede4d84dcab7888420567", `世界宪法抽取第 ${sfErrorP0} 项重复。`, {p0: sfErrorP0}))(`${(index + 1)}`)
    seen.add(key)
    result.push(validated[0])
  })
  return result
}

export function buildSettingAssertionExtractMessagesFromRegisteredContextV1(contextText: string, locale?: LangCode): ChatMessage[] {
  return [
    {
      role: 'system',
      content: formatConstitutionText(locale, "/source_8f9bd9f7e323f4636aee30c2", '你是世界宪法设定断言抽取器。只能根据登记来源、主题、主体和逐字证据提出候选；不得补写设定、确认 Canon 或输出解释。'),
    },
    {
      role: 'user',
      content: [
        contextText || formatConstitutionText(locale, "/source_578615e58115bafb03da4232", '（登记来源为空）'),
        formatConstitutionText(locale, "/source_7cf6a402175d6c98663a1e8c", '只输出严格 JSON 对象：{"assertions":[...]} 。'),
        formatConstitutionText(locale, "/source_94f05ca8868a216099a135a8", '每项只允许 subjectType, subjectId, predicate, value, sourceKey, quote 六字段。'),
        formatConstitutionText(locale, "/source_f2ea717fe60c493ac8b186ee", 'subjectId 必须为登记数字 ID 或 JSON null；quote 必须是对应来源的逐字连续引文。'),
        formatConstitutionText(locale, "/source_5901df181eeabe811cfff273", '无可靠断言时输出 {"assertions":[]}；不得输出 Markdown、前后文或额外字段。'),
      ].join('\n\n'),
    },
  ]
}

export function readSettingAssertionExtractPromptTemplateSnapshotV1(locale?: LangCode): ChatMessage[] {
  return buildSettingAssertionExtractMessagesFromRegisteredContextV1('{{REGISTERED_CONTEXT}}', locale)
}

function sourcePatch(source: SettingAssertionSource): Partial<TemporalFact> {
  const patch: Partial<TemporalFact> = {
    sourceRecordTable: source.table,
    sourceField: source.field,
    sourceFingerprint: source.fingerprint,
  }
  if (source.table === 'worldviews') patch.sourceWorldviewId = source.recordId
  if (source.table === 'powerSystems') patch.sourcePowerSystemId = source.recordId
  if (source.table === 'cultivationSystems') patch.sourceCultivationSystemId = source.recordId
  if (source.table === 'storyCores') patch.sourceStoryCoreId = source.recordId
  if (source.table === 'characters') patch.sourceCharacterId = source.recordId
  return patch
}

export function buildSettingAssertionFactCandidateV1(args: {
  scope: WorkspaceScope
  projectId: number
  worldGroupId?: number | null
  candidate: ExtractedSettingAssertion
  source: SettingAssertionSource
  subjects: SettingAssertionSubjects
  timestamp: number
}): TemporalFact | null {
  const { candidate, source } = args
  const spec = getFactPredicate(candidate.predicate)
  const character = candidate.subjectType === 'character'
    ? args.subjects.characters.find(item => item.id === candidate.subjectId)
    : null
  const world = candidate.subjectType === 'worldGroup'
    ? args.subjects.worldGroups.find(item => item.id === candidate.subjectId)
    : null
  if (!spec?.constitution
    || !isAllowedCanonAssertionSource(source.table, source.field, candidate.predicate)
    || (candidate.subjectType === 'character' && !character)
    || (candidate.subjectType === 'worldGroup' && !world)) return null
  return stampNewRecord(args.scope, 'temporalFacts', {
    projectId: args.projectId,
    worldGroupId: character?.worldGroupId
      ?? (candidate.subjectType === 'worldGroup' ? candidate.subjectId : null)
      ?? source.worldGroupId
      ?? args.worldGroupId
      ?? null,
    characterId: character?.id ?? null,
    subjectWorldGroupId: candidate.subjectType === 'worldGroup' ? candidate.subjectId : null,
    subjectName: character?.name ?? world?.name ?? '默认世界',
    predicate: candidate.predicate,
    factKind: spec.factKind,
    value: candidate.value,
    sourceType: 'setting',
    sourceQuote: candidate.quote,
    ...sourcePatch(source),
    validFromChapterId: null,
    validToChapterId: null,
    status: 'candidate',
    locked: false,
    createdAt: args.timestamp,
    updatedAt: args.timestamp,
  }, { owner: 'work' }) as TemporalFact
}

function typedSourceRecordId(fact: TemporalFact): number | null {
  if (fact.sourceRecordTable === 'worldviews') return fact.sourceWorldviewId ?? null
  if (fact.sourceRecordTable === 'powerSystems') return fact.sourcePowerSystemId ?? null
  if (fact.sourceRecordTable === 'cultivationSystems') return fact.sourceCultivationSystemId ?? null
  if (fact.sourceRecordTable === 'storyCores') return fact.sourceStoryCoreId ?? null
  if (fact.sourceRecordTable === 'characters') return fact.sourceCharacterId ?? null
  return null
}

export async function validateSettingAssertionSource(
  fact: TemporalFact,
  suppliedScope?: WorkspaceScope,
): Promise<'current' | 'stale' | 'source-missing'> {
  const table = fact.sourceRecordTable as CanonAssertionSourceTable | undefined
  const recordId = typedSourceRecordId(fact)
  const field = fact.sourceField
  if (!table || recordId == null || !field || !fact.sourceFingerprint) return 'source-missing'
  const registered = getCanonAssertionSourceField(table, field)
  if (!registered || !isAllowedCanonAssertionSource(table, field, fact.predicate)) return 'source-missing'
  const record = await db.table(table).get(recordId) as Record<string, unknown> | undefined
  if (!record || Number(record.projectId) !== fact.projectId) return 'source-missing'
  const scope = suppliedScope ?? await resolveReadScopeLike(fact.projectId)
  const owner = table === 'storyCores' ? 'work' : 'world'
  if (!await assertRecordInScope(scope, table, record, { owner })) return 'source-missing'
  return fingerprintSettingSource(record[field]) === fact.sourceFingerprint ? 'current' : 'stale'
}

export async function adoptSettingAssertionCandidates(args: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId?: number | null
  candidates: readonly ExtractedSettingAssertion[]
  sources: readonly SettingAssertionSource[]
  subjects: {
    worldGroups: readonly { id: number | null; name: string }[]
    characters: readonly { id: number; name: string; worldGroupId?: number | null }[]
  }
  timestamp?: number
}): Promise<{ written: number; skipped: number }> {
  const scope = args.scope ?? await resolveScopeLike(args.projectId)
  const requestedSourceKeys = new Set(args.sources.map(source => source.sourceKey))
  const currentSources = await listSettingAssertionSources(args.projectId, args.worldGroupId, scope)
  const sourceByKey = new Map(currentSources
    .filter(source => requestedSourceKeys.has(source.sourceKey))
    .map(source => [source.sourceKey, source]))
  const existing = await readOwnedRows<TemporalFact>(scope, 'temporalFacts', { owner: 'work' })
  let written = 0
  let skipped = 0
  for (const candidate of args.candidates) {
    const source = sourceByKey.get(candidate.sourceKey)
    const character = candidate.subjectType === 'character'
      ? args.subjects.characters.find(item => item.id === candidate.subjectId)
      : null
    if (!source) {
      skipped++
      continue
    }
    const sameCandidateSubject = (fact: TemporalFact) => candidate.subjectType === 'character'
      ? fact.characterId === character?.id
      : (fact.subjectWorldGroupId ?? null) === (candidate.subjectId ?? null)
    const duplicate = existing.some(fact =>
      fact.status !== 'rejected'
      && fact.predicate === candidate.predicate
      && sameCandidateSubject(fact)
      && normalizeConstitutionValue(fact.value) === normalizeConstitutionValue(candidate.value)
      && fact.sourceQuote === candidate.quote,
    )
    if (duplicate) {
      skipped++
      continue
    }
    const fact = buildSettingAssertionFactCandidateV1({
      scope,
      projectId: args.projectId,
      worldGroupId: args.worldGroupId,
      candidate,
      source,
      subjects: args.subjects,
      timestamp: args.timestamp ?? Date.now(),
    })
    if (!fact) {
      skipped++
      continue
    }
    await db.temporalFacts.add(fact)
    existing.push(fact)
    written++
  }
  return { written, skipped }
}

export async function adoptSettingAssertionCandidatesAtomicV1(args: {
  scope: WorkspaceScope
  worldGroupId?: number | null
  candidates: readonly ExtractedSettingAssertion[]
  sources: readonly SettingAssertionSource[]
  subjects: SettingAssertionSubjects
  timestamp?: number
  assertBaseline?: () => void | Promise<void>
}): Promise<{ written: number; skipped: number }> {
  return db.transaction(
    'rw',
    scopeTransactionTables(
      db.temporalFacts,
      db.worldviews,
      db.powerSystems,
      db.cultivationSystems,
      db.storyCores,
      db.characters,
      db.worldGroups,
    ),
    async () => {
      await args.assertBaseline?.()
      const result = await adoptSettingAssertionCandidates({
        projectId: args.scope.projectId,
        scope: args.scope,
        worldGroupId: args.worldGroupId,
        candidates: args.candidates,
        sources: args.sources,
        subjects: args.subjects,
        timestamp: args.timestamp,
      })
      if (result.skipped || result.written !== args.candidates.length) {
        throw new SfProjectCopyError("/source_4aaf2141ecef4bec71d6f731", '世界宪法抽取的冻结批次未能完整原子写入。')
      }
      return result
    },
  )
}

interface SettingAssertionSourceStatusInput {
  projectId: number
  table: CanonAssertionSourceTable
  recordId: number
  changedFields?: readonly string[]
}

function settingAssertionStatusTable<T>(table: Table<T, number>, transaction?: Transaction): Table<T, number> {
  if (!transaction) return table
  if (transaction.db !== db || !transaction.active || !transaction.storeNames.includes(table.name)) throw new SfProjectCopyError("/source_87a894f0318a3765f8aa46e5", 'Canon 来源状态缺少原生事务')
  return transaction.table<T, number>(table.name)
}

export async function previewSettingAssertionSourceStatusV1(args: SettingAssertionSourceStatusInput,
  record: Record<string, unknown> | undefined, transaction?: Transaction) {
  const fieldFilter = args.changedFields ? new Set(args.changedFields) : null
  const sourceSpec = CANON_ASSERTION_SOURCE_REGISTRY.find(item => item.table === args.table)
  if (!sourceSpec) return []
  const factTable = settingAssertionStatusTable(db.temporalFacts, transaction)
  const facts = await factTable.where('projectId').equals(args.projectId).toArray()
  const workIds = record && args.table !== 'storyCores' && typeof record.worldId === 'number'
    ? new Set((await settingAssertionStatusTable(db.works, transaction).where('worldId').equals(record.worldId).toArray()).map(work => work.id))
    : null
  const changes: { fact: TemporalFact & { id: number }; status: 'stale' | 'source-missing' }[] = []
  for (const fact of facts) {
    if (fact.id == null || fact.sourceRecordTable !== args.table || typedSourceRecordId(fact) !== args.recordId) continue
    if (record) {
      if (args.table === 'storyCores' && fact.workId !== record.workId) continue
      if (workIds && !workIds.has(fact.workId ?? undefined)) continue
    }
    if (!fact.sourceField || (fieldFilter && !fieldFilter.has(fact.sourceField))) continue
    const registered = getCanonAssertionSourceField(args.table, fact.sourceField)
    const current = record && registered ? fingerprintSettingSource(record[fact.sourceField]) : null
    if (current === fact.sourceFingerprint || fact.status === 'rejected' || fact.status === 'superseded') continue
    changes.push({ fact: { ...fact, id: fact.id }, status: record && registered ? 'stale' : 'source-missing' })
  }
  return changes
}

export async function refreshSettingAssertionSourceStatus(args: SettingAssertionSourceStatusInput, transaction?: Transaction): Promise<{ touched: number }> {
  if (!CANON_ASSERTION_SOURCE_REGISTRY.some(item => item.table === args.table)) return { touched: 0 }
  if (transaction && transaction.mode !== 'readwrite') throw new SfProjectCopyError2("/source_21fed8817f4b4694d5a87109", 'Canon 来源状态缺少原生写事务')
  const record = await settingAssertionStatusTable(db.table(args.table), transaction).get(args.recordId) as Record<string, unknown> | undefined
  const changes = await previewSettingAssertionSourceStatusV1(args, record, transaction)
  const factTable = settingAssertionStatusTable(db.temporalFacts, transaction), updateFact = db.temporalFacts.update.bind(factTable)
  for (const { fact, status } of changes) {
    const patch = { status, updatedAt: Date.now() }
    const written = await updateFact(fact.id, patch)
    if (transaction && (written !== 1 || canonicalStringify(await factTable.get(fact.id)) !== canonicalStringify({ ...fact, ...patch }))) throw new SfProjectCopyError('/source_920f600c60e21ffffac78fc1', 'Canon 来源状态后态不匹配，原采纳已回滚。')
  }
  return { touched: changes.length }
}
