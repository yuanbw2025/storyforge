import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { captureProjectCopyParameter, type ProjectCopyFragment } from "../../i18n/project-copy-value"
export type ProductRuntimeJsonObjectV1 = Record<string, unknown>

export function stableProductRuntimeJsonV1(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableProductRuntimeJsonV1).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, child]) => child !== undefined)
      .sort(([left], [right]) => left.localeCompare(right))
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${stableProductRuntimeJsonV1(child)}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

export function isProductRuntimeJsonObjectV1(value: unknown): value is ProductRuntimeJsonObjectV1 {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function assertProductRuntimeIntegerV1(
  value: unknown,
  label: string | ProjectCopyFragment,
  minimum: number,
  maximum: number,
): number {
  if (!Number.isInteger(value) || Number(value) < minimum || Number(value) > maximum) {
    throw ((sfErrorP0, sfErrorP1, sfErrorP2) => new SfProjectCopyError("/source_75e72c09018edbff1b34e351", `${sfErrorP0} 必须是 ${sfErrorP1}..${sfErrorP2} 的整数。`, {p0: sfErrorP0, p1: sfErrorP1, p2: sfErrorP2}))(captureProjectCopyParameter(label), `${(minimum)}`, `${(maximum)}`)
  }
  return Number(value)
}
