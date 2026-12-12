import { ProjectCopyText as SfForwardedCopy2, captureProjectCopyParameter as sfForwardedParameter } from "../../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError, type ProjectCopyFragment } from '../../../i18n/project-copy-value'
import type { AgentRunNodeProducerTupleV1 } from '../../types/agent-run'

export class AgentRunSchemaError extends ProjectCopyDiagnosticError {
  readonly code: string
  readonly path: string

  constructor(code: string, path: string, message: string | ProjectCopyFragment) {
    super(message, `${path}: `)
    this.name = 'AgentRunSchemaError'
    this.code = code
    this.path = path
  }
}

export function failSchema(code: string, path: string, message: string | ProjectCopyFragment): never {
  throw new AgentRunSchemaError(code, path, message)
}

export function readRecord(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    failSchema('invalid_type', path, new SfForwardedCopy("/source_abde4d5b390c23f8b644249e",'必须是对象'))
  }
  return value as Record<string, unknown>
}

export function assertExactKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  required: readonly string[],
  path: string,
): void {
  const allowedSet = new Set(allowed)
  for (const key of Object.keys(value)) {
    if (!allowedSet.has(key)) failSchema('unknown_field', `${path}.${key}`, new SfForwardedCopy("/source_0b9b8cf05cc0aa912843b45b",'未知字段'))
  }
  for (const key of required) {
    if (!(key in value)) failSchema('missing_field', `${path}.${key}`, new SfForwardedCopy("/source_cad81bac403aefe4899ce4e6",'缺少必填字段'))
  }
}

export function readString(value: unknown, path: string, options: { max?: number } = {}): string {
  if (typeof value !== 'string' || !value.trim()) failSchema('invalid_value', path, new SfForwardedCopy("/source_ab4c035c52656d354bc6f7cf",'必须是非空字符串'))
  const result = value.trim()
  if (options.max != null && result.length > options.max) {
    failSchema('invalid_value', path, ((sfForwardedP0) => new SfForwardedCopy2("/source_307dd4ad3230cac62b86523d",`长度不得超过 ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfForwardedParameter(options.max)))
  }
  return result
}

export function readBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') failSchema('invalid_type', path, new SfForwardedCopy("/source_239ce754669c97c218de3317",'必须是布尔值'))
  return value
}

export function readInteger(
  value: unknown,
  path: string,
  options: { min?: number } = {},
): number {
  const min = options.min ?? 0
  if (!Number.isInteger(value) || (value as number) < min) {
    failSchema('invalid_value', path, ((sfForwardedP02) => new SfForwardedCopy2("/source_46b1950e9468b08fa9653013",`必须是大于等于 ${sfForwardedP02} 的整数`,{p0:sfForwardedP02}))(sfForwardedParameter(min)))
  }
  return value as number
}

export function readNonNegativeNumber(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    failSchema('invalid_value', path, new SfForwardedCopy("/source_8450715bcaf8c20f3b48222b",'必须是非负有限数字'))
  }
  return value
}

export function readEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    failSchema('invalid_value', path, ((sfForwardedP03) => new SfForwardedCopy2("/source_f7f58c0b1b93aad419974657",`必须是 ${sfForwardedP03} 之一`,{p0:sfForwardedP03}))(sfForwardedParameter(allowed.join('、'))))
  }
  return value as T
}

export function readArray(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) failSchema('invalid_type', path, new SfForwardedCopy("/source_e6588fea622ea941c1b0153a",'必须是数组'))
  return value
}

export function assertUnique(values: readonly string[], path: string): void {
  if (new Set(values).size !== values.length) failSchema('duplicate_value', path, new SfForwardedCopy("/source_7600d761fbb0689648d2c039",'不得包含重复值'))
}

export function readHash(value: unknown, path: string): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{64}$/.test(value)) {
    failSchema('invalid_hash', path, new SfForwardedCopy("/source_38645cfec507def47650bba5",'必须是 64 位小写 SHA-256'))
  }
  return value
}

/** Pure optional-row codec, shared by native creation/read and portable ledgers.
 * This reads operational scalars only; it does not parse a Node graph or grant authority. */
export function readAgentRunNodeProducerTupleV1(
  row: Record<string, unknown>,
  parentField = 'nodeRunId',
  portable = false,
): AgentRunNodeProducerTupleV1 | null {
  const nodeId = row.nodeProducerNodeId
  const variant = row.nodeProducerVariantIndex
  const attempt = row.nodeProducerAttempt
  const parent = row[parentField]
  if (nodeId === undefined && variant === undefined && attempt === undefined && parent == null) return null
  if (typeof nodeId !== 'string' || !nodeId.trim()
    || !Number.isSafeInteger(variant) || (variant as number) < 0 || (variant as number) > 7
    || attempt !== 1 || parent !== null && (!Number.isSafeInteger(parent) || (parent as number) < (portable ? 0 : 1))) {
    failSchema('node_producer_tuple', 'nodeProducer', new SfForwardedCopy("/source_cd04be5f5c5886b9d84219f1",'节点生产关联必须包含完整原节点、版本、attempt 和可空父定位'))
  }
  return { nodeRunId: parent as number | null, nodeProducerNodeId: nodeId,
    nodeProducerVariantIndex: variant as number, nodeProducerAttempt: 1 }
}
