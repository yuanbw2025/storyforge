import type { LangCode } from './catalog'
import { LocalizedDomainError } from './domain-error'
import { displayMasterUI, MASTER_UI_CATALOGS } from './master-ui'

export type MasterUIErrorKindV1 = 'legacyFormat' | 'legacyOwnerChanged' | 'longformOwnerChanged' | 'companionStorage' | 'systemPlanningTimeout'
/** Finite owned identity; legacy Error shape and original diagnostics are retained. */
export class MasterUIErrorV1 extends LocalizedDomainError {
  declare readonly kind: MasterUIErrorKindV1
  constructor(kind: MasterUIErrorKindV1, diagnostic?: unknown) {
    super(MASTER_UI_CATALOGS['zh-CN'][kind], diagnostic)
    Object.defineProperty(this, 'kind', { value: kind })
  }
  formatNative(locale: LangCode): string { return displayMasterUI(locale, this.kind) }
}
