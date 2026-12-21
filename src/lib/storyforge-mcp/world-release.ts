import { getLang } from '../../i18n'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { openWorldReleaseAuthorBrowserV1, openWorldReleaseV1, WORLD_RELEASE_RESOURCE_PROVIDER_V1 } from '../context-gateway/world-release-provider'
import { bindWorldQueryResourcesV1, closeWorldQueryAccessV1, describeWorldQueryAccessV1 } from '../context-gateway/world-query-client'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1, productCatalogIdForProductionV1 } from '../product/product-catalog'
import { parseProductProductionHandoffV1, worldProductionHandoffPathV1 } from '../product-production/handoff'
import {
  createWorldRevision, diffWorldRevisions, previewWorldRevisionV3,
  listWorldAuthorPublicationsV1, listWorldRevisions, publishWorldRevision,
  readWorldAuthorPublicationV1, readWorldRevisionPublicationCandidateV1, WORLD_RELEASE_SECTIONS, worldReleaseSectionTables, WorldReleaseConflictError,
} from '../world-engine/releases'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

interface ReleaseInput {
  releaseId: number
  releaseHash: string
}

export function assertWorldDraft(owner: WorkspaceOwnershipResolution) {
  if (owner.project.workspacePurpose !== 'world-engine' || owner.world.identityKind !== 'world-draft') {
    throw mcpUnavailable()
  }
}

function worldOutletPath(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, releaseId?: number) {
  return '/world/outlet?project=' + owner.scope.projectId + (releaseId ? '&release=' + releaseId : '')
    + (auth.narrativePreview ? '&narrative-preview=1' : '')
}

function ensureFrozenHash(actual: string | undefined, expected: string) {
  if (actual !== expected) throw new McpActionError('conflict', new ProjectCopyText('/source_6906abbade6fdb298611cf5a', 'Select the exact published world release and its content hash.'))
}

export async function requireMcpWorldPublication(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: ReleaseInput) {
  assertWorldDraft(owner)
  const publication = await readWorldAuthorPublicationV1(owner.scope, input.releaseId).catch(() => { throw mcpUnavailable() })
  if (!publication || (publication.formatVersion === 4 && !auth.narrativePreview)) throw mcpUnavailable()
  ensureFrozenHash(publication.contentHash, input.releaseHash)
  return publication
}

export async function prepareMcpWorldProductHandoff(owner: WorkspaceOwnershipResolution, auth: McpAuthorization,
  input: McpToolArguments['storyforge_world_release_open_product'],
) {
  const publication = await requireMcpWorldPublication(owner, auth, input)
  const destination = evaluateCurrentProductEntryV1(productCatalogIdForProductionV1(input.productType), getLang())
  if (!destination.enterable) throw mcpUnavailable()
  const handoff = parseProductProductionHandoffV1({ schema: 'storyforge.product-production-handoff', version: 1,
    productType: input.productType, worldReleaseId: input.releaseId, worldContentHash: input.releaseHash })
  return { handoff, path: worldProductionHandoffPathV1(handoff), productLabel: destination.entry.label,
    releaseLabel: publication.label, releaseVersion: publication.version }
}

async function openMcpWorldRelease(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: ReleaseInput) {
  await requireMcpWorldPublication(owner, auth, input)
  const exact = {
    localReleaseRecordId: input.releaseId,
    expectedProjectId: owner.scope.projectId,
    expectedWorldId: owner.scope.worldId,
  }
  const opened = auth.narrativePreview
    ? await openWorldReleaseAuthorBrowserV1(exact).catch(() => { throw mcpUnavailable() })
    : { version: 3 as const, opened: await openWorldReleaseV1(exact).catch(() => { throw mcpUnavailable() }) }
  if (opened.version === 3) {
    ensureFrozenHash(opened.opened.scope.worldReleaseHash, input.releaseHash)
    return { ...opened.opened, provider: WORLD_RELEASE_RESOURCE_PROVIDER_V1, close: async () => {} }
  }
  const access = opened.access
  const close = () => closeWorldQueryAccessV1(access)
  try {
    ensureFrozenHash(access.scope.worldReleaseHash, input.releaseHash)
    const provider = await bindWorldQueryResourcesV1(access)
    const description = await describeWorldQueryAccessV1(access)
    return { scope: access.scope, provider, description: { ...description, capabilities: access.capabilities }, close }
  } catch (error) {
    await close()
    throw error
  }
}

export async function listMcpWorldReleases(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, beforeVersion?: number) {
  assertWorldDraft(owner)
  const visible = await listWorldAuthorPublicationsV1(owner.scope, { beforeVersion, includeNarrativePreview: auth.narrativePreview, limit: 31 })
  const page = visible.slice(0, 30)
  return {
    path: worldOutletPath(owner, auth),
    releases: page.map(row => ({
      releaseId: row.id, releaseHash: row.contentHash, releaseUid: row.releaseUid,
      version: row.version, label: row.label, createdAt: row.createdAt,
    })),
    nextBeforeVersion: page.length < visible.length ? page[page.length - 1]?.version : null,
  }
}

export async function describeMcpWorldRelease(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: ReleaseInput) {
  const release = await openMcpWorldRelease(owner, auth, input)
  try {
    return { ...release.description, path: worldOutletPath(owner, auth, input.releaseId) }
  } finally { await release.close() }
}

