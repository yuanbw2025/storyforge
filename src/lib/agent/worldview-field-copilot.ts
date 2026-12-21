import { ProjectCopyDiagnosticError as LocalizedFailure, ProjectCopyText as FailureMessage, joinProjectCopyMessages } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from './finite-budget'
import { SUPPORTED_LOCALES, type LangCode } from '../../i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../i18n/builtin-prompts'
import { prepareMasterGenerationLocale } from '../../i18n/master-generation'
import { prepareWorldFieldGenerationLocale, WorldFieldGenerationErrorV1, worldFieldGenerationTranslator, worldFieldHardSystemV1, worldFieldLabelV1, worldFieldRequestV1 } from '../../i18n/world-field-generation'
import { buildCoreSkillInputGuidanceV1 } from './core-input-guidance'
import { usePromptStore } from '../../stores/prompt'
import { renderPrompt } from '../ai/prompt-engine'
import { worldviewContentTemplateVariablesV1 } from '../creation/worldview-content-skill'
import { supportsVerifiedJsonObjectResponseForModelV1 } from '../ai/provider-capabilities'
import { resolveFieldGenerationRequestModeV1 } from './field-generation-request-mode'
import { useAIConfigStore } from '../../stores/ai-config'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import type { FieldGenerationMode } from '../ai/field-generation-context'
import { db } from '../db/schema'
import type {
  GenerationGateIssue,
  GenerationNode,
  PreparedGenerationNode,
} from '../generation/generation-node'
import { prepareGenerationNode } from '../generation/generation-node'
import { adopt } from '../registry/adopt'
import { assembleContext } from '../registry/assemble-context'
import {
  WORLDVIEW_GENERATABLE_FIELD_SPECS,
  type WorldviewGeneratableField,
} from '../registry/field-registry'
import type { AdoptResult, AssembleContextResult } from '../registry/types'
import type { AIConfig, ChatMessage, DivineDesign, NaturalResources, Worldview, PowerSystem } from '../types'
import type { PromptTemplate } from '../types/prompt'
import type { WorkspaceScope } from '../types/world-ownership'
import {
  readOwnedRows,
  resolveReadScopeLike,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import {
  createAgentContextCompressionSessionV1,
  type AgentContextCompressionRuntimeV1,
} from './context-compression'
import {
  attachAgentContextInputStateV1,
  evidenceFromContextResult,
  resolveAgentContextPolicy,
  type AgentContextEvidence,
  type AgentContextProfile,
} from './context-policy'
import type { MasterCandidateModelIdentityV1 } from './master-candidate-semantic-review'
import {
  resolveAgentSkillInputStateV1,
  resolveAgentSkillV1,
  type AgentSkillId,
} from './skill-registry'
import { parseStructuredOutputV1, parseStructuredOutputV2 } from './structured-output-pipeline'
import {
  renderFrozenPromptExecutionV1,
  resolvePromptExecutionInstructionLocaleV1,
  type PromptExecutionEvidenceV1,
  type PromptExecutionOptionsV1,
} from './prompt-execution'
import {
  executeContextGatewayV1,
  type ContextGatewayExecutionV1,
} from '../context-gateway/execution'
import { isContextGatewayRequiredForWriteTargetV1 } from '../context-gateway/skill-policy'
import {
  assembleContextGatewayPacketV1,
  contextGatewayInputStateSourceKeysV1,
  projectContextGatewayInputStateV1,
} from './context-gateway-input'

export const WORLDVIEW_AGENT_FIELDS = WORLDVIEW_GENERATABLE_FIELD_SPECS
  .map(spec => spec.field) as readonly WorldviewGeneratableField[]

export type WorldviewAgentField = WorldviewGeneratableField
export type WorldviewTextAgentField = Exclude<WorldviewAgentField, 'divineDesign' | 'naturalResources'>
export type WorldviewFoundationState = 'empty' | 'partial' | 'complete'
export type WorldviewFieldOperationV1 = 'create' | FieldGenerationMode

export const WORLDVIEW_FIELD_DEFAULT_OUTPUT_TOKENS_V1 = 6_000
const WORLDVIEW_FIELD_CANDIDATE_MAX_CHARS_V1 = Math.max(
  ...WORLDVIEW_GENERATABLE_FIELD_SPECS.map(spec => spec.aiGeneration.maxChars),
) + 10_000

export interface WorldviewFieldOutputBudgetV1 {
  version: 1
  source: 'default' | 'author-custom'
  requestedTokens: number
  effectiveMaxTokens: number
  effectiveCapTokens: number
  modelCapTokens: number
  authorConfigCapTokens: number
  schemaCapTokens: number
  skillCapTokens: number
  longOutputMode: 'disabled' | 'service-capacity'
}

export type WorldviewFieldCopilotCandidate =
  | { field: WorldviewTextAgentField; value: string; temporaryAssumptions?: string[] }
  | { field: 'divineDesign'; value: DivineDesign; temporaryAssumptions?: string[] }
  | { field: 'naturalResources'; value: NaturalResources; temporaryAssumptions?: string[] }

type WorldviewFieldValue = string | DivineDesign | NaturalResources

export interface WorldviewFieldCopilotSnapshot {
  id: number | null
  ragDocumentId: string | null
  updatedAt: number | null
  serialized: string
  values: Record<WorldviewAgentField, WorldviewFieldValue>
  foundationState: WorldviewFoundationState
}

export interface WorldviewFieldCopilotInput {
  instructionLocale?: LangCode
  capturedTemplate?: PromptTemplate
  projectId: number
  projectName: string
  scope?: WorkspaceScope
  worldGroupId: number | null
  authorRequest: string
  supplementalContext: string
  inputGuidance: string
  targetField: WorldviewAgentField
  mode: WorldviewFieldOperationV1
  assembled: AssembleContextResult
  snapshot: WorldviewFieldCopilotSnapshot
  config: AIConfig
  routingCategory: string
  generationOverrides?: { temperature?: number; maxTokens?: number }
  frozenPromptMessages?: ChatMessage[]
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  outputBudget?: WorldviewFieldOutputBudgetV1
  signal?: AbortSignal
}

export interface PreparedWorldviewFieldCopilot {
  node: GenerationNode<WorldviewFieldCopilotInput, WorldviewFieldCopilotCandidate, AdoptResult>
  prepared: PreparedGenerationNode
  input: WorldviewFieldCopilotInput
  contextSources: string[]
  contextEvidence: AgentContextEvidence
  snapshot: WorldviewFieldCopilotSnapshot
  targetField: WorldviewAgentField
  label: string
  modelIdentity: MasterCandidateModelIdentityV1
  promptExecutionEvidence?: PromptExecutionEvidenceV1
  /** Present only for write targets admitted through the required Gateway canary. */
  contextGatewayExecution?: ContextGatewayExecutionV1
}

interface WorldviewFieldCopilotDependencies {
  runAI?: (messages: ChatMessage[]) => Promise<string>
  /** Opt-in durable owner of the same request, before length/schema handling. */
  runModel?: (assertCurrent: () => Promise<void>, ...request: Parameters<typeof chat>) => ReturnType<typeof chat>
  readCurrent?: () => Promise<WorldviewFieldCopilotSnapshot>
  adoptOutput?: (candidate: WorldviewFieldCopilotCandidate) => Promise<AdoptResult>
}

const EMPTY_DIVINE_DESIGN: DivineDesign = {
  hasDivinity: false,
  divineRank: '',
  divineNames: '',
  divineRules: '',
}

export const WORLDVIEW_AGENT_FIELD_LABELS = Object.fromEntries(
  WORLDVIEW_GENERATABLE_FIELD_SPECS.map(spec => [spec.field, spec.aiGeneration.label]),
) as Record<WorldviewAgentField, string>

export const WORLDVIEW_AGENT_FIELD_CAPABILITIES = new Map(
  WORLDVIEW_GENERATABLE_FIELD_SPECS.map(spec => [spec.field, spec.aiGeneration]),
) as ReadonlyMap<WorldviewAgentField, typeof WORLDVIEW_GENERATABLE_FIELD_SPECS[number]['aiGeneration']>

export class WorldviewFieldCopilotStaleError extends LocalizedFailure {
  constructor() {
    super(new FailureMessage('/source_0e8a3d0085418c642a5982af', '世界基座已在候选生成后发生变化。为避免覆盖作者的新修改，请重新生成候选。'))
    this.name = 'WorldviewFieldCopilotStaleError'
  }
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function normalizeDivineDesign(value: unknown): DivineDesign {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...EMPTY_DIVINE_DESIGN }
  const source = value as Partial<DivineDesign>
  return {
    hasDivinity: source.hasDivinity === true,
    divineRank: text(source.divineRank),
    divineNames: text(source.divineNames),
    divineRules: text(source.divineRules),
  }
}

const EMPTY_NATURAL_RESOURCES: NaturalResources = {
  rareCreatures: '',
  herbs: '',
  minerals: '',
  others: '',
}

function normalizeNaturalResources(value: unknown): NaturalResources {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...EMPTY_NATURAL_RESOURCES }
  const source = value as Partial<NaturalResources>
  return {
    rareCreatures: text(source.rareCreatures),
    herbs: text(source.herbs),
    minerals: text(source.minerals),
    others: text(source.others),
  }
}

