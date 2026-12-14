import { creativeIssueText } from '../../i18n/creative-issues'
import { useTranslation } from '../../i18n'
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfOpenMessageText } from "../../i18n/project-copy-value"
import { useProjectMessageState as useSfOpenMessageState, preserveProjectUiMessage as preserveSfOpenMessage, type ProjectUiMessage as SfOpenMessageValue } from "../../i18n/project-message-state"
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy2} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy2 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAIConfigStore } from '../../stores/ai-config'
import type { TtrpgPredicateV1 } from '../../lib/ttrpg/open-contract'
import { readTtrpgOpenSituationDeskV1, requestTtrpgOpenSituationDeskV1, resumeTtrpgOpenSituationDeskV1, recoverTtrpgOpenSituationDeskV1,
  confirmTtrpgOpenSituationDeskV1, declineTtrpgOpenSituationDeskV1, repairTtrpgOpenSituationDeskV1, finishTtrpgOpenSituationDeskV1,
  cancelTtrpgOpenSituationDeskPreparedV1, enableTtrpgOpenSituationDeskV1, repairTtrpgOpenSituationDeskResponseV1,
  abandonTtrpgOpenSituationDeskWaitV1, type TtrpgOpenSituationDeskInputV1 } from '../../lib/ttrpg/open-situation-desk-service'
import { reconcileTtrpgOpenStoppedSituationV1 } from '../../lib/ttrpg/open-generated-situation-stop'

type Desk = Awaited<ReturnType<typeof readTtrpgOpenSituationDeskV1>>

function conditionText(p: TtrpgPredicateV1, name: (key: string) => string): string {
  switch (p.op) {
    case 'all': return '（' + p.of.map(v => conditionText(v, name)).join(getSfNativeCaptionCopy().text("/source_711339f5c24bddec2c62c0f2")) + '）'
    case 'any': return '（' + p.of.map(v => conditionText(v, name)).join(getSfNativeCaptionCopy().text("/source_b6317a47633cf46cf9ef571a")) + '）'
    case 'not': return getSfNativeCaptionCopy().text("/source_d25d955a86d822c0cd198e0b", {p0: (`${(conditionText(p.of, name))}`)})
    case 'actor-at': return getSfNativeCaptionCopy().text("/source_ab95e947cb91b232121dbb62", {p0: (`${(name(p.actorKey))}`), p1: (`${(name(p.locationRef))}`)})
    case 'item-held': return getSfNativeCaptionCopy().text("/source_15fba760453a110e912f2410", {p0: (`${(name(p.actorKey))}`), p1: (`${(name(p.itemKey))}`)})
    case 'ability-available': return getSfNativeCaptionCopy().text("/source_ecb93b588c022961f61c9708", {p0: (`${(name(p.actorKey))}`), p1: (`${(name(p.abilityKey))}`)})
    case 'resource-at-least': return getSfNativeCaptionCopy().text("/source_48638188e4c3f1859654f022", {p0: (`${(name(p.actorKey))}`), p1: (`${(name(p.resourceKey))}`), p2: (`${(p.value)}`)})
    case 'clock-at-least': return getSfNativeCaptionCopy().text("/source_783faeba39838d03bd7a813e", {p0: (`${(name(p.clockKey))}`), p1: (`${(p.value)}`)})
    case 'front-stage-at-least': return getSfNativeCaptionCopy().text("/source_536efc1baa3ec40fc3bf9fe9", {p0: (`${(name(p.frontKey))}`), p1: (`${(name(p.stageKey))}`)})
    case 'evidence-known-by': return getSfNativeCaptionCopy().text("/source_79d97a2d8a5ed7070c3dafd5", {p0: (`${(name(p.actorKey))}`), p1: (`${(name(p.clueRef))}`)})
    case 'situation-active': return getSfNativeCaptionCopy().text("/source_a697e0ad060b9af5ea957250", {p0: (`${(name(p.templateKey))}`)})
    case 'world-turn-at-least': return getSfNativeCaptionCopy().text("/source_808a37442f1a5a9a9a741e35", {p0: (`${(p.value)}`)})
    case 'chaos-at-least': return getSfNativeCaptionCopy().text("/source_dc869923fc635df45b9c72c4", {p0: (`${(p.value)}`)})
    case 'social-balance-at-least': return getSfNativeCaptionCopy().text("/source_645efc2b7f55117cb547f21b", {p0: (`${(name(p.balanceKey))}`), p1: (`${(p.value)}`)})
    case 'story-fact': return getSfNativeCaptionCopy().text("/source_eb95962c2f1de56b33ea2e9a", {p0: (`${(name(p.factKey))}`), p1: (`${(String(p.expected ?? getSfNativeCaptionCopy().text("/source_84d118682c527b6175460e80")))}`)})
    case 'world-fact': case 'session-fact': {
      const verbs = { exists: getSfNativeCaptionCopy().text("/source_0939a1a555dae4a1ccf38302"), 'located-at': getSfNativeCaptionCopy().text("/source_a850d56fa243424c07eb4727"), owns: getSfNativeCaptionCopy().text("/source_a70dafd11ed08c4d52627440"), knows: getSfNativeCaptionCopy().text("/source_aecbe4cbd4449c9ad081a8ff"), 'allied-with': getSfNativeCaptionCopy().text("/source_45e7a9a2d6f8645856be9174"), 'hostile-to': getSfNativeCaptionCopy().text("/source_8db6397674dbed0068b7e8f1"),
        owes: getSfNativeCaptionCopy().text("/source_b9217db1d0e8ca31948e62e4"), promised: getSfNativeCaptionCopy().text("/source_ecbef7367e02302a8929afd3"), damaged: getSfNativeCaptionCopy().text("/source_cefe31e5adf3561371ec12ed"), destroyed: getSfNativeCaptionCopy().text("/source_cf100356257c3e249543b5d5"), blocked: getSfNativeCaptionCopy().text("/source_973ea026221e6205651a333b"), open: getSfNativeCaptionCopy().text("/source_c14c915da5fbec642a875ae9") }
      return getSfNativeCaptionCopy().text("/source_e120cdf3e174555cfc5a61b3", {p0: (`${((p.op === 'world-fact' ? getSfNativeCaptionCopy().text("/source_b4f046d759cdbb9da75fa5b2") : getSfNativeCaptionCopy().text("/source_ac5d013571ffd35c124a42a8")) + name(p.subjectRef))}`), p1: (`${(verbs[p.predicateKey])}`), p2: (`${((p.objectRef ? getSfNativeCaptionCopy().text("/source_4c3024ae6fe10188b394f53d", {p0: (`${(name(p.objectRef))}`)}) : ''))}`), p3: (`${((p.value !== undefined ? getSfNativeCaptionCopy().text("/source_e91fc615680350b30dc77f78", {p0: (`${(String(p.value))}`)}) : getSfNativeCaptionCopy().text("/source_3501634e1c7507596f313b81")))}`)})
    }
  }
}

