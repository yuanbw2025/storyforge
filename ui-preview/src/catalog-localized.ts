import { getLang, useTranslation, type LangCode } from '../../src/i18n'
import { createPreviewCatalog } from './catalog.generated'

const catalogs = new Map<LangCode, ReturnType<typeof createPreviewCatalog>>()

/** Bundled design fixtures only; never accepts a Work or caller-owned record. */
export function getPreviewCatalog(locale: LangCode = getLang()) {
  let catalog = catalogs.get(locale)
  if (!catalog) {
    catalog = createPreviewCatalog(locale)
    catalogs.set(locale, catalog)
  }
  return catalog
}

export function usePreviewCatalog() {
  return getPreviewCatalog(useTranslation().lang)
}