function valuesOf(row: Worldview | null): Record<WorldviewAgentField, WorldviewFieldValue> {
  return {
    worldOrigin: text(row?.worldOrigin),
    powerHierarchy: text(row?.powerHierarchy),
    divineDesign: normalizeDivineDesign(row?.divineDesign),
    worldStructure: text(row?.worldStructure),
    worldDimensions: text(row?.worldDimensions),
    continentLayout: text(row?.continentLayout),
    mountainsRivers: text(row?.mountainsRivers),
    climateByRegion: text(row?.climateByRegion),
    naturalResourceOverview: text(row?.naturalResourceOverview),
    naturalResources: normalizeNaturalResources(row?.naturalResources),
    races: text(row?.races),
    factionLayout: text(row?.factionLayout),
    regionDimensions: text(row?.regionDimensions),
    politicsOverview: text(row?.politicsOverview),
    economyOverview: text(row?.economyOverview),
    cultureOverview: text(row?.cultureOverview),
    internalConflicts: text(row?.internalConflicts),
    itemDesign: text(row?.itemDesign),
  }
}

function hasMaterial(value: WorldviewFieldValue): boolean {
  if (typeof value === 'string') return value.trim().length > 0
  return Object.values(value).some(item => item === true || (typeof item === 'string' && item.trim().length > 0))
}

function foundationStateOf(values: Record<WorldviewAgentField, WorldviewFieldValue>): WorldviewFoundationState {
  const populated = WORLDVIEW_AGENT_FIELDS.filter(field => hasMaterial(values[field])).length
  return populated === 0 ? 'empty' : populated === WORLDVIEW_AGENT_FIELDS.length ? 'complete' : 'partial'
}

function snapshotOf(row: Worldview | null): WorldviewFieldCopilotSnapshot {
  const values = valuesOf(row)
  const body = {
    id: row?.id ?? null,
    ragDocumentId: row?.ragDocumentId ?? null,
    updatedAt: row?.updatedAt ?? null,
    values,
  }
  return {
    ...body,
    serialized: JSON.stringify(body),
    foundationState: foundationStateOf(values),
  }
}

async function readSnapshot(
  projectId: number,
  worldGroupId: number | null,
  scope?: WorkspaceScope,
): Promise<WorldviewFieldCopilotSnapshot> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const rows = await readOwnedRows<Worldview>(resolved, 'worldviews', { owner: 'world' })
  const row = worldGroupId == null
    ? (rows.find(item => (item.worldGroupId ?? null) === null) ?? rows[0] ?? null)
    : (rows.find(item => item.worldGroupId === worldGroupId) ?? null)
  return snapshotOf(row)
}

function assertAuthorRequest(value: string): string {
  const request = value.trim()
  if (request.length < 2) throw new SfProjectCopyError("/source_af0f5aaa90baafcaea002860", '请至少输入 2 个字符的世界基座要求。')
  return request
}

function normalizeFieldLabel(value: string): string {
  return ` ${value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `
}

export function resolveWorldviewAgentFieldV1(request: string): WorldviewAgentField {
  const explicit = /(?:目标字段|\btargetField)\s*=\s*([A-Za-z][A-Za-z0-9]*)\b/.exec(request)?.[1]
  if (explicit && WORLDVIEW_AGENT_FIELDS.includes(explicit as WorldviewAgentField)) {
    return explicit as WorldviewAgentField
  }
  const aliases: Array<[WorldviewAgentField, RegExp]> = [
    ['divineDesign', /神明|信仰|宗教/],
    ['powerHierarchy', /力量体系|能力体系|修炼体系/],
    ['worldStructure', /世界结构|空间层级|位面结构/],
    ['worldDimensions', /疆域尺寸|世界尺寸|疆域范围/],
    ['continentLayout', /地貌分布|大陆分布|地形格局/],
    ['mountainsRivers', /山川水系|山脉|河流|水系/],
    ['climateByRegion', /气候环境|季节|自然灾害/],
    ['naturalResources', /自然资源明细|资源分类明细|物产分类明细/],
    ['naturalResourceOverview', /自然资源|物产分布/],
    ['races', /种族与民族|种族|民族/],
    ['factionLayout', /势力分布|势力格局|阵营格局/],
    ['regionDimensions', /城池重镇|核心城市|行政区域/],
    ['politicsOverview', /政治制度|政体|官制/],
    ['economyOverview', /经济制度|货币|税赋|贸易/],
    ['cultureOverview', /文化制度|文化习俗|语言教育/],
    ['internalConflicts', /矛盾冲突|社会矛盾|阶级冲突/],
    ['itemDesign', /道具与器物|物品体系|器物体系/],
    ['worldOrigin', /世界来源|世界起源|创世起源|时代背景|世界观|背景设定/],
  ]
  const legacyField = aliases.find(([, pattern]) => pattern.test(request))?.[0]
  if (legacyField) return legacyField
  const normalized = normalizeFieldLabel(request)
  const matches = WORLDVIEW_AGENT_FIELDS.filter(field => SUPPORTED_LOCALES.some(locale =>
    locale !== 'zh-CN' && normalized.includes(normalizeFieldLabel(worldFieldLabelV1(locale, field))),
  ))
  return matches.length === 1 ? matches[0] : 'worldOrigin'
}

