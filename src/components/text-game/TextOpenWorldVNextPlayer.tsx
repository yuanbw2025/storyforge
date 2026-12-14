import { useTranslation as useNotificationLanguage } from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage5 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Bell } from 'lucide-react'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { parseTextOpenWorldModulesV1 } from '../../lib/open-world/modules'
import { projectTextOpenWorldPlayerMediaV1 } from '../../lib/open-world/player-media'
import { projectTextOpenWorldPlayerCombatV1 } from '../../lib/open-world/player-combat'
import {
  projectTextOpenWorldPlayerCraftingEconomyReceiptV1,
  projectTextOpenWorldPlayerCraftingEconomyV1,
  type TextOpenWorldPlayerCraftingEconomyExecuteRequestV1,
} from '../../lib/open-world/player-crafting-economy'
import { projectTextOpenWorldPlayerHudV1 } from '../../lib/open-world/player-hud'
import { projectTextOpenWorldPlayerEndingV1 } from '../../lib/open-world/player-ending'
import { textOpenWorldProjectionUnavailableIssueV1 } from '../../lib/open-world/player-resilience'
import {
  projectTextOpenWorldPlayerNotificationsV1,
  type TextOpenWorldPlayerNotificationCategoryV1,
} from '../../lib/open-world/player-notifications'
import { projectTextOpenWorldPlayerWorldRecordV1 } from '../../lib/open-world/player-world-record'
import {
  generateTextOpenWorldRuntimeIntentV1,
  type TextOpenWorldRuntimeIntentAuthorizationV1,
} from '../../lib/open-world/runtime-intent'
import {
  createTextOpenWorldRuntimeDialogueFallbackV1,
  generateTextOpenWorldRuntimeDialogueV1,
  type TextOpenWorldRuntimeDialogueHistoryTurnV1,
} from '../../lib/open-world/runtime-dialogue'
import {
  generateTextOpenWorldRuntimeExpressionV1,
  type TextOpenWorldRuntimeExpressionPresentationV1,
} from '../../lib/open-world/runtime-expression'
import type { TextOpenWorldRuntimeMemoryDialogueTurnV1 } from '../../lib/open-world/runtime-memory'
import {
  generateTextOpenWorldRuntimeQuestPackagingV1,
  projectTextOpenWorldRuntimeQuestPackagingSlotV1,
  readTextOpenWorldRuntimeQuestPackagingPresentationsV1,
  type TextOpenWorldRuntimeQuestPackagingPresentationV1,
  type TextOpenWorldRuntimeQuestPackagingSlotV1,
} from '../../lib/open-world/runtime-quest-packaging'
import { createTextOpenWorldRuntimeAIPreferencesStoreV1 } from '../../lib/open-world/runtime-ai-preferences'
import {
  textOpenWorldRuntimeAIPlayerFailureV1,
  type TextOpenWorldRuntimeAIFailureV1,
} from '../../lib/open-world/runtime-ai-error'
import type { TextOpenWorldRuntimeAIObservabilityV1 } from '../../lib/open-world/runtime-ai-observability'
import { projectTextOpenWorldScenesV1 } from '../../lib/open-world/scene-projection'
import { deriveTextOpenWorldContextsV1 } from '../../lib/open-world/session-projection'
import {
  productRuntimeSourceForSessionV1,
  resolveProductRuntimeSource,
} from '../../lib/product-production/preview-source'
import type { ProductMediaResolverV1, TextOpenWorldCommandSourceV1 } from '../../lib/types'
import {
  selectTextOpenWorldVNextActions,
  useTextOpenWorldPlayerStore,
} from '../../stores/text-open-world-player'
import { useAIConfigStore } from '../../stores/ai-config'
import TextOpenWorldActorsPanel from './TextOpenWorldActorsPanel'
import TextOpenWorldCharacterPanel from './TextOpenWorldCharacterPanel'
import TextOpenWorldCombatPanel, { type TextOpenWorldCombatActionRequestV1 } from './TextOpenWorldCombatPanel'
import TextOpenWorldCraftingEconomyPanel from './TextOpenWorldCraftingEconomyPanel'
import TextOpenWorldEndingPanel from './TextOpenWorldEndingPanel'
import TextOpenWorldGameShell from './TextOpenWorldGameShell'
import TextOpenWorldInventoryPanel from './TextOpenWorldInventoryPanel'
import TextOpenWorldMapPanel, { type TextOpenWorldMapTravelRequestV1 } from './TextOpenWorldMapPanel'
import TextOpenWorldQuestLogPanel from './TextOpenWorldQuestLogPanel'
import TextOpenWorldResultExpressionPanel from './TextOpenWorldResultExpressionPanel'
import TextOpenWorldRuntimeAIStatusPanel from './TextOpenWorldRuntimeAIStatusPanel'
import TextOpenWorldScenePanel, {
  type TextOpenWorldSceneTutorialAvailabilityV1,
} from './TextOpenWorldScenePanel'
import TextOpenWorldSaveSettingsPanel from './TextOpenWorldSaveSettingsPanel'
import TextOpenWorldExperienceFeedback from './TextOpenWorldExperienceFeedback'

const TextOpenWorldWorldRecordPanel = lazy(() => import('./TextOpenWorldWorldRecordPanel'))





async function resolveRuntimeAIFailure(error: unknown): Promise<TextOpenWorldRuntimeAIFailureV1> {
  const known = textOpenWorldRuntimeAIPlayerFailureV1(error)
  if (known) return known
  const { classifyTextOpenWorldRuntimeAIFailureV1 } = await import(
    '../../lib/open-world/runtime-ai-resilience'
  )
  return classifyTextOpenWorldRuntimeAIFailureV1({ error })
}

