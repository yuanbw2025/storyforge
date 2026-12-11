import type {LangCode} from './catalog'
import {translate} from './core'
import {LocalizedDomainError} from './domain-error'
import {LocalizedMessageError} from './message-error'
import {ProjectCopyFragment, ProjectCopyText, projectCopyErrorMessage} from './project-copy-value'
import {type HarnessFailureClassV1} from '../lib/agent/run/harness-failure'

const failureLabels = {
  save: new ProjectCopyText('/source_e4892fe2cdf12bbf8c624130', '作者内容保存'),
  scope: new ProjectCopyText('/source_4be2433f9a485e65de94fbfe', '项目/世界作用域'),
  context: new ProjectCopyText('/source_6e10d01e699206b505cd2b64', '上下文装配'),
  budget: new ProjectCopyText('/source_61647679a411b048536eb197', '上下文或调用预算'),
  provider: new ProjectCopyText('/source_43de42b3b4b7260e666905ca', '模型服务'),
  parse: new ProjectCopyText('/source_32c191fccda2b058b1e4440d', '模型输出解析'),
  schema: new ProjectCopyText('/source_06491e90eb6bbe553678701f', '结构化字段校验'),
  gate: new ProjectCopyText('/source_08fcd9f0316e59b30d4ce198', '确定性门禁'),
  candidate: new ProjectCopyText('/source_ddc21923aa8f96304fe2c123', '候选持久化/同步'),
  stale: new ProjectCopyText('/source_68a320dbbe739cd4d9ccd9db', '候选已过期'),
  adoption: new ProjectCopyText('/source_ea662601be98ece3e8b2da75', '正式采纳'),
  terminal: new ProjectCopyText('/source_551962c53f26231ed02565b3', '终态验证'),
} as const satisfies Record<HarnessFailureClassV1, ProjectCopyText>

/** Original diagnostic bytes are retained in checkpoints. Only a proven
 * project failure identity is formatted for display; no text is searched. */
export function chatRuntimeVisualFailureCopyV1(failureClass: HarnessFailureClassV1, unknown: boolean, status?: number): ProjectCopyFragment {
  const label = failureLabels[failureClass]
  const http = status ? `（HTTP ${status}）` : ''
  const lead = unknown
    ? new ProjectCopyText('/source_d71af8e30831ff80b5f15ed0', '图片请求结果尚未确认')
    : new ProjectCopyText('/source_93be4e38d44dc355dd0be717', `图片${label}未完成${http}`, {p0: label, p1: http})
  return new ProjectCopyText('/source_b45137bbca1b0d9e64b89eb4', `${lead}；已保留请求，没有自动重发。可继续聊天。`, {p0: lead})
}

export type ChatMediaIssueV1 = string | ProjectCopyFragment | LocalizedDomainError | LocalizedMessageError
export function captureChatMediaIssueV1(cause: unknown): ChatMediaIssueV1 {
  const copy = projectCopyErrorMessage(cause)
  if (copy) return copy
  if (cause instanceof LocalizedDomainError || cause instanceof LocalizedMessageError) return cause
  return cause instanceof Error ? cause.message : new ProjectCopyText('/source_9101b63d6ae7b292f3eab845', '画面暂不可用，可继续聊天')
}
export function displayChatMediaIssueV1(locale: LangCode, issue: ChatMediaIssueV1): string {
  if (issue instanceof ProjectCopyFragment || issue instanceof LocalizedDomainError) return issue.formatNative(locale)
  if (issue instanceof LocalizedMessageError) return translate(locale, issue.key, issue.params)
  return issue
}
