import { getLang, type LangCode } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ChatMessage } from '../types'
import type { ChatResult } from '../ai/client'
import type { AssembleContextResult } from '../registry/types'
import type { GenerationGateIssue } from '../generation/generation-node'
import type { AgentSkillExecutionBindingV1, AgentSkillExecutionBindingV2 } from '../types/agent-run'
import { estimateTokens } from '../ai/context-budget'
import { hashCanonicalValue } from './run/hash'
import {
  AgentTeamBudgetTracker,
  type AgentTeamBudgetEvidence,
} from './team-budget'

export const PROSE_SEMANTIC_REVIEW_PROMPT_VERSION_V1 = 'prose-semantic-review-v2'
export const PROSE_SEMANTIC_REVISION_PROMPT_VERSION_V1 = 'prose-semantic-revision-v2'

type ProseSemanticExecutionBinding = AgentSkillExecutionBindingV1 | AgentSkillExecutionBindingV2

/** Legacy callbacks expose only text. An observed caller explicitly passes the
 * real client's result container; absent usage remains unknown, never estimated. */
export type ProseSemanticModelCallV1 =
  | ((messages: ChatMessage[]) => Promise<string>)
  | { call: (messages: ChatMessage[], result: ChatResult) => Promise<string> }

type ProseSemanticCallEventV1 = {
  phase: 'review' | 'revision' | 'rereview'
  estimatedInputTokens: number
  reservedOutputTokens: number
} & (
  | { state: 'requested'; messages: ChatMessage[] }
  | { state: 'responded'; output: string; result?: ChatResult }
  | { state: 'unavailable'; error: unknown; result?: ChatResult }
)

export const PROSE_SEMANTIC_ISSUE_CODES_V1 = [
  'world-rule-conflict',
  'character-motivation-break',
  'causal-gap',
  'continuity-conflict',
  'pov-knowledge-leak',
  'future-plot-leak',
  'character-voice-drift',
  'outline-deviation',
  'unsupported-state-change',
] as const

export type ProseSemanticIssueCodeV1 = typeof PROSE_SEMANTIC_ISSUE_CODES_V1[number]
export type ProseSemanticIssueSeverityV1 = 'blocking' | 'warning' | 'uncertain'

export interface ProseSemanticReviewEvidenceV1 {
  sourceKey: string
  quote: string
}

export interface ProseSemanticReviewIssueV1 {
  code: ProseSemanticIssueCodeV1
  severity: ProseSemanticIssueSeverityV1
  candidateQuote: string
  evidence: ProseSemanticReviewEvidenceV1[]
  reason: string
  revisionInstruction?: string
  autoRevisable: boolean
}

export interface ProseSemanticReviewerIdentityV1 {
  provider: string
  model: string
  promptVersion: typeof PROSE_SEMANTIC_REVIEW_PROMPT_VERSION_V1
  executionBinding: ProseSemanticExecutionBinding
  correlatedJudge: boolean
}

export interface ProseSemanticReviewArtifactV1 {
  version: 1
  type: 'prose-semantic-review'
  round: 1 | 2
  candidateTextHash: string
  contextManifestHash: string
  reviewer: ProseSemanticReviewerIdentityV1
  verdict: 'pass' | 'revise' | 'author-review'
  issues: ProseSemanticReviewIssueV1[]
  createdAt: number
  artifactHash: string
}

export interface ProseSemanticRevisionArtifactV1 {
  version: 1
  type: 'prose-semantic-revision'
  sourceCandidateTextHash: string
  sourceReviewArtifactHash: string
  issueCodes: ProseSemanticIssueCodeV1[]
  outputTextHash: string
  executionBinding: ProseSemanticExecutionBinding
  createdAt: number
  artifactHash: string
}

export interface ProseSemanticReviewCycleResultV1 {
  status: 'passed' | 'blocked'
  outputText: string
  initialReview: ProseSemanticReviewArtifactV1
  finalReview: ProseSemanticReviewArtifactV1
  revision?: ProseSemanticRevisionArtifactV1
  deterministicIssues: GenerationGateIssue[]
  budget: AgentTeamBudgetEvidence
}

interface ReviewSegmentV1 {
  key: string
  content: string
}

