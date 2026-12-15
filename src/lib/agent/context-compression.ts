import { getLang, type LangCode } from '../../i18n'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { formatProjectCopyText as formatCompressionText } from '../../i18n/project-copy-value'
import JSON5 from 'json5'
import { chat, resolveRequestConfig, type AICallMeta, type ChatRequestOptions } from '../ai/client'
import { estimateTokens } from '../ai/context-budget'
import { supportsVerifiedJsonObjectResponseForModelV1 } from '../ai/provider-capabilities'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import type { AIConfig, ChatMessage } from '../types'
import type {
  ContextCompressionEvidenceV1,
  ContextSourceTransformInput,
  ContextSourceTransformResult,
  ContextSourceTransformer,
} from '../registry/types'
import { hashCanonicalValue } from './run/hash'
import type { AgentSkillContextCompressionPolicyV1 } from './skill-registry'
import type { AgentTeamBudgetTracker } from './team-budget'

export const AGENT_CONTEXT_COMPRESSION_PROMPT_VERSION = 'agent-context-compression-v1' as const

export type ContextCompressionAnchorKindV1 = 'constraint' | 'boundary' | 'timeline' | 'identity'

export interface ContextCompressionAnchorV1 {
  id: string
  kind: ContextCompressionAnchorKindV1
  quote: string
}

export interface VerifiedContextCompressionArtifactV1 {
  version: 1
  promptVersion: typeof AGENT_CONTEXT_COMPRESSION_PROMPT_VERSION
  sourceKey: string
  sourceHash: string
  originalTokens: number
  targetTokens: number
  summary: string
  anchors: ContextCompressionAnchorV1[]
  artifactHash: string
}

interface CompressionCandidateV1 {
  version: 1
  summary: string
  coveredAnchorIds: string[]
  evidenceQuotes: Array<{ anchorId: string; quote: string }>
}

export interface AgentContextCompressionRuntimeV1 {
  budget: AgentTeamBudgetTracker
  /** Final generation calls and the remaining Canon retry must stay available. */
  requiredFutureModelCalls: number
  complete?: (
    messages: ChatMessage[],
    request: { maxOutputTokens: number; temperature: number; requestOptions: ChatRequestOptions },
  ) => Promise<string>
}

export interface AgentContextCompressionSessionV1 {
  sourceTransformer: ContextSourceTransformer
  attemptedSourceKeys(): string[]
}

const CONSTRAINT_PATTERN = /不得|禁止|不能|不可|必须|只能|仅限|唯一|务必|除非|例外|上限|下限|规则|代价/u
const BOUNDARY_PATTERN = /不知|未知|秘密|隐瞒|尚未|当前章|后续|未来|视角|认知|获知|知晓|透露/u
const TIMELINE_PATTERN = /第\s*[零〇一二两三四五六七八九十百千万\d]+\s*[章节卷幕年日月]|\d{2,}|公元|纪元|年前|年后|此前|之后/u
const IDENTITY_PATTERN = /^【[^】]{1,80}】|^[^\n]{1,60}[：:=]/u

function normalizedSentences(content: string): string[] {
  return content
    .replace(/\r\n?/g, '\n')
    .split(/\n+|(?<=[。！？!?；;])\s*/u)
    .map(value => value.trim())
    .filter(Boolean)
}

function anchorKind(value: string): ContextCompressionAnchorKindV1 | null {
  if (CONSTRAINT_PATTERN.test(value)) return 'constraint'
  if (BOUNDARY_PATTERN.test(value)) return 'boundary'
  if (TIMELINE_PATTERN.test(value)) return 'timeline'
  if (IDENTITY_PATTERN.test(value)) return 'identity'
  return null
}

function anchorExcerpt(value: string, kind: ContextCompressionAnchorKindV1): string {
  const pattern = kind === 'constraint'
    ? CONSTRAINT_PATTERN
    : kind === 'boundary'
      ? BOUNDARY_PATTERN
      : kind === 'timeline'
        ? TIMELINE_PATTERN
        : IDENTITY_PATTERN
  const index = value.search(pattern)
  const start = index < 0 ? 0 : Math.max(0, index - 80)
  return value.slice(start, start + 240).trim()
}

