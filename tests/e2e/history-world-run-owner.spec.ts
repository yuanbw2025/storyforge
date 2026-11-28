import { test, expect } from '@playwright/test'

test('061 real World Run uses native evidence/checkpoint/recovery and never creates or borrows a Work', async ({ page, context, baseURL }) => {
  const origin = new URL(baseURL!).origin
  let posts = 0
  await context.addInitScript(() => localStorage.setItem('storyforge_guide_completed', 'history061-world-run'))
  await context.route('**/*', route => {
    if (route.request().method() === 'POST') posts++
    return new URL(route.request().url()).origin === origin && ['GET', 'HEAD'].includes(route.request().method()) ? route.continue() : route.abort()
  })
  await page.goto('./')
  const created = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { seedCurrentWorkspace } = await load<typeof import('../helpers/current-workspace')>('/storyforge/tests/helpers/current-workspace.ts')
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { createAgentRunV1, appendAgentRunEventV1 } = await load<typeof import('../../src/lib/agent/run/event-store')>('/storyforge/src/lib/agent/run/event-store.ts')
    const { createAgentSkillExecutionBindingV1 } = await load<typeof import('../../src/lib/agent/execution-binding')>('/storyforge/src/lib/agent/execution-binding.ts')
    const { getAgentSkillV1 } = await load<typeof import('../../src/lib/agent/skill-registry')>('/storyforge/src/lib/agent/skill-registry.ts')
    const { recordAgentRunArtifactV1 } = await load<typeof import('../../src/lib/memory/artifact-store')>('/storyforge/src/lib/memory/artifact-store.ts')
    const { createAgentRunCheckpointV1 } = await load<typeof import('../../src/lib/agent/run/checkpoint')>('/storyforge/src/lib/agent/run/checkpoint.ts')
    const f = await seedCurrentWorkspace('061 原生 World Run', { purpose: 'world-engine' })
    const scope = { projectId: f.scope.projectId, worldId: f.scope.worldId }
    await db.works.delete(f.scope.workId); await db.projects.update(scope.projectId, { activeWorkId: null })
    const binding = await createAgentSkillExecutionBindingV1(getAgentSkillV1('world-origin.history-text'))
    let run = await createAgentRunV1({ scope, contract: {
      version: 1, objective: '原生World历史', workflowKind: 'direct-generation', scope: { ...scope, worldGroupId: null },
      executionBindings: [{ ...binding, stepId: 'history.generate' }],
      permissions: { contextSourceKeys: ['worldview'], writeTargets: [{ table: 'histories', fields: ['overview'], mode: 'author-confirmed' }] },
      budget: { maxModelCalls: 1, maxToolCalls: 4, maxInputTokens: 8000, maxOutputTokens: 2000, maxAttemptsPerStep: 1 },
      acceptance: [{ id: 'history.output', kind: 'output-present', required: true }],
      verificationPlan: [{ id: 'history.terminal', kind: 'terminal', verifier: 'terminal-v1', criterionIds: ['history.output'] }],
      failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
    } })
    run = await appendAgentRunEventV1({ scope, runId: run.run.id, type: 'step.scheduled', payload: { stepId: 'history.generate' } })
    run = await appendAgentRunEventV1({ scope, runId: run.run.id, type: 'step.started', payload: { stepId: 'history.generate', attempt: 1 } })
    const exact = await recordAgentRunArtifactV1({ scope, runId: run.run.id, artifactKind: 'tool-result', content: 'World 原始证据 Ω\n尾空格  ', stepId: 'history.generate', attempt: 1 })
    await createAgentRunCheckpointV1({ scope, runId: run.run.id, resumePayload: { version: 1, portable: true, draft: '待确认历史' } })
    await appendAgentRunEventV1({ scope, runId: run.run.id, type: 'run.paused', payload: { reason: 'native refresh', recoverable: true } })
    return { scope, runId: run.run.id, exactHash: exact.artifact.contentHash }
  })
  await page.reload()
  const restored = await page.evaluate(async ({ scope, runId, exactHash }) => {
    const load = new Function('path', 'return import(path)') as <T>(path: string) => Promise<T>
    const { db } = await load<typeof import('../../src/lib/db/schema')>('/storyforge/src/lib/db/schema.ts')
    const { beginAgentRunRecoveryV1, completeAgentRunRecoveryV1 } = await load<typeof import('../../src/lib/agent/run/checkpoint')>('/storyforge/src/lib/agent/run/checkpoint.ts')
    const { appendAgentRunEventV1, readAgentRunV1, deleteAgentRunV1, verifyRecordedMemorySettlementV1 } = await load<typeof import('../../src/lib/agent/run/event-store')>('/storyforge/src/lib/agent/run/event-store.ts')
    const { readAgentRunArtifactExactV1 } = await load<typeof import('../../src/lib/memory/artifact-store')>('/storyforge/src/lib/memory/artifact-store.ts')
    const plan = await beginAgentRunRecoveryV1({ scope, runId })
    await completeAgentRunRecoveryV1({ scope, runId, checkpointHash: plan.checkpointHash })
    await appendAgentRunEventV1({ scope, runId, type: 'run.cancelled', payload: { reason: '作者取消' } })
    const snapshot = await readAgentRunV1(scope, runId)
    const receipt = await verifyRecordedMemorySettlementV1({ scope, snapshot })
    const exact = await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind: 'tool-result', contentHash: exactHash })
    const result = { row: snapshot.run, state: snapshot.projection.state, payload: plan.resumePayload, exact, receiptHash: receipt.receipt.receiptHash, works: await db.works.count() }
    await deleteAgentRunV1(scope, runId)
    return { ...result, afterDelete: await db.agentRuns.get(runId), eventsAfterDelete: await db.agentRunEvents.where('runId').equals(runId).count() }
  }, created)
  expect(restored.row).toMatchObject({ worldId: created.scope.worldId, workId: null, productRuntimeSessionId: null })
  expect(restored.state).toBe('cancelled')
  expect(restored.payload).toEqual({ version: 1, portable: true, draft: '待确认历史' })
  expect(restored.exact).toBe('World 原始证据 Ω\n尾空格  ')
  expect(restored.receiptHash).toMatch(/^[a-f0-9]{64}$/)
  expect(restored.works).toBe(0)
  expect(restored.afterDelete).toBeUndefined()
  expect(restored.eventsAfterDelete).toBe(0)
  expect(posts).toBe(0)
})
