import { tableDisplay } from '../../i18n/ttrpg-table-view'
import { useTranslation } from '../../i18n'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback,useEffect,useRef,useState } from 'react'
import { readTtrpgOpenTableConversationV1,sendTtrpgOpenTableMessageV1,type TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
type Page = Awaited<ReturnType<typeof readTtrpgOpenTableConversationV1>>
export default function TtrpgOpenTableConversation(props: {
  input: TtrpgOpenTableInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void>;
}) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const [page,setPage] = useState<Page | null>(null),[error,setError] = useSfProjectMessageState(''),[text,setText] = useState(''),[reply,setReply] = useState<string | null>(null)
  const [kind,setKind] = useState<'out-of-character' | 'rules-question'>('out-of-character'),[audience,setAudience] = useState<'party' | 'host-private'>('party'),[saved,setSaved] = useState('')
  useBeforeUnload(Boolean(text.trim()))
  const live = useRef(true),generation = useRef(0),submission = useRef(crypto.randomUUID())
  const { sessionId,viewerKey,scope } = props.input,{ projectId,worldId,workId } = scope
  const load = useCallback(async (beforeMessageKey?: string) => {
    const token = ++generation.current
    try {
      const value = await readTtrpgOpenTableConversationV1({ scope: { projectId,worldId,workId },sessionId,viewerKey,beforeMessageKey })
      if (live.current && generation.current === token) { setPage(value);setError('') }
    } catch (e) { if (live.current && generation.current === token) { setPage(null);setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) } }
  },[sessionId, viewerKey, projectId, worldId, workId, setError])
  useEffect(() => { live.current = true;setPage(null);void load();return () => { live.current = false;generation.current += 1 } },[load,props.sequence])
  const reset = () => { setText('');setReply(null);setSaved('');submission.current = crypto.randomUUID() }
  return <details className="sf-open-table-card" data-testid="ttrpg-open-table-conversation"><summary><SfProjectMessage id="/source_499cad6e3cb5db3598fd9f81" /></summary>
    <p><SfProjectMessage id="/source_fc72a394a4346e0923f3d74b" /></p>
    {error && <p role="alert">{error}</p>}{saved && <p role="status"><SfProjectMessage id="/source_f4ac380967bcc23007844158" /></p>}
    <button disabled={props.busy} onClick={() => void load()}><SfProjectMessage id="/source_923ee5a8a42469bdd6e6975b" /></button>
    {page?.earlierCursor && <button disabled={props.busy} onClick={() => void load(page.earlierCursor!)}><SfProjectMessage id="/source_e16fb476ebf56c8cd7dbfec9" /></button>}
    <section aria-label={sfProjectCopy.text("/source_294c3175d65dc22c47d10d48")}>{page?.messages.map(m => <article key={m.key}>
      <p><strong>{tableDisplay(m, lang).authorName}</strong> · {m.kind === 'rules-question' ? <SfProjectMessage2 id="/source_27cced27ca5a43249000dc62" /> : m.kind === 'rules-answer' ? <SfProjectMessage2 id="/source_1fa351137ef81e51882a4434" /> : <SfProjectMessage2 id="/source_df9130ac7d8537c251855305" />} · {m.audience === 'party' ? <SfProjectMessage2 id="/source_bf2a3a827a295fce11c9c870" /> : <SfProjectMessage2 id="/source_6cb0ccd35cbaec0e809baa3f" />}</p>
      <p style={{ whiteSpace: 'pre-wrap' }}>{m.text}</p>
      {m.canReply && <button disabled={props.busy} onClick={() => { reset();setReply(m.key) }}><SfProjectMessage id="/source_dfc432f14676f8a68b17922d" /></button>}
    </article>)}</section>
    {page && <fieldset disabled={props.busy}><legend>{reply ? <SfProjectMessage2 id="/source_86859b80e3753926467334e0" /> : <SfProjectMessage2 id="/source_a33c301a6e9e53aff6f9a6ce" />}</legend>
      {reply ? <p><SfProjectMessage id="/source_8799853745a3b32905e63495" /></p> : <><label><SfProjectMessage id="/source_86db5611b54d9d37927b165b" params={{p0: (<select aria-label={sfProjectCopy.text("/source_0f0db19dca9d5c3e6eec415b")} value={kind} onChange={e => setKind(e.target.value as typeof kind)}><option value="out-of-character"><SfProjectMessage id="/source_df9130ac7d8537c251855305" /></option><option value="rules-question"><SfProjectMessage id="/source_27cced27ca5a43249000dc62" /></option></select>)}} /></label>
        <label><SfProjectMessage id="/source_d5e418b51d0527c6b6888400" params={{p0: (<select aria-label={sfProjectCopy.text("/source_d4c2cb060ec38769da1aa7d6")} value={audience} onChange={e => setAudience(e.target.value as typeof audience)}><option value="party"><SfProjectMessage id="/source_e96eaeeaf70dec9f632ef4b4" /></option><option value="host-private"><SfProjectMessage id="/source_3a737ad32f3bb2dcaa65f0d6" /></option></select>)}} /></label></>}
      <label><SfProjectMessage id="/source_9091da91f409528930730083" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_10eecc50067280f9d4c4b7e9")} maxLength={10000} value={text} onChange={e => setText(e.target.value)} />)}} /></label>
      <button disabled={!text.trim()} onClick={() => void props.perform(async () => {
        const result = await sendTtrpgOpenTableMessageV1({ ...props.input,submissionKey: submission.current,request: reply ? { kind: 'rules-answer',questionKey: reply,text } : { kind,audience,text } })
        if (live.current) { reset();setSaved(result.messageKey);await load() }
      })}>{reply ? <SfProjectMessage2 id="/source_2240699b512047481ce66c9d" /> : <SfProjectMessage2 id="/source_5094bf949e97fb0d09fec8b3" />}</button>
      <button onClick={reset}><SfProjectMessage id="/source_920bf4e1b6f691bafa56c355" /></button>
    </fieldset>}
  </details>
}
