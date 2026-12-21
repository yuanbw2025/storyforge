import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from './finite-budget'
import { estimateTokens } from '../ai/context-budget'
import { chat, resolveRequestConfig } from '../ai/client'
import { assembleContext } from '../registry/assemble-context'
import type { AssembleContextResult } from '../registry/types'
import type { AIConfig, ChatMessage } from '../types'
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './run/owner-scope'
import { useAIConfigStore } from '../../stores/ai-config'
import { getLang, type LangCode } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { getAgentSkillLabelV1 } from './skill-registry'
import { resolveAgentContextPolicy, type AgentContextProfile } from './context-policy'
import {
  assertAgentSkillExecutionBindingV1,
  createAgentSkillExecutionBindingV1,
} from './execution-binding'
import { getAgentSkillV1, resolveAgentSkillContextSourceKeysV1 } from './skill-registry'
import { AgentTeamBudgetTracker } from './team-budget'
import { createContextManifestFromAssemblyV1 } from './run/context-manifest'
import { hashCanonicalValue } from './run/hash'

export const MASTER_CANDIDATE_SEMANTIC_REVIEW_TYPE_V1 = 'master-candidate-semantic-review'
export const MASTER_CANDIDATE_SEMANTIC_REVIEW_VERIFIER_SET_V1 = 'master-candidate-step-v2-semantic'
export const MASTER_CANDIDATE_REVIEW_CATEGORY_V1 = 'review.master-candidate'

export const MASTER_CANDIDATE_REVIEW_DOMAINS_V1 = ['world-origin', 'inspiration'] as const
export type MasterCandidateReviewDomainV1 = typeof MASTER_CANDIDATE_REVIEW_DOMAINS_V1[number]

export const WORLD_ORIGIN_REVIEW_ISSUE_CODES_V1 = [
  'registered-source-contradiction',
  'unsupported-canon-claim',
  'author-intent-drift',
  'incomplete-causal-chain',
  'low-specificity',
] as const

export const INSPIRATION_REVIEW_ISSUE_CODES_V1 = [
  'registered-source-contradiction',
  'unsupported-canon-claim',
  'seed-drift',
  'duplicate-entity-risk',
  'missing-output-domain',
] as const

export type MasterCandidateSemanticReviewSeverityV1 = 'blocking' | 'warning' | 'uncertain'

export interface MasterCandidateModelIdentityV1 {
  provider: string
  model: string
}

export interface MasterCandidateSemanticReviewFindingV1 {
  code: string
  severity: MasterCandidateSemanticReviewSeverityV1
  message: string
  candidateQuote: string
  sourceKey: string | null
  sourceQuote: string | null
}

export interface MasterCandidateSemanticReviewerIdentityV1 extends MasterCandidateModelIdentityV1 {
  promptVersion: string
  executionBinding: ReturnType<typeof createAgentSkillExecutionBindingV1>
  correlatedJudge: false
}

export interface MasterCandidateSemanticReviewArtifactV1 {
  version: 1
  type: typeof MASTER_CANDIDATE_SEMANTIC_REVIEW_TYPE_V1
  taskId: string
  domain: MasterCandidateReviewDomainV1
  runGeneration: number
  candidateStepId: string
  reviewStepId: string
  attempt: number
  candidateTextHash: string
  generationContextManifestHash: string
  reviewContextManifestHash: string
  reviewResponseHash: string
  reviewer: MasterCandidateSemanticReviewerIdentityV1
  verdict: 'pass' | 'block'
  findings: MasterCandidateSemanticReviewFindingV1[]
  createdAt: number
  artifactHash: string
}

export interface MasterCandidateSemanticReviewResultV1 {
  artifact: MasterCandidateSemanticReviewArtifactV1
  assembled: AssembleContextResult
  contextManifest: Awaited<ReturnType<typeof createContextManifestFromAssemblyV1>>
  messages: ChatMessage[]
}

export class MasterCandidateSemanticReviewBlockedError extends Error {
  readonly artifact: MasterCandidateSemanticReviewArtifactV1

