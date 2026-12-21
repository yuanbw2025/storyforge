import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import {
  applyChatMemoryManagementPlanV1, chatMemoryPlayerViewV1, readChatMemoryManagementPlanV1,
  type ChatMemoryPlayerViewV1,
} from '../character-interaction/memory-management'
import { chatVisibleCommitmentsV1 } from '../character-interaction/narrative-commitments'
import { chatPlayerRelationshipHistoryV1 } from '../character-interaction/relationship-player-history'
import { readChatRuntimeStateAtSequenceV1 } from '../character-interaction/runtime-replay'
import { db } from '../db/schema'
import type { CharacterInteractionRuntimeState, InteractionRuntimeMessage } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertSameChatSave, checkMcpChatSaveHead, readMcpChatPlayer, type ChatPlayerReview } from './chat-player'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_chat_player_records_list']
type Read = McpToolArguments['storyforge_chat_player_records_read']
type Change = McpToolArguments['storyforge_chat_player_memory_change']
const memoryControlEvent = 'interaction.narrative.memory-control.changed'
const memoryCorrectionEvent = 'interaction.narrative.memory.corrected'

export type ChatRecordReview = {
  kind: List['kind']
  identity: string
  participant?: string
  label: string
  count?: number
  change?: Change['action']['kind']
  text?: string | null
  evidence?: string
  reason?: string
  sources?: ChatMemoryPlayerViewV1['sources']
}

function pageRows<T>(rows: T[], offset = 0, size = 30) {
  const entries = rows.slice(offset, offset + size)
  return { entries, total: rows.length, nextOffset: offset + entries.length < rows.length ? offset + entries.length : null }
}

const memoryMetadata = ({ memoryId, participantKey, participantName, kind, status, authoredByPlayer, reviewed, playerPinned, replacedBy, sources, content }: ChatMemoryPlayerViewV1) => ({
  memoryId, participantKey, participantName, kind, status, authoredByPlayer, reviewed, playerPinned, replacedBy,
  visibleBody: content !== null, sourceCount: sources.length,
})

const relationshipMetadata = ({ relationship, actorName, history }: ReturnType<typeof chatPlayerRelationshipHistoryV1>[number]) => ({
  participantKey: relationship.fromParticipantKey, participantName: actorName, dimensionKey: relationship.dimensionKey,
  label: relationship.label, value: relationship.value, minimum: relationship.minimum, maximum: relationship.maximum, historyCount: history.length,
})

function commitmentMetadata(state: CharacterInteractionRuntimeState, commitment: ReturnType<typeof chatVisibleCommitmentsV1>[number]) {
  return { commitmentKey: commitment.commitmentKey, participantKey: commitment.actorKey,
    participantName: state.profiles.find(profile => profile.participantKey === commitment.actorKey)?.name,
    status: commitment.resolution?.kind ?? 'open', declaredSequence: commitment.declared.sequence }
}

export async function listMcpChatRecords(owner: Owner, input: List) {
  const { interaction } = await checkMcpChatSaveHead(owner, input)
  if (input.kind === 'memory') {
    const visible = interaction.memories.flatMap(item => {
      const projected = chatMemoryPlayerViewV1(interaction, item)
      return projected ? [memoryMetadata(projected)] : []
    })
    return pageRows(visible, input.offset)
  }
  if (input.kind === 'relationship') return pageRows(chatPlayerRelationshipHistoryV1(interaction).map(relationshipMetadata), input.offset)
  return pageRows(chatVisibleCommitmentsV1(interaction, interaction.playerKey).map(item => commitmentMetadata(interaction, item)), input.offset)
}

async function readMemoryPlan(owner: Owner, input: Pick<Change, 'sessionId' | 'baseSequence' | 'baseStateHash'>, memoryId: string) {
  const { view, session, interaction } = await checkMcpChatSaveHead(owner, input)
  const target = interaction.memories.find(memory => memory.memoryId === memoryId)
  if (!target || !chatMemoryPlayerViewV1(interaction, target)) throw mcpUnavailable()
  const plan = await readChatMemoryManagementPlanV1(owner.scope, input.sessionId, memoryId)
  if (plan.baseSequence !== input.baseSequence || plan.stateHash !== input.baseStateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_dc2c3f4a54134bf88238acdc', 'The chat save advanced while reading the memory.'))
  }
  return { view, session, plan }
}

function sourceMessage(message: InteractionRuntimeMessage) {
  return { messageId: message.messageId, sequence: message.eventSequence, text: message.text }
}

