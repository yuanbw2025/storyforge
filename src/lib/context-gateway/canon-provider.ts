import { shortNovelModelCardV1 } from '../short-novel/card'
import { registeredContextTranslator } from '../../i18n/registered-context'
import { codexCategoryDisplayName, codexUiTranslator } from '../../i18n/codex-ui'
import { codexFieldPresentation, renderCodexFieldSchemaPresentation } from '../../i18n/codex-fields'
import type { RegisteredContextTranslator } from '../../i18n/registered-context-source'
import type { DossierPresentationV1 } from '../memory/consistency-dossier-text'
import { formatCanonWrittenBoundaryV1, formatCanonContinuityV1, formatCanonWorldLinkV1 } from './canon-aggregate-text'
import { CANON_CONTEXT_PRESENTATION_VERSION, canonContextTranslator, canonContextSourceLabel, prepareCanonContextLocale } from '../../i18n/canon-context'
import type { LangCode } from '../../i18n/catalog'
import type { MessageDomainTranslator } from '../../i18n/message-domain'
import type { MessageParams } from '../../i18n/types'
import { localizeStateFieldsError } from '../../i18n/state-card'
import { CanonResourceProviderError, canonContextError, localizeCanonContextError, type CanonContextErrorKey } from '../../i18n/canon-context-error'
export { CanonResourceProviderError } from '../../i18n/canon-context-error'
import { createResourcePresentationMetadataV1, createResourcePresentationReadV1, capResourcePresentationV1, type ResourcePresentationBodiesV1 } from './resource-presentation'
import { REFERENCE_APPLICATION_SKILL } from '../reference-analysis/content-skill'
import Dexie, { type Transaction } from 'dexie'
import { estimateTokens } from '../ai/context-budget'
import { CHAPTER_TEXT_NORMALIZATION_VERSION, getChapterDerivedMemoryStatus, normalizeChapterText, sha256Text } from '../ai/chapter-memory/text-normalization'
import type { Chapter, WorldOwnerScope } from '../types'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { getFactPredicate } from '../registry/fact-predicate-registry'
import { FIELD_BY_TARGET } from '../registry/field-registry'
import { PROJECT_TABLES, REGISTRY_BY_NAME } from '../registry/project-tables'
import type {
  ContextResourceAuthorityV1,
  ContextResourceDescriptorV1,
  ContextResourceKind,
  ContextResourceProviderV1,
  ContextResourceReadV1,
  ContextResourceRelationV1,
  ContextSourceRefV1,
  ContextTimeRangeV1,
  FieldSpec,
  FrozenResourceScopeV1,
  OriginalEvidenceReadInputV1,
  OriginalEvidenceReadV1,
  ResourceListInputV1,
  ResourcePageV1,
  ResourceReadInputV1,
  ResourceSearchInputV1,
  TableSpec,
} from '../registry/types'
import type { RagDocumentPolicy, RagFieldPolicy } from '../types/rag-library'
import { BUILTIN_CATEGORIES, parseEntryFields, parseFieldSchema } from '../types/codex'
import { normalizeDetailedScenes } from '../types/detailed-outline'
import { parseStages } from '../types/story-arc'
import { isRagSelectionEnabledV1, ragSourceFieldPolicyKeysV1 } from '../retrieval/rag-policy'
import {
  buildLongTermConsistencyDossierV1,
  formatLongTermConsistencyDossierV1,
} from '../memory/consistency-dossier'
import { htmlToPlainText } from '../utils/html'
import { assertRecordInScope, resolveScope, scopeTransactionTables } from '../workspace/scope'
import { resolveWorldAuthoringOwnershipV1 } from '../workspace/ownership'
import { isPortableResourceUidV1 } from './resource-uid'
import {
  narrativePlanMatchesSourceRefsV1,
  planNarrativeRetrievalV1,
} from './narrative-retrieval'
import {
  contextGatewayCacheEpochV1,
  contextGatewayTableMutationEpochV1,
  createCachedContextResourceProviderV1,
} from './provider-cache'

// Authoritative reads may run in the caller's Dexie snapshot. Keep only the
// pure digest leaves alive. Projection fans out in parallel, so serialize its
// keep-alives within one transaction; concurrent waits can settle out of order.
const canonDigestTails = new WeakMap<Transaction, Promise<unknown>>()

function keepCanonDigestAlive<T>(digest: () => Promise<T>): Promise<T> {
  const transaction = Dexie.currentTransaction
  if (transaction?.db !== db) return digest()
  const wait = () => Dexie.waitFor(digest())
  const tail = canonDigestTails.get(transaction)
  const pending = tail ? tail.then(wait, wait) : wait()
  canonDigestTails.set(transaction, pending)
  return pending
}

const hashCanonProjection = (value: unknown) => keepCanonDigestAlive(() => hashCanonicalValue(value))
const hashCanonText = (text: string) => keepCanonDigestAlive(() => sha256Text(text))

const PROVIDER_SOURCE_KEY = 'ragSelection'
const PROVIDER_VERSION = 'canon-resource-provider-v12'
const NORMALIZATION_VERSION = 'canon-resource-normalization-v1'
const MAX_PAGE_SIZE = 100
const SYSTEM_FIELDS = new Set([
  'id', 'projectId', 'worldId', 'workId', 'worldGroupId', 'homeWorldGroupId',
  'createdAt', 'updatedAt', 'ragDocumentId', 'ragPolicy', 'ragPolicyRevision',
  'ragPolicyHash', 'summarySourceTextHash', 'summaryTextNormalizationVersion',
  'version', 'schemaVersion',
])

type ResourceIdentity = NonNullable<TableSpec['resourceIdentity']>
type ResourceSpec = TableSpec & { resourceIdentity: ResourceIdentity }
type ResourceRow = Record<string, unknown> & {
  id?: number
  projectId: number
  createdAt?: number
  updatedAt?: number
  ragDocumentId?: string
  ragPolicy?: RagDocumentPolicy
  ragPolicyRevision?: number
  ragPolicyHash?: string
}

interface FieldProjectionV1 {
  key: string
  label: string
  exact: string
  presented: string
  displayLabel?: string
  displayContent?: string
  sourceFields: Array<{ key: string; exact: string }>
}

function codexCategoryPresentationIdentity(row: ResourceRow) {
  return { name: typeof row.name === 'string' ? row.name : '',
    builtInKey: BUILTIN_CATEGORIES.find(seed => seed.builtInKey === row.builtInKey)?.builtInKey }
}

interface ProjectedResourceV1 {
  descriptor: ContextResourceDescriptorV1
  fullContent: string
  focusedContent: string
  display?: { locale: LangCode; bodies: ResourcePresentationBodiesV1; marker: string }
}

interface NativeCanonPresentationV1 { locale: LangCode; t: MessageDomainTranslator; registered: RegisteredContextTranslator }
async function nativePresentation(locale: LangCode = 'zh-CN'): Promise<NativeCanonPresentationV1 | undefined> {
  if (locale === 'zh-CN') return undefined
  // Imports must finish before a caller opens its authoritative DB snapshot.
  // A cold foreign renderer rejects here instead of suspending that snapshot.
  if (!Dexie.currentTransaction) {
    await prepareCanonContextLocale(locale)
  }
  canonContextSourceLabel('referenceApplication', REFERENCE_APPLICATION_SKILL)
  return { locale, t: canonContextTranslator(locale), registered: registeredContextTranslator(locale) }
}
function nativeTableLabel(spec: ResourceSpec, native: NativeCanonPresentationV1): string {
  const key = `table_${spec.name}`
  canonContextSourceLabel(key, spec.resourceIdentity.label)
  return native.t(key)
}
function nativeFieldLabel(spec: ResourceSpec, field: FieldSpec | undefined, key: string, native: NativeCanonPresentationV1): string {
  const source = labelForField(field, key)
  if (!field || source === key) return source
  const message = `field_${spec.name}_${key}`
  canonContextSourceLabel(message, source)
  return native.t(message)
}

interface CanonPolicyDependencyV1 {
  table: string
  row: ResourceRow
  fields: readonly string[]
  required?: boolean
}

interface CatalogCursorV1 {
  version: 1
  tableIndex: number
  recordId: number
  itemIndex: number
  requestHash: string
  scopeFingerprint: string
}

interface LocatedProjectionV1 {
  projected: ProjectedResourceV1
  tableIndex: number
  recordId: number
  itemIndex: number
}

interface ResourceLocatorV1 {
  tableName: string
  recordId: number
}

const MAX_RESOURCE_LOCATORS_V1 = 100_000

// Disposable acceleration only. The epoch is advanced by the existing global
// Dexie mutation boundary, so a locator can never outlive the Canon generation
// that produced its descriptor. Reads still reload the row and revalidate
// scope/content/policy hashes; this map is not a second identity authority.
let RESOURCE_LOCATORS_V1 = new Map<string, ResourceLocatorV1>()
let resourceLocatorEpochV1 = -1

function locatorCacheKeyV1(scopeFingerprint: string, resourceKey: string): string {
  const epoch = contextGatewayCacheEpochV1()
  if (resourceLocatorEpochV1 !== epoch) {
    RESOURCE_LOCATORS_V1 = new Map<string, ResourceLocatorV1>()
    resourceLocatorEpochV1 = epoch
  }
  return `${scopeFingerprint}\u0000${resourceKey}`
}

function rememberResourceLocatorV1(input: {
  scopeFingerprint: string
  resourceKey: string
  tableName: string
  recordId: number
}): void {
  if (RESOURCE_LOCATORS_V1.size >= MAX_RESOURCE_LOCATORS_V1) {
    RESOURCE_LOCATORS_V1 = new Map<string, ResourceLocatorV1>()
  }
  RESOURCE_LOCATORS_V1.set(locatorCacheKeyV1(input.scopeFingerprint, input.resourceKey), {
    tableName: input.tableName,
    recordId: input.recordId,
  })
}

function fail(code: string, key: CanonContextErrorKey, params?: MessageParams): never {
  throw canonContextError(code, key, params)
}

async function withCanonLocaleErrors<T>(locale: LangCode | undefined, operation: () => Promise<T>): Promise<T> {
  const captured = locale ?? 'zh-CN'
  // As with native projections, resource loading must finish before a DB
  // snapshot. A cold transactional caller fails without waiting for an import.
  if (captured !== 'zh-CN' && !Dexie.currentTransaction) await prepareCanonContextLocale(captured)
  const t = canonContextTranslator(captured)
  try { return await operation() } catch (cause) { throw localizeCanonContextError(localizeStateFieldsError(captured, cause), t) }
}

function localizedInputOperation<I extends { locale?: LangCode }, O>(operation: (input: I) => Promise<O>): (input: I) => Promise<O> {
  return input => {
    const captured = structuredClone(input)
    return withCanonLocaleErrors(captured.locale, () => operation(captured))
  }
}

function resourceSpecs(scope?: FrozenResourceScopeV1): ResourceSpec[] {
  const specs = PROJECT_TABLES.filter((spec): spec is ResourceSpec => spec.resourceIdentity != null)
  return scope == null || scope.workId != null
    ? specs : specs.filter(spec => spec.domainOwner?.allowed.includes('world') === true)
}

type CanonOwnerScopeV1 = WorldOwnerScope & { workId?: number }

