import { afterEach, expect, it, vi } from 'vitest'
import { parseMcpTool } from '../../scripts/storyforge-mcp/catalog.mjs'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { db } from '../../src/lib/db/schema'
import { createTextOpenWorldPlayerPreferencesStoreV1 } from '../../src/lib/open-world/player-preferences'
import { createTextOpenWorldRuntimeAIPreferencesStoreV1 } from '../../src/lib/open-world/runtime-ai-preferences'
import { prepareMcpGrant, readAuthorizedWorkspace } from '../../src/lib/storyforge-mcp/authorization'
import * as player from '../../src/lib/storyforge-mcp/open-world-player'
import { previewMcpOpenWorldPreferences, readMcpOpenWorldPreferences, saveMcpOpenWorldPreferences } from '../../src/lib/storyforge-mcp/open-world-preferences'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

const key = 'mcp.author.' + crypto.randomUUID()
const store = () => createTextOpenWorldPlayerPreferencesStoreV1({ productionKey: key })
const director = () => createTextOpenWorldRuntimeAIPreferencesStoreV1(key)

afterEach(() => {
  vi.restoreAllMocks()
  store().reset()
  director().reset()
  db.close()
})

it('checks the session and authorization, then applies local native settings with stale, muted and reset safeguards', async () => {
  await db.open()
  const { scope } = await seedCurrentWorkspace('自建世界阅读偏好', { purpose: 'world-engine' })
  const controller = new AbortController()
  const auth = { ...await prepareMcpGrant('workspace-author', scope.projectId), signal: controller.signal, expiresAt: Date.now() + 60_000 }
  const owner = await readAuthorizedWorkspace(auth)
  const sessionId = 42
  await expect(readMcpOpenWorldPreferences(owner, sessionId)).rejects.toMatchObject({ state: 'not_available' })
  // Keep the presentation check independent of any packaged story or running game.
  vi.spyOn(player, 'readMcpOpenWorldPreferenceProduct').mockResolvedValue({ productKey: key, runtime: {
    sessionId, title: '自建作品', status: 'active', runtimeSourceHash: 'a'.repeat(64), baseSequence: 0,
    baseStateHash: 'b'.repeat(64), buildId: 1, releaseId: null,
  } })
  const initial = await readMcpOpenWorldPreferences(owner, sessionId)
  const name = 'storyforge_open_world_player_preferences_change'
  const request = { sessionId, requestKey: 'author-local-settings', expectedRevision: initial.revision,
    change: { setting: 'lineHeight' as const, value: 2.15 } }
  const parse = (args: object) => parseMcpTool('workspace-author', name, args, 'world-engine')
  expect(parse(request).ok).toBe(true)
  expect(parseMcpTool('workspace-read', name, request, 'world-engine').ok).toBe(false)
  expect(parse({ ...request, productKey: key }).ok).toBe(false)
  expect(parse({ ...request, change: { setting: 'fontSizePx', value: 33 } }).ok).toBe(false)
  expect(parse({ ...request, change: { setting: 'volume', value: 0.36 } }).ok).toBe(false)
  expect(parse({ ...request, change: { setting: 'directionEnabled', value: true } }).ok).toBe(false)
  const { proposed } = (await previewMcpOpenWorldPreferences(owner, request)).field
  expect(String(proposed)).toContain('行距 2.15')
  if (!(proposed instanceof ProjectCopyFragment)) throw Error('Missing preferences review text')
  for (const lang of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(lang)
    const text = proposed.formatNative(lang)
    expect(text).toContain('2.15')
    if (lang === 'en') expect(text).toContain('Line spacing 2.15')
    if (lang !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}|\/source_/u)
  }
  expect(store().getSnapshot()).toEqual(initial.settings)
  const saved = await saveMcpOpenWorldPreferences(owner, auth, request)
  expect(saved).toMatchObject({ state: 'committed', result: { settings: { lineHeight: 2.15 } } })
  expect(store().getSnapshot().lineHeight).toBe(2.15)
  await expect(saveMcpOpenWorldPreferences(owner, auth, request)).rejects.toMatchObject({ state: 'conflict' })
  store().write({ muted: true })
  director().write({ directionEnabled: true })
  const muted = await readMcpOpenWorldPreferences(owner, sessionId)
  await expect(previewMcpOpenWorldPreferences(owner, { ...request, expectedRevision: muted.revision,
    change: { setting: 'volume', value: 0.5 } })).rejects.toMatchObject({ state: 'conflict' })
  const reset = { ...request, expectedRevision: muted.revision, change: { setting: 'reset' as const } }
  expect((await saveMcpOpenWorldPreferences(owner, auth, reset)).result).toEqual(initial)
  expect(director().getSnapshot().directionEnabled).toBe(false)
  controller.abort()
  await expect(saveMcpOpenWorldPreferences(owner, auth, request)).rejects.toMatchObject({ state: 'not_available' })
  expect(store().getSnapshot()).toEqual(initial.settings)
  expect(await db.productRuntimeSessions.count()).toBe(0)
  expect(await db.productReleases.count()).toBe(0)
})
