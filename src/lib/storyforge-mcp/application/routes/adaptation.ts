import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { candidateDraftSaveTools } from '../commands'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const adaptationQueries: readonly QueryRoute[] = [
  query('storyforge_short_novel_expansion_preview', async ({ owner }) => {
    const { inspectMcpShortNovelExpansion } = await import('../../short-novel-expansion')
    return { state: 'available', result: await inspectMcpShortNovelExpansion(owner!) }
  }),
  query('storyforge_adaptation_source_options', async ({ owner }, command) => {
    const { listMcpAdaptationSourceOptions } = await import('../../adaptation')
    return { state: 'available', result: await listMcpAdaptationSourceOptions(owner!, command.args) }
  }),
  query('storyforge_adaptation_source_preview', async ({ owner }, command) => {
    const { previewMcpAdaptationSource } = await import('../../adaptation')
    return { state: 'available', result: await previewMcpAdaptationSource(owner!, command.args) }
  }),
  query('storyforge_adaptation_get', async ({ owner }, command) => {
    const { readMcpAdaptation } = await import('../../adaptation')
    return { state: 'available', result: await readMcpAdaptation(owner!, command.args.offset) }
  }),
  query('storyforge_adaptation_source_sync_preview', async ({ owner }, command) => {
    const { previewMcpAdaptationSync } = await import('../../adaptation-source-sync')
    return { state: 'available', result: (await previewMcpAdaptationSync(owner!, command.args)).summary }
  }),
  query('storyforge_short_novel_release_preview', async ({ owner }) => {
    const { previewMcpShortNovelRelease } = await import('../../short-novel')
    return { state: 'available', result: await previewMcpShortNovelRelease(owner!) }
  }),
  query('storyforge_short_novel_get', async ({ owner }) => {
    const { readMcpShortNovelStatus } = await import('../../short-novel')
    return { state: 'available', result: await readMcpShortNovelStatus(owner!) }
  }),
  query('storyforge_short_novel_task_get', async ({ owner }, command) => {
    const { readMcpShortNovelTask } = await import('../../short-novel')
    return { state: 'available', result: await readMcpShortNovelTask(owner!, command.args.runId) }
  }),
  query('storyforge_screenplay_status', async ({ owner }) => {
    const { readMcpScreenplayStatus } = await import('../../screenplay')
    return { state: 'available', result: await readMcpScreenplayStatus(owner!) }
  }),
  query('storyforge_screenplay_candidate_get', async ({ owner }, command) => {
    const { readMcpScreenplayCandidate } = await import('../../screenplay')
    return { state: 'available', result: await readMcpScreenplayCandidate(owner!, command.args.runId) }
  }),
  query('storyforge_screenplay_task_get', async ({ owner }, command) => {
    const { readMcpScreenplayTask } = await import('../../screenplay')
    return { state: 'available', result: await readMcpScreenplayTask(owner!, command.args.runId) }
  }),
  query('storyforge_screenplay_release_preview', async ({ owner }, command) => {
    const { previewMcpScreenplayRelease } = await import('../../screenplay')
    return { state: 'available', result: await previewMcpScreenplayRelease(owner!, command.args) }
  }),
  query('storyforge_comic_media_list', async ({ owner }) => {
    const { listMcpComicMedia } = await import('../../comic-media')
    return { state: 'available', result: await listMcpComicMedia(owner!) }
  }),
  query('storyforge_comic_status', async ({ owner }) => {
    const { readMcpComicStatus } = await import('../../comic')
    return { state: 'available', result: await readMcpComicStatus(owner!) }
  }),
  query('storyforge_comic_release_preview', async ({ owner }, command) => {
    const { previewMcpComicRelease } = await import('../../comic')
    return { state: 'available', result: await previewMcpComicRelease(owner!, command.args) }
  }),
  query('storyforge_comic_task_get', async ({ owner }, command) => {
    const { readMcpComicTask } = await import('../../comic')
    return { state: 'available', result: await readMcpComicTask(owner!, command.args.runId) }
  }),
  query('storyforge_motion_status', async ({ owner }) => {
    const { readMcpMotionStatus } = await import('../../motion')
    return { state: 'available', result: await readMcpMotionStatus(owner!) }
  }),
  query('storyforge_motion_media_list', async ({ owner }, command) => {
    const { listMcpMotionMedia } = await import('../../motion-media')
    return { state: 'available', result: await listMcpMotionMedia(owner!, command.args) }
  }),
  query('storyforge_motion_task_get', async ({ owner }, command) => {
    const { readMcpMotionTask } = await import('../../motion')
    return { state: 'available', result: await readMcpMotionTask(owner!, command.args.runId) }
  }),
  query('storyforge_motion_release_preview', async ({ owner }, command) => {
    const { previewMcpMotionRelease } = await import('../../motion')
    return { state: 'available', result: await previewMcpMotionRelease(owner!, command.args) }
  }),
]

