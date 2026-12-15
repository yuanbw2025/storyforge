import type { AIRequestConfigResolution, ChatResult } from '../ai/client'
import { getLang, type LangCode } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { projectCopyErrorMessage } from '../../i18n/project-copy-value'
import { translateWorldGeneration } from '../../i18n/world-generation'
import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { OutlineReviewTarget } from './review-adoption'
import { executeRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import { useAIConfigStore } from '../../stores/ai-config'
import type { OutlineNode } from '../types'
import { wholeJSONContainerTextV1 } from '../ai/whole-json-container'

interface ReviewDispatch {
  projectId: number
  resolution: AIRequestConfigResolution
  signal: AbortSignal
  result: ChatResult
}

export type ChapterIssueType = 'logic' | 'consistency' | 'plot' | 'character' | 'timeline' | 'other'
export type IssueSeverity = 'low' | 'medium' | 'high'

/** 诊断阶段：只找问题，不生成改写 */
export interface ChapterReviewIssue {
  id: string
  issueType: ChapterIssueType
  severity: IssueSeverity
  description: string
  affectedChapters: number[]
  suggestion: string
}

export interface ChapterReviewResult {
  issues: ChapterReviewIssue[]
  summary: string
  rawOutput?: string
}

export interface ReviewChapter {
  index: number
  title: string
  summary: string
}

/** 智能改写阶段：针对单个问题生成最小化修改 */
export interface ChangeItem {
  id: string
  chapterIndex: number
  chapterTitle: string
  chapterName: string
  before: string
  after: string
  reason: string
}

export interface RewriteResult {
  target?: OutlineReviewTarget
  /** System-owned input snapshot. Model echoes never supply this baseline. */
  baseline: Readonly<ReviewChapter>
  rawOutput: string
  originalSummary: string
  revisedSummary: string
  changes: ChangeItem[]
  summary: string
}

export class ChapterReviewError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment, readonly rawOutput: string | undefined, readonly cause: unknown) {
    super(message)
    this.name = 'ChapterReviewError'
  }
}

// ========== 诊断阶段 ==========

function chapterForReview(copy: ReturnType<typeof getProjectCopy>, chapter: ReviewChapter) {
  return copy.text('/source_482ffba5f4ded07da842c7d0', { p0: chapter.index + 1, p1: chapter.title, p2: chapter.summary })
}

const DIAGNOSE_PROMPT = (copy: ReturnType<typeof getProjectCopy>, chapters: ReviewChapter[], worldContext?: string, userQuestion?: string): string => copy.text('/source_7d1bc1428ceafb455891a55d', {
  p0: worldContext ? copy.text('/source_9b09ff2390e2ad760b54d425', { p0: worldContext }) : '',
  p1: chapters.map(chapter => chapterForReview(copy, chapter)).join('\n\n'),
  p2: userQuestion ? copy.text('/source_5d41db3b78e7b44b1b39e9d8', { p0: userQuestion }) : '',
})

export async function reviewChapterOutlines(
  chapters: ReviewChapter[],
  userQuestion?: string,
  context?: string,
  dispatch?: ReviewDispatch,
  locale: LangCode = getLang(),
): Promise<ChapterReviewResult> {
  const copy = getProjectCopy(locale)
  const config = useAIConfigStore.getState().config

  const processedChapters = chapters.length > 40
    ? compressChapters(copy, chapters)
    : chapters

  const messages = [
    {
      role: 'system' as const,
      content: copy.text('/source_0538abb89fca29319ade3c1b'),
    },
    {
      role: 'user' as const,
      content: DIAGNOSE_PROMPT(copy, processedChapters, context, userQuestion),
    },
  ]

  let rawOutput: string | undefined
  try {
    rawOutput = await executeRegisteredAIEntryV1('outline.chapter.review', messages, config, {
      category: 'outline.review',
      ...(dispatch && { projectId: dispatch.projectId, transportRetryPolicy: 'none' as const }),
    }, dispatch?.signal, dispatch?.result, undefined, dispatch?.resolution)

    return parseDiagnoseResult(rawOutput, chapters, locale)
  } catch (error) {
    throw new ChapterReviewError(((sfForwardedP0) => new SfForwardedCopy("/source_2f69173946a4efdc8f1b86ed",`诊断失败：${sfForwardedP0}`,{p0:sfForwardedP0}))(projectCopyErrorMessage(error) ?? sfForwardedParameter(error instanceof Error ? error.message : copy.text('/source_13a46616e16fe5e684349b20'))), rawOutput, error)
  }
}

// ========== 改写阶段 ==========

