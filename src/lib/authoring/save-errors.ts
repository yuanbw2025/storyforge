/** Finite system-owned save failures keep their legacy Error.message for
 * existing receipts/callers. Presentation may translate their explicit identity;
 * arbitrary storage/author diagnostics are never matched against message text. */
const GUARDS = {
  emptyKey: 'Pending edit key 不能为空',
  invalidReceipt: '作者操作失败回执无效。',
  stillSaving: '该保存仍在执行，不能结束失败回执。',
  changedReceipt: '失败回执已变化，不能忽略新的保存错误。',
  productionReset: '生产环境不能重置 PendingEditCoordinator',
  candidateComposing: '候选输入法仍在组合文字，请完成输入后再保存或采纳。',
  candidateUnsaved: '候选编辑尚未保存，请显式重试或核对输入。',
  historyEventNotReady: '历史事件尚未就绪',
  historyKeywordNotReady: '历史关键词尚未就绪',
  invalidHistoricalYear: '请填写整数年份，或留空保留相对时间。',
  inlineUnreadable: '原始字段格式异常，已保留输入；请先恢复字段后再保存。',
  inlineComposing: '输入法仍在组合文字，请完成输入后再保存。',
  inlineMissingWitness: '尚未取得当前字段的数据库凭据，已保留草稿；请重新读取。',
  inlineMismatchedWitness: '没有匹配当前编辑的本机保存凭据，已保留草稿。',
} as const
export type AuthorSaveGuardKindV1 = keyof typeof GUARDS
export class AuthorSaveGuardErrorV1 extends Error {
  declare readonly kind: AuthorSaveGuardKindV1
  declare readonly diagnostic: unknown
  constructor(kind: AuthorSaveGuardKindV1, diagnostic?: unknown) {
    super(kind === 'candidateUnsaved' && typeof diagnostic === 'string' && diagnostic ? diagnostic : GUARDS[kind])
    Object.defineProperties(this, { kind: { value: kind }, diagnostic: { value: diagnostic } })
  }
}
function legacyMessage(error: unknown): string {
  return error instanceof Error && error.message.trim() ? error.message : String(error)
}
export class PendingEditFlushErrorV1 extends Error {
  declare readonly failures: readonly unknown[]
  constructor(failures: readonly unknown[]) {
    super(`作者编辑保存失败，已阻止正式生成：${failures.map(legacyMessage).join('；')}`)
    Object.defineProperty(this, 'failures', { value: Object.freeze([...failures]) })
  }
}
