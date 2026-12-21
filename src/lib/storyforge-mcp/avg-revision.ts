import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { readAvgDraftV1 } from '../avg/draft-service'
import { readAvgDraftMediaAssetByKeyV1, saveAvgEditorV1, validateAvgEditorV1 } from '../avg/editor-service'
import { prepareAvgRevisionV1 } from '../avg/revision-production'
import { db } from '../db/schema'
import { verifyProductBuildPreviewManifestV1 } from '../product-production/preview-manifest'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import type { FrozenRuntimeMediaAssetV2, ProductRuntimePackageV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { prepareDraftCommit, readCommittedDraft, readMcpAvgMediaDraft, type AvgAuthoringConsent } from './avg-authoring'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { recoverMcpProductionBrief, requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type Get = McpToolArguments['storyforge_avg_revision_get']
type Read = McpToolArguments['storyforge_avg_revision_read']
type Save = McpToolArguments['storyforge_avg_revision_save']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8306d3ebf179fb27c6f3db15', 'Read the current AVG preview and its version editor draft again.'))

// Only fields visible in the original version editor are editable. Keep the
// identity, source selection, capabilities, licensing and blob bindings native.
function fields(pkg: ProductRuntimePackageV1) {
  return { nodes: pkg.narrative.nodes, beats: pkg.narrative.beats, choices: pkg.narrative.choices,
    initialVariables: pkg.definition.initialVariables, cues: pkg.presentation?.cues ?? [],
    assets: (pkg.presentation?.assets ?? []).map(({ assetKey, blobContentHash, altText, characterTag }) =>
      ({ assetKey, assetHash: blobContentHash, altText, characterTag })) }
}

async function verifyMedia(owner: Owner, base: ProductRuntimePackageV1, assets: FrozenRuntimeMediaAssetV2[], transaction?: Transaction) {
  const originals = new Map((base.presentation?.assets ?? []).map(asset => [asset.assetKey, asset]))
  const seen = new Set<string>()
  for (const asset of assets) {
    const key = asset.assetKey
    if (seen.has(key)) throw changed()
    seen.add(key)
    const original = originals.get(key) ?? await readAvgDraftMediaAssetByKeyV1(owner.scope, key, transaction).catch(() => { throw mcpUnavailable() })
    if (canonicalStringify({ ...original, altText: asset.altText, characterTag: asset.characterTag }) !== canonicalStringify(asset)) throw changed()
  }
}

async function editFields(owner: Owner, base: ProductRuntimePackageV1, prior: ProductRuntimePackageV1, change?: Save['change']) {
  const pkg = structuredClone(base)
  const edited = { ...fields(prior), ...change }
  pkg.definition.initialVariables = edited.initialVariables
  pkg.narrative.nodes = edited.nodes
  pkg.narrative.beats = edited.beats
  pkg.narrative.choices = edited.choices
  if (pkg.presentation || prior.presentation || edited.cues.length || edited.assets.length) {
    const existing = new Map((prior.presentation?.assets ?? []).map(asset => [asset.assetKey, asset]))
    const assets: FrozenRuntimeMediaAssetV2[] = []
    for (const row of edited.assets) {
      const item = existing.get(row.assetKey) ?? base.presentation?.assets.find(asset => asset.assetKey === row.assetKey)
        ?? await readAvgDraftMediaAssetByKeyV1(owner.scope, row.assetKey).catch(() => { throw mcpUnavailable() })
      if (item.blobContentHash !== row.assetHash) throw changed()
      assets.push({ ...item, altText: row.altText, characterTag: row.characterTag })
    }
    await verifyMedia(owner, base, assets)
    pkg.presentation = { version: 1, cues: edited.cues, assets }
  }
  return pkg
}

export async function inspectMcpAvgRevision(owner: Owner, input: Get | Read | Save, preparing = false) {
  const { productionId } = input
  const production = await requireMcpProduction(owner, productionId)
  if (production.productType !== 'avg') throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, productionId, ['avg'])
  const { build, executionBrief } = details
  if (!build?.id || !build.previewManifestJson || !executionBrief || !build.previewHash ||
    !['preview-ready', 'release-ready', 'released'].includes(build.status)) throw mcpUnavailable()
  if (executionBrief.avgAssembly || executionBrief.avgVisualPlanning || executionBrief.avgSoundPlanning) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_413fd0f4721a0660218effea', 'Use the native AVG assembly workbench for this production.'))
  }
  const [base, draftCount] = await Promise.all([verifyProductBuildPreviewManifestV1(build.previewManifestJson),
    db.avgAuthoringDrafts.where('workId').equals(owner.scope.workId).count()])
  if (base.previewHash !== build.previewHash || base.packageHash !== build.packageHash || base.runtimePackage.productType !== 'avg'
    || details.production.stateRevision !== production.stateRevision || draftCount > 1) throw changed()
  const current = draftCount ? await readMcpAvgMediaDraft(owner) : null
  const draft = current?.draft
  if (draft && draft.productionId !== productionId) throw changed()
  const stored: ProductRuntimePackageV1 | undefined = draft?.editorJson ? JSON.parse(draft.editorJson) : undefined
  if (stored && (stored.schema !== 'storyforge.product-runtime-package' || stored.productType !== 'avg')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_acb3fb1c9f906262e1b0cb19', 'Keep the current AVG workbench draft in its original editor.'))
  }
  const persisted = !!stored && draft?.editorPreviewHash === base.previewHash
  const expectedRevision = await hashCanonicalValue({ productionId, title: production.title, stateRevision: production.stateRevision,
    workTitle: owner.work.title, buildId: build.id, buildRevision: build.stateRevision, previewHash: base.previewHash,
    draft: current?.summary.expectedRevision ?? null })
  if ('expectedRevision' in input && input.expectedRevision !== expectedRevision) throw changed()
  const original = persisted ? stored! : base.runtimePackage
  const pkg = await editFields(owner, base.runtimePackage, original, 'change' in input ? input.change : undefined)
  if (!('change' in input) && canonicalStringify(pkg) !== canonicalStringify(original)) throw changed()
  const editorJson = JSON.stringify(pkg)
  if (editorJson.length > 2_000_000 && 'change' in input) throw new McpActionError('invalid_input', new ProjectCopyText('/source_89283f8bc6e886046ad45910', 'The AVG editor draft exceeds the native size limit.'))
  const hash = await sha256Text(editorJson)
  let validationError: string | null = null
  try { validateAvgEditorV1(pkg) } catch (error) { validationError = error instanceof Error ? error.message : getProjectCopy().text('/source_ee821c71d0b61488f708f0b8') }
  const valid = validationError === null
  if (preparing && (!persisted || !valid || !['preview-ready', 'released'].includes(production.status))) throw changed()
  const summary = { productionId, buildId: build.id, buildNumber: build.buildNumber, previewHash: base.previewHash,
    stateRevision: production.stateRevision, expectedRevision, draftRevision: current?.summary.expectedRevision ?? null, editorHash: hash,
    persisted, valid, replacesPrior: !!stored && !persisted }
  const json = JSON.stringify({ fields: fields(pkg), validationError })
  const review: AvgAuthoringConsent = { title: production.title, revision: draft?.revision ?? 0, editor: { hash, persisted, json },
    revisionSource: { productionId, buildId: build.id, previewHash: base.previewHash, valid, replacesPrior: 'change' in input && summary.replacesPrior, preparing } }
  return { base, build, draft, baseline: current?.summary ?? null, summary, review, pkg, json }
}

