import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertPromptParameterLabels } from '../../i18n/prompt-contract.mjs'
import { isLangCode, type LangCode } from '../../i18n/catalog'
import { translatePromptExecutionText } from '../../i18n/prompt-execution-text'
import { INSPIRATION_PREPARATION_MODULES, type InspirationPreparationPromptModuleKey } from '../inspiration/preparation-contract'
import { renderPrompt } from '../ai/prompt-engine'
import type { ChatMessage } from '../types'
import type {
  PromptExample,
  PromptModuleKey,
  PromptParameter,
  PromptTemplate,
  PromptVariableContext,
} from '../types/prompt'
import { hashCanonicalValue } from './run/hash'

export const PROMPT_EXECUTION_VERSION_V1 = 1 as const
export const MAX_PROMPT_OVERRIDE_CHARS_V1 = 40_000
export const MAX_PROMPT_PARAMETER_JSON_CHARS_V1 = 40_000
export const MAX_PROMPT_TEMPLATE_CHARS_V1 = 120_000
export const MAX_PROMPT_AUTHOR_INSTRUCTION_CHARS_V1 = 8_000

export type GovernedPromptModuleKeyV1 =
  | 'worldview.dimension'
  | 'history.overview'
  | 'history.calendar'
  | 'history.timeline'
  | 'history.event-refine'
  | 'history.overview-calendar'
  | 'history.keyword-content'
  | 'history.keyword-refine'
  | 'history.keyword-suggestions'
  | 'story.generate'
  | 'character.generate'
  | 'character.dimension'
  | 'plot.character-driven'
  | 'plot.character-revision'
  | 'rules.generate'
  | 'outline.volume'
  | 'outline.chapter'
  | InspirationPreparationPromptModuleKey
  | 'inspiration.reverse'
  | 'inspiration.reverse.multiworld'

export interface PromptExecutionRequestV1 {
  version: typeof PROMPT_EXECUTION_VERSION_V1
  moduleKey: GovernedPromptModuleKeyV1
  parameterValues?: Record<string, unknown>
  systemOverride?: string | null
  userOverride?: string | null
  temperature?: number
  maxTokens?: number
  /** Author-selected immutable version; consumed by freeze, never persisted as a second channel. */
  selection?: PromptTemplateSelectionV1
}

export interface PromptTemplateSelectionV1 {
  template: PromptTemplateSnapshotV1
  templateHash: string
}

export interface PromptTemplateSnapshotV1 {
  id: number | null
  scope: 'system' | 'user'
  moduleKey: GovernedPromptModuleKeyV1
  promptType: string
  name: string
  description: string
  systemPrompt: string
  userPromptTemplate: string
  variables: string[]
  modelOverride?: { temperature?: number; maxTokens?: number }
  parameters?: PromptParameter[]
  examples?: { good?: PromptExample[]; bad?: PromptExample[] }
  createdAt: number
  updatedAt: number
}

/** Immutable plan input. The complete template is deliberately stored in the durable plan. */
export interface PromptExecutionOptionsV1 extends Omit<PromptExecutionRequestV1, 'selection'> {
  /** Trusted task metadata, frozen by the host and bound in overridesHash. */
  instructionLocale?: LangCode
  /** Actual ancillary instruction bytes for the admitted outline/rules modules. */
  instructionResourceVersion?: string
  template: PromptTemplateSnapshotV1
  templateHash: string
  parameterValuesHash: string
  overridesHash: string
}

/** Resolve only explicit caller or immutable task metadata. Historical omission
 * retains Chinese; a current UI preference never enters restoration. */
export function resolvePromptExecutionInstructionLocaleV1(
  options: Pick<PromptExecutionOptionsV1, 'instructionLocale'> | undefined,
  explicitLocale?: LangCode,
): LangCode {
  const locale = explicitLocale === undefined ? options?.instructionLocale ?? 'zh-CN' : explicitLocale
  if (!isLangCode(locale)) throw new Error('I18N_UNSUPPORTED_LOCALE')
  if (options?.instructionLocale !== undefined && locale !== options.instructionLocale) throw new Error('I18N_PROMPT_FROZEN_LOCALE_MISMATCH')
  return locale
}

/** Candidate/run evidence for the messages that were actually sent to the model. */
export interface PromptExecutionEvidenceV1 {
  version: typeof PROMPT_EXECUTION_VERSION_V1
  moduleKey: GovernedPromptModuleKeyV1
  templateId: number | null
  templateName: string
  templateScope: 'system' | 'user'
  templateUpdatedAt: number
  templateHash: string
  parameterValuesHash: string
  overridesHash: string
  renderedPromptHash: string
  effectiveTemperature: number | null
  effectiveMaxTokens: number | null
}

