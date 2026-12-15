import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { PROJECT_TABLES } from '../../../src/lib/registry/project-tables'
import { frozenResourceSlot, seedFactsDossierFixture } from './facts-dossier-fixture'

/** Synthetic current-schema records: exercises display/source/read boundaries,
 * never author adoption or model quality. All authored prose is controlled Latin. */
export async function seedCanonAggregateFixture(mode: 'full' | 'empty' | 'stale' | 'disabled' | 'capped' = 'full') {
  const f = await seedFactsDossierFixture(mode === 'capped' ? 'capped' : mode === 'empty' ? 'empty' : 'full'), scope = f.scope, now = Date.now()
  await db.projects.update(scope.projectId, { enableMultiWorld: true })
  const fromGroupId = await db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, name: mode === 'empty' ? '' : 'Original origin', description: 'Original origin description', type: 'primary', order: 10, entryCondition: 'Original arrival', exitCondition: '', powerRestriction: 'Original limit', takeawayRules: '', createdAt: now, updatedAt: now }, { owner: 'world' }))
  const toGroupId = await db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, name: 'Original destination', description: '', type: 'parallel', order: 11, entryCondition: '', exitCondition: 'Original departure', powerRestriction: '', takeawayRules: 'Original cargo', createdAt: now, updatedAt: now }, { owner: 'world' }))
  const linkId = await db.worldGroupLinks.add(stampNewRecord(scope, 'worldGroupLinks', { projectId: scope.projectId, fromGroupId, toGroupId, linkType: 'portal', name: '', description: mode === 'empty' ? '' : 'Original crossing {rule} 😀', bidirectional: mode !== 'empty', createdAt: now, updatedAt: now }, { owner: 'world' }))
  const arcId = await db.storyArcs.add(stampNewRecord(scope, 'storyArcs', { projectId: scope.projectId, worldGroupId: null, name: '', type: 'main', description: 'Original arc', stages: JSON.stringify([{ id: 'stage-original', title: 'Original stage', description: 'Original stage description', startVolume: 1, endVolume: 3, keyEvents: ['Original event {event} 😀', 'Original second event'], extension: 'Original extension' }, { id: 'stage-quiet', title: '', description: '', keyEvents: [] }]), createdAt: now, updatedAt: now }, { owner: 'work' }))
  const referenceId = await db.references.add(stampNewRecord(scope, 'references', { projectId: scope.projectId, workId: scope.workId, title: 'Original reference {title} 😀', author: '', type: 'story', note: 'Original note', url: '', analysisSummary: JSON.stringify({ plotStructure: 'Original causal reading', proseStyle: 'Original voice' }), importedData: { worldview: { worldOrigin: 'Original imported extension' }, sourceFilename: 'original-source.txt', importedAt: now }, createdAt: now, updatedAt: now }, { owner: 'work' }))
  if (mode === 'capped') await db.temporalFacts.where('projectId').equals(scope.projectId).modify(row => {
    if (row.status === 'confirmed') row.value = ('Original bounded fact {value} ').repeat(400)
  })
  if (mode === 'stale') await db.chapters.update(f.previous.chapterId, { content: '<p>Changed author action.</p>' })
  if (mode === 'disabled') {
    await db.chapters.update(f.previous.chapterId, { ragPolicy: { fields: { summary: { enabled: false }, continuityHandoff: { enabled: false }, planReconciliation: { enabled: false } } } })
    await db.worldGroups.update(toGroupId, { ragPolicy: { fields: { powerRestriction: { enabled: false } } } })
  }
  // Derive every portable resource identity from the actual lifecycle registry.
  for (const [index, spec] of PROJECT_TABLES.entries()) {
    if (!spec.resourceIdentity || !['project', 'transient'].includes(spec.owner)) continue
    for (const row of await spec.table.where('projectId').equals(scope.projectId).toArray()) {
      await spec.table.update(row.id, { [spec.resourceIdentity.field]: `res:v1:${spec.resourceIdentity.resourceKind}:${frozenResourceSlot(index)}-0000-4000-8000-${String(row.id).padStart(12,'0')}` })
    }
  }
  return { ...f, aggregateMode: mode, fromGroupId, toGroupId, linkId, arcId, referenceId, resourceScope: { ...scope, worldGroupId: null, chapterId: f.current.chapterId } }
}

/** A separate clean owner avoids unrelated deliberate Canon-conflict samples
 * in the dossier fixture. Uses the real channel task, never a widened grant. */
export async function seedCanonChannelFixture() {
  const { seedCurrentWorkspace } = await import('../../helpers/current-workspace')
  const { scope } = await seedCurrentWorkspace('Original channel workspace', { enableMultiWorld: true }), now = Date.now()
  const fromGroupId = await db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, ragDocumentId: 'res:v1:world-group:00000032-0000-4000-8000-000000000001', name: 'Original origin', description: 'Original origin description', type: 'primary', order: 0, entryCondition: 'Original arrival', exitCondition: '', powerRestriction: 'Original limit', takeawayRules: '', createdAt: now, updatedAt: now }, { owner: 'world' }))
  const toGroupId = await db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, ragDocumentId: 'res:v1:world-group:00000032-0000-4000-8000-000000000002', name: 'Original destination', description: '', type: 'parallel', order: 1, entryCondition: '', exitCondition: 'Original departure', powerRestriction: '', takeawayRules: 'Original cargo', createdAt: now, updatedAt: now }, { owner: 'world' }))
  const linkId = await db.worldGroupLinks.add(stampNewRecord(scope, 'worldGroupLinks', { projectId: scope.projectId, ragDocumentId: 'res:v1:world-group-link:00000032-0000-4000-8000-000000000001', fromGroupId, toGroupId, linkType: 'portal', description: 'Original crossing {rule} 😀', bidirectional: true, createdAt: now, updatedAt: now }, { owner: 'world' }))
  return { scope, fromGroupId, toGroupId, linkId, linkKey: 'world-link:res:v1:world-group-link:00000032-0000-4000-8000-000000000001' }
}
