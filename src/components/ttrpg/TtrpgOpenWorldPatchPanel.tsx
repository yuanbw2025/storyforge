import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { readTtrpgWorldPatchDeskV1, exportTtrpgWorldPatchCandidateV1, type TtrpgWorldPatchDeskInputV1 } from '../../lib/ttrpg/open-world-patch-service'
import { MAX_TTRPG_WORLD_PATCH_BYTES_V1, verifyTtrpgWorldPatchCandidateV1, type TtrpgWorldPatchCandidateV1 } from '../../lib/ttrpg/open-world-patch-contract'
import { downloadTextFile } from '../../lib/export/text-export'

type Desk = Awaited<ReturnType<typeof readTtrpgWorldPatchDeskV1>>
/** A reversible file handoff. Choosing, downloading or checking a file never changes world or session truth. */
export default function TtrpgOpenWorldPatchPanel(props: { input: TtrpgWorldPatchDeskInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void> }) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [desk, setDesk] = useState<Desk>(null), [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState(''), [expanded, setExpanded] = useState(false)
  const [includePrivate, setIncludePrivate] = useState(false), [includeGmOnly, setIncludeGmOnly] = useState(false), [selected, setSelected] = useState<string[]>([])
  const [checked, setChecked] = useState<TtrpgWorldPatchCandidateV1 | null>(null), [matches, setMatches] = useState(false), [page, setPage] = useState(0)
  const live = useRef(true), generation = useRef(0), basis = useRef('')
  const { scope: { projectId, worldId, workId }, sessionId, viewerKey } = props.input
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey, includePrivate, includeGmOnly }), [projectId, worldId, workId, sessionId, viewerKey, includePrivate, includeGmOnly])
  const load = useCallback(async () => {
    const token = ++generation.current
    setDesk(null)
    try {
      const next = await readTtrpgWorldPatchDeskV1(input())
      if (!live.current || token !== generation.current) return
      const nextBasis = next?.canExport ? next.reviewBasisHash : ''
      if (nextBasis !== basis.current) { setSelected([]); setPage(0); basis.current = nextBasis }
      setDesk(next); setError('')
    } catch (cause) { if (live.current && token === generation.current) { setDesk(null); setSelected([]); setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) } }
  }, [input, setError])
  useEffect(() => { live.current = true; void load(); return () => { live.current = false; generation.current += 1 } }, [load, props.sequence])
  const exportFile = () => props.perform(async () => {
    if (!desk?.canExport) return
    const token = generation.current
    setError(''); setNotice('')
    try {
      const file = await exportTtrpgWorldPatchCandidateV1({ ...input(), reviewBasisHash: desk.reviewBasisHash, selectedFactKeys: selected })
      if (!live.current || token !== generation.current) return
      downloadTextFile(file.content, file.filename, 'application/json')
      setNotice(new SfProjectCopyText("/source_656ff3d9e4be99a2a3fc406a", '已导出待作者审阅的补丁。世界版本和本局事实保持原样，未勾选项仍待审。'))
    } catch (cause) { if (live.current && token === generation.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  })
  const checkFile = async (file: File | undefined) => {
    if (!file) return
    const token = generation.current
    setChecked(null); setError(''); setMatches(false)
    try {
      if (file.size > MAX_TTRPG_WORLD_PATCH_BYTES_V1) throw new SfProjectCopyError("/source_ee1f12a4500c7dbac7f330f0", '补丁文件超过 32 MB，请选择原始审阅文件。')
      const result = await verifyTtrpgWorldPatchCandidateV1(await file.text())
      let matching = false
      if (desk?.canExport) { try { await verifyTtrpgWorldPatchCandidateV1(result, desk.source); matching = true } catch { /* Valid file from another release remains inspectable. */ } }
      if (live.current && token === generation.current) { setChecked(result); setMatches(matching) }
    } catch (cause) { if (live.current && token === generation.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
  }
  if (!desk && !error) return null
  return <details className="sf-open-table-card" data-testid="ttrpg-world-patch" open={expanded} onToggle={event => setExpanded(event.currentTarget.open)}><summary><SfProjectMessage id="/source_653782b7ffe4e601fed09164" /></summary>
    <p><SfProjectMessage id="/source_24cf423b4e639b548259b7a6" /></p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <button disabled={props.busy} onClick={() => void load()}><SfProjectMessage id="/source_332c07cf676f98c9622d4961" /></button>
    {desk && !desk.canExport && <p>{desk.unavailable}</p>}
    {desk?.canExport && <>
      <p><SfProjectMessage id="/source_af07268ffc7502618c2ef943" params={{p0: (desk.source.worldReference.worldCode), p1: (desk.source.worldReference.releaseVersion), p2: (desk.source.releaseVersion), p3: (desk.cutpoint.throughSequence)}} /></p>
      <p><SfProjectMessage id="/source_8c004966e9c75045322494ff" /></p>
      <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_7e24644d2575aa2d7f84d968" /></legend>
        <label><SfProjectMessage id="/source_5d94164f15e15f2660b169ec" params={{p0: (<input type="checkbox" checked={includePrivate} onChange={event => { setDesk(null); setSelected([]); setIncludePrivate(event.target.checked) }} />)}} /></label>
        {desk.canIncludeGmOnly && <label><SfProjectMessage id="/source_ee3de14a04ae391f1f487a27" params={{p0: (<input type="checkbox" checked={includeGmOnly} onChange={event => { setDesk(null); setSelected([]); setIncludeGmOnly(event.target.checked) }} />)}} /></label>}
      </fieldset>
      {!desk.facts.length && <p><SfProjectMessage id="/source_2d0890d231c46538baa27f58" /></p>}
      <fieldset disabled={props.busy} aria-label={sfProjectCopy.text("/source_cb90386ac8831fa33ad2514e")}><legend><SfProjectMessage id="/source_b51f4ae9ec00066e8ca66f8d" /></legend>
        {desk.facts.slice(page * 50, (page + 1) * 50).map(({ fact, sourceRef, oracleSourceRef }) => <article key={fact.factKey}>
          <label><input type="checkbox" aria-label={sfProjectCopy2.text("/source_19fc92a580850ab0de44a2e8", {p0: (`${(fact.detail)}`)})} checked={selected.includes(fact.factKey)} onChange={event => setSelected(keys => event.target.checked ? [...keys, fact.factKey] : keys.filter(key => key !== fact.factKey))} />{fact.detail}</label>
          <p>{fact.audience === 'gm-only' ? <SfProjectMessage2 id="/source_07925e0bf4fcc2332d35aa06" /> : fact.audience === 'private' ? <SfProjectMessage2 id="/source_893e28840884e2525eab9361" /> : <SfProjectMessage2 id="/source_637e15627adc1424a675d145" />} · {fact.subjectRef} / {fact.predicateKey} / {String(fact.canonicalValue)}</p>
          <details><summary><SfProjectMessage id="/source_6122009ba8c7f1baf1638f32" /></summary><p><SfProjectMessage id="/source_6dca2a548b090e5418d5a050" params={{p0: (sourceRef.sessionKey), p1: (sourceRef.sequence)}} /></p><p><SfProjectMessage id="/source_0b34cf097dd10f698a54b798" params={{p0: (oracleSourceRef.sessionKey), p1: (oracleSourceRef.sequence)}} /></p><p><SfProjectMessage id="/source_b30ee11af24b31bdf66c44e5" params={{p0: (fact.sourceFactRefs.join('、') || getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286"))}} /></p></details>
          {desk.conflicts.filter(c => c.factKey === fact.factKey).map(c => <p key={c.against}><SfProjectMessage id="/source_3faf0a89825085826581c73a" params={{p0: (c.against), p1: (c.reason === 'frozen-invariant-conflict' ? getSfHelperCopy().text("/source_096924ebf8a1bacb9adcfc7a") : getSfHelperCopy().text("/source_74ae98df41523344ec995507"))}} /></p>)}
        </article>)}
        {desk.facts.length > 50 && <nav aria-label={sfProjectCopy.text("/source_312641bceb120ea338785033")}><button disabled={page === 0} onClick={() => setPage(n => n - 1)}><SfProjectMessage3 id="/source_e2b31088013cf2294824ecfa" /></button><span><SfProjectMessage id="/source_95db8f50e131911f70f859ee" params={{p0: (page + 1), p1: (Math.ceil(desk.facts.length / 50))}} /></span><button disabled={(page + 1) * 50 >= desk.facts.length} onClick={() => setPage(n => n + 1)}><SfProjectMessage3 id="/source_9b6cb8c0cf1e185ebc7dc1c0" /></button></nav>}
      </fieldset>
      <p><SfProjectMessage id="/source_09f11fe4d7b3b3c44784405e" params={{p0: (selected.length), p1: (desk.facts.length - selected.length)}} /></p>
      <button disabled={props.busy || !selected.length} onClick={() => void exportFile()}><SfProjectMessage id="/source_625212b68929817490b23ed3" /></button>
    </>}
    <section aria-label={sfProjectCopy.text("/source_ed9f0dbcec9d050237fdc2d3")}><h3><SfProjectMessage id="/source_f1771129333976a1fd25adbf" /></h3>
      <label><SfProjectMessage id="/source_a0b90d356c71974057991382" params={{p0: (<input type="file" accept="application/json,.json" disabled={props.busy} onChange={event => { void checkFile(event.target.files?.[0]); event.target.value = '' }} />)}} /></label>
      <p><SfProjectMessage id="/source_ac7a630506407ae4d2f04506" /></p>
      {checked && <div role="status"><p><SfProjectMessage id="/source_ec60875cab94bb39f9d7b2f3" params={{p0: (matches ? getSfHelperCopy().text("/source_f23b0a19ba3d6e3b9a97e89f") : getSfHelperCopy().text("/source_0c92529f2e176344bb2c541d"))}} /></p>
        <p><SfProjectMessage id="/source_759eeeeb8b0519854e4a8dec" params={{p0: (checked.source.worldReference.worldCode), p1: (checked.source.worldReference.releaseVersion), p2: (checked.facts.length), p3: (checked.conflicts.length)}} /></p>
        {(checked.includePrivate || checked.includeGmOnly) && <p><SfProjectMessage id="/source_4c6859ba2cd5bab903b2dce1" /></p>}
        {checked.facts.map(f => <p key={f.entry.fact.factKey}>{f.entry.fact.detail}</p>)}
      </div>}
    </section>
  </details>
}
