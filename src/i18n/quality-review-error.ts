import zhQualityReview from './domains/quality-review/zh-CN.json'

export type QualityReviewErrorKey = Extract<keyof typeof zhQualityReview, `error${string}`>

/** Error identity survives display-language changes. Original Chinese messages
 * remain compatible with existing callers and recorded diagnostics. */
export class QualityReviewError extends Error {
  constructor(readonly key: QualityReviewErrorKey, readonly cause?: unknown) {
    super(zhQualityReview[key])
  }
}
