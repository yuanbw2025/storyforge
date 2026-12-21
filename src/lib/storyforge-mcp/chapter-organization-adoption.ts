import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import {
  adoptChapterOrganizationSelection, CHAPTER_ORGANIZATION_DOMAIN_TARGETS_V1, selectAllChapterOrganizationCandidates,
  type ChapterOrganizationCandidate, type ChapterOrganizationDomain, type ChapterOrganizationSelection,
} from '../agent/chapter-organization'
import { readChapterOrganizationSelectionV1, saveChapterOrganizationSelectionV1 } from '../agent/chapter-organization-selection'
import { commitChapterOrganizationDurableAdoptionV1, hashChapterOrganizationCandidateV1 } from '../agent/run/chapter-organization-durable'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { db } from '../db/schema'
import type { AgentRunRecord } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows, readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterOrganizationRun } from './chapter-organization'

import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type Adopt = McpToolArguments['storyforge_work_chapter_organization_adopt']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_d9ec62540a3a89584c2a42bd', 'The original organization decision, manuscript or reviewed records changed.'))

const groups = (candidate: ChapterOrganizationCandidate) => ({
  stateDiffs: { domain: 'state', label: new ProjectCopyText('/source_c7102e1adeb8f51ec5d6024e', '角色状态'), rows: candidate.stateDiffs },
  facts: { domain: 'facts', label: new ProjectCopyText('/source_de6f5ac9542f119ecd1cd29e', '事实候选'), rows: candidate.facts },
  inventoryEvents: { domain: 'inventory', label: new ProjectCopyText('/source_9d60e5750b181680b4aa8de1', '本章物品记录'), rows: candidate.inventoryEvents },
  storyEvents: { domain: 'timeline', label: new ProjectCopyText('/source_6671bc38e635ebf2223d194b', '本章故事年表'), rows: candidate.storyEvents },
  relations: { domain: 'relations', label: new ProjectCopyText('/source_a55f0fa9010ad40c6a53778f', '人物关系'), rows: candidate.relations },
  foreshadowUpdates: { domain: 'foreshadows', label: new ProjectCopyText('/source_9823bb86bfc3867a30108b42', '伏笔进展'), rows: candidate.foreshadowUpdates },
  storylineProgress: { domain: 'storyline', label: new ProjectCopyText('/source_5ec9e01cbd67da5f17cb01b3', '故事线进展'), rows: candidate.storyline?.progress ?? [] },
  storylineCrossings: { domain: 'storyline', label: new ProjectCopyText('/source_c7ec94d7d53a7cc91289ff18', '故事线交汇'), rows: candidate.storyline?.crossings ?? [] },
  newStoryArcs: { domain: 'storyline', label: new ProjectCopyText('/source_31238cb6ae55686913d7cf46', '新故事线'), rows: candidate.storyline?.newArcs ?? [] },
} as const)

async function domainRecords(owner: Owner, chapterId: number, domain: ChapterOrganizationDomain, transaction?: Transaction) {
  return Promise.all(CHAPTER_ORGANIZATION_DOMAIN_TARGETS_V1[domain].map(async table => {
    const rows = transaction ? await readWorkContentRevisionRowsInTransactionV1<Record<string, unknown>>(transaction, owner.scope, table)
      : await readOwnedRows(owner.scope, table)
    return { table, rows: rows.filter(row => (domain !== 'inventory' && domain !== 'timeline') || row.chapterId === chapterId)
      .sort((left, right) => Number(left.id) - Number(right.id)) }
  }))
}

function requestedSelection(candidate: ChapterOrganizationCandidate, selection: Partial<ChapterOrganizationSelection>, allowEmpty = false) {
  const empty = Object.fromEntries(Object.keys(selectAllChapterOrganizationCandidates(candidate)).map(key => [key, []]))
  const parsed = readChapterOrganizationSelectionV1({ ...candidate, authorSelection: { ...empty, ...selection } as ChapterOrganizationSelection })
  if (parsed.error || (!allowEmpty && !Object.values(parsed.selection).some(indexes => indexes.length))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_447641e64d2fdee7cc4ca93c', 'Select distinct row indices from this exact native organization candidate.'))
  }
  return parsed.selection
}

