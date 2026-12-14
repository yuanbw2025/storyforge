import { useTranslation } from '../../i18n'
import { productProductionText } from '../../i18n/product-production'
import { chatRoleTraitLabels } from '../../i18n/chat-creation-labels'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { evaluateCurrentProductEntryV1 } from '../../lib/product/product-catalog'
import SourceRunFailure from './SourceRunFailure'
import {useEffect, useRef, useState} from 'react'
import {useAIConfigStore} from '../../stores/ai-config'
import {isAIConfigReady} from '../../lib/ai/config-readiness'
import {generateChatRoleProfileCandidateV1, readLatestChatRoleProfileRunV1, adoptChatRoleProfileCandidateV1, recoverChatRoleProfileRunV1, cancelChatRoleProfileRunV1, type ChatRoleProfileRunViewV1} from '../../lib/character-interaction/role-profile-harness'
import type {WorkspaceScope} from '../../lib/types'
import type {ChatAuthoringDraftV1, ChatAuthoringSettings} from '../../lib/character-interaction/authoring-contract'
import type {ChatSourceProjectionDraftV1} from '../../lib/character-interaction/source-projection'
import {readChatSourceReviewContextV1, type ChatSourceReviewContextV1} from '../../lib/character-interaction/source-review-context'
import {parseChatRoleProfileSetV1, validateChatRoleProfilesForSourceV1, type ChatRoleProfileCandidateV1} from '../../lib/character-interaction/role-profile'
import {confirmChatRoleProfileV1, removeChatRoleProfileV1} from '../../lib/character-interaction/role-profile-store'

