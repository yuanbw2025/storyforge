import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import { CommunityRequestError, CommunitySharingError, CommunityUploadPausedError, type CommunitySharingKey } from './community-sharing-error'
import zh from './domains/community-sharing/zh-CN.json'
import en from './domains/community-sharing/en.json'
import fr from './domains/community-sharing/fr.json'
import de from './domains/community-sharing/de.json'
import it from './domains/community-sharing/it.json'
import es from './domains/community-sharing/es.json'

export type { CommunitySharingKey } from './community-sharing-error'
export const COMMUNITY_SHARING_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export function translateCommunitySharing(locale: LangCode, key: CommunitySharingKey, params?: MessageParams): string {
  return resolveCatalogMessage(COMMUNITY_SHARING_CATALOGS, locale, key, params)
}
export function displayCommunitySharing(locale: LangCode, key: CommunitySharingKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateCommunitySharing(locale, key, params), { strict: import.meta.env.DEV })
}
export interface CommunitySharingFailure {
  cause: unknown
  fallback: Extract<CommunitySharingKey, 'previewFailed' | 'submitFailed' | 'operationFailed' | 'statusFailed'>
}
export function communitySharingFailureText(locale: LangCode, failure: CommunitySharingFailure): string {
  return displayTranslation(locale, () => {
    if (failure.cause instanceof CommunityRequestError) {
      return failure.cause.key === 'errorRequestFailed' ? translateCommunitySharing(locale, 'errorRequestUnavailable')
        : translateCommunitySharing(locale, failure.cause.key, failure.cause.params)
    }
    if (failure.cause instanceof CommunitySharingError) return translateCommunitySharing(locale, failure.cause.key, failure.cause.params)
    if (failure.cause instanceof CommunityUploadPausedError) return translateCommunitySharing(locale, failure.cause.key)
    return translateCommunitySharing(locale, failure.fallback)
  }, { strict: import.meta.env.DEV })
}
export function communitySharingOriginalDiagnostic(cause: unknown): string | undefined {
  if (cause === undefined || cause === null || cause instanceof CommunitySharingError || cause instanceof CommunityUploadPausedError) return undefined
  if (cause instanceof CommunityRequestError && cause.key !== 'errorRequestFailed') return undefined
  return cause instanceof Error || cause instanceof DOMException ? cause.message : String(cause)
}
