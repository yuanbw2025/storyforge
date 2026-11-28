import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { createAgentSkillExecutionBindingV1 } from '../../src/lib/agent/execution-binding'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import { createAgentRunV1, readAgentRunV1, appendAgentRunEventV1, deleteAgentRunV1, reviseAgentRunContractV1 } from '../../src/lib/agent/run/event-store'
import { createAgentRunCheckpointV1, beginAgentRunRecoveryV1, completeAgentRunRecoveryV1 } from '../../src/lib/agent/run/checkpoint'
import { recordAgentRunArtifactV1, readAgentRunArtifactExactV1 } from '../../src/lib/memory/artifact-store'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { deleteWork, deleteWorld } from '../../src/lib/workspace/lifecycle'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../../src/lib/workspace/scope'

beforeEach(async () => {
  await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('No model/network calls') }))
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close() })
async function fixture(zeroWork = false) {
  const f = await seedCurrentWorkspace('World 历史 durable Run', { purpose: 'world-engine' })
  const scope = { projectId: f.scope.projectId, worldId: f.scope.worldId }
  if (zeroWork) { await db.works.delete(f.scope.workId); await db.projects.update(scope.projectId, { activeWorkId: null }) }
  const binding = await createAgentSkillExecutionBindingV1(getAgentSkillV1('world-origin.history-text'))
  const contract = {
    version: 1, objective: '历史总述作者候选', workflowKind: 'direct-generation',
    scope: { projectId: scope.projectId, worldId: scope.worldId, worldGroupId: null },
    executionBindings: [{ ...binding, stepId: 'history.generate' }],
    permissions: { contextSourceKeys: ['worldview'], writeTargets: [{ table: 'histories', fields: ['overview'], mode: 'author-confirmed' }] },
    budget: { maxModelCalls: 1, maxToolCalls: 4, maxInputTokens: 8000, maxOutputTokens: 2000, maxAttemptsPerStep: 1 },
    acceptance: [{ id: 'history.output', kind: 'output-present', required: true }],
    verificationPlan: [{ id: 'history.terminal', kind: 'terminal', verifier: 'terminal-v1', criterionIds: ['history.output'] }],
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  }
  return { scope, workScope: f.scope, contract }
}

it('persists a real World Run with zero Work reads, exact evidence, checkpoint/recovery and original terminal settlement', async () => {
  const f = await fixture(true)
  const get = vi.spyOn(db.works, 'get').mockImplementation(() => { throw Error('No Work may be borrowed') })
  let run = await createAgentRunV1({ scope: f.scope, contract: f.contract })
  expect(run.run).toMatchObject({ worldId: f.scope.worldId, workId: null, productRuntimeSessionId: null })
  expect(run.contract.scope.worldId).toBe(f.scope.worldId)
  expect(await assertRecordInScope(f.scope, 'agentRuns', run.run, { owner: 'world' })).toBe(true)
  run = await appendAgentRunEventV1({ scope: f.scope, runId: run.run.id, type: 'step.scheduled', payload: { stepId: 'history.generate' } })
  run = await appendAgentRunEventV1({ scope: f.scope, runId: run.run.id, type: 'step.started', payload: { stepId: 'history.generate', attempt: 1 } })
  const evidence = await recordAgentRunArtifactV1({ scope: f.scope, runId: run.run.id, artifactKind: 'tool-result', content: '世界原始证据 Ω\n尾空格  ', stepId: 'history.generate', attempt: 1 })
  expect(await readAgentRunArtifactExactV1({ projectId: f.scope.projectId, artifactKind: 'tool-result', contentHash: evidence.artifact.contentHash })).toBe('世界原始证据 Ω\n尾空格  ')
  const saved = await createAgentRunCheckpointV1({ scope: f.scope, runId: run.run.id, resumePayload: { version: 1, portable: true, draft: '作者候选' } })
  await appendAgentRunEventV1({ scope: f.scope, runId: run.run.id, type: 'run.paused', payload: { reason: 'refresh', recoverable: true }, expectedLastSequence: saved.snapshot.projection.lastSequence })
  db.close(); await db.open()
  const recovery = await beginAgentRunRecoveryV1({ scope: f.scope, runId: run.run.id })
  expect(recovery.resumePayload).toEqual({ version: 1, portable: true, draft: '作者候选' })
  await completeAgentRunRecoveryV1({ scope: f.scope, runId: run.run.id, checkpointHash: recovery.checkpointHash })
  const cancelled = await appendAgentRunEventV1({ scope: f.scope, runId: run.run.id, type: 'run.cancelled', payload: { reason: '作者取消' } })
  expect(cancelled.events.some(event => event.type === 'memory.settlement.recorded')).toBe(true)
  expect((await readAgentRunV1(f.scope, run.run.id)).projection.state).toBe('cancelled')
  expect(get).not.toHaveBeenCalled()
  get.mockRestore()
  expect(await db.works.count()).toBe(0)
})

