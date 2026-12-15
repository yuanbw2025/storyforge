import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { translateProseGeneration, prepareProseGenerationLocale, ProseGenerationError } from '../../i18n/prose-generation'
import type { ChatMessage } from '../types'
import { hashCanonicalValue } from '../agent/run/hash'
import type { AIRequestSettingsV1 } from '../ai/client'
import { parseProseRequestSettingsV1 } from './request-evidence'

export const QUALITY_REVIEW_PROMPT_VERSION_V1 = 'whole-chapter-quality-review-v12'
const REVIEW_PROMPT_VERSIONS = ['whole-chapter-quality-review-v1', 'whole-chapter-quality-review-v2', 'whole-chapter-quality-review-v3', 'whole-chapter-quality-review-v4', 'whole-chapter-quality-review-v5', 'whole-chapter-quality-review-v6', 'whole-chapter-quality-review-v7', 'whole-chapter-quality-review-v8', 'whole-chapter-quality-review-v9', 'whole-chapter-quality-review-v10', 'whole-chapter-quality-review-v11', QUALITY_REVIEW_PROMPT_VERSION_V1] as const

/** Rechecks retain the version of their actual nested review request. */
export function qualityReviewPromptVersionFromMessagesV1(messages: readonly ChatMessage[]): typeof REVIEW_PROMPT_VERSIONS[number] {
  return REVIEW_PROMPT_VERSIONS.find(version => (messages[0]?.content.includes(`全文评审契约：${version}。`) || messages[0]?.content.startsWith(`[${version}] `))) ?? 'whole-chapter-quality-review-v3'
}
export type QualityReviewModeV1 = 'quality' | 'style' | 'readability'
export const QUALITY_REVIEW_DIMENSIONS_V1 = ['expectation', 'agency', 'causality', 'system-payoff', 'voice', 'repetition', 'pace', 'continuity'] as const
export type QualityReviewDimensionV1 = typeof QUALITY_REVIEW_DIMENSIONS_V1[number]

export interface QualityReviewIssueV1 {
  id: string
  dimension: QualityReviewDimensionV1
  confidence: 'suggestion' | 'uncertain'
  quote: string
  start: number
  end: number
  paragraph: number
  reason: string
  suggestion: string
}

export interface QualityReviewArtifactV1 {
  version: 1
  type: 'whole-chapter-quality-review'
  mode: QualityReviewModeV1
  targetTextHash: string
  /** Coverage establishes full input delivery, not human or model attention. */
  coverage: { kind: 'whole-input'; start: 0; end: number; utf16Length: number; paragraphs: number; requestHash: string }
  reviewer: { provider: string; model: string; promptVersion: typeof REVIEW_PROMPT_VERSIONS[number]; correlatedJudge: boolean; generatorIdentity: { provider: string; model: string } | null; settings: AIRequestSettingsV1 }
  issues: QualityReviewIssueV1[]
  summary: string
  strengths: string[]
  createdAt: number
  artifactHash: string
}

const labels = { quality: 'qualityModeQuality', style: 'qualityModeStyle', readability: 'qualityModeReadability' } as const
const HASH = /^[a-f0-9]{64}$/

/** Exact, bounded spans of the same full input. IDs disambiguate repeated text;
 * the model never has to reproduce punctuation or calculate UTF16 offsets. */
export function qualityReviewAnchorsV1(chapterText: string, promptVersion: typeof REVIEW_PROMPT_VERSIONS[number] = QUALITY_REVIEW_PROMPT_VERSION_V1): { anchorId: string; quote: string; start: number; end: number }[] {
  const anchors: { anchorId: string; quote: string; start: number; end: number }[] = []
  let paragraph = 0
  for (const match of chapterText.matchAll(/[^\n]+/g)) {
    if (!match[0].trim()) continue
    paragraph++
    const limit = match.index! + match[0].length
    // v6 advertised a segment suffix even for short paragraphs. Preserve it
    // only for those historical requests; v7 names an unsplit paragraph directly.
    const paragraphOnlyId = Number(promptVersion.match(/-v(\d+)$/)?.[1]) >= 7 && match[0].length <= 160
    let part = 0
    for (let start = match.index!; start < limit;) {
      let end = Math.min(start + 160, limit)
      const last = chapterText.charCodeAt(end - 1)
      if (end < limit && last >= 0xD800 && last <= 0xDBFF) end--
      part++
      anchors.push({ anchorId: paragraphOnlyId ? `p${paragraph}` : `p${paragraph}-${part}`, quote: chapterText.slice(start, end), start, end })
      start = end
    }
  }
  return anchors
}