function reviewSegments(assembled: AssembleContextResult): ReviewSegmentV1[] {
  return assembled.included.flatMap((key, index) => {
    const content = assembled.segments[index]?.content?.trim()
    return content ? [{ key, content }] : []
  })
}

function formatReviewContext(segments: readonly ReviewSegmentV1[], copy: ReturnType<typeof getProjectCopy>): string {
  return segments.length
    ? segments.map(segment => `<source key="${segment.key}">\n${segment.content}\n</source>`).join('\n\n')
    : copy.text('/source_df5535fd5c1f78c71baaa6bd')
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) throw new SfProjectCopyError("/source_36e36fce1332ca547adc9c7a", '语义评审没有返回 JSON 对象。')
  const parsed = JSON.parse(raw.slice(start, end + 1)) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new SfProjectCopyError("/source_f19ed388b95ed67022d4d241", '语义评审 JSON 根节点必须是对象。')
  }
  return parsed as Record<string, unknown>
}

function exactKeys(record: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(record)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    throw ((sfErrorP012, sfErrorP13) => new SfProjectCopyError("/source_c8042c56b02ecc9d64f2e99f", `${sfErrorP012} 字段必须严格为 ${sfErrorP13}。`, {p0: sfErrorP012, p1: sfErrorP13}))(sfCopyParameter(label), `${(keys.join('、'))}`)
  }
}

function nonEmptyString(value: unknown, label: string | SfProjectCopyFragment, _max: number): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw ((sfErrorP011) => new SfProjectCopyError("/source_18c52aaa62390ffa6533a620", `${sfErrorP011} 必须是非空文本。`, {p0: sfErrorP011}))(sfCopyParameter(label))
  }
  return value.trim()
}

function artifactBody(
  artifact: ProseSemanticReviewArtifactV1,
): Omit<ProseSemanticReviewArtifactV1, 'artifactHash'> {
  const { artifactHash: _artifactHash, ...body } = artifact
  return body
}

function revisionArtifactBody(
  artifact: ProseSemanticRevisionArtifactV1,
): Omit<ProseSemanticRevisionArtifactV1, 'artifactHash'> {
  const { artifactHash: _artifactHash, ...body } = artifact
  return body
}

