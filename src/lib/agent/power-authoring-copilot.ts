import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { powerTranslator, powerTargetLabel, powerGeneratedLabel, preparePowerAuthoringLocale, assertCurrentPowerInstructionLanguageV1, POWER_AUTHORING_CATALOGS } from '../../i18n/power-authoring'
import { parsePowerInstructionLanguageV1, type PowerInstructionLanguageV1 } from '../cultivation/power-instruction-language'
import { canonRowResourceKeysV1 } from '../context-gateway/canon-provider'
import { db } from '../db/schema'
import { executeRegisteredAIEntryV1 } from './formal-ai-entry'
import Dexie, { type Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig, type ChatResult } from '../ai/client'
import { appendLanguageOutputConstraint } from '../ai/adapters/prompt-guards'
import { prepareGenerationNode, type GenerationNode } from '../generation/generation-node'
import { adopt } from '../registry/adopt'
import type { AIConfig, ChatMessage, WorkspaceScope, Worldview, PowerSystem } from '../types'
import { readOwnedRows, resolveReadScopeLike } from '../workspace/scope'
import { readPowerAuthoringBaselineV1, powerRemovalImpactHashV1, type PowerAuthoringBaselineV1 } from '../cultivation/power-authoring-adoption'
import { decodePowerStagesStrictV1, preparePowerAuthoringEditV1, type PowerAuthoringScopeV1, type PowerAuthoringTargetV1 } from '../cultivation/power-authoring-contract'
import { executeContextGatewayV1 } from '../context-gateway/execution'
import { assembleContextGatewayPacketV1, projectContextGatewayInputStateV1, contextGatewayInputStateSourceKeysV1 } from './context-gateway-input'
import { attachAgentContextInputStateV1, evidenceFromContextResult, resolveAgentContextPolicy, type AgentContextProfile } from './context-policy'
import { buildAgentSkillInputGuidanceV1, resolveAgentSkillV1 } from './skill-registry'
import { canonicalStringify, hashCanonicalValue } from './run/hash'

