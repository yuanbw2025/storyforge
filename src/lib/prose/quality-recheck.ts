import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { LangCode } from '../../i18n/catalog'
import { translateProseGeneration, prepareProseGenerationLocale, ProseGenerationError } from '../../i18n/prose-generation'
import type { ChatMessage } from '../types'
import type { AIRequestSettingsV1 } from '../ai/client'
import { hashCanonicalValue } from '../agent/run/hash'
import { qualityReviewSystemGuidanceV1, parseWholeChapterQualityReviewV1, verifyWholeChapterQualityReviewV1, qualityReviewPromptVersionFromMessagesV1, qualityReviewAnchorsV1, formatQualityReviewAnchorsV1, type QualityReviewArtifactV1 } from './quality-review'
import type { QualityRevisionPlanV1 } from './quality-revision'

export const QUALITY_RECHECK_PROMPT_VERSION_V1 = 'quality-revision-recheck-v10'
const RECHECK_PROMPT_VERSIONS = ['quality-revision-recheck-v1', 'quality-revision-recheck-v2', 'quality-revision-recheck-v3', 'quality-revision-recheck-v4', 'quality-revision-recheck-v5', 'quality-revision-recheck-v6', 'quality-revision-recheck-v7', 'quality-revision-recheck-v8', 'quality-revision-recheck-v9', QUALITY_RECHECK_PROMPT_VERSION_V1] as const
export interface QualityRecheckArtifactV1 {
  version: 1
  promptVersion: typeof RECHECK_PROMPT_VERSIONS[number]
  planHash: string
  review: QualityReviewArtifactV1
  outcomes: { issueId: string; status: 'improved' | 'unchanged' | 'uncertain'; quote: string; start: number; end: number; reason: string; anchorId?: string }[]
  artifactHash: string
}

export async function buildQualityRecheckRequestV1(input: {
  locale?: LangCode
  plan: QualityRevisionPlanV1
  originalReport: QualityReviewArtifactV1
  chapterTitle: string
  candidateText: string
  registeredContext: string
}): Promise<ChatMessage[]> {
  const locale = input.locale ?? 'zh-CN'
  await prepareProseGenerationLocale(locale)
  if (input.originalReport.artifactHash !== input.plan.reportHash) throw new ProseGenerationError(locale, 'qualityRecheckMismatch')
  if (!input.candidateText.trim()) throw new ProseGenerationError(locale, 'qualityEmptyRecheck')
  const targetTextHash = await hashCanonicalValue(input.candidateText)
  const outputShape = {
    review: {
      summary: translateProseGeneration(locale, 'qualityShapeSummary'),
      strengths: [translateProseGeneration(locale, 'qualityShapeStrength')], issues: [],
    },
    outcomes: input.plan.issueIds.map(issueId => ({
      issueId, status: 'improved|unchanged|uncertain',
      anchorId: translateProseGeneration(locale, 'qualityShapeAnchor'),
      reason: translateProseGeneration(locale, 'qualityShapeReason'),
    })),
  }
  const system = translateProseGeneration(locale, 'qualityRecheckSystem', {
    guidance: qualityReviewSystemGuidanceV1('quality', locale),
    version: QUALITY_RECHECK_PROMPT_VERSION_V1,
    recheckGuidance: translateProseGeneration(locale, 'sceneRecheck'),
    shape: JSON.stringify(outputShape),
  })
  const user = translateProseGeneration(locale, 'qualityRecheckUser', {
    context: input.registeredContext || translateProseGeneration(locale, 'qualityNoContext'),
    planHash: input.plan.planHash,
    issues: JSON.stringify(input.originalReport.issues.filter(issue => input.plan.issueIds.includes(issue.id))),
    strengths: JSON.stringify(input.originalReport.strengths),
    authorSection: input.plan.authorRequest
      ? translateProseGeneration(locale, 'qualityRecheckAuthor', { request: input.plan.authorRequest }) : '',
    protected: JSON.stringify(input.plan.protectedQuotes), title: input.chapterTitle,
    hash: targetTextHash, length: String(input.candidateText.length), text: input.candidateText,
    anchors: formatQualityReviewAnchorsV1(input.candidateText),
  })
  return [{ role: 'system', content: system }, { role: 'user', content: user }]
}