function parseIssues(input: {
  value: unknown
  candidateText: string
  segments: readonly ReviewSegmentV1[]
}): ProseSemanticReviewIssueV1[] {
  if (!Array.isArray(input.value)) throw new SfProjectCopyError("/source_25d6282ff51a822253126d6d", '语义评审 issues 必须是数组。')
  const segmentByKey = new Map(input.segments.map(segment => [segment.key, segment.content]))
  const issues = input.value.map((raw, index): ProseSemanticReviewIssueV1 => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw ((sfErrorP010) => new SfProjectCopyError("/source_9b630f16d53eb6bd3cf2e232", `语义评审 issues[${sfErrorP010}] 必须是对象。`, {p0: sfErrorP010}))(`${(index)}`)
    }
    const record = raw as Record<string, unknown>
    exactKeys(
      record,
      ['code', 'severity', 'candidateQuote', 'evidence', 'reason', 'revisionInstruction', 'autoRevisable'],
      ((sfDetailP0)=>new SfProjectCopyText("/source_bc8597d97dc33a4a1c39f676",`语义评审 issues[${sfDetailP0}]`,{p0:sfDetailP0}))(sfCopyParameter(index)),
    )
    const code = nonEmptyString(record.code, `issues[${index}].code`, 80)
    if (!PROSE_SEMANTIC_ISSUE_CODES_V1.includes(code as ProseSemanticIssueCodeV1)) {
      throw ((sfErrorP09) => new SfProjectCopyError("/source_aa799a44bc6d50c81d247845", `语义评审 issues[${sfErrorP09}] 使用了未知 issue code。`, {p0: sfErrorP09}))(`${(index)}`)
    }
    const severity = nonEmptyString(record.severity, `issues[${index}].severity`, 20)
    if (!['blocking', 'warning', 'uncertain'].includes(severity)) {
      throw ((sfErrorP08) => new SfProjectCopyError("/source_60ad94384032c8a48946381b", `语义评审 issues[${sfErrorP08}] severity 无效。`, {p0: sfErrorP08}))(`${(index)}`)
    }
    const candidateQuote = nonEmptyString(record.candidateQuote, `issues[${index}].candidateQuote`, 600)
    if (!input.candidateText.includes(candidateQuote)) {
      throw ((sfErrorP07) => new SfProjectCopyError("/source_cdae8fb55185daaf81c09a66", `语义评审 issues[${sfErrorP07}] candidateQuote 不是候选逐字引文。`, {p0: sfErrorP07}))(`${(index)}`)
    }
    if (!Array.isArray(record.evidence)) {
      throw ((sfErrorP06) => new SfProjectCopyError("/source_5b566d7e1702378b4cacb2c5", `语义评审 issues[${sfErrorP06}].evidence 必须是数组。`, {p0: sfErrorP06}))(`${(index)}`)
    }
    const evidence = record.evidence.map((entry, evidenceIndex): ProseSemanticReviewEvidenceV1 => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw ((sfErrorP05, sfErrorP12) => new SfProjectCopyError("/source_a43cc758a8c7061f992f2dcc", `issues[${sfErrorP05}].evidence[${sfErrorP12}] 必须是对象。`, {p0: sfErrorP05, p1: sfErrorP12}))(`${(index)}`, `${(evidenceIndex)}`)
      }
      const evidenceRecord = entry as Record<string, unknown>
      exactKeys(evidenceRecord, ['sourceKey', 'quote'], `issues[${index}].evidence[${evidenceIndex}]`)
      const sourceKey = nonEmptyString(evidenceRecord.sourceKey, 'evidence.sourceKey', 120)
      const quote = nonEmptyString(evidenceRecord.quote, 'evidence.quote', 600)
      const sourceContent = segmentByKey.get(sourceKey)
      if (!sourceContent || !sourceContent.includes(quote)) {
        throw ((sfErrorP04, sfErrorP1) => new SfProjectCopyError("/source_d15923b43dab8908f43e5d53", `issues[${sfErrorP04}].evidence[${sfErrorP1}] 不是声明来源的逐字引文。`, {p0: sfErrorP04, p1: sfErrorP1}))(`${(index)}`, `${(evidenceIndex)}`)
      }
      return { sourceKey, quote }
    })
    const reason = nonEmptyString(record.reason, `issues[${index}].reason`, 1_000)
    const revisionInstruction = record.revisionInstruction === ''
      ? undefined
      : nonEmptyString(record.revisionInstruction, `issues[${index}].revisionInstruction`, 800)
    if (typeof record.autoRevisable !== 'boolean') {
      throw ((sfErrorP03) => new SfProjectCopyError("/source_963a2e40761a4cd3280ab9bc", `issues[${sfErrorP03}].autoRevisable 必须是布尔值。`, {p0: sfErrorP03}))(`${(index)}`)
    }
    if (severity === 'blocking' && evidence.length === 0) {
      throw ((sfErrorP02) => new SfProjectCopyError("/source_bfd5c9d2345cfc22b046c769", `issues[${sfErrorP02}] blocking 问题缺少登记来源证据。`, {p0: sfErrorP02}))(`${(index)}`)
    }
    if (record.autoRevisable && (severity !== 'blocking' || !revisionInstruction)) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_110336dbb9a31f8eb0702235", `issues[${sfErrorP0}] 只有带定向指令的 blocking 问题可以自动修订。`, {p0: sfErrorP0}))(`${(index)}`)
    }
    return {
      code: code as ProseSemanticIssueCodeV1,
      severity: severity as ProseSemanticIssueSeverityV1,
      candidateQuote,
      evidence,
      reason,
      revisionInstruction,
      autoRevisable: record.autoRevisable,
    }
  })
  const unique = new Set(issues.map(issue => `${issue.code}\u0000${issue.candidateQuote}`))
  if (unique.size !== issues.length) throw new SfProjectCopyError("/source_dbca8e81af1dd688ff3497a6", '语义评审包含重复问题。')
  return issues
}

