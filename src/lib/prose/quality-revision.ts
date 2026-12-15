import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import zhQualityReview from '../../i18n/domains/quality-review/zh-CN.json'
import { qualityRevisionProtectionIssueV1 } from './quality-protection'
import type { LangCode } from '../../i18n/catalog'
import { translateProseGeneration, ProseGenerationError } from '../../i18n/prose-generation'
import type { ChatMessage, WorkspaceScope } from '../types'
import { hashCanonicalValue } from '../agent/run/hash'
import { verifyWholeChapterQualityReviewV1, type QualityReviewArtifactV1 } from './quality-review'

export const QUALITY_REVISION_PROMPT_VERSION_V1 = 'quality-revision-patches-v7'

export interface QualityRevisionSpanV1 {
  id: string
  start: number
  end: number
  text: string
}

/** Ephemeral author plan. The durable service must resolve ownership/freshness
 * again and use the existing chapter candidate/adoption path before any write. */
export interface QualityRevisionPlanV1 {
  version: 1
  type: 'quality-revision-plan'
  portable: false
  scope: Pick<WorkspaceScope, 'projectId' | 'worldId' | 'workId'>
  chapterId: number
  reportRunId: number
  reportHash: string
  targetTextHash: string
  issueIds: string[]
  allowedSpans: QualityRevisionSpanV1[]
  protectedQuotes: string[]
  authorRequest?: string
  budget: { previousCalls: number; maxTotalCalls: 4; maxRevisionCalls: 1; maxRecheckCalls: 1 }
  maxReplacementChars: number
  planHash: string
}

/** The same frozen author selection and original strengths reach the writer. */
export function buildQualityRevisionRequestV1(input: {
  locale?: LangCode
  plan: QualityRevisionPlanV1
  report: QualityReviewArtifactV1
  originalText: string
  registeredContext: string
}): ChatMessage[] {
  const locale = input.locale ?? 'zh-CN'
  if (input.report.artifactHash !== input.plan.reportHash) throw new ProseGenerationError(locale, 'qualityRevisionMismatch')
  const { plan, report } = input
  return [
    { role: 'system', content: translateProseGeneration(locale, 'qualityRevisionSystem', {
      version: QUALITY_REVISION_PROMPT_VERSION_V1,
      guidance: translateProseGeneration(locale, 'sceneRevision'),
      maxChars: String(plan.maxReplacementChars),
    }) },
    { role: 'user', content: translateProseGeneration(locale, 'qualityRevisionUser', {
      text: input.originalText,
      issues: JSON.stringify(report.issues.filter(issue => plan.issueIds.includes(issue.id))),
      strengths: JSON.stringify(report.strengths), spans: JSON.stringify(plan.allowedSpans),
      protected: JSON.stringify(plan.protectedQuotes), context: input.registeredContext,
      authorSection: plan.authorRequest
        ? translateProseGeneration(locale, 'qualityRevisionAuthor', { request: plan.authorRequest }) : '',
    }) },
  ]
}

function paragraphs(text: string): QualityRevisionSpanV1[] {
  let start = 0
  const spans: QualityRevisionSpanV1[] = []
  for (const line of text.split('\n')) {
    if (line.trim()) spans.push({ id: `p${spans.length + 1}`, start, end: start + line.length, text: line })
    start += line.length + 1
  }
  return spans
}

