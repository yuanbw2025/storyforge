import ChatReviewIssue from './ChatReviewIssue'
import {useTranslation} from '../../i18n'
import {chatConsultationLabels} from '../../i18n/chat-consultation'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { assertCurrentProductEntryV1, evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import SourceRunFailure from './SourceRunFailure'
import {useEffect, useRef, useState} from 'react'
import type {WorkspaceScope} from '../../lib/types'
import {parseChatAuthoringSettings, type ChatAuthoringDraftV1} from '../../lib/character-interaction/authoring-contract'
import {useAIConfigStore} from '../../stores/ai-config'
import {isAIConfigReady} from '../../lib/ai/config-readiness'
import {loadChatSourceProjectionV1, type ChatConversationTurnV1} from '../../lib/character-interaction/draft-service'
import {chatProjectionResourcesV1, type ChatSourceProjectionDraftV1} from '../../lib/character-interaction/source-projection'
import {chatPlanMissingInputsV1, type ChatPlanFieldV1} from '../../lib/character-interaction/consultation-plan'
import {generateChatConsultationV2, readLatestChatConsultationV2, adoptChatConsultationV2, recoverChatConsultationV2, cancelChatConsultationV2, type ChatConsultationViewV2} from '../../lib/character-interaction/consultation-harness'

export default function Consultation({scope, draft, dirty, onSource, onProduction}: {
  scope: WorkspaceScope | null; draft?: ChatAuthoringDraftV1; dirty: boolean; onSource: () => void; onProduction: () => void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()
  const { lang } = useTranslation()
  const labels = chatConsultationLabels(lang)

  const canAuthor = evaluateCurrentProductEntryV1('upper.character-interaction').enterable
  const config = useAIConfigStore(state => state.config)
  const [view, setView] = useState<ChatConsultationViewV2 | null>(null)
  const [question, setQuestion] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState('')
  const [projection, setProjection] = useState<ChatSourceProjectionDraftV1 | null>(null), [fragments, setFragments] = useState<string[]>([])
  const [fields, setFields] = useState<ChatPlanFieldV1[]>([]), [continueDiscussion, setContinueDiscussion] = useState(true)
  const epoch = useRef({value: 0}).current
  const controller = useRef<AbortController | null>(null), lastRun = useRef<number | null>(null)
  const projectId = scope?.projectId, workId = scope?.workId, worldId = scope?.worldId
  const accept = (next: ChatConsultationViewV2 | null) => {
    setView(next)
    if (lastRun.current !== (next?.runId ?? null)) {lastRun.current = next?.runId ?? null; setFields(next?.result?.candidate?.changes.map(change => change.field) ?? [])}
  }
  useEffect(() => {
    const ticket = ++epoch.value
    controller.current?.abort(); setBusy(false); setError(''); setProjection(null); setFragments([]); setView(null)
    if (projectId && workId && worldId) void readLatestChatConsultationV2({projectId, workId, worldId})
      .then(next => {if (ticket === epoch.value) accept(next)}).catch(cause => {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, String(cause), "string"))})
    return () => {epoch.value++; controller.current?.abort()}
  }, [epoch, projectId, workId, worldId, draft?.revision, setError])
  const act = async (action: () => Promise<unknown>) => {
    if (!scope || busy) return
    const ticket = ++epoch.value
    setBusy(true); setError('')
    try {await action()} catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {
      if (ticket === epoch.value) {
        try {const next = await readLatestChatConsultationV2(scope); if (ticket === epoch.value) accept(next)} catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, String(cause), "string"))}
        if (ticket === epoch.value) setBusy(false)
      }
    }
  }
  const unfinished = view?.status === 'unknown' || view?.status === 'pending'
  const candidate = view?.result?.candidate
  const oldTurns = draft ? JSON.parse(draft.conversationJson) as ChatConversationTurnV1[] : []
  const missing = draft ? chatPlanMissingInputsV1(parseChatAuthoringSettings(JSON.parse(draft.settingsJson)), !!draft.worldReleaseId) : []
  const send = () => act(async () => {
    assertCurrentProductEntryV1('upper.character-interaction')
    if (!scope || !draft || dirty) throw new SfProjectCopyError("/source_05e7e19f223b8804efc1f520", '请先保存当前方案')
    if (view?.status === 'ready' || view?.status === 'stale') await cancelChatConsultationV2(scope, view.runId)
    controller.current = new AbortController()
    await generateChatConsultationV2({scope, request: {draftRevision: draft.revision, question, priorRunId: continueDiscussion && candidate ? view!.runId : null,
      source: projection && fragments.length ? {draftRevision: draft.revision, projectionHash: projection.projectionHash, fragmentKeys: fragments} : null}, config, signal: controller.current.signal})
    setQuestion('')
  })
  return <div className="avg-consult">
    {!canAuthor && <p role="status"><SfProjectMessage id="/source_687724c3bcc32e6b57f39845" /></p>}
    <section className="lf-paper space-y-3">
      <h3><SfProjectMessage id="/source_5e651a638cf57d6ac02b4aa1" /></h3>
      <p><SfProjectMessage id="/source_7201fd8ba403227a9ca70403" /></p>
      {!scope || !draft ? <p><SfProjectMessage id="/source_d3c21545410e81dd2fde56e7" /></p> : <>
        {dirty && <p><SfProjectMessage id="/source_331c0c7cff3d143395cc359e" /></p>}
        {!draft.worldReleaseId && <button className="lf-action" onClick={onSource}><SfProjectMessage3 id="/source_d93bfb2963a45d0648c62dab" /></button>}
        <details><summary><SfProjectMessage id="/source_2cdf1fea47affcf8be6094f9" params={{p0: (fragments.length)}} /></summary>
          <p><SfProjectMessage id="/source_aa98899ae6835211036de5ff" /></p>
          <button className="lf-action" disabled={busy || dirty || unfinished || !draft.worldReleaseId} onClick={() => void act(async () => {setProjection(await loadChatSourceProjectionV1(scope, draft.revision)); setFragments([])})}><SfProjectMessage id="/source_cce3f0cc9dec5bf399dc53cc" /></button>
          {projection && chatProjectionResourcesV1(projection).map(resource => <fieldset className="my-3 space-y-2" key={resource.resourceKey}>
            <legend>{resource.label}{resource.origin === 'product-private' ? <SfProjectMessage2 id="/source_252cc6771cd1d55ef72a44c5" /> : ''}</legend>
            {resource.fragments.map((fragment, index) => <label key={fragment.fragmentKey} className="block rounded border border-border p-2" data-testid="chat-consult-source"><SfProjectMessage id="/source_ff1488457c0ebd68abaef606" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy2.text("/source_ed7d3be23cdf7c5e6818d356", {p0: (`${(resource.label)}`), p1: (`${(index + 1)}`)})} disabled={busy || dirty || unfinished || fragments.length >= 12 && !fragments.includes(fragment.fragmentKey)} checked={fragments.includes(fragment.fragmentKey)}
                onChange={event => setFragments(keys => event.target.checked ? [...keys, fragment.fragmentKey] : keys.filter(key => key !== fragment.fragmentKey))}/>), p1: (index + 1), p2: (<span className="block max-h-40 overflow-auto whitespace-pre-wrap break-words text-sm">{typeof JSON.parse(fragment.valueJson) === 'string' ? JSON.parse(fragment.valueJson) : fragment.valueJson}</span>)}} /></label>)}
          </fieldset>)}
        </details>
        {view?.context?.history.length ? <details><summary><SfProjectMessage id="/source_6c0d32dcfc64905c660d95f9" /></summary>{view.context.history.map((turn, index) => <article className="my-2" key={index}><p><SfProjectMessage id="/source_8ee5930b9f6cd614254b0469" params={{p0: (turn.question)}} /></p><p><SfProjectMessage id="/source_70667fad3d278cd337ad712a" params={{p0: (turn.candidate.answer)}} /></p></article>)}</details> : null}
        {oldTurns.length > 0 && <details><summary><SfProjectMessage id="/source_3823788031900f1807f3a426" /></summary><p><SfProjectMessage id="/source_6a79feb1b60cef5413a665fe" /></p>{oldTurns.map(turn => <article key={turn.id}><p>{turn.question}</p><p>{turn.answer || turn.error}</p></article>)}</details>}
        <label className="block"><SfProjectMessage id="/source_f691aadaeb1729cf97dbae2d" params={{p0: (<textarea disabled={!canAuthor} aria-label={sfProjectCopy.text("/source_9ff22d455b9f4c08e82c8213")} className="w-full" value={question} maxLength={5000} onChange={event => setQuestion(event.target.value)}/>)}} /></label>
        {candidate && <label><SfProjectMessage id="/source_104b16b96ab6d5226fd95c2b" params={{p0: (<input type="checkbox" checked={continueDiscussion} onChange={event => setContinueDiscussion(event.target.checked)}/>)}} /></label>}
        <p><SfProjectMessage id="/source_639b7ae574e0678d1320b1af" /></p>
        {!isAIConfigReady(config) && <p><SfProjectMessage id="/source_246c01497cd95339b292b141" /></p>}
        <button className="lf-action lf-action-primary" disabled={busy || !canAuthor || dirty || unfinished || !question.trim() || !isAIConfigReady(config)} onClick={() => void send()}>{busy ? <SfProjectMessage3 id="/source_3439d231211ab29726885f5c" /> : <SfProjectMessage3 id="/source_23f2bda03bd53f9ef78d0060" />}</button>
        {busy && <button className="lf-action" onClick={() => controller.current?.abort()}><SfProjectMessage3 id="/source_69076ce75184ec551579d5ac" /></button>}
        {unfinished && !view?.failure && <p>{view?.status === 'unknown' ? <SfProjectMessage2 id="/source_f04f219973cd432bb3ccc28d" /> : <SfProjectMessage2 id="/source_da756a0a2bb26d9b74db932b" />}</p>}
        {view && <div className="avg-actions">
          {unfinished && (view.result || view.failure) && <button className="lf-action" disabled={busy} onClick={() => void act(() => recoverChatConsultationV2(scope, view.runId))}>{view.failure ? <SfProjectMessage2 id="/source_b67fa0613a709a66d581bdbd" /> : <SfProjectMessage3 id="/source_50a81b286e09b92f3ef98fab" />}</button>}
          {view.status !== 'adopted' && view.status !== 'cancelled' && <button className="lf-action" disabled={busy} onClick={() => void act(() => cancelChatConsultationV2(scope, view.runId))}><SfProjectMessage id="/source_f626dadce992ba4014c26ade" /></button>}
          <button className="lf-action" disabled={busy} onClick={() => void act(async () => undefined)}><SfProjectMessage id="/source_3bd8cdc62bab1126e7f0e785" /></button>
        </div>}
      </>}
      {error && <p role="alert">{error}</p>}
    </section>
    <aside className="lf-paper space-y-3">
      <h3><SfProjectMessage3 id="/source_b2329994e52c786fc84c45e5" /></h3>
      {view?.status === 'stale' && <p role="status"><SfProjectMessage id="/source_a03b0ac0a02f7ab9cc7e363a" /></p>}
      {view?.status === 'adopted' && <p role="status"><SfProjectMessage id="/source_9dfce4336d2b54bd97f97f6d" /></p>}
      {view?.status === 'cancelled' && <p><SfProjectMessage id="/source_fcce5f8461862b9365886acf" /></p>}
      {view?.result?.artifact.issues.map(issue => <ChatReviewIssue key={issue.code} issue={issue} />)}
      {view?.result && !candidate && <details><summary><SfProjectMessage id="/source_607018cfe645da9ef298fcf8" /></summary><p className="whitespace-pre-wrap break-words">{view.result.artifact.originalText}</p></details>}
      {view?.failure && <SourceRunFailure failure={view.failure} pending={view.status === 'pending'}/>}
      {view?.status === 'blocked' && !view.result && !view.failure && <p><SfProjectMessage id="/source_11a5d0f36a9f97d41e490dd3" /></p>}
      {candidate ? <>
        <p className="whitespace-pre-wrap">{candidate.answer}</p>
        {candidate.changes.map(change => <article key={change.field} className="space-y-2 rounded border border-border p-3" data-testid="chat-plan-change">
          <label><input type="checkbox" disabled={busy || !canAuthor || dirty || view?.status !== 'ready'} checked={fields.includes(change.field)} onChange={event => setFields(list => event.target.checked ? [...list, change.field] : list.filter(field => field !== change.field))}/>{labels.fields[change.field]}</label>
          <p className="text-sm">{change.basis === 'source' ? <SfProjectMessage2 id="/source_c49279918baeed018a5bb9e6" /> : <SfProjectMessage2 id="/source_98b2293a48ebb23b888eb152" />}</p>
          <p className="whitespace-pre-wrap break-words"><SfProjectMessage id="/source_e4628c86d475365ff06fd093" params={{p0: (String(view?.context?.plan[change.field] ?? '') || getSfHelperCopy().text("/source_04f59e5d1ad3abb61be7160b"))}} /></p>
          <p className="whitespace-pre-wrap break-words"><SfProjectMessage id="/source_56a51b8f8672f9049946b122" params={{p0: (change.value)}} /></p><p>{change.reason}</p>
          {change.evidence.map((evidence, index) => <blockquote key={index} className="whitespace-pre-wrap break-words border-l-2 border-border pl-3 text-sm">{evidence.quote}</blockquote>)}
        </article>)}
        {candidate.changes.length > 0 && <button className="lf-action lf-action-primary" disabled={busy || !canAuthor || dirty || view?.status !== 'ready' || !fields.length || !scope} onClick={() => void act(() => adoptChatConsultationV2({scope: scope!, runId: view!.runId, expectedCandidateHash: view!.candidateHash!, fields}))}><SfProjectMessage id="/source_358c3a7169dea684294ac0e0" /></button>}
      </> : <p><SfProjectMessage id="/source_e30f8912c5bacce4b79bc699" /></p>}
      {missing.length > 0 && <section aria-label={sfProjectCopy.text("/source_14393ea999509262ed72b63f")}><h4><SfProjectMessage id="/source_1c2a9e88dd8f1fc085eb32a0" /></h4><ul>{missing.map(item => <li key={item}>{labels.requirements[item]}</li>)}</ul></section>}
      <p><SfProjectMessage id="/source_89ac3c91cec21f06344c1c23" /></p>
      <button className="lf-action" disabled={busy || dirty} onClick={onProduction}><SfProjectMessage id="/source_5d5e5b875dd1799cc758aacf" /></button>
    </aside>
  </div>
}