export interface PowerAuthoringRequestV1 {
  target: PowerAuthoringTargetV1
  /** Host allocated before dispatch, frozen in the original task, never model-selected. */
  allocatedStageIds: string[]
  /** Original host-captured instruction identity; legacy omission stays omitted. */
  instructionLanguage?: PowerInstructionLanguageV1
}
export interface PowerAuthoringCandidateV1 {
  version: 1
  value: unknown
  /** Only the author editor may add this after displaying the exact impact. */
  confirmedRemovalHash?: string
}
export interface PowerAuthoringCopilotSnapshotV1 {
  version: 1
  scope: PowerAuthoringScopeV1
  request: PowerAuthoringRequestV1
  baseline: PowerAuthoringBaselineV1
}
function object(value: unknown, keys: readonly string[], label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP02) => new SfProjectCopyError("/source_0d85470a09df3b24681890a1", `${sfErrorP02}必须是对象。`, {p0: sfErrorP02}))(sfCopyParameter(label))
  const row = value as Record<string, unknown>
  if (Object.keys(row).some(key => !keys.includes(key))) throw ((sfErrorP0) => new SfProjectCopyError("/source_c0a74fa4047aceda7cde874d", `${sfErrorP0}包含未登记字段。`, {p0: sfErrorP0}))(sfCopyParameter(label))
  return row
}
export function parsePowerAuthoringRequestV1(value: unknown): PowerAuthoringRequestV1 {
  const row = object(value, ['target', 'allocatedStageIds', 'instructionLanguage'], new SfProjectCopyText("/source_1fb2842220759d93641bf009",'力量生成请求'))
  const target = object(row.target, ['table', 'recordId', 'field', 'stageId', 'stageField'], new SfProjectCopyText("/source_87f91aab65358c2a4e788f34",'力量生成目标'))
  const fields: Record<string, readonly string[]> = { worldviews: ['powerHierarchy'], powerSystems: ['name', 'description', 'rules', 'levels'], cultivationSystems: ['name', 'description', 'stages'] }
  if (typeof target.table !== 'string' || !Object.prototype.hasOwnProperty.call(fields, target.table) || !fields[target.table].includes(String(target.field))
    || !Number.isSafeInteger(target.recordId) || Number(target.recordId) < 1) throw new SfProjectCopyError("/source_8b7cdc6dbb1db544e1554cad", '力量生成必须固定原记录与登记字段。')
  const hasStage = Object.prototype.hasOwnProperty.call(target, 'stageId') || Object.prototype.hasOwnProperty.call(target, 'stageField')
  if (hasStage && (target.table !== 'cultivationSystems' || target.field !== 'stages'
    || typeof target.stageId !== 'string' || !target.stageId.trim()
    || !['name', 'features', 'breakthrough', 'parentStageIds', 'branchLabel', 'tier'].includes(String(target.stageField)))) throw new SfProjectCopyError("/source_6338afa9d5d073ee7daa473a", '力量阶段目标不完整。')
  if (!Array.isArray(row.allocatedStageIds) || row.allocatedStageIds.some(id => typeof id !== 'string' || !id.trim())
    || new Set(row.allocatedStageIds).size !== row.allocatedStageIds.length
    || (target.field !== 'stages' || hasStage) && row.allocatedStageIds.length) throw new SfProjectCopyError("/source_e78f9912be7de4720d0d1565", '新增阶段 ID 白名单无效。')
  return { target: { table: target.table, recordId: target.recordId, field: target.field,
    ...(hasStage ? { stageId: target.stageId, stageField: target.stageField } : {}) } as PowerAuthoringTargetV1, allocatedStageIds: [...row.allocatedStageIds],
    ...(Object.prototype.hasOwnProperty.call(row, 'instructionLanguage') ? { instructionLanguage: parsePowerInstructionLanguageV1(row.instructionLanguage) } : {}) }
}
export function powerAuthoringLabelV1(target: PowerAuthoringTargetV1): string { return powerTargetLabel('zh-CN', target) }
export function powerAuthoringCurrentValueV1(snapshot: PowerAuthoringCopilotSnapshotV1): unknown {
  const { target } = snapshot.request
  const record = snapshot.baseline.snapshot.record as unknown as Record<string, unknown>
  if (target.table === 'cultivationSystems' && target.field === 'stages') {
    const stages = decodePowerStagesStrictV1(record.stages)
    if (!target.stageId) return { version: 1, updates: [], additions: [], removals: [] }
    const stage = stages.find(item => item.id === target.stageId)
    if (!stage) throw new SfProjectCopyError("/source_fa732326986a06df5bcb65ed", '原阶段已不存在。')
    return stage[target.stageField] ?? (target.stageField === 'tier' ? 0 : target.stageField === 'parentStageIds' ? [] : '')
  }
  return record[target.field] ?? ''
}
export function preparePowerCandidateV1(snapshot: PowerAuthoringCopilotSnapshotV1, candidate: PowerAuthoringCandidateV1) {
  return preparePowerAuthoringEditV1({ scope: snapshot.scope, target: snapshot.request.target, snapshot: snapshot.baseline.snapshot,
    allocatedStageIds: snapshot.request.allocatedStageIds, value: candidate.value })
}
export function parsePowerAuthoringCandidateV1(raw: string, snapshot: PowerAuthoringCopilotSnapshotV1, authorEdit = true): PowerAuthoringCandidateV1 {
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new SfProjectCopyError("/source_0fed4f508739edf96015da06", '力量候选需要完整 JSON；原响应已保留，请修正后重试。') }
  const row = object(value, ['version', 'value', ...(authorEdit ? ['confirmedRemovalHash'] : [])], new SfProjectCopyText("/source_981afa5b570af204dbc652e7",'力量候选'))
  if (row.version !== 1 || !Object.prototype.hasOwnProperty.call(row, 'value') || row.confirmedRemovalHash !== undefined && (typeof row.confirmedRemovalHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.confirmedRemovalHash))) throw new SfProjectCopyError("/source_324b4f7970e3f8fe2caca39b", '力量候选版本或作者确认无效。')
  const candidate = row as unknown as PowerAuthoringCandidateV1
  const prepared = preparePowerCandidateV1(snapshot, candidate)
  if (snapshot.request.target.field === 'name' && !String(prepared.patch.name).trim()) throw new SfProjectCopyError("/source_6c04f08cd2f9b1ba46aee0c5", '体系或路径名称不能为空。')
  return candidate
}
export function parsePowerAuthoringSnapshotV1(value: unknown): PowerAuthoringCopilotSnapshotV1 {
  const row = object(value, ['version', 'scope', 'request', 'baseline'], new SfProjectCopyText("/source_c7a759598b30b003326d538f",'力量候选快照'))
  if (row.version !== 1) throw new SfProjectCopyError("/source_40fd34e0d792c3412a77eb60", '力量候选快照版本无效。')
  const scope = object(row.scope, ['projectId', 'worldId', 'workId', 'worldGroupId'], new SfProjectCopyText("/source_e4f5647228db6fdc6f204d64",'力量候选作用域'))
  for (const key of ['projectId', 'worldId', 'workId']) if (!Number.isSafeInteger(scope[key]) || Number(scope[key]) < 1) throw new SfProjectCopyError("/source_6be7a94e3839afeeccce8d26", '力量候选缺少作品作用域。')
  if (scope.worldGroupId !== null && (!Number.isSafeInteger(scope.worldGroupId) || Number(scope.worldGroupId) < 1)) throw new SfProjectCopyError("/source_e33bac0911c597ac0bcbfab9", '力量候选分区无效。')
  const request = parsePowerAuthoringRequestV1(row.request)
  const baseline = object(row.baseline, ['snapshot', 'recordHash', 'references', 'referenceHash'], new SfProjectCopyText("/source_1c9ffa28433b2110f081a0ef",'力量采纳基线'))
  if (![baseline.recordHash, baseline.referenceHash].every(hash => typeof hash === 'string' && /^[a-f0-9]{64}$/.test(hash)) || !Array.isArray(baseline.references)) throw new SfProjectCopyError("/source_41fe4b27cdc9b082c708c020", '力量候选基线证据不完整。')
  const result = structuredClone({ version: 1, scope, request, baseline }) as unknown as PowerAuthoringCopilotSnapshotV1
  // Validate target, native owner, raw numeric fidelity and the original DAG before any paid call or restore.
  preparePowerCandidateV1(result, { version: 1, value: powerAuthoringCurrentValueV1(result) })
  return result
}
function assertPowerAuthoringAdmissionV1(scope: WorkspaceScope, transaction?: Transaction) {
  const projects = transaction ? transaction.table(db.projects.name) : db.projects
  const works = transaction ? transaction.table(db.works.name) : db.works
  return Dexie.Promise.all([projects.get(scope.projectId), works.get(scope.workId)]).then(([project, work]) => {
    if (!project || project.activeWorldId !== scope.worldId || project.activeWorkId !== scope.workId
      || work?.kind !== 'novel' || work.novelProfile !== 'long' || work.projectId !== scope.projectId || work.worldId !== scope.worldId) throw new SfProjectCopyError("/source_9e32dc328a0f6c79fff03418", '力量创作入口需要当前活动的长篇作品；请回到原作品重新核对。')
  })
}
async function assertSnapshotIntegrity(snapshot: PowerAuthoringCopilotSnapshotV1) {
  if (await hashCanonicalValue(snapshot.baseline.snapshot.record) !== snapshot.baseline.recordHash
    || await hashCanonicalValue(snapshot.baseline.references) !== snapshot.baseline.referenceHash) throw new SfProjectCopyError("/source_816a622e65b9c32ee2e7a5c0", '力量候选基线哈希不匹配。')
}
function assertSameScope(scope: WorkspaceScope, worldGroupId: number | null, snapshot: PowerAuthoringCopilotSnapshotV1) {
  if (scope.projectId !== snapshot.scope.projectId || scope.worldId !== snapshot.scope.worldId || scope.workId !== snapshot.scope.workId
    || worldGroupId !== snapshot.scope.worldGroupId) throw new SfProjectCopyError("/source_9497d42ce988bfaf776e7d39", '力量候选不属于当前作品、世界或分区。')
}
export async function assertPowerAuthoringCandidateReadyV1(input: { scope: WorkspaceScope; worldGroupId: number | null; snapshot: PowerAuthoringCopilotSnapshotV1; draft: string }) {
  const snapshot = parsePowerAuthoringSnapshotV1(input.snapshot)
  assertSameScope(input.scope, input.worldGroupId, snapshot)
  await assertPowerAuthoringAdmissionV1(input.scope)
  await assertSnapshotIntegrity(snapshot)
  const candidate = parsePowerAuthoringCandidateV1(input.draft, snapshot), prepared = preparePowerCandidateV1(snapshot, candidate)
  if (prepared.removedStageIds.length && candidate.confirmedRemovalHash !== await powerRemovalImpactHashV1(snapshot.baseline, prepared.removedStageIds)) throw new SfProjectCopyError("/source_6d02b3cddb6d2f9e772653e1", '请先核对并确认当前删除阶段及引用影响。')
  const current = await readPowerAuthoringBaselineV1(snapshot.scope, snapshot.request.target)
  if (current.recordHash !== snapshot.baseline.recordHash || current.referenceHash !== snapshot.baseline.referenceHash) throw new SfProjectCopyError("/source_3426be6b19fa97c84642b9fc", '力量原记录或引用已变化，请重新生成。')
}
export async function adoptRestoredPowerAuthoringCandidateV1(input: {
  scope: WorkspaceScope; worldGroupId: number | null; snapshot: PowerAuthoringCopilotSnapshotV1; draft: string; owner?: { transaction: Transaction }
}) {
  const snapshot = parsePowerAuthoringSnapshotV1(input.snapshot)
  assertSameScope(input.scope, input.worldGroupId, snapshot)
  if (input.owner) {
    await Dexie.waitFor(assertPowerAuthoringAdmissionV1(input.scope, input.owner.transaction))
    await Dexie.waitFor(assertSnapshotIntegrity(snapshot))
  } else {
    await assertPowerAuthoringAdmissionV1(input.scope)
    await assertSnapshotIntegrity(snapshot)
  }
  const candidate = parsePowerAuthoringCandidateV1(input.draft, snapshot)
  return adopt({ target: snapshot.request.target.table, mode: 'replace', data: candidate.value, powerAuthoring: {
    scope: snapshot.scope, edit: snapshot.request.target, recordHash: snapshot.baseline.recordHash,
    referenceHash: snapshot.baseline.referenceHash, allocatedStageIds: snapshot.request.allocatedStageIds,
    ...(candidate.confirmedRemovalHash ? { confirmedRemovalHash: candidate.confirmedRemovalHash } : {}),
  } }, input.owner)
}
export async function powerAuthoringCandidateMatchesBusinessV1(input: { scope: WorkspaceScope; worldGroupId: number | null; snapshot: PowerAuthoringCopilotSnapshotV1; draft: string }) {
  const snapshot = parsePowerAuthoringSnapshotV1(input.snapshot)
  assertSameScope(input.scope, input.worldGroupId, snapshot)
  await assertSnapshotIntegrity(snapshot)
  const prepared = preparePowerCandidateV1(snapshot, parsePowerAuthoringCandidateV1(input.draft, snapshot))
  const current = await readPowerAuthoringBaselineV1(snapshot.scope, snapshot.request.target)
  const before = snapshot.baseline.snapshot.record, after = current.snapshot.record
  return Reflect.get(before, 'ragDocumentId') === Reflect.get(after, 'ragDocumentId')
    && Object.entries(prepared.patch).every(([key, value]) => Reflect.get(after, key) === value)
}

