import ChatReviewIssue from './ChatReviewIssue'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import {useEffect, useRef, useState} from 'react'
import type {WorkspaceScope} from '../../lib/types'
import {useAIConfigStore} from '../../stores/ai-config'
import {isAIConfigReady} from '../../lib/ai/config-readiness'
import {chatProjectionResourcesV1, type ChatSourceProjectionDraftV1} from '../../lib/character-interaction/source-projection'
import type {ChatSourceReviewRequestV1, ChatSourceReviewContextV1} from '../../lib/character-interaction/source-review-context'
import {sameChatSourceUnitsCandidateV1, type ChatSourceUnitsCandidateV1, type ChatSourceUnitV1} from '../../lib/character-interaction/source-units'
import {generateChatSourceUnitsV1, reviewChatSourceUnitsV1, readLatestChatSourceUnitsRunV1, readLatestChatSourceUnitsReviewRunV1,
  recoverChatSourceUnitsRunV1, recoverChatSourceUnitsReviewRunV1, cancelChatSourceUnitsRunV1, cancelChatSourceUnitsReviewRunV1,
  type ChatSourceUnitsRunViewV1, type ChatSourceUnitsReviewRunViewV1} from '../../lib/character-interaction/source-units-harness'
import SourceRunFailure from './SourceRunFailure'
import SourceUnitConfirmation from './SourceUnitConfirmation'
import {readLatestChatSourceUnitConfirmationRunV1} from '../../lib/character-interaction/source-unit-confirmation-harness'
import type {ChatAuthoringDraftV1, ChatAuthoringSettingsV3} from '../../lib/character-interaction/authoring-contract'

