import type { LangCode } from './catalog'
import type { ProjectCopyFragment } from './project-copy-value'

/** Preserve DOMException/AbortError behavior while the UI keeps a text key. */
export class ProjectCopyAbortError extends DOMException {
  declare private readonly copy: ProjectCopyFragment
  constructor(message: ProjectCopyFragment) {
    super(String(message), 'AbortError')
    Object.defineProperty(this, 'copy', { value: message })
  }
  projectCopyMessageV1(): ProjectCopyFragment { return this.copy }
  formatNative(locale: LangCode): string { return this.copy.formatNative(locale) }
}
