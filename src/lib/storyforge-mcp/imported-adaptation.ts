import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { workspaceReceiptOutsideScope } from './workspace-receipt-scope'
import { createImportedAdaptationSource } from '../adaptation/imported-source'
import { AdaptationSourceConflictError, adaptationCreationTransactionTablesV1, createAdaptation, previewAdaptationSourceSelection } from '../adaptation/source-manifest'
import { db } from '../db/schema'
import { sha256BinaryV1 } from '../media/blob-store'
import type { WorkspaceScope } from '../types'
import { workspaceCreationTransactionTablesV1 } from '../workspace/create-workspace'
import { assertMcpAdaptationProductAvailable, checkMcpAdaptationTarget } from './adaptation'
import { hashMcpFile } from './attachments'
import { assertMcpAuthorization, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpReceipt, supportsMcpReceipt, type McpReceipt, type McpResult } from './receipts'
import { recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'

const action = 'storyforge_workspace_create_adaptation_from_original'
type Creation = McpToolArguments[typeof action]['creation']
type Target = Exclude<ReturnType<typeof checkMcpAdaptationTarget>, { medium: 'motion-drama' }>
type Source = { text: string; digest: string }
type Identity = { workspaceUid: string; workCode: string }
type SourceDetails = WorkspaceScope & { workCode: string; title: string; digest: string }
const selection = { mode: 'entire-work' } as const
const reviewSavedOriginal = new ProjectCopyText('/source_7c2c731b534d5470bd937e8c', 'The saved original or reserved adaptation changed. Review the original as an adaptation source in its own StoryForge workspace.')

export type ImportedAdaptationReview = {
  mode: Creation['source']
  title: string
  target: Target
  original?: Source
  staged?: Identity
  sourceTitle?: string
}

export type ImportedAdaptationSourceReceipt = {
  change: 'stage-imported-adaptation'
  title: string
  target: Target
  workspaceUid: string
  source: SourceDetails
  selectionHash?: string
}

export type ImportedAdaptationReceipt = {
  change: 'create-imported-adaptation'
  creation: {
    workspaceUid: string
    source: SourceDetails
    adaptation: WorkspaceScope & {
      id: number; workCode: string; title: string; medium: Target['medium']; revision: number
      manifestHash: string; manifestVersion: number; targetSpec: Target['targetSpec']; path: string
      sourceStats: Awaited<ReturnType<typeof createAdaptation>>['sourceStats']
    }
  }
}

function checkText(text: string) {
  if (!text.trim() || text.length > 5_000_000) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_eb1a868eb50312b51319ba96', 'Provide non-empty original text of at most five million characters.'))
  }
  return text
}

