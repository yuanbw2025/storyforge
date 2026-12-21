import { expect, it } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyFragment } from '../../src/i18n/project-copy-value'
import { hashAgentRunProjectionV1, replayAgentRunEventsV1, replayFailureMessage } from '../../src/lib/agent/run/projection'

const event = (sequence: number, type: string, payload: Record<string, unknown>) => ({
  version: 1, runId: 9, sequence, generation: 1, projectId: 7, worldGroupId: null, contractHash: 'a'.repeat(64),
  type, createdAt: 1_786_111_000_000 + sequence, payload,
})

it('translates a current replay failure without changing the event, digest or recovery state', async () => {
  const created = event(1, 'run.created', { objectiveHash: 'b'.repeat(64) })
  const scheduled = event(2, 'step.scheduled', { stepId: 'outline.generate' })
  const input = [created, scheduled, { ...scheduled, sequence: 3 }]
  const serialized = JSON.stringify(input)
  const projection = replayAgentRunEventsV1(input)
  expect(projection.errors).toEqual(['步骤 outline.generate 重复调度'])
  const before = await hashAgentRunProjectionV1(projection)
  const message = replayFailureMessage(projection)
  if (!(message instanceof ProjectCopyFragment)) throw Error('Expected an in-memory diagnostic')
  const texts = new Set<string>()
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    await prepareProjectCopyLocale(locale)
    const text = message.formatNative(locale)
    expect(text).toContain('outline.generate')
    expect(text).not.toContain('/source_')
    texts.add(text)
    expect(await hashAgentRunProjectionV1(projection)).toBe(before)
    expect(projection.state).toBe('recovery_required')
    expect(projection.errors).toEqual([String(message)])
  }
  expect(texts.size).toBe(6)
  expect(JSON.stringify(input)).toBe(serialized)
  const copy = { ...projection, errors: [...projection.errors] }
  expect(await hashAgentRunProjectionV1(copy)).toBe(before)
  expect(replayFailureMessage(copy)).toBe(projection.errors[0])
  projection.errors[0] = 'manual $& {p0}'
  expect(replayFailureMessage(projection)).toBe('manual $& {p0}')
  const gap = replayAgentRunEventsV1([created, input[2]])
  expect(replayFailureMessage(gap)).toBeInstanceOf(ProjectCopyFragment)
  expect(gap.errors).toEqual(['事件序列不连续：期望 2，收到 3'])
  expect(replayFailureMessage(replayAgentRunEventsV1([created, scheduled]))).toBe('')
})
