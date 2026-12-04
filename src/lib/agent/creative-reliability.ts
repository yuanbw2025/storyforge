import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
export const CREATIVE_ARTIFACT_STATUSES = [
  'ready',
  'usable-with-warnings',
  'manual-repair',
  'blocked',
] as const

export type CreativeArtifactStatusV1 = typeof CREATIVE_ARTIFACT_STATUSES[number]

export const CREATIVE_QUALITY_MODES = ['economy', 'balanced', 'refine'] as const
export type CreativeQualityModeV1 = typeof CREATIVE_QUALITY_MODES[number]

export interface CreativeQualityPolicyV1 {
  version: 1
  mode: CreativeQualityModeV1
  maxAutomaticCallsPerArtifact: 1 | 2
  allowAutomaticRepair: boolean
  allowAutomaticSemanticReview: false
}

export function sanitizeCreativeQualityModeV1(value: unknown): CreativeQualityModeV1 {
  return CREATIVE_QUALITY_MODES.includes(value as CreativeQualityModeV1)
    ? value as CreativeQualityModeV1
    : 'balanced'
}

export function resolveCreativeQualityPolicyV1(mode: CreativeQualityModeV1): CreativeQualityPolicyV1 {
  return {
    version: 1,
    mode,
    maxAutomaticCallsPerArtifact: mode === 'economy' ? 1 : 2,
    allowAutomaticRepair: mode !== 'economy',
    allowAutomaticSemanticReview: false,
  }
}

export const CREATIVE_ISSUE_SEVERITIES = ['info', 'warning', 'error'] as const
export type CreativeArtifactIssueSeverityV1 = typeof CREATIVE_ISSUE_SEVERITIES[number]

export const CREATIVE_ISSUE_DISPOSITIONS = ['advisory', 'repairable', 'blocking'] as const
export type CreativeArtifactIssueDispositionV1 = typeof CREATIVE_ISSUE_DISPOSITIONS[number]

export const CREATIVE_ISSUE_ACTIONS = ['none', 'edit', 'repair-once', 'remove', 'replan'] as const
export type CreativeArtifactIssueActionV1 = typeof CREATIVE_ISSUE_ACTIONS[number]

export interface CreativeArtifactIssueV1 {
  version: 1
  code: string
  severity: CreativeArtifactIssueSeverityV1
  disposition: CreativeArtifactIssueDispositionV1
  path: string
  message: string
  suggestedAction: CreativeArtifactIssueActionV1
  evidenceRefs: string[]
  deterministic: boolean
}

export interface CreativeArtifactFragmentV1 {
  version: 1
  id: string
  path: string
  text: string
  status: 'valid' | 'rejected'
  issueCodes: string[]
}

export interface CreativeAssumptionV1 {
  version: 1
  id: string
  text: string
  derivedFrom: string[]
  confidence: 'low' | 'medium' | 'high'
  conflictsWith: string[]
  status: 'provisional' | 'author-confirmed' | 'rejected'
}

export interface CreativeCallEvidenceV1 {
  version: 1
  callIndex: 1 | 2
  purpose: 'generate' | 'repair' | 'author-review'
  status: 'succeeded' | 'failed' | 'unknown'
  provider: string
  model: string
  usageSource: 'provider' | 'estimated' | 'unknown'
  inputTokens: number | null
  outputTokens: number | null
  totalTokens: number | null
  latencyMs: number | null
  estimatedCostUsd: number | null
  outputHash: string | null
}

export interface CreativeRepairEvidenceV1 {
  version: 1
  sourceTextHash: string
  targetIssueCodes: string[]
  callIndex: 2
  result: 'repaired' | 'partial' | 'failed'
}

export interface CreativeArtifactV1 {
  version: 1
  policyVersion: 'creative-reliability-v1'
  status: CreativeArtifactStatusV1
  qualityMode: CreativeQualityModeV1
  originalText: string
  editableText: string
  validFragments: CreativeArtifactFragmentV1[]
  rejectedFragments: CreativeArtifactFragmentV1[]
  issues: CreativeArtifactIssueV1[]
  assumptions: CreativeAssumptionV1[]
  canonEvidenceRefs: string[]
  callEvidence: CreativeCallEvidenceV1[]
  repair: CreativeRepairEvidenceV1 | null
}

function fail(message: string): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_9df40e1d86da4a073c9d7251", `创作产物合同无效：${sfErrorP0}`, {p0: sfErrorP0}))(`${(message)}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string): void {
  const actual = Object.keys(value)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    fail(`${label} 字段必须严格为 ${keys.join('、')}`)
  }
}

