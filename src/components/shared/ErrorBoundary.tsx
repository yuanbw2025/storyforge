import { useTranslation } from '../../i18n'
import { preserveProjectUiMessage, projectUiMessageText } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { Component, type ReactNode, type ErrorInfo } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { recordRuntimeDiagnosticError } from '../../lib/diagnostics/runtime-errors'
import FailureFeedbackPanel from './FailureFeedbackPanel'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { isModuleLoadFailureV1 as isModuleLoadFailure } from '../../lib/module-load-recovery'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  recovering: boolean
  recoveryError: boolean
}

function ErrorDetail({ error }: { error: Error }) {
  const { lang } = useTranslation()
  return <>{projectUiMessageText(preserveProjectUiMessage(error, error.message), lang)}</>
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null, recovering: false, recoveryError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, recovering: false, recoveryError: false }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    recordRuntimeDiagnosticError(error, 'react')
    console.error('[StoryForge ErrorBoundary]', error, errorInfo)
  }

  handleReset = async () => {
    if (this.state.recovering) return
    if (isModuleLoadFailure(this.state.error)) {
      // React.lazy retains a rejected import. Resetting only this boundary
      // cannot retry it; an explicit reload also resets the browser module map.
      this.setState({ recovering: true, recoveryError: false })
      try {
        await flushPendingEditsV1()
        window.location.reload()
      } catch {
        this.setState({ recovering: false, recoveryError: true })
      }
      return
    }
    this.setState({ hasError: false, error: null, recovering: false, recoveryError: false })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback

      return (
        <div className="flex flex-col items-center justify-center min-h-[300px] p-8 text-center">
          <AlertTriangle className="w-12 h-12 text-warning mb-4" />
          <h2 className="text-lg font-bold text-text-primary mb-2"><SfProjectMessage id="/source_a72a4f64227117d2eaf3c6a9" /></h2>
          <p className="text-sm text-text-muted mb-4 max-w-md">
            {this.state.error?.message ? <ErrorDetail error={this.state.error} /> : <SfProjectMessage2 id="/source_7b35ec077f6a2af8bd31e4a9" />}
          </p>
          {isModuleLoadFailure(this.state.error) && <p className="text-xs text-text-muted mb-4 max-w-md"><SfProjectMessage id="/source_1e8ce3397ca5d93797dda683" /></p>}
          {this.state.recoveryError && <p role="alert" className="text-sm text-error mb-4"><SfProjectMessage id="/source_23db63004fd4ae3ea50479af" /></p>}
          <button
            data-diagnostic-action="retry" onClick={() => void this.handleReset()}
            disabled={this.state.recovering}
            className="flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-lg text-sm hover:bg-accent-hover transition-colors"
          >
            <RefreshCw className="w-4 h-4" /> {this.state.recovering ? <SfProjectMessage2 id="/source_dfd3d78c97935b5fb71801e6" /> : <SfProjectMessage3 id="/source_7289463a8bb3a4474c4451af" />}
          </button>
          <FailureFeedbackPanel />
        </div>
      )
    }

    return this.props.children
  }
}
