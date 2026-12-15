import { mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const continuityQueries: readonly QueryRoute[] = [
  query('storyforge_work_character_driven_list', async ({ owner }) => {
    const { describeMcpCharacterDrivenPlans } = await import('../../character-driven')
    return { state: 'available', result: await describeMcpCharacterDrivenPlans(owner!) }
  }),
  query(['storyforge_work_character_driven_run_source', 'storyforge_work_character_driven_run_get'], async ({ owner }, command) => {
    const native = await import('../../character-driven-run')
    return { state: 'available', result: command.name === 'storyforge_work_character_driven_run_source'
      ? await native.describeMcpCharacterDrivenSource(owner!, command.args)
      : (await native.getMcpCharacterDrivenRun(owner!, command.args.runId)).summary }
  }),
  query(['storyforge_work_character_revision_source', 'storyforge_work_character_revision_get'], async ({ owner }, command) => {
    const native = await import('../../character-revision-run')
    return { state: 'available', result: command.name === 'storyforge_work_character_revision_source'
      ? await native.describeMcpCharacterRevisionSource(owner!, command.args)
      : (await native.getMcpCharacterRevisionRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_character_list', async ({ owner }, command) => {
    const { listMcpCharacters } = await import('../../characters')
    return { state: 'available', result: await listMcpCharacters(owner!, command.args.afterCharacterId) }
  }),
  query(['storyforge_character_lifecycle_source', 'storyforge_character_lifecycle_get'], async ({ owner }, command) => {
    const native = await import('../../character-lifecycle')
    return { state: 'available', result: command.name === 'storyforge_character_lifecycle_source' ?
      await native.getMcpCharacterLifecycleSource(owner!, command.args) : (await native.readMcpCharacterLifecycleRun(owner!, command.args.runId)).summary }
  }),
  query(['storyforge_character_supplement_source', 'storyforge_character_supplement_get'], async ({ owner }, command) => {
    const native = await import('../../character-supplement')
    return { state: 'available', result: command.name === 'storyforge_character_supplement_source'
      ? await native.describeMcpCharacterSupplementSource(owner!, command.args)
      : (await native.readMcpCharacterSupplementRun(owner!, command.args.runId)).summary }
  }),
  query(['storyforge_work_storyline_progress_source', 'storyforge_work_storyline_progress_get'], async ({ owner }, command) => {
    const native = await import('../../storyline-progress')
    const value = command.name === 'storyforge_work_storyline_progress_source'
      ? await native.describeMcpStorylineProgressSource(owner!, command.args)
      : (await native.readMcpStorylineProgressRun(owner!, command.args.runId)).summary
    return { state: 'available', result: value }
  }),
  query(['storyforge_character_generation_source', 'storyforge_character_generation_get'], async ({ owner }, command) => {
    const native = await import('../../character-generation')
    return { state: 'available', result: command.name === 'storyforge_character_generation_source'
      ? await native.describeMcpCharacterGeneration(owner!, command.args.worldGroupId)
      : (await native.readMcpCharacterGenerationRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_character_relation_list', async ({ owner }, command) => {
    const { listMcpCharacterRelations } = await import('../../character-relations')
    return { state: 'available', result: await listMcpCharacterRelations(owner!, command.args.afterRelationId) }
  }),
  query('storyforge_character_relation_graph_source', async ({ owner }, command) => {
    const { describeMcpRelationshipGraph } = await import('../../character-relations')
    return { state: 'available', result: await describeMcpRelationshipGraph(owner!, command.args.worldGroupId) }
  }),
  query(['storyforge_character_relation_extract_source', 'storyforge_character_relation_extract_get'], async ({ owner }, command) => {
    const native = await import('../../character-relation-extract')
    return { state: 'available', result: command.name === 'storyforge_character_relation_extract_source'
      ? await native.describeMcpRelationExtractionSource(owner!, command.args.worldGroupId)
      : (await native.getMcpRelationExtractionRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_work_foreshadow_list', async ({ owner }, command) => {
    const { listMcpForeshadows } = await import('../../foreshadow')
    return { state: 'available', result: await listMcpForeshadows(owner!, command.args) }
  }),
  query('storyforge_work_foreshadow_source', async ({ owner }) => {
    const { getMcpForeshadowSuggestionSource } = await import('../../foreshadow-suggestions')
    return { state: 'available', result: await getMcpForeshadowSuggestionSource(owner!) }
  }),
  query('storyforge_work_foreshadow_run_get', async ({ owner }, command) => {
    const { getMcpForeshadowSuggestionRun } = await import('../../foreshadow-suggestions')
    return { state: 'available', result: (await getMcpForeshadowSuggestionRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_work_cultivation_progress_list', async ({ owner }, command) => {
    const { listMcpCultivationProgress } = await import('../../cultivation-progress')
    return { state: 'available', result: await listMcpCultivationProgress(owner!, command.args) }
  }),
  query('storyforge_work_cultivation_progress_source', async ({ owner }, command) => {
    const { getMcpCultivationProgressSource } = await import('../../cultivation-progress')
    return { state: 'available', result: await getMcpCultivationProgressSource(owner!, command.args.chapterId) }
  }),
  query('storyforge_work_cultivation_progress_run_get', async ({ owner }, command) => {
    const { getMcpCultivationProgressRun } = await import('../../cultivation-progress')
    return { state: 'available', result: (await getMcpCultivationProgressRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_work_story_timeline_list', async ({ owner }, command) => {
    const { listMcpStoryTimeline } = await import('../../story-timeline')
    return { state: 'available', result: await listMcpStoryTimeline(owner!, command.args) }
  }),
  query('storyforge_work_story_timeline_source', async ({ owner }) => {
    const { getMcpStoryTimelineExtractionSource } = await import('../../story-timeline-extraction')
    return { state: 'available', result: await getMcpStoryTimelineExtractionSource(owner!) }
  }),
  query('storyforge_work_story_timeline_run_get', async ({ owner }, command) => {
    const { getMcpStoryTimelineExtractionRun } = await import('../../story-timeline-extraction')
    return { state: 'available', result: (await getMcpStoryTimelineExtractionRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_scene_verify_source', async ({ owner }, command) => {
    const { getMcpSceneVerificationSource } = await import('../../scene-verification')
    return { state: 'available', result: (await getMcpSceneVerificationSource(owner!, command.args)).summary }
  }),
  query('storyforge_scene_verify_report_status', async ({ owner }, command) => {
    const { getMcpSceneReport } = await import('../../scene-verification')
    return { state: 'available', result: (await getMcpSceneReport(owner!, command.args)).summary }
  }),
  query('storyforge_work_impact_status', async ({ owner }, command) => {
    const { readMcpChapterImpact } = await import('../../chapter-impact')
    return { state: 'available', result: (await readMcpChapterImpact(owner!, command.args.chapterId)).summary }
  }),
  query('storyforge_work_impact_handoff_source', async ({ owner }, command) => {
    const { getMcpImpactHandoffSource } = await import('../../impact-handoff')
    return { state: 'available', result: (await getMcpImpactHandoffSource(owner!, command.args)).summary }
  }),
  query('storyforge_work_impact_handoff_status', async ({ owner }, command) => {
    const { getMcpImpactHandoffStatus } = await import('../../impact-handoff')
    return { state: 'available', result: (await getMcpImpactHandoffStatus(owner!, command.args)).summary }
  }),
  query('storyforge_work_impact_stale_preview', async ({ owner }, command) => {
    const { getMcpImpactStalePreview } = await import('../../chapter-impact')
    return { state: 'available', result: (await getMcpImpactStalePreview(owner!, command.args.chapterId)).summary }
  }),
  query('storyforge_work_impact_patch_target', async ({ owner }, command) => {
    const { readMcpImpactPatchTarget } = await import('../../impact-patch')
    return { state: 'available', result: (await readMcpImpactPatchTarget(owner!, command.args)).summary }
  }),
  query('storyforge_work_impact_patch_status', async ({ owner }, command) => {
    const { getMcpImpactPatch } = await import('../../impact-patch')
    return { state: 'available', result: (await getMcpImpactPatch(owner!, command.args)).summary }
  }),
  query('storyforge_work_impact_rebuild_source', async ({ owner }, command) => {
    const { readMcpImpactRebuildSource } = await import('../../impact-rebuild')
    return { state: 'available', result: (await readMcpImpactRebuildSource(owner!, command.args.chapterId)).summary }
  }),
  query('storyforge_work_impact_rebuild_status', async ({ owner }, command) => {
    const { readMcpImpactRebuildRun } = await import('../../impact-rebuild')
    return { state: 'available', result: (await readMcpImpactRebuildRun(owner!, command.args)).summary }
  }),
  query('storyforge_work_impact_regeneration_source', async ({ owner }, command) => {
    const { describeMcpImpactRegenerationSource } = await import('../../impact-regeneration')
    return { state: 'available', result: await describeMcpImpactRegenerationSource(owner!, command.args) }
  }),
  query('storyforge_work_impact_regeneration_status', async ({ owner }, command) => {
    const { describeMcpImpactRegenerationRun } = await import('../../impact-regeneration')
    return { state: 'available', result: await describeMcpImpactRegenerationRun(owner!, command.args) }
  }),
  query('storyforge_work_memory_status', async ({ owner }, command) => {
    const { readMcpChapterMemory } = await import('../../chapter-memory')
    return { state: 'available', result: (await readMcpChapterMemory(owner!, command.args.chapterId)).summary }
  }),
  query('storyforge_work_memory_source', async ({ owner }, command) => {
    const { getMcpChapterMemorySource } = await import('../../chapter-memory-generation')
    return { state: 'available', result: await getMcpChapterMemorySource(owner!, command.args.chapterId) }
  }),
  query('storyforge_work_memory_run_get', async ({ owner }, command) => {
    const { getMcpChapterMemoryRun } = await import('../../chapter-memory-generation')
    return { state: 'available', result: (await getMcpChapterMemoryRun(owner!, command.args)).summary }
  }),
  query('storyforge_work_emotion_status', async ({ owner }, command) => {
    const { readMcpEmotionBeatStatus } = await import('../../emotion-beats')
    return { state: 'available', result: (await readMcpEmotionBeatStatus(owner!, command.args.chapterId)).summary }
  }),
  query('storyforge_work_emotion_source', async ({ owner }, command) => {
    const { getMcpEmotionGenerationSource } = await import('../../emotion-beat-generation')
    return { state: 'available', result: await getMcpEmotionGenerationSource(owner!, command.args.chapterId) }
  }),
  query('storyforge_work_emotion_run_get', async ({ owner }, command) => {
    const { getMcpEmotionRun } = await import('../../emotion-beat-generation')
    return { state: 'available', result: (await getMcpEmotionRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_work_state_list', async ({ owner }, command) => {
    const { listMcpStateCards } = await import('../../state-cards')
    return { state: 'available', result: await listMcpStateCards(owner!, command.args.afterCardId) }
  }),
  query('storyforge_work_state_export_status', async ({ owner }) => {
    const { previewMcpStateExport } = await import('../../state-cards')
    return { state: 'available', result: (await previewMcpStateExport(owner!)).summary }
  }),
  query('storyforge_work_inventory_list', async ({ owner }, command) => {
    const { listMcpInventory } = await import('../../inventory')
    return { state: 'available', result: await listMcpInventory(owner!, command.args) }
  }),
  query('storyforge_work_inventory_totals', async ({ owner }, command) => {
    const { readMcpInventoryTotals } = await import('../../inventory')
    return { state: 'available', result: await readMcpInventoryTotals(owner!, command.args) }
  }),
  query('storyforge_work_inventory_source', async ({ owner }, command) => {
    const { getMcpInventoryExtractionSource } = await import('../../inventory-extraction')
    return { state: 'available', result: await getMcpInventoryExtractionSource(owner!, command.args.range) }
  }),
  query('storyforge_work_inventory_run_get', async ({ owner }, command) => {
    const { getMcpInventoryExtractionRun } = await import('../../inventory-extraction')
    return { state: 'available', result: (await getMcpInventoryExtractionRun(owner!, command.args.runId)).summary }
  }),
  query('storyforge_work_knowledge_list', async ({ owner }, command) => {
    const { listMcpKnowledge } = await import('../../knowledge')
    return { state: 'available', result: await listMcpKnowledge(owner!, command.args) }
  }),
  query('storyforge_work_knowledge_projection_status', async ({ owner }, command) => {
    const { projectMcpChapterKnowledge } = await import('../../knowledge')
    return { state: 'available', result: (await projectMcpChapterKnowledge(owner!, command.args)).summary }
  }),
  query('storyforge_fact_list', async ({ owner }, command) => {
    const { listMcpFacts } = await import('../../facts')
    return { state: 'available', result: await listMcpFacts(owner!, command.args) }
  }),
]

export const continuityActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_character_read', async ({ app, owner }, command) => {
    const { readMcpCharacter } = await import('../../characters')
    const row = await readMcpCharacter(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(row)], { type: 'application/json' })
    return { state: 'completed', result: { characterId: row.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, 'storyforge-character-' + row.id + '.json', app.auth.signal) } }
  }),
  workspaceAction(['storyforge_character_create', 'storyforge_character_update'], async ({ app, owner, pending, row }, command) => {
    const { writeMcpCharacter } = await import('../../characters')
    if (!pending.characterApprovalHash) throw mcpUnavailable()
    const result = await writeMcpCharacter(owner, app.auth, command.args, row.id, pending.characterApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_character_remove', async ({ app, owner, pending, row }, command) => {
    const { removeMcpCharacter } = await import('../../character-removal')
    if (!pending.characterApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await removeMcpCharacter(owner, app.auth, command.args, row.id, pending.characterApprovalHash) }
  }),
  workspaceAction('storyforge_work_character_driven_read', async ({ app, owner }, command) => {
    const { prepareMcpCharacterDrivenRead } = await import('../../character-driven')
    const { content } = await prepareMcpCharacterDrivenRead(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const { planId, expectedRevision } = command.args
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }),
      `storyforge-character-driven-plan-${planId}.json`, app.auth.signal)
    return { state: 'completed', result: { planId, expectedRevision, attachment } }
  }),
  workspaceAction('storyforge_work_character_driven_run_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpCharacterDrivenRun } = await import('../../character-driven-run')
    return startMcpCharacterDrivenRun(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_character_driven_run_read', async ({ app, owner }, command) => {
    const { readMcpCharacterDrivenRunAttachment } = await import('../../character-driven-run')
    const { content, type, filename } = await readMcpCharacterDrivenRunAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_work_character_driven_run_change', async ({ app, owner, row }, command) => {
    const { decideMcpCharacterDrivenRun } = await import('../../character-driven-run')
    return decideMcpCharacterDrivenRun(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_character_revision_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpCharacterRevision } = await import('../../character-revision-run')
    return startMcpCharacterRevision(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_character_revision_read', async ({ app, owner }, command) => {
    const { readMcpCharacterRevisionAttachment } = await import('../../character-revision-run')
    const { content, type, filename } = await readMcpCharacterRevisionAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_work_character_revision_change', async ({ app, owner, row }, command) => {
    const { decideMcpCharacterRevision } = await import('../../character-revision-run')
    return decideMcpCharacterRevision(owner, app.auth, command.args, row.id)
  }),
  workspaceAction([
    'storyforge_work_character_driven_change',
    'storyforge_work_character_driven_remove',
    'storyforge_work_character_driven_adopt_volumes',
  ], async ({ app, owner, pending, row }, command) => {
    const { applyMcpCharacterDrivenChange } = await import('../../character-driven')
    if (!pending.characterDrivenApprovalHash) throw mcpUnavailable()
    const change = command.name === 'storyforge_work_character_driven_change' ? command.args.change
      : command.name === 'storyforge_work_character_driven_remove' ? { action: 'remove-plan' as const, planId: command.args.planId }
        : { action: 'adopt-volumes' as const, planId: command.args.planId, volumeIndexes: command.args.volumeIndexes }
    const result = await applyMcpCharacterDrivenChange(owner, app.auth, { expectedRevision: command.args.expectedRevision, change }, row.id, pending.characterDrivenApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_character_lifecycle_generate', async ({ app, owner, pending, row }, command) => {
    const { startMcpCharacterLifecycle } = await import('../../character-lifecycle')
    const result = await startMcpCharacterLifecycle(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_character_generation_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpCharacterGeneration } = await import('../../character-generation')
    return startMcpCharacterGeneration(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_character_generation_read', async ({ app, owner }, command) => {
    const { readMcpCharacterGenerationAttachment } = await import('../../character-generation')
    const { content, type, filename } = await readMcpCharacterGenerationAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_character_generation_change', async ({ app, owner, row }, command) => {
    const { decideMcpCharacterGeneration } = await import('../../character-generation')
    return decideMcpCharacterGeneration(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_character_supplement_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpCharacterSupplement } = await import('../../character-supplement')
    return startMcpCharacterSupplement(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_character_supplement_read', async ({ app, owner }, command) => {
    const { readMcpCharacterSupplementAttachment } = await import('../../character-supplement')
    const { content, type, filename } = await readMcpCharacterSupplementAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_character_supplement_change', async ({ app, owner, row }, command) => {
    const { decideMcpCharacterSupplement } = await import('../../character-supplement')
    return decideMcpCharacterSupplement(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_storyline_progress_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpStorylineProgress } = await import('../../storyline-progress')
    return startMcpStorylineProgress(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_storyline_progress_read', async ({ app, owner }, command) => {
    const { readMcpStorylineProgressAttachment } = await import('../../storyline-progress')
    const { content, type, filename } = await readMcpStorylineProgressAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_work_storyline_progress_change', async ({ app, owner, row }, command) => {
    const { decideMcpStorylineProgress } = await import('../../storyline-progress')
    return decideMcpStorylineProgress(owner, app.auth, command.args, row)
  }),
  workspaceAction([
    'storyforge_character_lifecycle_candidate_read',
    'storyforge_character_lifecycle_response_read',
    'storyforge_character_lifecycle_revise',
    'storyforge_character_lifecycle_decide',
  ], async ({ app, owner, row }, command) => {
    const native = await import('../../character-lifecycle')
    switch (command.name) {
      case 'storyforge_character_lifecycle_candidate_read': {
        const current = await native.readMcpCharacterLifecycleCandidate(owner, command.args)
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([current.candidate.draft], { type: 'application/json' }),
          'storyforge-character-lifecycle-candidate.json', app.auth.signal)
        return { state: 'completed', result: { ...current.summary, attachment } }
      }
      case 'storyforge_character_lifecycle_response_read': {
        const current = await native.readMcpCharacterLifecycleRun(owner, command.args.runId, command.args.expectedLastSequence)
        const original = current.responses.find(item => item.responseHash === command.args.responseHash)
        if (!original) throw mcpUnavailable()
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([original.raw], { type: 'text/plain;charset=utf-8' }),
          'storyforge-character-lifecycle-response.txt', app.auth.signal)
        return { state: 'completed', result: { runId: command.args.runId, responseHash: original.responseHash, attachment } }
      }
      case 'storyforge_character_lifecycle_revise':
        return { state: 'committed', result: await native.reviseMcpCharacterLifecycle(owner, app.auth, command.args, row.id) }
      case 'storyforge_character_lifecycle_decide': return native.decideMcpCharacterLifecycle(owner, app.auth, command.args)
    }
  }),
  workspaceAction('storyforge_character_relation_graph_read', async ({ app, owner }, command) => {
    const { readMcpRelationshipGraph } = await import('../../character-relations')
    const { projection, expectedRevision } = await readMcpRelationshipGraph(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const file = new Blob([JSON.stringify(projection, null, 2)], { type: 'application/json' })
    const attachment = await app.attachments.add(file, `storyforge-relationship-graph-${projection.worldGroupId ?? 'workspace'}.json`, app.auth.signal)
    return { state: 'completed', result: { worldGroupId: projection.worldGroupId, expectedRevision, attachment } }
  }),
  workspaceAction('storyforge_character_relation_read', async ({ app, owner }, command) => {
    const { readMcpCharacterRelation } = await import('../../character-relations')
    const row = await readMcpCharacterRelation(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(row)], { type: 'application/json' })
    return { state: 'completed', result: { relationId: row.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, 'storyforge-relationship-' + row.id + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_character_relation_extract_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpRelationExtraction } = await import('../../character-relation-extract')
    return startMcpRelationExtraction(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_character_relation_extract_read', async ({ app, owner }, command) => {
    const { readMcpRelationExtractionAttachment } = await import('../../character-relation-extract')
    const { content, type, filename } = await readMcpRelationExtractionAttachment(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type }), filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, attachment } }
  }),
  workspaceAction('storyforge_character_relation_extract_change', async ({ app, owner, row }, command) => {
    const { decideMcpRelationExtraction } = await import('../../character-relation-extract')
    return decideMcpRelationExtraction(owner, app.auth, command.args, row.id)
  }),
  workspaceAction(['storyforge_character_relation_create', 'storyforge_character_relation_update'],
    async ({ app, owner, pending, row }, command) => {
    const { writeMcpCharacterRelation } = await import('../../character-relations')
    if (!pending.characterApprovalHash) throw mcpUnavailable()
    const result = await writeMcpCharacterRelation(owner, app.auth, command.args, row.id, pending.characterApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_character_relation_remove', async ({ app, owner, pending, row }, command) => {
    const { removeMcpCharacterRelation } = await import('../../character-relations')
    if (!pending.characterApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await removeMcpCharacterRelation(owner, app.auth, command.args, row.id, pending.characterApprovalHash) }
  }),
  workspaceAction('storyforge_work_foreshadow_read', async ({ app, owner }, command) => {
    const { readMcpForeshadow } = await import('../../foreshadow')
    const { row: original } = await readMcpForeshadow(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
    return { state: 'completed', result: { foreshadowId: original.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, `storyforge-foreshadow-${original.id}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_foreshadow_write', async ({ app, owner, pending, row }, command) => {
    const { writeMcpForeshadow } = await import('../../foreshadow')
    if (!pending.foreshadowApprovalHash) throw mcpUnavailable()
    const result = await writeMcpForeshadow(owner, app.auth, command.args, row.id, pending.foreshadowApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_work_story_timeline_read', async ({ app, owner }, command) => {
    const { readMcpStoryTimelineEvent } = await import('../../story-timeline')
    const { row: original } = await readMcpStoryTimelineEvent(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
    return { state: 'completed', result: { eventId: original.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, `storyforge-story-timeline-${original.id}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_story_timeline_write', async ({ app, owner, pending, row }, command) => {
    const { writeMcpStoryTimeline } = await import('../../story-timeline')
    if (!pending.storyTimelineApprovalHash) throw mcpUnavailable()
    const result = await writeMcpStoryTimeline(owner, app.auth, command.args, row.id, pending.storyTimelineApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction(['storyforge_work_story_timeline_generate', 'storyforge_work_story_timeline_resume'],
    async ({ app, owner, pending, row }, command) => {
    const { extractMcpStoryTimeline } = await import('../../story-timeline-extraction')
    return extractMcpStoryTimeline(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_story_timeline_adopt', async ({ app, owner }, command) => {
    return (await import('../../story-timeline-extraction')).adoptMcpStoryTimelineExtraction(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_work_story_timeline_abandon', async ({ app, owner, row }, command) => {
    return (await import('../../story-timeline-extraction')).abandonMcpStoryTimelineExtraction(owner, app.auth, command.args, row.id)
  }),
  workspaceAction(['storyforge_work_story_timeline_candidate_read', 'storyforge_work_story_timeline_response_read'],
    async ({ app, owner }, command) => {
    const { readMcpStoryTimelineCandidate, readMcpStoryTimelineResponse } = await import('../../story-timeline-extraction')
    const native = command.name === 'storyforge_work_story_timeline_candidate_read'
      ? await readMcpStoryTimelineCandidate(owner, command.args) : await readMcpStoryTimelineResponse(owner, command.args)
    const isOriginal = 'original' in native
    const blob = new Blob([isOriginal ? native.original : JSON.stringify(native.candidate)],
      { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...native.summary, attachment: await app.attachments.add(blob,
      isOriginal ? 'storyforge-story-timeline-response.txt' : 'storyforge-story-timeline-candidate.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_foreshadow_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpForeshadowSuggestions } = await import('../../foreshadow-suggestions')
    return generateMcpForeshadowSuggestions(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction(['storyforge_work_foreshadow_candidate_read', 'storyforge_work_foreshadow_response_read'],
    async ({ app, owner }, command) => {
    const { readMcpForeshadowCandidate, readMcpForeshadowResponse } = await import('../../foreshadow-suggestions')
    const native = command.name === 'storyforge_work_foreshadow_candidate_read'
      ? await readMcpForeshadowCandidate(owner, command.args) : await readMcpForeshadowResponse(owner, command.args)
    const isOriginal = 'original' in native
    const content = isOriginal ? native.original : JSON.stringify(native.candidate)
    const blob = new Blob([content], { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...native.summary, attachment: await app.attachments.add(blob,
      isOriginal ? 'storyforge-foreshadow-response.txt' : 'storyforge-foreshadow-candidate.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_foreshadow_candidate_decide', async ({ app, owner, row }, command) => {
    return (await import('../../foreshadow-suggestions')).decideMcpForeshadowSuggestion(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_foreshadow_abandon', async ({ app, owner, row }, command) => {
    return (await import('../../foreshadow-suggestions')).abandonMcpForeshadowSuggestion(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_cultivation_progress_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpCultivationProgress } = await import('../../cultivation-progress')
    return generateMcpCultivationProgress(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_cultivation_progress_remove', async ({ app, owner, row }, command) => {
    const { removeMcpCultivationProgress } = await import('../../cultivation-progress')
    return { state: 'committed', result: await removeMcpCultivationProgress(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_cultivation_progress_context', async ({ app, owner, row }, command) => {
    const { saveMcpCultivationProgressContext } = await import('../../cultivation-progress')
    const result = await saveMcpCultivationProgressContext(owner, app.auth, command.args, row.id)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction([
    'storyforge_work_cultivation_progress_read',
    'storyforge_work_cultivation_progress_candidate_read',
    'storyforge_work_cultivation_progress_response_read',
  ], async ({ app, owner }, command) => {
    const native = await import('../../cultivation-progress')
    let result: object
    let blob: Blob
    let name: string
    if (command.name === 'storyforge_work_cultivation_progress_read') {
      const { event, path } = await native.readMcpCultivationProgressRecord(owner, command.args)
      result = { eventId: command.args.eventId, expectedRevision: command.args.expectedRevision, path }
      blob = new Blob([JSON.stringify(event)], { type: 'application/json' })
      name = `storyforge-cultivation-progress-${event.id}.json`
    } else if (command.name === 'storyforge_work_cultivation_progress_candidate_read') {
      const { candidate, summary } = await native.readMcpCultivationProgressCandidate(owner, command.args)
      result = summary
      blob = new Blob([JSON.stringify(candidate)], { type: 'application/json' })
      name = 'storyforge-cultivation-progress-candidate.json'
    } else {
      const { original, summary } = await native.readMcpCultivationProgressResponse(owner, command.args)
      result = summary
      blob = new Blob([original], { type: 'text/plain;charset=utf-8' })
      name = 'storyforge-cultivation-progress-response.txt'
    }
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...result, attachment: await app.attachments.add(blob, name, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_cultivation_progress_decide', async ({ app, owner, row }, command) => {
    return (await import('../../cultivation-progress')).decideMcpCultivationProgress(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_cultivation_progress_abandon', async ({ app, owner, row }, command) => {
    return (await import('../../cultivation-progress')).abandonMcpCultivationProgress(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_fact_read', async ({ app, owner }, command) => {
    const { readMcpFact } = await import('../../facts')
    const { fact, metadata } = await readMcpFact(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(fact)], { type: 'application/json' })
    return { state: 'completed', result: { ...metadata,
      attachment: await app.attachments.add(blob, 'storyforge-fact-' + command.args.factId + '.json', app.auth.signal) } }
  }),
  workspaceAction(['storyforge_work_inventory_generate', 'storyforge_work_inventory_resume'],
    async ({ app, owner, pending, row }, command) => {
    const { extractMcpInventory } = await import('../../inventory-extraction')
    return extractMcpInventory(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_inventory_adopt', async ({ app, owner }, command) => {
    return (await import('../../inventory-extraction')).adoptMcpInventoryExtraction(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_work_inventory_abandon', async ({ app, owner }, command) => {
    return (await import('../../inventory-extraction')).abandonMcpInventoryExtraction(owner, app.auth, command.args)
  }),
  workspaceAction(['storyforge_work_inventory_candidate_read', 'storyforge_work_inventory_response_read'],
    async ({ app, owner }, command) => {
    const { readMcpInventoryCandidate, readMcpInventoryResponse } = await import('../../inventory-extraction')
    const native = command.name === 'storyforge_work_inventory_candidate_read'
      ? await readMcpInventoryCandidate(owner, command.args) : await readMcpInventoryResponse(owner, command.args)
    const isOriginal = 'original' in native
    const blob = new Blob([isOriginal ? native.original : JSON.stringify(native.candidate)],
      { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...native.summary, attachment: await app.attachments.add(blob,
      isOriginal ? 'storyforge-inventory-response.txt' : 'storyforge-inventory-candidate.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_inventory_read', async ({ app, owner }, command) => {
    const { readMcpInventoryMovement } = await import('../../inventory')
    const { row: movement, meta } = await readMcpInventoryMovement(owner, command.args)
    const blob = new Blob([JSON.stringify(movement)], { type: 'application/json' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...meta, attachment: await app.attachments.add(blob,
      `storyforge-item-movement-${movement.id}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_impact_read', async ({ app, owner }, command) => {
    const { previewMcpChapterImpact } = await import('../../chapter-impact')
    const { graph, plan, reviews, summary } = await previewMcpChapterImpact(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ graph, plan, reviews })], { type: 'application/json' })
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(blob,
      `storyforge-chapter-${command.args.chapterId}-impact.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_impact_review', async ({ app, owner, row }, command) => {
    const { recordMcpImpactReview } = await import('../../chapter-impact')
    const result = await recordMcpImpactReview(owner, app.auth, command.args, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_work_impact_handoff_start', async ({ app, owner, row }, command) => {
    const { startMcpImpactHandoff } = await import('../../impact-handoff')
    return startMcpImpactHandoff(owner, app.auth, command.args, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_impact_handoff_complete', async ({ app, owner }, command) => {
    return (await import('../../impact-handoff')).completeMcpImpactHandoff(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_work_impact_handoff_plan_read', async ({ app, owner }, command) => {
    const { summary, output } = await (await import('../../impact-handoff')).readMcpImpactHandoffPlan(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([JSON.stringify(output)], { type: 'application/json' }),
      'storyforge-impact-post-correction-plan.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_impact_stale_apply', async ({ app, owner, row }, command) => {
    const { applyMcpImpactStale } = await import('../../chapter-impact')
    return { state: 'committed', result: await applyMcpImpactStale(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_impact_patch_create', async ({ app, owner, row }, command) => {
    const { createMcpImpactPatch } = await import('../../impact-patch')
    const result = await createMcpImpactPatch(owner, app.auth, command.args, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_work_impact_patch_candidate_read', async ({ app, owner }, command) => {
    const { previewMcpImpactPatch } = await import('../../impact-patch')
    const { candidate, summary } = await previewMcpImpactPatch(owner, command.args, 'read')
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([JSON.stringify(candidate)], { type: 'application/json' }),
      `storyforge-impact-patch-${command.args.runId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_impact_patch_decide', async ({ app, owner }, command) => {
    return (await import('../../impact-patch')).decideMcpImpactPatch(owner, app.auth, command.args)
  }),
  workspaceAction(['storyforge_work_impact_rebuild_start', 'storyforge_work_impact_rebuild_resume'],
    async ({ app, owner, row }, command) => {
    const { executeMcpImpactRebuild } = await import('../../impact-rebuild')
    return executeMcpImpactRebuild(owner, app.auth, command.args, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_impact_regeneration_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpImpactRegeneration } = await import('../../impact-regeneration')
    return startMcpImpactRegeneration(owner, app.auth, command.args, pending.model, async nativeRunId => {
      if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_impact_regeneration_read', async ({ app, owner }, command) => {
    const { prepareMcpImpactRegenerationRead } = await import('../../impact-regeneration')
    const { content, mimeType } = await prepareMcpImpactRegenerationRead(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const part = command.args.part.kind
    const attachment = await app.attachments.add(new Blob([content], { type: mimeType }),
      `storyforge-impact-rebuild-${command.args.runId}-${part}.${part === 'response' ? 'txt' : 'json'}`, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, part, attachment } }
  }),
  workspaceAction('storyforge_work_impact_regeneration_decide', async ({ app, owner }, command) => {
    const { decideMcpImpactRegeneration } = await import('../../impact-regeneration')
    return decideMcpImpactRegeneration(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_work_memory_read', async ({ app, owner }, command) => {
    const { previewMcpChapterMemory } = await import('../../chapter-memory')
    const { summary, artifact } = await previewMcpChapterMemory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([JSON.stringify(artifact)], { type: 'application/json' }),
      `storyforge-chapter-${command.args.chapterId}-memory.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_memory_review', async ({ app, owner, row }, command) => {
    const { saveMcpChapterReconciliation } = await import('../../chapter-memory')
    const result = await saveMcpChapterReconciliation(owner, app.auth, command.args, row.id)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_work_memory_foreshadow', async ({ app, owner, pending, row }, command) => {
    const { saveMcpChapterReconciliationForeshadow } = await import('../../chapter-memory')
    const result = await saveMcpChapterReconciliationForeshadow(owner, app.auth, command.args, row.id, pending.chapterMemoryForeshadowHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_work_memory_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpChapterMemory } = await import('../../chapter-memory-generation')
    return generateMcpChapterMemory(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction(['storyforge_work_memory_candidate_read', 'storyforge_work_memory_response_read'], async ({ app, owner }, command) => {
    const native = await import('../../chapter-memory-generation')
    if (command.name === 'storyforge_work_memory_candidate_read') {
      const { candidate, summary } = await native.previewMcpChapterMemoryCandidate(owner, command.args, 'candidate')
      await readAuthorizedWorkspace(app.auth)
      return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([JSON.stringify(candidate)], { type: 'application/json' }),
        `storyforge-chapter-memory-candidate-${command.args.runId}.json`, app.auth.signal) } }
    }
    const { original, summary } = await native.readMcpChapterMemoryResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([original], { type: 'text/plain;charset=utf-8' }),
      `storyforge-chapter-memory-response-${command.args.runId}.txt`, app.auth.signal) } }
  }),
  workspaceAction(['storyforge_work_memory_decide', 'storyforge_work_memory_abandon'], async ({ app, owner }, command) => {
    return (await import('../../chapter-memory-generation')).decideMcpChapterMemory(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_scene_verify_generate', async ({ app, owner, pending, row }, command) => {
    const { runMcpSceneVerification } = await import('../../scene-verification')
    return runMcpSceneVerification(owner, app.auth, command.args, row.id, pending.model)
  }),
  workspaceAction('storyforge_scene_verify_stop', async ({ app, owner }, command) => {
    return (await import('../../scene-verification')).stopMcpSceneVerification(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_scene_verify_report_read', async ({ app, owner }, command) => {
    const { readMcpSceneReport } = await import('../../scene-verification')
    const { report, summary } = await readMcpSceneReport(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([report], { type: 'text/markdown;charset=utf-8' }),
      'storyforge-scene-research.md', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_emotion_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpEmotionBeats } = await import('../../emotion-beat-generation')
    return generateMcpEmotionBeats(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_emotion_decide', async ({ app, owner, row }, command) => {
    return (await import('../../emotion-beat-generation')).decideMcpEmotionCandidate(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_emotion_abandon', async ({ app, owner, row }, command) => {
    return (await import('../../emotion-beat-generation')).abandonMcpEmotionRun(owner, app.auth, command.args, row.id)
  }),
  workspaceAction(['storyforge_work_emotion_candidate_read', 'storyforge_work_emotion_response_read'], async ({ app, owner }, command) => {
    const { readMcpEmotionCandidate, readMcpEmotionResponse } = await import('../../emotion-beat-generation')
    const native = command.name === 'storyforge_work_emotion_candidate_read'
      ? await readMcpEmotionCandidate(owner, command.args) : await readMcpEmotionResponse(owner, command.args)
    const isOriginal = 'original' in native
    const blob = new Blob([isOriginal ? native.original : JSON.stringify(native.candidate)],
      { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...native.summary, attachment: await app.attachments.add(blob,
      isOriginal ? 'storyforge-emotion-beat-response.txt' : 'storyforge-emotion-beat-candidate.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_emotion_read', async ({ app, owner }, command) => {
    const { readMcpEmotionBeat } = await import('../../emotion-beats')
    const { card, summary } = await readMcpEmotionBeat(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([JSON.stringify(card)], { type: 'application/json' }),
      `storyforge-emotion-beat-${card.id}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_emotion_write', async ({ app, owner, row }, command) => {
    const { writeMcpEmotionBeat } = await import('../../emotion-beats')
    const result = await writeMcpEmotionBeat(owner, app.auth, command.args, row.id)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_work_state_read', async ({ app, owner }, command) => {
    const { readMcpStateCard } = await import('../../state-cards')
    const original = await readMcpStateCard(owner, command.args)
    const fieldFile = command.args.view === 'fields-original'
    const blob = new Blob([fieldFile ? original.original : JSON.stringify(original.row)], { type: 'application/json;charset=utf-8' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...original.meta, attachment: await app.attachments.add(blob,
      fieldFile ? `state-card-original-${command.args.cardId}.json` : `storyforge-state-card-${command.args.cardId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_state_export', async ({ app, owner }, command) => {
    const { exportMcpStateCards } = await import('../../state-cards')
    const { summary, text, filename } = await exportMcpStateCards(owner, command.args.expectedRevision)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...summary, attachment: await app.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
      filename, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_state_write', async ({ app, owner, pending, row }, command) => {
    const { writeMcpStateCard } = await import('../../state-cards')
    if (!pending.stateCardApprovalHash) throw mcpUnavailable()
    const result = await writeMcpStateCard(owner, app.auth, command.args, row.id, pending.stateCardApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_work_inventory_write', async ({ app, owner, pending, row }, command) => {
    const { writeMcpInventory } = await import('../../inventory')
    if (!pending.inventoryApprovalHash) throw mcpUnavailable()
    const result = await writeMcpInventory(owner, app.auth, command.args, row.id, pending.inventoryApprovalHash)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction(['storyforge_work_knowledge_create', 'storyforge_work_knowledge_decide'],
    async ({ app, owner, pending, row }, command) => {
    const { writeMcpKnowledge } = await import('../../knowledge')
    if (!pending.knowledgeApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await writeMcpKnowledge(owner, app.auth, command.args, row.id, pending.knowledgeApprovalHash) }
  }),
  workspaceAction(['storyforge_work_knowledge_read', 'storyforge_work_knowledge_projection_read'], async ({ app, owner }, command) => {
    const { readMcpKnowledge, projectMcpChapterKnowledge } = await import('../../knowledge')
    const original = command.name === 'storyforge_work_knowledge_read'
      ? await readMcpKnowledge(owner, command.args)
      : await projectMcpChapterKnowledge(owner, command.args, command.args.expectedRevision)
    const event = 'event' in original
    const blob = new Blob([JSON.stringify(event ? original.event : original.value)], { type: 'application/json' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...event ? original.meta : original.summary,
      attachment: await app.attachments.add(blob, event ? 'storyforge-knowledge-event.json' : 'storyforge-chapter-knowledge.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_fact_decide', async ({ app, owner, pending, row }, command) => {
    const { decideMcpFact } = await import('../../facts')
    if (!pending.factApprovalHash) throw mcpUnavailable()
    return decideMcpFact(owner, app.auth, command.args, row.id, pending.factApprovalHash)
  }),
]
