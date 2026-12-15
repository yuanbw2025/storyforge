import { describe, expect, it, vi } from 'vitest'
import {
  prepareGenerationNode,
  runGenerationNode,
} from '../../src/lib/generation/generation-node'
import { resolveRequestConfig, type StreamResult } from '../../src/lib/ai/client'
import { createWorkflowGenerationNode } from '../../src/lib/generation/workflow-generation-node'

describe('PIPELINE-3 · 既有工作流节点兼容', () => {
  it('PromptWorkflow 步骤经 GenerationNode 执行且不自动写回', async () => {
    const start = vi.fn(async () => '步骤产物')
    const node = createWorkflowGenerationNode({
      workflowId: 8,
      stepId: 'step-2',
      category: 'story.core',
      projectId: 3,
      ai: { start },
    })
    const result = await runGenerationNode(
      node,
      prepareGenerationNode(node, [{ role: 'user', content: '上一步已确认产物' }]),
    )

    expect(node.id).toBe('workflow.8.step-2')
    expect(node.editableInput).toBe(true)
    expect(start).toHaveBeenCalledWith(
      [{ role: 'user', content: '上一步已确认产物' }],
      undefined,
      { formalEntryId: 'prompt.workflow.step', category: 'story.core', projectId: 3 },
    )
    expect(result.output).toBe('步骤产物')
    expect(result.adopted).toBe(false)
  })

  it('MCP 实验沿用已审核的路由和回执对象，每次授权只发送一次', async () => {
    const resolution = resolveRequestConfig({
      provider: 'ollama', model: 'local-test', baseUrl: 'http://localhost:1234/v1', apiKey: '', maxTokens: 0, temperature: 0,
    }, { category: 'story.core', projectId: 3 })
    const status: StreamResult = {}
    const start = vi.fn(async () => '实验草稿')
    const node = createWorkflowGenerationNode({
      workflowId: 9, stepId: 'review', category: 'story.core', projectId: 3,
      ai: { start }, request: [resolution, status],
    })
    const input = [{ role: 'user' as const, content: '核对来信' }]
    const result = await runGenerationNode(node, prepareGenerationNode(node, input))
    expect(start).toHaveBeenCalledExactlyOnceWith(input, undefined, {
      formalEntryId: 'prompt.workflow.step', category: 'story.core', projectId: 3, transportRetryPolicy: 'none',
    }, resolution, status)
    expect(result).toMatchObject({ output: '实验草稿', adopted: false })
  })
})
