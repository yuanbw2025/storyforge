import { formatProjectCopyText } from '../../../i18n/project-copy-value'
import type { LangCode } from '../../../i18n/catalog'
/**
 * 追读力评估适配器 — Phase F3
 *
 * 评估维度：Hook（悬念钩子）、Coolpoint（爽点）、Micropayoff（微兑现）、Pacing（节奏）
 */

export interface ReadabilityDimension {
  dimension: 'hook' | 'coolpoint' | 'micropayoff' | 'pacing'
  score: number  // 0-100
  description: string
  suggestion: string
}

export interface ReadabilityResult {
  overallScore: number
  dimensions: ReadabilityDimension[]
  highlights: string[]  // 亮点
  weaknesses: string[]  // 薄弱环节
}

export function readabilityDimensionLabels(locale?: LangCode): Record<string, { label: string; emoji: string }> {
  return {
  hook:        { label: formatProjectCopyText(locale, '/source_42fe37f786c16f9104240d38', '悬念钩子'), emoji: '🎣' },
  coolpoint:   { label: formatProjectCopyText(locale, '/source_5a8265bc5a1208bc133300cd', '爽点/高潮'), emoji: '⚡' },
  micropayoff: { label: formatProjectCopyText(locale, '/source_688b72f10fdd8f704ce34895', '微兑现'), emoji: '🎁' },
  pacing:      { label: formatProjectCopyText(locale, '/source_34735535a52e9adce7f9f91b', '叙事节奏'), emoji: '🎵' },
  }
}

export const READABILITY_DIMENSION_LABELS = readabilityDimensionLabels()
