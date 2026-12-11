import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import SourceRunFailure from './SourceRunFailure'
import {useEffect, useRef, useState} from 'react'
import type {WorkspaceScope} from '../../lib/types'
import {useAIConfigStore} from '../../stores/ai-config'
import {isAIConfigReady} from '../../lib/ai/config-readiness'
import {generateChatSourceReviewSuggestionsV1, readLatestChatSourceReviewRunV1, recoverChatSourceReviewRunV1, cancelChatSourceReviewRunV1, type ChatSourceReviewRunViewV1} from '../../lib/character-interaction/source-review-harness'




export default function SourceSuggestions(props: {
  scope: WorkspaceScope; revision: number; projectionHash: string; fragmentKeys: string[]; disabled: boolean
  labels: Map<string, string>
  actors: Array<{key: string; label: string; knownFragmentKeys: string[] | null}>
}) {
 const sfDisplayCopy2=useSfDisplayCopy2()


 const sfDisplayCopy=useSfDisplayCopy()
const PURPOSES = {identity: sfDisplayCopy.text("/source_bb8e33ceca8669f6722b3c78"), motivation: sfDisplayCopy.text("/source_44c6403bd5098f1b7a6de1e5"), voice: sfDisplayCopy.text("/source_21f13f1f13095a238d1fe701"), knowledge: sfDisplayCopy.text("/source_3aac4eaba45be50e47d8c2c9")}
const CAUTIONS = {ordinary: sfDisplayCopy.text("/source_f2338300334d681df431c8f6"), secret: sfDisplayCopy.text("/source_517165f30ac77c772753820a"), future: sfDisplayCopy.text("/source_6704995eb964a1e9ac9bb5e5"), uncertain: sfDisplayCopy.text("/source_4136e6e12a88b32e08815f3e")}

  const sfProjectCopy = useSfProjectCopy()

  const catalogAllowsAuthoring = evaluateCurrentProductEntryV1('upper.character-interaction').enterable
  const config = useAIConfigStore(state => state.config)
  const [view, setView] = useState<ChatSourceReviewRunViewV1 | null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState('')
  const [actorKey, setActorKey] = useState('')
  const epoch = useRef({value: 0}).current
  const {projectId, worldId, workId} = props.scope
  useEffect(() => {
    const ticket = ++epoch.value
    setView(null); setBusy(false); setError(''); setActorKey('')
    void readLatestChatSourceReviewRunV1({projectId, worldId, workId}).then(next => {if (ticket === epoch.value) setView(next)})
      .catch(cause => {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))})
    return () => {epoch.value++}
  }, [epoch, projectId, workId, worldId, props.revision, props.projectionHash, setError])
  const act = async (action: () => Promise<unknown>) => {
    const ticket = ++epoch.value
    setBusy(true); setError('')
    try {await action()} catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {
      if (ticket === epoch.value) {
        try {const next = await readLatestChatSourceReviewRunV1(props.scope); if (ticket === epoch.value) setView(next)}
        catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
        if (ticket === epoch.value) setBusy(false)
      }
    }
  }
  const unfinished = view?.status === 'unknown' || view?.status === 'pending'
  const actor = props.actors.find(row => row.key === actorKey)
  const unread = actorKey ? props.fragmentKeys.filter(key => !actor?.knownFragmentKeys?.includes(key)) : []
  const actorUnavailable = !!actorKey && !actor?.knownFragmentKeys
  return <section aria-label={sfProjectCopy.text("/source_43cd6761a0dbc0432607ea9d")} className="space-y-2 rounded border border-border p-3">
    <h5><SfProjectMessage id="/source_43cd6761a0dbc0432607ea9d" /></h5>
    <p><SfProjectMessage id="/source_cec1219a5484190ee9e4b9ee" /></p>
    <p><SfProjectMessage id="/source_30fbc0fde164aea485323061" params={{p0: (props.fragmentKeys.length)}} /></p>
    <label><SfProjectMessage id="/source_3b2fffe70f7db9b1430c74a0" params={{p0: (<select aria-label={sfProjectCopy.text("/source_5a6a4acb5d56fce344af9852")} disabled={(props.disabled || busy || unfinished) || !catalogAllowsAuthoring} value={actorKey} onChange={event => setActorKey(event.target.value)}>
      <option value=""><SfProjectMessage id="/source_1225f6cad8d1fe94ecc24332" /></option>{props.actors.map(row => <option value={row.key} key={row.key}><SfProjectMessage id="/source_b4cdf08a613f504c89c796aa" params={{p0: (row.label)}} /></option>)}
    </select>)}} /></label>
    {actorKey && <p><SfProjectMessage id="/source_89ca02b67b790b830470da48" /></p>}
    {actorUnavailable ? <p role="status"><SfProjectMessage id="/source_9f4986a2e86457a239c5ae70" /></p>
      : unread.length > 0 && <p role="status"><SfProjectMessage id="/source_7edd323c69bdbd3097217f78" params={{p0: (unread.length), p1: (unread.map(key => props.labels.get(key) ?? sfDisplayCopy2.text("/source_ba754a1987ae73b487732930")).join('、'))}} /></p>}
    {!isAIConfigReady(config) && <p><SfProjectMessage id="/source_024d83bc190e52aad42d61e8" /></p>}
    <button type="button" className="lf-action" disabled={(props.disabled || busy || unfinished || actorUnavailable || unread.length > 0 || !isAIConfigReady(config) || !props.fragmentKeys.length || props.fragmentKeys.length > 12) || !catalogAllowsAuthoring}
      onClick={() => void act(() => generateChatSourceReviewSuggestionsV1({scope: props.scope, request: {draftRevision: props.revision, projectionHash: props.projectionHash, fragmentKeys: [...props.fragmentKeys], ...(actorKey ? {actorKey} : {})}, config}))}>
      {busy ? <SfProjectMessage2 id="/source_df7fe9403b55706ec8b89635" /> : <SfProjectMessage2 id="/source_a728cc7aee9383adf05c9b6b" />}
    </button>
    {error && <p role="alert" className="text-danger">{error}</p>}
    {unfinished && <div className="space-y-2">
      {!view.failure && <p>{view.status === 'unknown' ? <SfProjectMessage2 id="/source_48996a345b0174e52655f60c" />
        : view.result ? <SfProjectMessage2 id="/source_71836c1f1fabd84f12006d7e" /> : <SfProjectMessage2 id="/source_9d47e0d6ab92806105e0f7b7" />}</p>}
      {(view.result || view.failure) && <button type="button" className="lf-action" disabled={busy} onClick={() => void act(() => recoverChatSourceReviewRunV1(props.scope, view.runId))}>{view.failure ? <SfProjectMessage2 id="/source_b67fa0613a709a66d581bdbd" /> : <SfProjectMessage2 id="/source_83d9ef97440ca250a06c9b65" />}</button>}
      <button type="button" className="lf-action" disabled={busy} onClick={() => void act(() => cancelChatSourceReviewRunV1(props.scope, view.runId))}><SfProjectMessage id="/source_5b10c0a982a113aad0ac5c29" /></button>
      <button type="button" className="lf-action" disabled={busy} onClick={() => void act(async () => undefined)}><SfProjectMessage id="/source_3bd8cdc62bab1126e7f0e785" /></button>
    </div>}
    {view?.status === 'stale' && <p role="status"><SfProjectMessage id="/source_e265b56580b412c15bbba3b5" /></p>}
    {view?.result && <p><SfProjectMessage id="/source_f3cbabe6bbc3298101363171" params={{p0: (view.context?.perspective ? getSfHelperCopy().text("/source_adbdc7f07ae8d58551dd1c29",{p0:(`${(props.actors.find(row => row.key === view.context?.perspective?.actorKey)?.label ?? getSfHelperCopy().text("/source_0a37acf67103c9e33074ab93"))}`)}) : getSfHelperCopy().text("/source_fb93dd35b756a7feda78fbb8"))}} /></p>}
    {view?.status === 'cancelled' && <p><SfProjectMessage id="/source_d8c81b284997051b56b9eaa0" /></p>}
    {view?.failure && <SourceRunFailure failure={view.failure} pending={view.status === 'pending'}/>}
    {view?.status === 'blocked' && !view.result && !view.failure && <p><SfProjectMessage id="/source_680b48ff7ecda51f5b74432c" /></p>}
    {view?.result?.artifact.issues.map(issue => <p key={issue.code} className={issue.severity === 'error' ? 'text-danger' : 'text-text-muted'}>{issue.message}</p>)}
    {view?.result?.suggestions?.suggestions.map(row => <article key={row.fragmentKey} className="space-y-1 rounded bg-bg-base p-3" data-testid="chat-source-suggestion">
      <strong>{props.labels.get(row.fragmentKey) ?? <SfProjectMessage2 id="/source_fef53f7b3f07afe85efcfa64" />} · {PURPOSES[row.purpose]}</strong>
      <p className="text-xs">{CAUTIONS[row.caution]}</p><p className="whitespace-pre-wrap break-words">{row.interpretation}</p>
      {row.evidenceQuotes.map((quote, index) => <blockquote className="whitespace-pre-wrap break-words border-l-2 border-border pl-3 text-sm" key={index}>{quote}</blockquote>)}
    </article>)}
  </section>
}
