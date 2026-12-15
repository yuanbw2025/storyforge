import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { estimateTokens } from '../ai/context-budget'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  createContextManifestFromAssemblyV1,
  createContextManifestV2FromV1,
} from '../agent/run/context-manifest'
import { getAgentSkillV1 } from '../agent/skill-registry'
import {
  executeContextGatewayV1,
  type ContextGatewayExecutionV1,
} from '../context-gateway/execution'
import type { AssembleContextResult } from '../registry/types'
import type {
  AgentRunScopeV1,
  ContextManifestV2,
  WorkspaceScope,
} from '../types'
import {
  getTextOpenWorldRuntimeAISkillContractV1,
  type TextOpenWorldRuntimeAISkillIdV1,
} from './runtime-ai-contract'
import {
  loadTextOpenWorldRuntimeContextCatalogV1,
  textOpenWorldRuntimeContextEntityAnchorV1,
  type TextOpenWorldRuntimeContextResourceV1,
} from './runtime-ai-context-provider'
import type { TextOpenWorldDirectorTriggerV1 } from '../types'

export interface TextOpenWorldRuntimeAIContextRequestV1 {
  locale?: LangCode
  scope: WorkspaceScope
  contractScope: AgentRunScopeV1
  skillId: TextOpenWorldRuntimeAISkillIdV1
  objective: string
  targetSceneKey?: string
  targetActorKey?: string
  targetQuestInstanceKey?: string
  terminalCommandIds?: readonly string[]
  selectedTemplateKey?: string
  directorTrigger?: TextOpenWorldDirectorTriggerV1
  signal?: AbortSignal
}

export interface TextOpenWorldRuntimeAIContextSelectionV1 {
  version: 1
  skillId: TextOpenWorldRuntimeAISkillIdV1
  productRuntimeSessionId: number
  sequence: number
  stateHash: string
  visibilityHash: string
  runtimeSourceHash: string
  requestedLogicalSlices: string[]
  sliceCoverage: Array<{ logicalSlice: string; resourceKeys: string[] }>
  mandatoryResourceKeys: string[]
  allowedResourceKeys: string[]
  omittedResourceKeys: Array<{ resourceKey: string; reasonCode: string }>
  selectionHash: string
}

