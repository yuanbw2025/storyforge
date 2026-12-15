import { beforeAll, beforeEach, afterEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents, WORLD_HISTORY_MASTER_PURPOSE_V1 } from '../../src/lib/agent/conversation-channel'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { MASTER_SYSTEM_MESSAGE_KEYS_V1, ownedMasterMessageV1, masterMessageViewV1 } from '../../src/i18n/master-message-presentation'
import type { AgentAuthorChannelScopeV1 } from '../../src/lib/agent/conversation-channel'
import { MASTER_MESSAGE_FIXTURE_PARAMS } from '../helpers/master-message-cases'

beforeAll(async () => { await Promise.all([import('../../src/lib/export/registry-import'), import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup')]) })
beforeEach(async () => {
  await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('MESSAGE_ROUNDTRIP_FORBIDS_NETWORK') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); db.close() })
it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner preserves message identity and owner; Work round-trips and World-only export retains its existing refusal', async ({ locale, owner }) => {
  const source = await seedCurrentWorkspace('Original 原文 workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  const scope: AgentAuthorChannelScopeV1 = owner === 'world' ? { projectId: source.scope.projectId, worldId: source.scope.worldId } : source.scope
  if (owner === 'world') { await db.projects.update(scope.projectId, { activeWorkId: null }); await db.works.delete(source.scope.workId) }
  let priorWorldFailure: unknown
  if (owner === 'world') {
    try { await exportProjectJSON(scope.projectId) } catch (cause) { priorWorldFailure = cause }
    expect(priorWorldFailure).toMatchObject({ code: 'WORKSPACE_ROOTS_MISSING' })
  }
  const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, worldGroupId: null, scope, purpose: owner === 'world' ? WORLD_HISTORY_MASTER_PURPOSE_V1 : 'master-authoring' })
  for (const key of MASTER_SYSTEM_MESSAGE_KEYS_V1) await appendAgentEvent({ projectId: scope.projectId, conversationId: conversation.id!, kind: 'message', role: 'assistant', scope, ...ownedMasterMessageV1(locale, [{ key, params: MASTER_MESSAGE_FIXTURE_PARAMS[key] }]) })
  // Imported author text cannot gain system identity, even with a copied envelope.
  const sample = ownedMasterMessageV1(locale, [{ key: 'systemWelcome', params: {} }])
  await appendAgentEvent({ projectId: scope.projectId, conversationId: conversation.id!, kind: 'message', role: 'user', content: 'Exact author 原文\r\n{value}  ', payload: sample.payload, scope })
  const original = await readAgentEvents(conversation.id!, scope), bytes = original.map(event => ({ kind: event.kind, role: event.role, content: event.content, payload: event.payload }))
  let restored = original, readScope = scope, readConversationId = conversation.id!
  if (owner === 'work') {
    const backup = await exportProjectJSON(scope.projectId), encoded = JSON.stringify(backup)
    const importedId = await importProjectJSON(JSON.parse(encoded)), project = (await db.projects.get(importedId))!
    readScope = { projectId: importedId, worldId: project.activeWorldId!, workId: project.activeWorkId! }
    readConversationId = (await db.agentConversations.where('projectId').equals(importedId).first())!.id!
    restored = await readAgentEvents(readConversationId, readScope)
    expect(restored.map(event => ({ kind: event.kind, role: event.role, content: event.content, payload: event.payload }))).toEqual(bytes)
    expect(JSON.stringify(backup)).toBe(encoded)
  } else {
    // The current project backup API requires an active Work root. This is an
    // existing boundary: localization must neither create a Work to bypass it
    // nor report a World-only backup as successful.
    const before = JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()])))
    await expect(exportProjectJSON(scope.projectId)).rejects.toEqual(priorWorldFailure)
    expect(JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()])))).toBe(before)
  }
  const stored = JSON.stringify(restored)
  for (const target of SUPPORTED_LOCALES) {
    for (let i = 0; i < MASTER_SYSTEM_MESSAGE_KEYS_V1.length; i++) {
      const key = MASTER_SYSTEM_MESSAGE_KEYS_V1[i]
      const native = ownedMasterMessageV1(target, [{ key, params: MASTER_MESSAGE_FIXTURE_PARAMS[key] }])
      expect(masterMessageViewV1(target, restored[i])).toEqual(masterMessageViewV1(target, { kind: 'message', role: 'assistant', content: native.content, payload: JSON.stringify(native.payload) }))
    }
    expect(masterMessageViewV1(target, restored[MASTER_SYSTEM_MESSAGE_KEYS_V1.length])).toEqual({ body: 'Exact author 原文\r\n{value}  ', original: true })
  }
  expect(JSON.stringify(await readAgentEvents(readConversationId, readScope))).toBe(stored)
  const foreign = await seedCurrentWorkspace('Other isolated workspace')
  expect(await readAgentEvents(conversation.id!, foreign.scope)).toEqual([])
  await expect(appendAgentEvent({ projectId: foreign.scope.projectId, conversationId: conversation.id!, kind: 'message', role: 'assistant', scope: foreign.scope, ...sample })).rejects.toThrow()
  expect(await readAgentEvents(conversation.id!, scope)).toEqual(original)
  expect(await db.agentRuns.count()).toBe(0); expect(await db.chapters.count()).toBe(0)
  if (owner === 'world') { expect(await db.works.where('projectId').equals(scope.projectId).count()).toBe(0); expect((await db.projects.get(scope.projectId))!.activeWorkId).toBeNull() }
})
