import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import Dexie, { type Transaction } from 'dexie'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from '../agent/run/creation-response-evidence'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../ai/model-capacity'
import { useAIConfigStore } from '../../stores/ai-config'
import type {
  AdaptationBriefV1,
  AIConfig,
  ChatMessage,
  ScreenplayBeatCandidateV1,
  ScreenplayReviewIssueCandidateV1,
  ScreenplayRewritePatchCandidateV1,
  ScreenplaySceneCardCandidateV1,
  WorkspaceScope,
} from '../types'
import type {
  AdaptationCausalEdgeCandidateV1,
  AdaptationDecisionCandidateV1,
  AdaptationSourceFactCandidateV1,
} from '../adaptation/analysis'
import {
  adoptAdaptationCausalEdgesV1,
  adoptAdaptationDecisionsV1,
  adoptAdaptationSourceFactsV1,
} from '../adaptation/analysis'
import { adaptationBriefTransactionTablesV1, confirmAdaptationBrief, inspectAdaptationFreshness, saveAdaptationBriefDraft } from '../adaptation/source-manifest'
import { assertAdaptationBriefV1 } from '../adaptation/contracts'
import { db } from '../db/schema'
import { assembleContext } from '../registry/assemble-context'
import { readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1, type AgentRunCheckpointAuthorityV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { appendAgentRunEventV1, appendAgentRunEventWithSettlementInTransactionV1, agentRunScopeTransactionTablesV1,
  createAgentRunV1, readAgentRunV1, readVerifiedAgentRunInTransactionV1, withAgentRunMutationLockV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
import type { AgentRunEventTypeV1, AgentRunEventPayloadByTypeV1 } from '../types/agent-run'
import { hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import type { ScreenplaySceneCandidateV1 } from './adoption'
import { adoptScreenplaySceneBatchV1 } from './adoption'
import {
  applyScreenplayRewriteV1,
  adoptScreenplayBeatsV1,
  adoptScreenplayReviewIssuesV1,
  adoptScreenplaySceneCardsV1,
  assertSceneCandidateMatchesCardV1,
} from './production'
import {
  assertCandidateBatchV1,
  SCREENPLAY_BEAT_CANDIDATE_KEYS_V1,
  SCREENPLAY_REVIEW_ISSUE_CANDIDATE_KEYS_V1,
  SCREENPLAY_SCENE_CARD_CANDIDATE_KEYS_V1,
  assertScreenplayBeatCandidateV1,
  assertScreenplayReviewIssueCandidateV1,
  assertScreenplayRewritePatchCandidateV1,
  assertScreenplaySceneCardCandidateV1,
} from './production-contracts'
import { parseScreenplayModelJsonV1 } from './model-json'
import { screenplaySourceAnalysisUnitsV1 } from './source-analysis-units'
import { validateScreenplayBlocksV1 } from './contracts'

export type ScreenplayProfessionalStageV1 =
  | 'source-analysis'
  | 'causal-graph'
  | 'adaptation-brief'
  | 'decision-pass'
  | 'beat-sheet'
  | 'scene-card'
  | 'scene-draft'
  | 'grounding-review'
  | 'dramaturgy-review'
  | 'targeted-rewrite'

export type ScreenplayProfessionalPayloadV1 =
  | AdaptationSourceFactCandidateV1[]
  | AdaptationCausalEdgeCandidateV1[]
  | AdaptationBriefV1
  | AdaptationDecisionCandidateV1[]
  | ScreenplayBeatCandidateV1[]
  | ScreenplaySceneCardCandidateV1[]
  | ScreenplaySceneCandidateV1
  | ScreenplayReviewIssueCandidateV1[]
  | ScreenplayRewritePatchCandidateV1

export interface ScreenplayProfessionalCandidateV1 {
  version: 1
  kind: 'screenplay-professional-candidate'
  portable: false
  stage: ScreenplayProfessionalStageV1
  projectId: number
  worldId: number
  workId: number
  adaptationProjectId: number
  adaptationRevision: number
  sourceManifestVersion: number
  sourceManifestHash: string
  sourceUnitKeys: string[]
  targetSceneKeys: string[]
  targetIssueKeys: string[]
  targetSceneRevisions: Record<string, number>
  contextManifestHash: string
  promptHash: string
  modelOutputHash: string
  payload: ScreenplayProfessionalPayloadV1
  payloadHash: string
  candidateHash: string
}

function stableHash(value: string): string {
  let hash = 0x811c9dc5
  for (const character of value) {
    hash ^= character.codePointAt(0) ?? 0
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function repairGeneratedPortableKey(value: unknown, prefix: string): unknown {
  if (typeof value !== 'string' || /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(value)) return value
  if (!/^[A-Za-z0-9._\-\s:/]+$/.test(value)) return `${prefix}.gen.${stableHash(value)}`
  const repaired = value.trim().replace(/[\s:/]+/g, '-').replace(/^[._-]+|[._-]+$/g, '').slice(0, 80)
  return /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(repaired) ? repaired : `${prefix}.gen.${stableHash(value)}`
}

function portableSubjectKey(value: unknown): unknown {
  if (typeof value !== 'string' || /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(value)) return value
  return `subject.gen.${stableHash(value)}`
}

function namespaceGenericFactKey(row: Record<string, unknown>): void {
  if (typeof row.stableKey !== 'string' || (!/^fact[._-]?\d+$/i.test(row.stableKey) && !/^fact\.gen\.[a-f0-9]{8}$/i.test(row.stableKey)) || !Array.isArray(row.sourceUnitKeys) || typeof row.sourceUnitKeys[0] !== 'string') return
  const unitToken = row.sourceUnitKeys[0].replace(/^asu_/, '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 10)
  const suffix = row.stableKey.replace(/^fact[._-]?/i, '').replace(/^gen\./i, '')
  row.stableKey = `fact.${unitToken}.${suffix}`
}

/** Repairs only soft ASCII separators in model-created keys; reference keys remain fail-closed. */
export function normalizeScreenplayProviderKeysV1(stage: ScreenplayProfessionalStageV1, value: unknown): unknown {
  if (!value || typeof value !== 'object') return value
  if (Array.isArray(value)) {
    return value.map(item => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item
      const row = { ...item } as Record<string, unknown>
      const prefix = stage === 'source-analysis' ? 'fact' : stage === 'causal-graph' ? 'edge' : stage === 'decision-pass' ? 'decision' : stage === 'beat-sheet' ? 'beat' : stage === 'scene-card' ? 'scene' : 'issue'
      if (['source-analysis', 'causal-graph', 'decision-pass', 'beat-sheet', 'scene-card', 'grounding-review', 'dramaturgy-review'].includes(stage)) row.stableKey = repairGeneratedPortableKey(row.stableKey, prefix)
      if (stage === 'source-analysis') {
        namespaceGenericFactKey(row)
        if (Array.isArray(row.subjectKeys)) row.subjectKeys = row.subjectKeys.map(portableSubjectKey)
      }
      if (stage === 'beat-sheet') {
        row.sectionKey = repairGeneratedPortableKey(row.sectionKey, 'section')
        if (!Object.prototype.hasOwnProperty.call(row, 'sectionTitle') && typeof row.sectionKey === 'string') row.sectionTitle = row.sectionKey
      }
      return row
    })
  }
  if (stage === 'scene-draft') {
    const row = { ...value } as Record<string, unknown>
    if (Array.isArray(row.blocks)) row.blocks = row.blocks.map(block => block && typeof block === 'object' && !Array.isArray(block) ? { ...block, id: repairGeneratedPortableKey((block as Record<string, unknown>).id, 'block') } : block)
    return row
  }
  return value
}

interface ScreenplayProfessionalIntentV1 {
  version: 1
  kind: 'screenplay-professional-intent'
  candidate: ScreenplayProfessionalCandidateV1
  authorPayload: ScreenplayProfessionalPayloadV1
  authorPayloadHash: string
  allowReplaceDownstream?: boolean
  operationId?: string
  intentHash: string
}

const STAGES = {
  'source-analysis': { skillId: 'adaptation.source-analysis', stepId: 'screenplay-professional:source-analysis', category: 'screenplay.source-analysis', role: '改编资料编辑' },
  'causal-graph': { skillId: 'adaptation.causal-graph', stepId: 'screenplay-professional:causal-graph', category: 'screenplay.causal-graph', role: '故事分析师' },
  'adaptation-brief': { skillId: 'screenplay.adaptation-brief', stepId: 'screenplay-professional:adaptation-brief', category: 'screenplay.adaptation-brief', role: '改编编辑' },
  'decision-pass': { skillId: 'screenplay.decision-pass', stepId: 'screenplay-professional:decision-pass', category: 'screenplay.decision-pass', role: '改编编辑' },
  'beat-sheet': { skillId: 'screenplay.beat-sheet', stepId: 'screenplay-professional:beat-sheet', category: 'screenplay.beat-sheet', role: '结构编剧' },
  'scene-card': { skillId: 'screenplay.scene-card', stepId: 'screenplay-professional:scene-card', category: 'screenplay.scene-card', role: '场景设计师' },
  'scene-draft': { skillId: 'screenplay.scene-draft', stepId: 'screenplay-professional:scene-draft', category: 'screenplay.scene-draft', role: '场景编剧' },
  'grounding-review': { skillId: 'screenplay.grounding-review', stepId: 'screenplay-professional:grounding-review', category: 'screenplay.grounding-review', role: '改编连续性编辑' },
  'dramaturgy-review': { skillId: 'screenplay.dramaturgy-review', stepId: 'screenplay-professional:dramaturgy-review', category: 'screenplay.dramaturgy-review', role: '剧本编辑' },
  'targeted-rewrite': { skillId: 'screenplay.targeted-rewrite', stepId: 'screenplay-professional:targeted-rewrite', category: 'screenplay.targeted-rewrite', role: '修订编剧' },
} as const

export const screenplayStageModelCategoryV1 = (stage: ScreenplayProfessionalStageV1) => STAGES[stage].category

const FACT_KEYS = ['stableKey', 'kind', 'statement', 'subjectKeys', 'sourceUnitKeys', 'confidence'] as const
const EDGE_KEYS = ['stableKey', 'fromFactKey', 'toFactKey', 'relation', 'rationale', 'sourceUnitKeys'] as const
const DECISION_KEYS = ['stableKey', 'action', 'sourceFactKeys', 'targetKeys', 'rationale'] as const
const BRIEF_KEYS = ['version', 'coreTheme', 'dominantEmotion', 'mustKeep', 'mayCut', 'mayMerge', 'mayReorder', 'allowedAdditions', 'audience', 'rating', 'targetScale', 'narrativePerspective', 'timeBudget', 'costLimit', 'deviationNotes', 'unresolvedQuestions', 'assumptions'] as const
const SCENE_KEYS = ['stableKey', 'planSectionKey', 'episodeNumber', 'sceneNumber', 'intExt', 'location', 'timeOfDay', 'summary', 'estimatedSeconds', 'sourceUnitKeys', 'blocks'] as const

function exact(value: unknown, keys: readonly string[], label: string): asserts value is Record<string, any> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`[screenplay-run] ${label} 必须是对象`)
  const actual = Object.keys(value)
  if (actual.length !== keys.length || actual.some(key => !keys.includes(key))) {
    const unknown = actual.filter(key => !keys.includes(key))
    const missing = keys.filter(key => !actual.includes(key))
    throw new Error(`[screenplay-run] ${label} 字段不在闭集${unknown.length ? `；未知：${unknown.join('、')}` : ''}${missing.length ? `；缺少：${missing.join('、')}` : ''}`)
  }
}

function stableKey(value: unknown, label: string): asserts value is string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(value)) {
    const preview = typeof value === 'string' ? value.slice(0, 80) : typeof value
    throw new Error(`[screenplay-run] ${label} 非法：${preview}`)
  }
}

function stringArray(value: unknown, label: string, allowEmpty = false): asserts value is string[] {
  if (!Array.isArray(value) || (!allowEmpty && !value.length) || value.some(item => typeof item !== 'string' || !item.trim()) || new Set(value).size !== value.length) throw new Error(`[screenplay-run] ${label} 非法`)
}

function portableKeyArray(value: unknown, label: string, allowEmpty = false): asserts value is string[] {
  stringArray(value, label, allowEmpty)
  if (value.some(item => !/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(item))) throw new Error(`[screenplay-run] ${label} 含非法稳定 key`)
}

function parseFact(value: unknown): asserts value is AdaptationSourceFactCandidateV1 {
  exact(value, FACT_KEYS, 'SourceFact'); stableKey(value.stableKey, 'SourceFact.stableKey')
  if (!['event', 'character-state', 'relationship', 'location', 'object', 'motif'].includes(value.kind)) throw new Error('[screenplay-run] SourceFact.kind 非法')
  if (typeof value.statement !== 'string' || !value.statement.trim()) throw new Error('[screenplay-run] SourceFact.statement 为空')
  portableKeyArray(value.subjectKeys, 'SourceFact.subjectKeys', true); portableKeyArray(value.sourceUnitKeys, 'SourceFact.sourceUnitKeys')
  if (typeof value.confidence !== 'number' || value.confidence < 0 || value.confidence > 1) throw new Error('[screenplay-run] SourceFact.confidence 非法')
}

function parseEdge(value: unknown): asserts value is AdaptationCausalEdgeCandidateV1 {
  exact(value, EDGE_KEYS, 'CausalEdge'); stableKey(value.stableKey, 'CausalEdge.stableKey'); stableKey(value.fromFactKey, 'CausalEdge.fromFactKey'); stableKey(value.toFactKey, 'CausalEdge.toFactKey')
  if (value.fromFactKey === value.toFactKey || !['cause', 'enables', 'motivates', 'reveals', 'prevents'].includes(value.relation)) throw new Error('[screenplay-run] CausalEdge 关系非法')
  if (typeof value.rationale !== 'string' || !value.rationale.trim()) throw new Error('[screenplay-run] CausalEdge.rationale 为空')
  stringArray(value.sourceUnitKeys, 'CausalEdge.sourceUnitKeys')
}

function parseDecision(value: unknown): asserts value is AdaptationDecisionCandidateV1 {
  exact(value, DECISION_KEYS, 'Decision'); stableKey(value.stableKey, 'Decision.stableKey')
  if (!['keep', 'cut', 'merge', 'reorder', 'externalize', 'add'].includes(value.action)) throw new Error('[screenplay-run] Decision.action 非法')
  stringArray(value.sourceFactKeys, 'Decision.sourceFactKeys', value.action === 'add'); stringArray(value.targetKeys, 'Decision.targetKeys', true)
  if (typeof value.rationale !== 'string' || !value.rationale.trim()) throw new Error('[screenplay-run] Decision.rationale 为空')
}

function parseScene(value: unknown): asserts value is ScreenplaySceneCandidateV1 {
  exact(value, SCENE_KEYS, 'SceneDraft'); stableKey(value.stableKey, 'SceneDraft.stableKey'); stableKey(value.planSectionKey, 'SceneDraft.planSectionKey')
  stringArray(value.sourceUnitKeys, 'SceneDraft.sourceUnitKeys')
  if (!Array.isArray(value.blocks)) throw new Error('[screenplay-run] SceneDraft.blocks 非法')
  value.blocks.forEach((block: any) => {
    if (!block || typeof block !== 'object' || Array.isArray(block)) throw new Error('[screenplay-run] SceneDraft block 非法')
    const keys = block.type === 'character' ? ['id', 'type', 'characterResourceKey', 'name', 'extension', 'dualDialogue'] : ['id', 'type', 'text']
    if (Object.keys(block).some(key => !keys.includes(key))) throw new Error('[screenplay-run] SceneDraft block 含未知字段')
  })
  const blockReport = validateScreenplayBlocksV1(value.blocks)
  if (!blockReport.valid) throw new Error(`[screenplay-run] SceneDraft blocks 非法：${blockReport.issues.filter(item => item.level === 'error').map(item => `${item.blockId ? `[${item.blockId}] ` : ''}${item.message}`).join('；')}`)
}

export function parseScreenplayProfessionalPayloadV1(stage: ScreenplayProfessionalStageV1, value: unknown): ScreenplayProfessionalPayloadV1 {
  if (stage === 'source-analysis') { assertCandidateBatchV1(value, parseFact, 'SourceFact', false, 500); return structuredClone(value) }
  if (stage === 'causal-graph') { assertCandidateBatchV1(value, parseEdge, 'CausalEdge', false, 1_000); return structuredClone(value) }
  if (stage === 'adaptation-brief') { exact(value, BRIEF_KEYS, 'Brief'); assertAdaptationBriefV1(value as AdaptationBriefV1); return structuredClone(value as AdaptationBriefV1) }
  if (stage === 'decision-pass') { assertCandidateBatchV1(value, parseDecision, 'Decision', false, 1_000); return structuredClone(value) }
  if (stage === 'beat-sheet') { assertCandidateBatchV1(value, assertScreenplayBeatCandidateV1, 'Beat', false, 500); return structuredClone(value) }
  if (stage === 'scene-card') { assertCandidateBatchV1(value, assertScreenplaySceneCardCandidateV1, 'SceneCard', false, 2_000); return structuredClone(value) }
  if (stage === 'scene-draft') { parseScene(value); return structuredClone(value) }
  if (stage === 'grounding-review') { assertCandidateBatchV1<ScreenplayReviewIssueCandidateV1>(value, item => assertScreenplayReviewIssueCandidateV1(item, 'grounding'), 'GroundingIssue', true, 1_000); return structuredClone(value) }
  if (stage === 'dramaturgy-review') { assertCandidateBatchV1<ScreenplayReviewIssueCandidateV1>(value, item => assertScreenplayReviewIssueCandidateV1(item, 'dramaturgy'), 'DramaturgyIssue', true, 1_000); return structuredClone(value) }
  assertScreenplayRewritePatchCandidateV1(value); return structuredClone(value)
}

interface ScreenplayPromptReferenceKeysV1 {
  sourceUnitKeys: string[]
  factKeys: string[]
  decisionKeys: string[]
  beatKeys: string[]
  sceneCardKeys: string[]
  sceneCardPlanSectionKeys: Record<string, string>
}

function prompt(
  stage: ScreenplayProfessionalStageV1,
  context: string,
  targetKeys: string[],
  authorInstruction: string,
  targetSpec: unknown,
  referenceKeys: ScreenplayPromptReferenceKeysV1,
): ChatMessage[] {
  const config = STAGES[stage]
  const common = [
    `你是${config.role}。只完成当前职责，不替后续岗位写作或采纳。`,
    '严格区分 source fact、作者 confirmed decision 与 proposal。新增桥接内容必须用 add 决策标明，不得伪装成原文。',
    '只输出一个严格 JSON 值，不要 Markdown、解释、注释或代码围栏。稳定引用只用上下文提供的 key，不输出数据库数字 ID。',
    '所有新建 stableKey 必须匹配 ^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$：只用 ASCII 字母、数字、点、下划线或连字符；禁止中文、空格、冒号、斜杠与井号。引用型 key 必须逐字复制上下文原值。',
    '当输出是数组时，数组内每个 stableKey 必须唯一；同一候选中禁止复用 stableKey。场景 blocks 内每个 id 也必须唯一。',
    '证据不足时少写或输出空审查数组，不得虚构。先在内部静默核对字段闭集、来源引用和目标边界。',
    `目标剧本画像：${JSON.stringify(targetSpec)}`,
    `本次合法引用键清单（引用字段只能从这里逐字复制，禁止自造）：${JSON.stringify(referenceKeys)}`,
    targetKeys.length ? `本步唯一目标：${targetKeys.join(', ')}` : '',
    authorInstruction.trim() ? `作者附加要求：${authorInstruction.trim()}` : '',
    `登记上下文：\n${context}`,
  ].filter(Boolean).join('\n\n')
  const instructions: Record<ScreenplayProfessionalStageV1, string> = {
    'source-analysis': `按冻结来源提取 8～16 项高价值、可核对事实；合并纯气氛、重复动作和不影响因果或连续性的微小细节，不要逐句抄成事实清单。输出 JSON 数组；每项字段严格且仅为 ${FACT_KEYS.join(', ')}。每项形状必须是 {"stableKey":"fact.source-token.event","kind":"event","statement":"原文事实","subjectKeys":["character.zhaoning"],"sourceUnitKeys":["上下文给出的 sourceUnitKey"],"confidence":1}。stableKey 必须包含当前来源单元的 ASCII token 或具体语义，禁止使用 fact.001 一类跨单元会重复的纯编号；kind 只能是 event、character-state、relationship、location、object、motif 之一，禁止输出 action、character、plot、setting、theme 等近义词；confidence 必须是 0～1 的数字。statement 只陈述原文事实；subjectKeys 只能使用 ASCII 字母、数字、点、下划线或连字符组成的可移植语义键，例如 character.zhaoning，禁止 asu__character_赵宁 这类含中文的伪 key；不确定主体键时写 []。sourceUnitKeys 必须逐字使用上下文提供的 key 且至少一个。不得增加 evidence、quote、reasoning、category、id 等字段。`,
    'causal-graph': `建立有证据的有向因果图。输出 JSON 数组，每项字段严格且仅为 ${EDGE_KEYS.join(', ')}；形状示例 {"stableKey":"edge.key","fromFactKey":"fact.a","toFactKey":"fact.b","relation":"cause","rationale":"因果说明","sourceUnitKeys":["来源 key"]}。relation 只能是 cause、enables、motivates、reveals、prevents 之一；fromFactKey/toFactKey 只引用已确认 fact key，禁止自环和仅有时间相邻的伪因果。不得增加 confidence、evidence、type、id 等字段。`,
    'adaptation-brief': `提出改编合同。输出单个 JSON 对象，字段严格且仅为 ${BRIEF_KEYS.join(', ')}。version 必须是 JSON 数字 1，不是字符串；mustKeep、mayCut、mayMerge、mayReorder、allowedAdditions、unresolvedQuestions、assumptions 必须是字符串数组；其余字段必须是非空字符串。不得增加 format、genre、logline、runtime、episodeCount、reasoning 等字段。锁定主题、受众、长度、禁改项与自由度；假设和未决问题不得伪装成事实。`,
    'decision-pass': `对来源作 4～8 项高价值改编决定，不要求每条事实单独成项；输出必须以 [ 开始、以 ] 结束的紧凑 JSON 数组，不要前后文字。每项字段严格且仅为 ${DECISION_KEYS.join(', ')}，形状示例 {"stableKey":"decision.key","action":"keep","sourceFactKeys":["fact.key"],"targetKeys":[],"rationale":"不超过八十字的决定理由"}。action 只能是 keep、cut、merge、reorder、externalize、add 之一；sourceFactKeys 与 targetKeys 必须始终是无重复的字符串数组，除 add 外 sourceFactKeys 至少一个，add 才允许 []。不得增加 title、description、confidence、priority、id 等字段；内心活动优先 externalize 为行动、选择、对白、声音或已批准旁白。`,
    'beat-sheet': '输出 JSON Beat 数组。每项字段严格且仅为 stableKey, sectionKey, sectionTitle, scope, episodeNumber, order, objective, conflict, turn, outcome, causalFactKeys, decisionKeys, sourceUnitKeys, estimatedSeconds。形状示例 {"stableKey":"beat.opening","sectionKey":"act.one","sectionTitle":"第一幕","scope":"act","episodeNumber":1,"order":0,"objective":"目标","conflict":"冲突","turn":"转折","outcome":"结果","causalFactKeys":["fact.key"],"decisionKeys":["decision.key"],"sourceUnitKeys":["来源 key"],"estimatedSeconds":180}。scope 只能是 act、sequence、episode；episodeNumber/estimatedSeconds 必须是正整数；order 必须严格连续为 0、1、2……，不得跳号或重复。causalFactKeys 可空；每个 Beat 的 decisionKeys 与 sourceUnitKeys 都不可空，且只能逐字复制“本次合法引用键清单”中的 decisionKeys 与 sourceUnitKeys。电影 episodeNumber 固定 1，总 estimatedSeconds 必须落在目标分钟数乘 60 的正负 10% 内。约 20～30 分钟电影通常给出 8～12 个有因果推进的 Beat；更短或更长项目按时长调整密度。结构须形成清晰的开场压力、触发事件、升级、不可逆中点、危机、高潮和余波；每个 Beat 都写清角色当下目标、对抗、可见转折及改变后的结果，不能只写气氛或说明。sectionKey/sectionTitle 应组织成连贯的幕或 sequence。不得增加 act、title、description、duration、id 等字段。',
    'scene-card': '把每个 Beat 展开为一个或多个 Scene Card，输出 JSON 数组。每项字段严格且仅为 stableKey, beatKey, episodeNumber, sceneNumber, order, purpose, conflict, entryState, exitState, visibleAction, informationReveal, sourceUnitKeys, estimatedSeconds。episodeNumber/sceneNumber/estimatedSeconds 为正整数，order 为非负整数；beatKey 与 sourceUnitKeys 逐字引用上下文，数组不得为空。进入/退出状态必须可连续核对，可视动作不能是小说内心说明；总时长与对应 Beat 基本一致。不得增加 heading、location、characters、shots、id 等字段。',
    'scene-draft': `只写目标 Scene Card 的一场 JSON AST 对象，顶层字段严格且仅为 ${SCENE_KEYS.join(', ')}。stableKey、episodeNumber、sceneNumber、estimatedSeconds、sourceUnitKeys 必须沿用 Card；planSectionKey 必须逐字复制“本次合法引用键清单”内 sceneCardPlanSectionKeys 为目标 Card 给出的值，绝不能写 beatKey；intExt 只能是 INT、EXT、INT_EXT。blocks 只能是数组：普通块严格为 {"id":"block.key","type":"action","text":"可见动作"}，type 只能为 action、parenthetical、dialogue、transition、shot、note；角色提示块为 {"id":"block.cue","type":"character","name":"角色名"}，可选 extension 只能为 V.O.、O.S.、O.C.、CONT'D，可选 dualDialogue 为布尔值。不得输出 characterId 或其他系统字段。每个 block.id 在本场必须唯一；每个 dialogue 前必须先有 character，且必须紧邻（中间只可有 parenthetical），任何广播、录音或画外对白也必须先写 character；parenthetical 只能位于 character 与 dialogue 之间，场末不能停在 character。角色 name 只写姓名或声源，不把（O.S.）等扩展重复写进 name，扩展只写入 extension。action 只写银幕上可见、可听、可执行的内容；事实说明要外化为画面、屏幕文本、道具、声音或对白，不写人物无法呈现的内心与小说式背景。动作段落短而有节奏，避免一段承载多个镜头；对白要有目的、对抗和潜台词，不复制来源长对白。`,
    'grounding-review': '只做来源忠实度与连续性审查。输出 JSON ReviewIssue 数组，每项字段严格且仅为 stableKey, category, severity, sceneKey, blockId, evidence, problem, suggestion, sourceUnitKeys。category 必须固定为 grounding；severity 只能是 critical、major、minor；sceneKey 必须等于目标场景 key；blockId 只能逐字复制目标场景已有且匹配 stable-key 正则的 block id，无法定位单块时必须写 JSON null，禁止空字符串、序号、描述或自造 id；sourceUnitKeys 必须是非空且只引用来源 key。不得增加 status、confidence、location、line、title、id 等字段。每项必须给出来源证据；合理且已确认的 add 不得误报，没有问题输出 []。',
    'dramaturgy-review': '只做戏剧审查：场景目的、冲突、动作化、节奏、人物声音与对白功能。输出 JSON ReviewIssue 数组，字段严格且仅为 stableKey, category, severity, sceneKey, blockId, evidence, problem, suggestion, sourceUnitKeys。category 必须固定为 dramaturgy；severity 只能是 critical、major、minor；sceneKey 必须等于目标场景 key；blockId 只能逐字复制目标场景已有且匹配 stable-key 正则的 block id，无法定位单块时必须写 JSON null，禁止空字符串、序号、描述或自造 id；sourceUnitKeys 必须是数组且允许 []。不得增加 status、confidence、location、line、title、id 等字段；evidence 引用目标场景文本，不臆造来源问题，没有问题输出 []。',
    'targeted-rewrite': '只修复作者选中的开放问题。输出单个 JSON 对象，字段严格且仅为 sceneKey, expectedSceneRevision, issueKeys, summary, blocks。expectedSceneRevision 必须是大于 0 的 JSON 整数，并精确复制登记上下文中目标场景的 current revision，不能使用字符串、null、0 或猜测值；sceneKey 必须等于目标场景 key，issueKeys 必须逐字复制本步全部目标问题 key。blocks 必须给出修订后的整场合法 AST，块形状和排列规则与 scene-draft 完全相同。保持场序、人物事实、来源、未授权台词与结构不变；不得输出 stableKey、status、revision、reasoning 或顺手重写别场。',
  }
  return [{ role: 'system', content: common }, { role: 'user', content: instructions[stage] }]
}

async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: any) {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence } as any)
}

