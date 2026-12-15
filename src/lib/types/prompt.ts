/**
 * 提示词模板系统类型定义
 *
 * 当前 PromptTemplate / Workflow 持久化协议。
 */

/** 已退役的拆书模板标识，仅为已保存记录的导入导出兼容保留。 */
export const RETIRED_PROMPT_MODULE_KEYS = [
  'reference.analyze',
  'reference.summary',
  'reference.characters',
  'reference.application',
] as const

export function isRetiredPromptModuleKey(key: string): boolean {
  return RETIRED_PROMPT_MODULE_KEYS.some(retired => retired === key)
}

/** 持久化提示词模块标识全集；退役标识不再提供配置入口。 */
export const PROMPT_MODULE_KEYS = [
  // 仅保留历史数据的类型与导入导出兼容，不注册 seed 或执行入口。
  'reference.analyze',
  'reference.summary',
  'reference.characters',
  'reference.application',
  // 世界观
  'worldview.dimension',
  'history.overview',
  'history.calendar',
  'history.timeline',
  'history.event-refine',
  'history.overview-calendar',
  'history.keyword-content',
  'history.keyword-refine',
  'history.keyword-suggestions',
  // 角色
  'character.generate',
  'character.dimension',
  // 大纲
  'outline.volume',
  'outline.chapter',
  // 章节正文
  'chapter.content',
  'chapter.continue',
  'chapter.memory',
  'chapter.polish',
  'chapter.expand',
  'chapter.condense',
  'chapter.rewrite',
  'chapter.check',
  'chapter.de-ai',
  // 伏笔
  'foreshadow.generate',
  // 地理 / 概念地图
  'geography.concept-map',
  'geography.image-map-prompt',
  // 扩展创作与产品模块
  'worldview.generate',
  'worldview.worldbuilding',
  'story.generate',
  'story.brief',
  'story.ideation',
  'story.positioning',
  'story.core',
  'story.packaging',
  'rules.generate',
  'research.method',
  'prompt.operations',
  'detail.scene',
  'detail.chapter-planning',
  'character.design',
  'outline.plot',
  'outline.structure',
  'outline.long-form',
  'outline.short-story',
  'outline.serialization',
  'chapter.drafting',
  'chapter.continuity',
  'chapter.line-editing',
  'review.developmental',
  'review.line-editing',
  'review.reader-validation',
  'import.parse-character',
  'import.parse-worldview',
  'import.parse-outline',
  'import.parse-all',
  'import.parse-chunk',
  'import.merge-characters',
  // —— Phase 30.2 角色关系提取 ——
  'relation.extract',
  // —— Phase 26.3 角色驱动剧情 ——
  'plot.character-driven',
  // —— STORY-1 / CF-12 角色变更影响分析 ——
  'plot.character-revision',
  // —— Phase 26.4 灵感反推 ——
  'inspiration.reverse',
  'inspiration.reverse.multiworld',
  'inspiration.prepare.organize',
  'inspiration.prepare.compare',
  'inspiration.prepare.deepen',
  'inspiration.prepare.position-open',
  'inspiration.prepare.position-defined',
  // —— Phase 25.4 多世界 ——
  'world-group.suggest',
  'world-group.expand',
  // —— Phase 25.5.2-b 物品栏 ——
  'inventory.extract',
  // —— C-1/C-2 通用词条拆分 ——
  'codex.extract',
  'codex.enrich',
  // —— C-6 重要地点提取 ——
  'location.extract',
  // —— Phase 25.5.2-a 故事进程年表 ——
  'story-timeline.extract',
  // —— Phase 27.2a 场景考证 ——
  'scene.verify',
  // —— H1.5 历史年表双 agent ——
  'history.consult',
  'history.storm',
  // —— FB-5 自适应文风学习 ——
  'style.learn',
  'style.calibrate',
] as const

export type PromptModuleKey = typeof PROMPT_MODULE_KEYS[number]

export type PromptWorkField =
  | 'title'
  | 'genres'
  | 'description'
  | 'targetWordCount'
  | 'lengthMode'
  | 'serializationMode'

/** 普通 PromptTemplate 的单个变量如何从当前 Work 或作者输入获得值。 */
export interface PromptVariableBinding {
  variable: string
  label: string
  description?: string
  /** 统一从 CONTEXT_SOURCES 读取；运行时只装配一次，避免重复注入。 */
  sourceKeys?: string[]
  /** 从当前 Work 元信息派生，不读取故事事实。 */
  workField?: PromptWorkField
  /** 是否允许作者在工作流步骤中补充或修正。 */
  manual?: boolean
  required?: boolean
  placeholder?: string
}

export interface PromptApplicability {
  lengthModes?: ('short' | 'medium' | 'long')[]
  serializationModes?: ('standalone' | 'serial')[]
  genres?: string[]
}

