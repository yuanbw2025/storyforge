import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace,
} from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const authoringQueries: readonly QueryRoute[] = [
  query(['storyforge_work_task_center_list', 'storyforge_work_task_center_get'], async ({ owner }, command) => {
    const native = await import('../../task-center')
    return { state: 'available', result: command.name === 'storyforge_work_task_center_list' ?
      await native.listMcpWorkTasks(owner!, command.args) : await native.readMcpWorkTask(owner!, command.args) }
  }),
  query('storyforge_work_style_status', async ({ owner }) => {
    const { readMcpStyleStatus } = await import('../../style-learning')
    return { state: 'available', result: await readMcpStyleStatus(owner!) }
  }),
  query('storyforge_work_style_preview', async ({ owner }, command) => {
    const { previewMcpStyle } = await import('../../style-learning')
    return { state: 'available', result: await previewMcpStyle(owner!, command.args) }
  }),
  query('storyforge_work_style_calibration_preview', async ({ owner }, command) => {
    const { previewMcpStyleCalibration } = await import('../../style-calibration')
    return { state: 'available', result: await previewMcpStyleCalibration(owner!, command.args) }
  }),
  query('storyforge_work_style_run', async ({ owner }, command) => {
    const { readMcpStyleRun } = await import('../../style-learning')
    return { state: 'available', result: await readMcpStyleRun(owner!, command.args.runId) }
  }),
  query('storyforge_work_info_get', async ({ owner }) => {
    const { getMcpWorkInfo } = await import('../../work-info')
    return { state: 'available', result: getMcpWorkInfo(owner!) }
  }),
  query('storyforge_work_release_list', async ({ owner }, command) => {
    const { listMcpWorkReleases } = await import('../../product-exports')
    return { state: 'available', result: await listMcpWorkReleases(owner!, command.args.beforeVersion) }
  }),
  query('storyforge_work_note_list', async ({ app, owner }, command) => {
    const { listMcpWorkNotes } = await import('../../work-notes')
    return { state: 'available', result: await listMcpWorkNotes(app.auth, owner!, command.args) }
  }),
  query('storyforge_work_note_get', async ({ app, owner }, command) => {
    const { getMcpWorkNote } = await import('../../work-notes')
    return { state: 'available', result: await getMcpWorkNote(app.auth, owner!, command.args.target) }
  }),
  query('storyforge_work_layout_get', async ({ app, owner }, command) => {
    const { readMcpWorkPanelLayout } = await import('../../work-panel-layout')
    return { state: 'available', result: readMcpWorkPanelLayout(app.auth, owner!, command.args.panel) }
  }),
  query('storyforge_node_catalog', async ({ owner }, command) => {
    const { listMcpNodeCatalog } = await import('../../node-flows')
    return { state: 'available', result: listMcpNodeCatalog(owner!, command.args.afterTemplateId, command.args.includeExperimental) }
  }),
  query('storyforge_node_flow_list', async ({ owner }, command) => {
    const { listMcpNodeFlows } = await import('../../node-flows')
    return { state: 'available', result: await listMcpNodeFlows(owner!, command.args.afterFlowId) }
  }),
  query('storyforge_node_flow_active', async ({ owner }) => {
    const { readMcpActiveNodeWorkspace } = await import('../../node-workspace')
    return { state: 'available', result: await readMcpActiveNodeWorkspace(owner!) }
  }),
  query('storyforge_node_context_catalog', async ({ owner }, command) => {
    const { getMcpNodeContextCatalog } = await import('../../node-flows')
    return { state: 'available', result: await getMcpNodeContextCatalog(owner!, command.args) }
  }),
  query('storyforge_node_prompt_catalog', async ({ owner }, command) => {
    const { getMcpNodePromptCatalog } = await import('../../node-flows')
    return { state: 'available', result: await getMcpNodePromptCatalog(owner!, command.args) }
  }),
  query('storyforge_node_character_targets', async ({ owner }, command) => {
    const { getMcpNodeCharacterTargets } = await import('../../node-flows')
    return { state: 'available', result: await getMcpNodeCharacterTargets(owner!, command.args) }
  }),
  query('storyforge_node_quality_revision_source', async ({ owner }, command) => {
    const { getMcpNodeQualityRevisionSource } = await import('../../node-flows')
    return { state: 'available', result: await getMcpNodeQualityRevisionSource(owner!, command.args) }
  }),
  query('storyforge_node_legacy_workflow_preview', async ({ owner }, command) => {
    const { previewMcpLegacyWorkflowCopy } = await import('../../node-flows')
    return { state: 'available', result: await previewMcpLegacyWorkflowCopy(owner!, command.args) }
  }),
  query('storyforge_node_run_list', async ({ owner }, command) => {
    const { listMcpNodeRuns } = await import('../../node-flows')
    return { state: 'available', result: await listMcpNodeRuns(owner!, command.args.flowId, command.args.afterRunId) }
  }),
  query('storyforge_node_run_plan', async ({ owner }, command) => {
    const { getMcpNodeRunPlan } = await import('../../node-runs')
    return { state: 'available', result: (await getMcpNodeRunPlan(owner!, command.args)).detail }
  }),
  query('storyforge_node_run_resume_plan', async ({ owner }, command) => {
    const { getMcpNodeResumePlan } = await import('../../node-runs')
    return { state: 'available', result: (await getMcpNodeResumePlan(owner!, command.args)).detail }
  }),
  query('storyforge_node_run_control_status', async ({ owner }, command) => {
    const { getMcpNodeRunControl } = await import('../../node-run-control')
    return { state: 'available', result: (await getMcpNodeRunControl(owner!, command.args)).status }
  }),
  query('storyforge_node_candidate_get', async ({ owner }, command) => {
    const { getMcpNodeCandidate } = await import('../../node-candidates')
    return { state: 'available', result: (await getMcpNodeCandidate(owner!, command.args)).summary }
  }),
  query(['storyforge_work_consistency_source', 'storyforge_work_consistency_get'], async ({ owner }, command) => {
    const native = await import('../../consistency-audit')
    return { state: 'available', result: command.name === 'storyforge_work_consistency_source'
      ? await native.describeMcpConsistencyAuditSource(owner!, command.args)
      : (await native.readMcpConsistencyAuditRun(owner!, command.args)).summary }
  }),
  query(['storyforge_work_quality_source', 'storyforge_work_quality_get'], async ({ owner }, command) => {
    const native = await import('../../quality-review')
    return { state: 'available', result: command.name === 'storyforge_work_quality_source'
      ? await native.describeMcpQualitySource(owner!, command.args)
      : (await native.readMcpQualityRun(owner!, command.args)).summary }
  }),
  query(['storyforge_work_inspiration_list', 'storyforge_work_inspiration_run_get'], async ({ owner }, command) => {
    const native = await import('../../inspiration')
    return { state: 'available', result: command.name === 'storyforge_work_inspiration_list'
      ? await native.listMcpInspiration(owner!, command.args) : (await native.getMcpInspirationRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_work_inspiration_prompt_status', async ({ owner }, command) => {
    const { describeMcpInspirationPrompt } = await import('../../inspiration-prompt')
    return { state: 'available', result: await describeMcpInspirationPrompt(owner!, command.args) }
  }),
  query('storyforge_work_creative_rules_status', async ({ owner }) => {
    const { describeMcpCreativeRules } = await import('../../creative-rules')
    return { state: 'available', result: await describeMcpCreativeRules(owner!) }
  }),
  query(['storyforge_work_creative_rules_run_source', 'storyforge_work_creative_rules_run_get'], async ({ owner }, command) => {
    const native = await import('../../creative-rules-run')
    return { state: 'available', result: command.name === 'storyforge_work_creative_rules_run_source'
      ? await native.describeMcpCreativeRulesSource(owner!, command.args) : (await native.getMcpCreativeRulesRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_work_retrieval_status', async ({ owner }) => {
    const { readMcpRetrievalStatus } = await import('../../retrieval')
    return { state: 'available', result: await readMcpRetrievalStatus(owner!) }
  }),
  query(['storyforge_work_annotation_get', 'storyforge_work_constitution_get'], async ({ app, owner }, command) => {
    const { inspectMcpFactRun } = await import('../../fact-runs')
    return { state: 'available', result: await inspectMcpFactRun(owner!, app.auth,
      command.name === 'storyforge_work_annotation_get' ? 'annotation' : 'constitution', command.args.runId) }
  }),
  query('storyforge_work_entity_rename_list', async ({ owner }, command) => {
    const { listMcpEntityRenameTargets } = await import('../../entity-rename')
    return { state: 'available', result: await listMcpEntityRenameTargets(owner!, command.args) }
  }),
  query('storyforge_work_entity_rename_history', async ({ owner }, command) => {
    const { listMcpEntityRenameHistory } = await import('../../entity-rename')
    return { state: 'available', result: await listMcpEntityRenameHistory(owner!, command.args.beforeSnapshotId) }
  }),
  query('storyforge_work_run_list', async ({ owner }, command) => {
    const { listMcpWorkRuns } = await import('../../runs')
    return { state: 'available', result: await listMcpWorkRuns(owner!, command.args.beforeRunId) }
  }),
  query('storyforge_work_run_get', async ({ owner }, command) => {
    const { readMcpWorkRun } = await import('../../runs')
    return { state: 'available', result: await readMcpWorkRun(owner!, command.args.runId) }
  }),
  query('storyforge_work_world_preview', async ({ app, owner }) => {
    const { previewMcpNovelWorld } = await import('../../derivation')
    return { state: 'available', result: (await previewMcpNovelWorld(owner!, app.auth)).publicPreview }
  }),
]

export const authoringActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_work_task_center_open', async ({ app, owner }, command) => {
    const { previewMcpOpenWorkTask } = await import('../../task-center')
    const { path, task } = await previewMcpOpenWorkTask(owner, command.args)
    await app.navigateToNativeView(path)
    return { state: 'completed', result: { path, task } }
  }),
  workspaceAction('storyforge_work_append_original', async ({ app, owner, row, file }) => {
    if (file?.kind !== 'original' || !row.nativeVolumeUid) throw mcpUnavailable()
    const { appendMcpOriginal } = await import('../../original-import')
    return { state: 'committed', result: await appendMcpOriginal(app.auth, owner, file, row.nativeVolumeUid) }
  }),
  workspaceAction('storyforge_node_flow_read', async ({ app, owner }, command) => {
    const { readMcpNodeFlow, nativeNodeJsonForDisclosure } = await import('../../node-flows')
    const flow = await readMcpNodeFlow(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ ...flow, graphJson: nativeNodeJsonForDisclosure(flow.graphJson) })], { type: 'application/json' })
    return { state: 'completed', result: { flowId: flow.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, 'storyforge-node-flow-' + flow.id + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_node_flow_open', async ({ app, owner }, command) => {
    const { openMcpNodeWorkspace } = await import('../../node-workspace')
    return openMcpNodeWorkspace(owner, app.auth, command.args, path => app.navigateToNativeView(path), path => app.isNativeViewOpen(path))
  }),
  workspaceAction(['storyforge_node_flow_create', 'storyforge_node_flow_edit'], async ({ app, owner, pending, row }, command) => {
    const { writeMcpNodeFlow } = await import('../../node-flows')
    if (!pending.nodeFlowApprovalHash) throw mcpUnavailable()
    const result = await writeMcpNodeFlow(owner, app.auth, command.args, row.id, pending.nodeFlowApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_node_flow_remove', async ({ app, owner, pending, row }, command) => {
    const { removeMcpNodeFlow } = await import('../../node-flows')
    if (!pending.nodeFlowApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await removeMcpNodeFlow(owner, app.auth, command.args, row.id, pending.nodeFlowApprovalHash) }
  }),
  workspaceAction('storyforge_node_workflow_experiment', async ({ app, pending, row }, command) => {
    const { runMcpExperiment } = await import('../../workflow-experiment')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    const revision = pending.experimentRevision
    if (!revision || !signal) throw mcpUnavailable()
    return app.withProseStream(() => runMcpExperiment(app.auth, command.args, app.attachments,
      revision, pending.model, app.proseStream, signal))
  }),
  workspaceAction('storyforge_node_legacy_workflow_copy', async ({ app, owner, row }, command) => {
    const { copyMcpLegacyWorkflow } = await import('../../node-flows')
    return { state: 'committed', result: await copyMcpLegacyWorkflow(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_node_run_read', async ({ app, owner }, command) => {
    const { readMcpNodeRunPart } = await import('../../node-flows')
    const result = await readMcpNodeRunPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([result.content], { type: 'application/json' })
    return { state: 'completed', result: { runId: result.row.id, part: result.part, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, `storyforge-node-run-${result.row.id}-${result.part}.json`, app.auth.signal) } }
  }),
  workspaceAction(['storyforge_node_run_start', 'storyforge_node_run_model_start'], async ({ app, owner, pending, row }, command) => {
    const { startMcpNodeRun } = await import('../../node-runs')
    if (command.name === 'storyforge_node_run_model_start' && !pending.nodeRunModels?.length) throw mcpUnavailable()
    return startMcpNodeRun(owner, app.auth, command.args, row.id, pending.nodeRunModels)
  }),
  workspaceAction('storyforge_node_run_recover', async ({ app, owner, row }, command) => {
    const { recoverMcpNodeRun } = await import('../../node-runs')
    return { state: 'committed', result: await recoverMcpNodeRun(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_node_run_resume', async ({ app, owner, pending, row }, command) => {
    const { resumeMcpNodeRun } = await import('../../node-runs')
    if (!pending.nodeRunModels) throw mcpUnavailable()
    return resumeMcpNodeRun(owner, app.auth, command.args, row.id, pending.nodeRunModels)
  }),
  workspaceAction('storyforge_node_run_control', async ({ app, owner, row }, command) => {
    const { controlMcpNodeRun } = await import('../../node-run-control')
    const { flowId, runId, executionId } = command.args
    if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeNodeRunControl: { flowId, runId, executionId } } })) throw mcpUnavailable()
    return controlMcpNodeRun(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_node_candidate_read', async ({ app, owner }, command) => {
    const { readMcpNodeCandidate } = await import('../../node-candidates')
    const { candidate, summary } = await readMcpNodeCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([candidate.output], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { ...summary,
      attachment: await app.attachments.add(blob, 'storyforge-node-candidate-' + summary.runId + '.txt', app.auth.signal) } }
  }),
  workspaceAction(['storyforge_node_candidate_revise', 'storyforge_node_candidate_decide'],
    async ({ app, owner, pending, row }, command) => {
    const { applyMcpNodeCandidateChange } = await import('../../node-candidates')
    if (!pending.nodeFlowApprovalHash) throw mcpUnavailable()
    return applyMcpNodeCandidateChange(owner, app.auth, command.args, row.id, pending.nodeFlowApprovalHash)
  }),
  workspaceAction([
    'storyforge_work_constitution_generate',
    'storyforge_work_constitution_read',
    'storyforge_work_constitution_change',
    'storyforge_work_annotation_generate',
    'storyforge_work_annotation_read',
    'storyforge_work_annotation_change',
  ], async ({ app, owner, pending, row }, command) => {
    if (!pending.factRunReviewHash) throw mcpUnavailable()
    const { executeMcpFactRun } = await import('../../fact-runs')
    const native = await executeMcpFactRun(owner, app.auth, command, pending.factRunReviewHash, pending.model,
      app.cancellableRequests.get(row.id)?.controller.signal ?? app.auth.signal, async nativeFactRun => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeRunId: nativeFactRun.runId, nativeFactRun } })
        if (!saved) throw mcpUnavailable()
      })
    if (!('content' in native)) return native
    const attachment = await app.attachments.add(new Blob([native.content], { type: 'application/json' }),
      command.name + '.json', app.auth.signal, undefined, () => assertWorkspaceCommitAuthority(app.auth))
    return { state: 'completed', result: { attachment } }
  }),
  workspaceAction([
    'storyforge_work_retrieval_read',
    'storyforge_work_retrieval_policy',
    'storyforge_work_retrieval_index',
    'storyforge_fact_memory_export',
    'storyforge_fact_candidate_import',
  ], async ({ app, owner, pending, row }, command) => {
    if (!pending.retrievalReviewHash) throw mcpUnavailable()
    const { executeMcpRetrieval } = await import('../../retrieval')
    const native = await executeMcpRetrieval(owner, app.auth, command, pending.retrievalReviewHash, row.id)
    if ('blob' in native) {
      const attachment = await app.attachments.add(native.blob, native.filename, app.auth.signal, undefined,
        () => assertWorkspaceCommitAuthority(app.auth))
      return { state: 'completed', result: { attachment } }
    }
    return { state: 'committed', result: native }
  }),
  workspaceAction('storyforge_work_consistency_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpConsistencyAudit } = await import('../../consistency-audit')
    return startMcpConsistencyAudit(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_consistency_read', async ({ app, owner }, command) => {
    const { readMcpConsistencyAuditAttachment } = await import('../../consistency-audit')
    const { content, type, filename } = await readMcpConsistencyAuditAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { chapterId: command.args.chapterId, runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_work_consistency_resume', async ({ app, owner }, command) => {
    const { resumeMcpConsistencyAudit } = await import('../../consistency-audit')
    return resumeMcpConsistencyAudit(owner, app.auth, command.args)
  }),
  workspaceAction(['storyforge_work_quality_start', 'storyforge_work_quality_revise'], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../quality-review')
    const onRunPrepared = async (nativeRunId: number) => {
      if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
    }
    return command.name === 'storyforge_work_quality_start'
      ? native.startMcpQualityReview(owner, app.auth, command.args, pending.model, onRunPrepared)
      : native.startMcpQualityRevision(owner, app.auth, command.args, pending.model, pending.qualityRecheckModel, pending.qualityReview?.contentHash, onRunPrepared)
  }),
  workspaceAction('storyforge_work_quality_read', async ({ app, owner }, command) => {
    const { readMcpQualityAttachment } = await import('../../quality-review')
    const { content, type, filename } = await readMcpQualityAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { chapterId: command.args.chapterId, runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_work_quality_decide', async ({ app, owner, row }, command) => {
    const { decideMcpQualityRevision } = await import('../../quality-review')
    return decideMcpQualityRevision(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_quality_abandon', async ({ app, owner, row }, command) => {
    const { abandonMcpQualityRevision } = await import('../../quality-review')
    return abandonMcpQualityRevision(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_inspiration_fragment_change', async ({ app, owner, row }, command) => {
    const { changeMcpInspirationFragment } = await import('../../inspiration')
    return { state: 'committed', result: await changeMcpInspirationFragment(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction(['storyforge_work_inspiration_read', 'storyforge_work_inspiration_run_read'],
    async ({ app, owner, pending }, command) => {
    const native = await import('../../inspiration')
    const artifact = command.name === 'storyforge_work_inspiration_read'
      ? await native.readMcpInspirationItem(owner, command.args.item) : await native.readMcpInspirationRunArtifact(owner, command.args)
    if ('previewHash' in artifact && artifact.previewHash !== pending.inspirationApprovalHash) throw new McpActionError('conflict', new ProjectCopyText('/source_7b886ac8dcb42116e9e374e7', 'The exact inspiration attachment changed. Review the new source.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([artifact.content], { type: artifact.type }), artifact.filename, app.auth.signal)
    return { state: 'completed', result: { attachment } }
  }),
  workspaceAction('storyforge_work_inspiration_version_export', async ({ app, owner, pending }, command) => {
    const { exportMcpInspirationVersion } = await import('../../inspiration')
    const original = await exportMcpInspirationVersion(owner, command.args)
    if (original.previewHash !== pending.inspirationApprovalHash) throw new McpActionError('conflict', new ProjectCopyText('/source_a8dd15bf389a969f517638bf', 'The native inspiration export changed. Review the new file.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([original.content], { type: original.type }), original.filename, app.auth.signal)
    return { state: 'completed', result: { attachment } }
  }),
  workspaceAction('storyforge_work_inspiration_version_apply', async ({ app, owner, pending, row }, command) => {
    const { applyMcpInspirationVersion } = await import('../../inspiration-adoption')
    const result = await applyMcpInspirationVersion(owner, app.auth, command.args, row.id, pending.inspirationApprovalHash)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_work_inspiration_prompt_read', async ({ app, owner }, command) => {
    const { readMcpInspirationPrompt } = await import('../../inspiration-prompt')
    const { content } = await readMcpInspirationPrompt(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }), 'storyforge-inspiration-prompt.json', app.auth.signal)
    return { state: 'completed', result: { attachment } }
  }),
  workspaceAction('storyforge_work_inspiration_prompt_change', async ({ app, owner, row }, command) => {
    const { changeMcpInspirationPrompt } = await import('../../inspiration-prompt')
    return { state: 'committed', result: await changeMcpInspirationPrompt(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_inspiration_prompt_draft_change', async ({ app, owner, row }, command) => {
    const { changeMcpInspirationPromptDraft } = await import('../../inspiration-prompt')
    return { state: 'committed', result: await changeMcpInspirationPromptDraft(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_inspiration_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpInspiration } = await import('../../inspiration')
    return startMcpInspiration(owner, app.auth, command.args, pending.inspirationApprovalHash, pending.model, async nativeRunId => {
      if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_inspiration_run_change', async ({ app, owner, row }, command) => {
    const { decideMcpInspirationCandidate } = await import('../../inspiration')
    return decideMcpInspirationCandidate(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_creative_rules_read', async ({ app, owner }, command) => {
    const { prepareMcpCreativeRulesRead } = await import('../../creative-rules')
    const result = await prepareMcpCreativeRulesRead(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([result.content], { type: 'application/json' }), 'storyforge-creative-rules.json', app.auth.signal)
    return { state: 'completed', result: { recordId: result.review.recordId, attachment } }
  }),
  workspaceAction('storyforge_work_creative_rules_write', async ({ app, owner, row }, command) => {
    const { writeMcpCreativeRules } = await import('../../creative-rules')
    return { state: 'committed', result: await writeMcpCreativeRules(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_creative_rules_run_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpCreativeRulesRun } = await import('../../creative-rules-run')
    return startMcpCreativeRulesRun(owner, app.auth, command.args, pending.creativeRulesApprovalHash, pending.model, async nativeRunId => {
      if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_creative_rules_run_read', async ({ app, owner }, command) => {
    const { readMcpCreativeRulesRunArtifact } = await import('../../creative-rules-run')
    const result = await readMcpCreativeRulesRunArtifact(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([result.content], { type: result.type }), result.filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_work_creative_rules_run_change', async ({ app, owner, row }, command) => {
    const { decideMcpCreativeRulesRun } = await import('../../creative-rules-run')
    return decideMcpCreativeRulesRun(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_style_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpStyle } = await import('../../style-learning')
    const result = await startMcpStyle(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_work_style_read', async ({ app, owner }, command) => {
    const { readMcpStyleArtifact } = await import('../../style-learning')
    const { content, mimeType, filename } = await readMcpStyleArtifact(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type: mimeType }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_work_style_control', async ({ app, owner }, command) => {
    const { decideMcpStyle } = await import('../../style-learning')
    return { state: command.args.decision.kind === 'adopt' ? 'committed' : 'completed',
      result: await decideMcpStyle(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_work_style_profile_read', async ({ app, owner }, command) => {
    const { readMcpStyleProfile } = await import('../../style-profile')
    const { content, filename } = await readMcpStyleProfile(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }), filename, app.auth.signal)
    return { state: 'completed', result: { attachment } }
  }),
  workspaceAction('storyforge_work_style_profile_change', async ({ app, owner, row }, command) => {
    const { changeMcpStyleProfile } = await import('../../style-profile')
    return { state: 'committed', result: await changeMcpStyleProfile(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_style_calibration_start', async ({ app, owner, pending, row }, command) => {
    const session = await app.calibrationSession()
    return { state: 'candidate_ready', result: await session.start(owner, app.auth, command.args, row.id, pending.model) }
  }),
  workspaceAction('storyforge_work_style_calibration_read', async ({ app, owner }, command) => {
    const { text, filename } = (await app.calibrationSession()).readArtifact(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename, app.auth.signal)
    return { state: 'completed', result: { attachment } }
  }),
  workspaceAction('storyforge_work_style_calibration_save', async ({ app, owner, row }, command) => {
    const session = await app.calibrationSession()
    return { state: 'committed', result: await session.save(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_entity_rename_preview', async ({ app, owner, pending }, command) => {
    const { previewMcpEntityRename } = await import('../../entity-rename')
    const { preview, previewHash } = await previewMcpEntityRename(owner, app.auth, command.args)
    const approved = pending.authorText?.entityRename
    if (!approved || preview.entity.name !== approved.oldName || preview.newName !== approved.newName) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_9497a72f6ba5352adb411853', 'The selected entity changed after the author reviewed it.'))
    }
    const { baseline: _baseline, ...details } = preview
    const result = { previewHash, entity: preview.entity, newName: preview.newName, blockers: preview.blockers,
      changedRecords: preview.changes.length, chapterReplacements: preview.chapterReplacementCount, manualReviewCount: preview.manualReview.length }
    const blob = new Blob([JSON.stringify({ ...details, previewHash })], { type: 'application/json' })
    const attachment = await app.attachments.add(blob, 'storyforge-entity-rename-preview.json', app.auth.signal, undefined,
      async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { ...result, attachment } }
  }),
  workspaceAction('storyforge_work_entity_rename_apply', async ({ app, owner, pending, row }, command) => {
    if (!pending.entityRenamePreview) throw mcpUnavailable()
    const { applyMcpEntityRename } = await import('../../entity-rename')
    return { state: 'committed', result: await applyMcpEntityRename(owner, app.auth, row.id, command.args, pending.entityRenamePreview) }
  }),
  workspaceAction('storyforge_work_entity_rename_undo', async ({ app, owner, pending, row }, command) => {
    if (!pending.entityRenameUndo) throw mcpUnavailable()
    const { undoMcpEntityRename } = await import('../../entity-rename')
    return { state: 'committed', result: await undoMcpEntityRename(owner, app.auth, row.id, command.args, pending.entityRenameUndo) }
  }),
  workspaceAction('storyforge_work_manuscript_replace_preview', async ({ app, owner }, command) => {
    const api = await import('../../manuscript-replace')
    const { describeMcpTextChanges } = await import('../../author-text')
    const { matches, changes, ...details } = await api.previewMcpManuscriptReplacement(owner, app.auth, command.args)
    const result = { ...details, matchedChapters: matches.length, changedRecords: changes.length,
      changeCount: changes.reduce((sum, change) => sum + change.count, 0) }
    const blob = new Blob([JSON.stringify({ ...result, matches, changes: describeMcpTextChanges(changes) })], { type: 'application/json' })
    const attachment = await app.attachments.add(blob, 'storyforge-manuscript-replacement-preview.json', app.auth.signal,
      undefined, () => api.assertMcpManuscriptSource(owner, app.auth, command.args, details.sourceRevision))
    return { state: 'completed', result: { ...result, attachment } }
  }),
  workspaceAction('storyforge_work_manuscript_replace_apply', async ({ app, owner, pending, row }, command) => {
    if (!pending.manuscriptReplacement) throw mcpUnavailable()
    const { applyMcpManuscriptReplacement } = await import('../../manuscript-replace')
    return { state: 'committed', result: await applyMcpManuscriptReplacement(owner, app.auth, row.id, command.args, pending.manuscriptReplacement) }
  }),
  workspaceAction('storyforge_work_world_derive', async ({ app, owner, row }, command) => {
    if (!row.nativeWorkspaceUid) throw mcpUnavailable()
    const { deriveMcpNovelWorld } = await import('../../derivation')
    return { state: 'committed', result: await deriveMcpNovelWorld(app.auth, owner, row.nativeWorkspaceUid, command.args) }
  }),
  workspaceAction('storyforge_work_info_update', async ({ app, owner, row }, command) => {
    const { commitMcpWorkInfo } = await import('../../work-info')
    return { state: 'committed', result: await commitMcpWorkInfo(app.auth, owner, command.args, row) }
  }),
  workspaceAction('storyforge_work_info_description_read', async ({ app, owner }, command) => {
    const { readMcpWorkInfoDescription } = await import('../../work-info')
    const { expectedUpdatedAt } = command.args
    const text = readMcpWorkInfoDescription(owner, expectedUpdatedAt)
    const attachment = await app.attachments.add(new Blob([text], { type: 'text/markdown;charset=utf-8' }),
      `storyforge-work-${owner.scope.workId}-description.md`, app.auth.signal)
    try {
      readMcpWorkInfoDescription(await readAuthorizedWorkspace(app.auth), expectedUpdatedAt)
      return { state: 'completed', result: { workId: owner.scope.workId, expectedUpdatedAt, attachment } }
    } catch (error) {
      app.attachments.release(attachment.id)
      throw error
    }
  }),
  workspaceAction('storyforge_work_note_read', async ({ app, owner }, command) => {
    const { readMcpWorkNote } = await import('../../work-notes')
    const { detail, text } = await readMcpWorkNote(app.auth, owner, command.args)
    const id = detail.kind === 'sticky' ? detail.noteId : detail.chapterId
    const attachment = await app.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
      `storyforge-${detail.kind}-note-${id}.txt`, app.auth.signal)
    return { state: 'completed', result: { note: detail, attachment } }
  }),
  workspaceAction('storyforge_work_note_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.workNoteApprovalRevision) throw mcpUnavailable()
    const { commitMcpWorkNoteChange } = await import('../../work-notes')
    return { state: 'committed', result: await commitMcpWorkNoteChange(app.auth, owner, command.args.change, pending.workNoteApprovalRevision, row) }
  }),
  workspaceAction('storyforge_work_release_export', async ({ app, owner }, command) => {
    const { authorizeMcpWorkExport, exportMcpWorkRelease } = await import('../../product-exports')
    const { blob, filename, ...readback } = await exportMcpWorkRelease(owner, command.args)
    assertMcpAuthorization(app.auth)
    return { state: 'completed', result: {
      ...readback, attachment: await app.attachments.add(blob, filename, app.auth.signal, undefined, async () => {
        await authorizeMcpWorkExport(await readAuthorizedWorkspace(app.auth), command.args)
      }),
    } }
  }),
  workspaceAction([
    'storyforge_work_export_text',
    'storyforge_project_export_backup',
    'storyforge_project_export_workspace_package',
  ], async ({ app, owner }, command) => {
    const { exportMcpLiveWorkspace } = await import('../../product-exports')
    const { blob, filename, ...readback } = await exportMcpLiveWorkspace(owner, command)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, undefined, async () => {
      await readAuthorizedWorkspace(app.auth)
    })
    return { state: 'completed', result: { ...readback, attachment } }
  }),
]
