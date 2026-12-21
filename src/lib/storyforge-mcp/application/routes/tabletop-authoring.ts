import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { canonicalStringify } from '../../../agent/run/hash'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const tabletopAuthoringQueries: readonly QueryRoute[] = [
  query('storyforge_ttrpg_design_list', async ({ owner }, command) => {
    const { listMcpTtrpgDesigns } = await import('../../ttrpg-design')
    return { state: 'available', result: await listMcpTtrpgDesigns(owner!, command.args.runId) }
  }),
  query('storyforge_ttrpg_authoring_get', async ({ owner }) => {
    const { readMcpTtrpgDraft } = await import('../../ttrpg-authoring')
    return { state: 'available', result: (await readMcpTtrpgDraft(owner!)).current }
  }),
  query('storyforge_ttrpg_scripted_table_catalog', async ({ owner }, command) => {
    const { readMcpScriptedTableCatalog } = await import('../../ttrpg-scripted')
    return { state: 'available', result: await readMcpScriptedTableCatalog(owner!, command.args.sessionId) }
  }),
  query('storyforge_ttrpg_scripted_kp_get', async ({ owner }, command) => {
    const { getMcpScriptedKp } = await import('../../ttrpg-scripted-kp')
    return await getMcpScriptedKp(owner!, command.args)
  }),
  query('storyforge_ttrpg_scripted_decision_get', async ({ app, owner }, command) => {
    const { getMcpScriptedDecision } = await import('../../ttrpg-scripted-decision')
    return await getMcpScriptedDecision(owner!, app.auth, command.args)
  }),
  query('storyforge_ttrpg_scripted_continuation_options', async ({ owner }, command) => {
    const { listMcpScriptedContinuationReleases } = await import('../../ttrpg-scripted-continuation')
    return { state: 'available', result: await listMcpScriptedContinuationReleases(owner!, command.args.sessionId) }
  }),
  query('storyforge_ttrpg_open_table_catalog', async ({ owner }, command) => {
    const { listMcpTtrpgOpenSeats } = await import('../../ttrpg-open')
    return { state: 'available', result: await listMcpTtrpgOpenSeats(owner!, command.args.sessionId) }
  }),
  query('storyforge_ttrpg_open_checkpoint_list', async ({ owner }, command) => {
    const { listMcpTtrpgCheckpoints } = await import('../../ttrpg-saves')
    return { state: 'available', result: await listMcpTtrpgCheckpoints(owner!, command.args) }
  }),
  query('storyforge_ttrpg_campaign_proposals_options', async ({ owner }, command) => {
    const { readMcpTtrpgCampaignProposalOptions } = await import('../../ttrpg-campaign-proposals')
    return { state: 'available', result: await readMcpTtrpgCampaignProposalOptions(owner!, command.args.productionId) }
  }),
  query('storyforge_ttrpg_campaign_proposals_get', async ({ app, owner }, command) => {
    const { getMcpTtrpgCampaignProposalRun } = await import('../../ttrpg-campaign-proposals')
    return await getMcpTtrpgCampaignProposalRun(owner!, app.auth, command.args)
  }),
  query('storyforge_ttrpg_production_diagnostics', async ({ owner }, command) => {
    const { inspectMcpTtrpgDiagnostics } = await import('../../ttrpg-diagnostics')
    return { state: 'available', result: await inspectMcpTtrpgDiagnostics(owner!, command.args) }
  }),
  query('storyforge_ttrpg_production_original_options', async ({ owner }, command) => {
    const { readMcpTtrpgOriginalOptions } = await import('../../ttrpg-production-original')
    return { state: 'available', result: await readMcpTtrpgOriginalOptions(owner!, command.args) }
  }),
  query('storyforge_ttrpg_production_revision_options', async ({ owner }, command) => {
    const { readMcpTtrpgRevisionOptions } = await import('../../ttrpg-production-revision')
    return { state: 'available', result: await readMcpTtrpgRevisionOptions(owner!, command.args) }
  }),
  query('storyforge_ttrpg_production_revision_preview', async ({ owner }, command) => {
    const { previewMcpTtrpgRevision } = await import('../../ttrpg-production-revision')
    return { state: 'available', result: await previewMcpTtrpgRevision(owner!, command.args) }
  }),
]

