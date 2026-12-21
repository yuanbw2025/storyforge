import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { actOnMySubmission, communityAuth, CommunityPendingReviewError, CommunityRequestError, readMySubmissions, readMySubmissionStatus,
  readSubmissionForUpload, submitSelectedSnapshot, type CommunitySubmissionRow } from '../community-works/client'
import { communityClientConfig } from '../community-works/config'
import { listShareableNovelChapters, loadSelectedBookAnalysisPreview, loadSelectedNovelPreview } from '../community-works/local-preview'
import type { CommunitySnapshotPreviewAccess } from '../community-works/public-snapshot'
import { sealPublicSnapshotV1, type SealedPublicSnapshotV1 } from '../community-works/snapshot-seal'
import { FICTION_DIMENSIONS, type FictionDimension } from '../types/import-session-data'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Selection = McpToolArguments['storyforge_community_work_preview']['selection']
type Submit = McpToolArguments['storyforge_community_work_submit']
type SubmissionAction = McpToolArguments['storyforge_device_community_works_action']
type ReviewAccount = { accountId: string; destination: string }
export type McpCommunityReceipt = ReviewAccount & (
  { kind: 'submission'; sha256: string; uploadSessionId?: string }
  | { kind: 'withdraw' | 'appeal'; submissionId: string; sha256: string }
)

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
const statusCode = /^[a-z][a-z_]{0,63}$/
const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_0b079ca2df61a1d851a7887f', 'The approved content, submission or community account changed. Review it again in StoryForge.'))
const choose = () => new McpActionError('invalid_input', new ProjectCopyText('/source_1c8e9af782bdcc0dffb929c3', 'Choose eligible chapters or completed analysis entries from the authorized Work.'))

export async function readMcpCommunitySession() {
  const client = communityAuth()
  const { data } = await client?.auth.getSession().catch(() => undefined) ?? {}
  const session = data?.session
  if (!session?.access_token || !uuid.test(session.user?.id ?? '')) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_86edf89d35ed2cf25b853e97', 'Sign in to the community works collection in StoryForge first.'))
  }
  return session
}

async function readAccount(auth: McpAuthorization, reviewed?: ReviewAccount) {
  assertMcpAuthorization(auth)
  const config = communityClientConfig()
  if (!config || (auth.capability !== 'device-community-works' && auth.capability !== 'workspace-author')) throw mcpUnavailable()
  if (auth.capability === 'workspace-author') await assertWorkspaceCommitAuthority(auth)
  const session = await readMcpCommunitySession()
  assertMcpAuthorization(auth)
  if (auth.capability === 'device-community-works' && auth.communityAccountId !== session.user.id) throw mcpUnavailable()
  if (reviewed && (reviewed.accountId !== session.user.id || reviewed.destination !== config.apiOrigin)) throw stale()
  return { session, accountId: session.user.id, destination: config.apiOrigin }
}

async function readSelection(auth: McpAuthorization, selection: Selection, access: CommunitySnapshotPreviewAccess) {
  if (!communityClientConfig() || auth.product === 'world-engine' && !auth.narrativePreview) throw mcpUnavailable()
  const { scope } = await readAuthorizedWorkspace(auth)
  const snapshot = await (async () => {
    if (selection.kind === 'novel') {
      const available = await listShareableNovelChapters(scope)
      const requested = new Set(selection.chapterIds)
      const selected = available.flatMap(row => row.id != null && requested.has(row.id) ? [row.id] : [])
      if (selected.length !== selection.chapterIds.length) throw choose()
      return loadSelectedNovelPreview({ scope, selectedChapterIds: selected,
        includeDescription: selection.includeDescription, includeGenres: selection.includeGenres, ...access })
    }
    const allowed: readonly string[] = FICTION_DIMENSIONS
    if (selection.dimensions.some(key => !allowed.includes(key))) throw choose()
    return loadSelectedBookAnalysisPreview({ scope, referenceId: selection.referenceId, analysisRunId: selection.runId,
      selectedChunkIndices: [...selection.chunkIndices].sort((a, b) => a - b), selectedDimensions: selection.dimensions as FictionDimension[],
      authorCommentary: selection.authorCommentary ?? '', ...access })
  })().catch(() => { throw choose() })
  await readAuthorizedWorkspace(auth)
  return snapshot
}

