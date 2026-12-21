import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { useChapterStore } from '../../stores/chapter'
import { useUserStyleStore } from '../../stores/user-style'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { assertChapterEditorSavedV1, shouldPersistChapterEditorContentV1 } from '../authoring/chapter-editor-save'
import { readChapterOpeningV1 } from '../chapters/opening'
import { readProjectHeldItems } from '../consistency/held-items'
import { db } from '../db/schema'
import { evaluateCompareDraftConsistency, saveComparePolishDraft } from '../editor/compare-polish-operation'
import { compileNovelMarkdownV1, createNovelMarkdownStateV1 } from '../editor/novel-markdown-codec'
import {
  commitAuthorTextChangesV1, commitTextReplacementV1, prepareRegisteredReplacementUndoV1, previewTextReplacementV1,
  registeredReplacementProofV1, undoTextReplacementV1, TEXT_REPLACEMENT_TARGETS, TextReplacementUndoConflict,
  type AuthorTextChangeV1,
} from '../editor/registered-text-replacement'
import { refreshRegisteredTextReplacementStoresV1 } from '../editor/registered-text-replacement-stores'
import { scopeTransactionTables } from '../workspace/scope'
import { FIELD_REGISTRY } from '../registry/field-registry'
import { countWords, htmlToPlainText, importedNovelTextToHtmlV1 } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import type { Chapter } from '../types'
import type { Snapshot, SnapshotAuthorEditReceiptV1 } from '../types/snapshot'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, assertMcpNovelOwner, describeMcpChapter, mcpChapterEditorPath, readMcpChapter } from './chapters'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type SaveChapter = McpToolArguments['storyforge_work_chapter_save']
type TextReplacement = McpToolArguments['storyforge_work_text_replace_preview']
type ApplyReplacement = McpToolArguments['storyforge_work_text_replace_apply']
type UndoReplacement = McpToolArguments['storyforge_work_text_replace_undo']

export function assertMcpTextReplacementOwner(owner: Owner) {
  if (owner.project.workspacePurpose === 'world-engine' && owner.work.kind === 'novel') return
  assertMcpOriginalAppendOwner(owner)
}

async function chapterComparison(owner: Owner, chapter: Chapter, draft: string, transaction?: Transaction) {
  const opening = await readChapterOpeningV1(owner.scope, chapter.outlineNodeId, transaction)
  if (!opening || chapter.id == null || opening.chapter?.id !== chapter.id) throw mcpUnavailable()
  const title = opening.outline.title
  const worldGroupId = opening.outline.worldGroupId ?? null
  const held = await readProjectHeldItems(owner.scope.projectId, chapter.id, worldGroupId, null, chapter.outlineNodeId, owner.scope, transaction)
  const warnings = evaluateCompareDraftConsistency(draft, held).map(({ quote, reason }) => ({ quote, reason }))
  return { title, worldGroupId, warnings }
}

export async function previewMcpChapterSave(owner: Owner, auth: McpAuthorization, input: SaveChapter) {
  const { chapter, detail } = await db.transaction('r', scopeTransactionTables(db.chapters, db.shortNovelProductions), async transaction => {
    await assertMcpEditableNovel(auth, owner, transaction)
    return readMcpChapter(owner, input)
  })
  const { format, content } = input.body
  const html = format === 'text' ? importedNovelTextToHtmlV1(content)
    : compileNovelMarkdownV1(createNovelMarkdownStateV1(content)).map(block => block.html).join('')
  const wordCount = countWords(htmlToPlainText(html))
  const change: AuthorTextChangeV1 = {
    target: 'chapters', id: input.chapterId, label: detail.title,
    before: { content: chapter.content, wordCount: chapter.wordCount }, after: { content: html, wordCount },
    baseline: canonicalStringify(chapter), fields: [getProjectCopy().text('/source_a77a84219ac1f8550683cf98')], count: 1,
  }
  let comparison: Awaited<ReturnType<typeof chapterComparison>> | undefined
  if (input.workflow === 'compare-polish') {
    if (!htmlToPlainText(chapter.content).trim() || !htmlToPlainText(html).trim()) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_459ff7cb75d40c5f8114feae', 'Comparison requires saved prose and a non-empty revised draft.'))
    }
    comparison = await chapterComparison(owner, chapter, html)
  }
  return { chapter, detail, change, unchanged: !shouldPersistChapterEditorContentV1(chapter, html, wordCount), comparison,
    comparisonHash: comparison && await hashCanonicalValue(comparison),
    path: mcpChapterEditorPath(owner, chapter.outlineNodeId) }
}

