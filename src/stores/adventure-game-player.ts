import { captureMediaFailure } from '../i18n/product-media-failure'
import { getProjectCopy } from '../i18n/project-copy-browser'
import type { LangCode } from '../i18n/catalog'
import { ProjectCopyError as SfProjectCopyError, ProjectCopyFragment } from "../i18n/project-copy-value"
import { create } from 'zustand'
import { readAdventurePlayerPreviews, type AdventurePreviewItem } from '../lib/adventure/player-previews'
import { db } from '../lib/db/schema'
import {
  allocateAdventureSkillPoint,
  branchProductRuntimeSession,
  commitAdventureAction,
  commitAdventureNarrativeChoice,
  createProductRuntimeCheckpoint,
  deleteProductRuntimeSession,
  readProductRuntimeState,
  readProductRuntimeStateVersion,
  recoverProductRuntimeCheckpointFromEventsV1,
  verifyProductRuntimeCheckpoint,
} from '../lib/adventure/runtime-api'
import { adventureNarrativeActionContext, describeAdventureActionsV1 } from '../lib/adventure/runtime'
import { isAdventureActionPlayerVisible } from '../lib/adventure/player-experience'
import {
  adoptAdventureRuntimeCandidateV1,
  cancelAdventureRuntimeRunV1,
  generateAdventureRuntimeCandidateV1,
  type AdventureIntentCandidateV1,
  type AdventureNarrationCandidateV1,
} from '../lib/adventure/harness'
import {
  productRuntimeSourceForSessionV1,
  resolveProductRuntimeSource,
  verifyProductRuntimeSessionSourceV1,
} from '../lib/product-production/preview-source'
import { assertProductReleaseUnchanged, parseAdventureProductReleaseManifest } from '../lib/product/releases'
import { assertInstanceBinding, createTextAdventureInstance, readBoundInstances } from '../lib/product/runtime-instances'
import type {
  AdventureProductRuntimePackageV1,
  AIConfig,
  ProductRelease,
  ProductMediaResolverV1,
  ProductRuntimeCheckpoint,
  ProductRuntimeEvent,
  ProductRuntimeState,
  ProductRuntimeSession,
  WorkspaceScope,
} from '../lib/types'
import { EMPTY_PRODUCT_RUNTIME_STATE } from '../lib/types'

function mediaNotReadyText(locale?: LangCode) {
  return getProjectCopy(locale).text('/source_aec82cb94e8dc047a48192c5')
}

class MediaNotReady extends ProjectCopyFragment {
  constructor() { super(mediaNotReadyText()) }
  formatNative(locale: LangCode) { return mediaNotReadyText(locale) }
}

function mediaNotReady(assetKey: string) {
  return captureMediaFailure(assetKey, new MediaNotReady())
}

export interface AdventureLibraryItem {
  release: ProductRelease
  manifest: AdventureProductRuntimePackageV1 | null
  error: string
  errorCause?: unknown
}

interface AdventurePlayerState {
  scope: WorkspaceScope | null
  worldGroupId: number | null
  releases: AdventureLibraryItem[]
  previews: AdventurePreviewItem[]
  sessions: ProductRuntimeSession[]
  /** Derived from the canonical event log; keys identify timelines that reached a frozen ending. */
  completedSessionEndingKeys: Record<number, string>
  selectedSessionId: number | null
  events: ProductRuntimeEvent[]
  checkpoints: ProductRuntimeCheckpoint[]
  recoverableRunIds: number[]
  runtimeState: ProductRuntimeState
  selectedManifest: AdventureProductRuntimePackageV1 | null
  selectedMediaResolver: ProductMediaResolverV1 | null
  selectedSourceSessionId: number | null
  selectedBuildNumber: number | null
  pendingIntent: AdventureIntentCandidateV1 | null
  generatedNarrative: AdventureNarrationCandidateV1 | null
  generatingRunId: number | null
  loading: boolean
  busy: boolean
  error: string
  errorCause?: unknown
  load(scope: WorkspaceScope, worldGroupId: number | null, openLibrary?: boolean): Promise<void>
  cancelPendingLoad(): void
  select(sessionId: number | null): Promise<void>
  startPreview(buildId: number): Promise<number>
  start(productReleaseId: number, title?: string): Promise<number>
  act(actionKey: string, commandId?: string): Promise<void>
  allocateSkillPoint(abilityKey: string, commandId?: string): Promise<void>
  generateIntent(text: string, aiConfig: AIConfig): Promise<void>
  adoptPendingIntent(): Promise<void>
  rejectPendingIntent(): Promise<void>
  narrateLastResult(aiConfig: AIConfig): Promise<void>
  cancelGeneration(): Promise<void>
  resumeRun(runId: number): Promise<void>
  choose(choiceKey: string): Promise<void>
  preloadMedia(maximumBytes?: number): Promise<{ urls: Record<string, string>; failures: Array<{ assetKey: string; reason: string }> }>
  preloadMediaSelection(assetKeys: string[], maximumBytes?: number): Promise<{ urls: Record<string, string>; failures: Array<{ assetKey: string; reason: string }> }>
  saveCheckpoint(name: string): Promise<void>
  forkCheckpoint(checkpointId: number, title?: string): Promise<number>
  forkCurrent(title?: string): Promise<number>
  remove(sessionId: number): Promise<void>
}