export async function searchMcpWorldRelease(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: ReleaseInput & {
  query?: string
  cursor?: string
}) {
  const { scope, provider, close } = await openMcpWorldRelease(owner, auth, input)
  try {
    const options = { scope, cursor: input.cursor, limit: 20 }
    const page = input.query ? await provider.searchMetadata({ ...options, query: input.query }) : await provider.listMetadata(options)
    return {
      nextCursor: page.nextCursor, scopeFingerprint: page.scopeFingerprint,
      items: page.items.map(item => ({
        key: item.resourceKey, kind: item.kind, title: item.title, summary: item.shortSummary,
        contentHash: item.contentHash, evidenceCount: item.sourceRefs.length,
      })),
    }
  } finally { await close() }
}

export async function readMcpWorldRelease(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: ReleaseInput & {
  resourceKey: string
  evidenceIndex?: number
}) {
  const { scope, provider, close } = await openMcpWorldRelease(owner, auth, input)
  try {
    const request = { scope, resourceKey: input.resourceKey, maxTokens: 100_000 }
    const resource = await provider.read({ ...request, depth: 'full' }).catch(() => { throw mcpUnavailable() })
    if (input.evidenceIndex === undefined) {
      return { content: resource.content, contentHash: resource.contentHash, evidenceCount: resource.sourceRefs.length }
    }
    const sourceRef = resource.sourceRefs[input.evidenceIndex]
    if (!sourceRef) throw mcpUnavailable()
    const evidence = await provider.readOriginal({ ...request, sourceRef }).catch(() => { throw mcpUnavailable() })
    return { content: evidence.content, contentHash: evidence.contentHash, evidenceIndex: input.evidenceIndex }
  } finally { await close() }
}

function revisionMetadata(row: Awaited<ReturnType<typeof createWorldRevision>>) {
  return {
    revisionId: row.id, revision: row.revision, revisionHash: row.contentHash,
    parentRevisionId: row.parentRevisionId, label: row.label, createdAt: row.createdAt,
  }
}

export async function listMcpWorldRevisions(owner: WorkspaceOwnershipResolution, beforeRevision?: number) {
  assertWorldDraft(owner)
  const revisions = await listWorldRevisions(owner.scope)
  const visible = revisions.filter(row => row.publicationOrigin?.kind !== 'reference-cache' && row.revision < (beforeRevision ?? Infinity))
  const page = visible.slice(0, 30)
  return {
    revisions: page.map(revisionMetadata),
    nextBeforeRevision: visible.length > page.length ? page[page.length - 1]?.revision : null,
  }
}

export async function compareMcpWorldRevisions(owner: WorkspaceOwnershipResolution, auth: McpAuthorization,
  { before, after }: McpToolArguments['storyforge_world_revision_compare'],
) {
  const changes = await db.transaction('r', scopeTransactionTables(db.worldRevisions), async () => {
    await Promise.all([checkMcpWorldRevision(owner, auth, before), checkMcpWorldRevision(owner, auth, after)])
    return diffWorldRevisions(before.revisionId, after.revisionId)
  })
  return { before, after, ...changes, path: '/world/versions?project=' + owner.scope.projectId }
}

function releaseSelection(args: McpToolArguments['storyforge_world_revision_preview']) {
  const sections = args.sections ?? WORLD_RELEASE_SECTIONS.map(entry => entry.key)
  return { sections, selectedTables: [...new Set(sections.flatMap(section => worldReleaseSectionTables(section)))] }
}

export async function previewMcpWorldRevision(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_world_revision_preview']) {
  assertWorldDraft(owner)
  const { sections, selectedTables } = releaseSelection(args)
  return { ...await previewWorldRevisionV3({ scope: owner.scope, selectedTables }), sections }
}

export async function checkMcpWorldRevision(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: { revisionId: number; revisionHash: string },
) {
  assertWorldDraft(owner)
  const revision = await readWorldRevisionPublicationCandidateV1(owner.scope, input.revisionId)
  if (!revision) throw mcpUnavailable()
  if (!auth.narrativePreview && revision.formatVersion === 4) throw mcpUnavailable()
  if (revision.contentHash !== input.revisionHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_34b0945a37ba36c3d511d51c', 'Select the exact sealed world revision and its content hash.'))
  }
  return revision
}

export async function freezeMcpWorldRevision(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: McpToolArguments['storyforge_world_revision_freeze'],
) {
  assertWorldDraft(owner)
  const { selectedTables } = releaseSelection(input)
  try {
    const row = await createWorldRevision({
      scope: owner.scope, label: input.label, selectedTables, parentRevisionId: input.parentRevisionId,
      expectedContentHash: input.revisionHash, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    })
    return { ...revisionMetadata(row), path: '/world/versions?project=' + owner.scope.projectId }
  } catch (error) {
    if (error instanceof WorldReleaseConflictError) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_0ce398af80e8c27ce751973e', 'The world draft changed. Preview it again before requesting a seal.'))
    }
    throw error
  }
}

export async function publishMcpWorldRevision(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: McpToolArguments['storyforge_world_release_publish'],
) {
  await checkMcpWorldRevision(owner, auth, input)
  const row = await publishWorldRevision(input.revisionId, input.label, {
    expectedContentHash: input.revisionHash, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
  })
  return {
    releaseId: row.id, releaseHash: row.contentHash, releaseUid: row.releaseUid, version: row.version, label: row.label,
    path: worldOutletPath(owner, auth, row.id),
  }
}
