import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments, ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { candidateDraftItemKeysV1 } from '../agent/candidate-draft-coordinator'
import { agentRunScopeTransactionTablesV1, readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1,
  type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { readWorkAuthorDraftEventsV1, writeWorkAuthorDraftEventV1, type WorkAuthorDraftChannelV1 } from '../authoring/work-author-drafts'
import { comicAuthorDraftChannelV1, comicCandidateDraftKeyV1, comicCandidateKeysAfterEditV1, encodeComicCandidateDraftV1,
  readComicCandidateDraftV1 } from '../comic/authoring'
import { db } from '../db/schema'
import { motionAuthorDraftChannelV1, motionCandidateDraftKeyV1 } from '../motion-drama/author-drafts'
import { encodeScreenplayCandidateDraftV1, readScreenplayCandidateDraftV1, screenplayAuthorDraftChannelV1,
  screenplayCandidateDraftKeyV1 } from '../screenplay/author-drafts'
import { shortNovelAuthorDraftChannelV1, shortNovelCandidateDraftKeyV1 } from '../short-novel/author-drafts'
import { parseAgentEventPayload, type AgentEvent } from '../types/agent-session'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, type McpAuthorization } from './authorization'

export type CandidateDraftSaveTool = Extract<keyof McpToolArguments, `${string}_candidate_draft_save`>
export type CandidateDraftSaveCommand = Extract<ParsedMcpTool, { name: CandidateDraftSaveTool }>
type Owner = WorkspaceOwnershipResolution

export interface McpCandidateDraftReceipt {
  purpose: string
  runId: number
  candidateHash: string
  draftHash: string
  stage: string
}