  constructor(artifact: MasterCandidateSemanticReviewArtifactV1) {
    const locale = getLang()
    const reasons = artifact.findings.filter(finding => finding.severity === 'blocking')
      .map(finding => finding.message).join(locale === 'zh-CN' ? '；' : '; ')
    super(getProjectCopy(locale).text('/source_9be8a42c6fb06ffcf63701f7', { p0: reasons }))
    this.name = 'MasterCandidateSemanticReviewBlockedError'
    this.artifact = artifact
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function assertExactKeys(
  value: Record<string, unknown>,
  keys: readonly string[],
  label: string | SfProjectCopyFragment,
): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    throw ((sfErrorP015) => new SfProjectCopyError("/source_7e31c948c4d5856a9a26c06e", `${sfErrorP015} 字段不符合严格协议。`, {p0: sfErrorP015}))(sfCopyParameter(label))
  }
}

function nonEmptyString(value: unknown, label: string | SfProjectCopyFragment, _max: number): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw ((sfErrorP014) => new SfProjectCopyError("/source_d309958a4ee1bba89eced05a", `${sfErrorP014} 必须是非空字符串。`, {p0: sfErrorP014}))(sfCopyParameter(label))
  }
  return value.trim()
}

function hashString(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = nonEmptyString(value, label, 64)
  if (!/^[a-f0-9]{64}$/.test(result)) throw ((sfErrorP013) => new SfProjectCopyError("/source_5fcdb4e0e8d025e572863992", `${sfErrorP013} 不是有效 SHA-256。`, {p0: sfErrorP013}))(sfCopyParameter(label))
  return result
}

function positiveInteger(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 1) throw ((sfErrorP012) => new SfProjectCopyError("/source_14ae2f3347e1f2f223c1c489", `${sfErrorP012} 必须是正整数。`, {p0: sfErrorP012}))(sfCopyParameter(label))
  return Number(value)
}

function reviewSkillId(domain: MasterCandidateReviewDomainV1) {
  return domain === 'world-origin' ? 'world-origin.review' as const : 'inspiration.review' as const
}

export function masterCandidateReviewStepIdV1(taskId: string, attempt: number): string {
  return `master:${taskId}:semantic-review:${positiveInteger(attempt, new SfProjectCopyText("/source_064294913c93b8af57a1503b",'review attempt'))}`
}

function issueCodesFor(domain: MasterCandidateReviewDomainV1): readonly string[] {
  return domain === 'world-origin'
    ? WORLD_ORIGIN_REVIEW_ISSUE_CODES_V1
    : INSPIRATION_REVIEW_ISSUE_CODES_V1
}

function reviewSegments(assembled: AssembleContextResult): Array<{ key: string; content: string }> {
  return assembled.included.flatMap((key, index) => {
    const content = assembled.segments[index]?.content?.trim()
    return content ? [{ key, content }] : []
  })
}

function formatReviewContext(assembled: AssembleContextResult, copy: ReturnType<typeof getProjectCopy>): string {
  const segments = reviewSegments(assembled)
  return segments.length
    ? segments.map(segment => `【${segment.key}】\n${segment.content}`).join('\n\n')
    : copy.text('/source_7311f00846e9d97d6962d5da')
}

function domainRubric(domain: MasterCandidateReviewDomainV1, copy: ReturnType<typeof getProjectCopy>): string {
  return domain === 'world-origin'
    ? [
        copy.text('/source_a9a92900a0069ad2ff915d98'),
        copy.text('/source_b458198f8d8731643732711d'),
      ].join('\n')
    : [
        copy.text('/source_0fee003ea750ee916379117e'),
        copy.text('/source_460d961da5b8a2f2a3565728'),
      ].join('\n')
}