/** Identity-keyed. Sequence refresh only reloads; it never aborts its own in-flight request. */
export default function TtrpgOpenSituationPanel(props: { input: TtrpgOpenSituationDeskInputV1; sequence: number; busy: boolean; perform: (job: () => Promise<void>) => Promise<void> }) {
 const sfDisplayCopy2=useSfDisplayCopy2()
const audiences = { 'gm-only': sfDisplayCopy2.text("/source_9ab8b5dd3c9df866756d2b86"), party: sfDisplayCopy2.text("/source_1053fbb75f9a3c5242d04315"), private: sfDisplayCopy2.text("/source_529eac2b483f3fdec07b0297"), public: sfDisplayCopy2.text("/source_7a73baf0ce9abe54e3b5011d") }

 const sfDisplayCopy=useSfDisplayCopy()


  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const config = useAIConfigStore(s => s.config), [page, setPage] = useState<Desk>(null)
  const [error, setError] = useSfProjectMessageState(''), [readError, setReadError] = useSfOpenMessageState(''), [notice, setNotice] = useSfProjectMessageState(''), [expanded, setExpanded] = useState(false)
  const [draft, setDraft] = useState(() => getSfInitialCopy().text("/source_c488a3ea2f4f0b6ef6a3a959")), [cost, setCost] = useState('0.10')
  const [disclosedHash, setDisclosedHash] = useState(''), [sending, setSending] = useState(false)
  const [includeRuntimeEntities, setIncludeRuntimeEntities] = useState(false)
  const live = useRef(true), revision = useRef(0), controller = useRef<AbortController | null>(null), stopRequested = useRef(false)
  const { sessionId, viewerKey, scope: { projectId, worldId, workId } } = props.input
  const input = useCallback(() => ({ scope: { projectId, worldId, workId }, sessionId, viewerKey }), [projectId, worldId, workId, sessionId, viewerKey])
  const load = useCallback(async () => {
    const token = ++revision.current
    try { const next = await readTtrpgOpenSituationDeskV1(input()); if (live.current && token === revision.current) { setPage(next); setReadError('') } }
    catch (cause) { if (live.current && token === revision.current) { setPage(null); setReadError(cause instanceof Error ? preserveSfOpenMessage(cause,cause.message) : ((sfString,sfCause)=>preserveSfOpenMessage(sfCause,sfString(sfCause),"string"))(String,cause)) } }
  }, [input, setReadError])
  useEffect(() => { live.current = true; return () => { live.current = false; revision.current += 1; controller.current?.abort() } }, [input])
  useEffect(() => { void load(); return () => { revision.current += 1 } }, [load, props.sequence])
  useEffect(() => { setDisclosedHash('') }, [page?.candidate?.candidateHash, page?.templateHash, input])
  useEffect(() => { setIncludeRuntimeEntities(false) }, [input])
  const act = (job: () => Promise<SfOpenMessageValue | void>, success?: SfOpenMessageValue) => props.perform(async () => {
    setError(''); setNotice('')
    try { const result = await job(); if (live.current) setNotice(result ?? success ?? new SfFeedbackText("/source_d79c115284fb0dc061668511", '进度已更新。')) }
    catch (cause) { if (live.current) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { if (live.current) await load() }
  })
  const send = (resume = false) => act(async () => {
    const abort = new AbortController(); controller.current = abort; stopRequested.current = false; setSending(true)
    try {
      if (resume) await resumeTtrpgOpenSituationDeskV1({ ...input(), aiConfig: config, signal: abort.signal })
      else await requestTtrpgOpenSituationDeskV1({ ...input(), submissionKey: crypto.randomUUID(), rawInput: draft, maximumCostUsd: Number(cost), aiConfig: config, signal: abort.signal,
        ...(includeRuntimeEntities ? { includeRuntimeEntities: true } : {}) })
    } catch (cause) { if (!stopRequested.current) throw cause }
    finally {
      try { if (stopRequested.current) await finishTtrpgOpenSituationDeskV1(input()) }
      finally { controller.current = null; if (live.current) setSending(false) }
    }
    return stopRequested.current
      ? new SfOpenMessageText('/source_1d8c6e618b871c06786a8ede', '本次拟定已明确结束，原请求及费用记录保留。')
      : new SfOpenMessageText('/source_3b3a61e41ea0183adb19fb46', '回复已保留，请读取并审阅当前进度。')
  })
  if (!page && !error && !readError) return null
  const candidate = page?.candidate, template = candidate?.review?.proposal.template
  const name = (key: string) => page?.labels.find(l => l.key === key)?.title ?? key
  const conditions = (rows: TtrpgPredicateV1[]) => rows.length ? rows.map(p => conditionText(p, name)).join('；') : getSfHelperCopy().text("/source_33f852615de926b19533a57b")
  return <details className="sf-open-table-card" data-testid="ttrpg-open-situation-desk" open={expanded} onToggle={e => setExpanded(e.currentTarget.open)}>
    <summary><SfProjectMessage id="/source_70e63a5855b77f766af48abb" /></summary>
    <p><SfProjectMessage id="/source_911d06415d422cd31b38c3df" /></p>
    {page && !page.privateGm && <p><SfProjectMessage id="/source_d7ef154f8cd2c8e5565a17c1" /></p>}
    {error && <p role="alert">{error}</p>}{readError && <p role="alert">{readError}</p>}{notice && <p role="status">{notice}</p>}
    <button disabled={props.busy} onClick={() => { setError(''); void load() }}><SfProjectMessage id="/source_9f3a28c1640c564cb6087ac6" /></button>
    {page?.canRequest && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_5e82fed5fdb08198e3914c20" /></legend>
      <label><SfProjectMessage id="/source_6b4fc4aab66f90919a7587f4" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_09864db188828052dbdad67e")} value={draft} maxLength={10000} onChange={e => setDraft(e.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_7e39fd1b9fcfe310f739b4ff" params={{p0: (<input aria-label={sfProjectCopy.text("/source_bb72ced0ae1a589d4fee351f")} type="number" min="0" max="1000" step="0.01" value={cost} onChange={e => setCost(e.target.value)} />)}} /></label>
      <label><SfProjectMessage id="/source_ea6b0fd1239b41f202f21ff6" params={{p0: (<input type="checkbox" checked={includeRuntimeEntities} disabled={!page.runtimeInstanceCount} onChange={e => setIncludeRuntimeEntities(e.target.checked)} />), p1: (page.runtimeInstanceCount)}} /></label>
      <p><SfProjectMessage id="/source_04d270562dad47a5193363bf" /></p>
      <button disabled={!draft.trim() || !cost.trim()} onClick={() => void send()}><SfProjectMessage id="/source_45b1bbc57a18ace17a0fd0a8" /></button>
    </fieldset>}
    {page && !page.canRequest && <p>{page.unavailable}</p>}
    {sending && <button onClick={() => { stopRequested.current = true; controller.current?.abort() }}><SfProjectMessage id="/source_601ff70fc3c8236df8afcbd8" /></button>}
    {page?.request?.status === 'prepared' && <aside><p><SfProjectMessage id="/source_b00a0b6019d05cf5c6c3fec2" /></p>
      {page.request.local && <button disabled={props.busy} onClick={() => void send(true)}><SfProjectMessage id="/source_4cdf817ae97e6cd425a7041e" /></button>}
      <button disabled={props.busy} onClick={() => void act(async () => { await cancelTtrpgOpenSituationDeskPreparedV1(input()) }, new SfOpenMessageText("/source_2b8d3496d8910d7e0524c22c",'原未发送请求已取消。'))}><SfProjectMessage id="/source_07ef9d30b7742e6dcd7e8003" /></button>
    </aside>}
    {page?.request?.status === 'dispatched' && <p role="status"><SfProjectMessage id="/source_94a083b8ff54df0255eb96a1" /></p>}
    {!sending && page?.request?.responseRecovery === 'saved-response' && <button disabled={props.busy} onClick={() => void act(async () => { await repairTtrpgOpenSituationDeskResponseV1(input()) }, new SfOpenMessageText("/source_0345cdc9b2a16f4cd0791540",'已补齐原回答回执，未再次请求模型；缺失用量只按估计记录。'))}><SfProjectMessage id="/source_c08c8fcf4e65525487d735b5" /></button>}
    {!sending && page?.request?.responseRecovery === 'unobserved' && <aside><p><SfProjectMessage id="/source_132522d87d77e5d7be2e2b71" /></p>
      <button disabled={props.busy} onClick={() => void act(async () => { await abandonTtrpgOpenSituationDeskWaitV1({ ...input(), decision: 'abandon-wait-as-unknown' }) }, new SfOpenMessageText("/source_07db6c18b8b9daaccafc1a3f",'等待已结束，原请求的结果与费用仍按未知保留，未再次发送。'))}><SfProjectMessage id="/source_721bed2036b590d2798582ed" /></button></aside>}
    {page?.request?.status === 'unknown' && <p><SfProjectMessage id="/source_a4fc84286c154d553010ff19" /></p>}
    {page?.request?.status === 'failed' && <p><SfProjectMessage id="/source_3727a2a6f1f705f5d27b5248" /></p>}
    {page?.request && !page.request.local && <p><SfProjectMessage id="/source_bdacee6bcd5961ee2a564e2f" /></p>}
    {page?.request?.status === 'succeeded' && !page.summary && page.currentWindow && page.request.local && <button disabled={props.busy} onClick={() => void act(async () => { await recoverTtrpgOpenSituationDeskV1(input()) }, new SfOpenMessageText("/source_f96118552c49747483c7dd46",'已恢复原回答，未再次请求模型。'))}><SfProjectMessage id="/source_7b53043bf0f0ed271db7050f" /></button>}
    {page?.summary && !page.privateGm && <p role="status"><SfProjectMessage id="/source_6782618b5390a3aba5e2cf76" params={{p0: (page.adopted ? getSfHelperCopy2().text("/source_e649f2a83336911627ae78b3") : page.stopped ? getSfHelperCopy2().text("/source_bc73f5a3c0f1e6acd8bc4760") : getSfHelperCopy2().text("/source_0b6ff459721cca11b3796d1f"))}} /></p>}
    {candidate && <section aria-label={sfProjectCopy.text("/source_1e2f5ed64aa92e69dd6071f2")}><h3>{page?.adopted ? <SfProjectMessage2 id="/source_a750f85c3a3795b7c455f415" /> : <SfProjectMessage2 id="/source_b404d6cb6e2a5dd273af4b09" />}</h3>
      {template ? <><h4><SfProjectMessage id="/source_2e4638d9a07ec35d8dfcbe84" /></h4><p>{template.title}</p><h4><SfProjectMessage id="/source_c8a379e2977b81c6a6b06379" /></h4>
        {template.interventionPoints.map(p => <article key={p.pointKey}><p>{p.affordanceHint}</p><p>{audiences[p.visibleTo]}：{p.knownByActorKeys.map(name).join('、') || <SfProjectMessage2 id="/source_cba46369b4af81e6b82326f4" />}；{p.requiresPredicate ? conditionText(p.requiresPredicate, name) : <SfProjectMessage2 id="/source_325c6193acd827a228302ec0" />}</p></article>)}
        <h4><SfProjectMessage id="/source_e507decda32c31147b72828e" /></h4>{template.evidence.map(e => <article key={e.clueRef}><strong>{e.title}</strong><p>{e.description}</p>
          <p><SfProjectMessage id="/source_0366098536ca3ba5d5e883a5" params={{p0: (audiences[e.audience]), p1: (e.knownByActorKeys.map(name).join('、') || getSfHelperCopy2().text("/source_7f1018701b8670e6f78de6bb"))}} /></p>
          <p><SfProjectMessage id="/source_b6afd223d835af4e9573623a" params={{p0: (audiences[e.discoveryPolicy.allowedAudience]), p1: (e.discoveryPolicy.recipientActorKeys.map(name).join('、') || (['public', 'party'].includes(e.discoveryPolicy.allowedAudience) ? getSfHelperCopy2().text("/source_ee7d2a8f1ab9769839ecb01d") : getSfHelperCopy2().text("/source_1e3f965d44ff9ffe6a9e57f0"))), p2: (e.discoveryPolicy.requiresPlayerConfirmation ? getSfHelperCopy2().text("/source_380c4f624150244dc7afe52a") : getSfHelperCopy2().text("/source_935701bfa7f364139070bb94"))}} /></p>
          <p><SfProjectMessage id="/source_9520f4a471baeeadfc347bf6" params={{p0: (conditions(e.discoveryPolicy.preconditions)), p1: (e.discoveryPolicy.paths.map(p => name(p.key)).join('、'))}} /></p>
        </article>)}
        <details><summary><SfProjectMessage id="/source_9d9fbdaccbf8ab1509997c9a" /></summary><p>{template.driverGoal}</p><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{JSON.stringify(template, null, 2)}</pre></details>
      </> : <p><SfProjectMessage id="/source_ec82bd9e8790b05c75b7bed6" /></p>}
      {candidate.artifact.issues.filter(i => i.suggestedAction !== 'none').map(i => <p key={i.code + i.path}>{creativeIssueText(lang, i)}</p>)}
      <details><summary><SfProjectMessage id="/source_44432d3b7674fd520a2b6a53" /></summary><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{candidate.artifact.originalText}</pre></details>
      {page?.confirmationUnavailable && <p>{page.confirmationUnavailable}</p>}
      {page?.canConfirm && <fieldset disabled={props.busy}><legend><SfProjectMessage id="/source_5f7cb65478a3273af7bc2d98" /></legend>
        <label><SfProjectMessage id="/source_b0ed7cfcd6d9e8292f31bd5f" params={{p0: (<input type="checkbox" checked={disclosedHash === page.templateHash} onChange={e => setDisclosedHash(e.target.checked ? page.templateHash! : '')} />)}} /></label>
        <button disabled={!disclosedHash || disclosedHash !== page.templateHash} onClick={() => void act(async () => { await confirmTtrpgOpenSituationDeskV1({ ...input(), candidateHash: candidate.candidateHash, templateHash: disclosedHash, disclosure: 'player-and-discovery-text-reviewed' }) }, new SfOpenMessageText("/source_b61e43894a1f1c07784d98a1",'已采用局势定义，尚未启用。'))}><SfProjectMessage id="/source_d598d0cdd96dad31cccbe97f" /></button>
      </fieldset>}
      {!page?.adopted && !page?.declined && page?.currentWindow && <button disabled={props.busy} onClick={() => void act(async () => { await declineTtrpgOpenSituationDeskV1({ ...input(), candidateHash: candidate.candidateHash }) }, new SfOpenMessageText("/source_22eb87fccd32fc8bfb7a07db",'这份局势已放弃，原回复保留。'))}><SfProjectMessage id="/source_b3eb38265d13bb605be76f28" /></button>}
      {page?.declined && <p><SfProjectMessage id="/source_514c9ba88c594477fd7db5e3" /></p>}
    </section>}
    {page?.adopted && <p role="status"><SfProjectMessage id="/source_2a0c05b40be38f59f6e83e75" /></p>}
    {page?.receiptPending && candidate && <button disabled={props.busy} onClick={() => void act(async () => { await repairTtrpgOpenSituationDeskV1({ ...input(), candidateHash: candidate.candidateHash }) }, new SfOpenMessageText("/source_7d62c2b2f75598ab2709369d",'已补齐原采用回执，未重复采用。'))}><SfProjectMessage id="/source_b166d8c4bcbf70806ee557f4" /></button>}
    {page?.currentWindow && <button disabled={props.busy || page.request?.status === 'dispatched'} onClick={() => void act(async () => { await finishTtrpgOpenSituationDeskV1(input()) }, new SfOpenMessageText("/source_a029e923d81431c7ed356ddf",'本次局势拟定已结束，已采用定义和原记录保留。'))}>{page.adopted ? <SfProjectMessage2 id="/source_146788eb50ac240b487ed9fb" /> : <SfProjectMessage2 id="/source_3390d85232367750a3e65a3a" />}</button>}
    {page?.stopRepairs.map(epochKey => <aside key={epochKey}><p><SfProjectMessage id="/source_7fbfe2d79bffed51a55ed3c1" /></p><button disabled={props.busy} onClick={() => void act(async () => { await reconcileTtrpgOpenStoppedSituationV1({ ...input(), epochKey }) }, new SfOpenMessageText("/source_f7e6f98b0a06f94536cf46e2",'局势拟定的结束记录已补齐。'))}><SfProjectMessage id="/source_ff481beb0b636dfcdf38a76b" /></button></aside>)}
    {Boolean(page?.accepted.length) && <section aria-label={sfProjectCopy.text("/source_9074efc05e205c32ef2756c7")}><h3><SfProjectMessage id="/source_9074efc05e205c32ef2756c7" /></h3>{page!.accepted.map(r => <article key={r.templateKey}><p>{r.title} · {{ active: sfDisplayCopy.text("/source_e2c6c51d09a9d2b4fa9e0414"), queued: sfDisplayCopy.text("/source_a855fd34bbcc0e58ce8a29a0"), saved: sfDisplayCopy.text("/source_db03f2bc1ce17ae63655189b") }[r.status]}</p>
      <button disabled={props.busy || !page!.canEnable || r.status !== 'saved'} onClick={() => void act(async () => {
        const event = await enableTtrpgOpenSituationDeskV1({ ...input(), templateKey: r.templateKey, submissionKey: crypto.randomUUID() })
        const result = JSON.parse(event.payloadJson).result as { transition: 'activated' | 'queued' | 'existing' | 'rejected' }
        return {
          activated: new SfOpenMessageText('/source_41638ba08cb274525f4dc78c', '该局势已启用。'),
          queued: new SfOpenMessageText('/source_583cd3f4a8245a4f140b3106', '局势已进入等待队列。'),
          existing: new SfOpenMessageText('/source_0f072a0d86d54712190c06a8', '该局势已在运行或等待。'),
          rejected: new SfOpenMessageText('/source_e2502a2fc58e08758f2a463e', '未满足启用条件，已采用定义仍保留。'),
        }[result.transition]
      })}><SfProjectMessage id="/source_2b01d227895b3bd4c005fc9a" params={{p0: (r.title)}} /></button></article>)}</section>}
  </details>
}