interface CandidateDraftTarget {
  channel: WorkAuthorDraftChannelV1
  snapshot: AgentRunSnapshotV1
  stage: string
  encode(saved: string | null): { content: string; selectedKeys?: readonly string[] }
}

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function selectedKeys(text: string, explicit: string[] | undefined, fallback: readonly string[]) {
  if (explicit === undefined) return fallback
  if (!explicit.length) return explicit
  let available: Set<string>
  try { available = new Set(candidateDraftItemKeysV1(JSON.parse(text))) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_c47ce34278792757466aed9e', 'Complete the item JSON before supplying explicit selections.')) }
  if (new Set(explicit).size !== explicit.length || explicit.some(key => !available.has(key))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_a4f8ef395e2e4a1bb6bc4d96', 'Select distinct items from the proposed draft.'))
  }
  return explicit
}

async function nativeCandidateDraft(owner: Owner, command: CandidateDraftSaveCommand): Promise<CandidateDraftTarget> {
  switch (command.name) {
    case 'storyforge_short_novel_candidate_draft_save': {
      const { checkMcpShortNovelCandidate } = await import('./short-novel')
      const { candidate, snapshot } = await checkMcpShortNovelCandidate(owner, command.args)
      return { snapshot, stage: candidate.artifactKind, channel: shortNovelAuthorDraftChannelV1(shortNovelCandidateDraftKeyV1(candidate)),
        encode: () => ({ content: command.args.text }) }
    }
    case 'storyforge_screenplay_candidate_draft_save': {
      const { requireMcpScreenplayCandidate } = await import('./screenplay')
      const { candidate, snapshot, intent } = await requireMcpScreenplayCandidate(owner, command.args)
      if (intent) throw conflict(new ProjectCopyText('/source_51618ccecebec1493333ac21', 'The screenplay already has a frozen author decision.'))
      return { snapshot, stage: candidate.stage, channel: screenplayAuthorDraftChannelV1(screenplayCandidateDraftKeyV1(candidate)),
        encode(saved) {
          const editor = readScreenplayCandidateDraftV1(saved, candidate.payload)
          const keys = selectedKeys(command.args.text, command.args.selectedKeys, editor.keys)
          return { content: encodeScreenplayCandidateDraftV1(command.args.text, keys), selectedKeys: keys }
        } }
    }
    case 'storyforge_comic_candidate_draft_save': {
      const { requireMcpComicCandidate } = await import('./comic')
      const { candidate, snapshot, task } = await requireMcpComicCandidate(owner, command.args)
      if (task.resuming || task.candidateState !== 'available' || !task.controlVerified) {
        throw conflict(new ProjectCopyText('/source_a57eb5853d59798cc8eefba8', 'The comic candidate has advanced or needs recovery.'))
      }
      return { snapshot, stage: candidate.stage, channel: comicAuthorDraftChannelV1(comicCandidateDraftKeyV1(command.args.runId)),
        encode(saved) {
          const editor = readComicCandidateDraftV1(saved, candidate.payload)
          const afterEdit = comicCandidateKeysAfterEditV1(editor.text, command.args.text, new Set(editor.keys))
          const keys = selectedKeys(command.args.text, command.args.selectedKeys, [...afterEdit])
          return { content: encodeComicCandidateDraftV1(command.args.text, keys, editor.visualConfirmed), selectedKeys: keys }
        } }
    }
    case 'storyforge_motion_candidate_draft_save': {
      const { requireMcpMotionCandidate } = await import('./motion')
      const { candidate, snapshot, task } = await requireMcpMotionCandidate(owner, command.args)
      if (task.resuming || task.candidateState !== 'available' || !task.controlVerified) {
        throw conflict(new ProjectCopyText('/source_749474de62617534e98be57e', 'The motion-drama candidate has advanced or needs recovery.'))
      }
      return { snapshot, stage: candidate.stage, channel: motionAuthorDraftChannelV1(motionCandidateDraftKeyV1(command.args.runId)),
        encode: () => ({ content: command.args.text }) }
    }
  }
}

function savedDraft(events: readonly AgentEvent[]) {
  const text = events[events.length - 1]?.content ?? null
  return { text, hash: text === null ? null : hashCanonicalValueInTransactionV1(text) }
}

export async function prepareMcpCandidateDraftSave(owner: Owner, command: CandidateDraftSaveCommand) {
  await flushPendingEditsV1()
  const { args } = command
  const target = await nativeCandidateDraft(owner, command)
  if (target.snapshot.projection.state !== 'awaiting_confirmation') throw conflict(new ProjectCopyText('/source_9d35fec37dcb1884a3a7679f', 'The candidate is no longer open for draft edits.'))
  const saved = savedDraft(await readWorkAuthorDraftEventsV1(owner.scope, target.channel.purpose))
  if (saved.hash !== args.expectedDraftHash) throw conflict(new ProjectCopyText('/source_7fc082258f66e02f2e6414b2', 'Read the current saved working draft before changing it.'))
  const encoded = target.encode(saved.text)
  const native: McpCandidateDraftReceipt = { runId: args.runId, candidateHash: args.candidateHash,
    purpose: target.channel.purpose, stage: target.stage, draftHash: hashCanonicalValueInTransactionV1(encoded.content) }
  const { generation, lastSequence } = target.snapshot.projection
  const reviewHash = hashCanonicalValueInTransactionV1({ native, draftHashBefore: saved.hash, generation, lastSequence })
  return { channel: target.channel, native, generation, lastSequence, content: encoded.content, reviewHash,
    review: { stage: target.stage, runId: args.runId, candidateHash: args.candidateHash, previousHash: saved.hash,
      draftHash: native.draftHash, text: args.text, selectedKeys: encoded.selectedKeys } }
}

export type McpCandidateDraftSaveReview = Awaited<ReturnType<typeof prepareMcpCandidateDraftSave>>['review']

function draftOrigin(owner: Owner, id: string, native: McpCandidateDraftReceipt) {
  return hashCanonicalValueInTransactionV1({ operation: id, workspace: owner.project.workspaceUid, workId: owner.scope.workId, native })
}

function draftSaveReadback(event: AgentEvent, native: McpCandidateDraftReceipt) {
  const { runId, stage, candidateHash, draftHash } = native
  return { runId, stage, candidateHash, draftHash, draftEventId: event.id!, draftSequence: event.sequence }
}

export async function recoverMcpCandidateDraftSave(owner: Owner, id: string, native: McpCandidateDraftReceipt) {
  const origin = draftOrigin(owner, id, native)
  const events = await readWorkAuthorDraftEventsV1(owner.scope, native.purpose)
  const matching = events.filter(event => event.id != null && event.kind === 'message' && event.role === 'user'
    && parseAgentEventPayload<{ authorDraftOrigin?: string } | null>(event, null)?.authorDraftOrigin === origin)
  const event = matching[0]
  return matching.length === 1 && hashCanonicalValueInTransactionV1(event.content) === native.draftHash
    ? draftSaveReadback(event, native) : undefined
}

export async function saveMcpCandidateDraft(owner: Owner, auth: McpAuthorization, command: CandidateDraftSaveCommand, id: string, reviewHash: string) {
  const reviewed = await prepareMcpCandidateDraftSave(owner, command)
  const changed = () => conflict(new ProjectCopyText('/source_1ce31d8b8e4d488885bcf83e', 'The candidate or author draft changed during approval.'))
  if (reviewed.reviewHash !== reviewHash) throw changed()
  const { native } = reviewed
  return withAgentRunMutationLockV1(native.runId, () => db.transaction('rw',
    agentRunScopeTransactionTablesV1(native.runId, db.agentRuns, db.agentRunEvents, db.agentConversations, db.agentEvents), async transaction => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      const { projection } = await readVerifiedAgentRunInTransactionV1(owner.scope, native.runId)
      if (projection.state !== 'awaiting_confirmation' || projection.generation !== reviewed.generation
        || projection.lastSequence !== reviewed.lastSequence || !Object.values(projection.steps).some(step => step.candidateHash === native.candidateHash)) throw changed()
      const current = savedDraft(await readWorkAuthorDraftEventsV1(owner.scope, native.purpose, transaction))
      if (current.hash !== command.args.expectedDraftHash) throw changed()
      const event = await writeWorkAuthorDraftEventV1(owner.scope, reviewed.channel, reviewed.content, transaction, draftOrigin(owner, id, native))
      const stored = event.id == null ? undefined : await db.agentEvents.get(event.id)
      if (!stored || hashCanonicalValueInTransactionV1(stored.content) !== native.draftHash) {
        throw new ProjectCopyError('/source_9c1a01391e1e9c164ccdc603', 'The native author draft could not be read back.')
      }
      await assertWorkspaceCommitAuthority(auth, transaction)
      return draftSaveReadback(stored, native)
    }))
}