export function buildMasterCandidateSemanticReviewPromptV1(input: {
  domain: MasterCandidateReviewDomainV1
  authorRequest: string
  candidateText: string
  assembled: AssembleContextResult
  locale?: LangCode
}): ChatMessage[] {
  const copy = getProjectCopy(input.locale)
  const issueCodes = issueCodesFor(input.domain).join('|')
  return [
    {
      role: 'system',
      content: [
        copy.text('/source_6f9d4cadaebf1a69e7af74a8'),
        domainRubric(input.domain, copy),
        copy.text('/source_b7289b08a6109bd019f69206'),
        copy.text('/source_0e245b1e647d26bdd1d7b01e'),
        copy.text('/source_86811104293cd0a934d13fc3'),
        copy.text('/source_01f082feabd1aa727e87f8f3'),
        copy.text('/source_9292b643a70aad3dd8f1830c', { p0: issueCodes }),
        copy.text('/source_fec04a76f024b9948484e0d4'),
      ].join('\n'),
    },
    {
      role: 'user',
      content: [
        copy.text('/source_2ced46db98b7290b08e43960', { p0: input.authorRequest.trim() }),
        copy.text('/source_c191c5c8329edeb30a0aac2b', { p0: input.candidateText }),
        copy.text('/source_bf637f48a8f4b2113b889387', { p0: formatReviewContext(input.assembled, copy) }),
      ].join('\n\n'),
    },
  ]
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(raw)?.[1] ?? raw
  const start = fenced.indexOf('{')
  const end = fenced.lastIndexOf('}')
  if (start < 0 || end <= start) throw new SfProjectCopyError("/source_0d9c9bea1df83deea052849a", '候选语义终验没有返回 JSON 对象。')
  const parsed = JSON.parse(fenced.slice(start, end + 1)) as unknown
  if (!isRecord(parsed)) throw new SfProjectCopyError("/source_04c3e5bda2cc66b959219a46", '候选语义终验返回值不是对象。')
  return parsed
}

function parseFindings(input: {
  value: unknown
  domain: MasterCandidateReviewDomainV1
  candidateText: string
  assembled: AssembleContextResult
}): MasterCandidateSemanticReviewFindingV1[] {
  if (!Array.isArray(input.value)) {
    throw new SfProjectCopyError("/source_bf8231224e86d1819bf60468", '候选语义终验 findings 必须是数组。')
  }
  const allowedCodes = new Set(issueCodesFor(input.domain))
  const sourceByKey = new Map(reviewSegments(input.assembled).map(segment => [segment.key, segment.content]))
  const seen = new Set<string>()
  return input.value.map((item, index) => {
    if (!isRecord(item)) throw ((sfErrorP011) => new SfProjectCopyError("/source_dd167a4cf39706e5532fd622", `候选语义终验 findings[${sfErrorP011}] 不是对象。`, {p0: sfErrorP011}))(`${(index)}`)
    assertExactKeys(
      item,
      ['code', 'severity', 'message', 'candidateQuote', 'sourceKey', 'sourceQuote'],
      ((sfDetailP0)=>new SfProjectCopyText("/source_45a6aa7efe5c955c309d5b81",`候选语义终验 findings[${sfDetailP0}]`,{p0:sfDetailP0}))(sfCopyParameter(index)),
    )
    const code = nonEmptyString(item.code, `findings[${index}].code`, 80)
    if (!allowedCodes.has(code)) throw ((sfErrorP010) => new SfProjectCopyError("/source_de7f573335465be852f2d585", `候选语义终验使用了未登记问题码 ${sfErrorP010}。`, {p0: sfErrorP010}))(`${(code)}`)
    if (!['blocking', 'warning', 'uncertain'].includes(String(item.severity))) {
      throw ((sfErrorP09) => new SfProjectCopyError("/source_4ad5502bcbe4955727b95553", `候选语义终验 findings[${sfErrorP09}].severity 无效。`, {p0: sfErrorP09}))(`${(index)}`)
    }
    const severity = item.severity as MasterCandidateSemanticReviewSeverityV1
    const message = nonEmptyString(item.message, `findings[${index}].message`, 500)
    const candidateQuote = nonEmptyString(item.candidateQuote, `findings[${index}].candidateQuote`, 600)
    if (!input.candidateText.includes(candidateQuote)) {
      throw ((sfErrorP08) => new SfProjectCopyError("/source_c01837f431822b7537be4afa", `候选语义终验 findings[${sfErrorP08}] 的候选引文无法逐字定位。`, {p0: sfErrorP08}))(`${(index)}`)
    }
    const sourceKey = item.sourceKey === null
      ? null
      : nonEmptyString(item.sourceKey, `findings[${index}].sourceKey`, 100)
    const sourceQuote = item.sourceQuote === null
      ? null
      : nonEmptyString(item.sourceQuote, `findings[${index}].sourceQuote`, 600)
    if ((sourceKey === null) !== (sourceQuote === null)) {
      throw ((sfErrorP07) => new SfProjectCopyError("/source_085ea84562ed45d216f3e1f7", `候选语义终验 findings[${sfErrorP07}] 的来源 key 与引文必须同时存在或同时为空。`, {p0: sfErrorP07}))(`${(index)}`)
    }
    if (sourceKey !== null && !sourceByKey.get(sourceKey)?.includes(sourceQuote!)) {
      throw ((sfErrorP06, sfErrorP1) => new SfProjectCopyError("/source_3aa0d97b136357b3328dd098", `候选语义终验 findings[${sfErrorP06}] 的来源引文无法在 ${sfErrorP1} 逐字定位。`, {p0: sfErrorP06, p1: sfErrorP1}))(`${(index)}`, `${(sourceKey)}`)
    }
    if (severity === 'blocking' && (sourceKey === null || sourceQuote === null)) {
      throw ((sfErrorP05) => new SfProjectCopyError("/source_3659cee660b4789f01a8c7c0", `候选语义终验 findings[${sfErrorP05}] 的 blocking 缺少登记来源逐字证据。`, {p0: sfErrorP05}))(`${(index)}`)
    }
    const fingerprint = [code, severity, candidateQuote, sourceKey ?? '', sourceQuote ?? ''].join('\n')
    if (seen.has(fingerprint)) throw ((sfErrorP04) => new SfProjectCopyError("/source_6f623a3047992852857e91f2", `候选语义终验 findings[${sfErrorP04}] 重复。`, {p0: sfErrorP04}))(`${(index)}`)
    seen.add(fingerprint)
    return { code, severity, message, candidateQuote, sourceKey, sourceQuote }
  })
}