/** Deterministic, source-verifiable excerpts that the semantic summary cannot erase. */
export function extractContextCompressionAnchorsV1(input: {
  content: string
  targetTokens: number
  maxAnchors?: number
}): ContextCompressionAnchorV1[] {
  const sentences = normalizedSentences(input.content)
  const ranked = sentences.flatMap((quote, index) => {
    const kind = anchorKind(quote)
    if (!kind) return []
    const rank = kind === 'constraint' ? 0 : kind === 'boundary' ? 1 : kind === 'timeline' ? 2 : 3
    return [{ quote: anchorExcerpt(quote, kind), kind, rank, index }]
  }).sort((left, right) => left.rank - right.rank || left.index - right.index)
  const lastChunkStart = Math.max(0, input.content.length - 240)
  const fallback = [0, Math.floor(lastChunkStart / 2), lastChunkStart]
    .map((start, index) => ({
      quote: input.content.slice(start, start + 240).trim(),
      kind: 'identity' as const,
      rank: 4,
      index,
    }))
    .filter(candidate => candidate.quote)
  const candidates = [...ranked, ...fallback]
  const seen = new Set<string>()
  const selected: Array<Omit<ContextCompressionAnchorV1, 'id'>> = []
  const anchorBudget = Math.max(48, Math.floor(input.targetTokens * 0.38))
  let usedTokens = 0
  for (const candidate of candidates) {
    if (seen.has(candidate.quote)) continue
    const tokens = estimateTokens(candidate.quote) + 8
    if (selected.length > 0 && usedTokens + tokens > anchorBudget) continue
    seen.add(candidate.quote)
    selected.push({ kind: candidate.kind, quote: candidate.quote })
    usedTokens += tokens
    if (selected.length >= (input.maxAnchors ?? 12)) break
  }
  return selected.map((anchor, index) => ({ ...anchor, id: `A${index + 1}` }))
}

function parseCandidate(raw: string): CompressionCandidateV1 {
  const stripped = raw.trim().replace(/^```(?:json|json5)?\s*/i, '').replace(/\s*```$/i, '')
  const first = stripped.indexOf('{')
  const last = stripped.lastIndexOf('}')
  if (first < 0 || last <= first) throw new Error('compression-json-missing')
  const value = JSON5.parse(stripped.slice(first, last + 1)) as Record<string, unknown>
  const allowed = new Set(['version', 'summary', 'coveredAnchorIds', 'evidenceQuotes'])
  if (Object.keys(value).some(key => !allowed.has(key))) throw new Error('compression-json-unknown-field')
  if (value.version !== 1 || typeof value.summary !== 'string' || value.summary.trim().length < 8) {
    throw new Error('compression-summary-invalid')
  }
  if (!Array.isArray(value.coveredAnchorIds) || value.coveredAnchorIds.some(id => typeof id !== 'string')) {
    throw new Error('compression-anchor-ids-invalid')
  }
  if (!Array.isArray(value.evidenceQuotes) || value.evidenceQuotes.some(item => (
    !item || typeof item !== 'object' || Array.isArray(item)
    || typeof (item as Record<string, unknown>).anchorId !== 'string'
    || typeof (item as Record<string, unknown>).quote !== 'string'
  ))) throw new Error('compression-evidence-invalid')
  return {
    version: 1,
    summary: value.summary.trim(),
    coveredAnchorIds: value.coveredAnchorIds as string[],
    evidenceQuotes: (value.evidenceQuotes as Array<Record<string, unknown>>).map(item => ({
      anchorId: item.anchorId as string,
      quote: item.quote as string,
    })),
  }
}

function buildCompressedContent(summary: string, anchors: readonly ContextCompressionAnchorV1[], locale?: LangCode): string {
  return [
    formatCompressionText(locale, "/source_52494c5c5d323dac9dd80590", '【经校验的语义压缩导航摘要（不得覆盖 Canon 或原文锚点）】'),
    summary,
    formatCompressionText(locale, "/source_14da5ce921ccb8924594eeed", '【必须保留的原文锚点】'),
    ...anchors.map(anchor => `[${anchor.id}/${anchor.kind}] ${anchor.quote}`),
  ].join('\n')
}

