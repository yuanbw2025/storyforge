import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1, type TextOpenWorldExperienceFeedbackDraftV1 } from '../../../lib/open-world/experience-feedback-form'
import type { McpApproval } from '../../../lib/storyforge-mcp/application'

export function ChatExperienceSummary({ summary, zh }: { summary: NonNullable<McpApproval['chatExperience']>['summary']; zh: boolean }) {
  return <div className="space-y-1">
    {summary.experienceInfo && <div className="whitespace-pre-wrap">
      <p>{summary.experienceInfo.author}</p><p>{summary.experienceInfo.attribution}</p><p>{summary.experienceInfo.usageTerms}</p>
    </div>}
    <p>{summary.actors.map(actor => actor.name).join(' · ')}</p>
    <p>{summary.opening.scenes.map(scene => scene.title).join(' · ')}</p>
    {!!summary.credits.length && <details><summary>{zh ? <SfProjectMessage2 id="/source_2fee39cf17deeda804630135" /> : 'Character card attribution'}</summary>
      {summary.credits.map((credit, index) => <p key={index}>{[credit.name, credit.creator, credit.version].filter(Boolean).join(' · ')}</p>)}
    </details>}
    {!!summary.media.length && <details><summary>{zh ? '素材与许可' : 'Media and licenses'} · {summary.media.length}</summary>
      {summary.media.map((asset, index) => <p key={index}>{asset.name} · {asset.license}</p>)}
    </details>}
  </div>
}

export function ProductResumeReview({ review, zh, restored }: { review: McpApproval['productResume']; zh: boolean; restored?: string }) {
  if (!review) return null
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p>Build #{review.buildNumber} · {zh ? '恢复状态' : 'Resume state'} · {restored ?? review.resumeState} · #{review.controlEpoch}</p>
    <p className="break-all">{zh ? '冻结计划' : 'Frozen plan'} · <code>{review.planHash}</code></p>
    {review.reservations.length > 0 && <>
      <p>{review.accounting === 'confirmed-not-charged'
        ? (zh ? '确认以下请求未计费' : 'Confirm that the following requests were not charged')
        : (zh ? '按以下原请求的冻结预留上限入账' : 'Book the following requests at their frozen reservation limits')}</p>
      <ul>{review.reservations.map(item => <li key={`${item.runId}:${item.attempt}:${item.controlEpoch}`}>
        {item.taskKey} · Run #{item.runId} / {item.attempt} / {item.controlEpoch} · <code>{JSON.stringify(item.upperBoundUsage)}</code>
      </li>)}</ul>
    </>}
  </div>
}

export function ProductTaskEvidenceReview({ evidence, zh }: { evidence: McpApproval['productTaskEvidence']; zh: boolean }) {
  if (!evidence) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>Build #{evidence.buildNumber} · {evidence.taskKey} · Run #{evidence.runId}</p>
    <p>{zh ? '证据类型' : 'Evidence type'} · {evidence.kind} · {zh ? <SfProjectMessage2 id="/source_58a823852f8a9b10d8f8f2d5" /> : 'Attempt'} {evidence.attempt}</p>
    <p><code>{evidence.contentHash}</code></p>
  </div>
}

export function ProductPerformanceApproval({ review, zh }: { review: McpApproval['productPerformance']; zh: boolean }) {
  if (!review) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>Build #{review.buildNumber} · {Math.round(review.durationMs / 60_000)} {' '}{zh ? <SfProjectMessage2 id="/source_c9a28b004a76f8de8f4ca23f" /> : 'minutes'}</p>
    <p>{zh ? '验收使用该版本的冻结媒资和当前窗口的实际浏览器采样。'
      : 'The lab samples the actual browser in this window using this Build’s frozen media.'}</p>
  </div>
}

