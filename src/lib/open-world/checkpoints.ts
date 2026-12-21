import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { canonicalProductProductionJsonV2 } from '../product-production/hash'
import {
  branchProductRuntimeSession,
  createProductRuntimeCheckpoint,
  hashProductRuntimeStateV1,
  normalizeProductRuntimeCheckpointPurposeV1,
  parseProductRuntimeState,
  replayProductRuntimeEventsVerifiedAsyncV1,
  updateProductRuntimeSessionHeadV1,
} from '../product/runtime-core'
import type {
  ProductRuntimeCheckpoint,
  ProductRuntimeEvent,
  ProductRuntimeState,
  ProductRuntimeSession,
  TextOpenWorldCheckpointInspectionV1,
  TextOpenWorldRuntimeHeadInspectionV1,
} from '../types'
import { replayTextOpenWorldEventProtocolV1 } from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'
import { scopeTransactionTables } from '../workspace/scope'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_e87cdd14427cbe7ae2110edb", `[text-open-world-checkpoint] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
async function sha256Text(value: string): Promise<string> {
  const digest = crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  const bytes = new Uint8Array(Dexie.currentTransaction ? await Dexie.waitFor(digest) : await digest)
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('')
}
async function eventsFor(session: ProductRuntimeSession, throughSequence = Number.MAX_SAFE_INTEGER): Promise<ProductRuntimeEvent[]> {
  const events = await db.productRuntimeEvents.where('sessionId').equals(session.id!).sortBy('sequence')
  for (const event of events) if (event.projectId !== session.projectId || (event.worldGroupId ?? null) !== (session.worldGroupId ?? null)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_fb2ee26fa5b58f9c721badb8",`事件${sfDetailP0}作用域与Session不一致`,{p0:sfDetailP0}))(sfCopyParameter(event.sequence)))
  return events.filter(event => event.sequence <= throughSequence)
}
function isVNext(state: ProductRuntimeState) { return state.textOpenWorld != null }
async function canonical(session: ProductRuntimeSession, throughSequence = Number.MAX_SAFE_INTEGER, eventSnapshot?: ProductRuntimeEvent[]) {
  const events = eventSnapshot ?? await eventsFor(session, throughSequence)
  const protocol = await replayTextOpenWorldEventProtocolV1(events, session.seed)
  const state = await replayProductRuntimeEventsVerifiedAsyncV1(parseProductRuntimeState(session.initialStateJson), events, throughSequence)
  if (!isVNext(state)) fail(new SfProjectCopyText("/source_9d88a759b025b1c7d26f791a",'Session不是文字开放世界vNext'))
  return { events, protocol, state, stateJson: JSON.stringify(state), stateHash: await hashProductRuntimeStateV1(state) }
}

// Only remember successful read-only inspections, keyed by freshly read raw
// evidence. No cached Session head or checkpoint body is accepted as authority.
// Retain hashes only: large runtime packages and historical states are not kept.
const verifiedCheckpointEvidenceV1 = new Set<string>()
async function checkpointEvidenceKey(snapshot: unknown): Promise<string | null> {
  try {
    // Reject exotic/non-JSON values before memoization, but hash the original
    // bytes rather than the canonical serializer's NFC-normalized strings.
    canonicalProductProductionJsonV2(snapshot)
    return await sha256Text(JSON.stringify(snapshot))
  } catch { return null }
}
function rememberCheckpointEvidence(key: string) {
  verifiedCheckpointEvidenceV1.delete(key)
  verifiedCheckpointEvidenceV1.add(key)
  if (verifiedCheckpointEvidenceV1.size > 64) {
    verifiedCheckpointEvidenceV1.delete(verifiedCheckpointEvidenceV1.values().next().value!)
  }
}

/** Reports why a derived runtime head was ignored instead of silently collapsing every failure into a cache miss. */
export async function inspectTextOpenWorldRuntimeHeadV1(sessionId: number): Promise<TextOpenWorldRuntimeHeadInspectionV1> {
  const session = await db.productRuntimeSessions.get(sessionId)
  if (!session) return { sessionId, latestSequence: 0, code: 'not-vnext', detail: getProjectCopy().text('/source_632c339fcc3c5a8f6366bbdf'), canonicalStateHash: null, cachedStateHash: null, repairable: false }
  let verified: Awaited<ReturnType<typeof canonical>>
  try { verified = await canonical(session) } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause)
    return { sessionId, latestSequence: 0, code: detail.includes('不是文字开放世界vNext') ? 'not-vnext' : 'event-protocol-invalid', detail, canonicalStateHash: null, cachedStateHash: session.runtimeHeadStateHash ?? null, repairable: false }
  }
  const base = { sessionId, latestSequence: verified.state.lastSequence, canonicalStateHash: verified.stateHash, cachedStateHash: session.runtimeHeadStateHash ?? null }
  if (session.runtimeHeadStateJson == null || session.runtimeHeadStateHash == null || session.runtimeHeadSequence == null) return { ...base, code: 'cache-missing', detail: getProjectCopy().text('/source_3b48a6c56137cba9dfe9288b'), repairable: true }
  if (session.runtimeHeadSequence !== verified.state.lastSequence) return { ...base, code: 'cache-sequence-mismatch', detail: getProjectCopy().text('/source_b634f16493d985e3d2d3cd72', { p0: `${(session.runtimeHeadSequence)}`, p1: `${(verified.state.lastSequence)}` }), repairable: true }
  if (!/^[a-f0-9]{64}$/.test(session.runtimeHeadStateHash)) return { ...base, code: 'cache-hash-invalid', detail: getProjectCopy().text('/source_0de9fdd156e8b8e247a520eb'), repairable: true }
  let cached: ProductRuntimeState
  try { cached = parseProductRuntimeState(session.runtimeHeadStateJson) } catch (cause) { return { ...base, code: 'cache-state-invalid', detail: cause instanceof Error ? cause.message : String(cause), repairable: true } }
  const latestTextOpenWorldSequence = [...verified.events].reverse()
    .find(event => event.type.startsWith('text-open-world.'))?.sequence ?? 0
  if (cached.lastSequence !== verified.state.lastSequence
    || cached.textOpenWorld?.lastEventSequence !== latestTextOpenWorldSequence) {
    return { ...base, code: 'cache-sequence-mismatch', detail: getProjectCopy().text('/source_7ff4002372385c0225b537e3'), repairable: true }
  }
  if (await sha256Text(session.runtimeHeadStateJson) !== session.runtimeHeadStateHash) return { ...base, code: 'cache-hash-mismatch', detail: getProjectCopy().text('/source_5fbeebb10b2b1b987b8d4cf2'), repairable: true }
  if (canonicalProductProductionJsonV2(cached) !== canonicalProductProductionJsonV2(verified.state)) return { ...base, code: 'cache-replay-mismatch', detail: getProjectCopy().text('/source_c45f2a1213e5a8b4ea6ad5cd'), repairable: true }
  return { ...base, code: 'valid', detail: getProjectCopy().text('/source_a90c82d22a36b3fcfedd715a'), repairable: false }
}

