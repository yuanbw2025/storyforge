import type { Table, Transaction } from 'dexie'

/** Add approval checks and commit evidence to the native writer's own transaction. */
export interface AuthorRecordTransactionV1<Row> {
  tables: readonly Table[]
  before(current: Row | undefined, transaction: Transaction): Promise<void>
  record(row: Row, transaction: Transaction): Promise<void>
}
