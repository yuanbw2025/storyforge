import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareOutlineReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  const { receipt: row } = pending
  if (command.name === 'storyforge_work_chapter_read') {
    const { readMcpChapter } = await import('../../chapters')
    const { detail } = await readMcpChapter(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, detail.title].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_work_note_read') {
    const { readMcpWorkNote } = await import('../../work-notes')
    const note = await readMcpWorkNote(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field: { label: note.label, value: note.text } }
  }
  if (command.name === 'storyforge_work_chapter_status_change') {
    const { prepareMcpChapterStatus } = await import('../../chapter-status')
    const preview = await prepareMcpChapterStatus(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field: preview }
  }
  if (command.name === 'storyforge_work_chapter_perspective_change') {
    const { prepareMcpChapterPerspective } = await import('../../chapter-perspective')
    const { field, approval } = await prepareMcpChapterPerspective(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field }
    pending.chapterPerspectiveApproval = approval
  }
  if (command.name === 'storyforge_longform_completion_commit') {
    const { inspectMcpLongformCompletion } = await import('../../longform-completion')
    const preview = await inspectMcpLongformCompletion(await readAuthorizedWorkspace(app.auth), command.args.expectedContentHash)
    pending.authorText = { field: { label: preview.title,
      value: ((p0, p1, p2) => new ProjectCopyText('/source_5919b8f39558f2fc3b589003', `${p0} 个章纲 · ${p1} 字 · 目标 ${p2} 字`, { p0, p1, p2 }))(preview.chapterCount, preview.words.toLocaleString(), preview.targetWordCount.toLocaleString()),
      proposed: new ProjectCopyText('/source_c54e0a5670832fe7bca3baec', '我已核对全书目标、结局、卷章覆盖与必要修订，确认当前作品可以交付。'),
    } }
  }
  if (command.name === 'storyforge_work_note_change') {
    const { prepareMcpWorkNoteChange } = await import('../../work-notes')
    const prepared = await prepareMcpWorkNoteChange(app.auth, await readAuthorizedWorkspace(app.auth), command.args.change)
    pending.authorText = { field: prepared.review }
    pending.workNoteApprovalRevision = prepared.revision
  }
  if (command.name === 'storyforge_work_outline_review') {
    const { reviewMcpOutlineAction } = await import('../../outline-review')
    const owner = await readAuthorizedWorkspace(app.auth)
    const reviewed = await reviewMcpOutlineAction(owner, app.auth, app.attachments, command.args)
    pending.outlineReviewHash = reviewed.approvalHash
    pending.authorText = { field: reviewed.field }
    pending.target = reviewed.title
    if (reviewed.kind !== 'apply') pending.model = await captureMcpModel(reviewed.category, owner.scope.projectId)
  }
  if (command.name === 'storyforge_work_outline_read') {
    const { readMcpOutline } = await import('../../outline')
    const detail = await readMcpOutline(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, detail.title].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_work_outline_write') {
    const { previewMcpOutlineWrite } = await import('../../outline')
    const { review, reviewHash } = await previewMcpOutlineWrite(await readAuthorizedWorkspace(app.auth), command.args)
    pending.outline = review
    pending.outlineReviewHash = reviewHash
  }
  if (command.name === 'storyforge_work_outline_generation_start' || command.name === 'storyforge_work_outline_generation_read'
    || command.name === 'storyforge_work_outline_generation_change') {
    const api = await import('../../outline-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_outline_generation_start') {
      pending.outlineGenerationStart = await api.prepareMcpOutlineGenerationStart(owner, command.args)
      pending.outlineGeneration = pending.outlineGenerationStart.review
      pending.model = await captureMcpModel(pending.outlineGenerationStart.category, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_outline_generation_change') {
      const { review, hash } = await api.prepareMcpOutlineGenerationChange(owner, command.args)
      pending.outlineGeneration = review
      pending.outlineGenerationChangeHash = hash
    } else pending.outlineGeneration = (await api.readMcpOutlineGenerationPart(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_outline_batch_start' || command.name === 'storyforge_work_outline_batch_read'
    || command.name === 'storyforge_work_outline_batch_change') {
    const api = await import('../../outline-batch')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_outline_batch_start') {
      pending.outlineBatchStart = await api.prepareMcpOutlineBatchStart(owner, command.args)
      pending.outlineBatch = pending.outlineBatchStart.review
      pending.outlineBatchRecovery = { batchGroupId: api.mcpOutlineBatchId(row.id) }
      pending.model = await captureMcpModel(pending.outlineBatchStart.modelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_outline_batch_change') {
      pending.outlineBatchChange = await api.prepareMcpOutlineBatchChange(owner, command.args)
      pending.outlineBatch = pending.outlineBatchChange.review
      pending.outlineBatchRecovery = { batchGroupId: command.args.batchGroupId, decision: command.args.decision,
        runIds: pending.outlineBatchChange.selected.map(run => run.runId) }
    } else pending.outlineBatch = (await api.readMcpOutlineBatchPart(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_scene_outline_read') {
    const { readMcpSceneOutline } = await import('../../scene-outline')
    const { meta } = await readMcpSceneOutline(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, meta.chapterTitle].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_work_scene_outline_workshop_read' || command.name === 'storyforge_work_scene_outline_workshop_change'
    || command.name === 'storyforge_work_scene_outline_workshop_generate') {
    const api = await import('../../outline-workshop')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_scene_outline_workshop_read') {
      const { title, part } = await api.readMcpOutlineWorkshopPart(owner, command.args)
      pending.target = [pending.target, title].filter(Boolean).join(' / ')
      pending.authorText = { field: { label: new ProjectCopyText('/source_a4fdc383a995e857885f2358', '披露工坊中的原始内容'), value: part.content, currentView: true } }
    } else if (command.name === 'storyforge_work_scene_outline_workshop_change') {
      const { current, field } = await api.prepareMcpOutlineWorkshopChange(owner, command.args)
      pending.target = [pending.target, current.summary.chapterTitle].filter(Boolean).join(' / ')
      pending.authorText = { field }
    } else {
      const { current, fields, promptHash, category } = await api.prepareMcpOutlineWorkshopGeneration(owner, command.args)
      pending.target = [pending.target, current.summary.chapterTitle].filter(Boolean).join(' / ')
      pending.authorText = { fields }
      pending.outlineWorkshopPromptHash = promptHash
      pending.model = await captureMcpModel(category, owner.scope.projectId)
    }
  }
  if (command.name === 'storyforge_work_editor_settings_search') {
    const { prepareMcpEditorSettingLookup } = await import('../../editor-setting-lookup')
    const preview = await prepareMcpEditorSettingLookup(await readAuthorizedWorkspace(app.auth), command.args)
    const { content } = preview
    pending.editorSettingLookupHash = preview.hash
    pending.target = [pending.target, content.chapterTitle, content.worldGroupName].filter(Boolean).join(' / ')
    pending.authorText = { field: { label: content.query, value: content.results.map(match => match.name).join('\n') } }
  }
  if (command.name === 'storyforge_work_text_comparison_copy') {
    const { prepareMcpTextComparisonCopy } = await import('../../text-comparison')
    pending.comparisonClipboard = prepareMcpTextComparisonCopy(await readAuthorizedWorkspace(app.auth), command.args).review
  }
  if (command.name === 'storyforge_work_markdown_source_copy' || command.name === 'storyforge_work_markdown_source_view'
    || command.name === 'storyforge_work_markdown_source_edit_open') {
    const { readMcpEditableMarkdownSource, readMcpMarkdownSource } = await import('../../markdown-source')
    const owner = await readAuthorizedWorkspace(app.auth)
    const source = command.name === 'storyforge_work_markdown_source_edit_open'
      ? readMcpEditableMarkdownSource(owner, command.args).source : readMcpMarkdownSource(owner, command.args)
    pending.authorText = { field: { label: source.label, value: source.value, currentView: true },
      ...(command.name === 'storyforge_work_markdown_source_view' && { markdownMode: command.args.mode }),
      ...(command.name === 'storyforge_work_markdown_source_edit_open' && { markdownMode: 'editing' }) }
  }
  if (command.name === 'storyforge_work_scene_outline_acknowledge_summary') {
    const { prepareMcpSceneSummaryReview } = await import('../../scene-outline')
    const { label, review } = await prepareMcpSceneSummaryReview(await readAuthorizedWorkspace(app.auth), command.args)
    pending.authorText = { field: { label, value: review.previousSummary, proposed: review.summary } }
  }
  if (command.name === 'storyforge_work_scene_outline_coordination_apply') {
    const { prepareMcpChapterCoordination } = await import('../../chapter-coordination')
    const plan = await prepareMcpChapterCoordination(await readAuthorizedWorkspace(app.auth), command.args)
    pending.chapterCoordination = plan
    pending.authorText = { field: { label: plan.label, value: JSON.stringify(plan.direction.before, null, 2),
      proposed: JSON.stringify(plan.direction.after, null, 2) } }
  }
  if (command.name === 'storyforge_work_scene_outline_write') {
    const { previewMcpSceneWrite } = await import('../../scene-outline')
    pending.detailedScene = await previewMcpSceneWrite(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_work_outline_chunked_start' || command.name === 'storyforge_work_outline_chunked_read'
    || command.name === 'storyforge_work_outline_chunked_change') {
    const api = await import('../../outline-chunked')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_outline_chunked_start') {
      const plan = await api.prepareMcpChunkedOutlineStart(owner, command.args)
      pending.chunkedOutline = plan.review
      pending.chunkedOutlineStartHash = plan.hash
      pending.model = await captureMcpModel(plan.category, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_outline_chunked_change') {
      const plan = await api.prepareMcpChunkedOutlineChange(owner, command.args)
      pending.chunkedOutline = plan.review
      if (plan.category) pending.model = await captureMcpModel(plan.category, owner.scope.projectId)
    } else pending.chunkedOutline = (await api.readMcpChunkedOutlinePart(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_scene_outline_batch_start' || command.name === 'storyforge_work_scene_outline_batch_read'
    || command.name === 'storyforge_work_scene_outline_batch_change') {
    const api = await import('../../scene-outline-batch')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_scene_outline_batch_start') {
      const plan = await api.prepareMcpSceneOutlineBatchStart(owner, command.args)
      pending.sceneOutlineBatch = plan.review
      pending.sceneOutlineBatchStartHash = plan.hash
      if (plan.eligible.length) pending.model = await captureMcpModel('detail.enhance', owner.scope.projectId)
    } else if (command.name === 'storyforge_work_scene_outline_batch_change') {
      pending.sceneOutlineBatch = (await api.prepareMcpSceneOutlineBatchChange(owner, command.args)).review
    } else pending.sceneOutlineBatch = (await api.readMcpSceneOutlineBatchPart(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_scene_outline_generate') {
    const { previewMcpSceneGeneration } = await import('../../scene-generation')
    const { node } = await previewMcpSceneGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, node.title].filter(Boolean).join(' / ')
    pending.sceneGeneration = { mode: command.args.mode, summary: node.summary }
    pending.model = await captureMcpModel(command.args.mode === 'scenes' ? 'detail.scene' : 'detail.enhance')
  }
  if (command.name === 'storyforge_work_scene_outline_candidate_read' || command.name === 'storyforge_work_scene_outline_candidate_decide') {
    const { requireMcpSceneCandidate } = await import('../../scene-generation')
    const { outline, candidate, status } = await requireMcpSceneCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, outline.chapterTitle].filter(Boolean).join(' / ')
    const decision = command.name === 'storyforge_work_scene_outline_candidate_decide' ? command.args.decision : undefined
    if (decision === 'adopt' && !status.adoptable) throw new McpActionError('invalid_input', new ProjectCopyText('/source_4541de8f15f11155bf2a5601', 'Repair the native candidate before adopting it.'))
    pending.sceneGeneration = { mode: candidate.operation, decision, draft: decision ? candidate.output : undefined }
  }
  if (command.name === 'storyforge_work_scene_outline_candidate_revise') {
    const { previewMcpSceneRevision } = await import('../../scene-generation')
    const { outline, candidate } = await previewMcpSceneRevision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, outline.chapterTitle].filter(Boolean).join(' / ')
    pending.sceneGeneration = { mode: candidate.operation, draft: candidate.output, revisedDraft: command.args.draft }
  }
  if (command.name === 'storyforge_work_scene_outline_response_read') {
    const { readMcpSceneResponse } = await import('../../scene-generation')
    const response = await readMcpSceneResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, response.title].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_screenplay_generate') {
    const { prepareMcpScreenplayGeneration } = await import('../../screenplay')
    const { screenplayStageModelCategoryV1 } = await import('../../../screenplay/durable-production')
    const prepared = await prepareMcpScreenplayGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.screenplay = prepared.review
    pending.screenplayReviewHash = prepared.reviewHash
    pending.model = await captureMcpModel(screenplayStageModelCategoryV1(command.args.stage))
  }
  if (command.name === 'storyforge_screenplay_start') {
    const { prepareMcpScreenplayStart } = await import('../../screenplay')
    const approved = await prepareMcpScreenplayStart(await readAuthorizedWorkspace(app.auth), command.args)
    pending.screenplay = { stage: 'start-production', manifestHash: approved.root.activeSourceManifestHash, targets: approved.targets }
  }
  if (command.name === 'storyforge_screenplay_scene_edit') {
    const { prepareMcpScreenplaySceneEdit } = await import('../../screenplay-editor')
    const prepared = await prepareMcpScreenplaySceneEdit(await readAuthorizedWorkspace(app.auth), command.args)
    pending.screenplay = prepared.review
    pending.screenplayReviewHash = prepared.reviewHash
  }
  if (command.name === 'storyforge_screenplay_scene_read' || command.name === 'storyforge_screenplay_scene_status') {
    const api = await import('../../screenplay')
    const owner = await readAuthorizedWorkspace(app.auth)
    const scene = command.name === 'storyforge_screenplay_scene_status'
      ? await api.previewMcpScreenplaySceneStatus(owner, command.args)
      : await api.requireMcpScreenplayScene(owner, command.args)
    pending.target = [pending.target, scene.location].filter(Boolean).join(' / ')
    pending.screenplay = { stage: command.name === 'storyforge_screenplay_scene_status' ? command.args.status : 'read-scene',
      targets: [scene.stableKey + ' / ' + scene.revision],
    }
  }
  if (command.name === 'storyforge_screenplay_release_publish') {
    const { checkMcpScreenplayRelease } = await import('../../screenplay')
    const draft = await checkMcpScreenplayRelease(await readAuthorizedWorkspace(app.auth), command.args)
    pending.screenplay = { stage: 'publish', manifestHash: draft.sourceManifestHash, publication: draft }
  }
  if (command.name === 'storyforge_screenplay_candidate_read') {
    const { prepareMcpScreenplayCandidateRead } = await import('../../screenplay')
    const { candidate, workingDraft, intent, reviewHash } = await prepareMcpScreenplayCandidateRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.screenplayReviewHash = reviewHash
    pending.screenplay = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash,
      targets: ['#' + command.args.runId, candidate.candidateHash],
      draft: workingDraft?.text ?? (command.args.format === 'frozen-author-payload' ? JSON.stringify(intent?.authorPayload, null, 2) : undefined) }
  }
  if (command.name === 'storyforge_screenplay_task_close') {
    const { previewMcpScreenplayTaskClose } = await import('../../screenplay')
    const task = await previewMcpScreenplayTaskClose(await readAuthorizedWorkspace(app.auth), command.args)
    pending.screenplay = { stage: task.stage, targets: ['#' + task.runId] }
  }
  if (command.name === 'storyforge_screenplay_candidate_decide') {
    const { previewMcpScreenplayDecision } = await import('../../screenplay')
    const reviewed = await previewMcpScreenplayDecision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.screenplayReviewHash = reviewed.reviewHash
    pending.screenplay = { stage: reviewed.current.candidate.stage, manifestHash: reviewed.current.candidate.sourceManifestHash,
      decision: command.args.decision, draft: JSON.stringify(reviewed.payload, null, 2), replaceDownstream: reviewed.replaceDownstream,
      targets: ['#' + command.args.runId, reviewed.current.candidate.candidateHash],
      recovery: command.args.recoverOperationId !== undefined,
    }
  }
}
