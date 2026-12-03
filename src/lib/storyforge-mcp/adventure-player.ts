import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { projectAdventureTranscript, resolveAdventurePlayerIdentity } from '../adventure/player-experience'
import { adventurePlayableManifestV1, assertAdventurePlayerSessionV1, saveAutomaticAdventureCheckpointV1,
  selectAdventurePlayerActionsV1, selectAdventurePlayerChoicesV1 } from '../adventure/player-runtime'
import { adventureEffectiveAbilityValue } from '../adventure/runtime'
import { adventureNarrativeActionCommandId, adventureSkillAllocationValues, allocateAdventureSkillPoint, commitAdventureAction,
  commitAdventureNarrativeChoice, type AdventureCommitAuthorityV1 } from '../adventure/runtime-commands'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { hashProductRuntimeStateV1, parseEventPayload, readProductRuntimeState, readSessionEvents } from '../product/runtime-core'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import type { AdventureProductRuntimePackageV1, ProductRuntimeEvent, ProductRuntimeSession, ProductRuntimeState } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Action = McpToolArguments['storyforge_adventure_player_action']
type History = McpToolArguments['storyforge_adventure_player_history']
type Head = Pick<Action, 'sessionId' | 'baseSequence' | 'baseStateHash'>

export interface AdventurePlayerConsent {
  title: string
  location: string
  baseSequence: number
  target?: string
  kind?: Action['action']['type']
  entryCount?: number
  continuingChoice?: boolean
  detail?: string
  branchCount?: number
}

const changed = () => new McpActionError('conflict', 'Read the current native adventure save and choose an available action at that revision.')

async function projectAdventurePlayer(session: ProductRuntimeSession, manifest: AdventureProductRuntimePackageV1, state: ProductRuntimeState) {
  const { adventure, narrative } = state
  if (!session.id || !adventure || !narrative) throw mcpUnavailable()
  const content = manifest.adventure
  const location = content.locations.find(item => item.key === adventure.currentLocationKey)
  if (!location) throw mcpUnavailable()
  const node = narrative.nodes?.find(item => item.key === narrative.currentNodeKey)
  const actions = selectAdventurePlayerActionsV1(manifest, state)
  const choices = selectAdventurePlayerChoicesV1(state)
  const summary = {
    sessionId: session.id, title: session.title, status: session.status, runtimeSourceHash: session.runtimeSourceHash,
    baseSequence: state.lastSequence, baseStateHash: await hashProductRuntimeStateV1(state),
    player: resolveAdventurePlayerIdentity(manifest), location: { key: location.key, title: location.title, description: location.description },
    scene: node ? { key: node.key, title: node.title } : null,
    visitedLocations: content.locations.filter(item => adventure.visitedLocationKeys.includes(item.key)).map(({ key, title }) => ({ key, title })),
    objects: content.objects.filter(item => item.locationKey === location.key).map(({ key, title, description }) => ({ key, title, description })),
    actions: actions.map(({ action, available, reason }) => ({ key: action.key, label: action.label, kind: action.kind, available, reason,
      choiceKey: action.narrativeChoiceKey ?? null })),
    choices: choices.map(({ choiceKey, text }) => ({ key: choiceKey, text })),
    inventory: adventure.inventory.filter(item => item.ownerKey === adventure.playerKey && item.state !== 'transferred')
      .map(item => ({ ...item, title: content.items.find(definition => definition.key === item.itemKey)?.title ?? item.itemKey })),
    skills: content.abilities.map(ability => ({
      key: ability.key, title: ability.title, value: adventure.abilities[ability.key],
      effectiveValue: adventureEffectiveAbilityValue(content, adventure, ability.key),
      canAllocate: content.version === 2 && 'role' in ability && ability.role === 'skill' &&
        adventure.resources[content.progression.skillPointResourceKey] > (content.resources.find(item => item.key === content.progression.skillPointResourceKey)?.minimum ?? 0) &&
        adventure.abilities[ability.key] < ability.maximum,
    })),
    resources: content.resources.map(({ key, title }) => ({ key, title, value: adventure.resources[key] })),
    conditions: adventure.conditions,
    quests: adventure.quests.map(quest => {
      const definition = content.quests.find(item => item.key === quest.questKey)
      return { ...quest, title: definition?.title ?? quest.questKey, description: definition?.description ?? '',
        objectives: quest.objectives.map(objective => ({ ...objective,
          title: definition?.objectives.find(item => item.key === objective.objectiveKey)?.title ?? objective.objectiveKey })) }
    }),
    completed: Boolean(narrative.completed), ending: narrative.completed && node ? { key: node.key, title: node.title } : null,
  }
  return { summary, actions, choices }
}

