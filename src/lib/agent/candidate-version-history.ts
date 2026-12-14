import { readOnlyCandidateMessageV1 } from '../../i18n/master-message-presentation'
import type { AgentEvent } from '../types'
import { assertAgentSkillExecutionBindingV1 } from './execution-binding'
import { getAgentSkillV1 } from './skill-registry'

/** Display-only classification. It grants no authority to resume or adopt an
 * old candidate and never rewrites its frozen payload, draft or receipt. */
export function legacyCandidateVersionWarningV1(event: AgentEvent): string | null {
  if (event.kind !== 'candidate') return null
  let payload
  try { payload = JSON.parse(event.payload) } catch { return null }
  if (!payload || payload.version !== 1 || payload.executionBinding?.version !== 1
    || typeof payload.skillId !== 'string') return null
  try {
    assertAgentSkillExecutionBindingV1(payload.executionBinding, getAgentSkillV1(payload.skillId))
    return null
  } catch {
    return `候选 #${event.id ?? '未知'} 使用旧版或无法核对的生成配置，原文保留，仅供查看和复制；不能直接采纳或自动续跑。需要重新生成时，请明确开始新任务。`
  }
}

export function projectLegacyCandidateVersionHistoryV1(events: AgentEvent[]): AgentEvent[] {
  return events.map(event => {
    const warning = legacyCandidateVersionWarningV1(event)
    return warning ? readOnlyCandidateMessageV1(event, 'version') : event
  })
}
