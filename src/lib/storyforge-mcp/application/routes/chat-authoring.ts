import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const chatAuthoringQueries: readonly QueryRoute[] = [
  query('storyforge_chat_authoring_get', async ({ owner }) => {
    const { readMcpChatAuthoring } = await import('../../chat-authoring')
    return { state: 'available', result: (await readMcpChatAuthoring(owner!)).summary }
  }),
  query('storyforge_chat_authoring_source_run_get', async ({ owner }, command) => {
    const { getMcpChatSourceRun } = await import('../../chat-source-authoring')
    return await getMcpChatSourceRun(owner!, command.args.task, command.args.runId)
  }),
  query('storyforge_chat_authoring_consult_get', async ({ owner }, command) => {
    const { getMcpChatConsultation } = await import('../../chat-consultation')
    return await getMcpChatConsultation(owner!, command.args.runId)
  }),
  query('storyforge_chat_author_build_get', async ({ owner }, command) => {
    const { getMcpChatAuthorBuild } = await import('../../chat-author-build')
    return { state: 'available', result: await getMcpChatAuthorBuild(owner!, command.args.productionId) }
  }),
]

export const chatAuthoringActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_chat_authoring_save', async ({ app, owner, row }, command) => {
    const { saveMcpChatAuthoring } = await import('../../chat-authoring')
    return { state: 'committed', result: await saveMcpChatAuthoring(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_authoring_world_select', async ({ app, owner, pending, row }, command) => {
    const { selectMcpChatWorld } = await import('../../chat-authoring')
    const approvedPurpose = pending.chatAuthoring?.source?.purposeHash
    if (!approvedPurpose) throw mcpUnavailable()
    return { state: 'committed', result: await selectMcpChatWorld(owner, app.auth, command.args, row.id, approvedPurpose) }
  }),
  workspaceAction('storyforge_chat_authoring_source_review_confirm', async ({ app, owner, row }, command) => {
    const { confirmMcpChatSourceReview } = await import('../../chat-authoring')
    return { state: 'committed', result: await confirmMcpChatSourceReview(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_chat_authoring_card_import', async ({ app, owner, row, file }, command) => {
    const { importMcpChatCard } = await import('../../chat-authoring')
    if (file?.kind !== 'chat-card') throw mcpUnavailable()
    return { state: 'committed', result: await importMcpChatCard(owner, app.auth, command.args, file, row.id) }
  }),
  workspaceAction('storyforge_chat_experience_import', async ({ app, owner, row, file }) => {
    const { importMcpChatExperience } = await import('../../chat-experience')
    if (file?.kind !== 'chat-experience' || file.digest !== row.nativeSourceSha256) throw mcpUnavailable()
    return { state: 'committed', result: await importMcpChatExperience(owner, app.auth, file, row.id) }
  }),
  workspaceAction('storyforge_chat_experience_export', async ({ app, owner }, command) => {
    const { exportMcpChatExperience } = await import('../../chat-experience')
    const { filename, blob, ...result } = await exportMcpChatExperience(owner, app.auth, command.args)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal)
    return { state: 'completed', result: { ...result, attachment } }
  }),
  workspaceAction([
    'storyforge_chat_authoring_read',
    'storyforge_chat_authoring_world_choices',
    'storyforge_chat_authoring_source_options',
    'storyforge_chat_authoring_source_review_read',
  ], async ({ app, owner, pending }, command) => {
    const native = await import('../../chat-authoring')
    const disclosure = pending.chatAuthoring?.disclosure
    const result = command.name === 'storyforge_chat_authoring_read'
      ? { data: await native.discloseMcpChatAuthoring(owner, command.args), suffix: 'settings' }
      : disclosure ? { data: (await native.readMcpChatAuthoringDisclosure(owner, command.args, disclosure.kind, disclosure.hash)).data, suffix: disclosure.kind }
        : undefined
    if (!result) throw mcpUnavailable()
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(result.data)], { type: 'application/json' }),
      `storyforge-chat-authoring-${result.suffix}.json`, app.auth.signal)
    return { state: 'completed', result: { expectedRevision: command.args.expectedRevision, attachment } }
  }),
  workspaceAction([
    'storyforge_chat_authoring_consult_generate',
    'storyforge_chat_authoring_consult_adopt',
    'storyforge_chat_authoring_consult_end',
    'storyforge_chat_authoring_consult_recover',
  ], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../chat-consultation')
    const bindRun = async (nativeRunId: number) => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    }
    if (command.name === 'storyforge_chat_authoring_consult_generate') {
      const approvedContext = pending.chatConsultation?.contextHash
      if (!approvedContext) throw mcpUnavailable()
      return native.generateMcpChatConsultation(owner, app.auth, command.args, approvedContext, pending.model, bindRun)
    }
    if (command.name === 'storyforge_chat_authoring_consult_recover') return native.recoverMcpChatConsultation(owner, app.auth, command.args)
    await bindRun(command.args.runId)
    if (command.name === 'storyforge_chat_authoring_consult_end') return native.endMcpChatConsultation(owner, app.auth, command.args, row.id)
    return { state: 'committed', result: await native.adoptMcpChatConsultation(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction([
    'storyforge_chat_authoring_source_run_start',
    'storyforge_chat_authoring_source_run_read',
    'storyforge_chat_authoring_source_run_control',
    'storyforge_chat_authoring_source_edit',
    'storyforge_chat_authoring_source_state_read',
  ], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../chat-source-authoring')
    if (command.name === 'storyforge_chat_authoring_source_run_start') {
      const contextHash = pending.chatSourceContextHash
      if (!contextHash) throw mcpUnavailable()
      return native.startMcpChatSourceRun(owner, app.auth, command.args, contextHash, pending.model, async nativeRunId => {
        await assertWorkspaceCommitAuthority(app.auth)
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_chat_authoring_source_run_control') return native.controlMcpChatSourceRun(owner, app.auth, command.args, row.id)
    if (command.name === 'storyforge_chat_authoring_source_edit') return { state: 'committed', result: await native.editMcpChatSource(owner, app.auth, command.args, row.id) }
    if (command.name === 'storyforge_chat_authoring_source_state_read') {
      const read = await native.readMcpChatSourceState(owner, command.args)
      await readAuthorizedWorkspace(app.auth)
      const attachment = await app.attachments.add(new Blob([read.value], { type: 'application/json' }),
        `storyforge-chat-${read.kind}.json`, app.auth.signal, read.hash)
      return { state: 'completed', result: { kind: read.kind, revision: read.revision, attachment } }
    }
    const read = await native.readMcpChatSourceOutput(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([read.value], { type: read.mime }), read.filename, app.auth.signal,
      command.args.output === 'candidate' ? undefined : command.args.expectedHash)
    return { state: 'completed', result: { ...read.summary, output: command.args.output, attachment } }
  }),
  workspaceAction('storyforge_chat_author_consultation_evidence_read', async ({ app, owner, pending }, command) => {
    const { readMcpChatConsultationEvidence } = await import('../../chat-consultation')
    const { data, evidenceHash } = await readMcpChatConsultationEvidence(owner, command.args)
    if (pending.chatConsultation?.frozen?.evidenceHash !== evidenceHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_c13189cdf964b916295d11ac', 'The saved chat evidence changed during disclosure approval.'))
    }
    const { rows, title: _title, ...summary } = data
    const attachment = await app.attachments.add(new Blob([JSON.stringify(data)], { type: 'application/json' }),
      'chat-consultations-' + data.productionId + '-' + data.briefRevision + '.json', app.auth.signal, undefined,
      async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { ...summary, available: rows.length, evidenceHash, attachment } }
  }),
  workspaceAction([
    'storyforge_chat_authoring_consult_candidate_read',
    'storyforge_chat_authoring_consult_response_read',
    'storyforge_chat_authoring_consult_legacy_read',
  ], async ({ app, owner }, command) => {
    const native = await import('../../chat-consultation')
    if (command.name === 'storyforge_chat_authoring_consult_response_read') {
      const { original } = await native.readMcpChatConsultationResponse(owner, command.args)
      await readAuthorizedWorkspace(app.auth)
      const { runId, responseHash } = command.args
      const attachment = await app.attachments.add(new Blob([original], { type: 'text/plain' }),
        `storyforge-chat-consultation-${runId}.txt`, app.auth.signal, responseHash)
      return { state: 'completed', result: { runId, responseHash, attachment } }
    }
    const { data, summary, filename } = command.name === 'storyforge_chat_authoring_consult_candidate_read'
      ? { data: (await native.readMcpChatConsultationCandidate(owner, command.args)).candidate,
        summary: { runId: command.args.runId, candidateHash: command.args.candidateHash }, filename: `storyforge-chat-consultation-${command.args.runId}.json` }
      : await native.readMcpChatConsultationLegacy(owner, command.args).then(history => ({
        data: history.turns, summary: { nextBeforeTurnId: history.nextBeforeTurnId }, filename: 'storyforge-chat-older-consultations.json',
      }))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(data)], { type: 'application/json' }), filename, app.auth.signal)
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction(['storyforge_chat_author_situation_confirm', 'storyforge_chat_author_media_confirm'],
    async ({ app, owner, row, visualInspectionConfirmed }, command) => {
    if (command.name === 'storyforge_chat_author_media_confirm' && !visualInspectionConfirmed) throw mcpUnavailable()
    const { confirmMcpChatBuildDecision } = await import('../../chat-author-build')
    const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeProductionId: command.args.productionId } })
    if (!saved) throw mcpUnavailable()
    return { state: 'committed', result: await confirmMcpChatBuildDecision(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction(['storyforge_chat_author_build_asset_read', 'storyforge_chat_author_media_review_asset'],
    async ({ app, owner }, command) => {
    const native = await import('../../chat-author-build')
    const { original, asset, filename } = command.name === 'storyforge_chat_author_build_asset_read'
      ? await native.readMcpChatAuthorBuildAsset(owner, command.args) : await native.readMcpChatMediaGateAsset(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(original, filename, app.auth.signal, asset.blobContentHash)
    return { state: 'completed', result: { buildId: command.args.buildId, asset, attachment } }
  }),
  workspaceAction([
    'storyforge_chat_author_build_read',
    'storyforge_chat_author_situation_read',
    'storyforge_chat_author_media_review',
  ], async ({ app, owner }, command) => {
    const native = await import('../../chat-author-build')
    const { data } = command.name === 'storyforge_chat_author_build_read' ? await native.readMcpChatAuthorBuild(owner, command.args)
      : command.name === 'storyforge_chat_author_situation_read' ? await native.readMcpChatOpeningGate(owner, command.args)
        : await native.readMcpChatMediaGate(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(data)], { type: 'application/json' }),
      `storyforge-chat-build-${command.args.buildId}-${command.name.slice('storyforge_chat_author_'.length)}.json`, app.auth.signal)
    return { state: 'completed', result: { buildId: command.args.buildId, attachment } }
  }),
]