/** Only the Brief caller owns the surrounding native transaction and Run lock. */
function appendBriefEvent<T extends AgentRunEventTypeV1>(
  scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T],
) {
  const event = parseAgentRunEventV1({ version: 1, runId: snapshot.run.id,
    sequence: snapshot.projection.lastSequence + 1, generation: snapshot.projection.generation,
    projectId: snapshot.run.projectId, worldGroupId: snapshot.run.worldGroupId ?? null,
    contractHash: snapshot.run.contractHash, type, payload, createdAt: Date.now() })
  return Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({ snapshot, event, scope }))
}

async function rootFor(scope: WorkspaceScope, adaptationProjectId: number) {
  const root = await db.adaptationProjects.get(adaptationProjectId)
  if (!root?.id || root.medium !== 'screenplay' || root.projectId !== scope.projectId || root.worldId !== scope.worldId || root.workId !== scope.workId) throw new Error('[screenplay-run] 剧本改编不存在或越界')
  return root
}

async function selectedContext(input: { scope: WorkspaceScope; adaptationProjectId: number; stage: ScreenplayProfessionalStageV1; sourceUnitKeys?: string[]; targetSceneKeys?: string[]; targetIssueKeys?: string[] }) {
  const root = await rootFor(input.scope, input.adaptationProjectId)
  const units = await db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).sortBy('order')
  const unitById = new Map(units.flatMap(unit => unit.id == null ? [] : [[unit.id, unit.sourceUnitKey] as const]))
  const unitKeySet = new Set(units.map(unit => unit.sourceUnitKey))
  const targetSceneKeys = [...new Set(input.targetSceneKeys ?? [])]
  const scenes = targetSceneKeys.length ? await db.screenplayScenes.where('adaptationProjectId').equals(root.id!).filter(scene => targetSceneKeys.includes(scene.stableKey)).toArray() : []
  const issues = input.targetIssueKeys?.length
    ? await db.screenplayReviewIssues.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).filter(issue => input.targetIssueKeys!.includes(issue.stableKey)).toArray()
    : []
  if (issues.length !== new Set(input.targetIssueKeys ?? []).size) throw new Error('[screenplay-run] 目标审查问题不存在或重复')
  const cards = targetSceneKeys.length
    ? await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).filter(card => targetSceneKeys.includes(card.stableKey)).toArray()
    : []
  if (input.stage === 'scene-draft') {
    if (cards.length !== targetSceneKeys.length || scenes.length) throw new Error('[screenplay-run] 逐场写作目标必须是尚未成稿的当前 Scene Card')
  } else if (['grounding-review', 'dramaturgy-review', 'targeted-rewrite'].includes(input.stage) && scenes.length !== targetSceneKeys.length) {
    throw new Error('[screenplay-run] 审查或修订的目标场景不存在或重复')
  }
  const inferred = [
    ...scenes.flatMap(scene => scene.sourceUnitIds.map(id => unitById.get(id)).filter((key): key is string => Boolean(key))),
    ...cards.flatMap(card => card.sourceUnitKeys),
    ...issues.flatMap(issue => issue.sourceUnitKeys),
  ]
  const confirmedFactSourceKeys = input.sourceUnitKeys?.length || inferred.length || input.stage === 'source-analysis'
    ? []
    : [...new Set((await db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals([root.id!, root.activeSourceManifestVersion]).filter(row => row.authorStatus === 'confirmed').toArray()).flatMap(row => row.sourceUnitKeys))]
  const primarySourceKeys = screenplaySourceAnalysisUnitsV1(units).map(unit => unit.sourceUnitKey)
  const sourceUnitKeys = [...new Set(input.sourceUnitKeys?.length
    ? input.sourceUnitKeys
    : inferred.length
      ? inferred
      : confirmedFactSourceKeys.length
        ? confirmedFactSourceKeys
        : primarySourceKeys)]
  if (!sourceUnitKeys.length || sourceUnitKeys.some(key => !unitKeySet.has(key))) throw new Error('[screenplay-run] 来源选择越过当前 manifest')
  return { root, sourceUnitKeys, scenes, issues, cards, sourceUnits: units.filter(unit => sourceUnitKeys.includes(unit.sourceUnitKey)) }
}