export function ProductMediaApproval({ review, zh }: { review: McpApproval['productMedia']; zh: boolean }) {
  if (!review) return null
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>Build #{review.buildNumber} · {review.assetCount} {zh ? '项冻结媒资' : 'frozen media assets'}</p>
    <p className="break-all">{zh ? '冻结预览' : 'Frozen preview'} · <code>{review.previewHash}</code></p>
    <p>{zh ? '当前浏览器将解码完整目录并保存原生技术回执。' : 'This browser will decode the full catalog and save its native technical receipt.'}</p>
  </div>
}

export function OpenWorldExperienceFeedbackApproval({ review, draft, onChange, zh }: {
  review: McpApproval['openWorldExperienceFeedback']; draft: TextOpenWorldExperienceFeedbackDraftV1;
  onChange: (draft: TextOpenWorldExperienceFeedbackDraftV1) => void; zh: boolean;
}) {
  if (!review) return null
  return <fieldset className="mt-3 space-y-3 rounded border border-border p-3 text-sm">
    <legend>{zh ? '当前分支体验反馈' : 'Feedback for this save branch'}</legend>
    <p>{zh ? <SfProjectMessage2 id="/source_c73a6774d91ca0f610a2d634" /> : 'Save'} #{review.sessionId} · {zh ? '统计至事件' : 'Through event'} #{review.throughSequence}</p>
    <p>{zh ? '确认后，本次连接的 MCP 客户端可下载含聚合统计与您填写的描述的 JSON。'
      : 'After confirmation, the connected MCP client can download the JSON with aggregate statistics and your description.'}</p>
    <label className="grid gap-1">{zh ? '问题分类' : 'Category'}
      <select value={draft.category} className="rounded border border-border bg-bg-base p-2"
        onChange={event => onChange({ ...draft, category: event.target.value as TextOpenWorldExperienceFeedbackDraftV1['category'] })}>
        {Object.entries(TEXT_OPEN_WORLD_FEEDBACK_CATEGORIES_V1).map(([key, label]) =>
          <option key={key} value={key}>{zh ? label : key}</option>)}
      </select>
    </label>
    <label className="grid gap-1">{zh ? '反馈描述（至少五字）' : 'Feedback description (at least five characters)'}
      <textarea value={draft.note} maxLength={2000} className="w-full rounded border border-border bg-bg-base p-2"
        onChange={event => onChange({ ...draft, note: event.target.value, sourceTextExcluded: false })} />
    </label>
    <label className="flex items-start gap-2">
      <input type="checkbox" checked={draft.sourceTextExcluded} onChange={event => onChange({ ...draft, sourceTextExcluded: event.target.checked })} />
      {zh ? '我已确认描述不含原文或敏感信息。' : 'I confirm the description excludes original text and sensitive information.'}
    </label>
  </fieldset>
}

