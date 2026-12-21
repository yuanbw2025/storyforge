import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify } from '../agent/run/hash'
import type { AvgAuthoringDraftV1 } from '../avg/authoring-contract'
import { readAvgDraftV1 } from '../avg/draft-service'
import { importAvgMediaForAssemblyV1, listAvgDraftMediaV1, readAvgDraftMediaAssetByKeyV1, readAvgDraftMediaV1 } from '../avg/editor-service'
import { assertAvgMediaBytesV1, resolveAvgAuthorMediaFileTypeV1 } from '../avg/media-import-contract'
import { db } from '../db/schema'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import { hashMcpFile, productMediaFilename } from './attachments'
import { readMcpAvgMediaDraft } from './avg-authoring'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Import = McpToolArguments['storyforge_avg_authoring_media_import']
type Read = McpToolArguments['storyforge_avg_authoring_media_read']

export interface PreparedMcpAvgAuthorMedia {
  kind: 'avg-author-media'; fileName: string; digest: string; byteSize: number
  preview: { mimeType: string }
  data: ArrayBuffer
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_68e1f2b68044ece701e0c728', 'The selected AVG media, Work draft or its active Build changed.'))
const assetKey = (operationId: string) => `avg.asset.${operationId.slice(3)}`

async function assertImportEditable(owner: Owner, draft: AvgAuthoringDraftV1) {
  if (draft.productionId == null) return
  const production = await db.productProductions.get(draft.productionId)
  if (!production || production.productType !== 'avg' || !await assertRecordInScope(owner.scope, 'productProductions', production, { owner: 'work' })) throw mcpUnavailable()
  if (production.currentBuildNumber == null) return
  const build = await db.productBuilds.where('[productionId+buildNumber]').equals([draft.productionId, production.currentBuildNumber]).first()
  if (!build || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  if (!build.previewHash && production.status !== 'brief-ready') throw changed()
}

export async function previewMcpAvgAuthorMediaImport(owner: Owner, input: Import) {
  const current = await readMcpAvgMediaDraft(owner, input)
  await assertImportEditable(owner, current.draft)
  if (input.kind.startsWith('character-') && !input.characterTag) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_8f05438485837d8630ae7536', 'Choose the character coordinate for this AVG artwork.'))
  }
  const media = { name: input.name, kind: input.kind, license: input.license, altText: input.altText, characterTag: input.characterTag }
  return { current, review: { ...current.review, media } }
}

export async function prepareMcpAvgAuthorMedia(owner: Owner, input: Import, file: File, signal: AbortSignal): Promise<PreparedMcpAvgAuthorMedia> {
  await previewMcpAvgAuthorMediaImport(owner, input)
  if (!file.size || file.size > 32 * 1024 * 1024) throw new McpActionError('invalid_input', new ProjectCopyText('/source_97287785f0ee02f5892f8c07', 'Select an AVG image or audio file within 32 MiB.'))
  const mimeType = resolveAvgAuthorMediaFileTypeV1(file)
  const data = await file.arrayBuffer()
  try { assertAvgMediaBytesV1(data, mimeType) } catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_a73fa7b55c527d84b6f4cab5', 'The selected AVG author media does not match a supported original format.')) }
  if (['bgm', 'ambience', 'sfx', 'voice'].includes(input.kind) !== mimeType.startsWith('audio/')) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_0355aa60565fc48b884623cf', 'The selected AVG media format does not match its requested role.'))
  }
  const digest = await hashMcpFile(file, signal)
  if (input.expectedSha256 && input.expectedSha256 !== digest) throw changed()
  return { kind: 'avg-author-media', fileName: file.name, digest, byteSize: data.byteLength, preview: { mimeType }, data }
}

export async function listMcpAvgAuthorMedia(owner: Owner, beforeId?: number) {
  await readMcpAvgMediaDraft(owner)
  return listAvgDraftMediaV1(owner.scope, beforeId)
}

export async function previewMcpAvgAuthorMediaRead(owner: Owner, input: Read) {
  const { review } = await readMcpAvgMediaDraft(owner)
  const asset = await readAvgDraftMediaAssetByKeyV1(owner.scope, input.assetKey).catch(() => { throw mcpUnavailable() })
  if (asset.blobContentHash !== input.assetHash) throw changed()
  const { name, kind, license, altText, characterTag } = asset
  return { asset, review: { ...review, media: { name, kind, license, altText, characterTag } } }
}

export async function readMcpAvgAuthorMedia(owner: Owner, auth: McpAuthorization, input: Read) {
  const { asset } = await previewMcpAvgAuthorMediaRead(owner, input)
  const data = await readAvgDraftMediaV1(owner.scope, asset)
  const current = await previewMcpAvgAuthorMediaRead(await readAuthorizedWorkspace(auth), input)
  if (canonicalStringify(current.asset) !== canonicalStringify(asset)) throw changed()
  return { asset, blob: new Blob([data], { type: asset.mimeType }), filename: productMediaFilename(asset.assetKey, asset.mimeType) }
}

export async function recoverMcpAvgAuthorMedia(owner: Owner, operationId: string, expectedContentHash: string) {
  const asset = await readAvgDraftMediaAssetByKeyV1(owner.scope, assetKey(operationId)).catch(() => undefined)
  if (!asset || asset.blobContentHash !== expectedContentHash || asset.source !== 'author-upload') return undefined
  await readAvgDraftMediaV1(owner.scope, asset)
  return { asset }
}

export async function importMcpAvgAuthorMedia(owner: Owner, auth: McpAuthorization, input: Import, file: PreparedMcpAvgAuthorMedia, operationId: string) {
  const { current } = await previewMcpAvgAuthorMediaImport(owner, input)
  const saved = await importAvgMediaForAssemblyV1({ scope: owner.scope, data: file.data, mimeType: file.preview.mimeType, name: input.name,
    kind: input.kind, license: input.license, altText: input.altText ?? '', characterTag: input.characterTag ?? '' }, {
    assetKey: assetKey(operationId), expectedContentHash: file.digest,
    tables: scopeTransactionTables(db.avgAuthoringDrafts, db.productProductions, db.productBuilds),
    assertMayCommit: async () => {
      await assertWorkspaceCommitAuthority(auth)
      const draft = await readAvgDraftV1(owner.scope)
      const work = await db.works.get(owner.scope.workId)
      if (work?.title !== current.summary.title || canonicalStringify(draft) !== canonicalStringify(current.draft)) throw changed()
      await assertImportEditable(owner, draft)
    },
  })
  const actual = await recoverMcpAvgAuthorMedia(await readAuthorizedWorkspace(auth), operationId, file.digest)
  if (!actual || canonicalStringify(actual.asset) !== canonicalStringify(saved)) throw new ProjectCopyError('/source_f205cbdd2f35f0bb2735f7b0', 'The original AVG author upload could not be verified.')
  return actual
}