/** B31a：改编阶段输入预算跟随已绑定连接的已证实容量（按本阶段最坏两次调用
 * 预留输出），不再使用固定 48k 应用额度。容量未知时保留缺省参考，仍由请求级
 * assemble/admission 兜底；作者显式上限不被放大。 */
const SCREENPLAY_STAGE_DEFAULT_INPUT_TOKENS_V1 = 48_000

export async function screenplayStageInputBudgetV1(input: {
  aiConfig?: AIConfig
  projectId: number
  category: string
  outputReservation: number
}): Promise<number> {
  const resolved = input.aiConfig
    ?? resolveRequestConfig(useAIConfigStore.getState().config, { category: input.category, projectId: input.projectId }).config
  try {
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    // 已证实容量更大时按容量；保守/未知容量不得低于原参考，避免把既有可用
    // 任务压回更小的窗口。固定值只是下限参考，不再是上限。
    if (value != null) return Math.max(SCREENPLAY_STAGE_DEFAULT_INPUT_TOKENS_V1, value)
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省参考，不放大作者上限。
  }
  return SCREENPLAY_STAGE_DEFAULT_INPUT_TOKENS_V1
}

function assertPrerequisites(stage: ScreenplayProfessionalStageV1, root: Awaited<ReturnType<typeof rootFor>>, counts: { facts: number; edges: number; decisions: number; beats: number; cards: number; scenes: number; issues: number }, targets: { scenes: number; issues: number }) {
  if (stage !== 'source-analysis' && counts.facts === 0) throw new Error('[screenplay-run] 请先完成来源事实分析')
  if (stage === 'adaptation-brief' && counts.edges === 0) throw new Error('[screenplay-run] 请先确认因果图')
  if (['decision-pass', 'beat-sheet', 'scene-card', 'scene-draft', 'grounding-review', 'dramaturgy-review', 'targeted-rewrite'].includes(stage) && root.briefSourceManifestVersion !== root.activeSourceManifestVersion) throw new Error('[screenplay-run] 请先确认当前来源版本的改编 Brief')
  if (['beat-sheet', 'scene-card', 'scene-draft', 'grounding-review', 'dramaturgy-review', 'targeted-rewrite'].includes(stage) && counts.decisions === 0) throw new Error('[screenplay-run] 请先确认改编决定')
  if (['scene-card', 'scene-draft', 'grounding-review', 'dramaturgy-review', 'targeted-rewrite'].includes(stage) && counts.beats === 0) throw new Error('[screenplay-run] 请先确认 Beat Sheet')
  if (['scene-draft', 'grounding-review', 'dramaturgy-review', 'targeted-rewrite'].includes(stage) && counts.cards === 0) throw new Error('[screenplay-run] 请先确认 Scene Cards')
  if (['scene-draft', 'grounding-review', 'dramaturgy-review'].includes(stage) && targets.scenes === 0) throw new Error('[screenplay-run] 本步必须选择目标场景或 Scene Card')
  if (stage === 'targeted-rewrite' && (targets.scenes !== 1 || targets.issues === 0)) throw new Error('[screenplay-run] 定点改写必须选择一场及其开放问题')
}

