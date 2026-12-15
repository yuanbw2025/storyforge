import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertTextOpenWorldSessionNewWorkV1 } from './source-admission'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import {
  appendAgentRunEventV1,
  appendRuntimeCandidateAdoptedV1,
  createAgentRunV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import {
  assertOpenWorldRuntimeHarnessFreshV1,
  captureOpenWorldRuntimeHarnessBoundaryV1,
} from '../agent/run/runtime-scope'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
} from '../context-gateway/attempt-evidence'
import { db } from '../db/schema'
import type {
  AIConfig,
  ChatMessage,
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
  WorkspaceScope,
} from '../types'
import { createTextOpenWorldActionRegistryV1 } from './action-registry'
import {
  createTextOpenWorldRuntimeAIRunContractV1,
  TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
} from './runtime-ai-contract'
import {
  createTextOpenWorldRuntimeAIContextBaseManifestV2,
  prepareTextOpenWorldRuntimeAIContextV1,
} from './runtime-ai-context'
import { executeTextOpenWorldRuntimeAISkillV1 } from './runtime-ai-execution'
import { parseTextOpenWorldModulesV1 } from './modules'
import { readProductRuntimeState } from './runtime-api'
import { isTextOpenWorldSceneSurfaceActionV1, projectTextOpenWorldScenesV1 } from './scene-projection'
import { verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'
import { deriveTextOpenWorldContextsV1, parseTextOpenWorldSessionProjectionV1 } from './session-projection'

export const TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1 = 'text-open-world-runtime-ai:intent' as const
export const TEXT_OPEN_WORLD_RUNTIME_INTENT_CONFIDENCE_V1 = 0.72 as const

const HASH = /^[a-f0-9]{64}$/
const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const MAX_OPTIONS = 12

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

export interface TextOpenWorldRuntimeIntentAuthorizationV1 {
  schema: 'storyforge.text-open-world.runtime-intent-authorization'
  version: 1
  runId: number
  candidateHash: string
  contextManifestHash: string
  terminalReceiptHash: string
  baseSequence: number
  selectedKind: 'action' | 'choice'
  selectedKey: string
  actionKey: string
  targetKey: string | null
  authorizationHash: string
}

export interface TextOpenWorldRuntimeIntentEvidenceV1 {
  schema: 'storyforge.text-open-world.runtime-intent-evidence'
  version: 1
  candidateHash: string
  contextManifestHash: string
  terminalReceiptHash: string
  selectedKind: 'action' | 'choice'
  selectedKey: string
  actionKey: string
  targetKey: string | null
}

export interface TextOpenWorldRuntimeIntentOptionV1 {
  optionKey: string
  selectedKind: 'action' | 'choice'
  selectedKey: string
  actionKey: string
  targetKey: string | null
  label: string
  description: string
  confirmationRequired: boolean
  authorization: TextOpenWorldRuntimeIntentAuthorizationV1
}

export interface TextOpenWorldRuntimeIntentResolutionV1 {
  version: 1
  source: 'ai-candidate'
  status: 'mapped' | 'needs-selection' | 'low-confidence' | 'reply-only' | 'unsupported'
  selectedSceneKey: string
  baseSequence: number
  candidateHash: string
  contextManifestHash: string
  runId: number
  confidence: number
  options: TextOpenWorldRuntimeIntentOptionV1[]
  replyText: string
  boundaryExplanation: string | null
}

interface RuntimeIntentDraftV1 {
  kind: 'dialogue-only' | 'mapped-action' | 'mapped-choice' | 'unsupported'
  confidence: number
  actionKeys: string[]
  choiceKeys: string[]
  extractedArguments: { targetKey?: string | null }
  rationale: string
  requiresConfirmation: boolean
  boundaryExplanation: string | null
  replyText: string
}

interface RuntimeIntentCandidateV1 extends RuntimeIntentDraftV1 {
  schema: 'storyforge.text-open-world.runtime-intent-candidate'
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  selectedSceneKey: string
  utteranceHash: string
  contextManifestHash: string
  candidateHash: string
}

interface RuntimeIntentSurfaceV1 {
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  sceneKey: string
  actions: TextOpenWorldActionAvailabilityV1[]
  choices: Array<{ key: string; label: string; description: string; actionKey: string }>
}

interface ProjectedOptionV1 {
  optionKey: string
  selectedKind: 'action' | 'choice'
  selectedKey: string
  actionKey: string
  targetKey: string | null
  label: string
  description: string
  confirmationRequired: boolean
}

function fail(code: string | SfProjectCopyFragment, message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_bca3adbf5f37bc98e0ad0e89", `[text-open-world-runtime-intent:${sfErrorP0}] ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(code), sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('schema', ((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail('schema', ((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number, nullable = false): string | null {
  if (value === null && nullable) return null
  if (typeof value !== 'string') fail('schema', ((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_80dda56f7e074229af386dc6",`${sfDetailP03}必须是字符串${sfDetailP1}`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(nullable ? new SfProjectCopyText('/source_f2f1242f445e55f581b6005f', '或null') : '')))
  const normalized = value.normalize('NFC').trim()
  if (normalized.length > maximum) fail('schema', ((sfDetailP04,sfDetailP12)=>new SfProjectCopyText("/source_7e7eeb00daee2752b4b9d4fa",`${sfDetailP04}超过${sfDetailP12}字符`,{p0:sfDetailP04,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  return normalized
}

function stableKeys(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.length > 4) fail('schema', ((sfDetailP05)=>new SfProjectCopyText("/source_d17b4993dc30bc8d7185d924",`${sfDetailP05}必须是最多4项数组`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  const keys = value.map((item, index) => {
    if (typeof item !== 'string' || !STABLE_KEY.test(item)) fail('schema', ((sfDetailP06,sfDetailP13)=>new SfProjectCopyText("/source_0b72064d57efa740d6d04a1f",`${sfDetailP06}[${sfDetailP13}]不是稳定键`,{p0:sfDetailP06,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(index)))
    return item
  })
  if (new Set(keys).size !== keys.length) fail('schema', ((sfDetailP07)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP07}不得重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return keys
}

function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]!
  try {
    return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出'))
  } catch (error) {
    if (error instanceof SyntaxError) fail('protocol', new SfProjectCopyText("/source_42fb0f3666edf47ae7d61ec2",'模型输出不是有效JSON'))
    throw error
  }
}

function parseDraft(output: string): RuntimeIntentDraftV1 {
  const source = parseJson(output)
  exact(source, [
    'kind', 'confidence', 'actionKeys', 'choiceKeys', 'extractedArguments', 'rationale',
    'requiresConfirmation', 'boundaryExplanation', 'replyText',
  ], new SfProjectCopyText("/source_17923feb46d60857ecc0fed6",'意图候选'))
  if (!['dialogue-only', 'mapped-action', 'mapped-choice', 'unsupported'].includes(String(source.kind))) {
    fail('schema', new SfProjectCopyText("/source_af78914b373d290f18a1b2b1",'kind无效'))
  }
  if (typeof source.confidence !== 'number' || !Number.isFinite(source.confidence)
    || source.confidence < 0 || source.confidence > 1) fail('schema', new SfProjectCopyText("/source_537dca66b0f215066932fc84",'confidence必须在0到1之间'))
  if (typeof source.requiresConfirmation !== 'boolean') fail('schema', new SfProjectCopyText("/source_4198a33d5526a9d995a832ab",'requiresConfirmation必须是布尔值'))
  const actionKeys = stableKeys(source.actionKeys, 'actionKeys')
  const choiceKeys = stableKeys(source.choiceKeys, 'choiceKeys')
  const argumentsRecord = record(source.extractedArguments, 'extractedArguments')
  if (Object.keys(argumentsRecord).some(key => key !== 'targetKey')) fail('schema', new SfProjectCopyText("/source_037dc14212a7a5c4b250a398",'extractedArguments只允许targetKey'))
  const targetKey = argumentsRecord.targetKey
  if (targetKey !== undefined && targetKey !== null
    && (typeof targetKey !== 'string' || !STABLE_KEY.test(targetKey))) fail('schema', new SfProjectCopyText("/source_4605fab25e0472c3b9353839",'targetKey无效'))
  const kind = source.kind as RuntimeIntentDraftV1['kind']
  if (kind === 'mapped-action' && (actionKeys.length === 0 || choiceKeys.length !== 0)) {
    fail('schema', new SfProjectCopyText("/source_00dc5f6df5f486e400a81c3d",'mapped-action必须且只能给出actionKeys'))
  }
  if (kind === 'mapped-choice' && (choiceKeys.length === 0 || actionKeys.length !== 0)) {
    fail('schema', new SfProjectCopyText("/source_400b5fbc84acaa7eb27f1c83",'mapped-choice必须且只能给出choiceKeys'))
  }
  if ((kind === 'dialogue-only' || kind === 'unsupported') && (actionKeys.length || choiceKeys.length)) {
    fail('schema', ((sfDetailP08)=>new SfProjectCopyText("/source_8df38f69db2586d7b6359065",`${sfDetailP08}不得携带Action或Choice`,{p0:sfDetailP08}))(sfCopyParameter(kind)))
  }
  return {
    kind,
    confidence: source.confidence,
    actionKeys,
    choiceKeys,
    extractedArguments: targetKey === undefined ? {} : { targetKey: targetKey as string | null },
    rationale: text(source.rationale, 'rationale', 1_000)!,
    requiresConfirmation: source.requiresConfirmation,
    boundaryExplanation: text(source.boundaryExplanation, 'boundaryExplanation', 1_000, true),
    replyText: text(source.replyText, 'replyText', 2_000)!,
  }
}

function targetTitle(modules: TextOpenWorldParsedModulesV1, targetKey: string): string {
  return modules.actors.actors.find(item => item.key === targetKey)?.name
    ?? modules.world.locations.find(item => item.key === targetKey)?.title
    ?? modules.quests.quests.find(item => item.key === targetKey)?.title
    ?? modules.items.items.find(item => item.key === targetKey)?.title
    ?? modules.combat.encounters.find(item => item.key === targetKey)?.title
    ?? modules.crafting.recipes.find(item => item.key === targetKey)?.title
    ?? modules.economy.vendors.find(item => item.key === targetKey)?.title
    ?? targetKey
}

async function loadSurface(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  selectedSceneKey: string
}): Promise<RuntimeIntentSurfaceV1> {
  if (!STABLE_KEY.test(input.selectedSceneKey)) fail('scene', new SfProjectCopyText("/source_914266e5acc7381f7d5c4e21",'selectedSceneKey无效'))
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== input.scope.projectId || session.worldId !== input.scope.worldId
    || session.workId !== input.scope.workId || session.kind !== 'text-open-world') {
    fail('scope', new SfProjectCopyText("/source_af06cbe9ec25330c9bd6cc9e",'意图请求不属于当前文字开放世界实例'))
  }
  const [binding, state] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readProductRuntimeState(input.productRuntimeSessionId),
  ])
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(binding.runtimePackage)
  const sceneProjection = projectTextOpenWorldScenesV1(projection)
  if (sceneProjection.status !== 'ready') fail('scene', new SfProjectCopyText("/source_9e33411fada2613098956675",'当前运行包不支持vNext场景意图'))
  const scene = sceneProjection.scenes.find(item => item.key === input.selectedSceneKey)
  if (!scene) fail('scene', new SfProjectCopyText("/source_710374efc2b6494b8e21302e",'所选场景已经不可用'))
  const projectedActions = createTextOpenWorldActionRegistryV1(binding.runtimePackage)
    .project(deriveTextOpenWorldContextsV1(projection).action)
    .filter(item => item.available)
  const byKey = new Map(projectedActions.map(item => [item.action.key, item]))
  const authoredKeys = new Set(sceneProjection.scenes.flatMap(item => item.actionKeys))
  const ambientKeys = projectedActions
    .filter(isTextOpenWorldSceneSurfaceActionV1)
    .map(item => item.action.key)
    .filter(key => !authoredKeys.has(key))
  const actions = [...scene.actionKeys, ...ambientKeys]
    .flatMap(key => byKey.get(key) ?? [])
    .filter((item, index, all) => all.findIndex(candidate => candidate.action.key === item.action.key) === index)
  return {
    projection,
    modules,
    sceneKey: scene.key,
    actions,
    choices: scene.fixedChoices.map(choice => ({
      key: choice.key,
      label: choice.label,
      description: choice.description,
      actionKey: choice.actionKey,
    })),
  }
}

function optionsForAction(input: {
  surface: RuntimeIntentSurfaceV1
  action: TextOpenWorldActionAvailabilityV1
  selectedKind: 'action' | 'choice'
  selectedKey: string
  label: string
  description: string
  targetKey: string | null | undefined
}): ProjectedOptionV1[] {
  const { action } = input
  let targets: Array<string | null>
  if (action.targetScope === 'none') {
    if (input.targetKey != null) fail('target', ((sfDetailP09)=>new SfProjectCopyText("/source_837d4559041d1c2e04f10ade",`${sfDetailP09}不接受目标`,{p0:sfDetailP09}))(sfCopyParameter(action.action.key)))
    targets = [null]
  } else if (input.targetKey != null) {
    if (!action.validTargetKeys.includes(input.targetKey)) fail('target', ((sfDetailP010)=>new SfProjectCopyText("/source_22480e89d62df6764faee593",`${sfDetailP010}目标不在当前合法投影`,{p0:sfDetailP010}))(sfCopyParameter(action.action.key)))
    targets = [input.targetKey]
  } else if (action.validTargetKeys.length > 0) {
    targets = [...action.validTargetKeys]
  } else {
    fail('target', ((sfDetailP011)=>new SfProjectCopyText("/source_b0ef1dbb80092383dac8bd68",`${sfDetailP011}当前没有合法目标`,{p0:sfDetailP011}))(sfCopyParameter(action.action.key)))
  }
  return targets.map(targetKey => ({
    optionKey: `${input.selectedKind}:${input.selectedKey}:${targetKey ?? 'none'}`,
    selectedKind: input.selectedKind,
    selectedKey: input.selectedKey,
    actionKey: action.action.key,
    targetKey,
    label: targetKey == null || targets.length === 1
      ? input.label
      : `${input.label} · ${targetTitle(input.surface.modules, targetKey)}`,
    description: input.description,
    confirmationRequired: action.confirmationRequired,
  }))
}

function projectOptions(draft: RuntimeIntentDraftV1, surface: RuntimeIntentSurfaceV1): ProjectedOptionV1[] {
  const actionByKey = new Map(surface.actions.map(item => [item.action.key, item]))
  const projected = draft.kind === 'mapped-action'
    ? draft.actionKeys.flatMap(actionKey => {
        const action = actionByKey.get(actionKey) ?? fail('mapping', ((sfDetailP012)=>new SfProjectCopyText("/source_757ee51554845286e41cdf36",`候选Action不在当前场景闭集:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(actionKey)))
        return optionsForAction({
          surface,
          action,
          selectedKind: 'action',
          selectedKey: actionKey,
          label: action.action.label,
          description: action.action.description,
          targetKey: draft.extractedArguments.targetKey,
        })
      })
    : draft.kind === 'mapped-choice'
      ? draft.choiceKeys.flatMap(choiceKey => {
          const choice = surface.choices.find(item => item.key === choiceKey)
            ?? fail('mapping', ((sfDetailP013)=>new SfProjectCopyText("/source_8974a4ac10261d2a572f0b9d",`候选Choice不在当前场景闭集:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(choiceKey)))
          const action = actionByKey.get(choice.actionKey)
            ?? fail('mapping', ((sfDetailP014)=>new SfProjectCopyText("/source_3c1993df3040f7bd1b72d6b3",`Choice绑定Action当前不可执行:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(choice.actionKey)))
          return optionsForAction({
            surface,
            action,
            selectedKind: 'choice',
            selectedKey: choice.key,
            label: choice.label,
            description: choice.description,
            targetKey: draft.extractedArguments.targetKey,
          })
        })
      : []
  const unique = projected.filter((item, index, all) => all.findIndex(candidate => (
    candidate.selectedKind === item.selectedKind && candidate.selectedKey === item.selectedKey
      && candidate.actionKey === item.actionKey && candidate.targetKey === item.targetKey
  )) === index)
  if (unique.length > MAX_OPTIONS) fail('mapping', ((sfDetailP015)=>new SfProjectCopyText("/source_50cf729ebc1d2b122958f813",`意图候选展开为超过${sfDetailP015}个合法选项，必须进一步澄清`,{p0:sfDetailP015}))(sfCopyParameter(MAX_OPTIONS)))
  return unique
}

function candidateHashBody(candidate: Omit<RuntimeIntentCandidateV1, 'candidateHash' | 'contextManifestHash'>) {
  return candidate
}

function isCandidate(value: unknown): value is RuntimeIntentCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const candidate = value as Partial<RuntimeIntentCandidateV1>
  return candidate.schema === 'storyforge.text-open-world.runtime-intent-candidate'
    && candidate.version === 1 && candidate.portable === false
    && typeof candidate.runId === 'number' && typeof candidate.productRuntimeSessionId === 'number'
    && typeof candidate.baseSequence === 'number' && typeof candidate.selectedSceneKey === 'string'
    && typeof candidate.utteranceHash === 'string' && typeof candidate.contextManifestHash === 'string'
    && typeof candidate.candidateHash === 'string'
}

async function append(
  scope: WorkspaceScope,
  productRuntimeSessionId: number,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    productRuntimeSessionId,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

function buildMessages(copy: ReturnType<typeof readPreparedProjectCopy>, input: {
  utterance: string
  selectedSceneKey: string
  context: string
}): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      copy.text('/source_16793e0ce5c2c5699cbb8f07'),
      copy.text('/source_550f7a8972eea272d2306c11'),
      copy.text('/source_1447cd9005c6a1aff296f95b'),
      copy.text('/source_5a15ec12fdce131c12fde049'),
      copy.text('/source_a8bb4ad878837b6951f3ca60'),
      '{"kind":"dialogue-only|mapped-action|mapped-choice|unsupported","confidence":0,"actionKeys":[],"choiceKeys":[],"extractedArguments":{"targetKey":null},"rationale":"","requiresConfirmation":false,"boundaryExplanation":null,"replyText":""}',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      copy.text('/source_760546e65ce83bf3eb7dfa1f', { p0: input.selectedSceneKey }),
      copy.text('/source_7bec0bdafa4ff5a90598ad2b', { p0: input.utterance }),
      copy.text('/source_b16a3864a73a9c2b0d63d0e6'),
      input.context,
    ].join('\n'),
  }]
}

async function createAuthorization(input: {
  candidate: RuntimeIntentCandidateV1
  terminalReceiptHash: string
  option: ProjectedOptionV1
}): Promise<TextOpenWorldRuntimeIntentAuthorizationV1> {
  const body = {
    schema: 'storyforge.text-open-world.runtime-intent-authorization' as const,
    version: 1 as const,
    runId: input.candidate.runId,
    candidateHash: input.candidate.candidateHash,
    contextManifestHash: input.candidate.contextManifestHash,
    terminalReceiptHash: input.terminalReceiptHash,
    baseSequence: input.candidate.baseSequence,
    selectedKind: input.option.selectedKind,
    selectedKey: input.option.selectedKey,
    actionKey: input.option.actionKey,
    targetKey: input.option.targetKey,
  }
  return { ...body, authorizationHash: await hashCanonicalValue(body) }
}

async function presentIntent(candidate: RuntimeIntentCandidateV1, terminalReceiptHash: string, projected: ProjectedOptionV1[]): Promise<TextOpenWorldRuntimeIntentResolutionV1> {
  const status = candidate.confidence < TEXT_OPEN_WORLD_RUNTIME_INTENT_CONFIDENCE_V1 ? 'low-confidence'
    : candidate.kind === 'dialogue-only' ? 'reply-only' : candidate.kind === 'unsupported' ? 'unsupported'
      : projected.length === 1 ? 'mapped' : 'needs-selection'
  const options = status === 'mapped' || status === 'needs-selection' ? await Promise.all(projected.map(async option => ({
    ...option, authorization: await createAuthorization({ candidate, terminalReceiptHash, option }),
  }))) : []
  return { version: 1, source: 'ai-candidate', status, selectedSceneKey: candidate.selectedSceneKey,
    baseSequence: candidate.baseSequence, candidateHash: candidate.candidateHash, contextManifestHash: candidate.contextManifestHash,
    runId: candidate.runId, confidence: candidate.confidence, options, replyText: candidate.replyText, boundaryExplanation: candidate.boundaryExplanation }
}

async function readVerifiedRuntimeIntentCandidate(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved || !isCandidate(saved.resumePayload)) return undefined
  const { snapshot, resumePayload: candidate } = saved
  const { candidateHash, contextManifestHash, ...body } = candidate
  const binding = snapshot.contract.version === 3 ? snapshot.contract.scope.runtime : undefined
  const receiptHash = snapshot.projection.terminalReceiptHash
  if (!binding || !receiptHash || snapshot.projection.state !== 'completed' || snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId
    || candidate.productRuntimeSessionId !== input.productRuntimeSessionId || candidate.runId !== input.runId
    || binding.baseSequence !== candidate.baseSequence || binding.stateHash !== candidate.stateHash || binding.visibilityHash !== candidate.visibilityHash
    || binding.releaseHash !== candidate.releaseHash || snapshot.projection.steps[TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1]?.candidateHash !== candidateHash
    || !snapshot.contract.executionBindings?.some(entry => entry.skillId === 'prose.text-open-world-runtime-intent' && entry.stepId === TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1)
    || !snapshot.events.some(event => event.type === 'context.assembled' && event.payload.stepId === TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1
      && event.payload.manifestHash === contextManifestHash) || await hashCanonicalValue(candidateHashBody(body)) !== candidateHash) return undefined
  return { candidate, receiptHash, snapshot }
}

export async function readTextOpenWorldRuntimeIntentResolutionV1(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readVerifiedRuntimeIntentCandidate(input)
  if (!saved) return undefined
  const { candidate, receiptHash, snapshot } = saved
  await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
  const surface = await loadSurface({ ...input, selectedSceneKey: candidate.selectedSceneKey })
  return { resolution: await presentIntent(candidate, receiptHash, projectOptions(candidate, surface)), utteranceHash: candidate.utteranceHash }
}

export async function readTextOpenWorldRuntimeIntentReceiptV1(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readVerifiedRuntimeIntentCandidate(input)
  return saved && { candidateHash: saved.candidate.candidateHash, receiptHash: saved.receiptHash }
}

export async function generateTextOpenWorldRuntimeIntentV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  selectedSceneKey: string
  utterance: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  assertBeforeModel?: (actual: AIConfig) => Promise<void>
}): Promise<TextOpenWorldRuntimeIntentResolutionV1> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }) }
  const locale = input.locale ?? 'zh-CN'
  const copy = readPreparedProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId, operation: copy.text('/source_696f953eeee2bf351003431c') })
  const utterance = input.utterance.normalize('NFC').trim()
  if (!utterance || utterance.length > 1_000) fail('input', new SfProjectCopyText("/source_bd37cc5fb7186740963a0e8d",'玩家输入必须为1到1000字符'))
  if (!STABLE_KEY.test(input.selectedSceneKey)) fail('scene', new SfProjectCopyText("/source_914266e5acc7381f7d5c4e21",'selectedSceneKey无效'))
  if (!input.runAI && !input.aiConfig) fail('provider', new SfProjectCopyText("/source_c34360aa3b13e5cabdcab889",'缺少AI配置'))
  const boundary = await captureOpenWorldRuntimeHarnessBoundaryV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
  })
  const runtime = boundary.scope.runtime ?? fail('scope', new SfProjectCopyText("/source_9d12cf7e7db99c29c5f5c321",'运行边界缺少runtime'))
  const objective = copy.text('/source_a72204c1c9a2d5bac9b0752e', { p0: input.selectedSceneKey, p1: utterance })
  const contract = await createTextOpenWorldRuntimeAIRunContractV1({
    skillId: 'prose.text-open-world-runtime-intent',
    objective,
    scope: boundary.scope,
    runtimeBindingHash: boundary.boundaryHash,
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: boundary.scope.worldGroupId,
    productRuntimeSessionId: input.productRuntimeSessionId,
    contract,
  })
  await input.onRunCreated?.(snapshot.run.id)
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.scheduled', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
  })
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.started', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
    attempt: 1,
  })
  let providerResponseObserved = false
  try {
    const preparation = await prepareTextOpenWorldRuntimeAIContextV1({
      locale,
      scope: input.scope,
      contractScope: contract.scope,
      skillId: 'prose.text-open-world-runtime-intent',
      objective,
      signal: input.signal,
    })
    const baseManifest = await createTextOpenWorldRuntimeAIContextBaseManifestV2({
      preparation,
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      attempt: 1,
    })
    const messages = buildMessages(copy, {
      utterance,
      selectedSceneKey: input.selectedSceneKey,
      context: preparation.execution.contextPacket.content,
    })
    const preflight = await recordContextGatewayPreflightEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      attempt: 1,
      contextPacket: preparation.execution.contextPacket,
      selector: preparation.execution.selector,
      renderedRequest: { messages },
      sourceSnapshots: preparation.execution.sourceSnapshots,
      toolTranscript: preparation.execution.toolTranscript,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = preflight.snapshot
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.requested', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      attempt: 1,
      bindingHash: preflight.evidence.promptHash,
    })
    const executionBinding = contract.executionBindings.find(item => (
      item.stepId === TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1
    )) ?? fail('contract', new SfProjectCopyText("/source_b1b4610fe64ff117d869d163",'RunContract缺少intent执行绑定'))
    const output = input.runAI
      ? await input.runAI(messages, input.signal)
      : await executeTextOpenWorldRuntimeAISkillV1({
          scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
          skillId: 'prose.text-open-world-runtime-intent',
          executionBinding,
          messages,
          aiConfig: input.aiConfig!,
          projectId: input.scope.projectId,
          signal: input.signal,
          assertBeforeModel: input.assertBeforeModel && (async actual => {
            await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
            await input.assertBeforeModel!(actual)
          }),
        })
    providerResponseObserved = true
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.responded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      attempt: 1,
      outputHash: await sha256Text(output),
    })
    const draft = parseDraft(output)
    await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
    const surface = await loadSurface({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      selectedSceneKey: input.selectedSceneKey,
    })
    const projectedOptions = projectOptions(draft, surface)
    const candidateWithoutManifest = {
      schema: 'storyforge.text-open-world.runtime-intent-candidate' as const,
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      baseSequence: runtime.baseSequence,
      stateHash: runtime.stateHash,
      visibilityHash: runtime.visibilityHash,
      releaseHash: runtime.releaseHash,
      selectedSceneKey: input.selectedSceneKey,
      utteranceHash: await sha256Text(utterance),
      ...draft,
    }
    const candidateHash = await hashCanonicalValue(candidateHashBody(candidateWithoutManifest))
    const finalized = await finalizeContextGatewayAttemptEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      attempt: 1,
      baseManifest,
      preflight: preflight.evidence,
      selector: preparation.execution.selector,
      sufficiency: preparation.execution.sufficiency,
      retrievalTrace: preparation.execution.retrievalTrace,
      gatewayVersionHash: preparation.execution.contextPacket.gatewayVersionHash,
      policyHash: preparation.execution.session.policyHash,
      rawResponse: output,
      candidateHash,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = finalized.snapshot
    const candidate: RuntimeIntentCandidateV1 = {
      ...candidateWithoutManifest,
      contextManifestHash: finalized.manifest.manifestHash,
      candidateHash,
    }
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'candidate.persisted', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      attempt: 1,
      candidateHash,
      requiresConfirmation: projectedOptions.some(option => option.confirmationRequired),
    })
    const checkpoint = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = checkpoint.snapshot
    const adoptionHash = await hashCanonicalValue({
      candidateHash,
      contextManifestHash: candidate.contextManifestHash,
      baseSequence: candidate.baseSequence,
      selectedSceneKey: candidate.selectedSceneKey,
      writeTargets: [],
    })
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      payload: {
        stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
        candidateHash,
        adoptionHash,
        commandIds: [],
        baseSequence: candidate.baseSequence,
        resultingSequence: candidate.baseSequence,
      },
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.succeeded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      attempt: 1,
      outputHash: adoptionHash,
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.started', {
      verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
    })
    const receipt = await createVerificationReceiptV1({
      version: 1,
      runId: snapshot.run.id,
      generation: snapshot.projection.generation,
      contractHash: snapshot.run.contractHash,
      contextManifestHashes: [candidate.contextManifestHash],
      candidateHashes: [candidateHash],
      adoptionEventIds: [],
      postStateHash: candidate.stateHash,
      verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
      criteria: [
        { id: 'runtime.schema', status: 'passed', evidenceRefs: [`candidate:${candidateHash}`] },
        { id: 'runtime.scope-fresh', status: 'passed', evidenceRefs: [`state:${candidate.stateHash}`] },
        { id: 'runtime.read-only', status: 'passed', evidenceRefs: ['write-targets:none'] },
        { id: 'runtime.fallback-declared', status: 'passed', evidenceRefs: ['fallback:frozen-examples-or-boundary'] },
      ],
      acceptedAt: Date.now(),
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.accepted', {
      receiptHash: receipt.receiptHash,
    })
    return presentIntent(candidate, receipt.receiptHash, projectedOptions)
  } catch (error) {
    const { failTextOpenWorldRuntimeAIRunV1 } = await import('./runtime-ai-resilience')
    throw await failTextOpenWorldRuntimeAIRunV1({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1,
      error,
      signal: input.signal,
      providerResponseObserved,
    })
  }
}

function authorizationBody(value: TextOpenWorldRuntimeIntentAuthorizationV1) {
  const { authorizationHash: _authorizationHash, ...body } = value
  return body
}

async function parseAuthorization(
  value: TextOpenWorldRuntimeIntentAuthorizationV1,
): Promise<TextOpenWorldRuntimeIntentAuthorizationV1> {
  const source = record(value, 'intentAuthorization')
  exact(source, [
    'schema', 'version', 'runId', 'candidateHash', 'contextManifestHash', 'terminalReceiptHash',
    'baseSequence', 'selectedKind', 'selectedKey', 'actionKey', 'targetKey', 'authorizationHash',
  ], 'intentAuthorization')
  if (source.schema !== 'storyforge.text-open-world.runtime-intent-authorization' || source.version !== 1
    || !Number.isSafeInteger(source.runId) || Number(source.runId) < 1
    || !Number.isSafeInteger(source.baseSequence) || Number(source.baseSequence) < 0
    || !['action', 'choice'].includes(String(source.selectedKind))
    || typeof source.selectedKey !== 'string' || !STABLE_KEY.test(source.selectedKey)
    || typeof source.actionKey !== 'string' || !STABLE_KEY.test(source.actionKey)
    || (source.targetKey !== null && (typeof source.targetKey !== 'string' || !STABLE_KEY.test(source.targetKey)))
    || !HASH.test(String(source.candidateHash)) || !HASH.test(String(source.contextManifestHash))
    || !HASH.test(String(source.terminalReceiptHash)) || !HASH.test(String(source.authorizationHash))) {
    fail('authorization', new SfProjectCopyText("/source_562603816ad8b405cea6243d",'intentAuthorization结构无效'))
  }
  const parsed = structuredClone(value)
  if (await hashCanonicalValue(authorizationBody(parsed)) !== parsed.authorizationHash) {
    fail('authorization', new SfProjectCopyText("/source_da1254d7e7dc82f8ec1e3881",'intentAuthorization hash不匹配'))
  }
  return parsed
}

export async function projectTextOpenWorldRuntimeIntentEvidenceV1(
  value: TextOpenWorldRuntimeIntentAuthorizationV1,
): Promise<{ authorization: TextOpenWorldRuntimeIntentAuthorizationV1; evidence: TextOpenWorldRuntimeIntentEvidenceV1 }> {
  const authorization = await parseAuthorization(value)
  return {
    authorization,
    evidence: {
      schema: 'storyforge.text-open-world.runtime-intent-evidence',
      version: 1,
      candidateHash: authorization.candidateHash,
      contextManifestHash: authorization.contextManifestHash,
      terminalReceiptHash: authorization.terminalReceiptHash,
      selectedKind: authorization.selectedKind,
      selectedKey: authorization.selectedKey,
      actionKey: authorization.actionKey,
      targetKey: authorization.targetKey,
    },
  }
}

export async function verifyTextOpenWorldRuntimeIntentAuthorizationV1(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  actionKey: string
  targetKey: string | null
  authorization: TextOpenWorldRuntimeIntentAuthorizationV1
}): Promise<TextOpenWorldRuntimeIntentEvidenceV1> {
  const projected = await projectTextOpenWorldRuntimeIntentEvidenceV1(input.authorization)
  const saved = await readVerifiedRuntimeIntentCandidate({ ...input, runId: projected.authorization.runId })
  if (!saved) fail('authorization', new SfProjectCopyText("/source_1f4b993f1e3930709aee7ce3",'意图Run缺少可恢复候选'))
  const candidate = saved.candidate
  if (candidate.candidateHash !== projected.authorization.candidateHash
    || candidate.contextManifestHash !== projected.authorization.contextManifestHash
    || candidate.baseSequence !== projected.authorization.baseSequence
    || saved.receiptHash !== projected.authorization.terminalReceiptHash) {
    fail('authorization', new SfProjectCopyText("/source_dda48ec6821ce5f7c132180c",'意图候选、Run终态或授权绑定不一致'))
  }
  await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: saved.snapshot.contract.scope })
  const surface = await loadSurface({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    selectedSceneKey: candidate.selectedSceneKey,
  })
  const option = projectOptions(candidate, surface).find(item => (
    item.selectedKind === projected.authorization.selectedKind
      && item.selectedKey === projected.authorization.selectedKey
      && item.actionKey === input.actionKey
      && item.targetKey === input.targetKey
  ))
  if (!option || projected.authorization.actionKey !== input.actionKey
    || projected.authorization.targetKey !== input.targetKey
    || candidate.confidence < TEXT_OPEN_WORLD_RUNTIME_INTENT_CONFIDENCE_V1) {
    fail('authorization', new SfProjectCopyText("/source_4dfd1d49bb87018a263c2006",'所选行动不属于当前高置信度意图候选'))
  }
  return projected.evidence
}

/** Aggregate historical candidates without returning utterances, replies or model text.
 * This reads verified durable checkpoints; it never re-runs an intent. */
export async function readTextOpenWorldIntentObservationsV1(input: {
  scope: WorkspaceScope; sessionId: number; throughSequence: number
}) {
  const runs = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).toArray()
  const observations: Array<{ baseSequence: number; kind: 'mapping-offered' | 'boundary' | 'reply-only'; evidenceHash: string }> = []
  let unavailable = 0
  for (const run of runs) {
    if (run.id == null) continue
    // The persisted contract identifies the skill; arbitrary text is not classified.
    let contract: { executionBindings?: Array<{ skillId: string }> }
    try { contract = JSON.parse(run.contractJson) } catch { unavailable++; continue }
    if (!contract.executionBindings?.some(binding => binding.skillId === 'prose.text-open-world-runtime-intent')) continue
    try {
      const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, run.id, { owner: 'instance' })
      if (!saved || !isCandidate(saved.resumePayload) || saved.snapshot.projection.state !== 'completed'
        || !saved.snapshot.projection.terminalReceiptHash) { unavailable++; continue }
      const candidate = saved.resumePayload
      const { candidateHash, contextManifestHash: _manifest, ...body } = candidate
      const draft = parseDraft(JSON.stringify({
        kind: candidate.kind, confidence: candidate.confidence, actionKeys: candidate.actionKeys,
        choiceKeys: candidate.choiceKeys, extractedArguments: candidate.extractedArguments,
        rationale: candidate.rationale, requiresConfirmation: candidate.requiresConfirmation,
        boundaryExplanation: candidate.boundaryExplanation, replyText: candidate.replyText,
      }))
      if (candidate.runId !== run.id || candidate.productRuntimeSessionId !== input.sessionId
        || await hashCanonicalValue(candidateHashBody(body)) !== candidateHash) { unavailable++; continue }
      if (candidate.baseSequence > input.throughSequence) continue
      observations.push({
        baseSequence: candidate.baseSequence,
        kind: draft.confidence < TEXT_OPEN_WORLD_RUNTIME_INTENT_CONFIDENCE_V1 || draft.kind === 'unsupported'
          ? 'boundary' : draft.kind === 'dialogue-only' ? 'reply-only' : 'mapping-offered',
        evidenceHash: candidateHash,
      })
    } catch { unavailable++ }
  }
  return { observations, unavailable }
}