type SaveSelection = McpToolArguments['storyforge_work_chapter_organization_selection_save']
export type McpOrganizationSelectionReceipt = Pick<SaveSelection, 'runId' | 'chapterId' | 'candidateHash' | 'selectionRevision'> & {
  change: 'save-organization-selection'; selection: ChapterOrganizationSelection
}

export async function previewMcpOrganizationSelection(owner: Owner, input: SaveSelection) {
  const { summary, stored, candidate, snapshot } = await readMcpChapterOrganizationRun(owner, input)
  if (!stored || !candidate?.durable || candidate.authorDecision || !summary.current || summary.receiptHash ||
    summary.stepState !== 'awaiting_confirmation' || summary.lastSequence !== input.expectedLastSequence ||
    summary.selectionRevision !== input.selectionRevision || summary.candidateHash !== input.candidateHash ||
    await hashChapterOrganizationCandidateV1(candidate) !== input.candidateHash) throw changed()
  const selection = requestedSelection(candidate, input.selection, true)
  const available = groups(candidate)
  const previous = readChapterOrganizationSelectionV1(candidate)
  const fields = (Object.keys(available) as (keyof typeof available)[]).flatMap(key => {
    const group = available[key]
    if (!group.rows.length) return []
    const rows = (idx: number[]) => JSON.stringify(idx.map(i => group.rows[i]), null, 2)
    return [{ label: ((p0) => new ProjectCopyText('/source_f5ae58eaa2a2d6e0bdcf0752', `${p0} · 勾选草稿`, { p0 }))(group.label), value: previous.error ?? rows(previous.selection[key] ?? []),
      proposed: rows(selection[key] ?? []) }]
  })
  return { stored, summary, selection, fields, run: snapshot.run }
}

export async function saveMcpOrganizationSelection(owner: Owner, auth: McpAuthorization, input: SaveSelection,
  operation: { id: string; expiresAt: number }) {
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'save-organization-selection' ? result : undefined
  }, async () => {
    const { stored, selection, run } = await previewMcpOrganizationSelection(owner, input)
    await saveChapterOrganizationSelectionV1({ run: stored, selection }, {
      tables: [db.agentRuns, db.workNoteOperationReceipts],
      async beforeWrite(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        const original = await db.agentRuns.get(input.runId)
        if (!original || original.projectId !== owner.scope.projectId || original.workId !== owner.scope.workId
          || original.lastSequence !== input.expectedLastSequence || original.contractHash !== run.contractHash
          || original.projectionHash !== run.projectionHash || original.projectionJson !== run.projectionJson) throw changed()
      },
      async record(transaction, saved) {
        await recordMcpWorkEdit(auth, transaction, operation, { change: 'save-organization-selection',
          chapterId: input.chapterId, runId: input.runId, candidateHash: input.candidateHash,
          selectionRevision: hash(saved.event.payload), selection: saved.candidate.authorSelection! })
      },
    })
  })
}