export function resolveWorldviewFieldModeV1(request: string): FieldGenerationMode {
  return resolveFieldGenerationRequestModeV1(request)
}

export function resolveWorldviewFieldOperationV1(input: {
  requestedMode: FieldGenerationMode
  currentValue: WorldviewFieldValue
}): WorldviewFieldOperationV1 {
  return hasMaterial(input.currentValue) ? input.requestedMode : 'create'
}

export function resolveWorldviewFieldOutputBudgetV1(input: {
  config: AIConfig
  targetField: WorldviewAgentField
  skillMaxOutputTokens: number
  requestedMaxTokens?: number
}): WorldviewFieldOutputBudgetV1 {
  const capability = WORLDVIEW_AGENT_FIELD_CAPABILITIES.get(input.targetField)
  if (!capability) throw ((sfErrorP015) => new SfProjectCopyError("/source_8077dca715c0448498e430b5", `世界基座字段 ${sfErrorP015} 缺少可生成能力声明。`, {p0: sfErrorP015}))(`${(input.targetField)}`)
  const modelCapTokens = 0
  return { version: 1, source: 'default', requestedTokens: 0,
    effectiveMaxTokens: modelCapTokens, effectiveCapTokens: modelCapTokens, modelCapTokens, authorConfigCapTokens: 0,
    schemaCapTokens: 0, skillCapTokens: 0, longOutputMode: 'service-capacity' }

}

export function parseWorldviewFieldOutputBudgetV1(value: unknown): WorldviewFieldOutputBudgetV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new SfProjectCopyError("/source_036110e302ac54ca5c6771c6", '世界基座输出预算证据无效。')
  }
  const source = value as Record<string, unknown>
  const keys = [
    'version', 'source', 'requestedTokens', 'effectiveMaxTokens', 'effectiveCapTokens',
    'modelCapTokens', 'authorConfigCapTokens', 'schemaCapTokens', 'skillCapTokens',
    'longOutputMode',
  ] as const
  exactKeys(source, keys, new SfProjectCopyText("/source_8ebca9e9e551905b4baa011f",'世界基座输出预算'))
  if (source.version !== 1
    || !['default', 'author-custom'].includes(String(source.source))
    || !['disabled', 'service-capacity'].includes(String(source.longOutputMode))) {
    throw new SfProjectCopyError("/source_79fb4b019a60fc2252183cec", '世界基座输出预算版本、来源或长输出模式无效。')
  }
  const serviceOnly = source.longOutputMode === 'service-capacity'
  for (const key of keys.slice(2, 9)) {
    if (!Number.isSafeInteger(source[key]) || (source[key] as number) < (serviceOnly ? 0 : 1)) {
      throw ((sfErrorP014) => new SfProjectCopyError("/source_758dfb66c3b08e6fb6f3972f", `世界基座输出预算 ${sfErrorP014} 必须是正整数。`, {p0: sfErrorP014}))(`${(key)}`)
    }
  }
  if (serviceOnly) {
    const caps = [source.modelCapTokens as number, source.authorConfigCapTokens as number].filter(value => value > 0)
    const cap = caps.length ? Math.min(...caps) : 0
    const requested = source.requestedTokens as number
    if (source.schemaCapTokens !== 0 || source.skillCapTokens !== 0 || source.effectiveCapTokens !== cap
      || source.effectiveMaxTokens !== (requested > 0 ? Math.min(requested, cap || Infinity) : cap)) throw new SfProjectCopyError("/source_78428570236edcb2b7b3aaa5", '世界基座服务容量证据不一致。')
    return source as unknown as WorldviewFieldOutputBudgetV1
  }
  const cap = Math.min(
    source.modelCapTokens as number,
    source.authorConfigCapTokens as number,
    source.schemaCapTokens as number,
    source.skillCapTokens as number,
  )
  if (source.effectiveCapTokens !== cap
    || source.effectiveMaxTokens !== Math.min(source.requestedTokens as number, cap)
    || (source.source === 'author-custom' && (source.requestedTokens as number) > cap)) {
    throw new SfProjectCopyError("/source_ec0bb35295d1a8bd99c6329d", '世界基座输出预算 effective cap 派生不一致。')
  }
  return source as unknown as WorldviewFieldOutputBudgetV1
}

function exactKeys(source: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(source).sort()
  const wanted = [...expected].sort()
  if (actual.length !== wanted.length || actual.some((key, index) => key !== wanted[index])) {
    throw ((sfErrorP013, sfErrorP12) => new SfProjectCopyError("/source_888ae4c0dfa5357852191f00", `${sfErrorP013}只能包含 ${sfErrorP12}。`, {p0: sfErrorP013, p1: sfErrorP12}))(sfCopyParameter(label), `${(wanted.join('、'))}`)
  }
}