const GOVERNED_MODULES = new Set<PromptModuleKey>([
  'inspiration.reverse', 'inspiration.reverse.multiworld',
  ...Object.values(INSPIRATION_PREPARATION_MODULES),
  'worldview.dimension', 'history.overview', 'history.calendar', 'history.timeline', 'history.keyword-suggestions', 'history.keyword-content', 'history.keyword-refine', 'history.overview-calendar', 'history.event-refine',
  'story.generate',
  'character.generate',
  'character.dimension',
  'plot.character-driven', 'plot.character-revision', 'rules.generate', 'outline.volume', 'outline.chapter',
])

export function requiresPromptInstructionResourceV1(moduleKey: GovernedPromptModuleKeyV1): moduleKey is 'plot.character-driven' | 'plot.character-revision' | 'rules.generate' | 'outline.volume' | 'outline.chapter' {
  return moduleKey === 'plot.character-driven' || moduleKey === 'plot.character-revision' || moduleKey === 'rules.generate' || moduleKey === 'outline.volume' || moduleKey === 'outline.chapter'
}

function instructionResourceVersion(value: unknown, moduleKey: GovernedPromptModuleKeyV1, present: boolean): string | undefined {
  if (!requiresPromptInstructionResourceV1(moduleKey)) {
    if (present) fail('该模块不接受额外指令资源版本')
    return undefined
  }
  if (!isHash(value)) fail('指令资源版本缺失或无效')
  return value
}

function fail(message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0) => new SfProjectCopyError("/source_e6f8df8201cbf47df3d48d54", `Prompt 执行契约无效：${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isHash(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function assertString(value: unknown, label: string | SfProjectCopyFragment, max: number, allowEmpty = false): string {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) {
    fail(((sfDetailP0)=>new SfProjectCopyText("/source_773f2c3f693175fcaa85b2ec",`${sfDetailP0} 超出允许范围或为空`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  }
  return value
}

function assertFiniteNumber(
  value: unknown,
  label: string | SfProjectCopyFragment,
  min: number,
  max: number,
): number | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    fail(((sfDetailP02,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_3dbd33d0d4c85fce825a662c",`${sfDetailP02} 必须在 ${sfDetailP1}-${sfDetailP2} 之间`,{p0:sfDetailP02,p1:sfDetailP1,p2:sfDetailP2}))(sfCopyParameter(label),sfCopyParameter(min),sfCopyParameter(max)))
  }
  return value
}

function normalizeNullableOverride(value: unknown, label: string | SfProjectCopyFragment, max = MAX_PROMPT_OVERRIDE_CHARS_V1): string | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  const result = assertString(value, label, max, true)
  return result.trim() ? result : null
}

function normalizeParameterValues(value: unknown, _unbounded = false): Record<string, unknown> | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_5c4be1a6912c05e560ea5bc9",'parameterValues 必须是对象'))
  const entries = Object.entries(value)
  const normalized: Record<string, unknown> = {}
  for (const [key, item] of entries) {
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key)) fail(((sfDetailP03)=>new SfProjectCopyText("/source_268993513c977e3856ecf345",`参数名 ${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(key)))
    if (
      item !== null
      && typeof item !== 'string'
      && typeof item !== 'number'
      && typeof item !== 'boolean'
    ) fail(((sfDetailP04)=>new SfProjectCopyText("/source_a242a5b0ed5ffe0b5aa79c3e",`参数 ${sfDetailP04} 只允许字符串、数字、布尔值或 null`,{p0:sfDetailP04}))(sfCopyParameter(key)))
    if (typeof item === 'number' && !Number.isFinite(item)) fail(((sfDetailP05)=>new SfProjectCopyText("/source_69f022f5203d7cd1397e5482",`参数 ${sfDetailP05} 不是有限数字`,{p0:sfDetailP05}))(sfCopyParameter(key)))
    normalized[key] = item
  }
  return normalized
}

function normalizeModuleKey(value: unknown): GovernedPromptModuleKeyV1 {
  if (typeof value !== 'string' || !GOVERNED_MODULES.has(value as PromptModuleKey)) {
    fail(((sfDetailP06)=>new SfProjectCopyText("/source_995fcc8dcb9a25ac89ec31e2",`moduleKey ${sfDetailP06} 未登记为本阶段正式模块`,{p0:sfDetailP06}))(sfCopyParameter(String(value))))
  }
  return value as GovernedPromptModuleKeyV1
}