export interface TextOpenWorldRuntimeHeadRepairAuthorityV1 {
  operationId: string
  signal: AbortSignal
  expectedSequence: number
  expectedStateHash: string
  assertCurrent: (session: ProductRuntimeSession, transaction: Transaction) => Promise<void>
}

export async function writeTextOpenWorldVerifiedRuntimeHeadV1(
  session: ProductRuntimeSession,
  evidence: { events: ProductRuntimeEvent[]; sequence: number; stateJson: string; stateHash: string },
  authority?: TextOpenWorldRuntimeHeadRepairAuthorityV1,
): Promise<void> {
  if (authority && (authority.expectedSequence !== evidence.sequence || authority.expectedStateHash !== evidence.stateHash)) {
    fail(new SfProjectCopyText('/source_d69b66664a520ab6317d26e7', '规范事件结果在修复前已变化，请重试'))
  }
  const tables = [db.productRuntimeSessions, db.productRuntimeEvents]
  await db.transaction('rw', authority ? scopeTransactionTables(...tables) : tables, async transaction => {
    const current = await db.productRuntimeSessions.get(session.id!)
    if (!current || current.projectId !== session.projectId || current.worldId !== session.worldId ||
      current.workId !== session.workId || current.worldGroupId !== session.worldGroupId ||
      current.kind !== session.kind || current.status !== session.status || current.seed !== session.seed ||
      current.productBuildId !== session.productBuildId || current.productReleaseId !== session.productReleaseId ||
      current.runtimeSourceHash !== session.runtimeSourceHash || current.initialStateJson !== session.initialStateJson ||
      current.runtimeHeadSequence !== session.runtimeHeadSequence || current.runtimeHeadStateHash !== session.runtimeHeadStateHash ||
      current.runtimeHeadStateJson !== session.runtimeHeadStateJson) fail(new SfProjectCopyText('/source_a5f0d68bbbf9cc8a6bcf74cb', 'Session在修复期间已变化，请重试'))
    const latest = await eventsFor(current)
    if (JSON.stringify(latest) !== JSON.stringify(evidence.events)) fail(new SfProjectCopyText('/source_dcac3f1f340e101971dc2762', 'Session事件在修复期间已变化，请重试'))
    const abort = () => transaction.abort()
    authority?.signal.addEventListener('abort', abort, { once: true })
    try {
      await authority?.assertCurrent(current, transaction)
      await updateProductRuntimeSessionHeadV1({
        sessionId: session.id!, sequence: evidence.sequence, stateJson: evidence.stateJson,
        stateHash: evidence.stateHash, updatedAt: Date.now(),
        repair: authority && { operationId: authority.operationId, sequence: evidence.sequence, stateHash: evidence.stateHash },
      })
      await authority?.assertCurrent(current, transaction)
    } finally {
      authority?.signal.removeEventListener('abort', abort)
    }
  })
}