export function formatQualityReviewAnchorsV1(chapterText: string, promptVersion: typeof REVIEW_PROMPT_VERSIONS[number] = QUALITY_REVIEW_PROMPT_VERSION_V1): string {
  return JSON.stringify(qualityReviewAnchorsV1(chapterText, promptVersion).map(({ anchorId, quote }) => ({ anchorId, text: quote })))
}

function paragraphNumber(text: string, start: number, promptVersion: typeof REVIEW_PROMPT_VERSIONS[number]): number {
  if (promptVersion === 'whole-chapter-quality-review-v1' || promptVersion === 'whole-chapter-quality-review-v2') return text.slice(0, start).split(/\n\s*\n/).length
  const lines = text.slice(0, start).split('\n')
  lines.pop()
  return lines.filter(line => line.trim()).length + 1
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP03) => new SfProjectCopyError("/source_4a747097b1adff315666fc8a", `${sfErrorP03} 必须是对象。`, {p0: sfErrorP03}))(sfCopyParameter(label))
  return value as Record<string, unknown>
}

function keys(value: Record<string, unknown>, expected: string[], label: string | SfProjectCopyFragment) {
  if (Object.keys(value).sort().join('|') !== [...expected].sort().join('|')) throw ((sfErrorP02) => new SfProjectCopyError("/source_1d62ac2da4c279bf8ced3ebd", `${sfErrorP02} 字段不符合报告契约。`, {p0: sfErrorP02}))(sfCopyParameter(label))
}

function text(value: unknown, label: string | SfProjectCopyFragment, _max?: number): string {
  if (typeof value !== 'string' || !value.trim()) throw ((sfErrorP0) => new SfProjectCopyError("/source_63b516a0b3a948c5d8fc3b22", `${sfErrorP0} 必须是有效文本。`, {p0: sfErrorP0}))(sfCopyParameter(label))
  return value
}

export function qualityReviewSystemGuidanceV1(mode: QualityReviewModeV1, locale: LangCode = 'zh-CN'): string {
  return translateProseGeneration(locale, 'qualityReviewSystem', {
    version: QUALITY_REVIEW_PROMPT_VERSION_V1,
    mode: translateProseGeneration(locale, labels[mode]),
    dimensions: QUALITY_REVIEW_DIMENSIONS_V1.join('|'),
    guidance: translateProseGeneration(locale, 'sceneReview'),
  })
}

export async function buildWholeChapterQualityReviewRequestV1(input: {
  locale?: LangCode
  mode: QualityReviewModeV1
  chapterTitle: string
  chapterText: string
  registeredContext: string
  authorRequest?: string
}): Promise<{ messages: ChatMessage[]; targetTextHash: string }> {
  const locale = input.locale ?? 'zh-CN'
  await prepareProseGenerationLocale(locale)
  if (!Object.prototype.hasOwnProperty.call(labels, input.mode)) throw new ProseGenerationError(locale, 'qualityInvalidMode')
  if (!input.chapterText.trim()) throw new ProseGenerationError(locale, 'qualityEmptyReview')
  const targetTextHash = await hashCanonicalValue(input.chapterText)
  const system = translateProseGeneration(locale, 'qualityReviewOutput', { guidance: qualityReviewSystemGuidanceV1(input.mode, locale) })
  return { targetTextHash, messages: [
    { role: 'system', content: system },
    { role: 'user', content: translateProseGeneration(locale, 'qualityReviewUser', {
      context: input.registeredContext || translateProseGeneration(locale, 'qualityNoContext'),
      authorSection: input.authorRequest?.trim()
        ? translateProseGeneration(locale, 'qualityReviewAuthor', { request: input.authorRequest.trim() }) : '',
      title: input.chapterTitle, hash: targetTextHash,
      // These are protocol measurements, not display-formatted numbers.
      length: String(input.chapterText.length), text: input.chapterText,
      anchors: formatQualityReviewAnchorsV1(input.chapterText),
    }) },
  ] }
}

