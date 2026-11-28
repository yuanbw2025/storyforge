import { getLang } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { prepareCanonContextLocale, canonContextTranslator } from '../../i18n/canon-context'
import { db } from '../db/schema'
import { executeContextGatewayV1, type ContextGatewayExecutionV1 } from '../context-gateway/execution'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import type { WorkspaceScope } from '../types'
import { assertRecordInScope } from '../workspace/scope'
import { getAgentSkillV1 } from './skill-registry'

/**
 * MW-1 read boundary for a channel-specific task.
 *
 * The selected world and exact channel are mandatory full reads. The adjacent
 * world's entry/exit/power/takeaway rules arrive only inside the aggregate
 * world-link resource, so traversal cannot silently continue to a second hop.
 */
export async function executeWorldLinkContextV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  targetWorldGroupId: number
  worldGroupLinkId: number
  query: string
  budgetTokens?: number
  signal?: AbortSignal
}): Promise<ContextGatewayExecutionV1> {
  const locale = input.locale ?? getLang()
  input = { ...input, scope: { ...input.scope }, locale }
  await prepareCanonContextLocale(locale)
  const t = canonContextTranslator(locale)
  const [target, link] = await Promise.all([
    db.worldGroups.get(input.targetWorldGroupId),
    db.worldGroupLinks.get(input.worldGroupLinkId),
  ])
  if (!target || !await assertRecordInScope(input.scope, 'worldGroups', target, { owner: 'world' })) {
    throw new Error(t('linkTargetScopeError'))
  }
  if (!link || !await assertRecordInScope(input.scope, 'worldGroupLinks', link, { owner: 'world' })) {
    throw new Error(t('linkScopeError'))
  }
  if (link.fromGroupId !== input.targetWorldGroupId && link.toGroupId !== input.targetWorldGroupId) {
    throw new Error(t('linkConnectionError'))
  }
  if (!isPortableResourceUidV1(target.ragDocumentId, 'world-group')
    || !isPortableResourceUidV1(link.ragDocumentId, 'world-group-link')) {
    throw new Error(t('linkIdentityError'))
  }
  const targetKey = `world:${target.ragDocumentId}`
  const linkKey = `world-link:${link.ragDocumentId}`
  return executeContextGatewayV1({
    locale,
    skill: getAgentSkillV1('world-origin.world-link-context', 'world-origin'),
    scope: input.scope,
    worldGroupId: input.targetWorldGroupId,
    query: input.query,
    budgetTokens: input.budgetTokens,
    mandatoryResourceKeys: [targetKey, linkKey],
    mandatoryFullResourceKeys: [targetKey, linkKey],
    targetResourceKeys: [targetKey, linkKey],
    additionalReadsEnabled: false,
    signal: input.signal,
  })
}
