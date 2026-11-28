import { db } from '../../../src/lib/db/schema'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { CHAPTER_TEXT_NORMALIZATION_VERSION, hashChapterText, normalizeChapterText } from '../../../src/lib/ai/chapter-memory/text-normalization'
import { seedPlanningContinuityFixture } from './planning-continuity-fixture'

/** Isolated authored data covering the existing analysis/progress branches.
 * Expected old outputs are captured before changing any source reader. */
export async function seedWrittenProgressFixture(mode: 'normal' | 'caps' = 'normal') {
  const f = await seedPlanningContinuityFixture('default'), scope = f.scope
  const now = Date.now()
  const addNode = (parentId: number | null, type: 'volume' | 'arc' | 'storyBlock' | 'chapter', title: string, summary: string, order: number, worldGroupId: number | null = null) => db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, parentId, type, title, summary, order, worldGroupId, createdAt: now, updatedAt: now }, { owner: 'work' }))
  const arcId = await addNode(f.volumes[2], 'arc', 'Original arc 😀', 'Original arc summary', 1)
  const blockId = await addNode(arcId, 'storyBlock', 'Original block', 'Original block summary', 0)
  const addChapter = async (title: string, body: string, order: number, parentId = blockId, worldGroupId: number | null = null) => {
    const outlineNodeId = await addNode(parentId, 'chapter', title, `Original outline for ${title}`, order, worldGroupId)
    const chapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId, title, content: `<p>${body}</p>`, wordCount: 1, status: 'draft', order: 200-order, notes: '', createdAt: now, updatedAt: now }, { owner: 'work' }))
    return { chapterId, outlineNodeId }
  }
  const verified = await addChapter('Verified {title}', 'Original verified body 😀.', 0)
  const verifiedChapter = (await db.chapters.get(verified.chapterId))!, quote = normalizeChapterText(verifiedChapter.content)
  const handoff = { ...f.handoff, chapterId: verified.chapterId, sourceTextHash: await hashChapterText(verifiedChapter.content), evidenceQuotes: [{ quote, startOffset: 0, endOffset: quote.length }] }
  await db.chapters.update(verified.chapterId, { summary: '  Original verified summary 😀  ', summarySourceTextHash: await hashChapterText(verifiedChapter.content), summaryTextNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION, continuityHandoff: handoff })
  const stale = await addChapter('Stale memory', 'Original stale-body revision.', 1)
  const plan = (await db.chapters.get(f.previous.chapterId))!.planReconciliation!
  await db.chapters.update(stale.chapterId, { summary: 'Stale summary must not be used', summarySourceTextHash: '0'.repeat(64), summaryTextNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION, continuityHandoff: { ...handoff, chapterId: stale.chapterId, sourceTextHash: '0'.repeat(64) }, planReconciliation: { ...plan, chapterId: stale.chapterId, confirmedActualProgress: '', deviations: Array.from({ length: 7 }, (_, i) => ({ text: `Original deviation ${i+1}`, evidenceQuotes: [] })), newConstraints: [{ text: 'Original capped constraint', evidenceQuotes: [] }], nextChapterImpacts: [{ text: 'Original capped impact', evidenceQuotes: [] }] } })
  const excerpt = await addChapter('Long original excerpt', 'Original beginning '+ 'Middle '.repeat(100)+' Original ending', 2)
  const empty = await addChapter('Empty body', ' ', 3)
  const groupId = await db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, name: 'Other original world', description: '', type: 'primary', order: 1, createdAt: now, updatedAt: now }, { owner: 'world' }))
  const otherVolumeId = await addNode(null, 'volume', 'Excluded other volume', 'Excluded other summary', 9, groupId)
  const other = await addChapter('Excluded other chapter', 'EXCLUDED_OTHER_WORLD_BODY', 0, otherVolumeId, groupId)
  const capped = []
  if (mode === 'caps') for (let i = 0; i < 45; i++) capped.push(await addChapter(`Cap chapter ${i+1}`, `CAP_${i+1}_`+'x'.repeat(3200), i+4))
  return { ...f, mode, arcId, blockId, verified, stale, excerpt, empty, groupId, otherVolumeId, other, capped }
}

export const WRITTEN_PROGRESS_SOURCES = ['outlineSummaries', 'writtenChapters', 'writtenChapterProgress'] as const
