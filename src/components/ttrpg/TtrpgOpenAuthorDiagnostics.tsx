import { useTranslation } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useRef, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import { downloadTextFile } from '../../lib/export/text-export'
import { listTtrpgOpenAuthorPlaytestsV1, readTtrpgOpenAuthorDiagnosticsV1,
  exportTtrpgOpenAuthorDiagnosticsV1, draftTtrpgOpenAuthorRevisionV1, ttrpgAuthorGateLabelsV1,
  type TtrpgOpenAuthorDiagnosticsV1 } from '../../lib/ttrpg/open-author-diagnostics'

export default function TtrpgOpenAuthorDiagnostics({ scope, productionId, onRevisionDraft }: {
  scope: WorkspaceScope; productionId: number; onRevisionDraft: (text: string) => boolean
}) {
  const { lang } = useTranslation()
  const labels = ttrpgAuthorGateLabelsV1(lang)
  const sfProjectCopy = useSfProjectCopy()

  const [sessions,setSessions] = useState<Awaited<ReturnType<typeof listTtrpgOpenAuthorPlaytestsV1>> | null>(null)
  const [sessionId,setSessionId] = useState<number | null>(null)
  const [diagnostics,setDiagnostics] = useState<TtrpgOpenAuthorDiagnosticsV1 | null>(null)
  const [busy,setBusy] = useState(false), [error,setError] = useSfProjectMessageState(''), [notice,setNotice] = useSfProjectMessageState('')
  const generation = useRef({ value: 0 }).current
  useEffect(() => {
    generation.value++;setSessions(null);setSessionId(null);setDiagnostics(null);setError('');setNotice('');setBusy(false)
    return () => { generation.value++ }
  }, [scope.projectId, scope.worldId, scope.workId, productionId, generation, setError, setNotice])
  async function run(action: (current: () => boolean) => Promise<void>) {
    const token = ++generation.value, current = () => generation.value === token
    setBusy(true);setError('');setNotice('')
    try { await action(current) } catch (e) { if (current()) setError(preserveSfProjectMessage(e, String(e), "string")) }
    finally { if (current()) setBusy(false) }
  }
  const locator = sessionId === null ? null : { scope,productionId,sessionId }
  return <section className="lf-paper" data-testid="ttrpg-open-author-diagnostics">
    <h3><SfProjectMessage id="/source_29750a928f7a30d612a41278" /></h3>
    <p><SfProjectMessage id="/source_b48d4faef761998bbbc6b6db" /></p>
    <button className="lf-action" disabled={busy} onClick={() => void run(async current => {
      setDiagnostics(null);setSessionId(null)
      const rows = await listTtrpgOpenAuthorPlaytestsV1({ scope,productionId })
      if (current()) { setSessions(rows);setSessionId(rows[0]?.sessionId ?? null) }
    })}><SfProjectMessage id="/source_7684d2b2aba863227f32ab96" /></button>
    {sessions?.length === 0 && <p><SfProjectMessage id="/source_03bce6923a49090deea78eec" /></p>}
    {Boolean(sessions?.length) && <>
      <label><SfProjectMessage id="/source_f53ecb0f16386523505d50e3" params={{p0: (<select aria-label={sfProjectCopy.text("/source_3d6400cc55b7123dc4bcfd30")} value={sessionId ?? ''} disabled={busy}
        onChange={e => { generation.value++;setSessionId(Number(e.target.value));setDiagnostics(null);setError('');setNotice('') }}>
        {sessions!.map(s => <option key={s.sessionId} value={s.sessionId}><SfProjectMessage id="/source_daa1fd6bf6e946727f430150" params={{p0: (s.title), p1: (s.buildNumber), p2: (s.sourceKind === 'build' ? getSfHelperCopy().text("/source_2dee5b98f817e582c1d01d6a") : getSfHelperCopy().text("/source_9003d46e71abd865dc68de8d"))}} /></option>)}
      </select>)}} /></label>
      <button className="lf-action" disabled={busy || !locator} onClick={() => void run(async current => {
        if (!locator) return
        setDiagnostics(null)
        const result = await readTtrpgOpenAuthorDiagnosticsV1(locator)
        if (current()) setDiagnostics(result)
      })}><SfProjectMessage id="/source_f73e1e87e6ebd95be4b4474e" /></button>
    </>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {diagnostics && <>
      <p><SfProjectMessage id="/source_267abed4eae6bd6885f32f94" params={{p0: (diagnostics.report.source.buildNumber), p1: (diagnostics.report.worldTurn), p2: (diagnostics.report.head.sequence), p3: (diagnostics.report.stage.status === 'open' ? getSfHelperCopy().text("/source_dc9591e56d502b436c29bdd2") : getSfHelperCopy().text("/source_2127195ae277ccadf12037d1"))}} /></p>
      <details><summary><SfProjectMessage id="/source_3632f912eebf63b6e248b2d0" /></summary><pre>{JSON.stringify({ ...diagnostics.report.source, sessionKey: diagnostics.report.sessionKey, head: diagnostics.report.head },null,2)}</pre></details>
      {!diagnostics.report.latestEvaluations.length && <p><SfProjectMessage id="/source_cb6c83b47950f9024d6330db" /></p>}
      {diagnostics.report.latestEvaluations.map(e => <article key={e.actorKey}>
        <h4><SfProjectMessage id="/source_548035380d7f941cc6621691" params={{p0: (e.actorKey)}} /></h4>
        <p><SfProjectMessage id="/source_f26ddf3efb131f3b99d2e739" params={{p0: (e.sourceRef.sessionKey), p1: (e.sourceRef.sequence), p2: (e.inherited ? getSfHelperCopy().text("/source_b1b71198226961e6abb156cc") : '')}} /></p>
        <ul>{e.gates.map(g => <li key={g.key}><SfProjectMessage id="/source_81abe4f8f25a346677045d51" params={{p0: (<strong>{labels[g.key]}：{g.applicability === 'not-applicable' ? <SfProjectMessage2 id="/source_2746d995801b1cc88d3b666d" /> : g.passed ? <SfProjectMessage3 id="/source_636e01e0493f5a9244c19d01" /> : <SfProjectMessage3 id="/source_18c9e97fd010fbaf74c504c2" />}</strong>), p1: (g.consecutiveFailures)}} /><details><summary><SfProjectMessage id="/source_c8f2ec247b6dd269d0cc67f3" /></summary><ul>{g.evidence.map((text,i) => <li key={i}>{text}</li>)}</ul><p><SfProjectMessage id="/source_c14303e0c3f8f4e636437a31" params={{p0: (e.evaluationBasisHash)}} /></p></details>
        </li>)}</ul>
        {e.requestAuthorReview.length > 0 && <p><SfProjectMessage id="/source_1105c535dc2bd2f91ed26594" /></p>}
      </article>)}
      {diagnostics.report.recoveries.map(r => <p key={`${r.sourceRef.sessionKey}:${r.sourceRef.sequence}`}><SfProjectMessage id="/source_a8283d7ac5c03a12ae22f07b" params={{p0: (r.recoveryKey), p1: (r.result), p2: (r.stopReason ?? r.reason ?? getSfHelperCopy().text("/source_fe03cc605f59ccab4234fb61")), p3: (r.sourceRef.sessionKey), p4: (r.sourceRef.sequence)}} /></p>)}
      {diagnostics.report.pendingOperations.map(o => <p key={o.operationKey}><SfProjectMessage id="/source_f9e3e1bd02069ff4aaf6ee55" params={{p0: (o.operationKey), p1: (o.status), p2: (o.nextStep?.kind ?? getSfHelperCopy().text("/source_e90dc4ecfa880241f57b8acc"))}} /></p>)}
      <button className="lf-action" disabled={busy} onClick={() => void run(async current => {
        if (!locator) return
        const file = await exportTtrpgOpenAuthorDiagnosticsV1({ ...locator,expectedReceipt: diagnostics.receipt })
        if (current()) { downloadTextFile(file.content,file.filename,'application/json');setNotice(new SfProjectCopyText("/source_4b56d497d714398904e3c582", '诊断已导出，包含全部检查和恢复历史。')) }
      })}><SfProjectMessage id="/source_2155ff58d68abafc56e9668a" /></button>
      <button className="lf-action" disabled={busy} onClick={() => void run(async current => {
        if (!locator) return
        const text = await draftTtrpgOpenAuthorRevisionV1({ ...locator, locale: lang, expectedReceipt: diagnostics.receipt })
        if (current()) {
          if (onRevisionDraft(text)) setNotice(new SfProjectCopyText("/source_4a2909be90619c6c949efc03", '已加入下方修订要求；检查并明确创建修订轮次后才开始新的制作。'))
          else setError(new SfProjectCopyText("/source_ef50395e77cbf7d2a36251b8", '现有修订要求加上诊断超过一万字。已保留原文，请导出诊断并整理修订要求。'))
        }
      })}><SfProjectMessage id="/source_f800c2629939f8b1cf741484" /></button>
      <p><SfProjectMessage id="/source_32676372933b6814cf36acdd" /></p>
    </>}
  </section>
}
