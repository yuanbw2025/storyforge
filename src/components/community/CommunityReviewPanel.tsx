import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { preserveProjectUiMessage, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyFragment, ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { Loader2, MessageSquareText, RefreshCw, ShieldCheck, Star } from 'lucide-react'
import type { CommunityReviewAggregateV1, CommunityReviewCapabilitiesV1, CommunityReviewV1 } from '../../lib/community/authority'
import type { CommunityHttpClientV1, CommunityHttpErrorV1 } from '../../lib/community/http-client'
import { createCommunityRequestIntentsV1 } from '../../lib/community/request-intent'

type ReviewClientV1 = Pick<CommunityHttpClientV1, 'listReviews' | 'reviewCapabilities' | 'upsertReview' | 'withdrawReview' | 'respondToReview'>

function messageOf(error: unknown) {
  const typed = error as Partial<CommunityHttpErrorV1>
  if (typed?.code === 'review_eligibility_required') return new SfProjectCopyText('/source_e5c5a9a7b52c7c88ff4d8109', '当前账号没有通过该评价类型的权益或出席验证。')
  if (typed?.code === 'self_review') return new SfProjectCopyText('/source_eae44578088721d124435734', '创作者不能评价自己的发行版本。')
  if (typed?.diagnostic instanceof ProjectCopyFragment) return typed.diagnostic
  return preserveProjectUiMessage(error, error instanceof Error ? error.message.replace(/^\[[^\]]+\]\s*/, '') : String(error))
}

function stars(value: number | null): string {
  return value == null ? getSfHelperCopy().text("/source_e15c2a69713d3a9b3d19535c") : `${'★'.repeat(Math.round(value))}${'☆'.repeat(5 - Math.round(value))} ${value.toFixed(2)}`
}

