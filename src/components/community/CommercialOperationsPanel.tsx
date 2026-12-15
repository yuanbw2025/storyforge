import { useTranslation } from '../../i18n'
import { communityStateLabel } from '../../i18n/community-status'
import { displayCommunitySharing } from '../../i18n/community-sharing'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleDollarSign, Headphones, Loader2, RefreshCw, ServerCog, ShieldCheck } from 'lucide-react'
import { CommercialOperationsHttpClientV1 } from '../../lib/commercial/operations-http-client'
import type {
  CommercialDeletionRequestV1,
  CommercialIncidentV1,
  CommercialPayoutAccountV1,
  CommercialPayoutV1,
  CommercialSupportTicketV1,
} from '../../lib/commercial/operations-authority'

type OperationsClientV1 = Pick<CommercialOperationsHttpClientV1,
  'status' | 'myTickets' | 'openTicket' | 'replyTicket' | 'myPayoutAccounts' | 'registerPayoutAccount'
  | 'balance' | 'myPayouts' | 'requestPayout' | 'myDeletions' | 'requestDeletion'>

export default function CommercialOperationsPanel(props: { client: OperationsClientV1 | null; accessToken: string }) {
 const sfDisplayCopy=useSfDisplayCopy()


  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()
  const deletionScopeLabels = {
    profile: sfProjectCopy.text('/source_b94d13a45ea21152fd63e193'),
    'community-content': sfProjectCopy.text('/source_f32fd38c443947e4f088cafa'),
    'all-hosted-data': sfProjectCopy.text('/source_90b258cbeeb2a4cd3f0bd626'),
  }

  const [mode, setMode] = useState<'status' | 'support' | 'settlement' | 'privacy'>('status')
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const [incidents, setIncidents] = useState<CommercialIncidentV1[]>([])
  const [tickets, setTickets] = useState<CommercialSupportTicketV1[]>([])
  const [ticketSubject, setTicketSubject] = useState('')
  const [ticketBody, setTicketBody] = useState('')
  const [replyBody, setReplyBody] = useState('')
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [accounts, setAccounts] = useState<CommercialPayoutAccountV1[]>([])
  const [payouts, setPayouts] = useState<CommercialPayoutV1[]>([])
  const [balance, setBalance] = useState(0)
  const [providerAccountKey, setProviderAccountKey] = useState('')
  const [payoutAmount, setPayoutAmount] = useState(0)
  const [deletions, setDeletions] = useState<CommercialDeletionRequestV1[]>([])
  const [deletionScope, setDeletionScope] = useState<CommercialDeletionRequestV1['scope']>('profile')
  const [deletionReason, setDeletionReason] = useState('')
  const requestIds = useRef(new Map<string, string>())
  const requestId = (key: string) => {
    const prior = requestIds.current.get(key)
    if (prior) return prior
    const next = `operations.${crypto.randomUUID()}`
    requestIds.current.set(key, next)
    return next
  }
  const run = useCallback(async (key: string, operation: () => Promise<void>) => {
    setBusy(key); setError(''); setMessage('')
    try { await operation() } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) } finally { setBusy(null) }
  }, [setMessage, setError])
  const token = props.accessToken.trim()
  const requireAccount = () => {
    if (!props.client) throw new SfProjectCopyError("/source_053aee2cab2ccce9fa930929", '请先配置平台服务地址。')
    if (!token) throw new SfProjectCopyError("/source_fd8139f938d0b605aee9c681", '请输入账号访问凭据。')
    return props.client
  }
  const loadStatus = useCallback(() => run('status', async () => {
    if (!props.client) throw new SfProjectCopyError("/source_053aee2cab2ccce9fa930929", '请先配置平台服务地址。')
    setIncidents(await props.client.status())
  }), [props.client, run])
  useEffect(() => { if (props.client) void loadStatus() }, [loadStatus, props.client])
  const loadTickets = () => run('tickets', async () => setTickets(await requireAccount().myTickets(token)))
  const openTicket = () => run('ticket-open', async () => {
    const ticket = await requireAccount().openTicket({ accessToken: token, requestId: requestId(`ticket:${ticketSubject}:${ticketBody}`), category: 'technical', subject: ticketSubject.trim(), body: ticketBody.trim(), orderId: null, priority: 'normal' })
    setTickets(current => [ticket, ...current]); setSelectedTicketId(ticket.ticketId); setMessage(new SfProjectCopyText("/source_5c78a379bd487970f22bb0ef", '工单已提交，正文只对你和客服可见。'))
  })
  const reply = () => run('ticket-reply', async () => {
    if (!selectedTicketId) throw new SfProjectCopyError("/source_5c95530c0bddf15dac03d8f3", '请先选择工单。')
    const ticket = await requireAccount().replyTicket({ accessToken: token, requestId: requestId(`reply:${selectedTicketId}:${replyBody}`), ticketId: selectedTicketId, body: replyBody.trim() })
    setTickets(current => current.map(row => row.ticketId === ticket.ticketId ? ticket : row)); setReplyBody('')
  })
  const loadSettlement = () => run('settlement', async () => {
    const client = requireAccount()
    const [nextAccounts, nextPayouts, nextBalance] = await Promise.all([client.myPayoutAccounts(token), client.myPayouts(token), client.balance(token, 'CNY')])
    setAccounts(nextAccounts); setPayouts(nextPayouts); setBalance(nextBalance)
  })
  const registerAccount = () => run('account-register', async () => {
    const account = await requireAccount().registerPayoutAccount({ accessToken: token, requestId: requestId(`account:${providerAccountKey}`), providerAccountKey: providerAccountKey.trim(), countryCode: 'CN', currencies: ['CNY'] })
    setAccounts(current => [account, ...current]); setMessage(new SfProjectCopyText("/source_5449db1310aafa1a1990970d", '结算账户令牌已登记，须经财务验证后才能提现。'))
  })
  const requestPayout = () => run('payout', async () => {
    const account = accounts.find(row => row.status === 'verified')
    if (!account) throw new SfProjectCopyError("/source_1b8bdb19734afff5cf786f2c", '没有已验证的 CNY 结算账户。')
    const payout = await requireAccount().requestPayout({ accessToken: token, requestId: requestId(`payout:${account.accountId}:${payoutAmount}`), accountId: account.accountId, currency: 'CNY', amountMinor: payoutAmount })
    setPayouts(current => [payout, ...current]); setBalance(current => current - payout.amountMinor); setMessage(new SfProjectCopyText("/source_c7b2397f92c1c994cd47e74e", '提现申请已创建，金额已从可用余额预留。'))
  })
  const loadPrivacy = () => run('privacy', async () => setDeletions(await requireAccount().myDeletions(token)))
  const requestDeletion = () => run('deletion', async () => {
    const deletion = await requireAccount().requestDeletion({ accessToken: token, requestId: requestId(`deletion:${deletionScope}:${deletionReason}`), scope: deletionScope, reason: deletionReason.trim() })
    setDeletions(current => [deletion, ...current]); setMessage(new SfProjectCopyText("/source_a5569fcb009f723132c39a95", '数据删除请求已登记；依法保留的数据会在完成回执中单列。'))
  })
  const selectedTicket = tickets.find(row => row.ticketId === selectedTicketId) ?? null

  return <section className="space-y-4 rounded-lg border border-border bg-bg-elevated p-5" data-testid="commercial-operations">
    <div className="flex flex-wrap items-center gap-2"><ServerCog className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_b6c9a96a2baf099588153a87" /></h3>{busy && <Loader2 className="ml-auto h-4 w-4 animate-spin text-accent" />}</div>
    <div className="flex flex-wrap gap-2">{([['status', sfDisplayCopy.text("/source_e8a4f7c09d1604eb4e6c4780")], ['support', sfDisplayCopy.text("/source_73c20614bb204536aa65cf72")], ['settlement', sfDisplayCopy.text("/source_cedca982055a855d9c624578")], ['privacy', sfDisplayCopy.text("/source_ebdc835e8f877509f4267f34")]] as const).map(([value, label]) => <button key={value} onClick={() => setMode(value)} className={`rounded border px-3 py-2 text-xs ${mode === value ? 'border-accent text-accent' : 'border-border text-text-muted'}`}>{label}</button>)}</div>
    {mode === 'status' ? <div><button disabled={busy != null || !props.client} onClick={() => void loadStatus()} className="flex items-center gap-1 rounded border border-border px-3 py-2 text-xs text-text-primary"><SfProjectMessage id="/source_f36cc5670e82639674879d35" params={{p0: (<RefreshCw className="h-3.5 w-3.5" />)}} /></button><div className="mt-3 space-y-2">{incidents.map(row => <article key={row.incidentId} className="rounded border border-border bg-bg-base p-3"><strong className="text-xs text-text-primary">{row.title} · {communityStateLabel(lang, row.status)}</strong><p className="mt-1 text-xs text-text-muted">{row.publicMessage}</p></article>)}{!incidents.length && <p className="text-xs text-success"><SfProjectMessage id="/source_79a36ed00193c7589d90002e" /></p>}</div></div>
      : mode === 'support' ? <div className="grid gap-4 lg:grid-cols-2"><div><div className="flex gap-2"><Headphones className="h-4 w-4 text-accent" /><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_33bc517653ac5013c5ccaf8c" /></strong><button onClick={() => void loadTickets()} disabled={busy != null} className="ml-auto text-[10px] text-accent"><SfProjectMessage2 id="/source_49b82082c0dd4e57febcfe67" /></button></div><div className="mt-2 space-y-2">{tickets.map(row => <button key={row.ticketId} onClick={() => setSelectedTicketId(row.ticketId)} className="block w-full rounded border border-border bg-bg-base p-3 text-left"><span className="text-xs text-text-primary">{row.subject}</span><span className="float-right text-[10px] text-text-muted">{communityStateLabel(lang, row.status)}</span></button>)}</div><div className="mt-3 grid gap-2"><input aria-label={sfProjectCopy.text("/source_577ee172bd6755ccc9f76990")} value={ticketSubject} onChange={event => setTicketSubject(event.target.value)} placeholder={sfProjectCopy.text("/source_a1bfe00403bedc1f055678cc")} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /><textarea aria-label={sfProjectCopy.text("/source_6f20baafab8fd51fc0e01109")} value={ticketBody} onChange={event => setTicketBody(event.target.value)} placeholder={sfProjectCopy.text("/source_db3a5d6c75c53a3be9ec1e12")} className="min-h-24 rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /><button disabled={!ticketSubject.trim() || !ticketBody.trim() || busy != null} onClick={() => void openTicket()} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_31325070f8dc63766fcabf08" /></button></div></div><div>{selectedTicket ? <><strong className="text-xs text-text-primary">{selectedTicket.subject}</strong><div className="mt-2 max-h-64 space-y-2 overflow-auto">{selectedTicket.messages.map(row => <p key={row.messageId} className="rounded bg-bg-base p-2 text-xs text-text-muted">{row.body}</p>)}</div><textarea aria-label={sfProjectCopy.text("/source_838c4bea9c38f20e995edbfd")} value={replyBody} onChange={event => setReplyBody(event.target.value)} className="mt-2 min-h-20 w-full rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /><button disabled={!replyBody.trim() || busy != null} onClick={() => void reply()} className="mt-2 rounded border border-accent px-3 py-2 text-xs text-accent"><SfProjectMessage id="/source_cf945e21ddefbb46e97ad780" /></button></> : <p className="text-xs text-text-muted"><SfProjectMessage id="/source_99a58d626f5419b2ac56692f" /></p>}</div></div>
      : mode === 'settlement' ? <div><div className="flex items-center gap-2"><CircleDollarSign className="h-4 w-4 text-accent" /><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_636d3b282db990f57d683fcd" params={{p0: ((balance / 100).toFixed(2))}} /></strong><button onClick={() => void loadSettlement()} disabled={busy != null} className="ml-auto text-[10px] text-accent"><SfProjectMessage2 id="/source_49b82082c0dd4e57febcfe67" /></button></div><div className="mt-3 grid gap-2 md:grid-cols-2"><input aria-label={sfProjectCopy.text("/source_233bc3ce9c8618344cf594a7")} value={providerAccountKey} onChange={event => setProviderAccountKey(event.target.value)} placeholder={sfProjectCopy.text("/source_7abd45aaa82d30342a07c158")} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /><button disabled={!providerAccountKey.trim() || busy != null} onClick={() => void registerAccount()} className="rounded border border-border px-3 py-2 text-xs text-text-primary"><SfProjectMessage id="/source_1941dc66a6c0db3418ff0657" /></button><input aria-label={sfProjectCopy.text("/source_8756281410d139511b779dc3")} type="number" min={1} value={payoutAmount} onChange={event => setPayoutAmount(Math.max(0, Number(event.target.value) || 0))} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /><button disabled={payoutAmount < 1 || payoutAmount > balance || busy != null} onClick={() => void requestPayout()} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_06f2d6aab9cc6c2bc16eb8ac" /></button></div><div className="mt-3 text-[10px] text-text-muted"><SfProjectMessage id="/source_cac4970ed5f448e835cccd88" params={{p0: (accounts.map(row => `${row.accountId} ${communityStateLabel(lang, row.status)}`).join(lang === 'zh-CN' ? '；' : '; ') || getSfHelperCopy().text("/source_4727e6ddb141863b54ba9d3a")), p1: (<br />), p2: (payouts.map(row => `${row.payoutId} ${communityStateLabel(lang, row.status)}`).join(lang === 'zh-CN' ? '；' : '; ') || getSfHelperCopy().text("/source_4727e6ddb141863b54ba9d3a"))}} /></div></div>
      : <div><div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent" /><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_08da0f40cf7ac86ed3594898" /></strong><button onClick={() => void loadPrivacy()} disabled={busy != null} className="ml-auto text-[10px] text-accent"><SfProjectMessage2 id="/source_49b82082c0dd4e57febcfe67" /></button></div><p className="mt-2 text-xs leading-5 text-text-muted"><SfProjectMessage id="/source_041db7455f6c99b7b9bc7eef" /></p><div className="mt-3 grid gap-2 md:grid-cols-2"><select aria-label={sfProjectCopy.text("/source_e7bc22d4fddc7c43aa9ee22a")} value={deletionScope} onChange={event => setDeletionScope(event.target.value as CommercialDeletionRequestV1['scope'])} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="profile">{deletionScopeLabels['profile']}</option><option value="community-content">{deletionScopeLabels['community-content']}</option><option value="all-hosted-data">{deletionScopeLabels['all-hosted-data']}</option></select><input aria-label={sfProjectCopy.text("/source_bc4e7c36df412a3f26e517dc")} value={deletionReason} onChange={event => setDeletionReason(event.target.value)} placeholder={sfProjectCopy.text("/source_c707e52e0ad9124d2c98c204")} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /></div><button disabled={!deletionReason.trim() || busy != null} onClick={() => void requestDeletion()} className="mt-2 rounded border border-danger/50 px-3 py-2 text-xs text-danger disabled:opacity-40"><SfProjectMessage id="/source_1ad205d93d7b1457a7cd048c" /></button><div className="mt-3 space-y-1">{deletions.map(row => <p key={row.deletionId} className="text-[10px] text-text-muted">{row.deletionId} · {deletionScopeLabels[row.scope]} · {communityStateLabel(lang, row.status)}{row.execution ? ` · ${displayCommunitySharing(lang, 'deletionReceipt', { id: row.execution.receiptHash })}` : ''}</p>)}</div></div>}
    {message && <p className="rounded border border-success/30 bg-success/10 p-3 text-xs text-success">{message}</p>}
    {error && <p className="rounded border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{error}</p>}
  </section>
}
