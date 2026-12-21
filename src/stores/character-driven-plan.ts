import type { LangCode } from '../i18n/catalog'
import { LocalizedDomainError } from '../i18n/domain-error'
import { getProjectCopy } from '../i18n/project-copy-browser'
import { getLang } from '../i18n'
import { outlineRulesUiTranslator, OutlineRulesUiErrorV1 } from '../i18n/outline-rules-ui-source'
import { create } from 'zustand'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import type {
  CharacterDrivenPlan,
  CharacterDrivenPlanArc,
  CharacterDrivenPlotVolume,
  Work,
} from '../lib/types'
import {
  parseCharacterDrivenPlanArcs,
  parseCharacterDrivenPlotVolumes,
  stringifyCharacterDrivenPlanArcs,
  stringifyCharacterDrivenPlotVolumes,
} from '../lib/types'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScope,
  resolveScopeLike,
  scopeTransactionTables,
  stampNewRecord,
  type WorkspaceScopeLike,
} from '../lib/workspace/scope'
import type { WorkspaceScope } from '../lib/types/world-ownership'
import { coordinatePendingEditV1 } from '../lib/authoring/pending-edit-coordinator'
import { assertCharacterDrivenInputSourceV1, assertCharacterDrivenInputExpectedV1, assertCharacterDrivenInputWrittenV1, type CharacterDrivenInputSaveV1 } from '../lib/authoring/character-driven-input-save'

export interface CharacterDrivenPlanWriteAuthorityV1 {
  scope: WorkspaceScope
  assertCurrent(transaction: Transaction): Promise<void>
  record(recordId: number | null, transaction: Transaction): Promise<void>
}

interface SavePlanInputs {
  (id: number, input: { arcs: CharacterDrivenPlanArc[]; userHint: string }): Promise<void>
  (id: number, input: { arcs: CharacterDrivenPlanArc[]; userHint: string }, confirmation: CharacterDrivenInputSaveV1, authority?: CharacterDrivenPlanWriteAuthorityV1): Promise<CharacterDrivenPlan>
}

interface CharacterDrivenPlanStore {
  plans: CharacterDrivenPlan[]
  currentPlanId: number | null
  activePlanId: number | null
  loading: boolean
  loadedScope: WorkspaceScope | null

  loadAll: (scope: WorkspaceScopeLike) => Promise<void>
  selectPlan: (id: number | null) => void
  createPlan: (projectId: number, name?: string, authority?: CharacterDrivenPlanWriteAuthorityV1) => Promise<number>
  copyAsNewVersion: (id: number, authority?: CharacterDrivenPlanWriteAuthorityV1) => Promise<number>
  renamePlan: (id: number, name: string, authority?: CharacterDrivenPlanWriteAuthorityV1) => Promise<void>
  saveInputs: SavePlanInputs
  saveGenerated: (id: number, volumes: CharacterDrivenPlotVolume[]) => Promise<void>
  markAdopted: (id: number) => Promise<void>
  setActivePlan: (projectId: number, id: number | null, authority?: CharacterDrivenPlanWriteAuthorityV1) => Promise<void>
  deletePlan: (id: number, authority?: CharacterDrivenPlanWriteAuthorityV1) => Promise<void>
}

const now = () => Date.now()
let loadSequence = 0, inputWriteRevision = 0
const sameWork = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId

function updatedPlan(
  plan: CharacterDrivenPlan,
  patch: Partial<CharacterDrivenPlan>,
): CharacterDrivenPlan {
  return { ...plan, ...patch }
}

async function resolveOwnedPlan(id: number, frozenScope?: WorkspaceScope): Promise<{
  plan: CharacterDrivenPlan
  scope: WorkspaceScope
} | null> {
  const existingRecord = await db.characterDrivenPlans.get(id)
  if (!existingRecord) return null
  const scope = await resolveScopeLike(frozenScope ?? existingRecord.projectId)
  const plan = await db.characterDrivenPlans.get(id)
  if (!plan || !await assertRecordInScope(scope, 'characterDrivenPlans', plan, { owner: 'work' })) return null
  return { plan, scope }
}

