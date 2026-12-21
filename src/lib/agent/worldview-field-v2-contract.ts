import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { PromptExecutionRequestV1 } from './prompt-execution'
import type { PromptTemplate } from '../types/prompt'
import type { AuthorLengthIntentV1, TaskLengthPlanV1, ContextMaterialAllocationV2 } from '../types/agent-run'
import type { WorkspaceScope } from '../types/world-ownership'
import type { WorldviewAgentField, WorldviewFieldCopilotSnapshot, WorldviewFieldOperationV1 } from './worldview-field-copilot'
import type { AuthorLengthObservationV1 } from '../ai/author-length-revision'
import type { StructuredOutputRunEvidenceV1 } from './structured-output-pipeline'
import { WORLDVIEW_GENERATABLE_FIELD_SPECS } from '../registry/field-registry'
import { createAuthorLengthIntentV1, parseAuthorLengthIntentV1, parseTaskLengthPlanV1, resolveTaskLengthPlanV1 } from '../ai/author-length-intent'
import { hashCanonicalValue, canonicalStringify } from './run/hash'
import { countWords } from '../utils/html'
import { isLangCode, type LangCode } from '../../i18n/catalog'
import { prepareWorldFieldGenerationLocale } from '../../i18n/world-field-generation'

export const WORLDVIEW_FIELD_SKILL_V2 = 'world-origin.worldview-field.v2' as const
export const WORLDVIEW_FIELD_ENTRY_V2 = 'world.worldview-field.v2' as const
export const WORLDVIEW_FULL_SOURCE_KEYS_V2 = ['manualText', 'worldviewFieldBaselineV2', 'worldviewFieldContextV2'] as const
export interface WorldviewExactRefV2 {
  artifactKind: import('../types/memory-engineering').ExactRunArtifactKindV1
  contentHash: string
  byteLength: number
  stepId?: string
  attempt?: number
}
/** Product-local prompt carrier. Never parsed as/migrated into old Prompt V1. */
export interface WorldviewFieldPromptV2 {
  version: 'worldview-field-prompt-v2'
  template: PromptTemplate
  templateHash: string
  request: PromptExecutionRequestV1
  requestHash: string
  /** Optional immutable instruction identity. Absent legacy carriers remain
   * absent and retain their original instruction contract. */
  instructionLanguage?: { version: 1; locale: LangCode; resourceVersion: string }
}
export interface WorldviewFieldTaskV2 {
  id: string
  agentId: 'world-origin'
  skillId: typeof WORLDVIEW_FIELD_SKILL_V2
  instruction: string
  dependsOn: []
  targetField: WorldviewAgentField
  authorLengthIntent: AuthorLengthIntentV1 | null
  worldviewFieldPromptV2: WorldviewFieldPromptV2
}
export interface WorldviewFieldRootV2 {
  version: 'worldview-field-root-v2'
  portable: false
  scope: WorkspaceScope
  worldGroupId: number | null
  conversationId: number
  task: WorldviewFieldTaskV2
  operation: WorldviewFieldOperationV1
  lengthPlan: TaskLengthPlanV1
  sourceRefs: WorldviewExactRefV2[]
  baselineSnapshotRef: WorldviewExactRefV2
  /** Absent in old frozen runs; their original whole-candidate codec remains readable. */
  expansionPolicy?: 'retain-original-v1'
  rootHash: string
}
export interface WorldviewFieldPlanV2 {
  version: 'worldview-field-plan-v2'
  rootHash: string
  previousPlanHash: string | null
  round: number
  predecessorDraftHash: string | null
  material: ContextMaterialAllocationV2
  request: import('../ai/client').AIRequestEvidenceV2
  lengthPlan: TaskLengthPlanV1
  frameHash: string
  forecast: { modelCalls: number; inputTokens: number; outputTokens: number }
  planHash: string
}
export interface WorldviewFieldRoundV2 {
  version: 'worldview-field-round-v2'
  runId: number
  rootHash: string
  planHash: string
  callId: string
  rawRef: WorldviewExactRefV2
  callRef: WorldviewExactRefV2
  planRef: WorldviewExactRefV2
  wireRef: WorldviewExactRefV2
  frameRef: WorldviewExactRefV2
  draftRef: WorldviewExactRefV2
  resultHash: string
  observation: AuthorLengthObservationV1
  structuredOutputEvidence: StructuredOutputRunEvidenceV1
  expansionProofRef?: WorldviewExactRefV2
}
export interface WorldviewFieldCandidateMetadataV2 {
  version: 'worldview-field-candidate-v2'
  rootRef: WorldviewExactRefV2
  draftRef: WorldviewExactRefV2
  roundRefs: WorldviewExactRefV2[]
  lengthPlan: TaskLengthPlanV1
  lengthObservation: AuthorLengthObservationV1
  disposition: 'ready' | 'needs-attention' | 'author-edited'
  reason: string
}

