import zh from './domains/community-sharing/zh-CN.json'
import { formatMessage } from './message-contract.mjs'
import type { MessageParams } from './types'

export type CommunitySharingKey = keyof typeof zh
export type CommunitySharingErrorKey = Extract<CommunitySharingKey, `error${string}`>

/** Legacy APIs retain their exact Chinese diagnostics and ungrouped numbers.
 * This module is pure: no UI preference, client SDK, DB or foreign dictionaries. */
export function canonicalCommunityMessage(key: CommunitySharingKey, params?: MessageParams): string {
  const originalParams = Object.fromEntries(Object.entries(params ?? {}).map(([name, value]) => [name, typeof value === 'number' ? String(value) : value]))
  return formatMessage('zh-CN', key, zh[key], originalParams)
}

export class CommunitySharingError extends Error {
  readonly params: MessageParams | undefined
  constructor(readonly key: CommunitySharingErrorKey, params?: MessageParams) {
    super(canonicalCommunityMessage(key, params))
    this.params = params === undefined ? undefined : Object.freeze({ ...params })
  }
}

function requestKey(status: number, code: string): CommunitySharingErrorKey {
  return code === 'intake_paused' ? 'errorIntakePaused'
    : code === 'storage_capacity_paused' ? 'errorStoragePaused'
      : status === 401 ? 'errorLoginExpired'
        : status === 413 ? 'errorServiceBudget'
          : status === 429 ? 'errorDailyLimit'
            : 'errorRequestFailed'
}

/** HTTP status/code still drive the original retry/recovery decisions. */
export class CommunityRequestError extends Error {
  readonly key: CommunitySharingErrorKey
  readonly params: MessageParams | undefined
  constructor(readonly status: number, readonly code: string) {
    const key = requestKey(status, code)
    const params = key === 'errorRequestFailed' ? Object.freeze({ code }) : undefined
    super(canonicalCommunityMessage(key, params))
    this.key = key
    this.params = params
  }
}

export class CommunityUploadPausedError extends DOMException {
  readonly key = 'errorUploadPaused' as const
  constructor() { super(canonicalCommunityMessage('errorUploadPaused'), 'AbortError') }
}
