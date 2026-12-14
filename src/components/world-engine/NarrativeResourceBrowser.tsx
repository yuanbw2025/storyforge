import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import { authorWorldQueryV1, bindWorldQueryResourcesV1, closeWorldQueryAccessV1, openAuthorWorldQueryAccessV1, queryWorldReleaseV1 } from '../../lib/context-gateway/world-query-client'
import type { ContextResourceDescriptorV1 } from '../../lib/registry/types'
import type { WorldQueryAccessV1, WorldQueryItemV1, WorldQueryResultV1, WorldQueryV1 } from '../../lib/types/world-query'




export default function NarrativeResourceBrowser({ access: authorAccess }: { access: WorldQueryAccessV1 }) {
 const sfDisplayCopy=useSfDisplayCopy()
const kindLabels = { entity: sfDisplayCopy.text("/source_622e37bcf1ae7f5d1b9d45f7"), event: sfDisplayCopy.text('/source_5576bc2a5e7b0bbe494e7bf7'), assertion: sfDisplayCopy.text("/source_932ec54e1387791214fa40a8"), relation: sfDisplayCopy.text('/source_e29c6b2a2801e659afab62a6'), rule: sfDisplayCopy.text('/source_9d37250106d50dbceb6051c5'), 'epistemic-event': sfDisplayCopy.text("/source_0e3588711a87cb64ea73416d"), development: sfDisplayCopy.text("/source_c5a1e90765dc6529681f7163"), disclosure: sfDisplayCopy.text("/source_1ef97ff4dfe1a689ee7b95cd") }
const diagnosticLabels: Record<string, string> = { 'unknown-time': sfDisplayCopy.text("/source_4030bcd31364847e0b890890"), 'incomparable-time': sfDisplayCopy.text("/source_2a7ebdc98774c4bed389cb94"),
  insufficient: sfDisplayCopy.text("/source_45887dbb5a13333b1bbc9084"), conflict: sfDisplayCopy.text("/source_824225cad5f3b197333403cf"),
  budget: sfDisplayCopy.text("/source_0a5a62bb135c572d49fbdffb"), missing: sfDisplayCopy.text("/source_0434ce1ab9a99e0f36a2437b"), unsupported: sfDisplayCopy.text("/source_630f19616b186ec4b9ee3da4") }

  const sfProjectCopy = useSfProjectCopy()

  const [access, setAccess] = useState(authorAccess), [catalog, setCatalog] = useState<ContextResourceDescriptorV1[]>([])
  const [text, setText] = useState(''), [entity, setEntity] = useState(''), [thread, setThread] = useState('')
  const [axis, setAxis] = useState(''), [timeline, setTimeline] = useState(authorAccess.capabilities.timeChoices?.timelines[0]?.key ?? '')
  const [day, setDay] = useState(''), [character, setCharacter] = useState(''), [causal, setCausal] = useState(false)
  const [result, setResult] = useState<WorldQueryResultV1 | null>(null), [original, setOriginal] = useState<string[]>([])
  const [error, setError] = useSfProjectMessageState(''), [busy, setBusy] = useState(false)
  const ticket = useRef(0), additionalAccess = useRef<WorldQueryAccessV1 | null>(null), lastQuery = useRef<WorldQueryV1 | null>(null)
  useEffect(() => () => { ticket.current++; if (additionalAccess.current) void closeWorldQueryAccessV1(additionalAccess.current) }, [])
  useEffect(() => {
    let active = true
    setCatalog([])
    void (async () => {
      const provider = await bindWorldQueryResourcesV1(access), rows: ContextResourceDescriptorV1[] = []
      let cursor: string | undefined
      do { const page = await provider.listMetadata({ scope: access.scope, kinds: ['character', 'location', 'codex-entry', 'world', 'story-arc'], limit: 100, cursor })
        rows.push(...page.items); cursor = page.nextCursor ?? undefined
      } while (cursor && active)
      if (active) setCatalog(rows)
    })().catch(reason => { if (active) setError(preserveSfProjectMessage(reason, String(reason), "string")) })
    return () => { active = false }
  }, [access, setError])

  const run = async (next = false) => {
    const current = ++ticket.current
    setBusy(true); setError(''); setOriginal([])
    try {
      const query = next && lastQuery.current ? { ...lastQuery.current, cursor: result?.nextCursor ?? null } : authorWorldQueryV1(access)
      if (!next) {
        query.text = text.trim() || null
        query.entityKeys = entity ? [entity] : []; query.storyArcKeys = thread ? [thread] : []
        if (axis) {
          if (!timeline || !/^(0|-?[1-9][0-9]*)$/.test(day)) throw new SfProjectCopyError("/source_b3f8bca8b7b7175c954943a9", '请选择时制并填写整数时点。')
          query.time = { axis: axis as 'occurred' | 'valid' | 'acquired', mode: 'at', point: { kind: 'tick', timelineKey: timeline, value: day } }
          if (axis === 'valid') query.mode = 'state-at'
        }
        query.causalDepth = causal ? 1 : 0
        query.budget.maxRecords = 20
      }
      const found = await queryWorldReleaseV1(access, query)
      if (ticket.current === current) { lastQuery.current = query; setResult(found) }
    } catch (reason) { if (ticket.current === current) setError(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason))) }
    finally { if (ticket.current === current) setBusy(false) }
  }
  const changePerspective = async (view: 'canon' | 'author-plan' | 'development' | 'character') => {
    const current = ++ticket.current
    setBusy(true); setResult(null); setOriginal([]); setCatalog([]); setError(''); setText(''); setEntity(''); setThread(''); setAxis('')
    try {
      if (view === 'character' && !character) throw new SfProjectCopyError("/source_60028b07485a4d77df21b631", '请先选择要预览的角色。')
      if (view === 'character' && (!timeline || !/^(0|-?[1-9][0-9]*)$/.test(day))) throw new SfProjectCopyError("/source_0cea36b5da0c28177066ecbc", '预览角色认知需要选择时制和获知截止时点。')
      const opened = await openAuthorWorldQueryAccessV1({ scope: { ...authorAccess.scope, worldId: authorAccess.scope.worldId! },
        localReleaseRecordId: authorAccess.reference.localReleaseRecordId, view,
        perspective: view === 'character' ? { kind: 'character', characterKey: character } : { kind: 'author' },
        knowledgeThrough: view === 'character' ? { kind: 'tick', timelineKey: timeline, value: day } : null, disclosedThrough: null })
      if (ticket.current !== current) { await closeWorldQueryAccessV1(opened); return }
      if (additionalAccess.current) await closeWorldQueryAccessV1(additionalAccess.current)
      additionalAccess.current = opened; setAccess(opened)
    } catch (reason) { if (ticket.current === current) setError(preserveSfProjectMessage(reason, String(reason), "string")) }
    finally { if (ticket.current === current) setBusy(false) }
  }
  const readOriginal = async (item: WorldQueryItemV1) => {
    const current = ++ticket.current
    setBusy(true); setOriginal([]); setError('')
    try {
      const provider = await bindWorldQueryResourcesV1(access)
      // The registered catalog supplies the portable resource identity. The UI
      // never decodes a release or computes a parallel source mapping.
      let cursor: string | undefined, found: ContextResourceDescriptorV1 | undefined
      do { const page = await provider.listMetadata({ scope: access.scope, limit: 100, cursor })
        found = page.items.find(row => row.worldSemantic?.resourceCoordinate === item.semanticId); cursor = page.nextCursor ?? undefined
      } while (!found && cursor)
      if (!found) throw new SfProjectCopyError("/source_91e0083e21a3db474b4e4710", '此内容已不在当前视角的可读取范围。')
      const texts: string[] = []
      for (const sourceRef of found.sourceRefs) {
        const read = await provider.readOriginal({ scope: access.scope, resourceKey: found.resourceKey, sourceRef, maxTokens: 100000 })
        if (!texts.includes(read.content)) texts.push(read.content)
      }
      if (ticket.current === current) setOriginal(texts)
    } catch (reason) { if (ticket.current === current) setError(preserveSfProjectMessage(reason, String(reason), "string")) }
    finally { if (ticket.current === current) setBusy(false) }
  }

  return <section className="lf-paper" aria-label={sfProjectCopy.text("/source_8272b56f828acfa218cf567b")}>
    <h3><SfProjectMessage id="/source_41dadb47261004d2facb44c9" /></h3>
    <p><SfProjectMessage id="/source_fdb920afc0d175bb7a08e1f6" /></p>
    <p><SfProjectMessage id="/source_4649679740d297b1053d164d" params={{p0: (access.perspective.kind === 'character' ? getSfHelperCopy().text("/source_99f750b4604d883b5679bf5b") : access.view === 'author-plan' ? getSfHelperCopy().text("/source_cf24d3f6a34ac228dcc4658b") : access.view === 'development' ? getSfHelperCopy().text("/source_c5a1e90765dc6529681f7163") : getSfHelperCopy().text("/source_902b673c757fc95124f0a985"))}} /></p>
    {access.perspective.kind === 'author' ? <>
      <div className="we-actions"><button disabled={busy} onClick={() => void changePerspective('canon')}><SfProjectMessage id="/source_88fdc93f6fcc29f5c57972ec" /></button><button disabled={busy} onClick={() => void changePerspective('author-plan')}><SfProjectMessage id="/source_cf24d3f6a34ac228dcc4658b" /></button><button disabled={busy} onClick={() => void changePerspective('development')}><SfProjectMessage3 id="/source_c5a1e90765dc6529681f7163" /></button></div>
      <label><SfProjectMessage id="/source_a2533e945bf7f2ff2ffd483c" params={{p0: (<select aria-label={sfProjectCopy.text("/source_016ef96d514214a9c0b22594")} value={timeline} onChange={event => setTimeline(event.target.value)}><option value=""><SfProjectMessage3 id="/source_61494e8916b18d7456cb3f26" /></option>{access.capabilities.timeChoices?.timelines.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select>)}} /></label>
      <label><SfProjectMessage id="/source_36b4733193100aee263e4514" params={{p0: (<input aria-label={sfProjectCopy.text("/source_d9213481c07f08bf77b58264")} value={day} onChange={event => setDay(event.target.value)} placeholder={sfProjectCopy.text("/source_637c51d5834b0f7c484e2d86")}/>)}} /></label>
      <label><SfProjectMessage id="/source_437fca2bebdacee345f0a8ac" params={{p0: (<select aria-label={sfProjectCopy.text("/source_9be8a37cd52098884f505ce6")} value={character} onChange={event => setCharacter(event.target.value)}><option value=""><SfProjectMessage id="/source_48712c79752e942d9725ae3d" /></option>{catalog.filter(item => item.kind === 'character').map(item => <option key={item.resourceKey} value={item.worldSemantic!.resourceCoordinate}>{item.title}</option>)}</select>)}} /></label>
      <button disabled={busy} onClick={() => void changePerspective('character')}><SfProjectMessage id="/source_63fd6dbf27d94b9f7262b059" /></button>
    </> : <button disabled={busy} onClick={() => void changePerspective('canon')}><SfProjectMessage id="/source_dc53b4348689adff21ac2a26" /></button>}
    <form onSubmit={event => { event.preventDefault(); void run() }}>
      <label><SfProjectMessage id="/source_75767f88c17e46702e15de36" params={{p0: (<input aria-label={sfProjectCopy.text("/source_ea4e617890cf8623f4dadb15")} value={text} onChange={event => setText(event.target.value)} placeholder={sfProjectCopy.text("/source_e03b2d9f411f22c2dd0ace48")}/>)}} /></label>
      <label><SfProjectMessage id="/source_56449c976db13e96de8f4aa6" params={{p0: (<select aria-label={sfProjectCopy.text("/source_26b4fa7252a82b6b5eaaae84")} value={entity} onChange={event => setEntity(event.target.value)}><option value=""><SfProjectMessage id="/source_b2e4d8d1f6367e50b258d305" /></option>{catalog.filter(item => item.kind !== 'story-arc').map(item => <option key={item.resourceKey} value={item.worldSemantic!.resourceCoordinate}>{item.title}</option>)}</select>)}} /></label>
      <label><SfProjectMessage id="/source_86fcf03995110fc41fdcb502" params={{p0: (<select aria-label={sfProjectCopy.text("/source_e3129a19b7883d2619ccdc5a")} value={thread} onChange={event => setThread(event.target.value)}><option value=""><SfProjectMessage id="/source_f93a82f92baecb95a97b2dee" /></option>{catalog.filter(item => item.kind === 'story-arc').map(item => <option key={item.resourceKey} value={item.worldSemantic!.resourceCoordinate}>{item.title}</option>)}</select>)}} /></label>
      {access.perspective.kind === 'author' && <label><SfProjectMessage id="/source_2f99983fb1aa9ff093cfe5f8" params={{p0: (<select aria-label={sfProjectCopy.text("/source_a8cc5e31e6b9db3e6e27a122")} value={axis} onChange={event => setAxis(event.target.value)}><option value=""><SfProjectMessage id="/source_12edbc42122f1aded26981ed" /></option><option value="occurred"><SfProjectMessage id="/source_b1bb5d67c4f52b65409c606d" /></option><option value="valid"><SfProjectMessage id="/source_a588c56bd8a52215f174b00f" /></option><option value="acquired"><SfProjectMessage id="/source_75a9ddda75c9fc82139025d1" /></option></select>)}} /></label>}
      <label><SfProjectMessage id="/source_c3d81a8aade5a7f8468baaf2" params={{p0: (<input type="checkbox" checked={causal} onChange={event => setCausal(event.target.checked)}/>)}} /></label>
      <button className="lf-action" disabled={busy}><SfProjectMessage id="/source_6e5c53a17259ea026227dcbd" /></button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && <div aria-label={sfProjectCopy.text("/source_4692b6e7812e22f5e321050c")}>{result.diagnostics.map((diagnostic, index) => <p key={index}>{diagnosticLabels[diagnostic.code] ?? <SfProjectMessage2 id="/source_d09c10b0da208ac5bc7dbffb" />}</p>)}
      {result.items.map(item => <article key={item.semanticId}><h4>{item.title}</h4><p>{kindLabels[item.kind]} · {item.modality === 'intent' ? <SfProjectMessage2 id="/source_cf24d3f6a34ac228dcc4658b" /> : item.modality === 'belief' ? <SfProjectMessage4 id="/source_23dd6d70cba84555630e86a6" /> : <SfProjectMessage3 id="/source_29b312cb2c3066aba6f400e3" />}</p><p><SfProjectMessage id="/source_48110e1437042ec3eab672c8" params={{p0: (item.summary)}} /></p><button disabled={busy || !item.originalAvailable} onClick={() => void readOriginal(item)}><SfProjectMessage id="/source_c997ba6b6106c5a3daf0ce50" /></button></article>)}
      {result.nextCursor && <button disabled={busy} onClick={() => void run(true)}><SfProjectMessage3 id="/source_9b6cb8c0cf1e185ebc7dc1c0" /></button>}
      <details><summary><SfProjectMessage id="/source_e0408bbce93ee261d7f5680e" /></summary><pre>{JSON.stringify({ release: result.releaseRef, query: result.queryHash, receipt: result.receiptRef, budget: result.budgetUsed }, null, 2)}</pre></details>
    </div>}
    {original.length > 0 && <section aria-label={sfProjectCopy.text("/source_8e516d12d0b3982125bb75ab")}><h4><SfProjectMessage id="/source_1afbfb99e8c47ded49a31b65" /></h4>{original.map((text, index) => <pre key={index} className="we-evidence">{text}</pre>)}</section>}
    {access.capabilities.coverage && <p><SfProjectMessage id="/source_6f8d610cfc7452f66d22061d" params={{p0: (access.capabilities.coverage.projectedAtoms), p1: (access.capabilities.coverage.unsupportedSources)}} /></p>}
  </section>
}