export async function readAdventurePlayer(owner: Owner, sessionId: number, throughSequence?: number) {
  if (!evaluateCurrentProductEntryV1('upper.text-adventure').enterable) throw mcpUnavailable()
  const session = await assertAdventurePlayerSessionV1(owner.scope, sessionId).catch(() => { throw mcpUnavailable() })
  const [source, state] = await Promise.all([
    verifyProductRuntimeSessionSourceV1({ scope: owner.scope, session }),
    readProductRuntimeState(sessionId, throughSequence),
  ])
  const manifest = adventurePlayableManifestV1(source.runtimePackage)
  return { session, state, source, manifest, ...await projectAdventurePlayer(session, manifest, state) }
}

export async function getMcpAdventurePlayer(owner: Owner, sessionId: number) {
  return (await readAdventurePlayer(owner, sessionId)).summary
}

export function isSameAdventureHead(summary: Head, input: Head) {
  return summary.baseSequence === input.baseSequence && summary.baseStateHash === input.baseStateHash
}

async function recoverableAdventureChoice(sessionId: number, choiceKey: string, current: Head, expected: Head) {
  const commandId = adventureNarrativeActionCommandId(sessionId, choiceKey)
  const prior = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, commandId]).first()
  return prior?.type === 'adventure.action.committed' && prior.sequence === current.baseSequence &&
    prior.baseSequence === expected.baseSequence && prior.baseStateHash === expected.baseStateHash
}

export async function previewMcpAdventureAction(owner: Owner, input: Action) {
  const latest = await readAdventurePlayer(owner, input.sessionId)
  if (latest.session.status !== 'active') throw changed()
  const { action } = input
  const sameHead = isSameAdventureHead(latest.summary, input)
  const continuingChoice = !sameHead && action.type === 'choose' &&
    await recoverableAdventureChoice(input.sessionId, action.choiceKey, latest.summary, input)
  const native = continuingChoice ? await readAdventurePlayer(owner, input.sessionId, input.baseSequence) : latest
  if (!isSameAdventureHead(native.summary, input)) throw changed()
  const review: AdventurePlayerConsent = { title: native.summary.title, location: native.summary.location.title, baseSequence: input.baseSequence,
    kind: action.type, continuingChoice }
  if (action.type === 'act') {
    const selected = native.actions.find(row => row.action.key === action.actionKey)
    if (!selected?.available || selected.action.narrativeChoiceKey) throw changed()
    review.target = selected.action.label
  } else if (action.type === 'choose') {
    const selected = native.choices.find(row => row.choiceKey === action.choiceKey)
    const bound = native.actions.find(row => row.action.narrativeChoiceKey === action.choiceKey)
    if (!selected || (selected.tags.some(tag => tag.startsWith('adventure-action:')) && !bound?.available)) throw changed()
    review.target = selected.text
  } else {
    const { adventure } = native.manifest
    const skill = native.summary.skills.find(item => item.key === action.abilityKey)
    if (!skill?.canAllocate || adventure.version !== 2 || !native.state.adventure) throw changed()
    adventureSkillAllocationValues(adventure, native.state.adventure, action.abilityKey)
    review.target = skill.title
  }
  return { native, review }
}

export function assertSameAdventureSave(session: ProductRuntimeSession, expected: ProductRuntimeSession) {
  if (session.id !== expected.id || !sameAdventureOwnerAndSource(session, expected) || session.initialStateJson !== expected.initialStateJson) throw changed()
}

export function sameAdventureOwnerAndSource(session: ProductRuntimeSession, expected: ProductRuntimeSession) {
  return session.kind === 'text-adventure' && session.projectId === expected.projectId && session.workId === expected.workId &&
    session.worldId === expected.worldId && session.runtimeSourceHash === expected.runtimeSourceHash &&
    (session.productBuildId ?? null) === (expected.productBuildId ?? null) && (session.productReleaseId ?? null) === (expected.productReleaseId ?? null) &&
    (session.worldGroupId ?? null) === (expected.worldGroupId ?? null)
}