const planWriteMessages = {
  unavailable: (locale: LangCode) => getProjectCopy(locale).text('/source_c8382e9ec45012194a7eb98e'),
  renameWrite: (locale: LangCode) => getProjectCopy(locale).text('/source_c5eb16f8a002093b2e222123'),
  renameReadback: (locale: LangCode) => getProjectCopy(locale).text('/source_a67a3c6800bced1f1f1d2bff'),
  scopeMismatch: (locale: LangCode) => getProjectCopy(locale).text('/source_9a8aa3ab7e487253442f484a'),
  activationReadback: (locale: LangCode) => getProjectCopy(locale).text('/source_4a932cc09d059b4ad12be641'),
  childCleanup: (locale: LangCode) => getProjectCopy(locale).text('/source_e3138e2ebbcfa81b67c6b3ab'),
  activePlanCleanup: (locale: LangCode) => getProjectCopy(locale).text('/source_ea929c8718645beeeb2909fb'),
  deleteReadback: (locale: LangCode) => getProjectCopy(locale).text('/source_2a5f02a148ce65b63f28ad5b'),
}

// Keep the failure identifiable when a pending operation spans a language change.
class PlanWriteError extends LocalizedDomainError {
  constructor(readonly reason: keyof typeof planWriteMessages) {
    super(planWriteMessages[reason](getLang()))
  }
  formatNative(locale: LangCode) { return planWriteMessages[this.reason](locale) }
}

type PlanTable = typeof db.characterDrivenPlans

async function requireNativePlan(scope: WorkspaceScope, table: PlanTable, id: number) {
  const plan = await table.get(id)
  if (!plan || !await assertRecordInScope(scope, 'characterDrivenPlans', plan, { owner: 'work' })) throw new PlanWriteError('unavailable')
  return { ...plan, id }
}

async function commitPlanEdit<T>(scope: WorkspaceScope, authority: CharacterDrivenPlanWriteAuthorityV1 | undefined,
  write: (table: PlanTable, transaction: Transaction) => Promise<{ recordId: number | null; value: T }>) {
  const tables = scopeTransactionTables(db.characterDrivenPlans, ...(authority ? [db.snapshots] : []))
  return db.transaction('rw', tables, transaction => Dexie.waitFor((async () => {
    await resolveScope({ scope }, transaction)
    if (authority) await authority.assertCurrent(transaction)
    const result = await write(transaction.table(db.characterDrivenPlans.name), transaction)
    if (authority) await authority.record(result.recordId, transaction)
    return result.value
  })()))
}