export function parseWorldviewFieldCandidateDraft(draft: string): WorldviewFieldCopilotCandidate {
  return parseStructuredOutputV1({
    raw: draft,
    contract: {
      version: 1,
      schemaId: 'worldview-field-candidate.v1',
      target: 'worldviews.field',
      root: 'object',
      // Native object fields may legitimately exceed the old text-only ceiling.
      // Per-field parsers below still enforce each capability's own limit.
      maxChars: WORLDVIEW_FIELD_CANDIDATE_MAX_CHARS_V1,
      allowedRootFields: ['field', 'value', 'temporaryAssumptions'],
      requiredRootFields: ['field', 'value'],
      unknownRootFieldMessage: '世界基座候选只能包含 field、value、temporaryAssumptions。',
      missingRootFieldMessage: '世界基座候选必须包含 field、value。',
    },
    parse: value => {
      const source = value as Record<string, unknown>
      exactKeys(
        source,
        source.temporaryAssumptions === undefined
          ? ['field', 'value']
          : ['field', 'value', 'temporaryAssumptions'],
        new SfProjectCopyText("/source_7cfd98e11cc791eb54054629",'世界基座候选'),
      )
      if (!WORLDVIEW_AGENT_FIELDS.includes(source.field as WorldviewAgentField)) {
        throw new SfProjectCopyError("/source_c612dca20e09b78426efd118", '世界基座候选 field 不在允许范围。')
      }
      const field = source.field as WorldviewAgentField
      const capability = WORLDVIEW_AGENT_FIELD_CAPABILITIES.get(field)
      if (!capability) throw ((sfErrorP012) => new SfProjectCopyError("/source_7d934ff534c5f339b44034c7", `世界基座候选 ${sfErrorP012} 缺少可生成能力声明。`, {p0: sfErrorP012}))(`${(field)}`)
      let temporaryAssumptions: string[] | undefined
      if (source.temporaryAssumptions !== undefined) {
        if (capability.temporaryAssumptions !== 'allowed') {
          throw ((sfErrorP011) => new SfProjectCopyError("/source_58255bb96a36d77b6cc01f1f", `世界基座候选 ${sfErrorP011} 不允许 temporaryAssumptions。`, {p0: sfErrorP011}))(`${(field)}`)
        }
        if (
          !Array.isArray(source.temporaryAssumptions)
          || source.temporaryAssumptions.length > 8
          || source.temporaryAssumptions.some(item => (
            typeof item !== 'string' || !item.trim() || item.length > 500
          ))
        ) throw new SfProjectCopyError("/source_b25a926e445e95a3af8dd86e", 'temporaryAssumptions 必须是最多 8 条、每条不超过 500 字符的非空文本。')
        temporaryAssumptions = [...new Set(source.temporaryAssumptions.map(item => item.trim()))]
      }
      if (field === 'divineDesign') {
        if (!source.value || typeof source.value !== 'object' || Array.isArray(source.value)) {
          throw new SfProjectCopyError("/source_7d195d00f4128f13cdd39b84", '神明与信仰候选 value 必须是对象。')
        }
        const divine = source.value as Record<string, unknown>
        exactKeys(divine, ['hasDivinity', 'divineRank', 'divineNames', 'divineRules'], new SfProjectCopyText("/source_735f9e8eea54745249a8528c",'神明与信仰候选 value'))
        if (typeof divine.hasDivinity !== 'boolean') throw new SfProjectCopyError("/source_ad96e6de3f272fc7755d675b", '神明与信仰 hasDivinity 必须是布尔值。')
        const divineRank = divine.divineRank
        const divineNames = divine.divineNames
        const divineRules = divine.divineRules
        for (const [key, candidate] of Object.entries({ divineRank, divineNames, divineRules })) {
          if (typeof candidate !== 'string') {
            throw ((sfErrorP010) => new SfProjectCopyError("/source_6d920e8b3b9e95da0d32e7ab", `神明与信仰 ${sfErrorP010} 必须是文本。`, {p0: sfErrorP010}))(`${(key)}`)
          }
        }
        if (typeof divineRank !== 'string' || typeof divineNames !== 'string' || typeof divineRules !== 'string') {
          throw new SfProjectCopyError("/source_bf7175879f0365e8fda637b7", '神明与信仰文本字段无效。')
        }
        return {
          field,
          value: {
            hasDivinity: divine.hasDivinity,
            divineRank: divineRank.trim(),
            divineNames: divineNames.trim(),
            divineRules: divineRules.trim(),
          },
          ...(temporaryAssumptions?.length ? { temporaryAssumptions } : {}),
        }
      }
      if (field === 'naturalResources') {
        if (!source.value || typeof source.value !== 'object' || Array.isArray(source.value)) {
          throw new SfProjectCopyError("/source_18f1ab6d3da0dd8f79a5a8df", '自然资源明细候选 value 必须是对象。')
        }
        const resources = source.value as Record<string, unknown>
        exactKeys(resources, ['rareCreatures', 'herbs', 'minerals', 'others'], new SfProjectCopyText("/source_5e2a6066d23827245d2a2587",'自然资源明细候选 value'))
        for (const [key, candidate] of Object.entries(resources)) {
          if (typeof candidate !== 'string') {
            throw ((sfErrorP09) => new SfProjectCopyError("/source_4c64f7bc04bc056cede62e24", `自然资源明细 ${sfErrorP09} 必须是文本。`, {p0: sfErrorP09}))(`${(key)}`)
          }
        }
        return {
          field,
          value: {
            rareCreatures: (resources.rareCreatures as string).trim(),
            herbs: (resources.herbs as string).trim(),
            minerals: (resources.minerals as string).trim(),
            others: (resources.others as string).trim(),
          },
          ...(temporaryAssumptions?.length ? { temporaryAssumptions } : {}),
        }
      }
      if (typeof source.value !== 'string' || source.value.trim().length < 2) {
        throw ((sfErrorP08) => new SfProjectCopyError("/source_94c8978f577906ab80510ea4", `世界基座候选 ${sfErrorP08}.value 至少需要 2 个字符。`, {p0: sfErrorP08}))(`${(field)}`)
      }
      const fieldValue = source.value.trim()
      return {
        field,
        value: fieldValue,
        ...(temporaryAssumptions?.length ? { temporaryAssumptions } : {}),
      }
    },
  })
}