async function readLibrary(scope: WorkspaceScope): Promise<AdventureLibraryItem[]> {
  const rows = (await db.productReleases.where('projectId').equals(scope.projectId).toArray())
    .filter(row => row.worldId === scope.worldId && row.workId === scope.workId)
    .sort((left, right) => right.createdAt - left.createdAt)
  return Promise.all(rows.flatMap(release => {
    try {
      const parsed = JSON.parse(release.manifestJson) as { productType?: string }
      return parsed.productType === 'text-adventure' ? [release] : []
    } catch { return [] }
  }).map(async release => {
    try {
      await assertProductReleaseUnchanged(release.id!)
      return { release, manifest: parseAdventureProductReleaseManifest(release.manifestJson), error: '' }
    } catch (error) {
      return { release, manifest: null, error: error instanceof Error ? error.message : String(error), errorCause: error }
    }
  }))
}

async function assertAdventureSession(scope: WorkspaceScope, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, scope)
  if (session.kind !== 'text-adventure') throw new SfProjectCopyError("/source_94d3664ba443da59d48a1b1b", '该存档不是文字冒险。')
  return session
}

function playableManifest(runtimePackage: Awaited<ReturnType<typeof verifyProductRuntimeSessionSourceV1>>['runtimePackage']) {
  if (runtimePackage.productType !== 'text-adventure' || !runtimePackage.adventure || !runtimePackage.interaction) {
    throw new SfProjectCopyError("/source_0c646a4a490ffab07b346b94", '该存档没有绑定有效的文字冒险 Product Build 或 ProductRelease。')
  }
  return structuredClone(runtimePackage) as AdventureProductRuntimePackageV1
}

async function details(scope: WorkspaceScope, sessionId: number, current: {
  sessionId: number | null
  resolver: ProductMediaResolverV1 | null
}) {
  const session = await assertAdventureSession(scope, sessionId)
  const [events, checkpoints, runtimeState, verified, runRows] = await Promise.all([
    db.productRuntimeEvents.where('sessionId').equals(sessionId).sortBy('sequence'),
    db.productRuntimeCheckpoints.where('sessionId').equals(sessionId).toArray(),
    readProductRuntimeState(sessionId),
    verifyProductRuntimeSessionSourceV1({ scope, session }),
    db.agentRuns.where('productRuntimeSessionId').equals(sessionId).toArray(),
  ])
  let selectedMediaResolver = current.resolver
  let playable = verified
  if (current.sessionId !== sessionId || !selectedMediaResolver) {
    const resolved = await resolveProductRuntimeSource({
      scope, source: await productRuntimeSourceForSessionV1(session),
    })
    playable = resolved
    selectedMediaResolver = resolved.mediaResolver
  }
  checkpoints.sort((left, right) => right.createdAt - left.createdAt)
  const resumableRows = runRows.filter(row => !['completed', 'failed', 'cancelled'].includes(row.status))
  const resumeCheckpoints = resumableRows.length
    ? await db.agentRunCheckpoints.where('runId').anyOf(resumableRows.map(row => row.id!)).toArray()
    : []
  return {
    events,
    checkpoints,
    runtimeState,
    selectedManifest: playableManifest(playable.runtimePackage),
    selectedMediaResolver,
    selectedSourceSessionId: sessionId,
    selectedBuildNumber: playable.source.kind === 'build'
      ? (await db.productBuilds.get(playable.source.productBuildId))?.buildNumber ?? null : null,
    recoverableRunIds: resumableRows
      .filter(row => resumeCheckpoints.some(item => item.runId === row.id && item.resumePayloadJson != null))
      .map(row => row.id!),
  }
}

