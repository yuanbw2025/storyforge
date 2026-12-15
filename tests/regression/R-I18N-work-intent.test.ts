import { PROMPT_UI_CATALOGS } from '../../src/i18n/prompt-library'
import { resolveAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { createContextGatewayToolSessionV1 } from '../../src/lib/context-gateway/tool-session'
import { createContextAccessPolicyFromSkillV1 } from '../../src/lib/context-gateway/skill-policy'
import { executeAgentTool } from '../../src/lib/agent/tool-registry'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareWorkIntentLocale, workIntentTranslator, assertWorkIntentPresetSources } from '../../src/i18n/work-intent'
import { prepareRegisteredContextLocale, registeredContextTranslator } from '../../src/i18n/registered-context'
import { registeredContextErrorText, RegisteredContextError } from '../../src/i18n/registered-context-error'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import { db } from '../../src/lib/db/schema'
import { WORK_AUTHORING_INTENT_PROVIDER_V1 as provider, workAuthoringIntentResourceKeyV1 } from '../../src/lib/context-gateway/work-intent-provider'
import { canonicalResourceDescriptorV1, verifiedResourceReadPresentationV1, verifyResourcePresentationEvidenceV1 } from '../../src/lib/context-gateway/resource-presentation'
import { GENRE_METADATA } from '../../src/lib/ai/genre-metadata'
import { WRITING_STYLES } from '../../src/lib/ai/writing-styles'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'
import { estimateTokens } from '../../src/lib/ai/context-budget'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { CONTEXT_SOURCE_BY_KEY } from '../../src/lib/registry/context-sources'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { prepareProseGatewayAssemblyV1 } from '../../src/lib/prose/gateway-context'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { seedContextPreviewFixture } from '../fixtures/i18n/context-preview-fixture'
import legacy from '../fixtures/i18n/work-intent-legacy-v2.json'

beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1900000000000)
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
async function seed() {
  const f = await seedCurrentWorkspace('Intent fixture', { genres: ['kehuan', 'scifi', 'kehuan', ' qihuan ', 'unknown-genre'] })
  await db.works.update(f.scope.workId, { code: 'WORK-11111111-1111-4111-8111-111111111111', title: 'Author {title} 😀', description: 'Authored <b>{summary}</b> 中文', customGenre: '自定 {genre} 😀' })
  return { ...f, frozenScope: { ...f.scope, worldGroupId: null }, key: 'work-intent:WORK-11111111-1111-4111-8111-111111111111' }
}
async function exportHash(projectId: number) { const value = await exportProjectJSON(projectId); value.exportedAt = 0; return hashCanonicalValue(value) }

