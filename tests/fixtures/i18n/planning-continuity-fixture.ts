import { db } from '../../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../../helpers/current-workspace'
import { stampNewRecord } from '../../../src/lib/workspace/scope'
import { CHAPTER_TEXT_NORMALIZATION_VERSION, hashChapterText, normalizeChapterText } from '../../../src/lib/ai/chapter-memory/text-normalization'
import { loadChapterPlanSnapshot } from '../../../src/lib/ai/chapter-memory/plan-reconciliation'
import type { ChapterContinuityHandoff, DetailedOutline } from '../../../src/lib/types'

export const PLANNING_CONTINUITY_SOURCES = ['chapterOutline', 'adjacentChapterOutlines', 'existingVolumeOutlines', 'detailedOutline', 'previousChapterEnding', 'chapterContinuityHandoff', 'previousPlanReconciliation', 'recentChapterSummaries'] as const

/** Synthetic current-schema data; hashes establish derived-memory freshness,
 * never real-model or literary quality. Canonical order contradicts Chapter.order. */
export async function seedPlanningContinuityFixture(mode: 'cross' | 'same' | 'default' = 'cross') {
  const { scope } = await seedCurrentWorkspace('Synthetic planning context', { genres: ['realism'], enableMultiWorld: mode !== 'default' })
  const now = Date.now()
  const addGroup = (name: string, order: number) => db.worldGroups.add(stampNewRecord(scope, 'worldGroups', { projectId: scope.projectId, name, description: '', type: 'primary', order, createdAt: now, updatedAt: now }, { owner: 'world' }))
  const a = mode === 'default' ? null : await addGroup('Original A', 0), b = mode === 'cross' ? await addGroup('Original B', 1) : a
  const volume = (title: string, summary: string, order: number, worldGroupId: number | null) => db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, parentId: null, type: 'volume', title, summary, worldGroupId, order, createdAt: now, updatedAt: now }, { owner: 'work' }))
  const volumes = [await volume('Early volume', '', 0, a), await volume('Middle volume', 'Original volume summary', 1, b), await volume('Current volume', 'Original current volume summary', 2, a)]
  const create = async (parentId: number, order: number, title: string, summary: string, body: string, staleOrder: number) => {
    const outlineNodeId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, parentId, type: 'chapter', title, summary, order, createdAt: now, updatedAt: now }, { owner: 'work' }))
    const content = `<p>${body}</p>`, chapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId, title, content, wordCount: body.length, status: 'draft', order: staleOrder, notes: '', createdAt: now, updatedAt: now }, { owner: 'work' }))
    return { chapterId, outlineNodeId, content }
  }
  const older = await create(volumes[0], 0, 'Earlier original', '', 'Earlier original action.', 999)
  const previous = await create(volumes[1], 0, 'Prior original 😀', 'Original prior plan', 'Original {body} 😀 action accepted.', 100)
  const current = await create(volumes[2], 0, 'Current {title}', 'Original current chapter plan', 'Current original body.', 0)
  const nextOutlineId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, parentId: volumes[2], type: 'chapter', title: 'Next original', summary: '', order: 1, createdAt: now, updatedAt: now }, { owner: 'work' }))
  for (const row of [older, previous]) {
    await db.chapters.update(row.chapterId, { summary: row === older ? 'Earlier original summary.' : 'Prior original summary.', summarySourceTextHash: await hashChapterText(row.content), summaryTextNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION })
  }
  const sourceTextHash = await hashChapterText(previous.content), quote = normalizeChapterText(previous.content)
  const handoff: ChapterContinuityHandoff = { chapterId: previous.chapterId, sourceTextHash, schemaVersion: 1, extractorVersion: 'synthetic-i18n-v1', textNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION, finalScene: { location: 'Original room', storyTime: 'Original evening', activeCharacters: ['Alice', 'Béatrice'], lastAction: 'Original {action} <tag> 😀' }, stateChanges: ['Original state A', 'Original state B'], knowledgeChanges: ['Original belief'], commitments: ['Original promise'], openLoops: ['Original open thread'], immediateNextIntent: 'Original next intent', evidenceQuotes: [{ quote, startOffset: 0, endOffset: quote.length }], generatedAt: now }
  await db.chapters.update(previous.chapterId, { continuityHandoff: handoff })
  const detail: Omit<DetailedOutline, 'id'> = { projectId: scope.projectId, outlineNodeId: current.outlineNodeId, openingHook: 'Original opening', endingCliffhanger: 'Original ending', sceneLocation: 'Original global location', prohibitions: ['Original {rule} A', 'Original rule B'], scenes: [
    { sceneId: 'scene-one', title: 'Original scene 😀', summary: 'Original {summary}', characterIds: [], location: 'Original location', conflict: 'Original conflict', pace: 'slow', estimatedWords: 120, notes: 'Original author note', entryState: 'Original entry', goal: 'Original goal', keyChoice: 'Original choice', outcome: 'Original outcome', exitState: 'Original exit', sceneFunction: 'Original expectation' },
    { sceneId: 'scene-two', title: '', summary: 'Original quiet pause', characterIds: [], location: '', conflict: '', pace: 'medium', estimatedWords: 0, notes: ' ' },
  ], createdAt: now, updatedAt: now }
  const detailId = await db.detailedOutlines.add(stampNewRecord(scope, 'detailedOutlines', detail, { owner: 'work' }))
  const plan = await loadChapterPlanSnapshot(scope.projectId, previous.chapterId, scope)
  const item = (text: string) => ({ text, evidenceQuotes: handoff.evidenceQuotes })
  await db.chapters.update(previous.chapterId, { planReconciliation: { chapterId: previous.chapterId, sourceTextHash, planSourceHash: plan.planSourceHash, schemaVersion: 1, extractorVersion: 'synthetic-i18n-v1', textNormalizationVersion: CHAPTER_TEXT_NORMALIZATION_VERSION, completedGoals: [item('Original completed goal')], unfinishedGoals: [item('Original unfinished goal')], deviations: [item('Original deviation')], newConstraints: [item('Original new constraint')], nextChapterImpacts: [item('Original next impact')], reviewStatus: mode === 'same' ? 'confirmed-constraint' : 'pending', confirmedActualProgress: 'Original confirmed progress', generatedAt: now } })
  return { scope, mode, worldGroupId: a, groupIds: { a, b }, volumes, older, previous, current, nextOutlineId, detailId, detail, handoff, plan }
}