function readString(value: unknown, label: string, max = 2_000, allowEmpty = false): string {
  if (typeof value !== 'string') fail(`${label} 必须是字符串`)
  const normalized = allowEmpty ? value : value.trim()
  if (!allowEmpty && !normalized) fail(`${label} 不能为空`)
  if (normalized.length > max) fail(`${label} 超过 ${max} 字符`)
  return normalized
}

function readArtifactContent(value: unknown, label: string): string {
  if (typeof value !== 'string') fail(`${label} 必须是字符串`)
  return value
}

function readEnum<T extends string | number>(value: unknown, values: readonly T[], label: string): T {
  if (!values.includes(value as T)) fail(`${label} 不在允许范围内`)
  return value as T
}

function readStringArray(value: unknown, label: string): string[] {
  // Keep every retained reference; validate its identity and uniqueness rather
  // than imposing a quota on the source material or review findings.
  if (!Array.isArray(value)) fail(`${label} 必须是数组`)
  const result = value.map((item, index) => readString(item, `${label}[${index}]`, 500))
  if (new Set(result).size !== result.length) fail(`${label} 不能包含重复项`)
  return result
}

function readNullableInteger(value: unknown, label: string): number | null {
  if (value === null) return null
  if (!Number.isInteger(value) || (value as number) < 0) fail(`${label} 必须是非负整数或 null`)
  return value as number
}

function readNullableNumber(value: unknown, label: string): number | null {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    fail(`${label} 必须是非负有限数字或 null`)
  }
  return value
}

function readHash(value: unknown, label: string, nullable = false): string | null {
  if (nullable && value === null) return null
  const hash = readString(value, label, 64)
  if (!/^[a-f0-9]{64}$/i.test(hash)) fail(`${label} 必须是 SHA-256`)
  return hash.toLowerCase()
}

function parseIssue(value: unknown, index: number): CreativeArtifactIssueV1 {
  if (!isRecord(value)) fail(`issues[${index}] 必须是对象`)
  exactKeys(value, [
    'version', 'code', 'severity', 'disposition', 'path', 'message',
    'suggestedAction', 'evidenceRefs', 'deterministic',
  ], `issues[${index}]`)
  if (value.version !== 1) fail(`issues[${index}].version 不支持`)
  if (typeof value.deterministic !== 'boolean') fail(`issues[${index}].deterministic 必须是布尔值`)
  return {
    version: 1,
    code: readString(value.code, `issues[${index}].code`, 120),
    severity: readEnum(value.severity, CREATIVE_ISSUE_SEVERITIES, `issues[${index}].severity`),
    disposition: readEnum(value.disposition, CREATIVE_ISSUE_DISPOSITIONS, `issues[${index}].disposition`),
    path: readString(value.path, `issues[${index}].path`, 500),
    message: readString(value.message, `issues[${index}].message`, Number.POSITIVE_INFINITY),
    suggestedAction: readEnum(value.suggestedAction, CREATIVE_ISSUE_ACTIONS, `issues[${index}].suggestedAction`),
    evidenceRefs: readStringArray(value.evidenceRefs, `issues[${index}].evidenceRefs`),
    deterministic: value.deterministic,
  }
}

function parseFragment(value: unknown, index: number, label: string): CreativeArtifactFragmentV1 {
  if (!isRecord(value)) fail(`${label}[${index}] 必须是对象`)
  exactKeys(value, ['version', 'id', 'path', 'text', 'status', 'issueCodes'], `${label}[${index}]`)
  if (value.version !== 1) fail(`${label}[${index}].version 不支持`)
  return {
    version: 1,
    id: readString(value.id, `${label}[${index}].id`, 120),
    path: readString(value.path, `${label}[${index}].path`, 500),
    text: readArtifactContent(value.text, `${label}[${index}].text`),
    status: readEnum(value.status, ['valid', 'rejected'] as const, `${label}[${index}].status`),
    issueCodes: readStringArray(value.issueCodes, `${label}[${index}].issueCodes`),
  }
}

export function parseCreativeAssumptionV1(value: unknown, index = 0): CreativeAssumptionV1 {
  if (!isRecord(value)) fail(`assumptions[${index}] 必须是对象`)
  exactKeys(value, [
    'version', 'id', 'text', 'derivedFrom', 'confidence', 'conflictsWith', 'status',
  ], `assumptions[${index}]`)
  if (value.version !== 1) fail(`assumptions[${index}].version 不支持`)
  return {
    version: 1,
    id: readString(value.id, `assumptions[${index}].id`, 120),
    text: readString(value.text, `assumptions[${index}].text`, Number.POSITIVE_INFINITY),
    derivedFrom: readStringArray(value.derivedFrom, `assumptions[${index}].derivedFrom`),
    confidence: readEnum(value.confidence, ['low', 'medium', 'high'] as const, `assumptions[${index}].confidence`),
    conflictsWith: readStringArray(value.conflictsWith, `assumptions[${index}].conflictsWith`),
    status: readEnum(
      value.status,
      ['provisional', 'author-confirmed', 'rejected'] as const,
      `assumptions[${index}].status`,
    ),
  }
}

