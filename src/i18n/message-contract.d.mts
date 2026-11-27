import type { MessageParams, PluralMessage } from './types.js'

export class MessageContractError extends Error {
  constructor(code: string, locale: string, key: string)
  code: string
  locale: string
  key: string
}
export function isPluralMessage(value: unknown): value is PluralMessage
export function messageParameters(text: string): string[]
export function formatMessage(locale: string, key: string, value: unknown, params?: MessageParams): string
export function validateMessageCatalogs(catalogs: Record<string, unknown>, localeCodes: readonly string[], sourceLocale?: string): { code: string; locale: string; key: string }[]
