import { afterEach, expect, it } from 'vitest'
import { importTextOpenWorldCreatorMediaBlobV1 } from '../../src/lib/product-production/service'
import { readMediaBlobObjectData } from '../../src/lib/product-production/media-blob-store'
import { seedCreatorMediaWorkspace } from '../helpers/creator-media-workspace'
import { db } from '../../src/lib/db/schema'
import { mcpReceiptResult } from '../../src/lib/storyforge-mcp/receipts'
import { seedMcpAuthoredWorld } from '../helpers/mcp-authored-world'
import { assertWorkspaceCommitAuthority, prepareMcpGrant, readAuthorizedWorkspace } from '../../src/lib/storyforge-mcp/authorization'
import { inspectMcpOpenWorldRuntimeHead, recoverMcpOpenWorldRuntimeHeadRepair, repairMcpOpenWorldRuntimeHead } from '../../src/lib/storyforge-mcp/open-world-saves'

afterEach(() => db.close())

it('MCP只修复精确核对的运行缓存并回读原生回执', async () => {
  await db.open()
  const { projectId, sessionId } = await seedMcpAuthoredWorld('preview')
  const foreign = await seedMcpAuthoredWorld('preview')
  const grant = await prepareMcpGrant('workspace-author', projectId)
  const auth = { ...grant, signal: new AbortController().signal, expiresAt: Date.now() + 20_000 }
  const owner = await readAuthorizedWorkspace(auth)
  const events = await db.productRuntimeEvents.where('sessionId').equals(sessionId).toArray()
  await expect(inspectMcpOpenWorldRuntimeHead(owner, foreign.sessionId)).rejects.toMatchObject({ state: 'not_available' })
  await db.productRuntimeSessions.update(sessionId, { runtimeHeadStateHash: 'f'.repeat(64) })
  const preview = await inspectMcpOpenWorldRuntimeHead(owner, sessionId)
  expect(preview.inspection).toMatchObject({ cachedStateHash: 'f'.repeat(64), repairable: true })
  const input = { sessionId, requestKey: 'head-repair', expectedRevision: preview.expectedRevision }
  await db.productRuntimeSessions.update(sessionId, { runtimeHeadStateHash: 'e'.repeat(64) })
  await expect(repairMcpOpenWorldRuntimeHead(owner, auth, input, 'head-failed')).rejects.toMatchObject({ state: 'conflict' })
  expect((await db.productRuntimeSessions.get(sessionId))?.lastRuntimeHeadRepair).toBeUndefined()

  const current = await inspectMcpOpenWorldRuntimeHead(owner, sessionId)
  const repaired = await repairMcpOpenWorldRuntimeHead(owner, auth, { ...input, expectedRevision: current.expectedRevision }, 'head-completed')
  expect(repaired).toEqual({ sessionId, operationId: 'head-completed', health: 'available',
    sequence: current.inspection.latestSequence, stateHash: current.inspection.canonicalStateHash })
  expect(await recoverMcpOpenWorldRuntimeHeadRepair(owner, sessionId, 'head-completed')).toEqual(repaired)
  expect((await inspectMcpOpenWorldRuntimeHead(owner, sessionId)).inspection).toMatchObject({ code: 'valid', repairable: false })
  expect(await db.productRuntimeEvents.where('sessionId').equals(sessionId).toArray()).toEqual(events)
}, 30_000)

it('keeps the local filename private on replay of a legacy creator image receipt', () => {
  const result = { fileName: 'private-original.png', contentHash: 'c'.repeat(64), slotKey: 'slot' }
  const response = mcpReceiptResult({ id: 'old-creator-media', scopeKey: 'local', name: 'storyforge_open_world_creator_media_stage',
    requestKey: 'original-key', inputHash: 'a'.repeat(64), state: 'committed', createdAt: 1, updatedAt: 2, expiresAt: 3, build: 'previous', result })
  expect(response.result).toEqual({ contentHash: result.contentHash, slotKey: result.slotKey })
  expect(result.fileName).toBe('private-original.png')
})

it('checks the live author grant again before reusing a deduplicated image', async () => {
  await db.open()
  const { scope, productionId, buildId } = await seedCreatorMediaWorkspace()
  const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='), c => c.charCodeAt(0)).buffer
  const input = { scope, productionId, buildId, data: PNG }
  const controller = new AbortController()
  const auth = { ...await prepareMcpGrant('workspace-author', scope.projectId), signal: controller.signal, expiresAt: Date.now() + 20_000 }
  const assertAllowed = () => assertWorkspaceCommitAuthority(auth)
  const first = await importTextOpenWorldCreatorMediaBlobV1(input, assertAllowed)
  const repeated = await importTextOpenWorldCreatorMediaBlobV1(input, assertAllowed)
  expect(repeated).toEqual(first)
  expect(first).toMatchObject({ mimeType: 'image/png', width: 1, height: 1, byteSize: PNG.byteLength })
  expect(await readMediaBlobObjectData({ scope: scope, blobObjectId: first.blobObjectId })).toEqual(PNG)
  controller.abort()
  await expect(importTextOpenWorldCreatorMediaBlobV1(input, assertAllowed)).rejects.toMatchObject({ state: 'not_available' })
  expect(await db.mediaBlobObjects.where('workId').equals(scope.workId).count()).toBe(1)
})
