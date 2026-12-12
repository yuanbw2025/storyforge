/**
 * R-FOLDER · 本地文件夹持久层（FB-11 数据持久）
 *
 * ① 句柄持久化:存进独立 IndexedDB 后能读回、能清除（绑定跨刷新/更新不丢）。
 * ② 写盘 + 回读往返:把项目写成 JSON 落到（假）文件夹 → 读回 → 导入成新项目,数据一致。
 *
 * File System Access API 在 jsdom 不存在,这里用「假目录句柄」模拟其行为
 * （getFileHandle/createWritable/entries），覆盖 folder-backup 的纯逻辑。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { db } from '../../src/lib/db/schema'
import {
  LAST_FOLDER_KEY,
  saveFolderHandle, loadFolderHandle, clearFolderHandle, workspaceFolderKey,
  loadProjectFolderHandle, readProjectFolderBinding,
} from '../../src/lib/storage/folder-handle-store'
import {
  writeProjectSnapshotToFolder, readStoryforgeBackups, backupFilename,
} from '../../src/lib/storage/folder-backup'
import { importProjectJSON } from '../../src/lib/export/json-export'
import { bindCreatedProjectStorageWorkspace } from '../../src/lib/storage/project-storage-workspace'
import { seedCurrentProject } from '../helpers/current-workspace'
import { finalizeCurrentFixtureV1 } from '../helpers/current-resource-identity'

// ── 假的 FileSystemDirectoryHandle（内存版）──
function makeFakeDir(name = 'BackupDir') {
  const files = new Map<string, string>()
  const dir: any = {
    name,
    kind: 'directory',
    async getFileHandle(fname: string, opts?: { create?: boolean }) {
      if (!files.has(fname)) {
        if (!opts?.create) throw new DOMException('Missing file', 'NotFoundError')
        files.set(fname, '')
      }
      return {
        async getFile() { return new File([files.get(fname)!], fname) },
        async createWritable() {
          let buf = ''
          return {
            async write(chunk: string) { buf += chunk },
            async close() { files.set(fname, buf) },
            async abort() {},
          }
        },
      }
    },
    async *entries() {
      for (const [fname, content] of files) {
        yield [fname, {
          kind: 'file',
          async getFile() { return { async text() { return content } } },
        }]
      }
    },
    _files: files,
  }
  return dir
}

describe('R-FOLDER · 本地文件夹持久层', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(async () => { db.close() })

  it('句柄持久化:存→读→清（绑定跨刷新不丢）', async () => {
    // 真实 FileSystemDirectoryHandle 是可结构化克隆的宿主对象;jsdom/fake-indexeddb
    // 无法克隆带方法的假对象,故此用例用纯可克隆对象验证「存/读/清」往返本身。
    const handle = { name: '我的备份盘', kind: 'directory' as const }
    const key = workspaceFolderKey('WS-00000000-0000-4000-8000-000000000007')
    await saveFolderHandle(key, handle as any)

    const got = await loadFolderHandle(key)
    expect(got).toBeTruthy()
    expect((got as any).name).toBe('我的备份盘')

    await clearFolderHandle(key)
    expect(await loadFolderHandle(key)).toBeNull()
  })

  it('一起读回其他窗口更换的原目录和绑定修订', async () => {
    const project = { workspaceUid: 'WS-00000000-0000-4000-8000-000000000009' }
    const key = workspaceFolderKey(project.workspaceUid)
    const revisionKey = 'binding-revision-' + key
    const original = { name: 'Recordings', kind: 'directory', fixtureEntry: 'original' }
    const replacement = { ...original, fixtureEntry: 'replacement' }
    await saveFolderHandle(key, original as unknown as FileSystemDirectoryHandle)
    const before = await readProjectFolderBinding(project)
    expect(before.handle).toEqual(original)

    // Commit through a second connection without delivering a change event to this module.
    const other = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('storyforge-fsa', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const revision = crypto.randomUUID()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = other.transaction('handles', 'readwrite')
        transaction.oncomplete = () => resolve()
        transaction.onabort = () => reject(transaction.error)
        const store = transaction.objectStore('handles')
        store.put(replacement, key)
        store.put(revision, revisionKey)
      })
      expect(await readProjectFolderBinding(project)).toEqual({ handle: replacement, revision })
      expect(before.revision).not.toBe(revision)
    } finally {
      other.close()
      await clearFolderHandle(key)
    }
  })

  it('新建项目选择的位置同时成为稳定项目工作区和最近使用目录，但不会写文件', async () => {
    const projectId = await seedCurrentProject({
      name: 'D盘项目',
      workspaceUid: 'WS-00000000-0000-4000-8000-000000000008',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    } as never) as number
    const handle = { name: 'D盘小说目录', kind: 'directory' as const }

    await bindCreatedProjectStorageWorkspace(projectId, handle as FileSystemDirectoryHandle)

    const project = await db.projects.get(projectId)
    expect((await loadProjectFolderHandle(project!))?.name).toBe('D盘小说目录')
    expect((await loadFolderHandle(LAST_FOLDER_KEY))?.name).toBe('D盘小说目录')
    expect(Object.keys(handle)).toEqual(['name', 'kind'])
  })

  it('写盘 → 回读 → 导入往返,数据一致', async () => {
    const now = Date.now()
    const pid = await seedCurrentProject({
      name: '盘里的书', genres: [], description: '', targetWordCount: 0,
      enableMultiWorld: false, createdAt: now, updatedAt: now,
    } as any) as number
    await db.characters.add({
      projectId: pid, name: '盘中角色', roleWeight: 'main', moralAxis: 'neutral',
      orderAxis: 'neutral', shortDescription: '', appearance: '', personality: '',
      background: '', motivation: '', abilities: '', relationships: '', arc: '',
      homeWorldGroupId: null, isCrossWorld: false, createdAt: now, updatedAt: now,
    } as any)
    await finalizeCurrentFixtureV1(pid)

    const dir = makeFakeDir()
    // 写盘:文件名绑定稳定工作区身份；可读名称保留在快照内。
    const wrote = await writeProjectSnapshotToFolder(dir as any, pid)
    expect(wrote).toBe(true)
    expect(dir._files.has(backupFilename((await db.projects.get(pid))!.workspaceUid))).toBe(true)

    // 模拟"数据重置":删掉项目
    await db.projects.delete(pid)
    await db.characters.where('projectId').equals(pid).delete()
    expect(await db.projects.count()).toBe(0)

    // 回读 + 导入
    const backups = await readStoryforgeBackups(dir as any)
    expect(backups).toHaveLength(1)
    const newId = await importProjectJSON(backups[0].data)
    expect(newId).toBeGreaterThan(0)
    const restored = await db.projects.get(newId)
    expect(restored?.name).toContain('盘里的书')
    const chars = await db.characters.where('projectId').equals(newId).toArray()
    expect(chars.map(c => c.name)).toContain('盘中角色')
  })

  it('回读忽略非 storyforge 文件 + 解析失败的文件', async () => {
    const dir = makeFakeDir()
    dir._files.set('storyforge-过时备份.json', JSON.stringify({ version: 3, exportedAt: 1, project: { name: '过时备份' } }))
    dir._files.set('readme.txt', '不是备份')
    dir._files.set('storyforge-坏文件.json', '{坏 JSON')

    const backups = await readStoryforgeBackups(dir as any)
    expect(backups).toEqual([])
  })
})
