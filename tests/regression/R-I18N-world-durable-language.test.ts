import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/world-durable-language-v1.json'
import protocols from '../fixtures/i18n/world-durable-protocols-v1.json'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { TOOL_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-tools'
import { usePromptStore } from '../../src/stores/prompt'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { prepareRegisteredContextLocale } from '../../src/i18n/registered-context'
import { prepareWorkIntentLocale, formatWorkIntentGenres, workIntentTranslator } from '../../src/i18n/work-intent'
import { WorldGenerationError, translateWorldGeneration as t } from '../../src/i18n/world-generation'
import sourceMessages from '../../src/i18n/domains/world-generation/zh-CN.json'
import { assertWorldGenerationTypeSources, worldGenerationTypeLabel } from '../../src/lib/ai/world-generation-request-text'
import { WORLD_GROUP_TYPE_LABELS, type WorldGroup, type WorldGroupType } from '../../src/lib/types/world-group'
import type { Worldview, StoryCore } from '../../src/lib/types'
import type { WorldRulesProfile } from '../../src/lib/types/world-rules'
import type { ChatMessage, WorkspaceScope } from '../../src/lib/types'
import { canonicalStringify, hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1 } from '../../src/lib/agent/execution-binding'
import { createAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { readWorldInstructionLocaleV1 } from '../../src/lib/agent/run/world-instruction-language'
import * as suggest from '../../src/lib/agent/run/world-suggest-durable'
import * as expand from '../../src/lib/agent/run/worldview-expand-durable'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'

beforeAll(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  for (const locale of SUPPORTED_LOCALES) { await changeLanguage(locale); await prepareRegisteredContextLocale(locale); await prepareWorkIntentLocale(locale) }
  setLang('zh-CN')
  await Promise.all([import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup')])
})
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_REAL_MODEL_IN_WORLD_DURABLE_LANGUAGE') }))
  await db.delete(); await db.open()
  usePromptStore.setState({ templates: TOOL_PROMPT_SEEDS.filter(seed => ['world-group.suggest', 'world-group.expand'].includes(seed.moduleKey)).map((seed, index) => ({ ...structuredClone(seed), id: index + 1, createdAt: 1, updatedAt: 1 })), loaded: true, initializationIssue: null })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
type Kind = 'suggest' | 'expand'
const worlds = gold.rows[0].outputs.worlds
const values = gold.rows[0].outputs.values
const combinations = SUPPORTED_LOCALES.flatMap(locale => (['suggest', 'expand'] as const).map(kind => ({ locale, kind })))
async function seed(full = true) {
  const f = await seedCurrentWorkspace('Original Work', { enableMultiWorld: true })
  await db.works.update(f.scope.workId, { description: full ? 'Original description' : '', genres: full ? ['xuanhuan', 'Custom author genre'] : [] })
  const groupId = await db.worldGroups.add(stampNewRecord(f.scope, 'worldGroups', { projectId: f.scope.projectId, name: 'Original primary', type: 'primary', description: full ? 'Original world draft' : '', order: 0, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldGroup) as number
  const otherId = await db.worldGroups.add(stampNewRecord(f.scope, 'worldGroups', { projectId: f.scope.projectId, name: 'Original other', type: 'parallel', description: 'Original other world', order: 1, createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldGroup) as number
  if (full) {
    await db.storyCores.add(stampNewRecord(f.scope, 'storyCores', { projectId: f.scope.projectId, logline: 'Original story', theme: 'Original theme', createdAt: 1, updatedAt: 1 }, { owner: 'work' }) as StoryCore)
    await db.worldviews.add(stampNewRecord(f.scope, 'worldviews', { projectId: f.scope.projectId, worldGroupId: groupId, worldOrigin: 'Original origin', powerHierarchy: 'Original abilities', continentLayout: 'Original terrain', climateByRegion: 'Original climate', races: 'Original people', factionLayout: 'Original factions', worldStructure: 'Original retained structure', createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as Worldview)
    await db.worldRulesProfiles.add(stampNewRecord(f.scope, 'worldRulesProfiles', { projectId: f.scope.projectId, worldGroupId: groupId, entries: { 'era.period': { historicalAnchors: 'Original reference', fictionalAdaptations: 'Original fictional choice', priority: 'balanced' } }, customNodes: [], globalNote: 'Original global note', createdAt: 1, updatedAt: 1 }, { owner: 'world' }) as WorldRulesProfile)
  }
  return { ...f, groupId, otherId }
}
function generate(kind: Kind, f: Awaited<ReturnType<typeof seed>>, runAI: (messages: ChatMessage[]) => Promise<string>, extra: { locale?: LangCode; onDurableBoundary?: (boundary: string, snapshot: Awaited<ReturnType<typeof suggest.generateWorldSuggestCandidateV1>>['snapshot']) => void | Promise<void> } = {}, full = true) {
  return kind === 'suggest' ? suggest.generateWorldSuggestCandidateV1({ scope: f.scope, authorConcept: full ? 'Original author concept' : '', runAI, ...extra }) : expand.generateWorldviewExpandCandidateV1({ scope: f.scope, worldGroupId: f.groupId, runAI, ...extra })
}
const pending = (kind: Kind, f: Awaited<ReturnType<typeof seed>>) => kind === 'suggest' ? suggest.readPendingWorldSuggestCandidateV1({ scope: f.scope }) : expand.readPendingWorldviewExpandCandidateV1({ scope: f.scope, worldGroupId: f.groupId })
const recoverable = (kind: Kind, f: Awaited<ReturnType<typeof seed>>) => kind === 'suggest' ? suggest.readRecoverableWorldSuggestRunV1({ scope: f.scope }) : expand.readRecoverableWorldviewExpandRunV1({ scope: f.scope, worldGroupId: f.groupId })
const adopt = (kind: Kind, f: Awaited<ReturnType<typeof seed>>, runId: number) => kind === 'suggest' ? suggest.adoptWorldSuggestCandidateV1({ scope: f.scope, runId, selectedIndexes: [0] }) : expand.adoptWorldviewExpandCandidateV1({ scope: f.scope, worldGroupId: f.groupId, runId })
const abandon = (kind: Kind, f: Awaited<ReturnType<typeof seed>>, runId: number) => kind === 'suggest' ? suggest.abandonWorldSuggestRunV1({ scope: f.scope, runId }) : expand.abandonWorldviewExpandRunV1({ scope: f.scope, runId })
const raw = (kind: Kind) => JSON.stringify(kind === 'suggest' ? worlds : values)
const bound = (kind: Kind, snapshot: Awaited<ReturnType<typeof suggest.generateWorldSuggestCandidateV1>>['snapshot']) => readWorldInstructionLocaleV1(snapshot, kind === 'suggest' ? suggest.WORLD_SUGGEST_STEP_ID_V1 : expand.WORLDVIEW_EXPAND_STEP_ID_V1, kind === 'suggest' ? 'world-origin.world-suggest' : 'world-origin.worldview-expand')
it.each(gold.rows.filter(row => ['full', 'fallback'].includes(row.mode)))('$kind/$mode retains independently captured complete old Chinese messages, contract and context hashes', async row => {
  const kind = row.kind as Kind, f = await seed(row.inputs.full), calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind))
  const generated = await generate(kind, f, calls, {}, row.inputs.full)
  expect(calls).toHaveBeenCalledOnce(); expect(calls.mock.calls[0][0]).toEqual(row.messages)
  expect(await hashCanonicalValue(calls.mock.calls[0][0])).toBe(row.messagesHash)
  // 60868b800 retired token quotas. The captured v24 contracts remain evidence,
  // but new runs must bind the reviewed v25 pair and change no other field.
  const original = JSON.parse(row.contractJSON)
  expect(canonicalStringify(original)).toBe(row.contractJSON)
  expect(await hashCanonicalValue(original)).toBe(row.contractHash)
  expect(original.executionBindings).toHaveLength(1)
  const [binding] = original.executionBindings
  expect(binding.toolSchemaVersion).toBe('agent-read-tools-v24-task-policy-read-budget-v1')
  expect(AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1).toContainEqual({ version: binding.toolSchemaVersion, hash: binding.toolSchemaHash })
  const current = AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1.find(pair => pair.version === 'agent-read-tools-v25-no-token-quotas-v1')!
  expect(current).toBeDefined()
  const expected = { ...original, executionBindings: [{ ...binding, toolSchemaVersion: current.version, toolSchemaHash: current.hash }] }
  expect(generated.snapshot.run.contractJson).toBe(canonicalStringify(expected))
  expect(generated.snapshot.run.contractHash).toBe(await hashCanonicalValue(expected))
  expect(generated.candidate.promptHash).toBe(row.candidate.promptHash); expect(generated.candidate.promptTemplateHash).toBe(row.candidate.promptTemplateHash)
  expect(generated.candidate.contextInputHash).toBe(row.candidate.contextInputHash)
  expect(Object.prototype.hasOwnProperty.call(generated.snapshot.contract.executionBindings![0], 'instructionLocale')).toBe(false)
  setLang('fr'); expect((await pending(kind, f))!.candidate.candidateHash).toBe(generated.candidate.candidateHash)
  expect((await adopt(kind, f, generated.snapshot.run.id)).snapshot.projection.state).toBe('completed')
})
it.each(combinations)('$locale/$kind captures before the first DB await and keeps original language through read/recovery/adoption/receipt despite UI changes', async ({ locale, kind }) => {
  const f = await seed(), different = locale === 'de' ? 'fr' : 'de'; setLang(locale)
  const originalGroup = await db.worldGroups.get(f.otherId), originalWork = await db.works.get(f.scope.workId), calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind))
  let changed = 0; const hook = (row: WorldGroup) => { changed++; setLang(different); return row }; db.worldGroups.hook('reading', hook)
  let generated: Awaited<ReturnType<typeof generate>>
  try { generated = await generate(kind, f, calls, { onDurableBoundary: async (boundary, snapshot) => { if (boundary === 'model.requested') { expect(bound(kind, snapshot)).toBe(locale); expect(calls).not.toHaveBeenCalled() } } }) }
  finally { db.worldGroups.hook('reading').unsubscribe(hook) }
  expect(changed).toBeGreaterThan(0); expect(bound(kind, generated.snapshot)).toBe(locale)
  const messages = calls.mock.calls[0][0], body = messages.map(message => message.content).join('\n')
  if (locale !== 'zh-CN') expect(body).not.toMatch(/\p{Script=Han}/u)
  expect(body).toContain(t(locale, kind === 'suggest' ? 'suggestManualHeading' : 'expandManualHeading'))
  if (kind === 'suggest') expect(body).toContain(formatWorkIntentGenres(['xuanhuan', 'Custom author genre'], locale))
  else expect(body).toContain(worldGenerationTypeLabel('primary', locale))
  const requestEvent = generated.snapshot.events.find(event => event.type === 'model.requested')!
  expect(requestEvent.payload.bindingHash).toBe(await hashCanonicalValue(generated.snapshot.contract.executionBindings![0]))
  setLang(locale === 'fr' ? 'en' : 'fr')
  expect((await pending(kind, f))!.candidate.candidateHash).toBe(generated.candidate.candidateHash)
  expect((await recoverable(kind, f))!.safeToResume).toBe(true)
  const accepted = await adopt(kind, f, generated.snapshot.run.id)
  expect(accepted.snapshot.projection.state).toBe('completed'); expect(bound(kind, accepted.snapshot)).toBe(locale)
  setLang('es'); expect((await adopt(kind, f, generated.snapshot.run.id)).receiptHash).toBe(accepted.receiptHash)
  expect(calls).toHaveBeenCalledOnce(); expect(await db.worldGroups.get(f.otherId)).toEqual(originalGroup); expect(await db.works.get(f.scope.workId)).toEqual(originalWork)
  expect(await db.worldGroups.count()).toBe(kind === 'suggest' ? 3 : 2)
  if (kind === 'expand') expect((await db.worldviews.where('projectId').equals(f.scope.projectId).filter(row => row.worldGroupId === f.groupId).first())!.worldStructure).toBe('Original retained structure')
})
it.each(combinations)('$locale/$kind freezes explicitly supplied input and scope before caller mutation', async ({ locale, kind }) => {
  const f = await seed(), originalScope = { ...f.scope }, calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind))
  const input = { scope: { ...f.scope }, locale, runAI: calls, authorConcept: 'Original author concept', worldGroupId: f.groupId }
  const running = kind === 'suggest' ? suggest.generateWorldSuggestCandidateV1(input) : expand.generateWorldviewExpandCandidateV1(input)
  input.locale = locale === 'fr' ? 'de' : 'fr'; input.scope.workId += 1000; input.worldGroupId += 1000; input.authorConcept = 'Later caller edit'; setLang(input.locale)
  const generated = await running
  expect(bound(kind, generated.snapshot)).toBe(locale); expect(generated.candidate.workId).toBe(originalScope.workId)
  expect(generated.snapshot.contract.scope.worldGroupId).toBe(kind === 'suggest' ? null : f.groupId)
  const body = calls.mock.calls[0][0].map(message => message.content).join('\n')
  expect(body).toContain(t(locale, kind === 'suggest' ? 'suggestManualHeading' : 'expandManualHeading')); expect(body).not.toContain('Later caller edit')
  expect((await adopt(kind, f, generated.snapshot.run.id)).snapshot.projection.state).toBe('completed'); expect(calls).toHaveBeenCalledOnce()
})
it.each(combinations)('$locale/$kind reports missing configuration and stale refusal in frozen language without writes or model resend', async ({ locale, kind }) => {
  const f = await seed(); setLang(locale)
  const missing = kind === 'suggest' ? suggest.generateWorldSuggestCandidateV1({ scope: f.scope, authorConcept: '' }) : expand.generateWorldviewExpandCandidateV1({ scope: f.scope, worldGroupId: f.groupId })
  await expect(missing).rejects.toMatchObject({ locale, key: kind === 'suggest' ? 'errorSuggestMissingConfig' : 'errorExpandMissingConfig', message: t(locale, kind === 'suggest' ? 'errorSuggestMissingConfig' : 'errorExpandMissingConfig') })
  expect(await db.agentRuns.count()).toBe(0)
  const calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind)), generated = await generate(kind, f, calls)
  if (kind === 'suggest') await db.works.update(f.scope.workId, { description: 'Later author change' })
  else await db.worldGroups.update(f.groupId, { description: 'Later author change' })
  const before = await db.worldviews.toArray(); setLang(locale === 'fr' ? 'de' : 'fr')
  await expect(adopt(kind, f, generated.snapshot.run.id)).rejects.toMatchObject({ locale, key: kind === 'suggest' ? 'errorSuggestStale' : 'errorExpandStale', message: t(locale, kind === 'suggest' ? 'errorSuggestStale' : 'errorExpandStale') })
  expect(await db.worldviews.toArray()).toEqual(before); expect(await db.worldGroups.count()).toBe(2); expect(calls).toHaveBeenCalledOnce()
})
it.each(combinations.flatMap(row => ['model.requested', 'model.responded'].map(boundary => ({ ...row, boundary }))))('$locale/$kind/$boundary interruption retains pre-call language and cannot silently dispatch or resume again', async ({ locale, kind, boundary }) => {
  const f = await seed(), calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind)); setLang(locale)
  await expect(generate(kind, f, calls, { onDurableBoundary: stage => { if (stage === boundary) { setLang(locale === 'fr' ? 'de' : 'fr'); throw Error('CONTROLLED_WORLD_INTERRUPTION') } } })).rejects.toThrow('CONTROLLED_WORLD_INTERRUPTION')
  expect(calls).toHaveBeenCalledTimes(boundary === 'model.requested' ? 0 : 1)
  expect(await pending(kind, f)).toBeNull()
  const found = (await recoverable(kind, f))!; expect(found.safeToResume).toBe(false); expect(bound(kind, found.snapshot)).toBe(locale)
  setLang('es'); expect((await recoverable(kind, f))!.safeToResume).toBe(false)
  expect((await abandon(kind, f, found.snapshot.run.id)).projection.state).toBe('cancelled')
  expect(calls).toHaveBeenCalledTimes(boundary === 'model.requested' ? 0 : 1)
})
it.each(combinations)('$locale/$kind restores a checkpoint interrupted before candidate event and adopts without regenerating', async ({ locale, kind }) => {
  const f = await seed(), calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind)); setLang(locale)
  await expect(generate(kind, f, calls, { onDurableBoundary: boundary => { if (boundary === 'candidate.checkpoint') throw Error('CONTROLLED_CHECKPOINT_INTERRUPTION') } })).rejects.toThrow('CONTROLLED_CHECKPOINT_INTERRUPTION')
  setLang(locale === 'de' ? 'fr' : 'de')
  const restored = (await pending(kind, f))!; expect(restored).not.toBeNull(); expect(bound(kind, restored.snapshot)).toBe(locale)
  expect((await adopt(kind, f, restored.snapshot.run.id)).snapshot.projection.state).toBe('completed'); expect(calls).toHaveBeenCalledOnce()
})
it.each(combinations)('$locale/$kind retains every exact author leaf and does not modify saved content during generation', async ({ locale, kind }) => {
  const f = await seed(), author = '作者原文 {{literal}} {value} <tag> 😀'; await db.works.update(f.scope.workId, { title: author, description: author, genres: ['xuanhuan', author] }); await db.worldGroups.update(f.groupId, { name: author, description: author })
  const view = (await db.worldviews.where('projectId').equals(f.scope.projectId).filter(row => row.worldGroupId === f.groupId).first())!; await db.worldviews.update(view.id!, { worldOrigin: author })
  const work = await db.works.get(f.scope.workId), group = await db.worldGroups.get(f.groupId); setLang(locale)
  const calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind)), generated = await generate(kind, f, calls)
  const body = calls.mock.calls[0][0].map(message => message.content).join('\n')
  expect(body).toContain(author); if (locale !== 'zh-CN') expect(body.split(author).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(await db.works.get(f.scope.workId)).toEqual(work); expect(await db.worldGroups.get(f.groupId)).toEqual(group)
  expect(bound(kind, generated.snapshot)).toBe(locale)
})
it.each(combinations)('$locale/$kind preserves language during project roundtrip without reauthorizing imported nonportable candidate state', async ({ locale, kind }) => {
  const f = await seed(), calls = vi.fn(async (_messages: ChatMessage[]) => raw(kind)); setLang(locale)
  const generated = await generate(kind, f, calls), backup = await exportProjectJSON(f.scope.projectId), backupHash = await hashCanonicalValue(backup), importedId = await importProjectJSON(backup), project = (await db.projects.get(importedId))!, run = (await db.agentRuns.where('projectId').equals(importedId).first())!
  const importedScope: WorkspaceScope = { projectId: importedId, worldId: project.activeWorldId!, workId: project.activeWorkId! }, importedGroup = (await db.worldGroups.where('projectId').equals(importedId).filter(group => group.name === 'Original primary').first())!
  expect(JSON.parse(run.contractJson).executionBindings[0].instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  const fakeFixture = { ...f, scope: importedScope, groupId: importedGroup.id! }
  expect(run.status).toBe('cancelled'); expect(run.terminalReceiptHash).toBeNull()
  expect(await pending(kind, fakeFixture)).toBeNull(); expect(await recoverable(kind, fakeFixture)).toBeNull()
  expect(await hashCanonicalValue(backup)).toBe(backupHash); expect((await pending(kind, f))!.candidate.candidateHash).toBe(generated.candidate.candidateHash); expect(calls).toHaveBeenCalledOnce()
})
it.each(['suggest', 'expand'] as const)('%s binds source revisions to the authorized prompt language across preference changes', async kind => {
  const f = await seed()
  const source = (locale: LangCode) => kind === 'suggest' ? suggest.readWorldSuggestSourceV1(f.scope, locale)
    : expand.readWorldviewExpandSourceV1(f.scope, f.groupId, locale)
  setLang('en')
  const original = await source('en')
  setLang('fr')
  expect(await source('en')).toEqual(original)
  expect((await source('fr')).revision).not.toBe(original.revision)
  expect(await db.agentRuns.count()).toBe(0)
})
it('structural run selection rejects translated/fake objective identity and exact bindings cannot be borrowed', async () => {
  const f = await seed(), source = gold.rows.find(row => row.kind === 'expand' && row.mode === 'full')!, input = JSON.parse(source.contractJSON)
  input.scope.projectId = f.scope.projectId; input.scope.worldGroupId = f.groupId; input.objective = `为世界组 #${f.groupId} “Original primary”生成可确认六字段世界观扩写`; input.executionBindings[0].skillId = 'unrelated.skill'
  await createAgentRunV1({ scope: f.scope, worldGroupId: f.groupId, contract: input })
  expect(await expand.readRecoverableWorldviewExpandRunV1({ scope: f.scope, worldGroupId: f.groupId })).toBeNull()
})
it.each(SUPPORTED_LOCALES)('%s type and genre presentation reuses exact metadata/aliases while preserving unknown author values', locale => {
  expect(formatWorkIntentGenres(['xuanhuan', '  unknown author  '], locale)).toBe((locale === 'zh-CN' ? 'xuanhuan' : workIntentTranslator(locale)('workGenre_xuanhuan')) + workIntentTranslator(locale)('listSeparator') + '  unknown author  ')
  for (const id of Object.keys(WORLD_GROUP_TYPE_LABELS)) expect(worldGenerationTypeLabel(id as WorldGroupType, locale)).toBe(t(locale, `worldType_${id}` as keyof typeof sourceMessages))
  expect(worldGenerationTypeLabel('future-type' as WorldGroupType, locale)).toBe('undefined')
  const error = new WorldGenerationError(locale, 'errorSuggestAdoptionRejected', undefined, { originalDiagnostic: '原始未识别拒绝', useOriginalChineseMessage: true })
  expect(error.message).toBe(locale === 'zh-CN' ? '原始未识别拒绝' : t(locale, 'errorSuggestAdoptionRejected')); expect(error.originalDiagnostic).toBe('原始未识别拒绝')
})
it('rejects source metadata drift and new owned text or global preference reads in the migrated async recovery boundaries', () => {
  const old = WORLD_GROUP_TYPE_LABELS.primary
  try { WORLD_GROUP_TYPE_LABELS.primary = 'Changed'; expect(assertWorldGenerationTypeSources).toThrow('I18N_WORLD_TYPE_SOURCE_STALE') } finally { WORLD_GROUP_TYPE_LABELS.primary = old }
  assertWorldGenerationTypeSources()
  const allowed = new Set([...protocols.literals, ...Object.keys(sourceMessages), ...SUPPORTED_LOCALES, 'I18N_WORLD_TYPE_SOURCE_STALE'])
  for (const file of ['src/lib/agent/run/world-suggest-durable.ts', 'src/lib/agent/run/worldview-expand-durable.ts', 'src/lib/agent/run/world-instruction-language.ts', 'src/lib/ai/world-generation-request-text.ts']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    const walk = (node: ts.Node) => {
      if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && !ts.isImportDeclaration(node.parent) && !ts.isLiteralTypeNode(node.parent)) {
        expect(node.text).not.toMatch(/\p{Script=Han}/u)
        // #991 lifecycle and authorization tokens are valid only at these wire positions.
        const family = file.endsWith('/world-suggest-durable.ts') ? 'world-suggest'
          : file.endsWith('/worldview-expand-durable.ts') ? 'worldview-expand' : undefined
        const protocol = family !== undefined && [
          "['operationFingerprint']",
          "transport.requestLifecycle.phase === 'pre-dispatch'",
          "artifactKind: 'raw-response'",
          "reason: '" + family + "-model-not-dispatched'",
          "['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying']",
        ].includes(node.parent.getText(ast))
        expect(allowed.has(node.text) || protocol, node.text).toBe(true)
      }
      if (ts.isFunctionDeclaration(node) && !node.name?.text.startsWith('generateWorld')) expect(node.getText(ast)).not.toMatch(/\bgetLang\s*\(/)
      ts.forEachChild(node, walk)
    }; walk(ast)
  }
})
