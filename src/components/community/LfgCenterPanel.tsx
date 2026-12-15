import { communityStateLabel, CommunityStateCaption } from '../../i18n/community-status'
import { useTranslation } from '../../i18n'
import {ProjectCopyText as SfFeedbackText, captureProjectCopyParameter as captureSfFeedbackParameter} from "../../i18n/project-copy-value"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { preserveProjectUiMessage, useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyFragment, ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import { CalendarClock, Check, Link2, Loader2, LogIn, RefreshCw, ShieldCheck, UserPlus, Users, X } from 'lucide-react'
import type { CommunityLfgApplicationV1, CommunityLfgAttendanceV1, CommunityLfgParticipationV1, CommunityProfileV1 } from '../../lib/community/authority'
import type { CommunityHttpClientV1, CommunityHttpErrorV1 } from '../../lib/community/http-client'
import { createCommunityRequestIntentsV1 } from '../../lib/community/request-intent'
import type { OnlineRoomJoinHandoffV1 } from '../../lib/online/http-transport'
import CommunityReviewPanel from './CommunityReviewPanel'

type LfgClientV1 = Pick<CommunityHttpClientV1,
  'discoverLfg' | 'upsertProfile' | 'createLfg' | 'applyToLfg' | 'applicationsForPost'
  | 'myApplications' | 'myParticipation' | 'decideApplication' | 'closeLfg' | 'markAttendance'
  | 'attendanceForPost' | 'promoteWaitlist' | 'bindRoomHandoffs' | 'claimRoomHandoff'
  | 'listReviews' | 'reviewCapabilities' | 'upsertReview' | 'withdrawReview' | 'respondToReview'>

export interface LfgReleaseOptionV1 { releaseHash: string; title: string }

function errorMessage(error: unknown) {
  const typed = error as Partial<CommunityHttpErrorV1>
  if (typed?.code === 'profile_required') return new SfProjectCopyText('/source_b249266d2b910a0249deb2ac', '请先保存社区资料，再申请或创建招募。')
  if (typed?.code === 'entitlement_required') return new SfProjectCopyText('/source_90c1d8cb96039e7e3e12cf66', '当前账号没有主持该发行物的有效权益。')
  if (typed?.code === 'age_restricted') return new SfProjectCopyText('/source_1ef231f7ead0dc053bcb0b1e', '该招募仅面向已确认成年用户。')
  if (typed?.diagnostic instanceof ProjectCopyFragment) return typed.diagnostic
  return preserveProjectUiMessage(error, error instanceof Error ? error.message.replace(/^\[[^\]]+\]\s*/, '') : String(error))
}