export default function CommunityReviewPanel(props: {
  client: ReviewClientV1 | null
  accessToken: string
  subjectType: CommunityReviewV1['subjectType']
  releaseHash: string
  postId?: string | null
  heading: string
}) {
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [reviews, setReviews] = useState<CommunityReviewV1[]>([])
  const [aggregate, setAggregate] = useState<CommunityReviewAggregateV1 | null>(null)
  const [rating, setRating] = useState<CommunityReviewV1['rating']>(5)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [tags, setTags] = useState('')
  const [containsSpoilers, setContainsSpoilers] = useState(false)
  const [capabilities, setCapabilities] = useState<CommunityReviewCapabilitiesV1>({ ownReviewId: null, respondableReviewIds: [] })
  const [respondingReviewId, setRespondingReviewId] = useState<string | null>(null)
  const [response, setResponse] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const [requestIntents] = useState(createCommunityRequestIntentsV1)

  const run = async (operation: () => Promise<void>) => {
    setBusy(true); setError(''); setMessage('')
    try { await operation() } catch (cause) { setError(messageOf(cause)) }
    finally { setBusy(false) }
  }
  const load = async () => {
    if (!props.client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    const result = await props.client.listReviews({
      subjectType: props.subjectType, releaseHash: props.releaseHash, postId: props.postId ?? null,
    })
    setReviews(result.reviews); setAggregate(result.aggregate)
    if (props.accessToken.trim()) {
      try {
        setCapabilities(await props.client.reviewCapabilities({
          accessToken: props.accessToken.trim(), subjectType: props.subjectType,
          releaseHash: props.releaseHash, postId: props.postId ?? null,
        }))
      } catch { setCapabilities({ ownReviewId: null, respondableReviewIds: [] }) }
    } else setCapabilities({ ownReviewId: null, respondableReviewIds: [] })
  }
  useEffect(() => {
    setReviews([]); setAggregate(null); setCapabilities({ ownReviewId: null, respondableReviewIds: [] }); setMessage(''); setError('')
    if (props.client) void run(load)
  // Target identity is the reload boundary; load is intentionally local to keep credentials out of effects.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.client, props.subjectType, props.releaseHash, props.postId, setMessage, setError])

  const submit = () => run(async () => {
    const client = props.client
    if (!client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    const accessToken = props.accessToken.trim()
    if (!accessToken) throw new SfProjectCopyError("/source_fd8139f938d0b605aee9c681", '请输入账号访问凭据。')
    const tagList = [...new Set(tags.split(/[，,]/).map(item => item.trim()).filter(Boolean))]
    const bodyInput = {
      subjectType: props.subjectType, releaseHash: props.releaseHash, postId: props.postId ?? null,
      rating, title: title.trim(), body: body.trim(), tags: tagList, containsSpoilers,
    }
    await requestIntents.send(client, accessToken, 'review.upsert', bodyInput, ({ requestId }) => client.upsertReview({
      accessToken, requestId, ...bodyInput,
    }))
    await load()
    setMessage(props.subjectType === 'release' ? new SfFeedbackText("/source_99b343c04209c6b358a33036", '已发布已验证权益评价。') : new SfFeedbackText("/source_deecdade1d90fb120b929daa", '已发布已验证参团评价。'))
  })
  const withdraw = (reviewId: string) => run(async () => {
    const client = props.client
    if (!client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    const accessToken = props.accessToken.trim()
    const bodyInput = { reviewId }
    await requestIntents.send(client, accessToken, 'review.withdraw', bodyInput, ({ requestId }) => client.withdrawReview({
      accessToken, requestId, ...bodyInput,
    }))
    await load(); setMessage(new SfProjectCopyText("/source_0b36a43109f9bcae964852f9", '评价已撤回，不再计入公开聚合。'))
  })
  const respond = (reviewId: string) => run(async () => {
    const client = props.client
    if (!client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    const accessToken = props.accessToken.trim()
    const bodyInput = { reviewId, response: response.trim() }
    await requestIntents.send(client, accessToken, 'review.respond', bodyInput, ({ requestId }) => client.respondToReview({
      accessToken, requestId, ...bodyInput,
    }))
    setRespondingReviewId(null); setResponse(''); await load(); setMessage(new SfProjectCopyText("/source_84c83c4413c1d5826bd5df04", '公开回应已发布。'))
  })

  return <section className="rounded-lg border border-accent/30 bg-bg-elevated p-5" data-testid="community-review-panel">
    <div className="flex flex-wrap items-start gap-3"><Star className="mt-0.5 h-4 w-4 text-accent" /><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold text-text-primary">{props.heading}</h3><p className="mt-1 text-xs text-text-muted">{props.subjectType === 'release' ? <SfProjectMessage2 id="/source_0a6b4fa0c516b868d8d8e8e1" /> : <SfProjectMessage2 id="/source_5b1eff08e361506695e84b71" />}</p></div><button disabled={busy || !props.client} onClick={() => void run(load)} aria-label={sfProjectCopy.text("/source_575b7fe6a74ff27a7c97e973")} className="rounded border border-border p-2 text-text-secondary disabled:opacity-40"><RefreshCw className="h-4 w-4" /></button>{busy && <Loader2 className="h-4 w-4 animate-spin text-accent" />}</div>
    <div className="mt-4 grid gap-3 md:grid-cols-[220px_1fr]">
      <div className="rounded border border-border bg-bg-base p-4">
        <strong className="text-sm text-text-primary">{stars(aggregate?.average ?? null)}</strong>
        <p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_0d102e4fabf39095b3eee416" params={{p0: (aggregate?.count ?? 0)}} /></p>
        <div className="mt-3 space-y-1">{([5, 4, 3, 2, 1] as const).map(value => <div key={value} className="flex items-center gap-2 text-[9px] text-text-muted"><span><SfProjectMessage id="/source_120e105abd4fa65c040a7691" params={{p0: (value)}} /></span><span className="h-1.5 flex-1 overflow-hidden rounded bg-bg-surface"><span className="block h-full bg-accent" style={{ width: `${aggregate?.count ? ((aggregate.histogram[String(value) as keyof typeof aggregate.histogram] / aggregate.count) * 100) : 0}%` }} /></span><span>{aggregate?.histogram[String(value) as keyof NonNullable<typeof aggregate>['histogram']] ?? 0}</span></div>)}</div>
      </div>
      <div className="space-y-2">{reviews.map(review => <article key={review.reviewId} className="rounded border border-border bg-bg-base p-3">
        <div className="flex flex-wrap items-center gap-2"><strong className="text-xs text-text-primary">{'★'.repeat(review.rating)} · {review.title}</strong><span className="rounded bg-success/10 px-2 py-0.5 text-[9px] text-success"><ShieldCheck className="mr-1 inline h-3 w-3" />{review.verification === 'entitlement' ? <SfProjectMessage2 id="/source_b81eb1e31692b2f00d08237f" /> : <SfProjectMessage2 id="/source_fc8f96694eaeb40569608a89" />}</span>{review.containsSpoilers && <span className="text-[9px] text-warning"><SfProjectMessage id="/source_7cf948a9a4cb674e5dbac89a" /></span>}</div>
        {review.containsSpoilers ? <details className="mt-2 text-xs text-text-muted"><summary><SfProjectMessage id="/source_720017cf6134f601cf997e3f" /></summary><p className="mt-2 whitespace-pre-wrap leading-5">{review.body}</p></details> : <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-text-muted">{review.body}</p>}
        {review.tags.length > 0 && <p className="mt-2 text-[9px] text-accent">{review.tags.map(tag => `#${tag}`).join(' ')}</p>}
        {review.creatorResponse && <div className="mt-3 rounded border-l-2 border-accent bg-bg-surface p-2"><strong className="text-[10px] text-text-primary"><SfProjectMessage id="/source_d3f77bb868beff53b11859df" /></strong><p className="mt-1 text-[10px] leading-4 text-text-muted">{review.creatorResponse}</p></div>}
        {(capabilities.ownReviewId === review.reviewId || capabilities.respondableReviewIds.includes(review.reviewId)) && <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-2">
          {capabilities.ownReviewId === review.reviewId && <button disabled={busy} onClick={() => void withdraw(review.reviewId)} className="rounded border border-warning/40 px-2 py-1 text-[10px] text-warning"><SfProjectMessage id="/source_24beb168ce24e75ce19a824e" /></button>}
          {capabilities.respondableReviewIds.includes(review.reviewId) && <button disabled={busy} onClick={() => setRespondingReviewId(current => current === review.reviewId ? null : review.reviewId)} className="rounded border border-accent px-2 py-1 text-[10px] text-accent"><SfProjectMessage id="/source_b5c3d445c98b1521b5cba684" /></button>}
        </div>}
        {respondingReviewId === review.reviewId && <div className="mt-2 flex gap-2"><input aria-label={sfProjectCopy2.text("/source_102cf38d4a45a6ef7ba78c34", {p0: (`${(review.reviewId)}`)})} value={response} onChange={event => setResponse(event.target.value)} className="min-w-0 flex-1 rounded border border-border bg-bg-surface p-2 text-xs text-text-primary" /><button disabled={busy || !response.trim()} onClick={() => void respond(review.reviewId)} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_62cc4968c3908ffb19a275db" /></button></div>}
      </article>)}{reviews.length === 0 && <p className="rounded border border-dashed border-border p-6 text-center text-xs text-text-muted"><SfProjectMessage id="/source_24c3d18df46594d281439928" /></p>}</div>
    </div>
    <div className="mt-5 rounded border border-border bg-bg-base p-4"><div className="flex items-center gap-2"><MessageSquareText className="h-4 w-4 text-accent" /><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_73269c164c82a2da60f32dd0" /></strong></div><div className="mt-3 grid gap-3 md:grid-cols-2"><label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_e55d55b11fe69b421c7ff6dd" params={{p0: (<select aria-label={sfProjectCopy.text("/source_584189f1f37fbfe0f3ca6ad2")} value={rating} onChange={event => setRating(Number(event.target.value) as CommunityReviewV1['rating'])} className="rounded border border-border bg-bg-surface p-2 text-xs text-text-primary">{[5, 4, 3, 2, 1].map(value => <option key={value} value={value}><SfProjectMessage id="/source_120e105abd4fa65c040a7691" params={{p0: (value)}} /></option>)}</select>)}} /></label><label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_19d0d9483e7c4af2388a98ef" params={{p0: (<input aria-label={sfProjectCopy.text("/source_871efe724c21a98168c2f27a")} value={title} maxLength={200} onChange={event => setTitle(event.target.value)} className="rounded border border-border bg-bg-surface p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-1 text-[10px] text-text-muted md:col-span-2"><SfProjectMessage id="/source_39b279a59c9c6b865f6671e6" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_c9a153c8305ef67a567f3045")} value={body} maxLength={4000} onChange={event => setBody(event.target.value)} rows={4} className="rounded border border-border bg-bg-surface p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_fe44588637660441db01bc5a" params={{p0: (<input aria-label={sfProjectCopy.text("/source_936572e074ef9d7c3e562a59")} value={tags} onChange={event => setTags(event.target.value)} className="rounded border border-border bg-bg-surface p-2 text-xs text-text-primary" />)}} /></label><label className="flex items-end gap-2 pb-2 text-xs text-text-secondary"><SfProjectMessage id="/source_12797162bf2b18512bf2f3fd" params={{p0: (<input type="checkbox" checked={containsSpoilers} onChange={event => setContainsSpoilers(event.target.checked)} />)}} /></label></div><button disabled={busy || !props.client || !props.accessToken.trim() || !title.trim() || !body.trim()} onClick={() => void submit()} className="mt-3 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_385e6a61c4e6ee9148cfd31a" /></button></div>
    {message && <p className="mt-3 rounded border border-success/30 bg-success/10 p-3 text-xs text-success">{message}</p>}
    {error && <p className="mt-3 rounded border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{error}</p>}
  </section>
}