export function parseWorldviewFieldCandidateDraftV2(draft: string, options: { preserveText?: boolean } = {}): WorldviewFieldCopilotCandidate {
  const textValue = (value: string) => options.preserveText ? value : value.trim()
  return parseStructuredOutputV2({
    raw: draft,
    contract: {
      version: 2,
      sizePolicy: 'task-content-unbounded',
      schemaId: 'worldview-field-candidate.v2',
      target: 'worldviews.field',
      root: 'object',
      allowedRootFields: ['field', 'value', 'temporaryAssumptions'],
      requiredRootFields: ['field', 'value'],
      unknownRootFieldMessage: '世界基座候选只能包含 field、value、temporaryAssumptions。',
      missingRootFieldMessage: '世界基座候选必须包含 field、value。',
    },
    parse: value => {
      const source = value as Record<string, unknown>
      exactKeys(
        source,
        source.temporaryAssumptions === undefined
          ? ['field', 'value']
          : ['field', 'value', 'temporaryAssumptions'],
        new SfProjectCopyText("/source_7cfd98e11cc791eb54054629",'世界基座候选'),
      )
      if (!WORLDVIEW_AGENT_FIELDS.includes(source.field as WorldviewAgentField)) {
        throw new SfProjectCopyError("/source_c612dca20e09b78426efd118", '世界基座候选 field 不在允许范围。')
      }
      const field = source.field as WorldviewAgentField
      const capability = WORLDVIEW_AGENT_FIELD_CAPABILITIES.get(field)
      if (!capability) throw ((sfErrorP07) => new SfProjectCopyError("/source_7d934ff534c5f339b44034c7", `世界基座候选 ${sfErrorP07} 缺少可生成能力声明。`, {p0: sfErrorP07}))(`${(field)}`)
      let temporaryAssumptions: string[] | undefined
      if (source.temporaryAssumptions !== undefined) {
        if (capability.temporaryAssumptions !== 'allowed') {
          throw ((sfErrorP06) => new SfProjectCopyError("/source_58255bb96a36d77b6cc01f1f", `世界基座候选 ${sfErrorP06} 不允许 temporaryAssumptions。`, {p0: sfErrorP06}))(`${(field)}`)
        }
        if (
          !Array.isArray(source.temporaryAssumptions)
          || source.temporaryAssumptions.some(item => (
            typeof item !== 'string' || !item.trim()
          ))
        ) throw new SfProjectCopyError("/source_403bbe1ed3edf299924aa35c", 'temporaryAssumptions 必须是非空文本数组。')
        temporaryAssumptions = [...new Set(source.temporaryAssumptions.map(item => item.trim()))]
      }
      if (field === 'divineDesign') {
        if (!source.value || typeof source.value !== 'object' || Array.isArray(source.value)) {
          throw new SfProjectCopyError("/source_7d195d00f4128f13cdd39b84", '神明与信仰候选 value 必须是对象。')
        }
        const divine = source.value as Record<string, unknown>
        exactKeys(divine, ['hasDivinity', 'divineRank', 'divineNames', 'divineRules'], new SfProjectCopyText("/source_735f9e8eea54745249a8528c",'神明与信仰候选 value'))
        if (typeof divine.hasDivinity !== 'boolean') throw new SfProjectCopyError("/source_ad96e6de3f272fc7755d675b", '神明与信仰 hasDivinity 必须是布尔值。')
        const divineRank = divine.divineRank
        const divineNames = divine.divineNames
        const divineRules = divine.divineRules
        for (const [key, candidate] of Object.entries({ divineRank, divineNames, divineRules })) {
          if (typeof candidate !== 'string') {
            throw ((sfErrorP05) => new SfProjectCopyError("/source_6d920e8b3b9e95da0d32e7ab", `神明与信仰 ${sfErrorP05} 必须是文本。`, {p0: sfErrorP05}))(`${(key)}`)
          }
        }
        if (typeof divineRank !== 'string' || typeof divineNames !== 'string' || typeof divineRules !== 'string') {
          throw new SfProjectCopyError("/source_bf7175879f0365e8fda637b7", '神明与信仰文本字段无效。')
        }
        return {
          field,
          value: {
            hasDivinity: divine.hasDivinity,
            divineRank: textValue(divineRank),
            divineNames: textValue(divineNames),
            divineRules: textValue(divineRules),
          },
          ...(temporaryAssumptions?.length ? { temporaryAssumptions } : {}),
        }
      }
      if (field === 'naturalResources') {
        if (!source.value || typeof source.value !== 'object' || Array.isArray(source.value)) {
          throw new SfProjectCopyError("/source_18f1ab6d3da0dd8f79a5a8df", '自然资源明细候选 value 必须是对象。')
        }
        const resources = source.value as Record<string, unknown>
        exactKeys(resources, ['rareCreatures', 'herbs', 'minerals', 'others'], new SfProjectCopyText("/source_5e2a6066d23827245d2a2587",'自然资源明细候选 value'))
        for (const [key, candidate] of Object.entries(resources)) {
          if (typeof candidate !== 'string') {
            throw ((sfErrorP04) => new SfProjectCopyError("/source_4c64f7bc04bc056cede62e24", `自然资源明细 ${sfErrorP04} 必须是文本。`, {p0: sfErrorP04}))(`${(key)}`)
          }
        }
        return {
          field,
          value: {
            rareCreatures: textValue(resources.rareCreatures as string),
            herbs: textValue(resources.herbs as string),
            minerals: textValue(resources.minerals as string),
            others: textValue(resources.others as string),
          },
          ...(temporaryAssumptions?.length ? { temporaryAssumptions } : {}),
        }
      }
      if (typeof source.value !== 'string' || !source.value.trim()) {
        throw ((sfErrorP03) => new SfProjectCopyError("/source_a523b080ed3085ab3d5e7b0c", `世界基座候选 ${sfErrorP03}.value 不能为空。`, {p0: sfErrorP03}))(`${(field)}`)
      }
      const fieldValue = textValue(source.value)
      return {
        field,
        value: fieldValue,
        ...(temporaryAssumptions?.length ? { temporaryAssumptions } : {}),
      }
    },
  })
}

function sameValue(left: WorldviewFieldValue, right: WorldviewFieldValue): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

function candidateIssues(
  candidate: WorldviewFieldCopilotCandidate,
  input: Pick<WorldviewFieldCopilotInput, 'targetField' | 'snapshot'>,
  parseDraft = parseWorldviewFieldCandidateDraft,
  rejectInvalid = false,
): GenerationGateIssue[] {
  let parsed: WorldviewFieldCopilotCandidate
  try {
    parsed = parseDraft(JSON.stringify(candidate))
  } catch (error) {
    const fallback = new FailureMessage('/source_09fa8ea008a91d2d71b75d29', '世界基座候选结构无效。')
    if (rejectInvalid) throw error instanceof Error ? error : new LocalizedFailure(fallback)
    return [{
      code: 'worldview-field-invalid-structure',
      message: error instanceof Error ? error.message : fallback.original,
    }]
  }
  const issues: { code: string; message: FailureMessage }[] = []
  if (parsed.field !== input.targetField) {
    issues.push({
      code: 'worldview-field-mismatch',
      message: new FailureMessage('/source_0fe5e3c49e4f4b4c0c571541', `本轮只允许修改 ${input.targetField}，候选却请求修改 ${parsed.field}。`, { p0: input.targetField, p1: parsed.field }),
    })
  }
  if (parsed.field === input.targetField && sameValue(parsed.value, input.snapshot.values[input.targetField])) {
    issues.push({ code: 'worldview-field-unchanged', message: new FailureMessage('/source_bd922c61181261f8a02a2bc1', '候选与目标字段当前内容完全相同。') })
  }
  if (rejectInvalid && issues.length) throw new LocalizedFailure(joinProjectCopyMessages(issues.map(issue => issue.message), '；'))
  return issues.map(({ code, message }) => ({ code, message: message.original }))
}

function worldviewFieldHardSystem(input: Pick<WorldviewFieldCopilotInput, 'targetField' | 'snapshot' | 'mode' | 'projectName'>, responseContract?: string, locale: LangCode = 'zh-CN'): string {
  const capability = WORLDVIEW_AGENT_FIELD_CAPABILITIES.get(input.targetField)
  if (!capability) throw new WorldFieldGenerationErrorV1('error_capability', { field: input.targetField })
  return worldFieldHardSystemV1(locale, { field: input.targetField, mode: input.mode,
    foundationState: input.snapshot.foundationState, projectName: input.projectName,
    directDependencies: capability.directDependencies, responseContract })
}

