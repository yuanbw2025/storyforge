import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import {
  branchProductRuntimeSession,
  createProductRuntimeCheckpoint,
  deleteProductRuntimeSession,
  hashProductRuntimeStateV1,
  normalizeProductRuntimeCheckpointPurposeV1,
  parseProductRuntimeState,
  replayProductRuntimeEventsVerifiedAsyncV1,
  verifyFormalRuntimeSourceV1,
  verifyProductRuntimeCheckpoint,
} from '../product/runtime-core'
import type {
  ProductRuntimeCheckpoint,
  ProductRuntimeCheckpointPurposeV1,
  ProductRuntimeEvent,
  ProductRuntimeSession,
  ProductRuntimeState,
  WorkspaceScope,
  TextOpenWorldRuntimeHeadInspectionV1,
} from '../types'
import { resolveScope, scopeTransactionTables } from '../workspace/scope'
import {
  branchTextOpenWorldSessionFromCheckpointV1,
  inspectTextOpenWorldCheckpointV1,
  inspectTextOpenWorldRuntimeHeadV1,
  repairTextOpenWorldRuntimeHeadV1,
  writeTextOpenWorldVerifiedRuntimeHeadV1,
  type TextOpenWorldRuntimeHeadRepairAuthorityV1,
} from './checkpoints'
import {
  parseTextOpenWorldEffectsAppliedEventPayloadV1,
  replayTextOpenWorldEventProtocolV1,
} from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'
import { verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'

export const TEXT_OPEN_WORLD_MANUAL_SAVE_LIMIT_V1 = 20
export const TEXT_OPEN_WORLD_AUTOMATIC_SAVE_LIMIT_V1 = 8

const AUTOMATIC_PURPOSES = new Set<ProductRuntimeCheckpointPurposeV1>(['autosave', 'milestone'])
const REPAIRABLE_CHECKPOINT_CODES = new Set([
  'checkpoint-hash-invalid',
  'checkpoint-state-invalid',
  'checkpoint-hash-mismatch',
  'checkpoint-sequence-mismatch',
  'replay-mismatch',
])

export interface TextOpenWorldSaveOwnerV1 {
  scope: WorkspaceScope
  worldGroupId: number | null
}

export interface TextOpenWorldPlayerSaveSummaryV1 {
  runtimeFormat: 'vnext' | 'legacy'
  level: number | null
  locationLabel: string | null
  regionLabel: string | null
  mainlineLabel: string
  worldTimeLabel: string
  presentation?: { mainline: string | SfProjectCopyText; worldTime: SfProjectCopyText }
}

/** Local operation keys for commands. Player UI must never render these values. */
export interface TextOpenWorldSaveActionIdentityV1 {
  sessionId: number
}

export interface TextOpenWorldCheckpointActionIdentityV1 extends TextOpenWorldSaveActionIdentityV1 {
  checkpointId: number
}

export interface TextOpenWorldPlayerCheckpointV1 {
  /** Presentation-only identity. It must not be used to route mutations. */
  uiId: string
  actionIdentity: TextOpenWorldCheckpointActionIdentityV1
  name: string
  purpose: ProductRuntimeCheckpointPurposeV1 | 'invalid'
  purposeLabel: string
  createdAt: number
  summary: TextOpenWorldPlayerSaveSummaryV1 | null
  health: 'available' | 'repairable' | 'damaged'
  healthLabel: string
  presentation?: { purpose: SfProjectCopyText; health: SfProjectCopyText }
  repairable: boolean
  /** True only when the verified checkpoint has already crossed the ending boundary. */
  terminal?: boolean
}

export interface TextOpenWorldPlayerSaveBranchV1 {
  uiId: string
  actionIdentity: TextOpenWorldSaveActionIdentityV1
  title: string
  statusLabel: string
  relationship: 'root' | 'child' | 'orphaned-parent'
  relationshipLabel: string
  parentTitle: string | null
  depth: number
  isCurrent: boolean
  updatedAt: number
  runtimeFormat: 'vnext' | 'legacy' | 'unknown'
  summary: TextOpenWorldPlayerSaveSummaryV1 | null
  runtimeHealth: 'available' | 'repairable' | 'damaged'
  runtimeHealthLabel: string
  presentation?: { status: SfProjectCopyText; relationship: SfProjectCopyText; health: SfProjectCopyText }
  runtimeRepairable: boolean
  /** Completed timelines stay readable but cannot branch from their current terminal head. */
  terminal?: boolean
  manualSlots: { used: number; limit: number; remaining: number }
  checkpoints: TextOpenWorldPlayerCheckpointV1[]
}

export interface TextOpenWorldPlayerSaveGroupV1 {
  uiId: string
  title: string
  versionLabel: string
  sourceKind: '正式发布' | '制作预览'
  presentation?: { version: SfProjectCopyText; source: SfProjectCopyText }
  branchCount: number
  branches: TextOpenWorldPlayerSaveBranchV1[]
}

export interface TextOpenWorldPlayerSavesProjectionV1 {
  groups: TextOpenWorldPlayerSaveGroupV1[]
  totalBranches: number
  totalCheckpoints: number
}

export interface TextOpenWorldAutomaticSaveReconcileResultV1 {
  candidateCount: number
  createdCount: number
  retainedCount: number
  prunedCount: number
  damagedCount: number
}

interface ResolvedOwnerV1 extends WorkspaceScope {
  worldGroupId: number | null
}

interface CanonicalBoundaryV1 {
  session: ProductRuntimeSession
  events: ProductRuntimeEvent[]
  state: ProductRuntimeState
  throughSequence: number
  runtimeFormat: 'vnext' | 'legacy'
}

interface AutomaticSaveCandidateV1 {
  purpose: 'autosave' | 'milestone'
  throughSequence: number
  subjectKey: string | null
  name: string
  createdAt: number
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_d3d41b2116d5b586e71b648b", `[text-open-world-player-saves] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function normalizedPurpose(checkpoint: ProductRuntimeCheckpoint): ProductRuntimeCheckpointPurposeV1 | 'invalid' {
  try { return normalizeProductRuntimeCheckpointPurposeV1(checkpoint).purpose } catch { return 'invalid' }
}

function snapshotJson(value: unknown): string {
  return JSON.stringify(value)
}

function trimLabel(value: unknown, fallback: string, maximum = 200): string {
  const normalized = (typeof value === 'string' ? value : '').trim().normalize('NFC') || fallback
  return normalized.length <= maximum ? normalized : `${normalized.slice(0, maximum - 1)}…`
}

async function resolveOwner(owner: TextOpenWorldSaveOwnerV1): Promise<ResolvedOwnerV1> {
  const scope = await resolveScope({ scope: owner.scope })
  if (owner.worldGroupId != null && (!Number.isSafeInteger(owner.worldGroupId) || owner.worldGroupId < 1)) {
    fail(new SfProjectCopyText("/source_988631efd13a559439be2b4d",'worldGroupId无效'))
  }
  return { ...scope, worldGroupId: owner.worldGroupId ?? null }
}

function sessionMatchesOwner(session: ProductRuntimeSession, owner: ResolvedOwnerV1): boolean {
  return session.projectId === owner.projectId
    && session.worldId === owner.worldId
    && session.workId === owner.workId
    && (session.worldGroupId ?? null) === owner.worldGroupId
    && session.kind === 'text-open-world'
}

function assertSessionMatchesOwner(session: ProductRuntimeSession | undefined, owner: ResolvedOwnerV1): asserts session is ProductRuntimeSession {
  if (!session || !sessionMatchesOwner(session, owner)) {
    fail(new SfProjectCopyText("/source_db2006f1ff44443b6b87a7d7",'只能操作当前World/Work和世界分组内的文字开放世界存档'))
  }
}

async function ownedSession(owner: ResolvedOwnerV1, sessionId: number): Promise<ProductRuntimeSession> {
  if (!Number.isSafeInteger(sessionId) || sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  const session = await db.productRuntimeSessions.get(sessionId)
  assertSessionMatchesOwner(session, owner)
  return session
}

async function sessionSourceIsVerifiedForProjection(session: ProductRuntimeSession): Promise<boolean> {
  try {
    const formal = await verifyFormalRuntimeSourceV1(session, ['text-open-world'])
    const initialState = parseProductRuntimeState(session.initialStateJson)
    if (formal.packageHash !== session.runtimeSourceHash
      || initialState.narrative?.version !== 2
      || initialState.narrative.contentHash !== formal.packageHash) return false
    if (initialState.textOpenWorld) await verifyTextOpenWorldVNextSessionBindingV1(session)
    return true
  } catch {
    return false
  }
}

async function assertVerifiedFormalPlayerSaveSession(session: ProductRuntimeSession): Promise<void> {
  if (session.productReleaseId == null || session.productBuildId != null) {
    fail(new SfProjectCopyText("/source_7b0a2e211f921efd9cf7a878",'制作预览不提供正式手动存档或时间线分支；请先发布Release'))
  }
  if (!await sessionSourceIsVerifiedForProjection(session)) {
    fail(new SfProjectCopyText("/source_25e8942d916996b1b90024c8",'存档冻结Release无法核验；请保留原记录并返回游戏库诊断'))
  }
}

async function eventsFor(session: ProductRuntimeSession, throughSequence = Number.MAX_SAFE_INTEGER): Promise<ProductRuntimeEvent[]> {
  const events = (await db.productRuntimeEvents.where('sessionId').equals(session.id!).sortBy('sequence'))
    .filter(event => event.sequence <= throughSequence)
  events.forEach(event => {
    if (event.projectId !== session.projectId
      || (event.worldGroupId ?? null) !== (session.worldGroupId ?? null)) {
      fail(new SfProjectCopyText("/source_b87bb8d04ed3bbffba645505",'Session事件作用域不一致'))
    }
  })
  return events
}

async function canonicalBoundary(
  session: ProductRuntimeSession,
  throughSequence?: number,
): Promise<CanonicalBoundaryV1> {
  const allEvents = await eventsFor(session)
  const latestSequence = allEvents[allEvents.length - 1]?.sequence ?? 0
  const boundary = throughSequence ?? latestSequence
  if (!Number.isSafeInteger(boundary) || boundary < 0 || boundary > latestSequence) fail(new SfProjectCopyText("/source_60cd1261deefdaab3515e2c8",'存档事件位置无效'))
  const events = allEvents.filter(event => event.sequence <= boundary)
  const initialState = parseProductRuntimeState(session.initialStateJson)
  const runtimeFormat = initialState.textOpenWorld ? 'vnext' : 'legacy'
  if (runtimeFormat === 'vnext') {
    const protocol = await replayTextOpenWorldEventProtocolV1(events, session.seed)
    if (protocol.pendingCommandId) fail(new SfProjectCopyText("/source_fc7454c5d07f5ab42467b58f",'不能在未终结命令上建立或修复存档'))
  }
  const state = await replayProductRuntimeEventsVerifiedAsyncV1(initialState, events, boundary)
  if (state.lastSequence !== boundary) fail(new SfProjectCopyText("/source_0124f16098a6dae40d32fd2e",'规范事件与共享运行投影序号不一致'))
  if (runtimeFormat === 'vnext') {
    const latestTextOpenWorldSequence = [...events].reverse()
      .find(event => event.type.startsWith('text-open-world.'))?.sequence ?? 0
    if (!state.textOpenWorld || state.textOpenWorld.lastEventSequence !== latestTextOpenWorldSequence) {
      fail(new SfProjectCopyText("/source_dd6bf5121b57d1d744d2b8b8",'规范事件与文字开放世界投影序号不一致'))
    }
  }
  return { session, events, state, throughSequence: boundary, runtimeFormat }
}

function worldTimeLabel(state: ProductRuntimeState): SfProjectCopyText {
  const projection = state.textOpenWorld!
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const worldMinute = projection.state.time.worldMinute
  const minuteInDay = worldMinute % modules['time-weather'].minutesPerDay
  const period = modules['time-weather'].timePeriods.find(candidate => (
    minuteInDay >= candidate.startMinute && minuteInDay < candidate.endMinute
  ))
  const day = Math.floor(worldMinute / modules['time-weather'].minutesPerDay) + 1
  const suffix = period ? ` · ${period.label}` : ''
  return new SfProjectCopyText('/source_967bdb13a22878b682b0e220', `第 ${day} 天${suffix}`, { p0: day, p1: suffix })
}

function vNextSummary(state: ProductRuntimeState): TextOpenWorldPlayerSaveSummaryV1 {
  const projection = state.textOpenWorld ?? fail(new SfProjectCopyText("/source_daee00dbcecd0229add00092",'存档不包含文字开放世界状态'))
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const location = modules.world.locations.find(candidate => candidate.key === projection.state.map.currentLocationKey)
    ?? fail(new SfProjectCopyText("/source_b6ae44f54788c8a69da11af3",'当前地点不存在于冻结发布'))
  const region = modules.world.regions.find(candidate => candidate.key === location.regionKey)
    ?? fail(new SfProjectCopyText("/source_90725c0e7a012ddb22bfe194",'当前地区不存在于冻结发布'))
  const mainlineCandidates = modules.quests.quests.flatMap(definition => {
    if (definition.type !== 'mainline') return []
    const instance = Object.values(projection.state.quests.instancesByKey)
      .find(candidate => candidate.definitionKey === definition.key)
    if (!instance || ['locked', 'available'].includes(instance.status)) return []
    const stage = instance.currentStageKey == null
      ? null
      : modules.quests.stages.find(candidate => candidate.key === instance.currentStageKey) ?? null
    const rank = instance.status === 'active' ? 4
      : instance.status === 'suspended' ? 3
        : instance.status === 'accepted' || instance.status === 'revealed' ? 2
          : instance.status === 'completed' ? 1 : 0
    const title = definition.title
    const label = instance.status === 'completed'
      ? new SfProjectCopyText('/source_06eb379c032827e217771539', `${title} · 已完成`, { p0: title })
      : stage ? `${title} · ${stage.title}` : new SfProjectCopyText('/source_e1bd58c24d29c57f64566f76', `${title} · 待继续`, { p0: title })
    return [{ rank, label }]
  }).sort((left, right) => right.rank - left.rank)
  const mainline = mainlineCandidates[0]?.label ?? new SfProjectCopyText('/source_e274693c7bc55450fc64d144', '主线尚未揭示')
  const worldTime = worldTimeLabel(state)
  return {
    runtimeFormat: 'vnext',
    level: projection.state.player.level,
    locationLabel: location.title,
    regionLabel: region.title,
    mainlineLabel: String(mainline),
    worldTimeLabel: String(worldTime),
    presentation: { mainline, worldTime },
  }
}

function playerSafeSummary(state: ProductRuntimeState): TextOpenWorldPlayerSaveSummaryV1 {
  if (state.textOpenWorld) return vNextSummary(state)
  const narrative = state.narrative
  const currentNode = narrative?.currentNodeKey == null
    ? null
    : narrative.nodes.find(node => node.key === narrative.currentNodeKey) ?? null
  const currentTitle = currentNode && (trimLabel(currentNode.title, '') || new SfProjectCopyText('/source_ae0561829c6ad56a115934f1', '未命名剧情'))
  const mainline = currentTitle != null
    ? new SfProjectCopyText('/source_3fc03049b6cac9f40490530e', `当前剧情 · ${currentTitle}`, { p0: currentTitle })
    : narrative?.completed
      ? new SfProjectCopyText('/source_082cdab7d3ec3c7ec404ee48', '故事已完成')
      : new SfProjectCopyText('/source_b3726c98f68cf3728c9f73b2', '旧版剧情进度可读取')
  const worldTime = new SfProjectCopyText('/source_0681ca203fc5c44471144670', `运行时钟 ${state.clock}`, { p0: state.clock })
  return {
    runtimeFormat: 'legacy',
    level: null,
    locationLabel: null,
    regionLabel: null,
    mainlineLabel: String(mainline),
    worldTimeLabel: String(worldTime),
    presentation: { mainline, worldTime },
  }
}

function checkpointPurposeLabel(purpose: ProductRuntimeCheckpointPurposeV1 | 'invalid'): SfProjectCopyText {
  if (purpose === 'invalid') return new SfProjectCopyText('/source_6d0b41087b1e65cc4fa8fdca', '用途无效的存档')
  if (purpose === 'manual') return new SfProjectCopyText('/source_936fa802c547e94832c3a9c3', '手动存档')
  if (purpose === 'autosave') return new SfProjectCopyText('/source_f041c28cd865ca1f3d9c9b39', '自动存档')
  if (purpose === 'combat-retry') return new SfProjectCopyText('/source_c1c77fe999bee0aa3d8030dc', '战前重试点')
  if (purpose === 'milestone') return new SfProjectCopyText('/source_c6c89d04646ef14204488317', '故事里程碑')
  return new SfProjectCopyText('/source_2d5d18ae9678661ef6f23d6d', '系统恢复点')
}

function sessionStatusLabel(status: ProductRuntimeSession['status']): SfProjectCopyText {
  if (status === 'active') return new SfProjectCopyText('/source_dc9591e56d502b436c29bdd2', '进行中')
  if (status === 'paused') return new SfProjectCopyText('/source_eb0c326b60ae897a19080c0b', '已暂停')
  if (status === 'completed') return new SfProjectCopyText('/source_f28461bb49c8564716309d57', '已完成')
  return new SfProjectCopyText('/source_82395d423099a07ae94b5d22', '已归档')
}

async function canRebuildCheckpoint(
  checkpoint: ProductRuntimeCheckpoint,
  session: ProductRuntimeSession,
): Promise<{ repairable: boolean; state: ProductRuntimeState | null }> {
  try {
    const canonical = await canonicalBoundary(session, checkpoint.throughSequence)
    return { repairable: true, state: canonical.state }
  } catch {
    return { repairable: false, state: null }
  }
}

async function projectCheckpoint(
  checkpoint: ProductRuntimeCheckpoint,
  session: ProductRuntimeSession,
  uiId: string,
): Promise<TextOpenWorldPlayerCheckpointV1> {
  let runtimeFormat: 'vnext' | 'legacy' = 'legacy'
  try { runtimeFormat = parseProductRuntimeState(session.initialStateJson).textOpenWorld ? 'vnext' : 'legacy' } catch { /* diagnosed below */ }
  const inspection = runtimeFormat === 'vnext'
    ? await inspectTextOpenWorldCheckpointV1(checkpoint.id!)
    : null
  const valid = inspection ? inspection.valid : await verifyProductRuntimeCheckpoint(checkpoint.id!)
  const purpose = normalizedPurpose(checkpoint)
  let state: ProductRuntimeState | null = null
  let repairable = false
  if (valid) {
    try { state = parseProductRuntimeState(checkpoint.stateJson) } catch { state = null }
  } else if (purpose !== 'invalid' && (!inspection || REPAIRABLE_CHECKPOINT_CODES.has(inspection.code))) {
    const recovery = await canRebuildCheckpoint(checkpoint, session)
    repairable = recovery.repairable
    state = recovery.state
  }
  let summary: TextOpenWorldPlayerSaveSummaryV1 | null = null
  if (state) {
    try { summary = playerSafeSummary(state) } catch {
      summary = null
      repairable = false
    }
  }
  const health = valid && summary ? 'available' : repairable && summary ? 'repairable' : 'damaged'
  const purposeCopy = checkpointPurposeLabel(purpose)
  const healthCopy = health === 'available' ? new SfProjectCopyText('/source_424b8d2a462ad4441aff8e0c', '可读取')
    : health === 'repairable' ? new SfProjectCopyText('/source_0cf7d6324ece876623eb0fca', '可从规范事件修复')
      : new SfProjectCopyText('/source_35ee12d6e65926f284b14966', '需要保留诊断并选择其它存档')
  return {
    uiId,
    actionIdentity: { sessionId: session.id!, checkpointId: checkpoint.id! },
    name: trimLabel(checkpoint.name, String(purposeCopy)),
    purpose,
    purposeLabel: String(purposeCopy),
    createdAt: checkpoint.createdAt,
    summary,
    health,
    healthLabel: String(healthCopy),
    presentation: { purpose: purposeCopy, health: healthCopy },
    repairable,
    terminal: state?.textOpenWorld?.state.endings.reachedKey != null,
  }
}

function projectUnverifiedCheckpoint(
  checkpoint: ProductRuntimeCheckpoint,
  session: ProductRuntimeSession,
  uiId: string,
): TextOpenWorldPlayerCheckpointV1 {
  const purpose = normalizedPurpose(checkpoint)
  const purposeCopy = checkpointPurposeLabel(purpose)
  const healthCopy = new SfProjectCopyText('/source_5b25cf241ea7c6f0b05b3186', '冻结来源无法核验；已保留用于诊断')
  return {
    uiId,
    actionIdentity: { sessionId: session.id!, checkpointId: checkpoint.id! },
    name: trimLabel(checkpoint.name, String(purposeCopy)),
    purpose,
    purposeLabel: String(purposeCopy),
    createdAt: checkpoint.createdAt,
    summary: null,
    health: 'damaged',
    healthLabel: String(healthCopy),
    presentation: { purpose: purposeCopy, health: healthCopy },
    repairable: false,
    terminal: false,
  }
}

function sourceIdentity(session: ProductRuntimeSession): string {
  return session.productReleaseId != null ? `release:${session.productReleaseId}` : `build:${session.productBuildId}`
}

function rootSessionId(session: ProductRuntimeSession, sessions: Map<number, ProductRuntimeSession>): number {
  let current = session
  const visited = new Set<number>()
  while (current.parentSessionId != null && !visited.has(current.parentSessionId)) {
    visited.add(current.id!)
    const parent = sessions.get(current.parentSessionId)
    if (!parent || sourceIdentity(parent) !== sourceIdentity(session)) break
    current = parent
  }
  return current.id!
}

function branchDepth(session: ProductRuntimeSession, sessions: Map<number, ProductRuntimeSession>): number {
  let current = session
  let depth = 0
  const visited = new Set<number>()
  while (current.parentSessionId != null && !visited.has(current.parentSessionId)) {
    visited.add(current.id!)
    const parent = sessions.get(current.parentSessionId)
    if (!parent || sourceIdentity(parent) !== sourceIdentity(session)) break
    depth += 1
    current = parent
  }
  return depth
}

/**
 * Builds the player-facing save/branch list without exposing hashes, stable
 * definition keys, or unrevealed Release content. `actionIdentity` carries
 * non-display local ids so callers never route mutations by array index/uiId.
 */
export async function projectTextOpenWorldPlayerSavesV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  currentSessionId?: number | null
  includeBuildPreviews?: boolean
}): Promise<TextOpenWorldPlayerSavesProjectionV1> {
  const owner = await resolveOwner(input.owner)
  const sessions = (await db.productRuntimeSessions.where('workId').equals(owner.workId).toArray())
    .filter(session => sessionMatchesOwner(session, owner))
    .filter(session => input.includeBuildPreviews === true || session.productReleaseId != null)
  const sessionsById = new Map(sessions.map(session => [session.id!, session]))
  const sourceVerificationRows = await Promise.all(sessions.map(async session => (
    [session.id!, await sessionSourceIsVerifiedForProjection(session)] as const
  )))
  const sourceVerifiedBySessionId = new Map(sourceVerificationRows)
  const checkpointRows = await db.productRuntimeCheckpoints.where('projectId').equals(owner.projectId).toArray()
  const checkpointsBySession = new Map<number, ProductRuntimeCheckpoint[]>()
  checkpointRows.forEach(checkpoint => {
    const session = sessionsById.get(checkpoint.sessionId)
    if (!session || checkpoint.projectId !== owner.projectId
      || (checkpoint.worldGroupId ?? null) !== owner.worldGroupId) return
    const rows = checkpointsBySession.get(checkpoint.sessionId) ?? []
    rows.push(checkpoint)
    checkpointsBySession.set(checkpoint.sessionId, rows)
  })

  const releases = await db.productReleases.bulkGet(
    [...new Set(sessions.flatMap(session => (
      sourceVerifiedBySessionId.get(session.id!) === true && session.productReleaseId != null
        ? [session.productReleaseId]
        : []
    )))],
  )
  const releasesById = new Map(releases.flatMap(release => release?.id == null ? [] : [[release.id, release] as const]))
  const rawGroups = new Map<string, ProductRuntimeSession[]>()
  sessions.forEach(session => {
    const key = `${sourceIdentity(session)}:root:${rootSessionId(session, sessionsById)}`
    const group = rawGroups.get(key) ?? []
    group.push(session)
    rawGroups.set(key, group)
  })
  const orderedGroups = [...rawGroups.values()].sort((left, right) => (
    Math.max(...right.map(session => session.updatedAt)) - Math.max(...left.map(session => session.updatedAt))
  ))

  const groups: TextOpenWorldPlayerSaveGroupV1[] = []
  for (let groupIndex = 0; groupIndex < orderedGroups.length; groupIndex += 1) {
    const groupSessions = orderedGroups[groupIndex]
      .slice()
      .sort((left, right) => Number(right.id === input.currentSessionId) - Number(left.id === input.currentSessionId)
        || right.updatedAt - left.updatedAt || (right.id ?? 0) - (left.id ?? 0))
    const root = groupSessions.find(session => session.id === rootSessionId(session, sessionsById)) ?? groupSessions[0]
    const release = root.productReleaseId == null ? null : releasesById.get(root.productReleaseId) ?? null
    const branches: TextOpenWorldPlayerSaveBranchV1[] = []
    for (let branchIndex = 0; branchIndex < groupSessions.length; branchIndex += 1) {
      const session = groupSessions[branchIndex]
      const sourceVerified = sourceVerifiedBySessionId.get(session.id!) === true
      const rawCheckpoints = (checkpointsBySession.get(session.id!) ?? [])
        .slice()
        .sort((left, right) => right.createdAt - left.createdAt || (right.id ?? 0) - (left.id ?? 0))
      const checkpoints = await Promise.all(rawCheckpoints.map((checkpoint, checkpointIndex) => (
        sourceVerified
          ? projectCheckpoint(checkpoint, session, `save-${groupIndex + 1}-${branchIndex + 1}-${checkpointIndex + 1}`)
          : projectUnverifiedCheckpoint(checkpoint, session, `save-${groupIndex + 1}-${branchIndex + 1}-${checkpointIndex + 1}`)
      )))
      let boundary: CanonicalBoundaryV1 | null = null
      let summary: TextOpenWorldPlayerSaveSummaryV1 | null = null
      if (sourceVerified) {
        try {
          boundary = await canonicalBoundary(session)
          summary = playerSafeSummary(boundary.state)
        } catch { summary = null }
      }
      const runtimeFormat: TextOpenWorldPlayerSaveBranchV1['runtimeFormat'] = !sourceVerified
        ? 'unknown'
        : boundary?.runtimeFormat
        ?? (() => {
          try { return parseProductRuntimeState(session.initialStateJson).textOpenWorld ? 'vnext' as const : 'legacy' as const } catch { return 'legacy' as const }
        })()
      const runtimeInspection = sourceVerified && runtimeFormat === 'vnext'
        ? await inspectTextOpenWorldRuntimeHeadV1(session.id!)
        : null
      const runtimeHealth = !sourceVerified
        ? 'damaged'
        : runtimeInspection
        ? runtimeInspection.code === 'valid' && summary ? 'available' : runtimeInspection.repairable && summary ? 'repairable' : 'damaged'
        : boundary && summary ? 'available' : 'damaged'
      const parent = session.parentSessionId == null ? null : sessionsById.get(session.parentSessionId) ?? null
      const relationship = session.id === root.id ? 'root' : parent ? 'child' : 'orphaned-parent'
      const manualUsed = rawCheckpoints.filter(checkpoint => normalizedPurpose(checkpoint) === 'manual').length
      const statusCopy = sessionStatusLabel(session.status)
      const relationshipCopy = relationship === 'root' ? new SfProjectCopyText('/source_34f39e94056d7525d7c9ba89', '主时间线')
        : relationship === 'child' ? new SfProjectCopyText('/source_67f22b304100f0f054fb65b1', '分支时间线')
          : new SfProjectCopyText('/source_f4df4bc8f792a6d6c7b56dbf', '父时间线已删除')
      const runtimeHealthCopy = runtimeHealth === 'available'
        ? new SfProjectCopyText('/source_5d1911787549a0338affbfa6', '运行状态可读取')
        : runtimeHealth === 'repairable'
          ? new SfProjectCopyText('/source_1d296892bb18dc777c8204b2', '运行缓存可从规范事件修复')
          : sourceVerified ? new SfProjectCopyText('/source_13bb2df235f3c69fb4a1ef11', '事件记录需要诊断')
            : new SfProjectCopyText('/source_b14667bf241ef0495ad7cbde', '冻结来源无法核验；只保留诊断与删除入口')
      branches.push({
        uiId: `branch-${groupIndex + 1}-${branchIndex + 1}`,
        actionIdentity: { sessionId: session.id! },
        title: trimLabel(session.title, getProjectCopy().text('/source_fb9a4e443859d39b04b1a2d5')),
        statusLabel: String(statusCopy),
        relationship,
        relationshipLabel: String(relationshipCopy),
        parentTitle: parent ? trimLabel(parent.title, getProjectCopy().text('/source_fb9a4e443859d39b04b1a2d5')) : null,
        depth: branchDepth(session, sessionsById),
        isCurrent: session.id === input.currentSessionId,
        updatedAt: session.updatedAt,
        runtimeFormat,
        summary,
        runtimeHealth,
        runtimeHealthLabel: String(runtimeHealthCopy),
        presentation: { status: statusCopy, relationship: relationshipCopy, health: runtimeHealthCopy },
        runtimeRepairable: runtimeInspection?.repairable ?? false,
        terminal: session.status === 'completed'
          || boundary?.state.textOpenWorld?.state.endings.reachedKey != null,
        manualSlots: {
          used: manualUsed,
          limit: TEXT_OPEN_WORLD_MANUAL_SAVE_LIMIT_V1,
          remaining: Math.max(0, TEXT_OPEN_WORLD_MANUAL_SAVE_LIMIT_V1 - manualUsed),
        },
        checkpoints,
      })
    }
    const isRelease = root.productReleaseId != null
    const sourceCopy = isRelease
      ? new SfProjectCopyText('/source_9003d46e71abd865dc68de8d', '正式发布')
      : new SfProjectCopyText('/source_2dee5b98f817e582c1d01d6a', '制作预览')
    const versionCopy = release
      ? new SfProjectCopyText('/source_0b7784629f4d4572461be023', `版本 ${release.version}`, { p0: release.version })
      : isRelease ? new SfProjectCopyText('/source_140d86d8056a41005ebdba6d', '版本待核验') : sourceCopy
    groups.push({
      uiId: `save-group-${groupIndex + 1}`,
      title: release ? trimLabel(release.label, getProjectCopy().text('/source_0840d76c6615ce2d449bde8f')) : trimLabel(root.title, getProjectCopy().text('/source_0840d76c6615ce2d449bde8f')),
      versionLabel: String(versionCopy),
      sourceKind: sourceCopy.original as TextOpenWorldPlayerSaveGroupV1['sourceKind'],
      presentation: { version: versionCopy, source: sourceCopy },
      branchCount: branches.length,
      branches,
    })
  }
  return {
    groups,
    totalBranches: groups.reduce((sum, group) => sum + group.branchCount, 0),
    totalCheckpoints: groups.reduce((sum, group) => sum + group.branches.reduce((branchSum, branch) => branchSum + branch.checkpoints.length, 0), 0),
  }
}

