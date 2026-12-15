import ChatReviewIssue from './ChatReviewIssue'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import {useEffect, useRef, useState} from 'react'
import {canonicalStringify} from '../../lib/agent/run/hash'
import type {WorkspaceScope} from '../../lib/types'
import type {ChatAuthoringDraftV1, ChatAuthoringSettingsV3} from '../../lib/character-interaction/authoring-contract'
import type {ChatSourceReviewRequestV1} from '../../lib/character-interaction/source-review-context'
import {chatProjectionResourcesV1, type ChatSourceProjectionDraftV1} from '../../lib/character-interaction/source-projection'
import type {ChatSourceUnitsCandidateV1} from '../../lib/character-interaction/source-units'
import {parseChatSourceUnitSetV1, validateChatSourceUnitSetForProjectionV1, type ChatSourceUnitPermissionV1} from '../../lib/character-interaction/source-unit-authorization'
import {readLatestChatSourceUnitConfirmationRunV1, reviewChatSourceUnitConfirmationV1, adoptChatSourceUnitConfirmationV1, recoverChatSourceUnitConfirmationV1, cancelChatSourceUnitConfirmationV1, type ChatSourceUnitConfirmationViewV1} from '../../lib/character-interaction/source-unit-confirmation-harness'
import {removeChatSourceUnitBundleV1} from '../../lib/character-interaction/source-unit-store'
import {useAIConfigStore} from '../../stores/ai-config'
import {isAIConfigReady} from '../../lib/ai/config-readiness'
import SourceRunFailure from './SourceRunFailure'