function artifactBody(
  artifact: MasterCandidateSemanticReviewArtifactV1,
): Omit<MasterCandidateSemanticReviewArtifactV1, 'artifactHash'> {
  const { artifactHash: _artifactHash, ...body } = artifact
  return body
}

function parseReviewerIdentity(
  value: unknown,
  domain: MasterCandidateReviewDomainV1,
): MasterCandidateSemanticReviewerIdentityV1 {
  if (!isRecord(value)) throw new SfProjectCopyError("/source_5a3588a046eea65afa6f548d", '候选语义 reviewer 身份无效。')
  assertExactKeys(
    value,
    ['provider', 'model', 'promptVersion', 'executionBinding', 'correlatedJudge'],
    new SfProjectCopyText("/source_18e57f476080132cf2901b08",'候选语义 reviewer'),
  )
  if (value.correlatedJudge !== false) throw new SfProjectCopyError("/source_212a84f9160a52fbd62c7c9d", '候选语义终验不得使用相关 judge。')
  const skill = getAgentSkillV1(reviewSkillId(domain), domain)
  assertAgentSkillExecutionBindingV1(value.executionBinding as any, skill, new SfProjectCopyText('/source_d91866dd9917d9e93f9dab11', '候选语义 reviewer execution binding'))
  const promptVersion = nonEmptyString(value.promptVersion, new SfProjectCopyText("/source_6c96e7b9b909e1b6b2c200f5",'候选语义 reviewer.promptVersion'), 120)
  if (promptVersion !== skill.promptVersion) throw new SfProjectCopyError("/source_92aa32d56bb192302802497d", '候选语义 reviewer Prompt 版本已变化。')
  return {
    provider: nonEmptyString(value.provider, new SfProjectCopyText("/source_ba5134b7ddf36b124b06a62a",'候选语义 reviewer.provider'), 100),
    model: nonEmptyString(value.model, new SfProjectCopyText("/source_d6a7e64e2702fe9ad7d2138c",'候选语义 reviewer.model'), 200),
    promptVersion,
    executionBinding: value.executionBinding as MasterCandidateSemanticReviewerIdentityV1['executionBinding'],
    correlatedJudge: false,
  }
}

