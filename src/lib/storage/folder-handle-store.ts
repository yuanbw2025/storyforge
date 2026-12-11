/**
 * 本地文件夹句柄持久化（FB-11 数据持久层）
 *
 * File System Access API 的 `FileSystemDirectoryHandle` 是「可结构化克隆」对象,
 * 能存进 IndexedDB（但不能 JSON 序列化进 localStorage）。本模块用一个**独立的
 * IndexedDB 库**（storyforge-fsa）存句柄,**刻意不进 Dexie 主库 / 三注册表**——
 * 它是基础设施（绑定记忆）,不是项目数据,既不导出也不参与项目生命周期。
 *
 * 这样页面刷新 / 部署更新后绑定不丢，但绑定本身不授权任何自动写入；
 * 所有文件写入仍必须来自用户明确触发的快照或记忆自检流程。
 */

import type { Project } from '../types/project'
import { IS_SHOWCASE, SHOWCASE_DATABASE } from '../showcase/policy'

import { IS_ADVENTURE_WEB_PLAYER, adventureWebPlayerIdentity, adventureWebPlayerStorageName } from '../adventure/web-player-policy'

const DB_NAME = IS_ADVENTURE_WEB_PLAYER ? `${adventureWebPlayerStorageName(adventureWebPlayerIdentity())}-fsa` : IS_SHOWCASE ? `${SHOWCASE_DATABASE}-fsa` : 'storyforge-fsa'
const STORE = 'handles'

// A handle selected in the current document does not need an immediate
// IndexedDB structured-clone round trip. Besides making the Settings/Data
// Management hand-off cheaper, this avoids a Chromium headless crash observed
// when an OPFS directory handle is read back in the same document. Reloads and
// other tabs still recover from IndexedDB, so durable binding semantics stay
// unchanged.
const liveHandles = new Map<string, FileSystemDirectoryHandle>()
const handleChanges = typeof window !== 'undefined' && typeof window.BroadcastChannel === 'function'
  ? new window.BroadcastChannel(DB_NAME + ':changes') : undefined
handleChanges?.addEventListener('message', event => {
  if (typeof event.data === 'string') liveHandles.delete(event.data)
})

/** Stable workspace key; survives numeric project id remapping. */
export const workspaceFolderKey = (workspaceUid: string) => `workspace-${workspaceUid}`
/** 最近一次绑定的文件夹（首页「从本地文件夹恢复」用，跨项目/库已空时也能找回） */
export const LAST_FOLDER_KEY = 'last'

export interface RestoredFolderBindingV1 {
  originalOperationId: string
  completionOperationId: string
}

export interface ReviewRestoredFolderBindingV1 extends RestoredFolderBindingV1 {
  expectedRevision: string | null
}

export class FolderBindingChangedError extends Error {}

const bindingRevisionKey = (workspaceKey: string) => `binding-revision-${workspaceKey}`
const restoredBindingKey = (workspaceKey: string) => `restored-binding-${workspaceKey}`

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function updateFolderHandles(
  changes: ReadonlyMap<string, FileSystemDirectoryHandle | null>,
  signal?: AbortSignal,
  restoration?: { workspaceKey: string; review: ReviewRestoredFolderBindingV1 },
): Promise<void> {
  signal?.throwIfAborted()
  const db = await openDB()
  try {
    signal?.throwIfAborted()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      const stop = () => {
        try { tx.abort() } catch { /* The transaction is already finished. */ }
      }
      const store = tx.objectStore(STORE)
      let failure: unknown
      const write = () => {
        try {
          for (const [key, handle] of changes) {
            if (handle) store.put(handle, key)
            else store.delete(key)
            if (key.startsWith('workspace-')) store.put(crypto.randomUUID(), bindingRevisionKey(key))
          }
          if (restoration) {
            const { originalOperationId, completionOperationId } = restoration.review
            store.put({ originalOperationId, completionOperationId }, restoredBindingKey(restoration.workspaceKey))
          }
        } catch (error) {
          failure = error
          tx.abort()
        }
      }
      tx.oncomplete = () => { signal?.removeEventListener('abort', stop); resolve() }
      tx.onabort = () => {
        signal?.removeEventListener('abort', stop)
        reject(signal?.reason ?? failure ?? tx.error ?? new Error('Folder binding aborted.'))
      }
      signal?.addEventListener('abort', stop, { once: true })
      if (restoration) {
        const checking = store.get(bindingRevisionKey(restoration.workspaceKey))
        checking.onsuccess = () => {
          if ((checking.result ?? null) === restoration.review.expectedRevision) write()
          else {
            failure = new FolderBindingChangedError('The native directory binding changed after review.')
            tx.abort()
          }
        }
      } else write()
    })
    for (const [key, handle] of changes) {
      if (handle) liveHandles.set(key, handle)
      else liveHandles.delete(key)
      handleChanges?.postMessage(key)
    }
  } finally {
    db.close()
  }
}

export async function saveFolderHandle(key: string, handle: FileSystemDirectoryHandle): Promise<void> {
  await updateFolderHandles(new Map([[key, handle]]))
}

export async function loadFolderHandle(key: string): Promise<FileSystemDirectoryHandle | null> {
  const live = liveHandles.get(key)
  if (live) return live
  const handle = await readFolderEntry<FileSystemDirectoryHandle>(key)
  if (handle) liveHandles.set(key, handle)
  return handle
}

async function readFolderEntry<Value>(key: string): Promise<Value | null> {
  const db = await openDB()
  try {
    return await new Promise<Value | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const r = tx.objectStore(STORE).get(key)
      r.onsuccess = () => resolve((r.result as Value) ?? null)
      r.onerror = () => reject(r.error)
    })
  } finally {
    db.close()
  }
}

export async function clearFolderHandle(key: string): Promise<void> {
  await updateFolderHandles(new Map([[key, null]]))
}

function stableProjectFolderKey(project: Pick<Project, 'workspaceUid'>): string {
  if (!project.workspaceUid) throw new Error('[folder-handle] 项目缺少稳定工作区身份')
  return workspaceFolderKey(project.workspaceUid)
}

export async function saveProjectFolderHandle(
  project: Pick<Project, 'workspaceUid'>,
  handle: FileSystemDirectoryHandle,
): Promise<void> {
  await saveFolderHandle(stableProjectFolderKey(project), handle)
}

export async function loadProjectFolderHandle(
  project: Pick<Project, 'workspaceUid'>,
): Promise<FileSystemDirectoryHandle | null> {
  return loadFolderHandle(stableProjectFolderKey(project))
}

export async function saveProjectFolderBinding(project: Pick<Project, 'workspaceUid'>,
  handle: FileSystemDirectoryHandle, signal?: AbortSignal, review?: ReviewRestoredFolderBindingV1) {
  const workspaceKey = stableProjectFolderKey(project)
  await updateFolderHandles(new Map([[workspaceKey, handle], [LAST_FOLDER_KEY, handle]]), signal,
    review && { workspaceKey, review })
}

export function readProjectFolderBindingRevision(workspaceUid: string) {
  return readFolderEntry<string>(bindingRevisionKey(workspaceFolderKey(workspaceUid)))
}

export function readProjectRestoredFolderBinding(workspaceUid: string) {
  return readFolderEntry<RestoredFolderBindingV1>(restoredBindingKey(workspaceFolderKey(workspaceUid)))
}

export async function clearProjectFolderHandle(project: Pick<Project, 'workspaceUid'>, signal?: AbortSignal): Promise<void> {
  await updateFolderHandles(new Map([[stableProjectFolderKey(project), null]]), signal)
}
