import { ProjectCopyError, ProjectCopyText } from '../../../../i18n/project-copy-value'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace,
} from '../../authorization'
import { updateMcpReceipt, type McpReceipt, type McpResult } from '../../receipts'
import { isLongformBookCommand, longformBookCommands, longformConversationCommands, longformDraftCommands } from '../commands'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const manuscriptQueries: readonly QueryRoute[] = [
  query('storyforge_longform_draft_list', async ({ owner }, command) => {
    const { listMcpLongformDrafts } = await import('../../longform-draft')
    return { state: 'available', result: await listMcpLongformDrafts(owner!, command.args) }
  }),
  query('storyforge_longform_book_list', async ({ owner }, command) => {
    const { listMcpLongformBooks } = await import('../../longform-book')
    return { state: 'available', result: await listMcpLongformBooks(owner!, command.args) }
  }),
  query('storyforge_longform_book_get', async ({ app, owner }, command) => {
    const { getMcpLongformBook } = await import('../../longform-book')
    const result: McpResult = { state: 'available', result: await getMcpLongformBook(owner!, command.args) }
    await assertWorkspaceCommitAuthority(app.auth)
    return result
  }),
  query('storyforge_longform_conversation_status', async ({ app, owner }, command) => {
    const { getMcpLongformConversation } = await import('../../longform-conversation')
    const result: McpResult = { state: 'available', result: await getMcpLongformConversation(owner!, command.args) }
    await assertWorkspaceCommitAuthority(app.auth)
    return result
  }),
  query('storyforge_longform_voice_status', async ({ app, owner }, command) => {
    const { readMcpLongformVoice } = await import('../../longform-voice')
    return { state: 'available', result: await readMcpLongformVoice(app.auth, owner!, command.args) }
  }),
  query('storyforge_longform_conversation_run', async ({ app, owner }, command) => {
    const { getMcpLongformConversationRun } = await import('../../longform-conversation')
    const result: McpResult = { state: 'available', result: await getMcpLongformConversationRun(owner!, command.args) }
    await assertWorkspaceCommitAuthority(app.auth)
    return result
  }),
  query('storyforge_longform_candidate_get', async ({ app, owner }, command) => {
    const { getMcpLongformCandidate } = await import('../../longform-candidates')
    const result: McpResult = { state: 'available', result: await getMcpLongformCandidate(owner!, command.args) }
    await assertWorkspaceCommitAuthority(app.auth)
    return result
  }),
  query('storyforge_longform_draft_get', async ({ owner }, command) => {
    const { getMcpLongformDraft } = await import('../../longform-draft')
    return { state: 'available', result: await getMcpLongformDraft(owner!, command.args.runId) }
  }),
  query('storyforge_work_cover_get', async ({ app, owner }) => {
    const { describeMcpWorkCover } = await import('../../work-cover')
    return { state: 'available', result: await describeMcpWorkCover(owner!, app.auth) }
  }),
  query('storyforge_work_cover_image_get', async ({ owner }) => {
    const { readMcpCoverImageCard } = await import('../../work-cover-image')
    return { state: 'available', result: await readMcpCoverImageCard(owner!) }
  }),
  query('storyforge_work_cover_image_run', async ({ owner }, command) => {
    const { readMcpCoverImageRun } = await import('../../work-cover-image')
    return { state: 'available', result: await readMcpCoverImageRun(owner!, command.args.runId) }
  }),
  query('storyforge_longform_completion_preview', async ({ owner }) => {
    const { inspectMcpLongformCompletion } = await import('../../longform-completion')
    return { state: 'available', result: await inspectMcpLongformCompletion(owner!) }
  }),
  query('storyforge_work_chapter_list', async ({ owner }, command) => {
    const { listMcpChapters } = await import('../../chapters')
    return { state: 'available', result: await listMcpChapters(owner!, command.args.afterChapterId) }
  }),
  query('storyforge_work_chapter_perspective_get', async ({ owner }, command) => {
    const { getMcpChapterPerspective } = await import('../../chapter-perspective')
    return { state: 'available', result: await getMcpChapterPerspective(owner!, command.args.chapterId) }
  }),
  query('storyforge_work_editor_status', async ({ app, owner }) => {
    const { readMcpLiveChapterEditor } = await import('../../live-chapter-editor')
    return { state: 'available', result: await readMcpLiveChapterEditor(app.auth, owner!) }
  }),
  query('storyforge_work_text_comparison_list', async ({ owner }) => {
    const { listMcpTextComparisons } = await import('../../text-comparison')
    return { state: 'available', result: listMcpTextComparisons(owner!) }
  }),
  query('storyforge_work_markdown_source_list', async ({ owner }) => {
    const { listMcpMarkdownSources } = await import('../../markdown-source')
    return { state: 'available', result: listMcpMarkdownSources(owner!) }
  }),
  query('storyforge_work_outline_list', async ({ owner }, command) => {
    const { listMcpOutline } = await import('../../outline')
    return { state: 'available', result: await listMcpOutline(owner!, command.args.afterNodeId) }
  }),
  query('storyforge_work_outline_generation_get', async ({ owner }, command) => {
    const { getMcpOutlineGeneration } = await import('../../outline-generation')
    return { state: 'available', result: await getMcpOutlineGeneration(owner!, command.args.runId) }
  }),
  query('storyforge_work_outline_batch_get', async ({ owner }, command) => {
    const { describeMcpOutlineBatch } = await import('../../outline-batch')
    return { state: 'available', result: await describeMcpOutlineBatch(owner!, command.args.batchGroupId) }
  }),
  query('storyforge_work_scene_outline_get', async ({ owner }, command) => {
    const { getMcpSceneOutline } = await import('../../scene-outline')
    return { state: 'available', result: await getMcpSceneOutline(owner!, command.args.nodeId) }
  }),
  query('storyforge_work_scene_outline_workshop_get', async ({ owner }, command) => {
    const { getMcpOutlineWorkshop } = await import('../../outline-workshop')
    return { state: 'available', result: await getMcpOutlineWorkshop(owner!, command.args.nodeId) }
  }),
  query('storyforge_work_scene_outline_coordination_get', async ({ owner }, command) => {
    const { getMcpChapterCoordination } = await import('../../chapter-coordination')
    return { state: 'available', result: await getMcpChapterCoordination(owner!, command.args.chapterId) }
  }),
  query('storyforge_work_scene_outline_candidate_get', async ({ owner }, command) => {
    const { getMcpSceneCandidate } = await import('../../scene-generation')
    return { state: 'available', result: await getMcpSceneCandidate(owner!, command.args.nodeId) }
  }),
  query('storyforge_work_outline_chunked_get', async ({ owner }, command) => {
    const { getMcpChunkedOutline } = await import('../../outline-chunked')
    return { state: 'available', result: await getMcpChunkedOutline(owner!, command.args) }
  }),
  query('storyforge_work_scene_outline_batch_get', async ({ owner }, command) => {
    const { getMcpSceneOutlineBatch } = await import('../../scene-outline-batch')
    return { state: 'available', result: await getMcpSceneOutlineBatch(owner!, command.args.runId) }
  }),
  query('storyforge_work_chapter_organization_status', async ({ app, owner }, command) => {
    const { getMcpChapterOrganizationStatus } = await import('../../chapter-organization')
    return { state: 'available', result: await getMcpChapterOrganizationStatus(app.auth, owner!, command.args) }
  }),
  query('storyforge_work_chapter_organization_focus_get', async ({ app, owner }, command) => {
    const { readMcpChapterOrganizationFocus } = await import('../../chapter-organization')
    return { state: 'available', result: await readMcpChapterOrganizationFocus(app.auth, owner!, command.args) }
  }),
  query('storyforge_work_chapter_after_status', async ({ owner }, command) => {
    const { getMcpChapterAfterStatus } = await import('../../chapter-after')
    return { state: 'available', result: await getMcpChapterAfterStatus(owner!, command.args) }
  }),
  query('storyforge_work_chapter_after_settings_get', async ({ owner }) => {
    const { getMcpChapterAfterSettings } = await import('../../chapter-after-settings')
    return { state: 'available', result: getMcpChapterAfterSettings(owner!) }
  }),
  query('storyforge_work_prose_selection_get', async ({ owner }, command) => {
    const { getMcpSelectionEdit } = await import('../../selection-edit')
    return { state: 'available', result: await getMcpSelectionEdit(owner!, command.args) }
  }),
  query('storyforge_work_prose_task_get', async ({ owner }, command) => {
    const { getMcpProseTask } = await import('../../prose')
    return { state: 'available', result: await getMcpProseTask(owner!, command.args) }
  }),
  query('storyforge_work_text_replace_targets', async ({ owner }) => {
    const { listMcpTextReplacementTargets } = await import('../../author-text')
    return { state: 'available', result: listMcpTextReplacementTargets(owner!) }
  }),
  query('storyforge_work_text_replace_history', async ({ owner }, command) => {
    const { listMcpTextReplacementHistory } = await import('../../author-text')
    return { state: 'available', result: await listMcpTextReplacementHistory(owner!, command.args.beforeSnapshotId) }
  }),
]

