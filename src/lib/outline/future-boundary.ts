import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { RegisteredContextError } from '../../i18n/registered-context-error'
import { db } from '../db/schema'
import { normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import type { Chapter, OutlineNode, WorkspaceScope } from '../types'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import type { OutlineGenerationRequest } from './generation-request'

function sameWorldGroup(row: OutlineNode, worldGroupId: number | null): boolean {
  return (row.worldGroupId ?? null) === worldGroupId
}

function descendantIds(rows: readonly OutlineNode[], rootId: number): Set<number> {
  const result = new Set<number>([rootId])
  let changed = true
  while (changed) {
    changed = false
    for (const row of rows) {
      if (row.id == null || row.parentId == null || result.has(row.id) || !result.has(row.parentId)) continue
      result.add(row.id)
      changed = true
    }
  }
  return result
}

/**
 * A point rewrite is legal only inside the unwritten future. Batch generation
 * appends new nodes and therefore does not alter the protected written region.
 */
export async function assertOutlineRequestTargetsUnwrittenFutureV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  request: OutlineGenerationRequest
}, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<void> {
  if (input.request.kind === 'volumes' || input.request.kind === 'chapters') return
  const targetId = input.request.kind === 'single-volume'
    ? input.request.volumeId
    : input.request.chapterId
  const target = await db.outlineNodes.get(targetId)
  if (!target
    || !await assertRecordInScope(input.scope, 'outlineNodes', target, { owner: 'work' })
    || !sameWorldGroup(target, input.worldGroupId)) {
    throw new RegisteredContextError(t, 'errorFutureOutlineTarget')
  }
  const outlines = (await readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' }))
    .filter(row => sameWorldGroup(row, input.worldGroupId))
  const protectedOutlineIds = input.request.kind === 'single-volume'
    ? descendantIds(outlines, targetId)
    : new Set([targetId])
  const written = (await readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' }))
    .find(chapter => (
      protectedOutlineIds.has(chapter.outlineNodeId)
      && normalizeChapterText(chapter.content).length > 0
    ))
  if (written) {
    throw written.title
      ? new RegisteredContextError(t, 'errorFutureOutlineWrittenTitle', { title: written.title })
      : new RegisteredContextError(t, 'errorFutureOutlineWrittenFallback', { id: String(written.id ?? '?') })
  }
}

/** Detail planning may only target a chapter whose prose has not been written. */
export async function assertDetailedOutlineTargetsUnwrittenFutureV1(input: {
  scope: WorkspaceScope
  worldGroupId: number | null
  outlineNodeId: number
}, t: RegisteredContextTranslator = translateRegisteredContextSource): Promise<void> {
  const target = await db.outlineNodes.get(input.outlineNodeId)
  if (!target
    || target.type !== 'chapter'
    || !await assertRecordInScope(input.scope, 'outlineNodes', target, { owner: 'work' })
    || !sameWorldGroup(target, input.worldGroupId)) {
    throw new RegisteredContextError(t, 'errorFutureDetailTarget')
  }
  const written = (await readOwnedRows<Chapter>(input.scope, 'chapters', { owner: 'work' }))
    .find(chapter => (
      chapter.outlineNodeId === input.outlineNodeId
      && normalizeChapterText(chapter.content).length > 0
    ))
  if (written) {
    throw written.title
      ? new RegisteredContextError(t, 'errorFutureDetailWrittenTitle', { title: written.title })
      : new RegisteredContextError(t, 'errorFutureDetailWrittenFallback', { id: String(written.id ?? '?') })
  }
}
