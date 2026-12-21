import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { AgentSkillDefinitionV1 } from './skill-registry'
import { assertRegisteredFullCaptureProfileV2, resolveAgentSkillContextSourceKeysV1 } from './skill-registry'
import { getAgentToolSchemaSnapshotV1 } from './tool-registry'
import { canonicalStringify, hashCanonicalValue } from './run/hash'
import type {
  AgentOptionalContextActivationV2,
  AgentRunWriteTargetV1,
  AgentSkillExecutionBindingV1,
  AgentSkillExecutionBindingV2,
  AgentRunWriteMode,
  TaskRequestBindingV2,
} from '../types/agent-run'
import type { AssembleContextResult } from '../registry/types'

export const AGENT_EXECUTION_BINDING_VERSION_V1 = 1 as const
export const AGENT_TOOL_SCHEMA_VERSION_V1 = 'agent-read-tools-v25-no-token-quotas-v1' as const
// Updated only together with AGENT_TOOL_SCHEMA_VERSION_V1 after the runtime
// snapshot and regression evidence have been reviewed.
export const AGENT_TOOL_SCHEMA_HASH_V1 = 'd39c63d82b15c75a704359998ba67b3ff4bb972e1c7d9b21072c700e7a5c3a12'
/** Frozen (version, hash) pairs that already-saved runs bound. Old runs resume
 * under their own recorded identity; new runs freeze the current pair. A pair
 * outside this history is still rejected (no blanket relaxation). */
export const AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1: readonly { version: string; hash: string }[] = Object.freeze([
  { version: AGENT_TOOL_SCHEMA_VERSION_V1, hash: AGENT_TOOL_SCHEMA_HASH_V1 },
  { version: 'agent-read-tools-v24-task-policy-read-budget-v1', hash: 'd060ce66d51a5ab840694f826d12f4792c4815171e384a8fff0001524d6df5ab' },
  { version: 'agent-read-tools-v23-positioning-preparation-v1', hash: '928c30e82de8cb1dfe69540e9ddf140b190c2cd189c501bcaff6731a06550874' },
])

export type AgentSkillDefinitionV2 = Omit<AgentSkillDefinitionV1, 'version'> & {
  version: 2
  sourceDefinitionVersion: 1
  resolvedToolSourceKeys: readonly string[]
}

export interface AgentSkillWriteSelectionV2 {
  table: string
  fields: readonly string[]
  mode: AgentRunWriteMode
  adoptionExtension?: string
}

export interface CreateAgentSkillExecutionBindingV2Input {
  taskRequest?: TaskRequestBindingV2
  outputForecastTokens?: number
  optionalContextActivations?: readonly AgentOptionalContextActivationV2[]
  writeTargets?: readonly AgentSkillWriteSelectionV2[]
}

export function parseTaskRequestBindingV2(value: unknown, skillId: string): TaskRequestBindingV2 {
  const row = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
  if (!['world-origin.codex-extract.v2', 'world-origin.worldview-field.v2', 'prose.generate.v2', 'prose.continue.v2'].includes(skillId)
    || Object.keys(row).sort().join('|') !== ['version','planHash','materialAllocationHash'].sort().join('|')
    || row.version !== 'task-request-binding-v2' || typeof row.planHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.planHash)
    || typeof row.materialAllocationHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.materialAllocationHash)) throw new SfProjectCopyError("/source_b2584ddc078fcc76de0c7eb9", '完整请求Skill绑定无效。')
  return { version: 'task-request-binding-v2', planHash: row.planHash, materialAllocationHash: row.materialAllocationHash }
}
function taskRequestPolicyBodyV2(definition: AgentSkillDefinitionV2, taskRequest?: TaskRequestBindingV2) {
  if (definition.requestPolicy === 'task-request-v2') {
    if (!['world-origin.codex-extract.v2', 'world-origin.worldview-field.v2', 'prose.generate.v2', 'prose.continue.v2'].includes(definition.id) || !taskRequest) failV2(new SfProjectCopyText("/source_c90c9a1c8ea574de9b5574da",'新请求策略缺少准确产品plan/material绑定'))
    return { ...contextAccessPolicyBodyV2(definition), taskRequest: parseTaskRequestBindingV2(taskRequest, definition.id) }
  }
  if (definition.requestPolicy !== undefined || taskRequest !== undefined) failV2(new SfProjectCopyText("/source_a38a7155a6079e5125bc0592",'旧Skill不能借用完整请求策略'))
  return contextAccessPolicyBodyV2(definition)
}

