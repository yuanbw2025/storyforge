import gold from '../fixtures/i18n/history-generation-legacy-v1.json'
import { parseHistoryTextRequestV1, parseHistoryTextSnapshotV1, parseHistoryTextCandidateV1, parseHistoryJointTextCandidateV1, assertHistoryTextCandidateReadyV1, prepareHistoryTextCopilotV1 } from '../../src/lib/agent/history-text-copilot'
import { prepareHistoryEventsCopilotV1 } from '../../src/lib/agent/history-events-copilot'
import { prepareHistoryKeywordSuggestionsCopilotV1 } from '../../src/lib/agent/history-keyword-suggestions-copilot'
import { prepareHistoryKeywordContentCopilotV1 } from '../../src/lib/agent/history-keyword-content-copilot'
import { prepareHistoryKeywordRefineCopilotV1 } from '../../src/lib/agent/history-keyword-refine-copilot'
import { adopt } from '../../src/lib/registry/adopt'
import type { AdoptInput } from '../../src/lib/registry/types'
import { parseHistoryEventCreationRequestV1 } from '../../src/lib/history/event-creation-contract'
import { parseHistoryKeywordSuggestionRequestV1 } from '../../src/lib/history/keyword-suggestions'
import { parseHistoryKeywordContentRequestV1 } from '../../src/lib/history/keyword-content'
import { parseHistoryKeywordRefineRequestV1 } from '../../src/lib/history/keyword-refine'

/** Malformed admission and parser calls stop before database/model work.
 * Positive frozen packets come from the independently captured pre-migration gold. */
export function historyCopilotErrorCasesV1(): Array<[string, () => unknown | Promise<unknown>]> {
  const row = (key: string) => gold.rows.find(item => item.moduleKey === key)!
  const snapshot = parseHistoryTextSnapshotV1(row('history.overview-calendar').snapshot)
  const input = { projectId: snapshot.scope.projectId + 9000, scope: snapshot.scope, worldGroupId: snapshot.worldGroupId, authorRequest: 'Exact author request 原文' }
  const single = JSON.stringify({ version: 1, value: 'Exact author text 原文' })
  const joint = JSON.stringify({ version: 1, values: { overview: 'Original overview', eraSystem: 'Original calendar' }, selectedFields: [] })
  const malformed = (value: unknown) => adopt(value as AdoptInput)
  const world = { projectId: snapshot.scope.projectId, worldId: snapshot.scope.worldId }
  return [
    ['text-request-options', () => parseHistoryTextRequestV1({ field: 'events', mode: 'rewrite' })],
    ['text-snapshot-hash', () => parseHistoryTextSnapshotV1({ ...snapshot, baselineHash: 'invalid' })],
    ['text-json', () => parseHistoryTextCandidateV1('{Original')],
    ['text-value', () => parseHistoryTextCandidateV1('{"version":1,"value":false}')],
    ['joint-json', () => parseHistoryJointTextCandidateV1('{Original')],
    ['joint-values', () => parseHistoryJointTextCandidateV1('{"version":1,"values":{"overview":"","eraSystem":""}}', false)],
    ['joint-selection', () => parseHistoryJointTextCandidateV1('{"version":1,"values":{"overview":"a","eraSystem":"b"},"selectedFields":["events"]}')],
    ['text-candidate-owner', () => assertHistoryTextCandidateReadyV1({ scope: { ...snapshot.scope, worldId: snapshot.scope.worldId + 1 }, worldGroupId: snapshot.worldGroupId, snapshot, draft: joint })],
    ['text-baseline-hash', () => assertHistoryTextCandidateReadyV1({ scope: snapshot.scope, worldGroupId: snapshot.worldGroupId, snapshot: { ...snapshot, baselineHash: 'f'.repeat(64) }, draft: joint })],
    ['text-no-fields', () => assertHistoryTextCandidateReadyV1({ scope: snapshot.scope, worldGroupId: snapshot.worldGroupId, snapshot, draft: joint })],
    ['text-project', () => prepareHistoryTextCopilotV1({ ...input, request: { field: 'overview', mode: 'rewrite' } })],
    ['event-project', () => prepareHistoryEventsCopilotV1({ ...input, request: parseHistoryEventCreationRequestV1(row('history.timeline').snapshot.request) })],
    ['suggestion-project', () => prepareHistoryKeywordSuggestionsCopilotV1({ ...input, request: parseHistoryKeywordSuggestionRequestV1(row('history.keyword-suggestions').snapshot.request) })],
    ['content-project', () => prepareHistoryKeywordContentCopilotV1({ ...input, request: parseHistoryKeywordContentRequestV1(row('history.keyword-content').snapshot.request) })],
    ['refine-project', () => prepareHistoryKeywordRefineCopilotV1({ ...input, request: parseHistoryKeywordRefineRequestV1(row('history.keyword-refine').snapshot.request) })],
    ['adopt-world-text-contract', () => malformed({ target: 'histories', mode: 'add-many', ownerScope: world, selection: { kind: 'partition', worldGroupId: null }, data: {}, expectedBaseline: undefined })],
    ['adopt-world-overview-readonly', () => malformed({ target: 'histories', mode: 'replace', ownerScope: world, selection: { kind: 'all' }, data: {}, expectedBaseline: undefined })],
    ['adopt-work-text-contract', () => malformed({ target: 'histories', mode: 'add-many', projectId: snapshot.scope.projectId, scope: snapshot.scope, worldGroupId: null, historyTextBaseline: snapshot.baseline, data: {} })],
    ['adopt-work-text-baseline', () => malformed({ target: 'histories', mode: 'replace', projectId: snapshot.scope.projectId, scope: snapshot.scope, worldGroupId: null, historyTextBaseline: { ...snapshot.baseline, recordId: -1 }, data: {} })],
    ['adopt-suggestion-channel', () => malformed({ target: 'agentEvents', mode: 'replace', projectId: snapshot.scope.projectId, data: {}, recordId: 1 })],
    ['adopt-world-analysis-fields', () => malformed({ projectId: world.projectId, scope: world, worldGroupId: null, target: 'historicalTimelineEvents', recordId: 1, mode: 'replace', data: { title: single }, compareAndSet: { kind: 'record-field-value-hash', field: 'title', expectedHash: 'f'.repeat(64) }, worldHistoryAnalysis: true })],
  ]
}