function normalizeTemplateParameters(value: unknown): PromptParameter[] | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.length > 64) fail(new SfProjectCopyText("/source_21454ee0d95bc9b992c07e2f",'template.parameters 无效或超过 64 项'))
  const seen = new Set<string>()
  return value.map((item, index) => {
    if (!isRecord(item)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_de374683c00542d5dde61957",`template.parameters[${sfDetailP07}] 无效`,{p0:sfDetailP07}))(sfCopyParameter(index)))
    const allowed = new Set([
      'key', 'label', 'type', 'options', 'optionLabels', 'min', 'max', 'step', 'maxFromModelOutput',
      'default', 'description', 'optional',
    ])
    if (Object.keys(item).some(field => !allowed.has(field))) fail(((sfDetailP08)=>new SfProjectCopyText("/source_9000f2bab5ffe09fa23e461f",`template.parameters[${sfDetailP08}] 包含未知字段`,{p0:sfDetailP08}))(sfCopyParameter(index)))
    if (item.optional !== undefined && typeof item.optional !== 'boolean') fail(((sfDetailP09)=>new SfProjectCopyText("/source_fb5af7f9620173976139e536",`template.parameters[${sfDetailP09}].optional 无效`,{p0:sfDetailP09}))(sfCopyParameter(index)))
    if (item.maxFromModelOutput !== undefined && typeof item.maxFromModelOutput !== 'boolean') {
      fail(((sfDetailP010)=>new SfProjectCopyText("/source_1352ee9e6df0f485594fdd4d",`template.parameters[${sfDetailP010}].maxFromModelOutput 无效`,{p0:sfDetailP010}))(sfCopyParameter(index)))
    }
    const key = assertString(item.key, `template.parameters[${index}].key`, 64)
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(key) || seen.has(key)) {
      fail(((sfDetailP011)=>new SfProjectCopyText("/source_43ca27053b403711497071ca",`template.parameters[${sfDetailP011}].key 无效或重复`,{p0:sfDetailP011}))(sfCopyParameter(index)))
    }
    seen.add(key)
    if (!['select', 'slider', 'number', 'text', 'boolean'].includes(String(item.type))) {
      fail(((sfDetailP012)=>new SfProjectCopyText("/source_d6db16e4b55c8f741b85a5fc",`template.parameters[${sfDetailP012}].type 无效`,{p0:sfDetailP012}))(sfCopyParameter(index)))
    }
    const defaultValue = item.default
    if (!['string', 'number', 'boolean'].includes(typeof defaultValue)) {
      fail(((sfDetailP013)=>new SfProjectCopyText("/source_95e8dd633aae3172619470f3",`template.parameters[${sfDetailP013}].default 无效`,{p0:sfDetailP013}))(sfCopyParameter(index)))
    }
    if (typeof defaultValue === 'number' && !Number.isFinite(defaultValue)) {
      fail(((sfDetailP014)=>new SfProjectCopyText("/source_95e8dd633aae3172619470f3",`template.parameters[${sfDetailP014}].default 无效`,{p0:sfDetailP014}))(sfCopyParameter(index)))
    }
    const options = item.options === undefined
      ? undefined
      : Array.isArray(item.options) && item.options.length <= 100
        ? item.options.map((option, optionIndex) => (
            assertString(option, `template.parameters[${index}].options[${optionIndex}]`, 500)
          ))
        : fail(((sfDetailP015)=>new SfProjectCopyText("/source_0f2d6d12fe27f9cd148df136",`template.parameters[${sfDetailP015}].options 无效`,{p0:sfDetailP015}))(sfCopyParameter(index)))
    const min = assertFiniteNumber(item.min, `template.parameters[${index}].min`, -1_000_000_000, 1_000_000_000)
    const max = assertFiniteNumber(item.max, `template.parameters[${index}].max`, -1_000_000_000, 1_000_000_000)
    const step = assertFiniteNumber(item.step, `template.parameters[${index}].step`, 0.000001, 1_000_000_000)
    if (min !== undefined && max !== undefined && min > max) fail(((sfDetailP016)=>new SfProjectCopyText("/source_83937df2b08cea4619308fcf",`template.parameters[${sfDetailP016}] min 大于 max`,{p0:sfDetailP016}))(sfCopyParameter(index)))
    const parameter: PromptParameter = {
      key,
      label: assertString(item.label, `template.parameters[${index}].label`, 500),
      type: item.type as PromptParameter['type'],
      ...(options ? { options } : {}),
      ...(item.optionLabels === undefined ? {} : { optionLabels: item.optionLabels as Record<string, string> }),
      ...(min === undefined ? {} : { min }),
      ...(max === undefined ? {} : { max }),
      ...(step === undefined ? {} : { step }),
      ...(item.maxFromModelOutput === true ? { maxFromModelOutput: true } : {}),
      default: defaultValue as PromptParameter['default'],
      ...(item.description === undefined
        ? {}
        : { description: assertString(item.description, `template.parameters[${index}].description`, 4_000, true) }),
      ...(item.optional === true ? { optional: true } : {}),
    }
    try { assertPromptParameterLabels(parameter) } catch { fail(((sfDetailP017)=>new SfProjectCopyText("/source_b84811cd4f08d73f83dc5604",`I18N_PROMPT_PARAMETER_LABELS_INVALID: template.parameters[${sfDetailP017}].optionLabels`,{p0:sfDetailP017}))(sfCopyParameter(index))) }
    if (parameter.optionLabels) parameter.optionLabels = Object.fromEntries(Object.entries(parameter.optionLabels))
    return parameter
  })
}