/** Reject invented or ambiguous anchors. No subjective issue can block Canon adoption. */
export async function parseWholeChapterQualityReviewV1(input: {
  raw: string
  mode: QualityReviewModeV1
  chapterText: string
  targetTextHash: string
  messages: ChatMessage[]
  responseCompletion: 'complete' | 'length' | 'unknown'
  settings: AIRequestSettingsV1
  generatorIdentity?: { provider: string; model: string }
  createdAt?: number
  promptVersion?: typeof REVIEW_PROMPT_VERSIONS[number]
}): Promise<QualityReviewArtifactV1> {
  if (!Object.prototype.hasOwnProperty.call(labels, input.mode)) throw new SfProjectCopyError("/source_5b9c7c8a6c80e1d636d58d43", '评审模式无效。')
  if (input.responseCompletion !== 'complete') throw new SfProjectCopyError("/source_c98abc2caef3254e48d94052", '评审响应未完成，不能显示全文报告。')
  if (!input.messages.some(message => message.content.includes(input.chapterText))) throw new SfProjectCopyError("/source_a913aca969cdfd6b3f800485", '实际评审请求缺少完整正文。')
  if (!HASH.test(input.targetTextHash) || input.targetTextHash !== await hashCanonicalValue(input.chapterText)) throw new SfProjectCopyError("/source_4e7bce8bdd017f50ebfb31cb", '报告目标正文已变化。')
  const promptVersion = input.promptVersion ?? QUALITY_REVIEW_PROMPT_VERSION_V1
  if (!REVIEW_PROMPT_VERSIONS.includes(promptVersion)) throw new SfProjectCopyError("/source_dbeef351c66d419150ea4d72", '评审请求版本无效。')
  // Only strip a complete enclosing JSON fence. Never extract guessed fields,
  // repair quotations, remove prose, or dispatch another model request.
  const received = input.raw.trim()
  const fence = /^```(?:json)?[\t ]*\r?\n([\s\S]*)\r?\n```$/.exec(received)
  const raw = fence ? fence[1].trim() : received
  let decoded: unknown
  try { decoded = JSON.parse(raw) } catch { throw new SfProjectCopyError("/source_9d170afc0dd4ee2e5268bf59", '评审响应格式不完整或无效，不能形成报告。') }
  const root = record(decoded, new SfProjectCopyText("/source_9837ff751b32c4feeae5e693",'评审结果'))
  keys(root, ['summary', 'strengths', 'issues'], new SfProjectCopyText("/source_9837ff751b32c4feeae5e693",'评审结果'))
  const summary = text(root.summary, 'summary')
  if (!Array.isArray(root.strengths) || !Array.isArray(root.issues)) throw new SfProjectCopyError("/source_a1dbf6089d2cb2162d8c53b8", '评审列表格式无效。')
  const strengths = root.strengths.map(value => text(value, 'strength'))
  const anchors = new Map(qualityReviewAnchorsV1(input.chapterText, promptVersion).map(anchor => [anchor.anchorId, anchor]))
  const issues = root.issues.map((value, index): QualityReviewIssueV1 => {
    const row = record(value, `issues[${index}]`)
    const anchored = ['whole-chapter-quality-review-v6', 'whole-chapter-quality-review-v7', 'whole-chapter-quality-review-v8', 'whole-chapter-quality-review-v9', 'whole-chapter-quality-review-v10', 'whole-chapter-quality-review-v11', QUALITY_REVIEW_PROMPT_VERSION_V1].includes(promptVersion) && Object.prototype.hasOwnProperty.call(row, 'anchorId')
    keys(row, anchored ? ['dimension', 'confidence', 'anchorId', 'reason', 'suggestion'] : ['dimension', 'confidence', 'quote', 'start', 'end', 'reason', 'suggestion'], `issues[${index}]`)
    if (!QUALITY_REVIEW_DIMENSIONS_V1.includes(row.dimension as QualityReviewDimensionV1) || !['suggestion', 'uncertain'].includes(String(row.confidence))) throw new SfProjectCopyError("/source_77a69e0ec164fe02d8d447b6", '问题维度或不确定性标识无效。')
    const anchor = anchored && typeof row.anchorId === 'string' ? anchors.get(row.anchorId) : undefined
    if (anchored && !anchor) throw new SfProjectCopyError("/source_2354e3323acf634dbaaa4037", '问题定位编号不属于当前正文，不能猜测引文。')
    const quote = anchor?.quote ?? text(row.quote, 'quote')
    let start = anchor?.start ?? row.start; let end = anchor?.end ?? row.end
    if (start === null && end === null) {
      const occurrence = input.chapterText.indexOf(quote)
      if (occurrence < 0 || input.chapterText.indexOf(quote, occurrence + 1) >= 0) throw new SfProjectCopyError("/source_4e85415033bcce720fb99e8e", '引文不存在或重复，不能猜测问题位置。')
      start = occurrence; end = occurrence + quote.length
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || (start as number) < 0 || (end as number) <= (start as number)
      || (end as number) > input.chapterText.length || input.chapterText.slice(start as number, end as number) !== quote) throw new SfProjectCopyError("/source_4094dd9c414530b1a1eb510c", '问题引文与正文位置不一致。')
    return { id: `${input.targetTextHash.slice(0, 12)}:${index + 1}`, dimension: row.dimension as QualityReviewDimensionV1, confidence: row.confidence as 'suggestion' | 'uncertain', quote, start: start as number, end: end as number,
      paragraph: paragraphNumber(input.chapterText, start as number, promptVersion),
      reason: text(row.reason, 'reason'), suggestion: text(row.suggestion, 'suggestion') }
  })
  const settings = parseProseRequestSettingsV1(input.settings)
  if (input.generatorIdentity) {
    const generator = record(input.generatorIdentity, new SfProjectCopyText("/source_6981aba2e9b1476a6b066476",'生成模型身份'))
    keys(generator, ['provider', 'model'], new SfProjectCopyText("/source_6981aba2e9b1476a6b066476",'生成模型身份'))
    text(generator.provider, 'generator.provider', 100)
    text(generator.model, 'generator.model', 300)
  }
  const createdAt = input.createdAt ?? Date.now()
  if (!Number.isSafeInteger(createdAt) || createdAt < 0) throw new SfProjectCopyError("/source_6c7bbfdd3ec799a3636d074f", '评审时间无效。')
  const body: Omit<QualityReviewArtifactV1, 'artifactHash'> = {
    version: 1, type: 'whole-chapter-quality-review', mode: input.mode, targetTextHash: input.targetTextHash,
    coverage: { kind: 'whole-input', start: 0, end: input.chapterText.length, utf16Length: input.chapterText.length, paragraphs: input.chapterText.split(promptVersion === 'whole-chapter-quality-review-v1' || promptVersion === 'whole-chapter-quality-review-v2' ? /\n\s*\n/ : /\n+/).filter(value => value.trim()).length, requestHash: await hashCanonicalValue(input.messages) },
    reviewer: { provider: settings.provider, model: settings.model, promptVersion,
      correlatedJudge: !input.generatorIdentity || (input.generatorIdentity.provider === settings.provider && input.generatorIdentity.model === settings.model), generatorIdentity: input.generatorIdentity ? { ...input.generatorIdentity } : null, settings },
    issues, summary, strengths, createdAt,
  }
  return { ...body, artifactHash: await hashCanonicalValue(body) }
}

