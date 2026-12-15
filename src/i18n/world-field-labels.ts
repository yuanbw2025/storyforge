import type { LangCode } from './catalog'
import type { WorldviewGeneratableField } from '../lib/registry/field-registry'
import { displayTranslation, resolveCatalogMessage } from './core'
import { WORLD_FIELD_GENERATION_CATALOGS } from './world-field-generation-catalogs'

export function worldFieldLabelV1(locale: LangCode, field: WorldviewGeneratableField): string {
  // Shared display labels must also work before the first generation prepares
  // its complete instructions. Paid requests still use the strict prepare gate.
  return displayTranslation(locale, () => resolveCatalogMessage(WORLD_FIELD_GENERATION_CATALOGS,
    locale, 'field_' + field), {strict:import.meta.env.DEV})
}
