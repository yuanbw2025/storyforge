import { getProjectCopy } from '../i18n/project-copy-browser'
import { preserveProjectUiMessage, type ProjectUiMessage } from '../i18n/project-message-state'
import { getLang } from '../i18n'
import { prepareProjectCopyLocale } from '../i18n/project-copy'
import { formatProjectCopyText as formatTownText } from '../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import {
  advanceAiTownTimeV1,
  branchProductRuntimeSession,
  createProductRuntimeCheckpoint,
  deleteProductRuntimeSession,
  moveAiTownPlayerV1,
  performAiTownActionV1,
  readProductRuntimeStateVersion,
  recordAiTownConversationV1,
  resolveAiTownEventSeedV1,
  resolveAiTownMajorChangeV1,
  runAiTownOfflineBatchV1,
  startAiTownInitialSceneV1,
  type AiTownPlayerActionKindV1,
} from '../lib/ai-town/runtime-api'
import {
  assertProductReleaseUnchanged,
  parseAiTownProductReleaseManifest,
  parseAnyProductReleaseManifest,
} from '../lib/product/releases'
import { createAiTownInstance } from '../lib/product/runtime-instances'
import { readAiTownInstanceV1, resolveAiTownConversationTargetV1 } from '../lib/ai-town/runtime-view'
import { commitInteractionPlayerMessage } from '../lib/character-interaction/runtime-api'
import { adoptInteractionRuntimeCandidateV1, generateInteractionRuntimeCandidateV1 } from '../lib/character-interaction/harness'
import { adoptAiTownDirectorCandidateV1, generateAiTownDirectorCandidateV1 } from '../lib/ai-town/director-harness'
import type {
  AIConfig,
  AiTownProductRuntimePackageV1,
  ProductRelease,
  ProductRuntimeCheckpoint,
  ProductRuntimeEvent,
  ProductRuntimeState,
  ProductRuntimeSession,
  WorkspaceScope,
} from '../lib/types'
import { EMPTY_PRODUCT_RUNTIME_STATE } from '../lib/types'

export interface AiTownLibraryItemV1 {
  release: ProductRelease
  manifest: AiTownProductRuntimePackageV1 | null
  error: ProjectUiMessage
}

interface AiTownPlayerStoreV1 {
  scope: WorkspaceScope | null
  worldGroupId: number | null
  releases: AiTownLibraryItemV1[]
  sessions: ProductRuntimeSession[]
  selectedSessionId: number | null
  runtimeState: ProductRuntimeState
  events: ProductRuntimeEvent[]
  checkpoints: ProductRuntimeCheckpoint[]
  loading: boolean
  busy: boolean
  generatingRunId: number | null
  directorRunId: number | null
  error: ProjectUiMessage
  load(scope: WorkspaceScope, worldGroupId: number | null, initialSessionId?: number | null): Promise<void>
  select(sessionId: number | null): Promise<void>
  start(productReleaseId: number): Promise<number>
  move(locationKey: string): Promise<void>
  act(kind: AiTownPlayerActionKindV1, targetResidentKey?: string | null, note?: string): Promise<void>
  sendMessage(text: string, targetResidentKey: string, aiConfig?: AIConfig): Promise<void>
  direct(aiConfig: AIConfig): Promise<void>
  wait(): Promise<void>
  trigger(seedKey: string): Promise<void>
  offline(days: number): Promise<void>
  resolveMajor(candidateKey: string, resolution: 'accepted' | 'rejected'): Promise<void>
  saveCheckpoint(name: string): Promise<void>
  forkCurrent(title: string): Promise<number>
  forkCheckpoint(checkpointId: number): Promise<number>
  remove(sessionId: number): Promise<void>
}

async function readLibrary(scope: WorkspaceScope): Promise<AiTownLibraryItemV1[]> {
  const rows = (await db.productReleases.where('projectId').equals(scope.projectId).toArray())
    .filter(row => row.worldId === scope.worldId && row.workId === scope.workId)
    .sort((left, right) => right.createdAt - left.createdAt)
  const result: AiTownLibraryItemV1[] = []
  for (const release of rows) {
    try {
      await assertProductReleaseUnchanged(release.id!)
      if (parseAnyProductReleaseManifest(release.manifestJson).productType !== 'ai-town') continue
      result.push({ release, manifest: parseAiTownProductReleaseManifest(release.manifestJson), error: '' })
    } catch (reason) {
      if (release.productType === 'ai-town') result.push({ release, manifest: null, error: preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)) })
    }
  }
  return result
}

