import { ProjectCopyError, ProjectCopyText } from '../../../../i18n/project-copy-value'
import type { McpVoiceTranscript } from '../../longform-voice'
import { hashCanonicalValue } from '../../../agent/run/hash'
import type { McpOnlineRoomOperation } from '../../online-room'
import type { McpFeedbackReceipt } from '../../feedback'
import type { beginNativeClipboardTextWrite } from '../../../clipboard'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace,
} from '../../authorization'
import { hashMcpFile } from '../../attachments'
import type { updateMcpReceipt, McpResult, McpReceipt } from '../../receipts'
import { readMcpMapNode } from '../../world-map'
import type { McpSession } from '../session'
import { defineRoute, type Route } from '../routing'
import type { PendingRequest } from '../requests'
import { liveEditorCommandNames, type RequestedCommand } from '../commands'

export const clipboardNames = [
  'storyforge_geography_image_prompt_copy',
  'storyforge_work_text_comparison_copy',
  'storyforge_motion_prompt_pack_shot_copy',
  'storyforge_work_character_revision_plan_copy',
  'storyforge_work_markdown_source_copy',
] as const

export interface LiveContext {
  app: Pick<McpSession, 'auth' | 'window' | 'attachments' | 'atlasPaintSession' |
    'longformVoiceCapture' | 'navigateToNativeView' | 'recordLiveVoice'>
  id: string
  started: McpReceipt
  pending: PendingRequest
  update: (patch: Parameters<typeof updateMcpReceipt>[0]['patch']) => ReturnType<typeof updateMcpReceipt>
  nativeClipboard?: ReturnType<typeof beginNativeClipboardTextWrite>
  communityRightsConfirmed: boolean
  feedbackFollowupConfirmed: boolean
  voiceSignal?: AbortSignal
  effects: { clipboardWritten: boolean; localViewChanged: boolean; voiceStarted: boolean }
}

