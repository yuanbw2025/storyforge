/** Finite UI guards preserve legacy messages for existing callers. Their
 * identity, rather than the diagnostic text, controls localized presentation. */
const MESSAGES = {
  agentScopeChanged: '历史 Agent 的当前世界或作品已切换，请返回对应作用域后操作',
  agentUnsavedTarget: '历史 Agent 目标尚未保存。',
  contentInvalidTargets: '请选择有效草稿和字段；补全模式只生成空白字段。',
  eventOutsideScope: '该事件不属于当前历史分区。',
  draftComposingSave: '请先完成当前中文输入，草稿仍保留在此页。',
  draftNotLoaded: '草稿尚未读取，请稍后再操作。',
  draftComposingSwitch: '请先完成当前中文输入，再切换草稿。',
  draftComposingAdd: '请先完成当前中文输入，再添加草稿。',
  draftComposingDelete: '请先完成当前中文输入，再删除草稿。',
  draftSaveFirst: '请先保存关键词草稿。',
} as const
export type HistoryUIGuardKindV1 = keyof typeof MESSAGES
export class HistoryUIGuardErrorV1 extends Error {
  declare readonly kind: HistoryUIGuardKindV1
  constructor(kind: HistoryUIGuardKindV1) {
    super(MESSAGES[kind])
    Object.defineProperty(this, 'kind', { value: kind })
  }
}

/** Legacy callback diagnostics remain source-compatible. New presentation uses
 * the retained cause and a native recovery message instead of this string. */
export function historyLegacyUIDiagnosticV1(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause)
}
export type HistoryAgentLegacyFailureKindV1 = 'recovery' | 'generation' | 'adoption' | 'rejection' | 'retry' | 'abandon' | 'target'
export function historyLegacyAgentFailureV1(kind: HistoryAgentLegacyFailureKindV1, cause: unknown): string {
  const diagnostic = historyLegacyUIDiagnosticV1(cause)
  if (kind === 'recovery') return `历史候选读取失败：${diagnostic}。重新检查只读取已有记录，不会调用模型。`
  if (kind === 'target') return diagnostic
  const labels = { generation: '生成', adoption: '确认', rejection: '拒绝', retry: '重试', abandon: '放弃' } as const
  return `历史 Agent ${labels[kind]}失败：${diagnostic}。`
}
