import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { canAuthorizeCommunityRecruitment } from '../community/catalog-access'
import { CommunityHttpClientV1, CommunityHttpErrorV1 } from '../community/http-client'
import { hasPendingCommunityRoomEntry, prepareCommunityRoomEntry, readCommunityRoomRelease, readCommunityTtrpgRelease } from '../community/room-entry'
import { db } from '../db/schema'
import type { StoryForgeProductIdV1 } from '../product/product-catalog'
import type { WorkspaceScope } from '../types'
import { resolveScope } from '../workspace/scope'
import { assertMcpAuthorization, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpReceipt, updateMcpReceipt, type McpReceipt } from './receipts'

export type CommunityRecruitmentScope = 'community-lfg-discovery' | 'community-lfg-account'
export type CommunityRecruitmentDraft = { baseUrl: string; accessToken?: string; scope?: WorkspaceScope; worldGroupId: number | null }
type RecruitmentWorkspace = { scope: WorkspaceScope; workspaceUid: string; worldGroupId: number | null }
export type McpCommunityRecruitment = { baseUrl: string; accessToken?: string; workspace?: RecruitmentWorkspace }

type Mutation = McpToolArguments['storyforge_community_lfg_change']
type Action = Mutation['action']
type Claim = McpToolArguments['storyforge_community_lfg_prepare_room']
export type McpCommunityRecruitmentReceipt = { digest: string; requestId: string; createdAt: number }

const stopped = () => new McpActionError('conflict', new ProjectCopyText('/source_5ce53886ae9783bad7282514', 'The recruitment, attached Work, or application changed. Review the original record in StoryForge.'))
const accountScopes = new Set<CommunityRecruitmentScope>(['community-lfg-discovery', 'community-lfg-account'])

export function isCommunityRecruitmentScope(capability: string): capability is CommunityRecruitmentScope {
  return accountScopes.has(capability as CommunityRecruitmentScope)
}

export async function prepareCommunityRecruitmentGrant(capability: CommunityRecruitmentScope, draft: CommunityRecruitmentDraft, accountId: string) {
  if (!canAuthorizeCommunityRecruitment(Boolean(draft.baseUrl.trim()))) throw mcpUnavailable()
  const { baseUrl } = new CommunityHttpClientV1({ baseUrl: draft.baseUrl })
  const token = draft.accessToken?.trim() ?? ''
  if (capability === 'community-lfg-account' && !/^\S{16,2000}$/.test(token)) throw mcpUnavailable()
  const accessToken = capability === 'community-lfg-account' ? token : undefined
  const scope = accessToken && draft.scope ? await resolveScope({ scope: draft.scope }) : undefined
  const [project, work] = scope ? await Promise.all([db.projects.get(scope.projectId), db.works.get(scope.workId)]) : []
  const workspace = scope && project && !isBuiltinWorkspace(project.workspaceUid) && work?.kind === 'ttrpg'
    ? { scope: { ...scope }, workspaceUid: project.workspaceUid, worldGroupId: project.enableMultiWorld ? draft.worldGroupId : null }
    : undefined
  const product: StoryForgeProductIdV1 = workspace ? 'upper.ttrpg' : 'platform.marketplace'
  const communityRecruitment: McpCommunityRecruitment = { baseUrl, accessToken, workspace }
  const identity = await hashCanonicalValue({ accountId, baseUrl, accessToken, workspace })
  return { product, scopeKey: `${capability}:${identity}`, communityRecruitment }
}

function assertRecruitment(auth: McpAuthorization, privateAccess = false) {
  assertMcpAuthorization(auth)
  const connection = auth.communityRecruitment
  if (!isCommunityRecruitmentScope(auth.capability) || !connection || !canAuthorizeCommunityRecruitment(true)
    || privateAccess && (auth.capability !== 'community-lfg-account' || !connection.accessToken)) throw mcpUnavailable()
  return connection
}

export function assertMcpCommunityRecruitmentAccess(auth: McpAuthorization) {
  assertRecruitment(auth, auth.capability === 'community-lfg-account')
}