export async function readMcpChatRecord(owner: Owner, input: Read) {
  const { record } = input
  if (record.kind === 'memory') {
    const { view, plan } = await readMemoryPlan(owner, input, record.memoryId)
    const original = record.sources !== 'candidates'
    const page = pageRows(original ? plan.memory.sources : plan.availableSources, record.offset, 20)
    const review: ChatPlayerReview = { action: 'record-read', baseSequence: view.baseSequence, scene: view.scene?.title,
      record: { kind: record.kind, identity: plan.memory.memoryId, label: plan.memory.kind, participant: plan.memory.participantName,
        text: plan.memory.content, count: page.entries.length } }
    return { view, review, projection: { ...memoryMetadata(plan.memory), content: plan.memory.content, excerpt: plan.memory.excerpt,
      sourceKind: original ? 'original' : 'candidates', ...page } }
  }
  const { interaction, view } = await checkMcpChatSaveHead(owner, input)
  if (record.kind === 'relationship') {
    const item = chatPlayerRelationshipHistoryV1(interaction).find(row => row.relationship.fromParticipantKey === record.participantKey &&
      row.relationship.dimensionKey === record.dimensionKey)
    if (!item) throw mcpUnavailable()
    const history = item.history.slice().reverse().map(({ source, expression, change }) => ({
      source: sourceMessage(source), expression: sourceMessage(expression),
      sequence: change.eventSequence, reason: change.reason, before: change.before, after: change.after,
    }))
    const page = pageRows(history, record.offset, 20)
    const review: ChatPlayerReview = { action: 'record-read', baseSequence: view.baseSequence, scene: view.scene?.title,
      record: { kind: record.kind, identity: record.dimensionKey, label: item.relationship.label, participant: item.actorName, count: page.entries.length } }
    return { view, review, projection: { ...relationshipMetadata(item), ...page } }
  }
  const commitment = chatVisibleCommitmentsV1(interaction, interaction.playerKey).find(item => item.commitmentKey === record.commitmentKey)
  if (!commitment) throw mcpUnavailable()
  const metadata = commitmentMetadata(interaction, commitment)
  const source = (reference: typeof commitment.declared) => {
    const message = interaction.messages.find(item => item.messageId === reference.messageId)
    if (!message) throw mcpUnavailable()
    return { ...sourceMessage(message), excerpt: reference.excerpt }
  }
  const review: ChatPlayerReview = { action: 'record-read', baseSequence: view.baseSequence, scene: view.scene?.title,
    record: { kind: record.kind, identity: commitment.commitmentKey, label: metadata.status, participant: metadata.participantName, text: commitment.terms } }
  return { view, review, projection: { ...metadata, terms: commitment.terms, declared: source(commitment.declared),
    requested: commitment.requested && source(commitment.requested), resolution: commitment.resolution && source(commitment.resolution) } }
}

export async function prepareMcpChatMemoryChange(owner: Owner, input: Change) {
  const { view, session, plan } = await readMemoryPlan(owner, input, input.memoryId)
  const { action } = input, { memory } = plan
  if (view.status !== 'active') throw new McpActionError('conflict', new ProjectCopyText('/source_e2bdc7e5ea8ab70f5d7d8be8', 'This chat save is no longer active.'))
  const active = memory.status === 'accepted' || memory.status === 'disabled'
  const validSource = memory.sources.every(source => !source.replaced)
  const allowed = {
    accept: memory.status === 'proposed' && memory.reviewed, reject: memory.status === 'proposed',
    correct: memory.status === 'proposed' || active, disable: memory.status === 'accepted',
    enable: memory.status === 'disabled' && validSource, revoke: active,
    pin: !!view.narrative && active && !memory.playerPinned && memory.content !== null && validSource,
    unpin: !!view.narrative && active && memory.playerPinned,
  }
  if (!allowed[action.kind]) throw new McpActionError('conflict', new ProjectCopyText('/source_d4fe2e1321bddd46847db4cf', 'The current memory state does not support this action.'))
  const sources = action.kind === 'correct' ? action.sourceEventSequences.map(sequence => plan.availableSources.find(item => item.sequence === sequence)) : []
  if (action.kind === 'correct' && (sources.some(item => !item) ||
    !sources.some(item => item?.text.includes(action.evidenceExcerpt)))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_73109df7b13da611cb96a9f3', 'Quote an exact excerpt from a selected, jointly visible message in the original chat.'))
  }
  const review: ChatPlayerReview = { action: 'memory-change', baseSequence: view.baseSequence, scene: view.scene?.title,
    record: { kind: 'memory', identity: memory.memoryId, label: memory.kind, participant: memory.participantName, change: action.kind, text: memory.content,
      ...(action.kind === 'correct' && { text: action.content, evidence: action.evidenceExcerpt, reason: action.reason,
        sources: sources.filter(item => item !== undefined) }) } }
  return { view, session, plan, review }
}

export async function recoverMcpChatMemoryChange(owner: Owner, sessionId: number, operationId: string) {
  await readMcpChatPlayer(owner, sessionId)
  const event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, operationId]).first()
  if (event?.projectId !== owner.scope.projectId || !event.targetKey) return undefined
  if (event.type !== memoryControlEvent && event.type !== memoryCorrectionEvent &&
    event.type !== 'interaction.memory.accepted' && event.type !== 'interaction.memory.rejected') return undefined
  const { interaction, lastSequence } = await readChatRuntimeStateAtSequenceV1(sessionId, event.sequence)
  if (!interaction || lastSequence !== event.sequence) return undefined
  const original = interaction.memories.find(item => item.memoryId === event.targetKey && item.decisionSequence === event.sequence)
  const view = original && chatMemoryPlayerViewV1(interaction, original)
  if (!view) return undefined
  const replacement = view.replacedBy && interaction.memories.find(item => item.memoryId === view.replacedBy && item.proposalSequence === event.sequence)
  const replacementView = replacement ? chatMemoryPlayerViewV1(interaction, replacement) : null
  if (event.type === memoryCorrectionEvent && (!replacementView || replacementView.memoryId !== `memory:player:${operationId}`)) return undefined
  return { sessionId, eventSequence: event.sequence, original: memoryMetadata(view),
    ...(replacementView && { replacement: memoryMetadata(replacementView) }) }
}

export async function changeMcpChatMemory(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const { session, plan } = await prepareMcpChatMemoryChange(owner, input)
  const event = await applyChatMemoryManagementPlanV1(owner.scope, plan, input.action, { commandId: operationId,
    assertCommitAuthority: async current => {
      await assertWorkspaceCommitAuthority(auth)
      assertSameChatSave(current, session)
    } })
  const result = await recoverMcpChatMemoryChange(await readAuthorizedWorkspace(auth), input.sessionId, operationId)
  if (result?.eventSequence !== event.sequence) throw new ProjectCopyError('/source_b36ea66922a5cfb50e0c59b3', 'The original chat memory change could not be verified.')
  return result
}
