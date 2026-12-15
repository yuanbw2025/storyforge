import { tableDisplay } from '../../i18n/ttrpg-table-view'
import { useTranslation } from '../../i18n'
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect,useRef,useState } from 'react'
import { readTtrpgOpenTablePrivateChoicesV1,prepareTtrpgOpenTablePrivateChoiceV1,discloseTtrpgOpenTablePrivateChoiceV1,type TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'
type Review = Awaited<ReturnType<typeof prepareTtrpgOpenTablePrivateChoiceV1>>
export default function TtrpgOpenPrivateChoicePanel(props: {
  input: TtrpgOpenTableInputV1; operationKey: string; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void>
}) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [accepted,setAccepted] = useState(false),[choices,setChoices] = useState<Awaited<ReturnType<typeof readTtrpgOpenTablePrivateChoicesV1>> | null>(null),[review,setReview] = useState<Review | null>(null)
  const live = useRef(true),generation = useRef(0),{ sessionId,viewerKey,scope } = props.input
  useEffect(() => { live.current = true;generation.current += 1;setAccepted(false);setChoices(null);setReview(null);return () => { live.current = false;generation.current += 1 } },[sessionId,viewerKey,scope.projectId,scope.worldId,scope.workId,props.operationKey,props.sequence])
  const read = async () => {
    const token = generation.current
    await props.perform(async () => { const value = await readTtrpgOpenTablePrivateChoicesV1(props.input);if (live.current && token === generation.current) setChoices(value) })
  }
  return <section className="sf-open-table-card" aria-label={sfProjectCopy.text("/source_a2397b30fec690360ebb0dce")}><h3><SfProjectMessage id="/source_7e2249273ebe14f5896e6c28" /></h3>
    <p><SfProjectMessage id="/source_3859eeb52fd6d8abb95268ef" /></p>
    {!choices && <><label><SfProjectMessage id="/source_7b70e8bd03feda915491e03b" params={{p0: (<input type="checkbox" checked={accepted} disabled={props.busy} onChange={e => setAccepted(e.target.checked)} />)}} /></label><button disabled={props.busy || !accepted} onClick={() => void read()}><SfProjectMessage id="/source_778dcba52ab2672d3f7dba99" /></button></>}
    {choices?.length === 0 && <p><SfProjectMessage id="/source_91c005f5835ca17f96f8a06f" /></p>}
    {choices?.map(c => <div key={`${c.kind}:${c.templateKey}`}>{c.disclosed ? <p><SfProjectMessage id="/source_69d043b0fa2e8217e6cbdb2e" /></p> : <button disabled={props.busy} onClick={() => void props.perform(async () => {
      const token = generation.current,value = await prepareTtrpgOpenTablePrivateChoiceV1({ ...props.input,...c })
      if (live.current && token === generation.current) setReview(value)
    })}><SfProjectMessage id="/source_0f562f5100f613a882dd3bdb" /></button>}</div>)}
    {review && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_738829a514506b8a0cc59d0c" params={{p0: (tableDisplay(review, lang).actorName)}} /></legend>{review.alternatives.map(a => <div key={a.alternativeKey}><p>{a.title}</p>{a.lines.map((s,i) => <p key={i}>{s}</p>)}</div>)}
      <p><SfProjectMessage id="/source_5a99f01d819283fe5e5fc5b0" /></p>
      <button onClick={() => void props.perform(async () => { await discloseTtrpgOpenTablePrivateChoiceV1({ ...props.input,operationKey: props.operationKey,kind: review.kind,templateKey: review.templateKey,reviewHash: review.reviewHash });setReview(null) })}><SfProjectMessage id="/source_9f3b7c5431532ca1700cc428" /></button>
    </fieldset>}
  </section>
}