export const manuscriptActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_longform_candidate_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.longformCandidate) throw mcpUnavailable()
    const { executeMcpLongformCandidate } = await import('../../longform-candidates')
    return executeMcpLongformCandidate(app.auth, owner, command.args, pending.longformCandidate, row.id)
  }),
  workspaceAction(longformConversationCommands, async ({ app, owner, pending, row }, command) => {
    if (!pending.longformConversation) throw mcpUnavailable()
    const { executeMcpLongformConversation } = await import('../../longform-conversation')
    return executeMcpLongformConversation({ auth: app.auth, owner, command, prepared: pending.longformConversation, operationId: row.id,
      attachments: app.attachments, recordRun: async nativeRunId => {
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) {
          throw new ProjectCopyError('/source_500cd6b3485d71415708d693', 'The native authoring run could not be linked to this conversation operation.')
        }
      } })
  }),
  workspaceAction([...longformDraftCommands, ...longformBookCommands], async ({ app, owner, pending, row }, command) => {
    const persist = async (patch: Parameters<typeof updateMcpReceipt>[0]['patch']) => {
      const linked = await updateMcpReceipt({ id: row.id, scopeKey: app.auth.scopeKey, expectedState: 'running', patch })
      if (!linked) throw new ProjectCopyError('/source_47500e04e403b79f5980532d', 'The native draft operation could not be linked to its receipt.')
    }
    const connection = { auth: app.auth, owner, operationId: row.id, attachments: app.attachments,
      recordIntent: (nativeLongformDraftIntent: NonNullable<McpReceipt['nativeLongformDraftIntent']>) => persist({ nativeLongformDraftIntent }),
      recordRun: (nativeRunId: number) => persist({ nativeRunId }) }
    if (isLongformBookCommand(command)) {
      if (!pending.longformBook) throw mcpUnavailable()
      const { executeMcpLongformBook } = await import('../../longform-book')
      return executeMcpLongformBook({ ...connection, command, prepared: pending.longformBook })
    }
    if (!pending.longformDraft) throw mcpUnavailable()
    const { executeMcpLongformDraft } = await import('../../longform-draft')
    return executeMcpLongformDraft({ ...connection, command, prepared: pending.longformDraft })
  }),
  workspaceAction('storyforge_work_cover_export', async ({ app, owner }, command) => {
    const { readMcpWorkCover } = await import('../../work-cover')
    const { blob, filename } = await readMcpWorkCover(owner, app.auth, command.args)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, command.args.coverHash)
    return { state: 'completed', result: { workId: owner.scope.workId, attachment } }
  }),
  workspaceAction(['storyforge_work_cover_upload', 'storyforge_work_cover_remove'], async ({ app, owner, row, file }, command) => {
    const { saveMcpWorkCover } = await import('../../work-cover')
    if (command.name === 'storyforge_work_cover_upload' && file?.kind !== 'work-cover') throw mcpUnavailable()
    const result = await saveMcpWorkCover(owner, app.auth, command.args.expectedUpdatedAt, row.id, file?.kind === 'work-cover' ? file : undefined)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_work_cover_image_generate', async ({ app, owner, pending, row }, command) => {
    const native = await import('../../work-cover-image')
    if (!pending.reviewedCoverRouteHash) throw mcpUnavailable()
    return native.runMcpCoverImageGeneration(owner, app.auth, command.args, pending.reviewedCoverRouteHash, async (runId, controller) => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId: runId } })
      if (!saved) throw mcpUnavailable()
      let settle = () => {}
      const settled = new Promise<void>(resolve => { settle = resolve })
      app.coverImageRequests.set(runId, { controller, settled })
      return () => { app.coverImageRequests.delete(runId); settle() }
    })
  }),
  workspaceAction('storyforge_work_cover_image_read', async ({ app, owner }, command) => {
    const native = await import('../../work-cover-image')
    const { artifact } = command.args
    const { blob, filename } = await native.readMcpCoverImageArtifact(owner, artifact)
    await readAuthorizedWorkspace(app.auth)
    const expectedHash = artifact.kind === 'candidate-image' ? artifact.blobHash : artifact.kind === 'draft' ? artifact.briefHash : artifact.contentHash
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, expectedHash)
    return { state: 'completed', result: { attachment } }
  }),
  workspaceAction('storyforge_work_cover_image_select', async ({ app, owner }, command) => {
    const native = await import('../../work-cover-image')
    return { state: 'committed', result: await native.selectMcpCoverImage(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_work_cover_image_adopt', async ({ app, owner, row }, command) => {
    if (!row.nativeCoverAdoption) throw mcpUnavailable()
    const native = await import('../../work-cover-image')
    return { state: 'committed', result: await native.adoptMcpCoverImage(owner, app.auth, command.args, row.nativeCoverAdoption.operationKey) }
  }),
  workspaceAction('storyforge_work_cover_image_recover', async ({ app, owner }, command) => {
    const native = await import('../../work-cover-image')
    return native.repairMcpCoverImage(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_work_cover_image_stop', async ({ app, owner }, command) => {
    const native = await import('../../work-cover-image')
    return native.stopMcpCoverImage(owner, app.auth, command.args, app.coverImageRequests.get(command.args.runId))
  }),
  workspaceAction('storyforge_work_chapter_open', async ({ app, owner, pending, row }, command) => {
    if (!row.nativeChapterOpening || !pending.chapterOpeningHash) throw mcpUnavailable()
    const { waitForMcpChapterEditor, openMcpChapter } = await import('../../chapter-opening')
    const result = await openMcpChapter(owner, app.auth, command.args, row.nativeChapterOpening, pending.chapterOpeningHash)
    if (!row.nativeChapterOpening.openEditor) return { state: result.created ? 'committed' : 'completed', result: { ...result, editorOpened: false } }
    await app.navigateToNativeView(result.path)
    const mounted = await waitForMcpChapterEditor(owner, result.chapter.chapterId, () => !app.auth.signal.aborted && app.isNativeViewOpen(result.path))
    assertMcpAuthorization(app.auth)
    if (!mounted) {
      return { state: 'needs_verification', message: 'Waiting for the requested native chapter editor.', result: { ...result, editorOpened: false } }
    }
    return { state: result.created ? 'committed' : 'completed', result: { ...result, editorOpened: true } }
  }),
  workspaceAction('storyforge_work_chapter_save', async ({ app, owner, pending, row }, command) => {
    const { saveMcpChapter } = await import('../../author-text')
    return { state: 'committed', result: await saveMcpChapter(owner, app.auth, row.id, command.args, pending.chapterComparisonHash) }
  }),
  workspaceAction('storyforge_work_outline_read', async ({ app, owner }, command) => {
    const { readMcpOutline } = await import('../../outline')
    const { summary, ...node } = await readMcpOutline(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { node,
      attachment: await app.attachments.add(blob, 'storyforge-outline-' + node.nodeId + '.txt', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_work_outline_review', async ({ app, owner, pending, row }, command) => {
    if (!pending.outlineReviewHash) throw mcpUnavailable()
    const { runMcpOutlineReview } = await import('../../outline-review')
    return runMcpOutlineReview(owner, app.auth, app.attachments, command.args, row.id, pending.outlineReviewHash, pending.model)
  }),
  workspaceAction('storyforge_work_outline_write', async ({ app, owner, pending, row }, command) => {
    const { writeMcpOutline } = await import('../../outline')
    if (!pending.outlineReviewHash) throw mcpUnavailable()
    return { state: 'committed', result: await writeMcpOutline(owner, app.auth, row.id, command.args, pending.outlineReviewHash) }
  }),
  workspaceAction('storyforge_work_outline_generation_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpOutlineGeneration } = await import('../../outline-generation')
    if (!pending.outlineGenerationStart) throw mcpUnavailable()
    return startMcpOutlineGeneration(owner, app.auth, command.args, row.id, pending.outlineGenerationStart, pending.model)
  }),
  workspaceAction('storyforge_work_outline_generation_read', async ({ app, owner }, command) => {
    const { readMcpOutlineGenerationPart } = await import('../../outline-generation')
    const part = await readMcpOutlineGenerationPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([part.content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
      attachment: await app.attachments.add(blob, `storyforge-outline-${command.args.runId}-${command.args.part.kind}.txt`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_outline_generation_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpOutlineGeneration } = await import('../../outline-generation')
    if (!pending.outlineGenerationChangeHash) throw mcpUnavailable()
    return changeMcpOutlineGeneration(owner, app.auth, command.args, row.id, pending.outlineGenerationChangeHash)
  }),
  workspaceAction('storyforge_work_outline_batch_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpOutlineBatch } = await import('../../outline-batch')
    if (!pending.outlineBatchStart || !row.nativeOutlineBatch) throw mcpUnavailable()
    return startMcpOutlineBatch(owner, app.auth, command.args, pending.outlineBatchStart, pending.model, row.nativeOutlineBatch.batchGroupId)
  }),
  workspaceAction('storyforge_work_outline_batch_read', async ({ app, owner }, command) => {
    const { readMcpOutlineBatchPart } = await import('../../outline-batch')
    const part = await readMcpOutlineBatchPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([part.content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { batchGroupId: command.args.batchGroupId, runId: command.args.runId, part: command.args.part,
      attachment: await app.attachments.add(blob, `storyforge-outline-${command.args.runId}-${command.args.part.kind}.txt`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_outline_batch_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpOutlineBatch } = await import('../../outline-batch')
    if (!pending.outlineBatchChange) throw mcpUnavailable()
    return changeMcpOutlineBatch(owner, app.auth, command.args, row.id, pending.outlineBatchChange)
  }),
  workspaceAction('storyforge_work_scene_outline_read', async ({ app, owner }, command) => {
    const { readMcpSceneOutline } = await import('../../scene-outline')
    const { meta, content } = await readMcpSceneOutline(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(content)], { type: 'application/json' })
    return { state: 'completed', result: { ...meta,
      attachment: await app.attachments.add(blob, 'storyforge-scene-outline-' + meta.nodeId + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_work_scene_outline_workshop_read', async ({ app, owner }, command) => {
    const { readMcpOutlineWorkshopPart } = await import('../../outline-workshop')
    const { part } = await readMcpOutlineWorkshopPart(owner, command.args)
    const { content, ...reference } = part
    const json = part.kind === 'prompt'
    const blob = new Blob([content], { type: json ? 'application/json' : 'text/plain;charset=utf-8' })
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { nodeId: command.args.nodeId, part: reference,
      attachment: await app.attachments.add(blob, `storyforge-workshop-${command.args.nodeId}-${part.kind}.${json ? 'json' : 'txt'}`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_scene_outline_workshop_change', async ({ app, owner, row }, command) => {
    const { changeMcpOutlineWorkshop } = await import('../../outline-workshop')
    return changeMcpOutlineWorkshop(owner, app.auth, command.args, row)
  }),
  workspaceAction('storyforge_work_scene_outline_workshop_generate', async ({ app, owner, pending, row }, command) => {
    const { runMcpOutlineWorkshop } = await import('../../outline-workshop')
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal || !pending.outlineWorkshopPromptHash) throw mcpUnavailable()
    return runMcpOutlineWorkshop(owner, app.auth, command.args, pending.outlineWorkshopPromptHash, pending.model, signal)
  }),
  workspaceAction('storyforge_work_scene_outline_write', async ({ app, owner, row }, command) => {
    const { writeMcpSceneOutline } = await import('../../scene-outline')
    return { state: 'committed', result: await writeMcpSceneOutline(owner, app.auth, row.id, command.args) }
  }),
  workspaceAction('storyforge_work_scene_outline_acknowledge_summary', async ({ app, owner, row }, command) => {
    const { commitMcpSceneSummaryReview } = await import('../../scene-outline')
    return { state: 'committed', result: await commitMcpSceneSummaryReview(owner, app.auth, command.args, row) }
  }),
  workspaceAction('storyforge_work_scene_outline_coordination_apply', async ({ app, owner, pending, row }, command) => {
    const { applyMcpChapterCoordination } = await import('../../chapter-coordination')
    if (!pending.chapterCoordination) throw mcpUnavailable()
    return { state: 'committed', result: await applyMcpChapterCoordination(owner, app.auth, command.args, pending.chapterCoordination, row) }
  }),
  workspaceAction('storyforge_work_outline_chunked_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpChunkedOutline } = await import('../../outline-chunked')
    if (!pending.chunkedOutlineStartHash) throw mcpUnavailable()
    return startMcpChunkedOutline(owner, app.auth, command.args, row.id, pending.chunkedOutlineStartHash, pending.model)
  }),
  workspaceAction('storyforge_work_outline_chunked_read', async ({ app, owner }, command) => {
    const { readMcpChunkedOutlinePart } = await import('../../outline-chunked')
    const { content } = await readMcpChunkedOutlinePart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { sessionId: command.args.sessionId, volumeId: command.args.volumeId, part: command.args.part.kind,
      attachment: await app.attachments.add(blob, `storyforge-fine-outline-${command.args.volumeId}-${command.args.part.kind}.txt`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_outline_chunked_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpChunkedOutline } = await import('../../outline-chunked')
    return changeMcpChunkedOutline(owner, app.auth, command.args, row.id, pending.model)
  }),
  workspaceAction('storyforge_work_scene_outline_batch_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpSceneOutlineBatch } = await import('../../scene-outline-batch')
    if (!pending.sceneOutlineBatchStartHash) throw mcpUnavailable()
    return startMcpSceneOutlineBatch(owner, app.auth, command.args, row.id, pending.sceneOutlineBatchStartHash, pending.model)
  }),
  workspaceAction('storyforge_work_scene_outline_batch_read', async ({ app, owner }, command) => {
    const { readMcpSceneOutlineBatchPart } = await import('../../scene-outline-batch')
    const part = await readMcpSceneOutlineBatchPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([part.content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: command.args.runId, nodeId: command.args.nodeId, part: command.args.part.kind,
      attachment: await app.attachments.add(blob, `storyforge-scene-outline-${command.args.nodeId}-${command.args.part.kind}.txt`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_scene_outline_batch_change', async ({ app, owner, row }, command) => {
    const { changeMcpSceneOutlineBatch } = await import('../../scene-outline-batch')
    return changeMcpSceneOutlineBatch(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_scene_outline_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpSceneCandidate } = await import('../../scene-generation')
    const result = await generateMcpSceneCandidate(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!started) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_work_scene_outline_candidate_read', async ({ app, owner }, command) => {
    const { requireMcpSceneCandidate } = await import('../../scene-generation')
    const { candidate, status } = await requireMcpSceneCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([candidate.output], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { ...status,
      attachment: await app.attachments.add(blob, 'storyforge-scene-candidate-' + status.runId + '.txt', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_work_scene_outline_candidate_revise', async ({ app, owner, row }, command) => {
    const { reviseMcpSceneCandidate } = await import('../../scene-generation')
    return { state: 'candidate_ready', result: await reviseMcpSceneCandidate(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_scene_outline_candidate_decide', async ({ app, owner, row }, command) => {
    return (await import('../../scene-generation')).decideMcpSceneCandidate(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_scene_outline_response_read', async ({ app, owner }, command) => {
    const { readMcpSceneResponse } = await import('../../scene-generation')
    const { content, ...details } = await readMcpSceneResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { ...details,
      attachment: await app.attachments.add(blob, 'storyforge-scene-model-response-' + details.runId + '.txt', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_work_chapter_organization_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpChapterOrganization } = await import('../../chapter-organization')
    return startMcpChapterOrganization(app.auth, owner, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    }, app.cancellableRequests.get(row.id)?.controller.signal)
  }),
  workspaceAction('storyforge_work_chapter_organization_read', async ({ app, pending }, command) => {
    const { readMcpChapterOrganizationAttachment } = await import('../../chapter-organization')
    const read = async () => {
      const source = await readMcpChapterOrganizationAttachment(await readAuthorizedWorkspace(app.auth), command.args)
      if (source.contentHash !== pending.chapterOrganizationReadHash) throw new McpActionError('conflict', new ProjectCopyText('/source_019223b8e3924517ae3ee27e', 'The native organization result changed during author review.'))
      return source
    }
    const { content, mimeType, filename, summary } = await read()
    const blob = new Blob([content], { type: mimeType })
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, undefined, async () => { await read() })
    return { state: 'completed', result: { chapterId: summary.chapterId, runId: summary.runId, attachment } }
  }),
  workspaceAction('storyforge_work_chapter_organization_selection_save', async ({ app, owner, row }, command) => {
    const { saveMcpOrganizationSelection } = await import('../../chapter-organization-adoption')
    return { state: 'committed', result: await saveMcpOrganizationSelection(owner, app.auth, command.args, row) }
  }),
  workspaceAction('storyforge_work_chapter_organization_adopt', async ({ app, owner, pending, row }, command) => {
    if (!pending.chapterOrganizationAdoptionHash) throw mcpUnavailable()
    const { adoptMcpChapterOrganization } = await import('../../chapter-organization-adoption')
    return adoptMcpChapterOrganization(owner, app.auth, command.args, row.id, pending.chapterOrganizationAdoptionHash)
  }),
  workspaceAction('storyforge_work_chapter_after_candidate_adopt', async ({ app, owner, row }, command) => {
    const { adoptMcpChapterAfter } = await import('../../chapter-after')
    return adoptMcpChapterAfter(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_chapter_after_response_read', async ({ app, owner }, command) => {
    const { readMcpChapterAfterResponse } = await import('../../chapter-after')
    const { original, attempt, stepId } = await readMcpChapterAfterResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([original], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { chapterId: command.args.chapterId, runId: command.args.childRunId,
      responseHash: command.args.responseHash, attempt, stepId,
      attachment: await app.attachments.add(blob, 'storyforge-chapter-after-original-' + command.args.childRunId + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_chapter_after_candidate_read', async ({ app, owner }, command) => {
    const { readMcpChapterAfterCandidate } = await import('../../chapter-after')
    const { candidate } = await readMcpChapterAfterCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(candidate)], { type: 'application/json' })
    return { state: 'completed', result: { chapterId: candidate.chapterId, runId: command.args.childRunId, candidateHash: command.args.candidateHash,
      attachment: await app.attachments.add(blob, 'storyforge-chapter-organization-' + command.args.childRunId + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_chapter_after_settings_change', async ({ app, owner, row }, command) => {
    const { commitMcpChapterAfterSettings } = await import('../../chapter-after-settings')
    return { state: 'committed', result: await commitMcpChapterAfterSettings(app.auth, owner, command.args, row) }
  }),
  workspaceAction('storyforge_work_chapter_after_skip', async ({ app, owner, row }, command) => {
    const { skipMcpChapterAfter } = await import('../../chapter-after')
    return skipMcpChapterAfter(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_chapter_after_run', async ({ app, owner, pending, row }, command) => {
    const { runMcpChapterAfter } = await import('../../chapter-after')
    if (!pending.chapterAfterApprovalHash) throw mcpUnavailable()
    if (app.chapterAfterActive) throw new McpActionError('conflict', new ProjectCopyText('/source_83dafb1996aff01e66cf392f', 'This authorized window already has an active after-chapter task.'))
    app.chapterAfterActive = true
    try {
      return await runMcpChapterAfter(owner, app.auth, command.args, pending.chapterAfterApprovalHash, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    } finally { app.chapterAfterActive = false }
  }),
  workspaceAction('storyforge_work_prose_selection_start', async ({ app, owner, pending, row }, command) => {
    if (!pending.selectionEditApprovalHash) throw mcpUnavailable()
    const { startMcpSelectionEdit } = await import('../../selection-edit')
    return startMcpSelectionEdit(owner, app.auth, command.args, pending.selectionEditApprovalHash, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_work_prose_selection_read', async ({ app, owner }, command) => {
    const { readMcpSelectionPart } = await import('../../selection-edit')
    const { content } = await readMcpSelectionPart(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: command.args.runId, part: command.args.part.kind,
      attachment: await app.attachments.add(blob, `storyforge-selection-${command.args.runId}-${command.args.part.kind}.txt`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_prose_selection_change', async ({ app, owner, row }, command) => {
    const { changeMcpSelectionEdit } = await import('../../selection-edit')
    return changeMcpSelectionEdit(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_work_prose_generate', async ({ app, owner, pending, row }, command) => {
    if (!pending.proseApprovalHash) throw mcpUnavailable()
    const { generateMcpProse } = await import('../../prose')
    const approvalHash = pending.proseApprovalHash
    return app.withProseStream(stream => generateMcpProse(owner, app.auth, command.args, approvalHash, pending.model, stream, async nativeRunId => {
      const updated = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!updated) throw mcpUnavailable()
    }))
  }),
  workspaceAction('storyforge_work_prose_task_stop', async ({ app, owner }, command) => {
    const { stopMcpProse } = await import('../../prose')
    return { state: 'completed', result: await stopMcpProse(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_work_prose_task_end', async ({ app, owner, row }, command) => {
    const { endMcpProse } = await import('../../prose')
    return { state: 'cancelled', result: await endMcpProse(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_prose_task_resume', async ({ app, owner, pending }, command) => {
    const { resumeMcpProse } = await import('../../prose')
    return app.withProseStream(stream => resumeMcpProse(owner, app.auth, command.args, pending.model, stream))
  }),
  workspaceAction('storyforge_work_prose_candidate_read', async ({ app, owner }, command) => {
    const { requireMcpProseCandidate } = await import('../../prose')
    const { candidate } = await requireMcpProseCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([candidate.outputText], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { chapterId: candidate.chapterId, runId: candidate.durable.runId,
      candidateHash: candidate.durable.candidateHash, disposition: candidate.taskLengthV2?.disposition,
      attachment: await app.attachments.add(blob, 'storyforge-chapter-candidate-' + candidate.durable.runId + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_prose_response_read', async ({ app, owner }, command) => {
    const { readMcpProseResponse } = await import('../../prose')
    const { text, ...metadata } = await readMcpProseResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { ...metadata,
      attachment: await app.attachments.add(blob, 'storyforge-chapter-original-' + metadata.runId + '.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_work_prose_candidate_revise', async ({ app, owner, row }, command) => {
    const { reviseMcpProse } = await import('../../prose')
    return { state: 'candidate_ready', result: await reviseMcpProse(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_work_prose_candidate_decide', async ({ app, owner, pending, row }, command) => {
    return (await import('../../prose')).decideMcpProse(owner, app.auth, command.args, row.id, pending.proseAfterReviewHash)
  }),
  workspaceAction('storyforge_work_text_replace_preview', async ({ app, owner }, command) => {
    const { previewMcpTextReplacement, describeMcpTextChanges } = await import('../../author-text')
    const { preview, ...details } = await previewMcpTextReplacement(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({
      ...details, changes: describeMcpTextChanges(preview.changes), protectedNames: preview.protectedNames,
    })], { type: 'application/json' })
    return { state: 'completed', result: { ...details,
      attachment: await app.attachments.add(blob, 'storyforge-replacement-preview.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_work_text_replace_apply', async ({ app, owner, row }, command) => {
    const { applyMcpTextReplacement } = await import('../../author-text')
    return { state: 'committed', result: await applyMcpTextReplacement(owner, app.auth, row.id, command.args) }
  }),
  workspaceAction('storyforge_work_text_replace_undo', async ({ app, owner, pending, row }, command) => {
    if (!pending.replacementUndoReviewHash) throw mcpUnavailable()
    const { undoMcpTextReplacement } = await import('../../author-text')
    return { state: 'committed', result: await undoMcpTextReplacement(owner, app.auth, row.id, command.args, pending.replacementUndoReviewHash) }
  }),
  workspaceAction('storyforge_work_editor_settings_search', async ({ app, owner, pending }, command) => {
    const { prepareMcpEditorSettingLookup } = await import('../../editor-setting-lookup')
    const { content, hash } = await prepareMcpEditorSettingLookup(owner, command.args)
    if (hash !== pending.editorSettingLookupHash) throw new McpActionError('conflict', new ProjectCopyText('/source_a64210182b4add197acb0f70', 'The native setting matches changed. Review a fresh search.'))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: {
      chapterId: content.chapterId, worldGroupId: content.worldGroupId, count: content.results.length,
      attachment: await app.attachments.add(new Blob([JSON.stringify(content)], { type: 'application/json' }),
        'storyforge-chapter-settings-' + content.chapterId + '.json', app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_work_chapter_read', async ({ app, owner }, command) => {
    const { exportMcpChapter } = await import('../../chapters')
    const { blob, filename, detail } = await exportMcpChapter(owner, command.args)
    assertMcpAuthorization(app.auth)
    return { state: 'completed', result: {
      chapter: detail, attachment: await app.attachments.add(blob, filename, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_work_chapter_status_change', async ({ app, owner, row }, command) => {
    const { commitMcpChapterStatus } = await import('../../chapter-status')
    return { state: 'committed', result: await commitMcpChapterStatus(app.auth, owner, command.args, row) }
  }),
  workspaceAction('storyforge_work_chapter_perspective_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.chapterPerspectiveApproval) throw mcpUnavailable()
    const { commitMcpChapterPerspective } = await import('../../chapter-perspective')
    return { state: 'committed', result: await commitMcpChapterPerspective(app.auth, owner, command.args, pending.chapterPerspectiveApproval, row) }
  }),
  workspaceAction('storyforge_longform_completion_commit', async ({ app, owner, row }, command) => {
    const { commitMcpLongformCompletion } = await import('../../longform-completion')
    return { state: 'committed', result: await commitMcpLongformCompletion(app.auth, owner, command.args.expectedContentHash, row) }
  }),
]
