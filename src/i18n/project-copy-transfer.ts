import { ProjectCopyText, projectCopyParts, projectCopyErrorMessage, type ProjectCopyFragment } from './project-copy-value.js'

/** Optional structured-clone metadata; no locale resources or author data
 * stores enter a worker. The original diagnostic remains a separate field. */
export function projectCopyDiagnosticTransferV1(error: unknown) {
  try {
    const message = projectCopyErrorMessage(error)?.toTransferV1()
    return message ? { version: 1 as const, message } : undefined
  } catch { return undefined }
}

export function readProjectCopyDiagnosticTransferV1(value: unknown, original: string): ProjectCopyFragment {
  const active = new Set<object>()
  const fail = (): never => { throw new Error('I18N_COPY_DIAGNOSTIC_TRANSFER_INVALID') }
  function object(input: unknown, keys: readonly string[]): Record<string, unknown> {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Reflect.ownKeys(input).length !== keys.length
      || keys.some(key => !Object.prototype.hasOwnProperty.call(input, key)) || active.has(input)) return fail()
    return input as Record<string, unknown>
  }
  function node(input: unknown): ProjectCopyFragment {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return fail()
    const kind = (input as { kind?: unknown }).kind
    const row = object(input, kind === 'text' ? ['kind', 'key', 'original', 'params'] : ['kind', 'values'])
    active.add(row)
    try {
      if (kind === 'text') {
        if (typeof row.key !== 'string' || !/^\/source_[a-f0-9]{24}$/.test(row.key) || typeof row.original !== 'string'
          || !row.params || typeof row.params !== 'object' || Array.isArray(row.params) || active.has(row.params)
          || Reflect.ownKeys(row.params).some(key => typeof key !== 'string')) return fail()
        active.add(row.params)
        const params = Object.fromEntries(Object.entries(row.params).map(([key, value]) => [key,
          typeof value === 'string' || typeof value === 'number' ? value : node(value)]))
        active.delete(row.params)
        return ProjectCopyText.fromTransferV1(row.key as `/source_${string}`, row.original, params)
      }
      if (kind !== 'parts' || !Array.isArray(row.values)) return fail()
      const values = row.values.map(value => typeof value === 'string' ? value : node(value))
      return projectCopyParts(values)
    } finally { active.delete(row) }
  }
  const envelope = object(value, ['version', 'message'])
  if (envelope.version !== 1) return fail()
  active.add(envelope)
  const message = node(envelope.message)
  if (String(message) !== original) return fail()
  return message
}