async function verifyCandidate(input: {
  locale?: LangCode
  candidate: CompressionCandidateV1
  sourceKey: string
  sourceHash: string
  sourceText: string
  originalTokens: number
  targetTokens: number
  anchors: ContextCompressionAnchorV1[]
}): Promise<{ artifact: VerifiedContextCompressionArtifactV1; content: string }> {
  const ids = input.candidate.coveredAnchorIds
  if (new Set(ids).size !== ids.length) throw new Error('compression-anchor-ids-duplicate')
  const requiredIds = input.anchors.map(anchor => anchor.id)
  if (ids.length !== requiredIds.length || requiredIds.some(id => !ids.includes(id))) {
    throw new Error('compression-anchor-coverage-incomplete')
  }
  const quotes = new Map(input.candidate.evidenceQuotes.map(item => [item.anchorId, item.quote]))
  if (quotes.size !== input.anchors.length) throw new Error('compression-evidence-incomplete')
  for (const anchor of input.anchors) {
    if (quotes.get(anchor.id) !== anchor.quote || !input.sourceText.includes(anchor.quote)) {
      throw new Error('compression-evidence-not-verbatim')
    }
  }
  const content = buildCompressedContent(input.candidate.summary, input.anchors, input.locale)
  if (estimateTokens(content) > input.targetTokens) throw new Error('compression-artifact-over-budget')
  const body = {
    version: 1 as const,
    promptVersion: AGENT_CONTEXT_COMPRESSION_PROMPT_VERSION,
    sourceKey: input.sourceKey,
    sourceHash: input.sourceHash,
    originalTokens: input.originalTokens,
    targetTokens: input.targetTokens,
    summary: input.candidate.summary,
    anchors: input.anchors,
  }
  const artifact: VerifiedContextCompressionArtifactV1 = {
    ...body,
    artifactHash: await hashCanonicalValue(body),
  }
  return { artifact, content }
}

export function buildContextCompressionMessagesV1(input: {
  locale?: LangCode
  sourceKey: string
  sourceLabel: string
  sourceText: string
  authorRequest: string
  summaryTargetTokens: number
  anchors: readonly ContextCompressionAnchorV1[]
  priorFailure?: string
}): ChatMessage[] {
  const anchorJson = JSON.stringify(input.anchors)
  return [{
    role: 'system',
    content: ((sfCompressionP0: string) => formatCompressionText(input.locale, "/source_6b88ac67754748ef864f17d9", `你是 StoryForge 的上下文压缩执行器。你只压缩给定来源，不创作新设定，不修正原文。
必须保留事实、禁止项、条件、时间顺序、角色认知边界和术语。逐字复制所有锚点 quote，
并将全部锚点 id 放入 coveredAnchorIds。summary 不超过约 ${sfCompressionP0} tokens。
只输出严格 JSON：{"version":1,"summary":"...","coveredAnchorIds":["A1"],"evidenceQuotes":[{"anchorId":"A1","quote":"逐字原文"}]}。`, {p0: sfCompressionP0}))(`${(input.summaryTargetTokens)}`),
  }, {
    role: 'user',
    content: [
      ((sfCompressionP0: string) => formatCompressionText(input.locale, "/source_8a18d7649847f4b5d264a78b", `【目标任务】${sfCompressionP0}`, {p0: sfCompressionP0}))(`${(input.authorRequest)}`),
      ((sfCompressionP0: string, sfCompressionP1: string) => formatCompressionText(input.locale, "/source_c6fa226f0dfd714a89af7654", `【来源】${sfCompressionP0} (${sfCompressionP1})`, {p0: sfCompressionP0, p1: sfCompressionP1}))(`${(input.sourceLabel)}`, `${(input.sourceKey)}`),
      ((sfCompressionP0: string) => formatCompressionText(input.locale, "/source_d39ffb170aab42214e271d7c", `【必须覆盖的逐字锚点】${sfCompressionP0}`, {p0: sfCompressionP0}))(`${(anchorJson)}`),
      ...(input.priorFailure ? [((sfCompressionP0: string) => formatCompressionText(input.locale, "/source_97d206764ed2ab96c36223ae", `【上一轮确定性检查失败】${sfCompressionP0}`, {p0: sfCompressionP0}))(`${(input.priorFailure)}`)] : []),
      formatCompressionText(input.locale, "/source_728ada26de1364ef8508171d", '【待压缩原文】'),
      input.sourceText,
    ].join('\n\n'),
  }]
}