export default function SourceUnitConfirmation(props: {scope: WorkspaceScope; draft: ChatAuthoringDraftV1; settings: ChatAuthoringSettingsV3; projection: ChatSourceProjectionDraftV1;
  source: ChatSourceReviewRequestV1; candidate: ChatSourceUnitsCandidateV1; disabled: boolean; onConfirmed: () => void}) {
  const sfProjectCopy = useSfProjectCopy()

  const catalogAllowsAuthoring = evaluateCurrentProductEntryV1('upper.character-interaction').enterable
  const config = useAIConfigStore(state => state.config)
  const [view, setView] = useState<ChatSourceUnitConfirmationViewV1 | null>(null)
  const [permissions, setPermissions] = useState<ChatSourceUnitPermissionV1[]>([])
  const [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState('')
  const epoch = useRef({value: 0}).current
  const {projectId, worldId, workId} = props.scope
  const keysJson = canonicalStringify(props.candidate.fragments.flatMap(row => row.facts.map(fact => ({fragmentKey: row.fragmentKey, unitKey: fact.key}))))
  useEffect(() => {
    const ticket = ++epoch.value
    const keys = JSON.parse(keysJson) as Array<{fragmentKey: string; unitKey: string}>
    setView(null); setError(''); setBusy(false)
    setPermissions(keys.map(key => ({...key, audienceKeys: []})))
    void readLatestChatSourceUnitConfirmationRunV1({projectId, worldId, workId}).then(next => {
      if (ticket !== epoch.value) return
      setView(next)
      if (next?.context) setPermissions(keys.map(key => next.context!.permissions.find(row => row.fragmentKey === key.fragmentKey && row.unitKey === key.unitKey) ?? {...key, audienceKeys: []}))
    }).catch(cause => {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))})
    return () => {epoch.value++}
  }, [epoch, projectId, worldId, workId, props.draft.revision, keysJson, setError])
  const act = async (action: () => Promise<unknown>) => {
    const ticket = ++epoch.value; setBusy(true); setError('')
    try {await action()} catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {
      if (ticket === epoch.value) {
        try {const next = await readLatestChatSourceUnitConfirmationRunV1(props.scope); if (ticket === epoch.value) setView(next)}
        catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
        if (ticket === epoch.value) setBusy(false)
      }
    }
  }
  const disabled = props.disabled || busy, pending = view?.status === 'pending' || view?.status === 'unknown'
  const stale = props.source.draftRevision !== props.draft.revision || props.source.projectionHash !== props.projection.projectionHash
  const eligible = props.candidate.fragments.length > 0 && props.candidate.fragments.every(fragment => {
    const decision = props.settings.sourceReview?.classifications.find(row => row.fragmentKey === fragment.fragmentKey)
    return decision?.purpose === 'knowledge' && decision.visibility === 'author-only'
  })
  const matched = view?.status === 'ready' && !stale && canonicalStringify(view.context?.candidate) === canonicalStringify(props.candidate)
    && canonicalStringify(view.context?.permissions) === canonicalStringify(permissions)
  const actors = props.projection.characters.map(row => ({key: row.resourceKey, label: row.label})), audiences = [{key: 'player', label: sfProjectCopy.text('/source_991e63fe292063b64ae00e6a')}, ...actors]
  const resources = chatProjectionResourcesV1(props.projection)
  const update = (target: ChatSourceUnitPermissionV1, patch: Partial<ChatSourceUnitPermissionV1>) => setPermissions(rows => rows.map(row => {
    if (row.fragmentKey !== target.fragmentKey || row.unitKey !== target.unitKey) return row
    const next = {...row, ...patch}; if (!next.discovery) delete next.discovery
    if (next.discovery) next.discovery = {...next.discovery, actorKeys: next.discovery.actorKeys.filter(key => !next.audienceKeys.includes(key))}
    return next
  }))
  let saved: ReturnType<typeof parseChatSourceUnitSetV1> | null = null, savedIssue = ''
  try {
    if (props.draft.sourceUnitsJson !== undefined) {
      saved = parseChatSourceUnitSetV1(JSON.parse(props.draft.sourceUnitsJson))
      if (!props.settings.sourceReview) throw new SfProjectCopyError("/source_06f1480989c2124dc35dbc14", '请重新确认来源资料')
      validateChatSourceUnitSetForProjectionV1(saved, props.projection, props.settings.sourceReview)
    }
  } catch (cause) {savedIssue = cause instanceof Error ? cause.message : String(cause)}
  return <section aria-label={sfProjectCopy.text("/source_c43ebb5fd0fda731f6abec40")} className="space-y-3 border-t border-border pt-3">
    <h5><SfProjectMessage id="/source_850d94d3afaa8ab9eb2653df" /></h5>
    <p><SfProjectMessage id="/source_5f7ad07843a913f014922dd2" /></p>
    {!eligible && <p><SfProjectMessage id="/source_cfbce325d2f724e7d53372cc" /></p>}
    {savedIssue && <p role="alert"><SfProjectMessage id="/source_ddcd631d55534b85bf30199d" params={{p0: (savedIssue)}} /></p>}
    {saved?.bundles.map((bundle, index) => <article key={bundle.candidate.fragments[0].fragmentKey} data-testid="chat-saved-source-units" className="rounded bg-bg-base p-2">
      <p><SfProjectMessage id="/source_bc23d3e8527b6d02fb787715" params={{p0: (index + 1), p1: (bundle.candidate.fragments.flatMap(row => row.facts.map(fact => fact.text)).join('；'))}} /></p>
      <button type="button" className="lf-action" disabled={(disabled) || !catalogAllowsAuthoring} onClick={() => void act(async () => {
        await removeChatSourceUnitBundleV1(props.scope, props.draft.revision, bundle.candidate.fragments.map(row => row.fragmentKey)); props.onConfirmed()
      })}><SfProjectMessage id="/source_789636ee890916335cd29a0e" /></button>
    </article>)}
    {permissions.map(permission => {
      const fact = props.candidate.fragments.find(row => row.fragmentKey === permission.fragmentKey)!.facts.find(row => row.key === permission.unitKey)!
      return <fieldset key={canonicalStringify([permission.fragmentKey, permission.unitKey])} className="space-y-2 rounded border border-border p-2">
        <legend>{fact.text}</legend>
        <p><SfProjectMessage id="/source_3e46b53a505db70602d2e018" /></p>
        {audiences.map(actor => <label key={actor.key} className="mr-3 inline-flex gap-1"><input type="checkbox" disabled={(disabled || stale) || !catalogAllowsAuthoring} checked={permission.audienceKeys.includes(actor.key)} onChange={event => update(permission, {audienceKeys: event.target.checked ? [...permission.audienceKeys, actor.key] : permission.audienceKeys.filter(key => key !== actor.key)})}/>{actor.label}</label>)}
        <label className="block"><SfProjectMessage id="/source_ad7bce32d52502995b0dca1a" params={{p0: (<input type="checkbox" disabled={(disabled || stale || !props.settings.narrative.permissions.maxDiscoveriesPerSituation) || !catalogAllowsAuthoring} checked={!!permission.discovery} onChange={event => update(permission,
          {discovery: event.target.checked ? {actorKeys: actors.filter(actor => !permission.audienceKeys.includes(actor.key)).slice(0, 1).map(actor => actor.key), condition: '', prerequisiteFragmentKeys: []} : undefined})}/>)}} /></label>
        {permission.discovery && <div className="space-y-2">
          <label className="block"><SfProjectMessage id="/source_4ee06c62a0c9a8f85d69869a" params={{p0: (<textarea className="w-full" maxLength={2000} disabled={(disabled || stale) || !catalogAllowsAuthoring} value={permission.discovery.condition} onChange={event => update(permission, {discovery: {...permission.discovery!, condition: event.target.value}})}/>)}} /></label>
          <fieldset><legend><SfProjectMessage id="/source_3b6e30adfa3051f0dd17a1a9" /></legend>{actors.filter(actor => !permission.audienceKeys.includes(actor.key)).map(actor => <label key={actor.key} className="mr-3 inline-flex gap-1"><input type="checkbox" disabled={(disabled || stale) || !catalogAllowsAuthoring} checked={permission.discovery!.actorKeys.includes(actor.key)} onChange={event => update(permission, {discovery: {...permission.discovery!, actorKeys: event.target.checked ? [...permission.discovery!.actorKeys, actor.key] : permission.discovery!.actorKeys.filter(key => key !== actor.key)}})}/>{actor.label}</label>)}</fieldset>
          <fieldset className="max-h-40 overflow-auto"><legend><SfProjectMessage id="/source_0aef3175a971ae9879e29013" /></legend>{resources.flatMap(resource => resource.fragments.map(fragment => {
            const rule = permission.discovery!, decision = props.settings.sourceReview?.classifications.find(row => row.fragmentKey === fragment.fragmentKey)
            const allowed = !props.candidate.fragments.some(row => row.fragmentKey === fragment.fragmentKey) && decision?.purpose === 'knowledge' && (decision.visibility === 'public' || decision.visibility === 'participants' && rule.actorKeys.every(key => decision.audienceKeys.includes(key)))
            const selected = rule.prerequisiteFragmentKeys.includes(fragment.fragmentKey)
            if (!allowed && !selected) return null
            return <label key={fragment.fragmentKey} className="block text-xs"><input type="checkbox" disabled={(disabled || stale || !allowed && !selected) || !catalogAllowsAuthoring} checked={selected} onChange={event => update(permission, {discovery: {...rule, prerequisiteFragmentKeys: event.target.checked ? [...rule.prerequisiteFragmentKeys, fragment.fragmentKey] : rule.prerequisiteFragmentKeys.filter(key => key !== fragment.fragmentKey)}})}/>{resource.label}：{fragment.valueJson}</label>
          }))}</fieldset>
        </div>}
      </fieldset>
    })}
    {error && <p role="alert" className="text-danger">{error}</p>}
    {busy && <p><SfProjectMessage id="/source_d8e54ce33b332817197f5c86" /></p>}
    <button type="button" className="lf-action" disabled={(disabled || stale || !eligible || pending || view?.status === 'ready' || !isAIConfigReady(config)) || !catalogAllowsAuthoring} onClick={() => void act(() => reviewChatSourceUnitConfirmationV1({scope: props.scope, request: {source: props.source, candidate: props.candidate, permissions}, config}))}><SfProjectMessage id="/source_39a4ea1b96de93b25ce27d2c" /></button>
    <button type="button" className="lf-action" disabled={(disabled || !matched || !view?.result?.passed) || !catalogAllowsAuthoring} onClick={() => void act(async () => {
      await adoptChatSourceUnitConfirmationV1({scope: props.scope, runId: view!.runId, expectedCandidateHash: view!.candidateHash!, candidate: props.candidate, permissions}); props.onConfirmed()
    })}><SfProjectMessage id="/source_c8e762fc3c040aef490c24fb" /></button>
    {view && <div data-testid="chat-source-unit-confirmation-result">
      {view.status === 'ready' && <p>{matched ? <SfProjectMessage2 id="/source_f9ef591dfad42d740c208739" /> : <SfProjectMessage2 id="/source_8105122b1d09fd3088b4cda7" />}</p>}
      {view.status === 'adopted' && <p><SfProjectMessage id="/source_b2f9d724a45011989df064d7" /></p>}
      {pending && <p><SfProjectMessage id="/source_25b8be330c369d6ad8c6574f" /></p>}
      {view.status === 'stale' && <p><SfProjectMessage id="/source_c62b89cf7303926668d98cd7" /></p>}
      {view.failure && <SourceRunFailure failure={view.failure} pending={view.status === 'pending'}/>}
      {view.result?.artifact.issues.map(issue => <ChatReviewIssue key={issue.code} issue={issue} hasReport={!!view.result?.report} />)}
      {view.result?.report && <details><summary><SfProjectMessage id="/source_bd82a27ab03969aa14aa5878" /></summary>
        {view.result.report.interpretation.fragments.map(row => <p key={row.fragmentKey}><SfProjectMessage id="/source_7df909d11ad6d77a2a4953ac" params={{p0: (row.complete ? getSfHelperCopy().text("/source_636e01e0493f5a9244c19d01") : getSfHelperCopy().text("/source_18c9e97fd010fbaf74c504c2")), p1: (row.reason), p2: (row.facts.map(fact => `；${fact.reason}`).join('')), p3: (row.constraints.map(item => `；${item.reason}`).join(''))}} /></p>)}
        {view.result.report.permissions.map(row => <p key={canonicalStringify([row.fragmentKey, row.unitKey])}><SfProjectMessage id="/source_71974528accf58512413c67f" params={{p0: (row.initialKnowledgeFaithful ? getSfHelperCopy().text("/source_636e01e0493f5a9244c19d01") : getSfHelperCopy().text("/source_18c9e97fd010fbaf74c504c2")), p1: (row.discoverySupported ? getSfHelperCopy().text("/source_636e01e0493f5a9244c19d01") : getSfHelperCopy().text("/source_18c9e97fd010fbaf74c504c2")), p2: (row.reason)}} /></p>)}
      </details>}
      {pending && <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(() => recoverChatSourceUnitConfirmationV1(props.scope, view.runId))}><SfProjectMessage id="/source_3fd13a96e4ab41f5a328beb6" /></button>}
      {['pending', 'unknown', 'ready', 'stale'].includes(view.status) && <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(() => cancelChatSourceUnitConfirmationV1(props.scope, view.runId))}><SfProjectMessage id="/source_5ab3a1017c3c4d1fb2324534" /></button>}
    </div>}
  </section>
}
