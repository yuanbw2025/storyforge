import type { LangCode } from '../../i18n/catalog'

export function shortNovelCompiledCardFieldsV1(summary: string): RegExpMatchArray | null {
  return summary.match(/^目标：([\s\S]*?)\n开场压力：([\s\S]*?)\n冲突：([\s\S]*?)\n转折：([\s\S]*?)\n离场状态：([\s\S]*?)\n视角：([\s\S]*?)\n字数预算：(\d+)$/)
}
/** Model context uses stable schema keys for owned card labels. User values and
 * stored summaries remain unchanged; completed evidence does not depend on UI copy. */
export function shortNovelModelCardV1(locale: LangCode, summary: string): string {
  if (locale === 'zh-CN') return summary
  const fields = shortNovelCompiledCardFieldsV1(summary)
  if (!fields) return summary
  const budget = Number(fields[7])
  return JSON.stringify({ purpose: fields[1], openingPressure: fields[2], conflict: fields[3], turn: fields[4], exitState: fields[5], viewpoint: fields[6], targetWordCount: Number.isSafeInteger(budget) ? budget : fields[7] })
}
