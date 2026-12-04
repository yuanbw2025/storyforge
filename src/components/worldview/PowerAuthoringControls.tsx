import { useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useTranslation, getLang, type LangCode } from '../../i18n'
import { powerTranslator, powerFailureText, powerTargetLabel, powerCandidateDisplayLabel, PowerMessageErrorV1 } from '../../i18n/power-authoring'
import MasterFailure from '../agent/MasterFailure'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Sparkles, X } from 'lucide-react'
import type { Project } from '../../lib/types'
import type { PowerAuthoringTargetV1, PowerPathPlanV1 } from '../../lib/cultivation/power-authoring-contract'
import { decodePowerStagesStrictV1 } from '../../lib/cultivation/power-authoring-contract'
import { powerRemovalImpactHashV1 } from '../../lib/cultivation/power-authoring-adoption'
import { parsePowerAuthoringCandidateV1, parsePowerAuthoringSnapshotV1, powerAuthoringCurrentValueV1, preparePowerCandidateV1, samePowerAuthoringTargetV1, type PowerAuthoringCandidateV1, type PowerAuthoringCopilotSnapshotV1 } from '../../lib/agent/power-authoring-copilot'
import { flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import type { useMasterCopilot } from '../agent/useMasterCopilot'
import CandidateSaveFeedback from '../agent/CandidateSaveFeedback'
import HarnessEvidencePanel from '../agent/HarnessEvidencePanel'
import { CInput, CTextarea } from '../shared/CompositionInput'

const Context = createContext<((target: PowerAuthoringTargetV1) => void) | null>(null)
export function PowerAuthoringButtonV1({ target }: { target: PowerAuthoringTargetV1 | null }) {
  const sfProjectCopy = useSfProjectCopy()

  const { lang } = useTranslation()
  const open = useContext(Context)
  if (!open || !target) return null
  return <button type="button" className="ml-2 inline-flex shrink-0 items-center gap-1 text-[11px] font-normal text-accent"
    onClick={() => open(target)} aria-label={sfProjectCopy.text("/source_bf732ed73de2e6cc5b10e365", {p0: (`${(powerTargetLabel(lang, target))}`)})}><SfProjectMessage id="/source_c27fb1ef089d17ee6e89cc47" params={{p0: (<Sparkles className="h-3 w-3"/>)}} /></button>
}
function render(value: unknown) { return typeof value === 'string' ? value : JSON.stringify(value, null, 2) }

export function PowerAuthoringWorkspaceV1({ project, copilot, onDone, children }: {
  project: Project; copilot: ReturnType<typeof useMasterCopilot>; onDone: () => Promise<void>; children: ReactNode
}) {
  const { lang } = useTranslation(), t = powerTranslator(lang)
  const [target, setTarget] = useState<PowerAuthoringTargetV1 | null>(null)
  const [hint, setHint] = useState(''), [newCount, setNewCount] = useState(4), [error, setError] = useState<unknown>(null)
  const [impactHash, setImpactHash] = useState('')
  const [composing, setComposing] = useState(false)
  const pending = copilot.pendingCandidates.filter(item => item.payload.skillId === 'world-origin.power-authoring')
  const candidate = pending.find(item => target && item.payload.powerAuthoringRequest && samePowerAuthoringTargetV1(item.payload.powerAuthoringRequest.target, target))
  const parsed = useMemo(() => {
    if (!candidate) return null
    try {
      const snapshot = parsePowerAuthoringSnapshotV1(candidate.payload.baseSnapshot)
      try {
        const value = parsePowerAuthoringCandidateV1(candidate.event.content, snapshot)
        return { snapshot, value, prepared: preparePowerCandidateV1(snapshot, value), error: '' }
      } catch (cause) {
        // A temporarily empty text name stays in its original editor. The
        // strict adoption gate still blocks it; no visible keystroke is lost.
        const draft = JSON.parse(candidate.event.content)
        if (draft && draft.version === 1 && typeof draft.value === 'string' && Object.keys(draft).every(key => ['version', 'value', 'confirmedRemovalHash'].includes(key)))
          return { snapshot, value: draft as PowerAuthoringCandidateV1, error: cause instanceof Error ? cause.message : String(cause) }
        throw cause
      }
    } catch (cause) { return { error: cause instanceof Error ? cause.message : String(cause) } }
  }, [candidate])
  const snapshot = parsed && 'snapshot' in parsed ? parsed.snapshot : undefined
  const value = parsed && 'value' in parsed ? parsed.value : undefined
  const prepared = parsed && 'prepared' in parsed ? parsed.prepared : undefined
  const removalKey = prepared?.removedStageIds.join('\0') ?? ''
  useEffect(() => {
    let active = true
    setImpactHash('')
    if (snapshot && prepared?.removedStageIds.length) void powerRemovalImpactHashV1(snapshot.baseline, prepared.removedStageIds).then(hash => { if (active) setImpactHash(hash) }).catch(cause => { if (active) setError(cause) })
    return () => { active = false }
  }, [snapshot, removalKey, prepared?.removedStageIds])
  const guarded = async (action: () => void | Promise<unknown>) => {
    setError(null)
    try { if (composing) throw new PowerMessageErrorV1('errorComposing'); await flushPendingEditsV1(); await action() }
    catch (cause) { setError(cause) }
  }
  const open = (next: PowerAuthoringTargetV1) => { void guarded(() => { setHint(''); setTarget(next) }) }
  const close = () => { void guarded(() => setTarget(null)) }
  const update = async (next: PowerAuthoringCandidateV1) => {
    if (!candidate) return
    setError(null)
    try { await copilot.updateCandidate(candidate.event.id!, JSON.stringify(next, null, 2)) }
    catch (cause) { setError(cause) }
  }
  const run = async (requestLocale: LangCode) => {
    const t = powerTranslator(requestLocale), lang = requestLocale
    if (!target) return
    const plan = target.table === 'cultivationSystems' && target.field === 'stages' && !target.stageId
    const count = plan ? newCount : 0
    if (!Number.isSafeInteger(count) || count < 0) { setError(new PowerMessageErrorV1('errorCount')); return }
    // An explicit author count allocates stable IDs before the original task is frozen.
    const allocatedStageIds = Array.from({ length: count }, () => `stage-${crypto.randomUUID()}`)
    await copilot.submitTargetedRequest(t('generation_request', { label: powerTargetLabel(lang, target), hint }), {
      id: `power-${crypto.randomUUID()}`,
      agentId: 'world-origin', skillId: 'world-origin.power-authoring',
      instruction: t('generation_instruction', { label: powerTargetLabel(lang, target), hint: hint || t('generation_defaultHint') }),
      powerAuthoringRequest: { target, allocatedStageIds },
    }, requestLocale)
  }
  const planTarget = target?.table === 'cultivationSystems' && target.field === 'stages' && !target.stageId
  const otherPending = copilot.pendingCandidates.some(item => item !== candidate)
  const affected = snapshot?.baseline.references.filter(ref => ref.stageId && prepared?.removedStageIds.includes(ref.stageId)) ?? []
  return <Context.Provider value={open}>
    {pending.length > 0 && <div role="status" className="mb-3 flex flex-wrap items-center gap-2 rounded border border-accent/30 p-2 text-xs">{t('pendingNotice')}{pending.map(item => <button key={item.event.id} className="text-accent underline" onClick={() => item.payload.powerAuthoringRequest && open(item.payload.powerAuthoringRequest.target)}>{t('continueEditing', { label: item.payload.powerAuthoringRequest ? powerCandidateDisplayLabel(lang, item.payload.label, item.payload.powerAuthoringRequest.target) : item.payload.label })}</button>)}
    </div>}
    {!!error && !target && <MasterFailure cause={error} message={powerFailureText(lang, error)} className="text-xs text-error"/>}
    {children}
    {target && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3" role="presentation">
      <section role="dialog" aria-modal="true" onCompositionStartCapture={() => setComposing(true)} onCompositionEndCapture={() => setComposing(false)} aria-label={t('dialogAria', { label: powerTargetLabel(lang, target) })} className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl border border-border bg-bg-surface p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-base font-semibold">{t('candidateTitle', { label: candidate?.payload.powerAuthoringRequest ? powerCandidateDisplayLabel(lang, candidate.payload.label, candidate.payload.powerAuthoringRequest.target) : powerTargetLabel(lang, target) })}</h2>
          <button type="button" onClick={close} disabled={composing} aria-label={t('closeCandidate')} className="p-1"><X className="h-4 w-4"/></button></div>
        <p className="mb-3 text-xs text-text-muted">{t('candidateHelp')}</p>
        {!!(error || copilot.error || parsed?.error) && <MasterFailure cause={error || copilot.error || parsed?.error} message={powerFailureText(lang, error || copilot.error || parsed?.error)} className="mb-3 rounded border border-error/30 p-2 text-xs text-error"/>}
        {!candidate ? <>
          <label className="block text-xs">{t('optionalHint')}<CTextarea value={hint} onChange={event => setHint(event.target.value)} rows={3} className="mt-1 w-full"/></label>
          {planTarget && <label className="mt-3 block text-xs">{t('maxNewStages')}<input aria-label={t('maxNewStages')} type="number" min={0} step={1} value={newCount} onChange={event => setNewCount(Number(event.target.value))} className="ml-2 w-20 rounded border border-border bg-bg-base p-1"/><span className="ml-2 text-text-muted">{t('zeroStagesHelp')}</span></label>}
          {otherPending && <p className="mt-3 text-xs text-text-muted">{t('otherCandidates')}</p>}
          <div className="mt-4 flex justify-end gap-3">{copilot.recoveryAvailable && <button disabled={copilot.busy} onClick={() => { void guarded(copilot.resume) }} className="text-xs text-accent">{t('resumeGeneration')}</button>}
            <button disabled={composing || copilot.loading || copilot.busy || otherPending || !project.id} onClick={() => { const requestLocale = getLang(); void guarded(() => run(requestLocale)) }} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40">{copilot.busy ? t('generating') : t('generate')}</button></div>
        </> : <>
          <CandidateSaveFeedback event={candidate.event} scope={copilot.candidateLocalSaveScope} draftState={copilot.readCandidateLocalDraftState?.(candidate.event.id!)} busy={copilot.busy} onRetry={() => copilot.flushCandidateDraft(candidate.event.id!)}>
            {snapshot && value && (!planTarget || prepared) ? <>
              {planTarget ? <PowerPlanEditor snapshot={snapshot} candidate={value} busy={copilot.busy} onChange={next => { void update({ version: 1, value: next }) }} onRawChange={raw => { void copilot.updateCandidate(candidate.event.id!, raw).catch(cause => setError(cause)) }}/>
                : target.table === 'cultivationSystems' && target.field === 'stages' && target.stageField === 'parentStageIds' ? <fieldset disabled={copilot.busy} className="space-y-2"><legend className="mb-2 text-xs">{t('candidatePrerequisites')}</legend>
                  {decodePowerStagesStrictV1(Reflect.get(snapshot.baseline.snapshot.record, 'stages')).filter(stage => stage.id !== target.stageId).map(stage => <label key={stage.id} className="mr-3 inline-flex gap-1 text-xs"><input type="checkbox" checked={(value.value as string[]).includes(stage.id)} onChange={event => { const ids = value.value as string[]; void update({ version: 1, value: event.target.checked ? [...ids, stage.id] : ids.filter(id => id !== stage.id) }) }}/>{stage.name}</label>)}
                </fieldset> : <CTextarea aria-label={t('candidateFieldAria')} value={render(value.value)} disabled={copilot.busy} onChange={event => { void update({ version: 1, value: event.target.value }) }} rows={7} className="w-full"/>}
              <details className="mt-3 text-xs"><summary>{t('compare')}</summary><div className="mt-2 grid gap-3 md:grid-cols-2"><div><h3>{t('original')}</h3><pre className="whitespace-pre-wrap break-words">{planTarget ? Reflect.get(snapshot.baseline.snapshot.record, 'stages') : render(powerAuthoringCurrentValueV1(snapshot))}</pre></div><div><h3>{t('afterAdoption')}</h3><pre className="whitespace-pre-wrap break-words">{planTarget ? prepared?.patch.stages : render(value.value)}</pre></div></div></details>
              {!!prepared?.removedStageIds.length && <div className="mt-3 rounded border border-warning/40 p-3 text-xs"><p>{t('removeCount', { count: prepared.removedStageIds.length })}{affected.length ? t('affectedCount', { count: affected.length }) : t('noAffected')}</p>
                <ul className="my-2 list-inside list-disc">{affected.map(ref => <li key={`${ref.table}:${ref.id}`}>{ref.label}{ref.workId !== snapshot.scope.workId && ref.workId ? t('otherWork') : ''}</li>)}</ul>
                <p>{t('removalHelp')}</p>
                <label className="mt-2 flex gap-2"><input type="checkbox" disabled={copilot.busy || !impactHash} checked={!!impactHash && value.confirmedRemovalHash === impactHash} onChange={event => { void update({ ...value, confirmedRemovalHash: event.target.checked ? impactHash : undefined }) }}/>{t('confirmImpact')}</label></div>}
            </> : <><MasterFailure cause={parsed?.error} message={t('candidateUnreadable')} className="mb-2 text-xs text-error"/><CTextarea aria-label={t('repairCandidateAria')} value={candidate.event.content} disabled={copilot.busy} onChange={event => { void copilot.updateCandidate(candidate.event.id!, event.target.value).catch(cause => setError(cause)) }} rows={12} className="w-full font-mono text-xs"/></>}
          </CandidateSaveFeedback>
          <HarnessEvidencePanel contextEvidence={candidate.payload.contextEvidence} lifecycle={candidate.lifecycle}/>
          <div className="mt-4 flex justify-end gap-3"><button disabled={composing || copilot.busy} onClick={() => { void guarded(() => copilot.rejectCandidate(candidate)) }} className="text-xs text-text-muted">{t('reject')}</button>
            <button disabled={composing || copilot.busy || !snapshot || !!parsed?.error || !!prepared?.removedStageIds.length && (!impactHash || value?.confirmedRemovalHash !== impactHash)}
              onClick={() => { void guarded(async () => { if (await copilot.adoptCandidate(candidate)) { await onDone(); setTarget(null) } }) }} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-40">{t('adopt')}</button></div>
        </>}
      </section>
    </div>}
  </Context.Provider>
}

function PowerPlanEditor({ snapshot, candidate, busy, onChange, onRawChange }: { snapshot: PowerAuthoringCopilotSnapshotV1; candidate: PowerAuthoringCandidateV1; busy: boolean; onChange: (plan: PowerPathPlanV1) => void; onRawChange: (raw: string) => void }) {
  const { lang } = useTranslation(), t = powerTranslator(lang)
  const plan = candidate.value as PowerPathPlanV1
  const before = decodePowerStagesStrictV1(Reflect.get(snapshot.baseline.snapshot.record, 'stages'))
  const after = decodePowerStagesStrictV1(preparePowerCandidateV1(snapshot, candidate).patch.stages)
  const originalIds = new Set(before.map(stage => stage.id))
  const change = (id: string, patch: Record<string, unknown>) => {
    const next = structuredClone(plan)
    if (originalIds.has(id)) {
      const update = next.updates.find(item => item.id === id)
      if (update) Object.assign(update.patch, patch)
      else next.updates.push({ id, patch })
    } else Object.assign(next.additions.find(stage => stage.id === id)!, patch)
    onChange(next)
  }
  return <fieldset disabled={busy} className="space-y-3"><legend className="mb-2 text-sm">{t('planPreview', { count: after.length })}</legend>
    {after.map(stage => <div key={stage.id} className="rounded border border-border p-3 text-xs"><div className="mb-2 flex gap-2"><span className="text-accent">{originalIds.has(stage.id) ? plan.updates.some(item => item.id === stage.id) ? t('modified') : t('kept') : t('added')}</span>
      <CInput aria-label={t('plannedNameAria', { id: stage.id })} value={stage.name} onChange={event => change(stage.id, { name: event.target.value })} className="min-w-0 flex-1 rounded border border-border bg-bg-base p-1"/>
      <button type="button" onClick={() => { const next = structuredClone(plan); if (originalIds.has(stage.id)) { next.updates = next.updates.filter(item => item.id !== stage.id); next.removals.push(stage.id) } else next.additions = next.additions.filter(item => item.id !== stage.id); onChange(next) }} className="text-error">{t('remove')}</button></div>
      <div className="mb-2 flex flex-wrap gap-2">{t('prerequisites')}{after.filter(item => item.id !== stage.id).map(parent => <label key={parent.id} className="inline-flex gap-1"><input type="checkbox" checked={stage.parentStageIds.includes(parent.id)} onChange={event => change(stage.id, { parentStageIds: event.target.checked ? [...stage.parentStageIds, parent.id] : stage.parentStageIds.filter(id => id !== parent.id) })}/>{parent.name}</label>)}</div>
      <div className="grid gap-2 md:grid-cols-2"><label>{t('label_features')}<CTextarea aria-label={t('plannedFeaturesAria', { id: stage.id })} value={stage.features ?? ''} onChange={event => change(stage.id, { features: event.target.value })} rows={2} className="mt-1 w-full"/></label><label>{t('label_breakthrough')}<CTextarea aria-label={t('plannedBreakthroughAria', { id: stage.id })} value={stage.breakthrough ?? ''} onChange={event => change(stage.id, { breakthrough: event.target.value })} rows={2} className="mt-1 w-full"/></label></div>
    </div>)}
    {plan.removals.map(id => <div key={id} className="flex justify-between rounded border border-error/30 p-2 text-xs">{t('deleteNamedStage', { name: before.find(stage => stage.id === id)?.name ?? id })}<button type="button" className="text-accent" onClick={() => onChange({ ...plan, removals: plan.removals.filter(item => item !== id) })}>{t('keepStage')}</button></div>)}
    {snapshot.request.allocatedStageIds.some(id => !plan.additions.some(stage => stage.id === id)) && <button type="button" className="text-xs text-accent" onClick={() => { const id = snapshot.request.allocatedStageIds.find(id => !plan.additions.some(stage => stage.id === id))!; onChange({ ...plan, additions: [...plan.additions, { id, name: t('newStage'), parentStageIds: [], features: '', breakthrough: '' }] }) }}>{t('addCandidateStage')}</button>}
    <details className="text-xs"><summary>{t('editPlan')}</summary><CTextarea aria-label={t('planJsonAria')} value={JSON.stringify(candidate, null, 2)} onChange={event => onRawChange(event.target.value)} rows={8} className="mt-2 w-full font-mono"/></details>
  </fieldset>
}