export interface TextOpenWorldRuntimeAIContextPreparationV1 {
  execution: ContextGatewayExecutionV1
  selection: TextOpenWorldRuntimeAIContextSelectionV1
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_3bdd57b700a6927d8bf4120e", `[text-open-world-runtime-ai-context] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function normalizedToken(value: string | undefined, label: string | SfProjectCopyFragment): string | undefined {
  if (value == null) return undefined
  const result = value.trim().normalize('NFC')
  if (!result || result.length > 200 || /\s/.test(result)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP0}无效`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return result
}

function normalizedTokens(values: readonly string[] | undefined, label: string | SfProjectCopyFragment): string[] {
  const result = [...new Set((values ?? []).map(value => normalizedToken(value, label)!))].sort()
  if (result.length > 64) fail(((sfDetailP02)=>new SfProjectCopyText("/source_675f392f63be5e090769073e",`${sfDetailP02}超过64项显式证据上限`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  return result
}

function targetSpecificResourceAllowed(input: {
  resource: TextOpenWorldRuntimeContextResourceV1
  targetSceneKey?: string
  targetActorKey?: string
  targetQuestInstanceKey?: string
  terminalCommandIds: ReadonlySet<string>
  selectedTemplateKey?: string
  directorTrigger?: string
}): boolean {
  const key = input.resource.descriptor.resourceKey
  const sceneScoped = key.includes(':scene:')
    || key.includes(':scene-actions:')
    || key.includes(':scene-choices:')
    || key.includes(':actor-knowledge-scene:')
  const sceneAggregate = key.includes(':scene-current')
    || key.includes(':actions-available')
    || key.includes(':choices-available')
    || key.includes(':actor-knowledge:')
  if (input.targetSceneKey) {
    if (sceneAggregate) return false
    if (sceneScoped && !input.resource.targetKeys.includes(input.targetSceneKey)) return false
  } else if (sceneScoped) {
    return false
  }
  if (key.includes(':terminal-receipt:')) {
    return input.resource.targetKeys.some(target => input.terminalCommandIds.has(target))
  }
  if (key.includes(':template:')) {
    return input.selectedTemplateKey != null
      && input.resource.targetKeys.includes(input.selectedTemplateKey)
  }
  if (key.includes(':director-candidates:')) {
    return input.directorTrigger != null
      && input.resource.targetKeys.includes(input.directorTrigger)
  }
  if (key.includes(':actor:') || key.includes(':attitude:') || key.includes(':actor-memory:')
    || key.includes(':actor-knowledge:') || key.includes(':actor-knowledge-scene:')) {
    return input.targetActorKey != null
      && input.resource.targetKeys.includes(input.targetActorKey)
  }
  if (key.includes(':quest:') && input.targetQuestInstanceKey != null) {
    return input.resource.targetKeys.includes(input.targetQuestInstanceKey)
  }
  return true
}

function isLongTailResource(resource: TextOpenWorldRuntimeContextResourceV1): boolean {
  const key = resource.descriptor.resourceKey
  return key.includes(':known-fact:') || key.includes(':quest:')
}

function assertCapabilityInputs(input: {
  skillId: TextOpenWorldRuntimeAISkillIdV1
  targetActorKey?: string
  terminalCommandIds: readonly string[]
  selectedTemplateKey?: string
  directorTrigger?: string
}): void {
  if (input.skillId === 'prose.text-open-world-runtime-dialogue' && !input.targetActorKey) {
    fail(new SfProjectCopyText("/source_a96a95f1e0c1c8cfca6ec16a",'NPC对白必须指定当前在场targetActorKey'))
  }
  if (input.skillId === 'prose.text-open-world-runtime-expression' && !input.terminalCommandIds.length) {
    fail(new SfProjectCopyText("/source_dfc0a61ec9a7c3184664c263",'结果演绎必须指定至少一个已提交terminalCommandId'))
  }
  if (input.skillId === 'prose.text-open-world-runtime-quest-packaging' && !input.selectedTemplateKey) {
    fail(new SfProjectCopyText("/source_702a9de7ba703c4394e71dde",'地区任务包装必须指定代码已选selectedTemplateKey'))
  }
  if (input.skillId === 'prose.text-open-world-runtime-direction' && !input.directorTrigger) {
    fail(new SfProjectCopyText("/source_03baada8b40a8cf87f6f793f",'导演建议必须指定代码当前评估的directorTrigger'))
  }
  if (input.skillId === 'prose.text-open-world-runtime-memory' && !input.targetActorKey) {
    fail(new SfProjectCopyText("/source_160855830973aadf805fe86b",'最小记忆上下文必须指定当前角色作用域；终态命令窗口可以为空'))
  }
}

function assertExactRuntimeBoundary(input: {
  contractScope: AgentRunScopeV1
  productRuntimeSessionId: number
  sequence: number
  stateHash: string
  visibilityHash: string
  runtimeSourceHash: string
}): void {
  const runtime = input.contractScope.runtime
  if (!runtime
    || runtime.productRuntimeSessionId !== input.productRuntimeSessionId
    || runtime.baseSequence !== input.sequence
    || runtime.stateHash !== input.stateHash
    || runtime.visibilityHash !== input.visibilityHash
    || runtime.releaseHash !== input.runtimeSourceHash) {
    fail(new SfProjectCopyText("/source_a045de2ca723b82669474874",'RunContract的Release/Session/Sequence/State/Visibility边界与当前资源目录不一致'))
  }
}

/**
 * Selects the exact per-Skill runtime packet through the shared Context
 * Gateway. It never calls a planning model: catalog pagination is complete,
 * long-tail facts/quests are ranked semantically, and every omission is
 * retained by the selector/retrieval trace instead of a hidden `slice(0,n)`.
 */
export async function prepareTextOpenWorldRuntimeAIContextV1(
  input: TextOpenWorldRuntimeAIContextRequestV1,
): Promise<TextOpenWorldRuntimeAIContextPreparationV1> {
  const objective = input.objective.trim().normalize('NFC')
  if (!objective || objective.length > 4_000) fail(new SfProjectCopyText("/source_5c85d49048e12605a1d4d1c4",'objective无效'))
  const runtime = input.contractScope.runtime ?? fail(new SfProjectCopyText("/source_9f3de56a28ce93c284fe5f3a",'RunContract缺少runtime边界'))
  if (input.contractScope.projectId !== input.scope.projectId) fail(new SfProjectCopyText("/source_037b41f65271a7b48da44342",'RunContract与WorkspaceScope项目不一致'))
  const targetActorKey = normalizedToken(input.targetActorKey, 'targetActorKey')
  const targetSceneKey = normalizedToken(input.targetSceneKey, 'targetSceneKey')
  const targetQuestInstanceKey = normalizedToken(input.targetQuestInstanceKey, 'targetQuestInstanceKey')
  const terminalCommandIds = normalizedTokens(input.terminalCommandIds, 'terminalCommandIds')
  const selectedTemplateKey = normalizedToken(input.selectedTemplateKey, 'selectedTemplateKey')
  const directorTrigger = normalizedToken(input.directorTrigger, 'directorTrigger')
  assertCapabilityInputs({
    skillId: input.skillId,
    targetActorKey,
    terminalCommandIds,
    selectedTemplateKey,
    directorTrigger,
  })
  const registered = getTextOpenWorldRuntimeAISkillContractV1(input.skillId)
  const skill = getAgentSkillV1(input.skillId)
  const resourceScope = {
    projectId: input.scope.projectId,
    worldId: input.scope.worldId,
    workId: input.scope.workId,
    worldGroupId: input.contractScope.worldGroupId,
    productRuntimeSessionId: runtime.productRuntimeSessionId,
  }
  const catalog = await loadTextOpenWorldRuntimeContextCatalogV1(resourceScope, input.locale)
  assertExactRuntimeBoundary({
    contractScope: input.contractScope,
    productRuntimeSessionId: catalog.session.id,
    sequence: catalog.sequence,
    stateHash: catalog.stateHash,
    visibilityHash: catalog.visibilityHash,
    runtimeSourceHash: catalog.runtimeSourceHash,
  })
  const requestedSlices = [...new Set(['runtime.boundary', ...registered.reads.logicalSlices])].sort()
  const terminalSet = new Set(terminalCommandIds)
  const eligible = catalog.resources.filter(resource => (
    resource.logicalSlices.some(slice => requestedSlices.includes(slice))
    && targetSpecificResourceAllowed({
      resource,
      targetSceneKey,
      targetActorKey,
      targetQuestInstanceKey,
      terminalCommandIds: terminalSet,
      selectedTemplateKey,
      directorTrigger,
    })
  ))
  const allowedResourceKeys = eligible.map(item => item.descriptor.resourceKey).sort()
  const mandatory = eligible.filter(resource => {
    if (!isLongTailResource(resource)) return true
    if (targetQuestInstanceKey && resource.targetKeys.includes(targetQuestInstanceKey)) return true
    if (targetActorKey && resource.targetKeys.includes(targetActorKey)) return true
    return false
  })
  const mandatoryResourceKeys = mandatory.map(item => item.descriptor.resourceKey).sort()
  const sliceCoverage = requestedSlices.map(logicalSlice => ({
    logicalSlice,
    resourceKeys: eligible
      .filter(resource => resource.logicalSlices.includes(logicalSlice))
      .map(resource => resource.descriptor.resourceKey)
      .sort(),
  }))
  const missing = sliceCoverage.filter(item => item.resourceKeys.length === 0)
  if (missing.length) fail(((sfDetailP03)=>new SfProjectCopyText("/source_24c8c43cb6ba68192a94877d",`逻辑读取片缺少授权资源:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(missing.map(item => item.logicalSlice).join('、'))))
  if (!allowedResourceKeys.length || !mandatoryResourceKeys.length) fail(new SfProjectCopyText("/source_838abb56e623ea70148cebbe",'当前Skill没有可执行的资源选择计划'))
  const entityKeys = [
    targetActorKey,
    targetSceneKey,
    targetQuestInstanceKey,
    selectedTemplateKey,
    directorTrigger,
    ...terminalCommandIds,
  ].filter((value): value is string => !!value).map(textOpenWorldRuntimeContextEntityAnchorV1)
  const execution = await executeContextGatewayV1({
    locale: input.locale,
    skill,
    scope: input.scope,
    worldGroupId: input.contractScope.worldGroupId,
    query: [objective, targetSceneKey, targetActorKey, targetQuestInstanceKey, selectedTemplateKey, directorTrigger, ...terminalCommandIds]
      .filter(Boolean).join('\n'),
    budgetTokens: registered.budget.maxInputTokens,
    mandatoryResourceKeys,
    mandatoryFullResourceKeys: mandatoryResourceKeys,
    targetResourceKeys: mandatoryResourceKeys,
    entityKeys,
    resourceScope,
    allowedResourceKeys,
    additionalReadsEnabled: false,
    signal: input.signal,
  })
  const selectedKeys = new Set(execution.selector.selected.map(item => item.resourceKey))
  const deliveredCoverage = sliceCoverage.map(item => ({
    logicalSlice: item.logicalSlice,
    resourceKeys: item.resourceKeys.filter(key => selectedKeys.has(key)),
  }))
  const undelivered = deliveredCoverage.filter(item => item.resourceKeys.length === 0)
  if (undelivered.length) fail(((sfDetailP04)=>new SfProjectCopyText("/source_da910767b963055af0e4c316",`Context Packet未交付逻辑读取片:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(undelivered.map(item => item.logicalSlice).join('、'))))
  const selectionBody = {
    version: 1 as const,
    skillId: input.skillId,
    productRuntimeSessionId: catalog.session.id,
    sequence: catalog.sequence,
    stateHash: catalog.stateHash,
    visibilityHash: catalog.visibilityHash,
    runtimeSourceHash: catalog.runtimeSourceHash,
    requestedLogicalSlices: requestedSlices,
    sliceCoverage: deliveredCoverage,
    mandatoryResourceKeys,
    allowedResourceKeys,
    omittedResourceKeys: execution.selector.omitted.map(item => ({
      resourceKey: item.resourceKey,
      reasonCode: item.reasonCode,
    })),
  }
  return {
    execution,
    selection: {
      ...selectionBody,
      selectionHash: await hashCanonicalValue(selectionBody),
    },
  }
}

/** Builds the V2 base which G6-03..08 finalize as the shared exact V3
 * ContextManifest around the actual model boundary. */
export async function createTextOpenWorldRuntimeAIContextBaseManifestV2(input: {
  preparation: TextOpenWorldRuntimeAIContextPreparationV1
  scope: WorkspaceScope
  runId: number
  stepId: string
  attempt: number
}): Promise<ContextManifestV2> {
  const packet = input.preparation.execution.contextPacket
  const assembled: AssembleContextResult = {
    text: packet.content,
    segments: [{
      label: readPreparedProjectCopy(input.preparation.execution.session.locale ?? 'zh-CN').text('/source_463cca767cffabaef192386c'),
      layer: 'L0',
      content: packet.content,
      tokens: packet.tokenCount,
      trimmable: false,
    }],
    included: ['openWorldRuntime'],
    omitted: [],
    trimmed: [],
    sourceEvidence: [{
      key: 'openWorldRuntime',
      status: 'included',
      delivery: 'full',
      sourceHash: packet.contentHash,
      originalCharacters: packet.content.length,
      inputCharacters: packet.content.length,
      originalTokens: packet.tokenCount,
      inputTokens: packet.tokenCount,
    }],
    totalInputTokens: packet.tokenCount,
    inputBudget: Math.max(packet.tokenCount, input.preparation.execution.selector.budgetTokens),
    overBudgetBeforeTrim: false,
    overBudgetAfterTrim: false,
  }
  if (estimateTokens(assembled.text) !== packet.tokenCount) fail(new SfProjectCopyText("/source_e97936e2d503d5b1e9f157a5",'Context Packet token证据不一致'))
  const manifestV1 = await createContextManifestFromAssemblyV1({
    runId: input.runId,
    stepId: input.stepId,
    attempt: input.attempt,
    projectId: input.scope.projectId,
    worldGroupId: input.preparation.selection.productRuntimeSessionId > 0
      ? input.preparation.execution.session.scope.worldGroupId ?? null
      : null,
    declaredSourceKeys: ['openWorldRuntime'],
    assembled,
    readerVersion: TEXT_OPEN_WORLD_RUNTIME_CONTEXT_READER_VERSION_V1,
  })
  return createContextManifestV2FromV1({ manifest: manifestV1, scope: input.scope })
}

export const TEXT_OPEN_WORLD_RUNTIME_CONTEXT_READER_VERSION_V1 = 'text-open-world-runtime-context-gateway-v1' as const
