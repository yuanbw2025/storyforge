import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { historyEventModelCategoryV1, historyEventPromptModuleV1 } from '../agent/history-events-copilot'
import type { PinnedMasterAgentTaskV1 } from '../agent/orchestrator'
import { hashCanonicalValue } from '../agent/run/hash'
import { readHistoryEventCreationBaselineV1 } from '../history/event-creation-adoption'
import { allocateHistoryEventDraftIdsV1, parseHistoryEventCreationRequestV1, type HistoryEventCreationRequestV1, type HistoryEventEditableFieldV1 } from '../history/event-creation-contract'
import { workPath } from '../home/catalog'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable } from './authorization'
import { getMcpHistoryPartition } from './history'

type Owner = WorkspaceOwnershipResolution
type Source = McpToolArguments['storyforge_history_event_run_source']
type Start = McpToolArguments['storyforge_history_event_run_start']
export const staleHistoryEvents = () => new McpActionError('conflict', new ProjectCopyText('/source_696ac101965738ba3880df5d', 'The native timeline changed. Read the current history partition again.'))

export async function readMcpHistoryEventSource(owner: Owner, worldGroupId: number | null) {
  const partition = await getMcpHistoryPartition(owner, worldGroupId)
  const source = await readHistoryEventCreationBaselineV1({ ...partition.scope, worldGroupId })
  return { partition, ...source, revision: await hashCanonicalValue({ partition, baselineHash: source.baselineHash }) }
}

export async function describeMcpHistoryEventSource(owner: Owner, input: Source) {
  const { partition, baseline, revision } = await readMcpHistoryEventSource(owner, input.worldGroupId ?? null)
  if (input.afterItemId !== undefined && input.expectedRevision === undefined) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_58ece0e5353aba33b27e5e87', 'Use the exact timeline revision when requesting the next page.'))
  }
  if (input.expectedRevision !== undefined && input.expectedRevision !== revision) throw staleHistoryEvents()
  const events = baseline.events.map(row => ({ itemId: Number(row.id), name: String(row.title), era: String(row.era), date: row.date ?? null }))
    .sort((left, right) => left.itemId - right.itemId)
  if (input.afterItemId !== undefined && !events.some(row => row.itemId === input.afterItemId)) throw mcpUnavailable()
  const remaining = events.filter(row => row.itemId > (input.afterItemId ?? 0))
  const items = remaining.slice(0, 40)
  return { worldGroupId: partition.worldGroupId, group: partition.groupName ?? null, expectedRevision: revision,
    eventCount: events.length, items, nextAfterItemId: remaining.length > items.length ? items[items.length - 1].itemId : null, path: workPath(owner, 'history') }
}

export interface McpHistoryEventReference {
  itemId: number
  name: string
  date?: string
  fields?: { field: HistoryEventEditableFieldV1; value: string }[]
}

export function describeMcpHistoryEventReferences(request: HistoryEventCreationRequestV1, events: Record<string, unknown>[]) {
  const reference = (itemId: number): McpHistoryEventReference => {
    const row = events.find(item => item.id === itemId)
    if (!row) throw mcpUnavailable()
    return { itemId, name: String(row.title), date: typeof row.date === 'string' ? row.date : undefined,
      fields: request.fields?.map(field => ({ field, value: String(row[field] ?? '') })) }
  }
  if (request.targetId !== undefined) return [reference(request.targetId)]
  return request.anchorIds?.map(reference) ?? []
}

export function prepareMcpHistoryEventTask(input: Start, source: Awaited<ReturnType<typeof readMcpHistoryEventSource>>) {
  const generation = input.generation
  const { mode } = generation
  const events = source.baseline.events
  if (mode === 'from-empty' && events.length) throw new McpActionError('conflict', new ProjectCopyText('/source_e04cc9581b763417cb07265a', 'The timeline already contains events. Review its current generation options.'))
  const count = generation.mode === 'refine' ? 1 : generation.count
  const draftIds = allocateHistoryEventDraftIdsV1(count)
  const historyEventRequest = parseHistoryEventCreationRequestV1({ mode, draftIds,
    ...(generation.mode === 'bridge' && { anchorIds: generation.anchorIds }),
    ...(generation.mode === 'refine' && { targetId: generation.targetId, fields: generation.fields }) })
  const references = describeMcpHistoryEventReferences(historyEventRequest, events)
  const hint = input.instruction?.trim() || getProjectCopy().text('/source_05f9cdd9900c3a581f329ced')
  const instruction = (mode === 'refine' ? getProjectCopy().text('/source_0a516508482213f771dc1930')
    : events.length ? getProjectCopy().text('/source_6dacb5616719fb81a405b3a9') : getProjectCopy().text('/source_79bfaf0343d9fe01193f0953')) + hint
  const task: PinnedMasterAgentTaskV1 = { id: `history-events-${crypto.randomUUID()}`, agentId: 'world-origin',
    skillId: mode === 'refine' ? 'world-origin.history-event-refine' : 'world-origin.history-events', instruction, historyEventRequest,
    promptExecution: { version: 1, moduleKey: historyEventPromptModuleV1(mode), ...input.prompt } }
  return { task, mode, count, references, label: mode === 'refine' ? getProjectCopy().text('/source_3c3bc8201b969de3827ca583') : getProjectCopy().text('/source_df1b89e9a0663185766d5b39'),
    authorRequest: getProjectCopy().text('/source_cede7eda7397ce102025a470'), modelCategory: historyEventModelCategoryV1(mode), text: hint }
}
