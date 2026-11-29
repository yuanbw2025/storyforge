import type { LangCode } from './catalog'
import { LocalizedDomainError } from './domain-error'
import { displayMasterUI, MASTER_UI_CATALOGS } from './master-ui'

/** Existing protocol/diagnostic bytes are independent of editable UI wording. */
export const MASTER_RUNTIME_GUARD_LEGACY_V1 = Object.freeze({
  conversationNotReady: 'Agent 对话尚未就绪。',
  workspaceIdentityMissing: '当前作品尚未完成世界与作品身份初始化，主 Agent 已阻止生成。',
  candidateEditsUnconfirmed: '此候选在字段面板还有未确认的编辑，请先修正或放弃该修改。',
  savedCandidateMissing: '找不到已保存的候选，未放弃当前输入。',
  candidateMissingAfterSync: '待确认候选在同步后不存在。',
  candidateHarnessMissing: '该候选缺少当前 durable Harness 绑定，已退出正式候选队列。',
})
export type MasterUIErrorKindV1 = 'legacyFormat' | 'legacyOwnerChanged' | 'longformOwnerChanged' | 'companionStorage' | 'systemPlanningTimeout' | keyof typeof MASTER_RUNTIME_GUARD_LEGACY_V1
/** Finite owned identity; legacy Error shape and original diagnostics are retained. */
export class MasterUIErrorV1 extends LocalizedDomainError {
  declare readonly kind: MasterUIErrorKindV1
  constructor(kind: MasterUIErrorKindV1, diagnostic?: unknown) {
    super(Object.prototype.hasOwnProperty.call(MASTER_RUNTIME_GUARD_LEGACY_V1, kind) ? MASTER_RUNTIME_GUARD_LEGACY_V1[kind as keyof typeof MASTER_RUNTIME_GUARD_LEGACY_V1] : MASTER_UI_CATALOGS['zh-CN'][kind], diagnostic)
    Object.defineProperty(this, 'kind', { value: kind })
  }
  formatNative(locale: LangCode): string { return displayMasterUI(locale, this.kind) }
}
