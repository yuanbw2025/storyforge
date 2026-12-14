import type { LangCode } from './catalog'
import { communityDimensionLabel } from './community-sharing'
import { readPreparedProjectCopy } from './project-copy-value'
import type { AnalysisDimension, HistoryDimension } from '../lib/types/reference'

const historyLabels = {
  historicalContext: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_396ebbceeec1cf1002f53957'),
  socialInstitutions: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_546f3aee8b09d31e025fb8a4'),
  dailyLife: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_d18d3914d7728db40cc434ab'),
  materialCulture: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1c26596ba3f4d3a5c9a51f0b'),
  languageCustoms: (locale: LangCode) => readPreparedProjectCopy(locale).text('/source_1362a5797713d9b93b97406f'),
} as const satisfies Record<HistoryDimension, (locale: LangCode) => string>

export function referenceDimensionLabel(locale: LangCode, dimension: AnalysisDimension): string {
  switch (dimension) {
    case 'historicalContext': case 'socialInstitutions': case 'dailyLife': case 'materialCulture': case 'languageCustoms':
      return historyLabels[dimension](locale)
    default: return communityDimensionLabel(locale, dimension)
  }
}
