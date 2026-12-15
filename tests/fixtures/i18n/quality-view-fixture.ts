import type { DurableQualityReviewV1 } from '../../../src/lib/agent/run/quality-review-durable'
import type { QualityRevisionViewV1 } from '../../../src/lib/agent/run/quality-revision-durable'

/** Synthetic display fixture only. It is not a valid adoption/evidence receipt. */
export function makeQualityViewFixture(surface = 'ready') {
  const chapterText = 'They checked the permission.\nA trusted note.'
  const report = {
    version: 1, type: 'whole-chapter-quality-review', mode: 'quality', targetTextHash: 'a'.repeat(64),
    summary: 'A synthetic editorial observation.', strengths: ['A concrete action remains.'],
    coverage: { kind: 'whole-input', start: 0, end: chapterText.length, utf16Length: chapterText.length, paragraphs: 2, requestHash: 'b'.repeat(64) },
    reviewer: { provider: 'custom', model: 'synthetic-reviewer', promptVersion: 'whole-chapter-quality-review-v12', correlatedJudge: false, generatorIdentity: null, settings: {} },
    issues: [{ id: 'issue.1', dimension: 'causality', confidence: 'uncertain', quote: 'They checked the permission.', start: 0, end: 28, paragraph: 1, reason: 'The original premise needs confirmation.', suggestion: 'Ask the author to confirm the premise.' }],
    createdAt: 1, artifactHash: 'c'.repeat(64),
  }
  const outcomes = (['improved', 'unchanged', 'uncertain'] as const).map((status, index) => ({ issueId: `issue.${index + 1}`, status, quote: 'A trusted note.', start: 29, end: 44, reason: 'A synthetic recheck observation.' }))
  const result = { report, runId: 1, current: true, messages: [], authorRequest: 'Preserve the uncertainty.' } as unknown as DurableQualityReviewV1
  const view = {
    runId: 2, state: 'awaiting_confirmation', current: true,
    draft: {
      version: 'quality-revision-draft-v1',
      plan: { protectedQuotes: ['A trusted note.'], authorRequest: 'Keep the protected text.', allowedSpans: [], issueIds: ['issue.1'] },
      sourceHtml: '<p>They checked the permission.</p><p>A trusted note.</p>', contentHtml: '<p>They waited.</p><p>A trusted note.</p>', outputText: 'They waited.\nA trusted note.', rawPatches: '[]',
    },
    candidate: { qualityRevision: { recheck: { outcomes, review: { issues: report.issues } } } },
  } as unknown as QualityRevisionViewV1
  if (surface === 'missing') { view.protectionError = '修订稿缺少受保护原句，不能采纳。'; view.draft.outputText = 'They waited.'; view.current = false }
  if (surface === 'duplicate') { view.protectionError = '修订稿重复附加受保护原句，不能采纳。'; view.draft.outputText += '\nA trusted note.'; view.current = false }
  if (surface === 'blocked') { view.protectionError = 'NATIVE_EXACT 原始保护诊断'; view.current = false }
  if (surface === 'stale') { view.current = false; result.current = false }
  if (surface === 'incomplete') { view.state = 'failed'; view.candidate = null }
  if (surface === 'adopted') view.state = 'completed'
  if (surface === 'rejected') view.state = 'cancelled'
  return { chapterText, result, view }
}
