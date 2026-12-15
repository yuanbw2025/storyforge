import { getLang } from './index'
import { renderProjectUiMessage } from './project-message-state'
import type { ProjectCopyText } from './project-copy-value'
import { ttrpgFactAudienceCopy, ttrpgFactKindCopy, ttrpgFactPredicateCopy, ttrpgFactScalarCopy } from './ttrpg-fact-copy'
import { TTRPG_FACT_AUDIENCE_LABELS_V1, TTRPG_FACT_KIND_LABELS_V1, TTRPG_FACT_PREDICATE_LABELS_V1 } from '../lib/ttrpg/open-fact-desk-contract'

export const displayTtrpgFactText = (value: string | ProjectCopyText): string => renderProjectUiMessage(value)()
export const displayTtrpgFactScalar = (value: string | number | boolean): string => displayTtrpgFactText(ttrpgFactScalarCopy(value))
export function getTtrpgFactLabels() {
  const locale = getLang()
  return {
    audiences: Object.fromEntries((Object.keys(TTRPG_FACT_AUDIENCE_LABELS_V1) as Array<keyof typeof TTRPG_FACT_AUDIENCE_LABELS_V1>).map(id => [id, ttrpgFactAudienceCopy(id).formatNative(locale)])) as Record<keyof typeof TTRPG_FACT_AUDIENCE_LABELS_V1, string>,
    kinds: Object.fromEntries((Object.keys(TTRPG_FACT_KIND_LABELS_V1) as Array<keyof typeof TTRPG_FACT_KIND_LABELS_V1>).map(id => [id, ttrpgFactKindCopy(id).formatNative(locale)])) as Record<keyof typeof TTRPG_FACT_KIND_LABELS_V1, string>,
    predicates: Object.fromEntries((Object.keys(TTRPG_FACT_PREDICATE_LABELS_V1) as Array<keyof typeof TTRPG_FACT_PREDICATE_LABELS_V1>).map(id => [id, ttrpgFactPredicateCopy(id).formatNative(locale)])) as Record<keyof typeof TTRPG_FACT_PREDICATE_LABELS_V1, string>,
  }
}