const REWRITE_PROMPT = (
  copy: ReturnType<typeof getProjectCopy>,
  targetChapter: ReviewChapter,
  surroundingChapters: ReviewChapter[],
  issue: ChapterReviewIssue,
  worldContext?: string,
): string => copy.text('/source_84920723862480a73a9fbb66', {
  p0: worldContext ? copy.text('/source_dddd8484fe17209ca8de2393', { p0: worldContext }) : '',
  p1: issue.issueType, p2: issue.severity, p3: issue.description, p4: issue.suggestion,
  p5: targetChapter.index + 1, p6: targetChapter.title, p7: targetChapter.summary,
  p8: surroundingChapters.map(chapter => chapter.index === targetChapter.index
    ? copy.text('/source_d2cc4d69da20a9e1178c7df6')
    : chapterForReview(copy, chapter)).join('\n\n'),
  p9: targetChapter.index, p10: targetChapter.title, p11: targetChapter.index + 1,
})

export async function rewriteChapterOutline(
  allChapters: ReviewChapter[],
  issue: ChapterReviewIssue,
  context?: string,
  customSuggestion?: string,
  dispatch?: ReviewDispatch,
  locale: LangCode = getLang(),
): Promise<RewriteResult> {
  const copy = getProjectCopy(locale)
  const config = useAIConfigStore.getState().config

  // 找到第一个需要修改的目标章节
  const targetIndex = issue.affectedChapters[0]
  const sourceChapter = allChapters.find(ch => ch.index === targetIndex)

  if (!sourceChapter) throw new SfProjectCopyError("/source_8d2b86ee3beec4b83aad0b03", '未找到目标章节，请重新诊断。')
  const targetChapter = Object.freeze({ ...sourceChapter })

  // 获取上下文（前后各2章）
  const surroundingChapters = allChapters.filter(ch =>
    ch.index >= targetIndex - 2 && ch.index <= targetIndex + 2
  )

  // 如果用户提供了自定义建议，使用它
  const effectiveIssue = customSuggestion
    ? { ...issue, suggestion: customSuggestion }
    : issue

  const messages = [
    {
      role: 'system' as const,
      content: copy.text('/source_3231f15b8a14f93c3ecdf244'),
    },
    {
      role: 'user' as const,
      content: REWRITE_PROMPT(copy, targetChapter, surroundingChapters, effectiveIssue, context),
    },
  ]

  let rawOutput: string | undefined
  try {
    rawOutput = await executeRegisteredAIEntryV1('outline.chapter.rewrite', messages, config, {
      category: 'outline.rewrite',
      ...(dispatch && { projectId: dispatch.projectId, transportRetryPolicy: 'none' as const }),
    }, dispatch?.signal, dispatch?.result, undefined, dispatch?.resolution)

    return parseRewriteResult(rawOutput, targetChapter, locale)
  } catch (error) {
    throw new ChapterReviewError(((sfForwardedP02) => new SfForwardedCopy("/source_af8d68ea4c35916f49ba65ac",`改写失败：${sfForwardedP02}`,{p0:sfForwardedP02}))(projectCopyErrorMessage(error) ?? sfForwardedParameter(error instanceof Error ? error.message : copy.text('/source_13a46616e16fe5e684349b20'))), rawOutput, error)
  }
}

// ========== 工具函数 ==========

function compressChapters(copy: ReturnType<typeof getProjectCopy>, chapters: ReviewChapter[]): ReviewChapter[] {
  const result: ReviewChapter[] = []
  for (let i = 0; i < chapters.length; i += 3) {
    const group = chapters.slice(i, i + 3)
    const combinedSummary = group
      .map(c => copy.text('/source_8067e9015560468366f46c87', { p0: c.index + 1, p1: c.title, p2: c.summary }))
      .join(' | ')
    result.push({
      index: i,
      title: copy.text('/source_1a50cb4aee7619692cd88831', { p0: i + 1, p1: Math.min(i + 3, chapters.length) }),
      summary: combinedSummary,
    })
  }
  return result
}