export function assertWorldviewExactKeysV2(value: unknown, keys: readonly string[], label: string | SfProjectCopyFragment): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join('|') !== [...keys].sort().join('|')) throw ((sfErrorP0) => new SfProjectCopyError("/source_0a5c56a6f755ceccf0711724", `${sfErrorP0}字段集合无效。`, {p0: sfErrorP0}))(sfCopyParameter(label))
}
export function parseWorldviewExactRefV2(value: unknown): WorldviewExactRefV2 {
  const row = value as WorldviewExactRefV2
  assertWorldviewExactKeysV2(value, ['artifactKind','contentHash','byteLength', ...(row?.stepId === undefined ? [] : ['stepId','attempt'])], new SfProjectCopyText("/source_38e633a5075b599f2d2bb35e",'worldview exact ref'))
  if (!['source-snapshot','rendered-request','raw-response','tool-result','context-manifest'].includes(row.artifactKind)
    || !/^[a-f0-9]{64}$/.test(row.contentHash) || !Number.isSafeInteger(row.byteLength) || row.byteLength < 0
    || row.stepId !== undefined && (!row.stepId || !Number.isSafeInteger(row.attempt) || row.attempt! < 1)) throw new SfProjectCopyError("/source_601f9d320a722b4742f2e716", '准确工件引用无效。')
  return structuredClone(row)
}
export async function worldFieldInstructionResourceVersionV1(locale: LangCode): Promise<string> {
  if (!isLangCode(locale)) throw new Error('I18N_UNSUPPORTED_LOCALE')
  await prepareWorldFieldGenerationLocale(locale)
  const [{ WORLD_FIELD_GENERATION_CATALOGS }, { PROSE_GENERATION_CATALOGS }] = await Promise.all([
    import('../../i18n/world-field-generation-catalogs'), import('../../i18n/prose-generation-catalogs'),
  ])
  return hashCanonicalValue({ format: 'world-field-instructions-v1',
    worldField: WORLD_FIELD_GENERATION_CATALOGS[locale], length: PROSE_GENERATION_CATALOGS[locale] })
}
export async function freezeWorldviewFieldPromptV2(template: PromptTemplate, request: PromptExecutionRequestV1, instructionLocale?: LangCode): Promise<WorldviewFieldPromptV2> {
  const frozen = structuredClone(template), normalized = parseWorldviewPromptRequestV2(request)
  if (frozen.moduleKey !== 'worldview.dimension' || typeof frozen.systemPrompt !== 'string' || typeof frozen.userPromptTemplate !== 'string') throw new SfProjectCopyError("/source_c86a06acd7e287f882612234", '世界基座模板身份无效。')
  const parameters = new Set((frozen.parameters ?? []).map(item => item.key))
  if (Object.keys(normalized.parameterValues ?? {}).some(key => !parameters.has(key))) throw new SfProjectCopyError("/source_1fa8eea001ee1f0d10022b8c", '参数未在本轮有效模板中声明。')
  return { version: 'worldview-field-prompt-v2', template: frozen, templateHash: await hashCanonicalValue(frozen),
    request: normalized, requestHash: await hashCanonicalValue(normalized),
    ...(instructionLocale === undefined ? {} : { instructionLanguage: {
      version: 1 as const, locale: instructionLocale, resourceVersion: await worldFieldInstructionResourceVersionV1(instructionLocale),
    } }) }
}
function parseWorldviewPromptRequestV2(value: unknown): PromptExecutionRequestV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new SfProjectCopyError("/source_e5f9e443265b949a98284a47", '世界基座 Prompt 请求无效。')
  const row = value as PromptExecutionRequestV1
  const allowed = ['version','moduleKey','parameterValues','systemOverride','userOverride','temperature','maxTokens']
  if (Object.keys(row).some(key => !allowed.includes(key)) || row.version !== 1 || row.moduleKey !== 'worldview.dimension') throw new SfProjectCopyError("/source_459f8962765a265e3d02ab02", '世界基座 Prompt 请求身份无效。')
  for (const key of ['systemOverride','userOverride'] as const) if (row[key] !== undefined && row[key] !== null && typeof row[key] !== 'string') throw new SfProjectCopyError("/source_2235f8d6e3d8230c74a440ae", 'Prompt 覆盖必须为文本。')
  if (row.temperature !== undefined && (typeof row.temperature !== 'number' || !Number.isFinite(row.temperature) || row.temperature < 0 || row.temperature > 2)) throw new SfProjectCopyError("/source_e79ec2fb8a7511a664f608eb", 'temperature 无效。')
  if (row.maxTokens !== undefined && (!Number.isSafeInteger(row.maxTokens) || row.maxTokens < 1)) throw new SfProjectCopyError("/source_7d56a5237adaa3be446b653f", '作者明确输出消费约束无效。')
  if (row.parameterValues !== undefined) {
    if (!row.parameterValues || typeof row.parameterValues !== 'object' || Array.isArray(row.parameterValues)) throw new SfProjectCopyError("/source_d953927adfa63c2041783d33", '参数必须为对象。')
    for (const [key,item] of Object.entries(row.parameterValues)) if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key)
      || item !== null && !['string','number','boolean'].includes(typeof item)
      || typeof item === 'number' && !Number.isFinite(item)) throw new SfProjectCopyError("/source_6ac5b54a7bf9365fff82ac29", 'Prompt 参数名或类型无效。')
  }
  return structuredClone(row)
}
export async function parseWorldviewFieldTaskV2(value: unknown): Promise<WorldviewFieldTaskV2> {
  assertWorldviewExactKeysV2(value, ['id','agentId','skillId','instruction','dependsOn','targetField','authorLengthIntent','worldviewFieldPromptV2'], new SfProjectCopyText("/source_493e8fae5b4c5ca03f03fed9",'worldview task v2'))
  const task = value as unknown as WorldviewFieldTaskV2
  if (task.agentId !== 'world-origin' || task.skillId !== WORLDVIEW_FIELD_SKILL_V2 || typeof task.id !== 'string' || !task.id.trim()
    || typeof task.instruction !== 'string' || !task.instruction.trim() || !Array.isArray(task.dependsOn) || task.dependsOn.length
    || !WORLDVIEW_GENERATABLE_FIELD_SPECS.some(spec => spec.field === task.targetField)) throw new SfProjectCopyError("/source_093a78193bce0f2a7a876a5a", '世界基座新任务身份或目标无效。')
  if (task.authorLengthIntent !== null) parseAuthorLengthIntentV1(task.authorLengthIntent)
  const prompt = task.worldviewFieldPromptV2
  assertWorldviewExactKeysV2(prompt, ['version','template','templateHash','request','requestHash',
    ...(prompt && Object.prototype.hasOwnProperty.call(prompt, 'instructionLanguage') ? ['instructionLanguage'] : [])], new SfProjectCopyText("/source_65de00a147abea28e4c7a9ac",'worldview prompt v2'))
  if (Object.prototype.hasOwnProperty.call(prompt, 'instructionLanguage')) {
    const language = prompt.instructionLanguage
    assertWorldviewExactKeysV2(language, ['version','locale','resourceVersion'], new SfProjectCopyText('/source_98b62d9aa0776efe41b34c4e', 'worldview instruction language'))
    if (language.version !== 1 || !isLangCode(language.locale) || typeof language.resourceVersion !== 'string'
      || !/^[a-f0-9]{64}$/.test(language.resourceVersion)) throw new Error('I18N_WORLD_FIELD_INSTRUCTION_IDENTITY_INVALID')
  }
  const expected = await freezeWorldviewFieldPromptV2(prompt.template, prompt.request)
  // Historical identities remain readable even when resources change. Only a
  // newly rendered request checks the current resource version.
  if (prompt.instructionLanguage) expected.instructionLanguage = structuredClone(prompt.instructionLanguage)
  if (canonicalStringify(expected) !== canonicalStringify(prompt)) throw new SfProjectCopyError("/source_a6fa14ce938ff75c269c5772", '世界基座冻结模板或请求 hash 无效。')
  return structuredClone(task)
}
export function worldviewTargetTextV2(value: WorldviewFieldCopilotSnapshot['values'][WorldviewAgentField]): string {
  // Native object fields: count content values only; JSON keys/booleans/metadata never count.
  return typeof value === 'string' ? value : Object.values(value).filter((item): item is string => typeof item === 'string').join('\n')
}
export function resolveWorldviewLengthPlanV2(task: WorldviewFieldTaskV2, snapshot: WorldviewFieldCopilotSnapshot,
  operation: WorldviewFieldOperationV1): TaskLengthPlanV1 {
  const spec = WORLDVIEW_GENERATABLE_FIELD_SPECS.find(item => item.field === task.targetField)!
  const structured = spec.aiGeneration.kind !== 'text'
  const short = task.targetField === 'worldDimensions'
  const components = spec.aiGeneration.kind === 'natural-resources'
    ? ['rareCreatures','herbs','minerals','others'].map(componentKey => ({ componentKey, taskKind: 'setting-field' as const, referenceWords: 4000 }))
    : spec.aiGeneration.kind === 'divine-design'
      ? [{ componentKey: 'divineRank', taskKind: 'short-field' as const, referenceWords: null },
        ...['divineNames','divineRules'].map(componentKey => ({ componentKey, taskKind: 'setting-field' as const, referenceWords: 4000 }))] : []
  // Controls/parameters inherit the actual operation, not an earlier hidden UI basis.
  // An explicit instruction's declared counting basis remains the author's choice.
  const originalIntent = task.authorLengthIntent
  const intent = originalIntent && operation !== 'expand' && originalIntent.source !== 'instruction'
    ? createAuthorLengthIntentV1({ ...originalIntent, basis: 'final-text' }) : originalIntent
  return resolveTaskLengthPlanV1({ taskKind: structured ? 'setting-set' : short ? 'short-field' : 'setting-field', operation,
    originalWords: countWords(worldviewTargetTextV2(snapshot.values[task.targetField])), intent,
    components, arrangement: { version: 1, basis: operation === 'polish' ? 'preserve-original' : 'task-semantics', sourceKeys: [...WORLDVIEW_FULL_SOURCE_KEYS_V2] } })
}
export function assertWorldviewRootV2(value: unknown): asserts value is WorldviewFieldRootV2 {
  const hasExpansion = !!value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'expansionPolicy')
  assertWorldviewExactKeysV2(value, ['version','portable','scope','worldGroupId','conversationId','task','operation','lengthPlan','sourceRefs','baselineSnapshotRef','rootHash', ...(hasExpansion ? ['expansionPolicy'] : [])], new SfProjectCopyText("/source_a32638a2a2baf6d2f8aa96d4",'worldview root'))
  const row = value as unknown as WorldviewFieldRootV2
  if (hasExpansion && (row.expansionPolicy !== 'retain-original-v1' || row.operation !== 'expand')) throw new SfProjectCopyError("/source_d574b6003866025c2b9bf286", '世界基座扩写保留协议无效。')
  if (row.version !== 'worldview-field-root-v2' || row.portable !== false
    || !Number.isSafeInteger(row.conversationId) || row.conversationId < 1 || !['create','expand','rewrite','polish'].includes(row.operation)
    || !Array.isArray(row.sourceRefs) || row.sourceRefs.length !== WORLDVIEW_FULL_SOURCE_KEYS_V2.length || !/^[a-f0-9]{64}$/.test(row.rootHash)) throw new SfProjectCopyError("/source_bec6a9de3cfc32ee04040607", '世界基座 Root 身份无效。')
  assertWorldviewExactKeysV2(row.scope,['projectId','worldId','workId'],new SfProjectCopyText("/source_e9fab05f23b3371897cfc7d8",'worldview root scope'))
  if(Object.values(row.scope).some(id=>typeof id!=='number'||!Number.isSafeInteger(id)||id<1)||!(row.worldGroupId===null||Number.isSafeInteger(row.worldGroupId)&&row.worldGroupId>0))throw new SfProjectCopyError("/source_923b1f9307668031acd60e16", '世界基座 scope 身份无效。')
  const plan=parseTaskLengthPlanV1(row.lengthPlan)
  if(plan.operation!==row.operation)throw new SfProjectCopyError("/source_82a29b66fae676f420119c5e", '实际操作与篇幅计划不一致。')
  row.sourceRefs.forEach(parseWorldviewExactRefV2); parseWorldviewExactRefV2(row.baselineSnapshotRef)
}
