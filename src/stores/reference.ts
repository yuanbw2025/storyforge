import { getLang } from '../i18n'
import { projectCopyTranslator } from '../i18n/project-copy'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { create } from 'zustand'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import { documentReferenceTitleV1 } from '../lib/import/dedup'
import type { Reference, CreateReferenceInput, ReferenceChunkAnalysis, WorkspaceScope, ImportSession } from '../lib/types'
import {
  deleteReferenceWithAnalysis,
  getReferenceAnalysisRunChunks,
} from '../lib/reference-analysis/lifecycle'
import { assertRecordInScope, readOwnedRows, resolveScope, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import type { LocalSaveAckV1, LocalSaveIntentV1 } from '../lib/authoring/local-save-evidence'
import { assertRecordTextSaveExpectedV1, recordTextSaveAckV1, recordTextSaveRequestV1 } from '../lib/authoring/record-text-save-evidence'

interface ReferenceAuthorUpdateOptions {
  scope?: WorkspaceScope
  expected?: Partial<Reference>
  review?: {
    tables: Table[]
    assertBeforeChange: (reference: Reference, transaction: Transaction) => Promise<void>
    recordChange: (reference: Reference, transaction: Transaction) => Promise<void>
  }
}

interface ReferenceAuthorUpdateV1 {
  (id: number, data: Partial<Reference>, options?: ReferenceAuthorUpdateOptions): Promise<void>
  (id: number, data: Partial<Reference>, options: ReferenceAuthorUpdateOptions & { scope: WorkspaceScope; confirmation: LocalSaveIntentV1 }): Promise<LocalSaveAckV1>
}
const authorFields = new Set(['title', 'author', 'type', 'note', 'url'])
const sameWork = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId
let loadSequence = 0, writeRevision = 0

interface ReferenceStore {
  references: Reference[]
  loading: boolean
  loadedScope: WorkspaceScope | null
  loadError: string | null
  loadErrorCause?: Error | null
  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  addReference: (data: CreateReferenceInput, scope?: WorkspaceScope) => Promise<number>
  updateReference: ReferenceAuthorUpdateV1
  deleteReference: (id: number) => Promise<void>

  // ── 深度分析相关 ──
  /** 获取某个参考的所有分块分析 */
  getChunkAnalyses: (refId: number, runId?: number) => Promise<ReferenceChunkAnalysis[]>
}

export function referenceCreationTablesV1() {
  return scopeTransactionTables(db.references)
}

function stampNewReference(data: CreateReferenceInput, scope: WorkspaceScope) {
  const now = Date.now()
  return stampNewRecord(scope, 'references', { ...data, createdAt: now, updatedAt: now } as Reference, { owner: 'work' }) as Reference
}

/** Used when the author confirmation must commit its new reference and receipt atomically. */
export async function addReferenceInTransactionV1(data: CreateReferenceInput, input: { scope: WorkspaceScope; transaction: Transaction }) {
  const { scope, transaction } = input
  if (transaction.db !== db || transaction.mode !== 'readwrite' || !transaction.active ||
    Dexie.currentTransaction !== transaction || referenceCreationTablesV1().some(table => !transaction.storeNames.includes(table.name)))
    throw new SfProjectCopyError("/source_878daf5a0458765964a16495", '缺少原项目参考写入事务。')
  const owner = await Dexie.waitFor(resolveScope({ projectId: data.projectId, scope }))
  return transaction.table<Reference, number>(db.references.name).add(stampNewReference(data, owner))
}

export function importedReferenceDataV1(session: ImportSession & { id: number }, depth: 'quick' | 'deep'): CreateReferenceInput {
  const locale = getLang()
  return {
    projectId: session.projectId, title: documentReferenceTitleV1(session.filename), author: '', type: 'story',
    note: projectCopyTranslator(locale).text('/source_9bc0af909eb5314529dfde3c', {
      p0: session.filename, p1: session.totalChars.toLocaleString(locale),
    }), url: '', fileHash: session.fileHash,
    importSessionId: session.id, analysisDepth: depth, importedData: {
      worldview: session.merged.worldview, geography: session.merged.geography, history: session.merged.history,
      characters: session.merged.characters, outline: session.merged.outline,
      writingTechniques: session.merged.writingTechniques, codexCandidates: session.merged.codexCandidates,
      sourceFilename: session.filename, importedAt: Date.now(),
    },
  }
}

export const useReferenceStore = create<ReferenceStore>((set, get) => ({
  references: [],
  loading: false,
  loadedScope: null,
  loadError: null,

  loadAll: async (scopeInput: WorkspaceScopeLike) => {
    const request = ++loadSequence
    set({ loading: true, loadError: null, loadErrorCause: null })
    try {
      const scope = await resolveScopeLike(typeof scopeInput === 'number' ? scopeInput : { ...scopeInput })
      if (request !== loadSequence) return
      if (!sameWork(get().loadedScope, scope)) set({ references: [], loadedScope: null })
      let references: Reference[] = [], observed = -1
      for (let attempt = 0; attempt < 3; attempt++) {
        observed = writeRevision
        references = await readOwnedRows<Reference>(scope, 'references', { owner: 'work' })
        if (request !== loadSequence) return
        if (observed === writeRevision) break
      }
      if (observed !== writeRevision) throw new SfProjectCopyError("/source_6d43c866734d434486882f5a", '读取期间参考持续变化，请重新读取。')
      if (request === loadSequence) set({ references, loading: false, loadedScope: scope })
    } catch (error) {
      if (request === loadSequence) {
        const failure = error instanceof Error ? error : new SfProjectCopyError('/source_aa9f6e842dda12d1edd7cf9d', '参考读取失败。')
        set({ loading: false, loadError: failure.message, loadErrorCause: failure })
      }
      throw error
    }
  },

  addReference: async (data: CreateReferenceInput, explicitScope?: WorkspaceScope) => {
    const scope = await resolveScope({ projectId: data.projectId,
      ...(explicitScope ? { scope: structuredClone(explicitScope) } : {}) })
    const id = await db.references.add(stampNewReference(data, scope))
    await get().loadAll(explicitScope ? scope : data.projectId)
    return id as number
  },

  updateReference: ((id: number, input: Partial<Reference>, options?: ReferenceAuthorUpdateOptions & { confirmation?: LocalSaveIntentV1 }) => {
    const data = structuredClone(input), expected = structuredClone(options?.expected ?? get().references.find(row => row.id === id))
    const confirmation = options?.confirmation ? structuredClone(options.confirmation) : undefined
    if (confirmation && Dexie.currentTransaction) return Promise.reject(new SfProjectCopyError("/source_a3215ae48c5292f4264c5ff1", '参考保存确认需要独立提交。'))
    const explicitScope = options?.scope ? { ...options.scope } : undefined
    const captured = (async () => {
      if (explicitScope) return resolveScopeLike(explicitScope)
      const row = await db.references.get(id)
      if (!row) throw new SfProjectCopyError("/source_be8d6d734cab8cf1e9a827e4", '参考已删除，输入尚未保存。')
      return resolveScopeLike(row.projectId)
    })()
    void captured.catch(() => undefined)
    return coordinatePendingEditV1({
      key: `reference:${id}`,
      persist: async () => {
        const scope = await captured
        for (const [field, value] of Object.entries(data)) {
          if (!authorFields.has(field) || typeof value !== 'string' || (field === 'type' && !['story', 'style', 'historical'].includes(value))) throw new SfProjectCopyError("/source_9fdf057c1e51681c7e1e6bcf", '参考修改包含身份、分析结果或未登记的作者字段。')
        }
        const proof = confirmation ? recordTextSaveRequestV1('references', id, data, explicitScope, confirmation) : undefined
        let saved = await db.transaction('rw', scopeTransactionTables(...referenceCreationTablesV1(), ...options?.review?.tables ?? []), async transaction => {
          const table = transaction.table<Reference, number>('references'), update = db.references.update.bind(table)
          const current = await table.get(id)
          if (!current || !await assertRecordInScope(scope, 'references', current, { owner: 'work' })) throw new SfProjectCopyError("/source_52f04486e2025932605b7489", '参考不属于当前作品或已删除，输入尚未保存。')
          if (expected && Object.keys(data).some(field => Reflect.get(current, field) !== Reflect.get(expected, field))) throw new SfProjectCopyError("/source_49a5e636ba56e14f7b09ef09", '参考字段已被其他页面修改，输入已保留。')
          if (confirmation) await Dexie.waitFor(assertRecordTextSaveExpectedV1(current, confirmation, transaction))
          if (options?.review) await Dexie.waitFor(options.review.assertBeforeChange(current, transaction))
          if (await update(id, { ...data, updatedAt: Math.max(Date.now(), current.updatedAt + 1) }) !== 1) throw new SfProjectCopyError("/source_7a6d021b59e79d8a7bca1e31", '参考写入0行，输入尚未保存。')
          const actual = await table.get(id)
          if (confirmation && proof) await Dexie.waitFor(recordTextSaveAckV1(actual, confirmation, proof.raw))
          if (!actual || !await assertRecordInScope(scope, 'references', actual, { owner: 'work' })) throw new SfProjectCopyError("/source_65b1b26ca2a3fd83afe358a7", '保存后的参考归属异常，输入已保留。')
          if (options?.review) await Dexie.waitFor(options.review.recordChange(actual, transaction))
          return actual
        })
        const revision = ++writeRevision
        let ack: LocalSaveAckV1 | undefined
        if (confirmation && proof) {
          const actual = await db.references.get(id)
          ack = await recordTextSaveAckV1(actual, confirmation, proof.raw); saved = actual!
        }
        if (revision === writeRevision && sameWork(get().loadedScope, scope)) set({ references: get().references.map(row => row.id === id ? saved : row) })
        return ack
      },
    })
  }) as ReferenceAuthorUpdateV1,

  deleteReference: async (id: number) => {
    const current = get().references.find(r => r.id === id) ?? await db.references.get(id)
    if (!current || !await assertRecordInScope(await resolveScopeLike(current.projectId), 'references', current, { owner: 'work' })) return
    const projectId = await deleteReferenceWithAnalysis(id)
    if (projectId) await get().loadAll(projectId)
  },

  // ── 深度分析相关 ──

  getChunkAnalyses: getReferenceAnalysisRunChunks,
}))
