import type { ProductProductionCommandReceiptV1 as Receipt } from '../lib/product-production/commands'
import type { LangCode } from './catalog'
import { productProductionCommandLabel, productProductionText } from './product-production'
import { ProjectCopyDiagnosticError, ProjectCopyFragment, projectCopyErrorMessage } from './project-copy-value'

// Keep a live rejection's message identity out of the serialized command result.
const messages = new WeakMap<Receipt['result'], ProjectCopyFragment>()

export function productionRejectionResult(cause: Error) {
  const result = { message: cause.message }
  const message = projectCopyErrorMessage(cause)
  if (message) messages.set(result, message)
  return result
}

export class ProductionStartChanged extends ProjectCopyFragment {
  constructor() { super(productProductionText('zh-CN', 'instructionStartChanged')) }
  formatNative(locale: LangCode) { return productProductionText(locale, 'instructionStartChanged') }
}

// A replay has no live exception. Use its operation and supplied caption,
// never parse a stored diagnostic or attempt to translate author text.
class RecordedCommandFailure extends ProjectCopyFragment {
  constructor(original: string, private readonly command: Receipt['commandType'], private readonly caption?: ProjectCopyFragment) {
    super(original)
  }
  formatNative(locale: LangCode) {
    if (locale === 'zh-CN') return this.original
    return this.caption?.formatNative(locale)
      ?? productProductionCommandLabel(this.command, locale) + ' · ' + productProductionText(locale, 'commandFailed')
  }
}

export function productionCommandReason(receipt: Receipt, fallback?: ProjectCopyFragment): string | ProjectCopyFragment {
  const detail = receipt.result.message
  const message = messages.get(receipt.result)
  if (message && message.original === detail) return message
  if (detail == null && fallback) return fallback
  const original = String(detail ?? receipt.errorCode)
  return receipt.replayed && !receipt.ok && receipt.errorCode
    ? new RecordedCommandFailure(original, receipt.commandType, fallback)
    : original
}

export function productionCommandError(receipt: Receipt, fallback?: ProjectCopyFragment) {
  const reason = productionCommandReason(receipt, fallback)
  return typeof reason === 'string' ? new Error(reason) : new ProjectCopyDiagnosticError(reason)
}