type Trait = ChatRoleProfileCandidateV1['traits'][number]
const blank = (): Trait => ({kind: 'value', text: '', evidence: [{fragmentKey: '', quote: ''}]})
export default function RoleProfiles(props: {
  scope: WorkspaceScope; draft: ChatAuthoringDraftV1; settings: ChatAuthoringSettings
  projection: ChatSourceProjectionDraftV1; selectedKeys: string[]; disabled: boolean; onConfirmed: () => void
}) {
  const { lang } = useTranslation()
  const traitLabels = chatRoleTraitLabels(lang)
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const catalogAllowsAuthoring = evaluateCurrentProductEntryV1('upper.character-interaction').enterable
  const config = useAIConfigStore(state => state.config)
  const [view, setView] = useState<ChatRoleProfileRunViewV1 | null>(null)
  const [aiOrigin, setAIOrigin] = useState<{runId: number; candidateHash: string} | null>(null)
  const [actorKey, setActorKey] = useState('')
  const [context, setContext] = useState<ChatSourceReviewContextV1 | null>(null)
  const [traits, setTraits] = useState<Trait[]>([])
  const [busy, setBusy] = useState(false), [error, setError] = useSfProjectMessageState('')
  const epoch = useRef({value: 0}).current
  const {projectId, worldId, workId} = props.scope
  useEffect(() => {
    const ticket = ++epoch.value
    setContext(null); setTraits([]); setActorKey(''); setBusy(false); setError(''); setAIOrigin(null); setView(null)
    void readLatestChatRoleProfileRunV1({projectId, worldId, workId}).then(next => {if (ticket === epoch.value) setView(next)})
      .catch(cause => {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))})
    return () => {epoch.value++}
  }, [epoch, projectId, worldId, workId, props.draft.revision, props.projection.projectionHash, setError])
  let saved: ReturnType<typeof parseChatRoleProfileSetV1> | undefined, invalid = ''
  try {saved = props.draft.roleProfilesJson === undefined ? undefined : parseChatRoleProfileSetV1(JSON.parse(props.draft.roleProfilesJson))}
  catch (cause) {invalid = cause instanceof Error ? cause.message : String(cause)}
  const act = async (action: (ticket: number) => Promise<void>) => {
    const ticket = ++epoch.value; setBusy(true); setError('')
    try {await action(ticket)} catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally {if (ticket === epoch.value) {
      try {const next = await readLatestChatRoleProfileRunV1(props.scope); if (ticket === epoch.value) setView(next)}
      catch (cause) {if (ticket === epoch.value) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
      if (ticket === epoch.value) setBusy(false)
    }}
  }
  const prepare = (key: string, fragmentKeys: string[], candidate?: ChatRoleProfileCandidateV1) => act(async ticket => {
    const next = await readChatSourceReviewContextV1(props.scope, {actorKey: key, fragmentKeys, draftRevision: props.draft.revision, projectionHash: props.projection.projectionHash})
    if (ticket === epoch.value) {setAIOrigin(null); setActorKey(key); setContext(next); setTraits(candidate ? structuredClone(candidate.traits) : [blank()])}
  })
  const change = (index: number, patch: Partial<Trait>) => setTraits(rows => rows.map((row, i) => i === index ? {...row, ...patch} : row))
  const disabled = busy || props.disabled
  const unfinished = !!view && ['ready', 'pending', 'unknown', 'stale'].includes(view.status)
  return <section aria-label={sfProjectCopy.text("/source_563070c4840e46bf7896a999")} className="space-y-3 rounded border border-border p-3">
    <h5><SfProjectMessage id="/source_563070c4840e46bf7896a999" /></h5>
    <p><SfProjectMessage id="/source_339348df2908bec24bf79993" /></p>
    <p><SfProjectMessage id="/source_c80282889cc93df3f0fb4d89" /></p>
    {invalid && <p role="alert" className="text-danger">{invalid}</p>}
    {saved?.profiles.map(profile => {
      const label = props.projection.characters.find(row => row.resourceKey === profile.actorKey)?.label ?? getSfHelperCopy().text("/source_a10b37d73b145381d63b347a")
      let issue = ''
      try {
        if (props.settings.version === 1 || !props.settings.sourceReview) throw new SfProjectCopyError("/source_53886d28df32f6df102c97f6", '须重新确认资料知情范围')
        validateChatRoleProfilesForSourceV1({...saved!, profiles: [profile]}, props.projection, props.settings.sourceReview)
      } catch (cause) {issue = cause instanceof Error ? cause.message : String(cause)}
      return <article key={profile.actorKey} data-testid="chat-role-profile" className="space-y-2 rounded bg-bg-base p-3">
        <strong><SfProjectMessage id="/source_58f8da6893f22e7d40d3235b" params={{p0: (label)}} /></strong>
        {issue && <p role="status" className="text-danger"><SfProjectMessage id="/source_0e176d3ba8b69d45dbfda216" params={{p0: (issue)}} /></p>}
        {profile.candidate.traits.map((trait, index) => <div key={index}><p>{traitLabels[trait.kind]}{productProductionText(lang, 'labelSeparator')}{trait.text}</p>{trait.evidence.map((evidence, i) => <blockquote className="border-l-2 border-border pl-3 text-xs" key={i}>{evidence.quote}</blockquote>)}</div>)}
        <button type="button" className="lf-action" disabled={(disabled) || !catalogAllowsAuthoring} onClick={() => void prepare(profile.actorKey, profile.sourceFragments.map(row => row.fragmentKey), profile.candidate)}><SfProjectMessage id="/source_d1498e88aff7101f9da9e1f8" params={{p0: (label)}} /></button>
        <button type="button" className="lf-action" disabled={(disabled) || !catalogAllowsAuthoring} onClick={() => void act(async () => {await removeChatRoleProfileV1(props.scope, props.draft.revision, profile.actorKey); props.onConfirmed()})}><SfProjectMessage id="/source_a2cec6811dbd2feca40029ce" params={{p0: (label)}} /></button>
      </article>
    })}
    <label><SfProjectMessage id="/source_bba1fea447e3d564ca0a2e8c" params={{p0: (<select aria-label={sfProjectCopy.text("/source_97a139e6a5f685103305acc5")} disabled={(disabled) || !catalogAllowsAuthoring} value={actorKey} onChange={event => {setActorKey(event.target.value); setContext(null); setTraits([]); setAIOrigin(null)}}>
      <option value=""><SfProjectMessage3 id="/source_2e20ea3b653604f496b72f4a" /></option>{props.projection.characters.map(row => <option key={row.resourceKey} value={row.resourceKey}>{row.label}</option>)}
    </select>)}} /></label>
    <p><SfProjectMessage id="/source_050d923d5b7e614b86b04a3f" params={{p0: (props.selectedKeys.length)}} /></p>
    <button type="button" className="lf-action" disabled={(disabled || !actorKey || !props.selectedKeys.length || props.selectedKeys.length > 12) || !catalogAllowsAuthoring}
      onClick={() => void prepare(actorKey, [...props.selectedKeys])}><SfProjectMessage id="/source_e0ab6be04788b8cf4e39874f" /></button>
    {!isAIConfigReady(config) && <p><SfProjectMessage id="/source_ce97308c78c56d6bb9356518" /></p>}
    <button type="button" className="lf-action" disabled={(disabled || unfinished || !isAIConfigReady(config) || !actorKey || !props.selectedKeys.length || props.selectedKeys.length > 12) || !catalogAllowsAuthoring}
      onClick={() => void act(async () => {await generateChatRoleProfileCandidateV1({scope: props.scope, request: {actorKey, fragmentKeys: [...props.selectedKeys], draftRevision: props.draft.revision, projectionHash: props.projection.projectionHash}, config})})}><SfProjectMessage id="/source_eac07db89da294c5b25b8b83" /></button>
    {view && <div className="space-y-2" data-testid="chat-role-profile-candidate">
      {view.status === 'unknown' && <p role="status"><SfProjectMessage id="/source_0eb54924549230a749dc1df4" /></p>}
      {view.status === 'pending' && !view.failure && <p role="status"><SfProjectMessage id="/source_6b242ae150b4e40ba0421c0f" /></p>}
      {view.status === 'stale' && <p role="status"><SfProjectMessage id="/source_e719a69a386a1a1cacc8579b" /></p>}
      {view.status === 'adopted' && <p role="status"><SfProjectMessage id="/source_86ff60961639d96b8b279835" /></p>}
      {view.status === 'cancelled' && <p><SfProjectMessage id="/source_f8f1a2ec8e9ec2c3a1a62582" /></p>}
      {view.failure && <SourceRunFailure failure={view.failure} pending={view.status === 'pending'}/>}
      {view.status === 'blocked' && !view.failure && <p role="status"><SfProjectMessage id="/source_50d6cc442bf31838d73c2a20" /></p>}
      {view.result?.artifact.issues.map(issue => <p key={issue.code} className={issue.severity === 'error' ? 'text-danger' : 'text-text-muted'}>{issue.message}</p>)}
      {view.result && <details><summary><SfProjectMessage id="/source_0ab56ce45009fc1c3cb00b71" /></summary><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{view.result.artifact.originalText}</pre></details>}
      {view.status === 'ready' && view.result?.candidate && view.context && view.candidateHash && <button type="button" className="lf-action" disabled={(disabled) || !catalogAllowsAuthoring} onClick={() => {
        setContext(structuredClone(view.context!)); setTraits(structuredClone(view.result!.candidate!.traits)); setActorKey(view.context!.perspective!.actorKey)
        setAIOrigin({runId: view.runId, candidateHash: view.candidateHash!}); setError('')
      }}><SfProjectMessage id="/source_6cf9e449a46f4783cf0afb71" /></button>}
      {view.status === 'pending' && (view.result || view.failure) && <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(async () => {await recoverChatRoleProfileRunV1(props.scope, view.runId)})}>{view.failure ? <SfProjectMessage2 id="/source_b67fa0613a709a66d581bdbd" /> : <SfProjectMessage2 id="/source_02d285b6afbeb61f8c884757" />}</button>}
      {unfinished && <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(async () => {await cancelChatRoleProfileRunV1(props.scope, view.runId); setAIOrigin(null); setContext(null); setTraits([])})}><SfProjectMessage id="/source_9029c911c97e9e6965f49a98" /></button>}
      {unfinished && <button type="button" className="lf-action" disabled={disabled} onClick={() => void act(async () => undefined)}><SfProjectMessage id="/source_92ebacfbfdea19bfce79ada0" /></button>}
    </div>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    {context && <div className="space-y-3">
      <p><SfProjectMessage id="/source_f09c5b3670577b7cfbede265" params={{p0: (props.projection.characters.find(row => row.resourceKey === context.perspective?.actorKey)?.label)}} /></p>
      {traits.map((trait, index) => <fieldset key={index} className="space-y-2 rounded border border-border p-3" data-testid="chat-role-trait-editor">
        <legend><SfProjectMessage id="/source_769df047a84d29dd701f9bdb" params={{p0: (index + 1)}} /></legend>
        <label><SfProjectMessage id="/source_e43ab760692c4f93c8588610" params={{p0: (<select aria-label={sfProjectCopy2.text("/source_76772df535de1eb2b8c908b3", {p0: (`${(index + 1)}`)})} disabled={(disabled) || !catalogAllowsAuthoring} value={trait.kind} onChange={event => change(index, {kind: event.target.value as Trait['kind']})}>{Object.entries(traitLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>)}} /></label>
        <label className="block"><SfProjectMessage id="/source_6a8c092d5d22c0df56f385cc" params={{p0: (<textarea className="w-full" aria-label={sfProjectCopy2.text("/source_8874f3fbbc609984d7687c1f", {p0: (`${(index + 1)}`)})} maxLength={600} disabled={(disabled) || !catalogAllowsAuthoring} value={trait.text} onChange={event => change(index, {text: event.target.value})}/>)}} /></label>
        {trait.evidence.map((evidence, evidenceIndex) => {
          const source = context.fragments.find(row => row.fragmentKey === evidence.fragmentKey)
          const quoteValue: unknown = source ? JSON.parse(source.valueJson) : null
          const update = (patch: Partial<Trait['evidence'][number]>) => change(index, {evidence: trait.evidence.map((row, i) => i === evidenceIndex ? {...row, ...patch} : row)})
          return <div key={evidenceIndex} className="space-y-2">
            <label><SfProjectMessage id="/source_34c856956da64020d3707bb3" params={{p0: (<select aria-label={sfProjectCopy2.text("/source_baca2d935764e0b962362c01", {p0: (`${(index + 1)}`), p1: (`${(evidenceIndex + 1)}`)})} disabled={(disabled) || !catalogAllowsAuthoring} value={evidence.fragmentKey} onChange={event => update({fragmentKey: event.target.value, quote: ''})}>
              <option value=""><SfProjectMessage id="/source_663973e04d9be1f035005c79" /></option>{context.fragments.map((row, i) => <option key={row.fragmentKey} value={row.fragmentKey}><SfProjectMessage id="/source_b306409e7b1e7e8e1d39fbaf" params={{p0: (i + 1), p1: (row.resourceKey === context.perspective!.actorKey ? getSfHelperCopy().text("/source_1b13f8bc82f90753a4994476") : getSfHelperCopy().text("/source_b628dd086068eb383d6a140d")), p2: (row.pointer)}} /></option>)}
            </select>)}} /></label>
            {source && <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs">{typeof quoteValue === 'string' ? quoteValue : source.valueJson}</pre>}
            <label className="block"><SfProjectMessage id="/source_a56fb373999574f7c327f635" params={{p0: (<textarea aria-label={sfProjectCopy2.text("/source_e6defeb3abac93e1ac47eb26", {p0: (`${(index + 1)}`), p1: (`${(evidenceIndex + 1)}`)})} className="w-full" disabled={(disabled) || !catalogAllowsAuthoring} maxLength={800} value={evidence.quote} onChange={event => update({quote: event.target.value})}/>)}} /></label>
            {trait.evidence.length > 1 && <button type="button" className="lf-action" disabled={(disabled) || !catalogAllowsAuthoring} onClick={() => change(index, {evidence: trait.evidence.filter((_, i) => i !== evidenceIndex)})}><SfProjectMessage id="/source_1dd41baa5aa737fe614820e6" params={{p0: (evidenceIndex + 1)}} /></button>}
          </div>
        })}
        <button type="button" className="lf-action" disabled={(disabled || trait.evidence.length >= 4) || !catalogAllowsAuthoring} onClick={() => change(index, {evidence: [...trait.evidence, {fragmentKey: '', quote: ''}]})}><SfProjectMessage id="/source_cd92532a36d32a0cc7d15199" /></button>
        <button type="button" className="lf-action" disabled={(disabled) || !catalogAllowsAuthoring} onClick={() => setTraits(rows => rows.filter((_, i) => i !== index))}><SfProjectMessage id="/source_871c2fcf97a19ac8e00c987d" params={{p0: (index + 1)}} /></button>
      </fieldset>)}
      <p><SfProjectMessage id="/source_90a113ceabf20274f2c12190" params={{p0: (traits.reduce((sum, row) => sum + row.text.length, 0))}} /></p>
      <button type="button" className="lf-action" disabled={(disabled || traits.length >= 12) || !catalogAllowsAuthoring} onClick={() => setTraits(rows => [...rows, blank()])}><SfProjectMessage id="/source_4a4450dd5917f10d7b08ea00" /></button>
      <button type="button" className="lf-action lf-action-primary" disabled={(disabled || !traits.length) || !catalogAllowsAuthoring} onClick={() => void act(async () => {
        if (aiOrigin) await adoptChatRoleProfileCandidateV1({scope: props.scope, runId: aiOrigin.runId, expectedCandidateHash: aiOrigin.candidateHash, candidate: {traits}})
        else await confirmChatRoleProfileV1(props.scope, {draftRevision: context.draftRevision, projectionHash: context.projectionHash, actorKey: context.perspective!.actorKey, fragmentKeys: context.fragments.map(row => row.fragmentKey)}, {traits})
        props.onConfirmed()
      })}><SfProjectMessage id="/source_d608e769b7f42739132da353" /></button>
    </div>}
  </section>
}