export async function prepareMcpImportedAdaptationFile(auth: McpAuthorization, file: File) {
  if (!/\.(txt|md|docx|pdf)$/i.test(file.name)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_0185caa58d9ee27a07d39cb1', 'Choose a TXT, Markdown, DOCX, or PDF original.'))
  const { extractTextFromFile } = await import('../doc-parser')
  const text = checkText((await extractTextFromFile(file, { signal: auth.signal })).text)
  const digest = await hashMcpFile(file, auth.signal)
  assertMcpAuthorization(auth)
  return { kind: 'adaptation-original' as const, source: { text, digest }, fileName: file.name, byteSize: file.size, digest,
    preview: { characters: text.length, extractedText: text } }
}

export type PreparedMcpImportedAdaptationFile = Awaited<ReturnType<typeof prepareMcpImportedAdaptationFile>>

function sourceReceiptId(workCode: string) { return workCode + ':original' }

function identity(row: McpReceipt): Identity | undefined {
  if (workspaceReceiptOutsideScope(row)) throw mcpUnavailable()
  return row.nativeWorkspaceUid && row.nativeAdaptationWorkCode
    ? { workspaceUid: row.nativeWorkspaceUid, workCode: row.nativeAdaptationWorkCode } : undefined
}

async function readStagedSource(auth: McpAuthorization, staged: Identity) {
  const record = await recoverMcpWorkEdit(auth, sourceReceiptId(staged.workCode))
  if (record?.change !== 'stage-imported-adaptation' || record.workspaceUid !== staged.workspaceUid) return undefined
  const [project, source] = await Promise.all([db.projects.get(record.source.projectId), db.works.get(record.source.workId)])
  assertMcpAuthorization(auth)
  return project?.workspaceUid === staged.workspaceUid && source?.code === record.source.workCode && source.projectId === project.id
    && source.worldId === record.source.worldId && source.kind === 'novel' && source.novelProfile === 'long' ? record : undefined
}

export async function prepareMcpImportedAdaptation(auth: McpAuthorization, input: Creation): Promise<ImportedAdaptationReview> {
  if (input.source === 'resume') {
    const row = await readMcpReceipt(auth.scopeKey, input.operationId)
    const staged = row?.name === action && supportsMcpReceipt(row) ? identity(row) : undefined
    if (!staged) throw mcpUnavailable()
    const source = await readStagedSource(auth, staged)
    if (!source?.selectionHash) throw mcpUnavailable()
    assertMcpAdaptationProductAvailable(source.target.medium)
    const preview = await previewAdaptationSourceSelection({ sourceScope: source.source, selection }).catch(() => undefined)
    assertMcpAuthorization(auth)
    if (preview?.selectionHash !== source.selectionHash) throw new McpActionError('conflict', reviewSavedOriginal)
    return { mode: 'resume', title: source.title, target: source.target, staged, sourceTitle: source.source.title }
  }
  const target = checkMcpAdaptationTarget(input.target)
  if (target.medium === 'motion-drama') throw mcpUnavailable()
  const text = input.source === 'text' ? checkText(input.text) : undefined
  const original = text === undefined ? undefined : { text, digest: await sha256BinaryV1(new TextEncoder().encode(text).buffer) }
  assertMcpAuthorization(auth)
  return { mode: input.source, title: input.title, target, original }
}

function creationAuthority(auth: McpAuthorization, workspaceUid: string, scope: WorkspaceScope, title: string): McpAuthorization {
  return { ...auth, workspace: { ...scope, workspaceUid, title } }
}

async function saveStagedSource(auth: McpAuthorization, row: McpReceipt, staged: Identity, review: ImportedAdaptationReview, source: Source) {
  const tables = adaptationCreationTransactionTablesV1(...workspaceCreationTransactionTablesV1(), db.workNoteOperationReceipts)
  return db.transaction('rw', tables, async transaction => {
    guardMcpTransaction(auth, transaction)
    const created = await createImportedAdaptationSource({
      medium: review.target.medium, title: review.title, text: source.text, workspaceUid: staged.workspaceUid,
    }, () => assertMcpAuthorization(auth))
    const preview = await previewAdaptationSourceSelection({ sourceScope: created.scope, selection }).catch(() => undefined)
    const record: ImportedAdaptationSourceReceipt = {
      change: 'stage-imported-adaptation', title: review.title, target: review.target, workspaceUid: staged.workspaceUid,
      source: { ...created.scope, workCode: created.work.code, title: created.work.title, digest: source.digest },
      selectionHash: preview?.selectionHash,
    }
    await recordMcpWorkEdit(creationAuthority(auth, staged.workspaceUid, created.scope, created.work.title), transaction,
      { id: sourceReceiptId(staged.workCode), expiresAt: row.expiresAt }, record)
    return record
  })
}

export async function recoverMcpImportedAdaptation(auth: McpAuthorization, row: McpReceipt): Promise<McpResult | undefined> {
  const staged = identity(row)
  if (!staged) return undefined
  const final = await recoverMcpWorkEdit(auth, staged.workCode)
  if (final?.change === 'create-imported-adaptation' && final.creation.workspaceUid === staged.workspaceUid) {
    return { state: 'committed', operationId: row.id, result: final.creation }
  }
  if (row.state === 'conflict') return undefined
  const original = await readStagedSource(auth, staged)
  if (!original) return undefined
  return { state: 'needs_verification', operationId: row.id,
    message: original.selectionHash
      ? 'The original is saved. If it is unchanged, request author review to finish the same adaptation.'
      : 'The original is saved. Review its source chapters in StoryForge before creating the adaptation.',
    result: { workspaceUid: staged.workspaceUid, source: original.source, medium: original.target.medium,
      ...(original.selectionHash ? { resumeOperationId: row.id } : {}) } }
}

export async function createMcpImportedAdaptation(auth: McpAuthorization, row: McpReceipt, review: ImportedAdaptationReview, selected?: Source) {
  const staged = identity(row)
  if (!staged) throw mcpUnavailable()
  const prior = await recoverMcpImportedAdaptation(auth, row)
  if (prior?.state === 'committed') return prior
  assertMcpAdaptationProductAvailable(review.target.medium)
  const supplied = review.original ?? selected
  const original = await readStagedSource(auth, staged)
    ?? (review.mode !== 'resume' && supplied ? await saveStagedSource(auth, row, staged, review, supplied) : undefined)
  if (!original) throw mcpUnavailable()
  let conflict = false
  if (original.selectionHash) {
    try {
      await createAdaptation({
        ...original.target, title: original.title, sourceScope: original.source,
        sourceWorkId: original.source.workId, sourceSelection: selection,
      }, { targetWorkCode: staged.workCode, expectedSourceHash: original.selectionHash, authority: {
        tables: [db.workNoteOperationReceipts],
        assertBeforeChange: async transaction => {
          guardMcpTransaction(auth, transaction)
          assertMcpAdaptationProductAvailable(original.target.medium)
        },
        record: async (created, transaction) => {
          assertMcpAdaptationProductAvailable(original.target.medium)
          const root = created.adaptation
          if (root.id == null) throw new ProjectCopyError('/source_878ed26b371da51ae50e29fc', 'The native adaptation identity is unavailable.')
          const path = (root.medium === 'screenplay' ? '/script/source' : '/comic/source') + '?work=' + created.scope.workId
          const receipt: ImportedAdaptationReceipt = { change: 'create-imported-adaptation', creation: {
            workspaceUid: staged.workspaceUid, source: original.source, adaptation: {
              ...created.scope, id: root.id, workCode: created.targetWork.code, title: created.targetWork.title, medium: original.target.medium,
              revision: root.revision, manifestHash: root.activeSourceManifestHash, manifestVersion: root.activeSourceManifestVersion,
              targetSpec: original.target.targetSpec, sourceStats: created.sourceStats, path,
            },
          } }
          await recordMcpWorkEdit(creationAuthority(auth, staged.workspaceUid, created.scope, created.targetWork.title),
            transaction, { id: staged.workCode, expiresAt: row.expiresAt }, receipt)
        },
      } })
    } catch (error) {
      assertMcpAuthorization(auth)
      if (error instanceof McpActionError) throw error
      conflict = error instanceof AdaptationSourceConflictError
    }
  }
  const result = await recoverMcpImportedAdaptation(auth, row)
  if (!result) throw mcpUnavailable()
  if (conflict && result.state !== 'committed') throw new McpActionError('conflict', reviewSavedOriginal)
  return result
}
