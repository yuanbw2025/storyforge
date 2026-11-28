import { useTranslation } from '../../i18n'
import { displayWorldGroup, worldGroupIssueText, worldGroupOriginalDiagnostic, type WorldGroupIssue } from '../../i18n/world-group'

/** Finite primary text follows the UI; unrecognized diagnostics remain explicit originals. */
export default function WorldGroupIssueMessage({ issue, prefix }: {
  issue: WorldGroupIssue
  prefix?: 'operationPrefix' | 'saveRefused'
}) {
  const { lang } = useTranslation()
  const message = worldGroupIssueText(lang, issue), diagnostic = worldGroupOriginalDiagnostic(issue)
  return <>
    <span>{prefix ? displayWorldGroup(lang, prefix, { message }) : message}</span>
    {diagnostic !== undefined && <details className="mt-2 text-xs text-text-muted">
      <summary className="cursor-pointer">{displayWorldGroup(lang, 'originalDiagnostic')}</summary>
      <pre className="mt-1 whitespace-pre-wrap break-words" data-i18n-origin="original-diagnostic">{diagnostic}</pre>
    </details>}
  </>
}
