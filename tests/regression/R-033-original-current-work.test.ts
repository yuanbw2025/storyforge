import { beforeEach, afterEach, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { appendOriginalNovelToWorkV1, writeOriginalNovelChaptersV1 } from '../../src/stores/original-novel-import'
const original = '第一章 保留\n作者原有正文。  '
const incoming = '第一章 重名保留\n\t😀新正文 & <字>  \n\n第二章 新章\n尾空格  '
const create = (title: string) => createWorkspace({ name: title, description: '', genres: [], targetWordCount: 100000, status: 'drafting' }, { kind: 'novel', novelProfile: 'long', importedNovelText: original })
beforeEach(async () => { await db.delete(); await db.open() })
afterEach(() => db.close())
it('appends a separate volume through the same original writer without renaming, replacing or reordering author chapters or another Work', async () => {
  const f = await create('当前作者'), other = await create('另一作者')
  const oldNodes = await db.outlineNodes.toArray(), oldChapters = await db.chapters.toArray()
  expect(await appendOriginalNovelToWorkV1({ scope: f.scope, text: incoming, filename: '原作.txt' })).toBe(2)
  expect(await db.outlineNodes.bulkGet(oldNodes.map(row => row.id!))).toEqual(oldNodes)
  expect(await db.chapters.bulkGet(oldChapters.map(row => row.id!))).toEqual(oldChapters)
  const nodes = await db.outlineNodes.where('projectId').equals(f.project.id!).toArray()
  const volume = nodes.find(row => row.type === 'volume')!
  expect(nodes.filter(row => row.parentId === volume.id)).toHaveLength(2)
  const chapters = await db.chapters.where('projectId').equals(f.project.id!).sortBy('order')
  expect(chapters).toHaveLength(3); expect(chapters[0]).toEqual(oldChapters.find(row => row.projectId === f.project.id))
  expect(chapters.slice(1).map(row => row.title)).toEqual(['第一章 重名保留', '第二章 新章'])
  expect(chapters.slice(1).every(row => 'workId' in row && row.workId === f.work.id && row.notes.includes('原文导入来源：原作.txt'))).toBe(true)
  expect(await db.chapters.where('projectId').equals(other.project.id!).toArray()).toEqual(oldChapters.filter(row => row.projectId === other.project.id))
})
it('rolls back the new volume and every new chapter on a later native failure, preserving original rows', async () => {
  const f = await create('作者'), nodes = await db.outlineNodes.toArray(), chapters = await db.chapters.toArray()
  let writes = 0
  const fail = () => { if (++writes === 2) throw new Error('second chapter failure') }
  db.chapters.hook('creating', fail)
  try { await expect(appendOriginalNovelToWorkV1({ scope: f.scope, text: incoming, filename: '原文.md' })).rejects.toThrow('second chapter failure') }
  finally { db.chapters.hook('creating').unsubscribe(fail) }
  expect(await db.outlineNodes.toArray()).toEqual(nodes); expect(await db.chapters.toArray()).toEqual(chapters)
})
it('rejects changed active owners, foreign scope and invalid source before creating any rows', async () => {
  const f = await create('作者'), other = await create('其他'), nodes = await db.outlineNodes.count(), chapters = await db.chapters.count()
  await expect(appendOriginalNovelToWorkV1({ scope: { ...f.scope, workId: other.work.id! }, text: incoming, filename: 'a.txt' })).rejects.toThrow()
  await db.projects.update(f.project.id!, { activeWorkId: other.work.id! })
  await expect(appendOriginalNovelToWorkV1({ scope: f.scope, text: incoming, filename: 'a.txt' })).rejects.toThrow('当前独立长篇')
  await expect(appendOriginalNovelToWorkV1({ scope: other.scope, text: '字'.repeat(5_000_001), filename: 'a.txt' })).rejects.toThrow('最多 500 万字符')
  await expect(writeOriginalNovelChaptersV1({ scope: other.scope, text: incoming, now: 1 })).rejects.toThrow('原生事务')
  expect(await db.outlineNodes.count()).toBe(nodes); expect(await db.chapters.count()).toBe(chapters)
})
it('rolls back an appended volume and its chapters when author authority ends at the native commit', async () => {
  const f = await create('等待确认的作者')
  const oldNodes = await db.outlineNodes.toArray(), oldChapters = await db.chapters.toArray()
  let checks = 0
  await expect(appendOriginalNovelToWorkV1({ scope: f.scope, text: incoming, filename: '等待.txt' }, {
    assertCommitAuthority: async () => {
      await db.projects.get(f.scope.projectId)
      if (++checks === 2) throw new Error('Author access revoked')
    },
  })).rejects.toThrow('Author access revoked')
  expect(await db.outlineNodes.toArray()).toEqual(oldNodes)
  expect(await db.chapters.toArray()).toEqual(oldChapters)
})
