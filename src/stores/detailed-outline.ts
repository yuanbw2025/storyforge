import { DetailUiErrorV1 } from '../i18n/detail-ui-source'
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { DetailedOutline, DetailedScene, WorkspaceScope } from '../lib/types'
import { DETAILED_SCENE_TASK_FIELDS, normalizeDetailedScenes } from '../lib/types/detailed-outline'
import { assertRecordInScope, readOwnedRows, resolveReadScopeLike, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import { FIELD_BY_TARGET } from '../lib/registry/field-registry'
import Dexie from 'dexie'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../lib/authoring/local-save-evidence'
import { assertRecordTextSaveExpectedV1, recordTextSaveAckV1, recordTextSaveRequestV1 } from '../lib/authoring/record-text-save-evidence'

export type DetailedSceneEditV1 =
  | { kind: 'add'; scene: DetailedScene }
  | { kind: 'patch'; sceneId: string; patch: Partial<Omit<DetailedScene, 'sceneId'>>; expected?: Partial<Omit<DetailedScene, 'sceneId'>> }
  | { kind: 'remove'; sceneId: string }
interface SceneAuthorUpdateV1 {
  (id: number, edit: DetailedSceneEditV1, scope: WorkspaceScopeLike, chapterSummary: string): Promise<void>
  (id: number, edit: DetailedSceneEditV1, scope: WorkspaceScopeLike, chapterSummary: string, confirmation: LocalSaveIntentV1): Promise<LocalSaveAckV1>
}

interface DetailedOutlineStore {
  detailedOutlines: DetailedOutline[]
  loading: boolean
  loadedScope: WorkspaceScope | null
  loadError: string | null
  loadFailure: unknown
  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  getOrCreate: (scope: WorkspaceScopeLike, outlineNodeId: number) => Promise<DetailedOutline>
  save: (id: number, patch: Partial<DetailedOutline>, scope?: WorkspaceScopeLike, expected?: Partial<DetailedOutline>) => Promise<void>
  editScene: SceneAuthorUpdateV1
  remove: (id: number, scope?: WorkspaceScopeLike) => Promise<void>
}

const now = () => Date.now()
let loadSequence = 0, writeRevision = 0
const sameWork = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId
const authorFields = new Map((FIELD_BY_TARGET.get('detailedOutlines') ?? []).filter(field => !field.adoptionPolicy && field.field !== 'outlineNodeId').map(field => [field.field, field]))
const sceneFields = new Set<string>(['title', 'summary', 'characterIds', 'location', 'conflict', 'pace', 'estimatedWords', 'notes', ...DETAILED_SCENE_TASK_FIELDS.map(field => field.key)])
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Capture the displayed owner before joining an edit queue; never resolve an
 * omitted scope from the mutable active Work after the write has started. */
function captureScope(input: WorkspaceScopeLike | undefined, displayed: WorkspaceScope | null, id: number): Promise<WorkspaceScope> {
  const selected = input ?? displayed
  const promise = selected != null ? resolveScopeLike(typeof selected === 'number' ? selected : { ...selected }) : (async () => {
    const row = await db.detailedOutlines.get(id)
    const work = row?.workId == null ? undefined : await db.works.get(row.workId)
    if (!row || !work) throw new DetailUiErrorV1('storeOwnerMissing')
    return resolveScopeLike({ projectId: row.projectId, worldId: work.worldId, workId: work.id! })
  })()
  void promise.catch(() => undefined)
  return promise
}
function validatePatch(patch: Partial<DetailedOutline>): void {
  for (const [key, value] of Object.entries(patch)) {
    const spec = authorFields.get(key)
    if (!spec) throw new DetailUiErrorV1('storeUnregisteredField')
    if ((['string', 'longtext'].includes(spec.type) && typeof value !== 'string')
      || (spec.type === 'enum' && !spec.enums?.includes(value as string))
      || (spec.type === 'array' && !Array.isArray(value))) throw new DetailUiErrorV1('storeFieldFormat', { field: key })
    if (key === 'scenes') normalizeDetailedScenes(value)
    if (['appearingCharacterIds', 'foreshadowIds'].includes(key)
      && (!Array.isArray(value) || Array.from(value as unknown[]).some(id => typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1))) throw new DetailUiErrorV1('storeIdArray', { field: key })
    if (key === 'prohibitions' && (!Array.isArray(value) || Array.from(value as unknown[]).some(item => typeof item !== 'string'))) throw new DetailUiErrorV1('storeProhibitions')
  }
}
function normalizeRow(row: DetailedOutline): DetailedOutline {
  const patch = Object.fromEntries(Object.entries(row).filter(([key, value]) => authorFields.has(key) && value !== undefined))
  validatePatch(patch)
  return { ...row, scenes: normalizeDetailedScenes(row.scenes) }
}
async function ownedRow(scope: WorkspaceScope, id: number): Promise<DetailedOutline> {
  const row = await db.detailedOutlines.get(id)
  if (!row || !await assertRecordInScope(scope, 'detailedOutlines', row, { owner: 'work' })) throw new DetailUiErrorV1('storeWrongWork')
  const node = await db.outlineNodes.get(row.outlineNodeId)
  if (!node || node.type !== 'chapter' || !await assertRecordInScope(scope, 'outlineNodes', node, { owner: 'work' })) throw new DetailUiErrorV1('storeTargetMissing')
  return normalizeRow(row)
}
async function validateReferences(scope: WorkspaceScope, row: DetailedOutline): Promise<void> {
  for (const id of new Set([...(row.appearingCharacterIds ?? []), ...row.scenes.flatMap(scene => scene.characterIds)])) {
    const character = await db.characters.get(id)
    if (!character || !await assertRecordInScope(scope, 'characters', character)) throw new DetailUiErrorV1('storeCharacterMissing')
  }
  for (const id of new Set(row.foreshadowIds ?? [])) {
    const item = await db.foreshadows.get(id)
    if (!item || !await assertRecordInScope(scope, 'foreshadows', item)) throw new DetailUiErrorV1('storeForeshadowMissing')
  }
}

export const useDetailedOutlineStore = create<DetailedOutlineStore>((set, get) => {
  const canPublish = (scope: WorkspaceScope) => sameWork(get().loadedScope, scope)
    || (!get().loadedScope && get().detailedOutlines.every(row => row.projectId === scope.projectId && row.workId === scope.workId))
  const publish = (scope: WorkspaceScope, saved: DetailedOutline, replaceParent = false) => {
    if (!canPublish(scope)) return
    const list = get().detailedOutlines.filter(row => replaceParent ? row.outlineNodeId !== saved.outlineNodeId : row.id !== saved.id)
    set({ loadedScope: scope, detailedOutlines: [...list, saved] })
  }
  return {
    detailedOutlines: [], loading: false, loadedScope: null, loadError: null, loadFailure: null,
    loadAll: async input => {
      const request = ++loadSequence
      set({ loading: true, loadError: null, loadFailure: null })
      try {
        const scope = await resolveReadScopeLike(typeof input === 'number' ? input : { ...input })
        if (request !== loadSequence) return
        if (!sameWork(get().loadedScope, scope)) set({ detailedOutlines: [], loadedScope: null })
        let rows: DetailedOutline[] = [], observed = -1
        for (let attempt = 0; attempt < 3; attempt++) {
          observed = writeRevision
          rows = (await readOwnedRows<DetailedOutline>(scope, 'detailedOutlines', { owner: 'work' })).map(normalizeRow)
          if (request !== loadSequence) return
          if (observed === writeRevision) break
        }
        if (observed !== writeRevision) throw new DetailUiErrorV1('storeChangingRead')
        if (new Set(rows.map(row => row.outlineNodeId)).size !== rows.length) throw new DetailUiErrorV1('storeDuplicateRead')
        if (request === loadSequence) set({ detailedOutlines: rows, loading: false, loadedScope: scope })
      } catch (cause) {
        if (request === loadSequence) set({ loading: false, loadError: cause instanceof Error ? cause.message : '细纲读取失败。', loadFailure: cause })
      }
    },
    getOrCreate: async (input, outlineNodeId) => {
      const scope = await resolveScopeLike(typeof input === 'number' ? input : { ...input })
      const saved = await db.transaction('rw', scopeTransactionTables(db.detailedOutlines, db.outlineNodes), async () => {
        await resolveScopeLike(scope)
        const node = await db.outlineNodes.get(outlineNodeId)
        if (!node || node.type !== 'chapter' || !await assertRecordInScope(scope, 'outlineNodes', node, { owner: 'work' })) throw new DetailUiErrorV1('storeInvalidChapter')
        const rows = await db.detailedOutlines.where('outlineNodeId').equals(outlineNodeId).toArray()
        if (rows.length > 1) throw new DetailUiErrorV1('storeDuplicateCreate')
        if (rows.length) return ownedRow(scope, rows[0].id!)
        const row = stampNewRecord(scope, 'detailedOutlines', { projectId: scope.projectId, outlineNodeId, scenes: [], createdAt: now(), updatedAt: now() }, { owner: 'work' }) as DetailedOutline
        const id = await db.detailedOutlines.add(row) as number
        return { ...row, id }
      })
      publish(scope, saved, true)
      return saved
    },
    save: (id, input, scopeInput, inputExpected) => {
      const patch = structuredClone(input)
      const expected = structuredClone(inputExpected ?? get().detailedOutlines.find(row => row.id === id))
      const captured = captureScope(scopeInput, get().loadedScope, id)
      return coordinatePendingEditV1({ key: `detailed-outline:${id}`, persist: async () => {
        validatePatch(patch)
        const scope = await captured
        const saved = await db.transaction('rw', scopeTransactionTables(db.detailedOutlines, db.outlineNodes, db.characters, db.foreshadows), async () => {
          await resolveScopeLike(scope)
          const row = await ownedRow(scope, id)
          if (expected && Object.keys(patch).some(key => !equal(row[key as keyof DetailedOutline], expected[key as keyof DetailedOutline]))) throw new DetailUiErrorV1('storeChangedFields')
          const next = normalizeRow({ ...row, ...patch, updatedAt: Math.max(now(), row.updatedAt + 1) })
          await validateReferences(scope, next)
          if (await db.detailedOutlines.update(id, { ...patch, updatedAt: next.updatedAt }) !== 1) throw new DetailUiErrorV1('storeDeletedSave')
          return next
        })
        publish(scope, saved)
      } })
    },
    editScene: ((id: number, input: DetailedSceneEditV1, scopeInput: WorkspaceScopeLike, chapterSummary: string, inputConfirmation?: LocalSaveIntentV1) => {
      const edit = structuredClone(input)
      const confirmation = inputConfirmation ? structuredClone(inputConfirmation) : undefined
      if (confirmation && Dexie.currentTransaction) return Promise.reject(new DetailUiErrorV1('storeIndependentSave'))
      const captured = captureScope(scopeInput, get().loadedScope, id)
      const persist = async () => {
        if (typeof chapterSummary !== 'string') throw new DetailUiErrorV1('storeSummaryText')
        const scope = await captured
        const proof = confirmation ? recordTextSaveRequestV1('detailedOutlines', id, edit.kind === 'patch' ? edit.patch : {}, scope, confirmation) : undefined
        if (proof && (edit.kind !== 'patch' || proof.identity.entryId !== edit.sceneId || !proof.identity.field.startsWith('scenes.'))) throw new DetailUiErrorV1('storeSaveProof')
        let saved: DetailedOutline = await db.transaction('rw', scopeTransactionTables(db.detailedOutlines, db.outlineNodes, db.characters, db.foreshadows), async transaction => {
          const table = transaction.table<DetailedOutline, number>('detailedOutlines'), update = db.detailedOutlines.update.bind(table)
          await resolveScopeLike(scope)
          const row = await ownedRow(scope, id)
          if (confirmation) await Dexie.waitFor(assertRecordTextSaveExpectedV1(row, confirmation, transaction))
          const scenes = row.scenes
          let next: DetailedScene[]
          if (edit.kind === 'add') next = [...scenes, edit.scene]
          else {
            const current = scenes.find(scene => scene.sceneId === edit.sceneId)
            if (!current) throw new DetailUiErrorV1('storeSceneMissing')
            if (edit.kind === 'patch') {
              if ('sceneId' in edit.patch) throw new DetailUiErrorV1('storeStableId')
              for (const key of Object.keys(edit.patch)) if (!sceneFields.has(key)) throw new DetailUiErrorV1('storeSceneFields')
              if (edit.expected && Object.keys(edit.patch).some(key => !equal(current[key as keyof DetailedScene], edit.expected![key as keyof typeof edit.expected]))) throw new DetailUiErrorV1('storeSceneChanged')
            }
            next = edit.kind === 'remove' ? scenes.filter(scene => scene.sceneId !== edit.sceneId) : scenes.map(scene => scene.sceneId === edit.sceneId ? { ...scene, ...edit.patch } : scene)
          }
          normalizeDetailedScenes(next)
          const data = { scenes: next, lastUsedSummary: row.lastUsedSummary ?? chapterSummary, updatedAt: Math.max(now(), row.updatedAt + 1) }
          await validateReferences(scope, { ...row, ...data })
          if (await update(id, data) !== 1) throw new DetailUiErrorV1('storeDeletedSceneSave')
          if (confirmation && proof) await Dexie.waitFor(recordTextSaveAckV1(await table.get(id), confirmation, proof.raw))
          return { ...row, ...data }
        })
        const revision = ++writeRevision
        let ack: LocalSaveAckV1 | undefined
        if (confirmation && proof) {
          const actual = await db.detailedOutlines.get(id)
          ack = await recordTextSaveAckV1(actual, confirmation, proof.raw); saved = actual!
        }
        if (revision === writeRevision) publish(scope, saved)
        return ack
      }
      // A reported add/delete failure has no unsaved field draft. Native write
      // transactions still serialize with edits, without a permanent draft key.
      return edit.kind !== 'patch' ? persist() : coordinatePendingEditV1({ key: `detailed-outline:${id}`, persist })
    }) as SceneAuthorUpdateV1,
    remove: async (id, input) => {
      const scope = await captureScope(input, get().loadedScope, id)
      await db.transaction('rw', scopeTransactionTables(db.detailedOutlines, db.outlineNodes), async () => {
        await resolveScopeLike(scope)
        await ownedRow(scope, id)
        await db.detailedOutlines.delete(id)
      })
      if (canPublish(scope)) set({ detailedOutlines: get().detailedOutlines.filter(row => row.id !== id) })
    },
  }
})
