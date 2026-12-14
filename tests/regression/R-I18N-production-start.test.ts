import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { seedCurrentProductWorld } from '../helpers/current-product-world'
import { freezeWorldSourcePurposeV1 } from '../../src/lib/world-engine/source-purpose'
import { draftProductProductionBriefV3 } from '../../src/lib/product-production/consultation'
import { productionCommandError } from '../../src/i18n/production-command'
import { prepareProjectCopyLocale, projectCopyTranslator } from '../../src/i18n/project-copy'
import { projectUiFailure, projectUiMessageText } from '../../src/i18n/project-message-state'
import { archiveProductProductionV1, authorizeProductProductionStartV1, createProductProductionWithBriefV1, readProductProductionDetailsV1 } from '../../src/lib/product-production/service'
import { executeProductProductionCommand } from '../../src/lib/product-production/commands'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import { parseProductProductionSourcePlanV1 } from '../../src/lib/product-production/source-contracts'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import type { LangCode } from '../../src/i18n/catalog'
import type { ProductSourcePlan } from '../../src/lib/types'

function sourceAuthority(plan: ProductSourcePlan) {
  const { policyId: _binding, ...policy } = plan.gatewayPolicy
  return { ...plan, gatewayPolicy: policy, gatewayPolicyHash: '[binding]', planHash: '[binding]', createdAt: 0,
    ...(plan.version === 2 ? { compiler: { ...plan.compiler, briefHash: '[binding]' },
      exact: { ...plan.exact, requirements: plan.exact.requirements.map(rule => ({ ...rule,
        condition: rule.condition ? { ...rule.condition, briefHash: '[binding]' } : null,
      })) } } : {}),
  }
}

const originalConfig = { ...useAIConfigStore.getState().config }
beforeEach(async () => {
  await db.delete(); await db.open()
  useAIConfigStore.getState().setConfig({ provider: 'agnes', baseUrl: 'https://language.fixture.invalid/v1', apiKey: 'test-only-no-external-network', model: 'agnes-2.5-flash', temperature: .7, maxTokens: 0 })
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('No provider request allowed') }))
})
afterEach(() => { useAIConfigStore.getState().setConfig(originalConfig); vi.unstubAllGlobals(); db.close() })
async function pending(legacyKind = false) {
  const owned = await seedCurrentProductWorld('Start-language fixture')
  const release = (await db.worldReleases.toArray()).find(row => row.projectId === owned.scope.projectId && row.worldId === owned.scope.worldId)!
  const sourcePurpose = await freezeWorldSourcePurposeV1({ worldReleaseId: release.id!, expectedProjectId: owned.scope.projectId, expectedWorldId: owned.scope.worldId, purpose: 'avg' })
  const brief = await draftProductProductionBriefV3({ scope: owned.scope, worldReleaseId: release.id!, sourcePurpose,
    productType: 'avg', suggestionKey: 'custom:option', playerRole: 'Original e\u0301 {p0} 原文',
    openingSituation: 'The author’s original opening.', visualLevel: 'none', audioLevel: 'none', scale: 'scene' })
  const productionId = await createProductProductionWithBriefV1({ scope: owned.scope, worldReleaseId: release.id!, title: 'Author title', brief })
  if (legacyKind) {
    const row = await db.productProductionBriefs.where('productionId').equals(productionId).first()
    await db.productProductionBriefs.update(row!.id!, { briefKind: undefined })
  }
  const details = await readProductProductionDetailsV1(owned.scope, productionId)
  return { ...owned, release, brief, productionId, details }
}

it('captures English at explicit Start, preserves the old Brief, and round-trips the new authorized revision', async () => {
  const f = await pending(true), original = { ...f.details.brief! }
  const source = await parseProductProductionSourcePlanV1(original)
  const world = await db.worldReleases.get(f.release.id!)
  const input = { scope: f.scope, details: f.details, locale: 'en' as LangCode }
  const started = authorizeProductProductionStartV1(input)
  input.locale = 'fr'
  await started
  const details = await readProductProductionDetailsV1(f.scope, f.productionId)
  expect(details.production.status).toBe('producing')
  expect(details.brief!.revision).toBe(2)
  const updated = parseProductProductionBriefV3(details.brief!.briefJson)
  const { instructionLocale, ...content } = updated
  expect(instructionLocale).toBe('en')
  expect(content).toEqual(f.brief)
  expect(details.brief!.parentRevision).toBe(original.revision)
  expect(details.brief!.briefHash).not.toBe(original.briefHash)
  const old = await db.productProductionBriefs.get(original.id!)
  expect(old).toEqual(original)
  const nextSource = await parseProductProductionSourcePlanV1(details.brief!)
  expect(nextSource.worldReference).toEqual(source.worldReference)
  expect(sourceAuthority(nextSource)).toEqual(sourceAuthority(source))
  if (nextSource.version === 2) expect(nextSource.compiler.briefHash).toBe(details.brief!.briefHash)
  expect(await db.worldReleases.get(f.release.id!)).toEqual(world)
  expect(details.build).toMatchObject({ status: 'authorized', briefRevision: 2, briefHash: details.brief!.briefHash })
  expect(await db.agentRuns.count()).toBe(0)
  const before = await db.productProductionBriefs.toArray()
  await expect(authorizeProductProductionStartV1({ scope: f.scope, details, locale: 'de' })).rejects.toThrow()
  expect(await db.productProductionBriefs.toArray()).toEqual(before)
  expect(await db.productBuilds.count()).toBe(1)
  const restoredId = await importProjectJSON(await exportProjectJSON(f.scope.projectId))
  const restored = await db.productProductionBriefs.where('projectId').equals(restoredId).sortBy('revision')
  expect(restored.map(row => parseProductProductionBriefV3(row.briefJson).instructionLocale)).toEqual([undefined, 'en'])
  const restoredBuild = await db.productBuilds.where('projectId').equals(restoredId).first()
  expect(restoredBuild!.briefRevision).toBe(2)
  expect(restoredBuild!.briefHash).toBe(restored[1].briefHash)
  expect(fetch).not.toHaveBeenCalled()
})

