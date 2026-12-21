import { ProjectCopyText } from '../../i18n/project-copy-value'
import { selectAIGenerationSession, useAIGenerationSessionStore } from '../../stores/ai-generation-session'
import { generateGeographyConceptPreview, geographyConceptPreviewSvg, geographyConceptSessionKey, prepareGeographyConceptPrompt } from '../agent/geography-concept-preview'
import { hashCanonicalValue } from '../agent/run/hash'
import { buildImageMapPrompt } from '../ai/adapters/geography-adapter'
import { parseGeographyLocationsV1 } from '../authoring/geography-tree'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readGeographySource } from './geography'
import { hashMcpModelConfig } from './model'
import { worldMapMcpPath } from './world-map'

type Owner = WorkspaceOwnershipResolution
type GeographySource = Awaited<ReturnType<typeof readGeographySource>>
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_5136b120a640af289de5113c', 'The native geography, prompt, or map preview changed. Read its current revision.'))

function locationsOf(source: GeographySource) {
  try { return parseGeographyLocationsV1(source.row?.locations ?? '[]') }
  catch { throw new McpActionError('conflict', new ProjectCopyText('/source_8b301bd4fcb5b66e7c5c7f1f', 'The existing geography has invalid locations. Repair the native record before generating a map.')) }
}

function sessionKey(owner: Owner, worldGroupId: number | null) {
  return geographyConceptSessionKey(owner.scope, owner.project.workspaceUid, worldGroupId)
}

function readConceptSession(owner: Owner, worldGroupId: number | null) {
  return selectAIGenerationSession(sessionKey(owner, worldGroupId))(useAIGenerationSessionStore.getState())
}

async function conceptInput(owner: Owner, source: GeographySource, locations: ReturnType<typeof locationsOf>) {
  const prompt = await prepareGeographyConceptPrompt(owner.scope, source.target.worldGroupId, source.row?.overview ?? '', locations)
  return { ...prompt, revision: await hashCanonicalValue({ geographyRevision: source.revision, ...prompt }) }
}

async function imagePromptInput(owner: Owner, source: GeographySource, locations: ReturnType<typeof locationsOf>) {
  const text = buildImageMapPrompt(owner.work.title, source.row?.overview ?? '', locations)
  return { text, revision: await hashCanonicalValue({ geographyRevision: source.revision, title: owner.work.title, text }) }
}

async function readConceptSvg(owner: Owner, auth: McpAuthorization, worldGroupId: number | null) {
  const session = readConceptSession(owner, worldGroupId)
  if (session.isStreaming || session.error || !session.output) return
  const svg = geographyConceptPreviewSvg(session.output)
  if (!svg) return
  const file = new Blob([svg], { type: 'image/svg+xml' })
  return { file, sha256: await hashMcpFile(file, auth.signal), operationId: session.operation }
}

export async function getMcpGeographyPreview(owner: Owner, auth: McpAuthorization, worldGroupId: number | null) {
  const source = await readGeographySource(owner, worldGroupId)
  const locations = locationsOf(source)
  const concept = locations.length ? await conceptInput(owner, source, locations) : null
  const imagePrompt = locations.length ? await imagePromptInput(owner, source, locations) : null
  const session = readConceptSession(owner, worldGroupId)
  const svg = await readConceptSvg(owner, auth, worldGroupId)
  return { ...source.target, path: worldMapMcpPath(owner, 'geography'), locationCount: locations.length,
    conceptRevision: concept?.revision ?? null, imagePromptRevision: imagePrompt?.revision ?? null,
    preview: { state: svg ? 'ready' : session.isStreaming ? 'running' : session.error ? 'failed' : 'empty',
      ...(svg && { sha256: svg.sha256, size: svg.file.size }) },
  }
}

