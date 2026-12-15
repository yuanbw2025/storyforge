import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { assertProductBuildArtifactContentHashV1, readAcceptedBuildArtifacts } from '../product-production/artifact-store'
import { parseProductProductionBriefV3, parseTextAdventureContentRevisionV1 } from '../product-production/contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { parseProductProductionPlanV3 } from '../product-production/plan'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import { listTextAdventureMediaAssetsV1, reviseTextAdventureContentV1 } from '../product-production/service'
import { assertStableMediaBindings, canReviseTextContentBuildV1, isTextContentRevisionKeyV1,
  parseTextAdventureRevisionFileV1, TEXT_ADVENTURE_REVISION_FILE_MAX_BYTES } from '../product-production/text-content-revision'
import { validateTextContentRevisionAuthorityV1, verifiedTextRevisionVisualCarryTaskKeysV1 } from '../product-production/text-content-revision-authority'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpAdventureAuthorBuild } from './adventure-author-review'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type Revise = McpToolArguments['storyforge_adventure_author_content_revise']
const changed = () => new McpActionError('conflict', 'Review the exact current Text Adventure artifacts and retained images before revising them.')

export async function checkMcpAdventureContentRevisionBase(owner: Owner, input: Revise) {
  const { production, build } = await readMcpAdventureAuthorBuild(owner, input)
  if (production.stateRevision !== input.expectedStateRevision || !canReviseTextContentBuildV1(production, build)) throw changed()
  return { production, build }
}

export async function previewMcpAdventureContentRevision(owner: Owner, input: Revise, selected?: NonNullable<Revise['revisions']>) {
  if (input.revisions && input.expectedFileSha256) throw new McpActionError('invalid_input', 'Choose inline edits or an author-selected revision file.')
  const requested = selected ?? input.revisions
  if (!requested?.length) throw new McpActionError('invalid_input', 'Select the native revision file before approving the change.')
  const { production, build } = await checkMcpAdventureContentRevisionBase(owner, input)
  const lookup = { scope: owner.scope, buildId: input.buildId }
  const rows = (await readAcceptedBuildArtifacts(lookup)).filter(row => row.controlEpoch === build.controlEpoch)
  const byKey = new Map(rows.map(row => [row.artifactKey, row]))
  if (byKey.size !== rows.length || new Set(requested.map(row => row.artifactKey)).size !== requested.length) throw changed()
  const selections = await Promise.all(requested.map(async value => {
    if (!isTextContentRevisionKeyV1(value.artifactKey)) throw mcpUnavailable()
    let revision
    try { revision = parseTextAdventureContentRevisionV1(value) }
    catch { throw new McpActionError('invalid_input', 'Each revised artifact requires valid native text content JSON and a revision note.') }
    const row = byKey.get(value.artifactKey)
    if (!row || row.blobObjectId != null || row.version !== revision.expectedArtifactVersion || row.contentHash !== revision.expectedArtifactHash
      || !await assertRecordInScope(owner.scope, 'productBuildArtifacts', row, { owner: 'work' })) throw changed()
    await assertProductBuildArtifactContentHashV1(row).catch(() => { throw changed() })
    const previous = JSON.parse(row.payloadJson)
    const proposed = JSON.parse(revision.authorDraftJson)
    if (!revision.artifactKey.startsWith('content.quest-script.')) {
      try { assertStableMediaBindings(previous, proposed) }
      catch { throw new McpActionError('invalid_input', 'This edit changes scene, speaker, choice or illustration bindings. Use native content and visual evolution.') }
    }
    if (canonicalProductProductionJsonV2(previous) === canonicalProductProductionJsonV2(proposed)) return undefined
    return { revision, proposedHash: await hashProductProductionValueV2(proposed) }
  }))
  const changes = selections.filter(item => item !== undefined)
  if (!changes.length) throw new McpActionError('invalid_input', 'No native Text Adventure content changed.')
  const images = rows.filter(row => row.kind === 'image')
  const media = (await listTextAdventureMediaAssetsV1(lookup)).filter(asset => byKey.get(asset.artifactKey)?.version === asset.version)
  if (media.length !== images.length) throw changed()
  const revisions = changes.map(item => item.revision)
  const reviewed = await hashProductProductionValueV2({ build, expectedStateRevision: production.stateRevision, revisions, images })
  return { revisions, media, reviewed, review: { title: production.title, buildNumber: build.buildNumber,
    images: images.map(({ artifactKey, contentHash }) => ({ artifactKey, contentHash })), changes } }
}

