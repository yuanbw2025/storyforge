import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { updateMcpReceipt } from '../../receipts'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const adventureQueries: readonly QueryRoute[] = [
  query('storyforge_adventure_author_review_list', async ({ owner }, command) => {
    const { listMcpAdventureAuthorReview } = await import('../../adventure-author-review')
    return { state: 'available', result: await listMcpAdventureAuthorReview(owner!, command.args) }
  }),
  query('storyforge_adventure_author_visual_review', async ({ owner }, command) => {
    const { readMcpAdventureVisualReview } = await import('../../adventure-visual-review')
    return { state: 'available', result: await readMcpAdventureVisualReview(owner!, command.args) }
  }),
  query('storyforge_adventure_player_view', async ({ owner }, command) => {
    const { getMcpAdventurePlayer } = await import('../../adventure-player')
    return { state: 'available', result: await getMcpAdventurePlayer(owner!, command.args.sessionId) }
  }),
  query('storyforge_adventure_player_map', async ({ owner }, command) => {
    const { getMcpAdventureMap } = await import('../../adventure-save-data')
    return { state: 'available', result: await getMcpAdventureMap(owner!, command.args.sessionId) }
  }),
  query('storyforge_adventure_player_media_list', async ({ owner }, command) => {
    const { listMcpAdventureMedia } = await import('../../adventure-save-data')
    return { state: 'available', result: await listMcpAdventureMedia(owner!, command.args.sessionId) }
  }),
  query('storyforge_adventure_player_checkpoint_list', async ({ owner }, command) => {
    const { listMcpAdventureCheckpoints } = await import('../../adventure-save-data')
    return { state: 'available', result: await listMcpAdventureCheckpoints(owner!, command.args) }
  }),
  query('storyforge_adventure_player_checkpoint_inspect', async ({ owner }, command) => {
    const { inspectMcpAdventureCheckpoint } = await import('../../adventure-save-data')
    return { state: 'available', result: (await inspectMcpAdventureCheckpoint(owner!, command.args)).summary }
  }),
  query('storyforge_adventure_player_save_delete_preview', async ({ owner }, command) => {
    const { getMcpAdventureSaveRemoval } = await import('../../adventure-save-data')
    return { state: 'available', result: (await getMcpAdventureSaveRemoval(owner!, command.args.sessionId)).summary }
  }),
  query('storyforge_adventure_player_model_list', async ({ owner }, command) => {
    const { listMcpAdventureModels } = await import('../../adventure-model')
    return { state: 'available', result: await listMcpAdventureModels(owner!, command.args) }
  }),
  query('storyforge_adventure_player_model_get', async ({ owner }, command) => {
    const { getMcpAdventureModel } = await import('../../adventure-model')
    return await getMcpAdventureModel(owner!, command.args)
  }),
  query('storyforge_adventure_package_list', async ({ owner }, command) => {
    const { listMcpAdventurePackages } = await import('../../adventure-package')
    return { state: 'available', result: await listMcpAdventurePackages(owner!, command.args) }
  }),
  query('storyforge_adventure_package_delete_preview', async ({ owner }, command) => {
    const { getMcpAdventurePackageRemoval } = await import('../../adventure-package')
    return { state: 'available', result: await getMcpAdventurePackageRemoval(owner!, command.args.releaseId) }
  }),
]

