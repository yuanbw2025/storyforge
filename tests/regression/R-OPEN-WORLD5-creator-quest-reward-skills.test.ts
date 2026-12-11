import { afterAll, beforeAll, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { findTextOpenWorldQuestRewardSkillCyclesV1 } from '../../src/lib/open-world/objective-fulfillment-production'
import { executeTextOpenWorldProductionModelProtocolV1 } from '../../src/lib/open-world/production-model-protocol'
import {
  createTextOpenWorldQuestFinalizeExecutorV1,
  projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1,
  readTextOpenWorldQuestFinalizeInputContextV1,
  rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1,
  type TextOpenWorldQuestFinalizeArtifactsV1,
  type TextOpenWorldQuestFinalizeInputContextV1,
} from '../../src/lib/open-world/quest-finalize-production'
import { readAcceptedBuildArtifacts } from '../../src/lib/product-production/artifact-store'
import { hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import type { ProductProductionPlanV3 } from '../../src/lib/types'
import { seedSfqa105GovernedBuild } from '../helpers/sfqa105-creator-source-refs'

const cycle = { questKey: 'quest.mainline.002', objectiveKey: 'quest.mainline.002.stage.001.objective.001',
  skillKeys: ['skill.requirement.001'] }
const diagnostic = /技能只能在领取本任务奖励后获得.*quest\.mainline\.002\.stage\.001\.objective\.001/
let target: Awaited<ReturnType<typeof seedSfqa105GovernedBuild>>
let artifacts: TextOpenWorldQuestFinalizeArtifactsV1
let contextText: string
let context: TextOpenWorldQuestFinalizeInputContextV1

beforeAll(async () => {
  await db.delete()
  await db.open()
  target = await seedSfqa105GovernedBuild({ includeComparisonHashes: false })
  const rows = await readAcceptedBuildArtifacts(target)
  const artifact = <T>(key: string): T => JSON.parse(rows.find(row => row.artifactKey === key)!.payloadJson)
  artifacts = { questDesignDocuments: artifact('text-open-world.quest-design-documents'),
    directorDecks: artifact('text-open-world.director-decks') }
  contextText = await readTextOpenWorldQuestFinalizeInputContextV1({ projectId: target.scope.projectId, scope: target.scope,
    productProductionId: target.productionId, productBuildId: target.buildId })
  context = JSON.parse(contextText)
}, 75_000)

afterAll(() => db.close())

it('拒绝将实际捕获的任务奖励循环重新签收，原始模型用量和历史产物可回读', async () => {
  const before = await readAcceptedBuildArtifacts(target)
  const draft = await projectTextOpenWorldQuestFinalizeAuthorEditableDraftV1({ artifacts, context })
  expect(findTextOpenWorldQuestRewardSkillCyclesV1(artifacts.questDesignDocuments, context.progressionCatalogs)).toContainEqual(cycle)
  await expect(rebuildTextOpenWorldQuestFinalizeFromAuthorEditableDraftV1({ baseArtifacts: artifacts, context, draft }))
    .rejects.toThrow(diagnostic)

  const build = (await db.productBuilds.get(target.buildId))!
  const task = (JSON.parse(build.planJson) as ProductProductionPlanV3).tasks.find(row => row.taskKey === 'p8f.quest-finalize')!
  const requirementKey = task.capabilityRequirementKeys[0]!
  const identity = { requirementKey, adapterId: 'configured-text.v1' as const, adapterVersion: 1 as const,
    provider: 'test', model: 'test-model', endpointOrigin: 'https://example.invalid',
    executionConfigHash: await hashProductProductionValueV2('quest-reward-cycle-isolated-settings'),
    executionLocation: 'browser-direct' as const, credentialSource: 'existing-ai-config' as const, credentialPresent: true as const }
  const capabilityHash = await hashProductProductionValueV2(identity)
  const receipt = { schema: 'storyforge.provider-binding-receipt' as const, version: 1 as const,
    ...identity, capabilityHash, boundAt: build.createdAt }
  const bindingReceipt = { ...receipt, receiptHash: await hashProductProductionValueV2(receipt) }
  const output = JSON.stringify(draft)
  const retained: string[] = []
  const usage = { inputTokens: 49000, outputTokens: 6000 }
  await expect(executeTextOpenWorldProductionModelProtocolV1({
    factory: createTextOpenWorldQuestFinalizeExecutorV1,
    modelTransport: async () => ({ output, bindingReceipt, usage }),
    execution: { scope: target.scope, productionId: target.productionId, buildId: target.buildId,
      buildNumber: build.buildNumber, controlEpoch: build.controlEpoch, planHash: build.planHash, task, attempt: 1,
      idempotencyKey: await hashProductProductionValueV2('quest-reward-cycle-test'), contextText,
      inputArtifacts: before, capabilityBindings: [{ requirementKey, bindingHash: capabilityHash, adapterId: identity.adapterId }],
      authorResolution: null, signal: new AbortController().signal,
      onModelOutput: async raw => { retained.push(raw) } },
  })).rejects.toMatchObject({ name: 'ProductProductionDraftRejectedErrorV1', message: expect.stringMatching(diagnostic),
    usage: expect.objectContaining({ modelCalls: 1, ...usage }) })
  expect(retained).toEqual([output])
  expect(await readAcceptedBuildArtifacts(target)).toEqual(before)
}, 75_000)

it('已经可习得的技能和其他可行路径不触发本任务奖励循环', () => {
  const source = artifacts.questDesignDocuments
  const withIndependentLearning = structuredClone(source)
  withIndependentLearning.effects.push({ key: 'effect.teach.independent', operation: 'learn-skill',
    payload: { skillKey: cycle.skillKeys[0]!, ifUnknown: true } })
  withIndependentLearning.actions.find(row => row.key === 'action.claim.quest.mainline.001')!.successEffectKeys
    .push('effect.teach.independent')
  expect(findTextOpenWorldQuestRewardSkillCyclesV1(withIndependentLearning, context.progressionCatalogs)).not.toContainEqual(cycle)

  const withAlternative = structuredClone(source)
  const condition = withAlternative.conditions.find(row => row.key === `condition.fulfillment.${cycle.objectiveKey}.operations`)!
  condition.expression = { op: 'any', conditions: [condition.expression, { op: 'world-flag', flagKey: 'flag.learned-in-scene', value: true }] }
  expect(findTextOpenWorldQuestRewardSkillCyclesV1(withAlternative, context.progressionCatalogs)).not.toContainEqual(cycle)
})