function clientFor(auth: McpAuthorization, privateAccess: true): { client: CommunityHttpClientV1; accessToken: string }
function clientFor(auth: McpAuthorization, privateAccess?: false): { client: CommunityHttpClientV1; accessToken: string | undefined }
function clientFor(auth: McpAuthorization, privateAccess = false) {
  const connection = assertRecruitment(auth, privateAccess)
  const client = new CommunityHttpClientV1({ baseUrl: connection.baseUrl, timeoutMs: 60_000, fetch: (url, init) => {
    assertRecruitment(auth, privateAccess)
    return globalThis.fetch(url, { ...init, credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      signal: AbortSignal.any([init.signal, auth.signal]) })
  } })
  return { client, accessToken: connection.accessToken }
}

function safeServiceFailure(error: unknown): never {
  if (error instanceof McpActionError) throw error
  if (error instanceof CommunityHttpErrorV1 && error.status && error.status < 500) {
    const state = error.status === 409 ? 'conflict' : error.status === 422 ? 'invalid_input' : 'not_available'
    throw new McpActionError(state, new ProjectCopyText('/source_cc59bb430d942b1444115f1e', 'The native community service refused this request.'))
  }
  throw new ProjectCopyError('/source_15fb306b7ae90b526c60475d', 'Check the original recruitment result before sending another request.')
}

async function request<T>(auth: McpAuthorization, operation: Promise<T>) {
  const actual = await operation.catch(safeServiceFailure)
  assertRecruitment(auth)
  return actual
}

async function localWorkspace(auth: McpAuthorization) {
  const workspace = assertRecruitment(auth, true).workspace
  if (!workspace) throw mcpUnavailable()
  const { scope } = workspace
  await resolveScope({ scope }).catch(() => { throw mcpUnavailable() })
  const [project, work] = await Promise.all([db.projects.get(scope.projectId), db.works.get(scope.workId)])
  if (project?.workspaceUid !== workspace.workspaceUid || work?.kind !== 'ttrpg' || !project.enableMultiWorld && workspace.worldGroupId !== null) throw mcpUnavailable()
  assertRecruitment(auth, true)
  return { ...workspace, title: work.title }
}

export async function discoverMcpCommunityLfg(auth: McpAuthorization, input: McpToolArguments['storyforge_community_lfg_discover']) {
  const { client } = clientFor(auth)
  return { posts: await request(auth, client.discoverLfg(input)) }
}

export async function readMcpCommunityLfgActivity(auth: McpAuthorization) {
  const { client, accessToken } = clientFor(auth, true)
  const [applications, participation] = await request(auth, Promise.all([client.myApplications(accessToken), client.myParticipation(accessToken)]))
  return { applications, participation }
}

export async function readMcpCommunityLfgHost(auth: McpAuthorization, postId: string) {
  const { client, accessToken } = clientFor(auth, true)
  const [applications, attendance] = await request(auth, Promise.all([
    client.applicationsForPost({ accessToken, postId }), client.attendanceForPost({ accessToken, postId }),
  ]))
  if (applications.some(row => row.postId !== postId) || attendance.some(row => row.postId !== postId)) throw mcpUnavailable()
  return { postId, applications, attendance }
}

async function reviewAction(auth: McpAuthorization, action: Action) {
  if (action.kind === 'profile') return {}
  if (action.kind === 'create') {
    const workspace = await localWorkspace(auth)
    const release = await readCommunityTtrpgRelease(workspace.scope, action.releaseHash).catch(() => { throw mcpUnavailable() })
    if (action.startsAt <= Date.now()) throw stopped()
    return { workspace: workspace.title, release: { id: release.id, label: release.label, sha256: release.contentHash },
      safetyTags: ['X-card', 'lines-and-veils'] }
  }
  if (action.kind === 'apply') {
    const { client, accessToken } = clientFor(auth, true)
    const [discovery, own] = await request(auth, Promise.all([client.discoverLfg({ includeFull: true }), client.myApplications(accessToken)]))
    const post = discovery.find(item => item.post.postId === action.postId)?.post
    if (!post || own.some(item => item.postId === post.postId)) throw stopped()
    return { post }
  }
  const host = await readMcpCommunityLfgHost(auth, action.postId)
  if (action.kind === 'close') return host
  if (action.kind === 'bind') {
    const accepted = host.applications.filter(item => item.status === 'accepted')
    const requested = new Set(action.bindings.map(binding => binding.applicationId))
    const actors = new Set(action.bindings.map(binding => binding.actorKey))
    if (requested.size !== accepted.length || actors.size !== accepted.length || requested.size !== action.bindings.length
      || accepted.some(item => !requested.has(item.applicationId))) throw stopped()
    return { applications: accepted }
  }
  const participantIds = action.kind === 'promote' ? [action.absentApplicationId, action.replacementApplicationId] : [action.applicationId]
  const applications = host.applications.filter(item => participantIds.includes(item.applicationId))
  if (applications.length !== participantIds.length) throw mcpUnavailable()
  return { applications, attendance: host.attendance.filter(item => participantIds.includes(item.applicationId)) }
}