async function automaticCheckpoint(sessionId: number): Promise<void> {
  const state = await readProductRuntimeState(sessionId)
  if (!state.adventure) return
  const last = state.adventure.actionHistory[state.adventure.actionHistory.length - 1]
  if (!last || state.adventure.actionHistory.length % 5 !== 0) return
  const existing = await db.productRuntimeCheckpoints.where('sessionId').equals(sessionId)
    .filter(item => item.throughSequence === state.lastSequence && item.name.startsWith('自动 · ')).first()
  if (!existing) await createProductRuntimeCheckpoint({
    sessionId, throughSequence: state.lastSequence,
    name: `自动 · ${state.adventure.currentLocationKey} · ${state.adventure.actionHistory.length} 次行动`,
  })
}

export const useAdventureGamePlayerStore = create<AdventurePlayerState>((set, get) => {
  let readRevision = 0
  let operationRevision = 0
  let generationAbortController: AbortController | null = null
  const detachPlayerRequests = () => {
    // Navigation detaches presentation only. Paid output still belongs to its
    // original durable Run and remains recoverable when that save is reopened.
    operationRevision += 1
    generationAbortController = null
    set({ busy: false, generatingRunId: null, pendingIntent: null, generatedNarrative: null })
  }
  const playerContext = () => {
    const { scope, selectedSessionId: sessionId, loading } = get()
    if (!scope || sessionId == null || loading) throw new SfProjectCopyError("/source_e374e78869c6f774d275d992", '请先开始或继续一个文字冒险。')
    return { scope: { ...scope }, sessionId, revision: readRevision }
  }
  const isCurrentPlayer = (context: ReturnType<typeof playerContext>) => {
    const current = get()
    return context.revision === readRevision && !current.loading
      && context.sessionId === current.selectedSessionId
      && context.scope.projectId === current.scope?.projectId
      && context.scope.worldId === current.scope?.worldId
      && context.scope.workId === current.scope?.workId
  }
  const discardStaleResolver = (resolved: Awaited<ReturnType<typeof details>>) => {
    if (resolved.selectedMediaResolver !== get().selectedMediaResolver) resolved.selectedMediaResolver?.dispose()
  }
  const publishResolver = (resolved: Awaited<ReturnType<typeof details>>) => {
    if (get().selectedMediaResolver !== resolved.selectedMediaResolver) get().selectedMediaResolver?.dispose()
  }
  const refresh = async () => {
    const revision = readRevision
    const scope = get().scope; const sessionId = get().selectedSessionId
    if (!scope || sessionId == null) return
    const resolved = await details(scope, sessionId, {
      sessionId: get().selectedSourceSessionId,
      resolver: get().selectedMediaResolver,
    })
    if (revision !== readRevision) { discardStaleResolver(resolved); return }
    publishResolver(resolved)
    const endingKey = resolved.runtimeState.narrative?.completed
      ? resolved.runtimeState.narrative.endingKey
      : null
    set({
      ...resolved,
      completedSessionEndingKeys: endingKey
        ? { ...get().completedSessionEndingKeys, [sessionId]: endingKey }
        : get().completedSessionEndingKeys,
    })
  }
  const reload = async (requested?: number | null, revision = ++readRevision) => {
    const scope = get().scope
    const worldGroupId = get().worldGroupId
    if (!scope) return
    const [releases, previews] = await Promise.all([readLibrary(scope), readAdventurePlayerPreviews(scope)])
    if (revision !== readRevision) return
    const sessions = (await readBoundInstances(scope))
      .filter(item => item.kind === 'text-adventure' && (item.worldGroupId ?? null) === worldGroupId)
      .sort((a, b) => b.updatedAt - a.updatedAt)
    // Replaying every save concurrently multiplies memory by the save count.
    // Stop obsolete navigation work between saves and retain only its summary.
    const completedSessionEndingKeys: Record<number, string> = {}
    for (const session of sessions) {
      if (revision !== readRevision) return
      try {
        const state = await readProductRuntimeState(session.id!)
        if (state.narrative?.completed && state.narrative.endingKey) {
          completedSessionEndingKeys[session.id!] = state.narrative.endingKey
        }
      } catch {
        // Damaged timelines remain selectable through the existing recovery path.
      }
    }
    if (revision !== readRevision) return
    const explicitlySelected = requested !== undefined
    const desired = explicitlySelected ? requested : get().selectedSessionId
    const selectedSessionId = desired != null && sessions.some(item => item.id === desired)
      ? desired
      : explicitlySelected ? null : sessions[0]?.id ?? null
    if (selectedSessionId != null) {
      const resolved = await details(scope, selectedSessionId, {
        sessionId: get().selectedSourceSessionId,
        resolver: get().selectedMediaResolver,
      })
      if (revision !== readRevision) { discardStaleResolver(resolved); return }
      publishResolver(resolved)
      // Publish the new session and its matching resolver together. Exposing
      // the next sessionId with the previous session's resolver lets React
      // start a stale preload between these two states.
      set({ releases, previews, sessions, completedSessionEndingKeys, selectedSessionId, ...resolved })
    } else {
      get().selectedMediaResolver?.dispose()
      set({
        releases, previews, sessions, completedSessionEndingKeys, selectedSessionId: null,
        events: [], checkpoints: [], recoverableRunIds: [], runtimeState: structuredClone(EMPTY_PRODUCT_RUNTIME_STATE),
        selectedManifest: null, selectedMediaResolver: null, selectedSourceSessionId: null, selectedBuildNumber: null,
      })
    }
  }
  const run = async <T>(operation: () => Promise<T>): Promise<T> => {
    const operationId = ++operationRevision
    const current = () => operationId === operationRevision
    set({ busy: true, error: '', errorCause: undefined })
    try { return await operation() }
    catch (error) { if (current()) set({ error: error instanceof Error ? error.message : String(error), errorCause: error }); throw error }
    finally { if (current()) set({ busy: false }) }
  }
  return {
    scope: null, worldGroupId: null, releases: [], previews: [], sessions: [], completedSessionEndingKeys: {}, selectedSessionId: null,
    events: [], checkpoints: [], recoverableRunIds: [], runtimeState: structuredClone(EMPTY_PRODUCT_RUNTIME_STATE), selectedManifest: null,
    selectedMediaResolver: null, selectedSourceSessionId: null, selectedBuildNumber: null,
    pendingIntent: null, generatedNarrative: null, generatingRunId: null,
    loading: false, busy: false, error: '',
    load: async (scope, worldGroupId, openLibrary = false) => {
      const revision = ++readRevision
      detachPlayerRequests()
      const changed = get().scope?.projectId !== scope.projectId || get().scope?.worldId !== scope.worldId
        || get().scope?.workId !== scope.workId || get().worldGroupId !== worldGroupId
      if (changed || openLibrary) get().selectedMediaResolver?.dispose()
      set({ scope, worldGroupId, loading: true, error: '', errorCause: undefined, ...((changed || openLibrary) ? {
        events: [], checkpoints: [], recoverableRunIds: [], runtimeState: structuredClone(EMPTY_PRODUCT_RUNTIME_STATE),
        selectedManifest: null, releases: [], previews: [], sessions: [],
        selectedSessionId: null, selectedMediaResolver: null, selectedSourceSessionId: null, selectedBuildNumber: null,
        completedSessionEndingKeys: {},
        pendingIntent: null, generatedNarrative: null,
      } : {}) })
      try { await reload(openLibrary ? null : undefined, revision) }
      catch (error) { if (revision === readRevision) set({ error: error instanceof Error ? error.message : String(error), errorCause: error }) }
      finally { if (revision === readRevision) set({ loading: false }) }
    },
    cancelPendingLoad: () => { readRevision += 1; detachPlayerRequests(); set({ loading: false }) },
    select: async sessionId => {
      const revision = ++readRevision
      detachPlayerRequests()
      set({ loading: true, error: '', errorCause: undefined, pendingIntent: null, generatedNarrative: null })
      try {
        if (sessionId == null) {
          get().selectedMediaResolver?.dispose()
          set({
            selectedSessionId: null,
            events: [], checkpoints: [], recoverableRunIds: [], runtimeState: structuredClone(EMPTY_PRODUCT_RUNTIME_STATE),
            selectedManifest: null, selectedMediaResolver: null, selectedSourceSessionId: null, selectedBuildNumber: null,
          })
        }
        else {
          const scope = get().scope
          if (!scope) throw new SfProjectCopyError("/source_4bb572c47db5be357574ce9d", '当前 World/Work 尚未就绪。')
          const resolved = await details(scope, sessionId, {
            sessionId: get().selectedSourceSessionId,
            resolver: get().selectedMediaResolver,
          })
          if (revision !== readRevision) { discardStaleResolver(resolved); return }
          publishResolver(resolved)
          set({ selectedSessionId: sessionId, ...resolved })
        }
      } catch (error) { if (revision === readRevision) set({ error: error instanceof Error ? error.message : String(error), errorCause: error }) }
      finally { if (revision === readRevision) set({ loading: false }) }
    },
    startPreview: buildId => run(async () => {
      const revision = readRevision
      const scope = get().scope
      const worldGroupId = get().worldGroupId
      const item = get().previews.find(candidate => candidate.buildId === buildId)
      if (!scope || !item?.manifest || item.error) throw new SfProjectCopyError("/source_c88882f183973d451d9d55d3", '请选择可用的文字冒险试玩。')
      const { startProductProductionPreviewV1 } = await import('../lib/product-production/service')
      const started = await startProductProductionPreviewV1({
        scope, productionId: item.productionId, worldGroupId,
        expectedBuildId: item.buildId, expectedPreviewHash: item.previewHash,
      })
      if (revision === readRevision) await reload(started.sessionId)
      return started.sessionId
    }),
    start: (productReleaseId, title) => run(async () => {
      const revision = readRevision
      const scope = get().scope
      const item = get().releases.find(candidate => candidate.release.id === productReleaseId)
      if (!scope || !item?.manifest || item.error) throw new SfProjectCopyError("/source_7c044337dfb17dc20263fcba", '请选择可用的文字冒险发布。')
      const session = await createTextAdventureInstance({
        scope, productReleaseId, worldGroupId: get().worldGroupId,
        title: title?.trim() || `${item.manifest.definition.title} · 新冒险`,
      })
      if (revision === readRevision) await reload(session.id!)
      return session.id!
    }),
    act: (actionKey, commandId) => run(async () => {
      const scope = get().scope; const sessionId = get().selectedSessionId
      if (!scope || sessionId == null) throw new SfProjectCopyError("/source_e374e78869c6f774d275d992", '请先开始或继续一个文字冒险。')
      await assertAdventureSession(scope, sessionId)
      const base = await readProductRuntimeStateVersion(sessionId)
      await commitAdventureAction({
        sessionId, actionKey,
        commandId: commandId ?? `textadv:${sessionId}:${crypto.randomUUID()}`,
        baseSequence: base.sequence, baseStateHash: base.stateHash,
      })
      await automaticCheckpoint(sessionId)
      await refresh()
      set({ generatedNarrative: null })
    }),
    allocateSkillPoint: (abilityKey, commandId) => run(async () => {
      const scope = get().scope; const sessionId = get().selectedSessionId
      if (!scope || sessionId == null) throw new SfProjectCopyError("/source_e374e78869c6f774d275d992", '请先开始或继续一个文字冒险。')
      await assertAdventureSession(scope, sessionId)
      const base = await readProductRuntimeStateVersion(sessionId)
      await allocateAdventureSkillPoint({
        sessionId, abilityKey,
        commandId: commandId ?? `textadv-skill:${sessionId}:${crypto.randomUUID()}`,
        baseSequence: base.sequence, baseStateHash: base.stateHash,
      })
      await refresh()
      set({ generatedNarrative: null })
    }),
    generateIntent: (text, aiConfig) => run(async () => {
      const context = playerContext()
      const { scope, sessionId } = context
      const controller = new AbortController()
      generationAbortController = controller
      const current = () => generationAbortController === controller && isCurrentPlayer(context)
      set({ generatingRunId: -1, pendingIntent: null })
      try {
        const generated = await generateAdventureRuntimeCandidateV1({
          scope, productRuntimeSessionId: sessionId, skillId: 'prose.adventure-intent-parser',
          objective: text, aiConfig, signal: controller.signal,
          onRunCreated: runId => { if (current()) set({ generatingRunId: runId }) },
        })
        if (generated.candidate.kind !== 'adventure-intent-candidate') throw new SfProjectCopyError("/source_5d450914582423a8ac2e094b", 'Harness 返回了错误候选类型。')
        if (current()) set({ pendingIntent: generated.candidate })
      } finally {
        if (current()) set({ generatingRunId: null })
        if (generationAbortController === controller) generationAbortController = null
      }
    }),
    adoptPendingIntent: () => run(async () => {
      const context = playerContext(), candidate = get().pendingIntent
      if (!candidate || candidate.productRuntimeSessionId !== context.sessionId) throw new SfProjectCopyError("/source_cd678cb5cf122f693db15de7", '当前没有属于此存档的待确认自由输入候选。')
      await adoptAdventureRuntimeCandidateV1({ scope: context.scope, runId: candidate.runId,
        expectedProductRuntimeSessionId: context.sessionId })
      await automaticCheckpoint(candidate.productRuntimeSessionId)
      if (isCurrentPlayer(context)) {
        if (get().pendingIntent === candidate) set({ pendingIntent: null, generatedNarrative: null })
        await refresh()
      }
    }),
    rejectPendingIntent: () => run(async () => {
      const context = playerContext(), candidate = get().pendingIntent
      if (!candidate || candidate.productRuntimeSessionId !== context.sessionId) return
      await cancelAdventureRuntimeRunV1({ scope: context.scope, runId: candidate.runId,
        expectedProductRuntimeSessionId: context.sessionId, reason: 'player-rejected-intent' })
      if (isCurrentPlayer(context) && get().pendingIntent === candidate) set({ pendingIntent: null })
    }),
    narrateLastResult: aiConfig => run(async () => {
      const context = playerContext()
      const { scope, sessionId } = context
      const last = get().runtimeState.adventure?.actionHistory.slice(-1)[0]
      if (!last) throw new SfProjectCopyError("/source_d73b2a6fe4245fe93074df48", '没有可以润色的行动结果。')
      const controller = new AbortController()
      generationAbortController = controller
      const current = () => generationAbortController === controller && isCurrentPlayer(context)
      set({ generatingRunId: -1 })
      try {
        const generated = await generateAdventureRuntimeCandidateV1({
          scope, productRuntimeSessionId: sessionId, skillId: 'prose.adventure-result-narrator',
          objective: getProjectCopy().text('/source_2778faf7901d7951d2a3717d', { p0: last.actionKey }),
          aiConfig, signal: controller.signal,
          onRunCreated: runId => { if (current()) set({ generatingRunId: runId }) },
        })
        if (!current()) return
        const adopted = await adoptAdventureRuntimeCandidateV1({ scope, runId: generated.snapshot.run.id,
          expectedProductRuntimeSessionId: sessionId })
        if (adopted.candidate.kind !== 'adventure-narration-candidate') throw new SfProjectCopyError("/source_ac84954b1c03bd42146cfcfc", 'Harness 返回了错误叙述类型。')
        if (current()) set({ generatedNarrative: adopted.candidate })
      } finally {
        if (current()) set({ generatingRunId: null })
        if (generationAbortController === controller) generationAbortController = null
      }
    }),
    cancelGeneration: async () => {
      const controller = generationAbortController
      const { scope, generatingRunId: runId, selectedSessionId: sessionId } = get()
      generationAbortController = null
      set({ generatingRunId: null })
      controller?.abort()
      if (scope && sessionId != null && runId != null && runId > 0) {
        try { await cancelAdventureRuntimeRunV1({ scope, runId, expectedProductRuntimeSessionId: sessionId }) }
        catch { /* generation owns terminal failure */ }
      }
    },
    resumeRun: runId => run(async () => {
      const context = playerContext()
      if (!get().recoverableRunIds.includes(runId)) throw new SfProjectCopyError("/source_ed40d54cd5269a10cef1a66b", '此运行不属于当前存档的可恢复候选。')
      const adopted = await adoptAdventureRuntimeCandidateV1({ scope: context.scope, runId,
        expectedProductRuntimeSessionId: context.sessionId })
      if (adopted.candidate.kind === 'adventure-intent-candidate') {
        await automaticCheckpoint(adopted.candidate.productRuntimeSessionId)
        if (isCurrentPlayer(context)) {
          if (get().pendingIntent?.runId === runId) set({ pendingIntent: null })
          await refresh()
        }
      } else if (isCurrentPlayer(context)) set({ generatedNarrative: adopted.candidate })
    }),
    choose: choiceKey => run(async () => {
      const scope = get().scope; const sessionId = get().selectedSessionId
      if (!scope || sessionId == null) throw new SfProjectCopyError("/source_e374e78869c6f774d275d992", '请先开始或继续一个文字冒险。')
      await assertAdventureSession(scope, sessionId)
      await commitAdventureNarrativeChoice({
        sessionId,
        choiceKey,
        commandId: `textadv-narrative:${sessionId}:${crypto.randomUUID()}`,
      })
      await refresh()
    }),
    preloadMedia: async maximumBytes => {
      const resolver = get().selectedMediaResolver
      const assets = get().selectedManifest?.presentation?.assets ?? []
      if (!resolver) return {
        urls: {}, failures: assets.map(asset => mediaNotReady(asset.assetKey)),
      }
      // Full-catalog browser verification must be able to resolve every frozen
      // object. A fixed 64 MiB default can silently omit a late asset even when
      // the Build's governed media budget explicitly permits the catalog.
      const budget = maximumBytes ?? assets.reduce((sum, asset) => sum + asset.byteSize, 0)
      const result = await resolver.preload({ assetKeys: assets.map(asset => asset.assetKey), maximumBytes: budget })
      return { urls: result.urls, failures: result.failures }
    },
    preloadMediaSelection: async (assetKeys, maximumBytes) => {
      const resolver = get().selectedMediaResolver
      const assets = get().selectedManifest?.presentation?.assets ?? []
      const requested = [...new Set(assetKeys)]
      if (!resolver) return {
        urls: {}, failures: requested.map(mediaNotReady),
      }
      const requestedSet = new Set(requested)
      const budget = maximumBytes ?? assets
        .filter(asset => requestedSet.has(asset.assetKey))
        .reduce((sum, asset) => sum + asset.byteSize, 0)
      const result = await resolver.preload({ assetKeys: requested, maximumBytes: budget })
      return { urls: result.urls, failures: result.failures }
    },
    saveCheckpoint: name => run(async () => {
      const scope = get().scope; const sessionId = get().selectedSessionId
      if (!scope || sessionId == null) throw new SfProjectCopyError("/source_d2d90bdbccf68b6a2db092a6", '请先选择文字冒险。')
      await assertAdventureSession(scope, sessionId)
      await createProductRuntimeCheckpoint({ sessionId, name })
      await refresh()
    }),
    forkCheckpoint: (checkpointId, title) => run(async () => {
      const checkpoint = get().checkpoints.find(item => item.id === checkpointId)
      const parent = get().sessions.find(item => item.id === checkpoint?.sessionId)
      if (!checkpoint || !parent) throw new SfProjectCopyError("/source_7cb5996e248406d4d1cfcb16", '检查点不存在。')
      const source = await verifyProductRuntimeCheckpoint(checkpointId)
        ? checkpoint
        : (await recoverProductRuntimeCheckpointFromEventsV1(checkpointId)).checkpoint
      const child = await branchProductRuntimeSession({
        parentSessionId: parent.id!, throughSequence: source.throughSequence,
        title: title?.trim() || `${parent.title} · ${checkpoint.name}`,
      })
      await reload(child.id!); return child.id!
    }),
    forkCurrent: title => run(async () => {
      const parent = get().sessions.find(item => item.id === get().selectedSessionId)
      if (!parent) throw new SfProjectCopyError("/source_fb656913ef21b3137e6c5672", '当前文字冒险存档不存在。')
      const child = await branchProductRuntimeSession({
        parentSessionId: parent.id!, throughSequence: get().runtimeState.lastSequence,
        title: title?.trim() || `${parent.title} · 新时间线`,
      })
      await reload(child.id!); return child.id!
    }),
    remove: sessionId => run(async () => {
      const scope = get().scope
      if (!scope) throw new SfProjectCopyError("/source_4bb572c47db5be357574ce9d", '当前 World/Work 尚未就绪。')
      await assertAdventureSession(scope, sessionId)
      await deleteProductRuntimeSession(sessionId)
      await reload(get().selectedSessionId === sessionId ? null : undefined)
    }),
  }
})

export function selectAdventureActions(state: AdventurePlayerState) {
  if (!state.selectedManifest || !state.runtimeState.adventure) return []
  return describeAdventureActionsV1(
    state.selectedManifest.adventure,
    state.runtimeState.adventure,
    adventureNarrativeActionContext(state.runtimeState.narrative),
  ).filter(item => isAdventureActionPlayerVisible(state.selectedManifest!, item.action))
}