/** Creates a named manual save with a transactionally enforced per-Session cap. */
export async function createTextOpenWorldManualSaveV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  sessionId: number
  name: string
  expectedThroughSequence?: number
}, authority?: NonNullable<Parameters<typeof createProductRuntimeCheckpoint>[1]>): Promise<ProductRuntimeCheckpoint> {
  const owner = await resolveOwner(input.owner)
  const previewSession = await ownedSession(owner, input.sessionId)
  await assertVerifiedFormalPlayerSaveSession(previewSession)
  const canonical = await canonicalBoundary(previewSession)
  if (input.expectedThroughSequence != null && canonical.throughSequence !== input.expectedThroughSequence) {
    fail(new SfProjectCopyText("/source_02a4591292639231c12fc16e",'存档基线已变化，请刷新后重试'))
  }
  const name = trimLabel(input.name, getProjectCopy().text('/source_936fa802c547e94832c3a9c3'))
  const tables = [db.productRuntimeSessions, db.productRuntimeEvents, db.productRuntimeCheckpoints]
  const created = await db.transaction('rw', authority ? scopeTransactionTables(...tables) : tables, async () => {
    const session = await db.productRuntimeSessions.get(input.sessionId)
    assertSessionMatchesOwner(session, owner)
    if (session.initialStateJson !== previewSession.initialStateJson
      || session.runtimeSourceHash !== previewSession.runtimeSourceHash
      || session.productReleaseId !== previewSession.productReleaseId
      || session.productBuildId !== previewSession.productBuildId) {
      fail(new SfProjectCopyText("/source_68530d2331b52b79bc0ae245",'存档冻结来源已变化，请刷新后重试'))
    }
    const currentEvents = await db.productRuntimeEvents.where('sessionId').equals(input.sessionId).sortBy('sequence')
    const latest = currentEvents[currentEvents.length - 1]
    if ((latest?.sequence ?? 0) !== canonical.throughSequence) fail(new SfProjectCopyText("/source_02a4591292639231c12fc16e",'存档基线已变化，请刷新后重试'))
    const checkpoints = await db.productRuntimeCheckpoints.where('sessionId').equals(input.sessionId).toArray()
    if (checkpoints.filter(checkpoint => normalizedPurpose(checkpoint) === 'manual').length >= TEXT_OPEN_WORLD_MANUAL_SAVE_LIMIT_V1) {
      fail(((sfDetailP0)=>new SfProjectCopyText("/source_1e906cc6ac891afbcad7365f",`手动存档最多${sfDetailP0}个，请先删除旧存档`,{p0:sfDetailP0}))(sfCopyParameter(TEXT_OPEN_WORLD_MANUAL_SAVE_LIMIT_V1)))
    }
    return createProductRuntimeCheckpoint({
      sessionId: input.sessionId,
      throughSequence: canonical.throughSequence,
      purpose: 'manual',
      subjectKey: null,
      name,
    }, authority)
  })
  if (!created.id) fail(new SfProjectCopyText("/source_5bd7b6c29ab4ac8f3c0c5176",'手动存档没有完成持久化'))
  if (canonical.runtimeFormat === 'vnext') {
    const inspection = await inspectTextOpenWorldCheckpointV1(created.id)
    if (!inspection.valid) fail(((sfDetailP02)=>new SfProjectCopyText("/source_66301345d224abe73beca7a6",`新手动存档校验失败:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(inspection.code)))
  } else if (!(await verifyProductRuntimeCheckpoint(created.id))) {
    fail(new SfProjectCopyText("/source_d9fc1aa1c73d693b17102b68",'旧版Release手动存档未通过共享检查点验证'))
  }
  return created
}

function parseEventPayload(event: ProductRuntimeEvent): unknown {
  try { return JSON.parse(event.payloadJson) } catch { fail(new SfProjectCopyText("/source_2484295388ecd3ab0950b976",'规范终态事件正文损坏')) }
}

function milestoneSubject(definitionKey: string, stageKey: string | null, throughSequence: number): string {
  const literal = `quest:${definitionKey}:stage:${stageKey ?? 'complete'}`
  return literal.length <= 200 ? literal : `quest-stage-event:${throughSequence}`
}

function automaticCandidates(boundary: CanonicalBoundaryV1): AutomaticSaveCandidateV1[] {
  const modules = parseTextOpenWorldModulesV1(boundary.state.textOpenWorld!.runtimePackage)
  const candidates: AutomaticSaveCandidateV1[] = []
  boundary.events.forEach(event => {
    if (event.type !== 'text-open-world.effects.applied') return
    const payload = parseTextOpenWorldEffectsAppliedEventPayloadV1(parseEventPayload(event))
    if (payload.outcome === 'failure') return
    if (payload.plan.authorization?.kind === 'quest-transition') {
      const authorization = payload.plan.authorization
      const milestone = [...authorization.transitions].reverse()
        .find(transition => transition.intent === 'advance-stage' || transition.intent === 'complete')
      const definition = modules.quests.quests.find(candidate => candidate.key === authorization.definitionKey)
      if (milestone && definition && (definition.type === 'mainline' || definition.type === 'significant')) {
        const stage = milestone.stageKey == null
          ? null
          : modules.quests.stages.find(candidate => candidate.key === milestone.stageKey) ?? null
        candidates.push({
          purpose: 'milestone',
          throughSequence: event.sequence,
          subjectKey: milestoneSubject(definition.key, milestone.stageKey, event.sequence),
          name: trimLabel(getProjectCopy().text('/source_ba6476ef5e0a86d4dd734546', { p0: `${(definition.title)}`, p1: `${(stage ? ` · ${stage.title}` : '')}` }), getProjectCopy().text('/source_c6c89d04646ef14204488317')),
          createdAt: event.createdAt,
        })
        return
      }
    }
    const destination = [...payload.plan.effects].reverse().find(effect => effect.operation === 'enter-location')
    const fastTravel = payload.plan.effects.some(effect => effect.operation === 'fast-travel')
    if (!destination && !fastTravel) return
    const locationKey = destination?.operation === 'enter-location'
      ? destination.payload.locationKey
      : payload.plan.authorization?.kind === 'fast-travel' ? payload.plan.authorization.destinationLocationKey : null
    const location = locationKey == null ? null : modules.world.locations.find(candidate => candidate.key === locationKey) ?? null
    candidates.push({
      purpose: 'autosave',
      throughSequence: event.sequence,
      subjectKey: null,
      name: trimLabel(getProjectCopy().text('/source_e3e81a1af1be91d1895b4be8', { p0: `${(location ? getProjectCopy().text('/source_79338cec88c9a912d1c2cf10', { p0: `${(location.title)}` }) : '')}` }), getProjectCopy().text('/source_f2db3712a685913a2866b58e')),
      createdAt: event.createdAt,
    })
  })
  return candidates.sort((left, right) => left.throughSequence - right.throughSequence)
}

function sameAutomaticIdentity(checkpoint: ProductRuntimeCheckpoint, candidate: AutomaticSaveCandidateV1): boolean {
  return normalizedPurpose(checkpoint) === candidate.purpose
    && checkpoint.throughSequence === candidate.throughSequence
    && (candidate.purpose !== 'milestone' || (checkpoint.subjectKey ?? null) === candidate.subjectKey)
}

/**
 * Reconciles missing post-terminal saves after normal execution or a crash.
 * It never observes UI callbacks: only verified canonical terminal events count.
 */
export async function reconcileTextOpenWorldAutomaticSavesV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  sessionId: number
  maximumAutomaticSaves?: number
}): Promise<TextOpenWorldAutomaticSaveReconcileResultV1> {
  const owner = await resolveOwner(input.owner)
  const session = await ownedSession(owner, input.sessionId)
  const boundary = await canonicalBoundary(session)
  if (boundary.runtimeFormat !== 'vnext') fail(new SfProjectCopyText("/source_bda6438f83166efecabc6e42",'旧版Release不支持vNext自动存档或故事里程碑推导'))
  const maximum = input.maximumAutomaticSaves ?? TEXT_OPEN_WORLD_AUTOMATIC_SAVE_LIMIT_V1
  if (!Number.isSafeInteger(maximum) || maximum < 1 || maximum > 50) fail(new SfProjectCopyText("/source_73d5e1bd6960606a03f29b2c",'自动存档轮转上限必须是1..50'))
  const desired = automaticCandidates(boundary).slice(-maximum)
  const eventSnapshot = snapshotJson(boundary.events)
  let createdCount = 0
  let retainedCount = 0
  let prunedCount = 0
  const retainedIds: number[] = []
  await db.transaction('rw', db.productRuntimeSessions, db.productRuntimeEvents, db.productRuntimeCheckpoints, async () => {
    const current = await db.productRuntimeSessions.get(input.sessionId)
    assertSessionMatchesOwner(current, owner)
    if (current.initialStateJson !== session.initialStateJson
      || current.runtimeSourceHash !== session.runtimeSourceHash
      || current.productReleaseId !== session.productReleaseId
      || current.productBuildId !== session.productBuildId) {
      fail(new SfProjectCopyText("/source_d19191beac603b05776b42d0",'自动存档扫描期间冻结来源已变化，请重试'))
    }
    const currentEvents = await db.productRuntimeEvents.where('sessionId').equals(input.sessionId).sortBy('sequence')
    if (snapshotJson(currentEvents) !== eventSnapshot) fail(new SfProjectCopyText("/source_01e76147199e6e32a0c5c740",'自动存档扫描期间事件已变化，请重试'))
    const checkpoints = await db.productRuntimeCheckpoints.where('sessionId').equals(input.sessionId).toArray()
    for (const candidate of desired) {
      const matches = checkpoints
        .filter(checkpoint => sameAutomaticIdentity(checkpoint, candidate))
        .sort((left, right) => (left.id ?? 0) - (right.id ?? 0))
      let checkpoint = matches[0]
      if (!checkpoint) {
        checkpoint = await createProductRuntimeCheckpoint({
          sessionId: input.sessionId,
          throughSequence: candidate.throughSequence,
          purpose: candidate.purpose,
          subjectKey: candidate.subjectKey,
          name: candidate.name,
          createdAt: candidate.createdAt,
        })
        checkpoints.push(checkpoint)
        createdCount += 1
      } else {
        if (checkpoint.createdAt !== candidate.createdAt) {
          await db.productRuntimeCheckpoints.update(checkpoint.id!, { createdAt: candidate.createdAt })
          checkpoint = { ...checkpoint, createdAt: candidate.createdAt }
        }
        retainedCount += 1
      }
      retainedIds.push(checkpoint.id!)
    }
    const keep = new Set(retainedIds)
    const stale = checkpoints.filter(checkpoint => (
      normalizedPurpose(checkpoint) !== 'invalid'
      && AUTOMATIC_PURPOSES.has(normalizedPurpose(checkpoint) as ProductRuntimeCheckpointPurposeV1)
      && !keep.has(checkpoint.id!)
    ))
    if (stale.length > 0) {
      await db.productRuntimeCheckpoints.bulkDelete(stale.map(checkpoint => checkpoint.id!))
      prunedCount = stale.length
    }
  })
  let damagedCount = 0
  for (const id of retainedIds) {
    if (!(await inspectTextOpenWorldCheckpointV1(id)).valid) damagedCount += 1
  }
  return { candidateCount: desired.length, createdCount, retainedCount, prunedCount, damagedCount }
}

/** Branches from a verified slot and proves that the immutable runtime source did not change. */
export async function branchTextOpenWorldPlayerSaveV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  checkpointId: number
  title: string
  seed?: string
}, assertCommitAuthority?: (parent: ProductRuntimeSession) => Promise<void>): Promise<ProductRuntimeSession> {
  const owner = await resolveOwner(input.owner)
  const checkpoint = await db.productRuntimeCheckpoints.get(input.checkpointId)
  if (!checkpoint) fail(new SfProjectCopyText("/source_2658d88274bdef29dcbc9b67",'存档不存在'))
  const parent = await ownedSession(owner, checkpoint.sessionId)
  await assertVerifiedFormalPlayerSaveSession(parent)
  if (checkpoint.projectId !== parent.projectId
    || (checkpoint.worldGroupId ?? null) !== (parent.worldGroupId ?? null)) fail(new SfProjectCopyText("/source_02ccf0ba341af3a345cd0fa8",'存档作用域与Session不一致'))
  const runtimeFormat = parseProductRuntimeState(parent.initialStateJson).textOpenWorld ? 'vnext' : 'legacy'
  if (runtimeFormat === 'legacy' && !(await verifyProductRuntimeCheckpoint(input.checkpointId))) {
    fail(new SfProjectCopyText("/source_ca4a5c1a71e01f44583ac4ef",'旧版Release存档没有通过共享检查点验证'))
  }
  if (runtimeFormat === 'vnext') {
    const checkpointBoundary = await canonicalBoundary(parent, checkpoint.throughSequence)
    if (checkpointBoundary.state.textOpenWorld?.state.endings.reachedKey != null) {
      fail(new SfProjectCopyText("/source_23ff0aa6f59938bf125c9ed4",'结局后存档只能读取；请从抵达结局前的存档建立新分支'))
    }
  }
  const child = runtimeFormat === 'vnext'
    ? await branchTextOpenWorldSessionFromCheckpointV1({
      checkpointId: input.checkpointId,
      title: trimLabel(input.title, getProjectCopy().text('/source_4aee284fd0817dd33242a53b', { p0: `${(parent.title)}` })),
      seed: input.seed,
    }, assertCommitAuthority)
    : await branchProductRuntimeSession({
      parentSessionId: parent.id!,
      throughSequence: checkpoint.throughSequence,
      title: trimLabel(input.title, getProjectCopy().text('/source_4aee284fd0817dd33242a53b', { p0: `${(parent.title)}` })),
      seed: input.seed,
    }, assertCommitAuthority)
  if (!sessionMatchesOwner(child, owner)
    || child.productReleaseId !== parent.productReleaseId
    || child.productBuildId !== parent.productBuildId
    || child.runtimeSourceHash !== parent.runtimeSourceHash) {
    fail(new SfProjectCopyText("/source_4109110590c9190e9fb33af5",'新分支没有保持父存档的冻结发布版本'))
  }
  return child
}

/** Repairs checkpoint snapshot/cache fields only; canonical events remain untouched. */
export async function repairTextOpenWorldPlayerCheckpointV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  checkpointId: number
}, authority?: { operationId: string; assertCurrent: (session: ProductRuntimeSession, checkpoint: ProductRuntimeCheckpoint) => Promise<void> }): Promise<TextOpenWorldPlayerCheckpointV1> {
  const owner = await resolveOwner(input.owner)
  const checkpoint = await db.productRuntimeCheckpoints.get(input.checkpointId)
  if (!checkpoint) fail(new SfProjectCopyText("/source_2658d88274bdef29dcbc9b67",'存档不存在'))
  const session = await ownedSession(owner, checkpoint.sessionId)
  if (checkpoint.projectId !== session.projectId
    || (checkpoint.worldGroupId ?? null) !== (session.worldGroupId ?? null)) fail(new SfProjectCopyText("/source_02ccf0ba341af3a345cd0fa8",'存档作用域与Session不一致'))
  const runtimeFormat = parseProductRuntimeState(session.initialStateJson).textOpenWorld ? 'vnext' : 'legacy'
  const before = runtimeFormat === 'vnext'
    ? await inspectTextOpenWorldCheckpointV1(input.checkpointId)
    : null
  if (before?.valid || (!before && await verifyProductRuntimeCheckpoint(input.checkpointId))) {
    if (authority && checkpoint.lastRepairOperationId !== authority.operationId) fail(new SfProjectCopyText('/source_256ff38ffefd809b3a9c6685', '存档已由其他操作修复'))
    return projectCheckpoint(checkpoint, session, 'save-repaired')
  }
  if (normalizedPurpose(checkpoint) === 'invalid'
    || (before && !REPAIRABLE_CHECKPOINT_CODES.has(before.code))) fail(new SfProjectCopyText("/source_9cd494d1a1156f197ed4941a",'该存档不能从规范事件安全修复'))
  const canonical = await canonicalBoundary(session, checkpoint.throughSequence)
  const stateJson = JSON.stringify(canonical.state)
  const stateHash = await hashProductRuntimeStateV1(canonical.state)
  const checkpointSnapshot = snapshotJson(checkpoint)
  const eventSnapshot = snapshotJson(canonical.events)
  const tables = [db.productRuntimeSessions, db.productRuntimeEvents, db.productRuntimeCheckpoints]
  await db.transaction('rw', authority ? scopeTransactionTables(...tables) : tables, async () => {
    const currentSession = await db.productRuntimeSessions.get(session.id!)
    assertSessionMatchesOwner(currentSession, owner)
    if (currentSession.initialStateJson !== session.initialStateJson
      || currentSession.runtimeSourceHash !== session.runtimeSourceHash) fail(new SfProjectCopyText("/source_436427480b563188b3ae88d5",'存档冻结来源在修复期间已变化，请重试'))
    const currentCheckpoint = await db.productRuntimeCheckpoints.get(input.checkpointId)
    if (!currentCheckpoint || snapshotJson(currentCheckpoint) !== checkpointSnapshot) {
      fail(new SfProjectCopyText("/source_6ec80ad04ed0b6da107a5691",'存档在修复期间已变化，请重试'))
    }
    const currentEvents = (await db.productRuntimeEvents.where('sessionId').equals(session.id!).sortBy('sequence'))
      .filter(event => event.sequence <= checkpoint.throughSequence)
    if (snapshotJson(currentEvents) !== eventSnapshot) fail(new SfProjectCopyText("/source_7326644f84d2cdc5847cc4af",'事件在修复期间已变化，请重试'))
    await authority?.assertCurrent(currentSession, currentCheckpoint)
    await db.productRuntimeCheckpoints.update(input.checkpointId, { stateJson, stateHash, lastRepairOperationId: authority?.operationId })
    await authority?.assertCurrent(currentSession, currentCheckpoint)
  })
  const repaired = await db.productRuntimeCheckpoints.get(input.checkpointId) ?? fail(new SfProjectCopyText("/source_0a9a16a86b59a0ae4e306542",'修复后的存档不存在'))
  if (runtimeFormat === 'vnext') {
    const inspection = await inspectTextOpenWorldCheckpointV1(input.checkpointId)
    if (!inspection.valid) fail(((sfDetailP03)=>new SfProjectCopyText("/source_4fc23bcf3a02a6e282393926",`存档修复未通过复验:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(inspection.code)))
  } else if (!(await verifyProductRuntimeCheckpoint(input.checkpointId))) {
    fail(new SfProjectCopyText("/source_717c52c846a4528da327559a",'旧版Release存档修复未通过共享检查点复验'))
  }
  return projectCheckpoint(repaired, session, 'save-repaired')
}

function runtimeHeadFormat(session: ProductRuntimeSession) {
  return parseProductRuntimeState(session.initialStateJson).textOpenWorld ? 'vnext' as const : 'legacy' as const
}

export async function inspectTextOpenWorldPlayerRuntimeHeadV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  sessionId: number
}): Promise<{ runtimeFormat: 'vnext' | 'legacy'; inspection: TextOpenWorldRuntimeHeadInspectionV1 }> {
  const session = await ownedSession(await resolveOwner(input.owner), input.sessionId)
  if (!await sessionSourceIsVerifiedForProjection(session)) fail(new SfProjectCopyText('/source_ed98e107f7411da01738d4c3', '存档冻结来源无法核验'))
  const runtimeFormat = runtimeHeadFormat(session)
  if (runtimeFormat === 'vnext') return { runtimeFormat, inspection: await inspectTextOpenWorldRuntimeHeadV1(input.sessionId) }
  const canonical = await canonicalBoundary(session)
  const canonicalStateHash = await hashProductRuntimeStateV1(canonical.state)
  const repairable = session.runtimeHeadSequence !== canonical.throughSequence ||
    session.runtimeHeadStateHash !== canonicalStateHash || session.runtimeHeadStateJson !== JSON.stringify(canonical.state)
  return { runtimeFormat, inspection: { sessionId: input.sessionId, latestSequence: canonical.throughSequence, canonicalStateHash,
    cachedStateHash: session.runtimeHeadStateHash ?? null, repairable, code: repairable ? 'cache-replay-mismatch' : 'valid',
    detail: repairable ? getProjectCopy().text('/source_f11904fcf7fc79037aa52175') : getProjectCopy().text('/source_511570484e849268a0486452') } }
}