export function parseMasterCandidateSemanticReviewArtifactV1(
  value: unknown,
): MasterCandidateSemanticReviewArtifactV1 {
  if (!isRecord(value)) throw new SfProjectCopyError("/source_affe3913b49f1149822ff4f5", '候选语义终验 artifact 无效。')
  assertExactKeys(value, [
    'version',
    'type',
    'taskId',
    'domain',
    'runGeneration',
    'candidateStepId',
    'reviewStepId',
    'attempt',
    'candidateTextHash',
    'generationContextManifestHash',
    'reviewContextManifestHash',
    'reviewResponseHash',
    'reviewer',
    'verdict',
    'findings',
    'createdAt',
    'artifactHash',
  ], new SfProjectCopyText("/source_73a87da52b496bf4f02765fc",'候选语义终验 artifact'))
  if (value.version !== 1 || value.type !== MASTER_CANDIDATE_SEMANTIC_REVIEW_TYPE_V1) {
    throw new SfProjectCopyError("/source_36d5abb9cee8d8c1be064833", '候选语义终验 artifact 版本或类型无效。')
  }
  if (!MASTER_CANDIDATE_REVIEW_DOMAINS_V1.includes(value.domain as MasterCandidateReviewDomainV1)) {
    throw new SfProjectCopyError("/source_6f05e7655421fcfc611af40f", '候选语义终验 artifact 领域无效。')
  }
  const domain = value.domain as MasterCandidateReviewDomainV1
  if (!['pass', 'block'].includes(String(value.verdict))) throw new SfProjectCopyError("/source_434b8e4ea0a7ad5d01610a93", '候选语义终验 verdict 无效。')
  if (!Array.isArray(value.findings)) throw new SfProjectCopyError("/source_1151f3cdb58e7343ab9c7c5f", '候选语义终验 findings 无效。')
  const findings = value.findings.map((finding, index) => {
    if (!isRecord(finding)) throw ((sfErrorP03) => new SfProjectCopyError("/source_215dfb3b6782c20d063f43ce", `候选语义终验 artifact.findings[${sfErrorP03}] 无效。`, {p0: sfErrorP03}))(`${(index)}`)
    assertExactKeys(
      finding,
      ['code', 'severity', 'message', 'candidateQuote', 'sourceKey', 'sourceQuote'],
      ((sfDetailP02)=>new SfProjectCopyText("/source_fa0cc1160f44dfaf77f17552",`候选语义终验 artifact.findings[${sfDetailP02}]`,{p0:sfDetailP02}))(sfCopyParameter(index)),
    )
    const code = nonEmptyString(finding.code, `artifact.findings[${index}].code`, 80)
    if (!issueCodesFor(domain).includes(code)) throw ((sfErrorP02) => new SfProjectCopyError("/source_d71f7fcda6faa48e9f3c2e8e", `候选语义终验 artifact 问题码无效：${sfErrorP02}`, {p0: sfErrorP02}))(`${(code)}`)
    if (!['blocking', 'warning', 'uncertain'].includes(String(finding.severity))) {
      throw ((sfErrorP0) => new SfProjectCopyError("/source_cc2b2eea04221036c592e6fe", `候选语义终验 artifact.findings[${sfErrorP0}].severity 无效。`, {p0: sfErrorP0}))(`${(index)}`)
    }
    return {
      code,
      severity: finding.severity as MasterCandidateSemanticReviewSeverityV1,
      message: nonEmptyString(finding.message, `artifact.findings[${index}].message`, 500),
      candidateQuote: nonEmptyString(finding.candidateQuote, `artifact.findings[${index}].candidateQuote`, 600),
      sourceKey: finding.sourceKey === null
        ? null
        : nonEmptyString(finding.sourceKey, `artifact.findings[${index}].sourceKey`, 100),
      sourceQuote: finding.sourceQuote === null
        ? null
        : nonEmptyString(finding.sourceQuote, `artifact.findings[${index}].sourceQuote`, 600),
    }
  })
  const blocking = findings.some(finding => finding.severity === 'blocking')
  if ((value.verdict === 'block') !== blocking) throw new SfProjectCopyError("/source_7f3615212d1e0cde6c3eb232", '候选语义终验 verdict 与 blocking findings 不一致。')
  const attempt = positiveInteger(value.attempt, new SfProjectCopyText("/source_83a4ccdc612af74df8e79dde",'候选语义终验 attempt'))
  const taskId = nonEmptyString(value.taskId, new SfProjectCopyText("/source_53327df65c195b3302ebb608",'候选语义终验 taskId'), 80)
  const reviewStepId = nonEmptyString(value.reviewStepId, new SfProjectCopyText("/source_3267f92fb81c326a6a99e8e7",'候选语义终验 reviewStepId'), 180)
  if (reviewStepId !== masterCandidateReviewStepIdV1(taskId, attempt)) {
    throw new SfProjectCopyError("/source_3235c3ee96706a21d2cb5b1b", '候选语义终验 reviewStepId 与任务/attempt 不一致。')
  }
  return {
    version: 1,
    type: MASTER_CANDIDATE_SEMANTIC_REVIEW_TYPE_V1,
    taskId,
    domain,
    runGeneration: positiveInteger(value.runGeneration, new SfProjectCopyText("/source_381960f94d03396b061c81d9",'候选语义终验 runGeneration')),
    candidateStepId: nonEmptyString(value.candidateStepId, new SfProjectCopyText("/source_46148347e05bfbf207b17ecd",'候选语义终验 candidateStepId'), 160),
    reviewStepId,
    attempt,
    candidateTextHash: hashString(value.candidateTextHash, new SfProjectCopyText("/source_2f01804d989fc08c99667eef",'候选语义终验 candidateTextHash')),
    generationContextManifestHash: hashString(
      value.generationContextManifestHash,
      new SfProjectCopyText("/source_cd5a87768298e19f8b2c6197",'候选语义终验 generationContextManifestHash'),
    ),
    reviewContextManifestHash: hashString(
      value.reviewContextManifestHash,
      new SfProjectCopyText("/source_e8c94df833066c2737721de6",'候选语义终验 reviewContextManifestHash'),
    ),
    reviewResponseHash: hashString(value.reviewResponseHash, new SfProjectCopyText("/source_b73714fb0c4f565a7addea83",'候选语义终验 reviewResponseHash')),
    reviewer: parseReviewerIdentity(value.reviewer, domain),
    verdict: value.verdict as 'pass' | 'block',
    findings,
    createdAt: positiveInteger(value.createdAt, new SfProjectCopyText("/source_f469e951640c0251e2dfa861",'候选语义终验 createdAt')),
    artifactHash: hashString(value.artifactHash, new SfProjectCopyText("/source_e5f330edc848f3ee0bfe769c",'候选语义终验 artifactHash')),
  }
}