async function originalMutation(auth: McpAuthorization, id: string, digest: string) {
  const row = await readMcpReceipt(auth.scopeKey, id)
  if (!row?.nativeLfgChange || row.name !== 'storyforge_community_lfg_change') throw mcpUnavailable()
  if (row.nativeLfgChange.digest !== digest || !['committed', 'needs_verification'].includes(row.state)) throw stopped()
  return { row, receipt: row.nativeLfgChange }
}

export async function prepareMcpLfgChange(auth: McpAuthorization, args: Mutation) {
  const { baseUrl } = assertRecruitment(auth, true)
  const digest = await hashCanonicalValue(args.action)
  const original = args.recoverOperationId ? await originalMutation(auth, args.recoverOperationId, digest) : undefined
  const evidence = original ? {} : await reviewAction(auth, args.action)
  return { action: args.action, baseUrl, digest, evidence, evidenceHash: await hashCanonicalValue(evidence),
    originalRequestId: original?.receipt.requestId }
}

export type McpLfgChangeReview = Awaited<ReturnType<typeof prepareMcpLfgChange>>

async function sendChange(auth: McpAuthorization, action: Action, retained: McpCommunityRecruitmentReceipt) {
  const { client, accessToken } = clientFor(auth, true)
  const common = { accessToken, requestId: retained.requestId }
  switch (action.kind) {
    case 'profile': {
      const { kind: _kind, ...fields } = action
      return request(auth, client.upsertProfile({ ...common, ...fields, bio: '' }))
    }
    case 'create': {
      const { kind: _kind, ...fields } = action
      return request(auth, client.createLfg({ ...common, ...fields, safetyTags: ['X-card', 'lines-and-veils'] }))
    }
    case 'apply': return request(auth, client.applyToLfg({ ...common, postId: action.postId, characterPreference: action.characterPreference, note: action.note }))
    case 'decide': return request(auth, client.decideApplication({ ...common, applicationId: action.applicationId, decision: action.decision }))
    case 'close': return request(auth, client.closeLfg({ ...common, postId: action.postId, status: action.status }))
    case 'attendance': return request(auth, client.markAttendance({ ...common, applicationId: action.applicationId, status: action.status }))
    case 'promote': return request(auth, client.promoteWaitlist({ ...common, absentApplicationId: action.absentApplicationId,
      replacementApplicationId: action.replacementApplicationId }))
    case 'bind': {
      const bindings = await request(auth, client.bindRoomHandoffs({ ...common, postId: action.postId, roomId: action.roomId,
        releaseHash: action.releaseHash, bindings: action.bindings, expiresAt: retained.createdAt + 24 * 60 * 60_000 }))
      if (bindings.length !== action.bindings.length || bindings.some(row => row.postId !== action.postId || row.roomId !== action.roomId
        || row.releaseHash !== action.releaseHash || !action.bindings.some(item => item.actorKey === row.actorKey && item.applicationId === row.applicationId))) {
        throw new ProjectCopyError('/source_de28d3101ae4b38e29a3801f', 'The native room binding receipt does not match the reviewed request.')
      }
      return { bindings }
    }
  }
}

