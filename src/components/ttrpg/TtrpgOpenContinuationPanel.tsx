import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { localTtrpgTablePath } from '../../lib/ttrpg/local-table-navigation'
import { readTtrpgOpenTableContinuationTargetsV1, readTtrpgOpenTableContinuationChoicesV1,
  prepareTtrpgOpenTableContinuationV1, confirmTtrpgOpenTableContinuationV1,
  type TtrpgOpenTableInputV1 } from '../../lib/ttrpg/open-table-service'

type Preview = Awaited<ReturnType<typeof prepareTtrpgOpenTableContinuationV1>>
type Targets = NonNullable<Awaited<ReturnType<typeof readTtrpgOpenTableContinuationTargetsV1>>>
type Choices = Awaited<ReturnType<typeof readTtrpgOpenTableContinuationChoicesV1>>
export default function TtrpgOpenContinuationPanel(props: {
  input: TtrpgOpenTableInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void>
}) {
  const sfProjectCopy = useSfProjectCopy()

  const [expanded, setExpanded] = useState(false), [targets, setTargets] = useState<Targets>([])
  const [target, setTarget] = useState(0), [choices, setChoices] = useState<Choices | null>(null)
  const [selected, setSelected] = useState<string[]>([]), [reason, setReason] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null), [accepted, setAccepted] = useState(false)
  const [created, setCreated] = useState<number | null>(null), [error, setError] = useSfProjectMessageState(''), [loading, setLoading] = useState(false)
  const generation = useRef(0)
  const { projectId, worldId, workId } = props.input.scope, { sessionId, viewerKey } = props.input
  useEffect(() => {
    const token = ++generation.current
    setChoices(null); setSelected([]); setPreview(null); setAccepted(false); setError('')
    if (!expanded) return
    setLoading(true)
    const input = { scope: { projectId, worldId, workId }, sessionId, viewerKey }
    void (async () => {
      const rows = await readTtrpgOpenTableContinuationTargetsV1(input)
      if (generation.current !== token) return
      setTargets(rows ?? [])
      if (!target) return
      if (!rows?.some(r => r.id === target)) throw new SfProjectCopyError("/source_06de09088614c3f14423633b", '请选择本作品当前可用的发布版本。')
      const next = await readTtrpgOpenTableContinuationChoicesV1({ ...input, targetProductReleaseId: target })
      if (generation.current === token) { setChoices(next); setSelected(next.choices.filter(c => c.selected).map(c => c.templateKey)) }
    })().catch(e => { if (generation.current === token) setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) })
      .finally(() => { if (generation.current === token) setLoading(false) })
    return () => { generation.current += 1 }
  }, [expanded, target, projectId, worldId, workId, sessionId, viewerKey, props.sequence, setError])
  const invalidate = () => { setPreview(null); setAccepted(false) }
  return <details className="sf-open-table-card" onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary><SfProjectMessage id="/source_4175a1abe08542f2f6963056" /></summary>
    <p><SfProjectMessage id="/source_50aefb233ed2a18b0a75649b" /></p>
    <p><SfProjectMessage id="/source_5ab5e3abcf36041a4e834e9b" /></p>
    {error && <p role="alert">{error}</p>}
    {loading && <p role="status"><SfProjectMessage id="/source_6306388794d9a90caaeb155b" /></p>}
    {!loading && !targets.length && <p><SfProjectMessage id="/source_9c604b5034a723306c8e6c91" /></p>}
    <fieldset disabled={props.busy || loading || created !== null} aria-label={sfProjectCopy.text("/source_ae100d707a93f1bd919d3274")}>
      <label><SfProjectMessage id="/source_17ed0a95273e0dcc7657745d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4ee06bbffe12dceb5de3fb43")} value={target || ''} onChange={e => { setTarget(Number(e.target.value)); invalidate() }}>
        <option value=""><SfProjectMessage2 id="/source_f3ae62dedbc754e2d57787af" /></option>{targets.map(t => <option key={t.id} value={t.id}><SfProjectMessage id="/source_5db3e3eb3ea51f36ee72517a" params={{p0: (t.label), p1: (t.version)}} /></option>)}
      </select>)}} /></label>
      {choices && <><p>{choices.pitch}</p><p><SfProjectMessage id="/source_70fb805cb69dc44d4114c1bf" /></p>
        {choices.choices.map(choice => <label key={choice.templateKey}><input type="checkbox" checked={selected.includes(choice.templateKey)}
          onChange={e => { setSelected(keys => e.target.checked ? [...keys, choice.templateKey] : keys.filter(k => k !== choice.templateKey)); invalidate() }} />{choice.title}</label>)}
      </>}
      <label><SfProjectMessage id="/source_879113d058ed04fbd2b0154f" params={{p0: (<textarea value={reason} onChange={e => { setReason(e.target.value); invalidate() }} placeholder={sfProjectCopy.text("/source_f627b9bc50f7065e23924861")} />)}} /></label>
      <button disabled={!target || !choices || !selected.length || !reason.trim()} onClick={() => void props.perform(async () => {
        const token = generation.current
        const next = await prepareTtrpgOpenTableContinuationV1({ ...props.input, targetProductReleaseId: target, reason: reason.trim(), openingTemplateKeys: selected })
        if (generation.current === token) { setPreview(next); setAccepted(false) }
      })}><SfProjectMessage id="/source_f9ba2c10d8e18660cd5fda79" /></button>
      {preview && <><p role="status"><SfProjectMessage id="/source_0e7e1ba604a41951c24632c9" params={{p0: (preview.plan.worldTurn)}} /></p>
        <p><SfProjectMessage id="/source_61da26ae06923c49b42902e4" params={{p0: (preview.plan.interrupted.length), p1: (preview.plan.unknownCalls.length)}} /></p>
        <p><SfProjectMessage id="/source_a223d17a2d4a2b916061a626" /></p>
        <label><SfProjectMessage id="/source_5be2ae14acb08af1006089ba" params={{p0: (<input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />)}} /></label>
        <button disabled={!accepted} onClick={() => void props.perform(async () => {
          const token = generation.current
          const child = await confirmTtrpgOpenTableContinuationV1({ ...props.input, preview })
          if (generation.current === token) { setCreated(child.id!); setPreview(null); setAccepted(false) }
        })}><SfProjectMessage id="/source_40126f2e799c2aec11903b0b" /></button>
      </>}
    </fieldset>
    {created !== null && <p role="status"><SfProjectMessage id="/source_7e4516b9e8ea038761786c2d" params={{p0: (<Link to={localTtrpgTablePath(created)}><SfProjectMessage id="/source_3b2734ad278dae3bd21754c3" /></Link>)}} /></p>}
  </details>
}
