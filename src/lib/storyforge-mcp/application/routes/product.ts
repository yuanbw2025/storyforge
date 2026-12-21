import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { canonicalStringify } from '../../../agent/run/hash'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const productQueries: readonly QueryRoute[] = [
  query('storyforge_product_permissions_get', async ({ owner }) => {
    const { readMcpProductPermissions } = await import('../../product-permissions')
    return { state: 'available', result: readMcpProductPermissions(owner!) }
  }),
  query('storyforge_product_catalog_list', async () => {
    const { listMcpProductCatalog } = await import('../../production')
    return { state: 'available', result: listMcpProductCatalog() }
  }),
  query('storyforge_product_production_source_list', async ({ app, owner }, command) => {
    const { listMcpProductSources } = await import('../../production')
    return { state: 'available', result: await listMcpProductSources(owner!, app.auth, command.args) }
  }),
  query('storyforge_product_production_start_preview', async ({ owner }, command) => {
    const { readMcpProductionStart } = await import('../../production')
    return { state: 'available', result: await readMcpProductionStart(owner!, command.args.productionId) }
  }),
  query('storyforge_product_production_progress', async ({ owner }, command) => {
    const { readMcpProductionProgress } = await import('../../production')
    return { state: 'available', result: await readMcpProductionProgress(owner!, command.args) }
  }),
  query('storyforge_product_production_release_preview', async ({ owner }, command) => {
    const { previewMcpProductPublication } = await import('../../production')
    return { state: 'available', result: await previewMcpProductPublication(owner!, command.args) }
  }),
  query('storyforge_product_runtime_list', async ({ owner }, command) => {
    const { listMcpRuntimes } = await import('../../runtime')
    return { state: 'available', result: await listMcpRuntimes(owner!, command.args.beforeSessionId) }
  }),
  query('storyforge_product_runtime_get', async ({ owner }, command) => {
    const { readMcpRuntime } = await import('../../runtime')
    return { state: 'available', result: await readMcpRuntime(owner!, command.args.sessionId) }
  }),
  query('storyforge_product_production_list', async ({ owner }, command) => {
    const { listMcpProductions } = await import('../../production')
    return { state: 'available', result: await listMcpProductions(owner!, command.args) }
  }),
  query('storyforge_product_production_get', async ({ owner }, command) => {
    const { readMcpProduction } = await import('../../production')
    return { state: 'available', result: await readMcpProduction(owner!, command.args.productionId) }
  }),
  query('storyforge_product_production_blocker_options', async ({ owner }, command) => {
    const { readMcpProductionBlocker } = await import('../../production-blocker')
    return { state: 'available', result: await readMcpProductionBlocker(owner!, command.args) }
  }),
  query('storyforge_product_production_paused_get', async ({ owner }, command) => {
    const { readMcpProductionPausedOptions } = await import('../../production-pause')
    return { state: 'available', result: await readMcpProductionPausedOptions(owner!, command.args) }
  }),
  query('storyforge_product_production_task_evidence', async ({ app, owner }, command) => {
    const { listMcpProductionTaskEvidence } = await import('../../production-evidence')
    return { state: 'available', result: await listMcpProductionTaskEvidence(owner!, command.args, app.auth.signal) }
  }),
  query('storyforge_product_production_quality', async ({ owner }, command) => {
    const { listMcpProductionQuality } = await import('../../production-quality')
    return { state: 'available', result: await listMcpProductionQuality(owner!, command.args) }
  }),
  query('storyforge_product_production_repair_candidates', async ({ owner }, command) => {
    const { readMcpProductionRepairCandidates } = await import('../../production-blocker')
    return { state: 'available', result: await readMcpProductionRepairCandidates(owner!, command.args) }
  }),
  query('storyforge_product_release_list', async ({ owner }, command) => {
    const { listMcpProductReleases } = await import('../../production')
    return { state: 'available', result: await listMcpProductReleases(owner!, command.args) }
  }),
]

