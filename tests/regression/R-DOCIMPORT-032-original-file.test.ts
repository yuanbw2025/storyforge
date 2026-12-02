// @vitest-environment node
import { Blob as NativeBlob, File as NativeFile } from 'node:buffer'
import { createHash } from 'node:crypto'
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

it('commits an approved original and its native session atomically, and rejects changed bytes with the same text identity', async () => {
  const f = await seedCurrentWorkspace('原件和会话原子归档')
  const text = '原始字节同时冻结。'
  const file = new NativeFile(['\uFEFF', text], 'source.txt')
  const originalSha256 = createHash('sha256').update(Buffer.from(await file.arrayBuffer())).digest('hex')
  const input = {
    projectId: f.scope.projectId, targetScope: f.scope, admissionUid: '7b775788-a3dd-4344-90ad-1579db16f616',
    filename: file.name, fileHash: quickHash(text), totalChars: text.length, totalChunks: 1, chunkSize: text.length,
    chunks: [{ index: 0, startChar: 0, endChar: text.length, charCount: text.length, status: 'pending' as const,
      attempts: 0, sourceTextHash: await hashImportChunkTextV1(text) }],
    merged: {}, rollingContext: '', importTarget: 'reference' as const, status: 'pending' as const, originalSha256,
  }
  const store = useImportSessionStore.getState()
  const original = file as unknown as File
  await expect(store.create(input, { original, assertCommitAuthority: async () => {
    expect(await db.importSessions.count()).toBe(1)
    expect(await db.importFiles.count()).toBe(1)
    throw new Error('revoked at commit')
  } })).rejects.toThrow('revoked at commit')
  expect(await db.importSessions.count()).toBe(0)
  expect(await db.importFiles.count()).toBe(0)
  const sessionId = await store.create(input, { original, assertCommitAuthority: async () => {} })
  const changed = new NativeBlob([text]) as unknown as Blob
  await expect(store.saveBlob(sessionId, file.name, changed, input.fileHash)).rejects.toThrow('不一致')
  const committed = await readOwnedImportOriginalV1({ scope: f.scope, sessionId })
  expect(Buffer.from(await committed.blob.arrayBuffer())).toEqual(Buffer.from(await file.arrayBuffer()))
  await db.importFiles.update(sessionId, { blob: changed, fileSize: changed.size })
  await expect(readOwnedImportOriginalV1({ scope: f.scope, sessionId })).rejects.toThrow('字节已变化')
})
