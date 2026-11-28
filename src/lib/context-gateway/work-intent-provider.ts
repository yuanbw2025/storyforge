import Dexie from 'dexie'
import { keepIntegrityReadAlive } from '../db/transaction-integrity'
import { estimateTokens } from '../ai/context-budget'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type { ContextResourceProviderV1, ContextResourceDescriptorV1, ContextSourceRefV1, FrozenResourceScopeV1 } from '../registry/types'
import type { Work } from '../types'
import type { LangCode } from '../../i18n/catalog'
import { RegisteredContextError } from '../../i18n/registered-context-error'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../i18n/registered-context'
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { buildWorkIntentText, prepareWorkIntentLocale, workIntentTranslator, WORK_INTENT_PRESENTATION_VERSION } from '../../i18n/work-intent'
import { prepareCanonContextLocale } from '../../i18n/canon-context'
import { canonScopeFingerprintV1 } from './canon-provider'
import { createResourcePresentationMetadataV1, createResourcePresentationReadV1, type ResourcePresentationBodiesV1 } from './resource-presentation'

const SOURCE_KEY = 'workAuthoringIntent'
const PROVIDER_VERSION = 'work-authoring-intent-v2'
const FIELDS = ['title', 'description', 'genres', 'customGenre', 'writingStyleId'] as const
const exact = (value: unknown) => value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value)

export function workAuthoringIntentResourceKeyV1(work: Pick<Work, 'code'>, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!work.code?.trim()) throw new RegisteredContextError(t, 'errorWorkIntentMissingCode')
  return `work-intent:${encodeURIComponent(work.code)}`
}

function localizedOperation<I extends { locale?: LangCode }, O>(operation: (input: I, locale: LangCode, t: RegisteredContextTranslator) => Promise<O>): (input: I) => Promise<O> {
  return async input => {
    const captured = structuredClone(input), locale = captured.locale ?? 'zh-CN'
    if (locale !== 'zh-CN' && !Dexie.currentTransaction) {
      await prepareCanonContextLocale(locale)
      await prepareRegisteredContextLocale(locale)
      await prepareWorkIntentLocale(locale)
    }
    // A cold transactional read must fail before reading data, without waiting
    // for an import or keeping an entire DB operation alive.
    workIntentTranslator(locale)
    return operation(captured, locale, registeredContextTranslator(locale))
  }
}

