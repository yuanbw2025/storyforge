import type { LangCode } from '../../i18n/catalog'
import { clientFeedbackText, type ClientFeedbackKey } from '../../i18n/client-feedback'
/** Bundled, offline-readable legal copy. The document is available on demand; application startup is never gated. */
export const CLIENT_LEGAL_VERSION = '2026-12-01.1'
export const CLIENT_AGREEMENT_KEY = 'storyforge-client-agreement-v1'
export const clientAgreementRequired = () => !import.meta.env.DEV && ['portable', 'android'].includes(import.meta.env.MODE)
export function clientLegalLinks(chinese: boolean) {
  return chinese ? { privacy: 'https://storyforge-lab.com/privacy', terms: 'https://storyforge-lab.com/terms' }
    : { privacy: 'https://global.storyforge-lab.com/en/privacy', terms: 'https://global.storyforge-lab.com/en/terms' }
}
export interface LegalSection { title: string; text: string }
export function clientLegalSections(locale: LangCode): LegalSection[] {
  return Array.from({ length: 15 }, (_, index) => ({
    title: clientFeedbackText(locale, `legal${index}Title` as ClientFeedbackKey),
    text: clientFeedbackText(locale, `legal${index}Text` as ClientFeedbackKey),
  }))
}
export const USAGE_NOTICE = clientFeedbackText('zh-CN', 'legal8Text')
export const CLIENT_TERMS: LegalSection[] = clientLegalSections('zh-CN')
export function clientAgreementAccepted(): boolean {
  try {
    const value = JSON.parse(localStorage.getItem(CLIENT_AGREEMENT_KEY) ?? 'null')
    return value?.terms === CLIENT_LEGAL_VERSION && typeof value?.acceptedAt === 'string' && Number.isFinite(Date.parse(value.acceptedAt))
  } catch { return false }
}
export function acceptClientAgreement(): boolean {
  try {
    localStorage.setItem(CLIENT_AGREEMENT_KEY, JSON.stringify({ terms: CLIENT_LEGAL_VERSION, acceptedAt: new Date().toISOString() }))
    return clientAgreementAccepted()
  } catch { return false }
}
