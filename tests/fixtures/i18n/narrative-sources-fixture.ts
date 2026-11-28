import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { ensureLocalNarrativeIndexV1 } from '../../../src/lib/retrieval/retrieval'
import { seedFactsDossierFixture } from './facts-dossier-fixture'
import type { ForeshadowType, ForeshadowStatus } from '../../../src/lib/types/foreshadow'

export const NARRATIVE_SOURCE_KEYS = ['retrievedPassages', 'characterPassages', 'storyTimeline', 'storyTimelineTarget', 'characterRelations', 'storyArcs', 'storylineProgress', 'foreshadows'] as const
export async function seedNarrativeSourcesFixture(mode: 'full' | 'caps' | 'empty' = 'full') {
  const f = await seedFactsDossierFixture(mode === 'empty' ? 'empty' : 'full'), scope = f.scope, now = Date.now()
  const node = (title: string, summary: string, order: number) => db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, parentId: f.volumes[2], type: 'chapter', title, summary, order, createdAt: now, updatedAt: now }, { owner: 'work' }))
  await db.outlineNodes.update(f.current.outlineNodeId, { order: 2, summary: mode === 'empty' ? '' : 'Alice meets Béatrice' })
  await db.outlineNodes.update(f.nextOutlineId, { order: 3 })
  const fallbackOutlineId = await node('Original fallback chapter', mode === 'caps' ? 'Alice original plan '.repeat(120) : 'Original fallback plan', 0)
  const fallbackChapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId: fallbackOutlineId, title: 'Original fallback chapter', content: '<p>Alice keeps the original key. '+ 'Original body 😀 '.repeat(25)+'</p>', wordCount: 1, status: 'draft', order: 999, notes: '', createdAt: now, updatedAt: now }, { owner: 'work' }))
  const opaqueOutlineId = await node('', '', 1)
  const opaqueChapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId: opaqueOutlineId, title: '', content: '<p>Alice observes an original event.</p>', wordCount: 1, status: 'draft', order: 888, notes: '', createdAt: now, updatedAt: now }, { owner: 'work' }))
  const futureChapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId: f.nextOutlineId, title: 'Future original', content: '<p>Alice FUTURE_BODY_SECRET.</p>', wordCount: 1, status: 'draft', order: -1, notes: '', createdAt: now, updatedAt: now }, { owner: 'work' }))
  let targetEventId: number | undefined
  const arcIds: number[] = [], foreshadowIds: number[] = []
  if (mode !== 'empty') {
    const addActor = (name: string, extra = {}) => db.characters.add(stampNewRecord(scope, 'characters', { projectId: scope.projectId, name, role: 'supporting', roleWeight: 'secondary', moralAxis: 'neutral', orderAxis: 'neutral', shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '[]', arc: '', homeWorldGroupId: null, createdAt: now, updatedAt: now, ...extra }, { owner: 'world' }))
    const aliceId = await addActor('Alice'), beatriceId = await addActor('Béatrice')
    const otherGroupId = await db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, name: 'Other world', description: '', type: 'parallel', order: 9, createdAt: now, updatedAt: now }, { owner: 'world' }))
    const otherId = await addActor('Other actor', { homeWorldGroupId: otherGroupId }), crossId = await addActor('Cross actor', { homeWorldGroupId: otherGroupId, isCrossWorld: true })
    for (const [toCharacterId, label, description] of [[beatriceId, 'Original bond', 'Original {relation} 😀'], [otherId, 'EXCLUDED_OTHER_WORLD_RELATION', ''], [crossId, 'Original cross-world bond', ''], [999999, 'Original missing actor bond', '']] as const) await db.characterRelations.add(stampNewRecord(scope, 'characterRelations', { projectId: scope.projectId, fromCharacterId: aliceId, toCharacterId, relationType: 'ally', label, description, isBidirectional: false, createdAt: now, updatedAt: now }, { owner: 'world' }))
    targetEventId = await db.storyTimelineEvents.add(stampNewRecord(scope, 'storyTimelineEvents', { projectId: scope.projectId, title: 'Original target event 😀', storyTime: 'Original dawn', description: 'Original {event}', importance: 0, chapterId: f.older.chapterId, chapterTitle: '', order: 2, createdAt: now }, { owner: 'work' }))
    await db.storyTimelineEvents.add(stampNewRecord(scope, 'storyTimelineEvents', { projectId: scope.projectId, title: 'Original no-reference event', storyTime: '', importance: 1, order: 3, createdAt: now }, { owner: 'work' }))
    const statuses = ['dormant', 'active', 'climax', 'resolved', 'abandoned'] as const
    for (const [index, status] of statuses.entries()) {
      const arcId = await db.storyArcs.add(stampNewRecord(scope, 'storyArcs', { projectId: scope.projectId, name: `Original arc ${index}`, type: index % 2 ? 'sub' : 'main', description: index ? '' : 'Original arc description', stages: JSON.stringify([{ id: `stage-${index}`, title: 'Original stage 😀', description: 'Original stage description', keyEvents: ['Original event A', 'Original event B'], turningPoint: 'Original turn', startVolume: 1, endVolume: 2, extension: 'Original extension' }, { id: `second-${index}`, title: 'Original second stage', description: '', keyEvents: [], startVolume: 3 }]), createdAt: now, updatedAt: now }, { owner: 'work' }))
      arcIds.push(arcId)
      await db.storylineProgress.add(stampNewRecord(scope, 'storylineProgress', { projectId: scope.projectId, arcId, currentStageId: index ? null : `stage-${index}`, status, progressNote: `Original progress ${index}`, lastActiveChapterId: f.older.chapterId, lastActiveChapterTitle: index ? '' : 'Earlier original', involvedEntities: JSON.stringify(index ? [] : ['Alice', 'Original key']), evidenceQuote: 'Earlier original action.', createdAt: now, updatedAt: now }, { owner: 'work' }))
    }
    for (const [chapterId, chapterTitle, note] of [[f.older.chapterId, 'Earlier original', 'Original crossing'], [futureChapterId, 'Future original', 'FUTURE_PROGRESS_SECRET']] as const) await db.storylineCrossings.add(stampNewRecord(scope, 'storylineCrossings', { projectId: scope.projectId, arcIdA: arcIds[0], arcIdB: arcIds[1], chapterId, chapterTitle, note, evidenceQuote: 'Original quote', createdAt: now, updatedAt: now }, { owner: 'work' }))
    const types: ForeshadowType[] = ['chekhov', 'prophecy', 'symbol', 'character', 'dialogue', 'environment', 'timeline', 'red-herring', 'parallel', 'callback']
    for (const [index, type] of types.entries()) {
      const status: ForeshadowStatus = index === 9 ? 'resolved' : index % 3 === 0 ? 'planned' : index % 3 === 1 ? 'planted' : 'echoed'
      foreshadowIds.push(await db.foreshadows.add(stampNewRecord(scope, 'foreshadows', { projectId: scope.projectId, name: `Original clue ${index}`, type, status, description: 'Original clue description', notes: index ? '' : 'Original {note} 😀', importance: index, plantChapterId: [0,5].includes(index) ? f.current.chapterId : f.older.chapterId, echoChapterIds: JSON.stringify([0,8].includes(index) ? [f.current.chapterId] : []), resolveChapterId: index === 0 ? f.current.chapterId : null, expectedResolveChapterId: index === 1 ? f.older.chapterId : index === 3 ? 999999 : index === 7 ? f.current.chapterId : futureChapterId, createdAt: now, updatedAt: now }, { owner: 'work' })))
    }
    if (mode === 'caps') {
      for (let i = 0; i < 170; i++) await db.characterRelations.add(stampNewRecord(scope, 'characterRelations', { projectId: scope.projectId, fromCharacterId: aliceId, toCharacterId: beatriceId, relationType: 'ally', label: `Original cap bond ${i}`, description: '', isBidirectional: false, createdAt: now, updatedAt: now }, { owner: 'world' }))
      for (let i = 0; i < 125; i++) await db.storyTimelineEvents.add(stampNewRecord(scope, 'storyTimelineEvents', { projectId: scope.projectId, title: `Original cap event ${i}`, storyTime: '', importance: 1, order: i+4, createdAt: now }, { owner: 'work' }))
      for (let i = 0; i < 45; i++) await db.storylineCrossings.add(stampNewRecord(scope, 'storylineCrossings', { projectId: scope.projectId, arcIdA: arcIds[0], arcIdB: arcIds[1], chapterId: f.older.chapterId, note: `Original cap crossing ${i}`, evidenceQuote: 'Original quote', createdAt: now, updatedAt: now }, { owner: 'work' }))
      for (let i = 0; i < 40; i++) await db.foreshadows.add(stampNewRecord(scope, 'foreshadows', { projectId: scope.projectId, name: `Original cap clue ${i}`, type: 'symbol', status: 'planned', description: '', notes: '', plantChapterId: f.current.chapterId, echoChapterIds: '[]', resolveChapterId: null, createdAt: now, updatedAt: now }, { owner: 'work' }))
    }
  }
  await ensureLocalNarrativeIndexV1({ projectId: scope.projectId, scope })
  const opaque = (await db.narrativeSummaryNodes.where('projectId').equals(scope.projectId).toArray()).find(row => row.level === 'chapter' && row.sourceChapterId === opaqueChapterId)!
  await db.narrativeSummaryNodes.update(opaque.id!, { summary: 'Original stored derived memory {summary}' })
  await ensureLocalNarrativeIndexV1({ projectId: scope.projectId, scope })
  return { ...f, mode, fallbackOutlineId, fallbackChapterId, opaqueOutlineId, opaqueChapterId, futureChapterId, targetEventId, arcIds, foreshadowIds }
}
