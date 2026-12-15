import type { LangCode } from '../../i18n/catalog'
import { ComicMessageErrorV1, comicDiagnosticTextV1 } from '../../i18n/comic-diagnostics'
import { db } from '../db/schema'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { appendAgentEvent, getOrCreateAgentConversation } from '../agent/conversation-channel'
import { requireComicAuthorRoot } from './authoring'
import type { AgentConversation, WorkspaceScope } from '../types'

const hashPattern = /^[a-f0-9]{64}$/
const submissionPurpose = (hash: string) => `comic-image-submission:${hash}`
const blocked = () => new ComicMessageErrorV1('msg_516223de15')

/** The claim uses the original-English prompt identity across presentation
 * languages. Its optional alias points to the truthful transported request. */
async function readSubmission(scope: WorkspaceScope, logicalRequestHash: string): Promise<string | null> {
  const conversations = (await readOwnedRows<AgentConversation>(scope, 'agentConversations', { owner: 'work' }))
    .filter(row => row.purpose === submissionPurpose(logicalRequestHash))
  if (!conversations.length) return null
  if (conversations.length !== 1 || conversations[0].worldGroupId != null || conversations[0].status !== 'active') throw blocked()
  const events = await db.agentEvents.where('conversationId').equals(conversations[0].id!).toArray()
  if (events.length !== 1) throw blocked()
  const event = events[0]
  if (!await assertRecordInScope(scope, 'agentEvents', event, { owner: 'work' })
    || event.sequence !== 1 || event.kind !== 'message' || event.role !== 'user' || event.durableRunId != null) throw blocked()
  let record: Record<string, unknown>
  try { record = JSON.parse(event.content) } catch { throw blocked() }
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw blocked()
  const keys = Object.keys(record).sort().join(',')
  if (keys !== 'requestHash,status,submittedAt,version' && keys !== 'actualRequestHash,requestHash,status,submittedAt,version') throw blocked()
  if (record.version !== 1 || record.requestHash !== logicalRequestHash || record.status !== 'submitted'
    || !Number.isSafeInteger(record.submittedAt) || (record.submittedAt as number) < 0
    || ('actualRequestHash' in record && (typeof record.actualRequestHash !== 'string' || !hashPattern.test(record.actualRequestHash)))) throw blocked()
  return (record.actualRequestHash as string | undefined) ?? logicalRequestHash
}

export async function readComicImageSubmissionV1(scope: WorkspaceScope, logicalRequestHash: string): Promise<string | null> {
  await requireComicAuthorRoot(scope)
  if (!hashPattern.test(logicalRequestHash)) throw new ComicMessageErrorV1('msg_52fada2652')
  return db.transaction('r', scopeTransactionTables(db.agentConversations, db.agentEvents), () => readSubmission(scope, logicalRequestHash))
}

/** Persist before transport. An unknown outcome cannot be replayed by switching
 * language; only an explicit author-authorized nonce admits a new submission. */
export async function claimComicImageRequestV1(scope: WorkspaceScope, logicalRequestHash: string, actualRequestHash = logicalRequestHash, locale: LangCode = 'zh-CN', assertCommitAuthority?: () => Promise<void>): Promise<void> {
  await requireComicAuthorRoot(scope)
  if (!hashPattern.test(logicalRequestHash) || !hashPattern.test(actualRequestHash)) throw new ComicMessageErrorV1('msg_52fada2652')
  await db.transaction('rw', scopeTransactionTables(db.agentConversations, db.agentEvents), async () => {
    await assertCommitAuthority?.()
    if (await readSubmission(scope, logicalRequestHash)) throw blocked()
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null,
      purpose: submissionPurpose(logicalRequestHash), title: comicDiagnosticTextV1(locale, 'msg_1fdfdb13a6') })
    await appendAgentEvent({ projectId: scope.projectId, scope, conversationId: conversation.id!, kind: 'message', role: 'user',
      content: JSON.stringify({ version: 1, requestHash: logicalRequestHash, status: 'submitted', submittedAt: Date.now(),
        ...(actualRequestHash === logicalRequestHash ? {} : { actualRequestHash }) }) })
    await assertCommitAuthority?.()
  })
}