export async function repairTextOpenWorldRuntimeHeadV1(
  sessionId: number,
  authority?: TextOpenWorldRuntimeHeadRepairAuthorityV1,
): Promise<TextOpenWorldRuntimeHeadInspectionV1> {
  const session = await db.productRuntimeSessions.get(sessionId); if (!session) fail(new SfProjectCopyText("/source_41f162476025bf86798e3b29",'Session不存在'))
  const verified = await canonical(session)
  await writeTextOpenWorldVerifiedRuntimeHeadV1(session, { ...verified, sequence: verified.state.lastSequence }, authority)
  return inspectTextOpenWorldRuntimeHeadV1(sessionId)
}

export async function inspectTextOpenWorldCheckpointV1(checkpointId: number): Promise<TextOpenWorldCheckpointInspectionV1> {
  const checkpoint = await db.productRuntimeCheckpoints.get(checkpointId)
  if (!checkpoint) return { checkpointId, sessionId: null, throughSequence: null, code: 'checkpoint-missing', detail: getProjectCopy().text('/source_7cb5996e248406d4d1cfcb16'), valid: false }
  const base = { checkpointId, sessionId: checkpoint.sessionId, throughSequence: checkpoint.throughSequence }
  const session = await db.productRuntimeSessions.get(checkpoint.sessionId)
  if (!session) return { ...base, code: 'session-missing', detail: getProjectCopy().text('/source_e65ef0796529da55ad6b5906'), valid: false }
  if (session.projectId !== checkpoint.projectId || (session.worldGroupId ?? null) !== (checkpoint.worldGroupId ?? null)) return { ...base, code: 'scope-mismatch', detail: getProjectCopy().text('/source_6fa5cd1ae4a41ba9da695777'), valid: false }
  if (!/^[a-f0-9]{64}$/.test(checkpoint.stateHash)) return { ...base, code: 'checkpoint-hash-invalid', detail: getProjectCopy().text('/source_8caf41732ab296fda22da4cf'), valid: false }
  let saved: ProductRuntimeState
  try { saved = parseProductRuntimeState(checkpoint.stateJson) } catch (cause) { return { ...base, code: 'checkpoint-state-invalid', detail: cause instanceof Error ? cause.message : String(cause), valid: false } }
  if (!isVNext(saved)) return { ...base, code: 'not-vnext', detail: getProjectCopy().text('/source_8a592f6050d3f5d1e57e4bc0'), valid: false }
  let normalizedPurpose: ReturnType<typeof normalizeProductRuntimeCheckpointPurposeV1>
  try { normalizedPurpose = normalizeProductRuntimeCheckpointPurposeV1(checkpoint) } catch (cause) {
    return { ...base, code: 'checkpoint-purpose-invalid', detail: cause instanceof Error ? cause.message : String(cause), valid: false }
  }
  const { purpose, subjectKey } = normalizedPurpose
  if (purpose === 'combat-retry') {
    const modules = parseTextOpenWorldModulesV1(saved.textOpenWorld!.runtimePackage)
    const encounter = modules.combat.encounters.find(item => item.key === subjectKey)
    if (!encounter || saved.textOpenWorld!.state.combat?.status === 'active' || saved.textOpenWorld!.state.player.health <= 0
      || saved.textOpenWorld!.state.map.currentLocationKey !== encounter.locationKey) {
      return { ...base, code: 'checkpoint-purpose-invalid', detail: getProjectCopy().text('/source_13d6d9b61777443e4a2d90e0'), valid: false }
    }
  }
  if (await sha256Text(checkpoint.stateJson) !== checkpoint.stateHash) return { ...base, code: 'checkpoint-hash-mismatch', detail: getProjectCopy().text('/source_91ea75bc1e49d753054348b6'), valid: false }
  let verified: Awaited<ReturnType<typeof canonical>>
  let evidenceKey: string | null
  const valid = { ...base, code: 'valid' as const, detail: getProjectCopy().text('/source_fb48aed3c9866fcc3e6d4a43'), valid: true }
  try {
    // Read and scope-check the live event rows even on a hit. Include every
    // replay input and the entire checkpoint; append-only future events need
    // not invalidate a previously verified historical prefix.
    const events = await eventsFor(session, checkpoint.throughSequence)
    evidenceKey = await checkpointEvidenceKey({
      checkpoint,
      session: {
        id: session.id, projectId: session.projectId, worldId: session.worldId, workId: session.workId,
        worldGroupId: session.worldGroupId ?? null, kind: session.kind,
        productBuildId: session.productBuildId, productReleaseId: session.productReleaseId,
        runtimeSourceHash: session.runtimeSourceHash, seed: session.seed, initialStateJson: session.initialStateJson,
      },
      events,
    })
    if (evidenceKey !== null && verifiedCheckpointEvidenceV1.has(evidenceKey)) {
      rememberCheckpointEvidence(evidenceKey)
      return valid
    }
    verified = await canonical(session, checkpoint.throughSequence, events)
  } catch (cause) { return { ...base, code: 'event-protocol-invalid', detail: cause instanceof Error ? cause.message : String(cause), valid: false } }
  const latestTextOpenWorldSequence = [...verified.events].reverse()
    .find(event => event.type.startsWith('text-open-world.'))?.sequence ?? 0
  if (saved.lastSequence !== checkpoint.throughSequence
    || saved.textOpenWorld!.lastEventSequence !== latestTextOpenWorldSequence) {
    return { ...base, code: 'checkpoint-sequence-mismatch', detail: getProjectCopy().text('/source_73b4e2d7307944e6537f0497'), valid: false }
  }
  if (verified.protocol.pendingCommandId) return { ...base, code: 'event-protocol-invalid', detail: getProjectCopy().text('/source_cdf43941a70749f34c8b6b7f', { p0: `${(verified.protocol.pendingCommandId)}` }), valid: false }
  if (canonicalProductProductionJsonV2(saved) !== canonicalProductProductionJsonV2(verified.state)) return { ...base, code: 'replay-mismatch', detail: getProjectCopy().text('/source_ab1d84b92ae817df4352c1fd'), valid: false }
  if (evidenceKey !== null) rememberCheckpointEvidence(evidenceKey)
  return valid
}