it('refuses World/Work impersonation, foreign roots, widened Skills/fields and runtime/node/conversation borrowing', async () => {
  const f = await fixture(), other = await seedCurrentWorkspace('外来世界', { purpose: 'world-engine' })
  const run = await createAgentRunV1({ scope: f.scope, contract: f.contract })
  await expect(readAgentRunV1(f.workScope, run.run.id)).rejects.toThrow()
  await expect(readAgentRunV1({ projectId: other.scope.projectId, worldId: other.scope.worldId }, run.run.id)).rejects.toThrow()
  expect(await readOwnedRows(f.workScope, 'agentRuns', { owner: 'work' })).toEqual([])
  for (const change of [
    { executionBindings: [{ ...f.contract.executionBindings[0], skillId: 'world-origin.story-core' }] },
    { permissions: { ...f.contract.permissions, writeTargets: [{ table: 'storyCores', fields: ['logline'], mode: 'author-confirmed' }] } },
    { permissions: { ...f.contract.permissions, contextSourceKeys: ['chapters'] } },
    { scope: { ...f.contract.scope, worldId: other.scope.worldId } },
    { scope: { ...f.contract.scope, chapterIds: [1] } },
  ]) await expect(createAgentRunV1({ scope: f.scope, contract: { ...f.contract, ...change } })).rejects.toThrow()
  for (const change of [{ productRuntimeSessionId: 1 }, { productBuildId: 1 }, { conversationId: 1 }]) await expect(createAgentRunV1({ scope: f.scope, contract: f.contract, ...change })).rejects.toThrow()
  await expect(createAgentRunV1({ scope: f.workScope, contract: f.contract })).rejects.toThrow('World owner')
  await expect(reviseAgentRunContractV1({ scope: f.scope, runId: run.run.id, contract: { ...f.contract, scope: { ...f.contract.scope, worldId: other.scope.worldId } } })).rejects.toThrow()
  await db.agentRuns.update(run.run.id, { workId: f.workScope.workId })
  await expect(readAgentRunV1(f.scope, run.run.id)).rejects.toThrow('一个')
})

it('rolls back caller-owned creation/events and rejects stale sequences without losing existing World history', async () => {
  const f = await fixture(true)
  await expect(db.transaction('rw', scopeTransactionTables(db.worldGroups, db.chapters, db.outlineNodes, db.agentConversations, db.agentRuns, db.agentRunEvents), async () => {
    await createAgentRunV1({ scope: f.scope, contract: f.contract }); throw Error('native caller abort')
  })).rejects.toThrow('native caller abort')
  expect(await db.agentRuns.count()).toBe(0); expect(await db.agentRunEvents.count()).toBe(0)
  const run = await createAgentRunV1({ scope: f.scope, contract: f.contract })
  await expect(appendAgentRunEventV1({ scope: f.scope, runId: run.run.id, type: 'step.scheduled', payload: { stepId: 'history.generate' }, expectedLastSequence: 0 })).rejects.toThrow('expected=0')
  expect((await readAgentRunV1(f.scope, run.run.id)).projection.lastSequence).toBe(2)
  await deleteAgentRunV1(f.scope, run.run.id)
  expect(await db.agentRuns.count()).toBe(0)
})

it('roundtrips World owner and signed scope through existing portable backup and deletes only the true owner', async () => {
  const f = await fixture()
  const run = await createAgentRunV1({ scope: f.scope, contract: f.contract })
  await createAgentRunCheckpointV1({ scope: f.scope, runId: run.run.id, resumePayload: { version: 1, portable: true, draft: '待确认历史' } })
  const terminal = await createAgentRunV1({ scope: f.scope, contract: f.contract })
  await appendAgentRunEventV1({ scope: f.scope, runId: terminal.run.id, type: 'run.cancelled', payload: { reason: '作者取消' } })
  const original = await exportProjectJSON(f.scope.projectId)
  const projectCount = await db.projects.count()
  for (const keepWorldOwner of [true, false]) {
    const forged = structuredClone(original), raw = forged.agentRuns![0]
    Reflect.set(raw, '_workOwnerExportId', 0)
    if (!keepWorldOwner) Reflect.deleteProperty(raw, '_worldOwnerExportId')
    await expect(importProjectJSON(forged)).rejects.toThrow(/owner|归属|World Run|便携|互斥/)
    expect(await db.projects.count()).toBe(projectCount)
  }
  const imported = await importProjectJSON(original)
  const project = (await db.projects.get(imported))!, scope = { projectId: imported, worldId: project.activeWorldId! }
  const copy = (await db.agentRuns.where('projectId').equals(imported).toArray())[0]
  expect(copy).toMatchObject({ worldId: scope.worldId, workId: null, productRuntimeSessionId: null })
  expect(JSON.parse(copy.contractJson).scope.worldId).toBe(scope.worldId)
  expect((await readAgentRunV1(scope, copy.id!)).projection.errors).toEqual([])
  const importedTerminal = (await db.agentRuns.where('projectId').equals(imported).toArray()).find(row => row.status === 'cancelled')!
  expect((await readAgentRunV1(scope, importedTerminal.id!)).projection.errors).toEqual([])
  await deleteWork(f.workScope.workId)
  expect((await readAgentRunV1(f.scope, run.run.id)).run.id).toBe(run.run.id)
  await deleteWorld(f.scope.worldId, { confirm: true })
  expect(await db.agentRuns.get(run.run.id)).toBeUndefined()
  expect(await db.agentRunEvents.where('runId').equals(run.run.id).count()).toBe(0)
  expect(await db.agentRunCheckpoints.where('runId').equals(run.run.id).count()).toBe(0)
  expect((await readAgentRunV1(scope, copy.id!)).run.id).toBe(copy.id)
}, 15000)