it('rejects cold native imports inside a DB transaction before reading instead of suspending it', async () => {
  const f = await seed()
  await db.transaction('r', db.works, async () => {
    await expect(provider.listMetadata({ locale: 'fr', scope: f.frozenScope, limit: 1 })).rejects.toBeInstanceOf(LocalizedMessageError)
    expect((await db.works.get(f.scope.workId))!.title).toBe('Author {title} 😀')
  })
})
it('retains all13 exact previous canonical descriptors,52 depth reads and65 original field reads', async () => {
  const f = await seed()
  expect(legacy.cases).toHaveLength(13)
  for (const row of legacy.cases) {
    await db.works.update(f.scope.workId, { writingStyleId: row.style, updatedAt: 50 })
    const descriptor = (await provider.listMetadata({ scope: f.frozenScope, limit: 1 })).items[0]
    expect(descriptor).toEqual(row.descriptor)
    for (const expected of row.reads) {
      const read = await provider.read({ scope: f.frozenScope, resourceKey: f.key, depth: expected.depth as Parameters<typeof provider.read>[0]['depth'], maxTokens: 100000 })
      expect(read).toMatchObject(expected); expect(read.contentHash).toBe(await sha256Text(read.content))
      expect(read.presentation).toBeUndefined()
    }
    for (const expected of row.originals) expect(await provider.readOriginal({ scope: f.frozenScope, resourceKey: f.key, sourceRef: expected.sourceRef, maxTokens: 100000 })).toMatchObject(expected)
  }
}, 15000)
it('retains existing refusal identities and the current positive-budget full-read behavior', async () => {
  const f = await seed(), descriptor = (await provider.listMetadata({ scope: f.frozenScope, limit: 1 })).items[0]
  const calls: Record<string, () => unknown> = {
    'missing-code': () => workAuthoringIntentResourceKeyV1({ code: ' ' }),
    limit: () => provider.listMetadata({ scope: f.frozenScope, limit: 0 }),
    cursor: () => provider.listMetadata({ scope: f.frozenScope, limit: 1, cursor: 'foreign' }),
    resource: () => provider.read({ scope: f.frozenScope, resourceKey: 'wrong', depth: 'full', maxTokens: 100000 }),
    'full-budget': () => provider.read({ scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens: 1 }),
    original: () => provider.readOriginal({ scope: f.frozenScope, resourceKey: 'wrong', sourceRef: descriptor.sourceRefs[0], maxTokens: 100000 }),
    'original-budget': () => provider.readOriginal({ scope: f.frozenScope, resourceKey: f.key, sourceRef: descriptor.sourceRefs[0], maxTokens: 1 }),
  }
  // Mainline17591cb73d removed estimate-based provider rejection. Positive
  // budgets preserve the full source; malformed budgets still fail below.
  for (const [name, expected] of Object.entries(legacy.failures)) {
    if (name === 'full-budget' || name === 'original-budget') {
      await expect(Promise.resolve().then(calls[name])).resolves.toMatchObject({ version: 1 })
    } else await expect(Promise.resolve().then(calls[name])).rejects.toMatchObject(expected)
  }
})
it.each(SUPPORTED_LOCALES)('%s delivers every complete genre/style preset with canonical hashes, original aliases and no owned Han in foreign bodies', async locale => {
  const f = await seed(); await prepareWorkIntentLocale(locale)
  await db.works.update(f.scope.workId, { title: 'Original title {title} 😀', description: 'Original direction {value}', customGenre: 'Original custom genre', genres: [...GENRE_METADATA.map(g => g.id), 'kehuan', 'qihuan', 'xifang', 'scifi'], updatedAt: 50 })
  const t = workIntentTranslator(locale)
  for (const style of WRITING_STYLES) {
    await db.works.update(f.scope.workId, { writingStyleId: style.id })
    const canonical = await provider.read({ scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens: 100000 })
    const read = await provider.read({ locale, scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens: 100000 })
    expect(canonicalResourceDescriptorV1(read.descriptor)).toEqual(canonical.descriptor)
    expect(read.content).toBe(canonical.content)
    const display = await verifiedResourceReadPresentationV1(read, locale)
    expect(display.complete).toBe(true); expect(display.tokenCount).toBe(estimateTokens(display.content))
    for (const genre of GENRE_METADATA) expect(display.content.split(t(`genre_${genre.id}`))).toHaveLength(2)
    expect(display.content).toContain(t(`style_${style.id}`))
    expect(display.content).toContain('Original title {title} 😀'); expect(display.content).toContain('Original direction {value}')
    if (locale !== 'zh-CN') expect(display.content).not.toMatch(/\p{Script=Han}/u)
    expect(await CONTEXT_SOURCE_BY_KEY.get('workAuthoringIntent')!.read({ projectId: f.scope.projectId, scope: f.scope, locale })).toBe(display.content)
  }
}, 15000)
it.each(SUPPORTED_LOCALES)('%s enforces the actual native full budget, exact originals, scope and stale guards without writes', async locale => {
  const f = await seed(); await db.works.update(f.scope.workId, { writingStyleId: 'luxun', updatedAt: 50 })
  const before = await exportHash(f.scope.projectId)
  const descriptor = (await provider.listMetadata({ locale, scope: f.frozenScope, limit: 1 })).items[0]
  const tokens = descriptor.presentation?.tokenEstimate.full ?? descriptor.tokenEstimate.full!
  const canonical = (await provider.listMetadata({ scope: f.frozenScope, limit: 1 })).items[0]
  expect(canonicalResourceDescriptorV1(descriptor)).toEqual(canonical)
  if (locale === 'en') expect(tokens).toBeLessThan(canonical.tokenEstimate.full!)
  const full = await provider.read({ locale, scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens: tokens! })
  const display = await verifiedResourceReadPresentationV1(full, locale, descriptor)
  expect(display.complete).toBe(true); expect(display.tokenCount).toBe(tokens)
  const t = registeredContextTranslator(locale)
  const softBudgetRead = await provider.read({ locale, scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens: tokens! - 1 })
  expect(softBudgetRead.content).toBe(full.content)
  expect((await verifiedResourceReadPresentationV1(softBudgetRead, locale, descriptor)).content).toBe(display.content)
  for (const maxTokens of [0, NaN, 1.5]) await expect(provider.read({ locale, scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens })).rejects.toThrow(t('errorWorkIntentBudget'))
  const index = await provider.read({ locale, scope: f.frozenScope, resourceKey: f.key, depth: 'index', maxTokens: 1 })
  expect((await verifiedResourceReadPresentationV1(index, locale)).content).toBe(descriptor.presentation?.shortSummary ?? descriptor.shortSummary)
  const ref = descriptor.sourceRefs[1], original = await provider.readOriginal({ locale, scope: f.frozenScope, resourceKey: f.key, sourceRef: ref, maxTokens: 100000 })
  expect(original.content).toBe('Authored <b>{summary}</b> 中文'); expect(original.contentHash).toBe(ref.contentHash)
  expect((await provider.readOriginal({ locale, scope: f.frozenScope, resourceKey: f.key, sourceRef: ref, maxTokens: 1 })).content).toBe(original.content)
  await expect(provider.read({ locale, scope: f.frozenScope, resourceKey: 'foreign', depth: 'full', maxTokens: 100000 })).rejects.toThrow(t('errorWorkIntentResource'))
  await expect(provider.readOriginal({ locale, scope: f.frozenScope, resourceKey: f.key, sourceRef: { ...ref, anchor: { start: 0, end: 1, quoteHash: '0'.repeat(64) } }, maxTokens: 100000 })).rejects.toThrow(t('errorWorkIntentOriginal'))
  const native = display.content
  for (const original of ['Authored <b>{summary}</b> 中文', '自定 {genre} 😀']) expect(native).toContain(original)
  if (locale !== 'zh-CN') expect(native.split('Authored <b>{summary}</b> 中文').join('').split('自定 {genre} 😀').join('')).not.toMatch(/\p{Script=Han}/u)
  expect(await exportHash(f.scope.projectId)).toBe(before)
  await db.works.update(f.scope.workId, { description: 'Changed author original', updatedAt: 51 })
  await expect(provider.readOriginal({ locale, scope: f.frozenScope, resourceKey: f.key, sourceRef: ref, maxTokens: 100000 })).rejects.toThrow(t('errorWorkIntentOriginal'))
  const other = await seedCurrentWorkspace('Other owner')
  await expect(provider.read({ locale, scope: { ...other.scope, worldGroupId: null }, resourceKey: f.key, depth: 'full', maxTokens: 100000 })).rejects.toThrow(t('errorWorkIntentResource'))
})
it.each(SUPPORTED_LOCALES)('%s uses one captured request and the same verified DB reads in a warm async snapshot', async locale => {
  const f = await seed(); await prepareWorkIntentLocale(locale); await prepareRegisteredContextLocale(locale)
  // The provider also needs the already established Canon scope renderer.
  await provider.listMetadata({ locale, scope: f.frozenScope, limit: 1 })
  const get = vi.spyOn(db.works, 'get')
  await provider.listMetadata({ scope: f.frozenScope, limit: 1 }); const originalCount = get.mock.calls.length; get.mockClear()
  const input = { locale, scope: { ...f.frozenScope }, limit: 1 }
  const pending = provider.listMetadata(input); input.locale = 'zh-CN'; input.scope.workId = 999; input.limit = 0
  const page = await pending
  expect(get.mock.calls.length).toBe(originalCount)
  expect(page.items[0].scope.workId).toBe(f.scope.workId)
  expect(page.items[0].presentation?.locale).toBe(locale === 'zh-CN' ? undefined : locale)
  const transactional = await db.transaction('r', db.tables, async () => {
    const read = await provider.read({ locale, scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens: 100000 })
    expect((await db.works.get(f.scope.workId))!.title).toBe('Author {title} 😀')
    return read
  })
  expect((await verifiedResourceReadPresentationV1(transactional, locale)).complete).toBe(true)
})
it.each(SUPPORTED_LOCALES)('%s reaches the actual prose packet with full native Work intent, valid evidence and unchanged author export', async locale => {
  const f = await seedContextPreviewFixture()
  await db.works.update(f.scope.workId, { title: 'Original Work title', description: 'Original author direction', genres: ['kehuan', 'qihuan'], customGenre: '', writingStyleId: 'jinyong' })
  const before = await exportHash(f.scope.projectId)
  const assembly = await prepareProseGatewayAssemblyV1({ locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, operation: 'generate', authorRequest: 'Original author request', config: f.config, taskRequestV2: true })
  const snapshot = assembly.contextGatewayExecution.sourceSnapshots.find(s => s.sourceKey === 'workAuthoringIntent')!
  expect(snapshot).toBeDefined(); const t = workIntentTranslator(locale)
  for (const key of ['heading', 'genre_scifi', 'genre_xifan', 'style_jinyong', 'priority', 'examples']) expect(snapshot.content).toContain(t(key))
  if (locale !== 'zh-CN') { expect(snapshot.content).not.toMatch(/\p{Script=Han}/u); expect(snapshot.presentation?.read.complete).toBe(true) }
  expect(assembly.contextGatewayExecution.contextPacket.content).toContain(snapshot.content)
  expect(await exportHash(f.scope.projectId)).toBe(before)
})
it('fails closed when a known preset source drifts, preserves unknown author IDs and never infers translations from text', async () => {
  const f = await seed(), genre = GENRE_METADATA[0], original = genre.antiPatterns[0]
  try { genre.antiPatterns[0] = 'Changed owned rule'; expect(assertWorkIntentPresetSources).toThrow('I18N_WORK_INTENT_SOURCE_STALE:genre_') } finally { genre.antiPatterns[0] = original }
  await db.works.update(f.scope.workId, { genres: ['作者自定义 {genre}'], writingStyleId: '作者自定义 {style}', updatedAt: 50 })
  const read = await provider.read({ locale: 'fr', scope: f.frozenScope, resourceKey: f.key, depth: 'full', maxTokens: 100000 })
  const display = await verifiedResourceReadPresentationV1(read, 'fr')
  expect(display.content).toContain('作者自定义 {genre}')
  expect(read.descriptor.presentation!.shortSummary).toContain('作者自定义 {style}')
  expect(display.content).not.toContain('Contraintes du genre')
})
it('retains known error identities for display language changes without changing the captured operation language', async () => {
  const f = await seed()
  let retained: unknown
  try { await provider.listMetadata({ locale: 'fr', scope: f.frozenScope, limit: 0 }) } catch (cause) { retained = cause }
  expect(retained).toBeInstanceOf(RegisteredContextError)
  const original = (retained as Error).message
  for (const locale of SUPPORTED_LOCALES) {
    await prepareRegisteredContextLocale(locale)
    expect(registeredContextErrorText(retained, registeredContextTranslator(locale))).toBe(registeredContextTranslator(locale)('errorWorkIntentCatalog'))
  }
  expect((retained as Error).message).toBe(original)
})
it.each(SUPPORTED_LOCALES)('%s returns native full Work data through actual tools and revokes stale original capabilities', async locale => {
  const f = await seed(); await db.works.update(f.scope.workId, { writingStyleId: 'luxun', updatedAt: 50 })
  const before = await exportHash(f.scope.projectId), skill = resolveAgentSkillV1('prose', 'prose.generate')
  const session = await createContextGatewayToolSessionV1({ locale, scope: f.frozenScope, policy: createContextAccessPolicyFromSkillV1(skill) })
  const context = { projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, contextGatewaySession: session }
  const result = await executeAgentTool('read_context_resource', context, { resourceKey: f.key, depth: 'full', maxTokens: 4000 })
  expect(result.ok).toBe(true)
  const wire = JSON.parse(result.content)
  expect(wire.content).toContain(workIntentTranslator(locale)('style_luxun'))
  expect(wire.contentHash).toBe(await sha256Text(wire.content))
  if (locale !== 'zh-CN') await verifyResourcePresentationEvidenceV1(wire.presentation, wire.content)
  const capability = wire.sourceRefCapabilities[1]
  expect(typeof capability).toBe('string')
  const original = await executeAgentTool('read_original_evidence', context, { sourceRef: capability, maxTokens: 4000 })
  expect(original.ok).toBe(true); expect(JSON.parse(original.content).content).toBe('Authored <b>{summary}</b> 中文')
  expect(await exportHash(f.scope.projectId)).toBe(before)
  await db.works.update(f.scope.workId, { description: 'Changed source', updatedAt: 51 })
  expect((await executeAgentTool('read_original_evidence', context, { sourceRef: capability, maxTokens: 4000 })).ok).toBe(false)
})
it.each(SUPPORTED_LOCALES)('%s rejects a summary substituted for required full Work intent in the actual Gateway and tools', async locale => {
  const f = await seedContextPreviewFixture(), work = (await db.works.get(f.scope.workId))!, original = provider.read
  vi.spyOn(provider, 'read').mockImplementation(input => original({ ...input, depth: 'summary' }))
  await expect(prepareProseGatewayAssemblyV1({ locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, operation: 'generate', authorRequest: 'Original request', config: f.config, taskRequestV2: true })).rejects.toThrow('deterministic-read-integrity')
  const session = await createContextGatewayToolSessionV1({ locale, scope: { ...f.scope, worldGroupId: null }, policy: createContextAccessPolicyFromSkillV1(resolveAgentSkillV1('prose', 'prose.generate')) })
  const issued = session.capabilities.size
  const result = await executeAgentTool('read_context_resource', { projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, contextGatewaySession: session }, { resourceKey: workAuthoringIntentResourceKeyV1(work), depth: 'full', maxTokens: 4000 })
  expect(result.ok).toBe(false); expect(session.capabilities.size).toBe(issued)
})

it.each(SUPPORTED_LOCALES)('%s keeps identical owned genre terminology consistent and preserves all six style clauses and the inclusive60percent limit', async locale => {
  await prepareWorkIntentLocale(locale)
  const t = workIntentTranslator(locale), original = PROMPT_UI_CATALOGS['zh-CN'] as Record<string, string>, translated = PROMPT_UI_CATALOGS[locale] as Record<string, string>
  for (const genre of GENRE_METADATA) if (original[`genre_${genre.id}`] === genre.label) {
    expect(t(`genreLabel_${genre.id}`)).toBe(translated[`genre_${genre.id}`])
    expect(t(`genre_${genre.id}`).split('\n')[0]).toContain(translated[`genre_${genre.id}`])
  }
  for (const style of WRITING_STYLES) expect(t(`style_${style.id}`).split('\n- ')).toHaveLength(7)
  const inclusive = { 'zh-CN': '60%以上', en: 'at least', fr: 'au moins', de: 'Mindestens', it: 'almeno', es: 'al menos' }
  expect(t('style_lightnovel')).toContain(inclusive[locale])
  expect(t('style_lightnovel')).toMatch(/60\s*%/u)
})