function contract(scope: WorkspaceScope, stage: ScreenplayProfessionalStageV1, inputBudgetTokens: number) {
  const config = STAGES[stage]; const skill = getAgentSkillV1(config.skillId)
  return {
    version: 1 as const,
    objective: `${config.role}执行剧本专业生产阶段 ${stage}，产出候选并等待作者确认`,
    workflowKind: 'plan-execute' as const,
    scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: { contextSourceKeys: [...skill.contextSourceKeys], writeTargets: skill.writeTargets.map(target => ({ table: target.table, fields: [...target.fields], mode: 'author-confirmed' as const })) },
    executionBindings: [{ stepId: config.stepId, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: { maxModelCalls: 2, maxToolCalls: 0, maxInputTokens: inputBudgetTokens, maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) * 2, maxAttemptsPerStep: 2, maxProtocolErrors: 1 },
    acceptance: [
      { id: `${config.stepId}.candidate`, kind: 'output-present' as const, required: true },
      { id: `${config.stepId}.author`, kind: 'author-confirmed' as const, required: true },
      { id: `${config.stepId}.post-state`, kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{ id: `${config.stepId}.terminal`, kind: 'terminal' as const, verifier: `screenplay-${stage}-terminal-v1`, criterionIds: [`${config.stepId}.candidate`, `${config.stepId}.author`, `${config.stepId}.post-state`] }],
    failurePolicy: { onProtocolError: 'retry' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

class ScreenplaySourceChangedError extends Error {
  constructor() { super('[screenplay-run] 来源或目标版本已变化，本次请求未派发，请检查后重新明确开始。'); this.name = 'ScreenplaySourceChangedError' }
}

export async function previewScreenplayProfessionalSelectionV1(input: Parameters<typeof selectedContext>[0]) {
  const selected = await selectedContext(input)
  if (selected.root.status === 'complete') throw new Error('请先重新打开剧本审校')
  if ((await inspectAdaptationFreshness(selected.root.id!)).status !== 'unchanged') throw new Error('[screenplay-run] 来源已变化或缺失，请先同步')
  const key = [selected.root.id!, selected.root.activeSourceManifestVersion] as [number, number]
  const [factRows, edgeRows, decisionRows, beatRows, cardRows, scenes, issues] = await Promise.all([
    db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.authorStatus === 'confirmed').toArray(),
    db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.authorStatus === 'confirmed').toArray(),
    db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.authorStatus === 'confirmed').toArray(),
    db.screenplayBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
    db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(),
    db.screenplayScenes.where('adaptationProjectId').equals(selected.root.id!).count(),
    db.screenplayReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).filter(row => row.status === 'open').count(),
  ])
  assertPrerequisites(input.stage, selected.root, {
    facts: factRows.length,
    edges: edgeRows.length,
    decisions: decisionRows.length,
    beats: beatRows.length,
    cards: cardRows.length,
    scenes,
    issues,
  }, { scenes: input.stage === 'scene-draft' ? (input.targetSceneKeys?.length ?? 0) : selected.scenes.length, issues: selected.issues.length })
  return { selected, factRows, decisionRows, beatRows, cardRows }
}

export async function generateScreenplayProfessionalCandidateV1(input: {
  scope: WorkspaceScope
  adaptationProjectId: number
  stage: ScreenplayProfessionalStageV1
  sourceUnitKeys?: string[]
  targetSceneKeys?: string[]
  targetIssueKeys?: string[]
  authorInstruction?: string
  aiConfig?: AIConfig
  runAI?: (messages: ChatMessage[]) => Promise<string>
  signal?: AbortSignal
  authority?: {
    onRunPrepared: (runId: number) => Promise<void>
    assertMayDispatch: () => Promise<void>
  }
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ScreenplayProfessionalCandidateV1 }> {
  const callbackReceiver = input
  const runAI = input.runAI
  input = { ...input, scope: { ...input.scope }, aiConfig: input.aiConfig ? { ...input.aiConfig } : undefined,
    sourceUnitKeys: input.sourceUnitKeys?.slice(), targetSceneKeys: input.targetSceneKeys?.slice(), targetIssueKeys: input.targetIssueKeys?.slice() }
  if (!input.aiConfig && !input.runAI) throw new Error('[screenplay-run] 缺少 AI 配置')
  const { selected, factRows, decisionRows, beatRows, cardRows } = await previewScreenplayProfessionalSelectionV1(input)
  const config = STAGES[input.stage]; const skill = getAgentSkillV1(config.skillId)
  const outputReservation = requireFixedBudgetValueV1(skill.maxOutputTokens) * 2
  const inputBudgetTokens = await screenplayStageInputBudgetV1({
    aiConfig: input.aiConfig, projectId: input.scope.projectId, category: config.category, outputReservation,
  })
  await input.authority?.assertMayDispatch()
  input.signal?.throwIfAborted()
  let snapshot = await createAgentRunV1({ scope: input.scope, worldGroupId: null, contract: contract(input.scope, input.stage, inputBudgetTokens) })
  await input.authority?.onRunPrepared(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: config.stepId })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: config.stepId, attempt: 1 })
  try {
  const assembled = await assembleContext({
    projectId: input.scope.projectId, scope: input.scope, sourceKeys: [...skill.contextSourceKeys], adaptationProjectId: selected.root.id!,
    adaptationSourceManifestVersion: selected.root.activeSourceManifestVersion, adaptationSourceUnitKeys: selected.sourceUnitKeys,
    screenplaySceneIds: selected.scenes.map(scene => scene.id!), modelConfig: input.aiConfig, provider: input.aiConfig?.provider, model: input.aiConfig?.model, inputBudgetMaxTokens: inputBudgetTokens,
  })
  const contextManifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: config.stepId, attempt: 1, projectId: input.scope.projectId, worldGroupId: null, declaredSourceKeys: [...skill.contextSourceKeys], assembled, readerVersion: `screenplay-${input.stage}-context-v1` })
  snapshot = await append(input.scope, snapshot, 'context.assembled', { stepId: config.stepId, attempt: 1, manifestHash: contextManifest.manifestHash })
  const targetKeys = input.stage === 'targeted-rewrite' ? selected.issues.map(issue => issue.stableKey) : [...new Set(input.targetSceneKeys ?? [])]
  const beatSectionByKey = new Map(beatRows.map(row => [row.stableKey, row.sectionKey]))
  const messages = prompt(input.stage, assembled.text, targetKeys, input.authorInstruction ?? '', selected.root.targetSpec, {
    sourceUnitKeys: [...selected.sourceUnitKeys],
    factKeys: factRows.map(row => row.stableKey).sort(),
    decisionKeys: decisionRows.map(row => row.stableKey).sort(),
    beatKeys: beatRows.map(row => row.stableKey).sort(),
    sceneCardKeys: cardRows.map(row => row.stableKey).sort(),
    sceneCardPlanSectionKeys: Object.fromEntries(cardRows.map(row => [row.stableKey, beatSectionByKey.get(row.beatKey) ?? ''])),
  })
  const runModel = async (attemptMessages: ChatMessage[], attempt: number) => {
    await input.authority?.assertMayDispatch()
    const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot, stepId: config.stepId, attempt,
      contextManifestHash: contextManifest.manifestHash, messages: attemptMessages })
    snapshot = prepared.snapshot
    // This preflight rejects drift already visible before this request. It is
    // not an atomic lock across the async freshness read and the send boundary.
    const currentRoot = await db.adaptationProjects.get(selected.root.id!)
    if (!currentRoot || currentRoot.medium !== 'screenplay' || currentRoot.projectId !== input.scope.projectId
      || currentRoot.worldId !== input.scope.worldId || currentRoot.workId !== input.scope.workId
      || currentRoot.revision !== selected.root.revision || currentRoot.sourceWorkId !== selected.root.sourceWorkId
      || currentRoot.activeSourceManifestVersion !== selected.root.activeSourceManifestVersion
      || currentRoot.activeSourceManifestHash !== selected.root.activeSourceManifestHash
      || (await inspectAdaptationFreshness(selected.root.id!)).status !== 'unchanged') throw new ScreenplaySourceChangedError()
    await input.authority?.assertMayDispatch()
    input.signal?.throwIfAborted()
    snapshot = await append(input.scope, snapshot, 'model.requested', { stepId: config.stepId, attempt, bindingHash: await hashCanonicalValue(snapshot.contract.executionBindings?.[0]) })
    const result: ChatResult = { beforeModelDispatch: async () => { input.signal?.throwIfAborted() } }
    let output: string
    try { output = await (runAI ? runAI.call(callbackReceiver, attemptMessages) : chat(attemptMessages, input.aiConfig!, { category: config.category, projectId: input.scope.projectId, configOverrides: { maxTokens: 0 }, contextOverflowPolicy: 'reject' }, input.signal, result)) }
    catch (error) {
      if (input.signal?.aborted && result.requestLifecycle?.phase === 'pre-dispatch') throw error
      const failed = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
      try { snapshot = await append(input.scope, failed.snapshot, 'run.paused', { reason: `screenplay-${input.stage}-model-outcome-unknown`, recoverable: false }) }
      catch (persistenceFailure) {
        throw Object.assign(new Error('[screenplay-run] 请求结果未知，任务暂停证据未能完整保存。'), { cause: failed.report, persistenceFailures: [persistenceFailure] })
      }
      throw failed.report
    }
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result })
    snapshot = await append(input.scope, snapshot, 'model.responded', { stepId: config.stepId, attempt, outputHash: await hashCanonicalValue({ raw: output }) })
    if (input.signal?.aborted) throw new Error('本次生成已取消，迟到结果未采纳')
    return output
  }
  let finalMessages = messages
  let finalAttempt = 1
  let raw = await runModel(messages, 1)
  let payload: ScreenplayProfessionalPayloadV1
  const parseAndCheckPayload = async (output: string) => {
    const parsed = parseScreenplayProfessionalPayloadV1(input.stage, normalizeScreenplayProviderKeysV1(input.stage, parseScreenplayModelJsonV1(output)))
    if (input.stage === 'scene-draft') await assertSceneCandidateMatchesCardV1(input.scope, parsed as ScreenplaySceneCandidateV1)
    return parsed
  }
  try { payload = await parseAndCheckPayload(raw) }
  catch (firstError) {
    const issue = firstError instanceof Error ? firstError.message : String(firstError)
    snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: config.stepId, attempt: 1, code: `screenplay-${input.stage}-repairable-protocol`, retryable: true, category: 'protocol', action: 'retry' })
    snapshot = await append(input.scope, snapshot, 'step.started', { stepId: config.stepId, attempt: 2 })
    finalAttempt = 2
    finalMessages = [
      ...messages,
      {
        role: 'user',
        content: [
          '上一次输出未通过严格协议。只修复协议，不改变创作意图；重新输出完整且唯一的 JSON 值。',
          `校验错误：${issue.slice(0, 1_000)}`,
          `待修复输出：${raw}`,
          input.stage === 'scene-draft'
            ? '逐块修复规则：删除没有对白的悬空 character；每个 dialogue 前补上正确角色的 character，或把本来就是动作描写的伪 dialogue 改为 action；character 与 dialogue 之间只能有 parenthetical；不得把角色姓名写进 dialogue 文本；重新检查完整 blocks 序列。'
            : '',
          '再次逐项核对字段闭集、合法引用键清单、非空数组、stable key 与数字类型。不要解释。',
        ].filter(Boolean).join('\n\n'),
      },
    ]
    raw = await runModel(finalMessages, 2)
    try { payload = await parseAndCheckPayload(raw) }
    catch (error) {
      snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: config.stepId, attempt: 2, code: `screenplay-${input.stage}-protocol-failed`, retryable: false, category: 'protocol', action: 'fail' })
      await append(input.scope, snapshot, 'run.failed', { code: `screenplay-${input.stage}-protocol-failed`, retryable: false })
      throw error
    }
  }
  const body = {
    version: 1 as const, kind: 'screenplay-professional-candidate' as const, portable: false as const, stage: input.stage,
    projectId: input.scope.projectId, worldId: input.scope.worldId, workId: input.scope.workId, adaptationProjectId: selected.root.id!, adaptationRevision: selected.root.revision,
    sourceManifestVersion: selected.root.activeSourceManifestVersion, sourceManifestHash: selected.root.activeSourceManifestHash, sourceUnitKeys: selected.sourceUnitKeys,
    targetSceneKeys: [...new Set(input.targetSceneKeys ?? [])], targetIssueKeys: [...new Set(input.targetIssueKeys ?? [])],
    targetSceneRevisions: Object.fromEntries([...new Set(input.targetSceneKeys ?? [])].map(key => [key, selected.scenes.find(scene => scene.stableKey === key)?.revision ?? 0])),
    contextManifestHash: contextManifest.manifestHash, promptHash: await hashCanonicalValue(finalMessages), modelOutputHash: await hashCanonicalValue({ raw }), payload, payloadHash: await hashCanonicalValue(payload),
  }
  const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
  input.signal?.throwIfAborted()
  const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, resumePayload: candidate }); snapshot = saved.snapshot
  input.signal?.throwIfAborted()
  snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId: config.stepId, attempt: finalAttempt, candidateHash: candidate.candidateHash, requiresConfirmation: true })
  return { snapshot, candidate }
  } catch (error) {
    try {
      const current = await readAgentRunV1(input.scope, snapshot.run.id)
      if (current.projection.state === 'running') {
        if (error instanceof ScreenplaySourceChangedError) await append(input.scope, current, 'run.paused', { reason: 'screenplay-source-stale-before-model', recoverable: false })
        else await append(input.scope, current, input.signal?.aborted ? 'run.cancelled' : 'run.failed', input.signal?.aborted ? { reason: 'author-cancelled' } : { code: `screenplay-${input.stage}-preparation-or-persistence-failed`, retryable: false })
      }
    } catch (persistenceFailure) {
      throw Object.assign(new Error('[screenplay-run] 原失败与任务状态未能完整保存，请检查原错误及存储。'), { cause: error, persistenceFailures: [persistenceFailure] })
    }
    throw error
  }
}

