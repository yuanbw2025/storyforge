import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { File as NativeFile } from 'node:buffer'
import { createHash } from 'node:crypto'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { prepareOriginalNovelImportV1 } from '../../src/lib/import/novel-original-import'
import type { ImportBlobTextSourceV1 } from '../../src/lib/import/blob-text-source'
import { quickHash, splitDocumentChapters } from '../../src/lib/import/chunker'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { assertRecordInScope } from '../../src/lib/workspace/scope'
import { prepareMcpOriginal } from '../../src/lib/storyforge-mcp/original-import'

beforeEach(async () => { await db.delete(); await db.open() })
afterEach(() => { vi.restoreAllMocks(); db.close() })
const text = '\uFEFF 序言\r\n第一章 起\r\n\t原文😀 & <字>  \r\n\r\n第二章 末\r\n末尾  '
it('retains named prologue and epilogue boundaries without splitting ordinary prose', () => {
  const manuscript = '\uFEFF \r\n序章 雾里\r\n序章里的鹭鸟飞过港口。\r\n第一章 潮汐\r\n船工挥手。\r\n【尾声】 始发\r\n船已经离岸。\r\n'
  const chapters = splitDocumentChapters(manuscript)
  expect(chapters.map(chapter => chapter.label)).toEqual(['序章 雾里', '第一章 潮汐', '【尾声】 始发'])
  expect(chapters[0].text).toContain('序章里的鹭鸟飞过港口。')
  expect(chapters.map(chapter => chapter.text).join('')).toBe(manuscript)
  expect(splitDocumentChapters('楔子是这块木板的一部分。')[0].label).toBe('全文')
})
it('uses complete large-file source rather than preview and rejects incomplete/unsupported/cancelled input before any creation', async () => {
  const read = vi.fn(async () => text)
  const source = { totalChars: text.length, read } as unknown as ImportBlobTextSourceV1
  const prepared = await prepareOriginalNovelImportV1({ filename: '原作.txt', rawText: '仅开头预览', blobTextSource: source })
  expect(prepared).toMatchObject({ text, filename: '原作.txt', title: '原作', chapterCount: 3 })
  expect(read).toHaveBeenCalledWith(0, text.length, undefined)
  read.mockClear()
  await expect(prepareOriginalNovelImportV1({ filename: '超大.txt', rawText: 'preview', blobTextSource: { ...source, totalChars: 5_000_001 } })).rejects.toThrow('读取不完整')
  expect(read).toHaveBeenCalledOnce()
  await expect(prepareOriginalNovelImportV1({ filename: '扫描.pdf', rawText: text, blobTextSource: null })).rejects.toThrow('先核对')
  await expect(prepareOriginalNovelImportV1({ filename: '', rawText: ' \r\n', blobTextSource: null })).rejects.toThrow('原文为空')
  const controller = new AbortController(); controller.abort()
  await expect(prepareOriginalNovelImportV1({ filename: '', rawText: text, blobTextSource: null, signal: controller.signal })).rejects.toThrow()
  await expect(prepareOriginalNovelImportV1({ filename: '', rawText: '', blobTextSource: { ...source, read: async () => '缺块' } })).rejects.toThrow('读取不完整')
  expect(await db.projects.count()).toBe(0)
})
it('prepares MCP originals beyond the retired quota and verifies the exact streamed file bytes', async () => {
  const raw = '第一章 海岸\n' + '潮'.repeat(5_000_001)
  const file = new NativeFile([raw], '长篇原作.txt') as unknown as File
  const prepared = await prepareMcpOriginal(file, new AbortController().signal)
  expect(prepared.preview).toMatchObject({ projectName: '长篇原作', characters: raw.length, chapterCount: 1 })
  expect(prepared.digest).toBe(createHash('sha256').update(raw).digest('hex'))
  expect(await db.projects.count()).toBe(0)
}, 20_000)
it('creates only an independent novel, records original ranges in registered notes and retains them through backup without touching existing authors', async () => {
  const before = await createWorkspace({ name: '保留作者作品', description: '', genres: [], targetWordCount: 100000, status: 'drafting' }, { kind: 'novel', novelProfile: 'long', importedNovelText: '已有正文' })
  const oldChapters = await db.chapters.where('projectId').equals(before.project.id!).toArray()
  const original = await prepareOriginalNovelImportV1({ filename: '原作.md', rawText: text, blobTextSource: null })
  const made = await createWorkspace({ name: original.title, description: '', genres: [], targetWordCount: 100000, status: 'drafting' }, { kind: 'novel', novelProfile: 'long', importedNovelText: original.text, importedNovelFilename: original.filename })
  const chapters = await db.chapters.where('projectId').equals(made.project.id!).sortBy('order')
  expect(chapters).toHaveLength(3)
  const cuts = [0, text.indexOf('第一章'), text.indexOf('第二章'), text.length]
  expect(chapters.map(row => row.notes)).toEqual(cuts.slice(0, -1).map((start, index) => `原文导入来源：原作.md\n原文字符范围（UTF-16）：[${start}, ${cuts[index + 1]})\n原文快速指纹：${quickHash(text)}`))
  expect(await Promise.all(chapters.map(row => assertRecordInScope(made.scope, 'chapters', row, { owner: 'work' })))).toEqual(chapters.map(() => true))
  expect(await db.histories.where('projectId').equals(made.project.id!).count()).toBe(0)
  expect(await db.chapters.where('projectId').equals(before.project.id!).toArray()).toEqual(oldChapters)
  const restored = await importProjectJSON(await exportProjectJSON(made.project.id!))
  expect((await db.chapters.where('projectId').equals(restored).sortBy('order')).map(({ title, content, notes }) => ({ title, content, notes }))).toEqual(chapters.map(({ title, content, notes }) => ({ title, content, notes })))
}, 20000)
it('rolls back new roots and all original chapters together on write failure', async () => {
  const fail = () => { throw new Error('synthetic native write failure') }
  db.chapters.hook('creating', fail)
  try {
    await expect(createWorkspace({ name: '失败原作', description: '', genres: [], targetWordCount: 100000, status: 'drafting' }, { kind: 'novel', novelProfile: 'long', importedNovelText: text, importedNovelFilename: '原作.txt' })).rejects.toThrow('synthetic native write failure')
  } finally { db.chapters.hook('creating').unsubscribe(fail) }
  for (const table of [db.projects, db.worlds, db.works, db.outlineNodes, db.chapters]) expect(await table.count()).toBe(0)
})
