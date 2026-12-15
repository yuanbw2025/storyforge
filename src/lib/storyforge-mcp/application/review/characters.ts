import { mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareCharactersReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  const { receipt: row } = pending
  if (command.name === 'storyforge_character_read') {
    const { readMcpCharacter } = await import('../../characters')
    const character = await readMcpCharacter(await readAuthorizedWorkspace(app.auth), command.args)
    pending.character = { label: character.name, before: { roleWeight: character.roleWeight, moralAxis: character.moralAxis, orderAxis: character.orderAxis } }
  }
  if (command.name === 'storyforge_character_create' || command.name === 'storyforge_character_update') {
    const { previewMcpCharacterChange } = await import('../../characters')
    const { review, approvalHash } = await previewMcpCharacterChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.character = review
    pending.characterApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_character_remove') {
    const { prepareMcpCharacterRemoval } = await import('../../character-removal')
    const { review, approvalHash } = await prepareMcpCharacterRemoval(await readAuthorizedWorkspace(app.auth), command.args)
    pending.character = review
    pending.characterApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_character_relation_graph_read') {
    const { readMcpRelationshipGraph } = await import('../../character-relations')
    pending.character = (await readMcpRelationshipGraph(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_character_relation_read') {
    const { readMcpCharacterRelation } = await import('../../character-relations')
    const row = await readMcpCharacterRelation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.character = { label: row.label, before: { fromCharacterId: row.fromCharacterId, toCharacterId: row.toCharacterId, relationType: row.relationType } }
  }
  if (command.name === 'storyforge_character_relation_extract_start' || command.name === 'storyforge_character_relation_extract_read'
    || command.name === 'storyforge_character_relation_extract_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../character-relation-extract')
    if (command.name === 'storyforge_character_relation_extract_start') {
      pending.character = (await native.previewMcpRelationExtractionStart(owner, command.args)).review
      pending.model = await captureMcpModel(native.characterRelationModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_character_relation_extract_read') {
      pending.character = (await native.readMcpRelationExtractionAttachment(owner, command.args)).review
    } else pending.character = (await native.previewMcpRelationExtractionDecision(owner, command.args)).review
  }
  if (command.name === 'storyforge_character_lifecycle_generate') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../character-lifecycle')
    const { review } = await native.previewMcpCharacterLifecycle(owner, command.args)
    pending.character = { label: review.title, before: { narrativeStatus: review.currentStatus },
      after: { narrativeStatus: review.targetStatus, ...(command.args.authorInstruction && { instruction: command.args.authorInstruction }) },
      links: review.evidence.map(item => ({ field: item.table, id: item.id, title: item.title })) }
    pending.model = await captureMcpModel(native.CHARACTER_LIFECYCLE_MCP_MODEL, owner.scope.projectId)
  }
  if (command.name === 'storyforge_character_generation_start' || command.name === 'storyforge_character_generation_read'
    || command.name === 'storyforge_character_generation_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../character-generation')
    if (command.name === 'storyforge_character_generation_start') {
      pending.character = (await native.previewMcpCharacterGeneration(owner, command.args)).review
      pending.model = await captureMcpModel(native.characterGenerationModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_character_generation_read') {
      pending.character = (await native.readMcpCharacterGenerationAttachment(owner, command.args)).review
    } else pending.character = (await native.previewMcpCharacterGenerationDecision(owner, command.args)).review
  }
  if (command.name === 'storyforge_character_supplement_start' || command.name === 'storyforge_character_supplement_read'
    || command.name === 'storyforge_character_supplement_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../character-supplement')
    if (command.name === 'storyforge_character_supplement_start') {
      pending.character = (await native.previewMcpCharacterSupplementStart(owner, command.args)).review
      pending.model = await captureMcpModel(native.characterSupplementModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_character_supplement_read') {
      pending.character = (await native.readMcpCharacterSupplementAttachment(owner, command.args)).review
    } else pending.character = (await native.previewMcpCharacterSupplementDecision(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_storyline_progress_start' || command.name === 'storyforge_work_storyline_progress_read'
    || command.name === 'storyforge_work_storyline_progress_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../storyline-progress')
    if (command.name === 'storyforge_work_storyline_progress_start') {
      pending.character = (await native.previewMcpStorylineProgressStart(owner, command.args)).review
      pending.model = await captureMcpModel(native.storylineProgressModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_storyline_progress_read') {
      pending.character = (await native.readMcpStorylineProgressAttachment(owner, command.args)).review
    } else pending.character = (await native.previewMcpStorylineProgressDecision(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_character_driven_read') {
    const { prepareMcpCharacterDrivenRead } = await import('../../character-driven')
    pending.characterDriven = (await prepareMcpCharacterDrivenRead(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_work_character_driven_run_start' || command.name === 'storyforge_work_character_driven_run_read'
    || command.name === 'storyforge_work_character_driven_run_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../character-driven-run')
    if (command.name === 'storyforge_work_character_driven_run_start') {
      pending.characterDriven = (await native.previewMcpCharacterDrivenStart(owner, command.args)).review
      pending.model = await captureMcpModel(native.characterDrivenModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_character_driven_run_read') {
      pending.characterDriven = (await native.readMcpCharacterDrivenRunAttachment(owner, command.args)).review
    } else pending.characterDriven = (await native.previewMcpCharacterDrivenDecision(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_character_revision_start' || command.name === 'storyforge_work_character_revision_read'
    || command.name === 'storyforge_work_character_revision_plan_copy' || command.name === 'storyforge_work_character_revision_change') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../character-revision-run')
    if (command.name === 'storyforge_work_character_revision_start') {
      pending.characterDriven = (await native.previewMcpCharacterRevisionStart(owner, command.args)).review
      pending.model = await captureMcpModel(native.characterRevisionModelCategory, owner.scope.projectId)
    } else if (command.name === 'storyforge_work_character_revision_read') {
      pending.characterDriven = (await native.readMcpCharacterRevisionAttachment(owner, command.args)).review
    } else if (command.name === 'storyforge_work_character_revision_plan_copy') {
      pending.characterDriven = (await native.prepareMcpCharacterRevisionPlanCopy(owner, command.args)).review
    } else pending.characterDriven = (await native.previewMcpCharacterRevisionDecision(owner, command.args)).review
  }
  if (command.name === 'storyforge_work_character_driven_change' || command.name === 'storyforge_work_character_driven_remove'
    || command.name === 'storyforge_work_character_driven_adopt_volumes') {
    const { previewMcpCharacterDrivenChange } = await import('../../character-driven')
    const change = command.name === 'storyforge_work_character_driven_change' ? command.args.change
      : command.name === 'storyforge_work_character_driven_remove' ? { action: 'remove-plan' as const, planId: command.args.planId }
        : { action: 'adopt-volumes' as const, planId: command.args.planId, volumeIndexes: command.args.volumeIndexes }
    const prepared = await previewMcpCharacterDrivenChange(await readAuthorizedWorkspace(app.auth), { expectedRevision: command.args.expectedRevision, change })
    pending.characterDriven = prepared.review
    pending.characterDrivenApprovalHash = prepared.approvalHash
  }
  if (command.name === 'storyforge_character_lifecycle_candidate_read' || command.name === 'storyforge_character_lifecycle_revise' ||
    command.name === 'storyforge_character_lifecycle_decide' || command.name === 'storyforge_character_lifecycle_response_read') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const native = await import('../../character-lifecycle')
    if (command.name === 'storyforge_character_lifecycle_response_read') {
      const run = await native.readMcpCharacterLifecycleRun(owner, command.args.runId, command.args.expectedLastSequence)
      if (!run.responses.some(item => item.responseHash === command.args.responseHash)) throw mcpUnavailable()
      pending.character = { label: '#' + run.summary.target.characterId, before: { responseHash: command.args.responseHash } }
    } else if (command.name === 'storyforge_character_lifecycle_candidate_read') {
      const current = await native.readMcpCharacterLifecycleCandidate(owner, command.args)
      pending.character = { label: current.candidate.payload.label, before: { ...current.draft } }
    } else {
      const current = await native.previewMcpCharacterLifecycleDecision(owner, command.args)
      pending.character = { label: current.candidate.payload.label, before: { ...current.draft }, after: current.proposed ?
        { ...current.proposed } : command.name === 'storyforge_character_lifecycle_decide' ? { decision: command.args.decision } : undefined }
    }
  }
  if (command.name === 'storyforge_character_relation_create' || command.name === 'storyforge_character_relation_update') {
    const { previewMcpRelationChange } = await import('../../character-relations')
    const { review, approvalHash } = await previewMcpRelationChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.character = review
    pending.characterApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_character_relation_remove') {
    const { previewMcpRelationRemoval } = await import('../../character-relations')
    const { review, approvalHash } = await previewMcpRelationRemoval(await readAuthorizedWorkspace(app.auth), command.args)
    pending.character = review
    pending.characterApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_story_arc_read') {
    const { readMcpStoryArc } = await import('../../story-arcs')
    const { arc } = await readMcpStoryArc(await readAuthorizedWorkspace(app.auth), command.args)
    pending.storyArc = { label: arc.name }
  }
  if (command.name === 'storyforge_story_arc_create' || command.name === 'storyforge_story_arc_update' || command.name === 'storyforge_story_arc_stage_edit') {
    const { previewMcpStoryArcChange } = await import('../../story-arcs')
    const { review, approvalHash } = await previewMcpStoryArcChange(await readAuthorizedWorkspace(app.auth), command.args, row.id)
    pending.storyArc = review
    pending.storyArcApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_story_arc_remove') {
    const { previewMcpStoryArcRemoval } = await import('../../story-arcs')
    const { review, approvalHash } = await previewMcpStoryArcRemoval(await readAuthorizedWorkspace(app.auth), command.args)
    pending.storyArc = review
    pending.storyArcApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_node_flow_read') {
    const { readMcpNodeFlow } = await import('../../node-flows')
    const row = await readMcpNodeFlow(await readAuthorizedWorkspace(app.auth), command.args)
    pending.nodeFlow = { label: row.name }
  }
  if (command.name === 'storyforge_node_flow_open') {
    const { describeMcpNodeFlowView } = await import('../../node-flows')
    const view = await describeMcpNodeFlowView(await readAuthorizedWorkspace(app.auth), command.args.flowId, command.args.expectedRevision)
    pending.nodeFlow = { label: view.name, group: view.group?.name }
  }
  if (command.name === 'storyforge_node_flow_create' || command.name === 'storyforge_node_flow_edit') {
    const { previewMcpNodeFlowCreate, getMcpNodeFlowEditApproval } = await import('../../node-flows')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, approvalHash } = command.name === 'storyforge_node_flow_create' ? await previewMcpNodeFlowCreate(owner, command.args)
      : await getMcpNodeFlowEditApproval(owner, command.args, row.id)
    pending.nodeFlow = review
    pending.nodeFlowApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_node_flow_remove') {
    const { previewMcpNodeFlowRemoval } = await import('../../node-flows')
    const { review, approvalHash } = await previewMcpNodeFlowRemoval(await readAuthorizedWorkspace(app.auth), command.args)
    pending.nodeFlow = review
    pending.nodeFlowApprovalHash = approvalHash
  }
  if (command.name === 'storyforge_node_legacy_workflow_copy') {
    const { reviewMcpLegacyWorkflowCopy } = await import('../../node-flows')
    const { review } = await reviewMcpLegacyWorkflowCopy(await readAuthorizedWorkspace(app.auth), command.args)
    pending.nodeFlow = review
  }
}
