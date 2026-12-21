import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './owner-scope'
import { appendAgentEvent } from '../conversations'
import { buildEditImpactGraphV1, type EditImpactGraphV1 } from '../../consistency/impact-analysis'
import { readOwnedRows } from '../../workspace/scope'
import type { AgentEvent } from '../../types'
import type { MasterAgentDurableCandidateV1 } from './master-durable'
import type { AgentRunSnapshotV1 } from './event-store'

export const MASTER_AGENT_IMPACT_REPORT_VERSION_V1 = 1 as const

export interface MasterAgentImpactReportV1 {
  version: typeof MASTER_AGENT_IMPACT_REPORT_VERSION_V1
  kind: 'master-agent-impact'
  runId: number
  stepId: string
  agentId: string
  direction: 'downstream-review' | 'upstream-review'
  changed: { table: string; id: number | null }
  upstreamContextSources: string[]
  sourceFactIds: number[]
  staleFactIds: number[]
  downstreamChapterIds: number[]
  staleSummaryNodeIds: number[]
  retrievalChunkCount: number
  requiresAuthorReview: boolean
  /** HARNESS-43: deterministic, read-only impact evidence for later patch work. */
  impactGraph?: EditImpactGraphV1
}

const TARGET_TABLE_BY_AGENT: Record<string, string> = {
  'world-origin': 'worldviews',
  character: 'characters',
  inspiration: 'inspirationWorkspaces',
  outline: 'outlineNodes',
  prose: 'chapters',
}

function targetTableFor(candidate: MasterAgentDurableCandidateV1): string {
  if (candidate.payload.skillId === 'world-origin.history-keyword-refine') return 'historicalKeywords'
  if (['world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content'].includes(candidate.payload.skillId ?? '')) return 'agentEvents'
  if (['world-origin.history-events', 'world-origin.history-event-refine'].includes(candidate.payload.skillId ?? '')) return 'historicalTimelineEvents'
  if (candidate.payload.skillId === 'world-origin.history-text') return 'histories'
  if (candidate.payload.skillId === 'world-origin.power-authoring') return candidate.payload.powerAuthoringRequest!.target.table
  if (candidate.payload.skillId === 'world-origin.story-core') return 'storyCores'
  if (candidate.payload.skillId === 'world-origin.creative-rules') return 'creativeRules'
  if (candidate.payload.skillId === 'outline.details') return 'detailedOutlines'
  if (candidate.payload.skillId === 'outline.story-arcs') return 'storyArcs'
  if (candidate.payload.skillId === 'outline.storyline-progress') return 'storylineProgress'
  return TARGET_TABLE_BY_AGENT[candidate.payload.agentId] ?? 'unknown'
}

function contentForReport(report: MasterAgentImpactReportV1): string {
  if (report.changed.table === 'agentEvents') return getProjectCopy().text('/source_84f00e2845f33446f89f0ccc')
  const subject = `${report.agentId} → ${report.changed.table}`
  if (report.agentId === 'prose') {
    return [
      getProjectCopy().text('/source_f3f622e0f676b536d2929cf7', { p0: `${(subject)}` }),
      getProjectCopy().text('/source_222dbbe6c57e2cb761b2773a', { p0: `${(report.sourceFactIds.length)}`, p1: `${(report.staleFactIds.length)}` }),
      getProjectCopy().text('/source_1fd44fd595ee77acd84aadb5', { p0: `${(report.downstreamChapterIds.length)}` }),
      report.impactGraph ? getProjectCopy().text('/source_558e157376122339b70cf6a7', { p0: `${(report.impactGraph.nodes.length)}`, p1: `${(report.impactGraph.edges.length)}`, p2: `${(report.impactGraph.graphHash.slice(0, 12))}` }) : '',
      report.requiresAuthorReview ? getProjectCopy().text('/source_d6ab8680cccd3c82405fd128') : getProjectCopy().text('/source_9f774460a4601d8ca4505ab2'),
    ].join('\n')
  }
  return [
    getProjectCopy().text('/source_f3f622e0f676b536d2929cf7', { p0: `${(subject)}` }),
    getProjectCopy().text('/source_2715073e441500475c3750b3', { p0: `${(report.upstreamContextSources.length)}`, p1: `${(report.downstreamChapterIds.length)}` }),
    report.requiresAuthorReview ? getProjectCopy().text('/source_7d8ed7fa2c773f88a346902d') : getProjectCopy().text('/source_9f774460a4601d8ca4505ab2'),
  ].join('\n')
}