function snapshotSummary({ snapshot, sha256, byteLength }: SealedPublicSnapshotV1) {
  return { kind: snapshot.kind, sha256, byteLength,
    title: snapshot.kind === 'novel' ? snapshot.title : snapshot.book.title,
    selectedCount: snapshot.kind === 'novel' ? snapshot.chapters.length : snapshot.dimensions.filter(item => item.selected).length }
}

export async function previewMcpCommunityWork(auth: McpAuthorization, selection: Selection) {
  return snapshotSummary(await sealPublicSnapshotV1(await readSelection(auth, selection, { localReview: true })))
}

export async function prepareMcpCommunitySubmission(auth: McpAuthorization, args: Submit) {
  const { session, accountId, destination } = await readAccount(auth)
  const seal = await sealPublicSnapshotV1(await readSelection(auth, args.selection, { localReview: true }))
  if (seal.sha256 !== args.expectedSha256) throw stale()
  const receipt: McpCommunityReceipt = { accountId, destination, kind: 'submission', sha256: seal.sha256 }
  return { seal, receipt, review: { ...snapshotSummary(seal), snapshot: seal.snapshot, destination,
    account: session.user.email ?? session.user.id, publicPenName: args.publicPenName, license: args.license } }
}

export type PreparedMcpCommunitySubmission = Awaited<ReturnType<typeof prepareMcpCommunitySubmission>>

function describeStatus(result: { submissionId: string; status: string }, sha256?: string) {
  if (!uuid.test(result.submissionId) || !statusCode.test(result.status)) throw new ProjectCopyError('/source_1bcf7028167ee9dda6cda81a', 'The native community receipt is invalid.')
  return { submissionId: result.submissionId, status: result.status, ...(sha256 ? { sha256 } : {}) }
}

function failDispatch(error: unknown): never {
  if (error instanceof McpActionError) throw error
  if (error instanceof CommunityPendingReviewError) throw new McpActionError('conflict', new ProjectCopyText('/source_f53e3d76144b464d803c7a23', 'This content has an earlier unverified submission. Find the result in StoryForge with the original options.'))
  if (error instanceof CommunityRequestError && error.status >= 400 && error.status < 500) {
    throw new McpActionError(error.status === 409 ? 'conflict' : 'not_available', new ProjectCopyText('/source_cc59bb430d942b1444115f1e', 'The native community service refused this request.'))
  }
  throw new ProjectCopyError('/source_1c67632a3f60151740770619', 'Check the original submission result in StoryForge before sending another request.')
}

export async function sendMcpCommunitySubmission(auth: McpAuthorization, args: Submit, prepared: PreparedMcpCommunitySubmission,
  rightsConfirmed: boolean, recordUploadSession: (sessionId: string) => Promise<void>) {
  if (!rightsConfirmed) throw mcpUnavailable()
  const { session } = await readAccount(auth, prepared.receipt)
  const access = { publicRightsConfirmed: true }
  const current = await readSelection(auth, args.selection, access)
  if ((await sealPublicSnapshotV1(current)).sha256 !== prepared.seal.sha256) throw stale()
  const receipt = await submitSelectedSnapshot({ seal: prepared.seal, currentSnapshot: async () => current, session,
    publicPenName: args.publicPenName, license: args.license, signal: auth.signal, recordUploadSession,
    assertMayTransfer: async () => { await readAccount(auth, prepared.receipt) },
  }).catch(failDispatch)
  return describeStatus(receipt, prepared.seal.sha256)
}

