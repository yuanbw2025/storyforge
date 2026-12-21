import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import {
  AdaptationSourceConflictError, createAdaptation, getAdaptationForWork, listActiveSourceUnits,
  listAdaptationSourceOptions, previewAdaptationSourceSelection, readAdaptationSourceContent,
} from '../adaptation/source-manifest'
import { assertComicTargetSpecV1, assertMotionDramaTargetSpecV1, assertScreenplayTargetSpecV1 } from '../adaptation/contracts'
import { defaultComicTargetSpec, defaultMotionTargetSpec, defaultScreenplayTargetSpec } from '../adaptation/target-defaults'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1, productCatalogIdForWorkV1 } from '../product/product-catalog'
import type { AdaptationProject } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveWorkKind } from '../workspace/work-kind'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

type SourcePreview = McpToolArguments['storyforge_adaptation_source_preview']
type AdaptationCreate = McpToolArguments['storyforge_adaptation_create']
type AdaptationRead = McpToolArguments['storyforge_adaptation_source_read']
type Medium = AdaptationCreate['target']['medium']

const paths: Record<Medium, string> = { screenplay: '/script/source', comic: '/comic/source', 'motion-drama': '/motion/source' }
const pageSize = 40

function assertSourceNovel(owner: WorkspaceOwnershipResolution) {
  if (owner.project.workspacePurpose !== 'independent-work' || effectiveWorkKind(owner.work) !== 'novel') throw mcpUnavailable()
}

function adaptationPath(medium: Medium, workId: number) {
  return paths[medium] + '?work=' + workId
}

export async function listMcpAdaptationSourceOptions(
  owner: WorkspaceOwnershipResolution, input: McpToolArguments['storyforge_adaptation_source_options'],
) {
  assertSourceNovel(owner)
  const { workTitle, chapters, outlines } = await listAdaptationSourceOptions(owner.scope)
  const rows = input.kind === 'chapters' ? chapters : outlines
  const offset = input.offset ?? 0
  return { workTitle, kind: input.kind, items: rows.slice(offset, offset + pageSize),
    nextOffset: offset + pageSize < rows.length ? offset + pageSize : null }
}

export async function previewMcpAdaptationSource(owner: WorkspaceOwnershipResolution, input: SourcePreview) {
  assertSourceNovel(owner)
  const { units, selectionHash, ...coverage } = await previewAdaptationSourceSelection({ sourceScope: owner.scope, selection: input.selection })
    .catch(() => { throw new McpActionError('not_available', new ProjectCopyText('/source_e711a8ec60e3d82bf58438f9', 'The selected source range is unavailable in this novel.')) })
  return {
    ...coverage, sourceHash: selectionHash, sourceTitle: owner.work.title, unitCount: units.length,
    units: units.slice(0, 20).map(({ label, sourceKind, order, wordCount }) => ({ label, sourceKind, order, wordCount })),
  }
}

export function checkMcpAdaptationTarget(target: AdaptationCreate['target']) {
  assertMcpAdaptationProductAvailable(target.medium)
  switch (target.medium) {
    case 'screenplay': {
      const { medium, episodeCount, ...options } = target
      const targetSpec = { ...defaultScreenplayTargetSpec(), ...options }
      if (targetSpec.format === 'film' && episodeCount !== undefined) throw new McpActionError('invalid_input', new ProjectCopyText('/source_ae470cefa2b4a72d332c85a7', 'Episode count belongs to a series or a short drama.'))
      targetSpec.episodeCount = targetSpec.format === 'film' ? null : episodeCount ?? 1
      assertScreenplayTargetSpecV1(targetSpec)
      return { medium, targetSpec }
    }
    case 'comic': {
      const { medium, ...options } = target
      const targetSpec = { ...defaultComicTargetSpec(), ...options }
      assertComicTargetSpecV1(targetSpec)
      return { medium, targetSpec }
    }
    case 'motion-drama': {
      const { medium, ...options } = target
      const targetSpec = { ...defaultMotionTargetSpec(), ...options }
      assertMotionDramaTargetSpecV1(targetSpec)
      return { medium, targetSpec }
    }
  }
}

