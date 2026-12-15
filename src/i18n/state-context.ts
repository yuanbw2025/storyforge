import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'
import { stateCardCategoryLabel } from './state-card'
import { STATE_CATEGORY_LABELS } from '../lib/types/state-card'
import type { StateCategory } from '../lib/types'
import type { StateSelectiveContextPresentation } from '../stores/state-card'

/** Software headings only; author field keys/values and recall selection stay raw. */
export function stateContextPresentationV1(locale: LangCode): StateSelectiveContextPresentation {
  const copy = readPreparedProjectCopy(locale)
  return Object.freeze({
    title: copy.text('/source_ba49c0a2cb21e10a2105d257'),
    selectiveTitle: copy.text('/source_44e76d492109b381dab68400'),
    categoryLabels: Object.freeze(Object.fromEntries((Object.keys(STATE_CATEGORY_LABELS) as StateCategory[])
      .map(category => [category, stateCardCategoryLabel(locale, category)])) as Record<StateCategory, string>),
  })
}