export async function freezeQualityRevisionPlanV1(input: {
  scope: WorkspaceScope
  chapterId: number
  reportRunId: number
  report: QualityReviewArtifactV1
  reviewMessages: ChatMessage[]
  reviewCurrent: boolean
  originalText: string
  selectedIssueIds: string[]
  additionalParagraphs?: number[]
  protectedQuotes?: string[]
  authorRequest?: string
  previousCalls: number
}): Promise<QualityRevisionPlanV1> {
  if (!input.reviewCurrent || !await verifyWholeChapterQualityReviewV1(input.report, input.originalText, input.reviewMessages)) throw new SfProjectCopyError("/source_3157253f150c687f868424b6", '评审或原稿已变化，不能使用旧问题修订。')
  if (input.authorRequest != null && typeof input.authorRequest !== 'string') throw new SfProjectCopyError("/source_5bba35bd447b92832787ee0e", '本次修订要求无效。')
  for (const id of [input.scope.projectId, input.scope.worldId, input.scope.workId, input.chapterId, input.reportRunId]) {
    if (!Number.isSafeInteger(id) || id! < 1) throw new SfProjectCopyError("/source_e71fe6e3ceaeb56272dc22a0", '修订计划缺少明确作品和章节身份。')
  }
  if (!Number.isSafeInteger(input.previousCalls) || input.previousCalls < 0 || input.previousCalls > 2) throw new SfProjectCopyError("/source_68c9557b89e14ef76f7a89bf", '本轮没有初稿、初审之后的修订与复核预算。')
  if (!input.selectedIssueIds.length || new Set(input.selectedIssueIds).size !== input.selectedIssueIds.length) throw new SfProjectCopyError("/source_391932c1859aee9fcccc16de", '请明确选择本轮要处理的问题。')
  const selected = input.selectedIssueIds.map(id => input.report.issues.find(issue => issue.id === id))
  if (selected.some(issue => !issue)) throw new SfProjectCopyError("/source_3bc8e2210eb17f343a46bc68", '所选问题不属于当前报告。')
  const sourceSpans = paragraphs(input.originalText)
  const additional = input.additionalParagraphs ?? []
  if (additional.some(value => !Number.isSafeInteger(value) || value < 1 || value > sourceSpans.length)) throw new SfProjectCopyError("/source_693d6174e43e3d8f01704f1d", '可改段落不属于当前原稿。')
  const requested = sourceSpans.filter((span, index) => additional.includes(index + 1)
    || selected.some(issue => issue!.start < span.end && issue!.end > span.start))
  const protectedQuotes = [...new Set(input.protectedQuotes ?? [])]
  const protectedRanges = protectedQuotes.map(quote => {
    const start = input.originalText.indexOf(quote)
    if (!quote.trim() || start < 0 || input.originalText.indexOf(quote, start + 1) >= 0) throw new SfProjectCopyError("/source_ce8b09fb2c34253743e67589", '保护文字必须是原稿中的唯一引文。')
    return { start, end: start + quote.length }
  }).sort((a, b) => a.start - b.start)
  if (protectedRanges.some((range, index) => index > 0 && range.start < protectedRanges[index - 1].end)) throw new SfProjectCopyError("/source_23d9e4d34c40efdd585079df", '保护文字范围不能重叠。')
  const allowedSpans: QualityRevisionSpanV1[] = []
  for (const span of requested) {
    let start = span.start
    let part = 0
    const push = (end: number) => {
      if (end > start) allowedSpans.push({ id: `${span.id}.${++part}`, start, end, text: input.originalText.slice(start, end) })
    }
    for (const protectedRange of protectedRanges.filter(range => range.start < span.end && range.end > span.start)) {
      push(Math.max(start, protectedRange.start))
      start = Math.min(span.end, protectedRange.end)
    }
    push(span.end)
  }
  if (!allowedSpans.length) throw new SfProjectCopyError("/source_c120b29405d2ec4ed2fdabac", '所选段落已全部保护，没有授权的可改文字。')
  const body: Omit<QualityRevisionPlanV1, 'planHash'> = {
    version: 1, type: 'quality-revision-plan', portable: false,
    scope: { projectId: input.scope.projectId, worldId: input.scope.worldId, workId: input.scope.workId },
    chapterId: input.chapterId, reportRunId: input.reportRunId, reportHash: input.report.artifactHash,
    targetTextHash: input.report.targetTextHash, issueIds: [...input.selectedIssueIds], allowedSpans, protectedQuotes,
    budget: { previousCalls: input.previousCalls, maxTotalCalls: 4, maxRevisionCalls: 1, maxRecheckCalls: 1 },
    maxReplacementChars: Math.max(800, Math.ceil(input.originalText.length * 1.25)),
    ...(input.authorRequest?.trim() ? { authorRequest: input.authorRequest.trim() } : {}),
  }
  return { ...body, planHash: await hashCanonicalValue(body) }
}

/** Exact protection gate, separate from reconstruction so old unsafe previews
 * remain inspectable. A frozen protected quote was unique in the source. */
export function qualityRevisionProtectionErrorV1(plan: Pick<QualityRevisionPlanV1, 'protectedQuotes'>, outputText: string): string | null {
  const issue = qualityRevisionProtectionIssueV1(plan, outputText)
  return issue ? zhQualityReview[issue] : null
}

/** Deterministic reconstruction preserves every unselected/protected code unit.
 * This is text-scope validation, not a semantic fact or literature certificate. */
export async function applyQualityRevisionPatchesV1(input: {
  plan: QualityRevisionPlanV1
  originalText: string
  raw: string
}): Promise<{ outputText: string; changedSpanIds: string[] }> {
  const { planHash, ...body } = input.plan
  if (planHash !== await hashCanonicalValue(body) || input.plan.targetTextHash !== await hashCanonicalValue(input.originalText)) throw new SfProjectCopyError("/source_4add4956aaa5ed93f78792cd", '修订计划或原稿版本已变化。')
  const received = input.raw.trim()
  const fence = /^```(?:json)?[\t ]*\r?\n([\s\S]*)\r?\n```$/.exec(received)
  const parsed = JSON.parse(fence ? fence[1].trim() : received)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.keys(parsed).join('|') !== 'edits'
    || !Array.isArray(parsed.edits) || !parsed.edits.length) throw new SfProjectCopyError("/source_7799e39f5ac907c970151d1e", '修订只能返回明确范围的 edits。')
  const seen = new Set<string>()
  let replacementChars = 0
  const edits = parsed.edits.map((value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_d545056508a1c4848d49dd37", '修订项格式无效。')
    const row = value as Record<string, unknown>
    if (Object.keys(row).sort().join('|') !== 'replacement|spanId' || typeof row.spanId !== 'string' || typeof row.replacement !== 'string') throw new SfProjectCopyError("/source_c19fcbd6636e299fb81d10ff", '修订项只允许 spanId 与 replacement。')
    const span = input.plan.allowedSpans.find(span => span.id === row.spanId)
    if (!span || seen.has(span.id) || input.originalText.slice(span.start, span.end) !== span.text) throw new SfProjectCopyError("/source_f4be7084ff130fb91c159a51", '修订试图越过授权范围或重复修改。')
    seen.add(span.id)
    replacementChars += row.replacement.length
    return { ...span, replacement: row.replacement }
  })
  if (replacementChars > input.plan.maxReplacementChars) throw new SfProjectCopyError("/source_1790503bad38223719fefc7c", '本轮修订超出冻结篇幅预算。')
  let outputText = input.originalText
  for (const edit of edits.sort((a: QualityRevisionSpanV1, b: QualityRevisionSpanV1) => b.start - a.start)) {
    outputText = outputText.slice(0, edit.start) + edit.replacement + outputText.slice(edit.end)
  }
  return { outputText, changedSpanIds: [...seen] }
}