export const adaptationActions: readonly ActionRoute[] = [
  workspaceAction(candidateDraftSaveTools, async ({ app, owner, pending, row }, command) => {
    if (!pending.candidateDraftSave || !row.nativeCandidateDraft) throw mcpUnavailable()
    const { saveMcpCandidateDraft } = await import('../../candidate-draft-save')
    return { state: 'committed', result: await saveMcpCandidateDraft(owner, app.auth, command, row.id, pending.candidateDraftSave.reviewHash) }
  }),
  workspaceAction('storyforge_short_novel_expand', async ({ app, owner, row }, command) => {
    const { expandMcpShortNovel } = await import('../../short-novel-expansion')
    const result = await expandMcpShortNovel(owner, app.auth, command.args.expectedRevision, row.id)
    const { useProjectStore } = await import('../../../../stores/project')
    await useProjectStore.getState().loadProjects()
    await app.navigateToNativeView(result.path)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_screenplay_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpScreenplay } = await import('../../screenplay')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal || !pending.screenplayReviewHash) throw mcpUnavailable()
    return generateMcpScreenplay(owner, app.auth, command.args, pending.screenplayReviewHash, pending.model, signal, async nativeRunId => {
      const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!started) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_screenplay_start', async ({ app, owner, row }, command) => {
    const { startMcpScreenplay } = await import('../../screenplay')
    return { state: 'committed', result: await startMcpScreenplay(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_screenplay_scene_read', async ({ app, owner }, command) => {
    const { requireMcpScreenplayScene } = await import('../../screenplay')
    const scene = await requireMcpScreenplayScene(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(scene)], { type: 'application/json' })
    return { state: 'completed', result: { sceneId: scene.id, revision: scene.revision,
      attachment: await app.attachments.add(blob, 'storyforge-screenplay-scene-' + scene.id + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_screenplay_scene_status', async ({ app, owner, row }, command) => {
    const { updateMcpScreenplaySceneStatus } = await import('../../screenplay')
    return { state: 'committed', result: await updateMcpScreenplaySceneStatus(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_screenplay_scene_edit', async ({ app, owner, pending, row }, command) => {
    const { editMcpScreenplayScene } = await import('../../screenplay-editor')
    if (!pending.screenplayReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await editMcpScreenplayScene(owner, app.auth, command.args, pending.screenplayReviewHash, row.id) }
  }),
  workspaceAction('storyforge_screenplay_release_publish', async ({ app, owner, row }, command) => {
    const { publishMcpScreenplay } = await import('../../screenplay')
    return { state: 'committed', result: await publishMcpScreenplay(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_screenplay_candidate_read', async ({ app, owner, pending }, command) => {
    const { discloseMcpScreenplayCandidate } = await import('../../screenplay')
    if (!pending.screenplayReviewHash) throw mcpUnavailable()
    const { metadata, blob } = await discloseMcpScreenplayCandidate(owner, command.args, pending.screenplayReviewHash)
    await readAuthorizedWorkspace(app.auth)
    const ext = command.args.format === 'model-response' ? '.txt' : '.json'
    return { state: 'completed', result: { ...metadata,
      attachment: await app.attachments.add(blob, 'storyforge-screenplay-' + metadata.runId + ext, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_screenplay_candidate_decide', async ({ app, owner, pending, row }, command) => {
    if (!pending.screenplayReviewHash) throw mcpUnavailable()
    return (await import('../../screenplay')).decideMcpScreenplay(owner, app.auth, command.args, row.id, pending.screenplayReviewHash)
  }),
  workspaceAction('storyforge_screenplay_task_close', async ({ app, owner, row }, command) => {
    const { closeMcpScreenplayTask } = await import('../../screenplay')
    return { state: 'cancelled', result: await closeMcpScreenplayTask(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_motion_episode_set', async ({ app, owner, row }, command) => {
    const { setMcpMotionEpisode } = await import('../../motion')
    return { state: 'committed', result: await setMcpMotionEpisode(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_comic_media_generate', async ({ app, owner, pending, row }, command) => {
    const review = pending.comicImageReview
    if (!review || row.nativeComicImageRequest?.hash !== review.requestHash) throw mcpUnavailable()
    const { generateMcpComicImages } = await import('../../comic-media')
    return { state: 'candidate_ready', result: await generateMcpComicImages(owner, app.auth, command.args, row.id, review.requestHash, review.modelHash) }
  }),
  workspaceAction('storyforge_comic_media_upload', async ({ app, owner, row, file }, command) => {
    if (file?.kind !== 'comic-media') throw mcpUnavailable()
    const { uploadMcpComicMedia } = await import('../../comic-media')
    return { state: 'committed', result: await uploadMcpComicMedia(owner, app.auth, row.id, command.args, file) }
  }),
  workspaceAction('storyforge_comic_media_read', async ({ app, owner }, command) => {
    const { readMcpComicMedia } = await import('../../comic-media')
    const { metadata, blob, fileName } = await readMcpComicMedia(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...metadata, attachment: await app.attachments.add(blob, fileName, app.auth.signal, metadata.contentHash) } }
  }),
  workspaceAction('storyforge_comic_media_select', async ({ app, owner, row }, command) => {
    const { selectMcpComicMedia } = await import('../../comic-media')
    return { state: 'committed', result: await selectMcpComicMedia(owner, app.auth, row.id, command.args) }
  }),
  workspaceAction('storyforge_comic_media_remove', async ({ app, owner, pending, row }, command) => {
    const { removeMcpComicMedia } = await import('../../comic-media')
    if (!pending.comicMediaRemovalReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await removeMcpComicMedia(owner, app.auth, row.id, command.args, pending.comicMediaRemovalReviewHash) }
  }),
  workspaceAction('storyforge_comic_quality_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpComicQualityRead } = await import('../../comic')
    const { root, report, reviewHash } = await prepareMcpComicQualityRead(owner, command.args)
    if (reviewHash !== pending.comicQualityReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_6753e873cf3fc7867c6e103c', 'The native quality report changed during author review.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { adaptationRevision: root.revision, pageCount: report.pageCount, issueCount: report.issues.length,
      canStoryboardRelease: report.canStoryboardRelease, canVisualRelease: report.canVisualRelease,
      attachment: await app.attachments.add(blob, `comic-quality-r${root.revision}.json`, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_comic_draft_export', async ({ app, pending }, command) => {
    if (!pending.comicDraftExportHash) throw mcpUnavailable()
    const { exportMcpComicDraft } = await import('../../comic-draft-export')
    const { blob, summary, assertCurrent } = await exportMcpComicDraft(app.auth, command.args, pending.comicDraftExportHash)
    const attachment = await app.attachments.add(blob, summary.filename, app.auth.signal, undefined, assertCurrent)
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction('storyforge_comic_visual_subject_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpComicVisualSubject } = await import('../../comic-subjects')
    if (!pending.comicSubjectReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await changeMcpComicVisualSubject(owner, app.auth, command.args, pending.comicSubjectReviewHash, row.id) }
  }),
  workspaceAction('storyforge_comic_visual_subject_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpComicVisualSubjectRead } = await import('../../comic-subjects')
    const { evidence, reviewHash } = await prepareMcpComicVisualSubjectRead(owner, command.args)
    if (reviewHash !== pending.comicSubjectReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_03e4db5ed054299d09ca5fa8', 'The native visual subjects or their source choices changed during author review.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
    const { adaptationRevision, manifestHash, subjects, selected } = evidence
    return { state: 'completed', result: { adaptationRevision, manifestHash, subjectCount: subjects.length, subjectId: selected?.id,
      attachment: await app.attachments.add(blob, 'comic-visual-subjects.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_comic_start', async ({ app, owner, row }, command) => {
    const { startMcpComic } = await import('../../comic')
    return { state: 'committed', result: await startMcpComic(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_comic_release_publish', async ({ app, owner, row }, command) => {
    const { publishMcpComic } = await import('../../comic')
    return { state: 'committed', result: await publishMcpComic(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_comic_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpComic } = await import('../../comic')
    if (!pending.comicReviewHash) throw mcpUnavailable()
    const result = await generateMcpComic(owner, app.auth, command.args, pending.comicReviewHash, pending.model, async nativeRunId => {
      const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!started) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_comic_task_stop_waiting', async ({ app, owner, row }, command) => {
    const { stopMcpComicTask } = await import('../../comic')
    return { state: 'completed', result: await stopMcpComicTask(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_comic_task_recover', async ({ app, owner, row }, command) => {
    const { restoreMcpComicCandidate } = await import('../../comic')
    return { state: 'candidate_ready', result: await restoreMcpComicCandidate(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_comic_candidate_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpComicCandidateRead } = await import('../../comic')
    const { metadata, candidate, authorPayload, workingDraft, reviewHash } = await prepareMcpComicCandidateRead(owner, command.args)
    if (reviewHash !== pending.comicReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_3b91772b7ec14caf87d380eb', 'The native comic candidate or working draft changed during disclosure.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ candidate, authorPayload, ...(command.args.includeWorkingDraft && { workingDraft }) })], { type: 'application/json' })
    return { state: 'completed', result: { ...metadata,
      ...(workingDraft && { workingDraftHash: workingDraft.draftHash }),
      attachment: await app.attachments.add(blob, 'storyforge-comic-candidate-' + metadata.runId + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_comic_response_read', async ({ app, owner }, command) => {
    const { readMcpComicResponse } = await import('../../comic')
    const { content, ...metadata } = await readMcpComicResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { ...metadata,
      attachment: await app.attachments.add(blob, 'storyforge-comic-model-response-' + metadata.runId + '.txt', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_comic_candidate_decide', async ({ app, owner, pending, row, visualInspectionConfirmed }, command) => {
    if (!pending.comicReviewHash) throw mcpUnavailable()
    return (await import('../../comic')).decideMcpComic(owner, app.auth, command.args, row.id, visualInspectionConfirmed, pending.comicReviewHash)
  }),
  workspaceAction('storyforge_motion_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpMotion } = await import('../../motion')
    if (!pending.motionReviewHash) throw mcpUnavailable()
    const result = await generateMcpMotion(owner, app.auth, command.args, pending.motionReviewHash, pending.model, async nativeRunId => {
      const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!started) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_motion_task_stop_waiting', async ({ app, owner, row }, command) => {
    const { stopMcpMotionTask } = await import('../../motion')
    return { state: 'completed', result: await stopMcpMotionTask(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_motion_task_recover', async ({ app, owner, row }, command) => {
    const { restoreMcpMotionCandidate } = await import('../../motion')
    return { state: 'candidate_ready', result: await restoreMcpMotionCandidate(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_motion_candidate_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpMotionCandidateRead } = await import('../../motion')
    const { metadata, candidate, authorPayload, workingDraft, reviewHash } = await prepareMcpMotionCandidateRead(owner, command.args)
    if (reviewHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_31549dc7013a091dc8703e6a', 'The native motion-drama candidate or draft changed during disclosure approval.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ candidate, authorPayload, ...(command.args.includeWorkingDraft && { workingDraft }) })], { type: 'application/json' })
    return { state: 'completed', result: { ...metadata,
      ...(workingDraft && { workingDraftHash: workingDraft.draftHash }),
      attachment: await app.attachments.add(blob, 'storyforge-motion-candidate-' + metadata.runId + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_motion_response_read', async ({ app, owner }, command) => {
    const { readMcpMotionResponse } = await import('../../motion')
    const { content, ...metadata } = await readMcpMotionResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { ...metadata,
      attachment: await app.attachments.add(blob, 'storyforge-motion-model-response-' + metadata.runId + '.txt', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_motion_candidate_decide', async ({ app, owner, pending, row }, command) => {
    if (!pending.motionNativeReviewHash) throw mcpUnavailable()
    return (await import('../../motion')).decideMcpMotion(owner, app.auth, command.args, row.id, pending.motionNativeReviewHash)
  }),
  workspaceAction('storyforge_motion_prompt_pack_compile', async ({ app, owner, pending, row }, command) => {
    const { compileMcpMotionPack } = await import('../../motion')
    if (!pending.motionNativeReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await compileMcpMotionPack(owner, app.auth, command.args, row.id, pending.motionNativeReviewHash) }
  }),
  workspaceAction('storyforge_motion_prompt_pack_read', async ({ app, owner }, command) => {
    const { readMcpMotionPack } = await import('../../motion')
    const { metadata, content } = await readMcpMotionPack(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: 'application/json' })
    return { state: 'completed', result: { ...metadata,
      attachment: await app.attachments.add(blob, 'storyforge-motion-pack-' + metadata.packId + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_motion_release_publish', async ({ app, owner, row }, command) => {
    const { publishMcpMotion } = await import('../../motion')
    return { state: 'committed', result: await publishMcpMotion(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_motion_manual_save', async ({ app, owner, pending, row }, command) => {
    const { saveMcpMotionManualStage } = await import('../../motion-manual')
    if (!pending.motionNativeReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await saveMcpMotionManualStage(owner, app.auth, command.args, pending.motionNativeReviewHash, row.id) }
  }),
  workspaceAction('storyforge_motion_manual_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpMotionManualReview } = await import('../../motion-manual')
    const { result, reviewHash } = await prepareMcpMotionManualReview(owner, command.args)
    if (reviewHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_9e53d3b2c65083c3e782b87c', 'The native motion-drama stage changed during author review.'))
    await readAuthorizedWorkspace(app.auth)
    const { editable: _editable, authorDraft: _draft, records, ...summary } = result
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { ...summary, recordCount: records.length,
      attachment: await app.attachments.add(blob, `motion-${result.stage}-episode-${result.episodeNumber}-r${result.productionRevision}.json`, app.auth.signal),
    } }
  }),
  workspaceAction(['storyforge_motion_media_upload', 'storyforge_motion_media_select', 'storyforge_motion_material_remove'],
    async ({ app, owner, pending, row, file }, command) => {
    const { changeMcpMotionMedia } = await import('../../motion-media')
    if (!pending.motionNativeReviewHash) throw mcpUnavailable()
    const change = command.name === 'storyforge_motion_media_upload' ? { action: 'upload', args: command.args } as const
      : command.name === 'storyforge_motion_media_select' ? { action: 'select', args: command.args } as const
        : { action: 'remove', args: command.args } as const
    return { state: 'committed', result: await changeMcpMotionMedia(owner, app.auth, change, row.id, pending.motionNativeReviewHash,
      file?.kind === 'motion-media' ? file : undefined) }
  }),
  workspaceAction('storyforge_motion_media_read', async ({ app, owner }, command) => {
    const { readMcpMotionMedia } = await import('../../motion-media')
    const { blob, fileName, metadata } = await readMcpMotionMedia(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...metadata, attachment: await app.attachments.add(blob, fileName, app.auth.signal) } }
  }),
  workspaceAction('storyforge_motion_quality_report', async ({ app, owner, pending }, command) => {
    const { readMcpMotionQuality } = await import('../../motion-review')
    const result = await readMcpMotionQuality(owner, command.args)
    if (result.reportHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_1fd305d271cf1f06ab9d35b3', 'The native motion-drama quality report changed during approval.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { reportHash: result.reportHash, episodeNumber: result.report.episodeNumber,
      attachment: await app.attachments.add(blob, `motion-quality-episode-${result.report.episodeNumber}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_motion_review_decide', async ({ app, owner, pending, row }, command) => {
    const { decideMcpMotionReview } = await import('../../motion-review')
    if (!pending.motionNativeReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await decideMcpMotionReview(owner, app.auth, command.args, row.id, pending.motionNativeReviewHash) }
  }),
  workspaceAction('storyforge_motion_prompt_read', async ({ app, owner, pending }, command) => {
    const { readMcpMotionPrompt } = await import('../../motion-prompt')
    const { output, promptHash } = await readMcpMotionPrompt(owner, command.args)
    if (promptHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_63d70097fba8d21b4683f75f', 'The native motion-drama prompt changed during approval.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ ...output, promptHash }, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { promptHash, resolvedFrom: output.resolved.source, historyCount: output.history.length,
      attachment: await app.attachments.add(blob, `motion-prompt-${output.stage}-${output.overrideScope}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_motion_prompt_edit', async ({ app, owner, pending, row }, command) => {
    const { editMcpMotionPrompt } = await import('../../motion-prompt')
    if (!pending.motionNativeReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await editMcpMotionPrompt(owner, app.auth, command.args, row.id, pending.motionNativeReviewHash) }
  }),
  workspaceAction('storyforge_short_novel_release_publish', async ({ app, owner }, command) => {
    const { publishMcpShortNovel } = await import('../../short-novel')
    return { state: 'committed', result: await publishMcpShortNovel(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_short_novel_authoring_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpShortNovelAuthoring } = await import('../../short-novel-authoring')
    const { data, review, reviewHash } = await prepareMcpShortNovelAuthoring(owner, command.args)
    if (reviewHash !== pending.shortNovelAuthoringHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_ce2c34d64a061c80cdf982e7', 'The short-novel form or draft changed during author approval.'))
    }
    await assertWorkspaceCommitAuthority(app.auth)
    const blob = new Blob([review.detail], { type: 'application/json' })
    const attachment = await app.attachments.add(blob, 'short-novel-' + data.stage + '.json', app.auth.signal)
    try { await assertWorkspaceCommitAuthority(app.auth) }
    catch (error) { app.attachments.release(attachment.id); throw error }
    return { state: 'completed', result: { stage: data.stage, sourceHash: data.sourceHash, productionRevision: data.productionRevision, attachment } }
  }),
  workspaceAction('storyforge_short_novel_authoring_write', async ({ app, owner, pending, row }, command) => {
    if (!pending.shortNovelAuthoringHash) throw mcpUnavailable()
    const { writeMcpShortNovelAuthoring } = await import('../../short-novel-authoring')
    return { state: 'committed', result: await writeMcpShortNovelAuthoring(owner, app.auth, command.args, row.id, pending.shortNovelAuthoringHash) }
  }),
  workspaceAction('storyforge_short_novel_candidate_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpShortNovel } = await import('../../short-novel')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    const workbenchInput = pending.shortNovel?.workbenchInput
    if (!signal || workbenchInput === undefined) throw mcpUnavailable()
    return generateMcpShortNovel(owner, app.auth, command.args, workbenchInput, pending.model, signal, async nativeRunId => {
      const updated = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!updated) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_short_novel_candidate_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpShortNovelCandidateRead } = await import('../../short-novel')
    const { candidate, metadata, workingDraft, reviewHash } = await prepareMcpShortNovelCandidateRead(owner, command.args)
    if (reviewHash !== pending.shortNovelReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_d3033321e9a8c07f9930df2c', 'The candidate draft changed during author approval.'))
    await assertWorkspaceCommitAuthority(app.auth)
    const blob = new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' })
    const attachment = await app.attachments.add(blob, 'short-novel-candidate-' + metadata.runId + '.json', app.auth.signal)
    let draft
    try {
      if (workingDraft) {
        const raw = new Blob([workingDraft.text], { type: 'text/plain;charset=utf-8' })
        const original = await app.attachments.add(raw, 'short-novel-working-draft-' + metadata.runId + '.txt', app.auth.signal)
        draft = { draftHash: workingDraft.draftHash, attachment: original }
      }
      await assertWorkspaceCommitAuthority(app.auth)
      return { state: 'completed', result: { ...metadata, attachment,
        ...(command.args.includeWorkingDraft && { workingDraft: draft ?? null }) } }
    } catch (error) {
      app.attachments.release(attachment.id)
      if (draft) app.attachments.release(draft.attachment.id)
      throw error
    }
  }),
  workspaceAction(['storyforge_short_novel_candidate_adopt', 'storyforge_short_novel_candidate_reject'],
    async ({ app, owner, pending, row }, command) => {
    const { decideMcpShortNovelCandidate } = await import('../../short-novel')
    return decideMcpShortNovelCandidate(owner, app.auth, command.name === 'storyforge_short_novel_candidate_adopt'
      ? { decision: 'adopt', input: command.args, reviewHash: pending.shortNovelReviewHash }
      : { decision: 'reject', input: command.args }, row.id)
  }),
  workspaceAction('storyforge_short_novel_task_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpShortNovelTask } = await import('../../short-novel')
    return changeMcpShortNovelTask(owner, app.auth, command.args, row.id, pending.shortNovelReviewHash)
  }),
  workspaceAction('storyforge_adaptation_create', async ({ app, owner, row }, command) => {
    if (!row.nativeAdaptationWorkCode) throw mcpUnavailable()
    const { createMcpAdaptation } = await import('../../adaptation')
    return { state: 'committed', result: await createMcpAdaptation(owner, app.auth, row.nativeAdaptationWorkCode, command.args, row) }
  }),
  workspaceAction('storyforge_adaptation_reopen', async ({ app, owner, pending, row }, command) => {
    const { reopenMcpAdaptation } = await import('../../adaptation-reopen')
    if (!pending.adaptationReopenReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await reopenMcpAdaptation(owner, app.auth, command.args.adaptationRevision, pending.adaptationReopenReviewHash, row.id) }
  }),
  workspaceAction('storyforge_adaptation_planning_save', async ({ app, owner, pending, row }, command) => {
    const { saveMcpAdaptationPlanning } = await import('../../adaptation-planning')
    if (!pending.adaptationPlanningReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await saveMcpAdaptationPlanning(owner, app.auth, command.args, pending.adaptationPlanningReviewHash, row.id) }
  }),
  workspaceAction('storyforge_adaptation_planning_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpAdaptationPlanning } = await import('../../adaptation-planning')
    const { result, reviewHash } = await prepareMcpAdaptationPlanning(owner, command.args)
    if (reviewHash !== pending.adaptationPlanningReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_92cbb4eb8d40737ad9daabfe', 'The selected native planning changed during author review.'))
    await readAuthorizedWorkspace(app.auth)
    const { value: _value, records, authorDraft: _authorDraft, ...summary } = result
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { ...summary, recordCount: records.length,
      attachment: await app.attachments.add(blob, `adaptation-${result.stage}-r${result.adaptationRevision}.json`, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_adaptation_issue_dismiss', async ({ app, owner, pending, row }, command) => {
    const { dismissMcpAdaptationIssue } = await import('../../adaptation-review')
    if (!pending.adaptationIssueReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await dismissMcpAdaptationIssue(owner, app.auth, command.args, pending.adaptationIssueReviewHash, row.id) }
  }),
  workspaceAction('storyforge_adaptation_issue_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpAdaptationIssue } = await import('../../adaptation-review')
    const { evidence, reviewHash } = await prepareMcpAdaptationIssue(owner, command.args)
    if (reviewHash !== pending.adaptationIssueReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_f010bb35d84870059ead2a78', 'The selected native finding changed during author review.'))
    await readAuthorizedWorkspace(app.auth)
    const { issue, issueHash, medium } = evidence
    const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { medium, issueId: issue.id, issueHash, status: issue.status,
      attachment: await app.attachments.add(blob, `adaptation-issue-${issue.id}.json`, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_comic_editor_apply', async ({ app, owner, pending, row }, command) => {
    const { applyMcpComicEditorChange } = await import('../../comic-editor')
    if (!pending.comicEditorReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await applyMcpComicEditorChange(owner, app.auth, command.args, pending.comicEditorReviewHash, row.id) }
  }),
  workspaceAction('storyforge_comic_page_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpComicPageRead } = await import('../../comic-editor')
    const { evidence, reviewHash } = await prepareMcpComicPageRead(owner, command.args)
    if (reviewHash !== pending.comicEditorReviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_c8df09912f36a9c9a596cd4c', 'The state of the selected comic page changed during author review.'))
    await readAuthorizedWorkspace(app.auth)
    const { page, panels, adaptationId, adaptationRevision, manifestHash } = evidence
    const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { adaptationId, adaptationRevision, manifestHash, pageId: page.id, revision: page.revision,
      panelCount: panels.length, attachment: await app.attachments.add(blob, `comic-page-${page.id}-r${page.revision}.json`, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_adaptation_author_review', async ({ app, owner, pending, row }, command) => {
    const { confirmMcpAdaptationAuthorReview } = await import('../../adaptation-author-review')
    if (!pending.adaptationAuthorReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await confirmMcpAdaptationAuthorReview(owner, app.auth, command.args, pending.adaptationAuthorReviewHash, row.id) }
  }),
  workspaceAction('storyforge_adaptation_source_read', async ({ app, owner }, command) => {
    const { readMcpAdaptationSource } = await import('../../adaptation')
    const evidence = await readMcpAdaptationSource(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const { units, ...source } = evidence
    const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { ...source, units: units.length,
      attachment: await app.attachments.add(blob, 'adaptation-source-v' + evidence.manifestVersion + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_adaptation_source_sync', async ({ app, owner, row }, command) => {
    const { syncMcpAdaptationSource } = await import('../../adaptation-source-sync')
    return { state: 'committed', result: await syncMcpAdaptationSource(owner, app.auth, command.args, row.id) }
  }),
]
