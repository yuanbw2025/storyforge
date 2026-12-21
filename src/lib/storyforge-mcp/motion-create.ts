import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { assertMotionDramaTargetSpecV1 } from '../adaptation/contracts'
import { adaptationCreationTransactionTablesV1, createAdaptation } from '../adaptation/source-manifest'
import { defaultMotionTargetSpec } from '../adaptation/target-defaults'
import { db } from '../db/schema'
import { sha256BinaryV1 } from '../media/blob-store'
import { requireMotionDramaRootsV1 } from '../motion-drama/service'
import { createMotionNovelSourceV1, inspectMotionNovelSourceV1, readMotionNovelFileV1 } from '../motion-drama/source-novel'
import { assertCurrentProductEntryV1 } from '../product/product-catalog'
import { workspaceCreationTransactionTablesV1 } from '../workspace/create-workspace'
import { scopeTransactionTables } from '../workspace/scope'
import { assertMcpAuthorization, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Inline = McpToolArguments['storyforge_workspace_create_motion_drama']
type Creation = McpToolArguments['storyforge_workspace_create_motion_drama_from_file']

export function checkMotionCreationTarget(args: Creation) {
  assertCurrentProductEntryV1('independent.motion-drama')
  const targetSpec = { ...defaultMotionTargetSpec(), ...args.target }
  assertMotionDramaTargetSpecV1(targetSpec)
  return targetSpec
}

export function checkMotionCreationSource(source: Inline['source']) {
  try { return inspectMotionNovelSourceV1(source) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_0a6412cdd67c98cf767932a3', 'Provide a valid novel source.')) }
}

export async function prepareMcpMotionCreationFile(auth: McpAuthorization, file: File) {
  try {
    const source = await readMotionNovelFileV1(file, auth.signal)
    const digest = await sha256BinaryV1(await file.arrayBuffer())
    assertMcpAuthorization(auth)
    return { kind: 'motion-novel' as const, fileName: file.name, byteSize: file.size, digest, source,
      preview: { words: source.words, extractedText: source.text } }
  } catch (error) {
    assertMcpAuthorization(auth)
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_46c9bdb5e1a6daba737b9163', 'Choose a supported original novel file.'))
  }
}

export type PreparedMcpMotionNovel = Awaited<ReturnType<typeof prepareMcpMotionCreationFile>>

export async function recoverMcpMotionCreation(workspaceUid: string, workCode: string) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (!project?.id) return undefined
  const target = await db.works.where('[projectId+code]').equals([project.id, workCode]).first()
  if (!target?.id || target.kind !== 'motion-drama') return undefined
  const scope = { projectId: project.id, worldId: target.worldId, workId: target.id }
  const { adaptation, production, work } = await requireMotionDramaRootsV1(scope)
  const source = adaptation.sourceWorkId == null ? undefined : await db.works.get(adaptation.sourceWorkId)
  if (!source?.id || source.id === work.id || source.projectId !== project.id || source.worldId !== target.worldId
    || source.kind !== 'novel' || source.novelProfile !== 'short') return undefined
  return { workspaceUid, ...scope, workCode: work.code, title: work.title, sourceWorkId: source.id, sourceWorkCode: source.code,
    sourceTitle: source.title, adaptationId: adaptation.id, adaptationRevision: adaptation.revision, manifestVersion: adaptation.activeSourceManifestVersion,
    manifestHash: adaptation.activeSourceManifestHash, sourceCoverage: adaptation.sourceCoverage, productionId: production.id,
    productionRevision: production.revision, targetSpec: adaptation.targetSpec, path: `/motion/source?work=${scope.workId}` }
}

export async function createMcpMotionWorkspace(auth: McpAuthorization, args: Creation, sourceInput: Inline['source'], workspaceUid: string, workCode: string) {
  assertMcpAuthorization(auth)
  const targetSpec = checkMotionCreationTarget(args)
  const source = checkMotionCreationSource(sourceInput)
  const tables = scopeTransactionTables(...workspaceCreationTransactionTablesV1(), ...adaptationCreationTransactionTablesV1())
  const created = await db.transaction('rw', tables, async transaction => {
    guardMcpTransaction(auth, transaction)
    assertMcpAuthorization(auth)
    if (await db.projects.where('workspaceUid').equals(workspaceUid).count()) throw mcpUnavailable()
    const original = await createMotionNovelSourceV1({ title: args.title, source, workspaceUid })
    const motion = await createAdaptation({ sourceScope: original.scope, sourceWorkId: original.scope.workId,
      medium: 'motion-drama', title: args.title, sourceSelection: { mode: 'entire-work' }, targetSpec }, { targetWorkCode: workCode })
    assertMcpAuthorization(auth)
    if (motion.adaptation.sourceCoverage !== (source.mode === 'premise' ? 'outline-only' : 'full-text')) {
      throw new ProjectCopyError('/source_445c20932911df267464340e', 'The approved novel source could not be frozen for the new motion-drama work.')
    }
    return motion.scope
  })
  const outcome = await recoverMcpMotionCreation(workspaceUid, workCode)
  if (!outcome || outcome.projectId !== created.projectId || outcome.workId !== created.workId) throw new ProjectCopyError('/source_d4dc8041ffc5ecb6235a51a1', 'The created motion-drama work could not be verified.')
  return outcome
}
