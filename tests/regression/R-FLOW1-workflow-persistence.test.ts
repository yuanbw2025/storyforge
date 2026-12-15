import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useWorkflowStore } from '../../src/stores/workflow'
import type { PromptWorkflow } from '../../src/lib/types/workflow'
import { createLinearWorkflowGraph } from '../../src/lib/workflow/graph'
import {
  parseImportedWorkflows,
  serializeWorkflows,
} from '../../src/lib/workflow/import-export'
import { prepareMcpGrant } from '../../src/lib/storyforge-mcp/authorization'
import { changeMcpPromptWorkflow, listMcpPromptWorkflows, readMcpPromptWorkflow, recoverMcpPromptWorkflowChange } from '../../src/lib/storyforge-mcp/prompt-workflows'

function graphWorkflow(name = '可视化工作流'): PromptWorkflow {
  const steps = [
    {
      stepId: 'seed',
      label: '故事种子',
      promptModuleKey: 'story.generate' as const,
      userConfirmRequired: true,
    },
    {
      stepId: 'world',
      label: '世界设定',
      promptModuleKey: 'worldview.dimension' as const,
      userConfirmRequired: true,
    },
    {
      stepId: 'character',
      label: '角色设计',
      promptModuleKey: 'character.generate' as const,
      userConfirmRequired: true,
    },
  ]
  const graph = createLinearWorkflowGraph(steps)
  graph.nodes[0] = { ...graph.nodes[0], x: 137, y: 91 }
  graph.edges = [
    {
      edgeId: 'seed-world',
      sourceStepId: 'seed',
      targetStepId: 'world',
      targetVariable: 'storyCore',
    },
    {
      edgeId: 'seed-character',
      sourceStepId: 'seed',
      targetStepId: 'character',
      targetVariable: 'worldContext',
    },
  ]
  graph.viewport = { x: 10, y: 20, zoom: 1.2 }
  return {
    scope: 'user',
    name,
    description: '持久化测试',
    steps,
    graph,
    createdAt: 1,
    updatedAt: 1,
  }
}

describe('FLOW-1 · 工作流图持久化与专用导入导出', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    useWorkflowStore.setState({ workflows: [], loaded: false })
  })

  it('MCP reads and manages the exact native prompt workflow without modifying the original graph', async () => {
    const auth = { ...await prepareMcpGrant('device-prompt-assets'), signal: new AbortController().signal, expiresAt: Date.now() + 20_000 }
    const graph = graphWorkflow()
    const created = await changeMcpPromptWorkflow(auth, { requestKey: 'fixture-workflow-new', change: {
      kind: 'create', content: { ...graph },
    } }, 'fixture-workflow-created')
    if (!('workflow' in created)) throw new Error('缺少原生工作流')
    const id = created.workflow.workflowId
    const listed = (await listMcpPromptWorkflows(auth, { scope: 'user' })).workflows.find(row => row.workflowId === id)!
    const original = await readMcpPromptWorkflow(auth, { requestKey: 'fixture-workflow-read', workflowId: id, expectedRevision: listed.expectedRevision })
    expect(parseImportedWorkflows(JSON.parse(original.content))[0]?.graph).toEqual(graph.graph)
    expect(original.content).not.toContain('lastAuthorOperationId')
    const result = await changeMcpPromptWorkflow(auth, { requestKey: 'fixture-workflow-copy', change: {
      kind: 'clone', workflowId: id, expectedRevision: listed.expectedRevision, name: '实验副本',
    } }, 'fixture-workflow-cloned')
    if (!('workflow' in result)) throw new Error('缺少原生工作流副本')
    expect(await recoverMcpPromptWorkflowChange(auth, 'fixture-workflow-cloned')).toEqual(result)
    expect((await db.promptWorkflows.get(result.workflow.workflowId))?.graph).toEqual(graph.graph)
    const clone = (await listMcpPromptWorkflows(auth, { scope: 'user' })).workflows.find(row => row.workflowId === result.workflow.workflowId)!
    await expect(changeMcpPromptWorkflow(auth, { requestKey: 'fixture-workflow-remove', change: {
      kind: 'delete', workflowId: clone.workflowId, expectedRevision: listed.expectedRevision,
    } }, 'fixture-workflow-stale')).rejects.toMatchObject({ state: 'conflict' })
    await changeMcpPromptWorkflow(auth, { requestKey: 'fixture-workflow-remove', change: {
      kind: 'delete', workflowId: clone.workflowId, expectedRevision: clone.expectedRevision,
    } }, 'fixture-workflow-deleted')
    expect(await db.promptWorkflows.get(clone.workflowId)).toBeUndefined()
    expect(await readMcpPromptWorkflow(auth, { requestKey: 'fixture-workflow-read', workflowId: id, expectedRevision: listed.expectedRevision })).toEqual(original)
  })

  it('保存、刷新和克隆保留节点位置、连线、端口与视口', async () => {
    const originalId = await useWorkflowStore.getState().save(graphWorkflow())
    const stored = await db.promptWorkflows.get(originalId)

    expect(stored?.graph?.nodes[0]).toMatchObject({ stepId: 'seed', x: 137, y: 91 })
    expect(stored?.graph?.edges.map(edge => edge.targetVariable))
      .toEqual(['storyCore', 'worldContext'])
    expect(stored?.graph?.viewport).toEqual({ x: 10, y: 20, zoom: 1.2 })

    const cloneId = await useWorkflowStore.getState().clone(originalId, '图副本')
    const clone = await db.promptWorkflows.get(cloneId)
    expect(clone?.scope).toBe('user')
    expect(clone?.graph).toEqual(stored?.graph)
  })

  it('工作流 JSON 往返保留图，导入强制 user scope 且不携带原 ID', () => {
    const source = { ...graphWorkflow(), id: 777, scope: 'system' as const, isDefault: true }
    const [restored] = parseImportedWorkflows(JSON.parse(serializeWorkflows([source])), 1234)

    expect(restored.id).toBeUndefined()
    expect(restored.scope).toBe('user')
    expect(restored.isDefault).toBe(false)
    expect(restored.graph).toEqual(source.graph)
    expect(restored.createdAt).toBe(1234)
  })

  it('导入环路图在写库前失败，不静默删除坏边', () => {
    const source = graphWorkflow('坏图')
    source.graph!.edges.push({
      edgeId: 'world-seed',
      sourceStepId: 'world',
      targetStepId: 'seed',
      targetVariable: 'worldContext',
    })

    expect(() => parseImportedWorkflows(JSON.parse(serializeWorkflows([source]))))
      .toThrow('环路')
  })

  it('Store 拒绝悬空图且 promptWorkflows 行数保持不变', async () => {
    const source = graphWorkflow('悬空图')
    source.graph!.edges.push({
      edgeId: 'missing',
      sourceStepId: 'not-found',
      targetStepId: 'seed',
      targetVariable: 'worldContext',
    })

    await expect(useWorkflowStore.getState().save(source)).rejects.toThrow('连线来源不存在')
    expect(await db.promptWorkflows.count()).toBe(0)
  })
})
