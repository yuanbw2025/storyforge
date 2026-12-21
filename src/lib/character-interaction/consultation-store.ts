import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, {type Transaction} from 'dexie'
import {assertCurrentProductEntryV1} from '../product/product-catalog'
import {db} from '../db/schema'
import {adopt} from '../registry/adopt'
import {canonicalStringify} from '../agent/run/hash'
import {scopeTransactionTables} from '../workspace/scope'
import type {WorkspaceScope} from '../types'
import {readChatDraftV1} from './draft-service'
import {parseChatAuthoringSettings, type ChatAuthoringDraftV1} from './authoring-contract'
import {readChatConsultationContextV2, type ChatConsultationRequestV2} from './consultation-context'
import {parseChatPlanCandidateV2} from './consultation-candidate'
import {applyChatPlanChangesV1, type ChatPlanCandidateV1, type ChatPlanFieldV1} from './consultation-plan'

export async function prepareChatPlanWriteV2(scopeInput: WorkspaceScope, request: ChatConsultationRequestV2, candidate: ChatPlanCandidateV1, selected: readonly ChatPlanFieldV1[]) {
  const scope = structuredClone(scopeInput), fields = [...selected]
  const context = await readChatConsultationContextV2(scope, request)
  const parsed = parseChatPlanCandidateV2(candidate, context), draft = await readChatDraftV1(scope)
  if (!fields.length || new Set(fields).size !== fields.length || fields.some(field => !parsed.changes.some(change => change.field === field))) throw new SfProjectCopyError("/source_e4d4a1f6a4eac8cdc6104ed3", '请明确选择本次候选中要采用的修改')
  if (draft.revision !== request.draftRevision) throw new SfProjectCopyError("/source_7a6fc5f12452d42f3667f6e1", '方案已变化，本次没有写入')
  const settings = applyChatPlanChangesV1(parseChatAuthoringSettings(JSON.parse(draft.settingsJson)), parsed.changes.filter(change => fields.includes(change.field)))
  return {scope, expected: draft, settings, fields, context}
}
export async function commitChatPlanWriteV2(input: Awaited<ReturnType<typeof prepareChatPlanWriteV2>>, transaction?: Transaction) {
  const commit = async (original: Transaction) => {
    const draft = await Dexie.Promise.resolve(readChatDraftV1(input.scope, original))
    if (draft.revision !== input.expected.revision || draft.settingsJson !== input.expected.settingsJson || draft.worldReleaseId !== input.expected.worldReleaseId) throw new SfProjectCopyError("/source_7a6fc5f12452d42f3667f6e1", '方案已变化，本次没有写入')
    assertCurrentProductEntryV1('upper.character-interaction')
    const result = await Dexie.Promise.resolve(adopt({projectId: input.scope.projectId, scope: input.scope, target: 'chatAuthoringDrafts', recordId: draft.id!,
      mode: 'replace', data: {settingsJson: canonicalStringify(input.settings)}}, {transaction: original, bindChatPlanTransaction: true}))
    if (result.written.length !== 1 || result.skipped.length || result.unknown.length || result.typeErrors.length) throw new SfProjectCopyError("/source_fed6250c0faff19da1a843ef", '方案采纳未完整完成')
    const drafts = original.table<ChatAuthoringDraftV1, number>(db.chatAuthoringDrafts.name)
    if (await drafts.update(draft.id!, {revision: draft.revision + 1}) !== 1) throw new SfProjectCopyError('/source_e1931ed24fc5fd35dafd8d9e', '方案修订未完整保存')
    return readChatDraftV1(input.scope, original)
  }
  return transaction ? commit(transaction) : db.transaction('rw', scopeTransactionTables(db.chatAuthoringDrafts), commit)
}