export default function LfgCenterPanel(props: {
  client: LfgClientV1 | null
  accessToken: string
  releases: LfgReleaseOptionV1[]
  onRoomHandoff?: (handoff: OnlineRoomJoinHandoffV1) => void | Promise<void>
}) {
  const { lang } = useTranslation()
  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [profile, setProfile] = useState<CommunityProfileV1 | null>(null)
  const [handle, setHandle] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [ageBand, setAgeBand] = useState<'adult' | 'minor' | 'unknown'>('unknown')
  const [locale, setLocale] = useState('zh-CN')
  const [timeZone, setTimeZone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai')
  const [posts, setPosts] = useState<Awaited<ReturnType<LfgClientV1['discoverLfg']>>>([])
  const [myApplications, setMyApplications] = useState<CommunityLfgApplicationV1[]>([])
  const [participation, setParticipation] = useState<CommunityLfgParticipationV1[]>([])
  const [hostApplications, setHostApplications] = useState<CommunityLfgApplicationV1[]>([])
  const [hostAttendance, setHostAttendance] = useState<CommunityLfgAttendanceV1[]>([])
  const [managedPostId, setManagedPostId] = useState<string | null>(null)
  const [handoffRoomId, setHandoffRoomId] = useState('')
  const [actorAssignments, setActorAssignments] = useState<Record<string, string>>({})
  const [replacementAbsentId, setReplacementAbsentId] = useState('')
  const [reviewPostId, setReviewPostId] = useState<string | null>(null)
  const [applicationPreference, setApplicationPreference] = useState('')
  const [applicationNote, setApplicationNote] = useState('')
  const [releaseHash, setReleaseHash] = useState(props.releases[0]?.releaseHash ?? '')
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(180)
  const [playerCapacity, setPlayerCapacity] = useState(4)
  const [waitlistCapacity, setWaitlistCapacity] = useState(2)
  const [audience, setAudience] = useState<'all-ages' | 'adult-only'>('all-ages')
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useSfProjectMessageState('')
  const [error, setError] = useSfProjectMessageState('')
  const [requestIntents] = useState(createCommunityRequestIntentsV1)

  useEffect(() => {
    if (!releaseHash && props.releases[0]) setReleaseHash(props.releases[0].releaseHash)
  }, [props.releases, releaseHash])

  const run = async (key: string, operation: () => Promise<void>) => {
    setBusy(key); setError(''); setMessage('')
    try { await operation() } catch (cause) { setError(errorMessage(cause)) }
    finally { setBusy(null) }
  }
  const requireClient = () => {
    if (!props.client) throw new SfProjectCopyError("/source_88cfbbce23bfc2cb81c62a01", '请先配置社区服务地址。')
    return props.client
  }
  const token = () => {
    if (!props.accessToken.trim()) throw new SfProjectCopyError("/source_c3f2962892f21bcb1aa1b48e", '请输入当前账号的访问凭据。')
    return props.accessToken.trim()
  }
  const refresh = () => run('refresh-lfg', async () => {
    const client = requireClient()
    setPosts(await client.discoverLfg({ locale, includeFull: true }))
    if (props.accessToken.trim()) {
      try {
        const [applications, history] = await Promise.all([
          client.myApplications(props.accessToken.trim()), client.myParticipation(props.accessToken.trim()),
        ])
        setMyApplications(applications); setParticipation(history)
      }
      catch (cause) {
        if ((cause as Partial<CommunityHttpErrorV1>).code !== 'profile_required') throw cause
      }
    }
  })
  const saveProfile = () => run('profile', async () => {
    const client = requireClient()
    const accessToken = token()
    const bodyInput = { handle, displayName, bio: '', locale, timeZone, ageBand }
    const next = await requestIntents.send(client, accessToken, 'lfg.profile', bodyInput, ({ requestId }) => client.upsertProfile({
      accessToken, requestId, ...bodyInput,
    }))
    setProfile(next); setMessage(new SfProjectCopyText("/source_666fcd10dc5f92ad4be10fb0", '社区资料已保存；年龄段只用于招募准入，不在公开卡片展示。'))
  })
  const apply = (postId: string) => run(`apply:${postId}`, async () => {
    const client = requireClient()
    const accessToken = token()
    const bodyInput = { postId, characterPreference: applicationPreference, note: applicationNote }
    const result = await requestIntents.send(client, accessToken, 'lfg.apply', bodyInput, ({ requestId }) => client.applyToLfg({
      accessToken, requestId, ...bodyInput,
    }))
    setMyApplications(current => [result, ...current.filter(item => item.applicationId !== result.applicationId)])
    setMessage(result.status === 'pending' ? new SfFeedbackText("/source_3a4d5f31a8832a465ad7861a", '申请已提交，等待主持人处理。') : ((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_eff68a28ea00b4e4b3404dd6", `申请状态：${sfFeedbackP0}`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(new CommunityStateCaption(result.status))))
  })
  const create = () => run('create-lfg', async () => {
    const client = requireClient()
    const accessToken = token()
    const timestamp = new Date(startsAt).getTime()
    if (!Number.isFinite(timestamp)) throw new SfProjectCopyError("/source_0f5595676587380dc7431d02", '请选择有效的未来开团时间。')
    const bodyInput = {
      releaseHash, title, summary, locale, timeZone, startsAt: timestamp,
      durationMinutes, playerCapacity, waitlistCapacity, audience,
      safetyTags: ['X-card', 'lines-and-veils'],
    }
    const post = await requestIntents.send(client, accessToken, 'lfg.create', bodyInput, ({ requestId }) => client.createLfg({
      accessToken, requestId, ...bodyInput,
    }))
    setPosts(current => [{ post, accepted: 0, waitlisted: 0, availableSeats: post.playerCapacity }, ...current])
    setMessage(new SfProjectCopyText("/source_bef3ea5ffaa233992d621e3d", '招募已公开；主持人可在下方读取申请、安排正式席位和候补。'))
  })
  const loadApplications = (postId: string) => run(`manage:${postId}`, async () => {
    const client = requireClient()
    const accessToken = token()
    const [applications, attendance] = await Promise.all([
      client.applicationsForPost({ accessToken, postId }), client.attendanceForPost({ accessToken, postId }),
    ])
    setHostApplications(applications); setHostAttendance(attendance)
    setManagedPostId(postId)
  })
  const decide = (applicationId: string, decision: 'accept' | 'decline') => run(`decide:${applicationId}`, async () => {
    const client = requireClient()
    const accessToken = token()
    const bodyInput = { applicationId, decision }
    const updated = await requestIntents.send(client, accessToken, 'lfg.decide', bodyInput, ({ requestId }) => client.decideApplication({
      accessToken, requestId, ...bodyInput,
    }))
    setHostApplications(current => current.map(item => item.applicationId === updated.applicationId ? updated : item))
    setMessage(decision === 'accept' ? ((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_993d8ae3b8a0a39d527833f7", `申请已进入 ${sfFeedbackP0}。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(updated.status === 'accepted' ? new SfFeedbackText("/source_e2fc1373eff501e065de35bf", '正式席位') : new SfFeedbackText("/source_5ce11047ab9bf3b42ef49817", '候补席位'))) : new SfFeedbackText("/source_0f28af66941ef82aa2a1fed1", '申请已婉拒。'))
  })
  const bindAcceptedSeats = () => run(`bind:${managedPostId ?? ''}`, async () => {
    const client = requireClient()
    const accessToken = token()
    const post = posts.find(item => item.post.postId === managedPostId)?.post
    if (!post) throw new SfProjectCopyError("/source_58cf60aa40cdabf2fcfa634f", '请先从公开招募卡片进入申请管理。')
    const accepted = hostApplications.filter(item => item.status === 'accepted')
    if (accepted.length === 0) throw new SfProjectCopyError("/source_ea8ec84918b70ff3c2c02b17", '当前没有已接受的正式席位。')
    const bindings = accepted.map(item => ({
      applicationId: item.applicationId,
      actorKey: (actorAssignments[item.applicationId] ?? '').trim(),
    }))
    if (bindings.some(item => !item.actorKey)) throw new SfProjectCopyError("/source_cdbc6391e64f72e5eb2b4d95", '请为每个已接受申请填写唯一角色 Key。')
    const bodyInput = { postId: post.postId, roomId: handoffRoomId.trim(), releaseHash: post.releaseHash, bindings }
    const result = await requestIntents.send(client, accessToken, 'lfg.bind', bodyInput, ({ requestId, createdAt }) => client.bindRoomHandoffs({
      accessToken, requestId, ...bodyInput, expiresAt: createdAt + 24 * 60 * 60 * 1_000,
    }))
    setMessage(((sfFeedbackP0: ReturnType<typeof captureSfFeedbackParameter>) => new SfFeedbackText("/source_223a0b6eaa0c07a2f50a64d2", `已为 ${sfFeedbackP0} 个正式席位绑定在线房间；邀请密钥只会交给对应申请人。`, {p0: sfFeedbackP0}))(captureSfFeedbackParameter(result.length)))
  })
  const claimRoom = (application: CommunityLfgApplicationV1) => run(`claim:${application.applicationId}`, async () => {
    const client = requireClient()
    const memberAccessToken = token()
    const claimed = await client.claimRoomHandoff({
      accessToken: memberAccessToken, applicationId: application.applicationId,
    })
    await props.onRoomHandoff?.({ ...claimed, memberAccessToken })
    setMessage(new SfProjectCopyText("/source_5dedc258302a8962b4b414f5", '在线席位已载入跑团页；请核对并明确点击加入。'))
  })
  const markAttendance = (applicationId: string, status: 'confirmed' | 'no-show') => run(`attendance:${applicationId}:${status}`, async () => {
    const client = requireClient()
    const accessToken = token()
    const bodyInput = { applicationId, status }
    const row = await requestIntents.send(client, accessToken, 'lfg.attendance', bodyInput, ({ requestId }) => client.markAttendance({
      accessToken, requestId, ...bodyInput,
    }))
    setHostAttendance(current => [row, ...current.filter(item => item.attendanceId !== row.attendanceId)])
    if (status === 'no-show') setReplacementAbsentId(applicationId)
    setMessage(status === 'confirmed' ? new SfFeedbackText("/source_7595f2b7e5b6798379412c0f", '已确认成员实际出席。') : new SfFeedbackText("/source_617e1b940b4fea6f92da0b5b", '已登记缺席；可从候补中补入席位。'))
  })
  const promoteWaitlist = (replacementApplicationId: string) => run(`promote:${replacementAbsentId}:${replacementApplicationId}`, async () => {
    if (!replacementAbsentId) throw new SfProjectCopyError("/source_b380d9c9d0acd2106832f851", '请先选择一个已登记缺席的正式成员。')
    const client = requireClient()
    const accessToken = token()
    const bodyInput = { absentApplicationId: replacementAbsentId, replacementApplicationId }
    const result = await requestIntents.send(client, accessToken, 'lfg.promote', bodyInput, ({ requestId }) => client.promoteWaitlist({
      accessToken, requestId, ...bodyInput,
    }))
    setHostApplications(current => current.map(item => item.applicationId === result.absent.applicationId
      ? result.absent : item.applicationId === result.replacement.applicationId ? result.replacement : item))
    setHostAttendance(current => [result.attendance, ...current.filter(item => item.attendanceId !== result.attendance.attendanceId)])
    setReplacementAbsentId(''); setMessage(new SfProjectCopyText("/source_19a697d9d738768490565b99", '候补已原子补入正式席位。'))
  })
  const closePost = (status: 'closed' | 'cancelled') => run(`close:${managedPostId}:${status}`, async () => {
    if (!managedPostId) throw new SfProjectCopyError("/source_c0adf6705227bed4358ccb01", '请先选择主持的招募。')
    const client = requireClient()
    const accessToken = token()
    const bodyInput = { postId: managedPostId, status }
    const post = await requestIntents.send(client, accessToken, 'lfg.close', bodyInput, ({ requestId }) => client.closeLfg({
      accessToken, requestId, ...bodyInput,
    }))
    setPosts(current => current.map(item => item.post.postId === post.postId ? { ...item, post } : item))
    setMessage(status === 'closed' ? new SfFeedbackText("/source_94dd133f5c13633f17e3a904", '场次已正常结束；到达开团时间且已确认出席的成员可以发布实际参团评价。') : new SfFeedbackText("/source_279af6b1e7157c6dadc77579", '招募已取消，全部有效申请已撤回。'))
  })

  return <div className="space-y-4" data-testid="lfg-center">
    <section className="rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_e1fc4509c6dc461c20880240" /></h3>{busy && <Loader2 className="ml-auto h-4 w-4 animate-spin text-accent" />}</div>
      <div className="mt-4 grid gap-3 md:grid-cols-3"><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_941682842e65cf2fd2f6051c" params={{p0: (<input value={handle} onChange={event => setHandle(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_246474a5ba3368f1f7ec3996" params={{p0: (<input value={displayName} onChange={event => setDisplayName(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_017e3cd4896ef37eedc01a7b" params={{p0: (<select value={ageBand} onChange={event => setAgeBand(event.target.value as typeof ageBand)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="unknown"><SfProjectMessage3 id="/source_aa33a9fb2a56b1b4027c939a" /></option><option value="adult"><SfProjectMessage id="/source_bfd65b317caeed5036715a6c" /></option><option value="minor"><SfProjectMessage id="/source_62e4be542d7efe359aa49fb0" /></option></select>)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_c3dc4a6646a4b3f43b9dbd30" params={{p0: (<input value={locale} onChange={event => setLocale(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_2859345ad62c93642b86aca6" params={{p0: (<input value={timeZone} onChange={event => setTimeZone(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><button disabled={busy != null || !handle.trim() || !displayName.trim()} onClick={() => void saveProfile()} className="self-end rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_497bc2d06128376b83b348a4" /></button></div>
      {profile && <p className="mt-3 text-xs text-success"><SfProjectMessage id="/source_69e4854194a7c0f9202533f6" params={{p0: (profile.handle), p1: (profile.displayName)}} /></p>}
    </section>

    <section className="rounded-lg border border-border bg-bg-elevated p-5" data-testid="lfg-my-applications">
      <div className="flex items-center gap-2"><LogIn className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_67374c589aeabcec29679937" /></h3></div>
      <p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_015f1202ab9bbad0b58bc9b2" /></p>
      <div className="mt-4 space-y-2">{myApplications.map(item => <article key={item.applicationId} className="flex flex-wrap items-center gap-3 rounded border border-border bg-bg-base p-3 text-xs"><div className="min-w-0 flex-1"><strong className="text-text-primary"><SfProjectMessage id="/source_f454e1c478ffbba225ab6981" params={{p0: (item.applicationId)}} /></strong><p className="mt-1 text-text-muted"><SfProjectMessage id="/source_569a412a068af3a65e882361" params={{p0: (communityStateLabel(lang, item.status)), p1: (item.characterPreference || getSfHelperCopy().text("/source_f6f4bfdefad86662e9fa5e0b"))}} /></p></div>{item.status === 'accepted' && <button disabled={busy != null} onClick={() => void claimRoom(item)} className="flex items-center gap-1 rounded bg-accent px-3 py-2 text-white disabled:opacity-40"><SfProjectMessage id="/source_1d9838db350d02467404ab5e" params={{p0: (<LogIn className="h-3.5 w-3.5" />)}} /></button>}</article>)}{myApplications.length === 0 && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_26721785292926972d0c472f" /></p>}</div>
      {participation.some(item => item.post.status === 'closed' && item.attendance?.status === 'confirmed') && <div className="mt-4 border-t border-border pt-4"><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_fa29ef9adc7dda3031798ce8" /></strong><div className="mt-2 flex flex-wrap gap-2">{participation.filter(item => item.post.status === 'closed' && item.attendance?.status === 'confirmed').map(item => <button key={item.post.postId} onClick={() => setReviewPostId(current => current === item.post.postId ? null : item.post.postId)} className="rounded border border-success/40 px-3 py-2 text-xs text-success"><SfProjectMessage id="/source_ce71e972f671ae367ad08bf8" params={{p0: (item.post.title)}} /></button>)}</div></div>}
    </section>

    {reviewPostId && (() => { const item = participation.find(row => row.post.postId === reviewPostId); return item ? <CommunityReviewPanel client={props.client} accessToken={props.accessToken} subjectType="actual-play" releaseHash={item.post.releaseHash} postId={item.post.postId} heading={sfProjectCopy2.text("/source_ee18320625e19d6823d0b077", { p0: `${(item.post.title)}` })} /> : null })()}

    <section className="rounded-lg border border-border bg-bg-elevated p-5">
      <div className="flex flex-wrap items-center gap-3"><Users className="h-4 w-4 text-accent" /><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_afbbef1f18dd5fa9cf91ad0e" /></h3><span className="text-[10px] text-text-muted"><SfProjectMessage id="/source_e44bdc1881282fdeff9045c0" /></span><button disabled={busy != null || !props.client} onClick={() => void refresh()} className="ml-auto flex items-center gap-2 rounded border border-border px-3 py-2 text-xs text-text-primary"><SfProjectMessage id="/source_7f7e13f89b0832c4a04f5a9b" params={{p0: (<RefreshCw className="h-4 w-4" />)}} /></button></div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">{posts.map(item => {
        const mine = profile?.userId === item.post.creatorId
        const applied = myApplications.find(row => row.postId === item.post.postId)
        return <article key={item.post.postId} className="rounded border border-border bg-bg-base p-4"><div className="flex items-start gap-3"><CalendarClock className="mt-0.5 h-4 w-4 text-accent" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="text-sm font-semibold text-text-primary">{item.post.title}</h4><span className="rounded bg-accent/10 px-2 py-0.5 text-[10px] text-accent"><SfProjectMessage id="/source_8cb395b210215a14f45114c4" params={{p0: (item.availableSeats)}} /></span>{item.post.audience === 'adult-only' && <span className="rounded bg-warning/10 px-2 py-0.5 text-[10px] text-warning"><SfProjectMessage id="/source_c4c5190b6bbb1bfea8814417" /></span>}</div><p className="mt-2 text-xs leading-5 text-text-muted">{item.post.summary}</p><p className="mt-2 text-[10px] text-text-secondary"><SfProjectMessage id="/source_e7589f8ed82e53d87e3366d4" params={{p0: (new Date(item.post.startsAt).toLocaleString(lang)), p1: (item.post.durationMinutes), p2: (item.accepted), p3: (item.post.playerCapacity), p4: (item.waitlisted), p5: (item.post.waitlistCapacity)}} /></p><p className="mt-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_f3126c67129206b04e0719de" params={{p0: (item.post.safetyTags.join('、') || getSfHelperCopy().text("/source_524a0bd8be900fcf7e5f8276"))}} /></p><div className="mt-3 flex flex-wrap gap-2">{mine ? <button onClick={() => void loadApplications(item.post.postId)} className="rounded border border-border px-3 py-2 text-xs text-text-primary"><SfProjectMessage id="/source_dcd4d4a46e1bef6c98379cef" /></button> : <button disabled={busy != null || !!applied} onClick={() => void apply(item.post.postId)} className="flex items-center gap-2 rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><UserPlus className="h-4 w-4" />{applied ? <SfProjectMessage2 id="/source_0b17a6ac9a3bb6409b0153d6" params={{p0: (communityStateLabel(lang, applied.status))}} /> : <SfProjectMessage2 id="/source_3c6dde9b7d625c5af3c37de3" />}</button>}</div></div></div></article>
      })}{posts.length === 0 && <p className="rounded border border-dashed border-border p-8 text-center text-xs text-text-muted lg:col-span-2"><SfProjectMessage id="/source_64370dcd1d7cc704f20aec79" /></p>}</div>
      <div className="mt-4 grid gap-3 md:grid-cols-2"><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_10b08a49e14a0d72da3b1ce2" params={{p0: (<input value={applicationPreference} onChange={event => setApplicationPreference(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_5db747ab6db587e429ddbb38" params={{p0: (<input value={applicationNote} onChange={event => setApplicationNote(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label></div>
    </section>

    <section className="rounded-lg border border-border bg-bg-elevated p-5">
      <h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_615a6829314c4d8262c51d46" /></h3><p className="mt-2 text-xs text-text-muted"><SfProjectMessage id="/source_e8b3e94de98a1e456721781e" /></p>
      <div className="mt-4 grid gap-3 md:grid-cols-3"><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_4b55ebff40a0cacecd27ec43" params={{p0: (<select value={releaseHash} onChange={event => setReleaseHash(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value=""><SfProjectMessage id="/source_97f24bf84b7f95b714014d26" /></option>{props.releases.map(item => <option key={item.releaseHash} value={item.releaseHash}>{item.title}</option>)}</select>)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_9b1600feeabff2a1009ec5ba" params={{p0: (<input value={releaseHash} onChange={event => setReleaseHash(event.target.value)} className="rounded border border-border bg-bg-base p-2 font-mono text-[10px] text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_d5014ad4d8c5754d678f2683" params={{p0: (<input type="datetime-local" value={startsAt} onChange={event => setStartsAt(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_19d0d9483e7c4af2388a98ef" params={{p0: (<input value={title} onChange={event => setTitle(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted md:col-span-2"><SfProjectMessage id="/source_72adabf82043869ed33a8445" params={{p0: (<input value={summary} onChange={event => setSummary(event.target.value)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_092143ac42e7285dd83a5f4e" params={{p0: (<input type="number" min={30} max={1440} value={durationMinutes} onChange={event => setDurationMinutes(Number(event.target.value))} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_603ac2ebc676b829c7b93d03" params={{p0: (<input type="number" min={1} max={20} value={playerCapacity} onChange={event => setPlayerCapacity(Number(event.target.value))} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_6166550c8834d1d70ae4fd69" params={{p0: (<input type="number" min={0} max={100} value={waitlistCapacity} onChange={event => setWaitlistCapacity(Number(event.target.value))} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary" />)}} /></label><label className="grid gap-2 text-[10px] text-text-muted"><SfProjectMessage id="/source_024265a53b593bda7ab2b003" params={{p0: (<select value={audience} onChange={event => setAudience(event.target.value as typeof audience)} className="rounded border border-border bg-bg-base p-2 text-xs text-text-primary"><option value="all-ages"><SfProjectMessage id="/source_c423d7eedeac382cbc97b503" /></option><option value="adult-only"><SfProjectMessage id="/source_c4c5190b6bbb1bfea8814417" /></option></select>)}} /></label></div>
      <button disabled={busy != null || !releaseHash || !title.trim() || !summary.trim() || !startsAt} onClick={() => void create()} className="mt-4 rounded bg-accent px-4 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_98c2959a5fa5829147b45e6e" /></button>
    </section>

    {managedPostId && <section className="rounded-lg border border-border bg-bg-elevated p-5"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold text-text-primary"><SfProjectMessage id="/source_442920afd34cefe1b6a3e027" /></h3><button disabled={busy != null} onClick={() => void closePost('closed')} className="ml-auto rounded border border-success/40 px-3 py-2 text-xs text-success"><SfProjectMessage id="/source_5c4fe999ff5d160723575e26" /></button><button disabled={busy != null} onClick={() => void closePost('cancelled')} className="rounded border border-warning/40 px-3 py-2 text-xs text-warning"><SfProjectMessage id="/source_31464cf10fc8b0f65366614a" /></button></div><div className="mt-4 space-y-2">{hostApplications.map(item => { const attendance = hostAttendance.find(row => row.applicationId === item.applicationId); return <article key={item.applicationId} className="flex flex-wrap items-center gap-3 rounded border border-border bg-bg-base p-3 text-xs"><div className="min-w-0 flex-1"><strong className="text-text-primary">{item.userId}</strong><p className="mt-1 text-text-muted"><SfProjectMessage id="/source_ad197457647c7b0fd619d16b" params={{p0: (item.characterPreference || getSfHelperCopy().text("/source_f6f4bfdefad86662e9fa5e0b")), p1: (item.note || getSfHelperCopy().text("/source_4b7eb3d026a81912b5951286")), p2: (attendance ? getSfHelperCopy().text("/source_843bf3479217950783d69f43",{p0:(communityStateLabel(lang, attendance.status))}) : '')}} /></p>{item.status === 'accepted' && <label className="mt-2 grid max-w-sm gap-1 text-[10px] text-text-muted"><SfProjectMessage id="/source_3a0f2168dc49ee76acb5df0d" params={{p0: (<input aria-label={sfProjectCopy2.text("/source_1f1b888ea9386b534189ee34", {p0: (`${(item.applicationId)}`)})} value={actorAssignments[item.applicationId] ?? ''} onChange={event => setActorAssignments(current => ({ ...current, [item.applicationId]: event.target.value }))} placeholder={sfProjectCopy.text("/source_bac7251051ed76ccc5ff0f4d")} className="rounded border border-border bg-bg-surface p-2 font-mono text-[10px] text-text-primary" />)}} /></label>}</div><span className="text-text-muted">{communityStateLabel(lang, item.status)}</span>{item.status === 'pending' && <><button onClick={() => void decide(item.applicationId, 'accept')} className="flex items-center gap-1 rounded bg-success px-2 py-1 text-white"><SfProjectMessage id="/source_6787fd8b4bf0ed1b59ea564c" params={{p0: (<Check className="h-3 w-3" />)}} /></button><button onClick={() => void decide(item.applicationId, 'decline')} className="flex items-center gap-1 rounded border border-border px-2 py-1 text-text-primary"><SfProjectMessage id="/source_841b455ef6596852a0315661" params={{p0: (<X className="h-3 w-3" />)}} /></button></>}{item.status === 'accepted' && attendance?.status !== 'replaced' && <><button onClick={() => void markAttendance(item.applicationId, 'confirmed')} className="rounded border border-success/40 px-2 py-1 text-success"><SfProjectMessage id="/source_1dfba3c4651727c6b578e6f4" /></button><button onClick={() => void markAttendance(item.applicationId, 'no-show')} className="rounded border border-warning/40 px-2 py-1 text-warning"><SfProjectMessage id="/source_2cd4d697f9eda2202d8fa7e1" /></button></>}{item.status === 'waitlisted' && replacementAbsentId && <button onClick={() => void promoteWaitlist(item.applicationId)} className="rounded bg-accent px-2 py-1 text-white"><SfProjectMessage id="/source_18d0b92207a6d51970ddff3e" /></button>}</article>})}{hostApplications.length === 0 && <p className="text-xs text-text-muted"><SfProjectMessage id="/source_ac995fa4829d4b81af1df4ed" /></p>}</div>{hostApplications.some(item => item.status === 'accepted') && <div className="mt-4 rounded border border-accent/30 bg-accent/5 p-3"><div className="flex items-center gap-2"><Link2 className="h-4 w-4 text-accent" /><strong className="text-xs text-text-primary"><SfProjectMessage id="/source_75fb1fa9cd2c3b2f3af1562d" /></strong></div><p className="mt-1 text-[10px] leading-4 text-text-muted"><SfProjectMessage id="/source_596699a5b4f43bbaf643760a" /></p><div className="mt-3 flex flex-wrap gap-2"><input aria-label={sfProjectCopy.text("/source_b8027b0f01d96f2af059cf40")} value={handoffRoomId} onChange={event => setHandoffRoomId(event.target.value)} placeholder="room..." className="min-w-[240px] flex-1 rounded border border-border bg-bg-base p-2 text-xs text-text-primary" /><button disabled={busy != null || !handoffRoomId.trim() || hostApplications.filter(item => item.status === 'accepted').some(item => !(actorAssignments[item.applicationId] ?? '').trim())} onClick={() => void bindAcceptedSeats()} className="rounded bg-accent px-3 py-2 text-xs text-white disabled:opacity-40"><SfProjectMessage id="/source_c3326fcfd963d37e28883416" /></button></div></div>}</section>}
    {message && <p className="rounded border border-success/30 bg-success/10 p-3 text-xs text-success">{message}</p>}
    {error && <p className="rounded border border-danger/30 bg-danger/10 p-3 text-xs text-danger">{error}</p>}
  </div>
}
