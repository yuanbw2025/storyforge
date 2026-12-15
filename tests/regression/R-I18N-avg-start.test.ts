import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { prepareNativeAvgAssembly } from '../helpers/avg-production-assembly-fixture'
import { startAvgAssemblyV1 } from '../../src/lib/avg/assembly-service'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import * as executors from '../../src/lib/product-production/production-executor'
import type { LangCode } from '../../src/i18n/catalog'

const config = { ...useAIConfigStore.getState().config }
beforeEach(async () => {
  await db.delete(); await db.open()
  useAIConfigStore.getState().setConfig({ provider: 'agnes', baseUrl: 'https://avg-start.fixture.invalid/v1',
    apiKey: 'test-only-no-external-network', model: 'agnes-2.5-flash', temperature: .7, maxTokens: 0 })
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Start must not call a provider') }))
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); useAIConfigStore.getState().setConfig(config); db.close() })

it('captures English at AVG Start and creates the executor from its actual authorized revision', async () => {
  const s = await prepareNativeAvgAssembly()
  const original = structuredClone(s.details.brief!)
  const originalBrief = parseProductProductionBriefV3(original.briefJson)
  const draft = await db.avgAuthoringDrafts.toArray()
  const factory = vi.spyOn(executors, 'createConfiguredProductProductionExecutorV1')
  const input = { scope: s.scope, productionId: s.productionId, expectedBriefHash: original.briefHash, locale: 'en' as LangCode }
  const pending = startAvgAssemblyV1(input)
  input.locale = 'fr'
  const started = await pending
  expect(started.build).not.toBeNull()
  expect(started.brief!.revision).toBe(original.revision + 1)
  expect(started.executionBrief!.instructionLocale).toBe('en')
  const { instructionLocale, ...authored } = started.executionBrief!
  expect(instructionLocale).toBe('en')
  expect(authored).toEqual(originalBrief)
  expect(started.build!.briefHash).toBe(started.brief!.briefHash)
  expect(started.build!.briefRevision).toBe(started.brief!.revision)
  expect(started.build!.planRevision).toBeGreaterThan(0)
  expect(factory).toHaveBeenCalledTimes(1)
  expect(factory.mock.calls[0][0].brief).toEqual(started.executionBrief)
  expect(await db.productProductionBriefs.get(original.id!)).toEqual(original)
  expect(await db.avgAuthoringDrafts.toArray()).toEqual(draft)
  expect(await db.productBuildArtifacts.count()).toBe(0)
  expect(fetch).not.toHaveBeenCalled()
})

it('retains the omitted-locale AVG Start contract without adding a Brief revision', async () => {
  const s = await prepareNativeAvgAssembly(), original = structuredClone(s.details.brief!)
  const started = await startAvgAssemblyV1({ scope: s.scope, productionId: s.productionId, expectedBriefHash: original.briefHash })
  expect(started.brief!.revision).toBe(original.revision)
  expect(started.brief!.briefJson).toBe(original.briefJson)
  expect(started.brief!.briefHash).toBe(original.briefHash)
  expect(started.build!.briefRevision).toBe(original.revision)
  expect(Object.prototype.hasOwnProperty.call(started.executionBrief!, 'instructionLocale')).toBe(false)
  expect(fetch).not.toHaveBeenCalled()
})

it('rejects a stale plan or invalid language before changing AVG drafts, Briefs or Builds', async () => {
  const s = await prepareNativeAvgAssembly()
  const before = { briefs: await db.productProductionBriefs.toArray(), drafts: await db.avgAuthoringDrafts.toArray() }
  await expect(startAvgAssemblyV1({ scope: s.scope, productionId: s.productionId,
    expectedBriefHash: 'f'.repeat(64), locale: 'en' })).rejects.toThrow('The production plan has changed')
  await expect(startAvgAssemblyV1({ scope: s.scope, productionId: s.productionId,
    expectedBriefHash: s.details.brief!.briefHash, locale: 'ja' as LangCode })).rejects.toThrow()
  expect(await db.productProductionBriefs.toArray()).toEqual(before.briefs)
  expect(await db.avgAuthoringDrafts.toArray()).toEqual(before.drafts)
  expect(await db.productBuilds.count()).toBe(0)
  expect(fetch).not.toHaveBeenCalled()
})
