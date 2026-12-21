import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, action, workspaceAction } from '../routing'

export const openWorldQueries: readonly QueryRoute[] = [
  query('storyforge_open_world_player_view', async ({ owner }, command) => {
    const { readMcpOpenWorldPlayer } = await import('../../open-world-player')
    return { state: 'available', result: await readMcpOpenWorldPlayer(owner!, command.args) }
  }),
  query('storyforge_open_world_player_media_list', async ({ owner }, command) => {
    const { listMcpOpenWorldPlayerMedia } = await import('../../open-world-player-media')
    return { state: 'available', result: await listMcpOpenWorldPlayerMedia(owner!, command.args.sessionId) }
  }),
  query('storyforge_open_world_player_experience', async ({ owner }, command) => {
    const { readMcpOpenWorldExperience } = await import('../../open-world-experience-feedback')
    return { state: 'available', result: await readMcpOpenWorldExperience(owner!, command.args) }
  }),
  query('storyforge_open_world_player_tutorial_get', async ({ app }, command) => {
    const { readMcpOpenWorldTutorial } = await import('../../open-world-tutorial')
    return { state: 'available', result: await readMcpOpenWorldTutorial(app.auth, command.args) }
  }),
  query('storyforge_open_world_player_pending', async ({ owner }, command) => {
    const { readMcpOpenWorldPending } = await import('../../open-world-player')
    return { state: 'available', result: await readMcpOpenWorldPending(owner!, command.args.sessionId) }
  }),
  query('storyforge_open_world_player_model_status', async ({ owner }, command) => {
    const { readMcpOpenWorldPlayerModelStatus } = await import('../../open-world-player-model')
    return { state: 'available', result: await readMcpOpenWorldPlayerModelStatus(owner!, command.args) }
  }),
  query('storyforge_open_world_player_preferences_get', async ({ owner }, command) => {
    const { readMcpOpenWorldPreferences } = await import('../../open-world-preferences')
    return { state: 'available', result: await readMcpOpenWorldPreferences(owner!, command.args.sessionId) }
  }),
  query('storyforge_open_world_player_director_get', async ({ owner }, command) => {
    const { readMcpOpenWorldDirectorPreference } = await import('../../open-world-director')
    return { state: 'available', result: await readMcpOpenWorldDirectorPreference(owner!, command.args.sessionId) }
  }),
  query('storyforge_open_world_player_saves', async ({ owner }, command) => {
    const { listMcpOpenWorldSaves } = await import('../../open-world-saves')
    return { state: 'available', result: await listMcpOpenWorldSaves(owner!, command.args.sessionId) }
  }),
  query('storyforge_open_world_player_head_inspect', async ({ owner }, command) => {
    const { inspectMcpOpenWorldRuntimeHead } = await import('../../open-world-saves')
    return { state: 'available', result: await inspectMcpOpenWorldRuntimeHead(owner!, command.args.sessionId) }
  }),
  query('storyforge_open_world_player_checkpoint_list', async ({ owner }, command) => {
    const { listMcpOpenWorldCheckpoints } = await import('../../open-world-saves')
    return { state: 'available', result: await listMcpOpenWorldCheckpoints(owner!, command.args) }
  }),
  query('storyforge_open_world_player_checkpoint_inspect', async ({ owner }, command) => {
    const { inspectMcpOpenWorldCheckpoint } = await import('../../open-world-saves')
    return { state: 'available', result: await inspectMcpOpenWorldCheckpoint(owner!, command.args.sessionId, command.args.checkpointId) }
  }),
  query('storyforge_open_world_player_save_delete_preview', async ({ owner }, command) => {
    const { getMcpOpenWorldSaveDeletion } = await import('../../open-world-saves')
    return { state: 'available', result: (await getMcpOpenWorldSaveDeletion(owner!, command.args.sessionId)).summary }
  }),
  query('storyforge_open_world_player_migration_preview', async ({ owner }, command) => {
    const { getMcpOpenWorldMigration } = await import('../../open-world-migration')
    return { state: 'available', result: (await getMcpOpenWorldMigration(owner!, command.args)).preview }
  }),
]

