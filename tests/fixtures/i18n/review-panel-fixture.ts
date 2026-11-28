import type ReviewPanel from '../../../src/components/editor/ReviewPanel'
import type { ConsistencyAgentRun } from '../../../src/lib/agent/consistency-agent'
import { makeQualityViewFixture } from './quality-view-fixture'

/** Display data only; these records are not governed adoption receipts. */
export function makeReviewPanelFixture() {
  const base = makeQualityViewFixture()
  const props: Parameters<typeof ReviewPanel>[0] = {
    projectId: 1, chapterId: 1, outlineNodeId: 1, worldGroupId: null,
    chapterContent: base.chapterText, chapterTitle: 'Permission',
    worldContext: '', characterContext: '', prevChapterSummary: '', nextChapterSummary: '', foreshadowContext: '', stateContext: '',
    onClose: () => undefined,
  }
  return { ...base, props }
}

export function makeConsistencyDisplayRun(projectId = 1, chapterId = 1, worldGroupId: number | null = null): ConsistencyAgentRun {
  return {
    candidate: {
      version: 1, type: 'synthetic-display-only', projectId, chapterId, worldGroupId, mode: 'deep',
      context: { included: ['chapterOutline'], omitted: ['other'], trimmed: ['worldRules'], truncated: [], citationIndexHash: 'c'.repeat(64), inputTokens: 12345, inputBudget: 64000 },
      budget: { profile: 'balanced', calls: 2, maxCalls: 7, usedTokens: 12345, maxTokens: 160000, canonRetries: 0, maxCanonRetries: 1 },
      findings: [
        { category: 'A synthetic consistency observation.', severity: 'hard', quote: 'They checked the permission.', reason: 'The prerequisite needs confirmation.', suggestion: 'Check the actual prerequisite.', citationWarning: true,
          evidence: (['chapter', 'canon', 'observation', 'summary'] as const).map((sourceType, index) => ({ sourceType, sourceId: 10000 + index, quote: 'An exact original source quotation.', ...(index === 3 ? {} : { position: { sourceKey: 'currentChapter', versionHash: 'd'.repeat(64), start: 0, end: 27 }, ...(index === 0 ? { anchorId: 'p1' } : {}) }) })),
        },
        { category: 'Another original observation.', severity: 'risk', quote: 'A trusted note.', reason: 'A possible ambiguity.', evidence: [] },
        { category: 'An unresolved original observation.', severity: 'unknown', quote: 'A trusted note.', reason: 'More evidence is needed.', evidence: [] },
      ],
    },
  } as unknown as ConsistencyAgentRun
}