export async function readMcpSnapshotAuthorProof(owner: Owner, operationId: string, matchesAlias?: (receipt: SnapshotAuthorEditReceiptV1) => boolean) {
  const { projectId, worldId, workId } = owner.scope
  const snapshot = await db.snapshots.where('projectId').equals(projectId).filter(row => {
    const receipt = row.authorEditReceipt
    return row.type === 'manual' && receipt?.worldId === worldId && receipt.workId === workId
      && (receipt.operationId === operationId || matchesAlias?.(receipt) === true)
  }).first()
  if (!snapshot?.id || !snapshot.authorEditReceipt || !/^[a-f0-9]{64}$/.test(snapshot.authorEditReceipt.postStateHash)) return undefined
  return { snapshotId: snapshot.id, receipt: snapshot.authorEditReceipt }
}

export async function readMcpCommittedTextEdit(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof) return undefined
  const { changedRecords, changeCount, postStateHash, outlineChange, detailedSceneChange, detailedOutlineDecision,
    detailedOutlineRevision, comparePolish, chapterSave } = proof.receipt
  if (chapterSave) assertMcpNovelOwner(owner)
  else assertMcpTextReplacementOwner(owner)
  return { snapshotId: proof.snapshotId, changedRecords, changeCount, postStateHash, ...(outlineChange && { outlineChange }),
    ...(detailedSceneChange && { detailedSceneChange }), ...(detailedOutlineDecision && { detailedOutlineDecision }),
    ...(detailedOutlineRevision && { detailedOutlineRevision }), ...(comparePolish && { comparePolish }),
    ...(chapterSave && { ...chapterSave, changed: true }) }
}

export async function writeMcpSnapshotEditReceipt(
  owner: Owner, auth: McpAuthorization, snapshotId: number, proof: Omit<SnapshotAuthorEditReceiptV1, 'worldId' | 'workId'>,
  transaction?: Transaction,
) {
  const { projectId, worldId, workId } = owner.scope
  const snapshots = transaction ? transaction.table<Snapshot, number>(db.snapshots.name) : db.snapshots
  const snapshot = await snapshots.get(snapshotId)
  if (snapshot?.projectId !== projectId || snapshot.type !== 'manual' || snapshot.authorEditReceipt) {
    throw new ProjectCopyError('/source_07ffe7337a366c4e2b934cd1', 'The original native snapshot could not be verified.')
  }
  if (await snapshots.update(snapshotId, { authorEditReceipt: { ...proof, worldId, workId } }) !== 1) {
    throw new ProjectCopyError('/source_00c2175be81d72195f2c8661', 'The native edit receipt could not be saved.')
  }
  await assertWorkspaceCommitAuthority(auth, transaction)
}

export async function saveMcpChapter(owner: Owner, auth: McpAuthorization, operationId: string, input: SaveChapter, approvedComparison?: string) {
  const { chapter, detail, change, unchanged, path, comparison, comparisonHash } = await previewMcpChapterSave(owner, auth, input)
  const conflict = () => new McpActionError('conflict', new ProjectCopyText('/source_b029d372e9a5a40dfb68444f', 'The chapter comparison or its continuity warnings changed. Review the current comparison.'))
  if (comparisonHash !== approvedComparison) throw conflict()
  if (unchanged) return { chapter: detail, changed: false, path }
  assertMcpAuthorization(auth)
  const html = String(change.after.content)
  const commit = (label: string) => commitAuthorTextChangesV1({
    scope: owner.scope, worldGroupId: comparison?.worldGroupId ?? null, changes: [change],
    createSnapshot: (projectId, label, type) => useBackupStore.getState().createSnapshot(
      projectId, label, type, owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }),
    label,
    authorization: { operationId, assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction),
      comparePolishChapterId: comparison && input.chapterId,
      async assertReviewedChange(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertMcpEditableNovel(auth, owner, transaction)
        if (comparison && hashCanonicalValueInTransactionV1(await chapterComparison(owner, chapter, html, transaction)) !== approvedComparison) throw conflict()
      },
      async readSavedChapter(transaction) {
        const actual = await transaction.table<Chapter, number>(db.chapters.name).get(input.chapterId)
        assertChapterEditorSavedV1(chapter, actual, { content: html, wordCount: Number(change.after.wordCount) })
        return { chapter: { ...describeMcpChapter(actual!), chapterId: input.chapterId }, path }
      },
    },
  })
  const snapshotId = comparison
    ? (await saveComparePolishDraft({ projectId: chapter.projectId, chapterId: input.chapterId, chapterTitle: comparison.title, draftHtml: html,
        commit: async (label, patch) => {
          if (patch.content !== change.after.content || patch.wordCount !== change.after.wordCount) throw conflict()
          return (await commit(label)).snapshotId
        } })).snapshotId
    : (await commit(getProjectCopy().text('/source_68ca4a650ff9125d09a69cca', { p0: chapter.title }))).snapshotId
  if (comparison) {
    // Style samples are derived after the manuscript commit, as in the editor.
    await useUserStyleStore.getState().captureRevisionPair(chapter.projectId, {
      sourceChapterId: input.chapterId, chapterTitle: comparison.title, beforeText: chapter.content, afterText: html,
    }, { scope: owner.scope, transactionTables: [db.snapshots],
      async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
      },
      async record(styleSampleId, transaction) {
        const table = transaction.table<Snapshot, number>(db.snapshots.name)
        const snapshot = await table.get(snapshotId)
        const proof = snapshot?.authorEditReceipt
        if (snapshot?.projectId !== owner.scope.projectId || proof?.operationId !== operationId || proof.workId !== owner.scope.workId
          || proof.worldId !== owner.scope.worldId || proof.comparePolish?.chapterId !== input.chapterId) throw mcpUnavailable()
        if (await table.update(snapshotId, { authorEditReceipt: { ...proof, comparePolish: { chapterId: input.chapterId, styleSampleId } } }) !== 1) {
          throw new ProjectCopyError('/source_600d995162a0c7a37976c575', 'The original comparison receipt could not be updated.')
        }
      },
    }).catch(() => undefined)
  }
  const proof = await readMcpCommittedTextEdit(owner, operationId)
  if (!proof?.chapter || proof.snapshotId !== snapshotId) throw new ProjectCopyError('/source_f5df8a8c4819cc6fed1c0854', 'The saved chapter could not be verified.')
  await useChapterStore.getState().refreshChapter(input.chapterId).catch(() => undefined)
  return proof
}