export async function createTextOpenWorldCheckpointV1(input: {
  sessionId: number
  name: string
  throughSequence?: number
  purpose?: ProductRuntimeCheckpoint['purpose']
  subjectKey?: string | null
}): Promise<ProductRuntimeCheckpoint> {
  const session = await db.productRuntimeSessions.get(input.sessionId); if (!session) fail(new SfProjectCopyText("/source_41f162476025bf86798e3b29",'Session不存在'))
  const latestEvents = await eventsFor(session); const throughSequence = input.throughSequence ?? (latestEvents[latestEvents.length - 1]?.sequence ?? 0)
  const verified = await canonical(session, throughSequence)
  if (verified.protocol.pendingCommandId) fail(((sfDetailP02)=>new SfProjectCopyText("/source_4a16a890bcd95750bfdec9c4",`不能在未终结命令上创建检查点:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(verified.protocol.pendingCommandId)))
  let normalizedPurpose: ReturnType<typeof normalizeProductRuntimeCheckpointPurposeV1>
  try { normalizedPurpose = normalizeProductRuntimeCheckpointPurposeV1(input) } catch (cause) {
    fail(cause instanceof Error ? cause.message : String(cause))
  }
  const { purpose, subjectKey } = normalizedPurpose
  if (purpose === 'combat-retry') {
    const encounterKey = subjectKey ?? fail(new SfProjectCopyText("/source_9835a9340fd6eaa0cf4c3707",'战前重试点缺少encounterKey'))
    const modules = parseTextOpenWorldModulesV1(verified.state.textOpenWorld!.runtimePackage)
    const encounter = modules.combat.encounters.find(item => item.key === encounterKey) ?? fail(((sfDetailP03)=>new SfProjectCopyText("/source_bb4b928ef04076c22c4bc7d9",`战前重试点遭遇不存在:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(encounterKey)))
    const runtime = verified.state.textOpenWorld!.state
    if (runtime.combat?.status === 'active' || runtime.player.health <= 0 || runtime.map.currentLocationKey !== encounter.locationKey) fail(new SfProjectCopyText("/source_c28a524f0a285d83872d455b",'只能在对应遭遇开始前建立战前重试点'))
  }
  const checkpoint = await createProductRuntimeCheckpoint({ ...input, ...normalizedPurpose, throughSequence })
  const inspection = await inspectTextOpenWorldCheckpointV1(checkpoint.id!)
  if (!inspection.valid) fail(((sfDetailP04)=>new SfProjectCopyText("/source_15985646e80138d54c1700fc",`新检查点验证失败:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(inspection.code)))
  return checkpoint
}

/** Idempotently freezes the verified pre-combat state used by encounter retry. */
export async function ensureTextOpenWorldCombatRetryCheckpointV1(input: {
  sessionId: number
  encounterKey: string
  throughSequence?: number
}): Promise<ProductRuntimeCheckpoint> {
  const session = await db.productRuntimeSessions.get(input.sessionId); if (!session) fail(new SfProjectCopyText("/source_41f162476025bf86798e3b29",'Session不存在'))
  const latestEvents = await eventsFor(session)
  const throughSequence = input.throughSequence ?? (latestEvents[latestEvents.length - 1]?.sequence ?? 0)
  const existing = (await db.productRuntimeCheckpoints.where('sessionId').equals(input.sessionId).toArray())
    .find(item => item.throughSequence === throughSequence && item.purpose === 'combat-retry' && item.subjectKey === input.encounterKey)
  if (existing) {
    const inspection = await inspectTextOpenWorldCheckpointV1(existing.id!)
    if (!inspection.valid) fail(((sfDetailP05)=>new SfProjectCopyText("/source_ed466c4af7d0f5e7b9f6779a",`既有战前重试点无效:${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(inspection.code)))
    return existing
  }
  return createTextOpenWorldCheckpointV1({
    sessionId: input.sessionId, throughSequence, purpose: 'combat-retry', subjectKey: input.encounterKey,
    name: getProjectCopy().text('/source_03d27f4bc5b02f7010eab550', { p0: `${(input.encounterKey)}` }),
  })
}

/** A retry preserves the defeated timeline and starts a child branch from the latest verified pre-combat checkpoint. */
export async function retryDefeatedTextOpenWorldCombatV1(input: {
  sessionId: number
  title?: string
  seed?: string
}): Promise<ProductRuntimeSession> {
  const session = await db.productRuntimeSessions.get(input.sessionId); if (!session) fail(new SfProjectCopyText("/source_41f162476025bf86798e3b29",'Session不存在'))
  const current = (await canonical(session)).state.textOpenWorld!
  if (current.state.combat?.status !== 'defeat' || current.state.player.health !== 0) fail(new SfProjectCopyText("/source_1a33652445fc7ec59ce9802d",'只有战败Session可以从战前重试'))
  const encounterKey = current.state.combat.encounterKey
  const candidates = (await db.productRuntimeCheckpoints.where('sessionId').equals(input.sessionId).toArray())
    .filter(item => item.purpose === 'combat-retry' && item.subjectKey === encounterKey)
    .sort((left, right) => right.throughSequence - left.throughSequence || right.createdAt - left.createdAt)
  for (const checkpoint of candidates) {
    const inspection = await inspectTextOpenWorldCheckpointV1(checkpoint.id!)
    if (inspection.valid) return branchTextOpenWorldSessionFromCheckpointV1({
      checkpointId: checkpoint.id!, title: input.title?.trim() || getProjectCopy().text('/source_97a061d3e7079736bbe9814c', { p0: `${(encounterKey)}` }), seed: input.seed,
    })
  }
  fail(((sfDetailP06)=>new SfProjectCopyText("/source_2a3154fe2b8e62881c72c778",`没有可用的战前重试点:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(encounterKey)))
}

/** Branches from a verified historical checkpoint; parent events remain untouched and the child begins at sequence zero. */
export async function branchTextOpenWorldSessionFromCheckpointV1(input: { checkpointId: number; title: string; seed?: string },
  assertCommitAuthority?: (parent: ProductRuntimeSession) => Promise<void>): Promise<ProductRuntimeSession> {
  const inspection = await inspectTextOpenWorldCheckpointV1(input.checkpointId)
  if (!inspection.valid || inspection.sessionId == null || inspection.throughSequence == null) fail(((sfDetailP07)=>new SfProjectCopyText("/source_c8d7dcffd773a50704c04391",`检查点不可用于分支:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(inspection.code)))
  const child = await branchProductRuntimeSession({ parentSessionId: inspection.sessionId, throughSequence: inspection.throughSequence,
    title: input.title, seed: input.seed }, assertCommitAuthority)
  // The shared transaction verifies the frozen parent prefix and commits this
  // child's lineage atomically. Another page may append a valid parent suffix
  // after that commit; the global event count cannot attribute it to this fork.
  const childState = parseProductRuntimeState(child.initialStateJson)
  if (!childState.textOpenWorld || childState.lastSequence !== 0 || childState.textOpenWorld.lastEventSequence !== 0 || childState.textOpenWorld.protocol.pendingCommandId) fail(new SfProjectCopyText("/source_fc56080d338b30de75ae628e",'子分支vNext初态没有正确重基线'))
  return child
}