function failV2(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP02) => new SfProjectCopyError("/source_547e2944be3d9cce65b189e5", `[agent-skill-binding-v2] ${sfErrorP02}`, {p0: sfErrorP02}))(sfCopyParameter(message))
}

function toSkillDefinitionV2(skill: AgentSkillDefinitionV1): AgentSkillDefinitionV2 {
  const directSources = new Set(skill.contextSourceKeys)
  return {
    ...skill,
    version: 2,
    sourceDefinitionVersion: 1,
    resolvedToolSourceKeys: resolveAgentSkillContextSourceKeysV1(skill, { includeGatewayProviders: true })
      .filter(sourceKey => !directSources.has(sourceKey)),
  }
}

function contextAccessPolicyBodyV2(skill: AgentSkillDefinitionV2) {
  return {
    version: 2,
    skillId: skill.id,
    readToolNames: skill.readToolNames,
    resolvedToolSourceKeys: skill.resolvedToolSourceKeys,
    contextSourceKeys: skill.contextSourceKeys,
    optionalContextSourceKeys: skill.optionalContextSourceKeys,
    inputPolicy: skill.inputPolicy,
    contextCompression: skill.contextCompression,
    ...(skill.contextGateway ? { contextGateway: skill.contextGateway } : {}),
    writeTargets: skill.writeTargets,
  }
}

function normalizeActivations(
  skill: Pick<AgentSkillDefinitionV1, 'id' | 'optionalContextSourceKeys'>,
  activations: readonly AgentOptionalContextActivationV2[],
): AgentOptionalContextActivationV2[] {
  const allowed = new Set(skill.optionalContextSourceKeys)
  const seen = new Set<string>()
  return activations.map(activation => {
    if (!allowed.has(activation.sourceKey)) {
      failV2(((sfDetailP0,sfDetailP1)=>new SfProjectCopyText("/source_2273818d8efbf1e2cf23f57e",`${sfDetailP0} 未授权 optional source ${sfDetailP1}`,{p0:sfDetailP0,p1:sfDetailP1}))(sfCopyParameter(skill.id),sfCopyParameter(activation.sourceKey)))
    }
    if (seen.has(activation.sourceKey)) failV2(((sfDetailP02,sfDetailP12)=>new SfProjectCopyText("/source_56c4379c2096169bbdd4e4bc",`${sfDetailP02} 重复激活 ${sfDetailP12}`,{p0:sfDetailP02,p1:sfDetailP12}))(sfCopyParameter(skill.id),sfCopyParameter(activation.sourceKey)))
    seen.add(activation.sourceKey)
    if (!['perspective-character', 'prior-outline-candidate', 'explicit-runtime-boundary'].includes(activation.reasonCode)) {
      failV2(((sfDetailP03,sfDetailP13)=>new SfProjectCopyText("/source_b19bb141bb7f550d10edb2ab",`${sfDetailP03} optional source ${sfDetailP13} 的 reasonCode 无效`,{p0:sfDetailP03,p1:sfDetailP13}))(sfCopyParameter(skill.id),sfCopyParameter(activation.sourceKey)))
    }
    if (activation.boundaryHash !== undefined && !/^[0-9a-f]{64}$/.test(activation.boundaryHash)) {
      failV2(((sfDetailP04,sfDetailP14)=>new SfProjectCopyText("/source_34cbd5d8e5768e2dccefbcbc",`${sfDetailP04} optional source ${sfDetailP14} 的 boundaryHash 无效`,{p0:sfDetailP04,p1:sfDetailP14}))(sfCopyParameter(skill.id),sfCopyParameter(activation.sourceKey)))
    }
    return {
      sourceKey: activation.sourceKey,
      reasonCode: activation.reasonCode,
      ...(activation.boundaryHash ? { boundaryHash: activation.boundaryHash } : {}),
    }
  }).sort((left, right) => left.sourceKey.localeCompare(right.sourceKey))
}