async function readSessions(scope: WorkspaceScope, worldGroupId: number | null) {
  const rows = await db.productRuntimeSessions.where('projectId').equals(scope.projectId).toArray()
  return rows.filter(row => row.kind === 'ai-town'
    && row.worldId === scope.worldId
    && row.workId === scope.workId
    && (row.worldGroupId ?? null) === worldGroupId
    && (row.productReleaseId != null || row.productBuildId != null))
    .sort((left, right) => right.updatedAt - left.updatedAt)
}

async function details(scope: WorkspaceScope, sessionId: number) {
  const { state: runtimeState } = await readAiTownInstanceV1(scope, sessionId)
  const [events, checkpoints] = await Promise.all([
    db.productRuntimeEvents.where('sessionId').equals(sessionId).sortBy('sequence'),
    db.productRuntimeCheckpoints.where('sessionId').equals(sessionId).toArray(),
  ])
  return {
    runtimeState,
    events: events.filter(event => event.sequence <= runtimeState.lastSequence),
    checkpoints: checkpoints.filter(checkpoint => checkpoint.throughSequence <= runtimeState.lastSequence)
      .sort((left, right) => right.createdAt - left.createdAt),
  }
}

const emptySelection = () => ({ runtimeState: structuredClone(EMPTY_PRODUCT_RUNTIME_STATE), events: [], checkpoints: [] })

function commandId(prefix: string, sessionId: number): string {
  return `${prefix}:${sessionId}:${crypto.randomUUID()}`
}