it('rejects stale or invalid locale starts and preflight failures without creating a revision or Build', async () => {
  const f = await pending()
  const edited = { ...f.brief, intent: { ...f.brief.intent, playerRole: 'New author role' } }
  await executeProductProductionCommand({ scope: f.scope, productionId: f.productionId, command: {
    type: 'save-brief-revision', commandId: 'author.edit', expectedStateRevision: f.details.production.stateRevision,
    parentRevision: f.details.brief!.revision, brief: edited,
  } })
  const rows = await db.productProductionBriefs.toArray()
  const changed = await db.productProductions.get(f.productionId)
  const rejected = await archiveProductProductionV1({ scope: f.scope, production: f.details.production })
    .catch((cause: unknown) => cause)
  expect(rejected).toBeInstanceOf(Error)
  const failure = projectUiFailure(rejected)
  const record = (await db.productProductionCommands.where('productionId').equals(f.productionId).toArray())
    .find(command => command.type === 'archive')!
  expect(record).toMatchObject({ status: 'failed', errorCode: 'production-state-conflict' })
  expect(JSON.parse(record.resultJson)).toEqual({ message: (rejected as Error).message })
  const replay = productionCommandError({ ok: false, errorCode: 'production-state-conflict', productionId: f.productionId,
    commandId: record.commandId, commandType: 'archive', stateRevision: changed!.stateRevision,
    result: JSON.parse(record.resultJson), replayed: true })
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const actual = projectUiMessageText(failure, locale)
    expect(actual).toBe(projectCopyTranslator(locale).text('/source_06baeb7674a1d0cf6d29f24f',
      { p0: f.details.production.stateRevision, p1: changed!.stateRevision }))
    const recorded = projectUiMessageText(projectUiFailure(replay), locale)
    if (locale === 'zh-CN') expect(recorded).toEqual(actual)
    else expect(actual + recorded).not.toMatch(/\p{Script=Han}|\/source_/u)
  }
  expect(await db.productProductions.get(f.productionId)).toEqual(changed)
  expect(await db.productProductionCommands.get(record.id!)).toEqual(record)
  await expect(authorizeProductProductionStartV1({ scope: f.scope, details: f.details, locale: 'en' })).rejects.toThrow()
  expect(await db.productProductionBriefs.toArray()).toEqual(rows)
  for (const locale of ['ja', null] as unknown as LangCode[]) {
    await expect(authorizeProductProductionStartV1({ scope: f.scope, details: f.details, locale })).rejects.toThrow()
  }
  const details = await readProductProductionDetailsV1(f.scope, f.productionId)
  useAIConfigStore.getState().setConfig({ ...useAIConfigStore.getState().config, apiKey: '' })
  await expect(authorizeProductProductionStartV1({ scope: f.scope, details, locale: 'en' })).rejects.toThrow(/capability-unbound/)
  expect(await db.productProductionBriefs.toArray()).toEqual(rows)
  expect(await db.productBuilds.count()).toBe(0)
  expect(await db.agentRuns.count()).toBe(0)
  expect(fetch).not.toHaveBeenCalled()
})

it('keeps the omitted-locale legacy start byte-compatible without an additional Brief revision', async () => {
  const f = await pending(), original = f.details.brief!
  await authorizeProductProductionStartV1({ scope: f.scope, details: f.details })
  const details = await readProductProductionDetailsV1(f.scope, f.productionId)
  expect(await db.productProductionBriefs.count()).toBe(1)
  expect(details.brief!.briefJson).toBe(original.briefJson)
  expect(details.brief!.briefHash).toBe(original.briefHash)
  expect(parseProductProductionBriefV3(details.brief!.briefJson).instructionLocale).toBeUndefined()
  expect(details.build!.briefRevision).toBe(1)
  expect(await db.agentRuns.count()).toBe(0)
  expect(fetch).not.toHaveBeenCalled()
})