async function buildReport(
  input: {
    scope: AgentRunOwnerScopeV1
    snapshot: AgentRunSnapshotV1
    candidate: MasterAgentDurableCandidateV1
  },
): Promise<MasterAgentImpactReportV1> {
  const { scope, snapshot, candidate } = input
  const payload = candidate.payload
  const agentId = payload.agentId
  const draftOnly = ['world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content'].includes(payload.skillId ?? '')
  const downstream = draftOnly || !isWorkAgentRunScopeV1(scope) ? [] : await readOwnedRows<any>(scope, 'chapters', { owner: 'work' })
  const report: MasterAgentImpactReportV1 = {
    version: MASTER_AGENT_IMPACT_REPORT_VERSION_V1,
    kind: 'master-agent-impact',
    runId: snapshot.run.id,
    stepId: payload.runStepId ?? `master:${payload.taskId}`,
    agentId,
    direction: agentId === 'prose' ? 'upstream-review' : 'downstream-review',
    changed: { table: targetTableFor(candidate), id: null },
    upstreamContextSources: [...new Set(payload.contextSources)],
    sourceFactIds: [],
    staleFactIds: [],
    downstreamChapterIds: downstream.map(row => row.id).filter((id): id is number => typeof id === 'number'),
    staleSummaryNodeIds: [],
    retrievalChunkCount: 0,
    requiresAuthorReview: !draftOnly && agentId !== 'prose',
  }

  if (payload.skillId === 'world-origin.history-keyword-refine') report.changed.id = payload.historyKeywordRefineRequest?.keywordId ?? null
  if (payload.skillId === 'world-origin.history-event-refine') report.changed.id = payload.historyEventRequest?.targetId ?? null
  if (payload.skillId === 'world-origin.power-authoring') report.changed.id = payload.powerAuthoringRequest?.target.recordId ?? null
  if (!isWorkAgentRunScopeV1(scope)) return report
  if (payload.skillId === 'world-origin.story-core') {
    const row = (await readOwnedRows<any>(scope, 'storyCores', { owner: 'work' }))[0]
    report.changed.id = typeof row?.id === 'number' ? row.id : null
  }

  if (payload.skillId === 'world-origin.creative-rules') {
    const row = (await readOwnedRows<any>(scope, 'creativeRules', { owner: 'work' }))[0]
    report.changed.id = typeof row?.id === 'number' ? row.id : null
  }

  if (payload.skillId === 'character.supplement') {
    report.changed.id = payload.characterSupplementRequest?.characterId ?? null
  }
  if (payload.skillId === 'character.lifecycle') {
    report.changed.id = payload.characterLifecycleRequest?.characterId ?? null
  }

  if (agentId !== 'prose' || payload.proseOutlineNodeId == null) {
    return report
  }
  const chapter = downstream.find(row => row.outlineNodeId === payload.proseOutlineNodeId)
  if (!chapter?.id) return report
  report.changed.id = chapter.id
  const impactGraph = await buildEditImpactGraphV1(scope, chapter.id)
  report.impactGraph = impactGraph
  report.sourceFactIds = impactGraph.nodes
    .filter(node => node.kind === 'fact' && node.recordId != null)
    .map(node => node.recordId!)
  report.staleFactIds = impactGraph.staleFactIds
  report.downstreamChapterIds = impactGraph.downstreamChapterIds
  report.staleSummaryNodeIds = impactGraph.nodes
    .filter(node => node.kind === 'summary' && node.status === 'stale' && node.recordId != null)
    .map(node => node.recordId!)
  report.retrievalChunkCount = impactGraph.nodes.filter(node => node.kind === 'retrieval-chunk').length
  report.requiresAuthorReview = report.sourceFactIds.length > 0 || report.downstreamChapterIds.length > 0
  return report
}

export async function appendMasterAgentImpactReportV1(input: {
  scope: AgentRunOwnerScopeV1
  snapshot: AgentRunSnapshotV1
  candidate: MasterAgentDurableCandidateV1
}): Promise<{ event: AgentEvent; report: MasterAgentImpactReportV1 }> {
  const conversationId = input.snapshot.run.conversationId
  if (conversationId == null) throw new SfProjectCopyError("/source_b364b11839cd06dce3e6d8c6", '主 Agent run 缺少影响报告对话')
  const report = await buildReport(input)
  const event = await appendAgentEvent({
    projectId: input.scope.projectId,
    conversationId,
    kind: 'message',
    role: 'system',
    content: contentForReport(report),
    payload: report,
    scope: input.scope,
  })
  return { event, report }
}
