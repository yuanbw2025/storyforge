import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { authoringConfigSignatureInputV1 } from './system-text-contract'
import Dexie from 'dexie'
import { prepareNodeContextLocaleV1 } from '../../i18n/node-context'
import { parseNodeContextLanguageV1 } from '../../i18n/node-context-source'
import { renderAuthoringPromptControl } from './prompt-control'
import { estimateTokens } from '../ai/context-budget'
import type { NodeFlow, WorkspaceScope } from '../types'
import { authoringConnectionsHash, hashAuthoringText, isAuthoringCanonReceiptCurrent, readAuthoringCanonBinding } from './bindings'
import type { AuthoringCandidateMap, AuthoringRunSnapshotMap } from './executor'
import { downstreamAuthoringNodeIds } from './graph'
import { parseAuthoringGraph } from './graph-codec'
import type { AuthoringNodeInstance } from './contracts'
import { isQualityAuthoringReportCurrentV1, readQualityAuthoringRevisionV1 } from './quality-execution'
import { resolveReadScope } from '../workspace/scope'

export type AuthoringFreshnessReason =
  | 'never-run'
  | 'blocked'
  | 'config-updated'
  | 'connections-updated'
  | 'source-updated'
  | 'source-missing'
  | 'upstream-stale'

export interface AuthoringNodeFreshness {
  nodeId: string
  status: 'fresh' | 'stale' | 'never-run' | 'blocked'
  reasons: AuthoringFreshnessReason[]
}

export type AuthoringFreshnessMap = Record<string, AuthoringNodeFreshness>

export function staleAuthoringNodeIdsV1(freshness: AuthoringFreshnessMap, candidates: AuthoringCandidateMap): ReadonlySet<string> {
  return new Set(Object.values(freshness)
    .filter(item => item.status !== 'fresh' && candidates[item.nodeId]?.status !== 'rejected')
    .map(item => item.nodeId))
}

/** The same local Canon read budget is used at execution and at verification. */
export function authoringCanonReadBudgetV1(node: AuthoringNodeInstance): number {
  const value = node.config.contextBudget
  return typeof value === 'number' && Number.isFinite(value) ? value : 12_000
}

function currentUpstreamHash(
  graph: ReturnType<typeof parseAuthoringGraph>,
  nodeId: string,
  candidates: AuthoringCandidateMap,
): string {
  const inputs = graph.edges
    .filter(edge => edge.targetNodeId === nodeId)
    .map(edge => {
      const content = candidates[edge.sourceNodeId]?.output ?? ''
      return {
        content,
        sourceNodeId: edge.sourceNodeId,
        targetPortId: edge.targetPortId,
        tokens: estimateTokens(content),
      }
    })
    .sort((left, right) => right.tokens - left.tokens)
  return hashAuthoringText(inputs.map(input => `${input.sourceNodeId}:${input.targetPortId}:${input.content}`).join('\n'))
}

