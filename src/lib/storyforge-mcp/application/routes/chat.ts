import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const chatQueries: readonly QueryRoute[] = [
  query('storyforge_chat_player_view', async ({ owner }, command) => {
    const { readMcpChatPlayer } = await import('../../chat-player')
    return { state: 'available', result: await readMcpChatPlayer(owner!, command.args.sessionId) }
  }),
  query('storyforge_chat_player_upgrade_preview', async ({ owner }, command) => {
    const { getMcpChatUpgrade } = await import('../../chat-upgrade')
    return { state: 'available', result: await getMcpChatUpgrade(owner!, command.args) }
  }),
  query('storyforge_chat_player_draft_get', async ({ owner }, command) => {
    const { getMcpChatDraft } = await import('../../chat-draft')
    return { state: 'available', result: await getMcpChatDraft(owner!, command.args.sessionId) }
  }),
  query('storyforge_chat_player_checkpoint_list', async ({ owner }, command) => {
    const { listMcpChatCheckpoints } = await import('../../chat-player')
    return { state: 'available', result: await listMcpChatCheckpoints(owner!, command.args) }
  }),
  query('storyforge_chat_player_reply_get', async ({ owner }, command) => {
    const { getMcpChatReply } = await import('../../chat-reply')
    return await getMcpChatReply(owner!, command.args.sessionId, command.args.runId)
  }),
  query('storyforge_chat_player_run_progress', async ({ owner }, command) => {
    const { getMcpChatProgress } = await import('../../chat-narrative')
    return { state: 'available', result: await getMcpChatProgress(owner!, command.args) }
  }),
  query('storyforge_chat_player_narrative_context_list', async ({ owner }, command) => {
    const { listMcpChatContexts } = await import('../../chat-narrative')
    return { state: 'available', result: await listMcpChatContexts(owner!, command.args) }
  }),
  query('storyforge_chat_player_edit_run_get', async ({ owner }, command) => {
    const { getChatEditRun } = await import('../../chat-edit-run')
    return await getChatEditRun(owner!, command.args.sessionId, command.args.runId)
  }),
  query('storyforge_chat_player_narrative_get', async ({ owner }, command) => {
    const { getMcpChatNarrative } = await import('../../chat-narrative')
    return await getMcpChatNarrative(owner!, command.args.sessionId, command.args.runId)
  }),
  query('storyforge_chat_player_records_list', async ({ owner }, command) => {
    const { listMcpChatRecords } = await import('../../chat-records')
    return { state: 'available', result: await listMcpChatRecords(owner!, command.args) }
  }),
  query('storyforge_chat_player_memory_run_get', async ({ owner }, command) => {
    const { getMcpChatMemoryRun } = await import('../../chat-memory-model')
    return await getMcpChatMemoryRun(owner!, command.args.sessionId, command.args.runId)
  }),
  query('storyforge_chat_player_scene_get', async ({ owner }, command) => {
    const { getMcpChatScene } = await import('../../chat-scenes')
    return { state: 'available', result: await getMcpChatScene(owner!, command.args) }
  }),
  query('storyforge_chat_player_save_delete_preview', async ({ owner }, command) => {
    const { getMcpChatSaveRemoval } = await import('../../chat-saves')
    return { state: 'available', result: (await getMcpChatSaveRemoval(owner!, command.args.sessionId)).summary }
  }),
  query('storyforge_chat_player_media_list', async ({ owner }, command) => {
    const { listMcpChatMedia } = await import('../../chat-media')
    return { state: 'available', result: await listMcpChatMedia(owner!, command.args) }
  }),
  query('storyforge_chat_player_media_preview', async ({ owner }, command) => {
    const { previewMcpChatVisuals } = await import('../../chat-visuals')
    return { state: 'available', result: await previewMcpChatVisuals(owner!, command.args) }
  }),
  query('storyforge_chat_player_voice_get', async ({ owner }, command) => {
    const { getMcpChatVoice } = await import('../../chat-voice')
    return { state: 'available', result: await getMcpChatVoice(owner!, command.args.sessionId) }
  }),
  query('storyforge_chat_player_voice_session_get', async ({ app, owner }, command) => {
    const { getMcpChatVoiceSession } = await import('../../chat-live-voice')
    return { state: 'available', result: await getMcpChatVoiceSession(app.auth, owner!, command.args) }
  }),
]

