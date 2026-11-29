import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { codexFieldPresentation, renderCodexFieldSchemaPresentation } from '../../src/i18n/codex-fields'
import { codexCategoryDisplayName } from '../../src/i18n/codex-ui'
import { db } from '../../src/lib/db/schema'
import { BUILTIN_CATEGORIES, type CodexCategory } from '../../src/lib/types/codex'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { UNCACHED_CANON_RESOURCE_PROVIDER_V1 as provider, logicalFieldKeyFromResourceKeyV1 } from '../../src/lib/context-gateway/canon-provider'
import { canonicalResourceDescriptorV1, verifiedResourceReadPresentationV1 } from '../../src/lib/context-gateway/resource-presentation'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { seedGatewayLanguageFixture } from '../fixtures/i18n/gateway-language-fixture'

beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_CODEX_CANON_PRESENTATION') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  await db.delete(); await db.open()
})
afterEach(async () => { expect(fetch).not.toHaveBeenCalled(); await db.delete(); vi.useRealTimers(); vi.unstubAllGlobals() })

it.each(SUPPORTED_LOCALES)('%s presents built-in Codex names, schemas and select meanings without changing Canon bytes or author edits', async locale => {
  const f = await seedGatewayLanguageFixture('empty'), now = Date.now()
  const seed = BUILTIN_CATEGORIES.find(row => row.builtInKey === 'mineral')!
  const uid = 'res:v1:codex-category:00000081-0000-4000-8000-000000000001'
  const categoryId = await db.codexCategories.add(stampNewRecord<CodexCategory>(f.scope, 'codexCategories', {
    projectId: f.scope.projectId, ragDocumentId: uid, domain: seed.domain, name: seed.name,
    icon: seed.icon, builtInKey: seed.builtInKey, parentId: null, hidden: false,
    fieldSchema: JSON.stringify(seed.fields), order: 0, createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  const entryUid = 'res:v1:codex-entry:00000081-0000-4000-8000-000000000001'
  const rank = seed.fields.find(field => field.key === 'rank')!, value = rank.options![0]
  await db.codexEntries.add(stampNewRecord(f.scope, 'codexEntries', {
    projectId: f.scope.projectId, ragDocumentId: entryUid, categoryId, worldGroupId: null,
    name: 'Moonstone', summary: 'Original summary', description: 'Original description',
    fields: JSON.stringify({ rank: value }), tags: '[]', origin: 'manual', sourceEvidenceQuotes: '[]',
    sourceContentHash: '', producerRunId: null, producerCandidateHash: null, order: 0, createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  const scope = { ...f.scope, worldGroupId: null }
  async function inspect(custom: boolean) {
    const category = (await db.codexCategories.get(categoryId))!
    const before = await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))
    const original = (await provider.listMetadata({ scope, limit: 100 })).items
    const localized = (await provider.listMetadata({ scope, locale, limit: 100 })).items
    expect(localized.map(canonicalResourceDescriptorV1)).toEqual(original)
    for (const item of localized.filter(row => row.resourceKey.includes(uid) || row.resourceKey.includes(entryUid))) {
      const canonical = await provider.read({ scope, resourceKey: item.resourceKey, depth: 'full', maxTokens: 100_000 })
      const native = await provider.read({ scope, locale, resourceKey: item.resourceKey, depth: 'full', maxTokens: 100_000 })
      const { presentation: _presentation, ...raw } = native
      expect({ ...raw, descriptor: canonicalResourceDescriptorV1(raw.descriptor) }).toEqual(canonical)
      const view = await verifiedResourceReadPresentationV1(native, locale, item)
      const key = logicalFieldKeyFromResourceKeyV1(item.resourceKey)
      if (key === 'name' && item.resourceKey.includes(uid)) expect(view.content).toBe(codexCategoryDisplayName(locale, category))
      if (key === 'fieldSchema') {
        expect(view.content).toBe(renderCodexFieldSchemaPresentation(locale, category))
        if (locale !== 'zh-CN' && !custom) expect(view.content).not.toMatch(/\p{Script=Han}/u)
      }
      if (key === 'custom.rank') expect(view.content).toBe(codexFieldPresentation(locale, category, rank).optionLabel(value))
      if (key === 'custom.authorField') { expect(view.title).toContain('作者字段'); expect(view.content).toBe('作者原文 {value}') }
    }
    expect(await hashCanonicalValue(await exportProjectJSON(f.scope.projectId))).toBe(before)
  }
  await inspect(false)
  await db.codexCategories.update(categoryId, { name: '作者分类', fieldSchema: JSON.stringify([
    ...seed.fields, { key: 'authorField', type: 'text', label: '作者字段', placeholder: '作者提示' },
  ]) })
  await db.codexEntries.update((await db.codexEntries.toArray())[0].id!, { fields: JSON.stringify({ rank: value, authorField: '作者原文 {value}' }) })
  await inspect(true)
  expect((await db.codexCategories.get(categoryId))!.name).toBe('作者分类')
})