export const adventureActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_adventure_author_review_read', async ({ app, owner, pending }, command) => {
    const { readMcpAdventureAuthorReview } = await import('../../adventure-author-review')
    if (!pending.adventureAuthorReviewRevision) throw mcpUnavailable()
    const { blob, filename } = await readMcpAdventureAuthorReview(owner, command.args, pending.adventureAuthorReviewRevision)
    await readAuthorizedWorkspace(app.auth)
    const { buildId, artifactKey, version, contentHash, panel } = command.args
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, panel === 'media' ? contentHash : undefined)
    return { state: 'completed', result: { buildId, artifactKey, version, contentHash, attachment } }
  }),
  workspaceAction('storyforge_adventure_author_media_revise', async ({ app, owner, pending, row, file }, command) => {
    const { applyMcpAdventureMediaRevision } = await import('../../adventure-author-review')
    if (!pending.adventureAuthorReviewRevision) throw mcpUnavailable()
    const selected = file?.kind === 'adventure-media-replacement' ? file : undefined
    if (selected && selected.digest !== row.nativeSourceSha256) throw mcpUnavailable()
    const result = await applyMcpAdventureMediaRevision(owner, app.auth, command.args, row.id, pending.adventureAuthorReviewRevision, selected)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_adventure_author_content_revise', async ({ app, owner, pending, row, file }, command) => {
    const { applyMcpAdventureContentRevision } = await import('../../adventure-content-revision')
    const selected = file?.kind === 'adventure-content-revision' ? file : undefined
    const reviewed = selected?.reviewed ?? pending.adventureAuthorReviewRevision
    if (!reviewed || (selected && selected.digest !== row.nativeSourceSha256)) throw mcpUnavailable()
    const result = await applyMcpAdventureContentRevision(owner, app.auth, command.args, row.id, reviewed, selected)
    return { state: 'committed', result: { ...result, ...(selected ? { sourceSha256: selected.digest } : {}) } }
  }),
  workspaceAction('storyforge_adventure_author_visual_confirm',
    async ({ app, owner, pending, row, visualInspectionConfirmed }, command) => {
    const { recordMcpAdventureVisualConfirmation } = await import('../../adventure-visual-review')
    if (!pending.adventureVisual || !visualInspectionConfirmed) throw mcpUnavailable()
    const result = await recordMcpAdventureVisualConfirmation(owner, app.auth, command.args, row.id)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_adventure_package_export', async ({ app, owner, pending }, command) => {
    const { exportMcpAdventurePackage } = await import('../../adventure-package')
    const { blob, filename, ...release } = await exportMcpAdventurePackage(owner, app.auth, command.args, pending.adventurePackage?.candidateHash ?? undefined)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { ...release, attachment: await app.attachments.add(blob, filename, app.auth.signal) } }
  }),
  workspaceAction('storyforge_adventure_package_import', async ({ app, owner, row, file }) => {
    if (file?.kind !== 'adventure-package') throw mcpUnavailable()
    const { importMcpAdventurePackage } = await import('../../adventure-package')
    return { state: 'committed', result: await importMcpAdventurePackage(owner, app.auth, file, row.id) }
  }),
  workspaceAction('storyforge_adventure_package_delete', async ({ app, owner, row }, command) => {
    const { removeMcpAdventurePackage } = await import('../../adventure-package')
    return { state: 'committed', result: await removeMcpAdventurePackage(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction(['storyforge_adventure_player_open', 'storyforge_avg_player_open', 'storyforge_town_player_open'],
    async ({ app }, command) => {
    const { flushPendingEditsV1 } = await import('../../../authoring/pending-edit-coordinator')
    const { hasActiveBeforeUnloadWarning } = await import('../../../../hooks/useBeforeUnload')
    const { prepareMcpProductPlayerOpen, readMcpOpenedProductPlayer } = await import('../../product-player-open')
    await flushPendingEditsV1()
    const reviewedOwner = await readAuthorizedWorkspace(app.auth)
    const approved = await prepareMcpProductPlayerOpen(reviewedOwner, command.name, command.args)
    if (hasActiveBeforeUnloadWarning()) throw new McpActionError('conflict', new ProjectCopyText('/source_a676481fddcf7d9b79d5f56e', 'Save the pending edits in this StoryForge window before opening the player.'))
    await app.navigateToNativeView(approved.path)
    const result = await readMcpOpenedProductPlayer(reviewedOwner, approved,
      () => !app.auth.signal.aborted && app.isNativeViewOpen(approved.path))
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result }
  }),
  workspaceAction('storyforge_adventure_player_action', async ({ app, owner, row }, command) => {
    const { applyMcpAdventureAction } = await import('../../adventure-player')
    return { state: 'committed', result: await applyMcpAdventureAction(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_adventure_player_history', async ({ app, owner }, command) => {
    const { readMcpAdventureHistory } = await import('../../adventure-player')
    const { entries, throughSequence, nextBeforeCommandId } = await readMcpAdventureHistory(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(new Blob([JSON.stringify(entries)], { type: 'application/json' }),
      `storyforge-adventure-journal-${command.args.sessionId}.json`, app.auth.signal)
    return { state: 'completed', result: { throughSequence, nextBeforeCommandId, attachment } }
  }),
  workspaceAction([
    'storyforge_adventure_player_model_start',
    'storyforge_adventure_player_model_candidate_read',
    'storyforge_adventure_player_model_response_read',
    'storyforge_adventure_player_model_decide',
    'storyforge_adventure_player_model_cancel',
  ], async ({ app, owner, pending, row }, command) => {
    const native = await import('../../adventure-model')
    switch (command.name) {
      case 'storyforge_adventure_player_model_start': return native.startMcpAdventureModel(owner, app.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      case 'storyforge_adventure_player_model_decide': return native.decideMcpAdventureModel(owner, app.auth, command.args)
      case 'storyforge_adventure_player_model_cancel': return native.cancelMcpAdventureModel(owner, app.auth, command.args)
      case 'storyforge_adventure_player_model_candidate_read': {
        const { candidate } = await native.readMcpAdventureModelCandidate(owner, command.args)
        await readAuthorizedWorkspace(app.auth)
        return { state: 'completed', result: candidate }
      }
      case 'storyforge_adventure_player_model_response_read': {
        const { text } = await native.readMcpAdventureModelResponse(owner, command.args)
        await readAuthorizedWorkspace(app.auth)
        const attachment = await app.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
          `storyforge-adventure-model-${command.args.runId}.txt`, app.auth.signal)
        return { state: 'completed', result: { runId: command.args.runId, responseHash: command.args.responseHash, attachment } }
      }
    }
  }),
  workspaceAction([
    'storyforge_adventure_player_checkpoint_save',
    'storyforge_adventure_player_checkpoint_repair',
    'storyforge_adventure_player_fork',
    'storyforge_adventure_player_save_delete',
    'storyforge_adventure_player_media_read',
  ], async ({ app, owner, row }, command) => {
    const native = await import('../../adventure-save-data')
    switch (command.name) {
      case 'storyforge_adventure_player_checkpoint_save': return { state: 'committed', result: await native.saveMcpAdventureCheckpoint(owner, app.auth, command.args, row.id) }
      case 'storyforge_adventure_player_checkpoint_repair': return { state: 'committed', result: await native.repairMcpAdventureCheckpoint(owner, app.auth, command.args, row.id) }
      case 'storyforge_adventure_player_fork': return { state: 'committed', result: await native.forkMcpAdventureSave(owner, app.auth, command.args, row.id) }
      case 'storyforge_adventure_player_save_delete': return { state: 'committed', result: await native.removeMcpAdventureSave(owner, app.auth, command.args, row.id) }
      case 'storyforge_adventure_player_media_read': {
        const { blob, asset, filename } = await native.readMcpAdventureMedia(owner, app.auth, command.args)
        return { state: 'completed', result: { sessionId: command.args.sessionId, assetKey: asset.assetKey, assetHash: asset.assetHash,
          attachment: await app.attachments.add(blob, filename, app.auth.signal, asset.assetHash) } }
      }
    }
  }),
]
