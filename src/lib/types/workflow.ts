/**
 * 提示词工作流（PromptWorkflow）— v3 §3.7
 *
 * 用户的真实创作流程是链式的：
 *   想法 → 故事核心 → 世界观 → 卷大纲 → 章节大纲 → 章节正文 → 润色
 *
 * 工作流让用户一键跑完整条链，每步可以审核 / 修改 / 跳过 / 重生成。
 */
import type { PromptModuleKey } from './prompt'

/**
 * 步骤输出的"自动写回"目标（Phase 17）
 *
 * 工作流跑完一步后，输出文本可以自动保存到当前项目的对应数据：
 * - worldview-field: 写到 worldview[field]（如 worldOrigin、races）
 * - storyCore-field: 写到 storyCore[field]（如 logline、theme）
 * - chapter-content: 写到指定章节的 content（需要 chapterId 或 outlineNodeId）
 * - none: 不自动写，仅复制到剪贴板（默认）
 *
 * 复杂目标（角色/大纲多节点）需要 AI 输出结构化 JSON，留待后续 Phase。
 */
export type SaveTarget =
  | { type: 'worldview-field'; field: string; mode?: 'replace' | 'append' }
  | { type: 'storyCore-field'; field: string; mode?: 'replace' | 'append' }
  | { type: 'creativeRules-field'; field: string; mode?: 'replace' | 'append' }
  /** 期望 AI 输出 JSON 数组，每项是一个 character。前端解析后批量 addCharacter */
  | { type: 'create-characters' }
  /** 期望 AI 输出 JSON 数组（嵌套树）。前端递归 addNode */
  | { type: 'create-outline-nodes' }
  /** 期望 AI 输出 JSON 数组，批量 addForeshadow */
  | { type: 'create-foreshadows' }

export interface PromptWorkflowStep {
  /** UUID（前端生成） */
  stepId: string
  /** 用户可见的步骤名 */
  label: string
  /** 用哪个模板（按 moduleKey 找当前激活的） */
  promptModuleKey: PromptModuleKey
  /** 指定具体模板版本；不指定时用当前激活模板 */
  templateId?: number
  /**
   * 上一步输出如何映射到本步变量。
   * { previousOutput: 'worldContext' } 表示上一步的输出文本
   * 作为本步 ctx.worldContext 传入。
   */
  inputMapping?: Record<string, string>
  /** 本步执行前是否暂停让用户确认参数 */
  userConfirmRequired?: boolean
  /** 用户调整运行时参数（在 Runner 里设置） */
  parameterValues?: Record<string, unknown>
  /** 给 AI 的额外提示（每步可独立设置） */
  userHint?: string
  /** 模板变量的作者补充；键来自 PromptTemplate.variableBindings.variable。 */
  inputValues?: Record<string, string>
  /** Phase 17：本步输出的自动写回目标 */
  saveTarget?: SaveTarget
}

/** FLOW-1 · 画布节点只保存布局，业务配置仍唯一来自 PromptWorkflowStep。 */
export interface PromptWorkflowGraphNode {
  stepId: string
  x: number
  y: number
}

/**
 * FLOW-1 · 一条显式数据边。
 *
 * source 节点的作者确认输出会写入 target 节点的 targetVariable；作品数据仍由
 * target Prompt 声明的 CONTEXT_SOURCES 读取，边不能变成数据库旁路。
 */
export interface PromptWorkflowGraphEdge {
  edgeId: string
  sourceStepId: string
  targetStepId: string
  targetVariable: string
}

export interface PromptWorkflowGraphViewport {
  x: number
  y: number
  zoom: number
}

export interface PromptWorkflowGraph {
  version: 1
  nodes: PromptWorkflowGraphNode[]
  edges: PromptWorkflowGraphEdge[]
  viewport?: PromptWorkflowGraphViewport
}

export interface PromptWorkflow {
  id?: number
  scope: 'system' | 'user'
  /** Built-in identity; user clones/imports retain provenance without system authority. */
  assetId?: string
  name: string
  description: string
  /** 适用题材标签（与 PromptTemplate.genres 对齐） */
  genres?: string[]
  steps: PromptWorkflowStep[]
  /** FLOW-1 可视化 DAG；步骤顺序与数据依赖都必须显式存在于图中。 */
  graph: PromptWorkflowGraph
  /** 是否为默认推荐 */
  isDefault?: boolean
  /** Local acknowledgement for the latest approved author-workbench write. */
  lastAuthorOperationId?: string
  createdAt: number
  updatedAt: number
}

/** 工作流执行实例（运行时使用，不持久化） */
export interface WorkflowRunState {
  workflowId: number
  currentStepIndex: number
  stepOutputs: Map<string, string>  // stepId → output
  status: 'idle' | 'running' | 'paused' | 'completed' | 'failed' | 'aborted'
  error?: string
}