export async function preparePowerAuthoringCopilotV1(input: {
  projectId: number; scope?: WorkspaceScope; worldGroupId: number | null; request: PowerAuthoringRequestV1; authorRequest: string
  contextProfile?: AgentContextProfile; configOverride?: AIConfig; signal?: AbortSignal
}, dependencies: { runAI?: (messages: ChatMessage[]) => Promise<string> } = {}) {
  input = { ...input, scope: input.scope && { ...input.scope }, request: parsePowerAuthoringRequestV1(input.request) }
  const request = input.request, locale = request.instructionLanguage?.locale ?? 'zh-CN'
  await preparePowerAuthoringLocale(locale)
  if (request.instructionLanguage) await assertCurrentPowerInstructionLanguageV1(request.instructionLanguage)
  const t = powerTranslator(locale)
  const scope = { ...await (input.scope ?? resolveReadScopeLike(input.projectId)), worldGroupId: input.worldGroupId }
  if (scope.projectId !== input.projectId) throw new SfProjectCopyError("/source_05c80b7d29070d1dad9add32", '力量任务项目不匹配。')
  await assertPowerAuthoringAdmissionV1(scope)
  const baseline = await readPowerAuthoringBaselineV1(scope, request.target)
  const snapshot = parsePowerAuthoringSnapshotV1({ version: 1, scope, request, baseline })
  await assertSnapshotIntegrity(snapshot)
  const skill = resolveAgentSkillV1('world-origin', 'world-origin.power-authoring')
  const resolution = resolveRequestConfig(input.configOverride ?? useAIConfigStore.getState().config, { category: 'agent.world-foundation.power-authoring' })
  const config = resolution.config
  const profile = input.contextProfile ?? 'balanced', policy = resolveAgentContextPolicy(skill.contextTaskKind, profile)
  // Reuse the existing registered Canon record provider. Power and cultivation
  // records already publish worldview-field resources; no duplicate source/store.
  const targetKey = `worldview-field:${Reflect.get(baseline.snapshot.record, 'ragDocumentId')}`
  const workspace = { projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId }
  const [worldviews, powerRules] = await Promise.all([
    readOwnedRows<Worldview>(workspace, 'worldviews', { owner: 'world' }), readOwnedRows<PowerSystem>(workspace, 'powerSystems', { owner: 'world' }),
  ])
  const overviewKeys = await Promise.all(worldviews.filter(row => (row.worldGroupId ?? null) === input.worldGroupId && row.powerHierarchy?.trim()).map(async row => {
    const key = (await canonRowResourceKeysV1('worldviews', { ...row })).fields.powerHierarchy
    if (!key) throw new SfProjectCopyError("/source_73b389b705d133b4a24b6254", '共享力量概述缺少可验证原文来源，未调用模型。')
    return key
  }))
  const ruleKeys = await Promise.all(powerRules.filter(row => (row.worldGroupId ?? null) === input.worldGroupId
    && [row.name, row.description, row.levels, row.rules].some(value => value?.trim())).map(async row => {
      const key = (await canonRowResourceKeysV1('powerSystems', { ...row })).record
      if (!key) throw new SfProjectCopyError("/source_6ddd591d77c030bf16a411b9", '共享力量规则缺少可验证来源，未调用模型。')
      return key
    }))
  const mandatoryKeys = [...new Set([targetKey, ...overviewKeys, ...ruleKeys])]

  const contextGatewayExecution = await executeContextGatewayV1({ modelConfig: config, skill, scope: { projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId }, worldGroupId: input.worldGroupId,
    locale, budgetTokens: Math.min(policy.maxInputTokens, skill.contextGateway!.maxRetrievedTokens),
    query: t('generation_query', { label: powerTargetLabel(locale, request.target), request: input.authorRequest }),
    mandatoryResourceKeys: mandatoryKeys, mandatoryFullResourceKeys: mandatoryKeys, targetResourceKeys: [targetKey],
    additionalReadsEnabled: false, signal: input.signal })
  const assembled = assembleContextGatewayPacketV1(contextGatewayExecution, contextGatewayExecution.modelBudget?.inputBudget ?? policy.maxInputTokens)
  const state = projectContextGatewayInputStateV1(skill, contextGatewayExecution, assembled)
  if (state.state === 'empty') throw new SfProjectCopyError("/source_68b00c156ce2a0ff19a6a847", '力量目标的已登记原文未读入，未调用模型。')
  const contextEvidence = attachAgentContextInputStateV1(evidenceFromContextResult(profile, assembled), state)
  contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(skill, contextGatewayExecution)
  const assertFresh = async () => {
    if (request.instructionLanguage) await assertCurrentPowerInstructionLanguageV1(request.instructionLanguage)
    await assertPowerAuthoringAdmissionV1(scope)
    const current = await readPowerAuthoringBaselineV1(scope, request.target)
    if (current.recordHash !== baseline.recordHash || current.referenceHash !== baseline.referenceHash) throw new SfProjectCopyError("/source_4304381edea91f50f0ccafee", '力量原记录或引用已变化，未继续生成；请重新核对。')
  }
  await assertFresh()
  const example = request.target.field === 'stages' && !('stageId' in request.target)
    ? { version: 1, updates: [], additions: request.allocatedStageIds.slice(0, 1).map(id => ({ id, name: t('generation_stageName'), parentStageIds: [], features: t('label_features'), breakthrough: t('label_breakthrough') })), removals: [] }
    : powerAuthoringCurrentValueV1(snapshot)
  const inputGuidance = () => {
    if (locale === 'zh-CN') return buildAgentSkillInputGuidanceV1(skill, state)
    const key = state.state === 'empty' ? 'generation_policyEmpty' : state.state === 'partial' ? 'generation_policyPartial' : 'generation_policyComplete'
    const registered = skill.inputPolicy.states[state.state]
    if (registered.handling !== state.handling || registered.instruction !== POWER_AUTHORING_CATALOGS['zh-CN'][key]) throw new Error('POWER_INPUT_POLICY_SOURCE_CHANGED')
    const list = (values: readonly string[]) => values.length ? values.join(', ') : t('generation_none')
    const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
    return [t('generation_inputHeader', { state: state.state, handling: state.handling }), t(key),
      t('generation_inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
      ...(degraded.length ? [t('generation_inputDegraded', { sources: list(degraded) })] : [])].join('\n')
  }
  const messages = appendLanguageOutputConstraint([{ role: 'system', content: [
    t('generation_intro'), t('generation_identity'), t('generation_graph'), t('generation_json'),
  ].join('\n') }, { role: 'user', content: [inputGuidance(),
    t('generation_author', { request: input.authorRequest }), t('generation_target', { target: JSON.stringify(request.target) }),
    t('generation_ids', { ids: JSON.stringify(request.allocatedStageIds) }), t('generation_context', { context: assembled.text }),
    t('generation_example', { example: JSON.stringify({ version: 1, value: example }) }),
  ].join('\n\n') }], locale, !request.instructionLanguage)
  const runRaw = async (sent: ChatMessage[], result?: ChatResult) => {
    await assertFresh()
    const observedResult = result ?? {}
    observedResult.beforeModelDispatch = assertFresh
    const output = dependencies.runAI ? await dependencies.runAI(sent) : await executeRegisteredAIEntryV1('world.power-authoring', sent, config, {
      category: 'agent.world-foundation.power-authoring', projectId: input.projectId,
      configOverrides: { temperature: 0.35 }, contextOverflowPolicy: 'reject',
    }, input.signal, observedResult, undefined, resolution)
    return { output }
  }
  const node: GenerationNode<unknown, PowerAuthoringCandidateV1, unknown> = {
    id: `agent.power-authoring:${input.projectId}:${request.target.table}:${request.target.recordId}`, kind: 'world-origin.power-authoring', editableInput: true,
    assembleInput: () => messages,
    run: async sent => parsePowerAuthoringCandidateV1((await runRaw(sent)).output, snapshot, false),
    gate: output => { try { preparePowerCandidateV1(snapshot, output); return { status: 'pass', issues: [] } } catch (cause) { return { status: 'blocked', issues: [{ code: 'power-authoring-contract', message: cause instanceof Error ? cause.message : String(cause) }] } } },
    adopt: output => adoptRestoredPowerAuthoringCandidateV1({ scope, worldGroupId: input.worldGroupId, snapshot, draft: JSON.stringify(output) }),
  }
  return { node, prepared: prepareGenerationNode(node, {}), input: { assembled }, snapshot, contextSources: contextEvidence.included, contextEvidence,
    contextGatewayExecution, label: powerGeneratedLabel(locale, request.target), modelIdentity: { provider: config.provider, model: config.model }, runRaw }
}

export function samePowerAuthoringTargetV1(left: PowerAuthoringTargetV1, right: PowerAuthoringTargetV1) { return canonicalStringify(left) === canonicalStringify(right) }
