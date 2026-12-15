import { Fragment } from 'react'
import { useTranslation } from '../../i18n'
import { masterUITranslator } from '../../i18n/master-ui'
import { CANDIDATE_BODY_PARAMETER, type masterMessageViewV1 } from '../../i18n/master-message-presentation'
import MasterFailure from './MasterFailure'

/** Only a validated owned-message projection supplies parameter chunks.
 * Original model summaries and diagnostics are exact leaves, never a blanket
 * exemption for the surrounding system message. */
export default function MasterMessageText({ view }: { view: ReturnType<typeof masterMessageViewV1> }) {
  const { lang } = useTranslation(), t = masterUITranslator(lang)
  if (view.diagnostic !== undefined) return <MasterFailure cause={view.diagnostic} message={view.body} />
  if (!view.chunks) return <p data-i18n-stored-agent-event={view.original ? 'unclassified' : undefined} className="whitespace-pre-wrap break-words">{view.body}</p>
  return <div className="whitespace-pre-wrap break-words">{view.chunks.map((chunk, index) => <Fragment key={index}>
    {index > 0 ? ' ' : ''}{chunk.map((part, at) => part.kind === 'parameter' && part.name === 'diagnostic'
      ? <details key={at}><summary>{t('systemOriginalDiagnostic')}</summary><pre className="whitespace-pre-wrap break-words" data-i18n-original-diagnostic="master-event">{part.text}</pre></details>
      : part.kind === 'parameter' && part.name === CANDIDATE_BODY_PARAMETER ? <span key={at} data-i18n-original-content="candidate-body">{part.text}</span>
      : part.kind === 'parameter' && part.name === 'summary' ? <span key={at} data-i18n-original-content="model-plan-summary">{part.text}</span> : part.text)}
  </Fragment>)}</div>
}