function fallbackEvidence(input: {
  sourceHash: string
  attempts: number
  targetTokens: number
  anchorCount: number
  failureCode: string
  fallback: 'full-source' | 'deterministic-truncation'
}): ContextCompressionEvidenceV1 {
  return {
    version: 1,
    promptVersion: AGENT_CONTEXT_COMPRESSION_PROMPT_VERSION,
    outcome: 'fallback',
    fallback: input.fallback,
    sourceHash: input.sourceHash,
    attempts: input.attempts,
    targetTokens: input.targetTokens,
    requiredAnchorCount: input.anchorCount,
    coveredAnchorCount: 0,
    failureCode: input.failureCode.slice(0, 160),
  }
}

/**
 * Creates one bounded per-task compression session. A mutable claimed-source set
 * prevents concurrent read tools from exceeding the Skill quota.
 */
/**
 * B20c: output budget for one compression call. The source's own overage drives
 * it; the per-skill policy value is only a floor for small sources. Keeps the
 * "原文能放就保原文" rule — a large source is not summarized to death by a fixed
 * application ceiling.
 */
export function compressionOutputBudgetV1(input: {
  summaryTargetTokens: number
  envelopeTokens: number
  policyMaxOutputTokens: number
}): number {
  const derived = Math.max(256, input.summaryTargetTokens + input.envelopeTokens + 64)
  const floor = Number.isSafeInteger(input.policyMaxOutputTokens) && input.policyMaxOutputTokens > 0
    ? input.policyMaxOutputTokens
    : 0
  return Math.max(derived, floor)
}

