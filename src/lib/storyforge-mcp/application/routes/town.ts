import { mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const townQueries: readonly QueryRoute[] = [
  query('storyforge_town_authoring_get', async ({ owner }) => {
    const { readMcpTownDraft } = await import('../../town-authoring')
    return { state: 'available', result: (await readMcpTownDraft(owner!)).summary }
  }),
  query('storyforge_town_authoring_consult_get', async ({ owner }, command) => {
    const { getMcpTownConsult } = await import('../../town-consultation')
    return await getMcpTownConsult(owner!, command.args.runId)
  }),
  query('storyforge_town_author_build_get', async ({ owner }, command) => {
    const { getMcpTownAuthorBuild } = await import('../../town-author-build')
    return { state: 'available', result: await getMcpTownAuthorBuild(owner!, command.args.productionId) }
  }),
  query('storyforge_town_player_view', async ({ owner }, command) => {
    const { readMcpTownView } = await import('../../town-player')
    return { state: 'available', result: await readMcpTownView(owner!, command.args.sessionId) }
  }),
  query('storyforge_town_player_checkpoint_list', async ({ owner }, command) => {
    const { listMcpTownCheckpoints } = await import('../../town-player')
    return { state: 'available', result: await listMcpTownCheckpoints(owner!, command.args) }
  }),
  query('storyforge_town_player_save_delete_preview', async ({ owner }, command) => {
    const { getMcpTownSaveRemoval } = await import('../../town-save-data')
    return { state: 'available', result: (await getMcpTownSaveRemoval(owner!, command.args.sessionId)).summary }
  }),
  query('storyforge_town_player_media_list', async ({ owner }, command) => {
    const { listMcpTownMedia } = await import('../../town-save-data')
    return { state: 'available', result: await listMcpTownMedia(owner!, command.args.sessionId) }
  }),
  query('storyforge_town_player_reply_get', async ({ owner }, command) => {
    const { getMcpTownReply } = await import('../../town-conversation')
    return await getMcpTownReply(owner!, command.args.sessionId, command.args.runId)
  }),
  query('storyforge_town_player_director_get', async ({ owner }, command) => {
    const { getMcpTownDirector } = await import('../../town-director')
    return await getMcpTownDirector(owner!, command.args.sessionId, command.args.runId)
  }),
]

export const townActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_town_authoring_read', async ({ app, owner }, command) => {
    const { discloseMcpTownDraft } = await import('../../town-authoring')
    const data = await discloseMcpTownDraft(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(data)], { type: 'application/json' }),
      `storyforge-town-authoring-${data.draftId}.json`, app.auth.signal)
    return { state: 'completed', result: { draftId: data.draftId, expectedRevision: data.expectedRevision, attachment } }
  }),
  workspaceAction('storyforge_town_authoring_save', async ({ app, owner, row }, command) => {
    const { saveMcpTownDraft } = await import('../../town-authoring')
    return { state: 'committed', result: await saveMcpTownDraft(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_authoring_world_select', async ({ app, owner, pending, row }, command) => {
    const { selectMcpTownWorld } = await import('../../town-authoring')
    const purposeHash = pending.townAuthoring?.source?.purposeHash
    if (!purposeHash) throw mcpUnavailable()
    return { state: 'committed', result: await selectMcpTownWorld(owner, app.auth, command.args, row.id, purposeHash) }
  }),
  workspaceAction('storyforge_town_authoring_sources', async ({ app, owner }, command) => {
    const { readMcpTownSourceChoices } = await import('../../town-authoring')
    const { current, catalog } = await readMcpTownSourceChoices(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(catalog)], { type: 'application/json' }),
      `storyforge-town-world-sources-${current.worldReleaseId}.json`, app.auth.signal)
    return { state: 'completed', result: { worldReleaseId: current.worldReleaseId, worldReleaseHash: current.worldReleaseHash, attachment } }
  }),
  workspaceAction('storyforge_town_authoring_source_save', async ({ app, owner, row }, command) => {
    const { saveMcpTownSourceSelection } = await import('../../town-authoring')
    return { state: 'committed', result: await saveMcpTownSourceSelection(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_authoring_brief_preview', async ({ app, owner, pending }, command) => {
    const { previewMcpTownBrief } = await import('../../town-authoring')
    const approvedBriefHash = pending.productBrief?.previewHash
    if (!approvedBriefHash) throw mcpUnavailable()
    const { current, brief, briefHash } = await previewMcpTownBrief(owner, { ...command.args, briefHash: approvedBriefHash })
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(brief)], { type: 'application/json' }),
      `storyforge-town-brief-${current.summary.draftId}.json`, app.auth.signal)
    return { state: 'completed', result: { briefHash, sourceWorldHash: current.worldReleaseHash, attachment } }
  }),
  workspaceAction('storyforge_town_authoring_brief_prepare', async ({ app, owner, row }, command) => {
    const { prepareMcpTownBrief } = await import('../../town-authoring')
    return { state: 'committed', result: await prepareMcpTownBrief(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_authoring_consult_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpTownConsult } = await import('../../town-consultation')
    return generateMcpTownConsult(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_town_authoring_consult_candidate_read', async ({ app, owner }, command) => {
    const { readMcpTownConsultCandidate } = await import('../../town-consultation')
    const { candidate } = await readMcpTownConsultCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(candidate)], { type: 'application/json' }),
      `storyforge-town-consult-candidate-${command.args.runId}.json`, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, candidateHash: command.args.candidateHash, attachment } }
  }),
  workspaceAction('storyforge_town_authoring_consult_response_read', async ({ app, owner }, command) => {
    const { readMcpTownConsultResponse } = await import('../../town-consultation')
    const { original } = await readMcpTownConsultResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([original], { type: 'text/plain' }),
      `storyforge-town-consult-response-${command.args.runId}.txt`, app.auth.signal, command.args.responseHash)
    return { state: 'completed', result: { runId: command.args.runId, responseHash: command.args.responseHash, attachment } }
  }),
  workspaceAction('storyforge_town_authoring_consult_adopt', async ({ app, owner, row }, command) => {
    const { adoptMcpTownConsult } = await import('../../town-consultation')
    return { state: 'committed', result: await adoptMcpTownConsult(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_authoring_consult_end', async ({ app, owner }, command) => {
    const { endMcpTownConsult } = await import('../../town-consultation')
    return endMcpTownConsult(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_town_authoring_consult_history', async ({ app, owner }, command) => {
    const { readMcpTownConsultHistory } = await import('../../town-consultation')
    const { turns, nextBeforeTurnId } = await readMcpTownConsultHistory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(turns)], { type: 'application/json' }),
      'storyforge-town-authoring-history.json', app.auth.signal)
    return { state: 'completed', result: { nextBeforeTurnId, attachment } }
  }),
  workspaceAction('storyforge_town_authoring_consult_archive', async ({ app, owner, row }, command) => {
    const { archiveMcpTownConsult } = await import('../../town-consultation')
    return { state: 'committed', result: await archiveMcpTownConsult(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_author_build_read', async ({ app, owner }, command) => {
    const { readMcpTownBuildPanel } = await import('../../town-author-build')
    const { original } = await readMcpTownBuildPanel(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(original)], { type: 'application/json' }),
      `storyforge-town-build-${command.args.buildId}-${command.args.page}.json`, app.auth.signal)
    return { state: 'completed', result: { productionId: command.args.productionId, buildId: command.args.buildId, attachment } }
  }),
  workspaceAction('storyforge_town_author_build_asset', async ({ app, owner }, command) => {
    const { readMcpTownBuildAsset } = await import('../../town-author-build')
    const { original, filename } = await readMcpTownBuildAsset(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(original, filename, app.auth.signal, command.args.assetHash)
    return { state: 'completed', result: { buildId: command.args.buildId, assetKey: command.args.assetKey, assetHash: command.args.assetHash, attachment } }
  }),
  workspaceAction('storyforge_town_author_build_revise', async ({ app, owner, row }, command) => {
    const { reviseMcpTownBuild } = await import('../../town-author-build')
    return { state: 'committed', result: await reviseMcpTownBuild(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_player_action', async ({ app, owner, row }, command) => {
    const { applyMcpTownAction } = await import('../../town-player')
    return { state: 'committed', result: await applyMcpTownAction(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_player_history', async ({ app, owner }, command) => {
    const { summary, entry } = await (await import('../../town-player')).readMcpTownHistory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(entry)], { type: 'application/json' })
    return { state: 'completed', result: { sessionId: summary.sessionId, nextBeforeDay: entry.nextBeforeDay,
      attachment: await app.attachments.add(blob, `storyforge-town-records-${summary.sessionId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_town_player_checkpoint_save', async ({ app, owner, row }, command) => {
    const { saveMcpTownCheckpoint } = await import('../../town-player')
    return { state: 'committed', result: await saveMcpTownCheckpoint(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_player_fork', async ({ app, owner, row }, command) => {
    const { forkMcpTownSave } = await import('../../town-player')
    return { state: 'committed', result: await forkMcpTownSave(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_player_save_delete', async ({ app, owner, row }, command) => {
    const { removeMcpTownSave } = await import('../../town-save-data')
    return { state: 'committed', result: await removeMcpTownSave(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_player_media_read', async ({ app, owner }, command) => {
    const { blob, asset, filename } = await (await import('../../town-save-data')).readMcpTownMedia(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { sessionId: command.args.sessionId, assetKey: asset.assetKey, assetHash: asset.assetHash,
      attachment: await app.attachments.add(blob, filename, app.auth.signal, asset.assetHash) } }
  }),
  workspaceAction('storyforge_town_player_send', async ({ app, owner, row }, command) => {
    const { sendMcpTownMessage } = await import('../../town-conversation')
    return { state: 'committed', result: await sendMcpTownMessage(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_player_conversation_integrate', async ({ app, owner, row }, command) => {
    const { integrateMcpTownMessage } = await import('../../town-conversation')
    return { state: 'committed', result: await integrateMcpTownMessage(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_town_player_reply_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpTownReply } = await import('../../town-conversation')
    return generateMcpTownReply(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_town_player_reply_read', async ({ app, owner }, command) => {
    const { artifact } = await (await import('../../town-conversation')).readMcpTownReplyCandidate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: artifact }
  }),
  workspaceAction('storyforge_town_player_reply_decide', async ({ app, owner }, command) => {
    return (await import('../../town-conversation')).decideMcpTownReply(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_town_player_reply_end', async ({ app, owner }, command) => {
    return (await import('../../town-conversation')).endMcpTownReply(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_town_player_director_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpTownDirector } = await import('../../town-director')
    return generateMcpTownDirector(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction(['storyforge_town_player_director_candidate_read', 'storyforge_town_player_director_response_read'],
    async ({ app, owner }, command) => {
    const native = await import('../../town-director')
    const original = command.name === 'storyforge_town_player_director_response_read'
    const content = command.name === 'storyforge_town_player_director_response_read' ? (await native.readMcpTownDirectorResponse(owner, command.args)).original
      : JSON.stringify((await native.readMcpTownDirectorCandidate(owner, command.args)).candidate)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([content], { type: original ? 'text/plain;charset=utf-8' : 'application/json' })
    return { state: 'completed', result: { sessionId: command.args.sessionId, runId: command.args.runId,
      attachment: await app.attachments.add(blob, original ? 'storyforge-town-director-response.txt' : 'storyforge-town-director-candidate.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_town_player_director_decide', async ({ app, owner }, command) => {
    return (await import('../../town-director')).decideMcpTownDirector(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_town_player_director_end', async ({ app, owner }, command) => {
    return (await import('../../town-director')).endMcpTownDirector(owner, app.auth, command.args)
  }),
]
