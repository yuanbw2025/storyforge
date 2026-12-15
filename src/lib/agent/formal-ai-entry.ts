import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import registryJson from './ai-entry-registry.json'
import { AGENT_SKILL_BY_ID, assertProseTaskProfileV2, type AgentSkillDefinitionV1 } from './skill-registry'
import {
  chat,
  streamChat,
  preparedRequestDispatchGuardV2,
  type AICallMeta,
  type AIRequestConfigResolution,
  type ChatRequestOptions,
  type ChatResult,
  type StreamResult,
  type BoundPreparedAIRequestV2,
} from '../ai/client'
import type { AIConfig, ChatMessage } from '../types'
import type { AgentRunFormalAIEntryBindingV1 } from '../types/agent-run'
import { canonicalStringify, hashCanonicalValue } from './run/hash'
import { parseLimitedAITransports } from './limited-ai-transport'

export type FormalAIEntryKindV1 = 'formal' | 'auxiliary' | 'evaluation' | 'experimental'
export type FormalAIExecutionBoundaryV1 =
  | 'durable-run'
  | 'generation-node'
  | 'read-only'
  | 'authoring-draft'
  | 'eval-only'
  | 'experimental'
  | 'product-runtime'

export interface FormalAIEntryBindingV1 {
  version: 1
  entryId: string
  skillId: string
  categories: readonly string[]
  runContractBuilderId: string
  executionBoundary: FormalAIExecutionBoundaryV1
  entryKind: FormalAIEntryKindV1
  candidateKind: string
  adoptAllowed: boolean
  adoptionTargets: readonly string[]
  allowedCallers: readonly string[]
  reason: string
  /** Omitted legacy entries retain their exact frozen text binding. */
  outputModality?: 'audio' | 'image'
}

export interface FormalAIEntryRegistryV1 {
  version: 2
  bindingVersion: 1
  scope: 'formal-ai-execution-entry'
  entries: readonly FormalAIEntryBindingV1[]
}

export type FormalAIEntryId = string
export type FormalAICallMetaV1 = AICallMeta & { formalEntryId: FormalAIEntryId }

const ENTRY_KEYS = new Set([
  'entryId', 'skillId', 'categories', 'runContractBuilderId', 'executionBoundary',
  'entryKind', 'candidateKind', 'adoptAllowed', 'adoptionTargets', 'allowedCallers', 'reason', 'outputModality',
])
const ENTRY_KINDS = new Set<FormalAIEntryKindV1>(['formal', 'auxiliary', 'evaluation', 'experimental'])
const EXECUTION_BOUNDARIES = new Set<FormalAIExecutionBoundaryV1>([
  'durable-run', 'generation-node', 'read-only', 'authoring-draft',
  'eval-only', 'experimental', 'product-runtime',
])

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_357c12631afd2486739d7bcc", `FormalAIEntryBindingV1: ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function asRecord(value: unknown, path: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(path)))
  return value as Record<string, unknown>
}

function readString(record: Record<string, unknown>, key: string, path: string | SfProjectCopyFragment): string {
  const value = record[key]
  if (typeof value !== 'string' || !value.trim()) fail(((sfDetailP02,sfDetailP1)=>new SfProjectCopyText("/source_bcaa2df4888a1028db416134",`${sfDetailP02}.${sfDetailP1} 必须是非空字符串`,{p0:sfDetailP02,p1:sfDetailP1}))(sfCopyParameter(path),sfCopyParameter(key)))
  return value
}

function readStringArray(record: Record<string, unknown>, key: string, path: string | SfProjectCopyFragment): string[] {
  const value = record[key]
  if (!Array.isArray(value) || value.length === 0 || value.some(item => typeof item !== 'string' || !item.trim())) {
    fail(((sfDetailP03,sfDetailP12)=>new SfProjectCopyText("/source_5b9dd7a19dcb6ca4e3f96fa9",`${sfDetailP03}.${sfDetailP12} 必须是非空字符串数组`,{p0:sfDetailP03,p1:sfDetailP12}))(sfCopyParameter(path),sfCopyParameter(key)))
  }
  const strings = value as string[]
  if (new Set(strings).size !== strings.length) fail(((sfDetailP04,sfDetailP13)=>new SfProjectCopyText("/source_692ceb610f82a7848bceed68",`${sfDetailP04}.${sfDetailP13} 不得重复`,{p0:sfDetailP04,p1:sfDetailP13}))(sfCopyParameter(path),sfCopyParameter(key)))
  return strings
}

