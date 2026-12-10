import type { LangCode } from './catalog'
import { ProjectCopyError } from './project-copy-value'
import { LocalizedDomainError } from './domain-error'
import { LocalizedMessageError } from './message-error'
import { translate } from './core'

/** Unknown diagnostics retain the caller's original conversion. */
export function agentProtocolFailureTextV1(locale: LangCode | undefined, cause: unknown, original: string): string {
  if (locale === undefined) return original
  if (cause instanceof ProjectCopyError || cause instanceof LocalizedDomainError) return cause.formatNative(locale)
  if (cause instanceof LocalizedMessageError) return translate(locale, cause.key, cause.params)
  return original
}