export async function sendMcpLfgChange(auth: McpAuthorization, args: Mutation, review: McpLfgChangeReview, stage: McpReceipt,
  record: (receipt: McpCommunityRecruitmentReceipt) => Promise<void>) {
  assertRecruitment(auth, true)
  const retained = { digest: review.digest, requestId: review.originalRequestId ?? stage.id.slice(3), createdAt: stage.createdAt }
  const perform = async () => {
    const original = args.recoverOperationId ? await originalMutation(auth, args.recoverOperationId, review.digest) : undefined
    if (original?.row.state === 'committed' && original.row.result) return original.row.result
    if (!original && await hashCanonicalValue(await reviewAction(auth, args.action)) !== review.evidenceHash) throw stopped()
    const receipt = original?.receipt ?? retained
    await record(receipt)
    const submitted = await sendChange(auth, args.action, receipt)
    const result = { requestId: receipt.requestId, receipt: submitted }
    if (original) await updateMcpReceipt({ scopeKey: auth.scopeKey, id: original.row.id, expectedState: 'needs_verification',
      patch: { state: 'committed', result, message: undefined } })
    return result
  }
  return navigator.locks?.request
    ? navigator.locks.request('storyforge-community-request:' + retained.requestId, { signal: auth.signal }, perform)
    : perform()
}

export async function prepareMcpLfgRoom(auth: McpAuthorization, args: Claim) {
  const workspace = await localWorkspace(auth)
  const { client, accessToken } = clientFor(auth, true)
  const [participation, release] = await Promise.all([
    request(auth, client.myParticipation(accessToken)),
    readCommunityRoomRelease(workspace.scope, args.releaseHash).catch(() => { throw mcpUnavailable() }),
  ])
  const member = participation.find(item => item.application.applicationId === args.applicationId)
  if (member?.application.status !== 'accepted' || member.post.releaseHash !== args.releaseHash || member.post.postId !== member.application.postId) throw mcpUnavailable()
  return { baseUrl: client.baseUrl, workTitle: workspace.title, releaseId: release.id, releaseTitle: release.label,
    releaseHash: release.contentHash, worldGroupId: workspace.worldGroupId, applicationId: member.application.applicationId,
    postTitle: member.post.title, revision: await hashCanonicalValue({ application: member.application, releaseId: release.id, workspace }) }
}

export type McpLfgRoomReview = Awaited<ReturnType<typeof prepareMcpLfgRoom>>

export async function prepareMcpLfgRoomEntry(auth: McpAuthorization, args: Claim, approved: McpLfgRoomReview) {
  if ((await prepareMcpLfgRoom(auth, args)).revision !== approved.revision) throw stopped()
  const workspace = await localWorkspace(auth)
  const { client, accessToken } = clientFor(auth, true)
  const { applicationId, ...handoff } = await request(auth, client.claimRoomHandoff({ accessToken, applicationId: args.applicationId }))
  if (applicationId !== args.applicationId || handoff.releaseHash !== approved.releaseHash || handoff.expiresAt <= Date.now()) throw stopped()
  const entry = await prepareCommunityRoomEntry({ scope: workspace.scope, worldGroupId: approved.worldGroupId,
    handoff: { ...handoff, memberAccessToken: accessToken }, signal: auth.signal, assertAuthorized: async () => {
      assertRecruitment(auth, true)
      if (Dexie.currentTransaction) guardMcpTransaction(auth, Dexie.currentTransaction)
      await localWorkspace(auth)
    } })
  const { state, ...opened } = entry
  return { state, opened: { ...opened, projectId: workspace.scope.projectId, workId: workspace.scope.workId, releaseHash: handoff.releaseHash,
    roomId: handoff.roomId, actorKey: handoff.actorKey, expiresAt: handoff.expiresAt, applicationId, playerConfirmationPending: true } }
}

export function readMcpLfgPreparedRoomResult(auth: McpAuthorization, result: object) {
  const workspace = assertRecruitment(auth, true).workspace
  const room = result as Partial<Awaited<ReturnType<typeof prepareMcpLfgRoomEntry>>['opened']>
  const pending = Boolean(workspace && room.sessionId && room.roomId && room.actorKey
    && hasPendingCommunityRoomEntry(workspace.scope, room.sessionId, room.roomId, room.actorKey))
  return { ...result, playerConfirmationPending: pending }
}
