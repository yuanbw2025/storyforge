import gold from '../fixtures/i18n/history-generation-legacy-v1.json'
import { allocateHistoryEventDraftIdsV1, parseHistoryEventCreationRequestV1, copyHistoryEventCandidatesV1, parseHistoryEventCandidatesV1, assertSelectedHistoryEventsCompleteV1 } from '../../src/lib/history/event-creation-contract'
import { parseHistoryEventCreationSnapshotV1 } from '../../src/lib/history/event-creation-adoption'
import { copyHistoryKeywordDraftSetV1, createHistoryKeywordDraftV1, selectHistoryKeywordDraftV1, deleteHistoryKeywordDraftV1 } from '../../src/lib/history/keyword-drafts'
import { allocateHistoryKeywordSuggestionIdsV1, parseHistoryKeywordSuggestionRequestV1, copyHistoryKeywordSuggestionsV1, parseHistoryKeywordSuggestionsV1, parseHistoryKeywordSuggestionsSnapshotV1, assertHistoryKeywordSuggestionsSelectedV1 } from '../../src/lib/history/keyword-suggestions'
import { parseHistoryKeywordContentRequestV1, copyHistoryKeywordContentV1, parseHistoryKeywordContentV1, parseHistoryKeywordContentSnapshotV1, assertHistoryKeywordContentSelectedV1 } from '../../src/lib/history/keyword-content'
import { parseHistoryKeywordRefineRequestV1, parseHistoryKeywordRefineSnapshotV1, parseHistoryKeywordRefineCandidateV1, assertHistoryKeywordRefineSelectedV1 } from '../../src/lib/history/keyword-refine'

/** Independent invalid inputs for the real public parsers. Original positive
 * snapshots predate the migration; these cases never copy guard predicates. */
