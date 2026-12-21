import { ProjectCopyText } from '../../../../i18n/project-copy-value'
import { indicateMapChanged } from '../../../world-map/update-events'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace,
} from '../../authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig } from '../../model'
import { updateMcpReceipt } from '../../receipts'
import { ensureMapRevision, nativeMapRun, readMcpMap, readMcpMapNode, readNativeMapCandidate, worldMapMcpPath } from '../../world-map'
import { type QueryRoute, type ActionRoute, query, workspaceAction } from '../routing'

export const mapsQueries: readonly QueryRoute[] = [
  query('storyforge_world_map_get', async ({ owner }, command) => {
    return { state: 'available', result: await readMcpMap(owner!, command.args) }
  }),
  query('storyforge_world_map_view_status', async ({ app, owner }) => {
    const { readMcpMapView } = await import('../../world-map-view')
    return { state: 'available', result: await readMcpMapView(app.auth, owner!) }
  }),
  query('storyforge_world_map_atlas_describe', async ({ owner }, command) => {
    const { describeMcpAtlas } = await import('../../atlas')
    return { state: 'available', result: await describeMcpAtlas(owner!, command.args) }
  }),
  query('storyforge_world_map_paint_state', async ({ app, owner }, command) => {
    const { describeMcpPaintState } = await import('../../atlas-paint')
    const state = await describeMcpPaintState(owner!, command.args)
    return { state: 'available', result: { ...state, pendingCandidates: (await app.atlasPaintSession()).list(owner!, command.args) } }
  }),
  query('storyforge_world_map_paint_cache_status', async ({ owner }, command) => {
    const { describeMcpAtlasCache } = await import('../../atlas-cache')
    return { state: 'available', result: await describeMcpAtlasCache(owner!, command.args) }
  }),
  query('storyforge_location_list', async ({ owner }, command) => {
    const { listMcpLocations } = await import('../../locations')
    return { state: 'available', result: await listMcpLocations(owner!, command.args.afterLocationId) }
  }),
  query('storyforge_geography_preview_status', async ({ app, owner }, command) => {
    const { getMcpGeographyPreview } = await import('../../geography-preview')
    return { state: 'available', result: await getMcpGeographyPreview(owner!, app.auth, command.args.worldGroupId ?? null) }
  }),
  query('storyforge_geography_get', async ({ owner }, command) => {
    const { getMcpGeography } = await import('../../geography')
    return { state: 'available', result: await getMcpGeography(owner!, command.args) }
  }),
  query('storyforge_places_links', async ({ owner }, command) => {
    const { listMcpPlaceLinks } = await import('../../codex')
    return { state: 'available', result: await listMcpPlaceLinks(owner!, command.args) }
  }),
  query('storyforge_location_extraction_status', async ({ owner }, command) => {
    const { getMcpLocationExtraction } = await import('../../location-extraction')
    return { state: 'available', result: await getMcpLocationExtraction(owner!, command.args.runId) }
  }),
]

