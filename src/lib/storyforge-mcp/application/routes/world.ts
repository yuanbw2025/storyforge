import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace,
} from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { originRunCommands, worldOriginRunKind, worldviewDecisions } from '../commands'
import { type QueryRoute, type ActionRoute, query, action, workspaceAction } from '../routing'

export const worldQueries: readonly QueryRoute[] = [
  query('storyforge_world_work_list', async ({ app }, command) => {
    const { listMcpWorldWorks } = await import('../../world-works')
    return { state: 'available', result: await listMcpWorldWorks(app.auth, command.args.offset ?? 0) }
  }),
  query('storyforge_world_work_receipt', async ({ app }, command) => {
    const { readMcpWorldWorkSelection } = await import('../../world-works')
    const actual = await readMcpWorldWorkSelection(app.auth, command.args.operationId)
    if (!actual) throw mcpUnavailable()
    return { state: 'committed', operationId: command.args.operationId, result: actual }
  }),
  query('storyforge_worldview_fields', async ({ owner }, command) => {
    const { listMcpWorldviewFields } = await import('../../worldview')
    return { state: 'available', result: await listMcpWorldviewFields(owner!, command.args) }
  }),
  query('storyforge_worldview_candidate_get', async ({ owner }, command) => {
    const { getMcpWorldviewCandidate } = await import('../../worldview')
    return { state: 'available', result: (await getMcpWorldviewCandidate(owner!, command.args.runId)).status }
  }),
  query('storyforge_story_core_fields', async ({ owner }) => {
    const { listMcpStoryCoreFields } = await import('../../story-core')
    return { state: 'available', result: await listMcpStoryCoreFields(owner!) }
  }),
  query('storyforge_story_core_generation_source', async ({ owner }, command) => {
    const { getMcpStoryCoreSource } = await import('../../story-core-generation')
    return { state: 'available', result: await getMcpStoryCoreSource(owner!, command.args.worldGroupId) }
  }),
  query('storyforge_story_core_task_get', async ({ owner }, command) => {
    const { getMcpStoryCoreRun } = await import('../../story-core-generation')
    return { state: 'available', result: (await getMcpStoryCoreRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_codex_catalog', async ({ owner }, command) => {
    const { getMcpCodexCatalog } = await import('../../codex')
    return { state: 'available', result: await getMcpCodexCatalog(owner!, command.args) }
  }),
  query('storyforge_codex_production_status', async ({ owner }, command) => {
    const { getMcpCodexProduction } = await import('../../codex-production')
    return { state: 'available', result: await getMcpCodexProduction(owner!, command.args.target) }
  }),
  query('storyforge_codex_entries', async ({ owner }, command) => {
    const { listMcpCodexEntries } = await import('../../codex')
    return { state: 'available', result: await listMcpCodexEntries(owner!, command.args) }
  }),
  query('storyforge_story_arc_list', async ({ owner }, command) => {
    const { listMcpStoryArcs } = await import('../../story-arcs')
    return { state: 'available', result: await listMcpStoryArcs(owner!, command.args.afterArcId) }
  }),
  query('storyforge_story_arc_source', async ({ owner }, command) => {
    const { getMcpStoryArcSource } = await import('../../story-arc-generation')
    return { state: 'available', result: await getMcpStoryArcSource(owner!, command.args.worldGroupId) }
  }),
  query('storyforge_story_arc_run_get', async ({ owner }, command) => {
    const { getMcpStoryArcRun } = await import('../../story-arc-generation')
    return { state: 'available', result: (await getMcpStoryArcRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_history_text_get', async ({ owner }, command) => {
    const { describeMcpHistoryText } = await import('../../history-text')
    return { state: 'available', result: await describeMcpHistoryText(owner!, command.args.worldGroupId ?? null) }
  }),
  query('storyforge_history_event_run_source', async ({ owner }, command) => {
    const { describeMcpHistoryEventSource } = await import('../../history-event-authoring')
    return { state: 'available', result: await describeMcpHistoryEventSource(owner!, command.args) }
  }),
  query('storyforge_history_keyword_run_source', async ({ owner }, command) => {
    const { describeMcpHistoryKeywordSource } = await import('../../history-keyword-authoring')
    return { state: 'available', result: await describeMcpHistoryKeywordSource(owner!, command.args) }
  }),
  query('storyforge_world_rules_state', async ({ owner }, command) => {
    const { describeMcpWorldRules } = await import('../../world-rules')
    return { state: 'available', result: await describeMcpWorldRules(owner!, command.args) }
  }),
  query('storyforge_world_power_list', async ({ owner }, command) => {
    const { listMcpPowerRecords } = await import('../../power-authoring')
    return { state: 'available', result: await listMcpPowerRecords(owner!, command.args) }
  }),
  query('storyforge_world_power_run_source', async ({ owner }, command) => {
    const { describeMcpPowerRunSource } = await import('../../power-authoring')
    return { state: 'available', result: await describeMcpPowerRunSource(owner!, command.args) }
  }),
  query([
    'storyforge_history_text_run_status',
    'storyforge_history_event_run_status',
    'storyforge_history_keyword_run_status',
    'storyforge_world_power_run_status',
  ], async ({ owner }, command) => {
    const { describeMcpWorldOriginRun } = await import('../../world-origin-runs')
    return { state: 'available', result: await describeMcpWorldOriginRun(owner!, worldOriginRunKind(command.name), command.args.target) }
  }),
  query('storyforge_history_analysis_source', async ({ owner }, command) => {
    const { getMcpHistoryAnalysisSource } = await import('../../history-analysis')
    return { state: 'available', result: await getMcpHistoryAnalysisSource(owner!, command.args) }
  }),
  query('storyforge_history_analysis_status', async ({ owner }, command) => {
    const { getMcpHistoryAnalysisStatus } = await import('../../history-analysis')
    return { state: 'available', result: await getMcpHistoryAnalysisStatus(owner!, command.args.target) }
  }),
  query('storyforge_history_drafts_list', async ({ owner }, command) => {
    const { listMcpHistoryDrafts } = await import('../../history-drafts')
    return { state: 'available', result: await listMcpHistoryDrafts(owner!, command.args.worldGroupId) }
  }),
  query('storyforge_history_list', async ({ owner }, command) => {
    const { listMcpHistory } = await import('../../history')
    return { state: 'available', result: await listMcpHistory(owner!, command.args.kind, command.args.afterItemId) }
  }),
  query('storyforge_world_structure_generation_source', async ({ owner }, command) => {
    const { readMcpWorldGroupGenerationSource } = await import('../../world-group-generation')
    return { state: 'available', result: await readMcpWorldGroupGenerationSource(owner!, command.args.target) }
  }),
  query('storyforge_world_structure_generation_status', async ({ owner }, command) => {
    const { getMcpWorldGroupGeneration } = await import('../../world-group-generation')
    return { state: 'available', result: await getMcpWorldGroupGeneration(owner!, command.args.target) }
  }),
  query('storyforge_world_structure_list', async ({ owner }, command) => {
    const { listMcpWorldStructure } = await import('../../world-structure')
    return { state: 'available', result: await listMcpWorldStructure(owner!, command.args) }
  }),
  query('storyforge_world_release_list', async ({ app, owner }, command) => {
    const { listMcpWorldReleases } = await import('../../world-release')
    return { state: 'available', result: await listMcpWorldReleases(owner!, app.auth, command.args.beforeVersion) }
  }),
  query('storyforge_world_release_describe', async ({ app, owner }, command) => {
    const { describeMcpWorldRelease } = await import('../../world-release')
    return { state: 'available', result: await describeMcpWorldRelease(owner!, app.auth, command.args) }
  }),
  query('storyforge_world_release_search', async ({ app, owner }, command) => {
    const { searchMcpWorldRelease } = await import('../../world-release')
    return { state: 'available', result: await searchMcpWorldRelease(owner!, app.auth, command.args) }
  }),
  query('storyforge_world_source_list', async ({ owner }, command) => {
    const { listMcpWorldSources } = await import('../../world-sharing')
    return { state: 'available', result: await listMcpWorldSources(owner!, command.args.afterReceiptId) }
  }),
  query('storyforge_world_revision_list', async ({ owner }, command) => {
    const { listMcpWorldRevisions } = await import('../../world-release')
    return { state: 'available', result: await listMcpWorldRevisions(owner!, command.args.beforeRevision) }
  }),
  query('storyforge_world_revision_compare', async ({ app, owner }, command) => {
    const { compareMcpWorldRevisions } = await import('../../world-release')
    return { state: 'available', result: await compareMcpWorldRevisions(owner!, app.auth, command.args) }
  }),
  query('storyforge_world_revision_preview', async ({ owner }, command) => {
    const { previewMcpWorldRevision } = await import('../../world-release')
    return { state: 'available', result: await previewMcpWorldRevision(owner!, command.args) }
  }),
  query('storyforge_world_narrative_compile_preview', async ({ app, owner }, command) => {
    const { previewMcpNarrativeCompilation } = await import('../../narrative-compilation')
    return { state: 'available', result: await previewMcpNarrativeCompilation(owner!, app.auth, command.args) }
  }),
  query('storyforge_world_narrative_compile_list', async ({ app, owner }, command) => {
    const { listMcpNarrativeCompilations } = await import('../../narrative-compilation')
    return { state: 'available', result: await listMcpNarrativeCompilations(owner!, app.auth, command.args.beforeRunId) }
  }),
  query('storyforge_world_narrative_compile_get', async ({ app, owner }, command) => {
    const { getMcpNarrativeCompilation } = await import('../../narrative-compilation')
    return { state: 'available', result: await getMcpNarrativeCompilation(owner!, app.auth, command.args.runId) }
  }),
]

export const worldActions: readonly ActionRoute[] = [
  action('storyforge_world_work_select', async ({ app, pending, row }) => {
    if (!pending.worldWorkSelection) throw mcpUnavailable()
    const { commitMcpWorldWorkSelection } = await import('../../world-works')
    const result = await commitMcpWorldWorkSelection(app.auth, pending.worldWorkSelection, row)
    const { useProjectStore } = await import('../../../../stores/project')
    await useProjectStore.getState().loadProjects()
    await app.navigateToNativeView(result.path)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_story_core_field_read', async ({ app, owner }, command) => {
    const { readMcpStoryCoreField } = await import('../../story-core')
    const { field, witness, path } = await readMcpStoryCoreField(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    if (witness.value === undefined) return { state: 'completed', result: { field, path, present: false, recordId: witness.recordId } }
    const blob = new Blob([witness.value], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { field, path, present: true, recordId: witness.recordId, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, 'storyforge-story-' + field + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_story_core_field_save', async ({ app, owner, row }, command) => {
    const { saveMcpStoryCoreField } = await import('../../story-core')
    const result = await saveMcpStoryCoreField(owner, app.auth, command.args, row.id)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_story_core_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpStoryCore } = await import('../../story-core-generation')
    const result = await generateMcpStoryCore(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_story_core_candidate_read', async ({ app, owner }, command) => {
    const { readMcpStoryCoreCandidate } = await import('../../story-core-generation')
    const { candidate, draft, summary } = await readMcpStoryCoreCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([candidate.draft], { type: 'application/json' })
    return { state: 'completed', result: { runId: summary.runId, field: draft.field, candidateHash: command.args.candidateHash,
      attachment: await app.attachments.add(blob, 'storyforge-story-candidate-' + draft.field + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_story_core_response_read', async ({ app, owner }, command) => {
    const { readMcpStoryCoreResponse } = await import('../../story-core-generation')
    const { original, field } = await readMcpStoryCoreResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([original.raw], { type: 'text/plain;charset=utf-8' })
    const { responseHash, attempt } = original
    return { state: 'completed', result: { runId: command.args.runId, field, responseHash, attempt,
      attachment: await app.attachments.add(blob, 'storyforge-story-original-' + field + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_story_core_candidate_revise', async ({ app, owner, row }, command) => {
    const { reviseMcpStoryCoreCandidate } = await import('../../story-core-generation')
    return { state: 'committed', result: await reviseMcpStoryCoreCandidate(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_story_core_candidate_decide', async ({ app, owner }, command) => {
    const { decideMcpStoryCoreCandidate } = await import('../../story-core-generation')
    return decideMcpStoryCoreCandidate(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_story_arc_read', async ({ app, owner }, command) => {
    const { readMcpStoryArc } = await import('../../story-arcs')
    const original = await readMcpStoryArc(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
    return { state: 'completed', result: { arcId: original.arc.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, 'storyforge-story-arc-' + original.arc.id + '.json', app.auth.signal) } }
  }),
  workspaceAction(['storyforge_story_arc_create', 'storyforge_story_arc_update', 'storyforge_story_arc_stage_edit'],
    async ({ app, owner, pending, row }, command) => {
    const { writeMcpStoryArc } = await import('../../story-arcs')
    if (!pending.storyArcApprovalHash) throw mcpUnavailable()
    const result = await writeMcpStoryArc(owner, app.auth, command.args, row.id, pending.storyArcApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_story_arc_remove', async ({ app, owner, pending, row }, command) => {
    const { removeMcpStoryArc } = await import('../../story-arcs')
    if (!pending.storyArcApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await removeMcpStoryArc(owner, app.auth, command.args, row.id, pending.storyArcApprovalHash) }
  }),
  workspaceAction('storyforge_history_text_read', async ({ app, owner }, command) => {
    const { readMcpHistoryText } = await import('../../history-text')
    const { original } = await readMcpHistoryText(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { recordId: original.recordId, expectedRevision: original.expectedRevision,
      attachment: await app.attachments.add(new Blob([JSON.stringify(original)], { type: 'application/json' }),
        'storyforge-history-text-' + original.recordId + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_history_text_save', async ({ app, owner, row }, command) => {
    const { saveMcpHistoryText } = await import('../../history-text')
    return { state: 'committed', result: await saveMcpHistoryText(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_world_rules_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpWorldRulesRead } = await import('../../world-rules')
    const plan = await prepareMcpWorldRulesRead(owner, command.args)
    if (plan.approvalHash !== pending.worldRulesApproval?.hash) throw new McpActionError('conflict', new ProjectCopyText('/source_d0ede73c3e40852ae51ce81e', 'The original rules or manifest changed after review.'))
    await readAuthorizedWorkspace(app.auth)
    const type = command.args.part === 'manifest' ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8'
    return { state: 'completed', result: { part: command.args.part, expectedRevision: plan.expectedRevision, estimatedTokens: plan.estimatedTokens,
      attachment: await app.attachments.add(new Blob([plan.content], { type }), plan.filename, app.auth.signal) } }
  }),
  workspaceAction(['storyforge_world_rules_change', 'storyforge_world_rules_remove'], async ({ app, owner, pending, row }, command) => {
    const { applyMcpWorldRulesChange } = await import('../../world-rules')
    const approval = pending.worldRulesApproval
    if (!approval) throw mcpUnavailable()
    const result = await applyMcpWorldRulesChange(owner, app.auth, command.args, row.id, approval.hash, approval.nodeId)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction(['storyforge_world_rules_draft_retry', 'storyforge_world_rules_draft_discard'],
    async ({ app, owner, pending, row }, command) => {
    const rules = await import('../../world-rules')
    const approval = pending.worldRulesApproval
    if (!approval) throw mcpUnavailable()
    if (command.name === 'storyforge_world_rules_draft_retry') return { state: 'committed',
      result: await rules.retryMcpWorldRulesDraft(owner, app.auth, command.args, row.id, approval.hash) }
    return { state: 'completed', result: await rules.discardMcpWorldRulesDraft(owner, app.auth, command.args, approval.hash) }
  }),
  workspaceAction('storyforge_world_power_record_read', async ({ app, owner }, command) => {
    const { readMcpPowerRecord } = await import('../../power-authoring')
    const { content } = await readMcpPowerRecord(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const { table, recordId } = command.args
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
    return { state: 'completed', result: { table, recordId,
      attachment: await app.attachments.add(blob, `storyforge-${table}-${recordId}.json`, app.auth.signal) } }
  }),
  workspaceAction(['storyforge_world_power_change', 'storyforge_world_power_remove'], async ({ app, owner, pending, row }, command) => {
    const { applyMcpPowerManual } = await import('../../power-manual')
    const approval = pending.powerManualApproval
    if (!approval) throw mcpUnavailable()
    const result = await applyMcpPowerManual(owner, app.auth, command.args, row.id, approval.hash, approval.stageId)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction(originRunCommands.start, async ({ app, owner, pending, row }, command) => {
    if (!pending.worldOriginRunStart) throw mcpUnavailable()
    const { startMcpWorldOriginRun } = await import('../../world-origin-runs')
    return startMcpWorldOriginRun(owner, app.auth, command.args, pending.worldOriginRunStart, pending.model, row.id, async nativeRunId => {
      if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
    })
  }),
  workspaceAction(originRunCommands.read, async ({ app, owner }, command) => {
    const { readMcpWorldOriginRunPart } = await import('../../world-origin-runs')
    const kind = worldOriginRunKind(command.name)
    const { content } = await readMcpWorldOriginRunPart(owner, kind, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
      attachment: await app.attachments.add(blob, `storyforge-${kind === 'power' ? 'power' : 'history'}-${command.args.runId}-${command.args.part.kind}.txt`, app.auth.signal) } }
  }),
  workspaceAction(originRunCommands.change, async ({ app, owner, pending, row }, command) => {
    if (!pending.worldOriginRunChange) throw mcpUnavailable()
    const { changeMcpWorldOriginRun } = await import('../../world-origin-runs')
    return changeMcpWorldOriginRun(owner, app.auth, worldOriginRunKind(command.name),
      command.args, pending.worldOriginRunChange, pending.model, row.id)
  }),
  workspaceAction('storyforge_history_analysis_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpHistoryAnalysis } = await import('../../history-analysis')
    return startMcpHistoryAnalysis(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_history_analysis_read', async ({ app, owner }, command) => {
    const { readMcpHistoryAnalysisPart } = await import('../../history-analysis')
    const part = await readMcpHistoryAnalysisPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
      attachment: await app.attachments.add(new Blob([part.content], { type: 'text/plain;charset=utf-8' }),
        'storyforge-history-' + command.args.part.kind + '-' + command.args.runId + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_history_analysis_control', async ({ app, owner, row }, command) => {
    const { executeMcpHistoryAnalysisControl } = await import('../../history-analysis')
    return executeMcpHistoryAnalysisControl(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_history_drafts_read', async ({ app, owner }, command) => {
    const { readMcpHistoryDrafts } = await import('../../history-drafts')
    const { current } = await readMcpHistoryDrafts(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(current.value)], { type: 'application/json' })
    return { state: 'completed', result: { revision: current.revision, attachment: await app.attachments.add(blob,
      'storyforge-history-keyword-drafts.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_history_drafts_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.historyDraftChange) throw mcpUnavailable()
    const { applyMcpHistoryDraftChange } = await import('../../history-drafts')
    return { state: 'committed', result: await applyMcpHistoryDraftChange(owner, app.auth, command.args, row.id, pending.historyDraftChange) }
  }),
  workspaceAction('storyforge_history_read', async ({ app, owner }, command) => {
    const { readMcpHistory } = await import('../../history')
    const item = await readMcpHistory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(item)], { type: 'application/json' })
    return { state: 'completed', result: { kind: command.args.kind, itemId: item.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, `storyforge-history-${command.args.kind}-${item.id}.json`, app.auth.signal) } }
  }),
  workspaceAction(['storyforge_history_create', 'storyforge_history_edit', 'storyforge_history_remove'],
    async ({ app, owner, pending, row }, command) => {
    const { applyMcpHistoryChange } = await import('../../history')
    if (!pending.historyApprovalHash) throw mcpUnavailable()
    const result = await applyMcpHistoryChange(owner, app.auth, command.args, row.id, pending.historyApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_world_structure_generation_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpWorldGroupGeneration } = await import('../../world-group-generation')
    return startMcpWorldGroupGeneration(app.auth, owner, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    }, app.cancellableRequests.get(row.id)?.controller.signal)
  }),
  workspaceAction('storyforge_world_structure_generation_read', async ({ app, owner }, command) => {
    const { readMcpWorldGroupGenerationPart } = await import('../../world-group-generation')
    const { summary, content, filename, mimeType, contentHash } = await readMcpWorldGroupGenerationPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type: mimeType }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: summary.runId, contentHash, attachment } }
  }),
  workspaceAction('storyforge_world_structure_generation_change', async ({ app, owner, row }, command) => {
    const { applyMcpWorldGroupGenerationDecision } = await import('../../world-group-generation')
    return applyMcpWorldGroupGenerationDecision(app.auth, owner, command.args, row.id)
  }),
  workspaceAction('storyforge_world_structure_read', async ({ app, owner }, command) => {
    const { row: original, path } = await (await import('../../world-structure')).readMcpWorldStructureRecord(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
    return { state: 'completed', result: { kind: command.args.kind, itemId: original.id, expectedRevision: command.args.expectedRevision, path,
      attachment: await app.attachments.add(blob, `storyforge-world-${command.args.kind}-${original.id}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_world_structure_change', async ({ app, owner, pending, row }, command) => {
    const { applyMcpWorldStructure } = await import('../../world-structure')
    if (!pending.worldStructureApprovalHash) throw mcpUnavailable()
    const result = await applyMcpWorldStructure(owner, app.auth, command.args, row.id, pending.worldStructureApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_world_structure_select_group', async ({ app, owner }, command) => {
    const { selectMcpWorldGroup } = await import('../../world-structure')
    return { state: 'completed', result: await selectMcpWorldGroup(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_story_arc_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpStoryArc } = await import('../../story-arc-generation')
    return generateMcpStoryArc(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_story_arc_candidate_read', async ({ app, owner }, command) => {
    const { readMcpStoryArcCandidate } = await import('../../story-arc-generation')
    const { candidate } = await readMcpStoryArcCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const artifact = candidate.payload.creativeArtifact
    const review = artifact && { status: artifact.status, issueCodes: artifact.issues.map(issue => issue.code) }
    const blob = new Blob([JSON.stringify({ draft: candidate.draft, review })], { type: 'application/json' })
    return { state: 'completed', result: { runId: command.args.runId, candidateHash: command.args.candidateHash,
      attachment: await app.attachments.add(blob, 'storyforge-arc-candidate-' + command.args.runId + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_story_arc_response_read', async ({ app, owner }, command) => {
    const { readMcpStoryArcResponse } = await import('../../story-arc-generation')
    const { raw, responseHash, attempt } = await readMcpStoryArcResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: command.args.runId, responseHash, attempt,
      attachment: await app.attachments.add(blob, 'storyforge-arc-original-' + command.args.runId + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_story_arc_candidate_revise', async ({ app, owner, row }, command) => {
    const { reviseMcpStoryArcCandidate } = await import('../../story-arc-generation')
    return { state: 'committed', result: await reviseMcpStoryArcCandidate(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_story_arc_candidate_decide', async ({ app, owner }, command) => {
    const { decideMcpStoryArcCandidate } = await import('../../story-arc-generation')
    return decideMcpStoryArcCandidate(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_codex_entry_read', async ({ app, owner }, command) => {
    const { readMcpCodexEntry } = await import('../../codex')
    const { entry, category, review } = await readMcpCodexEntry(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ entry, category })], { type: 'application/json' })
    return { state: 'completed', result: { entryId: entry.id, expectedRevision: command.args.expectedRevision, path: review.path,
      attachment: await app.attachments.add(blob, `storyforge-codex-entry-${entry.id}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_codex_entry_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.codexApprovalHash) throw mcpUnavailable()
    const { writeMcpCodexEntry } = await import('../../codex')
    return { state: 'committed', result: await writeMcpCodexEntry(owner, app.auth, command.args, row.id, pending.codexApprovalHash) }
  }),
  workspaceAction('storyforge_codex_category_read', async ({ app, owner }, command) => {
    const { readMcpCodexCategory } = await import('../../codex-categories')
    const { row: category, path } = await readMcpCodexCategory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(category)], { type: 'application/json' })
    return { state: 'completed', result: { categoryId: category.id, categoryRevision: command.args.expectedRevision, path,
      attachment: await app.attachments.add(blob, `storyforge-codex-category-${category.id}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_codex_category_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.codexCategoryChange) throw mcpUnavailable()
    const { writeMcpCodexCategory } = await import('../../codex-categories')
    return { state: 'committed', result: await writeMcpCodexCategory(owner, app.auth, command.args, pending.codexCategoryChange, row.id) }
  }),
  workspaceAction('storyforge_codex_production_start', async ({ app, owner, pending, row }, command) => {
    if (!pending.codexProduction) throw mcpUnavailable()
    const { startMcpCodexProduction } = await import('../../codex-production')
    return startMcpCodexProduction(owner, app.auth, command.args, pending.codexProduction, pending.model, row, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_codex_production_read', async ({ app, owner }, command) => {
    const { readMcpCodexProductionPart } = await import('../../codex-production')
    const part = await readMcpCodexProductionPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
      attachment: await app.attachments.add(new Blob([part.content], { type: part.type }), part.name, app.auth.signal) } }
  }),
  workspaceAction('storyforge_codex_production_control', async ({ app, owner, pending, row }, command) => {
    const { controlMcpCodexProduction } = await import('../../codex-production')
    return controlMcpCodexProduction(owner, app.auth, command.args, row, pending.model)
  }),
  workspaceAction('storyforge_worldview_field_read', async ({ app, owner }, command) => {
    const { readMcpWorldviewField } = await import('../../worldview')
    const { spec, sourceHash, worldGroupId, value } = await readMcpWorldviewField(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ field: spec.field, value, sourceHash, worldGroupId }, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { field: spec.field, sourceHash, worldGroupId,
      attachment: await app.attachments.add(blob, 'worldview-' + spec.field + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_worldview_field_save', async ({ app, owner, row }, command) => {
    const { saveMcpWorldviewField } = await import('../../worldview')
    const result = await saveMcpWorldviewField(owner, app.auth, command.args, row.id)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_worldview_field_generate', async ({ app, owner, pending, row }, command) => {
    if (!pending.worldviewGeneration) throw mcpUnavailable()
    const { generateMcpWorldviewCandidate } = await import('../../worldview')
    const generated = await generateMcpWorldviewCandidate(owner, app.auth, command.args, pending.worldviewGeneration, pending.model, async nativeRunId => {
      const updated = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!updated) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result: generated }
  }),
  workspaceAction('storyforge_worldview_candidate_read', async ({ app, owner }, command) => {
    const { checkMcpWorldviewCandidate } = await import('../../worldview')
    const { status, candidate } = await checkMcpWorldviewCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([candidate.draft], { type: 'application/json' })
    return { state: 'completed', result: { ...status,
      attachment: await app.attachments.add(blob, 'worldview-candidate-' + status.runId + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_worldview_run_received_read', async ({ app, owner }, command) => {
    const { readMcpWorldviewResponse } = await import('../../worldview')
    const { text, ...receipt } = await readMcpWorldviewResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([text], { type: 'text/plain' })
    return { state: 'completed', result: { ...receipt,
      attachment: await app.attachments.add(blob, 'worldview-model-response-' + receipt.runId + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_worldview_run_end', async ({ app, owner, row }, command) => {
    const { endMcpWorldviewRun } = await import('../../worldview')
    return endMcpWorldviewRun(owner, app.auth, command.args, row.id)
  }),
  workspaceAction([
    'storyforge_worldview_candidate_revise',
    'storyforge_worldview_candidate_adopt',
    'storyforge_worldview_candidate_reject',
  ], async ({ app, owner, row }, command) => {
    const { decideMcpWorldviewCandidate } = await import('../../worldview')
    return decideMcpWorldviewCandidate(owner, app.auth, command.args, worldviewDecisions[command.name], row.id,
      command.name === 'storyforge_worldview_candidate_revise' ? command.args.draft : undefined)
  }),
  workspaceAction('storyforge_world_narrative_compile_start', async ({ app, owner, row }, command) => {
    const { startMcpNarrativeCompilation } = await import('../../narrative-compilation')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal) throw mcpUnavailable()
    return startMcpNarrativeCompilation(owner, app.auth, command.args, row, signal)
  }),
  workspaceAction('storyforge_world_narrative_compile_control', async ({ app, owner, row }, command) => {
    const { controlMcpNarrativeCompilation } = await import('../../narrative-compilation')
    const { runId } = command.args
    const bound = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId: runId } })
    if (!bound) throw mcpUnavailable()
    return controlMcpNarrativeCompilation(owner, app.auth, command.args, bound, app.cancellableRequests.get(row.id)?.controller.signal)
  }),
  workspaceAction('storyforge_world_narrative_compile_read', async ({ app, owner }, command) => {
    const { readMcpNarrativeCompilationPart } = await import('../../narrative-compilation')
    const { content, kind, hash } = await readMcpNarrativeCompilationPart(owner, app.auth, command.args, true)
    if (content === undefined) throw mcpUnavailable()
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { runId: command.args.runId, kind, hash,
      attachment: await app.attachments.add(new Blob([content], { type: 'application/json' }),
        `storyforge-narrative-compilation-${command.args.runId}-${kind}.json`, app.auth.signal, hash,
        async () => { await readAuthorizedWorkspace(app.auth) }) } }
  }),
  workspaceAction('storyforge_world_narrative_compile_seal', async ({ app, owner, pending, row }, command) => {
    if (!pending.narrativeCompileSealPlan) throw mcpUnavailable()
    const { sealMcpNarrativeCompilation } = await import('../../narrative-compilation')
    return sealMcpNarrativeCompilation(owner, app.auth, command.args, pending.narrativeCompileSealPlan, row)
  }),
  workspaceAction('storyforge_world_revision_freeze', async ({ app, owner }, command) => {
    const { freezeMcpWorldRevision } = await import('../../world-release')
    return { state: 'committed', result: await freezeMcpWorldRevision(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_world_release_publish', async ({ app, owner }, command) => {
    const { publishMcpWorldRevision } = await import('../../world-release')
    return { state: 'committed', result: await publishMcpWorldRevision(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_world_release_open_product', async ({ app, owner }, command) => {
    const { flushPendingEditsV1 } = await import('../../../authoring/pending-edit-coordinator')
    const { prepareMcpWorldProductHandoff } = await import('../../world-release')
    await flushPendingEditsV1()
    const { handoff, path } = await prepareMcpWorldProductHandoff(owner, app.auth, command.args)
    await assertWorkspaceCommitAuthority(app.auth)
    await app.navigateToNativeView(path)
    return { state: 'completed', result: { handoff, path } }
  }),
  workspaceAction([
    'storyforge_world_narrative_query_options',
    'storyforge_world_narrative_query',
    'storyforge_world_narrative_query_read',
  ], async ({ app, owner }, command) => {
    const api = await import('../../world-narrative-query')
    if (command.name === 'storyforge_world_narrative_query_read') {
      const { blob, ...readback } = await api.readMcpNarrativeQueryOriginals(owner, app.auth, command.args)
      const attachment = await app.attachments.add(blob, 'world-narrative-evidence-' + command.args.releaseId + '.json',
        app.auth.signal, undefined, async () => {
          await api.prepareMcpNarrativeQuery(await readAuthorizedWorkspace(app.auth), app.auth, command.args)
        })
      return { state: 'completed', result: { ...readback, attachment } }
    }
    const result = command.name === 'storyforge_world_narrative_query_options'
      ? await api.listMcpNarrativeQueryOptions(owner, app.auth, command.args)
      : await api.runMcpNarrativeQuery(owner, app.auth, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
  workspaceAction('storyforge_world_source_attach', async ({ app, owner, file }) => {
    if (file?.kind !== 'world-package') throw mcpUnavailable()
    const { attachMcpWorldSource } = await import('../../world-sharing')
    return { state: 'committed', result: await attachMcpWorldSource(owner, app.auth, file) }
  }),
  workspaceAction(['storyforge_world_release_export_package', 'storyforge_world_source_export'], async ({ app, owner }, command) => {
    const api = await import('../../world-sharing')
    const { blob, filename, ...source } = command.name === 'storyforge_world_release_export_package'
      ? await api.exportMcpWorldPackage(owner, app.auth, command.args)
      : await api.exportMcpWorldSource(owner, app.auth, command.args.declarationHash)
    return { state: 'completed', result: {
      ...source, attachment: await app.attachments.add(blob, filename, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_world_release_read', async ({ app, owner }, command) => {
    const { readMcpWorldRelease } = await import('../../world-release')
    const { content, ...readback } = await readMcpWorldRelease(owner, app.auth, command.args)
    assertMcpAuthorization(app.auth)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: {
      ...readback, attachment: await app.attachments.add(blob, 'world-release-' + command.args.releaseId + '.txt', app.auth.signal),
    } }
  }),
]
