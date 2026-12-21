import { getProjectCopy } from '../../../../i18n/project-copy-browser'
import { readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import { type RequestedCommand, worldOriginRunKind, isWorldOriginRunCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareNodesReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_node_run_read') {
    const { readMcpNodeRunPart } = await import('../../node-flows')
    const result = await readMcpNodeRunPart(await readAuthorizedWorkspace(app.auth), command.args)
    pending.nodeFlow = { label: result.flow.name, action: result.part }
  }
  if (command.name === 'storyforge_node_run_start' || command.name === 'storyforge_node_run_model_start') {
    const { previewMcpNodeRun } = await import('../../node-runs')
    const modelExecution = command.name === 'storyforge_node_run_model_start'
    const result = await previewMcpNodeRun(await readAuthorizedWorkspace(app.auth), command.args, modelExecution)
    pending.nodeFlow = result.review
    if (modelExecution) pending.nodeRunModels = result.models
  }
  if (command.name === 'storyforge_node_run_recover') {
    const { previewMcpNodeRunRecovery } = await import('../../node-runs')
    pending.nodeFlow = (await previewMcpNodeRunRecovery(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_node_run_resume') {
    const { previewMcpNodeRunResume } = await import('../../node-runs')
    const result = await previewMcpNodeRunResume(await readAuthorizedWorkspace(app.auth), command.args)
    pending.nodeFlow = result.review
    pending.nodeRunModels = result.models
  }
  if (command.name === 'storyforge_node_run_control') {
    const { previewMcpNodeRunControl } = await import('../../node-run-control')
    pending.nodeFlow = await previewMcpNodeRunControl(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_node_candidate_read') {
    const { readMcpNodeCandidate } = await import('../../node-candidates')
    const { node, candidate } = await readMcpNodeCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.nodeFlow = { label: node.title, draft: candidate.output }
  }
  if (command.name === 'storyforge_node_candidate_revise' || command.name === 'storyforge_node_candidate_decide') {
    const { previewMcpNodeCandidateChange } = await import('../../node-candidates')
    const { review, approvalHash } = await previewMcpNodeCandidateChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.nodeFlow = review
    pending.nodeFlowApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_history_text_read' || command.name === 'storyforge_history_text_save') {
    const api = await import('../../history-text')
    const owner = await readAuthorizedWorkspace(app.auth)
    const prepared = command.name === 'storyforge_history_text_read' ? await api.readMcpHistoryText(owner, command.args)
      : await api.prepareMcpHistoryTextSave(owner, command.args)
    pending.historyText = prepared.review
  }
  if (command.name === 'storyforge_world_power_record_read') {
    const { readMcpPowerRecord } = await import('../../power-authoring')
    const { review, group } = await readMcpPowerRecord(await readAuthorizedWorkspace(app.auth), command.args)
    pending.worldOriginRun = { action: 'source', kind: 'power', mode: 'power', label: getProjectCopy().text('/source_82f7352065b9c0d1d9ba5e50'), group, power: review }
  }
  if (command.name === 'storyforge_world_power_change' || command.name === 'storyforge_world_power_remove') {
    const { previewMcpPowerManual } = await import('../../power-manual')
    const { review, approvalHash, stageId } = await previewMcpPowerManual(await readAuthorizedWorkspace(app.auth), command.args)
    pending.powerManual = review
    pending.powerManualApproval = { hash: approvalHash, stageId }
  }
  if (command.name === 'storyforge_world_rules_read' || command.name === 'storyforge_world_rules_change' || command.name === 'storyforge_world_rules_remove'
    || command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard') {
    const rules = await import('../../world-rules')
    const owner = await readAuthorizedWorkspace(app.auth)
    const plan = command.name === 'storyforge_world_rules_read' ? await rules.prepareMcpWorldRulesRead(owner, command.args)
      : command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard'
        ? await rules.prepareMcpWorldRulesDraft(owner, command.args, command.name === 'storyforge_world_rules_draft_retry' ? 'retry-draft' : 'discard-draft')
        : await rules.previewMcpWorldRulesChange(owner, command.args)
    pending.worldRules = plan.review
    pending.worldRulesApproval = { hash: plan.approvalHash, nodeId: 'nodeId' in plan ? plan.nodeId : undefined }
  }
  if (isWorldOriginRunCommand(command, 'start') || isWorldOriginRunCommand(command, 'change') || isWorldOriginRunCommand(command, 'read')) {
    const api = await import('../../world-origin-runs')
    const owner = await readAuthorizedWorkspace(app.auth)
    const kind = worldOriginRunKind(command.name)
    if (isWorldOriginRunCommand(command, 'start')) {
      pending.worldOriginRunStart = await api.prepareMcpWorldOriginRunStart(owner, command.args)
      pending.worldOriginRun = pending.worldOriginRunStart.review
    } else if (isWorldOriginRunCommand(command, 'change')) {
      pending.worldOriginRunChange = await api.prepareMcpWorldOriginRunChange(owner, kind, command.args)
      pending.worldOriginRun = pending.worldOriginRunChange.review
    } else pending.worldOriginRun = (await api.readMcpWorldOriginRunPart(owner, kind, command.args)).review
    const category = pending.worldOriginRunStart?.modelCategory ?? pending.worldOriginRunChange?.modelCategory
    if (category) pending.model = await captureMcpModel(category)
  }
  if (command.name === 'storyforge_history_analysis_start' || command.name === 'storyforge_history_analysis_read'
    || command.name === 'storyforge_history_analysis_control') {
    const native = await import('../../history-analysis')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_history_analysis_start') {
      pending.historyAnalysis = await native.prepareMcpHistoryAnalysisStart(owner, command.args)
      pending.model = await captureMcpModel(native.mcpHistoryAnalysisModelCategory(command.args.mode), owner.scope.projectId)
    } else if (command.name === 'storyforge_history_analysis_read') {
      pending.historyAnalysis = (await native.readMcpHistoryAnalysisPart(owner, command.args)).review
    } else pending.historyAnalysis = await native.prepareMcpHistoryAnalysisControl(owner, command.args)
  }
  if (command.name === 'storyforge_history_drafts_read' || command.name === 'storyforge_history_drafts_change') {
    const native = await import('../../history-drafts')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_history_drafts_read') pending.historyDraft = (await native.readMcpHistoryDrafts(owner, command.args)).review
    else {
      pending.historyDraftChange = await native.prepareMcpHistoryDraftChange(owner, command.args)
      pending.historyDraft = pending.historyDraftChange.review
    }
  }
}