function parseCallEvidence(value: unknown, index: number): CreativeCallEvidenceV1 {
  if (!isRecord(value)) fail(`callEvidence[${index}] 必须是对象`)
  exactKeys(value, [
    'version', 'callIndex', 'purpose', 'status', 'provider', 'model', 'usageSource',
    'inputTokens', 'outputTokens', 'totalTokens', 'latencyMs', 'estimatedCostUsd', 'outputHash',
  ], `callEvidence[${index}]`)
  if (value.version !== 1) fail(`callEvidence[${index}].version 不支持`)
  const callIndex = readEnum(value.callIndex, [1, 2] as const, `callEvidence[${index}].callIndex`)
  const usageSource = readEnum(
    value.usageSource,
    ['provider', 'estimated', 'unknown'] as const,
    `callEvidence[${index}].usageSource`,
  )
  const inputTokens = readNullableInteger(value.inputTokens, `callEvidence[${index}].inputTokens`)
  const outputTokens = readNullableInteger(value.outputTokens, `callEvidence[${index}].outputTokens`)
  const totalTokens = readNullableInteger(value.totalTokens, `callEvidence[${index}].totalTokens`)
  if (usageSource === 'unknown' && [inputTokens, outputTokens, totalTokens].some(item => item !== null)) {
    fail(`callEvidence[${index}] usageSource=unknown 时 token 必须为 null`)
  }
  if (inputTokens !== null && outputTokens !== null && totalTokens !== inputTokens + outputTokens) {
    fail(`callEvidence[${index}].totalTokens 与输入输出之和不一致`)
  }
  return {
    version: 1,
    callIndex,
    purpose: readEnum(
      value.purpose,
      ['generate', 'repair', 'author-review'] as const,
      `callEvidence[${index}].purpose`,
    ),
    status: readEnum(
      value.status,
      ['succeeded', 'failed', 'unknown'] as const,
      `callEvidence[${index}].status`,
    ),
    provider: readString(value.provider, `callEvidence[${index}].provider`, 120),
    model: readString(value.model, `callEvidence[${index}].model`, 240),
    usageSource,
    inputTokens,
    outputTokens,
    totalTokens,
    latencyMs: readNullableInteger(value.latencyMs, `callEvidence[${index}].latencyMs`),
    estimatedCostUsd: readNullableNumber(value.estimatedCostUsd, `callEvidence[${index}].estimatedCostUsd`),
    outputHash: readHash(value.outputHash, `callEvidence[${index}].outputHash`, true),
  }
}

function parseRepair(value: unknown): CreativeRepairEvidenceV1 | null {
  if (value === null) return null
  if (!isRecord(value)) fail('repair 必须是对象或 null')
  exactKeys(value, ['version', 'sourceTextHash', 'targetIssueCodes', 'callIndex', 'result'], 'repair')
  if (value.version !== 1 || value.callIndex !== 2) fail('repair 版本或 callIndex 无效')
  return {
    version: 1,
    sourceTextHash: readHash(value.sourceTextHash, 'repair.sourceTextHash')!,
    targetIssueCodes: readStringArray(value.targetIssueCodes, 'repair.targetIssueCodes'),
    callIndex: 2,
    result: readEnum(value.result, ['repaired', 'partial', 'failed'] as const, 'repair.result'),
  }
}

function assertUniqueBy<T>(values: readonly T[], key: (value: T) => string, label: string): void {
  const keys = values.map(key)
  if (new Set(keys).size !== keys.length) fail(`${label} 包含重复身份`)
}

function assertArtifactStatus(status: CreativeArtifactStatusV1, issues: readonly CreativeArtifactIssueV1[]): void {
  const hasBlocking = issues.some(issue => issue.disposition === 'blocking')
  if (status === 'ready' && issues.length > 0) fail('ready 不能携带问题')
  if (status === 'usable-with-warnings' && (issues.length === 0 || hasBlocking)) {
    fail('usable-with-warnings 必须有非阻断问题且不能有 blocking')
  }
  if (status === 'manual-repair' && (issues.length === 0 || hasBlocking)) {
    fail('manual-repair 必须有非阻断可修问题且不能有 blocking')
  }
  if (status === 'blocked' && !hasBlocking) fail('blocked 必须有 blocking 问题')
}