export const productActions: readonly ActionRoute[] = [
  workspaceAction('storyforge_product_release_export', async ({ app, owner }, command) => {
    const { exportMcpProductRelease } = await import('../../production')
    const { blob, filename, ...release } = await exportMcpProductRelease(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: {
      ...release, attachment: await app.attachments.add(blob, filename, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_product_production_consult', async ({ app, owner }, command) => {
    const { consultMcpProduction } = await import('../../production')
    const { suggestionSetHash, worldContentHash, sourcePurposeHash, ...selection } = await consultMcpProduction(owner, app.auth, command.args)
    const published = { ...selection, suggestionSetHash, worldContentHash, sourcePurposeHash }
    const blob = new Blob([JSON.stringify(published, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { suggestionSetHash, worldContentHash, sourcePurposeHash,
      attachment: await app.attachments.add(blob, 'storyforge-product-source-options.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_product_production_brief_preview', async ({ app, owner, pending }, command) => {
    const { previewMcpProductionBrief } = await import('../../production')
    const { brief, briefHash, previewHash } = await previewMcpProductionBrief(owner, app.auth, command.args)
    if (previewHash !== pending.productBrief?.previewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_9a6080e04e21a13ffeafa89b', 'The native Brief changed after review.'))
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(brief, null, 2)], { type: 'application/json' })
    return { state: 'completed', result: { briefHash, previewHash,
      attachment: await app.attachments.add(blob, 'storyforge-product-brief.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_product_production_brief_save', async ({ app, owner, row }, command) => {
    const { saveMcpProductionBrief } = await import('../../production')
    return saveMcpProductionBrief(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_product_permissions_set', async ({ app, owner, row }, command) => {
    const { changeMcpProductPermission } = await import('../../product-permissions')
    return { state: 'committed', result: await changeMcpProductPermission(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_product_production_authorize', async ({ app, owner, pending, row }, command) => {
    const { authorizeMcpProductionStart } = await import('../../production')
    return authorizeMcpProductionStart(owner, app.auth, command.args, row.id, pending.model)
  }),
  workspaceAction('storyforge_product_production_run', async ({ app, owner, pending }, command) => {
    const { runMcpProduction } = await import('../../production')
    const result = await runMcpProduction(owner, app.auth, command.args, pending.model, pending.productProviderHash)
    return { state: 'completed', result }
  }),
  workspaceAction('storyforge_product_production_publish', async ({ app, owner, row }, command) => {
    const { publishMcpProduct } = await import('../../production')
    return publishMcpProduct(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_product_runtime_create', async ({ app, owner, row }, command) => {
    const { createMcpRuntime } = await import('../../runtime')
    return { state: 'committed', result: await createMcpRuntime(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_product_production_preview_open', async ({ app, owner, row }, command) => {
    const { openMcpProductPreview } = await import('../../runtime')
    return { state: 'committed', result: await openMcpProductPreview(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_product_production_control', async ({ app, owner, row }, command) => {
    const { controlMcpProduction } = await import('../../production')
    return controlMcpProduction(app.auth, owner, row.id, command.args)
  }),
  workspaceAction('storyforge_product_production_resolve_blocker', async ({ app, owner, pending, row }, command) => {
    const { resolveMcpProductionBlocker } = await import('../../production-blocker')
    if (!pending.productBlocker) throw mcpUnavailable()
    return resolveMcpProductionBlocker(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_product_production_resume', async ({ app, owner, pending, row }, command) => {
    if (!pending.productResume) throw mcpUnavailable()
    const { resumeMcpProduction } = await import('../../production-pause')
    return resumeMcpProduction(owner, app.auth, command.args, row.id)
  }),
  workspaceAction('storyforge_product_production_task_evidence_read', async ({ app, owner, pending }, command) => {
    const { readMcpProductionTaskEvidence } = await import('../../production-evidence')
    const { blob, filename, review } = await readMcpProductionTaskEvidence(owner, command.args, app.auth.signal)
    if (!pending.productTaskEvidence || canonicalStringify(review) !== canonicalStringify(pending.productTaskEvidence))
      throw new McpActionError('conflict', new ProjectCopyText('/source_b898e9e6e4cc64ea53324e7c', 'The native task evidence changed after author review.'))
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, review.contentHash)
    return { state: 'completed', result: { ...review, attachment } }
  }),
  workspaceAction('storyforge_product_production_quality_read', async ({ app, owner, pending }, command) => {
    const { readMcpProductionQualityReceipt } = await import('../../production-quality')
    const { blob, filename, review } = await readMcpProductionQualityReceipt(owner, command.args, app.auth.signal)
    if (!pending.productQuality || canonicalStringify(review) !== canonicalStringify(pending.productQuality)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_3b5a20ff62e920d6d879b9c6', 'The native quality receipt changed after author review.'))
    }
    await readAuthorizedWorkspace(app.auth)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, review.contentHash)
    return { state: 'completed', result: { ...review, attachment } }
  }),
  workspaceAction('storyforge_product_production_playtest_confirm', async ({ app, owner, pending, row }, command) => {
    if (!pending.productPlaytest || !pending.productPlaytestAttestation) throw mcpUnavailable()
    const { confirmMcpProductionPlaytest } = await import('../../production-quality')
    const result = await confirmMcpProductionPlaytest(owner, app.auth, command.args,
      pending.productPlaytest, pending.productPlaytestAttestation, row.id)
    return { state: 'committed', result }
  }),
  workspaceAction('storyforge_product_production_performance_start', async ({ app, owner, pending, row }, command) => {
    if (!pending.productPerformance) throw mcpUnavailable()
    return app.withProductPerformanceLab(owner, command.args, pending.productPerformance, row.id)
  }),
  workspaceAction('storyforge_product_production_media_verify', async ({ app, owner, pending, row }, command) => {
    if (!pending.productMedia) throw mcpUnavailable()
    return app.withProductMediaScan(owner, command.args, pending.productMedia, row.id)
  }),
]
