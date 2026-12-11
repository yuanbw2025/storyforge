import { useTranslation } from '../../i18n'
import { textOpenWorldRuntimeFailureFieldTextV1 } from '../../i18n/open-world-player-errors.generated'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { AlertTriangle, RefreshCcw } from 'lucide-react'
import type { TextOpenWorldRuntimeAIFailureV1 } from '../../lib/open-world/runtime-ai-error'

export interface TextOpenWorldRuntimeAIFailureNoticeProps {
  failure: TextOpenWorldRuntimeAIFailureV1
  busy?: boolean
  retryLabel?: string
  onRetry?(): void
}

export default function TextOpenWorldRuntimeAIFailureNotice(
  props: TextOpenWorldRuntimeAIFailureNoticeProps,
) {
  const { lang } = useTranslation()
  return <aside
    className="open-world-runtime-ai-failure"
    role="status"
    data-testid="text-open-world-runtime-ai-failure"
    data-failure-kind={props.failure.kind}
  >
    <header><AlertTriangle aria-hidden="true" /><strong>{textOpenWorldRuntimeFailureFieldTextV1(lang, props.failure, 'message')}</strong></header>
    <p>{textOpenWorldRuntimeFailureFieldTextV1(lang, props.failure, 'recovery')}</p>
    {props.failure.possibleCharge && <small>
      <SfProjectMessage id="/source_ce4611f8bee3c420018f22f9" /></small>}
    {props.failure.unknownResult && <small>
      <SfProjectMessage id="/source_0938a13dcf24e04cb65352bc" /></small>}
    {props.failure.retryable && props.onRetry && <button
      type="button"
      disabled={props.busy}
      onClick={props.onRetry}
    >
      <RefreshCcw aria-hidden="true" />{props.busy ? <SfProjectMessage2 id="/source_dfd1bea66a52f491bc5dc787" /> : props.retryLabel ?? <SfProjectMessage2 id="/source_d48315c5d93f39dae95901cf" />}
    </button>}
  </aside>
}
