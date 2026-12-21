import { getProjectCopy } from '../../../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareWorldReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_history_read') {
    const { readMcpHistory } = await import('../../history')
    const item = await readMcpHistory(await readAuthorizedWorkspace(app.auth), command.args)
    pending.history = { kind: command.args.kind, action: 'read', label: 'title' in item ? item.title : item.keyword }
  }
  if (command.name === 'storyforge_history_create' || command.name === 'storyforge_history_edit' || command.name === 'storyforge_history_remove') {
    const { previewMcpHistoryChange } = await import('../../history')
    const { review, approvalHash } = await previewMcpHistoryChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.history = review
    pending.historyApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_work_foreshadow_read') {
    const { readMcpForeshadow } = await import('../../foreshadow')
    const { review } = await readMcpForeshadow(await readAuthorizedWorkspace(app.auth), command.args)
    pending.foreshadow = review
  }
  if (command.name === 'storyforge_work_foreshadow_write') {
    const { previewMcpForeshadowWrite } = await import('../../foreshadow')
    const { review, approvalHash } = await previewMcpForeshadowWrite(await readAuthorizedWorkspace(app.auth), command.args)
    pending.foreshadow = review
    pending.foreshadowApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_work_story_timeline_read') {
    const { readMcpStoryTimelineEvent } = await import('../../story-timeline')
    const { review } = await readMcpStoryTimelineEvent(await readAuthorizedWorkspace(app.auth), command.args)
    pending.storyTimeline = review
  }
  if (command.name === 'storyforge_work_story_timeline_write') {
    const { previewMcpStoryTimelineChange } = await import('../../story-timeline')
    const { review, approvalHash } = await previewMcpStoryTimelineChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.storyTimeline = review
    pending.storyTimelineApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume') {
    const { STORY_TIMELINE_MODEL_CATEGORY, previewMcpStoryTimelineExtraction } = await import('../../story-timeline-extraction')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.storyTimelineExtraction = await previewMcpStoryTimelineExtraction(owner, command.args)
    pending.model = await captureMcpModel(STORY_TIMELINE_MODEL_CATEGORY, owner.scope.projectId)
  }
  if (command.name === 'storyforge_work_story_timeline_adopt' || command.name === 'storyforge_work_story_timeline_abandon' ||
    command.name === 'storyforge_work_story_timeline_candidate_read' || command.name === 'storyforge_work_story_timeline_response_read') {
    const native = await import('../../story-timeline-extraction')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_story_timeline_adopt') {
      pending.storyTimelineExtraction = await native.previewMcpStoryTimelineAdoption(owner, command.args)
    } else if (command.name === 'storyforge_work_story_timeline_abandon') {
      const { title, candidateHash } = await native.previewMcpStoryTimelineAbandon(owner, command.args)
      pending.storyTimelineExtraction = { title, action: 'abandon', revision: candidateHash ?? undefined }
    } else if (command.name === 'storyforge_work_story_timeline_candidate_read') {
      const { summary } = await native.readMcpStoryTimelineCandidate(owner, command.args)
      pending.storyTimelineExtraction = { title: summary.title, action: 'candidate', revision: command.args.candidateHash }
    } else {
      const { summary } = await native.readMcpStoryTimelineResponse(owner, command.args)
      pending.storyTimelineExtraction = { title: summary.title, action: 'response', revision: command.args.responseHash }
    }
  }
  if (command.name === 'storyforge_work_foreshadow_generate') {
    const { FORESHADOW_MODEL_CATEGORY, previewMcpForeshadowGeneration } = await import('../../foreshadow-suggestions')
    const owner = await readAuthorizedWorkspace(app.auth)
    const source = await previewMcpForeshadowGeneration(owner, command.args)
    pending.model = await captureMcpModel(FORESHADOW_MODEL_CATEGORY, owner.scope.projectId)
    pending.foreshadowSuggestion = { title: source.title, sources: source.sources }
  }
  if (command.name === 'storyforge_work_foreshadow_candidate_read' || command.name === 'storyforge_work_foreshadow_candidate_decide') {
    const { previewMcpForeshadowDecision, readMcpForeshadowCandidate } = await import('../../foreshadow-suggestions')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_foreshadow_candidate_read') {
      const { summary } = await readMcpForeshadowCandidate(owner, command.args)
      pending.foreshadowSuggestion = { title: summary.title }
    } else {
      const { summary, selected } = await previewMcpForeshadowDecision(owner, command.args)
      pending.foreshadowSuggestion = { title: summary.title, rows: selected, decision: command.args.decision.action }
    }
  }
  if (command.name === 'storyforge_work_foreshadow_response_read' || command.name === 'storyforge_work_foreshadow_abandon') {
    const { readMcpForeshadowResponse, previewMcpForeshadowAbandon } = await import('../../foreshadow-suggestions')
    const owner = await readAuthorizedWorkspace(app.auth)
    const summary = command.name === 'storyforge_work_foreshadow_response_read' ? (await readMcpForeshadowResponse(owner, command.args)).summary
      : await previewMcpForeshadowAbandon(owner, command.args)
    pending.foreshadowSuggestion = { title: summary.title,
      decision: command.name === 'storyforge_work_foreshadow_abandon' ? 'abandon' : undefined }
  }
  if (command.name === 'storyforge_work_cultivation_progress_generate') {
    const { CULTIVATION_PROGRESS_MODEL_CATEGORY, previewMcpCultivationProgressGeneration } = await import('../../cultivation-progress')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { title, chapterTitle, sources, sourceHash } = await previewMcpCultivationProgressGeneration(owner, command.args)
    pending.model = await captureMcpModel(CULTIVATION_PROGRESS_MODEL_CATEGORY, owner.scope.projectId)
    pending.cultivationProgress = { title, chapterTitle, sources, revision: sourceHash }
  }
  if (command.name === 'storyforge_work_cultivation_progress_context') {
    const { previewMcpCultivationProgressContext } = await import('../../cultivation-progress')
    pending.cultivationProgress = previewMcpCultivationProgressContext(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_work_cultivation_progress_read' || command.name === 'storyforge_work_cultivation_progress_remove') {
    const { readMcpCultivationProgressRecord } = await import('../../cultivation-progress')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { event } = await readMcpCultivationProgressRecord(owner, command.args)
    pending.cultivationProgress = { title: owner.work.title, chapterTitle: event.sourceChapterTitle, event,
      revision: command.args.expectedRevision, decision: command.name === 'storyforge_work_cultivation_progress_remove' ? 'remove' : undefined }
  }
  if (command.name === 'storyforge_work_cultivation_progress_candidate_read' || command.name === 'storyforge_work_cultivation_progress_response_read' ||
    command.name === 'storyforge_work_cultivation_progress_decide' || command.name === 'storyforge_work_cultivation_progress_abandon') {
    const native = await import('../../cultivation-progress')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_cultivation_progress_decide') {
      const { summary, rows } = await native.previewMcpCultivationProgressDecision(owner, command.args)
      pending.cultivationProgress = { title: summary.title, chapterTitle: summary.chapterTitle, rows,
        revision: command.args.candidateHash, decision: command.args.decision.action }
    } else if (command.name === 'storyforge_work_cultivation_progress_abandon') {
      const { title, chapterTitle } = await native.previewMcpCultivationProgressAbandon(owner, command.args)
      pending.cultivationProgress = { title, chapterTitle, decision: 'abandon' }
    } else {
      const { summary } = command.name === 'storyforge_work_cultivation_progress_candidate_read'
        ? await native.readMcpCultivationProgressCandidate(owner, command.args) : await native.readMcpCultivationProgressResponse(owner, command.args)
      pending.cultivationProgress = { title: summary.title, chapterTitle: summary.chapterTitle,
        revision: 'responseHash' in command.args ? command.args.responseHash : command.args.candidateHash }
    }
  }
  if (command.name === 'storyforge_world_structure_generation_start' || command.name === 'storyforge_world_structure_generation_read'
    || command.name === 'storyforge_world_structure_generation_change') {
    const native = await import('../../world-group-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_world_structure_generation_start') {
      const { title, field } = await native.previewMcpWorldGroupGenerationStart(owner, command.args)
      pending.target = title
      pending.authorText = { field }
      pending.model = await captureMcpModel(native.worldGroupModelCategory(command.args.target), owner.scope.projectId)
    } else if (command.name === 'storyforge_world_structure_generation_change') {
      const { title, fields } = await native.previewMcpWorldGroupGenerationDecision(owner, command.args)
      pending.target = title
      pending.authorText = { fields }
    } else {
      const { summary } = await native.readMcpWorldGroupGenerationPart(owner, command.args)
      pending.authorText = { field: { label: command.args.part.kind === 'candidate' ? new ProjectCopyText('/source_da5813c29b822c4e0dd84d35', '世界候选') : new ProjectCopyText('/source_f6062bef22c20bfda0714ce6', '模型原答'),
        value: ((p0, p1) => new ProjectCopyText('/source_5d9f3bdac221c121bd96fabe', `原任务 #${p0} · ${p1}`, { p0, p1 }))(summary.runId, command.args.part.hash) } }
    }
  }
  if (command.name === 'storyforge_world_structure_read') {
    const { readMcpWorldStructureRecord } = await import('../../world-structure')
    pending.worldStructure = (await readMcpWorldStructureRecord(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_world_structure_change') {
    const { previewMcpWorldStructure } = await import('../../world-structure')
    const { review, approvalHash } = await previewMcpWorldStructure(await readAuthorizedWorkspace(app.auth), command.args)
    pending.worldStructure = review
    pending.worldStructureApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_world_structure_select_group') {
    const { previewMcpWorldGroupSelection } = await import('../../world-structure')
    pending.worldStructure = await previewMcpWorldGroupSelection(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_story_arc_generate') {
    const { previewMcpStoryArcGeneration, STORY_ARC_MCP_MODEL } = await import('../../story-arc-generation')
    const target = await previewMcpStoryArcGeneration(await readAuthorizedWorkspace(app.auth), command.args)
    pending.storyArc = { label: target.label, worldGroup: target.source.group?.name, generation: {
      operation: command.args.action.operation, stage: target.stage, instruction: command.args.authorInstruction,
    } }
    pending.model = await captureMcpModel(STORY_ARC_MCP_MODEL)
  }
  if (command.name === 'storyforge_story_arc_candidate_read' || command.name === 'storyforge_story_arc_candidate_revise'
    || command.name === 'storyforge_story_arc_candidate_decide') {
    const { readMcpStoryArcCandidate, previewMcpStoryArcCandidateChange } = await import('../../story-arc-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { candidate } = command.name === 'storyforge_story_arc_candidate_read' ? await readMcpStoryArcCandidate(owner, command.args)
      : await previewMcpStoryArcCandidateChange(owner, command.args)
    pending.storyArc = { label: candidate.payload.label, draft: candidate.draft,
      revisedDraft: command.name === 'storyforge_story_arc_candidate_revise' ? command.args.draft : undefined,
      decision: command.name === 'storyforge_story_arc_candidate_decide' ? command.args.decision : undefined }
  }
  if (command.name === 'storyforge_story_arc_response_read') {
    const { readMcpStoryArcResponse } = await import('../../story-arc-generation')
    await readMcpStoryArcResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.storyArc = { label: getProjectCopy().text('/source_a038d0879f511732c7ef5117', { p0: command.args.runId, p1: command.args.responseHash }) }
  }
  if (command.name === 'storyforge_location_read') {
    const { readMcpLocation } = await import('../../locations')
    pending.location = (await readMcpLocation(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_location_write') {
    const { previewMcpLocationChange } = await import('../../locations')
    const { review, approvalHash } = await previewMcpLocationChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.location = review
    pending.locationApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_geography_concept_generate') {
    const { prepareMcpGeographyConcept } = await import('../../geography-preview')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.geographyPreview = (await prepareMcpGeographyConcept(owner, command.args.worldGroupId ?? null, command.args.expectedRevision)).review
    pending.model = await captureMcpModel('geography.concept-map', owner.scope.projectId)
  }
  if (command.name === 'storyforge_geography_concept_export') {
    const { readMcpGeographySvg } = await import('../../geography-preview')
    pending.geographyPreview = (await readMcpGeographySvg(await readAuthorizedWorkspace(app.auth), app.auth,
      command.args.worldGroupId ?? null, command.args.sha256)).review
  }
  if (command.name === 'storyforge_geography_image_prompt_export' || command.name === 'storyforge_geography_image_prompt_copy') {
    const { readMcpMapImagePrompt } = await import('../../geography-preview')
    const { file, review } = await readMcpMapImagePrompt(await readAuthorizedWorkspace(app.auth),
      command.args.worldGroupId ?? null, command.args.expectedRevision)
    pending.geographyPreview = review
    if (command.name === 'storyforge_geography_image_prompt_copy') {
      pending.authorText = { field: { label: new ProjectCopyText('/source_27d696d2295e70e42eeb8f05', '地理图像提示词'), value: await file.text() } }
    }
  }
  if (command.name === 'storyforge_geography_read') {
    const { readMcpGeography } = await import('../../geography')
    pending.geography = (await readMcpGeography(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_geography_change') {
    const { prepareMcpGeographyChange } = await import('../../geography')
    pending.geographyChange = await prepareMcpGeographyChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.geography = pending.geographyChange.review
  }
  if (command.name === 'storyforge_codex_entry_read') {
    const { readMcpCodexEntry } = await import('../../codex')
    pending.codex = (await readMcpCodexEntry(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_codex_entry_change') {
    const { prepareMcpCodexEntryChange } = await import('../../codex')
    const { review, approvalHash } = await prepareMcpCodexEntryChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.codex = review
    pending.codexApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_codex_category_read') {
    const { readMcpCodexCategory } = await import('../../codex-categories')
    pending.codexCategory = (await readMcpCodexCategory(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_codex_category_change') {
    const { prepareMcpCodexCategoryChange } = await import('../../codex-categories')
    pending.codexCategoryChange = await prepareMcpCodexCategoryChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.codexCategory = pending.codexCategoryChange.review
  }
  if (command.name === 'storyforge_codex_production_start' || command.name === 'storyforge_codex_production_read'
    || command.name === 'storyforge_codex_production_control') {
    const native = await import('../../codex-production')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.codexProduction = command.name === 'storyforge_codex_production_start'
      ? await native.previewMcpCodexProductionStart(owner, command.args)
      : command.name === 'storyforge_codex_production_read' ? (await native.readMcpCodexProductionPart(owner, command.args)).review
        : await native.previewMcpCodexProductionControl(owner, command.args)
    if (pending.codexProduction.modelCategory) pending.model = await captureMcpModel(pending.codexProduction.modelCategory)
  }
  if (command.name === 'storyforge_location_extraction_generate' || command.name === 'storyforge_location_extraction_resume') {
    const { previewMcpLocationExtraction } = await import('../../location-extraction')
    pending.locationExtraction = await previewMcpLocationExtraction(await readAuthorizedWorkspace(app.auth), command.args)
    pending.model = await captureMcpModel('location.extract')
  }
  if (command.name === 'storyforge_location_extraction_candidate_read') {
    const { readMcpExtractedLocations } = await import('../../location-extraction')
    const { rows } = await readMcpExtractedLocations(await readAuthorizedWorkspace(app.auth), command.args)
    pending.locationExtraction = { action: 'read-candidate', runId: command.args.runId, rows }
  }
  if (command.name === 'storyforge_location_extraction_response_read') {
    const { readMcpLocationResponse } = await import('../../location-extraction')
    const response = await readMcpLocationResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.locationExtraction = { action: 'read-response', runId: command.args.runId, callIndex: response.callIndex }
  }
  if (command.name === 'storyforge_location_extraction_decide') {
    const { previewMcpLocationDecision } = await import('../../location-extraction')
    pending.locationExtraction = await previewMcpLocationDecision(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_location_extraction_end') {
    const { previewMcpLocationEnd } = await import('../../location-extraction')
    pending.locationExtraction = await previewMcpLocationEnd(await readAuthorizedWorkspace(app.auth), command.args)
  }
}
