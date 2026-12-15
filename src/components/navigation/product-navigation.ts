import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { products } from '../../../ui-preview/src/catalog'
import { translate, useTranslation, type LangCode, type MessageKey } from '../../i18n'
import {
  currentExperimentalProductOptInV1,
  currentProductCatalogChannelV1,
  evaluateProductEntryV1,
  productCatalogIdForNavigationV1,
} from '../../lib/product/product-catalog'

// Keep the approved catalog's order and admission checks; labels are presentation only.
const NAVIGATION_LABEL_KEYS = {
  home: 'nav.home', world: 'nav.worldEngine', long: 'nav.longform',
  short: 'nav.shortform', script: 'nav.screenplay', comic: 'nav.comic',
  motion: 'nav.motionDrama', ttrpg: 'nav.ttrpg', chat: 'nav.characterChat',
  town: 'nav.aiTown', avg: 'nav.avg', adventure: 'nav.textAdventure',
  openworld: 'nav.openWorld', community: 'nav.community',
} as const satisfies Record<string, MessageKey>

function navigationLabelKey(id: string): MessageKey {
  if (!Object.prototype.hasOwnProperty.call(NAVIGATION_LABEL_KEYS, id)) throw ((sfErrorP0) => new SfProjectCopyError("/source_517a682df846f662540f0a75", `I18N_NAVIGATION_ID_UNREGISTERED: ${sfErrorP0}`, {p0: sfErrorP0}))(`${(id)}`)
  return NAVIGATION_LABEL_KEYS[id as keyof typeof NAVIGATION_LABEL_KEYS]
}

export const PRODUCT_NAVIGATION = products.filter(product => {
  const productId = productCatalogIdForNavigationV1(product.id)
  return productId === null || evaluateProductEntryV1({
    productId, channel: currentProductCatalogChannelV1(),
    experimentalOptIn: currentExperimentalProductOptInV1(),
  }).visible
}).map(product => ({
  id: product.id, labelKey: navigationLabelKey(product.id), path: product.id === 'home' ? '/' : `/${product.id}`,
}))

export function getProductNavigation(locale: LangCode) {
  return PRODUCT_NAVIGATION.map(item => ({ ...item, label: translate(locale, item.labelKey) }))
}

/** Subscribe every shell, including lazy-loaded products, without changing its navigation handlers. */
export function useProductNavigation() {
  const { t } = useTranslation()
  return { navigation: PRODUCT_NAVIGATION.map(item => ({ ...item, label: t(item.labelKey) })), t }
}
