import { z } from 'zod'

const workspace = ['workspace-read', 'workspace-author']
const author = ['workspace-author']
const imports = ['project-import']
const creation = ['project-create']
const library = ['library']
const appearance = ['device-appearance']
export const MCP_GRANT_SCOPES = Object.freeze([...library, ...creation, ...imports, ...workspace, ...appearance])
const id = z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
const hash = z.string().regex(/^[a-f0-9]{64}$/)
const uuid = '[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}'
const opId = z.string().regex(new RegExp('^op_' + uuid + '$'))
const attachmentId = z.string().regex(new RegExp('^file_' + uuid + '$'))
const requestKey = z.string().regex(/^[A-Za-z0-9._-]{8,128}$/)
const worldNode = { worldNodeId: id }
const candidate = { ...worldNode, runId: id, candidateHash: hash }
const release = { releaseId: id, releaseHash: hash }
const revision = { revisionId: id, revisionHash: hash }
const sections = z.array(z.enum(['foundation', 'characters', 'narrative', 'outline'])).min(1).max(4).optional()
const releaseExportFormat = z.enum(['json', 'markdown', 'text', 'fountain', 'fdx', 'print-html', 'png-zip', 'webp-zip', 'cbz', 'material-zip'])
const productType = z.enum(['ttrpg', 'character-interaction', 'ai-town', 'text-adventure', 'avg', 'text-open-world'])
const libraryKind = z.enum(['world', 'longform', 'short-novel', 'screenplay', 'comic', 'motion-drama', 'ttrpg', 'character-interaction', 'ai-town', 'avg'])
const worldPackageUses = z.strictObject(Object.fromEntries(['world-remix', ...productType.options].map(use => [use, z.boolean()])))
  .refine(uses => Object.values(uses).some(Boolean))
const worldPackageLicense = z.enum(['CC-BY-4.0', 'CC-BY-SA-4.0', 'CC-BY-NC-4.0', 'ALL-RIGHTS-RESERVED'])
const atlasView = {
  ...worldNode, expectedRevision: hash, style: z.enum(['sketch', 'illustrated', 'painted']),
  symbols: z.enum(['watercolor', 'ink']), geometry: z.enum(['automatic', 'saved-reference']).optional(),
}
const atlasLayers = z.strictObject(Object.fromEntries([
  'terrain', 'coastlines', 'rivers', 'roads', 'borders', 'provinces', 'stateLabels', 'burgIcons', 'burgLabels',
  'scaleBar', 'vignette', 'mountains', 'forests', 'fortresses', 'walls', 'passages', 'rifts', 'waterBodies',
].map(layer => [layer, z.boolean().optional()])))
const shortNovelStage = z.enum(['brief', 'story-design', 'scene-plan', 'chapter-draft', 'continuity-review', 'targeted-rewrite'])
const shortNovelCandidate = { runId: id, candidateHash: hash }
const offset = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional()
const adaptationSelection = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('entire-work') }),
  z.strictObject({ mode: z.literal('chapters'), chapterIds: z.array(id).min(1).max(1_000) }),
  z.strictObject({ mode: z.literal('chapter-range'), startChapterId: id, endChapterId: id }),
  z.strictObject({ mode: z.literal('outline-subtree'), outlineNodeId: id }),
])
const adaptationTarget = z.discriminatedUnion('medium', [
  z.strictObject({ medium: z.literal('screenplay'), format: z.enum(['film', 'series', 'short-drama']).optional(),
    episodeCount: id.optional(), targetMinutesPerEpisode: z.number().positive().max(300).optional() }),
  z.strictObject({ medium: z.literal('comic'), audience: z.string().max(1_000).optional(), readingDirection: z.enum(['ltr', 'rtl']).optional(),
    chapterCount: z.number().int().min(1).max(500).optional(), targetPagesPerChapter: z.number().int().min(1).max(500).optional(),
    pageSize: z.strictObject({ width: z.number().positive(), height: z.number().positive(), unit: z.enum(['px', 'mm']), bleed: z.number().min(0) }).optional(),
    colorMode: z.enum(['color', 'grayscale', 'monochrome']).optional(), artStyleBrief: z.string().max(8_000).optional(),
    renderCandidatesPerPanel: z.literal([2, 3, 4]).optional() }),
  z.strictObject({ medium: z.literal('motion-drama'), episodeCount: z.number().int().min(1).max(200).optional(),
    targetSecondsPerEpisode: z.number().int().min(15).max(600).optional(), aspectRatio: z.enum(['9:16', '16:9', '1:1']).optional(),
    narrativeMode: z.enum(['animated-comic', 'illustrated-motion', 'hybrid']).optional(),
    audience: z.string().max(1_000).optional(), artDirection: z.string().max(8_000).optional() }),
])
const appearanceChange = z.discriminatedUnion('setting', [
  z.strictObject({ setting: z.literal('language'), value: z.enum(['zh-CN', 'en']) }),
  z.strictObject({ setting: z.literal('theme'), value: z.string().min(1).max(100) }),
  z.strictObject({ setting: z.literal('workspaceOpacity'), value: z.number().int().min(0).max(100).nullable() }),
])

