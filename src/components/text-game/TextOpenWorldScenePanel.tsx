import { textOpenWorldRuntimeFailureFieldCopyV1 } from '../../i18n/open-world-player-errors.generated'
import { ProjectCopyText as SfSurfaceText, captureProjectCopyParameter as sfSurfaceParameter, type ProjectCopyFragment as SurfaceCopyFragment } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSurfaceCopy } from "../../i18n/project-message-state"
import { useTranslation as useNotificationLanguage } from "../../i18n"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import { Archive, MessageCircle, MousePointerClick, ScrollText, Send, TerminalSquare } from 'lucide-react'
import type {
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldCommandSourceV1,
  TextOpenWorldFeedbackReceiptV1,
  TextOpenWorldLongTermMemoryRecordV1,
} from '../../lib/types'
import type {
  TextOpenWorldProjectedSceneV1,
  TextOpenWorldSceneProjectionV1,
} from '../../lib/open-world/scene-projection'
import { isTextOpenWorldSceneSurfaceActionV1 } from '../../lib/open-world/scene-projection'
import type {
  TextOpenWorldRuntimeIntentAuthorizationV1,
  TextOpenWorldRuntimeIntentResolutionV1,
} from '../../lib/open-world/runtime-intent'
import type {
  TextOpenWorldRuntimeDialogueHistoryTurnV1,
  TextOpenWorldRuntimeDialoguePresentationV1,
} from '../../lib/open-world/runtime-dialogue'
import {
  selectTextOpenWorldRuntimeDialogueWindowV1,
  TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1,
} from '../../lib/open-world/runtime-dialogue-window'
import type {
  TextOpenWorldRuntimeMemoryDialogueTurnV1,
  TextOpenWorldRuntimeMemoryPresentationV1,
} from '../../lib/open-world/runtime-memory'
import {
  textOpenWorldRuntimeAIPlayerFailureV1,
  type TextOpenWorldRuntimeAIFailureV1,
} from '../../lib/open-world/runtime-ai-error'
import TextOpenWorldRuntimeAIFailureNotice from './TextOpenWorldRuntimeAIFailureNotice'
import type { TextOpenWorldPlayerMediaVisualV1 } from '../../lib/open-world/player-media'
import { projectTextOpenWorldPlayerFeedbackV1, type TextOpenWorldPlayerNotificationV1 } from '../../lib/open-world/player-notifications'

export interface TextOpenWorldSceneTutorialAvailabilityV1 {
  systemActions: boolean
  fixedChoices: boolean
  naturalInput: boolean
  /** Action keys rendered for the selected scene, including governed ambient actions. */
  actionKeys: readonly string[]
}

interface TextOpenWorldScenePanelProps {
  sessionKey: string | number
  eventSequence: number
  projection: TextOpenWorldSceneProjectionV1
  availableActions: TextOpenWorldActionAvailabilityV1[]
  feedback: TextOpenWorldFeedbackReceiptV1 | null
  notifications?: readonly TextOpenWorldPlayerNotificationV1[]
  busy: boolean
  fallback: {
    regionTitle: string
    locationTitle: string
    description: string
    playerName: string
  }
  background?: TextOpenWorldPlayerMediaVisualV1 | null
  onExecute(
    actionKey: string,
    targetKey: string | null,
    source: TextOpenWorldCommandSourceV1,
    options?: {
      expectedBaseSequence: number
      runtimeIntentAuthorization: TextOpenWorldRuntimeIntentAuthorizationV1
    },
  ): void
  onInterpretNaturalInput?(request: {
    utterance: string
    selectedSceneKey: string
    recentDialogue: readonly TextOpenWorldRuntimeDialogueHistoryTurnV1[]
  }): Promise<TextOpenWorldSceneNaturalInputResolutionV1>
  longTermMemories?: readonly TextOpenWorldLongTermMemoryRecordV1[]
  memoryAvailable?: boolean
  onCommitMemory?(request: {
    selectedSceneKey: string
    actorKey: string
    dialogue: readonly TextOpenWorldRuntimeMemoryDialogueTurnV1[]
  }): Promise<TextOpenWorldRuntimeMemoryPresentationV1>
  /** Reports only controls rendered for the currently selected scene. */
  onTutorialAvailabilityChange?(availability: TextOpenWorldSceneTutorialAvailabilityV1): void
}

export interface TextOpenWorldSceneNaturalInputResolutionV1 extends TextOpenWorldRuntimeIntentResolutionV1 {
  dialogue?: TextOpenWorldRuntimeDialoguePresentationV1
  runtimeAIFailure?: TextOpenWorldRuntimeAIFailureV1
}

type InteractionNotice = {
  tone: 'mapped' | 'boundary'
  message: string | SurfaceCopyFragment
} | null

interface PendingIntentOption {
  optionKey: string
  actionKey: string
  targetKey: string | null
  label: string
  description: string
  expectedBaseSequence?: number
  runtimeIntentAuthorization?: TextOpenWorldRuntimeIntentAuthorizationV1
}

