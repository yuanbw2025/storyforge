import { readServiceMessage } from '../../i18n/service-message'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import type {
  CommercialDeletionRequestV1,
  CommercialIncidentV1,
  CommercialPayoutAccountV1,
  CommercialPayoutV1,
  CommercialSupportMessageV1,
  CommercialSupportTicketV1,
} from './operations-authority'

interface FetchResponseV1 { ok: boolean; status: number; text(): Promise<string> }
type FetchV1 = (input: string, init: {
  method: 'POST'; headers: Record<string, string>; body: string; signal: AbortSignal
}) => Promise<FetchResponseV1>

export class CommercialOperationsHttpErrorV1 extends SfNativeDiagnosticError {
  constructor(public readonly code: string, message: string | SfNativeDiagnosticFragment, public readonly retryable: boolean, public readonly status: number | null = null) {
    super(message, `[commercial-operations-http:${code}] `)
    this.name = 'CommercialOperationsHttpErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment, retryable = false, status: number | null = null): never {
  throw new CommercialOperationsHttpErrorV1(code, message, retryable, status)
}
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('protocol', ((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(row: Record<string, unknown>, keys: string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(row).length !== keys.length || Object.keys(row).some(key => !keys.includes(key))) fail('protocol', ((sfDetailP02)=>new SfProjectCopyText("/source_cd969de5c20c1f5600d04789",`${sfDetailP02} 字段不符合协议`,{p0:sfDetailP02}))(sfCopyParameter(label)))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 20_000): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum) fail('protocol', ((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}
function nullableText(value: unknown, label: string | SfProjectCopyFragment, maximum = 500): string | null { return value == null ? null : text(value, label, maximum) }
function integer(value: unknown, label: string | SfProjectCopyFragment): number {
  if (!Number.isInteger(value) || Number(value) < 0) fail('protocol', ((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}
function stringList(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.length > 1_000 || value.some(item => typeof item !== 'string')) fail('protocol', ((sfDetailP05)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return [...value]
}

function parseMessage(value: unknown): CommercialSupportMessageV1 {
  const row = record(value, 'message'); exact(row, ['messageId', 'authorId', 'visibility', 'body', 'createdAt'], 'message')
  if (!['requester', 'internal'].includes(String(row.visibility))) fail('protocol', new SfProjectCopyText("/source_3f0c89be9b8ad7e9a2fe15af",'message.visibility 无效'))
  return { messageId: text(row.messageId, 'messageId', 200), authorId: text(row.authorId, 'authorId', 200), visibility: row.visibility as CommercialSupportMessageV1['visibility'], body: text(row.body, 'body'), createdAt: integer(row.createdAt, 'createdAt') }
}
function parseTicket(value: unknown): CommercialSupportTicketV1 {
  const row = record(value, 'ticket'); exact(row, ['ticketId', 'requesterId', 'category', 'subject', 'orderId', 'status', 'priority', 'assignedTo', 'messages', 'createdAt', 'updatedAt'], 'ticket')
  const categories = ['payment', 'refund', 'access', 'content', 'safety', 'privacy', 'technical']
  const statuses = ['open', 'waiting-requester', 'waiting-support', 'resolved', 'closed']
  if (!categories.includes(String(row.category)) || !statuses.includes(String(row.status)) || !['normal', 'urgent'].includes(String(row.priority)) || !Array.isArray(row.messages)) fail('protocol', new SfProjectCopyText("/source_0dcc26915f76587f82302629",'ticket 枚举无效'))
  return { ticketId: text(row.ticketId, 'ticketId', 200), requesterId: text(row.requesterId, 'requesterId', 200), category: row.category as CommercialSupportTicketV1['category'], subject: text(row.subject, 'subject', 300), orderId: nullableText(row.orderId, 'orderId', 200), status: row.status as CommercialSupportTicketV1['status'], priority: row.priority as CommercialSupportTicketV1['priority'], assignedTo: nullableText(row.assignedTo, 'assignedTo', 200), messages: row.messages.map(parseMessage), createdAt: integer(row.createdAt, 'createdAt'), updatedAt: integer(row.updatedAt, 'updatedAt') }
}
function parsePayoutAccount(value: unknown): CommercialPayoutAccountV1 {
  const row = record(value, new SfProjectCopyText("/source_371d0dc28fdb3a947afe2937",'payout account')); exact(row, ['accountId', 'creatorId', 'providerAccountKey', 'countryCode', 'currencies', 'status', 'reviewedBy', 'createdAt', 'updatedAt'], new SfProjectCopyText("/source_371d0dc28fdb3a947afe2937",'payout account'))
  if (!['pending-verification', 'verified', 'restricted'].includes(String(row.status))) fail('protocol', new SfProjectCopyText("/source_1482c1894d352461c3807b0b",'payout account status 无效'))
  return { accountId: text(row.accountId, 'accountId', 200), creatorId: text(row.creatorId, 'creatorId', 200), providerAccountKey: text(row.providerAccountKey, 'providerAccountKey', 200), countryCode: text(row.countryCode, 'countryCode', 2), currencies: stringList(row.currencies, 'currencies'), status: row.status as CommercialPayoutAccountV1['status'], reviewedBy: nullableText(row.reviewedBy, 'reviewedBy', 200), createdAt: integer(row.createdAt, 'createdAt'), updatedAt: integer(row.updatedAt, 'updatedAt') }
}
function parsePayout(value: unknown): CommercialPayoutV1 {
  const row = record(value, 'payout'); exact(row, ['payoutId', 'creatorId', 'accountId', 'currency', 'amountMinor', 'status', 'providerReferenceHash', 'failureCode', 'createdAt', 'updatedAt'], 'payout')
  if (!['requested', 'submitted', 'paid', 'failed'].includes(String(row.status))) fail('protocol', new SfProjectCopyText("/source_34fba414da66b7d9734ea9fe",'payout status 无效'))
  return { payoutId: text(row.payoutId, 'payoutId', 200), creatorId: text(row.creatorId, 'creatorId', 200), accountId: text(row.accountId, 'accountId', 200), currency: text(row.currency, 'currency', 3), amountMinor: integer(row.amountMinor, 'amountMinor'), status: row.status as CommercialPayoutV1['status'], providerReferenceHash: nullableText(row.providerReferenceHash, 'providerReferenceHash', 64), failureCode: nullableText(row.failureCode, 'failureCode', 200), createdAt: integer(row.createdAt, 'createdAt'), updatedAt: integer(row.updatedAt, 'updatedAt') }
}
function parseDeletion(value: unknown): CommercialDeletionRequestV1 {
  const row = record(value, 'deletion'); exact(row, ['deletionId', 'requesterId', 'scope', 'status', 'reason', 'legalHoldCode', 'reviewedBy', 'execution', 'createdAt', 'updatedAt'], 'deletion')
  if (!['profile', 'community-content', 'all-hosted-data'].includes(String(row.scope)) || !['requested', 'approved', 'executing', 'completed', 'rejected', 'legal-hold'].includes(String(row.status))) fail('protocol', new SfProjectCopyText("/source_2a997b47122e954a548a08d2",'deletion enum 无效'))
  let execution: CommercialDeletionRequestV1['execution'] = null
  if (row.execution != null) {
    const value = record(row.execution, 'deletion.execution'); exact(value, ['deletedCategories', 'deletedRecordCount', 'preservedCategories', 'completedAt', 'receiptHash'], 'deletion.execution')
    execution = { deletedCategories: stringList(value.deletedCategories, 'deletedCategories'), deletedRecordCount: integer(value.deletedRecordCount, 'deletedRecordCount'), preservedCategories: stringList(value.preservedCategories, 'preservedCategories'), completedAt: integer(value.completedAt, 'completedAt'), receiptHash: text(value.receiptHash, 'receiptHash', 64) }
  }
  return { deletionId: text(row.deletionId, 'deletionId', 200), requesterId: text(row.requesterId, 'requesterId', 200), scope: row.scope as CommercialDeletionRequestV1['scope'], status: row.status as CommercialDeletionRequestV1['status'], reason: text(row.reason, 'reason', 2_000), legalHoldCode: nullableText(row.legalHoldCode, 'legalHoldCode', 200), reviewedBy: nullableText(row.reviewedBy, 'reviewedBy', 200), execution, createdAt: integer(row.createdAt, 'createdAt'), updatedAt: integer(row.updatedAt, 'updatedAt') }
}
function parseIncident(value: unknown): CommercialIncidentV1 {
  const row = record(value, 'incident'); exact(row, ['incidentId', 'title', 'severity', 'status', 'publicMessage', 'affectedServices', 'openedAt', 'updatedAt', 'resolvedAt'], 'incident')
  if (!['minor', 'major', 'critical'].includes(String(row.severity)) || !['investigating', 'identified', 'monitoring', 'resolved'].includes(String(row.status))) fail('protocol', new SfProjectCopyText("/source_f9807921548cbffd4cd0b90c",'incident enum 无效'))
  return { incidentId: text(row.incidentId, 'incidentId', 200), title: text(row.title, 'title', 300), severity: row.severity as CommercialIncidentV1['severity'], status: row.status as CommercialIncidentV1['status'], publicMessage: text(row.publicMessage, 'publicMessage', 4_000), affectedServices: stringList(row.affectedServices, 'affectedServices'), openedAt: integer(row.openedAt, 'openedAt'), updatedAt: integer(row.updatedAt, 'updatedAt'), resolvedAt: row.resolvedAt == null ? null : integer(row.resolvedAt, 'resolvedAt') }
}

function baseUrl(value: string): string {
  const raw = value.trim().replace(/\/+$/, ''); let url: URL
  try { url = new URL(raw) } catch { fail('configuration', new SfProjectCopyText("/source_642b47eeda87a125f6945499",'运营服务地址无效')) }
  if (url.username || url.password || url.search || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) fail('configuration', new SfProjectCopyText("/source_5a440f2c85eb097bf22a1003",'运营服务必须使用 HTTPS（本机除外）'))
  return raw
}

export class CommercialOperationsHttpClientV1 {
  private readonly url: string; private readonly fetchImpl: FetchV1; private readonly timeoutMs: number
  constructor(input: { baseUrl: string; fetch?: FetchV1; timeoutMs?: number }) {
    this.url = baseUrl(input.baseUrl); this.fetchImpl = input.fetch ?? (globalThis.fetch as unknown as FetchV1); this.timeoutMs = input.timeoutMs ?? 30_000
    if (typeof this.fetchImpl !== 'function' || !Number.isInteger(this.timeoutMs) || this.timeoutMs < 100 || this.timeoutMs > 300_000) fail('configuration', new SfProjectCopyText("/source_01cf3e4b6b26e260a1a03700",'运营 HTTP 配置无效'))
  }
  async status(): Promise<CommercialIncidentV1[]> { const row = record(await this.post('/v1/operations/status', {}, null), 'status'); exact(row, ['incidents'], 'status'); return Array.isArray(row.incidents) ? row.incidents.map(parseIncident) : fail('protocol', new SfProjectCopyText("/source_3db06ac7a118e45fe97ec7bd",'incidents 无效')) }
  async myTickets(accessToken: string) { return this.array('/v1/operations/support/mine', accessToken, parseTicket) }
  async openTicket(input: { accessToken: string; requestId: string; category: CommercialSupportTicketV1['category']; subject: string; body: string; orderId: string | null; priority: CommercialSupportTicketV1['priority'] }) { const { accessToken, ...body } = input; return parseTicket(await this.post('/v1/operations/support/open', body, accessToken)) }
  async replyTicket(input: { accessToken: string; requestId: string; ticketId: string; body: string }) { const { accessToken, ...body } = input; return parseTicket(await this.post('/v1/operations/support/reply', { ...body, internal: false, resolve: false }, accessToken)) }
  async myPayoutAccounts(accessToken: string) { return this.array('/v1/operations/payout-accounts/mine', accessToken, parsePayoutAccount) }
  async registerPayoutAccount(input: { accessToken: string; requestId: string; providerAccountKey: string; countryCode: string; currencies: string[] }) { const { accessToken, ...body } = input; return parsePayoutAccount(await this.post('/v1/operations/payout-accounts', body, accessToken)) }
  async balance(accessToken: string, currency: string): Promise<number> { const row = record(await this.post('/v1/operations/payouts/balance', { currency }, accessToken), 'balance'); exact(row, ['currency', 'amountMinor'], 'balance'); if (row.currency !== currency) fail('protocol', new SfProjectCopyText("/source_302345cb47edc9fda9b7194e",'balance currency 不一致')); return integer(row.amountMinor, 'amountMinor') }
  async myPayouts(accessToken: string) { return this.array('/v1/operations/payouts/mine', accessToken, parsePayout) }
  async requestPayout(input: { accessToken: string; requestId: string; accountId: string; currency: string; amountMinor: number }) { const { accessToken, ...body } = input; return parsePayout(await this.post('/v1/operations/payouts', body, accessToken)) }
  async myDeletions(accessToken: string) { return this.array('/v1/operations/privacy/deletions/mine', accessToken, parseDeletion) }
  async requestDeletion(input: { accessToken: string; requestId: string; scope: CommercialDeletionRequestV1['scope']; reason: string }) { const { accessToken, ...body } = input; return parseDeletion(await this.post('/v1/operations/privacy/deletions', body, accessToken)) }
  private async array<T>(path: string, token: string, parser: (value: unknown) => T): Promise<T[]> { const value = await this.post(path, {}, token); if (!Array.isArray(value) || value.length > 100_000) fail('protocol', ((sfDetailP06)=>new SfProjectCopyText("/source_544cf1d711586b74e990c685",`${sfDetailP06} 响应无效`,{p0:sfDetailP06}))(sfCopyParameter(path))); return value.map(parser) }
  private async post(path: string, body: unknown, token: string | null): Promise<unknown> {
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), this.timeoutMs)
    try {
      const response = await this.fetchImpl(`${this.url}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), signal: controller.signal })
      const raw = await response.text(); let value: unknown
      try { value = raw ? JSON.parse(raw) : null } catch { fail('protocol', new SfProjectCopyText("/source_186a9c48dfe3d60d373cb547",'运营服务返回了非 JSON')) }
      if (!response.ok) {
        const row = record(value, 'error')
        const code = typeof row.code === 'string' ? row.code : 'http_error'
        const message = readServiceMessage(row, `HTTP ${response.status}`)
        fail(code, message, response.status >= 500 || response.status === 429, response.status)
      }
      return value
    } catch (error) {
      if (error instanceof CommercialOperationsHttpErrorV1) throw error
      if (controller.signal.aborted) fail('timeout', new SfProjectCopyText("/source_5fc4d987790912b59cf94115",'运营服务请求超时'), true)
      fail('network', new SfProjectCopyText("/source_5c04d963c2fc80b47977bc62",'无法连接运营服务'), true)
    } finally { clearTimeout(timeout) }
  }
}
