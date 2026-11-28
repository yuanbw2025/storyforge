// @vitest-environment node
import { Blob as NativeBlob } from 'node:buffer'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.hoisted(() => {
  const values = new Map<string, string>()
  const storage: Storage = { get length() { return values.size }, clear: () => values.clear(), getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null, setItem: (key, value) => { values.set(key, String(value)) }, removeItem: key => { values.delete(key) } }
  Object.assign(globalThis, { localStorage: storage, sessionStorage: storage })
})
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { useImportSessionStore, hashImportChunkTextV1 } from '../../src/stores/import-session'
import { quickHash } from '../../src/lib/import/chunker'
import { readOwnedImportOriginalV1 } from '../../src/lib/import/original-file'
beforeEach(async () => { vi.stubGlobal('Blob', NativeBlob); await db.delete(); await db.open() })
afterEach(() => { vi.unstubAllGlobals(); db.close() })
async function fixture() {
  const f = await seedCurrentWorkspace('032 原件下载'), text = '原始资料😀\r\n尾空格  '
  const id = await useImportSessionStore.getState().create({ projectId: f.scope.projectId, filename: 'source.txt', fileHash: quickHash(text),
    totalChars: text.length, totalChunks: 1, chunkSize: 50000, chunks: [{ index: 0, startChar: 0, endChar: text.length,
      charCount: text.length, status: 'pending', attempts: 0, sourceTextHash: await hashImportChunkTextV1(text) }],
    merged: {}, rollingContext: '', importTarget: 'project', status: 'pending' })
  const bytes = new NativeBlob(['\uFEFF', text], { type: 'text/plain;charset=utf-8' })
  await useImportSessionStore.getState().saveBlob(id, 'source.txt', bytes as unknown as Blob, quickHash(text))
  return { ...f, id, bytes }
}
it('reads the exact original binary asset after reopen without parser/model calls or text re-encoding', async () => {
  const f = await fixture(); db.close(); await db.open()
  const original = await readOwnedImportOriginalV1({ scope: f.scope, sessionId: f.id })
  expect(original.filename).toBe('source.txt')
  expect(Buffer.from(await original.blob.arrayBuffer())).toEqual(Buffer.from(await f.bytes.arrayBuffer()))
  expect(await db.agentRuns.count()).toBe(0)
})
it('refuses another owner, mismatched file binding, missing file and a deleted session, while explicit session cleanup owns deletion', async () => {
  const f = await fixture(), other = await seedCurrentWorkspace('032 foreign Work')
  await expect(readOwnedImportOriginalV1({ scope: other.scope, sessionId: f.id })).rejects.toThrow('不属于')
  await db.importFiles.update(f.id, { fileHash: 'wrong-source' })
  await expect(readOwnedImportOriginalV1({ scope: f.scope, sessionId: f.id })).rejects.toThrow('不一致')
  await db.importFiles.delete(f.id)
  await expect(readOwnedImportOriginalV1({ scope: f.scope, sessionId: f.id })).rejects.toThrow('没有本机原件存档')
  const current = (await db.importSessions.get(f.id))!
  await useImportSessionStore.getState().saveBlob(f.id, 'source.txt', f.bytes as unknown as Blob, current.fileHash)
  await useImportSessionStore.getState().deleteSession(f.id)
  expect(await db.importFiles.get(f.id)).toBeUndefined()
  await expect(readOwnedImportOriginalV1({ scope: f.scope, sessionId: f.id })).rejects.toThrow('不属于')
})
