import { useTranslation } from '../../i18n'
import { communityStateLabel } from '../../i18n/community-status'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { preserveProjectUiMessage, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyFragment, ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useState } from 'react'
import { AlertTriangle, Loader2, RefreshCw, Scale, Send, ShieldAlert } from 'lucide-react'
import type { CommunityReportV1, CommunityReportViewV1 } from '../../lib/community/authority'
import type { CommunityHttpClientV1, CommunityHttpErrorV1 } from '../../lib/community/http-client'
import { createCommunityRequestIntentsV1 } from '../../lib/community/request-intent'

type SafetyClientV1 = Pick<CommunityHttpClientV1, 'createReport' | 'myReports' | 'createAppeal' | 'myAppeals'>

function messageOf(error: unknown) {
  const typed = error as Partial<CommunityHttpErrorV1>
  if (typed?.code === 'appeal_forbidden') return new SfProjectCopyText('/source_5d385fc44ea672049d5e3a33', '当前账号不是这项处罚的主体，或该处罚尚不能申诉。')
  if (typed?.diagnostic instanceof ProjectCopyFragment) return typed.diagnostic
  return preserveProjectUiMessage(error, error instanceof Error ? error.message.replace(/^\[[^\]]+\]\s*/, '') : String(error))
}

export default function CommunitySafetyPanel(props: {
  client: SafetyClientV1 | null
  accessToken: string
}) {
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()
  const subjectLabels = {
    profile: sfProjectCopy.text('/source_d2ff54dc6e3f4ef3d94c2096'),
    listing: sfProjectCopy.text('/source_4e3a9457588f229625494f93'),
    lfg: sfProjectCopy.text('/source_42b3139749290948469d40db'),
    room: sfProjectCopy.text('/source_924aa19c8db46923b6235fe8'),
    review: sfProjectCopy.text('/source_d7085726d285aa2de3f53409'),
  }
  const categoryLabels = {
    harassment: sfProjectCopy.text('/source_7416bb1978550e7f518bd9d9'),
    'unsafe-content': sfProjectCopy.text('/source_27b9f92dba3a5253d0815101'),
    rights: sfProjectCopy.text('/source_13c30a412a950d13b06dc82e'),
    fraud: sfProjectCopy.text('/source_c473128076244948dd69fabb'),
    'minor-safety': sfProjectCopy.text('/source_5a5ddff5ec77a95f8a1d96be'),
    other: sfProjectCopy.text('/source_a49c2b845353beef18d2328c'),
  }

  const [subjectType, setSubjectType] = useState<CommunityReportV1['subjectType']>('profile')
  const [subjectId, setSubjectId] = useState('')
  const [category, setCategory] = useState<CommunityReportV1['category']>('harassment')
  const [details, setDetails] = useState('')
  const [reports, setReports] = useState<CommunityReportViewV1[]>([])
  const [appealReportId, setAppealReportId] = useState('')
  const [appealStatement, setAppealStatement] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const [requestIntents] = useState(createCommunityRequestIntentsV1)

  const token = () => {
    if (!props.accessToken.trim()) throw new SfProjectCopyError("/source_c3f2962892f21bcb1aa1b48e", '请输入当前账号的访问凭据。')
    return props.accessToken.trim()
  }
  const run = async (operation: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('')
    try { await operation() } catch (cause) { setError(messageOf(cause)) }
    finally { setBusy(false) }
  }
  const refresh = () => run(async () => {
    if (!props.client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    const accessToken = token()
    const [nextReports] = await Promise.all([props.client.myReports(accessToken), props.client.myAppeals(accessToken)])
    setReports(nextReports)
  })
  const submitReport = () => run(async () => {
    const client = props.client
    if (!client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    const accessToken = token()
    const bodyInput = { subjectType, subjectId: subjectId.trim(), category, details: details.trim() }
    await requestIntents.send(client, accessToken, 'safety.report', bodyInput, ({ requestId }) => client.createReport({
      accessToken, requestId, ...bodyInput,
    }))
    setMessage(new SfProjectCopyText("/source_11a80e2644f5f8d3ed208405", '举报已进入治理队列；自由正文只对举报者和治理人员可见。'))
    setReports(await client.myReports(accessToken))
  })
  const submitAppeal = () => run(async () => {
    const client = props.client
    if (!client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    const accessToken = token()
    const bodyInput = { reportId: appealReportId, statement: appealStatement.trim() }
    await requestIntents.send(client, accessToken, 'safety.appeal', bodyInput, ({ requestId }) => client.createAppeal({
      accessToken, requestId, ...bodyInput,
    }))
    setMessage(new SfProjectCopyText("/source_a7cb65482708314ace619b42", '申诉已提交到独立复核队列。'))
    setReports(await client.myReports(accessToken))
  })

  return <div className="space-y-4" data-testid="community-safety-center">
    <section className="rounded-lg border border-warning/30 bg-bg-elevated p-5">
      <div className="flex items-start gap-3"><ShieldAlert className="mt-0.5 h-5 w-5 text-warning" /><div><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_6c9d3a6f47013034130d7807" /></h3><p className="mt-1 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_d4b5bd22f18b129699adf324" /></p></div>{busy && <Loader2 className="ml-auto h-4 w-4 animate-spin text-accent" />}</div>
      <div className="mt-4 grid gap-3 md:grid-cols-2"><label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_ed9082e193ed2ac075617bb7" params={{p0: (<select value={subjectType} onChange={event => setSubjectType(event.target.value as CommunityReportV1['subjectType'])} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="profile">{subjectLabels['profile']}</option><option value="listing">{subjectLabels['listing']}</option><option value="lfg">{subjectLabels['lfg']}</option><option value="room">{subjectLabels['room']}</option><option value="review">{subjectLabels['review']}</option></select>)}} /></label><label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_3d29534b9ae753d39580d515" params={{p0: (<input aria-label={sfProjectCopy.text("/source_af1ed76ea17b8cf59216c2ae")} value={subjectId} onChange={event => setSubjectId(event.target.value)} className="rounded border border-border bg-bg-base p-2 font-mono text-[10px] text-text-primary" />)}} /></label><label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_e43ab760692c4f93c8588610" params={{p0: (<select value={category} onChange={event => setCategory(event.target.value as CommunityReportV1['category'])} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="harassment">{categoryLabels['harassment']}</option><option value="unsafe-content">{categoryLabels['unsafe-content']}</option><option value="rights">{categoryLabels['rights']}</option><option value="fraud">{categoryLabels['fraud']}</option><option value="minor-safety">{categoryLabels['minor-safety']}</option><option value="other">{categoryLabels['other']}</option></select>)}} /></label><label className="grid gap-1 text-[10px] text-text-muted md:col-span-2"><SfProjectMessage id="/source_8d9259ef9f6212661df7226c" params={{p0: (<textarea value={details} onChange={event => setDetails(event.target.value)} rows={4} maxLength={4000} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label></div>
      <button disabled={busy || !props.client || !props.accessToken.trim() || !subjectId.trim() || !details.trim()} onClick={() => void submitReport()} className="mt-3 flex items-center gap-2 rounded bg-warning px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_d447741bcf67b2075c9369a8" params={{p0: (<Send className="h-4 w-4" />)}} /></button>
    </section>

    <section className="rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-center gap-2"><Scale className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_f1dd1ccd7e4206d20f6f2617" /></h3><button disabled={busy || !props.client || !props.accessToken.trim()} onClick={() => void refresh()} className="ml-auto flex items-center gap-1 rounded border border-border px-3 py-2 text-xs text-text-primary disabled:opacity-40"><SfProjectMessage id="/source_6e57afd2070814d2db6d10ce" params={{p0: (<RefreshCw className="h-3.5 w-3.5" />)}} /></button></div>
      <div className="mt-4 space-y-2">{reports.map(report => <article key={`${report.relation}:${report.reportId}`} className="rounded border border-border bg-bg-base p-3"><div className="flex flex-wrap items-center gap-2"><strong className="font-mono text-[10px] text-text-primary">{report.reportId}</strong><span className="rounded bg-bg-surface px-2 py-0.5 text-[9px] text-text-muted">{report.relation === 'reporter' ? <SfProjectMessage2 id="/source_11b7e315fbe95b6d56a95bdd" /> : <SfProjectMessage2 id="/source_2bea86e55d2b38f911571a8e" />}</span><span className="text-[9px] text-text-muted">{communityStateLabel(lang, report.status)}{report.action ? ` · ${communityStateLabel(lang, report.action)}` : ''}</span></div><p className="mt-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_5bcc3e61ed5bc352683066f2" params={{p0: (subjectLabels[report.subjectType]), p1: (report.subjectId), p2: (categoryLabels[report.category]), p3: (report.reasonCode ? getSfHelperCopy().text("/source_8261806ffd155ef6c6518072",{p0:(`${(report.reasonCode)}`)}) : '')}} /></p>{report.details && <p className="mt-2 text-xs leading-5 text-text-secondary">{report.details}</p>}{report.relation === 'subject' && report.status === 'actioned' && <button onClick={() => setAppealReportId(report.reportId)} className="mt-2 rounded border border-accent px-3 py-1.5 text-xs text-accent"><SfProjectMessage id="/source_9fe9ea77936aa5b091b9fdb0" /></button>}</article>)}{reports.length === 0 && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_9219efdb2c7516e0885d9034" /></p>}</div>
      {appealReportId && <div className="mt-4 rounded border border-accent/30 bg-accent/5 p-3"><div className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-accent" /><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_3aad349459f5c03daf400d39" params={{p0: (appealReportId)}} /></strong></div><textarea aria-label={sfProjectCopy.text("/source_f92e74379e475c31181b8df8")} value={appealStatement} onChange={event => setAppealStatement(event.target.value)} maxLength={4000} rows={4} className="mt-3 w-full rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /><button disabled={busy || !appealStatement.trim()} onClick={() => void submitAppeal()} className="mt-2 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_88c0e7c065ec6c09db225000" /></button></div>}
    </section>
    {message && <p className="rounded border border-success/30 bg-success/10 p-3 text-xs text-success">{message}</p>}
    {error && <p className="rounded border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{error}</p>}
  </div>
}