async function parseCandidate(value: unknown): Promise<ScreenplayProfessionalCandidateV1> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('[screenplay-run] 候选检查点无效')
  const row = value as ScreenplayProfessionalCandidateV1
  if (row.version !== 1 || row.kind !== 'screenplay-professional-candidate' || row.portable !== false || !Object.prototype.hasOwnProperty.call(STAGES, row.stage)) throw new Error('[screenplay-run] 候选类型无效')
  parseScreenplayProfessionalPayloadV1(row.stage, row.payload)
  if (await hashCanonicalValue(row.payload) !== row.payloadHash) throw new Error('[screenplay-run] 候选 payload hash 不匹配')
  const { candidateHash: _candidateHash, ...body } = row
  if (await hashCanonicalValue(body) !== row.candidateHash) throw new Error('[screenplay-run] 候选 hash 不匹配')
  return row
}

async function latest(scope: WorkspaceScope, runId: number): Promise<{ candidate: ScreenplayProfessionalCandidateV1; intent: ScreenplayProfessionalIntentV1 | null }> {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint) throw new Error('[screenplay-run] 运行缺少可验证检查点')
  return parseProfessionalCheckpointV1(checkpoint.resumePayload)
}

export async function readScreenplayProfessionalRunV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const value = await latest(scope, runId)
  const { candidate } = value
  if (candidate.projectId !== scope.projectId || candidate.worldId !== scope.worldId || candidate.workId !== scope.workId) {
    throw new Error('[screenplay-run] 候选越过当前 Work')
  }
  return { snapshot, ...value }
}

async function parseProfessionalCheckpointV1(payload: unknown): Promise<{ candidate: ScreenplayProfessionalCandidateV1; intent: ScreenplayProfessionalIntentV1 | null }> {
  const value = payload as any
  if (value?.kind === 'screenplay-professional-intent') {
    const candidate = await parseCandidate(value.candidate)
    const authorPayload = parseScreenplayProfessionalPayloadV1(candidate.stage, value.authorPayload)
    if (await hashCanonicalValue(authorPayload) !== value.authorPayloadHash) throw new Error('[screenplay-run] 作者 payload hash 不匹配')
    const { intentHash: _intentHash, ...body } = value
    if (await hashCanonicalValue(body) !== value.intentHash) throw new Error('[screenplay-run] 采纳意图 hash 不匹配')
    return { candidate, intent: value as ScreenplayProfessionalIntentV1 }
  }
  return { candidate: await parseCandidate(value), intent: null }
}

async function assertFresh(scope: WorkspaceScope, candidate: ScreenplayProfessionalCandidateV1) {
  const root = await rootFor(scope, candidate.adaptationProjectId)
  if (root.revision !== candidate.adaptationRevision || root.activeSourceManifestVersion !== candidate.sourceManifestVersion || root.activeSourceManifestHash !== candidate.sourceManifestHash) throw new Error('[screenplay-run] 改编根或来源已变化，候选 stale')
  if ((await inspectAdaptationFreshness(root.id!)).status !== 'unchanged') throw new Error('[screenplay-run] 来源内容已变化，候选 stale')
  const scenes = candidate.targetSceneKeys.length ? await db.screenplayScenes.where('adaptationProjectId').equals(root.id!).filter(scene => candidate.targetSceneKeys.includes(scene.stableKey)).toArray() : []
  if (candidate.stage === 'scene-draft') {
    if (scenes.length || candidate.targetSceneKeys.some(key => candidate.targetSceneRevisions[key] !== 0)) throw new Error('[screenplay-run] Scene Card 已成稿，候选 stale')
  } else if (scenes.length !== candidate.targetSceneKeys.length || scenes.some(scene => candidate.targetSceneRevisions[scene.stableKey] !== scene.revision)) throw new Error('[screenplay-run] 目标场景已变化，候选 stale')
  return root
}

