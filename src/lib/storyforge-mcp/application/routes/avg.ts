import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const avgQueries: readonly QueryRoute[] = [
  query('storyforge_avg_authoring_consult_get', async ({ owner }, command) => {
    const { inspectMcpAvgConsultation } = await import('../../avg-consultation')
    return { state: 'available', result: await inspectMcpAvgConsultation(owner!, command.args) }
  }),
  query('storyforge_avg_authoring_get', async ({ owner }) => {
    const { readMcpAvgDraft } = await import('../../avg-authoring')
    return { state: 'available', result: (await readMcpAvgDraft(owner!)).summary }
  }),
  query('storyforge_avg_authoring_sound_get', async ({ owner }) => {
    const { readMcpAvgSoundDraft } = await import('../../avg-authoring')
    return { state: 'available', result: await readMcpAvgSoundDraft(owner!) }
  }),
  query('storyforge_avg_authoring_voice_get', async ({ owner }) => {
    const { readMcpAvgVoiceDraft } = await import('../../avg-authoring')
    return { state: 'available', result: await readMcpAvgVoiceDraft(owner!) }
  }),
  query('storyforge_avg_authoring_voice_recovery_options', async ({ owner }, command) => {
    const { readMcpAvgVoiceRecoveryOptions } = await import('../../avg-media-recovery')
    return { state: 'available', result: await readMcpAvgVoiceRecoveryOptions(owner!, command.args) }
  }),
  query('storyforge_avg_authoring_image_recovery_options', async ({ owner }, command) => {
    const { readMcpAvgImageRecoveryOptions } = await import('../../avg-media-recovery')
    return { state: 'available', result: await readMcpAvgImageRecoveryOptions(owner!, command.args) }
  }),
  query('storyforge_avg_authoring_reference_list', async ({ owner }, command) => {
    const { listMcpAvgReferences } = await import('../../avg-visual-sources')
    return { state: 'available', result: await listMcpAvgReferences(owner!, command.args.beforeId) }
  }),
  query('storyforge_avg_revision_get', async ({ owner }, command) => {
    const { inspectMcpAvgRevision } = await import('../../avg-revision')
    return { state: 'available', result: (await inspectMcpAvgRevision(owner!, command.args)).summary }
  }),
  query('storyforge_avg_authoring_media_list', async ({ owner }, command) => {
    const { listMcpAvgAuthorMedia } = await import('../../avg-authoring-media')
    return { state: 'available', result: await listMcpAvgAuthorMedia(owner!, command.args.beforeId) }
  }),
  query('storyforge_avg_authoring_media_candidate_list', async ({ owner }, command) => {
    const { listMcpAvgMediaCandidates } = await import('../../avg-media-candidates')
    return { state: 'available', result: await listMcpAvgMediaCandidates(owner!, command.args) }
  }),
  query('storyforge_avg_authoring_prototype_evidence', async ({ owner }, command) => {
    const { readMcpAvgPrototypeEvidence } = await import('../../avg-prototype')
    return { state: 'available', result: await readMcpAvgPrototypeEvidence(owner!, command.args) }
  }),
  query('storyforge_avg_authoring_assembly_inputs', async ({ owner }, command) => {
    const { listMcpAvgAssemblyInputs } = await import('../../avg-assembly-input')
    return { state: 'available', result: await listMcpAvgAssemblyInputs(owner!, command.args) }
  }),
  query('storyforge_avg_player_view', async ({ owner }, command) => {
    const { readMcpAvgPlayback } = await import('../../avg-player')
    return { state: 'available', result: await readMcpAvgPlayback(owner!, command.args.sessionId) }
  }),
  query('storyforge_avg_player_media_list', async ({ owner }, command) => {
    const { listMcpAvgMedia } = await import('../../avg-media')
    return { state: 'available', result: await listMcpAvgMedia(owner!, command.args) }
  }),
  query('storyforge_avg_player_checkpoint_list', async ({ owner }, command) => {
    const { listMcpAvgCheckpoints } = await import('../../avg-save-data')
    return { state: 'available', result: await listMcpAvgCheckpoints(owner!, command.args) }
  }),
  query('storyforge_avg_player_save_delete_preview', async ({ owner }, command) => {
    const { getMcpAvgSaveRemoval } = await import('../../avg-save-data')
    return { state: 'available', result: (await getMcpAvgSaveRemoval(owner!, command.args.sessionId)).summary }
  }),
]