function normalizeWriteTargets(
  skill: Pick<AgentSkillDefinitionV1, 'id' | 'writeTargets'>,
  selected: readonly AgentSkillWriteSelectionV2[],
): AgentRunWriteTargetV1[] {
  const seen = new Set<string>()
  return selected.map(target => {
    const declared = skill.writeTargets.find(item => (
      item.table === target.table
        && (item.adoptionExtension ?? '') === (target.adoptionExtension ?? '')
    ))
    if (!declared) failV2(((sfDetailP05,sfDetailP15)=>new SfProjectCopyText("/source_05819f24eb4e9363330f4163",`${sfDetailP05} 未授权写目标 ${sfDetailP15}`,{p0:sfDetailP05,p1:sfDetailP15}))(sfCopyParameter(skill.id),sfCopyParameter(target.table)))
    const allowedFields = new Set(declared.fields)
    const fields = [...new Set(target.fields)]
    for (const field of fields) {
      if (!allowedFields.has(field)) failV2(((sfDetailP06,sfDetailP16,sfDetailP2)=>new SfProjectCopyText("/source_0a43400bdcc3cd149a9efe67",`${sfDetailP06} 未授权写字段 ${sfDetailP16}.${sfDetailP2}`,{p0:sfDetailP06,p1:sfDetailP16,p2:sfDetailP2}))(sfCopyParameter(skill.id),sfCopyParameter(target.table),sfCopyParameter(field)))
    }
    if (target.mode === 'none' && fields.length > 0) {
      failV2(((sfDetailP07)=>new SfProjectCopyText("/source_359e272510361e337d23a964",`${sfDetailP07} mode=none 不得包含写字段`,{p0:sfDetailP07}))(sfCopyParameter(skill.id)))
    }
    if (target.mode !== 'none' && fields.length === 0 && !target.adoptionExtension) {
      failV2(((sfDetailP08,sfDetailP17)=>new SfProjectCopyText("/source_fcaeb2ca98b27a1560f77422",`${sfDetailP08} 可写目标 ${sfDetailP17} 缺少字段或 adoption extension`,{p0:sfDetailP08,p1:sfDetailP17}))(sfCopyParameter(skill.id),sfCopyParameter(target.table)))
    }
    const identity = `${target.table}:${target.adoptionExtension ?? ''}`
    if (seen.has(identity)) failV2(((sfDetailP09,sfDetailP18)=>new SfProjectCopyText("/source_9bc1e36af596ac8524b6d2c1",`${sfDetailP09} 重复写目标 ${sfDetailP18}`,{p0:sfDetailP09,p1:sfDetailP18}))(sfCopyParameter(skill.id),sfCopyParameter(identity)))
    seen.add(identity)
    return {
      table: target.table,
      fields,
      mode: target.mode,
      ...(target.adoptionExtension ? { adoptionExtension: target.adoptionExtension } : {}),
    }
  }).sort((left, right) => (
    `${left.table}:${left.adoptionExtension ?? ''}`.localeCompare(`${right.table}:${right.adoptionExtension ?? ''}`)
  ))
}