export const useCharacterDrivenPlanStore = create<CharacterDrivenPlanStore>((set, get) => ({
  plans: [],
  currentPlanId: null,
  activePlanId: null,
  loading: false,
  loadedScope: null,

  loadAll: async (scopeInput) => {
    const request = ++loadSequence
    set({ loading: true })
    try {
    const scope = await resolveReadScopeLike(typeof scopeInput === 'number' ? scopeInput : { ...scopeInput })
    let plans: CharacterDrivenPlan[] = [], observed = -1, work: Work | undefined
    for (let attempt = 0; attempt < 3; attempt++) {
      observed = inputWriteRevision
      ;[plans, work] = await Promise.all([readOwnedRows<CharacterDrivenPlan>(scope, 'characterDrivenPlans', { owner: 'work' }), db.works.get(scope.workId)])
      if (request !== loadSequence) return
      if (observed === inputWriteRevision) break
    }
    if (observed !== inputWriteRevision) throw new OutlineRulesUiErrorV1('errorPlanReadChanged')
    if (request !== loadSequence) return
    plans.sort((left, right) => right.updatedAt - left.updatedAt)
    const current = get().currentPlanId
    const activeCandidate = work?.activeCharacterDrivenPlanId
    const active = plans.some(plan => plan.id === activeCandidate)
      ? activeCandidate ?? null
      : null
    set({
      plans,
      currentPlanId: plans.some(plan => plan.id === current)
        ? current
        : (active ?? plans[0]?.id ?? null),
      activePlanId: active,
      loading: false,
      loadedScope: scope,
    })
    } catch (cause) { if (request === loadSequence) set({ loading: false }); throw cause }
  },

  selectPlan: id => set({ currentPlanId: id }),

  createPlan: async (projectId, name, authority) => {
    const locale = getLang()
    const scope = await resolveScope({ projectId, scope: authority?.scope })
    const plan = await commitPlanEdit(scope, authority, async table => {
      const timestamp = now()
      const plans = await table.where('projectId').equals(scope.projectId).toArray()
      const owned = await Promise.all(plans.map(row => assertRecordInScope(scope, 'characterDrivenPlans', row, { owner: 'work' })))
      const id = await table.add(stampNewRecord(scope, 'characterDrivenPlans', {
        projectId, name: name?.trim() || outlineRulesUiTranslator(locale)('defaultPlan', { number: String(owned.filter(Boolean).length + 1) }),
        arcs: '[]', userHint: '', generatedVolumes: '[]', status: 'draft', version: 1, parentPlanId: null,
        createdAt: timestamp, updatedAt: timestamp,
      } as CharacterDrivenPlan, { owner: 'work' })) as number
      return { recordId: id, value: await requireNativePlan(scope, table, id) }
    })
    if (!authority || sameWork(get().loadedScope, scope)) set({ plans: [plan, ...get().plans], currentPlanId: plan.id })
    return plan.id
  },

  copyAsNewVersion: async (id, authority) => {
    const resolved = await resolveOwnedPlan(id, authority?.scope)
    if (!resolved?.plan.id) throw new OutlineRulesUiErrorV1('errorPlanSource')
    const { scope } = resolved
    const clone = await commitPlanEdit(scope, authority, async table => {
      const source = await requireNativePlan(scope, table, id)
      const timestamp = now(), version = Math.max(1, source.version) + 1
      const newId = await table.add(stampNewRecord(scope, 'characterDrivenPlans', {
        ...source, id: undefined, ragDocumentId: undefined, name: getProjectCopy().text('/source_62b47175d8212b5768089549', { p0: `${(source.name)}`, p1: `${(version)}` }),
        arcs: stringifyCharacterDrivenPlanArcs(parseCharacterDrivenPlanArcs(source.arcs)),
        generatedVolumes: stringifyCharacterDrivenPlotVolumes(parseCharacterDrivenPlotVolumes(source.generatedVolumes)),
        status: source.status === 'adopted' ? 'generated' : source.status,
        version, parentPlanId: id, createdAt: timestamp, updatedAt: timestamp,
      } as CharacterDrivenPlan, { owner: 'work' })) as number
      return { recordId: newId, value: await requireNativePlan(scope, table, newId) }
    })
    if (!authority || sameWork(get().loadedScope, scope)) set({ plans: [clone, ...get().plans], currentPlanId: clone.id })
    return clone.id
  },

  renamePlan: async (id, name, authority) => {
    const trimmed = name.trim()
    if (!trimmed) return
    const resolved = await resolveOwnedPlan(id, authority?.scope)
    if (!resolved) {
      if (authority) throw new PlanWriteError('unavailable')
      return
    }
    const { scope } = resolved
    const actual = await commitPlanEdit(scope, authority, async table => {
      await requireNativePlan(scope, table, id)
      if (await table.update(id, { name: trimmed, updatedAt: now() }) !== 1) throw new PlanWriteError('renameWrite')
      const saved = await requireNativePlan(scope, table, id)
      if (saved.name !== trimmed) throw new PlanWriteError('renameReadback')
      return { recordId: id, value: saved }
    })
    if (!authority || sameWork(get().loadedScope, scope)) set({ plans: get().plans.map(plan => plan.id === id ? actual : plan) })
  },

  saveInputs: ((id: number, payload: { arcs: CharacterDrivenPlanArc[]; userHint: string }, confirmation?: CharacterDrivenInputSaveV1,
    authority?: CharacterDrivenPlanWriteAuthorityV1) => {
    const input = structuredClone(payload), proof = confirmation ? structuredClone(confirmation) : undefined
    const selected = proof ? resolveScopeLike(proof.scope) : resolveOwnedPlan(id).then(resolved => {
      if (!resolved) throw new OutlineRulesUiErrorV1('errorPlanOwner')
      return resolved.scope
    })
    void selected.catch(() => undefined)
    return coordinatePendingEditV1({ key: `character-driven-inputs:${id}`, persist: async () => {
      const scope = await selected
      if (authority && (!proof || !sameWork(authority.scope, scope))) throw new PlanWriteError('scopeMismatch')
      const parsed = parseCharacterDrivenPlanArcs(input.arcs)
      if (typeof input.userHint !== 'string') throw new OutlineRulesUiErrorV1('errorAuthorText')
      const tables = scopeTransactionTables(db.characterDrivenPlans, db.characters, ...(authority ? [db.snapshots] : []))
      const saved = await db.transaction('rw', tables, transaction => Dexie.waitFor((async () => {
        await resolveScope({ scope }, transaction)
        if (authority) await authority.assertCurrent(transaction)
        const table = transaction.table<CharacterDrivenPlan, number>('characterDrivenPlans')
        const current = await requireNativePlan(scope, table, id)
        if (proof) { await assertCharacterDrivenInputSourceV1(current, scope); assertCharacterDrivenInputExpectedV1(current, proof.expected) }
        const characters = await transaction.table('characters').where('projectId').equals(scope.projectId).toArray()
        const validCharacterIds = new Set<number>()
        for (const character of characters) if (await assertRecordInScope(scope, 'characters', character, { owner: 'world' })) validCharacterIds.add(character.id)
        const normalizedArcs = parsed.map(arc => ({ ...arc,
          characterId: arc.characterId != null && validCharacterIds.has(arc.characterId) ? arc.characterId : null }))
        const patch: Partial<CharacterDrivenPlan> = { arcs: stringifyCharacterDrivenPlanArcs(normalizedArcs), userHint: input.userHint,
          status: 'draft', updatedAt: Math.max(now(), current.updatedAt + 1) }
        if (await db.characterDrivenPlans.update.bind(table)(id, patch) !== 1) throw new OutlineRulesUiErrorV1('errorPlanWriteNone')
        const actual = await requireNativePlan(scope, table, id)
        assertCharacterDrivenInputWrittenV1(actual, current, normalizedArcs, input.userHint)
        if (authority) await authority.record(id, transaction)
        return actual
      })()))
      const revision = ++inputWriteRevision
      let actual: CharacterDrivenPlan
      try {
        const read = await db.characterDrivenPlans.get(id)
        if (!read || !await assertRecordInScope(scope, 'characterDrivenPlans', read, { owner: 'work' })) throw new OutlineRulesUiErrorV1('errorPlanReadbackOwner')
        assertCharacterDrivenInputWrittenV1(read, saved, parseCharacterDrivenPlanArcs(saved.arcs), input.userHint)
        actual = read
      } catch (cause) {
        throw Object.assign(new OutlineRulesUiErrorV1('errorPlanReadback', cause), { cause, committedCharacterDrivenInputsV1: saved })
      }
      if ((sameWork(get().loadedScope, scope) || !get().loadedScope && get().plans.some(plan => plan.id === id && Reflect.get(plan, 'workId') === scope.workId))
        && revision === inputWriteRevision) set({ plans: get().plans.map(plan => plan.id === id ? actual : plan) })
      return proof ? actual : undefined
    } })
  }) as SavePlanInputs,

  saveGenerated: async (id, volumes) => {
    if (!await resolveOwnedPlan(id)) throw new OutlineRulesUiErrorV1('errorPlanOwner')
    const parsed = parseCharacterDrivenPlotVolumes(volumes)
    if (parsed.length === 0) throw new OutlineRulesUiErrorV1('errorPlanNoVolumes')
    const patch: Partial<CharacterDrivenPlan> = {
      generatedVolumes: stringifyCharacterDrivenPlotVolumes(parsed),
      status: 'generated',
      updatedAt: now(),
    }
    await db.characterDrivenPlans.update(id, patch)
    set({ plans: get().plans.map(plan => plan.id === id ? updatedPlan(plan, patch) : plan) })
  },

  markAdopted: async (id) => {
    if (!await resolveOwnedPlan(id)) return
    const patch: Partial<CharacterDrivenPlan> = { status: 'adopted', updatedAt: now() }
    await db.characterDrivenPlans.update(id, patch)
    set({ plans: get().plans.map(plan => plan.id === id ? updatedPlan(plan, patch) : plan) })
  },

  setActivePlan: async (projectId, id, authority) => {
    const scope = await resolveScope({ projectId, scope: authority?.scope })
    await commitPlanEdit(scope, authority, async (table, transaction) => {
      if (id != null) await requireNativePlan(scope, table, id)
      const works = transaction.table<Work, number>('works')
      if (await works.update(scope.workId, { activeCharacterDrivenPlanId: id, updatedAt: now() }) !== 1
        || (await works.get(scope.workId))?.activeCharacterDrivenPlanId !== id) throw new PlanWriteError('activationReadback')
      return { recordId: id, value: undefined }
    })
    if (!authority || sameWork(get().loadedScope, scope)) set({ activePlanId: id })
  },

  deletePlan: async (id, authority) => {
    const resolved = await resolveOwnedPlan(id, authority?.scope)
    if (!resolved?.plan.id) {
      if (authority) throw new PlanWriteError('unavailable')
      return
    }
    const { scope } = resolved
    const updatedAt = now()
    await commitPlanEdit(scope, authority, async (table, transaction) => {
      await requireNativePlan(scope, table, id)
      const candidates = await table.where('projectId').equals(scope.projectId).filter(row => row.parentPlanId === id).toArray()
      const owned = await Promise.all(candidates.map(row => assertRecordInScope(scope, 'characterDrivenPlans', row, { owner: 'work' })))
      const children = candidates.filter((row, index) => row.id != null && owned[index])
      if (children.length) {
        if (await table.bulkUpdate(children.map(row => ({ key: row.id!, changes: { parentPlanId: null, updatedAt } }))) !== children.length) {
          throw new PlanWriteError('childCleanup')
        }
      }
      const works = transaction.table<Work, number>('works')
      if ((await works.get(scope.workId))?.activeCharacterDrivenPlanId === id) {
        if (await works.update(scope.workId, { activeCharacterDrivenPlanId: null, updatedAt }) !== 1) throw new PlanWriteError('activePlanCleanup')
      }
      await table.delete(id)
      if (await table.get(id)) throw new PlanWriteError('deleteReadback')
      return { recordId: id, value: undefined }
    })
    if (authority && !sameWork(get().loadedScope, scope)) return
    const remaining = get().plans.filter(item => item.id !== id)
      .map(item => item.parentPlanId === id ? updatedPlan(item, { parentPlanId: null, updatedAt }) : item)
    set({ plans: remaining, currentPlanId: get().currentPlanId === id ? remaining[0]?.id ?? null : get().currentPlanId,
      activePlanId: get().activePlanId === id ? null : get().activePlanId })
  },
}))
