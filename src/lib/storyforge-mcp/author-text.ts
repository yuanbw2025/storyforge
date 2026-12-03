import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { useChapterStore } from '../../stores/chapter'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { assertChapterEditorSavedV1, shouldPersistChapterEditorContentV1 } from '../authoring/chapter-editor-save'
import { db } from '../db/schema'
import { compileNovelMarkdownV1, createNovelMarkdownStateV1 } from '../editor/novel-markdown-codec'
import {
  commitAuthorTextChangesV1, commitTextReplacementV1, previewTextReplacementV1, TEXT_REPLACEMENT_TARGETS,
  type AuthorTextChangeV1,
} from '../editor/registered-text-replacement'
import { refreshRegisteredTextReplacementStoresV1 } from '../editor/registered-text-replacement-stores'
import { workPath } from '../home/catalog'
import { FIELD_REGISTRY } from '../registry/field-registry'
import { countWords, htmlToPlainText, importedNovelTextToHtmlV1 } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import type { Snapshot, SnapshotAuthorEditReceiptV1 } from '../types/snapshot'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { describeMcpChapter, readMcpChapter } from './chapters'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type SaveChapter = McpToolArguments['storyforge_work_chapter_save']
type TextReplacement = McpToolArguments['storyforge_work_text_replace_preview']
type ApplyReplacement = McpToolArguments['storyforge_work_text_replace_apply']

export async function previewMcpChapterSave(owner: Owner, input: SaveChapter) {
  assertMcpOriginalAppendOwner(owner)
  const { chapter, detail } = await readMcpChapter(owner, input)
  const { format, content } = input.body
  const html = format === 'text' ? importedNovelTextToHtmlV1(content)
    : compileNovelMarkdownV1(createNovelMarkdownStateV1(content)).map(block => block.html).join('')
  const wordCount = countWords(htmlToPlainText(html))
  const change: AuthorTextChangeV1 = {
    target: 'chapters', id: input.chapterId, label: detail.title,
    before: { content: chapter.content, wordCount: chapter.wordCount }, after: { content: html, wordCount },
    baseline: canonicalStringify(chapter), fields: ['正文'], count: 1,
  }
  return { chapter, detail, change, unchanged: !shouldPersistChapterEditorContentV1(chapter, html, wordCount),
    path: workPath(owner, 'chapters-list') + '&chapter=' + chapter.outlineNodeId }
}

export async function readMcpSnapshotAuthorProof(owner: Owner, operationId: string) {
  const { projectId, worldId, workId } = owner.scope
  const snapshot = await db.snapshots.where('projectId').equals(projectId).filter(row =>
    row.type === 'manual' && row.authorEditReceipt?.operationId === operationId &&
    row.authorEditReceipt.worldId === worldId && row.authorEditReceipt.workId === workId).first()
  if (!snapshot?.id || !snapshot.authorEditReceipt || !/^[a-f0-9]{64}$/.test(snapshot.authorEditReceipt.postStateHash)) return undefined
  return { snapshotId: snapshot.id, receipt: snapshot.authorEditReceipt }
}

export async function readMcpCommittedTextEdit(owner: Owner, operationId: string) {
  assertMcpOriginalAppendOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof) return undefined
  const { changedRecords, changeCount, postStateHash, outlineChange, detailedSceneChange, detailedOutlineDecision,
    detailedOutlineRevision } = proof.receipt
  return { snapshotId: proof.snapshotId, changedRecords, changeCount, postStateHash, ...(outlineChange && { outlineChange }),
    ...(detailedSceneChange && { detailedSceneChange }), ...(detailedOutlineDecision && { detailedOutlineDecision }),
    ...(detailedOutlineRevision && { detailedOutlineRevision }) }
}