export async function saveMcpAvgRevision(owner: Owner, auth: McpAuthorization, input: Save, operationId: string, approvedHash: string) {
  const { draft, baseline, base, build, pkg, summary } = await inspectMcpAvgRevision(owner, input)
  if (summary.editorHash !== approvedHash) throw changed()
  const { authority, snapshotId } = await prepareDraftCommit(owner, auth, baseline, operationId, 1)
  await saveAvgEditorV1(owner.scope, draft?.revision ?? 0, summary.previewHash, pkg, {
    ...authority, productionId: input.productionId,
    tables: [...authority.tables, db.productProductions, db.productBuilds, db.avgDraftMedia],
    verify: async transaction => {
      guardMcpTransaction(auth, transaction)
      await authority.verify(transaction)
      const [production, active] = await Promise.all([db.productProductions.get(input.productionId), db.productBuilds.get(summary.buildId)])
      if (!production || production.productType !== 'avg' || production.currentBuildNumber !== summary.buildNumber ||
        production.stateRevision !== summary.stateRevision || active?.productionId !== input.productionId ||
        active.stateRevision !== build.stateRevision || active.previewHash !== summary.previewHash || active.previewManifestJson !== build.previewManifestJson ||
        !await assertRecordInScope(owner.scope, 'productProductions', production, { owner: 'work' }) ||
        !await assertRecordInScope(owner.scope, 'productBuilds', active, { owner: 'work' })) throw changed()
      await verifyMedia(owner, base.runtimePackage, pkg.presentation?.assets ?? [], transaction)
    },
  })
  const saved = await readCommittedDraft(auth, operationId, snapshotId)
  if (saved.editorHash !== approvedHash) throw new ProjectCopyError('/source_1e00df9047a119209a1b149a', 'The saved AVG draft could not be verified.')
  return saved
}

export async function prepareMcpAvgRevision(owner: Owner, auth: McpAuthorization, input: Read, operationId: string, approvedHash: string) {
  const { draft, pkg, summary, base } = await inspectMcpAvgRevision(owner, input, true)
  if (!draft || summary.editorHash !== approvedHash) throw changed()
  await prepareAvgRevisionV1({ scope: owner.scope, productionId: input.productionId, expectedPreviewHash: summary.previewHash, runtimePackage: pkg }, {
    commandId: operationId, expectedStateRevision: summary.stateRevision, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    briefCommit: { tables: [db.avgAuthoringDrafts, db.avgDraftMedia], finalize: async (id, transaction) => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if (id !== input.productionId || canonicalStringify(await readAvgDraftV1(owner.scope, transaction)) !== canonicalStringify(draft)) throw changed()
      await verifyMedia(owner, base.runtimePackage, pkg.presentation?.assets ?? [], transaction)
    } },
  })
  const native = await recoverMcpProductionBrief(await readAuthorizedWorkspace(auth), operationId, input.productionId)
  if (!native) throw new ProjectCopyError('/source_72aa5c3c4edf248abc983b33', 'The original AVG revision Brief could not be verified.')
  return native
}