function accountRows(rows: CommunitySubmissionRow[]) {
  return rows.filter(({ status }) => statusCode.test(status)).map(({ id, kind, status, sha256, created_at, updated_at }) => ({
    id, kind, status, sha256, created_at, updated_at,
  }))
}

function assertDeviceScope(auth: McpAuthorization) {
  if (auth.capability !== 'device-community-works') throw mcpUnavailable()
}

async function readSubmissionList(auth: McpAuthorization, reviewed?: ReviewAccount) {
  assertDeviceScope(auth)
  const account = await readAccount(auth, reviewed)
  const entries = accountRows(await readMySubmissions(account.session, auth.signal).catch(() => { throw mcpUnavailable() }))
  await readAccount(auth, account)
  return { account, entries }
}

export async function listMcpCommunitySubmissions(auth: McpAuthorization) {
  const { entries } = await readSubmissionList(auth)
  return { entries }
}

export async function getMcpCommunitySubmission(auth: McpAuthorization, id: string) {
  assertDeviceScope(auth)
  const account = await readAccount(auth)
  const result = await readMySubmissionStatus(account.session, id, auth.signal).catch(() => { throw mcpUnavailable() })
  if (result.submissionId !== id) throw mcpUnavailable()
  await readAccount(auth, account)
  return describeStatus(result)
}

export async function prepareMcpCommunityAction(auth: McpAuthorization, args: SubmissionAction, reviewed?: ReviewAccount) {
  const { account, entries } = await readSubmissionList(auth, reviewed)
  const row = entries.find(item => item.id === args.submissionId)
  if (!row) throw mcpUnavailable()
  if (row.sha256 !== args.sha256 || row.updated_at !== args.expectedUpdatedAt) throw stale()
  if (args.action.kind === 'withdraw' ? row.status === 'withdrawn' : !['needs_changes', 'rejected', 'taken_down'].includes(row.status)) throw stale()
  const { accountId, destination } = account
  const receipt: McpCommunityReceipt = { accountId, destination, kind: args.action.kind, submissionId: row.id, sha256: row.sha256 }
  return { row, receipt, review: { row, action: args.action, destination, account: account.session.user.email ?? accountId } }
}

export type PreparedMcpCommunityAction = Awaited<ReturnType<typeof prepareMcpCommunityAction>>

export async function executeMcpCommunityAction(auth: McpAuthorization, args: SubmissionAction, approved: PreparedMcpCommunityAction) {
  const { row } = await prepareMcpCommunityAction(auth, args, approved.receipt)
  if (row.status !== approved.row.status) throw stale()
  const { session } = await readAccount(auth, approved.receipt)
  const { action } = args
  const result = await actOnMySubmission(session, row, action.kind, action.kind === 'appeal' ? action.reason : undefined, auth.signal)
    .catch(failDispatch)
  return describeStatus({ submissionId: row.id, status: result.status }, row.sha256)
}

export async function assertMcpCommunityReceiptAccount(auth: McpAuthorization, receipt: McpCommunityReceipt) {
  await readAccount(auth, receipt).catch(() => { throw mcpUnavailable() })
}

export async function assertMcpCommunityDeviceAccount(auth: McpAuthorization) {
  assertDeviceScope(auth)
  await readAccount(auth)
}

export async function recoverMcpCommunityReceipt(auth: McpAuthorization, receipt: McpCommunityReceipt) {
  const { session } = await readAccount(auth, receipt)
  if (receipt.kind === 'submission' && receipt.uploadSessionId) {
    const result = await readSubmissionForUpload(session, receipt.uploadSessionId, receipt.sha256, auth.signal)
    await readAccount(auth, receipt)
    if (result) return describeStatus(result, receipt.sha256)
  }
  if (receipt.kind === 'withdraw') {
    const result = await readMySubmissionStatus(session, receipt.submissionId, auth.signal)
    await readAccount(auth, receipt)
    if (result.submissionId === receipt.submissionId && result.status === 'withdrawn') {
      return { ...describeStatus(result, receipt.sha256), evidence: 'native-status' }
    }
  }
}