export async function writeMcpSnapshotEditReceipt(
  owner: Owner, auth: McpAuthorization, snapshotId: number, proof: Omit<SnapshotAuthorEditReceiptV1, 'worldId' | 'workId'>,
  transaction?: Transaction,
) {
  const { projectId, worldId, workId } = owner.scope
  const snapshots = transaction ? transaction.table<Snapshot, number>(db.snapshots.name) : db.snapshots
  const snapshot = await snapshots.get(snapshotId)
  if (snapshot?.projectId !== projectId || snapshot.type !== 'manual' || snapshot.authorEditReceipt) {
    throw Error('The original native snapshot could not be verified.')
  }
  if (await snapshots.update(snapshotId, { authorEditReceipt: { ...proof, worldId, workId } }) !== 1) {
    throw Error('The native edit receipt could not be saved.')
  }
  await assertWorkspaceCommitAuthority(auth, transaction)
}

export async function saveMcpChapter(owner: Owner, auth: McpAuthorization, operationId: string, input: SaveChapter) {
  const { chapter, detail, change, unchanged, path } = await previewMcpChapterSave(owner, input)
  if (unchanged) return { chapter: detail, changed: false, path }
  assertMcpAuthorization(auth)
  const receipt = await commitAuthorTextChangesV1({
    scope: owner.scope, worldGroupId: null, changes: [change],
    createSnapshot: (projectId, label, type) => useBackupStore.getState().createSnapshot(
      projectId, label, type, owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }),
    label: '「' + chapter.title + '」正文替换前',
    authorization: { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) },
  })
  const actual = await db.chapters.get(input.chapterId)
  assertChapterEditorSavedV1(chapter, actual, { content: String(change.after.content), wordCount: Number(change.after.wordCount) })
  const proof = await readMcpCommittedTextEdit(owner, operationId)
  if (!proof || proof.snapshotId !== receipt.snapshotId) throw Error('The saved chapter could not be verified.')
  await useChapterStore.getState().refreshChapter(input.chapterId).catch(() => undefined)
  return { ...proof, chapter: await describeMcpChapter(actual!), changed: true, path }
}

const assertTargets = (targets: string[]) => {
  if (targets.some(target => !TEXT_REPLACEMENT_TARGETS.includes(target)) || new Set(targets).size !== targets.length) {
    throw new McpActionError('invalid_input', 'Choose distinct targets from StoryForge’s registered replacement fields.')
  }
}

export function listMcpTextReplacementTargets(owner: Owner) {
  assertMcpOriginalAppendOwner(owner)
  return { targets: TEXT_REPLACEMENT_TARGETS.map(target => ({ target, fields: FIELD_REGISTRY.filter(spec =>
    spec.target === target && spec.textReplacement).map(spec => ({
    field: spec.field, label: spec.labels?.[0] ?? spec.field, replacement: !spec.textReplacement?.identity && spec.textReplacement?.codec !== 'derived-number',
  })) })) }
}

export async function checkMcpReplacementTarget(owner: Owner, input: TextReplacement) {
  assertMcpOriginalAppendOwner(owner)
  if (!input.query.trim()) throw new McpActionError('invalid_input', 'Enter the literal text to find.')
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
  if (input.previewHash !== actual.previewHash) throw new McpActionError('conflict', 'The replacement target changed. Request a new preview.')
  if (!actual.changedRecords) throw new McpActionError('invalid_input', 'The registered fields contain no replacement to apply.')
  return actual
}

export async function applyMcpTextReplacement(owner: Owner, auth: McpAuthorization, operationId: string, input: ApplyReplacement) {
  const { preview } = await checkMcpTextReplacement(owner, input)
  assertMcpAuthorization(auth)
  const receipt = await commitTextReplacementV1(preview, (projectId, label, type) => useBackupStore.getState().createSnapshot(
    projectId, label, type, owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }),
    { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await readMcpCommittedTextEdit(owner, operationId)
  if (!actual || actual.snapshotId !== receipt.snapshotId) throw Error('The committed replacement could not be verified.')
  await refreshRegisteredTextReplacementStoresV1(preview.scope, preview.request.worldGroupId).catch(() => undefined)
  return actual
}
