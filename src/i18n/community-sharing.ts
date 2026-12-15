import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import { formatMessageParts, type MessagePart } from './message-contract.mjs'
import { FICTION_DIMENSIONS, FICTION_DIMENSION_LABELS, type FictionDimension } from '../lib/types/import-session-data'
import { getWorkGenreOptions } from './work-info'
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
export function communitySharingMessageParts(locale: LangCode, key: CommunitySharingKey, params?: MessageParams): MessagePart[] {
  try {
    translateCommunitySharing(locale, key, params)
    return formatMessageParts(locale, key, COMMUNITY_SHARING_CATALOGS[locale][key], params)
  } catch (cause) {
    return [{ kind: 'literal', text: displayTranslation(locale, () => { throw cause }, { strict: import.meta.env.DEV }) }]
  }
}
export function assertCommunityDimensionSources(): void {
  const keys = Object.keys(zh).filter(key => key.startsWith('dimension_'))
  if (keys.length !== FICTION_DIMENSIONS.length || keys.some(key => !FICTION_DIMENSIONS.includes(key.slice('dimension_'.length) as FictionDimension))) throw new Error('I18N_COMMUNITY_DIMENSION_SOURCE_STALE')
  for (const key of FICTION_DIMENSIONS) if (zh[`dimension_${key}`] !== FICTION_DIMENSION_LABELS[key]) throw new Error(`I18N_COMMUNITY_DIMENSION_SOURCE_STALE:${key}`)
}
export function communityDimensionLabel(locale: LangCode, dimension: FictionDimension): string {
  assertCommunityDimensionSources()
  return displayCommunitySharing(locale, `dimension_${dimension}`)
}
/** Display vocabulary only; this is not a protocol acceptance or permission list. */
export const COMMUNITY_SUBMISSION_STATUSES = ['local_preview', 'private_uploading', 'submitted', 'automated_screening', 'human_review', 'approved', 'published', 'needs_changes', 'rejected', 'withdrawn', 'taken_down'] as const
export function isKnownCommunityStatus(value: unknown): value is typeof COMMUNITY_SUBMISSION_STATUSES[number] {
  return typeof value === 'string' && (COMMUNITY_SUBMISSION_STATUSES as readonly string[]).includes(value)
}
export function communityStatusLabel(locale: LangCode, value: unknown): string {
  return displayCommunitySharing(locale, isKnownCommunityStatus(value) ? `status_${value}` : 'unknownStatus')
}
/** Work genre IDs have an explicit registry; free-text reference metadata does not. */
export function communityWorkGenreLabel(locale: LangCode, value: string): { label: string; original: boolean } {
  const option = getWorkGenreOptions(locale).find(option => option.value === value)
  return option ? { label: option.label, original: false } : { label: value, original: true }
}
export interface CommunitySharingFailure {
  cause: unknown
  fallback: Extract<CommunitySharingKey, 'previewFailed' | 'submitFailed' | 'operationFailed' | 'statusFailed' | 'chaptersFailed' | 'ownerFailed' | 'codeSendFailed' | 'codeVerifyFailed' | 'sessionFailed' | 'signOutFailed' | 'submissionsFailed'>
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