export const avgActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_avg_authoring_consult_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpAvgConsultation } = await import('../../avg-consultation')
    return generateMcpAvgConsultation(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_avg_authoring_consult_read', async ({ app, owner }, command) => {
    const { readMcpAvgConsultation } = await import('../../avg-consultation')
    const { content, turnId } = await readMcpAvgConsultation(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const raw = command.args.part.kind === 'response'
    const attachment = await app.attachments.add(new Blob([content], { type: raw ? 'text/plain;charset=utf-8' : 'application/json' }),
      'storyforge-avg-consult-' + command.args.part.kind + (raw ? '.txt' : '.json'), app.auth.signal)
    return { state: 'completed', result: { turnId, kind: command.args.part.kind, attachment } }
  }),
  workspaceAction('storyforge_avg_authoring_consult_adopt', async ({ app, owner, row }, command) => {
    const { reviewMcpAvgChoice } = await import('../../avg-consultation')
    const { settings } = await reviewMcpAvgChoice(owner, command.args)
    const { adoptMcpAvgConversation } = await import('../../avg-authoring')
    return { state: 'committed', result: await adoptMcpAvgConversation(owner, app.auth, command.args.expectedRevision, settings, row.id) }
  }),
  workspaceAction('storyforge_avg_authoring_consult_archive', async ({ app, owner, row }, command) => {
    const { archiveMcpAvgConversation } = await import('../../avg-authoring')
    return { state: 'committed', result: await archiveMcpAvgConversation(owner, app.auth, command.args.expectedRevision, row.id) }
  }),
  workspaceAction(['storyforge_avg_revision_read', 'storyforge_avg_revision_save', 'storyforge_avg_revision_prepare'],
    async ({ app, owner, pending, row }, command) => {
    const native = await import('../../avg-revision')
    const approvedHash = pending.avgAuthoring?.editor?.hash
    if (!approvedHash) throw mcpUnavailable()
    if (command.name === 'storyforge_avg_revision_save') {
      return { state: 'committed', result: await native.saveMcpAvgRevision(owner, app.auth, command.args, row.id, approvedHash) }
    }
    if (command.name === 'storyforge_avg_revision_prepare') return native.prepareMcpAvgRevision(owner, app.auth, command.args, row.id, approvedHash)
    const { summary, json } = await native.inspectMcpAvgRevision(owner, command.args)
    if (summary.editorHash !== approvedHash || pending.avgAuthoring?.editor?.json !== json) throw mcpUnavailable()
    const attachment = await app.attachments.add(new Blob([json], { type: 'application/json' }), 'avg-editor-' + summary.buildId + '.json',
      app.auth.signal, undefined, async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction([
    'storyforge_avg_authoring_read',
    'storyforge_avg_authoring_save',
    'storyforge_avg_authoring_world_choices',
    'storyforge_avg_authoring_world_select',
    'storyforge_avg_authoring_editor_read',
    'storyforge_avg_authoring_editor_save',
  ], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../avg-authoring')
    switch (command.name) {
      case 'storyforge_avg_authoring_save': return { state: 'committed', result: await native.saveMcpAvgDraft(owner, app.auth, command.args, row.id) }
      case 'storyforge_avg_authoring_world_select': {
        const source = pending.avgAuthoring?.source
        if (!source) throw mcpUnavailable()
        return { state: 'committed', result: await native.selectMcpAvgWorld(owner, app.auth, command.args, row.id, source.purposeHash) }
      }
      case 'storyforge_avg_authoring_read': {
        const { settings, ...summary } = await native.discloseMcpAvgDraft(owner, command.args)
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([JSON.stringify(settings)], { type: 'application/json' }),
          'storyforge-avg-authoring-settings.json', app.auth.signal)
        return { state: 'completed', result: { ...summary, attachment } }
      }
      case 'storyforge_avg_authoring_world_choices': {
        const { page, review } = await native.readMcpAvgWorldChoices(owner, command.args)
        if (review.choices.hash !== pending.avgAuthoring?.choices?.hash) throw new McpActionError('conflict', new ProjectCopyText('/source_86b581c1fb26dd818bf005ce', 'The native world choices changed after review.'))
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([JSON.stringify(page.choices)], { type: 'application/json' }),
          'storyforge-avg-worlds.json', app.auth.signal)
        return { state: 'completed', result: { nextBeforeChoiceKey: page.nextBeforeChoiceKey, attachment } }
      }
      case 'storyforge_avg_authoring_editor_read': {
        const { json, editor } = await native.readMcpAvgEditor(owner, command.args)
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([json], { type: 'application/json' }),
          'storyforge-avg-workbench.json', app.auth.signal, editor.hash)
        return { state: 'completed', result: { ...editor, attachment } }
      }
      case 'storyforge_avg_authoring_editor_save': {
        const editor = pending.avgAuthoring?.editor
        if (!editor) throw mcpUnavailable()
        return { state: 'committed', result: await native.saveMcpAvgEditor(owner, app.auth, command.args, row.id, editor.hash) }
      }
    }
  }),
  workspaceAction('storyforge_avg_authoring_assembly_prepare', async ({ app, owner, row }, command) => {
    const { prepareMcpAvgAssembly } = await import('../../avg-assembly')
    return { state: 'committed', result: await prepareMcpAvgAssembly(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_avg_authoring_sound_change', async ({ app, owner, pending, row }, command) => {
    const { saveMcpAvgSoundDraft } = await import('../../avg-authoring')
    const hash = pending.avgAuthoring?.soundDraft?.confirmationHash
    if (!hash) throw mcpUnavailable()
    return { state: 'committed', result: await saveMcpAvgSoundDraft(owner, app.auth, command.args, row.id, hash) }
  }),
  workspaceAction('storyforge_avg_authoring_voice_change', async ({ app, owner, pending, row }, command) => {
    const { saveMcpAvgVoiceDraft } = await import('../../avg-authoring')
    const hash = pending.avgAuthoring?.voiceDraft?.confirmationHash
    if (!hash) throw mcpUnavailable()
    return { state: 'committed', result: await saveMcpAvgVoiceDraft(owner, app.auth, command.args, row.id, hash) }
  }),
  workspaceAction('storyforge_avg_authoring_voice_recovery_prepare', async ({ app, owner, pending, row }, command) => {
    if (!pending.avgMediaRecovery) throw mcpUnavailable()
    const { prepareMcpAvgVoiceRecovery } = await import('../../avg-media-recovery')
    return { state: 'committed', result: await prepareMcpAvgVoiceRecovery(owner, app.auth, command.args, row.id,
      pending.avgMediaRecovery.expectedRecoveryHash) }
  }),
  workspaceAction('storyforge_avg_authoring_image_recovery_prepare', async ({ app, owner, pending, row }, command) => {
    if (!pending.avgMediaRecovery) throw mcpUnavailable()
    const { prepareMcpAvgImageRecovery } = await import('../../avg-media-recovery')
    return { state: 'committed', result: await prepareMcpAvgImageRecovery(owner, app.auth, command.args, row.id,
      pending.avgMediaRecovery.expectedRecoveryHash) }
  }),
  workspaceAction('storyforge_avg_authoring_image_draft', async ({ app, owner, pending, row }, command) => {
    const { saveMcpAvgImageDraft } = await import('../../avg-authoring')
    return { state: 'committed', result: await saveMcpAvgImageDraft(owner, app.auth, command.args, row.id,
      pending.avgAuthoring?.imageDraft, pending.avgFamilyConsent) }
  }),
  workspaceAction('storyforge_avg_authoring_reference_read', async ({ app, owner, pending }, command) => {
    if (!pending.avgReferenceObserved) throw mcpUnavailable()
    const { discloseMcpAvgReference } = await import('../../avg-visual-sources')
    const { blob, filename, asset, source } = await discloseMcpAvgReference(owner, command.args, pending.avgReferenceObserved)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, asset.blobContentHash, async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { choiceId: command.args.choiceId, asset, source, attachment } }
  }),
  workspaceAction('storyforge_avg_authoring_visual_history_read', async ({ app, owner, pending }, command) => {
    const { inspectMcpAvgVisualHistory } = await import('../../avg-visual-sources')
    const { json, hash } = await inspectMcpAvgVisualHistory(owner, command.args)
    if (hash !== pending.avgVisualPreparationHash) throw new McpActionError('conflict', new ProjectCopyText('/source_dd6141cb97a9d3b75002a901', 'The original AVG visual source changed.'))
    const { productionId, buildId, kind } = command.args
    const attachment = await app.attachments.add(new Blob([json], { type: 'application/json' }), 'avg-' + kind + '-' + buildId + '.json',
      app.auth.signal, undefined, async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { productionId, buildId, kind, hash, attachment } }
  }),
  workspaceAction('storyforge_avg_authoring_visual_plan_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.avgVisualPreparationHash) throw mcpUnavailable()
    const { saveMcpAvgVisualChange } = await import('../../avg-visual-sources')
    return saveMcpAvgVisualChange(owner, app.auth, command.args, row.id, pending.avgVisualPreparationHash)
  }),
  workspaceAction(['storyforge_avg_authoring_visual_processing_save', 'storyforge_avg_authoring_visual_restart_prepare'],
    async ({ app, owner, pending, row }, command) => {
    if (!pending.avgVisualPreparationHash) throw mcpUnavailable()
    const { saveMcpAvgVisualPreparation } = await import('../../avg-visual-preparation')
    return saveMcpAvgVisualPreparation(owner, app.auth, command.args, row.id, pending.avgVisualPreparationHash)
  }),
  workspaceAction(['storyforge_avg_authoring_image_retain', 'storyforge_avg_authoring_visual_retain'],
    async ({ app, owner, pending, row }, command) => {
    if (!pending.avgImageRetentionHash) throw mcpUnavailable()
    const retain = command.name === 'storyforge_avg_authoring_image_retain'
      ? (await import('../../avg-authoring')).retainMcpAvgImageStage : (await import('../../avg-visual-preparation')).retainMcpAvgVisualStage
    return { state: 'committed', result: await retain(owner, app.auth, command.args, row.id, pending.avgImageRetentionHash) }
  }),
  workspaceAction('storyforge_avg_authoring_media_import', async ({ app, owner, row, file }, command) => {
    if (file?.kind !== 'avg-author-media') throw mcpUnavailable()
    const { importMcpAvgAuthorMedia } = await import('../../avg-authoring-media')
    return { state: 'committed', result: await importMcpAvgAuthorMedia(owner, app.auth, command.args, file, row.id) }
  }),
  workspaceAction('storyforge_avg_authoring_media_read', async ({ app, owner }, command) => {
    const { readMcpAvgAuthorMedia } = await import('../../avg-authoring-media')
    const { asset, blob, filename } = await readMcpAvgAuthorMedia(owner, app.auth, command.args)
    return { state: 'completed', result: { asset, attachment: await app.attachments.add(blob, filename, app.auth.signal, asset.blobContentHash) } }
  }),
  workspaceAction('storyforge_avg_authoring_media_candidate_read', async ({ app, owner }, command) => {
    const { discloseMcpAvgMediaCandidate } = await import('../../avg-media-candidates')
    const { asset, candidate, audioReview, blob, filename } = await discloseMcpAvgMediaCandidate(owner, app.auth, command.args)
    return { state: 'completed', result: { asset, candidate, ...(audioReview ? { audioReview } : {}),
      attachment: await app.attachments.add(blob, filename, app.auth.signal, asset.blobContentHash) } }
  }),
  workspaceAction('storyforge_avg_authoring_media_candidate_stage', async ({ app, owner, pending, row }, command) => {
    const { stageMcpAvgMediaCandidate } = await import('../../avg-media-stage')
    const artifact = pending.avgAuthoring?.artifact
    if (!artifact) throw mcpUnavailable()
    return stageMcpAvgMediaCandidate(owner, app.auth, command.args, row.id, artifact.hash, pending.avgAudition?.observation)
  }),
  workspaceAction('storyforge_avg_authoring_design_proposal_read', async ({ app, owner }, command) => {
    const { readMcpAvgDesignProposal } = await import('../../avg-design-proposals')
    const { blob, filename, expectedSha256, ...original } = await readMcpAvgDesignProposal(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...original, attachment: await app.attachments.add(blob, filename, app.auth.signal, expectedSha256) } }
  }),
  workspaceAction('storyforge_avg_authoring_design_proposal_stage', async ({ app, owner, pending, row }, command) => {
    const { stageMcpAvgDesignProposal } = await import('../../avg-design-proposals')
    const artifact = pending.avgAuthoring?.artifact
    if (!artifact) throw mcpUnavailable()
    return stageMcpAvgDesignProposal(owner, app.auth, command.args, row.id, artifact.hash)
  }),
  workspaceAction('storyforge_avg_authoring_design_proposal_refuse', async ({ app, owner, row }, command) => {
    const { refuseMcpAvgDesignProposal } = await import('../../avg-design-proposals')
    return refuseMcpAvgDesignProposal(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_avg_authoring_prototype_route_confirm', async ({ app, owner, row }, command) => {
    const { confirmMcpAvgPrototypeRoute } = await import('../../avg-prototype')
    return { state: 'committed', result: await confirmMcpAvgPrototypeRoute(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_avg_authoring_prototype_media_verify', async ({ app, owner, row }, command) => {
    const { verifyMcpAvgPrototypeMedia } = await import('../../avg-prototype')
    return verifyMcpAvgPrototypeMedia(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_avg_authoring_assembly_brief_read', async ({ app, owner }, command) => {
    const { readMcpAvgAssemblyBrief } = await import('../../avg-assembly')
    const { brief } = await readMcpAvgAssemblyBrief(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob(['{"brief":', brief.briefJson, ',"sourcePlan":', brief.sourcePlanJson, '}'],
      { type: 'application/json' }), 'storyforge-avg-workbench-brief.json', app.auth.signal)
    return { state: 'completed', result: { productionId: brief.productionId, briefRevision: brief.revision,
      briefHash: brief.briefHash, sourcePlanHash: brief.sourcePlanHash, attachment } }
  }),
  workspaceAction('storyforge_avg_authoring_assembly_start', async ({ app, owner, row }, command) => {
    const { startMcpAvgAssembly } = await import('../../avg-assembly')
    return startMcpAvgAssembly(owner, app.auth, command.args, row.id)
  }),
  workspaceAction([
    'storyforge_avg_authoring_assembly_input_stage',
    'storyforge_avg_authoring_assembly_candidate_read',
    'storyforge_avg_authoring_assembly_candidate_adopt',
  ], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../avg-assembly-input')
    switch (command.name) {
      case 'storyforge_avg_authoring_assembly_input_stage': {
        const artifact = pending.avgAuthoring?.artifact
        if (!artifact) throw mcpUnavailable()
        return { state: 'candidate_ready', result: await native.stageMcpAvgAssemblyInput(owner, app.auth, command.args, row.id, artifact.hash) }
      }
      case 'storyforge_avg_authoring_assembly_candidate_adopt':
        return { state: 'committed', result: await native.adoptMcpAvgAssemblyCandidate(owner, app.auth, command.args, row.id) }
      case 'storyforge_avg_authoring_assembly_candidate_read': {
        const { row, review } = await native.readMcpAvgAssemblyCandidate(owner, command.args)
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([row.payloadJson], { type: 'application/json' }),
          `storyforge-${row.artifactKey}-v${row.version}.json`, app.auth.signal, row.contentHash)
        return { state: 'completed', result: { buildId: row.buildId, artifactKey: row.artifactKey, version: row.version,
          candidateHash: review.artifact.hash, declaration: review.artifact.declaration, attachment } }
      }
    }
  }),
  workspaceAction([
    'storyforge_avg_authoring_assembly_compile',
    'storyforge_avg_authoring_assembly_preview_read',
    'storyforge_avg_authoring_assembly_preview_play',
  ], async ({ app, owner, row }, command) => {
    const native = await import('../../avg-assembly-preview')
    switch (command.name) {
      case 'storyforge_avg_authoring_assembly_compile': return native.compileMcpAvgAssembly(owner, app.auth, command.args)
      case 'storyforge_avg_authoring_assembly_preview_play':
        return { state: 'committed', result: await native.playMcpAvgAssemblyPreview(owner, app.auth, command.args, row.id) }
      case 'storyforge_avg_authoring_assembly_preview_read': {
        const { build } = await native.readMcpAvgAssemblyPreview(owner, command.args)
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([build.previewManifestJson], { type: 'application/json' }),
          'storyforge-avg-workbench-preview.json', app.auth.signal)
        return { state: 'completed', result: { buildId: build.id, previewHash: build.previewHash, packageHash: build.packageHash, attachment } }
      }
    }
  }),
  workspaceAction('storyforge_avg_player_action', async ({ app, owner, row }, command) => {
    const { applyMcpAvgAction } = await import('../../avg-player')
    return { state: 'committed', result: await applyMcpAvgAction(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_avg_player_history', async ({ app, owner }, command) => {
    const { readMcpAvgHistory } = await import('../../avg-player')
    const { entries, throughSequence, nextBeforeIndex } = await readMcpAvgHistory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(entries)], { type: 'application/json' }),
      `storyforge-avg-history-${command.args.sessionId}.json`, app.auth.signal)
    return { state: 'completed', result: { throughSequence, nextBeforeIndex, attachment } }
  }),
  workspaceAction('storyforge_avg_player_media_read', async ({ app, owner }, command) => {
    const { readMcpAvgMedia } = await import('../../avg-media')
    const { blob, asset, filename } = await readMcpAvgMedia(owner, app.auth, command.args)
    return { state: 'completed', result: { sessionId: command.args.sessionId, assetKey: asset.assetKey, assetHash: asset.assetHash,
      attachment: await app.attachments.add(blob, filename, app.auth.signal, asset.assetHash) } }
  }),
  workspaceAction([
    'storyforge_avg_player_checkpoint_save',
    'storyforge_avg_player_fork',
    'storyforge_avg_player_save_delete',
  ], async ({ app, owner, row }, command) => {
    const native = await import('../../avg-save-data')
    switch (command.name) {
      case 'storyforge_avg_player_checkpoint_save': return { state: 'committed', result: await native.saveMcpAvgCheckpoint(owner, app.auth, command.args, row.id) }
      case 'storyforge_avg_player_fork': return { state: 'committed', result: await native.forkMcpAvgSave(owner, app.auth, command.args, row.id) }
      case 'storyforge_avg_player_save_delete': return { state: 'committed', result: await native.removeMcpAvgSave(owner, app.auth, command.args, row.id) }
    }
  }),
]