async function nativeAdventureCommandTail(event: ProductRuntimeEvent): Promise<number> {
  if (event.type === 'adventure.action.committed') return event.sequence
  const followups = await db.productRuntimeEvents.where('[sessionId+sequence]').between([event.sessionId, event.sequence + 1],
    [event.sessionId, event.sequence + 2], true, true).toArray()
  const [next, final] = followups
  if (next?.sequence !== event.sequence + 1) throw mcpUnavailable()
  if (event.type === 'adventure.skill-point.allocated' && next.type === 'adventure.narrative.synced') return next.sequence
  if (event.type !== 'narrative.choice.committed' || next.type !== 'narrative.node.entered' || parseEventPayload(next).causeSequence !== event.sequence) throw mcpUnavailable()
  return final?.type === 'narrative.ending.reached' && parseEventPayload(final).enteredSequence === next.sequence ? final.sequence : next.sequence
}

export async function recoverMcpAdventureAction(owner: Owner, sessionId: number, operationId: string) {
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (!event || event.projectId !== owner.scope.projectId ||
    !['adventure.action.committed', 'adventure.skill-point.allocated', 'narrative.choice.committed'].includes(event.type)) return undefined
  const through = await nativeAdventureCommandTail(event)
  const native = await readAdventurePlayer(owner, sessionId, through)
  if (native.summary.baseSequence !== through) throw changed()
  const data = parseEventPayload(event)
  const check = native.state.adventure?.checks.find(item => item.actionKey === data.actionKey &&
    item.eventSequence > (event.baseSequence ?? 0) && item.eventSequence <= event.sequence)
  return { ...native.summary, commandId: operationId, eventSequence: event.sequence, eventType: event.type,
    actionKey: data.actionKey, abilityKey: data.abilityKey, choiceKey: data.choiceKey, outcome: data.outcome, ...(check ? { check } : {}) }
}

export async function applyMcpAdventureAction(owner: Owner, auth: McpAuthorization, input: Action, operationId: string) {
  const { native } = await previewMcpAdventureAction(owner, input)
  const { action, sessionId, baseSequence, baseStateHash } = input
  const common = { sessionId, baseSequence, baseStateHash, commandId: operationId }
  const authority: AdventureCommitAuthorityV1 = { assertCurrent: async (session, transaction) => {
    assertSameAdventureSave(session, native.session)
    await assertWorkspaceCommitAuthority(auth, transaction)
  } }
  if (action.type === 'act') {
    const event = await commitAdventureAction({ ...common, actionKey: action.actionKey }, authority)
    await saveAutomaticAdventureCheckpointV1(sessionId, { throughSequence: event.sequence, commandId: operationId + '.checkpoint',
      assertCurrent: async session => { assertSameAdventureSave(session, native.session); await assertWorkspaceCommitAuthority(auth) } })
  } else if (action.type === 'choose') {
    await commitAdventureNarrativeChoice({ sessionId, commandId: operationId, choiceKey: action.choiceKey }, { ...authority, baseSequence, baseStateHash })
  } else {
    await allocateAdventureSkillPoint({ ...common, abilityKey: action.abilityKey }, authority)
  }
  const actual = await recoverMcpAdventureAction(await readAuthorizedWorkspace(auth), sessionId, operationId)
  if (!actual) throw Error('The native text adventure action receipt could not be verified.')
  return actual
}

export async function readMcpAdventureHistory(owner: Owner, input: History) {
  const current = await readAdventurePlayer(owner, input.sessionId)
  if (!isSameAdventureHead(current.summary, input)) throw changed()
  const throughSequence = input.throughSequence ?? input.baseSequence
  if (throughSequence > input.baseSequence) throw changed()
  const native = throughSequence === input.baseSequence ? current : await readAdventurePlayer(owner, input.sessionId, throughSequence)
  if (native.state.lastSequence !== throughSequence || !native.state.adventure) throw changed()
  const transcript = projectAdventureTranscript(native.manifest, native.state.adventure.actionHistory, await readSessionEvents(native.session, throughSequence))
  const end = input.beforeCommandId ? transcript.findIndex(entry => entry.commandId === input.beforeCommandId) : transcript.length
  if (end < 0) throw mcpUnavailable()
  const entries = transcript.slice(Math.max(0, end - 20), end)
  const nextBeforeCommandId = end > entries.length ? entries[0].commandId : null
  return { entries, throughSequence, nextBeforeCommandId, review: { title: native.summary.title, location: native.summary.location.title,
    baseSequence: throughSequence, entryCount: entries.length } }
}