async function writeFormal(scope: WorkspaceScope, intent: ScreenplayProfessionalIntentV1, assertCommitAuthority?: () => Promise<void>): Promise<void> {
  const candidate = intent.candidate; const root = await assertFresh(scope, candidate); const payload = intent.authorPayload
  if (candidate.stage === 'source-analysis') {
    await adoptAdaptationSourceFactsV1({ scope, adaptationProjectId: root.id!, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, items: (payload as AdaptationSourceFactCandidateV1[]).map(item => ({ candidate: item, authorStatus: 'confirmed' })), replaceExisting: false, assertCommitAuthority }); return
  }
  if (candidate.stage === 'causal-graph') {
    await adoptAdaptationCausalEdgesV1({ scope, adaptationProjectId: root.id!, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, items: (payload as AdaptationCausalEdgeCandidateV1[]).map(item => ({ candidate: item, authorStatus: 'confirmed' })), assertCommitAuthority }); return
  }
  if (candidate.stage === 'adaptation-brief') {
    const saved = await saveAdaptationBriefDraft({ adaptationProjectId: root.id!, brief: payload as AdaptationBriefV1, expectedRevision: root.revision })
    await confirmAdaptationBrief({ adaptationProjectId: root.id!, expectedRevision: saved.revision }); return
  }
  if (candidate.stage === 'decision-pass') {
    await adoptAdaptationDecisionsV1({ scope, adaptationProjectId: root.id!, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, items: (payload as AdaptationDecisionCandidateV1[]).map(item => ({ candidate: item, authorStatus: 'confirmed' })), assertCommitAuthority }); return
  }
  if (candidate.stage === 'beat-sheet') {
    await adoptScreenplayBeatsV1({ scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, allowReplaceDownstream: intent.allowReplaceDownstream, candidates: payload as ScreenplayBeatCandidateV1[], assertCommitAuthority }); return
  }
  if (candidate.stage === 'scene-card') {
    await adoptScreenplaySceneCardsV1({ scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, allowReplaceDownstream: intent.allowReplaceDownstream, candidates: payload as ScreenplaySceneCardCandidateV1[], assertCommitAuthority }); return
  }
  if (candidate.stage === 'scene-draft') {
    const scene = payload as ScreenplaySceneCandidateV1
    await assertSceneCandidateMatchesCardV1(scope, scene)
    const expectedPlanHash = await hashCanonicalValue(root.plan)
    await adoptScreenplaySceneBatchV1({ scope, adaptationProjectId: root.id!, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion, expectedPlanHash, candidates: [scene], assertCommitAuthority }); return
  }
  if (candidate.stage === 'grounding-review' || candidate.stage === 'dramaturgy-review') {
    await adoptScreenplayReviewIssuesV1({
      scope, expectedAdaptationRevision: root.revision, sourceManifestVersion: root.activeSourceManifestVersion,
      category: candidate.stage === 'grounding-review' ? 'grounding' : 'dramaturgy', targetSceneKeys: candidate.targetSceneKeys,
      expectedSceneRevisions: candidate.targetSceneRevisions, candidates: payload as ScreenplayReviewIssueCandidateV1[], assertCommitAuthority,
    }); return
  }
  await applyScreenplayRewriteV1({ scope, expectedAdaptationRevision: root.revision, candidate: payload as ScreenplayRewritePatchCandidateV1, assertCommitAuthority })
}

function modelFields<T extends Record<string, any>>(row: T, keys: readonly string[]): Record<string, unknown> {
  return Object.fromEntries(keys.map(key => [key, structuredClone(row[key])]))
}

async function selectedRowsMatch(rows: Array<Record<string, any>>, payload: Array<Record<string, any>>, keys: readonly string[]): Promise<boolean> {
  const byKey = new Map(rows.map(row => [row.stableKey, row]))
  const actual = payload.map(item => byKey.get(item.stableKey)).filter(Boolean) as Array<Record<string, any>>
  return actual.length === payload.length
    && await hashCanonicalValue(actual.map(row => modelFields(row, keys))) === await hashCanonicalValue(payload.map(row => modelFields(row, keys)))
}

/** Detects the narrow crash window after the domain transaction committed but before adoption.committed was appended. */
async function formalAlreadyApplied(scope: WorkspaceScope, intent: ScreenplayProfessionalIntentV1): Promise<boolean> {
  const candidate = intent.candidate
  const root = await rootFor(scope, candidate.adaptationProjectId)
  const payload = intent.authorPayload as any
  const key = [candidate.adaptationProjectId, candidate.sourceManifestVersion] as [number, number]
  if (candidate.stage === 'source-analysis') {
    if (root.revision !== candidate.adaptationRevision + 1) return false
    const rows = await db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).toArray()
    return selectedRowsMatch(rows, payload, FACT_KEYS)
  }
  if (candidate.stage === 'causal-graph') {
    if (root.revision !== candidate.adaptationRevision + 1) return false
    return selectedRowsMatch(await db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload, EDGE_KEYS)
  }
  if (candidate.stage === 'adaptation-brief') {
    return root.revision === candidate.adaptationRevision + 2
      && root.briefSourceManifestVersion === candidate.sourceManifestVersion
      && await hashCanonicalValue(root.brief) === await hashCanonicalValue(payload)
  }
  if (candidate.stage === 'decision-pass') {
    if (root.revision !== candidate.adaptationRevision + 1) return false
    return selectedRowsMatch(await db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload, DECISION_KEYS)
  }
  if (candidate.stage === 'beat-sheet') {
    if (root.revision !== candidate.adaptationRevision + 1) return false
    return selectedRowsMatch(await db.screenplayBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload, SCREENPLAY_BEAT_CANDIDATE_KEYS_V1)
  }
  if (candidate.stage === 'scene-card') {
    if (root.revision !== candidate.adaptationRevision + 1) return false
    return selectedRowsMatch(await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload, SCREENPLAY_SCENE_CARD_CANDIDATE_KEYS_V1)
  }
  if (candidate.stage === 'scene-draft') {
    if (root.revision !== candidate.adaptationRevision) return false
    const scene = await db.screenplayScenes.where('adaptationProjectId').equals(root.id!).filter(row => row.stableKey === payload.stableKey).first()
    if (!scene || scene.revision !== 1) return false
    const units = await db.adaptationSourceUnits.where('[adaptationProjectId+manifestVersion]').equals(key).toArray()
    const sourceKeyById = new Map(units.flatMap(unit => unit.id == null ? [] : [[unit.id, unit.sourceUnitKey] as const]))
    const actual = {
      ...modelFields(scene, SCENE_KEYS.filter(field => field !== 'sourceUnitKeys' && field !== 'blocks')),
      sourceUnitKeys: scene.sourceUnitIds.map(id => sourceKeyById.get(id)),
      blocks: scene.blocks.map(block => block.type === 'character'
        ? { id: block.id, type: block.type, name: block.name, ...(block.extension ? { extension: block.extension } : {}), ...(block.dualDialogue ? { dualDialogue: true } : {}) }
        : structuredClone(block)),
    }
    const expected = { ...payload, blocks: payload.blocks.map((block: any) => block.type === 'character' ? { ...block, characterResourceKey: undefined } : block) }
    return await hashCanonicalValue(actual) === await hashCanonicalValue(expected)
  }
  if (candidate.stage === 'grounding-review' || candidate.stage === 'dramaturgy-review') {
    if (root.revision !== candidate.adaptationRevision + 1) return false
    const field = candidate.stage === 'grounding-review' ? 'groundingReviewRevision' : 'dramaturgyReviewRevision'
    const scenes = await db.screenplayScenes.where('adaptationProjectId').equals(root.id!).filter(scene => candidate.targetSceneKeys.includes(scene.stableKey)).toArray()
    if (scenes.length !== candidate.targetSceneKeys.length || scenes.some(scene => scene[field] !== scene.revision)) return false
    return selectedRowsMatch(await db.screenplayReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).toArray(), payload, SCREENPLAY_REVIEW_ISSUE_CANDIDATE_KEYS_V1)
  }
  if (root.revision !== candidate.adaptationRevision) return false
  const scene = await db.screenplayScenes.where('adaptationProjectId').equals(root.id!).filter(row => row.stableKey === payload.sceneKey).first()
  if (!scene || scene.revision !== payload.expectedSceneRevision + 1 || scene.summary !== payload.summary || await hashCanonicalValue(scene.blocks) !== await hashCanonicalValue(payload.blocks)) return false
  const issues = await db.screenplayReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).toArray()
  return payload.issueKeys.every((issueKey: string) => issues.some(issue => issue.stableKey === issueKey && issue.status === 'resolved'))
}

async function postStateHash(scope: WorkspaceScope, candidate: ScreenplayProfessionalCandidateV1): Promise<string> {
  const key = [candidate.adaptationProjectId, candidate.sourceManifestVersion] as [number, number]
  if (candidate.stage === 'source-analysis') return hashCanonicalValue(await db.adaptationSourceFacts.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'causal-graph') return hashCanonicalValue(await db.adaptationCausalEdges.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'adaptation-brief') return hashCanonicalValue((await rootFor(scope, candidate.adaptationProjectId)).brief)
  if (candidate.stage === 'decision-pass') return hashCanonicalValue(await db.adaptationDecisions.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'beat-sheet') return hashCanonicalValue(await db.screenplayBeats.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'scene-card') return hashCanonicalValue(await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals(key).toArray())
  if (candidate.stage === 'scene-draft' || candidate.stage === 'targeted-rewrite') return hashCanonicalValue(await db.screenplayScenes.where('adaptationProjectId').equals(candidate.adaptationProjectId).filter(scene => candidate.targetSceneKeys.includes(scene.stableKey)).toArray())
  return hashCanonicalValue(await db.screenplayReviewIssues.where('[adaptationProjectId+manifestVersion]').equals(key).filter(issue => candidate.targetSceneKeys.includes(issue.sceneKey)).toArray())
}

/** Freeze authorization first; Brief content, confirmation and terminal evidence
 * then commit together. No current-value equality can manufacture an adoption. */