export const chatActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_chat_player_upgrade_copy', async ({ app, owner, row }, command) => {
    const { copyMcpChatUpgrade } = await import('../../chat-upgrade')
    const { sessionId, targetReleaseId, targetReleaseHash, planHash } = command.args
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
      patch: { nativeChatReleaseUpgrade: { sessionId, targetReleaseId, targetReleaseHash, planHash } } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await copyMcpChatUpgrade(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_open', async ({ app }, command) => {
    const { flushPendingEditsV1 } = await import('../../../authoring/pending-edit-coordinator')
    const { prepareMcpChatPlayerPath } = await import('../../chat-player')
    await flushPendingEditsV1()
    const opened = await prepareMcpChatPlayerPath(await readAuthorizedWorkspace(app.auth), command.args)
    await app.navigateToNativeView(opened.path)
    return { state: 'completed', result: opened }
  }),
  workspaceAction('storyforge_chat_player_message_plan', async ({ app, owner, pending }, command) => {
    const { inspectChatMessage, editChanged } = await import('../../chat-message')
    const { view, plan, hash } = await inspectChatMessage(owner, command.args)
    if (hash !== pending.chatPlayer?.historyEdit?.hash || view.title !== pending.target) throw editChanged()
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(plan)], { type: 'application/json' })
    return { state: 'completed', result: { sessionId: view.sessionId, planHash: hash,
      attachment: await app.attachments.add(blob, 'storyforge-chat-message-plan.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_message_change', async ({ app, owner, pending, row }, command) => {
    const { changeChatMessage } = await import('../../chat-message')
    return { state: 'committed', result: await changeChatMessage(owner, app.auth, command.args, row.id, pending.chatPlayer?.historyEdit?.hash) }
  }),
  workspaceAction('storyforge_chat_player_edit_apply', async ({ app, owner, pending, row }, command) => {
    const { applyChatEdit } = await import('../../chat-edit-run')
    return applyChatEdit(owner, app.auth, command.args, row.id, pending.chatPlayer?.historyEdit?.hash, pending.model, pending.chatReviewer, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_chat_player_edit_run_read', async ({ app, owner, pending }, command) => {
    const { previewChatEditRun } = await import('../../chat-edit-run')
    const { review } = await previewChatEditRun(owner, command.args)
    if (review.text !== pending.chatPlayer?.text || !review.text) throw mcpUnavailable()
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([review.text], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: command.args.runId, candidateHash: command.args.candidateHash,
      attachment: await app.attachments.add(blob, 'storyforge-chat-edit.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_edit_run_decide', async ({ app, owner, pending }, command) => {
    const { decideChatEditRun } = await import('../../chat-edit-run')
    return decideChatEditRun(owner, app.auth, command.args, pending.model)
  }),
  workspaceAction('storyforge_chat_player_history', async ({ app, owner }, command) => {
    const { view, messages, nextBeforeSequence } = await (await import('../../chat-player')).readMcpChatHistory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(messages)], { type: 'application/json' })
    return { state: 'completed', result: { ...view, nextBeforeSequence, count: messages.length,
      attachment: await app.attachments.add(blob, `storyforge-chat-history-${view.sessionId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_send', async ({ app, owner, row }, command) => {
    const { applyMcpChatSend } = await import('../../chat-player')
    return { state: 'committed', result: await applyMcpChatSend(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_draft_read', async ({ app, owner }, command) => {
    const { prepareMcpChatDraftRead } = await import('../../chat-draft')
    const { projection } = await prepareMcpChatDraftRead(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
    return { state: 'completed', result: { sessionId: projection.sessionId, revision: projection.revision,
      attachment: await app.attachments.add(blob, `storyforge-chat-draft-${projection.sessionId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_draft_save', async ({ app, owner, row }, command) => {
    const { saveMcpChatDraft } = await import('../../chat-draft')
    return { state: 'committed', result: await saveMcpChatDraft(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_draft_send', async ({ app, owner, row }, command) => {
    const { sendMcpChatDraft } = await import('../../chat-draft')
    return { state: 'committed', result: await sendMcpChatDraft(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_checkpoint_save', async ({ app, owner, row }, command) => {
    const { saveMcpChatCheckpoint } = await import('../../chat-player')
    return { state: 'committed', result: await saveMcpChatCheckpoint(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_fork', async ({ app, owner, row }, command) => {
    const { forkMcpChatSave } = await import('../../chat-player')
    return { state: 'committed', result: await forkMcpChatSave(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_reply_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpChatReply } = await import('../../chat-reply')
    return generateMcpChatReply(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_chat_player_reply_read', async ({ app, owner }, command) => {
    const { candidate } = await (await import('../../chat-reply')).readMcpChatReplyCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([candidate.text], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: candidate.runId, candidateHash: candidate.candidateHash,
      participantKey: candidate.participantKey, audienceKeys: candidate.audienceKeys, replyToSequence: candidate.replyToSequence,
      attachment: await app.attachments.add(blob, `storyforge-chat-reply-${candidate.runId}.txt`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_reply_decide', async ({ app, owner, row }, command) => {
    const { applyMcpChatReplyDecision } = await import('../../chat-reply')
    return applyMcpChatReplyDecision(owner, app.auth, command.args, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeRunId, nativeChatReplyDecision: command.args.decision } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_chat_player_narrative_compare', async ({ app, owner, pending, row }, command) => {
    const { generateMcpChatNarrativeCompare } = await import('../../chat-narrative')
    return generateMcpChatNarrativeCompare(owner, app.auth, command.args, row.id, pending.model, pending.chatReviewer, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_chat_player_narrative_context_read', async ({ app, owner, pending }, command) => {
    const { readMcpChatContext } = await import('../../chat-narrative')
    const { title, blob, hash } = await readMcpChatContext(owner, command.args, app.auth.signal)
    if (pending.target !== title || pending.chatPlayer?.context?.hash !== hash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_32226c77cacd6011a104f08f', 'The historical player view changed during confirmation.'))
    }
    const { sessionId, runId } = command.args
    const attachment = await app.attachments.add(blob, 'chat-context-' + sessionId + '-' + runId + '.json',
      app.auth.signal, hash, async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { sessionId, runId, attachment } }
  }),
  workspaceAction('storyforge_chat_player_narrative_read', async ({ app, owner }, command) => {
    const { readMcpChatNarrativeOptions } = await import('../../chat-narrative')
    const { candidate, projection } = await readMcpChatNarrativeOptions(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(projection.options)], { type: 'application/json' })
    return { state: 'completed', result: { runId: candidate.runId, candidateHash: candidate.candidateHash,
      attachment: await app.attachments.add(blob, `storyforge-chat-options-${candidate.runId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_narrative_select', async ({ app, owner }, command) => {
    const { chooseMcpChatNarrativeOption } = await import('../../chat-narrative')
    return chooseMcpChatNarrativeOption(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_chat_player_narrative_resume_review', async ({ app, owner, pending }, command) => {
    const { resumeMcpChatNarrativeReview } = await import('../../chat-narrative')
    return resumeMcpChatNarrativeReview(owner, app.auth, command.args, pending.model)
  }),
  workspaceAction('storyforge_chat_player_narrative_cancel', async ({ app, owner }, command) => {
    const { cancelMcpChatNarrative } = await import('../../chat-narrative')
    return cancelMcpChatNarrative(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_chat_player_records_read', async ({ app, owner }, command) => {
    const { readMcpChatRecord } = await import('../../chat-records')
    const { projection, view } = await readMcpChatRecord(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const kind = command.args.record.kind
    const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
    return { state: 'completed', result: { kind, sessionId: view.sessionId, baseSequence: view.baseSequence,
      attachment: await app.attachments.add(blob, `storyforge-chat-${kind}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_memory_change', async ({ app, owner, row }, command) => {
    const { changeMcpChatMemory } = await import('../../chat-records')
    return { state: 'committed', result: await changeMcpChatMemory(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_memory_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpChatMemory } = await import('../../chat-memory-model')
    return generateMcpChatMemory(owner, app.auth, command.args, pending.model, pending.chatReviewer, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_chat_player_memory_candidate_read', async ({ app, owner }, command) => {
    const { prepareMcpChatMemoryCandidate } = await import('../../chat-memory-model')
    const { projection } = await prepareMcpChatMemoryCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
    return { state: 'completed', result: { runId: command.args.runId, candidateHash: command.args.candidateHash,
      attachment: await app.attachments.add(blob, `storyforge-chat-memory-${command.args.runId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_chat_player_memory_candidate_record', async ({ app, owner }, command) => {
    const { recordMcpChatMemoryCandidate } = await import('../../chat-memory-model')
    return recordMcpChatMemoryCandidate(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_chat_player_memory_review_resume', async ({ app, owner, pending }, command) => {
    const { resumeMcpChatMemoryReview } = await import('../../chat-memory-model')
    return resumeMcpChatMemoryReview(owner, app.auth, command.args, pending.model)
  }),
  workspaceAction('storyforge_chat_player_memory_run_cancel', async ({ app, owner }, command) => {
    const { cancelMcpChatMemoryRun } = await import('../../chat-memory-model')
    return cancelMcpChatMemoryRun(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_chat_player_scene_change', async ({ app, owner, row }, command) => {
    const { changeMcpChatScene } = await import('../../chat-scenes')
    return { state: 'committed', result: await changeMcpChatScene(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_save_delete', async ({ app, owner, row }, command) => {
    const { removeMcpChatSave } = await import('../../chat-saves')
    return { state: 'committed', result: await removeMcpChatSave(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_player_media_read', async ({ app, owner }, command) => {
    const { readMcpChatMedia } = await import('../../chat-media')
    const { blob, filename, ...result } = await readMcpChatMedia(owner, app.auth, command.args)
    return { state: 'completed', result: { ...result,
      attachment: await app.attachments.add(blob, filename, app.auth.signal, result.assetHash) } }
  }),
  workspaceAction('storyforge_chat_player_media_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpChatVisuals } = await import('../../chat-visuals')
    const visuals = pending.chatPlayer?.visuals
    if (!visuals) throw mcpUnavailable()
    return generateMcpChatVisuals(owner, app.auth, command.args,
      { model: pending.chatVisualModel, expectedCount: (visuals.slots?.length ?? 0) + (visuals.recoverable ?? 0) }, async nativeChatVisualOperation => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeChatVisualOperation } })
        if (!saved) throw mcpUnavailable()
      })
  }),
  workspaceAction('storyforge_chat_player_media_auto', async ({ app, owner }, command) => {
    const { changeMcpChatVisualAuto } = await import('../../chat-visuals')
    return { state: 'committed', result: await changeMcpChatVisualAuto(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_chat_player_voice_change', async ({ app }, command) => {
    const { changeMcpChatVoice } = await import('../../chat-voice')
    return { state: 'committed', result: await changeMcpChatVoice(app.auth, command.args) }
  }),
]
