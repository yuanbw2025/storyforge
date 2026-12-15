import { useTranslation } from '../../i18n'
import { useProjectMessageState as useSfOpenMessageState, preserveProjectUiMessage as preserveSfOpenMessage } from "../../i18n/project-message-state"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TtrpgOpenProductionBudgetOwnerV1, TtrpgOpenProductionBudgetValuesV1,
  inspectTtrpgOpenProductionBudgetRevisionV1, prepareTtrpgOpenProductionBudgetRevisionV1,
  saveTtrpgOpenProductionBudgetRevisionV1 } from '../../lib/ttrpg/open-production-budget-revision'

type View = Omit<TtrpgOpenProductionBudgetOwnerV1, 'ledgerHash' | 'failureHash'>
type Inspection = Awaited<ReturnType<typeof inspectTtrpgOpenProductionBudgetRevisionV1>>
type Proposal = Awaited<ReturnType<typeof prepareTtrpgOpenProductionBudgetRevisionV1>>
type Fields = Record<keyof TtrpgOpenProductionBudgetValuesV1, string>
const FIELDS = [['maximumModelCalls', '文本调用次数上限'], ['maximumInputTokens', '输入用量上限（tokens）'],
  ['maximumOutputTokens', '输出用量上限（tokens）']] as const

const viewKey = (view: View) => JSON.stringify([view.scope.projectId, view.scope.worldId, view.scope.workId,
  view.productionId, view.buildId, view.buildNumber, view.controlEpoch, view.expectedStateRevision, view.briefRevision, view.briefHash])
const fieldKey = (value: Fields) => JSON.stringify(FIELDS.map(([key]) => value[key]))

