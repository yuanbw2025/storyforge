import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import { getLang as getSfDisplayLocale, useTranslation } from "../../i18n"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useMemo, useRef, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import * as design from '../../lib/ttrpg/open-authoring-design'
import { readAgentRunV1 } from '../../lib/agent/run/event-store'
import { readAgentRunArtifactExactV1 } from '../../lib/memory/artifact-store'
import { useAIConfigStore } from '../../stores/ai-config'
import { resolveRequestConfig } from '../../lib/ai/client'
import { isAIConfigReady, getAIConfigRequiredError } from '../../lib/ai/config-readiness'
import { registerPendingDraftFlusherV1 } from '../../lib/authoring/pending-edit-coordinator'
import { downloadTextFile } from '../../lib/export/text-export'
import Comparison, { OPEN_DESIGN_SECTION_LABELS as labels } from './TtrpgOpenDesignComparison'

type Section = design.TtrpgOpenAuthoringDesignSectionV1
type Review = Awaited<ReturnType<typeof design.readTtrpgOpenAuthoringDesignReviewV1>>
type Adoption = NonNullable<Awaited<ReturnType<typeof design.readTtrpgOpenAuthoringDesignAdoptionV1>>>
const terminal = new Set(['completed', 'cancelled', 'failed'])

const message = (error: unknown) => error instanceof Error ? error.message : String(error)
const defaultSections = (facts: boolean): Section[] => ['situationTemplates', 'openingSituationKeys', 'effectPlanTemplates', 'pressure', ...(facts ? ['factProposals' as const] : [])]

/** S2 only. All model and canonical writes enter the existing product facade.
 * Local choices grant no permission; only the explicit adoption action writes. */
