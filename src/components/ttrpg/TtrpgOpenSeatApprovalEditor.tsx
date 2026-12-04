import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useSyncExternalStore } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { TtrpgOpenAuthoringSeatPlanV1 } from '../../lib/ttrpg/open-authoring-seat-plan'
import type { TtrpgOpenCompanionPolicyV1 } from '../../lib/ttrpg/open-contract'
import { beginSeatApprovalDraft, proposeSeatApprovalDraft, readSeatApprovalDraft, removedSeatApprovalKeys,
  reviewSeatApprovalDraft, seatApprovalOwnerKey, subscribeSeatApprovalDraft, updateSeatApprovalDraft,
  matchesSeatApprovalFingerprint,
  type OpenSeatSettings, type SeatApprovalDraft, type SeatApprovalProposal } from './open-seat-approval-draft'

/** Explicit author choices in S2. The parent retains the original Settings save. */
export default function TtrpgOpenSeatApprovalEditor({ owner, revision, value, onApply, onDiscard, onVision }: {
  owner: WorkspaceScope; revision: number; value: OpenSeatSettings
  onApply: (draft: SeatApprovalDraft, plan: TtrpgOpenAuthoringSeatPlanV1, policy: TtrpgOpenCompanionPolicyV1) => void
  onDiscard: (draft: SeatApprovalDraft) => void; onVision: () => void
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const pending = useSyncExternalStore(subscribeSeatApprovalDraft, readSeatApprovalDraft)
  const draft = pending && seatApprovalOwnerKey(pending.owner) === seatApprovalOwnerKey(owner) ? pending : null
  const [error, setError] = useSfProjectMessageState('')
  const run = (action: () => void) => { try { action(); setError('') } catch (e) { setError(preserveSfProjectMessage(e, e instanceof Error ? e.message : String(e))) } }
  const update = (proposal: SeatApprovalProposal) => { if (draft) run(() => updateSeatApprovalDraft(draft, proposal)) }
  const human = value.wizard.seats.filter(seat => seat.role === 'player' && seat.controller === 'human')
  const proposal = draft?.proposal, policy = proposal?.policy
  const label = (key: string) => value.wizard.seats.find(seat => seat.seatKey === key)?.label || key
  const removed = draft ? removedSeatApprovalKeys(draft) : []
  const appliedHere = Boolean(draft?.applied && draft.revision === revision && matchesSeatApprovalFingerprint(value, draft.expected))
  return <section className="md:col-span-2 lf-paper" data-testid="ttrpg-seat-approvals" aria-label={sfProjectCopy.text("/source_ae562c6df81fae05d506cfb4")}>
    <h3><SfProjectMessage id="/source_ae562c6df81fae05d506cfb4" /></h3>
    <p><SfProjectMessage id="/source_2725be89635fde60b339482f" /></p>
    {error && <p role="alert">{error}</p>}
    {!value.openAuthoring.companionPolicy ? <button type="button" className="lf-action" onClick={onVision}><SfProjectMessage id="/source_0ba5c0b349258e2b298573c9" /></button> : !draft ? <>
      <p>{value.authoringSeatPlan ? <SfProjectMessage2 id="/source_1e4f33dac6b11eb88b8610d6" /> : <SfProjectMessage2 id="/source_a3e3154c85f72ff82e9c0988" />}</p>
      {!value.authoringSeatPlan && <p><SfProjectMessage id="/source_e1729a9f09d1e2661b0eac74" /></p>}
      <button type="button" className="lf-action" disabled={Boolean(pending)} onClick={() => run(() => beginSeatApprovalDraft(proposeSeatApprovalDraft(owner, revision, value)))}>
        <SfProjectMessage id="/source_6ba5fcd842131af7c7319839" /></button>
      {!value.authoringSeatPlan && !value.openAuthoring.companionPolicy.approvalBindings.length && <button type="button" className="lf-action" disabled={Boolean(pending)}
        onClick={() => run(() => beginSeatApprovalDraft(proposeSeatApprovalDraft(owner, revision, value, true)))}><SfProjectMessage id="/source_d131620e510c226350c1cb2f" /></button>}
    </> : proposal && policy && <>
      {proposal.manualIdentity && <p><SfProjectMessage id="/source_b90155800c9f52b4d703da3a" /></p>}
      <fieldset disabled={draft.applied}>
        <div className="avg-form">
          <label><SfProjectMessage id="/source_e1b357077258c6eecbe46bf8" params={{p0: (<input aria-label={sfProjectCopy.text("/source_92ccab58bb7c0b48a0c3942b")} type="number" min="2" max="5" value={policy.minimumCompanions}
            onChange={event => update({ ...proposal, policy: { ...policy, minimumCompanions: Number(event.target.value) } })}/>)}} /></label>
          <label><SfProjectMessage id="/source_b4606377de7817e56ce75f06" params={{p0: (<input aria-label={sfProjectCopy.text("/source_cce15e6e5fe2056b682b65ff")} type="number" min="2" max="5" value={policy.maximumCompanions}
            onChange={event => update({ ...proposal, policy: { ...policy, maximumCompanions: Number(event.target.value) } })}/>)}} /></label>
        </div>
        {proposal.plan.seats.map(seat => {
          const binding = policy.approvalBindings.find(item => item.companionActorKey === seat.characterKey)
          const setBinding = (approverSeatKeys: string[], partyResourceApprovalAllowed: boolean) => update({ ...proposal, policy: { ...policy,
            approvalBindings: [...policy.approvalBindings.filter(item => item.companionActorKey !== seat.characterKey),
              { companionActorKey: seat.characterKey, approverSeatKeys, partyResourceApprovalAllowed }] } })
          return <article className="lf-paper" key={seat.seatKey} data-seat-key={seat.seatKey}>
            <h4>{label(seat.seatKey)} · {seat.controller === 'ai' ? <SfProjectMessage2 id="/source_1d97be579519846234e77d42" /> : seat.controller === 'human' ? <SfProjectMessage2 id="/source_271684499104db94fee1e9d4" /> : <SfProjectMessage2 id="/source_563ca7da8f7e45eeb23ebfdb" />}</h4>
            {proposal.manualIdentity ? <label><SfProjectMessage id="/source_27d9a708160ccb5c28911827" params={{p0: (<input aria-label={sfProjectCopy2.text("/source_865274764c88457667bbdeb5", {p0: (`${(label(seat.seatKey))}`)})} value={seat.characterKey} onChange={event => {
              const key = event.target.value.trim()
              const old = draft.original.policy.approvalBindings.find(item => item.companionActorKey === key.trim())
              update({ ...proposal, removalConfirmed: false, plan: { ...proposal.plan, seats: proposal.plan.seats.map(item => item.seatKey === seat.seatKey ? { ...item, characterKey: key } : item) },
                policy: { ...policy, approvalBindings: [...policy.approvalBindings.filter(item => item.companionActorKey !== seat.characterKey && item.companionActorKey !== key.trim()),
                  ...(old ? [structuredClone(old)] : [])] } })
            }}/>)}} /></label> : <details><summary><SfProjectMessage id="/source_4ed356e87a9fec542f1ce19e" /></summary><code>{seat.characterKey}</code></details>}
            {seat.controller === 'ai' && <>
              <p><SfProjectMessage id="/source_ce210182af123f57ef9cd739" /></p>
              {!human.length && <p role="alert"><SfProjectMessage id="/source_8d1abdc322074cbd409a93d9" /></p>}
              {human.map(approver => <label key={approver.seatKey} className="block"><input type="checkbox"
                aria-label={sfProjectCopy2.text("/source_3b39c19c90b164dd1e61e77e", {p0: (`${(label(seat.seatKey))}`), p1: (`${(approver.label)}`)})} checked={binding?.approverSeatKeys.includes(approver.seatKey) ?? false}
                onChange={event => setBinding(event.target.checked ? [...(binding?.approverSeatKeys ?? []), approver.seatKey] :
                  (binding?.approverSeatKeys ?? []).filter(key => key !== approver.seatKey), binding?.partyResourceApprovalAllowed ?? false)}/>{approver.label}</label>)}
              {binding?.approverSeatKeys.filter(key => !human.some(item => item.seatKey === key)).map(key => <label className="block" key={key}><SfProjectMessage id="/source_26939174e5496eb665c3d494" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy2.text("/source_13232fc836ec3efbd710dae5", {p0: (`${(label(seat.seatKey))}`), p1: (`${(key)}`)})} checked onChange={() => setBinding(binding.approverSeatKeys.filter(item => item !== key), binding.partyResourceApprovalAllowed)}/>), p1: (key)}} /></label>)}
              <label className="block"><SfProjectMessage id="/source_e437ed2b0e50504227bfb8b0" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy2.text("/source_c4882672f8651deec514666f", {p0: (`${(label(seat.seatKey))}`)})} checked={binding?.partyResourceApprovalAllowed ?? false}
                onChange={event => setBinding(binding?.approverSeatKeys ?? [], event.target.checked)}/>)}} /></label>
            </>}
          </article>
        })}
        {removed.length > 0 && <label className="block"><SfProjectMessage id="/source_8b607d87627cfe5d808637d4" params={{p0: (<input type="checkbox" checked={proposal.removalConfirmed}
          onChange={event => update({ ...proposal, removalConfirmed: event.target.checked })}/>), p1: (removed.join('、'))}} /></label>}
      </fieldset>
      <p>{appliedHere ? <SfProjectMessage2 id="/source_e23c01ac7ef80fc541e19756" /> : <SfProjectMessage2 id="/source_5e879a0c5aa2c2327947c7c0" />}</p>
      <div className="avg-actions">
        <button type="button" className="lf-action" disabled={appliedHere} onClick={() => run(() => {
          const next = reviewSeatApprovalDraft(draft, owner, revision, value); onApply(draft, next.plan, next.policy)
        })}><SfProjectMessage id="/source_1690c5e7908b30116fe45bea" /></button>
        <button type="button" className="lf-action" onClick={() => onDiscard(draft)}><SfProjectMessage id="/source_6b57f23e25bd2797468480b0" /></button>
      </div>
    </>}
  </section>
}