export async function createAgentSkillExecutionBindingV2(
  skill: AgentSkillDefinitionV1,
  input: CreateAgentSkillExecutionBindingV2Input = {},
): Promise<AgentSkillExecutionBindingV2> {
  assertRegisteredFullCaptureProfileV2(skill)
  const definition = toSkillDefinitionV2(skill)
  const skillDefinitionJson = canonicalStringify(definition)
  const activations = normalizeActivations(skill, input.optionalContextActivations ?? [])
  const activated = new Set(activations.map(item => item.sourceKey))
  const contextSourceKeys = [
    ...definition.resolvedToolSourceKeys,
    ...skill.contextSourceKeys,
    ...skill.optionalContextSourceKeys.filter(sourceKey => activated.has(sourceKey)),
  ]
  const writeTargets = normalizeWriteTargets(skill, input.writeTargets ?? [])
  const taskRequest = input.taskRequest ? parseTaskRequestBindingV2(input.taskRequest, skill.id) : undefined
  const policyBody = taskRequestPolicyBodyV2(definition, taskRequest)
  if (taskRequest && (!Number.isSafeInteger(input.outputForecastTokens) || input.outputForecastTokens! < 0)) failV2(new SfProjectCopyText("/source_4dcfa7e87436944d532cb1c1",'任务输出预估无效'))
  return {
    version: 2,
    skillId: skill.id,
    skillVersion: 2,
    skillDefinitionJson,
    skillDefinitionHash: await hashCanonicalValue(definition),
    contextAccessPolicyHash: await hashCanonicalValue(policyBody),
    promptVersion: skill.promptVersion,
    toolSchemaVersion: AGENT_TOOL_SCHEMA_VERSION_V1,
    toolSchemaHash: AGENT_TOOL_SCHEMA_HASH_V1,
    contextSourceKeys,
    optionalContextActivations: activations,
    writeTargets,
    maxOutputTokens: taskRequest ? input.outputForecastTokens! : skill.maxOutputTokens,
    ...(taskRequest ? { taskRequest } : {}),
  }
}

function parseDefinitionJsonV2(binding: AgentSkillExecutionBindingV2): AgentSkillDefinitionV2 {
  let value: unknown
  try {
    value = JSON.parse(binding.skillDefinitionJson)
  } catch {
    failV2(((sfDetailP010)=>new SfProjectCopyText("/source_469aa15421160bfdd7723ccd",`${sfDetailP010} 的 skillDefinitionJson 不是合法 JSON`,{p0:sfDetailP010}))(sfCopyParameter(binding.skillId)))
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    failV2(((sfDetailP011)=>new SfProjectCopyText("/source_19b1c90660de73970fc0ad12",`${sfDetailP011} 的 Skill definition snapshot 无效`,{p0:sfDetailP011}))(sfCopyParameter(binding.skillId)))
  }
  const definition = value as AgentSkillDefinitionV2
  if (definition.version !== 2 || definition.sourceDefinitionVersion !== 1 || definition.id !== binding.skillId) {
    failV2(((sfDetailP012)=>new SfProjectCopyText("/source_d93d0098fece391826c8030e",`${sfDetailP012} 的 Skill definition snapshot 身份无效`,{p0:sfDetailP012}))(sfCopyParameter(binding.skillId)))
  }
  return definition
}

/** Project the immutable V2 snapshot back to the V1 registry shape for other
 * frozen-binding validators. Callers must first verify binding integrity. */
export function projectFrozenAgentSkillDefinitionV1(
  binding: AgentSkillExecutionBindingV2,
): AgentSkillDefinitionV1 {
  const definition = parseDefinitionJsonV2(binding)
  const {
    version: _version,
    sourceDefinitionVersion: _sourceDefinitionVersion,
    resolvedToolSourceKeys: _resolvedToolSourceKeys,
    ...v1
  } = definition
  return { ...v1, version: 1 }
}