export default function TtrpgOpenProductionBudgetRevision(props: {
  view: View; disabled: boolean; onBusy: (busy: boolean) => void
  onSaved: (result: Awaited<ReturnType<typeof saveTtrpgOpenProductionBudgetRevisionV1>>) => void
}) {
 const { lang } = useTranslation()
 const sfDisplayCopy=useSfDisplayCopy()
const sfBudgetLabels: Record<typeof FIELDS[number][0],string> = {"maximumModelCalls":sfDisplayCopy.text("/source_50a749a1232077b9a7c955eb"),"maximumInputTokens":sfDisplayCopy.text("/source_4dcef0bb6ea5f85ced157c35"),"maximumOutputTokens":sfDisplayCopy.text("/source_7af535203dd5543ba757a9f4")}

const TASKS: Record<string, string> = { 'ttrpg.open.source-facts': sfDisplayCopy.text("/source_7253a709a4204cf91b05e60e"),
  'ttrpg.open.rule-system': sfDisplayCopy.text("/source_e6e2f9c5bbd11a00005edaa3"), 'ttrpg.open.situation-layer': sfDisplayCopy.text("/source_f52c655be9dd605b037d90c2"), 'ttrpg.open.media-plan': sfDisplayCopy.text("/source_5dd41fe49a472bd2f9729a0d") }

  const [inspection, setInspection] = useState<Inspection | null>(null)
  const [fields, setFields] = useState<Fields>({ maximumModelCalls: '', maximumInputTokens: '', maximumOutputTokens: '' })
  const [proposal, setProposal] = useState<{ value: Proposal; fieldsKey: string } | null>(null)
  const [busy, setBusy] = useState(true), [error, setError] = useSfOpenMessageState('')
  const current = useRef(props), currentFields = useRef(fields), active = useRef(true), generation = useRef(0)
  const inFlight = useRef(false), saveId = useRef<string | null>(null)
  current.current = props
  const key = viewKey(props.view)
  const valid = useCallback((before: typeof props, token: number) => active.current && generation.current === token
    && viewKey(current.current.view) === viewKey(before.view), [])
  useEffect(() => {
    const before = current.current, counter = generation, token = ++counter.current
    active.current = true; setInspection(null); setProposal(null); setBusy(true); setError(''); saveId.current = null
    void import('../../lib/ttrpg/open-production-budget-revision').then(async service => {
      const result = await service.inspectTtrpgOpenProductionBudgetRevisionV1(before.view)
      if (!valid(before, token)) return
      if (viewKey(result.owner) !== viewKey(before.view)) throw new SfProjectCopyError("/source_f2b02efbd5832a20def78b0b", '制作状态已变化，请刷新制作页后核对。')
      const next: Fields = { maximumModelCalls: String(result.budget.maximumModelCalls),
        maximumInputTokens: String(result.budget.maximumInputTokens), maximumOutputTokens: String(result.budget.maximumOutputTokens) }
      currentFields.current = next; setFields(next); setInspection(result)
    }).catch(cause => { if (valid(before, token)) setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : ((sfString,sfCause)=>preserveSfOpenMessage(sfCause,sfString(sfCause),"string"))(String,cause)) })
      .finally(() => { if (valid(before, token)) setBusy(false) })
    return () => { active.current = false; counter.current++ }
  }, [key, valid, setError])
  const perform = async (action: (before: typeof props, token: number) => Promise<void>) => {
    if (inFlight.current || current.current.disabled || !inspection) return
    inFlight.current = true
    const before = current.current, token = ++generation.current
    setBusy(true); setError(''); before.onBusy(true)
    try { await action(before, token) }
    catch (cause) { if (valid(before, token)) setError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : ((sfString,sfCause)=>preserveSfOpenMessage(sfCause,sfString(sfCause),"string"))(String,cause)) }
    finally { inFlight.current = false; before.onBusy(false); if (valid(before, token)) setBusy(false) }
  }
  const numbers = Object.fromEntries(FIELDS.map(([name]) => [name, Number(fields[name])])) as unknown as TtrpgOpenProductionBudgetValuesV1
  const numbersValid = FIELDS.every(([name]) => fields[name].trim() !== '' && Number.isSafeInteger(numbers[name]) && numbers[name] > 0)
  const preview = () => perform(async (before, token) => {
    setProposal(null); saveId.current = null
    const preparedKey = fieldKey(currentFields.current)
    const result = await (await import('../../lib/ttrpg/open-production-budget-revision'))
      .prepareTtrpgOpenProductionBudgetRevisionV1({ owner: inspection!.owner, values: numbers })
    if (!valid(before, token)) return
    if (fieldKey(currentFields.current) !== preparedKey) throw new SfProjectCopyError("/source_e936e42378b3a91b9af218d9", '读取期间你修改了预算，请重新核对。')
    saveId.current = `ttrpg.budget.${crypto.randomUUID()}`
    setProposal({ value: result, fieldsKey: preparedKey })
  })
  const save = () => perform(async (before, token) => {
    if (!proposal || proposal.fieldsKey !== fieldKey(currentFields.current) || !saveId.current) throw new SfProjectCopyError("/source_8a82ff9eced587e667d4d3c4", '请先核对当前新预算。')
    const result = await (await import('../../lib/ttrpg/open-production-budget-revision'))
      .saveTtrpgOpenProductionBudgetRevisionV1({ owner: proposal.value.owner, values: proposal.value.values, commandId: saveId.current })
    if (valid(before, token)) before.onSaved(result)
  })
  return <section className="mt-3 rounded border border-accent/40 bg-accent/5 p-4 text-xs" data-testid="ttrpg-open-budget-revision">
    <h3 className="font-semibold"><SfProjectMessage id="/source_27627da139eb9127bc369aa1" /></h3>
    <p className="my-2 leading-5 text-text-muted"><SfProjectMessage id="/source_401fc99e7b716a58ec8c2737" /></p>
    {!inspection && !error && <p role="status"><SfProjectMessage id="/source_f0ccb4f44a72f911d48a70f3" /></p>}
    {inspection && <>
      <div className="grid gap-3 sm:grid-cols-3">{FIELDS.map(([name]) => <label key={name} className="grid gap-1">
        {sfBudgetLabels[name]}<input aria-label={sfBudgetLabels[name]} type="number" min="1" step="1" disabled={props.disabled || busy} value={fields[name]}
          onChange={event => { const next = { ...currentFields.current, [name]: event.target.value }; currentFields.current = next; setFields(next); setProposal(null); saveId.current = null }}
          className="rounded border border-border bg-bg-base p-2" />
        <span className="text-text-muted"><SfProjectMessage id="/source_bcf685fbf33f1b550be28f61" params={{p0: (inspection.budget[name].toLocaleString(lang))}} /></span>
      </label>)}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={props.disabled || busy || !numbersValid} onClick={() => { void preview() }} className="rounded border border-accent/40 px-3 py-2"><SfProjectMessage id="/source_c5781c3844ebb7c67016107f" /></button>
        <button type="button" disabled={props.disabled || busy || !proposal || proposal.fieldsKey !== fieldKey(fields)} onClick={() => { void save() }} className="rounded border border-accent/40 px-3 py-2"><SfProjectMessage id="/source_8960e38ca9726fb7ca773402" /></button>
      </div>
      {proposal && <div className="mt-3 rounded border border-border bg-bg-base p-3" role="status">
        <p><SfProjectMessage id="/source_76599cbaa489438cb89c7f0c" params={{p0: (proposal.value.values.maximumModelCalls), p1: (proposal.value.values.maximumInputTokens.toLocaleString(lang)), p2: (proposal.value.values.maximumOutputTokens.toLocaleString(lang))}} /></p>
        <ul className="my-2 space-y-1">{proposal.value.previewPlan.tasks.filter(task => task.executionMode === 'model').map(task => <li key={task.taskKey}><SfProjectMessage id="/source_c37c94335d7b0cd749657757" params={{p0: (TASKS[task.taskKey] ?? getSfHelperCopy().text("/source_9fe05b76cf684a28185d5889")), p1: (task.budgetReservation.inputTokens.toLocaleString(lang)), p2: (task.budgetReservation.outputTokens.toLocaleString(lang))}} /></li>)}</ul>
        <p><SfProjectMessage id="/source_5ddbe9cb9ac49c15410f9a57" /></p>
      </div>}
    </>}
    {error && <p role="alert" className="mt-3 text-error">{error.replace(/^\[[^\]]+\]\s*/, '')}</p>}
  </section>
}
