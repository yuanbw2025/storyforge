import type { LangCode } from '../../../src/i18n/catalog'
import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { UNCACHED_CANON_RESOURCE_PROVIDER_V1 as provider, canonScopeFingerprintV1, canonRowResourceKeysV1, historicalCanonFieldPolicyHashV1, readCanonicalDescriptorV1, CanonResourceProviderError } from '../../../src/lib/context-gateway/canon-provider'
import { seedCanonChannelFixture } from './canon-aggregate-fixture'

/** Actual read/validation boundaries. Inputs are deliberately invalid; the
 * fixture never adopts candidates, calls models, or weakens a source policy. */
export async function seedCanonErrorFixture() {
  const fixture = await seedCanonChannelFixture()
  const { scope } = fixture
  const worldviewId = await db.worldviews.add(stampNewRecord(scope, 'worldviews', {
    projectId: scope.projectId,
    ragDocumentId: 'res:v1:worldview:00000033-0000-4000-8000-000000000001',
    worldOrigin: '作者原文 {resource} 😀', createdAt: Date.now(), updatedAt: Date.now(),
  }, { owner: 'world' }))
  const row = (await db.worldviews.get(worldviewId))!
  const descriptor = (await provider.listMetadata({ scope, limit: 100 })).items.find(d => d.sourceRefs[0]?.table === 'worldviews')!
  if (!descriptor) throw new Error('CANON_ERROR_FIXTURE_MISSING')
  return { ...fixture, worldviewId, row, descriptor }
}

export async function captureCanonErrorPaths(f: Awaited<ReturnType<typeof seedCanonErrorFixture>>, locale?: LangCode) {
  const { scope, descriptor } = f
  const list = { locale, scope, limit: 100 }
  const search = { ...list, query: 'Original' }
  const read = { locale, scope, resourceKey: descriptor.resourceKey, depth: 'full' as const, maxTokens: 100_000 }
  const output: Array<{ name: string; code: string; message: string; identity?: CanonResourceProviderError['identity'] }> = []
  const capture = async (name: string, operation: () => Promise<unknown>) => {
    try { await operation() } catch (cause) {
      if (!(cause instanceof CanonResourceProviderError)) throw cause
      output.push({ name, code: cause.code, message: cause.message, ...(cause.identity ? { identity: cause.identity } : {}) }); return
    }
    throw new Error(`CANON_ERROR_FIXTURE_DID_NOT_REJECT:${name}`)
  }
  await capture('limit', () => provider.listMetadata({ ...list, limit: 0 }))
  await capture('scope-incomplete', () => provider.listMetadata({ ...list, scope: { ...scope, worldId: undefined } }))
  await capture('scope-world-group', () => provider.listMetadata({ ...list, scope: { ...scope, worldGroupId: 900_000 } }))
  await capture('scope-chapter', () => provider.listMetadata({ ...list, scope: { ...scope, chapterId: 900_000 } }))
  await capture('scope-character', () => provider.listMetadata({ ...list, scope: { ...scope, characterId: 900_000 } }))
  await capture('fingerprint', () => canonScopeFingerprintV1({ ...scope, worldId: undefined }, locale))
  await capture('kind', () => provider.listMetadata({ ...list, kinds: ['unregistered' as never] }))
  await capture('query', () => provider.searchMetadata({ ...search, query: '  ' }))
  await capture('entity-keys', () => provider.searchMetadata({ ...search, entityKeys: [''] }))
  await capture('arc-keys', () => provider.searchMetadata({ ...search, storyArcKeys: Array.from({ length: 51 }, (_, i) => String(i)) }))
  await capture('time-unknown', () => provider.searchMetadata({ ...search, timeRange: { '作者 {fields} 😀': 1 } as never }))
  await capture('time-type', () => provider.searchMetadata({ ...search, timeRange: { start: true } as never }))
  await capture('time-finite', () => provider.searchMetadata({ ...search, timeRange: { end: Infinity } }))
  await capture('time-empty', () => provider.searchMetadata({ ...search, timeRange: { end: '  ' } }))
  await capture('time-chapter', () => provider.searchMetadata({ ...search, timeRange: { throughChapterId: 0 } }))
  await capture('time-required', () => provider.searchMetadata({ ...search, timeRange: {} }))
  await capture('cursor-fields', () => provider.listMetadata({ ...list, cursor: btoa('{}') }))
  await capture('cursor-invalid', () => provider.listMetadata({ ...list, cursor: '!not-a-cursor' }))
  const first = await provider.listMetadata({ ...list, limit: 1 })
  if (!first.nextCursor) throw new Error('CANON_ERROR_FIXTURE_NEEDS_CURSOR')
  await capture('cursor-scope', () => provider.listMetadata({ ...list, limit: 1, cursor: first.nextCursor!, kinds: ['character'] }))
  await capture('not-found', () => provider.read({ ...read, resourceKey: 'world-rule:作者 {resource} 😀' }))
  await capture('read-budget', () => provider.read({ ...read, maxTokens: 0 }))
  await capture('original-budget', () => provider.readOriginal!({ ...read, maxTokens: 0, sourceRef: descriptor.sourceRefs[0] }))
  await capture('descriptor-budget', () => readCanonicalDescriptorV1({ ...read, descriptor, maxTokens: 0 }))
  await capture('descriptor-source', () => readCanonicalDescriptorV1({ ...read, descriptor: { ...descriptor, sourceRefs: [] } }))
  await capture('descriptor-kind', () => readCanonicalDescriptorV1({ ...read, descriptor: { ...descriptor, resourceKey: 'reference:wrong' } }))
  await capture('descriptor-stale', () => readCanonicalDescriptorV1({ ...read, descriptor: { ...descriptor, contentHash: '0'.repeat(64) } }))
  await capture('source-ref', () => provider.readOriginal!({ ...read, sourceRef: { ...descriptor.sourceRefs[0], contentHash: '0'.repeat(64) } }))
  await capture('resource-table', () => canonRowResourceKeysV1('作者 {table} 😀', undefined, locale))
  await capture('identity-missing', () => canonRowResourceKeysV1('worldviews', { ...f.row, ragDocumentId: 'invalid-uid' }, locale))
  await capture('policy-disabled', () => historicalCanonFieldPolicyHashV1({ ragPolicy: { enabled: false } }, 'worldOrigin', locale))
  await db.worldviews.update(f.worldviewId, { ragPolicyHash: '0'.repeat(64) })
  try { await capture('policy-hash', () => provider.read(read)) }
  finally { await db.worldviews.put(f.row) }
  const link = (await db.worldGroupLinks.get(f.linkId))!
  await db.worldGroupLinks.update(f.linkId, { toGroupId: 900_000 })
  try { await capture('world-link-target', () => provider.read({ ...read, resourceKey: f.linkKey })) }
  finally { await db.worldGroupLinks.put(link) }
  return output
}