export async function repairTextOpenWorldPlayerRuntimeHeadV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  sessionId: number
}, authority?: TextOpenWorldRuntimeHeadRepairAuthorityV1): Promise<{ health: 'available'; label: string }> {
  const owner = await resolveOwner(input.owner)
  const session = await ownedSession(owner, input.sessionId)
  const runtimeFormat = runtimeHeadFormat(session)
  if (runtimeFormat === 'legacy') {
    const canonical = await canonicalBoundary(session)
    const stateJson = JSON.stringify(canonical.state)
    const stateHash = await hashProductRuntimeStateV1(canonical.state)
    await writeTextOpenWorldVerifiedRuntimeHeadV1(session, { events: canonical.events, sequence: canonical.throughSequence, stateJson, stateHash }, authority)
    await canonicalBoundary(await ownedSession(owner, input.sessionId))
    return { health: 'available', label: getProjectCopy().text('/source_5d1911787549a0338affbfa6') }
  }
  const before = await inspectTextOpenWorldRuntimeHeadV1(input.sessionId)
  if (before.code !== 'valid' && !before.repairable) fail(new SfProjectCopyText("/source_8009994ff62f454d1f12b043",'该运行状态不能从规范事件安全修复'))
  const after = before.repairable ? await repairTextOpenWorldRuntimeHeadV1(input.sessionId, authority) : before
  await ownedSession(owner, input.sessionId)
  if (after.code !== 'valid') fail(new SfProjectCopyText("/source_613e99efc3bac138a42c4ad8",'运行状态修复未通过复验'))
  return { health: 'available', label: getProjectCopy().text('/source_5d1911787549a0338affbfa6') }
}

