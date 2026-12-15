import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { IS_SHOWCASE, SHOWCASE_DATABASE } from '../showcase/policy'

/** Disposable browser author-view cache, like the separate folder-handle store.
 * This is infrastructure, not a PROJECT_TABLES domain/semantic/media table.
 * Portable assets must be exported explicitly by their authoring feature. */
const name = IS_SHOWCASE ? `${SHOWCASE_DATABASE}-author-view-cache-v1` : 'storyforge-author-view-cache-v1'
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let blocked = false
    const request = indexedDB.open(name, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('entries')
    request.onsuccess = () => { if (blocked) request.result.close(); else resolve(request.result) }
    request.onerror = () => reject(request.error)
    request.onblocked = () => { blocked = true; reject(new SfProjectCopyError("/source_e1f9e60cb4cb8751454b8843", '本机查看缓存被其他页面占用')) }
  })
}
async function transaction<T>(mode: IDBTransactionMode, run: (
  store: IDBObjectStore, result: (value: T) => void, abort: (cause: unknown) => void,
) => void): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('entries', mode)
      let value: T
      tx.oncomplete = () => resolve(value)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error ?? new SfProjectCopyError("/source_808cca8ca63bcf7d419e00fb", '本机查看缓存事务已中止'))
      const abort = (cause: unknown) => { reject(cause); tx.abort() }
      try { run(tx.objectStore('entries'), next => { value = next }, abort) }
      catch (cause) { abort(cause) }
    })
  } finally { db.close() }
}
export const authorViewCache = {
  get(key: string): Promise<unknown> {
    return transaction('readonly', (store, result) => { const r = store.get(key); r.onsuccess = () => result(r.result) })
  },
  put(key: string, value: unknown): Promise<void> {
    return transaction('readwrite', store => { store.put(value, key) })
  },
  compareAndUpdate(key: string, value: unknown, assertCurrent: (current: unknown) => void,
    receipt?: { key: string; value: unknown }): Promise<void> {
    return transaction('readwrite', (store, _result, abort) => {
      const request = store.get(key)
      request.onsuccess = () => {
        try {
          assertCurrent(request.result)
          if (value === undefined) store.delete(key)
          else store.put(value, key)
          if (receipt) store.put(receipt.value, receipt.key)
        } catch (cause) { abort(cause) }
      }
    })
  },
  remove(key: string): Promise<void> {
    return transaction('readwrite', store => { store.delete(key) })
  },
  removePrefix(prefix: string): Promise<void> {
    return transaction('readwrite', store => {
      const r = store.openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'))
      r.onsuccess = () => { const cursor = r.result; if (cursor) { cursor.delete(); cursor.continue() } }
    })
  },
}
