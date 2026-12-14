import {useTranslation} from '../../i18n'
import {chatConsultationLabels} from '../../i18n/chat-consultation'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useEffect, useState} from 'react'
import {liveQuery} from 'dexie'
import type {WorkspaceScope} from '../../lib/types'
import {readProductProductionDetailsV1} from '../../lib/product-production/service'
import {parseProductProductionBriefV3} from '../../lib/product-production/contracts'
import {parseProductProductionSourcePlanV1} from '../../lib/product-production/source-contracts'
import {readChatConsultationProductionEvidenceV1, type ChatConsultationProductionEvidenceV1} from '../../lib/character-interaction/consultation-harness'

/** Author-only inspection of the saved production, never current draft provenance inferred as frozen evidence. */
export default function ConsultationEvidence({scope, productionId}: {scope: WorkspaceScope; productionId: number}) {
  const sfProjectCopy = useSfProjectCopy()
  const { lang } = useTranslation()
  const labels = chatConsultationLabels(lang)

  const [result, setResult] = useState<{total: number; rows: ChatConsultationProductionEvidenceV1[]} | null>(null)
  const [error, setError] = useSfProjectMessageState('')
  useEffect(() => {
    setResult(null); setError('')
    const subscription = liveQuery(async () => {
      const details = await readProductProductionDetailsV1(scope, productionId, ['character-interaction'])
      if (!details.brief) return null
      const brief = parseProductProductionBriefV3(details.brief.briefJson), source = await parseProductProductionSourcePlanV1(details.brief)
      return {total: source.consultationContextManifests.length, rows: await readChatConsultationProductionEvidenceV1(scope, brief, source.consultationContextManifests)}
    }).subscribe({next: setResult, error: cause => setError(preserveSfProjectMessage(cause, String(cause), "string"))})
    return () => subscription.unsubscribe()
  }, [scope, productionId, setError])
  if (!result && !error) return null
  return <section className="lf-paper space-y-3" aria-label={sfProjectCopy.text("/source_81a5816b4204e78b303e584f")}>
    <h3><SfProjectMessage id="/source_81a5816b4204e78b303e584f" /></h3>
    {error ? <p role="alert"><SfProjectMessage id="/source_ebb026762e2b28951a93dcb9" params={{p0: (error)}} /></p> : <>
      <p>{result!.total ? <SfProjectMessage2 id="/source_1ffbafc5d0a360d9639ca2aa" params={{p0: (`${(result!.total)}`)}} /> : <SfProjectMessage2 id="/source_041d257fb7a7c4e0d7b97f57" />}</p>
      {result!.rows.length < result!.total && <p><SfProjectMessage id="/source_8d79705fab249c1f84583fa3" /></p>}
      {result!.rows.map(row => <details key={row.pointer.manifestHash}>
        <summary>{row.changes.map(change => labels.fields[change.field]).join(labels.listSeparator)}</summary>
        {!row.hasSelectedSources && <p><SfProjectMessage id="/source_8f44221466ceb398f3af217d" /></p>}
        {row.changes.map(change => <article key={change.field} className="my-3 space-y-2">
          <strong>{labels.fields[change.field]}</strong><p className="whitespace-pre-wrap break-words">{change.value}</p>
          <p>{change.basis === 'source' ? <SfProjectMessage2 id="/source_3cc422551087f058ac3613ed" /> : <SfProjectMessage2 id="/source_3cbac50a8f91ba57aea99a3f" />}{labels.labelSeparator}{change.reason}</p>
          {change.evidence.map((citation, index) => <blockquote key={index} className="whitespace-pre-wrap break-words border-l-2 border-border pl-3">{citation.quote}</blockquote>)}
        </article>)}
      </details>)}
      <p><SfProjectMessage id="/source_8cdae59bafccab1d8cada73b" /></p>
    </>}
  </section>
}
