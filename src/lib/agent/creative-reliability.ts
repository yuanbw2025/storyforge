import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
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

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_9df40e1d86da4a073c9d7251", `创作产物合同无效：${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    fail(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_d902f01dcdde05705ed847fb",`${sfDetailP0} 字段必须严格为 ${sfDetailP1}`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(keys.join('、'))))
  }
}

function readString(value: unknown, label: string | SfProjectCopyFragment, max = 2_000, allowEmpty = false): string {
  if (typeof value !== 'string') fail(((sfDetailP02)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP02} 必须是字符串`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  const normalized = allowEmpty ? value : value.trim()
  if (!allowEmpty && !normalized) fail(((sfDetailP03)=>new SfProjectCopyText("/source_887732ec56fb3ab19c2e8ee0",`${sfDetailP03} 不能为空`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  if (normalized.length > max) fail(((sfDetailP04,sfDetailP12)=>new SfProjectCopyText("/source_a692514d7dd3ff4551a5ca85",`${sfDetailP04} 超过 ${sfDetailP12} 字符`,{p0:sfDetailP04,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(max)))
  return normalized
}

function readArtifactContent(value: unknown, label: string | SfProjectCopyFragment): string {
  if (typeof value !== 'string') fail(((sfDetailP05)=>new SfProjectCopyText("/source_105f4c9e14088064ffa0f788",`${sfDetailP05} 必须是字符串`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return value
}

function readEnum<T extends string | number>(value: unknown, values: readonly T[], label: string | SfProjectCopyFragment): T {
  if (!values.includes(value as T)) fail(((sfDetailP06)=>new SfProjectCopyText("/source_2a6acd5e2fe4fe927b139766",`${sfDetailP06} 不在允许范围内`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return value as T
}

function readStringArray(value: unknown, label: string | SfProjectCopyFragment): string[] {
  // Keep every retained reference; validate its identity and uniqueness rather
  // than imposing a quota on the source material or review findings.
  if (!Array.isArray(value)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_7ddd06a0498c2c116eab5d92",`${sfDetailP07} 必须是数组`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  const result = value.map((item, index) => readString(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]), 500))
  if (new Set(result).size !== result.length) fail(((sfDetailP08)=>new SfProjectCopyText("/source_577b21958a512f6067f095e8",`${sfDetailP08} 不能包含重复项`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return result
}

function readNullableInteger(value: unknown, label: string | SfProjectCopyFragment): number | null {
  if (value === null) return null
  if (!Number.isInteger(value) || (value as number) < 0) fail(((sfDetailP09)=>new SfProjectCopyText("/source_63e2814ffb3efe08cd0b60e9",`${sfDetailP09} 必须是非负整数或 null`,{p0:sfDetailP09}))(sfCopyParameter(label)))
  return value as number
}

function readNullableNumber(value: unknown, label: string | SfProjectCopyFragment): number | null {
  if (value === null) return null
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    fail(((sfDetailP010)=>new SfProjectCopyText("/source_b09e9a33674098e08a35afda",`${sfDetailP010} 必须是非负有限数字或 null`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  }
  return value
}

function readHash(value: unknown, label: string | SfProjectCopyFragment, nullable = false): string | null {
  if (nullable && value === null) return null
  const hash = readString(value, label, 64)
  if (!/^[a-f0-9]{64}$/i.test(hash)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_178b47f2205c5c0e38f0c51e",`${sfDetailP011} 必须是 SHA-256`,{p0:sfDetailP011}))(sfCopyParameter(label)))
  return hash.toLowerCase()
}

function parseIssue(value: unknown, index: number): CreativeArtifactIssueV1 {
  if (!isRecord(value)) fail(((sfDetailP012)=>new SfProjectCopyText("/source_aff8198dd8c981e63f83465c",`issues[${sfDetailP012}] 必须是对象`,{p0:sfDetailP012}))(sfCopyParameter(index)))
  exactKeys(value, [
    'version', 'code', 'severity', 'disposition', 'path', 'message',
    'suggestedAction', 'evidenceRefs', 'deterministic',
  ], `issues[${index}]`)
  if (value.version !== 1) fail(((sfDetailP013)=>new SfProjectCopyText("/source_c56a138a5cef0a1f2eb00212",`issues[${sfDetailP013}].version 不支持`,{p0:sfDetailP013}))(sfCopyParameter(index)))
  if (typeof value.deterministic !== 'boolean') fail(((sfDetailP014)=>new SfProjectCopyText("/source_e83ad4a2e0d70aed2ffcdbb4",`issues[${sfDetailP014}].deterministic 必须是布尔值`,{p0:sfDetailP014}))(sfCopyParameter(index)))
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

function parseFragment(value: unknown, index: number, label: string | SfProjectCopyFragment): CreativeArtifactFragmentV1 {
  if (!isRecord(value)) fail(((sfDetailP015,sfDetailP13)=>new SfProjectCopyText("/source_df158d22c727d36f4c66fa9e",`${sfDetailP015}[${sfDetailP13}] 必须是对象`,{p0:sfDetailP015,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(index)))
  exactKeys(value, ['version', 'id', 'path', 'text', 'status', 'issueCodes'], sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))
  if (value.version !== 1) fail(((sfDetailP016,sfDetailP14)=>new SfProjectCopyText("/source_d66444a849bbfc09ab522683",`${sfDetailP016}[${sfDetailP14}].version 不支持`,{p0:sfDetailP016,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(index)))
  return {
    version: 1,
    id: readString(value.id, sfCopyPath(["","[","].id"],[sfCopyParameter(label),sfCopyParameter(index)]), 120),
    path: readString(value.path, sfCopyPath(["","[","].path"],[sfCopyParameter(label),sfCopyParameter(index)]), 500),
    text: readArtifactContent(value.text, sfCopyPath(["","[","].text"],[sfCopyParameter(label),sfCopyParameter(index)])),
    status: readEnum(value.status, ['valid', 'rejected'] as const, sfCopyPath(["","[","].status"],[sfCopyParameter(label),sfCopyParameter(index)])),
    issueCodes: readStringArray(value.issueCodes, sfCopyPath(["","[","].issueCodes"],[sfCopyParameter(label),sfCopyParameter(index)])),
  }
}

export function parseCreativeAssumptionV1(value: unknown, index = 0): CreativeAssumptionV1 {
  if (!isRecord(value)) fail(((sfDetailP017)=>new SfProjectCopyText("/source_d7f9f58700a36f3aa400ea52",`assumptions[${sfDetailP017}] 必须是对象`,{p0:sfDetailP017}))(sfCopyParameter(index)))
  exactKeys(value, [
    'version', 'id', 'text', 'derivedFrom', 'confidence', 'conflictsWith', 'status',
  ], `assumptions[${index}]`)
  if (value.version !== 1) fail(((sfDetailP018)=>new SfProjectCopyText("/source_f4232f504ed8f3d7cc1caf66",`assumptions[${sfDetailP018}].version 不支持`,{p0:sfDetailP018}))(sfCopyParameter(index)))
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
  if (!isRecord(value)) fail(((sfDetailP019)=>new SfProjectCopyText("/source_37d373970186580743173edf",`callEvidence[${sfDetailP019}] 必须是对象`,{p0:sfDetailP019}))(sfCopyParameter(index)))
  exactKeys(value, [
    'version', 'callIndex', 'purpose', 'status', 'provider', 'model', 'usageSource',
    'inputTokens', 'outputTokens', 'totalTokens', 'latencyMs', 'estimatedCostUsd', 'outputHash',
  ], `callEvidence[${index}]`)
  if (value.version !== 1) fail(((sfDetailP020)=>new SfProjectCopyText("/source_56907ed7d393ac88386e2d21",`callEvidence[${sfDetailP020}].version 不支持`,{p0:sfDetailP020}))(sfCopyParameter(index)))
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
    fail(((sfDetailP021)=>new SfProjectCopyText("/source_f93c3ed7ce6ce51e6553cf12",`callEvidence[${sfDetailP021}] usageSource=unknown 时 token 必须为 null`,{p0:sfDetailP021}))(sfCopyParameter(index)))
  }
  if (inputTokens !== null && outputTokens !== null && totalTokens !== inputTokens + outputTokens) {
    fail(((sfDetailP022)=>new SfProjectCopyText("/source_d802b89e3c8279663b5d822f",`callEvidence[${sfDetailP022}].totalTokens 与输入输出之和不一致`,{p0:sfDetailP022}))(sfCopyParameter(index)))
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
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_5edb68cb34416f25d8eacf79",'repair 必须是对象或 null'))
  exactKeys(value, ['version', 'sourceTextHash', 'targetIssueCodes', 'callIndex', 'result'], 'repair')
  if (value.version !== 1 || value.callIndex !== 2) fail(new SfProjectCopyText("/source_65360932609ae70d35b01a2a",'repair 版本或 callIndex 无效'))
  return {
    version: 1,
    sourceTextHash: readHash(value.sourceTextHash, 'repair.sourceTextHash')!,
    targetIssueCodes: readStringArray(value.targetIssueCodes, 'repair.targetIssueCodes'),
    callIndex: 2,
    result: readEnum(value.result, ['repaired', 'partial', 'failed'] as const, 'repair.result'),
  }
}

function assertUniqueBy<T>(values: readonly T[], key: (value: T) => string, label: string | SfProjectCopyFragment): void {
  const keys = values.map(key)
  if (new Set(keys).size !== keys.length) fail(((sfDetailP023)=>new SfProjectCopyText("/source_0ba29f8d11f9824a95637c83",`${sfDetailP023} 包含重复身份`,{p0:sfDetailP023}))(sfCopyParameter(label)))
}

function assertArtifactStatus(status: CreativeArtifactStatusV1, issues: readonly CreativeArtifactIssueV1[]): void {
  const hasBlocking = issues.some(issue => issue.disposition === 'blocking')
  if (status === 'ready' && issues.length > 0) fail(new SfProjectCopyText("/source_df0d3cf29e512983ba63e6d1",'ready 不能携带问题'))
  if (status === 'usable-with-warnings' && (issues.length === 0 || hasBlocking)) {
    fail(new SfProjectCopyText("/source_540cb7941c0ab1183802776a",'usable-with-warnings 必须有非阻断问题且不能有 blocking'))
  }
  if (status === 'manual-repair' && (issues.length === 0 || hasBlocking)) {
    fail(new SfProjectCopyText("/source_55a5e8bfa73a53dbae540dd3",'manual-repair 必须有非阻断可修问题且不能有 blocking'))
  }
  if (status === 'blocked' && !hasBlocking) fail(new SfProjectCopyText("/source_c74035d5fc9e9d8f96468eb4",'blocked 必须有 blocking 问题'))
}

export function parseCreativeArtifactV1(value: unknown): CreativeArtifactV1 {
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_1fd0bb247b36b720b2e9c1b9",'根必须是对象'))
  exactKeys(value, [
    'version', 'policyVersion', 'status', 'qualityMode', 'originalText', 'editableText',
    'validFragments', 'rejectedFragments', 'issues', 'assumptions', 'canonEvidenceRefs',
    'callEvidence', 'repair',
  ], new SfProjectCopyText("/source_092e4d5a181e2cd3cda0d55a",'根'))
  if (value.version !== 1 || value.policyVersion !== 'creative-reliability-v1') {
    fail(new SfProjectCopyText("/source_194f5b793a297c8b70124822",'version 或 policyVersion 不支持'))
  }
  if (!Array.isArray(value.issues)) fail(new SfProjectCopyText("/source_2bdb1be5817804ffaf731fd7",'issues 必须是数组'))
  if (!Array.isArray(value.validFragments)) {
    fail(new SfProjectCopyText("/source_935b55d9ec207703a0d1b66a",'validFragments 数量无效'))
  }
  if (!Array.isArray(value.rejectedFragments)) {
    fail(new SfProjectCopyText("/source_8e29be17de1fffe95f8df320",'rejectedFragments 数量无效'))
  }
  if (!Array.isArray(value.assumptions)) {
    fail(new SfProjectCopyText("/source_8e91210b5998b1c2df6ee3b4",'assumptions 数量无效'))
  }
  if (!Array.isArray(value.callEvidence) || value.callEvidence.length < 1 || value.callEvidence.length > 2) {
    fail(new SfProjectCopyText("/source_f746f5d0b008f753a5b4372b",'callEvidence 必须包含 1-2 次物理模型调用'))
  }

  const status = readEnum(value.status, CREATIVE_ARTIFACT_STATUSES, 'status')
  const issues = value.issues.map(parseIssue)
  const validFragments = value.validFragments.map((item, index) => parseFragment(item, index, 'validFragments'))
  const rejectedFragments = value.rejectedFragments.map((item, index) => parseFragment(item, index, 'rejectedFragments'))
  const assumptions = value.assumptions.map(parseCreativeAssumptionV1)
  const callEvidence = value.callEvidence.map(parseCallEvidence)
  const repair = parseRepair(value.repair)

  if (validFragments.some(fragment => fragment.status !== 'valid')) fail(new SfProjectCopyText("/source_8c6bd111c35dab48e8e3d542",'validFragments 只能包含 valid 片段'))
  if (rejectedFragments.some(fragment => fragment.status !== 'rejected')) fail(new SfProjectCopyText("/source_5ce4228153d0d1777340ce7d",'rejectedFragments 只能包含 rejected 片段'))
  assertUniqueBy([...validFragments, ...rejectedFragments], fragment => fragment.id, new SfProjectCopyText("/source_8c710de644f43fee257e13fb",'全部 fragments'))
  assertUniqueBy(assumptions, assumption => assumption.id, 'assumptions')
  assertUniqueBy(callEvidence, call => String(call.callIndex), 'callEvidence')
  callEvidence.forEach((call, index) => {
    if (call.callIndex !== index + 1) fail(new SfProjectCopyText("/source_9ad659a2102f86204ad26719",'callEvidence 必须从 1 开始连续排列'))
    if (call.callIndex === 1 && call.purpose !== 'generate') fail(new SfProjectCopyText("/source_1df443fa6892c725b6395f8d",'第一次调用必须是 generate'))
    if (call.callIndex === 2 && call.purpose === 'generate') fail(new SfProjectCopyText("/source_975eb3dfef0ff18f463bdfdf",'第二次调用不能再次标记为 generate'))
  })
  if ((repair === null) !== (callEvidence.length === 1)) fail(new SfProjectCopyText("/source_7b3d6eb4b34468142b6890c8",'repair 必须与第二次调用同时存在'))
  if (repair && !callEvidence.some(call => call.callIndex === 2 && call.purpose === 'repair')) {
    fail(new SfProjectCopyText("/source_0d094ad1a185e278f946bd6f",'repair 缺少第二次 repair 调用证据'))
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
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_9a4d2290c79e289248a7a0e7",'音频根必须是对象'))
  exactKeys(value, ['schema','version','policyVersion','modality','status','evidence','audio','issues','requestEvidence',
    'humanListening','adoptionAllowed','automaticRetryAllowed'], new SfProjectCopyText("/source_b09b6accd675d03223a2d831",'音频根'))
  if (value.schema !== 'storyforge.creative-audio-artifact' || value.version !== 1 || value.policyVersion !== 'creative-audio-reliability-v1'
    || value.modality !== 'audio' || value.humanListening !== 'unproven' || value.adoptionAllowed !== false || value.automaticRetryAllowed !== false) fail(new SfProjectCopyText("/source_d7a30394107e1f38510a633c",'音频版本或审阅/采用边界无效'))
  if (!isRecord(value.evidence)) fail(new SfProjectCopyText("/source_e959136554e447dadaf2774e",'音频 evidence 必须是对象'))
  exactKeys(value.evidence, ['inputArtifactHash','contextManifestHash','rawResponseArtifactHash'], new SfProjectCopyText("/source_f0f40f5b7b949fa911092b74",'音频 evidence'))
  const evidence = { inputArtifactHash: readHash(value.evidence.inputArtifactHash, 'audio.inputArtifactHash')!,
    contextManifestHash: readHash(value.evidence.contextManifestHash, 'audio.contextManifestHash')!,
    rawResponseArtifactHash: readHash(value.evidence.rawResponseArtifactHash, 'audio.rawResponseArtifactHash')! }
  if (!Array.isArray(value.issues)) fail(new SfProjectCopyText("/source_677c56673d57aa2167e75bbb",'音频 issues 必须是数组'))
  const issues = value.issues.map(parseIssue), status = readEnum(value.status, CREATIVE_ARTIFACT_STATUSES, 'audio.status')
  assertArtifactStatus(status, issues)
  if (!isRecord(value.requestEvidence)) fail(new SfProjectCopyText("/source_b35560fc10fc1bd42533e19f",'音频只保留本次原请求，不授予 repair 或重试'))
  exactKeys(value.requestEvidence, ['kind','provider','model','outputHash','latencyMs'], new SfProjectCopyText("/source_0600745cbba14482b9290e52",'音频原请求'))
  const latencyMs = readNullableInteger(value.requestEvidence.latencyMs, 'audio.request.latencyMs')
  if (value.requestEvidence.kind !== 'original-audio-request' || latencyMs !== null && !Number.isSafeInteger(latencyMs)) fail(new SfProjectCopyText("/source_f7a6017eaa020b03f1418388",'音频原请求类别或时间无效'))
  const requestEvidence: CreativeAudioArtifactV1['requestEvidence'] = { kind: 'original-audio-request',
    provider: readString(value.requestEvidence.provider, 'audio.request.provider', 120), model: readString(value.requestEvidence.model, 'audio.request.model', 240),
    outputHash: readHash(value.requestEvidence.outputHash, 'audio.request.outputHash')!, latencyMs }
  if (requestEvidence.outputHash !== evidence.rawResponseArtifactHash) fail(new SfProjectCopyText("/source_8a69e943ae4bfd3f0fc451e7",'音频请求与原始响应不一致'))
  let audio: CreativeAudioArtifactV1['audio'] = null
  if (value.audio !== null) {
    if (!isRecord(value.audio)) fail(new SfProjectCopyText("/source_28071c53d9d0a1cbabafec8a",'音频描述必须是对象或 null'))
    exactKeys(value.audio, ['mimeType','contentHash','byteLength','durationMs'], new SfProjectCopyText("/source_6ea5362cfdbce7c526b032a7",'音频描述'))
    const byteLength = readNullableInteger(value.audio.byteLength, 'audio.byteLength'), durationMs = readNullableInteger(value.audio.durationMs, 'audio.durationMs')
    if (byteLength === null || !Number.isSafeInteger(byteLength) || byteLength < 1 || durationMs === null || !Number.isSafeInteger(durationMs)) fail(new SfProjectCopyText("/source_4b3c5559a945dc1bc84894e9",'音频实际大小/时长无效'))
    audio = { mimeType: readEnum(value.audio.mimeType, ['audio/wav','audio/mpeg','audio/ogg'] as const, 'audio.mimeType'),
      contentHash: readHash(value.audio.contentHash, 'audio.contentHash')!, byteLength, durationMs }
  }
  if (status !== 'blocked' && !audio) fail(new SfProjectCopyText("/source_951c8f658d1aa6332d7d06f7",'可审阅音频缺少实际描述'))
  return { schema: 'storyforge.creative-audio-artifact', version: 1, policyVersion: 'creative-audio-reliability-v1', modality: 'audio',
    status, evidence, audio, issues, requestEvidence, humanListening: 'unproven', adoptionAllowed: false, automaticRetryAllowed: false }
}

/** Image candidates preserve their own typed descriptor; text V1 remains unchanged. */
export type CreativeArtifact = CreativeArtifactV1 | import('../work-cover/types').WorkCoverImageCandidateV1