function normalizeExamples(value: unknown): PromptTemplateSnapshotV1['examples'] | undefined {
  if (value === undefined) return undefined
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_7634b99e38bf6718487a1c14",'template.examples 无效'))
  if (Object.keys(value).some(key => key !== 'good' && key !== 'bad')) fail(new SfProjectCopyText("/source_e46c12c017b6dc6e5d6f4aac",'template.examples 包含未知字段'))
  const normalizeList = (items: unknown, label: string): PromptExample[] | undefined => {
    if (items === undefined) return undefined
    if (!Array.isArray(items) || items.length > 20) fail(((sfDetailP018)=>new SfProjectCopyText("/source_2988dced91e0808affccd880",`${sfDetailP018} 无效或超过 20 项`,{p0:sfDetailP018}))(sfCopyParameter(label)))
    return items.map((item, index) => {
      if (!isRecord(item)) fail(((sfDetailP019,sfDetailP12)=>new SfProjectCopyText("/source_93851eb04fb4db3f5abfb69d",`${sfDetailP019}[${sfDetailP12}] 无效`,{p0:sfDetailP019,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(index)))
      const allowed = new Set(['id', 'text', 'rating', 'source', 'note', 'createdAt'])
      if (Object.keys(item).some(field => !allowed.has(field))) fail(((sfDetailP020,sfDetailP13)=>new SfProjectCopyText("/source_a374276131b33fe80433ac2b",`${sfDetailP020}[${sfDetailP13}] 包含未知字段`,{p0:sfDetailP020,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(index)))
      if (!['system', 'ai-generated', 'user-marked'].includes(String(item.source))) {
        fail(((sfDetailP021,sfDetailP14)=>new SfProjectCopyText("/source_3318fb159d9a92ff954cb329",`${sfDetailP021}[${sfDetailP14}].source 无效`,{p0:sfDetailP021,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(index)))
      }
      const rating = item.rating === undefined
        ? undefined
        : assertFiniteNumber(item.rating, sfCopyPath(["","[","].rating"],[sfCopyParameter(label),sfCopyParameter(index)]), 1, 5)
      if (!Number.isInteger(item.createdAt) || Number(item.createdAt) < 0) fail(((sfDetailP022,sfDetailP15)=>new SfProjectCopyText("/source_042de752ed7fb8044c1774cb",`${sfDetailP022}[${sfDetailP15}].createdAt 无效`,{p0:sfDetailP022,p1:sfDetailP15}))(sfCopyParameter(label),sfCopyParameter(index)))
      return {
        id: assertString(item.id, sfCopyPath(["","[","].id"],[sfCopyParameter(label),sfCopyParameter(index)]), 160),
        text: assertString(item.text, sfCopyPath(["","[","].text"],[sfCopyParameter(label),sfCopyParameter(index)]), 40_000, true),
        ...(rating === undefined ? {} : { rating }),
        source: item.source as PromptExample['source'],
        ...(item.note === undefined ? {} : { note: assertString(item.note, sfCopyPath(["","[","].note"],[sfCopyParameter(label),sfCopyParameter(index)]), 4_000, true) }),
        createdAt: Number(item.createdAt),
      }
    })
  }
  const good = normalizeList(value.good, 'template.examples.good')
  const bad = normalizeList(value.bad, 'template.examples.bad')
  return {
    ...(good ? { good } : {}),
    ...(bad ? { bad } : {}),
  }
}

function snapshotTemplate(
  template: PromptTemplate,
  expectedModuleKey: GovernedPromptModuleKeyV1,
): PromptTemplateSnapshotV1 {
  if (template.moduleKey !== expectedModuleKey) fail(new SfProjectCopyText("/source_bf57d2334cfaaca18aa7185f",'模板 moduleKey 与请求不一致'))
  const systemPrompt = assertString(
    template.systemPrompt,
    'template.systemPrompt',
    Infinity,
    true,
  )
  const userPromptTemplate = assertString(
    template.userPromptTemplate,
    'template.userPromptTemplate',
    Infinity,
    true,
  )
  if (!systemPrompt.trim() && !userPromptTemplate.trim()) fail(new SfProjectCopyText("/source_bb88a106b2c3fc5e7f580f15",'模板 system/user 不能同时为空'))
  if (template.scope !== 'system' && template.scope !== 'user') fail(new SfProjectCopyText("/source_eded80c716e079e556314529",'template.scope 无效'))
  const id = template.id === undefined || template.id === null
    ? null
    : Number.isInteger(template.id) && template.id > 0
      ? template.id
      : fail(new SfProjectCopyText("/source_ca96f0b8a36457ba637ca22f",'template.id 无效'))
  const modelOverride = template.modelOverride
    ? {
        ...(assertFiniteNumber(template.modelOverride.temperature, 'template.temperature', 0, 2) === undefined
          ? {}
          : { temperature: template.modelOverride.temperature }),
        ...(assertFiniteNumber(template.modelOverride.maxTokens, 'template.maxTokens', 1, Infinity) === undefined
          ? {}
          : { maxTokens: template.modelOverride.maxTokens }),
      }
    : undefined
  const parameters = normalizeTemplateParameters(template.parameters)
  const examples = normalizeExamples(template.examples)
  if (!Number.isInteger(template.createdAt) || template.createdAt < 0) fail(new SfProjectCopyText("/source_30112c93a66b577e636e01f0",'template.createdAt 无效'))
  if (!Number.isInteger(template.updatedAt) || template.updatedAt < 0) fail(new SfProjectCopyText("/source_80b8a87f529243b9a3d82a38",'template.updatedAt 无效'))
  return cloneJson({
    id,
    scope: template.scope,
    moduleKey: expectedModuleKey,
    promptType: assertString(template.promptType, 'template.promptType', 160),
    name: assertString(template.name, 'template.name', 500),
    description: assertString(template.description, 'template.description', 4_000, true),
    systemPrompt,
    userPromptTemplate,
    variables: Array.isArray(template.variables)
      ? template.variables.map((item, index) => assertString(item, `template.variables[${index}]`, 160))
      : fail(new SfProjectCopyText("/source_1fed424e994beeb1b4e5d166",'template.variables 必须是数组')),
    ...(modelOverride && Object.keys(modelOverride).length ? { modelOverride } : {}),
    ...(parameters ? { parameters } : {}),
    ...(examples ? { examples } : {}),
    createdAt: template.createdAt,
    updatedAt: template.updatedAt,
  })
}

/** The same deterministic codec for read-only views of saved selections. */
export { snapshotTemplate as snapshotPromptTemplateV1 }

/** Same snapshot codec as durable options; hash verification is deliberately asynchronous. */
export function parsePromptTemplateSelectionV1(
  value: unknown,
  expectedModuleKey: GovernedPromptModuleKeyV1,
): PromptTemplateSelectionV1 {
  if (!isRecord(value) || Object.keys(value).some(key => key !== 'template' && key !== 'templateHash')) {
    fail(new SfProjectCopyText("/source_09947cd60566a33a5fb8d2a2",'selection 字段无效'))
  }
  if (!isRecord(value.template) || !isHash(value.templateHash)) fail(new SfProjectCopyText("/source_220040d7df5b5c7b92723791",'selection 快照或 hash 无效'))
  return {
    template: snapshotTemplate(value.template as unknown as PromptTemplate, expectedModuleKey),
    templateHash: value.templateHash,
  }
}

export async function verifyPromptTemplateSelectionV1(selection: PromptTemplateSelectionV1): Promise<void> {
  const parsed = parsePromptTemplateSelectionV1(selection, selection.template.moduleKey)
  if (await hashCanonicalValue(parsed.template) !== parsed.templateHash) fail(new SfProjectCopyText("/source_28fd948ef20bd2c46098562d",'selection 内容与 hash 不一致'))
}

function assertDeclaredParameters(template: PromptTemplateSnapshotV1, values: Record<string, unknown>): void {
  const declared = new Set((template.parameters ?? []).map(parameter => parameter.key))
  for (const key of Object.keys(values)) {
    if (!declared.has(key)) fail(((sfDetailP023)=>new SfProjectCopyText("/source_cde0bdf4f0756598fb3e20e3",`参数 ${sfDetailP023} 未在冻结模板中声明`,{p0:sfDetailP023}))(sfCopyParameter(key)))
  }
}

export function createPromptExecutionRequestV1(input: Omit<PromptExecutionRequestV1, 'version'>): PromptExecutionRequestV1 {
  const moduleKey = normalizeModuleKey(input.moduleKey)
  const parameterValues = normalizeParameterValues(input.parameterValues, moduleKey === 'story.generate')
  const systemOverride = normalizeNullableOverride(input.systemOverride, 'systemOverride', Infinity)
  const userOverride = normalizeNullableOverride(input.userOverride, 'userOverride', Infinity)
  const temperature = assertFiniteNumber(input.temperature, 'temperature', 0, 2)
  const maxTokens = assertFiniteNumber(input.maxTokens, 'maxTokens', 1, Infinity)
  const selection = input.selection === undefined ? undefined : parsePromptTemplateSelectionV1(input.selection, moduleKey)
  if (selection) assertDeclaredParameters(selection.template, parameterValues ?? {})
  return {
    version: 1,
    moduleKey,
    ...(parameterValues ? { parameterValues } : {}),
    ...(systemOverride === undefined ? {} : { systemOverride }),
    ...(userOverride === undefined ? {} : { userOverride }),
    ...(temperature === undefined ? {} : { temperature }),
    ...(maxTokens === undefined ? {} : { maxTokens }),
    ...(selection === undefined ? {} : { selection }),
  }
}

/** Preserve the exact legacy override hash when no task locale was frozen. */
function promptExecutionOverrideState(options: Pick<PromptExecutionOptionsV1, 'systemOverride' | 'userOverride' | 'instructionLocale' | 'instructionResourceVersion'>) {
  return {
    systemOverride: options.systemOverride ?? null,
    userOverride: options.userOverride ?? null,
    ...(options.instructionLocale === undefined ? {} : { instructionLocale: options.instructionLocale }),
    ...(options.instructionResourceVersion === undefined ? {} : { instructionResourceVersion: options.instructionResourceVersion }),
  }
}

export async function freezePromptExecutionOptionsV1(input: {
  request: PromptExecutionRequestV1
  template?: PromptTemplate
  /** Captured by the trusted task boundary, never taken from a model request. */
  instructionLocale?: LangCode
  instructionResourceVersion?: string
}): Promise<PromptExecutionOptionsV1> {
  const localeInput = input.instructionLocale
  if (localeInput !== undefined && !isLangCode(localeInput)) throw new Error('I18N_UNSUPPORTED_LOCALE')
  // Existing modules retain their original Chinese hashes. The newly governed
  // outline/rules modules additionally bind their actual instruction resources.
  const instructionLocale = localeInput === 'zh-CN' ? undefined : localeInput
  const { selection, ...request } = createPromptExecutionRequestV1(input.request)
  const resourceVersion = instructionResourceVersion(input.instructionResourceVersion, request.moduleKey, Object.prototype.hasOwnProperty.call(input, 'instructionResourceVersion'))
  if (selection) await verifyPromptTemplateSelectionV1(selection)
  const template = selection?.template
    ?? (input.template ? snapshotTemplate(input.template, request.moduleKey) : fail(new SfProjectCopyText("/source_d285fb79c1d6c76093b45f92",'缺少冻结模板')))
  const parameterValues = request.parameterValues ?? {}
  assertDeclaredParameters(template, parameterValues)
  const overrides = promptExecutionOverrideState({ ...request, instructionLocale, ...(resourceVersion === undefined ? {} : { instructionResourceVersion: resourceVersion }) })
  return {
    ...request,
    template,
    ...(instructionLocale === undefined ? {} : { instructionLocale }),
    ...(resourceVersion === undefined ? {} : { instructionResourceVersion: resourceVersion }),
    templateHash: await hashCanonicalValue(template),
    parameterValuesHash: await hashCanonicalValue(parameterValues),
    overridesHash: await hashCanonicalValue(overrides),
  }
}

export function assertPromptAuthorInstructionV1(value: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(new SfProjectCopyText("/source_f67db1e26cceeb9b28c2c0b5",'作者要求不能为空'))
  return value.trim()
}

export function parsePromptExecutionOptionsV1(
  value: unknown,
  expectedModuleKey?: GovernedPromptModuleKeyV1,
): PromptExecutionOptionsV1 {
  if (!isRecord(value) || value.version !== 1) fail(new SfProjectCopyText("/source_c324dc8b965ccb160d4ee510",'options 版本无效'))
  const allowed = new Set([
    'version', 'moduleKey', 'parameterValues', 'systemOverride', 'userOverride',
    'temperature', 'maxTokens', 'template', 'templateHash', 'parameterValuesHash', 'overridesHash', 'instructionLocale', 'instructionResourceVersion',
  ])
  if (Object.keys(value).some(key => !allowed.has(key))) fail(new SfProjectCopyText("/source_69e64e13a6b673524bdeff02",'options 包含未声明字段'))
  if (value.instructionLocale !== undefined && !isLangCode(value.instructionLocale)) throw new Error('I18N_UNSUPPORTED_LOCALE')
  const request = createPromptExecutionRequestV1({
    moduleKey: normalizeModuleKey(value.moduleKey),
    ...(value.parameterValues === undefined ? {} : { parameterValues: value.parameterValues as Record<string, unknown> }),
    ...(value.systemOverride === undefined ? {} : { systemOverride: value.systemOverride as string | null }),
    ...(value.userOverride === undefined ? {} : { userOverride: value.userOverride as string | null }),
    ...(value.temperature === undefined ? {} : { temperature: value.temperature as number }),
    ...(value.maxTokens === undefined ? {} : { maxTokens: value.maxTokens as number }),
  })
  if (expectedModuleKey && request.moduleKey !== expectedModuleKey) fail(new SfProjectCopyText("/source_ea6d3ae6f08e76a17035049f",'options moduleKey 与 Skill 不一致'))
  const resourceVersion = instructionResourceVersion(value.instructionResourceVersion, request.moduleKey, Object.prototype.hasOwnProperty.call(value, 'instructionResourceVersion'))
  if (!isRecord(value.template)) fail(new SfProjectCopyText("/source_60a6d314501d7a46da199182",'template 快照缺失'))
  const template = snapshotTemplate(value.template as unknown as PromptTemplate, request.moduleKey)
  if (!isHash(value.templateHash) || !isHash(value.parameterValuesHash) || !isHash(value.overridesHash)) {
    fail(new SfProjectCopyText("/source_48465109a0a1098845e5f0f5",'冻结 hash 无效'))
  }
  return {
    ...request,
    template,
    ...(value.instructionLocale === undefined ? {} : { instructionLocale: value.instructionLocale }),
    ...(resourceVersion === undefined ? {} : { instructionResourceVersion: resourceVersion }),
    templateHash: value.templateHash,
    parameterValuesHash: value.parameterValuesHash,
    overridesHash: value.overridesHash,
  }
}

export async function verifyPromptExecutionOptionsV1(options: PromptExecutionOptionsV1): Promise<void> {
  const parsed = parsePromptExecutionOptionsV1(options, options.moduleKey)
  const expectedTemplateHash = await hashCanonicalValue(parsed.template)
  const expectedParametersHash = await hashCanonicalValue(parsed.parameterValues ?? {})
  const expectedOverridesHash = await hashCanonicalValue(promptExecutionOverrideState(parsed))
  if (
    parsed.templateHash !== expectedTemplateHash
    || parsed.parameterValuesHash !== expectedParametersHash
    || parsed.overridesHash !== expectedOverridesHash
  ) fail(new SfProjectCopyText("/source_4cdc42dc7adbc6a00961e29c",'冻结内容与 hash 不一致'))
}

/** Bind the actual request produced by a module-specific renderer to the
 * same verified frozen template/parameter contract used by ordinary prompts. */
export async function captureRenderedPromptExecutionEvidenceV1(input: {
  options: PromptExecutionOptionsV1
  messages: ChatMessage[]
  effectiveTemperature?: number | null
  effectiveMaxTokens?: number | null
}): Promise<PromptExecutionEvidenceV1> {
  const options = parsePromptExecutionOptionsV1(input.options, input.options.moduleKey)
  await verifyPromptExecutionOptionsV1(options)
  const { messages, effectiveTemperature, effectiveMaxTokens } = input
  const evidence: PromptExecutionEvidenceV1 = {
    version: 1,
    moduleKey: options.moduleKey,
    templateId: options.template.id,
    templateName: options.template.name,
    templateScope: options.template.scope,
    templateUpdatedAt: options.template.updatedAt,
    templateHash: options.templateHash,
    parameterValuesHash: options.parameterValuesHash,
    overridesHash: options.overridesHash,
    renderedPromptHash: await hashCanonicalValue(messages),
    effectiveTemperature: effectiveTemperature ?? null,
    effectiveMaxTokens: effectiveMaxTokens ?? null,
  }
  return evidence
}

export async function renderFrozenPromptExecutionV1(input: {
  /** Must match a frozen locale when present; otherwise omission preserves legacy requests. */
  locale?: LangCode
  options: PromptExecutionOptionsV1
  context: PromptVariableContext
  hardSystem: string
  authorInstruction: string
  additionalUserMessages?: string[]
}): Promise<{
  messages: ChatMessage[]
  evidence: PromptExecutionEvidenceV1
  generationOverrides: { temperature?: number; maxTokens?: number }
}> {
  const localeInput = input.locale
  const context = { ...input.context }
  const hardSystemInput = input.hardSystem
  const authorInstructionInput = input.authorInstruction
  const additionalInput = (input.additionalUserMessages ?? []).map(message => message)
  const options = parsePromptExecutionOptionsV1(input.options, input.options.moduleKey)
  const locale = resolvePromptExecutionInstructionLocaleV1(options, localeInput)
  await verifyPromptExecutionOptionsV1(options)
  const hardSystem = assertString(hardSystemInput, new SfProjectCopyText("/source_5e761d512982425c8d0fa9c1",'Harness hardSystem'), Infinity)
  const authorInstruction = options.moduleKey === 'story.generate' ? assertString(authorInstructionInput, new SfProjectCopyText("/source_799f140e1f9330e7b341ea7f",'作者要求'), Infinity).trim() : assertPromptAuthorInstructionV1(authorInstructionInput)
  const additional = additionalInput.map((message, index) => (
    assertString(message, `additionalUserMessages[${index}]`, Infinity)
  ))
  const rendered = renderPrompt(options.template as PromptTemplate, context, {
    locale,
    parameterValues: options.parameterValues ?? (options.moduleKey === 'story.generate' ? {} : undefined),
    overrides: {
      ...(options.systemOverride == null ? {} : { systemPrompt: options.systemOverride }),
      ...(options.userOverride == null ? {} : { userPromptTemplate: options.userOverride }),
    },
  })
  const systemMessages = rendered.messages.filter(message => message.role === 'system')
  const otherMessages = rendered.messages.filter(message => message.role !== 'system')
  // OpenAI-compatible gateways are inconsistent about accepting more than one
  // system message. Keep every frozen template instruction and the Harness hard
  // constraint, but send them as one provider-portable leading envelope. The
  // merged request is what renderedPromptHash and the Context Gateway transcript
  // bind, so durable evidence still describes the exact bytes sent to the model.
  const systemEnvelope = [...systemMessages.map(message => message.content), hardSystem]
    .join('\n\n')
  const messages: ChatMessage[] = [
    { role: 'system', content: systemEnvelope },
    ...otherMessages,
    { role: 'user', content: translatePromptExecutionText(locale, 'authorRequest', { instruction: authorInstruction }) },
    ...additional.map(content => ({ role: 'user' as const, content })),
  ]
  const effectiveTemperature = options.temperature ?? rendered.modelOverride?.temperature
  const effectiveMaxTokens = options.maxTokens ?? rendered.modelOverride?.maxTokens
  const evidence = await captureRenderedPromptExecutionEvidenceV1({ options, messages, effectiveTemperature, effectiveMaxTokens })
  return {
    messages,
    evidence,
    generationOverrides: {
      ...(effectiveTemperature === undefined ? {} : { temperature: effectiveTemperature }),
      ...(effectiveMaxTokens === undefined ? {} : { maxTokens: effectiveMaxTokens }),
    },
  }
}

export function parsePromptExecutionEvidenceV1(value: unknown): PromptExecutionEvidenceV1 {
  if (!isRecord(value)) fail(new SfProjectCopyText("/source_61759b8e3c82dacebfc83e11",'evidence 必须是对象'))
  const keys = [
    'version', 'moduleKey', 'templateId', 'templateName', 'templateScope', 'templateUpdatedAt',
    'templateHash', 'parameterValuesHash', 'overridesHash', 'renderedPromptHash',
    'effectiveTemperature', 'effectiveMaxTokens',
  ]
  if (Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) {
    fail(new SfProjectCopyText("/source_b99c2f7f0602bf4fde777817",'evidence 字段不符合严格契约'))
  }
  const moduleKey = normalizeModuleKey(value.moduleKey)
  const templateId = value.templateId === null
    ? null
    : Number.isInteger(value.templateId) && Number(value.templateId) > 0
      ? Number(value.templateId)
      : fail(new SfProjectCopyText("/source_f6cfabd3e3f65b1dce0ce14d",'evidence.templateId 无效'))
  if (value.templateScope !== 'system' && value.templateScope !== 'user') fail(new SfProjectCopyText("/source_ecda59badccf385bf05abb29",'evidence.templateScope 无效'))
  if (![value.templateHash, value.parameterValuesHash, value.overridesHash, value.renderedPromptHash].every(isHash)) {
    fail(new SfProjectCopyText("/source_4c7d7c71e9ca5dec29566d36",'evidence hash 无效'))
  }
  const temperature = value.effectiveTemperature === null
    ? null
    : assertFiniteNumber(value.effectiveTemperature, 'evidence.effectiveTemperature', 0, 2)!
  const maxTokens = value.effectiveMaxTokens === null
    ? null
    : assertFiniteNumber(value.effectiveMaxTokens, 'evidence.effectiveMaxTokens', 1, Infinity)!
  return {
    version: 1,
    moduleKey,
    templateId,
    templateName: assertString(value.templateName, 'evidence.templateName', 500),
    templateScope: value.templateScope,
    templateUpdatedAt: assertFiniteNumber(value.templateUpdatedAt, 'evidence.templateUpdatedAt', 0, Number.MAX_SAFE_INTEGER)!,
    templateHash: value.templateHash as string,
    parameterValuesHash: value.parameterValuesHash as string,
    overridesHash: value.overridesHash as string,
    renderedPromptHash: value.renderedPromptHash as string,
    effectiveTemperature: temperature,
    effectiveMaxTokens: maxTokens,
  }
}

export function assertPromptEvidenceMatchesOptionsV1(
  evidence: PromptExecutionEvidenceV1,
  options: PromptExecutionOptionsV1,
): void {
  if (
    evidence.moduleKey !== options.moduleKey
    || evidence.templateId !== options.template.id
    || evidence.templateName !== options.template.name
    || evidence.templateScope !== options.template.scope
    || evidence.templateUpdatedAt !== options.template.updatedAt
    || evidence.templateHash !== options.templateHash
    || evidence.parameterValuesHash !== options.parameterValuesHash
    || evidence.overridesHash !== options.overridesHash
  ) fail(new SfProjectCopyText("/source_e1437cd1f18f403185f1c066",'候选 evidence 与冻结 options 不一致'))
}

export function promptExecutionRequestForModuleV1(
  moduleKey: GovernedPromptModuleKeyV1,
): PromptExecutionRequestV1 {
  return { version: 1, moduleKey }
}
