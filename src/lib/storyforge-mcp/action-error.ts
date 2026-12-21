import { ProjectCopyDiagnosticError, type ProjectCopyFragment } from '../../i18n/project-copy-value'

export class McpActionError extends ProjectCopyDiagnosticError {
  constructor(readonly state: 'not_available' | 'conflict' | 'invalid_input', message: string | ProjectCopyFragment) {
    super(message)
  }
}
