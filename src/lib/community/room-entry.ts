import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import { db } from '../db/schema'
import type { OnlineRoomJoinHandoffV1 } from '../online/http-transport'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { createProductRuntimeInstance } from '../product/runtime-instances'
import { isTtrpgRuntimeContentV2 } from '../ttrpg/content-version'
import type { ProductRelease, WorkspaceScope } from '../types'
import { readOwnedRows, resolveScope } from '../workspace/scope'

export async function readCommunityTtrpgRelease(scopeInput: WorkspaceScope, releaseHash: string): Promise<ProductRelease> {
  const scope = await resolveScope({ scope: scopeInput })
  const releases = await readOwnedRows<ProductRelease>(scope, 'productReleases', { owner: 'work' })
  const release = releases.find(row => row.productType === 'ttrpg' && row.contentHash === releaseHash)
  if (!release?.id) throw new ProjectCopyError('/source_317ee782a290578c6d953862', '这部作品中没有该跑团发行版本，请先领取或导入，再进入在线房间。')
  return release
}

export async function readCommunityRoomRelease(scope: WorkspaceScope, releaseHash: string) {
  const release = await readCommunityTtrpgRelease(scope, releaseHash)
  const { runtimePackage } = await verifyProductRuntimeSource({ scope, source: { kind: 'release', productReleaseId: release.id! }, ttrpgProtocol: 2 })
  if (!runtimePackage.ttrpg || isTtrpgRuntimeContentV2(runtimePackage.ttrpg)) throw new ProjectCopyError('/source_eb57052ae142d5db26e19163', '这份跑团发行版本尚未开放在线桌面。')
  return release
}

export async function prepareCommunityRoomEntry(input: {
  scope: WorkspaceScope; worldGroupId: number | null; handoff: OnlineRoomJoinHandoffV1;
  assertAuthorized?: () => Promise<void>; signal?: AbortSignal
}) {
  const { scope, worldGroupId, handoff, assertAuthorized } = input
  if (handoff.expiresAt <= Date.now()) throw new ProjectCopyError('/source_7a85168636c98f10a65ee54a', '在线席位已过期。')
  const release = await readCommunityRoomRelease(scope, handoff.releaseHash)
  const start = async () => {
    await assertAuthorized?.()
    const sessions = await db.productRuntimeSessions.where('projectId').equals(scope.projectId).toArray()
    const session = sessions.find(row => row.kind === 'ttrpg' && row.status !== 'archived' && row.productReleaseId === release.id
      && row.projectId === scope.projectId && row.workId === scope.workId && row.worldId === scope.worldId && (row.worldGroupId ?? null) === worldGroupId)
      ?? await createProductRuntimeInstance({ scope, kind: 'ttrpg', title: getProjectCopy().text('/source_9fe91a56b1423774431ee3aa', { p0: `${(release.label)}` }),
        productSource: { kind: 'release', productReleaseId: release.id! }, worldGroupId }, assertAuthorized)
    if (!session.id) throw new ProjectCopyError('/source_2c34bcf532193bd48b49af42', '无法读回在线跑团的本地存档。')
    return session.id
  }
  const lock = `storyforge-community-room:${scope.projectId}:${scope.workId}:${release.id}:${worldGroupId ?? 'root'}`
  const sessionId = navigator.locks?.request ? await navigator.locks.request(lock, { signal: input.signal }, start) : await start()
  await assertAuthorized?.()
  if (handoff.expiresAt <= Date.now()) throw new ProjectCopyError('/source_7a85168636c98f10a65ee54a', '在线席位已过期。')
  const key = crypto.randomUUID()
  pendingRoomEntry = { key, scope, sessionId, worldGroupId, handoff }
  return { sessionId, path: `/ttrpg/room?project=${scope.projectId}&work=${scope.workId}&session=${sessionId}`, state: { onlineHandoffKey: key } }
}

interface PendingRoomEntry {
  key: string
  scope: WorkspaceScope
  sessionId: number
  worldGroupId: number | null
  handoff: OnlineRoomJoinHandoffV1
}

// Only the opaque key travels through navigation history. Account and invite credentials stay in this browser document.
let pendingRoomEntry: PendingRoomEntry | undefined

export function readCommunityRoomEntry(key: unknown, scope: WorkspaceScope | null, sessionId: number | null) {
  const entry = pendingRoomEntry
  if (!entry || !scope || entry.handoff.expiresAt <= Date.now() || entry.key !== key || entry.sessionId !== sessionId || entry.scope.projectId !== scope.projectId
    || entry.scope.workId !== scope.workId || entry.scope.worldId !== scope.worldId) return null
  return entry
}

export function clearCommunityRoomEntry(key: string) {
  if (pendingRoomEntry?.key === key) pendingRoomEntry = undefined
}

export function hasPendingCommunityRoomEntry(scope: WorkspaceScope, sessionId: number, roomId: string, actorKey: string) {
  const entry = readCommunityRoomEntry(pendingRoomEntry?.key, scope, sessionId)
  return Boolean(entry && entry.handoff.roomId === roomId && entry.handoff.actorKey === actorKey)
}
