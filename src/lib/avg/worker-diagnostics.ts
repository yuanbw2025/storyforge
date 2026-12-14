import { projectCopyDiagnosticTransferV1, readProjectCopyDiagnosticTransferV1 } from '../../i18n/project-copy-transfer'
import { ProjectCopyDiagnosticError, type ProjectCopyText } from '../../i18n/project-copy-value'

export interface AvgWorkerFailureV1 {
  message: string
  diagnostic?: NonNullable<ReturnType<typeof projectCopyDiagnosticTransferV1>>
}

/** Send the existing bounded diagnostic plus its formatting identity when the two agree. */
export function avgWorkerFailureV1(cause: unknown, fallback: ProjectCopyText): AvgWorkerFailureV1 {
  const error = cause instanceof Error && cause.message.trim() ? cause : new ProjectCopyDiagnosticError(fallback)
  const message = error.message.slice(0, 1000)
  const diagnostic = message === error.message ? projectCopyDiagnosticTransferV1(error) : undefined
  return diagnostic ? { message, diagnostic } : { message }
}

export function avgWorkerFailureKeys(value: unknown): string[] {
  return value && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'diagnostic')
    ? ['message', 'diagnostic'] : ['message']
}

/** Check optional metadata against the validated original. Never interpret an untagged string. */
export function parseAvgWorkerFailureV1(row: Record<string, unknown>, message: string, invalid: () => Error): AvgWorkerFailureV1 {
  if (!Object.prototype.hasOwnProperty.call(row, 'diagnostic')) return { message }
  try {
    const copy = readProjectCopyDiagnosticTransferV1(row.diagnostic, message)
    const transfer = copy.toTransferV1()
    if (transfer) return { message, diagnostic: { version: 1, message: transfer } }
  } catch { /* Treat inconsistent message metadata as a failed transfer. */ }
  throw invalid()
}

export function avgWorkerErrorV1(failure: AvgWorkerFailureV1): Error {
  return failure.diagnostic
    ? new ProjectCopyDiagnosticError(readProjectCopyDiagnosticTransferV1(failure.diagnostic, failure.message))
    : new Error(failure.message)
}
