import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { useCultivationStore } from '../../../src/stores/cultivation'
import { useAIConfigStore } from '../../../src/stores/ai-config'
import { seedCurrentWorkspace } from '../../helpers/current-workspace'
import { seedModelAllocationFixtureV1 } from '../../helpers/model-capacity-fixture'
import type { AIConfig, PowerSystem, Worldview } from '../../../src/lib/types'
import type { PowerAuthoringRequestV1 } from '../../../src/lib/agent/power-authoring-copilot'

export async function seedPowerLanguageFixture() {
  const f = await seedCurrentWorkspace('Original power workspace'), now = Date.now()
  const config: AIConfig = { provider: 'custom', model: 'power-language-synthetic', baseUrl: 'https://power-language.invalid/v1', apiKey: 'synthetic-only', temperature: 0, maxTokens: 4000 }
  const modelCapacity = await seedModelAllocationFixtureV1(config, 32768)
  useAIConfigStore.setState({ config: { ...config, modelCapacity }, taskRoutes: {}, presets: [] })
  const worldviewId = await db.worldviews.add(stampNewRecord<Worldview>(f.scope, 'worldviews', {
    projectId: f.scope.projectId, ragDocumentId: 'res:v1:worldview:00000082-0000-4000-8000-000000000001',
    worldGroupId: null, powerHierarchy: 'Power requires a measurable personal cost.', createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  const powerId = await db.powerSystems.add(stampNewRecord<PowerSystem>(f.scope, 'powerSystems', {
    projectId: f.scope.projectId, ragDocumentId: 'res:v1:power-system:00000082-0000-4000-8000-000000000001',
    worldGroupId: null, name: 'Tidal force', description: 'A world mechanism', rules: 'Each use consumes stamina.', levels: 'Old independent explanation', createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  const stages = JSON.stringify([{ id: 'root', name: 'Root', parentStageIds: [], features: 'Original ability', authorExtra: { exact: 125 } },
    { id: 'left', name: 'Left', parentStageIds: ['root'] }, { id: 'right', name: 'Right', parentStageIds: ['root'] }, { id: 'join', name: 'Join', parentStageIds: ['left', 'right'] }])
  const id = await useCultivationStore.getState().addSystem({ projectId: f.scope.projectId, name: 'Original path', description: 'Original principle', stages }, f.scope)
  await db.table<Record<string, unknown>, number>('cultivationSystems').update(id, { ragDocumentId: 'res:v1:cultivation-system:00000082-0000-4000-8000-000000000001' })
  const request: PowerAuthoringRequestV1 = { target: { table: 'cultivationSystems', recordId: id, field: 'stages', stageId: 'root', stageField: 'features' }, allocatedStageIds: [] }
  return { ...f, id, worldviewId, powerId, stages, request }
}