function recordInCatalogScope(workspace: CanonOwnerScopeV1, spec: TableSpec, row: unknown) {
  return workspace.workId == null
    ? spec.domainOwner?.allowed.includes('world') === true
      ? assertRecordInScope(workspace, spec.name, row, { owner: 'world' }) : Promise.resolve(false)
    : assertRecordInScope({ ...workspace, workId: workspace.workId }, spec.name, row)
}

export const CANON_RESOURCE_KINDS_V1: readonly ContextResourceKind[] = [...new Set(
  resourceSpecs().map(spec => spec.resourceIdentity.contextKind),
)].sort()

function priority(value: unknown): 'normal' | 'pinned' | 'must-read' {
  return value === 'pinned' || value === 'must-read' ? value : 'normal'
}

function normalizeWeight(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(5, Math.max(0.1, value))
    : 1
}

function normalizeTokenCap(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(Math.min(50_000, Math.max(100, value)))
    : 4000
}

function normalizedPolicy(value: RagFieldPolicy | undefined): Required<RagFieldPolicy> {
  return {
    enabled: isRagSelectionEnabledV1(value),
    weight: normalizeWeight(value?.weight),
    tokenCap: normalizeTokenCap(value?.tokenCap),
    priority: priority(value?.priority),
  }
}

type PolicyRow = Record<string, unknown> & Pick<ResourceRow, 'ragDocumentId' | 'ragPolicy' | 'ragPolicyRevision' | 'ragPolicyHash'>

async function resourcePolicy(row: PolicyRow, fieldKey?: string): Promise<{
  enabled: boolean
  revision: number
  hash: string
  priority: 'normal' | 'pinned' | 'must-read'
  weight: number
  tokenCap: number
}> {
  const raw = row.ragPolicy ?? {}
  const documentHash = await hashCanonProjection({ version: 1, policy: raw })
  if (row.ragPolicyHash && row.ragPolicyHash !== documentHash) {
    fail('policy-hash-mismatch', 'errorPolicyHash', { uid: String(row.ragDocumentId ?? '?') })
  }
  const document = normalizedPolicy(raw)
  if (!fieldKey) {
    return {
      enabled: document.enabled,
      revision: row.ragPolicyRevision ?? 0,
      hash: documentHash,
      priority: document.priority,
      weight: document.weight,
      tokenCap: document.tokenCap,
    }
  }
  const own = normalizedPolicy(raw.fields?.[fieldKey])
  const effective = {
    enabled: isRagSelectionEnabledV1(raw, [fieldKey]),
    weight: raw.fields?.[fieldKey]?.weight == null ? document.weight : own.weight,
    tokenCap: raw.fields?.[fieldKey]?.tokenCap == null ? document.tokenCap : own.tokenCap,
    priority: raw.fields?.[fieldKey]?.priority == null ? document.priority : own.priority,
  }
  return {
    enabled: effective.enabled,
    revision: row.ragPolicyRevision ?? 0,
    hash: await hashCanonProjection({ version: 1, documentHash, fieldKey, effective }),
    priority: effective.priority,
    weight: effective.weight,
    tokenCap: effective.tokenCap,
  }
}

function exactValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value == null) return ''
  try {
    return canonicalStringify(value)
  } catch {
    return ''
  }
}

function isMeaningful(value: unknown, exact: string): boolean {
  if (value == null || !exact.trim()) return false
  if (['[]', '{}', 'null'].includes(exact.trim())) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value as object).length > 0
  return true
}

function presentedValue(tableName: string, fieldKey: string, exact: string): string {
  return tableName === 'chapters' && fieldKey === 'content' ? htmlToPlainText(exact) : exact.trim()
}

function labelForField(field: FieldSpec | undefined, fieldKey: string): string {
  return field?.label
    ?? field?.labels?.find(label => /[\u3400-\u9fff]/.test(label))
    ?? fieldKey
}

function semanticFieldAllowed(key: string, value: unknown): boolean {
  if (SYSTEM_FIELDS.has(key) || key.startsWith('_') || key.endsWith('Hash')) return false
  if (key.endsWith('Id') || key.endsWith('Ids')) return false
  if (typeof value === 'function'
    || (typeof Blob !== 'undefined' && value instanceof Blob)
    || value instanceof ArrayBuffer) return false
  return true
}

async function fieldsForRow(spec: ResourceSpec, row: ResourceRow, native?: NativeCanonPresentationV1): Promise<FieldProjectionV1[]> {
  if (spec.resourceIdentity.enabledField && row[spec.resourceIdentity.enabledField] !== true) return []
  const registered = spec.resourceIdentity.descriptorMode === 'registered-fields'
    ? (FIELD_BY_TARGET.get(spec.name) ?? [])
    : null
  const definitions = registered
    ? [...new Map(registered.map(item => [item.field, item])).values()]
      .map(field => ({ key: field.field, field }))
    : Object.keys(row).sort().map(key => ({ key, field: undefined }))
  const projected: FieldProjectionV1[] = []
  for (const definition of definitions) {
    // A registered proposal field isn't an approved context reader. Domain
    // annotations require the typed, reviewed projection introduced in NW-1C;
    // don't expose receipts/private plans through this legacy field fallback.
    if (spec.worldSemantic?.projector?.annotationFields.some(field => field === definition.key)) continue
    const value = row[definition.key]
    if (!semanticFieldAllowed(definition.key, value)) continue
    const exact = exactValue(value)
    if (!isMeaningful(value, exact)) continue
    const contextRule = definition.field ?? FIELD_BY_TARGET.get(spec.name)?.find(field => field.field === definition.key)
    if (contextRule?.contextEnabled && !contextRule.contextEnabled(value)) continue
    // A compiled short-story card has owned field labels but author-owned values.
    // Native presentation can replace only that complete known wrapper; canonical
    // content, source refs, revision and hashes still point to the original row.
    let shortCardDisplay: string | undefined
    if (native && spec.name === 'outlineNodes' && definition.key === 'summary' && typeof row.workId === 'number') {
      const candidate = shortNovelModelCardV1(native.locale, exact)
      if (candidate !== exact && (await db.works.get(row.workId))?.novelProfile === 'short') shortCardDisplay = candidate
    }
    projected.push({
      key: definition.key,
      label: labelForField(definition.field, definition.key),
      ...(native ? { displayLabel: nativeFieldLabel(spec, definition.field, definition.key, native) } : {}),
      ...(shortCardDisplay !== undefined ? { displayContent: shortCardDisplay } : {}),
      ...(native && spec.name === 'codexCategories' && definition.key === 'name'
        ? { displayContent: codexCategoryDisplayName(native.locale, codexCategoryPresentationIdentity(row)) } : {}),
      ...(native && spec.name === 'codexCategories' && definition.key === 'fieldSchema' && typeof row.fieldSchema === 'string'
        ? { displayLabel: codexUiTranslator(native.locale)('schemaPresentation'),
          displayContent: renderCodexFieldSchemaPresentation(native.locale, { ...codexCategoryPresentationIdentity(row), fieldSchema: row.fieldSchema }) } : {}),
      exact,
      presented: presentedValue(spec.name, definition.key, exact),
      sourceFields: [{ key: definition.key, exact }],
    })
  }

  // Codex 自定义字段使用稳定 custom.* 命名空间；定义实时派生自分类 schema，不维护第二份字段清单。
  if (spec.name === 'codexEntries' && typeof row.categoryId === 'number') {
    const category = await db.codexCategories.get(row.categoryId)
    if (category?.projectId === row.projectId) {
      const stored = parseEntryFields(typeof row.fields === 'string' ? row.fields : undefined)
      const fieldsExact = exactValue(row.fields)
      for (const definition of parseFieldSchema(category.fieldSchema)) {
        const value = stored[definition.key]
        const exact = exactValue(value)
        if (!isMeaningful(value, exact)) continue
        projected.push({
          key: `custom.${definition.key}`,
          label: definition.label || definition.key,
          ...(native ? { displayLabel: codexFieldPresentation(native.locale, category, definition).label,
            displayContent: codexFieldPresentation(native.locale, category, definition).optionLabel(exact.trim()) } : {}),
          exact,
          presented: exact.trim(),
          sourceFields: [{ key: 'fields', exact: fieldsExact }],
        })
      }
    }
  }

  // 物品流水提供一个当前的聚合事件资源，证据仍精确指向组成它的实际源字段。
  if (spec.name === 'itemLedger') {
    const holder = typeof row.heldByName === 'string' && row.heldByName.trim() ? row.heldByName.trim() : '未知持有人'
    const itemName = exactValue(row.itemName).trim()
    const quantity = exactValue(row.quantity).trim()
    const action = row.action === 'gain' ? '获得' : '消耗'
    const chapterTitle = exactValue(row.chapterTitle).trim()
    if (itemName && quantity) {
      projected.push({
        key: 'event',
        label: '物品事件',
        ...(native ? { displayLabel: native.t('itemEvent'), displayContent: native.t(row.action === 'gain' ? 'itemGain' : 'itemConsume', {
          holder: typeof row.heldByName === 'string' && row.heldByName.trim() ? row.heldByName.trim() : native.t('unknownHolder'),
          quantity, item: itemName, chapter: chapterTitle ? native.t('chapterSuffix', { title: chapterTitle }) : '',
        }) } : {}),
        exact: `${holder}${action}${quantity} × ${itemName}${chapterTitle ? `（${chapterTitle}）` : ''}`,
        presented: `${holder}${action}${quantity} × ${itemName}${chapterTitle ? `（${chapterTitle}）` : ''}`,
        sourceFields: ['heldByName', 'action', 'quantity', 'itemName', 'chapterTitle']
          .filter(key => isMeaningful(row[key], exactValue(row[key])))
          .map(key => ({ key, exact: exactValue(row[key]) })),
      })
    }
  }
  return projected
}

function short(value: string, limit = 240): string {
  const normalized = value.replace(/\s+/g, ' ').trim()
  return normalized.length <= limit ? normalized : `${normalized.slice(0, limit - 1)}…`
}

function rowTitle(spec: ResourceSpec, row: ResourceRow, native?: NativeCanonPresentationV1): string {
  // History rows identify occurrences, not one definition of the named item
  // or event. Their fields share the registered portable occurrence identity.
  if (spec.name === 'itemLedger' || spec.name === 'storyTimelineEvents') {
    const key = spec.name === 'itemLedger' ? 'itemName' : 'title'
    const name = isRagSelectionEnabledV1(row.ragPolicy, [key]) ? exactValue(row[key]).trim() : ''
    return `${name || (native ? nativeTableLabel(spec, native) : spec.resourceIdentity.label)} · ${row.ragDocumentId}`
  }
  for (const key of ['title', 'name', 'entityName', 'subjectName', 'itemName', 'key']) {
    if (!isRagSelectionEnabledV1(row.ragPolicy, [key])) continue
    const value = row[key]
    if (typeof value === 'string' && value.trim()) return native && spec.name === 'codexCategories' && key === 'name'
      ? codexCategoryDisplayName(native.locale, codexCategoryPresentationIdentity(row)).trim() : value.trim()
  }
  // Singleton worldview rows intentionally have no author-facing name. Preserve
  // the established library label instead of rendering the source label twice.
  if (spec.name === 'worldviews') {
    return native ? native.t(row.worldGroupId == null ? 'primaryWorldview' : 'currentWorldview') : row.worldGroupId == null ? '主世界观' : '当前世界观'
  }
  // A table label is not an author-supplied name. Distinguish unnamed records
  // with their portable identity so ID remapping does not change the projection.
  return `${native ? nativeTableLabel(spec, native) : spec.resourceIdentity.label} · ${row.ragDocumentId}`
}

