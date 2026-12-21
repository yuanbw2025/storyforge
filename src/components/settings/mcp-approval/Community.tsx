import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import type { McpApproval } from '../../../lib/storyforge-mcp/application'

export const FEEDBACK_ACTION_BUTTONS = {
  'refresh-inbox': { zh: '检查收件箱进展', en: 'Check inbox progress' },
  refresh: { zh: '检查进展', en: 'Check progress' },
  'mark-read': { zh: '标为已读', en: 'Mark as read' },
  'stop-followup': { zh: '停止跟进并移除', en: 'Stop and remove follow-up' },
  'clear-unavailable': { zh: '清除本机记录', en: 'Clear local record' },
}

export const COMMUNITY_LFG_ACTIONS = {
  profile: { zh: '保存社区资料', en: 'Save community profile' },
  create: { zh: '公开发布招募', en: 'Publish recruitment' },
  apply: { zh: '向主持人提交申请', en: 'Send application to host' },
  decide: { zh: '处理招募申请', en: 'Decide application' },
  close: { zh: '结束招募', en: 'End recruitment' },
  attendance: { zh: '登记实际出席情况', en: 'Record attendance' },
  promote: { zh: '将候补补入正式席位', en: 'Promote waitlisted applicant' },
  bind: { zh: '向正式席位发放在线房间交接', en: 'Assign online handoffs to accepted seats' },
}

export const ONLINE_SETUP_BUTTONS = {
  create: { zh: '创建并连接', en: 'Create and connect' },
  join: { zh: '加入并连接', en: 'Join and connect' },
  resume: { zh: '恢复账号席位', en: 'Resume account seat' },
}

export const ONLINE_MANAGEMENT_BUTTONS = {
  invite: { zh: '签发房间邀请', en: 'Issue room invitation' },
  'propose-transfer': { zh: '提出主持权移交', en: 'Propose GM handover' },
  'accept-transfer': { zh: '确认接任主持', en: 'Confirm as new GM' },
  'cancel-transfer': { zh: '撤销主持权移交', en: 'Cancel GM handover' },
}

export function CommunityLfgApproval({ review, zh }: { review: NonNullable<McpApproval['communityLfgChange']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  const { kind: _kind, ...fields } = review.action
  const oldRequest = review.originalRequestId
  const { evidence } = review
  const workspace = 'workspace' in evidence ? evidence.workspace : undefined
  const release = 'release' in evidence ? evidence.release : undefined
  const post = 'post' in evidence ? evidence.post : undefined
  const safetyTags = 'safetyTags' in evidence ? evidence.safetyTags : undefined
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.baseUrl}</p>
    {oldRequest && <p>{consentCopy.text('/source_f294b69a4d131cc545b320dd')} · {oldRequest}</p>}
    {workspace && <p>{workspace} · {release?.label}</p>}
    {post && <p>{post.title}</p>}
    {review.action.kind === 'create' && <p>{consentCopy.text('/source_d73b7df333402b903b4e9e4d')} · {new Date(review.action.startsAt).toLocaleString()}</p>}
    <pre className="max-h-60 overflow-auto whitespace-pre-wrap">{JSON.stringify(fields, null, 2)}</pre>
    {safetyTags && <p>{zh ? <SfProjectMessage id="/source_edc919b4fbc920659c199874" /> : 'Safety tools'} · {safetyTags.join(' · ')}</p>}
  </div>
}

export function FeedbackReportPreview({ review, zh }: { review: NonNullable<McpApproval['feedbackReport']>; zh: boolean }) {
  const consentCopy = useConsentCopy()
  const { contents } = review
  const details = contents.details
  const bug = contents.kind === 'bug'
  const fields = [
    [consentCopy.text('/source_018491da8f727fb68f31bab4'), details?.module],
    [bug ? (consentCopy.text('/source_8b4db9bcc2d44510a79de185')) : (consentCopy.text('/source_3f35e0120836f418b6641e2b')), contents.description],
    [consentCopy.text('/source_1bf56ce2bc80c66de7a0c89e'), contents.steps],
    [consentCopy.text('/source_949463c653fae2aa13d3bb2b'), details?.actual],
    [consentCopy.text('/source_974f239bd774ea1f5cb3a697'), contents.expected],
    [consentCopy.text('/source_6bcf6684902db4eac8dde08c'), details?.browser],
    [consentCopy.text('/source_c98e118e0a43f078bac8043a'), details?.model],
    [consentCopy.text('/source_76b5ff539792205ce4f12810'), details?.requestType],
    [consentCopy.text('/source_5e643566fd3d032a77738cc9'), details?.workflow],
    [consentCopy.text('/source_1af9c5b3521c9337c35bd79f'), details?.workaround],
    [consentCopy.text('/source_bc28d115cc21183aa9c220c3'), details?.references],
    [consentCopy.text('/source_ad42fc15e6135bc098b96e8c'), details?.extra],
  ]
  return <div className="space-y-2">
    <p>{consentCopy.text('/source_4e32fc33be9e6972ec4c40a8')}</p>
    <p className="break-all">{review.destination}</p>
    <h3 className="font-medium">{bug ? (zh ? <SfProjectMessage id="/source_73f51333d0697081b8148fe3" /> : <SfProjectMessage id="/source_a79b02e8595f17a86de43d45" />) : (zh ? <SfProjectMessage id="/source_84d5b86f3bfe250eca1ac219" /> : 'Feature suggestion')} · {contents.title}</h3>
    {review.originalFeedbackId && <p>{consentCopy.text('/source_197cc72036f438638cb9d30f')} · {review.originalFeedbackId}</p>}
    <dl>{fields.filter(([, value]) => value).map(([label, value]) => <div key={label} className="mt-2">
      <dt className="font-medium">{label}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd>
    </div>)}</dl>
    <p>{contents.client.build} · {contents.client.platform} · {contents.client.distribution}</p>
    {contents.diagnostics && <details><summary>{consentCopy.text('/source_939fb0b4dee95f82ee39973f')} · {contents.diagnostics.length}</summary>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(contents.diagnostics, null, 2)}</pre>
    </details>}
  </div>
}