export function assertMcpAdaptationProductAvailable(medium: Medium) {
  if (!evaluateCurrentProductEntryV1(productCatalogIdForWorkV1({ kind: medium, novelProfile: null })).enterable) throw mcpUnavailable()
}

export async function checkMcpAdaptationCreation(owner: WorkspaceOwnershipResolution, input: AdaptationCreate) {
  const target = checkMcpAdaptationTarget(input.target)
  const source = await previewMcpAdaptationSource(owner, input)
  if (source.sourceHash !== input.sourceHash) throw new McpActionError('conflict', new ProjectCopyText('/source_9b80e558ab7c61bc7d961e11', 'Read and review the changed source range before requesting an adaptation.'))
  return { source, target }
}

function describeRoot(root: AdaptationProject) {
  return {
    adaptationId: root.id, medium: root.medium, workId: root.workId, sourceWorkId: root.sourceWorkId,
    state: root.status, revision: root.revision, lineage: root.lineageMode, coverage: root.sourceCoverage,
    manifestVersion: root.activeSourceManifestVersion, manifestHash: root.activeSourceManifestHash,
    path: adaptationPath(root.medium, root.workId),
  }
}

type McpAdaptationCreationResult = ReturnType<typeof describeRoot> & {
  workCode: string
  title: string
  sourceHash: string
  sourceStats: Awaited<ReturnType<typeof createAdaptation>>['sourceStats']
  targetSpec: AdaptationProject['targetSpec']
}

export type McpAdaptationCreationReceipt = { change: 'create-adaptation'; adaptation: McpAdaptationCreationResult }

export async function recoverMcpAdaptationCreation(auth: McpAuthorization, operationId: string, targetWorkCode: string) {
  const result = await recoverMcpWorkEdit(auth, operationId)
  return result?.change === 'create-adaptation' && result.adaptation.workCode === targetWorkCode ? result.adaptation : undefined
}

export async function readMcpCreatedAdaptation(owner: WorkspaceOwnershipResolution, targetWorkCode: string) {
  assertSourceNovel(owner)
  const work = await db.works.where('[projectId+code]').equals([owner.scope.projectId, targetWorkCode]).first()
  if (!work?.id || work.worldId !== owner.scope.worldId) throw mcpUnavailable()
  const root = await getAdaptationForWork(work.id)
  if (!root?.id || root.projectId !== owner.scope.projectId || root.worldId !== owner.scope.worldId
    || root.workId !== work.id || root.sourceWorkId !== owner.scope.workId || root.medium !== work.kind) throw mcpUnavailable()
  assertMcpAdaptationProductAvailable(root.medium)
  return { ...describeRoot(root), workCode: targetWorkCode, title: work.title }
}

export async function createMcpAdaptation(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, targetWorkCode: string, input: AdaptationCreate,
  operation: { id: string; expiresAt: number },
) {
  return applyMcpWorkEditWithReceipt(() => recoverMcpAdaptationCreation(auth, operation.id, targetWorkCode), async () => {
    const { target } = await checkMcpAdaptationCreation(owner, input)
    try {
      await createAdaptation({
        ...target, title: input.title, sourceScope: owner.scope, sourceWorkId: owner.scope.workId, sourceSelection: input.selection,
      }, {
        targetWorkCode, expectedSourceHash: input.sourceHash, keepSourceActive: true,
        authority: {
          tables: [db.workNoteOperationReceipts],
          assertBeforeChange: transaction => {
            guardMcpTransaction(auth, transaction)
            assertMcpAdaptationProductAvailable(target.medium)
            return assertWorkspaceCommitAuthority(auth, transaction)
          },
          record: (created, transaction) => {
            assertMcpAdaptationProductAvailable(target.medium)
            return recordMcpWorkEdit(auth, transaction, operation, {
              change: 'create-adaptation',
              adaptation: {
                ...describeRoot(created.adaptation), workCode: created.targetWork.code, title: created.targetWork.title,
                sourceHash: input.sourceHash, sourceStats: created.sourceStats, targetSpec: created.adaptation.targetSpec,
              },
            })
          },
        },
      })
    } catch (error) {
      if (error instanceof AdaptationSourceConflictError) throw new McpActionError('conflict', error.message)
      throw error
    }
  })
}

