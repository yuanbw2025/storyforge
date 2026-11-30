import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../../helpers/current-workspace'
import { finiteServiceConfigFixtureV1 } from '../../helpers/model-capacity-fixture'
import { useAIConfigStore } from '../../../src/stores/ai-config'
import { usePromptStore } from '../../../src/stores/prompt'
import type { Character, CreativeRules, OutlineNode, Chapter, StoryCore, Worldview } from '../../../src/lib/types'
import type { CharacterDrivenPlan } from '../../../src/lib/types/character-driven-plan'
import type { CharacterRevisionTaskInputV1 } from '../../../src/lib/agent/character-revision-copilot'
import { createSystemFictionElementsV1 } from '../../../src/lib/prose/system-fiction-contract'
export async function seedOutlineRulesLanguageFixture() {
  const f = await seedCurrentWorkspace('Original harbour work'), now = Date.now(), projectId = f.scope.projectId
  const config = await finiteServiceConfigFixtureV1(128_000)
  useAIConfigStore.setState({ config, presets: [], taskRoutes: {} })
  usePromptStore.setState(usePromptStore.getInitialState())
  await db.worldviews.add(stampNewRecord<Worldview>(f.scope, 'worldviews', {
    projectId, worldGroupId: null, worldOrigin: 'The harbour gate opens once at low tide.', createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  await db.storyCores.add(stampNewRecord<StoryCore>(f.scope, 'storyCores', {
    projectId, theme: '', centralConflict: '', plotPattern: '', logline: 'Keeper investigates the failing harbour gate.', mainPlot: 'Protect the harbour without erasing the promise already made.', createdAt: now, updatedAt: now,
  }, { owner: 'work' }))
  const characterId = await db.characters.add(stampNewRecord<Character>(f.scope, 'characters', {
    projectId, homeWorldGroupId: null, isCrossWorld: false, name: 'Keeper', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral',
    shortDescription: 'Original gate keeper', personality: 'Cautious and loyal', background: 'Survived the old flood', appearance: 'A salt-covered cloak',
    motivation: 'Protect the harbour', abilities: 'Hears signals in the tide', relationships: '', arc: '', createdAt: now, updatedAt: now,
  }, { owner: 'world' })) as number
  const planId = await db.characterDrivenPlans.add(stampNewRecord<CharacterDrivenPlan>(f.scope, 'characterDrivenPlans', {
    projectId, name: 'Original return arc', arcs: JSON.stringify([{ characterId, name: 'Keeper', role: 'Gate keeper', initialState: 'Avoids investigating the old flood', targetState: 'Chooses to protect the harbour' }]),
    userHint: 'Keep the original main plot', generatedVolumes: '[]', status: 'draft', version: 1, parentPlanId: null, createdAt: now, updatedAt: now,
  }, { owner: 'work' })) as number
  await db.works.update(f.scope.workId, { activeCharacterDrivenPlanId: planId })
  const rulesId = await db.creativeRules.add(stampNewRecord<CreativeRules>(f.scope, 'creativeRules', {
    projectId, writingStyle: 'Concrete observable action', narrativePOV: 'third-limited', atmosphere: 'Hope under pressure',
    prohibitions: JSON.stringify(['No modern slang']), consistencyRules: JSON.stringify(['The gate opens only at low tide']),
    specialRequirements: 'Release secrets through visible evidence', createdAt: now, updatedAt: now,
  }, { owner: 'work' })) as number
  const volumeId = await db.outlineNodes.add(stampNewRecord<OutlineNode>(f.scope, 'outlineNodes', {
    projectId, worldGroupId: null, parentId: null, type: 'volume', title: 'Original harbour volume', summary: 'The gate fails', order: 0, createdAt: now, updatedAt: now,
  }, { owner: 'work' })) as number
  const nodeIds: number[] = [], chapterIds: number[] = []
  for (const [index, title] of ['The promise', 'An echo', 'The arrival'].entries()) {
    const outlineNodeId = await db.outlineNodes.add(stampNewRecord<OutlineNode>(f.scope, 'outlineNodes', {
      projectId, worldGroupId: null, parentId: volumeId, type: 'chapter', title, summary: 'Original summary ' + index, order: index, createdAt: now, updatedAt: now,
    }, { owner: 'work' })) as number
    nodeIds.push(outlineNodeId)
    chapterIds.push(await db.chapters.add(stampNewRecord<Chapter>(f.scope, 'chapters', {
      projectId, outlineNodeId, title, content: index === 0 ? '<p>Keeper promised to protect the harbour.</p>' : '', wordCount: index === 0 ? 8 : 0,
      status: index === 0 ? 'final' : 'draft', order: index, notes: '', createdAt: now, updatedAt: now,
    }, { owner: 'work' })) as number)
  }
  const revisionRequest: CharacterRevisionTaskInputV1 = { planId, changeType: 'revise-arc', characterId, characterName: 'Keeper',
    changeDescription: 'Make Keeper investigate actively without changing the written promise.', protectedThroughOrdinal: 1, transitionChapterCount: 1, strategy: 'balanced', anchorNodeIds: [nodeIds[2]], extraRequirements: 'Keep the original ending and written prose.' }
  return { ...f, config, characterId, planId, rulesId, nodeIds, chapterIds, volumeId, revisionRequest }
}
export function outlineRulesSyntheticOutput(kind: 'driven' | 'revision' | 'rules', nodeIds: number[] = [], field = 'writingStyle') {
  if (kind === 'driven') return [{ volumeTitle: 'Harbour return', volumeSummary: 'Keeper discovers evidence and chooses to act.', characterArcs: 'Keeper changes from avoiding the past to investigating it.',
    chapters: [{ title: 'The first lead', summary: 'A witness tells Keeper about a new trace at the gate.', keyCharacters: ['Keeper'], arcProgress: 'New testimony prompts Keeper to investigate, advancing the main plot.' }] }]
  if (kind === 'revision') return { changeSummary: 'Keeper investigates actively after the written promise.', scopeSummary: 'Chapter one is protected; chapter two is a transition; chapter three retains its title.',
    affectedWrittenChapters: [], immutableFacts: [], conflicts: [], foreshadowSuggestions: [], mainPlotSuggestion: 'Keep the original main plot.',
    options: ['light', 'balanced', 'deep'].map(intensity => ({ id: intensity, intensity, label: 'Original ' + intensity, summary: 'Adjust future investigation.', risks: ['Check the ending transition'],
      patches: [{ outlineNodeId: nodeIds[1], proposedTitle: 'A witness at the gate', proposedSummary: 'A witness gives Keeper a concrete lead after the promise.', reason: 'A natural transition after the protected chapter.' }] })), warnings: [] }
  return { field, value: field === 'systemFictionElements' ? createSystemFictionElementsV1() : 'Use concrete actions and observable consequences, preserving the original facts.' }
}
export async function snapshotOutlineRulesTestTables() {
  const rows: Record<string, unknown[]> = {}
  for (const table of db.tables) { const data = await table.toArray(); if (data.length) rows[table.name] = data }
  return rows
}