export const openWorldActions: readonly ActionRoute[] = [
  action('storyforge_open_world_player_experience_feedback_export', async ({ app, pending }, command) => {
    const { exportMcpOpenWorldExperienceFeedback } = await import('../../open-world-experience-feedback')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { blob, filename, feedbackHash, throughSequence } = await exportMcpOpenWorldExperienceFeedback(owner, command.args, pending.openWorldExperienceFeedbackDraft)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal)
    return { state: 'completed', result: { sessionId: command.args.sessionId, feedbackHash, throughSequence,
      summaryHash: command.args.summaryHash, attachment } }
  }),
  action('storyforge_open_world_player_tutorial_change', async ({ app }, command) => {
    const { changeMcpOpenWorldTutorial } = await import('../../open-world-tutorial')
    const result = await changeMcpOpenWorldTutorial(app.auth, command.args)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_open_world_player_archive_read', async ({ app, owner, pending }, command) => {
    const { readMcpOpenWorldNovelArchive } = await import('../../open-world-saves')
    const { blob, summary } = await readMcpOpenWorldNovelArchive(owner, command.args.sessionId, app.auth.signal)
    if (summary.hash !== pending.openWorldArchiveHash) throw new McpActionError('conflict', new ProjectCopyText('/source_5882c175837260bcfd96bfde', 'The historical save changed after review.'))
    const attachment = await app.attachments.add(blob, 'open-world-archive-' + summary.sessionId + '.json', app.auth.signal,
      summary.hash, async () => { await readAuthorizedWorkspace(app.auth) })
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction('storyforge_open_world_player_open', async ({ app }, command) => {
    const { flushPendingEditsV1 } = await import('../../../authoring/pending-edit-coordinator')
    const { prepareMcpOpenWorldPlayerOpen, readMcpOpenedOpenWorldPlayer } = await import('../../open-world-player')
    await flushPendingEditsV1()
    const reviewedOwner = await readAuthorizedWorkspace(app.auth)
    const approved = await prepareMcpOpenWorldPlayerOpen(reviewedOwner, command.args)
    await app.navigateToNativeView(approved.path)
    const result = await readMcpOpenedOpenWorldPlayer(reviewedOwner, approved,
      () => !app.auth.signal.aborted && app.isNativeViewOpen(approved.path))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
  workspaceAction(['storyforge_open_world_player_action', 'storyforge_open_world_player_model_apply'],
    async ({ app, owner, pending, row }, command) => {
    const director = command.args.consultDirector ? { model: pending.model, onRunCreated: async (nativeRunId: number) => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    } } : undefined
    if (command.name === 'storyforge_open_world_player_action') {
      const { executeMcpOpenWorldAction } = await import('../../open-world-player')
      return executeMcpOpenWorldAction(owner, app.auth, command.args, row.id, director)
    }
    const { applyMcpOpenWorldPlayerIntent } = await import('../../open-world-player-model')
    return applyMcpOpenWorldPlayerIntent(owner, app.auth, command.args, row.id, director)
  }),
  workspaceAction('storyforge_open_world_player_preferences_change', async ({ app, owner }, command) => {
    const { saveMcpOpenWorldPreferences } = await import('../../open-world-preferences')
    return saveMcpOpenWorldPreferences(owner, app.auth, command.args)
  }),
  workspaceAction('storyforge_open_world_player_director_change', async ({ app, owner }, command) => {
    const { saveMcpOpenWorldDirectorPreference } = await import('../../open-world-director')
    const result = await saveMcpOpenWorldDirectorPreference(owner, app.auth, command.args)
    return { state: result.changed ? 'committed' : 'completed', result }
  }),
  workspaceAction('storyforge_open_world_player_resume', async ({ app, owner }, command) => {
    const { resumeMcpOpenWorldCommand } = await import('../../open-world-player')
    return { state: 'committed', result: await resumeMcpOpenWorldCommand(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_open_world_player_model_start', async ({ app, owner, pending, row }, command) => {
    const { startMcpOpenWorldPlayerModel } = await import('../../open-world-player-model')
    return startMcpOpenWorldPlayerModel(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
  }),
  workspaceAction('storyforge_open_world_player_model_read', async ({ app, owner }, command) => {
    const { discloseMcpOpenWorldPlayerModel } = await import('../../open-world-player-model')
    const { digest, blob, filename } = await discloseMcpOpenWorldPlayerModel(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal)
    return { state: 'completed', result: { runId: command.args.runId, digest, attachment } }
  }),
  workspaceAction('storyforge_open_world_player_media_read', async ({ app, owner }, command) => {
    const { readMcpOpenWorldPlayerMedia } = await import('../../open-world-player-media')
    const { runtime, asset, blob, filename } = await readMcpOpenWorldPlayerMedia(owner, app.auth, command.args)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, asset.assetHash)
    return { state: 'completed', result: { ...runtime, slotKey: command.args.slotKey, asset, attachment } }
  }),
  workspaceAction('storyforge_open_world_player_head_repair', async ({ app, owner, row }, command) => {
    const { repairMcpOpenWorldRuntimeHead } = await import('../../open-world-saves')
    return { state: 'committed', result: await repairMcpOpenWorldRuntimeHead(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_player_checkpoint_save', async ({ app, owner, row }, command) => {
    const { saveMcpOpenWorldCheckpoint } = await import('../../open-world-saves')
    return { state: 'committed', result: await saveMcpOpenWorldCheckpoint(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_player_fork', async ({ app, owner, row }, command) => {
    const { forkMcpOpenWorldSave } = await import('../../open-world-saves')
    return { state: 'committed', result: await forkMcpOpenWorldSave(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_player_migrate', async ({ app, owner, row }, command) => {
    const { migrateMcpOpenWorldSave } = await import('../../open-world-migration')
    return { state: 'committed', result: await migrateMcpOpenWorldSave(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_player_checkpoint_repair', async ({ app, owner, row }, command) => {
    const { repairMcpOpenWorldCheckpoint } = await import('../../open-world-saves')
    return { state: 'committed', result: await repairMcpOpenWorldCheckpoint(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_player_checkpoint_delete', async ({ app, owner, row }, command) => {
    const { deleteMcpOpenWorldCheckpoint } = await import('../../open-world-saves')
    return { state: 'committed', result: await deleteMcpOpenWorldCheckpoint(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_open_world_player_save_delete', async ({ app, owner, row }, command) => {
    const { deleteMcpOpenWorldSave } = await import('../../open-world-saves')
    return { state: 'committed', result: await deleteMcpOpenWorldSave(owner, app.auth, command.args, row.id) }
  }),
]