interface PresentedDialogueTurn extends TextOpenWorldRuntimeDialogueHistoryTurnV1 {
  actorName: string | null
  source: TextOpenWorldRuntimeDialoguePresentationV1['source'] | null
  tone: TextOpenWorldRuntimeDialoguePresentationV1['tone'] | null
  recommendedActionKeys: string[]
  recommendedChoiceKeys: string[]
  boundaryExplanation: string | null
  citedKnowledgeKeys: string[]
  candidateHash: string | null
  contextManifestHash: string | null
  runId: number | null
}


function normalizeUtterance(value: string): string {
  return value.normalize('NFC').trim().toLocaleLowerCase('zh-CN')
}

function targetForAction(action: TextOpenWorldActionAvailabilityV1): {
  targetKey: string | null
  error: string | SurfaceCopyFragment | null
} {
  if (action.targetScope === 'none') return { targetKey: null, error: null }
  if (action.validTargetKeys.length === 1) return { targetKey: action.validTargetKeys[0]!, error: null }
  if (action.validTargetKeys.length > 1) {
    return {
      targetKey: null,
      error: ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_a19effe16d810ba4783cae25", `“${sfSurfaceP0}”当前有多个合法目标，请使用对应的正式功能页选择目标。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(action.action.label)),
    }
  }
  return { targetKey: null, error: ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_4c228bf7fd5520c1f28931c3", `“${sfSurfaceP0}”当前没有合法目标，未执行任何行动。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(action.action.label)) }
}

function SystemReceipt({ feedback, notifications }: {
  feedback: TextOpenWorldFeedbackReceiptV1 | null
  notifications: readonly TextOpenWorldPlayerNotificationV1[]
}) {
  const notificationLocale = useNotificationLanguage().lang

  const sfProjectCopy = useSfProjectCopy()

  if (!feedback) return null
  const presentation = projectTextOpenWorldPlayerFeedbackV1(feedback, notifications, notificationLocale)
  return <section
    className={`open-world-scene-receipt ${feedback.presentation.mayNarrateSuccess ? 'is-success' : 'is-warning'}`}
    data-testid="text-open-world-feedback"
    role="status"
    aria-live="polite"
    aria-atomic="true"
    aria-label={sfProjectCopy.text("/source_e9b4f0605f53ac3d1e6ebcc4")}
  >
    <header><TerminalSquare aria-hidden="true" /><strong><SfProjectMessage id="/source_e9b4f0605f53ac3d1e6ebcc4" /></strong></header>
    <h3>{presentation.headline}</h3>
    {presentation.details.map((detail, index) => <p key={index}>{detail}</p>)}
    <small><SfProjectMessage id="/source_0f06a380b72986d877ca0a40" params={{p0: (feedback.evidenceEventSequences.map(sequence => `#${sequence}`).join('、') || getSfHelperCopy().text("/source_3b5e1040d98286ed7101754f")), p1: (' · '), p2: (feedback.status)}} /></small>
  </section>
}

function PublishedScene({
  scene,
  background,
}: {
  scene: TextOpenWorldProjectedSceneV1
  background?: TextOpenWorldPlayerMediaVisualV1 | null
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const ATTITUDE_LABELS = { bad: sfDisplayCopy.text("/source_84c78f283a94ffd3b6eac872"), neutral: sfDisplayCopy.text("/source_a038d70ce8bcb743854dc08a"), good: sfDisplayCopy.text("/source_57af2a886965f7c4ec2aaeca") } as const

  return <article
    className="open-world-scene-narrative"
    data-testid="text-open-world-published-scene"
    data-media-slot={background?.slotKey ?? undefined}
    data-media-fallback={background && !background.url ? 'true' : undefined}
  >
    {background?.url && <img
      className="open-world-scene-background"
      src={background.url}
      alt={background.altText}
      data-asset-key={background.assetKey ?? undefined}
    />}
    <header>
      <span><SfProjectMessage id="/source_80750bb1afb47c00cf76d9cd" params={{p0: (<ScrollText aria-hidden="true" />)}} /></span>
      <small>{scene.sourceKind}</small>
    </header>
    <h1>{scene.title}</h1>
    {scene.compatibilityNotice && <aside className="open-world-scene-compatibility" role="note">
      {scene.compatibilityNotice}
    </aside>}
    <p className="open-world-scene-opening">{scene.authoredOpeningText}</p>
    <p>{scene.bodyText}</p>
    {scene.sourceKind === 'actor-dialogue' && scene.actor && <section className="open-world-scene-dialogue" data-testid="text-open-world-npc-dialogue">
      <header>
        <span><SfProjectMessage id="/source_add0337887495a297c091526" params={{p0: (<MessageCircle aria-hidden="true" />), p1: (scene.actor.name)}} /></span>
        <small>{ATTITUDE_LABELS[scene.actor.attitude]} · {scene.actor.greetingTone}</small>
      </header>
      <blockquote>{scene.openingText}</blockquote>
    </section>}
  </article>
}

export default function TextOpenWorldScenePanel({
  sessionKey,
  eventSequence,
  projection,
  availableActions,
  feedback,
  notifications = [],
  busy,
  fallback,
  background = null,
  onExecute,
  onInterpretNaturalInput,
  longTermMemories = [],
  memoryAvailable = false,
  onCommitMemory,
  onTutorialAvailabilityChange,
}: TextOpenWorldScenePanelProps) {
  const sfProjectCopy4 = useSfProjectCopy3()

 const sfDisplayCopy2=useSfDisplayCopy()
const ATTITUDE_LABELS = { bad: sfDisplayCopy2.text("/source_84c78f283a94ffd3b6eac872"), neutral: sfDisplayCopy2.text("/source_a038d70ce8bcb743854dc08a"), good: sfDisplayCopy2.text("/source_57af2a886965f7c4ec2aaeca") } as const

  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy2 = useSfProjectCopy()

  const [selectedSceneKey, setSelectedSceneKey] = useState<string | null>(projection.recommendedSceneKey)
  const [naturalInput, setNaturalInput] = useState('')
  const [notice, setNotice] = useState<InteractionNotice>(null)
  const [interpreting, setInterpreting] = useState(false)
  const [pendingIntentOptions, setPendingIntentOptions] = useState<PendingIntentOption[]>([])
  const [dialogueTurns, setDialogueTurns] = useState<PresentedDialogueTurn[]>([])
  const dialogueWindow = useMemo(() => selectTextOpenWorldRuntimeDialogueWindowV1(dialogueTurns), [dialogueTurns])
  const [memoryBusy, setMemoryBusy] = useState(false)
  const [memoryNotice, setMemoryNotice] = useState<string | SurfaceCopyFragment | null>(null)
  const [runtimeAIFailure, setRuntimeAIFailure] = useState<{
    failure: TextOpenWorldRuntimeAIFailureV1
    operation: 'natural-input' | 'memory'
  } | null>(null)
  const interpretationRevision = useRef(0)
  const memoryRevision = useRef(0)
  const memoryView = useRef({ sessionKey, selectedSceneKey })
  if (memoryView.current.sessionKey !== sessionKey || memoryView.current.selectedSceneKey !== selectedSceneKey) {
    memoryView.current = { sessionKey, selectedSceneKey }
  }
  useEffect(() => () => { memoryRevision.current += 1 }, [])

  useEffect(() => {
    setSelectedSceneKey(projection.recommendedSceneKey)
    setNaturalInput('')
    setNotice(null)
    setInterpreting(false)
    setPendingIntentOptions([])
    setDialogueTurns([])
    setMemoryBusy(false)
    setMemoryNotice(null)
    setRuntimeAIFailure(null)
    interpretationRevision.current += 1
  }, [eventSequence, projection.recommendedSceneKey, sessionKey])

  const actionByKey = useMemo(
    () => new Map(availableActions.map(action => [action.action.key, action])),
    [availableActions],
  )
  const scenes = projection.status === 'ready' ? projection.scenes : []
  const scene = scenes.find(item => item.key === selectedSceneKey)
    ?? scenes.find(item => item.key === projection.recommendedSceneKey)
    ?? scenes[0]
    ?? null
  const compatibilityActions = availableActions.filter(isTextOpenWorldSceneSurfaceActionV1)
  const ambientActions = projection.status === 'ready'
    ? projection.ambientActionKeys
      .flatMap(actionKey => actionByKey.get(actionKey) ?? [])
      .filter(isTextOpenWorldSceneSurfaceActionV1)
    : []
  const selectedSceneActions = scene
    ? scene.actionKeys.flatMap(actionKey => actionByKey.get(actionKey) ?? [])
    : []
  const sceneAndAmbientActions = [...selectedSceneActions, ...ambientActions]
    .filter((action, index, all) => all.findIndex(candidate => candidate.action.key === action.action.key) === index)
  const sceneActions = projection.status === 'ready'
    ? sceneAndAmbientActions
    : compatibilityActions
  const tutorialActionKeys = sceneActions.map(action => action.action.key).sort()
  const tutorialActionSignature = tutorialActionKeys.join('\u0000')
  const naturalCandidates = scene?.naturalLanguageExamples.flatMap(entry => (
    entry.exampleUtterances.map(example => ({ actionKey: entry.actionKey, example }))
  )) ?? []
  const naturalInputEnabled = projection.status === 'ready'
    && scene != null
    && (naturalCandidates.length > 0 || onInterpretNaturalInput != null)

  useEffect(() => {
    onTutorialAvailabilityChange?.({
      systemActions: sceneActions.length > 0,
      fixedChoices: (scene?.fixedChoices.length ?? 0) > 0,
      naturalInput: naturalInputEnabled,
      actionKeys: tutorialActionSignature ? tutorialActionSignature.split('\u0000') : [],
    })
  }, [
    naturalInputEnabled,
    onTutorialAvailabilityChange,
    scene?.fixedChoices.length,
    sceneActions.length,
    tutorialActionSignature,
  ])

  const execute = (
    action: TextOpenWorldActionAvailabilityV1 | undefined,
    source: TextOpenWorldCommandSourceV1,
    governed?: {
      targetKey: string | null
      expectedBaseSequence: number
      runtimeIntentAuthorization: TextOpenWorldRuntimeIntentAuthorizationV1
    },
  ) => {
    if (!action?.available) {
      setNotice({ tone: 'boundary', message: new SfSurfaceText("/source_72bef6b11f54a1f50edd8fdb", '该行动已经不在当前合法投影中，未写入任何状态。') })
      return
    }
    const target = governed
      ? action.targetScope === 'none'
        ? governed.targetKey == null
          ? { targetKey: null, error: null }
          : { targetKey: null, error: ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_5eac7a1d24f743a3625b3345", `“${sfSurfaceP0}”不接受目标，未执行任何行动。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(action.action.label)) }
        : governed.targetKey != null && action.validTargetKeys.includes(governed.targetKey)
          ? { targetKey: governed.targetKey, error: null }
          : { targetKey: null, error: ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_4ffb28a89f238cf317e7e614", `“${sfSurfaceP0}”的目标已经不在当前合法投影中。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(action.action.label)) }
      : targetForAction(action)
    if (target.error) {
      setNotice({ tone: 'boundary', message: target.error })
      return
    }
    setNotice({
      tone: 'mapped',
      message: source === 'mapped-intent'
        ? ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_114243b87441d7a6dc3d819e", `已把这句话映射为“${sfSurfaceP0}”；实际结果仍由正式规则结算。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(action.action.label))
        : source === 'fixed-choice'
          ? ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_7e20560a68451e5de232e09f", `已选择“${sfSurfaceP0}”；实际结果仍由正式规则结算。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(action.action.label))
          : ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_452dc0e7a6dac855109a5a98", `已提交系统行动“${sfSurfaceP0}”。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(action.action.label)),
    })
    onExecute(action.action.key, target.targetKey, source, governed == null ? undefined : {
      expectedBaseSequence: governed.expectedBaseSequence,
      runtimeIntentAuthorization: governed.runtimeIntentAuthorization,
    })
  }

  const submitNaturalInput = async () => {
    const normalized = normalizeUtterance(naturalInput)
    if (!normalized || !naturalInputEnabled) return
    setRuntimeAIFailure(null)
    const matches = naturalCandidates.filter(candidate => normalizeUtterance(candidate.example) === normalized)
    const actionKeys = [...new Set(matches.map(match => match.actionKey))]
    if (actionKeys.length === 1) {
      setPendingIntentOptions([])
      execute(actionByKey.get(actionKeys[0]!), 'mapped-intent')
      setNaturalInput('')
      return
    }
    if (actionKeys.length > 1) {
      const options = actionKeys.flatMap(actionKey => {
        const action = actionByKey.get(actionKey)
        if (!action?.available) return []
        const target = targetForAction(action)
        if (target.error) return []
        return [{
          optionKey: `frozen:${actionKey}:${target.targetKey ?? 'none'}`,
          actionKey,
          targetKey: target.targetKey,
          label: action.action.label,
          description: action.action.description,
        }]
      })
      if (options.length) {
        setPendingIntentOptions(options)
        setNotice({ tone: 'boundary', message: new SfSurfaceText("/source_ef08c2cd7b180cff32b281dd", '这句话对应多个当前可执行行动，请明确选择一个；选择前不会改变世界状态。') })
        setNaturalInput('')
        return
      }
    }
    if (!onInterpretNaturalInput || !scene) {
      const alternatives = sceneActions.slice(0, 3).map(action => `“${action.action.label}”`).join('、')
      setNotice({
        tone: 'boundary',
        message: ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_3e915f16c2a57a0a6d5ab4d8", `这句话暂时不能映射为当前场景的唯一行动，因此没有改变世界状态。${sfSurfaceP0}`, {p0:sfSurfaceP0}))(sfSurfaceParameter(alternatives ? ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_ca3d9ac301cf3687d7c30465", `你可以改用 ${sfSurfaceP0}。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(alternatives)) : '')),
      })
      return
    }
    const requestRevision = ++interpretationRevision.current
    setPendingIntentOptions([])
    setInterpreting(true)
    setNotice({ tone: 'boundary', message: new SfSurfaceText("/source_0a79ab87eb5bc7c77f2f5332", 'AI正在按当前场景理解这句话；完成前没有改变世界状态，你仍可使用系统行动。') })
    try {
      const resolution = await onInterpretNaturalInput({
        utterance: naturalInput.normalize('NFC').trim(),
        selectedSceneKey: scene.key,
        recentDialogue: dialogueWindow.map(turn => ({
          speaker: turn.speaker,
          actorKey: turn.actorKey,
          text: turn.text,
        })),
      })
      if (interpretationRevision.current !== requestRevision || resolution.selectedSceneKey !== scene.key) return
      if (resolution.status === 'mapped' && resolution.options.length === 1) {
        const option = resolution.options[0]!
        execute(actionByKey.get(option.actionKey), 'mapped-intent', {
          targetKey: option.targetKey,
          expectedBaseSequence: resolution.baseSequence,
          runtimeIntentAuthorization: option.authorization,
        })
        setNaturalInput('')
        return
      }
      if (resolution.status === 'needs-selection' && resolution.options.length > 1) {
        setPendingIntentOptions(resolution.options.map(option => ({
          optionKey: option.optionKey,
          actionKey: option.actionKey,
          targetKey: option.targetKey,
          label: option.label,
          description: option.description,
          expectedBaseSequence: resolution.baseSequence,
          runtimeIntentAuthorization: option.authorization,
        })))
        setNotice({ tone: 'boundary', message: new SfSurfaceText("/source_89972b9753567db823424f0a", 'AI找到了多个合法解释，请明确选择一个；选择前不会改变世界状态。') })
        setNaturalInput('')
        return
      }
      if (resolution.status === 'reply-only' && resolution.dialogue) {
        const dialogue = resolution.dialogue
        if (dialogue.selectedSceneKey !== scene.key || dialogue.actorKey !== scene.actor?.key) return
        const addedTurns: PresentedDialogueTurn[] = [{
          speaker: 'player', actorKey: null, text: naturalInput.normalize('NFC').trim(),
          actorName: null, source: null, tone: null,
          recommendedActionKeys: [], recommendedChoiceKeys: [], boundaryExplanation: null,
          citedKnowledgeKeys: [], candidateHash: null, contextManifestHash: null,
          runId: null,
        }, {
          speaker: 'npc', actorKey: dialogue.actorKey, text: dialogue.replyText,
          actorName: dialogue.actorName, source: dialogue.source, tone: dialogue.tone,
          recommendedActionKeys: [...dialogue.recommendedActionKeys],
          recommendedChoiceKeys: [...dialogue.recommendedChoiceKeys],
          boundaryExplanation: dialogue.boundaryExplanation,
          citedKnowledgeKeys: [...dialogue.citedKnowledgeKeys],
          candidateHash: dialogue.candidateHash,
          contextManifestHash: dialogue.contextManifestHash,
          runId: dialogue.runId,
        }]
        setDialogueTurns(current => [...current, ...addedTurns].slice(-TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1.records))
        setNotice({
          tone: 'boundary',
          message: dialogue.source === 'ai-candidate'
            ? new SfSurfaceText("/source_c35470e69b00899e7e8f24ac", 'NPC已按当前人格、态度和可说知识回应；这段对白没有直接改变游戏状态。')
            : dialogue.boundaryExplanation,
        })
        if (resolution.runtimeAIFailure) {
          setRuntimeAIFailure({
            failure: resolution.runtimeAIFailure,
            operation: 'natural-input',
          })
        }
        if (!resolution.runtimeAIFailure) setNaturalInput('')
        return
      }
      const alternatives = sceneActions.slice(0, 3).map(action => `“${action.action.label}”`).join('、')
      const safeReply = resolution.replyText || resolution.boundaryExplanation || new SfSurfaceText("/source_4f05f6a7d13a4fc3c6f6132f", '这句话暂时不能映射为当前行动。')
      setNotice({
        tone: 'boundary',
        message: ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>,sfSurfaceP1: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_9984ff240204d9cd7bc70ab8", `${sfSurfaceP0} 当前没有改变世界状态。${sfSurfaceP1}`, {p0:sfSurfaceP0,p1:sfSurfaceP1}))(sfSurfaceParameter(safeReply),sfSurfaceParameter(alternatives ? ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_ca3d9ac301cf3687d7c30465", `你可以改用 ${sfSurfaceP0}。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(alternatives)) : '')),
      })
    } catch (error) {
      if (interpretationRevision.current !== requestRevision) return
      const failure = textOpenWorldRuntimeAIPlayerFailureV1(error)
      if (failure) setRuntimeAIFailure({ failure, operation: 'natural-input' })
      const alternatives = sceneActions.slice(0, 3).map(action => `“${action.action.label}”`).join('、')
      setNotice({
        tone: 'boundary',
        message: ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>,sfSurfaceP1: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_0cef055fad9a9bcac7fdb3a1", `${sfSurfaceP0}，因此没有改变世界状态。${sfSurfaceP1}`, {p0:sfSurfaceP0,p1:sfSurfaceP1}))(sfSurfaceParameter(failure ? textOpenWorldRuntimeFailureFieldCopyV1(failure, 'message') : new SfSurfaceText("/source_ff3ed2f4740f519892fbf0af", 'AI理解当前不可用')),sfSurfaceParameter(alternatives ? ((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_5a4ff6793a7571d253ca2e4b", `你仍可改用 ${sfSurfaceP0}，或输入发布时给出的示例。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(alternatives)) : '')),
      })
    } finally {
      if (interpretationRevision.current === requestRevision) setInterpreting(false)
    }
  }

  const commitDialogueMemory = async () => {
    if (!scene?.actor || !onCommitMemory || dialogueWindow.length < 2 || memoryBusy) return
    const view = memoryView.current
    const requestRevision = ++memoryRevision.current
    const mayPublish = () => memoryView.current === view && memoryRevision.current === requestRevision
    setRuntimeAIFailure(null)
    setMemoryBusy(true)
    setMemoryNotice(new SfSurfaceText("/source_cf8c8a72bfead41c89b90082", '正在把本场景对白压缩为最小长期记忆；完成前不会改变游戏状态。'))
    try {
      const result = await onCommitMemory({
        selectedSceneKey: scene.key,
        actorKey: scene.actor.key,
        dialogue: dialogueWindow.map(turn => ({
          speaker: turn.speaker,
          actorKey: turn.actorKey,
          text: turn.text,
          source: turn.speaker === 'player'
            ? 'player-input'
            : turn.source === 'ai-candidate'
              ? 'ai-candidate'
              : 'frozen-scene-fallback',
          citedKnowledgeKeys: [...turn.citedKnowledgeKeys],
          dialogueCandidateHash: turn.candidateHash,
          dialogueContextManifestHash: turn.contextManifestHash,
          dialogueRunId: turn.runId,
        })),
      })
      if (!mayPublish()) return
      setDialogueTurns([])
      setMemoryNotice(((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_b4781ac8847cbb305d69964c", `已写入长期记忆：${sfSurfaceP0}`, {p0:sfSurfaceP0}))(sfSurfaceParameter(result.summary)))
    } catch (error) {
      if (!mayPublish()) return
      const failure = textOpenWorldRuntimeAIPlayerFailureV1(error)
      if (failure) setRuntimeAIFailure({ failure, operation: 'memory' })
      setMemoryNotice(((sfSurfaceP0: ReturnType<typeof sfSurfaceParameter>) => new SfSurfaceText("/source_6b4f2e5cc827cd545b2ed0f0", `${sfSurfaceP0}；临时对白和确定性玩法不受影响。`, {p0:sfSurfaceP0}))(sfSurfaceParameter(failure ? textOpenWorldRuntimeFailureFieldCopyV1(failure, 'message') : new SfSurfaceText("/source_0aafca79f27e3636c02248c4", '长期记忆整理失败'))))
    } finally {
      if (mayPublish()) setMemoryBusy(false)
    }
  }

  return <div className="open-world-scene-stack">
    {projection.status === 'ready' && scenes.length > 1 && <nav
      className="open-world-scene-selector"
      aria-label={sfProjectCopy2.text("/source_248de1e42d5fe44637007ea2")}
    >
      {scenes.map(item => <button
        key={item.key}
        type="button"
        aria-current={item.key === scene?.key ? 'page' : undefined}
        onClick={() => {
          interpretationRevision.current += 1
          setSelectedSceneKey(item.key)
          setNaturalInput('')
          setNotice(null)
          setInterpreting(false)
          setPendingIntentOptions([])
          setDialogueTurns([])
        }}
      >
        {item.actor ? `${item.actor.name} · ${item.title}` : item.title}
      </button>)}
    </nav>}

    {scene ? <PublishedScene scene={scene} background={background} /> : <article
      className={`open-world-game-scene-card${background?.url ? ' has-background-media' : ''}`}
      data-media-slot={background?.slotKey ?? undefined}
      data-media-fallback={background && !background.url ? 'true' : undefined}
    >
      {background?.url && <img
        className="open-world-scene-background"
        src={background.url}
        alt={background.altText}
        data-asset-key={background.assetKey ?? undefined}
      />}
      <small><SfProjectMessage id="/source_5ccbf094c758799ceb7d5c6e" params={{p0: (fallback.regionTitle)}} /></small>
      <h1>{fallback.locationTitle}</h1>
      <p>{fallback.description}</p>
      <span><SfProjectMessage id="/source_7a30cf26818641fb7deb37f3" params={{p0: (fallback.playerName), p1: (eventSequence)}} /></span>
      {projection.status === 'unsupported' && <aside className="open-world-scene-compatibility" role="note">
        <SfProjectMessage id="/source_e161d13496d2fe17766e34ce" /></aside>}
    </article>}

    <SystemReceipt feedback={feedback} notifications={notifications} />

    {dialogueTurns.length > 0 && <section
      className="open-world-runtime-dialogue-log"
      data-testid="text-open-world-runtime-dialogue"
      role="log"
      aria-live="polite"
      aria-label={sfProjectCopy2.text("/source_ff6906bd1988e839f68ac0d1")}
    >
      <header><MessageCircle aria-hidden="true" /><strong><SfProjectMessage id="/source_ff6906bd1988e839f68ac0d1" /></strong><small><SfProjectMessage id="/source_494a135982f884102949f0be" /></small></header>
      {dialogueTurns.map((turn, index) => {
        const actionLabels = turn.recommendedActionKeys.flatMap(key => actionByKey.get(key)?.action.label ?? [])
        const choiceLabels = turn.recommendedChoiceKeys.flatMap(key => scene?.fixedChoices.find(choice => choice.key === key)?.label ?? [])
        const recommendations = [...actionLabels, ...choiceLabels]
        return <article
          key={`${turn.speaker}:${index}`}
          className={`open-world-runtime-dialogue-turn is-${turn.speaker}`}
        >
          <header>
            <strong>{turn.speaker === 'player' ? <SfProjectMessage3 id="/source_b759182aa16e08708bd19acb" /> : turn.actorName}</strong>
            {turn.source && <small>
              {turn.source === 'ai-candidate' ? <SfProjectMessage2 id="/source_267286cb018e8aa267eae5b7" params={{p0: (`${(ATTITUDE_LABELS[turn.tone!])}`)}} /> : <SfProjectMessage2 id="/source_9a01ea712d7eff289928b7a7" />}
            </small>}
          </header>
          <p>{turn.text}</p>
          {recommendations.length > 0 && <small><SfProjectMessage id="/source_ebd8dd82e2d95af25e28af45" params={{p0: (recommendations.join('、'))}} /></small>}
          {turn.source === 'frozen-scene-fallback' && turn.boundaryExplanation && <small>{turn.boundaryExplanation}</small>}
        </article>
      })}
      {scene?.actor && <footer className="open-world-runtime-memory-actions">
        <button
          type="button"
          disabled={busy || memoryBusy || !memoryAvailable || !onCommitMemory || dialogueWindow.length < 2}
          onClick={() => void commitDialogueMemory()}
        >
          <Archive aria-hidden="true" />{memoryBusy ? <SfProjectMessage2 id="/source_d4862818a8af190cb02fd5b6" /> : <SfProjectMessage2 id="/source_1bfbcc6fe3811f29d02a43e3" />}
        </button>
        <small>{memoryAvailable
          ? dialogueWindow.length > 0
            ? <SfProjectMessage2 id="/source_c5494cbda0feb8959be99f04" params={{p0: (`${(dialogueWindow.length / 2)}`)}} />
            : <SfProjectMessage2 id="/source_35a1a07d6458539496cd5e0e" />
          : <SfProjectMessage2 id="/source_84aaa450af752a1475bfbd75" />}</small>
      </footer>}
    </section>}

    {scene?.actor && longTermMemories.some(memory => memory.actorKey === scene.actor?.key) && <section
      className="open-world-runtime-memory-log"
      data-testid="text-open-world-runtime-memory"
      aria-label={sfProjectCopy3.text("/source_96adc00aaf726808400d1cc0", {p0: (`${(scene.actor.name)}`)})}
    >
      <header><Archive aria-hidden="true" /><strong><SfProjectMessage id="/source_96adc00aaf726808400d1cc0" params={{p0: (scene.actor.name)}} /></strong><small><SfProjectMessage id="/source_560f478f9836463739eccd67" /></small></header>
      {longTermMemories.filter(memory => memory.actorKey === scene.actor?.key).slice(-4).reverse().map(memory => <article key={memory.memoryKey}>
        <p>{memory.summary}</p>
        <small><SfProjectMessage id="/source_b07bea0c18ec102d407bbb0a" params={{p0: (Math.floor(memory.worldMinute / 1_440) + 1), p1: (memory.inherited ? getSfHelperCopy().text("/source_73d5473d8ce0ccca772dc11c") : getSfHelperCopy().text("/source_9cd35344b3086049c1b4c75e",{p0:(`${(memory.committedSequence)}`)}))}} /></small>
      </article>)}
    </section>}

    {memoryNotice && <div className="open-world-scene-notice is-boundary" role="status" aria-live="polite" data-testid="text-open-world-memory-notice">
      {renderSurfaceCopy(memoryNotice)()}
    </div>}
    {runtimeAIFailure && <TextOpenWorldRuntimeAIFailureNotice
      failure={runtimeAIFailure.failure}
      busy={interpreting || memoryBusy}
      retryLabel={runtimeAIFailure.operation === 'memory' ? getSfHelperCopy().text("/source_f7b59c88adc09f3246a2686c") : getSfHelperCopy().text("/source_6bbd3879c9d1954251706ab2")}
      onRetry={runtimeAIFailure.operation === 'memory'
        ? () => void commitDialogueMemory()
        : () => void submitNaturalInput()}
    />}

    {scene?.fixedChoices.length ? <section
      className="open-world-scene-input-card"
      data-testid="text-open-world-fixed-choices"
      data-open-world-ui-key="play.fixed-choices"
    >
      <header><MousePointerClick aria-hidden="true" /><strong><SfProjectMessage id="/source_34c9775a5f235f2c28ef16f4" /></strong><small><SfProjectMessage id="/source_c3ee1b5673fe5806391c9c17" /></small></header>
      <div className="open-world-scene-choice-list">
        {scene.fixedChoices.map(choice => <button
          key={choice.key}
          type="button"
          disabled={busy}
          onClick={() => execute(actionByKey.get(choice.actionKey), 'fixed-choice')}
        >
          <strong>{choice.label}</strong><small>{choice.description}</small>
        </button>)}
      </div>
    </section> : null}

    <section
      className="open-world-scene-input-card"
      data-testid="text-open-world-system-actions"
      data-open-world-ui-key="play.system-actions"
    >
      <header><TerminalSquare aria-hidden="true" /><strong><SfProjectMessage id="/source_d6d81768b6def2688f259a59" /></strong><small><SfProjectMessage id="/source_e762ea55bac5a200dca29906" /></small></header>
      <div className="open-world-scene-action-list">
        {sceneActions.map(action => <button
          key={action.action.key}
          type="button"
          disabled={busy}
          onClick={() => execute(action, 'system-action')}
        >
          <strong>{action.action.label}</strong><small>{action.action.description}</small>
        </button>)}
        {!sceneActions.length && <p><SfProjectMessage id="/source_edb2d82da44bd7363642c947" /></p>}
      </div>
    </section>

    <section
      className="open-world-scene-input-card open-world-scene-natural"
      data-testid="text-open-world-natural-input"
      data-open-world-ui-key="play.natural-language"
    >
      <header><MessageCircle aria-hidden="true" /><strong><SfProjectMessage id="/source_45187020c9bce6283e0c76b4" /></strong><small><SfProjectMessage id="/source_ca22ff46006daba8859ba0af" /></small></header>
      <form onSubmit={event => { event.preventDefault(); void submitNaturalInput() }}>
        <label htmlFor="text-open-world-natural-command"><SfProjectMessage id="/source_fb8d3c6ed2d53a6c80f33cd8" /></label>
        <div>
          <input
            id="text-open-world-natural-command"
            value={naturalInput}
            onChange={event => setNaturalInput(event.target.value)}
            disabled={!naturalInputEnabled || busy || interpreting}
            placeholder={naturalInputEnabled ? sfProjectCopy4.text("/source_46b2d44f03c75e5e954cfc30") : sfProjectCopy4.text("/source_92981294106618d696b0ccba")}
          />
          <button type="submit" disabled={!naturalInput.trim() || !naturalInputEnabled || busy || interpreting}>
            <Send aria-hidden="true" />{interpreting ? <SfProjectMessage2 id="/source_be92bff2e0b5d293c4aca41a" /> : <SfProjectMessage2 id="/source_08a85f4ab4bab9cac9adb342" />}
          </button>
        </div>
      </form>
      {naturalCandidates.length > 0 && <p className="open-world-scene-examples"><SfProjectMessage id="/source_ac43c23c18e22595ffd6938e" params={{p0: (naturalCandidates.slice(0, 3).map(candidate => candidate.example).join(' / '))}} /></p>}
      <p className="open-world-scene-boundary-copy">
        <SfProjectMessage id="/source_9620a09060ae125f14a9efe7" /></p>
      {pendingIntentOptions.length > 0 && <div
        className="open-world-scene-choice-list"
        role="group"
        aria-label={sfProjectCopy2.text("/source_c5083bf4cfcc52a8730835a7")}
        data-testid="text-open-world-intent-options"
      >
        {pendingIntentOptions.map(option => <button
          key={option.optionKey}
          type="button"
          disabled={busy || interpreting}
          onClick={() => {
            setPendingIntentOptions([])
            const authorization = option.runtimeIntentAuthorization
            const expectedBaseSequence = option.expectedBaseSequence
            if (authorization && expectedBaseSequence != null) {
              execute(actionByKey.get(option.actionKey), 'mapped-intent', {
                targetKey: option.targetKey,
                expectedBaseSequence,
                runtimeIntentAuthorization: authorization,
              })
            } else {
              execute(actionByKey.get(option.actionKey), 'mapped-intent')
            }
          }}
        >
          <strong>{option.label}</strong><small>{option.description}</small>
        </button>)}
      </div>}
    </section>

    <div
      className={`open-world-scene-notice ${notice?.tone === 'mapped' ? 'is-mapped' : 'is-boundary'}`}
      role="status"
      aria-live="polite"
      hidden={!notice}
      data-testid="text-open-world-input-notice"
    >
      {notice && renderSurfaceCopy(notice.message)()}
    </div>
  </div>
}
