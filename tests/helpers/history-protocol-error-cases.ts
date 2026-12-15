import type { LangCode } from '../../src/i18n/catalog'
import { historyAnalysisTranslator } from '../../src/i18n/history-analysis'
import { parseHistoryAgentResultStrictV1 } from '../../src/lib/history/ai-plan'

/** Real strict parser negatives. Heading order and byte-level input are fixed
 * independently of the error class used by the implementation. */
export function historyProtocolErrorCasesV1(locale: LangCode) {
  const t = historyAnalysisTranslator(locale)
  return (['consult', 'storm'] as const).flatMap(mode => {
    const headings = [1, 2, 3, 4].map(index => t(`${mode}Heading${index}` as 'consultHeading1'))
    const body = 'Original synthetic response body. {literal} $& 👩🏽‍🚀 '.repeat(3)
    const complete = headings.map(heading => `## ${heading}\n${body}`).join('\n\n')
    return [
      { id: `${locale}/${mode}/empty`, key: 'errorResultBounds' as const, raw: '', headingIndex: undefined },
      { id: `${locale}/${mode}/nul`, key: 'errorResultBounds' as const, raw: complete + '\u0000', headingIndex: undefined },
      { id: `${locale}/${mode}/fenced`, key: 'errorFenced' as const, raw: '```\n' + complete + '\n```', headingIndex: undefined },
      { id: `${locale}/${mode}/missing-second`, key: 'errorHeading' as const, raw: headings[0] + '\n' + body, headingIndex: 1 },
      { id: `${locale}/${mode}/reordered-third`, key: 'errorHeading' as const, raw: [0, 2, 1, 3].map(index => headings[index] + '\n' + body).join('\n\n'), headingIndex: 2 },
    ].map(row => ({ ...row, mode, locale, run: () => parseHistoryAgentResultStrictV1(mode, row.raw, locale) }))
  })
}