function tool(scopes, title, description, fields, { readOnlyHint = false, destructiveHint = false, idempotentHint = true } = {}) {
  const schema = z.strictObject(fields)
  return {
    scopes, title, description, schema,
    inputSchema: z.toJSONSchema(schema, { target: 'draft-2020-12' }),
    annotations: { readOnlyHint, destructiveHint, idempotentHint, openWorldHint: false },
  }
}

const registry = Object.freeze({
  storyforge_library_list: tool(library, 'Find works and world drafts in this StoryForge library',
    'Read the native library’s titles and current state. Filter by title or type and continue with nextOffset.',
    { query: z.string().trim().max(500).optional(), kind: libraryKind.optional(), order: z.enum(['recent', 'title']).optional(),
      offset }, { readOnlyHint: true }),
  storyforge_library_open: tool(library, 'Open a selected library item in StoryForge',
    'Ask the author to open one native workbench or world. Use the exact identity and revision from library_list.',
    { requestKey, itemType: z.enum(['work', 'world']), itemId: id, expectedUpdatedAt: id, workspaceUid: z.string().min(1).max(128) }),
  storyforge_device_appearance_get: tool(appearance, 'Read the device’s StoryForge appearance',
    'Read the actual language, active theme, current workspace opacity and available theme choices in the connected StoryForge application.',
    {}, { readOnlyHint: true }),
  storyforge_device_appearance_set: tool(appearance, 'Update a StoryForge appearance preference',
    'Ask the author to change exactly one preference in the connected application. Use the current appearance revision. Set workspaceOpacity to null to restore the active theme’s default.',
    { requestKey, expectedRevision: hash, change: appearanceChange }, { destructiveHint: true }),
  storyforge_workspace_get: tool(workspace, 'Read the authorized StoryForge workspace',
    'Read the real workspace, active work and world within this connection. The connection never follows another workspace automatically.',
    {}, { readOnlyHint: true }),
  storyforge_workspace_open: tool(author, 'Open a view of the authorized workspace',
    'After author approval, navigate the connected StoryForge window to a native view and return its actual route.',
    { requestKey, page: z.enum(['workbench', 'settings', 'versions', 'backups', 'map']) }),
  storyforge_workspace_search: tool(workspace, 'Search the authorized StoryForge workspace',
    'After author approval, search saved content using StoryForge’s native search. Read the matches from the JSON attachment.',
    { requestKey, query: z.string().trim().min(1).max(500), kind: z.enum(['all', 'works', 'worlds', 'chapters', 'characters', 'settings']).optional() },
    { readOnlyHint: true }),
  storyforge_workspace_update_metadata: tool(author, 'Edit the authorized work or world metadata',
    'Ask the author to confirm a new title and description for the authorized work or independent world draft. Use the owner’s updatedAt value from workspace_get.',
    { requestKey, expectedUpdatedAt: id, title: z.string().trim().min(1).max(200), description: z.string().trim().max(20_000) },
    { destructiveHint: true }),
  storyforge_workspace_create: tool(creation, 'Create a StoryForge workspace',
    'Ask the author to create an independent long novel, short novel or World Engine draft. Returns the real committed native workspace.',
    {
      requestKey, product: z.enum(['longform', 'short-novel', 'world-engine']), title: z.string().trim().min(1),
      description: z.string().trim().optional(),
      targetWordCount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),
    }),
  storyforge_project_import_backup: tool(imports, 'Import a full StoryForge JSON backup',
    'Ask the author to select a local backup inside StoryForge. The app previews it, confirms the import, and returns the workspace actually committed. Poll the returned operation.',
    { requestKey }),
  storyforge_project_import_original: tool(imports, 'Import a source manuscript as a new long novel',
    'Ask the author to select a local TXT or Markdown file. StoryForge previews its native chapter split and creates a new long novel with the original text, after confirmation.',
    { requestKey }),
  storyforge_project_import_world_package: tool(imports, 'Import a licensed world package as a new editable world',
    'Ask the author to select a native world sharing package. StoryForge checks its integrity and world-remix permission, then creates a separate draft with its original provenance after confirmation.',
    { requestKey }),
  storyforge_work_append_original: tool(author, 'Append a source manuscript to the authorized long novel',
    'Ask the author to choose a local TXT or Markdown file and confirm appending its original chapters as a new volume.',
    { requestKey }),
  storyforge_document_import_list: tool(workspace, 'List native document imports for the authorized long novel',
    'Read document sessions and their progress for this work. Use the session ID to inspect its frozen chunks.',
    { beforeSessionId: id.optional() }, { readOnlyHint: true }),
  storyforge_document_import_get: tool(workspace, 'Read the document import status and frozen ranges',
    'Read the native import report state and exact source hashes for a page of chunks. Source text and model output require separate disclosure.',
    { sessionId: id, offset }, { readOnlyHint: true }),
  storyforge_document_import_prepare: tool(author, 'Prepare a native document import with its original file',
    'Ask the author to select TXT, Markdown, CSV, PDF, DOCX or XLSX. Freeze the approved project or reference destination, original file and native parse ranges.',
    { requestKey, target: z.discriminatedUnion('kind', [
      z.strictObject({ kind: z.literal('project'), worldGroupId: id.optional() }),
      z.strictObject({ kind: z.literal('reference'), depth: z.enum(['quick', 'deep']).optional() }),
    ]) }),
  storyforge_document_import_parse_next: tool(author, 'Parse the next frozen document chunk',
    'Ask the author to send one previously unsent native chunk to the configured model. Returns the native candidate identity. Existing attempts never resend.',
    { requestKey, sessionId: id, chunkIndex: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), sourceTextHash: hash }),
  storyforge_document_import_candidate_read: tool(workspace, 'Read a specific document import candidate',
    'After author disclosure confirmation, return the exact named native candidate and its source hash as a JSON attachment.',
    { requestKey, sessionId: id, chunkIndex: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), candidateHash: hash }, { readOnlyHint: true }),
  storyforge_document_import_candidate_adopt: tool(author, 'Adopt a specific document import candidate',
    'Ask the author to adopt the exact native candidate. Return the committed chunk receipt and, for a completed reference import, the original Work-owned reference.',
    { requestKey, sessionId: id, chunkIndex: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), candidateHash: hash }, { destructiveHint: true }),
  storyforge_document_import_cancel: tool(author, 'Cancel a document import and retain its evidence',
    'Ask the author to cancel the original unfinished native session at the specified revision. Previously confirmed results and original evidence remain readable.',
    { requestKey, sessionId: id, expectedUpdatedAt: id }, { destructiveHint: true }),
  storyforge_document_import_report_export: tool(workspace, 'Export the completed native document import report',
    'After author disclosure approval, return the actual saved report of the specified completed import session.',
    { requestKey, sessionId: id, expectedUpdatedAt: id }, { readOnlyHint: true }),
  storyforge_document_import_original_export: tool(workspace, 'Export the archived original document',
    'After author approval, disclose the exact original stored for the specified native import session. Read the resulting binary attachment in chunks.',
    { requestKey, sessionId: id, expectedSha256: hash.optional() }, { readOnlyHint: true }),
  storyforge_document_reference_list: tool(workspace, 'List document references owned by the authorized long novel',
    'Read the reference catalog and related native session identities in the authorized work. Project reference notes and source texts remain private.',
    { afterReferenceId: id.optional() }, { readOnlyHint: true }),
  storyforge_project_export_backup: tool(workspace, 'Export the authorized workspace backup',
    'Request the native full-project JSON, which can contain private work. The author confirms this disclosure in StoryForge. Read the resulting attachment in chunks.',
    { requestKey }, { readOnlyHint: true }),
  storyforge_project_export_workspace_package: tool(workspace, 'Export the native StoryForge workspace package',
    'After author approval, export the native workspace package with its readable documents, per-file checksums and full recovery capsule.',
    { requestKey }, { readOnlyHint: true }),
  storyforge_work_export_text: tool(workspace, 'Export the current novel manuscript',
    'After author approval, use StoryForge’s native chapter order and renderer to export the authorized novel as Markdown or plain text.',
    { requestKey, format: z.enum(['markdown', 'text']) }, { readOnlyHint: true }),
  storyforge_work_chapter_list: tool(workspace, 'List chapters of the authorized novel',
    'Read saved chapter metadata in StoryForge’s canonical outline order. Use its revision hash to request the exact chapter.',
    { afterChapterId: id.optional() }, { readOnlyHint: true }),
  storyforge_work_chapter_read: tool(workspace, 'Read the exact saved chapter',
    'After author approval, read the chapter’s original HTML or its native Markdown or plain-text representation. The chapter revision must match.',
    { requestKey, chapterId: id, expectedRevision: hash, format: z.enum(['html', 'markdown', 'text']) }, { readOnlyHint: true }),
  storyforge_work_run_list: tool(workspace, 'List the authorized work’s creation runs',
    'Read durable authoring task states for the current work, newest run first. Continue with nextBeforeRunId.',
    { beforeRunId: id.optional() }, { readOnlyHint: true }),
  storyforge_work_run_get: tool(workspace, 'Read verified authoring run status',
    'Read the verified run projection, recent event types and terminal receipt for one authoring task of the current work.',
    { runId: id }, { readOnlyHint: true }),
  storyforge_work_world_preview: tool(workspace, 'Preview a novel’s native derivation into a world draft',
    'Read the exact saved novel revision and world derivation format for all confirmed semantic content.',
    {}, { readOnlyHint: true }),
  storyforge_work_world_derive: tool(author, 'Derive an independent world from the authorized novel',
    'After author approval, copy the exact previewed semantic content to a separate world and create its first frozen revision. The author may also request a local publication.',
    { requestKey, sourcePreviewHash: hash, targetName: z.string().trim().min(1).max(200).optional(), publish: z.boolean().optional() }),
  storyforge_work_release_list: tool(workspace, 'List published versions of the authorized work',
    'Find native published versions and available export formats for an authorized short novel, screenplay, comic or motion-drama work.',
    { beforeVersion: id.optional() }, { readOnlyHint: true }),
  storyforge_short_novel_release_preview: tool(workspace, 'Check the authorized short novel’s publication status',
    'Read native manuscript and review readiness, publication blockers and the exact preview hash for the current short novel.',
    {}, { readOnlyHint: true }),
  storyforge_short_novel_get: tool(workspace, 'Read the short novel’s native authoring state',
    'Read the current production phase, exact source hash, chapter identities, review issue status and pending candidate.',
    {}, { readOnlyHint: true }),
  storyforge_short_novel_candidate_generate: tool(author, 'Generate a registered short-novel candidate',
    'Ask the author to confirm the model, stage and exact saved source. Use chapterKey for chapter drafting and targeted rewriting, and supply an open issueKey for a rewrite. Poll the native run for a candidate.',
    { requestKey, stage: shortNovelStage, sourceHash: hash, authorInstruction: z.string().trim().max(10_000).optional(),
      chapterKey: z.string().regex(/^chapter-[1-9][0-9]{0,5}$/).optional(), issueKey: z.string().trim().min(1).max(256).optional() }),
  storyforge_short_novel_candidate_read: tool(workspace, 'Read the exact short-novel candidate',
    'After author approval, disclose the native structured candidate with its source and run evidence as a verified JSON attachment.',
    { requestKey, ...shortNovelCandidate }, { readOnlyHint: true }),
  storyforge_short_novel_candidate_adopt: tool(author, 'Adopt the exact unchanged short-novel candidate',
    'Ask the author to adopt a pending candidate through the native verification and write path. If author edits are present, review them in the short-novel workbench.',
    { requestKey, ...shortNovelCandidate }, { destructiveHint: true }),
  storyforge_short_novel_candidate_reject: tool(author, 'Reject the exact short-novel candidate',
    'Ask the author to reject the pending candidate and close its native run without applying it to the novel.',
    { requestKey, ...shortNovelCandidate }, { destructiveHint: true }),
  storyforge_short_novel_release_publish: tool(author, 'Publish the reviewed short novel locally',
    'Ask the author to publish the exact short novel shown in the latest readiness preview as an immutable local version.',
    { requestKey, previewHash: hash, label: z.string().trim().min(1).max(200).optional() }),
  storyforge_work_release_export: tool(workspace, 'Export a published StoryForge work',
    'After author approval, export the exact immutable work version using its native renderer or material bundle. Read the original bytes from the attachment.',
    { requestKey, ...release, format: releaseExportFormat }, { readOnlyHint: true }),
  storyforge_adaptation_source_options: tool(workspace, 'Find eligible novel chapters and outline nodes for adaptation',
    'Read StoryForge’s native source order in a granted novel. Continue with nextOffset.',
    { kind: z.enum(['chapters', 'outline']), offset }, { readOnlyHint: true }),
  storyforge_adaptation_source_preview: tool(workspace, 'Preview the exact adaptation source range',
    'Read the selected source coverage and verification hash for an authorized novel before creating a screenplay, comic or motion-drama adaptation.',
    { selection: adaptationSelection }, { readOnlyHint: true }),
  storyforge_adaptation_create: tool(author, 'Freeze the selected novel source and create an adaptation',
    'After author approval, create a separate screenplay, comic or motion-drama Work from the exact approved novel source. Omitted target settings use the native product defaults.',
    { requestKey, sourceHash: hash, selection: adaptationSelection, target: adaptationTarget, title: z.string().trim().min(1).max(200) }),
  storyforge_adaptation_get: tool(workspace, 'Read the authorized adaptation and its frozen source units',
    'Read the native adaptation revision and current source manifest, or page through its source unit metadata.',
    { offset }, { readOnlyHint: true }),
  storyforge_adaptation_source_read: tool(workspace, 'Read exact source evidence for the authorized adaptation',
    'Ask the author to disclose selected original source units, using the current exact manifest version and hash returned by adaptation_get.',
    { requestKey, manifestVersion: id, manifestHash: hash, sourceUnitKeys: z.array(z.string().regex(/^asu_[A-Za-z0-9_-]{8,64}$/)).min(1).max(64) },
    { readOnlyHint: true }),
  storyforge_product_catalog_list: tool(workspace, 'List StoryForge product entry permissions',
    'Read the native product catalog, source policies, preview states and whether each product can be entered in this StoryForge installation.',
    {}, { readOnlyHint: true }),
  storyforge_product_production_list: tool(workspace, 'List product productions for the authorized work',
    'Read the existing product-specific productions, optionally filtered by product type. Continue with nextBeforeProductionId.',
    { productType: productType.optional(), beforeProductionId: id.optional() }, { readOnlyHint: true }),
  storyforge_product_production_get: tool(workspace, 'Read native production and build status',
    'Read the current Brief, frozen-source and build evidence, recent command states and release pointer for one production of this work.',
    { productionId: id }, { readOnlyHint: true }),
  storyforge_product_production_control: tool(author, 'Control an existing StoryForge product production',
    'After author approval, pause, stop while retaining the build, archive, or restore the exact production revision. Poll the operation for the native receipt.',
    { requestKey, productionId: id, expectedStateRevision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
      action: z.enum(['pause', 'stop', 'archive', 'restore']) }, { destructiveHint: true }),
  storyforge_product_release_list: tool(workspace, 'List the authorized work’s immutable product releases',
    'Read published product release IDs and hashes. Continue with nextBeforeReleaseId.',
    { productType: productType.optional(), beforeReleaseId: id.optional() }, { readOnlyHint: true }),
  storyforge_product_release_export: tool(workspace, 'Export the exact published game package',
    'Ask the author to disclose this authored immutable product release and its native distribution media as a verified game package.',
    { requestKey, ...release }, { readOnlyHint: true }),
  storyforge_world_map_get: tool(workspace, 'Read the authorized world map',
    'List map nodes in the authorized workspace or read a specific node, its revision, native source and pending candidate. Supports both long-form and independent world workspaces.',
    { worldNodeId: id.optional(), afterNodeId: id.optional() }, { readOnlyHint: true }),
  storyforge_world_map_generate: tool(author, 'Generate a native world map candidate',
    'Ask the author to allow the registered StoryForge map run using its configured model and world sources. Generation returns a candidate and never adopts it automatically.',
    { requestKey, ...worldNode, expectedRevision: hash, mode: z.enum(['voronoi', 'atlas']) }),
  storyforge_world_map_adopt: tool(author, 'Adopt a world map candidate',
    'Ask the author to adopt this exact current-world candidate. Supply the run and candidate hash from world map readback. StoryForge checks source freshness and writes through adoption.',
    { requestKey, ...candidate }, { destructiveHint: true }),
  storyforge_world_map_reject: tool(author, 'Reject a world map candidate',
    'Ask the author to reject this exact pending candidate using the native world map run.',
    { requestKey, ...candidate }, { destructiveHint: true }),
  storyforge_world_map_export_native: tool(workspace, 'Export the saved native world map',
    'Export the saved map at the supplied revision with StoryForge’s native PNG renderer or read its exact saved configuration as JSON. Read the resulting attachment in chunks.',
    { requestKey, ...worldNode, expectedRevision: hash, format: z.enum(['png', 'json']) }, { readOnlyHint: true }),
  storyforge_world_map_atlas_describe: tool(workspace, 'Check the saved atlas and its adopted artwork',
    'Read the exact atlas terrain and the current local basemap state for the selected painting style and symbols.',
    atlasView, { readOnlyHint: true }),
  storyforge_world_map_atlas_png: tool(workspace, 'Render a styled atlas PNG from the saved map',
    'After author approval, use StoryForge’s atlas renderer with the selected geometry, painting style, symbols and overlays. Supply the exact art hash to include an adopted basemap. Omitting it renders the procedural original.',
    { requestKey, ...atlasView, layers: atlasLayers.optional(), textScale: z.number().min(1).max(1.8).optional(), artHash: hash.optional() },
    { readOnlyHint: true }),
  storyforge_world_map_basemap_export: tool(workspace, 'Export the atlas’s adopted basemap package',
    'Ask the author to disclose the original native basemap JSON for the exact adopted artwork. A stale package is unavailable for this terrain.',
    { requestKey, ...atlasView, artHash: hash }, { readOnlyHint: true }),
  storyforge_world_map_reference_import: tool(author, 'Import a reference layout for the exact saved map',
    'Ask the author to choose a native atlas layout JSON file and confirm the preview. Applies the reference only to the saved node and revision.',
    { requestKey, ...worldNode, expectedRevision: hash }, { destructiveHint: true }),
  storyforge_world_release_list: tool(workspace, 'List the world’s published versions',
    'List immutable published versions from the authorized independent world. Use a release ID and hash to browse resources.',
    { beforeVersion: id.optional() }, { readOnlyHint: true }),
  storyforge_world_release_describe: tool(workspace, 'Describe a frozen world release',
    'Read the selected release’s identity, source manifest and capabilities through StoryForge’s registered world gateway.',
    release, { readOnlyHint: true }),
  storyforge_world_release_search: tool(workspace, 'Find resources in a frozen world release',
    'Search or browse metadata in the selected immutable release using StoryForge’s native resource index. Continue with nextCursor.',
    { ...release, query: z.string().trim().max(500).optional(), cursor: z.string().min(1).max(4096).optional() }, { readOnlyHint: true }),
  storyforge_world_release_read: tool(workspace, 'Read a frozen world resource or original evidence',
    'Ask the author to disclose the resource or one original evidence item from the selected immutable version. Read the exact native bytes via the resulting attachment.',
    { requestKey, ...release, resourceKey: z.string().min(1).max(512), evidenceIndex: z.number().int().min(0).max(100_000).optional() },
    { readOnlyHint: true }),
  storyforge_world_revision_list: tool(workspace, 'List sealed revisions for the authorized world',
    'Read revision IDs and hashes for the independently owned world draft.',
    { beforeRevision: id.optional() }, { readOnlyHint: true }),
  storyforge_world_revision_preview: tool(workspace, 'Preview selected world sections for sealing',
    'Calculate the current native v3 world manifest hash and available capabilities without committing a revision.',
    { sections }, { readOnlyHint: true }),
  storyforge_world_revision_freeze: tool(author, 'Seal a world draft into an immutable revision',
    'Ask the author to seal the selected sections at the exact native manifest hash returned by the preview. New edits require a fresh preview.',
    { requestKey, sections, revisionHash: hash, label: z.string().trim().min(1), parentRevisionId: id.optional() }),
  storyforge_world_release_publish: tool(author, 'Publish a sealed revision in the local world catalog',
    'Ask the author to publish the exact sealed revision as a local immutable WorldRelease through StoryForge’s version workflow.',
    { requestKey, ...revision, label: z.string().trim().min(1).optional() }),
  storyforge_world_release_export_package: tool(workspace, 'Export an authored world sharing package',
    'Ask the author to approve the attribution, license and permitted uses of the exact local release. StoryForge returns its native semantic package as an attachment.',
    { requestKey, ...release, authorName: z.string().trim().min(1).max(500), attribution: z.string().trim().min(1).max(500).optional(),
      license: worldPackageLicense, allowedUses: worldPackageUses,
      contentWarnings: z.array(z.string().max(200)).max(12).optional() }, { readOnlyHint: true }),
  storyforge_world_source_attach: tool(author, 'Store a licensed package as a read-only world source',
    'Ask the author to select and confirm a native package for this world. StoryForge preserves the original package and its licensing declaration in the world’s source library.',
    { requestKey }),
  storyforge_world_source_list: tool(workspace, 'List verified package sources in the authorized world',
    'Read native source receipt identities, attribution and allowed uses. Continue with nextAfterReceiptId.',
    { afterReceiptId: id.optional() }, { readOnlyHint: true }),
  storyforge_world_source_export: tool(workspace, 'Export an exact stored world source declaration',
    'After author approval, export the original package of the chosen declaration. Its attribution, license and allowed uses stay part of the original file.',
    { requestKey, declarationHash: hash }, { readOnlyHint: true }),
  storyforge_operation_get: tool(MCP_GRANT_SCOPES, 'Read a StoryForge operation',
    'Read the actual operation state and any native workspace, run, candidate or attachment references permitted by this connection.',
    { operationId: opId }, { readOnlyHint: true }),
  storyforge_operation_cancel: tool(MCP_GRANT_SCOPES, 'Cancel a pending StoryForge operation',
    'Withdraw a pending author request. Returns the actual operation state when work or a commit has already started.',
    { operationId: opId }),
  storyforge_attachment_read: tool(workspace, 'Read bytes from a StoryForge attachment',
    'Read base64 bytes from an attachment issued to this connection. Follow nextOffset and verify the complete file against the reported SHA-256.',
    { attachmentId, offset: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER), length: z.number().int().min(1).max(49_152) },
    { readOnlyHint: true }),
})

export function listMcpTools(scope) {
  return Object.entries(registry).flatMap(([name, tool]) => {
    if (!tool.scopes.includes(scope)) return []
    const { title, description, inputSchema, annotations } = tool
    return [{ name, title, description, inputSchema, annotations }]
  })
}

export function parseMcpTool(scope, name, input) {
  if (!Object.hasOwn(registry, name) || !registry[name].scopes.includes(scope)) {
    return { ok: false, state: 'not_available', message: 'This action is unavailable to the current StoryForge connection.' }
  }
  const parsed = registry[name].schema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, state: 'invalid_input', message: 'Arguments do not match the published tool schema.' }
  }
  return { ok: true, name, args: parsed.data }
}