const pending = (view: ChatSourceUnitsRunViewV1 | ChatSourceUnitsReviewRunViewV1 | null) => view?.status === 'unknown' || view?.status === 'pending'
export default function SourceUnits(props: {scope: WorkspaceScope; revision: number; projection: ChatSourceProjectionDraftV1; selectedKeys: string[]; disabled: boolean;
  draft: ChatAuthoringDraftV1; settings: ChatAuthoringSettingsV3; onConfirmed: () => void}) {
  const sfProjectCopy = useSfProjectCopy()

  const catalogAllowsAuthoring = evaluateCurrentProductEntryV1('upper.character-interaction').enterable
  const config = useAIConfigStore(state => state.config)
  const [generation, setGeneration] = useState<ChatSourceUnitsRunViewV1 | null>(null)
  const [review, setReview] = useState<ChatSourceUnitsReviewRunViewV1 | null>(null)
  const [candidate, setCandidate] = useState<ChatSourceUnitsCandidateV1 | null>(null)
  const [source, setSource] = useState<ChatSourceReviewRequestV1 | null>(null)
  const [retainedContext, setRetainedContext] = useState<ChatSourceReviewContextV1 | null>(null)
  const [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState('')
  const epoch = useRef({value: 0}).current
  const {projectId, worldId, workId} = props.scope, {projectionHash} = props.projection
  useEffect(() => {
    const ticket = ++epoch.value
    setGeneration(null); setReview(null); setCandidate(null); setSource(null); setRetainedContext(null); setBusy(false); setError('')
    void Promise.all([readLatestChatSourceUnitsRunV1({projectId, worldId, workId}), readLatestChatSourceUnitsReviewRunV1({projectId, worldId, workId}), readLatestChatSourceUnitConfirmationRunV1({projectId, worldId, workId})])
      .then(([generated, reviewed, confirmation]) => {
        if (ticket !== epoch.value) return
        setGeneration(generated); setReview(reviewed)
        const newest = [generated?.context && {runId: generated.runId, context: generated.context, candidate: generated.result?.candidate},
          reviewed?.context && {runId: reviewed.runId, context: reviewed.context.source, candidate: reviewed.context.candidate},
          confirmation?.context && {runId: confirmation.runId, context: confirmation.context.source, candidate: confirmation.context.candidate}]
          .filter((row): row is NonNullable<typeof row> => !!row).sort((a, b) => b.runId - a.runId)[0]
        const context = newest?.context, saved = newest?.candidate
        if (context && saved) {
          setCandidate(saved); setRetainedContext(context); setSource({draftRevision: context.draftRevision, projectionHash: context.projectionHash, fragmentKeys: context.fragments.map(row => row.fragmentKey)})
        }
      }).catch(cause => {if (ticket === epoch.value) setError(String(cause instanceof Error ? cause.message : cause))})
    return () => {epoch.value++}
  }, [epoch, projectId, worldId, workId, props.revision, projectionHash, setError])
  const act = async (action: (ticket: number) => Promise<unknown>) => {
    const ticket = ++epoch.value; setBusy(true); setError('')
    try {await action(ticket)} catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {
      if (ticket === epoch.value) {
        try {
          const [generated, reviewed] = await Promise.all([readLatestChatSourceUnitsRunV1(props.scope), readLatestChatSourceUnitsReviewRunV1(props.scope)])
          if (ticket === epoch.value) {setGeneration(generated); setReview(reviewed)}
        } catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
        if (ticket === epoch.value) setBusy(false)
      }
    }
  }
  const request = (): ChatSourceReviewRequestV1 => ({draftRevision: props.revision, projectionHash, fragmentKeys: [...props.selectedKeys]})
  const disabled = props.disabled || busy
  const selected = props.selectedKeys.length > 0 && props.selectedKeys.length <= 12
  const stale = !source || source.draftRevision !== props.revision || source.projectionHash !== projectionHash
  const matchesReview = review?.status === 'ready' && !stale && sameChatSourceUnitsCandidateV1(candidate, review.context?.candidate)
  const resources = chatProjectionResourcesV1(props.projection)
  const retainedSource = [retainedContext, review?.context?.source, generation?.context].find(context => context?.projectionHash === source?.projectionHash && context?.draftRevision === source?.draftRevision)
  const change = (fragmentKey: string, kind: 'facts' | 'constraints', items: ChatSourceUnitV1[]) => setCandidate(previous => previous && ({fragments: previous.fragments.map(row => row.fragmentKey === fragmentKey ? {...row, [kind]: items} : row)}))
  return <section aria-label={sfProjectCopy.text("/source_793d00af0a17f3f88a6965eb")} className="space-y-3 rounded border border-border p-3">
    <h5><SfProjectMessage id="/source_61bdcb13cc3a958639b901f6" /></h5>
    <p><SfProjectMessage id="/source_67dd6966a0134fdac75452e5" /></p>
    <p><SfProjectMessage id="/source_6589fe733931707efcdc5eab" /></p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="lf-action" disabled={(disabled || !selected || pending(generation) || pending(review) || !isAIConfigReady(config)) || !catalogAllowsAuthoring} onClick={() => void act(async ticket => {
        const selectedSource = request(), view = await generateChatSourceUnitsV1({scope: props.scope, request: selectedSource, config})
        if (ticket === epoch.value && view.result?.candidate) {setCandidate(view.result.candidate); setRetainedContext(view.context); setSource(selectedSource)}
      })}><SfProjectMessage id="/source_2979d4c083288163df80b726" /></button>
      <button type="button" className="lf-action" disabled={(disabled || !selected || pending(generation) || pending(review)) || !catalogAllowsAuthoring} onClick={() => {
        const selectedSource = request(); setSource(selectedSource); setCandidate({fragments: selectedSource.fragmentKeys.map(fragmentKey => ({fragmentKey, facts: [], constraints: []}))})
      }}><SfProjectMessage id="/source_410a22c492228e4ab16913f5" /></button>
    </div>
    {!isAIConfigReady(config) && <p><SfProjectMessage id="/source_8d3bbb2a04265364faf933d2" /></p>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    {([{view: generation, label: sfProjectCopy.text('/source_0d6ecb79dd90e00104b32303'), recover: recoverChatSourceUnitsRunV1, cancel: cancelChatSourceUnitsRunV1},
      {view: review, label: sfProjectCopy.text('/source_eafc7b23689dd40e87be59c0'), recover: recoverChatSourceUnitsReviewRunV1, cancel: cancelChatSourceUnitsReviewRunV1}] as const).map(({view, label, recover, cancel}) => view && <div key={label}>
      {pending(view) && <>
        <p><SfProjectMessage id="/source_6c18dc9bf4577e8c689d6e69" params={{p0: (label)}} /></p>
        <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(async ticket => {
          const restored = await recover(props.scope, view.runId)
          if (ticket === epoch.value && 'candidate' in (restored.result ?? {}) && restored.context && 'fragments' in restored.context) {
            const generated = restored as ChatSourceUnitsRunViewV1
            if (generated.result?.candidate && generated.context) {
              setCandidate(generated.result.candidate); setRetainedContext(generated.context); setSource({draftRevision: generated.context.draftRevision, projectionHash: generated.context.projectionHash, fragmentKeys: generated.context.fragments.map(row => row.fragmentKey)})
            }
          }
        })}><SfProjectMessage id="/source_8853c95d9d93bf9772c826b7" params={{p0: (label)}} /></button>
        <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(() => cancel(props.scope, view.runId))}><SfProjectMessage id="/source_ad5f0fac5d8540c2649f8201" params={{p0: (label)}} /></button>
        <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(async () => undefined)}><SfProjectMessage id="/source_9528e78b272f380153fdbccd" params={{p0: (label)}} /></button>
      </>}
      {view.status === 'cancelled' && <p><SfProjectMessage id="/source_bdce69bdc4280156bbb2b4eb" params={{p0: (label)}} /></p>}
      {view.status === 'stale' && <p><SfProjectMessage id="/source_315614268cd61f0505475b2e" params={{p0: (label)}} /></p>}
      {view.failure && <SourceRunFailure failure={view.failure} pending={view.status === 'pending'}/>}
      {view.status === 'blocked' && <p className="text-danger"><SfProjectMessage id="/source_4e521648eb976d4cf971d433" params={{p0: (label)}} /></p>}
      {view.result?.artifact.issues.map(issue => <ChatReviewIssue key={issue.code} issue={issue} label={label} hasReport={!!view.result && 'report' in view.result && !!view.result.report} />)}
    </div>)}
    {candidate && <div data-testid="chat-source-units-candidate" className="space-y-3">
      {candidate.fragments.map(fragment => {
        const resource = resources.find(row => row.fragments.some(item => item.fragmentKey === fragment.fragmentKey))
        const original = stale ? retainedSource?.fragments.find(row => row.fragmentKey === fragment.fragmentKey) : resource?.fragments.find(row => row.fragmentKey === fragment.fragmentKey)
        return <article key={fragment.fragmentKey} className="space-y-2 rounded bg-bg-base p-3">
          <strong><SfProjectMessage id="/source_457cb2deb71ed5b3c3a2e294" params={{p0: (resource?.label ?? getSfHelperCopy().text("/source_cd6e4d84ed8423cd49928bab"))}} /></strong>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs">{original ? JSON.stringify(JSON.parse(original.valueJson), null, 2) : <SfProjectMessage2 id="/source_8108e5847aa52575faa53e0e" />}</pre>
          {(['facts', 'constraints'] as const).map(kind => <fieldset key={kind} className="space-y-2"><legend>{kind === 'facts' ? <SfProjectMessage2 id="/source_540808d2e70dc61dc477d8b8" /> : <SfProjectMessage2 id="/source_1098b2a4de38dbb039dbb362" />}</legend>
            {fragment[kind].map((item, index) => <div key={item.key} className="space-y-1 border-l-2 border-border pl-2">
              <label className="block">{kind === 'facts' ? <SfProjectMessage3 id="/source_932ec54e1387791214fa40a8" /> : <SfProjectMessage2 id="/source_688f892378eef276f31f49c4" />} {index + 1}<textarea aria-label={`${kind === 'facts' ? getSfHelperCopy().text("/source_932ec54e1387791214fa40a8") : getSfHelperCopy().text("/source_688f892378eef276f31f49c4")} ${index + 1}`} className="w-full" disabled={(disabled || stale) || !catalogAllowsAuthoring} maxLength={600} value={item.text}
                onChange={event => change(fragment.fragmentKey, kind, fragment[kind].map(row => row.key === item.key ? {...row, text: event.target.value} : row))}/></label>
              {item.quotes.map((quote, quoteIndex) => <label key={quoteIndex} className="block text-xs"><SfProjectMessage id="/source_35a6774aee78318b6df3c765" params={{p0: (quoteIndex + 1), p1: (<textarea className="w-full" disabled={(disabled || stale) || !catalogAllowsAuthoring} maxLength={800} value={quote}
                onChange={event => change(fragment.fragmentKey, kind, fragment[kind].map(row => row.key === item.key ? {...row, quotes: row.quotes.map((value, i) => i === quoteIndex ? event.target.value : value)} : row))}/>), p2: (<button type="button" disabled={(disabled || stale || item.quotes.length <= 1) || !catalogAllowsAuthoring} onClick={() => change(fragment.fragmentKey, kind, fragment[kind].map(row => row.key === item.key ? {...row, quotes: row.quotes.filter((_, i) => i !== quoteIndex)} : row))}><SfProjectMessage id="/source_4c1fd5e930836334e2d941ed" params={{p0: (quoteIndex + 1)}} /></button>)}} /></label>)}
              <button type="button" disabled={(disabled || stale || item.quotes.length >= 4) || !catalogAllowsAuthoring} onClick={() => change(fragment.fragmentKey, kind, fragment[kind].map(row => row.key === item.key ? {...row, quotes: [...row.quotes, '']} : row))}><SfProjectMessage id="/source_88a79f0fcdbd954969465323" /></button>
              <button type="button" disabled={(disabled || stale) || !catalogAllowsAuthoring} onClick={() => change(fragment.fragmentKey, kind, fragment[kind].filter(row => row.key !== item.key))}><SfProjectMessage id="/source_14ab29504875c2e91fcb448c" params={{p0: (kind === 'facts' ? getSfHelperCopy().text("/source_932ec54e1387791214fa40a8") : getSfHelperCopy().text("/source_688f892378eef276f31f49c4"))}} /></button>
            </div>)}
            <button type="button" className="lf-action" disabled={(disabled || stale || fragment[kind].length >= 16) || !catalogAllowsAuthoring} onClick={() => {
              const keys = new Set([...fragment.facts, ...fragment.constraints].map(row => row.key)); let n = 1
              while (keys.has(`${kind}-${n}`)) n++
              change(fragment.fragmentKey, kind, [...fragment[kind], {key: `${kind}-${n}`, text: '', quotes: ['']}])
            }}><SfProjectMessage4 id="/source_056df156eba12d57a4a50772" params={{p0: (kind === 'facts' ? <SfProjectMessage3 id="/source_932ec54e1387791214fa40a8" /> : <SfProjectMessage2 id="/source_688f892378eef276f31f49c4" />)}} /></button>
          </fieldset>)}
        </article>
      })}
      <button type="button" className="lf-action" disabled={(disabled || stale || pending(review) || pending(generation) || !isAIConfigReady(config)) || !catalogAllowsAuthoring} onClick={() => void act(() => reviewChatSourceUnitsV1({scope: props.scope, request: {source: source!, candidate}, config}))}><SfProjectMessage id="/source_757ae80967c8db576dec8e80" /></button>
      <p role="status">{matchesReview ? review.result?.passed ? <SfProjectMessage2 id="/source_e5ab3141a5c4039b475c02a0" /> : <SfProjectMessage2 id="/source_0af31b3981723fae0cfc303b" />
        : stale ? <SfProjectMessage2 id="/source_aacb90b2de1c0a6dd7c909ac" /> : <SfProjectMessage2 id="/source_855cf03b525f9fd0a3259b15" />}</p>
    </div>}
    {review?.result?.report && <details open><summary>{matchesReview ? <SfProjectMessage2 id="/source_32435d39c9e5e8c21ebc18c4" /> : <SfProjectMessage2 id="/source_17be122163e2a5045ee7d1aa" />}</summary>
      {review.result.report.fragments.map(fragment => <div key={fragment.fragmentKey} className="space-y-1 p-2">
        <p><SfProjectMessage id="/source_f697f880b2364ea471f1f949" params={{p0: (fragment.complete ? getSfHelperCopy().text("/source_636e01e0493f5a9244c19d01") : getSfHelperCopy().text("/source_18c9e97fd010fbaf74c504c2")), p1: (fragment.reason)}} /></p>
        {[...fragment.facts, ...fragment.constraints].map(item => <p key={item.key}>{review.context?.candidate.fragments.find(row => row.fragmentKey === fragment.fragmentKey)?.facts.find(row => row.key === item.key)?.text
          ?? review.context?.candidate.fragments.find(row => row.fragmentKey === fragment.fragmentKey)?.constraints.find(row => row.key === item.key)?.text}：{item.reason}</p>)}
      </div>)}
    </details>}
    <SourceUnitConfirmation scope={props.scope} draft={props.draft} settings={props.settings} projection={props.projection}
      source={source ?? {draftRevision: props.revision, projectionHash, fragmentKeys: []}} candidate={candidate ?? {fragments: []}}
      disabled={disabled} onConfirmed={props.onConfirmed}/>
  </section>
}
