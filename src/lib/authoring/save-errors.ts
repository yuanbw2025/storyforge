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
