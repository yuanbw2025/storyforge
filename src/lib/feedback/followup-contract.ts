import type { LangCode } from '../../i18n/catalog'
import { clientFeedbackText, type ClientFeedbackKey } from '../../i18n/client-feedback'
import { z } from 'zod'

export const feedbackStages = ['accepted', 'investigating', 'needs-evidence', 'planned', 'merged', 'verifying', 'released', 'closed', 'reopened'] as const
const issueUrl = z.string().regex(/^$|^https:\/\/github\.com\/yuanbw2025\/storyforge\/issues\/\d+$/)
const release = z.object({
  tag: z.string().regex(/^v\d+\.\d+\.\d+$/), sourceSha: z.string().regex(/^[a-f0-9]{40}$/), fixSha: z.string().regex(/^[a-f0-9]{40}$/),
  url: z.string().regex(/^https:\/\/github\.com\/yuanbw2025\/storyforge\/releases\/tag\/v\d+\.\d+\.\d+$/),
  publishedAt: z.string().datetime(), verifiedAt: z.string().datetime(), runId: z.number().int().positive(),
  distributions: z.array(z.enum(['desktop', 'android', 'portable', 'web'])).min(1).max(4),
  platforms: z.array(z.enum(['Windows','macOS','Linux','Android','iOS','Other'])).min(1).max(6),
}).strict().refine(value => value.url.endsWith('/' + value.tag), 'Release URL mismatch')
export const feedbackProgressSchema = z.object({
  revision: z.number().int().nonnegative(), stage: z.enum(feedbackStages), message: z.string().min(1).max(800), issueUrl,
  updatedAt: z.number().finite().nonnegative(), expiresAt: z.number().finite().positive(), release: release.optional(),
}).strict().refine(value => value.stage === 'released' ? !!value.release : value.stage === 'closed' || !value.release, 'Unverified release')
export type FeedbackProgress = z.infer<typeof feedbackProgressSchema>
export const feedbackRecordSchema = z.object({
  id: z.string().uuid(), token: z.string().regex(/^[a-f0-9]{64}$/), title: z.string().max(160),
  createdAt: z.number().finite().nonnegative(), state: z.enum(['pending', 'active', 'revoking', 'unavailable']),
  progress: feedbackProgressSchema.optional(), readRevision: z.number().int().nonnegative(),
  notifiedRevision: z.number().int().nonnegative().default(0),
  failures: z.number().int().nonnegative().max(5), nextCheckAt: z.number().finite().nonnegative(),
}).strict()
export type FeedbackRecord = z.infer<typeof feedbackRecordSchema>
const feedbackRevocationSchema = z.object({ id: z.string().uuid(), revokedAt: z.number().int().nonnegative() }).strict()
export type FeedbackRevocation = z.infer<typeof feedbackRevocationSchema>
export const feedbackStoreSchema = z.object({ version: z.literal(1), entries: z.array(feedbackRecordSchema).max(50),
  revocations: z.array(feedbackRevocationSchema).max(50).optional() }).strict()
const stageKeys: Record<FeedbackProgress['stage'], ClientFeedbackKey> = {
  accepted: 'stageAccepted', investigating: 'stageInvestigating', 'needs-evidence': 'stageNeedsEvidence',
  planned: 'stagePlanned', merged: 'stageMerged', verifying: 'stageVerifying', released: 'stageReleased',
  closed: 'stageClosed', reopened: 'stageReopened',
}
export function feedbackStageLabel(stage: FeedbackProgress['stage'], locale: LangCode): string {
  return clientFeedbackText(locale, stageKeys[stage])
}
export const feedbackStageLabels = Object.fromEntries(feedbackStages.map(stage => [stage, feedbackStageLabel(stage, 'zh-CN')])) as Record<FeedbackProgress['stage'], string>

/** Unknown/local or merely newer source builds are never called repaired. */
export function feedbackBuildMessage(progress: FeedbackProgress, build: string, distribution: string, platform: string, locale: LangCode = 'zh-CN'): string {
  if (!progress.release) return ''
  if (!progress.release.distributions.includes(distribution as 'desktop') || !progress.release.platforms.includes(platform as 'Windows')) return clientFeedbackText(locale, 'buildOtherChannel')
  const match = /^v\d+\.\d+\.\d+\+([a-f0-9]{7,40})$/.exec(build)
  if (match && progress.release.sourceSha.startsWith(match[1]!)) return clientFeedbackText(locale, 'buildVerified')
  return distribution === 'web'
    ? clientFeedbackText(locale, 'buildWeb')
    : clientFeedbackText(locale, 'buildUnverified')
}
