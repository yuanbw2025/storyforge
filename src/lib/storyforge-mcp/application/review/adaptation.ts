import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { hashCanonicalValue } from '../../../agent/run/hash'
import { readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import { type RequestedCommand, isCandidateDraftSaveCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareAdaptationReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (isCandidateDraftSaveCommand(command)) {
    const { prepareMcpCandidateDraftSave } = await import('../../candidate-draft-save')
    const { native, review, reviewHash } = await prepareMcpCandidateDraftSave(await readAuthorizedWorkspace(app.auth), command)
    pending.candidateDraftSave = { native, review, reviewHash }
    return
  }
  if (command.name === 'storyforge_work_chapter_after_candidate_read') {
    const { readMcpChapterAfterCandidate } = await import('../../chapter-after')
    const candidate = await readMcpChapterAfterCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.prose = { title: candidate.chapter.title }
  }
  if (command.name === 'storyforge_work_chapter_after_settings_change') {
    const { prepareMcpChapterAfterSettings } = await import('../../chapter-after-settings')
    pending.authorText = { fields: prepareMcpChapterAfterSettings(await readAuthorizedWorkspace(app.auth), command.args) }
  }
  if (command.name === 'storyforge_work_chapter_after_skip') {
    const { previewMcpChapterAfterSkip } = await import('../../chapter-after')
    const { chapter, child } = await previewMcpChapterAfterSkip(await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field: { label: chapter.title, value: ((p0) => new ProjectCopyText('/source_483fd7bc0cb35ce29aaf24a7', `章后建议运行 #${p0}`, { p0 }))(child.run.id), proposed: new ProjectCopyText('/source_4408e30cdbcc85b55eb19110', '本次不运行'), currentView: true } }
  }
  if (command.name === 'storyforge_work_chapter_after_run') {
    const { previewMcpChapterAfter } = await import('../../chapter-after')
    const review = await previewMcpChapterAfter(await readAuthorizedWorkspace(app.auth), command.args)
    pending.chapterAfterApprovalHash = review.approvalHash
    pending.prose = { title: review.chapter.title, downstream: { policy: review.settings.policy, tasks: review.settings.taskTypes,
      models: review.models.map(({ category, model, provider, destination }) => ({ category, model, provider, destination })) } }
  }
  if (command.name === 'storyforge_work_prose_selection_start' || command.name === 'storyforge_work_prose_selection_read'
    || command.name === 'storyforge_work_prose_selection_change') {
    const api = await import('../../selection-edit')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_prose_selection_start') {
      const plan = await api.prepareMcpSelectionStart(owner, app.auth, command.args)
      pending.selectionEdit = plan.review
      pending.selectionEditApprovalHash = plan.hash
      pending.model = await captureMcpModel(plan.category, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_prose_selection_change') {
      pending.selectionEdit = (await api.prepareMcpSelectionChange(owner, app.auth, command.args)).review
    } else pending.selectionEdit = (await api.readMcpSelectionPart(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_prose_generate') {
    const { previewMcpProseGeneration, proseModelCategory } = await import('../../prose')
    const review = await previewMcpProseGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.prose = { title: review.title, path: review.path, operation: command.args.operation,
      instruction: command.args.authorInstruction, lengthPlan: review.lengthPlan, replacing: command.args.operation === 'generate' && Boolean(review.existing.trim()) }
    pending.proseApprovalHash = review.approvalHash
    pending.model = await captureMcpModel(proseModelCategory(command.args.operation))
  }
  if (command.name === 'storyforge_work_prose_task_stop' || command.name === 'storyforge_work_prose_task_resume'
    || command.name === 'storyforge_work_prose_task_end') {
    const { previewMcpProseControl, proseModelCategory } = await import('../../prose')
    const action = command.name === 'storyforge_work_prose_task_stop' ? 'stop' : command.name === 'storyforge_work_prose_task_end' ? 'end' : 'resume'
    const review = await previewMcpProseControl(await readAuthorizedWorkspace(app.auth), command.args, action)
    pending.prose = { title: review.chapter.title, control: action }
    if (action === 'resume' && review.operation) pending.model = await captureMcpModel(proseModelCategory(review.operation))
  }
  if (command.name === 'storyforge_work_prose_candidate_read') {
    const { requireMcpProseCandidate } = await import('../../prose')
    const { chapter } = await requireMcpProseCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.prose = { title: chapter.title }
  }
  if (command.name === 'storyforge_work_prose_response_read') {
    const { readMcpProseResponse } = await import('../../prose')
    const { title } = await readMcpProseResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.prose = { title }
  }
  if (command.name === 'storyforge_work_prose_candidate_revise') {
    const { previewMcpProseRevision } = await import('../../prose')
    const { chapter, candidate } = await previewMcpProseRevision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.prose = { title: chapter.title, operation: candidate.operation === 'continue' ? 'continue' : 'generate',
      action: 'revise', draft: command.args.draft }
  }
  if (command.name === 'storyforge_work_prose_candidate_decide') {
    const { previewMcpProseDecision } = await import('../../prose')
    const { candidate, chapter, afterReview } = await previewMcpProseDecision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.proseAfterReviewHash = afterReview?.reviewHash
    pending.prose = { title: chapter.title, operation: candidate.operation === 'continue' ? 'continue' : 'generate',
      action: command.args.decision, draft: candidate.outputText, downstream: afterReview?.display }
  }
  if (command.name === 'storyforge_comic_media_generate') {
    const { previewMcpComicImageGeneration } = await import('../../comic-media')
    const review = await previewMcpComicImageGeneration(await readAuthorizedWorkspace(app.auth), command.args, pending.receipt.id)
    pending.comicImageReview = review
    pending.comic = { stage: 'comic-media-generate', targets: [review.targetKey], rights: command.args.rights,
      imageGeneration: { warnings: review.capabilityWarnings, count: review.count, ...review.providerSize,
        regenerate: command.args.regenerate === true, sentReferences: review.transmittedReferenceAssetKeys.length } }
  }
  if (command.name === 'storyforge_comic_media_upload') {
    const { requireMcpComicMediaTarget } = await import('../../comic-media')
    const target = await requireMcpComicMediaTarget(await readAuthorizedWorkspace(app.auth), command.args.target)
    pending.comic = { stage: 'comic-media-upload', targets: [target.key + ' / ' + target.revision], rights: command.args.rights }
  }
  if (command.name === 'storyforge_comic_media_select') {
    const { previewMcpComicMediaSelection, readMcpComicMedia } = await import('../../comic-media')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { asset, target } = await previewMcpComicMediaSelection(owner, command.args)
    const { blob } = await readMcpComicMedia(owner, command.args)
    pending.comic = { stage: 'comic-media-select', targets: [target.key + ' / ' + target.revision, asset.stableKey], image: blob }
  }
  if (command.name === 'storyforge_comic_media_read') {
    const { readMcpComicMedia } = await import('../../comic-media')
    const { metadata } = await readMcpComicMedia(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: 'comic-media-read', targets: [metadata.assetKey + ' / ' + metadata.contentHash] }
  }
  if (command.name === 'storyforge_comic_media_remove') {
    const { prepareMcpComicMediaRemoval } = await import('../../comic-media')
    const { review, reviewHash } = await prepareMcpComicMediaRemoval(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: 'remove-media', manifestHash: command.args.manifestHash, targets: [review.asset.stableKey],
      draft: JSON.stringify({ original: review.original, selectedPanels: review.selectedPanels.map(panel => panel.stableKey),
        selectedSubjects: review.selectedSubjects.map(subject => subject.stableKey),
        referenceImages: review.references.map(asset => asset.stableKey) }, null, 2) }
    pending.comicMediaRemovalReviewHash = reviewHash
  }
  if (command.name === 'storyforge_comic_quality_read') {
    const { prepareMcpComicQualityRead } = await import('../../comic')
    const { report, reviewHash } = await prepareMcpComicQualityRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: 'read-quality', manifestHash: command.args.manifestHash, draft: JSON.stringify(report, null, 2) }
    pending.comicQualityReviewHash = reviewHash
  }
  if (command.name === 'storyforge_comic_draft_export') {
    const { prepareMcpComicDraftExport } = await import('../../comic-draft-export')
    const { summary, reviewHash } = await prepareMcpComicDraftExport(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = summary.filename
    pending.comic = { stage: summary.format, manifestHash: summary.manifestHash,
      targets: [summary.pageCount + ' pages / ' + summary.panelCount + ' panels'] }
    pending.comicDraftExportHash = reviewHash
  }
  if (command.name === 'storyforge_comic_visual_subject_read') {
    const { prepareMcpComicVisualSubjectRead } = await import('../../comic-subjects')
    const { evidence, reviewHash } = await prepareMcpComicVisualSubjectRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: 'read-visual-subject', manifestHash: evidence.manifestHash,
      targets: evidence.selected ? [evidence.selected.stableKey] : undefined, draft: JSON.stringify(evidence, null, 2) }
    pending.comicSubjectReviewHash = reviewHash
  }
  if (command.name === 'storyforge_comic_visual_subject_change') {
    const { prepareMcpComicVisualSubjectChange } = await import('../../comic-subjects')
    const { review, reviewHash } = await prepareMcpComicVisualSubjectChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: `${command.args.change.kind}-visual-subject`, manifestHash: command.args.manifestHash,
      draft: JSON.stringify({ subject: review.selected, proposed: review.draft, panels: review.panels.map(panel => panel.stableKey),
        ownedReferenceImages: review.assets.map(asset => asset.stableKey), referencedBy: review.images?.references.map(asset => asset.stableKey),
        clearReferences: review.clearReferences }, null, 2) }
    pending.comicSubjectReviewHash = reviewHash
  }
  if (command.name === 'storyforge_comic_start') {
    const { prepareMcpComicStart } = await import('../../comic')
    const ready = await prepareMcpComicStart(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: 'start-production', manifestHash: ready.root.activeSourceManifestHash, targets: ready.targetPageKeys }
  }
  if (command.name === 'storyforge_comic_release_publish') {
    const { checkMcpComicRelease } = await import('../../comic')
    const review = await checkMcpComicRelease(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: review.tier, manifestHash: review.sourceManifestHash, publication: review }
  }
  if (command.name === 'storyforge_comic_generate') {
    const { prepareMcpComicGeneration } = await import('../../comic')
    const prepared = await prepareMcpComicGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: command.args.stage, manifestHash: command.args.manifestHash, instruction: command.args.authorInstruction,
      sourceUnits: prepared.sourceUnits, targets: prepared.targets }
    pending.comicReviewHash = prepared.readbackHash
    pending.model = await captureMcpModel('comic.' + command.args.stage)
  }
  if (command.name === 'storyforge_comic_task_stop_waiting') {
    const { previewMcpComicStop } = await import('../../comic')
    const task = await previewMcpComicStop(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: 'stop-waiting', targets: [task.stage!, '#' + task.runId] }
  }
  if (command.name === 'storyforge_comic_task_recover') {
    const { previewMcpComicCandidateRecovery } = await import('../../comic')
    const candidate = await previewMcpComicCandidateRecovery(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash,
      targets: ['#' + command.args.runId, candidate.candidateHash] }
  }
  if (command.name === 'storyforge_comic_candidate_read') {
    const { prepareMcpComicCandidateRead } = await import('../../comic')
    const { candidate, workingDraft, reviewHash } = await prepareMcpComicCandidateRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comicReviewHash = reviewHash
    pending.comic = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash,
      targets: ['#' + command.args.runId, candidate.candidateHash], draft: workingDraft?.text }
  }
  if (command.name === 'storyforge_comic_response_read') {
    const { readMcpComicResponse } = await import('../../comic')
    const response = await readMcpComicResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comic = { stage: response.stage! }
  }
  if (command.name === 'storyforge_comic_candidate_decide') {
    const { previewMcpComicDecision } = await import('../../comic')
    const comicOwner = await readAuthorizedWorkspace(app.auth)
    const { current, payload, visualInspection, reviewHash } = await previewMcpComicDecision(comicOwner, command.args)
    pending.comicReviewHash = reviewHash
    pending.comic = { stage: current.candidate.stage, manifestHash: current.candidate.sourceManifestHash,
      decision: command.args.decision, draft: JSON.stringify(payload, null, 2), recovery: !!command.args.recoverOperationId,
      targets: ['#' + command.args.runId, current.candidate.candidateHash, ...current.candidate.targetPageKeys, ...current.candidate.targetPanelKeys, ...current.candidate.targetIssueKeys],
      replaceDownstream: command.args.allowReplaceDownstream, visualInspection,
      visualReviewPath: visualInspection ? '/comic/preview?work=' + comicOwner.scope.workId : undefined }
  }
  if (command.name === 'storyforge_motion_episode_set') {
    const { prepareMcpMotionEpisode } = await import('../../motion')
    await prepareMcpMotionEpisode(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: 'select-episode', episodeNumber: command.args.episodeNumber }
  }
  if (command.name === 'storyforge_motion_manual_read' || command.name === 'storyforge_motion_manual_save') {
    const { prepareMcpMotionManualReview } = await import('../../motion-manual')
    const { result, proposed, requiresReplacement, reviewHash } = await prepareMcpMotionManualReview(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: result.stage, episodeNumber: result.episodeNumber, manifestHash: result.manifestHash,
      replaceDownstream: command.name === 'storyforge_motion_manual_save' && requiresReplacement,
      draft: JSON.stringify({ current: result.editable, localDraft: result.authorDraft, affectedRecords: result.affectedRecords,
        ...(proposed === undefined ? {} : { proposed }) }, null, 2) }
    pending.motionNativeReviewHash = reviewHash
  }
  if (command.name === 'storyforge_motion_media_upload' || command.name === 'storyforge_motion_media_select' || command.name === 'storyforge_motion_material_remove') {
    const { prepareMcpMotionMediaChange } = await import('../../motion-media')
    const change = command.name === 'storyforge_motion_media_upload' ? { action: 'upload', args: command.args } as const
      : command.name === 'storyforge_motion_media_select' ? { action: 'select', args: command.args } as const
        : { action: 'remove', args: command.args } as const
    const { summary, reviewHash } = await prepareMcpMotionMediaChange(await readAuthorizedWorkspace(app.auth), change)
    pending.motion = { stage: 'reference-' + change.action, episodeNumber: change.args.episodeNumber, manifestHash: change.args.manifestHash,
      targets: summary.label ? [summary.label] : undefined, draft: JSON.stringify(summary, null, 2),
      ...(change.action === 'upload' && { rights: change.args.rights, instruction: change.args.note }) }
    pending.motionNativeReviewHash = reviewHash
  }
  if (command.name === 'storyforge_motion_media_read') {
    const { readMcpMotionMedia } = await import('../../motion-media')
    const { blob, metadata } = await readMcpMotionMedia(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: 'reference-read', targets: [metadata.referenceKey, metadata.contentHash],
      ...(metadata.mimeType.startsWith('image/') && { image: blob }), instruction: metadata.note }
  }
  if (command.name === 'storyforge_motion_quality_report') {
    const { readMcpMotionQuality } = await import('../../motion-review')
    const { report, reportHash } = await readMcpMotionQuality(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: 'quality-report', episodeNumber: report.episodeNumber, manifestHash: command.args.manifestHash,
      draft: JSON.stringify(report, null, 2) }
    pending.motionNativeReviewHash = reportHash
  }
  if (command.name === 'storyforge_motion_review_decide') {
    const { prepareMcpMotionReviewDecision } = await import('../../motion-review')
    const { issue, hash } = await prepareMcpMotionReviewDecision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: 'quality-' + command.args.status, episodeNumber: issue.episodeNumber, manifestHash: command.args.manifestHash,
      targets: [issue.stableKey], draft: JSON.stringify({ issue, status: command.args.status }, null, 2) }
    pending.motionNativeReviewHash = hash
  }
  if (command.name === 'storyforge_motion_prompt_read') {
    const { readMcpMotionPrompt } = await import('../../motion-prompt')
    const { output, promptHash } = await readMcpMotionPrompt(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: output.stage, episodeNumber: output.episodeNumber, promptVersionHash: output.resolved.contentHash,
      targets: [output.overrideScope, output.resolved.source], draft: JSON.stringify({ effectivePrompt: output.resolved.instruction,
        localInstruction: output.authorInstruction, historyCount: output.history.length }, null, 2) }
    pending.motionNativeReviewHash = promptHash
  }
  if (command.name === 'storyforge_motion_prompt_edit') {
    const { prepareMcpMotionPromptEdit } = await import('../../motion-prompt')
    const { output, proposed, reviewHash } = await prepareMcpMotionPromptEdit(await readAuthorizedWorkspace(app.auth), command.args)
    const action = command.args.change.kind
    pending.motion = { stage: output.stage, episodeNumber: output.episodeNumber, promptVersionHash: output.resolved.contentHash,
      targets: [output.overrideScope, action], draft: JSON.stringify({ currentOverride: output.override?.instruction ?? null, currentInstruction: output.authorInstruction,
        proposed, affectedPacks: action === 'set-instruction' ? 0 : output.affectedPacks }, null, 2) }
    pending.motionNativeReviewHash = reviewHash
  }
  if (command.name === 'storyforge_motion_generate') {
    const { prepareMcpMotionGeneration } = await import('../../motion')
    const { motionDramaStageModelCategoryV1 } = await import('../../../motion-drama/durable-production')
    const prepared = await prepareMcpMotionGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: command.args.stage, episodeNumber: command.args.episodeNumber, manifestHash: command.args.manifestHash,
      instruction: prepared.authorInstruction, sourceCount: prepared.sourceCount, promptVersionHash: prepared.promptVersionHash,
    }
    pending.motionReviewHash = prepared.reviewHash
    pending.model = await captureMcpModel(motionDramaStageModelCategoryV1(command.args.stage))
  }
  if (command.name === 'storyforge_motion_candidate_read') {
    const { prepareMcpMotionCandidateRead } = await import('../../motion')
    const { candidate, workingDraft, reviewHash } = await prepareMcpMotionCandidateRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motionNativeReviewHash = reviewHash
    pending.motion = { stage: candidate.stage, episodeNumber: candidate.episodeNumber, manifestHash: candidate.sourceManifestHash,
      targets: ['#' + command.args.runId, candidate.candidateHash], draft: workingDraft?.text }
  }
  if (command.name === 'storyforge_motion_response_read') {
    const { readMcpMotionResponse } = await import('../../motion')
    const { stage } = await readMcpMotionResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: stage! }
  }
  if (command.name === 'storyforge_motion_task_stop_waiting') {
    const { previewMcpMotionStop } = await import('../../motion')
    const task = await previewMcpMotionStop(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: 'stop-waiting', targets: [task.stage!, '#' + task.runId], episodeNumber: task.candidate?.episodeNumber }
  }
  if (command.name === 'storyforge_motion_task_recover') {
    const { previewMcpMotionRecoveredCandidate } = await import('../../motion')
    const task = await previewMcpMotionRecoveredCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: task.stage!, targets: ['#' + task.runId, '#' + task.lastSequence, command.args.candidateHash],
      episodeNumber: task.candidate?.episodeNumber, manifestHash: task.candidate?.manifestHash }
  }
  if (command.name === 'storyforge_motion_candidate_decide') {
    const { previewMcpMotionDecision } = await import('../../motion')
    const { current, payload, replaceDownstream, reviewHash } = await previewMcpMotionDecision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motionNativeReviewHash = reviewHash
    pending.motion = { stage: current.candidate.stage, episodeNumber: current.candidate.episodeNumber, manifestHash: current.candidate.sourceManifestHash,
      targets: ['#' + command.args.runId, current.candidate.candidateHash], decision: command.args.decision,
      draft: JSON.stringify(payload, null, 2), replaceDownstream, recovery: !!command.args.recoverOperationId,
    }
  }
  if (command.name === 'storyforge_motion_prompt_pack_compile') {
    const { prepareMcpMotionPack } = await import('../../motion')
    const pack = await prepareMcpMotionPack(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motionNativeReviewHash = pack.reviewHash
    pending.motion = { stage: 'compile-prompt-pack', episodeNumber: command.args.episodeNumber, targets: pack.shots, manifestHash: pack.manifestHash,
      provider: command.args.provider, providerProfile: pack.providerProfile }
  }
  if (command.name === 'storyforge_motion_prompt_pack_read') {
    const { readMcpMotionPack } = await import('../../motion')
    const { metadata } = await readMcpMotionPack(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: 'read-prompt-pack', episodeNumber: metadata.episodeNumber, provider: metadata.provider, providerProfile: metadata.providerProfile }
  }
  if (command.name === 'storyforge_motion_prompt_pack_shot_copy') {
    const { prepareMcpMotionPackShotCopy } = await import('../../motion')
    const { review } = await prepareMcpMotionPackShotCopy(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motionNativeReviewHash = await hashCanonicalValue(review)
    pending.motion = { stage: 'copy-shot-prompt', episodeNumber: review.episodeNumber,
      targets: ['v' + review.version, '#' + review.shotNumber, review.shotKey], provider: 'Seedance', providerProfile: review.providerProfile }
  }
  if (command.name === 'storyforge_motion_release_publish') {
    const { checkMcpMotionRelease } = await import('../../motion')
    const preview = await checkMcpMotionRelease(await readAuthorizedWorkspace(app.auth), command.args)
    pending.motion = { stage: 'publish', manifestHash: preview.sourceManifestHash, publication: preview,
      targets: preview.episodes.map(episode => String(episode)), provider: preview.providers.join(' / '), instruction: preview.tier }
  }
}
