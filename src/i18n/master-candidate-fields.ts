import type { LangCode } from './catalog'
import { displayMasterUI, type MasterUIKey } from './master-ui'

/** Display labels only: registry identities and stored enum values stay intact. */
export function masterCandidateFieldLabel(locale: LangCode, target: 'characters' | 'outlineNodes', field: string): string {
  return displayMasterUI(locale, `field_${target}_${field}` as MasterUIKey)
}
export function masterCandidateEnumLabel(locale: LangCode, field: string, value: string): string {
  return displayMasterUI(locale, `enum_${field}_${value}` as MasterUIKey)
}
