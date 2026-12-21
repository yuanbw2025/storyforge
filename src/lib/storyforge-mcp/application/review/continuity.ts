import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { hashCanonicalValueInTransactionV1 } from '../../../agent/run/hash'
import { mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareContinuityReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume') {
    const { INVENTORY_MODEL_CATEGORY, previewMcpInventoryExtraction } = await import('../../inventory-extraction')
    const owner = await readAuthorizedWorkspace(app.auth)
    pending.inventoryExtraction = await previewMcpInventoryExtraction(owner, command.args)
    pending.model = await captureMcpModel(INVENTORY_MODEL_CATEGORY, owner.scope.projectId)
  }
  if (command.name === 'storyforge_work_inventory_adopt' || command.name === 'storyforge_work_inventory_abandon' ||
    command.name === 'storyforge_work_inventory_candidate_read' || command.name === 'storyforge_work_inventory_response_read') {
    const native = await import('../../inventory-extraction')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_inventory_adopt') {
      pending.inventoryExtraction = await native.previewMcpInventoryAdoption(owner, command.args)
    } else if (command.name === 'storyforge_work_inventory_abandon') {
      const { title, candidateHash } = await native.previewMcpInventoryAbandon(owner, command.args)
      pending.inventoryExtraction = { title, action: 'abandon', revision: candidateHash ?? undefined }
    } else if (command.name === 'storyforge_work_inventory_candidate_read') {
      const { summary } = await native.readMcpInventoryCandidate(owner, command.args)
      pending.inventoryExtraction = { title: summary.title, action: 'candidate', revision: command.args.candidateHash }
    } else {
      const { summary } = await native.readMcpInventoryResponse(owner, command.args)
      pending.inventoryExtraction = { title: summary.title, action: 'response', revision: command.args.responseHash }
    }
  }
  if (command.name === 'storyforge_work_inventory_read') {
    const { readMcpInventoryMovement } = await import('../../inventory')
    pending.inventory = (await readMcpInventoryMovement(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_work_impact_read' || command.name === 'storyforge_work_impact_review') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chapter-impact')
    if (command.name === 'storyforge_work_impact_read') pending.chapterImpact = (await native.previewMcpChapterImpact(owner, command.args)).review
    else {
      const preview = await native.previewMcpImpactReview(owner, command.args)
      pending.chapterImpact = preview.review
      pending.nativeImpactAuthorReview = preview.binding
    }
  }
  if (command.name === 'storyforge_work_impact_stale_apply') {
    const { previewMcpImpactStaleApply } = await import('../../chapter-impact')
    pending.chapterImpact = (await previewMcpImpactStaleApply(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_work_impact_handoff_start' || command.name === 'storyforge_work_impact_handoff_complete' ||
    command.name === 'storyforge_work_impact_handoff_plan_read') {
    const native = await import('../../impact-handoff')
    const owner = await readAuthorizedWorkspace(app.auth)
    const current = command.name === 'storyforge_work_impact_handoff_start' ? await native.previewMcpImpactHandoffStart(owner, command.args)
      : command.name === 'storyforge_work_impact_handoff_complete' ? await native.previewMcpImpactHandoffComplete(owner, command.args)
        : await native.readMcpImpactHandoffPlan(owner, command.args)
    pending.impactHandoff = current.consent
  }
  if (command.name === 'storyforge_work_impact_patch_create' || command.name === 'storyforge_work_impact_patch_candidate_read'
    || command.name === 'storyforge_work_impact_patch_decide') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../impact-patch')
    pending.impactPatch = command.name === 'storyforge_work_impact_patch_create'
      ? (await native.previewMcpImpactPatchCreate(owner, command.args)).review
      : (await native.previewMcpImpactPatch(owner, command.args, command.name === 'storyforge_work_impact_patch_decide' ? command.args.decision : 'read')).review
  }
  if (command.name === 'storyforge_work_impact_rebuild_start' || command.name === 'storyforge_work_impact_rebuild_resume') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../impact-rebuild')
    pending.impactRebuild = command.name === 'storyforge_work_impact_rebuild_start' ? (await native.previewMcpImpactRebuild(owner, command.args)).review
      : (await native.previewMcpImpactRebuildResume(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_chapter_organization_start') {
    const native = await import('../../chapter-organization')
    const owner = await readAuthorizedWorkspace(app.auth)
    const prepared = await native.previewMcpChapterOrganization(app.auth, owner, command.args)
    pending.authorText = { field: prepared.review }
    if (prepared.usesModel) pending.model = await captureMcpModel(native.chapterOrganizationModelCategory, owner.scope.projectId)
  }
  if (command.name === 'storyforge_work_chapter_organization_read') {
    const { readMcpChapterOrganizationAttachment } = await import('../../chapter-organization')
    const source = await readMcpChapterOrganizationAttachment(await readAuthorizedWorkspace(app.auth), command.args)
    pending.chapterOrganizationReadHash = source.contentHash
    pending.authorText = { field: {
      label: command.args.part.kind === 'candidate' ? new ProjectCopyText('/source_9c18b1297b2f57027961546d', '整理本章候选') : new ProjectCopyText('/source_26441326aa643c0b9ca45d2e', '整理本章模型原答'),
      value: ((p0, p1) => new ProjectCopyText('/source_0fe43132a75f327ae86ecfa4', `${p0} · 原任务 #${p1}`, { p0, p1 }))(source.summary.title, source.summary.runId), proposed: new ProjectCopyText('/source_a2b5e0dce22ef48e33546885', '分享这次整理的原文件'),
    } }
  }
  if (command.name === 'storyforge_work_chapter_organization_selection_save') {
    const { previewMcpOrganizationSelection } = await import('../../chapter-organization-adoption')
    const source = await previewMcpOrganizationSelection(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = source.summary.title
    pending.authorText = { fields: source.fields }
  }
  if (command.name === 'storyforge_work_chapter_organization_adopt') {
    if (command.args.decision.kind === 'resume') {
      const original = await app.findOperation(command.args.decision.originalOperationId)
      if (original?.name !== command.name || original.nativeRunId !== command.args.runId
        || original.nativeProseChapterId !== command.args.chapterId) throw mcpUnavailable()
    }
    const { previewMcpChapterOrganizationAdoption } = await import('../../chapter-organization-adoption')
    const source = await previewMcpChapterOrganizationAdoption(await readAuthorizedWorkspace(app.auth), command.args)
    pending.chapterOrganizationAdoptionHash = source.approvalHash
    pending.authorText = { fields: source.fields, candidateDecision: 'adopt' }
    pending.target = source.summary.title
  }
  if (command.name === 'storyforge_work_consistency_start' || command.name === 'storyforge_work_consistency_read' || command.name === 'storyforge_work_consistency_resume') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../consistency-audit')
    if (command.name === 'storyforge_work_consistency_start') {
      const prepared = await native.previewMcpConsistencyAuditStart(owner, command.args)
      pending.consistencyAudit = prepared.review
      pending.model = await captureMcpModel(prepared.modelCategory, owner.scope.projectId)
    } else pending.consistencyAudit = (command.name === 'storyforge_work_consistency_read'
      ? await native.readMcpConsistencyAuditAttachment(owner, command.args) : await native.previewMcpConsistencyAuditResume(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise' || command.name === 'storyforge_work_quality_read'
    || command.name === 'storyforge_work_quality_decide' || command.name === 'storyforge_work_quality_abandon') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../quality-review')
    if (command.name === 'storyforge_work_quality_start') {
      const prepared = await native.previewMcpQualityStart(owner, command.args)
      pending.qualityReview = prepared.review
      pending.model = await captureMcpModel(prepared.modelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_quality_revise') {
      const prepared = await native.previewMcpQualityRevision(owner, command.args)
      const [model, recheckModel] = await Promise.all([captureMcpModel('review.revise', owner.scope.projectId), captureMcpModel('review.quality', owner.scope.projectId)])
      const { provider, model: modelName, destination } = recheckModel
      pending.qualityReview = { ...prepared.review, recheckModel: { provider, model: modelName, destination } }
      pending.model = model
      pending.qualityRecheckModel = recheckModel
    } else if (command.name === 'storyforge_work_quality_read') pending.qualityReview = (await native.readMcpQualityAttachment(owner, command.args)).review
    else if (command.name === 'storyforge_work_quality_decide') pending.qualityReview = (await native.previewMcpQualityDecision(owner, command.args)).review
    else pending.qualityReview = (await native.previewMcpQualityAbandon(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_inspiration_start' || command.name === 'storyforge_work_inspiration_fragment_change'
    || command.name === 'storyforge_work_inspiration_run_change' || command.name === 'storyforge_work_inspiration_read'
    || command.name === 'storyforge_work_inspiration_version_export' || command.name === 'storyforge_work_inspiration_run_read') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../inspiration')
    if (command.name === 'storyforge_work_inspiration_start') {
      const prepared = await native.previewMcpInspirationStart(owner, command.args)
      pending.inspiration = prepared.review
      pending.inspirationApprovalHash = prepared.approvalHash
      pending.model = await captureMcpModel(native.inspirationMcpModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_inspiration_fragment_change') pending.inspiration = (await native.previewMcpInspirationFragment(owner, command.args)).review
    else if (command.name === 'storyforge_work_inspiration_run_change') pending.inspiration = (await native.previewMcpInspirationCandidate(owner, command.args)).review
    else if (command.name === 'storyforge_work_inspiration_read' || command.name === 'storyforge_work_inspiration_version_export') {
      const prepared = command.name === 'storyforge_work_inspiration_read' ? await native.readMcpInspirationItem(owner, command.args.item)
        : await native.exportMcpInspirationVersion(owner, command.args)
      pending.inspiration = prepared.review
      pending.inspirationApprovalHash = prepared.previewHash
    }
    else pending.inspiration = (await native.readMcpInspirationRunArtifact(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_inspiration_version_apply') {
    const { previewMcpInspirationAdoption } = await import('../../inspiration-adoption')
    const prepared = await previewMcpInspirationAdoption(await readAuthorizedWorkspace(app.auth), command.args)
    pending.inspiration = prepared.review
    pending.inspirationApprovalHash = prepared.approvalHash
  }
  if (command.name === 'storyforge_work_inspiration_prompt_read' || command.name === 'storyforge_work_inspiration_prompt_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../inspiration-prompt')
    pending.inspiration = (command.name === 'storyforge_work_inspiration_prompt_read'
      ? await native.readMcpInspirationPrompt(owner, command.args) : await native.previewMcpInspirationPromptChange(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_inspiration_prompt_draft_change') {
    const { previewMcpInspirationPromptDraftChange } = await import('../../inspiration-prompt')
    pending.inspiration = (await previewMcpInspirationPromptDraftChange(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_work_creative_rules_read' || command.name === 'storyforge_work_creative_rules_write') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../creative-rules')
    pending.creativeRules = (command.name === 'storyforge_work_creative_rules_read'
      ? await native.prepareMcpCreativeRulesRead(owner, command.args) : await native.prepareMcpCreativeRulesWrite(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_creative_rules_run_start' || command.name === 'storyforge_work_creative_rules_run_read'
    || command.name === 'storyforge_work_creative_rules_run_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../creative-rules-run')
    if (command.name === 'storyforge_work_creative_rules_run_start') {
      const prepared = await native.previewMcpCreativeRulesRun(owner, command.args)
      pending.creativeRules = prepared.review
      pending.creativeRulesApprovalHash = prepared.approvalHash
      pending.model = await captureMcpModel(native.creativeRulesMcpModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_creative_rules_run_read') pending.creativeRules = (await native.readMcpCreativeRulesRunArtifact(owner, command.args)).review
    else pending.creativeRules = (await native.previewMcpCreativeRulesCandidate(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_impact_regeneration_start' || command.name === 'storyforge_work_impact_regeneration_read'
    || command.name === 'storyforge_work_impact_regeneration_decide') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../impact-regeneration')
    if (command.name === 'storyforge_work_impact_regeneration_start') {
      const prepared = await native.prepareMcpImpactRegenerationStart(owner, command.args)
      pending.impactRegeneration = prepared.review
      pending.model = await captureMcpModel(prepared.modelCategory, owner.scope.projectId)
    } else pending.impactRegeneration = command.name === 'storyforge_work_impact_regeneration_read'
      ? (await native.prepareMcpImpactRegenerationRead(owner, command.args)).review
      : (await native.prepareMcpImpactRegenerationDecision(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_memory_read' || command.name === 'storyforge_work_memory_review') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chapter-memory')
    pending.chapterMemory = command.name === 'storyforge_work_memory_read' ? (await native.previewMcpChapterMemory(owner, command.args)).review
      : (await native.previewMcpChapterReconciliation(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_memory_foreshadow') {
    const { previewMcpChapterReconciliationForeshadow } = await import('../../chapter-memory')
    const preview = await previewMcpChapterReconciliationForeshadow(await readAuthorizedWorkspace(app.auth), command.args)
    pending.chapterMemory = preview.review
    pending.chapterMemoryForeshadowHash = preview.approvalHash
  }
  if (command.name === 'storyforge_work_memory_generate' || command.name === 'storyforge_work_memory_response_read' ||
    command.name === 'storyforge_work_memory_candidate_read' || command.name === 'storyforge_work_memory_decide' || command.name === 'storyforge_work_memory_abandon') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../chapter-memory-generation')
    if (command.name === 'storyforge_work_memory_generate') {
      pending.chapterMemoryGeneration = await native.previewMcpChapterMemoryGeneration(owner, command.args)
      pending.model = await captureMcpModel(native.CHAPTER_MEMORY_CATEGORY, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_memory_response_read') pending.chapterMemoryGeneration = (await native.readMcpChapterMemoryResponse(owner, command.args)).review
    else if (command.name === 'storyforge_work_memory_abandon') pending.chapterMemoryGeneration = await native.previewMcpChapterMemoryAbandon(owner, command.args)
    else pending.chapterMemoryGeneration = (await native.previewMcpChapterMemoryCandidate(owner, command.args,
      command.name === 'storyforge_work_memory_decide' ? command.args.decision : 'candidate')).review
  }
  if (command.name === 'storyforge_scene_verify_generate' || command.name === 'storyforge_scene_verify_report_read' || command.name === 'storyforge_scene_verify_stop') {
    const native = await import('../../scene-verification')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_scene_verify_generate') {
      const { SCENE_VERIFY_CATEGORY } = await import('../../../scene-verification')
      pending.sceneVerification = (await native.previewMcpSceneVerification(owner, command.args)).review
      pending.model = await captureMcpModel(SCENE_VERIFY_CATEGORY, owner.scope.projectId)
    } else if (command.name === 'storyforge_scene_verify_report_read') pending.sceneVerification = (await native.readMcpSceneReport(owner, command.args)).review
    else pending.sceneVerification = (await native.previewMcpSceneStop(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_emotion_generate') {
    const { EMOTION_BEAT_MODEL_CATEGORY, previewMcpEmotionGeneration } = await import('../../emotion-beat-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    const source = await previewMcpEmotionGeneration(owner, command.args)
    pending.emotionBeat = { title: source.title, action: 'generate', sources: source.contextSources }
    pending.model = await captureMcpModel(EMOTION_BEAT_MODEL_CATEGORY, owner.scope.projectId)
  }
  if (command.name === 'storyforge_work_emotion_candidate_read' || command.name === 'storyforge_work_emotion_response_read' ||
    command.name === 'storyforge_work_emotion_decide' || command.name === 'storyforge_work_emotion_abandon') {
    const native = await import('../../emotion-beat-generation')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_emotion_decide') pending.emotionBeat = await native.previewMcpEmotionDecision(owner, command.args)
    else if (command.name === 'storyforge_work_emotion_abandon') {
      const { title } = await native.previewMcpEmotionAbandon(owner, command.args)
      pending.emotionBeat = { title, action: 'abandon' }
    } else if (command.name === 'storyforge_work_emotion_candidate_read') {
      const { summary } = await native.readMcpEmotionCandidate(owner, command.args)
      pending.emotionBeat = { title: summary.title, action: 'read', revision: command.args.candidateHash }
    } else {
      const { summary } = await native.readMcpEmotionResponse(owner, command.args)
      pending.emotionBeat = { title: summary.title, action: 'read', revision: command.args.responseHash }
    }
  }
  if (command.name === 'storyforge_work_emotion_read' || command.name === 'storyforge_work_emotion_write') {
    const { readMcpEmotionBeat, previewMcpEmotionBeatChange } = await import('../../emotion-beats')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review } = command.name === 'storyforge_work_emotion_read'
      ? await readMcpEmotionBeat(owner, command.args) : await previewMcpEmotionBeatChange(owner, command.args)
    pending.emotionBeat = review
  }
  if (command.name === 'storyforge_work_state_read' || command.name === 'storyforge_work_state_write' || command.name === 'storyforge_work_state_export') {
    const native = await import('../../state-cards')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.name === 'storyforge_work_state_read') pending.stateCard = (await native.readMcpStateCard(owner, command.args)).review
    else if (command.name === 'storyforge_work_state_export') pending.stateCard = (await native.previewMcpStateExport(owner, command.args.expectedRevision)).review
    else {
      const { review, approvalHash } = await native.previewMcpStateChange(owner, command.args)
      pending.stateCard = review
      pending.stateCardApprovalHash = approvalHash
    }
  }
  if (command.name === 'storyforge_work_inventory_write') {
    const { previewMcpInventoryChange } = await import('../../inventory')
    const { review, approvalHash } = await previewMcpInventoryChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.inventory = review
    pending.inventoryApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_work_knowledge_create' || command.name === 'storyforge_work_knowledge_decide') {
    const { previewMcpKnowledgeWrite } = await import('../../knowledge')
    const { review, approvalHash } = await previewMcpKnowledgeWrite(await readAuthorizedWorkspace(app.auth), command.args)
    pending.knowledge = review
    pending.knowledgeApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_work_knowledge_read') {
    const { readMcpKnowledge } = await import('../../knowledge')
    pending.knowledge = (await readMcpKnowledge(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_work_knowledge_projection_read') {
    const { projectMcpChapterKnowledge } = await import('../../knowledge')
    const { summary } = await projectMcpChapterKnowledge(await readAuthorizedWorkspace(app.auth), command.args, command.args.expectedRevision)
    pending.knowledge = { action: 'projection', character: summary.characterName, chapter: summary.chapterTitle, count: summary.count }
  }
  if (command.name === 'storyforge_work_constitution_generate' || command.name === 'storyforge_work_constitution_read'
    || command.name === 'storyforge_work_constitution_change' || command.name === 'storyforge_work_annotation_generate'
    || command.name === 'storyforge_work_annotation_read' || command.name === 'storyforge_work_annotation_change') {
    const { reviewMcpFactRun } = await import('../../fact-runs')
    const planned = await reviewMcpFactRun(await readAuthorizedWorkspace(app.auth), app.auth, command)
    pending.factRunReviewHash = planned.hash
    pending.target = planned.review.title
    pending.model = planned.model
    pending.authorText = { field: { label: new ProjectCopyText('/source_e9b24fbdc5bc7fc536909ca2', '事实与注释 / Facts and annotations'), value: JSON.stringify(planned.review, null, 2) } }
  }
  if (command.name === 'storyforge_work_retrieval_read' || command.name === 'storyforge_work_retrieval_policy'
    || command.name === 'storyforge_work_retrieval_index' || command.name === 'storyforge_fact_memory_export'
    || command.name === 'storyforge_fact_candidate_import') {
    const { reviewMcpRetrieval } = await import('../../retrieval')
    const owner = await readAuthorizedWorkspace(app.auth)
    const review = await reviewMcpRetrieval(owner, command)
    pending.retrievalReviewHash = hashCanonicalValueInTransactionV1(review)
    pending.target = owner.work.title
    pending.authorText = { field: { label: new ProjectCopyText('/source_17872a764a69bbcdcbfa8c2a', '资料库与事实 / Retrieval and facts'), value: JSON.stringify(review, null, 2) } }
  }
  if (command.name === 'storyforge_fact_read' || command.name === 'storyforge_fact_decide') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const { previewMcpFactDecision, readMcpFact } = await import('../../facts')
    const read = await readMcpFact(owner, command.args)
    pending.fact = { subject: read.fact.subjectName, predicate: read.fact.predicate, value: read.fact.value, quote: read.fact.sourceQuote }
    if (command.name === 'storyforge_fact_decide') {
      const verified = await previewMcpFactDecision(owner, command.args)
      pending.factApprovalHash = verified.approvalHash
      pending.fact.decision = command.args.decision
      pending.fact.conflicts = verified.conflicts.map(fact => ({ factId: fact.id, value: fact.value, locked: fact.locked }))
    }
  }
  if (command.name === 'storyforge_work_chapter_after_candidate_adopt') {
    const { previewMcpChapterAfterAdoption } = await import('../../chapter-after')
    const preview = await previewMcpChapterAfterAdoption(await readAuthorizedWorkspace(app.auth), command.args)
    pending.prose = { title: preview.current.chapter.title, action: 'adopt', draft: JSON.stringify(preview.reviewed, null, 2) }
  }
  if (command.name === 'storyforge_work_chapter_after_response_read') {
    const { readMcpChapterAfterResponse } = await import('../../chapter-after')
    const { chapter } = await readMcpChapterAfterResponse(await readAuthorizedWorkspace(app.auth), command.args)
    pending.prose = { title: chapter.title }
  }
}
