import type { LangCode } from './catalog'
import { ProjectCopyFragment } from './project-copy-value'
import { readProjectCopyDiagnosticTransferV1 } from './project-copy-transfer'

/** Keep the existing response text for older clients. Only the fragment
 * behind that exact public message may supply optional rendering data. */
export function serviceMessageFields(diagnostic: unknown, message = String(diagnostic)) {
  if (diagnostic instanceof ProjectCopyFragment && diagnostic.original === message) {
    const node = diagnostic.toTransferV1()
    if (node) return { message, messageCopy: { version: 1, message: node } }
  }
  return { message }
}

class ServiceMessage extends ProjectCopyFragment {
  constructor(private readonly detail: ProjectCopyFragment) { super(detail.original) }
  formatNative(locale: LangCode) {
    // A newer service may know a message the installed client does not.
    try { return this.detail.formatNative(locale) } catch { return this.original }
  }
}

export function readServiceMessage(body: Record<string, unknown>, fallback: string | ProjectCopyFragment) {
  if (typeof body.message !== 'string') return fallback
  if (body.messageCopy == null) return body.message
  try { return new ServiceMessage(readProjectCopyDiagnosticTransferV1(body.messageCopy, body.message)) }
  catch { return body.message }
}
