export const HISTORY_ANALYSIS_HEADING_KEYS_V1 = {
  consult: ['consultHeading1', 'consultHeading2', 'consultHeading3', 'consultHeading4'],
  storm: ['stormHeading1', 'stormHeading2', 'stormHeading3', 'stormHeading4'],
} as const
export type HistoryAnalysisHeadingKeyV1 = typeof HISTORY_ANALYSIS_HEADING_KEYS_V1[keyof typeof HISTORY_ANALYSIS_HEADING_KEYS_V1][number]
export type HistoryAnalysisProtocolErrorKeyV1 = 'errorResultBounds' | 'errorFenced' | 'errorHeading' | 'errorLanguageBinding'

/** The frozen-language message remains the original diagnostic API. Native
 * consumers re-render explicit identities without changing the saved request. */
export class HistoryAnalysisProtocolErrorV1 extends Error {
  declare readonly key: HistoryAnalysisProtocolErrorKeyV1
  declare readonly headingKey: HistoryAnalysisHeadingKeyV1 | undefined
  constructor(key: Exclude<HistoryAnalysisProtocolErrorKeyV1, 'errorHeading'>, legacyMessage: string)
  constructor(key: 'errorHeading', legacyMessage: string, headingKey: HistoryAnalysisHeadingKeyV1)
  constructor(key: HistoryAnalysisProtocolErrorKeyV1, legacyMessage: string, headingKey?: HistoryAnalysisHeadingKeyV1) {
    super(legacyMessage)
    Object.defineProperties(this, { key: { value: key }, headingKey: { value: headingKey } })
  }
}
