import { openInstructionBodyV1 } from './open-context-instructions'
import type { LangCode } from '../../i18n/catalog'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { createResourcePresentationMetadataV1, createResourcePresentationReadV1 } from '../context-gateway/resource-presentation'
import { openContextCaptionV1, openContextSummaryV1 } from './open-context-caption'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalStringify } from '../agent/run/hash'
/** Shared full-JSON runtime resource transport. Owning loaders enforce instance and observer authority. */
import type { ContextResourceProviderV1, ContextResourceDescriptorV1, ContextResourceReadV1, FrozenResourceScopeV1, ResourceListInputV1, ContextResourceKind } from '../registry/types'
import { hashCanonicalValue } from '../agent/run/hash'
export interface TtrpgOpenResourceRowV1 { captionSlot?: string; directorySlots?: ReadonlyMap<string, string>; descriptor: ContextResourceDescriptorV1; content: string; tokenCount: number; /** Authorized search corpus, never raw unfiltered state. */ searchText?: string }
export interface TtrpgOpenResourceCatalogV1 { fingerprint: string; resources: TtrpgOpenResourceRowV1[]; legacyResources?: TtrpgOpenResourceRowV1[]; /** Actual owner CAS for pinned reads; never reconstructed from imported JSON. */ assertCurrent?: () => Promise<void> }

/** Preserve canonical JSON and its identity. The Gateway verifies the
 * separate presentation for the selected locale before including it. */
function fullBodies(content: string) {
  return { index: content, summary: content, focused: content, full: content }
}

async function requestView(row: TtrpgOpenResourceRowV1, locale?: LangCode) {
  const descriptor = structuredClone(row.descriptor)
  if (!row.captionSlot || !locale) return { descriptor }
  const content = openInstructionBodyV1(descriptor.sourceKey, row.captionSlot, row.content, locale, row.directorySlots)
  if (locale === 'zh-CN' && content === row.content) return { descriptor }
  const title = openContextCaptionV1(descriptor.sourceKey, row.captionSlot, descriptor.title, locale)
  if (title === undefined) return { descriptor }
  const shortSummary = openContextSummaryV1(descriptor.sourceKey, row.captionSlot, title, descriptor.shortSummary, locale)
  const bodies = fullBodies(content)
  descriptor.presentation = await createResourcePresentationMetadataV1(descriptor, {
    locale, title, shortSummary, bodies,
    catalogVersion: await hashCanonicalValue({ locale, title, shortSummary,
      ...(content !== row.content ? { content } : {}) }),
  })
  return { descriptor, bodies }
}