export async function verifyMasterCandidateSemanticReviewArtifactV1(input: {
  artifact: MasterCandidateSemanticReviewArtifactV1
  candidateText?: string
  generator?: MasterCandidateModelIdentityV1
}): Promise<boolean> {
  try {
    const artifact = parseMasterCandidateSemanticReviewArtifactV1(input.artifact)
    if (await hashCanonicalValue(artifactBody(artifact)) !== artifact.artifactHash) return false
    if (input.candidateText !== undefined
      && await hashCanonicalValue(input.candidateText) !== artifact.candidateTextHash) return false
    if (input.generator
      && input.generator.provider === artifact.reviewer.provider
      && input.generator.model === artifact.reviewer.model) return false
    return true
  } catch {
    return false
  }
}

export async function createMasterCandidateSemanticReviewArtifactV1(input: {
  raw: string
  taskId: string
  domain: MasterCandidateReviewDomainV1
  runGeneration: number
  candidateStepId: string
  reviewStepId: string
  attempt: number
  candidateText: string
  generationContextManifestHash: string
  reviewContextManifestHash: string
  assembled: AssembleContextResult
  reviewer: MasterCandidateSemanticReviewerIdentityV1
  createdAt: number
}): Promise<MasterCandidateSemanticReviewArtifactV1> {
  const parsed = parseJsonObject(input.raw)
  assertExactKeys(parsed, ['verdict', 'findings'], new SfProjectCopyText("/source_b4b35aa4d4652030e1b07fe3",'候选语义终验响应'))
  if (!['pass', 'block'].includes(String(parsed.verdict))) throw new SfProjectCopyError("/source_434b8e4ea0a7ad5d01610a93", '候选语义终验 verdict 无效。')
  const findings = parseFindings({
    value: parsed.findings,
    domain: input.domain,
    candidateText: input.candidateText,
    assembled: input.assembled,
  })
  const blocking = findings.some(finding => finding.severity === 'blocking')
  if ((parsed.verdict === 'block') !== blocking) {
    throw new SfProjectCopyError("/source_7f3615212d1e0cde6c3eb232", '候选语义终验 verdict 与 blocking findings 不一致。')
  }
  const body: Omit<MasterCandidateSemanticReviewArtifactV1, 'artifactHash'> = {
    version: 1,
    type: MASTER_CANDIDATE_SEMANTIC_REVIEW_TYPE_V1,
    taskId: input.taskId,
    domain: input.domain,
    runGeneration: input.runGeneration,
    candidateStepId: input.candidateStepId,
    reviewStepId: input.reviewStepId,
    attempt: input.attempt,
    candidateTextHash: await hashCanonicalValue(input.candidateText),
    generationContextManifestHash: input.generationContextManifestHash,
    reviewContextManifestHash: input.reviewContextManifestHash,
    reviewResponseHash: await hashCanonicalValue(input.raw),
    reviewer: input.reviewer,
    verdict: parsed.verdict as 'pass' | 'block',
    findings,
    createdAt: input.createdAt,
  }
  return { ...body, artifactHash: await hashCanonicalValue(body) }
}

