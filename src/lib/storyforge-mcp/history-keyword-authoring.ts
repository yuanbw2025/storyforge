import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { assertHistoryKeywordContentReadyV1, HISTORY_KEYWORD_CONTENT_MODEL_CATEGORY_V1 } from '../agent/history-keyword-content-copilot'
import { assertHistoryKeywordRefineReadyV1, HISTORY_KEYWORD_REFINE_MODEL_CATEGORY_V1 } from '../agent/history-keyword-refine-copilot'
import { assertHistoryKeywordSuggestionsReadyV1, HISTORY_KEYWORD_SUGGESTIONS_MODEL_CATEGORY_V1 } from '../agent/history-keyword-suggestions-copilot'
import type { MasterAgentTask, PinnedMasterAgentTaskV1 } from '../agent/orchestrator'
import { hashCanonicalValue } from '../agent/run/hash'
import { HISTORY_KEYWORD_CONTENT_FIELDS_V1, historyKeywordContentMatchesDraftsV1, parseHistoryKeywordContentV1,
  parseHistoryKeywordContentRequestV1, parseHistoryKeywordContentSnapshotV1, readHistoryKeywordContentSnapshotV1,
  type HistoryKeywordContentFieldV1, type HistoryKeywordContentRequestV1 } from '../history/keyword-content'
import { readHistoryKeywordDraftsV1, type HistoryKeywordDraftV1 } from '../history/keyword-drafts'
import { historyKeywordRefineMatchesBusinessV1, parseHistoryKeywordRefineCandidateV1, parseHistoryKeywordRefineRequestV1,
  parseHistoryKeywordRefineSnapshotV1, readHistoryKeywordRefineSourceV1, type HistoryKeywordRefineRequestV1 } from '../history/keyword-refine'
import { allocateHistoryKeywordSuggestionIdsV1, historyKeywordSuggestionsMatchDraftsV1, parseHistoryKeywordSuggestionsV1,
  parseHistoryKeywordSuggestionsSnapshotV1, type HistoryKeywordSuggestionRequestV1 } from '../history/keyword-suggestions'
import { workPath } from '../home/catalog'
import type { HistoryAuthorScopeV1 } from '../types/history'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable } from './authorization'
import { getMcpHistoryPartition } from './history'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_history_keyword_run_source']
type Start = McpToolArguments['storyforge_history_keyword_run_start']
export type HistoryKeywordRunRequest = { kind: 'suggestions'; request: HistoryKeywordSuggestionRequestV1 }
  | { kind: 'content'; request: HistoryKeywordContentRequestV1 }
  | { kind: 'refine'; request: HistoryKeywordRefineRequestV1 }
export type HistoryKeywordRunMode = 'suggestions' | HistoryKeywordContentRequestV1['mode'] | HistoryKeywordRefineRequestV1['mode']
const keywords = {
  suggestions: { skillId: 'world-origin.history-keyword-suggestions', module: 'history.keyword-suggestions',
    modelCategory: HISTORY_KEYWORD_SUGGESTIONS_MODEL_CATEGORY_V1, get label() { return getProjectCopy().text('/source_77c7cf64379f2fb4eaf2dcf7') } },
  content: { skillId: 'world-origin.history-keyword-content', module: 'history.keyword-content',
    modelCategory: HISTORY_KEYWORD_CONTENT_MODEL_CATEGORY_V1, get label() { return getProjectCopy().text('/source_df6106c47cc9df6be8e0fa29') } },
  refine: { skillId: 'world-origin.history-keyword-refine', module: 'history.keyword-refine',
    modelCategory: HISTORY_KEYWORD_REFINE_MODEL_CATEGORY_V1, get label() { return getProjectCopy().text('/source_9103706f496cf7ff1110903e') } },
} as const
const fields = Object.keys(HISTORY_KEYWORD_CONTENT_FIELDS_V1) as HistoryKeywordContentFieldV1[]
export const staleHistoryKeywordSource = () => new McpActionError('conflict', new ProjectCopyText('/source_3b30f1ad752c5024b3ad03d1', 'The saved keyword source changed. Read its current revision again.'))

export function isHistoryKeywordSkill(skillId: string | undefined) {
  return Object.values(keywords).some(entry => entry.skillId === skillId)
}

export function historyKeywordRunRequest(task: MasterAgentTask): HistoryKeywordRunRequest | undefined {
  if (task.skillId === keywords.suggestions.skillId && task.historyKeywordSuggestionRequest) return { kind: 'suggestions', request: task.historyKeywordSuggestionRequest }
  if (task.skillId === keywords.content.skillId && task.historyKeywordContentRequest) return { kind: 'content', request: task.historyKeywordContentRequest }
  if (task.skillId === keywords.refine.skillId && task.historyKeywordRefineRequest) return { kind: 'refine', request: task.historyKeywordRefineRequest }
}