export async function readMcpAdaptationRoot(owner: WorkspaceOwnershipResolution, transaction?: Transaction) {
  const root = transaction
    ? await transaction.table<AdaptationProject, number>(db.adaptationProjects.name).where('workId').equals(owner.scope.workId).first()
    : await getAdaptationForWork(owner.scope.workId)
  if (!root?.id || root.projectId !== owner.scope.projectId || root.worldId !== owner.scope.worldId
    || root.workId !== owner.scope.workId || root.medium !== owner.work.kind) throw mcpUnavailable()
  assertMcpAdaptationProductAvailable(root.medium)
  return { ...root, id: root.id }
}

async function readMcpAdaptationUnits(root: AdaptationProject & { id: number }) {
  const units = await listActiveSourceUnits(root.id)
  if (units.some(unit => unit.projectId !== root.projectId || unit.workId !== root.workId
    || unit.manifestVersion !== root.activeSourceManifestVersion)) throw mcpUnavailable()
  return units
}

export async function readMcpAdaptation(owner: WorkspaceOwnershipResolution, offset = 0) {
  const root = await readMcpAdaptationRoot(owner)
  const rows = await readMcpAdaptationUnits(root)
  if ((await readMcpAdaptationRoot(owner)).revision !== root.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_79a049bf901f79c3c49b5081', 'The adaptation changed while reading its source.'))
  return {
    ...describeRoot(root), title: owner.work.title, unitCount: rows.length,
    sourceUnits: rows.slice(offset, offset + pageSize).map(({ sourceUnitKey, sourceKind, label, contentHash, wordCount, order }) =>
      ({ sourceUnitKey, sourceKind, label, contentHash, wordCount, order })),
    nextOffset: offset + pageSize < rows.length ? offset + pageSize : null,
  }
}

export async function checkMcpAdaptationRead(owner: WorkspaceOwnershipResolution, input: AdaptationRead) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.activeSourceManifestVersion !== input.manifestVersion || root.activeSourceManifestHash !== input.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_2bef86a57421fd80f0a29621', 'Read the current frozen adaptation source before requesting disclosure.'))
  }
  if (new Set(input.sourceUnitKeys).size !== input.sourceUnitKeys.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_042e95246b14c2307d92e873', 'Select each frozen source unit once.'))
  const catalog = new Map((await readMcpAdaptationUnits(root)).map(row => [row.sourceUnitKey, row]))
  const labels = input.sourceUnitKeys.map(key => {
    const unit = catalog.get(key)
    if (!unit || unit.manifestVersion !== input.manifestVersion) throw mcpUnavailable()
    return unit.label
  })
  return { root, labels }
}

export async function readMcpAdaptationSource(owner: WorkspaceOwnershipResolution, input: AdaptationRead) {
  const { root } = await checkMcpAdaptationRead(owner, input)
  const source = await readAdaptationSourceContent({
    targetScope: owner.scope, adaptationProjectId: root.id, manifestVersion: input.manifestVersion, sourceUnitKeys: input.sourceUnitKeys,
  }).catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_2b7f263b53d91a82aa4e892f', 'The original source is no longer verifiable for this manifest.')) })
  const current = await readMcpAdaptationRoot(owner)
  if (source.sourceManifestHash !== input.manifestHash || current.activeSourceManifestHash !== input.manifestHash
    || current.activeSourceManifestVersion !== input.manifestVersion) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e936d3aebf17bc31f2a7da7b', 'The frozen adaptation source changed before disclosure.'))
  }
  return source
}
