import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useStoryTimelineStore, type StoryTimelineWriteAuthority } from '../../stores/story-timeline'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { StoryTimelineEvent } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { describeMcpRegisteredCascade, readMcpRegisteredCascade, verifyMcpRegisteredCascade, type McpCascadeReview } from './registered-cascade'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_work_story_timeline_list']
type Read = McpToolArguments['storyforge_work_story_timeline_read']
type Write = McpToolArguments['storyforge_work_story_timeline_write']
type Saved = StoryTimelineEvent & { id: number }

export type StoryTimelineReview = { title: string; action: Write['change']['action'] | 'read'; before?: object; after?: object;
  chapter?: { id: number; title: string }; affected?: McpCascadeReview }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_b4f7bcc28b36fc932d14fe84', 'The native story timeline item or chapter changed. Read the latest revision.'))
const defaultEvent = { get title() { return getProjectCopy().text('/source_88d5015d1ac60b732648d324') }, importance: 2 }

async function timelineRows(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return (await readOwnedRows<StoryTimelineEvent>(owner.scope, 'storyTimelineEvents', { owner: 'work' }))
    .filter((row): row is Saved => row.id !== undefined).sort((left, right) => left.order - right.order || left.id - right.id)
}

async function requireEvent(owner: Owner, id: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const row = await db.storyTimelineEvents.get(id)
  if (!row || !await assertRecordInScope(owner.scope, 'storyTimelineEvents', row, { owner: 'work' })) throw mcpUnavailable()
  return { ...row, id }
}

async function sourceChapter(owner: Owner, chapterId?: number | null) {
  if (chapterId == null) return undefined
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(owner.scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
  return { id: chapterId, title: chapter.title }
}

export async function listMcpStoryTimeline(owner: Owner, input: List) {
  const rows = await timelineRows(owner)
  if (input.chapterId !== undefined) await sourceChapter(owner, input.chapterId)
  const after = input.afterEventId === undefined ? -1 : rows.findIndex(row => row.id === input.afterEventId)
  if (input.afterEventId !== undefined && after === -1) throw mcpUnavailable()
  const matching = rows.slice(after + 1).filter(row => input.chapterId === undefined || row.chapterId === input.chapterId)
  const page = matching.slice(0, 40)
  return { expectedRevision: await hashCanonicalValue(rows), nextAfterEventId: matching.length > page.length ? page[page.length - 1].id : null,
    events: await Promise.all(page.map(async row => ({ eventId: row.id, title: row.title, storyTime: row.storyTime, importance: row.importance,
      order: row.order, chapterId: row.chapterId ?? null, chapterTitle: row.chapterTitle, expectedRevision: await hashCanonicalValue(row) }))) }
}

export async function readMcpStoryTimelineEvent(owner: Owner, input: Pick<Read, 'eventId' | 'expectedRevision'>) {
  const row = await requireEvent(owner, input.eventId)
  if (await hashCanonicalValue(row) !== input.expectedRevision) throw changed()
  const review: StoryTimelineReview = { title: row.title, action: 'read' }
  return { row, review }
}

export async function previewMcpStoryTimelineChange(owner: Owner, input: Write) {
  const { change, expectedRevision } = input
  const baseline = change.action === 'create' ? await timelineRows(owner) : await requireEvent(owner, change.eventId)
  if (await hashCanonicalValue(baseline) !== expectedRevision) throw changed()
  const old = Array.isArray(baseline) ? undefined : baseline
  const fields = change.action === 'remove' ? undefined : change.fields
  const chapter = await sourceChapter(owner, fields?.chapterId)
  const patch = fields && {
    ...(Array.isArray(baseline) && { ...defaultEvent, order: baseline.length }),
    ...fields, ...(fields.chapterId !== undefined && { chapterTitle: chapter?.title ?? '' }),
  }
  const cascade = change.action === 'remove' ? await readMcpRegisteredCascade(owner.scope, 'storyTimelineEvents', change.eventId) : []
  const review: StoryTimelineReview = { action: change.action, title: patch?.title ?? old?.title ?? defaultEvent.title, chapter,
    before: old && (patch ? Object.fromEntries(Object.keys(patch).map(key => [key, Reflect.get(old, key)])) : { storyTime: old.storyTime, description: old.description }),
    after: patch, ...(change.action === 'remove' && { affected: describeMcpRegisteredCascade(cascade) }) }
  return { old, patch, cascade, review, approvalHash: await hashCanonicalValue({ expectedRevision, chapter, cascade }) }
}

export async function recoverMcpStoryTimelineChange(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.storyTimelineChange
  return saved && proof ? { changed: true, ...saved, expectedRevision: proof.receipt.postStateHash,
    snapshotId: proof.snapshotId, path: workPath(owner, 'story-timeline') } : undefined
}

export async function writeMcpStoryTimeline(owner: Owner, auth: McpAuthorization, input: Write, operationId: string, approvalHash: string) {
  const plan = await previewMcpStoryTimelineChange(owner, input)
  if (plan.approvalHash !== approvalHash) throw changed()
  const { change } = input
  if (plan.old && plan.patch && Object.entries(plan.patch).every(([key, value]) => Reflect.get(plan.old!, key) === value)) {
    return { changed: false, eventId: plan.old.id, expectedRevision: input.expectedRevision, path: workPath(owner, 'story-timeline') }
  }
  const { scope } = owner
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_1b7eac383706350ad7ce0b34'), 'manual', owner.project.workspaceUid, { assertCommitAuthority })
  const authority: StoryTimelineWriteAuthority = {
    scope,
    assertCurrent: async () => {
      await assertCommitAuthority()
      const baseline = change.action === 'create' ? await timelineRows(owner) : await requireEvent(owner, change.eventId)
      const expectedRevision = await Dexie.waitFor(hashCanonicalValue(baseline))
      const chapter = await sourceChapter(owner, plan.patch?.chapterId)
      const cascade = change.action === 'remove' ? await readMcpRegisteredCascade(scope, 'storyTimelineEvents', change.eventId) : []
      if (await Dexie.waitFor(hashCanonicalValue({ expectedRevision, chapter, cascade })) !== approvalHash) throw changed()
    },
    record: async row => {
      const actual = await db.storyTimelineEvents.get(row.id)
      if (change.action === 'remove' ? actual !== undefined : !actual || !await assertRecordInScope(scope, 'storyTimelineEvents', actual, { owner: 'work' }) ||
        Object.entries(plan.patch ?? {}).some(([key, value]) => Reflect.get(actual, key) !== value)) {
        throw new ProjectCopyError('/source_a8bd49a6cb4ff846e662718f', 'The original story timeline result could not be verified.')
      }
      const affected = await verifyMcpRegisteredCascade(plan.cascade)
      const postStateHash = await Dexie.waitFor(hashCanonicalValue(actual ?? { removedEventId: row.id, affected }))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1 + affected.length, changeCount: 1, postStateHash,
        storyTimelineChange: { action: change.action, eventId: row.id,
          ...(change.action === 'remove' && { affected: affected.map(({ table, id, action }) => ({ table, id, action })) }) } })
    },
  }
  const store = useStoryTimelineStore.getState()
  if (change.action === 'create') await store.addEvent({ ...defaultEvent, order: 0, ...plan.patch, projectId: scope.projectId }, scope, authority)
  else if (change.action === 'edit') await store.updateEvent(change.eventId, plan.patch!, authority)
  else await store.deleteEvent(change.eventId, authority)
  const result = await recoverMcpStoryTimelineChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_75e4dbdfe67213aad87b0562', 'The original story timeline receipt could not be verified.')
  return result
}