export function describeHistoryKeywordRun(selection: HistoryKeywordRunRequest) {
  switch (selection.kind) {
    case 'suggestions': return { keywordTask: selection.kind, mode: 'suggestions' as const, count: selection.request.draftIds.length }
    case 'content': return { keywordTask: selection.kind, mode: selection.request.mode, targets: selection.request.targets }
    case 'refine': return { keywordTask: selection.kind, mode: selection.request.mode, keywordId: selection.request.keywordId, fields: selection.request.fields }
  }
}

export function historyKeywordRunMetadata(selection: HistoryKeywordRunRequest) {
  return keywords[selection.kind]
}

export async function readMcpHistoryKeywordSource(owner: Owner, worldGroupId: number | null, keywordId?: number) {
  const partition = await getMcpHistoryPartition(owner, worldGroupId)
  if (keywordId !== undefined) {
    const row = await readHistoryKeywordRefineSourceV1(partition.scope, worldGroupId, keywordId).catch(() => { throw mcpUnavailable() })
    return { kind: 'keyword' as const, partition, row, revision: await hashCanonicalValue({ partition, keywordId, row }) }
  }
  const current = await readHistoryKeywordDraftsV1(partition)
  return { kind: 'drafts' as const, partition, current, revision: await hashCanonicalValue({ partition, current }) }
}

export async function describeMcpHistoryKeywordSource(owner: Owner, input: Source) {
  const source = await readMcpHistoryKeywordSource(owner, input.worldGroupId ?? null, input.keywordId)
  const { partition, revision } = source
  const common = { worldGroupId: partition.worldGroupId, group: partition.groupName ?? null, expectedRevision: revision, path: workPath(owner, 'history') }
  if (source.kind === 'keyword') return { ...common, kind: 'keyword', keywordId: source.row.id, name: source.row.keyword,
    category: source.row.category, filledFields: fields.filter(field => source.row[field]?.trim()) }
  return { ...common, kind: 'drafts', draftRevision: source.current.revision, drafts: source.current.value.drafts.map(row => ({
    draftId: row.draftId, name: row.keyword, category: row.category, selected: row.selected, deleted: row.deleted,
    filledFields: fields.filter(field => row[field]?.trim()),
  })) }
}

export interface McpHistoryKeywordReference {
  itemId: string | number
  name: string
  date?: string
  fields: { field: HistoryKeywordContentFieldV1; value: string }[]
}

function describeDraftTargets(drafts: HistoryKeywordDraftV1[], request: HistoryKeywordContentRequestV1): McpHistoryKeywordReference[] {
  const byId = new Map(drafts.map(draft => [draft.draftId, draft]))
  return request.targets.map(target => {
    const draft = byId.get(target.draftId)
    if (!draft || draft.deleted) throw mcpUnavailable()
    return { itemId: draft.draftId, name: draft.keyword, fields: target.fields.map(field => ({ field, value: draft[field] ?? '' })) }
  })
}

function describeFormalTarget(keyword: Awaited<ReturnType<typeof readHistoryKeywordRefineSourceV1>>, request: HistoryKeywordRefineRequestV1): McpHistoryKeywordReference {
  return { itemId: request.keywordId, name: keyword.keyword, fields: request.fields.map(field => ({ field, value: keyword[field] ?? '' })) }
}

