import { projectCapabilityIssueTextV1 } from '../../i18n/capability-readiness-copy'
import { useTranslation } from '../../i18n'
import { textOpenWorldPlayerIssueFieldTextV1 } from '../../i18n/open-world-player-errors.generated'
import type { ReactNode } from 'react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useId } from 'react'
import { AlertTriangle, RefreshCcw, ShieldAlert, Sparkles } from 'lucide-react'
import type { TextOpenWorldPlayerIssueV1 } from '../../lib/open-world/player-resilience'

export interface TextOpenWorldPlayerStateNoticeProps {
  issue: TextOpenWorldPlayerIssueV1
  compact?: boolean
  primaryLabel?: ReactNode
  onPrimary?(): void
  secondaryLabel?: ReactNode
  onSecondary?(): void
}

export default function TextOpenWorldPlayerStateNotice(
  props: TextOpenWorldPlayerStateNoticeProps,
) {
  const { lang } = useTranslation()
  const titleId = useId()
  const Icon = props.issue.state === 'blocking-error'
    ? ShieldAlert
    : props.issue.state === 'degraded' ? Sparkles : AlertTriangle
  return <section
    className={`open-world-player-state-notice${props.compact ? ' is-compact' : ''}`}
    data-testid="text-open-world-player-state-notice"
    data-player-state={props.issue.state}
    data-diagnostic-code={props.issue.code}
    role={props.issue.state === 'degraded' ? 'status' : 'alert'}
    aria-labelledby={titleId}
  >
    <Icon aria-hidden="true" />
    <div>
      <strong id={titleId}>{textOpenWorldPlayerIssueFieldTextV1(lang, props.issue, 'title')}</strong>
      <p>{textOpenWorldPlayerIssueFieldTextV1(lang, props.issue, 'message')}</p>
      <small><SfProjectMessage id="/source_72922c6cb8a03961f785b174" params={{p0: (projectCapabilityIssueTextV1(lang, textOpenWorldPlayerIssueFieldTextV1(lang, props.issue, 'guidance'))), p1: (props.issue.code)}} /></small>
      {(props.onPrimary || props.onSecondary) && <span className="open-world-player-state-actions">
        {props.onPrimary && <button type="button" onClick={props.onPrimary}>
          <RefreshCcw aria-hidden="true" />{props.primaryLabel ?? <SfProjectMessage2 id="/source_710b1958f2ab42a69a3bb3cd" />}
        </button>}
        {props.onSecondary && <button type="button" onClick={props.onSecondary}>
          {props.secondaryLabel ?? <SfProjectMessage2 id="/source_596a53ed74d56c17902b752a" />}
        </button>}
      </span>}
    </div>
  </section>
}
