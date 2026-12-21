import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError2 } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { contentRevisionTableSpecsV1 } from '../../authoring/content-revision'
import { flushPendingEditsV1 } from '../../authoring/pending-edit-coordinator'
import { db } from '../../db/schema'
import { adopt, adoptionTransactionTablesV1 } from '../../registry/adopt'
import type { Chapter, OutlineNode } from '../../types'
import type { AgentRunEventPayloadByTypeV1 } from '../../types/agent-run'
import { countWords, htmlToPlainText, plainTextToHtml } from '../../utils/html'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { parseAgentRunEventV1 } from './event-schema'
import { createAgentRunCheckpointInTransactionV1 } from './checkpoint'
import { appendAgentRunEventWithSettlementInTransactionV1, readAgentRunV1, readVerifiedAgentRunInTransactionV1, type AgentRunSnapshotV1 } from './event-store'
import { hashCanonicalValue } from './hash'
import {
  assertLongformDraftFreshV1, hashLongformDraftCandidateV1, isLongformDraft, LONGFORM_DRAFT_VERIFIER, longformDraftOperationFingerprintV1, readLongformDraftContentV1,
  readLongformDraftStateV1, withLongformDraftLockV1, type LongformDraftTarget,
} from './longform-draft-durable'
import { REVIEW_STEP } from './longform-draft-writing'
import { createVerificationReceiptV1, parseVerificationReceiptV1, verifyVerificationReceiptIntegrityV1 } from './verification-receipt'

interface LongformDraftDecisionAuthorityV1 {
  operationId: string
  expectedLastSequence: number
  assertCommitAuthority(transaction: Transaction): Promise<void>
}

interface LongformDraftAdoptedRowsV1 {
  volumeId: number
  chapters: { outlineNodeId: number; chapterId: number }[]
}

export function appendLongformDraftEventInTransactionV1<T extends keyof AgentRunEventPayloadByTypeV1>(
  target: LongformDraftTarget, snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T],
) {
  return Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({
    snapshot, scope: target.scope, event: parseAgentRunEventV1({
      version: 1, type, payload, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
      generation: snapshot.projection.generation, projectId: target.scope.projectId, worldGroupId: target.worldGroupId,
      contractHash: snapshot.run.contractHash, createdAt: Date.now(),
    }),
  }))
}

async function addRow(target: LongformDraftTarget, table: 'outlineNodes' | 'chapters', data: Record<string, unknown>) {
  const result = await Dexie.Promise.resolve(adopt({
    projectId: target.scope.projectId, scope: target.scope, worldGroupId: target.worldGroupId, target: table, mode: 'add', data,
  }))
  const id = result.written[0]?.id
  if (id == null || result.skipped.length || result.typeErrors.length || result.fkErrors.length || result.unknown.length) {
    throw new SfProjectCopyError("/source_9ebf92b60f4e434c4a719c48", '初稿的卷章或正文未完整保存，已回滚本次采纳。')
  }
  return id
}