export function buildProseSemanticReviewPromptV1(input: {
  locale?: LangCode
  chapterTitle: string
  candidateText: string
  assembled: AssembleContextResult
}): ChatMessage[] {
  const copy = getProjectCopy(input.locale)
  return [
    {
      role: 'system',
      content: copy.text('/source_791279a753810203e30fdc4b', { p0: PROSE_SEMANTIC_ISSUE_CODES_V1.join('|') }),
    },
    {
      role: 'user',
      content: copy.text('/source_07264fdef9237352f2cd09ea', { p0: input.chapterTitle, p1: input.candidateText, p2: formatReviewContext(reviewSegments(input.assembled), copy) }),
    },
  ]
}

export function buildProseSemanticRevisionPromptV1(input: {
  locale?: LangCode
  generationMessages: readonly ChatMessage[]
  candidateText: string
  review: ProseSemanticReviewArtifactV1
}): ChatMessage[] {
  const copy = getProjectCopy(input.locale)
  const issues = input.review.issues.filter(issue => issue.severity === 'blocking' && issue.autoRevisable)
  return [
    ...input.generationMessages.map(message => ({ ...message })),
    { role: 'assistant', content: input.candidateText },
    {
      role: 'user',
      content: [
        copy.text('/source_4a26941fa03cf8eed078023a'),
        ...issues.map(issue => [
          `- ${issue.code}: ${issue.reason}`,
          copy.text('/source_530af61c8492fc7a483d24e2', { p0: issue.candidateQuote }),
          ...(issue.revisionInstruction ? [copy.text('/source_45ca769ae76473589142ab88', { p0: issue.revisionInstruction })] : []),
        ].join('\n')),
      ].join('\n'),
    },
  ]
}

async function createReviewArtifact(input: {
  raw: string
  round: 1 | 2
  candidateText: string
  assembled: AssembleContextResult
  contextManifestHash: string
  reviewer: ProseSemanticReviewerIdentityV1
  now: number
}): Promise<ProseSemanticReviewArtifactV1> {
  const parsed = parseJsonObject(input.raw)
  exactKeys(parsed, ['issues'], new SfProjectCopyText("/source_54ae8674f29238f909a0bbc9",'语义评审根对象'))
  const issues = parseIssues({
    value: parsed.issues,
    candidateText: input.candidateText,
    segments: reviewSegments(input.assembled),
  })
  const blocking = issues.filter(issue => issue.severity === 'blocking')
  const verdict = blocking.length === 0
    ? 'pass'
    : blocking.every(issue => issue.autoRevisable)
      ? 'revise'
      : 'author-review'
  const body: Omit<ProseSemanticReviewArtifactV1, 'artifactHash'> = {
    version: 1,
    type: 'prose-semantic-review',
    round: input.round,
    candidateTextHash: await hashCanonicalValue(input.candidateText),
    contextManifestHash: input.contextManifestHash,
    reviewer: input.reviewer,
    verdict,
    issues,
    createdAt: input.now,
  }
  return { ...body, artifactHash: await hashCanonicalValue(body) }
}

export async function verifyProseSemanticReviewArtifactV1(input: {
  artifact: ProseSemanticReviewArtifactV1
  candidateText?: string
  candidateTextHash?: string
  contextManifestHash?: string
}): Promise<boolean> {
  try {
    const artifact = input.artifact
    if (
      artifact.version !== 1
      || artifact.type !== 'prose-semantic-review'
      || ![1, 2].includes(artifact.round)
      || artifact.reviewer.promptVersion !== PROSE_SEMANTIC_REVIEW_PROMPT_VERSION_V1
      || artifact.reviewer.executionBinding.promptVersion !== PROSE_SEMANTIC_REVIEW_PROMPT_VERSION_V1
      || artifact.reviewer.executionBinding.skillId !== 'prose.review'
      || artifact.candidateTextHash !== (
        input.candidateTextHash ?? await hashCanonicalValue(input.candidateText ?? '')
      )
      || (input.contextManifestHash != null && artifact.contextManifestHash !== input.contextManifestHash)
      || artifact.artifactHash !== await hashCanonicalValue(artifactBody(artifact))
    ) return false
    return artifact.verdict === (artifact.issues.some(issue => issue.severity === 'blocking')
      ? artifact.issues.filter(issue => issue.severity === 'blocking').every(issue => issue.autoRevisable)
        ? 'revise'
        : 'author-review'
      : 'pass')
  } catch {
    return false
  }
}