function revisionOf(row: ResourceRow): number {
  return typeof row.updatedAt === 'number' ? row.updatedAt : typeof row.createdAt === 'number' ? row.createdAt : 0
}

async function sourceRef(
  spec: ResourceSpec,
  row: ResourceRow,
  fieldKey: string,
  exact: string,
): Promise<ContextSourceRefV1> {
  if (!Number.isInteger(row.id)) fail('record-id', 'errorRecordId', { table: spec.name })
  const contentHash = await hashCanonText(exact)
  return {
    table: spec.name,
    recordId: row.id!,
    field: fieldKey,
    revision: revisionOf(row),
    contentHash,
    anchor: { start: 0, end: exact.length, quoteHash: contentHash },
  }
}

async function scopeForRow(
  frozen: FrozenResourceScopeV1,
  spec: ResourceSpec,
  row: ResourceRow,
): Promise<ContextResourceDescriptorV1['scope']> {
  const result: ContextResourceDescriptorV1['scope'] = { projectId: frozen.projectId }
  const locator = spec.domainOwner?.locator
  if (locator?.kind === 'parent') {
    const parentSpec = REGISTRY_BY_NAME.get(locator.table)
    const parentId = row[locator.field]
    const parent = parentSpec && typeof parentId === 'number'
      ? await parentSpec.table.get(parentId) as ResourceRow | undefined
      : undefined
    if (!parentSpec || !parent || parent.projectId !== frozen.projectId) {
      fail('owner-parent', 'errorOwnerParent', { table: spec.name, id: String(row.id ?? '?') })
    }
    Object.assign(result, await scopeForRow(frozen, parentSpec as ResourceSpec, parent))
  }
  const allowed = spec.domainOwner?.allowed ?? []
  const hasWorld = typeof row.worldId === 'number'
  const hasWork = typeof row.workId === 'number'
  if (hasWorld || (allowed.includes('world') && !allowed.includes('work'))) result.worldId = (row.worldId as number | undefined) ?? frozen.worldId
  if (hasWork || (allowed.includes('work') && !allowed.includes('world'))) result.workId = (row.workId as number | undefined) ?? frozen.workId
  if (result.workId != null && result.worldId == null) result.worldId = frozen.worldId
  const group = await worldGroupForRow(spec, row, frozen.worldGroupId)
  if (group !== undefined) result.worldGroupId = group
  const chapterId = chapterForRow(spec.name, row)
  if (chapterId != null) result.chapterId = chapterId
  return result
}

async function worldGroupForRow(
  spec: ResourceSpec,
  row: ResourceRow,
  fallback: number | null | undefined,
): Promise<number | null | undefined> {
  if (spec.name === 'worldGroups') return row.id ?? undefined
  if (spec.name === 'worldGroupLinks') return fallback
  // Codex 分类 schema 属于整个 World，而不是某个 worldGroup。
  if (spec.name === 'codexCategories') return undefined
  // Story arcs without a saved group use the default scope, including older rows
  // whose optional foreign key becomes an explicit null on backup restoration.
  if (spec.name === 'storyArcs' && row.worldGroupId == null) return null
  if (typeof row.worldGroupId === 'number' || row.worldGroupId === null) return row.worldGroupId as number | null
  if (spec.homeWorldScoped) return (row.homeWorldGroupId as number | null | undefined) ?? null
  let outlineNodeId: number | undefined
  if (spec.name === 'chapters') outlineNodeId = row.outlineNodeId as number | undefined
  else if (spec.name === 'detailedOutlines') outlineNodeId = row.outlineNodeId as number | undefined
  else if (spec.name === 'emotionBeatCards') {
    const chapter = await db.chapters.get(row.chapterId as number)
    outlineNodeId = chapter?.outlineNodeId
  }
  if (outlineNodeId != null) return (await db.outlineNodes.get(outlineNodeId))?.worldGroupId ?? null
  return undefined
}

function chapterForRow(tableName: string, row: ResourceRow): number | undefined {
  if (tableName === 'chapters') return row.id
  for (const key of ['chapterId', 'sourceChapterId', 'lastActiveChapterId', 'plantChapterId']) {
    if (typeof row[key] === 'number') return row[key] as number
  }
  return undefined
}

async function visibleInScope(
  workspace: CanonOwnerScopeV1,
  frozen: FrozenResourceScopeV1,
  spec: ResourceSpec,
  row: ResourceRow,
): Promise<boolean> {
  if (row.projectId !== frozen.projectId || !await recordInCatalogScope(workspace, spec, row)) return false
  if (spec.name === 'knowledgeLedger'
    && Object.prototype.hasOwnProperty.call(frozen, 'characterId')) {
    return frozen.characterId != null && row.characterId === frozen.characterId
  }
  const selectedGroup = frozen.worldGroupId
  if (spec.name === 'worldGroups') return selectedGroup == null || row.id === selectedGroup
  if (spec.name === 'worldGroupLinks') {
    return selectedGroup == null
      || row.fromGroupId === selectedGroup
      || row.toGroupId === selectedGroup
  }
  if (spec.homeWorldScoped) {
    return row.isCrossWorld === true || ((row.homeWorldGroupId ?? null) === (selectedGroup ?? null))
  }
  if (spec.worldScoped) {
    const field = spec.worldGroupField ?? 'worldGroupId'
    return (row[field] ?? null) === (selectedGroup ?? null)
  }
  const derivedGroup = await worldGroupForRow(spec, row, undefined)
  return derivedGroup === undefined || derivedGroup === (selectedGroup ?? null)
}

function recordKey(spec: ResourceSpec, row: ResourceRow): string {
  const identity = spec.resourceIdentity
  if (!isPortableResourceUidV1(row.ragDocumentId, identity.resourceKind)) {
    fail('identity-missing', 'errorIdentityMissing', { table: spec.name, id: String(row.id ?? '?') })
  }
  return `${identity.contextKind}:${row.ragDocumentId}`
}

function fieldKey(spec: ResourceSpec, row: ResourceRow, key: string): string {
  return `${recordKey(spec, row)}:field:${encodeURIComponent(key)}`
}

/** Generic record/field publication only; callers must first resolve and scope
 * their rows. This shares the Provider projection, not a second read authority.
 * Nested resources and access/visibility remain the Gateway's responsibility. */
export async function canonRowResourceKeysV1(tableName: string, row: ResourceRow | undefined, locale?: LangCode): Promise<{
  record: string | null
  fields: Record<string, string>
}> {
  row = structuredClone(row)
  return withCanonLocaleErrors(locale, async () => {
    const spec = REGISTRY_BY_NAME.get(tableName)
    if (!spec?.resourceIdentity) fail('resource-table', 'errorResourceTable', { table: tableName })
    if (!row?.ragDocumentId) return { record: null, fields: {} }
    const resourceSpec = spec as ResourceSpec
    const fields = await fieldsForRow(resourceSpec, row)
    return {
      record: fields.length ? recordKey(resourceSpec, row) : null,
      fields: Object.fromEntries(fields.map(field => [field.key, fieldKey(resourceSpec, row, field.key)])),
    }
  })
}

async function temporalFactTitle(row: ResourceRow, native?: NativeCanonPresentationV1): Promise<{ canonical: string; display?: string }> {
  const predicate = getFactPredicate(String(row.predicate ?? ''))
  const titleFields = ['subjectName', 'predicate', ...(!predicate || (predicate.cardinality === 'single' && predicate.factKind === 'state') ? [] : ['value'])]
  if (!isRagSelectionEnabledV1(row.ragPolicy, titleFields)) return { canonical: `事实 · ${row.ragDocumentId}`, ...(native ? { display: native.t('factFallback', { uid: row.ragDocumentId! }) } : {}) }
  const subject = exactValue(row.subjectName).trim() || '未命名主体'
  const title = `${subject} ｜ ${predicate?.label ?? exactValue(row.predicate)}`
  let display: string | undefined
  if (native) {
    if (predicate) canonContextSourceLabel(`predicate_${predicate.key}`, predicate.label)
    display = `${exactValue(row.subjectName).trim() || native.t('factUnnamedSubject')} ｜ ${predicate ? native.t(`predicate_${predicate.key}`) : exactValue(row.predicate)}`
  }
  if (!predicate || (predicate.cardinality === 'single' && predicate.factKind === 'state')) return { canonical: title, display }
  const source = typeof row.sourceChapterId === 'number' ? await db.chapters.get(row.sourceChapterId) : undefined
  const sourceIdentity = source?.projectId === row.projectId && (source as typeof source & { workId?: number | null }).workId === row.workId ? source.ragDocumentId : undefined
  return { canonical: `${title} ｜ ${exactValue(row.value)}${sourceIdentity ? ` ｜ 来源章 ${sourceIdentity}` : ''}`,
    ...(display === undefined ? {} : { display: `${display} ｜ ${exactValue(row.value)}${sourceIdentity ? ` ｜ ${native!.t('factSourceChapter', { uid: sourceIdentity })}` : ''}` }) }
}

function relationKind(field: string): ContextResourceRelationV1['kind'] {
  if (field === 'parentId' || field === 'moduleId') return 'parent'
  if (/CharacterId$/.test(field)) return 'same-entity'
  if (/ChapterId$/.test(field)) return 'appears-in'
  if (/GroupId$/.test(field)) return 'world-link'
  return 'depends-on'
}

async function relationsForRow(spec: ResourceSpec, row: ResourceRow): Promise<ContextResourceRelationV1[]> {
  const relations: ContextResourceRelationV1[] = []
  for (const remap of spec.exportRemap ?? []) {
    const value = row[remap.field]
    if (!Number.isInteger(value)) continue
    const targetSpec = REGISTRY_BY_NAME.get(remap.remapVia)
    if (!targetSpec?.resourceIdentity) continue
    const target = await targetSpec.table.get(value as number) as ResourceRow | undefined
    if (!target || !isPortableResourceUidV1(target.ragDocumentId, targetSpec.resourceIdentity.resourceKind)) continue
    relations.push({
      kind: relationKind(remap.field),
      targetResourceKey: `${targetSpec.resourceIdentity.contextKind}:${target.ragDocumentId}`,
      direction: 'outgoing',
    })
  }
  return [...new Map(relations.map(item => [
    `${item.kind}\u0000${item.targetResourceKey}\u0000${item.direction}`,
    item,
  ])).values()].sort((left, right) => left.targetResourceKey.localeCompare(right.targetResourceKey))
}

function timeRangeForRow(tableName: string, row: ResourceRow): ContextTimeRangeV1 | undefined {
  if (tableName === 'chapters') {
    return { start: row.order as number | undefined, end: row.order as number | undefined, ...(row.id == null ? {} : { throughChapterId: row.id }) }
  }
  if (tableName === 'outlineNodes') {
    return { start: row.order as number | undefined, end: row.order as number | undefined }
  }
  if (tableName === 'temporalFacts') {
    return {
      start: row.validFromChapterId as number | undefined,
      end: row.validToChapterId as number | undefined,
      ...(typeof row.validToChapterId === 'number' ? { throughChapterId: row.validToChapterId } : {}),
    }
  }
  const chapterId = chapterForRow(tableName, row)
  if (chapterId != null) return { throughChapterId: chapterId }
  for (const key of ['date', 'time', 'year', 'timestamp']) {
    if (typeof row[key] === 'string' || typeof row[key] === 'number') return { start: row[key] as string | number }
  }
  return undefined
}

