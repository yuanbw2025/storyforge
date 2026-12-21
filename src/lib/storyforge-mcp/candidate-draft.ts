import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Table, Transaction } from 'dexie'
import { selectCandidateDraftItemsV1 } from '../agent/candidate-draft-coordinator'
import type { AgentRunCheckpointAuthorityV1 } from '../agent/run/checkpoint'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { assertWorkspaceCommitAuthority, McpActionError, type McpAuthorization } from './authorization'

type ReadDraft = (transaction?: Transaction) => Promise<string | null>

export async function captureMcpCandidateDraft(read: ReadDraft) {
  const text = await read()
  return text === null ? null : { text, draftHash: await hashCanonicalValue(text) }
}

export function selectMcpCandidateEdit<Payload>(input: {
  original: Payload
  authorPayload?: string
  workingDraftHash?: string
  workingDraft: Awaited<ReturnType<typeof captureMcpCandidateDraft>>
  decode: (text: string, original: Payload) => { text: string; keys: readonly string[] }
  validate: (payload: unknown) => Payload
}) {
  const { original, authorPayload, workingDraftHash, workingDraft, decode, validate } = input
  if (authorPayload !== undefined && workingDraftHash !== undefined) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_95ed1028da00e82e2548bfe8', 'Select the saved working draft or submit a JSON proposal.'))
  }
  if (workingDraftHash !== undefined && workingDraftHash !== workingDraft?.draftHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7724e61aa29ae8124eb2df7c', 'Read the current saved working draft again.'))
  }
  let payload: Payload
  try {
    if (authorPayload !== undefined) payload = validate(JSON.parse(authorPayload))
    else if (workingDraft) {
      const draft = decode(workingDraft.text, original)
      if (typeof draft.text !== 'string' || !Array.isArray(draft.keys) || draft.keys.some(key => typeof key !== 'string')) {
        throw new ProjectCopyError('/source_7fd537fc3ccd26d7a4044816', 'Invalid native candidate draft.')
      }
      payload = validate(selectCandidateDraftItemsV1(draft.text, draft.keys))
    } else return original
  } catch {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_0bd1fcd4e9b4a24346ef73e1', 'Use valid JSON and item selections for this native stage.'))
  }
  if (authorPayload === undefined && workingDraftHash === undefined && canonicalStringify(payload) !== canonicalStringify(original)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_52921ec7aae12e2b7d5ebafb', 'Read and explicitly select the author’s saved working draft before adoption.'))
  }
  return payload
}

export function guardMcpCandidateIntent(auth: McpAuthorization, reviewed: string | null, read: ReadDraft, ...draftTables: Table[]): AgentRunCheckpointAuthorityV1 {
  return {
    commitTables: [db.agentConversations, db.agentEvents, ...draftTables],
    async assertCommitAuthority(transaction) {
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (await read(transaction) !== reviewed) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_84990db4da6dee15b57af472', 'The saved working draft changed before the author decision could be recorded.'))
      }
    },
  }
}
