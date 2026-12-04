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
  return <aside
    className="open-world-runtime-ai-failure"
    role="status"
    data-testid="text-open-world-runtime-ai-failure"
    data-failure-kind={props.failure.kind}
  >
    <header><AlertTriangle aria-hidden="true" /><strong>{props.failure.message}</strong></header>
    <p>{props.failure.recovery}</p>
    {props.failure.possibleCharge && <small>
      <SfProjectMessage id="/source_ce4611f8bee3c420018f22f9" /></small>}
    {props.failure.unknownResult && <small>
      <SfProjectMessage id="/source_0938a13dcf24e04cb65352bc" /></small>}
    {props.failure.retryable && props.onRetry && <button
      type="button"
      disabled={props.busy}
      onClick={props.onRetry}
    >
      <RefreshCcw aria-hidden="true" />{props.busy ? '正在重试…' : props.retryLabel ?? '明确重试一次'}
    </button>}
  </aside>
}