async function chapterDerivedAuthority(row: ResourceRow, field: string): Promise<ContextResourceAuthorityV1> {
  if (!['summary', 'continuityHandoff', 'planReconciliation'].includes(field)) return 'author-canon'
  if (typeof row.content !== 'string') return 'candidate'
  const chapter = row as unknown as Chapter
  const status = await keepCanonDigestAlive(() => getChapterDerivedMemoryStatus(chapter))
  if (field === 'summary') return status.summary === 'verified' ? 'derived-summary' : 'candidate'
  if (field === 'continuityHandoff') return status.handoff === 'verified' ? 'derived-summary' : 'candidate'
  const reconciliation = chapter.planReconciliation
  if (!reconciliation || reconciliation.sourceTextHash !== status.currentSourceTextHash
    || reconciliation.textNormalizationVersion !== CHAPTER_TEXT_NORMALIZATION_VERSION) return 'candidate'
  return 'derived-summary'
}

async function authorityFor(spec: ResourceSpec, row: ResourceRow, field?: string): Promise<ContextResourceAuthorityV1> {
  if (spec.name === 'chapters' && field) return chapterDerivedAuthority(row, field)
  if (spec.name === 'temporalFacts' || spec.name === 'knowledgeLedger') {
    return row.status === 'confirmed' ? 'confirmed-evidence' : 'candidate'
  }
  if (spec.name === 'characterDrivenPlans') return row.status === 'adopted' ? 'author-canon' : 'candidate'
  if (spec.name === 'narrativeModules' || spec.name === 'narrativeNodes') {
    return row.status === 'draft' ? 'candidate' : 'author-canon'
  }
  if (spec.name === 'inspirationWorkspaces') return 'candidate'
  if (spec.name === 'userStyleProfiles') return 'derived-summary'
  if (spec.name === 'references' && (field === 'analysisSummary' || field === 'importedData')) return 'derived-summary'
  if (spec.name === 'cultivationProgress') return 'confirmed-evidence'
  return 'author-canon'
}

function conservativeAuthority(values: readonly ContextResourceAuthorityV1[]): ContextResourceAuthorityV1 {
  if (values.includes('candidate')) return 'candidate'
  if (values.includes('derived-summary')) return 'derived-summary'
  if (values.includes('confirmed-evidence')) return 'confirmed-evidence'
  if (values.includes('adopted-canon')) return 'adopted-canon'
  return 'author-canon'
}

function projectionPolicyFields(spec: ResourceSpec, row: ResourceRow, field: FieldProjectionV1): string[] {
  return [...new Set([
    ...ragSourceFieldPolicyKeysV1(spec.name, field.key, row.fields),
    ...field.sourceFields.map(source => source.key),
  ])]
}

/** Recompute the field policy stored by pre-dependency Canon providers.
 * Historical evidence comparison only; a fresh read still uses projectionPolicy. */
export async function historicalCanonFieldPolicyHashV1(row: PolicyRow, fieldKey: string, locale?: LangCode): Promise<string> {
  row = structuredClone(row)
  return withCanonLocaleErrors(locale, async () => {
    const policy = await resourcePolicy(row, fieldKey)
    if (!policy.enabled) fail('policy-disabled', 'errorPolicyDisabled')
    return policy.hash
  })
}

async function projectionPolicy(input: {
  spec: ResourceSpec
  row: ResourceRow
  policyField?: string
  policyFields?: readonly string[]
  sourceRefs: readonly ContextSourceRefV1[]
  policyDependencies?: readonly CanonPolicyDependencyV1[]
}) {
  const own = await resourcePolicy(input.row, input.policyField)
  const fields = input.policyFields ?? (input.policyField ? [input.policyField] : [])
  const dependencies: CanonPolicyDependencyV1[] = [...(input.policyDependencies ?? [])]
  // A complete aggregate dependency contract replaces its bounded evidence
  // sample. Ordinary resources derive their permissions from exact source refs.
  if (input.policyDependencies === undefined) {
    for (const ref of input.sourceRefs) {
      if (typeof ref.recordId !== 'number' || !Number.isSafeInteger(ref.recordId) || ref.recordId < 0) {
        fail('policy-source-record', 'errorPolicySourceRecord', { table: ref.table })
      }
      const sourceRow = ref.table === input.spec.name && ref.recordId === input.row.id
        ? input.row
        : await REGISTRY_BY_NAME.get(ref.table)?.table.get(ref.recordId) as ResourceRow | undefined
      if (!sourceRow) fail('policy-source-missing', 'errorPolicySourceMissing', { table: ref.table, id: String(ref.recordId) })
      dependencies.push({ table: ref.table, row: sourceRow, fields: [ref.field] })
    }
  }
  const grouped = new Map<string, { table: string; row: ResourceRow; fields: Set<string>; required: boolean }>()
  for (const dependency of dependencies) {
    const required = dependency.required !== false
    const identity = REGISTRY_BY_NAME.get(dependency.table)?.resourceIdentity
    if (!identity || !isPortableResourceUidV1(dependency.row.ragDocumentId, identity.resourceKind)) {
      fail('policy-source-identity', 'errorPolicySourceIdentity', { table: dependency.table, id: String(dependency.row.id) })
    }
    const key = `${dependency.table}:${dependency.row.ragDocumentId}:${required}`
    const group = grouped.get(key)
    grouped.set(key, { ...dependency, fields: new Set([...(group?.fields ?? []), ...dependency.fields]), required })
  }
  const snapshots = await Promise.all([...grouped.entries()].sort(([left], [right]) => left.localeCompare(right))
    .map(async ([, dependency]) => {
      const policy = await resourcePolicy(dependency.row)
      const dependencyFields = [...dependency.fields].sort()
      return {
        table: dependency.table,
        sourceUid: dependency.row.ragDocumentId,
        fields: dependencyFields,
        required: dependency.required,
        enabled: isRagSelectionEnabledV1(dependency.row.ragPolicy, dependencyFields),
        revision: policy.revision,
        policyHash: policy.hash,
      }
    }))
  return {
    ...own,
    enabled: isRagSelectionEnabledV1(input.row.ragPolicy, fields) && snapshots.every(item => !item.required || item.enabled),
    revision: snapshots.reduce((revision, item) => Math.max(revision, item.revision), own.revision),
    hash: await hashCanonProjection({ version: 1, ownPolicyHash: own.hash, fields: [...fields].sort(), dependencies: snapshots }),
  }
}

async function makeDescriptor(input: {
  spec: ResourceSpec
  row: ResourceRow
  frozenScope: FrozenResourceScopeV1
  resourceKey: string
  title: string
  shortSummary: string
  fullContent: string
  focusedContent?: string
  display?: { native: NativeCanonPresentationV1; title: string; shortSummary: string; fullContent: string; focusedContent?: string }
  sourceRefs: ContextSourceRefV1[]
  relations: ContextResourceRelationV1[]
  authority: ContextResourceAuthorityV1
  originalTokenEstimate?: number
  policyField?: string
  policyFields?: readonly string[]
  policyDependencies?: readonly CanonPolicyDependencyV1[]
  timeRange?: ContextTimeRangeV1
}): Promise<ProjectedResourceV1> {
  const policy = await projectionPolicy(input)
  const sourceRefs = [...new Map(input.sourceRefs.map(ref => [
    `${ref.table}\u0000${ref.recordId}\u0000${ref.field}\u0000${ref.revision}\u0000${ref.contentHash}`,
    ref,
  ])).values()]
  const contentRevision = sourceRefs.reduce<number | string>((latest, ref) => (
    typeof latest === 'number' && typeof ref.revision === 'number'
      ? Math.max(latest, ref.revision)
      : String(ref.revision) > String(latest) ? ref.revision : latest
  ), 0)
  const contentHash = await hashCanonText(input.fullContent)
  const result: ProjectedResourceV1 = {
    descriptor: {
      version: 1,
      resourceKey: input.resourceKey,
      sourceKey: PROVIDER_SOURCE_KEY,
      kind: input.spec.resourceIdentity.contextKind,
      title: input.title,
      shortSummary: short(input.shortSummary),
      authority: input.authority,
      contentRevision,
      contentHash,
      policyRevision: policy.revision,
      policyHash: policy.hash,
      ...(policy.enabled ? {} : { automaticSelectionEnabled: false }),
      scope: await scopeForRow(input.frozenScope, input.spec, input.row),
      relations: input.relations,
      ...(input.timeRange ? { timeRange: input.timeRange } : {}),
      sourceRefs,
      tokenEstimate: {
        index: estimateTokens(`${input.title}\n${short(input.shortSummary)}`),
        summary: estimateTokens(short(input.shortSummary, 600)),
        focused: estimateTokens(input.focusedContent ?? input.fullContent),
        full: estimateTokens(input.fullContent),
        original: input.originalTokenEstimate ?? estimateTokens(input.fullContent),
      },
      availableDepths: ['index', 'summary', 'focused', 'full', 'original'],
      priority: policy.priority,
      retrievalWeight: policy.weight,
      tokenCap: policy.tokenCap,
    },
    fullContent: input.fullContent,
    focusedContent: input.focusedContent ?? input.fullContent,
  }
  if (input.display) {
    const d = input.display, summary = short(d.shortSummary)
    const bodies = { index: `${d.title}\n${summary}`, summary, focused: d.focusedContent ?? d.fullContent, full: d.fullContent }
    result.descriptor.presentation = await keepCanonDigestAlive(() => createResourcePresentationMetadataV1(result.descriptor, {
      locale: d.native.locale, catalogVersion: CANON_CONTEXT_PRESENTATION_VERSION, title: d.title, shortSummary: summary, bodies,
    }))
    result.display = { locale: d.native.locale, bodies, marker: d.native.t('truncated') }
  }
  return result
}

