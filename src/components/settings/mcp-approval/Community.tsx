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
  const { kind: _kind, ...fields } = review.action
  const oldRequest = review.originalRequestId
  const { evidence } = review
  const workspace = 'workspace' in evidence ? evidence.workspace : undefined
  const release = 'release' in evidence ? evidence.release : undefined
  const post = 'post' in evidence ? evidence.post : undefined
  const safetyTags = 'safetyTags' in evidence ? evidence.safetyTags : undefined
  return <div className="mt-2 space-y-2 break-words text-sm">
    <p>{review.baseUrl}</p>
    {oldRequest && <p>{zh ? '核对并继续原请求' : 'Review and resume the original request'} · {oldRequest}</p>}
    {workspace && <p>{workspace} · {release?.label}</p>}
    {post && <p>{post.title}</p>}
    {review.action.kind === 'create' && <p>{zh ? '开团时间' : 'Starts at'} · {new Date(review.action.startsAt).toLocaleString()}</p>}
    <pre className="max-h-60 overflow-auto whitespace-pre-wrap">{JSON.stringify(fields, null, 2)}</pre>
    {safetyTags && <p>{zh ? <SfProjectMessage id="/source_edc919b4fbc920659c199874" /> : 'Safety tools'} · {safetyTags.join(' · ')}</p>}
  </div>
}

export function FeedbackReportPreview({ review, zh }: { review: NonNullable<McpApproval['feedbackReport']>; zh: boolean }) {
  const { contents } = review
  const details = contents.details
  const bug = contents.kind === 'bug'
  const fields = [
    [zh ? '涉及模块' : 'Module', details?.module],
    [bug ? (zh ? '问题描述' : 'Problem') : (zh ? '建议与使用场景' : 'Suggestion and use case'), contents.description],
    [zh ? '复现步骤' : 'Steps to reproduce', contents.steps],
    [zh ? '实际结果' : 'Actual outcome', details?.actual],
    [zh ? '期望结果' : 'Expected outcome', contents.expected],
    [zh ? '浏览器及版本' : 'Browser and version', details?.browser],
    [zh ? '模型' : 'Model', details?.model],
    [zh ? '建议类型' : 'Suggestion type', details?.requestType],
    [zh ? '期望的使用方式' : 'Proposed workflow', details?.workflow],
    [zh ? '目前的替代办法' : 'Current workaround', details?.workaround],
    [zh ? '参考产品或案例' : 'References', details?.references],
    [zh ? '补充信息' : 'Additional information', details?.extra],
  ]
  return <div className="space-y-2">
    <p>{zh ? '接收方为 StoryForge 维护者。请检查文字和截图中的私人信息。' : 'StoryForge maintainers receive this report. Check the text and screenshots for private information.'}</p>
    <p className="break-all">{review.destination}</p>
    <h3 className="font-medium">{bug ? (zh ? <SfProjectMessage id="/source_73f51333d0697081b8148fe3" /> : <SfProjectMessage id="/source_a79b02e8595f17a86de43d45" />) : (zh ? <SfProjectMessage id="/source_84d5b86f3bfe250eca1ac219" /> : 'Feature suggestion')} · {contents.title}</h3>
    {review.originalFeedbackId && <p>{zh ? '原反馈回执' : 'Original feedback receipt'} · {review.originalFeedbackId}</p>}
    <dl>{fields.filter(([, value]) => value).map(([label, value]) => <div key={label} className="mt-2">
      <dt className="font-medium">{label}</dt><dd className="whitespace-pre-wrap break-words">{value}</dd>
    </div>)}</dl>
    <p>{contents.client.build} · {contents.client.platform} · {contents.client.distribution}</p>
    {contents.diagnostics && <details><summary>{zh ? '预览本次附带的脱敏错误记录' : 'Preview redacted diagnostics'} · {contents.diagnostics.length}</summary>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(contents.diagnostics, null, 2)}</pre>
    </details>}
  </div>
}