export function parseCreativeArtifactV1(value: unknown): CreativeArtifactV1 {
  if (!isRecord(value)) fail('根必须是对象')
  exactKeys(value, [
    'version', 'policyVersion', 'status', 'qualityMode', 'originalText', 'editableText',
    'validFragments', 'rejectedFragments', 'issues', 'assumptions', 'canonEvidenceRefs',
    'callEvidence', 'repair',
  ], '根')
  if (value.version !== 1 || value.policyVersion !== 'creative-reliability-v1') {
    fail('version 或 policyVersion 不支持')
  }
  if (!Array.isArray(value.issues)) fail('issues 必须是数组')
  if (!Array.isArray(value.validFragments)) {
    fail('validFragments 数量无效')
  }
  if (!Array.isArray(value.rejectedFragments)) {
    fail('rejectedFragments 数量无效')
  }
  if (!Array.isArray(value.assumptions)) {
    fail('assumptions 数量无效')
  }
  if (!Array.isArray(value.callEvidence) || value.callEvidence.length < 1 || value.callEvidence.length > 2) {
    fail('callEvidence 必须包含 1-2 次物理模型调用')
  }

  const status = readEnum(value.status, CREATIVE_ARTIFACT_STATUSES, 'status')
  const issues = value.issues.map(parseIssue)
  const validFragments = value.validFragments.map((item, index) => parseFragment(item, index, 'validFragments'))
  const rejectedFragments = value.rejectedFragments.map((item, index) => parseFragment(item, index, 'rejectedFragments'))
  const assumptions = value.assumptions.map(parseCreativeAssumptionV1)
  const callEvidence = value.callEvidence.map(parseCallEvidence)
  const repair = parseRepair(value.repair)

  if (validFragments.some(fragment => fragment.status !== 'valid')) fail('validFragments 只能包含 valid 片段')
  if (rejectedFragments.some(fragment => fragment.status !== 'rejected')) fail('rejectedFragments 只能包含 rejected 片段')
  assertUniqueBy([...validFragments, ...rejectedFragments], fragment => fragment.id, '全部 fragments')
  assertUniqueBy(assumptions, assumption => assumption.id, 'assumptions')
  assertUniqueBy(callEvidence, call => String(call.callIndex), 'callEvidence')
  callEvidence.forEach((call, index) => {
    if (call.callIndex !== index + 1) fail('callEvidence 必须从 1 开始连续排列')
    if (call.callIndex === 1 && call.purpose !== 'generate') fail('第一次调用必须是 generate')
    if (call.callIndex === 2 && call.purpose === 'generate') fail('第二次调用不能再次标记为 generate')
  })
  if ((repair === null) !== (callEvidence.length === 1)) fail('repair 必须与第二次调用同时存在')
  if (repair && !callEvidence.some(call => call.callIndex === 2 && call.purpose === 'repair')) {
    fail('repair 缺少第二次 repair 调用证据')
  }

  assertArtifactStatus(status, issues)

  return {
    version: 1,
    policyVersion: 'creative-reliability-v1',
    status,
    qualityMode: readEnum(value.qualityMode, CREATIVE_QUALITY_MODES, 'qualityMode'),
    originalText: readArtifactContent(value.originalText, 'originalText'),
    editableText: readArtifactContent(value.editableText, 'editableText'),
    validFragments,
    rejectedFragments,
    issues,
    assumptions,
    canonEvidenceRefs: readStringArray(value.canonEvidenceRefs, 'canonEvidenceRefs'),
    callEvidence,
    repair,
  }
}

export function creativeArtifactCanAdoptV1(artifact: CreativeArtifactV1): boolean {
  return artifact.policyVersion === 'creative-reliability-v1'
    && (artifact.status === 'ready' || artifact.status === 'usable-with-warnings')
}

/** Audio candidates keep exact raw bytes in the existing artifact store.
 * Parsing this descriptor is not PCM validation, listening or adoption authority.
 * Legacy text V1 stays a separate, unchanged wire contract. */