export async function prepareMcpHistoryKeywordTask(input: Start, source: Awaited<ReturnType<typeof readMcpHistoryKeywordSource>>) {
  const generation = input.keywordTask
  const info = keywords[generation.kind]
  const common: PinnedMasterAgentTaskV1 = { id: `history-keyword-${crypto.randomUUID()}`, agentId: 'world-origin', skillId: info.skillId, instruction: '',
    promptExecution: { version: 1, moduleKey: info.module, ...input.prompt } }
  const hint = input.instruction?.trim()
  switch (generation.kind) {
    case 'suggestions': {
      if (source.kind !== 'drafts') throw mcpUnavailable()
      const text = hint || getProjectCopy().text('/source_5ec6348e7e0d379ba6e0cae1')
      const request = { draftIds: allocateHistoryKeywordSuggestionIdsV1(generation.count) }
      return { ...info, text, mode: 'suggestions' as const, count: generation.count,
        authorRequest: getProjectCopy().text('/source_5535885760728452cc731bb8'), task: { ...common, instruction: text, historyKeywordSuggestionRequest: request } }
    }
    case 'content': {
      if (source.kind !== 'drafts') throw mcpUnavailable()
      const request = parseHistoryKeywordContentRequestV1({ mode: generation.mode, targets: generation.targets })
      const { scope, worldGroupId } = source.partition
      const frozen = await readHistoryKeywordContentSnapshotV1({ scope, worldGroupId }, request)
      if (frozen.baseline.revision !== source.current.revision) throw staleHistoryKeywordSource()
      const text = hint || getProjectCopy().text('/source_0a4747681544fa83efbeae9a')
      return { ...info, text, mode: request.mode, references: describeDraftTargets(source.current.value.drafts, request), count: request.targets.length,
        authorRequest: getProjectCopy().text('/source_101bebf79bcac62cfd7cb401'), task: { ...common, instruction: text, historyKeywordContentRequest: request } }
    }
    case 'refine': {
      if (source.kind !== 'keyword' || source.row.id !== generation.keywordId) throw mcpUnavailable()
      const request = parseHistoryKeywordRefineRequestV1({ keywordId: generation.keywordId, mode: generation.mode, fields: generation.fields })
      const text = hint || getProjectCopy().text('/source_44f83daaab4345eb9b8a844c')
      return { ...info, text, mode: request.mode, references: [describeFormalTarget(source.row, request)],
        authorRequest: getProjectCopy().text('/source_4641292824a6b1acf83d7966'), task: { ...common, instruction: text, historyKeywordRefineRequest: request } }
    }
  }
}

export function keywordCandidateReferences(selection: HistoryKeywordRunRequest, baseline: unknown) {
  if (selection.kind === 'content') {
    const snapshot = parseHistoryKeywordContentSnapshotV1(baseline)
    return describeDraftTargets(snapshot.baseline.value.drafts, snapshot.request)
  }
  if (selection.kind === 'refine') {
    const snapshot = parseHistoryKeywordRefineSnapshotV1(baseline)
    return [describeFormalTarget(snapshot.baseline, snapshot.request)]
  }
}

export function validateMcpHistoryKeywordDraft(selection: HistoryKeywordRunRequest, draft: string): void {
  if (selection.kind === 'suggestions') parseHistoryKeywordSuggestionsV1(draft, selection.request)
  else if (selection.kind === 'content') parseHistoryKeywordContentV1(draft, selection.request)
  else parseHistoryKeywordRefineCandidateV1(draft, selection.request)
}

export async function assertMcpHistoryKeywordCandidateReady(selection: HistoryKeywordRunRequest,
  entry: { scope: HistoryAuthorScopeV1; worldGroupId: number | null; draft: string }, baseline: unknown,
) {
  if (selection.kind === 'suggestions') return assertHistoryKeywordSuggestionsReadyV1({ ...entry, snapshot: parseHistoryKeywordSuggestionsSnapshotV1(baseline) })
  if (selection.kind === 'content') return assertHistoryKeywordContentReadyV1({ ...entry, snapshot: parseHistoryKeywordContentSnapshotV1(baseline) })
  return assertHistoryKeywordRefineReadyV1({ ...entry, snapshot: parseHistoryKeywordRefineSnapshotV1(baseline) })
}

export async function readMcpHistoryKeywordResult(selection: HistoryKeywordRunRequest, baseline: unknown, draft: string) {
  if (selection.kind === 'suggestions') {
    const snapshot = parseHistoryKeywordSuggestionsSnapshotV1(baseline), data = parseHistoryKeywordSuggestionsV1(draft, snapshot.request)
    const liveStateMatches = await historyKeywordSuggestionsMatchDraftsV1(snapshot, data).catch(() => false)
    return { liveStateMatches, destination: 'drafts', draftIds: data.selectedIds ?? [] }
  }
  if (selection.kind === 'content') {
    const snapshot = parseHistoryKeywordContentSnapshotV1(baseline), data = parseHistoryKeywordContentV1(draft, snapshot.request)
    const liveStateMatches = await historyKeywordContentMatchesDraftsV1(snapshot, data).catch(() => false)
    return { liveStateMatches, destination: 'drafts', targets: data.selectedTargets ?? [] }
  }
  const snapshot = parseHistoryKeywordRefineSnapshotV1(baseline), data = parseHistoryKeywordRefineCandidateV1(draft, snapshot.request)
  const liveStateMatches = await historyKeywordRefineMatchesBusinessV1(snapshot, data).catch(() => false)
  return { liveStateMatches, destination: 'formal-keyword', keywordId: snapshot.request.keywordId, fields: data.selectedFields ?? [] }
}
