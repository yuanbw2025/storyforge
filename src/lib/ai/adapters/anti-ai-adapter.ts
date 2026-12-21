import { formatProjectCopyText } from '../../../i18n/project-copy-value'
import type { LangCode } from '../../../i18n/catalog'
/**
 * 去AI味增强适配器 — Phase F2
 *
 * 五维检测：词汇、句法、叙事、情感、对话
 */

export interface AntiAIDimension {
  dimension: 'vocabulary' | 'syntax' | 'narrative' | 'emotion' | 'dialogue'
  score: number  // 0-100, 越高越好（越少AI味）
  markers: string[]  // 发现的典型AI痕迹
  suggestion: string
}

export interface AntiAIResult {
  overallScore: number
  dimensions: AntiAIDimension[]
  highFreqWords: string[]  // 高频重复词汇
  rewriteSuggestions: string[]
}

export function antiAiDimensionLabels(locale?: LangCode): Record<string, string> {
  return {
  vocabulary: formatProjectCopyText(locale, '/source_587cc1910402e43931915abf', '词汇多样性'),
  syntax: formatProjectCopyText(locale, '/source_e3d3391cb58cd771c8e5944e', '句式变化'),
  narrative: formatProjectCopyText(locale, '/source_7f5918e3296d9fdc71d1a4a7', '展示vs告知'),
  emotion: formatProjectCopyText(locale, '/source_d59c8cb5c2ae0071b6b51000', '情感真实感'),
  dialogue: formatProjectCopyText(locale, '/source_5557bd181adc989a929804d2', '对话自然度'),
  }
}

export const ANTI_AI_DIMENSION_LABELS = antiAiDimensionLabels()

/**
 * 统计正文中的高频词（辅助 AI 检测）
 */
export function extractHighFreqWords(text: string, threshold = 5, locale?: LangCode): string[] {
  // 常见的 AI 高频词列表
  const suspects = [
    '不禁', '缓缓', '竟然', '顿时', '微微', '淡淡', '一丝', '不由得',
    '嘴角', '心中', '脸上', '眼中', '此刻', '瞬间', '随即', '紧接着',
    '说道', '答道', '笑道', '冷哼', '沉声', '低语',
    '居然', '忍不住', '情不自禁', '若有所思', '恍然大悟',
  ]

  const counts: Record<string, number> = {}
  for (const word of suspects) {
    const regex = new RegExp(word, 'g')
    const matches = text.match(regex)
    if (matches && matches.length >= threshold) {
      counts[word] = matches.length
    }
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([word, count]) => ((p0, p1) => formatProjectCopyText(locale, '/source_f1f0acec3e0e68502e323d34', `${p0}(${p1}次)`, { p0, p1 }))(`${(word)}`, `${(count)}`))
}
