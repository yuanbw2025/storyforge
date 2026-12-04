import type { Table } from 'dexie'
import { db } from '../lib/db/schema'

export interface LocalAuthorAssetWrite<T> {
  operationId: string
  signal: AbortSignal
  assertAuthorized: () => void
  assertCurrent: (target: T | undefined, related?: T[]) => void
}

export function writeLocalAuthorAsset<T, Result>(table: Table<T>, authority: LocalAuthorAssetWrite<T> | undefined, write: () => Promise<Result>): Promise<Result> {
  return db.transaction('rw', table, async transaction => {
    const abort = () => transaction.abort()
    authority?.signal.addEventListener('abort', abort, { once: true })
    try {
      authority?.assertAuthorized()
      const result = await write()
      authority?.assertAuthorized()
      return result
    } finally {
      authority?.signal.removeEventListener('abort', abort)
    }
  })
}