export const tabletopAuthoringActions: readonly ActionRoute[] = [
  workspaceAction(['storyforge_ttrpg_design_generate', 'storyforge_ttrpg_design_read', 'storyforge_ttrpg_design_resolve'],
    async ({ app, owner, pending, row }, command) => {
    if (!pending.ttrpgDraftReviewHash) throw mcpUnavailable()
    const { executeMcpTtrpgDesign } = await import('../../ttrpg-design')
    const result = await executeMcpTtrpgDesign(owner, app.auth, command, pending.ttrpgDraftReviewHash, pending.model,
      app.cancellableRequests.get(row.id)?.controller.signal ?? app.auth.signal, async nativeTtrpgDesign => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeRunId: nativeTtrpgDesign.runId, nativeTtrpgDesign } })
        if (!saved) throw mcpUnavailable()
      })
    if ('state' in result) return result
    if (command.name !== 'storyforge_ttrpg_design_read') throw mcpUnavailable()
    const { artifact, contentHash, runId } = command.args
    const original = artifact === 'original'
    const attachment = await app.attachments.add(new Blob([result.content], { type: original ? 'text/plain' : 'application/json' }),
      'tabletop-design-' + runId + (original ? '.txt' : '.json'), app.auth.signal, original ? contentHash : undefined,
      () => assertWorkspaceCommitAuthority(app.auth))
    return { state: 'completed', result: { runId, artifact, contentHash, attachment } }
  }),
  workspaceAction([
    'storyforge_ttrpg_authoring_read',
    'storyforge_ttrpg_authoring_save',
    'storyforge_ttrpg_authoring_rules',
    'storyforge_ttrpg_authoring_rule_import',
    'storyforge_ttrpg_authoring_world_choices',
    'storyforge_ttrpg_authoring_world_select',
    'storyforge_ttrpg_authoring_sources',
    'storyforge_ttrpg_authoring_source_save',
    'storyforge_ttrpg_authoring_brief_preview',
    'storyforge_ttrpg_authoring_brief_prepare',
  ], async ({ app, owner, pending, row }, command) => {
    if (!pending.ttrpgDraftReviewHash) throw mcpUnavailable()
    const { executeMcpTtrpgDraft } = await import('../../ttrpg-authoring')
    const outcome = await executeMcpTtrpgDraft(owner, app.auth, command, row.id, pending.ttrpgDraftReviewHash)
    if (outcome.kind === 'committed') return { state: 'committed', result: outcome.result }
    const attachment = await app.attachments.add(new Blob([JSON.stringify(outcome.data)], { type: 'application/json' }),
      command.name + '.json', app.auth.signal, undefined, () => assertWorkspaceCommitAuthority(app.auth))
    return { state: 'completed', result: { ...outcome.summary, attachment } }
  }),
  workspaceAction('storyforge_ttrpg_open_table_recover', async ({ app, owner, pending }, command) => {
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { applyMcpTableRepair } = await import('../../ttrpg-table-recovery')
    const result = await applyMcpTableRepair(owner, app.auth, command.args, pending.ttrpgOpen)
    return { state: result.candidateHash ? 'candidate_ready' : 'committed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_audio', async ({ app, owner, pending }, command) => {
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { applyMcpAudio } = await import('../../ttrpg-audio')
    const { content, ...result } = await applyMcpAudio(owner, app.auth, command.args, pending.ttrpgOpen, pending.ttrpgAudioConsent)
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }), 'storyforge-table-audio.json',
      app.auth.signal, undefined, () => assertWorkspaceCommitAuthority(app.auth))
    return { state: result.baseSequence > command.args.baseSequence ? 'committed' : 'completed', result: { ...result, attachment } }
  }),
  workspaceAction('storyforge_ttrpg_open_model_desk', async ({ app, owner, pending }, command) => {
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { applyMcpModelDesk } = await import('../../ttrpg-model-desks')
    const { content, candidate, ...result } = await applyMcpModelDesk(owner, app.auth, command.args, pending.ttrpgOpen, pending.model)
    const attachment = await app.attachments.add(new Blob([content], { type: 'application/json' }), 'storyforge-table-' + result.panel + '.json',
      app.auth.signal, undefined, () => assertWorkspaceCommitAuthority(app.auth))
    const sending = result.action === 'request' || result.action === 'resume'
    const state = sending && !candidate ? 'needs_verification' : candidate && (sending || result.action === 'recover')
      ? 'candidate_ready' : result.changed ? 'committed' : 'completed'
    return { state, result: { ...result, attachment } }
  }),
  workspaceAction([
    'storyforge_ttrpg_open_desk_read',
    'storyforge_ttrpg_open_desk_change',
    'storyforge_ttrpg_open_patch_export',
  ], async ({ app, owner, pending, row }, command) => {
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { applyMcpDesk } = await import('../../ttrpg-desks')
    const outcome = await applyMcpDesk(owner, app.auth, command.args, pending.ttrpgOpen, async nativeTableDesk => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeTableDesk } })
      if (!saved) throw mcpUnavailable()
    })
    if (outcome.result) return { state: 'committed', result: outcome.result }
    const attachment = await app.attachments.add(new Blob([outcome.content], { type: 'application/json' }), outcome.filename,
      app.auth.signal, undefined, () => assertWorkspaceCommitAuthority(app.auth))
    return { state: 'completed', result: { sessionId: command.args.sessionId, reviewHash: outcome.reviewHash, attachment } }
  }),
  workspaceAction(['storyforge_ttrpg_open_table_read', 'storyforge_ttrpg_open_discussion_read'],
    async ({ app, owner, pending }, command) => {
    const { readMcpTtrpgOpenTable, readMcpTtrpgOpenDiscussion } = await import('../../ttrpg-open')
    const { review, projection } = command.name === 'storyforge_ttrpg_open_table_read'
      ? await readMcpTtrpgOpenTable(owner, command.args)
      : await readMcpTtrpgOpenDiscussion(owner, command.args)
    const approved = pending.ttrpgOpen
    if (!approved || review.name !== approved.name || review.title !== approved.title || review.count !== approved.count)
      throw new McpActionError('conflict', new ProjectCopyText('/source_b51bb5da249dcabd57c4ebb9', 'The selected tabletop seat or result changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
    return { state: 'completed', result: { sessionId: command.args.sessionId, role: review.role, part: review.part,
      baseSequence: review.baseSequence, ...(review.part === 'discussion' && 'earlierCursor' in projection
        && { count: review.count, earlierCursor: projection.earlierCursor }),
      attachment: await app.attachments.add(blob, `storyforge-ttrpg-${review.part}-${review.role}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_ttrpg_scripted_table_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpScriptedTableRead } = await import('../../ttrpg-scripted')
    const checked = await prepareMcpScriptedTableRead(owner, command.args)
    if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(checked.review)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_5a1bb005b6482fde40598122', 'The selected scripted tabletop view changed after author review.'))
    }
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(checked.view)], { type: 'application/json' }),
      'storyforge-ttrpg-scripted-table.json', app.auth.signal)
    return { state: 'completed', result: { sessionId: command.args.sessionId, role: checked.review.role, baseSequence: checked.review.sequence, attachment } }
  }),
  workspaceAction('storyforge_ttrpg_scripted_table_change', async ({ app, owner, pending, row }, command) => {
    const { executeMcpScriptedTableChange } = await import('../../ttrpg-scripted')
    const { ttrpgScripted: review, ttrpgScriptedWitness: witness } = pending
    if (!review || !witness) throw mcpUnavailable()
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeRuntimeSessionId: command.args.sessionId, nativeTtrpgScripted: witness } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await executeMcpScriptedTableChange(owner, app.auth, command.args, row.id, review, witness) }
  }),
  workspaceAction('storyforge_ttrpg_scripted_character_options', async ({ app, owner, pending }, command) => {
    const { prepareMcpScriptedCharacterOptions } = await import('../../ttrpg-scripted')
    const { review, build } = await prepareMcpScriptedCharacterOptions(owner, command.args)
    if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(review))
      throw new McpActionError('conflict', new ProjectCopyText('/source_3dfbaff63e7ac1e047f090ff', 'The selected scripted character changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(build)], { type: 'application/json' }),
      'storyforge-scripted-character-builder.json', app.auth.signal)
    return { state: 'completed', result: { sessionId: command.args.sessionId, actorKey: build.actorKey, attachment } }
  }),
  workspaceAction(['storyforge_ttrpg_scripted_media_list', 'storyforge_ttrpg_scripted_media_read'],
    async ({ app, owner, pending }, command) => {
    const native = await import('../../ttrpg-scripted-media')
    const approved = pending.ttrpgScripted
    if (!approved) throw mcpUnavailable()
    if (command.name === 'storyforge_ttrpg_scripted_media_list') {
      const checked = await native.prepareMcpScriptedMediaList(owner, command.args)
      if (canonicalStringify(checked.review) !== canonicalStringify(approved))
        throw new McpActionError('conflict', new ProjectCopyText('/source_2d9dfae9d3d6a14abb1ed3ca', 'The selected tabletop media listing changed after author review.'))
      await readAuthorizedWorkspace(app.auth)
      const attachment = await app.attachments.add(new Blob([JSON.stringify(checked.listing)], { type: 'application/json' }),
        'storyforge-scripted-tabletop-media.json', app.auth.signal)
      return { state: 'completed', result: { sessionId: command.args.sessionId, baseSequence: command.args.baseSequence, attachment } }
    }
    const { blob, filename, asset } = await native.readMcpScriptedMedia(owner, app.auth, command.args, approved)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal)
    if (attachment.sha256 !== asset.contentHash) {
      app.attachments.release(attachment.id)
      throw new McpActionError('conflict', new ProjectCopyText('/source_b37f90dc610d4a5851a6c7b1', 'The original tabletop image content hash changed.'))
    }
    return { state: 'completed', result: { sessionId: command.args.sessionId, asset, attachment } }
  }),
  workspaceAction('storyforge_ttrpg_scripted_media_change', async ({ app, owner, pending, row }, command) => {
    const { executeMcpScriptedMediaChange } = await import('../../ttrpg-scripted-media')
    const approved = pending.ttrpgScripted
    if (!approved) throw mcpUnavailable()
    return executeMcpScriptedMediaChange(owner, app.auth, command.args, row.id, approved, async nativeScriptedMedia => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeRuntimeSessionId: command.args.sessionId, nativeScriptedMedia } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction(['storyforge_ttrpg_scripted_kp_generate', 'storyforge_ttrpg_scripted_kp_decide'],
    async ({ app, owner, pending, row }, command) => {
    const { executeMcpScriptedKpStart, executeMcpScriptedKpDecision } = await import('../../ttrpg-scripted-kp')
    const review = pending.ttrpgScripted
    if (!review) throw mcpUnavailable()
    const { sessionId, seat } = command.args
    const nativeScriptedKp = command.name === 'storyforge_ttrpg_scripted_kp_decide'
      ? { seat, decision: command.args.decision, candidateHash: command.args.candidateHash } : { seat }
    const bind = async (nativeRunId: number) => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeRuntimeSessionId: sessionId, nativeRunId, nativeScriptedKp } })
      if (!saved) throw mcpUnavailable()
    }
    if (command.name === 'storyforge_ttrpg_scripted_kp_generate') {
      return executeMcpScriptedKpStart(owner, app.auth, command.args, review, pending.model, bind)
    }
    await bind(command.args.runId)
    return executeMcpScriptedKpDecision(owner, app.auth, command.args, review)
  }),
  workspaceAction('storyforge_ttrpg_scripted_kp_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpScriptedKpRead } = await import('../../ttrpg-scripted-kp')
    const checked = await prepareMcpScriptedKpRead(owner, command.args)
    if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(checked.review))
      throw new McpActionError('conflict', new ProjectCopyText('/source_6d43fec6b68648e82c9ed2f3', 'The selected scripted narration evidence changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([checked.content], { type: checked.mime }), checked.file, app.auth.signal)
    return { state: 'completed', result: { sessionId: command.args.sessionId, runId: command.args.runId, artifact: command.args.artifact, attachment } }
  }),
  workspaceAction(['storyforge_ttrpg_scripted_decision_generate', 'storyforge_ttrpg_scripted_decision_decide'],
    async ({ app, owner, pending, row }, command) => {
    const native = await import('../../ttrpg-scripted-decision')
    const review = pending.ttrpgScripted
    if (!review) throw mcpUnavailable()
    const bind = async (nativeRunId: number, nativeScriptedDecision: import('../../ttrpg-scripted-decision').ScriptedDecisionWitness) => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeRuntimeSessionId: nativeScriptedDecision.sessionId, nativeRunId, nativeScriptedDecision } })
      if (!saved) throw mcpUnavailable()
    }
    return command.name === 'storyforge_ttrpg_scripted_decision_generate'
      ? native.executeMcpScriptedDecisionStart(owner, app.auth, command.args, row.id, review, pending.model, bind)
      : native.executeMcpScriptedDecisionChoice(owner, app.auth, command.args, review, bind)
  }),
  workspaceAction('storyforge_ttrpg_scripted_decision_read', async ({ app, owner, pending }, command) => {
    const { prepareMcpScriptedDecisionRead } = await import('../../ttrpg-scripted-decision')
    const checked = await prepareMcpScriptedDecisionRead(owner, app.auth, command.args)
    if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(checked.review))
      throw new McpActionError('conflict', new ProjectCopyText('/source_ef1f2e950e8971c437fa22d1', 'The selected scripted decision evidence changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([checked.content], { type: checked.mime }), checked.file, app.auth.signal)
    return { state: 'completed', result: { sessionId: command.args.sessionId, startOperationId: command.args.startOperationId,
      artifact: command.args.artifact, attachment } }
  }),
  workspaceAction('storyforge_ttrpg_scripted_continuation_preview', async ({ app, owner, pending }, command) => {
    const { prepareMcpScriptedContinuation } = await import('../../ttrpg-scripted-continuation')
    const { review, plan, target } = await prepareMcpScriptedContinuation(owner, command.args)
    if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(review))
      throw new McpActionError('conflict', new ProjectCopyText('/source_68967d2cf2f5c2519c7b56b7', 'The scripted continuation plan changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(plan)], { type: 'application/json' }),
      'storyforge-scripted-continuation-plan.json', app.auth.signal)
    return { state: 'completed', result: { sessionId: command.args.sessionId, target, planHash: plan.planHash, attachment } }
  }),
  workspaceAction('storyforge_ttrpg_scripted_continuation_create', async ({ app, owner, pending, row }, command) => {
    const { executeMcpScriptedContinuation } = await import('../../ttrpg-scripted-continuation')
    if (!pending.ttrpgScripted) throw mcpUnavailable()
    const result = await executeMcpScriptedContinuation(owner, app.auth, command.args, pending.ttrpgScripted, async nativeScriptedContinuation => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeRuntimeSessionId: command.args.sessionId, nativeScriptedContinuation } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_discussion_send', async ({ app, owner, pending, row }, command) => {
    const { sendMcpTtrpgOpenMessage } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await sendMcpTtrpgOpenMessage(owner, app.auth, command.args, row.id, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_manual_catalog', async ({ app, owner, pending }, command) => {
    const { review, catalog } = await (await import('../../ttrpg-open')).readMcpTtrpgManualCatalog(owner, command.args)
    const approved = pending.ttrpgOpen
    if (!approved || review.name !== approved.name || review.count !== approved.count)
      throw new McpActionError('conflict', new ProjectCopyText('/source_2342985f152b696060229103', 'The selected player’s native action catalog changed.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(catalog)], { type: 'application/json' })
    return { state: 'completed', result: { sessionId: command.args.sessionId, actorKey: catalog.actorKey, basisHash: catalog.basisHash,
      canPropose: catalog.canPropose, attachment: await app.attachments.add(blob, 'storyforge-ttrpg-manual-actions.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_ttrpg_open_manual_propose', async ({ app, owner, pending, row }, command) => {
    const { proposeMcpTtrpgManualAction } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role: 'player', viewerKey: command.args.viewerKey } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await proposeMcpTtrpgManualAction(owner, app.auth, command.args, row.id, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_manual_resume', async ({ app, owner, pending, row }, command) => {
    const { resumeMcpTtrpgManualAction } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey, epochKey, baseSequence } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgManualResume: { epochKey, baseSequence } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await resumeMcpTtrpgManualAction(owner, app.auth, command.args, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_risk_decide', async ({ app, owner, pending, row }, command) => {
    const { decideMcpTtrpgRisk } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey, operationKey, actorKey, riskHash, decision } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgRisk: { operationKey, actorKey, riskHash, decision } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await decideMcpTtrpgRisk(owner, app.auth, command.args, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_private_choice_preview', async ({ app, owner, pending }, command) => {
    const { previewMcpTtrpgPrivateChoice } = await import('../../ttrpg-open')
    const { review, projection } = await previewMcpTtrpgPrivateChoice(owner, command.args)
    if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
      throw new McpActionError('conflict', new ProjectCopyText('/source_0576a0f95d7e8ad43ae7581a', 'The reviewed tabletop disclosure changed.'))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: projection }
  }),
  workspaceAction(['storyforge_ttrpg_open_private_choice_disclose', 'storyforge_ttrpg_open_consequence_choose'],
    async ({ app, owner, pending, row }, command) => {
    const { mcpTtrpgChoiceProof, saveMcpTtrpgChoice } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgChoice: mcpTtrpgChoiceProof(command.args) } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await saveMcpTtrpgChoice(owner, app.auth, command.args, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_effect_review', async ({ app, owner, pending }, command) => {
    const { previewMcpTtrpgEffect } = await import('../../ttrpg-open')
    const { review, result } = await previewMcpTtrpgEffect(owner, command.args)
    if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
      throw new McpActionError('conflict', new ProjectCopyText('/source_e58fd08ea807ecf294b74e2b', 'The reviewed tabletop effect changed.'))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
  workspaceAction(['storyforge_ttrpg_open_effect_propose', 'storyforge_ttrpg_open_effect_decide'],
    async ({ app, owner, pending, row }, command) => {
    const { mcpTtrpgEffectProof, saveMcpTtrpgEffect } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey } = command.args
    const role = command.name === 'storyforge_ttrpg_open_effect_propose' ? command.args.role : 'player'
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgEffect: mcpTtrpgEffectProof(command.args) } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await saveMcpTtrpgEffect(owner, app.auth, command.args, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_settle', async ({ app, owner, pending, row }, command) => {
    const { settleMcpTtrpgOpenAction } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey, operationKey, frozenPlanHash, baseSequence } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgSettlement: { operationKey, frozenPlanHash, baseSequence } } })
    if (!saved) throw mcpUnavailable()
    const result = await settleMcpTtrpgOpenAction(owner, app.auth, command.args, pending.ttrpgOpen)
    return { state: result.advanced ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_host_narrate', async ({ app, owner, pending, row }, command) => {
    const { narrateMcpTtrpgOpenAction } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey, operationKey, frozenPlanHash, baseSequence } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role: 'host', viewerKey }, nativeTtrpgSettlement: { operationKey, frozenPlanHash, baseSequence } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await narrateMcpTtrpgOpenAction(owner, app.auth, command.args, pending.ttrpgOpen) }
  }),
  workspaceAction(['storyforge_ttrpg_open_kp_generate', 'storyforge_ttrpg_open_kp_adopt'],
    async ({ app, owner, pending, row }, command) => {
    const { generateMcpTtrpgKp, adoptMcpTtrpgKp } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey } = command.args
    const bind = async (nativeTtrpgKp: import('../../ttrpg-open').McpTtrpgKpOperation) => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgKp } })
      if (!saved) throw mcpUnavailable()
    }
    return command.name === 'storyforge_ttrpg_open_kp_generate'
      ? generateMcpTtrpgKp(owner, app.auth, command.args, pending.ttrpgOpen, pending.model, bind)
      : adoptMcpTtrpgKp(owner, app.auth, command.args, pending.ttrpgOpen, bind)
  }),
  workspaceAction('storyforge_ttrpg_open_kp_response_read', async ({ app, owner, pending }, command) => {
    const { readMcpTtrpgKpOriginal } = await import('../../ttrpg-open')
    const { report, review, text } = await readMcpTtrpgKpOriginal(owner, command.args)
    if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
      throw new McpActionError('conflict', new ProjectCopyText('/source_69059c0e288b927db32cc101', 'The selected tabletop response changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([text], { type: 'text/plain' })
    return { state: 'completed', result: { ...report,
      attachment: await app.attachments.add(blob, `storyforge-tabletop-kp-${report.runId}.txt`, app.auth.signal, report.rawResponseHash) } }
  }),
  workspaceAction('storyforge_ttrpg_open_hosting_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpTtrpgHosting } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey, epochKey, baseSequence, change } = command.args
    const nativeTtrpgHosting = { kind: change.kind, epochKey, baseSequence,
      ...(change.kind !== 'delegate' && { delegationSequence: change.delegationSequence }) }
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgHosting } })
    if (!saved) throw mcpUnavailable()
    return changeMcpTtrpgHosting(owner, app.auth, command.args, pending.ttrpgOpen, pending.ttrpgHostingModels, row.id)
  }),
  workspaceAction('storyforge_ttrpg_open_continuation_options', async ({ app, owner, pending }, command) => {
    const { readMcpTtrpgContinuationOptions } = await import('../../ttrpg-open')
    const { result, review } = await readMcpTtrpgContinuationOptions(owner, command.args)
    if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
      throw new McpActionError('conflict', new ProjectCopyText('/source_486e3beea2f110d784c15d02', 'The native tabletop continuation options changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_continuation_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpTtrpgContinuation } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey } = command.args
    const result = await startMcpTtrpgContinuation(owner, app.auth, command.args, pending.ttrpgOpen, async nativeTtrpgContinuation => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgContinuation } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_stage_options', async ({ app, owner, pending }, command) => {
    const { readMcpTtrpgStageOptions } = await import('../../ttrpg-open')
    const { result, review } = await readMcpTtrpgStageOptions(owner, command.args)
    if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
      throw new McpActionError('conflict', new ProjectCopyText('/source_c0b4c34f123b818de060b96b', 'The native tabletop stage changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_stage_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpTtrpgStage } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey } = command.args
    const result = await changeMcpTtrpgStage(owner, app.auth, command.args, pending.ttrpgOpen, async nativeTtrpgStage => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgStage } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_intent_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpTtrpgIntent } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey } = command.args
    return generateMcpTtrpgIntent(owner, app.auth, command.args, pending.ttrpgOpen, pending.model, row.id, async nativeTtrpgIntentOrigin => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentOrigin } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_ttrpg_open_intent_review', async ({ app, owner, pending }, command) => {
    const { readMcpTtrpgIntentReview } = await import('../../ttrpg-open')
    const { result, review } = await readMcpTtrpgIntentReview(owner, command.args)
    if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
      throw new McpActionError('conflict', new ProjectCopyText('/source_4f271a4d7a0108af2513b548', 'The original tabletop action routing changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_intent_adopt', async ({ app, owner, pending, row }, command) => {
    const { adoptMcpTtrpgIntent } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey } = command.args
    return adoptMcpTtrpgIntent(owner, app.auth, command.args, pending.ttrpgOpen, async nativeTtrpgIntentAdoption => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentAdoption } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_ttrpg_open_intent_reject', async ({ app, owner, pending, row }, command) => {
    const { rejectMcpTtrpgIntent } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey } = command.args
    return rejectMcpTtrpgIntent(owner, app.auth, command.args, pending.ttrpgOpen, async nativeTtrpgIntentRejection => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentRejection } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_ttrpg_open_model_cancel', async ({ app, owner, pending, row }, command) => {
    const { cancelMcpTtrpgModelRequest } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey } = command.args
    return cancelMcpTtrpgModelRequest(owner, app.auth, command.args, pending.ttrpgOpen, async nativeTtrpgModelCancellation => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgModelCancellation } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_ttrpg_open_intent_clarify', async ({ app, owner, pending, row }, command) => {
    const { clarifyMcpTtrpgIntent } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { viewerKey } = command.args
    const result = await clarifyMcpTtrpgIntent(owner, app.auth, command.args, pending.ttrpgOpen, async nativeTtrpgIntentClarification => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentClarification } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_ttrpg_open_finish_turn', async ({ app, owner, pending, row }, command) => {
    const { finishMcpTtrpgTurn } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey, epochKey } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgEpochKey: epochKey } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await finishMcpTtrpgTurn(owner, app.auth, command.args, row.id, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_safety_change', async ({ app, owner, pending, row }, command) => {
    const { changeMcpTtrpgSafety } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await changeMcpTtrpgSafety(owner, app.auth, command.args, row.id, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_seat_claim', async ({ app, owner, pending, row }, command) => {
    const { claimMcpTtrpgSeat } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await claimMcpTtrpgSeat(owner, app.auth, command.args, row.id, pending.ttrpgOpen) }
  }),
  workspaceAction('storyforge_ttrpg_open_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpTtrpgTable } = await import('../../ttrpg-open')
    if (!pending.ttrpgOpen) throw mcpUnavailable()
    const { role, viewerKey, baseSequence } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgStartBaseSequence: baseSequence } })
    if (!saved) throw mcpUnavailable()
    return startMcpTtrpgTable(owner, app.auth, command.args, row.id, pending.ttrpgOpen)
  }),
  workspaceAction(['storyforge_ttrpg_open_checkpoint_save', 'storyforge_ttrpg_open_fork'],
    async ({ app, owner, pending, row }, command) => {
    const { saveMcpTtrpgCheckpoint, forkMcpTtrpgSave } = await import('../../ttrpg-saves')
    if (!pending.ttrpgSave) throw mcpUnavailable()
    const result = command.name === 'storyforge_ttrpg_open_checkpoint_save'
      ? await saveMcpTtrpgCheckpoint(owner, app.auth, command.args, row.id, pending.ttrpgSave)
      : await forkMcpTtrpgSave(owner, app.auth, command.args, row.id, pending.ttrpgSave)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_ttrpg_production_diagnostics_read', async ({ app, owner }, command) => {
    const { exportMcpTtrpgDiagnostics } = await import('../../ttrpg-diagnostics')
    const { file, summary } = await exportMcpTtrpgDiagnostics(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([file.content], { type: file.type }), file.filename, app.auth.signal)
    return { state: 'completed', result: { ...summary, part: command.args.part, attachment } }
  }),
  workspaceAction([
    'storyforge_ttrpg_production_original_retain',
    'storyforge_ttrpg_production_original_book',
    'storyforge_ttrpg_production_original_read',
  ], async ({ app, owner, pending, row }, command) => {
    if (!pending.ttrpgProductionOriginal) throw mcpUnavailable()
    const original = await import('../../ttrpg-production-original')
    if (command.name === 'storyforge_ttrpg_production_original_retain') return original.retainMcpTtrpgOriginal(owner, app.auth, command.args, row.id)
    if (command.name === 'storyforge_ttrpg_production_original_book')
      return original.bookMcpTtrpgOriginal(owner, app.auth, command.args, row.id, pending.ttrpgProductionOriginal)
    const content = await original.readMcpTtrpgOriginal(owner, command.args)
    if (canonicalStringify(content.review) !== canonicalStringify(pending.ttrpgProductionOriginal))
      throw new McpActionError('conflict', new ProjectCopyText('/source_69059c0e288b927db32cc101', 'The selected tabletop response changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const draft = command.args.view === 'author-draft'
    const blob = new Blob([content.text], { type: draft ? 'application/json' : 'text/plain;charset=utf-8' })
    const attachment = await app.attachments.add(blob, 'storyforge-tabletop-original-' + content.summary.originalRunId + (draft ? '.json' : '.txt'),
      app.auth.signal, draft ? undefined : content.summary.rawResponseHash)
    return { state: 'completed', result: { ...content.summary, view: command.args.view, attachment } }
  }),
  workspaceAction([
    'storyforge_ttrpg_campaign_proposals_generate',
    'storyforge_ttrpg_campaign_proposals_read',
    'storyforge_ttrpg_campaign_proposals_change',
  ], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../ttrpg-campaign-proposals')
    const approved = pending.ttrpgCampaignProposal
    if (!approved) throw mcpUnavailable()
    const productionId = command.args.productionId
    if (command.name === 'storyforge_ttrpg_campaign_proposals_generate') {
      return native.executeMcpTtrpgCampaignProposalStart(owner, app.auth, command.args, row.id, approved, pending.model,
        async (nativeRunId, nativeTtrpgCampaignProposal) => {
          const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
            patch: { nativeProductionId: productionId, nativeRunId, nativeTtrpgCampaignProposal } })
          if (!saved) throw mcpUnavailable()
        })
    }
    if (command.name === 'storyforge_ttrpg_campaign_proposals_change') {
      return native.executeMcpTtrpgCampaignProposalChange(owner, app.auth, command.args, row.id, approved, async nativeTtrpgCampaignDesignHash => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeProductionId: productionId, nativeTtrpgCampaignDesignHash } })
        if (!saved) throw mcpUnavailable()
      })
    }
    const evidence = await native.prepareMcpTtrpgCampaignProposalRead(owner, app.auth, command.args)
    if (canonicalStringify(evidence.review) !== canonicalStringify(approved))
      throw new McpActionError('conflict', new ProjectCopyText('/source_f1fe7fad3a34ada84b8e5891', 'The selected scripted campaign evidence changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([evidence.content], { type: evidence.mime }), evidence.filename,
      app.auth.signal, command.args.artifact.kind === 'original' ? command.args.artifact.responseHash : undefined)
    return { state: 'completed', result: { productionId, artifact: command.args.artifact, attachment } }
  }),
  workspaceAction('storyforge_ttrpg_production_original_query', async ({ app, owner, pending }, command) => {
    if (!pending.ttrpgProductionOriginal) throw mcpUnavailable()
    const { queryMcpTtrpgOriginal } = await import('../../ttrpg-production-original')
    const original = await queryMcpTtrpgOriginal(owner, app.auth, command.args, pending.ttrpgProductionOriginal)
    if (original.status === 'unbound') return { state: 'completed', result: original }
    const { text, ...summary } = original
    const attachment = text ? await app.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
      `storyforge-tabletop-local-${command.args.runId}.txt`, app.auth.signal) : null
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction(['storyforge_ttrpg_production_revision_source', 'storyforge_ttrpg_production_revision_apply'],
    async ({ app, owner, pending, row }, command) => {
    if (!pending.ttrpgProductionRevision) throw mcpUnavailable()
    const revision = await import('../../ttrpg-production-revision')
    if (command.name === 'storyforge_ttrpg_production_revision_apply') return revision.applyMcpTtrpgRevision(owner, app.auth, command.args, row.id)
    const source = await revision.readMcpTtrpgRevisionSource(owner, command.args)
    if (canonicalStringify({ kind: 'source', ...source.summary }) !== canonicalStringify(pending.ttrpgProductionRevision))
      throw new McpActionError('conflict', new ProjectCopyText('/source_e0ae1d5b4d5afcc1acde90bf', 'The selected tabletop source changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([source.authorDraftJson], { type: 'application/json' }),
      `storyforge-${source.summary.artifactKey}-${source.summary.version}.json`, app.auth.signal)
    return { state: 'completed', result: { ...source.summary, attachment } }
  }),
]
