import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { authorWorldQueryPageV1, bindWorldQueryResourcesV1, closeWorldQueryAccessV1, openAuthorWorldQueryAccessV1,
  queryWorldReleaseV1, readWorldQueryOriginalsV1 } from '../context-gateway/world-query-client'
import { WorldQueryErrorV1 } from '../context-gateway/world-query-contract'
import type { ContextResourceKind } from '../registry/types'
import type { WorldQueryAccessV1 } from '../types/world-query'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { requireMcpWorldPublication } from './world-release'

type Options = McpToolArguments['storyforge_world_narrative_query_options']
type Query = McpToolArguments['storyforge_world_narrative_query']
type Read = McpToolArguments['storyforge_world_narrative_query_read']
type QueryTarget = Pick<Query, 'releaseId' | 'releaseHash' | 'projection'>
type QueryRequest = QueryTarget & Pick<Query, 'filters'>
const optionKinds: readonly ContextResourceKind[] = ['character', 'location', 'codex-entry', 'world', 'story-arc']

export async function prepareMcpNarrativeQuery(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: QueryRequest) {
  assertMcpAuthorization(auth)
  if (!import.meta.env.DEV || !auth.narrativePreview) throw mcpUnavailable()
  const release = await requireMcpWorldPublication(owner, auth, input)
  if (release.formatVersion !== 4) throw mcpUnavailable()
  if (input.projection.kind === 'character' && input.filters?.time) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_268a6965c053325bf51a1442', 'A character query uses the knowledge cutoff in its projection.'))
  }
  return release
}

async function withNarrativeAccess<T>(owner: WorkspaceOwnershipResolution, auth: McpAuthorization,
  input: QueryRequest, read: (access: WorldQueryAccessV1) => Promise<T>) {
  await prepareMcpNarrativeQuery(owner, auth, input)
  const { projection } = input
  const character = projection.kind === 'character' ? projection : undefined
  let access: WorldQueryAccessV1 | undefined
  try {
    access = await openAuthorWorldQueryAccessV1({
      scope: { projectId: owner.scope.projectId, worldId: owner.scope.worldId },
      localReleaseRecordId: input.releaseId,
      view: projection.kind,
      perspective: character ? { kind: 'character', characterKey: character.characterKey } : { kind: 'author' },
      knowledgeThrough: character ? { kind: 'tick', timelineKey: character.timelineKey, value: character.tick } : null,
      disclosedThrough: null,
    })
    if (access.scope.worldReleaseHash !== input.releaseHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_60a1722396f3e2250f45db84', 'Select the exact frozen World release again.'))
    }
    assertMcpAuthorization(auth)
    return await read(access)
  } catch (error) {
    if (!(error instanceof WorldQueryErrorV1)) throw error
    if (error.code === 'stale' || error.code === 'cursor') {
      throw new McpActionError('conflict', new ProjectCopyText('/source_35d278ea780c8a7587ab0e2b', 'The frozen World release or query conditions changed. Read the current result again.'))
    }
    throw mcpUnavailable()
  } finally {
    if (access) await closeWorldQueryAccessV1(access)
  }
}

export async function listMcpNarrativeQueryOptions(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: Options) {
  return withNarrativeAccess(owner, auth, input, async access => {
    const provider = await bindWorldQueryResourcesV1(access)
    const page = await provider.listMetadata({ scope: access.scope, kinds: input.kind ? [input.kind] : [...optionKinds],
      limit: 50, cursor: input.cursor })
    return {
      releaseRef: access.reference.referenceHash, scopeFingerprint: access.scopeFingerprint,
      timelines: access.capabilities.timeChoices?.timelines ?? [], nextCursor: page.nextCursor,
      options: page.items.flatMap(item => item.worldSemantic
        ? [{ semanticId: item.worldSemantic.resourceCoordinate, kind: item.kind, title: item.title }] : []),
    }
  })
}

export async function runMcpNarrativeQuery(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: Query) {
  return withNarrativeAccess(owner, auth, input, async access => {
    const result = await queryWorldReleaseV1(access, authorWorldQueryPageV1(access, input.filters ?? {}))
    return { ...result, scopeFingerprint: access.scopeFingerprint }
  })
}

export async function readMcpNarrativeQueryOriginals(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: Read) {
  return withNarrativeAccess(owner, auth, input, async access => {
    if (access.scopeFingerprint !== input.scopeFingerprint) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_1bd22ad4606824698ec10900', 'Use the original result and its exact World narrative projection.'))
    }
    const originals = await readWorldQueryOriginalsV1(access, input)
    const readback = { releaseId: input.releaseId, releaseHash: input.releaseHash, releaseRef: access.reference.referenceHash,
      scopeFingerprint: access.scopeFingerprint, semanticId: input.semanticId, revisionHash: input.revisionHash }
    return { ...readback, contentHashes: originals.map(item => item.contentHash),
      blob: new Blob([JSON.stringify({ ...readback, originals })], { type: 'application/json;charset=utf-8' }) }
  })
}
