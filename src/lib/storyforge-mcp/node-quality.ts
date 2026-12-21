import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { AuthoringNodeGraph, AuthoringNodeInstance } from '../node-authoring/contracts'
import { bindQualityAuthoringRevisionV1, freezeQualityAuthoringRevisionV1, qualityAuthoringRequestV1,
  readQualityAuthoringRevisionTargetV1 } from '../node-authoring/quality-execution'
import type { WorkspaceScope } from '../types/world-ownership'
import { McpActionError, mcpUnavailable } from './authorization'

type Change = Extract<McpToolArguments['storyforge_node_flow_edit']['edit'], { kind: 'configure-quality-revision' }>
type Target = { scope: WorkspaceScope; worldGroupId: number | null; node: AuthoringNodeInstance }
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_ba54937bf50d48b48613887e', 'The selected native chapter or quality report changed.'))

export function requireMcpNodeQualityRevision(graph: AuthoringNodeGraph, nodeId: string) {
  const node = graph.nodes.find(item => item.id === nodeId)
  if (node?.templateId !== 'chapter.quality-revision') throw mcpUnavailable()
  return node
}

export async function readMcpNodeQualityTarget(input: Target) {
  return readQualityAuthoringRevisionTargetV1({ ...input, projectId: input.scope.projectId }).catch(() => { throw mcpUnavailable() })
}

export async function describeMcpNodeQualityRevision(target: Target) {
  const { chapter, mode, report } = await readMcpNodeQualityTarget(target)
  const { reportHash, selectedIssueIds, additionalParagraphs } = target.node.config
  return { chapterId: chapter.id, chapterTitle: chapter.title, mode, worldGroupId: target.worldGroupId,
    report: report ? { runId: report.runId, reportHash: report.report.artifactHash, current: report.current,
      issues: report.report.issues.map(({ id, dimension, paragraph }) => ({ id, dimension, paragraph })) } : null,
    selected: { reportHash, selectedIssueIds, additionalParagraphs } }
}

export async function prepareMcpNodeQualityRevisionSelection(target: Target, edit: Change) {
  const { scope, chapter, report, mode } = await readMcpNodeQualityTarget(target)
  if (!report?.current || report.report.artifactHash !== edit.reportHash) throw changed()
  const { node } = target
  const { selectedIssueIds, additionalParagraphs, protectedQuotes } = edit
  const config = bindQualityAuthoringRevisionV1(node.config, edit.reportHash, { selectedIssueIds, additionalParagraphs, protectedText: protectedQuotes.join('\n') })
  const plan = selectedIssueIds.length ? (await freezeQualityAuthoringRevisionV1({ scope, chapter, report, node: { ...node, config },
    authorRequest: qualityAuthoringRequestV1(node, []) }).catch(error => {
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_251502c6122e30c8d554b6fb', 'Choose valid issues and paragraphs from the saved report.'))
  })).plan : null
  return { config, before: { reportHash: node.config.reportHash, selectedIssueIds: node.config.selectedIssueIds },
    after: { chapter: chapter.title, mode, reportHash: edit.reportHash, selectedIssueIds, additionalParagraphs, protectedQuotes,
      allowedText: plan?.allowedSpans.map(({ text }) => text) ?? [] } }
}