export async function adoptLongformDraftV1(target: LongformDraftTarget, runId: number, visibleCandidateHash: string, authority?: LongformDraftDecisionAuthorityV1) {
  return withLongformDraftLockV1(target, async () => {
    await flushPendingEditsV1()
    const { scope } = target
    const { authorization, snapshot, local, resumePayload } = await readLongformDraftStateV1(target, runId)
    const { continuationFingerprint } = resumePayload as { continuationFingerprint?: string }
    const fingerprint = authority && await longformDraftOperationFingerprintV1(authority.operationId)
    const review = snapshot.projection.steps[REVIEW_STEP]
    if (!local || !review?.candidateHash || review.candidateHash !== visibleCandidateHash) {
      throw new SfProjectCopyError("/source_d7f09dab3c901157d8df9c4f", '请重新打开本轮初稿并核对后采纳。')
    }
    if (authority && authority.expectedLastSequence !== snapshot.projection.lastSequence) throw new SfProjectCopyError2("/source_206ef4f16488b81583bca137", '初稿状态已变化，请重新核对。')
    if (snapshot.projection.state === 'completed') return
    if (snapshot.projection.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_3fcbbd69684ad8ed3d08b565", '初稿当前无法采纳。')
    const content = await readLongformDraftContentV1(snapshot, authorization)
    const candidateHash = await hashLongformDraftCandidateV1(content, authorization.chapterCount)
    if (candidateHash !== visibleCandidateHash) throw new SfProjectCopyError("/source_2efa53c263b4c4fa1f9a6ec3", '候选内容已变化，请重新核对。')
    const drafts = content.chapters.map(chapter => {
      const html = plainTextToHtml(chapter.text)
      return { title: chapter.title, summary: chapter.summary, content: html, wordCount: countWords(htmlToPlainText(html)) }
    })

    return db.transaction('rw', scopeTransactionTables(
      db.worldGroups, db.agentConversations, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints,
      ...adoptionTransactionTablesV1('outlineNodes'), ...adoptionTransactionTablesV1('chapters'),
      ...contentRevisionTableSpecsV1().map(spec => spec.table),
    ), async transaction => {
      let current = await readVerifiedAgentRunInTransactionV1(scope, runId)
      if (current.projection.lastSequence !== snapshot.projection.lastSequence) throw new SfProjectCopyError("/source_206ef4f16488b81583bca137", '初稿状态已变化，请重新核对。')
      await assertLongformDraftFreshV1(target, authorization)
      if (authority) await authority.assertCommitAuthority(transaction)
      const nodes = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
      const chapters = await readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })
      const volumes = nodes.filter(node => node.parentId == null)
      const volumeOrder = volumes.reduce((max, row) => Math.max(max, row.order), -1) + 1
      const chapterOrder = chapters.reduce((max, row) => Math.max(max, row.order), -1) + 1
      const intentHash = await Dexie.waitFor(hashCanonicalValue({ candidateHash, volumeTitle: authorization.volumeTitle }))
      current = await appendLongformDraftEventInTransactionV1(target, current, 'confirmation.recorded', { stepId: REVIEW_STEP, candidateHash, decision: 'adopt' })
      current = await appendLongformDraftEventInTransactionV1(target, current, 'adoption.started', { stepId: REVIEW_STEP, candidateHash, intentHash })
      const parentId = await addRow(target, 'outlineNodes', { type: 'volume', parentId: null, title: authorization.volumeTitle, summary: '', order: volumeOrder })
      const volume = await db.outlineNodes.get(parentId)
      if (volume?.title !== authorization.volumeTitle || volume.type !== 'volume'
        || volume.order !== volumeOrder || volume.workId !== scope.workId
        || (volume.worldGroupId ?? null) !== target.worldGroupId) throw new SfProjectCopyError("/source_ec5d573ebb943b67bd19824e", '初稿卷的正式写入未通过回读。')

      const saved = []
      for (let index = 0; index < drafts.length; index++) {
        const draft = drafts[index]
        const outlineNodeId = await addRow(target, 'outlineNodes', { type: 'chapter', parentId, title: draft.title, summary: draft.summary, order: index })
        const chapterId = await addRow(target, 'chapters', {
          outlineNodeId, title: draft.title, content: draft.content, wordCount: draft.wordCount,
          status: 'draft', order: chapterOrder + index,
        })
        const outline = await db.outlineNodes.get(outlineNodeId)
        const chapter = await db.chapters.get(chapterId)
        if (outline?.parentId !== parentId || outline.title !== draft.title || outline.summary !== draft.summary
          || outline.type !== 'chapter' || outline.order !== index || outline.workId !== scope.workId
          || (outline.worldGroupId ?? null) !== target.worldGroupId
          || chapter?.outlineNodeId !== outlineNodeId || chapter.title !== draft.title || chapter.content !== draft.content
          || chapter.wordCount !== draft.wordCount || chapter.order !== chapterOrder + index
          || chapter.status !== 'draft' || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
          throw new SfProjectCopyError("/source_4cbfcb3a450f434495902c86", '初稿章节的正式写入未通过回读。')
        }
        saved.push({ outline, chapter })
      }
      const postStateHash = await Dexie.waitFor(hashCanonicalValue({ volume, saved }))
      const adoptionHash = await Dexie.waitFor(hashCanonicalValue({ intentHash, postStateHash }))
      current = await appendLongformDraftEventInTransactionV1(target, current, 'adoption.committed', { stepId: REVIEW_STEP, candidateHash, adoptionHash })
      current = await appendLongformDraftEventInTransactionV1(target, current, 'step.succeeded', { stepId: REVIEW_STEP, attempt: 1, outputHash: adoptionHash })
      current = await appendLongformDraftEventInTransactionV1(target, current, 'verification.started', { verifierSetVersion: LONGFORM_DRAFT_VERIFIER })
      const receipt = await Dexie.waitFor(createVerificationReceiptV1({
        version: 1, runId, generation: current.projection.generation, contractHash: current.run.contractHash,
        contextManifestHashes: [content.plan!.manifestHash, ...content.chapters.map(chapter => chapter.manifestHash)],
        candidateHashes: [candidateHash], adoptionEventIds: [], postStateHash, verifierSetVersion: LONGFORM_DRAFT_VERIFIER,
        criteria: [
          { id: 'longform-draft.full-text', status: 'passed', evidenceRefs: ['candidate:' + candidateHash] },
          { id: 'longform-draft.author', status: 'passed', evidenceRefs: ['intent:' + intentHash] },
          { id: 'longform-draft.saved', status: 'passed', evidenceRefs: ['post-state:' + postStateHash] },
        ],
        acceptedAt: Date.now(),
      }))
      current = (await Dexie.Promise.resolve(createAgentRunCheckpointInTransactionV1({
        snapshot: current, resumePayload: { portable: false, authorization, receipt, continuationFingerprint,
          decision: { kind: 'adopt', fingerprint, volumeId: parentId,
            chapters: saved.map(({ outline, chapter }) => ({ outlineNodeId: outline.id!, chapterId: chapter.id! })) } },
      }))).snapshot
      await appendLongformDraftEventInTransactionV1(target, current, 'verification.accepted', { receiptHash: receipt.receiptHash })
      if (authority) await authority.assertCommitAuthority(transaction)
    })
  })
}