function assertFrozenGatewayPolicyV1(definition: AgentSkillDefinitionV2): void {
  const fullCapture = assertRegisteredFullCaptureProfileV2(definition)
  const gateway = definition.contextGateway
  if (gateway == null) return
  const required = [
    'version', 'rollout', 'providerSourceKeys', 'allowedResourceKinds', 'allowedDepths',
    'maxReadCalls', 'maxRetrievedTokens', 'maxPlanningSteps', 'maxPlanningModelTokens',
    'allowOriginalRead', 'additionalReadToolNames',
  ]
  const allowed = [...required, 'requiredWriteTargets', 'retrievalBudgetMode']
  if (required.some(key => !Object.prototype.hasOwnProperty.call(gateway, key))
    || Object.keys(gateway).some(key => !allowed.includes(key))
    || gateway.version !== 1
    || !['shadow', 'required'].includes(gateway.rollout)
    || typeof gateway.allowOriginalRead !== 'boolean') {
    failV2(((sfDetailP013)=>new SfProjectCopyText("/source_8f514a112a9183a3685ed518",`${sfDetailP013} 的冻结 Context Gateway policy 结构无效`,{p0:sfDetailP013}))(sfCopyParameter(definition.id)))
  }
  if (gateway.retrievalBudgetMode !== undefined && gateway.retrievalBudgetMode !== 'model-capacity') {
    failV2(((sfDetailP014)=>new SfProjectCopyText("/source_32be087e2a2764310e7fc43c",`${sfDetailP014} 的冻结 Context Gateway retrievalBudgetMode 无效`,{p0:sfDetailP014}))(sfCopyParameter(definition.id)))
  }
  if (gateway.requiredWriteTargets !== undefined && (
    !Array.isArray(gateway.requiredWriteTargets)
    || gateway.requiredWriteTargets.some(value => typeof value !== 'string' || !value)
    || new Set(gateway.requiredWriteTargets).size !== gateway.requiredWriteTargets.length
  )) failV2(((sfDetailP015)=>new SfProjectCopyText("/source_6b71529677c3c9cace0cce46",`${sfDetailP015} 的冻结 Context Gateway requiredWriteTargets 无效`,{p0:sfDetailP015}))(sfCopyParameter(definition.id)))
  for (const [label, values] of [
    ['providerSourceKeys', gateway.providerSourceKeys],
    ['allowedResourceKinds', gateway.allowedResourceKinds],
    ['allowedDepths', gateway.allowedDepths],
    ['additionalReadToolNames', gateway.additionalReadToolNames],
  ] as const) {
    const permitsEmpty = fullCapture && (label === 'providerSourceKeys' || label === 'additionalReadToolNames')
    if (!Array.isArray(values) || (!permitsEmpty && values.length === 0)
      || values.some(value => typeof value !== 'string' || !value)
      || new Set(values).size !== values.length) {
      failV2(((sfDetailP016,sfDetailP19)=>new SfProjectCopyText("/source_c9a52a5da9022abd55f4efea",`${sfDetailP016} 的冻结 Context Gateway ${sfDetailP19} 无效`,{p0:sfDetailP016,p1:sfDetailP19}))(sfCopyParameter(definition.id),sfCopyParameter(label)))
    }
  }
  for (const value of [
    gateway.maxReadCalls, gateway.maxRetrievedTokens,
    gateway.maxPlanningSteps, gateway.maxPlanningModelTokens,
  ]) {
    if (!Number.isSafeInteger(value) || value < 1) {
      failV2(((sfDetailP017)=>new SfProjectCopyText("/source_94a317606f1996b82b7b7c23",`${sfDetailP017} 的冻结 Context Gateway budget 无效`,{p0:sfDetailP017}))(sfCopyParameter(definition.id)))
    }
  }
  if (gateway.allowedDepths.includes('original') && !gateway.allowOriginalRead) {
    failV2(((sfDetailP018)=>new SfProjectCopyText("/source_429ce0745c09b511c399819a",`${sfDetailP018} 的冻结 Context Gateway original 权限冲突`,{p0:sfDetailP018}))(sfCopyParameter(definition.id)))
  }
}

