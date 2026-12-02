import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { executeProductProductionCommand } from '../../src/lib/product-production/commands'
import { createConfiguredProductProductionExecutorV1, type ProductionTextRunnerV1 } from '../../src/lib/product-production/production-executor'
import { runProductProductionUntilBlockedV1 } from '../../src/lib/product-production/scheduler'
import { readProductProductionDetailsV1 } from '../../src/lib/product-production/service'
import { chatOpeningPerspectiveProductionPromptV1, chatOpeningPerspectiveReviewPromptV1 } from '../../src/lib/character-interaction/opening-perspectives'
import type { ChatNarrativeProductionSourceV1 } from '../../src/lib/character-interaction/narrative-production'
import { chatSituationCandidatesFixture, chatOpeningPerspectiveReviewFixture, seedChatNarrativeProductionFixture } from '../helpers/chat-narrative-production-fixture'

beforeEach(async () => {
  db.close(); await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected external request') }))
})
afterEach(() => { vi.unstubAllGlobals(); db.close() })

it('delivers the frozen English opening and perspective-review policies through the actual scheduler once', async () => {
  const f = await seedChatNarrativeProductionFixture(), originalWorld = await db.worldReleases.toArray()
  f.brief.instructionLocale = 'en'
  const created = await executeProductProductionCommand({ scope: f.scope, command: {
    type: 'create-intent', commandId: 'i18n.chat.create', productionKey: 'i18n.chat.openings', productType: 'character-interaction',
    worldReleaseId: f.confirmed.worldReleaseId!, userText: 'Preserve the author-confirmed setup',
  } })
  expect(created.ok).toBe(true)
  const productionId = created.productionId
  const saved = await executeProductProductionCommand({ scope: f.scope, productionId, command: {
    type: 'save-brief-revision', commandId: 'i18n.chat.brief', expectedStateRevision: 0, parentRevision: null, brief: f.brief,
  } })
  expect(saved.ok).toBe(true)
  const started = await executeProductProductionCommand({ scope: f.scope, productionId, command: {
    type: 'authorize-start', commandId: 'i18n.chat.start', expectedStateRevision: 1, briefRevision: 1,
    briefHash: saved.result.briefHash as string, authorizationNonce: 'i18n.chat.author.start',
  } })
  expect(started.ok).toBe(true)
  const requirementKey = f.brief.capabilityRequirements.find(row => row.mediaClass === 'text')!.requirementKey
  const bindingHash = 'a'.repeat(64), calls: string[] = []
  const runText: ProductionTextRunnerV1 = async request => {
    const opening = request.system === chatOpeningPerspectiveProductionPromptV1('en')
    expect(request.instructionLocale).toBe('en')
    expect(request.system).toBe(opening ? chatOpeningPerspectiveProductionPromptV1('en') : chatOpeningPerspectiveReviewPromptV1('en'))
    expect(request.system).not.toMatch(/\p{Script=Han}/u)
    expect(request.contextText).toContain(f.settings.openingSituation)
    calls.push(opening ? 'opening' : 'review')
    const sourceRow = await db.productBuildArtifacts.filter(row => row.artifactKey === 'design.game').last()
    const source = JSON.parse(sourceRow!.payloadJson) as ChatNarrativeProductionSourceV1
    const candidates = opening ? chatSituationCandidatesFixture(source)
      : JSON.parse((await db.productBuildArtifacts.filter(row => row.artifactKey === 'content.chat-candidates').last())!.payloadJson)
    return { output: JSON.stringify(opening ? candidates : chatOpeningPerspectiveReviewFixture(source, candidates)),
      usage: { inputTokens: 100, outputTokens: 100 }, bindingReceipt: {
        schema: 'storyforge.provider-binding-receipt', version: 1, requirementKey, adapterId: 'configured-text.v1', adapterVersion: 1,
        provider: 'fixture', model: 'fixture', endpointOrigin: 'https://fixture.invalid', executionLocation: 'browser-direct',
        credentialSource: 'existing-ai-config', credentialPresent: true, capabilityHash: bindingHash, boundAt: 1, receiptHash: 'b'.repeat(64),
      } }
  }
  const executor = createConfiguredProductProductionExecutorV1({ production: (await db.productProductions.get(productionId))!, brief: f.brief, runText })
  f.brief.instructionLocale = 'fr'
  await runProductProductionUntilBlockedV1({ scope: f.scope, productionId, executor,
    capabilityBindings: [{ requirementKey, adapterId: 'configured-text.v1', bindingHash }] })
  const details = await readProductProductionDetailsV1(f.scope, productionId)
  expect(JSON.parse(details.build!.failureJson), details.build!.failureJson).toMatchObject({ taskKey: 'content.chat-author-gate' })
  expect(calls).toEqual(['opening', 'review'])
  expect(JSON.parse(details.brief!.briefJson).instructionLocale).toBe('en')
  const candidates = await db.productBuildArtifacts.filter(row => row.artifactKey === 'content.chat-candidates').last()
  expect(candidates!.payloadJson).toContain('旧账本')
  expect(await db.worldReleases.toArray()).toEqual(originalWorld)
  expect(await db.productReleases.count()).toBe(0)
  expect(fetch).not.toHaveBeenCalled()
})
