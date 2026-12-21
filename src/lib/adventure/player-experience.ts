import type { LangCode } from '../../i18n/catalog'
import { formatProjectCopyText, readPreparedProjectCopy, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type {
  AdventureActionDefinition,
  AdventureActionHistoryEntry,
  AdventureProductRuntimePackageV1,
  ProductRuntimePackageV1,
  ProductRuntimeEvent,
} from '../types'

export interface AdventureActionAvailability {
  action: AdventureActionDefinition
  available: boolean
  reason: string | ProjectCopyFragment
}

export type AdventureSystemCommand = 'help' | 'status' | 'inventory' | 'skills' | 'quests' | 'history' | 'saves'

export type AdventurePlayerCommandResult =
  | ({ kind: 'action' } & AdventureActionAvailability)
  | { kind: 'system'; command: AdventureSystemCommand }
  | { kind: 'unknown'; suggestions: string[] }

export interface AdventureTranscriptEntry {
  commandId: string
  eventSequence: number
  actionKey: string
  actionLabel: string
  outcome: AdventureActionHistoryEntry['outcome']
  narrative: string
  blocks: AdventureNarrativeBlock[]
  changes: string[]
}

export interface AdventureNarrativeBlock {
  kind: 'narration' | 'dialogue' | 'action' | 'system'
  speaker: string | null
  text: string
}

export interface AdventurePlayerIdentityResolution {
  name: string
  description: string
  participantKey: string | null
  inferred: boolean
}

const SYSTEM_COMMANDS: Record<AdventureSystemCommand, string[]> = {
  help: ['帮助', '命令', 'help', '?'],
  status: ['状态', '属性', '人物', 'status'],
  inventory: ['背包', '物品', '行囊', 'inventory', 'items'],
  skills: ['技能', '能力', 'skills', 'abilities'],
  quests: ['任务', '任务日志', 'quests', 'quest'],
  history: ['记录', '历史', '日志', 'history', 'log'],
  saves: ['存档', '保存', '时间线', 'save', 'saves'],
}

const ACTION_VERBS: Record<AdventureActionDefinition['kind'], string[]> = {
  look: ['观察', '查看', '看看', '环顾', 'look'],
  move: ['前往', '返回', '去', '走到', '移动到', '进入', '离开', 'go', 'move'],
  talk: ['询问', '问', '交谈', '对话', '找', 'talk', 'ask'],
  take: ['取得', '拿取', '拿', '拾取', '捡起', 'take', 'get'],
  give: ['交付', '给予', '给', '递给', 'give'],
  use: ['使用', '用', '启动', '装备', 'use'],
  inspect: ['深入调查', '调查', '查阅', '检查', '阅读', 'inspect', 'read'],
  attempt: ['尝试', '冒险', '强行', 'attempt', 'try'],
  rest: ['休整', '休息', '等待', 'rest'],
  'quest-action': ['终止', '放弃', '撤离', '执行', 'quest'],
}

function compact(value: string): string {
  return value.toLowerCase().replace(/[\s，。！？、；：,.!?;:'"“”‘’（）()【】[\]<>《》·\-_]/g, '')
}

function commandTarget(value: string, kind: AdventureActionDefinition['kind']): string {
  let result = compact(value)
  for (const verb of ACTION_VERBS[kind]) result = result.replace(compact(verb), '')
  return result.replace(/^(我想|我要|我去|请|先|再|一下|这个|那个)+/, '')
}

function matchScore(input: string, action: AdventureActionDefinition): number {
  const normalized = compact(input)
  const label = compact(action.label)
  if (normalized === label) return 120
  if (normalized.includes(label)) return 110
  const target = commandTarget(action.label, action.kind)
  const inputTarget = commandTarget(input, action.kind)
  const verbMatched = ACTION_VERBS[action.kind].some(verb => normalized.includes(compact(verb)))
  if (target.length >= 2 && normalized.includes(target)) return verbMatched ? 100 : 82
  if (inputTarget.length >= 2 && target.includes(inputTarget)) return verbMatched ? 94 : 74
  if (normalized.length >= 2 && label.includes(normalized)) return 68
  return 0
}

export function parseAdventurePlayerCommand(
  input: string,
  actions: AdventureActionAvailability[],
  displayedCommands: Partial<Record<AdventureSystemCommand, string>> = {},
): AdventurePlayerCommandResult {
  const normalized = compact(input.trim())
  if (!normalized) return { kind: 'unknown', suggestions: actions.filter(item => item.available).slice(0, 4).map(item => item.action.label) }

  for (const [command, aliases] of Object.entries(SYSTEM_COMMANDS) as Array<[AdventureSystemCommand, string[]]>) {
    if (aliases.some(alias => compact(alias) === normalized)
      || displayedCommands[command] && compact(displayedCommands[command]) === normalized) return { kind: 'system', command }
  }

  if (/^\d+$/.test(normalized)) {
    const available = actions.filter(item => item.available)
    const selected = available[Number(normalized) - 1]
    if (selected) return { kind: 'action', ...selected }
  }

  const ranked = actions.map(item => ({ item, score: matchScore(input, item.action) }))
    .filter(item => item.score >= 68)
    .sort((left, right) => right.score - left.score || Number(right.item.available) - Number(left.item.available))
  const winner = ranked[0]
  if (winner && (ranked.length === 1 || winner.score > ranked[1].score || winner.item.action.key === ranked[1].item.action.key)) {
    return { kind: 'action', ...winner.item }
  }
  return {
    kind: 'unknown',
    suggestions: actions.filter(item => item.available).slice(0, 5).map(item => item.action.label),
  }
}

function payload(event: ProductRuntimeEvent): Record<string, unknown> {
  try {
    const value = JSON.parse(event.payloadJson)
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
  } catch { return {} }
}

function signed(value: unknown): string {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? `+${amount}` : String(value)
}

export function parseAdventureNarrativeBlocks(value: string): AdventureNarrativeBlock[] {
  return value.split(/\n+/).map(line => line.trim()).filter(Boolean).map(line => {
    const marked = line.match(/^【([^】]+)】\s*(.+)$/)
    if (marked) {
      const label = marked[1].trim()
      const text = marked[2].trim()
      if (label === '系统') return { kind: 'system' as const, speaker: null, text }
      if (label === '行动') return { kind: 'action' as const, speaker: null, text }
      return { kind: 'dialogue' as const, speaker: label, text }
    }
    const quoted = line.match(/^([^：:]{1,16})[：:]\s*[“"](.+)[”"]$/)
    if (quoted) return { kind: 'dialogue' as const, speaker: quoted[1].trim(), text: quoted[2].trim() }
    return { kind: 'narration' as const, speaker: null, text: line }
  })
}

function speakerExportId(value: string): number | null {
  const match = value.match(/(?:^|:)character:(\d+)$/)
  return match ? Number(match[1]) : null
}

function profileForSpeaker(manifest: AdventureProductRuntimePackageV1, speakerKey: string) {
  const exportId = speakerExportId(speakerKey)
  return manifest.interaction.profiles.find(profile => (
    profile.characterKey === speakerKey
    || profile.participantKey === speakerKey
    || (exportId != null && (
      profile.participantKey === `character-${exportId}`
      || profile.characterKey.endsWith(`:character:${exportId}`)
    ))
  )) ?? null
}

function entryDialogueSpeakerKey(manifest: AdventureProductRuntimePackageV1): string | null {
  return [...manifest.narrative.beats]
    .filter(beat => beat.nodeKey === manifest.narrative.entryNodeKey && beat.kind === 'dialogue' && beat.speakerKey)
    .sort((left, right) => left.order - right.order)[0]?.speakerKey ?? null
}

function entryMarkedDialogueSpeaker(manifest: AdventureProductRuntimePackageV1): string | null {
  const beats = [...manifest.narrative.beats]
    .filter(beat => beat.nodeKey === manifest.narrative.entryNodeKey)
    .sort((left, right) => left.order - right.order)
  for (const beat of beats) {
    const dialogue = parseAdventureNarrativeBlocks(beat.text).find(block => block.kind === 'dialogue')
    if (dialogue?.speaker) return dialogue.speaker
  }
  return null
}

/** Resolve the player role solely from the self-contained product package. */
export function resolveAdventurePlayerIdentity(
  manifest: AdventureProductRuntimePackageV1,
): AdventurePlayerIdentityResolution | null {
  const explicit = manifest.adventure.playerIdentity
  if (explicit) {
    const profile = manifest.interaction.profiles.find(item => item.name === explicit.name) ?? null
    return {
      name: explicit.name,
      description: explicit.description,
      participantKey: profile?.participantKey ?? null,
      inferred: false,
    }
  }
  const speakerKey = entryDialogueSpeakerKey(manifest)
  const markedSpeaker = speakerKey ? null : entryMarkedDialogueSpeaker(manifest)
  const profile = speakerKey
    ? profileForSpeaker(manifest, speakerKey)
    : manifest.interaction.profiles.find(item => item.name === markedSpeaker) ?? null
  return profile ? {
    name: profile.name,
    description: profile.roleLabel,
    participantKey: profile.participantKey,
    inferred: true,
  } : null
}

/** Keep internal compatibility profiles out of every player-visible action path. */
export function isAdventureActionPlayerVisible(
  manifest: Pick<ProductRuntimePackageV1, 'adventure' | 'interaction'>,
  action: AdventureActionDefinition,
): boolean {
  if (!action.interaction) return true
  const adventure = manifest.adventure
  const interaction = manifest.interaction
  if (!adventure || !interaction) return false
  const profile = interaction.profiles.find(item => (
    item.participantKey === action.interaction?.participantKey
  ))
  if (!profile || profile.characterKey.startsWith('generated:') || /^产品角色\s*\d+$/u.test(profile.name.trim())) {
    return false
  }
  const playerParticipantKey = adventure.playerIdentity
    ? interaction.profiles.find(item => item.name === adventure.playerIdentity?.name)?.participantKey
    : null
  return profile.participantKey !== playerParticipantKey
}

function narrativeBlockForBeat(
  manifest: AdventureProductRuntimePackageV1,
  beat: AdventureProductRuntimePackageV1['narrative']['beats'][number], locale?: LangCode,
): AdventureNarrativeBlock {
  const embedded = parseAdventureNarrativeBlocks(beat.text)
  if (embedded.length === 1 && embedded[0].kind !== 'narration') return embedded[0]
  if (beat.kind !== 'dialogue') return { kind: beat.kind, speaker: null, text: beat.text }
  const player = resolveAdventurePlayerIdentity(manifest)
  const entrySpeakerKey = entryDialogueSpeakerKey(manifest)
  const profile = beat.speakerKey ? profileForSpeaker(manifest, beat.speakerKey) : null
  const speaker = profile?.name
    ?? (beat.speakerKey === 'character.player' && manifest.adventure.playerIdentity ? formatProjectCopyText(locale, '/source_b759182aa16e08708bd19acb', '你') : null)
    ?? (beat.speakerKey === entrySpeakerKey ? player?.name : null)
    ?? formatProjectCopyText(locale, '/source_6f91bb13f450f9ef99dbdc02', '人物')
  return { kind: 'dialogue', speaker, text: beat.text }
}

function actionStoryNodeKey(
  manifest: AdventureProductRuntimePackageV1,
  action: AdventureProductRuntimePackageV1['adventure']['actions'][number],
): string | null {
  if (action.narrativeChoiceKey) {
    const choice = manifest.narrative.choices.find(item => item.choiceKey === action.narrativeChoiceKey)
    if (choice) return choice.targetNodeKey
  }
  // Props, locations and speakers may recur across acts. Only the frozen
  // narrative-node requirement identifies the scene in which this action ran.
  // Legacy actions without that binding keep their own authored result text.
  const nodeKeys = [...new Set(action.requirements
    .filter(requirement => requirement.narrativePath === '__storyforge.currentNarrativeNodeKey')
    .map(requirement => requirement.narrativeEquals))]
  return nodeKeys.length === 1 && typeof nodeKeys[0] === 'string'
    && manifest.narrative.nodes.some(node => node.key === nodeKeys[0]) ? nodeKeys[0] : null
}

function projectActionNarrativeBlocks(
  manifest: AdventureProductRuntimePackageV1,
  action: AdventureActionHistoryEntry, locale?: LangCode,
): AdventureNarrativeBlock[] {
  const base = parseAdventureNarrativeBlocks(action.narrative)
  if (action.outcome !== 'success' && action.outcome !== 'costly-success') return base
  if (base.some(block => block.kind === 'dialogue') || action.narrative.length >= 260) return base
  const definition = manifest.adventure.actions.find(item => item.key === action.actionKey)
  if (!definition) return base
  // Ordinary settlements should not replay scene-entry prose after using or
  // handing over an item. Only reading/conversation or travel through a choice
  // can request scene prose in addition to their short result.
  if (!definition.narrativeChoiceKey && definition.kind !== 'look' && definition.kind !== 'talk') return base
  const nodeKey = actionStoryNodeKey(manifest, definition)
  if (!nodeKey) return base
  const beats = manifest.narrative.beats
    .filter(beat => beat.nodeKey === nodeKey)
    .sort((left, right) => left.order - right.order)
  if (!beats.length) return base
  const focus = definition.interaction
    ? beats.findIndex(beat => beat.kind === 'dialogue' && beat.speakerKey
      && profileForSpeaker(manifest, beat.speakerKey)?.participantKey === definition.interaction?.participantKey)
    : 0
  const start = focus > 1 ? focus - 1 : 0
  const story = beats.slice(start, start + 8).map(beat => narrativeBlockForBeat(manifest, beat, locale))
  return [...base, ...story.filter(block => !base.some(item => item.kind === block.kind && item.text === block.text))]
}

function statChange(title: string, delta: unknown, after: unknown, locale?: LangCode): string {
  const total = locale && locale !== 'zh-CN' ? ` (${after})` : `（${after}）`
  return `${title} ${signed(delta)}${total}`
}

function eventChange(event: ProductRuntimeEvent, manifest: AdventureProductRuntimePackageV1, locale?: LangCode): string | null {
  const body = payload(event)
  const adventure = manifest.adventure
  if (event.type === 'adventure.location.entered') {
    const location = adventure.locations.find(item => item.key === body.locationKey)
    const title = location?.title ?? String(body.locationKey ?? '')
    return formatProjectCopyText(locale, '/source_a9fec01b7da0d6c9062518d0', `抵达：${title}`, { p0: title })
  }
  if (event.type === 'adventure.item.gained') {
    const item = adventure.items.find(value => value.key === body.itemKey)
    const title = item?.title ?? String(body.itemKey ?? '')
    return formatProjectCopyText(locale, '/source_8b6f93315a5682561561fda4', `获得：${title} ×${body.quantity}`, { p0: title, p1: String(body.quantity) })
  }
  if (event.type === 'adventure.item.used') {
    const item = adventure.items.find(value => value.key === body.itemKey)
    const title = item?.title ?? String(body.itemKey ?? '')
    return formatProjectCopyText(locale, '/source_05b5cb93c0f35fbf33859813', `消耗：${title} ×${body.quantity}`, { p0: title, p1: String(body.quantity) })
  }
  if (event.type === 'adventure.item.transferred') {
    const item = adventure.items.find(value => value.key === body.itemKey)
    const title = item?.title ?? String(body.itemKey ?? '')
    return formatProjectCopyText(locale, '/source_6d2ea6cd13c845950511dc4a', `交付：${title} ×${body.quantity}`, { p0: title, p1: String(body.quantity) })
  }
  if (event.type === 'adventure.item.state-changed') {
    const item = adventure.items.find(value => value.key === body.itemKey)
    const title = item?.title ?? String(body.itemKey ?? '')
    const equipped = body.state === 'equipped'
    if (equipped && locale !== undefined) return readPreparedProjectCopy(locale).text('/source_f6654b692bdd70c61caaa3d4', { p0: title })
    return equipped
      ? formatProjectCopyText(locale, '/source_415243b2f8d2a0c0cbea7f1b', `装备：${title}`, { p0: title })
      : formatProjectCopyText(locale, '/source_dcab81575d770ddfd2cccc77', `收起：${title}`, { p0: title })
  }
  if (event.type === 'adventure.resource.changed') {
    const definition = adventure.resources.find(item => item.key === body.resourceKey)
    return statChange(definition?.title ?? String(body.resourceKey ?? ''), body.delta, body.after, locale)
  }
  if (event.type === 'adventure.ability.changed') {
    const definition = adventure.abilities.find(item => item.key === body.abilityKey)
    return statChange(definition?.title ?? String(body.abilityKey ?? ''), Number(body.after) - Number(body.before), body.after, locale)
  }
  if (event.type === 'adventure.condition.applied' || event.type === 'adventure.condition.removed') {
    const definition = adventure.conditions.find(item => item.key === body.conditionKey)
    const title = definition?.title ?? String(body.conditionKey ?? '')
    const applied = event.type === 'adventure.condition.applied'
    return applied
      ? formatProjectCopyText(locale, '/source_748be870000a11442e3a4867', `获得状态：${title}`, { p0: title })
      : formatProjectCopyText(locale, '/source_022b9d6e97a39be55daab24e', `解除状态：${title}`, { p0: title })
  }
  if (event.type === 'adventure.quest.accepted' || event.type === 'adventure.quest.completed' || event.type === 'adventure.quest.failed') {
    const quest = adventure.quests.find(item => item.key === body.questKey)
    const title = quest?.title ?? String(body.questKey ?? '')
    if (event.type === 'adventure.quest.accepted') return formatProjectCopyText(locale, '/source_a33193cd055b0be8ab21adba', `接受任务：${title}`, { p0: title })
    if (event.type === 'adventure.quest.completed') return formatProjectCopyText(locale, '/source_19e5d7c8d7185d4e0aed00f1', `完成任务：${title}`, { p0: title })
    return formatProjectCopyText(locale, '/source_6d4a3259908c20778098145b', `任务失败：${title}`, { p0: title })
  }
  if (event.type === 'adventure.quest.objective-updated') {
    const quest = adventure.quests.find(item => item.key === body.questKey)
    const objective = quest?.objectives.find(item => item.key === body.objectiveKey)
    const title = objective?.title ?? String(body.objectiveKey ?? '')
    return formatProjectCopyText(locale, '/source_b3818baaba369b270794d12f', `目标完成：${title}`, { p0: title })
  }
  if (event.type === 'adventure.check.resolved') {
    const evidence = body.evidence && typeof body.evidence === 'object' ? body.evidence as Record<string, unknown> : {}
    const ability = adventure.abilities.find(item => item.key === evidence.abilityKey)
    const outcome = evidence.outcome === 'success' ? formatProjectCopyText(locale, '/source_053461ce86d265729d98285c', '成功')
      : evidence.outcome === 'costly-success' ? formatProjectCopyText(locale, '/source_2acc04372a98032fe06ce20c', '付出代价后成功')
      : evidence.outcome === 'failure' ? formatProjectCopyText(locale, '/source_f6d42bb982b81577676a7092', '失败')
      : formatProjectCopyText(locale, '/source_4e3b6c263abafafd50f5b04d', '条件不足')
    const title = ability?.title ?? formatProjectCopyText(locale, '/source_253fb75906c692ba3b0a4ab7', '行动')
    return formatProjectCopyText(locale, '/source_033842ce981a6ea65ea49649',
      `${title}判定：${evidence.total}/${evidence.difficulty} · ${outcome}`,
      { p0: title, p1: String(evidence.total), p2: String(evidence.difficulty), p3: outcome })
  }
  if (event.type === 'interaction.relationship.changed') {
    const profile = manifest.interaction.profiles.find(item => item.participantKey === body.fromParticipantKey)
      ?? manifest.interaction.profiles.find(item => item.participantKey === body.toParticipantKey)
    const dimension = profile?.relationshipDimensions.find(item => item.key === body.dimensionKey)
    const person = profile?.name ?? formatProjectCopyText(locale, '/source_6f91bb13f450f9ef99dbdc02', '人物')
    const label = dimension?.label ?? formatProjectCopyText(locale, '/source_e8cc6eb3765cc76f01d35eb9', '关系')
    return `${person}${locale && locale !== 'zh-CN' ? ' · ' : ''}${label} ${signed(body.delta)}`
  }
  return null
}

export function projectAdventureTranscript(
  manifest: AdventureProductRuntimePackageV1,
  history: AdventureActionHistoryEntry[],
  events: ProductRuntimeEvent[],
  locale?: LangCode,
): AdventureTranscriptEntry[] {
  // A fork inherits parent history, but its own event ledger starts at 1.
  // Anchor effects to local committed commands before joining that history;
  // sequence alone can both hide child costs and attach them to a parent row.
  const settlements = new Map<string, { sequence: number; actionKey: unknown; changes: string[] }>()
  let pendingChanges: string[] = []
  for (const event of [...events].sort((left, right) => left.sequence - right.sequence)) {
    const change = eventChange(event, manifest, locale)
    if (change != null) pendingChanges.push(change)
    if (event.type !== 'adventure.action.committed') continue
    const body = payload(event)
    const commandId = typeof body.commandId === 'string' ? body.commandId : event.commandId
    if (commandId) settlements.set(commandId, {
      sequence: event.sequence, actionKey: body.actionKey, changes: pendingChanges,
    })
    pendingChanges = []
  }
  return history.map(action => {
    const settlement = settlements.get(action.commandId)
    const changes = settlement?.sequence === action.eventSequence && settlement.actionKey === action.actionKey
      ? settlement.changes : []
    return {
      commandId: action.commandId,
      eventSequence: action.eventSequence,
      actionKey: action.actionKey,
      actionLabel: manifest.adventure.actions.find(item => item.key === action.actionKey)?.label ?? action.actionKey,
      outcome: action.outcome,
      narrative: action.narrative,
      blocks: projectActionNarrativeBlocks(manifest, action, locale),
      changes,
    }
  })
}
