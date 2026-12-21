import type { LangCode } from '../../i18n/catalog'
import type { ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { TextOpenWorldActionUnavailableReasonV1 as Reason } from '../types'

// Keep player projections separate from the reasons used to validate actions.
// A publicReason supplied by the author is always a plain string.
const messages = new WeakMap<Reason, ProjectCopyFragment>()

export function actionReason(input: Omit<Reason, 'message'> & { message: string | ProjectCopyFragment }): Reason {
  const result = { ...input, message: String(input.message) }
  if (typeof input.message !== 'string') messages.set(result, input.message)
  return result
}

export function actionReasonContent(reason: Reason) {
  const recorded = messages.get(reason)
  return recorded && String(recorded) === reason.message ? recorded : reason.message
}

export function cloneActionReason(reason: Reason): Reason {
  return actionReason({ ...structuredClone(reason), message: actionReasonContent(reason) })
}

export function actionReasonText(reason: Reason, locale?: LangCode) {
  const value = actionReasonContent(reason)
  return locale && typeof value !== 'string' ? value.formatNative(locale) : reason.message
}