export interface CreativeAudioArtifactV1 {
  schema: 'storyforge.creative-audio-artifact'
  version: 1
  policyVersion: 'creative-audio-reliability-v1'
  modality: 'audio'
  status: CreativeArtifactStatusV1
  evidence: { inputArtifactHash: string; contextManifestHash: string; rawResponseArtifactHash: string }
  audio: { mimeType: 'audio/wav' | 'audio/mpeg' | 'audio/ogg'; contentHash: string; byteLength: number; durationMs: number } | null
  issues: CreativeArtifactIssueV1[]
  /** One durable request can contain several physical inference calls.
   * Product-specific actual usage stays in its original output evidence. */
  requestEvidence: { kind: 'original-audio-request'; provider: string; model: string; outputHash: string; latencyMs: number | null }
  humanListening: 'unproven'
  adoptionAllowed: false
  automaticRetryAllowed: false
}
export function parseCreativeAudioArtifactV1(value: unknown): CreativeAudioArtifactV1 {
  if (!isRecord(value)) fail('音频根必须是对象')
  exactKeys(value, ['schema','version','policyVersion','modality','status','evidence','audio','issues','requestEvidence',
    'humanListening','adoptionAllowed','automaticRetryAllowed'], '音频根')
  if (value.schema !== 'storyforge.creative-audio-artifact' || value.version !== 1 || value.policyVersion !== 'creative-audio-reliability-v1'
    || value.modality !== 'audio' || value.humanListening !== 'unproven' || value.adoptionAllowed !== false || value.automaticRetryAllowed !== false) fail('音频版本或审阅/采用边界无效')
  if (!isRecord(value.evidence)) fail('音频 evidence 必须是对象')
  exactKeys(value.evidence, ['inputArtifactHash','contextManifestHash','rawResponseArtifactHash'], '音频 evidence')
  const evidence = { inputArtifactHash: readHash(value.evidence.inputArtifactHash, 'audio.inputArtifactHash')!,
    contextManifestHash: readHash(value.evidence.contextManifestHash, 'audio.contextManifestHash')!,
    rawResponseArtifactHash: readHash(value.evidence.rawResponseArtifactHash, 'audio.rawResponseArtifactHash')! }
  if (!Array.isArray(value.issues)) fail('音频 issues 必须是数组')
  const issues = value.issues.map(parseIssue), status = readEnum(value.status, CREATIVE_ARTIFACT_STATUSES, 'audio.status')
  assertArtifactStatus(status, issues)
  if (!isRecord(value.requestEvidence)) fail('音频只保留本次原请求，不授予 repair 或重试')
  exactKeys(value.requestEvidence, ['kind','provider','model','outputHash','latencyMs'], '音频原请求')
  const latencyMs = readNullableInteger(value.requestEvidence.latencyMs, 'audio.request.latencyMs')
  if (value.requestEvidence.kind !== 'original-audio-request' || latencyMs !== null && !Number.isSafeInteger(latencyMs)) fail('音频原请求类别或时间无效')
  const requestEvidence: CreativeAudioArtifactV1['requestEvidence'] = { kind: 'original-audio-request',
    provider: readString(value.requestEvidence.provider, 'audio.request.provider', 120), model: readString(value.requestEvidence.model, 'audio.request.model', 240),
    outputHash: readHash(value.requestEvidence.outputHash, 'audio.request.outputHash')!, latencyMs }
  if (requestEvidence.outputHash !== evidence.rawResponseArtifactHash) fail('音频请求与原始响应不一致')
  let audio: CreativeAudioArtifactV1['audio'] = null
  if (value.audio !== null) {
    if (!isRecord(value.audio)) fail('音频描述必须是对象或 null')
    exactKeys(value.audio, ['mimeType','contentHash','byteLength','durationMs'], '音频描述')
    const byteLength = readNullableInteger(value.audio.byteLength, 'audio.byteLength'), durationMs = readNullableInteger(value.audio.durationMs, 'audio.durationMs')
    if (byteLength === null || !Number.isSafeInteger(byteLength) || byteLength < 1 || durationMs === null || !Number.isSafeInteger(durationMs)) fail('音频实际大小/时长无效')
    audio = { mimeType: readEnum(value.audio.mimeType, ['audio/wav','audio/mpeg','audio/ogg'] as const, 'audio.mimeType'),
      contentHash: readHash(value.audio.contentHash, 'audio.contentHash')!, byteLength, durationMs }
  }
  if (status !== 'blocked' && !audio) fail('可审阅音频缺少实际描述')
  return { schema: 'storyforge.creative-audio-artifact', version: 1, policyVersion: 'creative-audio-reliability-v1', modality: 'audio',
    status, evidence, audio, issues, requestEvidence, humanListening: 'unproven', adoptionAllowed: false, automaticRetryAllowed: false }
}

/** Image candidates preserve their own typed descriptor; text V1 remains unchanged. */
export type CreativeArtifact = CreativeArtifactV1 | import('../work-cover/types').WorkCoverImageCandidateV1
