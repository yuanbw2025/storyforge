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
  const hint = input.instruction?.trim() || '保持已确认的世界和历史边界；新增设想标为待确认。'
  const instruction = (mode === 'refine' ? '只完善指定原事件的选定字段，保持未选字段及其他事件。'
    : events.length ? '补充已有时间轴，不改已有事件。' : '从零构思时间轴或补充新事件。') + hint
  const task: PinnedMasterAgentTaskV1 = { id: `history-events-${crypto.randomUUID()}`, agentId: 'world-origin',
    skillId: mode === 'refine' ? 'world-origin.history-event-refine' : 'world-origin.history-events', instruction, historyEventRequest,
    promptExecution: { version: 1, moduleKey: historyEventPromptModuleV1(mode), ...input.prompt } }
  return { task, mode, count, references, label: mode === 'refine' ? '完善已有历史事件' : '历史事件候选',
    authorRequest: '为当前历史起草新事件，先保留候选，等待作者选择。', modelCategory: historyEventModelCategoryV1(mode), text: hint }
}