export type AdventureContentRevisionConsent = Awaited<ReturnType<typeof previewMcpAdventureContentRevision>>['review']

export async function prepareMcpAdventureContentRevisionFile(owner: Owner, input: Revise, file: File, signal: AbortSignal) {
  const { build } = await checkMcpAdventureContentRevisionBase(owner, input)
  if (!file.name.trim() || file.name.length > 500 || !file.size || file.size > TEXT_ADVENTURE_REVISION_FILE_MAX_BYTES) {
    throw new McpActionError('invalid_input', 'Select a named native revision JSON file within the Text Adventure size limit.')
  }
  const [text, digest] = await Promise.all([file.text(), hashMcpFile(file, signal)])
  if (input.expectedFileSha256 && input.expectedFileSha256 !== digest) throw changed()
  let revisions
  try { revisions = parseTextAdventureRevisionFileV1(text, build.buildNumber) }
  catch { throw new McpActionError('invalid_input', 'Select a valid native revision file for this exact Text Adventure Build.') }
  const { review, reviewed } = await previewMcpAdventureContentRevision(owner, input, revisions)
  return { kind: 'adventure-content-revision' as const, fileName: file.name, byteSize: file.size, digest, reviewed, revisions, preview: review }
}

export type PreparedMcpAdventureContentRevision = Awaited<ReturnType<typeof prepareMcpAdventureContentRevisionFile>>

export async function recoverMcpAdventureContentRevision(owner: Owner, productionId: number, operationId: string) {
  if ((await requireMcpProduction(owner, productionId)).productType !== 'text-adventure') throw mcpUnavailable()
  const receipt = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!receipt || receipt.type !== 'revise-text-content' || receipt.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', receipt, { owner: 'work' })) return undefined
  const { buildId, buildNumber, parentBuildNumber, authorRevisionHashes, retainedImages, planHash } = JSON.parse(receipt.resultJson)
  if (!Number.isSafeInteger(buildId) || !authorRevisionHashes || !Array.isArray(retainedImages)) return undefined
  const { build } = await readMcpAdventureAuthorBuild(owner, { productionId, buildId })
  const brief = await db.productProductionBriefs.where('[productionId+revision]').equals([productionId, build.briefRevision]).first()
  if (build.buildNumber !== buildNumber || build.parentBuildNumber !== parentBuildNumber || brief?.briefHash !== build.briefHash
    || !await assertRecordInScope(owner.scope, 'productProductionBriefs', brief, { owner: 'work' })) return undefined
  const plan = parseProductProductionPlanV3(build.planJson, parseProductProductionBriefV3(brief.briefJson), build.briefHash)
  const tasks = plan.tasks.filter(task => task.authorRevision?.commandId === operationId)
  if (!tasks.length || tasks.length !== Object.keys(authorRevisionHashes).length) return undefined
  for (const task of tasks) if (!await validateTextContentRevisionAuthorityV1(owner.scope, build, task)) return undefined
  if (retainedImages.length > 0 && (await verifiedTextRevisionVisualCarryTaskKeysV1({
    scope: owner.scope, buildId, previousControlEpoch: build.controlEpoch, tasks: plan.tasks,
  })).size === 0) return undefined
  return { productionId, commandId: operationId, buildId, buildNumber, parentBuildNumber, planHash, authorRevisionHashes, retainedImages }
}

export async function applyMcpAdventureContentRevision(owner: Owner, auth: McpAuthorization,
  input: Revise, operationId: string, approvedRevision: string, file?: PreparedMcpAdventureContentRevision) {
  const { revisions, media, reviewed } = await previewMcpAdventureContentRevision(owner, input, file?.revisions)
  if (reviewed !== approvedRevision) throw changed()
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['text-adventure'])
  if (details.build?.id !== input.buildId || details.production.stateRevision !== input.expectedStateRevision) throw changed()
  const result = await reviseTextAdventureContentV1({ scope: owner.scope, details, revisions, assets: media,
    commandId: operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await recoverMcpAdventureContentRevision(await readAuthorizedWorkspace(auth), input.productionId, operationId)
  if (!actual || actual.buildNumber !== result.buildNumber) throw Error('The native Text Adventure content revision could not be verified.')
  return actual
}
