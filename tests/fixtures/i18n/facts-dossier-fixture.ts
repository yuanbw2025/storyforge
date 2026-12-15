import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { hashChapterText } from '../../../src/lib/ai/chapter-memory/text-normalization'
import { seedPlanningContinuityFixture } from './planning-continuity-fixture'
import { PROJECT_TABLES } from '../../../src/lib/registry/project-tables'
import { FACT_PREDICATE_REGISTRY } from '../../../src/lib/registry/fact-predicate-registry'
import type { TemporalFact } from '../../../src/lib/types/temporal-fact'

// Snapshot 9ac93263f assigned slot 50 to the first resource-bearing table.
// A new global receipt ahead of that table must not renumber the synthetic UIDs.
const firstResource = PROJECT_TABLES.findIndex(spec => spec.resourceIdentity)
export function frozenResourceSlot(index: number) {
  return String(index - firstResource + 50).padStart(8, '0')
}

/** Deterministic synthetic portable identities keep old dossier hashes usable.
 * Direct fixture rows exercise display/read boundaries, not adoption approval. */
export async function seedFactsDossierFixture(mode: 'full' | 'capped' | 'empty' = 'full') {
  const f = await seedPlanningContinuityFixture('default'), scope = f.scope, now = Date.now()
  await db.projects.update(scope.projectId, { workspaceUid: 'WS-00000000-0000-4000-8000-000000000001' })
  await db.worlds.update(scope.worldId, { code: 'S-I18N28-FIX001' })
  await db.works.update(scope.workId, { code: 'WORK-00000000-0000-4000-8000-000000000001' })
  const fact = (value: string, over: Partial<TemporalFact> = {}) => db.temporalFacts.add(stampNewRecord(scope, 'temporalFacts', { projectId: scope.projectId, worldGroupId: null, subjectName: 'Alice', predicate: 'location', factKind: 'state', value, sourceType: 'chapter', sourceChapterId: f.older.chapterId, validFromChapterId: f.older.chapterId, status: 'confirmed', locked: false, createdAt: now, updatedAt: now, ...over }, { owner: 'work' }))
  const factIds = []
  if (mode !== 'empty') {
    for (const spec of FACT_PREDICATE_REGISTRY) factIds.push(await fact(`Original ${spec.key} value`, { predicate: spec.key, factKind: spec.factKind }))
    factIds.push(await fact('Original alternate value'))
    await fact('Original opaque value', { predicate: 'opaque-predicate' })
    await fact('EXCLUDED_CANDIDATE', { status: 'candidate' })
    await fact('Original stale value', { status: 'stale' })
    await fact('EXCLUDED_OLD_VALUE', { status: 'superseded', validToChapterId: f.current.chapterId })
    await fact('EXCLUDED_UNKNOWN_RANGE', { validFromChapterId: 999999 })
    const otherWorldId = await db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, name: 'Other original world', description: '', type: 'parallel', order: 1, createdAt: now, updatedAt: now }, { owner: 'world' }))
    await fact('EXCLUDED_OTHER_WORLD', { worldGroupId: otherWorldId })
    const futureChapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId: f.nextOutlineId, title: 'Future original', content: '<p>Future original body.</p>', wordCount: 1, status: 'draft', order: -100, notes: '', createdAt: now, updatedAt: now }, { owner: 'work' }))
    await fact('EXCLUDED_FUTURE', { validFromChapterId: futureChapterId, sourceChapterId: futureChapterId })
    for (const [index, action] of (['learn', 'mislearn', 'forget', 'correct'] as const).entries()) await db.knowledgeLedger.add(stampNewRecord(scope, 'knowledgeLedger', { projectId: scope.projectId, worldGroupId: null, characterId: 10, characterName: 'Alice', knowledgeKey: `original-key-${index}`, statement: `Original statement ${index}`, action, belief: action === 'mislearn' ? 'Original {belief} 😀' : '', sourceType: 'chapter', sourceChapterId: f.older.chapterId, status: 'confirmed', createdAt: now, updatedAt: now }, { owner: 'work' }))
    await db.knowledgeLedger.add(stampNewRecord(scope, 'knowledgeLedger', { projectId: scope.projectId, worldGroupId: null, characterId: 10, characterName: 'Alice', knowledgeKey: 'original-stale', statement: 'Original stale statement', action: 'learn', sourceType: 'chapter', sourceChapterId: f.older.chapterId, status: 'source-missing', createdAt: now, updatedAt: now }, { owner: 'work' }))
    for (const category of ['character', 'location', 'item', 'faction', 'event'] as const) await db.stateCards.add(stampNewRecord(scope, 'stateCards', { projectId: scope.projectId, category, entityName: 'Original entity', fields: JSON.stringify([{ key: 'original-field', value: 'Original {value} 😀' }]), lastChapterId: f.older.chapterId, createdAt: now, updatedAt: now }, { owner: 'work' }))
    for (const action of ['gain', 'consume'] as const) await db.itemLedger.add(stampNewRecord(scope, 'itemLedger', { projectId: scope.projectId, itemName: 'Original key', heldByName: 'Alice', action, quantity: action === 'gain' ? 2 : 1, chapterId: f.older.chapterId, chapterTitle: 'Earlier original', createdAt: now }, { owner: 'work' }))
    for (const [index, storyTime] of ['Original hour', ''].entries()) await db.storyTimelineEvents.add(stampNewRecord(scope, 'storyTimelineEvents', { projectId: scope.projectId, title: `Original event ${index}`, storyTime, importance: 2, chapterId: f.older.chapterId, chapterTitle: 'Earlier original', order: index, createdAt: now }, { owner: 'work' }))
    for (let index = 0; index < (mode === 'capped' ? 15 : 1); index++) await db.retrievalChunks.add(stampNewRecord(scope, 'retrievalChunks', { projectId: scope.projectId, worldGroupId: null, sourceChapterId: f.older.chapterId, chunkIndex: index, text: `Original evidence ${index} `+'text '.repeat(mode === 'capped' ? 100 : 1), keywords: ['Original'], sourceTextHash: await hashChapterText(f.older.content), createdAt: now }, { owner: 'work' }))
  }
  // Only these newly created synthetic records: stable, valid portable UIDs
  // let two implementations read identical physical data and source hashes.
  for (const [index, spec] of PROJECT_TABLES.entries()) {
    if (!spec.resourceIdentity || !['project', 'transient'].includes(spec.owner)) continue
    for (const row of await spec.table.where('projectId').equals(scope.projectId).toArray()) {
      const uid = `res:v1:${spec.resourceIdentity.resourceKind}:${frozenResourceSlot(index)}-0000-4000-8000-${String(row.id).padStart(12, '0')}`
      await spec.table.update(row.id, { [spec.resourceIdentity.field]: uid })
    }
  }
  return { ...f, mode, factIds, fact }
}
