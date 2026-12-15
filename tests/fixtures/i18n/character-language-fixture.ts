import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { seedCurrentWorkspace } from '../../helpers/current-workspace'
import type { Character, Chapter, OutlineNode, StoryArc, Worldview } from '../../../src/lib/types'

export async function seedCharacterLanguageFixture() {
  const f = await seedCurrentWorkspace('Original character workspace')
  const now = Date.now(), projectId = f.scope.projectId
  await db.worldviews.add(stampNewRecord<Worldview>(f.scope, 'worldviews', {
    projectId, worldGroupId: null, worldOrigin: 'The gate opens on an eclipse. Its keeper may not leave.', createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  const characterId = await db.characters.add(stampNewRecord<Character>(f.scope, 'characters', {
    projectId, homeWorldGroupId: null, isCrossWorld: false, name: 'Keeper', roleWeight: 'npc', moralAxis: 'good', orderAxis: 'lawful',
    shortDescription: 'An original gate keeper', appearance: 'A salt-covered cloak', personality: '', background: 'Survived the old flood',
    motivation: 'Protect the harbour', abilities: 'Hears signals in the tide', relationships: '', arc: '', goals: '', narrativeStatus: 'active',
    createdAt: now, updatedAt: now,
  }, { owner: 'world' })) as number
  const outlineNodeId = await db.outlineNodes.add(stampNewRecord<OutlineNode>(f.scope, 'outlineNodes', {
    projectId, worldGroupId: null, parentId: null, type: 'chapter', title: 'The gate falls silent', summary: 'Keeper is injured while closing the gate', order: 0, createdAt: now, updatedAt: now,
  }, { owner: 'work' })) as number
  const chapterId = await db.chapters.add(stampNewRecord<Chapter>(f.scope, 'chapters', {
    projectId, outlineNodeId, title: 'The gate falls silent', content: '<p>Keeper closes the gate, then falls unconscious.</p>', wordCount: 9, status: 'final', order: 0, notes: '', createdAt: now, updatedAt: now,
  }, { owner: 'work' })) as number
  const storyArcId = await db.storyArcs.add(stampNewRecord<StoryArc>(f.scope, 'storyArcs', {
    projectId, worldGroupId: null, name: 'Protect the gate', type: 'main', description: 'Keeper protects the harbour', stages: '[]', status: 'active', origin: 'manual', createdAt: now, updatedAt: now,
  }, { owner: 'work' })) as number
  return { ...f, characterId, chapterId, storyArcId }
}
export async function characterTestDatabase() {
  const rows: Record<string, unknown[]> = {}
  for (const table of db.tables) { const data = await table.toArray(); if (data.length) rows[table.name] = data }
  return rows
}
export async function restoreCharacterTestDatabase(rows: Record<string, unknown[]>) {
  await db.delete(); await db.open()
  for (const [name, data] of Object.entries(rows)) await db.table(name).bulkPut(structuredClone(data))
}