function buildWorldviewFieldMessages(input: WorldviewFieldCopilotInput): ChatMessage[] {
  if (input.frozenPromptMessages) return input.frozenPromptMessages.map(message => ({ ...message }))
  const locale = input.instructionLocale ?? 'zh-CN', t = worldFieldGenerationTranslator(locale)
  const supplemental = input.supplementalContext.trim()
    ? '\n\n' + t('supplemental', { text: input.supplementalContext.trim() }) : ''
  const template = input.capturedTemplate ?? usePromptStore.getState().getActive('worldview.dimension', locale)
  const rendered = renderPrompt(template, {
    ...worldviewContentTemplateVariablesV1(input.targetField),
    projectName: input.projectName, dimension: worldFieldLabelV1(locale, input.targetField),
    worldContext: input.assembled.text || '', existingWorldview: input.assembled.text || '', userHint: input.authorRequest,
  }, { locale }).messages
  const system = rendered.filter(message => message.role === 'system').map(message => message.content).join('\n\n')
  return [{ role: 'system', content: [system, worldviewFieldHardSystem(input, undefined, locale)].filter(Boolean).join('\n\n') }, {
    role: 'user', content: [
      ...rendered.filter(message => message.role !== 'system').map(message => message.content),
      input.inputGuidance,
      t('author_block', { text: input.authorRequest }) + supplemental,
      t('title_block', { text: input.projectName }),
      t('formal_block', { text: input.assembled.text || t('empty_setting') }),
    ].join('\n\n'),
  }]
}

async function adoptCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  snapshot: WorldviewFieldCopilotSnapshot
  targetField: WorldviewAgentField
  candidate: WorldviewFieldCopilotCandidate
  protocol?: 2
  preserveText?: boolean
  transaction?: import('dexie').Transaction
}): Promise<AdoptResult> {
  const scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
  const apply = async (transaction?: import('dexie').Transaction) => {
      const current = input.protocol === 2
        ? await readWorldviewFieldSnapshotV2(input.projectId, input.worldGroupId, scope)
        : await readSnapshot(input.projectId, input.worldGroupId, scope)
      if (current.serialized !== input.snapshot.serialized) throw new WorldviewFieldCopilotStaleError()
      if (input.preserveText && current.id == null) throw new SfProjectCopyError("/source_ccb8bdbb440d7a8f52e8ea7f", '精确保留扩写缺少原记录。')
      candidateIssues(input.candidate, {
        targetField: input.targetField,
        snapshot: current,
      }, input.protocol === 2 ? draft => parseWorldviewFieldCandidateDraftV2(draft, { preserveText: input.preserveText }) : parseWorldviewFieldCandidateDraft, true)
      const result = await adopt({
        projectId: input.projectId,
        scope,
        worldGroupId: input.worldGroupId,
        target: 'worldviews',
        mode: 'replace',
        data: { [input.targetField]: input.candidate.value },
        ...(input.preserveText ? { recordId: current.id!, preserveAuthorText: true } : {}),
      }, transaction ? { transaction } : undefined)
      if (
        result.written.length !== 1
        || result.unknown.length
        || result.typeErrors.length
        || result.fkErrors.length
        || result.skipped.length
        || !result.written[0]?.fields.includes(input.targetField)
      ) throw new SfProjectCopyError("/source_02898951b37da532b1616d81", '世界基座候选没有完整通过字段注册表校验，已回滚。')
      return result
  }
  if (input.transaction) {
    if (input.protocol !== 2 || !input.transaction.active || input.transaction.mode !== 'readwrite') throw new SfProjectCopyError("/source_88c24ca5e868a2004cffd82c", 'V2采用需要真实调用方事务。')
    return apply(input.transaction)
  }
  return db.transaction('rw', scopeTransactionTables(db.worldviews, db.temporalFacts), async () => apply())
}

export { candidateIssues as worldviewFieldCandidateIssuesV1 }

export async function adoptRestoredWorldviewFieldCandidate(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  snapshot: WorldviewFieldCopilotSnapshot
  targetField: WorldviewAgentField
  draft: string
}): Promise<AdoptResult> {
  return adoptCandidate({
    ...input,
    candidate: parseWorldviewFieldCandidateDraft(input.draft),
  })
}

export function worldviewFieldCandidateMatchesRowV1(
  candidate: WorldviewFieldCopilotCandidate,
  row: Worldview | null | undefined,
): boolean {
  return sameValue(valuesOf(row ?? null)[candidate.field], candidate.value)
}