function parseReportObject(raw: string, locale: LangCode): Record<string, unknown> {
  const parsed: unknown = JSON.parse(wholeJSONContainerTextV1(raw, getProjectCopy(locale).text('/source_689967d8fe0cec269edf6cf3'),
    (key, label) => translateWorldGeneration(locale, key, { label })))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new SfProjectCopyError("/source_846152cf5bf66172df8817eb", '审校报告必须是 JSON 对象。')
  return parsed as Record<string, unknown>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function parseDiagnoseResult(rawOutput: string, chapters: ReviewChapter[], locale: LangCode): ChapterReviewResult {
  const parsed = parseReportObject(rawOutput, locale)
  if (typeof parsed.summary !== 'string' || !parsed.summary.trim() || !Array.isArray(parsed.issues)) throw new SfProjectCopyError("/source_771353658018696e8af5e245", '诊断报告缺少 summary 或 issues。')
  const ids = new Set<string>()
  const indices = new Set(chapters.map(chapter => chapter.index))
  const issues = parsed.issues.map((issue: unknown): ChapterReviewIssue => {
    if (!isRecord(issue) || typeof issue.id !== 'string' || !issue.id.trim() || ids.has(issue.id)
      || !['logic', 'consistency', 'plot', 'character', 'timeline', 'other'].includes(String(issue.issueType))
      || !['low', 'medium', 'high'].includes(String(issue.severity))
      || typeof issue.description !== 'string' || !issue.description.trim()
      || typeof issue.suggestion !== 'string' || !issue.suggestion.trim()
      || !Array.isArray(issue.affectedChapters) || !issue.affectedChapters.length
      || issue.affectedChapters.some(index => !Number.isInteger(index) || !indices.has(index))) throw new SfProjectCopyError("/source_318592cc604d9d09fb019063", '诊断问题字段或章节定位无效。')
    ids.add(issue.id)
    return { id: issue.id, issueType: issue.issueType as ChapterIssueType, severity: issue.severity as IssueSeverity, description: issue.description, suggestion: issue.suggestion, affectedChapters: issue.affectedChapters }
  })
  return { issues, summary: parsed.summary, rawOutput }
}

function parseRewriteResult(rawOutput: string, baseline: Readonly<ReviewChapter>, locale: LangCode): RewriteResult {
  const copy = getProjectCopy(locale)
  const parsed = parseReportObject(rawOutput, locale)
  if (typeof parsed.originalSummary !== 'string' || typeof parsed.revisedSummary !== 'string'
    || typeof parsed.summary !== 'string' || !Array.isArray(parsed.changes)) throw new SfProjectCopyError("/source_72fe91679749a2aab6270e03", '改写报告字段不完整。')
  const changes = parsed.changes.map((change: unknown): ChangeItem => {
    if (!isRecord(change) || typeof change.id !== 'string' || !change.id.trim()
      || change.chapterIndex !== baseline.index || typeof change.before !== 'string' || !change.before.length
      || typeof change.after !== 'string' || typeof change.reason !== 'string') throw new SfProjectCopyError("/source_e61b2a7a2ad7a18aa78fe03b", '改写补丁字段或目标章节无效。')
    return { id: change.id, chapterIndex: baseline.index, chapterTitle: baseline.title, chapterName: copy.text('/source_8cc27bd2d9692135470e00b2', { p0: baseline.index + 1 }), before: change.before, after: change.after, reason: change.reason }
  })
  const result = { baseline, rawOutput, originalSummary: parsed.originalSummary, revisedSummary: parsed.revisedSummary, changes, summary: parsed.summary }
  applySelectedChapterReviewChanges(result, new Set(changes.map(change => change.id)))
  return result
}

/** Preview and adoption use the exact same ranges against the frozen system input. */
export function applySelectedChapterReviewChanges(rewrite: RewriteResult, selectedIds: ReadonlySet<string>): string {
  const original = rewrite.baseline.summary
  if (rewrite.originalSummary !== original || (rewrite.target && rewrite.target.sourceSummary !== original)) throw new SfProjectCopyError("/source_05f48b490535fda28da9b28d", '模型原摘要与系统冻结原稿不一致，请重新生成候选。')
  const ids = new Set<string>()
  const ranges = rewrite.changes.map(change => {
    if (ids.has(change.id) || change.chapterIndex !== rewrite.baseline.index) throw new SfProjectCopyError("/source_5c276e4d47e1ab5e933eb8e1", '改写补丁身份或目标章节不一致。')
    ids.add(change.id)
    const start = original.indexOf(change.before)
    if (!change.before.length || start < 0 || original.indexOf(change.before, start + 1) >= 0) throw new SfProjectCopyError("/source_b3269667139d470217381d3c", '改写 before 必须逐字唯一定位到系统原稿。')
    return { change, start, end: start + change.before.length }
  }).sort((a, b) => a.start - b.start)
  if ([...selectedIds].some(id => !ids.has(id))) throw new SfProjectCopyError("/source_1acfe7b1aa1131ac7b981943", '所选修改不属于当前候选。')
  if (ranges.some((range, index) => index > 0 && range.start < ranges[index - 1].end)) throw new SfProjectCopyError("/source_881a4530479b710d4f33f1a7", '改写补丁范围重叠，请重新生成候选。')
  let text = original
  for (const { change, start, end } of ranges.reverse()) {
    if (selectedIds.has(change.id)) text = text.slice(0, start) + change.after + text.slice(end)
  }
  return text
}

export function toReviewChapters(nodes: OutlineNode[], locale: LangCode = getLang()): ReviewChapter[] {
  const copy = getProjectCopy(locale)
  return nodes
    .filter(n => n.type === 'chapter')
    .sort((a, b) => a.order - b.order)
    .map((n, idx) => ({
      index: idx,
      title: n.title || copy.text('/source_8cc27bd2d9692135470e00b2', { p0: idx + 1 }),
      summary: n.summary ?? '',
    }))
}
