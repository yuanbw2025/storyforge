import Dexie from 'dexie'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  db,
  StoryForgeDB,
  STORYFORGE_DATABASE_NAME,
  STORYFORGE_SCHEMA_VERSION,
  STORYFORGE_STORES,
  STORYFORGE_STORES_V1,
  STORYFORGE_STORES_V2,
  STORYFORGE_STORES_V3,
  STORYFORGE_STORES_V4,
  STORYFORGE_STORES_V5,
  STORYFORGE_STORES_V6,
  STORYFORGE_STORES_V7,
  STORYFORGE_STORES_V8,
  STORYFORGE_STORES_V9,
  STORYFORGE_STORES_V10,
  STORYFORGE_STORES_V11,
  STORYFORGE_STORES_V16,
  STORYFORGE_STORES_V17,
  STORYFORGE_STORES_V18,
  STORYFORGE_STORES_V19,
  STORYFORGE_STORES_V20,
  STORYFORGE_STORES_V21,
} from '../../src/lib/db/schema'
import {
  SchemaVersionMismatchError,
  assertCurrentSchemaDefinition,
  openCurrentSchema,
  REQUIRED_TABLES,
} from '../../src/lib/db/ensure-schema'

describe('CURRENT-SCHEMA · additive migration to v22', () => {
  it('v11 snapshot is unchanged and v22 adds thirteen empty stores', async () => {
    expect(Object.keys(STORYFORGE_STORES_V11)).toHaveLength(128)
    expect(Object.keys(STORYFORGE_STORES).filter(key => !(key in STORYFORGE_STORES_V11)).sort()).toEqual([
      'ttrpgNarrativeMemories', 'worldNarrativeIndexCaches', 'worldSourceReceipts', 'workCoverDrafts', 'workCoverAssets',
      'workCoverAdoptions', 'workCoverResponseBuffers', 'workspaceDeletionReceipts', 'worldWorkSelectionReceipts', 'extensionScopeActionReceipts', 'codexRunOperationReceipts', 'usageClearReceipts', 'workNoteOperationReceipts',
    ].sort())
    const name = `memory-v11-upgrade-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(11).stores(STORYFORGE_STORES_V11)
    await old.open()
    const work = { projectId: 1, worldId: 1, title: '原稿字节', kind: 'ttrpg' }
    const workId = await old.table('works').add(work)
    const extension = { projectId: 1, worldId: 1, workId, profileId: 1, generation: 1, key: 'original', value: '插件原记录' }
    const extensionId = await old.table('extensionRecords').add(extension)
    old.close()
    const current = new StoryForgeDB(name)
    try {
      await current.open()
      expect(await current.works.get(workId as number)).toEqual({ ...work, id: workId })
      expect(await current.extensionRecords.get(extensionId as number)).toEqual({ ...extension, id: extensionId })
      expect(await current.ttrpgNarrativeMemories.count()).toBe(0)
      expect(await current.worldNarrativeIndexCaches.count()).toBe(0)
      expect(await current.worldSourceReceipts.count()).toBe(0)
      expect(current.verno).toBe(STORYFORGE_SCHEMA_VERSION)
    } finally { current.close(); await current.delete() }
  })
  beforeEach(async () => {
    db.close()
    await db.delete()
  })

  afterEach(() => db.close())

  it('数据库使用独立当前命名空间和 v22 schema', () => {
    expect(STORYFORGE_DATABASE_NAME).toBe('storyforge-core')
    expect(STORYFORGE_SCHEMA_VERSION).toBe(22)
    expect(db.name).toBe(STORYFORGE_DATABASE_NAME)
    expect(db.verno).toBe(STORYFORGE_SCHEMA_VERSION)
  })

  it('v16 upgrades in place with empty local deletion and world selection receipt stores', async () => {
    const name = `workspace-deletion-v16-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(16).stores(STORYFORGE_STORES_V16)
    await old.open()
    const original = { name: '保留的项目', workspaceUid: 'WS-01HZZZZZZZZZZZZZZZZZZZZZZZ', workspacePurpose: 'independent-work', updatedAt: 1 }
    const projectId = await old.table('projects').add(original)
    old.close()
    const upgraded = new StoryForgeDB(name)
    try {
      await upgraded.open()
      expect(upgraded.verno).toBe(STORYFORGE_SCHEMA_VERSION)
      expect(await upgraded.projects.get(projectId)).toEqual({ ...original, id: projectId })
      expect(await upgraded.workspaceDeletionReceipts.count()).toBe(0)
      expect(await upgraded.worldWorkSelectionReceipts.count()).toBe(0)
      expect(Object.keys(STORYFORGE_STORES_V17).filter(key => !(key in STORYFORGE_STORES_V16))).toEqual(['workspaceDeletionReceipts'])
      expect(Object.keys(STORYFORGE_STORES_V18).filter(key => !(key in STORYFORGE_STORES_V17))).toEqual(['worldWorkSelectionReceipts'])
      expect(Object.keys(STORYFORGE_STORES_V19).filter(key => !(key in STORYFORGE_STORES_V18))).toEqual(['extensionScopeActionReceipts'])
      expect(Object.keys(STORYFORGE_STORES_V20).filter(key => !(key in STORYFORGE_STORES_V19))).toEqual(['codexRunOperationReceipts'])
      expect(Object.keys(STORYFORGE_STORES_V21).filter(key => !(key in STORYFORGE_STORES_V20))).toEqual(['usageClearReceipts'])
      expect(Object.keys(STORYFORGE_STORES).filter(key => !(key in STORYFORGE_STORES_V21))).toEqual(['workNoteOperationReceipts'])
    } finally { upgraded.close(); await upgraded.delete() }
  })

  it('v18 retains its existing receipts after adding the local Workshop receipt store', async () => {
    const name = `workshop-receipts-v18-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(18).stores(STORYFORGE_STORES_V18)
    const deletion = { operationId: 'a-local-deletion', expiresAt: 123 }
    const deletionId = await old.table<typeof deletion, number>('workspaceDeletionReceipts').add(deletion)
    const selection = { operationId: 'an-earlier-work-selection', expiresAt: 456 }
    const selectionId = await old.table<typeof selection, number>('worldWorkSelectionReceipts').add(selection)
    old.close()
    const upgraded = new StoryForgeDB(name)
    try {
      expect(await upgraded.workspaceDeletionReceipts.get(deletionId)).toEqual({ ...deletion, id: deletionId })
      expect(await upgraded.worldWorkSelectionReceipts.get(selectionId)).toEqual({ ...selection, id: selectionId })
      expect(await upgraded.extensionScopeActionReceipts.count()).toBe(0)
    } finally { upgraded.close(); await upgraded.delete() }
  })

  it('v19 preserves the local Workshop receipt and adds an empty Codex receipt store', async () => {
    const name = `codex-receipts-v19-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(19).stores(STORYFORGE_STORES_V19)
    const previous = { operationId: 'previous-workshop-operation', expiresAt: 1 }
    const key = await old.table<typeof previous, number>('extensionScopeActionReceipts').add(previous)
    old.close()
    const upgraded = new StoryForgeDB(name)
    try {
      expect(await upgraded.extensionScopeActionReceipts.get(key)).toEqual({ ...previous, id: key })
      expect(await upgraded.codexRunOperationReceipts.count()).toBe(0)
    } finally { upgraded.close(); await upgraded.delete() }
  })

  it('v20 preserves original AI usage and Codex operations when introducing usage clear receipts', async () => {
    const name = `usage-receipts-v20-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(20).stores(STORYFORGE_STORES_V20)
    const usage = { projectId: 3, timestamp: 7, model: 'original-model', inputTokens: 100 }
    const prior = { operationId: 'prior-codex-operation', expiresAt: 1 }
    const usageId = await old.table<typeof usage, number>('aiUsageLog').add(usage)
    await old.table('codexRunOperationReceipts').add(prior)
    old.close()
    const upgraded = new StoryForgeDB(name)
    try {
      expect(await upgraded.aiUsageLog.get(usageId)).toEqual({ ...usage, id: usageId })
      expect(await upgraded.codexRunOperationReceipts.get(prior.operationId)).toEqual(prior)
      expect(await upgraded.usageClearReceipts.count()).toBe(0)
    } finally { upgraded.close(); await upgraded.delete() }
  })

  it('v21 preserves exact chapter notes, sticky notes and existing local receipts', async () => {
    const name = `work-note-receipts-v21-${crypto.randomUUID()}`
    const old = new Dexie(name)
    old.version(21).stores(STORYFORGE_STORES_V21)
    await old.open()
    const chapter = { projectId: 1, workId: 2, content: '<p>原稿</p>', notes: '作者笔记\r\n尾部  ' }
    const chapterId = await old.table<typeof chapter, number>('chapters').add(chapter)
    const note = { projectId: 1, workId: 2, chapterId, color: 'blue', pinned: true, content: '便签🌨️', createdAt: 31, updatedAt: 37 }
    const noteId = await old.table<typeof note, number>('notes').add(note)
    const prior = { operationId: 'original-usage-clear', expiresAt: 39 }
    await old.table('usageClearReceipts').add(prior)
    old.close()
    const upgraded = new StoryForgeDB(name)
    try {
      await upgraded.open()
      expect(await upgraded.chapters.get(chapterId)).toEqual({ ...chapter, id: chapterId })
      expect(await upgraded.notes.get(noteId)).toEqual({ ...note, id: noteId })
      expect(await upgraded.usageClearReceipts.get(prior.operationId)).toEqual(prior)
      expect(await upgraded.workNoteOperationReceipts.count()).toBe(0)
    } finally { upgraded.close(); await upgraded.delete() }
  })

  it('REQUIRED_TABLES、store 定义和 Dexie 表集合精确一致', () => {
    assertCurrentSchemaDefinition()
    const required = [...REQUIRED_TABLES].sort()
    expect(required).toEqual(Object.keys(STORYFORGE_STORES).sort())
    expect(required).toEqual(db.tables.map(table => table.name).sort())
  })

  it.each([STORYFORGE_SCHEMA_VERSION + 1, STORYFORGE_SCHEMA_VERSION])(
    'refuses incompatible v%i without patching missing tables, indexes or the native version',
    async version => {
      const other = new Dexie(db.name)
      const row = { id: 1, title: 'preserve', unknownField: { raw: 'unchanged' } }
      try {
        other.version(version).stores({ works: '++id, title', otherRecords: 'id' })
        await other.open()
        await other.table('works').put(row)
        other.close()
        for (let attempt = 0; attempt < 2; attempt++) {
          await expect(openCurrentSchema()).rejects.toBeInstanceOf(SchemaVersionMismatchError)
          expect(db.isOpen()).toBe(false)
          // Read the installed schema dynamically so the verifier cannot patch it.
          const reader = new Dexie(db.name)
          try {
            await reader.open()
            expect(reader.backendDB().version).toBe(version * 10)
            expect(Array.from(reader.backendDB().objectStoreNames)).toEqual(['otherRecords', 'works'])
            expect(reader.table('works').schema.indexes.map(index => index.name)).toEqual(['title'])
            expect(await reader.table('works').get(1)).toEqual(row)
          } finally { reader.close() }
        }
      } finally { other.close(); db.close(); await Dexie.delete(db.name) }
    },
  )

  it('preserves unrelated storage errors without recommending a different client version', async () => {
    const denied = new DOMException('denied', 'SecurityError')
    const open = vi.spyOn(db, 'open').mockRejectedValueOnce(denied)
    try {
      await expect(openCurrentSchema()).rejects.toBe(denied)
    } finally { open.mockRestore() }
  })

  it('空浏览器存储直接建立当前 schema', async () => {
    const state = await openCurrentSchema()
    expect(state).toEqual({
      version: STORYFORGE_SCHEMA_VERSION,
      tables: [...REQUIRED_TABLES].sort(),
    })
  })

  it('从 v1 原位升级时保留作者数据并新增短篇与共享改编分析表', async () => {
    const databaseName = `storyforge-schema-migration-${Date.now()}-${Math.random()}`
    const oldDb = new Dexie(databaseName)
    oldDb.version(1).stores(STORYFORGE_STORES_V1)
    await oldDb.open()
    const projectId = await oldDb.table('projects').add({
      workspaceUid: 'WS-01HZZZZZZZZZZZZZZZZZZZZZZZ',
      workspacePurpose: 'independent-work',
      name: '迁移保留样例',
      createdAt: 1,
      updatedAt: 1,
    })
    oldDb.close()

    const upgraded = new StoryForgeDB(databaseName)
    try {
      await upgraded.open()
      expect(upgraded.verno).toBe(STORYFORGE_SCHEMA_VERSION)
      expect(await upgraded.projects.get(projectId)).toMatchObject({ name: '迁移保留样例' })
      expect(await upgraded.shortNovelProductions.count()).toBe(0)
      expect(await upgraded.creationReleases.count()).toBe(0)
      expect(await upgraded.adaptationSourceFacts.count()).toBe(0)
      expect(await upgraded.adaptationCausalEdges.count()).toBe(0)
      expect(await upgraded.adaptationDecisions.count()).toBe(0)
      expect(upgraded.tables.map(table => table.name).sort()).toEqual(Object.keys(STORYFORGE_STORES).sort())
    } finally {
      upgraded.close()
      await upgraded.delete()
    }
  })

  it('从 v2 原位升级时保留短篇发布并只新增共享改编分析表', async () => {
    const databaseName = `storyforge-schema-v2-migration-${Date.now()}-${Math.random()}`
    const oldDb = new Dexie(databaseName)
    oldDb.version(2).stores(STORYFORGE_STORES_V2)
    await oldDb.open()
    const projectId = await oldDb.table('projects').add({
      workspaceUid: 'WS-02HZZZZZZZZZZZZZZZZZZZZZZZ',
      workspacePurpose: 'independent-work',
      name: 'v2 短篇保留样例',
      createdAt: 2,
      updatedAt: 2,
    })
    await oldDb.table('creationReleases').add({
      projectId,
      worldId: 1,
      workId: 1,
      productKind: 'short-novel',
      version: 1,
      label: '保留发布',
      parentReleaseId: null,
      sourceRevision: 1,
      manifestJson: '{}',
      contentHash: 'a'.repeat(64),
      createdAt: 2,
    })
    oldDb.close()

    const upgraded = new StoryForgeDB(databaseName)
    try {
      await upgraded.open()
      expect(upgraded.verno).toBe(STORYFORGE_SCHEMA_VERSION)
      expect(await upgraded.projects.get(projectId)).toMatchObject({ name: 'v2 短篇保留样例' })
      expect(await upgraded.creationReleases.count()).toBe(1)
      expect(await upgraded.adaptationSourceFacts.count()).toBe(0)
      expect(await upgraded.adaptationCausalEdges.count()).toBe(0)
      expect(await upgraded.adaptationDecisions.count()).toBe(0)
    } finally {
      upgraded.close()
      await upgraded.delete()
    }
  })

  it('从 v3 原位升级时保留共享改编分析并只新增剧本专业生产表', async () => {
    const databaseName = `storyforge-schema-v3-migration-${Date.now()}-${Math.random()}`
    const oldDb = new Dexie(databaseName)
    oldDb.version(3).stores(STORYFORGE_STORES_V3)
    await oldDb.open()
    const projectId = await oldDb.table('projects').add({
      workspaceUid: 'WS-03HZZZZZZZZZZZZZZZZZZZZZZZ',
      workspacePurpose: 'independent-work',
      name: 'v3 改编分析保留样例',
      createdAt: 3,
      updatedAt: 3,
    })
    await oldDb.table('adaptationSourceFacts').add({
      projectId,
      worldId: 1,
      workId: 1,
      adaptationProjectId: 1,
      manifestVersion: 1,
      stableKey: 'fact_keep',
      kind: 'event',
      statement: '保留的来源事实',
      sourceUnitKeys: ['asu_12345678'],
      authorStatus: 'confirmed',
      createdAt: 3,
      updatedAt: 3,
    })
    oldDb.close()

    const upgraded = new StoryForgeDB(databaseName)
    try {
      await upgraded.open()
      expect(upgraded.verno).toBe(STORYFORGE_SCHEMA_VERSION)
      expect(await upgraded.projects.get(projectId)).toMatchObject({ name: 'v3 改编分析保留样例' })
      expect(await upgraded.adaptationSourceFacts.count()).toBe(1)
      expect(await upgraded.screenplayBeats.count()).toBe(0)
      expect(await upgraded.screenplaySceneCards.count()).toBe(0)
      expect(await upgraded.screenplayReviewIssues.count()).toBe(0)
    } finally {
      upgraded.close()
      await upgraded.delete()
    }
  })

  it('从 v4 原位升级时保留剧本生产数据并新增漫画专业生产与 Release 资产表', async () => {
    const databaseName = `storyforge-schema-v4-migration-${Date.now()}-${Math.random()}`
    const oldDb = new Dexie(databaseName)
    oldDb.version(4).stores(STORYFORGE_STORES_V4)
    await oldDb.open()
    const projectId = await oldDb.table('projects').add({ workspaceUid: 'WS-04HZZZZZZZZZZZZZZZZZZZZZZZ', workspacePurpose: 'independent-work', name: 'v4 剧本保留样例', createdAt: 4, updatedAt: 4 })
    await oldDb.table('screenplayBeats').add({ projectId, workId: 1, adaptationProjectId: 1, manifestVersion: 1, stableKey: 'beat_keep', episodeNumber: 1, sectionKey: 'act1', order: 0, updatedAt: 4 })
    oldDb.close()
    const upgraded = new StoryForgeDB(databaseName)
    try {
      await upgraded.open()
      expect(upgraded.verno).toBe(STORYFORGE_SCHEMA_VERSION)
      expect(await upgraded.screenplayBeats.count()).toBe(1)
      expect(await upgraded.comicScriptBeats.count()).toBe(0)
      expect(await upgraded.comicPagePlans.count()).toBe(0)
      expect(await upgraded.comicReviewIssues.count()).toBe(0)
      expect(await upgraded.creationReleaseAssets.count()).toBe(0)
    } finally {
      upgraded.close()
      await upgraded.delete()
    }
  })

  it('从 v5 原位升级时保留漫画数据并新增漫剧前期生产表', async () => {
    const databaseName = `storyforge-schema-v5-migration-${Date.now()}-${Math.random()}`
    const oldDb = new Dexie(databaseName)
    oldDb.version(5).stores(STORYFORGE_STORES_V5)
    await oldDb.open()
    const projectId = await oldDb.table('projects').add({ workspaceUid: 'WS-05HZZZZZZZZZZZZZZZZZZZZZZZ', workspacePurpose: 'independent-work', name: 'v5 漫画保留样例', createdAt: 5, updatedAt: 5 })
    await oldDb.table('comicScriptBeats').add({ projectId, workId: 1, adaptationProjectId: 1, manifestVersion: 1, stableKey: 'comic_keep', chapterNumber: 1, sectionKey: 'chapter-1', order: 0, updatedAt: 5 })
    oldDb.close()
    const upgraded = new StoryForgeDB(databaseName)
    try {
      await upgraded.open()
      expect(upgraded.verno).toBe(STORYFORGE_SCHEMA_VERSION)
      expect(await upgraded.comicScriptBeats.count()).toBe(1)
      expect(await upgraded.motionDramaProductions.count()).toBe(0)
      expect(await upgraded.motionDramaPromptPacks.count()).toBe(0)
      expect(await upgraded.motionDramaShotReferences.count()).toBe(0)
    } finally {
      upgraded.close()
      await upgraded.delete()
    }
  })
  it('从 v6 升级增加 AVG 与角色聊天产品表，已有作品保持原值',async()=>{
    const name=`storyforge-avg-migration-${Date.now()}`;const old=new Dexie(name)
    old.version(6).stores(STORYFORGE_STORES_V6);await old.open()
    const id=await old.table('works').add({projectId:1,worldId:1,title:'作者原稿',kind:'novel',createdAt:1,updatedAt:1})
    if (typeof id !== 'number') throw new Error('migration fixture requires a numeric Work primary key')
    const original=await old.table('works').get(id);old.close()
    const current=new StoryForgeDB(name)
    try{await current.open();expect(await current.works.get(id)).toEqual(original);expect(await current.avgAuthoringDrafts.count()).toBe(0);expect(await current.avgDraftMedia.count()).toBe(0);expect(Object.keys(STORYFORGE_STORES).filter(k=>!(k in STORYFORGE_STORES_V6)).sort()).toEqual(['aiTownAuthoringDrafts','avgAuthoringDrafts','avgDraftMedia','chatAuthoringDrafts','ttrpgAuthoringDrafts','extensionPackages','extensionProfiles','extensionRecords','extensionContracts','extensionOperations','ttrpgNarrativeMemories','worldNarrativeIndexCaches','worldSourceReceipts', 'workCoverDrafts', 'workCoverAssets', 'workCoverAdoptions', 'workCoverResponseBuffers', 'workspaceDeletionReceipts', 'worldWorkSelectionReceipts', 'extensionScopeActionReceipts', 'codexRunOperationReceipts', 'usageClearReceipts', 'workNoteOperationReceipts'].sort())}finally{current.close();await current.delete()}
  })

})

it('v7 upgrades preserve author data and Brief revisions while allowing repeated content hashes', async () => {
  const name = 'storyforge-test-ttrpg-v8'; const old = new Dexie(name);
  old.version(7).stores(STORYFORGE_STORES_V7); await old.open();
  const original = { projectId: 12, worldId: 34, title: '保留手稿', kind: 'longform' };
  const id = await old.table('works').add(original);
  const brief = { projectId: 12, workId: id, productionId: 99, revision: 1, briefHash: 'same-content', briefJson: '{"keep":true}', authorizedAt: 123 };
  const briefId = await old.table('productProductionBriefs').add(brief); old.close();
  const current = new StoryForgeDB(name);
  try {
    await current.open();
    expect(await current.works.get(id as number)).toMatchObject(original);
    expect(await current.ttrpgAuthoringDrafts.count()).toBe(0);
    expect(Object.keys(STORYFORGE_STORES).filter(k => !(k in STORYFORGE_STORES_V7)).sort()).toEqual(['ttrpgAuthoringDrafts','aiTownAuthoringDrafts','chatAuthoringDrafts','extensionPackages','extensionProfiles','extensionRecords','extensionContracts','extensionOperations','ttrpgNarrativeMemories','worldNarrativeIndexCaches','worldSourceReceipts', 'workCoverDrafts', 'workCoverAssets', 'workCoverAdoptions', 'workCoverResponseBuffers', 'workspaceDeletionReceipts', 'worldWorkSelectionReceipts', 'extensionScopeActionReceipts', 'codexRunOperationReceipts', 'usageClearReceipts', 'workNoteOperationReceipts'].sort());
    expect(await current.productProductionBriefs.get(briefId as number)).toEqual({ ...brief, id: briefId });
    await current.table('productProductionBriefs').add({ ...brief, id: undefined, revision: 2, authorizedAt: null });
    await expect(current.table('productProductionBriefs').add({ ...brief, id: undefined, revision: 2, briefHash: 'other' })).rejects.toThrow();
    expect(await current.productProductionBriefs.count()).toBe(2);
  } finally { current.close(); await current.delete(); }
});

it('v8 → current adds registered stores and preserves existing work/runtime data',async()=>{
 const name='town-v8-migration';const old=new Dexie(name);old.version(8).stores(STORYFORGE_STORES_V8);await old.open();
 const work={projectId:1,worldId:1,kind:'ttrpg',title:'已有作品',novelProfile:null};const id=await old.table('works').add(work);
 const session={projectId:1,worldId:1,workId:id,kind:'ai-town',title:'旧存档',stateJson:'{"keep":true}'};const sid=await old.table('productRuntimeSessions').add(session);old.close();
 const current=new StoryForgeDB(name);try{await current.open();expect(await current.works.get(id as number)).toEqual({...work,id});expect(await current.productRuntimeSessions.get(sid as number)).toEqual({...session,id:sid});expect(await current.aiTownAuthoringDrafts.count()).toBe(0);expect(Object.keys(STORYFORGE_STORES).filter(k=>!(k in STORYFORGE_STORES_V8)).sort()).toEqual(['aiTownAuthoringDrafts','chatAuthoringDrafts','extensionPackages','extensionProfiles','extensionRecords','extensionContracts','extensionOperations','ttrpgNarrativeMemories','worldNarrativeIndexCaches','worldSourceReceipts', 'workCoverDrafts', 'workCoverAssets', 'workCoverAdoptions', 'workCoverResponseBuffers', 'workspaceDeletionReceipts', 'worldWorkSelectionReceipts', 'extensionScopeActionReceipts', 'codexRunOperationReceipts', 'usageClearReceipts', 'workNoteOperationReceipts'].sort());}finally{current.close();await current.delete();}
});
it('v7 upgrade preserves AVG drafts and adds an empty character chat store',async()=>{const name=`chat-migration-${crypto.randomUUID()}`;const old=new Dexie(name);old.version(7).stores(STORYFORGE_STORES_V7);await old.open();await old.table('avgAuthoringDrafts').add({projectId:1,worldId:1,workId:1,settingsJson:'preserve-original-bytes'});old.close();const next=new StoryForgeDB(name);try{await next.open();expect((await next.avgAuthoringDrafts.toArray())[0].settingsJson).toBe('preserve-original-bytes');expect(await next.chatAuthoringDrafts.count()).toBe(0)}finally{next.close();await next.delete()}})

it.each(['chat-v8','town-v9'] as const)('integrates %s without losing branch-owned drafts or runtime records',async(branch)=>{
 const name=`integration-${branch}-${crypto.randomUUID()}`;const old=new Dexie(name);
 const stores=branch==='chat-v8'?{...STORYFORGE_STORES_V7,chatAuthoringDrafts:STORYFORGE_STORES.chatAuthoringDrafts}:STORYFORGE_STORES_V9;
 old.version(branch==='chat-v8'?8:9).stores(stores);await old.open();
 const table=branch==='chat-v8'?'chatAuthoringDrafts':'aiTownAuthoringDrafts';
 const draft={projectId:1,worldId:1,workId:1,settingsJson:'{"author":"保留原字节"}',revision:7};
 const id=await old.table(table).add(draft);
 const session={projectId:1,workId:1,worldId:1,stateJson:'{"messages":["原存档"]}'};const sid=await old.table('productRuntimeSessions').add(session);old.close();
 const current=new StoryForgeDB(name);try{await current.open();expect(await current.table(table).get(id)).toEqual({...draft,id});expect(await current.productRuntimeSessions.get(sid as number)).toEqual({...session,id:sid});expect(current.tables.map(t=>t.name).sort()).toEqual(Object.keys(STORYFORGE_STORES).sort());
 const brief={projectId:1,workId:1,productionId:7,briefHash:'repeatable-content',briefJson:'{}',authorizedAt:null};
 await current.table('productProductionBriefs').add({...brief,revision:1});await current.table('productProductionBriefs').add({...brief,revision:2});
 await expect(current.table('productProductionBriefs').add({...brief,revision:2,briefHash:'different'})).rejects.toThrow();
 }finally{current.close();await current.delete()}
})


it('v10 upgrades add plugin, memory and rebuildable cache tables, preserving manuscript and release bytes', async () => {
  const name = `storyforge-plugin-v11-migration-${Date.now()}`
  const old = new Dexie(name)
  old.version(10).stores(STORYFORGE_STORES_V10)
  await old.open()
  const work = {id:1,projectId:1,title:'保留原稿',kind:'novel',revision:8}
  const chapter = {id:1,projectId:1,workId:1,title:'开篇',content:'正文逐字保留'}
  const release = {id:1,projectId:1,workId:1,version:3,contentHash:'a'.repeat(64),manifestJson:'{"unchanged":true}'}
  await old.table('works').put(work); await old.table('chapters').put(chapter); await old.table('creationReleases').put(release)
  old.close()
  const current = new StoryForgeDB(name)
  try {
    await current.open()
    expect(await current.works.get(1)).toEqual(work)
    expect(await current.chapters.get(1)).toEqual(chapter)
    expect(await current.creationReleases.get(1)).toEqual(release)
    const added = Object.keys(STORYFORGE_STORES).filter(key=>!(key in STORYFORGE_STORES_V10)).sort()
    expect(added).toEqual(['extensionContracts','extensionOperations','extensionPackages','extensionProfiles','extensionRecords','ttrpgNarrativeMemories','worldNarrativeIndexCaches','worldSourceReceipts', 'workCoverDrafts', 'workCoverAssets', 'workCoverAdoptions', 'workCoverResponseBuffers', 'workspaceDeletionReceipts', 'worldWorkSelectionReceipts', 'extensionScopeActionReceipts', 'codexRunOperationReceipts', 'usageClearReceipts', 'workNoteOperationReceipts'].sort())
    for (const table of added) expect(await current.table(table).count()).toBe(0)
  } finally { current.close(); await current.delete() }
})