function writeTargetsEqual(left: readonly AgentRunWriteTargetV1[], right: readonly AgentRunWriteTargetV1[]): boolean {
  return canonicalStringify(left) === canonicalStringify(right)
}

/** Verify a frozen V2 binding without consulting the mutable live registry. */
export async function assertAgentSkillExecutionBindingIntegrityV2(
  binding: AgentSkillExecutionBindingV2,
  label: string | SfProjectCopyFragment = new SfProjectCopyText('/source_81192eae2d85c34aaf77d5ed', 'Agent Skill execution binding v2'),
): Promise<void> {
  if (binding.version !== 2 || binding.skillVersion !== 2) failV2(((sfDetailP019)=>new SfProjectCopyText("/source_bc84f7ed1a192047f5924ac7",`${sfDetailP019} 版本无效`,{p0:sfDetailP019}))(sfCopyParameter(label)))
  if (!binding.toolSchemaVersion.trim() || !/^[a-f0-9]{64}$/.test(binding.toolSchemaHash)) {
    failV2(((sfDetailP020)=>new SfProjectCopyText("/source_0f92e827ed5497dced8742cc",`${sfDetailP020} tool schema 快照无效`,{p0:sfDetailP020}))(sfCopyParameter(label)))
  }
  const definition = parseDefinitionJsonV2(binding)
  assertFrozenGatewayPolicyV1(definition)
  if (canonicalStringify(definition) !== binding.skillDefinitionJson) {
    failV2(((sfDetailP021)=>new SfProjectCopyText("/source_0cea5521d72a7dc189d7154c",`${sfDetailP021} Skill definition JSON 不是规范序列化`,{p0:sfDetailP021}))(sfCopyParameter(label)))
  }
  if (await hashCanonicalValue(definition) !== binding.skillDefinitionHash) {
    failV2(((sfDetailP022)=>new SfProjectCopyText("/source_0381a8e1a198671c1829403e",`${sfDetailP022} skillDefinitionHash 不匹配`,{p0:sfDetailP022}))(sfCopyParameter(label)))
  }
  if (await hashCanonicalValue(taskRequestPolicyBodyV2(definition, binding.taskRequest)) !== binding.contextAccessPolicyHash) {
    failV2(((sfDetailP023)=>new SfProjectCopyText("/source_c42bf126c336f98584673c1f",`${sfDetailP023} contextAccessPolicyHash 不匹配`,{p0:sfDetailP023}))(sfCopyParameter(label)))
  }
  if (definition.promptVersion !== binding.promptVersion
    || (binding.taskRequest ? !Number.isSafeInteger(binding.maxOutputTokens) || binding.maxOutputTokens! < 0
      : definition.maxOutputTokens !== binding.maxOutputTokens)) {
    failV2(((sfDetailP024)=>new SfProjectCopyText("/source_ef3cb1d357b1b35b759e959c",`${sfDetailP024} Prompt 或输出预算未绑定到 Skill snapshot`,{p0:sfDetailP024}))(sfCopyParameter(label)))
  }
  const activations = normalizeActivations(definition, binding.optionalContextActivations)
  if (canonicalStringify(activations) !== canonicalStringify(binding.optionalContextActivations)) {
    failV2(((sfDetailP025)=>new SfProjectCopyText("/source_ca7ad2cec61c95c2abf4ee2c",`${sfDetailP025} optional source activation 不是规范顺序`,{p0:sfDetailP025}))(sfCopyParameter(label)))
  }
  const activated = new Set(activations.map(item => item.sourceKey))
  const expectedSources = [
    ...definition.resolvedToolSourceKeys,
    ...definition.contextSourceKeys,
    ...definition.optionalContextSourceKeys.filter(sourceKey => activated.has(sourceKey)),
  ]
  if (canonicalStringify(expectedSources) !== canonicalStringify(binding.contextSourceKeys)) {
    failV2(((sfDetailP026)=>new SfProjectCopyText("/source_026f870fd8af6d3f762c2895",`${sfDetailP026} contextSourceKeys 不是 Skill snapshot 的精确派生集合`,{p0:sfDetailP026}))(sfCopyParameter(label)))
  }
  const selected = binding.writeTargets.map(target => ({
    table: target.table,
    fields: target.fields,
    mode: target.mode,
    ...(target.adoptionExtension ? { adoptionExtension: target.adoptionExtension } : {}),
  }))
  const normalizedWrites = normalizeWriteTargets(definition, selected)
  if (!writeTargetsEqual(normalizedWrites, binding.writeTargets)) {
    failV2(((sfDetailP027)=>new SfProjectCopyText("/source_20e269ccf4b13c2687cde75b",`${sfDetailP027} writeTargets 不是 Skill snapshot 的规范子集`,{p0:sfDetailP027}))(sfCopyParameter(label)))
  }
}

