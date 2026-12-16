import { createHash } from 'node:crypto'
import { beforeAll, beforeEach, afterEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/run-instruction-language-v1.json'
import { parseAgentRunContractV1, acceptAgentRunContractV1 } from '../../src/lib/agent/run/contract'
import { canonicalStringify, hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { createAgentRunV1, readAgentRunV1, reviseAgentRunContractV1 } from '../../src/lib/agent/run/event-store'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1, verifyAgentRunCheckpointV1 } from '../../src/lib/agent/run/checkpoint'
import { assertAgentSkillExecutionBindingV1 } from '../../src/lib/agent/execution-binding'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import type { AgentRunContractV1 } from '../../src/lib/types/agent-run'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'

beforeAll(async () => {
  await Promise.all([import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup')])
})
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK_IN_INSTRUCTION_LANGUAGE_METADATA') }))
  await db.delete(); await db.open()
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
const contract = (locale?: LangCode): AgentRunContractV1 => {
  const value = structuredClone(gold.rows[0].input) as AgentRunContractV1
  if (locale !== undefined) value.executionBindings![0].instructionLocale = locale
  return value
}
it.each(gold.rows)('$kind: absent language keeps independently captured complete old canonical JSON and hash without inferred defaults', async row => {
  const before = JSON.stringify(row.input), actual = await acceptAgentRunContractV1(row.input)
  expect(actual.contract).toEqual(row.accepted); expect(actual.contractHash).toBe(row.contractHash)
  expect(canonicalStringify(actual.contract)).toBe(row.canonical)
  expect(createHash('sha256').update(row.canonical).digest('hex')).toBe(row.canonicalSHA256)
  expect(Object.prototype.hasOwnProperty.call(actual.contract.executionBindings![0], 'instructionLocale')).toBe(false)
  await changeLanguage('fr')
  expect(await acceptAgentRunContractV1(row.input)).toEqual(actual)
  expect(JSON.stringify(row.input)).toBe(before)
})
it.each(SUPPORTED_LOCALES)('%s is explicit step metadata in canonical acceptance/hash and does not change permissions or source selection', async locale => {
  const input = contract(locale), before = JSON.stringify(input), accepted = await acceptAgentRunContractV1(input), legacy = await acceptAgentRunContractV1(contract())
  expect(accepted.contract.executionBindings![0].instructionLocale).toBe(locale)
  expect(accepted.contractHash).not.toBe(legacy.contractHash)
  expect(accepted.contract.permissions).toEqual(legacy.contract.permissions); expect(accepted.contract.budget).toEqual(legacy.contract.budget)
  const erased = structuredClone(accepted.contract); delete erased.executionBindings![0].instructionLocale
  expect(erased).toEqual(legacy.contract)
  expect(JSON.stringify(input)).toBe(before)
  expect((await acceptAgentRunContractV1(accepted.contract)).contractHash).toBe(accepted.contractHash)
})
it.each([null, '', 'en-US', 'unsupported', 12, {}, [], false])('rejects invalid instruction language %j before creating run/event records', async invalid => {
  const f = await seedCurrentWorkspace('Original metadata test'), input = contract()
  input.scope.projectId = f.scope.projectId
  Object.assign(input.executionBindings![0], { instructionLocale: invalid })
  expect(() => parseAgentRunContractV1(input)).toThrow()
  await expect(createAgentRunV1({ scope: f.scope, worldGroupId: null, contract: input })).rejects.toThrow()
  expect(await db.agentRuns.count()).toBe(0); expect(await db.agentRunEvents.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES)('%s stays frozen through original storage/checkpoint/export/import and detects contract tampering', async locale => {
  const f = await seedCurrentWorkspace('作者原始作品 {{title}}'), input = contract(locale)
  input.scope.projectId = f.scope.projectId
  const created = await createAgentRunV1({ scope: f.scope, worldGroupId: null, contract: input }), oldJSON = created.run.contractJson
  const acceptedEvent = created.events.find(event => event.type === 'contract.accepted')!
  expect(acceptedEvent.payload.contractJson).toBe(oldJSON)
  input.executionBindings![0].instructionLocale = locale === 'fr' ? 'de' : 'fr'
  await changeLanguage(locale === 'fr' ? 'de' : 'fr')
  const read = await readAgentRunV1(f.scope, created.run.id)
  expect(read.contract.version).toBe(1)
  expect((read.contract as AgentRunContractV1).executionBindings![0].instructionLocale).toBe(locale)
  expect(read.run.contractHash).toBe(created.run.contractHash)
  const payload = { authorMaterial: '作者原文 {{literal}} <tag> 😀' }, saved = await createAgentRunCheckpointV1({ scope: f.scope, runId: created.run.id, resumePayload: payload })
  expect(await verifyAgentRunCheckpointV1(f.scope, saved.checkpoint.id)).toBe(true)
  expect((await readLatestVerifiedAgentRunCheckpointV1(f.scope, created.run.id))!.resumePayload).toEqual(payload)
  const backup = await exportProjectJSON(f.scope.projectId), originalHash = await hashCanonicalValue(backup)
  const importedId = await importProjectJSON(backup), importedProject = (await db.projects.get(importedId))!, importedRun = (await db.agentRuns.where('projectId').equals(importedId).first())!
  const importedScope = { projectId: importedId, worldId: importedProject.activeWorldId!, workId: importedProject.activeWorkId! }, imported = await readAgentRunV1(importedScope, importedRun.id!)
  expect((imported.contract as AgentRunContractV1).executionBindings![0].instructionLocale).toBe(locale)
  expect(imported.contract.permissions).toEqual(read.contract.permissions)
  expect((await readLatestVerifiedAgentRunCheckpointV1(importedScope, importedRun.id!))!.resumePayload).toEqual(payload)
  expect(await hashCanonicalValue(backup)).toBe(originalHash)
  expect((await readAgentRunV1(f.scope, created.run.id)).run.contractJson).toBe(oldJSON)
  const invalid = structuredClone(backup), run = invalid.agentRuns[0], invalidContract = JSON.parse(run.contractJson)
  invalidContract.executionBindings[0].instructionLocale = 'unsupported'
  run.contractJson = canonicalStringify(invalidContract)
  const counts = [await db.projects.count(), await db.agentRuns.count(), await db.agentRunEvents.count()]
  await expect(importProjectJSON(invalid)).rejects.toThrow()
  expect([await db.projects.count(), await db.agentRuns.count(), await db.agentRunEvents.count()]).toEqual(counts)
  const changed = JSON.parse(oldJSON); changed.executionBindings[0].instructionLocale = locale === 'fr' ? 'de' : 'fr'
  await db.agentRuns.update(created.run.id, { contractJson: canonicalStringify(changed) })
  await expect(readAgentRunV1(f.scope, created.run.id)).rejects.toThrow()
  await db.agentRuns.update(created.run.id, { contractJson: oldJSON })
  expect((await readAgentRunV1(f.scope, created.run.id)).run.contractHash).toBe(created.run.contractHash)
})
it('retains exact step keys and the separate pure Skill binding contract; language metadata cannot become authority', () => {
  const input = contract('en'), binding = input.executionBindings![0]
  expect(() => parseAgentRunContractV1({ ...input, executionBindings: [{ ...binding, extra: true }] })).toThrow()
  expect(() => parseAgentRunContractV1({ ...input, permissions: { ...input.permissions, writeTargets: [{ table: 'worldGroups', fields: ['unregisteredField'], mode: 'author-confirmed' }] } })).toThrow()
  const { stepId: _step, instructionLocale: _locale, ...pure } = binding, skill = getAgentSkillV1('world-origin.world-suggest', 'world-origin')
  expect(() => assertAgentSkillExecutionBindingV1(pure, skill)).not.toThrow()
  expect(() => assertAgentSkillExecutionBindingV1({ ...pure, instructionLocale: 'en' } as typeof pure, skill)).toThrow()
})
it('only explicit contract revision changes the bound language and invalidates an older checkpoint', async () => {
  const f = await seedCurrentWorkspace('Original revision test'), input = contract('en'); input.scope.projectId = f.scope.projectId
  const created = await createAgentRunV1({ scope: f.scope, worldGroupId: null, contract: input }), saved = await createAgentRunCheckpointV1({ scope: f.scope, runId: created.run.id })
  const next = structuredClone(input); next.executionBindings![0].instructionLocale = 'fr'
  const revised = await reviseAgentRunContractV1({ scope: f.scope, runId: created.run.id, contract: next, expectedLastSequence: saved.snapshot.projection.lastSequence })
  expect(revised.run.generation).toBe(created.run.generation + 1); expect(revised.run.contractHash).not.toBe(created.run.contractHash)
  expect((revised.contract as AgentRunContractV1).executionBindings![0].instructionLocale).toBe('fr')
  expect(await verifyAgentRunCheckpointV1(f.scope, saved.checkpoint.id)).toBe(false)
})