export const useAiTownPlayerStore = create<AiTownPlayerStoreV1>((set, get) => {
  let viewRevision = 0
  let readRevision = 0
  const currentView = () => {
    const revision = viewRevision
    return () => revision === viewRevision
  }
  const refresh = async (isCurrent: () => boolean) => {
    const { scope, selectedSessionId } = get()
    if (!isCurrent() || !scope || selectedSessionId == null) return
    const revision = ++readRevision
    const result = await details(scope, selectedSessionId)
    if (isCurrent() && revision === readRevision) set(result)
  }
  const reload = async (requested: number | null | undefined, isCurrent: () => boolean) => {
    const { scope, worldGroupId, selectedSessionId: previousSelection } = get()
    if (!isCurrent() || !scope) return
    const revision = ++readRevision
    const [releases, sessions] = await Promise.all([readLibrary(scope), readSessions(scope, worldGroupId)])
    if (!isCurrent() || revision !== readRevision) return
    const preferred = requested === undefined ? previousSelection : requested
    const selectedSessionId = sessions.find(session => session.id === preferred)?.id ?? (typeof requested === 'number' ? null : sessions[0]?.id ?? null)
    const result = selectedSessionId == null ? emptySelection() : await details(scope, selectedSessionId)
    if (!isCurrent() || revision !== readRevision) return
    set({ releases, sessions, selectedSessionId, ...result,
      error: selectedSessionId == null && typeof requested === 'number' ? getProjectCopy().text('/source_6ca5de4cd784ad52b57a0ed5') : '' })
  }
  const withBusy = async <T>(operation: (isCurrent: () => boolean) => Promise<T>): Promise<T> => {
    const isCurrent = currentView()
    set({ busy: true, error: '' })
    try { return await operation(isCurrent) }
    catch (reason) {
      if (isCurrent()) set({ error: preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)) })
      throw reason
    } finally { if (isCurrent()) set({ busy: false, generatingRunId: null, directorRunId: null }) }
  }
  const version = async () => {
    const scope = get().scope
    const sessionId = get().selectedSessionId
    if (!scope || sessionId == null) throw new SfProjectCopyError("/source_cffb8ec40b3bf79a713adc58", '[ai-town] 请先选择存档')
    await readAiTownInstanceV1(scope, sessionId)
    return { sessionId, ...await readProductRuntimeStateVersion(sessionId) }
  }
  return {
    scope: null,
    worldGroupId: null,
    releases: [],
    sessions: [],
    selectedSessionId: null,
    runtimeState: structuredClone(EMPTY_PRODUCT_RUNTIME_STATE),
    events: [],
    checkpoints: [],
    loading: false,
    busy: false,
    generatingRunId: null,
    directorRunId: null,
    error: '',
    load: async (scope, worldGroupId, initialSessionId) => {
      viewRevision += 1
      const isCurrent = currentView()
      const changed = get().scope?.projectId !== scope.projectId || get().scope?.worldId !== scope.worldId
        || get().scope?.workId !== scope.workId || get().worldGroupId !== worldGroupId
      set({ scope, worldGroupId, loading: true, busy: false, generatingRunId: null, directorRunId: null, error: '',
        ...(changed ? { releases: [], sessions: [], selectedSessionId: null, ...emptySelection() } : {}) })
      try { await reload(initialSessionId, isCurrent) }
      catch (reason) { if (isCurrent()) set({ error: preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)) }) }
      finally { if (isCurrent()) set({ loading: false }) }
    },
    select: async selectedSessionId => {
      const { scope, sessions } = get()
      viewRevision += 1
      const isCurrent = currentView()
      set({ selectedSessionId: null, loading: true, busy: false, generatingRunId: null, directorRunId: null, error: '', ...emptySelection() })
      try {
        if (selectedSessionId == null) return
        if (!scope || !sessions.some(session => session.id === selectedSessionId)) throw new SfProjectCopyError('/source_6ca5de4cd784ad52b57a0ed5', '当前小镇没有这份存档。')
        const result = await details(scope, selectedSessionId)
        if (isCurrent()) set({ selectedSessionId, ...result })
      } catch (reason) { if (isCurrent()) set({ error: preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason)) }) }
      finally { if (isCurrent()) set({ loading: false }) }
    },
    start: async productReleaseId => withBusy(async isCurrent => {
      const scope = get().scope
      const item = get().releases.find(candidate => candidate.release.id === productReleaseId)
      if (!scope || !item?.manifest || item.error) throw new SfProjectCopyError("/source_b642cabaae3778421ade1bc6", '[ai-town] 请选择有效发布')
      const session = await createAiTownInstance({
        scope,
        productReleaseId,
        title: getProjectCopy().text('/source_e3df039169df192f6be29628', { p0: `${(item.manifest.definition.title)}` }),
        worldGroupId: get().worldGroupId,
      })
      await startAiTownInitialSceneV1({
        sessionId: session.id!,
        commandId: commandId('town.scene.start', session.id!),
      })
      await reload(session.id!, isCurrent)
      return session.id!
    }),
    move: async locationKey => withBusy(async isCurrent => {
      const base = await version()
      await moveAiTownPlayerV1({ sessionId: base.sessionId, commandId: commandId('town.move', base.sessionId), baseSequence: base.sequence, baseStateHash: base.stateHash, locationKey })
      await refresh(isCurrent)
    }),
    direct: async aiConfig => withBusy(async isCurrent => {
      const locale = getLang()
      await prepareProjectCopyLocale(locale)
      const scope = get().scope
      const base = await version()
      if (!scope) throw new SfProjectCopyError("/source_dea11e43c0ddaf3189c2e992", '[ai-town] 工作区未就绪')
      const generated = await generateAiTownDirectorCandidateV1({
        locale,
        scope,
        productRuntimeSessionId: base.sessionId,
        objective: formatTownText(locale, "/source_ac0d5cdea0da3b5ed87d3267", '在当前地点、时段、事件冷却和居民生活线约束下，让小镇自然向前发展一步。'),
        aiConfig,
        onRunCreated: runId => { if (isCurrent()) set({ directorRunId: runId }) },
      })
      await adoptAiTownDirectorCandidateV1({ scope, runId: generated.snapshot.run.id })
      await refresh(isCurrent)
    }),
    act: async (kind, targetResidentKey, note) => withBusy(async isCurrent => {
      const base = await version()
      await performAiTownActionV1({ sessionId: base.sessionId, commandId: commandId(`town.action.${kind}`, base.sessionId), baseSequence: base.sequence, baseStateHash: base.stateHash, kind, targetResidentKey, note })
      await refresh(isCurrent)
    }),
    sendMessage: async (message, targetResidentKey, aiConfig) => withBusy(async isCurrent => {
      const instructionLocale = getLang()
      const scope = get().scope
      const town = get().runtimeState.town
      const interaction = get().runtimeState.interaction
      const base = await version()
      if (!scope || !town || !interaction?.activeScene) throw new SfProjectCopyError("/source_df709a7179c1f961fb44d296", '[ai-town] 当前没有可用的交谈场景')
      const target = resolveAiTownConversationTargetV1(town, interaction, targetResidentKey)
      if (!target) throw new SfProjectCopyError('/source_1b1d7fea6c221e0cfe1cd22d', '[ai-town] 只能和当前地点、当前场景中的居民交谈')
      const { participantKey } = target.participant
      const playerEvent = await commitInteractionPlayerMessage({
        sessionId: base.sessionId, commandId: commandId('town.message', base.sessionId),
        baseSequence: base.sequence, baseStateHash: base.stateHash,
        messageId: `message:town-player:${crypto.randomUUID()}`, text: message.trim(), audienceKeys: [participantKey],
      })
      const integrateConversation = async (replyEvent: ProductRuntimeEvent | null) => {
        const current = await readProductRuntimeStateVersion(base.sessionId)
        await recordAiTownConversationV1({
          sessionId: base.sessionId,
          commandId: commandId('town.conversation.integrate', base.sessionId),
          baseSequence: current.sequence,
          baseStateHash: current.stateHash,
          residentKey: targetResidentKey,
          participantKey,
          sourceSequences: replyEvent ? [playerEvent.sequence, replyEvent.sequence] : [playerEvent.sequence],
        })
      }
      if (aiConfig) {
        try {
          const generated = await generateInteractionRuntimeCandidateV1({
            scope,
            productRuntimeSessionId: base.sessionId,
            participantKey,
            skillId: 'character.ai-town-reply',
            instructionLocale,
            objective: formatTownText(instructionLocale, '/source_40891827c1b872fdf0a7d2cf', `在后日谈小镇当下回应玩家消息 #${playerEvent.sequence}；保持自己的日程、知识边界和独立立场。`, {p0: playerEvent.sequence}),
            replyToSequence: playerEvent.sequence,
            replyBudgetCost: 1,
            aiConfig,
            onRunCreated: runId => { if (isCurrent()) set({ generatingRunId: runId }) },
          })
          const adopted = await adoptInteractionRuntimeCandidateV1({ scope, runId: generated.snapshot.run.id })
          await integrateConversation(adopted.event)
        } catch (reason) {
          const committedReply = (await db.productRuntimeEvents.where('sessionId').equals(base.sessionId).toArray())
            .find(event => event.type === 'interaction.character.reply.committed'
              && event.sequence > playerEvent.sequence
              && (() => {
                try {
                  const payload = JSON.parse(event.payloadJson) as { speakerKey?: unknown; replyToSequence?: unknown }
                  return payload.speakerKey === participantKey && payload.replyToSequence === playerEvent.sequence
                } catch { return false }
              })()) ?? null
          try { await integrateConversation(committedReply) } catch { /* preserve the original Harness failure */ }
          await refresh(isCurrent)
          throw reason
        }
      } else await integrateConversation(null)
      await refresh(isCurrent)
    }),
    wait: async () => withBusy(async isCurrent => {
      const base = await version()
      await advanceAiTownTimeV1({ sessionId: base.sessionId, commandId: commandId('town.wait', base.sessionId), baseSequence: base.sequence, baseStateHash: base.stateHash })
      await refresh(isCurrent)
    }),
    trigger: async seedKey => withBusy(async isCurrent => {
      const base = await version()
      await resolveAiTownEventSeedV1({ sessionId: base.sessionId, commandId: commandId('town.event', base.sessionId), baseSequence: base.sequence, baseStateHash: base.stateHash, seedKey })
      await refresh(isCurrent)
    }),
    offline: async days => withBusy(async isCurrent => {
      const base = await version()
      await runAiTownOfflineBatchV1({ sessionId: base.sessionId, commandId: commandId('town.offline', base.sessionId), baseSequence: base.sequence, baseStateHash: base.stateHash, days })
      await refresh(isCurrent)
    }),
    resolveMajor: async (candidateKey, resolution) => withBusy(async isCurrent => {
      const base = await version()
      await resolveAiTownMajorChangeV1({ sessionId: base.sessionId, commandId: commandId(`town.major.${resolution}`, base.sessionId), baseSequence: base.sequence, baseStateHash: base.stateHash, candidateKey, resolution })
      await refresh(isCurrent)
    }),
    saveCheckpoint: async name => withBusy(async isCurrent => {
      const { sessionId } = await version()
      await createProductRuntimeCheckpoint({ sessionId, name })
      await refresh(isCurrent)
    }),
    forkCurrent: async title => withBusy(async isCurrent => {
      const base = await version()
      const child = await branchProductRuntimeSession({ parentSessionId: base.sessionId, throughSequence: base.sequence, title: title.trim() || getProjectCopy().text('/source_969ab81c0320d0b5e1d8e6e6') })
      await reload(child.id!, isCurrent)
      return child.id!
    }),
    forkCheckpoint: async checkpointId => withBusy(async isCurrent => {
      const checkpoint = get().checkpoints.find(item => item.id === checkpointId)
      if (!checkpoint) throw new SfProjectCopyError("/source_9adf004b3837104c04195097", '[ai-town] 检查点不存在')
      const child = await branchProductRuntimeSession({ parentSessionId: checkpoint.sessionId, throughSequence: checkpoint.throughSequence, title: getProjectCopy().text('/source_4aee284fd0817dd33242a53b', { p0: `${(checkpoint.name)}` }) })
      await reload(child.id!, isCurrent)
      return child.id!
    }),
    remove: async sessionId => withBusy(async isCurrent => {
      await deleteProductRuntimeSession(sessionId)
      await reload(get().selectedSessionId === sessionId ? null : undefined, isCurrent)
    }),
  }
})