export async function endLongformDraftV1(target: LongformDraftTarget, runId: number, authority?: LongformDraftDecisionAuthorityV1) {
  return withLongformDraftLockV1(target, async () => {
    const snapshot = await readAgentRunV1(target.scope, runId)
    const fingerprint = authority && await longformDraftOperationFingerprintV1(authority.operationId)
    const saved = snapshot.projection.lastCheckpointHash && authority ? await readLongformDraftStateV1(target, runId) : undefined
    if (!isLongformDraft(snapshot, target) || snapshot.projection.lastCheckpointHash && !(saved ?? await readLongformDraftStateV1(target, runId)).local) {
      throw new SfProjectCopyError("/source_fe42e0964e0b6a278c5f3b24", '该历史初稿没有本机执行授权。')
    }
    return db.transaction('rw', scopeTransactionTables(db.agentRuns, db.agentRunEvents, ...(saved ? [db.agentRunCheckpoints] : [])), async transaction => {
      let current = await readVerifiedAgentRunInTransactionV1(target.scope, runId)
      if (current.projection.lastSequence !== (authority?.expectedLastSequence ?? snapshot.projection.lastSequence)) {
        throw new SfProjectCopyError("/source_705f8a4d14e97852224692a3", '初稿状态已变化，请刷新。')
      }
      if (current.projection.state === 'cancelled') return
      if (authority) await authority.assertCommitAuthority(transaction)
      const candidateHash = current.projection.steps[REVIEW_STEP]?.candidateHash
      if (current.projection.state === 'awaiting_confirmation' && candidateHash) {
        current = await appendLongformDraftEventInTransactionV1(target, current, 'confirmation.recorded', { stepId: REVIEW_STEP, candidateHash, decision: 'reject' })
      }
      if (authority && saved) {
        const { continuationFingerprint } = saved.resumePayload as { continuationFingerprint?: string }
        current = (await createAgentRunCheckpointInTransactionV1({ snapshot: current, resumePayload: {
          portable: false, authorization: saved.authorization, continuationFingerprint, decision: { kind: 'end', fingerprint },
        } })).snapshot
      }
      await appendLongformDraftEventInTransactionV1(target, current, 'run.cancelled', { reason: getProjectCopy().text('/source_8fce447b8b7fa8dd5ed74486') })
      if (authority) await authority.assertCommitAuthority(transaction)
    })
  })
}

export async function readLongformDraftDecisionV1(target: LongformDraftTarget, runId: number) {
  const { local, authorization, snapshot, resumePayload } = await readLongformDraftStateV1(target, runId)
  if (!local) return undefined
  const payload = resumePayload as { receipt?: unknown; decision?: { kind: 'adopt' | 'end'; fingerprint?: string } & Partial<LongformDraftAdoptedRowsV1> }
  if (snapshot.projection.state === 'cancelled' && payload.decision?.kind === 'end') {
    return { kind: 'end' as const, fingerprint: payload.decision.fingerprint }
  }
  if (snapshot.projection.state !== 'completed' || !payload.receipt) return undefined
  const receipt = parseVerificationReceiptV1(payload.receipt)
  if (receipt.receiptHash !== snapshot.projection.terminalReceiptHash || receipt.runId !== runId ||
    receipt.contractHash !== snapshot.run.contractHash || !await verifyVerificationReceiptIntegrityV1(receipt)) {
    throw new SfProjectCopyError('/source_b91b197527011c45644a5150', '初稿采纳原回执无法核对。')
  }
  const decision = payload.decision?.kind === 'adopt' ? payload.decision : undefined
  if (decision?.volumeId == null || !Array.isArray(decision.chapters)) {
    return { kind: 'adopt' as const, receipt }
  }
  const volume = await db.outlineNodes.get(decision.volumeId)
  const saved = await Promise.all(decision.chapters.map(async row => ({
    outline: await db.outlineNodes.get(row.outlineNodeId), chapter: await db.chapters.get(row.chapterId),
  })))
  const liveStateMatches = volume?.workId === target.scope.workId && volume.projectId === target.scope.projectId
    && saved.length === authorization.chapterCount && await hashCanonicalValue({ volume, saved }) === receipt.postStateHash
  return { kind: 'adopt' as const, fingerprint: decision.fingerprint, receipt,
    rows: { volumeId: decision.volumeId, chapters: decision.chapters }, liveStateMatches }
}
