import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyDiagnosticError } from '../../src/i18n/project-copy-value'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import {
  acquireMediaBlobLease,
  collectUnreferencedMediaBlobObjects,
  putMediaBlobObject,
  readMediaBlobObjectData,
  readVerifiedMediaBlobObjectData,
  recoverInterruptedMediaBlobObjects,
  discardUnreferencedMediaBlobObjectsV1,
} from '../../src/lib/product-production/media-blob-store'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
import { seedCurrentProject } from '../helpers/current-workspace'
import { createAvgDraftV1 } from '../../src/lib/avg/draft-service'
import { importAvgMediaV1 } from '../../src/lib/avg/editor-service'

async function workspace(name: string) {
  const now = Date.now()
  const projectId = await seedCurrentProject({
    name, genres: ['visual'], status: 'drafting', description: '',
    targetWordCount: 1, createdAt: now, updatedAt: now,
  } as never) as number
  return resolveWorkspaceOwnership(projectId)
}

function bytes(value: string): ArrayBuffer {
  return new TextEncoder().encode(value).buffer
}

describe('R-PRODUCTPROD-1A2 · shared media blob store', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('reports read-only media size and hash failures in the active language', async () => {
    const owner = await workspace('asset validation')
    const row = await putMediaBlobObject({ scope: owner.scope, data: bytes('asset'), mimeType: 'image/png' })
    const stored = (await db.mediaBlobObjects.get(row.id!))!
    const cases = [{ ...stored, byteSize: stored.byteSize + 1 }, { ...stored, contentHash: '0'.repeat(64) }]
    const messages = []
    for (const invalid of cases) {
      const error = await readVerifiedMediaBlobObjectData(invalid).catch((e: unknown) => e)
      if (!(error instanceof ProjectCopyDiagnosticError)) throw new Error('Missing media diagnostic')
      messages.push(error)
    }
    for (const locale of SUPPORTED_LOCALES) {
      await prepareProjectCopyLocale(locale)
      const [size, hash] = messages.map(error => error.formatNative(locale))
      expect(size).not.toBe(hash)
      if (locale !== 'zh-CN') expect(size + hash).not.toMatch(/\p{Script=Han}|\/source_/u)
    }
    expect(messages[0].message).toContain('大小不匹配')
    expect(messages[1].message).toContain('哈希不匹配')
    expect(await db.mediaBlobObjects.get(row.id!)).toEqual(stored)
  })

  it('failed-candidate cleanup retains registry-owned author uploads, then removes only the explicitly unreferenced object',async()=>{
    const owner=await createAvgDraftV1('注册媒体清理隔离探针')
    const asset=await importAvgMediaV1({scope:owner.scope,data:bytes('opaque lifecycle fixture, not a decoded image'),mimeType:'image/png',
      name:'清理生命周期夹具',kind:'background',license:'原创生命周期测试数据',altText:'',characterTag:''})
    const reference=(await db.avgDraftMedia.where('workId').equals(owner.scope.workId).first())!
    expect(await discardUnreferencedMediaBlobObjectsV1({scope:owner.scope,blobObjectIds:[reference.blobObjectId]})).toEqual([])
    expect((await db.mediaBlobObjects.get(reference.blobObjectId))!.contentHash).toBe(asset.contentHash)
    await db.avgDraftMedia.delete(reference.id!)
    expect(await discardUnreferencedMediaBlobObjectsV1({scope:owner.scope,blobObjectIds:[reference.blobObjectId]})).toEqual([reference.blobObjectId])
  })

  it('同一 Work 按 contentHash 去重，跨 Work 不共享，预期 hash 错误零写入', async () => {
    const first = await workspace('媒资 Work A')
    const second = await workspace('媒资 Work B')
    const data = bytes('same-physical-media')
    const one = await putMediaBlobObject({ scope: first.scope, data, mimeType: 'image/png' })
    const repeated = await putMediaBlobObject({ scope: first.scope, data, mimeType: 'image/png' })
    const isolated = await putMediaBlobObject({ scope: second.scope, data, mimeType: 'image/png' })
    expect(repeated.id).toBe(one.id)
    expect(isolated.id).not.toBe(one.id)
    expect(await db.mediaBlobObjects.count()).toBe(2)

    await expect(putMediaBlobObject({
      scope: first.scope,
      data: bytes('different'),
      mimeType: 'image/png',
      expectedContentHash: one.contentHash,
    })).rejects.toThrow(/哈希与预期不一致/)
    expect(await db.mediaBlobObjects.count()).toBe(2)
  })

  it('publishes IndexedDB bytes atomically when another consumer reads the same hash before the first insert returns', async () => {
    const owned = await workspace('parallel physical bytes'), data = bytes('same audio for independent consumers')
    let enter!: () => void, release!: () => void
    const inserted = new Promise<void>(resolve => { enter = resolve }), hold = new Promise<void>(resolve => { release = resolve })
    const add = db.mediaBlobObjects.add.bind(db.mediaBlobObjects)
    const spy = vi.spyOn(db.mediaBlobObjects, 'add').mockImplementationOnce(async (...args) => {
      const id = await add(...args); enter(); await hold; return id
    })
    const first = putMediaBlobObject({ scope: owned.scope, data, mimeType: 'audio/ogg', backend: 'indexeddb' })
    await inserted
    const second = await Promise.allSettled([putMediaBlobObject({ scope: owned.scope, data, mimeType: 'audio/ogg', backend: 'indexeddb' })])
    release(); spy.mockRestore()
    const original = await first
    expect(second[0].status).toBe('fulfilled')
    if (second[0].status !== 'fulfilled') throw second[0].reason
    expect(second[0].value.id).toBe(original.id)
    expect(await readMediaBlobObjectData({ scope: owned.scope, blobObjectId: original.id! })).toEqual(data)
    expect(await db.mediaBlobObjects.count()).toBe(1)
  })

  it('lease 和正式链接阻止 GC；释放且移除引用后两阶段回收对象', async () => {
    const owned = await workspace('媒资 GC')
    const object = await putMediaBlobObject({ scope: owned.scope, data: bytes('gc-object'), mimeType: 'image/png' })
    const lease = await acquireMediaBlobLease({ scope: owned.scope, blobObjectId: object.id!, owner: 'preview:test' })
    expect((await collectUnreferencedMediaBlobObjects({ scope: owned.scope })).retained).toContain(object.id)
    await lease.release()

    const now = Date.now()
    const mediaAssetId = await db.productMediaAssets.add({
      projectId: owned.scope.projectId, worldId: owned.scope.worldId, workId: owned.scope.workId,
      assetKey: 'gc.asset', version: 1, kind: 'background', name: 'GC 测试素材', mimeType: 'image/png',
      byteSize: object.byteSize, width: null, height: null, durationMs: null, contentHash: object.contentHash,
      source: 'test', license: 'test-only', altText: '', characterTag: '', sceneTag: 'test',
      createdAt: now, updatedAt: now,
    }) as number
    const linkId = await db.productMediaBlobs.add({
      projectId: owned.scope.projectId, worldId: owned.scope.worldId, workId: owned.scope.workId,
      mediaAssetId, blobObjectId: object.id!, data: null, createdAt: now,
    }) as number
    expect((await collectUnreferencedMediaBlobObjects({ scope: owned.scope })).retained).toContain(object.id)
    await db.productMediaBlobs.delete(linkId)
    expect((await collectUnreferencedMediaBlobObjects({ scope: owned.scope })).deleted).toContain(object.id)
    expect(await db.mediaBlobObjects.get(object.id!)).toBeUndefined()
  })

  it('恢复扫描把超时 pending-write 标为 corrupt，并在无引用时完成清理', async () => {
    const owned = await workspace('媒资恢复')
    const now = Date.now()
    const id = await db.mediaBlobObjects.add({
      projectId: owned.scope.projectId, worldId: owned.scope.worldId, workId: owned.scope.workId,
      contentHash: 'f'.repeat(64), mimeType: 'image/png', byteSize: 5, backend: 'indexeddb',
      storageState: 'pending-write', data: null, opfsPath: null, leaseOwner: null, leaseExpiresAt: null,
      lastVerifiedAt: null, createdAt: now - 10_000, updatedAt: now - 10_000,
    }) as number
    const recovered = await recoverInterruptedMediaBlobObjects({ scope: owned.scope, staleBefore: now - 1_000 })
    expect(recovered.markedCorrupt).toContain(id)
    expect(recovered.garbageCollection.deleted).toContain(id)
  })

  it('OPFS 对象通过受控路径读回，并在项目导出时物化为已验 hash 的便携二进制', async () => {
    const files = new Map<string, ArrayBuffer>()
    const directory = (prefix: string): any => ({
      async getDirectoryHandle(name: string) { return directory(`${prefix}/${name}`) },
      async getFileHandle(name: string) {
        const path = `${prefix}/${name}`
        return {
          async createWritable() {
            return {
              async write(data: ArrayBuffer) { files.set(path, data.slice(0)) },
              async close() {},
              async abort() {},
            }
          },
          async getFile() {
            const data = files.get(path)
            if (!data) throw new Error('missing fake OPFS file')
            return new Blob([data])
          },
        }
      },
      async removeEntry(name: string) { files.delete(`${prefix}/${name}`) },
    })
    const originalStorage = Object.getOwnPropertyDescriptor(navigator, 'storage')
    Object.defineProperty(navigator, 'storage', {
      configurable: true,
      value: { getDirectory: async () => directory(''), estimate: async () => ({ quota: 1_000_000, usage: 0 }) },
    })
    try {
      const owned = await workspace('OPFS 媒资')
      const data = bytes('opfs-portable-object')
      const object = await putMediaBlobObject({
        scope: owned.scope, data, mimeType: 'audio/wav', backend: 'opfs',
      })
      expect(object).toMatchObject({ backend: 'opfs', storageState: 'ready', data: null })
      expect(await readMediaBlobObjectData({ scope: owned.scope, blobObjectId: object.id! })).toEqual(data)

      const exported = await exportProjectJSON(owned.scope.projectId)
      expect(exported.mediaBlobObjects?.[0]).toMatchObject({ backend: 'indexeddb', opfsPath: null })
      expect(exported.mediaBlobObjects?.[0].data).toMatch(/^data:audio\/wav;base64,/)
      const importedProjectId = await importProjectJSON(exported)
      const imported = await db.mediaBlobObjects.where('projectId').equals(importedProjectId).first()
      expect(imported).toMatchObject({ backend: 'indexeddb', storageState: 'ready', opfsPath: null })
      expect(imported?.data).toEqual(data)
    } finally {
      if (originalStorage) Object.defineProperty(navigator, 'storage', originalStorage)
      else delete (navigator as { storage?: unknown }).storage
    }
  })
})