/** Compare latest run evidence with the graph and current Canon without writing either. */
export async function inspectAuthoringGraphFreshness(input: {
  flow: NodeFlow
  scope?: WorkspaceScope
  snapshots: AuthoringRunSnapshotMap
  candidates: AuthoringCandidateMap
}): Promise<AuthoringFreshnessMap> {
  if (!Dexie.currentTransaction) {
    const locales = new Set(Object.values(input.snapshots).flatMap(snapshot => snapshot.sourceEvidence?.contextLanguage === undefined
      ? [] : [parseNodeContextLanguageV1(snapshot.sourceEvidence.contextLanguage).locale]))
    await Promise.all([...locales].map(prepareNodeContextLocaleV1))
  }
  const graph = parseAuthoringGraph(input.flow.graphJson)
  const scope = await resolveReadScope({ projectId: input.flow.projectId, scope: input.scope })
  const result: AuthoringFreshnessMap = {}
  const staleRoots = new Set<string>()

  for (const node of graph.nodes) {
    const candidate = input.candidates[node.id]
    const snapshot = input.snapshots[node.id]
    if (!candidate) {
      result[node.id] = { nodeId: node.id, status: 'never-run', reasons: ['never-run'] }
      continue
    }
    if (candidate.status === 'blocked') {
      result[node.id] = { nodeId: node.id, status: 'blocked', reasons: ['blocked'] }
      staleRoots.add(node.id)
      continue
    }

    const reasons: AuthoringFreshnessReason[] = []
    if (candidate.domain?.kind === 'quality-review') {
      try {
        if (!await isQualityAuthoringReportCurrentV1({ projectId: input.flow.projectId, scope, worldGroupId: input.flow.worldGroupId ?? null, node, mode: candidate.domain.mode, reportHash: candidate.domain.reportHash })) reasons.push('source-updated')
      } catch { reasons.push('source-missing') }
    }
    if (candidate.domain?.kind === 'quality-revision') {
      try {
        const { chapter, view } = await readQualityAuthoringRevisionV1({ projectId: input.flow.projectId, scope, worldGroupId: input.flow.worldGroupId ?? null, node, domain: candidate.domain })
        if (!view.current && !(view.state === 'completed' && chapter.content === view.draft.contentHtml)) reasons.push('source-updated')
      } catch { reasons.push('source-missing') }
    }
    const signature = candidate.signature
    const confirmedCanon = candidate.status === 'adopted' && candidate.canonReceipt
    if (confirmedCanon && !await isAuthoringCanonReceiptCurrent({ scope, candidate, node })) reasons.push('source-updated')
    if (!signature || signature.nodeConfigHash !== hashAuthoringText(JSON.stringify(authoringConfigSignatureInputV1(node)))) {
      reasons.push('config-updated')
    }
    if (confirmedCanon
      ? candidate.canonReceipt!.connectionsHash !== authoringConnectionsHash(graph, node.id)
      : !signature || signature.upstreamHash !== currentUpstreamHash(graph, node.id, input.candidates)) {
      reasons.push('connections-updated')
    }
    if (!confirmedCanon && (node.templateId === 'continuity.fact' || node.templateId === 'chapter.organize')) {
      try {
        const domain = candidate.domain
        const canonicalContext = snapshot?.sourceEvidence?.canonicalContext
        if (signature?.executorVersion !== 'FLOW-3B.2' || !snapshot?.sourceHash || signature.sourceHash !== snapshot.sourceHash || !canonicalContext
          || !domain || (node.templateId === 'continuity.fact' ? domain.kind !== 'facts' : domain.kind !== 'chapter-organization')
          || !('chapterId' in domain)) throw new SfProjectCopyError("/source_2b9798dacfb4b374929cab9d", '缺少原节点来源指纹证据。')
        const current = await readAuthoringCanonBinding({
          ...(snapshot.sourceEvidence?.contextLanguage !== undefined ? { contextLanguage: snapshot.sourceEvidence.contextLanguage } : {}),
          node, scope, projectId: input.flow.projectId, worldGroupId: input.flow.worldGroupId ?? null,
          chapterId: domain.chapterId, canonicalContext,
        })
        if (current.missing.length) reasons.push('source-missing')
        else if (current.sourceHash !== snapshot.sourceHash) reasons.push('source-updated')
      } catch { reasons.push('source-missing') }
    } else if (!confirmedCanon && snapshot?.sourceHash && signature?.executorVersion === 'FLOW-3B.2') {
      if (node.templateId === 'control.prompt') {
        try {
          const current = await renderAuthoringPromptControl({ node, scope, projectId: input.flow.projectId, worldGroupId: input.flow.worldGroupId ?? null })
          if (current.sourceHash !== snapshot.sourceHash) reasons.push('source-updated')
        } catch { reasons.push('source-missing') }
      } else {
        const current = await readAuthoringCanonBinding({
          ...(snapshot.sourceEvidence?.contextLanguage !== undefined ? { contextLanguage: snapshot.sourceEvidence.contextLanguage } : {}),
          node,
          scope,
          projectId: input.flow.projectId,
          worldGroupId: input.flow.worldGroupId ?? null,
          contextBudget: authoringCanonReadBudgetV1(node),
        })
        if (current.missing.length) reasons.push('source-missing')
        else if (current.sourceHash !== snapshot.sourceHash) reasons.push('source-updated')
      }
    }

    const uniqueReasons = Array.from(new Set(reasons))
    const status = uniqueReasons.length ? 'stale' : 'fresh'
    result[node.id] = { nodeId: node.id, status, reasons: uniqueReasons }
    if (status === 'stale') staleRoots.add(node.id)
  }

  for (const rootId of staleRoots) {
    for (const nodeId of downstreamAuthoringNodeIds(graph, rootId)) {
      const current = result[nodeId]
      if (!current || current.status === 'never-run' || current.status === 'blocked') continue
      current.status = 'stale'
      current.reasons = Array.from(new Set([...current.reasons, 'upstream-stale']))
    }
  }
  return result
}