export function assertAgentSkillBindingMatchesAssemblyV2(
  binding: AgentSkillExecutionBindingV2,
  assembled: AssembleContextResult,
  label: string | SfProjectCopyFragment = new SfProjectCopyText('/source_1f849b7c1e233d057ea7f04b', 'Agent Skill binding/assembly'),
): void {
  const observed = assembled.sourceEvidence?.map(item => item.key)
    ?? [...new Set([...assembled.included, ...assembled.omitted, ...assembled.trimmed])]
  const expected = [...binding.contextSourceKeys].sort()
  const actual = [...new Set(observed)].sort()
  if (canonicalStringify(actual) !== canonicalStringify(expected)) {
    failV2(((sfDetailP028)=>new SfProjectCopyText("/source_b046dab3f2b2211fff027d5e",`${sfDetailP028} 实际来源集合与冻结 Skill binding 不相等`,{p0:sfDetailP028}))(sfCopyParameter(label)))
  }
}

export function createAgentSkillExecutionBindingV1(
  skill: AgentSkillDefinitionV1,
): AgentSkillExecutionBindingV1 {
  return {
    version: AGENT_EXECUTION_BINDING_VERSION_V1,
    skillId: skill.id,
    skillVersion: skill.version,
    promptVersion: skill.promptVersion,
    toolSchemaVersion: AGENT_TOOL_SCHEMA_VERSION_V1,
    toolSchemaHash: AGENT_TOOL_SCHEMA_HASH_V1,
  }
}

export function assertAgentSkillExecutionBindingV1(
  binding: AgentSkillExecutionBindingV1,
  skill: AgentSkillDefinitionV1,
  label: string | SfProjectCopyFragment = new SfProjectCopyText('/source_bba44ffd986fa3321aa9a15b', 'Agent execution binding'),
): void {
  const exactKeys = [
    'version',
    'skillId',
    'skillVersion',
    'promptVersion',
    'toolSchemaVersion',
    'toolSchemaHash',
  ]
  if (
    !binding
    || typeof binding !== 'object'
    || Array.isArray(binding)
    || Object.keys(binding).length !== exactKeys.length
    || Object.keys(binding).some(key => !exactKeys.includes(key))
    || binding.version !== AGENT_EXECUTION_BINDING_VERSION_V1
    || binding.skillId !== skill.id
    || binding.skillVersion !== skill.version
    || binding.promptVersion !== skill.promptVersion
    || !AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1.some(pair => (
      pair.version === binding.toolSchemaVersion && pair.hash === binding.toolSchemaHash
    ))
  ) throw new SfProjectCopyError('/source_fc393015c4091b7ba20f9098', `${label} 与当前 Skill/Prompt/Tool 版本不一致`, { p0: label })
}

export async function verifyAgentToolSchemaBindingV1(): Promise<boolean> {
  return await hashCanonicalValue(getAgentToolSchemaSnapshotV1()) === AGENT_TOOL_SCHEMA_HASH_V1
}