export async function prepareWorldviewFieldCopilot(
  input: {
    instructionLocale?: LangCode
    projectId: number
    scope?: WorkspaceScope
    worldGroupId: number | null
    authorRequest: string
    skillId?: AgentSkillId
    supplementalContext?: string
    routingCategory?: string
    contextProfile?: AgentContextProfile
    configOverride?: AIConfig
    generationOverrides?: { temperature?: number; maxTokens?: number }
    promptExecution?: PromptExecutionOptionsV1
    contextCompressionRuntime?: AgentContextCompressionRuntimeV1
    signal?: AbortSignal
  },
  dependencies: WorldviewFieldCopilotDependencies = {},
): Promise<PreparedWorldviewFieldCopilot> {
  const request = assertAuthorRequest(input.authorRequest)
  const locale = resolvePromptExecutionInstructionLocaleV1(input.promptExecution, input.instructionLocale)
  const rawTemplate = input.promptExecution ? undefined : structuredClone(usePromptStore.getState().getActive('worldview.dimension', 'zh-CN'))
  input = { ...input, ...(input.scope ? { scope: { ...input.scope } } : {}),
    ...(input.generationOverrides ? { generationOverrides: { ...input.generationOverrides } } : {}),
    ...(input.promptExecution ? { promptExecution: structuredClone(input.promptExecution) } : {}) }
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareWorldFieldGenerationLocale(locale), prepareMasterGenerationLocale(locale)])
  const t = worldFieldGenerationTranslator(locale)
  const skill = resolveAgentSkillV1('world-origin', input.skillId ?? 'world-origin.worldview-field')
  if (skill.executionMode !== 'worldview-field') {
    throw new SfProjectCopyError("/source_3a23502bcbf7637667d9c670", '世界基座字段 Copilot 只接受 world-origin.worldview-field Skill。')
  }
  const project = await db.projects.get(input.projectId)
  if (!project) throw new SfProjectCopyError("/source_0f5ac0f0ed2a30154840433e", '项目不存在。')
  if (project.enableMultiWorld && input.worldGroupId == null) {
    throw new SfProjectCopyError("/source_001c1815dc29d05229ec47bf", '多世界项目必须先选择一个世界，才能生成世界基座。')
  }
  const worldGroupId = project.enableMultiWorld ? input.worldGroupId : null
  const readScope = input.scope ?? await resolveReadScopeLike(input.projectId)
  const scope = readScope
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== input.projectId) throw new SfProjectCopyError("/source_bbd013684d6c0b64282461ac", '当前作品不存在。')
  const before = await readSnapshot(input.projectId, worldGroupId, scope)
  const targetField = resolveWorldviewAgentFieldV1(request)
  const capability = WORLDVIEW_AGENT_FIELD_CAPABILITIES.get(targetField)
  if (!capability) throw ((sfErrorP02) => new SfProjectCopyError("/source_8077dca715c0448498e430b5", `世界基座字段 ${sfErrorP02} 缺少可生成能力声明。`, {p0: sfErrorP02}))(`${(targetField)}`)
  const requestedMode = resolveWorldviewFieldModeV1(request)
  if (!capability.modes.includes(requestedMode)) {
    throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_d9b1c54e1cb0d642047182b0", `世界基座字段 ${sfErrorP0} 不支持 ${sfErrorP1} 模式。`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(targetField)}`, `${(requestedMode)}`)
  }
  const routingCategory = input.routingCategory ?? 'agent.world-foundation.worldview-field'
  const config = input.configOverride ?? resolveRequestConfig(
    useAIConfigStore.getState().config,
    { category: routingCategory },
  ).config
  const contextProfile = input.contextProfile ?? 'balanced'
  const contextPolicy = resolveAgentContextPolicy(skill.contextTaskKind, contextProfile)
  const compression = input.contextCompressionRuntime
    ? createAgentContextCompressionSessionV1({
        locale,
        policy: skill.contextCompression,
        config,
        projectId: input.projectId,
        authorRequest: request,
        routingCategory,
        signal: input.signal,
        runtime: input.contextCompressionRuntime,
      })
    : undefined
  const gatewayRequired = isContextGatewayRequiredForWriteTargetV1(
    skill,
    `worldviews.${targetField}`,
  )
  if (gatewayRequired && !scope) {
    throw new SfProjectCopyError("/source_5d8d3b75c5466a0b091cb9a0", '世界基座 Gateway required 字段需要完整的当前 WorkspaceScope。')
  }
  const targetResourceKey = hasMaterial(before.values[targetField])
    && before.ragDocumentId
    ? `worldview-field:${before.ragDocumentId}:field:${targetField}`
    : undefined
  // The unified power editor's saved rule details are hard input constraints,
  // not optional search hits. Read through Gateway so provenance and stale
  // checks include their exact contents while the only write remains the overview.
  const powerDetails = gatewayRequired && targetField === 'powerHierarchy'
    ? (await readOwnedRows<PowerSystem>(scope!, 'powerSystems', { owner: 'world' }))
      .filter(row => (row.worldGroupId ?? null) === worldGroupId
        && [row.name, row.description, row.levels, row.rules].some(value => value?.trim()))
    : []
  const powerDetailKeys = powerDetails.map(row => {
    if (!row.ragDocumentId) throw new SfProjectCopyError("/source_e7e27d9c627455f29b3df294", '力量规则明细缺少来源标识，不能安全生成。')
    return `worldview-field:${row.ragDocumentId}`
  })
  const contextGatewayExecution = gatewayRequired
    ? await executeContextGatewayV1({
        locale,
    modelConfig: config,
        skill,
        scope: scope!,
        worldGroupId,
        budgetTokens: Math.min(requireFixedBudgetValueV1(contextPolicy.maxInputTokens), skill.contextGateway!.maxRetrievedTokens),
        query: [
          worldFieldLabelV1(locale, targetField) + ' ' + resolveWorldviewFieldModeV1(request),
          request,
        ].join('\n'),
        mandatoryResourceKeys: [...(targetResourceKey ? [targetResourceKey] : []), ...powerDetailKeys],
        mandatoryFullResourceKeys: powerDetailKeys,
        ...(targetResourceKey ? {
          mandatoryOriginalResourceKeys: [targetResourceKey],
          targetResourceKeys: [targetResourceKey],
        } : {}),
        additionalReadsEnabled: false,
        signal: input.signal,
      })
    : undefined
  const assembled = contextGatewayExecution
    ? assembleContextGatewayPacketV1(contextGatewayExecution, requireFixedBudgetValueV1(contextPolicy.maxInputTokens))
    : await assembleContext({
        locale,
        projectId: input.projectId,
        scope,
        worldGroupId,
        modelConfig: config, provider: config.provider,
        model: config.model,
        sourceKeys: [...skill.contextSourceKeys],
        inputBudgetMaxTokens: requireFixedBudgetValueV1(contextPolicy.maxInputTokens),
        sourceBudgetScale: contextPolicy.sourceBudgetScale,
        sourceTransformer: compression?.sourceTransformer,
      })
  const snapshot = await readSnapshot(input.projectId, worldGroupId, scope)
  if (before.serialized !== snapshot.serialized) throw new WorldviewFieldCopilotStaleError()
  const inputState = contextGatewayExecution
    ? projectContextGatewayInputStateV1(skill, contextGatewayExecution, assembled)
    : resolveAgentSkillInputStateV1(skill, [assembled])
  const contextEvidence = attachAgentContextInputStateV1(
    evidenceFromContextResult(contextProfile, assembled),
    inputState,
  )
  if (contextGatewayExecution) {
    contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(
      skill,
      contextGatewayExecution,
    )
  }
  const nodeInput: WorldviewFieldCopilotInput = {
    instructionLocale: locale,
    ...(rawTemplate ? { capturedTemplate: resolveBuiltinPrompt(rawTemplate, locale) } : {}),
    projectId: input.projectId,
    projectName: work.title,
    scope,
    worldGroupId,
    authorRequest: request,
    supplementalContext: input.supplementalContext ?? '',
    inputGuidance: buildCoreSkillInputGuidanceV1(skill, inputState, locale),
    targetField,
    mode: resolveWorldviewFieldOperationV1({
      requestedMode,
      currentValue: snapshot.values[targetField],
    }),
    assembled,
    snapshot,
    config,
    routingCategory,
    generationOverrides: input.generationOverrides,
    signal: input.signal,
  }
  if (input.promptExecution) {
    const rendered = await renderFrozenPromptExecutionV1({
      options: input.promptExecution,
      context: {
        ...worldviewContentTemplateVariablesV1(targetField),
        projectName: work.title,
        genres: work.genres.join('/'),
        dimension: worldFieldLabelV1(locale, targetField),
        worldContext: assembled.text || t('empty_setting'),
        existingWorldview: assembled.text || '',
        currentValue: JSON.stringify(snapshot.values[targetField]),
        generationMode: nodeInput.mode,
        userHint: '',
      },
      hardSystem: worldviewFieldHardSystem(nodeInput, undefined, locale),
      authorInstruction: request,
      additionalUserMessages: [
        nodeInput.inputGuidance,
        ...(nodeInput.supplementalContext.trim()
          ? [t('supplemental', { text: nodeInput.supplementalContext.trim() })]
          : []),
        t('title_block', { text: work.title }),
        t('registered_block', { text: assembled.text || t('empty_setting') }),
      ],
    })
    const generationOverrides = {
      temperature: 0.5,
      ...rendered.generationOverrides,
      ...input.generationOverrides,
    }
    nodeInput.frozenPromptMessages = rendered.messages
    nodeInput.promptExecutionEvidence = {
      ...rendered.evidence,
      effectiveTemperature: generationOverrides.temperature ?? null,
      effectiveMaxTokens: generationOverrides.maxTokens ?? null,
    }
    nodeInput.generationOverrides = generationOverrides
  }
  nodeInput.outputBudget = resolveWorldviewFieldOutputBudgetV1({
    config,
    targetField,
    skillMaxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens),
    requestedMaxTokens: nodeInput.generationOverrides?.maxTokens,
  })
  nodeInput.generationOverrides = {
    ...nodeInput.generationOverrides,
    maxTokens: nodeInput.outputBudget.effectiveMaxTokens,
  }
  const node = createWorldviewFieldCopilotNode(nodeInput, dependencies)
  return {
    node,
    prepared: prepareGenerationNode(node, nodeInput),
    input: nodeInput,
    contextSources: assembled.included,
    contextEvidence,
    snapshot,
    targetField,
    label: worldFieldLabelV1(locale, targetField),
    modelIdentity: { provider: config.provider, model: config.model },
    promptExecutionEvidence: nodeInput.promptExecutionEvidence,
    contextGatewayExecution,
  }
}