export async function prepareMcpGeographyConcept(owner: Owner, worldGroupId: number | null, expectedRevision: string) {
  const source = await readGeographySource(owner, worldGroupId)
  const locations = locationsOf(source)
  if (!locations.length) throw mcpUnavailable()
  const concept = await conceptInput(owner, source, locations)
  if (concept.revision !== expectedRevision) throw changed()
  if (readConceptSession(owner, worldGroupId).isStreaming) throw new McpActionError('conflict', new ProjectCopyText('/source_db5e3ad43b161e29d66b6b27', 'A native concept map is already running for this target.'))
  return { concept, review: { kind: 'generate' as const, title: source.title, groupName: source.target.groupName,
    locationCount: locations.length, revision: concept.revision } }
}

export async function generateMcpGeographyConcept(owner: Owner, auth: McpAuthorization, operationId: string,
  worldGroupId: number | null, expectedRevision: string, approvedModelHash: string | undefined) {
  const { concept } = await prepareMcpGeographyConcept(owner, worldGroupId, expectedRevision)
  await assertWorkspaceCommitAuthority(auth)
  const svg = await generateGeographyConceptPreview(owner.scope, sessionKey(owner, worldGroupId), concept.messages, {
    operationId, signal: auth.signal,
    beforeDispatch: async config => {
      if (await hashMcpModelConfig(config) !== approvedModelHash) throw new McpActionError('conflict', new ProjectCopyText('/source_f226e0285a877b374a3b6bc7', 'The concept map model changed before dispatch.'))
      const currentOwner = await readAuthorizedWorkspace(auth)
      const current = await readGeographySource(currentOwner, worldGroupId)
      if ((await conceptInput(currentOwner, current, locationsOf(current))).revision !== expectedRevision) throw changed()
      await assertWorkspaceCommitAuthority(auth)
    },
    beforePreview: () => assertWorkspaceCommitAuthority(auth),
  })
  const file = new Blob([svg], { type: 'image/svg+xml' })
  return { worldId: owner.scope.worldId, worldGroupId, sourceRevision: expectedRevision, path: worldMapMcpPath(owner, 'geography'),
    sha256: await hashMcpFile(file, auth.signal), size: file.size }
}

export async function recoverMcpGeographyConcept(owner: Owner, auth: McpAuthorization, operationId: string,
  target: { worldGroupId: number | null; sourceRevision: string }) {
  await readGeographySource(owner, target.worldGroupId)
  const svg = await readConceptSvg(owner, auth, target.worldGroupId)
  if (!svg || svg.operationId !== operationId) return
  return { worldId: owner.scope.worldId, ...target, path: worldMapMcpPath(owner, 'geography'), sha256: svg.sha256, size: svg.file.size }
}

export async function readMcpGeographySvg(owner: Owner, auth: McpAuthorization, worldGroupId: number | null, sha256: string) {
  const source = await readGeographySource(owner, worldGroupId)
  const svg = await readConceptSvg(owner, auth, worldGroupId)
  if (!svg || svg.sha256 !== sha256) throw changed()
  return { ...svg, review: { kind: 'svg' as const, title: source.title, groupName: source.target.groupName, size: svg.file.size, sha256 } }
}

export async function readMcpMapImagePrompt(owner: Owner, worldGroupId: number | null, expectedRevision: string) {
  const source = await readGeographySource(owner, worldGroupId)
  const locations = locationsOf(source)
  if (!locations.length) throw mcpUnavailable()
  const prompt = await imagePromptInput(owner, source, locations)
  if (prompt.revision !== expectedRevision) throw changed()
  const file = new Blob([prompt.text], { type: 'text/plain;charset=utf-8' })
  return { file, review: { kind: 'image-prompt' as const, title: source.title, groupName: source.target.groupName,
    revision: prompt.revision, locationCount: locations.length, size: file.size } }
}

export type McpGeographyPreviewReview = Awaited<ReturnType<typeof prepareMcpGeographyConcept>>['review']
  | Awaited<ReturnType<typeof readMcpGeographySvg>>['review'] | Awaited<ReturnType<typeof readMcpMapImagePrompt>>['review']