export async function previewMcpChapterOrganizationAdoption(owner: Owner, input: Adopt) {
  const { candidate, stored, summary, snapshot } = await readMcpChapterOrganizationRun(owner, input)
  if (!stored || !candidate?.durable || summary.lastSequence !== input.expectedLastSequence || summary.candidateHash !== input.candidateHash
    || !summary.current || summary.receiptHash) throw changed()
  const prior = candidate.authorDecision
  let selection: ChapterOrganizationSelection
  if (input.decision.kind === 'resume') {
    if (!prior || prior.operationId !== input.decision.originalOperationId
      || !['awaiting_confirmation', 'running', 'verifying'].includes(summary.runState)) throw changed()
    selection = prior.selection
  } else {
    if (prior || summary.stepState !== 'awaiting_confirmation'
      || await hashChapterOrganizationCandidateV1(candidate) !== input.candidateHash) throw changed()
    selection = requestedSelection(candidate, input.decision.selection)
  }
  const available = groups(candidate)
  const reviewed = (Object.keys(available) as (keyof typeof available)[]).flatMap(key => {
    const group = available[key], indexes = selection[key] ?? []
    return indexes.length ? [{ ...group, rows: indexes.map(index => group.rows[index]), alreadyWritten: candidate.domainStatus[group.domain] === 'adopted' }] : []
  })
  const remaining = new Set(reviewed.filter(group => !group.alreadyWritten).map(group => group.domain))
  const preState = new Map(await Promise.all([...remaining].map(async domain => [domain, await domainRecords(owner, input.chapterId, domain)] as const)))
  return { summary, stored, selection, preState, prior, run: snapshot.run,
    approvalHash: hash({ input, projectionHash: snapshot.run.projectionHash, payload: stored.event.payload, preState: [...preState] }),
    fields: reviewed.map(group => ({ label: group.label,
      value: group.alreadyWritten ? new ProjectCopyText('/source_39d20c3b2b6f6cc25b8a43db', '原操作已写入') : preState.has(group.domain) && (group.domain === 'inventory' || group.domain === 'timeline')
        ? JSON.stringify(preState.get(group.domain)?.[0]?.rows, null, 2) : new ProjectCopyText('/source_66a743057542c0651fba74d0', '当前章节'),
      proposed: JSON.stringify(group.rows, null, 2),
    })),
  }
}

export async function recoverMcpChapterOrganizationAdoption(owner: Owner, input: Pick<Adopt, 'chapterId' | 'runId'>, operationId: string) {
  const { summary, candidate } = await readMcpChapterOrganizationRun(owner, input)
  const decision = candidate?.authorDecision
  if (!decision || (decision.operationId !== operationId && decision.attemptOperationId !== operationId)) return
  return { state: decision.applied && summary.receiptHash ? 'committed' as const : 'needs_verification' as const, result: summary }
}

export async function adoptMcpChapterOrganization(owner: Owner, auth: McpAuthorization, input: Adopt, operationId: string, approvalHash: string) {
  const preview = await previewMcpChapterOrganizationAdoption(owner, input)
  if (preview.approvalHash !== approvalHash) throw changed()
  const assertMayWrite = () => assertWorkspaceCommitAuthority(auth)
  if (!preview.prior) await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_0412544abda71b286b58c0a6'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: assertMayWrite })
  const guarded = new WeakSet<Transaction>()
  const assertCommitAuthority = async (transaction?: Transaction) => {
    if (transaction && !guarded.has(transaction)) {
      guardMcpTransaction(auth, transaction)
      guarded.add(transaction)
    }
    await assertWorkspaceCommitAuthority(auth, transaction)
  }
  const adopted = await adoptChapterOrganizationSelection({ run: preview.stored, selection: preview.selection, authority: {
    scope: owner.scope, operationId: preview.prior?.operationId ?? operationId, assertMayWrite,
    transactionalDecision: { attemptOperationId: operationId, async assertMayCommit(transaction, domain) {
      await assertCommitAuthority(transaction)
      // Preview already verified the native event stream. Each native append
      // updates this projection in the same transaction as its event.
      const original = await transaction.table<AgentRunRecord, number>(db.agentRuns.name).get(input.runId)
      if (!original || original.projectId !== owner.scope.projectId || original.workId !== owner.scope.workId
        || original.lastSequence !== input.expectedLastSequence || original.contractHash !== preview.run.contractHash
        || original.projectionHash !== preview.run.projectionHash || original.projectionJson !== preview.run.projectionJson) throw changed()
      if (domain && hash(await domainRecords(owner, input.chapterId, domain, transaction)) !== hash(preview.preState.get(domain) ?? null)) throw changed()
    } },
  } })
  if (adopted.run.candidate.authorDecision?.applied) {
    await commitChapterOrganizationDurableAdoptionV1({ ...adopted, candidate: adopted.run.candidate, scope: owner.scope,
      runId: input.runId, assertCommitAuthority })
  }
  const outcome = await recoverMcpChapterOrganizationAdoption(await readAuthorizedWorkspace(auth), input, operationId)
  if (!outcome) throw mcpUnavailable()
  return outcome
}
