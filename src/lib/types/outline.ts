import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { NarrativeDomainMetadataV1, NarrativeDomainFieldsV1 } from './narrative-domain'
import type { RagDocumentMetadata } from './rag-library'

/** 大纲节点类型 */
export type OutlineNodeType =
  | 'volume'      // 卷
  | 'arc'         // 篇章
  | 'storyBlock'  // 故事块（起承转合/三幕式等）
  | 'chapter'     // 章节

/** 故事结构模板 */
export type StoryStructure = 'three-act' | 'kishotenketsu' | 'jo-ha-kyu' | 'custom'

/** 内置故事结构定义 */
export const STORY_STRUCTURES: Record<StoryStructure, { label: string; blocks: string[] }> = {
  'three-act':      { label: '三幕式',     blocks: ['第一幕：铺垫', '第二幕：对抗', '第三幕：解决'] },
  'kishotenketsu':  { label: '起承转合',   blocks: ['起：引入', '承：发展', '转：转折', '合：收束'] },
  'jo-ha-kyu':      { label: '序破急',     blocks: ['序：缓起', '破：展开', '急：高潮'] },
  'custom':         { label: '自定义',     blocks: [] },
}

/** 大纲节点 */
export interface OutlineNode extends RagDocumentMetadata {
  id?: number
  projectId: number
  workId?: number
  parentId: number | null    // null = 顶层
  type: OutlineNodeType
  title: string
  summary: string            // 情节摘要（不变量：写入/导入边界保证恒为 string，绝不 undefined）
  order: number              // 排序
  /** 此卷/篇章发生在哪个世界组（Phase 25.4，null = 默认主世界） */
  worldGroupId?: number | null
  createdAt: number
  updatedAt: number
}

/** 章节状态 */
export const CHAPTER_STATUS_VALUES = ['outline', 'draft', 'revised', 'polished', 'final'] as const
export type ChapterStatus = typeof CHAPTER_STATUS_VALUES[number]

export interface ChapterContinuityHandoff {
  chapterId: number
  sourceTextHash: string
  schemaVersion: number
  extractorVersion: string
  textNormalizationVersion: string
  finalScene: {
    location?: string
    storyTime?: string
    activeCharacters: string[]
    lastAction?: string
  }
  stateChanges: string[]
  knowledgeChanges: string[]
  commitments: string[]
  openLoops: string[]
  immediateNextIntent?: string
  evidenceQuotes: Array<{
    quote: string
    startOffset: number
    endOffset: number
  }>
  generatedAt: number
}

export interface ChapterPlanReconciliationItem {
  text: string
  evidenceQuotes: ChapterContinuityHandoff['evidenceQuotes']
}

export interface ChapterPlanReconciliation {
  chapterId: number
  sourceTextHash: string
  planSourceHash: string
  schemaVersion: number
  extractorVersion: string
  textNormalizationVersion: string
  completedGoals: ChapterPlanReconciliationItem[]
  unfinishedGoals: ChapterPlanReconciliationItem[]
  deviations: ChapterPlanReconciliationItem[]
  newConstraints: ChapterPlanReconciliationItem[]
  nextChapterImpacts: ChapterPlanReconciliationItem[]
  // 跨章节对账 - 检测与后续章节计划的冲突
  foreshadowingRevealed?: ChapterPlanReconciliationItem[]  // 伏笔提前暴露
  delayedPlot?: ChapterPlanReconciliationItem[]           // 情节推迟
  proposedOutlineSummary?: string
  reviewStatus: 'pending' | 'confirmed-constraint' | 'applied-outline' | 'dismissed'
  confirmedActualProgress?: string
  reviewedAt?: number
  generatedAt: number
  // 用户的对账操作记录
  actions?: Record<string, { action: string; indices: number[] }>
  /** Immutable item keys within this report, with the plan hash after our own writes. */
  outlineSync?: { appliedItemKeys: string[]; planSourceHash: string }
}

/** 章节 */
type ChapterNarrativeFieldsV1 = NarrativeDomainMetadataV1 & Pick<NarrativeDomainFieldsV1, 'narrativeDisclosuresV1'>

/** Validate manuscript storage without trimming text or touching optional legacy fields. */
export function assertChapterContentV1(value: unknown): asserts value is string {
  if (typeof value !== 'string') throw new SfProjectCopyError("/source_b2e53ed5bfec75cded735384", 'content 必须是正文字符串，空正文请使用空字符串。')
}

export interface Chapter extends RagDocumentMetadata, ChapterNarrativeFieldsV1 {
  id?: number
  projectId: number
  outlineNodeId: number      // 关联的大纲节点
  title: string
  content: string            // 正文内容
  wordCount: number
  status: ChapterStatus
  order: number
  notes: string              // 作者笔记
  /** 作者明确选择的叙事视角角色；null/缺省时正文生成不得注入全体角色认知。 */
  perspectiveCharacterId?: number | null
  /** Phase A3: 章节摘要（100-200字），用于三层记忆的 Working Memory */
  summary?: string
  /** NS-1: 下一章直接承接所需的派生记忆；非 Canon。 */
  continuityHandoff?: ChapterContinuityHandoff
  /** NS-1: summary 生成时对应的标准化正文 SHA-256；缺失证据的摘要一律视为 stale。 */
  summarySourceTextHash?: string
  /** NS-1: summary hash 所用的正文标准化算法版本。 */
  summaryTextNormalizationVersion?: string
  /** NS-2: 原计划 vs 实际正文的证据化派生对账；非 Canon。 */
  planReconciliation?: ChapterPlanReconciliation
  createdAt: number
  updatedAt: number
}