function resolvedReviewerConfig(): AIConfig {
  return resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: MASTER_CANDIDATE_REVIEW_CATEGORY_V1 },
  ).config
}

export async function runMasterCandidateSemanticReviewV1(input: {
  scope: AgentRunOwnerScopeV1
  worldGroupId: number | null
  runId: number
  runGeneration: number
  taskId: string
  candidateStepId: string
  attempt: number
  domain: MasterCandidateReviewDomainV1
  authorRequest: string
  candidateText: string
  generationContextManifestHash: string
  generator: MasterCandidateModelIdentityV1
  selectedFragmentIds?: string[]
  inspirationMode?: import('../types/inspiration-workspace').InspirationResultMode
  budget: AgentTeamBudgetTracker
  reviewerConfig: AIConfig
  review: (messages: ChatMessage[]) => Promise<string>
  contextProfile?: AgentContextProfile
  signal?: AbortSignal
  onCall?: (event: {
    state: 'requested' | 'responded'
    reviewStepId: string
    contextManifest: Awaited<ReturnType<typeof createContextManifestFromAssemblyV1>>
    messages?: ChatMessage[]
    output?: string
    estimatedInputTokens: number
    reservedOutputTokens: number
  }) => Promise<void>
  now?: () => number
}): Promise<MasterCandidateSemanticReviewResultV1> {
  if (
    input.generator.provider === input.reviewerConfig.provider
    && input.generator.model === input.reviewerConfig.model
  ) throw new SfProjectCopyError("/source_9cf905dd8cc65de8f4dfc8c9", '候选语义终验必须使用与生成器不同的 provider/model。')
  const skill = getAgentSkillV1(reviewSkillId(input.domain), input.domain)
  const sourceKeys = resolveAgentSkillContextSourceKeysV1(skill)
  const profile = input.contextProfile
    ?? useAIConfigStore.getState().agentContextProfiles[skill.contextTaskKind]
  const policy = resolveAgentContextPolicy(skill.contextTaskKind, profile)
  if (!isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError("/source_4a5609b38879c29f8486a778", 'World 历史固定任务不使用作品语义复核。')
  const locale = getLang()
  const assembled = await assembleContext({
    locale,
    projectId: input.scope.projectId,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    sourceKeys,
    modelConfig: input.reviewerConfig, provider: input.reviewerConfig.provider,
    model: input.reviewerConfig.model,
    inputBudgetMaxTokens: requireFixedBudgetValueV1(policy.maxInputTokens),
    sourceBudgetScale: policy.sourceBudgetScale,
    inspirationFragmentIds: input.selectedFragmentIds,
    inspirationMode: input.inspirationMode,
  })
  const reviewStepId = masterCandidateReviewStepIdV1(input.taskId, input.attempt)
  const contextManifest = await createContextManifestFromAssemblyV1({
    runId: input.runId,
    stepId: reviewStepId,
    attempt: 1,
    projectId: input.scope.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: sourceKeys,
    assembled,
    readerVersion: `${skill.promptVersion}-context-v1`,
  })
  const messages = buildMasterCandidateSemanticReviewPromptV1({
    locale,
    domain: input.domain,
    authorRequest: input.authorRequest,
    candidateText: input.candidateText,
    assembled,
  })
  const reservation = input.budget.reserveCall({
    label: `${getAgentSkillLabelV1(skill, locale)} · ${input.taskId}`,
    messages,
    maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
  })
  let settled = false
  let raw: string
  try {
    await input.onCall?.({
      state: 'requested',
      reviewStepId,
      contextManifest,
      messages,
      estimatedInputTokens: reservation.estimatedInputTokens,
      reservedOutputTokens: reservation.reservedOutputTokens,
    })
    raw = await input.review(messages)
    input.budget.settleCall(reservation, raw)
    settled = true
    await input.onCall?.({
      state: 'responded',
      reviewStepId,
      contextManifest,
      output: raw,
      estimatedInputTokens: reservation.estimatedInputTokens,
      reservedOutputTokens: reservation.reservedOutputTokens,
    })
  } catch (error) {
    if (!settled) input.budget.settleFailedCall(reservation)
    throw error
  }
  const reviewer: MasterCandidateSemanticReviewerIdentityV1 = {
    provider: input.reviewerConfig.provider,
    model: input.reviewerConfig.model,
    promptVersion: skill.promptVersion,
    executionBinding: createAgentSkillExecutionBindingV1(skill),
    correlatedJudge: false,
  }
  const artifact = await createMasterCandidateSemanticReviewArtifactV1({
    raw,
    taskId: input.taskId,
    domain: input.domain,
    runGeneration: input.runGeneration,
    candidateStepId: input.candidateStepId,
    reviewStepId,
    attempt: input.attempt,
    candidateText: input.candidateText,
    generationContextManifestHash: input.generationContextManifestHash,
    reviewContextManifestHash: contextManifest.manifestHash,
    assembled,
    reviewer,
    createdAt: (input.now ?? Date.now)(),
  })
  return { artifact, assembled, contextManifest, messages }
}

export function runMasterCandidateSemanticReviewWithClientV1(
  input: Omit<Parameters<typeof runMasterCandidateSemanticReviewV1>[0], 'reviewerConfig' | 'review'>,
): Promise<MasterCandidateSemanticReviewResultV1> {
  const reviewerConfig = resolvedReviewerConfig()
  return runMasterCandidateSemanticReviewV1({
    ...input,
    reviewerConfig,
    review: messages => chat(messages, reviewerConfig, {
      category: MASTER_CANDIDATE_REVIEW_CATEGORY_V1,
      projectId: input.scope.projectId,
      configOverrides: { maxTokens: 0, temperature: 0 },
      contextOverflowPolicy: 'reject',
    }, input.signal),
  })
}

export function estimateMasterCandidateSemanticReviewInputTokensV1(
  messages: readonly ChatMessage[],
): number {
  return messages.reduce((sum, message) => sum + estimateTokens(message.content), 0)
}
