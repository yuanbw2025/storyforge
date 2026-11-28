import source from './domains/state-card/zh-CN.json'
import { formatMessage } from './message-contract.mjs'
import type { MessageParams } from './types'

export type StateCardKey = keyof typeof source
export type StateCardTranslator = (key: StateCardKey, params?: MessageParams) => string
export type StateFieldBaseErrorKey = Exclude<Extract<StateCardKey, `error${string}`>, 'errorCardNamed' | 'errorCardUnnamed'>
export type StateFieldsErrorIdentity =
  | { readonly kind: 'message'; readonly key: StateFieldBaseErrorKey; readonly params?: MessageParams }
  | { readonly kind: 'card'; readonly name?: string; readonly detail: StateFieldsErrorIdentity }

export const translateStateCardSource: StateCardTranslator = (key, params) => formatMessage('zh-CN', key, source[key], params)

/** These trees contain only owned message identities, counters and the exact
 * author-supplied card name; never the private field contents being rejected. */
export function copyStateFieldsErrorIdentity(identity: StateFieldsErrorIdentity): StateFieldsErrorIdentity {
  return identity.kind === 'card'
    ? Object.freeze({ kind: 'card', name: identity.name, detail: copyStateFieldsErrorIdentity(identity.detail) })
    : Object.freeze({ kind: 'message', key: identity.key, params: identity.params ? Object.freeze({ ...identity.params }) : undefined })
}

export function renderStateFieldsErrorIdentity(identity: StateFieldsErrorIdentity, t: StateCardTranslator = translateStateCardSource): string {
  if (identity.kind === 'message') return t(identity.key, identity.params)
  const detail = renderStateFieldsErrorIdentity(identity.detail, t)
  return identity.name === undefined ? t('errorCardUnnamed', { detail }) : t('errorCardNamed', { name: identity.name, detail })
}
