import { captureMediaFailure, MediaFailureList } from '../../i18n/product-media-failure'
import { projectUiMessageText, preserveProjectUiMessage, useProjectLoadError, useProjectMessageState } from '../../i18n/project-message-state'
import { ProjectCopyText as SfPlayerText, captureProjectCopyParameter as sfPlayerParameter, type ProjectCopyFragment as PlayerCopyFragment, projectCopyParts as playerCopyParts, joinProjectCopyMessages as joinPlayerCopyMessages } from "../../i18n/project-copy-value"
import { useProjectCopy as useSfDisplayCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyText as SfFeedbackText } from "../../i18n/project-copy-value"
import { renderProjectUiMessage as renderSfFeedback } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { getLang as getSfDisplayLocale, useTranslation } from "../../i18n"
import { ProjectCopyMessage as SfProjectMessage5, useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent } from 'react'
import {
  ArrowLeft,
  Backpack,
  BookOpenCheck,
  Check,
  ChevronRight,
  CircleDot,
  Gem,
  GitBranch,
  History,
  KeyRound,
  Loader2,
  Maximize2,
  Minimize2,
  Map,
  PackageOpen,
  Save,
  ScrollText,
  Send,
  Settings2,
  Sparkles,
  Square,
  Users,
  WandSparkles,
  X,
} from 'lucide-react'
import { isAIConfigReady } from '../../lib/ai/config-readiness'
import { resolveRequestConfig } from '../../lib/ai/client'
import {
  parseAdventureNarrativeBlocks,
  parseAdventurePlayerCommand,
  projectAdventureTranscript,
  isAdventureActionPlayerVisible,
  resolveAdventurePlayerIdentity,
  type AdventureNarrativeBlock,
  type AdventureSystemCommand,
} from '../../lib/adventure/player-experience'
import {
  adventureEffectiveAbilityValue,
  adventureNarrativeActionContext,
  adventureRequirementSatisfied,
} from '../../lib/adventure/runtime'
import { verifyProductMediaRuntimeUrlsV1 } from '../../lib/product-production/media-runtime-verifier'
import {
  createProductProgressiveMediaRequestLedgerV1,
  textAdventureSceneMediaAssetKeysV1,
} from '../../lib/product-production/first-interactive-resources'
import { recordProductMediaRuntimeMeasurementV1 } from '../../lib/product-production/quality-receipts'
import AdventureLibrary from './AdventureLibrary'
import type { Project, WorkspaceScope } from '../../lib/types'
import { useAdventureGamePlayerStore, selectAdventureActions } from '../../stores/adventure-game-player'
import { useAIConfigStore } from '../../stores/ai-config'
import { useDialog } from '../shared/Dialog'
import './player-roadshow.css'

type AdventurePanel = 'character' | 'world' | 'inventory' | 'equipment' | 'skills' | 'quests' | 'relationships' | 'journal' | 'ending' | 'accessibility' | 'saves' | null

interface AdventureAccessibilityPreferences {
  fontScale: number
  lineHeight: number
  highContrast: boolean
  reducedMotion: boolean
}

const DEFAULT_ACCESSIBILITY: AdventureAccessibilityPreferences = {
  fontScale: 1,
  lineHeight: 1.9,
  highContrast: false,
  reducedMotion: false,
}

function initialAccessibilityPreferences(): AdventureAccessibilityPreferences {
  try {
    const stored = JSON.parse(localStorage.getItem('storyforge.text-adventure.accessibility') ?? '{}') as Partial<AdventureAccessibilityPreferences>
    return {
      fontScale: [0.9, 1, 1.15, 1.3].includes(Number(stored.fontScale)) ? Number(stored.fontScale) : 1,
      lineHeight: [1.6, 1.9, 2.2].includes(Number(stored.lineHeight)) ? Number(stored.lineHeight) : 1.9,
      highContrast: stored.highContrast === true,
      reducedMotion: stored.reducedMotion === true,
    }
  } catch { return DEFAULT_ACCESSIBILITY }
}

interface AdventureNarrativePlayback {
  commandId: string
  unitIndex: number
  visibleCharacters: number
}

const SYSTEM_COMMAND_LABELS = {
  help: new SfPlayerText("/source_a57cfcb8428da4085ea1de04", "帮助"),
  status: new SfPlayerText("/source_e0a17c9963046f3ca48d2f61", "状态"),
  inventory: new SfPlayerText("/source_015845346aa9dc94f515bee8", "背包"),
  skills: new SfPlayerText("/source_99aea2f9131ad6dad0e5f8ee", "技能"),
  quests: new SfPlayerText("/source_f63fecd6a525b4704b917704", "任务"),
  history: new SfPlayerText("/source_9fad24e2c377ee89a4eafece", "记录"),
  saves: new SfPlayerText("/source_c73a6774d91ca0f610a2d634", "存档"),
} satisfies Record<AdventureSystemCommand, PlayerCopyFragment>

const QUEST_STATUS: Record<string, PlayerCopyFragment> = {
  locked: new SfPlayerText("/source_308d62ba2360e3484962e916", '未解锁'), available: new SfPlayerText("/source_ae47da87f93440fc473b609b", '可接取'), active: new SfPlayerText("/source_dc9591e56d502b436c29bdd2", '进行中'), completed: new SfPlayerText("/source_33d8af75535e9295398dd96d", '已完成'), failed: new SfPlayerText("/source_7e9ef4d39655399e914a443b", '已失败'),
}



const COMMON_LABELS: Record<string, PlayerCopyFragment> = {
  notice: new SfPlayerText("/source_0b95b54ec517f20732f38559", '失物告示'), gate: new SfPlayerText("/source_0d6bd4839248f0b6834ac7ca", '集市门闩'), ledger: new SfPlayerText("/source_f7ccd74dafa4ab74f19672a6", '档案簿'), lock: new SfPlayerText("/source_26f8bab12774ef29e6ddecef", '档案柜锁'),
  grate: new SfPlayerText("/source_db2ba2cef35f7a89106c8648", '水渠格栅'), mechanism: new SfPlayerText("/source_cf1d63ca0674fa846ff876e3", '水渠机关'), keeper: new SfPlayerText("/source_d7d7dc7675edc36e62e14ff1", '守钟人'), beacon: new SfPlayerText("/source_e98071919732ddc548228e2b", '旧灯塔'),
  rope: new SfPlayerText("/source_7af33ef9444a32d30b79e075", '旧绳'), 'brass-key': new SfPlayerText("/source_f4e4973dfd759335ed51948a", '黄铜钥匙'), 'ledger-page': new SfPlayerText("/source_1a324ed4c63267c9eff391c6", '档案抄页'), 'lamp-oil': new SfPlayerText("/source_c2a6d9504eb3103e8e070a66", '灯油'),
  herb: new SfPlayerText("/source_75ddbf814769c8db6b017735", '水渠草药'), seal: new SfPlayerText("/source_06058b2f3e3de5e41556301d", '旧印章'), gear: new SfPlayerText("/source_ff0ca521ba08975305859f1c", '备用齿轮'), letter: new SfPlayerText("/source_d7432a39e4b2375ef8e78722", '未寄出的信'),
  coin: new SfPlayerText("/source_86e7ba554eed12a0b30fa1c7", '港币'), 'bell-shard': new SfPlayerText("/source_599ecf4ab33edb15a2f8320a", '潮汐钟片'), observe: new SfPlayerText("/source_f262badacb76ab43faaefdb3", '观察'), agility: new SfPlayerText("/source_ff1d8cb95582c06ebf6b8ba4", '灵巧'),
  reason: new SfPlayerText("/source_132411ba41da7354ea72dc84", '推理'), empathy: new SfPlayerText("/source_7be26791835e9622f9be593c", '共情'), wounded: new SfPlayerText("/source_d15e59749f17c37c3c952996", '受伤'), inspired: new SfPlayerText("/source_67cbf2377909f865ee97e443", '振奋'), wanted: new SfPlayerText("/source_ec0a608c206de292892babc1", '被通缉'),
}