export function historyCandidateErrorCasesV1(): Array<[string, () => unknown]> {
  const old = (module: string) => structuredClone(gold.rows.find(row => row.moduleKey === module)!.snapshot)
  const event = parseHistoryEventCreationSnapshotV1(old('history.timeline'))
  const refinement = parseHistoryEventCreationSnapshotV1(old('history.event-refine'))
  const suggestions = parseHistoryKeywordSuggestionsSnapshotV1(old('history.keyword-suggestions'))
  const content = parseHistoryKeywordContentSnapshotV1(old('history.keyword-content'))
  const refine = parseHistoryKeywordRefineSnapshotV1(old('history.keyword-refine'))
  const draft = { ...createHistoryKeywordDraftV1('Original author draft'), draftId: suggestions.request.draftIds[0] }
  const drafts = { version: 1 as const, drafts: [draft] }
  const eventRow = { draftId: event.request.draftIds[0], title: 'Original title', era: 'custom', date: 'Before the flood', description: 'Original text', impact: '' }
  const candidate = { version: 1 as const, events: [eventRow], selectedIds: [] as string[] }
  const suggestion = { draftId: suggestions.request.draftIds[0], keyword: 'Original keyword', category: 'culture' as const, era: 'custom', reason: 'Original reason' }
  const suggestionCandidate = { version: 1 as const, suggestions: [suggestion], selectedIds: [] as string[] }
  const target = content.request.targets[0]
  const values = Object.fromEntries(target.fields.map(field => [field, 'Original value']))
  const contentCandidate = { version: 1 as const, patches: [{ draftId: target.draftId, values }] }
  return [
    ['event-count-zero', () => allocateHistoryEventDraftIdsV1(0)],
    ['event-count-fraction', () => allocateHistoryEventDraftIdsV1(1.5)],
    ['event-count-limit', () => allocateHistoryEventDraftIdsV1(1001)],
    ['event-request-mode', () => parseHistoryEventCreationRequestV1({ ...event.request, mode: 'unknown' })],
    ['event-request-duplicate-id', () => parseHistoryEventCreationRequestV1({ ...event.request, draftIds: [event.request.draftIds[0], event.request.draftIds[0]] })],
    ['event-request-bridge', () => parseHistoryEventCreationRequestV1({ ...event.request, mode: 'bridge', anchorIds: [1, 1] })],
    ['event-request-refine', () => parseHistoryEventCreationRequestV1({ ...refinement.request, fields: [] })],
    ['event-json', () => parseHistoryEventCandidatesV1('{original', event.request)],
    ['event-candidate-version', () => copyHistoryEventCandidatesV1({ ...candidate, version: 2 }, event.request)],
    ['event-candidate-identity', () => copyHistoryEventCandidatesV1({ ...candidate, events: [{ ...eventRow, draftId: 'foreign' }] }, event.request)],
    ['event-candidate-text', () => copyHistoryEventCandidatesV1({ ...candidate, events: [{ ...eventRow, description: false }] }, event.request)],
    ['event-candidate-selection', () => copyHistoryEventCandidatesV1({ ...candidate, selectedIds: ['foreign'] }, event.request)],
    ['event-none-selected', () => assertSelectedHistoryEventsCompleteV1(candidate, event.request)],
    ['event-selected-incomplete', () => assertSelectedHistoryEventsCompleteV1({ ...candidate, events: [{ ...eventRow, title: '' }], selectedIds: [eventRow.draftId] }, event.request)],
    ['event-snapshot-hash', () => parseHistoryEventCreationSnapshotV1({ ...event, baselineHash: 'invalid' })],
    ['event-snapshot-record', () => parseHistoryEventCreationSnapshotV1({ ...event, baseline: { ...event.baseline, events: [null] } })],
    ['event-snapshot-owner', () => parseHistoryEventCreationSnapshotV1({ ...event, baseline: { ...event.baseline, events: [{ ...event.baseline.events[0], worldId: 999 }] } })],
    ['event-snapshot-reused-id', () => parseHistoryEventCreationSnapshotV1({ ...event, baseline: { ...event.baseline, events: [{ ...event.baseline.events[0], ragDocumentId: event.request.draftIds[0] }] } })],
    ['event-snapshot-refine-target', () => parseHistoryEventCreationSnapshotV1({ ...refinement, baseline: { ...refinement.baseline, events: [] } })],
    ['event-snapshot-bridge-anchors', () => parseHistoryEventCreationSnapshotV1({ ...event, request: { ...event.request, mode: 'bridge', anchorIds: [998, 999] } })],
    ['event-snapshot-from-empty', () => parseHistoryEventCreationSnapshotV1({ ...event, request: { ...event.request, mode: 'from-empty' } })],
    ['draft-set-version', () => copyHistoryKeywordDraftSetV1({ ...drafts, version: 2 })],
    ['draft-identity', () => copyHistoryKeywordDraftSetV1({ ...drafts, drafts: [{ ...draft, draftId: 'foreign' }] })],
    ['draft-identity-duplicate', () => copyHistoryKeywordDraftSetV1({ ...drafts, drafts: [draft, draft] })],
    ['draft-category', () => copyHistoryKeywordDraftSetV1({ ...drafts, drafts: [{ ...draft, category: 'unknown' }] })],
    ['draft-text-state', () => copyHistoryKeywordDraftSetV1({ ...drafts, drafts: [{ ...draft, selected: true, deleted: true }] })],
    ['draft-select-missing', () => selectHistoryKeywordDraftV1(drafts, 'missing', true)],
    ['draft-delete-missing', () => deleteHistoryKeywordDraftV1(drafts, 'missing', true)],
    ['suggestion-count', () => allocateHistoryKeywordSuggestionIdsV1(0)],
    ['suggestion-request-identity', () => parseHistoryKeywordSuggestionRequestV1({ draftIds: ['foreign'] })],
    ['suggestion-json', () => parseHistoryKeywordSuggestionsV1('{original', suggestions.request)],
    ['suggestion-version', () => copyHistoryKeywordSuggestionsV1({ ...suggestionCandidate, version: 2 }, suggestions.request)],
    ['suggestion-identity', () => copyHistoryKeywordSuggestionsV1({ ...suggestionCandidate, suggestions: [{ ...suggestion, draftId: 'foreign' }] }, suggestions.request)],
    ['suggestion-fields', () => copyHistoryKeywordSuggestionsV1({ ...suggestionCandidate, suggestions: [{ ...suggestion, category: 'unknown' }] }, suggestions.request)],
    ['suggestion-selection', () => copyHistoryKeywordSuggestionsV1({ ...suggestionCandidate, selectedIds: ['foreign'] }, suggestions.request)],
    ['suggestion-snapshot', () => parseHistoryKeywordSuggestionsSnapshotV1({ ...suggestions, baselineHash: 'invalid' })],
    ['suggestion-reused-draft', () => parseHistoryKeywordSuggestionsSnapshotV1({ ...suggestions, baseline: { ...suggestions.baseline, value: drafts } })],
    ['suggestion-none-selected', () => assertHistoryKeywordSuggestionsSelectedV1(suggestionCandidate)],
    ['suggestion-selected-name', () => assertHistoryKeywordSuggestionsSelectedV1({ ...suggestionCandidate, suggestions: [{ ...suggestion, keyword: '' }], selectedIds: [suggestion.draftId] })],
    ['content-request-mode', () => parseHistoryKeywordContentRequestV1({ ...content.request, mode: 'unknown' })],
    ['content-request-fields', () => parseHistoryKeywordContentRequestV1({ ...content.request, targets: [{ ...target, fields: [] }] })],
    ['content-request-duplicate', () => parseHistoryKeywordContentRequestV1({ ...content.request, targets: [target, target] })],
    ['content-json', () => parseHistoryKeywordContentV1('{original', content.request)],
    ['content-version', () => copyHistoryKeywordContentV1({ ...contentCandidate, version: 2 }, content.request)],
    ['content-identity', () => copyHistoryKeywordContentV1({ ...contentCandidate, patches: [{ draftId: 'foreign', values }] }, content.request)],
    ['content-fields', () => copyHistoryKeywordContentV1({ ...contentCandidate, patches: [{ draftId: target.draftId, values: Object.fromEntries(target.fields.map(field => [field, false])) }] }, content.request)],
    ['content-selection-type', () => copyHistoryKeywordContentV1({ ...contentCandidate, selectedTargets: false }, content.request)],
    ['content-selection-field', () => copyHistoryKeywordContentV1({ ...contentCandidate, selectedTargets: [{ draftId: target.draftId, fields: ['description'] }] }, content.request)],
    ['content-snapshot', () => parseHistoryKeywordContentSnapshotV1({ ...content, baselineHash: 'invalid' })],
    ['content-none-selected', () => assertHistoryKeywordContentSelectedV1(contentCandidate)],
    ['refine-request-target', () => parseHistoryKeywordRefineRequestV1({ ...refine.request, keywordId: 0 })],
    ['refine-request-fields', () => parseHistoryKeywordRefineRequestV1({ ...refine.request, fields: [] })],
    ['refine-json', () => parseHistoryKeywordRefineCandidateV1('{original', refine.request)],
    ['refine-fields', () => parseHistoryKeywordRefineCandidateV1(JSON.stringify({ version: 1, values: { description: false } }), refine.request)],
    ['refine-selected-field', () => parseHistoryKeywordRefineCandidateV1(JSON.stringify({ version: 1, values: { description: 'Original' }, selectedFields: ['location'] }), refine.request)],
    ['refine-snapshot', () => parseHistoryKeywordRefineSnapshotV1({ ...refine, baselineHash: 'invalid' })],
    ['refine-snapshot-owner', () => parseHistoryKeywordRefineSnapshotV1({ ...refine, baseline: { ...refine.baseline, worldId: 999 } })],
    ['refine-none-selected', () => assertHistoryKeywordRefineSelectedV1({ version: 1, values: { description: 'Original' } })],
  ]
}