async function callBudgeted(input: {
  budget: AgentTeamBudgetTracker
  label: string
  messages: ChatMessage[]
  maxOutputTokens: number
  call: ProseSemanticModelCallV1
  onRequested?: (messages: ChatMessage[]) => Promise<void>
  onResponded?: (output: string, result?: ChatResult) => Promise<void>
  onUnavailable?: (error: unknown, result?: ChatResult) => Promise<void>
}): Promise<string> {
  const reservation = input.budget.reserveCall({
    label: input.label,
    messages: input.messages,
    maxOutputTokens: input.maxOutputTokens,
  })
  let settled = false
  try {
    await input.onRequested?.(input.messages)
    const result: ChatResult = {}
    const observed = typeof input.call !== 'function'
    let output: string
    try {
      output = typeof input.call === 'function'
        ? await input.call(input.messages)
        : await input.call.call(input.messages, result)
    } catch (error) {
      await input.onUnavailable?.(error, observed ? result : undefined)
      throw error
    }
    input.budget.settleCall(reservation, output)
    settled = true
    await input.onResponded?.(output, observed ? result : undefined)
    return output
  } catch (error) {
    if (!settled) input.budget.settleFailedCall(reservation)
    throw error
  }
}

export async function runProseSemanticReviewCycleV1(input: {
  chapterTitle: string
  originalText: string
  generationMessages: readonly ChatMessage[]
  assembled: AssembleContextResult
  contextManifestHashes: { initial: string; final: string }
  reviewer: ProseSemanticReviewerIdentityV1
  revisionExecutionBinding: ProseSemanticExecutionBinding
  budget: AgentTeamBudgetTracker
  review: ProseSemanticModelCallV1
  revise: ProseSemanticModelCallV1
  validateRevision: (output: string) => Promise<GenerationGateIssue[]> | GenerationGateIssue[]
  onCall?: (event: ProseSemanticCallEventV1) => Promise<void>
  onReviewArtifact?: (artifact: ProseSemanticReviewArtifactV1) => Promise<void>
  onRevisionArtifact?: (artifact: ProseSemanticRevisionArtifactV1) => Promise<void>
  now?: () => number
}): Promise<ProseSemanticReviewCycleResultV1> {
  const locale = getLang()
  const copy = getProjectCopy(locale)
  const now = input.now ?? Date.now
  const reviewOnce = async (candidateText: string, round: 1 | 2) => {
    const phase = round === 1 ? 'review' as const : 'rereview' as const
    const messages = buildProseSemanticReviewPromptV1({
      locale,
      chapterTitle: input.chapterTitle,
      candidateText,
      assembled: input.assembled,
    })
    const raw = await callBudgeted({
      budget: input.budget,
      label: round === 1 ? copy.text('/source_a448e5861a7e9104bb3033d6') : copy.text('/source_f78e5a6575b8576742628a5e'),
      messages,
      maxOutputTokens: 3_000,
      call: input.review,
      onRequested: request => input.onCall?.({
        phase,
        state: 'requested',
        messages: request,
        estimatedInputTokens: request.reduce((sum, message) => sum + estimateTokens(message.content), 0),
        reservedOutputTokens: 3_000,
      }) ?? Promise.resolve(),
      onResponded: (output, result) => input.onCall?.({
        phase,
        state: 'responded',
        output,
        result,
        estimatedInputTokens: messages.reduce((sum, message) => sum + estimateTokens(message.content), 0),
        reservedOutputTokens: 3_000,
      }) ?? Promise.resolve(),
      onUnavailable: (error, result) => input.onCall?.({
        phase,
        state: 'unavailable',
        error,
        result,
        estimatedInputTokens: messages.reduce((sum, message) => sum + estimateTokens(message.content), 0),
        reservedOutputTokens: 3_000,
      }) ?? Promise.resolve(),
    })
    const artifact = await createReviewArtifact({
      raw,
      round,
      candidateText,
      assembled: input.assembled,
      contextManifestHash: round === 1
        ? input.contextManifestHashes.initial
        : input.contextManifestHashes.final,
      reviewer: input.reviewer,
      now: now(),
    })
    await input.onReviewArtifact?.(artifact)
    return artifact
  }

  const initialReview = await reviewOnce(input.originalText, 1)
  if (initialReview.verdict === 'pass') {
    return {
      status: 'passed',
      outputText: input.originalText,
      initialReview,
      finalReview: initialReview,
      deterministicIssues: [],
      budget: input.budget.snapshot(),
    }
  }
  if (initialReview.verdict === 'author-review') {
    return {
      status: 'blocked',
      outputText: input.originalText,
      initialReview,
      finalReview: initialReview,
      deterministicIssues: [],
      budget: input.budget.snapshot(),
    }
  }

  const revisionMessages = buildProseSemanticRevisionPromptV1({
    locale,
    generationMessages: input.generationMessages,
    candidateText: input.originalText,
    review: initialReview,
  })
  const revisedText = await callBudgeted({
    budget: input.budget,
    label: copy.text('/source_95f20b3b8c6c8c148f77bec6'),
    messages: revisionMessages,
    maxOutputTokens: 16_000,
    call: input.revise,
    onRequested: request => input.onCall?.({
      phase: 'revision',
      state: 'requested',
      messages: request,
      estimatedInputTokens: request.reduce((sum, message) => sum + estimateTokens(message.content), 0),
      reservedOutputTokens: 16_000,
    }) ?? Promise.resolve(),
    onResponded: (output, result) => input.onCall?.({
      phase: 'revision',
      state: 'responded',
      output,
      result,
      estimatedInputTokens: revisionMessages.reduce((sum, message) => sum + estimateTokens(message.content), 0),
      reservedOutputTokens: 16_000,
    }) ?? Promise.resolve(),
    onUnavailable: (error, result) => input.onCall?.({
      phase: 'revision',
      state: 'unavailable',
      error,
      result,
      estimatedInputTokens: revisionMessages.reduce((sum, message) => sum + estimateTokens(message.content), 0),
      reservedOutputTokens: 16_000,
    }) ?? Promise.resolve(),
  })
  if (!revisedText.trim()) throw new SfProjectCopyError("/source_936372f294058dc90de8d5aa", '语义修订没有返回正文。')
  const deterministicIssues = await input.validateRevision(revisedText)
  const revisionBody: Omit<ProseSemanticRevisionArtifactV1, 'artifactHash'> = {
    version: 1,
    type: 'prose-semantic-revision',
    sourceCandidateTextHash: await hashCanonicalValue(input.originalText),
    sourceReviewArtifactHash: initialReview.artifactHash,
    issueCodes: initialReview.issues
      .filter(issue => issue.severity === 'blocking' && issue.autoRevisable)
      .map(issue => issue.code),
    outputTextHash: await hashCanonicalValue(revisedText),
    executionBinding: input.revisionExecutionBinding,
    createdAt: now(),
  }
  const revision = { ...revisionBody, artifactHash: await hashCanonicalValue(revisionBody) }
  await input.onRevisionArtifact?.(revision)
  if (deterministicIssues.length > 0) {
    return {
      status: 'blocked',
      outputText: revisedText,
      initialReview,
      finalReview: initialReview,
      revision,
      deterministicIssues,
      budget: input.budget.snapshot(),
    }
  }

  const finalReview = await reviewOnce(revisedText, 2)
  return {
    status: finalReview.verdict === 'pass' ? 'passed' : 'blocked',
    outputText: revisedText,
    initialReview,
    finalReview,
    revision,
    deterministicIssues: [],
    budget: input.budget.snapshot(),
  }
}

export async function verifyProseSemanticRevisionArtifactV1(
  artifact: ProseSemanticRevisionArtifactV1,
): Promise<boolean> {
  return artifact.version === 1
    && artifact.type === 'prose-semantic-revision'
    && artifact.executionBinding.skillId === 'prose.revise'
    && artifact.executionBinding.promptVersion === PROSE_SEMANTIC_REVISION_PROMPT_VERSION_V1
    && artifact.artifactHash === await hashCanonicalValue(revisionArtifactBody(artifact))
}