/** 模板可调参数定义。 */
export interface PromptParameter {
  /** 在模板里用 {{key}} 插入；usesXxx 用于条件块 */
  key: string
  /** UI 显示名 */
  label: string
  /** 类型：select 下拉 / slider 滑块 / number 数字 / text 文本 / boolean 开关 */
  type: 'select' | 'slider' | 'number' | 'text' | 'boolean'
  /** select 的持久化选项值；未提供 optionLabels 时沿用原值显示。 */
  options?: string[]
  /** 选项值 → 显示/模型语义文字；随实际模板快照保存，不改已有选项值。 */
  optionLabels?: Record<string, string>
  /** slider/number 范围 */
  min?: number
  max?: number
  step?: number
  /** slider 专用:上限动态取「当前所选模型的最大输出」(换算字数),覆盖 max。用于字数类滑块,放开写死的低天花板。 */
  maxFromModelOutput?: boolean
  /** 默认值（按 type 决定） */
  default: string | number | boolean
  /** 短描述（鼠标悬停或副标题展示） */
  description?: string
  /** 用户是否可关闭（关闭后不传给 AI，对应 {{#if usesXxx}} 条件） */
  optional?: boolean
}

/** 单条示例。 */
export interface PromptExample {
  id: string
  text: string
  /** 1-5 评分；用户标记的好/坏程度 */
  rating?: number
  source: 'system' | 'ai-generated' | 'user-marked'
  /** 备注 */
  note?: string
  createdAt: number
}

/** 提示词模板表行 */
export interface PromptTemplate {
  id?: number
  scope: 'system' | 'user'
  moduleKey: PromptModuleKey
  promptType: string
  name: string
  description: string
  systemPrompt: string
  userPromptTemplate: string
  variables: string[]
  modelOverride?: {
    temperature?: number
    maxTokens?: number
  }
  parentId?: number
  isActive: boolean
  /** Author-workbench acknowledgement for the latest native edit or activation. */
  lastAuthorOperationId?: string

  // 不同模板按能力选择性声明以下字段；未声明即不参与该能力。
  /** 是否标记为"默认推荐" — UI 显示徽章 */
  isDefault?: boolean
  /** 所属题材包（如 ['xuanhuan'] ['yanqing']）；空则为通用包 */
  genres?: string[]
  /** 模板可调参数（滑块 / 选项 / 数字 等） */
  parameters?: PromptParameter[]
  /** 好例子 / 坏例子（few-shot 用，P15 启用 UI） */
  examples?: {
    good?: PromptExample[]
    bad?: PromptExample[]
  }
  /** 短篇模式标识（短篇 / 中篇 / 长篇）— 影响默认参数 */
  lengthMode?: 'short' | 'medium' | 'long'
  /** NS-1: 连续性保护块策略。 */
  continuityMode?: 'inherit' | 'required' | 'off'
  /** Built-in/content asset identity, independent of translated names. On user rows this is provenance only. */
  assetId?: string
  /** 模板变量的声明式字段绑定，由当前 WorkflowRunner 统一装配。 */
  variableBindings?: PromptVariableBinding[]
  /** 该内容模板适用的篇幅、连载形态或题材。 */
  applicability?: PromptApplicability

  createdAt: number
  updatedAt: number
}

/** 渲染时传入的变量字典 — 所有可能用到的字段一次性列出 */
export interface PromptVariableContext {
  // 项目级
  projectName?: string
  genres?: string
  description?: string
  // 世界观
  worldOrigin?: string
  naturalEnv?: string
  humanityEnv?: string
  worldContext?: string
  existingWorldview?: string
  // 故事
  storyCore?: string
  // 角色
  characters?: string
  existingCharacters?: string
  characterName?: string
  characterInfo?: string
  // 创作规则
  rules?: string
  // 大纲
  volumeTitle?: string
  volumeSummary?: string
  prevVolumeSummary?: string
  targetWordCount?: number
  estimatedVolumes?: number | string
  // 章节
  chapterTitle?: string
  chapterSummary?: string
  previousChapterEnding?: string
  existingContent?: string
  chapterText?: string
  // 编辑/润色
  text?: string
  instruction?: string
  // 伏笔
  existingForeshadows?: string
  // 概念地图
  overview?: string
  locationList?: string
  locationNames?: string
  locationTypes?: string
  imageStyle?: string
  // 通用
  dimension?: string
  categoryName?: string
  fieldSchema?: string
  existingEntries?: string
  supplementTags?: string
  sourceText?: string
  allowedTags?: string
  knownItemNames?: string
  userHint?: string
  // 兜底（任意自定义键）
  [extra: string]: string | number | undefined
}