export default function TtrpgOpenDesignAssistant({ scope, revision, hasUnsavedEdits, needsInitialFacts, beforeGenerate, beforeAdopt, onAdopted }: {
  scope: WorkspaceScope; revision: number; hasUnsavedEdits: boolean
  needsInitialFacts: boolean
  beforeGenerate: () => Promise<number>; beforeAdopt: () => Promise<void>; onAdopted: () => Promise<void>
}) {
 const { lang } = useTranslation()
 const sfDisplayCopy=useSfDisplayCopy()
const statusLabels: Record<string, string> = { planned: sfDisplayCopy.text("/source_8bef70b009895a8e418bf42e"), running: sfDisplayCopy.text("/source_771c4713318f109139250625"), paused: sfDisplayCopy.text("/source_968d01b3411a45c74285f5d4"), recovering: sfDisplayCopy.text("/source_7567989a7f2c92e9cc5645a2"),
  awaiting_confirmation: sfDisplayCopy.text("/source_4e62518147154180d81ae43d"), verifying: sfDisplayCopy.text("/source_3f6f2aaabca8987c8699fe5b"), completed: sfDisplayCopy.text('/source_07f50d7f3254b209c25788c1'), cancelled: sfDisplayCopy.text("/source_d79b1d0e5c61745ba89a882e"), failed: sfDisplayCopy.text('/source_f6d42bb982b81577676a7092') }

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(state => state.config)
  const [instruction, setInstruction] = useState(''), [sections, setSections] = useState<Section[]>(() => defaultSections(needsInitialFacts))
  const [runs, setRuns] = useState<Awaited<ReturnType<typeof design.listTtrpgOpenAuthoringDesignRunsV1>>>([])
  const [runId, setRunId] = useState<number | null>(null), [review, setReview] = useState<Review | null>(null)
  const [adoption, setAdoption] = useState<Adoption | null>(null), [raw, setRaw] = useState<string | null>(null)
  const [selection, setSelection] = useState<Record<string, string>>({}), [confirmed, setConfirmed] = useState<string[]>([])
  const [pending, setPending] = useState(false), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true)
  const [requestDirty, setRequestDirty] = useState(false)
  const [error, setError] = useSfProjectMessageState(''), [notice, setNotice] = useSfProjectMessageState(''), [refresh, setRefresh] = useState(0)
  const [unknownAck, setUnknownAck] = useState(false), [factPage, setFactPage] = useState(0)
  const [frozenOutputBudget, setFrozenOutputBudget] = useState<number | null>(null)
  const requestEdited = useRef(false)
  useEffect(() => { if (!requestEdited.current) setSections(defaultSections(needsInitialFacts)) }, [needsInitialFacts])
  const live = useRef(true), epoch = useRef(0), activeOperation = useRef(false), ownFlush = useRef(false)
  const blocked = useRef(false), pendingRef = useRef(false), controller = useRef<AbortController | null>(null), loadedCandidate = useRef('')
  pendingRef.current = pending; blocked.current = pending || busy
  useEffect(() => {
    const generation = epoch, transport = controller
    live.current = true
    return () => { live.current = false; generation.current++; transport.current?.abort() }
  }, [])
  useEffect(() => registerPendingDraftFlusherV1(() => {
    if (!ownFlush.current && (blocked.current || activeOperation.current)) throw new SfProjectCopyError("/source_fdee11ecf953f4149e75e46a", '请先处理设计请求或明确放弃本页未保存的选择，再切换页面')
  }), [])
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => { if (blocked.current || activeOperation.current) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [])
  useEffect(() => {
    const generation = epoch, token = ++generation.current
    const current = () => live.current && token === generation.current
    setLoading(true)
    setFrozenOutputBudget(null)
    void (async () => {
      const history = await design.listTtrpgOpenAuthoringDesignRunsV1(scope)
      if (!current()) return
      setRuns(history)
      const id = runId ?? history[0]?.id
      if (id == null) { setReview(null); setAdoption(null); setRaw(null); return }
      if (runId == null) setRunId(id)
      const snapshot = await readAgentRunV1(scope, id)
      const saved = await design.readTtrpgOpenAuthoringDesignAdoptionV1({ scope, runId: id })
      const event = snapshot.events.find(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === design.TTRPG_OPEN_DESIGN_STEP_V1 && event.payload.artifactKind === 'raw-response')
      const original = event?.type === 'evidence.artifact.recorded' ? await readAgentRunArtifactExactV1({ projectId: scope.projectId, artifactKind: 'raw-response', contentHash: event.payload.contentHash }) : null
      // Unknown/interrupted requests recover only after the author's explicit action.
      const result = snapshot.events.some(event => event.type === 'candidate.persisted') || saved
        ? await design.readTtrpgOpenAuthoringDesignReviewV1({ scope, runId: id }) : null
      if (!current()) return
      setAdoption(saved); setReview(result); setRaw(original); setFrozenOutputBudget(snapshot.contract.budget.maxOutputTokens)
      if (result && result.candidate.candidateHash !== loadedCandidate.current) {
        loadedCandidate.current = result.candidate.candidateHash
        setSelection(Object.fromEntries(result.request.sections.map(key => [key, result.candidate.proposals?.proposals[0]?.proposalKey ?? ''])))
        setConfirmed([]); setFactPage(0)
      }
    })().catch(error => { if (current()) { setReview(null); setError(preserveProjectUiMessage(error, message(error))) } })
      .finally(() => { if (current()) setLoading(false) })
    return () => { generation.current++ }
  }, [scope, revision, runId, refresh, setError])
  const selectedId = runId ?? runs[0]?.id, selectedRun = runs.find(item => item.id === selectedId)
  const composition = useMemo(() => {
    if (!review?.candidate.proposals) return { value: null, error: '' }
    try { return { value: design.composeTtrpgOpenAuthoringDesignV1(review.candidate.proposals, selection, {
      request: review.request, base: review.source.settings.openAuthoring, readWorldResourceKeys: review.readWorldResourceKeys, ruleRefs: review.ruleRefs }), error: '' } }
    catch (error) { return { value: null, error: message(error) } }
  }, [review, selection])
  const oldFactKeys = new Set(review?.source.settings.openAuthoring.factPolicy.map(item => item.fact.factKey) ?? [])
  const facts = composition.value?.factPolicy.filter(item => !oldFactKeys.has(item.fact.factKey)) ?? []
  const mark = () => { requestEdited.current = true; pendingRef.current = true; blocked.current = true; setPending(true); setError('') }
  const choose = (next: Record<string, string>) => { mark(); setSelection(next); setConfirmed([]); setFactPage(0) }
  // The parent's preflight invokes the synchronous flusher once. Exemption ends
  // before awaiting it, so another navigation cannot borrow our authorization.
  const preflight = <T,>(fn: () => Promise<T>) => {
    ownFlush.current = true
    try { return fn() } finally { ownFlush.current = false }
  }
  const act = async (action: () => Promise<void>) => {
    if (activeOperation.current) return
    activeOperation.current = true; blocked.current = true; setBusy(true); setError(''); setNotice('')
    try { await action() } catch (error) { if (live.current) setError(preserveProjectUiMessage(error, message(error))) }
    finally { activeOperation.current = false; if (live.current) { setBusy(false); blocked.current = pendingRef.current; setRefresh(value => value + 1) } }
  }
  const clearPending = () => { pendingRef.current = false; blocked.current = activeOperation.current; setPending(false); setRequestDirty(false) }
  const generate = () => void act(async () => {
    const resolved = resolveRequestConfig(config, { category: 'authoring.ttrpg-open-design', projectId: scope.projectId })
    if (!isAIConfigReady(resolved.config)) throw getAIConfigRequiredError(resolved.config)
    const request = design.parseTtrpgOpenAuthoringDesignRequestV1({ schema: 'storyforge.ttrpg-open-authoring-design-request', version: 1, instruction, sections })
    const latestRevision = await preflight(beforeGenerate)
    if (!live.current) return
    const abort = new AbortController(); controller.current = abort
    try {
      await design.generateTtrpgOpenAuthoringDesignCandidateV1({ scope, revision: latestRevision, request, aiConfig: config, signal: abort.signal,
        onPrepared: id => { if (live.current) { setRunId(id); clearPending() } } })
      if (live.current) setNotice(new SfProjectCopyText("/source_db4823ff4858cf5a514590ad", '三个方向已保存为候选。请比较内容并明确选择。'))
    } finally { if (controller.current === abort) controller.current = null }
  })
  const adopt = () => void act(async () => {
    if (!review || selectedId == null || !composition.value || hasUnsavedEdits || requestDirty) throw new SfProjectCopyError("/source_b7e3b2d71f94d698a001ac33", '请先处理当前未保存修改或未发送要求，并重新检查原候选')
    await preflight(beforeAdopt)
    if (!live.current) return
    const result = await design.adoptTtrpgOpenAuthoringDesignV1({ scope, runId: selectedId, candidateHash: review.candidate.candidateHash,
      selection, confirmedFactKeys: confirmed, confirmation: 'confirm-design-selection-v1' })
    if (!live.current) return
    setAdoption(result.adoption); clearPending()
    setNotice(result.receiptPending ? new SfFeedbackText("/source_14f211fe794f6d01fc93db72", '设计已保存，终态回执待补齐。请使用补回执，避免重复保存。') : new SfFeedbackText("/source_d5607cd6800ab0cea186fac9", '所选设计已保存到本作品的开放草稿。'))
    await onAdopted()
  })
  const canAdopt = !!review?.adoptionAllowed && review.current && review.runStatus === 'awaiting_confirmation' && !!composition.value && !adoption && !hasUnsavedEdits && !requestDirty
  const missingInitialFacts = needsInitialFacts && sections.includes('situationTemplates') && !sections.includes('factProposals')
  return <section className="md:col-span-2 ttrpg-open-design-assistant" data-testid="ttrpg-open-design-assistant">
    <h4><SfProjectMessage id="/source_5763c953cbb9eb109ca10677" /></h4>
    <p><SfProjectMessage id="/source_43da78ecde8739e63eaae5cd" /></p>
    <fieldset disabled={busy || loading}>
      <label><SfProjectMessage id="/source_5bf9a962ba004edb5d93fcef" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_8117e09e8d5e08cdf6bd64d5")} maxLength={5000} rows={3} value={instruction} onChange={event => { mark(); setRequestDirty(true); setInstruction(event.target.value) }}/>)}} /></label>
      <fieldset><legend><SfProjectMessage id="/source_c4f677680da062896c2586da" /></legend>{design.TTRPG_OPEN_AUTHORING_DESIGN_SECTIONS_V1.map(key => <label className="ttrpg-check" key={key}>
        <input type="checkbox" checked={sections.includes(key)} onChange={event => { mark(); setRequestDirty(true); setSections(previous => event.target.checked ? [...previous, key] : previous.filter(item => item !== key)) }}/>{labels[key]}</label>)}</fieldset>
      {missingInitialFacts && <p><SfProjectMessage id="/source_ed91dc0dccf894c282e3edef" /></p>}
      <p><SfProjectMessage id="/source_a03b4c351d71d0ed8c113740" params={{p0: (design.ttrpgOpenDesignOutputBudgetV1(sections).toLocaleString(getSfDisplayLocale()))}} /></p>
      <button className="lf-action lf-action-primary" type="button" disabled={!instruction.trim() || !sections.length || missingInitialFacts || runs.some(item => !terminal.has(item.status))} onClick={generate}><SfProjectMessage id="/source_fa43e9dbca76568a61c435f7" /></button>
      {runs.some(item => !terminal.has(item.status)) && <p><SfProjectMessage id="/source_e47123b1472a9e2ce49f0ae1" /></p>}
      {pending && <button className="lf-action" type="button" onClick={() => {
        setInstruction(''); setConfirmed([]); setFactPage(0)
        setSelection(Object.fromEntries(review?.request.sections.map(key => [key, review.candidate.proposals?.proposals[0]?.proposalKey ?? '']) ?? [])); clearPending()
      }}><SfProjectMessage id="/source_b6cced7850ca75ecc67a8bc2" /></button>}
      {!!runs.length && <label><SfProjectMessage id="/source_2cc9c1080efde1d83e048d2a" params={{p0: (<select aria-label={sfProjectCopy.text("/source_019292c615fae6994e6267d8")} disabled={pending} value={selectedId ?? ''} onChange={event => {
        epoch.current++; loadedCandidate.current = ''; setReview(null); setAdoption(null); setRaw(null); setFrozenOutputBudget(null); setUnknownAck(false); setError(''); setRunId(Number(event.target.value))
      }}>{runs.map(item => <option key={item.id} value={item.id}><SfProjectMessage id="/source_8910e33738cd5d46de904ddd" params={{p0: (item.id), p1: (statusLabels[item.status] ?? item.status), p2: (new Date(item.createdAt).toLocaleString(lang))}} /></option>)}</select>)}} /></label>}
      <button className="lf-action" type="button" onClick={() => setRefresh(value => value + 1)}><SfProjectMessage id="/source_2dc2950c274d85ba4b4d96b5" /></button>
    </fieldset>
    {busy && <p role="status"><SfProjectMessage id="/source_6e24cb95c06a554a165575db" params={{p0: (controller.current && <button className="lf-action" type="button" onClick={() => controller.current?.abort()}><SfProjectMessage id="/source_0f505fbcf67e5bd4f2cc12d8" /></button>)}} /></p>}
    {loading && <p role="status"><SfProjectMessage id="/source_a314960cb3e53aedc6ac1f08" /></p>}
    {selectedRun && <p><SfProjectMessage id="/source_824384eabe47548922b5c10e" params={{p0: (statusLabels[selectedRun.status] ?? selectedRun.status)}} /></p>}
    {selectedRun && frozenOutputBudget != null && <p><SfProjectMessage id="/source_6efc638857ba4cdbaa3c6a52" params={{p0: (frozenOutputBudget.toLocaleString(getSfDisplayLocale()))}} /></p>}
    {raw != null && <details><summary><SfProjectMessage id="/source_7e793bda8f3cd2f2f2b25cbb" /></summary><pre className="ttrpg-design-json">{raw}</pre>
      <button className="lf-action" type="button" onClick={() => downloadTextFile(raw, sfDisplayCopy.text('/source_2ebb5318a5343f5d7b50fa8f', { p0: String(selectedId) }), 'text/plain')}><SfProjectMessage id="/source_04f77438152460b91c6f617c" /></button></details>}
    {review && !adoption && <>
      <p><SfProjectMessage id="/source_4bd9a2ad4558a5ec6ffa033d" params={{p0: (review.request.instruction)}} /></p>
      {requestDirty && <p role="status"><SfProjectMessage id="/source_3901079916beb5871a968ea6" /></p>}
      {terminal.has(review.runStatus) && <p role="status"><SfProjectMessage id="/source_eddf2ce39c0bd07d34f5af3c" /></p>}
      {!review.adoptionAllowed && <p role="status"><SfProjectMessage id="/source_2fca1c682c17aa072706768d" /></p>}
      {!review.current && <p role="alert"><SfProjectMessage id="/source_7720ef4bd2379d268de89ceb" params={{p0: (review.staleReason)}} /></p>}
      {review.handoffPending && <p role="status"><SfProjectMessage id="/source_d604b31629a9ae71aae697dd" /></p>}
      {hasUnsavedEdits && <p role="status"><SfProjectMessage id="/source_46ad77c69357429f8fed73d2" /></p>}
      <p><SfProjectMessage id="/source_35caa5681673769418b82c88" params={{p0: (review.source.revision), p1: (review.readWorldResourceKeys.length)}} /></p>
      <div className="ttrpg-design-proposals">{review.candidate.proposals?.proposals.map(proposal => <article key={proposal.proposalKey} className="ttrpg-design-proposal">
        <h5>{proposal.title}</h5><p>{proposal.pitch}</p><Comparison patch={proposal.patch}/>
        <button className="lf-action" type="button" disabled={busy || loading || !!adoption} onClick={() => choose(Object.fromEntries(review.request.sections.map(key => [key, proposal.proposalKey])))}><SfProjectMessage id="/source_ed8893de2232a49091983657" params={{p0: (proposal.title)}} /></button>
      </article>)}</div>
      {!review.candidate.proposals && <p role="alert"><SfProjectMessage id="/source_7a59e581919dcf71c275361b" params={{p0: (review.candidate.artifact.issues.map(issue => issue.message).join('；'))}} /></p>}
      {review.candidate.proposals && <fieldset disabled={busy || loading || !!adoption}><legend><SfProjectMessage id="/source_c480e0557a5464423f3aa61b" /></legend>
        {review.request.sections.map(key => <label key={key}>{labels[key]}<select aria-label={sfProjectCopy2.text("/source_232b26f611bd52ddd1004fcd", {p0: (`${(labels[key])}`)})} value={selection[key] ?? ''} onChange={event => choose({ ...selection, [key]: event.target.value })}>
          {review.candidate.proposals!.proposals.map(item => <option key={item.proposalKey} value={item.proposalKey}>{item.title}</option>)}</select></label>)}
        {composition.error && <p role="alert"><SfProjectMessage id="/source_b9a8cac1fd89d362cbe4319b" params={{p0: (composition.error)}} /></p>}
        {!!facts.length && <section><h5><SfProjectMessage id="/source_203d58b8ecaa3bdf486d73b4" /></h5><p><SfProjectMessage id="/source_9d7cbc7b0a9140e436a749ce" /></p>
          {facts.slice(factPage * 25, factPage * 25 + 25).map(item => <div key={item.fact.factKey}><label><SfProjectMessage id="/source_54aa2f1fee3f7bf6fa807da8" params={{p0: (<input type="checkbox" checked={confirmed.includes(item.fact.factKey)} onChange={event => {
            mark(); setConfirmed(previous => event.target.checked ? [...previous, item.fact.factKey] : previous.filter(key => key !== item.fact.factKey))
          }}/>), p1: (item.fact.factKey), p2: (item.fact.subjectRef), p3: (item.fact.predicateKey), p4: (JSON.stringify(item.fact.canonicalValue))}} /></label>
            <details><summary><SfProjectMessage id="/source_b38eda61d299e80fd4faa34b" /></summary><pre className="ttrpg-design-json">{JSON.stringify(item.fact, null, 2)}</pre></details></div>)}
          {facts.length > 25 && <div><button type="button" className="lf-action" disabled={factPage === 0} onClick={() => setFactPage(value => value - 1)}><SfProjectMessage id="/source_b560d6420f973b9f25400282" /></button>
            <span>{factPage + 1}/{Math.ceil(facts.length / 25)}</span><button type="button" className="lf-action" disabled={(factPage + 1) * 25 >= facts.length} onClick={() => setFactPage(value => value + 1)}><SfProjectMessage id="/source_497072ccacc2e4fd5c4c9f0f" /></button></div>}
        </section>}
        <button className="lf-action lf-action-primary" type="button" disabled={!canAdopt} onClick={adopt}><SfProjectMessage id="/source_5ecaf165c624da5ccf0b5969" /></button>
      </fieldset>}
    </>}
    {adoption && <section role="status"><p><SfProjectMessage id="/source_a1b90e6627c6561d519253b9" params={{p0: (adoption.targetRevision)}} /></p>
      {selectedRun?.status !== 'completed' && <button className="lf-action" type="button" disabled={busy || loading} onClick={() => void act(async () => {
        const result = await design.reconcileTtrpgOpenAuthoringDesignAdoptionV1({ scope, runId: adoption.runId })
        if (live.current) setNotice(result.receiptPending ? ((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_86e11efe1ba62ba6816a5d22", `草稿已保存，回执仍待补齐：${sfFeedbackP0}`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(result.terminalError)) : new SfFeedbackText("/source_42b2a008883300c9ee1194d8", '原采纳回执已补齐；保留作者之后的修改。'))
      })}><SfProjectMessage id="/source_5582e2c136df23087ef8f51b" /></button>}</section>}
    {selectedRun && !terminal.has(selectedRun.status) && !adoption && <fieldset disabled={busy || loading}>
      {(['paused', 'recovering', 'running'].includes(selectedRun.status) || review?.handoffPending) && <><p><SfProjectMessage id="/source_2d7e4db755b02887514b1632" /></p>
        <button className="lf-action" type="button" onClick={() => void act(async () => {
          const result = await design.recoverTtrpgOpenDesignOriginalReceiptV1({ scope, runId: selectedRun.id })
          if (live.current) setNotice(result.candidate ? ((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_cc2f5be6bb6a22197dba1dfd", `已从原回答恢复候选，没有重新请求模型。${sfFeedbackP0}`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(result.handoffPending ? new SfFeedbackText("/source_8e83be43ec6ffc91b37159d4", '本机副本交接待核对，原回答已保存。') : ''))
            : result.status === 'accepted' || result.status === 'running' ? new SfFeedbackText("/source_01a9695c2567e65dc0e76943", '原本机请求仍在执行，请稍后明确刷新；没有重发。')
              : new SfFeedbackText("/source_f25546515b32037f2f694443", '原本机请求未完整成功，原回执及部分回答已保留；没有生成候选或重发。'))
        })}><SfProjectMessage id="/source_99af075f6f3afe829b2a96a3" /></button></>}
      {['paused', 'running', 'recovering'].includes(selectedRun.status) && <label><SfProjectMessage id="/source_9d88cb21a17c3c8f8ea4d47b" params={{p0: (<input type="checkbox" checked={unknownAck} onChange={event => setUnknownAck(event.target.checked)}/>)}} /></label>}
      <button className="lf-action" type="button" disabled={['paused', 'running', 'recovering'].includes(selectedRun.status) && !unknownAck} onClick={() => void act(async () => {
        await design.dismissTtrpgOpenAuthoringDesignRequestV1({ scope, runId: selectedRun.id, confirmation: 'discard-design-request-v1', acknowledgeUnknown: unknownAck })
        if (live.current) { clearPending(); setNotice(new SfProjectCopyText("/source_3e98b2a2ddf33cb581337a3c", '这份请求已明确结束，原回答与记录保留。')) }
      })}><SfProjectMessage id="/source_b7ae302f5755c8e97a9d27fd" /></button>
    </fieldset>}
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
  </section>
}