export async function deleteTextOpenWorldPlayerCheckpointV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  checkpointId: number
}, authority?: {
  verify: (session: ProductRuntimeSession, checkpoint: ProductRuntimeCheckpoint, tx: Transaction) => Promise<void>
  record: (checkpoint: ProductRuntimeCheckpoint, tx: Transaction) => Promise<void>
}): Promise<void> {
  const owner = await resolveOwner(input.owner)
  const tables = [db.productRuntimeSessions, db.productRuntimeCheckpoints]
  await db.transaction('rw', authority ? scopeTransactionTables(...tables, db.snapshots) : tables, async tx => {
    const checkpoint = await db.productRuntimeCheckpoints.get(input.checkpointId)
    if (!checkpoint) fail(new SfProjectCopyText("/source_2658d88274bdef29dcbc9b67",'存档不存在'))
    const session = await db.productRuntimeSessions.get(checkpoint.sessionId)
    assertSessionMatchesOwner(session, owner)
    if (checkpoint.projectId !== session.projectId
      || (checkpoint.worldGroupId ?? null) !== (session.worldGroupId ?? null)) fail(new SfProjectCopyText("/source_02ccf0ba341af3a345cd0fa8",'存档作用域与Session不一致'))
    if (normalizedPurpose(checkpoint) !== 'manual') {
      fail(new SfProjectCopyText("/source_bfe8cd1019a7e7a46bf7a47d",'只有玩家创建的手动存档可以删除；自动、战前、里程碑和系统恢复点由系统管理'))
    }
    if (authority) await Dexie.waitFor(authority.verify(session, checkpoint, tx))
    await db.productRuntimeCheckpoints.delete(input.checkpointId)
    if (authority) await Dexie.waitFor(authority.record(checkpoint, tx))
  })
}

export async function deleteTextOpenWorldPlayerBranchV1(input: {
  owner: TextOpenWorldSaveOwnerV1
  sessionId: number
}, authority?: Parameters<typeof deleteProductRuntimeSession>[1]): Promise<void> {
  const owner = await resolveOwner(input.owner)
  await ownedSession(owner, input.sessionId)
  await deleteProductRuntimeSession(input.sessionId, authority)
}
