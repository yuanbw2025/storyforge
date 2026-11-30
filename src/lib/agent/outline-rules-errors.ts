import source from '../../i18n/domains/outline-rules-copilot-errors/zh-CN.json'
import { formatMessage } from '../../i18n/message-contract.mjs'
import { parseStructuredOutputV1, StructuredOutputPipelineErrorV1, type StructuredOutputContractV1 } from './structured-output-pipeline'
import type { GenerationGateIssue } from '../generation/generation-node'
import type { MessageParams } from '../../i18n/types'

export type OutlineCopilotErrorKeyV1 = Exclude<keyof typeof source, `label_${string}` | 'fieldSeparator' | 'issueSeparator'>
export type OutlineCopilotLabelKeyV1 = { [Key in keyof typeof source]: Key extends `label_${infer Label}` ? Label : never }[keyof typeof source]
export interface OutlineCopilotLabelV1 { key: OutlineCopilotLabelKeyV1; values: Readonly<Record<string, string | number>>; path: string }
export type OutlineCopilotLabelInputV1 = string | OutlineCopilotLabelV1
export interface OutlineCopilotErrorParamsV1 {
  label?: OutlineCopilotLabelInputV1; fields?: readonly string[]; names?: readonly string[]
  min?: number; max?: number; id?: number; field?: string; expected?: string; actual?: string
}
export function outlineCopilotLabelV1(key: OutlineCopilotLabelKeyV1, values: Readonly<Record<string, string | number>> = {}, path = ''): OutlineCopilotLabelV1 {
  return { key, values, path }
}
export function outlineCopilotPathV1(label: OutlineCopilotLabelInputV1, path: string): OutlineCopilotLabelInputV1 {
  return typeof label === 'string' ? label + path : { ...label, path: label.path + path }
}
export function outlineCopilotMessageParamsV1(params: OutlineCopilotErrorParamsV1, text: (key: keyof typeof source, values?: MessageParams) => string): MessageParams {
  const { label, fields, names, ...scalars } = params
  return { ...scalars,
    ...(label === undefined ? {} : { label: typeof label === 'string' ? label : text(`label_${label.key}`, label.values) + label.path }),
    ...(fields ? { fields: fields.join(text('fieldSeparator')) } : {}),
    ...(names ? { names: names.join(text('fieldSeparator')) } : {}),
  }
}
export class OutlineRulesCopilotErrorV1 extends Error {
  declare readonly key: OutlineCopilotErrorKeyV1
  declare readonly params: OutlineCopilotErrorParamsV1
  declare readonly diagnostic: unknown
  constructor(key: OutlineCopilotErrorKeyV1, params: OutlineCopilotErrorParamsV1 = {}, diagnostic?: unknown) {
    const snapshot: OutlineCopilotErrorParamsV1 = Object.freeze({ ...params,
      ...(params.label && typeof params.label !== 'string' ? { label: Object.freeze({ ...params.label, values: Object.freeze({ ...params.label.values }) }) } : {}),
      ...(params.fields ? { fields: Object.freeze([...params.fields]) } : {}),
      ...(params.names ? { names: Object.freeze([...params.names]) } : {}),
    })
    const legacyParams = outlineCopilotMessageParamsV1(snapshot, (id, values) => formatMessage('zh-CN', id, source[id], values))
    // The old diagnostic API interpolated protocol bounds directly. Keep its
    // ungrouped digits; native presentation may format quantities by locale.
    super(formatMessage('zh-CN', key, source[key], Object.fromEntries(Object.entries(legacyParams).map(([name, value]) => [name, typeof value === 'number' ? String(value) : value]))))
    Object.defineProperties(this, { key: { value: key }, params: { value: snapshot }, diagnostic: { value: diagnostic } })
  }
}
export function outlineCopilotInputErrorV1(message?: string): OutlineRulesCopilotErrorV1 {
  const error = new OutlineRulesCopilotErrorV1('drivenNoInput', {}, message || undefined)
  if (message) error.message = message
  return error
}

// Ephemeral presentation identities do not enter portable evidence, hashes or
// saved contracts. The original pipeline remains the only parser/evidence owner.
const structuredCauses = new WeakMap<StructuredOutputPipelineErrorV1, unknown>()
function rootFailureIdentity(error: StructuredOutputPipelineErrorV1): OutlineRulesCopilotErrorV1 | undefined {
  const issue = error.evidence.issues[0], schema = error.evidence.schemaId
  if (!issue) return undefined
  const kinds = { 'structured-output-empty': 'structuredEmpty', 'structured-output-ambiguous-root': 'structuredAmbiguous', 'structured-output-invalid-json': 'structuredJson' } as const
  if (Object.prototype.hasOwnProperty.call(kinds, issue.code)) return new OutlineRulesCopilotErrorV1(kinds[issue.code as keyof typeof kinds])
  if (issue.code === 'structured-output-root-mismatch') return new OutlineRulesCopilotErrorV1(error.evidence.contractShape.root === 'array' ? 'structuredArray' : 'structuredObject')
  if (issue.code === 'structured-output-unknown-field') {
    if (schema === 'creative-rules-candidate.v1') return new OutlineRulesCopilotErrorV1('rulesFields')
    if (schema === 'character-revision-plan.v1') return new OutlineRulesCopilotErrorV1('revisionUnknownRoot')
    if (schema === 'character-revision-candidate.v1') return new OutlineRulesCopilotErrorV1('revisionPersistentUnknown')
  }
  if (issue.code === 'structured-output-missing-field' && issue.path.startsWith('$.')) return schema === 'creative-rules-candidate.v1'
    ? new OutlineRulesCopilotErrorV1('rulesFields') : new OutlineRulesCopilotErrorV1('structuredMissing', { field: issue.path.slice(2) })
  return undefined
}
export function parseOutlineRulesStructuredOutputV1<T>(input: { raw: string; contract: StructuredOutputContractV1; parse: (value: unknown) => T }): T {
  let cause: unknown
  try {
    return parseStructuredOutputV1({ ...input, parse: value => {
      try { return input.parse(value) } catch (error) { cause = error; throw error }
    } })
  } catch (error) {
    if (error instanceof StructuredOutputPipelineErrorV1 && cause !== error) {
      const identity = cause ?? rootFailureIdentity(error)
      if (identity !== undefined) structuredCauses.set(error, identity)
    }
    throw error
  }
}
export function outlineCopilotStructuredCauseV1(error: StructuredOutputPipelineErrorV1): unknown { return structuredCauses.get(error) }

const gateCauses = new WeakMap<GenerationGateIssue, Error>()
export function outlineCopilotGateCauseV1(issue: GenerationGateIssue): Error | undefined { return gateCauses.get(issue) }
export function outlineCopilotGateIssueV1(code: string, cause: Error): GenerationGateIssue {
  const issue = { code, message: cause.message }; gateCauses.set(issue, cause); return issue
}
export class OutlineRulesCopilotGateErrorV1 extends Error {
  declare readonly causes: readonly Error[]
  constructor(issues: readonly GenerationGateIssue[]) {
    super(issues.map(issue => issue.message).join(source.issueSeparator))
    Object.defineProperty(this, 'causes', { value: Object.freeze(issues.map(issue => gateCauses.get(issue) ?? new Error(issue.message))) })
  }
}
