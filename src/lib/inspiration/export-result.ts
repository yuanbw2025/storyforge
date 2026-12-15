import type { ReverseMultiWorldResult, ReverseResult } from '../ai/inspiration-reverse'
import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { formatInspirationExportV1 } from '../../i18n/inspiration-export'
import type { InspirationResultMode } from '../types/inspiration-workspace'
import type { InspirationPreparationResult } from './preparation'

export function buildInspirationMarkdownV1(input: { locale?: LangCode; workTitle?: string; mode: InspirationResultMode; inspiration?: string;
  preparationResult?: InspirationPreparationResult | null; multiWorldResult?: ReverseMultiWorldResult | null; result?: ReverseResult | null }) {
  const { markdown, filename } = formatInspirationExportV1({
    locale: input.locale ?? getLang(), workTitle: input.workTitle, mode: input.mode, inspiration: input.inspiration ?? '',
    preparationResult: input.preparationResult, mwResult: input.multiWorldResult, result: input.result,
  })
  return { content: markdown, filename }
}
