import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { canonicalStringify } from '../../../agent/run/hash'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const openWorldCreatorQueries: readonly QueryRoute[] = [
  query('storyforge_open_world_creator_source_list', async ({ owner }) => {
    const { listMcpOpenWorldCreatorSources } = await import('../../open-world-creator')
    return { state: 'available', result: await listMcpOpenWorldCreatorSources(owner!) }
  }),
  query('storyforge_open_world_creator_source_inspect', async ({ owner }, command) => {
    const { getMcpOpenWorldCreatorSource } = await import('../../open-world-creator')
    return { state: 'available', result: await getMcpOpenWorldCreatorSource(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_get', async ({ owner }, command) => {
    const { readLatestMcpOpenWorldCreator, readMcpOpenWorldCreator } = await import('../../open-world-creator')
    return { state: 'available', result: command.args.conversationId === undefined ? await readLatestMcpOpenWorldCreator(owner!)
      : (await readMcpOpenWorldCreator(owner!, command.args.conversationId)).summary }
  }),
  query('storyforge_open_world_creator_consultation_list', async ({ owner }, command) => {
    const { listMcpCreatorConsultations } = await import('../../open-world-creator-consultation')
    return { state: 'available', result: await listMcpCreatorConsultations(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_protagonists', async ({ owner }, command) => {
    const { listMcpOpenWorldCreatorProtagonists } = await import('../../open-world-creator')
    return { state: 'available', result: await listMcpOpenWorldCreatorProtagonists(owner!, command.args.conversationId) }
  }),
  query('storyforge_open_world_creator_preflight', async ({ owner }, command) => {
    const { readMcpOpenWorldCreatorPreflight } = await import('../../open-world-creator-plan')
    return { state: 'available', result: (await readMcpOpenWorldCreatorPreflight(owner!, command.args)).summary }
  }),
  query('storyforge_open_world_creator_plan_preview', async ({ app, owner }, command) => {
    const { previewMcpOpenWorldCreatorPlan } = await import('../../open-world-creator-plan')
    const plan = await previewMcpOpenWorldCreatorPlan(owner!, command.args, app.approvedCreatorPreflight(command.args.preflightOperationId))
    return { state: 'available', result: plan.result }
  }),
  query('storyforge_open_world_creator_artifacts', async ({ owner }, command) => {
    const { listMcpOpenWorldCreatorArtifacts } = await import('../../open-world-creator-artifacts')
    return { state: 'available', result: await listMcpOpenWorldCreatorArtifacts(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_task_evidence', async ({ app, owner }, command) => {
    const { listMcpOpenWorldCreatorTaskEvidence } = await import('../../open-world-creator-artifacts')
    return { state: 'available', result: await listMcpOpenWorldCreatorTaskEvidence(owner!, command.args, app.auth.signal) }
  }),
  query('storyforge_open_world_creator_tracks', async ({ app, owner }, command) => {
    const { readMcpCreatorTracks } = await import('../../open-world-creator-build')
    return { state: 'available', result: (await readMcpCreatorTracks(owner!, command.args, app.auth.signal)).summary }
  }),
  query('storyforge_open_world_creator_quality', async ({ app, owner }, command) => {
    const { readMcpOpenWorldCreatorQuality } = await import('../../open-world-creator-release')
    return { state: 'available', result: (await readMcpOpenWorldCreatorQuality(owner!, command.args, app.auth.signal)).summary }
  }),
  query('storyforge_open_world_creator_calibration_preview', async ({ owner }, command) => {
    const { readMcpCreatorCalibrationPreview } = await import('../../open-world-creator-quality')
    return { state: 'available', result: await readMcpCreatorCalibrationPreview(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_release_preview', async ({ owner }, command) => {
    const { previewMcpCreatorPublication } = await import('../../open-world-creator-release')
    return { state: 'available', result: await previewMcpCreatorPublication(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_play_preview', async ({ owner }, command) => {
    const { readMcpCreatorPlayPreview } = await import('../../open-world-creator-preview')
    return { state: 'available', result: await readMcpCreatorPlayPreview(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_visual_review', async ({ owner }, command) => {
    const { readMcpCreatorVisualReview } = await import('../../open-world-creator-visual')
    return { state: 'available', result: await readMcpCreatorVisualReview(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_media_workspace', async ({ owner }, command) => {
    const { readMcpCreatorMediaWorkspace } = await import('../../open-world-creator-media')
    return { state: 'available', result: await readMcpCreatorMediaWorkspace(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_media_plan', async ({ app, owner }, command) => {
    const { previewMcpCreatorMediaPlan } = await import('../../open-world-creator-media')
    return { state: 'available', result: await previewMcpCreatorMediaPlan(owner!, app.auth, command.args) }
  }),
  query('storyforge_open_world_creator_rebuild_preview', async ({ owner }, command) => {
    const { previewMcpCreatorRebuild } = await import('../../open-world-creator-recovery')
    return { state: 'available', result: await previewMcpCreatorRebuild(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_paused_options', async ({ owner }, command) => {
    const { readMcpCreatorPausedOptions } = await import('../../open-world-creator-pause')
    return { state: 'available', result: await readMcpCreatorPausedOptions(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_edit_target', async ({ owner }, command) => {
    const { readMcpCreatorEditTarget } = await import('../../open-world-creator-edit')
    return { state: 'available', result: await readMcpCreatorEditTarget(owner!, command.args) }
  }),
  query('storyforge_open_world_creator_edit_state', async ({ owner }, command) => {
    const { readMcpCreatorEditState } = await import('../../open-world-creator-edit')
    return { state: 'available', result: await readMcpCreatorEditState(owner!, command.args) }
  }),
]

export const openWorldCreatorActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_open_world_creator_open', async ({ app, owner, row }, command) => {
    const { startMcpOpenWorldCreator } = await import('../../open-world-creator')
    return startMcpOpenWorldCreator(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_open_world_creator_draft_read', async ({ app, owner }, command) => {
    const { readMcpOpenWorldCreatorDraft } = await import('../../open-world-creator')
    const { summary, session } = await readMcpOpenWorldCreatorDraft(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(session.draft)], { type: 'application/json' }),
      'storyforge-open-world-creator-draft.json', app.auth.signal)
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_draft_save', async ({ app, owner, row }, command) => {
    const { saveMcpOpenWorldCreatorDraft } = await import('../../open-world-creator')
    return { state: 'committed', result: await saveMcpOpenWorldCreatorDraft(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_creator_brief_confirm', async ({ app, owner, row, creatorAcknowledgements }, command) => {
    if (!creatorAcknowledgements?.brief) throw mcpUnavailable()
    const { confirmMcpOpenWorldCreatorBrief } = await import('../../open-world-creator')
    return { state: 'committed', result: await confirmMcpOpenWorldCreatorBrief(owner, app.auth, command.args, row.id, creatorAcknowledgements.brief) }
  }),
  workspaceAction('storyforge_open_world_creator_brief_read', async ({ app, owner }, command) => {
    const { readMcpOpenWorldCreatorOriginalBrief } = await import('../../open-world-creator')
    const { brief, row: original } = await readMcpOpenWorldCreatorOriginalBrief(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([original.briefJson], { type: 'application/json' }),
      'storyforge-open-world-creator-brief.json', app.auth.signal)
    return { state: 'completed', result: { revision: brief.revision, briefHash: brief.briefHash,
      sourceBindingHash: brief.sourceBindingHash, candidateRunId: original.candidateRunId, attachment } }
  }),
  workspaceAction([
    'storyforge_open_world_creator_consultation_generate',
    'storyforge_open_world_creator_consultation_read',
    'storyforge_open_world_creator_consultation_change',
  ], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../open-world-creator-consultation')
    if (command.name === 'storyforge_open_world_creator_consultation_generate') {
      const approved = pending.openWorldCreatorConsultationHash
      if (!approved) throw mcpUnavailable()
      return native.generateMcpCreatorConsultation(owner, app.auth, command.args, row.id, approved, pending.model, async nativeRunId => {
        await assertWorkspaceCommitAuthority(app.auth)
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_open_world_creator_consultation_change') return native.applyMcpCreatorConsultationChange(owner, app.auth, command.args, row.id)
    const original = await native.readMcpCreatorConsultation(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([original.value], { type: 'application/json' }), original.filename, app.auth.signal, original.exactHash)
    return { state: 'completed', result: { conversationId: command.args.conversationId, ...original.summary, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_preflight_confirm', async ({ app, owner, row, creatorAcknowledgements }, command) => {
    if (!creatorAcknowledgements?.preflight) throw mcpUnavailable()
    const { confirmMcpOpenWorldCreatorPreflight } = await import('../../open-world-creator-plan')
    const { approval, result } = await confirmMcpOpenWorldCreatorPreflight(owner, app.auth, command.args, creatorAcknowledgements.preflight)
    app.creatorPreflights.set(row.id, approval)
    return { state: 'completed', result }
  }),
  workspaceAction('storyforge_open_world_creator_start', async ({ app, owner }, command) => {
    const { startMcpOpenWorldCreatorBuild } = await import('../../open-world-creator-plan')
    const result = await startMcpOpenWorldCreatorBuild(owner, app.auth, command.args, app.approvedCreatorPreflight(command.args.preflightOperationId))
    app.creatorPreflights.delete(command.args.preflightOperationId)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_open_world_creator_tracks_read', async ({ app, owner, pending }, command) => {
    const { readMcpCreatorTracks } = await import('../../open-world-creator-build')
    const { blob, summary, title } = await readMcpCreatorTracks(owner, command.args, app.auth.signal)
    if (pending.openWorldCreator?.label !== title || pending.openWorldCreator.evidence?.hash !== summary.reportHash) throw mcpUnavailable()
    const attachment = await app.attachments.add(blob, 'open-world-production-tracks-' + summary.buildId + '.json',
      app.auth.signal, summary.reportHash, async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_build_evidence', async ({ app, owner }, command) => {
    const { readMcpOpenWorldCreatorBuildEvidence } = await import('../../open-world-creator-build')
    const { content, kind, evidenceHash, buildNumber } = await readMcpOpenWorldCreatorBuildEvidence(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }),
      `storyforge-open-world-${kind}.json`, app.auth.signal)
    return { state: 'completed', result: { evidenceHash, kind, buildNumber, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_run', async ({ app, owner }, command) => {
    const { runMcpOpenWorldCreatorBuild } = await import('../../open-world-creator-build')
    return { state: 'completed', result: await runMcpOpenWorldCreatorBuild(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_open_world_creator_artifact_read', async ({ app, owner }, command) => {
    const { readMcpOpenWorldCreatorArtifact } = await import('../../open-world-creator-artifacts')
    const { artifact, buildNumber, blob, filename, blobHash } = await readMcpOpenWorldCreatorArtifact(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { buildNumber, artifactKey: artifact.artifactKey, version: artifact.version, contentHash: artifact.contentHash,
      attachment: await app.attachments.add(blob, filename, app.auth.signal, blobHash) } }
  }),
  workspaceAction('storyforge_open_world_creator_task_evidence_read', async ({ app, owner, pending }, command) => {
    const { readMcpOpenWorldCreatorTaskEvidence } = await import('../../open-world-creator-artifacts')
    const { blob, filename, ...review } = await readMcpOpenWorldCreatorTaskEvidence(owner, command.args, app.auth.signal)
    if (!pending.productTaskEvidence || canonicalStringify(review) !== canonicalStringify(pending.productTaskEvidence))
      throw new McpActionError('conflict', new ProjectCopyText('/source_b898e9e6e4cc64ea53324e7c', 'The native task evidence changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...review,
      attachment: await app.attachments.add(blob, filename, app.auth.signal, review.contentHash) } }
  }),
  workspaceAction('storyforge_open_world_creator_quality_read', async ({ app, owner }, command) => {
    const { readMcpOpenWorldCreatorQuality } = await import('../../open-world-creator-release')
    const { blob, summary } = await readMcpOpenWorldCreatorQuality(owner, command.args, app.auth.signal)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, 'storyforge-open-world-creator-quality.json', app.auth.signal, summary.snapshotHash)
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_issue_export', async ({ app, owner }, command) => {
    const { readMcpCreatorIssueExport } = await import('../../open-world-creator-quality')
    const { blob, filename, issueReceiptHash, waiverReceiptHash, contentHash } = await readMcpCreatorIssueExport(owner, command.args, app.auth.signal)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, contentHash)
    return { state: 'completed', result: { issueReceiptHash, waiverReceiptHash, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_calibration_failure_read', async ({ app, owner }, command) => {
    const { blob, contentHash } = await app.readCreatorCalibrationFailure(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, 'text-open-world-calibration-failures.json', app.auth.signal, contentHash)
    return { state: 'completed', result: { calibrationOperationId: command.args.calibrationOperationId, outputHash: command.args.outputHash, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_quality_change',
    async ({ app, owner, pending, row, creatorAcknowledgements }, command) => {
    if (!creatorAcknowledgements?.quality) throw mcpUnavailable()
    const { applyMcpCreatorQualityChange } = await import('../../open-world-creator-quality')
    try {
      const result = await applyMcpCreatorQualityChange(owner, app.auth, command.args, row.id, creatorAcknowledgements.quality, pending.model)
      return { state: 'committed', result }
    } catch (error) {
      if (command.args.change.kind !== 'calibrate' || command.args.change.reuseReceiptHash) throw error
      const { TextOpenWorldCreatorCalibrationOutputErrorV1 } = await import('../../../open-world/creator-quality-calibration')
      if (!(error instanceof TextOpenWorldCreatorCalibrationOutputErrorV1)) throw error
      await readAuthorizedWorkspace(app.auth)
      if (app.creatorCalibrationFailures.size >= 8) app.creatorCalibrationFailures.delete(app.creatorCalibrationFailures.keys().next().value!)
      const { productionId, buildId } = command.args
      app.creatorCalibrationFailures.set(row.id, { productionId, buildId, diagnostic: error.diagnostic })
      return { state: 'failed', message: 'The calibration response could not be parsed. Request its original diagnostic in this connection.',
        result: { productionId, buildId, outputHash: error.diagnostic.outputHash } }
    }
  }),
  workspaceAction('storyforge_open_world_creator_publish', async ({ app, owner, row, creatorAcknowledgements }, command) => {
    if (!creatorAcknowledgements?.publication) throw mcpUnavailable()
    const { publishMcpCreatorRelease } = await import('../../open-world-creator-release')
    return publishMcpCreatorRelease(owner, app.auth, command.args, row.id, creatorAcknowledgements.publication)
  }),
  workspaceAction('storyforge_open_world_creator_play', async ({ app, owner, row }, command) => {
    const { startMcpCreatorPreview } = await import('../../open-world-creator-preview')
    return { state: 'committed', result: await startMcpCreatorPreview(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_creator_visual_read', async ({ app, owner }, command) => {
    const { readMcpCreatorVisualImage } = await import('../../open-world-creator-visual')
    const { blob, asset, filename } = await readMcpCreatorVisualImage(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, asset.contentHash)
    return { state: 'completed', result: { artifactKey: asset.artifactKey, contentHash: asset.contentHash, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_visual_confirm', async ({ app, owner, row, visualInspectionConfirmed }, command) => {
    const { recordMcpCreatorVisualConfirmation } = await import('../../open-world-creator-visual')
    const result = await recordMcpCreatorVisualConfirmation(owner, app.auth, command.args, row.id, visualInspectionConfirmed)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_open_world_creator_media_stage', async ({ app, owner, row, file }, command) => {
    if (file?.kind !== 'creator-media') throw mcpUnavailable()
    const { stageMcpCreatorMedia } = await import('../../open-world-creator-media')
    return { state: 'committed', result: await stageMcpCreatorMedia(owner, app.auth, command.args, file, row) }
  }),
  workspaceAction('storyforge_open_world_creator_media_start', async ({ app, owner, row, creatorAcknowledgements }, command) => {
    if (!creatorAcknowledgements?.media) throw mcpUnavailable()
    const { startMcpCreatorMedia } = await import('../../open-world-creator-media')
    return { state: 'committed', result: await startMcpCreatorMedia(owner, app.auth, command.args, row.id, creatorAcknowledgements.media) }
  }),
  workspaceAction('storyforge_open_world_creator_rebuild', async ({ app, owner, row, creatorAcknowledgements }, command) => {
    const { authorizeMcpCreatorRebuild } = await import('../../open-world-creator-recovery')
    return { state: 'committed', result: await authorizeMcpCreatorRebuild(owner, app.auth, command.args, row.id, creatorAcknowledgements?.repair) }
  }),
  workspaceAction('storyforge_open_world_creator_resume', async ({ app, owner, row }, command) => {
    const { resumeMcpCreator } = await import('../../open-world-creator-pause')
    return resumeMcpCreator(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_open_world_creator_edit_basis_read', async ({ app, owner }, command) => {
    const { readMcpCreatorEditBasis } = await import('../../open-world-creator-edit')
    const { summary, basis } = await readMcpCreatorEditBasis(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(basis)], { type: 'application/json' }),
      'storyforge-open-world-editable-fields.json', app.auth.signal)
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_edit_evidence', async ({ app, owner }, command) => {
    const { readMcpCreatorEditEvidence } = await import('../../open-world-creator-edit')
    const { content, mimeType, filename, summary } = await readMcpCreatorEditEvidence(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([content], { type: mimeType }), filename, app.auth.signal)
    return { state: 'completed', result: { ...summary, evidenceHash: command.args.evidenceHash, kind: command.args.kind, attachment } }
  }),
  workspaceAction('storyforge_open_world_creator_edit_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpCreatorEdit } = await import('../../open-world-creator-edit')
    let recordedRun: number | undefined
    const result = await generateMcpCreatorEdit(owner, app.auth, command.args, async nativeRunId => {
      if (recordedRun === nativeRunId) return
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
      recordedRun = nativeRunId
    }, pending.model)
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_open_world_creator_edit_control', async ({ app, owner, pending, creatorAcknowledgements }, command) => {
    const { applyMcpCreatorEditControl } = await import('../../open-world-creator-edit')
    return applyMcpCreatorEditControl(owner, app.auth, command.args, creatorAcknowledgements?.edit, pending.model)
  }),
]