async function adoptScreenplayBriefAtomically(
  input: Parameters<typeof adoptScreenplayProfessionalCandidateV1>[0], loaded: AgentRunSnapshotV1,
  initial: Awaited<ReturnType<typeof latest>>,
): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ScreenplayProfessionalCandidateV1; receiptHash: string }> {
  const candidate = initial.candidate
  const stepId = STAGES[candidate.stage].stepId
  let intent = initial.intent
  if (intent) {
    if (input.authorPayload !== undefined
      && await hashCanonicalValue(parseScreenplayProfessionalPayloadV1(candidate.stage, input.authorPayload)) !== intent.authorPayloadHash) {
      throw new Error('[screenplay-run] 已冻结的作者 Brief 不能由恢复输入替换')
    }
    if (input.allowReplaceDownstream === true && !intent.allowReplaceDownstream) {
      throw new Error('[screenplay-run] 恢复不能扩大已冻结的替换授权')
    }
  } else {
    if (loaded.projection.state !== 'awaiting_confirmation') throw new Error('[screenplay-run] Brief 不在作者确认边界')
    await assertFresh(input.scope, candidate)
    const authorPayload = parseScreenplayProfessionalPayloadV1(candidate.stage, input.authorPayload ?? candidate.payload)
    const body = { version: 1 as const, kind: 'screenplay-professional-intent' as const, ...(input.allowReplaceDownstream ? { allowReplaceDownstream: true } : {}),
      ...(input.authority ? { operationId: input.authority.operationId } : {}),
      candidate, authorPayload, authorPayloadHash: await hashCanonicalValue(authorPayload) }
    intent = { ...body, intentHash: await hashCanonicalValue(body) }
    loaded = (await createAgentRunCheckpointV1({ ...input.authority?.checkpoint, scope: input.scope, runId: loaded.run.id,
      expectedLastSequence: loaded.projection.lastSequence, resumePayload: intent })).snapshot
  }
  const frozen = intent
  const result = await withAgentRunMutationLockV1(input.runId, () => db.transaction('rw',
    agentRunScopeTransactionTablesV1(input.runId, ...adaptationBriefTransactionTablesV1(),
      db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.screenplayScenes), async () => {
      let snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId)
      if (!checkpoint) throw new Error('[screenplay-run] Brief 缺少原检查点')
      // Await the native reader normally; keep only pure payload hashing alive.
      const current = await Dexie.waitFor(parseProfessionalCheckpointV1(checkpoint.resumePayload))
      if (current.candidate.candidateHash !== candidate.candidateHash || current.intent?.intentHash !== frozen.intentHash
        || snapshot.projection.generation !== loaded.projection.generation
        || snapshot.projection.contractHash !== loaded.projection.contractHash) {
        throw new Error('[screenplay-run] Brief 原运行、候选或冻结意图已变化')
      }
      if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) {
        return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
      }
      await input.authority?.assertCommitAuthority()
      if (!['awaiting_confirmation', 'running', 'verifying'].includes(snapshot.projection.state)
        || snapshot.projection.lastSequence !== loaded.projection.lastSequence
        || snapshot.projection.steps[stepId]?.candidateHash !== candidate.candidateHash) {
        throw new Error('[screenplay-run] Brief 当前运行前缀不可继续采纳')
      }
      if (snapshot.projection.state === 'awaiting_confirmation') {
        await assertFresh(input.scope, candidate)
        snapshot = await appendBriefEvent(input.scope, snapshot, 'confirmation.recorded',
          { stepId, candidateHash: candidate.candidateHash, decision: 'adopt' })
      }
      if (snapshot.projection.steps[stepId]?.confirmation !== 'adopt') throw new Error('[screenplay-run] Brief 缺少原作者确认')
      const starts = snapshot.events.filter(event => event.type === 'adoption.started'
        && event.generation === snapshot.projection.generation && event.payload.stepId === stepId
        && event.payload.candidateHash === candidate.candidateHash)
      if (starts.some(event => event.type === 'adoption.started'
        && event.payload.intentHash != null && event.payload.intentHash !== frozen.intentHash)) {
        throw new Error('[screenplay-run] Brief 开始事件与冻结意图不匹配')
      }
      if (!starts.length) {
        snapshot = await appendBriefEvent(input.scope, snapshot, 'adoption.started',
          { stepId, candidateHash: candidate.candidateHash, intentHash: frozen.intentHash })
        await Dexie.waitFor(Promise.resolve(input.onDurableBoundary?.('adoption.started', structuredClone(snapshot))))
      }
      let adoptionHash = snapshot.projection.steps[stepId]?.adoptionHash
      if (!adoptionHash) {
        // Existing +1/+2 rows without adoption evidence remain stale: they may
        // belong to another author. New failures roll this entire write back.
        await writeFormal(input.scope, frozen)
        await Dexie.waitFor(Promise.resolve(input.onDurableBoundary?.('formal.written', structuredClone(snapshot))))
      }
      const root = await rootFor(input.scope, candidate.adaptationProjectId)
      if (root.revision !== candidate.adaptationRevision + 2
        || root.activeSourceManifestVersion !== candidate.sourceManifestVersion
        || root.activeSourceManifestHash !== candidate.sourceManifestHash
        || root.briefSourceManifestVersion !== candidate.sourceManifestVersion
        || (await inspectAdaptationFreshness(root.id!)).status !== 'unchanged'
        || await Dexie.waitFor(hashCanonicalValue(root.brief)) !== frozen.authorPayloadHash) {
        throw new Error('[screenplay-run] Brief 已采纳后态或来源已变化，不能补签')
      }
      const stateHash = await Dexie.waitFor(hashCanonicalValue(root.brief))
      const expectedAdoption = await Dexie.waitFor(hashCanonicalValue({ intentHash: frozen.intentHash, stateHash }))
      if (adoptionHash && adoptionHash !== expectedAdoption) throw new Error('[screenplay-run] Brief 后态与原采纳证据不匹配')
      if (!adoptionHash) {
        adoptionHash = expectedAdoption
        snapshot = await appendBriefEvent(input.scope, snapshot, 'adoption.committed',
          { stepId, candidateHash: candidate.candidateHash, adoptionHash })
        await Dexie.waitFor(Promise.resolve(input.onDurableBoundary?.('adoption.committed', structuredClone(snapshot))))
      }
      if (snapshot.projection.steps[stepId]?.status === 'running') {
        snapshot = await appendBriefEvent(input.scope, snapshot, 'step.succeeded',
          { stepId, attempt: snapshot.projection.steps[stepId]?.attempt ?? 1, outputHash: adoptionHash })
      }
      if (snapshot.projection.state === 'running') {
        snapshot = await appendBriefEvent(input.scope, snapshot, 'verification.started',
          { verifierSetVersion: `screenplay-adaptation-brief-terminal-v1` })
      }
      const receipt = await Dexie.waitFor(createVerificationReceiptV1({
        version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash,
        contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash], adoptionEventIds: [],
        postStateHash: stateHash, verifierSetVersion: `screenplay-adaptation-brief-terminal-v1`, criteria: [
          { id: `${stepId}.candidate`, status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
          { id: `${stepId}.author`, status: 'passed', evidenceRefs: [`intent:${frozen.intentHash}`] },
          { id: `${stepId}.post-state`, status: 'passed', evidenceRefs: [`post-state:${stateHash}`] },
        ], acceptedAt: Date.now(),
      }))
      snapshot = await appendBriefEvent(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
      await input.authority?.assertCommitAuthority()
      return { snapshot, candidate, receiptHash: receipt.receiptHash }
    }))
  // This callback observes a committed terminal, so a host failure here cannot
  // leave a successful Brief hidden behind an unfinished Run.
  await input.onDurableBoundary?.('verification.accepted', structuredClone(result.snapshot))
  return result
}

export async function adoptScreenplayProfessionalCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  authorPayload?: ScreenplayProfessionalPayloadV1
  allowReplaceDownstream?: boolean
  authority?: { operationId: string; assertCommitAuthority: () => Promise<void>; expectedLastSequence?: number; checkpoint?: AgentRunCheckpointAuthorityV1 }
  onDurableBoundary?: (boundary: 'adoption.started' | 'formal.written' | 'adoption.committed' | 'verification.accepted', snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ScreenplayProfessionalCandidateV1; receiptHash: string }> {
  input = { ...input, scope: { ...input.scope },
    authorPayload: input.authorPayload === undefined ? undefined : structuredClone(input.authorPayload) }
  let snapshot = await readAgentRunV1(input.scope, input.runId); const state = await latest(input.scope, input.runId); const candidate = state.candidate
  if (candidate.projectId !== input.scope.projectId || candidate.worldId !== input.scope.worldId || candidate.workId !== input.scope.workId) throw new Error('[screenplay-run] 候选越过当前 Work')
  if (input.authority?.expectedLastSequence !== undefined && snapshot.projection.lastSequence !== input.authority.expectedLastSequence) {
    throw new Error('[screenplay-run] 待确认运行已推进，请重新核对候选')
  }
  const config = STAGES[candidate.stage]; let intent = state.intent
  if (input.authority && intent && intent.operationId !== input.authority.operationId) {
    throw new Error('[screenplay-run] 只能恢复原作者确认绑定的操作')
  }
  await input.authority?.assertCommitAuthority()
  if (snapshot.projection.state === 'completed' && snapshot.projection.terminalReceiptHash) return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash }
  if (candidate.stage === 'adaptation-brief') return adoptScreenplayBriefAtomically(input, snapshot, state)
  if (snapshot.projection.state === 'awaiting_confirmation') {
    await assertFresh(input.scope, candidate)
    // A saved intent owns the author's edits and replacement authorization,
    // including a crash before confirmation.recorded was appended.
    if (!intent) {
      if (['beat-sheet','scene-card'].includes(candidate.stage) && !input.allowReplaceDownstream) {
        const scenes = await db.screenplayScenes.where('adaptationProjectId').equals(candidate.adaptationProjectId).count()
        const cards = await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals([candidate.adaptationProjectId,candidate.sourceManifestVersion]).count()
        if(scenes || (candidate.stage==='beat-sheet' && cards))throw new Error('重做规划需要先明确确认下游替换，候选已保留')
      }
      const authorPayload = parseScreenplayProfessionalPayloadV1(candidate.stage, input.authorPayload ?? candidate.payload)
      const body = { version: 1 as const, kind: 'screenplay-professional-intent' as const, ...(input.allowReplaceDownstream ? { allowReplaceDownstream: true } : {}),
        ...(input.authority ? { operationId: input.authority.operationId } : {}), candidate, authorPayload, authorPayloadHash: await hashCanonicalValue(authorPayload) }
      intent = { ...body, intentHash: await hashCanonicalValue(body) }
      const saved = await createAgentRunCheckpointV1({
        ...input.authority?.checkpoint,
        scope: input.scope, runId: snapshot.run.id, resumePayload: intent,
        expectedLastSequence: snapshot.projection.lastSequence,
      }); snapshot = saved.snapshot
    }
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', { stepId: config.stepId, candidateHash: candidate.candidateHash, decision: 'adopt' })
  }
  if (!intent || snapshot.projection.steps[config.stepId]?.confirmation !== 'adopt') throw new Error('[screenplay-run] 候选不在可采纳状态')
  const started = snapshot.events.filter(event => event.type === 'adoption.started'
    && event.generation === snapshot.projection.generation
    && event.payload.stepId === config.stepId
    && event.payload.candidateHash === candidate.candidateHash)
  const intentHash = intent.intentHash
  if (started.some(event => event.type === 'adoption.started' && event.payload.intentHash != null && event.payload.intentHash !== intentHash)) throw new Error('[screenplay-run] 采纳开始事件与冻结意图不匹配')
  let adoptionHash = snapshot.projection.steps[config.stepId]?.adoptionHash
  if (!adoptionHash) {
    if (!started.length) {
      snapshot = await append(input.scope, snapshot, 'adoption.started', { stepId: config.stepId, candidateHash: candidate.candidateHash, intentHash: intent.intentHash })
      await input.onDurableBoundary?.('adoption.started', snapshot)
    }
    if (!await formalAlreadyApplied(input.scope, intent)) await writeFormal(input.scope, intent, input.authority?.assertCommitAuthority)
    await input.onDurableBoundary?.('formal.written', snapshot)
    const stateHash = await postStateHash(input.scope, candidate); adoptionHash = await hashCanonicalValue({ intentHash: intent.intentHash, stateHash })
    snapshot = await append(input.scope, snapshot, 'adoption.committed', { stepId: config.stepId, candidateHash: candidate.candidateHash, adoptionHash })
    await input.onDurableBoundary?.('adoption.committed', snapshot)
  }
  const stateHash = await postStateHash(input.scope, candidate)
  if (snapshot.projection.steps[config.stepId]?.status === 'running') snapshot = await append(input.scope, snapshot, 'step.succeeded', {
    stepId: config.stepId,
    attempt: snapshot.projection.steps[config.stepId]?.attempt ?? 1,
    outputHash: adoptionHash,
  })
  if (snapshot.projection.state === 'running') snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: `screenplay-${candidate.stage}-terminal-v1` })
  const receipt = await createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation, contractHash: snapshot.projection.contractHash,
    contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash], adoptionEventIds: [], postStateHash: stateHash,
    verifierSetVersion: `screenplay-${candidate.stage}-terminal-v1`, criteria: [
      { id: `${config.stepId}.candidate`, status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: `${config.stepId}.author`, status: 'passed', evidenceRefs: [`intent:${intent.intentHash}`] },
      { id: `${config.stepId}.post-state`, status: 'passed', evidenceRefs: [`post-state:${stateHash}`] },
    ], acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
  await input.onDurableBoundary?.('verification.accepted', snapshot)
  return { snapshot, candidate, receiptHash: receipt.receiptHash }
}

