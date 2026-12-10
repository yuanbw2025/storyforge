import { useProjectMessageState as useSfOpenMessageState, preserveProjectUiMessage as preserveSfOpenMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { readTtrpgOpenTableStageOpeningV1, prepareTtrpgOpenTableStageOpeningV1, confirmTtrpgOpenTableStageOpeningV1,
  type TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'

type Preview = Awaited<ReturnType<typeof prepareTtrpgOpenTableStageOpeningV1>>
type View = Awaited<ReturnType<typeof readTtrpgOpenTableStageOpeningV1>>
export default function TtrpgOpenStageOpeningPanel(props: {
  input: TtrpgOpenTableInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void>
}) {
  const sfProjectCopy = useSfProjectCopy()

  const [view, setView] = useState<View>(null), [selected, setSelected] = useState<string[]>([])
  const [preview, setPreview] = useState<Preview | null>(null), [accepted, setAccepted] = useState(false), [error, setError] = useSfOpenMessageState('')
  const generation = useRef(0)
  const { projectId, worldId, workId } = props.input.scope, { sessionId, viewerKey } = props.input
  useEffect(() => {
    const token = ++generation.current
    setView(null); setSelected([]); setPreview(null); setAccepted(false); setError('')
    void readTtrpgOpenTableStageOpeningV1({ scope: { projectId, worldId, workId }, sessionId, viewerKey }).then(next => {
      if (generation.current !== token) return
      setView(next); setSelected(next?.choices.filter(c => c.continuing).map(c => c.templateKey) ?? [])
    }).catch(e => { if (generation.current === token) setError(e instanceof Error ? preserveSfOpenMessage(e,e.message) : ((sfString,sfCause)=>preserveSfOpenMessage(sfCause,sfString(sfCause),"string"))(String,e)) })
    return () => { generation.current += 1 }
  }, [projectId, worldId, workId, sessionId, viewerKey, props.sequence, setError])
  if (error) return <p role="status"><SfProjectMessage id="/source_f396ce05d39e2e2d9de2a645" params={{p0: (error)}} /></p>
  if (!view) return null
  return <fieldset className="sf-open-table-card" disabled={props.busy} aria-label={sfProjectCopy.text("/source_a69a01ae1bd0533477ae709c")}>
    <legend><SfProjectMessage id="/source_55f9ef8d4c0f434e8206684d" /></legend>
    <p><SfProjectMessage id="/source_d83d850603e6519ac30c20d5" params={{p0: (view.worldTurn), p1: (view.maximumWorldTurns)}} /></p>
    <p><SfProjectMessage id="/source_fc975946eb0aaa33de02631a" /></p>
    {view.choices.map(choice => <label key={choice.templateKey}><input type="checkbox" checked={selected.includes(choice.templateKey)}
      onChange={e => { setSelected(keys => e.target.checked ? [...keys, choice.templateKey] : keys.filter(k => k !== choice.templateKey)); setPreview(null); setAccepted(false) }} />
      {choice.title}{choice.continuing ? <SfProjectMessage2 id="/source_962e15d790e06ca371a72fb8" /> : ''}</label>)}
    {!view.choices.length && <p><SfProjectMessage id="/source_261ff0dd7c2d3f2f77a7065c" /></p>}
    <button disabled={!selected.length || view.worldTurn >= view.maximumWorldTurns} onClick={() => void props.perform(async () => {
      const token = generation.current
      const next = await prepareTtrpgOpenTableStageOpeningV1({ ...props.input, templateKeys: selected })
      if (generation.current === token) { setPreview(next); setAccepted(false) }
    })}><SfProjectMessage id="/source_a3ff293e3e3e43a8dc83ab2c" /></button>
    {preview && <><p role="status"><SfProjectMessage id="/source_824d92ca96417e1de1f56dfd" params={{p0: (preview.plan.humanChecks.length)}} /></p>
      <label><SfProjectMessage id="/source_00ac81f01e4c51671f535ba8" params={{p0: (<input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />)}} /></label>
      <button disabled={!accepted} onClick={() => void props.perform(async () => {
        await confirmTtrpgOpenTableStageOpeningV1({ ...props.input, preview }); setPreview(null); setAccepted(false)
      })}><SfProjectMessage id="/source_8588440546225551ab1f8812" /></button></>}
  </fieldset>
}