export async function verifyWholeChapterQualityReviewV1(artifact: QualityReviewArtifactV1, chapterText: string, messages: ChatMessage[]): Promise<boolean> {
  try {
    const { artifactHash, ...body } = artifact
    if (artifact.version !== 1 || artifact.type !== 'whole-chapter-quality-review' || artifactHash !== await hashCanonicalValue(body)
      || artifact.targetTextHash !== await hashCanonicalValue(chapterText) || artifact.coverage.start !== 0 || artifact.coverage.end !== chapterText.length || artifact.coverage.utf16Length !== chapterText.length) return false
    const raw = JSON.stringify({ summary: artifact.summary, strengths: artifact.strengths, issues: artifact.issues.map(({ dimension, confidence, quote, start, end, reason, suggestion }) => ({ dimension, confidence, quote, start, end, reason, suggestion })) })
    const reparsed = await parseWholeChapterQualityReviewV1({ raw, mode: artifact.mode, chapterText, targetTextHash: artifact.targetTextHash, messages, responseCompletion: 'complete', settings: artifact.reviewer.settings, promptVersion: artifact.reviewer.promptVersion, ...(artifact.reviewer.generatorIdentity ? { generatorIdentity: artifact.reviewer.generatorIdentity } : {}), createdAt: artifact.createdAt })
    return reparsed.artifactHash === artifact.artifactHash
  } catch { return false }
}
