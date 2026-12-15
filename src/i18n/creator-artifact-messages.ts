import type { LangCode } from './catalog'
import { ProjectCopyFragment, projectCopyErrorMessage } from './project-copy-value'

/** Presentation metadata belongs to the current read result. It never enters
 * the canonical DTO, snapshot hash, database, authored content or edit state. */
const titles = new WeakMap<object, ProjectCopyFragment>()
const diagnostics = new WeakMap<object, ProjectCopyFragment>()
const evidenceErrors = new WeakMap<object, ProjectCopyFragment>()
const authorityDiagnostics = new WeakMap<object, ProjectCopyFragment>()

export function attachCreatorTitleCopy<T extends { title: string }>(entity: T, message: ProjectCopyFragment | undefined): T {
  if (message && String(message) === entity.title) titles.set(entity, message)
  return entity
}

export function creatorEntityTitle(locale: LangCode, entity: { title: string }): string {
  const message = titles.get(entity)
  return message && String(message) === entity.title ? message.formatNative(locale) : entity.title
}

export function creatorDiagnosticRecord(code: string, message: string | ProjectCopyFragment): { code: string; message: string } {
  const record = { code, message: String(message) }
  if (message instanceof ProjectCopyFragment) diagnostics.set(record, message)
  return record
}

export function creatorDiagnosticMessage(locale: LangCode, diagnostic: { message: string }): string {
  const message = diagnostics.get(diagnostic)
  return message && String(message) === diagnostic.message ? message.formatNative(locale) : diagnostic.message
}

export function attachCreatorEvidenceError<T extends { error: string | null }>(evidence: T, cause: unknown): T {
  const message = projectCopyErrorMessage(cause)
  if (message && String(message) === evidence.error) evidenceErrors.set(evidence, message)
  return evidence
}

export function creatorEvidenceError(evidence: { error: string | null }): string | ProjectCopyFragment | null {
  const message = evidenceErrors.get(evidence)
  return message && String(message) === evidence.error ? message : evidence.error
}

export function creatorAuthorityRecord<const T extends { diagnostic: string | ProjectCopyFragment | null }>(value: T): Omit<T, 'diagnostic'> & { diagnostic: string | null } {
  const message = value.diagnostic
  const record = { ...value, diagnostic: message == null ? null : String(message) }
  if (message instanceof ProjectCopyFragment) authorityDiagnostics.set(record, message)
  return record
}

export function creatorAuthorityDiagnostic(value: { diagnostic: string | null } | undefined): string | ProjectCopyFragment | null {
  if (!value) return null
  const message = authorityDiagnostics.get(value)
  return message && String(message) === value.diagnostic ? message : value.diagnostic
}
