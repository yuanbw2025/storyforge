import { readServiceMessage } from '../../i18n/service-message'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import type {
  CommunityAgeBandV1,
  CommunityAppealV1,
  CommunityLfgApplicationV1,
  CommunityLfgAttendanceV1,
  CommunityLfgParticipationV1,
  CommunityLfgPostV1,
  CommunityProfileV1,
  CommunityReviewAggregateV1,
  CommunityReviewCapabilitiesV1,
  CommunityReviewV1,
  CommunityReportV1,
  CommunityReportViewV1,
  CommunitySocialEdgeV1,
} from './authority'

interface FetchResponseV1 { ok: boolean; status: number; text(): Promise<string> }
type FetchV1 = (input: string, init: {
  method: 'POST'; headers: Record<string, string>; body: string; signal: AbortSignal
}) => Promise<FetchResponseV1>

export class CommunityHttpErrorV1 extends SfNativeDiagnosticError {
  constructor(
    public readonly code: string,
    message: string | SfNativeDiagnosticFragment,
    public readonly retryable: boolean,
    public readonly status: number | null = null,
  ) {
    super(message, `[community-http:${code}] `)
    this.name = 'CommunityHttpErrorV1'
  }
}

function fail(code: string, message: string | SfProjectCopyFragment, retryable = false, status: number | null = null): never {
  throw new CommunityHttpErrorV1(code, message, retryable, status)
}
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('protocol', ((sfDetailP0)=>new SfProjectCopyText("/source_7cf1621755353d73468f17f0",`${sfDetailP0} 必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) {
    fail('protocol', ((sfDetailP02)=>new SfProjectCopyText("/source_cd969de5c20c1f5600d04789",`${sfDetailP02} 字段不符合协议`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum = 2_000, allowEmpty = false): string {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim()) || value.length > maximum) fail('protocol', ((sfDetailP03)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}
function integer(value: unknown, label: string | SfProjectCopyFragment, minimum = 0): number {
  if (!Number.isInteger(value) || Number(value) < minimum) fail('protocol', ((sfDetailP04)=>new SfProjectCopyText("/source_b08705c924c39f2c1b048881",`${sfDetailP04} 无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return Number(value)
}
function sha(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 64)
  if (!/^[0-9a-f]{64}$/.test(result)) fail('protocol', ((sfDetailP05)=>new SfProjectCopyText("/source_000a244726ec7be93f9463dd",`${sfDetailP05} 不是 sha256`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  return result
}

function profile(value: unknown): CommunityProfileV1 {
  const row = record(value, 'profile')
  exact(row, ['userId', 'handle', 'displayName', 'bio', 'locale', 'timeZone', 'ageBand', 'status', 'createdAt', 'updatedAt'], 'profile')
  if (!['adult', 'minor', 'unknown'].includes(String(row.ageBand)) || !['active', 'suspended'].includes(String(row.status))) {
    fail('protocol', new SfProjectCopyText("/source_699118545071eba3cd641b31",'profile 枚举无效'))
  }
  return {
    userId: text(row.userId, 'profile.userId', 200), handle: text(row.handle, 'profile.handle', 40),
    displayName: text(row.displayName, 'profile.displayName', 100), bio: text(row.bio, 'profile.bio', 2_000, true),
    locale: text(row.locale, 'profile.locale', 40), timeZone: text(row.timeZone, 'profile.timeZone', 100),
    ageBand: row.ageBand as CommunityAgeBandV1, status: row.status as CommunityProfileV1['status'],
    createdAt: integer(row.createdAt, 'profile.createdAt'), updatedAt: integer(row.updatedAt, 'profile.updatedAt'),
  }
}

function post(value: unknown): CommunityLfgPostV1 {
  const row = record(value, new SfProjectCopyText("/source_40e0343908e5b2f4dea3ee66",'lfg post'))
  exact(row, [
    'postId', 'creatorId', 'releaseHash', 'title', 'summary', 'locale', 'timeZone', 'startsAt',
    'durationMinutes', 'playerCapacity', 'waitlistCapacity', 'audience', 'safetyTags', 'status',
    'createdAt', 'updatedAt',
  ], new SfProjectCopyText("/source_40e0343908e5b2f4dea3ee66",'lfg post'))
  if (!['all-ages', 'adult-only'].includes(String(row.audience)) || !['open', 'closed', 'cancelled'].includes(String(row.status))
    || !Array.isArray(row.safetyTags) || row.safetyTags.some(item => typeof item !== 'string')) {
    fail('protocol', new SfProjectCopyText("/source_c558f291d20d2f87464413e5",'lfg post 枚举或 safetyTags 无效'))
  }
  return {
    postId: text(row.postId, new SfProjectCopyText("/source_91f6ff909b74329ecd91b1fa",'lfg post.postId'), 200), creatorId: text(row.creatorId, new SfProjectCopyText("/source_03e2b1b4b2e0c3ea10fb4211",'lfg post.creatorId'), 200),
    releaseHash: sha(row.releaseHash, new SfProjectCopyText("/source_a590e3e1b69be6c2cdf38cf5",'lfg post.releaseHash')), title: text(row.title, new SfProjectCopyText("/source_3560951de41e68292bd1c765",'lfg post.title'), 200),
    summary: text(row.summary, new SfProjectCopyText("/source_c2699db877c23fead2edb26c",'lfg post.summary'), 4_000), locale: text(row.locale, new SfProjectCopyText("/source_661b49a1cce26e0d13d375a0",'lfg post.locale'), 40),
    timeZone: text(row.timeZone, new SfProjectCopyText("/source_b9beb79d46cc1f2b15aa29d6",'lfg post.timeZone'), 100), startsAt: integer(row.startsAt, new SfProjectCopyText("/source_d53703240acdae084eb5573a",'lfg post.startsAt')),
    durationMinutes: integer(row.durationMinutes, new SfProjectCopyText("/source_75d702786375c46865fdb40d",'lfg post.durationMinutes'), 30),
    playerCapacity: integer(row.playerCapacity, new SfProjectCopyText("/source_ac3c98ec1dd2cf1587823cfe",'lfg post.playerCapacity'), 1),
    waitlistCapacity: integer(row.waitlistCapacity, new SfProjectCopyText("/source_81e11dd0037e8feff5a3962f",'lfg post.waitlistCapacity')),
    audience: row.audience as CommunityLfgPostV1['audience'], safetyTags: [...row.safetyTags] as string[],
    status: row.status as CommunityLfgPostV1['status'],
    createdAt: integer(row.createdAt, new SfProjectCopyText("/source_8ee0b7f424a5464c4aa7ba3f",'lfg post.createdAt')), updatedAt: integer(row.updatedAt, new SfProjectCopyText("/source_a88b2fad4e6d7d8675bbf7ce",'lfg post.updatedAt')),
  }
}

function application(value: unknown): CommunityLfgApplicationV1 {
  const row = record(value, new SfProjectCopyText("/source_6970c5a6ff764c988fd2c29d",'lfg application'))
  exact(row, [
    'applicationId', 'postId', 'userId', 'characterPreference', 'note', 'status', 'createdAt', 'updatedAt',
  ], new SfProjectCopyText("/source_6970c5a6ff764c988fd2c29d",'lfg application'))
  if (!['pending', 'accepted', 'waitlisted', 'declined', 'withdrawn'].includes(String(row.status))) {
    fail('protocol', new SfProjectCopyText("/source_8a322c7cd529ed22d4455bc7",'lfg application.status 无效'))
  }
  return {
    applicationId: text(row.applicationId, 'application.applicationId', 200),
    postId: text(row.postId, 'application.postId', 200), userId: text(row.userId, 'application.userId', 200),
    characterPreference: text(row.characterPreference, 'application.characterPreference', 300, true),
    note: text(row.note, 'application.note', 2_000, true), status: row.status as CommunityLfgApplicationV1['status'],
    createdAt: integer(row.createdAt, 'application.createdAt'), updatedAt: integer(row.updatedAt, 'application.updatedAt'),
  }
}

function attendance(value: unknown): CommunityLfgAttendanceV1 {
  const row = record(value, new SfProjectCopyText("/source_7ee83a1443434dfe9990974e",'lfg attendance'))
  exact(row, [
    'attendanceId', 'postId', 'applicationId', 'userId', 'status', 'replacementApplicationId',
    'markedBy', 'createdAt', 'updatedAt',
  ], new SfProjectCopyText("/source_7ee83a1443434dfe9990974e",'lfg attendance'))
  if (!['confirmed', 'no-show', 'replaced'].includes(String(row.status))) fail('protocol', new SfProjectCopyText("/source_5456a34cef3f4f2507c006ce",'attendance.status 无效'))
  return {
    attendanceId: text(row.attendanceId, 'attendance.attendanceId', 200),
    postId: text(row.postId, 'attendance.postId', 200), applicationId: text(row.applicationId, 'attendance.applicationId', 200),
    userId: text(row.userId, 'attendance.userId', 200), status: row.status as CommunityLfgAttendanceV1['status'],
    replacementApplicationId: row.replacementApplicationId == null
      ? null : text(row.replacementApplicationId, 'attendance.replacementApplicationId', 200),
    markedBy: text(row.markedBy, 'attendance.markedBy', 200),
    createdAt: integer(row.createdAt, 'attendance.createdAt'), updatedAt: integer(row.updatedAt, 'attendance.updatedAt'),
  }
}

function review(value: unknown): CommunityReviewV1 {
  const row = record(value, 'review')
  exact(row, [
    'reviewId', 'authorId', 'subjectType', 'releaseHash', 'postId', 'rating', 'title', 'body', 'tags',
    'containsSpoilers', 'verification', 'status', 'creatorResponse', 'responseBy', 'responseAt', 'createdAt', 'updatedAt',
  ], 'review')
  if (!['release', 'actual-play'].includes(String(row.subjectType))
    || ![1, 2, 3, 4, 5].includes(Number(row.rating))
    || !['entitlement', 'attendance'].includes(String(row.verification))
    || !['published', 'withdrawn', 'removed'].includes(String(row.status))
    || typeof row.containsSpoilers !== 'boolean' || !Array.isArray(row.tags)
    || row.tags.some(tag => typeof tag !== 'string')) fail('protocol', new SfProjectCopyText("/source_ec0688f38b49614a08c02e3e",'review 枚举或 tags 无效'))
  return {
    reviewId: text(row.reviewId, 'review.reviewId', 500), authorId: text(row.authorId, 'review.authorId', 200),
    subjectType: row.subjectType as CommunityReviewV1['subjectType'], releaseHash: sha(row.releaseHash, 'review.releaseHash'),
    postId: row.postId == null ? null : text(row.postId, 'review.postId', 200),
    rating: integer(row.rating, 'review.rating', 1) as CommunityReviewV1['rating'],
    title: text(row.title, 'review.title', 200), body: text(row.body, 'review.body', 4_000),
    tags: [...row.tags] as string[], containsSpoilers: row.containsSpoilers,
    verification: row.verification as CommunityReviewV1['verification'], status: row.status as CommunityReviewV1['status'],
    creatorResponse: row.creatorResponse == null ? null : text(row.creatorResponse, 'review.creatorResponse', 2_000),
    responseBy: row.responseBy == null ? null : text(row.responseBy, 'review.responseBy', 200),
    responseAt: row.responseAt == null ? null : integer(row.responseAt, 'review.responseAt'),
    createdAt: integer(row.createdAt, 'review.createdAt'), updatedAt: integer(row.updatedAt, 'review.updatedAt'),
  }
}

function reviewCollection(value: unknown): { reviews: CommunityReviewV1[]; aggregate: CommunityReviewAggregateV1 } {
  const result = record(value, new SfProjectCopyText("/source_deacde490ae70a128b176fd5",'review collection'))
  exact(result, ['reviews', 'aggregate'], new SfProjectCopyText("/source_deacde490ae70a128b176fd5",'review collection'))
  if (!Array.isArray(result.reviews) || result.reviews.length > 10_000) fail('protocol', new SfProjectCopyText("/source_81557b051686485b24f7e2f1",'reviews 响应无效'))
  const aggregate = record(result.aggregate, new SfProjectCopyText("/source_da47c5508297dd802c44cded",'review aggregate'))
  exact(aggregate, ['subjectType', 'releaseHash', 'postId', 'count', 'average', 'histogram', 'tagCounts'], new SfProjectCopyText("/source_da47c5508297dd802c44cded",'review aggregate'))
  const histogram = record(aggregate.histogram, new SfProjectCopyText("/source_a9438b4400fa2f74cd834628",'review histogram'))
  exact(histogram, ['1', '2', '3', '4', '5'], new SfProjectCopyText("/source_a9438b4400fa2f74cd834628",'review histogram'))
  if (!['release', 'actual-play'].includes(String(aggregate.subjectType))
    || (aggregate.average != null && (typeof aggregate.average !== 'number' || aggregate.average < 1 || aggregate.average > 5))
    || !Array.isArray(aggregate.tagCounts) || aggregate.tagCounts.length > 1_000) fail('protocol', new SfProjectCopyText("/source_fb97cd31b09094a8e8177fc8",'review aggregate 无效'))
  return {
    reviews: result.reviews.map(review),
    aggregate: {
      subjectType: aggregate.subjectType as CommunityReviewV1['subjectType'],
      releaseHash: sha(aggregate.releaseHash, 'aggregate.releaseHash'),
      postId: aggregate.postId == null ? null : text(aggregate.postId, 'aggregate.postId', 200),
      count: integer(aggregate.count, 'aggregate.count'), average: aggregate.average == null ? null : aggregate.average,
      histogram: {
        '1': integer(histogram['1'], 'histogram.1'), '2': integer(histogram['2'], 'histogram.2'),
        '3': integer(histogram['3'], 'histogram.3'), '4': integer(histogram['4'], 'histogram.4'),
        '5': integer(histogram['5'], 'histogram.5'),
      },
      tagCounts: aggregate.tagCounts.map((item, index) => {
        const row = record(item, `tagCounts[${index}]`)
        exact(row, ['tag', 'count'], `tagCounts[${index}]`)
        return { tag: text(row.tag, 'tag', 500), count: integer(row.count, 'tag.count', 1) }
      }),
    },
  }
}

function reportView(value: unknown): CommunityReportViewV1 {
  const row = record(value, new SfProjectCopyText("/source_597b37c127066a39664f139d",'report view'))
  exact(row, [
    'reportId', 'relation', 'subjectType', 'subjectId', 'category', 'details', 'status', 'action',
    'reasonCode', 'createdAt', 'updatedAt',
  ], new SfProjectCopyText("/source_597b37c127066a39664f139d",'report view'))
  if (!['reporter', 'subject'].includes(String(row.relation))
    || !['profile', 'listing', 'lfg', 'room', 'review'].includes(String(row.subjectType))
    || !['harassment', 'unsafe-content', 'rights', 'fraud', 'minor-safety', 'other'].includes(String(row.category))
    || !['open', 'dismissed', 'actioned', 'appealed', 'resolved'].includes(String(row.status))
    || (row.action != null && !['none', 'warning', 'suspend', 'remove'].includes(String(row.action)))) {
    fail('protocol', new SfProjectCopyText("/source_52c8b7c18c27beaacde79745",'report view 枚举无效'))
  }
  return {
    reportId: text(row.reportId, 'report.reportId', 200), relation: row.relation as CommunityReportViewV1['relation'],
    subjectType: row.subjectType as CommunityReportV1['subjectType'], subjectId: text(row.subjectId, 'report.subjectId', 500),
    category: row.category as CommunityReportV1['category'], details: row.details == null ? null : text(row.details, 'report.details', 4_000),
    status: row.status as CommunityReportV1['status'], action: row.action as CommunityReportV1['action'],
    reasonCode: row.reasonCode == null ? null : text(row.reasonCode, 'report.reasonCode', 200),
    createdAt: integer(row.createdAt, 'report.createdAt'), updatedAt: integer(row.updatedAt, 'report.updatedAt'),
  }
}

function appeal(value: unknown): CommunityAppealV1 {
  const row = record(value, 'appeal')
  exact(row, ['appealId', 'reportId', 'appellantId', 'statement', 'status', 'reviewedBy', 'createdAt', 'updatedAt'], 'appeal')
  if (!['open', 'upheld', 'reversed'].includes(String(row.status))) fail('protocol', new SfProjectCopyText("/source_60d5a1265e92db02a15eebbd",'appeal.status 无效'))
  return {
    appealId: text(row.appealId, 'appeal.appealId', 200), reportId: text(row.reportId, 'appeal.reportId', 200),
    appellantId: text(row.appellantId, 'appeal.appellantId', 200), statement: text(row.statement, 'appeal.statement', 4_000),
    status: row.status as CommunityAppealV1['status'],
    reviewedBy: row.reviewedBy == null ? null : text(row.reviewedBy, 'appeal.reviewedBy', 200),
    createdAt: integer(row.createdAt, 'appeal.createdAt'), updatedAt: integer(row.updatedAt, 'appeal.updatedAt'),
  }
}

function socialEdge(value: unknown): CommunitySocialEdgeV1 {
  const row = record(value, new SfProjectCopyText("/source_74437fe3269d08f816ef1844",'social edge'))
  exact(row, ['edgeId', 'kind', 'actorId', 'targetId', 'active', 'createdAt', 'updatedAt'], new SfProjectCopyText("/source_74437fe3269d08f816ef1844",'social edge'))
  if (!['follow-creator', 'favorite-listing', 'subscribe-listing'].includes(String(row.kind))
    || typeof row.active !== 'boolean') fail('protocol', new SfProjectCopyText("/source_7c0cc0799fe9dee10227e73a",'social edge 无效'))
  return {
    edgeId: text(row.edgeId, 'edge.edgeId', 500), kind: row.kind as CommunitySocialEdgeV1['kind'],
    actorId: text(row.actorId, 'edge.actorId', 200), targetId: text(row.targetId, 'edge.targetId', 200),
    active: row.active, createdAt: integer(row.createdAt, 'edge.createdAt'), updatedAt: integer(row.updatedAt, 'edge.updatedAt'),
  }
}

function normalizedBaseUrl(value: string): string {
  const raw = value.trim().replace(/\/+$/, '')
  let url: URL
  try { url = new URL(raw) } catch { fail('configuration', new SfProjectCopyText("/source_78f2eae71df073490add1f6e",'社区服务地址无效')) }
  if (url.username || url.password || url.search || url.hash
    || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) {
    fail('configuration', new SfProjectCopyText("/source_4c53e79d8278fb3c0db22c6f",'社区服务必须使用 HTTPS（本机开发地址除外）'))
  }
  return raw
}

export class CommunityHttpClientV1 {
  readonly baseUrl: string
  private readonly fetchImpl: FetchV1
  private readonly timeoutMs: number

  constructor(input: { baseUrl: string; fetch?: FetchV1; timeoutMs?: number }) {
    this.baseUrl = normalizedBaseUrl(input.baseUrl)
    this.fetchImpl = input.fetch ?? globalThis.fetch?.bind(globalThis)
    this.timeoutMs = input.timeoutMs ?? 30_000
    if (typeof this.fetchImpl !== 'function' || !Number.isInteger(this.timeoutMs)
      || this.timeoutMs < 100 || this.timeoutMs > 120_000) fail('configuration', new SfProjectCopyText("/source_ed96bf0a1383f29f63e4e84b",'社区 HTTP 配置无效'))
  }

  async discoverLfg(input: { locale?: string; releaseHash?: string; includeFull?: boolean } = {}) {
    const value = await this.post('/v1/community/lfg/discover', input)
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_df582c31a40655bcdd3e249c",'lfg discover 响应无效'))
    return value.map((item, index) => {
      const row = record(item, ((sfDetailP06)=>new SfProjectCopyText("/source_5334420b8d8ac15caeb5ae7d",`lfg discover[${sfDetailP06}]`,{p0:sfDetailP06}))(sfCopyParameter(index)))
      exact(row, ['post', 'accepted', 'waitlisted', 'availableSeats'], ((sfDetailP07)=>new SfProjectCopyText("/source_5334420b8d8ac15caeb5ae7d",`lfg discover[${sfDetailP07}]`,{p0:sfDetailP07}))(sfCopyParameter(index)))
      return {
        post: post(row.post), accepted: integer(row.accepted, 'accepted'),
        waitlisted: integer(row.waitlisted, 'waitlisted'), availableSeats: integer(row.availableSeats, 'availableSeats'),
      }
    })
  }

  async upsertProfile(input: {
    accessToken: string; requestId: string; handle: string; displayName: string; bio: string
    locale: string; timeZone: string; ageBand: CommunityAgeBandV1
  }): Promise<CommunityProfileV1> {
    const { accessToken, ...body } = input
    return profile(await this.post('/v1/community/profiles', body, accessToken))
  }

  async setSocialEdge(input: {
    accessToken: string; requestId: string; kind: CommunitySocialEdgeV1['kind']; targetId: string; active: boolean
  }): Promise<CommunitySocialEdgeV1> {
    const { accessToken, ...body } = input
    return socialEdge(await this.post('/v1/community/social', body, accessToken))
  }

  async mySocialEdges(accessToken: string): Promise<CommunitySocialEdgeV1[]> {
    const value = await this.post('/v1/community/social/mine', {}, accessToken)
    if (!Array.isArray(value) || value.length > 100_000) fail('protocol', new SfProjectCopyText("/source_2f4274e440b71bcf810fe152",'social edges 响应无效'))
    return value.map(socialEdge)
  }

  async listReviews(input: {
    subjectType: CommunityReviewV1['subjectType']; releaseHash: string; postId?: string | null
  }): Promise<{ reviews: CommunityReviewV1[]; aggregate: CommunityReviewAggregateV1 }> {
    return reviewCollection(await this.post('/v1/community/reviews/list', input))
  }

  async upsertReview(input: {
    accessToken: string; requestId: string; subjectType: CommunityReviewV1['subjectType']; releaseHash: string
    postId: string | null; rating: number; title: string; body: string; tags: string[]; containsSpoilers: boolean
  }): Promise<CommunityReviewV1> {
    const { accessToken, ...body } = input
    return review(await this.post('/v1/community/reviews', body, accessToken))
  }

  async reviewCapabilities(input: {
    accessToken: string; subjectType: CommunityReviewV1['subjectType']; releaseHash: string; postId?: string | null
  }): Promise<CommunityReviewCapabilitiesV1> {
    const { accessToken, ...body } = input
    const row = record(await this.post('/v1/community/reviews/capabilities', body, accessToken), new SfProjectCopyText("/source_db46d272d0658379cebf1d9e",'review capabilities'))
    exact(row, ['ownReviewId', 'respondableReviewIds'], new SfProjectCopyText("/source_db46d272d0658379cebf1d9e",'review capabilities'))
    if (!Array.isArray(row.respondableReviewIds) || row.respondableReviewIds.length > 10_000
      || row.respondableReviewIds.some(item => typeof item !== 'string')) fail('protocol', new SfProjectCopyText("/source_ced6bebdb91ffd051ca5a474",'review capabilities 无效'))
    return {
      ownReviewId: row.ownReviewId == null ? null : text(row.ownReviewId, 'ownReviewId', 500),
      respondableReviewIds: [...row.respondableReviewIds] as string[],
    }
  }

  async withdrawReview(input: { accessToken: string; requestId: string; reviewId: string }): Promise<CommunityReviewV1> {
    const { accessToken, ...body } = input
    return review(await this.post('/v1/community/reviews/withdraw', body, accessToken))
  }

  async respondToReview(input: {
    accessToken: string; requestId: string; reviewId: string; response: string
  }): Promise<CommunityReviewV1> {
    const { accessToken, ...body } = input
    return review(await this.post('/v1/community/reviews/respond', body, accessToken))
  }

  async createReport(input: {
    accessToken: string; requestId: string; subjectType: CommunityReportV1['subjectType']; subjectId: string
    category: CommunityReportV1['category']; details: string
  }): Promise<CommunityReportViewV1> {
    const { accessToken, ...body } = input
    const report = record(await this.post('/v1/community/reports', body, accessToken), new SfProjectCopyText("/source_78c6cf886b655493df218457",'created report'))
    return reportView({
      reportId: report.reportId, relation: 'reporter', subjectType: report.subjectType, subjectId: report.subjectId,
      category: report.category, details: report.details, status: report.status, action: report.action,
      reasonCode: report.reasonCode, createdAt: report.createdAt, updatedAt: report.updatedAt,
    })
  }

  async myReports(accessToken: string): Promise<CommunityReportViewV1[]> {
    const value = await this.post('/v1/community/reports/mine', {}, accessToken)
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_c440891cb1df414cdc2113d8",'my reports 响应无效'))
    return value.map(reportView)
  }

  async createAppeal(input: {
    accessToken: string; requestId: string; reportId: string; statement: string
  }): Promise<CommunityAppealV1> {
    const { accessToken, ...body } = input
    return appeal(await this.post('/v1/community/appeals', body, accessToken))
  }

  async myAppeals(accessToken: string): Promise<CommunityAppealV1[]> {
    const value = await this.post('/v1/community/appeals/mine', {}, accessToken)
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_8cd98161d3e5238e5a856807",'my appeals 响应无效'))
    return value.map(appeal)
  }

  async createLfg(input: {
    accessToken: string; requestId: string; releaseHash: string; title: string; summary: string
    locale: string; timeZone: string; startsAt: number; durationMinutes: number
    playerCapacity: number; waitlistCapacity: number; audience: CommunityLfgPostV1['audience']; safetyTags: string[]
  }): Promise<CommunityLfgPostV1> {
    const { accessToken, ...body } = input
    return post(await this.post('/v1/community/lfg', body, accessToken))
  }

  async applyToLfg(input: {
    accessToken: string; requestId: string; postId: string; characterPreference: string; note: string
  }): Promise<CommunityLfgApplicationV1> {
    const { accessToken, ...body } = input
    return application(await this.post('/v1/community/lfg/applications', body, accessToken))
  }

  async applicationsForPost(input: { accessToken: string; postId: string }): Promise<CommunityLfgApplicationV1[]> {
    const value = await this.post('/v1/community/lfg/applications/list', { postId: input.postId }, input.accessToken)
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_b649011cbf382f72cc38bcfa",'post applications 响应无效'))
    return value.map(application)
  }

  async myApplications(accessToken: string): Promise<CommunityLfgApplicationV1[]> {
    const value = await this.post('/v1/community/lfg/my-applications', {}, accessToken)
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_326edceb5fa656cc30af9cee",'my applications 响应无效'))
    return value.map(application)
  }

  async myParticipation(accessToken: string): Promise<CommunityLfgParticipationV1[]> {
    const value = await this.post('/v1/community/lfg/my-participation', {}, accessToken)
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_39ff62682539a3f330616cf4",'my participation 响应无效'))
    return value.map((item, index) => {
      const row = record(item, `participation[${index}]`)
      exact(row, ['post', 'application', 'attendance'], `participation[${index}]`)
      return { post: post(row.post), application: application(row.application), attendance: row.attendance == null ? null : attendance(row.attendance) }
    })
  }

  async decideApplication(input: {
    accessToken: string; requestId: string; applicationId: string; decision: 'accept' | 'decline'
  }): Promise<CommunityLfgApplicationV1> {
    const { accessToken, ...body } = input
    return application(await this.post('/v1/community/lfg/applications/decide', body, accessToken))
  }

  async closeLfg(input: {
    accessToken: string; requestId: string; postId: string; status: 'closed' | 'cancelled'
  }): Promise<CommunityLfgPostV1> {
    const { accessToken, ...body } = input
    return post(await this.post('/v1/community/lfg/close', body, accessToken))
  }

  async markAttendance(input: {
    accessToken: string; requestId: string; applicationId: string; status: 'confirmed' | 'no-show'
  }): Promise<CommunityLfgAttendanceV1> {
    const { accessToken, ...body } = input
    return attendance(await this.post('/v1/community/lfg/attendance', body, accessToken))
  }

  async attendanceForPost(input: { accessToken: string; postId: string }): Promise<CommunityLfgAttendanceV1[]> {
    const value = await this.post('/v1/community/lfg/attendance/list', { postId: input.postId }, input.accessToken)
    if (!Array.isArray(value) || value.length > 10_000) fail('protocol', new SfProjectCopyText("/source_d20d6f9d1df52060a1f8df0e",'attendance list 响应无效'))
    return value.map(attendance)
  }

  async promoteWaitlist(input: {
    accessToken: string; requestId: string; absentApplicationId: string; replacementApplicationId: string
  }): Promise<{ absent: CommunityLfgApplicationV1; replacement: CommunityLfgApplicationV1; attendance: CommunityLfgAttendanceV1 }> {
    const { accessToken, ...body } = input
    const row = record(await this.post('/v1/community/lfg/promote-waitlist', body, accessToken), new SfProjectCopyText("/source_b58013081ccd9427e77268ee",'waitlist promotion'))
    exact(row, ['absent', 'replacement', 'attendance'], new SfProjectCopyText("/source_b58013081ccd9427e77268ee",'waitlist promotion'))
    return { absent: application(row.absent), replacement: application(row.replacement), attendance: attendance(row.attendance) }
  }

  async bindRoomHandoffs(input: {
    accessToken: string
    requestId: string
    postId: string
    roomId: string
    releaseHash: string
    expiresAt: number
    bindings: Array<{ applicationId: string; actorKey: string }>
  }): Promise<Array<{
    applicationId: string; postId: string; applicantId: string; roomId: string
    releaseHash: string; actorKey: string; expiresAt: number; createdAt: number
  }>> {
    const { accessToken, ...body } = input
    const value = await this.post('/v1/community/lfg/room-handoffs/bind', body, accessToken)
    if (!Array.isArray(value) || value.length > 20) fail('protocol', new SfProjectCopyText("/source_353896fe04758aefa5c548fa",'room handoffs 响应无效'))
    return value.map((item, index) => {
      const row = record(item, ((sfDetailP08)=>new SfProjectCopyText("/source_f001bbae3658275bce000bb2",`room handoffs[${sfDetailP08}]`,{p0:sfDetailP08}))(sfCopyParameter(index)))
      exact(row, [
        'schema', 'version', 'applicationId', 'postId', 'applicantId', 'roomId',
        'releaseHash', 'actorKey', 'expiresAt', 'createdAt',
      ], ((sfDetailP09)=>new SfProjectCopyText("/source_f001bbae3658275bce000bb2",`room handoffs[${sfDetailP09}]`,{p0:sfDetailP09}))(sfCopyParameter(index)))
      if (row.schema !== 'storyforge.lfg-room-handoff' || row.version !== 1) fail('protocol', new SfProjectCopyText("/source_3ece346604a93263dc94870b",'room handoff schema 无效'))
      return {
        applicationId: text(row.applicationId, 'handoff.applicationId', 200),
        postId: text(row.postId, 'handoff.postId', 200), applicantId: text(row.applicantId, 'handoff.applicantId', 200),
        roomId: text(row.roomId, 'handoff.roomId', 200), releaseHash: sha(row.releaseHash, 'handoff.releaseHash'),
        actorKey: text(row.actorKey, 'handoff.actorKey', 200),
        expiresAt: integer(row.expiresAt, 'handoff.expiresAt'), createdAt: integer(row.createdAt, 'handoff.createdAt'),
      }
    })
  }

  async claimRoomHandoff(input: { accessToken: string; applicationId: string }): Promise<{
    applicationId: string; roomId: string; releaseHash: string; actorKey: string
    inviteId: string; inviteToken: string; displayName: string; expiresAt: number
  }> {
    const row = record(await this.post('/v1/community/lfg/room-handoffs/claim', {
      applicationId: input.applicationId,
    }, input.accessToken), new SfProjectCopyText("/source_27fd09ad399827a3f6fa5c5d",'room handoff claim'))
    exact(row, [
      'applicationId', 'roomId', 'releaseHash', 'actorKey', 'inviteId', 'inviteToken', 'displayName', 'expiresAt',
    ], new SfProjectCopyText("/source_27fd09ad399827a3f6fa5c5d",'room handoff claim'))
    return {
      applicationId: text(row.applicationId, 'handoff.applicationId', 200),
      roomId: text(row.roomId, 'handoff.roomId', 200), releaseHash: sha(row.releaseHash, 'handoff.releaseHash'),
      actorKey: text(row.actorKey, 'handoff.actorKey', 200), inviteId: text(row.inviteId, 'handoff.inviteId', 200),
      inviteToken: text(row.inviteToken, 'handoff.inviteToken', 500),
      displayName: text(row.displayName, 'handoff.displayName', 100), expiresAt: integer(row.expiresAt, 'handoff.expiresAt'),
    }
  }

  private async post(path: string, body: unknown, accessToken: string | null = null): Promise<unknown> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs)
    try {
      const headers: Record<string, string> = { 'content-type': 'application/json', accept: 'application/json' }
      if (accessToken) headers.authorization = `Bearer ${accessToken}`
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal,
      })
      const raw = await response.text()
      if (new TextEncoder().encode(raw).byteLength > 2_000_000) fail('response_too_large', new SfProjectCopyText("/source_8c6e052aabbf9ea8c9a3d59a",'社区响应超过客户端上限'))
      let value: unknown
      try { value = JSON.parse(raw) } catch { fail('protocol', new SfProjectCopyText("/source_52a246dd3d88437e670fb3fe",'社区响应不是合法 JSON')) }
      if (!response.ok) {
        const error = record(value, new SfProjectCopyText("/source_b29ea827089649e3d948d9da",'error response'))
        const code = typeof error.code === 'string' ? error.code : 'request_failed'
        const message = readServiceMessage(error, new SfProjectCopyText('/source_7f7d6f6ad2382a6034118820', '社区请求失败'))
        fail(code, message, response.status === 408 || response.status === 429 || response.status >= 500, response.status)
      }
      return value
    } catch (error) {
      if (error instanceof CommunityHttpErrorV1) throw error
      if (controller.signal.aborted) fail('timeout', new SfProjectCopyText("/source_8f5025380d0d9c711ba0d8f9",'社区请求超时'), true)
      fail('network', new SfProjectCopyText("/source_b70887a6ed941ac231b2a905",'无法连接社区服务'), true)
    } finally { clearTimeout(timeout) }
  }
}