// These commands own their receipt transitions and native window interactions.
// Do not place them behind the normal saved-workspace execution barrier.
const liveAction = defineRoute<LiveContext, RequestedCommand, void>()
export const liveActions: readonly Route<LiveContext, RequestedCommand, void>[] = [
  liveAction('storyforge_project_folder_reauthorize', async ({ app, pending, update }) => {
    const { current: handle, permission } = pending.folderBinding ?? {}
    if (!handle || !permission) throw mcpUnavailable()
    const { requestMcpFolderPermission } = await import('../../folder-snapshot')
    const result = await requestMcpFolderPermission(await readAuthorizedWorkspace(app.auth), app.auth, { ...permission, handle })
    if (!await update({ state: result.granted ? 'completed' : 'not_available', result,
      message: result.granted ? undefined : 'The browser did not grant the requested directory access.' })) {
      throw new ProjectCopyError('/source_5ff96c37fe0d65370501f21e', 'The directory permission result could not be recorded.')
    }
  }),
  liveAction(clipboardNames, async ({ app, pending, update, nativeClipboard, effects }, clipboardCommand) => {
    if (!nativeClipboard) throw mcpUnavailable()
    const owner = await readAuthorizedWorkspace(app.auth)
    let file: Blob
    let source: Record<string, unknown>
    let checkSource: (() => void | Promise<void>) | undefined
    if (clipboardCommand.name === 'storyforge_geography_image_prompt_copy') {
      const { readMcpMapImagePrompt } = await import('../../geography-preview')
      const approved = await readMcpMapImagePrompt(owner, clipboardCommand.args.worldGroupId ?? null, clipboardCommand.args.expectedRevision)
      file = approved.file
      source = { sourceRevision: approved.review.revision }
    } else if (clipboardCommand.name === 'storyforge_work_text_comparison_copy') {
      const { prepareMcpTextComparisonCopy, readMcpTextComparisonCopy } = await import('../../text-comparison')
      const { args } = clipboardCommand
      file = prepareMcpTextComparisonCopy(owner, args).file
      source = { sourceRevision: args.expectedRevision, comparisonId: args.comparisonId, side: args.side }
      checkSource = () => { readMcpTextComparisonCopy(owner, args) }
    } else if (clipboardCommand.name === 'storyforge_work_markdown_source_copy') {
      const { readMcpMarkdownSource } = await import('../../markdown-source')
      const { args } = clipboardCommand
      file = new Blob([readMcpMarkdownSource(owner, args).value], { type: 'text/plain' })
      source = { sourceId: args.sourceId, sourceRevision: args.expectedRevision }
      checkSource = () => { readMcpMarkdownSource(owner, args) }
    } else if (clipboardCommand.name === 'storyforge_work_character_revision_plan_copy') {
      const { prepareMcpCharacterRevisionPlanCopy } = await import('../../character-revision-run')
      const { args } = clipboardCommand
      const readReviewedPlan = async () => {
        const current = await prepareMcpCharacterRevisionPlanCopy(owner, args)
        if (current.review.originalText !== pending.characterDriven?.originalText) {
          throw new McpActionError('conflict', new ProjectCopyText('/source_1406c2d7fcc631dd5cf2d7ac', 'The character-revision plan changed during author review.'))
        }
        return current
      }
      const approved = await readReviewedPlan()
      file = approved.file
      source = approved.source
      checkSource = async () => {
        await readReviewedPlan()
        await assertWorkspaceCommitAuthority(app.auth)
      }
    } else {
      const { prepareMcpMotionPackShotCopy } = await import('../../motion')
      const approved = await prepareMcpMotionPackShotCopy(owner, clipboardCommand.args)
      if (await hashCanonicalValue(approved.review) !== pending.motionNativeReviewHash) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_6615f5b10ca1280def69fc42', 'The Seedance pack or shot changed during author review.'))
      }
      const { providerProfile, ...identity } = approved.review
      file = approved.file
      source = { ...identity, provider: 'seedance', providerProfileId: providerProfile.id }
      checkSource = () => approved.assertCurrent(app.auth)
    }
    const sha256 = await hashMcpFile(file, app.auth.signal)
    await assertWorkspaceCommitAuthority(app.auth)
    await checkSource?.()
    nativeClipboard.supply(new Blob([file], { type: 'text/plain' }))
    await nativeClipboard.written.catch(() => {
      throw new ProjectCopyError('/source_f093270b622264c5e4de4714', 'StoryForge could not write to the clipboard in this window.')
    })
    effects.clipboardWritten = true
    const result = { ...source, sha256, bytes: file.size, copied: true }
    if (!await update({ state: 'completed', result })) throw new ProjectCopyError('/source_9e18870fb31b56fea910a524', 'Clipboard result could not be recorded.')
  }),
  liveAction('storyforge_work_markdown_source_view', async ({ app, update, effects }, command) => {
    const { applyMcpMarkdownSourceView, readMcpMarkdownSource } = await import('../../markdown-source')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { status, original } = await applyMcpMarkdownSourceView(owner, app.auth, command.args)
    effects.localViewChanged = status.revision !== command.args.expectedRevision
    const attachment = original && await app.attachments.add(original, 'storyforge-markdown-source.md', app.auth.signal, undefined, async () => {
      await assertWorkspaceCommitAuthority(app.auth)
      readMcpMarkdownSource(owner, { ...command.args, expectedRevision: status.revision })
    })
    if (!await update({ state: 'completed', result: { ...status, ...(attachment && { attachment }) } })) {
      throw new ProjectCopyError('/source_ab558c47d2caab5d23514966', 'The native Markdown view result could not be recorded.')
    }
  }),
  liveAction('storyforge_work_markdown_source_edit_open', async ({ app, update, effects }, command) => {
    const { openMcpMarkdownEditor } = await import('../../markdown-source')
    const outcome = await app.window.withLiveAuthorState(async () =>
      openMcpMarkdownEditor(await readAuthorizedWorkspace(app.auth), app.auth, command.args))
    effects.localViewChanged = true
    if (!await update(outcome)) throw new ProjectCopyError('/source_5e7f593e04c603146274456c', 'The native Markdown editor result could not be recorded.')
  }),
  liveAction(liveEditorCommandNames, async ({ app, id, pending, update }, command) => {
    if (!pending.liveEditor) throw mcpUnavailable()
    const approved = pending.liveEditor
    const operations = await import('../../live-chapter-editor')
    if (command.name === 'storyforge_work_editor_mode_change') {
      const outcome = await app.window.withLiveAuthorState(async () => operations.applyMcpLiveChapterMode(app.auth,
        await readAuthorizedWorkspace(app.auth), command.args, approved))
      await update({ state: outcome.state, result: outcome.result, message: outcome.message })
    } else if (command.name === 'storyforge_work_editor_position_change') {
      const outcome = await app.window.withLiveAuthorState(async () => operations.applyMcpLiveChapterPosition(app.auth,
        await readAuthorizedWorkspace(app.auth), command.args, approved))
      if (!await update(outcome)) throw new ProjectCopyError('/source_3a37b9d1c98e8ca7e3df5543', 'Native chapter position receipt could not be recorded.')
    } else if (command.name === 'storyforge_work_editor_context_read') {
      const { packet, chapterId, operation } = await operations.readMcpLiveChapterContext(app.auth,
        await readAuthorizedWorkspace(app.auth), command.args, approved)
      const file = new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' })
      const attachment = await app.attachments.add(file, `storyforge-chapter-${chapterId}-context-${operation}.json`, app.auth.signal)
      try {
        if (!await update({ state: 'completed', result: { chapterId, operation, packetHash: packet.packetHash,
          contentHash: packet.contentHash, sourceCount: packet.sourceRefs.length, attachment } })) {
          throw new ProjectCopyError('/source_934046f88d5c6110ae9ead22', 'Native chapter context receipt could not be recorded.')
        }
      } catch (error) {
        app.attachments.release(attachment.id)
        throw error
      }
    } else if (command.name !== 'storyforge_work_editor_read_selection') {
      const outcome = await app.window.withLiveAuthorState(async () => operations.applyMcpLiveChapterEdit(app.auth,
        await readAuthorizedWorkspace(app.auth), command.args, approved, async nativeEditorHistory => {
          if (!await update({ nativeEditorHistory })) throw new ProjectCopyError('/source_7329e0886c7cd6562249979a', 'Native editor save receipt write failed.')
        }))
      await update({ state: outcome.state, result: outcome.result, message: outcome.message })
    } else {
      const owner = await readAuthorizedWorkspace(app.auth)
      const { text, savedSelection, ...selection } = await operations.readMcpLiveChapterSelection(app.auth, owner, command.args)
      const attachment = await app.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
        `storyforge-chapter-${selection.chapterId}-selection.txt`, app.auth.signal)
      await update({ state: 'completed', nativeEditorSelection: savedSelection, result: { ...selection, attachment,
        ...(savedSelection && { savedTarget: { kind: 'approved-editor-selection', operationId: id } }) } })
    }
  }),
  liveAction('storyforge_work_chapter_organization_focus_change', async ({ app, update, effects }, command) => {
    const { applyMcpChapterOrganizationFocus } = await import('../../chapter-organization')
    const result = await applyMcpChapterOrganizationFocus(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    effects.localViewChanged = true
    if (!await update(result)) throw new ProjectCopyError('/source_4ebde4c8a68c763f25e3667f', 'Native chapter focus receipt could not be recorded.')
  }),
  liveAction('storyforge_work_layout_change', async ({ app, update }, command) => {
    const { applyMcpWorkPanelLayout } = await import('../../work-panel-layout')
    const result = applyMcpWorkPanelLayout(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    await update({ state: 'completed', result })
  }),
  liveAction('storyforge_world_map_view_change', async ({ app, update }, command) => {
    const { applyMcpMapViewChange } = await import('../../world-map-view')
    const outcome = await app.window.withLiveAuthorState(async () =>
      applyMcpMapViewChange(app.auth, await readAuthorizedWorkspace(app.auth), command.args))
    if (!await update(outcome)) throw new ProjectCopyError('/source_57f55fcdc07266f5d771a657', 'Native map view receipt could not be recorded.')
  }),
  liveAction('storyforge_longform_voice_change', async ({ app, id, update, effects, voiceSignal }, command) => {
    const operations = await import('../../longform-voice')
    const owner = await readAuthorizedWorkspace(app.auth)
    const prepared = await operations.prepareMcpLongformVoice(app.auth, owner, command.args)
    const { kind } = command.args.action
    if (kind !== 'listen' && kind !== 'speak') {
      const result = operations.controlMcpLongformVoice(app.auth, prepared, kind)
      await update({ state: 'completed', result })
      return
    }
    if (voiceSignal?.aborted) {
      await update({ state: 'cancelled' })
      return
    }
    const active = operations.startMcpLongformVoice(app.auth, prepared, kind)
    effects.voiceStarted = true
    const capture: { transcript?: McpVoiceTranscript } | undefined = kind === 'listen' ? {} : undefined
    if (capture) app.longformVoiceCapture = capture
    await app.recordLiveVoice(id, active, update, async text => {
      const transcript = await operations.makeMcpVoiceTranscript(id, active.session, text, app.auth.signal)
      if (capture && app.longformVoiceCapture === capture) capture.transcript = transcript
      return { recognized: true, characters: transcript.characters, transcriptHash: transcript.sha256 }
    }, prepared.speech?.ref)
  }),
  liveAction('storyforge_longform_voice_transcript_read', async ({ app, update }, command) => {
    const { readMcpVoiceTranscript } = await import('../../longform-voice')
    const owner = await readAuthorizedWorkspace(app.auth)
    const transcript = await readMcpVoiceTranscript(app.auth, owner, command.args, app.longformVoiceCapture?.transcript)
    const attachment = await app.attachments.add(transcript.blob, transcript.filename, app.auth.signal, transcript.sha256)
    await update({ state: 'completed', result: { attachment, operationId: transcript.operationId, conversationId: transcript.conversationId } })
  }),
  liveAction('storyforge_chat_player_voice_session_control', async ({ app, id, update, effects, voiceSignal }, command) => {
    const operations = await import('../../chat-live-voice')
    const prepared = await operations.prepareMcpChatVoiceSession(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    const { kind } = command.args.action
    if (kind !== 'listen' && kind !== 'speak') {
      await update(await operations.controlMcpChatVoiceSession(app.auth, prepared, kind, id))
      return
    }
    if (voiceSignal?.aborted) {
      await update({ state: 'cancelled' })
      return
    }
    const active = operations.startMcpChatVoiceSession(app.auth, prepared, kind)
    effects.voiceStarted = true
    await app.recordLiveVoice(id, active, update, async text => {
      const transcript = operations.readMcpChatVoiceOutcome(prepared, text)
      return transcript && { awaitingConfirmation: true, ...transcript }
    }, prepared.speech?.ref)
  }),
  liveAction('storyforge_chat_player_voice_transcript_read', async ({ app, update }, command) => {
    const { readMcpChatVoiceTranscript } = await import('../../chat-live-voice')
    const transcript = await readMcpChatVoiceTranscript(app.auth, await readAuthorizedWorkspace(app.auth), command.args)
    const attachment = await app.attachments.add(transcript.blob, transcript.filename, app.auth.signal, transcript.sha256)
    await update({ state: 'completed', result: { sessionId: command.args.sessionId, attachment } })
  }),
  liveAction([
    'storyforge_ttrpg_online_room_connect',
    'storyforge_ttrpg_online_room_command',
    'storyforge_ttrpg_online_room_connection',
    'storyforge_ttrpg_online_room_manage',
  ], async ({ app, id, pending, update }, command) => {
    const operations = await import('../../online-room')
    const record = async (nativeOnlineRoom: McpOnlineRoomOperation) => {
      assertMcpAuthorization(app.auth)
      if (!await update({ nativeOnlineRoom })) throw mcpUnavailable()
    }
    let outcome: McpResult
    if (command.name === 'storyforge_ttrpg_online_room_connect' && pending.onlineSetup) {
      outcome = await operations.connectMcpOnlineRoom(app.auth, command.args, pending.onlineSetup, record)
    } else if (command.name === 'storyforge_ttrpg_online_room_command' && pending.onlineCommand) {
      outcome = await operations.sendMcpOnlineCommand(app.auth, command.args, pending.onlineCommand, 'mcp.' + id.slice(3), record)
    } else if (command.name === 'storyforge_ttrpg_online_room_connection' && pending.onlineConnection) {
      outcome = await operations.changeMcpOnlineConnection(app.auth, command.args, pending.onlineConnection)
    } else if (command.name === 'storyforge_ttrpg_online_room_manage' && pending.onlineManagement) {
      outcome = await operations.manageMcpOnlineRoom(app.auth, command.args, pending.onlineManagement, 'mcp.' + id.slice(3), record)
    } else throw mcpUnavailable()
    await update({ state: outcome.state, result: outcome.result, message: outcome.message })
  }),
  liveAction([
    'storyforge_community_creator_submit',
    'storyforge_community_creator_withdraw',
  ], async ({ app, pending, update }, command) => {
    if (!pending.communityCreator) throw mcpUnavailable()
    const { sendMcpCreatorChange } = await import('../../community-creator')
    const result = await sendMcpCreatorChange(app.auth, command.args, pending.communityCreator, async nativeCreatorChange => {
      assertMcpAuthorization(app.auth)
      if (!await update({ nativeCreatorChange })) throw mcpUnavailable()
    })
    await update({ state: 'committed', result })
  }),
  liveAction('storyforge_community_lfg_change', async ({ app, pending, started, update }, command) => {
    if (!pending.communityLfgChange) throw mcpUnavailable()
    const { sendMcpLfgChange } = await import('../../community-recruitment')
    const result = await sendMcpLfgChange(app.auth, command.args, pending.communityLfgChange, started, async nativeLfgChange => {
      assertMcpAuthorization(app.auth)
      if (!await update({ nativeLfgChange })) throw mcpUnavailable()
    })
    await update({ state: 'committed', result })
  }),
  liveAction('storyforge_community_lfg_prepare_room', async ({ app, pending, update }, command) => {
    if (!pending.communityLfgRoom) throw mcpUnavailable()
    const { prepareMcpLfgRoomEntry } = await import('../../community-recruitment')
    await app.window.withSavedAuthorState(async () => { assertMcpAuthorization(app.auth) })
    if (!await update({ nativeLfgRoom: { applicationId: command.args.applicationId, releaseHash: command.args.releaseHash } })) throw mcpUnavailable()
    const entry = await prepareMcpLfgRoomEntry(app.auth, command.args, pending.communityLfgRoom)
    await app.navigateToNativeView(entry.opened.path, { state: entry.state })
    await update({ state: 'completed', result: entry.opened })
  }),
  liveAction([
    'storyforge_device_feedback_submit',
    'storyforge_device_feedback_action',
  ], async ({ app, id, pending, update, feedbackFollowupConfirmed }, command) => {
    const record = async (nativeFeedback: McpFeedbackReceipt) => {
      assertMcpAuthorization(app.auth)
      if (!await update({ nativeFeedback })) throw mcpUnavailable()
    }
    if (command.name === 'storyforge_device_feedback_submit') {
      if (!pending.feedbackReport) throw mcpUnavailable()
      const { sendMcpFeedbackReport } = await import('../../feedback')
      const result = await sendMcpFeedbackReport(app.auth, command.args, pending.feedbackReport,
        { images: pending.feedbackImages ?? [], followupConfirmed: feedbackFollowupConfirmed }, id, record)
      await update({ state: 'committed', result })
    } else {
      if (!pending.feedbackAction) throw mcpUnavailable()
      const { applyMcpFeedbackAction } = await import('../../feedback')
      const { state, result, message } = await applyMcpFeedbackAction(app.auth, pending.feedbackAction, record)
      await update({ state, result, message })
    }
  }),
  liveAction('storyforge_community_work_submit', async ({ app, pending, update, communityRightsConfirmed }, command) => {
    const prepared = pending.communitySubmission
    if (!prepared || prepared.receipt.kind !== 'submission') throw mcpUnavailable()
    const source = prepared.receipt
    const { sendMcpCommunitySubmission } = await import('../../community-works')
    // Flush the actual author workspace before re-reading the approved bytes. Upload does not block the editor.
    await app.window.withSavedAuthorState(async () => { await assertWorkspaceCommitAuthority(app.auth) })
    const result = await sendMcpCommunitySubmission(app.auth, command.args, prepared, communityRightsConfirmed, async uploadSessionId => {
      if (!await update({ nativeCommunityReceipt: { ...source, uploadSessionId } })) throw mcpUnavailable()
    })
    await update({ state: 'committed', result })
  }),
  liveAction('storyforge_device_community_works_action', async ({ app, pending, update }, command) => {
    if (!pending.communityAction) throw mcpUnavailable()
    const { executeMcpCommunityAction } = await import('../../community-works')
    const result = await executeMcpCommunityAction(app.auth, command.args, pending.communityAction)
    await update({ state: 'committed', result })
  }),
  liveAction('storyforge_world_map_paint_reject', async ({ app, update }, command) => {
    await app.window.withSavedAuthorState(async () => {
      const session = await app.atlasPaintSession()
      const owner = await readAuthorizedWorkspace(app.auth)
      await session.reject(owner, command.args, async result => {
        await readMcpMapNode(owner, result.worldNodeId)
        await assertWorkspaceCommitAuthority(app.auth)
        if (!await update({ state: 'cancelled', result })) throw new ProjectCopyError('/source_a4b0d2081c15ea113d269dfe', 'The atlas rejection receipt could not be saved.')
      })
    })
  }),
]
