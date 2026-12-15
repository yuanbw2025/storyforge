import type { PromptParameter } from '../types/prompt'
import type { LangCode } from '../../i18n/catalog'
import { LocalizedMessageError } from '../../i18n/message-error'
import { assertPromptParameterLabels } from '../../i18n/prompt-contract.mjs'

export function validatePromptParameterLabels(parameter: PromptParameter, locale: LangCode): void {
  try { assertPromptParameterLabels(parameter) }
  catch (cause) { throw new LocalizedMessageError(locale, 'promptLibrary.parameterLabelsInvalid', { key: parameter.key }, cause) }
}

/** Values remain canonical in storage; the actual template owns its frozen text. */
export function promptParameterValue(parameter: PromptParameter, value: unknown, locale: LangCode): unknown {
  validatePromptParameterLabels(parameter, locale)
  if (parameter.type !== 'select' || parameter.optionLabels === undefined || typeof value !== 'string') return value
  return Object.prototype.hasOwnProperty.call(parameter.optionLabels, value) ? parameter.optionLabels[value] : value
}
