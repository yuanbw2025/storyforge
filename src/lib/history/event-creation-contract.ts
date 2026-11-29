import { HistoryGuardErrorV1 } from './guard-errors'
import { historyAuthorRecordV1 } from '../types/history'
import { createPortableResourceUidV1, isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { REGISTRY_BY_NAME } from '../registry/project-tables'

export const HISTORY_EVENT_CREATION_FIELDS_V1 = ['title', 'era', 'date', 'description', 'impact'] as const
export type HistoryEventEditableFieldV1 = typeof HISTORY_EVENT_CREATION_FIELDS_V1[number]

/** Stable host allocations are frozen in the original task, never chosen by a model. */
export interface HistoryEventCreationRequestV1 {
  mode: 'from-empty' | 'supplement' | 'bridge' | 'refine'
  draftIds: string[]
  /** Original native IDs, scoped and nonportable with the existing Run. */
  anchorIds?: [number, number]
  targetId?: number
  fields?: HistoryEventEditableFieldV1[]
}
export interface HistoryEventDraftV1 {
  draftId: string
  title: string
  era: string
  date: string
  description: string
  impact: string
}
export interface HistoryEventCandidatesV1 {
  version: 1
  events: HistoryEventDraftV1[]
  /** Author selection only. Model responses cannot select their own adoption. */
  selectedIds?: string[]
}
const resourceKind = () => REGISTRY_BY_NAME.get('historicalTimelineEvents')!.resourceIdentity!.resourceKind
// Host allocation guard for one proposal, not a limit on the saved timeline.
export const MAX_HISTORY_EVENT_CANDIDATES_V1 = 1000
export function allocateHistoryEventDraftIdsV1(count: number): string[] {
  if (!Number.isSafeInteger(count) || count < 1 || count > MAX_HISTORY_EVENT_CANDIDATES_V1) throw new HistoryGuardErrorV1('eventBatchCount')
  return Array.from({ length: count }, () => createPortableResourceUidV1(resourceKind()))
}
export function parseHistoryEventCreationRequestV1(value: unknown): HistoryEventCreationRequestV1 {
  const input = historyAuthorRecordV1(value, ['mode', 'draftIds', 'anchorIds', 'targetId', 'fields'], { key: 'eventGenerationRequest' })
  if ((input.mode !== 'from-empty' && input.mode !== 'supplement' && input.mode !== 'bridge' && input.mode !== 'refine') || !Array.isArray(input.draftIds) || !input.draftIds.length || input.draftIds.length > MAX_HISTORY_EVENT_CANDIDATES_V1
    || input.draftIds.some(id => !isPortableResourceUidV1(id, resourceKind()) || id !== id.trim()) || new Set(input.draftIds).size !== input.draftIds.length) throw new HistoryGuardErrorV1('eventRequestIds')
  if (input.mode === 'bridge' ? !Array.isArray(input.anchorIds) || input.anchorIds.length !== 2 || input.anchorIds.some(id => !Number.isSafeInteger(id) || Number(id) < 1) || input.anchorIds[0] === input.anchorIds[1] : input.anchorIds !== undefined) throw new HistoryGuardErrorV1('eventBridgeTargets')
  if (input.mode === 'refine' ? !Number.isSafeInteger(input.targetId) || Number(input.targetId) < 1 || input.draftIds.length !== 1 || !Array.isArray(input.fields) || !input.fields.length || new Set(input.fields).size !== input.fields.length || input.fields.some(field => !HISTORY_EVENT_CREATION_FIELDS_V1.includes(field as HistoryEventEditableFieldV1)) : input.targetId !== undefined || input.fields !== undefined) throw new HistoryGuardErrorV1('eventRefineContract')
  return { mode: input.mode as HistoryEventCreationRequestV1['mode'], draftIds: [...input.draftIds], ...(input.mode === 'bridge' ? { anchorIds: [...input.anchorIds as [number, number]] as [number, number] } : {}), ...(input.mode === 'refine' ? { targetId: Number(input.targetId), fields: [...input.fields as HistoryEventEditableFieldV1[]] } : {}) }
}
export function parseHistoryEventCandidatesV1(raw: string, frozenRequest: HistoryEventCreationRequestV1, authorEdit = true): HistoryEventCandidatesV1 {
  const request = parseHistoryEventCreationRequestV1(frozenRequest)
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new HistoryGuardErrorV1('eventCandidateJSON') }
  return copyHistoryEventCandidatesV1(value, request, authorEdit)
}

export function copyHistoryEventCandidatesV1(value: unknown, frozenRequest: HistoryEventCreationRequestV1, authorEdit = true): HistoryEventCandidatesV1 {
  const request = parseHistoryEventCreationRequestV1(frozenRequest)
  const input = historyAuthorRecordV1(value, ['version', 'events', ...(authorEdit ? ['selectedIds'] : [])], { key: 'eventCandidate' })
  if (input.version !== 1 || !Array.isArray(input.events) || !input.events.length || input.events.length > request.draftIds.length) throw new HistoryGuardErrorV1('eventCandidateVersion')
  const allowed = new Set(request.draftIds), seen = new Set<string>()
  const events = input.events.map(value => {
    const row = historyAuthorRecordV1(value, ['draftId', ...(request.mode === 'refine' && !authorEdit ? request.fields! : HISTORY_EVENT_CREATION_FIELDS_V1)], { key: 'singleEvent' })
    if (typeof row.draftId !== 'string' || !allowed.has(row.draftId) || seen.has(row.draftId)) throw new HistoryGuardErrorV1('eventCandidateIdentity')
    for (const field of request.mode === 'refine' ? request.fields! : HISTORY_EVENT_CREATION_FIELDS_V1) {
      if (typeof row[field] !== 'string' || !authorEdit && field !== 'impact' && !(row[field] as string).trim()) throw new HistoryGuardErrorV1('eventCandidateFields')
    }
    if (request.mode === 'refine') for (const field of HISTORY_EVENT_CREATION_FIELDS_V1) if (!request.fields!.includes(field)) row[field] = ''
    seen.add(row.draftId)
    return { draftId: row.draftId, title: row.title as string, era: row.era as string, date: row.date as string, description: row.description as string, impact: row.impact as string }
  })
  if (input.selectedIds !== undefined && (!Array.isArray(input.selectedIds) || input.selectedIds.some(id => typeof id !== 'string' || !seen.has(id))
    || new Set(input.selectedIds).size !== input.selectedIds.length)) throw new HistoryGuardErrorV1('eventCandidateSelection')
  return { version: 1, events, ...(input.selectedIds !== undefined ? { selectedIds: [...input.selectedIds as string[]] } : {}) }
}

export function assertSelectedHistoryEventsCompleteV1(candidate: HistoryEventCandidatesV1, request?: HistoryEventCreationRequestV1): void {
  if (!candidate.selectedIds?.length) throw new HistoryGuardErrorV1('eventSelectionRequired')
  for (const row of candidate.events.filter(event => candidate.selectedIds!.includes(event.draftId))) {
    if ((request?.mode === 'refine' ? request.fields!.filter(field => field !== 'impact') : ['title', 'era', 'date', 'description']).some(field => !row[field as keyof HistoryEventDraftV1].trim())) throw new HistoryGuardErrorV1('eventSelectedIncomplete')
  }
}