export function createWorldviewFieldCopilotNode(
  input: WorldviewFieldCopilotInput,
  dependencies: WorldviewFieldCopilotDependencies = {},
): PreparedWorldviewFieldCopilot['node'] {
  const readCurrent = dependencies.readCurrent
    ?? (() => readSnapshot(input.projectId, input.worldGroupId, input.scope))
  const expectedSerialized = input.snapshot.serialized
  const assertCurrent = async () => {
    if ((await readCurrent()).serialized !== expectedSerialized) throw new WorldviewFieldCopilotStaleError()
  }
  const adoptOutput = dependencies.adoptOutput ?? (candidate => adoptCandidate({
    projectId: input.projectId,
    scope: input.scope,
    worldGroupId: input.worldGroupId,
    snapshot: input.snapshot,
    targetField: input.targetField,
    candidate,
  }))
  const runAI = dependencies.runAI ?? (async messages => {
    const result: ChatResult = {}
    const requestMessages = dependencies.runModel ? structuredClone(messages) : messages
    const requestConfig = dependencies.runModel ? { ...input.config } : input.config
    const signal = input.signal
    const meta = {
      category: input.routingCategory,
      projectId: input.projectId,
      configOverrides: {
        // prepareWorldviewFieldCopilot has already resolved or explicitly
        // frozen the connection. Re-assert it at execution so a later task
        // route change cannot switch provider/model between prepare and run.
        provider: input.config.provider,
        apiKey: input.config.apiKey,
        baseUrl: input.config.baseUrl,
        model: input.config.model,
        modelCapacity: input.config.modelCapacity,
        maxTokens: input.outputBudget?.effectiveMaxTokens ?? input.generationOverrides?.maxTokens ?? 0,
        temperature: input.generationOverrides?.temperature ?? 0.5,
      },
      contextOverflowPolicy: 'reject' as const,
    }
    const requestOptions = {
      ...(supportsVerifiedJsonObjectResponseForModelV1(requestConfig) ? { responseFormat: 'json_object' as const } : {}),
      ...(requestConfig.provider === 'agnes' && requestConfig.model === 'agnes-2.5-flash'
        ? { thinkingMode: 'disabled' as const } : {}),
    }
    if (dependencies.runModel) await assertCurrent()
    const content = await (dependencies.runModel
      ? dependencies.runModel(assertCurrent, requestMessages, requestConfig, meta, signal, result, requestOptions)
      : chat(requestMessages, requestConfig, meta, signal, result, requestOptions))
    // The durable invocation has saved the complete return and actual usage.
    // A late source edit/abort cannot make that evidence disappear.
    if (dependencies.runModel) {
      signal?.throwIfAborted()
      await assertCurrent()
    }
    if (result.finishReason === 'length') {
      throw new SfProjectCopyError("/source_8c5e397d56adedd775ed07df", '模型达到输出上限，本次候选不完整，正式内容未改变。请缩小生成范围，或在 AI 配置中调高输出上限后重新生成。')
    }
    return content
  })
  return {
    id: `agent.world-foundation.worldview-field:${input.projectId}:${input.targetField}:${input.snapshot.updatedAt ?? 0}`,
    kind: 'world-foundation.worldview-field',
    editableInput: true,
    assembleInput: buildWorldviewFieldMessages,
    run: async messages => parseWorldviewFieldCandidateDraft(await runAI(messages)),
    gate: output => {
      const issues = candidateIssues(output, input)
      return { status: issues.length ? 'blocked' : 'pass', issues }
    },
    adopt: async output => {
      const current = await readCurrent()
      if (current.serialized !== input.snapshot.serialized) throw new WorldviewFieldCopilotStaleError()
      const candidate = parseWorldviewFieldCandidateDraft(JSON.stringify(output))
      candidateIssues(candidate, input, undefined, true)
      return adoptOutput(candidate)
    },
  }
}

export function formatWorldviewFieldGenerationRequestV1(input: {
  field: WorldviewAgentField
  mode: FieldGenerationMode
  locale?: LangCode
  hint?: string
  parameterValues?: Record<string, unknown>
  systemOverride?: string | null
  userOverride?: string | null
}): string {
  return worldFieldRequestV1(input)
}

/** V2 ordinary author input has no application character quota. Legacy V1 stays unchanged. */
export function formatWorldviewFieldGenerationRequestV2(input: Parameters<typeof formatWorldviewFieldGenerationRequestV1>[0]): string {
  return worldFieldRequestV1(input)
}

/** New explicit complete reader. Old readers/snapshots/hashes are untouched. */
export async function readWorldviewFieldSnapshotV2(projectId: number, worldGroupId: number | null, scope: WorkspaceScope): Promise<WorldviewFieldCopilotSnapshot> {
  if (scope.projectId !== projectId) throw new SfProjectCopyError("/source_7898c90986c3ae1b5c2d1597", '世界基座来源作用域无效。')
  const rows = await readOwnedRows<Worldview>(scope, 'worldviews', { owner: 'world' })
  const matching = rows.filter(row => (row.worldGroupId ?? null) === worldGroupId)
  if (matching.length > 1) throw new SfProjectCopyError("/source_6e6173b0f7198d5b4383956a", '目标世界基线不唯一；不生成或覆盖。')
  return snapshotOf(matching[0] ?? null)
}
export function worldviewFieldHardSystemV2(input: Pick<WorldviewFieldCopilotInput, 'targetField' | 'snapshot' | 'mode' | 'projectName'>, responseContract?: string, locale: LangCode = 'zh-CN'): string {
  return worldviewFieldHardSystem(input, responseContract, locale)
}
export async function adoptRestoredWorldviewFieldCandidateV2(input: {
  projectId: number; scope: WorkspaceScope; worldGroupId: number | null
  snapshot: WorldviewFieldCopilotSnapshot; targetField: WorldviewAgentField; draft: string
  transaction: import('dexie').Transaction
  preserveText?: boolean
}): Promise<AdoptResult> {
  return adoptCandidate({ ...input, protocol: 2, candidate: parseWorldviewFieldCandidateDraftV2(input.draft, { preserveText: input.preserveText }) })
}