export function createAgentContextCompressionSessionV1(input: {
  locale?: LangCode
  policy: AgentSkillContextCompressionPolicyV1
  config: AIConfig
  projectId: number
  authorRequest: string
  routingCategory: string
  signal?: AbortSignal
  runtime: AgentContextCompressionRuntimeV1
}): AgentContextCompressionSessionV1 {
  const locale = input.locale ?? getLang()
  const attempted = new Set<string>()

  const canCall = (): boolean => {
    const snapshot = input.runtime.budget.snapshot()
    return input.runtime.budget.policy.profile === 'service-capacity'
      || snapshot.calls + 1 + input.runtime.requiredFutureModelCalls <= snapshot.maxCalls
  }

  const transform: ContextSourceTransformer = async (
    sourceInput: ContextSourceTransformInput,
  ): Promise<ContextSourceTransformResult | undefined> => {
    if (!input.policy.sourceKeys.includes(sourceInput.source.key)) return undefined
    if (sourceInput.originalTokens < input.policy.minimumOriginalTokens) return undefined
    if (attempted.has(sourceInput.source.key) || attempted.size >= input.policy.maxSourcesPerTask) return undefined
    attempted.add(sourceInput.source.key)

    await prepareProjectCopyLocale(locale)
    const sourceHash = await sha256Text(sourceInput.content)
    const anchors = extractContextCompressionAnchorsV1({
      content: sourceInput.content,
      targetTokens: sourceInput.sourceBudgetTokens,
      maxAnchors: input.policy.maxAnchors,
    })
    const anchorTokens = estimateTokens(buildCompressedContent('', anchors, locale))
    const summaryTargetTokens = Math.max(96, sourceInput.sourceBudgetTokens - anchorTokens - 32)
    // The response repeats every literal anchor inside a JSON envelope. Those
    // tokens are additional to the summary, even though the assembled context
    // later stores each anchor only once. Keep the final source budget intact.
    const envelopeTokens = estimateTokens(JSON.stringify({
      version: 1, summary: '', coveredAnchorIds: anchors.map(anchor => anchor.id),
      evidenceQuotes: anchors.map(anchor => ({ anchorId: anchor.id, quote: anchor.quote })),
    }))
    // B20c: the compression answer is sized by this source's real overage
    // (summary target + JSON envelope), not clamped to a flat per-skill 3k cap.
    // The Skill policy value stays as the minimum working window for small
    // sources, so no call is squeezed below a usable answer.
    const maxOutputTokens = compressionOutputBudgetV1({
      summaryTargetTokens,
      envelopeTokens,
      policyMaxOutputTokens: input.policy.maxOutputTokens,
    })
    const callMeta: AICallMeta = {
      category: `${input.routingCategory}.context-compression`, projectId: input.projectId,
      configOverrides: { maxTokens: maxOutputTokens, temperature: 0.1 },
      contextOverflowPolicy: 'reject', transportRetryPolicy: 'none',
    }
    const requestResolution = input.runtime.complete ? undefined : resolveRequestConfig(input.config, callMeta)
    const requestConfig = requestResolution?.config ?? input.config
    const requestOptions: ChatRequestOptions = {
      ...(supportsVerifiedJsonObjectResponseForModelV1(requestConfig) ? { responseFormat: 'json_object' as const } : {}),
      // This exact bounded JSON/model combination has real request evidence;
      // neither other Agnes models nor saved author settings are changed.
      ...(requestConfig.provider === 'agnes' && requestConfig.model === 'agnes-2.5-flash' ? { thinkingMode: 'disabled' as const } : {}),
    }
    let attempts = 0
    let failureCode = envelopeTokens >= maxOutputTokens ? 'compression-envelope-exceeds-output-budget' : 'compression-budget-unavailable'

    while (envelopeTokens < maxOutputTokens && attempts < input.policy.maxAttemptsPerSource && canCall()) {
      const messages = buildContextCompressionMessagesV1({
        locale,
        sourceKey: sourceInput.source.key,
        sourceLabel: sourceInput.source.label,
        sourceText: sourceInput.content,
        authorRequest: input.authorRequest,
        summaryTargetTokens,
        anchors,
        ...(attempts > 0 ? { priorFailure: failureCode } : {}),
      })
      let reservation: ReturnType<AgentTeamBudgetTracker['reserveCall']> | null = null
      let settled = false
      try {
        reservation = input.runtime.budget.reserveCall({
          label: ((sfCompressionP0: string) => formatCompressionText(locale, "/source_cecd5506da8ef03cc952d27a", `${sfCompressionP0}上下文压缩`, {p0: sfCompressionP0}))(`${(sourceInput.source.label)}`),
          messages,
          maxOutputTokens,
        })
      } catch (error) {
        failureCode = error instanceof Error ? error.message : 'compression-budget-unavailable'
        break
      }
      attempts += 1
      let receivedResponse = false
      try {
        const raw = input.runtime.complete
          ? await input.runtime.complete(messages, { maxOutputTokens, temperature: 0.1, requestOptions })
          : await chat(messages, input.config, { ...callMeta, category: callMeta.category }, input.signal, undefined, requestOptions, requestResolution)
        receivedResponse = true
        input.runtime.budget.settleCall(reservation, raw)
        settled = true
        const verified = await verifyCandidate({
          locale,
          candidate: parseCandidate(raw),
          sourceKey: sourceInput.source.key,
          sourceHash,
          sourceText: sourceInput.content,
          originalTokens: sourceInput.originalTokens,
          targetTokens: sourceInput.sourceBudgetTokens,
          anchors,
        })
        return {
          content: verified.content,
          delivery: 'compressed',
          compression: {
            version: 1,
            promptVersion: AGENT_CONTEXT_COMPRESSION_PROMPT_VERSION,
            outcome: 'verified',
            fallback: 'none',
            sourceHash,
            artifactHash: verified.artifact.artifactHash,
            attempts,
            targetTokens: sourceInput.sourceBudgetTokens,
            requiredAnchorCount: anchors.length,
            coveredAnchorCount: anchors.length,
          },
        }
      } catch (error) {
        if (!settled) input.runtime.budget.settleFailedCall(reservation)
        failureCode = error instanceof Error ? error.message : 'compression-call-failed'
        // A completed, invalid JSON result may use the explicit semantic repair
        // attempt. A failed dispatch (including an unknown outcome) must not be
        // silently replayed by this optional context optimization.
        if (!receivedResponse) break
      }
    }

    const fullFallbackAllowed = sourceInput.originalTokens <= input.policy.maxFullTextFallbackTokens
      && sourceInput.originalTokens <= sourceInput.inputBudgetTokens
      && sourceInput.originalTokens <= sourceInput.sourceBudgetTokens * input.policy.maxFullTextBudgetScale
    const fallback = fullFallbackAllowed ? 'full-source' : 'deterministic-truncation'
    return {
      ...(fullFallbackAllowed
        ? { content: sourceInput.content, delivery: 'full' as const, allowSourceBudgetOverflow: true }
        : {}),
      compression: fallbackEvidence({
        sourceHash,
        attempts,
        targetTokens: sourceInput.sourceBudgetTokens,
        anchorCount: anchors.length,
        failureCode,
        fallback,
      }),
    }
  }

  return {
    sourceTransformer: transform,
    attemptedSourceKeys: () => [...attempted],
  }
}