const assertTargets = (targets: string[]) => {
  if (targets.some(target => !TEXT_REPLACEMENT_TARGETS.includes(target)) || new Set(targets).size !== targets.length) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_b69ee1c09d9bbd92622f5fa9', 'Choose distinct targets from StoryForge’s registered replacement fields.'))
  }
}

export function listMcpTextReplacementTargets(owner: Owner) {
  assertMcpTextReplacementOwner(owner)
  return { targets: TEXT_REPLACEMENT_TARGETS.map(target => ({ target, fields: FIELD_REGISTRY.filter(spec =>
    spec.target === target && spec.textReplacement).map(spec => ({
    field: spec.field, label: spec.labels?.[0] ?? spec.field, replacement: !spec.textReplacement?.identity && spec.textReplacement?.codec !== 'derived-number',
  })) })) }
}

export async function checkMcpReplacementTarget(owner: Owner, input: TextReplacement) {
  assertMcpTextReplacementOwner(owner)
  if (!input.query.trim()) throw new McpActionError('invalid_input', new ProjectCopyText('/source_0d8a710515ed8852fade4f1b', 'Enter the literal text to find.'))
  assertTargets(input.targets)
  if (input.worldGroupId === undefined) return undefined
  const group = await db.worldGroups.get(input.worldGroupId)
  if (!group || group.projectId !== owner.scope.projectId || group.worldId !== owner.scope.worldId) throw mcpUnavailable()
  return group.name
}

export function describeMcpTextChanges(changes: AuthorTextChangeV1[]) {
  return changes.map(({ target, id, label, fields, count, before, after }) => ({ target, id, label, fields, count, before, after }))
}

export async function previewMcpTextReplacement(owner: Owner, input: TextReplacement) {
  const worldGroupName = await checkMcpReplacementTarget(owner, input)
  const preview = await previewTextReplacementV1({
    projectId: owner.scope.projectId, worldGroupId: input.worldGroupId ?? null, query: input.query, replacement: input.replacement,
    targets: [...input.targets], caseSensitive: input.caseSensitive === true,
  })
  if (canonicalStringify(preview.scope) !== canonicalStringify(owner.scope)) throw mcpUnavailable()
  const previewHash = await hashCanonicalValue(preview)
  return { preview, worldGroupName, previewHash, changedRecords: preview.changes.length,
    changeCount: preview.changes.reduce((sum, change) => sum + change.count, 0) }
}

