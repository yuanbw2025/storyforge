import { expect, test, type Page } from '@playwright/test'
import { Client, type ClientOptions } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { _electron } from 'playwright'
import JSZip from 'jszip'
import { bookChapterOutline, bookFoundation, bookMemory, bookVolumeOutline, BOOK_IDEA, finale, prologue } from '../helpers/longform-book-fixture'
import { xlsxImportFixtureV1 } from '../fixtures/xlsx-import'
import { installBrowserServiceCapacityFixtureV1 } from './helpers/browser-ai-config'

interface ToolResponse {
  state: string
  message?: string
  operationId?: string
  result?: Record<string, unknown>
}

async function openHome(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('storyforge_guide_completed', 'e2e')
    if (!localStorage.getItem('sf_lang')) localStorage.setItem('sf_lang', 'zh-CN')
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: async (text: string) => { (window as Window & { suiteClipboard?: string }).suiteClipboard = text },
    })
  })
  await page.goto('./home/settings')
  await expect(page.getByRole('region', { name: 'StoryForge MCP' })).toBeVisible({ timeout: 30_000 })
}

async function connect(page: Page, authorization: string, options?: ClientOptions) {
  await page.getByRole('button', { name: authorization, exact: true }).click()
  await page.getByRole('button', { name: '复制 MCP JSON', exact: true }).click()
  const config = await page.evaluate(() => {
    const text = (window as Window & { suiteClipboard?: string }).suiteClipboard!
    return JSON.parse(text).mcpServers.storyforge as { command: string; args: string[]; env: Record<string, string> }
  })
  const client = new Client({ name: 'storyforge-e2e', version: '1.0.0' }, options)
  await client.connect(new StdioClientTransport({ ...config, stderr: 'pipe' }))
  return client
}

async function invoke(client: Client, name: string, args: Record<string, unknown> = {}): Promise<ToolResponse> {
  const response = await client.callTool({ name: 'storyforge_' + name, arguments: args })
  return response.structuredContent as unknown as ToolResponse
}

interface McpTestAttachment { id: string; size: number; sha256: string; mimeType: string }

async function readMcpAttachment(client: Client, file: McpTestAttachment, concurrency = 1) {
  const length = 49_152
  const chunks: Buffer[] = []
  for (let start = 0; start < Math.max(1, file.size); start += length * concurrency) {
    const count = Math.min(concurrency, Math.ceil((Math.max(1, file.size) - start) / length))
    const parts = await Promise.all(Array.from({ length: count }, async (_, index) => {
      const offset = start + index * length
      const part = await invoke(client, 'attachment_read', { attachmentId: file.id, offset, length })
      expect(part.state).toBe('available')
      expect(part.result?.nextOffset).toBe(offset + length < file.size ? offset + length : null)
      return Buffer.from(part.result?.data as string, 'base64')
    }))
    chunks.push(...parts)
  }
  const bytes = Buffer.concat(chunks)
  expect(bytes).toHaveLength(file.size)
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(file.sha256)
  return bytes
}

async function waitForOperation(client: Client, operationId: string, state: string, timeout = 30_000) {
  let result: ToolResponse | undefined
  await expect.poll(async () => {
    result = await invoke(client, 'operation_get', { operationId })
    return result.state
  }, { timeout }).toBe(state)
  return result!
}

async function simulateMcpReplyLoss(page: Page, operationId: string, state: 'running' | 'conflict' = 'running') {
  await page.evaluate(async ({ operationId, state }) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const opening = indexedDB.open('storyforge-external-mcp')
      opening.onsuccess = () => resolve(opening.result)
      opening.onerror = () => reject(opening.error)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction('receipts', 'readwrite')
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
        const store = tx.objectStore('receipts')
        const existing = store.get(operationId)
        existing.onsuccess = () => store.put({ ...existing.result, state, result: undefined, message: undefined })
      })
    } finally { database.close() }
  }, { operationId, state })
}

async function createFixture(page: Page, purpose: 'independent-work' | 'world-engine', title: string) {
  return page.evaluate(async ({ purpose, title }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { useWorldNodeStore } = await load<typeof import('../../src/stores/world-node')>('/storyforge/src/stores/world-node.ts')
    const { exportProjectJSON } = await load<typeof import('../../src/lib/export/json-export')>('/storyforge/src/lib/export/json-export.ts')
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { scope } = await createWorkspace({
      name: title, description: '', genres: ['fantasy'], status: 'drafting', targetWordCount: 10_000,
    }, { purpose, kind: 'novel', novelProfile: 'long' })
    await useWorldNodeStore.getState().ensureRootWorld(scope)
    const root = await db.worldNodes.where('projectId').equals(scope.projectId).first()
    if (root?.id == null) throw Error('Native world map fixture did not create its root.')
    return { projectId: scope.projectId, worldNodeId: root.id, nodeName: root.name, backup: await exportProjectJSON(scope.projectId) }
  }, { purpose, title })
}

test('MCP reads the formal open world player and executes scoped native moves and transactions', async ({ page }) => {
  test.setTimeout(180_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const sessionPath = '/storyforge/tests/helpers/text-open-world-product-session.ts'
    const packagePath = '/storyforge/tests/helpers/text-open-world-vnext-fixture.ts'
    const { createGovernedTextOpenWorldSessionFixtureV1 } = await import(sessionPath) as typeof import('../helpers/text-open-world-product-session')
    const { createTextOpenWorldVNextFixture } = await import(packagePath) as typeof import('../helpers/text-open-world-vnext-fixture')
    const createSave = async (name: string, runtimeShape: 'vnext-only' | 'legacy-only' = 'vnext-only') => {
      const created = await createGovernedTextOpenWorldSessionFixtureV1({ name, runtimeShape, textOpenWorldVNext: createTextOpenWorldVNextFixture() })
      return { projectId: created.scope.projectId, sessionId: created.session.id!, releaseId: created.release.id!,
        releaseHash: created.release.contentHash, runtimeSourceHash: created.session.runtimeSourceHash! }
    }
    return { owned: await createSave('开放世界 MCP 主项目'), foreign: await createSave('另一开放世界'), legacy: await createSave('开放世界历史存档', 'legacy-only') }
  })
  const { projectId, sessionId, runtimeSourceHash, releaseId, releaseHash } = fixture.owned
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const view = (screen: string, save = sessionId) => invoke(client, 'open_world_player_view', { sessionId: save, view: screen })
    const head = (value: ToolResponse) => ({ sessionId, runtimeSourceHash, baseSequence: value.result?.baseSequence, baseStateHash: value.result?.baseStateHash })
    const run = (value: ToolResponse, action: Record<string, unknown>, requestKey: string) => invoke(client, 'open_world_player_action', { ...head(value), action, requestKey })
    const confirm = async (request: ToolResponse, label: string) => {
      expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
      await expect(dialog).toContainText(label)
      await approve()
      return waitForOperation(client, request.operationId!, 'committed', 45_000)
    }
    expect((await client.listTools()).tools.map(tool => tool.name)).toEqual(expect.arrayContaining([
      'storyforge_open_world_player_view', 'storyforge_open_world_player_action',
    ]))
    const scene = await view('scene')
    expect(scene.result).toMatchObject({ sessionId, releaseId, runtimeSourceHash, rules: 'current', data: { hud: { location: { title: '盐港广场' } } } })
    const checkpoint = await confirm(await invoke(client, 'open_world_player_checkpoint_save', { sessionId,
      baseSequence: scene.result?.baseSequence, baseStateHash: scene.result?.baseStateHash,
      name: '盐港采购前', requestKey: 'open-world-save-before-trade' }), '盐港采购前')
    const checkpointId = checkpoint.result?.checkpointId as number
    const checkpointHash = checkpoint.result?.checkpointHash as string
    expect(checkpoint.result).toMatchObject({ purpose: 'manual', throughSequence: scene.result?.baseSequence })
    expect((await invoke(client, 'open_world_player_checkpoint_list', { sessionId })).result?.checkpoints).toMatchObject([checkpoint.result])
    expect((await invoke(client, 'open_world_player_checkpoint_inspect', { sessionId, checkpointId })).result).toMatchObject({ valid: true })
    expect((await view('scene', fixture.foreign.sessionId)).state).toBe('not_available')
    expect((await view('quests')).result?.data).toMatchObject({ entries: expect.arrayContaining([expect.objectContaining({ title: '断流的盐渠' })]) })
    expect(JSON.stringify((await view('quests')).result?.data)).not.toContain('交付短缺物资')
    expect((await view('inventory')).result?.data).toMatchObject({ summary: { currency: { amount: 20 } } })
    expect((await view('character')).result?.data).toBeTruthy()
    expect((await view('world-record')).result?.data).toHaveProperty('encyclopedia')
    expect((await view('combat')).result?.data).toBeNull()
    expect((await view('versions')).result?.data).toBeTruthy()

    type Economy = import('../../src/lib/open-world/player-crafting-economy').TextOpenWorldPlayerCraftingEconomyProjectionV1
    type Map = import('../../src/lib/open-world/player-map').TextOpenWorldPlayerMapProjectionV1
    const economy = await view('economy')
    const commodity = (economy.result?.data as Economy).vendors.flatMap(vendor => vendor.buy).find(item => item.title === '盐晶')!
    const buy = { surface: 'economy', kind: 'buy', actionKey: commodity.action!.actionKey, targetKey: commodity.action!.targetKey, itemKey: commodity.operationItemKey, quantity: 2 }
    expect((await run(economy, { ...buy, quantity: commodity.maximumQuantity + 1 }, 'open-world-too-many')).state).toBe('not_available')
    const buying = await run(economy, buy, 'open-world-buy')
    expect((await view('economy')).result?.data).toMatchObject({ currency: { amount: 20 } })
    const bought = await confirm(buying, '盐晶')
    expect(bought.result).toMatchObject({ phase: 'terminal', status: 'succeeded', outcomeCommitted: true, location: { title: '盐港广场' } })
    const materials = await view('economy')
    expect(materials.result?.data).toMatchObject({ currency: { amount: 16 } })
    const recipe = (materials.result?.data as Economy).crafting.learnedRecipes.find(entry => entry.title === '盐露药剂')!
    const craft = { surface: 'economy', kind: 'craft', actionKey: recipe.action!.actionKey, targetKey: recipe.operationTargetKey, quantity: 1 }
    await confirm(await run(materials, craft, 'open-world-craft'), '盐露药剂')
    expect((await view('inventory')).result?.data).toMatchObject({ items: expect.arrayContaining([expect.objectContaining({ title: '盐露药剂', quantity: 1 })]) })
    const map = await view('map')
    const location = (map.result?.data as Map).locations.find(entry => entry.title === '断脊渠口')!
    expect(location).toMatchObject({ knowledge: 'heard', description: null })
    const travel = { surface: 'map', actionKey: location.ordinaryTravelOptions[0].actionKey, targetKey: location.locationKey }
    expect((await run(map, { ...travel, targetKey: 'location.outside-fiction' }, 'open-world-unseen-location')).state).toBe('not_available')
    expect((await run(materials, travel, 'open-world-stale-head')).state).toBe('conflict')
    expect((await invoke(client, 'open_world_player_action', { ...head(map), runtimeSourceHash: 'a'.repeat(64), action: travel, requestKey: 'open-world-wrong-release' })).state).toBe('conflict')
    const moved = await confirm(await run(map, travel, 'open-world-travel'), '断脊渠口')
    expect(moved.result).toMatchObject({ outcomeCommitted: true, location: { title: '断脊渠口' } })
    expect((await view('map')).result?.data).toMatchObject({ currentLocationKey: location.locationKey })
    expect((await view('notifications')).result?.data).toEqual(expect.any(Array))
    await simulateMcpReplyLoss(page, buying.operationId!)
    expect((await waitForOperation(client, buying.operationId!, 'committed')).result).toEqual(bought.result)

    const atEncounter = await view('scene')
    const encounter = (atEncounter.result?.data as { actions: Array<{ actionKey: string; targetKey: string; label: string }> })
      .actions.find(entry => entry.label === '迎战盐鬣犬')!
    const start = { surface: 'scene', actionKey: encounter.actionKey, targetKey: encounter.targetKey }
    const countRetryPoints = () => page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.productRuntimeCheckpoints.where('sessionId').equals(sessionId).filter(row => row.purpose === 'combat-retry').count()
    }, sessionId)
    const interrupted = await run(atEncounter, start, 'open-world-interrupted-combat')
    expect(interrupted.state).toBe('awaiting_author')
    await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const table = db.productRuntimeEvents
      const block = (_id: unknown, row: import('../../src/lib/types').ProductRuntimeEvent) => {
        if (row.sessionId !== sessionId || row.type !== 'text-open-world.command.committed' || row.actorKey !== 'player') return
        table.hook('creating').unsubscribe(block)
        throw new Error('MCP fixture interruption after combat checkpoint')
      }
      table.hook('creating').subscribe(block)
    }, sessionId)
    await approve()
    await waitForOperation(client, interrupted.operationId!, 'needs_verification')
    expect(await countRetryPoints()).toBe(0)
    expect((await view('combat')).result?.data).toBeNull()
    await confirm(await run(atEncounter, start, 'open-world-start-native-combat'), '迎战盐鬣犬')
    expect(await countRetryPoints()).toBe(1)
    type Combat = import('../../src/lib/open-world/player-combat').TextOpenWorldPlayerCombatProjectionV1
    const battle = await view('combat')
    const attack = (battle.result?.data as Combat).actions.find(entry => entry.label === '普通攻击')!
    const attackRequest = { surface: 'combat', actionKey: attack.actionKey, targetKey: attack.validEnemyTargetKeys[0] }
    expect((await run(battle, { ...attackRequest, targetKey: 'combatant.foreign' }, 'open-world-foreign-enemy')).state).toBe('not_available')
    await confirm(await run(battle, attackRequest, 'open-world-attack-native-enemy'), '普通攻击')
    expect(JSON.stringify((await view('combat')).result?.data)).toContain('来客使用普通攻击')

    const creation = await invoke(client, 'product_runtime_create', { requestKey: 'open-world-native-second-save', releaseId, releaseHash, title: '同发行另一局' })
    expect(creation.state).toBe('awaiting_author')
    await approve()
    const fresh = await waitForOperation(client, creation.operationId!, 'committed')
    expect(fresh.result).toMatchObject({ title: '同发行另一局', kind: 'text-open-world', runtimeSourceHash })
    expect((await view('scene', fresh.result?.sessionId as number)).result?.data).toMatchObject({ hud: { location: { title: '盐港广场' } } })
    expect((await view('scene')).result?.data).toMatchObject({ hud: { location: { title: '断脊渠口' } } })
    const forkArgs = { sessionId, checkpointId, checkpointHash, title: '采购前的独立时间线' }
    const getRemoval = () => invoke(client, 'open_world_player_save_delete_preview', { sessionId })
    const beforeFork = await getRemoval()
    expect(beforeFork.result?.childCount).toBe(0)
    expect((await invoke(client, 'open_world_player_fork', { ...forkArgs, sessionId: fresh.result?.sessionId,
      requestKey: 'open-world-someone-elses-checkpoint' })).state).toBe('not_available')
    expect((await invoke(client, 'open_world_player_fork', { ...forkArgs, checkpointHash: '0'.repeat(64),
      requestKey: 'open-world-wrong-checkpoint-revision' })).state).toBe('conflict')
    const forkRequest = await invoke(client, 'open_world_player_fork', { ...forkArgs, requestKey: 'open-world-restore-older-branch' })
    const branch = await confirm(forkRequest, '采购前的独立时间线')
    expect(branch.result).toMatchObject({ releaseId, parentSessionId: sessionId, parentThroughSequence: checkpoint.result?.throughSequence })
    expect((await view('economy', branch.result?.sessionId as number)).result?.data).toMatchObject({ location: { title: '盐港广场' }, currency: { amount: 20 } })
    expect((await view('scene')).result?.data).toMatchObject({ hud: { location: { title: '断脊渠口' } } })
    const saveCenter = await invoke(client, 'open_world_player_saves', { sessionId })
    expect(saveCenter.state).toBe('available')
    expect(JSON.stringify(saveCenter.result)).toContain('采购前的独立时间线')
    await simulateMcpReplyLoss(page, checkpoint.operationId!)
    expect((await waitForOperation(client, checkpoint.operationId!, 'committed')).result).toEqual(checkpoint.result)
    await simulateMcpReplyLoss(page, forkRequest.operationId!)
    expect((await waitForOperation(client, forkRequest.operationId!, 'committed')).result).toEqual(branch.result)
    expect((await invoke(client, 'open_world_player_save_delete', { sessionId,
      expectedRevision: beforeFork.result?.expectedRevision, requestKey: 'open-world-stale-removal' })).state).toBe('conflict')

    const inspect = () => invoke(client, 'open_world_player_checkpoint_inspect', { sessionId, checkpointId })
    const originalCheckpoint = await inspect()
    await page.evaluate(async checkpointId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.productRuntimeCheckpoints.update(checkpointId, { stateJson: '{}' })
    }, checkpointId)
    const damaged = await inspect()
    expect(damaged.result).toMatchObject({ valid: false })
    const changeCheckpoint = (name: string, revision: unknown, requestKey: string) => invoke(client, name, {
      sessionId, checkpointId, expectedRevision: revision, requestKey,
    })
    expect((await changeCheckpoint('open_world_player_checkpoint_repair', originalCheckpoint.result?.expectedRevision,
      'open-world-stale-repair')).state).toBe('conflict')
    const repair = await changeCheckpoint('open_world_player_checkpoint_repair', damaged.result?.expectedRevision, 'open-world-checkpoint-repair')
    const repaired = await confirm(repair, '盐港采购前')
    expect(repaired.result).toMatchObject({ valid: true, checkpointId, checkpointHash })
    await simulateMcpReplyLoss(page, repair.operationId!)
    expect((await waitForOperation(client, repair.operationId!, 'committed')).result).toEqual(repaired.result)

    const removedCheckpoint = await confirm(await changeCheckpoint('open_world_player_checkpoint_delete', repaired.result?.expectedRevision,
      'open-world-checkpoint-remove'), '盐港采购前')
    expect(removedCheckpoint.result).toMatchObject({ sessionId, checkpointId, snapshotId: expect.any(Number) })
    expect((await inspect()).state).toBe('not_available')
    const afterFork = await getRemoval()
    expect(afterFork.result?.childCount).toBe(1)
    const remove = (requestKey: string) => invoke(client, 'open_world_player_save_delete', {
      sessionId, expectedRevision: afterFork.result?.expectedRevision, requestKey,
    })
    const interruptedDelete = await remove('open-world-interrupted-save-delete')
    expect(interruptedDelete.state).toBe('awaiting_author')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const table = db.snapshots
      const block = (changes: Record<string, unknown>) => {
        if (!changes.authorEditReceipt) return
        table.hook('updating').unsubscribe(block)
        throw new Error('MCP fixture interruption before saving native deletion receipt')
      }
      table.hook('updating').subscribe(block)
    })
    await approve()
    await waitForOperation(client, interruptedDelete.operationId!, 'needs_verification')
    expect((await getRemoval()).result?.childCount).toBe(1)
    const removeRequest = await remove('open-world-remove-original-save')
    const removed = await confirm(removeRequest, '保留的独立分支数 1')
    expect(removed.result).toMatchObject({ sessionId, detachedSessionIds: [branch.result?.sessionId], snapshotId: expect.any(Number) })
    expect((await view('scene')).state).toBe('not_available')
    expect((await view('economy', branch.result?.sessionId as number)).result?.data).toMatchObject({ currency: { amount: 20 } })
    expect((await view('scene', fresh.result?.sessionId as number)).state).toBe('available')
    await simulateMcpReplyLoss(page, removeRequest.operationId!)
    expect((await waitForOperation(client, removeRequest.operationId!, 'committed')).result).toEqual(removed.result)
  } finally { await client.close() }

  await page.goto('./home/settings?project=' + fixture.legacy.projectId)
  const legacy = await connect(page, '授权操作当前工作区')
  try {
    const replies = await invoke(legacy, 'open_world_player_view', { sessionId: fixture.legacy.sessionId })
    expect(replies.result).toMatchObject({ sessionId: fixture.legacy.sessionId, rules: 'legacy' })
    expect((await invoke(legacy, 'open_world_player_action', { sessionId: fixture.legacy.sessionId,
      baseSequence: replies.result?.baseSequence, baseStateHash: replies.result?.baseStateHash, runtimeSourceHash: fixture.legacy.runtimeSourceHash,
      requestKey: 'requires-current-open-world-source', action: { surface: 'map', actionKey: 'action.travel', targetKey: null } })).state).toBe('not_available')
  } finally { await legacy.close() }
})

test('MCP migrates an actual open world save into a compatible immutable release branch', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createGovernedTextOpenWorldSessionFixtureV1 } = await load<typeof import('../helpers/text-open-world-product-session')>('/storyforge/tests/helpers/text-open-world-product-session.ts')
    const { createTextOpenWorldVNextFixture } = await load<typeof import('../helpers/text-open-world-vnext-fixture')>('/storyforge/tests/helpers/text-open-world-vnext-fixture.ts')
    const { createFixtureProductReleaseManifestV1 } = await load<typeof import('../helpers/product-release-v1')>('/storyforge/tests/helpers/product-release-v1.ts')
    const { hashProductProductionValueV2 } = await load<typeof import('../../src/lib/product-production/hash')>('/storyforge/src/lib/product-production/hash.ts')
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const source = await createGovernedTextOpenWorldSessionFixtureV1({ name: '迁移开放世界', textOpenWorldVNext: createTextOpenWorldVNextFixture() })
    const foreign = await createGovernedTextOpenWorldSessionFixtureV1({ name: '另一作品版本', textOpenWorldVNext: createTextOpenWorldVNextFixture() })
    const target = structuredClone(source.runtimePackage)
    const presentation = target.textOpenWorldVNext!.modules.presentation
    const payload = presentation.payload as { tutorials: Array<{ body: string }> }
    payload.tutorials[0].body = '新版本补充了调查指引。'
    presentation.contentHash = 'd'.repeat(64)
    const newer = await createFixtureProductReleaseManifestV1({ runtimePackage: target, productionKey: source.release.productionKey,
      releaseVersion: 2, parentRelease: { releaseUid: source.manifest.lineage.releaseUid, releaseHash: source.manifest.releaseIdentityHash } })
    const targetReleaseId = await db.productReleases.add({ ...source.scope, productionKey: source.release.productionKey,
      productType: 'text-open-world', worldReleaseId: null, version: 2, label: '盐脊新指引 v2', manifestJson: JSON.stringify(newer),
      contentHash: await hashProductProductionValueV2(newer), createdAt: source.release.createdAt + 1000 })
    return { projectId: source.scope.projectId, sessionId: source.session.id!, originalReleaseId: source.release.id!,
      targetReleaseId, targetPackageHash: newer.packageHash, otherReleaseId: foreign.release.id! }
  })
  const { projectId, sessionId, targetReleaseId } = fixture
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const view = (save = sessionId) => invoke(client, 'open_world_player_view', { sessionId: save })
    const preview = () => invoke(client, 'open_world_player_migration_preview', { sessionId, targetReleaseId })
    const migrate = (previewHash: unknown, requestKey: string) => invoke(client, 'open_world_player_migrate', {
      sessionId, targetReleaseId, previewHash, requestKey, title: '迁移后的盐脊分支',
    })
    expect((await invoke(client, 'open_world_player_migration_preview', { sessionId, targetReleaseId: fixture.otherReleaseId })).state).toBe('not_available')
    expect((await view()).result?.releaseId).toBe(fixture.originalReleaseId)
    const old = await preview()
    expect(old.result).toMatchObject({ status: 'ready', source: { releaseVersion: 1 }, target: { releaseVersion: 2, releaseLabel: '盐脊新指引 v2' } })
    expect((await migrate('0'.repeat(64), 'old-world-migration-wrong-hash')).state).toBe('conflict')

    await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/open-world/action-executor.ts'
      const { executeTextOpenWorldActionV1 } = await import(path) as typeof import('../../src/lib/open-world/action-executor')
      await executeTextOpenWorldActionV1({ sessionId, actionKey: 'action.travel-port-ridge', targetKey: 'location.ridge-channel', confirmed: true })
    }, sessionId)
    expect((await migrate(old.result?.previewHash, 'old-world-migration-past-head')).state).toBe('conflict')
    const current = await preview()
    expect(current.result?.summary).toMatchObject({ locationLabel: '断脊渠口' })
    const interrupted = await migrate(current.result?.previewHash, 'old-world-migration-interruption')
    expect(interrupted.state).toBe('awaiting_author')
    await page.evaluate(async originalId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const table = db.productRuntimeSessions
      const block = (_id: unknown, row: import('../../src/lib/types').ProductRuntimeSession) => {
        if (row.parentSessionId !== originalId) return
        table.hook('creating').unsubscribe(block)
        throw new Error('MCP fixture interruption before migrated session insertion')
      }
      table.hook('creating').subscribe(block)
    }, sessionId)
    await approve()
    await waitForOperation(client, interrupted.operationId!, 'needs_verification')
    expect((await invoke(client, 'product_runtime_list')).result?.sessions).toHaveLength(1)
    const pending = await migrate(current.result?.previewHash, 'old-world-migration-author')
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText('盐脊新指引 v2')
    expect((await invoke(client, 'product_runtime_list')).result?.sessions).toHaveLength(1)
    await approve()
    const migrated = await waitForOperation(client, pending.operationId!, 'committed', 45_000)
    expect(migrated.result).toMatchObject({ parentSessionId: sessionId, targetReleaseVersion: 2, releaseId: targetReleaseId,
      runtimeSourceHash: fixture.targetPackageHash, previewHash: current.result?.previewHash })
    expect((await view(migrated.result?.sessionId as number)).result).toMatchObject({ releaseId: targetReleaseId,
      data: { hud: { location: { title: '断脊渠口' } } } })
    expect((await view()).result).toMatchObject({ releaseId: fixture.originalReleaseId, data: { hud: { location: { title: '断脊渠口' } } } })
    await simulateMcpReplyLoss(page, pending.operationId!)
    expect((await waitForOperation(client, pending.operationId!, 'committed')).result).toEqual(migrated.result)
  } finally { await client.close() }
})

test('MCP uses the original open world Creator source, conversation and author draft', async ({ page }) => {
  test.setTimeout(140_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const path = '/storyforge/tests/helpers/current-product-world.ts'
    const { seedCurrentProductWorld } = await import(path) as typeof import('../helpers/current-product-world')
    const makeWorld = async (title: string) => {
      const world = await seedCurrentProductWorld(title)
      return { projectId: world.scope.projectId, worldReleaseId: world.release.id!, releaseHash: world.release.contentHash }
    }
    return { own: await makeWorld('作者封存雾港'), other: await makeWorld('另一作者世界') }
  })
  const { projectId, worldReleaseId, releaseHash } = fixture.own
  const source = { worldReleaseId, releaseHash }
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const sources = await invoke(client, 'open_world_creator_source_list')
    expect(sources.result?.sources).toEqual(expect.arrayContaining([expect.objectContaining({ purposeAllowed: true,
      worldReference: expect.objectContaining({ localReleaseRecordId: worldReleaseId, releaseHash }) })]))
    expect((await invoke(client, 'open_world_creator_source_inspect', { worldReleaseId: fixture.other.worldReleaseId, releaseHash: fixture.other.releaseHash })).state).toBe('not_available')
    expect((await invoke(client, 'open_world_creator_source_inspect', { ...source, releaseHash: 'f'.repeat(64) })).state).toBe('conflict')
    const exact = await invoke(client, 'open_world_creator_source_inspect', source)
    expect(exact.result?.readiness).toMatch(/^ready/)
    expect((await invoke(client, 'open_world_creator_get')).result?.session).toBeNull()
    const start = (requestKey: string) => invoke(client, 'open_world_creator_open', { ...source, requestKey })
    const counts = () => page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const [intents, conversations, builds] = await Promise.all([db.productProductions.where('projectId').equals(projectId).toArray(),
        db.agentConversations.where('projectId').equals(projectId).filter(row => row.purpose.startsWith('text-open-world.creator-brief.v1:')).count(),
        db.productBuilds.where('projectId').equals(projectId).count()])
      return { intents: intents.map(row => ({ id: row.id, status: row.status, currentBriefRevision: row.currentBriefRevision })), conversations, builds }
    }, projectId)
    const interrupted = await start('open-world-creator-event-interruption')
    expect(interrupted.state).toBe('awaiting_author')
    expect(await counts()).toEqual({ intents: [], conversations: 0, builds: 0 })
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const table = db.agentEvents
      const rejectStart = (_key: unknown, event: import('../../src/lib/types').AgentEvent) => {
        if (JSON.parse(event.payload).schema !== 'storyforge.text-open-world-creator-brief-session-start') return
        table.hook('creating').unsubscribe(rejectStart)
        throw new Error('MCP fixture interruption before writing creator start')
      }
      table.hook('creating').subscribe(rejectStart)
    })
    await approve()
    await waitForOperation(client, interrupted.operationId!, 'needs_verification')
    const incomplete = await counts()
    expect(incomplete).toMatchObject({ intents: [{ status: 'consulting', currentBriefRevision: null }], conversations: 0, builds: 0 })
    const starting = await start('open-world-creator-native-start')
    expect(starting.state, JSON.stringify(starting)).toBe('awaiting_author')
    await expect(dialog).toContainText('作者封存雾港')
    await approve()
    const started = await waitForOperation(client, starting.operationId!, 'committed')
    expect(started.result).toMatchObject({ kind: 'opened', productionId: incomplete.intents[0].id, sequence: 1 })
    const { conversationId, productionId } = started.result!
    const read = () => invoke(client, 'open_world_creator_get', { conversationId })
    const first = await read()
    expect(first.result).toMatchObject({ productionStatus: 'consulting', productionId, sequence: 1, confirmedBriefRevision: null, draftHash: started.result?.draftHash })
    expect((await invoke(client, 'open_world_creator_protagonists', { conversationId })).result?.options).toEqual(expect.any(Array))
    const readDraft = async (current: ToolResponse, requestKey: string) => {
      const pending = await invoke(client, 'open_world_creator_draft_read', { conversationId, sequence: current.result?.sequence,
        draftHash: current.result?.draftHash, requestKey })
      expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
      await approve()
      const actual = await waitForOperation(client, pending.operationId!, 'completed')
      const attachment = actual.result?.attachment as McpTestAttachment
      return JSON.parse((await readMcpAttachment(client, attachment)).toString('utf8')) as Record<string, unknown>
    }
    const original = await readDraft(first, 'open-world-creator-original-draft')
    expect(original.schema).toBe('storyforge.text-open-world-creator-brief-draft')
    const save = (draft: object, requestKey: string) => invoke(client, 'open_world_creator_draft_save', { conversationId,
      sequence: first.result?.sequence, draftHash: first.result?.draftHash, draft, requestKey })
    expect((await save({ ...original, injectedField: true }, 'open-world-creator-invalid-draft')).state).toBe('invalid_input')
    const updated = { ...original, gameTitle: '雾港守灯人', coreGoal: '寻找失踪船队并修复雾港灯塔。', unresolvedQuestions: [] }
    const saving = await save(updated, 'open-world-creator-signed-draft')
    expect(saving.state, JSON.stringify(saving)).toBe('awaiting_author')
    await expect(dialog).toContainText('寻找失踪船队并修复雾港灯塔')
    await approve()
    const saved = await waitForOperation(client, saving.operationId!, 'committed')
    const after = await read()
    expect(after.result).toMatchObject({ title: '雾港守灯人', sequence: saved.result?.sequence,
      draftHash: saved.result?.draftHash, confirmedBriefRevision: null })
    expect(await readDraft(after, 'open-world-creator-read-saved-draft')).toEqual(updated)
    expect((await save(updated, 'open-world-creator-outdated-draft')).state).toBe('conflict')
    await simulateMcpReplyLoss(page, starting.operationId!)
    expect((await waitForOperation(client, starting.operationId!, 'committed')).result).toEqual(started.result)
    await simulateMcpReplyLoss(page, saving.operationId!)
    expect((await waitForOperation(client, saving.operationId!, 'committed')).result).toEqual(saved.result)
    expect(await counts()).toMatchObject({ intents: [{ id: productionId, currentBriefRevision: null }], conversations: 1, builds: 0 })

    const confirmBrief = (value: ToolResponse, requestKey: string) => invoke(client, 'open_world_creator_brief_confirm', {
      conversationId, sequence: value.result?.sequence, draftHash: value.result?.draftHash, requestKey,
    })
    const reviewBrief = async () => {
      const button = dialog.getByRole('button', { name: '确认执行', exact: true })
      await expect(button).toBeDisabled()
      const reviews = dialog.getByRole('group', { name: '确认简报' }).getByRole('checkbox')
      await expect(reviews).toHaveCount(4)
      for (let index = 0; index < 3; index += 1) await reviews.nth(index).check()
      await expect(button).toBeDisabled()
      await reviews.nth(3).check()
      await expect(button).toBeEnabled()
      await approve()
    }
    expect((await confirmBrief(first, 'old-creator-draft-not-confirmable')).state).toBe('conflict')
    const interruptedBrief = await confirmBrief(after, 'creator-brief-event-interruption')
    expect(interruptedBrief.state, JSON.stringify(interruptedBrief)).toBe('awaiting_author')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const table = db.agentEvents
      const rejectConfirmation = (_key: unknown, event: import('../../src/lib/types').AgentEvent) => {
        if (JSON.parse(event.payload).schema !== 'storyforge.text-open-world-creator-brief-confirmation-event') return
        table.hook('creating').unsubscribe(rejectConfirmation)
        throw new Error('MCP fixture interruption while finalizing native Brief')
      }
      table.hook('creating').subscribe(rejectConfirmation)
    })
    await reviewBrief()
    await waitForOperation(client, interruptedBrief.operationId!, 'needs_verification')
    expect(await counts()).toMatchObject({ intents: [{ id: productionId, currentBriefRevision: null }], builds: 0 })
    const confirming = await confirmBrief(after, 'creator-brief-author-confirmed')
    expect(confirming.state, JSON.stringify(confirming)).toBe('awaiting_author')
    await reviewBrief()
    const confirmed = await waitForOperation(client, confirming.operationId!, 'committed')
    expect(confirmed.result).toMatchObject({ kind: 'brief-confirmed', briefRevision: 1, candidateRunId: expect.any(Number), sourceBindingHash: started.result?.sourceBindingHash })
    expect((await read()).result).toMatchObject({ productionStatus: 'brief-ready', confirmedBriefHash: confirmed.result?.briefHash, confirmedBriefRevision: 1 })
    const disclosure = await invoke(client, 'open_world_creator_brief_read', {
      conversationId, revision: 1, briefHash: confirmed.result?.briefHash, requestKey: 'creator-native-brief-disclosure',
    })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const actualBrief = await waitForOperation(client, disclosure.operationId!, 'completed')
    const originalBrief = JSON.parse((await readMcpAttachment(client, actualBrief.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(originalBrief).toMatchObject({ briefHash: confirmed.result?.briefHash, draft: updated,
      candidateEvidence: { origin: 'author' }, confirmation: { sourceIdentityReviewed: true, productBoundaryReviewed: true,
        unresolvedItemsClosed: true, directPublishWorkflowReviewed: true } })
    await simulateMcpReplyLoss(page, confirming.operationId!)
    expect((await waitForOperation(client, confirming.operationId!, 'committed')).result).toEqual(confirmed.result)
    expect(await counts()).toMatchObject({ intents: [{ id: productionId, currentBriefRevision: 1 }], conversations: 1, builds: 0 })

    const preflightArgs = { conversationId, briefHash: confirmed.result?.briefHash, pricing: { mode: 'local-zero' } }
    const blocked = await invoke(client, 'open_world_creator_preflight', preflightArgs)
    expect(blocked.result).toMatchObject({ ready: false, blockers: expect.any(Array) })
    let attemptedModelCalls = 0
    await page.route('http://127.0.0.1:11434/**', route => { attemptedModelCalls += 1; return route.abort() })
    await page.evaluate(async () => {
      const path = '/storyforge/src/stores/ai-config.ts'
      const { useAIConfigStore } = await import(path) as typeof import('../../src/stores/ai-config')
      useAIConfigStore.setState(state => ({ ...state, rememberApiKey: false, config: { ...state.config,
        provider: 'ollama', apiKey: '', model: 'mcp-local-cost-fixture', baseUrl: 'http://127.0.0.1:11434/v1',
      } }))
    })
    const ready = await invoke(client, 'open_world_creator_preflight', preflightArgs)
    expect(ready.result).toMatchObject({ ready: true, provider: 'ollama', model: 'mcp-local-cost-fixture', credentialMode: 'local-no-key',
      price: { inputUsdPerMillionTokens: 0, outputUsdPerMillionTokens: 0 } })
    expect(JSON.stringify(ready.result)).not.toContain('127.0.0.1')
    const confirmBudget = (hash: unknown, requestKey: string) => invoke(client, 'open_world_creator_preflight_confirm', {
      ...preflightArgs, requestKey, preflightHash: hash,
    })
    expect((await confirmBudget(blocked.result?.preflightHash, 'creator-stale-model-budget')).state).toBe('conflict')
    const budget = await confirmBudget(ready.result?.preflightHash, 'creator-reviewed-native-budget')
    expect(budget.state, JSON.stringify(budget)).toBe('awaiting_author')
    const planArgs = { conversationId, preflightOperationId: budget.operationId, rightsBasis: 'author-owned', rightsNote: '作者拥有雾港封存世界派生权。' }
    const planPreview = () => invoke(client, 'open_world_creator_plan_preview', planArgs)
    expect((await planPreview()).state).toBe('conflict')
    const budgetChecks = dialog.getByRole('group', { name: '核对模型与预算' }).getByRole('checkbox')
    await expect(budgetChecks).toHaveCount(4)
    await expect(dialog.getByRole('button', { name: '确认执行', exact: true })).toBeDisabled()
    for (const check of await budgetChecks.all()) await check.check()
    await approve()
    await waitForOperation(client, budget.operationId!, 'completed')
    expect(await counts()).toMatchObject({ builds: 0 })
    const plan = await planPreview()
    expect(plan.result).toMatchObject({ buildNumber: 1, sourceReleaseHash: releaseHash, rightsBasis: 'author-owned',
      tasks: expect.arrayContaining([expect.objectContaining({ key: 'p0.source-lock', executionMode: 'deterministic' }),
        expect.objectContaining({ key: 'p1.source-curation', executionMode: 'model' })]) })
    const startInput = { ...planArgs, planHash: plan.result?.planHash, startHash: plan.result?.startHash, authorizedAt: plan.result?.authorizedAt }
    expect((await invoke(client, 'open_world_creator_start', { ...startInput, rightsNote: '企图改写选定许可', requestKey: 'creator-forged-rights' })).state).toBe('conflict')
    const startingBuild = await invoke(client, 'open_world_creator_start', { ...startInput, requestKey: 'creator-confirm-native-build' })
    expect(startingBuild.state, JSON.stringify(startingBuild)).toBe('awaiting_author')
    await expect(dialog).toContainText('作者拥有雾港封存世界派生权。')
    expect(await counts()).toMatchObject({ builds: 0 })
    await approve()
    const built = await waitForOperation(client, startingBuild.operationId!, 'committed', 45_000)
    expect(built.result).toMatchObject({ productionId, buildNumber: 1, briefHash: confirmed.result?.briefHash,
      planHash: plan.result?.planHash, startHash: plan.result?.startHash, sourcePlanHash: plan.result?.sourcePlanHash })
    const originalStart = await page.evaluate(async ({ productionId, buildId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const [brief, build, artifacts] = await Promise.all([
        db.productProductionBriefs.where('[productionId+revision]').equals([productionId, 1]).first(),
        db.productBuilds.get(buildId), db.productBuildArtifacts.where('buildId').equals(buildId).count(),
      ])
      return { status: brief?.status, sourcePlanHash: brief?.sourcePlanHash, actualPlanHash: build?.planHash, artifacts }
    }, { productionId: productionId as number, buildId: built.result?.buildId as number })
    expect(originalStart).toMatchObject({ status: 'authorized', sourcePlanHash: built.result?.sourcePlanHash, actualPlanHash: built.result?.planHash, artifacts: 0 })
    expect(attemptedModelCalls).toBe(0)
    await simulateMcpReplyLoss(page, startingBuild.operationId!)
    expect((await waitForOperation(client, startingBuild.operationId!, 'committed')).result).toEqual(built.result)

    const buildId = built.result?.buildId
    const evidenceArgs = { productionId, buildId, kind: 'source-plan', evidenceHash: built.result?.sourcePlanHash }
    const sourceEvidence = await invoke(client, 'open_world_creator_build_evidence', { ...evidenceArgs, requestKey: 'creator-native-frozen-source-plan' })
    expect(sourceEvidence.state, JSON.stringify(sourceEvidence)).toBe('awaiting_author')
    await approve()
    const disclosedPlan = await waitForOperation(client, sourceEvidence.operationId!, 'completed')
    const rawPlan = JSON.parse((await readMcpAttachment(client, disclosedPlan.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(rawPlan).toMatchObject({ planHash: built.result?.sourcePlanHash, sourceVersionHash: releaseHash, selection: { kind: 'world-release' } })

    const status = await invoke(client, 'product_production_get', { productionId })
    const runArgs = { productionId, buildId, briefHash: built.result?.briefHash, planHash: built.result?.planHash,
      expectedStateRevision: status.result?.stateRevision, execution: 'next-ready' }
    expect((await invoke(client, 'open_world_creator_run', { ...runArgs, planHash: '0'.repeat(64), requestKey: 'creator-stale-run-plan' })).state).toBe('conflict')
    const run = await invoke(client, 'open_world_creator_run', { ...runArgs, requestKey: 'creator-authorized-first-scheduler-cycle' })
    expect(run.state, JSON.stringify(run)).toBe('awaiting_author')
    await approve()
    const progress = await waitForOperation(client, run.operationId!, 'completed', 45_000)
    expect(progress.result).toMatchObject({ buildId, tasks: expect.arrayContaining([
      expect.objectContaining({ taskKey: 'p0.source-lock', status: 'completed', terminalReceiptHash: expect.any(String) }),
    ]) })
    expect(attemptedModelCalls).toBe(0)
    await simulateMcpReplyLoss(page, run.operationId!)
    const inspected = await waitForOperation(client, run.operationId!, 'needs_verification')
    expect(inspected.result).toMatchObject({ buildId, tasks: expect.arrayContaining([expect.objectContaining({ taskKey: 'p0.source-lock', status: 'completed' })]) })

    const browser = await invoke(client, 'open_world_creator_artifacts', { productionId, buildId, mode: 'artifacts', query: 'text-open-world.source-pin' })
    expect(browser.state, JSON.stringify(browser)).toBe('available')
    type Artifact = { rowId: number; artifactKey: string; contentHash: string; health: string; ownerTaskKey: string }
    const pin = (browser.result?.artifacts as Artifact[]).find(item => item.artifactKey === 'text-open-world.source-pin')!
    expect(pin).toMatchObject({ health: 'verified', ownerTaskKey: 'p0.source-lock' })
    const pinArgs = { productionId, buildId, rowId: pin.rowId, snapshotHash: browser.result?.snapshotHash, contentHash: pin.contentHash }
    expect((await invoke(client, 'open_world_creator_artifact_read', { ...pinArgs, snapshotHash: 'f'.repeat(64),
      requestKey: 'creator-stale-artifact-browser-page' })).state).toBe('conflict')
    const pinRead = await invoke(client, 'open_world_creator_artifact_read', { ...pinArgs, requestKey: 'creator-original-source-pin' })
    expect(pinRead.state, JSON.stringify(pinRead)).toBe('awaiting_author')
    await approve()
    const exactPin = await waitForOperation(client, pinRead.operationId!, 'completed')
    const pinPayload = JSON.parse((await readMcpAttachment(client, exactPin.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(pinPayload).toMatchObject({ pinHash: pin.contentHash })
    const evidence = await invoke(client, 'open_world_creator_task_evidence', { productionId, buildId, taskKey: 'p0.source-lock' })
    expect(evidence.result).toMatchObject({ buildId, taskKey: 'p0.source-lock', evidence: expect.any(Array) })
  } finally { await client.close() }
})

test('MCP starts and advances each real built-in game edition using the author-approved native save', async ({ page }) => {
  test.setTimeout(160_000)
  await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort())
  await openHome(page)
  const client = await connect(page, '授权游玩内置作品')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = async (request: ToolResponse, state = 'committed') => {
    expect(request.state, request.message).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    return waitForOperation(client, request.operationId!, state)
  }
  type Scene = { baseSequence: number; baseStateHash: string; runtimeSourceHash: string;
    beat?: { key: string; canAdvance: boolean }; choices?: { key: string; available?: boolean }[];
    data?: { actions: { actionKey: string; targetKey: string | null; choiceKey: string | null }[] } }
  try {
    expect((await invoke(client, 'workspace_get')).state).toBe('not_available')
    const catalog = await invoke(client, 'device_examples_list')
    const examples = catalog.result?.examples as { exampleId: string; kind: string; installed: boolean }[]
    expect(examples.map(entry => entry.exampleId)).toEqual([
      'mist-harbor-avg', 'mist-harbor-adventure', 'salt-ridge', 'tidemark-echo', 'tidemark', 'aphelion',
    ])
    for (const { exampleId, kind, installed } of examples) {
      expect(installed).toBe(false)
      const start = await invoke(client, 'device_example_start', { requestKey: exampleId + '.start', exampleId, journey: { kind: 'new' } })
      expect((await invoke(client, 'device_example_saves', { exampleId })).result?.saves).toEqual([])
      const opened = await approve(start)
      const save = opened.result?.save as { sessionId: number; runtimeSourceHash: string }
      const read = async () => (await invoke(client, 'device_example_state', { exampleId, sessionId: save.sessionId })).result?.state as Scene
      const before = await read()
      expect(before.runtimeSourceHash).toBe(save.runtimeSourceHash)
      const choice = before.choices?.find(item => item.available !== false)
      const offered = before.data?.actions.find(item => item.choiceKey !== null)
      const perform = kind === 'avg' && before.beat?.canAdvance
        ? { kind, action: { type: 'reach-beat', beatKey: before.beat.key } }
        : kind === 'text-open-world' && offered?.choiceKey
          ? { kind, runtimeSourceHash: before.runtimeSourceHash,
            action: { surface: 'scene', actionKey: offered.actionKey, targetKey: offered.targetKey, choiceKey: offered.choiceKey } }
          : choice && { kind, action: { type: 'choose', choiceKey: choice.key } }
      expect(perform, exampleId).toBeTruthy()
      const action = await invoke(client, 'device_example_action', { requestKey: exampleId + '.first-step', exampleId,
        sessionId: save.sessionId, baseSequence: before.baseSequence, baseStateHash: before.baseStateHash, perform })
      expect((await read()).baseStateHash).toBe(before.baseStateHash)
      const applied = await approve(action)
      const after = await read()
      expect(after.baseSequence, exampleId).toBeGreaterThan(before.baseSequence)
      expect(after.runtimeSourceHash).toBe(save.runtimeSourceHash)
      await simulateMcpReplyLoss(page, applied.operationId!)
      expect((await waitForOperation(client, applied.operationId!, 'committed')).result).toEqual(applied.result)
      expect((await invoke(client, 'device_example_state', { exampleId: exampleId === 'tidemark' ? 'tidemark-echo' : 'tidemark',
        sessionId: save.sessionId })).state).toBe('not_available')
      const scope = { exampleId, sessionId: save.sessionId }
      if (kind === 'text-adventure') {
        const map = await invoke(client, 'device_example_state', { ...scope, view: 'map' })
        expect(map.result?.state).toMatchObject({ baseStateHash: after.baseStateHash, regions: expect.any(Array) })
      }
      if (exampleId === 'mist-harbor-avg') {
        const head = { baseSequence: after.baseSequence, baseStateHash: after.baseStateHash }
        const timeline = await invoke(client, 'device_example_history', { ...scope, ...head, requestKey: 'mist-harbor-avg.history' })
        expect(timeline.result).toBeUndefined()
        const saved = await approve(timeline, 'completed')
        const history = await readMcpAttachment(client, saved.result?.attachment as McpTestAttachment)
        expect(JSON.parse(history.toString('utf8'))).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'line' })]))
        const visible = await invoke(client, 'device_example_media_list', scope)
        const first = (visible.result?.assets as { assetKey: string; assetHash: string; mimeType: string; byteSize: number }[])
          .find(asset => asset.mimeType === 'image/webp')!
        expect(first).toBeDefined()
        const asset = { ...scope, ...head, assetKey: first.assetKey, assetHash: first.assetHash, runtimeSourceHash: save.runtimeSourceHash }
        expect((await invoke(client, 'device_example_media_read', { ...asset, requestKey: 'wrong-hash-image', assetHash: '0'.repeat(64) })).state).toBe('conflict')
        const disclosure = await invoke(client, 'device_example_media_read', { ...asset, requestKey: 'mist-harbor-avg.media' })
        expect(disclosure.result).toBeUndefined()
        const disclosed = await approve(disclosure, 'completed')
        const attachment = disclosed.result?.attachment as McpTestAttachment
        expect(attachment).toMatchObject({ sha256: first.assetHash, size: first.byteSize, mimeType: first.mimeType })
        expect((await readMcpAttachment(client, attachment, 4)).subarray(8, 12).toString('ascii')).toBe('WEBP')
      }
      if (kind !== 'text-adventure') {
        const checkpoint = await approve(await invoke(client, 'device_example_checkpoint_save', { ...scope,
          requestKey: exampleId + '.save', name: 'MCP 原生检查点', baseSequence: after.baseSequence, baseStateHash: after.baseStateHash }))
        const { checkpointId, checkpointHash } = checkpoint.result!
        const listed = await invoke(client, 'device_example_checkpoint_list', scope)
        expect(listed.result?.checkpoints).toEqual(expect.arrayContaining([expect.objectContaining({ checkpointId, checkpointHash })]))
        const fork = await approve(await invoke(client, 'device_example_fork', { ...scope,
          requestKey: exampleId + '.fork', checkpointId, checkpointHash, title: 'MCP 原生分支' }))
        expect(fork.result).toMatchObject({ parentSessionId: save.sessionId, runtimeSourceHash: save.runtimeSourceHash })
        expect(fork.result?.sessionId).not.toBe(save.sessionId)
        expect((await read()).baseStateHash).toBe(after.baseStateHash)
      }
    }
  } finally { await client.close() }
})

test('MCP appearance permission only changes the current device settings after exact author approval', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const client = await connect(page, '授权调整本机外观')
  try {
    expect((await client.listTools()).tools.map(tool => tool.name)).toEqual([
      'storyforge_device_appearance_get', 'storyforge_device_appearance_set',
      'storyforge_operation_get', 'storyforge_operation_cancel',
    ])
    expect((await invoke(client, 'workspace_get')).state).toBe('not_available')
    expect((await invoke(client, 'library_list')).state).toBe('not_available')
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const get = () => invoke(client, 'device_appearance_get')
    const current = await get()
    expect(current.result).toMatchObject({ language: 'zh-CN', theme: 'ember', workspaceOpacity: 100 })
    expect((await invoke(client, 'device_appearance_set', {
      requestKey: 'appearance-invalid-theme', expectedRevision: current.result?.revision, change: { setting: 'theme', value: 'unknown-theme' },
    })).state).toBe('invalid_input')
    const stale = await invoke(client, 'device_appearance_set', {
      requestKey: 'appearance-stale-theme', expectedRevision: current.result?.revision, change: { setting: 'theme', value: 'rain-study' },
    })
    await expect(dialog.getByText('将改为 · 雨夜书斋', { exact: true })).toBeVisible()
    expect((await get()).result?.theme).toBe('ember')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/theme.ts'
      const { applyStoryForgeTheme } = await import(path) as typeof import('../../src/lib/theme')
      applyStoryForgeTheme('storyforge')
    })
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect((await get()).result?.theme).toBe('storyforge')

    const change = async (requestKey: string, setting: string, value: unknown) => {
      const state = await get()
      const operation = await invoke(client, 'device_appearance_set', {
        requestKey, expectedRevision: state.result?.revision, change: { setting, value },
      })
      expect(operation.state).toBe('awaiting_author')
      await approve()
      return waitForOperation(client, operation.operationId!, 'committed')
    }
    const opted = await change('appearance-opacity-37', 'workspaceOpacity', 37)
    expect(opted.result).toMatchObject({ value: 37, workspaceOpacity: 37, theme: 'storyforge' })
    await expect(page.locator('html')).toHaveAttribute('data-workspace-opacity', '37')
    const reset = await change('appearance-opacity-default', 'workspaceOpacity', null)
    expect(reset.result).toMatchObject({ value: 100, workspaceOpacity: 100 })
    const theme = await change('appearance-set-rain-study', 'theme', 'rain-study')
    expect(theme.result?.theme).toBe('rain-study')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'rain-study')
    const language = await change('appearance-set-english', 'language', 'en')
    expect(language.result?.language).toBe('en')
    await expect(page.getByRole('button', { name: 'Copy MCP JSON', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Authorize device appearance changes', exact: true })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'rain-study')
  } finally {
    await client.close()
  }
})

test('MCP library grants find native works and can open a selected work only after author approval', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const original = await createFixture(page, 'independent-work', '东港作品')
  await createFixture(page, 'world-engine', '东港世界')
  const secondary = await page.evaluate(async projectId => {
    const url = '/storyforge/src/lib/workspace/works.ts'
    const { createWorldWork } = await import(url) as typeof import('../../src/lib/workspace/works')
    return createWorldWork(projectId, { title: '东港续作', kind: 'novel', novelProfile: 'long', status: 'paused', description: '埋入旧钟的信' })
  }, original.projectId)
  const client = await connect(page, '授权浏览本机作品列表')
  try {
    expect((await client.listTools()).tools.map(tool => tool.name)).toEqual([
      'storyforge_library_list', 'storyforge_library_open', 'storyforge_operation_get', 'storyforge_operation_cancel',
    ])
    const found = await invoke(client, 'library_list', { query: '东港', order: 'title' })
    const items = found.result?.items as {
      itemType: string; itemId: number; workspaceUid: string; title: string; updatedAt: number; path: string
    }[]
    expect(items.map(item => item.title).sort()).toEqual(['东港世界', '东港作品', '东港续作'].sort())
    const paused = await invoke(client, 'library_list', { query: '埋入旧钟', status: 'paused', kind: 'longform' })
    expect(paused.result).toMatchObject({ total: 1, nextOffset: null, items: [{ title: '东港续作', status: 'paused' }] })
    expect((await invoke(client, 'library_list', { query: '埋入旧钟', status: 'drafting' })).result).toMatchObject({ total: 0, items: [] })
    expect((await invoke(client, 'library_list', { query: '东港', status: 'drafting' })).result).toMatchObject({ total: 1, items: [{ title: '东港作品' }] })
    expect((await invoke(client, 'workspace_get')).state).toBe('not_available')
    const item = items.find(candidate => candidate.title === '东港续作')!
    const args = { itemType: item.itemType, itemId: item.itemId, workspaceUid: item.workspaceUid, expectedUpdatedAt: item.updatedAt }
    const conflict = await invoke(client, 'library_open', { ...args, expectedUpdatedAt: 1, requestKey: 'open-stale-library-item' })
    expect(conflict.state).toBe('conflict')
    const request = await invoke(client, 'library_open', { ...args, requestKey: 'open-native-library-item' })
    expect(request.state).toBe('awaiting_author')
    await expect(page).toHaveURL(/\/home\/settings$/)
    const approval = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await expect(approval.getByText('东港续作', { exact: true })).toBeVisible()
    await approval.getByRole('button', { name: '确认执行', exact: true }).click()
    const opened = await waitForOperation(client, request.operationId!, 'completed')
    expect(opened.result).toMatchObject({ item })
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe('/storyforge' + item.path)
    const activeWorkId = await page.evaluate(async projectId => {
      const url = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(url) as typeof import('../../src/lib/db/schema')
      return (await db.projects.get(projectId))?.activeWorkId
    }, original.projectId)
    expect(activeWorkId).toBe(secondary.id)
    expect((await invoke(client, 'work_chapter_list')).state).toBe('not_available')
  } finally {
    await client.close()
  }
})

test('MCP writes and reads back the native snapshot in the author-bound folder', async ({ page }) => {
  test.setTimeout(100_000)
  await openHome(page)
  const project = await createFixture(page, 'independent-work', '文件夹快照属主')
  const chapterId = await page.evaluate(async projectId => {
    const database = '/storyforge/src/lib/db/schema.ts'
    const workspace = '/storyforge/src/lib/workspace/ownership.ts'
    const stamp = '/storyforge/src/lib/workspace/scope.ts'
    const { db } = await import(database) as typeof import('../../src/lib/db/schema')
    const { resolveWorkspaceOwnership } = await import(workspace) as typeof import('../../src/lib/workspace/ownership')
    const { stampNewRecord } = await import(stamp) as typeof import('../../src/lib/workspace/scope')
    const { scope } = await resolveWorkspaceOwnership(projectId)
    const now = Date.now()
    const outlineNodeId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
      projectId, parentId: null, type: 'chapter' as const, title: '灯塔旧章', summary: '', order: 0, createdAt: now, updatedAt: now,
    }, { owner: 'work' }))
    return db.chapters.add(stampNewRecord(scope, 'chapters', {
      projectId, outlineNodeId, title: '灯塔旧章', content: '<p>灯行起锚。</p>', wordCount: 5,
      status: 'draft' as const, order: 0, notes: '', createdAt: now, updatedAt: now,
    }, { owner: 'work' }))
  }, project.projectId)
  await page.goto('./home/settings?project=' + project.projectId)
  await page.evaluate(() => {
    Object.defineProperty(window, 'showDirectoryPicker', { configurable: true, value: async () =>
      (await navigator.storage.getDirectory()).getDirectoryHandle('独立作者目录', { create: true }) })
  })
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  try {
    const initial = await invoke(client, 'project_folder_snapshot_get')
    expect(initial.result).toMatchObject({ bound: false, snapshot: null })
    const bind = await invoke(client, 'project_folder_bind', { requestKey: 'folder-native-bind', expectedBound: false })
    expect(bind.state).toBe('awaiting_author')
    const confirm = dialog.getByRole('button', { name: '确认执行', exact: true })
    await expect(confirm).toBeDisabled()
    await dialog.getByRole('button', { name: '选择 MCP 工作区文件夹', exact: true }).click()
    await expect(dialog.getByText('选定目录 · 独立作者目录', { exact: true })).toBeVisible()
    expect((await invoke(client, 'project_folder_snapshot_get')).result?.bound).toBe(false)
    await confirm.click()
    expect((await waitForOperation(client, bind.operationId!, 'committed')).result).toMatchObject({ bound: true, writable: true })
    const status = await invoke(client, 'project_folder_snapshot_get')
    expect(status.result).toMatchObject({ bound: true, readable: true, writable: true, snapshot: null })
    expect(JSON.stringify(status.result)).not.toContain('独立作者目录')
    const check = await invoke(client, 'project_folder_check')
    expect(check.result).toMatchObject({ planHash: expect.stringMatching(/^[a-f0-9]{64}$/), summary: { missing: expect.any(Number) } })
    const planHash = check.result?.planHash
    expect((await invoke(client, 'project_folder_sync', { requestKey: 'folder-stale-plan-sync', expectedPlanHash: '0'.repeat(64) })).state).toBe('conflict')
    const exportPlan = await invoke(client, 'project_folder_check_read', { requestKey: 'folder-native-plan-read', expectedPlanHash: planHash })
    expect(exportPlan.state).toBe('awaiting_author')
    await confirm.click()
    const report = await waitForOperation(client, exportPlan.operationId!, 'completed')
    const planBytes = await readMcpAttachment(client, report.result?.attachment as McpTestAttachment)
    expect(JSON.parse(planBytes.toString('utf8'))).toMatchObject({ plan: { planHash }, zeroModelCalls: true })
    const syncing = await invoke(client, 'project_folder_sync', { requestKey: 'folder-native-plan-sync', expectedPlanHash: planHash })
    expect(syncing.state).toBe('awaiting_author')
    await confirm.click()
    const synchronized = await waitForOperation(client, syncing.operationId!, 'committed')
    const manifestHash = await page.evaluate(async () => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('独立作者目录')
      const store = await directory.getDirectoryHandle('.storyforge')
      const manifest = await (await store.getFileHandle('manifest.json')).getFile()
      return JSON.parse(await manifest.text()).manifestHash
    })
    expect(synchronized.result).toMatchObject({ summary: { missing: 0, invalid: 0, conflict: 0 },
      receipt: { manifestHash, state: 'completed' } })
    const path = await page.evaluate(async id => {
      const module = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(module) as typeof import('../../src/lib/db/schema')
      return (await db.workspaceDocuments.where('projectId').equals(id).filter(binding => binding.tableName === 'chapters').first())!.relativePath
    }, project.projectId)
    const useFile = (relativePath: string, replacement?: { before: string; after: string }) =>
      page.evaluate(async ({ relativePath, replacement }) => {
        let directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('独立作者目录')
        const parts = relativePath.split('/')
        const fileName = parts.pop()!
        for (const segment of parts) directory = await directory.getDirectoryHandle(segment)
        const file = await directory.getFileHandle(fileName)
        const original = await (await file.getFile()).text()
        if (replacement) {
          if (!original.includes(replacement.before)) throw new Error('Missing native source line.')
          const stream = await file.createWritable()
          await stream.write(original.replace(replacement.before, replacement.after))
          await stream.close()
        }
        return original
      }, { relativePath, replacement })
    await useFile(path, { before: '灯行起锚。', after: '侧港修订手稿。' })
    const documentChange = await invoke(client, 'project_folder_check')
    expect(documentChange.result).toMatchObject({ summary: { fileChanged: 1 } })
    const filePlanHash = documentChange.result?.planHash
    const disclose = await invoke(client, 'project_folder_file_candidates', { requestKey: 'folder-native-candidates', expectedPlanHash: filePlanHash })
    await confirm.click()
    const candidateReport = await waitForOperation(client, disclose.operationId!, 'completed')
    const candidateBytes = await readMcpAttachment(client, candidateReport.result?.attachment as McpTestAttachment)
    expect(JSON.parse(candidateBytes.toString()).candidateSet.candidates).toEqual([
      expect.objectContaining({ relativePath: path, patch: expect.objectContaining({ content: expect.stringContaining('侧港修订手稿。') }) }),
    ])
    const adopt = await invoke(client, 'project_folder_file_adopt', { requestKey: 'folder-adopt-native-file', expectedPlanHash: filePlanHash,
      strategy: 'file-changes' })
    await confirm.click()
    const adopted = await waitForOperation(client, adopt.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ summary: { fileChanged: 0 }, receipt: { databaseAdoptionReceiptHashes: expect.any(Array) } })
    expect(await page.evaluate(async chapterId => {
      const module = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(module) as typeof import('../../src/lib/db/schema')
      return (await db.chapters.get(chapterId))?.content
    }, chapterId)).toContain('侧港修订手稿。')
    await useFile(path, { before: '侧港修订手稿。', after: '归档旧文件正文。' })
    await page.evaluate(async chapterId => {
      const module = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(module) as typeof import('../../src/lib/db/schema')
      await db.chapters.update(chapterId, { title: '最终由作者保留的项目标题', updatedAt: Date.now() })
    }, chapterId)
    const conflict = await invoke(client, 'project_folder_check')
    expect(conflict.result).toMatchObject({ summary: { conflict: 1 } })
    const resolve = await invoke(client, 'project_folder_resolve_project', { requestKey: 'folder-native-project-wins',
      expectedPlanHash: conflict.result?.planHash })
    await confirm.click()
    const resolved = await waitForOperation(client, resolve.operationId!, 'committed')
    const resolvedPlan = (resolved.result?.receipt as { planId: string }).planId
    expect(await useFile(path)).toContain('最终由作者保留的项目标题')
    expect(await useFile(`.storyforge/history/${resolvedPlan}/${path}`)).toContain('归档旧文件正文。')
    const start = await invoke(client, 'project_folder_snapshot_save', { requestKey: 'folder-native-first-save', expectedSha256: null })
    expect(start.state).toBe('awaiting_author')
    await expect(dialog.getByText('文件夹快照属主 · 独立作者目录', { exact: true })).toBeVisible()
    expect((await invoke(client, 'project_folder_snapshot_get')).result?.snapshot).toBeNull()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const result = await waitForOperation(client, start.operationId!, 'committed')
    const observed = result.result?.snapshot as { filename: string; sha256: string; size: number }
    const payload = await page.evaluate(async name => {
      const directory = await (await navigator.storage.getDirectory()).getDirectoryHandle('独立作者目录')
      return (await (await directory.getFileHandle(name)).getFile()).text()
    }, observed.filename)
    expect(observed.sha256).toBe(createHash('sha256').update(payload).digest('hex'))
    expect(observed.size).toBe(Buffer.byteLength(payload, 'utf8'))
    expect(JSON.parse(payload).project.workspaceUid).toBe(result.result?.workspaceUid)
    expect((await invoke(client, 'project_folder_snapshot_get')).result?.snapshot).toEqual(observed)
    expect((await invoke(client, 'project_folder_snapshot_save', { requestKey: 'wrong-native-folder-revision', expectedSha256: null })).state).toBe('conflict')
    const outdated = await invoke(client, 'project_folder_snapshot_save', { requestKey: 'folder-native-stale-confirmation', expectedSha256: observed.sha256 })
    expect(outdated.state).toBe('awaiting_author')
    await page.evaluate(async projectId => {
      const module = '/storyforge/src/lib/storage/project-storage-workspace.ts'
      const { bindCreatedProjectStorageWorkspace } = await import(module) as typeof import('../../src/lib/storage/project-storage-workspace')
      await bindCreatedProjectStorageWorkspace(projectId,
        await (await navigator.storage.getDirectory()).getDirectoryHandle('另一独立目录', { create: true }))
    }, project.projectId)
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    await waitForOperation(client, outdated.operationId!, 'conflict')
    expect((await invoke(client, 'project_folder_snapshot_get')).result?.snapshot).toBeNull()
    const clear = await invoke(client, 'project_folder_clear', { requestKey: 'folder-native-unbind' })
    await expect(dialog.getByText('当前目录 · 另一独立目录', { exact: true })).toBeVisible()
    await confirm.click()
    expect((await waitForOperation(client, clear.operationId!, 'committed')).result?.bound).toBe(false)
    expect((await invoke(client, 'project_folder_snapshot_get')).result?.bound).toBe(false)
  } finally { await client.close() }
})

test('MCP restores the original workspace from a selected native recovery folder', async ({ page }) => {
  test.setTimeout(95_000)
  await openHome(page)
  const fixture = await createFixture(page, 'independent-work', '来自原生目录的作品')
  const original = await page.evaluate(async projectId => {
    const workspaceModule = '/storyforge/src/lib/memory/workspace-projection.ts'
    const lifecycleModule = '/storyforge/src/lib/workspace/lifecycle.ts'
    const { buildWorkspaceSelfCheckReportV1, synchronizeProjectChangesToFolderV1 } =
      await import(workspaceModule) as typeof import('../../src/lib/memory/workspace-projection')
    const { deleteWorkspace } = await import(lifecycleModule) as typeof import('../../src/lib/workspace/lifecycle')
    const root = await (await navigator.storage.getDirectory()).getDirectoryHandle('孤立恢复目录', { create: true })
    Object.defineProperty(window, 'showDirectoryPicker', { configurable: true, value: async () => root })
    const check = await buildWorkspaceSelfCheckReportV1(projectId, root)
    const receipt = await synchronizeProjectChangesToFolderV1({ projectId, root, expectedPlanHash: check.plan.planHash })
    await deleteWorkspace(projectId)
    return { workspaceUid: check.plan.workspaceUid, documentCount: Object.keys(receipt.writtenDocumentHashes).length }
  }, fixture.projectId)
  let client = await connect(page, '授权导入新工作区')
  try {
    const start = await invoke(client, 'project_import_folder', { requestKey: 'native-folder-restore-first' })
    expect(start.state).toBe('awaiting_author')
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const confirm = dialog.getByRole('button', { name: '确认执行', exact: true })
    await expect(confirm).toBeDisabled()
    await dialog.getByRole('button', { name: '选择 MCP 工作区文件夹', exact: true }).click()
    await expect(dialog.getByText(/来自原生目录的作品/)).toBeVisible()
    const preview = await invoke(client, 'operation_get', { operationId: start.operationId })
    expect(preview.result).toMatchObject({ workspaceUid: original.workspaceUid, alreadyExists: false,
      sourceSha256: expect.stringMatching(/^[a-f0-9]{64}$/), recordCount: original.documentCount })
    await confirm.click()
    const restored = await waitForOperation(client, start.operationId!, 'committed')
    const workspace = restored.result?.workspace as { projectId: number; workspaceUid: string; work: { title: string } }
    expect(workspace).toMatchObject({ workspaceUid: original.workspaceUid, work: { title: '来自原生目录的作品' } })
    expect(workspace.projectId).not.toBe(fixture.projectId)
    expect(restored.result).toMatchObject({ cleanDocuments: original.documentCount, sourceSha256: preview.result?.sourceSha256 })
    await simulateMcpReplyLoss(page, restored.operationId!)
    expect((await waitForOperation(client, restored.operationId!, 'committed')).result).toEqual(restored.result)
    await client.close()
    await page.getByRole('button', { name: '撤销连接', exact: true }).click()
    await page.goto('./home/settings?project=' + workspace.projectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'project_folder_snapshot_get')).result?.bound).toBe(true)
    expect((await invoke(client, 'project_folder_check')).result).toMatchObject({ summary: { clean: original.documentCount, missing: 0, conflict: 0 } })
  } finally { await client.close() }
})

test('MCP saves, exports and removes a locally selected native Work cover', async ({ page }) => {
  await openHome(page)
  const fixture = await createFixture(page, 'independent-work', '授权封面')
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  try {
    const initial = await invoke(client, 'work_cover_get')
    expect(initial.result?.cover).toBeNull()
    const encoded = await page.evaluate(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 32
      canvas.height = 22
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#54c3b4'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/png').split(',')[1]
    })
    const original = Buffer.from(encoded, 'base64')
    const coverHash = createHash('sha256').update(original).digest('hex')
    const start = await invoke(client, 'work_cover_upload', { expectedUpdatedAt: initial.result?.updatedAt, requestKey: 'upload-native-cover' })
    expect(start.state).toBe('awaiting_author')
    const file = dialog.getByLabel('选择 MCP 作品封面')
    await file.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('invalid') })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(dialog.getByRole('button', { name: '保存封面', exact: true })).toBeDisabled()
    await file.setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: original })
    await expect(dialog.getByRole('img', { name: '选取的封面' })).toBeVisible()
    expect((await invoke(client, 'work_cover_get')).result?.cover).toBeNull()
    await dialog.getByRole('button', { name: '保存封面', exact: true }).click()
    const finished = await waitForOperation(client, start.operationId!, 'committed')
    expect(finished.result).toMatchObject({ coverHash, snapshotId: expect.any(Number), cover: { hash: coverHash, size: original.length } })
    await simulateMcpReplyLoss(page, finished.operationId!)
    expect((await waitForOperation(client, finished.operationId!, 'committed')).result).toMatchObject({ coverHash, snapshotId: finished.result?.snapshotId })
    const save = { expectedUpdatedAt: finished.result?.updatedAt }
    const exported = await invoke(client, 'work_cover_export', { ...save, coverHash, requestKey: 'export-native-cover' })
    expect(exported.state).toBe('awaiting_author')
    await expect(dialog.getByRole('img', { name: '当前已保存的封面' })).toBeVisible()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const attachment = (await waitForOperation(client, exported.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(await readMcpAttachment(client, attachment)).toEqual(original)
    expect((await invoke(client, 'work_cover_remove', { expectedUpdatedAt: initial.result?.updatedAt, requestKey: 'stale-remove-cover' })).state).toBe('conflict')
    const remove = await invoke(client, 'work_cover_remove', { ...save, requestKey: 'remove-native-cover' })
    await expect(dialog.getByRole('img', { name: '当前已保存的封面' })).toBeVisible()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    expect((await waitForOperation(client, remove.operationId!, 'committed')).result).toMatchObject({ cover: null, snapshotId: expect.any(Number) })
    expect((await invoke(client, 'work_cover_get')).result?.cover).toBeNull()
  } finally { await client.close() }
})

test('MCP generates, discloses and adopts a native AI cover after independent author approvals', async ({ page }) => {
  test.setTimeout(100_000)
  const endpoint = 'https://apihub.agnes-ai.com/v1/images/generations'
  const prompt = '画碧蓝潮汐与灯塔，封面上只画图案。'
  await page.addInitScript(() => {
    const config = { provider: 'agnes', baseUrl: 'https://apihub.agnes-ai.com/v1', model: 'fixture-text', temperature: 0.7, maxTokens: 0 }
    localStorage.setItem('storyforge-ai-presets', JSON.stringify([
      { id: 'cover-first', name: '本机测试图片连接一', config: { ...config, apiKey: 'synthetic-image-one' } },
      { id: 'cover-second', name: '本机测试图片连接二', config: { ...config, apiKey: 'synthetic-image-two' } },
    ]))
    if (!localStorage.getItem('storyforge-work-cover-preset-v1')) localStorage.setItem('storyforge-work-cover-preset-v1', 'cover-first')
  })
  await openHome(page)
  const fixture = await createFixture(page, 'independent-work', '海灯的长夜')
  const foreign = await createFixture(page, 'independent-work', '其他作品的封面')
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 24
    canvas.height = 36
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#23757e'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  const image = Buffer.from(encoded, 'base64')
  const blobHash = createHash('sha256').update(image).digest('hex')
  const original = JSON.stringify({ task_id: 'isolated-cover-receipt', data: [{ url: '', b64_json: encoded }] }) + '\n'
  let posts = 0
  let releaseWait = () => {}
  const waiting = new Promise<void>(resolve => { releaseWait = resolve })
  await page.route(endpoint, async route => {
    posts++
    expect(route.request().method()).toBe('POST')
    expect(route.request().headers().authorization).toBe('Bearer synthetic-image-two')
    const body = route.request().postDataJSON() as { model: string; prompt: string; return_base64: boolean }
    expect(body).toMatchObject({ model: 'agnes-image-2.1-flash', return_base64: true })
    expect(body.prompt).toContain('海灯的长夜')
    expect(body.prompt).toContain(prompt)
    expect(body.prompt).not.toContain('synthetic-image-two')
    if (posts === 2) await waiting
    await route.fulfill({ contentType: 'application/json', body: original, headers: {
      'x-request-id': 'fixture-native-cover-request', 'access-control-expose-headers': 'x-request-id',
    } }).catch(() => {})
  })

  await page.goto('./home/settings?project=' + fixture.projectId)
  let client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const card = await invoke(client, 'work_cover_image_get')
    const generateArgs = { expectedDraftRevision: null, expectedWorkUpdatedAt: card.result?.workUpdatedAt, prompt }
    const stale = await invoke(client, 'work_cover_image_generate', { ...generateArgs, requestKey: 'native-stale-image-route' })
    expect(stale.state).toBe('awaiting_author')
    await expect(dialog).toContainText('本机测试图片连接一')
    await page.evaluate(() => localStorage.setItem('storyforge-work-cover-preset-v1', 'cover-second'))
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect(posts).toBe(0)
    expect((await invoke(client, 'work_cover_image_get')).result?.draft).toBeNull()

    const args = { ...generateArgs, requestKey: 'native-paid-cover-candidate' }
    const started = await invoke(client, 'work_cover_image_generate', args)
    expect(started.state).toBe('awaiting_author')
    await expect(dialog).toContainText('本机测试图片连接二')
    await expect(dialog).toContainText(prompt)
    expect(posts).toBe(0)
    await approve()
    const generated = await waitForOperation(client, started.operationId!, 'candidate_ready')
    expect(generated.result).toMatchObject({ state: 'candidate-ready', terminalReceiptHash: expect.any(String),
      asset: { blobHash, width: 24, height: 36, rights: 'provider-terms-unverified' },
      artifacts: { providerReceiptHash: expect.any(String), retainedResponseHash: null } })
    expect(posts).toBe(1)
    expect((await invoke(client, 'work_cover_get')).result?.cover).toBeNull()
    expect(await invoke(client, 'work_cover_image_generate', args)).toEqual(generated)
    expect(posts).toBe(1)
    const runId = generated.result?.runId
    const cover = generated.result?.asset as { assetId: number; blobHash: string }
    const receiptHash = (generated.result?.artifacts as { providerReceiptHash: string }).providerReceiptHash
    const readReceipt = await invoke(client, 'work_cover_image_read', { requestKey: 'disclose-native-image-receipt',
      artifact: { kind: 'provider-receipt', runId, contentHash: receiptHash } })
    expect(readReceipt.state).toBe('awaiting_author')
    await approve()
    const observed = (await waitForOperation(client, readReceipt.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const receipt = JSON.parse((await readMcpAttachment(client, observed)).toString('utf8'))
    expect(receipt).toMatchObject({ blobHash, requestId: 'fixture-native-cover-request', rawResponseHash: createHash('sha256').update(original).digest('hex') })
    const disclose = await invoke(client, 'work_cover_image_read', { requestKey: 'disclose-native-image-candidate',
      artifact: { kind: 'candidate-image', assetId: cover.assetId, blobHash } })
    expect(disclose.state).toBe('awaiting_author')
    await expect(dialog.getByRole('img', { name: '本次确认的封面候选原图' })).toBeVisible()
    await approve()
    const read = (await waitForOperation(client, disclose.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(await readMcpAttachment(client, read)).toEqual(image)

    const current = await invoke(client, 'work_cover_image_get')
    const draft = current.result?.draft as { draftId: number; revision: number }
    const choice = { draftId: draft.draftId, expectedDraftRevision: draft.revision, expectedWorkUpdatedAt: current.result?.workUpdatedAt,
      assetId: cover.assetId, blobHash }
    expect((await invoke(client, 'work_cover_image_adopt', { ...choice, blobHash: '0'.repeat(64), requestKey: 'stale-native-ai-cover' })).state).toBe('conflict')
    const adoption = await invoke(client, 'work_cover_image_adopt', { ...choice, requestKey: 'adopt-native-ai-cover' })
    expect(adoption.state).toBe('awaiting_author')
    await expect(dialog.getByRole('img', { name: '本次确认的封面候选原图' })).toBeVisible()
    expect((await invoke(client, 'work_cover_get')).result?.cover).toBeNull()
    await approve()
    const adopted = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ assetId: cover.assetId, coverHash: blobHash, sourceRunId: runId,
      adoptionId: expect.any(Number), receiptHash: expect.any(String) })
    expect((await invoke(client, 'work_cover_get')).result?.cover).toMatchObject({ hash: blobHash, size: image.length })
    await simulateMcpReplyLoss(page, adopted.operationId!)
    expect(await waitForOperation(client, adopted.operationId!, 'committed')).toEqual(adopted)

    const next = await invoke(client, 'work_cover_image_get')
    const nextDraft = next.result?.draft as { revision: number }
    const wait = await invoke(client, 'work_cover_image_generate', { requestKey: 'native-ai-cover-wait', prompt,
      expectedDraftRevision: nextDraft.revision, expectedWorkUpdatedAt: next.result?.workUpdatedAt })
    expect(wait.state).toBe('awaiting_author')
    await approve()
    await expect.poll(() => posts).toBe(2)
    const waitingCard = await invoke(client, 'work_cover_image_get')
    const waitingRunId = (waitingCard.result?.lastRun as { runId: number }).runId
    const waitingRun = await invoke(client, 'work_cover_image_run', { runId: waitingRunId })
    expect(waitingRun.result?.state).toBe('dispatch-intent')
    const stop = await invoke(client, 'work_cover_image_stop', { requestKey: 'stop-native-ai-cover-wait', runId: waitingRunId,
      expectedRevision: waitingRun.result?.revision })
    expect(stop.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, stop.operationId!, 'completed')).result).toMatchObject({ state: 'outcome-unknown', asset: null })
    expect((await waitForOperation(client, wait.operationId!, 'needs_verification')).result?.state).toBe('outcome-unknown')
    expect(posts).toBe(2)
    expect((await invoke(client, 'work_cover_get')).result?.cover).toMatchObject({ hash: blobHash })
    releaseWait()

    await page.evaluate(async ({ waitingRunId, original }) => {
      const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
      const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
      const { saveWorkCoverDraftV1 } = await load<typeof import('../../src/lib/work-cover/drafts')>('/storyforge/src/lib/work-cover/drafts.ts')
      const { observeCoverResponseV1 } = await load<typeof import('../../src/lib/work-cover/run')>('/storyforge/src/lib/work-cover/run.ts')
      const buffer = (await db.workCoverResponseBuffers.where('runId').equals(waitingRunId).first())!
      const draft = (await db.workCoverDrafts.get(buffer.draftId))!
      const scope = { projectId: buffer.projectId, worldId: buffer.worldId, workId: buffer.workId }
      await saveWorkCoverDraftV1({ scope, prompt: '作者继续构思新版封面的夜空。', expectedRevision: draft.revision,
        expectedWorkUpdatedAt: draft.expectedWorkUpdatedAt })
      await observeCoverResponseV1({ scope, bufferId: buffer.id!, dispatchKey: buffer.dispatchKey,
        status: 200, requestId: 'fixture-late-image-arrival', payload: new TextEncoder().encode(original).buffer })
    }, { waitingRunId, original })
    const late = await invoke(client, 'work_cover_image_run', { runId: waitingRunId })
    const savedResponse = (late.result?.artifacts as { retainedResponseHash: string }).retainedResponseHash
    expect(savedResponse).toBe(createHash('sha256').update(original).digest('hex'))
    const raw = await invoke(client, 'work_cover_image_read', { requestKey: 'native-ai-cover-original-response',
      artifact: { kind: 'retained-response', runId: waitingRunId, contentHash: savedResponse } })
    expect(raw.state).toBe('awaiting_author')
    await approve()
    const rawAttachment = (await waitForOperation(client, raw.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(await readMcpAttachment(client, rawAttachment)).toEqual(Buffer.from(original))
    const recovery = await invoke(client, 'work_cover_image_recover', { requestKey: 'native-ai-cover-late-response', runId: waitingRunId,
      expectedRevision: late.result?.revision, recovery: { kind: 'materialize' } })
    expect(recovery.state).toBe('awaiting_author')
    await approve()
    const recovered = await waitForOperation(client, recovery.operationId!, 'candidate_ready')
    expect(recovered.result?.asset).toMatchObject({ sourceRunId: waitingRunId, blobHash })
    const lateCard = await invoke(client, 'work_cover_image_get')
    const lateAsset = lateCard.result?.returned as { assetId: number; blobHash: string }
    const lateDraft = lateCard.result?.draft as { draftId: number; revision: number }
    const select = await invoke(client, 'work_cover_image_select', { requestKey: 'review-returned-native-ai-cover',
      assetId: lateAsset.assetId, blobHash: lateAsset.blobHash, draftId: lateDraft.draftId, expectedDraftRevision: lateDraft.revision,
      expectedWorkUpdatedAt: lateCard.result?.workUpdatedAt })
    expect(select.state).toBe('awaiting_author')
    await expect(dialog.getByRole('img', { name: '本次确认的封面候选原图' })).toBeVisible()
    await approve()
    const selected = await waitForOperation(client, select.operationId!, 'committed')
    expect(selected.result).toMatchObject({ selected: { assetId: lateAsset.assetId }, draft: { adoptedAssetId: cover.assetId }, returned: null })
    expect(posts).toBe(2)

    await client.close()
    await page.goto('./home/settings?project=' + foreign.projectId)
    client = await connect(page, '授权读取当前工作区')
    expect((await invoke(client, 'work_cover_image_run', { runId })).state).toBe('not_available')
    expect((await invoke(client, 'work_cover_image_read', { requestKey: 'foreign-native-image-candidate',
      artifact: { kind: 'candidate-image', assetId: cover.assetId, blobHash } })).state).toBe('not_available')
  } finally { releaseWait(); await client.close() }
})

test('MCP manages verified local and catalog Workshop packages without activating them', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const { projectId } = await createFixture(page, 'independent-work', '工坊验收作品')
  const communityAddress = 'https://workshop.example.invalid/catalog.json'
  let communityReads = 0
  await page.route(communityAddress, async route => {
    communityReads++
    await route.fulfill({ json: { format: 1, name: '验收目录', entries: [] }, headers: { 'access-control-allow-origin': '*' } })
  })
  let client = await connect(page, '授权管理本机工坊插件包')
  const approval = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = (name = '确认执行') => approval.getByRole('button', { name, exact: true }).click()
  const fixturePluginId = 'mcp.workshop-fixture'
  const installed = (pluginId?: string) => invoke(client, 'workshop_installed', pluginId ? { pluginId } : {})
  try {
    expect((await invoke(client, 'workshop_status')).result).toMatchObject({ previewEnabled: false })
    expect((await installed()).state).toBe('not_available')
    const open = await invoke(client, 'workshop_open', { requestKey: 'open-workshop-preview', page: 'discover', enablePreview: true })
    expect(open.state).toBe('awaiting_author')
    expect((await invoke(client, 'workshop_status')).result?.previewEnabled).toBe(false)
    await approve()
    expect((await waitForOperation(client, open.operationId!, 'completed')).result).toMatchObject({ previewEnabled: true, path: '/workshop/discover' })
    await expect(page.getByTestId('plugin-workshop')).toBeVisible()

    const community = await invoke(client, 'workshop_community_catalog', { requestKey: 'approve-community-catalog', address: communityAddress })
    expect(community.state).toBe('awaiting_author')
    await expect(approval).toContainText(communityAddress)
    expect(communityReads).toBe(0)
    await approve()
    expect((await waitForOperation(client, community.operationId!, 'completed')).result).toMatchObject({ name: '验收目录', entries: [] })
    expect(communityReads).toBe(1)

    const catalog = await invoke(client, 'workshop_catalog')
    const official = (catalog.result?.entries as { id: string; version: string; digest: string }[])
      .find(entry => entry.id === 'storyforge.world-timeline')!
    const catalogInput = { source: { kind: 'official' }, pluginId: official.id, version: official.version, digest: official.digest }
    const stale = await invoke(client, 'workshop_install_catalog', { ...catalogInput, requestKey: 'stale-official-catalog', expectedRevision: '0'.repeat(64) })
    expect(stale.state).toBe('awaiting_author')
    await approve('安装插件包')
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect((await installed()).result?.total).toBe(0)

    const offered = await invoke(client, 'workshop_install_catalog', { ...catalogInput, requestKey: 'install-official-dependencies',
      expectedRevision: catalog.result?.revision })
    expect(offered.state).toBe('awaiting_author')
    expect((await installed()).result?.total).toBe(0)
    await approve('安装插件包')
    const fromCatalog = await waitForOperation(client, offered.operationId!, 'committed')
    expect((fromCatalog.result?.packages as { pluginId: string }[]).map(pkg => pkg.pluginId)).toEqual(['storyforge.calendar', official.id])
    await simulateMcpReplyLoss(page, offered.operationId!)
    expect(await waitForOperation(client, offered.operationId!, 'committed')).toEqual(fromCatalog)

    const zip = await JSZip.loadAsync(await readFile('public/workshop/packages/storyforge.writing-notes-1.0.0.sfplugin'))
    const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
    Object.assign(manifest, { id: fixturePluginId, name: '工坊插件验收包',
      content: [{ key: 'record', schemaId: 'note', payload: { text: '保留的插件记录' } }] })
    zip.file('manifest.json', JSON.stringify(manifest))
    zip.file('main.js', 'globalThis.__mcpWorkshopEvaluated = true; export default function(){return {activate(){}}}')
    const packageBytes = await zip.generateAsync({ type: 'nodebuffer' })
    const digest = createHash('sha256').update(packageBytes).digest('hex')
    const install = await invoke(client, 'workshop_install_file', { requestKey: 'install-author-selected-plugin' })
    const file = approval.getByLabel('选择 MCP 插件安装包')
    await file.setInputFiles({ name: 'broken.sfplugin', mimeType: 'application/zip', buffer: Buffer.from('invalid ZIP') })
    await expect(approval.getByRole('alert')).toBeVisible()
    await expect(approval.getByRole('button', { name: '安装插件包' })).toBeDisabled()
    await file.setInputFiles({ name: 'workshop-fixture.sfplugin', mimeType: 'application/zip', buffer: packageBytes })
    await expect(approval.getByText('workshop-fixture.sfplugin', { exact: true })).toBeVisible()
    expect((await invoke(client, 'operation_get', { operationId: install.operationId })).result).toMatchObject({ pluginId: fixturePluginId, sha256: digest })
    expect((await installed(fixturePluginId)).result?.total).toBe(0)
    await approve('安装插件包')
    const saved = await waitForOperation(client, install.operationId!, 'committed')
    const [pkg] = saved.result?.packages as { id: number; digest: string }[]
    expect(pkg.digest).toBe(digest)
    await simulateMcpReplyLoss(page, install.operationId!)
    expect(await waitForOperation(client, install.operationId!, 'committed')).toEqual(saved)
    expect(await page.evaluate(() => Reflect.get(globalThis, '__mcpWorkshopEvaluated'))).toBeUndefined()
    await page.getByRole('link', { name: '已安装', exact: true }).click()
    await expect(page).toHaveURL(/\/workshop\/installed(?:\?|$)/)
    await page.getByLabel('插件工作区').selectOption(String(projectId))
    const card = page.locator('.sf-workshop-card').filter({ has: page.getByRole('heading', { name: '工坊插件验收包', exact: true }) })
    await expect(card.getByRole('button', { name: '启用', exact: true })).toBeEnabled()
    await card.getByRole('button', { name: '启用', exact: true }).click()
    await page.getByRole('button', { name: '信任并启用', exact: true }).click()
    await expect(card.getByRole('button', { name: '停用', exact: true })).toBeVisible()
    const remove = (requestKey: string) => invoke(client, 'workshop_uninstall', { requestKey, packageId: pkg.id, digest: pkg.digest })
    const blocked = await remove('reject-active-plugin-removal')
    await approve('卸载插件包')
    await waitForOperation(client, blocked.operationId!, 'conflict')
    expect((await installed(fixturePluginId)).result?.total).toBe(1)
    await card.getByRole('button', { name: '停用', exact: true }).click()
    await expect(card.getByRole('button', { name: '启用', exact: true })).toBeVisible()

    const removing = await remove('remove-the-disabled-plugin')
    await approve('卸载插件包')
    const removed = await waitForOperation(client, removing.operationId!, 'committed')
    expect(removed.result?.removed).toMatchObject({ id: pkg.id, digest })
    await simulateMcpReplyLoss(page, removing.operationId!)
    expect(await waitForOperation(client, removing.operationId!, 'committed')).toEqual(removed)
    expect((await installed(fixturePluginId)).result?.total).toBe(0)
    await expect(card).toHaveCount(0)
    expect(await page.evaluate(async ({ projectId, pluginId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const rows = await db.extensionRecords.where('projectId').equals(projectId).toArray()
      return rows.find(row => row.pluginId === pluginId)?.payload
    }, { projectId, pluginId: fixturePluginId })).toEqual({ text: '保留的插件记录' })
    await client.close()
    await page.goto('./home/settings?project=' + projectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await client.listTools()).tools.some(tool => tool.name.startsWith('storyforge_workshop_'))).toBe(false)
  } finally { await client.close() }
})

test('MCP changes native Workshop safe mode by reloading and verifies it in the reauthorized tab', async ({ page }) => {
  test.setTimeout(75_000)
  await openHome(page)
  const fixture = await createFixture(page, 'independent-work', '工坊安全模式验收')
  const settings = './home/settings?project=' + fixture.projectId
  const bytes = (await readFile('public/workshop/packages/storyforge.writing-notes-1.0.0.sfplugin')).toString('base64')
  await page.evaluate(async ({ bytes, projectId }) => {
    const storePath = '/storyforge/src/lib/extensions/store.ts'
    const preferencesPath = '/storyforge/src/lib/extensions/workshop-preferences.ts'
    const { installPackage, extensionScope, enablePackage } = await import(storePath) as typeof import('../../src/lib/extensions/store')
    const { enableWorkshopPreview } = await import(preferencesPath) as typeof import('../../src/lib/extensions/workshop-preferences')
    enableWorkshopPreview()
    const pkg = await installPackage(Uint8Array.from(atob(bytes), char => char.charCodeAt(0)).buffer)
    await enablePackage(pkg, await extensionScope(projectId, 'work'))
  }, { bytes, projectId: fixture.projectId })
  const grant = '授权管理本机工坊插件包'
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const nativePlugin = page.getByRole('button', { name: '创作便笺', exact: true })
  const workshop = page.getByRole('link', { name: '插件工作台', exact: true })
  const approve = (enabled: boolean) => dialog.getByRole('button', { name: enabled ? '开启工坊安全模式' : '退出工坊安全模式', exact: true }).click()
  const reloadPath = '**/workshop/installed?project=' + fixture.projectId
  const documentStartedAt = () => page.evaluate(() => performance.timeOrigin)
  await page.goto(settings)
  let client = await connect(page, grant)
  const status = () => invoke(client, 'workshop_status')
  const request = (enabled: boolean, expectedSafeMode: boolean, requestKey: string) =>
    invoke(client, 'workshop_safe_mode', { enabled, expectedSafeMode, requestKey })
  try {
    const preReload = await documentStartedAt()
    const pending = await request(true, false, 'enable-native-workshop-safe-mode')
    expect(pending.state).toBe('awaiting_author')
    expect((await status()).result?.safeMode).toBe(false)
    await expect(dialog).toContainText('此窗口会重载')
    await Promise.all([page.waitForURL(reloadPath), approve(true)])
    expect(await documentStartedAt()).not.toBe(preReload)
    await expect(page.getByText('安全模式已开启', { exact: false })).toBeVisible()
    expect((await status()).state).toBe('application_unavailable')
    await client.close()
    await workshop.click()
    await expect(page.getByText('此作用域尚未启用工作台插件。', { exact: false })).toBeVisible()
    await expect(nativePlugin).toHaveCount(0)

    const other = await page.context().newPage()
    try {
      await openHome(other)
      const otherClient = await connect(other, grant)
      try { expect((await invoke(otherClient, 'operation_get', { operationId: pending.operationId })).state).toBe('not_available') }
      finally { await otherClient.close() }
    } finally { await other.close() }

    await page.goto(settings + '&safe-plugins=1')
    client = await connect(page, grant)
    const recovered = await waitForOperation(client, pending.operationId!, 'completed')
    expect(recovered.result).toMatchObject({ safeMode: true, previousSafeMode: false, reloaded: true })
    expect((await request(false, false, 'reject-stale-workshop-mode')).state).toBe('conflict')
    const exit = await request(false, true, 'exit-native-workshop-safe-mode')
    const beforeExit = await documentStartedAt()
    await Promise.all([page.waitForURL(reloadPath), approve(false)])
    expect(new URL(page.url()).searchParams.has('safe-plugins')).toBe(false)
    expect(await documentStartedAt()).not.toBe(beforeExit)
    await client.close()
    await workshop.click()
    await expect(nativePlugin).toBeVisible()

    await page.goto(settings)
    client = await connect(page, grant)
    expect((await waitForOperation(client, exit.operationId!, 'completed')).result).toMatchObject({ safeMode: false, previousSafeMode: true, reloaded: true })
    expect((await invoke(client, 'operation_get', { operationId: pending.operationId })).result).toEqual(recovered.result)
    const currentDocument = await documentStartedAt()
    const matching = await request(false, false, 'existing-workshop-safe-mode')
    await approve(false)
    expect((await waitForOperation(client, matching.operationId!, 'completed')).result).toMatchObject({ safeMode: false, changed: false, reloaded: false })
    expect(await documentStartedAt()).toBe(currentDocument)
  } finally { await client.close() }
})

test('MCP changes Workshop plugin profiles in their actual Work or World and restores native generations', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '带插件的作品')
  const world = await createFixture(page, 'world-engine', '带插件的世界')
  const pluginId = 'mcp.scoped-notes'
  const original = await readFile('public/workshop/packages/storyforge.writing-notes-1.0.0.sfplugin')
  const workPackages = []
  for (const version of [1, 2, 3]) {
    const zip = await JSZip.loadAsync(original)
    const manifest = JSON.parse(await zip.file('manifest.json')!.async('string'))
    manifest.id = pluginId
    manifest.name = '分范围创作便笺'
    manifest.version = version + '.0.0'
    manifest.content = version === 1 ? [{ schemaId: 'note', key: 'draft', payload: { text: '第一代作者记录' } }] : []
    if (version > 1) {
      manifest.permissions = ['data', 'flows']
      manifest.schemas.note.version = version
      manifest.schemas.note.schema.properties.reviewed = { type: 'boolean' }
      manifest.schemas.note.schema.required.push('reviewed')
    }
    zip.file('manifest.json', JSON.stringify(manifest))
    zip.file('main.js', version === 1 ? 'export default function(){return {activate(){}}}'
      : 'globalThis.__mcpScopedMigrationEvaluated = true; export default function(){return {activate(){},migrate(record){'
        + (version === 2 ? 'return {text:record.payload.text,reviewed:true}' : 'return {discarded:true}') + '}}}')
    workPackages.push((await zip.generateAsync({ type: 'nodebuffer' })).toString('base64'))
  }
  const worldPackages = await Promise.all(['storyforge.calendar', 'storyforge.world-timeline']
    .map(async id => (await readFile('public/workshop/packages/' + id + '-1.0.0.sfplugin')).toString('base64')))
  const [first, second, invalid, calendar, timeline] = await page.evaluate(async packages => {
    localStorage.setItem('storyforge.plugins.preview', '1')
    const path = '/storyforge/src/lib/extensions/store.ts'
    const { installPackage } = await import(path) as typeof import('../../src/lib/extensions/store')
    const installed = []
    for (const value of packages) {
      const bytes = Uint8Array.from(atob(value), char => char.charCodeAt(0))
      const pkg = await installPackage(bytes.buffer)
      installed.push({ packageId: pkg.id, digest: pkg.digest })
    }
    return installed
  }, [...workPackages, ...worldPackages])
  const settings = (id: number) => './home/settings?project=' + id
  await page.goto(settings(work.projectId))
  let client = await connect(page, '授权操作当前工作区')
  type Profile = { id: number; pluginId: string; version: string; generation: number; enabled: boolean; contributions: unknown }
  const scope = async (owner: 'work' | 'world' = 'work') => (await invoke(client, 'extension_scope', { owner })).result as {
    revision: string; profiles: Profile[]; safeMode: boolean
  }
  const review = async (kind: string, requestKey: string, fields: object, owner: 'work' | 'world' = 'work') =>
    invoke(client, 'extension_change', { requestKey, owner, expectedRevision: (await scope(owner)).revision, change: { kind, ...fields } })
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = (label: string) => dialog.getByRole('button', { name: label, exact: true }).click()
  try {
    expect((await invoke(client, 'extension_scope', { owner: 'world' })).state).toBe('not_available')
    expect((await review('enable', 'reject-world-package-in-work', timeline)).state).toBe('not_available')
    await page.evaluate(() => sessionStorage.setItem('storyforge.plugins.safe', '1'))
    expect((await scope()).safeMode).toBe(true)
    expect((await review('enable', 'reject-enable-in-safe-mode', first)).state).toBe('conflict')
    await page.evaluate(() => sessionStorage.removeItem('storyforge.plugins.safe'))

    const requested = await review('enable', 'enable-scoped-notes', first)
    expect(requested.state).toBe('awaiting_author')
    await expect(dialog).toContainText('分范围创作便笺')
    expect((await scope()).profiles).toEqual([])
    await approve('信任并启用')
    await waitForOperation(client, requested.operationId!, 'committed')
    const [profile] = (await scope()).profiles
    expect(profile).toMatchObject({ version: '1.0.0', enabled: true, generation: 1,
      contributions: { permissions: expect.arrayContaining(['data']) } })
    expect((await review('upgrade', 'reject-upgrade-while-enabled', { profileId: profile.id, ...second })).state).toBe('conflict')
    const disable = await review('disable', 'stop-before-migration', { profileId: profile.id })
    await approve('停用插件')
    await waitForOperation(client, disable.operationId!, 'committed')
    expect((await scope()).profiles[0].contributions).toBeNull()

    const stale = await review('upgrade', 'reject-stale-migration-review', { profileId: profile.id, ...second })
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async profileId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const row = (await db.extensionRecords.where('profileId').equals(profileId).first())!
      await db.extensionRecords.update(row.id!, { payload: { text: '确认期间保存的原记录' }, revision: row.revision + 1 })
    }, profile.id)
    await approve('信任并升级')
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect(await page.evaluate(() => Reflect.get(globalThis, '__mcpScopedMigrationEvaluated'))).toBeUndefined()

    const upgrade = await review('upgrade', 'migrate-scoped-notes', { profileId: profile.id, ...second })
    await expect(dialog).toContainText('flows')
    await approve('信任并升级')
    const upgraded = await waitForOperation(client, upgrade.operationId!, 'committed')
    expect(upgraded.result?.effects).toMatchObject([{ profileId: profile.id, kind: 'migrate', generation: 2, version: '2.0.0', enabled: false }])
    await simulateMcpReplyLoss(page, upgrade.operationId!)
    expect(await waitForOperation(client, upgrade.operationId!, 'committed')).toEqual(upgraded)
    const failed = await review('upgrade', 'fail-invalid-plugin-migration', { profileId: profile.id, ...invalid })
    await approve('信任并升级')
    await waitForOperation(client, failed.operationId!, 'failed')
    expect((await scope()).profiles[0]).toMatchObject({ generation: 2, version: '2.0.0', enabled: false })

    const historical = await invoke(client, 'extension_history', { owner: 'work', profileId: profile.id })
    expect(historical.result?.restorableGenerations).toMatchObject([{ generation: 1, digest: first.digest }])
    const restore = await review('restore', 'copy-old-plugin-generation', { profileId: profile.id, generation: 1 })
    await approve('保留现状并恢复')
    const restored = await waitForOperation(client, restore.operationId!, 'committed')
    expect(restored.result?.effects).toMatchObject([{ profileId: profile.id, kind: 'restore-generation', generation: 3, version: '1.0.0', enabled: false }])
    const stored = await page.evaluate(async ({ profileId, projectId }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const exportPath = '/storyforge/src/lib/export/json-export.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const { exportProjectJSON } = await import(exportPath) as typeof import('../../src/lib/export/json-export')
      const records = (await db.extensionRecords.where('profileId').equals(profileId).toArray()).map(row => row.payload)
      return { records, export: JSON.stringify(await exportProjectJSON(projectId)) }
    }, { profileId: profile.id, projectId: work.projectId })
    expect(stored.records).toEqual([{ text: '确认期间保存的原记录' }, { text: '确认期间保存的原记录', reviewed: true }, { text: '确认期间保存的原记录' }])
    expect(stored.export).not.toContain(restore.operationId!)
    expect(stored.export).not.toContain(upgrade.operationId!)

    await client.close()
    await page.goto(settings(world.projectId))
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'operation_get', { operationId: restore.operationId })).state).toBe('not_available')
    expect((await invoke(client, 'extension_history', { owner: 'work', profileId: profile.id })).state).toBe('not_available')
    const registerWorld = await review('enable', 'enable-world-timeline-dependencies', timeline, 'world')
    await expect(dialog).toContainText('storyforge.calendar')
    await expect(dialog).toContainText(calendar.digest)
    await approve('信任并启用')
    const committed = await waitForOperation(client, registerWorld.operationId!, 'committed')
    expect(committed.result?.scope).toMatchObject({ projectId: world.projectId, workId: null })
    expect(committed.result?.effects).toMatchObject([{ pluginId: 'storyforge.calendar', enabled: true }, { pluginId: 'storyforge.world-timeline', enabled: true }])
    expect((await scope()).profiles).toEqual([])
    expect((await scope('world')).profiles.map(item => item.pluginId)).toEqual(['storyforge.calendar', 'storyforge.world-timeline'])
    const open = await invoke(client, 'extension_open', { requestKey: 'open-native-world-workshop', owner: 'world', page: 'installed' })
    await approve('确认执行')
    const opened = await waitForOperation(client, open.operationId!, 'completed')
    expect(opened.result?.path).toBe('/workshop/installed?project=' + world.projectId + '&owner=world')
    await expect(page.getByTestId('plugin-workshop')).toBeVisible()
  } finally { await client.close() }
})

test('MCP discovers, updates and copies enabled native Workshop workflows', async ({ page }) => {
  test.setTimeout(60_000)
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '插件流程验收作品')
  const settings = './home/settings?project=' + work.projectId
  const bytes = (await readFile('public/workshop/packages/storyforge.plot-flow-1.0.0.sfplugin')).toString('base64')
  const { digest, profileId } = await page.evaluate(async ({ bytes, projectId }) => {
    const storePath = '/storyforge/src/lib/extensions/store.ts'
    const preferencesPath = '/storyforge/src/lib/extensions/workshop-preferences.ts'
    const { installPackage, extensionScope, enablePackage, activePackages } = await import(storePath) as typeof import('../../src/lib/extensions/store')
    const { enableWorkshopPreview } = await import(preferencesPath) as typeof import('../../src/lib/extensions/workshop-preferences')
    enableWorkshopPreview()
    const pkg = await installPackage(Uint8Array.from(atob(bytes), char => char.charCodeAt(0)).buffer)
    const scope = await extensionScope(projectId, 'work')
    await enablePackage(pkg, scope)
    const [{ profile }] = await activePackages(scope)
    return { digest: pkg.digest, profileId: profile.id! }
  }, { bytes, projectId: work.projectId })

  await page.goto(settings)
  let client = await connect(page, '授权读取当前工作区')
  const isWorkshopWorkflow = (tool: { name: string }) => tool.name.startsWith('storyforge_ext_flow_')
  try {
    expect((await client.listTools()).tools.some(isWorkshopWorkflow)).toBe(false)
  } finally { await client.close() }
  await page.getByRole('button', { name: '撤销连接', exact: true }).click()
  client = await connect(page, '授权操作当前工作区', { versionNegotiation: { mode: { pin: '2026-07-28' } } })
  let toolChanges = 0
  client.setNotificationHandler('notifications/tools/list_changed', () => { toolChanges++ })
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '创建可编辑节点流程', exact: true }).click()
  const workflows = async () => (await client.listTools()).tools.filter(isWorkshopWorkflow)
  const readNative = () => page.evaluate(async projectId => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    return { graphs: await db.nodeFlows.where('projectId').equals(projectId).toArray(), runs: await db.agentRuns.count() }
  }, work.projectId)
  try {
    const subscription = await client.listen({ toolsListChanged: true })
    expect(subscription.honoredFilter.toolsListChanged).toBe(true)
    const listed = await client.request({ method: 'tools/list', params: {} })
    const tool = listed.tools.find(isWorkshopWorkflow)!
    expect(tool.name).toMatch(/^storyforge_ext_flow_[a-f0-9]{32}$/)
    expect(tool.title).toContain('storyforge.plot-flow/conflict-to-plot')
    const alias = tool.name.slice('storyforge_'.length)
    expect((await invoke(client, 'extension_workflow_copy', { requestKey: 'unpublished-internal-command' })).state).toBe('not_available')
    expect((await invoke(client, alias, { requestKey: 'copy-native-plot-flow', projectId: 999 })).state).toBe('invalid_input')
    const pending = await invoke(client, alias, { requestKey: 'copy-native-plot-flow' })
    expect(pending.state).toBe('awaiting_author')
    await expect(dialog).toContainText('从冲突到主线')
    await expect(dialog).toContainText(digest)
    expect(await readNative()).toEqual({ graphs: [], runs: 0 })
    await approve()
    const committed = await waitForOperation(client, pending.operationId!, 'committed')
    expect(committed.result).toMatchObject({ workflowId: 'conflict-to-plot', pluginId: 'storyforge.plot-flow', packageDigest: digest, nodes: 2, edges: 1 })
    const native = await readNative()
    expect(native.runs).toBe(0)
    expect(native.graphs).toHaveLength(1)
    const [graph] = native.graphs
    expect(graph.id).toBe(committed.result?.flowId)
    expect(graph.name).toBe('从冲突到主线')
    expect(JSON.parse(graph.graphJson).nodes.map((node: { templateId: string }) => node.templateId)).toEqual(['story.conflict', 'story.main-plot'])
    await simulateMcpReplyLoss(page, pending.operationId!)
    expect((await invoke(client, 'operation_get', { operationId: pending.operationId })).result).toEqual(committed.result)
    await simulateMcpReplyLoss(page, pending.operationId!, 'conflict')
    expect((await invoke(client, 'operation_get', { operationId: pending.operationId })).result).toEqual(committed.result)

    const stale = await invoke(client, alias, { requestKey: 'stale-workshop-workflow' })
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async profileId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const storePath = '/storyforge/src/lib/extensions/store.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const { disablePackage } = await import(storePath) as typeof import('../../src/lib/extensions/store')
      await disablePackage((await db.extensionProfiles.get(profileId))!)
    }, profileId)
    await expect.poll(() => toolChanges).toBe(1)
    expect(await workflows()).toEqual([])
    expect(listed.nextCursor).toBeTruthy()
    await expect(client.listTools({ cursor: listed.nextCursor })).rejects.toThrow('Invalid StoryForge tool cursor')
    expect((await invoke(client, alias, { requestKey: 'revoked-workshop-workflow' })).state).toBe('not_available')
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect(await readNative()).toEqual(native)
    expect((await invoke(client, 'operation_get', { operationId: pending.operationId })).result).toEqual(committed.result)

    await page.evaluate(async profileId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const storePath = '/storyforge/src/lib/extensions/store.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const { enablePackage } = await import(storePath) as typeof import('../../src/lib/extensions/store')
      const profile = (await db.extensionProfiles.get(profileId))!
      const pkg = (await db.extensionPackages.where('[pluginId+version]').equals([profile.pluginId, profile.version]).first())!
      await enablePackage(pkg, profile)
    }, profileId)
    await expect.poll(() => toolChanges).toBe(2)
    const reenabled = await workflows()
    expect(reenabled).toHaveLength(1)
    expect(reenabled[0].name).not.toBe(tool.name)
    await page.goto(settings)
    expect((await invoke(client, 'extension_scope', { owner: 'work' })).state).toBe('application_unavailable')
  } finally { await client.close() }
})

test('MCP discloses exact saved Workshop JSON only after approval in the owning Work or World', async ({ page }) => {
  test.setTimeout(80_000)
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '工坊记录的作品')
  const world = await createFixture(page, 'world-engine', '工坊记录的世界')
  const packages = await Promise.all(['storyforge.writing-notes', 'storyforge.calendar', 'storyforge.world-timeline']
    .map(async name => (await readFile(`public/workshop/packages/${name}-1.0.0.sfplugin`)).toString('base64')))
  const workText = '本地创作原文\n  换行与缩进  🌒'
  const worldText = '原来的世界日期资料'
  const fixture = await page.evaluate(async ({ packages, workProject, worldProject, workText, worldText }) => {
    const storePath = '/storyforge/src/lib/extensions/store.ts'
    const preferencesPath = '/storyforge/src/lib/extensions/workshop-preferences.ts'
    const runtimePath = '/storyforge/src/lib/extensions/runtime.ts'
    const store = await import(storePath) as typeof import('../../src/lib/extensions/store')
    const { enableWorkshopPreview } = await import(preferencesPath) as typeof import('../../src/lib/extensions/workshop-preferences')
    const { setSafeStartup } = await import(runtimePath) as typeof import('../../src/lib/extensions/runtime')
    enableWorkshopPreview()
    const [notes, , timeline] = await Promise.all(packages.map(value => store.installPackage(Uint8Array.from(atob(value), char => char.charCodeAt(0)).buffer)))
    const workScope = await store.extensionScope(workProject, 'work')
    const worldScope = await store.extensionScope(worldProject, 'world')
    await store.enablePackage(notes, workScope)
    await store.enablePackage(timeline, worldScope)
    const [{ profile: workProfile }] = await store.activePackages(workScope)
    const worldProfile = (await store.activePackages(worldScope)).find(({ pkg }) => pkg.pluginId === timeline.pluginId)!.profile
    const workRow = await store.putExtensionRecord(workProfile, notes.manifest, { key: 'original-note', schemaId: 'note',
      expectedRevision: null, payload: { text: workText } })
    await Promise.all(Array.from({ length: 25 }, (_, index) => store.putExtensionRecord(workProfile, notes.manifest, {
      key: `page-note-${index}`, schemaId: 'note', expectedRevision: null, payload: { text: `记录 ${index}` },
    })))
    const worldRow = await store.putExtensionRecord(worldProfile, timeline.manifest, { key: 'world-date', schemaId: 'settings',
      expectedRevision: null, payload: { text: worldText } })
    await store.disablePackage(workProfile)
    await store.uninstallPackage(notes)
    setSafeStartup(true)
    return { workProfile: workProfile.id!, worldProfile: worldProfile.id!, workRecordId: workRow.id!, worldRecordId: worldRow.id! }
  }, { packages, workProject: work.projectId, worldProject: world.projectId, workText, worldText })

  const settings = (projectId: number) => './home/settings?project=' + projectId
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const disclose = () => dialog.getByRole('button', { name: '披露记录 JSON', exact: true }).click()
  const workRequest = { owner: 'work', profileId: fixture.workProfile, recordId: fixture.workRecordId,
    expectedRevision: 1, expectedGeneration: 1, requestKey: 'disclose-workshop-original-work' }
  await page.goto(settings(work.projectId))
  let client = await connect(page, '授权读取当前工作区')
  try {
    const result = await invoke(client, 'extension_records', { owner: 'work', profileId: fixture.workProfile })
    expect(result.state).toBe('available')
    expect(result.result?.profile).toMatchObject({ pluginId: 'storyforge.writing-notes', enabled: false, generation: 1 })
    expect(result.result?.records).toHaveLength(25)
    expect(JSON.stringify(result)).not.toContain(workText)
    const remaining = await invoke(client, 'extension_records', { owner: 'work', profileId: fixture.workProfile,
      afterRecordId: result.result?.nextAfterRecordId })
    expect(remaining.result?.records).toHaveLength(1)
    expect(remaining.result?.nextAfterRecordId).toBeNull()
    expect((await invoke(client, 'extension_record_read', workRequest)).state).toBe('not_available')
    expect((await invoke(client, 'extension_records', { owner: 'work', profileId: fixture.workProfile,
      afterRecordId: fixture.worldRecordId })).state).toBe('not_available')
  } finally { await client.close() }

  await page.getByRole('button', { name: '撤销连接', exact: true }).click()
  client = await connect(page, '授权操作当前工作区')
  let originalAttachment: McpTestAttachment
  try {
    const pending = await invoke(client, 'extension_record_read', workRequest)
    expect(pending.state).toBe('awaiting_author')
    expect(pending.result?.attachment).toBeUndefined()
    await dialog.getByText('核对保存的 JSON', { exact: true }).click()
    const exactJson = JSON.stringify({ text: workText }, null, 2)
    expect(await dialog.locator('pre').textContent()).toBe(exactJson)
    await disclose()
    const confirmed = await waitForOperation(client, pending.operationId!, 'completed')
    originalAttachment = confirmed.result?.attachment as unknown as McpTestAttachment
    expect((await readMcpAttachment(client, originalAttachment)).toString('utf8')).toBe(exactJson)
    expect((await invoke(client, 'extension_record_read', workRequest)).result).toEqual(confirmed.result)

    const open = await invoke(client, 'extension_open', { owner: 'work', page: 'workbench', requestKey: 'open-native-record-workbench' })
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    await waitForOperation(client, open.operationId!, 'completed')
    const workbench = page.getByTestId('plugin-workshop')
    await workbench.getByText('storyforge.writing-notes · 数据代 1', { exact: true }).click()
    const visibleRecord = workbench.locator('article').filter({ has: page.getByRole('heading', { name: 'original-note', exact: true }) })
    expect(await visibleRecord.locator('pre').textContent()).toBe(exactJson)
  } finally { await client.close() }

  await page.goto(settings(world.projectId))
  client = await connect(page, '授权操作当前工作区')
  try {
    expect((await invoke(client, 'extension_records', { owner: 'world', profileId: fixture.workProfile })).state).toBe('not_available')
    expect((await invoke(client, 'attachment_read', { attachmentId: originalAttachment!.id, offset: 0, length: 4096 })).state).toBe('not_available')
    const worldRequest = { owner: 'world', profileId: fixture.worldProfile, recordId: fixture.worldRecordId,
      expectedRevision: 1, expectedGeneration: 1, requestKey: 'disclose-workshop-original-world' }
    const wrongGeneration = await invoke(client, 'extension_record_read', { ...worldRequest, expectedGeneration: 2, requestKey: 'reject-obsolete-record-generation' })
    expect(wrongGeneration.state).toBe('conflict')
    const stale = await invoke(client, 'extension_record_read', worldRequest)
    expect(stale.state).toBe('awaiting_author')
    const newWorldText = '世界作者重新保存的原文\n几何：潮汐'
    await page.evaluate(async ({ profileId, text }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const storePath = '/storyforge/src/lib/extensions/store.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const { putExtensionRecord } = await import(storePath) as typeof import('../../src/lib/extensions/store')
      const profile = (await db.extensionProfiles.get(profileId))!
      const contract = (await db.extensionContracts.where('[profileId+digest]').equals([profileId, profile.digest]).first())!
      await putExtensionRecord(profile, contract.manifest, { key: 'world-date', schemaId: 'settings', expectedRevision: 1, payload: { text } })
    }, { profileId: fixture.worldProfile, text: newWorldText })
    await disclose()
    const conflict = await waitForOperation(client, stale.operationId!, 'conflict')
    expect(conflict.result?.attachment).toBeUndefined()
    const latest = await invoke(client, 'extension_records', { owner: 'world', profileId: fixture.worldProfile })
    expect(latest.result?.records).toMatchObject([{ id: fixture.worldRecordId, revision: 2 }])
    expect(JSON.stringify(latest)).not.toContain(newWorldText)
    const fresh = await invoke(client, 'extension_record_read', { ...worldRequest, expectedRevision: 2, requestKey: 'disclose-updated-world-record' })
    await disclose()
    const finished = await waitForOperation(client, fresh.operationId!, 'completed')
    expect(finished.result?.scope).toMatchObject({ projectId: world.projectId, workId: null })
    const attachment = finished.result?.attachment as unknown as McpTestAttachment
    expect((await readMcpAttachment(client, attachment)).toString('utf8')).toBe(JSON.stringify({ text: newWorldText }, null, 2))
    await invoke(client, 'attachment_release', { attachmentId: attachment.id })
    expect((await invoke(client, 'operation_get', { operationId: fresh.operationId })).state).toBe('not_available')
  } finally { await client.close() }
})

test('MCP uses the native Workshop external tool review and reads its saved result', async ({ page }) => {
  test.setTimeout(75_000)
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '工坊工具作者作品')
  const world = await createFixture(page, 'world-engine', '工坊工具作者世界')
  const service = 'http://127.0.0.1:43127'
  const credential = 'isolated-workshop-credential'
  const requests: string[] = []
  const calls: unknown[] = []
  const remoteIds: unknown[] = []
  const resultContent = [{ type: 'text', text: '隔离资料服务找到了灯塔。' }]
  let remoteStatus = 'working'
  const task = () => ({ taskId: 'lighthouse-1', status: remoteStatus, ttlMs: 600_000,
    createdAt: '2026-10-08T00:00:00Z', lastUpdatedAt: '2026-10-08T00:00:01Z' })
  await page.route(service + '/**', async route => {
    const request = route.request()
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*',
        'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, GET, OPTIONS' } })
      return
    }
    if (request.method() === 'GET') { await route.fulfill({ status: 405 }); return }
    const body = request.postDataJSON()
    requests.push(body.method)
    expect(request.headers().authorization).toBe('Bearer ' + credential)
    expect(JSON.stringify(body)).not.toContain(credential)
    let result: unknown
    if (body.method === 'server/discover') result = { supportedVersions: ['2026-07-28'],
      capabilities: { tools: {}, extensions: { 'io.modelcontextprotocol/tasks': {} } },
      _meta: { 'io.modelcontextprotocol/serverInfo': { name: request.url().endsWith('/alias') ? 'storyforge' : 'isolated-library', version: '1.0.0' } } }
    else if (body.method === 'tools/list') result = { resultType: 'complete', ttlMs: 0, cacheScope: 'private', tools: [{
      name: 'lookup', inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'], additionalProperties: false },
      execution: { taskSupport: 'optional' },
    }] }
    else if (body.method === 'tools/call') {
      calls.push(body.params.arguments)
      result = body.params.arguments.query === '长任务' ? { ...task(), resultType: 'task' }
        : { resultType: 'complete', content: resultContent }
    } else if (body.method === 'tasks/get' || body.method === 'tasks/cancel') {
      remoteIds.push(body.params.taskId)
      if (body.method === 'tasks/cancel') remoteStatus = 'cancelled'
      result = { ...task(), resultType: 'complete' }
    } else throw new Error('Unexpected method ' + body.method)
    await route.fulfill({ json: { jsonrpc: '2.0', id: body.id, result }, headers: { 'access-control-allow-origin': '*' } })
  })

  const original = await readFile('public/workshop/packages/storyforge.tool-desk-1.0.0.sfplugin')
  const workZip = await JSZip.loadAsync(original)
  const manifest = JSON.parse(await workZip.file('manifest.json')!.async('string'))
  const [connector] = manifest.connectors
  connector.url = service + '/library'
  manifest.connectors.push({ ...connector, id: 'loop', url: service + '/storyforge/__storyforge_mcp/v1' },
    { ...connector, id: 'alias', url: service + '/alias' })
  workZip.file('manifest.json', JSON.stringify(manifest))
  const workPackage = await workZip.generateAsync({ type: 'base64' })
  manifest.id = 'fixture.world-tool'
  manifest.name = '独立世界资料查询'
  manifest.owner = 'world'
  workZip.file('manifest.json', JSON.stringify(manifest))
  const worldPackage = await workZip.generateAsync({ type: 'base64' })
  const profiles = await page.evaluate(async ({ targets }) => {
    const storePath = '/storyforge/src/lib/extensions/store.ts'
    const preferencesPath = '/storyforge/src/lib/extensions/workshop-preferences.ts'
    const store = await import(storePath) as typeof import('../../src/lib/extensions/store')
    const { enableWorkshopPreview } = await import(preferencesPath) as typeof import('../../src/lib/extensions/workshop-preferences')
    enableWorkshopPreview()
    return Promise.all(targets.map(async ({ owner, projectId, bytes }) => {
      const scope = await store.extensionScope(projectId, owner)
      const pkg = await store.installPackage(Uint8Array.from(atob(bytes), char => char.charCodeAt(0)).buffer)
      await store.enablePackage(pkg, scope)
      const [{ profile }] = await store.activePackages(scope)
      return { owner, projectId, id: profile.id!, revision: profile.revision }
    }))
  }, { targets: [{ owner: 'work' as const, projectId: work.projectId, bytes: workPackage },
    { owner: 'world' as const, projectId: world.projectId, bytes: worldPackage }] })

  const settings = (projectId: number) => './home/settings?project=' + projectId
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = async (label: string, send = false) => {
    if (send) await dialog.getByLabel('工具访问令牌（服务需要时填写，仅供本次连接）').fill(credential)
    await dialog.getByRole('button', { name: label, exact: true }).click()
  }
  await page.goto(settings(work.projectId))
  let client = await connect(page, '授权操作当前工作区')
  const start = (profile: typeof profiles[number], requestKey: string, query: string, connectorId = 'local') => ({
    requestKey, owner: profile.owner, profileId: profile.id, expectedProfileRevision: profile.revision,
    connectorId, tool: 'lookup', input: { query },
  })
  const get = (owner: string, runId: unknown) => invoke(client, 'extension_tool_get', { owner, runId })
  try {
    const scope = await invoke(client, 'extension_scope', { owner: 'work' })
    expect(scope.result?.profiles).toMatchObject([{ id: profiles[0].id, contributions: { inboundConnectors: expect.arrayContaining([
      expect.objectContaining({ id: 'local', tools: ['lookup'] }),
    ]) } }])
    expect((await invoke(client, 'extension_tool_start', start(profiles[0], 'block-native-loop', '灯塔', 'loop'))).state).toBe('invalid_input')
    const unknown = { ...start(profiles[0], 'block-unknown-tool', '灯塔'), tool: 'unlisted' }
    expect((await invoke(client, 'extension_tool_start', unknown)).state).toBe('not_available')
    const forgedToken = { ...start(profiles[0], 'block-token-on-protocol', '灯塔'), token: credential }
    expect((await invoke(client, 'extension_tool_start', forgedToken)).state).toBe('invalid_input')
    expect(requests).toEqual([])

    const alias = await invoke(client, 'extension_tool_start', start(profiles[0], 'reject-ledger-alias', '灯塔', 'alias'))
    expect(alias.state).toBe('awaiting_author')
    await approve('确认执行一次外部工具', true)
    await waitForOperation(client, alias.operationId!, 'invalid_input')
    expect(requests).toEqual(['server/discover'])

    const args = start(profiles[0], 'load-native-work-lighthouse', '灯塔')
    const ask = await invoke(client, 'extension_tool_start', args)
    expect(ask.state).toBe('awaiting_author')
    await expect(dialog).toContainText(service + '/library')
    await expect(dialog.getByLabel('将发送的工具参数')).toContainText('灯塔')
    expect(calls).toEqual([])
    await approve('确认执行一次外部工具', true)
    const saved = await waitForOperation(client, ask.operationId!, 'completed')
    expect(saved.result).toMatchObject({ owner: 'work', hasResult: true, status: 'completed', historicalOnly: false })
    expect(saved.result?.receiptHash).toMatch(/^[0-9a-f]{64}$/)
    expect(calls).toEqual([{ query: '灯塔' }])
    const runId = saved.result?.runId
    expect((await invoke(client, 'extension_tool_runs', { owner: 'work' })).result?.runs).toMatchObject([{ runId, hasResult: true }])
    expect((await get('world', runId)).state).toBe('not_available')
    await simulateMcpReplyLoss(page, ask.operationId!)
    expect((await invoke(client, 'extension_tool_start', args)).result).toEqual(saved.result)

    const read = await invoke(client, 'extension_tool_read', { owner: 'work', runId, expectedSequence: saved.result?.sequence,
      requestKey: 'disclose-native-tool-result' })
    expect(read.state).toBe('awaiting_author')
    expect(read.result?.attachment).toBeUndefined()
    await approve('披露工具结果 JSON')
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    const attachment = disclosed.result?.attachment as unknown as McpTestAttachment
    const result = (await readMcpAttachment(client, attachment)).toString('utf8')
    expect(JSON.parse(result)).toMatchObject({ content: resultContent })
    expect(result).not.toContain(credential)
    const nativeTools = await invoke(client, 'extension_open', { owner: 'work', requestKey: 'open-native-tool-history', page: 'tools' })
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    await waitForOperation(client, nativeTools.operationId!, 'completed')
    await page.getByRole('button', { name: '外部工具 storyforge.tool-desk：lookup', exact: true }).click()
    await expect(page.getByLabel('工具执行结果')).toHaveText(result)
    expect(calls).toHaveLength(1)

    await client.close()
    await page.goto(settings(world.projectId))
    client = await connect(page, '授权操作当前工作区')
    expect((await get('work', runId)).state).toBe('not_available')
    const long = await invoke(client, 'extension_tool_start', start(profiles[1], 'register-world-tool-task', '长任务'))
    expect(long.state).toBe('awaiting_author')
    await approve('确认执行一次外部工具', true)
    const getStart = () => invoke(client, 'operation_get', { operationId: long.operationId })
    await expect.poll(async () => (await getStart()).result?.pendingRemoteTask).toBe(true)
    const worldRunId = (await getStart()).result?.runId
    const getWorld = () => get('world', worldRunId)
    const originalTask = await getWorld()
    const taskArgs = { owner: 'world', runId: originalTask.result?.runId, expectedSequence: originalTask.result?.sequence }
    const query = await invoke(client, 'extension_tool_task', { ...taskArgs, requestKey: 'query-known-world-task', action: 'query' })
    await approve('查询已有外部任务', true)
    const queried = await waitForOperation(client, query.operationId!, 'completed')
    expect(queried.result).toMatchObject({ pendingRemoteTask: true, remoteStatus: 'working' })
    expect((await invoke(client, 'extension_tool_task', { ...taskArgs, requestKey: 'reject-old-world-query', action: 'cancel' })).state).toBe('conflict')
    const cancel = await invoke(client, 'extension_tool_task', { ...taskArgs, expectedSequence: queried.result?.sequence,
      requestKey: 'cancel-known-world-task', action: 'cancel' })
    await approve('取消已有外部任务', true)
    await waitForOperation(client, cancel.operationId!, 'cancelled')
    expect((await getWorld()).result).toMatchObject({ status: 'cancelled', owner: 'world' })
    expect((await invoke(client, 'operation_get', { operationId: long.operationId })).state).toBe('cancelled')
    expect(remoteIds).toEqual(['lighthouse-1', 'lighthouse-1'])
    expect(calls).toEqual([{ query: '灯塔' }, { query: '长任务' }])
  } finally { await client.close() }
})

test('MCP runs native Workshop AI tasks through authorized model dispatch, drafts and adoption', async ({ page }) => {
  test.setTimeout(95_000)
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '插件 AI 作者作品')
  const world = await createFixture(page, 'world-engine', '插件 AI 作者世界')
  const aiConfig = { provider: 'custom' as const, model: 'gpt-4o', baseUrl: 'https://mcp-workshop-ai.invalid/v1', apiKey: 'isolated-fixture' }
  const configure = () => page.evaluate(async config => {
    const path = '/storyforge/src/stores/ai-config.ts'
    const { useAIConfigStore } = await import(path) as typeof import('../../src/stores/ai-config')
    useAIConfigStore.getState().setConfig(config)
  }, aiConfig)
  await installBrowserServiceCapacityFixtureV1(page, aiConfig, 64000)
  const modelJson = JSON.stringify({ title: '灯塔候选', premise: '看守人收到一封信。', turn: '她选择公布航线。' }, null, 2)
  let sent = 0
  await page.route(aiConfig.baseUrl + '/chat/completions', async route => {
    sent++
    if (JSON.stringify(route.request().postDataJSON()).includes('等待作者停止')) return
    await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content: modelJson }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 100, completion_tokens: 90, total_tokens: 190 } } })
  })

  const original = await readFile('public/workshop/packages/storyforge.idea-cards-1.0.0.sfplugin')
  const worldZip = await JSZip.loadAsync(original)
  const manifest = JSON.parse(await worldZip.file('manifest.json')!.async('string'))
  manifest.id = 'fixture.world-ideas'
  manifest.owner = 'world'
  manifest.aiTasks[0].contextSources = ['historical']
  worldZip.file('manifest.json', JSON.stringify(manifest))
  const packages = [original.toString('base64'), await worldZip.generateAsync({ type: 'base64' })]
  const [workProfile, worldProfile] = await page.evaluate(async ({ packages, work, world }) => {
    const storePath = '/storyforge/src/lib/extensions/store.ts'
    const preferencesPath = '/storyforge/src/lib/extensions/workshop-preferences.ts'
    const store = await import(storePath) as typeof import('../../src/lib/extensions/store')
    const { enableWorkshopPreview } = await import(preferencesPath) as typeof import('../../src/lib/extensions/workshop-preferences')
    enableWorkshopPreview()
    return Promise.all(([{ owner: 'work', projectId: work }, { owner: 'world', projectId: world }] as const).map(async ({ owner, projectId }, index) => {
      const scope = await store.extensionScope(projectId, owner)
      const pkg = await store.installPackage(Uint8Array.from(atob(packages[index]), char => char.charCodeAt(0)).buffer)
      await store.enablePackage(pkg, scope)
      const [{ profile }] = await store.activePackages(scope)
      return { id: profile.id!, revision: profile.revision }
    }))
  }, { packages, work: work.projectId, world: world.projectId })

  const settings = (projectId: number) => './home/settings?project=' + projectId
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = (label: string) => dialog.getByRole('button', { name: label, exact: true }).click()
  await page.goto(settings(work.projectId))
  await configure()
  let client = await connect(page, '授权操作当前工作区')
  const start = (owner: string, profile: typeof workProfile, recordKey: string, instruction: string) => invoke(client, 'extension_ai_start', {
    owner, profileId: profile.id, expectedProfileRevision: profile.revision, recordKey, instruction, taskId: 'brainstorm', requestKey: `start-workshop-${recordKey}`,
  })
  const get = (owner: string, runId: unknown) => invoke(client, 'extension_ai_get', { owner, runId })
  const change = (owner: string, runId: unknown, sequence: unknown, decision: object, requestKey: string) => invoke(client, 'extension_ai_change', {
    owner, runId, expectedSequence: sequence, requestKey, change: decision,
  })
  let workRunId: unknown
  try {
    const staleModel = await start('work', workProfile, 'old-model', '确认前更换模型')
    expect(staleModel.state).toBe('awaiting_author')
    await page.evaluate(async () => {
      const path = '/storyforge/src/stores/ai-config.ts'
      const { useAIConfigStore } = await import(path) as typeof import('../../src/stores/ai-config')
      useAIConfigStore.getState().setConfig({ model: 'gpt-4o-mini' })
    })
    await approve('确认开始生成')
    await waitForOperation(client, staleModel.operationId!, 'conflict')
    expect(sent).toBe(0)
    await configure()

    const ask = await start('work', workProfile, 'first', '请按已登记上下文构思一个人物选择')
    expect(ask.state).toBe('awaiting_author')
    expect(sent).toBe(0)
    await expect(dialog).toContainText('构思灵感卡片')
    await expect(dialog).toContainText(aiConfig.model)
    await approve('确认开始生成')
    const ready = await waitForOperation(client, ask.operationId!, 'candidate_ready')
    expect(sent).toBe(1)
    expect(ready.result).toMatchObject({ status: 'awaiting_confirmation', modelResponseRecorded: true, recordKey: 'first', candidate: { status: 'ready' } })
    workRunId = ready.result?.runId
    expect((await invoke(client, 'extension_records', { owner: 'work', profileId: workProfile.id })).result?.records).toEqual([])
    expect((await invoke(client, 'extension_ai_runs', { owner: 'work' })).result?.runs).toMatchObject([{ runId: workRunId }])
    const originalRead = await invoke(client, 'extension_ai_read', { requestKey: 'disclose-workshop-model-original', owner: 'work',
      runId: workRunId, expectedSequence: ready.result?.sequence, content: 'response' })
    expect(originalRead.state).toBe('awaiting_author')
    expect(originalRead.result?.attachment).toBeUndefined()
    await approve('披露任务原件')
    const disclosed = await waitForOperation(client, originalRead.operationId!, 'completed')
    const originalAttachment = disclosed.result?.attachment as unknown as McpTestAttachment
    expect((await readMcpAttachment(client, originalAttachment)).toString('utf8')).toBe(modelJson)

    const authorText = JSON.stringify({ title: '作者确认的灯塔', premise: '修改后的困境。', turn: '她决定公示航标。' })
    const edit = await change('work', workRunId, ready.result?.sequence, { kind: 'edit', draft: authorText }, 'edit-native-workshop-draft')
    await approve('保存候选修改')
    const revision = await waitForOperation(client, edit.operationId!, 'completed')
    expect((await change('work', workRunId, ready.result?.sequence, { kind: 'adopt' }, 'reject-old-workshop-adoption')).state).toBe('conflict')
    const adopt = await change('work', workRunId, revision.result?.sequence, { kind: 'adopt' }, 'adopt-native-workshop-draft')
    await approve('确认写入插件内容')
    const written = await waitForOperation(client, adopt.operationId!, 'committed')
    expect(written.result?.receiptHash).toMatch(/^[a-f0-9]{64}$/)
    await simulateMcpReplyLoss(page, adopt.operationId!)
    expect((await invoke(client, 'operation_get', { operationId: adopt.operationId })).result).toEqual(written.result)
    const payload = await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.extensionRecords.get(id as number))?.payload
    }, written.result?.recordId)
    expect(payload).toEqual(JSON.parse(authorText))

    const pendingStop = await start('work', workProfile, 'stop', '等待作者停止')
    await approve('确认开始生成')
    await expect.poll(() => sent).toBe(2)
    const running = await invoke(client, 'operation_get', { operationId: pendingStop.operationId })
    expect(running.result).toMatchObject({ canStop: true, modelRequested: true, modelResponseRecorded: false })
    const stopper = await change('work', running.result?.runId, running.result?.sequence, { kind: 'stop' }, 'stop-native-workshop-request')
    await approve('停止本次请求')
    const stopProof = await waitForOperation(client, stopper.operationId!, 'completed')
    await simulateMcpReplyLoss(page, stopper.operationId!)
    expect((await invoke(client, 'operation_get', { operationId: stopper.operationId })).result).toEqual(stopProof.result)
    const stopped = await waitForOperation(client, pendingStop.operationId!, 'needs_verification')
    expect(stopped.result).toMatchObject({ status: 'paused', canStop: false, modelResponseRecorded: false })
    expect((await start('work', workProfile, 'stop', '等待作者停止')).state).toBe('needs_verification')
    expect(sent).toBe(2)
    await page.evaluate(async id => {
      const path = '/storyforge/src/lib/extensions/store.ts'
      const store = await import(path) as typeof import('../../src/lib/extensions/store')
      const [{ profile, pkg }] = await store.activePackages(await store.extensionScope(id, 'work'))
      await store.disablePackage(profile)
      await store.uninstallPackage(pkg)
    }, work.projectId)
    expect((await get('work', workRunId)).result).toMatchObject({ status: 'completed', receiptHash: written.result?.receiptHash })
    expect((await start('work', workProfile, 'uninstalled', '缺少插件时只读历史')).state).toBe('not_available')
  } finally { await client.close() }

  await page.goto(settings(world.projectId))
  await configure()
  client = await connect(page, '授权操作当前工作区')
  try {
    expect((await get('world', workRunId)).state).toBe('not_available')
    const ask = await start('world', worldProfile, 'world-idea', '依据世界历史构思一个选择')
    await approve('确认开始生成')
    const ready = await waitForOperation(client, ask.operationId!, 'candidate_ready')
    expect((await get('work', ready.result?.runId)).state).toBe('not_available')
    expect((await invoke(client, 'extension_ai_runs', { owner: 'world' })).result?.runs).toMatchObject([{ runId: ready.result?.runId, owner: 'world' }])
    const discard = await change('world', ready.result?.runId, ready.result?.sequence, { kind: 'discard' }, 'discard-native-world-candidate')
    await approve('放弃此候选')
    await waitForOperation(client, discard.operationId!, 'completed')
    expect((await get('world', ready.result?.runId)).result?.status).toBe('cancelled')
    expect((await invoke(client, 'extension_records', { owner: 'world', profileId: worldProfile.id })).result?.records).toEqual([])
    const next = await start('world', worldProfile, 'world-saved', '为当前世界保留作者确认的建议')
    await approve('确认开始生成')
    const worldReady = await waitForOperation(client, next.operationId!, 'candidate_ready')
    const adoption = await change('world', worldReady.result?.runId, worldReady.result?.sequence, { kind: 'adopt' }, 'adopt-native-world-candidate')
    await approve('确认写入插件内容')
    const worldWritten = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(worldWritten.result?.scope).toMatchObject({ projectId: world.projectId, workId: null, ownerKey: expect.stringMatching(/^world:/) })
    expect((await invoke(client, 'extension_records', { owner: 'world', profileId: worldProfile.id })).result?.records)
      .toMatchObject([{ id: worldWritten.result?.recordId, key: 'world-saved', revision: 1 }])
    expect(sent).toBe(4)
  } finally { await client.close() }
})

test('MCP imports reviewed Workshop canon and rules into their native owners', async ({ page }) => {
  test.setTimeout(95_000)
  await openHome(page)
  const world = await createFixture(page, 'world-engine', '工坊发布验收世界')
  const [festivalBytes, rulesBytes] = await Promise.all(['world-festivals', 'harbor-rules'].map(async name =>
    (await readFile(`public/workshop/packages/storyforge.${name}-1.0.0.sfplugin`)).toString('base64')))
  const fixture = await page.evaluate(async ({ festivalBytes, rulesBytes, projectId }) => {
    const storePath = '/storyforge/src/lib/extensions/store.ts'
    const preferencesPath = '/storyforge/src/lib/extensions/workshop-preferences.ts'
    const worksPath = '/storyforge/src/lib/workspace/works.ts'
    const store = await import(storePath) as typeof import('../../src/lib/extensions/store')
    const { enableWorkshopPreview } = await import(preferencesPath) as typeof import('../../src/lib/extensions/workshop-preferences')
    const { createWorldWork } = await import(worksPath) as typeof import('../../src/lib/workspace/works')
    enableWorkshopPreview()
    const toBytes = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0)).buffer
    const festival = await store.installPackage(toBytes(festivalBytes))
    const rules = await store.installPackage(toBytes(rulesBytes))
    const worldScope = await store.extensionScope(projectId, 'world')
    const novelScope = await store.extensionScope(projectId, 'work')
    const ttrpg = await createWorldWork(projectId, { title: '雾港跑团作品', kind: 'ttrpg' })
    const ttrpgScope = await store.extensionScope(projectId, 'work', ttrpg.id)
    await store.enablePackage(festival, worldScope)
    await store.enablePackage(rules, novelScope)
    await store.enablePackage(rules, ttrpgScope)
    const found = await Promise.all([worldScope, novelScope, ttrpgScope].map(async scope => {
      const [{ profile }] = await store.activePackages(scope)
      return { id: profile.id!, revision: profile.revision }
    }))
    return { festival: found[0], novelRules: found[1], ttrpgRules: found[2], ttrpgId: ttrpg.id!, digest: festival.digest }
  }, { festivalBytes, rulesBytes, projectId: world.projectId })

  const settings = './home/settings?project=' + world.projectId
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = (label = '确认执行') => dialog.getByRole('button', { name: label, exact: true }).click()
  const worldSelection = { profileId: fixture.festival.id, expectedProfileRevision: fixture.festival.revision,
    selection: { kind: 'world-semantics', semanticId: 'culture', recordKeys: ['lantern-day'] } }
  const ruleSelection = (profile: typeof fixture.ttrpgRules) => ({ profileId: profile.id, expectedProfileRevision: profile.revision,
    selection: { kind: 'rule-pack', ruleId: 'harbor' } })
  await page.goto(settings)
  let client = await connect(page, '授权操作当前工作区')
  const preview = (selection: Record<string, unknown>) => invoke(client, 'extension_publication_preview', selection)
  const apply = (selection: Record<string, unknown>, expectedPreviewHash: unknown, requestKey: string) =>
    invoke(client, 'extension_publication_apply', { ...selection, expectedPreviewHash, requestKey })
  const read = (owner: 'work' | 'world', publicationOperationId: string, requestKey: string) =>
    invoke(client, 'extension_publication_read', { owner, publicationOperationId, requestKey })
  const releasedSummary = '作者批准的归灯节摘要'
  try {
    expect((await preview(ruleSelection(fixture.novelRules))).state).toBe('invalid_input')
    const before = await preview(worldSelection)
    expect(before.result).toMatchObject({ kind: 'world-semantics', recordCount: 1, sourceRecords: [{ key: 'lantern-day', revision: 1 }] })
    const pending = await apply(worldSelection, before.result?.previewHash, 'reject-stale-world-publication')
    expect(pending.state).toBe('awaiting_author')
    await expect(dialog).toContainText('归灯节')
    const originalCount = await page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.codexEntries.where('projectId').equals(projectId).and(row => row.name === '归灯节').count()
    }, world.projectId)
    expect(originalCount).toBe(0)
    await page.evaluate(async ({ id, summary }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const storePath = '/storyforge/src/lib/extensions/store.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const { putExtensionRecord } = await import(storePath) as typeof import('../../src/lib/extensions/store')
      const profile = (await db.extensionProfiles.get(id))!
      const contract = (await db.extensionContracts.where('[profileId+digest]').equals([id, profile.digest]).first())!
      const row = (await db.extensionRecords.where('profileId').equals(id).first())!
      await putExtensionRecord(profile, contract.manifest, { key: row.key, schemaId: row.schemaId,
        expectedRevision: row.revision, payload: { ...(row.payload as Record<string, unknown>), summary } })
    }, { id: fixture.festival.id, summary: releasedSummary })
    await approve('导入世界词条')
    await waitForOperation(client, pending.operationId!, 'conflict')
    const fresh = await preview(worldSelection)
    const accepted = await apply(worldSelection, fresh.result?.previewHash, 'confirmed-world-semantics')
    await expect(dialog).toContainText(releasedSummary)
    await approve('导入世界词条')
    const worldProof = await waitForOperation(client, accepted.operationId!, 'committed')
    const worldEffect = worldProof.result?.effect as { categoryId: number; entries: { id: number }[] }
    expect(worldProof.result?.scope).toMatchObject({ projectId: world.projectId, workId: null })
    await simulateMcpReplyLoss(page, accepted.operationId!)
    expect((await invoke(client, 'operation_get', { operationId: accepted.operationId })).result).toEqual(worldProof.result)
    const same = await apply(worldSelection, fresh.result?.previewHash, 'repeat-canonical-content')
    await approve('导入世界词条')
    expect((await waitForOperation(client, same.operationId!, 'completed')).result?.effect).toEqual(worldEffect)

    const sections = ['foundation']
    const nativePreview = await invoke(client, 'world_revision_preview', { sections })
    const freeze = await invoke(client, 'world_revision_freeze', { sections, revisionHash: nativePreview.result?.revisionHash,
      label: '归灯节语义', requestKey: 'freeze-published-workshop-semantics' })
    await approve()
    const frozen = await waitForOperation(client, freeze.operationId!, 'committed')
    const publish = await invoke(client, 'world_release_publish', { revisionId: frozen.result?.revisionId,
      revisionHash: frozen.result?.revisionHash, requestKey: 'publish-world-with-workshop-semantics' })
    await approve()
    const release = await waitForOperation(client, publish.operationId!, 'committed')
    const releaseArgs = { releaseId: release.result?.releaseId, releaseHash: release.result?.releaseHash }
    const resources = await invoke(client, 'world_release_search', { ...releaseArgs, query: '归灯节' })
    const resource = (resources.result?.items as { key: string; title: string }[]).find(item => item.title === '归灯节')!
    const frozenRead = await invoke(client, 'world_release_read', { ...releaseArgs, resourceKey: resource.key, requestKey: 'read-frozen-workshop-world-resource' })
    await approve()
    const frozenContent = await waitForOperation(client, frozenRead.operationId!, 'completed')
    const original = (await readMcpAttachment(client, frozenContent.result?.attachment as unknown as McpTestAttachment)).toString('utf8')
    expect(original).toContain(releasedSummary)
    expect(original).toContain('春季海雾散去后')
    expect(original).toContain(fixture.digest)
    expect(original).not.toContain('layout')

    const authoredSummary = '封存后的作者独立修改'
    await page.evaluate(async ({ id, summary }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.codexEntries.update(id, { summary })
    }, { id: worldEffect.entries[0].id, summary: authoredSummary })
    const live = await read('world', accepted.operationId!, 'read-current-world-canon')
    await approve('披露已保存内容')
    const disclosed = await waitForOperation(client, live.operationId!, 'completed')
    expect(disclosed.result?.changedSincePublication).toBe(true)
    const current = (await readMcpAttachment(client, disclosed.result?.attachment as unknown as McpTestAttachment)).toString('utf8')
    expect(current).toContain(authoredSummary)
    expect((await read('work', accepted.operationId!, 'reject-foreign-canon-read')).state).toBe('not_available')
    const frozenAgain = await invoke(client, 'world_release_read', { ...releaseArgs, resourceKey: resource.key, requestKey: 'reread-workshop-frozen-semantics' })
    await approve()
    const unchanged = await waitForOperation(client, frozenAgain.operationId!, 'completed')
    expect((await readMcpAttachment(client, unchanged.result?.attachment as unknown as McpTestAttachment)).toString('utf8')).toBe(original)
  } finally { await client.close() }

  await page.evaluate(async ({ id, workId }) => {
    const path = '/storyforge/src/lib/workspace/works.ts'
    const { switchActiveWork } = await import(path) as typeof import('../../src/lib/workspace/works')
    await switchActiveWork(id, workId)
  }, { id: world.projectId, workId: fixture.ttrpgId })
  await page.goto(settings)
  client = await connect(page, '授权操作当前工作区')
  try {
    const input = ruleSelection(fixture.ttrpgRules)
    const reviewed = await preview(input)
    expect(reviewed.result).toMatchObject({ kind: 'rule-pack', scopeTitle: '雾港跑团作品', ruleSystemId: 'storyforge.harbor-rules.harbor', ruleSystemVersion: '1.0.0' })
    const pending = await apply(input, reviewed.result?.previewHash, 'confirm-native-tabletop-rule-pack')
    expect(pending.state).toBe('awaiting_author')
    await expect(dialog).toContainText('雾港轻量规则')
    await approve('导入跑团规则')
    const installed = await waitForOperation(client, pending.operationId!, 'committed')
    expect(installed.result).toMatchObject({ scope: { workId: fixture.ttrpgId }, effect: { kind: 'rule-pack' }, publishedHash: reviewed.result?.contentHash })
    await simulateMcpReplyLoss(page, pending.operationId!)
    expect((await invoke(client, 'operation_get', { operationId: pending.operationId })).result).toEqual(installed.result)
    const again = await apply(input, reviewed.result?.previewHash, 'repeat-native-rule-pack-import')
    await approve('导入跑团规则')
    expect((await waitForOperation(client, again.operationId!, 'completed')).result?.effect).toEqual(installed.result?.effect)
    const native = await page.evaluate(async ({ profileId, rulePackId }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const storePath = '/storyforge/src/lib/extensions/store.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const { disablePackage } = await import(storePath) as typeof import('../../src/lib/extensions/store')
      await disablePackage((await db.extensionProfiles.get(profileId))!)
      return db.ttrpgRulePacks.get(rulePackId)
    }, { profileId: fixture.ttrpgRules.id, rulePackId: (installed.result?.effect as { rulePackId: number }).rulePackId })
    expect(native).toMatchObject({ workId: fixture.ttrpgId, status: 'validated', contentHash: reviewed.result?.contentHash })
    expect((await preview(input)).state).toBe('conflict')
    const originalRead = await read('work', pending.operationId!, 'read-saved-tabletop-rule-json')
    await approve('披露已保存内容')
    const rule = await waitForOperation(client, originalRead.operationId!, 'completed')
    expect((await readMcpAttachment(client, rule.result?.attachment as unknown as McpTestAttachment)).toString('utf8')).toBe(native?.rulePackJson)
  } finally { await client.close() }
})

test('MCP creates and switches native works in one world with a recoverable author receipt', async ({ page }) => {
  test.setTimeout(100_000)
  await openHome(page)
  const source = await createFixture(page, 'world-engine', '同名叙事世界')
  const foreign = await createFixture(page, 'world-engine', '同名叙事世界')
  const settings = (projectId: number) => './home/settings?project=' + projectId
  await page.goto('./world/story?project=' + source.projectId + '&module=info')
  const manager = page.getByRole('region', { name: '世界作品' })
  const activeWork = (title: string) => manager.locator('.sf-world-work-row.active').getByText(title, { exact: true })
  await expect(manager.getByText('同名叙事世界', { exact: true })).toBeVisible()
  await manager.getByRole('button', { name: '新建作品', exact: true }).click()
  await manager.getByPlaceholder('作品名称').fill('原生界面创建的叙事')
  await manager.getByRole('button', { name: '创建并切换', exact: true }).click()
  await expect(activeWork('原生界面创建的叙事')).toBeVisible()

  const foreignWorkId = await page.evaluate(async projectId => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    return (await db.projects.get(projectId))?.activeWorkId
  }, foreign.projectId)
  await page.goto(settings(source.projectId))
  let client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const list = async () => (await invoke(client, 'world_work_list')).result as {
    activeWorkId: number; revision: string; works: { id: number; title: string }[]
  }
  try {
    const original = await list()
    expect(original.works.map(work => work.title)).toEqual(['同名叙事世界', '原生界面创建的叙事'])
    expect(original.activeWorkId).toBe(original.works[1].id)
    const select = (workId: number, requestKey: string) => invoke(client, 'world_work_select', {
      requestKey, expectedRevision: original.revision, selection: { kind: 'activate', workId },
    })
    expect(await select(foreignWorkId!, 'select-foreign-world-work')).toEqual(await select(999999, 'select-missing-world-work'))
    const cancelled = await select(original.works[0].id, 'select-review-declined')
    expect(cancelled.state).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '拒绝请求', exact: true }).click()
    await waitForOperation(client, cancelled.operationId!, 'cancelled')
    expect((await list()).activeWorkId).toBe(original.activeWorkId)

    const stale = await select(original.works[0].id, 'select-review-stale')
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async workId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.works.update(workId, { title: '审批期间已改名', updatedAt: Date.now() })
    }, original.works[0].id)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const latest = await list()
    const input = { requestKey: 'create-world-work-once', expectedRevision: latest.revision,
      selection: { kind: 'create', title: '由 MCP 创建的叙事' } }
    const requested = await invoke(client, 'world_work_select', input)
    expect(requested.state).toBe('awaiting_author')
    await expect(dialog).toContainText('由 MCP 创建的叙事')
    expect((await list()).works).toHaveLength(2)
    await approve()
    const committed = await waitForOperation(client, requested.operationId!, 'committed')
    const created = committed.result?.work as { id: number; title: string }
    expect(committed.result).toMatchObject({ action: 'create', previousWorkId: latest.activeWorkId, projectId: source.projectId,
      work: { title: '由 MCP 创建的叙事' } })
    await expect(activeWork('由 MCP 创建的叙事')).toBeVisible()
    expect((await invoke(client, 'workspace_get')).state).toBe('not_available')
    await simulateMcpReplyLoss(page, requested.operationId!)
    expect(await invoke(client, 'world_work_select', input)).toEqual(committed)
    await simulateMcpReplyLoss(page, requested.operationId!, 'conflict')
    expect(await invoke(client, 'operation_get', { operationId: requested.operationId })).toEqual(committed)
    expect((await invoke(client, 'world_work_select', { ...input, selection: { kind: 'create', title: '另一输入' } })).state).toBe('conflict')

    await client.close()
    await page.goto(settings(source.projectId))
    client = await connect(page, '授权操作当前工作区')
    const newScope = await list()
    expect(newScope.activeWorkId).toBe(created.id)
    expect(newScope.works).toHaveLength(3)
    expect(await invoke(client, 'world_work_receipt', { operationId: requested.operationId })).toEqual(committed)
    const switchBack = await invoke(client, 'world_work_select', { requestKey: 'activate-an-existing-world-work',
      expectedRevision: newScope.revision, selection: { kind: 'activate', workId: original.works[0].id } })
    expect(switchBack.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, switchBack.operationId!, 'committed')).result).toMatchObject({
      action: 'activate', previousWorkId: created.id, work: { id: original.works[0].id, title: '审批期间已改名' },
    })
    await expect(activeWork('审批期间已改名')).toBeVisible()
    const backup = await page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/export/json-export.ts'
      const { exportProjectJSON } = await import(path) as typeof import('../../src/lib/export/json-export')
      return JSON.stringify(await exportProjectJSON(projectId))
    }, source.projectId)
    expect(backup).toContain('由 MCP 创建的叙事')
    expect(backup).not.toContain(requested.operationId!)
    expect(backup).not.toContain(switchBack.operationId!)

    await client.close()
    await page.goto(settings(foreign.projectId))
    client = await connect(page, '授权读取当前工作区')
    expect((await client.listTools()).tools.map(tool => tool.name)).not.toContain('storyforge_world_work_select')
    expect((await list()).works).toHaveLength(1)
    expect((await invoke(client, 'world_work_receipt', { operationId: requested.operationId })).state).toBe('not_available')
  } finally { await client.close() }
})

test('MCP imports a native backup through the installed VS Code tool host', async ({ page }, info) => {
  const executablePath = process.env.STORYFORGE_VSCODE_EXECUTABLE
  test.skip(!executablePath, 'Run with an installed VS Code executable under an isolated display.')
  test.setTimeout(200_000)
  await openHome(page)
  const fixture = await createFixture(page, 'independent-work', 'VS Code 实际导入')
  await page.getByRole('button', { name: '授权导入新工作区', exact: true }).click()
  await page.getByRole('button', { name: '复制 VS Code 配置', exact: true }).click()
  const configuration = await page.evaluate(() => (window as Window & { suiteClipboard?: string }).suiteClipboard!)
  const userData = info.outputPath('editor-user-data')
  const evidence = info.outputPath('ide-evidence')
  await mkdir(resolve(userData, 'User'), { recursive: true, mode: 0o700 })
  await mkdir(evidence, { recursive: true })
  await writeFile(resolve(userData, 'User/mcp.json'), configuration, { mode: 0o600 })
  await writeFile(resolve(userData, 'User/settings.json'), JSON.stringify({
    'telemetry.telemetryLevel': 'off', 'workbench.startupEditor': 'none',
  }))
  const extension = resolve('tests/fixtures/vscode-mcp-probe')
  const editor = await _electron.launch({ executablePath, args: [
    '--user-data-dir=' + userData, '--extensions-dir=' + info.outputPath('editor-extensions'),
    '--new-window', '--skip-welcome', '--skip-release-notes', '--extensionDevelopmentPath=' + extension,
    '--extensionTestsPath=' + resolve(extension, 'probe.cjs'),
  ], env: { ...process.env, STORYFORGE_VSCODE_PROBE_DIR: evidence } })
  try {
    const window = await editor.firstWindow()
    await window.locator('.monaco-workbench').waitFor({ state: 'visible', timeout: 30_000 })
    const readEvidence = async (name: string) => {
      try { return JSON.parse(await readFile(resolve(evidence, name + '.json'), 'utf8')) as ToolResponse }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
    }
    const waitForEvidence = async (name: string) => {
      let found: ToolResponse | undefined
      await expect.poll(async () => {
        const failure = await readEvidence('error')
        if (failure) throw Error(failure.message)
        found = await readEvidence(name)
        return Boolean(found)
      }, { timeout: 45_000 }).toBe(true)
      return found!
    }
    await waitForEvidence('host')
    const picker = window.locator('.quick-input-widget').filter({ visible: true })
    const server = picker.getByText('storyforge', { exact: true })
    await expect(server).toBeVisible({ timeout: 30_000 })
    await writeFile(resolve(evidence, 'discovery.json'), JSON.stringify({ label: await server.textContent(), source: 'native MCP picker' }))
    await window.keyboard.press('Escape')
    await expect(picker).toBeHidden()

    const request = await waitForEvidence('request')
    expect(request).toMatchObject({ state: 'awaiting_author', operationId: expect.any(String) })
    const approval = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const original = Buffer.from(JSON.stringify(fixture.backup))
    const originalSha256 = createHash('sha256').update(original).digest('hex')
    await approval.getByLabel('选择 MCP 导入备份').setInputFiles({ name: 'vscode-source.json', mimeType: 'application/json', buffer: original })
    await expect(approval.getByText('vscode-source.json', { exact: true })).toBeVisible()
    expect(await waitForEvidence('preview')).toMatchObject({ state: 'awaiting_author', result: { sha256: originalSha256 } })
    await approval.getByRole('button', { name: '确认导入', exact: true }).click()
    const committed = await waitForEvidence('committed')
    const imported = committed.result?.workspace as { projectId: number; work: { title: string } }
    expect(imported.projectId).not.toBe(fixture.projectId)
    expect(imported.work.title).toBe('VS Code 实际导入')
    expect(await waitForEvidence('replay')).toMatchObject({ state: 'committed', operationId: request.operationId })
    await page.reload()
    const readback = await page.evaluate(async ({ sourceId, importedId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const ids = [sourceId, importedId]
      const projects = await db.projects.bulkGet(ids)
      const roots = await Promise.all(ids.map(id => db.worldNodes.where('projectId').equals(id).first()))
      return { count: await db.projects.count(), projectIds: projects.map(project => project?.id),
        rootNames: roots.map(root => root?.name) }
    }, { sourceId: fixture.projectId, importedId: imported.projectId })
    expect(readback).toEqual({ count: 2, projectIds: [fixture.projectId, imported.projectId], rootNames: [fixture.nodeName, fixture.nodeName] })
    await writeFile(resolve(evidence, 'readback.json'), JSON.stringify({ ...readback, originalSha256 }))
  } finally { await editor.close() }
})

test('MCP imports a user-selected native backup once and recovers its real workspace after reload', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const source = await createFixture(page, 'independent-work', '保留的原始手稿')
  const backup = Buffer.from(JSON.stringify(source.backup))
  let client = await connect(page, '授权导入新工作区')
  try {
    const readCopiedConfiguration = () => page.evaluate(() => (window as Window & { suiteClipboard?: string }).suiteClipboard!)
    await page.getByRole('button', { name: '复制 VS Code 配置', exact: true }).click()
    const editor = JSON.parse(await readCopiedConfiguration()).servers.storyforge
    await page.getByRole('button', { name: '复制 Copilot Global 配置', exact: true }).click()
    const copilot = JSON.parse(await readCopiedConfiguration()).mcpServers.storyforge
    expect(Object.keys(editor).sort()).toEqual(['args', 'command', 'env', 'type'])
    expect(editor.type).toBe('stdio')
    expect(JSON.stringify(copilot) === JSON.stringify(editor)).toBe(true)
    const { tools } = await client.listTools()
    expect(tools.map(tool => tool.name)).toEqual([
      'storyforge_project_import_backup', 'storyforge_project_import_workspace_package', 'storyforge_project_import_folder',
      'storyforge_project_import_original', 'storyforge_project_import_world_package',
      'storyforge_operation_get', 'storyforge_operation_cancel',
    ])
    const requestKey = 'mcp-import-fixture-1'
    const started = await invoke(client, 'project_import_backup', { requestKey })
    expect(started.state).toBe('awaiting_author')
    const operationId = started.operationId!
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const input = dialog.getByLabel('选择 MCP 导入备份')
    await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"project":{}}') })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(dialog.getByRole('button', { name: '确认导入', exact: true })).toBeDisabled()
    await input.setInputFiles({ name: 'storyforge-backup.json', mimeType: 'application/json', buffer: backup })
    await expect(dialog.getByText('storyforge-backup.json', { exact: true })).toBeVisible()
    const preview = await invoke(client, 'operation_get', { operationId })
    expect(preview.result?.sha256).toBe(createHash('sha256').update(backup).digest('hex'))
    expect(await invoke(client, 'project_import_backup', { requestKey })).toMatchObject({ state: 'awaiting_author', operationId })
    await dialog.getByRole('button', { name: '确认导入', exact: true }).click()
    const finalized = await waitForOperation(client, operationId, 'committed')
    const imported = finalized.result?.workspace as { projectId: number; work: { title: string } }
    expect(imported.projectId).not.toBe(source.projectId)
    expect(imported.work.title).toBe('保留的原始手稿')
    expect(await invoke(client, 'project_import_backup', { requestKey })).toMatchObject({ state: 'committed', operationId })
    const count = () => page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.projects.count()
    })
    expect(await count()).toBe(2)
    await client.close()
    await page.reload()
    client = await connect(page, '授权导入新工作区')
    expect(await invoke(client, 'operation_get', { operationId })).toMatchObject({ state: 'committed', result: { workspace: imported } })
    expect(await count()).toBe(2)
    await page.getByRole('button', { name: '撤销连接', exact: true }).click()
    await expect.poll(async () => (await invoke(client, 'operation_get', { operationId })).state).toBe('application_unavailable')
  } finally {
    await client.close()
  }
})

test('MCP restores the verified portable workspace package only for its missing native identity', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const native = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const projectionPath = '/storyforge/src/lib/memory/workspace-projection.ts'
    const [{ createWorkspace }, { exportWorkspacePackageFromProjectV1 }] = await Promise.all([import(path), import(projectionPath)]) as
      [typeof import('../../src/lib/workspace/create-workspace'), typeof import('../../src/lib/memory/workspace-projection')]
    const source = await createWorkspace({ name: '封装的雨岛', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 蓝墨\n作者把暗号刻在船艏。' })
    const workspacePackage = await exportWorkspacePackageFromProjectV1(source.scope.projectId)
    return { projectId: source.scope.projectId, workspaceUid: source.project.workspaceUid, package: workspacePackage }
  })
  const unrelated = await createFixture(page, 'independent-work', '其他保留的工作区')
  let client = await connect(page, '授权导入新工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const input = dialog.getByLabel('选择 MCP 工作区包')
    const approve = dialog.getByRole('button', { name: '确认导入', exact: true })
    const file = { name: '雨岛.storyforge.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(native.package)) }
    const blocked = await invoke(client, 'project_import_workspace_package', { requestKey: 'package-denied-existing' })
    expect(blocked.state).toBe('awaiting_author')
    await input.setInputFiles(file)
    await expect(dialog.getByRole('alert')).toContainText('此工作区已存在')
    await expect(approve).toBeDisabled()
    await dialog.getByRole('button', { name: '拒绝请求', exact: true }).click()
    await waitForOperation(client, blocked.operationId!, 'cancelled')
    await page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/registry/lifecycle.ts'
      const { cascadeDeleteProject } = await import(path) as typeof import('../../src/lib/registry/lifecycle')
      await cascadeDeleteProject(projectId)
    }, native.projectId)

    const requestKey = 'restore-exact-native-workspace-package'
    const requested = await invoke(client, 'project_import_workspace_package', { requestKey })
    expect(requested.state).toBe('awaiting_author')
    const invalid = structuredClone(native.package)
    invalid.files[0].text += ' changed outside the digest'
    await input.setInputFiles({ ...file, buffer: Buffer.from(JSON.stringify(invalid)) })
    await expect(dialog.getByRole('alert')).toContainText('hash')
    await expect(approve).toBeDisabled()
    await input.setInputFiles(file)
    await expect(approve).toBeEnabled()
    const digest = createHash('sha256').update(file.buffer).digest('hex')
    const preview = await invoke(client, 'operation_get', { operationId: requested.operationId })
    expect(preview.result).toMatchObject({ workspaceUid: native.workspaceUid, packageHash: native.package.packageHash,
      alreadyExists: false, sha256: digest, size: file.buffer.length })
    await approve.click()
    const committed = await waitForOperation(client, requested.operationId!, 'committed')
    expect(committed.result).toMatchObject({ workspace: { workspaceUid: native.workspaceUid }, packageHash: native.package.packageHash,
      sourceSha256: digest, planHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const restored = committed.result?.workspace as { projectId: number }
    expect(restored.projectId).not.toBe(native.projectId)
    const reloaded = await page.evaluate(async ({ restored, unrelated }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const chapter = await db.chapters.where('projectId').equals(restored).first()
      const other = await db.projects.get(unrelated)
      return { chapter: chapter?.content, other: Boolean(other) }
    }, { restored: restored.projectId, unrelated: unrelated.projectId })
    expect(reloaded).toMatchObject({ chapter: expect.stringContaining('作者把暗号刻在船艏。'), other: true })
    await simulateMcpReplyLoss(page, requested.operationId!)
    await client.close()
    await page.reload()
    client = await connect(page, '授权导入新工作区')
    expect(await invoke(client, 'project_import_workspace_package', { requestKey })).toMatchObject({
      operationId: requested.operationId, state: 'committed', result: committed.result,
    })

    await page.evaluate(async ({ projectId, originalOperationId, packageHash, sourceSha256 }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.transaction('rw', db.workspaceDocuments, async () => {
        const bindings = await db.workspaceDocuments.where('projectId').equals(projectId).toArray()
        const recovery = bindings.find(item => item.documentKind === 'recovery-capsule')
        const chapter = bindings.find(item => item.tableName === 'chapters')
        if (!recovery?.id || !recovery.restoreReceipt || !chapter?.id) throw new Error('Expected the native bindings from the first restore.')
        await db.workspaceDocuments.update(recovery.id, {
          restoreReceipt: undefined,
          restorePending: { operationId: originalOperationId, packageHash, sourceSha256, startedAt: recovery.createdAt },
        })
        await db.workspaceDocuments.delete(chapter.id)
      })
    }, { projectId: restored.projectId, originalOperationId: requested.operationId!, packageHash: native.package.packageHash, sourceSha256: digest })
    expect(await invoke(client, 'operation_get', { operationId: requested.operationId })).toMatchObject({
      state: 'needs_verification', result: { recoverOperationId: requested.operationId, sourceSha256: digest },
    })
    const recovery = await invoke(client, 'project_import_workspace_package', { recoverOperationId: requested.operationId, requestKey: 'resume-interrupted-native-restore' })
    expect(recovery).toMatchObject({ state: 'awaiting_author' })
    await input.setInputFiles({ ...file, buffer: Buffer.concat([file.buffer, Buffer.from(' ')]) })
    await expect(dialog.getByRole('alert')).toContainText('does not match the exact interrupted restore')
    await expect(approve).toBeDisabled()
    await input.setInputFiles(file)
    await expect(dialog.getByText('续验上次导入的这个工作区。', { exact: false })).toBeVisible()
    await approve.click()
    const verified = await waitForOperation(client, recovery.operationId!, 'committed')
    expect(verified.result).toMatchObject({ workspace: { projectId: restored.projectId, workspaceUid: native.workspaceUid }, sourceSha256: digest })
    await simulateMcpReplyLoss(page, recovery.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: recovery.operationId })).toMatchObject({
      state: 'committed', operationId: recovery.operationId, result: verified.result,
    })
    expect(await invoke(client, 'operation_get', { operationId: requested.operationId })).toMatchObject({
      state: 'committed', operationId: requested.operationId, result: verified.result,
    })
  } finally { await client.close() }
})

test('MCP creates and appends author-selected manuscripts and exports the native workspace package', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  let client = await connect(page, '授权导入新工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const filename = '潮声 原作.md'
  const manuscript = Buffer.from('第一章 信号\n灰色堤岸亮起一盏灯。\n第二章 归航\n航船在黄昏时回来。')
  try {
    const requestKey = 'import-author-original-source'
    const operation = await invoke(client, 'project_import_original', { requestKey })
    expect(operation.state).toBe('awaiting_author')
    const input = dialog.getByLabel('选择 MCP 导入原文')
    const confirm = dialog.getByRole('button', { name: '确认导入', exact: true })
    await input.setInputFiles({ name: '错误格式.docx', mimeType: 'application/octet-stream', buffer: manuscript })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await expect(confirm).toBeDisabled()
    await input.setInputFiles({ name: filename, mimeType: 'text/markdown', buffer: manuscript })
    await expect(dialog.getByText(filename, { exact: true })).toBeVisible()
    const preview = await invoke(client, 'operation_get', { operationId: operation.operationId })
    const digest = createHash('sha256').update(manuscript).digest('hex')
    expect(preview.result).toMatchObject({ projectName: '潮声 原作', chapterCount: 2, sha256: digest })
    await confirm.click()
    const saved = await waitForOperation(client, operation.operationId!, 'committed')
    expect(saved.result).toMatchObject({ chapterCount: 2, sourceSha256: digest, workspace: { work: { title: '潮声 原作' } } })
    const stored = saved.result?.workspace as { projectId: number; workspaceUid: string }
    expect(await invoke(client, 'project_import_original', { requestKey })).toMatchObject({ state: 'committed', operationId: operation.operationId })
    const chapters = await page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.chapters.where('projectId').equals(projectId).sortBy('order')
    }, stored.projectId)
    expect(chapters).toHaveLength(2)
    expect(chapters[0].content).toContain('灰色堤岸亮起一盏灯。')
    expect(chapters[1].content).toContain('航船在黄昏时回来。')
    expect(chapters[1].notes).toContain(filename)

    await client.close()
    await page.goto('./home/settings?project=' + stored.projectId)
    client = await connect(page, '授权操作当前工作区')
    const appendArgs = { requestKey: 'append-author-original-source' }
    const append = await invoke(client, 'work_append_original', appendArgs)
    expect(append.state).toBe('awaiting_author')
    const appendSource = Buffer.from('第三章 渡口\n原稿的结局停在渡口。')
    await dialog.getByLabel('选择 MCP 导入原文').setInputFiles({
      name: '追加原作.txt', mimeType: 'text/plain', buffer: appendSource,
    })
    await expect(dialog.getByText('追加原作.txt', { exact: true })).toBeVisible()
    expect((await invoke(client, 'work_chapter_list')).result?.chapters).toHaveLength(2)
    await dialog.getByRole('button', { name: '确认追加', exact: true }).click()
    const appended = await waitForOperation(client, append.operationId!, 'committed')
    expect(appended.result).toMatchObject({
      chapterCount: 1, sourceSha256: createHash('sha256').update(appendSource).digest('hex'),
      volume: { title: '导入原作：追加原作.txt', uid: expect.stringMatching(/^res:v1:outline-node:/) },
    })
    expect(await invoke(client, 'work_append_original', appendArgs)).toMatchObject({ state: 'committed', operationId: append.operationId })
    expect((await invoke(client, 'work_chapter_list')).result?.chapters).toMatchObject([
      { chapterId: chapters[0].id }, { chapterId: chapters[1].id }, { title: '第三章 渡口' },
    ])
    const exportRequest = await invoke(client, 'project_export_workspace_package', { requestKey: 'export-original-workspace-package' })
    expect(exportRequest).toMatchObject({ state: 'awaiting_author' })
    expect(exportRequest.result).toBeUndefined()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const exported = await waitForOperation(client, exportRequest.operationId!, 'completed')
    const attachment = exported.result?.attachment as { id: string; sha256: string }
    const chunks: Buffer[] = []
    let offset: number | null = 0
    while (offset !== null) {
      const part = await invoke(client, 'attachment_read', { attachmentId: attachment.id, offset, length: 49_152 })
      chunks.push(Buffer.from(part.result?.data as string, 'base64'))
      offset = part.result?.nextOffset as number | null
    }
    const raw = Buffer.concat(chunks)
    expect(createHash('sha256').update(raw).digest('hex')).toBe(attachment.sha256)
    const pkg = JSON.parse(raw.toString('utf8')) as { files: { relativePath: string; text: string }[] }
    expect(pkg).toMatchObject({ format: 'storyforge-workspace-package', version: 1, workspaceUid: stored.workspaceUid, packageHash: exported.result?.packageHash })
    const capsule = pkg.files.find(file => file.relativePath === '.storyforge/recovery/project.json')
    expect(capsule?.text).toContain('灰色堤岸亮起一盏灯。')
    expect(capsule?.text).toContain('原稿的结局停在渡口。')
  } finally {
    await client.close()
  }
})

test('MCP freezes an XLSX original, parses its native reference candidate and adopts it after separate approvals', async ({ page }) => {
  test.setTimeout(150_000)
  const model = 'storyforge-document-fixture'
  const baseUrl = 'http://localhost:1234/v1'
  await page.addInitScript(({ model, baseUrl }) => {
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'ollama', apiKey: '', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { model, baseUrl })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'ollama', baseUrl, model }, 64_000)
  let calls = 0
  const adoptionText = '工作表保存了未公开的渡口货单。'
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    const request = route.request().postDataJSON() as { messages: { content: string }[] }
    expect(request.messages.some(message => message.content.includes('隐秘关系'))).toBe(true)
    await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content: JSON.stringify({
      worldview: { worldOrigin: adoptionText }, characters: [], outline: [],
    }) }, finish_reason: 'stop' }], usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 } } })
  })
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '文档归属的长篇')
  const foreign = await createFixture(page, 'independent-work', '不应读取文档的长篇')
  await page.goto('./home/settings?project=' + work.projectId)
  let client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const action = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const file = dialog.getByLabel('选择 MCP 解析文档')
    const confirmImport = dialog.getByRole('button', { name: '确认导入', exact: true })
    const args = { requestKey: 'native-xlsx-prepare', target: { kind: 'reference', depth: 'quick' } }
    const stage = await invoke(client, 'document_import_prepare', args)
    expect(stage.state).toBe('awaiting_author')
    await expect(dialog.getByText(/当前作品的项目参考/)).toBeVisible()
    await file.setInputFiles({ name: '空原文.txt', mimeType: 'text/plain', buffer: Buffer.from('  ') })
    await expect(dialog.getByRole('alert')).toContainText('无可复制文本')
    await expect(confirmImport).toBeDisabled()
    const bytes = Buffer.from(await xlsxImportFixtureV1())
    const digest = createHash('sha256').update(bytes).digest('hex')
    await file.setInputFiles({ name: '潮汐清单.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: bytes })
    await expect(dialog.getByText(/2 个工作表/).first()).toBeVisible()
    const preview = await invoke(client, 'operation_get', { operationId: stage.operationId })
    expect(preview.result).toMatchObject({ sha256: digest, size: bytes.length, sheetCount: 2 })
    expect(JSON.stringify(preview.result)).not.toContain('隐秘关系')
    await confirmImport.click()
    const prepared = await waitForOperation(client, stage.operationId!, 'committed')
    expect(prepared.result).toMatchObject({ status: 'pending', target: 'reference', totalChunks: 1, sourceSha256: digest })
    const sessionId = prepared.result?.sessionId as number
    expect(await invoke(client, 'document_import_prepare', args)).toMatchObject({ operationId: stage.operationId, state: 'committed' })
    expect((await invoke(client, 'document_import_list')).result).toMatchObject({ imports: [{ sessionId }] })
    expect((await invoke(client, 'document_reference_list')).result).toMatchObject({ references: [] })
    expect(calls).toBe(0)

    await client.close()
    await page.reload()
    client = await connect(page, '授权操作当前工作区')
    const current = await invoke(client, 'document_import_get', { sessionId })
    expect(current.result).toMatchObject({ sessionId, sourceSha256: digest, nextChunkIndex: 0 })
    const [{ sourceTextHash }] = current.result?.chunks as { sourceTextHash: string }[]
    const next = { sessionId, chunkIndex: 0, sourceTextHash }
    const request = await invoke(client, 'document_import_parse_next', { ...next, requestKey: 'native-xlsx-parse-next' })
    expect(request.state).toBe('awaiting_author')
    await expect(dialog.getByText(/storyforge-document-fixture/)).toBeVisible()
    expect(calls).toBe(0)
    await action()
    const generated = await waitForOperation(client, request.operationId!, 'candidate_ready')
    expect(generated.result).toMatchObject({ sessionId, chunkIndex: 0, sourceTextHash })
    expect(calls).toBe(1)
    expect(await invoke(client, 'document_import_parse_next', { ...next, requestKey: 'native-xlsx-second-send' })).toMatchObject({ state: 'conflict' })
    expect((await invoke(client, 'document_reference_list')).result).toMatchObject({ references: [] })

    const candidate = { sessionId, chunkIndex: 0, candidateHash: generated.result?.candidateHash }
    const disclose = await invoke(client, 'document_import_candidate_read', { ...candidate, requestKey: 'native-xlsx-candidate-read' })
    expect(disclose.state).toBe('awaiting_author')
    expect(disclose.result).toBeUndefined()
    await action()
    const read = await waitForOperation(client, disclose.operationId!, 'completed')
    const exact = JSON.parse((await readMcpAttachment(client, read.result?.attachment as McpTestAttachment)).toString()) as object
    expect(exact).toMatchObject({ ...candidate, sourceTextHash, result: { worldview: { worldOrigin: adoptionText } } })
    const adopt = await invoke(client, 'document_import_candidate_adopt', { ...candidate, requestKey: 'native-xlsx-candidate-adopt' })
    expect(adopt.state).toBe('awaiting_author')
    await expect(dialog.getByText(new RegExp(adoptionText))).toBeVisible()
    await action()
    const committed = await waitForOperation(client, adopt.operationId!, 'committed')
    expect(committed.result).toMatchObject({ sessionId, status: 'done', finishedChunks: 1,
      receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), reference: { sourceSessionId: sessionId, title: '潮汐清单' } })
    expect((await invoke(client, 'document_reference_list')).result).toMatchObject({ references: [committed.result?.reference] })
    expect(calls).toBe(1)
    const report = await invoke(client, 'document_import_report_export', {
      sessionId, expectedUpdatedAt: committed.result?.updatedAt, requestKey: 'native-xlsx-original-report',
    })
    expect(report.state).toBe('awaiting_author')
    await action()
    const completedReport = await waitForOperation(client, report.operationId!, 'completed')
    expect((await readMcpAttachment(client, completedReport.result?.attachment as McpTestAttachment)).toString()).toContain('潮汐清单.xlsx')

    const disclosure = await invoke(client, 'document_import_original_export', { sessionId, expectedSha256: digest, requestKey: 'native-xlsx-original' })
    expect(disclosure.state).toBe('awaiting_author')
    expect(disclosure.result).toBeUndefined()
    await action()
    const exported = await waitForOperation(client, disclosure.operationId!, 'completed')
    const attachment = exported.result?.attachment as McpTestAttachment
    expect(attachment.sha256).toBe(digest)
    expect(await readMcpAttachment(client, attachment)).toEqual(bytes)

    const unused = await invoke(client, 'document_import_prepare', {
      requestKey: 'native-text-to-cancel', target: { kind: 'project' },
    })
    expect(unused.state).toBe('awaiting_author')
    await file.setInputFiles({ name: '旧版大纲.md', mimeType: 'text/markdown', buffer: Buffer.from('# 渡口草稿') })
    await expect(confirmImport).toBeEnabled()
    await confirmImport.click()
    const unusedSession = await waitForOperation(client, unused.operationId!, 'committed')
    const cancellation = { sessionId: unusedSession.result?.sessionId, expectedUpdatedAt: unusedSession.result?.updatedAt }
    const stale = { ...cancellation, expectedUpdatedAt: (cancellation.expectedUpdatedAt as number) - 1, requestKey: 'native-stale-cancellation' }
    expect((await invoke(client, 'document_import_cancel', stale)).state).toBe('conflict')
    const cancellationRequest = await invoke(client, 'document_import_cancel', { ...cancellation, requestKey: 'native-text-cancel' })
    expect(cancellationRequest.state).toBe('awaiting_author')
    await action()
    expect((await waitForOperation(client, cancellationRequest.operationId!, 'committed')).result)
      .toMatchObject({ sessionId: cancellation.sessionId, status: 'cancelled', sourceSha256: unusedSession.result?.sourceSha256 })
    expect(calls).toBe(1)

    await client.close()
    await page.goto('./home/settings?project=' + foreign.projectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'document_import_get', { sessionId })).state).toBe('not_available')
    expect((await invoke(client, 'document_import_original_export', { sessionId, requestKey: 'native-foreign-original' })).state).toBe('not_available')
    expect((await invoke(client, 'document_reference_list')).result).toEqual({ references: [], nextAfterReferenceId: null })
  } finally { await client.close() }
})

test('MCP discloses and activates the exact native bookshelf analysis version', async ({ page }) => {
  await openHome(page)
  const current = await createFixture(page, 'independent-work', '带参考书架的长篇')
  const other = await createFixture(page, 'independent-work', '另一部作品的参考书架')
  const summary = '倒叙在第二个场景交还视角。'
  const { referenceId, runId, firstRunId } = await page.evaluate(async ({ projectId, summary }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { useReferenceStore } = await load<typeof import('../../src/stores/reference')>('/storyforge/src/stores/reference.ts')
    const native = await load<typeof import('../../src/lib/reference-analysis/lifecycle')>('/storyforge/src/lib/reference-analysis/lifecycle.ts')
    const referenceId = await useReferenceStore.getState().addReference({ projectId, title: '潮间带精读',
      type: 'story', author: '', note: '', url: '' })
    const complete = async (depth: 'quick' | 'deep', description: string) => {
      const row = await native.createReferenceAnalysisRun({ referenceId, depth, sourceFilename: '原稿.txt', fileHash: 'fixture-' + depth,
        totalChars: 5, expectedChunks: 1, sourceKind: 'own-work', usageScope: 'creative-reference', rightsConfirmed: true })
      await db.referenceChunkAnalysis.add({ projectId, workId: row.workId, referenceId, analysisRunId: row.id!, chunkIndex: 0,
        narrativeStyle: description, createdAt: Date.now() })
      await native.patchReferenceAnalysisRun(row.id!, { analysisSummary: description })
      await native.completeReferenceAnalysisRun(row.id!, 1)
      return row.id!
    }
    return { referenceId, firstRunId: await complete('quick', '首个原生分析版本。'), runId: await complete('deep', summary) }
  }, { projectId: current.projectId, summary })

  await page.goto('./home/settings?project=' + current.projectId)
  let client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const confirm = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    expect((await invoke(client, 'document_reference_analysis_list', { referenceId })).result).toMatchObject({
      referenceId, activeRunId: firstRunId, versions: [{ runId, status: 'ready', depth: 'deep' }, { runId: firstRunId, status: 'active', depth: 'quick' }],
    })
    const identity = { referenceId, runId }
    const inspected = await invoke(client, 'document_reference_analysis_get', identity)
    expect(inspected.result).toMatchObject({ status: 'ready', diff: { changed: ['narrativeStyle'] } })
    expect(JSON.stringify(inspected)).not.toContain(summary)
    const read = await invoke(client, 'document_reference_analysis_read', { ...identity, requestKey: 'native-bookshelf-report',
      expectedRevision: inspected.result?.reportRevision })
    expect(read.state).toBe('awaiting_author')
    await expect(dialog.getByText('潮间带精读', { exact: false }).first()).toBeVisible()
    expect((await invoke(client, 'operation_get', { operationId: read.operationId })).result).toBeUndefined()
    await confirm()
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    const bytes = await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)
    expect(JSON.parse(bytes.toString('utf8'))).toMatchObject({ run: { id: runId, analysisSummary: summary },
      chunks: [{ analysisRunId: runId, narrativeStyle: summary }] })

    const stale = await invoke(client, 'document_reference_analysis_activate', { ...identity, requestKey: 'native-bookshelf-stale',
      expectedRevision: inspected.result?.activationRevision })
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async runId => {
      const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
      const { patchReferenceAnalysisRun } = await load<typeof import('../../src/lib/reference-analysis/lifecycle')>('/storyforge/src/lib/reference-analysis/lifecycle.ts')
      await patchReferenceAnalysisRun(runId, { analysisSummary: '当前版本在审批后补记了叙事层级。' })
    }, runId)
    await confirm()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const updated = await invoke(client, 'document_reference_analysis_get', identity)
    expect(updated.result).toMatchObject({ status: 'ready', activeRunId: firstRunId })
    const activate = await invoke(client, 'document_reference_analysis_activate', { ...identity, requestKey: 'native-bookshelf-activate',
      expectedRevision: updated.result?.activationRevision })
    expect(activate.state).toBe('awaiting_author')
    expect((await invoke(client, 'document_reference_analysis_get', identity)).result?.activeRunId).toBe(firstRunId)
    await confirm()
    const saved = await waitForOperation(client, activate.operationId!, 'committed')
    expect(saved.result).toMatchObject({ referenceId, runId, version: 2, previousRunId: firstRunId, status: 'active', snapshotId: expect.any(Number) })
    expect((await invoke(client, 'document_reference_analysis_get', identity)).result).toMatchObject({ status: 'active', activeRunId: runId })
    expect((await invoke(client, 'document_reference_analysis_get', { referenceId, runId: firstRunId })).result?.status).toBe('superseded')
    await simulateMcpReplyLoss(page, activate.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: activate.operationId })).toEqual(saved)

    await client.close()
    await page.goto('./home/settings?project=' + other.projectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'document_reference_analysis_get', identity)).state).toBe('not_available')
  } finally { await client.close() }
})

test('MCP saves the author-selected bookshelf source and resumes its native analysis after reload', async ({ page }) => {
  test.setTimeout(75_000)
  const baseUrl = 'http://localhost:1234/v1'
  const model = 'storyforge-reference-fixture'
  const original = '海雾散开，巡夜的人把第二封信留在潮线。\n'
  const analysis = '叙述从巡夜人的动作切入，暂缓解释第二封信。'
  let calls = 0
  await page.addInitScript(({ model, baseUrl }) => {
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'ollama', apiKey: '', model, baseUrl,
      temperature: 0, maxTokens: 0 }))
  }, { model, baseUrl })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'ollama', baseUrl, model }, 64_000)
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    const request = route.request().postDataJSON() as { model: string; messages: { content: string }[] }
    expect(request.model).toBe(model)
    expect(request.messages.some(message => message.content.includes(original.trim()))).toBe(true)
    await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content: JSON.stringify({ narrativeStyle: analysis }) },
      finish_reason: 'stop' }], usage: { prompt_tokens: 31, completion_tokens: 7, total_tokens: 38 } } })
  })

  await openHome(page)
  const { projectId } = await createFixture(page, 'independent-work', '从原稿拆书的长篇')
  const referenceId = await page.evaluate(async projectId => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { useReferenceStore } = await load<typeof import('../../src/stores/reference')>('/storyforge/src/stores/reference.ts')
    return useReferenceStore.getState().addReference({ projectId, title: '海雾试读', type: 'story', author: '', note: '', url: '' })
  }, projectId)
  await page.goto('./home/settings?project=' + projectId)
  let client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const listed = await invoke(client, 'document_reference_analysis_list', { referenceId })
    const prepare = await invoke(client, 'document_reference_analysis_prepare', { requestKey: 'native-bookshelf-source', referenceId,
      expectedUpdatedAt: listed.result?.referenceUpdatedAt, depth: 'deep', sourceKind: 'research', usageScope: 'creative-reference' })
    expect(prepare.state).toBe('awaiting_author')
    const file = dialog.getByLabel('选择 MCP 拆书原文')
    const save = dialog.getByRole('button', { name: '保存原文', exact: true })
    await file.setInputFiles({ name: '海雾.txt', mimeType: 'text/plain', buffer: Buffer.from(original) })
    const sha256 = createHash('sha256').update(original).digest('hex')
    await expect(dialog.getByText('海雾.txt', { exact: true })).toBeVisible()
    expect((await invoke(client, 'operation_get', { operationId: prepare.operationId })).result).toMatchObject({ chunks: 1, sha256 })
    await expect(dialog.getByText('研究资料 · 仅分析', { exact: true })).toBeVisible()
    await expect(save).toBeDisabled()
    await dialog.getByRole('checkbox', { name: '我确认此文件的来源和使用范围。' }).check()
    await save.click()
    const saved = await waitForOperation(client, prepare.operationId!, 'committed')
    expect(saved.result).toMatchObject({ referenceId, version: 1, status: 'analyzing', rightsConfirmed: true, usageScope: 'analysis-only', sourceSha256: sha256 })
    expect(calls).toBe(0)
    await simulateMcpReplyLoss(page, prepare.operationId!)
    await client.close()
    await page.reload()
    client = await connect(page, '授权操作当前工作区')
    expect(await invoke(client, 'operation_get', { operationId: saved.operationId })).toEqual(saved)

    const identity = { referenceId, runId: saved.result?.runId }
    const prepared = await invoke(client, 'document_reference_analysis_get', identity)
    const run = await invoke(client, 'document_reference_analysis_resume', { ...identity, requestKey: 'native-bookshelf-run',
      expectedRevision: prepared.result?.reportRevision })
    expect(run.state).toBe('awaiting_author')
    await expect(dialog.getByText(new RegExp(model))).toBeVisible()
    expect(calls).toBe(0)
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const finished = await waitForOperation(client, run.operationId!, 'candidate_ready')
    expect(finished.result).toMatchObject({ ...identity, status: 'ready', activeRunId: null, completedChunks: 1 })
    expect(await invoke(client, 'operation_get', { operationId: saved.operationId })).toEqual(saved)
    expect(calls).toBe(1)
    const report = await invoke(client, 'document_reference_analysis_read', { ...identity, requestKey: 'native-bookshelf-new-report',
      expectedRevision: finished.result?.reportRevision })
    expect(report.state).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const disclosed = await waitForOperation(client, report.operationId!, 'completed')
    const bytes = await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)
    expect(JSON.parse(bytes.toString('utf8')).chunks).toMatchObject([{ narrativeStyle: analysis }])
    expect(bytes.toString('utf8')).not.toContain(prepare.operationId)
  } finally { await client.close() }
})

test('MCP reads and controls a native product production without crossing into a second World', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const source = await createFixture(page, 'world-engine', '授权制作工作区')
  const other = await createFixture(page, 'world-engine', '独立的制作工作区')
  const [productionId, otherProductionId] = await page.evaluate(async projectIds => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { resolveWorkspaceOwnership } = await load<typeof import('../../src/lib/workspace/ownership')>('/storyforge/src/lib/workspace/ownership.ts')
    const { createWorldRevision, publishWorldRevision } = await load<typeof import('../../src/lib/world-engine/releases')>('/storyforge/src/lib/world-engine/releases.ts')
    const { executeProductProductionCommand } = await load<typeof import('../../src/lib/product-production/commands')>('/storyforge/src/lib/product-production/commands.ts')
    const ids: number[] = []
    for (const projectId of projectIds) {
      const { scope } = await resolveWorkspaceOwnership(projectId)
      const revision = await createWorldRevision({ scope, label: '制作的冻结来源' })
      const frozen = await publishWorldRevision(revision.id!)
      const created = await executeProductProductionCommand({ scope, command: {
        type: 'create-intent', commandId: 'mcp-test-production-intent-' + projectId, productionKey: 'mcp.production.' + projectId,
        productType: 'text-adventure', worldReleaseId: frozen.id, userText: '海边的故事',
      } })
      if (!created.ok) throw new Error(created.errorCode ?? 'Native product production fixture failed')
      ids.push(created.productionId)
    }
    return ids
  }, [source.projectId, other.projectId])
  await page.goto('./home/settings?project=' + source.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const catalog = await invoke(client, 'product_catalog_list')
    expect(catalog.result?.products).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: 'upper.text-adventure', sourcePolicy: 'world-release-required', enterable: true }),
    ]))
    const productions = await invoke(client, 'product_production_list', { productType: 'text-adventure' })
    expect(productions.result).toMatchObject({ productions: [{ productionId, title: '海边的故事', state: 'consulting', stateRevision: 0 }] })
    const detail = await invoke(client, 'product_production_get', { productionId })
    expect(detail.result).toMatchObject({
      productionId, state: 'consulting', brief: null, build: null,
      recentCommands: [{ type: 'create-intent', state: 'succeeded' }],
    })
    expect((await invoke(client, 'product_production_get', { productionId: otherProductionId })).state).toBe('not_available')
    expect((await invoke(client, 'product_release_list', { productType: 'text-adventure' })).result).toMatchObject({ releases: [] })
    const archive = { productionId, expectedStateRevision: 0, action: 'archive', requestKey: 'archive-native-mcp-production' }
    const requested = await invoke(client, 'product_production_control', archive)
    expect(requested.state).toBe('awaiting_author')
    expect((await invoke(client, 'product_production_get', { productionId })).result?.state).toBe('consulting')
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await expect(dialog.getByText('归档 · 状态修订 0', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const archived = await waitForOperation(client, requested.operationId!, 'committed')
    expect(archived.result).toMatchObject({ state: 'archived', stateRevision: 1, nativeCommandId: requested.operationId, action: 'archive' })
    expect(await invoke(client, 'product_production_control', archive)).toMatchObject({ state: 'committed', operationId: requested.operationId })
    expect((await invoke(client, 'product_production_control', { ...archive, action: 'restore', requestKey: 'stale-native-restore-production' })).state).toBe('conflict')
    const restore = await invoke(client, 'product_production_control', {
      ...archive, expectedStateRevision: 1, action: 'restore', requestKey: 'restore-native-mcp-production',
    })
    expect(restore.state).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const restored = await waitForOperation(client, restore.operationId!, 'committed')
    expect(restored.result).toMatchObject({ state: 'consulting', stateRevision: 2, action: 'restore' })
  } finally {
    await client.close()
  }
})

test('MCP compiles and saves the authorized native product Brief before creating any Build', async ({ page }) => {
  test.setTimeout(120_000)
  let productionRequests = 0
  await page.route('https://mcp-production.invalid/v1/chat/completions', async route => {
    productionRequests++
    await route.fulfill({ status: 400, json: { error: { message: 'Synthetic native provider rejection' } } })
  })
  await page.addInitScript(() => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({
      provider: 'custom', apiKey: 'mcp-production-synthetic', model: 'mcp-production-synthetic',
      baseUrl: 'https://mcp-production.invalid/v1', temperature: 0, maxTokens: 2000,
    }))
  })
  await installBrowserServiceCapacityFixtureV1(page, {
    provider: 'custom', baseUrl: 'https://mcp-production.invalid/v1', model: 'mcp-production-synthetic',
  }, 64000)
  await openHome(page)
  const own = await createFixture(page, 'world-engine', '雾港来源')
  const neighbor = await createFixture(page, 'world-engine', '邻域来源')
  const releases = await page.evaluate(async projectIds => {
    const moduleAt = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { resolveWorkspaceOwnership } = await moduleAt<typeof import('../../src/lib/workspace/ownership')>('/storyforge/src/lib/workspace/ownership.ts')
    const { createWorldRevision, publishWorldRevision } = await moduleAt<typeof import('../../src/lib/world-engine/releases')>('/storyforge/src/lib/world-engine/releases.ts')
    const { db } = await moduleAt<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const items = []
    for (const projectId of projectIds) {
      const { scope } = await resolveWorkspaceOwnership(projectId)
      if (projectId === projectIds[0]) await db.worldviews.add({
        projectId, worldId: scope.worldId, worldGroupId: null, worldOrigin: '港口粮船必须在春汛之前通过盐门。',
        createdAt: Date.now(), updatedAt: Date.now(),
      } as Parameters<typeof db.worldviews.add>[0])
      const revision = await createWorldRevision({ scope, label: '雾港冻结语义' })
      const release = await publishWorldRevision(revision.id!)
      items.push({ releaseId: release.id, releaseHash: release.contentHash })
    }
    return items
  }, [own.projectId, neighbor.projectId])
  await page.goto('./home/settings?project=' + own.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const productType = 'text-adventure'
    const origin = { ...releases[0], productType }
    expect((await invoke(client, 'product_production_source_list', { productType })).result?.choices).toMatchObject([
      { ...releases[0], purposeAllowed: true },
    ])
    expect(await invoke(client, 'product_production_consult', { ...releases[1], productType, requestKey: 'foreign-production-source' }))
      .toMatchObject({ state: 'not_available' })
    const consult = await invoke(client, 'product_production_consult', { ...origin, requestKey: 'exact-product-consult' })
    expect(consult).toMatchObject({ state: 'awaiting_author' })
    expect(consult.result).toBeUndefined()
    await approve()
    const options = await waitForOperation(client, consult.operationId!, 'completed')
    expect(options.result).toMatchObject({ worldContentHash: origin.releaseHash, sourcePurposeHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const source = JSON.parse((await readMcpAttachment(client, options.result?.attachment as McpTestAttachment)).toString())
    const suggestionKey = source.suggestions[0]?.suggestionKey
    const draft = { ...origin, title: '盐门救援', suggestionKey, sourceSelection: source.selectionDefaults[suggestionKey],
      setup: { product: productType, confirmDesign: true }, scale: 'scene', qualityProfile: 'prototype', visualLevel: 'none', audioLevel: 'none',
      playerRole: '值夜的渡船人', openingSituation: '春汛前需要找回运粮船。' }
    expect(await invoke(client, 'product_production_brief_preview', { ...draft, requestKey: 'wrong-product-setup', setup: { product: 'ttrpg', confirmDefaultMappings: true } }))
      .toMatchObject({ state: 'invalid_input' })
    const emptySelection = Object.fromEntries(Object.keys(draft.sourceSelection).map(key => [key, []]))
    expect(await invoke(client, 'product_production_brief_preview', { ...draft, requestKey: 'empty-production-source', sourceSelection: emptySelection }))
      .toMatchObject({ state: 'invalid_input' })
    const preview = await invoke(client, 'product_production_brief_preview', { ...draft, requestKey: 'compile-native-product-brief' })
    expect(preview).toMatchObject({ state: 'awaiting_author' })
    await expect(dialog.getByText('春汛前需要找回运粮船。', { exact: false })).toBeVisible()
    await approve()
    const reviewed = await waitForOperation(client, preview.operationId!, 'completed')
    const wire = JSON.parse((await readMcpAttachment(client, reviewed.result?.attachment as McpTestAttachment)).toString())
    expect(wire).toMatchObject({
      source: { worldReleaseId: origin.releaseId, worldContentHash: origin.releaseHash },
      intent: { productType, playerRole: draft.playerRole, openingSituation: draft.openingSituation },
    })
    expect((await invoke(client, 'product_production_list', { productType })).result?.productions).toEqual([])
    const saveArgs = { ...draft, previewHash: reviewed.result?.previewHash }
    expect(await invoke(client, 'product_production_brief_save', { ...saveArgs, title: '另一标题', requestKey: 'old-brief-preview-hash' }))
      .toMatchObject({ state: 'conflict' })
    const save = await invoke(client, 'product_production_brief_save', { ...saveArgs, requestKey: 'save-native-product-brief' })
    expect(save).toMatchObject({ state: 'awaiting_author' })
    await approve()
    const saved = await waitForOperation(client, save.operationId!, 'committed')
    expect(saved.result).toMatchObject({ briefRevision: 1, briefHash: reviewed.result?.briefHash,
      sourceWorldHash: origin.releaseHash, sourcePlanHash: expect.stringMatching(/^[a-f0-9]{64}$/), nativeCommandId: save.operationId })
    await simulateMcpReplyLoss(page, save.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: save.operationId })).toMatchObject({
      state: 'committed', result: { productionId: saved.result?.productionId, sourcePlanHash: saved.result?.sourcePlanHash },
    })
    const after = await invoke(client, 'product_production_get', { productionId: saved.result?.productionId })
    expect(after.result).toMatchObject({ build: null, brief: { state: 'draft', briefHash: saved.result?.briefHash,
      sourcePlanHash: saved.result?.sourcePlanHash } })
    expect((await invoke(client, 'world_release_list')).result?.releases).toMatchObject([releases[0]])

    const productionId = saved.result?.productionId
    const starting = { productionId, expectedStateRevision: saved.result?.stateRevision, briefHash: saved.result?.briefHash, sourcePlanHash: saved.result?.sourcePlanHash }
    expect((await invoke(client, 'product_production_start_preview', { productionId })).result).toMatchObject({
      ready: false, blockers: expect.arrayContaining(['workspace-automation-disabled']),
    })
    expect(await invoke(client, 'product_production_authorize', { ...starting, requestKey: 'product-authorize-disabled-workspace' }))
      .toMatchObject({ state: 'conflict' })
    await page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/workspace/works.ts'
      const { updateWorkspace } = await import(path) as typeof import('../../src/lib/workspace/works')
      await updateWorkspace(projectId, { productPlatformOptIns: { productProductionV3: true } })
    }, own.projectId)
    expect((await invoke(client, 'product_production_start_preview', { productionId })).result).toMatchObject({
      ready: true, blockers: [],
    })
    expect(await invoke(client, 'product_production_authorize', { ...starting, briefHash: '0'.repeat(64), requestKey: 'product-authorize-old-brief' }))
      .toMatchObject({ state: 'conflict' })
    const begin = await invoke(client, 'product_production_authorize', { ...starting, requestKey: 'product-authorize-native-start' })
    expect(begin).toMatchObject({ state: 'awaiting_author' })
    expect((await invoke(client, 'product_production_get', { productionId })).result?.build).toBeNull()
    await approve()
    const authorized = await waitForOperation(client, begin.operationId!, 'committed')
    expect(authorized.result).toMatchObject({
      verifiedBriefHash: starting.briefHash, sourcePlanHash: starting.sourcePlanHash, state: 'producing',
      confirmedBriefHash: expect.stringMatching(/^[a-f0-9]{64}$/), build: { state: 'authorized', buildId: expect.any(Number) },
    })
    await simulateMcpReplyLoss(page, begin.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: begin.operationId })).toMatchObject({
      state: 'committed', result: { confirmedBriefHash: authorized.result?.confirmedBriefHash, build: authorized.result?.build },
    })
    const buildId = (authorized.result?.build as { buildId: number }).buildId
    const execution = { productionId, buildId, briefHash: starting.briefHash, expectedStateRevision: authorized.result?.stateRevision }
    expect(await invoke(client, 'product_production_progress', { productionId, buildId })).toMatchObject({
      state: 'available', result: { buildId, buildStatus: 'authorized' },
    })
    expect(await invoke(client, 'product_production_run', { ...execution, expectedStateRevision: 0, requestKey: 'stale-production-execution' }))
      .toMatchObject({ state: 'conflict' })
    const run = await invoke(client, 'product_production_run', { ...execution, requestKey: 'execute-native-authorized-build' })
    expect(run.state).toBe('awaiting_author')
    expect(productionRequests).toBe(0)
    await approve()
    await expect.poll(async () => (await invoke(client, 'operation_get', { operationId: run.operationId })).state,
      { timeout: 45_000 }).toMatch(/^(completed|needs_verification)$/)
    const progress = await invoke(client, 'product_production_progress', { productionId, buildId })
    expect(progress.result).toMatchObject({ buildId, rootRunId: expect.any(Number), taskCount: expect.any(Number) })
    expect(progress.result?.buildStatus).not.toBe('authorized')
    expect(productionRequests).toBeGreaterThan(0)
  } finally {
    await client.close()
  }
})

test('MCP publishes the verified native product Build and exports its real release', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const [world, consultation, commands, acceptance] = await Promise.all([
      load<typeof import('../helpers/current-product-world')>('/storyforge/tests/helpers/current-product-world.ts'),
      load<typeof import('../../src/lib/product-production/consultation')>('/storyforge/src/lib/product-production/consultation.ts'),
      load<typeof import('../../src/lib/product-production/commands')>('/storyforge/src/lib/product-production/commands.ts'),
      load<typeof import('../helpers/current-product-production-acceptance-fixture')>('/storyforge/tests/helpers/current-product-production-acceptance-fixture.ts'),
    ])
    const { scope, release } = await world.seedCurrentProductWorld('雾港的原生发行')
    const { suggestions } = await consultation.suggestProductStartingPoints({ scope, worldReleaseId: release.id! })
    const brief = await consultation.draftProductProductionBriefV3({
      scope, worldReleaseId: release.id!, suggestionKey: suggestions[0].suggestionKey,
      productType: 'avg', scale: 'scene', visualLevel: 'none', audioLevel: 'none',
    })
    const created = await commands.executeProductProductionCommand({ scope, command: {
      type: 'create-intent', commandId: 'mcp-publish-fixture-intent', productionKey: 'mcp.publish.fixture',
      worldReleaseId: release.id!, productType: 'avg', userText: '雾港放映',
    } })
    const productionId = created.productionId
    const saved = await commands.executeProductProductionCommand({ scope, productionId, command: {
      type: 'save-brief-revision', commandId: 'mcp-publish-fixture-brief', expectedStateRevision: 0, parentRevision: null, brief,
    } })
    const start = await commands.executeProductProductionCommand({ scope, productionId, command: {
      type: 'authorize-start', commandId: 'mcp-publish-fixture-start', expectedStateRevision: 1, briefRevision: 1,
      briefHash: saved.result.briefHash, authorizationNonce: 'mcp-publish-fixture-author',
    } })
    if (!start.ok) throw new Error(start.errorCode ?? 'Could not authorize the fixture Build')
    const build = await acceptance.runCurrentProductProductionAcceptanceFixture({ scope, productionId })
    return { projectId: scope.projectId, productionId, buildId: build.buildId }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const { productionId, buildId } = fixture
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    expect(await invoke(client, 'product_production_release_preview', { productionId, buildId: buildId + 1 }))
      .toMatchObject({ state: 'not_available' })
    const preview = await invoke(client, 'product_production_release_preview', { productionId, buildId })
    expect(preview).toMatchObject({ state: 'available', result: {
      productType: 'avg', buildId, terminalReceiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), releaseVersion: 1,
    } })
    const publishArgs = { productionId, buildId, adoptionIntentHash: preview.result?.adoptionIntentHash,
      expectedPackageHash: preview.result?.packageHash, label: '雾港发行 · 本机' }
    expect(await invoke(client, 'product_production_publish', { ...publishArgs, expectedPackageHash: '0'.repeat(64), requestKey: 'stale-product-publication' }))
      .toMatchObject({ state: 'conflict' })
    const request = await invoke(client, 'product_production_publish', { ...publishArgs, requestKey: 'publish-native-exact-build' })
    expect(request.state).toBe('awaiting_author')
    await expect(dialog.getByText(publishArgs.label)).toBeVisible()
    expect((await invoke(client, 'product_release_list', { productType: 'avg' })).result?.releases).toEqual([])
    await approve()
    const committed = await waitForOperation(client, request.operationId!, 'committed')
    expect(committed.result).toMatchObject({ productType: 'avg', buildId, version: 1, label: publishArgs.label,
      releaseHash: expect.stringMatching(/^[a-f0-9]{64}$/), packageHash: publishArgs.expectedPackageHash })
    await simulateMcpReplyLoss(page, request.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: request.operationId })).toMatchObject({
      state: 'committed', result: committed.result,
    })
    const { releaseId, releaseHash } = committed.result!
    const exportRequest = await invoke(client, 'product_release_export', { releaseId, releaseHash, requestKey: 'export-native-published-game' })
    expect(exportRequest.state).toBe('awaiting_author')
    await approve()
    const exported = await waitForOperation(client, exportRequest.operationId!, 'completed')
    const original = JSON.parse((await readMcpAttachment(client, exported.result?.attachment as McpTestAttachment)).toString())
    expect(JSON.stringify(original)).toContain(publishArgs.expectedPackageHash)
    expect((await invoke(client, 'product_runtime_list')).result?.sessions).toEqual([])
    expect(await invoke(client, 'product_runtime_create', { releaseId, releaseHash: '0'.repeat(64),
      title: '遭拒绝的存档', requestKey: 'stale-native-runtime-release' })).toMatchObject({ state: 'conflict' })
    const create = await invoke(client, 'product_runtime_create', { releaseId, releaseHash,
      title: '雾港隔离存档', requestKey: 'create-native-published-runtime' })
    expect(create.state).toBe('awaiting_author')
    expect((await invoke(client, 'product_runtime_list')).result?.sessions).toEqual([])
    await approve()
    const instance = await waitForOperation(client, create.operationId!, 'committed')
    expect(instance.result).toMatchObject({
      kind: 'avg', status: 'active', title: '雾港隔离存档', source: { releaseId }, runtimeSourceHash: publishArgs.expectedPackageHash,
      sequence: expect.any(Number), stateHash: expect.stringMatching(/^[a-f0-9]{64}$/),
    })
    expect(await invoke(client, 'product_runtime_get', { sessionId: instance.result?.sessionId })).toMatchObject({
      state: 'available', result: instance.result,
    })
    await simulateMcpReplyLoss(page, create.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: create.operationId })).toMatchObject({
      state: 'committed', operationId: create.operationId, result: instance.result,
    })
    expect((await invoke(client, 'product_runtime_list')).result?.sessions).toMatchObject([{ sessionId: instance.result?.sessionId, source: { releaseId } }])
    const sessionId = instance.result?.sessionId
    const firstScreen = (await invoke(client, 'avg_player_view', { sessionId })).result!
    expect(firstScreen).toMatchObject({ runtimeSourceHash: publishArgs.expectedPackageHash, beat: { key: 'beat.opening', canAdvance: true }, choices: [] })
    const beat = (firstScreen.beat as { key: string; text: string }).key
    const head = { sessionId, baseSequence: firstScreen.baseSequence, baseStateHash: firstScreen.baseStateHash }
    expect(await invoke(client, 'avg_player_action', { ...head, action: { type: 'reach-beat', beatKey: 'hidden.beat' }, requestKey: 'skip-avg-beat-forbidden' }))
      .toMatchObject({ state: 'conflict' })
    const advance = await invoke(client, 'avg_player_action', { ...head, action: { type: 'reach-beat', beatKey: beat }, requestKey: 'advance-native-avg-beat' })
    expect(advance.state).toBe('awaiting_author')
    expect((await invoke(client, 'avg_player_view', { sessionId })).result?.baseSequence).toBe(head.baseSequence)
    await approve()
    const advanced = await waitForOperation(client, advance.operationId!, 'committed')
    expect(advanced.result).toMatchObject({ eventType: 'presentation.beat.reached', beat: null, choices: expect.any(Array) })
    const visible = ((advanced.result?.choices ?? []) as Array<{ key: string; available: boolean }>).find(choice => choice.available)
    expect(visible?.key).toEqual(expect.any(String))
    const choice = { type: 'choose', choiceKey: visible!.key }
    expect(await invoke(client, 'avg_player_action', { ...head, action: choice, requestKey: 'stale-avg-choice-head' })).toMatchObject({ state: 'conflict' })
    const select = await invoke(client, 'avg_player_action', {
      sessionId, baseStateHash: advanced.result?.baseStateHash, baseSequence: advanced.result?.baseSequence, action: choice, requestKey: 'choose-native-avg-branch',
    })
    await approve()
    const selected = await waitForOperation(client, select.operationId!, 'committed')
    expect(selected.result).toMatchObject({ eventType: 'narrative.choice.committed', runtimeSourceHash: publishArgs.expectedPackageHash })
    expect(selected.result?.scene).not.toEqual(firstScreen.scene)
    await simulateMcpReplyLoss(page, select.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: select.operationId })).toMatchObject({
      state: 'committed', result: { eventSequence: selected.result?.eventSequence, scene: selected.result?.scene },
    })
    const checkpoint = await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.productRuntimeCheckpoints.where('sessionId').equals(id).last()
    }, sessionId as number)
    expect(checkpoint?.name).toMatch(/^自动 · /)
  } finally {
    await client.close()
  }
})

test('MCP reads the immutable world outlet and its original evidence for the authorized world', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const source = await createFixture(page, 'world-engine', '授权的冻结世界')
  const foreign = await createFixture(page, 'world-engine', '隔离的冻结世界')
  const publish = (projectId: number) => page.evaluate(async id => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { resolveWorkspaceScope } = await load<typeof import('../../src/lib/workspace/ownership')>('/storyforge/src/lib/workspace/ownership.ts')
    const { useLocationStore } = await load<typeof import('../../src/stores/location')>('/storyforge/src/stores/location.ts')
    const { createWorldRevision, publishWorldRevision } = await load<typeof import('../../src/lib/world-engine/releases')>('/storyforge/src/lib/world-engine/releases.ts')
    const scope = await resolveWorkspaceScope(id)
    const locationId = await useLocationStore.getState().addLocation({
      projectId: id, name: '潮灯总站', parentId: null, tags: '[]',
      description: '旧航线封存原文。', significance: '潮汐航道', sortOrder: 0,
    })
    const revision = await createWorldRevision({ scope, label: '保留旧航线' })
    const frozen = await publishWorldRevision(revision.id!)
    await useLocationStore.getState().updateLocation(locationId, { description: '后续草稿另行编辑。' })
    return { releaseId: frozen.id!, releaseHash: frozen.contentHash }
  }, projectId)
  const release = await publish(source.projectId)
  const unrelated = await publish(foreign.projectId)
  await page.goto('./home/settings?project=' + source.projectId)
  const client = await connect(page, '授权读取当前工作区')
  try {
    const releases = await invoke(client, 'world_release_list')
    expect(releases.result?.releases).toMatchObject([{ ...release, label: '保留旧航线' }])
    expect((await invoke(client, 'world_release_describe', unrelated)).state).toBe('not_available')
    expect((await invoke(client, 'world_release_describe', { ...release, releaseHash: '0'.repeat(64) })).state).toBe('conflict')
    const description = await invoke(client, 'world_release_describe', release)
    expect(description.result?.identity).toMatchObject({ releaseHash: release.releaseHash })
    const search = await invoke(client, 'world_release_search', { ...release, query: '潮灯总站' })
    const found = (search.result?.items as { key: string; title: string }[]).find(item => item.title === '潮灯总站')
    expect(found).toBeDefined()
    const reread = await invoke(client, 'world_release_read', {
      ...release, resourceKey: found!.key, evidenceIndex: 0, requestKey: 'read-native-world-evidence',
    })
    expect(reread.state).toBe('awaiting_author')
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const outcome = await waitForOperation(client, reread.operationId!, 'completed')
    const attachment = outcome.result?.attachment as { id: string; size: number; sha256: string }
    const result = await invoke(client, 'attachment_read', { attachmentId: attachment.id, offset: 0, length: attachment.size })
    const content = Buffer.from(result.result?.data as string, 'base64')
    expect(content.toString('utf8')).toContain('旧航线封存原文。')
    expect(content.toString('utf8')).not.toContain('后续草稿另行编辑。')
    expect(createHash('sha256').update(content).digest('hex')).toBe(attachment.sha256)
  } finally {
    await client.close()
  }
})

test('MCP edits, adopts and rejects native Luniang candidates with chapter handoff', async ({ page }) => {
  test.setTimeout(90_000)
  const baseUrl = 'https://mcp-native-candidate.invalid/v1'
  const config = { provider: 'ollama' as const, baseUrl, model: 'isolated-candidate', temperature: 0, maxTokens: 8000, contextWindow: 100_000 }
  await page.addInitScript(config => localStorage.setItem('storyforge-ai-config', JSON.stringify(config)), config)
  await installBrowserServiceCapacityFixtureV1(page, config, 100_000)
  const draft = '雨停以后，邮差发现信箱里有一封来自自己的信。他推开值班室的门，将信放在灯下。'
    + '信上的日期还没有到来，他决定追查邮戳，却发现登记簿已经被人撕去一页。'.repeat(6)
  const character = { name: '独立候选修表师', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral', shortDescription: '在港口修表。' }
  const proseRequest = '只写第一章正文，邮差发现一封信。'
  const characterRequest = '创建一名港口修表师角色。'
  const requests: string[] = []
  await page.route(baseUrl + '/chat/completions', async route => {
    const messages = (route.request().postDataJSON().messages as { content: string }[]).map(message => message.content).join('\n')
    const planning = messages.includes('你只把用户目标拆成幕后领域任务')
    const request = planning ? messages.split('【本轮用户目标】').pop()! : messages
    const isProse = request.lastIndexOf(proseRequest) > request.lastIndexOf(characterRequest)
    const content = planning ? JSON.stringify({ summary: isProse ? '写第一章正文' : '创建修表师角色',
      tasks: [{ id: 'task', agentId: isProse ? 'prose' : 'character', instruction: isProse ? proseRequest : characterRequest, dependsOn: [] }] })
      : isProse ? draft : JSON.stringify(character)
    requests.push(planning ? 'plan' : isProse ? 'prose' : 'character')
    await route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 150, completion_tokens: 250, total_tokens: 400 } } })
  })
  await openHome(page)
  const fixture = await createFixture(page, 'independent-work', '炉娘候选验收')
  const { scope, outlineId } = await page.evaluate(async projectId => {
    const scopePath = '/storyforge/src/lib/workspace/scope.ts'
    const adoptionPath = '/storyforge/src/lib/registry/adopt.ts'
    const { resolveScope } = await import(scopePath) as typeof import('../../src/lib/workspace/scope')
    const { adopt } = await import(adoptionPath) as typeof import('../../src/lib/registry/adopt')
    const scope = await resolveScope({ projectId })
    const save = (data: Record<string, unknown>) => adopt({ scope, projectId, target: 'outlineNodes', mode: 'add', data })
    const volume = await save({ type: 'volume', title: '原生卷', summary: '收到来信。', parentId: null, order: 0 })
    const outline = await save({ type: 'chapter', title: '旧港来信', summary: '邮差发现一封来自未来的信。', parentId: volume.written[0].id, order: 0 })
    return { scope, outlineId: outline.written[0].id }
  }, fixture.projectId)
  const settings = './home/settings?project=' + scope.projectId
  await page.goto(settings)
  let client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const status = async () => (await invoke(client, 'longform_conversation_status')).result!
  const confirm = async (response: ToolResponse, label: string) => {
    expect(response.state, JSON.stringify(response)).toBe('awaiting_author')
    await dialog.getByRole('button', { name: label, exact: true }).click()
    return response.operationId!
  }
  const wait = async (operationId: string, state: string) => {
    let row: ToolResponse | undefined
    await expect.poll(async () => {
      row = await invoke(client, 'operation_get', { operationId })
      return !['awaiting_author', 'running'].includes(row.state)
    }, { timeout: 23_000 }).toBe(true)
    expect(row!.state, JSON.stringify(row)).toBe(state)
    return row!
  }
  const produce = async (request: string, key: string) => {
    const planned = await invoke(client, 'longform_conversation_send', { expectedRevision: (await status()).revision, request,
      requestKey: `${key}-ask-plan`, mode: { kind: 'plan' } })
    const proposal = await wait(await confirm(planned, '确认发送会谈请求'), 'completed')
    const started = await invoke(client, 'longform_conversation_start', { expectedRevision: (await status()).revision,
      proposalEventId: proposal.result?.proposalEventId, requestKey: `${key}-begin-plan` })
    const generated = await wait(await confirm(started, '确认计划并开始'), 'candidate_ready')
    const [saved] = generated.result?.candidates as { eventId: number }[]
    return { runId: generated.result?.runId as number, candidateEventId: saved.eventId }
  }
  const candidate = async (ref: object) => (await invoke(client, 'longform_candidate_get', ref)).result!
  const change = (ref: object, current: Record<string, unknown>, requestKey: string, decision: object) => invoke(client, 'longform_candidate_change', {
    ...ref, requestKey, candidateHash: current.candidateHash, expectedLastSequence: current.lastSequence, change: decision,
  })
  const formal = () => page.evaluate(async ({ projectId, outlineId }) => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    return { chapter: await db.chapters.where('outlineNodeId').equals(outlineId).first(),
      characterCount: await db.characters.where('projectId').equals(projectId).count() }
  }, { projectId: scope.projectId, outlineId })
  try {
    const ref = await produce(proseRequest, 'native-prose-candidate')
    const original = await candidate(ref)
    expect(original).toMatchObject({ state: 'awaiting_confirmation', allowed: ['edit', 'adopt', 'reject'] })
    const authorText = draft + '\n作者补充：邮差把裂开的封蜡收进怀表盖。'
    const editId = await confirm(await change(ref, original, 'edit-native-prose-candidate', { kind: 'edit', draft: authorText }), '确认保存候选修改')
    const edited = await wait(editId, 'completed')
    expect(edited.result?.candidateHash).not.toBe(original.candidateHash)
    expect((await formal()).chapter).toBeUndefined()
    await simulateMcpReplyLoss(page, editId)
    expect((await wait(editId, 'completed')).result).toEqual(edited.result)
    expect((await change(ref, original, 'reject-outdated-prose-adoption', { kind: 'adopt' })).state).toBe('conflict')
    await client.close()
    await page.goto(settings)
    client = await connect(page, '授权操作当前工作区')
    const reviewed = await candidate(ref)
    const rollback = await page.evaluate(async ({ scope, ref, candidateHash, expectedLastSequence, outlineId }) => {
      const adoptionPath = '/storyforge/src/lib/agent/run/master-adoption.ts'
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { commitMasterAgentCandidateAdoptionV1 } = await import(adoptionPath) as typeof import('../../src/lib/agent/run/master-adoption')
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      let sawUncommittedChapter = false
      try {
        await commitMasterAgentCandidateAdoptionV1({ ...ref, scope, external: { candidateHash, expectedLastSequence,
          operationFingerprint: 'test-revoked-after-formal-write', async assertCommitAuthority() {
            if (sawUncommittedChapter) throw new Error('author authorization revoked at commit')
          } } }, { async afterBusinessAdoption() {
          sawUncommittedChapter = !!await db.chapters.where('outlineNodeId').equals(outlineId).first()
        } })
      } catch (error) { return { sawUncommittedChapter, error: (error as Error).message } }
      return { sawUncommittedChapter, error: null }
    }, { scope, ref, outlineId, candidateHash: reviewed.candidateHash as string, expectedLastSequence: reviewed.lastSequence as number })
    expect(rollback).toEqual({ sawUncommittedChapter: true, error: 'author authorization revoked at commit' })
    expect((await formal()).chapter).toBeUndefined()
    expect(await candidate(ref)).toEqual(reviewed)
    const adoptId = await confirm(await change(ref, await candidate(ref), 'adopt-edited-native-prose', { kind: 'adopt' }), '确认采纳候选')
    const committed = await wait(adoptId, 'committed')
    expect(committed.result).toMatchObject({ state: 'succeeded', liveStateMatches: true, terminalReceiptHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      chapter: { chapterId: expect.any(Number), postAdoptionRun: { runId: expect.any(Number), parentReceiptHash: committed.result?.terminalReceiptHash } } })
    const chapter = (await formal()).chapter
    expect(chapter).toMatchObject({ workId: scope.workId, outlineNodeId: outlineId, content: expect.stringContaining('邮差把裂开的封蜡收进怀表盖。') })
    await simulateMcpReplyLoss(page, adoptId)
    expect((await wait(adoptId, 'committed')).result).toEqual(committed.result)
    expect(requests).toEqual(['plan', 'prose'])

    const rejectRef = await produce(characterRequest, 'native-rejected-character')
    const pending = await candidate(rejectRef)
    const rejectionId = await confirm(await change(rejectRef, pending, 'reject-native-character', { kind: 'reject', reason: '作者保留原人物计划。' }), '确认拒绝候选')
    const rejected = await wait(rejectionId, 'completed')
    expect(rejected.result).toMatchObject({ confirmation: 'reject', runState: 'cancelled' })
    await simulateMcpReplyLoss(page, rejectionId)
    expect((await wait(rejectionId, 'completed')).result).toEqual(rejected.result)
    expect(await formal()).toEqual({ chapter, characterCount: 0 })
    expect(requests).toEqual(['plan', 'prose', 'plan', 'character'])
  } finally { await client.close() }
})

test('MCP uses the native Luniang conversation and starts production only from the approved plan', async ({ page }) => {
  test.setTimeout(90_000)
  const baseUrl = 'https://mcp-native-conversation.invalid/v1'
  const config = { provider: 'ollama' as const, baseUrl, model: 'isolated-conversation', temperature: 0, maxTokens: 4000, contextWindow: 100_000 }
  await page.addInitScript(config => localStorage.setItem('storyforge-ai-config', JSON.stringify(config)), config)
  await installBrowserServiceCapacityFixtureV1(page, config, 100_000)
  const candidate = { name: '旧港修表师', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral',
    relationships: '帮助港口居民保存来信。', shortDescription: '用怀表记录邮轮抵港时间的修表师。' }
  const proposal = { summary: '先创建一名寻找旧信的主角，等待作者确认。',
    tasks: [{ id: 'hero', agentId: 'character', instruction: '创建一名寻找旧信的主角', dependsOn: [] }] }
  const requests: { phase: string; messages: string }[] = []
  let releaseLate!: () => void
  const held = new Promise<void>(resolve => { releaseLate = resolve })
  await page.route(baseUrl + '/chat/completions', async route => {
    const messages = (route.request().postDataJSON().messages as { content: string }[]).map(message => message.content).join('\n')
    const phase = messages.includes('本轮为自由讨论与试写') ? 'discussion' : messages.includes('你只把用户目标拆成幕后领域任务') ? 'planning' : 'production'
    requests.push({ phase, messages })
    const late = messages.includes('等我亲自停止这一轮')
    if (late) await held
    const content = phase === 'discussion' ? (late ? '迟到回复不可发布' : '让修表师先核对来信的日期。')
      : JSON.stringify(phase === 'planning' ? proposal : candidate)
    await route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 50, completion_tokens: 30, total_tokens: 80 } } }).catch(error => { if (!late) throw error })
  })
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '炉娘会谈验收作品')
  const other = await createFixture(page, 'independent-work', '炉娘会谈隔离作品')
  const settings = (projectId: number) => './home/settings?project=' + projectId
  await page.goto(settings(work.projectId))
  let client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const status = () => invoke(client, 'longform_conversation_status')
  const ask = (requestKey: string, request: string, revision: unknown, mode: object = { kind: 'plan' }) =>
    invoke(client, 'longform_conversation_send', { requestKey, expectedRevision: revision, request, mode })
  const confirm = async (operation: ToolResponse, button: string) => {
    expect(operation.state, JSON.stringify(operation)).toBe('awaiting_author')
    await dialog.getByRole('button', { name: button, exact: true }).click()
    return operation.operationId!
  }
  const wait = async (operationId: string, state: string) => {
    let row: ToolResponse | undefined
    await expect.poll(async () => {
      row = await invoke(client, 'operation_get', { operationId })
      return !['awaiting_author', 'running'].includes(row.state)
    }, { timeout: 15_000 }).toBe(true)
    expect(row!.state, JSON.stringify(row)).toBe(state)
    return row!
  }
  const chars = () => page.evaluate(async projectId => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    return db.characters.where('projectId').equals(projectId).count()
  }, work.projectId)
  try {
    const empty = (await status()).result!
    expect(empty).toMatchObject({ conversationId: null, events: [], pendingPlan: null })
    const first = await ask('send-native-conversation', '创建一名寻找旧信的主角。', empty.revision)
    expect(requests).toEqual([])
    const firstId = await confirm(first, '确认发送会谈请求')
    const planned = await wait(firstId, 'completed')
    expect(requests.map(row => row.phase)).toEqual(['planning'])
    const initial = (await status()).result!
    expect(initial).toMatchObject({ conversationId: expect.any(Number), pendingPlan: { eventId: planned.result?.proposalEventId, taskCount: 1 }, latestRunId: null })
    const originalPlanId = planned.result!.proposalEventId
    await simulateMcpReplyLoss(page, firstId)
    expect(await wait(firstId, 'completed')).toEqual(planned)
    expect(await chars()).toBe(0)

    const summary = await invoke(client, 'longform_conversation_summary', { expectedRevision: initial.revision,
      requestKey: 'save-native-conversation-summary', summary: '保留寻找旧信的方向，主人公在港口修表。' })
    await wait(await confirm(summary, '确认保存需求摘要'), 'completed')
    const summarized = (await status()).result!
    expect(summarized).toMatchObject({ conversationId: initial.conversationId, pendingPlan: null })
    expect((await invoke(client, 'longform_conversation_start', { requestKey: 'reject-stale-native-plan',
      expectedRevision: summarized.revision, proposalEventId: originalPlanId })).state).toBe('conflict')
    expect(requests).toHaveLength(1)

    const second = await ask('propose-native-plan-after-summary', '照摘要创建一名寻找旧信的主角。', summarized.revision)
    const ready = await wait(await confirm(second, '确认发送会谈请求'), 'completed')
    expect(requests[1].messages).toContain('保留寻找旧信的方向，主人公在港口修表。')
    expect(requests[1].messages).not.toContain('user: 创建一名寻找旧信的主角。')
    await client.close()
    await page.goto(settings(work.projectId))
    client = await connect(page, '授权操作当前工作区')
    const beforeStart = (await status()).result!
    const proposalEventId = ready.result?.proposalEventId
    expect(beforeStart).toMatchObject({ conversationId: initial.conversationId, pendingPlan: { eventId: proposalEventId } })
    const readPlan = await invoke(client, 'longform_conversation_read', { expectedRevision: beforeStart.revision, eventId: proposalEventId,
      requestKey: 'disclose-native-plan-event' })
    expect(readPlan.result?.attachment).toBeUndefined()
    const disclosed = await wait(await confirm(readPlan, '确认披露会谈原件'), 'completed')
    const file = await readMcpAttachment(client, disclosed.result?.attachment as unknown as McpTestAttachment)
    expect(JSON.parse(file.toString())).toMatchObject({ eventId: proposalEventId, kind: 'plan',
      payload: { plan: { summary: proposal.summary, tasks: [{ skillId: 'character.create' }] } } })

    const start = await invoke(client, 'longform_conversation_start', { expectedRevision: beforeStart.revision, proposalEventId,
      requestKey: 'start-author-approved-native-plan' })
    expect(requests.map(row => row.phase)).toEqual(['planning', 'planning'])
    const startId = await confirm(start, '确认计划并开始')
    const generated = await wait(startId, 'candidate_ready')
    expect(requests.map(row => row.phase)).toEqual(['planning', 'planning', 'production'])
    const runId = generated.result?.runId
    const run = (await invoke(client, 'longform_conversation_run', { runId })).result!
    expect(run).toMatchObject({ state: 'awaiting_confirmation', candidates: [{ eventId: expect.any(Number), runId }] })
    expect(await chars()).toBe(0)
    await simulateMcpReplyLoss(page, startId)
    expect(await wait(startId, 'candidate_ready')).toEqual(generated)

    const withCandidate = (await status()).result!
    const discussion = await ask('discuss-existing-native-candidate', '请建议修表师下一步行动，不保存。', withCandidate.revision, { kind: 'discussion', source: 'characters' })
    const discussed = await wait(await confirm(discussion, '确认发送会谈请求'), 'completed')
    expect(requests[3]).toMatchObject({ phase: 'discussion' })
    expect(requests[3].messages).toContain('未采纳候选')
    expect(requests[3].messages).toContain(candidate.name)
    expect(discussed.result?.proposalEventId).toBeNull()

    const last = (await status()).result!
    const waiting = await ask('wait-then-stop-native-dialogue', '等我亲自停止这一轮。', last.revision, { kind: 'discussion', source: 'none' })
    const waitingId = await confirm(waiting, '确认发送会谈请求')
    await expect.poll(() => requests.length).toBe(5)
    expect((await status()).result?.canStop).toBe(true)
    await wait(await confirm(await invoke(client, 'longform_conversation_stop', { requestKey: 'stop-live-native-discussion' }), '确认停止当前请求'), 'completed')
    await wait(waitingId, 'cancelled')
    releaseLate()
    const finished = (await status()).result!
    expect(finished).toMatchObject({ conversationId: initial.conversationId, canStop: false, pendingPlan: null, candidates: run.candidates })
    expect(requests).toHaveLength(5)
    expect(await chars()).toBe(0)

    await client.close()
    await page.goto(settings(other.projectId))
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'longform_conversation_run', { runId })).state).toBe('not_available')
    expect((await invoke(client, 'longform_conversation_read', { eventId: proposalEventId, expectedRevision: (await status()).result?.revision,
      requestKey: 'reject-other-work-conversation-event' })).state).toBe('not_available')

    const interrupted = await page.evaluate(async projectId => {
      const scopePath = '/storyforge/src/lib/workspace/scope.ts'
      const channelPath = '/storyforge/src/lib/agent/conversation-channel.ts'
      const runnerPath = '/storyforge/src/lib/agent/run/master-durable.ts'
      const { resolveScope } = await import(scopePath) as typeof import('../../src/lib/workspace/scope')
      const { getOrCreateAgentConversation } = await import(channelPath) as typeof import('../../src/lib/agent/conversation-channel')
      const { runDurableMasterAgentPlanV1 } = await import(runnerPath) as typeof import('../../src/lib/agent/run/master-durable')
      const scope = await resolveScope({ projectId })
      const worldGroupId = null
      const conversation = await getOrCreateAgentConversation({ scope, projectId, worldGroupId, purpose: 'master-authoring' })
      let runId: number | undefined
      await runDurableMasterAgentPlanV1({ scope, worldGroupId, conversationId: conversation.id, plan: {
        summary: '先后准备两个角色候选。', workflow: { version: 1, workflowId: 'conservative-sequential', reasonCodes: ['domain-ambiguous'] },
        tasks: [{ id: 'saved', agentId: 'character', skillId: 'character.create', instruction: '创建第一名候选角色。', dependsOn: [] },
          { id: 'remaining', agentId: 'character', skillId: 'character.create', instruction: '创建第二名候选角色。', dependsOn: [] }],
      }, onDurableBoundary(boundary) {
        if (boundary.type !== 'candidate.persisted') return
        runId = boundary.runId
        throw new Error('fixture interruption after saved candidate')
      } }).catch(error => {
        if (!(error instanceof Error) || error.message !== 'fixture interruption after saved candidate') throw error
      })
      return runId
    }, other.projectId)
    const restart = (await status()).result!
    expect(restart).toMatchObject({ resumableRunId: interrupted, candidates: [{ runId: interrupted }] })
    const originalRun = (await invoke(client, 'longform_conversation_run', { runId: interrupted })).result!
    expect(originalRun).toMatchObject({ state: 'paused' })
    expect(requests).toHaveLength(6)
    const resume = await invoke(client, 'longform_conversation_resume', { runId: interrupted, expectedRevision: restart.revision,
      expectedLastSequence: originalRun.lastSequence, requestKey: 'resume-native-conversation-after-saved-candidate' })
    const resumeId = await confirm(resume, '确认继续原执行')
    expect((await wait(resumeId, 'candidate_ready')).result).toMatchObject({ runId: interrupted, candidates: [expect.any(Object), expect.any(Object)] })
    expect(requests).toHaveLength(7)
    expect(requests[6].messages).toContain('创建第二名候选角色。')
  } finally { releaseLate(); await client.close() }
})

test('MCP pauses, resumes, discloses and adopts the native Luniang full-book draft', async ({ page }) => {
  test.setTimeout(95_000)
  const baseUrl = 'https://mcp-native-fullbook.invalid/v1'
  const config = { provider: 'ollama', baseUrl, model: 'full-book-fixture', temperature: 0, maxTokens: 12000, contextWindow: 100_000 }
  await page.addInitScript(config => localStorage.setItem('storyforge-ai-config', JSON.stringify(config)), config)
  await installBrowserServiceCapacityFixtureV1(page, config, 100_000)
  const replies = [bookFoundation, bookVolumeOutline(1), bookChapterOutline([1, 2]), prologue, bookMemory(prologue, 1), finale, bookMemory(finale, 2), bookFoundation]
  const requests: string[] = []
  let releaseFoundation!: () => void, releaseStopped!: () => void
  const foundationGate = new Promise<void>(resolve => { releaseFoundation = resolve })
  const stoppedGate = new Promise<void>(resolve => { releaseStopped = resolve })
  await page.route(baseUrl + '/chat/completions', async route => {
    const messages = route.request().postDataJSON().messages as { content: string }[]
    const index = requests.length
    requests.push(messages.map(message => message.content).join('\n'))
    if (index === 0) await foundationGate
    if (index === 7) await stoppedGate
    expect(replies[index]).toBeDefined()
    await route.fulfill({ json: { choices: [{ message: { content: replies[index] }, finish_reason: 'stop' }] } }).catch(error => {
      if (index !== 7) throw error
    })
  })
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const conversationsPath = '/storyforge/src/lib/agent/conversation-channel.ts'
    const adoptPath = '/storyforge/src/lib/registry/adopt.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { getOrCreateAgentConversation, appendAgentEvent } = await import(conversationsPath) as typeof import('../../src/lib/agent/conversation-channel')
    const { adopt } = await import(adoptPath) as typeof import('../../src/lib/registry/adopt')
    const { scope } = await createWorkspace({ name: '作者原书名', description: '已保存的作品', genres: [], status: 'drafting', targetWordCount: 300 }, {
      purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 原有作品\n这段正文由作者保存。',
    })
    await adopt({ scope, projectId: scope.projectId, target: 'worldviews', mode: 'replace', data: { worldOrigin: '作者原有的世界起源' } })
    const conversation = await getOrCreateAgentConversation({ scope, projectId: scope.projectId, purpose: 'master-authoring', worldGroupId: null })
    await appendAgentEvent({ scope, projectId: scope.projectId, conversationId: conversation.id!, kind: 'message', role: 'user', content: '保留预先约定的邮戳线索。' })
    return { scope, conversationId: conversation.id }
  })
  const other = await createFixture(page, 'independent-work', '另一部作品')
  const settings = (projectId: number) => './home/settings?project=' + projectId
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  await page.goto(settings(fixture.scope.projectId))
  let client = await connect(page, '授权操作当前工作区')
  const start = (requestKey: string) => invoke(client, 'longform_book_start', { requestKey, instruction: BOOK_IDEA, targetWords: 100, chapterWords: 50 })
  const get = (runId: unknown) => invoke(client, 'longform_book_get', { runId })
  const approve = async (pending: ToolResponse, button: string) => {
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await dialog.getByRole('button', { name: button, exact: true }).click()
    return pending.operationId!
  }
  const wait = async (operationId: string, state: string) => {
    let result: ToolResponse | undefined
    await expect.poll(async () => {
      result = await invoke(client, 'operation_get', { operationId })
      return !['awaiting_author', 'running'].includes(result.state)
    }, { timeout: 20_000 }).toBe(true)
    expect(result!.state, JSON.stringify(result)).toBe(state)
    return result!
  }
  const formal = () => page.evaluate(async ({ projectId, workId }) => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    return { work: await db.works.get(workId), chapters: await db.chapters.where('projectId').equals(projectId).and(chapter => chapter.workId === workId).sortBy('order'),
      world: (await db.worldviews.where('projectId').equals(projectId).toArray())[0],
      outlines: await db.detailedOutlines.where('projectId').equals(projectId).toArray(),
      characters: await db.characters.where('projectId').equals(projectId).toArray() }
  }, fixture.scope)
  try {
    const before = await formal()
    expect(before.chapters).toHaveLength(1)
    expect((await invoke(client, 'longform_book_list')).result).toMatchObject({ books: [], conversationId: fixture.conversationId,
      defaults: { targetWords: 1_000_000, chapterWords: 3000 } })
    const request = await start('native-fullbook-start')
    await expect(dialog).toContainText('全书目标字数 100')
    await expect(dialog).toContainText(config.model)
    expect(requests).toHaveLength(0)
    const startId = await approve(request, '确认开始写全书')
    await expect.poll(() => requests.length).toBe(1)
    expect(requests[0]).toContain(BOOK_IDEA)
    expect(requests[0]).toContain('保留预先约定的邮戳线索')
    const running = await invoke(client, 'operation_get', { operationId: startId })
    const runId = running.result?.runId as number
    expect(running.result).toMatchObject({ activeInWindow: true, runId: expect.any(Number), conversationId: fixture.conversationId })
    const pause = await invoke(client, 'longform_book_control', { runId, requestKey: 'fullbook-pause-after-foundation', control: { action: 'pause-after-step' } })
    await wait(await approve(pause, '确认全书任务操作'), 'completed')
    releaseFoundation()
    const paused = await wait(startId, 'completed')
    expect(paused.result).toMatchObject({ state: 'paused', completedChapters: 0 })
    expect(requests).toHaveLength(1)
    expect(await formal()).toEqual(before)

    await client.close()
    await page.goto(settings(fixture.scope.projectId))
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'longform_book_list')).result?.books).toMatchObject([{ id: runId, kind: 'book' }])
    const resumed = await invoke(client, 'longform_book_continue', { runId, expectedRevision: paused.result?.revision, requestKey: 'fullbook-continue' })
    const resumeId = await approve(resumed, '确认继续写全书')
    const ready = await wait(resumeId, 'candidate_ready')
    expect(ready.result).toMatchObject({ state: 'review', completedChapters: 2, volumeCount: 1,
      sections: [{ volume: null, state: 'completed' }, { volume: 1, state: 'awaiting_confirmation' }], candidateHash: expect.any(String) })
    expect(requests).toHaveLength(7)
    expect(requests[5]).toContain('第 1 章实际交接')
    expect(await formal()).toEqual(before)
    await simulateMcpReplyLoss(page, resumeId)
    expect(await wait(resumeId, 'candidate_ready')).toEqual(ready)
    const head = { runId, expectedRevision: ready.result?.revision }
    const status = (await get(runId)).result!
    const evidence = status.evidence as { kind: string; sectionRunId: number; stepId: string; attempt: number; contentHash: string }[]
    const original = evidence.find(item => item.kind === 'original' && item.stepId === 'longform-book.foundation')!
    const disclose = async (requestKey: string, part: object) => {
      const request = await invoke(client, 'longform_book_read', { ...head, requestKey, part })
      expect(request.result?.attachment).toBeUndefined()
      const result = await wait(await approve(request, '确认披露全书原件'), 'completed')
      return (await readMcpAttachment(client, result.result?.attachment as unknown as McpTestAttachment)).toString('utf8')
    }
    expect(JSON.parse(await disclose('fullbook-foundation-original', original)).raw).toBe(bookFoundation)
    const { sectionRunId, stepId } = evidence.find(item => item.kind === 'candidate' && item.stepId === 'longform-book.volume-outline')!
    expect(JSON.parse(await disclose('fullbook-outline-candidate', { kind: 'candidate', sectionRunId, stepId }))).toHaveLength(2)
    expect(await disclose('fullbook-native-manuscript', { kind: 'manuscript' })).toBe('第 1 章 未来的信\n\n' + prologue + '\n\n第 2 章 港口的预兆 2\n\n' + finale)
    expect((await invoke(client, 'longform_book_adopt', { ...head, candidateHash: '0'.repeat(64), requestKey: 'fullbook-wrong-candidate' })).state).toBe('conflict')
    const adoption = await invoke(client, 'longform_book_adopt', { ...head, candidateHash: ready.result?.candidateHash, requestKey: 'fullbook-adopt' })
    const adoptedId = await approve(adoption, '确认采纳全书')
    const adopted = await wait(adoptedId, 'committed')
    expect(adopted.result).toMatchObject({ state: 'adopted', receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), outcome: { kind: 'adopt',
      postStateHash: expect.stringMatching(/^[a-f0-9]{64}$/), volumes: [{ volumeId: expect.any(Number), chapters: [expect.any(Object), expect.any(Object)] }] } })
    const saved = await formal()
    expect(saved.chapters[0]).toEqual(before.chapters[0])
    expect(saved.chapters.slice(1)).toMatchObject([{ title: '未来的信', content: expect.stringContaining(prologue), continuityHandoff: expect.any(Object) },
      { title: '港口的预兆 2', content: expect.stringContaining(finale), continuityHandoff: expect.any(Object) }])
    expect(saved.work?.title).toBe('作者原书名')
    expect(saved.world?.worldOrigin).toBe('作者原有的世界起源')
    expect(saved.outlines).toHaveLength(2)
    expect(saved.characters).toHaveLength(2)
    await simulateMcpReplyLoss(page, adoptedId)
    expect(await wait(adoptedId, 'committed')).toEqual(adopted)

    const stoppedId = await approve(await start('fullbook-unknown-outcome'), '确认开始写全书')
    await expect.poll(() => requests.length).toBe(8)
    const stoppedRunId = (await invoke(client, 'operation_get', { operationId: stoppedId })).result?.runId
    const stop = await invoke(client, 'longform_book_control', { runId: stoppedRunId, requestKey: 'fullbook-stop-actual-request', control: { action: 'stop-current-request' } })
    await wait(await approve(stop, '确认全书任务操作'), 'completed')
    const stopped = await wait(stoppedId, 'needs_verification')
    const stale = await get(stoppedRunId)
    expect(stale.result).toMatchObject({ state: 'unresolved', activeInWindow: false })
    expect((await invoke(client, 'longform_book_continue', { runId: stoppedRunId, expectedRevision: stale.result?.revision, requestKey: 'fullbook-no-replay' })).state).toBe('conflict')
    const end = await invoke(client, 'longform_book_control', { runId: stoppedRunId, requestKey: 'fullbook-end-after-stop', control: { action: 'end', expectedRevision: stale.result?.revision } })
    const endId = await approve(end, '确认全书任务操作')
    const ended = await wait(endId, 'committed')
    expect(ended.result).toMatchObject({ state: 'ended', outcome: { kind: 'end' } })
    await simulateMcpReplyLoss(page, endId)
    expect(await wait(endId, 'committed')).toEqual(ended)
    expect(stopped.state).toBe('needs_verification')
    releaseStopped()
    expect(requests).toHaveLength(8)
    expect(await formal()).toEqual(saved)

    await client.close()
    await page.goto(settings(other.projectId))
    client = await connect(page, '授权操作当前工作区')
    expect((await get(runId)).state).toBe('not_available')
  } finally { releaseFoundation(); releaseStopped(); await client.close() }
})

test('MCP pauses, resumes, discloses and adopts the native one-click longform draft', async ({ page }) => {
  test.setTimeout(120_000)
  const base = 'https://mcp-native-draft.invalid/v1'
  const config = { provider: 'ollama', baseUrl: base, model: 'native-draft-model', temperature: 0, maxTokens: 4000, contextWindow: 100_000 }
  await page.addInitScript(config => localStorage.setItem('storyforge-ai-config', JSON.stringify(config)), config)
  await installBrowserServiceCapacityFixtureV1(page, config, 100_000)
  const first = '午夜，港口所有的钟都停在第十三响。季禾打开值班室的门，一封信正躺在她脚边。信纸写着她的名字，可邮戳的日期却在三天以后。她伸手去掏怀表，发现秒针正在倒走。灯塔亮起约好的三道短光。她决定赶在落潮前去码头。'
  const ending = '第一缕日光照到防波堤时，邮船顺着季禾留下的三道灯光驶过浓雾。船长站在最前面，手里拿着一只坏掉的表。她把信递给他，又指了指空白的落款。直到船长写下名字，镇上的时钟才重新向前走。邮船轻轻碰上木桩，终于回到了港里。'
  const outline = JSON.stringify([{ title: '停摆', summary: '收到未来的信。' }, { title: '回港', summary: '送回原来的信。' }])
  const responses = [outline, first, ending, outline]
  const requests: string[] = []
  let releasePlan!: () => void, releaseUnknown!: () => void
  const planGate = new Promise<void>(resolve => { releasePlan = resolve })
  const unknownGate = new Promise<void>(resolve => { releaseUnknown = resolve })
  await page.route(base + '/chat/completions', async route => {
    const messages = route.request().postDataJSON().messages as { content: string }[]
    const ordinal = requests.length
    requests.push(messages.map(message => message.content).join('\n'))
    if (ordinal === 0) await planGate
    if (ordinal === 3) await unknownGate
    await route.fulfill({ json: { choices: [{ message: { content: responses[ordinal] }, finish_reason: 'stop' }] } }).catch(cause => {
      if (ordinal !== 3) throw cause
    })
  })
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { getOrCreateAgentConversation, appendAgentEvent } = await load<typeof import('../../src/lib/agent/conversation-channel')>('/storyforge/src/lib/agent/conversation-channel.ts')
    const seed = (name: string) => createWorkspace({ name, description: '', genres: ['fantasy'], status: 'drafting', targetWordCount: 100_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 原有作品\n作者原来保存的正文。' })
    const { scope } = await seed('港口初稿 MCP')
    const other = (await seed('范围以外的港口')).scope
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, purpose: 'master-authoring', worldGroupId: null })
    await appendAgentEvent({ projectId: scope.projectId, scope, conversationId: conversation.id!, kind: 'message', role: 'user', content: '来自三天后的信是全书线索。' })
    return { scope, other, conversationId: conversation.id! }
  })
  const settings = './home/settings?project=' + fixture.scope.projectId
  await page.goto(settings)
  let client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = async (operation: ToolResponse, button: string) => {
    expect(operation.state, JSON.stringify(operation)).toBe('awaiting_author')
    await dialog.getByRole('button', { name: button, exact: true }).click()
    return operation.operationId!
  }
  const setModel = (model: string) => page.evaluate(async value => {
    const path = '/storyforge/src/stores/ai-config.ts'
    const { useAIConfigStore } = await import(path) as typeof import('../../src/stores/ai-config')
    useAIConfigStore.getState().setConfig({ model: value })
  }, model)
  const start = (requestKey: string) => invoke(client, 'longform_draft_start', { requestKey, chapterCount: 2, wordsPerChapter: 250, instruction: '用灯塔完成结局。' })
  const get = (runId: number) => invoke(client, 'longform_draft_get', { runId })
  const readChapters = () => page.evaluate(async scope => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    return db.chapters.where('projectId').equals(scope.projectId).toArray()
  }, fixture.scope)
  try {
    const [originalChapter] = await readChapters()
    expect(originalChapter.content).toContain('作者原来保存的正文')
    expect((await invoke(client, 'longform_draft_list')).result).toMatchObject({ conversationId: fixture.conversationId, drafts: [] })
    const outdated = await start('native-longform-stale-model')
    await expect(dialog).toContainText('native-draft-model')
    await setModel('new-unapproved-model')
    await waitForOperation(client, await approve(outdated, '确认开始写作'), 'conflict')
    expect(requests).toHaveLength(0)
    expect((await invoke(client, 'longform_draft_list')).result?.drafts).toEqual([])
    await setModel(config.model)

    const startId = await approve(await start('native-longform-model-start'), '确认开始写作')
    await expect.poll(() => requests.length).toBe(1)
    const running = await waitForOperation(client, startId, 'running')
    const runId = running.result?.runId as number
    expect(running.result).toMatchObject({ runId: expect.any(Number), activeInWindow: true, conversationId: fixture.conversationId })
    const pause = await invoke(client, 'longform_draft_control', { requestKey: 'native-longform-model-pause', runId,
      control: { action: 'pause-after-step', generation: running.result?.generation } })
    await waitForOperation(client, await approve(pause, '确认初稿任务操作'), 'completed')
    releasePlan()
    const paused = await waitForOperation(client, startId, 'completed')
    expect(paused.result).toMatchObject({ state: 'paused', readyCount: 0, chapterCount: 2 })
    expect(requests[0]).toContain('来自三天后的信是全书线索')
    expect(requests[0]).toContain('用灯塔完成结局')
    expect(await readChapters()).toHaveLength(1)

    await client.close()
    await page.goto(settings)
    client = await connect(page, '授权操作当前工作区')
    const resumed = await invoke(client, 'longform_draft_continue', { requestKey: 'native-longform-model-continue', runId,
      expectedLastSequence: (await get(runId)).result?.lastSequence })
    const resumeId = await approve(resumed, '确认继续写作')
    const ready = await waitForOperation(client, resumeId, 'candidate_ready')
    await simulateMcpReplyLoss(page, resumeId)
    expect(await waitForOperation(client, resumeId, 'candidate_ready')).toEqual(ready)
    const head = { runId, expectedLastSequence: ready.result?.lastSequence }
    expect(ready.result).toMatchObject({ state: 'review', readyCount: 2, candidateHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(requests).toHaveLength(3)
    expect(requests[2]).toContain(first)
    expect(await readChapters()).toHaveLength(1)
    const disclose = async (requestKey: string, part: object) => {
      const request = await invoke(client, 'longform_draft_read', { ...head, requestKey, part })
      const result = await waitForOperation(client, await approve(request, '确认披露初稿原件'), 'completed')
      return readMcpAttachment(client, result.result?.attachment as McpTestAttachment)
    }
    const raw = JSON.parse((await disclose('native-longform-model-original', { kind: 'original', chapter: 1, attempt: 1 })).toString('utf8'))
    expect(raw.raw).toBe(first)
    const exported = await disclose('native-longform-model-manuscript', { kind: 'manuscript' })
    expect(exported.toString('utf8')).toBe('第 1 章 停摆\n\n' + first + '\n\n第 2 章 回港\n\n' + ending)
    expect((await invoke(client, 'longform_draft_adopt', { ...head, requestKey: 'native-longform-wrong-candidate', candidateHash: '0'.repeat(64) })).state).toBe('conflict')
    const adoption = await invoke(client, 'longform_draft_adopt', { ...head, requestKey: 'native-longform-model-adopt', candidateHash: ready.result?.candidateHash })
    const adopted = await waitForOperation(client, await approve(adoption, '确认采纳为新卷'), 'committed')
    expect(adopted.result).toMatchObject({ state: 'adopted', outcome: { liveStateMatches: true,
      rows: { volumeId: expect.any(Number), chapters: [expect.any(Object), expect.any(Object)] }, receipt: { runId, receiptHash: expect.any(String) } } })
    const chapters = await readChapters()
    expect(chapters.find(row => row.id === originalChapter.id)).toEqual(originalChapter)
    expect(chapters.filter(row => row.id !== originalChapter.id).map(row => ({ title: row.title, body: row.content }))).toEqual([
      { title: '停摆', body: expect.stringContaining(first) }, { title: '回港', body: expect.stringContaining(ending) },
    ])
    await simulateMcpReplyLoss(page, adoption.operationId!)
    expect(await waitForOperation(client, adoption.operationId!, 'committed')).toEqual(adopted)
    const leakedOperationIds = await page.evaluate(async ({ projectId, operationIds }) => {
      const path = '/storyforge/src/lib/export/json-export.ts'
      const { exportProjectJSON } = await import(path) as typeof import('../../src/lib/export/json-export')
      const serialized = JSON.stringify(await exportProjectJSON(projectId))
      return operationIds.filter(id => serialized.includes(id))
    }, { projectId: fixture.scope.projectId, operationIds: [startId, resumeId, adoption.operationId!] })
    expect(leakedOperationIds).toEqual([])

    const stopId = await approve(await start('native-longform-model-unknown'), '确认开始写作')
    await expect.poll(() => requests.length).toBe(4)
    const inflight = await waitForOperation(client, stopId, 'running')
    const unknownRunId = inflight.result?.runId as number
    const stop = await invoke(client, 'longform_draft_control', { requestKey: 'native-longform-stop-current', runId: unknownRunId,
      control: { action: 'stop-current-request', generation: inflight.result?.generation } })
    await waitForOperation(client, await approve(stop, '确认初稿任务操作'), 'completed')
    const unknown = await waitForOperation(client, stopId, 'needs_verification')
    releaseUnknown()
    expect(unknown.result).toMatchObject({ state: 'unresolved', readyCount: 0 })
    await expect.poll(async () => (await get(unknownRunId)).result?.activeInWindow).toBe(false)
    expect((await invoke(client, 'longform_draft_continue', { requestKey: 'native-longform-must-not-repeat', runId: unknownRunId,
      expectedLastSequence: unknown.result?.lastSequence })).state).toBe('conflict')
    const end = await invoke(client, 'longform_draft_control', { requestKey: 'native-longform-end-unknown', runId: unknownRunId,
      control: { action: 'end', expectedLastSequence: unknown.result?.lastSequence } })
    expect((await waitForOperation(client, await approve(end, '确认初稿任务操作'), 'committed')).result).toMatchObject({ state: 'ended' })
    expect(requests).toHaveLength(4)

    await client.close()
    await page.goto('./home/settings?project=' + fixture.other.projectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await get(runId)).state).toBe('not_available')
  } finally {
    releasePlan()
    releaseUnknown()
    await client.close()
  }
})

test('MCP protects native work and workspace deletion and recovers the committed receipt', async ({ page }) => {
  test.setTimeout(90_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { createWorldWork } = await load<typeof import('../../src/lib/workspace/works')>('/storyforge/src/lib/workspace/works.ts')
    const { useNoteStore } = await load<typeof import('../../src/stores/note')>('/storyforge/src/stores/note.ts')
    const create = () => createWorkspace({ name: '同名的纸灯城', description: '', genres: [], status: 'drafting', targetWordCount: 8_000 },
      { purpose: 'world-engine', kind: 'novel', novelProfile: 'long' })
    const owned = await create()
    const foreign = await create()
    const sibling = await createWorldWork(owned.scope.projectId, { title: '保留的第二部作品' })
    const note = (content: string, scope: typeof owned.scope) => useNoteStore.getState().addNote(scope.projectId, content, undefined, 'yellow', scope)
    return { owned: owned.scope, foreign: foreign.scope, uid: owned.project.workspaceUid, siblingId: sibling.id!,
      workNoteId: await note('将随作者确认的作品删除', owned.scope),
      siblingNoteId: await note('另一作者作品记录', { ...owned.scope, workId: sibling.id! }),
      foreignNoteId: await note('同名项目的独立原件', foreign.scope) }
  })
  const settings = './home/settings?project=' + fixture.owned.projectId
  await page.goto(settings)
  const ordinary = await connect(page, '授权操作当前工作区')
  expect((await ordinary.listTools()).tools.map(tool => tool.name)).not.toContain('storyforge_workspace_delete')
  await page.getByRole('button', { name: '撤销连接', exact: true }).click()
  await ordinary.close()
  let client = await connect(page, '授权删除当前工作区或其中作品')
  const work = { kind: 'work', workId: fixture.owned.workId }
  const workspace = { kind: 'workspace' }
  const preview = (target: object) => invoke(client, 'workspace_deletion_preview', { target })
  const request = (target: object, requestKey: string, expectedRevision: unknown) => ({ target, requestKey, expectedRevision })
  const start = (input: ReturnType<typeof request>) => invoke(client, 'workspace_delete', input)
  const openBackupOptions = async (operation: ToolResponse) => {
    expect(operation.state, JSON.stringify(operation)).toBe('awaiting_author')
    const approval = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await expect(approval).toContainText(fixture.uid)
    await approval.getByRole('button', { name: '查看备份选项', exact: true }).click()
    await page.getByRole('dialog', { name: /危险操作:删除/ }).getByRole('button', { name: '继续', exact: true }).click()
    return page.getByRole('dialog', { name: /是否立即下载备份/ })
  }
  const nativeState = () => page.evaluate(async target => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    return { project: await db.projects.get(target.owned.projectId), world: await db.worlds.get(target.owned.worldId),
      work: await db.works.get(target.owned.workId), sibling: await db.works.get(target.siblingId),
      workNote: await db.notes.get(target.workNoteId), siblingNote: await db.notes.get(target.siblingNoteId),
      foreignProject: await db.projects.get(target.foreign.projectId), foreignNote: await db.notes.get(target.foreignNoteId),
      nativeReceipts: await db.workspaceDeletionReceipts.count() }
  }, fixture)
  try {
    const cross = await preview({ kind: 'work', workId: fixture.foreign.workId })
    expect(cross.state).toBe('not_available')
    expect(await preview({ kind: 'work', workId: 99_999 })).toEqual(cross)
    const initial = await preview(work)
    expect(initial.result).toMatchObject({ workspaceUid: fixture.uid, target: work, deleted: 'work', affectedWorks: 1, affectedWorlds: 0 })
    const cancelled = await start(request(work, 'native-delete-work-cancel', initial.result?.revision))
    await (await openBackupOptions(cancelled)).getByRole('button', { name: '关闭', exact: true }).click()
    await waitForOperation(client, cancelled.operationId!, 'cancelled')
    expect((await nativeState()).workNote?.content).toBe('将随作者确认的作品删除')

    const stale = await start(request(work, 'native-delete-work-stale', initial.result?.revision))
    const staleOptions = await openBackupOptions(stale)
    await page.evaluate(async ({ workNoteId, owned }) => {
      const path = '/storyforge/src/stores/note.ts'
      const { useNoteStore } = await import(path) as typeof import('../../src/stores/note')
      await useNoteStore.getState().updateNote(workNoteId, { content: '作者确认前保存的新稿' }, { scope: owned })
    }, fixture)
    await staleOptions.getByRole('button', { name: '不备份，继续', exact: true }).click()
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect((await nativeState()).workNote?.content).toBe('作者确认前保存的新稿')
    expect((await nativeState()).nativeReceipts).toBe(0)

    const current = await preview(work)
    expect(current.result?.revision).not.toBe(initial.result?.revision)
    const removeWork = await start(request(work, 'native-delete-work-confirm', current.result?.revision))
    await (await openBackupOptions(removeWork)).getByRole('button', { name: '不备份，继续', exact: true }).click()
    expect((await waitForOperation(client, removeWork.operationId!, 'committed')).result).toMatchObject({ target: work, deleted: 'work',
      activeWorkId: fixture.siblingId, backup: { decision: 'confirmed-without-backup' } })
    const afterWork = await nativeState()
    expect(afterWork.work).toBeUndefined(); expect(afterWork.workNote).toBeUndefined()
    expect(afterWork.world?.id).toBe(fixture.owned.worldId)
    expect(afterWork.siblingNote?.content).toBe('另一作者作品记录')
    expect(afterWork.project?.activeWorkId).toBe(fixture.siblingId)
    expect((await preview({ kind: 'work', workId: fixture.siblingId })).state).toBe('conflict')

    const whole = await preview(workspace)
    expect(whole.result).toMatchObject({ workspaceUid: fixture.uid, deleted: 'workspace', affectedWorlds: 1, affectedWorks: 1 })
    const wholeInput = request(workspace, 'native-delete-workspace-confirm', whole.result?.revision)
    const removeWorkspace = await start(wholeInput)
    const wholeOptions = await openBackupOptions(removeWorkspace)
    const download = page.waitForEvent('download')
    await wholeOptions.getByRole('button', { name: '立即备份', exact: true }).click()
    const file = await download
    const bytes = await readFile((await file.path())!)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const exported = JSON.parse(bytes.toString('utf8'))
    expect(exported).toMatchObject({ project: { workspaceUid: fixture.uid }, works: [expect.objectContaining({ title: '保留的第二部作品' })] })
    expect(exported.notes).toEqual(expect.arrayContaining([expect.objectContaining({ content: '另一作者作品记录' })]))
    expect(exported).not.toHaveProperty('workspaceDeletionReceipts')
    const final = await waitForOperation(client, removeWorkspace.operationId!, 'committed')
    expect(final.result).toMatchObject({ workspaceUid: fixture.uid, target: workspace, deleted: 'workspace', activeWorkId: null,
      backup: { decision: 'downloaded', sourceSha256: sha256, size: bytes.length } })
    const afterWorkspace = await nativeState()
    expect(afterWorkspace.project).toBeUndefined(); expect(afterWorkspace.world).toBeUndefined()
    expect(afterWorkspace.sibling).toBeUndefined(); expect(afterWorkspace.siblingNote).toBeUndefined()
    expect(afterWorkspace.foreignProject?.id).toBe(fixture.foreign.projectId)
    expect(afterWorkspace.foreignNote?.content).toBe('同名项目的独立原件')
    expect(afterWorkspace.nativeReceipts).toBe(2)
    await simulateMcpReplyLoss(page, removeWorkspace.operationId!)
    expect(await start(wholeInput)).toEqual(final)
    expect((await preview(workspace)).state).toBe('not_available')

    await client.close()
    await page.goto('./home/settings?project=' + fixture.foreign.projectId)
    client = await connect(page, '授权删除当前工作区或其中作品')
    expect((await invoke(client, 'workspace_deletion_receipt', { operationId: removeWorkspace.operationId })).state).toBe('not_available')
    await client.close()
    await page.goto('./home/settings')
    client = await connect(page, '授权浏览本机作品列表')
    expect(await invoke(client, 'workspace_deletion_receipt', { operationId: removeWorkspace.operationId })).toEqual(final)
  } finally {
    await client.close()
  }
})

test('MCP expands the same short novel after a native backup and hands access to its longform scope', async ({ page }) => {
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { readShortNovelProductionV1 } = await load<typeof import('../../src/lib/short-novel/service')>('/storyforge/src/lib/short-novel/service.ts')
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { scope, project, work } = await createWorkspace({ name: '等待扩写的短篇', description: '', genres: ['fantasy'], status: 'drafting', targetWordCount: 5_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'short', initialChapterContent: '第一稿，灯尚未熄灭。' })
    const production = (await readShortNovelProductionV1(scope))!
    const chapter = (await db.chapters.where('projectId').equals(scope.projectId).and(row => row.workId === scope.workId).first())!
    return { ...scope, workspaceUid: project.workspaceUid, workCode: work.code, productionId: production.id, chapterId: chapter.id! }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  let client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '备份并扩写', exact: true }).click()
    const original = await invoke(client, 'short_novel_expansion_preview')
    expect(original.result).toMatchObject({ workId: fixture.workId, targetWordCount: 100_000, previousTargetWordCount: 5_000,
      productionId: fixture.productionId, chapters: 3 })
    const stale = await invoke(client, 'short_novel_expand', { requestKey: 'stale-native-short-expansion', expectedRevision: original.result?.revision })
    expect(stale.state).toBe('awaiting_author')
    const currentText = '<p>作者保留的新稿，塔顶的灯已经熄灭。</p>'
    await page.evaluate(async ({ chapterId, currentText }) => {
      const path = '/storyforge/src/stores/chapter.ts'
      const { useChapterStore } = await import(path) as typeof import('../../src/stores/chapter')
      await useChapterStore.getState().updateChapter(chapterId, { content: currentText })
    }, { chapterId: fixture.chapterId, currentText })
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const current = await invoke(client, 'short_novel_expansion_preview')
    expect(current.result?.manuscriptHash).not.toBe(original.result?.manuscriptHash)
    const input = { requestKey: 'expand-native-short-novel', expectedRevision: current.result?.revision }
    const start = await invoke(client, 'short_novel_expand', input)
    expect(start.state).toBe('awaiting_author')
    await expect(dialog).toContainText('等待扩写的短篇')
    const download = page.waitForEvent('download')
    await approve()
    const exported = await download
    expect(exported.suggestedFilename()).toBe('等待扩写的短篇-短篇转换前备份.json')
    const bytes = await readFile((await exported.path())!)
    const backupSha256 = createHash('sha256').update(bytes).digest('hex')
    const backup = JSON.parse(bytes.toString('utf8'))
    expect(backup).toMatchObject({ project: { workspaceUid: fixture.workspaceUid },
      works: [expect.objectContaining({ code: fixture.workCode, novelProfile: 'short' })],
      chapters: expect.arrayContaining([expect.objectContaining({ content: currentText })]) })
    let settled: ToolResponse | undefined
    await expect.poll(async () => {
      settled = await invoke(client, 'operation_get', { operationId: start.operationId })
      return settled
    }, { timeout: 10_000 }).toMatchObject({ state: 'committed' })
    expect(settled).toBeDefined()
    await expect(page).toHaveURL(/workspace\/\d+\?module=info/)
    expect(settled!.result).toMatchObject({ workId: fixture.workId, profile: 'long', targetWordCount: 100_000, backupSha256,
      productionId: fixture.productionId, manuscriptHash: current.result?.manuscriptHash, snapshotId: expect.any(Number) })
    expect((await invoke(client, 'workspace_get')).state).toBe('not_available')
    expect(await invoke(client, 'short_novel_expand', input)).toEqual(settled)
    await simulateMcpReplyLoss(page, start.operationId!)
    expect(await waitForOperation(client, start.operationId!, 'committed')).toEqual(settled)

    const actual = await page.evaluate(async ({ workId, chapterId, productionId, snapshotId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return { work: await db.works.get(workId), chapter: await db.chapters.get(chapterId),
        production: await db.shortNovelProductions.get(productionId), snapshot: await db.snapshots.get(snapshotId) }
    }, { workId: fixture.workId, chapterId: fixture.chapterId, productionId: fixture.productionId, snapshotId: settled!.result?.snapshotId as number })
    expect(actual.work).toMatchObject({ id: fixture.workId, code: fixture.workCode, novelProfile: 'long', targetWordCount: 100_000 })
    expect(actual.chapter).toMatchObject({ id: fixture.chapterId, workId: fixture.workId, content: currentText })
    expect(actual.production?.expandedFromShort).toMatchObject({ targetWordCount: 5_000, productionRevision: settled!.result?.productionRevision })
    expect(actual.snapshot?.data).toBe(bytes.toString('utf8'))
    await client.close()
    await page.goto('./home/settings?project=' + fixture.projectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'workspace_get')).result).toMatchObject({ projectId: fixture.projectId, work: { id: fixture.workId } })
    expect(await waitForOperation(client, start.operationId!, 'committed')).toEqual(settled)
  } finally { await client.close() }
})

test('MCP creates a native short-fiction workspace from a fresh library after author confirmation', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  let client = await connect(page, '授权创建新工作区')
  try {
    const args = { requestKey: 'create-short-fiction-1', product: 'short-novel', title: 'MCP 落日短篇', targetWordCount: 8000 }
    const created = await invoke(client, 'workspace_create', args)
    expect(created.state).toBe('awaiting_author')
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await expect(dialog.getByText(args.title, { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const finalized = await waitForOperation(client, created.operationId!, 'committed')
    const result = finalized.result?.workspace as { projectId: number; work: { id: number; title: string } }
    expect(result.work.title).toBe(args.title)
    expect(finalized.result?.path).toBe('/short/intent?project=' + result.projectId)
    expect(await invoke(client, 'workspace_create', { ...args, title: '不可复用相同请求键' })).toMatchObject({ state: 'conflict' })
    expect(await invoke(client, 'workspace_create', args)).toMatchObject({ state: 'committed', operationId: created.operationId })
    const createdRows = await page.evaluate(async ({ projectId, work }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return {
        projects: await db.projects.count(),
        chapters: await db.chapters.where('projectId').equals(projectId).count(),
        shortProduction: await db.shortNovelProductions.where('workId').equals(work.id).count(),
      }
    }, result)
    expect(createdRows).toMatchObject({ projects: 1, shortProduction: 1 })
    expect(createdRows.chapters).toBeGreaterThan(0)
    await client.close()
    await page.goto('./home/settings?project=' + result.projectId)
    client = await connect(page, '授权操作当前工作区')
    const readiness = await invoke(client, 'short_novel_release_preview')
    expect(readiness.result).toMatchObject({
      ready: false, phase: 'intent', blockers: expect.arrayContaining(['创作 Brief 尚未确认']),
      previewHash: expect.stringMatching(/^[0-9a-f]{64}$/),
    })
    expect((await invoke(client, 'short_novel_release_publish', {
      requestKey: 'reject-unreviewed-short-novel', previewHash: readiness.result?.previewHash,
    })).state).toBe('conflict')
    expect((await invoke(client, 'work_release_list')).result?.releases).toEqual([])
  } finally {
    await client.close()
  }
})

test('MCP creates screenplay, comic and motion adaptations from exact approved novel source ranges', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const data = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    async function create(name: string) {
      return (await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 5000 }, {
        purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 石阶\n雾从石阶漫上来。\n\n第二章 河灯\n船人把灯举过头顶。',
      })).scope
    }
    const source = await create('剧本漫画和漫剧的原作')
    const other = await create('连接范围之外的小说')
    const otherChapterId = (await db.chapters.where('projectId').equals(other.projectId).first())!.id
    return { source, otherChapterId }
  })
  await page.goto('./home/settings?project=' + data.source.projectId)
  const author = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  let screenplayId: number | undefined
  let sourceChapterId = 0
  const replacement = '作者保存的新段落在码头前停住。'
  try {
    const options = await invoke(author, 'adaptation_source_options', { kind: 'chapters' })
    const chapters = options.result?.items as { id: number; title: string }[]
    expect(chapters).toHaveLength(2)
    sourceChapterId = chapters[0].id
    const preview = (chapterId: number) => invoke(author, 'adaptation_source_preview', { selection: { mode: 'chapters', chapterIds: [chapterId] } })
    expect((await preview(data.otherChapterId!)).state).toBe('not_available')
    const selected = await preview(sourceChapterId)
    expect(selected.result).toMatchObject({ writtenChapterCount: 1, coverage: 'full-text', sourceHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const selection = { mode: 'chapters', chapterIds: [sourceChapterId] }
    const stale = await invoke(author, 'adaptation_create', {
      requestKey: 'adaptation-stale-novel', title: '旧原文请求', target: { medium: 'screenplay' }, sourceHash: selected.result?.sourceHash, selection,
    })
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async ({ sourceChapterId, replacement }) => {
      const url = '/storyforge/src/stores/chapter.ts'
      const { useChapterStore } = await import(url) as typeof import('../../src/stores/chapter')
      await useChapterStore.getState().updateChapter(sourceChapterId, { content: '<p>' + replacement + '</p>' })
    }, { sourceChapterId, replacement })
    await approve()
    await waitForOperation(author, stale.operationId!, 'conflict')
    const current = await preview(sourceChapterId)
    expect(current.result?.sourceHash).not.toBe(selected.result?.sourceHash)

    const cases = [
      { title: '石阶剧集', target: { medium: 'screenplay', format: 'series', episodeCount: 2, targetMinutesPerEpisode: 30 },
        settings: { format: 'series', episodeCount: 2, targetMinutesPerEpisode: 30 }, path: '/script/source' },
      { title: '河灯漫画', target: { medium: 'comic', readingDirection: 'rtl', targetPagesPerChapter: 6 },
        settings: { readingDirection: 'rtl', targetPagesPerChapter: 6 }, path: '/comic/source' },
      { title: '雾港漫剧', target: { medium: 'motion-drama', episodeCount: 4, aspectRatio: '16:9' },
        settings: { episodeCount: 4, aspectRatio: '16:9' }, path: '/motion/source' },
    ]
    for (const item of cases) {
      const input = { requestKey: 'adaptation-exact-' + item.target.medium, title: item.title, target: item.target,
        sourceHash: current.result?.sourceHash, selection }
      const operation = await invoke(author, 'adaptation_create', input)
      expect(operation.state).toBe('awaiting_author')
      await expect(dialog.getByText(item.title, { exact: false })).toBeVisible()
      await approve()
      const result = await waitForOperation(author, operation.operationId!, 'committed')
      expect(result.result).toMatchObject({
        medium: item.target.medium, title: item.title, state: 'source-frozen', sourceWorkId: data.source.workId,
        targetSpec: item.settings, manifestVersion: 1, path: item.path + '?work=' + result.result?.workId,
      })
      expect(await invoke(author, 'adaptation_create', input)).toMatchObject({ operationId: operation.operationId, state: 'committed' })
      expect((await invoke(author, 'workspace_get')).result).toMatchObject({ work: { id: data.source.workId, kind: 'novel' } })
      if (item.target.medium === 'screenplay') screenplayId = result.result?.workId as number
    }
    expect(screenplayId).toBeGreaterThan(0)
  } finally {
    await author.close()
  }

  await page.goto('./script/settings?work=' + screenplayId)
  const reader = await connect(page, '授权读取当前工作区')
  try {
    const state = await invoke(reader, 'adaptation_get')
    expect(state.result).toMatchObject({ workId: screenplayId, sourceWorkId: data.source.workId,
      manifestVersion: 1, state: 'source-frozen' })
    const units = state.result?.sourceUnits as { sourceUnitKey: string; sourceKind: string; label: string }[]
    const chapterUnits = units.filter(unit => unit.sourceKind === 'chapter')
    expect(chapterUnits).toHaveLength(1)
    expect(chapterUnits[0].label).toContain('石阶')
    const args = { manifestVersion: state.result?.manifestVersion, manifestHash: state.result?.manifestHash,
      sourceUnitKeys: [chapterUnits[0].sourceUnitKey] }
    const read = await invoke(reader, 'adaptation_source_read', { ...args, requestKey: 'adaptation-source-proof' })
    expect(read.state).toBe('awaiting_author')
    expect(read.result).toBeUndefined()
    await approve()
    const confirmed = await waitForOperation(reader, read.operationId!, 'completed')
    const bytes = await readMcpAttachment(reader, confirmed.result?.attachment as McpTestAttachment)
    expect(JSON.parse(bytes.toString())).toMatchObject({ sourceManifestHash: args.manifestHash,
      units: [{ sourceUnitKey: chapterUnits[0].sourceUnitKey, content: '章节：' + chapterUnits[0].label + '\n正文：\n' + replacement }] })

    const changed = await invoke(reader, 'adaptation_source_read', { ...args, requestKey: 'adaptation-source-changed' })
    await page.evaluate(async id => {
      const url = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(url) as typeof import('../../src/lib/db/schema')
      await db.chapters.update(id, { content: '<p>后续修订，已经与封存证据不同。</p>', updatedAt: Date.now() })
    }, sourceChapterId)
    await approve()
    await waitForOperation(reader, changed.operationId!, 'conflict')
  } finally { await reader.close() }
})

test('MCP uses the original screenplay pipeline from frozen source through two reviews and native publication', async ({ page }) => {
  test.setTimeout(240_000)
  const baseUrl = 'https://screenplay-mcp.invalid/v1'
  const model = 'screenplay-mcp-test'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'screenplay-mcp-fixture',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  let modelBody: unknown
  let calls = 0
  const revisedLine = '广播倒数。林岚挡住车门，又收回手。车门在她面前合拢。'
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    expect(JSON.stringify(route.request().postDataJSON())).toContain('没有登车')
    await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content: JSON.stringify(modelBody) }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 } } })
  })
  await openHome(page)
  const seeded = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const adaptationPath = '/storyforge/src/lib/adaptation/source-manifest.ts'
    const targetPath = '/storyforge/src/lib/adaptation/target-defaults.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { createAdaptation } = await import(adaptationPath) as typeof import('../../src/lib/adaptation/source-manifest')
    const { defaultScreenplayTargetSpec } = await import(targetPath) as typeof import('../../src/lib/adaptation/target-defaults')
    const { scope } = await createWorkspace({ name: '原作｜旧车站', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 雨夜\n雨夜，林岚赶到旧车站。广播催促末班车，她在车门前停下，没有登车。' })
    const created = await createAdaptation({ sourceScope: scope, sourceWorkId: scope.workId, title: '剧本｜未乘末班车', medium: 'screenplay',
      targetSpec: { ...defaultScreenplayTargetSpec(), targetMinutesPerEpisode: 2 }, sourceSelection: { mode: 'entire-work' } })
    return { projectId: created.scope.projectId, workId: created.scope.workId }
  })
  await page.goto('./home/settings?project=' + seeded.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const status = async () => {
    const result = await invoke(client, 'screenplay_status')
    expect(result.state).toBe('available')
    return result.result!
  }
  try {
    const initial = await status()
    expect(initial).toMatchObject({ workId: seeded.workId, completion: { ready: false }, counts: { facts: 0 } })
    const unit = (initial.sourceUnits as { sourceUnitKey: string; sourceKind: string }[]).find(row => row.sourceKind === 'chapter')!.sourceUnitKey
    const early = await invoke(client, 'screenplay_generate', { requestKey: 'screenplay-reject-early-beats', stage: 'beat-sheet',
      adaptationRevision: initial.revision, manifestHash: initial.manifestHash })
    expect(early.state).toBe('conflict')
    expect(calls).toBe(0)
    const runStage = async (stage: string, payload: unknown, options: Record<string, unknown> = {}, authorPayload?: unknown) => {
      modelBody = payload
      const current = await status()
      const previousCount = calls
      const requestKey = 'screenplay-' + stage + '-' + previousCount
      const generate = await invoke(client, 'screenplay_generate', { requestKey, stage, adaptationRevision: current.revision,
        manifestHash: current.manifestHash, ...options })
      expect(generate.state, JSON.stringify(generate)).toBe('awaiting_author')
      await expect(dialog.getByText(/最多尝试修复一次/)).toBeVisible()
      expect(calls).toBe(previousCount)
      await approve()
      const candidate = await waitForOperation(client, generate.operationId!, 'candidate_ready')
      expect(candidate.result).toMatchObject({ stage, runState: 'awaiting_confirmation', sourceManifestHash: initial.manifestHash })
      const ref = { runId: candidate.result?.runId, candidateHash: candidate.result?.candidateHash }
      if (stage === 'source-analysis') {
        await simulateMcpReplyLoss(page, generate.operationId!)
        expect((await waitForOperation(client, generate.operationId!, 'candidate_ready')).result).toEqual(candidate.result)
        expect((await status()).counts).toMatchObject({ facts: 0 })
        const read = await invoke(client, 'screenplay_candidate_read', { ...ref, requestKey: requestKey + '-original', format: 'model-response' })
        expect(read.state).toBe('awaiting_author')
        await approve()
        const received = await waitForOperation(client, read.operationId!, 'completed')
        expect((await readMcpAttachment(client, received.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(JSON.stringify(payload))
      }
      const decide = await invoke(client, 'screenplay_candidate_decide', { ...ref, requestKey: requestKey + '-adopt', decision: 'adopt',
        ...(authorPayload === undefined ? {} : { authorPayload: JSON.stringify(authorPayload) }) })
      expect(decide.state, JSON.stringify(decide)).toBe('awaiting_author')
      await approve()
      const done = await waitForOperation(client, decide.operationId!, 'committed')
      expect(done.result).toMatchObject({ runState: 'completed', receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
      await simulateMcpReplyLoss(page, decide.operationId!)
      expect((await waitForOperation(client, decide.operationId!, 'committed')).result).toEqual(done.result)
      expect(calls).toBe(previousCount + 1)
    }
    const facts = [
      { stableKey: 'fact.arrival', kind: 'event', statement: '雨夜，林岚赶到旧车站。', subjectKeys: ['character.linlan'], sourceUnitKeys: [unit], confidence: 1 },
      { stableKey: 'fact.choice', kind: 'event', statement: '林岚在车门前停下，没有登车。', subjectKeys: ['character.linlan'], sourceUnitKeys: [unit], confidence: 1 },
    ]
    await runStage('source-analysis', facts, { sourceUnitKeys: [unit] }, [{ ...facts[0], statement: '风雨夜，林岚赶到旧车站。' }, facts[1]])
    await runStage('causal-graph', [{ stableKey: 'edge.choice', fromFactKey: 'fact.arrival', toFactKey: 'fact.choice',
      relation: 'enables', rationale: '到站使她能够选择是否登车。', sourceUnitKeys: [unit] }])
    await runStage('adaptation-brief', { version: 1, coreTheme: '选择需要付出代价', dominantEmotion: '克制与紧迫',
      mustKeep: ['主角最后停下'], mayCut: ['说明性旁白'], mayMerge: [], mayReorder: [], allowedAdditions: ['车站广播'],
      audience: '成年观众', rating: 'PG-13', targetScale: '两分钟电影短片', narrativePerspective: '跟随林岚',
      timeBudget: '两分钟', costLimit: '单一车站场景', deviationNotes: '不改变结局', unresolvedQuestions: [], assumptions: [] })
    await runStage('decision-pass', [{ stableKey: 'decision.clock', action: 'externalize', sourceFactKeys: ['fact.arrival', 'fact.choice'],
      targetKeys: ['beat.choice'], rationale: '用广播和车门动作外化时限。' }])
    await runStage('beat-sheet', [{ stableKey: 'beat.choice', sectionKey: 'act-one', sectionTitle: '唯一段落', scope: 'act', episodeNumber: 1,
      order: 0, objective: '决定是否登车。', conflict: '广播倒计时逼她行动。', turn: '她伸手后停下。', outcome: '列车离站。',
      causalFactKeys: ['fact.arrival', 'fact.choice'], decisionKeys: ['decision.clock'], sourceUnitKeys: [unit], estimatedSeconds: 120 }])
    await runStage('scene-card', [{ stableKey: 'scene.choice', beatKey: 'beat.choice', episodeNumber: 1, sceneNumber: 1, order: 0,
      purpose: '将是否登车变成可见选择。', conflict: '末班车即将关门。', entryState: '林岚冲入站台。', exitState: '林岚留在站台。',
      visibleAction: '林岚伸手后收回。', informationReveal: '她主动留下。', sourceUnitKeys: [unit], estimatedSeconds: 120 }])
    const planned = await status()
    const start = await invoke(client, 'screenplay_start', { requestKey: 'screenplay-approved-start', adaptationRevision: planned.revision,
      manifestHash: planned.manifestHash })
    expect(start.state).toBe('awaiting_author')
    await approve()
    const started = await waitForOperation(client, start.operationId!, 'committed')
    await simulateMcpReplyLoss(page, start.operationId!)
    expect((await waitForOperation(client, start.operationId!, 'committed')).result).toEqual(started.result)
    expect((await status()).state).toBe('producing')

    const target = { targetSceneKeys: ['scene.choice'] }
    await runStage('scene-draft', { stableKey: 'scene.choice', planSectionKey: 'act-one', episodeNumber: 1, sceneNumber: 1, intExt: 'EXT',
      location: '旧车站站台', timeOfDay: '雨夜', summary: '林岚作出选择。', estimatedSeconds: 120, sourceUnitKeys: [unit],
      blocks: [{ id: 'block.clock', type: 'action', text: '广播倒数。林岚冲到车门前，径直跨上列车。' }] }, target)
    await runStage('grounding-review', [{ stableKey: 'issue.boarding', category: 'grounding', severity: 'major', sceneKey: 'scene.choice',
      blockId: 'block.clock', evidence: '原文写没有登车。', problem: '场景误改成了登车。', suggestion: '她应留在站台。',
      sourceUnitKeys: [unit] }], target)
    const scene = ((await status()).scenes as { key: string; revision: number }[])[0]
    await runStage('targeted-rewrite', { sceneKey: scene.key, expectedSceneRevision: scene.revision, issueKeys: ['issue.boarding'],
      summary: '林岚在末班车前选择留下。', blocks: [{ id: 'block.clock', type: 'action', text: revisedLine }] },
    { ...target, targetIssueKeys: ['issue.boarding'] })
    await runStage('grounding-review', [], target)
    await runStage('dramaturgy-review', [], target)
    const checked = await status()
    expect(checked.counts).toMatchObject({ facts: 2, causalEdges: 1, decisions: 1, beats: 1, sceneCards: 1 })
    expect(checked.issues).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'issue.boarding', status: 'resolved' })]))
    expect(checked.scenes).toEqual([expect.objectContaining({ key: scene.key, revision: scene.revision + 1,
      groundingReviewRevision: scene.revision + 1, dramaturgyReviewRevision: scene.revision + 1 })])
    const { sceneId, revision } = (checked.scenes as { sceneId: number; revision: number }[])[0]
    const stored = { sceneId, revision }
    const readScene = await invoke(client, 'screenplay_scene_read', { ...stored, requestKey: 'screenplay-native-ast' })
    expect(readScene.state).toBe('awaiting_author')
    await approve()
    const sceneFile = await waitForOperation(client, readScene.operationId!, 'completed')
    const nativeScene = JSON.parse((await readMcpAttachment(client, sceneFile.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(nativeScene.blocks[0]).toMatchObject({ text: revisedLine })
    expect((await invoke(client, 'screenplay_release_preview', { adaptationRevision: checked.revision })).state).toBe('conflict')
    expect((await invoke(client, 'screenplay_scene_status', { sceneId: stored.sceneId, revision: stored.revision - 1,
      status: 'reviewed', requestKey: 'screenplay-outdated-scene-approval' })).state).toBe('conflict')
    const reviewed = await invoke(client, 'screenplay_scene_status', { ...stored, status: 'reviewed', requestKey: 'screenplay-mark-reviewed' })
    expect(reviewed.state).toBe('awaiting_author')
    await approve()
    const reviewedStatus = await waitForOperation(client, reviewed.operationId!, 'committed')
    await simulateMcpReplyLoss(page, reviewed.operationId!)
    expect((await waitForOperation(client, reviewed.operationId!, 'committed')).result).toEqual(reviewedStatus.result)
    const ready = await status()
    expect(ready.completion).toMatchObject({ ready: true, blockers: [], totalEstimatedSeconds: 120 })
    const releaseInput = { adaptationRevision: ready.revision, label: '试读发行稿' }
    const draft = await invoke(client, 'screenplay_release_preview', releaseInput)
    expect(draft).toMatchObject({ state: 'available', result: { version: 1, sceneCount: 1, sourceManifestHash: initial.manifestHash } })
    expect((await invoke(client, 'screenplay_release_publish', { ...releaseInput, previewHash: '0'.repeat(64),
      requestKey: 'screenplay-wrong-publication-hash' })).state).toBe('conflict')
    const publish = await invoke(client, 'screenplay_release_publish', { ...releaseInput, previewHash: draft.result?.previewHash, requestKey: 'screenplay-publish-reviewed' })
    expect(publish.state).toBe('awaiting_author')
    await expect(dialog.getByText(/试读发行稿/)).toBeVisible()
    await approve()
    const released = await waitForOperation(client, publish.operationId!, 'committed')
    await simulateMcpReplyLoss(page, publish.operationId!)
    expect((await waitForOperation(client, publish.operationId!, 'committed')).result).toEqual(released.result)
    expect((await invoke(client, 'work_release_list')).result?.releases).toEqual([expect.objectContaining({ label: '试读发行稿', releaseHash: released.result?.releaseHash })])
    for (const format of ['fountain', 'fdx', 'print-html']) {
      const file = await invoke(client, 'work_release_export', {
        requestKey: 'screenplay-native-export-' + format, releaseId: released.result?.releaseId, releaseHash: released.result?.releaseHash, format,
      })
      expect(file.state).toBe('awaiting_author')
      await approve()
      const exported = await waitForOperation(client, file.operationId!, 'completed')
      const bytes = await readMcpAttachment(client, exported.result?.attachment as McpTestAttachment)
      expect(bytes.toString('utf8')).toContain(revisedLine)
    }
    const sourceFacts = await page.evaluate(async workId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      return db.adaptationSourceFacts.where('workId').equals(workId).toArray()
    }, seeded.workId)
    expect(sourceFacts).toEqual(expect.arrayContaining([expect.objectContaining({ statement: '风雨夜，林岚赶到旧车站。' })]))
  } finally { await client.close() }
})

test('MCP confirms native comic stage candidates and preserves the original model answer', async ({ page }) => {
  test.setTimeout(230_000)
  const baseUrl = 'https://comic-mcp.invalid/v1'
  const model = 'comic-mcp-test'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'comic-mcp-fixture',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  let modelBody: unknown
  let waitForLateReply: Promise<void> | undefined
  let calls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    expect(JSON.stringify(route.request().postDataJSON())).toContain('旧车站')
    if (waitForLateReply) await waitForLateReply
    await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content: JSON.stringify(modelBody) }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 120, completion_tokens: 80, total_tokens: 200 } } })
  })
  await openHome(page)
  const seeded = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const adaptationPath = '/storyforge/src/lib/adaptation/source-manifest.ts'
    const targetPath = '/storyforge/src/lib/adaptation/target-defaults.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { createAdaptation } = await import(adaptationPath) as typeof import('../../src/lib/adaptation/source-manifest')
    const { defaultComicTargetSpec } = await import(targetPath) as typeof import('../../src/lib/adaptation/target-defaults')
    const source = await createWorkspace({ name: '原作｜旧车站', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 雨夜\n雨夜，林岚赶到旧车站。广播催促末班车，她在车门前停下，没有登车。' })
    const created = await createAdaptation({ sourceScope: source.scope, sourceWorkId: source.scope.workId, title: '漫画｜未乘末班车',
      medium: 'comic', targetSpec: { ...defaultComicTargetSpec(), chapterCount: 1, targetPagesPerChapter: 1 },
      sourceSelection: { mode: 'entire-work' } })
    return { scope: created.scope, sourceScope: source.scope }
  })
  await page.goto('./home/settings?project=' + seeded.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approveButton = dialog.getByRole('button', { name: '确认执行', exact: true })
  const status = async () => {
    const result = await invoke(client, 'comic_status')
    expect(result.state).toBe('available')
    return result.result!
  }
  try {
    const initial = await status()
    expect(initial).toMatchObject({ workId: seeded.scope.workId, counts: { facts: 0, pages: 0 } })
    const unit = (initial.sourceUnits as { sourceUnitKey: string; sourceKind: string }[]).find(row => row.sourceKind === 'chapter')!.sourceUnitKey
    const early = await invoke(client, 'comic_generate', { requestKey: 'comic-early-panels', stage: 'panel-plan',
      adaptationRevision: initial.revision, manifestHash: initial.manifestHash })
    expect(early.state).toBe('conflict')
    expect(calls).toBe(0)
    let releaseLateReply: (() => void) | undefined
    waitForLateReply = new Promise<void>(resolve => { releaseLateReply = resolve })
    modelBody = 'not a native candidate'
    const waiting = await invoke(client, 'comic_generate', { requestKey: 'comic-waiting-generation', stage: 'source-analysis',
      adaptationRevision: initial.revision, manifestHash: initial.manifestHash, sourceUnitKeys: [unit] })
    expect(waiting.state).toBe('awaiting_author')
    await approveButton.click()
    await expect.poll(() => calls).toBe(1)
    const [running] = (await status()).tasks as { id: number; generation: number; lastSequence: number }[]
    const stop = await invoke(client, 'comic_task_stop_waiting', { requestKey: 'comic-stop-existing-task',
      runId: running.id, generation: running.generation, lastSequence: running.lastSequence })
    expect(stop.state).toBe('awaiting_author')
    await approveButton.click()
    const stopped = await waitForOperation(client, stop.operationId!, 'completed')
    await simulateMcpReplyLoss(page, stop.operationId!)
    expect((await waitForOperation(client, stop.operationId!, 'completed')).result).toEqual(stopped.result)
    waitForLateReply = undefined
    releaseLateReply!()
    await expect.poll(async () => (await invoke(client, 'comic_task_get', { runId: running.id })).result?.respondedAttempts).toBe(1)
    const settled = await waitForOperation(client, waiting.operationId!, 'needs_verification')
    expect(settled.result).toMatchObject({ stoppedWaiting: true, requestedAttempts: 1, respondedAttempts: 1 })
    expect(calls).toBe(1)
    const runStage = async (stage: string, payload: unknown, options: Record<string, unknown> = {}, edited?: unknown, decision = 'adopt') => {
      modelBody = payload
      const current = await status()
      const before = calls
      const requestKey = 'comic-' + stage + '-' + before
      const generate = await invoke(client, 'comic_generate', { requestKey, stage, adaptationRevision: current.revision,
        manifestHash: current.manifestHash, ...options })
      expect(generate.state, JSON.stringify(generate)).toBe('awaiting_author')
      expect(calls).toBe(before)
      await approveButton.click()
      const outcome = await waitForOperation(client, generate.operationId!, 'candidate_ready')
      expect(outcome.result).toMatchObject({ stage, status: 'awaiting_confirmation', candidate: { manifestHash: initial.manifestHash } })
      const ref = { runId: outcome.result?.runId, candidateHash: (outcome.result?.candidate as { candidateHash: string }).candidateHash }
      if (stage === 'source-analysis') {
        await simulateMcpReplyLoss(page, generate.operationId!)
        expect((await waitForOperation(client, generate.operationId!, 'candidate_ready')).result).toEqual(outcome.result)
        expect((await status()).counts).toMatchObject({ facts: 0 })
        const original = await invoke(client, 'comic_response_read', { requestKey: requestKey + '-original', runId: ref.runId,
          expectedLastSequence: outcome.result?.lastSequence, attempt: 1 })
        expect(original.state).toBe('awaiting_author')
        await approveButton.click()
        const received = await waitForOperation(client, original.operationId!, 'completed')
        const rawAttachment = received.result?.attachment as McpTestAttachment
        expect((await readMcpAttachment(client, rawAttachment)).toString('utf8')).toBe(JSON.stringify(payload))
        expect(await invoke(client, 'attachment_release', { attachmentId: rawAttachment.id }))
          .toMatchObject({ state: 'completed', result: { attachmentId: rawAttachment.id, released: true } })
        expect((await invoke(client, 'attachment_read', { attachmentId: rawAttachment.id, offset: 0, length: 8 })).state).toBe('not_available')
      }
      const decide = await invoke(client, 'comic_candidate_decide', { ...ref, requestKey: requestKey + '-decide', decision,
        ...(edited === undefined ? {} : { authorPayload: JSON.stringify(edited) }) })
      expect(decide.state, JSON.stringify(decide)).toBe('awaiting_author')
      if (stage === 'visual-continuity-review' && decision === 'adopt') {
        await expect(approveButton).toBeDisabled()
        await dialog.getByRole('checkbox', { name: /我已在漫画制作台查看/ }).check()
      }
      await approveButton.click()
      const state = decision === 'adopt' ? 'committed' : 'cancelled'
      const done = await waitForOperation(client, decide.operationId!, state)
      expect(done.result).toMatchObject(decision === 'adopt'
        ? { status: 'completed', receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) } : { status: 'cancelled' })
      await simulateMcpReplyLoss(page, decide.operationId!)
      expect((await waitForOperation(client, decide.operationId!, state)).result).toEqual(done.result)
      expect(calls).toBe(before + 1)
    }
    const facts = [
      { stableKey: 'fact_arrival', kind: 'event', statement: '雨夜，林岚赶到旧车站。', subjectKeys: ['hero'], sourceUnitKeys: [unit], confidence: 1 },
      { stableKey: 'fact_choice', kind: 'event', statement: '她在车门前停下，没有登车。', subjectKeys: ['hero'], sourceUnitKeys: [unit], confidence: 1 },
    ]
    await runStage('source-analysis', facts, { sourceUnitKeys: [unit] }, [{ ...facts[0], statement: '风雨中，林岚赶到旧车站。' }, facts[1]])
    await runStage('causal-graph', [{ stableKey: 'edge_choice', fromFactKey: 'fact_arrival', toFactKey: 'fact_choice',
      relation: 'enables', rationale: '到站使她能够选择是否登车。', sourceUnitKeys: [unit] }])
    await runStage('adaptation-brief', { version: 1, coreTheme: '选择与代价', dominantEmotion: '克制',
      mustKeep: ['主角最后停下'], mayCut: [], mayMerge: [], mayReorder: [], allowedAdditions: [],
      audience: '成年读者', rating: 'PG-13', targetScale: '一章一页', narrativePerspective: '林岚',
      timeBudget: '', costLimit: '', deviationNotes: '', unresolvedQuestions: [], assumptions: [] })
    await runStage('decision-pass', [{ stableKey: 'decision_keep', action: 'keep', sourceFactKeys: ['fact_arrival', 'fact_choice'],
      targetKeys: ['beat_choice'], rationale: '保留到站与选择的因果链。' }])
    await runStage('script-adaptation', [{ stableKey: 'beat_choice', sectionKey: 'chapter_1', chapterNumber: 1, order: 0,
      narrativeFunction: 'turn', visualAction: '她在旧车站放下车票。', dialogueIntent: '不用对白。',
      emotion: '迟疑转为坚定', causalFactKeys: ['fact_arrival', 'fact_choice'], decisionKeys: ['decision_keep'], sourceUnitKeys: [unit], estimatedPanels: 1 }])
    await runStage('page-rhythm', [{ stableKey: 'plan_1', chapterNumber: 1, pageNumber: 1, order: 0, goal: '呈现选择。',
      beatKeys: ['beat_choice'], endReveal: '她放下车票。', pageTurn: 'cliffhanger', expectedPanelCount: 1, textBudget: 30 }])
    await runStage('panel-plan', [{ pagePlanKey: 'plan_1', stableKey: 'panel_1', order: 0, nextPanelKey: null, frame: { x: 0, y: 0, width: 1, height: 1 },
      narrativeFunction: 'turn', moment: '她放下车票。', shot: { size: 'close-up', angle: 'eye-level', movement: 'static', composition: '车票在画面中央。' },
      subjectStates: [{ subjectKey: 'hero', costume: '风衣', condition: '湿透', props: ['车票'], position: '画面中央' }],
      protectedAreas: [], continuityRefs: [], lettering: [], sourceUnitKeys: [unit] }])
    await runStage('visual-bible', { global: { version: 1, artDirection: '冷蓝色', linework: '重墨线', palette: ['蓝'],
      lighting: '逆光', periodAndMaterials: '当代旧车站与湿润混凝土', cameraLanguage: ['固定镜头'], prohibitedDepictions: [] },
      subjects: [{ stableKey: 'hero', kind: 'character', label: '林岚', design: { description: '短发', silhouette: '长风衣',
        facialFeatures: '直眉', hairAndCostume: '黑发与旧风衣', palette: ['蓝'], materials: ['湿呢料'],
        distinguishingMarks: ['车票夹'], prohibitedChanges: ['发型'] }, sourceUnitKeys: [unit] }] })
    const planned = await status()
    const start = await invoke(client, 'comic_start', { requestKey: 'comic-native-start', adaptationRevision: planned.revision, manifestHash: planned.manifestHash })
    expect(start.state).toBe('awaiting_author')
    await approveButton.click()
    const started = await waitForOperation(client, start.operationId!, 'committed')
    expect(started.result).toMatchObject({ status: 'producing', manifestHash: initial.manifestHash })
    await simulateMcpReplyLoss(page, start.operationId!)
    expect((await waitForOperation(client, start.operationId!, 'committed')).result).toEqual(started.result)
    const initialPrompt = { panelKey: 'panel_1', expectedPanelRevision: 1, visualPrompt: '在旧车站放下车票。',
      negativePrompt: 'no text, no speech balloons, no watermark', referenceSubjectKeys: ['hero'], protectedAreas: [] }
    await runStage('image-request', initialPrompt, { targetPanelKeys: ['panel_1'] }, undefined, 'reject')
    await runStage('image-request', initialPrompt, { targetPanelKeys: ['panel_1'] })
    await runStage('page-review', [{ stableKey: 'issue_turn', category: 'narrative', severity: 'minor', pageKey: 'page_1', panelKey: 'panel_1',
      subjectKey: null, assetKey: null, evidence: '道具处于画面中心。', problem: '手部动作可以更清晰。',
      suggestion: '稍微转动手腕。', sourceUnitKeys: [unit] }], { targetPageKeys: ['page_1'] })
    await runStage('targeted-repair', { ...initialPrompt, visualPrompt: '在旧车站放下车票，转动手腕。',
      issueKeys: ['issue_turn'], preserveSubjectKeys: ['hero'], repairMode: 'full-regenerate' },
      { targetPanelKeys: ['panel_1'], targetIssueKeys: ['issue_turn'] })
    const withoutArt = await status()
    expect((await invoke(client, 'comic_release_preview', { adaptationRevision: withoutArt.revision, tier: 'visual' })).state).toBe('conflict')
    const png = Buffer.from(await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 1024
      canvas.height = 1536
      const context = canvas.getContext('2d')!
      context.fillStyle = '#2d4f6e'
      context.fillRect(0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob>(resolve => canvas.toBlob(value => resolve(value!), 'image/png'))
      return Array.from(new Uint8Array(await blob.arrayBuffer()))
    }))
    const [{ panels: [panel] }] = withoutArt.pages as { panels: { panelId: number; revision: number }[] }[]
    const target = { kind: 'panel', id: panel.panelId, revision: panel.revision }
    const rights = { commercialUse: 'allowed', redistribution: 'allowed', attribution: '验收作者', declaration: '仅用于后台验收的画布。' }
    let imageCalls = 0
    await page.route(baseUrl + '/images/generations', async route => {
      const request = route.request().postDataJSON() as { model: string; n: number; prompt: string; size: string }
      imageCalls++
      expect(request).toMatchObject({ model: 'comic-image-test', n: 3, size: expect.stringMatching(/^\d+x\d+$/) })
      expect(request.prompt).toContain(imageCalls === 1 ? '转动手腕' : '林岚')
      expect(Object.keys(request).sort()).toEqual(['model', 'n', 'prompt', 'response_format', 'size'])
      await route.fulfill({ json: { id: 'comic-fixture-' + imageCalls,
        data: Array.from({ length: request.n }, () => ({ b64_json: png.toString('base64') })) } })
    })
    const imageRequest = { target, rights, imageModel: 'comic-image-test' }
    expect((await invoke(client, 'comic_media_generate', { ...imageRequest, requestKey: 'comic-image-without-capability' })).state).toBe('conflict')
    expect(imageCalls).toBe(0)
    const requestImages = async (requestKey: string, selectedTarget = target) => {
      const requested = await invoke(client, 'comic_media_generate', {
        ...imageRequest, requestKey, target: selectedTarget, allowLimitedConsistency: true,
      })
      expect(requested.state, JSON.stringify(requested)).toBe('awaiting_author')
      await expect(dialog.getByText(/本次实际发送的参考图 · 0/)).toBeVisible()
      await expect(dialog.getByText(/当前 provider 未声明参考图能力/)).toBeVisible()
      await approveButton.click()
      const ready = await waitForOperation(client, requested.operationId!, 'candidate_ready')
      await simulateMcpReplyLoss(page, requested.operationId!)
      expect((await waitForOperation(client, requested.operationId!, 'candidate_ready')).result).toEqual(ready.result)
      expect(ready.result?.assets).toHaveLength(3)
      expect(ready.result?.assets).toEqual(expect.arrayContaining([expect.objectContaining({
        provider: 'openai-compatible', model: 'comic-image-test', referenceAssetKeys: [],
        contentHash: createHash('sha256').update(png).digest('hex'),
      })]))
      return ready
    }
    const panelGeneration = await requestImages('comic-generate-panel')
    expect(imageCalls).toBe(1)
    const reusedGeneration = await requestImages('comic-generate-panel-existing')
    expect(reusedGeneration.result).toEqual(panelGeneration.result)
    expect(imageCalls).toBe(1)
    const subjects = (await invoke(client, 'comic_media_list')).result?.subjects as { kind: string; id: number; revision: number }[]
    const { id: subjectId, revision: subjectRevision } = subjects[0]
    const generatedReference = await requestImages('comic-generate-reference', { kind: 'subject', id: subjectId, revision: subjectRevision })
    expect(imageCalls).toBe(2)
    expect(generatedReference.result?.assets).toEqual(expect.arrayContaining([expect.objectContaining({ role: 'character-sheet' })]))
    expect((await invoke(client, 'comic_media_upload', { requestKey: 'comic-media-stale-target',
      target: { ...target, revision: target.revision - 1 }, rights })).state).toBe('conflict')
    const upload = await invoke(client, 'comic_media_upload', { requestKey: 'comic-media-upload', target, rights })
    expect(upload.state, JSON.stringify(upload)).toBe('awaiting_author')
    await expect(dialog.getByText(/仅用于后台验收的画布/)).toBeVisible()
    const pick = dialog.getByLabel('选择 MCP 漫画原图')
    await expect(dialog.getByRole('button', { name: '确认导入', exact: true })).toBeDisabled()
    await pick.setInputFiles({ name: '坏文件.png', mimeType: 'image/png', buffer: Buffer.from('not an image') })
    await expect(dialog.getByRole('alert')).toBeVisible()
    await pick.setInputFiles({ name: '旧车站原图.png', mimeType: 'image/png', buffer: png })
    await expect(dialog.getByText(/1024 × 1536/)).toBeVisible()
    await expect.poll(() => dialog.getByRole('img', { name: '本次确认所用漫画图片' })
      .evaluate(node => (node as HTMLImageElement).naturalWidth)).toBe(1024)
    await dialog.getByRole('button', { name: '确认导入', exact: true }).click()
    const storedArt = await waitForOperation(client, upload.operationId!, 'committed')
    const art = { assetKey: storedArt.result?.assetKey, contentHash: createHash('sha256').update(png).digest('hex') }
    expect(storedArt.result).toMatchObject({ ...art, action: 'upload', target })
    await simulateMcpReplyLoss(page, upload.operationId!)
    expect((await waitForOperation(client, upload.operationId!, 'committed')).result).toEqual(storedArt.result)
    const bookArt = await invoke(client, 'comic_media_list')
    expect(bookArt.result?.assets).toEqual(expect.arrayContaining([expect.objectContaining({ ...art, selected: false, target: expect.objectContaining(target) })]))
    const [subjectTarget] = bookArt.result?.subjects as { kind: 'subject'; id: number; revision: number; key: string; label: string }[]
    expect((await invoke(client, 'comic_media_select', { requestKey: 'comic-wrong-art-owner', ...art,
      target: { kind: subjectTarget.kind, id: subjectTarget.id, revision: subjectTarget.revision } })).state).toBe('not_available')
    const readArt = await invoke(client, 'comic_media_read', { requestKey: 'comic-original-image', ...art })
    expect(readArt.state).toBe('awaiting_author')
    await approveButton.click()
    const originalArt = await waitForOperation(client, readArt.operationId!, 'completed')
    expect(originalArt.result).toMatchObject({ ...art, mimeType: 'image/png', rights })
    expect(await readMcpAttachment(client, originalArt.result?.attachment as McpTestAttachment)).toEqual(png)
    const choose = await invoke(client, 'comic_media_select', { requestKey: 'comic-select-image', ...art, target })
    expect(choose.state).toBe('awaiting_author')
    await expect.poll(() => dialog.getByRole('img', { name: '本次确认所用漫画图片' })
      .evaluate(node => (node as HTMLImageElement).naturalWidth)).toBe(1024)
    await approveButton.click()
    const chosen = await waitForOperation(client, choose.operationId!, 'committed')
    expect(chosen.result).toMatchObject({ ...art, action: 'select', target: { ...target, revision: target.revision + 1 } })
    await simulateMcpReplyLoss(page, choose.operationId!)
    expect((await waitForOperation(client, choose.operationId!, 'committed')).result).toEqual(chosen.result)
    await runStage('visual-continuity-review', [], { targetPageKeys: ['page_1'] })
    const final = await status()
    expect(final).toMatchObject({ counts: { facts: 2, causalEdges: 1, decisions: 1, beats: 1, pages: 1, visualSubjects: 1 },
      pages: [{ key: 'page_1', panels: [{ key: 'panel_1', hasImagePrompt: true, selectedMediaAssetKey: expect.any(String), visualReviewRevision: expect.any(Number) }] }] })
    const releaseInput = { adaptationRevision: final.revision, tier: 'visual', label: '旧车站视觉验收稿' }
    const preview = await invoke(client, 'comic_release_preview', releaseInput)
    expect(preview).toMatchObject({ state: 'available', result: { tier: 'visual', pageCount: 1, sourceManifestHash: initial.manifestHash, version: 1 } })
    expect((await invoke(client, 'comic_release_publish', { ...releaseInput, requestKey: 'comic-invalid-release', previewHash: '0'.repeat(64) })).state).toBe('conflict')
    const publish = await invoke(client, 'comic_release_publish', { ...releaseInput, requestKey: 'comic-publish', previewHash: preview.result?.previewHash })
    expect(publish.state).toBe('awaiting_author')
    await expect(dialog.getByText(/旧车站视觉验收稿/)).toBeVisible()
    await approveButton.click()
    const release = await waitForOperation(client, publish.operationId!, 'committed')
    expect(release.result).toMatchObject({ tier: 'visual', pageCount: 1, releaseHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, publish.operationId!)
    expect((await waitForOperation(client, publish.operationId!, 'committed')).result).toEqual(release.result)
    const { default: JSZip } = await import('jszip')
    for (const format of ['json', 'markdown', 'png-zip', 'webp-zip', 'cbz', 'print-html', 'pdf']) {
      const file = await invoke(client, 'work_release_export', { requestKey: 'comic-export-' + format, format,
        releaseId: release.result?.releaseId, releaseHash: release.result?.releaseHash })
      expect(file.state, JSON.stringify(file)).toBe('awaiting_author')
      await approveButton.click()
      const done = await waitForOperation(client, file.operationId!, 'completed')
      const bytes = await readMcpAttachment(client, done.result?.attachment as McpTestAttachment)
      if (format === 'json') {
        const manifest = JSON.parse(bytes.toString('utf8'))
        expect(manifest).toMatchObject({ schema: 'storyforge.comic-release', tier: 'visual',
          pages: [{ stableKey: 'page_1', panels: [{ stableKey: 'panel_1', visualPrompt: '在旧车站放下车票，转动手腕。' }] }],
          assets: [{ mimeType: 'image/png', contentHash: expect.stringMatching(/^[a-f0-9]{64}$/) }] })
      } else if (format === 'pdf') {
        expect(bytes.subarray(0, 8).toString('ascii')).toBe('%PDF-1.4')
        const rendered = await page.evaluate(async encoded => {
          const module = '/storyforge/node_modules/pdfjs-dist/build/pdf.mjs'
          const worker = '/storyforge/node_modules/pdfjs-dist/build/pdf.worker.mjs'
          const pdfjs = await import(module) as typeof import('pdfjs-dist')
          pdfjs.GlobalWorkerOptions.workerSrc = new URL(worker, location.href).href
          const data = Uint8Array.from(atob(encoded), char => char.charCodeAt(0))
          const parsed = await pdfjs.getDocument({ data }).promise
          try {
            const first = await parsed.getPage(1)
            const viewport = first.getViewport({ scale: 0.1 })
            const canvas = document.createElement('canvas')
            canvas.width = viewport.width
            canvas.height = Math.ceil(viewport.height)
            const canvasContext = canvas.getContext('2d')!
            await first.render({ canvasContext, viewport }).promise
            return { count: parsed.numPages, view: first.view, center: Array.from(canvasContext.getImageData(45, 64, 1, 1).data) }
          } finally { await parsed.destroy() }
        }, bytes.toString('base64'))
        expect(rendered).toEqual({ count: 1, view: [0, 0, 900, 1275], center: [45, 79, 110, 255] })
      } else if (format === 'print-html') expect(bytes.toString('utf8')).toContain('data:image/png;base64,')
      else if (format === 'markdown') expect(bytes.toString('utf8')).toContain('她放下车票')
      else {
        const zip = await JSZip.loadAsync(bytes, { checkCRC32: true })
        const pages = zip.file(format === 'webp-zip' ? /\.webp$/ : /\.png$/)
        expect(pages).toHaveLength(1)
        const image = await pages[0].async('nodebuffer')
        expect(format === 'webp-zip' ? image.subarray(8, 12).toString('ascii') : image.subarray(1, 4).toString('ascii'))
          .toBe(format === 'webp-zip' ? 'WEBP' : 'PNG')
      }
    }
    expect(calls).toBe(14)
    const sources = await page.evaluate(async ({ sourceScope, scope }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      return { manuscript: (await db.chapters.where('projectId').equals(sourceScope.projectId).filter(row => row.workId === sourceScope.workId).first())?.content,
        adopted: (await db.adaptationSourceFacts.where('projectId').equals(scope.projectId).filter(row => row.workId === scope.workId).toArray()).map(row => row.statement) }
    }, seeded)
    expect(sources.manuscript).toContain('雨夜，林岚赶到旧车站。')
    expect(sources.adopted).toContain('风雨中，林岚赶到旧车站。')
  } finally { await client.close() }
})

test('MCP runs native motion-drama preproduction, delivers provider packs and stops waiting on a late response', async ({ page }) => {
  test.setTimeout(240_000)
  const baseUrl = 'https://motion-mcp.invalid/v1'
  const model = 'motion-mcp-test'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'motion-mcp-fixture',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  let modelBody: unknown
  let calls = 0
  let pauseNextResponse = false
  let unblockModel: (() => void) | undefined
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    expect(JSON.stringify(route.request().postDataJSON())).toContain('封闭站台')
    const content = JSON.stringify(modelBody)
    if (pauseNextResponse) {
      pauseNextResponse = false
      await new Promise<void>(resolve => { unblockModel = resolve })
    }
    await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 } } })
  })
  await openHome(page)
  const seeded = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const adaptationPath = '/storyforge/src/lib/adaptation/source-manifest.ts'
    const targetPath = '/storyforge/src/lib/adaptation/target-defaults.ts'
    const [{ createWorkspace }, { createAdaptation }, { defaultMotionTargetSpec }] = await Promise.all([
      import(workspacePath) as Promise<typeof import('../../src/lib/workspace/create-workspace')>,
      import(adaptationPath) as Promise<typeof import('../../src/lib/adaptation/source-manifest')>,
      import(targetPath) as Promise<typeof import('../../src/lib/adaptation/target-defaults')>,
    ])
    const { scope } = await createWorkspace({ name: '旧票小说', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 旧车票\n午夜，林岚在封闭站台拾起妹妹的车票。检票钳自行合拢，三年未亮的车灯照向隧道。' })
    const made = await createAdaptation({ sourceScope: scope, sourceWorkId: scope.workId, title: '旧票漫剧', medium: 'motion-drama',
      targetSpec: { ...defaultMotionTargetSpec(), episodeCount: 2, targetSecondsPerEpisode: 20, providerTargets: ['seedance', 'runway', 'ltx'] },
      sourceSelection: { mode: 'entire-work' } })
    return { projectId: made.scope.projectId, workId: made.scope.workId }
  })
  await page.goto('./home/settings?project=' + seeded.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const status = async () => {
    const response = await invoke(client, 'motion_status')
    expect(response.state).toBe('available')
    return response.result!
  }
  try {
    const initial = await status()
    expect(initial).toMatchObject({ episodeNumber: 1, episodeCount: 2, workId: seeded.workId, sourceFreshness: 'unchanged', packs: [] })
    const unit = (initial.sourceUnits as { sourceUnitKey: string; sourceKind: string }[]).find(row => row.sourceKind === 'chapter')!.sourceUnitKey
    expect((await invoke(client, 'motion_episode_set', { requestKey: 'motion-unavailable-episode', episodeNumber: 3,
      productionRevision: initial.productionRevision })).state).toBe('invalid_input')
    for (const episodeNumber of [2, 1]) {
      const switching = await invoke(client, 'motion_episode_set', { requestKey: 'motion-select-episode-' + episodeNumber, episodeNumber,
        productionRevision: (await status()).productionRevision })
      expect(switching.state).toBe('awaiting_author')
      await approve()
      const chosen = await waitForOperation(client, switching.operationId!, 'committed')
      await simulateMcpReplyLoss(page, switching.operationId!)
      expect((await waitForOperation(client, switching.operationId!, 'committed')).result).toEqual(chosen.result)
      expect((await status()).episodeNumber).toBe(episodeNumber)
    }
    const run = async (stage: string, payload: unknown) => {
      modelBody = payload
      const before = await status()
      const callsBefore = calls
      const name = 'motion-mcp-' + stage
      const start = await invoke(client, 'motion_generate', { stage, requestKey: name + '-generate', episodeNumber: 1,
        adaptationRevision: before.revision, productionRevision: before.productionRevision, manifestHash: before.manifestHash })
      expect(start.state, JSON.stringify(start)).toBe('awaiting_author')
      expect(calls).toBe(callsBefore)
      await approve()
      const generated = await waitForOperation(client, start.operationId!, 'candidate_ready')
      const { runId, lastSequence } = generated.result!
      const candidate = generated.result?.candidate as { candidateHash: string }
      const ref = { runId, candidateHash: candidate.candidateHash }
      expect((await invoke(client, 'motion_task_get', { runId })).result).toMatchObject({ stage, status: 'awaiting_confirmation',
        candidate: { episodeNumber: 1, manifestHash: initial.manifestHash } })
      if (stage === 'series-bible') {
        await simulateMcpReplyLoss(page, start.operationId!)
        expect((await waitForOperation(client, start.operationId!, 'candidate_ready')).result).toEqual(generated.result)
        const response = await invoke(client, 'motion_response_read', { runId, attempt: 1, requestKey: name + '-response', expectedLastSequence: lastSequence })
        expect(response.state).toBe('awaiting_author')
        await approve()
        const received = await waitForOperation(client, response.operationId!, 'completed')
        expect((await readMcpAttachment(client, received.result?.attachment as McpTestAttachment)).toString()).toBe(JSON.stringify(payload))
        const disclose = await invoke(client, 'motion_candidate_read', { ...ref, requestKey: name + '-candidate' })
        expect(disclose.state).toBe('awaiting_author')
        await approve()
        const disclosed = await waitForOperation(client, disclose.operationId!, 'completed')
        expect(JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString()).candidate.payload).toEqual(payload)
      }
      const deciding = await invoke(client, 'motion_candidate_decide', { ...ref, requestKey: name + '-adopt', decision: 'adopt' })
      expect(deciding.state, JSON.stringify(deciding)).toBe('awaiting_author')
      await approve()
      const adopted = await waitForOperation(client, deciding.operationId!, 'committed')
      expect(adopted.result).toMatchObject({ stage, status: 'completed', receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
      await simulateMcpReplyLoss(page, deciding.operationId!)
      expect((await waitForOperation(client, deciding.operationId!, 'committed')).result).toEqual(adopted.result)
      expect(calls).toBe(callsBefore + 1)
    }
    await run('series-bible', {
      version: 1, titlePromise: '每张旧车票都有未完成的告别。', logline: '夜班检票员等来一班从未到站的列车。', coreTheme: '学习告别。',
      emotionalPromise: '克制与悬疑。', audiencePromise: '每集保持一个不可逆选择。', storyEngine: '车票触发站台的回声。',
      worldRules: ['回声只在末班车前出现。'], seasonArc: '从追索妹妹到承认失去。', protagonistArc: '从控制到承担。',
      relationshipArcs: ['姐妹误解逐层反转。'], episodeArchitecture: '异常、压力、选择。', hookPatterns: ['物件异常'],
      visualLanguage: ['冷蓝现实与琥珀回声'], soundLanguage: ['检票声触发能力'], continuityRules: ['右手持钳。'], productionConstraints: ['单镜十秒。'],
    })
    await run('asset-bible', [{ stableKey: 'character.linlan', kind: 'character', label: '林岚', identity: '成年夜班检票员。',
      appearance: '黑色短发，左眉旧伤。', palette: ['冷蓝'], materials: ['湿呢料'], continuityLocks: ['左眉旧伤', '右手持钳'],
      prohibitedChanges: ['左右翻转'], basePrompt: '林岚，黑色短发，左眉旧伤，二维材质。', negativePrompt: '换脸，换装。',
      referenceBrief: '正侧面比例和持钳姿态。', sourceUnitKeys: [unit] }])
    await run('episode-outline', { stableKey: 'episode.1', episodeNumber: 1, title: '妹妹的车票', logline: '车票召回妹妹的声音。',
      synopsis: '异常检票钳唤醒封闭的旧站。', openingHook: '检票钳自行合拢。',
      beats: [{ stableKey: 'episode.1.beat.1', order: 0, function: 'hook', visibleAction: '检票钳咬穿车票。', conflict: '林岚不肯松手。',
        turn: '车票露出妹妹姓名。', targetSeconds: 10, sourceUnitKeys: [unit] },
      { stableKey: 'episode.1.beat.2', order: 1, function: 'cliffhanger', visibleAction: '车灯照亮隧道。', conflict: '列车来不及刹车。',
        turn: '妹妹隔窗出现。', targetSeconds: 10, sourceUnitKeys: [unit] }],
      endHook: '妹妹隔窗抬眼。', continuityIn: [], continuityOut: ['列车进站。'], sourceUnitKeys: [unit] })
    await run('episode-script', [{ stableKey: 'episode.1.scene.1', episodeNumber: 1, sceneNumber: 1, order: 0, heading: '内景·封闭站台·午夜',
      location: '废弃站台', timeOfDay: '午夜', dramaticPurpose: '让旧票召回妹妹。', entryState: '林岚独自巡检。', exitState: '列车进站。',
      visibleAction: '检票钳合拢，林岚抬头。', dialogue: [], narration: '', soundCues: [], emotionalTurn: '冷静转为恐惧。',
      estimatedSeconds: 20, characterKeys: ['character.linlan'], sourceUnitKeys: [unit] }])
    const shotBase = { episodeNumber: 1, sceneKey: 'episode.1.scene.1', narrativeFunction: '异常逐渐逼近', targetSeconds: 10,
      cameraAngle: 'eye-level', cameraMovement: 'dolly', performance: '先注视手，再抬眼。', lighting: '冷蓝顶灯配琥珀逆光。',
      narration: '', soundPlan: [], subjectKeys: ['character.linlan'], sourceUnitKeys: [unit], imagePrompt: '', negativeImagePrompt: '',
      firstFramePrompt: '', keyFramePrompt: '', lastFramePrompt: '', videoPrompt: '', negativeVideoPrompt: '' }
    await run('shot-design', [
      { ...shotBase, stableKey: 'episode.1.shot.1', shotNumber: 1, order: 0, shotSize: 'close-up', composition: '车票在前景。', visibleAction: '检票钳咬穿车票。', transitionIn: 'cut', transitionOut: 'match-cut', dialogue: '' },
      { ...shotBase, stableKey: 'episode.1.shot.2', shotNumber: 2, order: 1, shotSize: 'medium', composition: '人物在左侧。', visibleAction: '车灯照亮隧道。', transitionIn: 'match-cut', transitionOut: 'cut', dialogue: '' },
    ])
    const shots = async () => (await status()).shots as { key: string; revision: number }[]
    await run('image-prompts', (await shots()).map(({ key, revision }) => ({ shotKey: key, expectedRevision: revision,
      imagePrompt: '旧车站，冷蓝顶灯与琥珀逆光，二维漫剧。', negativeImagePrompt: '画面文字，水印。',
      firstFramePrompt: '旧车票平稳停在手中。', keyFramePrompt: '检票钳接近车票。', lastFramePrompt: '检票钳停在咬合位置。' })))
    await run('video-prompts', (await shots()).map(({ key, revision }) => ({ shotKey: key, expectedRevision: revision,
      videoPrompt: '从稳定姿势开始，检票钳逐渐闭合，镜头缓缓推进并平稳停下。', negativeVideoPrompt: '抽搐，穿模，瞬移，循环。' })))
    for (const provider of ['seedance', 'runway', 'ltx']) {
      const compiling = await invoke(client, 'motion_prompt_pack_compile', { requestKey: 'motion-compile-' + provider,
        provider, episodeNumber: 1, productionRevision: (await status()).productionRevision })
      expect(compiling.state).toBe('awaiting_author')
      await approve()
      const compiled = await waitForOperation(client, compiling.operationId!, 'committed')
      expect(compiled.result).toMatchObject({ provider, episodeNumber: 1, shots: 2 })
      await simulateMcpReplyLoss(page, compiling.operationId!)
      expect((await waitForOperation(client, compiling.operationId!, 'committed')).result).toEqual(compiled.result)
      const read = await invoke(client, 'motion_prompt_pack_read', { requestKey: 'motion-read-' + provider,
        packId: compiled.result?.packId, contentHash: compiled.result?.contentHash })
      await approve()
      const disclosed = await waitForOperation(client, read.operationId!, 'completed')
      const bytes = await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)
      expect(JSON.parse(bytes.toString())).toMatchObject({ schema: 'storyforge.motion-drama-prompt-pack', provider })
    }
    await run('quality-review', [])
    expect(await status()).toMatchObject({ phase: 'release-ready', shots: [
      expect.objectContaining({ hasImagePrompt: true, hasVideoPrompt: true }),
      expect.objectContaining({ hasImagePrompt: true, hasVideoPrompt: true }),
    ] })
    expect(calls).toBe(8)
    const ready = await status()
    const providers = ['seedance', 'runway', 'ltx']
    const previewArgs = { productionRevision: ready.productionRevision, episodeNumbers: [1], providers, label: '旧票前期交付' }
    expect((await invoke(client, 'motion_release_preview', { ...previewArgs, tier: 'reference-ready' })).state).toBe('conflict')
    const preview = await invoke(client, 'motion_release_preview', { ...previewArgs, tier: 'prompt-only' })
    expect(preview).toMatchObject({ state: 'available', result: { version: 1, episodes: [1], providers, shotCount: 2 } })
    const publishing = await invoke(client, 'motion_release_publish', { ...previewArgs,
      tier: 'prompt-only', previewHash: preview.result?.previewHash, requestKey: 'motion-publish-verified' })
    expect(publishing.state).toBe('awaiting_author')
    await approve()
    const published = await waitForOperation(client, publishing.operationId!, 'committed')
    await simulateMcpReplyLoss(page, publishing.operationId!)
    expect((await waitForOperation(client, publishing.operationId!, 'committed')).result).toEqual(published.result)
    const deliver = await invoke(client, 'work_release_export', { requestKey: 'motion-export-native-materials',
      releaseId: published.result?.releaseId, releaseHash: published.result?.releaseHash, format: 'material-zip' })
    expect(deliver.state).toBe('awaiting_author')
    await approve()
    const delivered = await waitForOperation(client, deliver.operationId!, 'completed')
    const { default: JSZip } = await import('jszip')
    const zip = await JSZip.loadAsync(await readMcpAttachment(client, delivered.result?.attachment as McpTestAttachment), { checkCRC32: true })
    const delivery = JSON.parse(await zip.file('manifest.json')!.async('string'))
    expect(delivery.releaseScope).toMatchObject({ providers, episodeNumbers: [1] })
    expect(delivery.promptPacks.map((pack: { provider: string }) => pack.provider)).toEqual(providers)

    modelBody = '已收到的迟到原答，缺少合法候选结构。'
    pauseNextResponse = true
    const current = await status()
    const generating = await invoke(client, 'motion_generate', { stage: 'series-bible', requestKey: 'motion-generate-held-response', episodeNumber: 1,
      adaptationRevision: current.revision, productionRevision: current.productionRevision, manifestHash: current.manifestHash })
    expect(generating.state).toBe('awaiting_author')
    await approve()
    await expect.poll(() => calls, { timeout: 20_000 }).toBe(9)
    const inFlight = ((await status()).tasks as { id: number; hasUnresolvedRequest: boolean; generation: number; lastSequence: number }[])
      .find(task => task.hasUnresolvedRequest)!
    const control = await invoke(client, 'motion_task_stop_waiting', {
      requestKey: 'motion-author-stop-waiting', runId: inFlight.id, generation: inFlight.generation, lastSequence: inFlight.lastSequence,
    })
    expect(control.state).toBe('awaiting_author')
    await approve()
    const stopped = await waitForOperation(client, control.operationId!, 'completed')
    expect(stopped.result).toMatchObject({ stoppedWaiting: true, hasUnresolvedRequest: true })
    await simulateMcpReplyLoss(page, control.operationId!)
    expect((await waitForOperation(client, control.operationId!, 'completed')).result).toEqual(stopped.result)
    unblockModel?.()
    await expect.poll(async () => (await invoke(client, 'motion_task_get', { runId: inFlight.id })).result?.respondedAttempts,
      { timeout: 20_000 }).toBe(1)
    const after = (await invoke(client, 'motion_task_get', { runId: inFlight.id })).result!
    expect(after).toMatchObject({ stoppedWaiting: true, requestedAttempts: 1 })
    expect(calls).toBe(9)
    expect((await invoke(client, 'work_release_list')).result?.releases).toEqual([expect.objectContaining({ releaseHash: published.result?.releaseHash })])
  } finally {
    unblockModel?.()
    await client.close()
  }
})

test('MCP uses the native longform worldview source, candidate revisions and adoption ledger', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(() => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({
      provider: 'custom', apiKey: 'worldview-mcp-fixture', model: 'worldview-mcp-fixture',
      baseUrl: 'https://worldview-mcp.invalid/v1', temperature: 0, maxTokens: 2000,
    }))
  })
  const value = '潮城的盐门每年随春汛开启，城中航道只有守门人能通行。'
  const revision = '春汛开盐门，引渡权由沿河居民公开选举产生。'
  const originalDraft = { field: 'worldOrigin', value }
  const malformed = '这一段来自模型，但不符合世界基座候选的 JSON 格式。'
  let requests = 0
  await page.route('https://worldview-mcp.invalid/v1/chat/completions', async route => {
    requests++
    expect(JSON.stringify(route.request().postDataJSON())).toContain('春汛的盐门')
    const content = requests === 2 ? malformed : JSON.stringify(requests === 3 ? { field: 'worldStructure', value } : originalDraft)
    await route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 100, completion_tokens: 30 } } })
  })
  await openHome(page)
  const longform = await createFixture(page, 'independent-work', '盐门志')
  const independent = await createFixture(page, 'world-engine', '隔壁世界')
  await page.goto('./home/settings?project=' + longform.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const conversationRef = async (runId: unknown) => {
    const run = await invoke(client, 'longform_conversation_run', { runId })
    expect(run.state, JSON.stringify(run)).toBe('available')
    const [candidate] = run.result?.candidates as { eventId: number }[]
    return { runId: runId as number, candidateEventId: candidate.eventId }
  }
  const conversationCandidate = async (ref: { runId: number; candidateEventId: number }) => {
    const result = await invoke(client, 'longform_candidate_get', ref)
    expect(result.state, JSON.stringify(result)).toBe('available')
    return result.result!
  }
  let runId: unknown
  try {
    const { result: fields } = await invoke(client, 'worldview_fields')
    expect(fields?.fields).toHaveLength(18)
    expect(fields?.fields).toContainEqual(expect.objectContaining({ field: 'worldOrigin', hasValue: false }))
    const source = { field: 'worldOrigin', sourceHash: fields?.sourceHash }
    const generated = await invoke(client, 'worldview_field_generate', {
      ...source, authorInstruction: '请写春汛的盐门。', mode: 'rewrite', requestKey: 'worldview-generate',
    })
    expect(generated.state).toBe('awaiting_author')
    await expect(dialog.getByText('请写春汛的盐门。', { exact: false })).toBeVisible()
    expect(requests).toBe(0)
    await approve()
    const pending = await waitForOperation(client, generated.operationId!, 'candidate_ready')
    runId = pending.result?.runId
    const oldRef = { runId, candidateHash: pending.result?.candidateHash }
    expect(pending.result).toMatchObject({ field: 'worldOrigin', runState: 'awaiting_confirmation',
      contextManifestHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect((await invoke(client, 'worldview_fields')).result?.sourceHash).toBe(fields?.sourceHash)
    expect((await invoke(client, 'worldview_fields')).result?.pendingCandidate).toMatchObject(oldRef)
    const nativeRef = await conversationRef(runId)
    const initial = await conversationCandidate(nativeRef)
    expect(initial).toMatchObject({ skillId: 'world-origin.worldview-field.v2', candidateHash: oldRef.candidateHash })
    const change = (key: string, current: Record<string, unknown>, change: object) => invoke(client, 'longform_candidate_change', {
      ...nativeRef, requestKey: key, candidateHash: current.candidateHash, expectedLastSequence: current.lastSequence, change,
    })
    expect(requests).toBe(1)

    const disclose = await invoke(client, 'worldview_candidate_read', { ...oldRef, requestKey: 'worldview-disclose' })
    expect(disclose).toMatchObject({ state: 'awaiting_author' })
    expect(disclose.result).toBeUndefined()
    await approve()
    const disclosed = await waitForOperation(client, disclose.operationId!, 'completed')
    expect(JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString())).toMatchObject(originalDraft)
    const invalid = await invoke(client, 'worldview_candidate_revise', {
      ...oldRef, requestKey: 'worldview-illegal-field', draft: JSON.stringify({ field: 'races', value: revision }),
    })
    expect(invalid.state).toBe('invalid_input')
    expect((await change('worldview-general-wrong-target', initial, {
      kind: 'edit', draft: JSON.stringify({ field: 'races', value: revision }),
    })).state).toBe('invalid_input')

    const rolledBack = await page.evaluate(async ({ projectId, candidateEventId, candidateHash, expectedLastSequence, draft }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const scopePath = '/storyforge/src/lib/workspace/scope.ts'
      const nativePath = '/storyforge/src/lib/agent/run/worldview-field-v2-durable.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const { resolveScope } = await import(scopePath) as typeof import('../../src/lib/workspace/scope')
      const { reviseWorldviewMasterCandidateV2 } = await import(nativePath) as typeof import('../../src/lib/agent/run/worldview-field-v2-durable')
      const scope = await resolveScope({ projectId })
      const readArtifacts = () => db.agentRunArtifacts.where('projectId').equals(projectId).count()
      const count = await readArtifacts()
      let authorityChecks = 0
      let error: string | null = null
      try {
        await reviseWorldviewMasterCandidateV2({ scope, eventId: candidateEventId, draft, authority: {
          candidateHash, expectedLastSequence, operationId: 'test-worldview-revoked-after-draft-write', async assertMayCommit() {
            if (++authorityChecks === 2) throw new Error('worldview authorization revoked at commit')
          },
        } })
      } catch (failure) { error = (failure as Error).message }
      return { artifactDelta: (await readArtifacts()) - count, authorityChecks, error }
    }, { projectId: longform.projectId, candidateEventId: nativeRef.candidateEventId, candidateHash: initial.candidateHash as string,
      expectedLastSequence: initial.lastSequence as number, draft: JSON.stringify({ ...originalDraft, value: '撤销后不可留存的作者输入。' }) })
    expect(rolledBack).toEqual({ artifactDelta: 0, authorityChecks: 2, error: 'worldview authorization revoked at commit' })
    expect(await conversationCandidate(nativeRef)).toEqual(initial)

    const staleAdoption = await invoke(client, 'worldview_candidate_adopt', { ...oldRef, requestKey: 'worldview-stale-adopt' })
    const edit = await change('worldview-author-revise', initial, { kind: 'edit', draft: JSON.stringify({ ...originalDraft, value: revision }) })
    expect(edit.state).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '拒绝请求', exact: true }).click()
    await waitForOperation(client, staleAdoption.operationId!, 'cancelled')
    await expect(dialog.getByText(revision, { exact: false })).toBeVisible()
    await dialog.getByRole('button', { name: '确认保存候选修改', exact: true }).click()
    const changed = await waitForOperation(client, edit.operationId!, 'completed')
    expect(changed.result?.candidateHash).not.toBe(oldRef.candidateHash)
    await simulateMcpReplyLoss(page, edit.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: edit.operationId })).toMatchObject({
      state: 'completed', result: { appliedCandidateHash: changed.result?.candidateHash },
    })
    expect(await invoke(client, 'worldview_candidate_adopt', { ...oldRef, requestKey: 'worldview-old-hash' })).toMatchObject({ state: 'conflict' })
    const adopt = await change('worldview-author-adopt', await conversationCandidate(nativeRef), { kind: 'adopt' })
    expect(adopt.state, JSON.stringify(adopt)).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '确认采纳候选', exact: true }).click()
    const adopted = await waitForOperation(client, adopt.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ runState: 'completed', liveStateMatches: true, terminalReceiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, adopt.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: adopt.operationId })).toMatchObject({
      state: 'committed', result: { terminalReceiptHash: adopted.result?.terminalReceiptHash },
    })
    const current = await invoke(client, 'worldview_fields')
    expect(current.result?.sourceHash).not.toBe(source.sourceHash)
    expect(await invoke(client, 'worldview_field_read', { ...source, requestKey: 'worldview-stale-source' })).toMatchObject({ state: 'conflict' })
    const read = await invoke(client, 'worldview_field_read', {
      ...source, sourceHash: current.result?.sourceHash, requestKey: 'worldview-read-saved-field',
    })
    await approve()
    const saved = await waitForOperation(client, read.operationId!, 'completed')
    expect(JSON.parse((await readMcpAttachment(client, saved.result?.attachment as McpTestAttachment)).toString())).toMatchObject({
      field: 'worldOrigin', value: revision, worldGroupId: null,
    })
    const nextGeneration = (requestKey: string) => invoke(client, 'worldview_field_generate', {
      field: 'worldStructure', sourceHash: current.result?.sourceHash, authorInstruction: '请写春汛的盐门。', mode: 'rewrite', requestKey,
    })
    const invalidGeneration = await nextGeneration('worldview-invalid-native-response')
    await approve()
    const incomplete = await waitForOperation(client, invalidGeneration.operationId!, 'needs_verification')
    const run = { runId: incomplete.result?.runId, expectedLastSequence: incomplete.result?.lastSequence }
    expect(run.runId).toEqual(expect.any(Number))
    const received = await invoke(client, 'worldview_run_received_read', { ...run, requestKey: 'worldview-received-native-text' })
    expect(received).toMatchObject({ state: 'awaiting_author' })
    await approve()
    const disclosedText = await waitForOperation(client, received.operationId!, 'completed')
    expect((await readMcpAttachment(client, disclosedText.result?.attachment as McpTestAttachment)).toString()).toBe(malformed)
    const end = await invoke(client, 'worldview_run_end', { ...run, requestKey: 'worldview-end-native-run' })
    await approve()
    await waitForOperation(client, end.operationId!, 'cancelled')
    await simulateMcpReplyLoss(page, end.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: end.operationId })).toMatchObject({
      state: 'cancelled', result: { runId: run.runId },
    })
    expect(await invoke(client, 'worldview_run_received_read', { ...run, requestKey: 'worldview-received-old-sequence' })).toMatchObject({ state: 'conflict' })
    expect(requests).toBe(2)

    const another = await nextGeneration('worldview-rejected-candidate')
    await approve()
    const anotherCandidate = await waitForOperation(client, another.operationId!, 'candidate_ready')
    const reject = await invoke(client, 'worldview_candidate_reject', {
      runId: anotherCandidate.result?.runId, candidateHash: anotherCandidate.result?.candidateHash, requestKey: 'worldview-reject-candidate',
    })
    await approve()
    await waitForOperation(client, reject.operationId!, 'cancelled')
    expect((await invoke(client, 'worldview_fields')).result?.sourceHash).toBe(current.result?.sourceHash)
    expect(requests).toBe(3)
  } finally {
    await client.close()
  }
  await page.goto('./home/settings?project=' + independent.projectId)
  const neighbor = await connect(page, '授权读取当前工作区')
  try {
    expect(await invoke(neighbor, 'worldview_candidate_get', { runId })).toMatchObject({ state: 'not_available' })
  } finally {
    await neighbor.close()
  }
})

test('MCP short-novel candidates require separate author approval for the model, disclosure and adoption', async ({ page }) => {
  test.setTimeout(150_000)
  await page.addInitScript(() => {
    localStorage.setItem('storyforge-ai-config', JSON.stringify({
      provider: 'ollama', apiKey: '', model: 'storyforge-short-fixture',
      baseUrl: 'http://localhost:1234/v1', temperature: 0, maxTokens: 0,
    }))
  })
  await installBrowserServiceCapacityFixtureV1(page, {
    provider: 'ollama', baseUrl: 'http://localhost:1234/v1', model: 'storyforge-short-fixture',
  }, 64000)
  const brief = {
    version: 1, premise: '灯船在雨夜找到一个没有主人的港口。', coreChange: '守船人决定给失去码头的人留一盏灯。',
    dominantEmotion: '清冷转为温暖', pointOfView: 'third-limited', tense: 'past', audience: '中文短篇读者',
    storyPromise: '在结尾写清谁点亮了最后一盏灯。', mustKeep: ['雨夜', '灯船'], forbidden: ['梦醒结束'],
    targetWordCount: 5000, chapterCount: 3,
  }
  const design = {
    version: 1, protagonist: '看守灯船的老乔。', desire: '有人可以回港。', pressure: '冬雨涨水，渡船找不到河口。',
    escalation: ['雾起', '风使油灯熄灭', '一条空船从上游漂来'],
    irreversibleTurn: '老乔把最后的灯油倒进船灯。', climaxChoice: '留在灯船上引路。', endingImage: '早晨雨落在码头的绳结上。',
    aftertaste: '给予别人归途也给自己找到方向。', thematicQuestion: '谁有权点亮废港的灯？',
  }
  let calls = 0
  await page.route('http://localhost:1234/v1/chat/completions', async route => {
    const content = JSON.stringify(++calls === 1 ? brief : design)
    await route.fulfill({ json: { choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 } } })
  })
  await openHome(page)
  const scope = await page.evaluate(async () => {
    const url = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(url) as typeof import('../../src/lib/workspace/create-workspace')
    return (await createWorkspace({
      name: '回港的灯船', description: '', genres: [], status: 'drafting', targetWordCount: 5000,
    }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'short' })).scope
  })
  await page.goto('./home/settings?project=' + scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const status = await invoke(client, 'short_novel_get')
    expect(status.result).toMatchObject({ briefConfirmed: false, designConfirmed: false, pendingCandidate: null })
    expect(await invoke(client, 'short_novel_candidate_generate', {
      stage: 'chapter-draft', sourceHash: status.result?.sourceHash, requestKey: 'short-missing-chapter',
    })).toMatchObject({ state: 'invalid_input' })
    const args = { stage: 'brief', sourceHash: status.result?.sourceHash, authorInstruction: '保留雨夜的灯船。', requestKey: 'short-generate-brief' }
    const request = await invoke(client, 'short_novel_candidate_generate', args)
    expect(request).toMatchObject({ state: 'awaiting_author' })
    await expect(dialog.getByText('保留雨夜的灯船。', { exact: true })).toBeVisible()
    expect(calls).toBe(0)
    await approve()
    const generated = await waitForOperation(client, request.operationId!, 'candidate_ready')
    expect(calls).toBe(1)
    expect(generated.result).toMatchObject({ stage: 'brief', manuscriptHash: status.result?.manuscriptHash,
      contextManifestHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect((await invoke(client, 'short_novel_get')).result).toMatchObject({ briefConfirmed: false, pendingCandidate: generated.result })
    const candidate = { runId: generated.result?.runId, candidateHash: generated.result?.candidateHash }
    const read = await invoke(client, 'short_novel_candidate_read', { ...candidate, requestKey: 'short-read-exact-brief' })
    expect(read).toMatchObject({ state: 'awaiting_author' })
    expect(read.result).toBeUndefined()
    await approve()
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    const bytes = await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)
    const original = JSON.parse(bytes.toString()) as { modelOutputHash: string; productionRevision: number; payload: typeof brief }
    expect(original.payload).toEqual(brief)

    const pendingAdopt = await invoke(client, 'short_novel_candidate_adopt', { ...candidate, requestKey: 'short-stale-author-edit' })
    const draftKey = 'candidate:' + original.modelOutputHash + ':' + original.productionRevision
    const writeDraft = (content: object) => page.evaluate(async ({ scope, draftKey, content }) => {
      const url = '/storyforge/src/lib/short-novel/author-drafts.ts'
      const { saveShortAuthorDraft } = await import(url) as typeof import('../../src/lib/short-novel/author-drafts')
      await saveShortAuthorDraft(scope, draftKey, JSON.stringify(content))
    }, { scope, draftKey, content })
    await writeDraft({ ...brief, premise: '作者改动的方向仍待确认。' })
    await approve()
    await waitForOperation(client, pendingAdopt.operationId!, 'conflict')
    expect((await invoke(client, 'short_novel_get')).result).toMatchObject({ briefConfirmed: false })
    await writeDraft(brief)
    const adoption = await invoke(client, 'short_novel_candidate_adopt', { ...candidate, requestKey: 'short-adopt-exact-brief' })
    await approve()
    const adopted = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ candidateHash: candidate.candidateHash, receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, adoption.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: adoption.operationId })).toMatchObject({
      state: 'committed', result: { candidateHash: candidate.candidateHash, receiptHash: adopted.result?.receiptHash },
    })
    expect(await invoke(client, 'short_novel_candidate_generate', args)).toMatchObject({ state: 'committed', operationId: request.operationId })
    expect(calls).toBe(1)

    const nextSource = await invoke(client, 'short_novel_get')
    expect(nextSource.result).toMatchObject({ briefConfirmed: true, designConfirmed: false, pendingCandidate: null })
    const next = await invoke(client, 'short_novel_candidate_generate', {
      stage: 'story-design', sourceHash: nextSource.result?.sourceHash, requestKey: 'short-generate-design',
    })
    await approve()
    const nextCandidate = await waitForOperation(client, next.operationId!, 'candidate_ready')
    const rejected = await invoke(client, 'short_novel_candidate_reject', {
      runId: nextCandidate.result?.runId, candidateHash: nextCandidate.result?.candidateHash, requestKey: 'short-reject-design',
    })
    await approve()
    await waitForOperation(client, rejected.operationId!, 'cancelled')
    expect((await invoke(client, 'short_novel_get')).result).toMatchObject({ briefConfirmed: true, designConfirmed: false, pendingCandidate: null })
    expect(calls).toBe(2)
  } finally {
    await client.close()
  }
})

test('MCP derives independent worlds from confirmed long and short novels and preserves their source owners', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const long = await createFixture(page, 'independent-work', '原始长篇小说')
  const previewNovel = await createFixture(page, 'independent-work', '原始预览小说')
  const shortId = await page.evaluate(async () => {
    const url = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(url) as typeof import('../../src/lib/workspace/create-workspace')
    const { scope } = await createWorkspace({
      name: '原始短篇小说', description: '', genres: [], status: 'drafting', targetWordCount: 8_000,
    }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'short' })
    return scope.projectId
  })
  for (const item of [
    { projectId: long.projectId, title: '原始长篇小说', type: 'long-novel', publish: true, formatVersion: 3 },
    { projectId: shortId, title: '原始短篇小说', type: 'short-novel', publish: false, formatVersion: 3 },
    { projectId: previewNovel.projectId, title: '原始预览小说', type: 'long-novel', publish: false, formatVersion: 4 },
  ]) {
    await page.goto('./home/settings?project=' + item.projectId + (item.formatVersion === 4 ? '&narrative-preview=1' : ''))
    const client = await connect(page, '授权操作当前工作区')
    try {
      const proof = await invoke(client, 'work_world_preview')
      expect(proof.result).toMatchObject({ title: item.title, scope: 'all-confirmed-canon', formatVersion: item.formatVersion })
      const args = { sourcePreviewHash: proof.result?.sourcePreviewHash, targetName: item.title + '衍生世界', publish: item.publish }
      const stale = await invoke(client, 'work_world_derive', {
        ...args, sourcePreviewHash: '0'.repeat(64), requestKey: 'reject-wrong-novel-proof',
      })
      expect(stale.state).toBe('conflict')
      const request = await invoke(client, 'work_world_derive', { ...args, requestKey: 'derive-native-novel-world' })
      expect(request.state).toBe('awaiting_author')
      const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
      await expect(dialog.getByText('新世界 · ' + args.targetName, { exact: true })).toBeVisible()
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const verified = await waitForOperation(client, request.operationId!, 'committed')
      expect(verified.result).toMatchObject({
        derivation: { sourceKind: item.type, sourceWorkCode: proof.result?.sourceWorkCode },
        workspace: { name: args.targetName, worldCode: expect.stringMatching(/^W-/) },
        revision: { revision: 1, contentHash: expect.stringMatching(/^[0-9a-f]{64}$/) },
        release: item.publish ? expect.objectContaining({ version: 1 }) : null,
      })
      expect((await invoke(client, 'workspace_get')).result).toMatchObject({
        projectId: item.projectId, purpose: 'independent-work', work: { title: item.title },
      })
      expect(await invoke(client, 'work_world_derive', { ...args, requestKey: 'derive-native-novel-world' })).toMatchObject({
        state: 'committed', operationId: request.operationId, result: verified.result,
      })
      if (item.formatVersion === 3 && item.publish) {
        const pending = await invoke(client, 'work_world_derive', { ...args, requestKey: 'derive-native-novel-stale-approval' })
        expect(pending.state).toBe('awaiting_author')
        await page.evaluate(async projectId => {
          const url = '/storyforge/src/lib/workspace/works.ts'
          const { updateActiveWork } = await import(url) as typeof import('../../src/lib/workspace/works')
          await updateActiveWork(projectId, { title: '作者在确认前更新了长篇标题' })
        }, item.projectId)
        await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
        await waitForOperation(client, pending.operationId!, 'conflict')
      }
    } finally {
      await client.close()
    }
  }
})

test('MCP freezes and publishes the exact author-confirmed world snapshot', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const source = await createFixture(page, 'world-engine', '要封存的作者世界')
  await page.goto('./home/settings?project=' + source.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const sections = ['foundation']
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const preview = await invoke(client, 'world_revision_preview', { sections })
    expect(preview.result?.revisionHash).toMatch(/^[0-9a-f]{64}$/)
    const staleRequest = await invoke(client, 'world_revision_freeze', {
      sections, revisionHash: preview.result?.revisionHash, label: '不再匹配的确认', requestKey: 'stale-world-seal-v1',
    })
    expect(staleRequest.state).toBe('awaiting_author')
    await page.evaluate(async id => {
      const path = '/storyforge/src/stores/location.ts'
      const { useLocationStore } = await import(path) as typeof import('../../src/stores/location')
      await useLocationStore.getState().addLocation({
        projectId: id, name: '新码头', parentId: null, tags: '[]', description: '作者确认前的新内容。', significance: '', sortOrder: 0,
      })
    }, source.projectId)
    await approve()
    await waitForOperation(client, staleRequest.operationId!, 'conflict')
    const unchanged = await invoke(client, 'world_revision_list')
    expect(unchanged.result?.revisions).toEqual([])

    const newPreview = await invoke(client, 'world_revision_preview', { sections })
    const freeze = await invoke(client, 'world_revision_freeze', {
      sections, revisionHash: newPreview.result?.revisionHash, label: '作者确认的港口', requestKey: 'confirmed-world-seal-v1',
    })
    await expect(dialog.getByText('封存世界草稿', { exact: true })).toBeVisible()
    await approve()
    const frozen = await waitForOperation(client, freeze.operationId!, 'committed')
    expect(frozen.result?.revisionHash).toBe(newPreview.result?.revisionHash)
    const args = { revisionId: frozen.result?.revisionId, revisionHash: frozen.result?.revisionHash, requestKey: 'publish-author-world-v1' }
    const publication = await invoke(client, 'world_release_publish', args)
    expect(publication.state).toBe('awaiting_author')
    expect((await invoke(client, 'world_release_list')).result?.releases).toEqual([])
    await approve()
    const published = await waitForOperation(client, publication.operationId!, 'committed')
    expect(published.result).toMatchObject({ releaseHash: frozen.result?.revisionHash, label: '作者确认的港口', version: 1 })
    expect(await invoke(client, 'world_release_publish', args)).toMatchObject({ operationId: publication.operationId, state: 'committed' })
    expect((await invoke(client, 'world_release_list')).result?.releases).toHaveLength(1)
  } finally {
    await client.close()
  }
})

test('MCP preserves the native world package declaration through sharing, read-only storage and editable import', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const author = await createFixture(page, 'world-engine', '鸢尾港原世界')
  const target = await createFixture(page, 'world-engine', '来源收藏世界')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const pickPackage = (name: string, buffer: Buffer) => dialog.getByLabel('选择 MCP 世界分享包')
    .setInputFiles({ name, mimeType: 'application/json', buffer })
  async function readExport(client: Client, operation: ToolResponse) {
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const receipt = await waitForOperation(client, operation.operationId!, 'completed')
    const file = receipt.result?.attachment as McpTestAttachment
    const bytes = await readMcpAttachment(client, file)
    return { bytes, receipt, file }
  }

  await page.goto('./home/settings?project=' + author.projectId)
  const publisher = await connect(page, '授权操作当前工作区')
  let licensed!: Awaited<ReturnType<typeof readExport>>
  let restricted!: Awaited<ReturnType<typeof readExport>>
  try {
    const preview = await invoke(publisher, 'world_revision_preview')
    const freeze = await invoke(publisher, 'world_revision_freeze', {
      revisionHash: preview.result?.revisionHash, label: '鸢尾港设定', requestKey: 'world-wire-seal-123',
    })
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const sealed = await waitForOperation(publisher, freeze.operationId!, 'committed')
    const publication = await invoke(publisher, 'world_release_publish', {
      requestKey: 'world-wire-publish-123', revisionId: sealed.result?.revisionId, revisionHash: sealed.result?.revisionHash,
    })
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const published = await waitForOperation(publisher, publication.operationId!, 'committed')
    const args = {
      releaseId: published.result?.releaseId, releaseHash: published.result?.releaseHash,
      authorName: '林岚', attribution: '鸢尾港设定 · 林岚', license: 'CC-BY-NC-4.0', contentWarnings: ['风暴'],
      allowedUses: { 'world-remix': false, ttrpg: true, 'character-interaction': false, 'ai-town': false,
        'text-adventure': false, avg: false, 'text-open-world': false },
    }
    const denied = await invoke(publisher, 'world_release_export_package', {
      ...args, releaseHash: 'f'.repeat(64), requestKey: 'world-wire-wrong-hash',
    })
    expect(denied.state).toBe('conflict')
    const first = await invoke(publisher, 'world_release_export_package', { ...args, requestKey: 'world-wire-restricted' })
    expect(first).toMatchObject({ state: 'awaiting_author' })
    expect(first.result).toBeUndefined()
    await expect(dialog.getByText('鸢尾港设定 · 林岚', { exact: false })).toBeVisible()
    await expect(dialog.getByText('复制并改编世界 · 不允许', { exact: true })).toBeVisible()
    restricted = await readExport(publisher, first)
    expect(JSON.parse(restricted.bytes.toString()).manifest.allowedUses).toEqual(args.allowedUses)
    const allowedUses = { ...args.allowedUses, 'world-remix': true }
    const second = await invoke(publisher, 'world_release_export_package', {
      ...args, allowedUses, requestKey: 'world-wire-allowed',
    })
    licensed = await readExport(publisher, second)
    expect(licensed.receipt.result).toMatchObject({ manifest: { releaseHash: args.releaseHash, allowedUses } })
    expect(licensed.receipt.result?.packageDigest).not.toBe(restricted.receipt.result?.packageDigest)
  } finally {
    await publisher.close()
  }

  await page.goto('./home/settings?project=' + target.projectId)
  const recipient = await connect(page, '授权操作当前工作区')
  try {
    expect((await invoke(recipient, 'world_source_list')).result?.sources).toEqual([])
    const attach = await invoke(recipient, 'world_source_attach', { requestKey: 'world-wire-read-only' })
    await pickPackage('read-only.storyforge.json', restricted.bytes)
    await expect(dialog.getByText('复制并改编世界 · 不允许', { exact: true })).toBeVisible()
    expect((await invoke(recipient, 'world_source_list')).result?.sources).toEqual([])
    await dialog.getByRole('button', { name: '确认保存', exact: true }).click()
    const receipt = await waitForOperation(recipient, attach.operationId!, 'committed')
    const declaration = receipt.result?.declaration as { declarationHash: string; packageDigest: string }
    expect(declaration.packageDigest).toBe(restricted.receipt.result?.packageDigest)
    expect((await invoke(recipient, 'world_source_list')).result?.sources).toMatchObject([{ declaration }])
    expect((await invoke(recipient, 'world_release_list')).result?.releases).toEqual([])
    expect((await invoke(recipient, 'world_revision_list')).result?.revisions).toEqual([])
    const cached = await page.evaluate(async projectId => {
      const url = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(url) as typeof import('../../src/lib/db/schema')
      const release = await db.worldReleases.where('projectId').equals(projectId).first()
      return { releaseId: release?.id, releaseHash: release?.contentHash }
    }, target.projectId)
    expect((await invoke(recipient, 'world_release_describe', cached)).state).toBe('not_available')
    expect((await invoke(recipient, 'world_source_list', { afterReceiptId: receipt.result?.receiptId })).result?.sources).toEqual([])
    const exported = await invoke(recipient, 'world_source_export', {
      declarationHash: declaration.declarationHash, requestKey: 'world-wire-original',
    })
    const original = await readExport(recipient, exported)
    expect(original.bytes.equals(restricted.bytes)).toBe(true)
  } finally {
    await recipient.close()
  }

  await page.goto('./home/settings')
  const importer = await connect(page, '授权导入新工作区')
  try {
    const request = { requestKey: 'world-wire-import-editable' }
    const queued = await invoke(importer, 'project_import_world_package', request)
    await pickPackage('read-only.storyforge.json', restricted.bytes)
    await expect(dialog.getByRole('alert')).toContainText('world-remix=false')
    await expect(dialog.getByRole('button', { name: '确认导入', exact: true })).toBeDisabled()
    await pickPackage('editable.storyforge.json', licensed.bytes)
    await expect(dialog.getByText('复制并改编世界 · 允许', { exact: true })).toBeVisible()
    const preflight = await invoke(importer, 'operation_get', { operationId: queued.operationId })
    expect(preflight.result).toMatchObject({ sha256: licensed.file.sha256, declaration: { license: 'CC-BY-NC-4.0' } })
    await dialog.getByRole('button', { name: '确认导入', exact: true }).click()
    const imported = await waitForOperation(importer, queued.operationId!, 'committed')
    const workspace = imported.result?.workspace as { projectId: number; world: { code: string; name: string; identityKind: string } }
    expect(workspace.world).toMatchObject({ name: '鸢尾港原世界', identityKind: 'world-draft' })
    expect(workspace.projectId).not.toBe(author.projectId)
    expect(workspace.projectId).not.toBe(target.projectId)
    expect(imported.result).toMatchObject({ sourceSha256: licensed.file.sha256, declaration: {
      packageDigest: licensed.receipt.result?.packageDigest, allowedUses: { 'world-remix': true },
    } })
    expect(await invoke(importer, 'project_import_world_package', request)).toMatchObject({ operationId: queued.operationId, state: 'committed' })
    await page.goto('.' + imported.result?.path)
    await expect(page.getByLabel('选择来源声明').locator('option').filter({ hasText: '林岚' })).toHaveCount(1)
  } finally {
    await importer.close()
  }
})

test('MCP exports the native text of the authorized manuscript after disclosure approval', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const projectId = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
    const { scope } = await createWorkspace({
      name: '熔炉的原生稿件', description: '', genres: [], status: 'drafting', targetWordCount: 30_000,
    }, {
      purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
      importedNovelText: '第一章 风雨\n潮声翻过北堤。\n第二章 回信\n林中寄来一封信。',
    })
    await createWorkspace({
      name: '隔离手稿', description: '', genres: [], status: 'drafting', targetWordCount: 30_000,
    }, {
      purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
      importedNovelText: '第一章 隔离\n潮声暗号不得披露。',
    })
    return scope.projectId
  })
  const native = await page.evaluate(async id => {
    const path = '/storyforge/src/lib/export/text-export.ts'
    const { exportProjectMarkdown } = await import(path) as typeof import('../../src/lib/export/text-export')
    return exportProjectMarkdown(id)
  }, projectId)
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const output = await invoke(client, 'work_export_text', { format: 'markdown', requestKey: 'export-native-manuscript-e2e' })
    expect(output.state).toBe('awaiting_author')
    expect(output.result).toBeUndefined()
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await expect(dialog.getByText('导出当前小说正文', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const exported = await waitForOperation(client, output.operationId!, 'completed')
    const attachment = exported.result?.attachment as { id: string; size: number; sha256: string }
    const part = await invoke(client, 'attachment_read', { attachmentId: attachment.id, offset: 0, length: attachment.size })
    const manuscript = Buffer.from(part.result?.data as string, 'base64')
    expect(manuscript.toString('utf8')).toBe(native)
    expect(native.indexOf('潮声翻过北堤。')).toBeLessThan(native.indexOf('林中寄来一封信。'))
    expect(createHash('sha256').update(manuscript).digest('hex')).toBe(attachment.sha256)
    const listing = await invoke(client, 'work_chapter_list')
    const chapters = listing.result?.chapters as { chapterId: number; title: string; expectedRevision: string }[]
    expect(chapters).toHaveLength(2)
    const [chapter] = chapters
    expect(chapter.expectedRevision).toMatch(/^[0-9a-f]{64}$/)
    const input = { chapterId: chapter.chapterId, expectedRevision: chapter.expectedRevision, format: 'html', requestKey: 'read-native-chapter-e2e' }
    const stale = await invoke(client, 'work_chapter_read', { ...input, expectedRevision: '0'.repeat(64), requestKey: 'stale-native-chapter-e2e' })
    expect(stale.state).toBe('conflict')
    const chapterFile = await invoke(client, 'work_chapter_read', input)
    expect(chapterFile.state).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const chapterRead = await waitForOperation(client, chapterFile.operationId!, 'completed')
    const chapterAttachment = chapterRead.result?.attachment as { id: string; size: number }
    const chapterPart = await invoke(client, 'attachment_read', { attachmentId: chapterAttachment.id, offset: 0, length: chapterAttachment.size })
    const html = Buffer.from(chapterPart.result?.data as string, 'base64').toString('utf8')
    expect(html).toContain('潮声翻过北堤。')
    expect(html).not.toContain('林中寄来一封信。')
    const search = await invoke(client, 'workspace_search', {
      query: '潮声', kind: 'chapters', requestKey: 'search-native-chapter-e2e',
    })
    expect(search).toMatchObject({ state: 'awaiting_author' })
    expect(search.result).toBeUndefined()
    await expect(dialog.getByText('搜索词 · 潮声', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const searchResult = await waitForOperation(client, search.operationId!, 'completed')
    expect(searchResult.result).toMatchObject({ count: 1, truncated: false })
    const searchAttachment = searchResult.result?.attachment as { id: string; size: number }
    const searchPart = await invoke(client, 'attachment_read', {
      attachmentId: searchAttachment.id, offset: 0, length: searchAttachment.size,
    })
    const hits = Buffer.from(searchPart.result?.data as string, 'base64').toString('utf8')
    expect(JSON.parse(hits)).toMatchObject([{ key: 'chapter:' + chapter.chapterId, excerpt: expect.stringContaining('潮声翻过北堤。') }])
    expect(hits).not.toContain('暗号不得披露')
    const open = await invoke(client, 'workspace_open', { page: 'backups', requestKey: 'open-native-backup-view-e2e' })
    expect(open.state).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    await waitForOperation(client, open.operationId!, 'completed')
    await expect(page).toHaveURL(new RegExp('/home/data\\?project=' + projectId + '$'))
    expect((await invoke(client, 'workspace_get')).result?.projectId).toBe(projectId)
  } finally {
    await client.close()
  }
})

test('MCP saves reviewed chapter formatting and exact registered text replacement with native recovery evidence', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const projectIds = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
    return Promise.all(['原稿', '相邻作品'].map(async name => {
      const { scope } = await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
        { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
          importedNovelText: '第一章 夜渡\n北堤的旧路灯。\n第二章 回信\n北堤的潮水。' })
      return scope.projectId
    }))
  })
  await page.goto('./home/settings?project=' + projectIds[0])
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const chapters = async () => {
    const result = (await invoke(client, 'work_chapter_list')).result?.chapters as { chapterId: number; expectedRevision: string }[]
    return result.map(({ chapterId, expectedRevision }) => ({ chapterId, expectedRevision }))
  }
  try {
    const [original] = await chapters()
    const desired = { body: { format: 'markdown', content: '**北堤**之上照起一盏灯。\n灯光穿过薄雾。' } }
    const staleSave = await invoke(client, 'work_chapter_save', { ...original, ...desired, requestKey: 'chapter-stale-save' })
    expect(staleSave.state).toBe('awaiting_author')
    await expect(dialog.getByText('拟保存内容')).toBeVisible()
    await page.evaluate(async chapterId => {
      const path = '/storyforge/src/stores/chapter.ts'
      const { useChapterStore } = await import(path) as typeof import('../../src/stores/chapter')
      await useChapterStore.getState().updateChapter(chapterId, { content: '<p>作者已写：北堤潮汐。</p>' })
    }, original.chapterId)
    await approve()
    await waitForOperation(client, staleSave.operationId!, 'conflict')

    const [current] = await chapters()
    const save = await invoke(client, 'work_chapter_save', { ...current, ...desired, requestKey: 'chapter-save-author-body' })
    expect(save.state).toBe('awaiting_author')
    await expect(dialog.getByText(/作者已写：北堤潮汐/)).toBeVisible()
    await expect(dialog.getByText(/<strong>北堤<\/strong>/)).toBeVisible()
    await approve()
    const saved = await waitForOperation(client, save.operationId!, 'committed')
    expect(saved.result).toMatchObject({ changed: true, changedRecords: 1, chapter: { chapterId: current.chapterId },
      snapshotId: expect.any(Number), postStateHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const savedChapter = (await chapters())[0]
    expect(savedChapter.expectedRevision).not.toBe(current.expectedRevision)
    const read = await invoke(client, 'work_chapter_read', { ...savedChapter, format: 'markdown', requestKey: 'chapter-read-saved-author-text' })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const exact = await waitForOperation(client, read.operationId!, 'completed')
    expect((await readMcpAttachment(client, exact.result?.attachment as McpTestAttachment)).toString()).toContain('**北堤**之上照起一盏灯。')

    const targetSet = await invoke(client, 'work_text_replace_targets')
    expect(targetSet.result?.targets).toEqual(expect.arrayContaining([expect.objectContaining({ target: 'chapters' })]))
    const replace = { query: '北堤', replacement: '南浦', targets: ['chapters'] }
    const preview = await invoke(client, 'work_text_replace_preview', { ...replace, requestKey: 'registered-replacement-preview' })
    expect(preview.state).toBe('awaiting_author')
    await approve()
    const reviewed = await waitForOperation(client, preview.operationId!, 'completed')
    expect(reviewed.result).toMatchObject({ changedRecords: 2, changeCount: 2 })
    const previewArtifact = JSON.parse((await readMcpAttachment(client, reviewed.result?.attachment as McpTestAttachment)).toString()) as { changes: { before: object; after: object; baseline?: string }[] }
    expect(previewArtifact.changes).toHaveLength(2)
    expect(previewArtifact.changes[0]).toMatchObject({
      before: { content: expect.stringContaining('<strong>北堤</strong>') },
      after: { content: expect.stringContaining('<strong>南浦</strong>') },
    })
    expect(previewArtifact.changes[0].baseline).toBeUndefined()

    const apply = await invoke(client, 'work_text_replace_apply', {
      ...replace, previewHash: reviewed.result?.previewHash, requestKey: 'registered-replacement-apply',
    })
    expect(apply.state).toBe('awaiting_author')
    await expect(dialog.getByText(/<strong>南浦<\/strong>/)).toBeVisible()
    await approve()
    const applied = await waitForOperation(client, apply.operationId!, 'committed')
    expect(applied.result).toMatchObject({ changedRecords: 2, changeCount: 2 })
    await simulateMcpReplyLoss(page, apply.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: apply.operationId })).toMatchObject({ state: 'committed', result: applied.result })
    expect((await invoke(client, 'work_text_replace_apply', {
      ...replace, previewHash: reviewed.result?.previewHash, requestKey: 'registered-replacement-stale',
    })).state).toBe('conflict')

    const actual = await page.evaluate(async ({ ids, snapshotId, operationId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const [mine, foreign, snapshot] = await Promise.all([
        db.chapters.where('projectId').equals(ids[0]).toArray(), db.chapters.where('projectId').equals(ids[1]).toArray(), db.snapshots.get(snapshotId),
      ])
      return { mine: mine.map(chapter => chapter.content).join(''), foreign: foreign.map(chapter => chapter.content).join(''),
        backupWasOriginal: snapshot?.data.includes('北堤'), receiptWasNative: snapshot?.authorEditReceipt?.operationId === operationId }
    }, { ids: projectIds, snapshotId: applied.result?.snapshotId as number, operationId: apply.operationId })
    expect(actual).toMatchObject({ mine: expect.stringContaining('<strong>南浦</strong>'),
      foreign: expect.stringContaining('北堤的旧路灯。'), backupWasOriginal: true, receiptWasNative: true })
  } finally { await client.close() }
})

test('MCP revises the native outline and verifies manuscript cascades and recovery', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const seed = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const databasePath = '/storyforge/src/lib/db/schema.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(databasePath) as typeof import('../../src/lib/db/schema')
    const create = (name: string) => createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 雾港\n河岸旧灯。\n第二章 北渡\n船上的回信。' })
    const own = await create('大纲原稿')
    const other = await create('大纲邻稿')
    const foreignNode = await db.outlineNodes.where('projectId').equals(other.scope.projectId).first()
    return { projectId: own.scope.projectId, foreignNodeId: foreignNode!.id! }
  })
  await page.goto('./home/settings?project=' + seed.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  type Node = { nodeId: number; parentId: number | null; title: string; kind: string; order: number }
  type Outline = { nodes: Node[]; expectedRevision: string }
  const tree = async () => {
    const result = await invoke(client, 'work_outline_list')
    expect(result.state).toBe('available')
    return result.result as unknown as Outline
  }
  const write = (change: Record<string, unknown>, requestKey: string, expectedRevision: string) =>
    invoke(client, 'work_outline_write', { requestKey, expectedRevision, change })
  const commit = async (change: Record<string, unknown>, requestKey: string) => {
    const op = await write(change, requestKey, (await tree()).expectedRevision)
    expect(op.state).toBe('awaiting_author')
    await approve()
    return waitForOperation(client, op.operationId!, 'committed')
  }
  try {
    const initial = await tree()
    const [first, second] = initial.nodes.filter(node => node.kind === 'chapter')
    const originalChapters = (await invoke(client, 'work_chapter_list')).result?.chapters as { chapterId: number }[]
    expect(originalChapters).toHaveLength(2)
    expect((await write({ type: 'remove', nodeId: seed.foreignNodeId }, 'outline-foreign-remove', initial.expectedRevision)).state).toBe('not_available')
    expect((await write({ type: 'reorder', nodeIds: [first.nodeId, first.nodeId] }, 'outline-duplicate-siblings', initial.expectedRevision)).state).toBe('invalid_input')

    const stale = await write({ type: 'edit', nodeId: first.nodeId, title: '旧确认', summary: '这个请求不能覆盖新稿。' },
      'outline-stale-confirm', initial.expectedRevision)
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async nodeId => {
      const outlinePath = '/storyforge/src/stores/outline.ts'
      const { useOutlineStore } = await import(outlinePath) as typeof import('../../src/stores/outline')
      await useOutlineStore.getState().updateNode(nodeId, { summary: '作者已经保存的新摘要。' })
    }, first.nodeId)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')

    const older = await commit({ type: 'add', kind: 'volume', parentId: null, title: '雾港卷', summary: '' }, 'outline-add-old-volume')
    const oldVolumeId = (older.result?.outlineChange as { changedNodeIds: number[] }).changedNodeIds[0]
    await commit({ type: 'move', nodeId: first.nodeId, parentId: oldVolumeId, position: 0 }, 'outline-move-older-manuscript')
    const added = await commit({ type: 'add', kind: 'volume', parentId: null, title: '外海卷', summary: '上半卷。\n下半卷。' }, 'outline-add-volume')
    const newVolumeId = (added.result?.outlineChange as { changedNodeIds: number[] }).changedNodeIds[0]
    const addingChapter = await commit({ type: 'add', kind: 'chapter', parentId: newVolumeId, title: '返航', summary: '' }, 'outline-add-chapter')
    const newChapterId = (addingChapter.result?.outlineChange as { changedNodeIds: number[] }).changedNodeIds[0]
    await commit({ type: 'move', nodeId: second.nodeId, parentId: newVolumeId, position: 1 }, 'outline-move-manuscript')
    await commit({ type: 'reorder', nodeIds: [second.nodeId, newChapterId] }, 'outline-reorder-chapters')
    expect((await tree()).nodes.filter(node => node.parentId === newVolumeId)).toEqual(expect.arrayContaining([
      expect.objectContaining({ nodeId: second.nodeId, order: 0 }),
      expect.objectContaining({ nodeId: newChapterId, order: 1 }),
    ]))
    await commit({ type: 'edit', nodeId: second.nodeId, title: '北渡回信', summary: '新摘要\n第二行。' }, 'outline-edit-manuscript-title')
    expect((await invoke(client, 'work_chapter_list')).result?.chapters).toEqual(expect.arrayContaining([
      expect.objectContaining({ chapterId: originalChapters[1].chapterId, title: '北渡回信' }),
    ]))
    const current = await tree()
    const read = await invoke(client, 'work_outline_read', {
      requestKey: 'outline-read-exact-summary', nodeId: second.nodeId, expectedRevision: current.expectedRevision,
    })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    expect((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')).toBe('新摘要\n第二行。')

    const remove = await write({ type: 'remove', nodeId: oldVolumeId }, 'outline-remove-subtree', current.expectedRevision)
    expect(remove.state).toBe('awaiting_author')
    await expect(dialog.getByText(/随同删除的正文与场景细纲/)).toBeVisible()
    await approve()
    const committed = await waitForOperation(client, remove.operationId!, 'committed')
    expect(committed.result?.outlineChange).toEqual({ changedNodeIds: [], removedNodeIds: [first.nodeId, oldVolumeId] })
    expect((await invoke(client, 'work_chapter_list')).result?.chapters).toEqual([
      expect.objectContaining({ chapterId: originalChapters[1].chapterId, title: '北渡回信' }),
    ])
    await simulateMcpReplyLoss(page, remove.operationId!)
    expect((await waitForOperation(client, remove.operationId!, 'committed')).result).toEqual(committed.result)
    expect((await tree()).expectedRevision).toBe(committed.result?.expectedRevision)
  } finally { await client.close() }
})

test('MCP applies exact scene outline edits without silently creating or replacing related text', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const projectId = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { scope } = await createWorkspace({ name: '场景细纲验收', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 灯塔\n涨潮之后，一盏灯亮了。' })
    return scope.projectId
  })
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  try {
    const outline = await invoke(client, 'work_outline_list')
    const chapter = (outline.result?.nodes as { nodeId: number; kind: string }[]).find(node => node.kind === 'chapter')!
    const status = async () => {
      const result = await invoke(client, 'work_scene_outline_get', { nodeId: chapter.nodeId })
      expect(result.state).toBe('available')
      return result.result as { detailId: number | null; expectedRevision: string; sceneIds: string[] }
    }
    const write = async (requestKey: string, change: object) => invoke(client, 'work_scene_outline_write', {
      requestKey, nodeId: chapter.nodeId, change, expectedRevision: (await status()).expectedRevision,
    })
    expect(await status()).toMatchObject({ detailId: null, sceneIds: [] })
    const add = await write('detail-add-first-scene', { type: 'add', scene: { title: '望远镜', goal: '发现灯光。', estimatedWords: 500 } })
    expect(add.state).toBe('awaiting_author')
    await expect(dialog.getByText(/发现灯光/)).toBeVisible()
    expect(await status()).toMatchObject({ detailId: null, sceneIds: [] })
    await approve()
    const added = await waitForOperation(client, add.operationId!, 'committed')
    const scene = added.result?.detailedSceneChange as { detailId: number; sceneId: string }
    expect(await status()).toMatchObject({ detailId: scene.detailId, sceneIds: [scene.sceneId], expectedRevision: added.result?.expectedRevision })
    await simulateMcpReplyLoss(page, add.operationId!)
    expect((await waitForOperation(client, add.operationId!, 'committed')).result).toEqual(added.result)

    const stale = await write('detail-stale-field-edit', { type: 'edit', sceneId: scene.sceneId, fields: { notes: '过期备注。' } })
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async ({ detailId, sceneId, projectId }) => {
      const detailPath = '/storyforge/src/stores/detailed-outline.ts'
      const { useDetailedOutlineStore } = await import(detailPath) as typeof import('../../src/stores/detailed-outline')
      await useDetailedOutlineStore.getState().editScene(detailId, { kind: 'patch', sceneId, patch: { notes: '作者新备注。' } }, projectId, '')
    }, { ...scene, projectId })
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')

    const edit = await write('detail-approved-field-edit', { type: 'edit', sceneId: scene.sceneId, fields: { title: '塔顶望远镜', outcome: '看见船只。\n灯仍亮着。' } })
    expect(edit.state).toBe('awaiting_author')
    await expect(dialog.getByText(/当前场景/)).toBeVisible()
    await approve()
    await waitForOperation(client, edit.operationId!, 'committed')
    const read = await invoke(client, 'work_scene_outline_read', {
      requestKey: 'detail-disclose-exact-scene', nodeId: chapter.nodeId, expectedRevision: (await status()).expectedRevision,
    })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    const content = JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(content.scenes).toEqual([expect.objectContaining({ sceneId: scene.sceneId, title: '塔顶望远镜',
      outcome: '看见船只。\n灯仍亮着。', notes: '作者新备注。', goal: '发现灯光。', estimatedWords: 500 })])

    const remove = await write('detail-remove-exact-scene', { type: 'remove', sceneId: scene.sceneId })
    expect(remove.state).toBe('awaiting_author')
    await approve()
    const removed = await waitForOperation(client, remove.operationId!, 'committed')
    expect(removed.result?.detailedSceneChange).toMatchObject({ sceneId: scene.sceneId, action: 'remove' })
    expect(await status()).toMatchObject({ detailId: scene.detailId, sceneIds: [], expectedRevision: removed.result?.expectedRevision })
    expect((await invoke(client, 'work_chapter_list')).result?.chapters).toHaveLength(1)
  } finally { await client.close() }
})

test('MCP generates an exact scene outline candidate through the shared native Harness', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'https://scene-outline-mcp.invalid/v1'
  const model = 'scene-mcp-test-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'scene-mcp-fixture',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const draft = { scenes: [{ title: '潮门试探', summary: '守灯人试探潮门守卫的口风。', location: '潮门外港',
    conflict: '守卫拒绝透露失踪船只的去向。', pace: 'medium', estimatedWords: 1200 }] }
  const body = JSON.stringify(draft)
  const revisedBody = JSON.stringify({ scenes: [{ ...draft.scenes[0], title: '潮门交换信号' }] })
  const malformedBody = '模型已经返回。这个原答没有可采纳的场景结构。'
  let calls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    expect(JSON.stringify(route.request().postDataJSON())).toContain('码头传来求援信号')
    await route.fulfill({ contentType: 'text/event-stream', body: [
      'data: ' + JSON.stringify({ choices: [{ index: 0, delta: { content: calls === 1 ? body : malformedBody }, finish_reason: null }] }),
      'data: ' + JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        usage: { prompt_tokens: 130, completion_tokens: 95 } }),
      'data: [DONE]',
    ].join('\n\n') + '\n\n' })
  })
  await openHome(page)
  const seeded = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const outlinePath = '/storyforge/src/stores/outline.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { useOutlineStore } = await import(outlinePath) as typeof import('../../src/stores/outline')
    const work = await createWorkspace({ name: '潮门候选验收', description: '', genres: [], status: 'drafting', targetWordCount: 20_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long' })
    const { projectId } = work.scope
    const tree = useOutlineStore.getState()
    const parentId = await tree.addNode({ projectId, type: 'volume', parentId: null, title: '外港卷', summary: '', order: 0 }, work.scope)
    const first = await tree.addNode({ projectId, type: 'chapter', parentId, title: '丢失的船', summary: '码头传来求援信号。', order: 0 }, work.scope)
    const second = await tree.addNode({ projectId, type: 'chapter', parentId, title: '盐潮', summary: '码头传来求援信号。', order: 1 }, work.scope)
    return { projectId, first, second }
  })
  await page.goto('./home/settings?project=' + seeded.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  try {
    for (const [index, nodeId, decision] of [[1, seeded.first, 'adopt'], [2, seeded.second, 'reject']] as const) {
      const source = await invoke(client, 'work_scene_outline_get', { nodeId })
      expect(source.result).toMatchObject({ detailId: null })
      const generation = { nodeId, mode: 'scenes', expectedRevision: source.result?.expectedRevision }
      const start = await invoke(client, 'work_scene_outline_generate', { ...generation, requestKey: 'generate-scene-chapter-' + index })
      expect(start.state).toBe('awaiting_author')
      await expect(dialog.getByText(/可能产生费用/)).toBeVisible()
      expect(calls).toBe(index - 1)
      await approve()
      const ready = await waitForOperation(client, start.operationId!, 'candidate_ready')
      let ref = { nodeId, runId: ready.result?.runId, candidateHash: ready.result?.candidateHash }
      expect(ready.result).toMatchObject({ state: 'awaiting_confirmation', adoptable: index === 1, contextManifestHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
      await simulateMcpReplyLoss(page, start.operationId!)
      expect((await waitForOperation(client, start.operationId!, 'candidate_ready')).result).toEqual(ready.result)
      expect((await invoke(client, 'work_scene_outline_candidate_get', { nodeId })).result).toMatchObject({ detailId: null, candidate: ref })
      expect((await invoke(client, 'work_scene_outline_generate', { ...generation, requestKey: 'duplicate-scene-chapter-' + index })).state).toBe('conflict')
      expect((await invoke(client, 'work_scene_outline_candidate_decide', { ...ref, candidateHash: '1'.repeat(64),
        decision, requestKey: 'old-scene-chapter-' + index })).state).toBe('conflict')

      const read = await invoke(client, 'work_scene_outline_candidate_read', { ...ref, requestKey: 'read-scene-candidate-' + index })
      expect(read.state).toBe('awaiting_author')
      await approve()
      const disclosed = await waitForOperation(client, read.operationId!, 'completed')
      const originalText = index === 1 ? body : malformedBody
      expect((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(originalText)
      if (index === 1) {
        const invalid = await invoke(client, 'work_scene_outline_candidate_revise', { ...ref, draft: malformedBody, requestKey: 'invalid-scene-revision' })
        expect(invalid.state).toBe('invalid_input')
        const revise = await invoke(client, 'work_scene_outline_candidate_revise', { ...ref, draft: revisedBody, requestKey: 'author-scene-revision' })
        expect(revise.state).toBe('awaiting_author')
        await expect(dialog.getByText('潮门交换信号', { exact: false })).toBeVisible()
        await approve()
        const revised = await waitForOperation(client, revise.operationId!, 'candidate_ready')
        expect(revised.result?.candidateHash).not.toBe(ref.candidateHash)
        await simulateMcpReplyLoss(page, revise.operationId!)
        expect((await waitForOperation(client, revise.operationId!, 'candidate_ready')).result).toEqual(revised.result)
        expect((await invoke(client, 'work_scene_outline_candidate_decide', { ...ref, decision, requestKey: 'superseded-scene-hash' })).state).toBe('conflict')
        ref = { ...ref, candidateHash: revised.result?.candidateHash }
      } else {
        expect((await invoke(client, 'work_scene_outline_candidate_decide', { ...ref, decision: 'adopt',
          requestKey: 'malformed-scene-adopt' })).state).toBe('invalid_input')
      }
      const current = (await invoke(client, 'work_scene_outline_candidate_get', { nodeId })).result?.candidate as { lastSequence: number }
      const originalResponse = await invoke(client, 'work_scene_outline_response_read', {
        nodeId, runId: ref.runId, expectedLastSequence: current.lastSequence, requestKey: 'read-scene-original-response-' + index,
      })
      expect(originalResponse.state).toBe('awaiting_author')
      await approve()
      const original = await waitForOperation(client, originalResponse.operationId!, 'completed')
      expect((await readMcpAttachment(client, original.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(originalText)

      const apply = await invoke(client, 'work_scene_outline_candidate_decide', { ...ref, decision, requestKey: 'decide-scene-candidate-' + index })
      expect(apply.state).toBe('awaiting_author')
      await expect(dialog.getByText(index === 1 ? '潮门交换信号' : malformedBody, { exact: false })).toBeVisible()
      await approve()
      const state = decision === 'adopt' ? 'committed' : 'cancelled'
      const applied = await waitForOperation(client, apply.operationId!, state)
      expect(applied.result?.detailedOutlineDecision).toMatchObject({ action: decision, runId: ref.runId,
        receiptHash: decision === 'adopt' ? expect.stringMatching(/^[a-f0-9]{64}$/) : null })
      await simulateMcpReplyLoss(page, apply.operationId!)
      expect((await waitForOperation(client, apply.operationId!, state)).result).toEqual(applied.result)
      expect((await invoke(client, 'work_scene_outline_candidate_get', { nodeId })).result).toMatchObject({
        detailId: decision === 'adopt' ? expect.any(Number) : null, candidate: null,
      })
      expect(calls).toBe(index)
    }
  } finally { await client.close() }
})

test('MCP uses the native longform chapter task for generation, continuation and author decisions', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'https://prose-mcp.invalid/v1'
  const model = 'prose-mcp-english-and-chinese'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'prose-fixture-only',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const drafts = ['甲'.repeat(100), '乙'.repeat(100), '丙'.repeat(100)]
  const finalContinuation = '店主在盐门检查名单' + '乙'.repeat(91)
  const memoryReply = JSON.stringify({ summary: '店主在盐门核对名单。', handoff: {
    finalScene: { activeCharacters: ['店主'], location: '盐门', lastAction: '检查名单' },
    stateChanges: [], knowledgeChanges: [], commitments: [], openLoops: [], evidenceQuotes: [{ quote: '店主在盐门检查名单' }],
  } }, null, 2)
  let dispatches = 0
  let afterCalls = 0
  let memoryCalls = 0
  let waitForStop: Promise<void> | undefined
  await page.route(baseUrl + '/chat/completions', async route => {
    if (!route.request().postDataJSON().stream) {
      const request = JSON.stringify(route.request().postDataJSON())
      expect(request).toContain('店主在盐门检查名单')
      if (request.includes('planReconciliation')) {
        memoryCalls++
        return route.fulfill({ json: { choices: [{ message: { content: memoryReply }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 48, completion_tokens: 72, total_tokens: 120 } } })
      }
      afterCalls++
      const organization = { stateDiffs: [], facts: [{ subject: '店主', predicate: 'location', value: '盐门', quote: '店主在盐门检查名单' }],
        inventoryEvents: [], storyEvents: [], relations: [], foreshadowUpdates: [], storyline: { progress: [], crossings: [], newArcs: [] } }
      return route.fulfill({ json: { choices: [{ message: { content: JSON.stringify(organization) }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 45, completion_tokens: 52, total_tokens: 97 } } })
    }
    const raw = drafts[dispatches++]
    if (waitForStop) { await waitForStop; return route.abort('aborted').catch(() => {}) }
    expect(raw).toBeTruthy()
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: true })
    expect(JSON.stringify(request)).toContain('检查名单')
    const chunk = { choices: [{ delta: { content: raw }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 32, completion_tokens: 100, total_tokens: 132 } }
    await route.fulfill({ contentType: 'text/event-stream', body: 'data: ' + JSON.stringify(chunk) + '\n\ndata: [DONE]\n\n' })
  })
  await openHome(page)
  const seeded = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const scopePath = '/storyforge/src/lib/workspace/scope.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { stampNewRecord } = await import(scopePath) as typeof import('../../src/lib/workspace/scope')
    const { scope } = await createWorkspace({ name: '正文｜盐门', description: '', genres: [], status: 'drafting', targetWordCount: 20_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 盐门\n检查名单后停笔。' })
    const chapter = await db.chapters.where('projectId').equals(scope.projectId).filter(row => row.workId === scope.workId).first()
    if (!chapter?.id || !chapter.outlineNodeId) throw Error('The native longform chapter was not created.')
    await db.outlineNodes.update(chapter.outlineNodeId, { title: '盐门', summary: '检查名单后停笔。', updatedAt: Date.now() })
    await db.chapters.update(chapter.id, { title: '盐门', content: '', wordCount: 0, updatedAt: Date.now() })
    await db.detailedOutlines.add(stampNewRecord(scope, 'detailedOutlines', { projectId: scope.projectId,
      outlineNodeId: chapter.outlineNodeId, scenes: [{ sceneId: 's1', title: '查门', summary: '检查名单后停笔。',
        conflict: '', location: '盐门', characterIds: [], pace: 'slow', estimatedWords: 100, notes: '' }],
      createdAt: Date.now(), updatedAt: Date.now() }, { owner: 'work' }))
    await db.characters.add(stampNewRecord(scope, 'characters', { projectId: scope.projectId, name: '店主', roleWeight: 'main',
      moralAxis: 'neutral', orderAxis: 'neutral', shortDescription: '盐门店主', appearance: '', personality: '', background: '',
      motivation: '', abilities: '', relationships: '[]', arc: '', createdAt: Date.now(), updatedAt: Date.now() }, { owner: 'world' }))
    await db.works.update(scope.workId, { postAdoptionPolicy: 'suggest', postAdoptionTaskTypes: ['organization', 'memory'] })
    return { chapterId: chapter.id, projectId: scope.projectId, workId: scope.workId }

  })
  await page.goto('./home/settings?project=' + seeded.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const status = async () => {
    const current = await invoke(client, 'work_prose_task_get', { chapterId: seeded.chapterId })
    expect(current.state, JSON.stringify(current)).toBe('available')
    return current.result as { chapter: { expectedRevision: string; words: number }; task: null | { runId: number } }
  }
  try {
    const initial = await status()
    expect(initial).toMatchObject({ task: null, chapter: { words: 0 } })
    expect((await invoke(client, 'work_prose_generate', { requestKey: 'prose-empty-continuation', chapterId: seeded.chapterId,
      expectedRevision: initial.chapter.expectedRevision, operation: 'continue' })).state).toBe('invalid_input')
    const run = async (operation: 'generate' | 'continue', answer: string, decision: 'adopt' | 'reject', edit?: string) => {
      const before = await status()
      const sent = dispatches
      const requested = await invoke(client, 'work_prose_generate', { requestKey: 'prose-request-' + sent, chapterId: seeded.chapterId,
        expectedRevision: before.chapter.expectedRevision, operation, length: { mode: 'exact', words: 100 }, authorInstruction: '检查名单后停笔。' })
      expect(requested.state, JSON.stringify(requested)).toBe('awaiting_author')
      await expect(dialog.getByText(/恰好100字/)).toBeVisible()
      await expect(dialog.getByText(model, { exact: false })).toBeVisible()
      expect(dispatches).toBe(sent)
      await approve()
      const ready = await waitForOperation(client, requested.operationId!, 'candidate_ready')
      expect((await status()).chapter).toEqual(before.chapter)
      await simulateMcpReplyLoss(page, requested.operationId!)
      expect((await waitForOperation(client, requested.operationId!, 'candidate_ready')).result).toEqual(ready.result)
      const task = ready.result?.task as { runId: number; lastSequence: number; originalResponses: string[];
        candidate: { candidateHash: string; operation: string; observedWords: number } }
      expect(task.candidate).toMatchObject({ operation, observedWords: 100 })
      const reference = { chapterId: seeded.chapterId, runId: task.runId, candidateHash: task.candidate.candidateHash }
      const candidateRequest = await invoke(client, 'work_prose_candidate_read', { requestKey: 'prose-draft-' + sent, ...reference })
      expect(candidateRequest.state).toBe('awaiting_author')
      await approve()
      const disclosed = await waitForOperation(client, candidateRequest.operationId!, 'completed')
      const file = disclosed.result?.attachment as McpTestAttachment
      expect((await readMcpAttachment(client, file)).toString('utf8')).toBe(answer)
      await invoke(client, 'attachment_release', { attachmentId: file.id })
      let responseSequence = task.lastSequence
      if (edit) {
        const oldHash = reference.candidateHash
        const revise = await invoke(client, 'work_prose_candidate_revise', { requestKey: 'prose-revision-' + sent, ...reference, draft: edit })
        expect(revise.state, JSON.stringify(revise)).toBe('awaiting_author')
        await expect(dialog.getByText(edit, { exact: true })).toBeVisible()
        await approve()
        const saved = await waitForOperation(client, revise.operationId!, 'candidate_ready')
        expect(saved.result).toMatchObject({ chapterId: seeded.chapterId, runId: task.runId, previousCandidateHash: oldHash,
          candidateHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
        await simulateMcpReplyLoss(page, revise.operationId!)
        expect((await waitForOperation(client, revise.operationId!, 'candidate_ready')).result).toEqual(saved.result)
        expect((await status()).chapter).toEqual(before.chapter)
        expect((await invoke(client, 'work_prose_candidate_decide',
          { requestKey: 'prose-stale-candidate-' + sent, ...reference, decision: 'adopt' })).state).toBe('conflict')
        reference.candidateHash = saved.result?.candidateHash as string
        const fresh = await invoke(client, 'work_prose_task_get', { chapterId: seeded.chapterId, runId: task.runId })
        responseSequence = (fresh.result?.task as { lastSequence: number }).lastSequence
      }
      const original = await invoke(client, 'work_prose_response_read', { requestKey: 'prose-original-' + sent,
        chapterId: seeded.chapterId, runId: task.runId, expectedLastSequence: responseSequence, responseHash: task.originalResponses.at(-1) })
      expect(original.state, JSON.stringify(original)).toBe('awaiting_author')
      await approve()
      const received = await waitForOperation(client, original.operationId!, 'completed')
      const originalFile = received.result?.attachment as McpTestAttachment
      expect((await readMcpAttachment(client, originalFile)).toString('utf8')).toBe(answer)
      await invoke(client, 'attachment_release', { attachmentId: originalFile.id })
      const choosing = await invoke(client, 'work_prose_candidate_decide', { requestKey: 'prose-decision-' + sent, ...reference, decision })
      expect(choosing.state, JSON.stringify(choosing)).toBe('awaiting_author')
      await approve()
      const resultState = decision === 'adopt' ? 'committed' : 'cancelled'
      const native = await waitForOperation(client, choosing.operationId!, resultState)
      expect(native.result).toMatchObject({ ...reference, decision, receiptHash: decision === 'adopt' ? expect.stringMatching(/^[a-f0-9]{64}$/) : null })
      await simulateMcpReplyLoss(page, choosing.operationId!)
      expect((await waitForOperation(client, choosing.operationId!, resultState)).result).toEqual(native.result)
      expect(dispatches).toBe(sent + 1)
      return native.result as { runId: number; receiptHash: string }
    }
    await run('generate', drafts[0], 'adopt')
    const adoptedParent = await run('continue', drafts[1], 'adopt', finalContinuation)
    await run('continue', drafts[2], 'reject')
    const beforeStop = await status()
    let finishStoppedRequest: (() => void) | undefined
    waitForStop = new Promise<void>(resolve => { finishStoppedRequest = resolve })
    const sending = await invoke(client, 'work_prose_generate', { requestKey: 'prose-stoppable', chapterId: seeded.chapterId,
      expectedRevision: beforeStop.chapter.expectedRevision, operation: 'continue', length: { mode: 'exact', words: 100 } })
    expect(sending.state).toBe('awaiting_author')
    await approve()
    await expect.poll(() => dispatches).toBe(4)
    const active = ((await status()).task as { runId: number; executingInWindow: boolean; lastSequence: number })
    expect(active.executingInWindow).toBe(true)
    const args = { chapterId: seeded.chapterId, runId: active.runId, expectedLastSequence: active.lastSequence }
    expect((await invoke(client, 'work_prose_task_end', { ...args, requestKey: 'prose-no-end-while-running' })).state).toBe('conflict')
    const stopping = await invoke(client, 'work_prose_task_stop', { ...args, requestKey: 'prose-stop-active' })
    expect(stopping.state, JSON.stringify(stopping)).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, stopping.operationId!, 'completed')).result).toMatchObject({ stopRequested: true, runId: active.runId })
    finishStoppedRequest!()
    waitForStop = undefined
    const paused = await waitForOperation(client, sending.operationId!, 'needs_verification')
    expect(paused.result?.task).toMatchObject({ runId: active.runId, state: 'paused', executingInWindow: false, candidate: null })
    const current = { ...args, expectedLastSequence: (paused.result?.task as { lastSequence: number }).lastSequence }
    expect((await invoke(client, 'work_prose_task_resume', { ...current, requestKey: 'prose-no-restart-stopped' })).state).toBe('conflict')
    const ending = await invoke(client, 'work_prose_task_end', { ...current, requestKey: 'prose-end-paused' })
    expect(ending.state, JSON.stringify(ending)).toBe('awaiting_author')
    await approve()
    const ended = await waitForOperation(client, ending.operationId!, 'cancelled')
    expect(ended.result?.task).toMatchObject({ runId: active.runId, state: 'cancelled', candidate: null })
    await simulateMcpReplyLoss(page, ending.operationId!)
    expect((await waitForOperation(client, ending.operationId!, 'cancelled')).result).toEqual(ended.result)
    expect(dispatches).toBe(4)
    const manuscript = await page.evaluate(async chapterId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      return (await db.chapters.get(chapterId))?.content
    }, seeded.chapterId)
    expect(manuscript).toContain(drafts[0])
    expect(manuscript).toContain(finalContinuation)
    expect(manuscript).not.toContain(drafts[1])
    expect(manuscript).not.toContain(drafts[2])
    const clause = { chapterId: seeded.chapterId, parentRunId: adoptedParent.runId }
    expect((await invoke(client, 'work_chapter_after_status', clause)).result).toMatchObject({
      state: 'prose-completed', policy: 'suggest', taskTypes: ['organization', 'memory'], childRunId: null })
    const afterArgs = { ...clause, expectedRevision: (await status()).chapter.expectedRevision }
    expect((await invoke(client, 'work_chapter_after_run', { ...afterArgs, requestKey: 'prose-invalid-parent',
      parentReceiptHash: '0'.repeat(64) })).state).toBe('conflict')
    const chapterAfter = await invoke(client, 'work_chapter_after_run', { ...afterArgs, requestKey: 'prose-start-organization',
      parentReceiptHash: adoptedParent.receiptHash })
    expect(chapterAfter.state, JSON.stringify(chapterAfter)).toBe('awaiting_author')
    await expect(dialog.getByText(/当前作品的章后任务/)).toBeVisible()
    expect(afterCalls).toBe(0)
    expect(memoryCalls).toBe(0)
    await approve()
    const organized = await waitForOperation(client, chapterAfter.operationId!, 'candidate_ready')
    expect(organized.result).toMatchObject({ parentRunId: adoptedParent.runId, parentReceiptHash: adoptedParent.receiptHash,
      state: 'downstream-awaiting-confirmation', childRunId: expect.any(Number) })
    await simulateMcpReplyLoss(page, chapterAfter.operationId!)
    expect((await waitForOperation(client, chapterAfter.operationId!, 'candidate_ready')).result).toEqual(organized.result)
    expect(afterCalls).toBe(1)
    expect(memoryCalls).toBe(1)
    expect((await invoke(client, 'work_memory_status', { chapterId: seeded.chapterId })).result).toMatchObject({ summaryState: 'verified', handoffState: 'verified' })
    const steps = organized.result?.steps as { stepId: string; candidateHash: string }[]
    const organizationRef = steps.find(step => step.stepId === 'chapter-post-adoption:organization')!
    const disclose = await invoke(client, 'work_chapter_after_candidate_read', { ...clause, requestKey: 'prose-after-organization-original',
      childRunId: organized.result?.childRunId, candidateHash: organizationRef.candidateHash })
    expect(disclose.state, JSON.stringify(disclose)).toBe('awaiting_author')
    await approve()
    const shown = await waitForOperation(client, disclose.operationId!, 'completed')
    const object = JSON.parse((await readMcpAttachment(client, shown.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(object).toMatchObject({ chapterId: seeded.chapterId, facts: [{ subjectName: '店主', predicate: 'location', value: '盐门', sourceQuote: '店主在盐门检查名单' }] })
    expect(await page.evaluate(async projectId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      return db.temporalFacts.where('projectId').equals(projectId).count()
    }, seeded.projectId)).toBe(0)
    const responses = organized.result?.originalResponses as { responseHash: string; stepId: string }[]
    const organizationOriginal = responses.find(row => row.stepId === organizationRef.stepId)!
    const rawRequest = await invoke(client, 'work_chapter_after_response_read', { ...clause, requestKey: 'prose-organization-raw',
      childRunId: organized.result?.childRunId, expectedLastSequence: organized.result?.lastSequence, responseHash: organizationOriginal.responseHash })
    expect(rawRequest.state, JSON.stringify(rawRequest)).toBe('awaiting_author')
    await approve()
    const rawOrganization = await waitForOperation(client, rawRequest.operationId!, 'completed')
    const rawJSON = JSON.parse((await readMcpAttachment(client, rawOrganization.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(rawJSON).toMatchObject({ facts: [{ subject: '店主', predicate: 'location', value: '盐门', quote: '店主在盐门检查名单' }] })
    const originalMemory = responses.find(row => row.stepId === 'chapter-post-adoption:memory')!
    const memoryRequest = await invoke(client, 'work_chapter_after_response_read', { ...clause, requestKey: 'chapter-after-exact-memory-reply',
      childRunId: organized.result?.childRunId, expectedLastSequence: organized.result?.lastSequence, responseHash: originalMemory.responseHash })
    expect(memoryRequest.state, JSON.stringify(memoryRequest)).toBe('awaiting_author')
    await approve()
    const memoryFile = (await waitForOperation(client, memoryRequest.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, memoryFile)).toString('utf8')).toBe(memoryReply)
    await invoke(client, 'attachment_release', { attachmentId: memoryFile.id })
    const orgTarget = { ...clause, childRunId: organized.result?.childRunId, candidateHash: organizationRef.candidateHash }
    expect((await invoke(client, 'work_chapter_after_candidate_adopt', { ...orgTarget, requestKey: 'prose-organization-bad-row',
      selection: { facts: [1] } })).state).toBe('invalid_input')
    const adopt = await invoke(client, 'work_chapter_after_candidate_adopt', { ...orgTarget, requestKey: 'prose-organization-good-row',
      selection: { facts: [0] } })
    expect(adopt.state, JSON.stringify(adopt)).toBe('awaiting_author')
    await expect(dialog.getByText(/店主在盐门检查名单/)).toBeVisible()
    await page.evaluate(() => {
      const fixture = window as Window & { waitingForChapterAfterReceipt?: boolean; finishChapterAfterReceipt?: () => void }
      const digest = crypto.subtle.digest
      const resume = new Promise<void>(resolve => { fixture.finishChapterAfterReceipt = resolve })
      crypto.subtle.digest = async (algorithm, data) => {
        const input = new TextDecoder().decode(data)
        if (input.includes('"acceptedAt":') && input.includes('"verifierSetVersion":"chapter-post-adoption-terminal-')) {
          crypto.subtle.digest = digest
          fixture.waitingForChapterAfterReceipt = true
          await resume
        }
        return digest.call(crypto.subtle, algorithm, data)
      }
    })
    try {
      await approve()
      await expect.poll(() => page.evaluate(() => Boolean((window as Window & { waitingForChapterAfterReceipt?: boolean }).waitingForChapterAfterReceipt))).toBe(true)
      expect((await invoke(client, 'operation_get', { operationId: adopt.operationId })).state).toBe('running')
    } finally {
      await page.evaluate(() => (window as Window & { finishChapterAfterReceipt?: () => void }).finishChapterAfterReceipt?.())
    }
    const adopted = await waitForOperation(client, adopt.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ ...orgTarget, written: { facts: 1 }, domainStatus: { facts: 'adopted' },
      receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, adopt.operationId!)
    expect((await waitForOperation(client, adopt.operationId!, 'committed')).result).toEqual(adopted.result)
    const savedFactCandidate = await page.evaluate(async projectId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      return db.temporalFacts.where('projectId').equals(projectId).toArray()
    }, seeded.projectId)
    expect(savedFactCandidate).toEqual([expect.objectContaining({ workId: seeded.workId, sourceChapterId: seeded.chapterId,
      predicate: 'location', value: '盐门', status: 'candidate' })])
    expect((await invoke(client, 'work_chapter_after_status', clause)).result).toMatchObject({ state: 'downstream-completed', receiptHash: adopted.result?.receiptHash })
    const factList = await invoke(client, 'fact_list', { status: 'candidate' })
    const [fact] = factList.result?.facts as { factId: number; expectedRevision: string; subject: string }[]
    expect(fact).toMatchObject({ subject: '店主', predicate: 'location', status: 'candidate' })
    const factRef = { factId: fact.factId, expectedRevision: fact.expectedRevision }
    const readingFact = await invoke(client, 'fact_read', { ...factRef, requestKey: 'native-fact-evidence' })
    expect(readingFact.state).toBe('awaiting_author')
    await approve()
    const disclosedFact = await waitForOperation(client, readingFact.operationId!, 'completed')
    const exactFact = JSON.parse((await readMcpAttachment(client, disclosedFact.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(exactFact).toMatchObject({ id: fact.factId, workId: seeded.workId, value: '盐门',
      sourceQuote: '店主在盐门检查名单', sourceChapterId: seeded.chapterId, status: 'candidate' })
    expect((await invoke(client, 'fact_decide', { ...factRef, expectedRevision: '0'.repeat(64),
      requestKey: 'native-fact-wrong-revision', decision: 'confirm' })).state).toBe('conflict')
    expect((await invoke(client, 'fact_decide', { ...factRef, requestKey: 'native-fact-not-constitution',
      decision: 'replace-constitution' })).state).toBe('invalid_input')
    const factDecision = await invoke(client, 'fact_decide', { ...factRef, requestKey: 'native-fact-confirm', decision: 'confirm' })
    expect(factDecision.state).toBe('awaiting_author')
    expect((await invoke(client, 'fact_list', { status: 'candidate' })).result?.facts).toHaveLength(1)
    await approve()
    const factCommit = await waitForOperation(client, factDecision.operationId!, 'committed')
    expect(factCommit.result).toMatchObject({ factId: fact.factId, savedStatus: 'confirmed',
      affectedFactIds: [fact.factId], savedRevision: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, factDecision.operationId!)
    expect((await waitForOperation(client, factDecision.operationId!, 'committed')).result).toEqual(factCommit.result)
    expect((await invoke(client, 'fact_list', { status: 'confirmed' })).result?.facts).toEqual([expect.objectContaining({
      factId: fact.factId, status: 'confirmed', expectedRevision: factCommit.result?.savedRevision,
    })])
    expect((await status()).chapter.words).toBe(200)
  } finally { await client.close() }
})

test('MCP requires a separate author decision for native constitution conflicts', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const seeded = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { adopt } = await load<typeof import('../../src/lib/registry/adopt')>('/storyforge/src/lib/registry/adopt.ts')
    const { confirmFactCandidate, listFacts } = await load<typeof import('../../src/lib/fact-ledger/fact-ledger')>('/storyforge/src/lib/fact-ledger/fact-ledger.ts')
    const { adoptSettingAssertionCandidates, listSettingAssertionSources, listSettingAssertionSubjects, parseSettingAssertionCandidatesStrictV1 } =
      await load<typeof import('../../src/lib/fact-ledger/setting-assertions')>('/storyforge/src/lib/fact-ledger/setting-assertions.ts')
    const { scope } = await createWorkspace({ name: '月门宪法', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long' })
    const worldview = await adopt({ projectId: scope.projectId, scope, target: 'worldviews', mode: 'replace',
      data: { worldOrigin: '本地魔法源于月亮潮汐。', powerHierarchy: '本地魔法源于血脉觉醒。' } })
    if (!worldview.written.length) throw Error('Native constitution sources did not persist.')
    const sources = await listSettingAssertionSources(scope.projectId, undefined, scope)
    const subjects = await listSettingAssertionSubjects(scope)
    const subject = subjects.worldGroups[0]
    const supplied = [
      { field: 'worldOrigin', value: '月亮潮汐', quote: '魔法源于月亮潮汐' },
      { field: 'powerHierarchy', value: '血脉觉醒', quote: '魔法源于血脉觉醒' },
      { field: 'powerHierarchy', value: '血脉觉醒', quote: '本地魔法源于血脉觉醒' },
    ].map(({ field, value, quote }) => ({ subjectType: 'worldGroup', subjectId: subject.id, predicate: 'magicSource', value, quote,
      sourceKey: sources.find(source => source.field === field)!.sourceKey }))
    const candidates = parseSettingAssertionCandidatesStrictV1(JSON.stringify({ assertions: supplied }), sources, subjects)
    const adopted = await adoptSettingAssertionCandidates({ projectId: scope.projectId, scope, candidates, sources, subjects })
    if (adopted.written !== 3) throw Error('Native constitution candidates did not persist.')
    const rows = await listFacts(scope)
    const old = rows.find(fact => fact.value === '月亮潮汐')!
    if (!(await confirmFactCandidate(old.id!)).confirmed) throw Error('Initial constitution could not be confirmed.')
    return { projectId: scope.projectId, oldId: old.id!, replacementId: rows.find(fact => fact.sourceQuote === supplied[1].quote)!.id!,
      rejectId: rows.find(fact => fact.sourceQuote === supplied[2].quote)!.id! }
  })
  await page.goto('./home/settings?project=' + seeded.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const facts = async () => (await invoke(client, 'fact_list')).result?.facts as { factId: number; expectedRevision: string; status: string }[]
    const decis = async (factId: number, decision: string, requestKey: string) => {
      const { expectedRevision } = (await facts()).find(fact => fact.factId === factId)!
      return invoke(client, 'fact_decide', { factId, expectedRevision, decision, requestKey })
    }
    const normal = await decis(seeded.replacementId, 'confirm', 'constitution-normal')
    expect(normal.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, normal.operationId!, 'conflict')).result).toMatchObject({ reason: 'constitution-clash',
      conflicts: [{ factId: seeded.oldId, status: 'confirmed' }] })

    const changeLock = (locked: boolean) => page.evaluate(async ({ id, locked }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      await db.temporalFacts.update(id, { locked })
    }, { id: seeded.oldId, locked })
    const stale = await decis(seeded.replacementId, 'replace-constitution', 'constitution-stale')
    expect(stale.state).toBe('awaiting_author')
    await expect(dialog.getByText(/月亮潮汐/)).toBeVisible()
    await changeLock(true)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect((await facts()).find(fact => fact.factId === seeded.oldId)?.status).toBe('confirmed')
    expect((await decis(seeded.replacementId, 'replace-constitution', 'constitution-locked')).state).toBe('conflict')

    await changeLock(false)
    const replace = await decis(seeded.replacementId, 'replace-constitution', 'constitution-approved')
    expect(replace.state).toBe('awaiting_author')
    await approve()
    const saved = await waitForOperation(client, replace.operationId!, 'committed')
    expect(saved.result).toMatchObject({ savedStatus: 'confirmed', affectedFactIds: [seeded.replacementId, seeded.oldId] })
    await simulateMcpReplyLoss(page, replace.operationId!)
    expect((await waitForOperation(client, replace.operationId!, 'committed')).result).toEqual(saved.result)
    expect(await facts()).toEqual(expect.arrayContaining([
      expect.objectContaining({ factId: seeded.oldId, status: 'superseded' }),
      expect.objectContaining({ factId: seeded.replacementId, status: 'confirmed', supersedesFactId: seeded.oldId }),
    ]))
    const reject = await decis(seeded.rejectId, 'reject', 'constitution-reject')
    expect(reject.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, reject.operationId!, 'committed')).result).toMatchObject({ savedStatus: 'rejected', affectedFactIds: [seeded.rejectId] })
    expect((await facts()).find(fact => fact.factId === seeded.rejectId)?.status).toBe('rejected')
  } finally { await client.close() }
})

test('MCP authorizes native Codex entries, city links and registered reference cleanup', async ({ page }) => {
  test.setTimeout(125_000)
  await openHome(page)
  const longform = await createFixture(page, 'independent-work', '潮南志')
  const world = await createFixture(page, 'world-engine', '独立山港')
  const foreignPlace = await page.evaluate(async projectId => {
    const path = '/storyforge/src/stores/location.ts'
    const { useLocationStore } = await import(path) as typeof import('../../src/stores/location')
    return useLocationStore.getState().addLocation({ projectId, name: '同名码头', parentId: null, sortOrder: 0,
      tags: '[]', description: '独立世界地点。', significance: '' })
  }, world.projectId)
  const settings = (project: number) => './home/settings?project=' + project
  const city = { kind: 'built-in', key: 'city' }
  const faction = { kind: 'built-in', key: 'faction' }
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const settle = async (client: Client, request: ToolResponse, state = 'committed') => {
    expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    return waitForOperation(client, request.operationId!, state, 15_000)
  }
  const catalog = async (client: Client, category: object) => {
    const reply = await invoke(client, 'codex_catalog', { category })
    expect(reply.state, JSON.stringify(reply)).toBe('available')
    return reply.result!
  }
  const list = async (client: Client, category?: object) => {
    const reply = await invoke(client, 'codex_entries', { category })
    expect(reply.state, JSON.stringify(reply)).toBe('available')
    return reply.result?.entries as { entryId: number; expectedRevision: string; importantLocationId: number | null }[]
  }
  const add = async (client: Client, key: string, category: object, fields: object, categoryRevision?: unknown) => invoke(client, 'codex_entry_change', {
    requestKey: key, change: { action: 'add', category, fields, categoryRevision: categoryRevision ?? (await catalog(client, category)).categoryRevision },
  })
  const change = (client: Client, key: string, entry: { entryId: number; expectedRevision: string }, action: 'edit' | 'remove', fields?: object) => invoke(client,
    'codex_entry_change', { requestKey: key, change: { action, ...entry, ...(fields && { fields }) } })
  const disclose = async (client: Client, requestKey: string, entry: { entryId: number; expectedRevision: string }) => {
    const ready = await invoke(client, 'codex_entry_read', { requestKey, ...entry })
    expect(ready.result).toBeUndefined()
    const disclosed = await settle(client, ready, 'completed')
    return JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')) as {
      entry: { id: number; name: string; description: string; fields: string; refs: string; importantLocationId?: number | null; worldId: number; origin: string },
      category: { id: number; builtInKey: string }
    }
  }
  const ref = ({ entryId, expectedRevision }: { entryId: number; expectedRevision: string }) => ({ entryId, expectedRevision })
  await page.goto(settings(longform.projectId))
  let client = await connect(page, '授权操作当前工作区')
  try {
    const initial = await catalog(client, city)
    expect(initial).toMatchObject({ categoryId: null, fieldDefinitions: expect.arrayContaining([
      expect.objectContaining({ key: 'ruler', type: 'text' }), expect.objectContaining({ key: 'faction', type: 'ref', refMulti: false }),
    ]) })
    expect((await add(client, 'reject-existing-only-codex', { kind: 'built-in', key: 'humSociety' }, { name: '过期类别的新词条' })).state).toBe('invalid_input')
    expect((await add(client, 'reject-foreign-city-place', city, { name: '越界城池', importantLocationId: foreignPlace })).state).toBe('not_available')
    const places = await invoke(client, 'location_list')
    const place = await settle(client, await invoke(client, 'location_write', { requestKey: 'city-native-place', expectedRevision: places.result?.expectedRevision,
      change: { type: 'add', parentId: null, fields: { name: '同名码头' } } }))
    const placeId = place.result?.locationId
    const geography = await invoke(client, 'geography_get')
    const tree = await settle(client, await invoke(client, 'geography_change', { requestKey: 'city-unmapped-geography-node', expectedRevision: geography.result?.expectedRevision,
      change: { action: 'add', parentId: null, fields: { name: '同名码头', type: 'city' } } }))
    const raw = '  潮水进门后，原始石刻依然有效。\r\n  '
    const fields = { name: '沧港城', description: raw, attributes: { ruler: '北岸议事会' }, importantLocationId: placeId, importance: 4 }

    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      let triggered = false
      db.snapshots.hook('updating', changes => {
        const receipt = Reflect.get(changes, 'authorEditReceipt')
        if (!triggered && receipt?.codexEntryChange) {
          triggered = true
          throw new Error('Injected Codex native receipt write failure')
        }
      })
    })
    const fail = await add(client, 'city-failing-native-receipt', city, fields, initial.categoryRevision)
    expect(await list(client, city)).toEqual([])
    await settle(client, fail, 'needs_verification')
    expect((await catalog(client, city)).categoryId).toBeNull()
    expect(await list(client, city)).toEqual([])

    const addCity = await add(client, 'add-native-city', city, fields, initial.categoryRevision)
    await expect(dialog).toContainText('同名码头')
    const created = await settle(client, addCity)
    await simulateMcpReplyLoss(page, addCity.operationId!)
    expect(await waitForOperation(client, addCity.operationId!, 'committed')).toEqual(created)
    const [originalCity] = await list(client, city)
    const original = await disclose(client, 'disclose-native-city-entry', ref(originalCity))
    expect(original.entry).toMatchObject({ id: created.result?.entryId, origin: 'manual', description: raw, importantLocationId: placeId })
    expect(JSON.parse(original.entry.fields)).toEqual({ ruler: '北岸议事会' })
    expect(original.category).toMatchObject({ id: created.result?.categoryId, builtInKey: 'city' })
    expect((await invoke(client, 'places_links')).result?.associations).toEqual([
      expect.objectContaining({ kind: 'entry-link', entryId: originalCity.entryId, locationId: placeId }),
      expect.objectContaining({ kind: 'geography-node', nodeId: tree.result?.nodeId, sameNameLocationCount: 1 }),
    ])
    const createdFaction = await settle(client, await add(client, 'create-linked-faction', faction, { name: '迎潮会', attributes: { type: '门派' } }))
    const factionId = createdFaction.result?.entryId
    expect((await change(client, 'reject-codex-ref-as-text', ref(originalCity), 'edit', { attributes: { faction: '迎潮会' } })).state).toBe('invalid_input')
    expect((await change(client, 'reject-codex-wrong-reference', ref(originalCity), 'edit', { references: { faction: [originalCity.entryId] } })).state).toBe('invalid_input')
    await settle(client, await change(client, 'connect-city-to-faction', ref(originalCity), 'edit', { references: { faction: [factionId] }, attributes: { landmark: '青铜潮门' } }))
    expect((await change(client, 'reject-city-old-revision', ref(originalCity), 'remove')).state).toBe('conflict')

    const deletingPlace = await invoke(client, 'location_write', { requestKey: 'remove-city-place', expectedRevision: (await invoke(client, 'location_list')).result?.expectedRevision,
      change: { type: 'remove', locationId: placeId } })
    await settle(client, deletingPlace)
    const [detached] = await list(client, city)
    expect(detached).toMatchObject({ entryId: originalCity.entryId, importantLocationId: null })
    const [storedFaction] = await list(client, faction)
    const deletingFaction = await change(client, 'remove-faction-and-native-references', ref(storedFaction), 'remove')
    await expect(dialog).toContainText('codexEntries')
    const removed = await settle(client, deletingFaction)
    expect(removed.result).toMatchObject({ affected: [{ table: 'codexEntries', id: originalCity.entryId }] })
    await simulateMcpReplyLoss(page, deletingFaction.operationId!)
    expect(await waitForOperation(client, deletingFaction.operationId!, 'committed')).toEqual(removed)
    const [retained] = await list(client, city)
    const actual = await disclose(client, 'disclose-detached-city', ref(retained))
    expect(JSON.parse(actual.entry.refs)).toEqual({ faction: [] })
    expect(JSON.parse(actual.entry.fields)).toEqual({ ruler: '北岸议事会', landmark: '青铜潮门' })
    expect((await invoke(client, 'places_links')).result?.associations).toEqual([
      expect.objectContaining({ kind: 'geography-node', nodeId: tree.result?.nodeId, sameNameLocationCount: 0 }),
    ])
    await client.close()

    await page.goto(settings(world.projectId))
    client = await connect(page, '授权操作当前工作区')
    expect(await list(client, city)).toEqual([])
    expect((await invoke(client, 'codex_entry_read', { requestKey: 'reject-foreign-entry', ...ref(retained) })).state).toBe('not_available')
    await settle(client, await add(client, 'standalone-city-links-native-place', city, { name: '山港城', importantLocationId: foreignPlace }))
    const [worldEntry] = await list(client, city)
    const worldOriginal = await disclose(client, 'disclose-standalone-city-native-record', ref(worldEntry))
    expect(worldOriginal.entry.worldId).not.toBe(original.entry.worldId)
    expect(worldOriginal.entry.importantLocationId).toBe(foreignPlace)
    const associations = await invoke(client, 'places_links')
    expect(associations.result).toMatchObject({ associations: [{ entryName: '山港城', locationId: foreignPlace, locationName: '同名码头' }] })
    const path = (await catalog(client, city)).path as string
    await client.close()
    await page.goto('.' + path)
    const nativeCity = page.getByRole('region', { name: '地点与地图工作区' }).getByText('山港城', { exact: true })
    await nativeCity.click()
    await expect(page.getByLabel('城池重要地点')).toHaveValue(String(foreignPlace))
  } finally { await client.close() }
})

test('MCP saves native geography trees and imports their exact World backup', async ({ page }) => {
  test.setTimeout(130_000)
  await openHome(page)
  const longform = await createFixture(page, 'independent-work', '北岬札记')
  const standalone = await createFixture(page, 'world-engine', '望沙群岛')
  const settings = (project?: number) => project === undefined ? './home/settings' : './home/settings?project=' + project
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const settle = async (client: Client, request: ToolResponse, state: string) => {
    expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
    await approve()
    return waitForOperation(client, request.operationId!, state, 12_000)
  }
  const get = async (client: Client, group?: number) => {
    const response = await invoke(client, 'geography_get', group === undefined ? {} : { worldGroupId: group })
    expect(response.state, JSON.stringify(response)).toBe('available')
    return response.result!
  }
  const write = async (client: Client, requestKey: string, change: object, worldGroupId?: number) => invoke(client, 'geography_change', {
    requestKey, expectedRevision: (await get(client, worldGroupId)).expectedRevision, worldGroupId, change,
  })
  const reveal = async (client: Client, requestKey: string, worldGroupId?: number) => {
    const reply = await settle(client, await invoke(client, 'geography_read', { requestKey, worldGroupId,
      expectedRevision: (await get(client, worldGroupId)).expectedRevision }), 'completed')
    const bytes = await readMcpAttachment(client, reply.result?.attachment as McpTestAttachment)
    return JSON.parse(bytes.toString('utf8')) as { worldId: number; worldGroupId: number | null; recordId: number; overview: string; locations: string }
  }
  await page.goto(settings(longform.projectId))
  let client = await connect(page, '授权操作当前工作区')
  const raw = '  北岬在涨潮时才成为半岛。\r\n海图的旧盐线还在。  '
  let longformNode: unknown
  let backup: Buffer
  let sourceGroup: number
  let originalWorld: Awaited<ReturnType<typeof reveal>>
  try {
    const empty = await get(client)
    const overview = await write(client, 'longform-geography-overview', { action: 'overview', overview: raw })
    expect(await get(client)).toEqual(empty)
    await expect(dialog).toContainText('北岬在涨潮时才成为半岛。')
    await settle(client, overview, 'committed')
    const written = await settle(client, await write(client, 'longform-geography-add', { action: 'add', parentId: null,
      fields: { name: '同名渡口', type: 'city', description: ' 原始描述 ', significance: ' 守潮 ' } }), 'committed')
    longformNode = written.result?.nodeId
    const editing = await write(client, 'longform-geography-edit', { action: 'edit', nodeId: longformNode, fields: { description: '  新的石桥。  ' } })
    const edited = await settle(client, editing, 'committed')
    await simulateMcpReplyLoss(page, editing.operationId!)
    expect(await waitForOperation(client, editing.operationId!, 'committed')).toEqual(edited)
    expect((await invoke(client, 'geography_change', { requestKey: 'longform-geography-stale', expectedRevision: written.result?.expectedRevision,
      change: { action: 'remove', nodeId: longformNode } })).state).toBe('conflict')
    const original = await reveal(client, 'longform-geography-disclose')
    expect(original.overview).toBe(raw)
    expect(JSON.parse(original.locations)).toEqual([expect.objectContaining({ id: longformNode, description: '  新的石桥。  ', significance: ' 守潮 ' })])
    await client.close()

    await page.goto(settings(standalone.projectId))
    client = await connect(page, '授权操作当前工作区')
    const structure = () => invoke(client, 'world_structure_list', { kind: 'group' })
    const enable = await invoke(client, 'world_structure_change', { requestKey: 'world-geography-enable-groups',
      expectedRevision: (await structure()).result?.expectedRevision, change: { action: 'enable' } })
    await settle(client, enable, 'committed')
    const [group] = (await structure()).result?.items as { itemId: number; name: string }[]
    sourceGroup = group.itemId
    expect((await invoke(client, 'geography_get')).state).toBe('not_available')
    expect((await invoke(client, 'geography_get', { worldGroupId: 9007199254740991 })).state).toBe('not_available')
    const adding = await write(client, 'world-geography-root', { action: 'add', parentId: null,
      fields: { name: '望沙主岛', type: 'continent' } }, sourceGroup)
    const root = (await settle(client, adding, 'committed')).result?.nodeId
    expect((await write(client, 'world-geography-foreign-node', { action: 'edit', nodeId: longformNode, fields: { name: '越权写入' } }, sourceGroup)).state).toBe('not_available')
    const child = (await settle(client, await write(client, 'world-geography-child', { action: 'add', parentId: root,
      fields: { name: '同名渡口', type: 'city', description: '作者保留的独立世界地理。' } }, sourceGroup), 'committed')).result?.nodeId
    expect((await write(client, 'world-geography-reject-cycle', { action: 'move', nodeId: root, parentId: child }, sourceGroup)).state).toBe('conflict')
    await settle(client, await write(client, 'world-geography-move', { action: 'move', nodeId: child, parentId: null }, sourceGroup), 'committed')
    await settle(client, await write(client, 'world-geography-return-child', { action: 'move', nodeId: child, parentId: root }, sourceGroup), 'committed')
    originalWorld = await reveal(client, 'world-geography-disclose', sourceGroup)
    expect(JSON.parse(originalWorld.locations)).toEqual([
      expect.objectContaining({ id: root, parentId: null }), expect.objectContaining({ id: child, parentId: root }),
    ])
    const exported = await settle(client, await invoke(client, 'project_export_backup', { requestKey: 'export-world-geography-native-backup' }), 'completed')
    backup = await readMcpAttachment(client, exported.result?.attachment as McpTestAttachment)
    const removing = await write(client, 'world-geography-delete-subtree', { action: 'remove', nodeId: root }, sourceGroup)
    await expect(dialog).toContainText('望沙主岛')
    await expect(dialog).toContainText('同名渡口')
    expect((await get(client, sourceGroup)).locationCount).toBe(2)
    const removed = await settle(client, removing, 'committed')
    expect(removed.result).toMatchObject({ worldGroupId: sourceGroup, removedNodeIds: [root, child], locationCount: 0 })
    expect((await get(client, sourceGroup)).locationCount).toBe(0)
    await client.close()

    await page.goto(settings())
    client = await connect(page, '授权导入新工作区')
    const restore = await invoke(client, 'project_import_backup', { requestKey: 'import-world-geography-native-backup' })
    expect(restore.state).toBe('awaiting_author')
    await dialog.getByLabel('选择 MCP 导入备份').setInputFiles({ name: '望沙地理备份.json', mimeType: 'application/json', buffer: backup })
    await expect(dialog.getByText('望沙地理备份.json', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: '确认导入', exact: true }).click()
    const imported = await waitForOperation(client, restore.operationId!, 'committed')
    const restoredProject = (imported.result?.workspace as { projectId: number }).projectId
    expect(restoredProject).not.toBe(standalone.projectId)
    await client.close()

    await page.goto(settings(restoredProject))
    client = await connect(page, '授权读取当前工作区')
    const [restoredGroup] = (await structure()).result?.items as { itemId: number }[]
    expect(restoredGroup.itemId).not.toBe(sourceGroup)
    const recovered = await reveal(client, 'restored-world-geography-disclose', restoredGroup.itemId)
    expect(recovered).toMatchObject({ overview: originalWorld.overview, locations: originalWorld.locations, worldGroupId: restoredGroup.itemId })
    expect(recovered.worldId).not.toBe(originalWorld.worldId)
    expect(recovered.recordId).not.toBe(originalWorld.recordId)
  } finally { await client.close() }
})

test('MCP edits longform and independent World locations through the native tree and reference lifecycle', async ({ page }) => {
  test.setTimeout(130_000)
  await openHome(page)
  const longform = await createFixture(page, 'independent-work', '《北岸》')
  const standalone = await createFixture(page, 'world-engine', '星岛')
  await page.goto('./home/settings?project=' + longform.projectId)
  const approve = () => page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' }).getByRole('button', { name: '确认执行', exact: true }).click()
  const list = async (client: Client) => {
    const response = await invoke(client, 'location_list')
    expect(response.state, JSON.stringify(response)).toBe('available')
    return response.result as { expectedRevision: string; locations: { locationId: number; name: string; parentId: number | null }[] }
  }
  async function write(client: Client, requestKey: string, change: object) {
    const response = await invoke(client, 'location_write', { requestKey, expectedRevision: (await list(client)).expectedRevision, change })
    expect(response.state, JSON.stringify(response)).toBe('awaiting_author')
    return response.operationId!
  }
  async function discovered(client: Client) {
    const names: string[] = []
    let cursor: string | undefined
    do {
      const page = await client.listTools({ cursor })
      names.push(...page.tools.map(tool => tool.name))
      cursor = page.nextCursor
    } while (cursor)
    return names
  }
  const settle = async (client: Client, operationId: string) => {
    await approve()
    return (await waitForOperation(client, operationId, 'committed')).result as { locationId: number; expectedRevision: string }
  }
  const long = await connect(page, '授权操作当前工作区')
  let port: number
  try {
    const tools = await discovered(long)
    expect(tools).toContain('storyforge_location_extraction_generate')
    expect(tools).toContain('storyforge_world_map_get')
    expect(tools).not.toContain('storyforge_short_novel_get')
    const add = await write(long, 'places-longform-add', { type: 'add', parentId: null,
      fields: { name: '北岸港', tags: ['港口', '海湾'], description: '码头上有三盏灯。' } })
    expect((await list(long)).locations).toEqual([])
    const result = await settle(long, add)
    port = result.locationId
    expect((await list(long)).expectedRevision).toBe(result.expectedRevision)
    const reveal = await invoke(long, 'location_read', { requestKey: 'places-longform-read', locationId: port, expectedRevision: result.expectedRevision })
    expect(reveal.state).toBe('awaiting_author')
    await approve()
    const completed = await waitForOperation(long, reveal.operationId!, 'completed')
    const original = JSON.parse((await readMcpAttachment(long, completed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(original).toMatchObject({ id: port, projectId: longform.projectId, name: '北岸港', tags: '["港口","海湾"]', description: '码头上有三盏灯。' })
    expect((await invoke(long, 'location_write', { requestKey: 'places-invalid-tags', expectedRevision: result.expectedRevision,
      change: { type: 'edit', locationId: port, fields: { tags: ['港口', '港口'] } } })).state).toBe('invalid_input')
  } finally { await long.close() }

  await page.goto('./home/settings?project=' + standalone.projectId)
  const world = await connect(page, '授权操作当前工作区')
  try {
    const tools = await discovered(world)
    expect(tools).toContain('storyforge_location_write')
    expect(tools).toContain('storyforge_world_map_get')
    expect(tools).not.toContain('storyforge_location_extraction_generate')
    expect((await list(world)).locations).toEqual([])
    expect((await invoke(world, 'location_read', { requestKey: 'places-foreign-read', locationId: port,
      expectedRevision: (await list(world)).expectedRevision })).state).toBe('not_available')
    const root = await settle(world, await write(world, 'places-standalone-root', { type: 'add', parentId: null, fields: { name: '星岛群' } }))
    const child = await settle(world, await write(world, 'places-standalone-child', { type: 'add', parentId: root.locationId, fields: { name: '灯塔' } }))
    expect((await invoke(world, 'location_write', { requestKey: 'places-reject-cycle', expectedRevision: child.expectedRevision,
      change: { type: 'move', locationId: root.locationId, parentId: child.locationId } })).state).toBe('conflict')
    const editing = await write(world, 'places-standalone-edit', { type: 'edit', locationId: child.locationId, fields: { name: '长明灯塔' } })
    await settle(world, editing)
    const moved = await write(world, 'places-standalone-move', { type: 'move', locationId: child.locationId, parentId: null })
    const movedResult = await settle(world, moved)
    await simulateMcpReplyLoss(page, moved)
    expect((await waitForOperation(world, moved, 'committed')).result).toEqual(movedResult)
    expect((await list(world)).locations).toContainEqual(expect.objectContaining({ locationId: child.locationId, name: '长明灯塔', parentId: null }))
    await settle(world, await write(world, 'places-standalone-restore-parent', { type: 'move', locationId: child.locationId, parentId: root.locationId }))
    const stale = await write(world, 'places-stale-delete-refs', { type: 'remove', locationId: root.locationId })
    const characterId = await page.evaluate(async ({ projectId, locationId }) => {
      const storePath = '/storyforge/src/stores/character.ts'
      const { useCharacterStore } = await import(storePath) as typeof import('../../src/stores/character')
      return useCharacterStore.getState().addCharacter({ projectId, name: '守灯人', roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'neutral',
        isCrossWorld: false, background: '', relationships: '', homeWorldGroupId: null,
        location: '保留原有作者地点描述', importantLocationId: locationId })
    }, { projectId: standalone.projectId, locationId: child.locationId })
    await approve()
    await waitForOperation(world, stale, 'conflict')
    const remove = await write(world, 'places-approved-delete-refs', { type: 'remove', locationId: root.locationId })
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    await expect(dialog.getByText(/守灯人/)).toBeVisible()
    await expect(dialog.getByText(/长明灯塔/)).toBeVisible()
    await approve()
    const removed = await waitForOperation(world, remove, 'committed')
    expect(removed.result).toMatchObject({ locationId: root.locationId, removedLocationIds: [root.locationId, child.locationId] })
    expect((await list(world)).locations).toEqual([])
    const preserved = await page.evaluate(async id => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      return db.characters.get(id)
    }, characterId)
    expect(preserved).toMatchObject({ name: '守灯人', location: '保留原有作者地点描述', importantLocationId: null })
  } finally { await world.close() }
})

test('MCP extracts exact location candidates from the saved manuscript and preserves unknown model outcomes', async ({ page }) => {
  test.setTimeout(140_000)
  const baseUrl = 'https://location-mcp.invalid/v1'
  const model = 'location-fixture-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'location-fixture-only',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const supplied = [
    { name: '潮门钟楼', tags: ['城市'], description: '潮湿的钟楼。', significance: '钟声退潮。' },
    { name: '裂星花园', tags: ['秘境'], description: '藏在塔影下。', significance: '第二条道路。' },
  ]
  const raw = '\n' + JSON.stringify(supplied, null, 2) + '\n'
  let error = false
  let dispatches = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    dispatches++
    expect(route.request().postDataJSON()).toMatchObject({ model })
    expect(JSON.stringify(route.request().postDataJSON())).toContain('阿澜从旧港走向潮门钟楼')
    if (error) return route.fulfill({ status: 400, json: { error: { message: 'Isolated provider did not accept the request.' } } })
    return route.fulfill({ json: { choices: [{ message: { content: raw }, finish_reason: 'stop' }] } })
  })
  await openHome(page)
  const scope = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
    const chapter = '阿澜从旧港走向潮门钟楼。她在钟楼顶层看见裂星花园，并与守钟人立下誓约。钟声落下时，全城潮水同时退去，露出了隐藏多年的古老台阶。'
    return (await createWorkspace({ name: '钟楼地点提取', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 钟楼夜行\n' + chapter })).scope
  })
  await page.goto('./home/settings?project=' + scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const state = () => invoke(client, 'location_extraction_status')
    const source = async () => ((await state()).result?.source as { sourceHash: string }).sourceHash
    const run = async (requestKey: string) => {
      const request = await invoke(client, 'location_extraction_generate', { requestKey, sourceHash: await source() })
      expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
      await expect(dialog.getByText(/已保存章节 · 1 · 模型请求 · 1/)).toBeVisible()
      return request.operationId!
    }
    const generating = await run('extraction-native-generate')
    expect(dispatches).toBe(0)
    await approve()
    const produced = await waitForOperation(client, generating, 'candidate_ready')
    expect(dispatches).toBe(1)
    expect(produced.result).toMatchObject({ count: 2, runState: 'awaiting_confirmation', originalResponses: [{ responseHash: expect.stringMatching(/^[a-f0-9]{64}$/) }] })
    await simulateMcpReplyLoss(page, generating)
    expect((await waitForOperation(client, generating, 'candidate_ready')).result).toEqual(produced.result)
    const reference = { runId: produced.result?.runId, expectedLastSequence: produced.result?.lastSequence, candidateHash: produced.result?.candidateHash }
    expect((await invoke(client, 'location_list')).result?.locations).toEqual([])
    const read = await invoke(client, 'location_extraction_candidate_read', { requestKey: 'extraction-native-read', ...reference })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const disclosing = await waitForOperation(client, read.operationId!, 'completed')
    const candidate = JSON.parse((await readMcpAttachment(client, disclosing.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(candidate.locations).toEqual(supplied.map((row, index) => ({ index, ...row })))
    const [{ responseHash }] = produced.result?.originalResponses as { responseHash: string }[]
    const original = await invoke(client, 'location_extraction_response_read', { requestKey: 'extraction-native-original',
      runId: reference.runId, expectedLastSequence: reference.expectedLastSequence, responseHash })
    expect(original.state).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, original.operationId!, 'completed')
    expect((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(raw)
    expect((await invoke(client, 'location_extraction_decide', { requestKey: 'extraction-invalid-index', ...reference,
      decision: 'adopt', selectedIndexes: [2] })).state).toBe('invalid_input')
    const adopt = await invoke(client, 'location_extraction_decide', { requestKey: 'extraction-native-adopt', ...reference,
      decision: 'adopt', selectedIndexes: [1] })
    expect(adopt.state).toBe('awaiting_author')
    await expect(dialog.getByText(/裂星花园/)).toBeVisible()
    await approve()
    const saved = await waitForOperation(client, adopt.operationId!, 'committed')
    expect(saved.result).toMatchObject({ selectedIndexes: [1], locationIds: [expect.any(Number)], receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, adopt.operationId!)
    expect((await waitForOperation(client, adopt.operationId!, 'committed')).result).toEqual(saved.result)
    expect((await invoke(client, 'location_list')).result?.locations).toEqual([expect.objectContaining({ name: supplied[1].name })])
    const second = await run('extraction-second-generate')
    await approve()
    const another = await waitForOperation(client, second, 'candidate_ready')
    expect(another.result).toMatchObject({ count: 1 })
    const reject = await invoke(client, 'location_extraction_decide', { requestKey: 'extraction-native-reject', decision: 'reject',
      runId: another.result?.runId, expectedLastSequence: another.result?.lastSequence, candidateHash: another.result?.candidateHash })
    expect(reject.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, reject.operationId!, 'cancelled')
    error = true
    const failing = await run('extraction-model-unknown')
    await approve()
    const problem = await waitForOperation(client, failing, 'needs_verification')
    const detail = await state()
    const abandoned = detail.result?.run as { runId: number; lastSequence: number }
    expect(problem.result).toMatchObject({ runId: abandoned.runId, runState: 'paused' })
    expect(detail.result?.recoverable).toMatchObject({ safeToResume: false })
    expect((await invoke(client, 'location_extraction_resume', { requestKey: 'extraction-no-second-send',
      runId: abandoned.runId, expectedLastSequence: abandoned.lastSequence, sourceHash: await source() })).state).toBe('conflict')
    const end = await invoke(client, 'location_extraction_end', { requestKey: 'extraction-end-original',
      runId: abandoned.runId, expectedLastSequence: abandoned.lastSequence })
    expect(end.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, end.operationId!, 'cancelled')
    expect(dispatches).toBe(3)
  } finally { await client.close() }
})

test('MCP saves the exact longform story core text through the original author editor', async ({ page }) => {
  test.setTimeout(100_000)
  await openHome(page)
  const scope = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
    return (await createWorkspace({ name: '《回风港》故事核心', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long' })).scope
  })
  await page.goto('./home/settings?project=' + scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const fields = async () => (await invoke(client, 'story_core_fields')).result?.fields as { field: string; recordId: number | null; expectedRevision: string }[]
    const before = await fields()
    expect(before.map(field => field.field)).toEqual(['logline', 'concept', 'theme', 'centralConflict', 'plotPattern', 'mainPlot', 'subPlots'])
    expect(before.every(field => field.recordId === null)).toBe(true)
    const field = 'logline'
    const value = '  守灯人寻找故乡。\n\n潮落以前。  '
    const expectedRevision = before[0].expectedRevision
    expect((await invoke(client, 'story_core_field_save', { requestKey: 'story-core-unregistered', field: 'unknownField', expectedRevision, value })).state).toBe('invalid_input')
    const adding = await invoke(client, 'story_core_field_save', { requestKey: 'story-core-first-exact', field, expectedRevision, value })
    expect(adding.state, JSON.stringify(adding)).toBe('awaiting_author')
    await expect(dialog.getByText(/守灯人寻找故乡/)).toBeVisible()
    expect((await fields())[0].recordId).toBeNull()
    await approve()
    const saved = await waitForOperation(client, adding.operationId!, 'committed')
    const actual = (await fields())[0]
    expect(saved.result).toMatchObject({ field, changed: true, recordId: actual.recordId, expectedRevision: actual.expectedRevision, snapshotId: expect.any(Number) })
    await simulateMcpReplyLoss(page, adding.operationId!)
    expect((await waitForOperation(client, adding.operationId!, 'committed')).result).toEqual(saved.result)
    const reveal = await invoke(client, 'story_core_field_read', { requestKey: 'story-core-original-text', field, expectedRevision: actual.expectedRevision })
    expect(reveal.state).toBe('awaiting_author')
    await approve()
    const original = await waitForOperation(client, reveal.operationId!, 'completed')
    expect((await readMcpAttachment(client, original.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(value)

    const stale = await invoke(client, 'story_core_field_save', { requestKey: 'story-core-stale-approval', field,
      expectedRevision: actual.expectedRevision, value: '外部准备了改稿。' })
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async scope => {
      const path = '/storyforge/src/stores/worldview.ts'
      const { useWorldviewStore } = await import(path) as typeof import('../../src/stores/worldview')
      await useWorldviewStore.getState().saveStoryCore({ projectId: scope.projectId, logline: '作者刚写的新一句。' }, scope)
    }, scope)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const after = (await fields())[0]
    expect(after).toMatchObject({ recordId: actual.recordId })
    const unchanged = await invoke(client, 'story_core_field_save', { requestKey: 'story-core-same-text', field,
      expectedRevision: after.expectedRevision, value: '作者刚写的新一句。' })
    expect(unchanged.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, unchanged.operationId!, 'completed')).result).toMatchObject({ changed: false, field,
      recordId: after.recordId, expectedRevision: after.expectedRevision })
  } finally { await client.close() }
})

test('MCP generates native story core candidates with original replies and exact author adoption', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'https://story-core-mcp.invalid/v1'
  const model = 'story-core-fixture-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'story-core-fixture-only',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const candidate = { field: 'concept', value: '换班的守灯人发现渡船载着尚未发生的日子。' }
  const raw = '\n  ' + JSON.stringify(candidate, null, 2) + '\n'
  const revised = '守灯人发现，渡船每次只载回一个尚未发生的早晨。'
  let calls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    expect(route.request().postDataJSON()).toMatchObject({ model })
    expect(JSON.stringify(route.request().postDataJSON())).toContain('围绕丢失的换班表')
    await route.fulfill({ json: { choices: [{ message: { content: raw }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 55, completion_tokens: 40, total_tokens: 95 } } })
  })
  await openHome(page)
  const scope = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
    return (await createWorkspace({ name: '潮门的下一个早晨', description: '守灯人换班之后，发现原计划返航的船没有出现。', genres: ['fantasy'],
      status: 'drafting', targetWordCount: 30_000 }, { purpose: 'independent-work', kind: 'novel', novelProfile: 'long' })).scope
  })
  await page.goto('./home/settings?project=' + scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const fields = async () => ((await invoke(client, 'story_core_fields')).result?.fields as { field: string; expectedRevision: string; recordId: number | null }[])
    const concept = async () => (await fields()).find(field => field.field === 'concept')!
    const source = async () => (await invoke(client, 'story_core_generation_source')).result?.sourceHash
    const generate = async (key: string) => {
      const request = await invoke(client, 'story_core_generate', { requestKey: key, field: 'concept', expectedRevision: (await concept()).expectedRevision,
        sourceHash: await source(), mode: 'expand', authorInstruction: '围绕丢失的换班表' })
      expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
      await expect(dialog.getByText('围绕丢失的换班表')).toBeVisible()
      return request.operationId!
    }
    expect((await invoke(client, 'story_core_generate', { requestKey: 'story-core-stale-source', field: 'concept', expectedRevision: (await concept()).expectedRevision,
      sourceHash: '0'.repeat(64), mode: 'expand' })).state).toBe('conflict')
    const operating = await generate('story-core-generate-original')
    expect(calls).toBe(0)
    await approve()
    const generated = await waitForOperation(client, operating, 'candidate_ready')
    const { runId, lastSequence, candidateHash, originalResponses } = generated.result!
    expect(generated.result).toMatchObject({ field: 'concept', stepState: 'awaiting_confirmation',
      originalResponses: [{ responseHash: expect.stringMatching(/^[a-f0-9]{64}$/) }] })
    await simulateMcpReplyLoss(page, operating)
    expect((await waitForOperation(client, operating, 'candidate_ready')).result).toEqual(generated.result)
    expect((await concept()).recordId).toBeNull()
    const attention = await invoke(client, 'work_task_center_list', { filter: 'attention' })
    expect(attention.result?.tasks).toEqual(expect.arrayContaining([expect.objectContaining({ runId, lastSequence, status: 'awaiting_confirmation' })]))
    const sharedTask = await invoke(client, 'work_task_center_get', { runId })
    expect(sharedTask.result).toMatchObject({ runId, lastSequence, events: expect.arrayContaining([expect.objectContaining({ sequence: lastSequence })]) })
    expect(JSON.stringify(sharedTask.result)).not.toContain(candidate.value)
    expect((await invoke(client, 'work_task_center_get', { runId: Number(runId) + 1_000_000 })).state).toBe('not_available')
    const ref = { runId, expectedLastSequence: lastSequence, candidateHash }
    const disclosure = await invoke(client, 'story_core_candidate_read', { requestKey: 'story-core-reveal-candidate', ...ref })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const shown = await waitForOperation(client, disclosure.operationId!, 'completed')
    expect(JSON.parse((await readMcpAttachment(client, shown.result?.attachment as McpTestAttachment)).toString('utf8'))).toEqual(candidate)
    const revise = await invoke(client, 'story_core_candidate_revise', { requestKey: 'story-core-revise-candidate', ...ref, value: revised })
    expect(revise.state).toBe('awaiting_author')
    await approve()
    const revisedReceipt = await waitForOperation(client, revise.operationId!, 'committed')
    expect(revisedReceipt.result).toMatchObject({ runId, previousCandidateHash: candidateHash, candidateHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(revisedReceipt.result?.candidateHash).not.toBe(candidateHash)
    await simulateMcpReplyLoss(page, revise.operationId!)
    expect((await waitForOperation(client, revise.operationId!, 'committed')).result).toEqual(revisedReceipt.result)
    const task = await invoke(client, 'story_core_task_get', { runId })
    const { responseHash } = (originalResponses as { responseHash: string }[])[0]
    const original = await invoke(client, 'story_core_response_read', { requestKey: 'story-core-original-bytes', runId,
      expectedLastSequence: task.result?.lastSequence, responseHash })
    expect(original.state).toBe('awaiting_author')
    await approve()
    const exact = await waitForOperation(client, original.operationId!, 'completed')
    expect((await readMcpAttachment(client, exact.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(raw)
    expect((await invoke(client, 'story_core_candidate_decide', { requestKey: 'story-core-stale-draft', ...ref, decision: 'adopt' })).state).toBe('conflict')
    const adoption = await invoke(client, 'story_core_candidate_decide', { requestKey: 'story-core-adopt-candidate', runId,
      expectedLastSequence: task.result?.lastSequence, candidateHash: revisedReceipt.result?.candidateHash, decision: 'adopt' })
    expect(adoption.state).toBe('awaiting_author')
    await expect(dialog.getByText(revised)).toBeVisible()
    await approve()
    const adopted = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ confirmation: 'adopt', adoptionHash: expect.stringMatching(/^[a-f0-9]{64}$/), recordId: expect.any(Number) })
    await simulateMcpReplyLoss(page, adoption.operationId!)
    expect((await waitForOperation(client, adoption.operationId!, 'committed')).result).toEqual(adopted.result)
    expect(await page.evaluate(async workId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.storyCores.filter(row => row.workId === workId).first())?.concept
    }, scope.workId)).toBe(revised)
    expect(calls).toBe(1)

    const second = await generate('story-core-generate-for-reject')
    await approve()
    const again = await waitForOperation(client, second, 'candidate_ready')
    const reject = await invoke(client, 'story_core_candidate_decide', { requestKey: 'story-core-reject-candidate', runId: again.result?.runId,
      expectedLastSequence: again.result?.lastSequence, candidateHash: again.result?.candidateHash, decision: 'reject' })
    expect(reject.state).toBe('awaiting_author')
    await approve()
    const rejected = await waitForOperation(client, reject.operationId!, 'cancelled')
    expect(rejected.result?.confirmation).toBe('reject')
    expect(await concept()).toMatchObject({ recordId: adopted.result?.recordId })
    expect(calls).toBe(2)
    expect((await invoke(client, 'work_task_center_open', { requestKey: 'task-center-stale-revision', runId,
      expectedLastSequence: lastSequence, view: 'task' })).state).toBe('conflict')
    const completed = await invoke(client, 'work_task_center_get', { runId })
    const open = await invoke(client, 'work_task_center_open', { requestKey: 'task-center-open-real-run', runId,
      expectedLastSequence: completed.result?.lastSequence, view: 'task' })
    expect(open.state).toBe('awaiting_author')
    await approve()
    const nav = await waitForOperation(client, open.operationId!, 'completed')
    expect(nav.result?.path).toBe('/home/tasks?run=' + runId)
    await expect(page.getByRole('region', { name: '任务详情' })).toBeVisible()
  } finally { await client.close() }
})

test('MCP records the native character lifecycle candidate, original reply and approved status', async ({ page }) => {
  test.setTimeout(100_000)
  const baseUrl = 'https://character-lifecycle-mcp.invalid/v1'
  const model = 'character-lifecycle-fixture'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'lifecycle-fixture-only',
      baseUrl, model, temperature: 0.2, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  await openHome(page)
  const project = await createFixture(page, 'independent-work', '潮港角色状态')
  const other = await createFixture(page, 'independent-work', '另一个角色故事')
  const addOutlineEvidence = async (projectId: number) => page.evaluate(async id => {
    const path = '/storyforge/src/stores/story-arc.ts'
    const { useStoryArcStore } = await import(path) as typeof import('../../src/stores/story-arc')
    return useStoryArcStore.getState().addArc({ projectId: id, name: '守塔人离开码头', type: 'main',
      description: '灯码头暂时关闭，守塔人在终场留下离开的原因。', stages: '[]' }, id)
  }, projectId)
  const evidenceStoryArcId = await addOutlineEvidence(project.projectId)
  const foreignArc = await addOutlineEvidence(other.projectId)
  await page.goto('./home/settings?project=' + project.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  try {
    const roster = await invoke(client, 'character_list')
    const adding = await invoke(client, 'character_create', { requestKey: 'lifecycle-create-real-character',
      expectedRevision: roster.result?.expectedRevision, name: '潮港守塔人', axes: { roleWeight: 'main', moralAxis: 'good', orderAxis: 'lawful' } })
    await approve()
    const created = await waitForOperation(client, adding.operationId!, 'committed')
    const characterId = created.result?.characterId
    const candidate = { version: 1, characterId, fromStatus: 'active', targetStatus: 'inactive',
      reason: '灯码头暂时关闭，守塔人顺潮离开。', ending: '', activeChapterRange: '' }
    const raw = '  ' + JSON.stringify(candidate, null, 2) + '\n'
    let calls = 0
    await page.route(baseUrl + '/chat/completions', async route => {
      calls++
      expect(route.request().postDataJSON()).toMatchObject({ model })
      await route.fulfill({ json: { choices: [{ message: { content: raw }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 } } })
    })
    const input = { characterId, targetStatus: 'inactive', evidenceChapterId: null, evidenceStoryArcId }
    expect((await invoke(client, 'character_lifecycle_source', { ...input, evidenceStoryArcId: foreignArc })).state).toBe('not_available')
    const source = await invoke(client, 'character_lifecycle_source', input)
    expect(source.result).toMatchObject({ sourceHash: expect.any(String), review: { currentStatus: 'active', characterId } })
    const started = await invoke(client, 'character_lifecycle_generate', { ...input, sourceHash: source.result?.sourceHash,
      requestKey: 'lifecycle-first-native-generation' })
    expect(started.state).toBe('awaiting_author')
    expect(calls).toBe(0)
    await approve()
    const generated = await waitForOperation(client, started.operationId!, 'candidate_ready')
    const { runId, candidateHash, lastSequence, originalResponses } = generated.result!
    const ref = { runId, candidateHash, expectedLastSequence: lastSequence }
    const original = await invoke(client, 'character_lifecycle_response_read', { requestKey: 'lifecycle-original-response',
      runId, expectedLastSequence: lastSequence, responseHash: (originalResponses as { responseHash: string }[])[0].responseHash })
    expect(original.state).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, original.operationId!, 'completed')
    expect((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(raw)
    const exact = await invoke(client, 'character_lifecycle_candidate_read', { ...ref, requestKey: 'lifecycle-disclose-native-candidate' })
    expect(exact.state).toBe('awaiting_author')
    await approve()
    const disclosedCandidate = await waitForOperation(client, exact.operationId!, 'completed')
    expect(JSON.parse((await readMcpAttachment(client, disclosedCandidate.result?.attachment as McpTestAttachment)).toString('utf8'))).toEqual(candidate)
    const reason = '守塔人接到旧港水位警报，主动暂离封闭的灯码头。'
    const revise = await invoke(client, 'character_lifecycle_revise', { ...ref, requestKey: 'lifecycle-revise-native-candidate', fields: { reason } })
    expect(revise.state).toBe('awaiting_author')
    await expect(dialog.locator('pre').last()).toContainText(reason)
    await approve()
    const revised = await waitForOperation(client, revise.operationId!, 'committed')
    expect(revised.result?.candidateHash).not.toBe(candidateHash)
    expect((await invoke(client, 'character_lifecycle_decide', { ...ref, requestKey: 'lifecycle-stale-native-candidate', decision: 'adopt' })).state).toBe('conflict')
    const recent = await invoke(client, 'character_lifecycle_get', { runId })
    const decision = await invoke(client, 'character_lifecycle_decide', { runId, candidateHash: revised.result?.candidateHash,
      expectedLastSequence: recent.result?.lastSequence, requestKey: 'lifecycle-adopt-native-candidate', decision: 'adopt' })
    expect(decision.state).toBe('awaiting_author')
    await approve()
    const committed = await waitForOperation(client, decision.operationId!, 'committed')
    expect(committed.result).toMatchObject({ characterId, status: 'inactive', target: { evidenceStoryArcId }, adoptionHash: expect.any(String) })
    await simulateMcpReplyLoss(page, committed.operationId!)
    expect((await waitForOperation(client, committed.operationId!, 'committed')).result).toEqual(committed.result)
    expect(await page.evaluate(async id => {
      const module = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(module) as typeof import('../../src/lib/db/schema')
      return (await db.characters.get(Number(id)))?.statusReason
    }, characterId)).toBe(reason)
    expect(calls).toBe(1)
  } finally { await client.close() }
})

test('MCP saves original character records and rejects outdated or foreign character changes', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const current = await createFixture(page, 'independent-work', '北岸作者世界')
  const foreign = await createFixture(page, 'world-engine', '彼岸世界')
  const locations = await page.evaluate(async ({ here, elsewhere }) => {
    const path = '/storyforge/src/stores/location.ts'
    const { useLocationStore } = await import(path) as typeof import('../../src/stores/location')
    const defaults = { tags: '[]', description: '', significance: '', parentId: null, sortOrder: 0 }
    const mine = await useLocationStore.getState().addLocation({ ...defaults, projectId: here, name: '北岸灯塔' })
    const other = await useLocationStore.getState().addLocation({ ...defaults, projectId: elsewhere, name: '外部灯塔' })
    return { mine, other }
  }, { here: current.projectId, elsewhere: foreign.projectId })
  await page.goto('./home/settings?project=' + current.projectId)
  const client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const status = async () => (await invoke(client, 'character_list')).result as { expectedRevision: string;
      characters: { characterId: number; expectedRevision: string; roleWeight: string }[] }
    const args = { expectedRevision: (await status()).expectedRevision, name: '守潮人',
      axes: { roleWeight: 'npc', moralAxis: 'good', orderAxis: 'lawful' } }
    expect((await invoke(client, 'character_create', { ...args, requestKey: 'character-foreign-location', fields: { importantLocationId: locations.other } })).state).toBe('not_available')
    const biography = '  每天换灯芯。\n潮落时守门。  '
    const adding = await invoke(client, 'character_create', { ...args, requestKey: 'character-create-exact',
      fields: { importantLocationId: locations.mine, background: biography, identity: '灯塔看守' } })
    expect(adding.state, JSON.stringify(adding)).toBe('awaiting_author')
    await expect(dialog.getByText(/北岸灯塔/)).toBeVisible()
    expect((await status()).characters).toEqual([])
    await approve()
    const created = await waitForOperation(client, adding.operationId!, 'committed')
    const [identity] = (await status()).characters
    expect(created.result).toMatchObject({ characterId: identity.characterId, expectedRevision: identity.expectedRevision, action: 'create' })
    expect(identity.roleWeight).toBe('npc')
    await simulateMcpReplyLoss(page, adding.operationId!)
    expect((await waitForOperation(client, adding.operationId!, 'committed')).result).toEqual(created.result)
    const ref = { characterId: identity.characterId, expectedRevision: identity.expectedRevision }
    expect((await invoke(client, 'character_update', { ...ref, requestKey: 'character-bypass-lifecycle', fields: { narrativeStatus: 'retired' } })).state).toBe('invalid_input')
    const modify = await invoke(client, 'character_update', { ...ref, requestKey: 'character-stale-author', fields: { identity: '潜伏在灯塔的船工' } })
    expect(modify.state).toBe('awaiting_author')
    await page.evaluate(async id => {
      const path = '/storyforge/src/stores/character.ts'
      const { useCharacterStore } = await import(path) as typeof import('../../src/stores/character')
      await useCharacterStore.getState().updateCharacter(id, { appearance: '戴着一顶褪色的船帽。' })
    }, identity.characterId)
    await approve()
    await waitForOperation(client, modify.operationId!, 'conflict')
    const [{ expectedRevision }] = (await status()).characters
    const editing = await invoke(client, 'character_update', { ...ref, expectedRevision, requestKey: 'character-update-exact',
      fields: { roleWeight: 'main', identity: '夜班灯塔看守', importantLocationId: null } })
    expect(editing.state).toBe('awaiting_author')
    await approve()
    const edited = await waitForOperation(client, editing.operationId!, 'committed')
    expect(edited.result?.path).toContain('module=characters-main')
    await simulateMcpReplyLoss(page, editing.operationId!)
    expect((await waitForOperation(client, editing.operationId!, 'committed')).result).toEqual(edited.result)
    const showing = await invoke(client, 'character_read', { ...ref, expectedRevision: edited.result?.expectedRevision, requestKey: 'character-original-read' })
    expect(showing.state).toBe('awaiting_author')
    await approve()
    const original = await waitForOperation(client, showing.operationId!, 'completed')
    const record = JSON.parse((await readMcpAttachment(client, original.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(record).toMatchObject({ id: identity.characterId, projectId: current.projectId, roleWeight: 'main', moralAxis: 'good',
      orderAxis: 'lawful', identity: '夜班灯塔看守', importantLocationId: null, background: biography, appearance: '戴着一顶褪色的船帽。' })
  } finally { await client.close() }
})

test('MCP saves native character relationships and binds confirmation to both World-owned endpoints', async ({ page }) => {
  test.setTimeout(70_000)
  await openHome(page)
  const current = await createFixture(page, 'world-engine', '远潮群岛')
  const other = await createFixture(page, 'world-engine', '隔离世界')
  const { from, to, alternative, foreign } = await page.evaluate(async ({ current, other }) => {
    const path = '/storyforge/src/stores/character.ts'
    const { useCharacterStore } = await import(path) as typeof import('../../src/stores/character')
    const { addCharacter } = useCharacterStore.getState()
    const add = (projectId: number, name: string) => addCharacter({ projectId, name, roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'neutral',
      homeWorldGroupId: null, isCrossWorld: false, shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '' })
    const [from, to, alternative, foreign] = await Promise.all([add(current, '渡船守夜人'), add(current, '旧灯守夜人'), add(current, '盐站传信人'), add(other, '异界人')])
    return { from, to, alternative, foreign }
  }, { current: current.projectId, other: other.projectId })
  await page.goto('./home/settings?project=' + current.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  try {
    const roster = await invoke(client, 'character_relation_list')
    const description = ' 他沿着涨潮线传来口信。\n  只等一班船。 '
    const fields = { fromCharacterId: from, toCharacterId: to, relationType: 'ally', label: '灯火协定', description, isBidirectional: false }
    expect((await invoke(client, 'character_relation_create', { requestKey: 'outside-world-relation', expectedRevision: roster.result?.expectedRevision,
      fields: { ...fields, toCharacterId: foreign } })).state).toBe('not_available')
    const creating = await invoke(client, 'character_relation_create', { requestKey: 'save-original-relation', expectedRevision: roster.result?.expectedRevision, fields })
    expect(creating.state).toBe('awaiting_author')
    await expect(dialog).toContainText('渡船守夜人')
    await expect(dialog).toContainText('旧灯守夜人')
    await approve()
    const created = await waitForOperation(client, creating.operationId!, 'committed')
    const ref = { relationId: created.result?.relationId, expectedRevision: created.result?.expectedRevision }
    const moving = await invoke(client, 'character_relation_update', { ...ref, requestKey: 'stale-relation-endpoint', fields: { toCharacterId: alternative } })
    expect(moving.state).toBe('awaiting_author')
    await expect(dialog).toContainText('盐站传信人')
    await page.evaluate(async id => {
      const path = '/storyforge/src/stores/character.ts'
      const { useCharacterStore } = await import(path) as typeof import('../../src/stores/character')
      await useCharacterStore.getState().updateCharacter(id, { name: '新盐站传信人' })
    }, alternative)
    await approve()
    await waitForOperation(client, moving.operationId!, 'conflict')
    const changing = await invoke(client, 'character_relation_update', { ...ref, requestKey: 'approved-relation-endpoint',
      fields: { toCharacterId: alternative, isBidirectional: true } })
    expect(changing.state).toBe('awaiting_author')
    await expect(dialog).toContainText('新盐站传信人')
    await approve()
    const changed = await waitForOperation(client, changing.operationId!, 'committed')
    expect(changed.result?.path).toContain('module=relations')
    await simulateMcpReplyLoss(page, changing.operationId!)
    expect((await waitForOperation(client, changing.operationId!, 'committed')).result).toEqual(changed.result)
    const read = await invoke(client, 'character_relation_read', { ...ref, expectedRevision: changed.result?.expectedRevision, requestKey: 'native-relation-disclosure' })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    const native = JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(native).toMatchObject({ ...fields, id: ref.relationId, projectId: current.projectId,
      toCharacterId: alternative, isBidirectional: true, description })
    const currentRef = { ...ref, expectedRevision: changed.result?.expectedRevision }
    const deleting = await invoke(client, 'character_relation_remove', { ...currentRef, requestKey: 'stale-relation-removal' })
    expect(deleting.state).toBe('awaiting_author')
    await expect(dialog).toContainText('将标为来源已移除的引用 · 0')
    await page.evaluate(async ({ from, relationId, sourceUid }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.characters.update(from, { narrativeDependenciesV1: [{
        target: { kind: 'relation', source: { relationId, sourceUid }, subKey: 'root' }, role: 'requires', evidenceKeys: [],
      }] })
    }, { from, relationId: native.id, sourceUid: native.ragDocumentId })
    await approve()
    await waitForOperation(client, deleting.operationId!, 'conflict')
    const removing = await invoke(client, 'character_relation_remove', { ...currentRef, requestKey: 'remove-native-relation-reviewed' })
    expect(removing.state).toBe('awaiting_author')
    await expect(dialog).toContainText('将标为来源已移除的引用 · 1')
    await approve()
    const removed = await waitForOperation(client, removing.operationId!, 'committed')
    expect(removed.result).toMatchObject({ relationId: native.id, action: 'remove' })
    await simulateMcpReplyLoss(page, removing.operationId!)
    expect((await waitForOperation(client, removing.operationId!, 'committed')).result).toEqual(removed.result)
    expect((await invoke(client, 'character_relation_list')).result?.relations).toEqual([])
    const reference = await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.characters.get(id))?.narrativeDependenciesV1
    }, from)
    expect(reference).toEqual([{ target: { kind: 'relation', source: { relationId: null, sourceUid: native.ragDocumentId }, subKey: 'root' },
      role: 'requires', evidenceKeys: [] }])
  } finally { await client.close() }
})

test('MCP writes native Work story arcs and detaches a removed stage from verified progress', async ({ page }) => {
  test.setTimeout(80_000)
  await openHome(page)
  const current = await createFixture(page, 'independent-work', '潮港长篇')
  const other = await createFixture(page, 'independent-work', '另一部作品')
  const foreignId = await page.evaluate(async projectId => {
    const path = '/storyforge/src/stores/story-arc.ts'
    const { useStoryArcStore } = await import(path) as typeof import('../../src/stores/story-arc')
    return useStoryArcStore.getState().addArc({ projectId, name: '外部作品线', type: 'sub', stages: '[]' }, projectId)
  }, other.projectId)
  await page.goto('./home/settings?project=' + current.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const status = async () => (await invoke(client, 'story_arc_list')).result as { expectedRevision: string;
    arcs: { arcId: number; name: string; expectedRevision: string; progress: { currentStageId?: string | null } | null }[] }
  try {
    const original = await status()
    expect(original.arcs).toEqual([])
    expect((await invoke(client, 'story_arc_read', { arcId: foreignId, expectedRevision: '0'.repeat(64), requestKey: 'foreign-story-arc' })).state).toBe('not_available')
    const description = ' 潮汐倒转以后，行船人要找回真相。\n  留一格。 '
    const creating = await invoke(client, 'story_arc_create', { requestKey: 'fresh-native-story-arc', expectedRevision: original.expectedRevision,
      fields: { name: '潜入灯塔', type: 'main', description } })
    expect(creating.state).toBe('awaiting_author')
    await approve()
    const created = await waitForOperation(client, creating.operationId!, 'committed')
    const arcId = created.result?.arcId as number
    const stage = { title: '开门前', description: ' 潮从窗缝起。\n ', keyEvents: [' 留下原话。 ', '取出船牌'], startVolume: 1 }
    const add = await invoke(client, 'story_arc_stage_edit', { requestKey: 'add-native-stage-exact', arcId,
      expectedRevision: created.result?.expectedRevision, edit: { kind: 'add', stage } })
    expect(add.state).toBe('awaiting_author')
    await approve()
    const added = await waitForOperation(client, add.operationId!, 'committed')
    const stageId = added.result?.stageId as string
    await page.evaluate(async ({ projectId, arcId, stageId }) => {
      const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
      const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
      const { resolveScopeLike, stampNewRecord } = await load<typeof import('../../src/lib/workspace/scope')>('/storyforge/src/lib/workspace/scope.ts')
      const scope = await resolveScopeLike(projectId)
      const now = Date.now()
      await db.storylineProgress.add(stampNewRecord(scope, 'storylineProgress', { projectId, arcId, currentStageId: stageId,
        status: 'active' as const, progressNote: '仅拆除阶段引用，完整保留进度原文。', involvedEntities: '[]', createdAt: now, updatedAt: now }, { owner: 'work' }))
    }, { projectId: current.projectId, arcId, stageId })
    const reference = { arcId, expectedRevision: (await status()).arcs[0].expectedRevision }
    const showing = await invoke(client, 'story_arc_read', { ...reference, requestKey: 'show-native-stage-original' })
    expect(showing.state).toBe('awaiting_author')
    await approve()
    const shown = await waitForOperation(client, showing.operationId!, 'completed')
    const saved = JSON.parse((await readMcpAttachment(client, shown.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(saved.arc).toMatchObject({ id: arcId, projectId: current.projectId, name: '潜入灯塔', description, origin: 'manual' })
    expect(JSON.parse(saved.arc.stages)).toEqual([{ ...stage, id: stageId }])
    expect(saved.progress.currentStageId).toBe(stageId)
    const removing = await invoke(client, 'story_arc_stage_edit', { ...reference, requestKey: 'stale-native-stage-removal', edit: { kind: 'remove', stageId } })
    expect(removing.state).toBe('awaiting_author')
    await expect(dialog).toContainText('保存时清除原进度的当前阶段引用。')
    await page.evaluate(async ({ projectId, arcId }) => {
      const path = '/storyforge/src/stores/story-arc.ts'
      const { useStoryArcStore } = await import(path) as typeof import('../../src/stores/story-arc')
      await useStoryArcStore.getState().updateArc(arcId, { name: '深夜潜入灯塔' }, projectId)
    }, { projectId: current.projectId, arcId })
    await approve()
    await waitForOperation(client, removing.operationId!, 'conflict')
    const [{ expectedRevision, progress }] = (await status()).arcs
    expect(progress?.currentStageId).toBe(stageId)
    const removal = await invoke(client, 'story_arc_stage_edit', { arcId, expectedRevision, requestKey: 'approved-native-stage-removal', edit: { kind: 'remove', stageId } })
    expect(removal.state).toBe('awaiting_author')
    await approve()
    const removed = await waitForOperation(client, removal.operationId!, 'committed')
    expect(removed.result).toMatchObject({ arcId, stageId, action: 'stage-remove' })
    await simulateMcpReplyLoss(page, removal.operationId!)
    expect((await waitForOperation(client, removal.operationId!, 'committed')).result).toEqual(removed.result)
    const reread = await invoke(client, 'story_arc_read', { arcId, expectedRevision: removed.result?.expectedRevision, requestKey: 'read-native-stage-detached' })
    await approve()
    const refreshed = await waitForOperation(client, reread.operationId!, 'completed')
    const actual = JSON.parse((await readMcpAttachment(client, refreshed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(actual).toMatchObject({ arc: { name: '深夜潜入灯塔', stages: '[]', description }, progress: { currentStageId: null, progressNote: saved.progress.progressNote } })
    const updating = await invoke(client, 'story_arc_update', { arcId, expectedRevision: removed.result?.expectedRevision,
      requestKey: 'native-story-arc-metadata', fields: { type: 'sub', description } })
    expect(updating.state).toBe('awaiting_author')
    await approve()
    const updated = await waitForOperation(client, updating.operationId!, 'committed')
    expect(updated.result).toMatchObject({ arcId, action: 'update' })
    const malformed = '{\n  "遗留数据":"破损的原始阶段"'
    await page.evaluate(async ({ arcId, malformed }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.storyArcs.update(arcId, { stages: malformed })
    }, { arcId, malformed })
    const damaged = (await status()).arcs[0]
    const fixedStage = { ...stage, id: 'restored-stable-stage', privateExtension: { beats: ['保留作者扩展'] } }
    const repair = await invoke(client, 'story_arc_stage_edit', { arcId, expectedRevision: damaged.expectedRevision,
      requestKey: 'repair-malformed-native-stage', edit: { kind: 'repair', stageJson: JSON.stringify([fixedStage]) } })
    expect(repair.state).toBe('awaiting_author')
    await expect(dialog).toContainText('破损的原始阶段')
    await approve()
    const repaired = await waitForOperation(client, repair.operationId!, 'committed')
    expect(repaired.result).toMatchObject({ arcId, action: 'stage-repair' })
    const patch = await invoke(client, 'story_arc_stage_edit', { arcId, expectedRevision: repaired.result?.expectedRevision,
      requestKey: 'patch-repaired-native-stage', edit: { kind: 'patch', stageId: fixedStage.id, patch: { startVolume: null } } })
    expect(patch.state).toBe('awaiting_author')
    await approve()
    const patched = await waitForOperation(client, patch.operationId!, 'committed')
    expect(patched.result).toMatchObject({ arcId, stageId: fixedStage.id, action: 'stage-patch' })
    const afterRepair = await invoke(client, 'story_arc_read', { arcId, expectedRevision: patched.result?.expectedRevision, requestKey: 'read-repaired-native-story-arc' })
    expect(afterRepair.state).toBe('awaiting_author')
    await approve()
    const repairedOriginal = await waitForOperation(client, afterRepair.operationId!, 'completed')
    const repairedData = JSON.parse((await readMcpAttachment(client, repairedOriginal.result?.attachment as McpTestAttachment)).toString('utf8'))
    const { startVolume: _cleared, ...otherwiseExact } = fixedStage
    expect(repairedData.arc.type).toBe('sub')
    expect(JSON.parse(repairedData.arc.stages)).toEqual([otherwiseExact])
    const references = await page.evaluate(async ({ projectId, arcId }) => {
      const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
      const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
      const { useCharacterStore } = await load<typeof import('../../src/stores/character')>('/storyforge/src/stores/character.ts')
      const { useStoryArcStore } = await load<typeof import('../../src/stores/story-arc')>('/storyforge/src/stores/story-arc.ts')
      const { resolveScopeLike, stampNewRecord } = await load<typeof import('../../src/lib/workspace/scope')>('/storyforge/src/lib/workspace/scope.ts')
      const scope = await resolveScopeLike(projectId)
      const otherArc = await useStoryArcStore.getState().addArc({ projectId, name: '保留的主线', type: 'main', stages: '[]' }, scope)
      const characterId = await useCharacterStore.getState().addCharacter({ projectId, name: '船童', roleWeight: 'secondary', moralAxis: 'neutral', orderAxis: 'neutral',
        homeWorldGroupId: null, isCrossWorld: false, shortDescription: '', appearance: '', personality: '', background: '这里保留角色原档。',
        motivation: '', abilities: '', relationships: '', arc: '' })
      await db.characters.update(characterId, { statusEvidenceStoryArcId: arcId })
      const now = Date.now()
      const crossingId = await db.storylineCrossings.add(stampNewRecord(scope, 'storylineCrossings', { projectId, arcIdA: arcId, arcIdB: otherArc,
        note: '原交汇。', evidenceQuote: '听见船笛', createdAt: now, updatedAt: now }, { owner: 'work' }))
      return { otherArc, characterId, crossingId, progressId: (await db.storylineProgress.where('arcId').equals(arcId).first())?.id }
    }, { projectId: current.projectId, arcId })
    const removingArc = { arcId, expectedRevision: (await status()).arcs.find(row => row.arcId === arcId)!.expectedRevision }
    const deletionPreview = await invoke(client, 'story_arc_remove', { ...removingArc, requestKey: 'story-arc-delete-stale-affects' })
    expect(deletionPreview.state).toBe('awaiting_author')
    await expect(dialog).toContainText('将随故事线变更的原生记录 · 3')
    await page.evaluate(async id => {
      const path = '/storyforge/src/stores/character.ts'
      const { useCharacterStore } = await import(path) as typeof import('../../src/stores/character')
      await useCharacterStore.getState().updateCharacter(id, { appearance: '船帽被风吹歪了。' })
    }, references.characterId)
    await approve()
    await waitForOperation(client, deletionPreview.operationId!, 'conflict')
    const deleting = await invoke(client, 'story_arc_remove', { ...removingArc, requestKey: 'story-arc-delete-with-exact-effects' })
    expect(deleting.state).toBe('awaiting_author')
    await approve()
    const deleted = await waitForOperation(client, deleting.operationId!, 'committed')
    expect(deleted.result?.affected).toEqual(expect.arrayContaining([{ table: 'storylineProgress', id: references.progressId, action: 'delete' },
      { table: 'storylineCrossings', id: references.crossingId, action: 'delete' }, { table: 'characters', id: references.characterId, action: 'detach' }]))
    await simulateMcpReplyLoss(page, deleting.operationId!)
    expect((await waitForOperation(client, deleting.operationId!, 'committed')).result).toEqual(deleted.result)
    expect((await status()).arcs.map(row => row.arcId)).toEqual([references.otherArc])
    const post = await page.evaluate(async ({ characterId, crossingId, progressId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return { character: await db.characters.get(characterId), crossing: await db.storylineCrossings.get(crossingId),
        progress: progressId === undefined ? undefined : await db.storylineProgress.get(progressId) }
    }, references)
    expect(post.character).toMatchObject({ statusEvidenceStoryArcId: null, background: '这里保留角色原档。', appearance: '船帽被风吹歪了。' })
    expect(post.crossing).toBeUndefined()
    expect(post.progress).toBeUndefined()
  } finally { await client.close() }
})

test('MCP runs the native story arc Skill for one stage and preserves its original response', async ({ page }) => {
  test.setTimeout(105_000)
  const baseUrl = 'https://story-arc-mcp.invalid/v1'
  const model = 'story-arc-fixture-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'story-arc-fixture-only',
      model, baseUrl, temperature: 0, maxTokens: 4096 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const firstEvent = ' 守灯人记下换班时间。 '
  const raw = '\n ' + JSON.stringify({ keyEvents: [firstEvent, '他沿着退潮的水线找到一页轮值表。'] }, null, 2) + '\n'
  const corrected = JSON.stringify({ keyEvents: [firstEvent, '守灯人照着被划去的名字找到遗留的雨衣。'] })
  const sorted = JSON.stringify({ keyEvents: JSON.parse(corrected).keyEvents.toReversed() })
  const plannedArc = { name: '返潮前的消息', type: 'sub', description: '信使循着一份过期潮汐表寻找回港的人。', stages: [
    { title: '收到错信', description: '她从封条后看见两个不同时辰。', keyEvents: ['信使抄下两个时辰。'] },
    { title: '辨明暗号', description: '她对照在仓库里发现的手册。', keyEvents: ['信使标出改动的页码。'] },
    { title: '沿旧路送信', description: '她随船沿废弃的航道寻找回港的人。', keyEvents: ['信使在头灯下认出旧船。'] },
  ] }
  const providerReplies = [raw, sorted, JSON.stringify({ storyArcs: [plannedArc] })]
  let calls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    expect(route.request().postDataJSON()).toMatchObject({ model })
    await route.fulfill({ json: { choices: [{ message: { content: providerReplies[calls++] }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 55, completion_tokens: 40, total_tokens: 95 } } })
  })
  await openHome(page)
  const { projectId } = await createFixture(page, 'independent-work', '城里最后一班灯')
  const stage = { id: 'first-watch', title: '第一班', description: '开门之前的换班', keyEvents: [firstEvent] }
  const nextStage = { id: 'last-watch', title: '末班', description: '他从雨衣口袋里取出纸条。', keyEvents: ['他关灯。'] }
  const arcId = await page.evaluate(async ({ projectId, stage, nextStage }) => {
    const path = '/storyforge/src/stores/story-arc.ts'
    const { useStoryArcStore } = await import(path) as typeof import('../../src/stores/story-arc')
    return useStoryArcStore.getState().addArc({ projectId, name: '寻找轮值表', type: 'main', description: '追查失踪者。',
      stages: JSON.stringify([stage, nextStage]) }, projectId)
  }, { projectId, stage, nextStage })
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const arc = async () => {
    const [row] = (await invoke(client, 'story_arc_list')).result?.arcs as { arcId: number; expectedRevision: string }[]
    return { arcId: row.arcId, expectedRevision: row.expectedRevision }
  }
  try {
    const baseline = await arc()
    const source = await invoke(client, 'story_arc_source')
    const input = { sourceHash: source.result?.sourceHash, action: { operation: 'append-events', ...baseline, stageId: stage.id },
      authorInstruction: '只扩写第一班的关键事件，沿用原事件。' }
    const start = await invoke(client, 'story_arc_generate', { ...input, requestKey: 'native-story-arc-candidate' })
    expect(start.state, JSON.stringify(start)).toBe('awaiting_author')
    expect(calls).toBe(0)
    await approve()
    const generated = await waitForOperation(client, start.operationId!, 'candidate_ready')
    const { runId, candidateHash, lastSequence: expectedLastSequence, originalResponses } = generated.result!
    expect(await arc()).toEqual(baseline)
    const candidate = await invoke(client, 'story_arc_candidate_read', { runId, candidateHash, expectedLastSequence, requestKey: 'native-story-arc-draft' })
    expect(candidate.state).toBe('awaiting_author')
    await approve()
    const draftFile = await waitForOperation(client, candidate.operationId!, 'completed')
    const currentDraft = JSON.parse((await readMcpAttachment(client, draftFile.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(Object.keys(currentDraft).sort()).toEqual(['draft', 'review'])
    expect(JSON.parse(currentDraft.draft)).toEqual(JSON.parse(raw))
    const hash = (originalResponses as { responseHash: string }[])[0].responseHash
    const original = await invoke(client, 'story_arc_response_read', { runId, expectedLastSequence, requestKey: 'native-story-arc-raw', responseHash: hash })
    expect(original.state).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, original.operationId!, 'completed')
    expect((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(raw)
    const revise = await invoke(client, 'story_arc_candidate_revise', { runId, expectedLastSequence, candidateHash,
      requestKey: 'native-story-arc-author-revised', draft: corrected })
    expect(revise.state).toBe('awaiting_author')
    await approve()
    const revised = await waitForOperation(client, revise.operationId!, 'committed')
    await simulateMcpReplyLoss(page, revise.operationId!)
    expect((await waitForOperation(client, revise.operationId!, 'committed')).result).toEqual(revised.result)
    const run = (await invoke(client, 'story_arc_run_get', { runId })).result!
    expect(run.originalResponses).toEqual(originalResponses)
    const adopt = await invoke(client, 'story_arc_candidate_decide', { runId, expectedLastSequence: run.lastSequence,
      candidateHash: revised.result?.candidateHash, requestKey: 'native-story-arc-adoption', decision: 'adopt' })
    expect(adopt.state).toBe('awaiting_author')
    await approve()
    const adopted = await waitForOperation(client, adopt.operationId!, 'committed')
    expect(adopted.result?.arcs).toEqual([{ arcId, name: '寻找轮值表' }])
    await simulateMcpReplyLoss(page, adopt.operationId!)
    expect((await waitForOperation(client, adopt.operationId!, 'committed')).result).toEqual(adopted.result)
    const read = await invoke(client, 'story_arc_read', { ...(await arc()), requestKey: 'native-story-arc-post-adoption' })
    await approve()
    const full = await waitForOperation(client, read.operationId!, 'completed')
    const actual = JSON.parse((await readMcpAttachment(client, full.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(JSON.parse(actual.arc.stages)).toEqual([{ ...stage, ...JSON.parse(corrected) }, nextStage])
    const afterAdoption = await arc()
    const sortSource = (await invoke(client, 'story_arc_source')).result?.sourceHash
    const sort = await invoke(client, 'story_arc_generate', { requestKey: 'sort-native-story-events', sourceHash: sortSource,
      action: { operation: 'sort-events', ...afterAdoption, stageId: stage.id }, authorInstruction: '只按因果重排第一班已有的两个关键事件。' })
    expect(sort.state).toBe('awaiting_author')
    await approve()
    const sortedCandidate = await waitForOperation(client, sort.operationId!, 'candidate_ready')
    const reject = await invoke(client, 'story_arc_candidate_decide', { requestKey: 'reject-native-event-sort',
      runId: sortedCandidate.result?.runId, expectedLastSequence: sortedCandidate.result?.lastSequence,
      candidateHash: sortedCandidate.result?.candidateHash, decision: 'reject' })
    expect(reject.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, reject.operationId!, 'cancelled')
    expect(await arc()).toEqual(afterAdoption)
    const create = await invoke(client, 'story_arc_generate', { requestKey: 'generate-native-story-subplot', sourceHash: sortSource,
      action: { operation: 'create' }, authorInstruction: '创作一条单独的信使支线，围绕过期的潮汐表。' })
    expect(create.state).toBe('awaiting_author')
    await approve()
    const createdCandidate = await waitForOperation(client, create.operationId!, 'candidate_ready')
    expect((await invoke(client, 'story_arc_list')).result?.arcs).toHaveLength(1)
    const newArc = await invoke(client, 'story_arc_candidate_decide', { requestKey: 'adopt-native-story-subplot',
      runId: createdCandidate.result?.runId, expectedLastSequence: createdCandidate.result?.lastSequence,
      candidateHash: createdCandidate.result?.candidateHash, decision: 'adopt' })
    expect(newArc.state).toBe('awaiting_author')
    await approve()
    const savedArc = await waitForOperation(client, newArc.operationId!, 'committed')
    expect(savedArc.result?.arcs).toEqual([{ arcId: expect.any(Number), name: plannedArc.name }])
    expect((await invoke(client, 'story_arc_list')).result?.arcs).toHaveLength(2)
    expect(calls).toBe(3)
  } finally { await client.close() }
})

test('MCP saves the native node canvas and discloses the original scoped node run', async ({ page }) => {
  test.setTimeout(100_000)
  const baseUrl = 'https://storyforge-node-field.invalid/v1'
  const model = 'storyforge-node-field-fixture'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'node-field-fixture-only', model, baseUrl, maxTokens: 4096, temperature: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const generatedField = '有人记得最后一盏灯，也有人想趁它熄灭改写记忆。'
  let modelCalls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    modelCalls++
    expect(route.request().postDataJSON()).toMatchObject({ model })
    expect(JSON.stringify(route.request().postDataJSON())).toContain('只保留原字')
    await route.fulfill({ json: { choices: [{ message: { content: JSON.stringify({ field: 'theme', value: generatedField }) }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 30, completion_tokens: 25, total_tokens: 55 } } })
  })
  await openHome(page)
  const owner = await createFixture(page, 'independent-work', '节点工作台')
  const parallel = await createFixture(page, 'independent-work', '另一个工作台')
  const foreignFlow = await page.evaluate(async projectId => {
    const path = '/storyforge/src/stores/node-flow.ts'
    const { useNodeFlowStore } = await import(path) as typeof import('../../src/stores/node-flow')
    return useNodeFlowStore.getState().createFlow(projectId, null)
  }, parallel.projectId)
  await page.goto('./home/settings?project=' + owner.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const list = async () => (await invoke(client, 'node_flow_list')).result as { expectedRevision: string; flows: { flowId: number; expectedRevision: string }[] }
  try {
    expect((await invoke(client, 'node_catalog')).result?.official).toEqual(expect.arrayContaining([expect.objectContaining({ id: 'long-novel' })]))
    expect((await invoke(client, 'node_flow_read', { flowId: foreignFlow, expectedRevision: '0'.repeat(64), requestKey: 'foreign-node-flow' })).state).toBe('not_available')
    const start = await invoke(client, 'node_flow_create', { requestKey: 'create-native-node-flow', expectedRevision: (await list()).expectedRevision, preset: { kind: 'blank' } })
    expect(start.state, JSON.stringify(start)).toBe('awaiting_author')
    await approve()
    const created = await waitForOperation(client, start.operationId!, 'committed')
    const flowId = created.result?.flowId as number
    const update = async (requestKey: string, edit: object) => {
      const { expectedRevision } = (await list()).flows.find(row => row.flowId === flowId)!
      const op = await invoke(client, 'node_flow_edit', { flowId, expectedRevision, requestKey, edit })
      expect(op.state, JSON.stringify(op)).toBe('awaiting_author')
      await approve()
      return waitForOperation(client, op.operationId!, 'committed')
    }
    const manual = await update('add-native-input-node', { kind: 'add-node', templateId: 'input.manual-text', position: { x: 33, y: 44 } })
    const nodeId = manual.result?.nodeId as string
    const story = await update('add-native-story-node', { kind: 'add-node', templateId: 'story.theme' })
    const storyId = story.result?.nodeId as string
    const original = ' 只保留原字。\n 手稿里没有增加其他段落。 '
    await update('write-native-node-text', { kind: 'set-parameter', nodeId, parameter: 'text', value: original })
    const edge = await update('save-native-node-edge', { kind: 'connect', sourceNodeId: nodeId, sourcePortId: 'text', targetNodeId: storyId, targetPortId: 'context' })
    await simulateMcpReplyLoss(page, edge.operationId!)
    expect((await waitForOperation(client, edge.operationId!, 'committed')).result).toEqual(edge.result)
    const expectedRevision = (await list()).flows.find(row => row.flowId === flowId)!.expectedRevision
    const invalid = await invoke(client, 'node_flow_edit', { flowId, expectedRevision, requestKey: 'reject-invalid-node-port',
      edit: { kind: 'connect', sourceNodeId: storyId, sourcePortId: 'candidate', targetNodeId: nodeId, targetPortId: 'missing' } })
    expect(invalid.state).toBe('invalid_input')
    const reading = await invoke(client, 'node_flow_read', { flowId, expectedRevision, requestKey: 'disclose-native-node-graph' })
    expect(reading.state).toBe('awaiting_author')
    await approve()
    const read = await waitForOperation(client, reading.operationId!, 'completed')
    const flow = JSON.parse((await readMcpAttachment(client, read.result?.attachment as McpTestAttachment)).toString('utf8'))
    const graph = JSON.parse(flow.graphJson)
    expect(graph.nodes[0]).toMatchObject({ id: nodeId, x: 33, y: 44, config: { text: original } })
    expect(graph.edges).toMatchObject([{ id: edge.result?.edgeId, sourceNodeId: nodeId, targetNodeId: storyId }])
    const wholePlan = await invoke(client, 'node_run_plan', { flowId, expectedRevision })
    expect(wholePlan.result).toMatchObject({ localExecution: false, modelNodes: [storyId] })
    const blocked = await invoke(client, 'node_run_start', { flowId, expectedRevision, planHash: wholePlan.result?.planHash, requestKey: 'reject-model-branch-with-local-approval' })
    expect(blocked.state).toBe('conflict')
    const selectedPlan = await invoke(client, 'node_run_plan', { flowId, expectedRevision, targetNodeId: nodeId })
    expect(selectedPlan.result).toMatchObject({ localExecution: true, estimatedAiCalls: 0, nodes: [{ id: nodeId, templateId: 'input.manual-text' }] })
    const runInput = { flowId, expectedRevision, targetNodeId: nodeId, planHash: selectedPlan.result?.planHash, requestKey: 'native-local-node-execution' }
    const executing = await invoke(client, 'node_run_start', runInput)
    expect(executing.state).toBe('awaiting_author')
    expect((await invoke(client, 'node_run_list', { flowId })).result?.runs).toEqual([])
    await approve()
    const execution = await waitForOperation(client, executing.operationId!, 'completed')
    const runId = execution.result?.runId
    await simulateMcpReplyLoss(page, executing.operationId!)
    expect((await waitForOperation(client, executing.operationId!, 'completed')).result).toEqual(execution.result)
    expect(await invoke(client, 'node_run_start', runInput)).toMatchObject({ operationId: executing.operationId, result: execution.result })
    const history = await invoke(client, 'node_run_list', { flowId })
    expect(history.result?.runs).toHaveLength(1)
    const [saved] = (history.result?.runs as { runId: number; expectedRevision: string; status: string }[])
    expect(saved).toMatchObject({ runId, status: 'completed' })
    const evidence = await invoke(client, 'node_run_read', { runId, flowId, expectedRevision: saved.expectedRevision, requestKey: 'native-node-run-evidence', part: 'results' })
    expect(evidence.state).toBe('awaiting_author')
    await approve()
    const done = await waitForOperation(client, evidence.operationId!, 'completed')
    const results = JSON.parse((await readMcpAttachment(client, done.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(results[nodeId]).toMatchObject({ nodeId, output: original })
    expect(results[storyId]).toBeUndefined()
    expect(wholePlan.result?.fieldModelExecution).toBe(true)
    const setModel = (replacement: string) => page.evaluate(async name => {
      const path = '/storyforge/src/stores/ai-config.ts'
      const { useAIConfigStore } = await import(path) as typeof import('../../src/stores/ai-config')
      useAIConfigStore.getState().setConfig({ model: name })
    }, replacement)
    const modelPlan = { flowId, expectedRevision, planHash: wholePlan.result?.planHash }
    const staleModel = await invoke(client, 'node_run_model_start', { ...modelPlan, requestKey: 'stale-native-node-model' })
    expect(staleModel.state).toBe('awaiting_author')
    await expect(dialog).toContainText(model)
    await setModel('different-connection-fixture')
    await approve()
    await waitForOperation(client, staleModel.operationId!, 'conflict')
    expect(modelCalls).toBe(0)
    expect((await invoke(client, 'node_run_list', { flowId })).result?.runs).toHaveLength(1)
    await setModel(model)
    const modelRun = await invoke(client, 'node_run_model_start', { ...modelPlan, requestKey: 'run-native-story-field-node' })
    expect(modelRun.state).toBe('awaiting_author')
    await approve()
    const candidate = await waitForOperation(client, modelRun.operationId!, 'candidate_ready')
    expect(modelCalls).toBe(1)
    await simulateMcpReplyLoss(page, modelRun.operationId!)
    expect((await waitForOperation(client, modelRun.operationId!, 'candidate_ready')).result).toEqual(candidate.result)
    const modelEvidence = await invoke(client, 'node_run_read', { runId: candidate.result?.runId, flowId, expectedRevision: candidate.result?.expectedRevision,
      requestKey: 'native-node-field-candidate-disclose', part: 'results' })
    expect(modelEvidence.state).toBe('awaiting_author')
    await approve()
    const exposed = await waitForOperation(client, modelEvidence.operationId!, 'completed')
    const produced = JSON.parse((await readMcpAttachment(client, exposed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(produced[storyId]).toMatchObject({ status: 'candidate', domain: { kind: 'story-core-field', targetField: 'theme' } })
    expect(produced[storyId].output).toContain(generatedField)
    const theme = async () => ((await invoke(client, 'story_core_fields')).result?.fields as { field: string; recordId: number | null;
      expectedRevision: string }[]).find(item => item.field === 'theme')!
    expect((await theme()).recordId).toBeNull()
    const candidateRef = { runId: candidate.result?.runId, flowId, nodeId: storyId, expectedRevision: candidate.result?.expectedRevision }
    const fieldCandidate = await invoke(client, 'node_candidate_get', candidateRef)
    expect(fieldCandidate.result).toMatchObject({ status: 'candidate', fieldProducer: true, variantCount: 1 })
    const originalRef = { ...candidateRef, candidateHash: fieldCandidate.result?.candidateHash }
    const showing = await invoke(client, 'node_candidate_read', { ...originalRef, requestKey: 'disclose-single-native-node-candidate' })
    expect(showing.state).toBe('awaiting_author')
    await approve()
    const shown = await waitForOperation(client, showing.operationId!, 'completed')
    expect((await readMcpAttachment(client, shown.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(produced[storyId].output)
    const approvedTheme = '守灯人要决定把记忆交给谁。  最后一盏灯不能交给盗船人。'
    const revising = await invoke(client, 'node_candidate_revise', { ...originalRef, requestKey: 'revise-native-field-candidate',
      draft: JSON.stringify({ field: 'theme', value: approvedTheme }) })
    expect(revising.state).toBe('awaiting_author')
    await approve()
    const revised = await waitForOperation(client, revising.operationId!, 'committed')
    await simulateMcpReplyLoss(page, revising.operationId!)
    expect((await waitForOperation(client, revising.operationId!, 'committed')).result).toEqual(revised.result)
    expect((await theme()).recordId).toBeNull()
    expect((await invoke(client, 'node_candidate_decide', { ...originalRef, requestKey: 'reject-old-native-field-version', decision: 'adopt' })).state).toBe('conflict')
    const adopting = await invoke(client, 'node_candidate_decide', { ...candidateRef, expectedRevision: revised.result?.expectedRevision,
      candidateHash: revised.result?.candidateHash, requestKey: 'adopt-native-field-candidate', decision: 'adopt' })
    expect(adopting.state).toBe('awaiting_author')
    await expect(dialog).toContainText('守灯人要决定把记忆交给谁')
    expect((await theme()).recordId).toBeNull()
    await approve()
    const adopted = await waitForOperation(client, adopting.operationId!, 'committed')
    expect(adopted.result?.canonReceipt).toMatchObject({ target: 'storyCores', records: [{ fields: ['theme'] }] })
    await simulateMcpReplyLoss(page, adopting.operationId!)
    expect((await waitForOperation(client, adopting.operationId!, 'committed')).result).toEqual(adopted.result)
    const field = await theme()
    expect(field.recordId).toEqual(expect.any(Number))
    const canon = await invoke(client, 'story_core_field_read', { field: 'theme', expectedRevision: field.expectedRevision, requestKey: 'read-step-field-from-native-node' })
    expect(canon.state).toBe('awaiting_author')
    await approve()
    const canonical = await waitForOperation(client, canon.operationId!, 'completed')
    expect((await readMcpAttachment(client, canonical.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(approvedTheme)
    expect(modelCalls).toBe(1)
    const regenerating = await invoke(client, 'node_run_model_start', { ...modelPlan, requestKey: 'node-field-candidate-to-reject' })
    expect(regenerating.state).toBe('awaiting_author')
    await approve()
    const secondCandidate = await waitForOperation(client, regenerating.operationId!, 'candidate_ready')
    const second = { ...candidateRef, runId: secondCandidate.result?.runId, expectedRevision: secondCandidate.result?.expectedRevision }
    const secondIdentity = await invoke(client, 'node_candidate_get', second)
    const rejecting = await invoke(client, 'node_candidate_decide', { ...second, candidateHash: secondIdentity.result?.candidateHash,
      requestKey: 'reject-new-native-field-candidate', decision: 'reject' })
    expect(rejecting.state).toBe('awaiting_author')
    await approve()
    const rejected = await waitForOperation(client, rejecting.operationId!, 'cancelled')
    expect(rejected.result?.action).toBe('reject')
    expect(await theme()).toEqual(field)
    expect(modelCalls).toBe(2)
    const official = await invoke(client, 'node_flow_create', { requestKey: 'create-native-official-node-graph', expectedRevision: (await list()).expectedRevision,
      preset: { kind: 'official', templateId: 'long-novel' } })
    expect(official.state).toBe('awaiting_author')
    await approve()
    const officialSaved = await waitForOperation(client, official.operationId!, 'committed')
    expect((await list()).flows).toHaveLength(2)
    const removingFlow = { flowId, expectedRevision: (await list()).flows.find(row => row.flowId === flowId)!.expectedRevision }
    const staleRemoval = await invoke(client, 'node_flow_remove', { ...removingFlow, requestKey: 'node-graph-removal-stale-runs' })
    expect(staleRemoval.state).toBe('awaiting_author')
    await expect(dialog).toContainText('将随节点图变更的原生记录 · 5')
    const extraRun = await page.evaluate(async ({ flowId, nodeId }) => {
      const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
      const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
      const { runAuthoringGraph } = await load<typeof import('../../src/lib/node-authoring/executor')>('/storyforge/src/lib/node-authoring/executor.ts')
      const flow = await db.nodeFlows.get(flowId)
      if (!flow) throw new Error('missing native graph for later run')
      return (await runAuthoringGraph({ flow, targetNodeId: nodeId })).run.id
    }, { flowId, nodeId })
    await approve()
    await waitForOperation(client, staleRemoval.operationId!, 'conflict')
    const deletion = await invoke(client, 'node_flow_remove', { ...removingFlow, requestKey: 'node-graph-removal-confirm-exact' })
    expect(deletion.state).toBe('awaiting_author')
    await expect(dialog).toContainText('将随节点图变更的原生记录 · 6')
    await approve()
    const removed = await waitForOperation(client, deletion.operationId!, 'committed')
    expect(removed.result?.affected).toEqual(expect.arrayContaining([{ table: 'nodeRuns', id: extraRun, action: 'delete' },
      expect.objectContaining({ table: 'agentRuns', action: 'detach' })]))
    await simulateMcpReplyLoss(page, deletion.operationId!)
    expect((await waitForOperation(client, deletion.operationId!, 'committed')).result).toEqual(removed.result)
    expect((await list()).flows.map(row => row.flowId)).toEqual([officialSaved.result?.flowId])
    expect((await invoke(client, 'node_run_list', { flowId })).state).toBe('not_available')
    expect(await theme()).toEqual(field)
  } finally { await client.close() }
})

test('MCP edits original history records in a longform World and an independent World', async ({ page }) => {
  test.setTimeout(100_000)
  await openHome(page)
  const work = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { createWorkspace } = await load<typeof import('../../src/lib/workspace/create-workspace')>('/storyforge/src/lib/workspace/create-workspace.ts')
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { scope } = await createWorkspace({ name: '未纪年的港口', description: '', genres: ['fantasy'], status: 'drafting', targetWordCount: 40_000 },
      { kind: 'novel', novelProfile: 'long', purpose: 'independent-work', importedNovelText: '第一章 灯塔口\n\n这一日，港口点亮了第一盏灯。' })
    const chapter = await db.chapters.where('projectId').equals(scope.projectId).first()
    return { ...scope, chapterId: chapter?.id }
  })
  const world = await createFixture(page, 'world-engine', '另一部世界史')
  const foreignItem = await page.evaluate(async projectId => {
    const path = '/storyforge/src/stores/historical.ts'
    const { useHistoricalStore } = await import(path) as typeof import('../../src/stores/historical')
    return useHistoricalStore.getState().addEvent({ projectId, title: '隔离世界的洪水', era: 'custom', date: '冬至前夕', year: null, description: '', isHistorical: false }, projectId)
  }, world.projectId)
  await page.goto('./home/settings?project=' + work.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  try {
    expect((await invoke(client, 'history_read', { kind: 'event', itemId: foreignItem, expectedRevision: '0'.repeat(64), requestKey: 'private-world-history' })).state).toBe('not_available')
    const roster = await invoke(client, 'history_list', { kind: 'event' })
    expect(roster.result?.items).toEqual([])
    expect(work.chapterId).toEqual(expect.any(Number))
    const description = ' 没有原点的海潮换了方向。\n  第二日才有人记下来。 '
    const entry = { kind: 'event', fields: { era: '远潮时代', date: '第一次潮灯熄灭之前', year: null,
      title: '潮灯换代', description, isHistorical: false, relatedChapterIds: [work.chapterId] } }
    const request = await invoke(client, 'history_create', { entry, expectedRevision: roster.result?.expectedRevision, requestKey: 'native-historical-record' })
    expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
    await expect(dialog).toContainText('灯塔口')
    await approve()
    const added = await waitForOperation(client, request.operationId!, 'committed')
    const ref = { itemId: added.result?.itemId, expectedRevision: added.result?.expectedRevision }
    expect((await invoke(client, 'history_list', { kind: 'event' })).result?.items).toMatchObject([{ itemId: ref.itemId, year: null, date: entry.fields.date }])
    const changing = await invoke(client, 'history_edit', { ...ref, requestKey: 'year-zero-history-original', entry: { kind: 'event', fields: { year: 0 } } })
    expect(changing.state).toBe('awaiting_author')
    await approve()
    const changed = await waitForOperation(client, changing.operationId!, 'committed')
    await simulateMcpReplyLoss(page, changing.operationId!)
    expect((await waitForOperation(client, changing.operationId!, 'committed')).result).toEqual(changed.result)
    const read = await invoke(client, 'history_read', { kind: 'event', itemId: ref.itemId, expectedRevision: changed.result?.expectedRevision, requestKey: 'history-exact-full-original' })
    await approve()
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    const original = JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(original).toMatchObject({ ...entry.fields, year: 0, worldId: work.worldId, projectId: work.projectId, description })
    expect(original.workId).toBeUndefined()
    const removing = await invoke(client, 'history_remove', { kind: 'event', itemId: ref.itemId, expectedRevision: added.result?.expectedRevision, requestKey: 'history-stale-original-delete' })
    expect(removing.state).toBe('conflict')
    const remove = await invoke(client, 'history_remove', { kind: 'event', itemId: ref.itemId, expectedRevision: changed.result?.expectedRevision, requestKey: 'history-actual-native-delete' })
    expect(remove.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, remove.operationId!, 'committed')).result?.action).toBe('remove')
    expect((await invoke(client, 'history_list', { kind: 'event' })).result?.items).toEqual([])
  } finally { await client.close() }
  await page.goto('./home/settings?project=' + world.projectId)
  const independent = await connect(page, '授权操作当前工作区')
  try {
    const eventItems = await invoke(independent, 'history_list', { kind: 'event' })
    expect(eventItems.result?.items).toMatchObject([{ itemId: foreignItem, name: '隔离世界的洪水' }])
    const keywords = await invoke(independent, 'history_list', { kind: 'keyword' })
    const fields = { keyword: '石头潮钟', category: 'technology', era: '第一纪年', description: '一块坏掉的石头钟，专门记录落潮。' }
    const adding = await invoke(independent, 'history_create', { entry: { kind: 'keyword', fields }, expectedRevision: keywords.result?.expectedRevision, requestKey: 'standalone-world-history-keyword' })
    expect(adding.state).toBe('awaiting_author')
    await approve()
    const saved = await waitForOperation(independent, adding.operationId!, 'committed')
    const editing = await invoke(independent, 'history_edit', { itemId: saved.result?.itemId, expectedRevision: saved.result?.expectedRevision,
      entry: { kind: 'keyword', fields: { category: 'culture', customTimeRange: '接近潮汐表的末页' } }, requestKey: 'standalone-history-keyword-edit' })
    expect(editing.state).toBe('awaiting_author')
    await approve()
    const changed = await waitForOperation(independent, editing.operationId!, 'committed')
    const reading = await invoke(independent, 'history_read', { kind: 'keyword', itemId: saved.result?.itemId, expectedRevision: changed.result?.expectedRevision, requestKey: 'standalone-history-keyword-original' })
    await approve()
    const selected = await waitForOperation(independent, reading.operationId!, 'completed')
    const original = JSON.parse((await readMcpAttachment(independent, selected.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(original).toMatchObject({ ...fields, category: 'culture', customTimeRange: '接近潮汐表的末页', projectId: world.projectId })
  } finally { await independent.close() }
})

test('MCP preserves native longform foreshadowing and verifies the original chapter and outline references', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const seed = async (name: string) => {
      const { scope } = await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 20_000 },
        { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 北岸\n北风起。\n\n第二章 盐门\n盐门开。' })
      const chapters = await db.chapters.where('projectId').equals(scope.projectId).filter(row => row.workId === scope.workId).sortBy('id')
      return { scope, chapters: chapters.map(row => ({ id: row.id!, title: row.title, outlineNodeId: row.outlineNodeId! })) }
    }
    return { original: await seed('原作伏笔'), foreign: await seed('异作伏笔') }
  })
  await page.goto('./home/settings?project=' + fixture.original.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const write = (expectedRevision: unknown, change: object, requestKey: string) => invoke(client, 'work_foreshadow_write', { expectedRevision, change, requestKey })
  const [first, second] = fixture.original.chapters
  try {
    const initial = await invoke(client, 'work_foreshadow_list')
    expect(initial.result?.foreshadows).toEqual([])
    const fields = { name: ' 盐门的旧印 ', type: 'symbol', description: '  原逐字描述。\n\n原第二段。  ', notes: '实际保留的原备注',
      plantChapterId: first.id, echoChapterIds: [second.id] }
    const foreign = await write(initial.result?.expectedRevision, { action: 'create', fields: { ...fields, plantChapterId: fixture.foreign.chapters[0].id } }, 'refuse-foreign-chapter-for-foreshadow')
    expect(foreign.state).toBe('not_available')
    const creation = await write(initial.result?.expectedRevision, { action: 'create', fields }, 'create-native-work-foreshadow')
    expect(creation.state, JSON.stringify(creation)).toBe('awaiting_author')
    await expect(dialog).toContainText(second.title)
    await approve()
    const created = await waitForOperation(client, creation.operationId!, 'committed')
    const foreshadowId = Number(created.result?.foreshadowId)
    await simulateMcpReplyLoss(page, creation.operationId!)
    expect((await waitForOperation(client, creation.operationId!, 'committed')).result).toEqual(created.result)
    const read = await invoke(client, 'work_foreshadow_read', { requestKey: 'authorize-foreshadow-original', foreshadowId,
      expectedRevision: created.result?.expectedRevision })
    expect(read.state, JSON.stringify(read)).toBe('awaiting_author')
    await approve()
    const received = await waitForOperation(client, read.operationId!, 'completed')
    const file = received.result?.attachment as McpTestAttachment
    const original = JSON.parse((await readMcpAttachment(client, file)).toString('utf8'))
    expect(original).toMatchObject({ ...fields, id: foreshadowId, echoChapterIds: JSON.stringify([second.id]),
      workId: fixture.original.scope.workId, status: 'planned' })
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    const editing = await write(created.result?.expectedRevision, { action: 'edit', foreshadowId,
      fields: { status: 'echoed', resolveChapterId: second.id } }, 'edit-native-work-foreshadow')
    expect(editing.state, JSON.stringify(editing)).toBe('awaiting_author')
    await approve()
    const edited = await waitForOperation(client, editing.operationId!, 'committed')
    expect((await invoke(client, 'work_foreshadow_list', { status: 'echoed' })).result?.foreshadows).toMatchObject([
      { foreshadowId, status: 'echoed', expectedRevision: edited.result?.expectedRevision },
    ])
    const remove = (requestKey: string) => write(edited.result?.expectedRevision, { action: 'remove', foreshadowId }, requestKey)
    const stale = await remove('refuse-unreviewed-late-foreshadow-link')
    expect(stale.state).toBe('awaiting_author')
    const outlineId = await page.evaluate(async ({ scope, outlineNodeId, foreshadowId }) => {
      const schemaPath = '/storyforge/src/lib/db/schema.ts'
      const scopePath = '/storyforge/src/lib/workspace/scope.ts'
      const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
      const { stampNewRecord } = await import(scopePath) as typeof import('../../src/lib/workspace/scope')
      return db.detailedOutlines.add(stampNewRecord(scope, 'detailedOutlines', { projectId: scope.projectId, outlineNodeId,
        scenes: [], foreshadowIds: [foreshadowId], createdAt: Date.now(), updatedAt: Date.now() }, { owner: 'work' }))
    }, { scope: fixture.original.scope, outlineNodeId: second.outlineNodeId, foreshadowId })
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const deletion = await remove('remove-reviewed-native-foreshadow-and-link')
    expect(deletion.state, JSON.stringify(deletion)).toBe('awaiting_author')
    await expect(dialog).toContainText('解除引用')
    await approve()
    const deleted = await waitForOperation(client, deletion.operationId!, 'committed')
    expect(deleted.result?.affected).toEqual([{ table: 'detailedOutlines', id: outlineId, action: 'detach' }])
    await simulateMcpReplyLoss(page, deletion.operationId!)
    expect((await waitForOperation(client, deletion.operationId!, 'committed')).result).toEqual(deleted.result)
    await expect.poll(async () => (await invoke(client, 'work_foreshadow_list')).result?.foreshadows).toEqual([])
    expect(await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.detailedOutlines.get(id))?.foreshadowIds
    }, outlineId)).toEqual([])
  } finally { await client.close() }
})

test('MCP preserves original cultivation progress evidence, resumes frozen adoption and reprojects a confirmed removal', async ({ page }) => {
  test.setTimeout(155_000)
  const baseUrl = 'https://cultivation-progress-mcp.invalid/v1', model = 'cultivation-progress-native-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'cultivation-progress-fixture-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 128_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const dbPath = '/storyforge/src/lib/db/schema.ts', workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { scope } = await createWorkspace({ name: '孤帆剑录', description: '', genres: ['幻想'], status: 'drafting', targetWordCount: 8000 }, {
      purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
      importedNovelText: '第一章 炼体\n夜雨过后，林舟静候了整整一夜，终于正式踏入炼体境，才握住墙角的长剑。\n\n第二章 剑胎\n雷声滚过山谷，林舟承受九次雷击，终于正式凝成剑胎，缓步走回山门。',
    })
    const { projectId, worldId, workId } = scope
    const now = Date.now()
    const systemId = await db.cultivationSystems.add({ projectId, worldId, worldGroupId: null, name: '孤帆剑修', description: '',
      stages: JSON.stringify([{ id: 'body', name: '炼体', parentStageIds: [] }, { id: 'sword', name: '剑胎', parentStageIds: ['body'] }]),
      createdAt: now, updatedAt: now })
    const characterId = await db.characters.add({ projectId, worldId, name: '林舟', roleWeight: 'main', cultivationSystemId: systemId,
      homeWorldGroupId: null, isCrossWorld: false, createdAt: now, updatedAt: now } as import('../../src/lib/types').Character)
    const chapters = await db.chapters.where('projectId').equals(projectId).filter(row => row.workId === workId).sortBy('order')
    return { projectId, systemId, characterId, chapters: chapters.map(row => row.id!) }
  })
  const firstEvent = { characterId: fixture.characterId, cultivationSystemId: fixture.systemId, stageId: 'body', trigger: '静候了整整一夜', quote: '正式踏入炼体境' }
  const secondEvent = { ...firstEvent, stageId: 'sword', trigger: '承受九次雷击', quote: '正式凝成剑胎' }
  const raw = [firstEvent, secondEvent].map(event => JSON.stringify({ events: [event] }, null, 2) + '\n')
  const malformed = '模型返回了未闭合的对象：{ "events": [\n'
  raw.push(malformed)
  let calls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    expect(JSON.stringify(request.messages)).toContain('孤帆剑修')
    const index = calls++
    if (index === 3) return route.abort('failed')
    const content = raw[index] ?? raw[0]
    return route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 80, completion_tokens: 80, total_tokens: 160 } } })
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const list = () => invoke(client, 'work_cultivation_progress_list', { characterId: fixture.characterId })
  const requestGeneration = async (chapterId: number, requestKey: string) => {
    const source = await invoke(client, 'work_cultivation_progress_source', { chapterId })
    expect(source.state, JSON.stringify(source)).toBe('available')
    expect(source.result).toMatchObject({ chapterId, sources: ['chapterContent', 'cultivationProgressExtractionBaseline'] })
    return invoke(client, 'work_cultivation_progress_generate', { chapterId, requestKey, sourceHash: source.result?.sourceHash })
  }
  const generate = async (chapterId: number, requestKey: string) => {
    const pending = await requestGeneration(chapterId, requestKey)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText(model)
    await approve()
    return waitForOperation(client, pending.operationId!, 'candidate_ready')
  }
  const reference = (result: ToolResponse) => ({ runId: result.result?.runId,
    expectedLastSequence: result.result?.lastSequence, candidateHash: result.result?.candidateHash })
  const decide = (result: ToolResponse, requestKey: string, selectedIndexes = [0]) => invoke(client, 'work_cultivation_progress_decide', {
    ...reference(result), requestKey, decision: { action: 'adopt', selectedIndexes },
  })
  const installFault = (table: 'cultivationProgress' | 'snapshots') => page.evaluate(async table => {
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const target = window as Window & { clearCultivationFault?: () => void }
    if (table === 'cultivationProgress') {
      const refuse = () => { throw Error('MCP QA interrupted the cultivation event write') }
      db.cultivationProgress.hook('creating', refuse)
      target.clearCultivationFault = () => db.cultivationProgress.hook('creating').unsubscribe(refuse)
    } else {
      const refuse = (changes: Record<string, unknown>) => {
        if (Object.prototype.hasOwnProperty.call(changes, 'authorEditReceipt')) throw Error('MCP QA interrupted the cultivation removal receipt')
      }
      db.snapshots.hook('updating', refuse)
      target.clearCultivationFault = () => db.snapshots.hook('updating').unsubscribe(refuse)
    }
  }, table)
  const clearFault = () => page.evaluate(() => (window as Window & { clearCultivationFault?: () => void }).clearCultivationFault?.())
  try {
    const initial = await generate(fixture.chapters[0], 'candidate-from-original-cultivation-chapter')
    expect(initial.result).toMatchObject({ candidateReady: true, count: 1, chapterId: fixture.chapters[0] })
    expect((await list()).result).toMatchObject({ events: [], current: null })
    expect((await requestGeneration(fixture.chapters[1], 'pending-native-cultivation-candidate-blocks-generation')).state).toBe('conflict')
    await simulateMcpReplyLoss(page, initial.operationId!)
    expect((await waitForOperation(client, initial.operationId!, 'candidate_ready')).result).toEqual(initial.result)
    const read = await invoke(client, 'work_cultivation_progress_candidate_read', { ...reference(initial), requestKey: 'read-original-cultivation-candidate' })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const candidate = await waitForOperation(client, read.operationId!, 'completed')
    expect(JSON.parse((await readMcpAttachment(client, candidate.result?.attachment as McpTestAttachment)).toString('utf8')).events)
      .toMatchObject([{ characterId: fixture.characterId, stageId: 'body', evidenceQuote: firstEvent.quote }])
    const { runId, expectedLastSequence } = reference(initial)
    const original = await invoke(client, 'work_cultivation_progress_response_read', { runId, expectedLastSequence,
      responseHash: (initial.result?.responses as string[])[0], requestKey: 'read-exact-cultivation-model-answer' })
    expect(original.state).toBe('awaiting_author')
    await approve()
    const answer = await waitForOperation(client, original.operationId!, 'completed')
    expect((await readMcpAttachment(client, answer.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(raw[0])
    expect((await decide(initial, 'invalid-cultivation-candidate-selection', [1])).state).toBe('invalid_input')
    const interrupted = await decide(initial, 'interrupted-cultivation-event-write')
    expect(interrupted.state).toBe('awaiting_author')
    await expect(dialog).toContainText(firstEvent.quote)
    await installFault('cultivationProgress')
    try {
      await approve()
      await waitForOperation(client, interrupted.operationId!, 'needs_verification')
      expect((await list()).result?.events).toEqual([])
    } finally { await clearFault() }
    const frozen = await invoke(client, 'work_cultivation_progress_run_get', { runId })
    expect(frozen.result).toMatchObject({ selectedIndexes: [0], confirmation: 'adopt' })
    const resumed = await decide(frozen, 'resume-same-frozen-cultivation-candidate')
    expect(resumed.state).toBe('awaiting_author')
    await approve()
    const adopted = await waitForOperation(client, resumed.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ written: 1, receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(calls).toBe(1)
    await simulateMcpReplyLoss(page, resumed.operationId!)
    expect((await waitForOperation(client, resumed.operationId!, 'committed')).result).toEqual(adopted.result)
    const next = await generate(fixture.chapters[1], 'candidate-from-native-next-cultivation-chapter')
    const nextAdoption = await decide(next, 'confirm-cultivation-breakthrough')
    expect(nextAdoption.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, nextAdoption.operationId!, 'committed')
    const saved = await list()
    const events = saved.result?.events as Array<{ eventId: number; expectedRevision: string }>
    expect(saved.result).toMatchObject({ current: { stageId: 'sword' }, events: [
      { stageName: '炼体', transition: 'enter' }, { stageName: '剑胎', transition: 'advance' },
    ] })
    const exact = await invoke(client, 'work_cultivation_progress_read', { eventId: events[0].eventId,
      expectedRevision: events[0].expectedRevision, requestKey: 'read-native-confirmed-cultivation-event' })
    expect(exact.state).toBe('awaiting_author')
    await approve()
    const exactFile = (await waitForOperation(client, exact.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, exactFile)).toString('utf8')))
      .toMatchObject({ id: events[0].eventId, sourceQuote: firstEvent.quote, sourceChapterId: fixture.chapters[0], status: 'confirmed' })
    const remove = (requestKey: string) => invoke(client, 'work_cultivation_progress_remove', {
      eventId: events[0].eventId, expectedRevision: events[0].expectedRevision, requestKey,
    })
    const failedRemoval = await remove('interrupt-cultivation-removal-proof')
    expect(failedRemoval.state).toBe('awaiting_author')
    await installFault('snapshots')
    try {
      await approve()
      await waitForOperation(client, failedRemoval.operationId!, 'needs_verification')
      expect((await list()).result).toEqual(saved.result)
    } finally { await clearFault() }
    const approvedRemoval = await remove('remove-exact-cultivation-event')
    expect(approvedRemoval.state).toBe('awaiting_author')
    await approve()
    const removed = await waitForOperation(client, approvedRemoval.operationId!, 'committed')
    expect(removed.result).toMatchObject({ eventId: events[0].eventId, remainingEventIds: [events[1].eventId] })
    expect((await list()).result).toMatchObject({ current: { eventId: events[1].eventId }, events: [{ eventId: events[1].eventId, transition: 'enter' }] })
    await simulateMcpReplyLoss(page, approvedRemoval.operationId!)
    expect((await waitForOperation(client, approvedRemoval.operationId!, 'committed')).result).toEqual(removed.result)
    const previousContext = (await list()).result?.context as { enabled: boolean; updatedAt: number }
    expect(previousContext.enabled).toBe(false)
    const context = await invoke(client, 'work_cultivation_progress_context', { expectedUpdatedAt: previousContext.updatedAt,
      enabled: true, requestKey: 'enable-native-cultivation-writing-context' })
    expect(context.state).toBe('awaiting_author')
    await approve()
    const enabled = await waitForOperation(client, context.operationId!, 'committed')
    expect(enabled.result).toMatchObject({ enabled: true, changed: true })
    expect((await list()).result?.context).toEqual({ enabled: true, updatedAt: enabled.result?.updatedAt })
    const downstream = await page.evaluate(async projectId => {
      const progressPath = '/storyforge/src/lib/cultivation/progress.ts'
      const { readCultivationProgressContext } = await import(progressPath) as typeof import('../../src/lib/cultivation/progress')
      return readCultivationProgressContext(projectId)
    }, fixture.projectId)
    expect(downstream).toContain('剑胎')
    await simulateMcpReplyLoss(page, context.operationId!)
    expect((await waitForOperation(client, context.operationId!, 'committed')).result).toEqual(enabled.result)
    expect((await invoke(client, 'work_cultivation_progress_context', { expectedUpdatedAt: previousContext.updatedAt,
      enabled: false, requestKey: 'refuse-old-native-cultivation-writing-context' })).state).toBe('conflict')
    expect(calls).toBe(2)
    const invalidAnswer = await requestGeneration(fixture.chapters[0], 'retain-malformed-cultivation-provider-answer')
    expect(invalidAnswer.state).toBe('awaiting_author')
    await approve()
    const invalidRun = await waitForOperation(client, invalidAnswer.operationId!, 'needs_verification')
    expect(invalidRun.result).toMatchObject({ runState: 'failed', chapterId: fixture.chapters[0], candidateReady: false })
    const malformedDisclosure = await invoke(client, 'work_cultivation_progress_response_read', { runId: invalidRun.result?.runId,
      expectedLastSequence: invalidRun.result?.lastSequence, responseHash: (invalidRun.result?.responses as string[])[0],
      requestKey: 'read-original-invalid-cultivation-answer' })
    expect(malformedDisclosure.state).toBe('awaiting_author')
    await approve()
    const malformedFile = (await waitForOperation(client, malformedDisclosure.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, malformedFile)).toString('utf8')).toBe(malformed)
    const uncertain = await requestGeneration(fixture.chapters[0], 'cultivation-model-result-unknown')
    expect(uncertain.state).toBe('awaiting_author')
    await approve()
    const paused = await waitForOperation(client, uncertain.operationId!, 'needs_verification')
    expect(paused.result).toMatchObject({ runState: 'paused', chapterId: fixture.chapters[0], responses: [] })
    expect((await requestGeneration(fixture.chapters[0], 'cultivation-unknown-result-blocks-resending')).state).toBe('conflict')
    expect(calls).toBe(4)
    const abandon = await invoke(client, 'work_cultivation_progress_abandon', { runId: paused.result?.runId,
      expectedLastSequence: paused.result?.lastSequence, requestKey: 'abandon-unknown-cultivation-provider-request' })
    expect(abandon.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, abandon.operationId!, 'cancelled')
    const rejecting = await generate(fixture.chapters[0], 'generate-separate-cultivation-candidate-for-rejection')
    const reject = await invoke(client, 'work_cultivation_progress_decide', {
      ...reference(rejecting), decision: { action: 'reject' }, requestKey: 'reject-original-cultivation-proposal',
    })
    expect(reject.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, reject.operationId!, 'cancelled')
    expect((await list()).result?.events).toMatchObject([{ eventId: events[1].eventId, transition: 'enter' }])
    expect(calls).toBe(5)
  } finally { await client.close() }
})

test('MCP uses the native foreshadowing Skill, discloses the original answer and adopts selected suggestions', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'https://foreshadow-mcp.invalid/v1', model = 'foreshadow-original-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'foreshadow-fixture-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const suggestions = [
    { name: '反照的空椅', type: 'symbol', description: '椅子在开局没有主人，中途的肖像让作者确认它属于守夜人。' },
    { name: '没有落款的潮信', type: 'dialogue', description: '潮信前后两次写法相同，第三次露出缺失的字。' },
  ]
  const second = { name: '窗台上的方石', type: 'environment', description: '方石藏起一把用过的钥匙。' }
  const raw = JSON.stringify({ foreshadows: suggestions }, null, 2)
  let calls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    expect(JSON.stringify(request.messages)).toContain('镜台的伏笔')
    const content = calls++ === 0 ? raw : JSON.stringify({ foreshadows: [second] })
    return route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 80, completion_tokens: 80, total_tokens: 160 } } })
  })
  await openHome(page)
  const scope = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
    return (await createWorkspace({ name: '镜台的伏笔', description: '原创的镜台调查', genres: ['幻想'], status: 'drafting', targetWordCount: 15000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 反照\n灯墙在冬天留下痕迹。' })).scope
  })
  await page.goto('./home/settings?project=' + scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const setModel = (modelName: string) => page.evaluate(async name => {
    const path = '/storyforge/src/stores/ai-config.ts'
    const { useAIConfigStore } = await import(path) as typeof import('../../src/stores/ai-config')
    useAIConfigStore.getState().setConfig({ model: name })
  }, modelName)
  const generate = async (requestKey: string) => {
    const source = await invoke(client, 'work_foreshadow_source')
    expect(source.state, JSON.stringify(source)).toBe('available')
    return invoke(client, 'work_foreshadow_generate', { sourceHash: source.result?.sourceHash, requestKey })
  }
  try {
    const outdated = await generate('review-foreshadow-before-route-change')
    expect(outdated.state, JSON.stringify(outdated)).toBe('awaiting_author')
    await expect(dialog).toContainText(model)
    await setModel('changed-model-after-author-review')
    await approve()
    await waitForOperation(client, outdated.operationId!, 'conflict')
    expect(calls).toBe(0)
    await setModel(model)
    const initial = await generate('generate-native-foreshadowing-suggestions')
    expect(initial.state, JSON.stringify(initial)).toBe('awaiting_author')
    await approve()
    const candidate = await waitForOperation(client, initial.operationId!, 'candidate_ready')
    expect(candidate.result).toMatchObject({ count: 2, candidateHash: expect.stringMatching(/^[a-f0-9]{64}$/), candidateReady: true })
    expect(calls).toBe(1)
    await simulateMcpReplyLoss(page, initial.operationId!)
    expect((await waitForOperation(client, initial.operationId!, 'candidate_ready')).result).toEqual(candidate.result)
    expect((await generate('block-unresolved-native-foreshadow-run')).state).toBe('conflict')
    expect((await invoke(client, 'work_foreshadow_list')).result?.foreshadows).toEqual([])
    const target = { runId: candidate.result?.runId, expectedLastSequence: candidate.result?.lastSequence, candidateHash: candidate.result?.candidateHash }
    const read = await invoke(client, 'work_foreshadow_candidate_read', { ...target, requestKey: 'disclose-native-foreshadowing-candidate' })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, read.operationId!, 'completed')
    const candidateFile = disclosed.result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, candidateFile)).toString('utf8')).suggestions).toEqual(suggestions)
    await invoke(client, 'attachment_release', { attachmentId: candidateFile.id })
    const responses = candidate.result?.responses as string[]
    expect(responses).toHaveLength(1)
    const original = await invoke(client, 'work_foreshadow_response_read', { runId: target.runId, expectedLastSequence: target.expectedLastSequence,
      responseHash: responses[0], requestKey: 'disclose-original-foreshadowing-answer' })
    expect(original.state).toBe('awaiting_author')
    await approve()
    const response = await waitForOperation(client, original.operationId!, 'completed')
    const rawFile = response.result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, rawFile)).toString('utf8')).toBe(raw)
    await invoke(client, 'attachment_release', { attachmentId: rawFile.id })
    const invalid = await invoke(client, 'work_foreshadow_candidate_decide', { ...target, decision: { action: 'adopt', selectedIndexes: [2] },
      requestKey: 'reject-invalid-foreshadowing-selection' })
    expect(invalid.state).toBe('invalid_input')
    const adoption = await invoke(client, 'work_foreshadow_candidate_decide', { ...target, decision: { action: 'adopt', selectedIndexes: [1] },
      requestKey: 'adopt-only-selected-native-foreshadowing-row' })
    expect(adoption.state).toBe('awaiting_author')
    await expect(dialog).toContainText(suggestions[1].name)
    await approve()
    const adopted = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ written: 1, selectedIndexes: [1], receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, adoption.operationId!)
    expect((await waitForOperation(client, adoption.operationId!, 'committed')).result).toEqual(adopted.result)
    expect((await invoke(client, 'work_foreshadow_list')).result?.foreshadows).toMatchObject([{ name: suggestions[1].name, status: 'planned' }])
    const again = await generate('generate-foreshadowing-for-author-rejection')
    expect(again.state).toBe('awaiting_author')
    await approve()
    const pending = await waitForOperation(client, again.operationId!, 'candidate_ready')
    const rejected = await invoke(client, 'work_foreshadow_candidate_decide', { runId: pending.result?.runId,
      expectedLastSequence: pending.result?.lastSequence, candidateHash: pending.result?.candidateHash, decision: { action: 'reject' },
      requestKey: 'author-rejects-native-foreshadowing-batch' })
    expect(rejected.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, rejected.operationId!, 'cancelled')).result?.confirmation).toBe('reject')
    expect((await invoke(client, 'work_foreshadow_list')).result?.foreshadows).toMatchObject([{ name: suggestions[1].name }])
    expect(calls).toBe(2)
  } finally { await client.close() }
})

test('MCP updates the native story timeline against the real longform chapter and preserves neighboring events', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const seed = async (name: string) => {
      const { scope } = await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
        { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 岸台\n修船人点灯。' })
      const chapter = await db.chapters.where('projectId').equals(scope.projectId).filter(row => row.workId === scope.workId).first()
      return { scope, chapterId: chapter!.id!, originalText: chapter!.content }
    }
    return { current: await seed('信使纪年'), other: await seed('另一本冒险') }
  })
  await page.goto('./home/settings?project=' + fixture.current.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const list = () => invoke(client, 'work_story_timeline_list')
  const write = (expectedRevision: unknown, change: object, requestKey: string) => invoke(client, 'work_story_timeline_write', { expectedRevision, change, requestKey })
  try {
    const initial = await list()
    expect(initial.result?.events).toEqual([])
    const fields = { title: ' 信使抵达 ', storyTime: '冬雪未消时', description: '  岸台亮灯后，信使抵达。\n\n仍无人接信。  ', chapterId: fixture.current.chapterId }
    const foreign = await write(initial.result?.expectedRevision, { action: 'create', fields: { ...fields, chapterId: fixture.other.chapterId } },
      'reject-foreign-story-timeline-source')
    expect(foreign.state).toBe('not_available')
    const stale = await write(initial.result?.expectedRevision, { action: 'create', fields }, 'review-before-native-source-rename')
    expect(stale.state, JSON.stringify(stale)).toBe('awaiting_author')
    await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.chapters.update(id, { title: '岸台重命名', updatedAt: Date.now() })
    }, fixture.current.chapterId)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const create = await write(initial.result?.expectedRevision, { action: 'create', fields }, 'create-native-timeline-event')
    expect(create.state, JSON.stringify(create)).toBe('awaiting_author')
    await expect(dialog).toContainText('岸台重命名')
    await approve()
    const created = await waitForOperation(client, create.operationId!, 'committed')
    const eventId = Number(created.result?.eventId)
    await simulateMcpReplyLoss(page, create.operationId!)
    expect((await waitForOperation(client, create.operationId!, 'committed')).result).toEqual(created.result)
    const disclosure = await invoke(client, 'work_story_timeline_read', { eventId, expectedRevision: created.result?.expectedRevision,
      requestKey: 'authorize-story-timeline-original' })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const original = await waitForOperation(client, disclosure.operationId!, 'completed')
    const file = original.result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, file)).toString('utf8'))).toMatchObject({ ...fields,
      workId: fixture.current.scope.workId, chapterTitle: '岸台重命名', importance: 2, order: 0 })
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    const edit = await write(created.result?.expectedRevision, { action: 'edit', eventId, fields: { importance: 3 } }, 'edit-native-timeline-importance')
    expect(edit.state).toBe('awaiting_author')
    await approve()
    const edited = await waitForOperation(client, edit.operationId!, 'committed')
    const next = await write((await list()).result?.expectedRevision, { action: 'create', fields: { title: '邻近事件' } }, 'create-neighboring-story-timeline-event')
    expect(next.state).toBe('awaiting_author')
    await approve()
    const neighbor = await waitForOperation(client, next.operationId!, 'committed')
    expect((await invoke(client, 'work_story_timeline_list', { afterEventId: eventId })).result?.events).toMatchObject([
      { eventId: neighbor.result?.eventId, title: '邻近事件', order: 1 },
    ])
    const removal = await write(edited.result?.expectedRevision, { action: 'remove', eventId }, 'remove-original-native-timeline-event')
    expect(removal.state).toBe('awaiting_author')
    await approve()
    const removed = await waitForOperation(client, removal.operationId!, 'committed')
    expect(removed.result).toMatchObject({ eventId, action: 'remove' })
    expect((await list()).result?.events).toMatchObject([{ eventId: neighbor.result?.eventId, title: '邻近事件' }])
    expect(await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.chapters.get(id))?.content
    }, fixture.current.chapterId)).toBe(fixture.current.originalText)
  } finally { await client.close() }
})

test('MCP resumes a native story timeline checkpoint, discloses each model answer and confirms chapter replacement', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'https://story-timeline-mcp.invalid/v1', model = 'story-timeline-original-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'story-timeline-test-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const candidates = [
    { title: '河灯离岸', storyTime: '雨夜', importance: 2, description: '河灯顺着旧航路漂离北岸。' },
    { title: '白塔得到回信', storyTime: '次日', importance: 3, description: '塔上的守夜人读到了回信。' },
  ]
  const replies = candidates.map(candidate => JSON.stringify([candidate], null, 2))
  const calls: number[] = []
  let failCall = false
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    const index = JSON.stringify(request.messages).includes('破浪信号') ? 0 : 1
    calls.push(index)
    if (failCall) return route.abort('failed')
    return route.fulfill({ json: { choices: [{ message: { content: replies[index] }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 50, completion_tokens: 50, total_tokens: 100 } } })
  })
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const timelinePath = '/storyforge/src/stores/story-timeline.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const { useStoryTimelineStore } = await import(timelinePath) as typeof import('../../src/stores/story-timeline')
    const { scope } = await createWorkspace({ name: '白塔年表', description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: `第一章 河灯\n${'破浪信号从北岸传来，年轻信使解开缆绳。'.repeat(5)}\n\n第二章 白塔\n${'塔上的守夜人在石窗旁读回信，清晨的鸟掠过城墙。'.repeat(5)}` })
    const chapters = await db.chapters.where('projectId').equals(scope.projectId).filter(row => row.workId === scope.workId).sortBy('order')
    const store = useStoryTimelineStore.getState()
    for (const [index, chapter] of chapters.entries()) {
      await store.addEvent({ projectId: scope.projectId, title: `原有第${index + 1}章事件`, storyTime: '', description: '',
        importance: 2, chapterId: chapter.id!, chapterTitle: chapter.title, order: index }, scope)
    }
    await store.addEvent({ projectId: scope.projectId, title: '独立手记', storyTime: '', description: '', importance: 1,
      chapterId: null, chapterTitle: '', order: 2 }, scope)
    return { scope, chapters: chapters.map(chapter => ({ id: chapter.id, title: chapter.title })) }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const list = () => invoke(client, 'work_story_timeline_list')
  const source = () => invoke(client, 'work_story_timeline_source')
  const getRun = (runId: unknown) => invoke(client, 'work_story_timeline_run_get', { runId })
  try {
    const initial = await source()
    expect(initial.result, JSON.stringify(initial)).toMatchObject({ callCount: 2, chapters: fixture.chapters, unfinishedRunIds: [] })
    const interrupted = await page.evaluate(async scope => {
      const runPath = '/storyforge/src/lib/agent/run/story-timeline-extraction-durable.ts'
      const configPath = '/storyforge/src/stores/ai-config.ts'
      const { generateStoryTimelineExtractionCandidateV1 } = await import(runPath) as typeof import('../../src/lib/agent/run/story-timeline-extraction-durable')
      const { useAIConfigStore } = await import(configPath) as typeof import('../../src/stores/ai-config')
      let savedRun = 0
      await generateStoryTimelineExtractionCandidateV1({ scope, aiConfig: useAIConfigStore.getState().config,
        onDurableBoundary: (boundary, snapshot, index) => {
          if (boundary === 'chunk.checkpoint' && index === 0) {
            savedRun = snapshot.run.id
            throw new Error('test-interrupt-after-native-story-timeline-checkpoint')
          }
        } }).catch(error => {
        if (error.message !== 'test-interrupt-after-native-story-timeline-checkpoint') throw error
      })
      return savedRun
    }, fixture.scope)
    expect(calls).toEqual([0])
    const saved = await getRun(interrupted)
    expect(saved.result, JSON.stringify(saved)).toMatchObject({ nextCallIndex: 1, totalCalls: 2, canResume: true })
    const resume = await invoke(client, 'work_story_timeline_resume', { runId: interrupted, expectedLastSequence: saved.result?.lastSequence,
      sourceHash: initial.result?.sourceHash, requestKey: 'resume-original-story-timeline-checkpoint' })
    expect(resume.state, JSON.stringify(resume)).toBe('awaiting_author')
    await expect(dialog).toContainText('本次模型调用数 · 1')
    await expect(dialog).toContainText(model)
    expect(calls).toEqual([0])
    await approve()
    const candidate = await waitForOperation(client, resume.operationId!, 'candidate_ready')
    expect(candidate.result).toMatchObject({ runId: interrupted, count: 2, candidateReady: true })
    expect(calls).toEqual([0, 1])
    expect((await list()).result?.events).toHaveLength(3)
    const base = { runId: interrupted, expectedLastSequence: candidate.result?.lastSequence }
    const target = { ...base, candidateHash: candidate.result?.candidateHash }
    const disclosed = await invoke(client, 'work_story_timeline_candidate_read', { ...target, requestKey: 'read-native-story-timeline-candidate' })
    expect(disclosed.state).toBe('awaiting_author')
    await approve()
    const candidateFile = (await waitForOperation(client, disclosed.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, candidateFile)).toString('utf8')).events).toEqual(candidates.map((row, index) => ({
      ...row, chapterId: fixture.chapters[index].id, chapterTitle: fixture.chapters[index].title,
    })))
    await invoke(client, 'attachment_release', { attachmentId: candidateFile.id })
    const responses = candidate.result?.responses as string[]
    expect(responses).toHaveLength(2)
    for (const [index, responseHash] of responses.entries()) {
      const disclose = await invoke(client, 'work_story_timeline_response_read', { ...base, responseHash, requestKey: 'read-native-story-timeline-response-' + index })
      expect(disclose.state).toBe('awaiting_author')
      await approve()
      const file = (await waitForOperation(client, disclose.operationId!, 'completed')).result?.attachment as McpTestAttachment
      expect((await readMcpAttachment(client, file)).toString('utf8')).toBe(replies[index])
      await invoke(client, 'attachment_release', { attachmentId: file.id })
    }
    const adoption = await invoke(client, 'work_story_timeline_adopt', { ...target, selectedIndexes: [1], requestKey: 'apply-reviewed-story-timeline-chapters' })
    expect(adoption.state).toBe('awaiting_author')
    for (let index = 1; index <= 2; index++) await expect(dialog).toContainText(`原有第${index}章事件`)
    await expect(dialog).toContainText('会清除该章原有事件')
    await expect(dialog).toContainText(candidates[1].title)
    await approve()
    const applied = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(applied.result).toMatchObject({ written: 1, selectedIndexes: [1], receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, adoption.operationId!)
    expect((await waitForOperation(client, adoption.operationId!, 'committed')).result).toEqual(applied.result)
    expect((await list()).result?.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ title: '独立手记', chapterId: null }), expect.objectContaining({ title: candidates[1].title, chapterId: fixture.chapters[1].id }),
    ]))
    expect((await list()).result?.events).toHaveLength(2)
    failCall = true
    const nextSource = (await source()).result?.sourceHash
    const next = await invoke(client, 'work_story_timeline_generate', { sourceHash: nextSource, requestKey: 'start-native-story-timeline-unclear-outcome' })
    expect(next.state).toBe('awaiting_author')
    await approve()
    let paused: Record<string, unknown> | undefined
    await expect.poll(async () => {
      const [runId] = (await source()).result?.unfinishedRunIds as number[]
      if (runId) paused = (await getRun(runId)).result
      return paused?.runState
    }, { timeout: 20_000 }).toBe('paused')
    expect(paused?.canResume).toBe(false)
    expect((await invoke(client, 'work_story_timeline_resume', { runId: paused?.runId, expectedLastSequence: paused?.lastSequence,
      sourceHash: nextSource, requestKey: 'deny-repeat-of-uncertain-timeline-call' })).state).toBe('conflict')
    const abandon = await invoke(client, 'work_story_timeline_abandon', { runId: paused?.runId, expectedLastSequence: paused?.lastSequence,
      requestKey: 'abandon-uncertain-timeline-call' })
    expect(abandon.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, abandon.operationId!, 'cancelled')
    expect(calls).toEqual([0, 1, 0])
    expect((await list()).result?.events).toHaveLength(2)
  } finally { await client.close() }
})

test('MCP confirms native character knowledge at its chapter boundary and discloses false beliefs without Canon truth', async ({ page }) => {
  test.setTimeout(130_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const characterPath = '/storyforge/src/stores/character.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const { addCharacter } = (await import(characterPath) as typeof import('../../src/stores/character')).useCharacterStore.getState()
    const add = (projectId: number, name: string) => addCharacter({ projectId, name, roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'neutral',
      homeWorldGroupId: null, isCrossWorld: false, shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '' })
    const make = async (name: string) => (await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 夜航\n塔外有人。\n\n第二章 潮下\n短笛传出消息。' })).scope
    const scope = await make('河上误会'), foreign = await make('异书')
    const chapters = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    const foreignChapter = await db.chapters.where('projectId').equals(foreign.projectId).first()
    return { scope, first: chapters[0].id!, second: chapters[1].id!, foreignChapter: foreignChapter!.id!,
      character: await add(scope.projectId, '岸灯人'), foreignCharacter: await add(foreign.projectId, '外地旅人') }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const source = (chapterId: number, characterId = fixture.character) => invoke(client, 'work_knowledge_projection_status', { chapterId, characterId })
  const list = () => invoke(client, 'work_knowledge_list')
  const input = { characterId: fixture.character, sourceChapterId: fixture.first, knowledgeKey: 'ferryman.identity',
    statement: '渡船人是城主', action: 'mislearn', belief: '渡船人是灯塔工人' }
  try {
    expect((await source(fixture.foreignChapter)).state).toBe('not_available')
    expect((await source(fixture.first, fixture.foreignCharacter)).state).toBe('not_available')
    expect((await invoke(client, 'work_knowledge_create', { ...input, sourceChapterId: fixture.foreignChapter,
      requestKey: 'reject-foreign-knowledge-source' })).state).toBe('not_available')
    expect((await invoke(client, 'work_knowledge_create', { ...input, belief: '', requestKey: 'reject-knowledge-missing-belief' })).state).toBe('invalid_input')
    const add = await invoke(client, 'work_knowledge_create', { ...input, requestKey: 'create-native-knowledge-candidate' })
    expect(add.state, JSON.stringify(add)).toBe('awaiting_author')
    await expect(dialog).toContainText('岸灯人')
    await expect(dialog).toContainText(input.belief)
    await expect(dialog).toContainText('待确认候选')
    expect((await list()).result?.events).toEqual([])
    await approve()
    const created = await waitForOperation(client, add.operationId!, 'committed')
    expect(created.result).toMatchObject({ status: 'candidate', eventId: expect.any(Number), expectedRevision: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, add.operationId!)
    expect((await waitForOperation(client, add.operationId!, 'committed')).result).toEqual(created.result)
    expect((await source(fixture.second)).result?.count).toBe(0)
    const target = { eventId: created.result?.eventId, expectedRevision: created.result?.expectedRevision }
    const disclosure = await invoke(client, 'work_knowledge_read', { ...target, requestKey: 'read-original-native-knowledge-event' })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const original = (await waitForOperation(client, disclosure.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, original)).toString('utf8'))).toMatchObject({ ...input, workId: fixture.scope.workId, sourceType: 'chapter' })
    await invoke(client, 'attachment_release', { attachmentId: original.id })
    const outdated = await invoke(client, 'work_knowledge_decide', { ...target, decision: 'confirm', requestKey: 'confirm-knowledge-before-chapter-changes' })
    expect(outdated.state).toBe('awaiting_author')
    await page.evaluate(async chapterId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.chapters.update(chapterId, { title: '夜航修订章', updatedAt: Date.now() })
    }, fixture.first)
    await approve()
    await waitForOperation(client, outdated.operationId!, 'conflict')
    const confirm = await invoke(client, 'work_knowledge_decide', { ...target, decision: 'confirm', requestKey: 'confirm-saved-knowledge-revision' })
    expect(confirm.state).toBe('awaiting_author')
    await expect(dialog).toContainText('夜航修订章')
    await approve()
    const confirmed = await waitForOperation(client, confirm.operationId!, 'committed')
    expect(confirmed.result).toMatchObject({ eventId: target.eventId, status: 'confirmed' })
    expect((await source(fixture.first)).result?.count).toBe(0)
    const projected = await source(fixture.second)
    expect(projected.result).toMatchObject({ count: 1, chapterId: fixture.second, characterId: fixture.character })
    const projection = await invoke(client, 'work_knowledge_projection_read', { chapterId: fixture.second, characterId: fixture.character,
      expectedRevision: projected.result?.expectedRevision, requestKey: 'disclose-native-chapter-start-belief' })
    expect(projection.state).toBe('awaiting_author')
    await approve()
    const projectedFile = (await waitForOperation(client, projection.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const decoded = (await readMcpAttachment(client, projectedFile)).toString('utf8')
    expect(decoded).not.toContain(input.statement)
    expect(JSON.parse(decoded).items).toEqual([{ knowledgeKey: input.knowledgeKey, state: 'mistaken', value: input.belief, evidenceEventIds: [target.eventId] }])
    await invoke(client, 'attachment_release', { attachmentId: projectedFile.id })
    expect((await invoke(client, 'work_knowledge_decide', { eventId: target.eventId, expectedRevision: confirmed.result?.expectedRevision,
      decision: 'reject', requestKey: 'deny-rejecting-confirmed-knowledge' })).state).toBe('conflict')
    const another = await invoke(client, 'work_knowledge_create', { ...input, knowledgeKey: 'unused.herring', action: 'learn',
      requestKey: 'create-knowledge-candidate-that-will-be-rejected' })
    expect(another.state).toBe('awaiting_author')
    await approve()
    const other = await waitForOperation(client, another.operationId!, 'committed')
    const reject = await invoke(client, 'work_knowledge_decide', { eventId: other.result?.eventId, expectedRevision: other.result?.expectedRevision,
      decision: 'reject', requestKey: 'reject-native-knowledge-event' })
    expect(reject.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, reject.operationId!, 'committed')).result?.status).toBe('rejected')
    expect((await source(fixture.second)).result?.expectedRevision).toBe(projected.result?.expectedRevision)
  } finally { await client.close() }
})

test('MCP preserves native item movement sources and verifies the approved total for each holder', async ({ page }) => {
  test.setTimeout(130_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const characterPath = '/storyforge/src/stores/character.ts'
    const itemPath = '/storyforge/src/stores/item-ledger.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const { addCharacter } = (await import(characterPath) as typeof import('../../src/stores/character')).useCharacterStore.getState()
    const { addEntry } = (await import(itemPath) as typeof import('../../src/stores/item-ledger')).useItemLedgerStore.getState()
    const add = (projectId: number, name: string) => addCharacter({ projectId, name, roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'neutral',
      homeWorldGroupId: null, isCrossWorld: false, shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '' })
    const make = async (name: string) => (await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 栈桥\n秋潮带来一个新的信物。' })).scope
    const scope = await make('秋潮信物'), foreign = await make('外地信物')
    const chapter = (await db.chapters.where('projectId').equals(scope.projectId).first())!
    const left = await add(scope.projectId, '北岸人'), right = await add(scope.projectId, '南岸人'), other = await add(foreign.projectId, '异地人')
    const original = await addEntry({ projectId: scope.projectId, itemName: '信物', action: 'gain', quantity: 5,
      heldByName: '北岸人', characterId: left, chapterId: chapter.id, chapterTitle: chapter.title, note: ' 原始手记\n保留最后一个空格。 ' })
    await addEntry({ projectId: scope.projectId, itemName: '信物', action: 'gain', quantity: 7, heldByName: '南岸人', characterId: right })
    return { scope, chapter: { id: chapter.id, title: chapter.title }, original, left, right, other }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const totals = () => invoke(client, 'work_inventory_totals')
  const write = (change: object, requestKey: string) => invoke(client, 'work_inventory_write', { change, requestKey })
  try {
    expect((await invoke(client, 'work_inventory_list', { characterId: fixture.other })).state).toBe('not_available')
    expect((await write({ action: 'create', characterId: fixture.other, itemName: '信物' }, 'reject-inventory-foreign-holder')).state).toBe('not_available')
    expect((await totals()).result?.inventory).toMatchObject([
      { characterId: fixture.left, itemName: '信物', quantity: 5 }, { characterId: fixture.right, itemName: '信物', quantity: 7 },
    ])
    const initial = (await invoke(client, 'work_inventory_list', { characterId: fixture.left })).result?.entries as Record<string, unknown>[]
    expect(initial).toHaveLength(1)
    const target = { entryId: fixture.original, expectedRevision: initial[0].expectedRevision }
    const disclosure = await invoke(client, 'work_inventory_read', { ...target, requestKey: 'disclose-native-item-movement-source' })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const attachment = (await waitForOperation(client, disclosure.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, attachment)).toString('utf8'))).toMatchObject({
      workId: fixture.scope.workId, chapterId: fixture.chapter.id, chapterTitle: fixture.chapter.title, note: ' 原始手记\n保留最后一个空格。 ',
    })
    await invoke(client, 'attachment_release', { attachmentId: attachment.id })
    const change = { action: 'edit', ...target, fields: { holder: { characterId: fixture.right }, action: 'consume', quantity: 2 } }
    const stale = await write(change, 'stale-after-related-inventory-movement')
    expect(stale.state).toBe('awaiting_author')
    await expect(dialog).toContainText('变更后持有量')
    await page.evaluate(async ({ scope, left }) => {
      const path = '/storyforge/src/stores/item-ledger.ts'
      const { useItemLedgerStore } = await import(path) as typeof import('../../src/stores/item-ledger')
      await useItemLedgerStore.getState().addEntry({ projectId: scope.projectId, itemName: '信物', action: 'gain', quantity: 1,
        heldByName: '北岸人', characterId: left })
    }, fixture)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const edit = await write(change, 'apply-exact-native-item-movement')
    expect(edit.state).toBe('awaiting_author')
    await expect(dialog).toContainText('北岸人 · 信物 · 1')
    await expect(dialog).toContainText('南岸人 · 信物 · 5')
    await approve()
    const updated = await waitForOperation(client, edit.operationId!, 'committed')
    expect(updated.result).toMatchObject({ entryId: fixture.original, totals: [
      { characterId: fixture.left, quantity: 1 }, { characterId: fixture.right, quantity: 5 },
    ] })
    await simulateMcpReplyLoss(page, edit.operationId!)
    expect((await waitForOperation(client, edit.operationId!, 'committed')).result).toEqual(updated.result)
    expect((await invoke(client, 'work_inventory_list', { characterId: fixture.right })).result?.entries).toEqual(expect.arrayContaining([
      expect.objectContaining({ entryId: fixture.original, chapterId: fixture.chapter.id, chapterTitle: fixture.chapter.title,
        characterId: fixture.right, action: 'consume', quantity: 2 }),
    ]))
    const add = await write({ action: 'create', characterId: fixture.right, itemName: '信物' }, 'create-native-manual-item-movement')
    expect(add.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, add.operationId!, 'committed')).result?.totals).toMatchObject([{ characterId: fixture.right, quantity: 6 }])
    const remove = await write({ action: 'remove', entryId: fixture.original, expectedRevision: updated.result?.expectedRevision }, 'delete-native-item-movement')
    expect(remove.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, remove.operationId!, 'committed')).result?.totals).toMatchObject([{ characterId: fixture.right, quantity: 8 }])
    expect((await totals()).result?.inventory).toEqual(expect.arrayContaining([
      expect.objectContaining({ characterId: fixture.left, quantity: 1 }), expect.objectContaining({ characterId: fixture.right, quantity: 8 }),
    ]))
  } finally { await client.close() }
})

test('MCP extracts inventory from an exact native chapter range and applies only approved movements', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'https://inventory-mcp.invalid/v1', model = 'native-inventory-extract-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'inventory-test-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const candidateRows = [{ itemName: '管风盒', heldByName: '船守', action: 'gain', quantity: 3, note: '从第二章石龛发现' },
    { itemName: '备用纸', heldByName: '船守', action: 'consume', quantity: 1, note: '弃在路边' }]
  const raw = JSON.stringify(candidateRows, null, 2)
  let calls = 0
  const chapterCalls: number[] = []
  let allowFirstChapter = false
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    const messages = JSON.stringify(request.messages)
    if (messages.includes('红围巾在帆上摇摆')) {
      expect(allowFirstChapter).toBe(true)
      expect(messages).not.toContain('石龛只有蓝色倒影')
      chapterCalls.push(1)
    } else {
      expect(messages).toContain('石龛只有蓝色倒影')
      chapterCalls.push(2)
    }
    calls++
    return route.fulfill({ json: { choices: [{ message: { content: raw }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 65, completion_tokens: 55, total_tokens: 120 } } })
  })
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const characterPath = '/storyforge/src/stores/character.ts'
    const itemPath = '/storyforge/src/stores/item-ledger.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const { addCharacter } = (await import(characterPath) as typeof import('../../src/stores/character')).useCharacterStore.getState()
    const { addEntry } = (await import(itemPath) as typeof import('../../src/stores/item-ledger')).useItemLedgerStore.getState()
    const { scope } = await createWorkspace({ name: '风港物品', description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: `第一章 远帆\n${'红围巾在帆上摇摆，守夜人看见有新的船驶近北港。'.repeat(5)}\n\n第二章 蓝龛\n${'石龛只有蓝色倒影，船守终于拿到等待多时的管风盒。'.repeat(5)}` })
    const chapters = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    const character = await addCharacter({ projectId: scope.projectId, name: '船守', roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'neutral',
      homeWorldGroupId: null, isCrossWorld: false, shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '' })
    for (const [index, chapter] of chapters.entries()) await addEntry({ projectId: scope.projectId, characterId: character, heldByName: '船守',
      chapterId: chapter.id, chapterTitle: chapter.title, itemName: index === 0 ? '范围外的信物' : '被替换的旧盒', action: 'gain', quantity: 1 })
    await addEntry({ projectId: scope.projectId, characterId: character, heldByName: '船守', itemName: '无章节手工存货', action: 'gain', quantity: 4 })
    return { scope, character, chapter: { id: chapters[1].id, title: chapters[1].title } }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const range = { mode: 'range', startOrdinal: 2, endOrdinal: 2 }
  const source = () => invoke(client, 'work_inventory_source', { range })
  const list = () => invoke(client, 'work_inventory_list')
  try {
    const preview = await source()
    expect(preview.result, JSON.stringify(preview)).toMatchObject({ request: range, chapters: [fixture.chapter], callCount: 1, unfinishedRunIds: [] })
    const different = await invoke(client, 'work_inventory_generate', { range: { mode: 'all' }, sourceHash: preview.result?.sourceHash,
      requestKey: 'different-native-inventory-extraction-range' })
    expect(different.state).toBe('conflict')
    const generate = await invoke(client, 'work_inventory_generate', { range, sourceHash: preview.result?.sourceHash,
      requestKey: 'native-extract-inventory-from-author-range' })
    expect(generate.state, JSON.stringify(generate)).toBe('awaiting_author')
    await expect(dialog).toContainText(fixture.chapter.title)
    await expect(dialog).toContainText(model)
    expect(calls).toBe(0)
    await approve()
    const candidate = await waitForOperation(client, generate.operationId!, 'candidate_ready')
    expect(candidate.result).toMatchObject({ count: 2, candidateReady: true, range })
    expect(calls).toBe(1)
    expect((await list()).result?.entries).toHaveLength(3)
    const run = { runId: candidate.result?.runId, expectedLastSequence: candidate.result?.lastSequence }
    const target = { ...run, candidateHash: candidate.result?.candidateHash }
    expect((await invoke(client, 'work_inventory_run_get', { runId: run.runId })).result).toEqual(candidate.result)
    const responseHash = (candidate.result?.responses as string[])[0]
    const response = await invoke(client, 'work_inventory_response_read', { ...run, responseHash, requestKey: 'disclose-native-raw-inventory-answer' })
    expect(response.state).toBe('awaiting_author')
    await approve()
    const rawFile = (await waitForOperation(client, response.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, rawFile)).toString('utf8')).toBe(raw)
    await invoke(client, 'attachment_release', { attachmentId: rawFile.id })
    const disclosure = await invoke(client, 'work_inventory_candidate_read', { ...target, requestKey: 'disclose-native-inventory-extraction-candidate' })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const candidateFile = (await waitForOperation(client, disclosure.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const retrieved = JSON.parse((await readMcpAttachment(client, candidateFile)).toString('utf8'))
    expect(retrieved.plan.targetChapterIds).toEqual([fixture.chapter.id])
    expect(retrieved.events).toEqual(candidateRows.map(row => ({ ...row, chapterId: fixture.chapter.id, chapterTitle: fixture.chapter.title })))
    await invoke(client, 'attachment_release', { attachmentId: candidateFile.id })
    const edit = await invoke(client, 'work_inventory_adopt', { ...target, selectedIndexes: [0], requestKey: 'adopt-one-native-inventory-movement' })
    expect(edit.state, JSON.stringify(edit)).toBe('awaiting_author')
    await expect(dialog).toContainText('被替换的旧盒')
    await expect(dialog).toContainText('某章没有所选候选时，会清除该章原有流水')
    await expect(dialog).not.toContainText('范围外的信物')
    await approve()
    const adopted = await waitForOperation(client, edit.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ written: 1, selectedIndexes: [0], receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, edit.operationId!)
    expect((await waitForOperation(client, edit.operationId!, 'committed')).result).toEqual(adopted.result)
    expect((await list()).result?.entries).toEqual(expect.arrayContaining([
      expect.objectContaining({ itemName: '范围外的信物' }), expect.objectContaining({ itemName: '无章节手工存货', chapterId: null }),
      expect.objectContaining({ itemName: '管风盒', chapterId: fixture.chapter.id, characterId: fixture.character, quantity: 3 }),
    ]))
    expect((await list()).result?.entries).toHaveLength(3)
    const nextSource = (await source()).result?.sourceHash
    const second = await invoke(client, 'work_inventory_generate', { range, sourceHash: nextSource, requestKey: 'generate-inventory-for-author-abandonment' })
    expect(second.state).toBe('awaiting_author')
    await approve()
    const ready = await waitForOperation(client, second.operationId!, 'candidate_ready')
    const abandon = await invoke(client, 'work_inventory_abandon', { runId: ready.result?.runId,
      expectedLastSequence: ready.result?.lastSequence, requestKey: 'reject-second-inventory-candidate' })
    expect(abandon.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, abandon.operationId!, 'cancelled')).result?.confirmation).toBe('reject')
    expect((await list()).result?.entries).toHaveLength(3)
    expect(calls).toBe(2)
    const full = await invoke(client, 'work_inventory_source', { range: { mode: 'all' } })
    expect(full.result?.callCount).toBe(2)
    allowFirstChapter = true
    const originalRun = await page.evaluate(async scope => {
      const runPath = '/storyforge/src/lib/agent/run/inventory-extraction-durable.ts'
      const configPath = '/storyforge/src/stores/ai-config.ts'
      const { generateInventoryExtractionCandidateV1 } = await import(runPath) as typeof import('../../src/lib/agent/run/inventory-extraction-durable')
      const { useAIConfigStore } = await import(configPath) as typeof import('../../src/stores/ai-config')
      let savedRunId = 0
      await generateInventoryExtractionCandidateV1({ scope, request: { mode: 'all' }, aiConfig: useAIConfigStore.getState().config,
        onDurableBoundary: (boundary, snapshot, index) => {
          if (boundary === 'chunk.checkpoint' && index === 0) {
            savedRunId = snapshot.run.id
            throw new Error('test-inventory-interrupt-after-first-checkpoint')
          }
        },
      }).catch(error => { if (error.message !== 'test-inventory-interrupt-after-first-checkpoint') throw error })
      return savedRunId
    }, fixture.scope)
    expect(chapterCalls).toEqual([2, 2, 1])
    allowFirstChapter = false
    const checkpoint = await invoke(client, 'work_inventory_run_get', { runId: originalRun })
    expect(checkpoint.result).toMatchObject({ canResume: true, range: { mode: 'all' }, nextCallIndex: 1, totalCalls: 2 })
    const resume = await invoke(client, 'work_inventory_resume', { runId: originalRun, expectedLastSequence: checkpoint.result?.lastSequence,
      sourceHash: full.result?.sourceHash, requestKey: 'resume-original-native-inventory-run' })
    expect(resume.state, JSON.stringify(resume)).toBe('awaiting_author')
    await expect(dialog).toContainText('本次模型调用数 · 1')
    await approve()
    const recovered = await waitForOperation(client, resume.operationId!, 'candidate_ready')
    expect(recovered.result).toMatchObject({ runId: originalRun, count: 4, candidateReady: true })
    expect(chapterCalls).toEqual([2, 2, 1, 2])
    expect((await list()).result?.entries).toHaveLength(3)
  } finally { await client.close() }
})

test('MCP repairs the exact native state card fields and returns the same export as the StoryForge panel', async ({ page }) => {
  test.setTimeout(135_000)
  await openHome(page)
  const damaged = '[ { "key" : "体力", "value" : "走了一天" }, null ]'
  const repaired = '[\n  { "key": "体力", "value": "仍可继续    " }\n]'
  const fixture = await page.evaluate(async damagedFields => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const scopePath = '/storyforge/src/lib/workspace/scope.ts'
    const characterPath = '/storyforge/src/stores/character.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const { stampNewRecord } = await import(scopePath) as typeof import('../../src/lib/workspace/scope')
    const { addCharacter } = (await import(characterPath) as typeof import('../../src/stores/character')).useCharacterStore.getState()
    const add = (projectId: number, name: string) => addCharacter({ projectId, name, roleWeight: 'main', moralAxis: 'neutral', orderAxis: 'neutral',
      homeWorldGroupId: null, isCrossWorld: false, shortDescription: '', appearance: '', personality: '', background: '', motivation: '', abilities: '', relationships: '', arc: '' })
    const make = async (name: string) => (await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 山路\n石阶保存着路上的记忆。' })).scope
    const scope = await make('山路传灯'), other = await make('别的作品')
    await add(scope.projectId, '问路人')
    const newCharacterId = await add(scope.projectId, '信使')
    const foreignCharacterId = await add(other.projectId, '外来人')
    const chapter = (await db.chapters.where('projectId').equals(scope.projectId).first())!
    const row = stampNewRecord(scope, 'stateCards', { projectId: scope.projectId, entityName: '问路人', category: 'character',
      fields: damagedFields, lastChapterId: chapter.id, createdAt: 10, updatedAt: 10 }, { owner: 'work' }) as import('../../src/lib/types').StateCard
    const cardId = await db.stateCards.add(row)
    return { scope, cardId, newCharacterId, foreignCharacterId, chapterId: chapter.id, originalContent: chapter.content,
      originalUid: Reflect.get(row, 'ragDocumentId') }
  }, damaged)
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const readiness = () => invoke(client, 'work_state_export_status')
  const write = (change: object, requestKey: string) => invoke(client, 'work_state_write', { change, requestKey })
  try {
    const initial = await invoke(client, 'work_state_list')
    const cards = initial.result?.cards as Record<string, unknown>[]
    expect(cards).toMatchObject([{ cardId: fixture.cardId, entityName: '问路人', fieldsValid: false, lastChapterId: fixture.chapterId }])
    const blocked = await readiness()
    expect(blocked.result).toMatchObject({ count: 1, ready: false, damagedCardIds: [fixture.cardId] })
    expect((await invoke(client, 'work_state_export', { expectedRevision: blocked.result?.expectedRevision,
      requestKey: 'deny-export-of-damaged-state-cards' })).state).toBe('conflict')
    const target = { cardId: fixture.cardId, expectedRevision: cards[0].expectedRevision }
    const disclose = await invoke(client, 'work_state_read', { ...target, view: 'fields-original', requestKey: 'read-exact-damaged-field-file' })
    expect(disclose.state).toBe('awaiting_author')
    await approve()
    const attachment = (await waitForOperation(client, disclose.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, attachment)).toString('utf8')).toBe(damaged)
    await invoke(client, 'attachment_release', { attachmentId: attachment.id })
    expect((await write({ action: 'edit', ...target, fields: [{ key: '体力', value: '良好' }] }, 'deny-silent-replacement-of-damaged-state')).state).toBe('conflict')
    expect((await write({ action: 'repair', ...target, fieldsJson: '[null]' }, 'reject-invalid-state-repair')).state).toBe('invalid_input')
    const repair = await write({ action: 'repair', ...target, fieldsJson: repaired }, 'approve-exact-native-state-repair')
    expect(repair.state, JSON.stringify(repair)).toBe('awaiting_author')
    await expect(dialog).toContainText('以核对后的原文修复这张状态卡')
    await approve()
    const fixed = await waitForOperation(client, repair.operationId!, 'committed')
    expect(fixed.result).toMatchObject({ cardId: fixture.cardId, action: 'repair' })
    await simulateMcpReplyLoss(page, repair.operationId!)
    expect((await waitForOperation(client, repair.operationId!, 'committed')).result).toEqual(fixed.result)
    expect(await page.evaluate(async ({ cardId, chapterId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const card = await db.stateCards.get(cardId)
      const chapter = await db.chapters.get(chapterId!)
      return { fields: card?.fields, lastChapterId: card?.lastChapterId, uid: card && Reflect.get(card, 'ragDocumentId'), chapter: chapter?.content }
    }, fixture)).toEqual({ fields: repaired, lastChapterId: fixture.chapterId, uid: fixture.originalUid, chapter: fixture.originalContent })
    expect((await write({ action: 'create', characterId: fixture.foreignCharacterId, fields: [] }, 'reject-foreign-state-card-character')).state).toBe('not_available')
    const create = await write({ action: 'create', characterId: fixture.newCharacterId,
      fields: [{ key: '位置', value: ' 石桥 ' }, { key: ' ', value: ' ' }] }, 'create-original-character-state-card')
    expect(create.state).toBe('awaiting_author')
    await approve()
    const created = await waitForOperation(client, create.operationId!, 'committed')
    expect(created.result).toMatchObject({ action: 'create' })
    const staleExport = await invoke(client, 'work_state_export', { expectedRevision: (await readiness()).result?.expectedRevision,
      requestKey: 'state-export-before-another-save' })
    expect(staleExport.state).toBe('awaiting_author')
    await page.evaluate(async ({ scope, cardId }) => {
      const path = '/storyforge/src/stores/state-card.ts'
      const { useStateCardStore } = await import(path) as typeof import('../../src/stores/state-card')
      await useStateCardStore.getState().updateCard(cardId, { fields: '[{"key":"体力","value":"恢复"}]' }, { scope })
    }, fixture)
    await approve()
    await waitForOperation(client, staleExport.operationId!, 'conflict')
    const fresh = await readiness()
    expect(fresh.result).toMatchObject({ count: 2, ready: true, damagedCardIds: [] })
    const outgoing = await invoke(client, 'work_state_export', { expectedRevision: fresh.result?.expectedRevision,
      requestKey: 'disclose-original-native-state-text' })
    expect(outgoing.state).toBe('awaiting_author')
    await approve()
    const result = await waitForOperation(client, outgoing.operationId!, 'completed')
    const stateFile = result.result?.attachment as McpTestAttachment
    const exported = await readMcpAttachment(client, stateFile)
    await invoke(client, 'attachment_release', { attachmentId: stateFile.id })
    const nativePath = String(result.result?.path)
    await page.goto('.' + nativePath)
    const [download] = await Promise.all([
      page.waitForEvent('download'), page.getByRole('button', { name: '导出', exact: true }).click(),
    ])
    const reader = await download.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of reader) chunks.push(Buffer.from(chunk))
    expect(Buffer.concat(chunks)).toEqual(exported)
    expect(download.suggestedFilename()).toBe('山路传灯_角色状态卡.txt')
  } finally { await client.close() }
})

test('MCP saves and removes exact native emotion beats for the authorized chapter', async ({ page }) => {
  test.setTimeout(110_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const emotionPath = '/storyforge/src/stores/emotion-beat.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const { useEmotionBeatStore } = await import(emotionPath) as typeof import('../../src/stores/emotion-beat')
    const make = async (name: string) => (await createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 雪地\n脚印通往北门。\n\n第二章 暖炕\n人回到孤灯旁。' })).scope
    const scope = await make('冬夜节拍'), other = await make('另一本书')
    const [first, second] = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    const foreign = (await db.chapters.where('projectId').equals(other.projectId).first())!
    const neighbor = await useEmotionBeatStore.getState().saveCard({ projectId: scope.projectId, chapterId: second.id!, chapterTitle: second.title,
      overallArc: '暖意回升', beats: [], source: 'manual' })
    return { scope, firstId: first.id, secondId: second.id, outlineId: first.outlineNodeId, otherId: foreign.id, neighbor }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const status = (chapterId = fixture.firstId) => invoke(client, 'work_emotion_status', { chapterId })
  const write = (expectedRevision: unknown, change: object, requestKey: string) => invoke(client, 'work_emotion_write', {
    chapterId: fixture.firstId, expectedRevision, change, requestKey,
  })
  const selected = { label: ' 零点前 ', sceneGoal: '北风迫近。\n\n  需要找门。 ', emotionTone: '迟疑', readerFeeling: '焦虑', characterGrowth: '听见旧事' }
  const empty = { label: ' ', sceneGoal: '原界面没有标记时不加入此节拍', emotionTone: '', readerFeeling: '', characterGrowth: '' }
  const fields = { action: 'save', overallArc: ' 正式情感弧线 ', beats: [selected, empty] }
  try {
    expect((await status(fixture.otherId)).state).toBe('not_available')
    const begin = await status()
    expect(begin.result).toMatchObject({ chapterId: fixture.firstId, cardId: null, origin: null })
    const stale = await write(begin.result?.expectedRevision, fields, 'stale-emotion-card-chapter')
    expect(stale.state).toBe('awaiting_author')
    await page.evaluate(async outlineNodeId => {
      const schemaPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
      await db.outlineNodes.update(outlineNodeId, { title: '北门雪地', updatedAt: Date.now() })
    }, fixture.outlineId)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const create = await write((await status()).result?.expectedRevision, fields, 'save-native-emotion-card')
    expect(create.state, JSON.stringify(create)).toBe('awaiting_author')
    await expect(dialog).toContainText('北门雪地')
    await expect(dialog).toContainText('零点前')
    await expect(dialog).not.toContainText(empty.sceneGoal)
    await approve()
    const created = await waitForOperation(client, create.operationId!, 'committed')
    expect(created.result).toMatchObject({ action: 'create', chapterId: fixture.firstId, cardId: expect.any(Number) })
    await simulateMcpReplyLoss(page, create.operationId!)
    expect((await waitForOperation(client, create.operationId!, 'committed')).result).toEqual(created.result)
    const read = await invoke(client, 'work_emotion_read', { chapterId: fixture.firstId, expectedRevision: created.result?.expectedRevision,
      requestKey: 'disclose-original-emotion-card' })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const viewed = await waitForOperation(client, read.operationId!, 'completed')
    const attachment = viewed.result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, attachment)).toString('utf8'))).toMatchObject({ source: 'manual', workId: fixture.scope.workId,
      chapterId: fixture.firstId, chapterTitle: '北门雪地', overallArc: fields.overallArc, beats: JSON.stringify([selected]) })
    await invoke(client, 'attachment_release', { attachmentId: attachment.id })
    const updated = await write(created.result?.expectedRevision, { ...fields, overallArc: '转为释怀' }, 'update-native-emotion-card')
    expect(updated.state).toBe('awaiting_author')
    await approve()
    const edited = await waitForOperation(client, updated.operationId!, 'committed')
    expect(edited.result).toMatchObject({ action: 'edit', cardId: created.result?.cardId })
    const removal = await write(edited.result?.expectedRevision, { action: 'remove' }, 'delete-selected-native-emotion-card')
    expect(removal.state).toBe('awaiting_author')
    await approve()
    const removed = await waitForOperation(client, removal.operationId!, 'committed')
    expect(removed.result).toMatchObject({ action: 'remove', cardId: created.result?.cardId })
    expect((await status()).result?.cardId).toBeNull()
    expect((await status(fixture.secondId)).result?.cardId).toBe(fixture.neighbor)
  } finally { await client.close() }
})

test('MCP uses the native emotion beat model, preserves its answer and waits for author adoption', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'https://emotion-beat-mcp.invalid/v1', model = 'native-emotion-beat-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'emotion-mcp-test-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const draft = { overallArc: '从疑惑到信任', beats: ['问路', '交换钥匙', '开启钟楼'].map((label, number) => ({
    label, sceneGoal: `当前目标 ${number + 1}`, emotionTone: ['冷静', '迟疑', '信任'][number],
    readerFeeling: `读者能看到第 ${number + 1} 步`, characterGrowth: `人物开始第 ${number + 1} 个选择`,
  })) }
  const raw = JSON.stringify(draft, null, 2)
  let calls = 0
  let fail = false
  await page.route(baseUrl + '/chat/completions', async route => {
    const body = route.request().postDataJSON()
    expect(body).toMatchObject({ model, stream: false })
    const messages = JSON.stringify(body.messages)
    expect(messages).toContain('目标章的铜钟')
    expect(messages).toContain('前一章交出的银钥匙')
    calls++
    if (fail) return route.abort('failed')
    return route.fulfill({ json: { choices: [{ message: { content: raw }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 75, completion_tokens: 92, total_tokens: 167 } } })
  })
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const schemaPath = '/storyforge/src/lib/db/schema.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(schemaPath) as typeof import('../../src/lib/db/schema')
    const { scope } = await createWorkspace({ name: '交钥匙的人', description: '', genres: [], status: 'drafting', targetWordCount: 30000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 港区\n前一章交出的银钥匙留在盐工手里。\n\n第二章 钟楼\n守门人摇响了铜钟。' })
    const chapters = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    await db.outlineNodes.update(chapters[1].outlineNodeId, { summary: '听见目标章的铜钟之后，两人去找原钥匙。' })
    return { scope, chapterId: chapters[1].id }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const source = () => invoke(client, 'work_emotion_source', { chapterId: fixture.chapterId })
  const state = () => invoke(client, 'work_emotion_status', { chapterId: fixture.chapterId })
  const generate = async (requestKey: string) => invoke(client, 'work_emotion_generate', {
    requestKey, chapterId: fixture.chapterId, sourceHash: (await source()).result?.sourceHash,
  })
  const setModel = (name: string) => page.evaluate(async model => {
    const configPath = '/storyforge/src/stores/ai-config.ts'
    const { useAIConfigStore } = await import(configPath) as typeof import('../../src/stores/ai-config')
    useAIConfigStore.getState().setConfig({ model })
  }, name)
  try {
    expect((await source()).result).toMatchObject({ contextSources: expect.arrayContaining(['chapterOutline', 'previousChapterEnding']), unfinishedRunIds: [] })
    const outdated = await generate('approve-emotion-before-route-change')
    expect(outdated.state, JSON.stringify(outdated)).toBe('awaiting_author')
    await expect(dialog).toContainText(model)
    await setModel('switched-model')
    await approve()
    await waitForOperation(client, outdated.operationId!, 'conflict')
    expect(calls).toBe(0)
    await setModel(model)
    const start = await generate('start-native-emotion-beat-skill')
    expect(start.state, JSON.stringify(start)).toBe('awaiting_author')
    await approve()
    const proposed = await waitForOperation(client, start.operationId!, 'candidate_ready')
    expect(proposed.result).toMatchObject({ chapterId: fixture.chapterId, candidateReady: true, cardId: null })
    expect(calls).toBe(1)
    expect((await state()).result?.cardId).toBeNull()
    const target = { runId: proposed.result?.runId, expectedLastSequence: proposed.result?.lastSequence }
    const candidate = { ...target, candidateHash: proposed.result?.candidateHash }
    const original = await invoke(client, 'work_emotion_response_read', { ...target, responseHash: (proposed.result?.responses as string[])[0],
      requestKey: 'disclose-exact-native-emotion-beat-answer' })
    expect(original.state).toBe('awaiting_author')
    await approve()
    const originalFile = (await waitForOperation(client, original.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, originalFile)).toString('utf8')).toBe(raw)
    await invoke(client, 'attachment_release', { attachmentId: originalFile.id })
    const show = await invoke(client, 'work_emotion_candidate_read', { ...candidate, requestKey: 'disclose-native-emotion-candidate' })
    expect(show.state).toBe('awaiting_author')
    await approve()
    const file = (await waitForOperation(client, show.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, file)).toString('utf8'))).toMatchObject(draft)
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    const accept = await invoke(client, 'work_emotion_decide', { ...candidate, decision: 'adopt', requestKey: 'author-adopts-native-emotion-beats' })
    expect(accept.state, JSON.stringify(accept)).toBe('awaiting_author')
    await expect(dialog).toContainText(draft.overallArc)
    await approve()
    const saved = await waitForOperation(client, accept.operationId!, 'committed')
    expect(saved.result).toMatchObject({ currentCardMatches: true, receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), cardId: expect.any(Number) })
    await simulateMcpReplyLoss(page, accept.operationId!)
    expect((await waitForOperation(client, accept.operationId!, 'committed')).result).toEqual(saved.result)
    expect((await state()).result).toMatchObject({ cardId: saved.result?.cardId, origin: 'ai' })
    fail = true
    const unclear = await generate('lost-native-emotion-model-answer')
    expect(unclear.state).toBe('awaiting_author')
    await approve()
    let paused: Record<string, unknown> | undefined
    await expect.poll(async () => {
      const [runId] = (await source()).result?.unfinishedRunIds as number[]
      if (runId) paused = (await invoke(client, 'work_emotion_run_get', { runId })).result
      return paused?.runState
    }, { timeout: 20_000 }).toBe('paused')
    expect((await generate('prevent-second-call-after-unclear-emotion-result')).state).toBe('conflict')
    const abandon = await invoke(client, 'work_emotion_abandon', { runId: paused?.runId, expectedLastSequence: paused?.lastSequence,
      requestKey: 'end-native-emotion-run-after-unclear-result' })
    expect(abandon.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, abandon.operationId!, 'cancelled')
    expect(calls).toBe(2)
    expect((await state()).result).toMatchObject({ cardId: saved.result?.cardId, origin: 'ai' })
  } finally { await client.close() }
})

test('MCP shares the native scene research report, exact disclosure and cancellation', async ({ page }) => {
  test.setTimeout(120_000)
  const baseUrl = 'https://scene-mcp.invalid/v1', model = 'native-scene-research-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'scene-mcp-test-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const request = { researchMode: 'sources', scene: '盐工在北仓和票吏核对货单。', sceneEra: '绍兴三十二年',
    sceneLocation: '南港北仓', sources: '试验资料：北仓票样的第一列写着交报价。' }
  const raw = '# 北仓待核对事项\n\n票样记录只能支持栏名，货物税率仍需核对。\n'
  const partial = '这次只取得了票样的第一列。\n'
  let calls = 0
  let releaseDeferredRequest: () => void = () => undefined
  const deferredRequest = new Promise<void>(resolve => { releaseDeferredRequest = resolve })
  await page.route(baseUrl + '/chat/completions', async route => {
    const body = route.request().postDataJSON()
    expect(body).toMatchObject({ model, stream: true })
    for (const field of [request.scene, request.sceneEra, request.sceneLocation, request.sources]) {
      expect(JSON.stringify(body.messages)).toContain(field)
    }
    calls++
    if (calls === 2) {
      await deferredRequest
      await route.abort().catch(() => undefined)
      return
    }
    const chunks = [{ choices: [{ delta: { content: calls === 3 ? partial : raw }, finish_reason: null }] },
      { choices: [{ delta: {}, finish_reason: calls === 3 ? 'length' : 'stop' }] }]
    await route.fulfill({ contentType: 'text/event-stream', body: chunks.map(chunk => `data: ${JSON.stringify(chunk)}\n\n`).join('') + 'data: [DONE]\n\n' })
  })
  await openHome(page)
  const { projectId } = await createFixture(page, 'independent-work', '南港收货记')
  const world = await createFixture(page, 'world-engine', '北仓商路世界')
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const status = () => invoke(client, 'scene_verify_report_status')
  const setModel = (name: string) => page.evaluate(async model => {
    const configPath = '/storyforge/src/stores/ai-config.ts'
    const { useAIConfigStore } = await import(configPath) as typeof import('../../src/stores/ai-config')
    useAIConfigStore.getState().setConfig({ model })
  }, name)
  try {
    expect((await status()).result?.reportState).toBe('empty')
    expect((await invoke(client, 'scene_verify_report_status', { worldGroupId: 999_999 })).state).toBe('not_available')
    const source = await invoke(client, 'scene_verify_source', request)
    expect(source.result).toMatchObject({ title: '南港收货记', sources: expect.arrayContaining(['用户指定内容']),
      sourceHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const generate = (requestKey: string) => invoke(client, 'scene_verify_generate', { ...request, sourceHash: source.result?.sourceHash, requestKey })
    const changed = await generate('scene-research-before-model-change')
    expect(changed.state, JSON.stringify(changed)).toBe('awaiting_author')
    await expect(dialog).toContainText(request.sources)
    await expect(dialog).toContainText(request.sceneLocation)
    await setModel('different-model')
    await approve()
    await waitForOperation(client, changed.operationId!, 'conflict')
    expect(calls).toBe(0)
    await setModel(model)
    const run = await generate('author-requests-native-scene-research')
    expect(run.state, JSON.stringify(run)).toBe('awaiting_author')
    await approve()
    const completed = await waitForOperation(client, run.operationId!, 'completed')
    const report = await status()
    expect(report.result).toMatchObject({ reportId: run.operationId, reportState: 'complete', expectedRevision: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(JSON.stringify(report.result)).not.toContain('货物税率')
    expect(report.result).toEqual(completed.result)
    await simulateMcpReplyLoss(page, run.operationId!)
    const recovered = await waitForOperation(client, run.operationId!, 'completed')
    expect(recovered.result).toMatchObject(report.result!)
    const getOriginal = (expectedRevision: unknown, requestKey: string) => invoke(client, 'scene_verify_report_read', {
      requestKey, reportId: run.operationId, expectedRevision,
    })
    expect((await getOriginal('0'.repeat(64), 'reject-wrong-scene-report')).state).toBe('conflict')
    const original = await getOriginal(report.result?.expectedRevision, 'author-discloses-original-scene-report')
    expect(original.state).toBe('awaiting_author')
    await approve()
    const attachment = (await waitForOperation(client, original.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, attachment)).toString('utf8')).toBe(raw)
    await invoke(client, 'attachment_release', { attachmentId: attachment.id })
    await page.evaluate(path => {
      history.pushState(null, '', `/storyforge${path}`)
      dispatchEvent(new PopStateEvent('popstate'))
    }, report.result?.path)
    await expect(page.getByRole('heading', { name: '场景考证', exact: true })).toBeVisible()
    await expect(page.getByText('票样记录只能支持栏名，货物税率仍需核对。')).toBeVisible()
    const pending = await generate('author-starts-a-second-scene-research')
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await approve()
    await expect.poll(() => calls).toBe(2)
    expect((await status()).result).toMatchObject({ reportId: pending.operationId, reportState: 'running', expectedRevision: null })
    const stop = (reportId: string, requestKey: string) => invoke(client, 'scene_verify_stop', { reportId, requestKey })
    expect((await stop(run.operationId!, 'refuse-to-stop-obsolete-report')).state).toBe('conflict')
    const cancel = await stop(pending.operationId!, 'author-stops-current-scene-research')
    expect(cancel.state, JSON.stringify(cancel)).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, cancel.operationId!, 'cancelled')
    await waitForOperation(client, pending.operationId!, 'cancelled')
    expect((await status()).result).toMatchObject({ reportId: pending.operationId, reportState: 'cancelled', expectedRevision: null })
    expect(calls).toBe(2)
    const truncated = await generate('author-starts-the-scene-research-that-will-be-truncated')
    expect(truncated.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, truncated.operationId!, 'needs_verification')
    const incomplete = await status()
    expect(incomplete.result).toMatchObject({ reportId: truncated.operationId, reportState: 'failed', expectedRevision: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await expect(page.getByText('本次只留下了部分报告。', { exact: true })).toBeVisible()
    const showPartial = await invoke(client, 'scene_verify_report_read', { requestKey: 'author-discloses-partial-scene-research',
      reportId: truncated.operationId, expectedRevision: incomplete.result?.expectedRevision })
    expect(showPartial.state).toBe('awaiting_author')
    await expect(dialog).toContainText('本次运行只留下了部分报告。')
    await approve()
    const partialFile = (await waitForOperation(client, showPartial.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, partialFile)).toString('utf8')).toBe(partial)
    await invoke(client, 'attachment_release', { attachmentId: partialFile.id })
    expect(calls).toBe(3)
  } finally { releaseDeferredRequest(); await client.close() }
  await page.goto('./home/settings?project=' + world.projectId)
  const worldClient = await connect(page, '授权操作当前工作区')
  try {
    expect((await invoke(worldClient, 'scene_verify_report_status')).result?.reportState).toBe('empty')
    const source = await invoke(worldClient, 'scene_verify_source', request)
    expect(source.result?.title).toBe('北仓商路世界')
    const run = await invoke(worldClient, 'scene_verify_generate', {
      ...request, requestKey: 'standalone-world-scene-research', sourceHash: source.result?.sourceHash,
    })
    expect(run.state, JSON.stringify(run)).toBe('awaiting_author')
    await approve()
    const completed = await waitForOperation(worldClient, run.operationId!, 'completed')
    expect(completed.result).toMatchObject({ title: '北仓商路世界', reportId: run.operationId, reportState: 'complete' })
    expect(calls).toBe(4)
  } finally { await worldClient.close() }
})

test('MCP discloses chapter impact evidence and verifies the exact native author review', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const factsPath = '/storyforge/src/lib/fact-ledger/fact-ledger.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { adoptFactCandidates, confirmFactCandidate, listFacts } = await import(factsPath) as typeof import('../../src/lib/fact-ledger/fact-ledger')
    const create = (name: string) => createWorkspace({ name, description: '', genres: [], status: 'drafting', targetWordCount: 12_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 石阶\n钟工在北墙挂着蓝布。巡守攀上塔顶。\n\n第二章 河岸\n钟工没有回河岸。' })
    const { scope } = await create('钟工的北墙')
    const foreign = await create('另一份手稿')
    const chapters = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    const foreignChapter = await db.chapters.where('projectId').equals(foreign.scope.projectId).first()
    const chapterId = chapters[0].id!
    const quote = '钟工在北墙挂着蓝布'
    const adopted = await adoptFactCandidates({ projectId: scope.projectId, scope, sourceChapterId: chapterId, candidates: [
      { subjectName: '钟工', predicate: 'location', factKind: 'state', value: '北墙', sourceQuote: quote },
      { subjectName: '巡守', predicate: 'location', factKind: 'state', value: '塔顶', sourceQuote: '巡守攀上塔顶' },
    ] })
    if (adopted.written !== 2) throw Error('Test source facts were not written.')
    const facts = await listFacts(scope)
    const factId = facts.find(fact => fact.subjectName === '钟工')!.id!
    const lockedId = facts.find(fact => fact.subjectName === '巡守')!.id!
    if (!(await confirmFactCandidate(factId)).confirmed || !(await confirmFactCandidate(lockedId)).confirmed) throw Error('Test facts were not confirmed.')
    await db.temporalFacts.update(lockedId, { locked: true })
    return { scope, chapterId, nextChapterId: chapters[1].id, foreignChapterId: foreignChapter!.id, quote, factId, lockedId }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const status = () => invoke(client, 'work_impact_status', { chapterId: fixture.chapterId })
  const reviseSource = (content: string) => page.evaluate(async ({ content, chapterId }) => {
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    await db.chapters.update(chapterId, { content, updatedAt: Date.now() })
  }, { chapterId: fixture.chapterId, content })
  const readPlan = async (expectedRevision: unknown, requestKey: string) => {
    const requested = await invoke(client, 'work_impact_read', { chapterId: fixture.chapterId, expectedRevision, requestKey })
    expect(requested.state).toBe('awaiting_author')
    await approve()
    const file = (await waitForOperation(client, requested.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const original = JSON.parse((await readMcpAttachment(client, file)).toString('utf8')) as Awaited<ReturnType<
      typeof import('../../src/lib/agent/run/impact-review-durable').readChapterImpactPlanV1>>
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    return original
  }
  try {
    expect((await invoke(client, 'work_impact_status', { chapterId: fixture.foreignChapterId })).state).toBe('not_available')
    const start = await status()
    expect(start.result).toMatchObject({ chapterId: fixture.chapterId, title: expect.stringContaining('石阶'), downstreamChapters: 1, verifiedAuthorReviews: 0 })
    expect(JSON.stringify(start.result)).not.toContain(fixture.quote)
    const original = await readPlan(start.result?.expectedRevision, 'author-discloses-current-native-impact-plan')
    expect(original.graph.downstreamChapterIds).toEqual([fixture.nextChapterId])
    expect(original.graph.edges).toContainEqual(expect.objectContaining({ relation: 'source-fact', evidence: fixture.quote }))
    const factItem = original.plan.items.find(item => item.action === 'review-fact' && item.recordId === fixture.factId)!
    expect(factItem.recordId).toBe(fixture.factId)
    const note = '作者复核了蓝布的来源，请人工核对后续章节。'
    const record = (expectedRevision: unknown, requestKey: string) => invoke(client, 'work_impact_review', {
      chapterId: fixture.chapterId, expectedRevision, requestKey, itemId: factItem.id, decision: 'needs-manual-action', note,
    })
    const outdated = await record(start.result?.expectedRevision, 'impact-review-before-new-writing')
    expect(outdated.state).toBe('awaiting_author')
    await reviseSource(`<p>${fixture.quote}。港口的夜钟提前响起。</p>`)
    await approve()
    await waitForOperation(client, outdated.operationId!, 'conflict')
    const newSource = await status()
    expect(newSource.result?.verifiedAuthorReviews).toBe(0)
    expect(newSource.result?.planHash).not.toBe(start.result?.planHash)
    const reviewed = await record(newSource.result?.expectedRevision, 'author-records-native-impact-review')
    expect(reviewed.state, JSON.stringify(reviewed)).toBe('awaiting_author')
    await expect(dialog).toContainText(note)
    await approve()
    const completed = await waitForOperation(client, reviewed.operationId!, 'committed')
    expect(completed.result).toMatchObject({ planHash: newSource.result?.planHash, itemId: factItem.id,
      decision: 'needs-manual-action', receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const current = await status()
    expect(current.result?.verifiedAuthorReviews).toBe(1)
    expect(JSON.stringify(current.result)).not.toContain(note)
    const persisted = await readPlan(current.result?.expectedRevision, 'author-discloses-saved-impact-review')
    expect(persisted.reviews).toHaveLength(1)
    expect(persisted.reviews[0]).toMatchObject({ runId: completed.result?.runId, receiptHash: completed.result?.receiptHash, output: { note } })
    expect((await invoke(client, 'work_impact_review', { chapterId: fixture.chapterId, expectedRevision: current.result?.expectedRevision,
      requestKey: 'reject-a-different-note-for-the-same-native-review', itemId: factItem.id,
      decision: 'needs-manual-action', note: '另一条备注，不能借用前次的回执。' })).state).toBe('conflict')
    expect((await invoke(client, 'fact_list', { status: 'confirmed' })).result?.facts).toEqual(expect.arrayContaining([expect.objectContaining({ factId: fixture.factId })]))
    await reviseSource('<p>钟工在港口敲了两次夜钟。</p>')
    expect((await status()).result?.verifiedAuthorReviews).toBe(0)
    await simulateMcpReplyLoss(page, reviewed.operationId!)
    expect((await waitForOperation(client, reviewed.operationId!, 'committed')).result).toEqual(completed.result)
    const peekStale = () => invoke(client, 'work_impact_stale_preview', { chapterId: fixture.chapterId })
    const applyStale = (expectedRevision: unknown, requestKey: string) => invoke(client, 'work_impact_stale_apply', {
      chapterId: fixture.chapterId, expectedRevision, requestKey,
    })
    const preview = await peekStale()
    expect(preview.result?.affectedFactIds).toEqual([fixture.factId])
    expect(JSON.stringify(preview.result)).not.toContain(fixture.quote)
    const obsolete = await applyStale(preview.result?.expectedRevision, 'old-impact-fact-invalidation')
    expect(obsolete.state).toBe('awaiting_author')
    await expect(dialog).toContainText(fixture.quote)
    await reviseSource(`<p>${fixture.quote}。</p>`)
    await approve()
    await waitForOperation(client, obsolete.operationId!, 'conflict')
    expect((await peekStale()).result?.affectedFactIds).toEqual([])
    await reviseSource('<p>钟工在港口敲了两次夜钟。</p>')
    const currentInvalidation = await peekStale()
    expect(currentInvalidation.result?.affectedFactIds).toEqual([fixture.factId])
    const change = await applyStale(currentInvalidation.result?.expectedRevision, 'author-marks-the-exact-outdated-fact')
    expect(change.state).toBe('awaiting_author')
    await approve()
    const applied = await waitForOperation(client, change.operationId!, 'committed')
    expect(applied.result).toMatchObject({ affectedFactIds: [fixture.factId], snapshotId: expect.any(Number),
      postStateHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect((await invoke(client, 'fact_list', { status: 'stale' })).result?.facts).toMatchObject([{ factId: fixture.factId }])
    expect((await invoke(client, 'fact_list', { status: 'confirmed' })).result?.facts).toMatchObject([{ factId: fixture.lockedId }])
    expect((await peekStale()).result?.affectedFactIds).toEqual([])
    await simulateMcpReplyLoss(page, change.operationId!)
    expect((await waitForOperation(client, change.operationId!, 'committed')).result).toEqual(applied.result)
  } finally { await client.close() }
})

test('MCP verifies a saved impact handoff and continues the same native replan after an interrupted receipt', async ({ page }) => {
  test.setTimeout(135_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts', dbPath = '/storyforge/src/lib/db/schema.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { scope } = await createWorkspace({ name: '雪桥两章', description: '', genres: [], status: 'drafting', targetWordCount: 8_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 雪桥\n巡守在桥上遗失一把锡钥匙。\n\n第二章 沉船\n守灯人打开舱门，发现里面没有任何钥匙。' })
    const chapters = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    return { scope, sourceId: chapters[0].id!, targetId: chapters[1].id!, targetNodeId: chapters[1].outlineNodeId }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const targetText = '守灯人在舱门旁找到巡守遗失的锡钥匙。'
  const args = { chapterId: fixture.sourceId }
  const saveChapter = async (body: string, requestKey: string) => {
    const list = (await invoke(client, 'work_chapter_list')).result?.chapters as { chapterId: number; expectedRevision: string }[]
    const target = list.find(chapter => chapter.chapterId === fixture.targetId)!
    const pending = await invoke(client, 'work_chapter_save', { chapterId: target.chapterId, expectedRevision: target.expectedRevision,
      body: { format: 'markdown', content: body }, requestKey })
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await approve()
    return waitForOperation(client, pending.operationId!, 'committed')
  }
  try {
    const impact = await invoke(client, 'work_impact_status', args)
    const read = await invoke(client, 'work_impact_read', { ...args, expectedRevision: impact.result?.expectedRevision, requestKey: 'read-impact-plan-for-native-handoff' })
    expect(read.state).toBe('awaiting_author')
    await approve()
    const planFile = (await waitForOperation(client, read.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const artifact = JSON.parse((await readMcpAttachment(client, planFile)).toString('utf8'))
    const item = artifact.plan.items.find((item: { action: string; recordId: number }) => item.action === 'review-downstream-chapter' && item.recordId === fixture.targetId)
    expect(item).toBeDefined()
    const review = await invoke(client, 'work_impact_review', { ...args, expectedRevision: impact.result?.expectedRevision,
      itemId: item.id, decision: 'needs-manual-action', note: '修正守灯人找到钥匙的前后衔接。', requestKey: 'native-review-before-opening-handoff' })
    expect(review.state).toBe('awaiting_author')
    await approve()
    const reviewed = await waitForOperation(client, review.operationId!, 'committed')
    const sourceArgs = { ...args, reviewRunId: reviewed.result?.runId }
    expect((await invoke(client, 'work_impact_handoff_source', { ...sourceArgs, chapterId: fixture.targetId })).state).toBe('not_available')
    const source = await invoke(client, 'work_impact_handoff_source', sourceArgs)
    expect(source.result).toMatchObject({ table: 'chapters', recordId: fixture.targetId, moduleRecordId: fixture.targetNodeId })
    const startHandoff = (requestKey: string) => invoke(client, 'work_impact_handoff_start', { ...sourceArgs, expectedRevision: source.result?.expectedRevision, requestKey })
    const interruptedStart = await startHandoff('interrupt-original-impact-handoff-checkpoint')
    expect(interruptedStart.state).toBe('awaiting_author')
    await page.evaluate(async () => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const refuse = (_key: unknown, checkpoint: import('../../src/lib/types/agent-run').AgentRunCheckpointRecord) => {
        if (checkpoint.resumePayloadJson?.includes('impact-manual-correction-baseline')) throw Error('MCP QA interrupted handoff start checkpoint')
      }
      db.agentRunCheckpoints.hook('creating', refuse)
      ;(window as Window & { clearMcpHandoffFault?: () => void }).clearMcpHandoffFault = () => db.agentRunCheckpoints.hook('creating').unsubscribe(refuse)
    })
    let originalRunId: unknown
    try {
      await approve()
      const partial = await waitForOperation(client, interruptedStart.operationId!, 'needs_verification')
      expect(partial.result?.runId).toEqual(expect.any(Number))
      originalRunId = partial.result?.runId
    } finally { await page.evaluate(() => (window as Window & { clearMcpHandoffFault?: () => void }).clearMcpHandoffFault?.()) }
    const pending = await startHandoff('start-exact-native-impact-handoff')
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText('没有任何钥匙')
    await approve()
    const started = await waitForOperation(client, pending.operationId!, 'completed')
    expect(started.result).toMatchObject({ runId: originalRunId, state: 'paused', canComplete: false, originalTargetHash: source.result?.targetHash,
      path: expect.stringContaining('impactHandoff=') })
    await simulateMcpReplyLoss(page, pending.operationId!)
    expect((await waitForOperation(client, pending.operationId!, 'completed')).result).toEqual(started.result)
    const ref = { ...args, runId: started.result?.runId }
    const status = () => invoke(client, 'work_impact_handoff_status', ref)
    const complete = (saved: ToolResponse, requestKey: string) => invoke(client, 'work_impact_handoff_complete', { ...ref,
      expectedLastSequence: saved.result?.lastSequence, expectedTargetHash: saved.result?.targetHash, requestKey })
    expect((await complete(started, 'opening-a-handoff-is-not-a-saved-correction')).state).toBe('conflict')
    const touch = await page.evaluate(async targetId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      return db.chapters.update(targetId, { updatedAt: Date.now() + 50 })
    }, fixture.targetId)
    expect(touch).toBe(1)
    expect((await status()).result).toMatchObject({ targetHash: source.result?.targetHash, canComplete: false })
    await saveChapter('守灯人在舱门旁摸到一枚不相干的铜环。', 'save-first-native-impact-correction')
    const obsolete = await complete(await status(), 'approve-before-new-native-correction')
    expect(obsolete.state).toBe('awaiting_author')
    await page.evaluate(async ({ targetId, targetText }) => {
      const path = '/storyforge/src/stores/chapter.ts'
      const { useChapterStore } = await import(path) as typeof import('../../src/stores/chapter')
      await useChapterStore.getState().updateChapter(targetId, { content: `<p>${targetText}</p>` })
    }, { targetId: fixture.targetId, targetText })
    await approve()
    await waitForOperation(client, obsolete.operationId!, 'conflict')
    const current = await status()
    expect(current.result).toMatchObject({ canComplete: true, state: 'paused' })
    const interrupted = await complete(current, 'native-correction-replan-receipt-interruption')
    expect(interrupted.state).toBe('awaiting_author')
    await expect(dialog).toContainText(targetText)
    await page.evaluate(async correctionId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const refuse = (_key: unknown, event: import('../../src/lib/types/agent-run').AgentRunEventRecord) => {
        if (event.runId !== correctionId && event.type === 'verification.accepted') throw Error('MCP QA interrupted final replan receipt')
      }
      db.agentRunEvents.hook('creating', refuse)
      ;(window as Window & { clearMcpReplanFault?: () => void }).clearMcpReplanFault = () => db.agentRunEvents.hook('creating').unsubscribe(refuse)
    }, ref.runId)
    try {
      await approve()
      await waitForOperation(client, interrupted.operationId!, 'needs_verification')
    } finally { await page.evaluate(() => (window as Window & { clearMcpReplanFault?: () => void }).clearMcpReplanFault?.()) }
    const correction = await status()
    expect(correction.result).toMatchObject({ state: 'completed', correctionReceiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), replan: null })
    const retried = await complete(correction, 'continue-original-native-impact-replan')
    expect(retried.state).toBe('awaiting_author')
    await approve()
    const finished = await waitForOperation(client, retried.operationId!, 'committed')
    expect(finished.result).toMatchObject({ targetHash: current.result?.targetHash, correctionReceiptHash: correction.result?.correctionReceiptHash,
      replan: { runId: expect.any(Number), outputHash: expect.stringMatching(/^[a-f0-9]{64}$/), receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) } })
    await simulateMcpReplyLoss(page, retried.operationId!)
    expect((await waitForOperation(client, retried.operationId!, 'committed')).result).toEqual(finished.result)
    const disclosure = await invoke(client, 'work_impact_handoff_plan_read', { ...ref,
      outputHash: (finished.result?.replan as { outputHash: string }).outputHash, requestKey: 'disclose-exact-saved-post-correction-plan' })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const original = (await waitForOperation(client, disclosure.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const output = JSON.parse((await readMcpAttachment(client, original)).toString('utf8'))
    expect(output).toMatchObject({ targetPostStateHash: current.result?.targetHash, manualCorrectionRunId: ref.runId,
      manualCorrectionReceiptHash: correction.result?.correctionReceiptHash, previousPlan: { planHash: source.result?.planHash } })
    expect(output.plan.planHash).toBe((finished.result?.replan as { planHash: string }).planHash)
    await saveChapter('守灯人把锡钥匙放进衣袋，记下了舱门的位置。', 'native-author-edits-after-impact-replan')
    expect((await status()).result).toMatchObject({ canComplete: false, correctionReceiptHash: null, replan: null })
    await simulateMcpReplyLoss(page, retried.operationId!)
    expect((await waitForOperation(client, retried.operationId!, 'committed')).result).toMatchObject({ current: false,
      correctionReceiptHash: correction.result?.correctionReceiptHash, replan: finished.result?.replan && expect.objectContaining({
        receiptHash: (finished.result.replan as { receiptHash: string }).receiptHash,
      }) })
  } finally { await client.close() }
})

test('MCP adopts or discards an exact native impact patch for the downstream outline', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { scope } = await createWorkspace({ name: '旱桥档案', description: '', genres: [], status: 'drafting', targetWordCount: 12_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 旱桥\n桥下看见红色新桩。\n\n第二章 堤岸\n工匠随后巡视北堤。' })
    const [source, downstream] = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    await db.outlineNodes.update(downstream.outlineNodeId, { summary: '工匠先去北堤。' })
    return { projectId: scope.projectId, source, downstream }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const chapterId = fixture.source.id!
  const targetOutlineNodeId = fixture.downstream.outlineNodeId
  const summary = '工匠先复核旱桥的新桩，再去北堤。'
  const reason = '服从旱桥的实际发现，改变后续巡查顺序。'
  const status = (runId?: unknown) => invoke(client, 'work_impact_patch_status', { chapterId, ...(runId === undefined ? {} : { runId }) })
  const editOutline = (value?: string) => page.evaluate(async ({ outlineId, value }) => {
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    if (value !== undefined) await db.outlineNodes.update(outlineId, { summary: value, updatedAt: Date.now() })
    return (await db.outlineNodes.get(outlineId))?.summary
  }, { outlineId: targetOutlineNodeId, value })
  const create = async (requestKey: string) => {
    const target = await invoke(client, 'work_impact_patch_target', { chapterId, targetOutlineNodeId })
    expect(target.result).toMatchObject({ targetTitle: expect.stringContaining('堤岸'), expectedRevision: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const asked = await invoke(client, 'work_impact_patch_create', { chapterId, targetOutlineNodeId, summary, reason,
      expectedRevision: target.result?.expectedRevision, requestKey })
    expect(asked.state, JSON.stringify(asked)).toBe('awaiting_author')
    await expect(dialog).toContainText(summary)
    await approve()
    return waitForOperation(client, asked.operationId!, 'candidate_ready')
  }
  const reference = (tool: ToolResponse) => ({ chapterId, runId: tool.result?.runId, candidateHash: tool.result?.candidateHash })
  const decide = (tool: ToolResponse, decision: string, requestKey: string) => invoke(client, 'work_impact_patch_decide', { ...reference(tool), decision, requestKey })
  try {
    expect((await status()).result?.runState).toBe('empty')
    expect((await invoke(client, 'work_impact_patch_target', { chapterId, targetOutlineNodeId: fixture.source.outlineNodeId })).state).toBe('not_available')
    const original = await create('create-original-downstream-impact-patch')
    expect(original.result).toMatchObject({ currentTargetMatches: false, candidateReady: true })
    await simulateMcpReplyLoss(page, original.operationId!)
    expect((await waitForOperation(client, original.operationId!, 'candidate_ready')).result).toEqual(original.result)
    expect(await editOutline()).toBe('工匠先去北堤。')
    expect((await status()).result).toMatchObject({ runId: original.result?.runId, candidateHash: original.result?.candidateHash })
    expect((await invoke(client, 'work_impact_patch_status', { chapterId: fixture.downstream.id, runId: original.result?.runId })).state).toBe('not_available')
    const disclose = await invoke(client, 'work_impact_patch_candidate_read', { ...reference(original), requestKey: 'disclose-native-impact-patch-candidate' })
    expect(disclose.state).toBe('awaiting_author')
    await approve()
    const file = (await waitForOperation(client, disclose.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, file)).toString('utf8'))).toMatchObject({ sourceChapterId: chapterId,
      proposal: { recordId: targetOutlineNodeId, fields: { summary }, reason }, durable: { candidateHash: original.result?.candidateHash } })
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    const outdated = await decide(original, 'adopt', 'review-patch-before-author-edited-outline')
    expect(outdated.state).toBe('awaiting_author')
    await editOutline('工匠按作者新稿先走南堤。')
    await approve()
    await waitForOperation(client, outdated.operationId!, 'conflict')
    expect(await editOutline()).toBe('工匠按作者新稿先走南堤。')
    const discard = await decide(original, 'reject', 'reject-the-original-downstream-impact-patch')
    expect(discard.state).toBe('awaiting_author')
    await approve()
    const rejected = await waitForOperation(client, discard.operationId!, 'completed')
    expect(rejected.result).toMatchObject({ confirmation: 'reject', currentTargetMatches: false })
    const newCandidate = await create('create-new-patch-after-author-outline-edit')
    const adoption = await decide(newCandidate, 'adopt', 'author-adopts-downstream-verified-impact-patch')
    expect(adoption.state, JSON.stringify(adoption)).toBe('awaiting_author')
    await expect(dialog).toContainText('工匠按作者新稿先走南堤。')
    await approve()
    const adopted = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ targetOutlineNodeId, receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), currentTargetMatches: true })
    expect(await editOutline()).toBe(summary)
    await simulateMcpReplyLoss(page, adoption.operationId!)
    expect((await waitForOperation(client, adoption.operationId!, 'committed')).result).toEqual(adopted.result)
  } finally { await client.close() }
})

test('MCP resumes the native impact rebuild from the exact local checkpoint after a rolled-back cache write', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const retrievalPath = '/storyforge/src/lib/retrieval/retrieval.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { ensureLocalNarrativeIndexV1 } = await import(retrievalPath) as typeof import('../../src/lib/retrieval/retrieval')
    const { scope } = await createWorkspace({ name: '桥下的木尺', description: '', genres: [], status: 'drafting', targetWordCount: 12_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: '第一章 木尺\n守门人把水印画在木尺上。\n\n第二章 下游\n老工匠寻找第三支标杆。' })
    const [chapter, nextChapter] = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    await ensureLocalNarrativeIndexV1({ projectId: scope.projectId, scope })
    await db.chapters.update(chapter.id!, { content: '<p>守门人把新刻度画在铁尺上。</p>', updatedAt: Date.now() })
    return { projectId: scope.projectId, chapterId: chapter.id!, nextChapterId: nextChapter.id! }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const readCaches = () => page.evaluate(async ({ chapterId, projectId }) => {
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const chunks = await db.retrievalChunks.where('projectId').equals(projectId).toArray()
    const summaries = await db.narrativeSummaryNodes.where('projectId').equals(projectId).toArray()
    return { chunks: chunks.filter(row => row.sourceChapterId === chapterId), summaries }
  }, fixture)
  const source = () => invoke(client, 'work_impact_rebuild_source', { chapterId: fixture.chapterId })
  const start = (expectedRevision: unknown, requestKey: string) => invoke(client, 'work_impact_rebuild_start', {
    chapterId: fixture.chapterId, expectedRevision, requestKey,
  })
  const removeFault = () => page.evaluate(() => (window as Window & { clearRebuildFault?: () => void }).clearRebuildFault?.())
  try {
    const original = await readCaches()
    expect(original.chunks.map(row => row.text).join('')).toContain('水印')
    const current = await source()
    expect(current.result).toMatchObject({ chapterRetrieval: true, bookSummaries: true, expectedRevision: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const expired = await start(current.result?.expectedRevision, 'review-native-index-before-manuscript-change')
    expect(expired.state, JSON.stringify(expired)).toBe('awaiting_author')
    await page.evaluate(async chapterId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      await db.chapters.update(chapterId, { content: '<p>作者重写了远处的坡岸。</p>', updatedAt: Date.now() })
    }, fixture.nextChapterId)
    await approve()
    await waitForOperation(client, expired.operationId!, 'conflict')
    await page.evaluate(async () => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const fault = () => { throw Error('MCP QA original summary writer interrupted') }
      db.narrativeSummaryNodes.hook('creating', fault)
      ;(window as Window & { clearRebuildFault?: () => void }).clearRebuildFault = () => db.narrativeSummaryNodes.hook('creating').unsubscribe(fault)
    })
    const pending = await start((await source()).result?.expectedRevision, 'start-original-deterministic-impact-rebuild')
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await approve()
    const paused = await waitForOperation(client, pending.operationId!, 'needs_verification')
    expect(paused.result).toMatchObject({ runId: expect.any(Number), sourceMatches: true, resumable: true, receiptHash: null })
    expect(await readCaches()).toEqual(original)
    await removeFault()
    const params = { chapterId: fixture.chapterId, runId: paused.result?.runId }
    expect((await invoke(client, 'work_impact_rebuild_status', { ...params, chapterId: fixture.nextChapterId })).state).toBe('not_available')
    await page.evaluate(async () => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const fault = (_key: unknown, row: { resumePayloadJson?: string | null }) => {
        if (row.resumePayloadJson && JSON.parse(row.resumePayloadJson).kind === 'impact-remediation-output')
          throw Error('MCP QA original output checkpoint interrupted')
      }
      db.agentRunCheckpoints.hook('creating', fault)
      ;(window as Window & { clearRebuildFault?: () => void }).clearRebuildFault = () => db.agentRunCheckpoints.hook('creating').unsubscribe(fault)
    })
    const continuation = await invoke(client, 'work_impact_rebuild_resume', { ...params, expectedLastSequence: paused.result?.lastSequence,
      requestKey: 'resume-the-original-deterministic-impact-rebuild' })
    expect(continuation.state, JSON.stringify(continuation)).toBe('awaiting_author')
    await approve()
    const checkpointInterrupted = await waitForOperation(client, continuation.operationId!, 'needs_verification')
    expect(checkpointInterrupted.result).toMatchObject({ ...params, sourceMatches: true, resumable: true, receiptHash: null })
    expect((await readCaches()).chunks.map(row => row.text).join('')).toContain('铁尺')
    await removeFault()
    const finish = await invoke(client, 'work_impact_rebuild_resume', { ...params, expectedLastSequence: checkpointInterrupted.result?.lastSequence,
      requestKey: 'continue-after-the-original-output-checkpoint' })
    expect(finish.state, JSON.stringify(finish)).toBe('awaiting_author')
    await approve()
    const completed = await waitForOperation(client, finish.operationId!, 'committed')
    expect(completed.result).toMatchObject({ ...params, output: { retrieval: { count: 1 }, summaries: { chapterNodes: 2 } },
      receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), sourceMatches: true })
    const cached = await readCaches()
    expect(cached.chunks.map(row => row.text).join('')).toContain('铁尺')
    expect(cached.summaries.some(row => row.summary.includes('坡岸'))).toBe(true)
    await simulateMcpReplyLoss(page, finish.operationId!)
    expect((await waitForOperation(client, finish.operationId!, 'committed')).result).toEqual(completed.result)
  } finally { await removeFault(); await client.close() }
})

test('MCP discloses native chapter memory and saves selected reconciliation without changing other decisions', async ({ page }) => {
  test.setTimeout(120_000)
  const summary = '守桥人收起锡哨，并约定天黑前通知河工。'
  const quote = '守桥人把锡哨装进口袋。'
  const followup = '河工仍未收到消息。'
  const planText = '  保留作者原章纲。e\u0301  \n'
  await openHome(page)
  const fixture = await page.evaluate(async ({ quote, summary, followup, planText }) => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const memoryPath = '/storyforge/src/lib/ai/chapter-memory/run-chapter-memory.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { runChapterMemoryTask } = await import(memoryPath) as typeof import('../../src/lib/ai/chapter-memory/run-chapter-memory')
    const { scope } = await createWorkspace({ name: '潮沟哨声', description: '', genres: [], status: 'drafting', targetWordCount: 12000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
        importedNovelText: `第一章 锡哨\n${quote}他约定天黑前通知河工。\n\n第二章 石阶\n河工守在桥的另一侧。` })
    const [chapter, next] = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    await db.outlineNodes.update(chapter.outlineNodeId, { summary: planText })
    const item = (text: string) => ({ text, evidenceQuotes: [{ quote }] })
    const raw = JSON.stringify({ summary, handoff: { finalScene: { activeCharacters: ['守桥人'], lastAction: '作出通知约定' },
      stateChanges: ['守桥人带着锡哨'], knowledgeChanges: [], commitments: ['天黑前通知河工'], openLoops: ['何时通知'],
      evidenceQuotes: [{ quote }] }, planReconciliation: { completedGoals: [item('守桥人已经收起锡哨。')], unfinishedGoals: [item(followup)],
      deviations: [], newConstraints: [], nextChapterImpacts: [] } })
    if ((await runChapterMemoryTask({ projectId: scope.projectId, chapterId: chapter.id!, chapterTitle: chapter.title,
      chapterContent: chapter.content, call: async () => raw })).status !== 'written') throw Error('Native fixture memory could not be written.')
    return { projectId: scope.projectId, chapter, nextId: next.id! }
  }, { quote, summary, followup, planText })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const chapterId = fixture.chapter.id!
  const status = (id = chapterId) => invoke(client, 'work_memory_status', { chapterId: id })
  const record = (expectedRevision: unknown, requestKey: string, selections: object[]) => invoke(client, 'work_memory_review', {
    chapterId, expectedRevision, requestKey, selections,
  })
  const read = async (expectedRevision: unknown, requestKey: string) => {
    const requested = await invoke(client, 'work_memory_read', { chapterId, expectedRevision, requestKey })
    expect(requested.state).toBe('awaiting_author')
    await approve()
    const file = (await waitForOperation(client, requested.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const original = JSON.parse((await readMcpAttachment(client, file)).toString('utf8'))
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    return original
  }
  try {
    expect((await status(fixture.nextId)).result).toMatchObject({ handoffState: 'missing', reviewState: 'missing' })
    const initial = await status()
    expect(initial.result).toMatchObject({ summaryState: 'verified', handoffState: 'verified', reviewState: 'pending', reviewCurrent: true })
    expect(JSON.stringify(initial.result)).not.toContain(quote)
    const original = await read(initial.result?.expectedRevision, 'disclose-original-stored-chapter-memory')
    expect(original).toMatchObject({ summary, continuityHandoff: { commitments: ['天黑前通知河工'], evidenceQuotes: [expect.objectContaining({ quote })] },
      planReconciliation: { unfinishedGoals: [{ text: followup, evidenceQuotes: [expect.objectContaining({ quote })] }] } })
    const accept = { section: 'completedGoals', index: 0, action: 'confirm' }
    expect((await record(initial.result?.expectedRevision, 'refuse-duplicate-native-memory-row', [accept, accept])).state).toBe('invalid_input')
    const acceptPending = await record(initial.result?.expectedRevision, 'author-accepts-first-reconciliation-row', [accept])
    expect(acceptPending.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, acceptPending.operationId!, 'committed')).result).toMatchObject({ outlineChanged: false, reviewStatus: 'confirmed-constraint' })
    const syncedPending = await record((await status()).result?.expectedRevision, 'author-syncs-only-the-selected-next-row', [
      { section: 'unfinishedGoals', index: 0, action: 'apply' },
    ])
    expect(syncedPending.state).toBe('awaiting_author')
    await expect(dialog).toContainText(followup)
    await approve()
    const synced = await waitForOperation(client, syncedPending.operationId!, 'committed')
    expect(synced.result).toMatchObject({ outlineChanged: true, reviewStatus: 'applied-outline', reviewedReportHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const after = await status()
    expect(after.result).toMatchObject({ reviewCurrent: true, downstreamCurrent: false })
    const written = await read(after.result?.expectedRevision, 'disclose-saved-reconciliation-and-other-decisions')
    expect(written.planReconciliation).toMatchObject({ actions: {
      'completedGoals:confirm': { action: 'confirm', indices: [0] }, 'unfinishedGoals:apply': { action: 'apply', indices: [0] },
    }, outlineSync: { appliedItemKeys: ['unfinishedGoals:0'] } })
    const saveForeshadow = (expectedRevision: unknown, requestKey: string) => invoke(client, 'work_memory_foreshadow', {
      chapterId, expectedRevision, requestKey, section: 'completedGoals', index: 0,
    })
    const firstForeshadow = await saveForeshadow(after.result?.expectedRevision, 'atomic-native-reconciliation-foreshadow-failure')
    expect(firstForeshadow.state).toBe('awaiting_author')
    await page.evaluate(async chapterId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const refuse = (_changes: Record<string, unknown>, id: unknown) => {
        if (id === chapterId) throw Error('MCP QA reconciliation decision interrupted')
      }
      db.chapters.hook('updating', refuse)
      ;(window as Window & { clearReconciliationFault?: () => void }).clearReconciliationFault = () => db.chapters.hook('updating').unsubscribe(refuse)
    }, chapterId)
    try {
      await approve()
      await waitForOperation(client, firstForeshadow.operationId!, 'needs_verification')
      expect((await invoke(client, 'work_foreshadow_list')).result?.foreshadows).toEqual([])
      expect((await status()).result?.expectedRevision).toBe(after.result?.expectedRevision)
    } finally { await page.evaluate(() => (window as Window & { clearReconciliationFault?: () => void }).clearReconciliationFault?.()) }
    const receiptFault = await saveForeshadow(after.result?.expectedRevision, 'atomic-native-reconciliation-foreshadow-receipt-failure')
    expect(receiptFault.state).toBe('awaiting_author')
    await page.evaluate(async () => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const refuse = (changes: Record<string, unknown>) => {
        if (Object.prototype.hasOwnProperty.call(changes, 'authorEditReceipt')) throw Error('MCP QA reconciliation receipt interrupted')
      }
      db.snapshots.hook('updating', refuse)
      ;(window as Window & { clearReconciliationFault?: () => void }).clearReconciliationFault = () => db.snapshots.hook('updating').unsubscribe(refuse)
    })
    try {
      await approve()
      await waitForOperation(client, receiptFault.operationId!, 'needs_verification')
      expect((await invoke(client, 'work_foreshadow_list')).result?.foreshadows).toEqual([])
      expect((await status()).result?.expectedRevision).toBe(after.result?.expectedRevision)
    } finally { await page.evaluate(() => (window as Window & { clearReconciliationFault?: () => void }).clearReconciliationFault?.()) }
    const foreshadowRequest = await saveForeshadow(after.result?.expectedRevision, 'author-creates-exact-reconciliation-foreshadow')
    expect(foreshadowRequest.state).toBe('awaiting_author')
    await expect(dialog).toContainText('守桥人已经收起锡哨。')
    await approve()
    const foreshadow = await waitForOperation(client, foreshadowRequest.operationId!, 'committed')
    expect(foreshadow.result).toMatchObject({ foreshadowCreated: true, foreshadowId: expect.any(Number), outlineChanged: false })
    const list = (await invoke(client, 'work_foreshadow_list')).result?.foreshadows
    expect(list).toMatchObject([{ foreshadowId: foreshadow.result?.foreshadowId, type: 'callback', status: 'planned', name: '守桥人已经收起锡哨。' }])
    const newDecision = await status()
    const recorded = await read(newDecision.result?.expectedRevision, 'read-original-foreshadow-reconciliation-decision')
    expect(recorded.planReconciliation.actions).toEqual({ 'completedGoals:foreshadow': { action: 'foreshadow', indices: [0] },
      'unfinishedGoals:apply': { action: 'apply', indices: [0] } })
    const repeat = await saveForeshadow(newDecision.result?.expectedRevision, 'reuse-original-reconciliation-foreshadow')
    expect(repeat.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, repeat.operationId!, 'completed')).result).toMatchObject({ changed: false, foreshadowId: foreshadow.result?.foreshadowId })
    expect((await invoke(client, 'work_foreshadow_list')).result?.foreshadows).toEqual(list)
    await simulateMcpReplyLoss(page, foreshadowRequest.operationId!)
    expect((await waitForOperation(client, foreshadowRequest.operationId!, 'committed')).result).toEqual(foreshadow.result)
    const saved = await page.evaluate(async ({ chapterId, outlineNodeId }) => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const chapter = await db.chapters.get(chapterId)
      const outline = await db.outlineNodes.get(outlineNodeId)
      await db.chapters.update(chapterId, { content: '<p>作者已经重写了锡哨的段落。</p>' })
      return { content: chapter?.content, outline: outline?.summary }
    }, { chapterId, outlineNodeId: fixture.chapter.outlineNodeId })
    expect(saved).toEqual({ content: fixture.chapter.content, outline: `${planText}\n\n[基于对账更新]\n[待完成] ${followup}` })
    expect((await status()).result).toMatchObject({ summaryState: 'stale', handoffState: 'stale', reviewCurrent: false })
    expect((await record(after.result?.expectedRevision, 'conflict-after-author-rewrites-body', [accept])).state).toBe('conflict')
    await simulateMcpReplyLoss(page, syncedPending.operationId!)
    expect((await waitForOperation(client, syncedPending.operationId!, 'committed')).result).toEqual(synced.result)
  } finally { await client.close() }
})

test('MCP retains an independent native chapter memory answer and waits for author adoption', async ({ page }) => {
  test.setTimeout(120_000)
  const baseUrl = 'https://native-memory-mcp.invalid/v1', model = 'chapter-memory-native-fixture'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'memory-mcp-test-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  const quote = '纸匠把信封交给看桥人。'
  const draft = { summary: '纸匠将信件交到桥边。', handoff: { finalScene: { location: '桥边', activeCharacters: ['看桥人'] },
    stateChanges: ['信封已交给看桥人'], commitments: [], knowledgeChanges: [], openLoops: ['信封由谁收取'], evidenceQuotes: [{ quote }] },
    planReconciliation: { completedGoals: [{ text: '交付信封', evidenceQuotes: [{ quote }] }], unfinishedGoals: [], deviations: [], newConstraints: [], nextChapterImpacts: [] } }
  const original = '\n' + JSON.stringify(draft, null, 2) + '\n'
  let calls = 0
  let loseResponse = false
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    expect(JSON.stringify(request.messages)).toContain(quote)
    calls++
    if (loseResponse) return route.abort('failed')
    return route.fulfill({ json: { choices: [{ message: { content: original }, finish_reason: 'stop' }] } })
  })
  await openHome(page)
  const fixture = await page.evaluate(async quote => {
    const workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const { scope } = await createWorkspace({ name: '桥边的信封', description: '', genres: [], status: 'drafting', targetWordCount: 12_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: `第一章 纸匠\n${quote}\n\n第二章 渡河\n看桥人在岸边等回信。` })
    const [chapter, next] = await db.chapters.where('projectId').equals(scope.projectId).sortBy('order')
    return { projectId: scope.projectId, chapterId: chapter.id!, nextOutlineId: next.outlineNodeId }
  }, quote)
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const scope = { chapterId: fixture.chapterId }
  const source = () => invoke(client, 'work_memory_source', scope)
  const status = () => invoke(client, 'work_memory_status', scope)
  const getRun = (runId: unknown) => invoke(client, 'work_memory_run_get', { ...scope, runId })
  const generate = async (requestKey: string) => invoke(client, 'work_memory_generate', { ...scope, requestKey, sourceHash: (await source()).result?.sourceHash })
  const candidateRef = (run: ToolResponse) => ({ ...scope, runId: run.result?.runId, expectedLastSequence: run.result?.lastSequence, candidateHash: run.result?.candidateHash })
  const decide = (run: ToolResponse, decision: string, requestKey: string) => invoke(client, 'work_memory_decide', { ...candidateRef(run), decision, requestKey })
  const setModel = (next: string) => page.evaluate(async model => {
    const configPath = '/storyforge/src/stores/ai-config.ts'
    const { useAIConfigStore } = await import(configPath) as typeof import('../../src/stores/ai-config')
    useAIConfigStore.getState().setConfig({ model })
  }, next)
  try {
    expect((await source()).result).toMatchObject({ sources: expect.arrayContaining(['chapterContent', 'chapterOutline', 'detailedOutline']), unfinishedRunIds: [] })
    const oldRoute = await generate('independent-memory-before-model-route-change')
    expect(oldRoute.state).toBe('awaiting_author')
    await setModel('another-memory-model')
    await approve()
    await waitForOperation(client, oldRoute.operationId!, 'conflict')
    expect(calls).toBe(0)
    await setModel(model)
    const target = await generate('create-original-native-chapter-memory')
    expect(target.state).toBe('awaiting_author')
    await approve()
    const candidate = await waitForOperation(client, target.operationId!, 'candidate_ready')
    expect(calls).toBe(1)
    expect((await status()).result).toMatchObject({ summaryState: 'missing', handoffState: 'missing' })
    const responseHash = (candidate.result?.responses as string[])[0]
    const response = await invoke(client, 'work_memory_response_read', { ...scope, runId: candidate.result?.runId,
      expectedLastSequence: candidate.result?.lastSequence, responseHash, requestKey: 'disclose-exact-original-chapter-memory-answer' })
    expect(response.state).toBe('awaiting_author')
    await approve()
    const originalFile = (await waitForOperation(client, response.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, originalFile)).toString('utf8')).toBe(original)
    await invoke(client, 'attachment_release', { attachmentId: originalFile.id })
    const show = await invoke(client, 'work_memory_candidate_read', { ...candidateRef(candidate), requestKey: 'disclose-selected-original-memory-candidate' })
    expect(show.state).toBe('awaiting_author')
    await approve()
    const file = (await waitForOperation(client, show.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, file)).toString('utf8'))).toMatchObject({ originalResponseHash: responseHash,
      memory: { summary: draft.summary, handoff: { evidenceQuotes: [expect.objectContaining({ quote })] } } })
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    const expired = await decide(candidate, 'adopt', 'memory-candidate-before-next-plan-changes')
    expect(expired.state).toBe('awaiting_author')
    await page.evaluate(async id => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      await db.outlineNodes.update(id, { summary: '下一章改为河畔等回信。', updatedAt: Date.now() })
    }, fixture.nextOutlineId)
    await approve()
    await waitForOperation(client, expired.operationId!, 'conflict')
    const discard = await decide(candidate, 'reject', 'author-rejects-stale-native-memory-candidate')
    expect(discard.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, discard.operationId!, 'cancelled')
    const newRequest = await generate('regenerate-native-memory-after-next-plan-change')
    expect(newRequest.state).toBe('awaiting_author')
    await approve()
    const refreshed = await waitForOperation(client, newRequest.operationId!, 'candidate_ready')
    const fault = await decide(refreshed, 'adopt', 'chapter-memory-terminal-receipt-interruption')
    expect(fault.state).toBe('awaiting_author')
    await page.evaluate(async () => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const refuse = (_key: unknown, event: { type: string }) => {
        if (event.type === 'verification.accepted') throw Error('MCP QA independent memory receipt interrupted')
      }
      db.agentRunEvents.hook('creating', refuse)
      ;(window as Window & { clearMemoryReceiptFault?: () => void }).clearMemoryReceiptFault = () => db.agentRunEvents.hook('creating').unsubscribe(refuse)
    })
    try {
      await approve()
      await waitForOperation(client, fault.operationId!, 'needs_verification')
      expect((await status()).result).toMatchObject({ summaryState: 'missing', handoffState: 'missing' })
      expect((await getRun(refreshed.result?.runId)).result).toMatchObject({ candidateReady: true, lastSequence: refreshed.result?.lastSequence })
    } finally { await page.evaluate(() => (window as Window & { clearMemoryReceiptFault?: () => void }).clearMemoryReceiptFault?.()) }
    const accept = await decide(refreshed, 'adopt', 'author-adopts-exact-independent-chapter-memory')
    expect(accept.state).toBe('awaiting_author')
    await expect(dialog).toContainText(draft.summary)
    await approve()
    const adopted = await waitForOperation(client, accept.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ currentMemoryMatches: true, confirmation: 'adopt', receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect((await status()).result).toMatchObject({ summaryState: 'verified', handoffState: 'verified', reviewState: 'pending' })
    await simulateMcpReplyLoss(page, accept.operationId!)
    expect((await waitForOperation(client, accept.operationId!, 'committed')).result).toEqual(adopted.result)
    loseResponse = true
    const lost = await generate('independent-chapter-memory-with-unknown-result')
    expect(lost.state).toBe('awaiting_author')
    await approve()
    const paused = await waitForOperation(client, lost.operationId!, 'needs_verification')
    const held = await getRun(paused.result?.runId)
    expect(held.result).toMatchObject({ candidateReady: false, runState: 'paused' })
    expect((await generate('must-not-repeat-unresolved-chapter-memory')).state).toBe('conflict')
    const abandon = await invoke(client, 'work_memory_abandon', { ...scope, runId: held.result?.runId,
      expectedLastSequence: held.result?.lastSequence, requestKey: 'author-ends-the-original-chapter-memory-run' })
    expect(abandon.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, abandon.operationId!, 'cancelled')
    expect(calls).toBe(3)
  } finally { await client.close() }
})

test('MCP enables native multi-world mode and manages its groups and connections', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const world = await createFixture(page, 'world-engine', '双潮海岸')
  const foreign = await createFixture(page, 'independent-work', '外部世界')
  const native = await page.evaluate(async ({ projectId, otherProjectId }) => {
    const worldGroupPath = '/storyforge/src/stores/world-group.ts'
    const historyPath = '/storyforge/src/stores/historical.ts'
    const { useWorldGroupStore } = await import(worldGroupPath) as typeof import('../../src/stores/world-group')
    const { useHistoricalStore } = await import(historyPath) as typeof import('../../src/stores/historical')
    const other = await useWorldGroupStore.getState().ensurePrimaryGroup(otherProjectId)
    const historyId = await useHistoricalStore.getState().addEvent({ projectId, title: '归档潮汐', era: 'custom',
      date: '潮落后', year: null, description: '第一任记录员登岸。', isHistorical: false }, projectId)
    return { other, historyId }
  }, { projectId: world.projectId, otherProjectId: foreign.projectId })
  await page.goto('./home/settings?project=' + world.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const list = (kind: 'group' | 'link') => invoke(client, 'world_structure_list', { kind })
  const submit = (requestKey: string, expectedRevision: unknown, change: object) =>
    invoke(client, 'world_structure_change', { requestKey, expectedRevision, change })
  const save = async (requestKey: string, expectedRevision: unknown, change: object) => {
    const pending = await submit(requestKey, expectedRevision, change)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await approve()
    return waitForOperation(client, pending.operationId!, 'committed')
  }
  try {
    const initial = await list('group')
    expect(initial.result).toMatchObject({ enabled: false, items: [] })
    const enabling = await submit('enable-native-multi-world', initial.result?.expectedRevision, { action: 'enable' })
    expect(enabling.state, JSON.stringify(enabling)).toBe('awaiting_author')
    await expect(dialog).toContainText('historicalTimelineEvents')
    await approve()
    const enabled = await waitForOperation(client, enabling.operationId!, 'committed')
    const [primary] = enabled.result?.itemIds as number[]
    const events = await invoke(client, 'history_list', { kind: 'event' })
    expect(events.result?.items).toMatchObject([{ itemId: native.historyId, worldGroupId: primary, name: '归档潮汐' }])
    const afterEnable = await list('group')
    expect(afterEnable.result?.items).toMatchObject([{ itemId: primary, type: 'primary', order: 0 }])
    expect(afterEnable.result?.path).toBe('/world/multiverse?project=' + world.projectId + '&module=world-overview')
    const group = await save('create-other-tide-group', afterEnable.result?.expectedRevision,
      { action: 'create-group', fields: { name: '另一侧海岸', description: '  同一种潮水，两道海岸。\n  ', type: 'parallel', entryCondition: '接受船家的邀请。' } })
    const [secondary] = group.result?.itemIds as number[]
    const updateGroup = { action: 'edit-group', itemId: secondary, fields: { powerRestriction: '  涨潮前不能驱动罗盘。\n' } }
    await save('edit-native-group-rule', group.result?.expectedRevision, updateGroup)
    const ordered = await list('group')
    const reordered = await save('reorder-native-world-groups', ordered.result?.expectedRevision,
      { action: 'reorder-groups', groupIds: [secondary, primary] })
    expect(reordered.result?.itemIds).toEqual([secondary, primary])
    expect((await list('group')).result?.items).toMatchObject([{ itemId: primary, order: 1 }, { itemId: secondary, order: 0 }])
    const noLinks = await list('link')
    const connection = { fromGroupId: primary, toGroupId: secondary, name: '潮音桥',
      linkType: 'portal', description: '  退潮时，水里有通道。\n  ', bidirectional: false }
    const foreignLink = await submit('reject-foreign-group-link', noLinks.result?.expectedRevision,
      { action: 'create-link', fields: { ...connection, toGroupId: native.other } })
    expect(foreignLink.state).toBe('not_available')
    const saved = await save('create-native-tide-link', noLinks.result?.expectedRevision,
      { action: 'create-link', fields: connection })
    const [itemId] = saved.result?.itemIds as number[]
    const change = { action: 'edit-link', itemId, fields: { fromGroupId: secondary, toGroupId: primary, bidirectional: true } }
    const stale = await submit('stale-link-endpoint', saved.result?.expectedRevision, change)
    expect(stale.state).toBe('awaiting_author')
    await expect(dialog).toContainText('另一侧海岸')
    await page.evaluate(async secondary => {
      const path = '/storyforge/src/stores/world-group.ts'
      const { useWorldGroupStore } = await import(path) as typeof import('../../src/stores/world-group')
      await useWorldGroupStore.getState().updateGroup(secondary, { name: '没有天黑的海岸' })
    }, secondary)
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const edited = await save('approve-current-link-endpoints', saved.result?.expectedRevision, change)
    const blockedWrites = await page.evaluate(async () => {
      const path = '/storyforge/src/lib/authoring/pending-edit-coordinator.ts'
      const { pendingEditDiagnosticsV1 } = await import(path) as typeof import('../../src/lib/authoring/pending-edit-coordinator')
      return pendingEditDiagnosticsV1().failedKeys
    })
    expect(blockedWrites).toEqual([])
    await simulateMcpReplyLoss(page, edited.operationId!)
    expect((await waitForOperation(client, edited.operationId!, 'committed')).result).toEqual(edited.result)
    const reading = await invoke(client, 'world_structure_read', { kind: 'link', itemId, expectedRevision: edited.result?.expectedRevision,
      requestKey: 'read-tide-link-original' })
    expect(reading.state).toBe('awaiting_author')
    await expect(dialog).toContainText('没有天黑的海岸')
    await approve()
    const disclosed = await waitForOperation(client, reading.operationId!, 'completed')
    const original = JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(original).toMatchObject({ ...connection, ...change.fields, projectId: world.projectId, ragDocumentId: expect.any(String) })
    await save('remove-tide-link', edited.result?.expectedRevision, { action: 'remove-link', itemId })
    expect((await list('link')).result?.items).toEqual([])
    expect((await list('group')).result?.items).toMatchObject([{ itemId: primary }, { itemId: secondary }])
  } finally { await client.close() }
})

test('MCP creates an AVG Work, edits its actual planning form and binds the selected immutable world', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const world = await page.evaluate(async () => {
    const path = '/storyforge/tests/helpers/current-product-world.ts'
    const { seedCurrentProductWorld } = await import(path) as typeof import('../helpers/current-product-world')
    const { scope, release } = await seedCurrentProductWorld('灯港的冻结世界')
    return { releaseId: release.id!, releaseHash: release.contentHash, label: release.label, projectId: scope.projectId, canonical: release.manifestJson }
  })
  let client = await connect(page, '授权创建新工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const confirm = async (name: string, input: object, expected: string, label: string) => {
    const pending = await invoke(client, name, input)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText(label)
    await approve()
    return waitForOperation(client, pending.operationId!, expected)
  }
  const original = (result: ToolResponse) => readMcpAttachment(client, result.result?.attachment as McpTestAttachment).then(bytes => JSON.parse(bytes.toString('utf8')))
  try {
    expect((await invoke(client, 'workspace_create', { product: 'avg', title: '灯港来信', targetWordCount: 100,
      requestKey: 'reject-unrelated-avg-creation-options' })).state).toBe('invalid_input')
    const created = await confirm('workspace_create', { product: 'avg', title: '灯港来信', requestKey: 'create-native-avg-project-and-draft' }, 'committed', '灯港来信')
    const destination = created.result?.workspace as { projectId: number; work: { id: number; kind: string; title: string } }
    expect(destination.work).toMatchObject({ kind: 'avg', title: '灯港来信' })
    expect(created.result?.path).toBe(`/avg/vision?project=${destination.projectId}`)
    await simulateMcpReplyLoss(page, created.operationId!)
    expect((await waitForOperation(client, created.operationId!, 'committed')).result).toEqual(created.result)
    await client.close()
    await page.goto('./home/settings?project=' + destination.projectId)
    client = await connect(page, '授权操作当前工作区')
    const get = () => invoke(client, 'avg_authoring_get')
    const first = await get()
    expect(first.result).toMatchObject({ draftId: created.result?.draftId, title: '灯港来信', revision: 0, worldReleaseId: null, productionId: null })
    expect(first.result).not.toHaveProperty('settings')
    const read = (row: ToolResponse, requestKey: string, title: string) => confirm('avg_authoring_read',
      { expectedRevision: row.result?.expectedRevision, requestKey }, 'completed', title).then(original)
    const defaults = await read(first, 'disclose-native-avg-defaults', '灯港来信')
    expect(defaults).toMatchObject({ aspectRatio: '16:9', playerRole: '', targetPlayMinutes: 30, targetEndingCount: 2 })
    const title = '灯港来信与密封信', settings = { ...defaults, aspectRatio: '4:3', playerRole: '保管人', openingSituation: '面对一封仍未开启的信。', targetPlayMinutes: 45 }
    const edited = await confirm('avg_authoring_save', { title, settings, expectedRevision: first.result?.expectedRevision,
      requestKey: 'save-the-actual-avg-planning-form' }, 'committed', settings.openingSituation)
    expect(edited.result).toMatchObject({ title, revision: 1, worldReleaseId: null, snapshotId: expect.any(Number) })
    expect(await read(edited, 'disclose-saved-original-avg-form', title)).toEqual(settings)
    expect((await invoke(client, 'avg_authoring_save', { title, settings, expectedRevision: first.result?.expectedRevision,
      requestKey: 'reject-stale-avg-form-revision' })).state).toBe('conflict')
    const choices = await confirm('avg_authoring_world_choices', { expectedRevision: edited.result?.expectedRevision, requestKey: 'disclose-real-avg-world-choices' },
      'completed', world.label).then(original)
    expect(choices).toEqual(expect.arrayContaining([expect.objectContaining({ id: world.releaseId, hash: world.releaseHash, purposeAllowed: true })]))
    const select = { expectedRevision: edited.result?.expectedRevision, releaseId: world.releaseId, releaseHash: world.releaseHash }
    expect((await invoke(client, 'avg_authoring_world_select', { ...select, releaseHash: '0'.repeat(64), requestKey: 'reject-wrong-avg-world-hash' })).state).toBe('not_available')
    const nativeWorld = () => page.evaluate(async ({ projectId, releaseId }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const source = await db.worldReleases.get(releaseId)
      return { sourceManifest: source?.manifestJson, local: (await db.worldReleases.where('projectId').equals(projectId).toArray()).map(row => ({ id: row.id, contentHash: row.contentHash })),
        productionCount: await db.productProductions.where('projectId').equals(projectId).count() }
    }, { projectId: destination.projectId, releaseId: world.releaseId })
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const fail = (patch: Record<string, unknown>) => { if (Object.hasOwn(patch, 'authorEditReceipt')) throw Error('MCP QA interrupted the AVG world-selection receipt') }
      db.snapshots.hook('updating', fail)
      ;(window as Window & { clearAvgWorldFault?: () => void }).clearAvgWorldFault = () => db.snapshots.hook('updating').unsubscribe(fail)
    })
    try {
      await confirm('avg_authoring_world_select', { ...select, requestKey: 'interrupt-avg-world-selection-at-receipt' }, 'needs_verification', world.label)
      expect((await get()).result).toMatchObject({ expectedRevision: edited.result?.expectedRevision, revision: 1, worldReleaseId: null })
      expect((await nativeWorld()).local).toEqual([])
    } finally { await page.evaluate(() => (window as Window & { clearAvgWorldFault?: () => void }).clearAvgWorldFault?.()) }
    const selected = await confirm('avg_authoring_world_select', { ...select, requestKey: 'select-exact-avg-source-world' }, 'committed', world.label)
    expect(selected.result).toMatchObject({ revision: 2, worldReleaseHash: world.releaseHash, sourcePurposeHash: expect.stringMatching(/^[a-f0-9]{64}$/), productionId: null })
    expect(selected.result?.worldReleaseId).not.toBe(world.releaseId)
    expect(await nativeWorld()).toEqual({ sourceManifest: world.canonical, local: [{ id: selected.result?.worldReleaseId, contentHash: world.releaseHash }], productionCount: 0 })
    await simulateMcpReplyLoss(page, edited.operationId!)
    expect((await waitForOperation(client, edited.operationId!, 'committed')).result).toEqual(edited.result)
    await simulateMcpReplyLoss(page, selected.operationId!)
    expect((await waitForOperation(client, selected.operationId!, 'committed')).result).toEqual(selected.result)
  } finally { await client.close() }
})

test('MCP imports AVG media, plays the native workbench and saves the verified local prototype', async ({ page }) => {
  test.setTimeout(190_000)
  await openHome(page)
  const { scope, releaseId, releaseHash, releaseLabel, imageBytes, audioBytes } = await page.evaluate(async () => {
    const draftPath = '/storyforge/src/lib/avg/draft-service.ts', worldPath = '/storyforge/src/lib/world-engine/mist-harbor-preset.ts'
    const dbPath = '/storyforge/src/lib/db/schema.ts'
    const { createAvgDraftV1 } = await import(draftPath) as typeof import('../../src/lib/avg/draft-service')
    const { createMistHarborWorld } = await import(worldPath) as typeof import('../../src/lib/world-engine/mist-harbor-preset')
    const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
    const audioPath = '/storyforge/tests/helpers/avg-reading-fixture.ts'
    const { avgReadingAudioFixture } = await import(audioPath) as typeof import('../helpers/avg-reading-fixture')
    const { scope } = await createAvgDraftV1('联合工作台原生作者')
    const { worldReleaseId } = await createMistHarborWorld()
    const release = (await db.worldReleases.get(worldReleaseId))!
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 18
    const context = canvas.getContext('2d')!
    context.fillStyle = '#18213b'
    context.fillRect(0, 0, 32, 18)
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('canvas PNG failed')), 'image/png'))
    const { data: wav } = await avgReadingAudioFixture(850)
    return { scope, releaseId: release.id!, releaseHash: release.contentHash, releaseLabel: release.label,
      imageBytes: Array.from(new Uint8Array(await png.arrayBuffer())), audioBytes: Array.from(new Uint8Array(wav)) }
  })
  await page.goto(`./home/settings?project=${scope.projectId}`)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const confirm = async (name: string, row: ToolResponse, requestKey: string, terminal: string, label: string, payload?: object) => {
    const pending = await invoke(client, name, { expectedRevision: row.result?.expectedRevision, requestKey, ...payload })
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText(label)
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    return waitForOperation(client, pending.operationId!, terminal)
  }
  const get = () => invoke(client, 'avg_authoring_get')
  const read = async (row: ToolResponse, requestKey: string) => {
    const original = await confirm('avg_authoring_editor_read', row, requestKey, 'completed', '联合工作台原生作者')
    const attachment = original.result?.attachment as McpTestAttachment
    const bytes = await readMcpAttachment(client, attachment)
    await invoke(client, 'attachment_release', { attachmentId: attachment.id })
    expect(original.result?.hash).toBe(createHash('sha256').update(bytes).digest('hex'))
    return { persisted: original.result?.persisted, configuration: JSON.parse(bytes.toString()) as import('../../src/lib/avg/author-workspace-contract').AvgAuthorWorkspaceV1 }
  }
  try {
    const initial = await get()
    const baseline = await read(initial, 'disclose-native-avg-calibration-default')
    expect(baseline).toMatchObject({ persisted: false, configuration: { systemPlan: { key: 'avg.author.envelope' } } })
    expect((await get()).result).toEqual(initial.result)
    const preset = await confirm('avg_authoring_editor_save', initial, 'save-native-linear-avg-preset', 'committed', 'avg.author.lights',
      { source: { kind: 'preset', preset: 'linear' } })
    expect(preset.result).toMatchObject({ revision: 1, productionId: null, editorHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const savedPreset = await read(preset, 'disclose-saved-linear-avg-workspace')
    expect(savedPreset).toMatchObject({ persisted: true, configuration: { systemPlan: { key: 'avg.author.lights' } } })
    const rawMedia = async (attachment: McpTestAttachment) => {
      const bytes = await readMcpAttachment(client, attachment)
      await invoke(client, 'attachment_release', { attachmentId: attachment.id })
      return bytes
    }
    const importMedia = async (name: string, fileName: string, mimeType: string, kind: 'background' | 'sfx', expectedBytes: number[]) => {
      const buffer = Buffer.from(expectedBytes)
      const expectedSha256 = createHash('sha256').update(buffer).digest('hex')
      const license = '原创工程夹具，可随测试作品播放'
      const pending = await invoke(client, 'avg_authoring_media_import', { name, kind, license, expectedSha256,
        expectedRevision: preset.result?.expectedRevision, requestKey: `upload-original-avg-${kind}` })
      expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
      await expect(dialog).toContainText(license)
      const approval = dialog.getByRole('button', { name: '确认导入', exact: true })
      await expect(approval).toBeDisabled()
      const picker = dialog.getByLabel('选择 MCP AVG 作者素材', { exact: true })
      if (kind === 'background') {
        await picker.setInputFiles({ name: '伪造格式.png', mimeType, buffer: Buffer.from('not a PNG') })
        await expect(dialog.getByRole('alert')).toContainText('supported original format')
        await expect(approval).toBeDisabled()
      }
      await picker.setInputFiles({ name: fileName, mimeType, buffer })
      await expect(approval).toBeEnabled()
      await approval.click()
      const stored = await waitForOperation(client, pending.operationId!, 'committed')
      const asset = stored.result?.asset as import('../../src/lib/types').FrozenRuntimeMediaAssetV2
      expect(asset).toMatchObject({ kind, name, mimeType, license, blobContentHash: expectedSha256, byteSize: buffer.byteLength, source: 'author-upload' })
      await simulateMcpReplyLoss(page, pending.operationId!)
      expect((await waitForOperation(client, pending.operationId!, 'committed')).result).toEqual(stored.result)
      const read = await invoke(client, 'avg_authoring_media_read', { assetKey: asset.assetKey, assetHash: expectedSha256, requestKey: `read-original-avg-${kind}` })
      expect(read.state, JSON.stringify(read)).toBe('awaiting_author')
      await expect(dialog).toContainText(name)
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const original = await waitForOperation(client, read.operationId!, 'completed')
      expect(await rawMedia(original.result?.attachment as McpTestAttachment)).toEqual(buffer)
      return asset
    }
    const image = await importMedia('灯室原创底图', 'lamp-stage.png', 'image/png', 'background', imageBytes)
    expect(image).toMatchObject({ width: 32, height: 18 })
    const audio = await importMedia('灯声校准原件', 'lamp-effect.wav', 'audio/wav', 'sfx', audioBytes)
    expect(audio.durationMs).toBeGreaterThanOrEqual(849)
    expect(audio.durationMs).toBeLessThanOrEqual(851)
    expect((await invoke(client, 'avg_authoring_media_list')).result?.items).toEqual(expect.arrayContaining([{ asset: image, createdAt: expect.any(Number) },
      { asset: audio, createdAt: expect.any(Number) }]))
    const configuration = savedPreset.configuration
    configuration.systemPlan.title = '选灯机关'
    configuration.scripts[0].lines[0].text = '真稿里的灯照到旧表盘。'
    configuration.presentation.aspectRatio = '4:3'
    configuration.presentation.stage.assets.push(image)
    configuration.presentation.stage.cues.push({ cueKey: 'lamp.original.background', beatKey: 'line.dark', type: 'set-background',
      assetKey: image.assetKey, phase: 'before', durationMs: 0, order: 2, easing: 'linear' })
    const source = { kind: 'configuration', configuration }
    expect((await invoke(client, 'avg_authoring_editor_save', { expectedRevision: preset.result?.expectedRevision,
      requestKey: 'reject-unregistered-avg-stage-program', source: { ...source, configuration: { ...configuration, arbitraryScript: 'not-a-native-field' } } })).state).toBe('invalid_input')
    const edited = await confirm('avg_authoring_editor_save', preset, 'save-reviewed-native-avg-system-dialogue-and-stage', 'committed', '真稿里的灯照到旧表盘。', { source })
    expect(edited.result).toMatchObject({ revision: 2, productionId: null })
    const normalized = await page.evaluate(async configuration => {
      const path = '/storyforge/src/lib/avg/author-workspace-contract.ts'
      const { parseAvgAuthorWorkspaceV1 } = await import(path) as typeof import('../../src/lib/avg/author-workspace-contract')
      return parseAvgAuthorWorkspaceV1(configuration)
    }, configuration)
    expect((await read(edited, 'disclose-actual-avg-edited-workbench')).configuration).toEqual(normalized)
    expect((await invoke(client, 'avg_authoring_editor_save', { expectedRevision: preset.result?.expectedRevision,
      requestKey: 'reject-overwriting-newer-avg-workspace', source })).state).toBe('conflict')
    await simulateMcpReplyLoss(page, edited.operationId!)
    expect((await waitForOperation(client, edited.operationId!, 'committed')).result).toEqual(edited.result)
    expect((await invoke(client, 'avg_authoring_assembly_prepare', { expectedRevision: edited.result?.expectedRevision,
      requestKey: 'reject-avg-assembly-draft-without-a-frozen-world' })).state).toBe('conflict')
    const selected = await confirm('avg_authoring_world_select', edited, 'select-assembly-source-world', 'committed', releaseLabel, { releaseId, releaseHash })
    const preparation = (requestKey: string, terminal: string) => confirm('avg_authoring_assembly_prepare', selected, requestKey, terminal, '灯光关闭')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const fail = (patch: Record<string, unknown>) => { if (Object.hasOwn(patch, 'productionId')) throw Error('MCP QA interrupted AVG Brief attachment') }
      db.avgAuthoringDrafts.hook('updating', fail)
      ;(window as Window & { clearAvgPrepFault?: () => void }).clearAvgPrepFault = () => db.avgAuthoringDrafts.hook('updating').unsubscribe(fail)
    })
    let pendingProductionId: unknown
    try {
      await preparation('interrupt-exact-avg-brief-draft-attachment', 'needs_verification')
      expect((await get()).result).toMatchObject({ expectedRevision: selected.result?.expectedRevision, productionId: null })
      const productions = await invoke(client, 'product_production_list')
      const intent = productions.result?.productions as Record<string, unknown>[]
      expect(intent).toEqual([expect.objectContaining({ state: 'consulting', briefRevision: null, buildNumber: null })])
      pendingProductionId = intent[0].productionId
    } finally { await page.evaluate(() => (window as Window & { clearAvgPrepFault?: () => void }).clearAvgPrepFault?.()) }
    const prepared = await preparation('prepare-real-avg-workbench-brief-and-reuse-intent', 'committed')
    expect(prepared.result).toMatchObject({ productionId: pendingProductionId, briefRevision: 1, sourceWorldHash: releaseHash, sourcePlanHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    const production = await invoke(client, 'product_production_get', { productionId: pendingProductionId })
    expect(production.result).toMatchObject({ state: 'brief-ready', brief: { state: 'draft', briefHash: prepared.result?.briefHash, sourcePlanHash: prepared.result?.sourcePlanHash }, build: null })
    expect((await get()).result).toMatchObject({ productionId: pendingProductionId, editorHash: edited.result?.editorHash })
    await simulateMcpReplyLoss(page, prepared.operationId!)
    expect((await waitForOperation(client, prepared.operationId!, 'committed')).result).toEqual(prepared.result)
    const briefIdentity = { productionId: pendingProductionId, briefRevision: prepared.result?.briefRevision,
      briefHash: prepared.result?.briefHash, sourcePlanHash: prepared.result?.sourcePlanHash }
    const disclose = await invoke(client, 'avg_authoring_assembly_brief_read', { ...briefIdentity, requestKey: 'disclose-native-avg-brief-and-source-plan' })
    expect(disclose.state, JSON.stringify(disclose)).toBe('awaiting_author')
    await expect(dialog).toContainText(String(briefIdentity.briefHash))
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const originalBrief = await waitForOperation(client, disclose.operationId!, 'completed')
    expect(JSON.parse((await readMcpAttachment(client, originalBrief.result?.attachment as McpTestAttachment)).toString())).toMatchObject({
      brief: { avgAssembly: { sceneKeys: ['dark', 'light'] } },
      sourcePlan: { worldReference: { releaseHash }, planHash: briefIdentity.sourcePlanHash },
    })
    const ready = await get()
    const start = { productionId: pendingProductionId, expectedStateRevision: production.result?.stateRevision,
      briefHash: briefIdentity.briefHash, sourcePlanHash: briefIdentity.sourcePlanHash }
    expect((await invoke(client, 'avg_authoring_assembly_start', { ...start, sourcePlanHash: '0'.repeat(64),
      expectedRevision: ready.result?.expectedRevision, requestKey: 'reject-mismatched-avg-start-source-plan' })).state).toBe('conflict')
    const started = await confirm('avg_authoring_assembly_start', ready, 'explicitly-start-verified-avg-workbench-plan', 'committed', '灯光关闭', start)
    expect(started.result).toMatchObject({ productionId: pendingProductionId, buildId: expect.any(Number), verifiedBriefHash: briefIdentity.briefHash,
      sourcePlanHash: String(briefIdentity.sourcePlanHash), currentPlanHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect((await invoke(client, 'product_production_get', { productionId: pendingProductionId })).result).toMatchObject({
      state: 'producing', build: { buildId: started.result?.buildId, previewHash: null }, artifactCount: 0,
    })
    await simulateMcpReplyLoss(page, started.operationId!)
    expect((await waitForOperation(client, started.operationId!, 'committed')).result).toEqual(started.result)
    const build = { productionId: pendingProductionId, buildId: started.result?.buildId }
    const inputs = () => invoke(client, 'avg_authoring_assembly_inputs', build)
    const confirmBuild = async (name: string, payload: object, expected: string) => {
      const pending = await invoke(client, name, payload)
      expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
      await expect(dialog).toContainText('我确认此次制作使用有权使用的规则、对白与演出。')
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      return waitForOperation(client, pending.operationId!, expected)
    }
    const candidates = ['avg.system.plan', 'avg.content.scene-script.dark', 'avg.content.scene-script.light', 'avg.author.stage']
    expect((await inputs()).result?.inputs).toEqual(expect.arrayContaining(candidates.map(artifactKey => ({ artifactKey, pending: null, accepted: null }))))
    const assembleInput = async () => {
      const head = await inputs()
      return { ...build, expectedBuildRevision: head.result?.buildRevision, planHash: head.result?.planHash }
    }
    expect((await invoke(client, 'avg_authoring_assembly_compile', { ...await assembleInput(), requestKey: 'reject-unadopted-avg-inputs-before-compilation' })).state).toBe('conflict')
    for (const artifactKey of candidates) {
      const head = await inputs()
      const creation = { ...build, expectedRevision: ready.result?.expectedRevision, expectedBuildRevision: head.result?.buildRevision,
        controlEpoch: head.result?.controlEpoch, artifactKey, declaration: '我确认此次制作使用有权使用的规则、对白与演出。' }
      const candidate = await confirmBuild('avg_authoring_assembly_input_stage', { ...creation, requestKey: `stage-${artifactKey}-from-current-avg-draft` }, 'candidate_ready')
      expect(candidate.result).toMatchObject({ buildId: build.buildId, artifactKey, version: 1, candidateHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
      expect((await inputs()).result?.inputs).toEqual(expect.arrayContaining([expect.objectContaining({ artifactKey, accepted: null,
        pending: expect.objectContaining({ candidateHash: candidate.result?.candidateHash }) })]))
      const coordinate = { ...build, artifactKey, candidateHash: candidate.result?.candidateHash, version: candidate.result?.version }
      const disclose = await confirmBuild('avg_authoring_assembly_candidate_read', { ...coordinate, requestKey: `read-exact-${artifactKey}-candidate` }, 'completed')
      const attachment = disclose.result?.attachment as McpTestAttachment
      const original = await readMcpAttachment(client, attachment)
      await invoke(client, 'attachment_release', { attachmentId: attachment.id })
      expect(createHash('sha256').update(original).digest('hex')).toBe(candidate.result?.contentHash)
      if (artifactKey === 'avg.content.scene-script.dark') expect(JSON.parse(original.toString()).lines[0].text).toBe('真稿里的灯照到旧表盘。')
      const acceptance = { ...coordinate, expectedBuildRevision: head.result?.buildRevision }
      if (artifactKey === candidates[0]) {
        await simulateMcpReplyLoss(page, candidate.operationId!)
        expect((await waitForOperation(client, candidate.operationId!, 'candidate_ready')).result).toEqual(candidate.result)
        expect((await invoke(client, 'avg_authoring_assembly_candidate_adopt', { ...acceptance, candidateHash: '0'.repeat(64),
          requestKey: 'reject-incorrect-avg-system-adoption-hash' })).state).toBe('conflict')
        await page.evaluate(async id => {
          const path = '/storyforge/src/lib/db/schema.ts'
          const { db } = await import(path) as typeof import('../../src/lib/db/schema')
          const fail = (_changes: Record<string, unknown>, rowId: number) => { if (rowId === id) throw Error('MCP QA interrupted the original AVG adoption') }
          db.productBuilds.hook('updating', fail)
          ;(window as Window & { clearAvgAdoptionFault?: () => void }).clearAvgAdoptionFault = () => db.productBuilds.hook('updating').unsubscribe(fail)
        }, build.buildId)
        try {
          await confirmBuild('avg_authoring_assembly_candidate_adopt', { ...acceptance, requestKey: 'interrupt-avg-system-at-original-build-adoption' }, 'needs_verification')
          expect((await inputs()).result?.inputs).toEqual(expect.arrayContaining([expect.objectContaining({ artifactKey, accepted: null,
            pending: expect.objectContaining({ candidateHash: candidate.result?.candidateHash }) })]))
        } finally { await page.evaluate(() => (window as Window & { clearAvgAdoptionFault?: () => void }).clearAvgAdoptionFault?.()) }
      }
      const accepted = await confirmBuild('avg_authoring_assembly_candidate_adopt', { ...acceptance, requestKey: `adopt-exact-${artifactKey}-candidate` }, 'committed')
      expect(accepted.result).toMatchObject({ buildId: build.buildId, artifactKey, version: coordinate.version,
        candidateHash: coordinate.candidateHash, authorReceiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
      expect((await inputs()).result?.inputs).toEqual(expect.arrayContaining([expect.objectContaining({ artifactKey, pending: null,
        accepted: expect.objectContaining({ receiptHash: accepted.result?.authorReceiptHash }) })]))
      await simulateMcpReplyLoss(page, accepted.operationId!)
      expect((await waitForOperation(client, accepted.operationId!, 'committed')).result).toEqual(accepted.result)
    }
    const settle = async (tool: string, payload: object, label: string, expected: string) => {
      const operation = await invoke(client, tool, payload)
      expect(operation.state, JSON.stringify(operation)).toBe('awaiting_author')
      await expect(dialog).toContainText(label)
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      return waitForOperation(client, operation.operationId!, expected)
    }
    const compiled = await settle('avg_authoring_assembly_compile', { ...await assembleInput(), requestKey: 'compile-native-adopted-avg-inputs' }, '已采用的输入项 4', 'committed')
    expect(compiled.result).toMatchObject({ buildId: build.buildId, previewHash: expect.stringMatching(/^[a-f0-9]{64}$/),
      packageHash: expect.stringMatching(/^[a-f0-9]{64}$/), terminalReceiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, compiled.operationId!)
    expect((await waitForOperation(client, compiled.operationId!, 'committed')).result).toEqual(compiled.result)
    const nativePreview = { ...build, previewHash: compiled.result?.previewHash }
    expect((await invoke(client, 'avg_authoring_assembly_preview_play', { ...nativePreview, previewHash: '0'.repeat(64),
      requestKey: 'reject-unrelated-frozen-avg-preview' })).state).toBe('not_available')
    const preview = await settle('avg_authoring_assembly_preview_read', { ...nativePreview, requestKey: 'disclose-original-compiled-avg-preview' },
      String(nativePreview.previewHash), 'completed')
    const manifest = JSON.parse((await readMcpAttachment(client, preview.result?.attachment as McpTestAttachment)).toString())
    expect(manifest).toMatchObject({ previewHash: nativePreview.previewHash, packageHash: compiled.result?.packageHash, runtimePackage: { productType: 'avg' } })
    expect(JSON.stringify(manifest.runtimePackage)).toContain('真稿里的灯照到旧表盘。')
    const played = await settle('avg_authoring_assembly_preview_play', { ...nativePreview, requestKey: 'play-compiled-native-avg-preview' },
      String(nativePreview.previewHash), 'committed')
    const sessionId = played.result?.sessionId
    const view = await invoke(client, 'avg_player_view', { sessionId })
    expect(view.result).toMatchObject({ runtimeSourceHash: played.result?.runtimeSourceHash, beat: { text: '真稿里的灯照到旧表盘。', canAdvance: true } })
    expect((await invoke(client, 'avg_authoring_prototype_evidence', nativePreview)).result).toMatchObject({ playthroughs: [], route: null, media: null })
    const listed = await invoke(client, 'avg_player_media_list', { sessionId })
    expect(listed.result?.assets).toEqual([expect.objectContaining({ assetKey: image.assetKey, assetHash: image.blobContentHash })])
    const visibleImage = await settle('avg_player_media_read', { sessionId, baseSequence: view.result?.baseSequence, baseStateHash: view.result?.baseStateHash,
      runtimeSourceHash: view.result?.runtimeSourceHash, assetKey: image.assetKey, assetHash: image.blobContentHash,
      requestKey: 'read-original-bound-image-from-playable-avg-build' }, image.name, 'completed')
    expect(await rawMedia(visibleImage.result?.attachment as McpTestAttachment)).toEqual(Buffer.from(imageBytes))
    const play = (head: ToolResponse, action: object, requestKey: string, label: string) => settle('avg_player_action',
      { sessionId, baseSequence: head.result?.baseSequence, baseStateHash: head.result?.baseStateHash, action, requestKey }, label, 'committed')
    const beat = await play(view, { type: 'reach-beat', beatKey: 'line.dark' }, 'advance-line-of-compiled-avg-preview', '读完并继续')
    const choice = await play(beat, { type: 'choose', choiceKey: 'switch' }, 'pick-real-native-avg-preview-branch', '打开灯光')
    expect(choice.result).toMatchObject({ scene: { key: 'light' } })
    if (!choice.result?.completed) {
      const ending = await play(choice, { type: 'reach-beat', beatKey: 'line.light' }, 'complete-the-actual-avg-prototype-ending', '读完并继续')
      expect(ending.result?.completed).toBe(true)
    }
    await simulateMcpReplyLoss(page, played.operationId!)
    expect((await waitForOperation(client, played.operationId!, 'committed')).result).toEqual(played.result)
    const review = await invoke(client, 'avg_authoring_prototype_evidence', nativePreview)
    const [finished] = review.result?.playthroughs as Array<{ sessionId: number; endingKey: string; eventStreamHash: string }>
    expect(finished).toMatchObject({ sessionId, endingKey: expect.any(String) })
    expect((await invoke(client, 'avg_authoring_prototype_route_confirm', { ...nativePreview, sessionId,
      eventStreamHash: '0'.repeat(64), requestKey: 'reject-non-original-completed-avg-route' })).state).toBe('conflict')
    const route = await settle('avg_authoring_prototype_route_confirm', { ...nativePreview, sessionId, eventStreamHash: finished.eventStreamHash,
      requestKey: 'confirm-exact-completed-native-avg-route' }, finished.endingKey, 'committed')
    expect(route.result).toMatchObject({ status: 'passed', endingKey: finished.endingKey, receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, route.operationId!)
    expect((await waitForOperation(client, route.operationId!, 'committed')).result).toEqual(route.result)
    expect((await invoke(client, 'product_production_release_preview', build)).state).toBe('conflict')
    const measured = await settle('avg_authoring_prototype_media_verify', { ...nativePreview, requestKey: 'actually-decode-all-frozen-native-avg-prototype-media' },
      '需实际解码的冻结媒资 1', 'committed')
    expect(measured.result).toMatchObject({ status: 'passed', assetCount: 1, failures: [], receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, measured.operationId!)
    expect((await waitForOperation(client, measured.operationId!, 'committed')).result).toEqual(measured.result)
    const releasePreview = await invoke(client, 'product_production_release_preview', build)
    expect(releasePreview.state, JSON.stringify(releasePreview)).toBe('available')
    const label = '灯室本地原型'
    const released = await settle('product_production_publish', { ...build, adoptionIntentHash: releasePreview.result?.adoptionIntentHash,
      expectedPackageHash: compiled.result?.packageHash, label, requestKey: 'save-the-verified-native-avg-prototype' }, label, 'committed')
    expect(released.result).toMatchObject({ buildId: build.buildId, packageHash: compiled.result?.packageHash, productType: 'avg', label })
    const release = { releaseId: released.result?.releaseId, releaseHash: released.result?.releaseHash }
    expect((await invoke(client, 'product_release_list', { productType: 'avg' })).result?.releases).toEqual([expect.objectContaining({ ...release, canExport: false })])
    expect((await invoke(client, 'product_release_export', { ...release, requestKey: 'reject-community-bundle-for-local-avg-prototype' })).state).toBe('not_available')
    const exportFile = await settle('project_export_backup', { requestKey: 'export-original-native-avg-prototype-backup' }, '导出完整项目备份', 'completed')
    const backup = JSON.parse((await rawMedia(exportFile.result?.attachment as McpTestAttachment)).toString())
    expect(backup.productReleases).toEqual([expect.objectContaining({ label, contentHash: release.releaseHash })])
    const nativeRelease = backup.productReleases[0]
    expect(backup.productMediaAssets.filter((asset: { _productReleaseExportId: number }) => asset._productReleaseExportId === nativeRelease._exportId))
      .toEqual([expect.objectContaining({ assetKey: image.assetKey, contentHash: image.blobContentHash })])
    expect(backup.mediaBlobObjects).toEqual(expect.arrayContaining([expect.objectContaining({ contentHash: image.blobContentHash }), expect.objectContaining({ contentHash: audio.blobContentHash })]))
    const installed = await settle('product_runtime_create', { ...release, title: '灯室正式原型新档', requestKey: 'create-native-avg-release-playback' },
      '灯室正式原型新档', 'committed')
    expect(installed.result).toMatchObject({ source: { releaseId: release.releaseId }, runtimeSourceHash: compiled.result?.packageHash })
    expect(installed.result?.sessionId).not.toBe(sessionId)
    expect((await invoke(client, 'avg_player_view', { sessionId: installed.result?.sessionId })).result).toMatchObject({ beat: { text: '真稿里的灯照到旧表盘。' } })
    await page.goto(`./avg/production?project=${scope.projectId}&work=${scope.workId}&assembly=1`)
    await page.getByText('高级配置：完整规则、脚本与演出', { exact: true }).click()
    await expect(page.getByRole('textbox', { name: '高级组装配置' })).toHaveValue(/真稿里的灯照到旧表盘。/)
  } finally { await client.close() }
})

test('MCP uses native AVG evidence and recovers the original historical player result', async ({ page }) => {
  test.setTimeout(170_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const nativePath = '/storyforge/tests/helpers/avg-native-fixture.ts', inventoryPath = '/storyforge/tests/helpers/avg-inventory-fixture.ts'
    const mediaPath = '/storyforge/tests/helpers/avg-inventory-media-fixture.ts'
    const runtimePath = '/storyforge/src/lib/product/runtime-instances.ts'
    const { seedAvgNativePreview } = await import(nativePath) as typeof import('../helpers/avg-native-fixture')
    const { avgInventoryFixture } = await import(inventoryPath) as typeof import('../helpers/avg-inventory-fixture')
    const { avgInventoryMediaFixture } = await import(mediaPath) as typeof import('../helpers/avg-inventory-media-fixture')
    const { createProductRuntimeInstance } = await import(runtimePath) as typeof import('../../src/lib/product/runtime-instances')
    const media = await avgInventoryMediaFixture()
    const createSave = async (title: string) => {
      const plan = avgInventoryFixture()
      plan.inventory.items[0].iconAssetKey = 'ui.envelope'
      plan.inventory.items[0].variants[0].iconAssetKey = 'ui.envelope'
      plan.inventory.items[0].variants[0].detailAssetKey = 'cg.seal-detail'
      const native = await seedAvgNativePreview(plan, media)
      const save = await createProductRuntimeInstance({ scope: native.scope, kind: 'avg', title,
        productSource: { kind: 'build', productBuildId: native.buildId, expectedPreviewHash: native.preview.previewHash } })
      return { projectId: native.scope.projectId, sessionId: save.id! }
    }
    return { own: await createSave('证物原生 AVG'), other: await createSave('另一作品的 AVG'),
      originals: media.map(({ asset, data }) => ({ assetKey: asset.assetKey, assetHash: asset.blobContentHash, raw: new TextDecoder().decode(data) })) }
  })
  const { projectId, sessionId } = fixture.own
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const view = () => invoke(client, 'avg_player_view', { sessionId })
  const head = (value: ToolResponse) => ({ sessionId, baseSequence: value.result?.baseSequence, baseStateHash: value.result?.baseStateHash })
  const act = (value: ToolResponse, action: Record<string, unknown>, requestKey: string) => invoke(client, 'avg_player_action', { ...head(value), action, requestKey })
  const confirm = async (value: ToolResponse, action: Record<string, unknown>, requestKey: string, expected: string, label?: string) => {
    const pending = await act(value, action, requestKey)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    if (label) await expect(dialog).toContainText(label)
    await approve()
    return waitForOperation(client, pending.operationId!, expected)
  }
  try {
    expect((await invoke(client, 'avg_player_view', { sessionId: fixture.other.sessionId })).state).toBe('not_available')
    const initial = await view()
    expect(initial.state, JSON.stringify(initial)).toBe('available')
    expect(initial.result).toMatchObject({ title: '证物原生 AVG', beat: { key: 'line.desk' }, inventory: { entries: [
      expect.objectContaining({ name: '封好的信封', inspected: false, actions: expect.arrayContaining([expect.objectContaining({ key: 'presentLetter', enabled: false })]) }),
      expect.objectContaining({ name: '通行票', quantity: 3 }),
    ] } })
    expect(JSON.stringify(initial.result)).not.toMatch(/旧缺口|不应泄露|knowledge|feedback/)
    const [envelope, detail] = fixture.originals
    const listedMedia = await invoke(client, 'avg_player_media_list', { sessionId })
    expect(listedMedia.result).toMatchObject({ assets: [expect.objectContaining({ assetKey: envelope.assetKey, assetHash: envelope.assetHash })] })
    const mediaInput = (value: ToolResponse, asset: typeof detail) => ({ ...head(value), runtimeSourceHash: value.result?.runtimeSourceHash,
      assetKey: asset.assetKey, assetHash: asset.assetHash })
    expect((await invoke(client, 'avg_player_media_read', { ...mediaInput(initial, detail), requestKey: 'reject-hidden-frozen-avg-evidence-artwork' })).state)
      .toBe('not_available')
    expect((await act(initial, { type: 'item', actionKey: 'presentLetter' }, 'reject-avg-evidence-before-player-knows-it')).state).toBe('conflict')
    const read = await confirm(initial, { type: 'reach-beat', beatKey: 'line.desk' }, 'advance-original-avg-reading-event', 'committed')
    const inspect = { type: 'item', actionKey: 'inspectLetter' }
    await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const fail = (_patch: Record<string, unknown>, id: number) => { if (id === sessionId) throw Error('MCP QA interrupted the AVG session after inventory event insertion') }
      db.productRuntimeSessions.hook('updating', fail)
      ;(window as Window & { clearAvgInventoryFault?: () => void }).clearAvgInventoryFault = () => db.productRuntimeSessions.hook('updating').unsubscribe(fail)
    }, sessionId)
    try {
      await confirm(read, inspect, 'interrupt-avg-evidence-before-the-native-save-commits', 'needs_verification', '操作当前证物')
      expect((await view()).result).toMatchObject({ ...head(read), inventory: { entries: [expect.objectContaining({ name: '封好的信封', inspected: false }), expect.any(Object)] } })
    } finally { await page.evaluate(() => (window as Window & { clearAvgInventoryFault?: () => void }).clearAvgInventoryFault?.()) }
    const inspected = await confirm(read, inspect, 'inspect-the-frozen-avg-evidence-for-this-save', 'committed', '封好的信封')
    expect(inspected.result).toMatchObject({ eventType: 'avg.inventory.action.committed', feedback: expect.any(String), inventory: { entries: [
      expect.objectContaining({ name: '带缺口的封印信', inspected: true }), expect.objectContaining({ name: '通行票', quantity: 3 }),
    ] } })
    expect((await act(inspected, inspect, 'reject-the-already-settled-avg-evidence-action')).state).toBe('conflict')
    const disclosedDetail = await invoke(client, 'avg_player_media_read', { ...mediaInput(inspected, detail), requestKey: 'disclose-actual-frozen-avg-evidence-artwork' })
    expect(disclosedDetail.state).toBe('awaiting_author')
    await expect(dialog).toContainText('封印边缘的旧缺口')
    await approve()
    const image = await waitForOperation(client, disclosedDetail.operationId!, 'completed')
    expect((await readMcpAttachment(client, image.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(detail.raw)
    expect((await act(read, { type: 'item', actionKey: 'useToken' }, 'reject-an-avg-item-command-from-a-stale-view')).state).toBe('conflict')
    const token = await confirm(inspected, { type: 'item', actionKey: 'useToken' }, 'spend-one-real-avg-token-after-inspection', 'committed')
    expect(token.result).toMatchObject({ inventory: { entries: [expect.any(Object), expect.objectContaining({ quantity: 2 })] } })
    expect((await invoke(client, 'avg_player_media_read', { ...mediaInput(inspected, detail), requestKey: 'reject-old-avg-evidence-media-revision' })).state).toBe('conflict')
    await simulateMcpReplyLoss(page, inspected.operationId!)
    expect((await waitForOperation(client, inspected.operationId!, 'committed')).result).toEqual(inspected.result)
    const branch = await confirm(token, { type: 'choose', choiceKey: 'share' }, 'branch-after-the-native-avg-evidence-action', 'committed')
    expect(branch.result).toMatchObject({ eventType: 'narrative.choice.committed' })
    expect(Number(branch.result?.baseSequence)).toBeGreaterThan(Number(branch.result?.eventSequence))
    const archive = await invoke(client, 'avg_player_history', { ...head(branch), throughSequence: read.result?.baseSequence, requestKey: 'read-avg-history-from-the-original-past-save-head' })
    expect(archive.state).toBe('awaiting_author')
    await expect(dialog).toContainText('历史条数 1')
    await approve()
    const disclosed = await waitForOperation(client, archive.operationId!, 'completed')
    expect(JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')))
      .toMatchObject([{ kind: 'line', beatKey: 'line.desk', speaker: expect.any(String), text: initial.result?.beat && (initial.result.beat as { text: string }).text }])
  } finally { await client.close() }
})

test('MCP reads the original AVG voice clip after the native browser player actually reaches the line', async ({ page }) => {
  test.setTimeout(140_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const readingPath = '/storyforge/tests/helpers/avg-reading-fixture.ts', runtimePath = '/storyforge/src/lib/product/runtime-instances.ts'
    const { seedAvgReadingPreview, avgReadingAudioFixture } = await import(readingPath) as typeof import('../helpers/avg-reading-fixture')
    const { createProductRuntimeInstance } = await import(runtimePath) as typeof import('../../src/lib/product/runtime-instances')
    const native = await seedAvgReadingPreview({}, 1800)
    const audio = await avgReadingAudioFixture(1800)
    const save = await createProductRuntimeInstance({ scope: native.scope, kind: 'avg', title: '真实浏览器音频历史',
      productSource: { kind: 'build', productBuildId: native.buildId, expectedPreviewHash: native.preview.previewHash } })
    return { scope: native.scope, sessionId: save.id!, assetKey: audio.asset.assetKey, assetHash: audio.asset.blobContentHash, byteSize: audio.asset.byteSize }
  })
  const { sessionId, scope } = fixture
  const settings = `./home/settings?project=${scope.projectId}`
  await page.goto(settings)
  let client = await connect(page, '授权操作当前工作区')
  try {
    const first = await invoke(client, 'avg_player_view', { sessionId })
    expect(first.result).toMatchObject({ beat: { key: 'line.desk', canAdvance: false } })
    expect((await invoke(client, 'avg_player_media_list', { sessionId })).result).toMatchObject({
      assets: [expect.objectContaining({ kind: 'voice', assetKey: fixture.assetKey, assetHash: fixture.assetHash })],
    })
    expect((await invoke(client, 'avg_player_media_list', { sessionId, historyIndex: 0 })).state).toBe('not_available')
    await client.close()
    await page.goto(`./avg/play?project=${scope.projectId}&work=${scope.workId}&session=${sessionId}`)
    await expect(page.locator('.avg-dialogue p')).toHaveText('封口仍在。')
    const retry = page.getByRole('button', { name: '重试配音', exact: true })
    const audio = page.locator('audio[data-channel="voice"]')
    await expect.poll(async () => await retry.isVisible() || await audio.evaluate((element: HTMLAudioElement) => element.currentTime > 0)).toBe(true)
    if (await retry.isVisible()) await retry.click()
    const nativeReading = () => page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/product/runtime-core.ts'
      const { readProductRuntimeState } = await import(path) as typeof import('../../src/lib/product/runtime-core')
      return (await readProductRuntimeState(sessionId)).avgReading
    }, sessionId)
    await expect.poll(async () => (await nativeReading())?.current?.status).toBe('ended')
    await page.getByRole('button', { name: '继续', exact: true }).click()
    await expect(page.getByRole('button', { name: '检查封口', exact: true })).toBeVisible()
    const frozen = await nativeReading()
    expect(frozen?.history[0]).toMatchObject({ kind: 'line', index: 0, voiceOutcome: 'ended', voiceAssetKey: fixture.assetKey })
    await page.goto(settings)
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'avg_player_media_list', { sessionId })).result).toMatchObject({ assets: [] })
    const past = await invoke(client, 'avg_player_media_list', { sessionId, historyIndex: 0 })
    expect(past.result).toMatchObject({ assets: [{ assetKey: fixture.assetKey, assetHash: fixture.assetHash, byteSize: fixture.byteSize, mimeType: 'audio/wav' }] })
    const approved = await invoke(client, 'avg_player_media_read', { sessionId, historyIndex: 0, runtimeSourceHash: past.result?.runtimeSourceHash,
      baseSequence: past.result?.baseSequence, baseStateHash: past.result?.baseStateHash, assetKey: fixture.assetKey, assetHash: fixture.assetHash,
      requestKey: 'disclose-original-avg-audio-after-real-browser-playback' })
    expect(approved.state, JSON.stringify(approved)).toBe('awaiting_author')
    await page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' }).getByRole('button', { name: '确认执行', exact: true }).click()
    const disclosed = await waitForOperation(client, approved.operationId!, 'completed')
    const bytes = await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(fixture.assetHash)
    expect(bytes.subarray(0, 4).toString()).toBe('RIFF')
    expect(await nativeReading()).toEqual(frozen)
  } finally { await client.close() }
})

test('MCP resumes an independent native AVG branch after deleting its original save', async ({ page }) => {
  test.setTimeout(160_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const nativePath = '/storyforge/tests/helpers/avg-native-fixture.ts', inventoryPath = '/storyforge/tests/helpers/avg-inventory-fixture.ts'
    const runtimePath = '/storyforge/src/lib/product/runtime-instances.ts'
    const { seedAvgNativePreview } = await import(nativePath) as typeof import('../helpers/avg-native-fixture')
    const { avgInventoryFixture } = await import(inventoryPath) as typeof import('../helpers/avg-inventory-fixture')
    const { createProductRuntimeInstance } = await import(runtimePath) as typeof import('../../src/lib/product/runtime-instances')
    const native = await seedAvgNativePreview(avgInventoryFixture())
    const createSave = (title: string) => createProductRuntimeInstance({ scope: native.scope, kind: 'avg', title,
      productSource: { kind: 'build', productBuildId: native.buildId, expectedPreviewHash: native.preview.previewHash } })
    return { projectId: native.scope.projectId, sessionId: (await createSave('封印信原生存档')).id!, otherId: (await createSave('同作品的另一存档')).id! }
  })
  const { sessionId } = fixture
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const view = (id = sessionId) => invoke(client, 'avg_player_view', { sessionId: id })
  const head = (row: ToolResponse) => ({ sessionId: row.result?.sessionId, baseSequence: row.result?.baseSequence, baseStateHash: row.result?.baseStateHash })
  const confirm = async (name: string, input: object, expected: Parameters<typeof waitForOperation>[2], label: string) => {
    const pending = await invoke(client, name, input)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText(label)
    await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    return waitForOperation(client, pending.operationId!, expected)
  }
  const act = (value: ToolResponse, action: object, requestKey: string, label: string) =>
    confirm('avg_player_action', { ...head(value), action, requestKey }, 'committed', label)
  const checkpoints = (id = sessionId) => invoke(client, 'avg_player_checkpoint_list', { sessionId: id })
  const previewRemoval = () => invoke(client, 'avg_player_save_delete_preview', { sessionId })
  try {
    const initial = await view()
    const reached = await act(initial, { type: 'reach-beat', beatKey: 'line.desk' }, 'read-avg-line-before-saving-native-checkpoint', '读完并继续')
    expect((await invoke(client, 'avg_player_checkpoint_save', { ...head(initial), name: '过旧坐标', requestKey: 'reject-save-from-old-avg-head' })).state).toBe('conflict')
    const saved = await confirm('avg_player_checkpoint_save', { ...head(reached), name: '开信前的读档', requestKey: 'create-avg-native-reading-checkpoint' }, 'committed', '开信前的读档')
    expect(saved.result).toMatchObject({ sessionId, throughSequence: reached.result?.baseSequence, checkpointHash: reached.result?.baseStateHash })
    expect((await checkpoints()).result?.checkpoints).toEqual(expect.arrayContaining([expect.objectContaining(saved.result!)]))
    const spent = await act(reached, { type: 'item', actionKey: 'useToken' }, 'settle-parent-only-avg-token', '使用一枚票')
    expect(spent.result).toMatchObject({ inventory: { entries: [expect.any(Object), expect.objectContaining({ quantity: 2 })] } })
    await simulateMcpReplyLoss(page, saved.operationId!)
    expect((await waitForOperation(client, saved.operationId!, 'committed')).result).toEqual(saved.result)
    const beforeFork = await previewRemoval()
    const checkpoint = { checkpointId: saved.result?.checkpointId, checkpointHash: saved.result?.checkpointHash }
    expect((await invoke(client, 'avg_player_fork', { ...checkpoint, sessionId: fixture.otherId, title: '无权使用此检查点', requestKey: 'reject-another-avg-saves-checkpoint' })).state)
      .toBe('not_available')
    expect((await invoke(client, 'avg_player_fork', { ...checkpoint, checkpointHash: '0'.repeat(64), sessionId, title: '过期的检查点', requestKey: 'reject-avg-fork-wrong-checkpoint-hash' })).state)
      .toBe('conflict')
    const forked = await confirm('avg_player_fork', { ...checkpoint, sessionId, title: '封印信独立分支', requestKey: 'fork-native-avg-checkpoint' }, 'committed', '封印信独立分支')
    const child = Number(forked.result?.sessionId)
    expect(forked.result).toMatchObject({ parentSessionId: sessionId, parentThroughSequence: saved.result?.throughSequence, runtimeSourceHash: reached.result?.runtimeSourceHash })
    expect((await view(child)).result).toMatchObject({ title: '封印信独立分支', baseSequence: 0,
      inventory: { entries: [expect.any(Object), expect.objectContaining({ quantity: 3 })] } })
    expect((await invoke(client, 'avg_player_save_delete', { sessionId, expectedRevision: beforeFork.result?.expectedRevision, requestKey: 'reject-avg-delete-preview-before-fork' })).state)
      .toBe('conflict')
    const fresh = await previewRemoval()
    expect(fresh.result).toMatchObject({ childCount: 1 })
    const remove = (requestKey: string, expected: Parameters<typeof waitForOperation>[2]) => confirm('avg_player_save_delete',
      { sessionId, requestKey, expectedRevision: fresh.result?.expectedRevision }, expected, '保留的独立分支数 1')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const fail = (patch: Record<string, unknown>) => {
        if (Object.hasOwn(patch, 'authorEditReceipt')) throw Error('MCP QA interrupted the native AVG removal receipt')
      }
      db.snapshots.hook('updating', fail)
      ;(window as Window & { clearAvgRemovalFault?: () => void }).clearAvgRemovalFault = () => db.snapshots.hook('updating').unsubscribe(fail)
    })
    try {
      await remove('interrupt-avg-deletion-at-native-receipt', 'needs_verification')
      expect((await previewRemoval()).result).toEqual(fresh.result)
      expect((await checkpoints()).result?.checkpoints).toEqual(expect.arrayContaining([expect.objectContaining(saved.result!)]))
    } finally { await page.evaluate(() => (window as Window & { clearAvgRemovalFault?: () => void }).clearAvgRemovalFault?.()) }
    const deleted = await remove('delete-native-avg-parent-after-revision-and-backup', 'committed')
    expect(deleted.result).toMatchObject({ sessionId, detachedSessionIds: [child], snapshotId: expect.any(Number) })
    expect((await view()).state).toBe('not_available')
    expect((await view(fixture.otherId)).state).toBe('available')
    const savedChild = await view(child)
    expect(savedChild.result).toMatchObject({ baseSequence: 0, inventory: { entries: [expect.any(Object), expect.objectContaining({ quantity: 3 })] } })
    const resumed = await act(savedChild, { type: 'item', actionKey: 'inspectLetter' }, 'continue-avg-evidence-after-parent-deletion', '检查信封')
    expect(resumed.result).toMatchObject({ inventory: { entries: [expect.objectContaining({ name: '带缺口的封印信', inspected: true }), expect.any(Object)] } })
    await simulateMcpReplyLoss(page, deleted.operationId!)
    expect((await waitForOperation(client, deleted.operationId!, 'committed')).result).toEqual(deleted.result)
    await simulateMcpReplyLoss(page, forked.operationId!)
    expect((await waitForOperation(client, forked.operationId!, 'committed')).result).toEqual(forked.result)
  } finally { await client.close() }
})

test('MCP plays the native text adventure through rule outcomes, exact recovery and its original ending', async ({ page }) => {
  test.setTimeout(185_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const worldPath = '/storyforge/tests/helpers/current-product-world.ts', buildPath = '/storyforge/tests/helpers/current-product-build.ts'
    const adventurePath = '/storyforge/tests/helpers/text-adventure-v2-foundation.ts'
    const { seedCurrentProductWorld, loadCurrentProductWorldSourceCatalogV1 } = await import(worldPath) as typeof import('../helpers/current-product-world')
    const { seedCurrentProductBuild } = await import(buildPath) as typeof import('../helpers/current-product-build')
    const { createTextAdventureFoundationRuntimePackageV2 } = await import(adventurePath) as typeof import('../helpers/text-adventure-v2-foundation')
    const seed = async (title: string) => {
      const { scope, release } = await seedCurrentProductWorld(title)
      const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({ scope, worldReleaseId: release.id!, productType: 'text-adventure' })
      const worldRelease = { ...release, id: release.id! }
      const runtimePackage = createTextAdventureFoundationRuntimePackageV2({ worldRelease, sourceCatalog })
      const native = await seedCurrentProductBuild({ scope, worldRelease, runtimePackage, title, seed: 'mcp-adventure-rules-journey' })
      return { projectId: scope.projectId, sessionId: native.session.id! }
    }
    return { own: await seed('灰潮旅程'), foreign: await seed('隔离的另一份旅程') }
  })
  await page.goto('./home/settings?project=' + fixture.own.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const view = () => invoke(client, 'adventure_player_view', { sessionId: fixture.own.sessionId })
  const head = (value: ToolResponse) => ({ sessionId: fixture.own.sessionId, baseSequence: value.result?.baseSequence, baseStateHash: value.result?.baseStateHash })
  const request = (value: ToolResponse, action: object, requestKey: string) => invoke(client, 'adventure_player_action', { ...head(value), action, requestKey })
  const settle = async (state: ToolResponse, action: object, requestKey: string) => {
    const pending = await request(state, action, requestKey)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await approve()
    return waitForOperation(client, pending.operationId!, 'committed')
  }
  const act = (state: ToolResponse, actionKey: string, requestKey: string) => settle(state, { type: 'act', actionKey }, requestKey)
  const installFault = (target: 'session' | 'choice') => page.evaluate(async ({ sessionId, target }) => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    const browser = window as Window & { clearAdventureFault?: () => void }
    if (target === 'session') {
      const refuse = (_change: Record<string, unknown>, id: unknown) => {
        if (id === sessionId) throw Error('MCP QA interrupted the native Adventure session after rule events')
      }
      db.productRuntimeSessions.hook('updating', refuse)
      browser.clearAdventureFault = () => db.productRuntimeSessions.hook('updating').unsubscribe(refuse)
    } else {
      const refuse = (_id: unknown, event: { sessionId: number; type: string }) => {
        if (event.sessionId === sessionId && event.type === 'narrative.choice.committed') throw Error('MCP QA interrupted the native choice after its action')
      }
      db.productRuntimeEvents.hook('creating', refuse)
      browser.clearAdventureFault = () => db.productRuntimeEvents.hook('creating').unsubscribe(refuse)
    }
  }, { sessionId: fixture.own.sessionId, target })
  const clearFault = () => page.evaluate(() => (window as Window & { clearAdventureFault?: () => void }).clearAdventureFault?.())
  try {
    expect((await invoke(client, 'adventure_player_view', { sessionId: fixture.foreign.sessionId })).state).toBe('not_available')
    const initial = await view()
    expect(initial.state, JSON.stringify(initial)).toBe('available')
    expect(initial.result).toMatchObject({ title: '灰潮旅程', location: { key: 'location.harbor', title: '封港仓房' },
      scene: { key: 'opening' }, choices: [], player: { name: '守灯学徒' } })
    expect((await request(initial, { type: 'allocate-skill-point', abilityKey: 'ability.navigation' },
      'reject-adventure-allocation-without-skill-points')).state).toBe('conflict')
    expect((await request(initial, { type: 'act', actionKey: 'action.take.lens' }, 'reject-adventure-outside-current-location')).state).toBe('conflict')
    const interrupted = await request(initial, { type: 'act', actionKey: 'action.equip.cloak' }, 'interrupt-adventure-equipment-transaction')
    expect(interrupted.state).toBe('awaiting_author')
    await expect(dialog).toContainText('装备守灯披风')
    await installFault('session')
    try {
      await approve()
      await waitForOperation(client, interrupted.operationId!, 'needs_verification')
      expect((await view()).result).toEqual(initial.result)
    } finally { await clearFault() }
    const equipped = await act(initial, 'action.equip.cloak', 'equip-real-native-adventure-inventory-item')
    expect(equipped.result).toMatchObject({ inventory: expect.arrayContaining([expect.objectContaining({ itemKey: 'item.storm-cloak', state: 'equipped' })]),
      skills: expect.arrayContaining([expect.objectContaining({ key: 'ability.perception', value: 2, effectiveValue: 3 })]) })
    expect((await request(initial, { type: 'act', actionKey: 'action.move.marsh' }, 'reject-adventure-command-based-on-an-old-save')).state).toBe('conflict')
    const dice = await act(equipped, 'action.search.cache', 'settle-native-adventure-random-check')
    expect(dice.result).toMatchObject({ check: { expression: '1d6', difficulty: 6, dice: [expect.any(Number)], outcome: dice.result?.outcome } })
    const moved = await act(dice, 'action.move.marsh', 'move-to-native-adventure-marsh')
    const fell = await act(moved, 'action.find.route', 'record-native-adventure-failure-and-progress')
    expect(fell.result).toMatchObject({ outcome: 'failure', check: { difficulty: 99, total: 3 },
      conditions: expect.arrayContaining([expect.objectContaining({ conditionKey: 'condition.wounded' })]),
      quests: expect.arrayContaining([expect.objectContaining({ questKey: 'quest.beacon', objectives: expect.arrayContaining([
        expect.objectContaining({ objectiveKey: 'objective.route', completed: true }),
      ]) })]) })
    const tower = await act(fell, 'action.move.tower', 'move-to-native-adventure-tower')
    expect(tower.result).toMatchObject({ location: { key: 'location.tower' } })
    expect(await page.evaluate(async ({ sessionId, sequence }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.productRuntimeCheckpoints.where('sessionId').equals(sessionId).filter(row => row.throughSequence === sequence && row.name.startsWith('自动 · ')).count()
    }, { sessionId: fixture.own.sessionId, sequence: Number(tower.result?.baseSequence) })).toBe(1)
    const took = await act(tower, 'action.take.lens', 'take-native-adventure-quest-reward')
    expect(took.result).toMatchObject({ quests: expect.arrayContaining([expect.objectContaining({ questKey: 'quest.beacon', status: 'completed' })]),
      choices: [{ key: 'choice.enter-core' }] })
    const skilled = await settle(took, { type: 'allocate-skill-point', abilityKey: 'ability.navigation' }, 'spend-native-adventure-earned-skill-point')
    expect(skilled.result).toMatchObject({ eventType: 'adventure.skill-point.allocated',
      skills: expect.arrayContaining([expect.objectContaining({ key: 'ability.navigation', value: 2 })]) })
    expect((await request(skilled, { type: 'act', actionKey: 'action.move.core' }, 'reject-bypassing-the-native-adventure-choice')).state).toBe('conflict')
    const crossing = { type: 'choose', choiceKey: 'choice.enter-core' }
    const half = await request(skilled, crossing, 'interrupt-native-adventure-choice-after-action')
    expect(half.state).toBe('awaiting_author')
    await installFault('choice')
    try {
      await approve()
      await waitForOperation(client, half.operationId!, 'needs_verification')
      expect((await view()).result).toMatchObject({ location: { key: 'location.core' }, scene: { key: 'opening' } })
    } finally { await clearFault() }
    const resumed = await request(skilled, crossing, 'continue-the-exact-settled-adventure-choice')
    expect(resumed.state, JSON.stringify(resumed)).toBe('awaiting_author')
    await expect(dialog).toContainText('继续已结算行动对应的叙事选择')
    await approve()
    const core = await waitForOperation(client, resumed.operationId!, 'committed')
    expect(core.result).toMatchObject({ scene: { key: 'crossroads' }, choiceKey: 'choice.enter-core', location: { key: 'location.core' } })
    const prepared = await act(core, 'action.prepare.rescue', 'pay-the-native-adventure-rescue-rule-cost')
    const ended = await settle(prepared, { type: 'choose', choiceKey: 'choice.rescue' }, 'reach-the-native-adventure-rescue-ending')
    expect(ended.result).toMatchObject({ completed: true, ending: { key: 'ending.rescue', title: '海上归灯' }, choices: [] })
    await simulateMcpReplyLoss(page, dice.operationId!)
    expect((await waitForOperation(client, dice.operationId!, 'committed')).result).toEqual(dice.result)
    const history = async (requestKey: string, throughSequence?: number) => {
      const pending = await invoke(client, 'adventure_player_history', { ...head(ended), requestKey, throughSequence })
      expect(pending.state).toBe('awaiting_author')
      await approve()
      const result = await waitForOperation(client, pending.operationId!, 'completed')
      return JSON.parse((await readMcpAttachment(client, result.result?.attachment as McpTestAttachment)).toString('utf8'))
    }
    const archive = await history('read-the-actual-native-adventure-journal')
    expect(archive.filter((item: { actionKey: string }) => item.actionKey === 'action.move.core')).toHaveLength(1)
    expect(archive).toEqual(expect.arrayContaining([expect.objectContaining({ actionKey: 'action.find.route', outcome: 'failure',
      narrative: expect.stringContaining('划伤手臂') })]))
    expect((await history('read-earlier-native-adventure-journal', Number(equipped.result?.baseSequence))).map((item: { actionKey: string }) => item.actionKey))
      .toEqual(['action.equip.cloak'])
  } finally { await client.close() }
})

test('MCP reads the player map and frozen media, repairs a checkpoint and preserves independent adventure saves', async ({ page }) => {
  test.setTimeout(180_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const worldPath = '/storyforge/tests/helpers/current-product-world.ts', buildPath = '/storyforge/tests/helpers/current-product-build.ts'
    const adventurePath = '/storyforge/tests/helpers/text-adventure-v2-foundation.ts'
    const blobPath = '/storyforge/src/lib/product-production/media-blob-store.ts', artifactPath = '/storyforge/src/lib/product-production/artifact-store.ts'
    const { seedCurrentProductWorld, loadCurrentProductWorldSourceCatalogV1 } = await import(worldPath) as typeof import('../helpers/current-product-world')
    const { seedCurrentProductBuild } = await import(buildPath) as typeof import('../helpers/current-product-build')
    const { createTextAdventureFoundationRuntimePackageV2 } = await import(adventurePath) as typeof import('../helpers/text-adventure-v2-foundation')
    const { putMediaBlobObject } = await import(blobPath) as typeof import('../../src/lib/product-production/media-blob-store')
    const { acceptProductBuildArtifact } = await import(artifactPath) as typeof import('../../src/lib/product-production/artifact-store')
    const { scope, release } = await seedCurrentProductWorld('灰潮的冻结地图和存档')
    const worldRelease = { ...release, id: release.id! }
    const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({ scope, worldReleaseId: worldRelease.id, productType: 'text-adventure' })
    const original = createTextAdventureFoundationRuntimePackageV2({ worldRelease, sourceCatalog })
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675"><rect width="1200" height="675" fill="#10202b"/></svg>'
    const assetKey = 'asset.text-adventure.opening', artifactKey = 'media.visual.001'
    const blob = await putMediaBlobObject({ scope, data: new TextEncoder().encode(svg).buffer,
      mimeType: 'image/svg+xml', backend: 'indexeddb', sanitizedSvg: true })
    const build = await seedCurrentProductBuild({ scope, worldRelease, title: '灰潮的原始时间线',
      mediaBindings: [{ assetKey, artifactKey, blobContentHash: blob.contentHash }], runtimePackage: {
        ...original, definition: { ...original.definition, enabledCapabilities: [...original.definition.enabledCapabilities, 'presentation'] },
        presentation: { version: 1, assets: [{ assetKey, version: 1, kind: 'background', name: '原始灰潮开场', mimeType: blob.mimeType,
          byteSize: blob.byteSize, width: 1200, height: 675, durationMs: null, contentHash: blob.contentHash, blobContentHash: blob.contentHash,
          source: 'test-owned-original', license: 'CC0-1.0', altText: '灰潮', characterTag: '', sceneTag: 'opening' }],
        cues: [{ cueKey: 'cue.text-adventure.opening', beatKey: 'beat.opening.1', phase: 'before',
          type: 'set-background', assetKey, durationMs: 300, easing: 'ease-in-out', order: 0 }] },
        adventure: { ...original.adventure, media: { mode: 'key-illustrations', fallback: 'text-only', assetKeys: [assetKey] } },
      } })
    await acceptProductBuildArtifact({ scope, buildId: build.buildId, controlEpoch: 0, artifactKey, requirementKey: 'media.visual', kind: 'image',
      mediaKind: 'background', payload: { assetKey }, metadata: { altText: '灰潮' }, quality: { dimensionsVerified: true }, rights: { license: 'CC0-1.0' },
      contentHash: blob.contentHash, blobObjectId: blob.id, mimeType: blob.mimeType, byteSize: blob.byteSize, inputHash: 'a'.repeat(64) })
    return { projectId: scope.projectId, sessionId: build.session.id!, assetKey, assetHash: blob.contentHash, svg }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const { sessionId } = fixture
  const view = (id = sessionId) => invoke(client, 'adventure_player_view', { sessionId: id })
  const head = (value: ToolResponse) => ({ sessionId, baseSequence: value.result?.baseSequence, baseStateHash: value.result?.baseStateHash })
  const inspect = (checkpointId: number, id = sessionId) => invoke(client, 'adventure_player_checkpoint_inspect', { sessionId: id, checkpointId })
  const confirm = async (tool: string, input: object, expected: Parameters<typeof waitForOperation>[2] = 'committed', review?: string) => {
    const pending = await invoke(client, tool, input)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    if (review) await expect(dialog).toContainText(review)
    await approve()
    return waitForOperation(client, pending.operationId!, expected)
  }
  try {
    const initial = await view()
    expect(initial.state, JSON.stringify(initial)).toBe('available')
    const map = await invoke(client, 'adventure_player_map', { sessionId })
    expect(map.result).toMatchObject({ ...head(initial), regions: expect.any(Array) })
    expect(JSON.stringify(map.result)).toContain('未探索地点')
    expect(JSON.stringify(map.result)).toContain('location.harbor')
    expect(JSON.stringify(map.result)).toContain('action.move.marsh')
    expect(JSON.stringify(map.result)).not.toContain('location.tower')
    const media = await invoke(client, 'adventure_player_media_list', { sessionId })
    expect(media.result).toMatchObject({ ...head(initial), assets: [{ assetKey: fixture.assetKey, assetHash: fixture.assetHash, mimeType: 'image/svg+xml' }] })
    const mediaInput = { ...head(initial), runtimeSourceHash: media.result?.runtimeSourceHash, assetKey: fixture.assetKey, assetHash: fixture.assetHash }
    expect((await invoke(client, 'adventure_player_media_read', { ...mediaInput, requestKey: 'reject-wrong-frozen-illustration-digest', assetHash: '1'.repeat(64) })).state).toBe('conflict')
    const disclosed = await confirm('adventure_player_media_read', { ...mediaInput, requestKey: 'read-adventure-original-frozen-illustration' }, 'completed', '原始灰潮开场')
    expect((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(fixture.svg)
    const equipped = await confirm('adventure_player_action', { ...head(initial), action: { type: 'act', actionKey: 'action.equip.cloak' }, requestKey: 'equip-before-checkpoint' })
    expect((await invoke(client, 'adventure_player_media_read', { ...mediaInput, requestKey: 'reject-old-save-media-authorization' })).state).toBe('conflict')
    const saved = await confirm('adventure_player_checkpoint_save', { ...head(equipped), requestKey: 'save-native-adventure-equipment-checkpoint', name: '踏上沼泽前' }, 'committed', '踏上沼泽前')
    const checkpointId = Number(saved.result?.checkpointId)
    const exact = await inspect(checkpointId)
    expect(exact.result).toMatchObject({ checkpointId, throughSequence: equipped.result?.baseSequence, verified: true, recoverable: false })
    await simulateMcpReplyLoss(page, saved.operationId!)
    expect((await waitForOperation(client, saved.operationId!, 'committed')).result).toEqual(saved.result)
    const moved = await confirm('adventure_player_action', { ...head(equipped), action: { type: 'act', actionKey: 'action.move.marsh' }, requestKey: 'advance-original-adventure-beyond-checkpoint' })
    expect(moved.result).toMatchObject({ location: { key: 'location.marsh' } })
    const beforeDamage = await page.evaluate(async id => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const stored = await db.productRuntimeCheckpoints.get(id)
      if (!stored) throw Error('The original checkpoint is missing from the fixture')
      await db.productRuntimeCheckpoints.update(id, { stateJson: '{}' })
      return stored.stateJson
    }, checkpointId)
    const damaged = await inspect(checkpointId)
    expect(damaged.result).toMatchObject({ checkpointId, verified: false, recoverable: true })
    expect(damaged.result?.expectedRevision).not.toBe(exact.result?.expectedRevision)
    expect((await invoke(client, 'adventure_player_checkpoint_list', { sessionId })).result).toMatchObject({ checkpoints: [{ checkpointId, malformed: true }] })
    const repairInput = { sessionId, checkpointId, expectedRevision: damaged.result?.expectedRevision }
    expect((await invoke(client, 'adventure_player_checkpoint_repair', { ...repairInput, expectedRevision: exact.result?.expectedRevision,
      requestKey: 'reject-repair-with-wrong-damaged-revision' })).state).toBe('conflict')
    const repaired = await confirm('adventure_player_checkpoint_repair', { ...repairInput, requestKey: 'repair-original-historical-adventure-checkpoint' }, 'committed', '踏上沼泽前')
    const repairedId = Number(repaired.result?.checkpointId)
    expect(repaired.result).toMatchObject({ throughSequence: saved.result?.throughSequence, checkpointHash: saved.result?.checkpointHash })
    expect(repairedId).not.toBe(checkpointId)
    expect((await inspect(checkpointId)).result).toEqual(damaged.result)
    expect((await inspect(repairedId)).result).toMatchObject({ verified: true })
    await simulateMcpReplyLoss(page, repaired.operationId!)
    expect((await waitForOperation(client, repaired.operationId!, 'committed')).result).toEqual(repaired.result)
    const deletePreview = () => invoke(client, 'adventure_player_save_delete_preview', { sessionId })
    const beforeBranch = await deletePreview()
    const forked = await confirm('adventure_player_fork', { sessionId, title: '独立灰潮分支', requestKey: 'branch-the-reconstructed-adventure-checkpoint',
      source: { kind: 'checkpoint', checkpointId: repairedId, checkpointHash: repaired.result?.checkpointHash } }, 'committed', '独立灰潮分支')
    const child = Number(forked.result?.sessionId)
    expect((await view(child)).result).toMatchObject({ title: '独立灰潮分支', location: { key: 'location.harbor' }, baseSequence: 0,
      inventory: expect.arrayContaining([expect.objectContaining({ itemKey: 'item.storm-cloak', state: 'equipped' })]) })
    expect((await inspect(repairedId, child)).state).toBe('not_available')
    await simulateMcpReplyLoss(page, forked.operationId!)
    expect((await waitForOperation(client, forked.operationId!, 'committed')).result).toEqual(forked.result)
    expect((await invoke(client, 'adventure_player_save_delete', { sessionId, requestKey: 'reject-delete-preview-before-adventure-fork',
      expectedRevision: beforeBranch.result?.expectedRevision })).state).toBe('conflict')
    const current = await deletePreview()
    expect(current.result).toMatchObject({ childCount: 1 })
    const doDelete = (requestKey: string, expected: Parameters<typeof waitForOperation>[2]) => confirm('adventure_player_save_delete', { sessionId, requestKey,
      expectedRevision: current.result?.expectedRevision }, expected, '保留独立分支 1')
    await doDelete('preserve-save-when-the-original-backup-is-invalid', 'conflict')
    expect((await inspect(checkpointId)).result).toEqual(damaged.result)
    expect((await view()).result).toMatchObject({ location: { key: 'location.marsh' } })
    await page.evaluate(async ({ id, stateJson }) => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      await db.productRuntimeCheckpoints.update(id, { stateJson })
    }, { id: checkpointId, stateJson: beforeDamage })
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const browser = window as Window & { clearAdventureDeleteFault?: () => void }
      const fail = (changes: Record<string, unknown>) => {
        if (Object.hasOwn(changes, 'authorEditReceipt')) throw Error('MCP QA interrupted the native save removal receipt')
      }
      db.snapshots.hook('updating', fail)
      browser.clearAdventureDeleteFault = () => db.snapshots.hook('updating').unsubscribe(fail)
    })
    try {
      await doDelete('interrupt-adventure-removal-after-native-deletes', 'needs_verification')
      expect((await view()).result).toMatchObject({ location: { key: 'location.marsh' } })
      expect((await deletePreview()).result).toEqual(current.result)
      expect((await inspect(repairedId)).result).toMatchObject({ verified: true })
    } finally { await page.evaluate(() => (window as Window & { clearAdventureDeleteFault?: () => void }).clearAdventureDeleteFault?.()) }
    const deleted = await doDelete('remove-exact-parent-save-after-native-adventure-backup', 'committed')
    expect(deleted.result).toMatchObject({ sessionId, detachedSessionIds: [child], snapshotId: expect.any(Number) })
    expect((await view()).state).toBe('not_available')
    expect((await view(child)).result).toMatchObject({ location: { key: 'location.harbor' } })
    await simulateMcpReplyLoss(page, deleted.operationId!)
    expect((await waitForOperation(client, deleted.operationId!, 'committed')).result).toEqual(deleted.result)
  } finally { await client.close() }
})

test('MCP uses the native text adventure Harness for approved free-form actions and narration', async ({ page }) => {
  test.setTimeout(145_000)
  const baseUrl = 'https://native-adventure-model.invalid/v1', model = 'native-adventure-reply-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'adventure-fixture-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const worldPath = '/storyforge/tests/helpers/current-product-world.ts', buildPath = '/storyforge/tests/helpers/current-product-build.ts'
    const adventurePath = '/storyforge/tests/helpers/text-adventure-v2-foundation.ts'
    const { seedCurrentProductWorld, loadCurrentProductWorldSourceCatalogV1 } = await import(worldPath) as typeof import('../helpers/current-product-world')
    const { seedCurrentProductBuild } = await import(buildPath) as typeof import('../helpers/current-product-build')
    const { createTextAdventureFoundationRuntimePackageV2 } = await import(adventurePath) as typeof import('../helpers/text-adventure-v2-foundation')
    const createSave = async (title: string) => {
      const { scope, release } = await seedCurrentProductWorld(title)
      const worldRelease = { ...release, id: release.id! }
      const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({ scope, worldReleaseId: release.id!, productType: 'text-adventure' })
      const native = await seedCurrentProductBuild({ scope, worldRelease, title,
        runtimePackage: createTextAdventureFoundationRuntimePackageV2({ worldRelease, sourceCatalog }) })
      return { projectId: scope.projectId, sessionId: native.session.id! }
    }
    return { own: await createSave('灰潮自由输入'), foreign: await createSave('另一位作者的灰潮存档') }
  })
  const intentRaw = '  ' + JSON.stringify({ kind: 'adventure-intent', actionKey: 'action.equip.cloak', rationale: '在出发前穿好守灯披风。', requiresConfirmation: true }) + '\n'
  const invalidRaw = '错误的原答 e\u0301\r\n'
  let calls = 0, evidence = 0
  let narrationRaw: string
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    const turn = calls++
    if (turn === 3) return route.abort('connectionreset')
    const content = turn === 0 ? intentRaw : turn === 1
      ? (narrationRaw = JSON.stringify({ kind: 'adventure-result', narrative: '披风压住衣领，耳畔的风声低了。', evidenceEventSequences: [evidence] }))
      : invalidRaw
    if (turn === 0) expect(JSON.stringify(request.messages)).toContain('我想穿上守灯披风')
    if (turn === 1) expect(JSON.stringify(request.messages)).toContain('action.equip.cloak')
    return route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 280, completion_tokens: 56, total_tokens: 336 } } })
  })
  const { sessionId, projectId } = fixture.own
  await page.goto('./home/settings?project=' + projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const view = () => invoke(client, 'adventure_player_view', { sessionId })
  const get = (runId: unknown) => invoke(client, 'adventure_player_model_get', { sessionId, runId })
  const head = (value: ToolResponse) => ({ sessionId, baseSequence: value.result?.baseSequence, baseStateHash: value.result?.baseStateHash })
  const run = (value: ToolResponse) => ({ sessionId, runId: value.result?.runId, expectedLastSequence: value.result?.lastSequence })
  const candidate = (value: ToolResponse) => ({ ...run(value), candidateHash: value.result?.candidateHash })
  const confirm = async (tool: string, input: Record<string, unknown>, state: string, label?: string) => {
    const pending = await invoke(client, tool, input)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    if (label) await expect(dialog).toContainText(label)
    await approve()
    return waitForOperation(client, pending.operationId!, state)
  }
  const raw = async (value: ToolResponse, requestKey: string) => {
    const responseHash = (value.result?.responseHashes as string[])[0]
    const result = await confirm('adventure_player_model_response_read', { ...run(value), responseHash, requestKey }, 'completed')
    return (await readMcpAttachment(client, result.result?.attachment as McpTestAttachment)).toString('utf8')
  }
  try {
    const initial = await view()
    expect((await invoke(client, 'adventure_player_model_list', { sessionId: fixture.foreign.sessionId })).state).toBe('not_available')
    expect((await invoke(client, 'adventure_player_model_start', { ...head(initial), task: { type: 'narration' },
      requestKey: 'reject-adventure-narration-when-no-action-exists' })).state).toBe('conflict')
    const pending = await invoke(client, 'adventure_player_model_start', { ...head(initial), task: { type: 'intent', text: '我想穿上守灯披风' },
      requestKey: 'generate-native-adventure-intent' })
    expect(pending.state).toBe('awaiting_author')
    await expect(dialog).toContainText('我想穿上守灯披风')
    await expect(dialog).toContainText(model)
    expect(calls).toBe(0)
    await approve()
    const intent = await waitForOperation(client, pending.operationId!, 'candidate_ready')
    expect(intent.result).toMatchObject({ task: 'intent', status: 'awaiting_confirmation', baseSequence: initial.result?.baseSequence,
      candidateHash: expect.stringMatching(/^[a-f0-9]{64}$/), responseHashes: [expect.any(String)] })
    expect((await view()).result).toEqual(initial.result)
    expect(await raw(intent, 'disclose-original-native-adventure-intent-response')).toBe(intentRaw)
    const parsed = await confirm('adventure_player_model_candidate_read', { ...candidate(intent), requestKey: 'disclose-exact-native-adventure-intent' }, 'completed', '在出发前穿好守灯披风。')
    expect(parsed.result).toMatchObject({ kind: 'adventure-intent-candidate', actionKey: 'action.equip.cloak' })
    expect((await invoke(client, 'adventure_player_model_decide', { ...candidate(intent), candidateHash: '0'.repeat(64), decision: 'adopt',
      requestKey: 'reject-wrong-adventure-candidate-hash' })).state).toBe('conflict')
    await page.evaluate(async runId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const fail = (_id: unknown, event: { runId: number; type: string }) => {
        if (event.runId === runId && event.type === 'runtime.candidate.adopted') throw Error('MCP QA interrupted native adventure adoption after the rule action')
      }
      db.agentRunEvents.hook('creating', fail)
      ;(window as Window & { undoAdventureAdoptionFault?: () => void }).undoAdventureAdoptionFault = () => db.agentRunEvents.hook('creating').unsubscribe(fail)
    }, Number(intent.result?.runId))
    let interruptedHead: ToolResponse | undefined
    try {
      await confirm('adventure_player_model_decide', { ...candidate(intent), decision: 'adopt', requestKey: 'interrupt-adventure-receipt-after-native-action' },
        'needs_verification', '采纳候选')
      interruptedHead = await view()
      expect(interruptedHead.result).toMatchObject({
        inventory: expect.arrayContaining([expect.objectContaining({ itemKey: 'item.storm-cloak', state: 'equipped' })]) })
      expect(Number(interruptedHead.result?.baseSequence)).toBeGreaterThan(Number(initial.result?.baseSequence))
      expect((await invoke(client, 'adventure_player_model_decide', { ...candidate(intent), decision: 'discard',
        requestKey: 'reject-discard-when-the-original-action-is-already-settled' })).state).toBe('conflict')
    } finally { await page.evaluate(() => (window as Window & { undoAdventureAdoptionFault?: () => void }).undoAdventureAdoptionFault?.()) }
    const equipped = await confirm('adventure_player_model_decide', { ...candidate(intent), decision: 'adopt', requestKey: 'adopt-exact-native-adventure-intent' }, 'committed', '采纳候选')
    expect(equipped.result).toMatchObject({ receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), resultingSequence: expect.any(Number) })
    evidence = Number(equipped.result?.resultingSequence)
    expect(evidence).toBe(interruptedHead?.result?.baseSequence)
    const equippedSave = await view()
    expect(equippedSave.result).toEqual(interruptedHead?.result)
    expect(equippedSave.result).toMatchObject({ baseSequence: evidence,
      inventory: expect.arrayContaining([expect.objectContaining({ itemKey: 'item.storm-cloak', state: 'equipped' })]) })
    await simulateMcpReplyLoss(page, equipped.operationId!)
    expect((await waitForOperation(client, equipped.operationId!, 'committed')).result).toEqual(equipped.result)
    const story = await confirm('adventure_player_model_start', { ...head(equippedSave), task: { type: 'narration' },
      requestKey: 'generate-exact-result-narration-from-native-action' }, 'candidate_ready')
    expect(await raw(story, 'disclose-original-native-adventure-narration')).toBe(narrationRaw!)
    const storyDecision = await confirm('adventure_player_model_decide', { ...candidate(story), decision: 'adopt', requestKey: 'adopt-read-only-native-adventure-narration' },
      'committed', '披风压住衣领，耳畔的风声低了。')
    expect(storyDecision.result).toMatchObject({ task: 'narration', resultingSequence: evidence, receiptHash: expect.any(String) })
    expect((await view()).result).toEqual(equippedSave.result)
    const startAgain = (requestKey: string) => ({ ...head(equippedSave), task: { type: 'intent', text: '听一听门外的风。' }, requestKey })
    const invalid = await confirm('adventure_player_model_start', startAgain('return-invalid-native-adventure-intent-answer'), 'failed')
    expect(invalid.result?.candidateHash).toBeNull()
    expect(await raw(invalid, 'disclose-invalid-original-adventure-answer')).toBe(invalidRaw)
    const unknown = await confirm('adventure_player_model_start', startAgain('interrupt-native-adventure-model-transport'), 'needs_verification')
    expect(unknown.result).toMatchObject({ status: 'paused', candidateHash: null, responseHashes: [] })
    expect((await invoke(client, 'adventure_player_model_start', startAgain('reject-hidden-repeat-of-unresolved-adventure-model-run'))).state).toBe('conflict')
    expect(calls).toBe(4)
    await confirm('adventure_player_model_cancel', { ...run(unknown), requestKey: 'end-unresolved-native-adventure-run' }, 'cancelled')
    expect((await get(unknown.result?.runId)).state).toBe('cancelled')
    const listed = await invoke(client, 'adventure_player_model_list', { sessionId })
    expect((listed.result?.runs as Record<string, unknown>[]).map(row => row.status)).toEqual(['cancelled', 'failed', 'completed', 'completed'])
    expect((await view()).result).toEqual(equippedSave.result)
  } finally { await client.close() }
})

test('MCP exports the original text adventure packages and installs the exact community file into another work', async ({ page }) => {
  test.setTimeout(240_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const worldPath = '/storyforge/tests/helpers/current-product-world.ts', packagePath = '/storyforge/tests/helpers/text-adventure-community-package.ts'
    const sourcePath = '/storyforge/tests/helpers/text-adventure-flagship-e2e.ts', workspacePath = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { seedCurrentProductWorld, loadCurrentProductWorldSourceCatalogV1 } = await import(worldPath) as typeof import('../helpers/current-product-world')
    const { createTextAdventureCommunityPackageFixtureV1 } = await import(packagePath) as typeof import('../helpers/text-adventure-community-package')
    const { seedAuthoredTextAdventureCandidateForExportV1 } = await import(sourcePath) as typeof import('../helpers/text-adventure-flagship-e2e')
    const { createWorkspace } = await import(workspacePath) as typeof import('../../src/lib/workspace/create-workspace')
    const { scope, release } = await seedCurrentProductWorld('MCP 原生文字冒险分发源')
    const worldRelease = { ...release, id: release.id! }
    const sourceCatalog = await loadCurrentProductWorldSourceCatalogV1({ scope, worldReleaseId: worldRelease.id, productType: 'text-adventure' })
    const candidate = await createTextAdventureCommunityPackageFixtureV1({ worldRelease, sourceCatalog })
    const { productReleaseId } = await seedAuthoredTextAdventureCandidateForExportV1({ scope, worldRelease, candidate })
    const destination = await createWorkspace({ name: 'MCP 包目标文字冒险', description: '', genres: [], status: 'drafting', targetWordCount: 0 },
      { purpose: 'world-engine', kind: 'novel', novelProfile: 'long' })
    return { sourceProjectId: scope.projectId, destinationProjectId: destination.scope.projectId, productReleaseId,
      title: candidate.dossier.title, candidateHash: candidate.candidatePackageHash, bundleHash: candidate.distributionBundle.bundleHash,
      releaseHash: candidate.distributionBundle.productRelease.contentHash }
  })
  await page.goto('./home/settings?project=' + fixture.sourceProjectId)
  let client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const approveImport = () => dialog.getByRole('button', { name: '确认导入', exact: true }).click()
  const exportInput = { releaseId: fixture.productReleaseId, releaseHash: fixture.releaseHash }
  let templateFetches = 0
  page.on('request', request => { if (new URL(request.url()).pathname.endsWith('/player/adventure-player-template.zip')) templateFetches++ })
  const exportPackage = async (format: string, requestKey: string) => {
    const pending = await invoke(client, 'adventure_package_export', { ...exportInput, format, requestKey })
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText(fixture.candidateHash)
    expect(templateFetches).toBe(0)
    await approve()
    const result = await waitForOperation(client, pending.operationId!, 'completed', 90_000)
    expect(result.result).toMatchObject({ ...exportInput, format, candidateHash: fixture.candidateHash })
    return readMcpAttachment(client, result.result?.attachment as McpTestAttachment, format === 'web-zip' ? 6 : 1)
  }
  try {
    expect((await invoke(client, 'adventure_package_export', { ...exportInput, releaseHash: '0'.repeat(64), format: 'community-json',
      requestKey: 'reject-wrong-original-adventure-release-hash' })).state).toBe('conflict')
    expect((await invoke(client, 'adventure_package_delete_preview', { releaseId: fixture.productReleaseId })).state).toBe('not_available')
    const json = await exportPackage('community-json', 'export-exact-adventure-community-candidate-file')
    expect(JSON.parse(json.toString('utf8'))).toMatchObject({ candidatePackageHash: fixture.candidateHash,
      distributionBundle: { bundleHash: fixture.bundleHash, productRelease: { contentHash: fixture.releaseHash } }, dossier: { title: fixture.title } })
    const web = await JSZip.loadAsync(await exportPackage('web-zip', 'export-standalone-web-zip-through-original-adventure-verifier'), { checkCRC32: true })
    expect(templateFetches).toBe(1)
    expect(await web.file('index.html')?.async('string')).toContain(fixture.candidateHash)
    expect(JSON.parse((await web.file('game.json')?.async('string'))!)).toMatchObject({ schema: 'storyforge.adventure-web-package',
      candidate: { candidatePackageHash: fixture.candidateHash }, media: [] })
    expect(web.file('LICENSE.runtime.txt')).toBeTruthy()
    expect(web.file('THIRD-PARTY-NOTICES.txt')).toBeTruthy()
    await client.close()
    await page.goto('./home/settings?project=' + fixture.destinationProjectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'adventure_package_export', { ...exportInput, format: 'web-zip',
      requestKey: 'reject-exporting-adventure-package-across-work-owners' })).state).toBe('not_available')
    const file = { name: '灰潮.storyforge-adventure.json', mimeType: 'application/json', buffer: json }
    const install = (requestKey: string) => invoke(client, 'adventure_package_import', { expectedSha256: createHash('sha256').update(json).digest('hex'), requestKey })
    const list = () => invoke(client, 'adventure_package_list')
    const pending = await install('interrupt-original-adventure-package-installation')
    expect(pending.state).toBe('awaiting_author')
    const fileInput = dialog.getByLabel('选择 MCP 文字冒险社区包')
    await fileInput.setInputFiles({ ...file, buffer: Buffer.concat([json, Buffer.from(' ')]) })
    await expect(dialog.getByRole('alert')).toContainText('different original bytes')
    await expect(dialog.getByRole('button', { name: '确认导入', exact: true })).toBeDisabled()
    await fileInput.setInputFiles(file)
    await expect(dialog).toContainText(fixture.candidateHash)
    expect((await list()).result).toMatchObject({ releases: [] })
    await page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const fail = (_id: unknown, row: { projectId: number }) => {
        if (row.projectId === projectId) throw Error('MCP QA interrupted the real package installation')
      }
      db.productReleases.hook('creating', fail)
      ;(window as Window & { undoAdventurePackageFault?: () => void }).undoAdventurePackageFault = () => db.productReleases.hook('creating').unsubscribe(fail)
    }, fixture.destinationProjectId)
    try {
      await approveImport()
      await waitForOperation(client, pending.operationId!, 'needs_verification')
      expect((await list()).result).toMatchObject({ releases: [] })
    } finally { await page.evaluate(() => (window as Window & { undoAdventurePackageFault?: () => void }).undoAdventurePackageFault?.()) }
    const requested = await install('install-original-adventure-community-package-in-another-work')
    expect(requested.state).toBe('awaiting_author')
    await fileInput.setInputFiles(file)
    await expect(dialog).toContainText(fixture.title)
    await approveImport()
    const installed = await waitForOperation(client, requested.operationId!, 'committed')
    expect(installed.result).toMatchObject({ releaseHash: fixture.releaseHash, candidateHash: fixture.candidateHash, source: 'local-file',
      thisPackageInstalled: true, installedByOperation: true })
    expect(installed.result?.releaseId).not.toBe(fixture.productReleaseId)
    expect((await list()).result).toMatchObject({ releases: [{ releaseId: installed.result?.releaseId, candidateHash: fixture.candidateHash }] })
    await simulateMcpReplyLoss(page, requested.operationId!)
    expect((await waitForOperation(client, requested.operationId!, 'committed')).result).toEqual(installed.result)
    expect((await invoke(client, 'operation_get', { operationId: pending.operationId })).state).toBe('needs_verification')
    const removalInput = { releaseId: installed.result?.releaseId }
    const previewRemoval = () => invoke(client, 'adventure_package_delete_preview', removalInput)
    const beforeSave = await previewRemoval()
    expect(beforeSave.result).toMatchObject({ releaseHash: fixture.releaseHash, saveCount: 0 })
    const play = await invoke(client, 'product_runtime_create', { requestKey: 'play-imported-exact-adventure-package', releaseId: installed.result?.releaseId,
      releaseHash: fixture.releaseHash, title: '导入副本的实际游戏' })
    expect(play.state, JSON.stringify(play)).toBe('awaiting_author')
    await approve()
    const native = await waitForOperation(client, play.operationId!, 'committed')
    const readSave = () => invoke(client, 'adventure_player_view', { sessionId: native.result?.sessionId })
    expect((await readSave()).result)
      .toMatchObject({ title: '导入副本的实际游戏', location: { key: 'location.harbor' } })
    expect((await invoke(client, 'adventure_package_delete', { ...removalInput, expectedRevision: beforeSave.result?.expectedRevision,
      requestKey: 'reject-package-removal-before-the-new-save-was-included' })).state).toBe('conflict')
    const current = await previewRemoval()
    expect(current.result).toMatchObject({ releaseHash: fixture.releaseHash, saveCount: 1 })
    const remove = async (requestKey: string, state: string) => {
      const removal = await invoke(client, 'adventure_package_delete', { ...removalInput, expectedRevision: current.result?.expectedRevision, requestKey })
      expect(removal.state, JSON.stringify(removal)).toBe('awaiting_author')
      await expect(dialog).toContainText('将删除的本地存档 1')
      await approve()
      return waitForOperation(client, removal.operationId!, state)
    }
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const fail = (changes: Record<string, unknown>) => {
        if (Object.hasOwn(changes, 'authorEditReceipt')) throw Error('MCP QA interrupted the package removal receipt')
      }
      db.snapshots.hook('updating', fail)
      ;(window as Window & { undoAdventurePackageFault?: () => void }).undoAdventurePackageFault = () => db.snapshots.hook('updating').unsubscribe(fail)
    })
    try {
      await remove('interrupt-cascading-adventure-package-removal-at-the-native-receipt', 'needs_verification')
      expect((await previewRemoval()).result).toEqual(current.result)
      expect((await readSave()).state).toBe('available')
    } finally { await page.evaluate(() => (window as Window & { undoAdventurePackageFault?: () => void }).undoAdventurePackageFault?.()) }
    const removed = await remove('remove-exact-adventure-package-and-its-confirmed-local-save', 'committed')
    expect(removed.result).toMatchObject({ releaseId: installed.result?.releaseId, releaseHash: fixture.releaseHash,
      sessionIds: [native.result?.sessionId], deletedSessionCount: 1, snapshotId: expect.any(Number) })
    expect((await readSave()).state).toBe('not_available')
    expect((await list()).result).toMatchObject({ releases: [] })
    await simulateMcpReplyLoss(page, removed.operationId!)
    expect((await waitForOperation(client, removed.operationId!, 'committed')).result).toEqual(removed.result)
    expect(await page.evaluate(async releaseId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const release = await db.productReleases.get(releaseId)
      return { projectId: release?.projectId, hash: release?.contentHash }
    }, fixture.productReleaseId)).toEqual({ projectId: fixture.sourceProjectId, hash: fixture.releaseHash })
  } finally { await client.close() }
})

test('MCP creates and prepares the original AI town authoring workspace with durable approval', async ({ page }) => {
  test.setTimeout(200_000)
  await openHome(page)
  const original = await page.evaluate(async () => {
    const path = '/storyforge/tests/helpers/current-product-world.ts'
    const { seedCurrentProductWorld } = await import(path) as typeof import('../helpers/current-product-world')
    const { scope, release } = await seedCurrentProductWorld('跨桥小镇的冻结来源', { minimumCharacters: 5 })
    return { projectId: scope.projectId, releaseId: release.id!, releaseHash: release.contentHash, canonical: release.manifestJson, label: release.label }
  })
  let client = await connect(page, '授权创建新工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const create = (requestKey: string) => invoke(client, 'workspace_create', { product: 'ai-town', title: '跨桥小镇', requestKey })
  const installFault = (target: 'creation' | 'receipt') => page.evaluate(async target => {
    const path = '/storyforge/src/lib/db/schema.ts'
    const { db } = await import(path) as typeof import('../../src/lib/db/schema')
    const clearable = window as Window & { clearTownDraftFault?: () => void }
    if (target === 'creation') {
      const fail = () => { throw Error('MCP QA interrupted native town draft allocation') }
      db.aiTownAuthoringDrafts.hook('creating', fail)
      clearable.clearTownDraftFault = () => db.aiTownAuthoringDrafts.hook('creating').unsubscribe(fail)
    } else {
      const fail = (changes: Record<string, unknown>) => {
        if (Object.prototype.hasOwnProperty.call(changes, 'authorEditReceipt')) throw Error('MCP QA interrupted native town setting receipt')
      }
      db.snapshots.hook('updating', fail)
      clearable.clearTownDraftFault = () => db.snapshots.hook('updating').unsubscribe(fail)
    }
  }, target)
  const clearFault = () => page.evaluate(() => (window as Window & { clearTownDraftFault?: () => void }).clearTownDraftFault?.())
  try {
    expect((await invoke(client, 'workspace_create', { product: 'ai-town', title: '串用长篇字段', targetWordCount: 123,
      requestKey: 'reject-non-town-creation-fields' })).state).toBe('invalid_input')
    const interrupted = await create('interrupt-original-town-workspace-allocation')
    expect(interrupted.state).toBe('awaiting_author')
    await expect(dialog).toContainText('跨桥小镇')
    await installFault('creation')
    try {
      await approve()
      await waitForOperation(client, interrupted.operationId!, 'needs_verification')
      expect(await page.evaluate(async () => {
        const path = '/storyforge/src/lib/db/schema.ts'
        const { db } = await import(path) as typeof import('../../src/lib/db/schema')
        return [await db.projects.count(), await db.works.count(), await db.aiTownAuthoringDrafts.count()]
      })).toEqual([1, 1, 0])
    } finally { await clearFault() }
    const request = await create('create-author-owned-town-work-and-draft')
    expect(request.state).toBe('awaiting_author')
    await approve()
    const created = await waitForOperation(client, request.operationId!, 'committed')
    const owner = created.result?.workspace as { projectId: number; work: { id: number; kind: string; title: string } }
    expect(owner.work).toMatchObject({ kind: 'ai-town', title: '跨桥小镇' })
    expect(created.result?.path).toBe(`/town/vision?project=${owner.projectId}&work=${owner.work.id}`)
    await simulateMcpReplyLoss(page, request.operationId!)
    expect((await waitForOperation(client, request.operationId!, 'committed')).result).toEqual(created.result)
    await client.close()
    await page.goto('./home/settings?project=' + owner.projectId)
    client = await connect(page, '授权操作当前工作区')
    const get = () => invoke(client, 'town_authoring_get')
    const initial = await get()
    expect(initial.result).toMatchObject({ draftId: created.result?.draftId, title: owner.work.title, revision: 0, worldReleaseId: null, productionId: null })
    expect(initial.result).not.toHaveProperty('settings')
    const read = async (head: ToolResponse, requestKey: string) => {
      const pending = await invoke(client, 'town_authoring_read', { expectedRevision: head.result?.expectedRevision, requestKey })
      expect(pending.state).toBe('awaiting_author')
      await approve()
      const original = await waitForOperation(client, pending.operationId!, 'completed')
      return JSON.parse((await readMcpAttachment(client, original.result?.attachment as McpTestAttachment)).toString('utf8'))
    }
    const opening = await read(initial, 'read-original-town-authoring-defaults')
    expect(opening.settings.town).toMatchObject({ residentTarget: 6, offlineEnabled: true })
    const settings = { ...opening.settings, openingSituation: '旧车站重开，先帮忙安置新的邻居。',
      town: { ...opening.settings.town, residentTarget: 5, actionsPerDay: 4, offlineEnabled: false } }
    const save = (requestKey: string, expectedRevision = initial.result?.expectedRevision, currentSettings = settings) =>
      invoke(client, 'town_authoring_save', { title: '跨桥车站', requestKey, expectedRevision, settings: currentSettings })
    expect((await save('reject-invalid-resident-count', initial.result?.expectedRevision, { ...settings, town: { ...settings.town, residentTarget: 9 } })).state).toBe('invalid_input')
    expect((await save('reject-stale-town-authoring-review', '1'.repeat(64))).state).toBe('conflict')
    const failed = await save('interrupt-town-pair-at-native-receipt')
    expect(failed.state).toBe('awaiting_author')
    await expect(dialog).toContainText(settings.openingSituation)
    await installFault('receipt')
    try {
      await approve()
      await waitForOperation(client, failed.operationId!, 'needs_verification')
      expect((await get()).result).toEqual(initial.result)
    } finally { await clearFault() }
    const pending = await save('commit-town-title-and-native-s2-settings')
    expect(pending.state).toBe('awaiting_author')
    await approve()
    const saved = await waitForOperation(client, pending.operationId!, 'committed')
    expect(saved.result).toMatchObject({ draftId: created.result?.draftId, title: '跨桥车站', revision: 1, productionId: null, preparedRevision: null })
    expect(saved.result?.expectedRevision).not.toBe(initial.result?.expectedRevision)
    const readback = await get()
    expect(readback.result?.expectedRevision).toBe(saved.result?.expectedRevision)
    expect((await read(readback, 'disclose-actual-saved-town-settings')).settings).toEqual(settings)
    expect((await save('reject-earlier-town-revision-after-native-save')).state).toBe('conflict')
    await simulateMcpReplyLoss(page, pending.operationId!)
    expect((await waitForOperation(client, pending.operationId!, 'committed')).result).toEqual(saved.result)

    const worldChoice = { releaseId: original.releaseId, releaseHash: original.releaseHash, expectedRevision: readback.result?.expectedRevision }
    const choose = (requestKey: string, releaseHash = original.releaseHash) =>
      invoke(client, 'town_authoring_world_select', { ...worldChoice, releaseHash, requestKey })
    expect((await choose('reject-incorrect-town-world-source-hash', 'e'.repeat(64))).state).toBe('not_available')
    const failedChoice = await choose('interrupt-town-world-copy-and-binding')
    expect(failedChoice.state, JSON.stringify(failedChoice)).toBe('awaiting_author')
    await expect(dialog).toContainText(original.label)
    const readNativeReleases = () => page.evaluate(async projectId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return db.worldReleases.where('projectId').equals(projectId).toArray()
    }, owner.projectId)
    await installFault('receipt')
    try {
      await approve()
      await waitForOperation(client, failedChoice.operationId!, 'needs_verification')
      expect((await get()).result).toEqual(readback.result)
      expect(await readNativeReleases()).toHaveLength(0)
    } finally { await clearFault() }
    const chooseWorld = await choose('select-exact-frozen-world-for-original-town')
    expect(chooseWorld.state).toBe('awaiting_author')
    await approve()
    const linked = await waitForOperation(client, chooseWorld.operationId!, 'committed')
    expect(linked.result).toMatchObject({ revision: 2, worldReleaseHash: original.releaseHash, sourcePurposeHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(linked.result?.worldReleaseId).not.toBe(original.releaseId)
    expect(await readNativeReleases()).toMatchObject([{ id: linked.result?.worldReleaseId, manifestJson: original.canonical }])
    expect(await page.evaluate(async releaseId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.worldReleases.get(releaseId))?.manifestJson
    }, original.releaseId)).toBe(original.canonical)
    const reviewSources = await invoke(client, 'town_authoring_sources', { expectedRevision: linked.result?.expectedRevision,
      requestKey: 'disclose-only-selected-town-source-catalog' })
    expect(reviewSources.state).toBe('awaiting_author')
    await approve()
    const sources = await waitForOperation(client, reviewSources.operationId!, 'completed')
    const catalog = JSON.parse((await readMcpAttachment(client, sources.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(catalog.worldContentHash).toBe(original.releaseHash)
    const suggestion = catalog.suggestions.find((item: { recommendedProductTypes: string[] }) => item.recommendedProductTypes.includes('ai-town'))
    const selection = { ...catalog.selectionDefaults[suggestion.suggestionKey],
      characterResourceKeys: catalog.sourceOptions.characters.slice(0, 5).map((item: { resourceKey: string }) => item.resourceKey) }
    const chooseResources = (requestKey: string, selected = selection) => invoke(client, 'town_authoring_source_save', {
      requestKey, expectedRevision: linked.result?.expectedRevision, suggestionKey: suggestion.suggestionKey, selection: selected,
    })
    expect((await chooseResources('reject-resident-not-in-town-frozen-world', { ...selection, characterResourceKeys: ['world-release:character:9999'] })).state)
      .toBe('invalid_input')
    const saveResources = await chooseResources('save-exact-native-town-resource-selection')
    expect(saveResources.state).toBe('awaiting_author')
    await expect(dialog).toContainText(suggestion.title)
    await approve()
    const selected = await waitForOperation(client, saveResources.operationId!, 'committed')
    expect(selected.result).toMatchObject({ suggestionKey: suggestion.suggestionKey, revision: 3, productionId: null })
    await simulateMcpReplyLoss(page, saveResources.operationId!)
    expect((await waitForOperation(client, saveResources.operationId!, 'committed')).result).toEqual(selected.result)
    expect((await read(await get(), 'read-native-saved-town-source-selection')).selection).toEqual(selection)

    const previewRequest = await invoke(client, 'town_authoring_brief_preview', { expectedRevision: selected.result?.expectedRevision,
      requestKey: 'review-original-town-brief-from-saved-settings' })
    expect(previewRequest.state, JSON.stringify(previewRequest)).toBe('awaiting_author')
    await expect(dialog).toContainText(original.label)
    await approve()
    const preview = await waitForOperation(client, previewRequest.operationId!, 'completed')
    const briefBytes = await readMcpAttachment(client, preview.result?.attachment as McpTestAttachment)
    expect(JSON.parse(briefBytes.toString('utf8'))).toMatchObject({ intent: { productType: 'ai-town', openingSituation: settings.openingSituation },
      source: { worldContentHash: original.releaseHash }, aiTown: { town: { title: '跨桥车站', residentTarget: 5 },
        clock: { actionsPerDay: 4 }, autonomy: { offlineEnabled: false } } })
    const prepare = (requestKey: string, briefHash = preview.result?.briefHash) => invoke(client, 'town_authoring_brief_prepare', {
      expectedRevision: selected.result?.expectedRevision, requestKey, briefHash,
    })
    const inspectNativeBrief = () => page.evaluate(async workId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return {
        briefs: (await db.productProductionBriefs.where('workId').equals(workId).toArray()).map(row => ({
          productionId: row.productionId, briefJson: row.briefJson, briefHash: row.briefHash, planHash: row.sourcePlanHash, confirmedBrief: row.confirmedBriefJson,
        })),
        productions: (await db.productProductions.where('workId').equals(workId).toArray()).map(row => row.id),
        builds: await db.productBuilds.where('workId').equals(workId).count(),
      }
    }, owner.work.id)
    expect(await inspectNativeBrief()).toEqual({ briefs: [], productions: [], builds: 0 })
    expect((await prepare('reject-a-different-town-brief-digest', 'f'.repeat(64))).state).toBe('conflict')
    const brokenBrief = await prepare('interrupt-native-town-brief-and-draft-receipt')
    expect(brokenBrief.state).toBe('awaiting_author')
    await installFault('receipt')
    let draftProductionIds: (number | undefined)[] = []
    try {
      await approve()
      await waitForOperation(client, brokenBrief.operationId!, 'needs_verification')
      const native = await inspectNativeBrief()
      expect(native).toMatchObject({ briefs: [], builds: 0 })
      expect(native.productions).toHaveLength(1)
      draftProductionIds = native.productions
      expect((await get()).result).toMatchObject({ productionId: null, preparedRevision: null, revision: 3 })
    } finally { await clearFault() }
    const prepareBrief = await prepare('commit-reviewed-town-brief-and-native-source-plan')
    expect(prepareBrief.state).toBe('awaiting_author')
    await approve()
    const prepared = await waitForOperation(client, prepareBrief.operationId!, 'committed')
    expect(prepared.result).toMatchObject({ revision: 4, preparedRevision: 4, briefRevision: 1, productionId: draftProductionIds[0],
      briefHash: preview.result?.briefHash, sourceWorldHash: original.releaseHash,
      sourcePlanHash: expect.stringMatching(/^[a-f0-9]{64}$/), nativeCommandId: prepareBrief.operationId })
    const native = await inspectNativeBrief()
    expect(native).toMatchObject({ productions: draftProductionIds, builds: 0, briefs: [{ briefHash: prepared.result?.briefHash,
      planHash: prepared.result?.sourcePlanHash, confirmedBrief: '{}' }] })
    expect(JSON.parse(native.briefs[0].briefJson)).toEqual(JSON.parse(briefBytes.toString('utf8')))
    await simulateMcpReplyLoss(page, prepareBrief.operationId!)
    expect((await waitForOperation(client, prepareBrief.operationId!, 'committed')).result).toEqual(prepared.result)
  } finally { await client.close() }
})

test('MCP discloses the native town author Build and opens an independently authorized revision round', async ({ page }) => {
  test.setTimeout(145_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const path = '/storyforge/tests/helpers/current-ai-town-runtime.ts'
    const { seedCurrentAiTownRuntimeV1 } = await import(path) as typeof import('../helpers/current-ai-town-runtime')
    const canvas = document.createElement('canvas')
    canvas.width = 2
    canvas.height = 3
    const paint = canvas.getContext('2d')!
    paint.fillStyle = '#243f6a'
    paint.fillRect(0, 0, canvas.width, canvas.height)
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Cannot create the native town author media fixture')), 'image/png'))
    const data = await png.arrayBuffer()
    const own = await seedCurrentAiTownRuntimeV1({ data, width: canvas.width, height: canvas.height }, '作者定稿小镇')
    const foreign = await seedCurrentAiTownRuntimeV1(undefined, '其他作者小镇')
    return { projectId: own.scope.projectId, productionId: own.productionId, foreign: foreign.productionId, buildId: own.buildId,
      preview: own.preview.previewHash, buildHash: own.preview.buildManifestHash, sourceHash: own.release.contentHash,
      mediaHash: own.mediaHash, png: [...new Uint8Array(data)] }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const get = () => invoke(client, 'town_author_build_get', { productionId: fixture.productionId })
  const target = { productionId: fixture.productionId, buildId: fixture.buildId, previewHash: fixture.preview }
  const download = async (tool: string, input: object) => {
    const command = await invoke(client, tool, { ...target, ...input })
    expect(command.state, JSON.stringify(command)).toBe('awaiting_author')
    await approve()
    const actual = await waitForOperation(client, command.operationId!, 'completed')
    const file = actual.result?.attachment as McpTestAttachment
    const bytes = await readMcpAttachment(client, file)
    await invoke(client, 'attachment_release', { attachmentId: file.id })
    return bytes
  }
  const inspected = async (section: string) => JSON.parse((await download('town_author_build_read',
    { page: section, requestKey: `disclose-native-town-build-${section}` })).toString('utf8'))
  try {
    expect((await invoke(client, 'town_author_build_get', { productionId: fixture.foreign })).state).toBe('not_available')
    const head = await get()
    expect(head.result).toMatchObject({ productionId: fixture.productionId, title: '作者定稿小镇', productionState: 'preview-ready',
      build: { buildId: fixture.buildId, previewHash: fixture.preview, status: 'preview-ready' } })
    expect(JSON.stringify(head.result)).not.toContain('只有居民')
    expect((await invoke(client, 'town_author_build_read', { ...target, previewHash: '1'.repeat(64), page: 'characters',
      requestKey: 'reject-unbound-town-author-build-preview' })).state).toBe('conflict')
    const characters = await inspected('characters')
    expect(characters.collections).toMatchObject([{ title: '居民', records: expect.arrayContaining([expect.objectContaining({ name: '林舟', startingKnowledge: expect.any(Array) })]) },
      { title: '初始关系' }])
    expect(JSON.stringify(characters)).toContain('只有居民')
    expect((await inspected('schedule')).collections).toMatchObject([{ title: '居民日程' }, { title: '生活事件' }, { title: '生活线' }])
    expect((await inspected('media')).collections).toMatchObject([{ title: '地点' }, { title: '道路' }, { title: '共同项目' }])
    const media = await inspected('media-all')
    const asset = media.assets.find((row: { assetKey: string }) => row.assetKey === 'town.media.fixture.background')
    expect(asset).toMatchObject({ name: '小镇原生背景', blobContentHash: fixture.mediaHash, license: 'author-owned' })
    expect(await download('town_author_build_asset', { assetKey: asset.assetKey, assetHash: fixture.mediaHash,
      requestKey: 'download-exact-author-town-inspector-asset' })).toEqual(Buffer.from(fixture.png))
    const revise = (requestKey: string) => invoke(client, 'town_author_build_revise', { ...target, page: 'media-all',
      expectedStateRevision: head.result?.expectedStateRevision, instruction: '保留车站与邻居的原始身份。将广场的背景换成雨后的黄昏。', requestKey })
    const failed = await revise('interrupt-town-build-native-evolution-receipt')
    expect(failed.state, JSON.stringify(failed)).toBe('awaiting_author')
    await expect(dialog).toContainText('将广场的背景换成雨后的黄昏')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const refuse = (changes: Record<string, unknown>) => {
        if (changes.status === 'succeeded') throw Error('MCP QA interrupted the native evolution command receipt')
      }
      db.productProductionCommands.hook('updating', refuse)
      ;(window as Window & { clearTownFault?: () => void }).clearTownFault = () => db.productProductionCommands.hook('updating').unsubscribe(refuse)
    })
    try {
      await approve()
      await waitForOperation(client, failed.operationId!, 'needs_verification')
      expect((await get()).result).toEqual(head.result)
    } finally { await page.evaluate(() => (window as Window & { clearTownFault?: () => void }).clearTownFault?.()) }
    const requested = await revise('open-native-town-media-revision-only')
    expect(requested.state).toBe('awaiting_author')
    await approve()
    const created = await waitForOperation(client, requested.operationId!, 'committed')
    expect(created.result).toMatchObject({ briefRevision: 2, sourceWorldHash: fixture.sourceHash, affectedLanes: ['visual', 'audio'],
      base: { kind: 'build', buildNumber: 1, manifestHash: fixture.buildHash }, sourcePlanHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect((await get()).result).toMatchObject({ productionState: 'brief-ready', build: { buildId: fixture.buildId, previewHash: fixture.preview, status: 'preview-ready' } })
    expect((await revise('reject-expired-author-build-revision')).state).toBe('conflict')
    await simulateMcpReplyLoss(page, requested.operationId!)
    expect((await waitForOperation(client, requested.operationId!, 'committed')).result).toEqual(created.result)
    const native = await page.evaluate(async productionId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const brief = await db.productProductionBriefs.where('[productionId+revision]').equals([productionId, 2]).first()
      return { status: brief?.status, sourcePlanHash: brief?.sourcePlanHash, builds: await db.productBuilds.where('productionId').equals(productionId).count() }
    }, fixture.productionId)
    expect(native).toEqual({ status: 'draft', sourcePlanHash: created.result?.sourcePlanHash, builds: 1 })
  } finally { await client.close() }
})

test('MCP applies real AI town actions, public archives and independent checkpoint branches', async ({ page }) => {
  test.setTimeout(155_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const fixturePath = '/storyforge/tests/helpers/current-ai-town-runtime.ts'
    const { seedCurrentAiTownRuntimeV1 } = await import(fixturePath) as typeof import('../helpers/current-ai-town-runtime')
    const canvas = document.createElement('canvas')
    canvas.width = 3
    canvas.height = 2
    const paint = canvas.getContext('2d')!
    paint.fillStyle = '#f18251'
    paint.fillRect(0, 0, canvas.width, canvas.height)
    const png = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('Cannot create the native PNG fixture')), 'image/png'))
    const data = await png.arrayBuffer()
    const own = await seedCurrentAiTownRuntimeV1({ data, width: canvas.width, height: canvas.height })
    const foreign = await seedCurrentAiTownRuntimeV1()
    return { projectId: own.scope.projectId, sessionId: own.session.id!, foreignSessionId: foreign.session.id!,
      mediaHash: own.mediaHash, png: [...new Uint8Array(data)] }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const view = () => invoke(client, 'town_player_view', { sessionId: fixture.sessionId })
  const head = (value: ToolResponse) => ({ sessionId: fixture.sessionId, baseSequence: value.result?.baseSequence, baseStateHash: value.result?.baseStateHash })
  const request = (value: ToolResponse, action: object, requestKey: string) => invoke(client, 'town_player_action', { ...head(value), action, requestKey })
  const act = async (value: ToolResponse, action: object, requestKey: string) => {
    const pending = await request(value, action, requestKey)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await approve()
    return waitForOperation(client, pending.operationId!, 'committed')
  }
  try {
    expect((await invoke(client, 'town_player_view', { sessionId: fixture.foreignSessionId })).state).toBe('not_available')
    const initial = await view()
    expect(initial.state, JSON.stringify(initial)).toBe('available')
    expect(initial.result).toMatchObject({ day: 1, slot: 'morning', scene: null, player: { locationKey: 'town.location.1' }, residents: [{ residentKey: 'town.resident.1' }] })
    expect(JSON.stringify(initial.result)).not.toContain('只有居民')
    expect((await invoke(client, 'town_player_media_list', { sessionId: fixture.foreignSessionId })).state).toBe('not_available')
    const media = await invoke(client, 'town_player_media_list', { sessionId: fixture.sessionId })
    expect(media.state, JSON.stringify(media)).toBe('available')
    expect(media.result?.assets).toMatchObject([{ assetKey: 'town.media.fixture.background', assetHash: fixture.mediaHash,
      name: '小镇原生背景', kind: 'background', mimeType: 'image/png', byteSize: fixture.png.length }])
    const mediaInput = { sessionId: fixture.sessionId, assetKey: 'town.media.fixture.background', assetHash: fixture.mediaHash,
      runtimeSourceHash: media.result?.runtimeSourceHash }
    expect((await invoke(client, 'town_player_media_read', { ...mediaInput, assetHash: '0'.repeat(64),
      requestKey: 'reject-unbound-town-media-hash' })).state).toBe('conflict')
    const mediaReview = await invoke(client, 'town_player_media_read', { ...mediaInput, requestKey: 'disclose-original-town-media' })
    expect(mediaReview.state, JSON.stringify(mediaReview)).toBe('awaiting_author')
    await expect(dialog).toContainText('小镇原生背景')
    await approve()
    const mediaDisclosed = await waitForOperation(client, mediaReview.operationId!, 'completed')
    const mediaFile = mediaDisclosed.result?.attachment as McpTestAttachment
    expect(mediaDisclosed.result?.assetHash).toBe(fixture.mediaHash)
    expect(await readMcpAttachment(client, mediaFile)).toEqual(Buffer.from(fixture.png))
    const entered = await act(initial, { type: 'enter' }, 'enter-exact-native-town')
    expect(entered.result).toMatchObject({ eventType: 'interaction.scene.started', scene: { key: 'town.arrival' } })
    expect((await request(initial, { type: 'move', locationKey: 'town.location.2' }, 'block-stale-town-head')).state).toBe('conflict')
    const event = await act(entered, { type: 'event', seedKey: 'town.event.1' }, 'trigger-native-eligible-town-event')
    expect(event.result?.eventType).toBe('town.event.resolved')
    expect((await request(event, { type: 'event', seedKey: 'town.event.1' }, 'block-native-town-event-cooldown')).state).toBe('conflict')
    const firstMove = await request(event, { type: 'move', locationKey: 'town.location.2' }, 'interrupt-native-town-move')
    expect(firstMove.state).toBe('awaiting_author')
    await expect(dialog).toContainText('广场')
    await page.evaluate(async sessionId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(dbPath) as typeof import('../../src/lib/db/schema')
      const refuse = (_changes: Record<string, unknown>, id: unknown) => {
        if (id === sessionId) throw Error('MCP QA interrupted the town session update')
      }
      db.productRuntimeSessions.hook('updating', refuse)
      ;(window as Window & { clearTownFault?: () => void }).clearTownFault = () => db.productRuntimeSessions.hook('updating').unsubscribe(refuse)
    }, fixture.sessionId)
    try {
      await approve()
      await waitForOperation(client, firstMove.operationId!, 'needs_verification')
      expect((await view()).result?.baseStateHash).toBe(event.result?.baseStateHash)
    } finally { await page.evaluate(() => (window as Window & { clearTownFault?: () => void }).clearTownFault?.()) }
    const moved = await act(event, { type: 'move', locationKey: 'town.location.2' }, 'save-native-town-move')
    expect(moved.result).toMatchObject({ player: { locationKey: 'town.location.2' }, residents: [{ name: '陆遥' }], eventType: 'town.player.moved' })
    const helped = await act(moved, { type: 'act', kind: 'help', residentKey: 'town.resident.2', note: '先修好漏雨的屋顶。' }, 'native-town-help-resource-and-progress')
    expect(helped.result).toMatchObject({ sharedProject: { progress: 3 }, player: { resources: { materials: 4 } }, actionsRemaining: 3 })
    const checkpoint = await invoke(client, 'town_player_checkpoint_save', { ...head(helped), name: '广场修缮', requestKey: 'save-native-town-checkpoint' })
    expect(checkpoint.state).toBe('awaiting_author')
    await approve()
    const saved = await waitForOperation(client, checkpoint.operationId!, 'committed')
    expect(saved.result).toMatchObject({ throughSequence: helped.result?.baseSequence, name: '广场修缮' })
    const checkpoints = await invoke(client, 'town_player_checkpoint_list', { sessionId: fixture.sessionId })
    expect(checkpoints.result?.checkpoints).toEqual(expect.arrayContaining([saved.result]))
    await simulateMcpReplyLoss(page, checkpoint.operationId!)
    expect((await waitForOperation(client, checkpoint.operationId!, 'committed')).result).toEqual(saved.result)
    expect((await request(helped, { type: 'offline', days: 3 }, 'block-frozen-town-offline-limit')).state).toBe('invalid_input')
    const evolved = await act(helped, { type: 'offline', days: 2 }, 'apply-exact-native-town-offline-batch')
    expect(evolved.result).toMatchObject({ day: 3, slot: 'morning', offlineDaysSimulated: 2, eventType: 'town.offline-batch.completed' })
    expect((await request(helped, { type: 'offline', days: 2 }, 'block-native-town-double-advance')).state).toBe('conflict')
    await simulateMcpReplyLoss(page, evolved.operationId!)
    expect((await waitForOperation(client, evolved.operationId!, 'committed')).result).toEqual(evolved.result)
    const disclosure = await invoke(client, 'town_player_history', { ...head(evolved), requestKey: 'disclose-only-native-town-player-records' })
    expect(disclosure.state).toBe('awaiting_author')
    await approve()
    const file = (await waitForOperation(client, disclosure.operationId!, 'completed')).result?.attachment as McpTestAttachment
    const archive = (await readMcpAttachment(client, file)).toString('utf8')
    expect(JSON.parse(archive)).toMatchObject({ publicDigests: [{ day: 1 }, { day: 2 }],
      relationships: expect.arrayContaining([expect.objectContaining({ fromResidentKey: 'town.resident.2', toResidentKey: 'player' })]), playerMessages: [] })
    expect(archive).not.toContain('只有居民')
    expect(archive).not.toContain('activeGoal')
    const replay = await invoke(client, 'town_player_history', { ...head(evolved), throughSequence: entered.result?.baseSequence,
      requestKey: 'read-original-town-archive-before-offline-batch' })
    expect(replay.state).toBe('awaiting_author')
    await approve()
    const replayFile = (await waitForOperation(client, replay.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, replayFile)).toString('utf8'))).toMatchObject({ day: 1,
      throughSequence: entered.result?.baseSequence, publicDigests: [] })
    const fork = await invoke(client, 'town_player_fork', { sessionId: fixture.sessionId, title: '修缮岔路', requestKey: 'fork-original-town-checkpoint',
      source: { kind: 'checkpoint', checkpointId: saved.result?.checkpointId, checkpointHash: saved.result?.checkpointHash } })
    expect(fork.state).toBe('awaiting_author')
    await approve()
    const branch = await waitForOperation(client, fork.operationId!, 'committed')
    expect(branch.result).toMatchObject({ parentSessionId: fixture.sessionId, parentThroughSequence: helped.result?.baseSequence, title: '修缮岔路' })
    expect(branch.result?.sessionId).not.toBe(fixture.sessionId)
    expect((await invoke(client, 'town_player_view', { sessionId: branch.result?.sessionId })).result).toMatchObject({ day: 1, offlineDaysSimulated: 0, sharedProject: { progress: 3 } })
    expect((await view()).result).toMatchObject({ day: 3, offlineDaysSimulated: 2 })
    await simulateMcpReplyLoss(page, fork.operationId!)
    expect((await waitForOperation(client, fork.operationId!, 'committed')).result).toEqual(branch.result)
    const dayFive = await act(evolved, { type: 'offline', days: 2 }, 'simulate-day-five-in-native-town')
    const daySeven = await act(dayFive, { type: 'offline', days: 2 }, 'simulate-day-seven-in-native-town')
    expect(daySeven.result).toMatchObject({ day: 7, pendingMajorChanges: [] })
    const propose = (candidateKey: string) => page.evaluate(async ({ sessionId, candidateKey }) => {
      const path = '/storyforge/src/lib/ai-town/runtime-api.ts'
      const { readProductRuntimeStateVersion, proposeAiTownMajorChangeV1 } = await import(path) as typeof import('../../src/lib/ai-town/runtime-api')
      const version = await readProductRuntimeStateVersion(sessionId)
      await proposeAiTownMajorChangeV1({ sessionId, candidateKey, commandId: 'test.' + candidateKey, baseSequence: version.sequence,
        baseStateHash: version.stateHash, kind: 'permanent-departure', title: '陆遥的远行', summary: '陆遥请求离开小镇履行一份旧日约定。',
        residentKeys: ['town.resident.2'] })
    }, { sessionId: fixture.sessionId, candidateKey })
    await propose('town.major.qa.reject')
    const rejected = await act(await view(), { type: 'major-change', candidateKey: 'town.major.qa.reject', decision: 'rejected' }, 'reject-native-town-frozen-change')
    expect(rejected.result).toMatchObject({ pendingMajorChanges: [], eventType: 'town.major-change.rejected' })
    await propose('town.major.qa.accept')
    const pendingMajor = await view()
    expect(pendingMajor.result?.pendingMajorChanges).toMatchObject([{ candidateKey: 'town.major.qa.accept', residentKeys: ['town.resident.2'] }])
    const agree = await request(pendingMajor, { type: 'major-change', candidateKey: 'town.major.qa.accept', decision: 'accepted' }, 'accept-native-town-frozen-change')
    expect(agree.state).toBe('awaiting_author')
    await expect(dialog).toContainText('陆遥请求离开小镇履行一份旧日约定。')
    await approve()
    const accepted = await waitForOperation(client, agree.operationId!, 'committed')
    expect(accepted.result).toMatchObject({ eventType: 'town.major-change.accepted', pendingMajorChanges: [] })
    const departure = await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/ai-town/runtime-api.ts'
      const { readProductRuntimeState } = await import(path) as typeof import('../../src/lib/ai-town/runtime-api')
      return (await readProductRuntimeState(sessionId)).town?.residents['town.resident.2'].residencyStatus
    }, fixture.sessionId)
    expect(departure).toBe('departed')
    expect((await invoke(client, 'town_player_save_delete_preview', { sessionId: fixture.foreignSessionId })).state).toBe('not_available')
    const beforeRemoval = await invoke(client, 'town_player_save_delete_preview', { sessionId: fixture.sessionId })
    expect(beforeRemoval.result).toMatchObject({ childCount: 1, baseSequence: accepted.result?.baseSequence })
    const remove = (requestKey: string, expectedRevision = beforeRemoval.result?.expectedRevision) =>
      invoke(client, 'town_player_save_delete', { sessionId: fixture.sessionId, expectedRevision, requestKey })
    expect((await remove('reject-other-town-save-head', '0'.repeat(64))).state).toBe('conflict')
    const interrupted = await remove('interrupt-town-save-removal-receipt')
    expect(interrupted.state, JSON.stringify(interrupted)).toBe('awaiting_author')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const refuse = (changes: Record<string, unknown>) => {
        if (Object.prototype.hasOwnProperty.call(changes, 'authorEditReceipt')) throw Error('MCP QA interrupted the town save removal receipt')
      }
      db.snapshots.hook('updating', refuse)
      ;(window as Window & { clearTownFault?: () => void }).clearTownFault = () => db.snapshots.hook('updating').unsubscribe(refuse)
    })
    const nativeBranch = () => invoke(client, 'product_runtime_get', { sessionId: branch.result?.sessionId })
    try {
      await approve()
      await waitForOperation(client, interrupted.operationId!, 'needs_verification')
      expect((await view()).result?.baseStateHash).toBe(accepted.result?.baseStateHash)
      expect((await nativeBranch()).result).toMatchObject({ parentSessionId: fixture.sessionId })
    } finally { await page.evaluate(() => (window as Window & { clearTownFault?: () => void }).clearTownFault?.()) }
    const removal = await remove('remove-exact-town-save-preserve-independent-branch')
    expect(removal.state, JSON.stringify(removal)).toBe('awaiting_author')
    await approve()
    const removed = await waitForOperation(client, removal.operationId!, 'committed')
    expect(removed.result).toMatchObject({ sessionId: fixture.sessionId, detachedSessionIds: [branch.result?.sessionId], snapshotId: expect.any(Number) })
    expect((await view()).state).toBe('not_available')
    expect((await nativeBranch()).result).toMatchObject({ parentSessionId: null })
    expect(await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.productRuntimeSessions.get(sessionId))?.parentThroughSequence
    }, Number(branch.result?.sessionId))).toBeNull()
    expect((await invoke(client, 'town_player_media_list', { sessionId: branch.result?.sessionId })).result).toMatchObject({
      runtimeSourceHash: media.result?.runtimeSourceHash, assets: media.result?.assets })
    await simulateMcpReplyLoss(page, removal.operationId!)
    expect((await waitForOperation(client, removal.operationId!, 'committed')).result).toEqual(removed.result)
  } finally { await client.close() }
})

test('MCP governs a nearby AI town resident’s native reply and exact shared conversation', async ({ page }) => {
  test.setTimeout(125_000)
  const baseUrl = 'https://native-town-reply.invalid/v1', model = 'town-resident-original-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'town-resident-fixture-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const fixturePath = '/storyforge/tests/helpers/current-ai-town-runtime.ts', launchPath = '/storyforge/src/lib/ai-town/launch.ts'
    const { seedCurrentAiTownRuntimeV1 } = await import(fixturePath) as typeof import('../helpers/current-ai-town-runtime')
    const { startAiTownInitialSceneV1 } = await import(launchPath) as typeof import('../../src/lib/ai-town/launch')
    const original = await seedCurrentAiTownRuntimeV1()
    await startAiTownInitialSceneV1({ sessionId: original.session.id!, commandId: 'original-town-resident-test-scene' })
    return { projectId: original.scope.projectId, sessionId: original.session.id! }
  })
  let calls = 0
  let replyToSequence = 0
  const replyText = '上午我要去广场修屋顶。如果你也来，可以带一把趁手的锤子。'
  const privateText = '这句话只写进居民的私密往来。'
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    const registeredContext = JSON.stringify(request.messages)
    expect(registeredContext).toContain('只有居民 1 知道的旧事')
    expect(registeredContext).not.toContain('只有居民 2 知道的旧事')
    const playerVisible = calls++ === 0
    const content = JSON.stringify({ kind: 'character-reply', text: playerVisible ? replyText : privateText,
      replyToSequence, audienceKeys: playerVisible ? ['player'] : ['participant.1'], budgetCost: 1, disclosures: [] })
    return route.fulfill({ json: { choices: [{ message: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 180, completion_tokens: 45, total_tokens: 225 } } })
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const head = async () => {
    const { result } = await invoke(client, 'town_player_view', { sessionId: fixture.sessionId })
    return { sessionId: fixture.sessionId, baseSequence: result?.baseSequence, baseStateHash: result?.baseStateHash }
  }
  const send = async (text: string, requestKey: string) => {
    const request = await invoke(client, 'town_player_send', { ...await head(), residentKey: 'town.resident.1', text, requestKey })
    expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
    await expect(dialog).toContainText('林舟')
    await approve()
    const sent = await waitForOperation(client, request.operationId!, 'committed')
    expect(sent.result).toMatchObject({ message: { text, audienceKeys: ['participant.1'] } })
    replyToSequence = sent.result?.eventSequence as number
    return sent
  }
  const generate = async (requestKey: string) => {
    const requested = await invoke(client, 'town_player_reply_generate', { ...await head(), residentKey: 'town.resident.1',
      messageSequence: replyToSequence, requestKey })
    expect(requested.state, JSON.stringify(requested)).toBe('awaiting_author')
    await expect(dialog).toContainText(model)
    await approve()
    return waitForOperation(client, requested.operationId!, 'candidate_ready')
  }
  const candidateRef = (result: ToolResponse) => ({ sessionId: fixture.sessionId, runId: result.result?.runId,
    expectedLastSequence: result.result?.lastSequence, candidateHash: result.result?.candidateHash })
  try {
    expect((await invoke(client, 'town_player_send', { ...await head(), residentKey: 'town.resident.2', text: '另一个居民在吗？',
      requestKey: 'refuse-town-resident-elsewhere' })).state).toBe('not_available')
    const question = '林舟，你今天准备去广场修理什么？'
    const sent = await send(question, 'send-exact-town-resident-message')
    expect(calls).toBe(0)
    await simulateMcpReplyLoss(page, sent.operationId!)
    expect((await waitForOperation(client, sent.operationId!, 'committed')).result).toEqual(sent.result)
    const generated = await generate('generate-town-resident-native-candidate')
    expect(generated.result).toMatchObject({ playerVisible: true, current: true })
    expect(calls).toBe(1)
    expect((await invoke(client, 'town_player_reply_generate', { ...await head(), residentKey: 'town.resident.1', messageSequence: replyToSequence,
      requestKey: 'refuse-second-town-model-request-at-current-head' })).state).toBe('conflict')
    const read = await invoke(client, 'town_player_reply_read', { ...candidateRef(generated), requestKey: 'disclose-exact-town-resident-candidate' })
    expect(read.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, read.operationId!, 'completed')).result).toMatchObject({ text: replyText, messageSequence: replyToSequence, audience: ['player'] })
    const adopted = await invoke(client, 'town_player_reply_decide', { ...candidateRef(generated), decision: 'adopt', requestKey: 'adopt-exact-town-resident-reply' })
    expect(adopted.state).toBe('awaiting_author')
    await expect(dialog).toContainText(replyText)
    await approve()
    const written = await waitForOperation(client, adopted.operationId!, 'committed')
    expect(written.result).toMatchObject({ receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/), replySequence: expect.any(Number) })
    const integrate = (saveHead: Awaited<ReturnType<typeof head>>, requestKey: string) => invoke(client, 'town_player_conversation_integrate', {
      ...saveHead, residentKey: 'town.resident.1', messageSequence: replyToSequence, replySequence: written.result?.replySequence, requestKey,
    })
    const selectedConversation = await integrate(await head(), 'write-exact-town-conversation-memory')
    expect(selectedConversation.state).toBe('awaiting_author')
    await expect(dialog).toContainText(question)
    await expect(dialog).toContainText(replyText)
    await approve()
    const integrated = await waitForOperation(client, selectedConversation.operationId!, 'committed')
    expect(integrated.result).toMatchObject({ residentKey: 'town.resident.1', sourceSequences: [replyToSequence, written.result?.replySequence],
      summary: expect.stringContaining(replyText) })
    expect((await integrate(await head(), 'refuse-duplicating-town-conversation-memory')).state).toBe('conflict')
    await simulateMcpReplyLoss(page, selectedConversation.operationId!)
    expect((await waitForOperation(client, selectedConversation.operationId!, 'committed')).result).toEqual(integrated.result)
    const archived = await invoke(client, 'town_player_history', { ...await head(), requestKey: 'disclose-player-visible-town-dialogue-after-adoption' })
    expect(archived.state).toBe('awaiting_author')
    await approve()
    const file = (await waitForOperation(client, archived.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, file)).toString('utf8'))).toMatchObject({
      playerMessages: [{ text: question }, { text: replyText }], relationships: expect.arrayContaining([
        expect.objectContaining({ fromResidentKey: 'town.resident.1', evidenceSequences: [integrated.result?.eventSequence] }),
      ]),
    })
    await send('明天有别的安排吗？', 'send-new-town-resident-question')
    const privateCandidate = await generate('generate-town-private-resident-candidate-for-scope-test')
    expect(privateCandidate.result).toMatchObject({ playerVisible: false })
    const privateRef = candidateRef(privateCandidate)
    const refused = await invoke(client, 'town_player_reply_read', { ...privateRef, requestKey: 'refuse-disclosing-town-private-candidate' })
    expect(refused.state).toBe('not_available')
    expect(JSON.stringify(refused)).not.toContain(privateText)
    const end = await invoke(client, 'town_player_reply_end', { sessionId: privateRef.sessionId, runId: privateRef.runId,
      expectedLastSequence: privateRef.expectedLastSequence, requestKey: 'end-original-private-town-reply-evidence' })
    expect(end.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, end.operationId!, 'cancelled')
    expect(calls).toBe(2)
  } finally { await client.close() }
})

test('MCP preserves AI town authoring conversation replies and saves only the selected native settings candidate', async ({ page }) => {
  test.setTimeout(165_000)
  const baseUrl = 'https://native-town-consult.invalid/v1', model = 'town-authoring-native-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'town-authoring-fixture-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const service = '/storyforge/src/lib/ai-town/authoring-service.ts', contract = '/storyforge/src/lib/ai-town/authoring-contract.ts'
    const { createAiTownDraft } = await import(service) as typeof import('../../src/lib/ai-town/authoring-service')
    const { defaultAiTownSettings } = await import(contract) as typeof import('../../src/lib/ai-town/authoring-contract')
    const own = await createAiTownDraft('南桥小镇'), foreign = await createAiTownDraft('外部独立小镇')
    const settings = defaultAiTownSettings()
    settings.openingSituation = '在旧火车站开新的包裹代收点。'
    settings.town.playerName = '回乡旅人'
    const consultation = '/storyforge/src/lib/ai-town/consultation.ts'
    const { consultAiTownV1 } = await import(consultation) as typeof import('../../src/lib/ai-town/consultation')
    const foreignTurn = await consultAiTownV1({ scope: foreign.scope, question: '外部小镇的专有问题',
      runAI: async () => JSON.stringify({ answer: '外部小镇专有答案', settings }) })
    return { scope: own.scope, foreignRunId: foreignTurn.runId, settings }
  })
  const question = '先讨论旧火车站的改变，再决定玩家身份。'
  const raw = '\n  ' + JSON.stringify({ answer: '车站先设立代收点，玩家从一份未领包裹开始。', settings: fixture.settings }, null, 2) + '\n\n'
  const malformed = '\n这段原答未遵守原生设置格式。\n'
  let calls = 0
  await page.route(baseUrl + '/chat/completions', async route => {
    const input = route.request().postDataJSON() as { model: string; messages: { content: string }[] }
    expect(input.model).toBe(model)
    const sent = input.messages.map(item => item.content).join('\n')
    expect(sent).not.toContain('外部独立小镇')
    calls++
    if (calls === 3) return route.abort('failed')
    expect(sent).toContain(question)
    await route.fulfill({ contentType: 'application/json', json: {
      choices: [{ message: { role: 'assistant', content: calls === 1 ? raw : malformed }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 140, completion_tokens: 80 },
    } })
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const get = () => invoke(client, 'town_authoring_get')
  const ask = async (requestKey: string, message: string = question) => invoke(client, 'town_authoring_consult_generate', {
    requestKey, question: message, expectedRevision: (await get()).result?.expectedRevision,
  })
  const answerReference = (run: ToolResponse) => ({ runId: run.result?.runId, expectedLastSequence: run.result?.lastSequence })
  const fileFor = async (tool: string, input: Record<string, unknown>) => {
    const request = await invoke(client, tool, input)
    expect(request.state, JSON.stringify(request)).toBe('awaiting_author')
    await approve()
    const finalized = await waitForOperation(client, request.operationId!, 'completed')
    const file = finalized.result?.attachment as McpTestAttachment
    const bytes = await readMcpAttachment(client, file)
    expect((await invoke(client, 'attachment_release', { attachmentId: file.id })).state).toBe('completed')
    return bytes.toString('utf8')
  }
  const readOriginal = (run: ToolResponse, requestKey: string) => fileFor('town_authoring_consult_response_read', {
    ...answerReference(run), responseHash: (run.result?.responses as string[])[0], requestKey,
  })
  try {
    expect((await invoke(client, 'town_authoring_consult_get', { runId: fixture.foreignRunId })).state).toBe('not_available')
    const active = await ask('generate-one-native-s2-town-candidate')
    expect(active.state).toBe('awaiting_author')
    expect(calls).toBe(0)
    await expect(dialog).toContainText(model)
    await expect(dialog).toContainText(question)
    await approve()
    const generated = await waitForOperation(client, active.operationId!, 'candidate_ready')
    expect(generated.result).toMatchObject({ runState: 'completed', candidateHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect(calls).toBe(1)
    await simulateMcpReplyLoss(page, active.operationId!)
    expect((await waitForOperation(client, active.operationId!, 'candidate_ready')).result).toEqual(generated.result)
    expect(await readOriginal(generated, 'read-native-town-consult-original-answer')).toBe(raw)
    const candidateRef = { ...answerReference(generated), candidateHash: generated.result?.candidateHash }
    const candidate = JSON.parse(await fileFor('town_authoring_consult_candidate_read', { ...candidateRef, requestKey: 'read-original-town-settings-proposal' }))
    expect(candidate).toMatchObject({ settings: fixture.settings, runId: generated.result?.runId })
    const readSettings = async (requestKey: string) => JSON.parse(await fileFor('town_authoring_read', {
      expectedRevision: (await get()).result?.expectedRevision, requestKey,
    })).settings
    expect((await readSettings('prove-town-candidate-has-not-saved-settings')).openingSituation).toBe('')
    const expectedRevision = (await get()).result?.expectedRevision
    const adopt = (requestKey: string) => invoke(client, 'town_authoring_consult_adopt', { ...candidateRef, expectedRevision, requestKey })
    const interrupted = await adopt('interrupt-town-consult-setting-adoption-at-receipt')
    expect(interrupted.state).toBe('awaiting_author')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const refuse = (changes: Record<string, unknown>) => {
        if (Object.prototype.hasOwnProperty.call(changes, 'authorEditReceipt')) throw Error('MCP QA interrupted native town consultation adoption')
      }
      db.snapshots.hook('updating', refuse)
      ;(window as Window & { clearTownFault?: () => void }).clearTownFault = () => db.snapshots.hook('updating').unsubscribe(refuse)
    })
    try {
      await approve()
      await waitForOperation(client, interrupted.operationId!, 'needs_verification')
      expect((await get()).result?.expectedRevision).toBe(expectedRevision)
      expect((await readSettings('confirm-rollback-of-town-consult-adoption')).openingSituation).toBe('')
    } finally { await page.evaluate(() => (window as Window & { clearTownFault?: () => void }).clearTownFault?.()) }
    const adoption = await adopt('adopt-exact-native-town-consult-candidate')
    expect(adoption.state, JSON.stringify(adoption)).toBe('awaiting_author')
    await expect(dialog).toContainText(fixture.settings.openingSituation)
    await approve()
    const adopted = await waitForOperation(client, adoption.operationId!, 'committed')
    expect(adopted.result?.adoptedCandidate).toEqual({ runId: candidateRef.runId, candidateHash: candidateRef.candidateHash })
    expect(await readSettings('read-actually-adopted-native-town-settings')).toEqual(fixture.settings)
    await simulateMcpReplyLoss(page, adoption.operationId!)
    expect((await waitForOperation(client, adoption.operationId!, 'committed')).result).toEqual(adopted.result)
    const invalid = await ask('record-original-malformed-town-consult-answer')
    expect(invalid.state).toBe('awaiting_author')
    await approve()
    const failed = await waitForOperation(client, invalid.operationId!, 'failed')
    expect(failed.result?.candidateHash).toBeNull()
    expect(await readOriginal(failed, 'read-original-malformed-town-consult-answer')).toBe(malformed)
    const lost = await ask('lose-one-original-town-consult-model-response', '此轮模拟原模型传输中断。')
    expect(lost.state).toBe('awaiting_author')
    await approve()
    const unresolved = await waitForOperation(client, lost.operationId!, 'needs_verification')
    expect(unresolved.result).toMatchObject({ runState: 'paused', responses: [] })
    expect((await ask('refuse-a-second-call-with-prior-town-result-unknown')).state).toBe('conflict')
    expect(calls).toBe(3)
    const end = await invoke(client, 'town_authoring_consult_end', { ...answerReference(unresolved), requestKey: 'end-unresolved-native-town-authoring-run' })
    expect(end.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, end.operationId!, 'cancelled')
    await simulateMcpReplyLoss(page, end.operationId!)
    expect((await waitForOperation(client, end.operationId!, 'cancelled')).result?.runId).toBe(unresolved.result?.runId)
    const historyInput = { expectedRevision: (await get()).result?.expectedRevision, archived: false }
    const live = JSON.parse(await fileFor('town_authoring_consult_history', { ...historyInput, requestKey: 'read-exact-live-town-authoring-history' }))
    expect(live).toHaveLength(3)
    expect(live[0]).toMatchObject({ question, answer: candidate.answer, settings: fixture.settings })
    const archive = await invoke(client, 'town_authoring_consult_archive', { expectedRevision: historyInput.expectedRevision,
      requestKey: 'archive-exact-native-town-conversation' })
    expect(archive.state).toBe('awaiting_author')
    await approve()
    const archived = await waitForOperation(client, archive.operationId!, 'committed')
    const updated = { expectedRevision: archived.result?.expectedRevision }
    const history = JSON.parse(await fileFor('town_authoring_consult_history', { ...updated, archived: true, requestKey: 'read-native-archived-town-conversation' }))
    expect(history).toEqual(live.map((turn: object) => ({ ...turn, archived: true })))
    expect(await readSettings('check-town-settings-after-archiving-conversation')).toEqual(fixture.settings)
  } finally { await client.close() }
})

test('MCP uses the native AI town director, preserving replies and separate major-change decisions', async ({ page }) => {
  test.setTimeout(120_000)
  const baseUrl = 'https://native-town-director.invalid/v1', model = 'town-director-original-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'town-director-fixture-only', model, baseUrl, temperature: 0, maxTokens: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const path = '/storyforge/tests/helpers/current-ai-town-runtime.ts'
    const { seedCurrentAiTownRuntimeV1 } = await import(path) as typeof import('../helpers/current-ai-town-runtime')
    const seeded = await seedCurrentAiTownRuntimeV1()
    return { projectId: seeded.scope.projectId, sessionId: seeded.session.id! }
  })
  let calls = 0
  const eventSummary = '林舟把第一壶茶放到门口，留给准备出发的人。'
  const majorTitle = '陆遥请求远行'
  const majorSummary = '陆遥打算去履行与旧友约定的远航。'
  const raw = [
    JSON.stringify({ kind: 'ai-town-director', decision: 'event', seedKey: 'town.event.1', majorChange: null, summary: eventSummary,
      rationale: '清晨可触发的普通生活事件。' }, null, 2) + '\n',
    JSON.stringify({ kind: 'ai-town-director', decision: 'major-change', seedKey: null,
      majorChange: { kind: 'permanent-departure', title: majorTitle, residentKeys: ['town.resident.2'] }, summary: majorSummary,
      rationale: '已经达到可提出重大变化的游戏日。' }),
  ]
  await page.route(baseUrl + '/chat/completions', async route => {
    const request = route.request().postDataJSON()
    expect(request).toMatchObject({ model, stream: false })
    const context = JSON.stringify(request.messages)
    expect(context).toContain('后日谈 AI 小镇导演运行上下文')
    expect(context).not.toContain('只有居民 1 知道的旧事')
    const index = calls++
    if (index === 2) return route.abort('failed')
    return route.fulfill({ json: { choices: [{ message: { content: raw[index] }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 160, completion_tokens: 75, total_tokens: 235 } } })
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const view = () => invoke(client, 'town_player_view', { sessionId: fixture.sessionId })
  const head = (view: ToolResponse) => ({ sessionId: fixture.sessionId, baseSequence: view.result?.baseSequence, baseStateHash: view.result?.baseStateHash })
  const request = async (requestKey: string) => invoke(client, 'town_player_director_generate', { ...head(await view()), requestKey })
  const generate = async (requestKey: string) => {
    const pending = await request(requestKey)
    expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
    await expect(dialog).toContainText(model)
    await approve()
    return waitForOperation(client, pending.operationId!, 'candidate_ready')
  }
  const run = (result: ToolResponse) => ({ sessionId: fixture.sessionId, runId: result.result?.runId,
    expectedLastSequence: result.result?.lastSequence })
  const candidate = (result: ToolResponse) => ({ ...run(result), candidateHash: result.result?.candidateHash })
  try {
    const initial = await view()
    const proposed = await generate('native-town-director-event-candidate')
    expect(proposed.result).toMatchObject({ kind: 'ai-town-director-event-candidate', current: true, eventSequence: null })
    expect((await view()).result?.baseStateHash).toBe(initial.result?.baseStateHash)
    expect((await request('refuse-parallel-director-for-current-town')).state).toBe('conflict')
    const rawRequest = await invoke(client, 'town_player_director_response_read', { ...run(proposed), responseHash: (proposed.result?.responses as string[])[0],
      requestKey: 'disclose-original-town-director-answer' })
    expect(rawRequest.state).toBe('awaiting_author')
    await approve()
    const response = (await waitForOperation(client, rawRequest.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect((await readMcpAttachment(client, response)).toString('utf8')).toBe(raw[0])
    const candidateRead = await invoke(client, 'town_player_director_candidate_read', { ...candidate(proposed), requestKey: 'disclose-exact-native-director-candidate' })
    expect(candidateRead.state).toBe('awaiting_author')
    await approve()
    const candidateFile = (await waitForOperation(client, candidateRead.operationId!, 'completed')).result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, candidateFile)).toString('utf8'))).toMatchObject({ seedKey: 'town.event.1', summary: eventSummary })
    const decide = (value: ToolResponse, requestKey: string) => invoke(client, 'town_player_director_decide', { ...candidate(value), decision: 'adopt', requestKey })
    const firstAdoption = await decide(proposed, 'interrupt-final-native-town-director-receipt')
    expect(firstAdoption.state).toBe('awaiting_author')
    await expect(dialog).toContainText(eventSummary)
    await page.evaluate(async runId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const refuse = (_key: unknown, event: import('../../src/lib/types/agent-run').AgentRunEventRecord) => {
        if (event.runId === runId && event.type === 'verification.accepted') throw Error('MCP QA interrupted town director receipt')
      }
      db.agentRunEvents.hook('creating', refuse)
      ;(window as Window & { clearTownDirectorFault?: () => void }).clearTownDirectorFault = () => db.agentRunEvents.hook('creating').unsubscribe(refuse)
    }, proposed.result?.runId)
    const getRun = (result: ToolResponse) => invoke(client, 'town_player_director_get', { sessionId: fixture.sessionId, runId: result.result?.runId })
    try {
      await approve()
      await waitForOperation(client, firstAdoption.operationId!, 'needs_verification')
    } finally { await page.evaluate(() => (window as Window & { clearTownDirectorFault?: () => void }).clearTownDirectorFault?.()) }
    const partiallyWritten = await getRun(proposed)
    expect(partiallyWritten.result).toMatchObject({ eventType: 'town.event.resolved', receiptHash: null })
    const retry = await decide(partiallyWritten, 'finish-original-town-director-adoption-without-replay')
    expect(retry.state).toBe('awaiting_author')
    await approve()
    const resolved = await waitForOperation(client, retry.operationId!, 'committed')
    expect(resolved.result).toMatchObject({ eventSequence: partiallyWritten.result?.eventSequence, receiptHash: expect.stringMatching(/^[a-f0-9]{64}$/) })
    expect((await view()).result?.baseSequence).toBe(resolved.result?.eventSequence)
    expect(calls).toBe(1)
    await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/ai-town/runtime-api.ts'
      const { readProductRuntimeStateVersion, runAiTownOfflineBatchV1 } = await import(path) as typeof import('../../src/lib/ai-town/runtime-api')
      for (const suffix of [1, 2, 3]) {
        const { sequence, stateHash } = await readProductRuntimeStateVersion(sessionId)
        await runAiTownOfflineBatchV1({ sessionId, baseSequence: sequence, baseStateHash: stateHash, days: 2, commandId: `test.town.director.major.${suffix}` })
      }
    }, fixture.sessionId)
    const major = await generate('native-town-director-major-candidate')
    expect(major.result).toMatchObject({ kind: 'ai-town-director-major-change-candidate', runState: 'awaiting_confirmation' })
    expect((await view()).result?.pendingMajorChanges).toEqual([])
    const majorDecision = await decide(major, 'submit-native-town-director-major-proposal')
    expect(majorDecision.state).toBe('awaiting_author')
    await expect(dialog).toContainText(majorSummary)
    await approve()
    expect((await waitForOperation(client, majorDecision.operationId!, 'committed')).result?.eventType).toBe('town.major-change.proposed')
    const current = await view()
    const [pendingMajor] = current.result?.pendingMajorChanges as Array<{ candidateKey: string; title: string }>
    expect(pendingMajor.title).toBe(majorTitle)
    const finalDecision = await invoke(client, 'town_player_action', { ...head(current), action: { type: 'major-change', candidateKey: pendingMajor.candidateKey,
      decision: 'rejected' }, requestKey: 'reject-major-change-after-separate-author-proposal' })
    expect(finalDecision.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, finalDecision.operationId!, 'committed')).result).toMatchObject({ eventType: 'town.major-change.rejected', pendingMajorChanges: [] })
    const unknown = await request('keep-native-director-unknown-outcome')
    expect(unknown.state).toBe('awaiting_author')
    await approve()
    const paused = await waitForOperation(client, unknown.operationId!, 'needs_verification')
    expect(paused.result).toMatchObject({ runState: 'paused', responses: [] })
    expect((await request('suppress-implicit-resend-after-native-director-loss')).state).toBe('conflict')
    const end = await invoke(client, 'town_player_director_end', { ...run(paused), requestKey: 'end-original-unknown-town-director-run' })
    expect(end.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, end.operationId!, 'cancelled')
    expect(calls).toBe(3)
  } finally { await client.close() }
})

test('MCP reads player-visible character chat and sends a native message with exact audience approval', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { seedChatRuntimeFixture } = await load<typeof import('../helpers/character-chat-fixture')>('/storyforge/tests/helpers/character-chat-fixture.ts')
    const chat = await load<typeof import('../../src/lib/character-interaction/runtime-commands')>('/storyforge/src/lib/character-interaction/runtime-commands.ts')
    const { readProductRuntimeStateVersion } = await load<typeof import('../../src/lib/product/runtime-core')>('/storyforge/src/lib/product/runtime-core.ts')
    const fixture = await seedChatRuntimeFixture(true)
    const { sessionId } = fixture
    const version = await readProductRuntimeStateVersion(sessionId)
    const hidden = await chat.commitInteractionCharacterReply({ sessionId, baseSequence: version.sequence, baseStateHash: version.stateHash,
      commandId: 'native-player-hidden-message', messageId: 'private-aria', text: '只有阿莉娅能看见的秘密',
      speakerKey: 'aria', replyToSequence: fixture.playerSequence, audienceKeys: ['aria'], budgetCost: 1 })
    await chat.saveChatComposerDraftV1({ scope: fixture.scope, sessionId, expectedRevision: 0,
      text: '本地没有发出的草稿', audienceKeys: ['bob'] })
    return { ...fixture, hiddenSequence: hidden.sequence }
  })
  const foreign = await createFixture(page, 'world-engine', '第二个聊天之外的世界')
  await page.goto('./home/settings?project=' + foreign.projectId)
  const outsider = await connect(page, '授权操作当前工作区')
  try { expect((await invoke(outsider, 'chat_player_view', { sessionId: fixture.sessionId })).state).toBe('not_available') }
  finally { await outsider.close() }
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const getView = () => invoke(client, 'chat_player_view', { sessionId: fixture.sessionId })
  const head = (view: ToolResponse) => ({ sessionId: fixture.sessionId, baseSequence: view.result?.baseSequence, baseStateHash: view.result?.baseStateHash })
  try {
    const first = await getView()
    expect(first.state, JSON.stringify(first)).toBe('available')
    expect(first.result).toMatchObject({ canSend: true, messageCount: 1, participants: expect.arrayContaining([{ key: 'aria', name: '阿莉娅' }, { key: 'bob', name: '鲍勃' }]) })
    const hiddenCursor = await invoke(client, 'chat_player_history', { ...head(first), beforeSequence: fixture.hiddenSequence,
      requestKey: 'reject-hidden-chat-cursor' })
    expect(hiddenCursor.state).toBe('not_available')
    const absent = await invoke(client, 'chat_player_send', { ...head(first), requestKey: 'absent-chat-recipient', text: '可以听见我吗？', audienceKeys: ['unavailable'] })
    expect(absent.state).toBe('invalid_input')
    const text = '请看看钟楼里的信。\n  暂时只告诉你。'
    const write = await invoke(client, 'chat_player_send', { ...head(first), requestKey: 'author-approved-chat-player', text, audienceKeys: ['aria'] })
    expect(write.state, JSON.stringify(write)).toBe('awaiting_author')
    await expect(dialog).toContainText('指定在场角色')
    await expect(dialog).toContainText('阿莉娅')
    expect(await getView()).toEqual(first)
    await approve()
    const sent = await waitForOperation(client, write.operationId!, 'committed')
    expect(sent.result?.message).toMatchObject({ role: 'player', text, audienceKeys: ['aria'] })
    await simulateMcpReplyLoss(page, write.operationId!)
    expect((await waitForOperation(client, write.operationId!, 'committed')).result).toEqual(sent.result)
    const stale = await invoke(client, 'chat_player_send', { ...head(first), requestKey: 'reject-old-chat-save', text, audienceKeys: null })
    expect(stale.state).toBe('conflict')
    const current = await getView()
    const disclosure = await invoke(client, 'chat_player_history', { ...head(current), requestKey: 'player-visible-chat-history' })
    expect(disclosure.state, JSON.stringify(disclosure)).toBe('awaiting_author')
    await approve()
    const disclosed = await waitForOperation(client, disclosure.operationId!, 'completed')
    const messages = JSON.parse((await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)).toString('utf8'))
    expect(messages).toHaveLength(2)
    expect(messages[1]).toMatchObject({ text, role: 'player' })
    expect(JSON.stringify(messages)).not.toContain('只有阿莉娅能看见的秘密')
    expect(await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.productRuntimeSessions.get(sessionId))?.chatComposerDraft?.text
    }, fixture.sessionId)).toBe('本地没有发出的草稿')
    const checkpointing = await invoke(client, 'chat_player_checkpoint_save', { ...head(current),
      name: '打开钟楼之前', requestKey: 'record-native-chat-checkpoint' })
    expect(checkpointing.state).toBe('awaiting_author')
    await expect(dialog).toContainText('打开钟楼之前')
    await approve()
    const checkpoint = await waitForOperation(client, checkpointing.operationId!, 'committed')
    expect(checkpoint.result).toMatchObject({ name: '打开钟楼之前', checkpointHash: current.result?.baseStateHash,
      throughSequence: current.result?.baseSequence })
    await simulateMcpReplyLoss(page, checkpointing.operationId!)
    expect((await waitForOperation(client, checkpointing.operationId!, 'committed')).result).toEqual(checkpoint.result)
    const listing = await invoke(client, 'chat_player_checkpoint_list', { sessionId: fixture.sessionId })
    expect(listing.result?.checkpoints).toEqual([checkpoint.result])
    const following = await invoke(client, 'chat_player_send', { ...head(current), requestKey: 'advance-chat-parent-before-fork',
      text: '我去了钟楼，留下一封不同的信。', audienceKeys: null })
    await approve()
    await waitForOperation(client, following.operationId!, 'committed')
    const rejected = await invoke(client, 'chat_player_fork', { sessionId: fixture.sessionId, title: '旧存档头',
      source: { kind: 'head', baseSequence: current.result?.baseSequence, baseStateHash: current.result?.baseStateHash },
      requestKey: 'reject-stale-chat-fork-head' })
    expect(rejected.state).toBe('conflict')
    const forking = await invoke(client, 'chat_player_fork', { sessionId: fixture.sessionId, title: '另一封信的存档',
      source: { kind: 'checkpoint', checkpointId: checkpoint.result?.checkpointId, checkpointHash: checkpoint.result?.checkpointHash },
      requestKey: 'fork-selected-chat-checkpoint' })
    expect(forking.state).toBe('awaiting_author')
    await expect(dialog).toContainText('打开钟楼之前')
    await approve()
    const branch = await waitForOperation(client, forking.operationId!, 'committed')
    expect(branch.result).toMatchObject({ title: '另一封信的存档', parentSessionId: fixture.sessionId,
      parentThroughSequence: current.result?.baseSequence })
    await simulateMcpReplyLoss(page, forking.operationId!)
    expect((await waitForOperation(client, forking.operationId!, 'committed')).result).toEqual(branch.result)
    const branchView = await invoke(client, 'chat_player_view', { sessionId: branch.result?.sessionId })
    expect(branchView.result).toMatchObject({ baseSequence: 0, messageCount: 2, runtimeSourceHash: current.result?.runtimeSourceHash })
    expect((await getView()).result?.messageCount).toBe(3)
    const earlier = await invoke(client, 'chat_player_history', { ...head(branchView), sessionId: branch.result?.sessionId,
      beforeSequence: -1, requestKey: 'read-inherited-chat-history' })
    expect(earlier.state).toBe('awaiting_author')
    await approve()
    expect((await waitForOperation(client, earlier.operationId!, 'completed')).result?.count).toBe(1)
  } finally { await client.close() }
})

test('MCP confirms a character reply model, then discloses and adopts the original native candidate', async ({ page }) => {
  test.setTimeout(135_000)
  const baseUrl = 'https://storyforge-chat-reply.invalid/v1'
  const model = 'storyforge-chat-reply-fixture'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-ai-config', JSON.stringify({ provider: 'custom', apiKey: 'chat-fixture-only',
      model, baseUrl, maxTokens: 4096, temperature: 0 }))
  }, { baseUrl, model })
  await installBrowserServiceCapacityFixtureV1(page, { provider: 'custom', baseUrl, model }, 64_000)
  let calls = 0
  const replyText = '钟楼在晴夜也会鸣响。\n但今晚只响了一次。'
  let replyToSequence: number
  await page.route(baseUrl + '/chat/completions', async route => {
    calls++
    expect(route.request().postDataJSON()).toMatchObject({ model })
    await route.fulfill({ json: { choices: [{ message: { content: JSON.stringify({
      kind: 'character-reply', text: replyText, replyToSequence, audienceKeys: ['player'], budgetCost: 0, disclosures: [],
    }) }, finish_reason: 'stop' }], usage: { prompt_tokens: 42, completion_tokens: 20, total_tokens: 62 } } })
  })
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const path = '/storyforge/tests/helpers/character-chat-fixture.ts'
    const { seedChatRuntimeFixture } = await import(path) as typeof import('../helpers/character-chat-fixture')
    return seedChatRuntimeFixture()
  })
  replyToSequence = fixture.playerSequence
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const changeModel = (name: string) => page.evaluate(async name => {
    const path = '/storyforge/src/stores/ai-config.ts'
    const { useAIConfigStore } = await import(path) as typeof import('../../src/stores/ai-config')
    useAIConfigStore.getState().setConfig({ model: name })
  }, name)
  try {
    const before = await invoke(client, 'chat_player_view', { sessionId: fixture.sessionId })
    const args = { sessionId: fixture.sessionId, baseSequence: before.result?.baseSequence, baseStateHash: before.result?.baseStateHash,
      replyToSequence, participantKey: 'aria' }
    const stale = await invoke(client, 'chat_player_reply_generate', { ...args, requestKey: 'expired-chat-model-confirmation' })
    expect(stale.state, JSON.stringify(stale)).toBe('awaiting_author')
    await expect(dialog).toContainText(model)
    await expect(dialog).toContainText('阿莉娅')
    await changeModel('different-fixture-model')
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    expect(calls).toBe(0)
    await changeModel(model)
    const pending = await invoke(client, 'chat_player_reply_generate', { ...args, requestKey: 'approved-exact-chat-reply' })
    expect(pending.state).toBe('awaiting_author')
    await approve()
    const generated = await waitForOperation(client, pending.operationId!, 'candidate_ready')
    expect(generated.result).toMatchObject({ playerVisible: true, runId: expect.any(Number), candidateHash: expect.any(String) })
    const candidate = { sessionId: fixture.sessionId, runId: generated.result?.runId, candidateHash: generated.result?.candidateHash,
      expectedLastSequence: generated.result?.lastSequence }
    expect((await invoke(client, 'chat_player_reply_generate', { ...args, requestKey: 'reject-duplicate-unsettled-chat-reply' })).state).toBe('conflict')
    expect((await invoke(client, 'chat_player_view', { sessionId: fixture.sessionId })).result?.messageCount).toBe(before.result?.messageCount)
    const read = await invoke(client, 'chat_player_reply_read', { ...candidate, requestKey: 'disclose-original-chat-reply' })
    expect(read.state, JSON.stringify(read)).toBe('awaiting_author')
    await approve()
    const revealed = await waitForOperation(client, read.operationId!, 'completed')
    expect((await readMcpAttachment(client, revealed.result?.attachment as McpTestAttachment)).toString('utf8')).toBe(replyText)
    const adopting = await invoke(client, 'chat_player_reply_decide', { ...candidate, requestKey: 'adopt-exact-chat-reply', decision: 'adopt' })
    expect(adopting.state).toBe('awaiting_author')
    await approve()
    const adopted = await waitForOperation(client, adopting.operationId!, 'committed')
    expect(adopted.result).toMatchObject({ status: 'completed', eventSequence: expect.any(Number), receiptHash: expect.any(String) })
    await simulateMcpReplyLoss(page, adopting.operationId!)
    expect((await waitForOperation(client, adopting.operationId!, 'committed')).result).toEqual(adopted.result)
    expect((await invoke(client, 'chat_player_view', { sessionId: fixture.sessionId })).result?.messageCount).toBe(2)
    const current = await invoke(client, 'chat_player_view', { sessionId: fixture.sessionId })
    const newMessage = await invoke(client, 'chat_player_send', { sessionId: fixture.sessionId,
      baseSequence: current.result?.baseSequence, baseStateHash: current.result?.baseStateHash, text: '为什么只响了一次？',
      audienceKeys: null, requestKey: 'chat-message-for-discarded-reply' })
    await approve()
    const withNew = await waitForOperation(client, newMessage.operationId!, 'committed')
    replyToSequence = Number(withNew.result?.eventSequence)
    const second = await invoke(client, 'chat_player_reply_generate', { ...args, baseSequence: withNew.result?.baseSequence,
      baseStateHash: withNew.result?.baseStateHash, replyToSequence, requestKey: 'generate-reply-for-discard' })
    await approve()
    const secondCandidate = await waitForOperation(client, second.operationId!, 'candidate_ready')
    const discard = await invoke(client, 'chat_player_reply_decide', { sessionId: fixture.sessionId, runId: secondCandidate.result?.runId,
      candidateHash: secondCandidate.result?.candidateHash, expectedLastSequence: secondCandidate.result?.lastSequence,
      decision: 'discard', requestKey: 'discard-second-chat-reply' })
    expect(discard.state).toBe('awaiting_author')
    await approve()
    await waitForOperation(client, discard.operationId!, 'cancelled')
    expect((await invoke(client, 'chat_player_view', { sessionId: fixture.sessionId })).result?.messageCount).toBe(3)
    expect(calls).toBe(2)
  } finally { await client.close() }
})

test('MCP records independent human tabletop consent, opens play and restores a verified checkpoint', async ({ page }) => {
  test.setTimeout(120_000)
  await page.addInitScript(() => localStorage.setItem('storyforge:ttrpg:open-preview:v1', '1'))
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const path = '/storyforge/tests/helpers/open-ttrpg-session.ts'
    const { seedOpenTtrpgSessionV1, OPEN_HUMAN_VIEWER } = await import(path) as typeof import('../helpers/open-ttrpg-session')
    const table = await seedOpenTtrpgSessionV1('开团约定', runtime => { runtime.ttrpg!.campaign.gmMode = 'human' })
    return { scope: table.scope, sessionId: table.sessionId, title: table.session.title, player: OPEN_HUMAN_VIEWER,
      host: 'viewer.gm', agreement: table.campaign.sessionZero }
  })
  await page.goto('./home/settings?project=' + fixture.scope.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const lobby = () => invoke(client, 'ttrpg_open_table_catalog', { sessionId: fixture.sessionId })
  const seatArgs = async (role: 'player' | 'host', viewerKey: string) => {
    const current = await lobby()
    expect(current.state).toBe('available')
    const seats = current.result?.seats as { role: string; viewerKey: string; revision: number }[]
    return { sessionId: fixture.sessionId, role, viewerKey, baseSequence: current.result?.baseSequence,
      baseStateHash: current.result?.baseStateHash, seatRevision: seats.find(seat => seat.viewerKey === viewerKey && seat.role === role)!.revision }
  }
  try {
    const starting = await lobby()
    expect(starting.result).toMatchObject({ started: false, sessionZeroComplete: false, seats: expect.arrayContaining([
      expect.objectContaining({ viewerKey: fixture.player, claimed: false }), expect.objectContaining({ viewerKey: fixture.host, claimed: false }),
    ]) })
    const host = await seatArgs('host', fixture.host)
    expect((await invoke(client, 'ttrpg_open_seat_claim', { ...host, viewerKey: fixture.player, aiAdviceAllowed: false,
      requestKey: 'reject-player-posing-as-host-for-seat-consent' })).state).toBe('not_available')
    expect((await invoke(client, 'ttrpg_open_seat_claim', { ...host, aiAdviceAllowed: true,
      requestKey: 'host-has-no-player-ai-advice-consent' })).state).toBe('invalid_input')
    const player = await seatArgs('player', fixture.player)
    const stale = await invoke(client, 'ttrpg_open_seat_claim', { ...player, aiAdviceAllowed: true, requestKey: 'stale-player-seat-consent' })
    expect(stale.state, JSON.stringify(stale)).toBe('awaiting_author')
    await expect(dialog).toContainText(fixture.agreement.premise)
    await expect(dialog).toContainText(fixture.agreement.pauseSignal)
    await page.evaluate(async input => {
      const path = '/storyforge/src/lib/ttrpg/open-table-service.ts'
      const { consentTtrpgOpenTableSeatV1 } = await import(path) as typeof import('../../src/lib/ttrpg/open-table-service')
      await consentTtrpgOpenTableSeatV1({ ...input, aiAdviceAllowed: false })
    }, { scope: fixture.scope, sessionId: fixture.sessionId, viewerKey: fixture.player })
    await approve()
    await waitForOperation(client, stale.operationId!, 'conflict')
    const fresh = await seatArgs('player', fixture.player)
    expect(fresh.seatRevision).toBe(player.seatRevision + 1)
    const claim = await invoke(client, 'ttrpg_open_seat_claim', { ...fresh, aiAdviceAllowed: true, requestKey: 'claim-my-player-seat' })
    expect(claim.state, JSON.stringify(claim)).toBe('awaiting_author')
    await expect(dialog).toContainText('允许 AI 根据本人的角色资料提供建议')
    await approve()
    const claimed = await waitForOperation(client, claim.operationId!, 'committed')
    expect(claimed.result).toMatchObject({ claimed: true, seatKey: 'seat.hero', aiAdviceAllowed: true, revision: fresh.seatRevision + 1 })
    await simulateMcpReplyLoss(page, claim.operationId!)
    expect((await waitForOperation(client, claim.operationId!, 'committed')).result).toEqual(claimed.result)
    expect((await lobby()).result?.seats).toEqual(expect.arrayContaining([expect.objectContaining({ viewerKey: fixture.host, claimed: false })]))
    const openingArgs = async (role: 'player' | 'host', viewerKey: string) => {
      const current = await lobby()
      return { sessionId: fixture.sessionId, role, viewerKey, baseSequence: current.result?.baseSequence,
        baseStateHash: current.result?.baseStateHash, acceptedItemKeys: current.result?.requiredItemKeys }
    }
    expect((await invoke(client, 'ttrpg_open_start', { ...await openingArgs('player', fixture.player), requestKey: 'refuse-incomplete-native-seating' })).state).toBe('conflict')
    const claimHost = await invoke(client, 'ttrpg_open_seat_claim', { ...host, aiAdviceAllowed: false, requestKey: 'claim-my-host-seat' })
    expect(claimHost.state, JSON.stringify(claimHost)).toBe('awaiting_author')
    await expect(dialog).toContainText('真人主持席')
    await approve()
    expect((await waitForOperation(client, claimHost.operationId!, 'committed')).result).toMatchObject({ claimed: true, aiAdviceAllowed: false })
    expect((await lobby()).result).toMatchObject({ started: false, sessionZeroComplete: false, seats: expect.arrayContaining([
      expect.objectContaining({ viewerKey: fixture.player, claimed: true }), expect.objectContaining({ viewerKey: fixture.host, claimed: true }),
    ]) })
    const ready = await openingArgs('host', fixture.host)
    expect((await invoke(client, 'ttrpg_open_start', { ...ready, acceptedItemKeys: ['unknown-agreement'], requestKey: 'refuse-wrong-opening-agreement' })).state).toBe('invalid_input')
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const original = db.productRuntimeEvents.add.bind(db.productRuntimeEvents)
      db.productRuntimeEvents.add = async row => {
        if (row.type === 'ttrpg.open.run.started') {
          db.productRuntimeEvents.add = original
          throw Error('fixture interrupted between Session Zero and the native start')
        }
        return original(row)
      }
    })
    const first = await invoke(client, 'ttrpg_open_start', { ...ready, requestKey: 'start-reviewed-tabletop-agreement' })
    expect(first.state, JSON.stringify(first)).toBe('awaiting_author')
    await expect(dialog).toContainText('全体真人已分别确认')
    await approve()
    const partial = await waitForOperation(client, first.operationId!, 'needs_verification')
    expect(partial.result).toMatchObject({ sessionZeroSequence: expect.any(Number), started: false, startSequence: null })
    expect((await lobby()).result).toMatchObject({ started: false, sessionZeroComplete: true })
    expect((await invoke(client, 'ttrpg_open_start', { ...await openingArgs('player', fixture.player), requestKey: 'refuse-player-replacing-original-host-opening' })).state).toBe('not_available')
    const again = await invoke(client, 'ttrpg_open_start', { ...await openingArgs('host', fixture.host), requestKey: 'resume-with-original-session-zero' })
    expect(again.state, JSON.stringify(again)).toBe('awaiting_author')
    await approve()
    const opened = await waitForOperation(client, again.operationId!, 'committed')
    expect(opened.result).toMatchObject({ sessionZeroSequence: partial.result?.sessionZeroSequence, started: true,
      startSequence: Number(partial.result?.sessionZeroSequence) + 1, pendingOpenings: 0, openingSequences: expect.arrayContaining([expect.any(Number)]) })
    await simulateMcpReplyLoss(page, again.operationId!)
    expect((await waitForOperation(client, again.operationId!, 'committed')).result).toEqual(opened.result)
    expect((await waitForOperation(client, first.operationId!, 'committed')).result).toEqual(opened.result)
    expect((await lobby()).result).toMatchObject({ started: true, sessionZeroComplete: true })
    expect((await invoke(client, 'ttrpg_open_start', { ...await openingArgs('host', fixture.host), requestKey: 'decline-already-open-tabletop' })).state).toBe('conflict')
    const current = await lobby()
    const currentHead = { baseSequence: current.result?.baseSequence, baseStateHash: current.result?.baseStateHash }
    const save = await invoke(client, 'ttrpg_open_checkpoint_save', { sessionId: fixture.sessionId, ...currentHead,
      name: '原生开局检查点', requestKey: 'save-tabletop-opening-checkpoint' })
    expect(save.state, JSON.stringify(save)).toBe('awaiting_author')
    await expect(dialog).toContainText('原生开局检查点')
    await approve()
    const checkpoint = await waitForOperation(client, save.operationId!, 'committed')
    expect(checkpoint.result).toMatchObject({ name: '原生开局检查点', throughSequence: currentHead.baseSequence,
      checkpointHash: currentHead.baseStateHash, sessionId: fixture.sessionId })
    await simulateMcpReplyLoss(page, save.operationId!)
    expect((await waitForOperation(client, save.operationId!, 'committed')).result).toEqual(checkpoint.result)
    const saved = await invoke(client, 'ttrpg_open_checkpoint_list', { sessionId: fixture.sessionId })
    expect(saved.result?.checkpoints).toEqual([checkpoint.result])
    expect(checkpoint.result?.stateJson).toBeUndefined()
    await page.evaluate(async input => {
      const path = '/storyforge/src/lib/ttrpg/open-table-service.ts'
      const { sendTtrpgOpenTableMessageV1 } = await import(path) as typeof import('../../src/lib/ttrpg/open-table-service')
      await sendTtrpgOpenTableMessageV1({ ...input, submissionKey: 'mcp.parent.table.after-checkpoint',
        request: { kind: 'rules-question', audience: 'party', text: '原团局检查点之后的留言。' } })
    }, { scope: fixture.scope, sessionId: fixture.sessionId, viewerKey: fixture.player })
    const staleFork = await invoke(client, 'ttrpg_open_fork', { sessionId: fixture.sessionId, title: '过期的当前存档',
      source: { kind: 'head', ...currentHead }, requestKey: 'reject-outdated-current-tabletop-head' })
    expect(staleFork.state).toBe('conflict')
    const source = { kind: 'checkpoint', checkpointId: checkpoint.result?.checkpointId, checkpointHash: checkpoint.result?.checkpointHash }
    expect((await invoke(client, 'ttrpg_open_fork', { sessionId: fixture.sessionId, title: '未核验的恢复分支',
      source: { ...source, checkpointHash: '0'.repeat(64) }, requestKey: 'reject-mismatched-tabletop-checkpoint' })).state).toBe('conflict')
    const fork = await invoke(client, 'ttrpg_open_fork', { sessionId: fixture.sessionId, source,
      requestKey: 'continue-from-exact-original-tabletop-checkpoint' })
    expect(fork.state, JSON.stringify(fork)).toBe('awaiting_author')
    await expect(dialog).toContainText('新分支将重新确认开局约定和席位授权')
    await approve()
    const branch = await waitForOperation(client, fork.operationId!, 'committed')
    expect(branch.result).toMatchObject({ title: fixture.title + ' · 原生开局检查点', parentSessionId: fixture.sessionId,
      parentThroughSequence: currentHead.baseSequence, requiresSessionZero: true })
    const child = Number(branch.result?.sessionId)
    expect(child).toBeGreaterThan(fixture.sessionId)
    await simulateMcpReplyLoss(page, fork.operationId!)
    expect((await waitForOperation(client, fork.operationId!, 'committed')).result).toEqual(branch.result)
    const childView = await invoke(client, 'ttrpg_open_table_catalog', { sessionId: child })
    expect(childView.result).toMatchObject({ started: false, sessionZeroComplete: false })
    expect((await lobby()).result).toMatchObject({ started: true, sessionZeroComplete: true, baseSequence: Number(currentHead.baseSequence) + 1 })
    expect((await invoke(client, 'ttrpg_open_checkpoint_list', { sessionId: child,
      beforeCheckpointId: source.checkpointId })).state).toBe('not_available')
  } finally { await client.close() }
})

test('MCP discloses an open tabletop projection and discussion only for the approved native seat', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { seedTableConversationV1 } = await load<typeof import('../helpers/open-ttrpg-table-conversation')>('/storyforge/tests/helpers/open-ttrpg-table-conversation.ts')
    const { sendTtrpgOpenTableMessageV1 } = await load<typeof import('../../src/lib/ttrpg/open-table-service')>('/storyforge/src/lib/ttrpg/open-table-service.ts')
    const x = await seedTableConversationV1(true)
    await sendTtrpgOpenTableMessageV1({ ...x.input, submissionKey: 'mcp.initial.private-question',
      request: { kind: 'rules-question', audience: 'host-private', text: '只有主持和提问者能看到的字条。' } })
    return { projectId: x.f.scope.projectId, sessionId: x.f.sessionId, player: x.input, other: x.other, host: x.host }
  })
  const foreign = await createFixture(page, 'world-engine', '跑团以外的另一工作区')
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const enablePreview = () => page.evaluate(async () => {
    const path = '/storyforge/src/lib/ttrpg/open-preview-preferences.ts'
    const { saveTtrpgOpenPreviewEnabledV1 } = await import(path) as typeof import('../../src/lib/ttrpg/open-preview-preferences')
    saveTtrpgOpenPreviewEnabledV1(true)
  })
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const catalog = () => invoke(client, 'ttrpg_open_table_catalog', { sessionId: fixture.sessionId })
  const head = (row: ToolResponse) => ({ sessionId: fixture.sessionId, baseSequence: row.result?.baseSequence, baseStateHash: row.result?.baseStateHash })
  try {
    if (process.env.VITE_ENABLE_TTRPG_OPEN_PREVIEW !== '1') expect((await catalog()).state).toBe('not_available')
    await enablePreview()
    const lobby = await catalog()
    expect(lobby.state, JSON.stringify(lobby)).toBe('available')
    expect(lobby.result?.seats).toEqual(expect.arrayContaining([
      expect.objectContaining({ role: 'player', viewerKey: fixture.player.viewerKey, claimed: true }),
      expect.objectContaining({ role: 'host', viewerKey: fixture.host.viewerKey, claimed: true }),
    ]))
    const mismatch = await invoke(client, 'ttrpg_open_table_read', { ...head(lobby), role: 'host', viewerKey: fixture.player.viewerKey,
      requestKey: 'deny-impersonated-host-seat' })
    expect(mismatch.state).toBe('not_available')
    const pending = await invoke(client, 'ttrpg_open_discussion_read', { ...head(lobby), role: 'host', viewerKey: fixture.host.viewerKey,
      requestKey: 'read-stale-open-table-conversation' })
    expect(pending.state).toBe('awaiting_author')
    await expect(dialog).toContainText('真人主持席')
    await page.evaluate(async player => {
      const path = '/storyforge/src/lib/ttrpg/open-table-service.ts'
      const { sendTtrpgOpenTableMessageV1 } = await import(path) as typeof import('../../src/lib/ttrpg/open-table-service')
      await sendTtrpgOpenTableMessageV1({ ...player, submissionKey: 'mcp.initial.public-question',
        request: { kind: 'rules-question', audience: 'party', text: '所有人都能查看的一条桌面问题。' } })
    }, fixture.player)
    await approve()
    await waitForOperation(client, pending.operationId!, 'conflict')
    let current = await catalog()
    const read = async (tool: string, role: 'player' | 'host', viewerKey: string, requestKey: string) => {
      const pending = await invoke(client, tool, { ...head(current), role, viewerKey, requestKey })
      expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
      await approve()
      const result = await waitForOperation(client, pending.operationId!, 'completed')
      const attachment = result.result?.attachment as McpTestAttachment
      const content = JSON.parse((await readMcpAttachment(client, attachment)).toString('utf8'))
      await invoke(client, 'attachment_release', { attachmentId: attachment.id })
      return content
    }
    const player = await read('ttrpg_open_table_read', 'player', fixture.other.viewerKey, 'read-native-claimed-player-table')
    expect(player.player).toMatchObject({ viewerKey: fixture.other.viewerKey })
    expect(player.host).toBeUndefined()
    const host = await read('ttrpg_open_table_read', 'host', fixture.host.viewerKey, 'read-native-claimed-host-table')
    expect(host.host).toMatchObject({ canHumanHost: true })
    const hostMessages = await read('ttrpg_open_discussion_read', 'host', fixture.host.viewerKey, 'host-native-discussion')
    expect(hostMessages.messages).toMatchObject([{ text: '只有主持和提问者能看到的字条。' }, { text: '所有人都能查看的一条桌面问题。' }])
    const playerMessages = await read('ttrpg_open_discussion_read', 'player', fixture.other.viewerKey, 'player-native-discussion')
    expect(playerMessages.messages).toMatchObject([{ text: '所有人都能查看的一条桌面问题。' }])
    const message = { kind: 'rules-answer', questionKey: hostMessages.messages[0].key, text: '这条规则按原约定执行。\n字条仍只留在两个席位。' }
    const denied = await invoke(client, 'ttrpg_open_discussion_send', { ...head(current), role: 'player', viewerKey: fixture.other.viewerKey, message,
      requestKey: 'deny-player-role-rules-answer' })
    expect(denied.state).toBe('not_available')
    const answer = await invoke(client, 'ttrpg_open_discussion_send', { ...head(current), role: 'host', viewerKey: fixture.host.viewerKey, message,
      requestKey: 'native-host-rules-answer' })
    expect(answer.state, JSON.stringify(answer)).toBe('awaiting_author')
    await expect(dialog).toContainText('仅提问者与主持可见')
    await expect(dialog).toContainText(hostMessages.messages[0].text)
    await approve()
    const saved = await waitForOperation(client, answer.operationId!, 'committed')
    expect(saved.result).toMatchObject({ ...message, audience: 'host-private', messageKey: expect.any(String) })
    await simulateMcpReplyLoss(page, answer.operationId!)
    expect((await waitForOperation(client, answer.operationId!, 'committed')).result).toEqual(saved.result)
    current = await catalog()
    const originatorMessages = await read('ttrpg_open_discussion_read', 'player', fixture.player.viewerKey, 'original-player-still-sees-private-answer')
    expect(originatorMessages.messages[2]).toMatchObject({ text: message.text, key: saved.result?.messageKey })
    const otherAfterAnswer = await read('ttrpg_open_discussion_read', 'player', fixture.other.viewerKey, 'other-player-cannot-see-private-answer')
    expect(otherAfterAnswer.messages).toEqual(playerMessages.messages)
    const hostAfterAnswer = await read('ttrpg_open_table_read', 'host', fixture.host.viewerKey, 'discussion-does-not-advance-fiction')
    expect(hostAfterAnswer.host.worldTurn).toBe(0)
    const rulesRequest = await invoke(client, 'ttrpg_open_manual_catalog', { ...head(current), viewerKey: fixture.player.viewerKey,
      requestKey: 'approve-original-manual-catalog' })
    expect(rulesRequest.state).toBe('awaiting_author')
    await expect(dialog).toContainText('玩家可见规则')
    await approve()
    const ruleResult = await waitForOperation(client, rulesRequest.operationId!, 'completed')
    const ruleAttachment = ruleResult.result?.attachment as McpTestAttachment
    const ruleCatalog = JSON.parse((await readMcpAttachment(client, ruleAttachment)).toString('utf8')) as
      Awaited<ReturnType<typeof import('../../src/lib/ttrpg/open-table-service').readTtrpgOpenManualActionCatalogV1>>
    await invoke(client, 'attachment_release', { attachmentId: ruleAttachment.id })
    expect(ruleCatalog.canPropose).toBe(true)
    const selected = ruleCatalog.rules.find(rule => rule.route === 'existing-action' && rule.available && rule.targets.length)!
    const effectBindings: Record<string, Record<string, string | null>> = Object.fromEntries(selected.templateKeys.map(key => [key, {}]))
    for (const parameter of selected.parameters) (effectBindings[parameter.templateKey] ??= {})[parameter.parameterKey] = parameter.options[0]?.key ?? null
    const submission = { ...head(current), viewerKey: fixture.player.viewerKey, basisHash: ruleCatalog.basisHash,
      rawInput: '我按这条规则检查当前桌面里的对象。',
      rule: { route: selected.route, ruleKey: selected.ruleKey, interactionKey: selected.interactionKey, targetKey: selected.targets[0].key, effectBindings } }
    const wrong = await invoke(client, 'ttrpg_open_manual_propose', { ...submission, requestKey: 'reject-stale-native-rule-catalog', basisHash: '0'.repeat(64) })
    expect(wrong.state).toBe('conflict')
    const propose = await invoke(client, 'ttrpg_open_manual_propose', { ...submission, requestKey: 'native-manual-table-action-submission' })
    expect(propose.state, JSON.stringify(propose)).toBe('awaiting_author')
    await expect(dialog).toContainText(selected.label)
    expect((await catalog()).result?.baseSequence).toBe(current.result?.baseSequence)
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const original = db.productRuntimeEvents.add.bind(db.productRuntimeEvents)
      db.productRuntimeEvents.add = async row => {
        if (row.type === 'ttrpg.open.operation.started') {
          db.productRuntimeEvents.add = original
          throw Error('fixture interrupted after the manual authorization was saved')
        }
        return original(row)
      }
    })
    await approve()
    const interrupted = await waitForOperation(client, propose.operationId!, 'needs_verification')
    expect(interrupted.result).toMatchObject({ epochKey: expect.any(String), operationKey: null, epochStatus: 'active' })
    current = await catalog()
    const resumeArgs = { ...head(current), epochKey: interrupted.result?.epochKey, viewerKey: fixture.player.viewerKey }
    const invalidResume = await invoke(client, 'ttrpg_open_manual_resume', { ...resumeArgs, viewerKey: fixture.other.viewerKey,
      requestKey: 'refuse-other-player-resuming-the-action' })
    expect(invalidResume.state).toBe('not_available')
    const resume = await invoke(client, 'ttrpg_open_manual_resume', { ...resumeArgs, requestKey: 'resume-the-original-native-authority' })
    expect(resume.state, JSON.stringify(resume)).toBe('awaiting_author')
    await expect(dialog).toContainText(submission.rawInput)
    await approve()
    const proposed = await waitForOperation(client, resume.operationId!, 'committed')
    expect(proposed.result).toMatchObject({ epochKey: interrupted.result?.epochKey, authorizationSequence: interrupted.result?.savedSequence,
      operationKey: expect.any(String), operationStatus: 'awaiting-approval' })
    expect(proposed.result?.proposalSequence).toBe(Number(interrupted.result?.savedSequence) + 1)
    await simulateMcpReplyLoss(page, resume.operationId!)
    expect((await waitForOperation(client, resume.operationId!, 'committed')).result).toEqual(proposed.result)
    expect((await waitForOperation(client, propose.operationId!, 'committed')).result?.operationKey).toBe(proposed.result?.operationKey)
    expect((await invoke(client, 'ttrpg_open_manual_resume', { ...head(await catalog()), epochKey: resumeArgs.epochKey, viewerKey: resumeArgs.viewerKey,
      requestKey: 'refuse-second-native-proposal-for-the-same-window' })).state).toBe('conflict')
    current = await catalog()
    const pendingPlayer = await read('ttrpg_open_table_read', 'player', fixture.player.viewerKey, 'original-player-risk-is-still-pending')
    expect(pendingPlayer.player.operation).toMatchObject({ operationKey: proposed.result?.operationKey, status: 'awaiting-approval' })
    const risk = { ...head(current), role: 'player', viewerKey: fixture.player.viewerKey, operationKey: proposed.result?.operationKey,
      actorKey: pendingPlayer.player.operation.approvals[0].actorKey, riskHash: pendingPlayer.player.operation.riskHash, decision: 'reject' }
    const wrongRisk = await invoke(client, 'ttrpg_open_risk_decide', { ...risk, riskHash: '0'.repeat(64), requestKey: 'reject-stale-native-risk-hash' })
    expect(wrongRisk.state).toBe('conflict')
    const anotherSeat = await invoke(client, 'ttrpg_open_risk_decide', { ...risk, viewerKey: fixture.other.viewerKey,
      requestKey: 'reject-different-player-approval' })
    expect(anotherSeat.state).toBe('not_available')
    const confirmation = await invoke(client, 'ttrpg_open_risk_decide', { ...risk, requestKey: 'player-refuses-native-tabletop-risk' })
    expect(confirmation.state, JSON.stringify(confirmation)).toBe('awaiting_author')
    await expect(dialog).toContainText('拒绝风险')
    await approve()
    const rejected = await waitForOperation(client, confirmation.operationId!, 'committed')
    expect(rejected.result).toMatchObject({ operationKey: risk.operationKey, actorKey: risk.actorKey, riskHash: risk.riskHash, decision: 'reject' })
    await simulateMcpReplyLoss(page, confirmation.operationId!)
    expect((await waitForOperation(client, confirmation.operationId!, 'committed')).result).toEqual(rejected.result)
    current = await catalog()
    const afterRejection = await read('ttrpg_open_table_read', 'host', fixture.host.viewerKey, 'rejected-risk-does-not-resolve-or-advance')
    expect(afterRejection.host).toMatchObject({ operation: null, worldTurn: 0 })
  } finally { await client.close() }
  await page.goto('./home/settings?project=' + foreign.projectId)
  const outsider = await connect(page, '授权操作当前工作区')
  try { expect((await invoke(outsider, 'ttrpg_open_table_catalog', { sessionId: fixture.sessionId })).state).toBe('not_available') }
  finally { await outsider.close() }
})

test('MCP settles an authorized open tabletop check and resumes its original dice result after interruption', async ({ page }) => {
  test.setTimeout(150_000)
  await page.addInitScript(() => localStorage.setItem('storyforge:ttrpg:open-preview:v1', '1'))
  await openHome(page)
  const fixture = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const manual = await load<typeof import('../helpers/open-ttrpg-manual')>('/storyforge/tests/helpers/open-ttrpg-manual.ts')
    const table = await load<typeof import('../../src/lib/ttrpg/open-table-service')>('/storyforge/src/lib/ttrpg/open-table-service.ts')
    const x = await manual.seedManualTableV1()
    const { request } = manual.firstManualRequestV1(x.catalog, 'generic-check')
    const submitted = await table.proposeTtrpgOpenManualActionV1({ ...x.input, request, rawInput: '我检查眼前可见的线索。',
      basisHash: x.catalog.basisHash, submissionKey: 'mcp-check-with-real-dice' })
    const host = (await table.readTtrpgOpenHostTableV1(x.host)).host?.operation
    if (host?.status === 'awaiting-approval' && host.risk.reviewable) {
      for (const { actorKey } of host.approvals) await table.confirmTtrpgOpenHostRiskV1({ ...x.host, operationKey: submitted.operationKey,
        actorKey, decision: 'approve', riskHash: host.riskHash })
    }
    const player = (await table.readTtrpgOpenTableV1(x.input)).player?.operation
    if (!player) throw Error('Fixture did not reach the native risk review.')
    return { projectId: x.f.scope.projectId, sessionId: x.f.sessionId, viewerKey: x.input.viewerKey,
      hostViewerKey: x.host.viewerKey, operationKey: submitted.operationKey, planHash: player.frozenPlanHash,
      riskHash: player.riskHash, approvals: player.approvals }
  })
  await page.goto('./home/settings?project=' + fixture.projectId)
  const client = await connect(page, '授权操作当前工作区')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
  const head = async () => {
    const lobby = await invoke(client, 'ttrpg_open_table_catalog', { sessionId: fixture.sessionId })
    expect(lobby.state).toBe('available')
    return { sessionId: fixture.sessionId, role: 'player', viewerKey: fixture.viewerKey,
      baseSequence: lobby.result?.baseSequence, baseStateHash: lobby.result?.baseStateHash }
  }
  try {
    expect(fixture.approvals.length).toBeGreaterThan(0)
    const initial = await invoke(client, 'ttrpg_open_settle', { ...await head(), operationKey: fixture.operationKey,
      frozenPlanHash: fixture.planHash, requestKey: 'deny-unapproved-native-check' })
    expect(initial.state).toBe('conflict')
    for (const approval of fixture.approvals) {
      const risking = await invoke(client, 'ttrpg_open_risk_decide', { ...await head(), operationKey: fixture.operationKey,
        actorKey: approval.actorKey, riskHash: fixture.riskHash, decision: 'approve', requestKey: 'approve-check-' + approval.actorKey })
      expect(risking.state, JSON.stringify(risking)).toBe('awaiting_author')
      await approve()
      await waitForOperation(client, risking.operationId!, 'committed')
    }
    await page.evaluate(async () => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      const original = db.productRuntimeEvents.add.bind(db.productRuntimeEvents)
      db.productRuntimeEvents.add = async row => {
        if (row.type === 'ttrpg.open.operation.step.completed' && JSON.parse(row.payloadJson).stepKey === 'rule') {
          db.productRuntimeEvents.add = original
          throw Error('fixture interrupted after the real dice event')
        }
        return original(row)
      }
    })
    const first = await invoke(client, 'ttrpg_open_settle', { ...await head(), operationKey: fixture.operationKey,
      frozenPlanHash: fixture.planHash, requestKey: 'first-native-check-attempt' })
    expect(first.state, JSON.stringify(first)).toBe('awaiting_author')
    await approve()
    const partial = await waitForOperation(client, first.operationId!, 'needs_verification')
    expect(partial.result).toMatchObject({ operationKey: fixture.operationKey, status: 'executing', advanced: true, nextStepKind: 'rule' })
    const recovering = await invoke(client, 'ttrpg_open_settle', { ...await head(), operationKey: fixture.operationKey,
      frozenPlanHash: fixture.planHash, requestKey: 'resume-existing-native-check' })
    expect(recovering.state, JSON.stringify(recovering)).toBe('awaiting_author')
    await approve()
    const recovered = await waitForOperation(client, recovering.operationId!, 'committed')
    expect(recovered.result).toMatchObject({ operationKey: fixture.operationKey, status: 'executing', advanced: true, nextStepKind: 'narration' })
    await simulateMcpReplyLoss(page, recovering.operationId!)
    expect((await waitForOperation(client, recovering.operationId!, 'committed')).result).toEqual(recovered.result)
    const dice = await page.evaluate(async sessionId => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return (await db.productRuntimeEvents.where('sessionId').equals(sessionId).toArray())
        .filter(row => row.type === 'ttrpg.rule.action.resolved').map(row => JSON.parse(row.payloadJson).receipt.result.check)
    }, fixture.sessionId)
    expect(dice).toHaveLength(1)
    expect(dice[0].dice).toEqual(expect.arrayContaining([expect.any(Number)]))
    const { sessionId, baseSequence, baseStateHash } = await head()
    const text = '你们记录了这一回合的信息。\n\n接下来可以从目前的位置继续调查。'
    const narration = { sessionId, baseSequence, baseStateHash, operationKey: fixture.operationKey, frozenPlanHash: fixture.planHash, text }
    const impersonating = await invoke(client, 'ttrpg_open_host_narrate', { ...narration, viewerKey: fixture.viewerKey, requestKey: 'refuse-player-host-narration' })
    expect(impersonating.state).toBe('not_available')
    const pendingNarration = await invoke(client, 'ttrpg_open_host_narrate', { ...narration, viewerKey: fixture.hostViewerKey,
      requestKey: 'write-original-host-narration' })
    expect(pendingNarration.state, JSON.stringify(pendingNarration)).toBe('awaiting_author')
    await expect(dialog).toContainText('听众')
    await approve()
    const narrated = await waitForOperation(client, pendingNarration.operationId!, 'committed')
    expect(narrated.result).toMatchObject({ text, paragraphs: text.split('\n\n'), sourceKind: 'human', frozenPlanHash: fixture.planHash })
    await simulateMcpReplyLoss(page, pendingNarration.operationId!)
    expect((await waitForOperation(client, pendingNarration.operationId!, 'committed')).result).toEqual(narrated.result)
    const finishing = await invoke(client, 'ttrpg_open_settle', { ...await head(), operationKey: fixture.operationKey,
      frozenPlanHash: fixture.planHash, requestKey: 'finish-native-action-after-host-narration' })
    expect(finishing.state).toBe('awaiting_author')
    await approve()
    const finished = await waitForOperation(client, finishing.operationId!, 'committed')
    expect(finished.result).toMatchObject({ operationKey: fixture.operationKey, status: 'completed', advanced: true })
    const readPlayerTable = async (requestKey: string) => {
      const pending = await invoke(client, 'ttrpg_open_table_read', { ...await head(), requestKey })
      expect(pending.state, JSON.stringify(pending)).toBe('awaiting_author')
      await approve()
      const result = await waitForOperation(client, pending.operationId!, 'completed')
      const attachment = result.result?.attachment as McpTestAttachment
      const projection = JSON.parse((await readMcpAttachment(client, attachment)).toString('utf8'))
      await invoke(client, 'attachment_release', { attachmentId: attachment.id })
      return projection.player
    }
    const { epochKey } = await readPlayerTable('read-native-active-tabletop-window')
    expect(typeof epochKey).toBe('string')
    const windowHead = await head()
    const unauthorized = await invoke(client, 'ttrpg_open_finish_turn', { ...windowHead, role: 'host', viewerKey: fixture.hostViewerKey,
      epochKey, requestKey: 'refuse-host-closing-the-players-window' })
    expect(unauthorized.state).toBe('not_available')
    const closing = await invoke(client, 'ttrpg_open_finish_turn', { ...windowHead, epochKey, requestKey: 'close-original-tabletop-window' })
    expect(closing.state, JSON.stringify(closing)).toBe('awaiting_author')
    await approve()
    const closed = await waitForOperation(client, closing.operationId!, 'committed')
    expect(closed.result).toMatchObject({ epochKey, status: 'closed', unknownCalls: 0 })
    await simulateMcpReplyLoss(page, closing.operationId!)
    expect((await waitForOperation(client, closing.operationId!, 'committed')).result).toEqual(closed.result)
    expect(await readPlayerTable('read-native-closed-tabletop-window')).toMatchObject({ epochKey: null })
    const safetyHead = await head()
    const reason = '真人玩家暂停，确认桌面安全边界。'
    const pause = await invoke(client, 'ttrpg_open_safety_change', { ...safetyHead, status: 'paused', reason, requestKey: 'player-safety-pause' })
    expect(pause.state, JSON.stringify(pause)).toBe('awaiting_author')
    await expect(dialog).toContainText(reason)
    await approve()
    const paused = await waitForOperation(client, pause.operationId!, 'committed')
    expect(paused.result).toMatchObject({ status: 'paused', reason, eventSequence: Number(closed.result?.eventSequence) + 1 })
    await simulateMcpReplyLoss(page, pause.operationId!)
    expect((await waitForOperation(client, pause.operationId!, 'committed')).result).toEqual(paused.result)
    const lobby = await invoke(client, 'ttrpg_open_table_catalog', { sessionId: fixture.sessionId })
    expect(lobby.result?.safetyStatus).toBe('paused')
    const unauthorizedResume = await invoke(client, 'ttrpg_open_safety_change', { ...await head(), role: 'host', status: 'active',
      reason: '尝试冒用主持身份', requestKey: 'reject-impersonated-safety-resume' })
    expect(unauthorizedResume.state).toBe('not_available')
    const staleResume = await invoke(client, 'ttrpg_open_safety_change', { ...safetyHead, status: 'active',
      reason: '尝试使用暂停前的存档头', requestKey: 'reject-stale-safety-resume' })
    expect(staleResume.state).toBe('conflict')
    const pausedHead = await head()
    const whilePaused = await invoke(client, 'ttrpg_open_manual_catalog', { sessionId: pausedHead.sessionId, viewerKey: pausedHead.viewerKey,
      baseSequence: pausedHead.baseSequence, baseStateHash: pausedHead.baseStateHash, requestKey: 'read-rules-while-safety-paused' })
    expect(whilePaused.state).toBe('awaiting_author')
    await approve()
    const pausedRules = await waitForOperation(client, whilePaused.operationId!, 'completed')
    const ruleFile = pausedRules.result?.attachment as McpTestAttachment
    expect(JSON.parse((await readMcpAttachment(client, ruleFile)).toString('utf8')).canPropose).toBe(false)
    await invoke(client, 'attachment_release', { attachmentId: ruleFile.id })
    const resume = await invoke(client, 'ttrpg_open_safety_change', { ...await head(), role: 'host', viewerKey: fixture.hostViewerKey, status: 'active',
      reason: '主持确认可以继续。', requestKey: 'host-authorized-safety-resume' })
    expect(resume.state, JSON.stringify(resume)).toBe('awaiting_author')
    await approve()
    const resumed = await waitForOperation(client, resume.operationId!, 'committed')
    expect(resumed.result).toMatchObject({ status: 'active', reason: '主持确认可以继续。', eventSequence: Number(paused.result?.eventSequence) + 1 })
    expect((await invoke(client, 'ttrpg_open_table_catalog', { sessionId: fixture.sessionId })).result?.safetyStatus).toBe('active')
  } finally { await client.close() }
})

test('MCP verifies native backup snapshots and restores the chosen revision as a separate workspace', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const scope = await page.evaluate(async () => {
    const path = '/storyforge/src/lib/workspace/create-workspace.ts'
    const { createWorkspace } = await import(path) as typeof import('../../src/lib/workspace/create-workspace')
    return (await createWorkspace({ name: '快照原作', description: '', genres: [], status: 'drafting', targetWordCount: 30_000 },
      { purpose: 'independent-work', kind: 'novel', novelProfile: 'long', importedNovelText: '第一章 潮汐\n最早的船灯停在北岸。' })).scope
  })
  const foreign = await createFixture(page, 'independent-work', '外部快照工作区')
  await page.goto('./home/settings?project=' + scope.projectId)
  let client = await connect(page, '授权操作当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const initial = await invoke(client, 'project_snapshot_list')
    expect(initial.result).toMatchObject({ snapshots: [] })
    const args = { label: '北岸原稿', requestKey: 'create-native-snapshot' }
    const create = await invoke(client, 'project_snapshot_create', args)
    expect(create.state).toBe('awaiting_author')
    await expect(dialog.getByText(args.label, { exact: true })).toBeVisible()
    await approve()
    const created = await waitForOperation(client, create.operationId!, 'committed')
    expect(created.result).toMatchObject({ label: args.label, type: 'manual', sourceSha256: expect.stringMatching(/^[a-f0-9]{64}$/) })
    await simulateMcpReplyLoss(page, create.operationId!)
    expect(await invoke(client, 'operation_get', { operationId: create.operationId })).toMatchObject({ state: 'committed', result: created.result })
    expect((await invoke(client, 'project_snapshot_list')).result).toMatchObject({ snapshots: [{ label: args.label }] })
    const identity = { snapshotId: created.result?.snapshotId, sourceSha256: created.result?.sourceSha256 }
    expect((await invoke(client, 'project_snapshot_get', { snapshotId: identity.snapshotId })).result).toEqual(created.result)

    const exportRequest = await invoke(client, 'project_snapshot_export', { ...identity, requestKey: 'export-native-snapshot' })
    expect(exportRequest.result).toBeUndefined()
    await approve()
    const exported = await waitForOperation(client, exportRequest.operationId!, 'completed')
    const saved = await readMcpAttachment(client, exported.result?.attachment as McpTestAttachment)
    expect(saved.toString()).toContain('最早的船灯停在北岸。')
    expect(createHash('sha256').update(saved).digest('hex')).toBe(identity.sourceSha256)
    await page.evaluate(async projectId => {
      const dbPath = '/storyforge/src/lib/db/schema.ts'
      const storePath = '/storyforge/src/stores/chapter.ts'
      const [{ db }, { useChapterStore }] = await Promise.all([import(dbPath), import(storePath)]) as
        [typeof import('../../src/lib/db/schema'), typeof import('../../src/stores/chapter')]
      const chapter = await db.chapters.where('projectId').equals(projectId).first()
      await useChapterStore.getState().updateChapter(chapter!.id!, { content: '<p>作者后来把灯移到南岸。</p>' })
    }, scope.projectId)
    expect((await invoke(client, 'project_snapshot_restore', { ...identity, sourceSha256: '0'.repeat(64),
      requestKey: 'restore-wrong-snapshot-digest' })).state).toBe('conflict')
    const restoreArgs = { ...identity, requestKey: 'restore-native-snapshot-copy' }
    const requested = await invoke(client, 'project_snapshot_restore', restoreArgs)
    await expect(dialog.getByText('将使用该快照创建独立的工作区副本。', { exact: true })).toBeVisible()
    await approve()
    const restored = await waitForOperation(client, requested.operationId!, 'committed')
    const nativeWorkspace = restored.result?.workspace as { projectId: number; work: { id: number }; world: { id: number } }
    expect(nativeWorkspace.projectId).not.toBe(scope.projectId)
    expect(nativeWorkspace.work.id).not.toBe(scope.workId)
    expect(nativeWorkspace.world.id).not.toBe(scope.worldId)
    expect(restored.result).toMatchObject(identity)
    await simulateMcpReplyLoss(page, requested.operationId!)
    expect(await invoke(client, 'project_snapshot_restore', restoreArgs)).toMatchObject({
      operationId: requested.operationId, state: 'committed', result: restored.result,
    })

    await client.close()
    await page.goto('./home/settings?project=' + foreign.projectId)
    client = await connect(page, '授权操作当前工作区')
    expect((await invoke(client, 'project_snapshot_get', { snapshotId: identity.snapshotId })).state).toBe('not_available')
    expect((await invoke(client, 'project_snapshot_restore', { ...identity, requestKey: 'restore-foreign-snapshot' })).state).toBe('not_available')
    await client.close()
    await page.goto('./home/settings?project=' + scope.projectId)
    client = await connect(page, '授权操作当前工作区')
    const removal = await invoke(client, 'project_snapshot_delete', { ...identity, requestKey: 'delete-native-snapshot' })
    expect(removal.state).toBe('awaiting_author')
    expect((await invoke(client, 'project_snapshot_get', { snapshotId: identity.snapshotId })).state).toBe('available')
    await approve()
    const removed = await waitForOperation(client, removal.operationId!, 'committed')
    expect(removed.result).toMatchObject({ ...identity, removed: true })
    const chapterText = await page.evaluate(async ids => {
      const path = '/storyforge/src/lib/db/schema.ts'
      const { db } = await import(path) as typeof import('../../src/lib/db/schema')
      return Promise.all(ids.map(async id => (await db.chapters.where('projectId').equals(id).first())?.content))
    }, [scope.projectId, nativeWorkspace.projectId])
    expect(chapterText).toEqual([expect.stringContaining('作者后来把灯移到南岸。'), expect.stringContaining('最早的船灯停在北岸。')])
  } finally { await client.close() }
})

test('MCP updates native metadata using the exact work or world owner and rejects an intervening edit', async ({ page }) => {
  test.setTimeout(120_000)
  await openHome(page)
  const work = await createFixture(page, 'independent-work', '未修订作品')
  const world = await createFixture(page, 'world-engine', '未修订世界')
  const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
  for (const fixture of [work, world]) {
    const independentWorld = fixture === world
    await page.goto('./home/settings?project=' + fixture.projectId)
    const client = await connect(page, '授权操作当前工作区')
    try {
      const current = (await invoke(client, 'workspace_get')).result as {
        work: { title: string; updatedAt: number }
        world: { name: string; updatedAt: number }
      }
      const request = {
        expectedUpdatedAt: independentWorld ? current.world.updatedAt : current.work.updatedAt,
        requestKey: 'change-native-author-metadata', title: '已修订名称', description: '已确认的新简介。',
      }
      const operation = await invoke(client, 'workspace_update_metadata', request)
      expect(operation.state).toBe('awaiting_author')
      await expect(dialog.getByText('新名称 · 已修订名称', { exact: true })).toBeVisible()
      await expect(dialog.getByText(request.description, { exact: true })).toBeVisible()
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const saved = await waitForOperation(client, operation.operationId!, 'committed')
      expect(saved.result?.workspace).toMatchObject(independentWorld ? {
        world: { name: request.title }, work: { title: current.work.title },
      } : { work: { title: request.title }, world: { name: current.world.name } })
      const stale = await invoke(client, 'workspace_update_metadata', { ...request, requestKey: 'stale-native-author-metadata' })
      expect(stale.state).toBe('conflict')
      expect(await invoke(client, 'workspace_update_metadata', request)).toMatchObject({
        state: 'committed', operationId: operation.operationId,
      })
      const latest = (await invoke(client, 'workspace_get')).result as typeof current
      if (!independentWorld) {
        const pending = await invoke(client, 'workspace_update_metadata', {
          ...request, expectedUpdatedAt: latest.work.updatedAt, requestKey: 'concurrent-native-author-metadata', title: '即将过期的改名',
        })
        expect(pending.state).toBe('awaiting_author')
        await page.evaluate(async projectId => {
          const path = '/storyforge/src/lib/workspace/works.ts'
          const { updateActiveWork } = await import(path) as typeof import('../../src/lib/workspace/works')
          await updateActiveWork(projectId, { title: '原生界面并行修改' })
        }, fixture.projectId)
        await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
        await waitForOperation(client, pending.operationId!, 'conflict')
        expect((await invoke(client, 'workspace_get')).result).toMatchObject({ work: { title: '原生界面并行修改' } })
      }
    } finally {
      await client.close()
    }
  }
})

test('MCP renders requested atlas layers and exports only the exact valid local basemap', async ({ page }) => {
  test.setTimeout(150_000)
  await openHome(page)
  const source = await createFixture(page, 'world-engine', '有原图和底图的世界')
  const wrong = await createFixture(page, 'world-engine', '独立地图资料')
  const native = await page.evaluate(async ({ projectId, worldNodeId }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { resolveWorkspaceOwnership } = await load<typeof import('../../src/lib/workspace/ownership')>('/storyforge/src/lib/workspace/ownership.ts')
    const { useWorldNodeStore } = await load<typeof import('../../src/stores/world-node')>('/storyforge/src/stores/world-node.ts')
    const { atlasTerrainHash } = await load<typeof import('../../src/lib/world-map/atlas/paint-package')>('/storyforge/src/lib/world-map/atlas/paint-package.ts')
    const { atlasViewOwnerKey, saveAtlasView } = await load<typeof import('../../src/lib/authoring/atlas-view-cache')>('/storyforge/src/lib/authoring/atlas-view-cache.ts')
    const geometry = {
      version: 1 as const, width: 640, height: 360,
      features: [
        { kind: 'land', name: '雨屿', rank: 0, points: [[50, 140], [240, 40], [500, 72], [530, 270], [320, 300], [61, 232]] },
        { kind: 'city', name: '渡风城', rank: 1, points: [[278, 173]] },
        { kind: 'ridge', name: '霜崖', rank: 2, points: [[290, 89], [380, 100], [400, 129]] },
        { kind: 'river', name: '葛河', rank: 1, points: [[290, 89], [278, 173], [320, 300]] },
      ],
    } as Parameters<typeof atlasTerrainHash>[0]
    const reference = structuredClone(geometry)
    reference.features[2].points[0] = [190, 89]
    const seed = 'mcp-atlas-view-fixture'
    await useWorldNodeStore.getState().updateNode(worldNodeId, {
      mapConfigJSON: JSON.stringify({ seed, mapName: '雨屿', atlasDraft: geometry, atlasReference: reference }),
    })
    const owner = await resolveWorkspaceOwnership(projectId)
    const ownerKey = atlasViewOwnerKey(owner.project.workspaceUid, worldNodeId)
    const artCanvas = document.createElement('canvas')
    artCanvas.width = geometry.width
    artCanvas.height = geometry.height
    const context = artCanvas.getContext('2d')!
    context.fillStyle = '#805e49'
    context.fillRect(0, 0, artCanvas.width, artCanvas.height)
    const art = {
      kind: 'storyforge.atlas-paint' as const, version: 2 as const,
      geometryHash: await atlasTerrainHash(geometry, seed),
      style: 'painted' as const, symbols: 'ink' as const, image: artCanvas.toDataURL('image/png'),
      rendering: 'masked-v2' as const, source: { provider: 'fixture', model: 'local painted fixture', createdAt: 1, promptRevision: 'fixture' },
    }
    await saveAtlasView(ownerKey, art)
    return { ownerKey, art }
  }, { projectId: source.projectId, worldNodeId: source.worldNodeId })
  await page.goto('./home/settings?project=' + source.projectId)
  const client = await connect(page, '授权读取当前工作区')
  try {
    const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
    const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
    const view = await invoke(client, 'world_map_get', { worldNodeId: source.worldNodeId })
    const args = { worldNodeId: source.worldNodeId, style: 'painted', symbols: 'ink', expectedRevision: view.result?.revision }
    expect((await invoke(client, 'world_map_atlas_describe', { ...args, worldNodeId: wrong.worldNodeId })).state).toBe('not_available')
    const atlas = await invoke(client, 'world_map_atlas_describe', args)
    const artHash = (atlas.result?.artwork as { artHash: string }).artHash
    expect(atlas.result).toMatchObject({
      terrainHash: native.art.geometryHash, hasSavedReference: true, revision: args.expectedRevision,
      artwork: { state: 'adopted', artHash: expect.stringMatching(/^[a-f0-9]{64}$/) },
    })
    const reference = await invoke(client, 'world_map_atlas_describe', { ...args, geometry: 'saved-reference' })
    expect(reference.result).toMatchObject({ geometry: 'saved-reference', artwork: { state: 'stale' } })
    expect(reference.result?.terrainHash).not.toBe(native.art.geometryHash)
    const wrongExport = await invoke(client, 'world_map_basemap_export', {
      ...args, geometry: 'saved-reference', artHash, requestKey: 'old-map-art-exact',
    })
    expect(wrongExport.state).toBe('conflict')

    const baseline = await invoke(client, 'world_map_atlas_png', {
      ...args, style: 'illustrated', layers: { rivers: false }, textScale: 1.4, requestKey: 'selected-map-render',
    })
    expect(baseline).toMatchObject({ state: 'awaiting_author' })
    await expect(dialog.getByText('河流 · 隐藏', { exact: true })).toBeVisible()
    await expect(dialog.getByText('程序原图', { exact: true })).toBeVisible()
    await approve()
    const procedural = await waitForOperation(client, baseline.operationId!, 'completed')
    expect(procedural.result).toMatchObject({
      style: 'illustrated', artHash: null, terrainHash: native.art.geometryHash, layers: { rivers: false },
      textScale: 1.4, bundledSymbolsLoaded: true,
    })
    const png = await readMcpAttachment(client, procedural.result?.attachment as McpTestAttachment)
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')

    const exported = await invoke(client, 'world_map_basemap_export', { ...args, artHash, requestKey: 'adopted-map-art' })
    await approve()
    const packageResult = await waitForOperation(client, exported.operationId!, 'completed')
    const original = await readMcpAttachment(client, packageResult.result?.attachment as McpTestAttachment)
    expect(JSON.parse(original.toString())).toEqual(native.art)
    const enhanced = await invoke(client, 'world_map_atlas_png', { ...args, artHash, requestKey: 'native-enhanced-map' })
    await approve()
    const rendered = await waitForOperation(client, enhanced.operationId!, 'completed')
    expect(rendered.result).toMatchObject({ style: 'painted', artHash, terrainHash: native.art.geometryHash })
    const enhancedPng = await readMcpAttachment(client, rendered.result?.attachment as McpTestAttachment)
    expect(enhancedPng.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')

    const pending = await invoke(client, 'world_map_basemap_export', { ...args, artHash, requestKey: 'updated-map-art' })
    await page.evaluate(async ({ ownerKey, art }) => {
      const url = '/storyforge/src/lib/storage/author-view-cache.ts'
      const { authorViewCache } = await import(url) as typeof import('../../src/lib/storage/author-view-cache')
      const key = '/__storyforge_atlas_author_view__/' + encodeURIComponent(ownerKey) + '/' + art.style + '/' + art.symbols
      await authorViewCache.put(key, { owner: ownerKey, art: { ...art, source: { ...art.source, createdAt: 2 } } })
    }, native)
    await approve()
    await waitForOperation(client, pending.operationId!, 'conflict')
  } finally {
    await client.close()
  }
})

test('MCP adopts generated longform artwork and imported independent-world artwork into the native view cache', async ({ page }) => {
  test.setTimeout(150_000)
  const baseUrl = 'http://localhost:1234/v1'
  const model = 'isolated-atlas-image-model'
  await page.addInitScript(({ baseUrl, model }) => {
    localStorage.setItem('storyforge-ai-config', JSON.stringify({
      provider: 'custom', apiKey: 'isolated-synthetic-fixture', model: 'writing-fixture', baseUrl, temperature: 0, maxTokens: 0,
    }))
    localStorage.setItem('storyforge-ai-api-key-remember', 'true')
    localStorage.setItem('storyforge-atlas-image-connection-v1', JSON.stringify({ presetId: '$current', model, protocol: 'openai-edit', capability: 'reference-image' }))
  }, { baseUrl, model })
  await openHome(page)
  const long = await createFixture(page, 'independent-work', '长篇美术底图')
  const world = await createFixture(page, 'world-engine', '独立世界美术底图')
  const upload = await page.evaluate(async nodeIds => {
    const path = '/storyforge/src/stores/world-node.ts'
    const { useWorldNodeStore } = await import(path) as typeof import('../../src/stores/world-node')
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    const context = canvas.getContext('2d')!
    context.fillStyle = '#60442e'; context.fillRect(0, 0, 1024, 1024)
    context.fillStyle = '#799b84'; context.fillRect(256, 256, 512, 512)
    const geometry = {
      version: 1, width: 1024, height: 1024, features: [
        { kind: 'land', name: '远屿', rank: 0, points: [[125, 200], [610, 100], [906, 500], [450, 872], [175, 710]] },
        { kind: 'city', name: '渔灯港', rank: 1, points: [[315, 484]] },
      ],
    }
    for (const worldNodeId of nodeIds) await useWorldNodeStore.getState().updateNode(worldNodeId, {
      mapConfigJSON: JSON.stringify({ seed: 'atlas-' + worldNodeId, mapName: '远屿', atlasDraft: geometry }),
    })
    return canvas.toDataURL('image/png').split(',')[1]
  }, [long.worldNodeId, world.worldNodeId])
  let requests = 0
  await page.route(baseUrl + '/images/edits', async route => {
    requests++
    const sent = route.request().postDataBuffer()
    expect(sent?.includes('map-reference.png')).toBe(true)
    expect(sent?.includes(model)).toBe(true)
    await route.fulfill({ json: { data: [{ b64_json: upload }] } })
  })
  for (const [index, source] of [long, world].entries()) {
    await page.goto('./home/settings?project=' + source.projectId)
    let client = await connect(page, '授权操作当前工作区')
    try {
      const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
      const approve = () => dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const initialMap = await invoke(client, 'world_map_get', { worldNodeId: source.worldNodeId })
      const target = { worldNodeId: source.worldNodeId, expectedRevision: initialMap.result?.revision, style: 'painted', symbols: 'ink' }
      let operationId: string
      expect((await invoke(client, 'world_map_paint_state', target)).result).toMatchObject({ artwork: 'unavailable', artHash: null })
      if (index === 0) {
        const selectImageModel = async (name: string) => {
          await page.evaluate(name => {
            const key = 'storyforge-atlas-image-connection-v1'
            localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), model: name }))
          }, name)
        }
        const old = await invoke(client, 'world_map_paint_generate', { ...target, requestKey: 'atlas-old-image-model-approval' })
        expect(old).toMatchObject({ state: 'awaiting_author' })
        await selectImageModel('different-isolated-image-model')
        await approve()
        await waitForOperation(client, old.operationId!, 'conflict')
        expect(requests).toBe(0)
        await selectImageModel(model)
        const request = await invoke(client, 'world_map_paint_generate', { ...target, requestKey: 'atlas-native-image-model' })
        expect(request.state).toBe('awaiting_author')
        await expect(dialog.getByText(new RegExp(model))).toBeVisible()
        expect(requests).toBe(0)
        await approve()
        operationId = request.operationId!
      } else {
        const request = await invoke(client, 'world_map_paint_import', { ...target, requestKey: 'atlas-user-artwork-import' })
        expect(request.state).toBe('awaiting_author')
        const input = dialog.getByLabel('选择 MCP 地图底图')
        const confirm = dialog.getByRole('button', { name: '确认导入', exact: true })
        await input.setInputFiles({ name: '损坏.png', mimeType: 'image/png', buffer: Buffer.from('not a raster') })
        await expect(dialog.getByRole('alert')).toBeVisible()
        await expect(confirm).toBeDisabled()
        const bytes = Buffer.from(upload, 'base64')
        await input.setInputFiles({ name: '原始候选.png', mimeType: 'image/png', buffer: bytes })
        await expect(dialog.getByRole('img', { name: '从选定文件读取的底图' })).toBeVisible()
        expect((await invoke(client, 'operation_get', { operationId: request.operationId })).result).toMatchObject({
          sha256: createHash('sha256').update(bytes).digest('hex'), size: bytes.length, packageVersion: 2,
        })
        await confirm.click()
        operationId = request.operationId!
      }
      const generated = await waitForOperation(client, operationId, 'candidate_ready')
      expect(requests).toBe(1)
      expect((await invoke(client, 'world_map_paint_state', target)).result).toMatchObject({ artwork: 'unavailable' })
      const candidate = { candidateId: generated.result?.candidateId, candidateHash: generated.result?.candidateHash }
      const read = await invoke(client, 'world_map_paint_read', { ...candidate, requestKey: 'atlas-candidate-disclosure' })
      expect(read.state).toBe('awaiting_author')
      expect(read.result).toBeUndefined()
      await approve()
      const disclosed = await waitForOperation(client, read.operationId!, 'completed')
      const nativePackage = await readMcpAttachment(client, disclosed.result?.attachment as McpTestAttachment)
      expect(JSON.parse(nativePackage.toString())).toMatchObject({ kind: 'storyforge.atlas-paint', version: 2, style: 'painted' })
      const adopt = await invoke(client, 'world_map_paint_adopt', { ...candidate, requestKey: 'atlas-candidate-adopt' })
      expect(adopt.state).toBe('awaiting_author')
      await expect(dialog.getByRole('img', { name: '拟采纳的地图底图' })).toBeVisible()
      await approve()
      const adopted = await waitForOperation(client, adopt.operationId!, 'committed')
      expect(adopted.result).toMatchObject({ artwork: 'adopted', artHash: expect.stringMatching(/^[0-9a-f]{64}$/) })
      await simulateMcpReplyLoss(page, adopt.operationId!)
      expect(await invoke(client, 'operation_get', { operationId: adopt.operationId })).toMatchObject({ state: 'committed', result: adopted.result })
      expect((await invoke(client, 'operation_get', { operationId })).state).toBe('not_available')
      await client.close()
      await page.reload()
      client = await connect(page, '授权操作当前工作区')
      expect((await invoke(client, 'world_map_paint_state', target)).result).toMatchObject(adopted.result!)
      const exportCommand = await invoke(client, 'world_map_basemap_export', { ...target, artHash: adopted.result?.artHash, requestKey: 'atlas-verified-adopted-package' })
      await approve()
      const exported = await waitForOperation(client, exportCommand.operationId!, 'completed')
      expect(await readMcpAttachment(client, exported.result?.attachment as McpTestAttachment)).toEqual(nativePackage)
      const removal = await invoke(client, 'world_map_paint_remove', { ...target, artHash: adopted.result?.artHash, requestKey: 'atlas-remove-exact-artwork' })
      await approve()
      expect((await waitForOperation(client, removal.operationId!, 'committed')).result).toMatchObject({ artwork: 'unavailable', artHash: null })
    } finally { await client.close() }
  }
})

for (const purpose of ['independent-work', 'world-engine'] as const) {
  test('MCP uses native map candidate, adoption and PNG for ' + purpose, async ({ page }) => {
    test.setTimeout(150_000)
    await page.addInitScript(() => {
      localStorage.setItem('storyforge-ai-config', JSON.stringify({
        provider: 'ollama', apiKey: '', model: 'storyforge-mcp-map-e2e',
        baseUrl: 'http://localhost:1234/v1', temperature: 0, maxTokens: 0,
      }))
    })
    await installBrowserServiceCapacityFixtureV1(page, {
      provider: 'ollama', baseUrl: 'http://localhost:1234/v1', model: 'storyforge-mcp-map-e2e',
    }, 64000)
    let modelCalls = 0
    let nodeName = ''
    const geographyOverview = `保存的地理总述 ${purpose} 望潮峡是东岸的河口。`
    await page.route('http://localhost:1234/v1/chat/completions', async route => {
      modelCalls++
      expect(JSON.stringify(route.request().postDataJSON())).toContain(geographyOverview)
      const content = JSON.stringify({
        seed: 'storyforge-mcp-native-map', mapName: nodeName, pointCount: 5000,
        landRatio: 0.68, continentCount: 1, stateCount: 2, burgDensity: 0.2,
        temperatureShift: 0, precipitationFactor: 1, heightmapTemplate: 'pangea', namingStyle: 'chinese',
        stateNames: ['起风之陆', '冷潮之陆'], burgNames: ['灯塔港', '听海城'], riverNames: ['溯湾河'],
        spatialEntities: [], spatialRelations: [],
      })
      await route.fulfill({ json: {
        choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 200, completion_tokens: 80, total_tokens: 280 },
      } })
    })
    await openHome(page)
    const source = await createFixture(page, purpose, '原生地图 ' + purpose)
    nodeName = source.nodeName
    const other = await createFixture(page, purpose, '不得读取的世界')
    await page.goto('./home/settings?project=' + source.projectId)
    const client = await connect(page, '授权操作当前工作区')
    try {
      const tools = await client.listTools()
      expect(tools.tools.some(tool => tool.name === 'storyforge_attachment_read')).toBe(true)
      const workspace = await invoke(client, 'workspace_get')
      expect(workspace.result).toMatchObject({ projectId: source.projectId, purpose })
      const dialog = page.getByRole('dialog', { name: 'StoryForge MCP 操作确认' })
      const geography = await invoke(client, 'geography_get')
      const saveGeography = await invoke(client, 'geography_change', { requestKey: 'save-native-map-geography',
        expectedRevision: geography.result?.expectedRevision, change: { action: 'overview', overview: geographyOverview } })
      expect(saveGeography.state, JSON.stringify(saveGeography)).toBe('awaiting_author')
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      await waitForOperation(client, saveGeography.operationId!, 'committed', 12_000)
      const nodes = await invoke(client, 'world_map_get')
      const [{ id: worldNodeId }] = nodes.result?.nodes as { id: number }[]
      expect(other.worldNodeId).not.toBe(worldNodeId)
      expect((await invoke(client, 'world_map_get', { worldNodeId: other.worldNodeId })).state).toBe('not_available')
      const view = await invoke(client, 'world_map_get', { worldNodeId })
      const args = { worldNodeId, mode: 'voronoi', expectedRevision: view.result?.revision, requestKey: 'generate-native-map' }
      const generation = await invoke(client, 'world_map_generate', args)
      expect(generation.state).toBe('awaiting_author')
      expect(modelCalls).toBe(0)
      await expect(dialog.getByText(/storyforge-mcp-map-e2e/)).toBeVisible()
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const candidate = await waitForOperation(client, generation.operationId!, 'candidate_ready')
      expect(candidate.result?.contextManifestHash).toMatch(/^[0-9a-f]{64}$/)
      if (purpose === 'independent-work') {
        const runs = await invoke(client, 'work_run_list')
        expect(runs.result?.runs).toEqual(expect.arrayContaining([expect.objectContaining({ runId: candidate.result?.runId, state: 'awaiting_confirmation' })]))
        const run = await invoke(client, 'work_run_get', { runId: candidate.result?.runId })
        expect(run.result).toMatchObject({
          runId: candidate.result?.runId, state: 'awaiting_confirmation', terminalReceiptHash: null,
          contractHash: expect.stringMatching(/^[0-9a-f]{64}$/), events: expect.any(Array),
        })
        expect((await invoke(client, 'work_run_get', { runId: 9007199254740991 })).state).toBe('not_available')
      }
      expect((await invoke(client, 'world_map_generate', args)).operationId).toBe(generation.operationId)
      expect((await invoke(client, 'world_map_generate', { ...args, mode: 'atlas' })).state).toBe('conflict')
      expect(modelCalls).toBe(1)
      const persisted = await invoke(client, 'world_map_get', { worldNodeId })
      expect(persisted.result).toMatchObject({ hasSavedMap: false, candidate: { candidateHash: candidate.result?.candidateHash } })
      const adopt = await invoke(client, 'world_map_adopt', {
        worldNodeId, runId: candidate.result?.runId, candidateHash: candidate.result?.candidateHash, requestKey: 'confirm-native-map',
      })
      await dialog.getByRole('button', { name: '打开地图查看', exact: true }).click()
      await expect(page.getByText('地图候选尚未写入', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: '查看 MCP 请求', exact: true }).click()
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const adopted = await waitForOperation(client, adopt.operationId!, 'committed')
      expect(adopted.result?.receiptHash).toMatch(/^[0-9a-f]{64}$/)
      const saved = await invoke(client, 'world_map_get', { worldNodeId })
      expect(saved.result).toMatchObject({ hasSavedMap: true, candidate: null })
      await expect(page.getByRole('button', { name: 'AI 重新生成', exact: true })).toBeVisible()
      const request = await invoke(client, 'world_map_export_native', {
        worldNodeId, expectedRevision: saved.result?.revision, requestKey: 'export-native-map', format: 'png',
      })
      await dialog.getByRole('button', { name: '确认执行', exact: true }).click()
      const exported = await waitForOperation(client, request.operationId!, 'completed')
      const attachment = exported.result?.attachment as McpTestAttachment
      expect(attachment.mimeType).toBe('image/png')
      const png = await readMcpAttachment(client, attachment)
      expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')

      const layout = { version: 1, width: 640, height: 360, features: [
        { kind: 'land', name: '回风群岛', points: [[20, 30], [580, 45], [520, 350], [146, 310]], rank: 1 },
        { kind: 'city', name: '听潮港', points: [[248, 206]], rank: 1 },
      ] }
      const layoutFile = Buffer.from(JSON.stringify(layout, null, 2))
      const importArgs = { worldNodeId, expectedRevision: saved.result?.revision, requestKey: 'import-native-map-reference' }
      const reference = await invoke(client, 'world_map_reference_import', importArgs)
      expect(reference.state).toBe('awaiting_author')
      const fileInput = dialog.getByLabel('选择 MCP 地图参考布局', { exact: true })
      const confirm = dialog.getByRole('button', { name: '确认导入', exact: true })
      await fileInput.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
      await expect(dialog.getByRole('alert')).toBeVisible()
      await expect(confirm).toBeDisabled()
      await fileInput.setInputFiles({ name: 'reference.json', mimeType: 'application/json', buffer: layoutFile })
      await expect(dialog.getByText('640 × 360 · 2 个地图要素', { exact: true })).toBeVisible()
      expect((await invoke(client, 'world_map_get', { worldNodeId })).result?.revision).toBe(saved.result?.revision)
      const filePreview = await invoke(client, 'operation_get', { operationId: reference.operationId })
      await confirm.click()
      const importedReference = await waitForOperation(client, reference.operationId!, 'committed')
      expect(importedReference.result).toMatchObject({ worldNodeId, referenceHash: filePreview.result?.referenceHash,
        sourceSha256: createHash('sha256').update(layoutFile).digest('hex'), width: 640, height: 360 })
      expect(importedReference.result?.revision).not.toBe(saved.result?.revision)
      expect(await invoke(client, 'world_map_reference_import', importArgs)).toMatchObject({ operationId: reference.operationId, state: 'committed' })
      const checked = await invoke(client, 'world_map_atlas_describe', {
        worldNodeId, expectedRevision: importedReference.result?.revision, style: 'sketch', symbols: 'ink', geometry: 'saved-reference',
      })
      expect(checked.result).toMatchObject({ geometry: 'saved-reference', width: 640, height: 360, hasSavedReference: true })
    } finally {
      await client.close()
    }
  })
}
