import { afterEach, expect, it, vi } from 'vitest'
import { streamRegisteredAIEntryV1 } from '../../src/lib/agent/formal-ai-entry'
import { McpAttachments } from '../../src/lib/storyforge-mcp/attachments'
import type { McpAuthorization } from '../../src/lib/storyforge-mcp/authorization'
import { planMcpExperiment, runMcpExperiment } from '../../src/lib/storyforge-mcp/workflow-experiment'
import { useAIConfigStore } from '../../src/stores/ai-config'

vi.mock('../../src/lib/storyforge-mcp/authorization', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/storyforge-mcp/authorization')>(),
  readAuthorizedWorkspace: async () => ({ scope: { projectId: 1 } }),
}))
vi.mock('../../src/lib/storyforge-mcp/project-sections', () => ({ resolveMcpProjectSection: () => undefined }))
vi.mock('../../src/lib/storyforge-mcp/node-flows', () => ({ readGroup: async () => null }))
vi.mock('../../src/lib/storyforge-mcp/prompt-workflows', async () => {
  const { createLinearWorkflowGraph } = await import('../../src/lib/workflow/graph')
  const steps = ['first', 'second'].map(stepId => ({
    stepId, label: stepId, promptModuleKey: 'worldview.dimension' as const, userConfirmRequired: true,
  }))
  return { inspectPromptWorkflow: async () => ({ name: 'preview', steps, graph: createLinearWorkflowGraph(steps) }) }
})
vi.mock('../../src/stores/prompt', () => ({ usePromptStore: { getState: () => ({ init: async () => {} }) } }))
vi.mock('../../src/lib/workflow/step-messages', () => ({
  assembleWorkflowStepMessages: async () => ({ template: { name: 'test' }, messages: [{ role: 'user', content: 'test' }] }),
}))

const original = useAIConfigStore.getState()
afterEach(() => { vi.unstubAllGlobals(); useAIConfigStore.setState(original) })

it.each([
  ['length', 'partial text', 4096],
  ['length', '', 0],
  ['MAX_TOKENS', 'partial text', 0],
  ['stop', 'complete text', 4096],
] as const)('handles %s with "%s" and legacy maxTokens=%i', async (reason, content, maxTokens) => {
  const signal = new AbortController().signal
  const auth: McpAuthorization = { capability: 'workspace-author', signal, scopeKey: 'test', accountSession: 'local-author', expiresAt: null }
  const files = new McpAttachments()
  const input = { workflowId: 1, workflowRevision: 'a'.repeat(64), requestKey: 'test', change: { kind: 'run' as const } }
  useAIConfigStore.setState({ presets: [], taskRoutes: {}, config: { provider: 'agnes', model: 'agnes-2.5-flash',
    baseUrl: 'https://test.invalid/v1', apiKey: 'synthetic', temperature: 0, maxTokens } })
  const bodies: object[] = []
  vi.stubGlobal('fetch', async (_url: unknown, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)))
    const chunk = { choices: [{ delta: { content }, finish_reason: reason }] }
    return new Response('data: ' + JSON.stringify(chunk) + '\n\ndata: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } })
  })
  const plan = await planMcpExperiment(auth, input, files)
  const reply = await runMcpExperiment(auth, input, files, plan.revision, plan.model, {
    stop: () => {},
    start: async (messages, _overrides, meta, resolution, status) => {
      let output = ''
      for await (const delta of streamRegisteredAIEntryV1(messages, resolution!.config, meta, signal, status, resolution)) output += delta
      return output
    },
  }, signal)
  expect(bodies).toHaveLength(1)
  for (const key of ['max_tokens', 'max_completion_tokens', 'max_output_tokens']) expect(bodies[0]).not.toHaveProperty(key)
  if (reason === 'stop') {
    expect(reply).toMatchObject({ state: 'completed', result: { nextStepId: 'second', finishReason: reason } })
  } else {
    expect(reply).toMatchObject({ state: 'needs_verification', result: { truncated: true, finishReason: reason } })
    expect(reply.result).not.toHaveProperty('nextStepId')
  }
  if (!content) return expect(reply.result).not.toHaveProperty('attachment')
  const id = (reply.result as { attachment: { id: string } }).attachment.id
  expect(await files.source(id).text()).toBe(content)
  expect(JSON.stringify(reply)).not.toContain(content)
  const next = planMcpExperiment(auth, { ...input, previousAttachmentId: id }, files)
  if (reason === 'stop') await expect(next).resolves.toMatchObject({ step: { stepId: 'second' } })
  else await expect(next).rejects.toMatchObject({ state: 'not_available' })
})