export async function readPendingScreenplayProfessionalCandidateV1(scope: WorkspaceScope): Promise<{ snapshot: AgentRunSnapshotV1; candidate: ScreenplayProfessionalCandidateV1; recovering?: boolean; authorPayload?: ScreenplayProfessionalPayloadV1 } | null> {
  const rows = (await readOwnedRows<any>(scope, 'agentRuns', { owner: 'work' })).filter(row => ['awaiting_confirmation', 'running', 'verifying'].includes(row.status) && row.contractJson?.includes('screenplay-professional:')).sort((a, b) => (b.id ?? 0) - (a.id ?? 0))
  for (const row of rows) {
    if (!row.id) continue
    try {
      let snapshot = await readAgentRunV1(scope, row.id); const state = await latest(scope, row.id)
      if (state.intent) {
        if (state.candidate.stage === 'adaptation-brief') return { snapshot, candidate: state.candidate,
          recovering: true, authorPayload: state.intent.authorPayload }
        continue
      }
      const candidate = state.candidate; const config = STAGES[candidate.stage]
      if (!snapshot.projection.steps[config.stepId]?.candidateHash && snapshot.projection.steps[config.stepId]?.status === 'running') snapshot = await append(scope, snapshot, 'candidate.persisted', {
        stepId: config.stepId,
        attempt: snapshot.projection.steps[config.stepId]?.attempt ?? 1,
        candidateHash: candidate.candidateHash,
        requiresConfirmation: true,
      })
      if (snapshot.projection.state === 'awaiting_confirmation') return { snapshot, candidate }
    } catch { /* damaged/stale runs are not usable candidates */ }
  }
  return null
}

export async function rejectScreenplayProfessionalCandidateV1(scope: WorkspaceScope, runId: number): Promise<void> {
  let snapshot = await readAgentRunV1(scope, runId); const state = await latest(scope, runId)
  if (state.intent || snapshot.projection.state !== 'awaiting_confirmation') throw new Error('[screenplay-run] 候选不在等待确认状态')
  const config = STAGES[state.candidate.stage]
  snapshot = await append(scope, snapshot, 'confirmation.recorded', { stepId: config.stepId, candidateHash: state.candidate.candidateHash, decision: 'reject' })
  await append(scope, snapshot, 'run.cancelled', { reason: `author-rejected-screenplay-${state.candidate.stage}` })
}

export async function rejectScreenplayProfessionalCandidateWithAuthorityV1(input: {
  scope: WorkspaceScope; runId: number; candidateHash: string; operationId: string; assertCommitAuthority: () => Promise<void>; expectedLastSequence?: number
}) {
  const run = await readScreenplayProfessionalRunV1(input.scope, input.runId)
  if (run.intent || run.candidate.candidateHash !== input.candidateHash) throw new Error('[screenplay-run] 候选不在指定确认边界')
  const stepId = STAGES[run.candidate.stage].stepId
  return withAgentRunMutationLockV1(input.runId, () => db.transaction('rw',
    scopeTransactionTables(...agentRunScopeTransactionTablesV1(input.runId, db.agentRuns, db.agentRunEvents)), async () => {
      let snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      if (snapshot.projection.state !== 'awaiting_confirmation' || snapshot.projection.lastSequence !== (input.expectedLastSequence ?? run.snapshot.projection.lastSequence)
        || snapshot.projection.steps[stepId]?.candidateHash !== input.candidateHash) throw new Error('[screenplay-run] 候选已变化')
      await input.assertCommitAuthority()
      snapshot = await appendBriefEvent(input.scope, snapshot, 'confirmation.recorded', { stepId, candidateHash: input.candidateHash, decision: 'reject' })
      const result = await appendBriefEvent(input.scope, snapshot, 'run.cancelled', { reason: 'author-rejected-screenplay:' + input.operationId })
      await input.assertCommitAuthority()
      return result
    }))
}


/** All unfinished screenplay tasks, including author adoption intents hidden by the old candidate-only reader. */
export async function listScreenplayTasksV1(scope: WorkspaceScope) {
  const rows = (await readOwnedRows<any>(scope, 'agentRuns', { owner: 'work' })).filter(row => !['completed', 'cancelled', 'failed'].includes(row.status) && row.contractJson?.includes('screenplay-professional:'))
  return Promise.all(rows.map(async row => {
    let intent = false
    try { intent = !!(await latest(scope, row.id)).intent } catch { /* preparation failure has no candidate */ }
    return { id: row.id as number, status: String(row.status), intent }
  }))
}

export async function readScreenplayProfessionalTaskV1(scope: WorkspaceScope, runId: number) {
  const snapshot = await readAgentRunV1(scope, runId)
  const [binding, ...otherBindings] = snapshot.contract.executionBindings ?? []
  const stage = (Object.keys(STAGES) as ScreenplayProfessionalStageV1[]).find(key => {
    const stageBinding = STAGES[key]
    return binding?.stepId === stageBinding.stepId && binding.skillId === stageBinding.skillId
  })
  if (!stage || otherBindings.length) throw new Error('[screenplay-run] 当前运行不是本作品的单岗位剧本任务')
  let saved: Awaited<ReturnType<typeof latest>> | undefined
  if (snapshot.projection.lastCheckpointHash) {
    try { saved = await latest(scope, runId) }
    catch { /* Unverified checkpoints may contain an author adoption intent. */ }
  }
  if (saved && (saved.candidate.projectId !== scope.projectId || saved.candidate.worldId !== scope.worldId
    || saved.candidate.workId !== scope.workId || saved.candidate.stage !== stage)) throw new Error('[screenplay-run] 候选越过当前岗位或作品')
  const hasAdoptionIntent = !!saved?.intent || snapshot.events.some(event => event.generation === snapshot.projection.generation
    && (event.type === 'adoption.started' || event.type === 'adoption.committed' || (event.type === 'confirmation.recorded' && event.payload.decision === 'adopt')))
  const inFlight = snapshot.projection.state === 'running' && snapshot.events.some(event => (
    event.type === 'model.requested' && event.generation === snapshot.projection.generation
    && snapshot.projection.steps[event.payload.stepId]?.attempt === event.payload.attempt
    && !snapshot.events.some(response => response.type === 'model.responded' && response.generation === event.generation
      && response.payload.stepId === event.payload.stepId && response.payload.attempt === event.payload.attempt)
  ))
  let closeBlocker: string | undefined
  if (!['planned', 'running', 'awaiting_confirmation', 'verifying', 'paused'].includes(snapshot.projection.state)) closeBlocker = '剧本任务已结束或正在恢复'
  else if (hasAdoptionIntent) closeBlocker = '已确认采纳的任务需要恢复采纳，不能丢弃正式写入证据'
  else if (snapshot.projection.lastCheckpointHash && !saved) closeBlocker = '已有剧本检查点无法核实，请核对原任务'
  else if (inFlight) closeBlocker = '模型请求仍在途，不能提前结束本运行；取消或停止等待不代表供应商已取消，请保留原运行等待结果。'
  return { snapshot, stage, candidate: saved?.candidate, intent: saved?.intent, hasAdoptionIntent, closeBlocker }
}

export async function closeScreenplayTaskV1(scope: WorkspaceScope, runId: number, authority?: {
  generation: number; lastSequence: number; operationFingerprint: string
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
}) {
  const task = await readScreenplayProfessionalTaskV1(scope, runId)
  const { snapshot, closeBlocker } = task
  if (authority && (snapshot.projection.generation !== authority.generation || snapshot.projection.lastSequence !== authority.lastSequence)) {
    throw new Error('[screenplay-run] 剧本任务已经推进，请核对当前序号')
  }
  if (closeBlocker) throw new Error(closeBlocker)
  return appendAgentRunEventV1({
    scope, runId, type: 'run.cancelled', expectedLastSequence: snapshot.projection.lastSequence,
    payload: { reason: 'author-closed-screenplay-task-no-automatic-retry', operationFingerprint: authority?.operationFingerprint },
    assertCommitAuthority: authority?.assertCommitAuthority,
  })
}