export function createTtrpgOpenRuntimeResourceProviderV1(input: {
  sourceKey: string; providerVersion: string; normalizationVersion: string; kinds: ContextResourceKind[]
  catalog: (scope: FrozenResourceScopeV1) => Promise<TtrpgOpenResourceCatalogV1>
  /** Some private consumers also recheck live authority before returning pinned metadata or bytes. */
  assertAccess?: (scope: FrozenResourceScopeV1, pinnedFingerprint: string) => Promise<void>
}): ContextResourceProviderV1 {
  const catalog = input.catalog
  const page = async (request: ResourceListInputV1, query?: string) => {
    const data = await catalog(request.scope)
    if (!Number.isSafeInteger(request.limit) || request.limit < 1 || request.limit > 1000) throw new SfProjectCopyError("/source_f924256f6b0b4ce0c63fb0c9", '[ttrpg-open-provider] 目录页上限非法')
    const requestHash = await hashCanonicalValue({ sourceKey: input.sourceKey, query: query ?? null, kinds: request.kinds ?? null })
    let offset = 0
    if (request.cursor !== undefined) {
      const [hash, match, rawOffset] = request.cursor.split('/')
      if (hash !== data.fingerprint || match !== requestHash || !/^(0|[1-9]\d*)$/.test(rawOffset ?? '')) throw new SfProjectCopyError("/source_1c432ffe8002c43efe0db221", '[ttrpg-open-provider] cursor 已 stale 或不属于此角色/查询')
      offset = Number(rawOffset)
    }
    const rows = data.resources.filter(row => (!request.kinds || request.kinds.includes(row.descriptor.kind))
      && (!query || `${row.descriptor.title} ${row.descriptor.shortSummary} ${row.searchText ?? ''}`.includes(query)))
    if (offset > rows.length) throw new SfProjectCopyError("/source_8d8ebf2c4223a4f80cbaca8b", '[ttrpg-open-provider] cursor 超过目录范围')
    if (request.locale && (request.locale !== 'zh-CN' || input.sourceKey === 'ttrpgOpenSituationInput')) await prepareProjectCopyLocale(request.locale)
    const items = await Promise.all(rows.slice(offset, offset + request.limit).map(async row => (await requestView(row, request.locale)).descriptor))
    return { version: 1 as const, items, nextCursor: offset + items.length < rows.length ? `${data.fingerprint}/${requestHash}/${offset + items.length}` : null, scopeFingerprint: data.fingerprint }
  }
  return { version: 'context-resource-provider-v1', providerId: `storyforge.${input.sourceKey}`, providerVersion: input.providerVersion,
    normalizationVersion: input.normalizationVersion, kinds: input.kinds, listMetadata: request => page(request), searchMetadata: request => page(request, request.query),
    read: async request => {
      if (request.depth !== 'full') throw new SfProjectCopyError("/source_0d41586609452c4a6f184e8c", '[ttrpg-open-provider] 角色契约与知识 JSON 必须完整读取')
      const data = await catalog(request.scope)
      const row = [...data.resources, ...(data.legacyResources ?? [])].find(row => row.descriptor.resourceKey === request.resourceKey)
      if (!row) throw new SfProjectCopyError("/source_d2531894440d0f7085b0e65a", '[ttrpg-open-provider] 资源不属于当前角色授权视图')
      if (!Number.isSafeInteger(request.maxTokens) || request.maxTokens < 1) throw new SfProjectCopyError("/source_1f794083c66b55b833279c00", '[ttrpg-open-provider] 读取计量格式无效')
      if (request.locale && (request.locale !== 'zh-CN' || input.sourceKey === 'ttrpgOpenSituationInput')) await prepareProjectCopyLocale(request.locale)
      const { descriptor, bodies } = await requestView(row, request.locale)
      const read: ContextResourceReadV1 = { version: 1, descriptor, depth: 'full', content: row.content,
        contentHash: row.descriptor.contentHash, tokenCount: row.tokenCount, sourceRefs: structuredClone(row.descriptor.sourceRefs) }
      if (bodies) {
        read.presentation = await createResourcePresentationReadV1(read, bodies, '', request.maxTokens)
      }
      return read
    },
    readOriginal: async () => { throw new SfProjectCopyError("/source_bfe425da395e8e0dcd9b9ff7", '[ttrpg-open-provider] 禁止角色读取原始 runtime head 或其他角色资料') },
    fingerprint: async scope => (await catalog(scope)).fingerprint,
    openReadSession: async scope => {
      const frozenScope = canonicalStringify(scope), data = await catalog(scope)
      const evidence = (value: TtrpgOpenResourceCatalogV1) => canonicalStringify({ fingerprint: value.fingerprint, resources: value.resources.map(row => row.descriptor) })
      const original = evidence(data)
      const provider = createTtrpgOpenRuntimeResourceProviderV1({ ...input, catalog: async actual => {
        if (canonicalStringify(actual) !== frozenScope) throw new SfProjectCopyError("/source_c57fc98c95a0d63c20121f3e", '[ttrpg-open-provider] 只读会话不能更换作用域或角色')
        await data.assertCurrent?.()
        await input.assertAccess?.(actual, data.fingerprint)
        return data
      } })
      delete provider.openReadSession
      return { provider, assertCurrent: async () => {
        if (evidence(await catalog(scope)) !== original) throw new SfProjectCopyError("/source_4eb8c863d649d52547f4a88e", '[ttrpg-open-provider] 读取期间角色权限或情境状态已变化')
      } }
    } }
}
