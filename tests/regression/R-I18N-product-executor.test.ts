import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import legacy from '../fixtures/i18n/product-executor-legacy-20261202.json'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { createStoryForgeRulePackV1 } from '../../src/lib/ttrpg/storyforge-rule-pack'
import { readProductProductionBriefContext } from '../../src/lib/product-production/context'
import { db } from '../../src/lib/db/schema'
import { seedCurrentProductWorld } from '../helpers/current-product-world'
import { draftProductProductionBriefV3 } from '../../src/lib/product-production/consultation'
import { createProductProductionWithBriefV1 } from '../../src/lib/product-production/service'
import { executeProductProductionCommand } from '../../src/lib/product-production/commands'
import { executeProductProductionWorldGatewayV1, parseProductProductionSourcePlanV1 } from '../../src/lib/product-production/source-contracts'
import * as gateway from '../../src/lib/context-gateway/execution'
import { freezeWorldSourcePurposeV1 } from '../../src/lib/world-engine/source-purpose'
import { createProductProductionPlanV3 } from '../../src/lib/product-production/plan'
import { hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import { createConfiguredProductProductionExecutorV1, productProductionTaskSystemV1, productProductionModelMessagesV1 } from '../../src/lib/product-production/production-executor'
import { repairKnownTextAdventureLanguageLeaksV1, findTextAdventurePlayerVisibleLanguageIssuesV1 } from '../../src/lib/adventure/language-quality'
import * as capabilities from '../../src/lib/product-production/capabilities'
import {productProductionText} from '../../src/i18n/product-production'

beforeEach(async () => { await db.delete(); await db.open() })
afterEach(() => { vi.restoreAllMocks(); db.close() })

it('uses native adventure defaults in the compiled brief and both outgoing authoring instructions', async () => {
  const {scope, release} = await seedCurrentProductWorld('Harbor')
  const playerRole = 'Keeper 港口 {p0}'
  const brief = await draftProductProductionBriefV3({
    scope, worldReleaseId: release.id!, productType: 'text-adventure', locale: 'en', scale: 'short-arc',
    playerRole, suggestionKey: 'custom:option', visualLevel: 'none', audioLevel: 'none',
    openingSituation: 'A signal arrives.', textAdventure: {confirmAll: true},
  })
  const contextText = JSON.stringify(brief.textAdventure)
  expect(contextText).toContain('Maximum health')
  expect(contextText).not.toMatch(/\p{Script=Han}|\/source_/u)
  for (const task of ['content.adventure-architecture', 'content.product-module']) {
    const request = productProductionModelMessagesV1({system: productProductionTaskSystemV1(task, brief),
      contextText, instructionLocale: brief.instructionLocale})
    expect(request[1].content).toContain(contextText)
    expect(request[0].content).toContain(task === 'content.product-module'
      ? brief.textAdventure!.character.statLabels[0] : brief.textAdventure!.experience.emotionalTarget)
    expect(JSON.stringify(request).split(playerRole).join('')).not.toMatch(/\p{Script=Han}|\/source_/u)
  }
  expect(brief.intent.playerRole).toBe(playerRole)
})

it('keeps author text and the verified rule identity in the English tabletop production request', async () => {
  const { scope, release } = await seedCurrentProductWorld('Tabletop world', { minimumCharacters: 4 })
  const authored = 'Harbor 港口 {p0}'
  const brief = await draftProductProductionBriefV3({
    scope, worldReleaseId: release.id!, productType: 'ttrpg', locale: 'en', scale: 'scene',
    suggestionKey: 'custom:option', visualLevel: 'none', audioLevel: 'none',
    openingSituation: authored, playerRole: 'Archivist', confirmTtrpgDefaultMappings: true,
    ttrpg: { campaign: { title: authored }, rules: { houseRulePatches: [
      { path: 'turnStructure.actionsPerTurn', value: 2, reason: authored },
    ] } },
  })
  const productionId = await createProductProductionWithBriefV1({ scope, worldReleaseId: release.id!, title: authored, brief })
  const row = (await db.productProductionBriefs.where('productionId').equals(productionId).last())!
  const authorization = await executeProductProductionCommand({ scope, productionId, command: {
    type: 'authorize-start', commandId: 'tabletop.authorize', expectedStateRevision: 1,
    briefRevision: row.revision, briefHash: row.briefHash, authorizationNonce: 'tabletop.fixture.start',
  } })
  expect(authorization.ok).toBe(true)
  const contextText = await readProductProductionBriefContext({ projectId: scope.projectId, scope, productProductionId: productionId })
  const context = JSON.parse(contextText)
  const request = productProductionModelMessagesV1({
    system: productProductionTaskSystemV1('content.product-module', brief), contextText, instructionLocale: brief.instructionLocale,
  })
  expect(request[1].content).toContain(contextText)
  expect(context.brief.ttrpg.campaign.title).toBe(authored)
  expect(context.brief.ttrpg.rules.houseRuleOverlay.patches[0].reason).toBe(authored)
  expect(context.ttrpgRules.contentHash).toBe(brief.ttrpg!.rules.effectiveContentHash)
  expect(context.briefHash).toBe(row.briefHash)
  expect((await db.productProductionBriefs.get(row.id!))!.briefJson).toBe(row.briefJson)
  const fixed = JSON.stringify([request[0].content, context.brief.ttrpg, context.ttrpgRules]).split(authored).join('')
  expect([...new Set(fixed.match(/\p{Script=Han}+/gu))]).toEqual([])
  expect(context.brief.ttrpg.naturalLanguageInstruction).toContain(authored)
  expect(context.brief.ttrpg.campaignDesign.proposals[0].title).toBe(authored + ' · Evidence web')
  expect(context.ttrpgRules.attributes[0].name).toBe(createStoryForgeRulePackV1('en').attributes[0].name)
})

it('uses the frozen English locale for actual generic executor messages without changing provider authority', async () => {
  await prepareProjectCopyLocale('en')
  const owned = await seedCurrentProductWorld('Original world')
  const release = (await db.worldReleases.toArray()).find(row => row.projectId === owned.scope.projectId && row.worldId === owned.scope.worldId)!
  const sourcePurpose = await freezeWorldSourcePurposeV1({ worldReleaseId: release.id!, expectedProjectId: owned.scope.projectId, expectedWorldId: owned.scope.worldId, purpose: 'avg' })
  const brief = await draftProductProductionBriefV3({ scope: owned.scope, worldReleaseId: release.id!, sourcePurpose,
    productType: 'avg', suggestionKey: 'custom:option', locale: 'en', visualLevel: 'none', audioLevel: 'none', scale: 'scene', playerRole: 'Archivist' })
  const productionId = await createProductProductionWithBriefV1({ scope: owned.scope, worldReleaseId: release.id!, title: 'Original title', brief })
  const briefRow = (await db.productProductionBriefs.toArray()).find(row => row.productionId === productionId)!
  const authorized = await executeProductProductionCommand({ scope: owned.scope, productionId, command: {
    type: 'authorize-start', commandId: 'english.authorize', expectedStateRevision: 1,
    briefRevision: briefRow.revision, briefHash: briefRow.briefHash, authorizationNonce: 'explicit.fixture.start',
  } })
  expect(authorized.ok).toBe(true)
  const plan = await createProductProductionPlanV3({ buildNumber: 1, briefHash: await hashProductProductionValueV2(brief), brief })
  const planHash = await hashProductProductionValueV2(plan)
  const sourcePlan = await parseProductProductionSourcePlanV1(briefRow)
  const worldRead = vi.spyOn(gateway, 'executeContextGatewayV1')
  const world = await executeProductProductionWorldGatewayV1({ scope: owned.scope, sourcePlan, brief,
    task: plan.tasks.find(row => row.taskKey === 'content.design')!, budgetTokens: 20_000 })
  expect(worldRead).toHaveBeenCalledTimes(1)
  expect(worldRead.mock.calls[0][0].locale).toBe('en')
  expect(worldRead.mock.calls[0][0].accessPolicyOverride).toEqual(sourcePlan.gatewayPolicy)
  expect(world.contextPacket.content).toBeTruthy()
  const production = (await db.productProductions.get(productionId))!
  const executor = createConfiguredProductProductionExecutorV1({ production, brief })
  const authority = brief.capabilityRequirements.find(row => row.mediaClass === 'text')!
  const bindingHash = 'a'.repeat(64)
  const original = 'Original source e\u0301 {p0} “原文”'
  const outputs = {
    'content.design': { schema: 'storyforge.product-design-artifact', version: 1, title: 'The Tide', logline: 'A signal arrives.', playerGoal: 'Trace the signal.', coreLoop: ['Observe', 'Decide'], sourceAnchors: [`world:${release.contentHash}`], invariants: ['Keep world facts'], tone: ['Clear'], targetPlayMinutes: brief.scale.targetPlayMinutes, targetEndingCount: brief.scale.targetEndingCount },
    'content.narrative': { schema: 'storyforge.product-narrative-artifact', version: 1, moduleKind: 'main', moduleTitle: 'The Tide', entryNodeKey: 'entry', nodes: [{ key: 'entry', kind: 'entry', title: 'Signal', summary: 'You hear a bell.', condition: {}, effects: [] }, ...Array.from({ length: brief.scale.targetEndingCount }, (_, i) => ({ key: `ending.${i}`, kind: 'ending', title: 'Arrival', summary: 'You reach the harbor.', condition: {}, effects: [] }))], beats: [{ beatKey: 'beat.entry', nodeKey: 'entry', kind: 'narration', speakerKey: null, text: 'You hear a bell.', order: 0 }, ...Array.from({ length: brief.scale.targetEndingCount }, (_, i) => ({ beatKey: `beat.ending.${i}`, nodeKey: `ending.${i}`, kind: 'narration', speakerKey: null, text: 'You reach the harbor.', order: 0 }))], choices: Array.from({ length: brief.scale.targetEndingCount }, (_, i) => ({ choiceKey: `choice.${i}`, sourceNodeKey: 'entry', text: 'Follow the signal', description: '', unavailableReason: '', targetNodeKey: `ending.${i}`, displayCondition: {}, availableCondition: {}, effects: [], tags: [], order: i })) },
    'content.product-module': { schema: 'storyforge.product-module-artifact', version: 1, productType: 'avg', interfaceStyle: 'Simple', interactionNotes: ['Choose a route'], presentationPolicy: { pacing: 'balanced', transitionMs: 500, backgroundStrategy: 'none' } },
    'media.requirements': { schema: 'storyforge.product-media-requirements-artifact', version: 2, visual: [], audio: [] },
  }
  let current: keyof typeof outputs = 'content.design'
  const dispatch = vi.spyOn(capabilities, 'runConfiguredProductionTextV1').mockImplementation(async input => {
    expect(input.requirementKey).toBe(authority.requirementKey)
    expect(input.expectedCapabilityHash).toBe(bindingHash)
    expect(input.messages).toEqual(productProductionModelMessagesV1({ instructionLocale: 'en', system: productProductionTaskSystemV1(current, { ...brief, instructionLocale: 'en' }), contextText: original }))
    expect(input.messages[0].content).not.toMatch(/\p{Script=Han}/u)
    expect(input.messages[1].content).toContain(original)
    return { output: JSON.stringify(outputs[current]), bindingReceipt: { schema: 'storyforge.provider-binding-receipt', version: 1,
      requirementKey: authority.requirementKey, adapterId: 'configured-text.v1', adapterVersion: 1, provider: 'fixture', model: 'fixture', endpointOrigin: 'https://fixture.invalid', executionLocation: 'browser-direct', credentialSource: 'existing-ai-config', credentialPresent: true, capabilityHash: bindingHash, boundAt: 1, receiptHash: 'b'.repeat(64) } }
  })
  brief.instructionLocale = 'fr'
  for (current of ['content.design', 'content.narrative', 'content.product-module', 'media.requirements'] as const) {
    const task = plan.tasks.find(row => row.taskKey === current)!
    const result = await executor({ scope: owned.scope, productionId, buildId: 1, buildNumber: 1,
      controlEpoch: 0, planHash, task, attempt: 1, idempotencyKey: 'c'.repeat(64), contextText: original,
      inputArtifacts: [], capabilityBindings: [{ requirementKey: authority.requirementKey, adapterId: 'configured-text.v1', bindingHash }], authorResolution: null, signal: new AbortController().signal })
    expect(result.usage.modelCalls).toBe(1)
    expect(result.artifacts[0].payload).toMatchObject({ schema: outputs[current].schema })
  }
  expect(dispatch).toHaveBeenCalledTimes(4)
  // Resource-column checks only: no additional executor/provider calls.
  for (const locale of ['en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    for (const task of ['content.design', 'content.narrative', 'content.product-module', 'media.requirements']) {
      expect(productProductionTaskSystemV1(task, { ...brief, instructionLocale: locale })).not.toMatch(/\p{Script=Han}/u)
    }
    expect(productProductionTaskSystemV1('content.narrative', { ...brief, instructionLocale: locale })).toContain('{0,199}')
  }
  const { instructionLocale: ignored, ...oldBrief } = brief
  expect(ignored).toBe('fr')
  const retiredLanguageRule = productProductionText('zh-CN', 'executor445')
  const expectedCommon = legacy.common.replace('{p0}', 'content.design').replace(retiredLanguageRule, '')
  expect(productProductionTaskSystemV1('content.design', oldBrief)).not.toContain(retiredLanguageRule)
  const expectedPrefix = legacy.designPrefix.replace('{p0}', expectedCommon).replace('{p1}', '')
  const expectedTail = legacy.designTail.replace('{p0}', JSON.stringify([...brief.source.startingPoint.sourceRefs, `world:${release.contentHash}`])).replace('{p1}', String(brief.scale.targetPlayMinutes)).replace('{p2}', String(brief.scale.targetEndingCount))
  expect(productProductionTaskSystemV1('content.design', oldBrief)).toBe(expectedPrefix + legacy.designShape + expectedTail)
  for (const vision of [false, true]) {
    const wrapper = vision ? legacy.visionWrapper : legacy.textWrapper
    expect(productProductionModelMessagesV1({ system: 'Original system', contextText: original }, vision)[1].content).toBe(wrapper.replace('{p0}', original))
  }
})

it('never rewrites valid English prose through the legacy Chinese word-replacement rule', () => {
  const payload = { schema: 'original.schema', text: 'Nobody uses mana for this objective.', machineKey: 'objective.test' }
  const artifactKey = 'content.narrative'
  const native = repairKnownTextAdventureLanguageLeaksV1({ artifactKey, payload, locale: 'en' })
  expect(native.payload).toEqual(payload)
  expect(native.repairedFields).toEqual([])
  expect(findTextAdventurePlayerVisibleLanguageIssuesV1([{ artifactKey, payload }], 'en')).toEqual([])
  const old = repairKnownTextAdventureLanguageLeaksV1({ artifactKey, payload })
  expect(old.payload).toBe(payload)
  expect(old.repairedFields).toEqual([])
  expect(findTextAdventurePlayerVisibleLanguageIssuesV1([{ artifactKey, payload }])).toEqual([])
  expect(payload.text).toBe('Nobody uses mana for this objective.')
})
