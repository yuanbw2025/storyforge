import { useTranslation as useNotificationLanguage } from "../../i18n"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { Sparkles } from 'lucide-react'
import type { TextOpenWorldFeedbackReceiptV1 } from '../../lib/types'
import type { TextOpenWorldRuntimeExpressionPresentationV1 } from '../../lib/open-world/runtime-expression'
import type { TextOpenWorldRuntimeAIFailureV1 } from '../../lib/open-world/runtime-ai-error'
import TextOpenWorldRuntimeAIFailureNotice from './TextOpenWorldRuntimeAIFailureNotice'
import { projectTextOpenWorldPlayerFeedbackV1, type TextOpenWorldPlayerNotificationV1 } from '../../lib/open-world/player-notifications'



export interface TextOpenWorldResultExpressionPanelProps {
  feedback: TextOpenWorldFeedbackReceiptV1 | null
  notifications?: readonly TextOpenWorldPlayerNotificationV1[]
  presentation: TextOpenWorldRuntimeExpressionPresentationV1 | null
  busy: boolean
  /** String is accepted only for restored/legacy callers and is never rendered verbatim. */
  issue: TextOpenWorldRuntimeAIFailureV1 | string | null
  onGenerate(): void
}

export default function TextOpenWorldResultExpressionPanel(
  props: TextOpenWorldResultExpressionPanelProps,
) {
  const notificationLocale = useNotificationLanguage().lang

 const sfDisplayCopy=useSfDisplayCopy()
const KIND_LABELS: Record<TextOpenWorldRuntimeExpressionPresentationV1['kind'], string> = {
  scene: sfDisplayCopy.text("/source_0f03d205b94f59ddeca0a4e4"),
  combat: sfDisplayCopy.text("/source_88d640b9b12e87c5c69556c7"),
  quest: sfDisplayCopy.text("/source_40759665c9a16db6c24c913a"),
  system: sfDisplayCopy.text("/source_62e73f5396f4511b4577bf4f"),
}

  const terminal = props.feedback?.phase === 'terminal'
    && props.feedback.outcomeCommitted
    && props.feedback.commandId
    ? props.feedback
    : null
  if (!terminal) return null
  const feedbackPresentation = projectTextOpenWorldPlayerFeedbackV1(terminal, props.notifications ?? [], notificationLocale)
  const presentation = props.presentation?.receiptHash === terminal.receiptHash
    && props.presentation.commandId === terminal.commandId
    ? props.presentation
    : null
  const governedFailure = props.issue && typeof props.issue !== 'string' ? props.issue : null
  return <section
    className="open-world-runtime-expression"
    data-testid="text-open-world-runtime-expression"
    data-expression-state={props.busy ? 'generating' : presentation ? 'generated' : props.issue ? 'fallback' : 'ready'}
    aria-busy={props.busy || undefined}
  >
    <header>
      <span><Sparkles aria-hidden="true" /><strong><SfProjectMessage id="/source_23f700e811fa774067e83e3c" /></strong></span>
      <small><SfProjectMessage id="/source_90a5d241ad2106db82475284" /></small>
    </header>
    {presentation ? <>
      <div className="open-world-runtime-expression-copy">
        <small><SfProjectMessage id="/source_267286cb018e8aa267eae5b7" params={{p0: (KIND_LABELS[presentation.kind])}} /></small>
        <p>{presentation.text}</p>
      </div>
      <small className="open-world-runtime-expression-evidence"><SfProjectMessage id="/source_92133a3a10df0cbb5680d2af" params={{p0: (presentation.evidenceEventSequences.map(sequence => `#${sequence}`).join('、'))}} /></small>
    </> : <>
      <p><SfProjectMessage id="/source_e124d1b9988cd4535f7fd029" params={{p0: (feedbackPresentation.headline)}} /></p>
      {governedFailure ? <TextOpenWorldRuntimeAIFailureNotice
        failure={governedFailure}
        busy={props.busy}
        retryLabel={sfDisplayCopy.text("/source_58e8408bcf09b02e9aa091ca")}
        onRetry={props.onGenerate}
      /> : props.issue ? <>
        <p role="status" className="open-world-runtime-expression-issue">
          <SfProjectMessage id="/source_6d3c161a73f4b4755deecf73" /></p>
        <button type="button" disabled={props.busy} onClick={props.onGenerate}><SfProjectMessage id="/source_1e788b25244b1702f9e0ad09" params={{p0: (<Sparkles aria-hidden="true" />)}} /></button>
      </> : <button type="button" disabled={props.busy} onClick={props.onGenerate}>
          <Sparkles aria-hidden="true" />
          {props.busy ? <SfProjectMessage2 id="/source_4b4bb478c4cc2f85e5c146b7" /> : <SfProjectMessage2 id="/source_6f5bec117a8c2f3085694448" />}
        </button>}
    </>}
  </section>
}