function skillWriteTables(skill: AgentSkillDefinitionV1): string[] {
  return skill.writeTargets.map(target => target.table)
}

export function parseFormalAIEntryRegistryV1(
  value: unknown,
  skills: ReadonlyMap<string, AgentSkillDefinitionV1> = AGENT_SKILL_BY_ID,
): FormalAIEntryRegistryV1 {
  const root = asRecord(value, 'registry')
  const rootKeys = Object.keys(root).sort()
  const expectedRootKeys = ['bindingVersion', 'entries', 'scope', 'version']
  if ('limitedTransports' in root) expectedRootKeys.push('limitedTransports')
  if ('offlineEvaluations' in root) expectedRootKeys.push('offlineEvaluations')
  if ('offlineDevelopment' in root) expectedRootKeys.push('offlineDevelopment')
  expectedRootKeys.sort()
  if (JSON.stringify(rootKeys) !== JSON.stringify(expectedRootKeys)) fail(new SfProjectCopyText("/source_84e75bfcfd9d5f8a2b20e935",'registry 含未知或缺失字段'))
  if (root.version !== 2 || root.bindingVersion !== 1 || root.scope !== 'formal-ai-execution-entry') {
    fail(new SfProjectCopyText("/source_97f6108ddfabaf6c7f52f106",'registry 版本或 scope 无效'))
  }
  if (!Array.isArray(root.entries) || root.entries.length === 0) fail(new SfProjectCopyText("/source_60ccd01cc1c12c6e7d28660c",'registry.entries 必须是非空数组'))
  const transports = 'limitedTransports' in root ? parseLimitedAITransports(root.limitedTransports) : []

  const ids = new Set<string>()
  const entries = root.entries.map((raw, index): FormalAIEntryBindingV1 => {
    const path = `registry.entries[${index}]`
    const record = asRecord(raw, path)
    for (const key of Object.keys(record)) if (!ENTRY_KEYS.has(key)) fail(((sfDetailP05,sfDetailP14)=>new SfProjectCopyText("/source_818770e9ce09c127ae7486cd",`${sfDetailP05} 含未知字段 ${sfDetailP14}`,{p0:sfDetailP05,p1:sfDetailP14}))(sfCopyParameter(path),sfCopyParameter(key)))
    const required = [...ENTRY_KEYS].filter(key => key !== 'adoptionTargets' && key !== 'outputModality')
    for (const key of required) if (!(key in record)) fail(((sfDetailP06,sfDetailP15)=>new SfProjectCopyText("/source_5ccc50d45ffdba73cca4c2b4",`${sfDetailP06} 缺少字段 ${sfDetailP15}`,{p0:sfDetailP06,p1:sfDetailP15}))(sfCopyParameter(path),sfCopyParameter(key)))

    const entryId = readString(record, 'entryId', path)
    if (!/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(entryId)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_9e5ff0869e171babb36a2dee",`${sfDetailP07}.entryId 格式无效`,{p0:sfDetailP07}))(sfCopyParameter(path)))
    if (ids.has(entryId)) fail(((sfDetailP08)=>new SfProjectCopyText("/source_c7b2e84f40fd2d77ae4e32d4",`重复 entryId ${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(entryId)))
    ids.add(entryId)

    const skillId = readString(record, 'skillId', path)
    const skill = skills.get(skillId)
    if (!skill) fail(((sfDetailP09,sfDetailP16)=>new SfProjectCopyText("/source_61ed5a9c89f519324b9784bc",`${sfDetailP09} 引用了未知 Skill ${sfDetailP16}`,{p0:sfDetailP09,p1:sfDetailP16}))(sfCopyParameter(entryId),sfCopyParameter(skillId)))
    const categories = readStringArray(record, 'categories', path)
    const runContractBuilderId = readString(record, 'runContractBuilderId', path)
    const executionBoundary = readString(record, 'executionBoundary', path) as FormalAIExecutionBoundaryV1
    const entryKind = readString(record, 'entryKind', path) as FormalAIEntryKindV1
    const candidateKind = readString(record, 'candidateKind', path)
    const allowedCallers = readStringArray(record, 'allowedCallers', path)
    const reason = readString(record, 'reason', path)
    if (!EXECUTION_BOUNDARIES.has(executionBoundary)) fail(((sfDetailP010)=>new SfProjectCopyText("/source_8b7a771f374a177274a8b9f3",`${sfDetailP010} executionBoundary 无效`,{p0:sfDetailP010}))(sfCopyParameter(entryId)))
    if (!ENTRY_KINDS.has(entryKind)) fail(((sfDetailP011)=>new SfProjectCopyText("/source_e0a1404c3c03ad9c8ecc4498",`${sfDetailP011} entryKind 无效`,{p0:sfDetailP011}))(sfCopyParameter(entryId)))
    if (typeof record.adoptAllowed !== 'boolean') fail(((sfDetailP012)=>new SfProjectCopyText("/source_8cda6f5487a5a935071df1c0",`${sfDetailP012} adoptAllowed 必须是 boolean`,{p0:sfDetailP012}))(sfCopyParameter(entryId)))
    const adoptAllowed = record.adoptAllowed
    // freezeFormalAIEntryBindingV1 serializes the normalized binding shape,
    // including an explicit [] for entries that cannot adopt. Preserve that
    // canonical frozen form while still requiring a non-empty list whenever
    // adoption is enabled.
    const adoptionTargets = record.adoptionTargets === undefined
      ? []
      : Array.isArray(record.adoptionTargets) && record.adoptionTargets.length === 0
        ? []
        : readStringArray(record, 'adoptionTargets', path)

    if (categories.includes('*') && (categories.length !== 1 || entryKind !== 'experimental')) {
      fail(((sfDetailP013)=>new SfProjectCopyText("/source_6cedfbf7f7d2ad09ea7268cc",`${sfDetailP013} 只有 experimental 入口可以使用单独的 * category`,{p0:sfDetailP013}))(sfCopyParameter(entryId)))
    }
    if (['auxiliary', 'evaluation', 'experimental'].includes(entryKind) && adoptAllowed) {
      fail(((sfDetailP014,sfDetailP17)=>new SfProjectCopyText("/source_4d8987776ccc69ba3c026d28",`${sfDetailP014} 的 ${sfDetailP17} 边界不得开放采纳`,{p0:sfDetailP014,p1:sfDetailP17}))(sfCopyParameter(entryId),sfCopyParameter(entryKind)))
    }
    if (!adoptAllowed && adoptionTargets.length > 0) fail(((sfDetailP015)=>new SfProjectCopyText("/source_e6110148d39823dd0cba94c5",`${sfDetailP015} 未开放采纳却声明 adoptionTargets`,{p0:sfDetailP015}))(sfCopyParameter(entryId)))
    if (adoptAllowed) {
      const declared = new Set(skillWriteTables(skill))
      if (adoptionTargets.length === 0) fail(((sfDetailP016)=>new SfProjectCopyText("/source_971871615d46070c8277ee72",`${sfDetailP016} 开放采纳但没有 adoptionTargets`,{p0:sfDetailP016}))(sfCopyParameter(entryId)))
      for (const target of adoptionTargets) {
        if (!declared.has(target)) fail(((sfDetailP017,sfDetailP18,sfDetailP2)=>new SfProjectCopyText("/source_2c628122dfca886721f8fbe2",`${sfDetailP017} 的采纳目标 ${sfDetailP18} 不在 Skill ${sfDetailP2} 写集合中`,{p0:sfDetailP017,p1:sfDetailP18,p2:sfDetailP2}))(sfCopyParameter(entryId),sfCopyParameter(target),sfCopyParameter(skillId)))
      }
      if (adoptionTargets.length !== declared.size) fail(((sfDetailP018,sfDetailP19)=>new SfProjectCopyText("/source_86cfdefb12f82f5ba2a35e57",`${sfDetailP018} 未完整绑定 Skill ${sfDetailP19} 的写集合`,{p0:sfDetailP018,p1:sfDetailP19}))(sfCopyParameter(entryId),sfCopyParameter(skillId)))
    }
    if (entryKind === 'evaluation' && executionBoundary !== 'eval-only') {
      fail(((sfDetailP019)=>new SfProjectCopyText("/source_9b88d117ff1166ec0c0a8794",`${sfDetailP019} evaluation 必须使用 eval-only 边界`,{p0:sfDetailP019}))(sfCopyParameter(entryId)))
    }
    if (entryKind === 'experimental' && executionBoundary !== 'experimental') {
      fail(((sfDetailP020)=>new SfProjectCopyText("/source_d03275263f2eefed6e883be0",`${sfDetailP020} experimental 必须使用 experimental 边界`,{p0:sfDetailP020}))(sfCopyParameter(entryId)))
    }
    const outputModality = record.outputModality === undefined ? undefined : record.outputModality
    if (outputModality !== undefined) {
      const audio = outputModality === 'audio' && entryKind === 'formal' && executionBoundary === 'product-runtime'
        && !skill.writeTargets.length && !skill.readToolNames.length && !adoptAllowed && !adoptionTargets.length
      const imagePreview = outputModality === 'image' && entryKind === 'auxiliary' && executionBoundary === 'authoring-draft'
        && !adoptAllowed && !adoptionTargets.length
      const workCoverImage = outputModality === 'image' && entryKind === 'formal' && executionBoundary === 'durable-run'
        && entryId === 'work-cover.image.generate' && skillId === 'inspiration.work-cover-image-v1'
        && !skill.readToolNames.length && adoptAllowed && adoptionTargets.length === 1 && adoptionTargets[0] === 'works'
        && skill.writeTargets.length === 1 && skill.writeTargets[0].fields.join(',') === 'coverImage'
      if (!audio && !imagePreview && !workCoverImage) fail(((sfDetailP021)=>new SfProjectCopyText("/source_2c29c8beaab12422702a1764",`${sfDetailP021} 非文本入口须符合音频候选、临时图片预览或作品封面明确采用边界`,{p0:sfDetailP021}))(sfCopyParameter(entryId)))
    }


    return {
      version: 1,
      entryId,
      skillId,
      categories,
      runContractBuilderId,
      executionBoundary,
      entryKind,
      candidateKind,
      adoptAllowed,
      adoptionTargets,
      allowedCallers,
      reason,
      ...(outputModality === undefined ? {} : { outputModality: outputModality as 'audio' | 'image' }),
    }
  })

  if (transports.some((entry) => ids.has(entry.entryId))) fail(new SfProjectCopyText("/source_2ec2a8b6d5d081396b5793fe",'有限语音入口不得与正式入口重名'))
  const offlineIds = new Set<string>()
  if ('offlineEvaluations' in root) {
    if (!Array.isArray(root.offlineEvaluations)) fail(new SfProjectCopyText("/source_00e64a1e5451a9d7787c1433",'离线评测入口必须是数组'))
    const keys = ['adoptAllowed', 'boundary', 'caller', 'contract', 'entryId', 'reason', 'transport']
    for (const raw of root.offlineEvaluations) {
      const entry = asRecord(raw, new SfProjectCopyText("/source_d9708358900849069e4a9d10",'离线评测入口'))
      if (JSON.stringify(Object.keys(entry).sort()) !== JSON.stringify(keys)
        || entry.adoptAllowed !== false || entry.boundary !== 'eval-only'
        || (entry.transport !== 'local-codex-subscription' && entry.transport !== 'configured-chat-audio-input-v1' && entry.transport !== 'configured-chat-text-v1')) {
        fail(new SfProjectCopyText("/source_e75836f5cdde983bd7ee73fd",'离线评测入口不得获得作品采纳或正式执行权限'))
      }
      const id = readString(entry, 'entryId', new SfProjectCopyText("/source_d9708358900849069e4a9d10",'离线评测入口'))
      if (!/^eval\.[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(id) || ids.has(id) || offlineIds.has(id)
        || transports.some(transport => transport.entryId === id)) fail(new SfProjectCopyText("/source_726c48717a5847d97d5b6b22",'离线评测入口身份无效或重复'))
      if (!/^scripts\/evaluate-[a-z-]+\.mjs$/.test(readString(entry, 'caller', new SfProjectCopyText("/source_d9708358900849069e4a9d10",'离线评测入口')))
        || !/^scripts\/[a-z-]+-contract\.mjs$/.test(readString(entry, 'contract', new SfProjectCopyText("/source_d9708358900849069e4a9d10",'离线评测入口')))) fail(new SfProjectCopyText("/source_cff39b55ea56b4c26aed45ce",'离线评测只能绑定仓库评测脚本'))
      readString(entry, 'reason', new SfProjectCopyText("/source_d9708358900849069e4a9d10",'离线评测入口'))
      offlineIds.add(id)
    }
  }
  if ('offlineDevelopment' in root) {
    if (!Array.isArray(root.offlineDevelopment) || root.offlineDevelopment.length < 1 || root.offlineDevelopment.length > 2) fail('OFFLINE_DEVELOPMENT_ENTRY_INVALID')
    const developmentIds = new Set<string>()
    for (const raw of root.offlineDevelopment as unknown[]) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('OFFLINE_DEVELOPMENT_ENTRY_INVALID')
    const entry = raw as Record<string, unknown>
    const keys = ['adoptAllowed', 'boundary', 'caller', 'contract', 'entryId', 'reason', 'transport']
    if (typeof entry.entryId !== 'string' || typeof entry.caller !== 'string') fail('OFFLINE_DEVELOPMENT_BOUNDARY_INVALID')
    const configured = entry.entryId === 'development.i18n.configured-source-translation'
    if (JSON.stringify(Object.keys(entry).sort()) !== JSON.stringify(keys)
      || (!configured && entry.entryId !== 'development.i18n.source-translation')
      || entry.boundary !== 'development-only' || entry.adoptAllowed !== false
      || entry.caller !== (configured ? 'scripts/i18n/run-configured-source-translation.mjs' : 'scripts/i18n/run-source-translation.mjs')
      || entry.contract !== 'scripts/i18n/translate-source-table.mjs'
      || entry.transport !== (configured ? 'configured-chat-text-v1' : 'local-codex-subscription')) fail('OFFLINE_DEVELOPMENT_BOUNDARY_INVALID')
    if (typeof entry.reason !== 'string' || !entry.reason.trim()) fail('OFFLINE_DEVELOPMENT_REASON_INVALID')
    const caller = entry.caller
    if (developmentIds.has(entry.entryId) || ids.has(entry.entryId) || offlineIds.has(entry.entryId)
      || entries.some(binding => binding.allowedCallers.includes(caller))
      || transports.some(transport => transport.entryId === entry.entryId || transport.allowedCallers.includes(caller))) fail('OFFLINE_DEVELOPMENT_IDENTITY_COLLISION')
    developmentIds.add(entry.entryId)
    }
    if (!developmentIds.has('development.i18n.source-translation')) fail('OFFLINE_DEVELOPMENT_ENTRY_INVALID')
  }
  // Transports cannot enter a frozen creative binding or acquire its write authority.
  // Offline evaluations and both exact development translators likewise have no
  // binding in the creative executor, including historical frozen registries.
  return { version: 2, bindingVersion: 1, scope: 'formal-ai-execution-entry', entries }
}

export const FORMAL_AI_ENTRY_REGISTRY_V1 = parseFormalAIEntryRegistryV1(registryJson)
export const FORMAL_AI_ENTRY_BY_ID_V1: ReadonlyMap<string, FormalAIEntryBindingV1> = new Map(
  FORMAL_AI_ENTRY_REGISTRY_V1.entries.map(entry => [entry.entryId, entry]),
)

export function getFormalAIEntryBindingV1(entryId: FormalAIEntryId): FormalAIEntryBindingV1 {
  const binding = FORMAL_AI_ENTRY_BY_ID_V1.get(entryId)
  if (!binding) fail(((sfDetailP022)=>new SfProjectCopyText("/source_f53a88b16dcd6a79a7c381ad",`未登记正式 AI 入口 ${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(entryId)))
  return binding
}

export async function freezeFormalAIEntryBindingV1(
  entryId: FormalAIEntryId,
): Promise<AgentRunFormalAIEntryBindingV1> {
  const binding = getFormalAIEntryBindingV1(entryId)
  const { version: _version, ...body } = binding
  return {
    version: 1,
    entryId: binding.entryId,
    bindingJson: canonicalStringify(body),
    bindingHash: await hashCanonicalValue(body),
  }
}

export async function assertFormalAIEntrySnapshotIntegrityV1(
  snapshot: AgentRunFormalAIEntryBindingV1,
  skills: ReadonlyMap<string, AgentSkillDefinitionV1> = AGENT_SKILL_BY_ID,
): Promise<FormalAIEntryBindingV1> {
  if (snapshot.version !== 1 || snapshot.entryId.length === 0) fail(new SfProjectCopyText("/source_73335a490c596548648337ad",'Run formal entry snapshot 版本无效'))
  const parsed = JSON.parse(snapshot.bindingJson) as unknown
  const registry = parseFormalAIEntryRegistryV1({
    version: 2,
    bindingVersion: 1,
    scope: 'formal-ai-execution-entry',
    entries: [parsed],
  }, skills)
  const binding = registry.entries[0]
  const { version: _version, ...body } = binding
  if (binding.entryId !== snapshot.entryId) fail(new SfProjectCopyText("/source_c2b50a48bb5b313de644d118",'Run formal entry snapshot 的 entryId 不匹配'))
  if (canonicalStringify(body) !== snapshot.bindingJson) fail(new SfProjectCopyText("/source_007d00fb78fff4cbc99773cf",'Run formal entry snapshot 不是规范序列化'))
  if (await hashCanonicalValue(body) !== snapshot.bindingHash) fail(new SfProjectCopyText("/source_2faf5f47d47522bdd9b06c6f",'Run formal entry snapshot hash 不匹配'))
  return binding
}

export function assertFormalAIEntryCallV1(meta: FormalAICallMetaV1): FormalAIEntryBindingV1 {
  const binding = getFormalAIEntryBindingV1(meta.formalEntryId)
  const category = meta.category ?? ''
  if (!binding.categories.includes('*') && !binding.categories.includes(category)) {
    fail(((sfDetailP023,sfDetailP110)=>new SfProjectCopyText("/source_53a382f43f7a27a1fbd0a914",`${sfDetailP023} 不允许 category ${sfDetailP110}`,{p0:sfDetailP023,p1:sfDetailP110}))(sfCopyParameter(binding.entryId),sfCopyParameter(category || '<empty>')))
  }
  return binding
}

export async function executeRegisteredAIEntryV1(
  entryId: FormalAIEntryId,
  messages: ChatMessage[],
  config: AIConfig,
  meta: AICallMeta,
  signal?: AbortSignal,
  result?: ChatResult,
  options?: ChatRequestOptions,
  frozenResolution?: AIRequestConfigResolution,
): Promise<string> {
  const governedMeta: FormalAICallMetaV1 = { ...meta, formalEntryId: entryId }
  if (assertFormalAIEntryCallV1(governedMeta).outputModality !== undefined) fail(((sfDetailP024)=>new SfProjectCopyText("/source_d86d4dd0d81c20b06ad8aecd",`${sfDetailP024} 音频入口不得借用文本模型执行器`,{p0:sfDetailP024}))(sfCopyParameter(entryId)))
  return chat(messages, config, governedMeta, signal, result, options, frozenResolution)
}

/**
 * Execute a durable Run's frozen formal entry without consulting the live
 * registry. Recovery must remain executable after a registry release changes,
 * while still proving the frozen Skill, category and caller authority.
 */
export async function executeFrozenFormalAIEntryV1(
  entryId: FormalAIEntryId,
  snapshot: AgentRunFormalAIEntryBindingV1,
  frozenSkill: AgentSkillDefinitionV1,
  caller: string,
  messages: ChatMessage[],
  config: AIConfig,
  meta: AICallMeta,
  signal?: AbortSignal,
  result?: ChatResult,
  options?: ChatRequestOptions,
  frozenResolution?: AIRequestConfigResolution,
): Promise<string> {
  const binding = await assertFormalAIEntrySnapshotIntegrityV1(
    snapshot,
    new Map([[frozenSkill.id, frozenSkill]]),
  )
  const category = meta.category ?? ''
  if (binding.entryId !== entryId
    || binding.skillId !== frozenSkill.id
    || (!binding.categories.includes('*') && !binding.categories.includes(category))
    || !binding.allowedCallers.includes(caller)) {
    fail(((sfDetailP025)=>new SfProjectCopyText("/source_eac5f22cf8abcd94a69eee83",`${sfDetailP025} 的冻结入口、Skill、category 或 caller 权限不匹配`,{p0:sfDetailP025}))(sfCopyParameter(entryId)))
  }
  if (binding.outputModality !== undefined) fail(((sfDetailP026)=>new SfProjectCopyText("/source_d86d4dd0d81c20b06ad8aecd",`${sfDetailP026} 音频入口不得借用文本模型执行器`,{p0:sfDetailP026}))(sfCopyParameter(entryId)))
  if (frozenSkill.requestPolicy === 'task-request-v2' || binding.entryId === 'world.codex.extract.v2') {
    const exactProduct = (binding.entryId === 'world.codex.extract.v2' && frozenSkill.id === 'world-origin.codex-extract.v2'
      && caller === 'src/lib/agent/run/codex-extraction-v2-runtime.ts')
      || (binding.entryId === 'world.worldview-field.v2' && frozenSkill.id === 'world-origin.worldview-field.v2'
        && caller === 'src/lib/agent/run/worldview-field-v2-durable.ts')
    if (!exactProduct || frozenSkill.requestPolicy !== 'task-request-v2'
      || !options?.preparedRequestV2 || !frozenResolution) fail(new SfProjectCopyText("/source_fed86864288e499b7819c3c0",'新正式入口需要准确的冻结完整请求，不能回落旧客户端'))
    const guard = preparedRequestDispatchGuardV2(options.preparedRequestV2)
    if (result?.beforeModelDispatch && result.beforeModelDispatch !== guard) fail(new SfProjectCopyText("/source_f4c5183919bce97dc3f1ea64",'新正式入口的发送守卫不匹配'))
  } else if (options?.preparedRequestV2) fail(new SfProjectCopyText("/source_d36decb894261dc497317d95",'旧正式入口不能借用新完整请求句柄'))
  const governedMeta: FormalAICallMetaV1 = { ...meta, formalEntryId: binding.entryId }
  return chat(messages, config, governedMeta, signal, result, options, frozenResolution)
}

/** Non-text dispatch still requires the exact frozen entry/Skill/caller. The
 * product owns its durable attempt, offline transport, byte limits and raw
 * response. No Chat API, token fabrication, retry, playback or adoption here. */
export async function executeFrozenFormalAudioEntryV1<T>(
  entryId: FormalAIEntryId,
  snapshot: AgentRunFormalAIEntryBindingV1,
  frozenSkill: AgentSkillDefinitionV1,
  caller: string,
  invoke: () => Promise<T>,
  meta: AICallMeta,
  signal?: AbortSignal,
): Promise<T> {
  const binding = await assertFormalAIEntrySnapshotIntegrityV1(snapshot, new Map([[frozenSkill.id, frozenSkill]]))
  if (binding.entryId !== entryId || binding.skillId !== frozenSkill.id || binding.outputModality !== 'audio'
    || !binding.allowedCallers.includes(caller) || !binding.categories.includes(meta.category ?? '')) fail(((sfDetailP027)=>new SfProjectCopyText("/source_15144c8d146321b5a7bdb60f",`${sfDetailP027} 的冻结音频入口、Skill、category 或 caller 权限不匹配`,{p0:sfDetailP027}))(sfCopyParameter(entryId)))
  signal?.throwIfAborted()
  return invoke()
}

/** A registered image dispatch cannot borrow the text transport or auto-adopt. */
export async function executeFrozenFormalImageEntryV1<T>(
  entryId: FormalAIEntryId,
  snapshot: AgentRunFormalAIEntryBindingV1,
  frozenSkill: AgentSkillDefinitionV1,
  caller: string,
  invoke: () => Promise<T>,
  meta: AICallMeta,
  signal?: AbortSignal,
): Promise<T> {
  const binding = await assertFormalAIEntrySnapshotIntegrityV1(snapshot, new Map([[frozenSkill.id, frozenSkill]]))
  if (binding.entryId !== entryId || entryId !== 'work-cover.image.generate' || binding.skillId !== frozenSkill.id || binding.outputModality !== 'image'
    || !binding.allowedCallers.includes(caller) || !binding.categories.includes(meta.category ?? '')) fail(new SfProjectCopyText("/source_fa3e1c121ba571468fb89f4f",'冻结的封面图片入口或 caller 权限不匹配'))
  signal?.throwIfAborted()
  return invoke()
}

/** An explicitly requested, in-memory image candidate. No DB writer, retry or
 * adoption authority is granted by this dispatch; the caller owns cancellation. */
export async function executeFrozenFormalImagePreviewV1<T>(
  entryId: FormalAIEntryId,
  snapshot: AgentRunFormalAIEntryBindingV1,
  frozenSkill: AgentSkillDefinitionV1,
  caller: string,
  invoke: () => Promise<T>,
  meta: AICallMeta,
  signal?: AbortSignal,
): Promise<T> {
  const binding = await assertFormalAIEntrySnapshotIntegrityV1(snapshot, new Map([[frozenSkill.id, frozenSkill]]))
  if (binding.entryId !== entryId || binding.skillId !== frozenSkill.id || binding.outputModality !== 'image'
    || binding.executionBoundary !== 'authoring-draft' || binding.adoptAllowed
    || !binding.allowedCallers.includes(caller) || !binding.categories.includes(meta.category ?? '')) {
    fail(((sfDetailP028)=>new SfProjectCopyText("/source_80992701d98fd4e511837ebb",`${sfDetailP028} 的冻结图片预览入口、Skill、category 或 caller 权限不匹配`,{p0:sfDetailP028}))(sfCopyParameter(entryId)))
  }
  signal?.throwIfAborted()
  return invoke()
}

/** Host-only chapter execution, carried intact from durable preparation to the
 * existing generation node/hook. It grants no additional context or writes. */
export interface PreparedChapterStreamV2 {
  signal?: AbortSignal
  binding: AgentRunFormalAIEntryBindingV1
  skill: AgentSkillDefinitionV1
  options: ChatRequestOptions & { preparedRequestV2: BoundPreparedAIRequestV2 }
}

export async function* streamRegisteredAIEntryV1(
  messages: ChatMessage[],
  config: AIConfig,
  meta: FormalAICallMetaV1,
  signal?: AbortSignal,
  result?: StreamResult,
  frozenResolution?: AIRequestConfigResolution,
  prepared?: PreparedChapterStreamV2,
): AsyncGenerator<string> {
  if (prepared) {
    if (!assertProseTaskProfileV2(prepared.skill)) fail(new SfProjectCopyText("/source_675771fd796cc04f28bad65d",'正文新入口的 Skill profile 不匹配。'))
    const binding = await assertFormalAIEntrySnapshotIntegrityV1(prepared.binding, new Map([[prepared.skill.id, prepared.skill]]))
    const continuing = meta.formalEntryId === 'prose.chapter.continue.v2'
    if (!['prose.chapter.generate.v2', 'prose.chapter.continue.v2'].includes(meta.formalEntryId)
      || binding.entryId !== meta.formalEntryId || binding.skillId !== (continuing ? 'prose.continue.v2' : 'prose.generate.v2')
      || prepared.skill.id !== binding.skillId || prepared.skill.requestPolicy !== 'task-request-v2'
      || !binding.categories.includes(meta.category ?? '') || binding.outputModality !== undefined
      || !binding.allowedCallers.includes('src/lib/generation/chapter-generation-node.ts')
      || !prepared.options.preparedRequestV2 || !frozenResolution) fail(new SfProjectCopyText("/source_2b1e9d80fefa9fce53f5cd88",'正文新入口需要准确的冻结 Skill、调用方与完整请求。'))
    yield* streamChat(messages, config, signal, result, meta, frozenResolution, prepared.options)
    return
  }
  const entry = assertFormalAIEntryCallV1(meta)
  if (['prose.chapter.generate.v2', 'prose.chapter.continue.v2'].includes(entry.entryId)) fail(new SfProjectCopyText("/source_91baa1891ee13e4a008e69c6",'正文新入口缺少冻结完整请求。'))
  if (entry.outputModality !== undefined) fail(((sfDetailP029)=>new SfProjectCopyText("/source_d86d4dd0d81c20b06ad8aecd",`${sfDetailP029} 音频入口不得借用文本模型执行器`,{p0:sfDetailP029}))(sfCopyParameter(meta.formalEntryId)))
  yield* streamChat(messages, config, signal, result, meta, frozenResolution)
}