export async function parseQualityRecheckV1(input: {
  raw: string
  plan: QualityRevisionPlanV1
  candidateText: string
  messages: ChatMessage[]
  settings: AIRequestSettingsV1
  completion: 'complete' | 'length' | 'unknown'
  createdAt?: number
}): Promise<QualityRecheckArtifactV1> {
  const received = input.raw.trim()
  const fence = /^```(?:json)?[\t ]*\r?\n([\s\S]*)\r?\n```$/.exec(received)
  let root: any
  try { root = JSON.parse(fence ? fence[1] : received) } catch { throw new SfProjectCopyError("/source_415983a4c6feaf7e78edcef5", '复核响应格式无效，未自动重发。') }
  if (!root || typeof root !== 'object' || Array.isArray(root) || Object.keys(root).sort().join('|') !== 'outcomes|review'
    || !Array.isArray(root.outcomes) || root.outcomes.length !== input.plan.issueIds.length) throw new SfProjectCopyError("/source_5fed624c91f4c3cf2e3927b7", '复核必须逐项覆盖本轮所选问题。')
  const reviewPromptVersion = qualityReviewPromptVersionFromMessagesV1(input.messages)
  const review = await parseWholeChapterQualityReviewV1({ raw: JSON.stringify(root.review), mode: 'quality', chapterText: input.candidateText, targetTextHash: await hashCanonicalValue(input.candidateText), messages: input.messages, settings: input.settings, responseCompletion: input.completion, createdAt: input.createdAt, promptVersion: reviewPromptVersion })
  const seen = new Set<string>()
  const anchors = new Map(qualityReviewAnchorsV1(input.candidateText, reviewPromptVersion).map(anchor => [anchor.anchorId, anchor]))
  const outcomes = root.outcomes.map((row: any) => {
    const anchored = row && Object.prototype.hasOwnProperty.call(row, 'anchorId')
    if (!row || typeof row !== 'object' || Array.isArray(row) || Object.keys(row).sort().join('|') !== (anchored ? 'anchorId|issueId|reason|status' : 'issueId|quote|reason|status')
      || !input.plan.issueIds.includes(row.issueId) || seen.has(row.issueId)
      || !['improved', 'unchanged', 'uncertain'].includes(row.status)
      || (!anchored && (typeof row.quote !== 'string' || !row.quote.trim()))
      || typeof row.reason !== 'string' || !row.reason.trim()) throw new SfProjectCopyError("/source_5bb2629f356db00122c99400", '复核问题身份、引文或判断标识无效。')
    const anchor = anchored && typeof row.anchorId === 'string' ? anchors.get(row.anchorId) : undefined
    if (anchored && !anchor) throw new SfProjectCopyError("/source_53021f50dc8baa14da0e2d9f", '复核定位编号不属于当前候选。')
    const quote = anchor?.quote ?? row.quote
    const start = anchor?.start ?? input.candidateText.indexOf(quote)
    if (!anchor && (start < 0 || input.candidateText.indexOf(quote, start + 1) >= 0)) throw new SfProjectCopyError("/source_1144f45dbffc5c3dd7f6a35c", '复核引文不存在或不唯一。')
    seen.add(row.issueId)
    return { issueId: row.issueId, status: row.status, quote, start, end: start + quote.length, reason: row.reason, ...(anchor ? { anchorId: anchor.anchorId } : {}) }
  })
  const promptVersion = RECHECK_PROMPT_VERSIONS.find(version => (input.messages[0]?.content.includes(`复核契约：${version}。`) || input.messages[0]?.content.includes(`\n[${version}] `))) ?? 'quality-revision-recheck-v1'
  const body: Omit<QualityRecheckArtifactV1, 'artifactHash'> = { version: 1, promptVersion, planHash: input.plan.planHash, review, outcomes }
  return { ...body, artifactHash: await hashCanonicalValue(body) }
}

export async function verifyQualityRecheckV1(artifact: QualityRecheckArtifactV1, plan: QualityRevisionPlanV1, candidateText: string, messages: ChatMessage[]): Promise<boolean> {
  try {
    const { artifactHash, ...body } = artifact
    if (artifact.version !== 1 || !RECHECK_PROMPT_VERSIONS.includes(artifact.promptVersion) || artifact.planHash !== plan.planHash
      || artifactHash !== await hashCanonicalValue(body) || !await verifyWholeChapterQualityReviewV1(artifact.review, candidateText, messages)) return false
    const raw = JSON.stringify({ review: { summary: artifact.review.summary, strengths: artifact.review.strengths, issues: artifact.review.issues.map(({ dimension, confidence, quote, start, end, reason, suggestion }) => ({ dimension, confidence, quote, start, end, reason, suggestion })) }, outcomes: artifact.outcomes.map(({ issueId, status, quote, reason, anchorId }) => anchorId ? ({ issueId, status, anchorId, reason }) : ({ issueId, status, quote, reason })) })
    const parsed = await parseQualityRecheckV1({ raw, plan, candidateText, messages, settings: artifact.review.reviewer.settings, completion: 'complete', createdAt: artifact.review.createdAt })
    return parsed.artifactHash === artifact.artifactHash
  } catch { return false }
}