export async function checkMcpTextReplacement(owner: Owner, input: ApplyReplacement) {
  const actual = await previewMcpTextReplacement(owner, input)
  if (input.previewHash !== actual.previewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_04a85d78e3cc539ef6ef293c', 'The replacement target changed. Request a new preview.'))
  if (!actual.changedRecords) throw new McpActionError('invalid_input', new ProjectCopyText('/source_0f7b3b2a6d444af80b8a0fcb', 'The registered fields contain no replacement to apply.'))
  return actual
}

export async function applyMcpTextReplacement(owner: Owner, auth: McpAuthorization, operationId: string, input: ApplyReplacement) {
  const { preview } = await checkMcpTextReplacement(owner, input)
  assertMcpAuthorization(auth)
  const receipt = await commitTextReplacementV1(preview, (projectId, label, type) => useBackupStore.getState().createSnapshot(
    projectId, label, type, owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }),
    { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await readMcpCommittedTextEdit(owner, operationId)
  if (!actual || actual.snapshotId !== receipt.snapshotId) throw new ProjectCopyError('/source_38e4f6cdebf6828d3ceee2c7', 'The committed replacement could not be verified.')
  await refreshRegisteredTextReplacementStoresV1(preview.scope, preview.request.worldGroupId).catch(() => undefined)
  return actual
}

export async function listMcpTextReplacementHistory(owner: Owner, beforeSnapshotId?: number) {
  assertMcpTextReplacementOwner(owner)
  const replacements: { snapshotId: number; originalOperationId: string; label: string; createdAt: number; postStateHash: string;
    changedRecords: number; changeCount: number; state: 'active' | 'undone'; undo?: { operationId: string; savedAt: number; postStateHash: string } }[] = []
  await db.snapshots.where('projectId').equals(owner.scope.projectId).reverse().until(() => replacements.length > 25).each(snapshot => {
    const original = registeredReplacementProofV1(owner.scope, snapshot)
    if (!original || (beforeSnapshotId !== undefined && original.snapshotId >= beforeSnapshotId)) return
    const { snapshotId, proof, replacement } = original
    replacements.push({ snapshotId, originalOperationId: proof.operationId, label: snapshot.label, createdAt: snapshot.createdAt,
      postStateHash: proof.postStateHash, changedRecords: proof.changedRecords, changeCount: proof.changeCount,
      state: replacement.undo ? 'undone' : 'active', ...(replacement.undo && { undo: {
        operationId: replacement.undo.operationId, savedAt: replacement.undo.savedAt, postStateHash: replacement.undo.postStateHash,
      } }) })
  })
  return { replacements: replacements.slice(0, 25), nextBeforeSnapshotId: replacements.length > 25 ? replacements[24].snapshotId : null }
}

export async function prepareMcpTextReplacementUndo(owner: Owner, input: UndoReplacement) {
  assertMcpTextReplacementOwner(owner)
  try {
    const { snapshotId, postStateHash } = input
    const receipt = await prepareRegisteredReplacementUndoV1(owner.scope, snapshotId, postStateHash)
    if (!receipt?.verification) throw mcpUnavailable()
    const reviewedChanges = receipt.changes.map(({ target, id, before, after, baseline, categoryBaseline }) =>
      ({ target, id, before, after, baseline, categoryBaseline }))
    return { receipt, reviewHash: await hashCanonicalValue({ snapshotId, operationId: receipt.verification.operationId,
      scope: receipt.scope, worldGroupId: receipt.worldGroupId, reviewedChanges }) }
  } catch (error) {
    if (error instanceof TextReplacementUndoConflict) throw new McpActionError('conflict', error.message)
    throw error
  }
}

export async function readMcpTextReplacementUndo(owner: Owner, snapshotId: number, operationId: string) {
  assertMcpTextReplacementOwner(owner)
  const original = registeredReplacementProofV1(owner.scope, await db.snapshots.get(snapshotId))
  const undo = original?.replacement.undo
  if (!original || undo?.operationId !== operationId) return undefined
  return { snapshotId, originalOperationId: original.proof.operationId, changedRecords: original.proof.changedRecords,
    changeCount: original.proof.changeCount, postStateHash: undo.postStateHash, savedAt: undo.savedAt }
}

export async function undoMcpTextReplacement(owner: Owner, auth: McpAuthorization, operationId: string, input: UndoReplacement, approvedHash: string) {
  const { receipt, reviewHash } = await prepareMcpTextReplacementUndo(owner, input)
  if (reviewHash !== approvedHash) throw new McpActionError('conflict', new ProjectCopyText('/source_9c7a0fbc599a80ff8c94ef0b', 'The original restoration changed. Review the undo again in StoryForge.'))
  try {
    await undoTextReplacementV1(receipt, { operationId, guardTransaction: tx => guardMcpTransaction(auth, tx),
      assertCommitAuthority: tx => assertWorkspaceCommitAuthority(auth, tx) })
  } catch (error) {
    if (error instanceof TextReplacementUndoConflict) throw new McpActionError('conflict', error.message)
    throw error
  }
  const actual = await readMcpTextReplacementUndo(owner, input.snapshotId, operationId)
  if (!actual) throw new ProjectCopyError('/source_9b3867858c9627320db3ed0e', 'The committed text restoration could not be verified.')
  await refreshRegisteredTextReplacementStoresV1(receipt.scope, receipt.worldGroupId).catch(() => undefined)
  return actual
}
