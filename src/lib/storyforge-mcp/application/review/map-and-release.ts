import { getProjectCopy } from '../../../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { McpActionError, mcpUnavailable, readAuthorizedWorkspace } from '../../authorization'
import { captureMcpModel } from '../../model'
import { ensureMapRevision, readMcpMapNode, readNativeMapCandidate, worldMapMcpPath } from '../../world-map'
import type { RequestedCommand } from '../commands'
import type { PendingRequest } from '../requests'
import type { McpSession } from '../session'

export async function prepareMapAndReleaseReview(app: McpSession, command: RequestedCommand, pending: PendingRequest): Promise<void> {
  if (command.name === 'storyforge_world_map_recover') {
    const { prepareMcpWorldMapRecovery } = await import('../../world-map-recovery')
    pending.worldMapRecovery = await prepareMcpWorldMapRecovery(await readAuthorizedWorkspace(app.auth), command.args)
  }
  if (command.name === 'storyforge_world_map_manual_change') {
    const { previewMcpWorldMapManual } = await import('../../world-map-manual')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, approvalHash } = await previewMcpWorldMapManual(owner, command.args)
    pending.worldMapManual = review
    pending.worldMapManualApprovalHash = approvalHash
    pending.mapPath = worldMapMcpPath(owner)
  }
  if ('worldNodeId' in command.args) {
    const owner = await readAuthorizedWorkspace(app.auth)
    const node = await readMcpMapNode(owner, command.args.worldNodeId)
    if ('expectedRevision' in command.args) await ensureMapRevision(node, command.args.expectedRevision)
    if (command.name === 'storyforge_world_map_reference_import' && !node.mapConfigJSON) throw mcpUnavailable()
    if (command.name === 'storyforge_world_map_candidate_read') {
      const { requireMcpMapCandidate } = await import('../../world-map')
      await requireMcpMapCandidate(owner, command.args)
    }
    if (command.name === 'storyforge_world_map_reject' || command.name === 'storyforge_world_map_adopt') {
      const current = await readNativeMapCandidate(owner, node)
      if (current?.snapshot.run.id !== command.args.runId || current.candidate.candidateHash !== command.args.candidateHash) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_c62269aacceb582b4fed8569', 'Read the exact pending map candidate before asking for an author decision.'))
      }
      if (command.name === 'storyforge_world_map_adopt') pending.mapAdoptionOrigin = current.adoptionOperationId ?? pending.receipt.id
    }
    if (command.name === 'storyforge_world_map_generate') pending.model = await captureMcpModel('geography.world-map', owner.scope.projectId)
    pending.target = [pending.target, node.name].filter(Boolean).join(' / ')
    pending.mapPath = worldMapMcpPath(owner)
  }
  if (command.name === 'storyforge_world_map_atlas_png' || command.name === 'storyforge_world_map_basemap_export') {
    const { checkMcpAtlasArtifact } = await import('../../atlas')
    const { view } = await checkMcpAtlasArtifact(await readAuthorizedWorkspace(app.auth), command.name === 'storyforge_world_map_atlas_png'
      ? { format: 'png', input: command.args } : { format: 'basemap-json', input: command.args })
    pending.target = [pending.target, view.nodeName].filter(Boolean).join(' / ')
    pending.mapPath = view.path
  }
  if (command.name === 'storyforge_world_map_paint_mode_change') {
    const { mcpPaintTarget, prepareMcpPaintMode } = await import('../../atlas-paint')
    const { current, status } = await prepareMcpPaintMode(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, current.view.nodeName].filter(Boolean).join(' / ')
    pending.mapPath = current.view.path
    pending.atlasPaint = { ...mcpPaintTarget(command.args), modeChange: { from: status.displayMode, to: command.args.mode } }
  }
  if (command.name === 'storyforge_world_map_paint_cache_clear') {
    const { prepareMcpAtlasCacheClear } = await import('../../atlas-cache')
    const { mcpPaintTarget } = await import('../../atlas-paint')
    const { view, cache } = await prepareMcpAtlasCacheClear(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, view.nodeName].filter(Boolean).join(' / ')
    pending.mapPath = view.path
    pending.atlasPaint = { ...mcpPaintTarget(command.args), cacheDamage: cache.reason }
  }
  if (command.name === 'storyforge_world_map_paint_import' || command.name === 'storyforge_world_map_paint_generate'
    || command.name === 'storyforge_world_map_paint_remove') {
    const api = await import('../../atlas-paint')
    const owner = await readAuthorizedWorkspace(app.auth)
    const target = api.mcpPaintTarget(command.args)
    const current = await api.describeMcpPaintState(owner, target)
    if (command.name === 'storyforge_world_map_paint_remove' && current.artHash !== command.args.artHash
      && current.temporaryArtwork?.artHash !== command.args.artHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_d74bb8995779d9ed7f9e2e0f', 'The selected artwork changed. Read the atlas again.'))
    }
    pending.atlasPaint = { ...target, oldArtHash: current.artHash }
    if (command.name === 'storyforge_world_map_paint_generate') pending.model = await api.captureMcpAtlasImageModel()
  }
  if (command.name === 'storyforge_world_map_paint_read' || command.name === 'storyforge_world_map_paint_adopt'
    || command.name === 'storyforge_world_map_paint_reject') {
    const owner = await readAuthorizedWorkspace(app.auth)
    const candidate = (await app.atlasPaintSession()).get(owner, command.args)
    const node = await readMcpMapNode(owner, candidate.target.worldNodeId)
    pending.target = [pending.target, node.name].filter(Boolean).join(' / ')
    pending.mapPath = worldMapMcpPath(owner)
    pending.atlasPaint = { ...candidate.target, candidateHash: candidate.candidateHash, oldArtHash: candidate.oldArtHash,
      image: command.name === 'storyforge_world_map_paint_adopt' ? candidate.art.image : undefined,
      temporary: candidate.art.version === 1 }
    if (command.name === 'storyforge_world_map_paint_adopt') {
      if (candidate.staleAtReceipt) throw new McpActionError('conflict', new ProjectCopyText('/source_d3d2da9271bbd84b1bb508a1', 'The original map changed while the image provider was generating.'))
      const { checkMcpPaintBasis } = await import('../../atlas-paint')
      await checkMcpPaintBasis(owner, candidate.target, candidate.oldArtHash)
    }
  }
  if (command.name === 'storyforge_world_release_read') {
    const { describeMcpWorldRelease } = await import('../../world-release')
    const description = await describeMcpWorldRelease(await readAuthorizedWorkspace(app.auth), app.auth, command.args)
    pending.target = [pending.target, description.identity.releaseLabel, command.args.resourceKey].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_work_release_export') {
    const { authorizeMcpWorkExport } = await import('../../product-exports')
    const { release } = await authorizeMcpWorkExport(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, release.label + ' (v' + release.version + ')'].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_adaptation_create') {
    const { checkMcpAdaptationCreation } = await import('../../adaptation')
    const { source, target } = await checkMcpAdaptationCreation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = source.sourceTitle
    pending.adaptation = {
      medium: target.medium, hash: source.sourceHash, title: command.args.title, targetSpec: target.targetSpec,
      labels: source.units.map(unit => unit.label), unitCount: source.unitCount, writtenChapterCount: source.writtenChapterCount,
    }
  }
  if (command.name === 'storyforge_adaptation_source_read') {
    const { checkMcpAdaptationRead } = await import('../../adaptation')
    const { root, labels } = await checkMcpAdaptationRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.adaptation = { medium: root.medium, hash: root.activeSourceManifestHash, labels, unitCount: labels.length }
  }
  if (command.name === 'storyforge_adaptation_source_sync') {
    const { prepareMcpAdaptationSync } = await import('../../adaptation-source-sync')
    const { summary } = await prepareMcpAdaptationSync(await readAuthorizedWorkspace(app.auth), command.args)
    const review = { stage: 'source-sync', manifestHash: summary.manifestHash, replaceDownstream: summary.draftReset.length > 0,
      draft: JSON.stringify({ changes: summary.changes, draftReset: summary.draftReset, currentManifestVersion: summary.manifestVersion,
        existingReleaseHashes: summary.releaseHashes }, null, 2) }
    if (summary.medium === 'motion-drama') pending.motion = review
    else if (summary.medium === 'comic') pending.comic = review
    else pending.screenplay = review
  }
  if (command.name === 'storyforge_adaptation_reopen') {
    const { prepareMcpAdaptationReopen } = await import('../../adaptation-reopen')
    const { root, releases, reviewHash } = await prepareMcpAdaptationReopen(await readAuthorizedWorkspace(app.auth), command.args.adaptationRevision)
    const review = { stage: 'reopen-review', manifestHash: root.activeSourceManifestHash,
      targets: releases.map(release => 'v' + release.version + ' ' + release.label) }
    if (root.medium === 'screenplay') pending.screenplay = review
    else pending.comic = review
    pending.adaptationReopenReviewHash = reviewHash
  }
  if (command.name === 'storyforge_adaptation_planning_read' || command.name === 'storyforge_adaptation_planning_save') {
    const { prepareMcpAdaptationPlanning } = await import('../../adaptation-planning')
    const { root, result, effects, proposal, reviewHash } = await prepareMcpAdaptationPlanning(await readAuthorizedWorkspace(app.auth), command.args)
    const review = { stage: result.stage, manifestHash: result.manifestHash,
      replaceDownstream: command.name === 'storyforge_adaptation_planning_save' && effects.requiresReplacement,
      draft: JSON.stringify({ current: result.value, authorDraft: result.authorDraft,
        affectedRecords: result.affectedRecords, ...(proposal !== undefined && { proposed: proposal }) }, null, 2) }
    if (root.medium === 'screenplay') pending.screenplay = review
    else pending.comic = review
    pending.adaptationPlanningReviewHash = reviewHash
  }
  if (command.name === 'storyforge_adaptation_issue_read' || command.name === 'storyforge_adaptation_issue_dismiss') {
    const { prepareMcpAdaptationIssue } = await import('../../adaptation-review')
    const dismiss = command.name === 'storyforge_adaptation_issue_dismiss'
    const { evidence, reviewHash } = await prepareMcpAdaptationIssue(await readAuthorizedWorkspace(app.auth), command.args, dismiss)
    const review = { stage: dismiss ? 'dismiss-review-finding' : 'read-review-finding', manifestHash: evidence.manifestHash,
      targets: [evidence.issue.stableKey], draft: JSON.stringify({ issue: evidence.issue, authorReason: evidence.authorReason,
        ...(dismiss && command.args.reason && { proposedAuthorReason: command.args.reason }) }, null, 2) }
    if (evidence.medium === 'screenplay') pending.screenplay = review
    else pending.comic = review
    pending.adaptationIssueReviewHash = reviewHash
  }
  if (command.name === 'storyforge_comic_page_read') {
    const { prepareMcpComicPageRead } = await import('../../comic-editor')
    const { evidence, reviewHash } = await prepareMcpComicPageRead(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comicEditorReviewHash = reviewHash
    pending.comic = { stage: 'read-page', manifestHash: evidence.manifestHash, targets: [evidence.page.stableKey],
      draft: JSON.stringify(evidence, null, 2) }
  }
  if (command.name === 'storyforge_comic_editor_apply') {
    const { prepareMcpComicEditorChange } = await import('../../comic-editor')
    const { review, reviewHash } = await prepareMcpComicEditorChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.comicEditorReviewHash = reviewHash
    pending.comic = { stage: command.args.change.kind, manifestHash: command.args.manifestHash,
      replaceDownstream: command.args.change.kind === 'delete-page', draft: JSON.stringify(review, null, 2) }
  }
  if (command.name === 'storyforge_adaptation_author_review') {
    const { prepareMcpAdaptationAuthorReview } = await import('../../adaptation-author-review')
    const { review, reviewHash } = await prepareMcpAdaptationAuthorReview(await readAuthorizedWorkspace(app.auth), command.args)
    const selection = { stage: review.category, manifestHash: command.args.manifestHash, targets: [review.target.stableKey],
      draft: JSON.stringify(review, null, 2) }
    if (review.medium === 'comic') pending.comic = selection
    else pending.screenplay = selection
    pending.adaptationAuthorReviewHash = reviewHash
  }
  if (command.name === 'storyforge_worldview_field_save') {
    const { previewMcpWorldviewSave } = await import('../../worldview')
    const review = await previewMcpWorldviewSave(await readAuthorizedWorkspace(app.auth), command.args)
    pending.worldview = { field: review.label, worldGroupName: review.worldGroupName,
      authorEdit: { before: review.beforeText, after: review.afterText } }
  }
  if (command.name === 'storyforge_worldview_field_read' || command.name === 'storyforge_worldview_field_generate') {
    const api = await import('../../worldview')
    const owner = await readAuthorizedWorkspace(app.auth)
    const generation = command.name === 'storyforge_worldview_field_generate' ? await api.prepareMcpWorldviewGeneration(owner, command.args) : undefined
    const field = generation?.current ?? await api.readMcpWorldviewField(owner, command.args)
    if (generation) {
      pending.model = await captureMcpModel(generation.category)
      pending.worldviewGeneration = generation
    }
    pending.worldview = {
      field: field.spec.aiGeneration.label, worldGroupName: field.worldGroupName, sourceHash: field.sourceHash,
      mode: command.name === 'storyforge_worldview_field_generate' ? command.args.mode : undefined,
      instruction: generation?.request,
    }
  }
  if (command.name === 'storyforge_worldview_candidate_read' || command.name === 'storyforge_worldview_candidate_revise'
    || command.name === 'storyforge_worldview_candidate_adopt' || command.name === 'storyforge_worldview_candidate_reject') {
    const api = await import('../../worldview')
    const current = await api.checkMcpWorldviewCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    if (command.name === 'storyforge_worldview_candidate_revise') api.checkMcpWorldviewRevision(current, command.args.draft)
    pending.worldview = {
      field: current.candidate.payload.label, mode: current.status.operation, worldGroupName: current.worldGroupName,
      draft: current.candidate.draft,
      revisedDraft: command.name === 'storyforge_worldview_candidate_revise' ? command.args.draft : undefined,
    }
  }
  if (command.name === 'storyforge_worldview_run_received_read' || command.name === 'storyforge_worldview_run_end') {
    const { checkMcpWorldviewRun } = await import('../../worldview')
    const current = await checkMcpWorldviewRun(await readAuthorizedWorkspace(app.auth), command.args, command.name === 'storyforge_worldview_run_end')
    pending.worldview = { field: current.status.field, mode: current.status.operation, worldGroupName: current.worldGroupName }
  }
  if (command.name === 'storyforge_short_novel_release_publish') {
    const { requireMcpShortNovelPublish } = await import('../../short-novel')
    const owner = await readAuthorizedWorkspace(app.auth)
    await requireMcpShortNovelPublish(owner, command.args)
    pending.target = [owner.work.title, command.args.label].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_short_novel_authoring_read' || command.name === 'storyforge_short_novel_authoring_write') {
    const { prepareMcpShortNovelAuthoring } = await import('../../short-novel-authoring')
    const owner = await readAuthorizedWorkspace(app.auth)
    const { review, reviewHash } = await prepareMcpShortNovelAuthoring(owner, command.args)
    pending.target = owner.work.title
    pending.shortNovelAuthoring = review
    pending.shortNovelAuthoringHash = reviewHash
  }
  if (command.name === 'storyforge_short_novel_candidate_generate') {
    const { checkMcpShortNovelGeneration } = await import('../../short-novel')
    const { owner, generation } = await app.window.withSavedAuthorState(async () => {
      const owner = await readAuthorizedWorkspace(app.auth)
      return { owner, generation: await checkMcpShortNovelGeneration(owner, command.args) }
    })
    const { category, path, chapterTitle, workbenchInput } = generation
    pending.model = await captureMcpModel(category, owner.scope.projectId)
    pending.target = [owner.work.title, chapterTitle].filter(Boolean).join(' / ')
    pending.shortNovel = { ...command.args, path, workbenchInput }
  }
  if (command.name === 'storyforge_short_novel_candidate_read' || command.name === 'storyforge_short_novel_candidate_adopt'
    || command.name === 'storyforge_short_novel_candidate_reject') {
    const api = await import('../../short-novel')
    const owner = await readAuthorizedWorkspace(app.auth)
    const candidate: Awaited<ReturnType<typeof api.checkMcpShortNovelCandidate>>
      & Partial<Pick<Awaited<ReturnType<typeof api.checkMcpShortNovelAdoption>>, 'authorPayload' | 'workingDraft' | 'reviewHash'>> =
      command.name === 'storyforge_short_novel_candidate_adopt' ? await api.checkMcpShortNovelAdoption(owner, command.args)
      : command.name === 'storyforge_short_novel_candidate_read' ? await api.prepareMcpShortNovelCandidateRead(owner, command.args)
        : await api.checkMcpShortNovelCandidate(owner, command.args)
    const { metadata } = candidate
    pending.shortNovel = { stage: metadata.stage, path: metadata.path, runId: metadata.runId,
      chapterKey: metadata.chapterKey ?? undefined, issueKey: metadata.issueKey ?? undefined,
      ...(candidate.authorPayload !== undefined && { original: JSON.stringify(candidate.candidate.payload, null, 2),
        proposed: JSON.stringify(candidate.authorPayload, null, 2) }),
      ...(candidate.workingDraft !== undefined && (command.name !== 'storyforge_short_novel_candidate_read' || command.args.includeWorkingDraft)
        && { workingDraft: candidate.workingDraft?.text ?? null }),
    }
    pending.shortNovelReviewHash = candidate.reviewHash
  }
  if (command.name === 'storyforge_short_novel_task_change') {
    const { prepareMcpShortNovelTaskChange } = await import('../../short-novel')
    const { runId, stage, path, reviewHash, authorPayload } = await prepareMcpShortNovelTaskChange(await readAuthorizedWorkspace(app.auth), command.args)
    pending.shortNovel = { runId, stage, path, taskAction: command.args.action,
      ...(authorPayload !== undefined && { proposed: JSON.stringify(authorPayload, null, 2) }) }
    pending.shortNovelReviewHash = reviewHash
  }
  if (command.name === 'storyforge_product_release_export') {
    const { checkMcpProductRelease } = await import('../../production')
    const release = await checkMcpProductRelease(await readAuthorizedWorkspace(app.auth), command.args)
    pending.target = [pending.target, release.label + ' (v' + release.version + ')'].filter(Boolean).join(' / ')
  }
  if (command.name === 'storyforge_adventure_package_export') {
    const { prepareMcpAdventurePackageExport } = await import('../../adventure-package')
    pending.adventurePackage = (await prepareMcpAdventurePackageExport(await readAuthorizedWorkspace(app.auth), command.args)).review
  }
  if (command.name === 'storyforge_adventure_author_review_read') {
    const { previewMcpAdventureAuthorReview } = await import('../../adventure-author-review')
    const { review, revision } = await previewMcpAdventureAuthorReview(await readAuthorizedWorkspace(app.auth), command.args)
    pending.adventureAuthorReview = review
    pending.adventureAuthorReviewRevision = revision
  }
  if (command.name === 'storyforge_adventure_author_media_revise') {
    const { previewMcpAdventureMediaRevision } = await import('../../adventure-author-review')
    const { review, revision } = await previewMcpAdventureMediaRevision(await readAuthorizedWorkspace(app.auth), command.args)
    pending.adventureAuthorReview = review
    pending.adventureAuthorReviewRevision = revision
  }
  if (command.name === 'storyforge_adventure_author_content_revise') {
    const { checkMcpAdventureContentRevisionBase, previewMcpAdventureContentRevision } = await import('../../adventure-content-revision')
    const owner = await readAuthorizedWorkspace(app.auth)
    if (command.args.revisions) {
      const { review, reviewed } = await previewMcpAdventureContentRevision(owner, command.args)
      pending.adventureContentRevision = review
      pending.adventureAuthorReviewRevision = reviewed
    } else {
      const { production, build } = await checkMcpAdventureContentRevisionBase(owner, command.args)
      pending.target = [production.title, getProjectCopy().text('/source_47a7f5d7b9b1640567f6ad9c', { p0: build.buildNumber })].join(' · ')
    }
  }
  if (command.name === 'storyforge_adventure_author_visual_confirm') {
    const { checkMcpAdventureVisualConfirmation } = await import('../../adventure-visual-review')
    pending.adventureVisual = await checkMcpAdventureVisualConfirmation(await readAuthorizedWorkspace(app.auth), command.args)
    pending.visualImages = { opened: new Set(), viewed: new Set() }
  }
  if (command.name === 'storyforge_adventure_package_delete') {
    const { previewMcpAdventurePackageRemoval } = await import('../../adventure-package')
    pending.adventurePackage = await previewMcpAdventurePackageRemoval(await readAuthorizedWorkspace(app.auth), command.args)
  }
}
