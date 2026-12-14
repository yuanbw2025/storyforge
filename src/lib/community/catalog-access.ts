import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { currentProductPlatformEnvironmentV1, evaluateProductPlatformCapabilityV1 } from '../product-platform/capability-status'

export function communityCatalogDecision(onlineServiceConfigured: boolean) {
  return evaluateProductPlatformCapabilityV1('release-catalog', {
    environment: currentProductPlatformEnvironmentV1(), experimentalProject: false, authorOptIn: false,
    onlineServiceConfigured, aiGmBetaGatePassed: false,
  })
}

export function canAuthorizeCommunityRecruitment(onlineServiceConfigured: boolean) {
  return evaluateCurrentProductEntryV1('platform.marketplace').enterable && communityCatalogDecision(onlineServiceConfigured).enabled
}
