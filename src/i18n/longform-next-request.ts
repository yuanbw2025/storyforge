import type { LangCode } from './catalog'
import type { LongformNextRequestV1 } from '../lib/agent/longform-next-request'
import { displayMasterUI } from './master-ui'

export function longformNextRequestTextV1(locale: LangCode, spec: LongformNextRequestV1): string {
  return spec.kind === 'chapter'
    ? displayMasterUI(locale, 'nextWriteChapter', { ordinal: String(spec.ordinal), title: spec.title })
    : displayMasterUI(locale, spec.kind === 'review' ? 'nextReviewWork' : 'nextChooseStart')
}