export default function TextOpenWorldVNextPlayer() {
  const notificationLocale = useNotificationLanguage().lang

 const sfDisplayCopy=useSfDisplayCopy()
const QUEST_STATUS_LABELS = {
  revealed: sfDisplayCopy.text("/source_ae47da87f93440fc473b609b"),
  accepted: sfDisplayCopy.text("/source_019d506e3b96ed1df188c17b"),
  active: sfDisplayCopy.text("/source_dc9591e56d502b436c29bdd2"),
  suspended: sfDisplayCopy.text("/source_c5bb8da78675fc78188d42c5"),
  completed: sfDisplayCopy.text("/source_33d8af75535e9295398dd96d"),
  failed: sfDisplayCopy.text("/source_7e9ef4d39655399e914a443b"),
  expired: sfDisplayCopy.text("/source_2fe0e3339ac4d1bb337b06c5"),
  abandoned: sfDisplayCopy.text("/source_b6719689189554a458cc745a"),
  withdrawn: sfDisplayCopy.text("/source_7c50995dd29c50a32d736c8f"),
} as const
const NOTIFICATION_CATEGORY_LABELS: Record<TextOpenWorldPlayerNotificationCategoryV1, string> = {
  player: sfDisplayCopy.text("/source_1be1b87e201a88ce09544aef"), inventory: sfDisplayCopy.text("/source_ab42f07de8c8c114c5faf0ea"), quest: sfDisplayCopy.text("/source_f63fecd6a525b4704b917704"), world: sfDisplayCopy.text("/source_924a5634fba4c68fd3077293"), relationship: sfDisplayCopy.text("/source_e29c6b2a2801e659afab62a6"),
  combat: sfDisplayCopy.text("/source_a642a31e11820a4e919881ad"), achievement: sfDisplayCopy.text("/source_100ce3f2ec074c8328e9b438"), 'random-event': sfDisplayCopy.text("/source_f8b3819f8bab0ca828c674cd"),
}

  const sfProjectCopy = useSfProjectCopy()

  const store = useTextOpenWorldPlayerStore()
  const aiConfig = useAIConfigStore(state => state.config)
  const intentAbortController = useRef<AbortController | null>(null)
  const expressionAbortController = useRef<AbortController | null>(null)
  const questPackagingAbortController = useRef<AbortController | null>(null)
  const memoryAbortController = useRef<AbortController | null>(null)
  const [resultExpression, setResultExpression] = useState<TextOpenWorldRuntimeExpressionPresentationV1 | null>(null)
  const [resultExpressionBusy, setResultExpressionBusy] = useState(false)
  const [resultExpressionIssue, setResultExpressionIssue] = useState<TextOpenWorldRuntimeAIFailureV1 | null>(null)
  const [questPackagingPresentations, setQuestPackagingPresentations] = useState<Record<string, TextOpenWorldRuntimeQuestPackagingPresentationV1>>({})
  const [questPackagingBusyInstanceKey, setQuestPackagingBusyInstanceKey] = useState<string | null>(null)
  const [questPackagingIssue, setQuestPackagingIssue] = useState<{
    questInstanceKey: string
    failure: TextOpenWorldRuntimeAIFailureV1
  } | null>(null)
  const [runtimeAIObservability, setRuntimeAIObservability] = useState<TextOpenWorldRuntimeAIObservabilityV1 | null>(null)
  const [runtimeAIObservabilityLoading, setRuntimeAIObservabilityLoading] = useState(false)
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({})
  const [mediaFailures, setMediaFailures] = useState<Array<{ assetKey: string; reason: string }>>([])
  const [mediaLoading, setMediaLoading] = useState(false)
  const [dismissedCombatIdentity, setDismissedCombatIdentity] = useState<string | null>(null)
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    actionKey: string
    targetKey: string | null
    label: string
    description: string
    sessionId: number
    baseSequence: number
    source: TextOpenWorldCommandSourceV1
    runtimeIntentAuthorization?: TextOpenWorldRuntimeIntentAuthorizationV1
  } | null>(null)
  const [liveAnnouncement, setLiveAnnouncement] = useState<{
    sessionId: number
    notificationId: string
  } | null>(null)
  const notificationCursor = useRef<{ sessionId: number; throughSequence: number } | null>(null)
  const questMapRequestCounter = useRef(0)
  const [questMapFocus, setQuestMapFocus] = useState<{
    sessionKey: number | string
    locationKey: string
    requestId: number
  } | null>(null)
  const [sceneTutorialAvailability, setSceneTutorialAvailability] = useState<{
    sessionKey: number | string | null
    value: TextOpenWorldSceneTutorialAvailabilityV1
  }>({
    sessionKey: null,
    value: { systemActions: false, fixedChoices: false, naturalInput: false, actionKeys: [] },
  })
  const projection = store.runtimeState.textOpenWorld
  const storeIssue = store.issue
  const runtimePackage = store.selectedManifest?.textOpenWorldVNext
  const projectedActions = useMemo(() => selectTextOpenWorldVNextActions({
    selectedManifest: store.selectedManifest,
    runtimeState: store.runtimeState,
  }), [store.selectedManifest, store.runtimeState])
  const availableActions = projectedActions.filter(action => action.available)
  const modules = useMemo(
    () => runtimePackage ? parseTextOpenWorldModulesV1(runtimePackage) : null,
    [runtimePackage],
  )
  const sceneProjection = useMemo(
    () => projection ? projectTextOpenWorldScenesV1(projection) : null,
    [projection],
  )
  const questPackagingSlots = useMemo(() => {
    if (!projection || !runtimePackage) return {} as Record<string, TextOpenWorldRuntimeQuestPackagingSlotV1>
    const slots: Record<string, TextOpenWorldRuntimeQuestPackagingSlotV1> = {}
    for (const instance of Object.values(projection.state.quests.instancesByKey)) {
      const slot = projectTextOpenWorldRuntimeQuestPackagingSlotV1({
        runtimePackage,
        projection,
        questInstanceKey: instance.instanceKey,
      })
      if (slot) slots[slot.questInstanceKey] = slot
    }
    return slots
  }, [projection, runtimePackage])
  const session = store.selectedSession
    ?? store.sessions.find(item => item.id === store.selectedSessionId)
    ?? null
  const selectedSessionId = session?.id ?? store.selectedSessionId
  const sessionKey = session?.id
    ?? store.selectedSessionId
    ?? runtimePackage?.metadata.packageKey
    ?? 'no-session'
  const presentationAssets = useMemo(
    () => store.selectedManifest?.presentation?.assets ?? [],
    [store.selectedManifest],
  )
  const mediaAssetSignature = presentationAssets
    .map(asset => `${asset.assetKey}@${asset.version}:${asset.contentHash}:${asset.byteSize}`)
    .sort()
    .join('|')
  const mediaSlotAssetKeys = useMemo(() => modules
    ? (() => {
        const chosenSubjects = new Set<string>()
        return [...modules.presentation.mediaSlots]
          .filter(slot => slot.kind === 'background' || slot.kind === 'portrait')
          .sort((left, right) => Number(right.required) - Number(left.required) || left.key.localeCompare(right.key))
          .flatMap(slot => {
            const subject = `${slot.kind}:${slot.subjectKind}:${slot.subjectKey}`
            if (chosenSubjects.has(subject)) return []
            chosenSubjects.add(subject)
            return slot.assetKey == null ? [] : [slot.assetKey]
          })
      })()
    : [], [modules])
  const mediaSlotAssetSignature = JSON.stringify(mediaSlotAssetKeys)
  const mediaAssetCount = presentationAssets.length
  const mediaSessionId = session?.id ?? null
  const mediaBuildId = session?.productBuildId ?? null
  const mediaReleaseId = session?.productReleaseId ?? null
  const mediaSourceHash = session?.runtimeSourceHash ?? null
  const mediaProjectId = store.scope?.projectId ?? null
  const mediaWorldId = store.scope?.worldId ?? null
  const mediaWorkId = store.scope?.workId ?? null
  useEffect(() => {
    let cancelled = false
    let resolver: ProductMediaResolverV1 | null = null
    const assetKeys: string[] = JSON.parse(mediaSlotAssetSignature)
    setMediaUrls({})
    setMediaFailures([])
    if (mediaProjectId == null || mediaWorldId == null || mediaWorkId == null
      || mediaSessionId == null || !mediaSourceHash || mediaAssetCount === 0 || assetKeys.length === 0) {
      setMediaLoading(false)
      return () => { cancelled = true }
    }
    setMediaLoading(true)
    void (async () => {
      try {
        const source = await productRuntimeSourceForSessionV1({
          productBuildId: mediaBuildId, productReleaseId: mediaReleaseId,
        })
        const resolved = await resolveProductRuntimeSource({
          scope: { projectId: mediaProjectId, worldId: mediaWorldId, workId: mediaWorkId }, source,
        })
        resolver = resolved.mediaResolver
        if (cancelled) {
          resolver.dispose()
          resolver = null
          return
        }
        if (resolved.runtimeSourceHash !== mediaSourceHash) {
          throw new SfProjectCopyError("/source_cb568c68b73a46a09e7baf8a", '玩家媒资来源与当前存档绑定的不可变运行包不一致')
        }
        const result = await resolver.preload({
          assetKeys,
          maximumBytes: 64 * 1024 * 1024,
        })
        if (cancelled) return
        setMediaUrls(result.urls)
        setMediaFailures(result.failures)
      } catch (error) {
        if (cancelled) return
        resolver?.dispose()
        resolver = null
        const reason = error instanceof Error ? error.message : String(error)
        setMediaFailures(assetKeys.map(assetKey => ({ assetKey, reason })))
      } finally {
        if (!cancelled) setMediaLoading(false)
      }
    })()
    return () => {
      cancelled = true
      resolver?.dispose()
    }
  }, [
    // Store reads replace session/manifest/scope objects after every command.
    // Retain leases while their immutable source and selected assets are equal.
    mediaAssetSignature,
    mediaSlotAssetSignature,
    mediaAssetCount,
    mediaSessionId,
    mediaBuildId,
    mediaReleaseId,
    mediaSourceHash,
    mediaProjectId,
    mediaWorldId,
    mediaWorkId,
  ])
  const playerMedia = useMemo(() => (
    projection && modules
      ? projectTextOpenWorldPlayerMediaV1({
          modules,
          assets: presentationAssets,
          urls: mediaUrls,
          currentLocationKey: projection.state.map.currentLocationKey,
        })
      : null
  ), [mediaUrls, modules, presentationAssets, projection])
  const feedbackReceiptHash = store.lastFeedback?.receiptHash ?? null
  const productionKey = store.selectedManifest?.definition.productKey
    ?? `unavailable-product:${sessionKey}`
  const runtimeAIPreferencesStore = useMemo(
    () => createTextOpenWorldRuntimeAIPreferencesStoreV1(productionKey),
    [productionKey],
  )
  const runtimeAIPreferences = useSyncExternalStore(
    runtimeAIPreferencesStore.subscribe,
    runtimeAIPreferencesStore.getSnapshot,
    runtimeAIPreferencesStore.getServerSnapshot,
  )
  const runtimeDirectionAIConfig = runtimeAIPreferences.directionEnabled && isAIConfigReady(aiConfig)
    ? aiConfig
    : undefined
  const refreshRuntimeAIObservability = useCallback(async () => {
    const liveStore = useTextOpenWorldPlayerStore.getState()
    const liveSessionId = liveStore.selectedSession?.id ?? liveStore.selectedSessionId
    if (!liveStore.scope || liveSessionId == null) {
      setRuntimeAIObservability(null)
      return
    }
    setRuntimeAIObservabilityLoading(true)
    try {
      const { projectTextOpenWorldRuntimeAIObservabilityV1 } = await import(
        '../../lib/open-world/runtime-ai-observability'
      )
      const value = await projectTextOpenWorldRuntimeAIObservabilityV1({
        scope: liveStore.scope,
        productRuntimeSessionId: liveSessionId,
      })
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      if (currentSessionId === liveSessionId) setRuntimeAIObservability(value)
    } finally {
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      if (currentSessionId === liveSessionId) setRuntimeAIObservabilityLoading(false)
    }
  }, [])
  const handleSceneTutorialAvailability = useCallback((
    value: TextOpenWorldSceneTutorialAvailabilityV1,
  ) => {
    setSceneTutorialAvailability(current => (
      current.sessionKey === sessionKey
        && current.value.systemActions === value.systemActions
        && current.value.fixedChoices === value.fixedChoices
        && current.value.naturalInput === value.naturalInput
        && current.value.actionKeys.length === value.actionKeys.length
        && current.value.actionKeys.every((key, index) => key === value.actionKeys[index])
        ? current
        : { sessionKey, value }
    ))
  }, [sessionKey])
  const projectionSequence = projection?.lastEventSequence ?? null
  // These are cheap, deterministic render projections. Recompute rather than
  // caching by object identity so an externally restored mutable snapshot can
  // never leave stale HUD facts on screen.
  const hud = projection ? projectTextOpenWorldPlayerHudV1(projection) : null
  const notificationProjection = useMemo((): {
    ready: boolean
    entries: ReturnType<typeof projectTextOpenWorldPlayerNotificationsV1>
  } => {
    if (!projection || projectionSequence == null || selectedSessionId == null) {
      return { ready: true, entries: [] }
    }
    try {
      return {
        ready: true,
        entries: projectTextOpenWorldPlayerNotificationsV1({
          sessionId: selectedSessionId,
          projection,
          events: store.events,
          locale: notificationLocale,
        }),
      }
    } catch {
      // readDetails obtains state and events independently. A concurrent commit
      // can briefly make one snapshot newer; wait for the next governed refresh
      // instead of crashing or guessing a partial notification.
      return { ready: false, entries: [] }
    }
  }, [projection, projectionSequence, selectedSessionId, store.events, notificationLocale])
  const notificationsReady = notificationProjection.ready
  const notifications = notificationProjection.entries
  const worldRecordProjectionResult = useMemo(() => {
    if (!projection || projectionSequence == null || selectedSessionId == null) {
      return { ready: true, value: null }
    }
    try {
      return {
        ready: true,
        value: projectTextOpenWorldPlayerWorldRecordV1({
          sessionId: selectedSessionId,
          projection,
          events: store.events,
        }, notificationLocale),
      }
    } catch {
      return { ready: false, value: null }
    }
  }, [notificationLocale, projection, projectionSequence, selectedSessionId, store.events])
  const worldRecordProjection = worldRecordProjectionResult.value
  const combatProjectionResult = useMemo((): {
    ready: boolean
    value: ReturnType<typeof projectTextOpenWorldPlayerCombatV1>
  } => {
    if (!projection?.state.combat || projectionSequence == null) return { ready: true, value: null }
    if (selectedSessionId == null) return { ready: false, value: null }
    try {
      return {
        ready: true,
        value: projectTextOpenWorldPlayerCombatV1({
          locale: notificationLocale,
          sessionId: selectedSessionId,
          projection,
          events: store.events,
          projectedActions,
          checkpoints: store.checkpoints,
        }),
      }
    } catch {
      // Projection and Event rows are loaded independently. Until the exact
      // same-Session prefix aligns, combat remains read-only and fail-closed.
      return { ready: false, value: null }
    }
  }, [notificationLocale, projection, projectionSequence, projectedActions, selectedSessionId, store.checkpoints, store.events])
  const combatProjection = combatProjectionResult.value
  const craftingEconomyProjectionResult = useMemo(() => {
    if (!projection || selectedSessionId == null) return { ready: true, value: null }
    try {
      return {
        ready: true,
        value: projectTextOpenWorldPlayerCraftingEconomyV1({
          sessionId: selectedSessionId,
          projection,
          runtimeEventSequence: store.runtimeState.lastSequence,
        }, notificationLocale),
      }
    } catch {
      return { ready: false, value: null }
    }
  }, [notificationLocale, projection, selectedSessionId, store.runtimeState.lastSequence])
  const craftingEconomyProjection = craftingEconomyProjectionResult.value
  const endingProjectionResult = useMemo(() => {
    if (!projection) return { ready: true, value: null }
    try {
      return {
        ready: true,
        value: projectTextOpenWorldPlayerEndingV1({
          projection,
          sessionStatus: session?.status ?? 'active',
        }, notificationLocale),
      }
    } catch {
      return { ready: false, value: null }
    }
  }, [notificationLocale, projection, session?.status])
  const endingProjection = endingProjectionResult.value
  const projectionIssue = !notificationsReady
    || !combatProjectionResult.ready
    || !worldRecordProjectionResult.ready
    || !craftingEconomyProjectionResult.ready
    || !endingProjectionResult.ready
    ? textOpenWorldProjectionUnavailableIssueV1()
    : null
  const issue = storeIssue ?? projectionIssue
  const interactionLocked = store.busy || store.loading
    || issue?.gameplayAvailability !== undefined && issue.gameplayAvailability !== 'enabled'
  const endingReached = endingProjection != null && endingProjection.phase !== 'in-progress'
  const gameplayLocked = interactionLocked || endingReached || session?.status !== 'active'
  const combatIdentity = combatProjection
    ? `${combatProjection.operationIdentity.sessionId}:${combatProjection.operationIdentity.combatInstanceKey ?? 'legacy'}`
    : null
  const dismissConfirmation = useCallback(() => setPendingConfirmation(null), [])
  const focusQuestLocation = useCallback((locationKey: string) => {
    questMapRequestCounter.current += 1
    setQuestMapFocus({ sessionKey, locationKey, requestId: questMapRequestCounter.current })
  }, [sessionKey])

  useEffect(() => {
    setPendingConfirmation(null)
    intentAbortController.current?.abort()
    intentAbortController.current = null
    memoryAbortController.current?.abort()
    memoryAbortController.current = null
    return () => {
      intentAbortController.current?.abort()
      intentAbortController.current = null
      memoryAbortController.current?.abort()
      memoryAbortController.current = null
    }
  }, [projectionSequence, sessionKey])

  useEffect(() => {
    setRuntimeAIObservability(null)
    void refreshRuntimeAIObservability()
  }, [projectionSequence, refreshRuntimeAIObservability, sessionKey])

  useEffect(() => {
    expressionAbortController.current?.abort()
    expressionAbortController.current = null
    setResultExpression(null)
    setResultExpressionBusy(false)
    setResultExpressionIssue(null)
    return () => {
      expressionAbortController.current?.abort()
      expressionAbortController.current = null
    }
  }, [feedbackReceiptHash, sessionKey])

  useEffect(() => {
    questPackagingAbortController.current?.abort()
    questPackagingAbortController.current = null
    setQuestPackagingPresentations({})
    setQuestPackagingBusyInstanceKey(null)
    setQuestPackagingIssue(null)
    return () => {
      questPackagingAbortController.current?.abort()
      questPackagingAbortController.current = null
    }
  }, [sessionKey])

  useEffect(() => {
    if (!store.scope || selectedSessionId == null) return
    let cancelled = false
    void readTextOpenWorldRuntimeQuestPackagingPresentationsV1({
      scope: store.scope,
      productRuntimeSessionId: selectedSessionId,
    }).then(presentations => {
      if (!cancelled) setQuestPackagingPresentations(presentations)
    }).catch(() => {
      // The canonical frozen quest presentation is already visible. Restore
      // failures therefore remain a safe no-op instead of blocking play.
    })
    return () => { cancelled = true }
  }, [selectedSessionId, sessionKey, store.scope])

  useEffect(() => {
    setQuestMapFocus(null)
    setDismissedCombatIdentity(null)
  }, [sessionKey])

  useEffect(() => {
    if (combatProjection?.result.status === 'none') setDismissedCombatIdentity(null)
  }, [combatIdentity, combatProjection?.result.status])

  useEffect(() => {
    if (selectedSessionId == null || projectionSequence == null) {
      notificationCursor.current = null
      setLiveAnnouncement(null)
      return
    }
    if (!notificationsReady) return
    const cursor = notificationCursor.current
    if (!cursor || cursor.sessionId !== selectedSessionId) {
      // Loading or switching a Session establishes a baseline. Historical
      // changes stay visible in the log but are never replayed as fresh alerts.
      notificationCursor.current = {
        sessionId: selectedSessionId,
        throughSequence: projectionSequence,
      }
      setLiveAnnouncement(null)
      return
    }
    if (projectionSequence <= cursor.throughSequence) return
    const fresh = notifications.filter(notification => (
      notification.effectsEventSequence > cursor.throughSequence
      && notification.effectsEventSequence <= projectionSequence
      && notification.origin === 'system'
      && notification.priority !== 'normal'
    ))
    notificationCursor.current = {
      sessionId: selectedSessionId,
      throughSequence: Math.max(cursor.throughSequence, projectionSequence),
    }
    if (fresh.length) {
      setLiveAnnouncement({
        sessionId: selectedSessionId,
        notificationId: fresh.map(notification => notification.id).join('|'),
      })
    }
  }, [notifications, notificationsReady, projectionSequence, selectedSessionId])

  if (!projection || !runtimePackage || !modules || !sceneProjection || !hud) return null

  const release = session?.productReleaseId == null
    ? null
    : store.releases.find(item => item.release.id === session.productReleaseId)?.release ?? null
  const runtimeSourceEvidence = session?.runtimeSourceHash?.slice(0, 12) || sfDisplayCopy.text("/source_36af67f2345a6ea258da4097")
  const sourceLabel = store.selectedSessionSource === 'build-preview'
    ? sfDisplayCopy.text("/source_8c134b1aeb7f2dea0c7204e7", {p0:(session?.productBuildId ?? '?'),p1:(runtimeSourceEvidence)})
    : sfDisplayCopy.text("/source_e02c33ff3b7e81e5c60b6457", {p0:(release?.version ?? '?'),p1:(runtimeSourceEvidence)})
  const state = projection.state
  const location = modules.world.locations.find(item => item.key === state.map.currentLocationKey)
  const region = modules.world.regions.find(item => item.key === location?.regionKey)
  const derived = deriveTextOpenWorldContextsV1(projection)

  const run = async (operation: () => Promise<unknown>) => {
    try {
      await operation()
    } catch {
      // The governed store owns player-visible diagnostics.
    }
  }
  const generateResultExpression = () => {
    const liveStore = useTextOpenWorldPlayerStore.getState()
    const liveSessionId = liveStore.selectedSession?.id ?? liveStore.selectedSessionId
    const receipt = liveStore.lastFeedback
    if (!liveStore.scope || liveSessionId == null || !receipt
      || receipt.sessionId !== liveSessionId || receipt.phase !== 'terminal'
      || !receipt.outcomeCommitted || !receipt.commandId) return
    expressionAbortController.current?.abort()
    const controller = new AbortController()
    const receiptHash = receipt.receiptHash
    expressionAbortController.current = controller
    setResultExpression(null)
    setResultExpressionIssue(null)
    setResultExpressionBusy(true)
    void generateTextOpenWorldRuntimeExpressionV1({
      locale: notificationLocale,
      scope: liveStore.scope,
      productRuntimeSessionId: liveSessionId,
      receipt,
      aiConfig,
      signal: controller.signal,
    }).then(presentation => {
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      if (controller.signal.aborted || currentSessionId !== liveSessionId
        || current.lastFeedback?.receiptHash !== receiptHash) return
      setResultExpression(presentation)
    }).catch(error => {
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      if (controller.signal.aborted || currentSessionId !== liveSessionId
        || current.lastFeedback?.receiptHash !== receiptHash) return
      const known = textOpenWorldRuntimeAIPlayerFailureV1(error)
      if (known) setResultExpressionIssue(known)
      else void resolveRuntimeAIFailure(error).then(failure => {
        const latest = useTextOpenWorldPlayerStore.getState()
        const latestSessionId = latest.selectedSession?.id ?? latest.selectedSessionId
        if (latestSessionId === liveSessionId
          && latest.lastFeedback?.receiptHash === receiptHash) setResultExpressionIssue(failure)
      })
    }).finally(() => {
      if (expressionAbortController.current === controller) expressionAbortController.current = null
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      if (!controller.signal.aborted && currentSessionId === liveSessionId
        && current.lastFeedback?.receiptHash === receiptHash) {
        setResultExpressionBusy(false)
        void refreshRuntimeAIObservability()
      }
    })
  }
  const generateQuestPackaging = (questInstanceKey: string) => {
    const liveStore = useTextOpenWorldPlayerStore.getState()
    const liveSessionId = liveStore.selectedSession?.id ?? liveStore.selectedSessionId
    const liveProjection = liveStore.runtimeState.textOpenWorld
    const livePackage = liveStore.selectedManifest?.textOpenWorldVNext
    if (!liveStore.scope || liveSessionId == null || !liveProjection || !livePackage) return
    const slot = projectTextOpenWorldRuntimeQuestPackagingSlotV1({
      runtimePackage: livePackage,
      projection: liveProjection,
      questInstanceKey,
    })
    if (!slot?.generation.available) return
    questPackagingAbortController.current?.abort()
    const controller = new AbortController()
    questPackagingAbortController.current = controller
    setQuestPackagingBusyInstanceKey(questInstanceKey)
    setQuestPackagingIssue(null)
    void generateTextOpenWorldRuntimeQuestPackagingV1({
      locale: notificationLocale,
      scope: liveStore.scope,
      productRuntimeSessionId: liveSessionId,
      questInstanceKey,
      aiConfig,
      signal: controller.signal,
    }).then(presentation => {
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      const currentProjection = current.runtimeState.textOpenWorld
      const currentPackage = current.selectedManifest?.textOpenWorldVNext
      if (controller.signal.aborted || currentSessionId !== liveSessionId || !currentProjection || !currentPackage) return
      const currentSlot = projectTextOpenWorldRuntimeQuestPackagingSlotV1({
        runtimePackage: currentPackage,
        projection: currentProjection,
        questInstanceKey,
      })
      if (!currentSlot || currentSlot.templateKey !== presentation.templateKey
        || currentSlot.regionKey !== presentation.regionKey) return
      setQuestPackagingPresentations(currentPresentations => ({
        ...currentPresentations,
        [questInstanceKey]: presentation,
      }))
      setQuestPackagingIssue(currentIssue => currentIssue?.questInstanceKey === questInstanceKey ? null : currentIssue)
    }).catch(error => {
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      if (controller.signal.aborted || currentSessionId !== liveSessionId) return
      const known = textOpenWorldRuntimeAIPlayerFailureV1(error)
      if (known) setQuestPackagingIssue({ questInstanceKey, failure: known })
      else void resolveRuntimeAIFailure(error).then(failure => {
        const latest = useTextOpenWorldPlayerStore.getState()
        const latestSessionId = latest.selectedSession?.id ?? latest.selectedSessionId
        if (latestSessionId === liveSessionId) setQuestPackagingIssue({ questInstanceKey, failure })
      })
    }).finally(() => {
      if (questPackagingAbortController.current === controller) questPackagingAbortController.current = null
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      if (!controller.signal.aborted && currentSessionId === liveSessionId) {
        setQuestPackagingBusyInstanceKey(currentBusy => currentBusy === questInstanceKey ? null : currentBusy)
        void refreshRuntimeAIObservability()
      }
    })
  }
  const executeProjectedAction = (
    action: typeof projectedActions[number],
    explicitTargetKey?: string | null,
    source: TextOpenWorldCommandSourceV1 = 'system-action',
    expectedBaseSequence?: number,
    runtimeIntentAuthorization?: TextOpenWorldRuntimeIntentAuthorizationV1,
  ) => {
    if (gameplayLocked || !action.available) return
    if (action.targetScope === 'combatant' && explicitTargetKey === undefined) return
    const targetKey = explicitTargetKey !== undefined
      ? explicitTargetKey
      : action.targetScope === 'none' ? null : action.validTargetKeys[0] ?? null
    if (action.confirmationRequired) {
      const sessionId = session?.id ?? store.selectedSessionId
      if (sessionId == null) return
      setPendingConfirmation({
        actionKey: action.action.key,
        targetKey,
        label: action.action.label,
        description: action.action.description,
        sessionId,
        baseSequence: expectedBaseSequence ?? store.runtimeState.lastSequence,
        source,
        ...(runtimeIntentAuthorization ? { runtimeIntentAuthorization } : {}),
      })
      return
    }
    void run(() => source === 'system-action'
      && expectedBaseSequence == null
      && runtimeIntentAuthorization == null
      && runtimeDirectionAIConfig == null
      ? store.executeVNextAction(action.action.key, targetKey)
      : store.executeVNextAction(action.action.key, targetKey, {
          source,
          ...(runtimeIntentAuthorization ? { runtimeIntentAuthorization } : {}),
          ...(expectedBaseSequence == null ? {} : { expectedBaseSequence }),
          ...(runtimeDirectionAIConfig ? { runtimeDirectionAIConfig, runtimeDirectionLocale: notificationLocale } : {}),
        }))
  }

  const interpretNaturalInput = async (request: {
    utterance: string
    selectedSceneKey: string
    recentDialogue: readonly TextOpenWorldRuntimeDialogueHistoryTurnV1[]
  }) => {
    const liveStore = useTextOpenWorldPlayerStore.getState()
    const liveSessionId = liveStore.selectedSession?.id ?? liveStore.selectedSessionId
    const liveProjection = liveStore.runtimeState.textOpenWorld
    if (!liveStore.scope || liveSessionId == null || liveProjection == null
      || liveSessionId !== selectedSessionId
      || liveProjection.lastEventSequence !== projection.lastEventSequence
      || liveStore.runtimeState.lastSequence !== store.runtimeState.lastSequence) {
      throw new SfProjectCopyError("/source_08a9860b52bed3fb75f433b8", '当前场景已经变化，请重新输入。')
    }
    intentAbortController.current?.abort()
    const controller = new AbortController()
    intentAbortController.current = controller
    try {
      const intent = await generateTextOpenWorldRuntimeIntentV1({
        locale: notificationLocale,
        scope: liveStore.scope,
        productRuntimeSessionId: liveSessionId,
        selectedSceneKey: request.selectedSceneKey,
        utterance: request.utterance,
        aiConfig,
        signal: controller.signal,
      })
      if (intent.status !== 'reply-only') return intent
      const liveScenes = projectTextOpenWorldScenesV1(liveProjection)
      const selectedScene = liveScenes.status === 'ready'
        ? liveScenes.scenes.find(item => item.key === request.selectedSceneKey)
        : null
      if (!selectedScene?.actor || selectedScene.sourceKind !== 'actor-dialogue') return intent
      try {
        const dialogue = await generateTextOpenWorldRuntimeDialogueV1({
          locale: notificationLocale,
          scope: liveStore.scope,
          productRuntimeSessionId: liveSessionId,
          selectedSceneKey: request.selectedSceneKey,
          utterance: request.utterance,
          recentDialogue: request.recentDialogue,
          aiConfig,
          signal: controller.signal,
        })
        return { ...intent, dialogue }
      } catch (error) {
        if (controller.signal.aborted) throw error
        const runtimeAIFailure = textOpenWorldRuntimeAIPlayerFailureV1(error)
          ?? await resolveRuntimeAIFailure(error)
        return {
          ...intent,
          dialogue: createTextOpenWorldRuntimeDialogueFallbackV1(selectedScene, notificationLocale),
          runtimeAIFailure,
        }
      }
    } finally {
      if (intentAbortController.current === controller) intentAbortController.current = null
      void refreshRuntimeAIObservability()
    }
  }

  const commitDialogueMemory = async (request: {
    selectedSceneKey: string
    actorKey: string
    dialogue: readonly TextOpenWorldRuntimeMemoryDialogueTurnV1[]
  }) => {
    const liveStore = useTextOpenWorldPlayerStore.getState()
    const liveSessionId = liveStore.selectedSession?.id ?? liveStore.selectedSessionId
    const liveProjection = liveStore.runtimeState.textOpenWorld
    if (!liveStore.scope || liveSessionId == null || liveProjection == null
      || liveSessionId !== selectedSessionId
      || liveProjection.lastEventSequence !== projection.lastEventSequence
      || liveStore.runtimeState.lastSequence !== store.runtimeState.lastSequence) {
      throw new SfProjectCopyError("/source_d0ee9b16b0018d3867ee14f7", '当前场景已经变化，请重新形成长期记忆。')
    }
    if (!isAIConfigReady(aiConfig)) throw new SfProjectCopyError("/source_102ee77c93fc84ba87444699", '当前没有可用的文字模型配置。')
    memoryAbortController.current?.abort()
    const controller = new AbortController()
    memoryAbortController.current = controller
    const requestScope = structuredClone(liveStore.scope)
    const requestWorldGroupId = liveStore.worldGroupId ?? null
    const isCurrentMemoryRequest = () => {
      const current = useTextOpenWorldPlayerStore.getState()
      const currentSessionId = current.selectedSession?.id ?? current.selectedSessionId
      return memoryAbortController.current === controller && !controller.signal.aborted
        // select(B) keeps A's row until B has loaded. Do not start a fresh
        // select(A) while that newer selection owns the store's load revision.
        && !current.loading && currentSessionId === liveSessionId
        && current.scope?.projectId === requestScope.projectId
        && current.scope.worldId === requestScope.worldId
        && current.scope.workId === requestScope.workId
        && (current.worldGroupId ?? null) === requestWorldGroupId
    }
    try {
      const { generateAndCommitTextOpenWorldRuntimeMemoryV1 } = await import('../../lib/open-world/runtime-memory')
      if (!isCurrentMemoryRequest()) throw new SfProjectCopyError("/source_0b0cadf290e1bfc9d88f8c75", '记忆请求的存档已切换，未发起新的模型调用。')
      const result = await generateAndCommitTextOpenWorldRuntimeMemoryV1({
        locale: notificationLocale,
        scope: requestScope,
        productRuntimeSessionId: liveSessionId,
        selectedSceneKey: request.selectedSceneKey,
        actorKey: request.actorKey,
        dialogue: request.dialogue,
        terminalCommandIds: liveStore.lastFeedback?.phase === 'terminal'
          && liveStore.lastFeedback.outcomeCommitted
          && liveStore.lastFeedback.commandId
          ? [liveStore.lastFeedback.commandId]
          : [],
        aiConfig,
        signal: controller.signal,
      })
      // A's committed event/raw/receipt remain owned by A. Only its still
      // current caller may refresh the selection; never undo that commit.
      if (isCurrentMemoryRequest()) await useTextOpenWorldPlayerStore.getState().select(liveSessionId)
      return result
    } finally {
      const refreshCurrent = isCurrentMemoryRequest()
      if (memoryAbortController.current === controller) memoryAbortController.current = null
      if (refreshCurrent) void refreshRuntimeAIObservability()
    }
  }

  const trackedQuestContent = <section className="open-world-game-rail-card" aria-label={sfProjectCopy.text("/source_75db758deaee45a01eb8ad03")}>
    <small><SfProjectMessage id="/source_75db758deaee45a01eb8ad03" /></small>
    {hud.primaryQuest ? <>
      <strong>{hud.primaryQuest.title}</strong>
      <span>
        {QUEST_STATUS_LABELS[hud.primaryQuest.status]}
        {hud.primaryQuest.currentStage ? ` · ${hud.primaryQuest.currentStage.title}` : ''}
      </span>
      {hud.primaryQuest.nextRequiredObjective && <p><SfProjectMessage id="/source_2b16042cac5db65cdcd75142" params={{p0: (hud.primaryQuest.nextRequiredObjective.title)}} /></p>}
      {hud.primaryQuest.deadline.label && <span className={hud.primaryQuest.deadline.expired ? 'text-danger' : 'text-warning'}>
        {hud.primaryQuest.deadline.label}
      </span>}
    </> : <p><SfProjectMessage id="/source_a51ec3f3dae027156efe8e80" /></p>}
    {!!hud.pinnedQuests.length && <div className="open-world-game-pinned-quests" aria-label={sfProjectCopy.text("/source_0fe8c20e28f59a405ad81e04")}>
      <small><SfProjectMessage id="/source_01f584caee1cc008b5698269" /></small>
      {hud.pinnedQuests.map(quest => <span key={quest.instanceKey}>
        {quest.title}{quest.deadline.label ? ` · ${quest.deadline.label}` : ''}
      </span>)}
    </div>}
  </section>

  const handleCombatAction = (request: TextOpenWorldCombatActionRequestV1) => {
    const liveStore = useTextOpenWorldPlayerStore.getState()
    const liveSessionId = liveStore.selectedSession?.id ?? liveStore.selectedSessionId
    const liveProjection = liveStore.runtimeState.textOpenWorld
    const liveCombat = liveProjection?.state.combat
    if (request.sessionId !== liveSessionId
      || liveProjection == null
      || !liveCombat
      || !('version' in liveCombat)
      || request.combatInstanceKey !== liveCombat.instanceKey
      || request.expectedBaseSequence !== liveStore.runtimeState.lastSequence
      || request.expectedBaseSequence !== liveProjection.lastEventSequence) return
    const liveActions = selectTextOpenWorldVNextActions(liveStore)
    const action = liveActions.find(item => item.action.key === request.actionKey)
    if (!action?.available) return
    if (action.targetScope === 'combatant' && (!request.targetKey || !action.validTargetKeys.includes(request.targetKey))) return
    if (action.targetScope === 'none' && request.targetKey != null) return
    if (action.targetScope === 'item' && (!request.targetKey || !action.validTargetKeys.includes(request.targetKey))) return
    executeProjectedAction(action, request.targetKey, 'system-action', request.expectedBaseSequence)
  }

  const handleCraftingEconomyAction = async (
    request: TextOpenWorldPlayerCraftingEconomyExecuteRequestV1,
  ) => {
    const liveStore = useTextOpenWorldPlayerStore.getState()
    const liveSessionId = liveStore.selectedSession?.id ?? liveStore.selectedSessionId
    const liveProjection = liveStore.runtimeState.textOpenWorld
    if (request.sessionId !== liveSessionId
      || liveProjection == null
      || request.expectedBaseSequence !== liveStore.runtimeState.lastSequence) {
      throw new SfProjectCopyError("/source_b3195c93f50bd05b00976521", '制作或交易状态已经变化，请重新选择并确认。')
    }

    const liveScreen = projectTextOpenWorldPlayerCraftingEconomyV1({
      sessionId: request.sessionId,
      projection: liveProjection,
      runtimeEventSequence: liveStore.runtimeState.lastSequence,
    }, notificationLocale)
    const executable = request.kind === 'craft'
      ? (() => {
          const recipe = liveScreen.crafting.learnedRecipes.find(candidate => (
            candidate.operationTargetKey === request.targetKey
          ))
          return recipe?.available === true
            && recipe.maximumQuantity >= request.quantity
            && recipe.action?.available === true
            && recipe.action.actionKey === request.actionKey
            && recipe.action.targetKey === request.targetKey
        })()
      : (() => {
          const vendor = liveScreen.vendors.find(candidate => (
            candidate.operationTargetKey === request.targetKey
          ))
          const item = (request.kind === 'buy' ? vendor?.buy : vendor?.sell)?.find(candidate => (
            candidate.operationItemKey === request.itemKey
          ))
          return vendor?.available === true
            && item?.available === true
            && item.maximumQuantity >= request.quantity
            && item.action?.available === true
            && item.action.actionKey === request.actionKey
            && item.action.targetKey === request.targetKey
            && item.action.itemKey === request.itemKey
        })()
    if (!executable) throw new SfProjectCopyError("/source_ec524984a0732aca3d79f299", '制作或交易条件已经变化，请重新选择并确认。')

    // Receipt sanitization must compare the committed change with the exact
    // pre-command state, not with the refreshed post-command projection.
    const submissionProjection = structuredClone(liveProjection)
    const feedback = await liveStore.executeVNextAction(
      request.actionKey,
      request.targetKey,
      {
        expectedBaseSequence: request.expectedBaseSequence,
        quantity: request.quantity,
        confirmed: true,
        ...(runtimeDirectionAIConfig ? { runtimeDirectionAIConfig, runtimeDirectionLocale: notificationLocale } : {}),
        ...(request.kind === 'craft' ? {} : { itemKey: request.itemKey }),
      },
    )
    return projectTextOpenWorldPlayerCraftingEconomyReceiptV1({
      projection: submissionProjection,
      runtimeEventSequence: request.expectedBaseSequence,
      request,
      receipt: feedback,
    }, notificationLocale)
  }

  const combatSurfaceVisible = state.combat != null
    && (!combatIdentity || dismissedCombatIdentity !== combatIdentity)
  const combatTutorialAvailable = combatSurfaceVisible
    && combatProjectionResult.ready
    && combatProjection != null
  const hasVisibleQuest = Object.values(state.quests.instancesByKey).some(instance => (
    instance.offeredAtWorldMinute != null
    && instance.status !== 'locked'
    && instance.status !== 'available'
  ))
  const hasInventoryContent = Object.values(state.inventory.stackQuantities).some(quantity => quantity > 0)
    || Object.keys(state.inventory.itemInstances).length > 0
  const currentSceneTutorialAvailability = sceneTutorialAvailability.sessionKey === sessionKey
    ? sceneTutorialAvailability.value
    : { systemActions: false, fixedChoices: false, naturalInput: false, actionKeys: [] }
  // The ScenePanel owns which of several eligible scenes is actually selected.
  // Do not let a later global feature consume this render cycle before that
  // child has reported the controls that are genuinely on screen.
  const tutorialAvailabilityReady = combatSurfaceVisible
    || sceneTutorialAvailability.sessionKey === sessionKey
  const tutorialFeatureAvailability = {
    scene: true,
    'system-actions': !combatSurfaceVisible && currentSceneTutorialAvailability.systemActions,
    'fixed-choices': !combatSurfaceVisible && currentSceneTutorialAvailability.fixedChoices,
    'natural-input': !combatSurfaceVisible && currentSceneTutorialAvailability.naturalInput,
    quests: hasVisibleQuest,
    'map-travel': availableActions.some(action => (
      action.action.category === 'travel' || action.action.category === 'fast-travel'
    )),
    combat: combatTutorialAvailable,
    'inventory-equipment': hasInventoryContent,
    crafting: (craftingEconomyProjection?.crafting.learnedRecipes.length ?? 0) > 0,
    shop: craftingEconomyProjection?.vendors.some(vendor => vendor.available) ?? false,
    character: true,
    skills: modules.progression.skills.length > 0,
    relationships: worldRecordProjection != null,
    'world-status': true,
    'formal-save': store.selectedSessionSource === 'release',
    'settings-help': true,
  } as const
  const tutorialFeatureSupport = {
    scene: true,
    'system-actions': modules.narrative.scenes.some(scene => scene.actionKeys.length > 0),
    'fixed-choices': modules.narrative.fixedChoices.length > 0,
    'natural-input': sceneProjection.status !== 'unsupported',
    quests: modules.quests.quests.length > 0,
    'map-travel': modules.actions.actions.some(action => (
      action.category === 'travel' || action.category === 'fast-travel'
    )),
    character: true,
    skills: modules.progression.skills.length > 0,
    combat: modules.combat.encounters.length > 0,
    'inventory-equipment': modules.items.items.length > 0,
    crafting: modules.crafting.recipes.length > 0,
    shop: modules.economy.vendors.length > 0,
    relationships: true,
    'world-status': true,
    'formal-save': store.selectedSessionSource === 'release',
    'settings-help': true,
  } as const
  const allAvailableTutorialActionKeys = availableActions.map(action => action.action.key)
  const sceneTutorialActionKeys = combatTutorialAvailable
    ? combatProjection.actions.filter(action => action.available).map(action => action.actionKey)
    : currentSceneTutorialAvailability.actionKeys
  const sceneView = endingProjection && endingProjection.phase !== 'in-progress'
    ? <TextOpenWorldEndingPanel projection={endingProjection} />
    : <div className="space-y-3">
    {combatSurfaceVisible ? <TextOpenWorldCombatPanel
      projection={combatProjection}
      synchronizing={!combatProjectionResult.ready}
      busy={gameplayLocked}
      onExecute={handleCombatAction}
      onRetry={() => void run(() => store.retryDefeatedCombat())}
      onDismissResult={() => {
        if (combatIdentity) setDismissedCombatIdentity(combatIdentity)
      }}
    /> : <TextOpenWorldScenePanel
      sessionKey={sessionKey}
      eventSequence={projection.lastEventSequence}
      projection={sceneProjection}
      availableActions={availableActions}
      feedback={store.lastFeedback}
      notifications={notifications}
      busy={gameplayLocked}
      fallback={{
        regionTitle: region?.title ?? sfDisplayCopy.text("/source_2644d8929be766bae8255c03"),
        locationTitle: location?.title ?? state.map.currentLocationKey,
        description: location?.description || location?.earlyArrivalDescription || sfDisplayCopy.text("/source_396d1959870b66d01b96d775"),
        playerName: modules.actors.player.identity.name,
      }}
      background={playerMedia?.currentLocationBackground}
      onExecute={(actionKey, targetKey, source, options) => {
        const action = availableActions.find(item => item.action.key === actionKey)
        if (action) executeProjectedAction(
          action,
          targetKey,
          source,
          options?.expectedBaseSequence,
          options?.runtimeIntentAuthorization,
        )
      }}
      onInterpretNaturalInput={interpretNaturalInput}
      longTermMemories={projection.memory.records}
      memoryAvailable={isAIConfigReady(aiConfig)}
      onCommitMemory={commitDialogueMemory}
      onTutorialAvailabilityChange={handleSceneTutorialAvailability}
    />}
  </div>

  const questsView = selectedSessionId == null
    ? <p className="text-xs text-text-muted"><SfProjectMessage id="/source_5052fbcd3218597d87d683a5" /></p>
    : <TextOpenWorldQuestLogPanel
        sessionId={selectedSessionId}
        projection={projection}
        events={store.events}
        actions={projectedActions}
        busy={gameplayLocked}
        questPackagingSlots={questPackagingSlots}
        questPackagingPresentations={questPackagingPresentations}
        questPackagingBusyInstanceKey={questPackagingBusyInstanceKey}
        questPackagingIssue={questPackagingIssue}
        onGenerateQuestPackaging={generateQuestPackaging}
        onExecute={(action, instanceKey) => executeProjectedAction(action, instanceKey)}
        onFocusLocation={focusQuestLocation}
      />

  const characterView = <TextOpenWorldCharacterPanel projection={projection} />

  const moreView = <div className="space-y-3">
    {craftingEconomyProjection ? <TextOpenWorldCraftingEconomyPanel
      sessionKey={sessionKey}
      projection={craftingEconomyProjection}
      busy={gameplayLocked}
      onExecute={handleCraftingEconomyAction}
    /> : <article
      className="rounded border border-border bg-bg-surface p-4 text-xs text-text-muted"
      role="status"
      data-testid="text-open-world-crafting-economy-synchronizing"
    ><SfProjectMessage id="/source_3f042e0fe68881289cd405e5" /></article>}
    <TextOpenWorldInventoryPanel
      sessionKey={sessionKey}
      projection={projection}
      busy={gameplayLocked}
      feedback={store.lastFeedback}
      onExecute={(actionKey, itemKey) => {
        const action = projectedActions.find(item => item.action.key === actionKey)
        if (action) executeProjectedAction(action, itemKey)
      }}
    />
    {worldRecordProjection ? <Suspense fallback={<p role="status"><SfProjectMessage id="/source_91243f7e5edf3da0948db72d" /></p>}>
      <TextOpenWorldWorldRecordPanel
        sessionKey={sessionKey}
        projection={worldRecordProjection}
        onFocusLocation={focusQuestLocation}
      />
    </Suspense> : <article
      className="rounded border border-border bg-bg-surface p-4 text-xs text-text-muted"
      role="status"
      data-testid="text-open-world-world-record-synchronizing"
    ><SfProjectMessage id="/source_923df886e192e113cd4e6682" /></article>}
    {session?.id != null && <TextOpenWorldExperienceFeedback key={session.id} sessionId={session.id}
      scope={{ projectId: session.projectId, worldId: session.worldId, workId: session.workId }} />}
    <TextOpenWorldRuntimeAIStatusPanel
      configured={isAIConfigReady(aiConfig)}
      loading={runtimeAIObservabilityLoading}
      value={runtimeAIObservability}
      onRefresh={() => void refreshRuntimeAIObservability()}
    />
    <TextOpenWorldSaveSettingsPanel
      sessionKey={sessionKey}
      productionKey={productionKey}
      formalSaveAvailable={store.selectedSessionSource === 'release'}
      audioAvailable={false}
      saves={store.saveProjection}
      versions={store.versionCompatibility}
      busy={interactionLocked}
      onCreateManualSave={name => store.saveCheckpoint(name)}
      onForkCurrent={title => store.forkCurrent(title)}
      onForkCheckpoint={(checkpointId, title) => store.forkCheckpoint(checkpointId, title)}
      onSelectBranch={sessionId => store.select(sessionId)}
      onDeleteCheckpoint={checkpointId => store.deleteCheckpoint(checkpointId)}
      onDeleteBranch={sessionId => store.remove(sessionId)}
      onRepairCheckpoint={checkpointId => store.repairCheckpoint(checkpointId)}
      onRepairRuntimeHead={sessionId => store.repairRuntimeHead(sessionId)}
      onPreviewReleaseMigration={targetProductReleaseId => (
        store.previewReleaseMigration(targetProductReleaseId)
      )}
      onMigrateRelease={(targetProductReleaseId, expectedPreviewHash) => (
        store.migrateRelease(targetProductReleaseId, expectedPreviewHash)
      )}
      onRefresh={() => store.refreshSaveCenter()}
    />
  </div>

  const context = <div className="space-y-3">
    <article className="open-world-game-context-card">
      <small><SfProjectMessage4 id="/source_55b8aaed71d132f626a13a11" /></small>
      <strong>{location?.title ?? state.map.currentLocationKey}</strong>
      <p>{location?.description || <SfProjectMessage2 id="/source_5db9653d33afbb0b9f72137d" />}</p>
      <span>{region?.title ?? <SfProjectMessage2 id="/source_2644d8929be766bae8255c03" />}{region?.theme ? ` · ${region.theme}` : ''}</span>
    </article>
    <TextOpenWorldActorsPanel
      runtimePackage={runtimePackage}
      state={state}
      attitudeByActorKey={derived.condition.relations.attitudeByActorKey}
      portraitByActorKey={playerMedia?.portraitByActorKey}
    />
    {presentationAssets.length > 0 && (mediaLoading || mediaFailures.length > 0) && <article
      className="open-world-game-context-card"
      role="status"
      data-testid="text-open-world-media-status"
    >
      <small><SfProjectMessage id="/source_854d0b484897daf74be772ea" /></small>
      <strong>{mediaLoading ? <SfProjectMessage2 id="/source_7bc83b5fe4c94a097ec9a71e" /> : <SfProjectMessage2 id="/source_08f1fc7685d417ce9e1a3133" params={{p0: (`${(mediaFailures.length)}`)}} />}</strong>
      <p>{mediaLoading
        ? <SfProjectMessage2 id="/source_3fc1d3c8c7e0895f20384743" />
        : <SfProjectMessage2 id="/source_87ef49e537e3d7c15d410940" />}</p>
    </article>}
    {!!notifications.length && <article
      className="open-world-game-context-card open-world-game-notifications"
      data-testid="text-open-world-important-changes"
    >
      <small><SfProjectMessage id="/source_8865f813aa05ed5f8759f60c" params={{p0: (<Bell aria-hidden="true" />)}} /></small>
      <ol>
        {notifications.slice(-3).reverse().map(notification => <li
          key={notification.id}
          data-notification-priority={notification.priority}
          data-random-event-status={notification.randomEventStatus ?? undefined}
        >
          <span>{NOTIFICATION_CATEGORY_LABELS[notification.category]}</span>
          <strong>{notification.headline}</strong>
          {notification.details[0] && <p>{notification.details[0]}</p>}
        </li>)}
      </ol>
    </article>}
  </div>

  const confirmationOverlay = pendingConfirmation && <section
    role="alertdialog"
    aria-modal="true"
    aria-label={sfProjectCopy.text("/source_c86a9daf108adaf96c2406b6")}
    className="open-world-game-confirmation"
  >
    <strong><SfProjectMessage id="/source_869c7d32f4a8b43e1e44250f" params={{p0: (pendingConfirmation.label)}} /></strong>
    <p><SfProjectMessage id="/source_40ef65b9d1dc20cbe355ef01" params={{p0: (pendingConfirmation.description)}} /></p>
    <div>
      <button type="button" disabled={store.busy} onClick={dismissConfirmation}><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button>
      <button
        type="button"
        disabled={gameplayLocked}
        onClick={() => {
          const request = pendingConfirmation
          const liveStore = useTextOpenWorldPlayerStore.getState()
          const selectedSessionId = liveStore.selectedSessionId
          const selectedSessionRowId = liveStore.selectedSession?.id ?? selectedSessionId
          const liveProjection = liveStore.runtimeState.textOpenWorld
          dismissConfirmation()
          if (request.sessionId !== selectedSessionId
            || selectedSessionRowId !== selectedSessionId
            || liveProjection == null
            || request.baseSequence !== liveStore.runtimeState.lastSequence) return
          void run(() => liveStore.executeVNextAction(
            request.actionKey,
            request.targetKey,
            {
              confirmed: true,
              source: request.source,
              ...(request.runtimeIntentAuthorization
                ? { runtimeIntentAuthorization: request.runtimeIntentAuthorization }
                : {}),
              ...(runtimeDirectionAIConfig ? { runtimeDirectionAIConfig, runtimeDirectionLocale: notificationLocale } : {}),
              expectedBaseSequence: request.baseSequence,
            },
          ))
        }}
      >
        <SfProjectMessage id="/source_68a35e2242686dcc4b8f6bdf" /></button>
    </div>
  </section>

  return <div data-testid="text-open-world-vnext-runtime">
    <div
      className="open-world-game-live-announcement"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="text-open-world-important-change-announcement"
    >{store.recoveryNotice
        ? <span key={`recovery:${projection.lastEventSequence}`}>{store.recoveryNotice}</span>
        : liveAnnouncement?.sessionId === selectedSessionId
          ? <span key={liveAnnouncement.notificationId}>{notifications.filter(notification => liveAnnouncement.notificationId.split('|').includes(notification.id)).map(notification => (
              `${notification.headline}${notification.details[0] ? `：${notification.details[0]}` : ''}`
            )).join('；')}</span>
          : null}</div>
    <TextOpenWorldGameShell
      sessionKey={sessionKey}
      preferenceProductionKey={productionKey}
      viewRequest={questMapFocus?.sessionKey === sessionKey ? {
        sessionKey,
        requestId: questMapFocus.requestId,
        view: 'map',
      } : null}
      gameTitle={runtimePackage.metadata.title}
      locationTitle={`${region?.title ?? sfDisplayCopy.text("/source_2644d8929be766bae8255c03")} · ${location?.title ?? state.map.currentLocationKey}`}
      sourceLabel={sourceLabel}
      tutorial={!endingReached && tutorialAvailabilityReady ? {
        productionKey,
        runtimeChannel: store.selectedSessionSource === 'build-preview' ? 'build-preview' : 'release',
        cycleKey: projection.lastEventSequence,
        featureAvailability: tutorialFeatureAvailability,
        featureSupport: tutorialFeatureSupport,
        availableActionKeys: allAvailableTutorialActionKeys,
        availableActionKeysByView: { scene: sceneTutorialActionKeys },
        authoredTutorials: modules.presentation.tutorials,
      } : undefined}
      views={{
        scene: sceneView,
        map: <TextOpenWorldMapPanel
          projection={projection}
          notifications={notifications}
          runtimeEventSequence={store.runtimeState.lastSequence}
          busy={gameplayLocked}
          sessionKey={sessionKey}
          focusedLocationKey={questMapFocus?.sessionKey === sessionKey ? questMapFocus.locationKey : null}
          focusedLocationRequestId={questMapFocus?.sessionKey === sessionKey ? questMapFocus.requestId : null}
          onTravel={async (request: TextOpenWorldMapTravelRequestV1) => {
            const liveStore = useTextOpenWorldPlayerStore.getState()
            const liveSessionKey = liveStore.selectedSession?.id
              ?? liveStore.selectedSessionId
              ?? liveStore.selectedManifest?.textOpenWorldVNext?.metadata.packageKey
              ?? 'no-session'
            if (request.sessionKey !== liveSessionKey) return null
            if (liveStore.runtimeState.lastSequence !== request.expectedBaseSequence) {
              throw new SfProjectCopyError("/source_eed92be1bef887487276aabb", '地图状态已经变化，请重新选择地点后再出发。')
            }
            return liveStore.executeVNextAction(
              request.actionKey,
              request.destinationLocationKey,
              {
                expectedBaseSequence: request.expectedBaseSequence,
                ...(runtimeDirectionAIConfig ? { runtimeDirectionAIConfig, runtimeDirectionLocale: notificationLocale } : {}),
              },
            )
          }}
        />,
        quests: questsView,
        character: characterView,
        more: moreView,
      }}
      context={context}
      status={<>
        <span><strong><SfProjectMessage id="/source_45bc77bc1c58d0449b9b35c5" /></strong>{hud.player.health}/{hud.player.maximumHealth}</span>
        <span><strong><SfProjectMessage id="/source_a9a673140eec8b10119ffc8f" /></strong>{hud.player.skillResource}/{hud.player.maximumSkillResource}</span>
        <span><strong><SfProjectMessage4 id="/source_55b8aaed71d132f626a13a11" /></strong>{hud.location.title}</span>
        {state.combat && <span data-testid="text-open-world-combat-status">
          <strong><SfProjectMessage id="/source_a642a31e11820a4e919881ad" /></strong>{combatProjection?.phase.statusLabel ?? <SfProjectMessage2 id="/source_127b513552bbb33d9b671a2f" />}
        </span>}
        <span data-testid="text-open-world-clock-weather"><SfProjectMessage id="/source_f24426a76e9a63b3e4745b35" params={{p0: (<strong><SfProjectMessage id="/source_0b4a4274c354d8b61cb1fea4" /></strong>), p1: (hud.clockWeather.day), p2: (hud.clockWeather.timePeriodLabel), p3: (' · '), p4: (hud.clockWeather.weatherLabel), p5: (hud.clockWeather.weatherDescription)}} /></span>
        <span><SfProjectMessage id="/source_5a2fb627207b11a7053a0d4e" params={{p0: (<strong><SfProjectMessage4 id="/source_f1241a97b0821a990c660858" /></strong>), p1: (projection.lastEventSequence)}} /></span>
        <span data-testid="text-open-world-journey-status">
          <strong><SfProjectMessage id="/source_5f777b3322e95d7424c19294" /></strong>{endingProjection?.phase === 'completed'
            ? <SfProjectMessage5 id="/source_33d8af75535e9295398dd96d" />
            : endingProjection?.phase === 'settling' ? <SfProjectMessage2 id="/source_fa4d725c32585bca7e8f08bd" /> : <SfProjectMessage2 id="/source_dc9591e56d502b436c29bdd2" />}
        </span>
        <span data-testid="text-open-world-runtime-package-hash">
          <strong><SfProjectMessage id="/source_1cfcdaa84bee0b58608dd919" /></strong>{runtimeSourceEvidence}
        </span>
        <span><strong><SfProjectMessage id="/source_e98757c9875dfc4e685802ec" /></strong>{store.busy ? <SfProjectMessage2 id="/source_b1f3feae4d9cb552e55ceae4" /> : issue ? <SfProjectMessage5 id="/source_8f991eed63a324ed5cc401fe" /> : <SfProjectMessage2 id="/source_b1dfdd29e4673136768d5a2f" />}</span>
        {store.lastDirectionOutcome && <span data-testid="text-open-world-runtime-direction-status">
          <strong><SfProjectMessage id="/source_bd3763ec834898009f963d33" /></strong>{store.lastDirectionOutcome.status === 'adopted'
            ? <SfProjectMessage2 id="/source_64ffba6ebfbacb10b290704c" />
            : store.lastDirectionOutcome.status === 'no-bias'
              ? <SfProjectMessage2 id="/source_257075c26f3e1c67ab54ceaa" />
              : <SfProjectMessage2 id="/source_f5d6da91ef85ecd274f0df68" />}
        </span>}
      </>}
      navigationSupplement={trackedQuestContent}
      resultSupplement={<TextOpenWorldResultExpressionPanel
        feedback={store.lastFeedback}
        notifications={notifications}
        presentation={resultExpression}
        busy={resultExpressionBusy}
        issue={resultExpressionIssue}
        onGenerate={generateResultExpression}
      />}
      overlay={confirmationOverlay}
      onDismissOverlay={dismissConfirmation}
      issue={issue}
      onRecover={() => void (store.recovery
        ? store.recover()
        : store.select(store.selectedSessionId))}
      busy={store.busy}
      viewStates={{
        quests: hasVisibleQuest ? 'ready' : 'empty',
      }}
      onExit={() => void store.select(null)}
    />
  </div>
}
