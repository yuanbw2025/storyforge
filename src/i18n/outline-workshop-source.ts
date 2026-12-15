import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import source from './domains/outline-workshop/zh-CN.json'

export type OutlineWorkshopMessagesV1 = Readonly<typeof source>
export interface OutlineWorkshopInstructionsV1 {
  readonly locale: LangCode
  readonly messages: OutlineWorkshopMessagesV1
  readonly resourceVersion: string
  assertCurrent(): Promise<void>
}
/** Legacy callers remain explicit Chinese; this pure module never reads UI state. */
export function outlineWorkshopTranslatorV1(instructions?: Pick<OutlineWorkshopInstructionsV1, 'locale' | 'messages'>) {
  const locale = instructions?.locale ?? 'zh-CN', messages = instructions?.messages ?? source
  return (key: keyof OutlineWorkshopMessagesV1, params?: MessageParams): string => formatMessage(locale, key, messages[key], params)
}