async function genericResources(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1[]> {
  const fields = await fieldsForRow(spec, row, native)
  if (!fields.length) return []
  const factTitle = spec.name === 'temporalFacts' ? await temporalFactTitle(row, native) : undefined
  const baseTitle = factTitle?.canonical ?? rowTitle(spec, row)
  const groupId = spec.homeWorldScoped
    ? (typeof row.homeWorldGroupId === 'number' ? row.homeWorldGroupId : null)
    : (typeof row.worldGroupId === 'number' ? row.worldGroupId : null)
  const group = groupId == null ? undefined : await db.worldGroups.get(groupId)
  const scopeIdentity = spec.homeWorldScoped && row.isCrossWorld === true
    ? '跨世界'
    : group?.projectId === row.projectId && isRagSelectionEnabledV1(group.ragPolicy, ['name']) ? `世界：${group.name}` : ''
  // Power rule records remain independent even when authors give them the same
  // name. Preserve the registered portable record identity in the published
  // title, so mandatory reads do not mistake distinct rules for competing Canon.
  // Other resource kinds retain the existing same-name conflict protection.
  const powerRecordHash = spec.name === 'powerSystems' ? await hashCanonText(recordKey(spec, row)) : undefined
  const recordTitle = powerRecordHash ? `${baseTitle} · 规则记录 ${powerRecordHash}` : baseTitle
  const title = scopeIdentity ? `${recordTitle} · ${scopeIdentity}` : recordTitle
  const relations = await relationsForRow(spec, row)
  const refsByField = await Promise.all(fields.map(current => Promise.all(
    current.sourceFields.map(source => sourceRef(spec, row, source.key, source.exact)),
  )))
  const fieldAuthorities = await Promise.all(fields.map(current => authorityFor(spec, row, current.key)))
  const enabledFields = fields.filter(current => isRagSelectionEnabledV1(row.ragPolicy, projectionPolicyFields(spec, row, current)))
  // Keep every exact field for author inspection. A partial record is not a
  // sufficient full-record mandatory read; its open fields remain selectable.
  const bodyFields = new Set(enabledFields.length ? enabledFields : fields)
  const recordFields = fields.filter(current => bodyFields.has(current))
  const body = [`【${spec.resourceIdentity.label} / ${title}】`, ...(spec.name === 'references' ? [REFERENCE_APPLICATION_SKILL] : []), ...recordFields.map(current => `${current.label}：${current.presented}`)].join('\n')
  const preferred = recordFields.find(current => ['summary', 'description', 'overview', 'logline', 'progressNote'].includes(current.key)) ?? recordFields[0]
  const displayNative = native
  const displayScope = displayNative ? spec.homeWorldScoped && row.isCrossWorld === true
    ? displayNative.t('crossWorld')
    : group?.projectId === row.projectId && isRagSelectionEnabledV1(group.ragPolicy, ['name']) ? displayNative.t('worldName', { name: group.name }) : '' : ''
  const displayBase = displayNative ? factTitle?.display ?? rowTitle(spec, row, displayNative) : ''
  const displayRecordTitle = displayNative && powerRecordHash ? displayNative.t('powerRuleRecordTitle', { title: displayBase, hash: powerRecordHash }) : displayBase
  const displayTitle = displayScope ? `${displayRecordTitle} · ${displayScope}` : displayRecordTitle
  const displayValue = (field: FieldProjectionV1) => field.displayContent ?? field.presented
  const referenceInstruction = native && spec.name === 'references' ? native.t('referenceApplication') : ''
  const displayRecord = displayNative ? {
    native: displayNative, title: `${nativeTableLabel(spec, displayNative)} · ${displayTitle}`,
    shortSummary: displayValue(preferred),
    fullContent: [displayNative.t('recordHeader', { type: nativeTableLabel(spec, displayNative), title: displayTitle }),
      ...(referenceInstruction ? [referenceInstruction] : []), ...recordFields.map(field => displayNative.t('fieldLine', { label: field.displayLabel ?? field.label, value: displayValue(field) }))].join('\n'),
    focusedContent: referenceInstruction ? `${referenceInstruction}\n${displayValue(preferred)}` : displayValue(preferred),
  } : undefined
  const record = await makeDescriptor({
    spec,
    row,
    frozenScope,
    resourceKey: recordKey(spec, row),
    ...(displayRecord ? { display: displayRecord } : {}),
    title: `${spec.resourceIdentity.label} · ${title}`,
    shortSummary: preferred.presented,
    fullContent: body,
    focusedContent: spec.name === 'references' ? `${REFERENCE_APPLICATION_SKILL}\n${preferred.presented}` : preferred.presented,
    sourceRefs: refsByField.flatMap((refs, index) => bodyFields.has(fields[index]) ? refs : []),
    relations,
    authority: conservativeAuthority(fieldAuthorities.filter((_, index) => bodyFields.has(fields[index]))),
    policyFields: fields.flatMap(current => projectionPolicyFields(spec, row, current)),
    timeRange: timeRangeForRow(spec.name, row),
  })
  const fieldResources = await Promise.all(fields.map(async (current, index) => makeDescriptor({
    spec,
    row,
    frozenScope,
    resourceKey: fieldKey(spec, row, current.key),
    ...(displayNative ? { display: { native: displayNative, title: `${displayTitle} · ${current.displayLabel ?? current.label}`, shortSummary: displayValue(current), fullContent: referenceInstruction && ['analysisSummary', 'importedData'].includes(current.key) ? `${referenceInstruction}\n${displayValue(current)}` : displayValue(current) } } : {}),
    title: `${title} · ${current.label}`,
    shortSummary: current.presented,
    fullContent: spec.name === 'references' && ['analysisSummary', 'importedData'].includes(current.key)
      ? `${REFERENCE_APPLICATION_SKILL}\n${current.presented}` : current.presented,
    originalTokenEstimate: estimateTokens(current.exact),
    sourceRefs: refsByField[index],
    relations: [{ kind: 'parent', targetResourceKey: recordKey(spec, row), direction: 'outgoing' }, ...relations],
    authority: fieldAuthorities[index],
    policyField: current.key,
    policyFields: projectionPolicyFields(spec, row, current),
    timeRange: timeRangeForRow(spec.name, row),
  })))
  return [record, ...fieldResources]
}

async function nestedStoryStages(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1[]> {
  if (spec.name !== 'storyArcs' || typeof row.stages !== 'string') return []
  const stages = parseStages(row.stages, native?.registered)
  const ref = await sourceRef(spec, row, 'stages', row.stages)
  const relations = await relationsForRow(spec, row)
  const nested = await Promise.all(stages.map(async stage => {
    const stageKey = `${recordKey(spec, row)}:stage:${encodeURIComponent(stage.id)}`
    // A stage title can recur in the same Arc. Its portable parent+stage key
    // identifies the occurrence; a digest also preserves opaque IDs that a
    // normalized-name conflict check would otherwise collapse.
    const stageKeyHash = await hashCanonText(stageKey)
    const stageTitle = `${rowTitle(spec, row)} · ${stage.title} · ${stageKeyHash}`
    const displayStageTitle = native ? `${rowTitle(spec, row, native)} · ${stage.title} · ${stageKeyHash}` : undefined
    const body = canonicalStringify(stage)
    const stageResource = await makeDescriptor({
      spec,
      row,
      frozenScope,
      resourceKey: stageKey,
      ...(native ? { display: { native, title: displayStageTitle!, shortSummary: stage.description || stage.title, fullContent: body } } : {}),
      title: stageTitle,
      shortSummary: stage.description || stage.title,
      fullContent: body,
      sourceRefs: [ref],
      relations: [{ kind: 'parent', targetResourceKey: recordKey(spec, row), direction: 'outgoing' }, ...relations],
      authority: 'author-canon',
      policyField: 'stages',
      timeRange: { start: stage.startVolume, end: stage.endVolume },
    })
    const eventResources = await Promise.all(stage.keyEvents.map((event, index) => makeDescriptor({
      spec,
      row,
      frozenScope,
      // StoryStage currently owns stable IDs while key events are ordered values.
      // The stable parent stage plus ordinal keeps an unchanged event addressable
      // without inventing a second identity outside the registered schema.
      resourceKey: `${stageKey}:event:${index + 1}`,
      ...(native ? { display: { native, title: `${displayStageTitle} · ${native.t('keyEvent', { index: String(index+1) })}`, shortSummary: event, fullContent: event } } : {}),
      title: `${stageTitle} · 关键事件 ${index + 1}`,
      shortSummary: event,
      fullContent: event,
      sourceRefs: [ref],
      relations: [{ kind: 'parent', targetResourceKey: stageKey, direction: 'outgoing' }, ...relations],
      authority: 'author-canon',
      policyField: 'stages',
      timeRange: { start: stage.startVolume, end: stage.endVolume },
    })))
    return [stageResource, ...eventResources]
  }))
  return nested.flat()
}

async function nestedDetailedScenes(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1[]> {
  if (spec.name !== 'detailedOutlines') return []
  const scenes = normalizeDetailedScenes(row.scenes, native?.registered)
  if (!scenes.length) return []
  const exact = exactValue(row.scenes)
  const ref = await sourceRef(spec, row, 'scenes', exact)
  const relations = await relationsForRow(spec, row)
  return Promise.all(scenes.map(scene => makeDescriptor({
    spec,
    row,
    frozenScope,
    resourceKey: `${recordKey(spec, row)}:scene:${encodeURIComponent(scene.sceneId)}`,
    ...(native ? { display: { native, title: `${rowTitle(spec, row, native)} · ${scene.title}`, shortSummary: scene.summary || scene.title, fullContent: canonicalStringify(scene) } } : {}),
    title: `${rowTitle(spec, row)} · ${scene.title}`,
    shortSummary: scene.summary || scene.title,
    fullContent: canonicalStringify(scene),
    sourceRefs: [ref],
    relations: [{ kind: 'parent', targetResourceKey: recordKey(spec, row), direction: 'outgoing' }, ...relations],
    authority: 'author-canon',
    policyField: 'scenes',
  })))
}

async function nestedWrittenBoundary(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1[]> {
  if (spec.name !== 'chapters' || typeof row.content !== 'string' || !row.content.trim()) return []
  const refs = await Promise.all(['title', 'content', 'wordCount', 'status']
    .filter(field => row[field] !== undefined)
    .map(field => sourceRef(spec, row, field, exactValue(row[field]))))
  const relations = await relationsForRow(spec, row)
  const wordCount = typeof row.wordCount === 'number' ? row.wordCount : 0
  const contentHash = await hashCanonText(row.content)
  const body = [
    '【已写正文保护边界】',
    `章节：${rowTitle(spec, row)}`,
    `章节 ID：${row.id}`,
    `大纲节点 ID：${exactValue(row.outlineNodeId)}`,
    `状态：${exactValue(row.status) || 'draft'}`,
    `字数：${wordCount}`,
    `正文 hash：${contentHash}`,
    '约束：该章节已有正文，只读；未来大纲生成不得覆盖、重排或替换该章。',
  ].join('\n')
  return [await makeDescriptor({
    spec,
    row,
    frozenScope,
    resourceKey: `${recordKey(spec, row)}:written-boundary`,
    ...(native ? { display: { native, ...formatCanonWrittenBoundaryV1({ title: rowTitle(spec, row, native), chapterId: String(row.id), outlineId: exactValue(row.outlineNodeId), status: exactValue(row.status) || 'draft', characters: String(wordCount), hash: contentHash }, native.t) } } : {}),
    title: `${rowTitle(spec, row)} · 已写正文保护边界`,
    shortSummary: `已有正文 ${wordCount} 字；outlineNodeId=${exactValue(row.outlineNodeId)}`,
    fullContent: body,
    sourceRefs: refs,
    relations: [{ kind: 'parent', targetResourceKey: recordKey(spec, row), direction: 'outgoing' }, ...relations],
    authority: 'author-canon',
    policyField: 'content',
  })]
}

async function nestedChapterContinuity(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1[]> {
  if (spec.name !== 'chapters' || typeof row.content !== 'string' || !row.content.trim()) return []
  const plain = normalizeChapterText(row.content)
  const tail = plain.slice(-4_000)
  const fields = ['content']
  const derivedLines: string[] = []
  const nativeDerived: Array<{ field: string; value: string }> = [], nativeDisabled: string[] = [], nativeOmitted: string[] = []
  const omitted: string[] = []
  const disabled: string[] = []
  for (const [field, label] of [
    ['summary', '当前派生摘要'], ['continuityHandoff', '当前派生交接'], ['planReconciliation', '当前派生计划对账（保留作者处理状态）'],
  ]) {
    if (row[field] === undefined || !exactValue(row[field]).trim()) continue
    if (!isRagSelectionEnabledV1(row.ragPolicy, [field])) {
      disabled.push(label)
      nativeDisabled.push(field)
      continue
    }
    if (await chapterDerivedAuthority(row, field) !== 'derived-summary') {
      omitted.push(label)
      nativeOmitted.push(field)
      continue
    }
    fields.push(field)
    derivedLines.push(`${label}：${exactValue(row[field])}`)
    nativeDerived.push({ field, value: exactValue(row[field]) })
  }
  const refs = await Promise.all(fields.map(field => sourceRef(spec, row, field, exactValue(row[field]))))
  const relations = await relationsForRow(spec, row)
  const body = [
    '【章节直接连续性】',
    `章节：${rowTitle(spec, row)}`,
    ...derivedLines,
    disabled.length ? `未纳入：作者已停用${disabled.join('、')}。` : '',
    omitted.length ? `未纳入：${omitted.join('、')}已过期或缺少当前来源证据；以下使用实际作者原文。` : '',
    `原文尾部（最多 4000 字符）：\n${tail}`,
  ].filter(Boolean).join('\n')
  return [await makeDescriptor({
    spec,
    row,
    frozenScope,
    resourceKey: `${recordKey(spec, row)}:continuity-tail`,
    ...(native ? { display: { native, ...formatCanonContinuityV1({ title: rowTitle(spec, row, native), derived: nativeDerived, disabled: nativeDisabled, omitted: nativeOmitted, tail }, native.t) } } : {}),
    title: `${rowTitle(spec, row)} · 直接连续性`,
    shortSummary: tail.slice(-360),
    fullContent: body,
    sourceRefs: refs,
    relations: [{ kind: 'parent', targetResourceKey: recordKey(spec, row), direction: 'outgoing' }, ...relations],
    authority: derivedLines.length ? 'derived-summary' : 'author-canon',
    policyField: 'content',
    timeRange: timeRangeForRow(spec.name, row),
  })]
}

/**
 * PROSE-1: expose the deterministic long-term consistency dossier as a real
 * Canon resource.  The previous CONTEXT_SOURCES reader produced useful text,
 * but it could not be frozen in a Gateway inventory or revalidated at
 * adoption.  This aggregate is anchored to the boundary chapter and carries
 * exact refs for every row used by the dossier, including the canonical
 * chapter sequence that decides temporal visibility.
 */
async function nestedConsistencyDossier(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1[]> {
  if (spec.name !== 'chapters' || typeof row.id !== 'number'
    || frozenScope.chapterId !== row.id) return []
  const policyDependencies: CanonPolicyDependencyV1[] = []
  let presentation: DossierPresentationV1 | undefined
  const dossier = await buildLongTermConsistencyDossierV1({
    ...(native ? { translate: native.registered, capturePresentation: (value: DossierPresentationV1) => { presentation = value } } : {}),
    scope: {
      projectId: frozenScope.projectId,
      worldId: frozenScope.worldId!,
      workId: frozenScope.workId!,
    },
    boundaryChapterId: row.id,
    perspectiveCharacterId: frozenScope.characterId,
    maxTokens: 5_500,
    inspectSourcePolicy: dependency => {
      // Rebuildable caches have no author retrieval policy of their own. Their
      // real chapter source is inspected separately by the same builder.
      if (!REGISTRY_BY_NAME.get(dependency.table)?.resourceIdentity) return true
      const source = { ...dependency, row: dependency.row as ResourceRow }
      policyDependencies.push(source)
      return isRagSelectionEnabledV1(source.row.ragPolicy, source.fields)
    },
  })
  const refs: ContextSourceRefV1[] = []
  const referenced = new Map<string, Set<number>>()
  for (const ref of dossier.sourceRefs) {
    if (typeof ref.recordId !== 'number') continue
    referenced.set(ref.table, new Set([
      ...(referenced.get(ref.table) ?? []),
      ref.recordId,
    ]))
  }
  // The descriptor content hash is rebuilt from the complete dossier during
  // adoption freshness checks. Source refs remain a bounded exact provenance
  // sample (the Gateway capability contract permits at most 64 per resource).
  const boundaryFields = (await fieldsForRow(spec, row)).filter(field => (
    ['title', 'outlineNodeId', 'order', 'content'].includes(field.key)
  ))
  refs.push(...await Promise.all(boundaryFields.flatMap(field => field.sourceFields)
    .map(field => sourceRef(spec, row, field.key, field.exact))))
  for (const [table, ids] of referenced) {
    const registered = REGISTRY_BY_NAME.get(table)
    if (!registered?.resourceIdentity) continue
    for (const id of [...ids].sort((left, right) => left - right)) {
      const sourceRow = await registered.table.get(id) as ResourceRow | undefined
      if (!sourceRow || sourceRow.projectId !== row.projectId) continue
      if (refs.length >= 64) break
      const field = (await fieldsForRow(registered as ResourceSpec, sourceRow))[0]
      const source = field?.sourceFields[0]
      if (source) refs.push(await sourceRef(registered as ResourceSpec, sourceRow, source.key, source.exact))
    }
    if (refs.length >= 64) break
  }
  const body = formatLongTermConsistencyDossierV1(dossier)
  return [await makeDescriptor({
    spec,
    row,
    frozenScope,
    resourceKey: `${recordKey(spec, row)}:consistency-dossier`,
    ...(native ? { display: { native, title: `${rowTitle(spec, row, native)} · ${native.t('dossierTitle')}`, shortSummary: native.t('dossierSummary', { id: String(row.id), sources: String(dossier.sourceRefs.length), findings: String(dossier.findings.length) }), fullContent: formatLongTermConsistencyDossierV1(dossier, { locale: native.locale, translate: native.registered, presentation }) } } : {}),
    title: `${rowTitle(spec, row)} · 长期一致性档案`,
    shortSummary: `边界章节 #${row.id}；${dossier.sourceRefs.length} 条权威来源；${dossier.findings.length} 个待核对项`,
    fullContent: body,
    sourceRefs: refs,
    relations: [{ kind: 'parent', targetResourceKey: recordKey(spec, row), direction: 'outgoing' }],
    authority: 'confirmed-evidence',
    policyField: 'content',
    // Preserve the existing budget/priority policy without inventing a read of
    // the target chapter body. Actual dossier dependencies govern permission.
    policyFields: [],
    policyDependencies,
    timeRange: timeRangeForRow(spec.name, row),
  })]
}

async function worldLinkAggregate(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1 | null> {
  if (spec.name !== 'worldGroupLinks') return null
  const from = await db.worldGroups.get(row.fromGroupId as number) as ResourceRow | undefined
  const to = await db.worldGroups.get(row.toGroupId as number) as ResourceRow | undefined
  const groupSpec = REGISTRY_BY_NAME.get('worldGroups') as ResourceSpec | undefined
  if (!from || !to || !groupSpec?.resourceIdentity || from.projectId !== row.projectId || to.projectId !== row.projectId) {
    fail('world-link-target', 'errorWorldLinkTarget', { id: String(row.id ?? '?') })
  }
  const linkFields = await fieldsForRow(spec, row)
  const ruleKeys = ['name', 'entryCondition', 'exitCondition', 'powerRestriction', 'takeawayRules']
  const fromRules = (await fieldsForRow(groupSpec, from)).filter(item => ruleKeys.includes(item.key))
  const toRules = (await fieldsForRow(groupSpec, to)).filter(item => ruleKeys.includes(item.key))
  const refs = [
    ...await Promise.all(linkFields.flatMap(item => item.sourceFields).map(item => sourceRef(spec, row, item.key, item.exact))),
    ...await Promise.all(fromRules.flatMap(item => item.sourceFields).map(item => sourceRef(groupSpec, from, item.key, item.exact))),
    ...await Promise.all(toRules.flatMap(item => item.sourceFields).map(item => sourceRef(groupSpec, to, item.key, item.exact))),
  ]
  const fromName = rowTitle(groupSpec, from)
  const toName = rowTitle(groupSpec, to)
  const body = [
    `【世界通道】${typeof row.name === 'string' && row.name.trim() ? row.name : `${fromName} → ${toName}`}`,
    `方向：${fromName} → ${toName}`,
    `双向：${row.bidirectional === true ? '是' : '否'}`,
    `类型：${exactValue(row.linkType) || '未设置'}`,
    `描述：${exactValue(row.description) || '未设置'}`,
    `源世界离开条件：${exactValue(from.exitCondition) || '未设置'}`,
    `目标世界进入条件：${exactValue(to.entryCondition) || '未设置'}`,
    `目标世界力量限制：${exactValue(to.powerRestriction) || '未设置'}`,
    `目标世界带出规则：${exactValue(to.takeawayRules) || '未设置'}`,
    ...(row.bidirectional === true ? [
      `反向离开条件：${exactValue(to.exitCondition) || '未设置'}`,
      `反向进入条件：${exactValue(from.entryCondition) || '未设置'}`,
      `反向力量限制：${exactValue(from.powerRestriction) || '未设置'}`,
      `反向带出规则：${exactValue(from.takeawayRules) || '未设置'}`,
    ] : []),
  ].join('\n')
  return makeDescriptor({
    spec,
    row,
    frozenScope,
    resourceKey: recordKey(spec, row),
    ...(native ? { display: { native, ...formatCanonWorldLinkV1({ name: typeof row.name === 'string' ? row.name : '', fromTitle: rowTitle(groupSpec, from, native), toTitle: rowTitle(groupSpec, to, native), bidirectional: row.bidirectional === true, type: exactValue(row.linkType), description: exactValue(row.description), from: { entry: exactValue(from.entryCondition), exit: exactValue(from.exitCondition), power: exactValue(from.powerRestriction), cargo: exactValue(from.takeawayRules) }, to: { entry: exactValue(to.entryCondition), exit: exactValue(to.exitCondition), power: exactValue(to.powerRestriction), cargo: exactValue(to.takeawayRules) } }, native.t) } } : {}),
    title: `${fromName} → ${toName}`,
    shortSummary: `${row.bidirectional === true ? '双向' : '单向'} · ${exactValue(row.description) || exactValue(row.linkType)}`,
    fullContent: body,
    sourceRefs: refs,
    relations: [
      { kind: 'world-link', targetResourceKey: recordKey(groupSpec, from), direction: 'outgoing' },
      { kind: 'world-link', targetResourceKey: recordKey(groupSpec, to), direction: row.bidirectional === true ? 'undirected' : 'outgoing' },
    ],
    authority: 'author-canon',
  })
}

async function projectRow(
  spec: ResourceSpec,
  row: ResourceRow,
  frozenScope: FrozenResourceScopeV1,
  native?: NativeCanonPresentationV1,
): Promise<ProjectedResourceV1[]> {
  const generic = await genericResources(spec, row, frozenScope, native)
  const link = await worldLinkAggregate(spec, row, frozenScope, native)
  const withoutGenericLinkRecord = link
    ? generic.filter(item => item.descriptor.resourceKey !== recordKey(spec, row))
    : generic
  const nested = [
    ...await nestedStoryStages(spec, row, frozenScope, native),
    ...await nestedDetailedScenes(spec, row, frozenScope, native),
    ...await nestedWrittenBoundary(spec, row, frozenScope, native),
    ...await nestedChapterContinuity(spec, row, frozenScope, native),
    ...await nestedConsistencyDossier(spec, row, frozenScope, native),
  ]
  return [...(link ? [link] : []), ...withoutGenericLinkRecord, ...nested]
    .sort((left, right) => left.descriptor.resourceKey.localeCompare(right.descriptor.resourceKey))
}

async function validatedScope(scope: FrozenResourceScopeV1): Promise<CanonOwnerScopeV1> {
  if (!Number.isInteger(scope.projectId) || !Number.isInteger(scope.worldId)
    || (scope.workId != null && !Number.isInteger(scope.workId))) {
    fail('scope-incomplete', 'errorScopeOwnerIdentity')
  }
  if (scope.workId == null && (scope.chapterId != null || scope.productRuntimeSessionId != null || scope.worldReleaseId != null)) {
    fail('scope-incomplete', 'errorWorldScopeIdentityBorrowed')
  }
  const workspace: CanonOwnerScopeV1 = scope.workId == null
    ? (await resolveWorldAuthoringOwnershipV1({ projectId: scope.projectId, worldId: scope.worldId! })).scope
    : await resolveScope({ scope: { projectId: scope.projectId, worldId: scope.worldId!, workId: scope.workId } })
  if (scope.worldGroupId != null) {
    const group = await db.worldGroups.get(scope.worldGroupId)
    if (!group || !await assertRecordInScope(workspace, 'worldGroups', group, { owner: 'world' })) {
      fail('scope-world-group', 'errorScopeWorldGroup')
    }
  }
  if (scope.chapterId != null) {
    if (workspace.workId == null) fail('scope-chapter', 'errorWorldNoChapter')
    const chapter = await db.chapters.get(scope.chapterId)
    if (!chapter || !await assertRecordInScope({ ...workspace, workId: workspace.workId }, 'chapters', chapter, { owner: 'work' })) {
      fail('scope-chapter', 'errorScopeChapter')
    }
  }
  if (scope.characterId != null) {
    const character = await db.characters.get(scope.characterId)
    if (!character || !await assertRecordInScope(workspace, 'characters', character, { owner: 'world' })) {
      fail('scope-character', 'errorScopeCharacter')
    }
    if (!(character.isCrossWorld === true
      || (character.homeWorldGroupId ?? null) === (scope.worldGroupId ?? null))) {
      fail('scope-character-world', 'errorScopeCharacterWorld')
    }
  }
  return workspace
}

export async function canonScopeFingerprintV1(scope: FrozenResourceScopeV1, locale?: LangCode): Promise<string> {
  scope = structuredClone(scope)
  return withCanonLocaleErrors(locale, async () => {
    await validatedScope(scope)
    return hashCanonProjection({ version: 1, scope: {
      projectId: scope.projectId,
      worldId: scope.worldId,
      workId: scope.workId,
      worldGroupId: scope.worldGroupId ?? null,
      chapterId: scope.chapterId ?? null,
      characterId: Object.prototype.hasOwnProperty.call(scope, 'characterId')
        ? scope.characterId ?? null
        : '__all__',
    } })
  })
}

function encodeCursor(cursor: CatalogCursorV1): string {
  return btoa(JSON.stringify(cursor))
}

function decodeCursor(value: string | undefined): CatalogCursorV1 | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(atob(value)) as CatalogCursorV1
    if (parsed.version !== 1 || !Number.isSafeInteger(parsed.tableIndex) || parsed.tableIndex < 0
      || !Number.isSafeInteger(parsed.recordId) || parsed.recordId < 1
      || !Number.isSafeInteger(parsed.itemIndex) || parsed.itemIndex < 0
      || typeof parsed.requestHash !== 'string' || typeof parsed.scopeFingerprint !== 'string') {
      fail('cursor', 'errorCursorFields')
    }
    return parsed
  } catch (error) {
    if (error instanceof CanonResourceProviderError) throw error
    fail('cursor', 'errorCursorInvalid')
  }
}

function normalizedResourceKeys(values: readonly string[] | undefined, label: string): string[] {
  if (!values) return []
  if (values.length > 50 || values.some(value => typeof value !== 'string' || !value.trim())) {
    fail('filter', 'errorResourceKeys', { label })
  }
  return [...new Set(values.map(value => value.trim()))].sort()
}

function compareBoundary(left: number | string, right: number | string): number {
  if (typeof left === 'number' && typeof right === 'number') return left - right
  return String(left).localeCompare(String(right), 'zh-CN', { numeric: true })
}

function matchesTimeRange(
  descriptor: ContextResourceDescriptorV1,
  requested: ContextTimeRangeV1 | undefined,
): boolean {
  if (!requested) return true
  const actual = descriptor.timeRange
  if (!actual) return false
  if (requested.throughChapterId != null) {
    const actualChapter = actual.throughChapterId ?? descriptor.scope.chapterId
    if (actualChapter == null || actualChapter > requested.throughChapterId) return false
  }
  if (requested.start != null && actual.end != null && compareBoundary(actual.end, requested.start) < 0) return false
  if (requested.end != null && actual.start != null && compareBoundary(actual.start, requested.end) > 0) return false
  return true
}

function assertTimeRangeFilter(value: ContextTimeRangeV1 | undefined): void {
  if (!value) return
  const unknown = Object.keys(value).filter(key => !['start', 'end', 'throughChapterId'].includes(key))
  if (unknown.length) fail('filter', 'errorTimeUnknown', { fields: unknown.join(',') })
  for (const key of ['start', 'end'] as const) {
    const boundary = value[key]
    if (boundary != null && (typeof boundary !== 'string' && typeof boundary !== 'number')) {
      fail('filter', 'errorTimeType', { field: key })
    }
    if (typeof boundary === 'number' && !Number.isFinite(boundary)) fail('filter', 'errorTimeFinite', { field: key })
    if (typeof boundary === 'string' && !boundary.trim()) fail('filter', 'errorTimeEmpty', { field: key })
  }
  if (value.throughChapterId != null
    && (!Number.isSafeInteger(value.throughChapterId) || value.throughChapterId < 1)) {
    fail('filter', 'errorTimeChapter')
  }
  if (value.start == null && value.end == null && value.throughChapterId == null) {
    fail('filter', 'errorTimeRequired')
  }
}

function matchesResourceKeys(
  descriptor: ContextResourceDescriptorV1,
  requested: readonly string[],
): boolean {
  if (!requested.length) return true
  const available = new Set([
    descriptor.resourceKey,
    ...descriptor.relations.map(relation => relation.targetResourceKey),
  ])
  return requested.some(key => available.has(key))
}

async function primaryKeys(spec: ResourceSpec, projectId: number): Promise<number[]> {
  const keys = await spec.table.where('projectId').equals(projectId).primaryKeys()
  return keys.filter((key): key is number => typeof key === 'number').sort((left, right) => left - right)
}

async function catalogPage(input: ResourceListInputV1 | ResourceSearchInputV1): Promise<ResourcePageV1> {
  input = structuredClone(input)
  const native = await nativePresentation(input.locale)
  if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > MAX_PAGE_SIZE) {
    fail('limit', 'errorLimit', { max: MAX_PAGE_SIZE })
  }
  const workspace = await validatedScope(input.scope)
  const scopeFingerprint = await canonScopeFingerprintV1(input.scope)
  const requestedKinds = [...new Set(input.kinds ?? CANON_RESOURCE_KINDS_V1)].sort()
  if (requestedKinds.some(kind => !CANON_RESOURCE_KINDS_V1.includes(kind))) fail('kind', 'errorKind')
  const query = 'query' in input ? input.query.trim().toLocaleLowerCase('zh-CN') : ''
  if ('query' in input && !query) fail('query', 'errorQuery')
  const entityKeys = 'query' in input ? normalizedResourceKeys(input.entityKeys, 'entityKeys') : []
  const storyArcKeys = 'query' in input ? normalizedResourceKeys(input.storyArcKeys, 'storyArcKeys') : []
  const timeRange = 'query' in input ? input.timeRange : undefined
  assertTimeRangeFilter(timeRange)
  if (workspace.workId == null && (timeRange?.throughChapterId != null || storyArcKeys.length > 0)) {
    fail('scope-chapter', 'errorWorldSourceFilter')
  }
  const specs = resourceSpecs(input.scope)
  const catalogTables = scopeTransactionTables(...specs.map(spec => spec.table),
    ...(workspace.workId == null ? [] : [db.retrievalChunks, db.narrativeSummaryNodes]))
    .filter(table => workspace.workId != null || table !== db.works)
  const catalogTableNames = catalogTables.map(table => table.name)
  const catalogEpoch = contextGatewayTableMutationEpochV1(catalogTableNames)
  const requestHash = await hashCanonProjection({
    version: 1, scopeFingerprint, catalogEpoch, requestedKinds, query, entityKeys, storyArcKeys, timeRange: timeRange ?? null,
    ...(native ? { presentation: { locale: native.locale, catalogVersion: CANON_CONTEXT_PRESENTATION_VERSION } } : {}),
  })
  const cursor = decodeCursor(input.cursor)
  if (cursor && (cursor.requestHash !== requestHash || cursor.scopeFingerprint !== scopeFingerprint)) {
    fail('cursor-scope', 'errorCursorScope')
  }
  const narrativePlan = query && workspace.workId != null
    ? await planNarrativeRetrievalV1({ scope: input.scope, query, timeRange })
    : null
  const found: LocatedProjectionV1[] = []
  outer: for (let tableIndex = cursor?.tableIndex ?? 0; tableIndex < specs.length; tableIndex++) {
    const spec = specs[tableIndex]
    if (!requestedKinds.includes(spec.resourceIdentity.contextKind)) continue
    const ids = await primaryKeys(spec, input.scope.projectId)
    for (const recordId of ids) {
      if (cursor && tableIndex === cursor.tableIndex && recordId < cursor.recordId) continue
      const row = await spec.table.get(recordId) as ResourceRow | undefined
      if (!row || !await visibleInScope(workspace, input.scope, spec, row)) continue
      const resources = await projectRow(spec, row, input.scope, native)
      const start = cursor && tableIndex === cursor.tableIndex && recordId === cursor.recordId
        ? cursor.itemIndex
        : 0
      for (let itemIndex = start; itemIndex < resources.length; itemIndex++) {
        const projected = resources[itemIndex]
        rememberResourceLocatorV1({
          scopeFingerprint,
          resourceKey: projected.descriptor.resourceKey,
          tableName: spec.name,
          recordId,
        })
        const searchable = `${projected.descriptor.resourceKey}\n${projected.descriptor.title}\n${projected.descriptor.shortSummary}${projected.descriptor.presentation ? `\n${projected.descriptor.presentation.title}\n${projected.descriptor.presentation.shortSummary}` : ''}`
          .toLocaleLowerCase('zh-CN')
        const narrativeMatch = narrativePlan
          ? narrativePlanMatchesSourceRefsV1(narrativePlan, projected.descriptor.sourceRefs)
          : null
        const canonFallbackMatch = narrativeMatch?.canonFallback === true
          && projected.fullContent.toLocaleLowerCase('zh-CN').includes(query)
        if (query && !searchable.includes(query) && !narrativeMatch?.candidate && !canonFallbackMatch) continue
        if (!matchesResourceKeys(projected.descriptor, entityKeys)
          || !matchesResourceKeys(projected.descriptor, storyArcKeys)
          || !matchesTimeRange(projected.descriptor, timeRange)) continue
        found.push({ projected, tableIndex, recordId, itemIndex })
        if (found.length > input.limit) break outer
      }
    }
  }
  const pageItems = found.slice(0, input.limit)
  const last = pageItems[pageItems.length - 1]
  if (catalogEpoch !== contextGatewayTableMutationEpochV1(catalogTableNames)) {
    fail('catalog-mutated', 'errorCatalogMutated')
  }
  return {
    version: 1,
    items: pageItems.map(item => item.projected.descriptor),
    nextCursor: found.length > input.limit && last
      ? encodeCursor({
        version: 1,
        tableIndex: last.tableIndex,
        recordId: last.recordId,
        itemIndex: last.itemIndex + 1,
        requestHash,
        scopeFingerprint,
      })
      : null,
    scopeFingerprint,
  }
}

async function findProjection(input: {
  locale?: LangCode
  scope: FrozenResourceScopeV1
  resourceKey: string
}): Promise<ProjectedResourceV1> {
  const native = await nativePresentation(input.locale)
  const workspace = await validatedScope(input.scope)
  const scopeFingerprint = await canonScopeFingerprintV1(input.scope)
  const locator = RESOURCE_LOCATORS_V1.get(locatorCacheKeyV1(scopeFingerprint, input.resourceKey))
  if (locator) {
    const spec = REGISTRY_BY_NAME.get(locator.tableName)
    const allowed = workspace.workId != null || spec?.domainOwner?.allowed.includes('world') === true
    const row = allowed && spec?.resourceIdentity
      ? await spec.table.get(locator.recordId) as ResourceRow | undefined
      : undefined
    if (spec?.resourceIdentity && row
      && await visibleInScope(workspace, input.scope, spec as ResourceSpec, row)) {
      const found = (await projectRow(spec as ResourceSpec, row, input.scope, native))
        .find(item => item.descriptor.resourceKey === input.resourceKey)
      if (found) return found
    }
    // A missing/replaced row is expected after damaged imports or unexpected
    // cache state. Discard the disposable hints and use the authoritative scan.
    RESOURCE_LOCATORS_V1 = new Map<string, ResourceLocatorV1>()
  }
  for (const spec of resourceSpecs(input.scope)) {
    if (!input.resourceKey.startsWith(`${spec.resourceIdentity.contextKind}:`)) continue
    for (const recordId of await primaryKeys(spec, input.scope.projectId)) {
      const row = await spec.table.get(recordId) as ResourceRow | undefined
      if (!row || !await visibleInScope(workspace, input.scope, spec, row)) continue
      const found = (await projectRow(spec, row, input.scope, native))
        .find(item => item.descriptor.resourceKey === input.resourceKey)
      if (found) return found
    }
  }
  fail('not-found', 'errorNotFound', { resource: input.resourceKey })
}

async function findProjectionFromDescriptor(input: {
  locale?: LangCode
  scope: FrozenResourceScopeV1
  descriptor: ContextResourceDescriptorV1
}): Promise<ProjectedResourceV1> {
  const native = await nativePresentation(input.locale)
  const primary = input.descriptor.sourceRefs[0]
  const spec = primary && REGISTRY_BY_NAME.get(primary.table)
  if (!primary || typeof primary.recordId !== 'number' || !spec?.resourceIdentity) {
    fail('descriptor-source', 'errorDescriptorSource')
  }
  if (!input.descriptor.resourceKey.startsWith(`${spec.resourceIdentity.contextKind}:`)) {
    fail('descriptor-source', 'errorDescriptorKind')
  }
  const workspace = await validatedScope(input.scope)
  if (workspace.workId == null && !spec.domainOwner?.allowed.includes('world')) {
    fail('not-found', 'errorWorldResourceNotFound', { resourceKey: input.descriptor.resourceKey })
  }
  const row = await spec.table.get(primary.recordId) as ResourceRow | undefined
  if (!row || !await visibleInScope(workspace, input.scope, spec as ResourceSpec, row)) {
    fail('not-found', 'errorNotFound', { resource: input.descriptor.resourceKey })
  }
  const current = (await projectRow(spec as ResourceSpec, row, input.scope, native))
    .find(item => item.descriptor.resourceKey === input.descriptor.resourceKey)
  if (!current) fail('not-found', 'errorNotFound', { resource: input.descriptor.resourceKey })
  if (current.descriptor.contentHash !== input.descriptor.contentHash
    || current.descriptor.policyHash !== input.descriptor.policyHash) {
    fail('descriptor-stale', 'errorDescriptorStale', { resource: input.descriptor.resourceKey })
  }
  return current
}

function assertReadBudget(maxTokens: number): void {
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1) {
    fail('read-budget', 'errorReadBudget')
  }
}

function capContent(content: string, maxTokens: number): string {
  if (estimateTokens(content) <= maxTokens) return content
  const marker = '\n…（resource read 已按显式预算截断；可用更大预算或回查原文）'
  let low = 0
  let high = content.length
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if (estimateTokens(`${content.slice(0, middle)}${marker}`) <= maxTokens) low = middle
    else high = middle - 1
  }
  return `${content.slice(0, low)}${marker}`
}

async function buildResourceRead(
  projected: ProjectedResourceV1,
  depth: ResourceReadInputV1['depth'],
  maxTokens: number,
): Promise<ContextResourceReadV1> {
  const source = depth === 'index'
    ? `${projected.descriptor.title}\n${projected.descriptor.shortSummary}`
    : depth === 'summary'
      ? projected.descriptor.shortSummary
      : depth === 'focused'
        ? projected.focusedContent
        : projected.fullContent
  const content = capContent(source, maxTokens)
  const read: ContextResourceReadV1 = {
    version: 1,
    descriptor: projected.descriptor,
    depth,
    content,
    contentHash: await hashCanonText(content),
    tokenCount: estimateTokens(content),
    sourceRefs: projected.descriptor.sourceRefs,
  }
  if (projected.display) read.presentation = await keepCanonDigestAlive(() => createResourcePresentationReadV1(read, projected.display!.bodies, projected.display!.marker, maxTokens))
  return read
}

async function readResource(input: ResourceReadInputV1): Promise<ContextResourceReadV1> {
  input = structuredClone(input)
  assertReadBudget(input.maxTokens)
  return buildResourceRead(await findProjection(input), input.depth, input.maxTokens)
}

/**
 * 当前资料目录 UI 已持有 descriptor 时的定点读取入口。
 * 它按 source ref 直接定位一行并重新校验当前 hash，避免为每个字段扫描整个目录。
 */
async function readCanonicalDescriptor(input: {
  locale?: LangCode
  scope: FrozenResourceScopeV1
  descriptor: ContextResourceDescriptorV1
  depth: Exclude<ResourceReadInputV1['depth'], 'original'>
  maxTokens: number
}): Promise<ContextResourceReadV1> {
  input = structuredClone(input)
  assertReadBudget(input.maxTokens)
  const projected = await findProjectionFromDescriptor(input)
  return buildResourceRead(projected, input.depth, input.maxTokens)
}

export const readCanonicalDescriptorV1 = localizedInputOperation(readCanonicalDescriptor)

export function logicalFieldKeyFromResourceKeyV1(resourceKey: string): string | null {
  const marker = ':field:'
  const offset = resourceKey.lastIndexOf(marker)
  if (offset < 0) return null
  try {
    return decodeURIComponent(resourceKey.slice(offset + marker.length))
  } catch {
    return null
  }
}

function sameSourceRef(left: ContextSourceRefV1, right: ContextSourceRefV1): boolean {
  return left.table === right.table
    && left.recordId === right.recordId
    && left.field === right.field
    && left.revision === right.revision
    && left.contentHash === right.contentHash
    && canonicalStringify(left.anchor ?? null) === canonicalStringify(right.anchor ?? null)
}

async function readOriginal(input: OriginalEvidenceReadInputV1): Promise<OriginalEvidenceReadV1> {
  input = structuredClone(input)
  assertReadBudget(input.maxTokens)
  const projected = await findProjection(input)
  const canonicalRef = projected.descriptor.sourceRefs.find(ref => sameSourceRef(ref, input.sourceRef))
  if (!canonicalRef) fail('source-ref', 'errorSourceRef')
  const spec = REGISTRY_BY_NAME.get(canonicalRef.table)
  if (!spec) fail('source-table', 'errorSourceTable', { table: canonicalRef.table })
  const workspace = await validatedScope(input.scope)
  if (workspace.workId == null && !spec.domainOwner?.allowed.includes('world')) fail('source-scope', 'errorWorldSourceScope')
  const row = await spec.table.get(canonicalRef.recordId as number) as ResourceRow | undefined
  if (!row || !await recordInCatalogScope(workspace, spec, row)) fail('source-scope', 'errorSourceScope')
  if (!isRagSelectionEnabledV1(row.ragPolicy, ragSourceFieldPolicyKeysV1(spec.name, canonicalRef.field, row.fields))) {
    fail('source-disabled', 'errorSourceDisabled')
  }
  const exact = exactValue(row[canonicalRef.field])
  if (revisionOf(row) !== canonicalRef.revision || await sha256Text(exact) !== canonicalRef.contentHash) {
    fail('source-stale', 'errorSourceStale')
  }
  let original = exact
  if (canonicalRef.anchor) {
    original = exact.slice(canonicalRef.anchor.start, canonicalRef.anchor.end)
    if (await sha256Text(original) !== canonicalRef.anchor.quoteHash) fail('anchor-stale', 'errorAnchorStale')
  }
  const content = projected.display ? capResourcePresentationV1(original, input.maxTokens, projected.display.marker) : capContent(original, input.maxTokens)
  return {
    version: 1,
    descriptor: projected.descriptor,
    sourceRef: canonicalRef,
    content,
    contentHash: await sha256Text(content),
    tokenCount: estimateTokens(content),
  }
}

export const UNCACHED_CANON_RESOURCE_PROVIDER_V1: ContextResourceProviderV1 = {
  version: 'context-resource-provider-v1',
  providerId: 'storyforge-canon-resource-provider',
  providerVersion: PROVIDER_VERSION,
  normalizationVersion: NORMALIZATION_VERSION,
  kinds: CANON_RESOURCE_KINDS_V1,
  listMetadata: localizedInputOperation(catalogPage),
  searchMetadata: localizedInputOperation(catalogPage),
  read: localizedInputOperation(readResource),
  readOriginal: localizedInputOperation(readOriginal),
  fingerprint: canonScopeFingerprintV1,
}

export const CANON_RESOURCE_PROVIDER_V1: ContextResourceProviderV1 =
  createCachedContextResourceProviderV1(UNCACHED_CANON_RESOURCE_PROVIDER_V1)

export function contextResourceSpecsV1(scope?: FrozenResourceScopeV1): readonly ResourceSpec[] {
  return resourceSpecs(scope)
}
