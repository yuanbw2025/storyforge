import type { LangCode } from '../../i18n/catalog'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { currentProductPlatformEnvironmentV1, evaluateProductPlatformCapabilityV1, productPlatformCapabilityViewV1 } from '../product-platform/capability-status'

function communityCatalogContext(onlineServiceConfigured: boolean) {
  return {
    environment: currentProductPlatformEnvironmentV1(), experimentalProject: false, authorOptIn: false,
    onlineServiceConfigured, aiGmBetaGatePassed: false,
  }
}

export function communityCatalogDecision(onlineServiceConfigured: boolean) {
  return evaluateProductPlatformCapabilityV1('release-catalog', communityCatalogContext(onlineServiceConfigured))
}

export function communityCatalogView(locale: LangCode, onlineServiceConfigured: boolean) {
  return productPlatformCapabilityViewV1(locale, 'release-catalog', communityCatalogContext(onlineServiceConfigured))
}

export function canAuthorizeCommunityRecruitment(onlineServiceConfigured: boolean) {
  return evaluateCurrentProductEntryV1('platform.marketplace').enterable && communityCatalogDecision(onlineServiceConfigured).enabled
}