async function projection(scope: FrozenResourceScopeV1, locale: LangCode, t: RegisteredContextTranslator) {
  await canonScopeFingerprintV1(scope, locale)
  const work = await db.works.get(scope.workId!)
  if (!work || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new RegisteredContextError(t, 'errorWorkIntentOwner')
  const sourceRefs: ContextSourceRefV1[] = await keepIntegrityReadAlive(Promise.all(FIELDS.map(async field => ({
    table: 'works', recordId: work.id!, field, revision: work.updatedAt,
    contentHash: await sha256Text(exact(work[field])),
  }))))
  const { content, summary, title } = buildWorkIntentText(work)
  const descriptor: ContextResourceDescriptorV1 = {
    version: 1, sourceKey: SOURCE_KEY, resourceKey: workAuthoringIntentResourceKeyV1(work, t), kind: 'reference',
    title, shortSummary: summary.slice(0, 300), authority: 'confirmed-evidence',
    contentRevision: work.updatedAt, contentHash: await keepIntegrityReadAlive(sha256Text(content)),
    policyRevision: 1, policyHash: await keepIntegrityReadAlive(hashCanonicalValue({ sourceKey: SOURCE_KEY, providerVersion: PROVIDER_VERSION, fields: FIELDS })),
    scope: { projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId },
    relations: [], sourceRefs,
    tokenEstimate: { index: estimateTokens(summary.slice(0, 300)), summary: estimateTokens(summary.slice(0, 300)), focused: estimateTokens(content), full: estimateTokens(content), original: estimateTokens(content) },
    availableDepths: ['index', 'summary', 'focused', 'full', 'original'], priority: 'normal',
  }
  let display: ResourcePresentationBodiesV1 | undefined
  if (locale !== 'zh-CN') {
    const native = buildWorkIntentText(work, locale), shortSummary = native.summary.slice(0, 300)
    display = { index: shortSummary, summary: shortSummary, focused: native.content, full: native.content }
    descriptor.presentation = await keepIntegrityReadAlive(createResourcePresentationMetadataV1(descriptor, {
      locale, catalogVersion: WORK_INTENT_PRESENTATION_VERSION, title: native.title, shortSummary, bodies: display,
    }))
  }
  return { work, descriptor, content, display }
}

async function page(input: Parameters<ContextResourceProviderV1['listMetadata']>[0], locale: LangCode, t: RegisteredContextTranslator, query?: string) {
  if (!Number.isSafeInteger(input.limit) || input.limit < 1 || input.limit > 100 || input.cursor != null) throw new RegisteredContextError(t, 'errorWorkIntentCatalog')
  const { descriptor } = await projection(input.scope, locale, t)
  const searchable = `${descriptor.title}\n${descriptor.shortSummary}${descriptor.presentation ? `\n${descriptor.presentation.title}\n${descriptor.presentation.shortSummary}` : ''}`
  const items = (!input.kinds || input.kinds.includes('reference')) && (!query || searchable.includes(query)) ? [descriptor] : []
  return { version: 1 as const, items, nextCursor: null, scopeFingerprint: await canonScopeFingerprintV1(input.scope, locale) }
}

function assertBudget(content: string, maxTokens: number, t: RegisteredContextTranslator): void {
  if (!Number.isSafeInteger(maxTokens) || maxTokens < 1 || estimateTokens(content) > maxTokens) {
    throw new RegisteredContextError(t, 'errorWorkIntentBudget')
  }
}

export const WORK_AUTHORING_INTENT_PROVIDER_V1: ContextResourceProviderV1 = {
  version: 'context-resource-provider-v1', providerId: 'work-authoring-intent', providerVersion: PROVIDER_VERSION,
  normalizationVersion: PROVIDER_VERSION, kinds: ['reference'], fingerprint: canonScopeFingerprintV1,
  listMetadata: localizedOperation((input: Parameters<ContextResourceProviderV1['listMetadata']>[0], locale, t) => page(input, locale, t)),
  searchMetadata: localizedOperation((input: Parameters<ContextResourceProviderV1['searchMetadata']>[0], locale, t) => page(input, locale, t, input.query)),
  read: localizedOperation(async (input: Parameters<ContextResourceProviderV1['read']>[0], locale, t) => {
    const { descriptor, content, display } = await projection(input.scope, locale, t)
    if (input.resourceKey !== descriptor.resourceKey) throw new RegisteredContextError(t, 'errorWorkIntentResource')
    // Canonical bytes retain their historical hashes. Only the actual delivered
    // native body settles the language-specific budget; full reads never truncate.
    const text = input.depth === 'index' && estimateTokens(descriptor.shortSummary) > input.maxTokens
      ? '' : ['index', 'summary'].includes(input.depth) ? descriptor.shortSummary : content
    const bodies = display && input.depth === 'index' && estimateTokens(display.index) > input.maxTokens
      ? { ...display, index: '' } : display
    assertBudget(bodies ? bodies[input.depth] : text, input.maxTokens, t)
    const read = { version: 1 as const, descriptor, depth: input.depth, content: text, contentHash: await keepIntegrityReadAlive(sha256Text(text)), tokenCount: estimateTokens(text), sourceRefs: descriptor.sourceRefs }
    return bodies ? { ...read, presentation: await keepIntegrityReadAlive(createResourcePresentationReadV1(read, bodies, '', input.maxTokens)) } : read
  }),
  readOriginal: localizedOperation(async (input: Parameters<ContextResourceProviderV1['readOriginal']>[0], locale, t) => {
    const { work, descriptor } = await projection(input.scope, locale, t)
    const ref = descriptor.sourceRefs.find(ref => ref.table === input.sourceRef.table && ref.recordId === input.sourceRef.recordId && ref.field === input.sourceRef.field)
    if (input.resourceKey !== descriptor.resourceKey || !ref || input.sourceRef.anchor
      || ref.revision !== input.sourceRef.revision || ref.contentHash !== input.sourceRef.contentHash) throw new RegisteredContextError(t, 'errorWorkIntentOriginal')
    const content = exact(work[ref.field as typeof FIELDS[number]])
    assertBudget(content, input.maxTokens, t)
    return { version: 1, descriptor, sourceRef: ref, content, contentHash: await keepIntegrityReadAlive(sha256Text(content)), tokenCount: estimateTokens(content) }
  }),
}

/** Ordinary registered reads and resource reads share the same verified row. */
export const readWorkAuthoringIntentV1 = (scope: FrozenResourceScopeV1, locale?: LangCode): Promise<string> =>
  localizedOperation(async (input: { scope: FrozenResourceScopeV1; locale?: LangCode }, captured, t) => {
    const result = await projection(input.scope, captured, t)
    return result.display?.full ?? result.content
  })({ scope, locale })