function presentationText(value: string | PlayerCopyFragment | undefined): string {
  return (value && typeof value !== 'string' ? renderSfFeedback(value)() : value ?? '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/gs, '$2')
    .replace(/~~(.*?)~~/gs, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/[*_~]/g, '')
    .trim()
}

function friendlyNameCopy(title: string | undefined, key: string): string | PlayerCopyFragment {
  const value = presentationText(title)
  if (/^(?:item|object)\.(?:main|side)\./u.test(key) && value.endsWith('所需物')) {
    const suffix = value.slice(0, -3)
    return new SfPlayerText("/source_d38444d26cec6a8eb1305d7a", `任务物品 · ${suffix}`, {p0:suffix})
  }
  return !value || value.toLowerCase() === key.toLowerCase() ? COMMON_LABELS[key] ?? value ?? key : value
}

function friendlyName(title: string | undefined, key: string): string {
  return renderSfFeedback(friendlyNameCopy(title, key))()
}

function friendlyDescription(description: string | undefined, key: string, kind: 'object' | 'item' | 'ability' | 'condition'): string {
  const value = presentationText(description)
  if (value && !value.toLowerCase().startsWith(key.toLowerCase())) return value
  if (kind === 'object') return getSfHelperCopy().text("/source_075628c41da598b7345d5ff8")
  if (kind === 'item') return getSfHelperCopy().text("/source_c9089623f3deecc26f420436")
  if (kind === 'condition') return getSfHelperCopy().text("/source_7ed1531aa99df647979ec78c")
  const abilityCopy: Record<string, string> = {
    observe: getSfHelperCopy2().text("/source_25e7763bd2ff443a7bf0534d"), agility: getSfHelperCopy2().text("/source_3b45be318b86c4959db9baec"),
    reason: getSfHelperCopy2().text("/source_d5f3eedab52bbd6a2f8ef872"), empathy: getSfHelperCopy2().text("/source_1b85a840d48a847da24d979e"),
  }
  return abilityCopy[key] ?? getSfHelperCopy().text("/source_ae8df9b88cda262ac09a5d50")
}

function itemIcon(tags: string[], key: string) {
  const text = `${tags.join(' ')} ${key}`.toLowerCase()
  if (text.includes('key') || text.includes('钥')) return <KeyRound />
  if (text.includes('record') || text.includes('document') || text.includes('记录')) return <ScrollText />
  if (text.includes('artifact') || text.includes('bell') || text.includes('宝物')) return <Gem />
  return <PackageOpen />
}

function gauge(value: number, minimum: number, maximum: number): number {
  if (maximum <= minimum) return 100
  return Math.min(100, Math.max(0, (value - minimum) / (maximum - minimum) * 100))
}

function formatTime(value: number): string {
  return new Intl.DateTimeFormat(getSfDisplayLocale(), { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(value)
}

function currentBrowserEnvironment() {
  const userAgent = navigator.userAgent || 'unknown-browser'
  const browserName = /Edg\//.test(userAgent) ? 'edge'
    : /Chrome\//.test(userAgent) ? 'chromium'
      : /Firefox\//.test(userAgent) ? 'firefox'
        : /Safari\//.test(userAgent) ? 'safari' : 'browser'
  return {
    browserName,
    browserVersion: userAgent,
    platform: navigator.platform || 'desktop',
    viewport: { width: Math.max(1, window.innerWidth), height: Math.max(1, window.innerHeight) },
  }
}


function splitNarrativeSentences(value: string): string[] {
  const result: string[] = []
  const closingMarks = '”’」』】》）)]'
  let sentence = ''
  for (let index = 0; index < value.length; index += 1) {
    sentence += value[index]
    if (!'。！？!?;；…'.includes(value[index])) continue
    while (index + 1 < value.length && closingMarks.includes(value[index + 1])) {
      index += 1
      sentence += value[index]
    }
    if (sentence.trim()) result.push(sentence.trim())
    sentence = ''
  }
  if (sentence.trim()) result.push(sentence.trim())
  return result.length ? result : [value]
}

function sequenceNarrativeBlocks(blocks: AdventureNarrativeBlock[]): AdventureNarrativeBlock[] {
  return blocks.flatMap(block => splitNarrativeSentences(block.text).map(text => ({ ...block, text })))
}

export default function AdventureGamePlayer(props: {
  project: Project
  scope: WorkspaceScope
  worldGroupId: number | null
  initialSessionId?: number | null
  onOpenSession?: (id: number) => void
  onOpenLibrary?: () => void
}) {
 const sfDisplayCopy3=useSfDisplayCopy3()


  const sfProjectCopy3 = useSfProjectCopy3()

 const sfDisplayCopy2=useSfDisplayCopy2()
const ACTION_KIND = {
  look: sfDisplayCopy2.text("/source_f262badacb76ab43faaefdb3"), move: sfDisplayCopy2.text("/source_fc6bb436b8caf08ba08a057e"), talk: sfDisplayCopy2.text("/source_3f5dc7fad0c0607533a3d657"), take: sfDisplayCopy2.text("/source_4e55da4c683579688d71fe41"), give: sfDisplayCopy2.text("/source_030bcd64664935f70c2c3602"), use: sfDisplayCopy2.text("/source_cdfd0b34e4918648910bd74b"),
  inspect: sfDisplayCopy2.text("/source_cd69d24f7b529097dc1a1d19"), attempt: sfDisplayCopy2.text("/source_58a823852f8a9b10d8f8f2d5"), rest: sfDisplayCopy2.text("/source_e08574120d3b42a0ce54472f"), 'quest-action': getSfHelperCopy().text("/source_f63fecd6a525b4704b917704"),
} as const

 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const store = useAdventureGamePlayerStore()
  const { config } = useAIConfigStore()
  const dialog = useDialog()
  const [panel, setPanel] = useState<AdventurePanel>(null)
  const [immersive, setImmersive] = useState(false)
  const [commandText, setCommandText] = useState('')
  const [consoleResponse, setConsoleResponse] = useState<{ command: string; text: string | PlayerCopyFragment } | null>(null)
  const [narrativePlayback, setNarrativePlayback] = useState<AdventureNarrativePlayback | null>(null)
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [historyCursor, setHistoryCursor] = useState(-1)
  const [checkpointName, setCheckpointName] = useState('')
  const [branchTitle, setBranchTitle] = useState('')
  const [localError, setLocalError] = useProjectMessageState('')
  const storeError = useProjectLoadError(store.error, store.errorCause)
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({})
  const [mediaFailures, setMediaFailures] = useState<Array<{ assetKey: string; reason: string }>>([])
  const [accessibility, setAccessibility] = useState<AdventureAccessibilityPreferences>(initialAccessibilityPreferences)
  const playbackSessionRef = useRef<number | null>(null)
  const transcriptHydratedRef = useRef(false)
  const knownTranscriptCommandsRef = useRef<Set<string>>(new Set())
  const generatedNarrativeRef = useRef('')
  const mediaVerificationKeys = useRef(new Set<string>())
  const progressiveMedia = useRef(createProductProgressiveMediaRequestLedgerV1()).current
  const playerMounted = useRef(true)
  const playerOperation = useRef(0)

  useEffect(() => {
    playerMounted.current = true
    return () => { playerMounted.current = false }
  }, [])

  useEffect(() => {
    let active = true
    playerOperation.current += 1
    // Resolve the library before the explicit route session; never briefly open
    // whichever unrelated session happened to be selected in a previous page.
    void store.load(props.scope, props.worldGroupId, true).then(async () => {
      if (active && props.initialSessionId != null) await store.select(props.initialSessionId)
    })
    return () => { active = false; playerOperation.current += 1; store.cancelPendingLoad() }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.scope.projectId, props.scope.worldId, props.scope.workId, props.worldGroupId, props.initialSessionId])

  useEffect(() => { playerOperation.current += 1; setLocalError('') }, [store.selectedSessionId, setLocalError])

  const selected = store.sessions.find(item => item.id === store.selectedSessionId) ?? null
  const selectedRelease = selected?.productReleaseId != null
    ? store.releases.find(item => item.release.id === selected.productReleaseId)?.release ?? null
    : null
  const runtimeSourceLabel = selectedRelease
    ? 'ProductRelease v' + selectedRelease.version
    : selected?.productBuildId != null
      ? store.selectedSourceSessionId === selected.id && store.selectedBuildNumber != null
        ? getSfHelperCopy().text("/source_a747f2308e1bf133cafb0f84", {p0:(store.selectedBuildNumber)}) : getSfHelperCopy2().text("/source_5428c621d3b9f695891f0046")
      : getSfHelperCopy2().text("/source_6aed12b8e08f2778b09b032e")
  const adventure = store.runtimeState.adventure
  const manifest = store.selectedManifest
  const adventureV2 = manifest?.adventure.version === 2 ? manifest.adventure : null
  const questGroups = ([
    { key: 'main', title: getSfHelperCopy().text("/source_b5f7da66552071885256ed21") },
    { key: 'side', title: getSfHelperCopy().text("/source_6c692427ddd763b9bbad97c6") },
    { key: 'ambient', title: getSfHelperCopy().text("/source_29d4b3415d30d706a99100de") },
  ] as const).map(group => ({
    ...group,
    quests: (adventure?.quests ?? []).filter(quest => {
      const definition = manifest?.adventure.quests.find(item => item.key === quest.questKey)
      const category = definition && 'category' in definition ? definition.category : 'main'
      return category === group.key
    }),
  })).filter(group => group.quests.length > 0)
  const playerIdentity = useMemo(() => manifest ? resolveAdventurePlayerIdentity(manifest) : null, [manifest])
  const location = manifest?.adventure.locations.find(item => item.key === adventure?.currentLocationKey) ?? null
  const locationTitle = presentationText(location?.title)
  const objects = useMemo(() => manifest?.adventure.objects.filter(item => item.locationKey === location?.key) ?? [], [manifest, location?.key])
  const actions = selectAdventureActions(store)
  const availableActions = actions.filter(item => item.available)
  const commandSuggestions = availableActions.filter(item => item.action.narrativeChoiceKey == null).slice(0, 8)
  const narrativeActionByChoice = new globalThis.Map(actions
    .filter(item => item.action.narrativeChoiceKey)
    .map(item => [item.action.narrativeChoiceKey!, item]))
  const endingKeys = new Set((store.runtimeState.narrative?.nodes ?? []).filter(node => node.kind === 'ending').map(node => node.key))
  const narrativeChoices = (store.runtimeState.narrative?.choices ?? []).filter(choice => (
    choice.sourceNodeKey === store.runtimeState.narrative?.currentNodeKey
      && store.runtimeState.narrative?.visibleChoiceKeys?.includes(choice.choiceKey)
      && store.runtimeState.narrative?.availableChoiceKeys?.includes(choice.choiceKey)
  ))
  const endingChoices = narrativeChoices.filter(choice => endingKeys.has(choice.targetNodeKey))
  const progressionChoices = narrativeChoices.filter(choice => !endingKeys.has(choice.targetNodeKey))
  function renderNarrativeChoice(choice: (typeof narrativeChoices)[number]) {
    const action = narrativeActionByChoice.get(choice.choiceKey)
    const unavailable = action != null && !action.available
    return (
      <button
        key={choice.choiceKey}
        title={unavailable ? presentationText(action.reason) : undefined}
        disabled={store.busy || narrativeReading || unavailable}
        onClick={() => void run(() => store.choose(choice.choiceKey))}
      >
        <span>
          {presentationText(choice.text)}
          {unavailable && <small className="adventure-choice-reason">{presentationText(action.reason)}</small>}
        </span>
        <ChevronRight />
      </button>
    )
  }
  const resolved = resolveRequestConfig(config, { category: 'runtime.prose.adventure-intent-parser' })
  const aiReady = isAIConfigReady(resolved.config)
  const generating = store.generatingRunId != null
  const error = localError || storeError || ''
  const lastAction = adventure?.actionHistory[adventure.actionHistory.length - 1] ?? null
  const generatedNarrativeCommandId = lastAction && store.generatedNarrative
    && store.generatedNarrative.productRuntimeSessionId === store.selectedSessionId
    && store.generatedNarrative.evidenceEventSequences.includes(lastAction.eventSequence)
    ? lastAction.commandId : null
  const playerItems = adventure?.inventory.filter(item => item.ownerKey === 'player') ?? []
  const currentArea = adventureV2?.areas.find(item => item.key === adventureV2.locations.find(location => location.key === adventure?.currentLocationKey)?.areaKey) ?? null
  const currentRegion = adventureV2?.regions.find(item => item.key === currentArea?.regionKey) ?? null
  const clockValue = adventureV2 && adventure ? adventure.resources[adventureV2.clock.resourceKey] : null
  const clockInitial = adventureV2?.resources.find(item => item.key === adventureV2.clock.resourceKey)?.initial ?? null
  const elapsedMinutes = clockValue != null && clockInitial != null ? Math.max(0, clockValue - clockInitial) : null
  const currentNarrativeBeatKeys = new Set((manifest?.narrative.beats ?? [])
    .filter(beat => beat.nodeKey === store.runtimeState.narrative?.currentNodeKey)
    .map(beat => beat.beatKey))
  const currentIllustrationAsset = manifest?.presentation?.cues
    .filter(cue => currentNarrativeBeatKeys.has(cue.beatKey) && cue.assetKey)
    .map(cue => manifest.presentation?.assets.find(asset => asset.assetKey === cue.assetKey))
    .find(asset => asset?.kind === 'background' || asset?.kind === 'cg')
    ?? manifest?.presentation?.assets.find(asset => asset.kind === 'background' || asset.kind === 'cg')
  const characterPortraitAsset = manifest?.presentation?.assets.find(asset => (
    asset.kind === 'character-pose' || asset.kind === 'character-expression'
  ))
  const visibleAbilities = manifest && adventure
    ? manifest.adventure.abilities.map(definition => ({
        definition,
        base: adventure.abilities[definition.key] ?? definition.initial,
        effective: adventureEffectiveAbilityValue(manifest.adventure, adventure, definition.key),
      }))
    : []
  const abilityRole = (abilityKey: string) => adventureV2?.abilities.find(item => item.key === abilityKey)?.role ?? null
  const skillPointDefinition = adventureV2?.resources.find(item => item.key === adventureV2.progression.skillPointResourceKey)
  const skillPointBalance = adventureV2 && adventure
    ? adventure.resources[adventureV2.progression.skillPointResourceKey] ?? 0
    : 0
  const currentParticipantKeys = useMemo(() => {
    const scene = manifest?.interaction.sceneTemplates.find(item => item.openingNodeKey === store.runtimeState.narrative?.currentNodeKey)
    return new Set(scene ? scene.participantKeys : actions
      .filter(item => item.available && item.action.locationKey === location?.key && item.action.interaction)
      .map(item => item.action.interaction!.participantKey))
  }, [actions, location?.key, manifest?.interaction.sceneTemplates, store.runtimeState.narrative?.currentNodeKey])
  const currentProfiles = useMemo(() => {
    const profiles = manifest?.interaction.profiles ?? []
    return profiles.filter(profile => (
      currentParticipantKeys.has(profile.participantKey)
      && profile.participantKey !== playerIdentity?.participantKey
      && !profile.characterKey.startsWith('generated:')
      && !/^产品角色\s*\d+$/u.test(profile.name.trim())
    ))
  }, [currentParticipantKeys, manifest?.interaction.profiles, playerIdentity?.participantKey])
  const relationshipProfiles = useMemo(() => (manifest?.interaction.profiles ?? []).map(profile => ({
    profile,
    values: (store.runtimeState.interaction?.relationships ?? []).filter(relationship => (
      relationship.fromParticipantKey === profile.participantKey
      && relationship.toParticipantKey === (store.runtimeState.interaction?.playerKey ?? 'player')
    )),
    changes: (store.runtimeState.interaction?.relationshipHistory ?? []).filter(change => (
      change.fromParticipantKey === profile.participantKey
      && change.toParticipantKey === (store.runtimeState.interaction?.playerKey ?? 'player')
    )),
  })), [manifest?.interaction.profiles, store.runtimeState.interaction])
  const endingJourney = useMemo(() => (store.runtimeState.narrative?.choiceHistory ?? []).map(history => {
    const choice = manifest?.narrative.choices.find(item => item.choiceKey === history.choiceKey)
    const target = manifest?.narrative.nodes.find(item => item.key === history.toNodeKey)
    return { ...history, label: presentationText(choice?.text) || history.choiceKey, targetTitle: presentationText(target?.title) || history.toNodeKey }
  }), [manifest?.narrative.choices, manifest?.narrative.nodes, store.runtimeState.narrative?.choiceHistory])
  const { lang } = useTranslation()
  const transcript = useMemo(() => manifest && adventure
    ? projectAdventureTranscript(manifest, adventure.actionHistory, store.events, lang)
    : [], [adventure, manifest, store.events, lang])
  const mediaCacheKey = `${store.selectedSessionId ?? 'title'}:${manifest?.presentation?.assets
    .map(asset => `${asset.assetKey}@${asset.version}:${asset.contentHash}`).join('|') ?? ''}`
  const visibleMediaAssetKeys = [...new Set([
    ...(manifest && store.runtimeState.narrative?.currentNodeKey
      ? textAdventureSceneMediaAssetKeysV1(manifest, store.runtimeState.narrative.currentNodeKey)
      : []),
    ...(panel === 'character' && characterPortraitAsset ? [characterPortraitAsset.assetKey] : []),
  ])]
  const visibleMediaCacheKey = visibleMediaAssetKeys.join('|')

  useEffect(() => {
    localStorage.setItem('storyforge.text-adventure.accessibility', JSON.stringify(accessibility))
  }, [accessibility])

  useEffect(() => {
    progressiveMedia.reset()
    setMediaUrls({})
    setMediaFailures([])
  }, [mediaCacheKey, progressiveMedia])

  useEffect(() => {
    if (store.selectedSessionId == null || visibleMediaAssetKeys.length === 0) return
    const request = progressiveMedia.begin(visibleMediaAssetKeys)
    if (request.assetKeys.length === 0) return
    void store.preloadMediaSelection(request.assetKeys).then(result => {
      if (!progressiveMedia.settle(request, result.failures.map(item => item.assetKey))
        || !playerMounted.current) return
      setMediaUrls(current => ({ ...current, ...result.urls }))
      setMediaFailures(current => [
        ...current.filter(item => !request.assetKeys.includes(item.assetKey)),
        ...result.failures,
      ])
    }).catch(reason => {
      if (!progressiveMedia.settle(request, request.assetKeys) || !playerMounted.current) return
      setMediaFailures(current => [...current, captureMediaFailure(request.assetKeys.join(','), reason)])
    })
  // Scene/panel changes request only media that the player can render now.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaCacheKey, visibleMediaCacheKey, progressiveMedia, props.scope.projectId, props.scope.worldId, props.scope.workId])

  useEffect(() => {
    let active = true
    let timer = 0
    const assets = manifest?.presentation?.assets ?? []
    const productBuildId = selected?.productBuildId
    if (!assets.length || productBuildId == null || store.selectedSessionId == null) {
      return () => { active = false }
    }
    const verificationKey = `${productBuildId}:${assets
      .map(asset => `${asset.assetKey}:${asset.contentHash}`).sort().join('|')}`
    if (mediaVerificationKeys.current.has(verificationKey)) return () => { active = false }
    // Full-catalog decode is a Build technical gate, not a prerequisite for
    // first interaction. Yield the initial reading surface first; released
    // games keep loading media progressively and never run this Build-only job.
    timer = window.setTimeout(() => {
      if (!active || mediaVerificationKeys.current.has(verificationKey)) return
      mediaVerificationKeys.current.add(verificationKey)
      void store.preloadMedia().then(result => {
        if (!active) throw new DOMException(getSfHelperCopy().text("/source_82bb9067b4892733222bff96"), 'AbortError')
        setMediaUrls(current => ({ ...current, ...result.urls }))
        setMediaFailures(result.failures)
        return verifyProductMediaRuntimeUrlsV1({
          assets: assets.map(asset => ({
            assetKey: asset.assetKey, contentHash: asset.contentHash, mimeType: asset.mimeType,
            width: asset.width, height: asset.height, durationMs: asset.durationMs,
          })),
          urls: result.urls,
          environment: currentBrowserEnvironment(),
        })
      }).then(measurement => recordProductMediaRuntimeMeasurementV1({
        scope: props.scope, productBuildId, measurement,
      })).then(verified => {
        if (!verified.evidence.passed) mediaVerificationKeys.current.delete(verificationKey)
      }).catch(() => {
        // Pure text remains playable. Failed/interrupted technical verification
        // is not promoted and may be retried when this Preview is reopened.
        mediaVerificationKeys.current.delete(verificationKey)
      })
    }, 1_000)
    return () => { active = false; window.clearTimeout(timer) }
  // The store owns resolver disposal; cached URLs remain valid for this session.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mediaCacheKey, props.scope.projectId, props.scope.worldId, props.scope.workId])

  useLayoutEffect(() => {
    if (playbackSessionRef.current === store.selectedSessionId) return
    playbackSessionRef.current = store.selectedSessionId
    transcriptHydratedRef.current = false
    knownTranscriptCommandsRef.current = new Set()
    generatedNarrativeRef.current = ''
    setNarrativePlayback(null)
  }, [store.selectedSessionId])

  useLayoutEffect(() => {
    if (store.loading) return
    const commands = new Set(transcript.map(entry => entry.commandId))
    if (!transcriptHydratedRef.current) {
      transcriptHydratedRef.current = true
      knownTranscriptCommandsRef.current = commands
      return
    }
    const added = transcript.filter(entry => !knownTranscriptCommandsRef.current.has(entry.commandId))
    knownTranscriptCommandsRef.current = commands
    const latestAdded = added[added.length - 1]
    if (latestAdded) setNarrativePlayback({ commandId: latestAdded.commandId, unitIndex: 0, visibleCharacters: 0 })
  }, [store.loading, store.selectedSessionId, transcript])

  useLayoutEffect(() => {
    const candidate = store.generatedNarrative
    const identity = candidate ? `${candidate.runId}:${candidate.narrative}` : ''
    if (!identity || identity === generatedNarrativeRef.current) {
      generatedNarrativeRef.current = identity
      return
    }
    generatedNarrativeRef.current = identity
    if (candidate && lastAction && generatedNarrativeCommandId === lastAction.commandId) {
      setNarrativePlayback({ commandId: lastAction.commandId, unitIndex: 0, visibleCharacters: 0 })
    }
  }, [lastAction, store.generatedNarrative, generatedNarrativeCommandId])

  const playbackCommandId = narrativePlayback?.commandId ?? null
  const activeNarrativeUnits = useMemo(() => {
    if (playbackCommandId == null) return []
    const entry = transcript.find(item => item.commandId === playbackCommandId)
    if (!entry) return []
    const generatedText = store.generatedNarrative && generatedNarrativeCommandId === entry.commandId
      ? store.generatedNarrative.narrative
      : ''
    return sequenceNarrativeBlocks(generatedText ? parseAdventureNarrativeBlocks(generatedText) : entry.blocks)
  }, [playbackCommandId, store.generatedNarrative, generatedNarrativeCommandId, transcript])
  const activeNarrativeUnit = narrativePlayback ? activeNarrativeUnits[narrativePlayback.unitIndex] : null
  const narrativeReading = narrativePlayback != null && activeNarrativeUnit != null

  useEffect(() => {
    if (!narrativePlayback || !activeNarrativeUnit || narrativePlayback.visibleCharacters >= activeNarrativeUnit.text.length) return
    const timer = window.setTimeout(() => setNarrativePlayback(current => {
      if (!current
        || current.commandId !== narrativePlayback.commandId
        || current.unitIndex !== narrativePlayback.unitIndex) return current
      return { ...current, visibleCharacters: Math.min(activeNarrativeUnit.text.length, current.visibleCharacters + 1) }
    }), 22)
    return () => window.clearTimeout(timer)
  }, [activeNarrativeUnit, narrativePlayback])

  const run = async (action: () => Promise<unknown>) => {
    const operation = ++playerOperation.current
    const sessionId = store.selectedSessionId
    let viewChanged = false
    // React may batch a failed navigation back to the same selected session.
    // Observe its synchronous store transition, not just the final render.
    const unsubscribe = useAdventureGamePlayerStore.subscribe(state => {
      if (state.loading) viewChanged = true
    })
    const current = () => {
      const active = useAdventureGamePlayerStore.getState()
      return !viewChanged && playerMounted.current && operation === playerOperation.current && !active.loading
        && active.selectedSessionId === sessionId && active.scope?.projectId === props.scope.projectId
        && active.scope?.worldId === props.scope.worldId && active.scope?.workId === props.scope.workId
    }
    setLocalError('')
    try { await action(); return current() }
    catch (reason) { if (current()) setLocalError(preserveProjectUiMessage(reason, reason instanceof Error ? reason.message : String(reason))); return false }
    finally { unsubscribe() }
  }

  const systemResponse = (command: AdventureSystemCommand): string | PlayerCopyFragment => {
    if (!adventure || !manifest || !location) return new SfPlayerText("/source_74f06dac8c6d4425f9275c23", '冒险尚未就绪。')
    if (command === 'help') return new SfPlayerText("/source_76237d707f6f956dd7e4fb9d", `你可以直接输入行动，例如“观察${locationTitle}”“询问人物”“前往下一个地点”。也可输入数字执行下方快捷指令，或输入“${SYSTEM_COMMAND_LABELS.status}、${SYSTEM_COMMAND_LABELS.inventory}、${SYSTEM_COMMAND_LABELS.skills}、${SYSTEM_COMMAND_LABELS.quests}、${SYSTEM_COMMAND_LABELS.history}、${SYSTEM_COMMAND_LABELS.saves}”。`, {p0:locationTitle,p1:SYSTEM_COMMAND_LABELS.status,p2:SYSTEM_COMMAND_LABELS.inventory,p3:SYSTEM_COMMAND_LABELS.skills,p4:SYSTEM_COMMAND_LABELS.quests,p5:SYSTEM_COMMAND_LABELS.history,p6:SYSTEM_COMMAND_LABELS.saves})
    if (command === 'status') {
      const resources = Object.entries(adventure.resources).map(([key, value]) => `${manifest.adventure.resources.find(item => item.key === key)?.title ?? key} ${value}`).join('；')
      const conditions = adventure.conditions.map(item => manifest.adventure.conditions.find(value => value.key === item.conditionKey)?.title ?? item.conditionKey).join('、')
      return ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>,sfPlayerP1: ReturnType<typeof sfPlayerParameter>,sfPlayerP2: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_5ffc621ca64a7d8c6b8759ff", `当前位置：${sfPlayerP0}。${sfPlayerP1}。${sfPlayerP2}`, {p0:sfPlayerP0,p1:sfPlayerP1,p2:sfPlayerP2}))(sfPlayerParameter(locationTitle),sfPlayerParameter(resources || new SfPlayerText("/source_eb58a45eadf4ef486c4a6139", '暂无资源状态')),sfPlayerParameter(conditions ? ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_c71bb41111ab9a8f00e74702", `当前状态：${sfPlayerP0}。`, {p0:sfPlayerP0}))(sfPlayerParameter(conditions)) : new SfPlayerText("/source_ba776a90bdccc5d36bca4d7b", '当前没有异常状态。')))
    }
    if (command === 'inventory') return playerItems.length
      ? ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_3cf464a7516ff453070ca2cf", `背包：${sfPlayerP0}。`, {p0:sfPlayerP0}))(sfPlayerParameter(joinPlayerCopyMessages(playerItems.map(item => playerCopyParts(["",friendlyNameCopy(manifest.adventure.items.find(value => value.key === item.itemKey)?.title, item.itemKey)," ×",`${item.quantity}`,"",item.state === 'equipped' ? new SfPlayerText("/source_c9e2c95a15555924f773cc01", '（已装备）') : '',""])), '；')))
      : new SfPlayerText("/source_b4e5f811a63a1ec7f6e175b6", '背包是空的。调查场景、完成任务或与人物交谈可能获得物品。')
    if (command === 'skills') return ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_34ba4f83a5b73de62f24a24d", `能力：${sfPlayerP0}。`, {p0:sfPlayerP0}))(sfPlayerParameter(joinPlayerCopyMessages(visibleAbilities.map(item => playerCopyParts([friendlyNameCopy(item.definition.title, item.definition.key), ` ${item.effective}`, item.effective !== item.base ? ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_5c7466d407638bfd19017e34", `（基础 ${sfPlayerP0}）`, {p0:sfPlayerP0}))(sfPlayerParameter(item.base)) : ''])), '；')))
    if (command === 'quests') return joinPlayerCopyMessages(adventure.quests.map(quest => {
      const definition = manifest.adventure.quests.find(item => item.key === quest.questKey)
      const completed = quest.objectives.filter(item => item.completed).length
      return playerCopyParts([presentationText(definition?.title) || quest.questKey, "（", QUEST_STATUS[quest.status], `，${completed}/${quest.objectives.length}）`])
    }), '；') || new SfPlayerText("/source_8bd7ac70166122c30ee4ad70", '当前没有任务。')
    if (command === 'history') return transcript.length ? ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>,sfPlayerP1: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_8b28597dd4a0af142aaa1907", `已经完成 ${sfPlayerP0} 次行动。最近一次是“${sfPlayerP1}”。`, {p0:sfPlayerP0,p1:sfPlayerP1}))(sfPlayerParameter(transcript.length),sfPlayerParameter(transcript[transcript.length - 1]?.actionLabel)) : new SfPlayerText("/source_e73f12ddc9b5e6e31f3f6635", '冒险刚刚开始，还没有行动记录。')
    setPanel('saves')
    return new SfPlayerText("/source_0dc7bc3ae29ee0c8342e89ff", '已打开存档与时间线。正式行动会自动保存，也可以为当前时刻建立检查点。')
  }

  const executeAction = async (actionKey: string) => {
    if (narrativeReading) return
    setConsoleResponse(null)
    const entry = actions.find(item => item.action.key === actionKey)
    if (!entry?.available) {
      setConsoleResponse({ command: actionKey, text: entry?.reason || new SfPlayerText("/source_4bc1ec07d180ffce734984a2", '这个行动当前还不能执行。') })
      return
    }
    await run(() => entry.action.narrativeChoiceKey
      ? store.choose(entry.action.narrativeChoiceKey)
      : store.act(entry.action.key))
  }

  const submitCommand = async (event?: FormEvent) => {
    event?.preventDefault()
    const value = commandText.trim()
    if (!value || store.busy || generating || narrativeReading) return
    setCommandHistory(current => [...current.filter(item => item !== value), value].slice(-30))
    setHistoryCursor(-1)
    setCommandText('')
    const parsed = parseAdventurePlayerCommand(value, /^\d+$/.test(value) ? commandSuggestions : actions, Object.fromEntries(Object.entries(SYSTEM_COMMAND_LABELS).map(([command, label]) => [command, renderSfFeedback(label)()])))
    if (parsed.kind === 'system') {
      setConsoleResponse({ command: value, text: systemResponse(parsed.command) })
      return
    }
    if (parsed.kind === 'action') {
      if (!parsed.available) {
        setConsoleResponse({ command: value, text: parsed.reason || new SfPlayerText("/source_4bc1ec07d180ffce734984a2", '这个行动当前还不能执行。') })
        return
      }
      await executeAction(parsed.action.key)
      return
    }
    if (aiReady) {
      setConsoleResponse({ command: value, text: new SfPlayerText("/source_336fec0015330901acbb54d8", '主 Agent 正在把这句话映射为当前世界允许的正式行动；确认后才会改变存档。') })
      await run(() => store.generateIntent(value, resolved.config))
      return
    }
    setConsoleResponse({
      command: value,
      text: parsed.suggestions.length
        ? ((sfPlayerP0: ReturnType<typeof sfPlayerParameter>) => new SfPlayerText("/source_c356674be94cfd9b0f4d4a28", `当前没有理解这条指令。你可以尝试：${sfPlayerP0}。`, {p0:sfPlayerP0}))(sfPlayerParameter(parsed.suggestions.join('、')))
        : new SfPlayerText("/source_52c8150fb9a80d500b3ef65c", `当前没有可执行的行动。输入“${SYSTEM_COMMAND_LABELS.status}”或“${SYSTEM_COMMAND_LABELS.quests}”检查进度。`, {p0:SYSTEM_COMMAND_LABELS.status,p1:SYSTEM_COMMAND_LABELS.quests}),
    })
  }

  const navigateCommandHistory = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!commandHistory.length || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return
    event.preventDefault()
    const next = event.key === 'ArrowUp'
      ? Math.min(commandHistory.length - 1, historyCursor + 1)
      : Math.max(-1, historyCursor - 1)
    setHistoryCursor(next)
    setCommandText(next < 0 ? '' : commandHistory[commandHistory.length - 1 - next])
  }

  const advanceNarrative = () => {
    setNarrativePlayback(current => {
      if (!current) return current
      const unit = activeNarrativeUnits[current.unitIndex]
      if (!unit) return null
      if (current.visibleCharacters < unit.text.length) return { ...current, visibleCharacters: unit.text.length }
      if (current.unitIndex < activeNarrativeUnits.length - 1) {
        return { ...current, unitIndex: current.unitIndex + 1, visibleCharacters: 0 }
      }
      return null
    })
  }

  const removeSession = async (sessionId: number, title: string) => {
    const confirmed = await dialog.confirm({
      title: renderSfFeedback(((sfFeedbackP0)=>new SfFeedbackText("/source_53000b7b86f3d7212946a867",`删除冒险存档“${sfFeedbackP0}”？`,{p0:sfFeedbackP0}))(`${(title)}`)), message: renderSfFeedback(new SfFeedbackText("/source_9eafd7be0844578763d83c38",'该存档的事件与检查点将一起删除。')), confirmText: renderSfFeedback(new SfFeedbackText("/source_8b419ccfd7946b7829bd38fb",'删除')), tone: 'danger',
    })
    if (confirmed) await run(() => store.remove(sessionId))
  }

  if (store.loading && !selected) return <div className="adventure-launcher adventure-player-v2"><Loader2 className="adventure-loading" /><span><SfProjectMessage id="/source_4f464612ecf641feb9212d0d" /></span></div>

  if (!selected || !adventure || !manifest || !location) return <AdventureLibrary
    scope={props.scope} error={error} onRemoveSession={removeSession}
    onOpenSession={id => {
      // Selecting a save replaces the library before its promise resolves.
      // The player, which survives that switch, owns navigation cancellation.
      if (playerMounted.current && useAdventureGamePlayerStore.getState().selectedSessionId === id) props.onOpenSession?.(id)
    }}
  />

  return <div
    className={`adventure-game adventure-player-v2${immersive ? ' adventure-immersive' : ''}${accessibility.highContrast ? ' adventure-high-contrast' : ''}${accessibility.reducedMotion ? ' adventure-reduced-motion' : ''}`}
    style={{
      '--adventure-font-scale': accessibility.fontScale,
      '--adventure-line-height': accessibility.lineHeight,
    } as CSSProperties}
    data-testid="adventure-game-player"
  >
    <header className="adventure-gamebar adventure-console-bar">
      <button className="textgame-player-exit" aria-label={sfProjectCopy.text("/source_dbc0fe120d31d61a6823b1d8")} onClick={() => { setPanel(null); void store.select(null); props.onOpenLibrary?.() }}><ArrowLeft /><span><SfProjectMessage id="/source_dbc0fe120d31d61a6823b1d8" /></span></button>
      <div><small>{presentationText(manifest.definition.title)}</small><strong>{locationTitle}</strong></div>
      <span className="adventure-autosave"><SfProjectMessage id="/source_75a217aa5e15b0149e9f5ab3" params={{p0: (<CircleDot />)}} /></span>
      <nav aria-label={sfProjectCopy.text("/source_bb1c0d936efd87c131fb9caa")}>
        <button onClick={() => setImmersive(value => !value)} aria-label={immersive ? sfProjectCopy3.text("/source_a1940792b137389ae05ee6a4") : sfProjectCopy3.text("/source_f9ce891012c852a167140fc6")}><SfProjectMessage id="/source_259e8b721bb7de34263e0ad0" params={{p0: (immersive ? <Minimize2 /> : <Maximize2 />)}} /></button>
        {adventureV2 && <button onClick={() => setPanel('character')}><SfProjectMessage id="/source_4b5c896bf8c66da0feb33842" params={{p0: (<CircleDot />)}} /></button>}
        {adventureV2 && <button onClick={() => setPanel('world')}><SfProjectMessage id="/source_89920dafe41ab93cbd971945" params={{p0: (<Map />)}} /></button>}
        <button onClick={() => setPanel('inventory')}><SfProjectMessage id="/source_3256e8112009aa7709a36057" params={{p0: (<Backpack />), p1: (<b>{playerItems.reduce((sum, item) => sum + item.quantity, 0)}</b>)}} /></button>
        {adventureV2 && <button onClick={() => setPanel('equipment')}><SfProjectMessage id="/source_c233b553b7a425b4cf1afc21" params={{p0: (<Gem />)}} /></button>}
        <button onClick={() => setPanel('skills')}><SfProjectMessage id="/source_c1edfa4f52773259696626e7" params={{p0: (<WandSparkles />)}} /></button>
        <button onClick={() => setPanel('quests')}><SfProjectMessage id="/source_7f2e0ec408dbcc4e1f575a09" params={{p0: (<ScrollText />)}} /></button>
        {adventureV2 && <button onClick={() => setPanel('relationships')}><SfProjectMessage id="/source_8391ea27a1d763ceaf84a3b6" params={{p0: (<Users />)}} /></button>}
        <button onClick={() => setPanel('journal')}><SfProjectMessage id="/source_49a3ab543ac9181393d8e26b" params={{p0: (<History />)}} /></button>
        <button onClick={() => setPanel('accessibility')}><SfProjectMessage id="/source_7d2dc48d06e15519c8b14b96" params={{p0: (<Settings2 />)}} /></button>
        <button onClick={() => setPanel('saves')}><SfProjectMessage id="/source_236c7940546a84c48a61e829" params={{p0: (<Save />)}} /></button>
      </nav>
    </header>

    {error && <div role="alert" className="adventure-alert adventure-game-alert">{error}</div>}
    <main className="adventure-console-shell">
      <div className="adventure-console">
        {currentIllustrationAsset && mediaUrls[currentIllustrationAsset.assetKey] && <figure className="adventure-scene-illustration">
          <img src={mediaUrls[currentIllustrationAsset.assetKey]} alt={currentIllustrationAsset.altText} />
          <figcaption>{locationTitle}</figcaption>
        </figure>}
        {!!mediaFailures.length && <details className="adventure-media-fallback"><summary><SfProjectMessage id="/source_e33a38fb150670ff000b9ce9" /></summary><p>{projectUiMessageText(new MediaFailureList(mediaFailures), lang)}</p></details>}
        <section className="adventure-console-prologue">
          <small><SfProjectMessage id="/source_fb8eba25b10c8a72b227c0ef" params={{p0: (playerIdentity ? getSfHelperCopy2().text("/source_cc1eb16a7d2aca839b9467ac",{p0:(`${(playerIdentity.name)}`)}) : getSfHelperCopy2().text("/source_11aab696b4b6998a4e1657f7"))}} /></small>
          <h1>{locationTitle}</h1>
          <p>{presentationText(location.description)}</p>
          <dl>
            <div><dt><SfProjectMessage id="/source_c14539a6c8bda9436dfc9ec3" /></dt><dd>{currentProfiles.filter(profile => currentParticipantKeys.has(profile.participantKey)).map(profile => profile.name).join('、') || <SfProjectMessage2 id="/source_49a7e0626cf4e25e23d84746" />}</dd></div>
            <div><dt><SfProjectMessage id="/source_9089a7f3f79bdd1fd8cd4531" /></dt><dd>{objects.map(item => friendlyName(item.title, item.key)).join('、') || <SfProjectMessage2 id="/source_33233eafcffe3a7b3fdcb863" />}</dd></div>
            <div><dt><SfProjectMessage4 id="/source_e0a17c9963046f3ca48d2f61" /></dt><dd>{Object.entries(adventure.resources).filter(([key]) => adventureV2?.resources.find(item => item.key === key)?.role !== 'clock').map(([key, value]) => `${manifest.adventure.resources.find(item => item.key === key)?.title ?? key} ${value}`).join(' · ')}</dd></div>
            {adventureV2 && <div><dt><SfProjectMessage id="/source_3382870bc4ada94e9371d9b2" /></dt><dd>{[currentRegion?.title, currentArea?.title].map(presentationText).filter(Boolean).join(' · ') || <SfProjectMessage2 id="/source_f1c1c98cf521de805aab7ae7" />}{elapsedMinutes != null ? <SfProjectMessage2 id="/source_83ee194d11acd3ed2fad73a6" params={{p0: (`${(presentationText(adventureV2.clock.startLabel))}`), p1: (`${(elapsedMinutes)}`)}} /> : ''}</dd></div>}
          </dl>
        </section>

        <section className="adventure-console-log" role="log" aria-label={sfProjectCopy.text("/source_2ba2fa5748a02f4c39515814")} aria-live="polite">
          {!transcript.length && <article className="adventure-console-system"><p><SfProjectMessage id="/source_d2a3ba43079dfdba13f5b5cb" /></p></article>}
          {transcript.map(entry => {
            const generatedText = store.generatedNarrative && generatedNarrativeCommandId === entry.commandId
              ? store.generatedNarrative.narrative
              : ''
            const blocks = generatedText ? parseAdventureNarrativeBlocks(generatedText) : entry.blocks
            const playback = narrativePlayback?.commandId === entry.commandId ? narrativePlayback : null
            const sequencedBlocks = playback ? sequenceNarrativeBlocks(blocks) : blocks
            const visibleBlocks = playback
              ? sequencedBlocks.slice(0, playback.unitIndex + 1).map((block, index) => (
                index === playback.unitIndex
                  ? { ...block, text: block.text.slice(0, playback.visibleCharacters) }
                  : block
              ))
              : sequencedBlocks
            const currentUnitComplete = playback != null
              && activeNarrativeUnit != null
              && playback.visibleCharacters >= activeNarrativeUnit.text.length
            return <article className={`adventure-console-entry outcome-${entry.outcome}${playback ? ' is-playing' : ''}`} key={entry.commandId}>
              <header className="adventure-player-command"><span>&gt;</span><strong>{presentationText(entry.actionLabel)}</strong><small><SfProjectMessage id="/source_e0406c20684b2a148ab1f6d4" params={{p0: (ACTION_KIND[manifest.adventure.actions.find(item => item.key === entry.actionKey)?.kind ?? 'look'])}} /></small></header>
              <div className="adventure-console-prose" aria-live={playback ? 'off' : undefined}>{visibleBlocks.map((block, index) => block.kind === 'dialogue'
                ? <blockquote className={block.speaker === playerIdentity?.name ? 'player-dialogue' : ''} key={index}><small>{block.speaker}</small><p>{block.text}{playback && index === playback.unitIndex && <span className="adventure-typewriter-caret" aria-hidden="true" />}</p></blockquote>
                : <p className={`adventure-${block.kind}`} key={index}>{block.text}{playback && index === playback.unitIndex && <span className="adventure-typewriter-caret" aria-hidden="true" />}</p>)}</div>
              {playback && <button
                type="button"
                className="adventure-narrative-continue"
                aria-label={currentUnitComplete
                  ? playback.unitIndex < sequencedBlocks.length - 1 ? sfProjectCopy3.text("/source_8572272f33808801f92e38cc") : sfProjectCopy3.text("/source_fcb49f822a7150dbd76a9559")
                  : sfProjectCopy3.text("/source_a3303cea18c42c874d1cae3c")}
                onClick={advanceNarrative}
              >{currentUnitComplete
                  ? playback.unitIndex < sequencedBlocks.length - 1 ? <SfProjectMessage5 id="/source_8e906f4df5a94351333b7896" /> : <SfProjectMessage2 id="/source_b6abeca8c833678be12091b6" />
                  : <SfProjectMessage2 id="/source_4b58cd86726a0ded4e074f4a" />}<ChevronRight /></button>}
              {playback && <button type="button" className="adventure-console-polish" onClick={() => setNarrativePlayback(null)}><SfProjectMessage id="/source_b4063562518e03328b44e988" params={{p0: (<BookOpenCheck />)}} /></button>}
              {!playback && !!entry.changes.length && <ul>{entry.changes.map((change, index) => <li key={`${entry.commandId}:${index}`}>{change}</li>)}</ul>}
              {!playback && entry.commandId === lastAction?.commandId && aiReady && <button className="adventure-console-polish" disabled={store.busy || generating} onClick={() => void run(() => store.narrateLastResult(resolved.config))}><SfProjectMessage id="/source_50d73a5a0a5c17e836d660b6" params={{p0: (<Sparkles />)}} /></button>}
            </article>
          })}
          {consoleResponse && <article className="adventure-console-entry adventure-console-response"><header className="adventure-player-command"><span>&gt;</span><strong>{consoleResponse.command}</strong><small><SfProjectMessage id="/source_6e8609c039265b71184d9bd3" /></small></header><div className="adventure-console-prose"><p className="adventure-system-response">{renderSfFeedback(consoleResponse.text)()}</p></div></article>}
          {generating && <article className="adventure-console-system"><Loader2 /><p><SfProjectMessage id="/source_db16325fdd2492b295722dc7" /></p><button onClick={() => void store.cancelGeneration()}><SfProjectMessage id="/source_6ca323c058497231b4d39cc1" params={{p0: (<Square />)}} /></button></article>}
          {store.pendingIntent && !store.loading && store.pendingIntent.productRuntimeSessionId === store.selectedSessionId && <article className="adventure-console-intent"><small><SfProjectMessage id="/source_9313cbdffd78d8249861ee3d" /></small><strong>{presentationText(manifest.adventure.actions.find(item => item.key === store.pendingIntent?.actionKey)?.label) || store.pendingIntent.actionKey}</strong><p>{presentationText(store.pendingIntent.rationale)}</p><div><button onClick={() => void run(() => store.adoptPendingIntent()).then(current => { if (current) setConsoleResponse(null) })}><SfProjectMessage id="/source_e4883091c6426510117bfe77" params={{p0: (<Check />)}} /></button><button onClick={() => void run(() => store.rejectPendingIntent())}><SfProjectMessage3 id="/source_215e853d69bb5f2b982b1335" /></button></div></article>}
          {!!store.recoverableRunIds.length && <details className="adventure-console-recovery"><summary><SfProjectMessage id="/source_a699c7cff60576a7fd62a9d9" /></summary><p><SfProjectMessage id="/source_61e81a9ff8a792f4dae1aa86" /></p>{store.recoverableRunIds.map(runId => <button key={runId} disabled={store.busy || generating} onClick={() => void run(() => store.resumeRun(runId))}><SfProjectMessage id="/source_898c658668723155089cacbe" params={{p0: (runId)}} /></button>)}</details>}
        </section>

        {!!progressionChoices.length && !store.runtimeState.narrative?.completed && <section className="adventure-console-choices"><small>{progressionChoices.some(choice => narrativeActionByChoice.get(choice.choiceKey)?.available !== false) ? <SfProjectMessage2 id="/source_8dfea815d96a6f075932ad77" /> : <SfProjectMessage2 id="/source_3bbb708be1d721cd43930154" />}</small>{progressionChoices.map(renderNarrativeChoice)}</section>}
        {!!endingChoices.length && !store.runtimeState.narrative?.completed && <section className="adventure-console-choices"><small>{endingChoices.some(choice => narrativeActionByChoice.get(choice.choiceKey)?.available !== false) ? <SfProjectMessage2 id="/source_7e4dd40fe287fe4c97f40169" /> : <SfProjectMessage2 id="/source_31b9027cbeb828a21e1446ed" />}</small>{endingChoices.map(renderNarrativeChoice)}</section>}
        {store.runtimeState.narrative?.completed && <section className="adventure-console-ending"><BookOpenCheck /><div><small><SfProjectMessage id="/source_a62bc5e47bcc5c20fc630dc6" /></small><h2>{store.runtimeState.narrative.nodes.find(item => item.key === store.runtimeState.narrative?.endingKey)?.title}</h2><p><SfProjectMessage id="/source_65629545253c28de598127fe" /></p></div><span><button onClick={() => setPanel('ending')}><SfProjectMessage id="/source_1ab5822c8d7311970bf9163d" params={{p0: (<BookOpenCheck />)}} /></button><button onClick={() => setPanel('saves')}><SfProjectMessage id="/source_a99e56f1e0bb0d5affb03c85" params={{p0: (<GitBranch />)}} /></button></span></section>}

        {!store.runtimeState.narrative?.completed && <section className={`adventure-command-center${narrativeReading ? ' is-reading' : ''}`} aria-label={sfProjectCopy.text("/source_6718fb45c4f824c49cee3ecb")} aria-busy={narrativeReading}>
          <header><div><small>{narrativeReading ? <SfProjectMessage2 id="/source_38a28edc33d3614a3503fb86" /> : <SfProjectMessage2 id="/source_5af9dbb6f1df63983baa4fbf" />}</small><p>{narrativeReading ? <SfProjectMessage2 id="/source_c8c002730b9718d8e7bbe258" /> : <SfProjectMessage2 id="/source_8aab85f07ca207eb6ce735f6" />}</p></div><span>{narrativeReading ? <SfProjectMessage2 id="/source_f303e6e4d2874dadfbc41011" /> : aiReady ? <SfProjectMessage2 id="/source_eb66c6f53909489c39758bee" /> : <SfProjectMessage2 id="/source_efb5d2065235065542e13dc5" />}</span></header>
          <div className="adventure-command-suggestions">{commandSuggestions.map((item, index) => <button key={item.action.key} disabled={store.busy || generating || narrativeReading} title={presentationText(item.action.description)} onClick={() => void executeAction(item.action.key)}><kbd>{index + 1}</kbd><span>{item.action.key.startsWith('action.prepare.') && item.action.label.endsWith('所需物') ? <SfProjectMessage2 id="/source_233e8f51ba937e689a309aab" /> : presentationText(item.action.label)}{(item.action.label.endsWith('所需物') || item.action.label === '收集任务物品') && <small>{presentationText(item.action.description)}</small>}</span></button>)}</div>
          <form onSubmit={(event) => void submitCommand(event)}>
            <span>&gt;</span>
            <input aria-label={sfProjectCopy.text("/source_a0f8648004206f8a7c866986")} value={commandText} onChange={event => setCommandText(event.target.value)} onKeyDown={navigateCommandHistory} disabled={store.busy || generating || narrativeReading} autoComplete="off" placeholder={narrativeReading ? sfProjectCopy3.text("/source_240183a56a0a1de28958aa78") : sfProjectCopy3.text("/source_f7210bf19b3536d4d89c4062", {p0: (`${(locationTitle)}`)})} />
            <button type="submit" disabled={!commandText.trim() || store.busy || generating || narrativeReading}><SfProjectMessage id="/source_e4883091c6426510117bfe77" params={{p0: (<Send />)}} /></button>
          </form>
        </section>}
      </div>
    </main>

    <nav className="adventure-mobile-dock" aria-label={sfProjectCopy.text("/source_14cede2695920dd2377fd63e")}><button onClick={() => setPanel(adventureV2 ? 'character' : 'inventory')}>{adventureV2 ? <CircleDot /> : <Backpack />}<span>{adventureV2 ? <SfProjectMessage5 id="/source_652dfd4991d7042808ccbb66" /> : <SfProjectMessage2 id="/source_015845346aa9dc94f515bee8" />}</span></button><button onClick={() => setPanel('inventory')}><Backpack /><span><SfProjectMessage id="/source_015845346aa9dc94f515bee8" /></span></button><button onClick={() => setPanel('skills')}><WandSparkles /><span><SfProjectMessage id="/source_99aea2f9131ad6dad0e5f8ee" /></span></button><button onClick={() => setPanel('quests')}><ScrollText /><span><SfProjectMessage4 id="/source_f63fecd6a525b4704b917704" /></span></button><button onClick={() => setPanel('saves')}><Save /><span><SfProjectMessage id="/source_c73a6774d91ca0f610a2d634" /></span></button></nav>

    {panel && <div className="adventure-panel-backdrop" role="presentation"><section className="adventure-panel" aria-label={{ character: sfDisplayCopy.text("/source_c7102e1adeb8f51ec5d6024e"), world: sfDisplayCopy.text("/source_1212aaef24b0e7a624722baa"), inventory: sfDisplayCopy.text("/source_015845346aa9dc94f515bee8"), equipment: sfDisplayCopy.text("/source_144a327039fee815aaee2481"), skills: sfDisplayCopy.text("/source_99aea2f9131ad6dad0e5f8ee"), quests: getSfHelperCopy().text("/source_f63fecd6a525b4704b917704"), relationships: getSfHelperCopy().text("/source_f0b22db4e2d8ac1767331e0c"), journal: sfDisplayCopy.text("/source_6723157517d7f8f73adcb220"), ending: sfDisplayCopy.text("/source_2b07f2d178c4cbfb0dc58e0e"), accessibility: sfDisplayCopy.text("/source_aedb9b1215e831f3a3d38aec"), saves: sfDisplayCopy.text("/source_5afb05e7b51fd6281acdd4b6") }[panel]}><header><div><small><SfProjectMessage id="/source_a7ea294fd3aaa53650684951" /></small><h2>{{ character: sfDisplayCopy.text("/source_c7102e1adeb8f51ec5d6024e"), world: sfDisplayCopy.text("/source_a5fb1a2379fec7d6af0bb118"), inventory: sfDisplayCopy.text("/source_92729b0634c51309c8fedbd0"), equipment: sfDisplayCopy.text("/source_3c70df282590dd4d680d1861"), skills: sfDisplayCopy.text("/source_2bfe01930ef900ae72a0e8cf"), quests: sfDisplayCopy.text("/source_325d4c93af0f3029c34ad146"), relationships: getSfHelperCopy().text("/source_f0b22db4e2d8ac1767331e0c"), journal: sfDisplayCopy.text("/source_6723157517d7f8f73adcb220"), ending: sfDisplayCopy.text("/source_2b07f2d178c4cbfb0dc58e0e"), accessibility: sfDisplayCopy.text("/source_aedb9b1215e831f3a3d38aec"), saves: sfDisplayCopy.text("/source_5afb05e7b51fd6281acdd4b6") }[panel]}</h2></div><button aria-label={sfProjectCopy.text("/source_e453bb7ac8e1856af3f803a2")} onClick={() => setPanel(null)}><X /></button></header><div className="adventure-panel-content">
      {panel === 'character' && adventureV2 && <div className="adventure-system-grid"><article>{characterPortraitAsset && mediaUrls[characterPortraitAsset.assetKey] && <figure className="adventure-panel-portrait"><img src={mediaUrls[characterPortraitAsset.assetKey]} alt={characterPortraitAsset.altText} /></figure>}<small><SfProjectMessage id="/source_1d14abae95a5cff274cc41b2" /></small><strong><SfProjectMessage id="/source_6b57b05483510ae5d2446234" params={{p0: (playerIdentity?.name ?? getSfHelperCopy2().text("/source_991e63fe292063b64ae00e6a")), p1: (adventure.abilities[adventureV2.progression.levelAbilityKey] ?? 1)}} /></strong><p>{playerIdentity?.description}</p><dl>{adventureV2.resources.filter(item => item.role !== 'clock').map(item => <div key={item.key}><dt>{item.title}</dt><dd>{adventure.resources[item.key]} / {item.maximum}</dd></div>)}</dl></article><article><small><SfProjectMessage id="/source_f3172014991f17329a10c32b" /></small><dl>{visibleAbilities.filter(item => abilityRole(item.definition.key) === 'stat').map(item => <div key={item.definition.key}><dt>{item.definition.title}</dt><dd>{item.effective}{item.effective !== item.base ? <SfProjectMessage2 id="/source_51a8f5a47656c72b4c812a05" params={{p0: (`${(item.effective - item.base)}`)}} /> : ''}</dd></div>)}</dl></article></div>}
      {panel === 'world' && adventureV2 && <div className="adventure-system-grid">{adventureV2.regions.map(region => <article key={region.key}><small>{region.key === currentRegion?.key ? <SfProjectMessage2 id="/source_e2de392a7e519e1b03747722" /> : <SfProjectMessage2 id="/source_7ed163702774b878472ba159" />}</small><strong>{region.title}</strong><p>{region.description}</p>{adventureV2.areas.filter(area => area.regionKey === region.key).map(area => <section key={area.key}><b>{area.title}</b>{adventureV2.locations.filter(item => item.areaKey === area.key).map((item, index) => { const move = actions.find(candidate => candidate.available && candidate.action.kind === 'move' && candidate.action.targetKey === item.key); const revealed = item.key === adventure.currentLocationKey || adventure.visitedLocationKeys.includes(item.key) || move != null; return <span className="adventure-map-location" key={item.key}><i>{item.key === adventure.currentLocationKey ? '●' : adventure.visitedLocationKeys.includes(item.key) ? '○' : '◇'}</i>{revealed ? item.title : <SfProjectMessage2 id="/source_0249938665c634e4de2e75c7" params={{p0: (`${(index + 1)}`)}} />}{move && item.key !== adventure.currentLocationKey && <button onClick={() => void executeAction(move.action.key)}><SfProjectMessage id="/source_fa96079c3b2f73415ff50926" /></button>}</span> })}</section>)}</article>)}</div>}
      {panel === 'inventory' && <div className="adventure-inventory-grid">{playerItems.map(item => { const definition = manifest.adventure.items.find(value => value.key === item.itemKey); const itemActions = actions.filter(candidate => candidate.action.targetKey === item.itemKey && ['use', 'give'].includes(candidate.action.kind)); return <article key={`${item.itemKey}:${item.state}`}><i>{itemIcon(definition?.tags ?? [], item.itemKey)}</i><div><small>{item.state === 'equipped' ? <SfProjectMessage2 id="/source_a68821c6195f910352ff4baa" /> : definition?.consumable ? <SfProjectMessage2 id="/source_31080e04777a024f35b41ff6" /> : <SfProjectMessage2 id="/source_495e45f3df830ef1ed66bed2" />}</small><strong>{friendlyName(definition?.title, item.itemKey)}</strong><p>{friendlyDescription(definition?.description, item.itemKey, 'item')}</p>{itemActions.length > 0 && <span className="adventure-item-actions">{itemActions.map(action => <button key={action.action.key} disabled={!action.available} title={!action.available ? presentationText(action.reason) : undefined} onClick={() => void executeAction(action.action.key)}>{presentationText(action.action.label)}</button>)}</span>}{itemActions.some(action => !action.available) && <small className="adventure-item-action-reason">{itemActions.filter(action => !action.available).map(action => presentationText(action.reason)).filter(Boolean).join(sfProjectCopy.text('/source_a1ca30adcc8772803d4eeba8'))}</small>}</div><b>×{item.quantity}</b></article> })}{!playerItems.length && <div className="adventure-empty"><SfProjectMessage id="/source_a2ab843056184800c662a8f9" /></div>}</div>}
      {panel === 'equipment' && adventureV2 && <div className="adventure-system-grid">{adventureV2.equipmentSlots.map(slot => { const entry = playerItems.find(item => item.state === 'equipped' && adventureV2.items.find(definition => definition.key === item.itemKey)?.equipmentSlotKey === slot.key); const definition = entry ? adventureV2.items.find(item => item.key === entry.itemKey) : null; const availableEquipment = playerItems.filter(item => item.state !== 'equipped' && adventureV2.items.find(candidate => candidate.key === item.itemKey)?.equipmentSlotKey === slot.key); const selectedAction = entry ? actions.find(candidate => candidate.action.key.startsWith('action.unequip.') && candidate.action.targetKey === entry.itemKey) : availableEquipment.map(item => actions.find(candidate => candidate.action.key.startsWith('action.equip.') && candidate.action.targetKey === item.itemKey)).find(Boolean); return <article key={slot.key}><small>{slot.title}</small><strong>{definition?.title ?? <SfProjectMessage2 id="/source_2e03e7c94fc7b46fa88bf76c" />}</strong><p>{definition?.description ?? <SfProjectMessage2 id="/source_9911c145620c40cee4f85944" params={{p0: (`${(slot.acceptsTags.join('、') || getSfHelperCopy2().text("/source_e1ba8151b252cd8ee8ef9995"))}`)}} />}</p>{definition?.modifiers.map(modifier => <span key={modifier.abilityKey}>{adventureV2.abilities.find(item => item.key === modifier.abilityKey)?.title ?? modifier.abilityKey} {modifier.delta > 0 ? '+' : ''}{modifier.delta}</span>)}{selectedAction && <><button className="adventure-panel-action" disabled={!selectedAction.available} title={!selectedAction.available ? presentationText(selectedAction.reason) : undefined} onClick={() => void executeAction(selectedAction.action.key)}>{presentationText(selectedAction.action.label)}</button>{!selectedAction.available && <small className="adventure-item-action-reason">{presentationText(selectedAction.reason)}</small>}</>}</article> })}</div>}
      {panel === 'skills' && <div className="adventure-skills-panel">
        {adventureV2 && <header><div><small><SfProjectMessage id="/source_2262ed1329cec94729561ce0" /></small><strong>{skillPointBalance}</strong></div><p><SfProjectMessage id="/source_c6ea590a91d119235193c499" /></p></header>}
        <div className="adventure-skills-grid">{visibleAbilities.filter(item => !adventureV2 || abilityRole(item.definition.key) === 'skill').map(({ definition, base, effective }) => {
          const atMaximum = base >= definition.maximum
          return <article key={definition.key}><i><WandSparkles /></i><div><small><SfProjectMessage id="/source_6b01a88a0dd5b17467b68d2c" params={{p0: (effective), p1: (effective !== base ? getSfHelperCopy2().text("/source_9e4d0ec5248d61e9731f4c13",{p0:(`${(base)}`)}) : '')}} /></small><strong>{friendlyName(definition.title, definition.key)}</strong><p>{friendlyDescription(definition.description, definition.key, 'ability')}</p><span><b style={{ width: `${gauge(effective, definition.minimum, definition.maximum)}%` }} /></span>{adventureV2 && <button
            className="adventure-skill-upgrade"
            aria-label={sfProjectCopy2.text("/source_62a72b38b682a924d78c7446", {p0: (`${(friendlyName(definition.title, definition.key))}`)})}
            disabled={store.busy || narrativeReading || skillPointBalance < 1 || atMaximum}
            title={atMaximum ? sfProjectCopy3.text("/source_1c78668773253218688233a2") : skillPointBalance < 1 ? sfProjectCopy3.text("/source_96dc15d647a9a17524a52ada", {p0: (`${(skillPointDefinition?.title ?? sfDisplayCopy3.text("/source_8c18969ec521da4cd203416b"))}`)}) : sfProjectCopy3.text("/source_d0ddfa2f10b22063f2d7b816", {p0: (`${(skillPointDefinition?.title ?? sfDisplayCopy3.text("/source_8c18969ec521da4cd203416b"))}`)})}
            onClick={() => void run(() => store.allocateSkillPoint(definition.key))}
          >{atMaximum ? <SfProjectMessage2 id="/source_8fd37bb3b8eacdbff2a4b659" /> : <SfProjectMessage2 id="/source_c93ec6888543ea01988522a4" params={{p0: (`${(skillPointDefinition?.title ?? getSfHelperCopy2().text("/source_8c18969ec521da4cd203416b"))}`)}} />}</button>}</div></article>
        })}</div>
      </div>}
      {panel === 'quests' && <div className="adventure-quest-list">{questGroups.map(group => <section className="adventure-quest-group" key={group.key}>
        <h3>{group.title}<span>{group.quests.length}</span></h3>
        {group.quests.map(quest => {
          const definition = manifest.adventure.quests.find(item => item.key === quest.questKey)
          const activeObjective = quest.objectives.find(item => !item.completed && !item.optional)
            ?? quest.objectives.find(item => !item.completed)
          const activeDefinition = definition?.objectives.find(item => item.key === activeObjective?.objectiveKey)
          const activeStage = adventureV2?.quests.find(item => item.key === quest.questKey)?.stages
            .find(stage => stage.objectiveKeys.includes(activeObjective?.objectiveKey ?? ''))
          const objectiveRoutes = (activeDefinition?.alternativeActionKeys ?? []).flatMap(actionKey => {
            const action = manifest.adventure.actions.find(item => item.key === actionKey)
            if (!action || !isAdventureActionPlayerVisible(manifest, action)) return []
            const actionLocation = manifest.adventure.locations.find(item => item.key === action.locationKey)
            const atCurrentLocation = action.locationKey === adventure.currentLocationKey
            const requirementsMet = action.requirements.every(requirement => adventureRequirementSatisfied(
              requirement,
              adventure,
              adventureNarrativeActionContext(store.runtimeState.narrative),
              manifest.adventure,
            ))
            const alreadyCompleted = !action.repeatable && adventure.completedActionKeys.includes(action.key)
            const available = atCurrentLocation && requirementsMet && !alreadyCompleted
            let ruleLabel = getSfHelperCopy().text("/source_3db5511544a2f34a62002958")
            if (action.rule.kind === 'resource-payment') {
              const rule = action.rule
              const resource = manifest.adventure.resources.find(item => item.key === rule.resourceKey)
              ruleLabel = getSfHelperCopy().text("/source_4940d614c40ce5232fdd2f3f", {p0:(resource?.title ?? rule.resourceKey),p1:(rule.amount)})
            } else if (action.rule.kind === 'threshold' || action.rule.kind === 'random') {
              const rule = action.rule
              const ability = manifest.adventure.abilities.find(item => item.key === rule.abilityKey)
              ruleLabel = `${ability?.title ?? rule.abilityKey} ${rule.kind === 'random' ? getSfHelperCopy().text("/source_d11e39edf7d8aa95150bf324", {p0:(rule.expression)}) : getSfHelperCopy().text("/source_18170ddaa10a86cd2aa9b3a6")}${rule.difficulty}`
            }
            const failureForward = action.failureEffects.some(effect => effect.op === 'complete-objective'
              && effect.questKey === quest.questKey && effect.objectiveKey === activeObjective?.objectiveKey)
            const failureStopsQuest = action.failureEffects.some(effect => effect.op === 'fail-quest'
              && effect.questKey === quest.questKey)
            const statusLabel = available
              ? getSfHelperCopy().text("/source_863ee4f5f0f7edb9cd9b1b41")
              : !atCurrentLocation && actionLocation
                ? getSfHelperCopy().text("/source_8974b0cab4886476a978f2d9", {p0:(actionLocation.title)})
                : alreadyCompleted
                  ? getSfHelperCopy().text("/source_da230b52e711fa5e575ddb78")
                  : action.unavailableText
            return [{ action, actionLocation, available, ruleLabel, statusLabel, failureForward, failureStopsQuest }]
          })
          const firstRouteLocation = objectiveRoutes.find(route => route.actionLocation)?.actionLocation
          return <article className={'status-' + quest.status} key={quest.questKey}>
            <header><span>{QUEST_STATUS[quest.status] && renderSfFeedback(QUEST_STATUS[quest.status])()}</span><strong>{definition?.title ?? quest.questKey}</strong></header>
            <p>{definition?.description}</p>
            {activeObjective && <div className="adventure-quest-current">
              <small>{activeStage ? getSfHelperCopy().text("/source_4e122cdb1ea0761c4a57f830", {p0:(activeStage.title)}) : <SfProjectMessage2 id="/source_d1672f5617feea027dcbf1cb" />}</small>
              <b>{activeDefinition?.title ?? activeObjective.objectiveKey}</b>
              {firstRouteLocation && <span><SfProjectMessage id="/source_f442530d2cebb41885d1007d" params={{p0: (firstRouteLocation.title)}} /></span>}
            </div>}
            {!!objectiveRoutes.length && <div className="adventure-quest-routes">
              <small><SfProjectMessage id="/source_690c1b7143425eb0bfee9a93" params={{p0: (objectiveRoutes.length)}} /></small>
              {objectiveRoutes.map((route, index) => <button
                key={route.action.key}
                disabled={!route.available || store.busy || narrativeReading}
                title={route.statusLabel}
                onClick={() => void executeAction(route.action.key)}
              >
                <span><i><SfProjectMessage id="/source_6bf61889d74a915cacfa2901" params={{p0: (index + 1)}} /></i><b>{presentationText(route.action.label)}</b><small>{presentationText(route.action.description)}</small></span>
                <em>{route.ruleLabel}</em>
                <strong className={route.available ? 'available' : ''}>{route.statusLabel}</strong>
                {route.failureForward && <mark><SfProjectMessage id="/source_b66d4c4798ed5f953a8ca6dd" /></mark>}
                {route.failureStopsQuest && <mark className="danger"><SfProjectMessage id="/source_c845ecfc97b9819fce1e8d4f" /></mark>}
              </button>)}
            </div>}
            <ul>{quest.objectives.map(item => <li className={item.completed ? 'done' : ''} key={item.objectiveKey}>{item.completed ? <Check /> : <CircleDot />}{definition?.objectives.find(value => value.key === item.objectiveKey)?.title ?? item.objectiveKey}</li>)}</ul>
          </article>
        })}
      </section>)}</div>}
      {panel === 'relationships' && <div className="adventure-system-grid">{relationshipProfiles.map(({ profile, values, changes }) => <article key={profile.participantKey}><small>{profile.roleLabel || <SfProjectMessage2 id="/source_3a66496b74b16636c9406f6e" />}</small><strong>{profile.name}</strong><p>{values.length ? <SfProjectMessage2 id="/source_76f78e76caa098a9d1a02a0a" /> : <SfProjectMessage2 id="/source_12e9868cdca2f7e1fc8e06bb" />}</p>{values.map(value => <dl key={`${value.dimensionKey}:${value.toParticipantKey}`}><div><dt>{value.label}</dt><dd>{value.value}</dd></div></dl>)}{changes.slice(-2).map(change => <span key={change.eventSequence}>{change.delta > 0 ? '+' : ''}{change.delta} · {change.reason}</span>)}</article>)}{!relationshipProfiles.length && <div className="adventure-empty"><SfProjectMessage id="/source_46bef9688520437f65fa9937" /></div>}</div>}
      {panel === 'ending' && <div className="adventure-ending-review"><header><small><SfProjectMessage id="/source_5fbafe7e852db065f21e81e8" /></small><strong>{store.runtimeState.narrative?.nodes.find(item => item.key === store.runtimeState.narrative?.endingKey)?.title ?? <SfProjectMessage2 id="/source_693270052e53edc4d966f923" />}</strong><p><SfProjectMessage id="/source_202a22fff06a8878aac59a75" /></p></header>{endingJourney.map((item, index) => <article key={`${index}:${item.choiceKey}`}><i>{index + 1}</i><div><small><SfProjectMessage id="/source_2c1ebf808a23337a9232f629" params={{p0: (item.eventSequence)}} /></small><strong>{item.label}</strong><p><SfProjectMessage id="/source_b96bfe9ab807b0832d1cd339" params={{p0: (item.targetTitle)}} /></p></div></article>)}{!!adventure.conditions.length && <section><small><SfProjectMessage id="/source_34933f1d0c94011386d959a2" /></small>{adventure.conditions.map(condition => <span key={`${condition.conditionKey}:${condition.appliedSequence}`}>{manifest.adventure.conditions.find(item => item.key === condition.conditionKey)?.title ?? condition.conditionKey}</span>)}</section>}{!endingJourney.length && <div className="adventure-empty"><SfProjectMessage id="/source_59d93f28af741cac1e0bb33a" /></div>}</div>}
      {panel === 'accessibility' && <div className="adventure-accessibility"><label><span><SfProjectMessage id="/source_f1773d327e00595d1b01ebb6" /></span><input type="checkbox" checked={immersive} onChange={event => setImmersive(event.target.checked)} /></label><label><span><SfProjectMessage id="/source_7be4c74a440a9e9c235950c4" /></span><select aria-label={sfProjectCopy.text("/source_7be4c74a440a9e9c235950c4")} value={accessibility.fontScale} onChange={event => setAccessibility(current => ({ ...current, fontScale: Number(event.target.value) }))}><option value={0.9}><SfProjectMessage id="/source_b58fafc108f2ca411c313eec" /></option><option value={1}><SfProjectMessage3 id="/source_e2799fad4e1b3555e8fb0d90" /></option><option value={1.15}><SfProjectMessage id="/source_ff3e021384504ffd0fb630f7" /></option><option value={1.3}><SfProjectMessage id="/source_a90304cdfb87934b51f35f68" /></option></select></label><label><span><SfProjectMessage id="/source_e763a14b448d9b48aa834a5d" /></span><select aria-label={sfProjectCopy.text("/source_e763a14b448d9b48aa834a5d")} value={accessibility.lineHeight} onChange={event => setAccessibility(current => ({ ...current, lineHeight: Number(event.target.value) }))}><option value={1.6}><SfProjectMessage id="/source_5d63d587b0b05a752ae482f1" /></option><option value={1.9}><SfProjectMessage3 id="/source_e2799fad4e1b3555e8fb0d90" /></option><option value={2.2}><SfProjectMessage4 id="/source_051a34d53a739b7dc1a2b1dd" /></option></select></label><label><span><SfProjectMessage id="/source_8cf6bfa065df549ab40fbba5" /></span><input type="checkbox" checked={accessibility.highContrast} onChange={event => setAccessibility(current => ({ ...current, highContrast: event.target.checked }))} /></label><label><span><SfProjectMessage id="/source_7a56d47cadcb6a5fcfb16f25" /></span><input type="checkbox" checked={accessibility.reducedMotion} onChange={event => setAccessibility(current => ({ ...current, reducedMotion: event.target.checked }))} /></label><button onClick={() => setAccessibility(DEFAULT_ACCESSIBILITY)}><SfProjectMessage id="/source_ba2e93e73037c71e5522101b" /></button></div>}
      {panel === 'journal' && <div className="adventure-journal">{[...adventure.actionHistory].reverse().map(item => <article key={item.commandId}><i>{item.eventSequence}</i><div><small>{ACTION_KIND[item.kind]} · {item.outcome === 'success' ? <SfProjectMessage2 id="/source_053461ce86d265729d98285c" /> : item.outcome}</small><strong>{manifest.adventure.actions.find(value => value.key === item.actionKey)?.label ?? item.actionKey}</strong><p>{item.narrative}</p></div></article>)}{!adventure.actionHistory.length && <div className="adventure-empty"><SfProjectMessage id="/source_addc76ec8cc56503eaf8faec" /></div>}</div>}
      {panel === 'saves' && <div className="adventure-save-panel"><section><h3><SfProjectMessage id="/source_342aa4219eb2cd527af85bc7" params={{p0: (<Save />)}} /></h3><div><input value={checkpointName} onChange={event => setCheckpointName(event.target.value)} placeholder={sfProjectCopy.text("/source_27ed5e7ad0289b66ec529e42")} /><button disabled={!checkpointName.trim()} onClick={() => void run(async () => { await store.saveCheckpoint(checkpointName); setCheckpointName('') })}><SfProjectMessage3 id="/source_ea7a13a92d8a6e484225ca53" /></button></div></section><section><h3><SfProjectMessage id="/source_1df7758795faf823e32f9e88" params={{p0: (<GitBranch />)}} /></h3>{store.checkpoints.map(item => <button key={item.id} onClick={() => void run(async () => { const id = await store.forkCheckpoint(item.id!); props.onOpenSession?.(id) })}><span><strong>{item.name}</strong><small><SfProjectMessage id="/source_534fe588c85e96e07927129a" params={{p0: (item.throughSequence), p1: (formatTime(item.createdAt))}} /></small></span><b><SfProjectMessage id="/source_094675dbafc290c92271a28b" /></b></button>)}{!store.checkpoints.length && <p><SfProjectMessage id="/source_38e6cffefabffb917a4d9752" /></p>}</section><section><h3><SfProjectMessage id="/source_24f2328c769be74ccedb0e33" params={{p0: (<GitBranch />)}} /></h3><div><input value={branchTitle} onChange={event => setBranchTitle(event.target.value)} placeholder={sfProjectCopy.text("/source_dae39f1c7f225fc0d632a02e")} /><button disabled={!branchTitle.trim()} onClick={() => void run(async () => { const id = await store.forkCurrent(branchTitle); props.onOpenSession?.(id); setBranchTitle(''); setPanel(null) })}><SfProjectMessage id="/source_3b1a92e606d864c7c6a053e8" /></button></div></section></div>}
      {panel === 'saves' && <section className="adventure-runtime-identity">
        <h3><SfProjectMessage id="/source_a10a38be08dc862e102e8d5b" params={{p0: (<KeyRound />)}} /></h3>
        <dl>
          <div><dt><SfProjectMessage3 id="/source_bdef2fb796f2e8cc7663f120" /></dt><dd>{runtimeSourceLabel}</dd></div>
          <div><dt><SfProjectMessage4 id="/source_e74f44f6a1c3964bc433ec60" /></dt><dd><SfProjectMessage id="/source_5dab66fb7f42738014ef11d7" params={{p0: (selected.rulesetVersion)}} /></dd></div>
          <div><dt><SfProjectMessage3 id="/source_f2e2eed4ff60a1f2263ede7a" /></dt><dd title={selected.runtimeSourceHash}>{selected.runtimeSourceHash.slice(0, 12)}…</dd></div>
          <div><dt><SfProjectMessage id="/source_2ba7ef21277c2010ec6decbc" /></dt><dd>{mediaFailures.length ? <SfProjectMessage2 id="/source_45877a6ba775532897f92a33" /> : manifest.presentation?.assets.length ? <SfProjectMessage2 id="/source_2f2b721d1090053a6953583c" /> : <SfProjectMessage2 id="/source_41f014fddf7918664ed4ff6a" />}</dd></div>
        </dl>
        <p><SfProjectMessage id="/source_7621556fe0f6b4eb5d27d5a6" /></p>
      </section>}
    </div></section></div>}
  </div>
}
