import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import {useRef, useState} from 'react'
import type {CharacterInteractionRuntimeState, WorkspaceScope} from '../../lib/types'
import {chatMemoryPlayerViewV1, readChatMemoryManagementPlanV1,
  type ChatMemoryManagementPlanV1, type ChatMemoryManagementActionV1, type ChatMemoryPlayerViewV1} from '../../lib/character-interaction/memory-management'

const button = 'rounded border border-border px-3 py-2 text-xs hover:bg-bg-hover disabled:opacity-40'
const field = 'mt-1 w-full rounded border border-border bg-bg-base px-3 py-2 text-sm'
function speakerLabel(source: ChatMemoryPlayerViewV1['sources'][number], copy: ReturnType<typeof useSfProjectCopy>) {
  return source.fromPlayer ? copy.text('/source_b759182aa16e08708bd19acb') : source.speaker ?? copy.text('/source_e785557eb7350c3edc9e9571')
}

type Props = {scope: WorkspaceScope; sessionId: number; interaction: CharacterInteractionRuntimeState; sequence: number; disabled: boolean;
  onApply: (plan: ChatMemoryManagementPlanV1, action: ChatMemoryManagementActionV1) => Promise<void>}

export default function MemoryPanel(props: Props) {
  const copy = useSfProjectCopy()
  const legacyNotice = copy.text('/source_9ecd542cbdcd52ef2f289161')
  const kindLabels = {
    'scene-summary': copy.text('/source_1dae57cc0be4110357212754'),
    'key-memory': copy.text('/source_e65494ad8bf4cad9e4c016ab'),
    commitment: copy.text('/source_a2335f3879b766e8ae45ece6'),
    secret: copy.text('/source_062a2931da683a9897c5a0b5'),
    conflict: copy.text('/source_4ade93319dec35c842ab01f9'),
    gift: copy.text('/source_bd2214d95e800c4fcbd317f1'),
  }
  const statusLabels = {
    proposed: copy.text('/source_0bf3a4f69b03769a8f0fd885'),
    accepted: copy.text('/source_fa48e89389404e60ab8cddfd'),
    disabled: copy.text('/source_a8c3698b5b8c485d8bd403c2'),
    revoked: copy.text('/source_7c50995dd29c50a32d736c8f'),
    rejected: copy.text('/source_690ca23caf06204ab313a9c1'),
    superseded: copy.text('/source_aec3eb10b79767416c2dcc14'),
  }
  const [plan, setPlan] = useState<ChatMemoryManagementPlanV1 | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useSfProjectMessageState('')
  const cards = useRef(new Map<string, HTMLElement>())
  const entries = props.interaction.memories.map(m => chatMemoryPlayerViewV1(props.interaction, m)).filter((m): m is ChatMemoryPlayerViewV1 => m !== null)
  const current = entries.filter(m => ['accepted', 'disabled', 'proposed'].includes(m.status))
  const history = entries.filter(m => !['accepted', 'disabled', 'proposed'].includes(m.status))
  const disabled = props.disabled || pending
  async function perform(action: () => Promise<void>) {
    if (disabled) return
    setPending(true); setError('')
    try {await action()} catch (reason) {setError(preserveSfProjectMessage(reason, reason instanceof Error ? reason.message : String(reason)))}
    finally {setPending(false)}
  }
  const read = (memoryId: string) => readChatMemoryManagementPlanV1(props.scope, props.sessionId, memoryId)
  const apply = (item: ChatMemoryPlayerViewV1, action: ChatMemoryManagementActionV1) => perform(async () => {await props.onApply(await read(item.memoryId), action)})
  function followCorrection(memoryId: string) {
    const target = cards.current.get(memoryId)
    if (!target) return
    const historyGroup = target.closest('details')
    if (historyGroup) historyGroup.open = true
    target.scrollIntoView({block: 'center'})
    target.focus({preventScroll: true})
  }
  function card(item: ChatMemoryPlayerViewV1, historical = false) {
    const replacement = entries.find(entry => entry.memoryId === item.replacedBy)
    return <article key={item.memoryId} data-testid="chat-memory-entry" data-memory-id={item.memoryId} tabIndex={-1}
      ref={element => {if (element) cards.current.set(item.memoryId, element); else cards.current.delete(item.memoryId)}}
      className="space-y-2 rounded border border-border bg-bg-base p-3 text-sm focus:outline focus:outline-2 focus:outline-accent">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong>{item.participantName ?? copy.text('/source_7bf7da0483e69212a3e9a6b8')} · {kindLabels[item.kind]}</strong><span className="text-xs text-text-muted">{statusLabels[item.status]}</span></div>
      <p className="whitespace-pre-wrap break-words text-text-secondary">{item.content ?? legacyNotice}</p>
      {item.authoredByPlayer && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_a9fac2ac4d86ab85562ab4fd" /></p>}
      {item.playerPinned && <p className="text-xs text-accent"><SfProjectMessage id="/source_176b5e168c652a22ceddfa48" /></p>}
      <details className="text-xs"><summary className="cursor-pointer py-1 text-accent"><SfProjectMessage id="/source_3565054f080ef7f71a1249d3" params={{p0: (item.sources.length)}} /></summary><div className="mt-2 space-y-2">{item.sources.map(source => <blockquote key={source.messageId} className="border-l-2 border-border pl-3">
        <p className="mb-1 text-text-muted">{speakerLabel(source, copy)}{source.replaced ? <SfProjectMessage2 id="/source_a52e8d788466e1134bc40d66" /> : ''}</p><p className="whitespace-pre-wrap break-words">{source.text}</p>
      </blockquote>)}</div></details>
      {historical ? <p className="text-xs text-text-muted">{item.status === 'superseded' ? <SfProjectMessage2 id="/source_2445f6f614fbbac682a559ca" /> : <SfProjectMessage2 id="/source_12f2ee1232fe0bec4da7c8bb" />}</p> : <div className="flex flex-wrap gap-2">
        {item.status === 'proposed' && <><button className={button} disabled={disabled || !item.reviewed} onClick={() => void apply(item, {kind: 'accept'})}><SfProjectMessage id="/source_6f6004072ae719c784673f59" /></button><button className={button} disabled={disabled} onClick={() => void apply(item, {kind: 'reject'})}><SfProjectMessage3 id="/source_1623d1c8727acd2c96607a08" /></button></>}
        <button className={button} disabled={disabled || plan !== null} onClick={() => void perform(async () => {setPlan(await read(item.memoryId))})}>{item.status === 'proposed' ? <SfProjectMessage2 id="/source_26dcfed567f1d0c03f34fac2" /> : <SfProjectMessage2 id="/source_432abbd06eb4f409622ef8d7" />}</button>
        {item.status === 'accepted' && <button className={button} disabled={disabled} onClick={() => void apply(item, {kind: 'disable'})}><SfProjectMessage id="/source_4e6fd0e28c55860b8905d8ed" /></button>}
        {item.status === 'disabled' && <button className={button} disabled={disabled || item.sources.some(s => s.replaced)} onClick={() => void apply(item, {kind: 'enable'})}><SfProjectMessage id="/source_03544575037057b0f94150ca" /></button>}
        {props.interaction.chatNarrative && ['accepted', 'disabled'].includes(item.status) && <button className={button}
          disabled={disabled || !item.playerPinned && (item.content === null || item.sources.some(s => s.replaced))}
          onClick={() => void apply(item, {kind: item.playerPinned ? 'unpin' : 'pin'})}>{item.playerPinned ? <SfProjectMessage2 id="/source_20590a6a7b9a6ab98794d0a3" /> : <SfProjectMessage2 id="/source_4256e5b65ff71a8ab785ba6d" />}</button>}
        {['accepted', 'disabled'].includes(item.status) && <button className={button} disabled={disabled} onClick={() => void apply(item, {kind: 'revoke'})}><SfProjectMessage id="/source_bf2fa345636549a6e81aac19" /></button>}
      </div>}
      {replacement && <button type="button" className={button} onClick={() => followCorrection(replacement.memoryId)}><SfProjectMessage id="/source_131a434de409f7f67ee6083b" params={{p0: (statusLabels[replacement.status])}} /></button>}
      {item.sources.some(s => s.replaced) && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_c2d6c09828ffbf85ee188a48" /></p>}
    </article>
  }
  return <div data-testid="chat-memory-panel" className="min-w-0 rounded border border-border bg-bg-surface p-4">
    <h2 className="text-sm font-semibold"><SfProjectMessage id="/source_55fe9730a0b5ddcf0c364430" /></h2>
    <p className="mb-3 mt-1 text-xs text-text-muted"><SfProjectMessage id="/source_0966074942962527ba3fab5f" /></p>
    {props.interaction.chatNarrative && <p className="mb-3 text-xs text-text-muted"><SfProjectMessage id="/source_84674ab3340d36749e2eb7ee" /></p>}
    {error && <p role="alert" className="mb-3 break-words text-sm text-danger">{error}</p>}
    {plan && <MemoryEditor key={plan.memory.memoryId} plan={plan} stale={props.sequence !== plan.baseSequence} disabled={disabled}
      onRefresh={() => perform(async () => {setPlan(await read(plan.memory.memoryId))})}
      onCancel={() => {setPlan(null); setError('')}}
      onSave={action => perform(async () => {await props.onApply(plan, action); setPlan(null)})} />}
    <div className="space-y-3">{current.map(item => card(item))}</div>
    {!current.length && <p className="text-sm text-text-muted"><SfProjectMessage id="/source_15c2873c9f6987de9cbe0aec" /></p>}
    {!!history.length && <details className="mt-4"><summary className="cursor-pointer py-2 text-sm"><SfProjectMessage id="/source_92902dd0985123535c8cda93" params={{p0: (history.length)}} /></summary><div className="mt-2 space-y-3">{history.map(item => card(item, true))}</div></details>}
  </div>
}

function MemoryEditor(props: {plan: ChatMemoryManagementPlanV1; stale: boolean; disabled: boolean; onCancel: () => void;
  onRefresh: () => Promise<void>; onSave: (action: Extract<ChatMemoryManagementActionV1, {kind: 'correct'}>) => Promise<void>}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const {plan} = props
  const [content, setContent] = useState(plan.memory.content ?? '')
  const [selected, setSelected] = useState(plan.memory.sources.filter(s => !s.replaced).map(s => s.sequence))
  const [excerpt, setExcerpt] = useState(plan.memory.excerpt)
  const [editedReason, setReason] = useState<string | null>(null)
  const reason = editedReason ?? sfProjectCopy.text('/source_645be0d414fd9f6d9a97b269')
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(20)
  const candidates = plan.availableSources.filter(s => `${speakerLabel(s, sfProjectCopy)}\n${s.text}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const missingSource = selected.some(sequence => !plan.availableSources.some(s => s.sequence === sequence))
  const excerptValid = excerpt.trim().length > 0 && plan.availableSources.some(s => selected.includes(s.sequence) && s.text.includes(excerpt.trim()))
  const retired = !['accepted', 'disabled', 'proposed'].includes(plan.memory.status)
  const valid = content.trim().length > 0 && selected.length > 0 && reason.trim().length > 0 && excerptValid && !missingSource && !retired
  const toggle = (sequence: number) => setSelected(current => current.includes(sequence) ? current.filter(s => s !== sequence) : [...current, sequence])
  return <form data-testid="chat-memory-editor" className="mb-4 space-y-3 rounded border border-accent/40 bg-bg-base p-3" onSubmit={event => {event.preventDefault(); if (valid && !props.disabled && !props.stale) void props.onSave({kind: 'correct', content, sourceEventSequences: selected, evidenceExcerpt: excerpt, reason})}}>
    <h3 className="font-semibold"><SfProjectMessage id="/source_7e62e9bc1898046096425072" params={{p0: (plan.memory.participantName ?? sfProjectCopy.text('/source_7bf7da0483e69212a3e9a6b8'))}} /></h3>
    {!plan.memory.content && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_a5fe6e22de732861ad926e16" /></p>}
    <label className="block text-sm"><SfProjectMessage id="/source_adc84103b84901f875c2ef68" params={{p0: (<textarea disabled={props.disabled} aria-label={sfProjectCopy.text("/source_fbea8d1c9834d2a45c55df68")} className={field} rows={4} maxLength={8000} value={content} onChange={event => setContent(event.target.value)} />)}} /></label>
    <fieldset className="space-y-2"><legend className="text-sm"><SfProjectMessage id="/source_dfaf7f9e1fddc1f4c0197eb1" params={{p0: (selected.length)}} /></legend>
      <input disabled={props.disabled} className={field} aria-label={sfProjectCopy.text("/source_088d17af5b504c0893a50dfb")} placeholder={sfProjectCopy.text("/source_7ed938f33d944a3ccbb6b783")} value={query} onChange={event => {setQuery(event.target.value); setShown(20)}} />
      <div className="max-h-64 space-y-2 overflow-y-auto">{candidates.slice(0, shown).map((source, index) => <label key={source.messageId} className="flex items-start gap-2 rounded border border-border p-2 text-xs">
        <input disabled={props.disabled} type="checkbox" aria-label={sfProjectCopy2.text("/source_d00118727550e2c163240109", {p0: (`${(index + 1)}`), p1: (`${(speakerLabel(source, sfProjectCopy))}`)})} className="mt-0.5 shrink-0" checked={selected.includes(source.sequence)} onChange={() => toggle(source.sequence)} />
        <span className="min-w-0"><strong>{speakerLabel(source, sfProjectCopy)}</strong><span className="mt-1 block whitespace-pre-wrap break-words">{source.text}</span></span>
      </label>)}</div>
      {candidates.length > shown && <button type="button" className={button} onClick={() => setShown(n => n + 20)}><SfProjectMessage id="/source_487cab5d856bded20e62331e" params={{p0: (candidates.length - shown)}} /></button>}
      {!candidates.length && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_a1020f5acf3b22c0fe6d2581" /></p>}
      {missingSource && <p className="text-xs text-danger"><SfProjectMessage id="/source_75cf5fb840cc7173cd3660ef" /></p>}
      {missingSource && <button type="button" className={button} onClick={() => setSelected(current => current.filter(s => plan.availableSources.some(m => m.sequence === s)))}><SfProjectMessage id="/source_eae4feb81fd9d6b3073f46ba" /></button>}
    </fieldset>
    <label className="block text-sm"><SfProjectMessage id="/source_479e2c76f3a471a5b4cb1ea1" params={{p0: (<textarea disabled={props.disabled} aria-label={sfProjectCopy.text("/source_bd0f3325398eb3c182f206b4")} className={field} rows={2} maxLength={1000} value={excerpt} onChange={event => setExcerpt(event.target.value)} />)}} /></label>
    {!excerptValid && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_2a9f4fa174f39b9b410bd5e9" /></p>}
    <label className="block text-sm"><SfProjectMessage id="/source_10caf8c09aac93543870b9fd" params={{p0: (<input disabled={props.disabled} aria-label={sfProjectCopy.text("/source_2d7ddcf8d90eec83105323fa")} className={field} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} />)}} /></label>
    <p className="text-xs text-text-muted"><SfProjectMessage id="/source_cbd624e5bb1808b5c7189a44" params={{p0: (plan.memory.status === 'disabled' ? getSfHelperCopy().text("/source_f551d6ed3c647eacac6c3799") : getSfHelperCopy().text("/source_419b5a39079f4a81affefcd6"))}} /></p>
    {(props.stale || retired) && <p role="status" className="text-xs text-warning">{retired ? <SfProjectMessage2 id="/source_3ae7dc96dd00b47724ae1020" /> : <SfProjectMessage2 id="/source_f083841f650dc25bbf97a8b2" />}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="submit" className={`${button} text-accent`} disabled={props.disabled || props.stale || !valid}>{plan.memory.status === 'proposed' ? <SfProjectMessage2 id="/source_5d98f930e4ff8425e2bc4105" /> : <SfProjectMessage2 id="/source_46edd6012441ed67c346453c" />}</button>
      <button type="button" className={button} disabled={props.disabled} onClick={() => void props.onRefresh()}><SfProjectMessage id="/source_789f8cd986e9dc396fbb6ea0" /></button>
      <button type="button" className={button} disabled={props.disabled} onClick={props.onCancel}><SfProjectMessage id="/source_275284257b18750e37823d81" /></button>
    </div>
  </form>
}
