import { CharacterUiGuardErrorV1 } from '../i18n/character-ui'
import type { AuthorSaveFailure } from '../i18n/author-save'
import { create } from 'zustand'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import type { Character, WorkspaceScope } from '../lib/types'
import { applyCharacterReferenceRemap } from '../lib/registry/character-references'
import { normalizeCharacterAxes } from '../lib/character/character-axes'
import { transactionTablesFor } from '../lib/registry/lifecycle'
import { refreshSettingAssertionSourceStatus } from '../lib/fact-ledger/setting-assertions'
import { assertRecordInScope, readOwnedRows, resolveReadScopeLike, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import { FIELD_BY_TARGET } from '../lib/registry/field-registry'

import { prepareRecordTextChecksV1, recordTextSaveRequestV1, recordTextSaveAckV1 } from '../lib/authoring/record-text-save-evidence'
import type { LocalSaveIntentV1, LocalSaveAckV1 } from '../lib/authoring/local-save-evidence'
export interface CharacterWriteAuthority {
  scope: WorkspaceScope
  referenceTables: ReturnType<typeof scopeTransactionTables>
  assertCurrent: () => Promise<void>
  record: (row: Character & { id: number }) => Promise<void>
}
export interface CharacterRemovalAuthority {
  scope: WorkspaceScope
  assertCurrent: (row: Character, transaction: Transaction) => Promise<void>
  record: (transaction: Transaction) => Promise<void>
}
type CharacterUpdateOptions = { scope?: WorkspaceScope; expected?: Partial<Character>; authority?: CharacterWriteAuthority }
interface CharacterTextUpdateV1 {
  (id: number, data: Partial<Character>, options?: CharacterUpdateOptions): Promise<void>
  (id: number, data: Partial<Character>, options: { scope: WorkspaceScope; expected?: Partial<Character>; confirmation: LocalSaveIntentV1 }): Promise<LocalSaveAckV1>
}
// 势力由 Codex「势力」词条管理，本 store 只管理角色主档。

interface CharacterStore {
  characters: Character[]
  loading: boolean
  loadedScope: WorkspaceScope | null
  loadError: string | null
  loadFailure: AuthorSaveFailure | null

  loadAll: (scope: WorkspaceScopeLike) => Promise<void>

  addCharacter: (char: Omit<Character, 'id' | 'createdAt' | 'updatedAt'>, options?: { authority: CharacterWriteAuthority }) => Promise<number>
  updateCharacter: CharacterTextUpdateV1
  deleteCharacter: (id: number, authority?: CharacterRemovalAuthority) => Promise<void>
}

const now = () => Date.now()
const sameWorld = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId
const authorFields = new Map((FIELD_BY_TARGET.get('characters') ?? []).filter(field => !field.adoptionPolicy && !field.field.startsWith('statusProducer')).map(field => [field.field, field]))
let loadSequence = 0, confirmedWriteRevision = 0

export function assertCharacterAuthorFieldsV1(data: Partial<Character>) {
  for (const [key, value] of Object.entries(data)) {
    const spec = authorFields.get(key)
    if (!spec) throw new CharacterUiGuardErrorV1('errorNonAuthorField')
    if (key === 'name' && (typeof value !== 'string' || !value.trim())) throw new CharacterUiGuardErrorV1('errorInvalidName')
    if (value == null) {
      if (!['homeWorldGroupId', 'raceEntryId', 'cultivationSystemId', 'powerSystemId', 'cultivationStageId', 'importantLocationId', 'firstAppearChapterId', 'exitChapterId', 'statusEvidenceChapterId', 'statusEvidenceStoryArcId'].includes(key)) throw new CharacterUiGuardErrorV1('errorInvalidField', { field: key })
    } else if ((['string', 'longtext', 'json'].includes(spec.type) && typeof value !== 'string')
      || (spec.type === 'enum' && !spec.enums?.includes(value as string))
      || (spec.type === 'boolean' && typeof value !== 'boolean')
      || (spec.type === 'number' && (typeof value !== 'number' || !Number.isFinite(value)))) throw new CharacterUiGuardErrorV1('errorInvalidField', { field: key })
    spec.validate?.(value)
  }
}

export const useCharacterStore = create<CharacterStore>((set, get) => ({
  characters: [],
  loading: false,
  loadedScope: null,
  loadError: null,
  loadFailure: null,

  loadAll: async (scopeInput: WorkspaceScopeLike) => {
    const request = ++loadSequence
    set({ loading: true, loadError: null, loadFailure: null })
    try {
      const scope = await resolveReadScopeLike(scopeInput)
      if (request !== loadSequence) return
      if (!sameWorld(get().loadedScope, scope)) set({ characters: [], loadedScope: null })
      let characters: Character[] = [], observed = -1
      for (let attempt = 0; attempt < 3; attempt++) {
        observed = confirmedWriteRevision
        characters = await readOwnedRows<Character>(scope, 'characters', { owner: 'world' })
        if (request !== loadSequence) return
        if (observed === confirmedWriteRevision) break
      }
      if (observed !== confirmedWriteRevision) throw new CharacterUiGuardErrorV1('errorReadChanged')
      if (request === loadSequence) set({ characters, loading: false, loadedScope: scope })
    } catch (cause) {
      if (request === loadSequence) set({ loading: false, loadError: cause instanceof Error && cause.message ? cause.message : new CharacterUiGuardErrorV1('errorLoad').message, loadFailure: { cause } })
    }
  },

  addCharacter: async (char, options) => {
    const normalized = normalizeCharacterAxes(char as unknown as Record<string, unknown>)
    const authority = options?.authority
    const scope = await resolveScopeLike(authority?.scope ?? char.projectId)
    const newChar: Character = stampNewRecord(
      scope,
      'characters',
      { ...char, ...normalized, createdAt: now(), updatedAt: now() } as Character,
      { owner: 'world' },
    )
    const id = authority ? await db.transaction('rw', scopeTransactionTables(db.characters, db.snapshots, ...authority.referenceTables), async () => {
      await resolveScopeLike(scope)
      await authority.assertCurrent()
      const inserted = await db.characters.add(newChar) as number
      const saved = await db.characters.get(inserted)
      if (!saved) throw new CharacterUiGuardErrorV1('errorNativeCreateReadback')
      await Dexie.Promise.resolve(authority.record({ ...saved, id: inserted }))
      return inserted
    }) : await db.characters.add(newChar) as number
    if (sameWorld(get().loadedScope, scope)) set({ characters: [...get().characters, { ...newChar, id }] })
    return id
  },

  updateCharacter: ((id: number, data: Partial<Character>, options?: CharacterUpdateOptions & { confirmation?: LocalSaveIntentV1 }) => {
    data = structuredClone(data)
    const confirmation = options?.confirmation ? structuredClone(options.confirmation) : undefined
    const authority = options?.authority
    if (confirmation && Dexie.currentTransaction) return Promise.reject(new CharacterUiGuardErrorV1('errorIndependentCommit'))
    let proof: ReturnType<typeof recordTextSaveRequestV1> | undefined
    try { proof = confirmation ? recordTextSaveRequestV1('characters', id, data, options?.scope, confirmation) : undefined }
    catch (error) { return Promise.reject(error) }
    let ack: LocalSaveAckV1 | undefined
    const cached = get().characters.find(row => row.id === id)
    const expected = structuredClone(options?.expected ?? cached)
    const loaded = get().loadedScope
    const selected = authority?.scope ?? (options?.scope ? { ...options.scope } : (cached?.projectId === loaded?.projectId ? loaded ?? undefined : undefined))
    const scopePromise = selected ? Promise.resolve(selected) : db.characters.get(id).then(row => {
      if (!row) throw new CharacterUiGuardErrorV1('errorDeleted')
      return resolveScopeLike(row.projectId)
    })
    void scopePromise.catch(() => undefined)
    const operation = coordinatePendingEditV1({
      key: `character:${id}`,
      persist: async () => {
        assertCharacterAuthorFieldsV1(data)
        const scope = await scopePromise
        const checks = confirmation && proof ? await prepareRecordTextChecksV1(confirmation, proof.raw) : undefined
        const tables = scopeTransactionTables(db.characters, db.temporalFacts, ...(authority ? [db.snapshots, ...authority.referenceTables] : []))
        let next = await db.transaction('rw', tables, async () => {
          const transaction = Dexie.currentTransaction!
          await resolveScopeLike(scope)
          // The native authority keeps its own digest waits alive inside this
          // transaction. Nesting another waitFor around it can block the inner wait.
          if (authority) await authority.assertCurrent()
          const table = transaction.table<Character, number>('characters')
          const update = db.characters.update.bind(table)
          const current = await table.get(id)
          if (!current || !await assertRecordInScope(scope, 'characters', current, { owner: 'world' })) throw new CharacterUiGuardErrorV1('errorOriginalWorld')
          if (expected && Object.keys(data).some(key => JSON.stringify(current[key as keyof Character]) !== JSON.stringify(expected[key as keyof Character]))) throw new CharacterUiGuardErrorV1('errorConcurrent')
          if (checks) await checks.before(current, transaction)
          const patch = normalizeCharacterAxes(data as Record<string, unknown>, current as unknown as Record<string, unknown>) as Partial<Character>
          const updatedAt = Math.max(now(), (Number.isFinite(current.updatedAt) ? current.updatedAt : 0) + 1)
          if (await update(id, { ...patch, updatedAt }) !== 1) throw new CharacterUiGuardErrorV1('errorDeleted')
          await refreshSettingAssertionSourceStatus({ projectId: current.projectId, table: 'characters', recordId: id, changedFields: Object.keys(patch) }, transaction)
          if (authority) {
            const actual = await table.get(id)
            if (!actual) throw new CharacterUiGuardErrorV1('errorNativeUpdateReadback')
            await Dexie.Promise.resolve(authority.record({ ...actual, id }))
          }
          if (checks) {
            const actual = await table.get(id)
            checks.after(actual)
            return actual!
          }
          return { ...current, ...patch, updatedAt }
        })
        if (confirmation && proof) {
          confirmedWriteRevision++
          const actual = await db.characters.get(id)
          ack = await recordTextSaveAckV1(actual, confirmation, proof.raw)
          next = actual!
        }
        if (sameWorld(get().loadedScope, scope)) set({ characters: get().characters.map(c => c.id === id ? next : c) })
      },
    })
    return operation.then(() => ack)
  }) as CharacterTextUpdateV1,

  deleteCharacter: async (id, authority) => {
    const existingCharacter = authority ? undefined : await db.characters.get(id)
    if (!authority && !existingCharacter) return
    const scope = authority?.scope ?? await resolveScopeLike(existingCharacter!.projectId)
    const removed = await db.transaction('rw', transactionTablesFor('importProject'), async transaction => {
      await resolveScopeLike(scope)
      const current = await db.characters.get(id)
      if (!current || !await assertRecordInScope(scope, 'characters', current, { owner: 'world' })) return false
      if (authority) await Dexie.Promise.resolve(authority.assertCurrent(current, transaction))
      await applyCharacterReferenceRemap({
        projectId: scope.projectId,
        fromCharacterId: id,
        fromName: current.name,
      })
      await db.characters.delete(id)
      if (authority) await Dexie.Promise.resolve(authority.record(transaction))
      return true
    })
    if (removed) {
      confirmedWriteRevision++
      set({ characters: get().characters.filter(c => c.id !== id) })
    }
  },
}))
