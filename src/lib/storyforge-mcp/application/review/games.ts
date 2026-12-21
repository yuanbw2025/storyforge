import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareGamesReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_open_world_player_checkpoint_delete' || command.name === 'storyforge_open_world_player_checkpoint_repair' ||
    command.name === 'storyforge_open_world_player_save_delete') {
    const native = await import('../../open-world-saves')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { save, review } = command.name === 'storyforge_open_world_player_save_delete'
      ? await native.previewMcpOpenWorldSaveDeletion(owner, command.args)
      : await native.previewMcpOpenWorldCheckpointChange(owner, command.args,
        command.name === 'storyforge_open_world_player_checkpoint_repair' ? 'repair' : 'remove')
    pending.target = save.session.title
    pending.openWorldPlayer = review
  }
  if (command.name === 'storyforge_open_world_creator_open') {
    const { previewMcpOpenWorldCreatorStart } = await import('../../open-world-creator')
    pending.openWorldCreator = await previewMcpOpenWorldCreatorStart(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_open_world_creator_draft_read' || command.name === 'storyforge_open_world_creator_draft_save') {
    const native = await import('../../open-world-creator')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_open_world_creator_draft_read') {
      const { summary } = await native.readMcpOpenWorldCreatorDraft(owner, command.args)
      pending.openWorldCreator = { label: summary.title, draftHash: summary.draftHash, sequence: summary.sequence }
    } else {
      const { summary, draft, changes, proposedHash } = await native.previewMcpOpenWorldCreatorDraftEdit(owner, command.args)
      pending.openWorldCreator = { label: summary.title, draftHash: proposedHash, sequence: summary.sequence, changes, draft }
    }
  }
  if (command.name === 'storyforge_open_world_creator_brief_confirm') {
    const { previewMcpOpenWorldCreatorConfirmation } = await import('../../open-world-creator')
    const { session, summary, productBoundary } = await previewMcpOpenWorldCreatorConfirmation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: summary.title, worldName: session.sourceSummary.label,
      releaseHash: session.selection?.sourceKind === 'world-release' ? session.selection.expectedReleaseHash : undefined,
      draftHash: summary.draftHash, sequence: summary.sequence, draft: session.draft, productBoundary, confirmBrief: true }
  }
  if (command.name === 'storyforge_open_world_creator_brief_read') {
    const { readMcpOpenWorldCreatorOriginalBrief } = await import('../../open-world-creator')
    const { brief } = await readMcpOpenWorldCreatorOriginalBrief(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: brief.draft.gameTitle, briefRevision: brief.revision, briefHash: brief.briefHash }
  }
  if (command.name === 'storyforge_open_world_creator_consultation_generate' || command.name === 'storyforge_open_world_creator_consultation_read' ||
    command.name === 'storyforge_open_world_creator_consultation_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../open-world-creator-consultation')
    if (command.name === 'storyforge_open_world_creator_consultation_generate') {
      const { review, reviewHash, summary } = await native.previewMcpCreatorConsultationGeneration(owner, command.args)
      pending.target = summary.title
      pending.openWorldCreatorConsultationHash = reviewHash
      pending.model = await captureMcpModel(native.MCP_CREATOR_CONSULTATION_CATEGORY, owner.scope.projectId)
      pending.authorText = { field: { label: new ProjectCopyText('/source_0a9779def0881c7fe7cb394a', '本次会谈的世界来源、草稿与补充'), value: JSON.stringify(review, null, 2) } }
    } else if (command.name === 'storyforge_open_world_creator_consultation_read') {
      const original = await native.readMcpCreatorConsultation(owner, command.args)
      pending.target = original.title
      pending.authorText = { field: { label: new ProjectCopyText('/source_67070cb5d960dd7387d3edd7', '本次披露的原会谈证据'), value: original.value } }
    } else {
      const prepared = await native.previewMcpCreatorConsultationChange(owner, command.args)
      pending.target = prepared.summary.title
      pending.authorText = { field: { label: new ProjectCopyText('/source_1723ada352ac1c6dfabbddc3', 'Creator 会谈候选'), value: JSON.stringify(prepared.candidate, null, 2),
        proposed: prepared.action === 'apply' ? JSON.stringify(prepared.proposedDraft, null, 2) : new ProjectCopyText('/source_18c4aa1600d9814ff06c6705', '在原会谈中恢复已留存候选。') } }
    }
  }
  if (command.name === 'storyforge_open_world_creator_preflight_confirm') {
    const { previewMcpOpenWorldCreatorPreflightConfirmation } = await import('../../open-world-creator-plan')
    const { brief, summary } = await previewMcpOpenWorldCreatorPreflightConfirmation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: brief.draft.gameTitle, briefRevision: brief.revision, briefHash: brief.briefHash,
      preflight: summary, confirmPreflight: true }
  }
  if (command.name === 'storyforge_open_world_creator_start') {
    const { previewMcpOpenWorldCreatorPlan } = await import('../../open-world-creator-plan')
    const { commandId, result } = await previewMcpOpenWorldCreatorPlan(await readAuthorizedWorkspace(app.auth), command.args,
      app.approvedCreatorPreflight(command.args.preflightOperationId))
    pending.openWorldCreatorStart = { productionId: result.productionId, commandId }
    pending.openWorldCreator = { label: result.title, releaseHash: result.sourceReleaseHash, preflight: result.preflight,
      plan: { planHash: result.planHash, sourcePlanHash: result.sourcePlanHash, rightsBasis: result.rightsBasis,
        rightsNote: result.rightsNote, taskCount: result.tasks.length } }
  }
  if (command.name === 'storyforge_open_world_creator_tracks_read') {
    const { readMcpCreatorTracks } = await import('../../open-world-creator-build')
    const { title, summary } = await readMcpCreatorTracks(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.openWorldCreator = { label: title, buildNumber: summary.buildNumber,
      evidence: { kind: ((p0) => new ProjectCopyText('/source_87b74b1f1407d9ad77392a9d', `Creator · ${p0}`, { p0 }))(summary.tracks.map(track => track.label).join(' / ')), hash: summary.reportHash }, run: summary.tracks }
  }
  if (command.name === 'storyforge_open_world_creator_build_evidence') {
    const { readMcpOpenWorldCreatorBuildEvidence } = await import('../../open-world-creator-build')
    const result = await readMcpOpenWorldCreatorBuildEvidence(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: result.title, buildNumber: result.buildNumber, evidence: { kind: result.kind, hash: result.evidenceHash } }
  }
  if (command.name === 'storyforge_open_world_creator_run') {
    const { checkMcpOpenWorldCreatorRun } = await import('../../open-world-creator-build')
    const { review } = await checkMcpOpenWorldCreatorRun(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: review.title, buildNumber: review.buildNumber, run: review }
  }
  if (command.name === 'storyforge_open_world_creator_artifact_read') {
    const { previewMcpOpenWorldCreatorArtifact } = await import('../../open-world-creator-artifacts')
    const { title, buildNumber, artifact } = await previewMcpOpenWorldCreatorArtifact(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: title, buildNumber, evidence: { kind: ((p0, p1) => new ProjectCopyText('/source_fe985ae40a56044f9712d862', `${p0} · v${p1}`, { p0, p1 }))(artifact.label, artifact.version), hash: artifact.contentHash } }
  }
  if (command.name === 'storyforge_open_world_creator_task_evidence_read') {
    const { readMcpOpenWorldCreatorTaskEvidence } = await import('../../open-world-creator-artifacts')
    const { blob: _blob, filename: _filename, ...review } = await readMcpOpenWorldCreatorTaskEvidence(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.productTaskEvidence = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_product_production_task_evidence_read') {
    const { readMcpProductionTaskEvidence } = await import('../../production-evidence')
    const { review } = await readMcpProductionTaskEvidence(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.productTaskEvidence = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_product_production_quality_read') {
    const { readMcpProductionQualityReceipt } = await import('../../production-quality')
    const { review } = await readMcpProductionQualityReceipt(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.productQuality = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_product_production_playtest_confirm') {
    const { previewMcpProductionPlaytest } = await import('../../production-quality')
    const review = await previewMcpProductionPlaytest(await readAuthorizedWorkspace(app.auth), command.args)
    pending.productPlaytest = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_product_production_performance_start') {
    const { previewMcpProductionPerformance } = await import('../../production-quality')
    const review = await previewMcpProductionPerformance(await readAuthorizedWorkspace(app.auth), command.args)
    pending.productPerformance = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_product_production_media_verify') {
    const { previewMcpProductionMedia } = await import('../../production-quality')
    const review = await previewMcpProductionMedia(await readAuthorizedWorkspace(app.auth), command.args)
    pending.productMedia = review
    pending.target = review.title
  }
  if (command.name === 'storyforge_open_world_creator_quality_read') {
    const { readMcpOpenWorldCreatorQuality } = await import('../../open-world-creator-release')
    const { summary } = await readMcpOpenWorldCreatorQuality(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.openWorldCreator = { label: new ProjectCopyText('/source_173eaf6607dee1b7820c790f', 'Creator quality workbench'), buildNumber: summary.buildNumber,
      evidence: { kind: new ProjectCopyText('/source_92cdd549fbfbd7d9d3692bd1', 'Creator quality'), hash: summary.snapshotHash } }
  }
  if (command.name === 'storyforge_open_world_creator_issue_export') {
    const { readMcpCreatorIssueExport } = await import('../../open-world-creator-quality')
    const { filename, label, buildNumber, contentHash } = await readMcpCreatorIssueExport(await readAuthorizedWorkspace(app.auth), command.args, app.auth.signal)
    pending.openWorldCreator = { label, buildNumber, evidence: { kind: filename, hash: contentHash } }
  }
  if (command.name === 'storyforge_open_world_creator_calibration_failure_read') {
    const { buildNumber, contentHash } = await app.readCreatorCalibrationFailure(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: new ProjectCopyText('/source_d8e8f7e8df986f51cf9651f3', 'Creator calibration'), buildNumber,
      evidence: { kind: new ProjectCopyText('/source_b0c3e24ccf88d30649aa821d', 'Calibration failure response'), hash: contentHash } }
  }
  if (command.name === 'storyforge_open_world_creator_quality_change') {
    const { checkMcpCreatorQualityChange } = await import('../../open-world-creator-quality')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, summary } = await checkMcpCreatorQualityChange(owner, command.args, app.auth.signal)
    pending.openWorldCreator = { label: new ProjectCopyText('/source_92cdd549fbfbd7d9d3692bd1', 'Creator quality'), buildNumber: summary.buildNumber, quality: review,
      evidence: { kind: new ProjectCopyText('/source_d1711690659b7ac87f2e489f', 'Quality snapshot'), hash: summary.snapshotHash } }
    if (review.kind === 'calibrate' && !review.reuseReceiptHash) {
      const { TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1 } = await import('../../../open-world/creator-quality-calibration')
      pending.model = await captureMcpModel(TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1, owner.scope.projectId)
    }
  }
  if (command.name === 'storyforge_open_world_creator_publish') {
    const { checkMcpCreatorPublication } = await import('../../open-world-creator-release')
    const { preview } = await checkMcpCreatorPublication(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: preview.title, buildNumber: preview.buildNumber,
      publication: { ...preview, label: command.args.label } }
  }
  if (command.name === 'storyforge_open_world_creator_play') {
    const { checkMcpCreatorPlay } = await import('../../open-world-creator-preview')
    const preview = await checkMcpCreatorPlay(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: preview.title, buildNumber: preview.buildNumber, run: preview }
  }
  if (command.name === 'storyforge_open_world_creator_visual_read') {
    const { checkMcpCreatorVisualImage } = await import('../../open-world-creator-visual')
    const { asset, buildNumber } = await checkMcpCreatorVisualImage(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: asset.alt, buildNumber, evidence: { kind: asset.artifactKey, hash: asset.contentHash } }
  }
  if (command.name === 'storyforge_open_world_creator_visual_confirm') {
    const { checkMcpCreatorVisualConfirmation } = await import('../../open-world-creator-visual')
    const { review, originals } = await checkMcpCreatorVisualConfirmation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: new ProjectCopyText('/source_5c0d961684dc9347bd25663c', 'Creator visual review'), buildNumber: review.buildNumber, visual: review }
    pending.openWorldCreatorImages = originals
    pending.visualImages = { opened: new Set(), viewed: new Set() }
  }
  if (command.name === 'storyforge_open_world_creator_media_stage') {
    const { checkMcpCreatorMediaStage } = await import('../../open-world-creator-media')
    const { workspace, slot } = await checkMcpCreatorMediaStage(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: slot.altText, buildNumber: workspace.buildNumber,
      evidence: { kind: slot.artifactKey, hash: workspace.mediaRequirementsHash } }
  }
  if (command.name === 'storyforge_open_world_creator_media_start') {
    const { checkMcpCreatorMediaStart } = await import('../../open-world-creator-media')
    const { summary } = await checkMcpCreatorMediaStart(await readAuthorizedWorkspace(app.auth), app.auth, command.args)
    pending.openWorldCreator = { label: new ProjectCopyText('/source_358410835ea7aebb36a0802f', 'Creator media'), buildNumber: summary.buildNumber, media: summary }
  }
  if (command.name === 'storyforge_open_world_creator_rebuild') {
    const { checkMcpCreatorRebuild } = await import('../../open-world-creator-recovery')
    const { summary } = await checkMcpCreatorRebuild(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: new ProjectCopyText('/source_88447b83090cded58b10214c', 'Creator'), buildNumber: summary.baseBuildNumber, rebuild: summary }
  }
  if (command.name === 'storyforge_open_world_creator_resume') {
    const { checkMcpCreatorResume } = await import('../../open-world-creator-pause')
    const { review } = await checkMcpCreatorResume(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: review.title, buildNumber: review.buildNumber, pausedResume: review }
  }
  if (command.name === 'storyforge_open_world_creator_edit_basis_read') {
    const { readMcpCreatorEditBasis } = await import('../../open-world-creator-edit')
    const { summary } = await readMcpCreatorEditBasis(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: summary.target.artifactKey, buildNumber: summary.buildNumber,
      evidence: { kind: new ProjectCopyText('/source_40b397c00f9f039b4f85669e', 'Editable field values'), hash: summary.baseDraftHash } }
  }
  if (command.name === 'storyforge_open_world_creator_edit_evidence') {
    const { checkMcpCreatorEditEvidence } = await import('../../open-world-creator-edit')
    const { summary } = await checkMcpCreatorEditEvidence(await readAuthorizedWorkspace(app.auth), command.args)
    pending.openWorldCreator = { label: summary.target?.artifactKey ?? new ProjectCopyText('/source_c5ab18f880d76f517da7d89c', 'Creator edit'),
      evidence: { kind: command.args.kind, hash: command.args.evidenceHash } }
  }
  if (command.name === 'storyforge_open_world_creator_edit_generate') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { checkMcpCreatorEditGeneration } = await import('../../open-world-creator-edit')
    const { review, summary } = await checkMcpCreatorEditGeneration(owner, command.args)
    pending.openWorldCreator = { label: summary.target.artifactKey, buildNumber: summary.buildNumber, editProposal: review }
    if (command.args.edit.mode === 'agent') {
      const { TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1 } = await import('../../../open-world/creator-artifact-edit')
      pending.model = await captureMcpModel(TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1, owner.scope.projectId)
    }
  }
  if (command.name === 'storyforge_open_world_creator_edit_control') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { checkMcpCreatorEditControl } = await import('../../open-world-creator-edit')
    const { review } = await checkMcpCreatorEditControl(owner, command.args)
    pending.openWorldCreator = { label: review.target?.artifactKey ?? new ProjectCopyText('/source_c5ab18f880d76f517da7d89c', 'Creator edit'), editControl: review }
    if (review.sendsModel) {
      const { TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1 } = await import('../../../open-world/creator-artifact-edit')
      pending.model = await captureMcpModel(TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1, owner.scope.projectId)
    }
  }
  if (command.name === 'storyforge_avg_player_action') {
    const { checkMcpAvgAction } = await import('../../avg-player')
    const { view, text } = await checkMcpAvgAction(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.avgAction = { text, scene: view.scene?.title, baseSequence: view.baseSequence, action: command.args.action.type }
  }
  if (command.name === 'storyforge_avg_player_history') {
    const { readMcpAvgHistory } = await import('../../avg-player')
    const { entries, throughSequence, view } = await readMcpAvgHistory(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = view.title
    pending.avgAction = { scene: view.scene?.title, baseSequence: throughSequence, action: 'history', entryCount: entries.length }
  }
  if (command.name === 'storyforge_avg_player_media_read') {
    const { previewMcpAvgMedia } = await import('../../avg-media')
    const { review, title } = await previewMcpAvgMedia(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = title
    pending.avgAction = { ...review, action: 'media' }
  }
  if (command.name === 'storyforge_avg_player_checkpoint_save' || command.name === 'storyforge_avg_player_fork' || command.name === 'storyforge_avg_player_save_delete') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../avg-save-data')
    switch (command.name) {
      case 'storyforge_avg_player_checkpoint_save': pending.avgAction = (await native.previewMcpAvgCheckpoint(owner, command.args)).review; break
      case 'storyforge_avg_player_fork': pending.avgAction = (await native.previewMcpAvgFork(owner, command.args)).review; break
      case 'storyforge_avg_player_save_delete': pending.avgAction = (await native.previewMcpAvgSaveRemoval(owner, command.args)).review; break
    }
  }
}