export const mapsActions: readonly ActionRoute[] = [
  workspaceAction(['storyforge_world_map_paint_generate', 'storyforge_world_map_paint_import'],
    async ({ app, owner, pending, row, file }, command) => {
    const { mcpPaintTarget } = await import('../../atlas-paint')
    const session = await app.atlasPaintSession()
    const target = mcpPaintTarget(command.args)
    if (command.name === 'storyforge_world_map_paint_import') {
      if (file?.kind !== 'atlas-paint') throw mcpUnavailable()
      return { state: 'candidate_ready', result: await session.import(app.auth, owner, target, row.id, file) }
    }
    const signal = app.cancellableRequests.get(row.id)?.controller.signal
    if (!signal || pending.atlasPaint?.oldArtHash === undefined) throw mcpUnavailable()
    return session.generate(app.auth, owner, target, row.id, pending.atlasPaint.oldArtHash, pending.model, signal)
  }),
  workspaceAction('storyforge_world_map_paint_read', async ({ app, owner }, command) => {
    const { describeMcpPaintCandidate, exportMcpAtlasPaintCandidate } = await import('../../atlas-paint')
    const candidate = (await app.atlasPaintSession()).get(owner, command.args)
    await readMcpMapNode(owner, candidate.target.worldNodeId)
    const { blob, filename } = exportMcpAtlasPaintCandidate(candidate)
    return { state: 'completed', result: { ...describeMcpPaintCandidate(candidate),
      attachment: await app.attachments.add(blob, filename, app.auth.signal),
    } }
  }),
  workspaceAction('storyforge_world_map_paint_adopt', async ({ app, owner, row }, command) => {
    return { state: 'committed', result: await (await app.atlasPaintSession()).adopt(app.auth, owner, command.args, row.id) }
  }),
  workspaceAction('storyforge_world_map_paint_cache_clear', async ({ app, owner, row }, command) => {
    const { applyMcpAtlasCacheClear } = await import('../../atlas-cache')
    return { state: 'committed', result: await applyMcpAtlasCacheClear(owner, app.auth, command.args, row.id) }
  }),
  workspaceAction('storyforge_world_map_paint_remove', async ({ app, owner }, command) => {
    const { removeMcpAtlasPaint } = await import('../../atlas-paint')
    return { state: 'committed', result: await removeMcpAtlasPaint(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_world_map_paint_mode_change', async ({ app, owner }, command) => {
    const { applyMcpPaintMode } = await import('../../atlas-paint')
    return { state: 'committed', result: await applyMcpPaintMode(owner, app.auth, command.args) }
  }),
  workspaceAction('storyforge_world_map_recover', async ({ app, owner, pending, row }, command) => {
    if (!pending.worldMapRecovery) throw mcpUnavailable()
    const { executeMcpWorldMapRecovery } = await import('../../world-map-recovery')
    return executeMcpWorldMapRecovery(owner, app.auth, command.args, pending.worldMapRecovery, row.id)
  }),
  workspaceAction('storyforge_world_map_manual_change', async ({ app, owner, pending, row }, command) => {
    if (!pending.worldMapManualApprovalHash) throw mcpUnavailable()
    const { applyMcpWorldMapManual } = await import('../../world-map-manual')
    return { state: 'committed', result: await applyMcpWorldMapManual(owner, app.auth, command.args, row.id, pending.worldMapManualApprovalHash) }
  }),
  workspaceAction('storyforge_location_read', async ({ app, owner }, command) => {
    const { readMcpLocation } = await import('../../locations')
    const { row: location } = await readMcpLocation(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify(location)], { type: 'application/json' })
    return { state: 'completed', result: { locationId: location.id, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(blob, 'storyforge-location-' + location.id + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_location_write', async ({ app, owner, pending, row }, command) => {
    const { writeMcpLocation } = await import('../../locations')
    if (!pending.locationApprovalHash) throw mcpUnavailable()
    return { state: 'committed', result: await writeMcpLocation(owner, app.auth, command.args, row.id, pending.locationApprovalHash) }
  }),
  workspaceAction('storyforge_geography_concept_generate', async ({ app, owner, pending, row }, command) => {
    const { generateMcpGeographyConcept } = await import('../../geography-preview')
    return { state: 'candidate_ready', result: await generateMcpGeographyConcept(owner, app.auth, row.id,
      command.args.worldGroupId ?? null, command.args.expectedRevision, pending.model?.hash) }
  }),
  workspaceAction('storyforge_geography_concept_export', async ({ app, owner }, command) => {
    const { readMcpGeographySvg } = await import('../../geography-preview')
    const { file, sha256 } = await readMcpGeographySvg(owner, app.auth, command.args.worldGroupId ?? null, command.args.sha256)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { sha256, attachment: await app.attachments.add(file, 'storyforge-concept-map.svg', app.auth.signal, sha256) } }
  }),
  workspaceAction('storyforge_geography_image_prompt_export', async ({ app, owner }, command) => {
    const { readMcpMapImagePrompt } = await import('../../geography-preview')
    const { file } = await readMcpMapImagePrompt(owner, command.args.worldGroupId ?? null, command.args.expectedRevision)
    await readAuthorizedWorkspace(app.auth)
    return { state: 'completed', result: { attachment: await app.attachments.add(file, 'storyforge-map-image-prompt.txt', app.auth.signal) } }
  }),
  workspaceAction('storyforge_geography_read', async ({ app, owner }, command) => {
    const { readMcpGeography } = await import('../../geography')
    const { original } = await readMcpGeography(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const bytes = new Blob([JSON.stringify(original)], { type: 'application/json' })
    return { state: 'completed', result: { recordId: original.recordId, expectedRevision: command.args.expectedRevision,
      attachment: await app.attachments.add(bytes, `storyforge-geography-${original.recordId}.json`, app.auth.signal) } }
  }),
  workspaceAction('storyforge_geography_change', async ({ app, owner, pending, row }) => {
    if (!pending.geographyChange) throw mcpUnavailable()
    const { writeMcpGeography } = await import('../../geography')
    return { state: 'committed', result: await writeMcpGeography(owner, app.auth, pending.geographyChange, row.id) }
  }),
  workspaceAction(['storyforge_location_extraction_generate', 'storyforge_location_extraction_resume'],
    async ({ app, owner, pending, row }, command) => {
    const { runMcpLocationExtraction } = await import('../../location-extraction')
    const result = await runMcpLocationExtraction(owner, app.auth, command.args, pending.model, async nativeRunId => {
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
      if (!saved) throw mcpUnavailable()
    })
    return { state: 'candidate_ready', result }
  }),
  workspaceAction('storyforge_location_extraction_candidate_read', async ({ app, owner }, command) => {
    const { readMcpExtractedLocations } = await import('../../location-extraction')
    const { candidate, rows } = await readMcpExtractedLocations(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([JSON.stringify({ candidateHash: candidate.candidateHash, locations: rows })], { type: 'application/json' })
    return { state: 'completed', result: { runId: command.args.runId, count: rows.length, candidateHash: candidate.candidateHash,
      attachment: await app.attachments.add(blob, 'storyforge-location-candidates-' + command.args.runId + '.json', app.auth.signal) } }
  }),
  workspaceAction('storyforge_location_extraction_response_read', async ({ app, owner }, command) => {
    const { readMcpLocationResponse } = await import('../../location-extraction')
    const { raw, callIndex } = await readMcpLocationResponse(owner, command.args)
    await readAuthorizedWorkspace(app.auth)
    const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' })
    return { state: 'completed', result: { runId: command.args.runId, callIndex, responseHash: command.args.responseHash,
      attachment: await app.attachments.add(blob, 'storyforge-location-response-' + command.args.runId + '.txt', app.auth.signal) } }
  }),
  workspaceAction(['storyforge_location_extraction_decide', 'storyforge_location_extraction_end'], async ({ app, owner }, command) => {
    const { decideMcpLocationExtraction } = await import('../../location-extraction')
    return decideMcpLocationExtraction(owner, app.auth, command.args)
  }),
  workspaceAction(['storyforge_world_map_atlas_png', 'storyforge_world_map_basemap_export'], async ({ app, owner }, command) => {
    const { exportMcpAtlas } = await import('../../atlas')
    const { blob, filename, assertCurrent, ...readback } = await exportMcpAtlas(owner, app.auth, command.name === 'storyforge_world_map_atlas_png'
      ? { format: 'png', input: command.args } : { format: 'basemap-json', input: command.args })
    return { state: 'completed', result: {
      ...readback, attachment: await app.attachments.add(blob, filename, app.auth.signal, undefined, assertCurrent),
    } }
  }),
  workspaceAction('storyforge_world_map_view_export_png', async ({ app, owner }, command) => {
    const { exportMcpMapView } = await import('../../world-map-view')
    const { blob, filename, assertCurrent, view } = await exportMcpMapView(app.auth, owner, command.args)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, undefined, assertCurrent)
    return { state: 'completed', result: { view, attachment } }
  }),
  workspaceAction('storyforge_world_map_view_offshore_read', async ({ app, owner }, command) => {
    const { readMcpMapOffshoreLocations } = await import('../../world-map-view')
    const { summary, blob, filename, assertCurrent } = await readMcpMapOffshoreLocations(app.auth, owner, command.args)
    const attachment = await app.attachments.add(blob, filename, app.auth.signal, undefined, assertCurrent)
    return { state: 'completed', result: { ...summary, attachment } }
  }),
  workspaceAction('storyforge_world_map_reference_import', async ({ app, owner, file }, command) => {
    if (file?.kind !== 'atlas-reference') throw mcpUnavailable()
    const { importMcpAtlasReference } = await import('../../atlas-reference')
    return { state: 'committed', result: await importMcpAtlasReference(owner, app.auth, file, command.args) }
  }),
  workspaceAction('storyforge_world_map_candidate_read', async ({ app, owner }, command) => {
    const { requireMcpMapCandidate } = await import('../../world-map')
    const candidate = await requireMcpMapCandidate(owner, command.args)
    const { format, worldNodeId } = command.args
    const output = format === 'png'
      ? await (await import('../../../world-map/png-export')).createSavedMapPng(candidate.mapConfig)
      : { blob: new Blob([candidate.mapConfigJSON], { type: 'application/json' }), filename: 'world-map-candidate-' + worldNodeId + '.json' }
    await requireMcpMapCandidate(await readAuthorizedWorkspace(app.auth), command.args)
    return { state: 'completed', result: {
      candidateHash: candidate.candidateHash, mapConfigHash: candidate.mapConfigHash, contextManifestHash: candidate.contextManifestHash,
      attachment: await app.attachments.add(output.blob, output.filename, app.auth.signal, format === 'json' ? candidate.mapConfigHash : undefined),
    } }
  }),
  workspaceAction([
    'storyforge_world_map_export_native',
    'storyforge_world_map_generate',
    'storyforge_world_map_reject',
    'storyforge_world_map_adopt',
  ], async ({ app, owner, pending, row }, command) => {
    const node = await readMcpMapNode(owner, command.args.worldNodeId)
    const path = worldMapMcpPath(owner)
    if ('expectedRevision' in command.args) await ensureMapRevision(node, command.args.expectedRevision)
    if (command.name === 'storyforge_world_map_export_native') {
      if (!node.mapConfigJSON) throw mcpUnavailable()
      const config = node.mapConfigJSON
      const output = command.args.format === 'png'
        ? await (await import('../../../world-map/png-export')).createSavedMapPng(JSON.parse(config))
        : { blob: new Blob([config], { type: 'application/json' }), filename: 'world-map-' + node.id + '.json' }
      await ensureMapRevision(await readMcpMapNode(owner, node.id), command.args.expectedRevision)
      assertMcpAuthorization(app.auth)
      return { state: 'completed', result: {
        attachment: await app.attachments.add(output.blob, output.filename, app.auth.signal), path, revision: command.args.expectedRevision,
      } }
    }
    const run = await import('../../../agent/run/world-map-config-durable')
    const target = { scope: owner.scope, worldGroupId: node.worldGroupId ?? null, worldNodeId: node.id }
    const current = await readNativeMapCandidate(owner, node)
    if (command.name === 'storyforge_world_map_generate') {
      if (current) throw new McpActionError('conflict', new ProjectCopyText('/source_3d87c00ea2bfba78c81a4676', 'Resolve the existing map candidate in StoryForge first.'))
      const recoverable = await run.readRecoverableWorldMapConfigRunV1(target)
      if (recoverable) throw new McpActionError('conflict', new ProjectCopyText('/source_11e3810a01714b0344bd1b79', 'Review the existing map run in StoryForge before starting another.'))
      const { expectedRevision, mode } = command.args
      const aiConfig = await readMcpConfirmedModelConfig([pending.model], new ProjectCopyText('/source_590c93b41037b4d402d265d3', 'Configure the confirmed StoryForge model for map generation.'))
      await assertWorkspaceCommitAuthority(app.auth)
      const generated = await run.generateWorldMapConfigCandidateV1({
        ...target, atlasDraft: mode === 'atlas', aiConfig, signal: app.auth.signal,
        authorizeModelDispatch: async config => {
          await assertMcpActualModel([pending.model], config, 'geography.world-map')
          const currentOwner = await readAuthorizedWorkspace(app.auth)
          await ensureMapRevision(await readMcpMapNode(currentOwner, node.id), expectedRevision)
          await assertWorkspaceCommitAuthority(app.auth)
        },
        onDurableBoundary: async (boundary, snapshot) => {
          if (boundary !== 'model.requested') return
          await updateMcpReceipt({
            id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId: snapshot.run.id },
          })
        },
      }).catch(error => {
        if (error instanceof run.WorldMapConfigRunConflictV1) throw new McpActionError('conflict', error.message)
        throw error
      })
      indicateMapChanged(owner.scope.projectId)
      return { state: 'candidate_ready', result: {
        ...nativeMapRun(generated.snapshot), nodeId: node.id, path,
        candidateHash: generated.candidate.candidateHash,
        contextManifestHash: generated.candidate.contextManifestHash,
        mapConfigHash: generated.candidate.mapConfigHash,
      } }
    }
    const { runId, candidateHash } = command.args
    if (!current || current.snapshot.run.id !== runId || current.candidate.candidateHash !== candidateHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_27b84b4c696d9cb0b2be7110', 'The specified candidate is no longer pending for this world node.'))
    }
    assertMcpAuthorization(app.auth)
    if (command.name === 'storyforge_world_map_reject') {
      const snapshot = await run.rejectWorldMapConfigCandidateV1({ ...target, runId, authority: {
        operationId: row.id, worldNodeId: node.id, candidateHash,
        assertMayCommit: transaction => assertWorkspaceCommitAuthority(app.auth, transaction),
      } })
      indicateMapChanged(owner.scope.projectId)
      return { state: 'cancelled', result: { ...nativeMapRun(snapshot), path, candidateHash } }
    }
    if (!pending.mapAdoptionOrigin || current.adoptionOperationId && current.adoptionOperationId !== pending.mapAdoptionOrigin) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_a369346bf171145db5c952d9', 'The native map adoption intent changed after review.'))
    }
    const adopted = await run.adoptWorldMapConfigCandidateV1({ ...target, runId, authorOperationId: pending.mapAdoptionOrigin,
      assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(app.auth, transaction) })
    indicateMapChanged(owner.scope.projectId)
    return { state: 'committed', result: {
      ...nativeMapRun(adopted.snapshot), path, candidateHash, receiptHash: adopted.receiptHash,
    } }
  }),
]