export function ProductRuntimeApproval({ review, zh }: { review: McpApproval['productRuntime']; zh: boolean }) {
  if (!review) return null
  const source = review.kind === 'preview' ? (zh ? '冻结预览' : 'Frozen preview') : (zh ? '产品发布' : 'Product release')
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{review.productType} · {review.label}</p>
    <p className="break-all">{source} · <code>{review.sourceHash}</code></p>
    <p className="break-all">{zh ? '存档来源' : 'Save source'} · <code>{review.runtimeSourceHash}</code></p>
    {review.worldGroupId && <p>{zh ? <SfProjectMessage2 id="/source_5558b33b1d0f006313f90730" /> : 'World group'} · #{review.worldGroupId}</p>}
  </div>
}

export function ProductBlockerReview({ review, zh }: { review: McpApproval['productBlocker']; zh: boolean }) {
  if (!review) return null
  const { accounting, action, buildNumber, disposition, draft, failureCode, note, originalResponse, taskKey } = review
  const actions = {
    'author-edit': zh ? '提交完整的作者修订稿' : 'Submit the complete author revision',
    'accept-product-private-expansion': zh ? '接受以下补充并继续制作，仅限当前作品，不回写世界' : 'Accept the listed additions only for this production and continue',
    'retry-source-review': zh ? '拒绝现有结论，要求按现有世界和方案重新审查来源' : 'Reject the finding and review the frozen sources again',
    'confirm-character-anchors': zh ? '确认以下视觉锚点，继续图片制作' : 'Confirm these character anchors and continue image production',
    'cancel-build': zh ? '拒绝本次方案，取消当前 Build，保留历史记录' : 'Reject this proposal and cancel the current Build, preserving its history',
    'change-capability': zh ? '调整模型能力后重试' : 'Retry after updating the model capability',
    retry: zh ? '按冻结任务输入重试' : 'Retry using the frozen task inputs',
  }
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p><SfProjectMessage id="/source_f0c4507b08b834d956a0fbc4" params={{p0: (buildNumber), p1: (taskKey ?? failureCode)}} /></p>
    {review.decision && <pre className="whitespace-pre-wrap">{JSON.stringify(review.decision, null, 2)}</pre>}
    <p>{actions[action]}</p>
    {accounting && <div>
      <p>{disposition === 'confirmed-not-charged'
        ? (zh ? '已核对原请求未计费' : 'Confirm that the original request was not charged')
        : (zh ? '按原请求的冻结预留上限记账' : 'Book the original request at its frozen reservation limit')}</p>
      <p>Run #{accounting.runId} · {zh ? <SfProjectMessage2 id="/source_58a823852f8a9b10d8f8f2d5" /> : 'Attempt'} {accounting.attempt}
        {' · '}{zh ? '控制轮次' : 'Control epoch'} {accounting.controlEpoch}</p>
      {accounting.upperBoundUsage && <p>{zh ? '冻结预留' : 'Frozen reservation'} ·
        {' '}<code>{JSON.stringify(accounting.upperBoundUsage)}</code></p>}
    </div>}
    {originalResponse && <p>{zh ? '已核费原回答' : 'Booked original response'} · Run #{originalResponse.captureRunId} · <code>{originalResponse.rawResponseHash}</code></p>}
    {note && <p className="whitespace-pre-wrap">{note}</p>}
    {draft && <pre className="whitespace-pre-wrap">{draft}</pre>}
  </div>
}

export function CreatorEditFields({ fields, zh }: {
  fields: import('../../../lib/storyforge-mcp/open-world-creator-edit').McpCreatorFieldReview[]; zh: boolean
}) {
  const display = (value: unknown) => typeof value === 'string' && value.trim() ? value : JSON.stringify(value, null, 2)
  return <dl className="max-h-64 space-y-3 overflow-auto break-words">
    {fields.map(field => <div key={field.fieldId} className="rounded border border-border p-2">
      <dt className="font-medium">{field.label} <code className="break-all text-xs">{field.pointer}</code></dt>
      <dd className="grid gap-2 sm:grid-cols-2">
        <div className="min-w-0"><span className="text-text-muted">{zh ? '原值' : 'Original'}</span>
          <pre className="whitespace-pre-wrap break-words">{field.base === undefined ? (zh ? '原值不可用' : 'Unavailable') : display(field.base)}</pre></div>
        <div className="min-w-0"><span className="text-text-muted">{zh ? '拟改为' : 'Proposed'}</span>
          <pre className="whitespace-pre-wrap break-words">{display(field.value)}</pre></div>
      </dd>
    </div>)}
  </dl>
}

export function TtrpgProductionOriginalReview({ review, zh }: { review: McpApproval['ttrpgProductionOriginal']; zh: boolean }) {
  if (!review) return null
  const confirmation = {
    retain: zh ? '读取并保留本机已有的完整原回复，新增模型请求为零。' : 'Read and retain the existing complete local response with zero new model calls.',
    query: zh ? '查询原本机回执并披露其中已有的原文。' : 'Read the original local receipt and disclose any response it already contains.',
    book: review.disposition === 'use-native-token-usage' ? (zh ? '按经核验的原请求用量记账。' : 'Book the verified native usage.')
      : (zh ? '按原请求的冻结预留上限记账。' : 'Book the original request at its frozen reservation limit.'),
    'raw-response': zh ? '向申请的客户端披露原回复的完整字节。' : 'Disclose the complete original response to the requesting client.',
    'author-draft': zh ? '向申请的客户端披露从已核费用的原回答载入的修订草稿。' : 'Disclose the editable draft loaded from the booked original response.',
  }
  return <div className="mt-2 space-y-1 break-words text-sm">
    <p><SfProjectMessage id="/source_ff748ad2a5766e287a9c4a12" params={{p0: (review.buildNumber), p1: (review.taskKey), p2: (review.model && <> · {review.model}</>)}} /></p>
    <p>Run #{review.runId} · {zh ? <SfProjectMessage2 id="/source_58a823852f8a9b10d8f8f2d5" /> : 'Attempt'} {review.attempt}</p>
    <p>{confirmation[review.kind]}</p>
    {review.requestHash && <p>{zh ? '原请求摘要' : 'Original request hash'} · <code>{review.requestHash}</code></p>}
    {review.proof && <p>{zh ? '原回答回执' : 'Capture receipt'} #{review.proof.runId} · <code>{review.proof.hash}</code></p>}
    {review.usage != null && <p>{zh ? '本次核对的原用量' : 'Original usage for this review'} · <code>{JSON.stringify(review.usage)}</code></p>}
    {review.authorizationBlocked && <p>{zh ? '原授权额度已不足，后续修订需单独保存新方案。' : 'The original budget is insufficient. Continuing requires a new Brief.'}</p>}
  </div>
}

export function TtrpgProductionRevisionReview({ review, zh }: { review: McpApproval['ttrpgProductionRevision']; zh: boolean }) {
  if (!review) return null
  if (review.kind === 'budget') return <div className="mt-2 space-y-1 break-words text-sm">
    <p>{zh ? '为下一轮保存新的制作方案' : 'Save a new Brief for the next Build'} · Build #{review.nextBuildNumber}</p>
    <p>{zh ? '模型调用上限' : 'Model call limit'} {review.priorBudget.maximumModelCalls} → {review.values.maximumModelCalls}</p>
    <p>{zh ? '输入 Token 上限' : 'Input token limit'} {review.priorBudget.maximumInputTokens} → {review.values.maximumInputTokens}</p>
    <p>{zh ? '输出 Token 上限' : 'Output token limit'} {review.priorBudget.maximumOutputTokens} → {review.values.maximumOutputTokens}</p>
    <p>{zh ? '保存后需另行授权开始新一轮制作。' : 'Starting the next Build requires separate author approval.'}</p>
  </div>
  return <div className="mt-2 max-h-64 space-y-1 overflow-auto break-words text-sm">
    <p>Build #{review.buildNumber} · {review.artifactKey} · v{review.version}</p>
    <p>{zh ? '原稿摘要' : 'Source hash'} · <code>{review.contentHash}</code></p>
    {review.kind === 'source' && <p>{zh ? '向申请的客户端披露所选原稿。' : 'Disclose the selected source to the requesting client.'}</p>}
    {review.kind === 'book-no-dispatch' && <>
      <p>{zh ? '核对旧记录中的本机未发送证据' : 'Review historical proof of local, undispatched attempts'}</p>
      {review.attempts.map(attempt => <p key={`${attempt.taskKey}:${attempt.controlEpoch}:${attempt.attempt}`}>
        {attempt.taskKey} · #{attempt.attempt} · {attempt.classification}
      </p>)}
    </>}
    {review.kind === 'content' && <>
      <p>{review.note}</p>
      {review.tasks.map(task => <p key={task.taskKey}>{task.taskKey} · {task.execution}</p>)}
      <pre className="whitespace-pre-wrap">{review.draft}</pre>
    </>}
  </div>
}
